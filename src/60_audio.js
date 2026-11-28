// ---------- procedural stadium audio (Web Audio API) ----------
const SFX = {
  ctx: null, master: null, bed: null, bedF: null, noise: null,
  init() {
    if (this.ctx || !G || !G.settings.sound) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const ctx = (this.ctx = new AC());
      this.master = ctx.createGain(); this.master.gain.value = 0.7; this.master.connect(ctx.destination);
      const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      let b = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b = 0.97 * b + 0.03 * w; d[i] = w * 0.55 + b * 2.2; }
      this.noise = buf;
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      this.bedF = ctx.createBiquadFilter(); this.bedF.type = 'bandpass'; this.bedF.frequency.value = 700; this.bedF.Q.value = 0.6;
      this.bed = ctx.createGain(); this.bed.gain.value = 0;
      src.connect(this.bedF).connect(this.bed).connect(this.master); src.start();
    } catch (e) { this.ctx = null; }
  },
  ok() { if (!this.ctx || !G.settings.sound) return false; if (this.ctx.state === 'suspended') this.ctx.resume(); return true; },
  crowd(level, hostile) { if (!this.ok()) return; const t = this.ctx.currentTime; this.bed.gain.setTargetAtTime(clamp(level, 0, 1) * 0.16, t, 0.6); this.bedF.frequency.setTargetAtTime(hostile ? 420 : 720, t, 0.8); },
  hush() { if (!this.ctx) return; this.bed.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4); },
  burst(dur, f, q, gain, attack = 0.08) {
    if (!this.ok()) return; const c = this.ctx, t = c.currentTime;
    const s = c.createBufferSource(); s.buffer = this.noise; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(bp).connect(g).connect(this.master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  },
  roar(i = 1) { this.burst(2.6 + i, 900, 0.5, 0.5 * i, 0.12); this.burst(2.2 + i, 1800, 0.8, 0.18 * i, 0.2); },
  groan() { this.burst(1.6, 380, 0.9, 0.3, 0.15); },
  boo() { this.burst(2.4, 260, 1.2, 0.32, 0.4); },
  ooh() { if (!this.ok()) return; this.burst(1.2, 520, 2, 0.28, 0.1); },
  whistle(n = 1) {
    if (!this.ok()) return; const c = this.ctx;
    for (let k = 0; k < n; k++) {
      const t = c.currentTime + k * 0.42, o = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), g = c.createGain();
      o.type = 'square'; o.frequency.value = 2900; lfo.frequency.value = 28; lg.gain.value = 140; lfo.connect(lg).connect(o.frequency);
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2900; bp.Q.value = 3;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.02); g.gain.setValueAtTime(0.16, t + (n > 1 ? 0.3 : 0.5)); g.gain.exponentialRampToValueAtTime(0.0001, t + (n > 1 ? 0.36 : 0.6));
      o.connect(bp).connect(g).connect(this.master); o.start(t); lfo.start(t); o.stop(t + 0.7); lfo.stop(t + 0.7);
    }
  },
  kick(p = 0.7) {
    if (!this.ok()) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5 * p + 0.2, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.2); this.burst(0.06, 2500, 1, 0.15 * p + 0.05, 0.003);
  },
  bounce() {
    if (!this.ok()) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.08);
    g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1); o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.12);
  },
  post() {
    if (!this.ok()) return; const c = this.ctx, t = c.currentTime;
    [523, 1187, 1849, 2633, 3410].forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22 / (i + 1), t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9 - i * 0.12);
      o.connect(g).connect(this.master); o.start(t); o.stop(t + 1); });
  },
  net() { this.burst(0.45, 4200, 0.7, 0.12, 0.02); },
  tackle() { this.burst(0.18, 300, 1.2, 0.3, 0.01); this.bounce(); },
  click() {
    if (!this.ok()) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle'; o.frequency.value = 880; g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06); o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.08);
  },
};
