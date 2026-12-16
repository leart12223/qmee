// BLEACH: CONVERGENCE — audio engine.
// * Mix:   sfx / ui / ambience / music buses → glue compressor → brick-wall limiter, a shared
//          convolution reverb whose size follows the realm, music ducking under big hits.
// * SFX:   CC0 samples (convergence/audio/src, embedded through `virtual:audio`) layered with
//          WebAudio synthesis; optional 3D position (PannerNode + distance air-absorption).
// * Ambience: per-realm loop beds + randomly scheduled one-shots (crows, a level-crossing bell and
//          passing train, higurashi cicadas, furin chimes, distant hollow howls, chains...).
// * Music: ORIGINAL procedural score (no samples, no borrowed melodies): a rock/orchestral hybrid
//          with Karplus-Strong guitars through an amp sim, formant choir, strings, brass, taiko,
//          shamisen/koto/shakuhachi for Soul Society and nylon flamenco guitar for Hueco Mundo.
//          Sections (menu / explore / combat / boss per realm) crossfade; combat layers enter with
//          intensity; a release stinger fires when a Shikai/Bankai/Resurrección lands.
// Every sample is optional: if decoding fails the synth layers still play.
import CLIPS from 'virtual:audio';
import { Settings, onSettings } from './settings.js';

let ctx = null;
const A = {
  on: true, vol: 0.8, intensity: 0, target: 0, inCombat: false, release: false, boss: false, bossAuto: true,
  realm: 'menu', state: 'menu', stems: {}, sections: {}, cur: null, buf: {}, ks: {}, voices: {}, last: {},
  amb: null, ambRealm: null, listener: { x: 0, y: 0, z: 0 }, ready: false, decoded: 0, failed: 0,
};
export const Audio = A;
const N = {}; // nodes

// ------------------------------------------------------------------ helpers
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const now = () => ctx.currentTime;
const REALM = (r) => {
  r = String(r || '').toLowerCase();
  if (r.startsWith('hueco') || r === 'lasnoches' || r === 'las_noches') return 'hueco';
  if (r.startsWith('soul') || r.startsWith('seirei') || r === 'ss' || r === 'rukongai' || r === 'dangai') return 'soul';
  if (r.startsWith('hell') || r === 'jigoku') return 'hell';
  if (r === 'menu' || r === 'title') return 'menu';
  return 'karakura';
};

// ------------------------------------------------------------------ init & mix
function vols() {
  const S = Settings || {};
  return { master: S.volume ?? 0.8, music: S.musicVolume ?? 0.7, sfx: S.sfxVolume ?? 0.9, amb: S.ambienceVolume ?? 0.8 };
}
function applyVolumes(ramp = 0.05) {
  if (!ctx) return; const v = vols(), t = now();
  N.master.gain.setTargetAtTime(A.on ? v.master : 0, t, ramp);
  N.musicVol.gain.setTargetAtTime(v.music * 0.42, t, ramp);
  N.sfxVol.gain.setTargetAtTime(v.sfx, t, ramp);
  N.ambVol.gain.setTargetAtTime(v.amb * 0.8, t, ramp);
}
try { onSettings && onSettings((k) => { if (/olume$/.test(k)) applyVolumes(); }); } catch {}

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC({ latencyHint: 'interactive' }); A.ctx = ctx; A.N = N;
  // master chain: preMix → glue comp → limiter → master gain → out (+ analyser for tests/meters)
  N.pre = ctx.createGain();
  const glue = ctx.createDynamicsCompressor(); glue.threshold.value = -20; glue.knee.value = 8; glue.ratio.value = 3; glue.attack.value = 0.012; glue.release.value = 0.22;
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08;
  N.master = ctx.createGain(); N.analyser = ctx.createAnalyser(); N.analyser.fftSize = 2048;
  N.pre.connect(glue); glue.connect(lim); lim.connect(N.master); N.master.connect(ctx.destination); N.master.connect(N.analyser);
  N.glue = glue; N.lim = lim;
  // reverb (send/return)
  N.verb = ctx.createConvolver(); N.verbRet = ctx.createGain(); N.verbRet.gain.value = 0.55; N.verb.connect(N.verbRet); N.verbRet.connect(N.pre);
  N.verbIn = ctx.createGain(); N.verbIn.connect(N.verb); setReverb('karakura');
  // buses
  N.sfxVol = ctx.createGain(); N.sfxVol.connect(N.pre);
  N.sfx = ctx.createGain(); N.sfx.connect(N.sfxVol);
  N.sfxVerb = ctx.createGain(); N.sfxVerb.gain.value = 0.22; N.sfx.connect(N.sfxVerb); N.sfxVerb.connect(N.verbIn);
  N.ui = ctx.createGain(); N.ui.gain.value = 0.7; N.ui.connect(N.sfxVol);
  N.ambVol = ctx.createGain(); N.ambVol.connect(N.pre);
  N.amb = ctx.createGain(); N.amb.connect(N.ambVol);
  N.musicVol = ctx.createGain(); N.musicVol.connect(N.pre);
  N.musicLP = ctx.createBiquadFilter(); N.musicLP.type = 'lowpass'; N.musicLP.frequency.value = 20000; N.musicLP.connect(N.musicVol);
  N.duck = ctx.createGain(); N.duck.connect(N.musicLP);
  N.music = ctx.createGain(); N.music.connect(N.duck);
  N.musicVerb = ctx.createGain(); N.musicVerb.gain.value = 0.35; N.musicVerb.connect(N.verbIn);
  applyVolumes(0.01);
  decodeClips();
  A.clock = setInterval(tick, 30);
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else ctx.resume(); });
  setState(A.state); ambience(A.ambRealm || (A.realm === 'menu' ? 'menu' : A.realm));
}
/** Legacy: master volume 0..1. */
export function setVolume(v) { if (Settings) Settings.volume = v; A.vol = v; applyVolumes(); }
/** Set any of { master, music, sfx, ambience } (0..1). Writes the shared Settings keys. */
export function setVolumes(o = {}) {
  if (o.master !== undefined) Settings.volume = o.master;
  if (o.music !== undefined) Settings.musicVolume = o.music;
  if (o.sfx !== undefined) Settings.sfxVolume = o.sfx;
  if (o.ambience !== undefined) Settings.ambienceVolume = o.ambience;
  applyVolumes();
}
export function getVolumes() { const v = vols(); return { master: v.master, music: v.music, sfx: v.sfx, ambience: v.amb }; }
export function mute(m = true) { A.on = !m; applyVolumes(); }
/** Output level of the final mix (for meters / tests). */
export function meter() {
  if (!ctx) return { rms: 0, peak: 0 };
  const d = new Float32Array(N.analyser.fftSize); N.analyser.getFloatTimeDomainData(d);
  let s = 0, p = 0; for (const x of d) { s += x * x; p = Math.max(p, Math.abs(x)); }
  return { rms: Math.sqrt(s / d.length), peak: p, limiterReduction: N.lim.reduction };
}

function setReverb(realm) {
  const R = { karakura: [1.6, 3.2, 0.5], hueco: [3.6, 2.2, 0.7], soul: [2.4, 2.8, 0.6], hell: [4.5, 1.8, 0.8], menu: [2.8, 2.6, 0.6] }[realm] || [2, 3, 0.6];
  const [sec, pow, wet] = R, sr = ctx.sampleRate, len = Math.floor(sr * sec);
  const b = ctx.createBuffer(2, len, sr);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); let lp = 0;
    for (let i = 0; i < len; i++) {
      const k = i / len, damp = 0.6 - 0.5 * k; // darker as it decays
      lp += ((Math.random() * 2 - 1) - lp) * damp;
      d[i] = lp * Math.pow(1 - k, pow) * (i < sr * 0.008 ? i / (sr * 0.008) : 1);
    }
  }
  N.verb.buffer = b; if (N.verbRet) N.verbRet.gain.setTargetAtTime(wet, now(), 0.3);
}

// ------------------------------------------------------------------ samples
async function decodeClips() {
  const names = Object.keys(CLIPS || {});
  await Promise.all(names.map(async (n) => {
    try {
      const bin = atob(CLIPS[n]); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      const buf = await ctx.decodeAudioData(u8.buffer);
      const [g] = n.split(/_(?=\d+$)/); (A.buf[g] = A.buf[g] || []).push(buf); A.buf[n] = [buf]; A.decoded++;
    } catch (e) { A.failed++; }
  }));
  A.ready = true;
  if (A.ambRealm) { const r = A.ambRealm; A.ambRealm = null; ambience(r); }
}
/** Play a sample group. o: { rate, gain, out, delay, lp, hp, pan, loop } — returns the source or null. */
function smp(group, o = {}) {
  const list = A.buf[group]; if (!list || !list.length) return null;
  let b = list[(Math.random() * list.length) | 0];
  if (list.length > 2 && b === A.last[group]) b = list[(list.indexOf(b) + 1) % list.length];
  A.last[group] = b;
  const t = now() + (o.delay || 0);
  const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = (o.rate || 1) * (o.jit === 0 ? 1 : rnd(0.94, 1.06));
  let n = s;
  if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; n.connect(f); n = f; }
  if (o.hp) { const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = o.hp; n.connect(f); n = f; }
  const g = ctx.createGain(); g.gain.value = o.gain ?? 1; n.connect(g);
  if (o.pan) { const p = ctx.createStereoPanner(); p.pan.value = o.pan; g.connect(p); p.connect(o.out || N.sfx); } else g.connect(o.out || N.sfx);
  if (o.dur) { g.gain.setValueAtTime(o.gain ?? 1, t + o.dur); g.gain.linearRampToValueAtTime(0, t + o.dur + 0.15); }
  s.start(t, o.offset || 0); if (o.dur) s.stop(t + o.dur + 0.2);
  return s;
}

