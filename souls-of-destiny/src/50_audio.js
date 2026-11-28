// ================= PROCEDURAL SOUND =================
const SFX = {
  c: null, m: null, nb: null,
  init() {
    if (this.c || !SV || !SV.settings.sound) return;
    try { const AC = window.AudioContext || window.webkitAudioContext; this.c = new AC(); this.m = this.c.createGain(); this.m.gain.value = 0.5; this.m.connect(this.c.destination);
      const n = this.c.sampleRate, b = this.c.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; this.nb = b; } catch (e) { this.c = null; }
  },
  ok() { if (!this.c || !SV.settings.sound) return false; if (this.c.state === 'suspended') this.c.resume(); return true; },
  tone(f1, f2, dur, type = 'sine', vol = 0.2) { if (!this.ok()) return; const c = this.c, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(this.m); o.start(t); o.stop(t + dur + 0.02); },
  noise(dur, f, q, vol = 0.2, type = 'bandpass') { if (!this.ok()) return; const c = this.c, t = c.currentTime, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(fl).connect(g).connect(this.m); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02); },
  slash() { this.noise(0.12, 3200, 1.5, 0.18); }, hit() { this.tone(220, 80, 0.09, 'square', 0.12); this.noise(0.06, 1200, 1, 0.12); },
  shoot() { this.tone(1400, 500, 0.08, 'triangle', 0.08); }, boom() { this.noise(0.45, 300, 0.7, 0.35, 'lowpass'); this.tone(120, 40, 0.4, 'sine', 0.25); },
  dodge() { this.noise(0.15, 900, 0.8, 0.12, 'highpass'); }, hurt() { this.tone(300, 90, 0.18, 'sawtooth', 0.15); },
  beam() { this.tone(180, 90, 0.5, 'sawtooth', 0.12); this.noise(0.5, 600, 0.6, 0.15); }, pick() { this.tone(900, 1500, 0.08, 'sine', 0.08); },
  parry() { this.tone(1800, 1200, 0.25, 'triangle', 0.18); this.tone(2600, 2000, 0.2, 'sine', 0.1); },
  ult() { this.tone(110, 440, 0.8, 'sawtooth', 0.15); this.noise(1, 500, 0.5, 0.2); }, roar() { this.tone(90, 50, 1.2, 'sawtooth', 0.22); this.noise(1.2, 220, 0.8, 0.25); },
  click() { this.tone(660, 880, 0.05, 'triangle', 0.06); }, win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, f, 0.3, 'triangle', 0.12), i * 110)); },
};
