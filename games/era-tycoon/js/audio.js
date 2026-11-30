// ERA TYCOON — procedural sound: era-specific machine sounds and music (Web Audio)
export class Audio {
  constructor() { this.ctx = null; this.vol = { music: 0.5, sfx: 0.8 }; this.era = 0; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const ctx = this.ctx = new C();
    this.master = ctx.createGain(); this.master.gain.value = 0.85;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; this.master.connect(comp); comp.connect(ctx.destination);
    this.sfx = ctx.createGain(); this.sfx.connect(this.master); this.mus = ctx.createGain(); this.mus.connect(this.master); this.amb = ctx.createGain(); this.amb.connect(this.master);
    this.verb = ctx.createConvolver(); const len = ctx.sampleRate * 2.2, ir = ctx.createBuffer(2, len, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); } this.verb.buffer = ir; const vg = ctx.createGain(); vg.gain.value = 0.3; this.verb.connect(vg); vg.connect(this.master);
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1; this.noise = nb;
    // machine hum bed (changes with era)
    this.hum = ctx.createOscillator(); this.hum.type = 'sawtooth'; this.humF = ctx.createBiquadFilter(); this.humF.type = 'lowpass'; this.humF.frequency.value = 200; this.humG = ctx.createGain(); this.humG.gain.value = 0;
    this.hum.connect(this.humF); this.humF.connect(this.humG); this.humG.connect(this.amb); this.hum.start();
    const ns = ctx.createBufferSource(); ns.buffer = nb; ns.loop = true; this.windF = ctx.createBiquadFilter(); this.windF.type = 'lowpass'; this.windF.frequency.value = 500; this.windG = ctx.createGain(); this.windG.gain.value = 0.04; ns.connect(this.windF); this.windF.connect(this.windG); this.windG.connect(this.amb); ns.start();
    this.next = 0; this.mstep = 0; this.apply();
  }
  apply() { if (!this.ctx) return; this.mus.gain.value = this.vol.music * 0.55; this.sfx.gain.value = this.vol.sfx; this.amb.gain.value = this.vol.sfx * 0.8; }
  t() { return this.ctx.currentTime; }
  m(e) { return this.map ? this.map[Math.max(0, Math.min(this.map.length - 1, e | 0))] : Math.min(4, e | 0); }
  tone(f, d, v, type = 'sine', at = 0, slide = 0, bus) { if (!this.ctx) return; const t = this.t() + at, o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(bus || this.sfx); o.start(t); o.stop(t + d + 0.05); return g; }
  nz(f, q, d, v, type = 'bandpass', rate = 1, at = 0, bus) { if (!this.ctx) return; const t = this.t() + at, s = this.ctx.createBufferSource(), fl = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); s.buffer = this.noise; s.playbackRate.value = rate; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(fl); fl.connect(g); g.connect(bus || this.sfx); s.start(t, Math.random()); s.stop(t + d + 0.05); }
  // ---- machine sounds per era ----
  drop(e) { e = this.m(e); const r = 0.9 + Math.random() * 0.2; [() => { this.nz(600 * r, 4, 0.08, 0.18); this.tone(180 * r, 0.07, 0.06, 'triangle'); }, () => { this.tone(1400 * r, 0.12, 0.04, 'triangle'); this.nz(3000, 6, 0.05, 0.08); }, () => { this.nz(2200, 0.6, 0.25, 0.08, 'highpass'); this.tone(110 * r, 0.1, 0.07, 'square'); }, () => { this.tone(880 * r, 0.12, 0.05, 'sine', 0, 1.8); this.tone(1320 * r, 0.08, 0.03, 'sine', 0.03); }, () => { this.tone(520 * r, 0.6, 0.04, 'sine', 0, 2.2, this.verb); this.tone(780 * r, 0.5, 0.03, 'triangle'); }][e](); }
  land(e) { e = this.m(e); const r = 0.85 + Math.random() * 0.3; [() => this.nz(320 * r, 1.4, 0.12, 0.22, 'lowpass'), () => this.tone(900 * r, 0.1, 0.05, 'triangle'), () => { this.nz(400, 1, 0.1, 0.18, 'lowpass'); this.tone(70, 0.08, 0.08, 'sine'); }, () => this.tone(300 * r, 0.06, 0.03, 'sine', 0, 2), () => this.tone(200, 0.3, 0.02, 'sine', 0, 3)][e](); }
  collect(e) { const raw = e; e = this.m(e); const base = [523, 659, 587, 784, 880][e], w = ['triangle', 'sine', 'square', 'sawtooth', 'sine'][e]; this.tone(base, 0.12, 0.04, w); this.tone(base * 1.5, 0.18, 0.035, 'sine', 0.05); if (e === 2) this.nz(1200, 1, 0.15, 0.05); if (e >= 3) this.tone(base * 2, 0.25, 0.02, 'sine', 0.09, 1, this.verb); }
  buy(e) { e = this.m(e); [523, 659, 784, 1046].forEach((f, i) => this.tone(f * [1, 1.06, 0.94, 1.12, 1.25][e], 0.25, 0.06, e >= 3 ? 'sawtooth' : 'triangle', i * 0.06)); this.nz(800, 1, 0.3, 0.12, 'lowpass', 0.5, 0.1); }
  build(e) { e = this.m(e); for (let i = 0; i < 4; i++) this.nz([500, 900, 300, 2000, 1200][e] + Math.random() * 200, 3, 0.1, 0.25, 'bandpass', 1, i * 0.09); this.tone([140, 220, 90, 440, 330][e], 0.4, 0.07, 'triangle', 0.35, 1.5); }
  error() { this.tone(220, 0.18, 0.06, 'triangle', 0, 0.7); }
  click() { this.tone(1200, 0.04, 0.03, 'triangle'); }
  jump(n) { this.nz(700, 0.8, 0.12, 0.08, 'bandpass', 1.6); this.tone(n === 2 ? 520 : 380, 0.1, 0.025, 'sine', 0, 1.5); }
  land2() { this.nz(300, 1, 0.12, 0.18, 'lowpass'); }
  step() { this.nz(260 + Math.random() * 80, 1.0, 0.06, 0.09, 'lowpass'); } // soft plastic footstep
  dash() { this.nz(1500, 0.5, 0.35, 0.25, 'bandpass', 0.6); this.tone(160, 0.3, 0.06, 'sawtooth', 0, 0.5); }
  blink() { this.tone(300, 0.25, 0.06, 'sine', 0, 6); this.tone(1800, 0.3, 0.03, 'sine', 0.05, 0.4, this.verb); }
  swing(t) { this.nz(t >= 6 ? 2600 : 1100, 0.7, 0.18, 0.16, 'bandpass', 1.4); if (t >= 5) this.tone(t >= 6 ? 220 : 120, 0.25, 0.04, 'sawtooth', 0, 2.2); }
  hit() { this.nz(500, 1, 0.12, 0.3, 'lowpass'); this.tone(150, 0.12, 0.1, 'triangle', 0, 0.5); }
  hurt() { this.tone(300, 0.2, 0.07, 'square', 0, 0.5); this.nz(800, 1, 0.1, 0.2, 'lowpass'); }
  boom() { this.nz(180, 0.8, 0.9, 0.55, 'lowpass', 0.5); this.tone(60, 0.6, 0.25, 'sine', 0, 0.4); this.nz(900, 1, 0.3, 0.2, 'bandpass', 1, 0.05); }
  ko() { // a short, comic "uff" grunt (synthesised) — the classic avatar falls-apart moment
    if (!this.ctx) return; const t = this.t(), o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(120, t + 0.28);
    f.type = 'bandpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(500, t + 0.28); f.Q.value = 3;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    o.connect(f); f.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.35); this.nz(300, 1, 0.25, 0.25, 'lowpass', 1, 0.05);
  }
  kill() { [523, 784, 1046, 1568].forEach((f, i) => this.tone(f, 0.3, 0.05, 'square', i * 0.07)); }
  relic() { [784, 988, 1175, 1568, 1976].forEach((f, i) => this.tone(f, 0.8, 0.045, 'sine', i * 0.08, 1, this.verb)); }
  eraUnlock(e) {
    e = this.m(e);
    const root = [220, 196, 174.6, 246.9, 261.6][e];
    this.nz(200, 0.7, 2.5, 0.4, 'lowpass', 0.3); this.tone(55, 2.2, 0.2, 'sine', 0, 0.5);
    [0, 4, 7, 12, 16, 19].forEach((s, i) => this.tone(root * Math.pow(2, s / 12), 2.4 - i * 0.2, 0.06, e >= 3 ? 'sawtooth' : 'triangle', 0.6 + i * 0.12, 1, this.verb));
    if (e === 1) for (let i = 0; i < 3; i++) this.tone(1200 + i * 200, 1.2, 0.03, 'triangle', 1.4 + i * 0.3);
    if (e === 2) for (let i = 0; i < 6; i++) { this.nz(300, 2, 0.15, 0.3, 'lowpass', 1, 0.6 + i * 0.25); }
  }
  rebirth() { for (let i = 0; i < 10; i++) this.tone(220 * Math.pow(2, i / 5), 1.4, 0.05, 'sine', i * 0.1, 1, this.verb); }
  // ---- ambience & music per era ----
  update(dt, era, nearMachines, sky) {
    if (!this.ctx || this.ctx.state !== 'running') return; const t = this.t(); const cyber = this.keys && this.keys[era] === 'cyber'; era = this.m(era);
    const hf = [70, 90, 55, 110, 82][era], cut = [180, 240, 420, 900, 600][era];
    this.hum.frequency.setTargetAtTime(hf, t, 0.5); this.humF.frequency.setTargetAtTime(cut, t, 0.5); this.humG.gain.setTargetAtTime(Math.min(0.05, nearMachines * 0.006), t, 0.4);
    this.windG.gain.setTargetAtTime(sky ? 0.012 : 0.035, t, 1);
    if (t < this.next) return;
    const bpm = [92, 100, 108, 118, 72][era], beat = 60 / bpm / 2; this.next = t + beat;
    const st = this.mstep++, bar = Math.floor(st / 8) % 4;
    const prog = [[0, 5, 7, 5], [0, 3, 5, 7], [0, -2, 3, 5], [0, 3, -4, -2], [0, 7, 3, 10]][era];
    const root = [110, 98, 87.3, 110, 65.4][era] * Math.pow(2, prog[bar] / 12);
    const scale = [[0, 3, 5, 7, 10], [0, 2, 3, 5, 7, 8, 10], [0, 3, 5, 6, 7, 10], [0, 2, 3, 7, 8, 10], [0, 2, 7, 9, 14]][era];
    const B = this.mus;
    if (cyber) { // synthwave: driving bass, gated arps, big snare
      const ar = [0, 7, 12, 15, 12, 7, 3, 7][st % 8]; this.tone(root * 2 * Math.pow(2, ar / 12), beat * 0.8, 0.03, 'sawtooth', 0, 1, B); if (st % 2 === 0) this.tone(root / 2, beat * 0.9, 0.06, 'square', 0, 1, B); if (st % 4 === 0) this.tone(50, 0.2, 0.14, 'sine', 0, 0.4, B); if (st % 8 === 4) this.nz(1800, 0.8, 0.25, 0.14, 'bandpass', 1, 0, this.verb); return;
    }
    if (era === 0) { if (st % 4 === 0) this.nz(140, 2, 0.18, 0.35, 'lowpass', 0.6, 0, B); if (st % 4 === 2) this.nz(400, 3, 0.08, 0.15, 'bandpass', 1, 0, B); if (st % 8 === 7) this.nz(260, 3, 0.1, 0.12, 'bandpass', 1, 0, B); if (Math.random() < 0.35) this.tone(root * 4 * Math.pow(2, scale[Math.floor(Math.random() * scale.length)] / 12), 0.5, 0.035, 'sine', 0, 1, B); }
    if (era === 1) { if (st % 8 === 0) this.tone(root, beat * 8, 0.05, 'triangle', 0, 1, B); if (Math.random() < 0.55) this.tone(root * 4 * Math.pow(2, scale[Math.floor(Math.random() * scale.length)] / 12), 0.35, 0.035, 'triangle', 0, 1, B); if (st % 4 === 0) this.nz(2000, 4, 0.04, 0.05, 'bandpass', 1, 0, B); }
    if (era === 2) { if (st % 2 === 0) this.tone(root, beat * 0.9, 0.05, 'square', 0, 1, B); if (st % 4 === 2) this.nz(5000, 1, 0.05, 0.08, 'highpass', 1, 0, B); if (st % 8 === 4) this.nz(180, 1, 0.2, 0.3, 'lowpass', 0.5, 0, B); if (st % 3 === 0) this.tone(root * 2 * Math.pow(2, scale[st % scale.length] / 12), 0.15, 0.025, 'sawtooth', 0, 1, B); }
    if (era === 3) { this.tone(root * 2 * Math.pow(2, scale[(st * 3) % scale.length] / 12), beat * 0.9, 0.03, 'sawtooth', 0, 1, B); if (st % 4 === 0) { this.tone(55, 0.25, 0.12, 'sine', 0, 0.5, B); } if (st % 4 === 2) this.nz(6000, 1, 0.04, 0.06, 'highpass', 1, 0, B); if (st % 8 === 0) this.tone(root, beat * 8, 0.04, 'triangle', 0, 1, B); }
    if (era === 4) { if (st % 8 === 0) for (const s of [0, 7, 14]) this.tone(root * 2 * Math.pow(2, s / 12), beat * 9, 0.03, 'sine', 0, 1, this.verb); if (Math.random() < 0.3) this.tone(root * 8 * Math.pow(2, scale[Math.floor(Math.random() * scale.length)] / 12), 1.2, 0.02, 'sine', 0, 1, this.verb); }
  }
}