// ------------------------------------------------------------------ synth primitives
let _nb = null;
const noiseBuf = () => {
  if (_nb) return _nb; const sr = ctx.sampleRate; _nb = ctx.createBuffer(1, sr * 2, sr); const d = _nb.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return _nb;
};
function env(g, t, a, peak, d, end = 0.0001) {
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a); g.gain.exponentialRampToValueAtTime(end, t + a + d);
}
function osc(type, f, t, dur, out, peak = 0.3, a = 0.005, glideTo = null, detune = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + a + dur);
  env(g, t, a, peak, dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + a + dur + 0.05); return o;
}
function noise(t, dur, out, peak = 0.3, type = 'bandpass', f = 2000, q = 1, fTo = null, a = 0.004) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf(); const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (fTo) fl.frequency.exponentialRampToValueAtTime(fTo, t + a + dur);
  const g = ctx.createGain(); env(g, t, a, peak, dur); s.connect(fl); fl.connect(g); g.connect(out); s.start(t, Math.random() * 1.5); s.stop(t + a + dur + 0.05); return g;
}
/** Sustained voice with linear attack/release (for pads, strings, choir, brass, leads). */
function voice(t, dur, out, peak, a, r) {
  const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.setValueAtTime(peak, t + Math.max(a, dur)); g.gain.linearRampToValueAtTime(0, t + Math.max(a, dur) + r); g.connect(out);
  return { g, end: t + Math.max(a, dur) + r + 0.05 };
}
const curves = {};
function distCurve(k) {
  if (curves[k]) return curves[k]; const n = 2048, c = new Float32Array(n), d = Math.tanh(k);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(k * x) / d; } return (curves[k] = c);
}

// Karplus-Strong plucked strings, rendered once per (instrument, midi note) and cached.
const KS = {
  clean: { dur: 2.0, bright: 0.55, t60: 2.4, s: 0.5 },
  steel: { dur: 1.6, bright: 0.75, t60: 2.0, s: 0.52 },
  nylon: { dur: 1.8, bright: 0.32, t60: 1.6, s: 0.5 },
  shamisen: { dur: 1.3, bright: 0.9, t60: 0.9, s: 0.56, buzz: 0.35 },
  koto: { dur: 2.0, bright: 0.7, t60: 2.2, s: 0.53 },
  bass: { dur: 1.4, bright: 0.25, t60: 1.6, s: 0.5 },
};
function ksBuf(kind, midi) {
  const key = kind + midi; if (A.ks[key]) return A.ks[key];
  const P = KS[kind], sr = ctx.sampleRate, f = mtof(midi);
  const n = Math.max(4, Math.round(sr / f - 0.5)), len = Math.floor(sr * P.dur);
  const out = ctx.createBuffer(1, len, sr), y = out.getChannelData(0), dl = new Float32Array(n);
  let lp = 0; for (let i = 0; i < n; i++) { lp += ((Math.random() * 2 - 1) - lp) * P.bright; dl[i] = lp; }
  let m = 0; for (let i = 0; i < n; i++) m += dl[i]; m /= n; for (let i = 0; i < n; i++) dl[i] -= m;
  const g = Math.pow(0.001, 1 / (f * P.t60)), s = P.s, bz = P.buzz || 0;
  let idx = 0, pk = 1e-6;
  for (let i = 0; i < len; i++) {
    const a = dl[idx], b = dl[(idx + 1) % n]; let v = g * (s * a + (1 - s) * b);
    if (bz) v = v + bz * 0.08 * Math.sign(v) * Math.min(1, Math.abs(v) * 8) * (Math.random() * 0.5 + 0.5) * Math.abs(v); // sawari buzz
    dl[idx] = v; y[i] = a; pk = Math.max(pk, Math.abs(a)); idx = (idx + 1) % n;
  }
  for (let i = 0; i < len; i++) y[i] /= pk;
  const rate = f / (sr / (n + 0.5));
  return (A.ks[key] = { buf: out, rate });
}
function pluck(kind, midi, t, dur, out, peak = 0.3, o = {}) {
  const k = ksBuf(kind, Math.round(midi)); const s = ctx.createBufferSource(); s.buffer = k.buf; s.playbackRate.value = k.rate * Math.pow(2, (midi - Math.round(midi)) / 12);
  const g = ctx.createGain(); g.gain.setValueAtTime(peak, t); g.gain.setValueAtTime(peak, t + dur); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + (o.rel ?? 0.12));
  let n = s; if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = 0.8; n.connect(f); n = f; }
  n.connect(g); g.connect(out); s.start(t); s.stop(t + dur + (o.rel ?? 0.12) + 0.05);
  if (o.bachi) noise(t, 0.012, out, peak * 0.6, 'highpass', 3000); // plectrum click
}

// ---- orchestral / band voices
function strings(m, t, dur, out, peak = 0.05, a = 0.25, r = 0.6, bright = 2600) {
  const v = voice(t, dur, out, peak, a, r); const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = bright; f.Q.value = 0.5; f.connect(v.g);
  for (const d of [-9, 0, 8]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = d; const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = rnd(4.5, 5.8); lg.gain.value = 6; lfo.connect(lg); lg.connect(o.detune); o.connect(f); o.start(t); o.stop(v.end); lfo.start(t); lfo.stop(v.end); }
}
function spicc(m, t, out, peak = 0.05) { // short bowed note
  const g = ctx.createGain(); env(g, t, 0.008, peak, 0.13); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = mtof(m) * 3; f.Q.value = 0.6; f.connect(g); g.connect(out);
  for (const d of [-7, 7]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = d; o.connect(f); o.start(t); o.stop(t + 0.2); }
}
function brass(m, t, dur, out, peak = 0.06, a = 0.03) {
  const v = voice(t, dur, out, peak, a, 0.18); const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 2;
  f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(mtof(m) * 6 + 800, t + a + 0.06); f.frequency.setTargetAtTime(mtof(m) * 3 + 500, t + a + 0.1, 0.2); f.connect(v.g);
  for (const d of [-5, 5]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(mtof(m) * 0.985, t); o.frequency.linearRampToValueAtTime(mtof(m), t + 0.05); o.detune.value = d; o.connect(f); o.start(t); o.stop(v.end); }
}
const VOWEL = { a: [[730, 1], [1090, 0.5], [2440, 0.25]], o: [[500, 1], [850, 0.45], [2600, 0.15]], u: [[350, 1], [700, 0.3], [2600, 0.1]], e: [[530, 1], [1840, 0.5], [2480, 0.3]] };
function choir(m, t, dur, out, peak = 0.05, vowel = 'a', a = 0.35, r = 0.8) {
  const v = voice(t, dur, out, peak, a, r); const bus = ctx.createGain(); bus.gain.value = 1;
  for (const [ff, gg] of VOWEL[vowel]) { const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = ff; bp.Q.value = ff / 90; const g = ctx.createGain(); g.gain.value = gg * 3.2; bus.connect(bp); bp.connect(g); g.connect(v.g); }
  for (const d of [-14, -4, 6, 15]) { // a small section: 4 slightly detuned singers with their own vibrato
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = d;
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = rnd(4.6, 5.6); lg.gain.value = 9; lfo.connect(lg); lg.connect(o.detune);
    o.connect(bus); o.start(t); o.stop(v.end); lfo.start(t); lfo.stop(v.end);
  }
  noise(t, Math.min(0.25, dur), bus, peak * 0.6, 'bandpass', 2500, 1); // breath
}
function epiano(m, t, dur, out, peak = 0.08) { // 2-op FM electric piano
  const c = ctx.createOscillator(), md = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain(); const f = mtof(m);
  c.frequency.value = f; md.frequency.value = f * 1; mg.gain.setValueAtTime(f * 2.2, t); mg.gain.exponentialRampToValueAtTime(f * 0.2, t + 0.6);
  md.connect(mg); mg.connect(c.frequency); env(g, t, 0.004, peak, dur + 0.8); c.connect(g); g.connect(out);
  const tine = ctx.createOscillator(), tg = ctx.createGain(); tine.frequency.value = f * 7; env(tg, t, 0.001, peak * 0.12, 0.15); tine.connect(tg); tg.connect(out);
  for (const o of [c, md, tine]) { o.start(t); o.stop(t + dur + 1); }
}
function bell(m, t, out, peak = 0.06, dur = 3) { // inharmonic struck metal
  for (const [r, g, d] of [[1, 1, 1], [2.76, 0.5, 0.6], [5.4, 0.25, 0.35], [8.93, 0.12, 0.2], [0.5, 0.4, 1.2]]) if (mtof(m) * r < ctx.sampleRate * 0.45) osc('sine', mtof(m) * r, t, dur * d, out, peak * g, 0.002);
}
function shakuhachi(m, t, dur, out, peak = 0.06) {
  const v = voice(t, dur, out, peak, 0.12, 0.35); const o = ctx.createOscillator(); o.type = 'triangle';
  o.frequency.setValueAtTime(mtof(m - 0.7), t); o.frequency.linearRampToValueAtTime(mtof(m), t + 0.18); // meri → kari bend
  const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(14, t + dur); lfo.connect(lg); lg.connect(o.detune);
  o.connect(v.g); o.start(t); o.stop(v.end); lfo.start(t); lfo.stop(v.end);
  const br = ctx.createGain(); br.gain.value = 0.5; br.connect(v.g); noise(t, dur, br, 0.5, 'bandpass', mtof(m) * 2, 3, null, 0.08); // breath
}
function organ(m, t, dur, out, peak = 0.04) {
  const v = voice(t, dur, out, peak, 0.06, 0.4); for (const [r, g] of [[0.5, 0.6], [1, 1], [2, 0.5], [3, 0.3], [4, 0.2]]) { const o = ctx.createOscillator(), gg = ctx.createGain(); o.frequency.value = mtof(m) * r; gg.gain.value = g; o.connect(gg); gg.connect(v.g); o.start(t); o.stop(v.end); }
}
// ---- drums
function kick(t, out, peak = 0.9) { osc('sine', 150, t, 0.28, out, peak, 0.001, 42); noise(t, 0.012, out, peak * 0.4, 'highpass', 3000); }
function snare(t, out, peak = 0.5) { noise(t, 0.16, out, peak, 'bandpass', 1900, 0.6); osc('triangle', 220, t, 0.08, out, peak * 0.6, 0.001, 160); noise(t, 0.05, out, peak * 0.5, 'highpass', 5000); }
function hat(t, out, peak = 0.12, open = false) { noise(t, open ? 0.28 : 0.035, out, peak, 'highpass', 8000); }
function crash(t, out, peak = 0.25) { noise(t, 1.8, out, peak, 'highpass', 5000, 0.5); noise(t, 1.2, out, peak * 0.5, 'bandpass', 3500, 0.8); }
function tom(t, out, f = 110, peak = 0.5) { osc('sine', f, t, 0.35, out, peak, 0.001, f * 0.6); noise(t, 0.04, out, peak * 0.3, 'lowpass', 1200); }
function taiko(t, out, peak = 0.9, f = 62) { // big drum: body + skin + air
  osc('sine', f * 1.6, t, 0.7, out, peak, 0.002, f); osc('sine', f * 2.6, t, 0.15, out, peak * 0.3, 0.001, f * 1.4);
  noise(t, 0.3, out, peak * 0.5, 'lowpass', 500, 0.7, 120); noise(t, 0.02, out, peak * 0.25, 'bandpass', 1500, 1);
}
function ka(t, out, peak = 0.2) { noise(t, 0.03, out, peak, 'bandpass', 2600, 4); osc('square', 1200, t, 0.02, out, peak * 0.3); } // rim / wood
function clap(t, out, peak = 0.25) { for (let i = 0; i < 3; i++) noise(t + i * 0.011, 0.02, out, peak * (i === 2 ? 1 : 0.6), 'bandpass', 1300, 1.2); noise(t + 0.022, 0.12, out, peak * 0.4, 'bandpass', 1500, 0.9); }
function shaker(t, out, peak = 0.05) { noise(t, 0.05, out, peak, 'highpass', 6500, 0.7, null, 0.015); }

