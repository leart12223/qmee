// Procedural Web Audio: layered SFX and an adaptive combat score whose stems
// enter with style rank (taiko → bass → strings → lead + drums → choir),
// plus the Bankai "silence + heartbeat" snapshot. All synthesized, no samples.
let ctx = null, master, music, sfx, musicLP;
const A = { intensity: 0, target: 0, inCombat: false, release: false, realm: 'karakura', stems: {}, step: 0, nextT: 0, bpm: 150, on: true, vol: 0.7 };
export const Audio = A;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain(); master.gain.value = A.vol; master.connect(ctx.destination);
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(master);
  musicLP = ctx.createBiquadFilter(); musicLP.type = 'lowpass'; musicLP.frequency.value = 18000; musicLP.connect(comp);
  music = ctx.createGain(); music.gain.value = 0.5; music.connect(musicLP);
  sfx = ctx.createGain(); sfx.gain.value = 0.9; sfx.connect(comp);
  for (const s of ['pad', 'taiko', 'bass', 'strings', 'lead', 'drums', 'choir', 'guitar']) { const g = ctx.createGain(); g.gain.value = 0; g.connect(music); A.stems[s] = g; }
  A.nextT = ctx.currentTime + 0.1;
}
export function setVolume(v) { A.vol = v; if (master) master.gain.value = v; }

const noiseBuf = () => {
  if (A._nb) return A._nb;
  const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return (A._nb = b);
};
function env(g, t, a, peak, d, end = 0.0001) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + d); }
function osc(type, f, t, dur, out, peak = 0.3, a = 0.005, glideTo = null) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
  env(g, t, a, peak, dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + a + dur + 0.05); return o;
}
function noise(t, dur, out, peak = 0.3, type = 'bandpass', f = 2000, q = 1, fTo = null) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf(); const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (fTo) fl.frequency.exponentialRampToValueAtTime(fTo, t + dur);
  const g = ctx.createGain(); env(g, t, 0.004, peak, dur); s.connect(fl); fl.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}

