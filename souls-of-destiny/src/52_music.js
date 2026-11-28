// ================= MUSIC =================
// A small procedural composer. Every area has a style (instruments, scale, groove, tempo) and its own seeded
// melody, so each place always plays the same recognisable tune. Four intensity levels:
//  0 calm (hub, map screens)  1 battle  2 boss (boss-specific counter-melody)  3 final phase (faster, heavier)
const SCALES = { in: [0, 1, 5, 7, 8], yo: [0, 2, 5, 7, 9], phryg: [0, 1, 4, 5, 7, 8, 10], minor: [0, 2, 3, 5, 7, 8, 10], harm: [0, 2, 3, 5, 7, 8, 11], dorian: [0, 2, 3, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11], whole: [0, 2, 4, 6, 8, 10], pmin: [0, 3, 5, 7, 10], major: [0, 2, 4, 5, 7, 9, 11] };
const MSTY = {
  koto: { bpm: 84, sc: 'in', root: 220, mel: 'pluck', pad: 'strings', bass: 'sub', kit: 'taiko', prog: [0, 3, 0, 4], dens: 0.5, swing: 0 },
  bamboo: { bpm: 96, sc: 'yo', root: 247, mel: 'flute', mel0: 'pluck', pad: 'strings', bass: 'sub', kit: 'taiko', prog: [0, 2, 3, 1], dens: 0.45, swing: 0 },
  march: { bpm: 104, sc: 'in', root: 196, mel: 'brass', mel0: 'pluck', pad: 'strings', bass: 'saw', kit: 'warTaiko', prog: [0, 0, 3, 4], dens: 0.4, swing: 0 },
  judgement: { bpm: 112, sc: 'harm', root: 174, mel: 'brass', mel0: 'organ', pad: 'choir', bass: 'saw', kit: 'warTaiko', prog: [0, 5, 3, 4], dens: 0.45, swing: 0 },
  desert: { bpm: 92, sc: 'phryg', root: 147, mel: 'reed', mel0: 'reed', pad: 'drone', bass: 'sub', kit: 'darbuka', prog: [0, 1, 0, 6], dens: 0.55, swing: 0.08 },
  forest: { bpm: 76, sc: 'dorian', root: 165, mel: 'flute', pad: 'drone', bass: 'sub', kit: 'tribal', prog: [0, 3, 6, 4], dens: 0.35, swing: 0.05 },
  gothic: { bpm: 120, sc: 'harm', root: 196, mel: 'harpsi', pad: 'organ', bass: 'saw', kit: 'waltz', prog: [0, 3, 4, 0], dens: 0.6, swing: 0, spb: 12 },
  throne: { bpm: 100, sc: 'harm', root: 147, mel: 'brass', mel0: 'organ', pad: 'choir', bass: 'saw', kit: 'grand', prog: [0, 5, 3, 4], dens: 0.5, swing: 0 },
  glass: { bpm: 72, sc: 'lydian', root: 294, mel: 'bell', pad: 'strings', bass: 'sub', kit: 'chime', prog: [0, 1, 4, 3], dens: 0.35, swing: 0 },
  frost: { bpm: 80, sc: 'minor', root: 262, mel: 'bell', mel0: 'bell', pad: 'strings', bass: 'sub', kit: 'sleigh', prog: [0, 5, 2, 6], dens: 0.4, swing: 0 },
  sky: { bpm: 92, sc: 'lydian', root: 330, mel: 'flute', mel0: 'harp', pad: 'strings', bass: 'sub', kit: 'chime', prog: [0, 1, 0, 4], dens: 0.5, swing: 0 },
  bastion: { bpm: 110, sc: 'minor', root: 196, mel: 'brass', pad: 'strings', bass: 'saw', kit: 'snareMarch', prog: [0, 5, 6, 4], dens: 0.4, swing: 0 },
  lofi: { bpm: 82, sc: 'dorian', root: 220, mel: 'epiano', pad: 'epad', bass: 'sub', kit: 'lofi', prog: [0, 3, 1, 4], dens: 0.45, swing: 0.16, crackle: true },
  industrial: { bpm: 124, sc: 'phryg', root: 110, mel: 'synth', mel0: 'synth', pad: 'drone', bass: 'dist', kit: 'metal', prog: [0, 0, 1, 0], dens: 0.35, swing: 0 },
  abyss: { bpm: 64, sc: 'minor', root: 196, mel: 'bell', pad: 'drone', bass: 'sub', kit: 'deep', prog: [0, 5, 3, 4], dens: 0.25, swing: 0 },
  shanty: { bpm: 108, sc: 'dorian', root: 196, mel: 'accord', pad: 'strings', bass: 'sub', kit: 'oompah', prog: [0, 6, 0, 4], dens: 0.6, swing: 0, spb: 12 },
  ember: { bpm: 116, sc: 'phryg', root: 131, mel: 'reed', pad: 'drone', bass: 'dist', kit: 'tribal', prog: [0, 1, 0, 1], dens: 0.4, swing: 0 },
  void: { bpm: 70, sc: 'whole', root: 220, mel: 'bell', pad: 'drone', bass: 'sub', kit: 'heart', prog: [0, 2, 4, 3], dens: 0.25, swing: 0 },
};
const AREA_MUSIC = {
  lantern: 'koto', bamboo: 'bamboo', hub_blade: 'koto', citadel: 'march', spire: 'judgement',
  bone: 'desert', ribs: 'desert', hub_mask: 'desert', underwood: 'forest', abyss: 'abyss', palace: 'gothic', mirror: 'gothic', throne: 'throne',
  shard: 'glass', sanctum: 'glass', observatory: 'glass', hub_light: 'glass', frost: 'frost', sky: 'sky', bastion: 'bastion',
  downtown: 'lofi', market: 'lofi', rooftops: 'lofi', hub_relic: 'lofi', subway: 'industrial', foundry: 'industrial', tower: 'industrial',
  ember: 'ember', port: 'shanty', archive: 'abyss', drowned: 'abyss', rift: 'void', threshold: 'void',
};
const BOSS_LEAD = { sword: 'brass', caster: 'choirLead', giant: 'brassLow', beast: 'reed', archer: 'flute', collector: 'synth' };
function seedRng(str) { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; }; }
function makeMotif(rng, spb, dens, len, endTonic) {
  const n = new Array(spb).fill(null); let d = Math.floor(len * 0.8 + rng() * 3);
  for (let i = 0; i < spb; i++) {
    const w = i % 4 === 0 ? 0.55 + dens * 0.5 : i % 2 === 0 ? dens * 0.7 : dens * 0.3;
    if (rng() < w) { const st = [-2, -1, -1, 0, 1, 1, 2, 3, -3][Math.floor(rng() * 9)]; d = Math.max(0, Math.min(len * 2 + 1, d + st)); n[i] = { d, l: 1 }; }
  }
  if (endTonic) { for (let i = spb - 1; i >= 0; i--) if (n[i]) { n[i].d = len; break; } }
  let last = -1; for (let i = 0; i < spb; i++) if (n[i]) { if (last >= 0) n[last].l = Math.min(6, i - last); last = i; } if (last >= 0) n[last].l = Math.min(6, spb - last);
  return n;
}
Object.assign(SFX, {
  song: null, songTimer: null,
  mg() { if (!this.mgN) { this.mgN = this.c.createGain(); this.mgN.gain.value = 0.55; this.mgN.connect(this.m); this.mgW = this.c.createGain(); this.mgW.gain.value = 0.5; this.mgN.connect(this.mgW).connect(this.rv); } return this.mgN; },
  // sustained tone with attack/release, optional vibrato, filter and detune
  tone(type, f, at, dur, vol, o = {}) {
    const c = this.c, t = c.currentTime + Math.max(0, at), os = c.createOscillator(), g = c.createGain(), a = o.a || 0.01, r = o.r || 0.08;
    os.type = type; os.frequency.setValueAtTime(f, t); if (o.det) os.detune.value = o.det; if (o.bend) os.frequency.exponentialRampToValueAtTime(f * o.bend, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); if (o.decay) g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * o.decay), t + dur); else g.gain.setValueAtTime(vol, t + Math.max(a, dur - r)); g.gain.linearRampToValueAtTime(0.0001, t + dur + r);
    let n = os; if (o.lp) { const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = o.lp; fl.Q.value = o.q || 0.7; n.connect(fl); n = fl; }
    if (o.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vib; lg.gain.value = f * 0.012; l.connect(lg).connect(os.frequency); l.start(t); l.stop(t + dur + r + 0.05); }
    n.connect(g); g.connect(o.dist ? this.dist : this.mg()); os.start(t); os.stop(t + dur + r + 0.05);
  },
  nhit(at, dur, vol, o) { if (!this.c) return; const c = this.c, t = c.currentTime + Math.max(0, at), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.nb; f.type = o.type || 'bandpass'; f.Q.value = o.q || 1; f.frequency.value = o.f || 1000; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.mg()); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05); },
  drum(k, at, v = 1) {
    switch (k) {
      case 'kick': this.tone('sine', 140, at, 0.22, 0.55 * v, { bend: 0.3, decay: 0.01, a: 0.003 }); break;
      case 'snare': this.nhit(at, 0.16, 0.3 * v, { f: 1900, q: 0.8 }); this.tone('triangle', 200, at, 0.08, 0.12 * v, { decay: 0.05, a: 0.002 }); break;
      case 'hat': this.nhit(at, 0.04, 0.09 * v, { type: 'highpass', f: 8000 }); break;
      case 'ohat': this.nhit(at, 0.22, 0.07 * v, { type: 'highpass', f: 7000 }); break;
      case 'taiko': this.tone('sine', 95, at, 0.5, 0.6 * v, { bend: 0.55, decay: 0.01, a: 0.004 }); this.nhit(at, 0.12, 0.15 * v, { type: 'lowpass', f: 600 }); break;
      case 'rim': this.nhit(at, 0.05, 0.18 * v, { f: 3200, q: 6 }); break;
      case 'doum': this.tone('sine', 110, at, 0.35, 0.45 * v, { bend: 0.6, decay: 0.01, a: 0.003 }); break;
      case 'tek': this.nhit(at, 0.05, 0.22 * v, { f: 3800, q: 7 }); this.tone('sine', 1700, at, 0.03, 0.05 * v, { decay: 0.1, a: 0.001 }); break;
      case 'tom': this.tone('sine', 180, at, 0.3, 0.4 * v, { bend: 0.6, decay: 0.01, a: 0.003 }); break;
      case 'tomL': this.tone('sine', 120, at, 0.36, 0.45 * v, { bend: 0.6, decay: 0.01, a: 0.003 }); break;
      case 'metal': this.nhit(at, 0.25, 0.12 * v, { f: 4200, q: 18 }); this.tone('square', 540, at, 0.12, 0.03 * v, { decay: 0.05, a: 0.001, lp: 3000 }); this.tone('square', 803, at, 0.1, 0.025 * v, { decay: 0.05, a: 0.001, lp: 3000 }); break;
      case 'clank': this.nhit(at, 0.12, 0.2 * v, { f: 2400, q: 10 }); break;
      case 'shaker': this.nhit(at, 0.06, 0.06 * v, { type: 'highpass', f: 6000 }); break;
      case 'sleigh': for (let i = 0; i < 3; i++) this.tone('sine', 5200 + i * 700, at + i * 0.012, 0.08, 0.012 * v, { decay: 0.05, a: 0.001 }); break;
      case 'chime': this.tone('sine', 2093, at, 0.9, 0.025 * v, { decay: 0.01, a: 0.002 }); this.tone('sine', 3136, at + 0.03, 0.6, 0.015 * v, { decay: 0.01, a: 0.002 }); break;
      case 'clap': this.nhit(at, 0.12, 0.22 * v, { f: 1500, q: 1.2 }); this.nhit(at + 0.012, 0.1, 0.16 * v, { f: 1500, q: 1.2 }); break;
      case 'crash': this.nhit(at, 1.2, 0.12 * v, { type: 'highpass', f: 5000 }); break;
      case 'boom': this.tone('sine', 70, at, 0.9, 0.6 * v, { bend: 0.5, decay: 0.01, a: 0.004 }); this.nhit(at, 0.5, 0.18 * v, { type: 'lowpass', f: 300 }); break;
      case 'crackle': if (Math.random() < 0.5) this.nhit(at + Math.random() * 0.1, 0.01, 0.04, { type: 'highpass', f: 3000 }); break;
    }
  },
  inst(name, f, at, dur, v) {
    switch (name) {
      case 'pluck': this.tone('triangle', f, at, Math.max(0.5, dur), v, { decay: 0.02, a: 0.002, bend: 0.997 }); this.tone('sine', f * 2, at, 0.3, v * 0.25, { decay: 0.02, a: 0.002 }); break;
      case 'harp': this.tone('triangle', f, at, 0.9, v * 0.8, { decay: 0.02, a: 0.002 }); break;
      case 'bell': this.tone('sine', f, at, 1.6, v, { decay: 0.01, a: 0.002 }); this.tone('sine', f * 2.76, at, 0.6, v * 0.3, { decay: 0.01, a: 0.002 }); this.tone('sine', f * 5.4, at, 0.25, v * 0.12, { decay: 0.01, a: 0.002 }); break;
      case 'flute': this.tone('sine', f, at, dur, v, { a: 0.06, r: 0.12, vib: 5.5 }); this.tone('triangle', f * 2, at, dur, v * 0.08, { a: 0.08, r: 0.1 }); break;
      case 'reed': this.tone('sawtooth', f, at, dur, v * 0.55, { a: 0.03, r: 0.1, vib: 6, lp: 1800, q: 2 }); break;
      case 'epiano': this.tone('sine', f, at, Math.max(0.4, dur * 1.4), v, { decay: 0.08, a: 0.006 }); this.tone('triangle', f * 2, at, 0.35, v * 0.2, { decay: 0.05, a: 0.004 }); break;
      case 'harpsi': this.tone('sawtooth', f, at, 0.45, v * 0.5, { decay: 0.02, a: 0.002, lp: 2600 }); this.tone('square', f * 2, at, 0.25, v * 0.12, { decay: 0.02, a: 0.002, lp: 3200 }); break;
      case 'organ': this.tone('square', f, at, dur, v * 0.35, { a: 0.03, r: 0.1, lp: 1600 }); this.tone('sine', f * 2, at, dur, v * 0.3, { a: 0.03, r: 0.1 }); break;
      case 'brass': this.tone('sawtooth', f, at, dur, v * 0.6, { a: 0.05, r: 0.1, lp: 1500, vib: 4.5 }); break;
      case 'brassLow': this.tone('sawtooth', f / 2, at, dur, v * 0.7, { a: 0.05, r: 0.12, lp: 900 }); this.tone('sawtooth', f, at, dur, v * 0.25, { a: 0.05, r: 0.12, lp: 1200 }); break;
      case 'accord': this.tone('square', f, at, dur, v * 0.3, { a: 0.02, r: 0.06, lp: 1700, det: 9 }); this.tone('square', f, at, dur, v * 0.3, { a: 0.02, r: 0.06, lp: 1700, det: -9 }); break;
      case 'synth': this.tone('sawtooth', f, at, dur, v * 0.45, { a: 0.01, r: 0.06, lp: 1400, q: 4 }); break;
      case 'choirLead': this.tone('triangle', f, at, dur, v * 0.7, { a: 0.12, r: 0.2, vib: 5, lp: 1300 }); this.tone('sine', f * 1.005, at, dur, v * 0.4, { a: 0.12, r: 0.2 }); break;
    }
  },
  pad(name, freqs, at, dur, v) {
    for (const f of freqs) switch (name) {
      case 'strings': this.tone('sawtooth', f, at, dur, v * 0.18, { a: 0.5, r: 0.6, lp: 900, det: 6 }); this.tone('sawtooth', f, at, dur, v * 0.18, { a: 0.5, r: 0.6, lp: 900, det: -6 }); break;
      case 'organ': this.tone('square', f, at, dur, v * 0.12, { a: 0.08, r: 0.2, lp: 1100 }); break;
      case 'choir': this.tone('triangle', f, at, dur, v * 0.25, { a: 0.6, r: 0.6, vib: 4.5, lp: 1000 }); break;
      case 'drone': this.tone('sawtooth', f / 2, at, dur, v * 0.16, { a: 0.8, r: 0.8, lp: 500 }); break;
      case 'epad': this.tone('sine', f, at, dur, v * 0.3, { a: 0.2, r: 0.4 }); this.tone('triangle', f * 2, at, dur, v * 0.05, { a: 0.2, r: 0.4 }); break;
    }
  },
  // percussion per groove; i = step in bar, L = level, bar 0..3
  kit(k, i, L, bar, at, spb) {
    const D = (n, v) => this.drum(n, at, v), last = bar === 3, fill = last && L >= 1 && i >= spb - 4;
    const full = L >= 1, hard = L >= 2, fin = L >= 3;
    switch (k) {
      case 'taiko': if (i === 0) D('taiko', full ? 1 : 0.6); if (full && (i === 6 || i === 10)) D('taiko', 0.7); if (full && i % 4 === 2) D('rim', 0.5); if (hard && (i === 8 || i === 14)) D('taiko', 0.8); if (fill && i % 2) D('taiko', 0.6); break;
      case 'warTaiko': if (i % 8 === 0) D('taiko'); if (full && (i === 3 || i === 11 || i === 6)) D('taiko', 0.7); if (full && i % 2 === 0) D('rim', 0.35); if (hard && i % 4 === 0) D('boom', 0.5); if (fill) D('tom', 0.7); break;
      case 'darbuka': { const pat = [2, 0, 1, 0, 0, 1, 0, 0, 2, 0, 1, 0, 0, 1, 1, 0]; if (pat[i] === 2) D('doum', full ? 1 : 0.6); if (pat[i] === 1 && full) D('tek', 0.8); if (!full && i === 8) D('tek', 0.5); if (hard && i % 2 === 1) D('shaker', 0.8); if (fill) D('tek', 0.7); break; }
      case 'tribal': if (i === 0 || i === 10) D('tomL', full ? 1 : 0.6); if (full && (i === 4 || i === 7 || i === 12)) D('tom', 0.7); if (full && i % 2 === 0) D('shaker', 0.6); if (hard && i % 4 === 0) D('boom', 0.6); if (fill) D('tom', 0.8); break;
      case 'waltz': if (i === 0) D('kick', full ? 0.9 : 0.4); if (full && (i === 4 || i === 8)) D('snare', 0.35); if (full && i % 2 === 0) D('hat', 0.6); if (hard && i === 6) D('kick', 0.6); break;
      case 'grand': if (i === 0) D('boom', 0.9); if (full && i === 8) D('taiko', 0.8); if (full && (i === 4 || i === 12)) D('snare', 0.4); if (hard && i % 2 === 0) D('hat', 0.6); if (fill) D('tom'); break;
      case 'chime': if (i === 0 && bar % 2 === 0) D('chime', 0.8); if (full && i % 4 === 0) D('shaker', 0.5); if (full && i === 8) D('tomL', 0.5); if (hard && (i === 0 || i === 6 || i === 10)) D('kick', 0.7); if (hard && i === 12) D('clap', 0.5); break;
      case 'sleigh': if (full && i % 2 === 0) D('sleigh'); if (i === 0) D(full ? 'kick' : 'chime', 0.6); if (hard && i === 8) D('kick', 0.6); if (hard && (i === 4 || i === 12)) D('snare', 0.4); break;
      case 'snareMarch': if (i % 8 === 0) D('kick', full ? 1 : 0.5); if (full && (i === 4 || i === 12)) D('snare'); if (full && [2, 3, 10, 14, 15].includes(i)) D('snare', 0.35); if (hard && i % 2 === 0) D('hat'); if (fill) D('snare', 0.6); break;
      case 'lofi': if (i === 0 || i === 7 || (i === 10 && full)) D('kick', full ? 0.8 : 0.45); if (full && (i === 4 || i === 12)) D('snare', 0.7); if (i % 2 === 0) D('hat', full ? 0.7 : 0.35); if (hard && i === 14) D('ohat'); break;
      case 'metal': if (full && i % 4 === 0) D('kick'); if (!full && i === 0) D('kick', 0.5); if ([2, 6, 11, 14].includes(i)) D('metal', full ? 1 : 0.5); if (full && i === 8) D('clank'); if (hard && i % 2 === 1) D('hat', 0.8); if (hard && (i === 4 || i === 12)) D('clap', 0.6); break;
      case 'deep': if (i === 0) D('boom', full ? 0.7 : 0.4); if (full && i === 10) D('tomL', 0.5); if (hard && i % 4 === 0) D('kick', 0.6); if (hard && i === 8) D('clap', 0.4); break;
      case 'oompah': if (i === 0 || i === 6) D('kick', full ? 0.8 : 0.4); if (full && (i === 3 || i === 9)) D('clap', 0.5); if (hard && i % 2 === 0) D('shaker'); break;
      case 'heart': if (i === 0) D('kick', 0.6); if (i === 2) D('kick', 0.35); if (full && i === 8) D('tomL', 0.4); if (hard && i % 4 === 0) D('boom', 0.4); break;
    }
    if (fin) { if (i % 2 === 0) D('hat', 0.7); if (i === 0 && bar === 0) D('crash'); if (i % 4 === 0) D('kick', 0.8); }
  },
  noteF(S, deg, oct = 0) { const sc = SCALES[S.sc], n = sc.length, o = Math.floor(deg / n), d = ((deg % n) + n) % n; return S.root * Math.pow(2, (sc[d] + 12 * (o + oct)) / 12); },
  chordF(S, deg) { return [this.noteF(S, deg, -1), this.noteF(S, deg + 2, -1), this.noteF(S, deg + 4, -1)]; },
  // start or retune the music for an area at a level (boss id optional)
  play(area, level, bossId) {
    if (!this.ok() || SV.settings.music === false) { this.stopSong(); return; }
    const key = AREA_MUSIC[area] || (THEME[area] && AREA_MUSIC[THEME[area].race === 'mask' ? 'bone' : THEME[area].race === 'light' ? 'shard' : THEME[area].race === 'relic' ? 'downtown' : 'lantern']) || 'void';
    if (this.song && this.song.area === area && this.song.boss === (bossId || null)) { this.song.lvl = level; return; }
    this.stopSong();
    const S = MSTY[key], rng = seedRng(area), spb = S.spb || 16, len = SCALES[S.sc].length;
    const A = makeMotif(rng, spb, S.dens, len), B = makeMotif(rng, spb, S.dens, len, true), A2 = A.map((q, i) => (i < spb - 4 ? q : null)); const tail = makeMotif(rng, spb, S.dens, len, true); for (let i = spb - 4; i < spb; i++) A2[i] = tail[i];
    const Bm = bossId ? makeMotif(seedRng(bossId), spb, 0.55, len) : null, Bm2 = bossId ? makeMotif(seedRng(bossId + 'b'), spb, 0.6, len, true) : null;
    this.song = { area, key, S, spb, lvl: level, boss: bossId || null, lead: bossId ? BOSS_LEAD[BOSSES[bossId].kind] || 'brass' : null, form: [A, A2, B, A], Bm, Bm2, step: 0, next: this.c.currentTime + 0.1 };
    this.songTimer = setInterval(() => this.tick(), 30);
  },
  setLevel(l) { if (this.song) this.song.lvl = l; },
  stopSong() { if (this.songTimer) { clearInterval(this.songTimer); this.songTimer = null; } this.song = null; },
  tick() {
    const s = this.song; if (!s || !this.c || !SV.settings.sound) return;
    if (E && E.paused) { s.next = this.c.currentTime + 0.05; return; }
    const S = s.S, L = s.lvl, bpm = S.bpm * (L >= 3 ? 1.2 : L >= 2 ? 1.1 : 1), sd = 60 / bpm / 4;
    while (s.next < this.c.currentTime + 0.15) {
      const i = s.step % s.spb, bar = Math.floor(s.step / s.spb) % 4, sw = i % 2 ? S.swing * sd : 0, at = s.next - this.c.currentTime + sw;
      const deg = S.prog[bar];
      // pad
      if (i === 0) this.pad(L >= 3 && S.pad !== 'choir' ? 'choir' : S.pad, this.chordF(S, deg), at, sd * s.spb * 0.98, L === 0 ? 0.6 : 0.5);
      // bass
      const bf = this.noteF(S, deg, -2);
      if (L === 0) { if (i === 0) this.tone('sine', bf, at, sd * 6, 0.12, { a: 0.05, r: 0.2 }); }
      else { const bp = s.spb === 12 ? [0, 6] : L >= 2 ? [0, 3, 6, 8, 11, 14] : [0, 6, 8]; if (bp.includes(i)) { const bt = L >= 3 ? 'dist' : S.bass; if (bt === 'sub') this.tone('sine', bf, at, sd * 2.4, 0.22, { a: 0.01, r: 0.06 }); else if (bt === 'saw') this.tone('sawtooth', bf, at, sd * 2.2, 0.12, { a: 0.01, r: 0.06, lp: 420 }); else this.tone('sawtooth', bf, at, sd * 2, 0.1, { a: 0.005, r: 0.05, lp: 700, dist: true }); } }
      // melody: calmer instrument when calm; in boss fights the main tune alternates with the boss's own motif
      const useBoss = s.Bm && L >= 2 && (bar === 1 || bar === 3);
      const mot = useBoss ? (bar === 3 ? s.Bm2 : s.Bm) : s.form[bar], nt = mot[i];
      if (nt) { const ins = useBoss ? s.lead : (L === 0 && S.mel0 ? S.mel0 : S.mel), f = this.noteF(S, nt.d, L >= 2 && !useBoss ? 1 : 0); this.inst(ins, f, at, nt.l * sd * 0.92, L === 0 ? 0.09 : 0.11); if (L >= 3 && useBoss) this.inst(ins, f * 2, at, nt.l * sd * 0.9, 0.04); }
      // drums
      this.kit(S.kit, i, L, bar, at, s.spb);
      if (S.crackle) this.drum('crackle', at);
      s.step++; s.next += sd;
    }
  },
  bossPhase(n) { if (this.song) this.song.lvl = n >= 2 ? 3 : 2; if (this.ok()) { this.drum('crash', 0, 1.4); this.drum('boom', 0, 1); } },
  // compatibility with older callers
  music(on) { if (!on) this.setLevel(0); },
});