// ------------------------------------------------------------------ SFX
const LIMIT = { swing: 4, hit: 5, hitHeavy: 3, clang: 3, step: 3, foot: 2, roar: 2, explode: 3, ui: 2, hurt: 2, bone: 2, scream: 2 };
const DUCK = { explode: 0.6, cero: 0.55, ceroBlast: 0.5, getsuga: 0.55, choirHit: 0.35, release: 0.3, garganta: 0.5, menosRoar: 0.5, thunder: 0.6, hitHeavy: 0.8 };
function duck(amount, hold = 0.25) { const t = now(); N.duck.gain.cancelScheduledValues(t); N.duck.gain.setTargetAtTime(amount, t, 0.015); N.duck.gain.setTargetAtTime(1, t + hold, 0.35); }

/** Spatial output node for a world position (THREE.Vector3 or {x,y,z}). */
function spatial(pos, out) {
  const p = ctx.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 5; p.maxDistance = 120; p.rolloffFactor = 0.9;
  if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y || 0; p.positionZ.value = pos.z; } else p.setPosition(pos.x, pos.y || 0, pos.z);
  const L = A.listener, d = Math.hypot(pos.x - L.x, (pos.y || 0) - L.y, pos.z - L.z);
  const air = ctx.createBiquadFilter(); air.type = 'lowpass'; air.frequency.value = clamp(22000 * Math.exp(-d / 45), 900, 20000);
  p.connect(air); air.connect(out); return p;
}

/** sfxPlay(name, k = volume scale, pos = optional world position for 3D placement). */
export function sfxPlay(name, k = 1, pos = null) {
  if (!ctx || !A.on) return;
  const t = now();
  if (A.last['@' + name] && t - A.last['@' + name] < 0.025) return; // no machine-gun stacking
  A.last['@' + name] = t;
  const lim = LIMIT[name]; if (lim) { const c = (A.voices[name] || []).filter((x) => x > t); if (c.length >= lim) return; c.push(t + 0.15); A.voices[name] = c; }
  if (pos && A.listener && Math.hypot(pos.x - A.listener.x, pos.z - A.listener.z) > 140) return;
  const gate = ctx.createGain(); gate.gain.value = k; gate.connect(pos ? spatial(pos, N.sfx) : N.sfx);
  const o = gate, U = N.ui;
  if (DUCK[name]) duck(DUCK[name]);
  try { SFX[name] ? SFX[name](t, o, k, U) : SFX.ui(t, U); } catch (e) { /* never let audio break the game */ }
}
/** sfxAt(name, pos, k): same as sfxPlay with a 3D position. */
export const sfxAt = (name, pos, k = 1) => sfxPlay(name, k, pos);