export function sfxPlay(name, k = 1) {
  if (!ctx || !A.on) return; const t = ctx.currentTime; const o = sfx;
  switch (name) {
    case 'swing': noise(t, 0.12, o, 0.25 * k, 'bandpass', 1200, 0.8, 5000); break;
    case 'swingHeavy': noise(t, 0.22, o, 0.35 * k, 'bandpass', 500, 0.7, 3000); osc('sine', 90, t, 0.18, o, 0.2); break;
    case 'hit': noise(t, 0.08, o, 0.5 * k, 'highpass', 1800); osc('square', 180, t, 0.06, o, 0.15, 0.002, 70); osc('sine', 3200, t, 0.18, o, 0.05); break;
    case 'hitHeavy': noise(t, 0.2, o, 0.6, 'lowpass', 3000); osc('sine', 120, t, 0.3, o, 0.6, 0.002, 38); osc('triangle', 2600, t, 0.25, o, 0.06); break;
    case 'clang': osc('square', 2100, t, 0.3, o, 0.12); osc('square', 2500, t, 0.25, o, 0.1); osc('sine', 3200, t, 0.6, o, 0.08); noise(t, 0.05, o, 0.4, 'highpass', 4000); break;
    case 'step': noise(t, 0.12, o, 0.3, 'bandpass', 3000, 0.5, 9000); osc('sine', 60, t, 0.05, o, 0.3); break;
    case 'sonido': noise(t, 0.1, o, 0.25, 'highpass', 5000); osc('sine', 1800, t, 0.08, o, 0.1, 0.002, 3600); osc('sine', 50, t, 0.05, o, 0.3); break;
    case 'jump': noise(t, 0.08, o, 0.15, 'bandpass', 1500); break;
    case 'land': osc('sine', 80, t, 0.12, o, 0.35, 0.002, 40); noise(t, 0.1, o, 0.2, 'lowpass', 800); break;
    case 'justBlock': osc('sine', 1568, t, 0.5, o, 0.22); osc('sine', 2093, t + 0.02, 0.45, o, 0.15); noise(t, 0.04, o, 0.4, 'highpass', 6000); break;
    case 'guard': osc('square', 300, t, 0.06, o, 0.12, 0.002, 200); noise(t, 0.05, o, 0.2, 'bandpass', 2500); break;
    case 'hurt': osc('sawtooth', 220, t, 0.15, o, 0.15, 0.002, 110); noise(t, 0.12, o, 0.3, 'lowpass', 1500); break;
    case 'charge': osc('sawtooth', 120, t, 1.0, o, 0.12, 0.05, 900); noise(t, 1.0, o, 0.12, 'bandpass', 800, 2, 4000); break;
    case 'cero': osc('sawtooth', 90, t, 0.7, o, 0.4, 0.01, 40); noise(t, 0.7, o, 0.5, 'lowpass', 2500, 1, 300); osc('sine', 45, t, 0.9, o, 0.6); break;
    case 'kido': osc('triangle', 660, t, 0.25, o, 0.18, 0.005, 1320); noise(t, 0.2, o, 0.2, 'bandpass', 3000, 3); break;
    case 'fire': noise(t, 0.4, o, 0.4, 'lowpass', 1200, 1, 300); osc('sine', 70, t, 0.3, o, 0.3); break;
    case 'ice': osc('sine', 2400, t, 0.35, o, 0.1); osc('sine', 3100, t + 0.03, 0.3, o, 0.08); noise(t, 0.2, o, 0.25, 'highpass', 6000); break;
    case 'thunder': noise(t, 0.5, o, 0.6, 'lowpass', 4000, 1, 200); osc('square', 60, t, 0.3, o, 0.2, 0.002, 30); break;
    case 'arrow': noise(t, 0.08, o, 0.2, 'bandpass', 4000, 2, 8000); osc('sine', 900, t, 0.08, o, 0.08, 0.002, 1800); break;
    case 'explode': noise(t, 0.6, o, 0.7, 'lowpass', 2000, 1, 100); osc('sine', 55, t, 0.6, o, 0.7, 0.002, 30); break;
    case 'getsuga': noise(t, 0.5, o, 0.5, 'bandpass', 700, 0.6, 3000); osc('sine', 45, t, 0.6, o, 0.7, 0.01, 30); osc('sawtooth', 180, t, 0.4, o, 0.12, 0.01, 90); break;
    case 'heal': osc('sine', 523, t, 0.4, o, 0.1); osc('sine', 659, t + 0.08, 0.4, o, 0.1); osc('sine', 784, t + 0.16, 0.5, o, 0.1); break;
    case 'rankup': osc('triangle', 880, t, 0.15, o, 0.12); osc('triangle', 1320, t + 0.06, 0.25, o, 0.12); noise(t, 0.15, o, 0.2, 'highpass', 5000); break;
    case 'taiko': osc('sine', 70, t, 0.5, o, 0.9, 0.002, 45); noise(t, 0.08, o, 0.4, 'lowpass', 600); break;
    case 'choirHit': for (const f of [146.8, 220, 293.7, 349.2, 440]) { osc('sawtooth', f, t, 1.6, o, 0.05, 0.03); } osc('sine', 36, t, 1.2, o, 0.8); break;
    case 'heartbeat': osc('sine', 55, t, 0.12, o, 0.8, 0.005, 40); osc('sine', 50, t + 0.18, 0.14, o, 0.6, 0.005, 38); break;
    case 'garganta': noise(t, 1.2, o, 0.5, 'bandpass', 200, 1, 3000); osc('sawtooth', 40, t, 1.2, o, 0.2, 0.1, 25); break;
    case 'senkaimon': for (const f of [523, 784, 1046]) osc('sine', f, t, 1.4, o, 0.08, 0.2); break;
    case 'devour': noise(t, 0.25, o, 0.4, 'lowpass', 900); osc('sawtooth', 110, t, 0.25, o, 0.15, 0.002, 55); break;
    case 'roar': osc('sawtooth', 110, t, 1.0, o, 0.25, 0.05, 70); osc('sawtooth', 113, t, 1.0, o, 0.25, 0.05, 72); noise(t, 1.0, o, 0.3, 'bandpass', 400, 0.7); break;
    case 'ui': osc('triangle', 1200, t, 0.06, o, 0.08); break;
    case 'uiOk': osc('triangle', 900, t, 0.08, o, 0.1); osc('triangle', 1350, t + 0.05, 0.1, o, 0.1); break;
  }
}

// ---------- adaptive score (D minor, 150 bpm) ----------
const D_MIN = [146.83, 164.81, 174.61, 196.0, 220.0, 233.08, 261.63, 293.66];
const PROG = [[0, 2, 4], [5, 0, 2], [3, 5, 0], [4, 6, 1]]; // i - VI - iv - v (scale degrees)
const deg = (d, oct = 0) => D_MIN[((d % 7) + 7) % 7] * Math.pow(2, oct + Math.floor(d / 7));

export function setMusic({ inCombat, intensity, release, realm }) {
  if (inCombat !== undefined) A.inCombat = inCombat;
  if (intensity !== undefined) A.target = intensity;
  if (realm !== undefined) A.realm = realm;
  if (release !== undefined && release !== A.release) {
    A.release = release;
    if (!ctx) return;
    const t = ctx.currentTime;
    if (release) { music.gain.cancelScheduledValues(t); music.gain.setTargetAtTime(0.0001, t, 0.06); musicLP.frequency.setTargetAtTime(300, t, 0.05); }
    else { music.gain.setTargetAtTime(0.5, t, 0.05); musicLP.frequency.setTargetAtTime(18000, t, 0.05); }
  }
}

