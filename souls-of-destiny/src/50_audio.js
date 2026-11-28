// ================= PROCEDURAL SOUND ENGINE =================
// Everything is synthesized: a compressor-limited master bus, a generated-impulse reverb send,
// layered one-shots, per-area ambience beds, and a drum loop for boss fights.
const SFX = {
  c: null, m: null, rv: null, nb: null, amb: null, mus: null, last: {},
  init() {
    if (this.c || !SV || !SV.settings.sound) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext, c = (this.c = new AC());
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.2; comp.connect(c.destination);
      this.m = c.createGain(); this.m.gain.value = 0.75; this.m.connect(comp);
      // reverb from a decaying noise impulse
      const len = c.sampleRate * 2.2, ir = c.createBuffer(2, len, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
      const conv = c.createConvolver(); conv.buffer = ir; this.rv = c.createGain(); this.rv.gain.value = 0.35; this.rv.connect(conv).connect(this.m);
      const n = c.sampleRate * 2, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; this.nb = b;
      const ws = c.createWaveShaper(), k = 30, cur = new Float32Array(256); for (let i = 0; i < 256; i++) { const xx = i / 128 - 1; cur[i] = ((3 + k) * xx * 20 * Math.PI / 180) / (Math.PI + k * Math.abs(xx)); } ws.curve = cur; this.dist = ws; ws.connect(this.m);
    } catch (e) { this.c = null; }
  },
  ok() { if (!this.c || !SV || !SV.settings.sound) return false; if (this.c.state === 'suspended') this.c.resume(); return true; },
  gate(k, ms) { const n = performance.now(); if (this.last[k] && n - this.last[k] < ms) return false; this.last[k] = n; return true; },
  out(node, wet = 0.2, dist) { node.connect(dist ? this.dist : this.m); if (wet) { const s = this.c.createGain(); s.gain.value = wet; node.connect(s).connect(this.rv); } },
  osc(type, f0, f1, dur, vol, o = {}) {
    if (!this.ok()) return; const c = this.c, t = c.currentTime + (o.at || 0), os = c.createOscillator(), g = c.createGain();
    os.type = type; os.frequency.setValueAtTime(f0, t); if (f1 !== f0) os.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur * (o.glide || 1)); if (o.det) os.detune.value = o.det;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + (o.a || 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let n = os; if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; n.connect(f); n = f; }
    n.connect(g); this.out(g, o.wet == null ? 0.15 : o.wet, o.dist); os.start(t); os.stop(t + dur + 0.05);
  },
  noise(dur, vol, o = {}) {
    if (!this.ok()) return; const c = this.c, t = c.currentTime + (o.at || 0), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.nb; f.type = o.type || 'bandpass'; f.Q.value = o.q || 1; f.frequency.setValueAtTime(o.f0 || 1000, t); if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + (o.a || 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g); this.out(g, o.wet == null ? 0.15 : o.wet, o.dist); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  },
  // ----- combat -----
  blade() { if (!this.gate('sw', 40)) return; this.noise(0.16, 0.32, { f0: 7000, f1: 1600, q: 1.4 }); this.osc('sine', 3100, 2700, 0.22, 0.05, { at: 0.02, wet: 0.35 }); this.osc('sine', 4650, 4300, 0.16, 0.03, { at: 0.02, wet: 0.35 }); },
  claw() { if (!this.gate('sw', 40)) return; this.noise(0.12, 0.35, { f0: 2600, f1: 700, q: 0.8 }); this.noise(0.09, 0.2, { f0: 5200, f1: 2500, q: 2, at: 0.03 }); this.osc('sawtooth', 110, 70, 0.14, 0.08, { lp: 600 }); },
  punch() { if (!this.gate('sw', 40)) return; this.noise(0.1, 0.3, { f0: 1800, f1: 500, q: 0.9 }); this.osc('sine', 160, 60, 0.12, 0.25); },
  shoot(w) { if (!this.gate('sh', 45)) return; if (w === 'gun') { this.noise(0.07, 0.3, { f0: 3000, f1: 900, q: 1 }); this.osc('square', 1300, 300, 0.07, 0.05); } else if (w === 'cannon') { this.osc('sawtooth', 600, 60, 0.4, 0.18, { lp: 2500, wet: 0.4 }); this.noise(0.35, 0.3, { type: 'lowpass', f0: 1800, f1: 200 }); } else { this.osc('triangle', 1900, 700, 0.12, 0.12, { wet: 0.3 }); this.osc('sine', 2800, 1200, 0.1, 0.05); this.noise(0.08, 0.1, { f0: 6000, q: 2 }); } },
  hit(heavy) { if (!this.gate('hit', 35)) return; this.osc('sine', heavy ? 140 : 190, 45, heavy ? 0.22 : 0.13, heavy ? 0.4 : 0.28); this.noise(0.06, heavy ? 0.4 : 0.25, { f0: 2400, q: 0.7, type: 'highpass', wet: 0.05 }); this.noise(0.09, 0.15, { f0: 600, q: 1, dist: true, wet: 0 }); },
  crit() { if (!this.gate('crit', 60)) return; this.osc('triangle', 2400, 3600, 0.18, 0.1, { wet: 0.5 }); this.osc('sine', 120, 40, 0.25, 0.35); },
  kill() { if (!this.gate('kill', 50)) return; this.noise(0.4, 0.18, { f0: 1200, f1: 300, q: 0.6, wet: 0.5 }); this.osc('sine', 520, 260, 0.3, 0.06, { wet: 0.6 }); },
  boom() { if (!this.gate('boom', 60)) return; this.osc('sine', 110, 28, 0.7, 0.55); this.noise(0.8, 0.45, { type: 'lowpass', f0: 2200, f1: 120, wet: 0.5 }); this.noise(0.12, 0.3, { f0: 3000, q: 0.5, dist: true, wet: 0 }); },
  beam() { this.osc('sawtooth', 220, 110, 0.7, 0.12, { lp: 1800, wet: 0.4 }); this.osc('sawtooth', 223, 112, 0.7, 0.1, { lp: 1800, det: 14 }); this.noise(0.7, 0.18, { f0: 400, f1: 2400, q: 0.7, a: 0.08 }); this.osc('sine', 60, 50, 0.7, 0.25); },
  dodge() { this.noise(0.2, 0.24, { f0: 500, f1: 3200, q: 0.9, type: 'bandpass', wet: 0.1 }); },
  parry() { [1520, 2310, 3180, 4400].forEach((f, i) => this.osc('sine', f, f * 0.98, 0.9 - i * 0.12, 0.09 / (i + 1) * 2, { wet: 0.6 })); this.noise(0.05, 0.3, { f0: 5000, q: 1 }); },
  hurt() { this.osc('sawtooth', 220, 70, 0.22, 0.14, { lp: 900, dist: true, wet: 0 }); this.osc('sine', 90, 40, 0.25, 0.3); },
  devour() { for (let i = 0; i < 5; i++) this.noise(0.07, 0.3, { f0: rand(500, 1400), q: 3, at: i * 0.07 }); this.osc('sawtooth', 90, 50, 0.5, 0.1, { lp: 400 }); },
  pick() { if (!this.gate('pick', 50)) return; const b = pick([880, 988, 1175]); this.osc('sine', b, b, 0.12, 0.06, { wet: 0.5 }); this.osc('sine', b * 1.5, b * 1.5, 0.12, 0.04, { at: 0.05, wet: 0.5 }); },
  ult() { this.noise(1.1, 0.3, { type: 'highpass', f0: 300, f1: 6000, a: 0.9, wet: 0.4 }); this.osc('sawtooth', 80, 640, 1.0, 0.1, { lp: 3000, a: 0.8 }); [0, 4, 7, 12].forEach((s, i) => this.osc('sawtooth', 220 * Math.pow(2, s / 12), 220 * Math.pow(2, s / 12), 1.6, 0.045, { at: 0.95, lp: 2200, det: i * 6, wet: 0.7, a: 0.05 })); setTimeout(() => this.boom(), 950); },
  roar() { this.osc('sawtooth', 95, 55, 1.3, 0.22, { lp: 700, dist: true, wet: 0.3 }); this.osc('sawtooth', 97, 52, 1.3, 0.16, { lp: 500, det: 20 }); this.noise(1.3, 0.3, { f0: 300, f1: 160, q: 1.5, wet: 0.4 }); },
  elem(el) {
    switch (el) {
      case 'fire': this.noise(0.6, 0.35, { f0: 900, f1: 300, q: 0.5, wet: 0.3 }); for (let i = 0; i < 6; i++) this.noise(0.03, 0.2, { f0: 3000, q: 4, at: i * 0.06 + 0.05 }); break;
      case 'ice': [2200, 2900, 3500, 4400].forEach((f, i) => this.osc('triangle', f, f * 1.02, 0.5, 0.05, { at: i * 0.05, wet: 0.6 })); this.noise(0.3, 0.2, { f0: 6000, q: 2 }); break;
      case 'lightning': this.noise(0.35, 0.45, { f0: 4000, f1: 600, q: 0.4, dist: true, wet: 0.2 }); this.osc('square', 1600, 80, 0.3, 0.08); break;
      case 'gravity': this.osc('sine', 70, 30, 1.2, 0.4); this.osc('sawtooth', 50, 35, 1.2, 0.08, { lp: 300 }); break;
      case 'shadow': this.noise(0.4, 0.25, { f0: 300, f1: 1400, q: 2, wet: 0.5 }); break;
      case 'blood': this.noise(0.25, 0.3, { f0: 500, q: 2 }); this.osc('sine', 140, 70, 0.3, 0.2); break;
      case 'space': this.osc('sine', 900, 120, 0.5, 0.12, { wet: 0.7 }); this.noise(0.2, 0.2, { f0: 3000, f1: 200, q: 3 }); break;
      case 'time': [1, 1.26, 1.5].forEach((k, i) => this.osc('sine', 660 * k, 660 * k * 0.5, 1, 0.06, { at: i * 0.08, wet: 0.8 })); break;
      case 'illusion': [1, 1.19, 1.5, 1.78].forEach((k, i) => this.osc('triangle', 520 * k, 520 * k, 0.5, 0.05, { at: i * 0.07, wet: 0.7 })); break;
      case 'sound': this.osc('sine', 300, 300, 0.8, 0.25, { wet: 0.6 }); this.osc('sine', 303, 303, 0.8, 0.2, { wet: 0.6 }); break;
      case 'wind': this.noise(0.6, 0.35, { f0: 600, f1: 3000, q: 3, wet: 0.3 }); break;
      case 'plant': for (let i = 0; i < 5; i++) this.noise(0.08, 0.25, { f0: 300 + i * 100, q: 4, at: i * 0.06 }); break;
      default: this.beam();
    }
  },
  click() { this.osc('triangle', 900, 1200, 0.05, 0.05, { wet: 0.1 }); },
  confirm() { this.osc('triangle', 660, 660, 0.12, 0.06, { wet: 0.3 }); this.osc('triangle', 990, 990, 0.15, 0.06, { at: 0.07, wet: 0.3 }); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.osc('triangle', f, f, 0.5, 0.08, { at: i * 0.09, wet: 0.6 })); },
  wave() { this.osc('sine', 220, 440, 0.4, 0.08, { wet: 0.6 }); this.noise(0.4, 0.12, { f0: 2000, f1: 500 }); },
  // legacy names used across the engine
  slash() { this.blade(); },
  // ----- ambience -----
  ambient(key) {
    if (!this.ok()) return; this.stopAmbient();
    const c = this.c, t = c.currentTime, g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32, t + 2);
    const nodes = [];
    const T = THEME[key] || THEME.rift;
    const s = c.createBufferSource(); s.buffer = this.nb; s.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.6;
    f.frequency.value = { rain: 2500, sand: 900, ember: 500, spore: 700, mote: 1800, dust: 400, ash: 450, paper: 600, void: 300, petal: 1200 }[T.amb] || 600;
    const sg = c.createGain(); sg.gain.value = T.amb === 'rain' ? 0.35 : 0.14;
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.08; lg.gain.value = f.frequency.value * 0.4; lfo.connect(lg).connect(f.frequency); lfo.start();
    s.connect(f).connect(sg).connect(g); s.start(); nodes.push(s, lfo);
    const root = { lantern: 110, citadel: 98, spire: 87, bone: 73, underwood: 82, palace: 104, shard: 130, bastion: 117, sanctum: 131, downtown: 92, subway: 65, tower: 98, rift: 55, threshold: 110 }[key] || 98;
    [1, 1.5, 2.01].forEach((k, i) => { const o = c.createOscillator(); o.type = i === 2 ? 'sine' : 'triangle'; o.frequency.value = root * k; o.detune.value = (i - 1) * 7; const og = c.createGain(); og.gain.value = 0.028 / (i + 1); const of = c.createBiquadFilter(); of.type = 'lowpass'; of.frequency.value = 900; o.connect(of).connect(og).connect(g); o.start(); nodes.push(o); });
    g.connect(this.m); const sw = c.createGain(); sw.gain.value = 0.4; g.connect(sw).connect(this.rv);
    this.amb = { g, nodes };
  },
  stopAmbient() { if (!this.amb || !this.c) return; const { g, nodes } = this.amb, t = this.c.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8); setTimeout(() => nodes.forEach(n => { try { n.stop(); } catch (e) {} }), 900); this.amb = null; },
  // ----- boss drums -----
  music(on) {
    if (!on) { if (this.mus) { clearInterval(this.mus); this.mus = null; } return; }
    if (!this.ok() || this.mus) return;
    let step = 0; const bpm = 132, dur = 60 / bpm / 4;
    const pat = { k: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0], s: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1], h: [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1] };
    const bass = [55, 55, 65.4, 49];
    this.mus = setInterval(() => {
      if (!this.ok() || !E || E.paused) return; const i = step % 16, bar = Math.floor(step / 16) % 4;
      if (pat.k[i]) { this.osc('sine', 150, 42, 0.28, 0.5, { wet: 0.05 }); }
      if (pat.s[i]) { this.noise(0.18, 0.28, { f0: 1800, q: 0.7, wet: 0.35 }); this.osc('triangle', 220, 140, 0.1, 0.1); }
      if (pat.h[i]) this.noise(0.04, 0.07, { type: 'highpass', f0: 8000, wet: 0 });
      if (i % 4 === 0) this.osc('sawtooth', bass[bar], bass[bar], dur * 3.5, 0.09, { lp: 380, wet: 0.1 });
      step++;
    }, dur * 1000);
  },
};