const SFX = {
  // --- blades
  swing(t, o) { smp('swish', { out: o, gain: 0.55, rate: rnd(1, 1.2) }) || noise(t, 0.12, o, 0.25, 'bandpass', 1200, 0.8, 5000); noise(t, 0.1, o, 0.07, 'bandpass', 2500, 1.2, 7000); },
  swingHeavy(t, o) { smp('swish', { out: o, gain: 0.7, rate: rnd(0.62, 0.75) }); smp('sword', { out: o, gain: 0.22, rate: 0.8, hp: 1500 }); noise(t, 0.26, o, 0.22, 'bandpass', 400, 0.7, 2600); osc('sine', 80, t, 0.2, o, 0.18); },
  hit(t, o) { smp('impact', { out: o, gain: 0.55, rate: rnd(1.05, 1.25) }); smp('sword', { out: o, gain: 0.18, rate: 1.3, hp: 2500, dur: 0.12 }); noise(t, 0.06, o, 0.3, 'highpass', 2200); osc('sine', 140, t, 0.08, o, 0.35, 0.001, 60); },
  hitHeavy(t, o) {
    smp('impact', { out: o, gain: 0.8, rate: rnd(0.7, 0.85) }); smp('thud', { out: o, gain: 0.5, rate: 0.8 }); smp('bone', { out: o, gain: 0.3, rate: 0.9 });
    osc('sine', 110, t, 0.35, o, 0.7, 0.002, 34); noise(t, 0.25, o, 0.35, 'lowpass', 2500, 0.8, 300);
  },
  clang(t, o, k) { smp('clash', { out: o, gain: 0.75 * Math.min(1, k + 0.4), rate: rnd(0.95, 1.1) }) || (osc('square', 2100, t, 0.3, o, 0.12), osc('sine', 3200, t, 0.6, o, 0.08)); noise(t, 0.04, o, 0.35, 'highpass', 4000); osc('sine', 2637, t, 0.9, o, 0.035); osc('sine', 3951, t, 0.7, o, 0.025); },
  clashBig(t, o) { SFX.clang(t, o, 1); smp('clash', { out: o, gain: 0.6, rate: 0.7, delay: 0.02 }); osc('sine', 60, t, 0.5, o, 0.6, 0.002, 30); noise(t, 0.5, o, 0.2, 'highpass', 6000); },
  justBlock(t, o) { smp('clash', { out: o, gain: 0.6, rate: 1.25 }); osc('sine', 1568, t, 0.6, o, 0.16); osc('sine', 2349, t + 0.015, 0.55, o, 0.12); osc('sine', 3136, t + 0.03, 0.5, o, 0.06); noise(t, 0.04, o, 0.4, 'highpass', 6000); },
  guard(t, o) { smp('clash', { out: o, gain: 0.35, rate: 0.85, lp: 3000 }); osc('square', 300, t, 0.06, o, 0.1, 0.002, 200); noise(t, 0.05, o, 0.2, 'bandpass', 2500); },
  hurt(t, o) { smp('thud', { out: o, gain: 0.5 }); osc('sawtooth', 220, t, 0.15, o, 0.1, 0.002, 110); noise(t, 0.12, o, 0.25, 'lowpass', 1500); },
  bone(t, o) { smp('bone', { out: o, gain: 0.8 }); osc('sine', 90, t, 0.15, o, 0.4, 0.001, 45); },
  // --- movement
  step(t, o) { // flash step (shunpo / hirenkyaku): a tight air "fwip" with a pressure pop
    noise(t, 0.09, o, 0.35, 'bandpass', 6000, 1.5, 900, 0.01); noise(t + 0.02, 0.12, o, 0.2, 'highpass', 4000, 0.7, null, 0.02);
    smp('swish', { out: o, gain: 0.35, rate: 1.6 }); osc('sine', 70, t, 0.07, o, 0.4, 0.002, 40);
  },
  shunpo(t, o) { SFX.step(t, o); },
  sonido(t, o) { noise(t, 0.12, o, 0.3, 'bandpass', 3500, 2, 600, 0.008); osc('sawtooth', 55, t, 0.12, o, 0.12, 0.004, 35); osc('sine', 1800, t, 0.08, o, 0.06, 0.002, 3600); smp('swish', { out: o, gain: 0.3, rate: 1.3 }); },
  jump(t, o) { noise(t, 0.1, o, 0.12, 'bandpass', 1200, 0.8, 2500); },
  land(t, o) { smp('step', { out: o, gain: 0.6, rate: 0.7 }); osc('sine', 80, t, 0.12, o, 0.3, 0.002, 40); noise(t, 0.12, o, 0.18, 'lowpass', 700); },
  foot(t, o, k) { // footsteps; surface follows realm
    const r = A.realm;
    if (r === 'hueco') { noise(t, 0.09, o, 0.12, 'bandpass', 2600, 0.6, 1500, 0.01); noise(t, 0.04, o, 0.1, 'lowpass', 500); }
    else smp(r === 'soul' ? 'stepwood' : 'step', { out: o, gain: r === 'soul' ? 0.55 : 0.4, rate: rnd(0.9, 1.1) }) || noise(t, 0.05, o, 0.12, 'bandpass', 2000, 0.6);
  },
  // --- spirit energy
  reiatsu(t, o) { // heavy spiritual pressure: sub rumble + air pressure
    const g = ctx.createGain(); g.connect(o); const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 7; lg.gain.value = 0.4; lfo.connect(lg); lg.connect(g.gain); lfo.start(t); lfo.stop(t + 2);
    osc('sawtooth', 38, t, 1.6, g, 0.3, 0.3); osc('sine', 52, t, 1.6, g, 0.5, 0.3); noise(t, 1.6, o, 0.35, 'lowpass', 180, 1, 90, 0.3); noise(t, 1.4, o, 0.08, 'bandpass', 900, 3, 2400, 0.4);
  },
  charge(t, o) { osc('sawtooth', 110, t, 1.0, o, 0.1, 0.05, 880); osc('square', 112, t, 1.0, o, 0.05, 0.05, 900); noise(t, 1.0, o, 0.12, 'bandpass', 600, 3, 5000, 0.2); osc('sine', 50, t, 1.0, o, 0.25, 0.3); },
  ceroCharge(t, o) { // crackling red sphere: FM buzz rising + sparks
    const c = ctx.createOscillator(), m = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain(); c.type = 'sawtooth'; c.frequency.setValueAtTime(80, t); c.frequency.exponentialRampToValueAtTime(420, t + 1.1);
    m.frequency.setValueAtTime(31, t); m.frequency.linearRampToValueAtTime(140, t + 1.1); mg.gain.value = 120; m.connect(mg); mg.connect(c.frequency); env(g, t, 0.6, 0.12, 0.6);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(5000, t + 1.1); c.connect(f); f.connect(g); g.connect(o); c.start(t); m.start(t); c.stop(t + 1.3); m.stop(t + 1.3);
    for (let i = 0; i < 8; i++) noise(t + i * 0.12 + rnd(0, 0.05), 0.02, o, 0.15, 'highpass', 6000);
    noise(t, 1.2, o, 0.2, 'lowpass', 300, 1, 120, 0.5);
  },
  ceroBlast(t, o) {
    smp('boom', { out: o, gain: 0.8, rate: 0.6 }); osc('sawtooth', 95, t, 0.9, o, 0.35, 0.01, 36); osc('sine', 44, t, 1.1, o, 0.75, 0.01, 28);
    noise(t, 1.0, o, 0.5, 'lowpass', 3200, 1, 250); noise(t, 0.6, o, 0.25, 'bandpass', 1800, 2, 600); N.verbIn && osc('sawtooth', 190, t, 0.6, N.verbIn, 0.06, 0.01, 60);
  },
  cero(t, o) { SFX.ceroBlast(t, o); },
  getsuga(t, o) { smp('sword', { out: o, gain: 0.5, rate: 0.75 }); smp('boom', { out: o, gain: 0.5, rate: 0.75, delay: 0.05 }); noise(t, 0.55, o, 0.5, 'bandpass', 600, 0.6, 3400); osc('sine', 45, t, 0.7, o, 0.7, 0.01, 30); osc('sawtooth', 170, t, 0.45, o, 0.1, 0.01, 85); },
  kido(t, o) { osc('triangle', 660, t, 0.25, o, 0.15, 0.005, 1320); osc('sine', 990, t + 0.03, 0.3, o, 0.06); noise(t, 0.22, o, 0.2, 'bandpass', 3000, 3, 6000); },
  fire(t, o) { smp('flame', { out: o, gain: 0.7 }) || noise(t, 0.4, o, 0.4, 'lowpass', 1200, 1, 300); osc('sine', 70, t, 0.3, o, 0.25); },
  ice(t, o) { smp('clash', { out: o, gain: 0.25, rate: 1.8 }); osc('sine', 2400, t, 0.35, o, 0.08); osc('sine', 3100, t + 0.03, 0.3, o, 0.07); noise(t, 0.25, o, 0.25, 'highpass', 6000); },
  thunder(t, o) { smp('thunder', { out: o, gain: 0.6, dur: 1.6 }); noise(t, 0.25, o, 0.5, 'highpass', 2500); osc('square', 60, t, 0.3, o, 0.15, 0.002, 30); },
  arrow(t, o) { // Quincy Heilig Pfeil: bright reishi zip + crystalline tail
    noise(t, 0.09, o, 0.25, 'bandpass', 3500, 3, 9000); osc('sine', 1400, t, 0.1, o, 0.07, 0.002, 2800); osc('triangle', 2093, t, 0.25, o, 0.04); osc('sine', 3520, t + 0.01, 0.3, o, 0.025);
    smp('swish', { out: o, gain: 0.25, rate: 1.8 });
  },
  explode(t, o, k) { smp('boom', { out: o, gain: 0.85, rate: rnd(0.7, 0.9) }); noise(t, 0.6, o, 0.5, 'lowpass', 2000, 1, 100); osc('sine', 55, t, 0.6, o, 0.6, 0.002, 30); },
  heal(t, o, k, U) { for (const [i, m] of [72, 76, 79, 84].entries()) { osc('sine', mtof(m), t + i * 0.07, 0.6, o, 0.07); osc('sine', mtof(m) * 2, t + i * 0.07, 0.3, o, 0.02); } noise(t, 0.6, o, 0.06, 'highpass', 7000, 0.7, null, 0.2); },
  rankup(t, o, k, U) { osc('triangle', 880, t, 0.15, U, 0.1); osc('triangle', 1320, t + 0.06, 0.25, U, 0.1); smp('swish', { out: U, gain: 0.3, rate: 1.5 }); },
  taiko(t, o) { taiko(t, o, 1); taiko(t + 0.12, o, 0.6, 70); if (N.verbIn) taiko(t, N.verbIn, 0.4); ka(t, o, 0.2); },
  choirHit(t, o) { releaseHit(t, o, 1); },
  release(t, o) { releaseHit(t, o, 1.2); },
  heartbeat(t, o) { osc('sine', 55, t, 0.12, o, 0.8, 0.005, 40); osc('sine', 50, t + 0.18, 0.14, o, 0.6, 0.005, 38); noise(t, 0.06, o, 0.15, 'lowpass', 200); },
  garganta(t, o) { // the sky tears open: cracking, a black roar from inside, low suction
    for (let i = 0; i < 14; i++) noise(t + i * 0.06 + rnd(0, 0.04), 0.03, o, 0.3 * (1 - i / 16), 'bandpass', rnd(1500, 5000), 4);
    smp('clash', { out: o, gain: 0.3, rate: 0.4 }); noise(t, 1.5, o, 0.45, 'bandpass', 180, 1.5, 2200, 0.25); osc('sawtooth', 42, t, 1.6, o, 0.22, 0.3, 26);
    smp('roar', { out: o, gain: 0.45, rate: 0.5, delay: 0.25, lp: 1800 }); if (N.verbIn) smp('scream', { out: N.verbIn, gain: 0.25, rate: 0.45, delay: 0.4 });
  },
  skyTear(t, o) { SFX.garganta(t, o); },
  senkaimon(t, o) { // the Senkaimon: shoji slides, a temple bell, a rush of light
    smp('bell', { out: o, gain: 0.35, rate: 0.6 }); smp('gong', { out: o, gain: 0.35, rate: 0.8, delay: 0.1 }); for (const m of [62, 69, 74, 81]) osc('sine', mtof(m), t + 0.1, 1.6, o, 0.05, 0.3);
    noise(t, 1.4, o, 0.15, 'highpass', 3000, 0.7, null, 0.5);
  },
  devour(t, o) { smp('bone', { out: o, gain: 0.6, rate: 1.2 }); smp('roar', { out: o, gain: 0.35, rate: 1.4, dur: 0.3 }); osc('sawtooth', 110, t, 0.25, o, 0.12, 0.002, 55); },
  roar(t, o, k) { // hollow roar: layered sample, one copy down an octave, plus synth throat
    smp('roar', { out: o, gain: 0.9, rate: rnd(0.75, 0.95) }); smp('roar', { out: o, gain: 0.5, rate: rnd(0.45, 0.55), lp: 1200 }); smp('scream', { out: o, gain: 0.25, rate: rnd(0.8, 1), hp: 1200 });
    osc('sawtooth', 70, t, 0.9, o, 0.12, 0.08, 50); osc('sawtooth', 71.5, t, 0.9, o, 0.12, 0.08, 51);
  },
  hollowScream(t, o) { smp('scream', { out: o, gain: 0.8, rate: rnd(0.65, 0.85) }); smp('roar', { out: o, gain: 0.4, rate: 0.6 }); },
  menosRoar(t, o) { smp('menos', { out: o, gain: 1, rate: 0.85, jit: 0 }) || SFX.roar(t, o); smp('roar', { out: o, gain: 0.5, rate: 0.4, lp: 900 }); osc('sine', 36, t, 3, o, 0.5, 0.4); },
  kill(t, o) { noise(t, 0.6, o, 0.06, 'bandpass', 900, 1, 6000, 0.05); osc('sine', 600, t, 0.6, o, 0.025, 0.01, 1800); }, // a hollow purified: rising dissolve
  chain(t, o) { smp('chain', { out: o, gain: 0.6 }); },
  gong(t, o) { smp('gong', { out: o, gain: 0.7 }) || bell(45, t, o, 0.1); },
  bell(t, o) { smp('bell', { out: o, gain: 0.6 }) || bell(81, t, o, 0.06); },
  // --- UI
  ui(t, U) { osc('triangle', 1400, t, 0.04, U || N.ui, 0.07); noise(t, 0.02, U || N.ui, 0.05, 'highpass', 6000); },
  uiHover(t, o, k, U) { osc('sine', 2100, t, 0.03, U, 0.03); },
  uiOk(t, o, k, U) { osc('triangle', 880, t, 0.08, U, 0.09); osc('triangle', 1320, t + 0.05, 0.12, U, 0.09); smp('sword', { out: U, gain: 0.12, rate: 1.4, hp: 3000, dur: 0.25 }); },
  uiBack(t, o, k, U) { osc('triangle', 1100, t, 0.06, U, 0.07); osc('triangle', 740, t + 0.05, 0.08, U, 0.07); },
  uiWhoosh(t, o, k, U) { smp('swish', { out: U, gain: 0.45, rate: 0.8 }); noise(t, 0.3, U, 0.12, 'bandpass', 800, 0.9, 4000, 0.08); },
};
function releaseHit(t, o, k) {
  // Orchestral "release" hit: choir + brass chord in the realm key, taiko, crash, sub drop. Original voicing.
  const root = { karakura: 52, hueco: 45, soul: 50, hell: 48, menu: 50 }[A.realm] || 50;
  const ch = [root - 12, root, root + 7, root + 12, root + 15, root + 19];
  for (const m of ch) { choir(m, t, 0.9, o, 0.05 * k, 'a', 0.03, 1.4); brass(m, t, 0.35, o, 0.035 * k, 0.01); }
  if (N.verbIn) for (const m of ch.slice(1)) choir(m, t, 1.2, N.verbIn, 0.03, 'a', 0.03, 1.5);
  taiko(t, o, 1); kick(t, o, 0.8); crash(t, o, 0.3); osc('sine', 36, t, 1.6, o, 0.8, 0.005, 26); smp('boom', { out: o, gain: 0.5, rate: 0.55 });
}