export function updateMusic(dt) {
  if (!ctx) return;
  A.intensity += (A.target - A.intensity) * Math.min(1, dt / 0.6);
  const I = A.inCombat ? A.intensity : -1;
  const lv = { pad: I < 2 ? 0.35 : 0.18, taiko: I >= 0.5 ? 0.9 : 0, bass: I >= 1.5 ? 0.6 : 0, strings: I >= 2.5 ? 0.35 : 0, guitar: I >= 3.5 ? 0.25 : 0, lead: I >= 4.5 ? 0.22 : 0, drums: I >= 4.5 ? 0.6 : 0, choir: I >= 5.5 ? 0.28 : 0 };
  if (!A.inCombat) { lv.pad = 0.4; lv.strings = A.realm === 'hueco' ? 0 : 0.12; lv.guitar = A.realm === 'hueco' ? 0.2 : 0; }
  for (const [k, v] of Object.entries(lv)) A.stems[k].gain.setTargetAtTime(v, ctx.currentTime, 0.4);
  const spb = 60 / (A.inCombat ? A.bpm : 84) / 4; // 16th notes
  while (A.nextT < ctx.currentTime + 0.12) { schedule(A.step, A.nextT, spb); A.nextT += spb; A.step = (A.step + 1) % 64; }
}

function schedule(step, t, spb) {
  const bar = Math.floor(step / 16) % 4, s16 = step % 16, chord = PROG[bar];
  const S = A.stems; const hell = A.realm === 'hell', hueco = A.realm === 'hueco';
  // pad: whole-bar chord
  if (s16 === 0) for (const d of chord) { const f = deg(d, hell ? -1 : 0); osc(hell ? 'sawtooth' : 'triangle', f, t, spb * 15, S.pad, hell ? 0.04 : 0.08, 0.4); }
  if (A.inCombat) {
    // taiko pattern
    if ([0, 6, 8, 11, 14].includes(s16)) { osc('sine', s16 === 0 ? 65 : 90, t, 0.35, S.taiko, s16 === 0 ? 0.8 : 0.45, 0.002, 40); }
    if (s16 % 4 === 2) noise(t, 0.03, S.taiko, 0.15, 'highpass', 7000);
    // palm-muted bass ostinato on 8ths
    if (s16 % 2 === 0) { const root = deg(chord[0], -1); osc('sawtooth', root, t, spb * 1.6, S.bass, 0.18, 0.003); osc('square', root / 2, t, spb * 1.4, S.bass, 0.1, 0.003); }
    // string ostinato 16ths (arpeggio)
    { const d = chord[[0, 1, 2, 1][s16 % 4]]; osc('sawtooth', deg(d, 1), t, spb * 0.9, S.strings, 0.05, 0.01); }
    // distorted power chord stabs
    if ([0, 3, 6, 10, 12].includes(s16)) { const f = deg(chord[0], 0); osc('square', f, t, spb * 1.8, S.guitar, 0.07); osc('square', f * 1.5, t, spb * 1.8, S.guitar, 0.05); }
    // drums: kick/snare
    if (s16 % 4 === 0) osc('sine', 110, t, 0.12, S.drums, 0.7, 0.002, 45);
    if (s16 === 4 || s16 === 12) noise(t, 0.12, S.drums, 0.4, 'bandpass', 1800, 0.7);
    if (s16 % 2 === 1) noise(t, 0.03, S.drums, 0.12, 'highpass', 8000);
    // lead melody
    const mel = [7, 6, 4, 6, 7, 9, 8, 7];
    if (s16 % 4 === 0) { const d = mel[(bar * 4 + s16 / 4) % 8] + chord[0] % 2; osc('sawtooth', deg(d, 1), t, spb * 3.6, S.lead, 0.08, 0.01); osc('square', deg(d, 1) * 1.005, t, spb * 3.6, S.lead, 0.04, 0.01); }
    // choir: long vowels
    if (s16 === 0) for (const d of chord) { osc('sawtooth', deg(d, 1), t, spb * 15, S.choir, 0.03, 0.25); osc('sawtooth', deg(d, 1) * 1.007, t, spb * 15, S.choir, 0.03, 0.25); }
  } else if (hueco) {
    // flamenco guitar rasgueado in phrygian dominant flavour
    if ([0, 3, 6, 8, 10, 12, 14].includes(s16)) { const base = [146.83, 155.56, 185.0, 196.0][bar]; for (let i = 0; i < 4; i++) osc('triangle', base * [1, 1.5, 2, 2.52][i], t + i * 0.012, 0.4, S.guitar, 0.05, 0.002); }
  } else {
    // calm exploration: clean guitar arpeggio
    if (s16 % 2 === 0) { const d = chord[(s16 / 2) % 3] + (s16 >= 8 ? 7 : 0); osc('triangle', deg(d, 0), t, 0.5, S.strings, 0.08, 0.004); }
  }
}

let hbTimer = null;
export function heartbeat(beats = 4, onDone) {
  if (!ctx) { onDone && onDone(); return; }
  let i = 0; clearInterval(hbTimer);
  sfxPlay('heartbeat');
  hbTimer = setInterval(() => { i++; if (i >= beats) { clearInterval(hbTimer); onDone && onDone(); return; } sfxPlay('heartbeat'); }, 1000 * 60 / (55 - i * 4));
}