let hbTimer = null;
export function heartbeat(beats = 4, onDone) {
  if (!ctx) { onDone && onDone(); return; }
  let i = 0; clearInterval(hbTimer);
  sfxPlay('heartbeat');
  hbTimer = setInterval(() => { i++; if (i >= beats) { clearInterval(hbTimer); onDone && onDone(); return; } sfxPlay('heartbeat'); }, 1000 * 60 / (55 - i * 4));
}

// ------------------------------------------------------------------ listener / 3D
/** Move the 3D listener (call every frame with the camera; done automatically via window.__R). */
export function setListener(cam) {
  if (!ctx || !cam) return; const L = ctx.listener, p = cam.position; if (!p) return;
  A.listener = { x: p.x, y: p.y, z: p.z };
  const e = cam.matrixWorld && cam.matrixWorld.elements; let fx = 0, fy = 0, fz = -1, ux = 0, uy = 1, uz = 0;
  if (e) { fx = -e[8]; fy = -e[9]; fz = -e[10]; ux = e[4]; uy = e[5]; uz = e[6]; }
  const T = now() + 0.02;
  if (L.positionX) { L.positionX.linearRampToValueAtTime(p.x, T); L.positionY.linearRampToValueAtTime(p.y, T); L.positionZ.linearRampToValueAtTime(p.z, T); L.forwardX.linearRampToValueAtTime(fx, T); L.forwardY.linearRampToValueAtTime(fy, T); L.forwardZ.linearRampToValueAtTime(fz, T); L.upX.linearRampToValueAtTime(ux, T); L.upY.linearRampToValueAtTime(uy, T); L.upZ.linearRampToValueAtTime(uz, T); }
  else { L.setPosition(p.x, p.y, p.z); L.setOrientation(fx, fy, fz, ux, uy, uz); }
}

// ------------------------------------------------------------------ ambience
const AMB = {
  menu: { loops: [['amb_wind', 0.25, 1400]], events: [] },
  karakura: { // summer evening in town
    loops: [['amb_crickets', 0.32, 9000], ['amb_traffic', 0.28, 650], ['amb_wind', 0.12, 900]],
    events: [[[8, 22], () => smp('crow', { out: N.amb, gain: rnd(0.15, 0.35), pan: rnd(-0.8, 0.8), lp: 5000 }) || smp('crows', { out: N.amb, gain: 0.25, pan: rnd(-0.6, 0.6) })],
      [[25, 50], () => smp('crows', { out: N.amb, gain: rnd(0.15, 0.25), pan: rnd(-0.7, 0.7), lp: 4500 })],
      [[14, 30], () => higurashi(now(), rnd(-0.8, 0.8))],
      [[9, 20], () => carPass(now())],
      [[50, 90], () => trainPass(now())]],
  },
  soul: { // Seireitei: wind over white walls, furin chimes, a shishi-odoshi, a far temple bell
    loops: [['amb_wind', 0.4, 6000]], wind: [700, 0.03],
    events: [[[2.5, 8], () => furin(now())], [[20, 40], () => shishiOdoshi(now())], [[35, 70], () => templeBell(now())], [[12, 26], () => smp('crow', { out: N.amb, gain: 0.12, pan: rnd(-0.9, 0.9), lp: 3000, rate: 0.9 })]],
  },
  hueco: { // endless white desert under a black sky
    loops: [['amb_desert', 0.45, 7000]], wind: [450, 0.09],
    events: [[[10, 24], () => distantHowl(now())], [[6, 14], () => gust(now())], [[18, 40], () => sandSlide(now())]],
  },
  hell: { // chains, fire and the voices of the damned
    loops: [['amb_abyss', 0.36, 5000], ['amb_fire', 0.22, 4000]],
    drone: true,
    events: [[[5, 13], () => smp('chain', { out: N.amb, gain: rnd(0.12, 0.3), rate: rnd(0.5, 0.8), pan: rnd(-0.8, 0.8) })], [[9, 20], () => smp('moan', { out: N.amb, gain: rnd(0.12, 0.22), rate: rnd(0.5, 0.7), pan: rnd(-0.7, 0.7), lp: 1600 })],
      [[22, 45], () => smp('thunder', { out: N.amb, gain: 0.3, rate: 0.55, lp: 600 })]],
  },
};
/** Crossfade to a realm's ambience: 'karakura' | 'hueco' | 'soul' (seireitei) | 'hell' | 'menu' | null (silence). */
export function ambience(realm) {
  const r = realm == null ? null : REALM(realm);
  if (!ctx) { A.ambRealm = r; return; }
  if (r === A.ambRealm && A.amb) return;
  A.ambRealm = r;
  if (!A.ready) return; // will be started when the clips have decoded
  const t = now();
  if (A.amb) { const old = A.amb; old.alive = false; old.g.gain.setTargetAtTime(0, t, 1.2); setTimeout(() => { try { old.nodes.forEach((n) => n.stop()); old.g.disconnect(); } catch {} }, 6000); }
  A.amb = null; if (!r) return;
  const def = AMB[r]; const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(1, t + 0.2, 1.2); g.connect(N.amb);
  const S = { g, nodes: [], alive: true, ev: def.events.map(([rng]) => t + rnd(rng[0] * 0.3, rng[1] * 0.6)), def };
  for (const [clip, gain, lp] of def.loops) {
    const b = A.buf[clip]; if (!b) continue; const s = ctx.createBufferSource(); s.buffer = b[0]; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; const gg = ctx.createGain(); gg.gain.value = gain;
    s.connect(f); f.connect(gg); gg.connect(g); s.start(t, Math.random() * b[0].duration); S.nodes.push(s);
  }
  if (def.wind) windBed(S, g, def.wind[0], def.wind[1]);
  if (r === 'hueco') { const s = ctx.createBufferSource(); s.buffer = noiseBuf(); s.loop = true; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 5000; f.Q.value = 0.4; const gg = ctx.createGain(); gg.gain.value = 0.02; s.connect(f); f.connect(gg); gg.connect(g); s.start(t); S.nodes.push(s); }
  if (def.drone) for (const [fr, gn] of [[41.2, 0.09], [43.6, 0.06], [61.7, 0.03]]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 160; const gg = ctx.createGain(); gg.gain.value = gn; o.connect(f); f.connect(gg); gg.connect(g); o.start(t); S.nodes.push(o); }
  A.amb = S;
  if (r !== 'menu') setReverb(r);
}
function windBed(S, out, f, gain) { // steady synthesized wind that slowly breathes (fills gaps in the recorded beds)
  const t = now(), s = ctx.createBufferSource(); s.buffer = noiseBuf(); s.loop = true; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 0.9;
  const g = ctx.createGain(); g.gain.value = gain; const l1 = ctx.createOscillator(), l1g = ctx.createGain(); l1.frequency.value = 0.07; l1g.gain.value = f * 0.4; l1.connect(l1g); l1g.connect(bp.frequency);
  const l2 = ctx.createOscillator(), l2g = ctx.createGain(); l2.frequency.value = 0.13; l2g.gain.value = gain * 0.5; l2.connect(l2g); l2g.connect(g.gain);
  s.connect(bp); bp.connect(g); g.connect(out); for (const n of [s, l1, l2]) { n.start(t); S.nodes.push(n); }
}
function ambTick() {
  const S = A.amb; if (!S || !S.alive) return; const t = now();
  S.def.events.forEach(([rng, fn], i) => { if (t >= S.ev[i]) { S.ev[i] = t + rnd(rng[0], rng[1]); try { fn(); } catch {} } });
}
// synthesized ambience events
function panOut(p, out = N.amb) { const s = ctx.createStereoPanner(); s.pan.value = p; s.connect(out); return s; }
function higurashi(t, p) { // evening cicada: a falling "kana-kana-kana" trill
  const o = panOut(p); const g = ctx.createGain(); g.gain.value = 0; g.connect(o); const len = rnd(2.5, 4);
  const c = ctx.createOscillator(); c.frequency.setValueAtTime(4700, t); c.frequency.linearRampToValueAtTime(4300, t + len);
  const am = ctx.createOscillator(), ag = ctx.createGain(); am.type = 'square'; am.frequency.setValueAtTime(15, t); am.frequency.linearRampToValueAtTime(9, t + len); ag.gain.value = 0.5; am.connect(ag); ag.connect(g.gain);
  const env2 = ctx.createGain(); env2.gain.setValueAtTime(0, t); env2.gain.linearRampToValueAtTime(0.03, t + 0.4); env2.gain.setValueAtTime(0.03, t + len * 0.6); env2.gain.linearRampToValueAtTime(0, t + len);
  c.connect(env2); env2.connect(g); c.start(t); am.start(t); c.stop(t + len + 0.1); am.stop(t + len + 0.1);
}
function carPass(t) { // tyres swell past
  const d = rnd(3, 6), p = panOut(0); p.pan.setValueAtTime(rnd(-1, -0.4), t); p.pan.linearRampToValueAtTime(rnd(0.4, 1), t + d);
  const s = ctx.createBufferSource(); s.buffer = noiseBuf(); s.loop = true; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(900, t + d / 2); f.frequency.linearRampToValueAtTime(250, t + d);
  const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.08, t + d / 2); g.gain.linearRampToValueAtTime(0, t + d); s.connect(f); f.connect(g); g.connect(p); s.start(t); s.stop(t + d + 0.1);
}
function trainPass(t) { // a level crossing rings, then a commuter train clatters by in the distance
  const p = panOut(rnd(-0.5, 0.5));
  for (let i = 0; i < 16; i++) { const tt = t + i * 0.42; osc('square', i % 2 ? 700 : 760, tt, 0.25, p, 0.012, 0.002); osc('sine', i % 2 ? 1400 : 1520, tt, 0.25, p, 0.01, 0.002); }
  const t0 = t + 3, d = 7; const rp = panOut(0); rp.pan.setValueAtTime(-0.9, t0); rp.pan.linearRampToValueAtTime(0.9, t0 + d);
  const s = ctx.createBufferSource(); s.buffer = noiseBuf(); s.loop = true; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 400; const g = ctx.createGain();
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.12, t0 + d * 0.45); g.gain.linearRampToValueAtTime(0, t0 + d); s.connect(f); f.connect(g); g.connect(rp); s.start(t0); s.stop(t0 + d + 0.1);
  for (let i = 0; i < 20; i++) { const tt = t0 + 0.6 + i * 0.32 + (i % 2) * 0.09; const k = Math.sin(Math.PI * (tt - t0) / d); noise(tt, 0.05, rp, 0.07 * k, 'bandpass', 900, 2); osc('sine', 90, tt, 0.06, rp, 0.06 * k); }
}
const MIYAKO = [74, 75, 79, 81, 82, 86, 87, 91]; // D "in" scale, high
function furin(t) { const p = panOut(rnd(-0.7, 0.7)); const n = 1 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) { const m = pick(MIYAKO) + 12; bell(m, t + i * rnd(0.12, 0.3), p, 0.012, 2.2); } }
function shishiOdoshi(t) { const p = panOut(rnd(-0.6, 0.6)); osc('sine', 820, t, 0.05, p, 0.15, 0.001, 500); noise(t, 0.04, p, 0.1, 'bandpass', 1800, 5); osc('sine', 420, t + 0.002, 0.12, p, 0.06, 0.001); if (N.verbIn) osc('sine', 820, t, 0.05, N.verbIn, 0.08, 0.001, 500); }
function templeBell(t) { const p = panOut(rnd(-0.4, 0.4)); smp('gong', { out: p, gain: 0.18, rate: 0.5, lp: 1500 }) || bell(38, t, p, 0.03, 6); if (N.verbIn) bell(38, t, N.verbIn, 0.015, 5); }
function distantHowl(t) { const p = panOut(rnd(-0.9, 0.9)); const s = smp(Math.random() < 0.5 ? 'scream' : 'roar', { out: p, gain: rnd(0.08, 0.16), rate: rnd(0.45, 0.6), lp: 900 }); if (N.verbIn) smp('scream', { out: N.verbIn, gain: 0.08, rate: 0.5, lp: 1200 }); return s; }
function gust(t) { const p = panOut(rnd(-0.8, 0.8)); const d = rnd(2, 4); noise(t, d, p, 0.06, 'bandpass', rnd(300, 600), 2.5, rnd(900, 1500), d * 0.4); }
function sandSlide(t) { const p = panOut(rnd(-0.8, 0.8)); noise(t, 2.5, p, 0.04, 'highpass', 3000, 0.5, 6000, 1); }

// ------------------------------------------------------------------ music
// Section = a looping original cue. Each owns an output gain (crossfaded) and a set of stem gains
// (intensity layers). play(step16, time, secondsPer16th, stems) schedules notes for one 16th.
const STEMS = ['base', 'drums', 'gtr', 'str', 'lead', 'brass', 'choir', 'color'];
function mkSection(name, def) {
  const g = ctx.createGain(); g.gain.value = 0; g.connect(N.music); const verb = ctx.createGain(); verb.gain.value = def.verb ?? 0.25; g.connect(verb); verb.connect(N.musicVerb);
  const st = {};
  for (const s of STEMS) { const sg = ctx.createGain(); sg.gain.value = def.layers ? 0 : 1; sg.connect(g); st[s] = sg; }
  // guitar amp: HPF → drive → cab sim → Haas double (L/R)
  const amp = (drive, lp) => {
    const inp = ctx.createGain(), hp = ctx.createBiquadFilter(), sh = ctx.createWaveShaper(), c1 = ctx.createBiquadFilter(), c2 = ctx.createBiquadFilter(), c3 = ctx.createBiquadFilter(), out = ctx.createGain();
    hp.type = 'highpass'; hp.frequency.value = 90; sh.curve = distCurve(drive); sh.oversample = '4x'; c1.type = 'lowpass'; c1.frequency.value = lp; c1.Q.value = 0.9; c2.type = 'peaking'; c2.frequency.value = 1700; c2.gain.value = 4; c2.Q.value = 1; c3.type = 'peaking'; c3.frequency.value = 420; c3.gain.value = -4; c3.Q.value = 1;
    inp.connect(hp); hp.connect(sh); sh.connect(c3); c3.connect(c2); c2.connect(c1); out.gain.value = 0.16;
    const pl = ctx.createStereoPanner(), pr = ctx.createStereoPanner(), dl = ctx.createDelay(0.05); pl.pan.value = -0.75; pr.pan.value = 0.75; dl.delayTime.value = 0.016;
    c1.connect(pl); c1.connect(dl); dl.connect(pr); pl.connect(out); pr.connect(out); return { inp, out };
  };
  const rhythm = amp(9, 4800); rhythm.out.connect(st.gtr);
  const lead = amp(14, 5200); const ld = ctx.createDelay(1); ld.delayTime.value = 60 / def.bpm * 0.75; const fb = ctx.createGain(); fb.gain.value = 0.28; lead.out.connect(st.lead); lead.out.connect(ld); ld.connect(fb); fb.connect(ld); fb.connect(st.lead);
  const S = { name, def, g, st, rg: rhythm.inp, lg: lead.inp, step: 0, nextT: 0, loops: 0, active: false };
  return S;
}
function section(name) { if (!A.sections[name]) A.sections[name] = mkSection(name, SONGS[name]); return A.sections[name]; }

// --- chord helpers
const tri = (r, q) => q === 'M' ? [r, r + 4, r + 7] : q === 'd' ? [r, r + 3, r + 6] : q === 's' ? [r, r + 5, r + 7] : [r, r + 3, r + 7];
const parse = (s) => s.trim().split(/\s+/).map((x) => { const [n, d] = x.split(':'); return [n === '-' ? null : +n, +(d || 4)]; });
function melody(seq) { const out = []; let p = 0; for (const [n, d] of parse(seq)) { out.push([p, n, d]); p += d; } return { notes: out, len: p }; }
function melAt(mel, step, bars) { const pos = step % (bars * 16); return mel.notes.filter((x) => x[0] === pos); }

// Shared band arrangement for combat / boss cues. cfg: roots, quality, riff, flavour, mel, oct
function bandPlay(S, s, t, spb, cfg, boss) {
  const st = S.st, bar = Math.floor(s / 16) % cfg.roots.length, s16 = s % 16, root = cfg.roots[bar], q = cfg.q[bar], I = A.intensity;
  const ch = tri(root, q);
  // riff (rhythm guitar): x = power chord, m = palm-muted chug, . = rest
  const riff = (boss ? cfg.bossRiff : cfg.riff)[bar % 2], c = riff[s16];
  if (c === 'x') for (const m of [root, root + 7, root + 12]) pluck('steel', m, t, spb * 2.4, S.rg, 0.5);
  else if (c === 'm') pluck('steel', root, t, spb * 0.7, S.rg, 0.45, { lp: 900, rel: 0.04 });
  // bass
  if (s16 % 2 === 0 || (boss && I > 4)) pluck('bass', root >= 40 ? root - 12 : root, t, spb * 1.6, st.base, 0.55, { lp: 700 });
  // drums
  const D = st.drums, half = cfg.half;
  if (half) { if (s16 === 0 || s16 === 10) kick(t, D); if (s16 === 8) snare(t, D, 0.55); }
  else { if (s16 % 8 === 0 || s16 === 10 || (boss && I > 3 && s16 % 2 === 0)) kick(t, D, 0.8); if (s16 === 4 || s16 === 12) snare(t, D, 0.5); }
  if (I > 2.5 ? true : s16 % 2 === 0) hat(t, D, s16 % 4 === 2 ? 0.1 : 0.06, false);
  if (s16 === 0 && bar % 4 === 0) crash(t, D, 0.18);
  if (s16 === 14 && bar % 4 === 3) { tom(t, D, 140); tom(t + spb, D, 100); }
  // taiko layer (orchestral weight)
  if ([0, 7, 10].includes(s16) || (cfg.flavour === 'shamisen' && s16 % 4 === 2)) taiko(t, D, 0.45 + (s16 === 0 ? 0.3 : 0), cfg.flavour === 'shamisen' ? 58 : 66);
  // strings ostinato
  { const m = ch[[0, 1, 2, 1][s16 % 4]] + 12 + (cfg.oct || 0); spicc(m, t, st.str, 0.045); if (s16 % 8 === 0) spicc(m + 12, t, st.str, 0.03); }
  if (s16 === 0) strings(root + 24, t, spb * 15, st.str, 0.02, 0.1, 0.3);
  // brass stabs
  if ((boss ? [0, 3, 6, 10] : [0, 6]).includes(s16)) for (const m of ch) brass(m + 12, t, spb * 1.2, st.brass, 0.035);
  // choir: sustained chord, plus rhythmic chant in boss cues
  if (s16 === 0) for (const m of [ch[0] + 12, ch[1] + 12, ch[2] + 12, ch[0] + 24]) choir(m, t, spb * 15, st.choir, 0.025, bar % 2 ? 'o' : 'a');
  if (boss && s16 % 4 === 0) choir(ch[s16 % 8 === 0 ? 0 : 2] + 24, t, spb * 1.5, st.choir, 0.03, s16 % 8 === 0 ? 'a' : 'e', 0.02, 0.15);
  // lead
  for (const [, n, d] of melAt(boss ? cfg.bossMel : cfg.mel, s, cfg.roots.length)) if (n != null) leadNote(S, n, t, spb * d);
  // realm colour
  if (cfg.flavour === 'nylon') { if ([0, 3, 6, 8, 11, 14].includes(s16)) strum('nylon', [ch[0] + 12, ch[2] + 12, ch[0] + 24, ch[1] + 24], t, st.color, 0.12, s16 % 8 === 0 ? 0.012 : 0.006); if (s16 === 4 || s16 === 12 || (I > 3 && s16 % 4 === 3)) clap(t, st.color, 0.18); }
  if (cfg.flavour === 'shamisen' && s16 % 2 === 0) pluck('shamisen', ch[(s16 >> 1) % 3] + 24, t, spb * 1.5, st.color, 0.22, { bachi: true });
  if (cfg.flavour === 'organ' && s16 === 0) for (const m of ch) organ(m + 12, t, spb * 15, st.color, 0.03);
}
function leadNote(S, m, t, dur) { // distorted lead guitar: sawtooth into the lead amp, bend into the note, vibrato on long notes
  const v = voice(t, dur * 0.95, S.lg, 0.4, 0.01, 0.08); const o = ctx.createOscillator(); o.type = 'sawtooth';
  o.frequency.setValueAtTime(mtof(m - 1), t); o.frequency.linearRampToValueAtTime(mtof(m), t + 0.06);
  if (dur > 0.35) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.5; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(25, t + dur); l.connect(lg); lg.connect(o.detune); l.start(t); l.stop(v.end); }
  o.connect(v.g); o.start(t); o.stop(v.end);
}
function strum(kind, notes, t, out, peak, gap) { notes.forEach((m, i) => pluck(kind, m, t + i * gap, 0.6, out, peak * (1 - i * 0.08))); }

// ---- the cues (all original)
const SONGS = {
  menu: { bpm: 72, bars: 8, verb: 0.6, play(S, s, t, spb) { // "Reishi Dusk": piano + strings + far choir, D minor
    const P = [[50, [62, 65, 69, 74]], [46, [62, 65, 70, 74]], [41, [60, 65, 69, 72]], [48, [60, 64, 67, 72]], [50, [62, 65, 69, 74]], [46, [62, 65, 70, 77]], [43, [62, 67, 70, 74]], [45, [61, 64, 69, 73]]];
    const bar = Math.floor(s / 16) % 8, s16 = s % 16, [b, v] = P[bar], st = S.st;
    if (s16 === 0) { pluck('bass', b - 12, t, spb * 15, st.base, 0.35, { lp: 400, rel: 0.6 }); for (const m of v.slice(0, 3)) strings(m - 12, t, spb * 15, st.str, 0.022, 0.8, 1.2, 1600); }
    if (s16 % 2 === 0) epiano(v[[0, 1, 2, 3, 2, 1, 2, 3][s16 / 2]] + (s16 >= 8 ? 0 : 0), t, spb * 2, st.color, 0.05);
    if (S.loops % 2 === 1 && s16 === 0) choir(v[3], t, spb * 15, st.choir, 0.02, 'o', 1, 1.5);
    const mel = melAt(SONGS.menu.mel, s, 8); for (const [, n, d] of mel) if (n != null && S.loops > 0) shakuhachi(n, t, spb * d, st.lead, 0.04);
  }, mel: melody('81:8 79:4 77:4 76:12 74:4 -:4 77:4 79:4 81:4 82:12 81:4 79:8 77:8 79:4 77:4 76:8 74:16 69:4 73:4 76:4 73:4') },

  explore_karakura: { bpm: 88, bars: 8, verb: 0.3, play(S, s, t, spb) { // "Afterschool Patrol": clean guitar arps, lazy kit, bass
    const V = [[40, [52, 59, 62, 66, 67]], [36, [48, 55, 59, 64, 67]], [43, [55, 59, 62, 64, 67]], [42, [54, 57, 62, 66, 69]], [40, [52, 59, 64, 67, 71]], [36, [48, 55, 59, 64, 66]], [45, [57, 60, 64, 67, 71]], [47, [59, 63, 66, 69, 71]]];
    const bar = Math.floor(s / 16) % 8, s16 = s % 16, [b, v] = V[bar], st = S.st;
    if (s16 % 2 === 0) pluck('clean', v[[0, 2, 1, 3, 2, 4, 3, 2][s16 / 2]], t, spb * 3, st.gtr, 0.13);
    if (s16 === 0 || s16 === 10) pluck('bass', b, t, spb * (s16 ? 5 : 9), st.base, 0.4, { lp: 600 });
    if (s16 === 0) for (const m of v.slice(1, 4)) strings(m, t, spb * 15, st.str, 0.012, 0.8, 1, 1400);
    if (S.loops > 0) { if (s16 === 0 || s16 === 7 || s16 === 10) kick(t, st.drums, 0.45); if (s16 === 4 || s16 === 12) ka(t, st.drums, 0.22); if (s16 % 2 === 0) shaker(t, st.drums, s16 % 4 === 2 ? 0.05 : 0.025); }
    if (S.loops % 3 === 2) for (const [, n, d] of melAt(SONGS.explore_karakura.mel, s, 8)) if (n != null) epiano(n, t, spb * d, st.lead, 0.06);
  }, mel: melody('71:6 69:2 67:4 64:4 67:8 71:4 72:4 74:6 71:2 69:8 66:16 76:6 74:2 71:4 67:4 64:8 67:4 71:4 72:6 71:2 69:4 67:4 66:8 63:8') },

  explore_hueco: { bpm: 92, bars: 8, verb: 0.6, play(S, s, t, spb) { // "White Sand Requiem": solo nylon guitar over a desert drone, Andalusian cadence
    const C = [[45, 'm'], [45, 'm'], [43, 'M'], [43, 'M'], [41, 'M'], [41, 'M'], [40, 'M'], [40, 'M']];
    const bar = Math.floor(s / 16) % 8, s16 = s % 16, [r, q] = C[bar], ch = tri(r, q), st = S.st;
    if (s16 === 0) { strings(r, t, spb * 16, st.str, 0.02, 1.5, 1.5, 900); strings(r + 7, t, spb * 16, st.str, 0.012, 1.5, 1.5, 900); }
    if (s16 % 2 === 0) pluck('nylon', [ch[0] + 12, ch[2] + 12, ch[1] + 24, ch[2] + 12, ch[0] + 24, ch[2] + 12, ch[1] + 24, ch[2] + 24][s16 / 2], t, spb * 3, st.gtr, 0.16);
    if (s16 === 0) pluck('nylon', r, t, spb * 8, st.base, 0.25);
    if (bar % 2 === 1 && s16 === 12) strum('nylon', [ch[0] + 12, ch[2] + 12, ch[0] + 24, ch[1] + 24, ch[2] + 24], t, st.color, 0.15, 0.018);
    if (S.loops > 0 && (s16 === 6 || s16 === 14)) clap(t, st.drums, 0.08);
    if (S.loops > 0 && s16 === 0) taiko(t, st.drums, 0.35, 55);
    if (S.loops % 2 === 1) for (const [, n, d] of melAt(SONGS.explore_hueco.mel, s, 8)) if (n != null) pluck('nylon', n, t, spb * d, st.lead, 0.2);
  }, mel: melody('76:4 77:4 76:4 74:4 72:8 71:4 69:4 71:4 72:4 74:4 72:4 71:12 -:4 69:4 71:4 72:4 74:4 72:8 71:4 69:4 68:4 69:4 71:4 72:4 71:8 68:4 64:4') },

  explore_soul: { bpm: 76, bars: 8, verb: 0.5, play(S, s, t, spb) { // "Seireitei Morning": koto, shamisen, shakuhachi, drone, distant taiko
    const st = S.st, bar = Math.floor(s / 16) % 8, s16 = s % 16; const SC = [62, 63, 67, 69, 70, 74, 75, 79]; // D in-scale
    if (s16 === 0 && bar % 2 === 0) { strings(38, t, spb * 32, st.base, 0.03, 2, 2, 600); strings(45, t, spb * 32, st.base, 0.02, 2, 2, 600); }
    const KP = [0, 2, 4, 5, 4, 2, 3, 1]; if (s16 % 4 === 0) pluck('koto', SC[(KP[(bar + s16 / 4) % 8] + bar) % 8], t, spb * 6, st.gtr, 0.16);
    if (S.loops > 0 && [2, 3, 10].includes(s16) && bar % 2 === 1) pluck('shamisen', SC[[0, 3, 2][[2, 3, 10].indexOf(s16)]] - 12, t, spb * 2, st.color, 0.2, { bachi: true });
    if (s16 === 0 && bar % 4 === 0) taiko(t, st.drums, 0.5, 55); if (s16 === 12 && bar % 4 === 3) { taiko(t, st.drums, 0.3, 60); taiko(t + spb * 2, st.drums, 0.35, 60); }
    if (S.loops % 2 === 1) for (const [, n, d] of melAt(SONGS.explore_soul.mel, s, 8)) if (n != null) shakuhachi(n, t, spb * d, st.lead, 0.05);
  }, mel: melody('74:12 75:4 74:8 70:8 69:16 -:8 67:4 69:4 70:12 69:4 67:8 63:8 62:24 -:8') },

  explore_hell: { bpm: 60, bars: 8, verb: 0.8, play(S, s, t, spb) { // "Chains of the Abyss": organ drone, dark choir, tolling bell
    const st = S.st, bar = Math.floor(s / 16) % 8, s16 = s % 16; const R = [36, 36, 37, 37, 36, 36, 42, 41][bar];
    if (s16 === 0) { organ(R, t, spb * 16, st.base, 0.03); organ(R + 7, t, spb * 16, st.base, 0.015); choir(R + 24, t, spb * 15, st.choir, 0.02, 'u', 1.2, 1.2); if (bar % 2) choir(R + 27, t, spb * 15, st.choir, 0.016, 'o', 1.2, 1.2); }
    if (s16 === 0 && bar % 2 === 0) bell(48, t, st.color, 0.035, 5);
    if (s16 === 8 && bar % 4 === 2) taiko(t, st.drums, 0.4, 45);
    if (S.loops > 0 && s16 % 4 === 0) spicc(R + 36 + [0, 1, 0, 6][s16 / 4], t, st.str, 0.02);
  } },

  combat_karakura: { bpm: 160, bars: 8, layers: true, verb: 0.15, cfg: { roots: [40, 40, 48, 50, 40, 40, 48, 47], q: ['m', 'm', 'M', 'M', 'm', 'm', 'M', 'M'],
    riff: ['x.mmx.mmx.m.x.mm', 'x.mmx.mm..x.x.x.'], bossRiff: ['xmmxmmxmxmmxmmxm', 'x.xxx.xxx.xxxmxm'],
    mel: melody('71:4 76:4 78:4 79:4 78:8 76:4 74:4 76:4 79:4 83:8 81:8 78:8 79:6 78:2 76:4 71:4 72:8 74:4 76:4 76:4 79:4 84:8 83:12 75:4'),
    bossMel: melody('76:2 79:2 83:4 84:2 83:2 79:4 78:8 76:8 72:4 76:4 79:4 81:4 79:8 78:8 76:2 79:2 83:4 88:8 86:4 84:4 83:8 84:4 86:4 83:8 87:16'), flavour: null } },
  combat_hueco: { bpm: 168, bars: 4, layers: true, verb: 0.2, cfg: { roots: [45, 43, 41, 40], q: ['m', 'M', 'M', 'M'],
    riff: ['x..x..x.x.mmx.m.', 'x..x..x.xmxmx...'], bossRiff: ['xmmxmmxmxmmxmmxm', 'x.xxx.xxx.xxxmxm'],
    mel: melody('76:4 77:4 76:2 74:2 72:4 71:8 72:4 71:4 69:8 67:4 69:4 71:4 68:8 64:4'), bossMel: melody('81:2 80:2 81:4 77:4 76:4 79:4 77:4 76:4 74:4 77:4 76:4 74:4 72:4 71:4 72:2 71:2 68:8'), flavour: 'nylon' } },
  combat_soul: { bpm: 156, bars: 8, layers: true, verb: 0.25, cfg: { roots: [38, 38, 46, 48, 38, 38, 39, 48], q: ['m', 'm', 'M', 's', 'm', 'm', 'M', 'M'],
    riff: ['x..m.mx.x..m.mx.', 'x..m.mx.xm.mxm.m'], bossRiff: ['xmmxmmxmxmmxmmxm', 'x.xxx.xxx.xxxmxm'],
    mel: melody('74:6 75:2 74:4 70:4 69:8 67:8 70:4 69:4 67:4 63:4 62:16 74:4 75:4 79:8 81:6 79:2 75:4 74:4 75:8 74:4 70:4 72:16'),
    bossMel: melody('86:4 87:4 86:2 82:2 81:4 79:8 75:4 74:4 79:4 81:4 82:4 81:4 79:8 86:4 87:4 91:8 87:4 86:4 82:8 81:4 79:4 75:16 72:16'), flavour: 'shamisen' } },
  combat_hell: { bpm: 132, bars: 8, layers: true, verb: 0.3, cfg: { roots: [36, 36, 37, 37, 36, 36, 42, 41], q: ['m', 'm', 'M', 'M', 'm', 'm', 'd', 'M'], half: true, oct: 12,
    riff: ['x.....mmx...m.m.', 'x.....x.m.m.x...'], bossRiff: ['xmmxmmxmxmmxmmxm', 'x.xxx.xxx.xxxmxm'],
    mel: melody('72:8 73:8 72:4 70:4 67:8 66:16 -:16 72:8 75:8 73:4 72:4 70:8 67:8 66:8 65:16'), bossMel: melody('79:4 80:4 79:4 75:4 72:8 73:8 79:4 80:4 84:8 82:4 80:4 79:8 79:8 75:8 72:8 73:8 72:4 69:4 66:8 65:16'), flavour: 'organ' } },
};
for (const r of ['karakura', 'hueco', 'soul', 'hell']) {
  const c = SONGS['combat_' + r];
  c.play = (S, s, t, spb) => bandPlay(S, s, t, spb, c.cfg, false);
  SONGS['boss_' + r] = { ...c, bpm: c.bpm + 10, verb: 0.25, play: (S, s, t, spb) => bandPlay(S, s, t, spb, c.cfg, true) };
}

/** Pick the cue for (state, realm). state: 'menu' | 'explore' | 'combat' | 'boss' | 'silent'. */
function cueName(state, realm) {
  if (state === 'silent') return null; if (state === 'menu' || realm === 'menu') return 'menu';
  return (state === 'explore' ? 'explore_' : state === 'boss' ? 'boss_' : 'combat_') + (realm === 'menu' ? 'karakura' : realm);
}
function setState(state, xf) {
  A.state = state; if (!ctx) return;
  const name = cueName(state, A.realm); if (A.cur && A.cur.name === name) return;
  const t = now(), toCombat = state === 'combat' || state === 'boss';
  const fadeOut = xf ?? (toCombat ? 0.5 : 2.5), fadeIn = xf ?? (toCombat ? 0.15 : 2);
  if (A.cur) { const o = A.cur; o.active = false; o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(0, t, fadeOut / 3); o.stopAt = t + fadeOut * 2; }
  A.cur = null; if (!name) return;
  const S = section(name); S.active = true; S.stopAt = 0; S.step = 0; S.loops = 0; S.nextT = t + 0.06;
  S.g.gain.cancelScheduledValues(t); S.g.gain.setValueAtTime(S.g.gain.value, t); S.g.gain.setTargetAtTime(1, t, fadeIn / 3);
  if (toCombat) { crash(t + 0.06, S.st.drums, 0.22); taiko(t + 0.06, S.st.drums, 0.8); }
  A.cur = S; A.intensityLevels = null;
}
/** Music API.  music.set('explore'|'combat'|'boss'|'menu'|'silent'), music.realm(r), music.stinger(), music.state */
export const music = {
  set(state, xf) { if (!['menu', 'explore', 'combat', 'boss', 'silent'].includes(state)) return; A.manual = true; setState(state, xf); },
  auto() { A.manual = false; },
  realm(r) { setMusic({ realm: r }); },
  stinger(kind = 'release') { if (!ctx) return; if (kind === 'release') releaseHit(now() + 0.02, N.sfx, 1); },
  get state() { return A.state; },
  get cue() { return A.cur && A.cur.name; },
};

/** Legacy + main entry point. { inCombat, intensity, release, realm, boss } — any subset. */
export function setMusic({ inCombat, intensity, release, realm, boss } = {}) {
  if (intensity !== undefined) A.target = intensity;
  if (boss !== undefined) { A.boss = !!boss; A.bossAuto = false; }
  if (inCombat !== undefined) A.inCombat = inCombat;
  if (realm !== undefined) { const r = REALM(realm); ambience(r); if (r !== A.realm) { A.realm = r; if (ctx) setState(A.manual ? A.state : autoState()); } }
  if (release !== undefined && release !== A.release) {
    A.release = release; if (!ctx) return;
    const t = now();
    if (release) { N.music.gain.cancelScheduledValues(t); N.music.gain.setTargetAtTime(0.0001, t, 0.06); N.musicLP.frequency.setTargetAtTime(300, t, 0.05); N.amb.gain.setTargetAtTime(0.25, t, 0.1); }
    else { N.music.gain.cancelScheduledValues(t); N.music.gain.setTargetAtTime(1, t + 0.05, 0.05); N.musicLP.frequency.setTargetAtTime(20000, t, 0.05); N.amb.gain.setTargetAtTime(1, t, 0.5); A.intensity = Math.max(A.intensity, 5); if (A.cur) crash(t + 0.05, A.cur.st.drums, 0.3); }
  }
}

/** Per-frame: intensities, automatic state, listener. dt in seconds; camera optional (defaults to window.__R.camera). */
export function updateMusic(dt = 0.016, camera) {
  if (!ctx) return;
  setListener(camera || (window.__R && window.__R.camera));
  A.intensity += (A.target - A.intensity) * Math.min(1, dt / 0.8);
  if (A.bossAuto) A.boss = !!(window.__G && window.__G.bossActive);
  if (!A.manual) {
    const want = autoState();
    if (want === 'explore' && (A.state === 'combat' || A.state === 'boss')) { // linger a moment after the last blow
      if (!A.leaveT) A.leaveT = now() + 1.5; else if (now() > A.leaveT) { A.leaveT = 0; setState('explore'); }
    } else { A.leaveT = 0; if (want !== A.state || !A.cur) setState(want); }
  }
  // combat layers by intensity
  const S = A.cur; if (S && S.def.layers) {
    const I = A.intensity, boss = A.state === 'boss';
    const lv = { base: 1, gtr: 1, drums: 1, str: I >= 1.5 || boss ? 0.9 : 0, lead: I >= 3 || boss ? 0.85 : 0, brass: I >= 4.5 || (boss && I >= 2) ? 0.8 : 0, choir: I >= 5.5 || (boss && I >= 3.5) ? 0.9 : 0, color: 1 };
    const t = now(); for (const k of STEMS) S.st[k].gain.setTargetAtTime(lv[k], t, 0.5);
  }
}

function autoState() { return A.realm === 'menu' ? 'menu' : A.inCombat ? (A.boss ? 'boss' : 'combat') : 'explore'; }
function tick() {
  if (!ctx || ctx.state !== 'running') return;
  const t = now(), ahead = t + 0.2;
  for (const S of Object.values(A.sections)) {
    if (!S.active && (!S.stopAt || t > S.stopAt)) continue;
    if (S.nextT < t - 0.5) S.nextT = t + 0.02; // resync after a stall
    const spb = 60 / S.def.bpm / 4;
    while (S.nextT < ahead) {
      try { S.def.play(S, S.step, S.nextT, spb); } catch (e) { /* keep the clock running */ }
      S.nextT += spb; S.step++; if (S.step % (S.def.bars * 16) === 0) S.loops++;
    }
  }
  ambTick();
}

// Settings panel helper: returns a DOM element with four volume sliders bound to Settings.
export function audioSettingsPanel(setSetting) {
  const el = document.createElement('div'); el.className = 'audio-settings';
  const rows = [['volume', 'Master', 0.8], ['musicVolume', 'Music', 0.7], ['sfxVolume', 'Effects', 0.9], ['ambienceVolume', 'Ambience', 0.8]];
  el.innerHTML = rows.map(([k, l, d]) => `<label style="display:flex;gap:10px;align-items:center;justify-content:space-between">${l}<input type="range" min="0" max="1" step="0.05" data-k="${k}" value="${Settings[k] ?? d}"></label>`).join('');
  el.querySelectorAll('input').forEach((i) => (i.oninput = () => { const v = +i.value; if (setSetting) setSetting(i.dataset.k, v); else Settings[i.dataset.k] = v; applyVolumes(); }));
  return el;
}

// Browsers only start audio after a user gesture: the first click / key / pad press anywhere starts it.
if (typeof window !== 'undefined') {
  const kick0 = () => { initAudio(); };
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(ev, kick0, { once: true, capture: true });
  window.__A = { Audio: A, music, meter, sfxPlay, sfxAt, initAudio, setMusic, ambience, setVolumes, getVolumes };
}
