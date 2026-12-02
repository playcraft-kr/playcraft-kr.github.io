// VOIDBOUND — procedural sound: void drone, crystal hum, drips, storms, and a score that grows with the settlement
export class Audio {
  constructor(G) { this.G = G; this.ctx = null; this.on = false; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const c = this.ctx; this.on = true;
    this.master = c.createGain(); this.master.gain.value = 0.7; this.master.connect(c.destination);
    // reverb: synthetic impulse
    this.verb = c.createConvolver(); const len = c.sampleRate * 3.2, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    this.verb.buffer = ir; this.verbGain = c.createGain(); this.verbGain.gain.value = 0.45; this.verb.connect(this.verbGain); this.verbGain.connect(this.master);
    this.sfx = c.createGain(); this.sfx.gain.value = 0.9; this.sfx.connect(this.master); this.sfx.connect(this.verb);
    // noise buffer
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const nd = this.noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    // the Void: low drone + moving wind
    this.drone = c.createGain(); this.drone.gain.value = 0.0; this.drone.connect(this.master); this.drone.connect(this.verb);
    for (const [f, g] of [[41.2, 0.18], [61.7, 0.1], [82.4, 0.05], [123.5, 0.025]]) {
      const o = c.createOscillator(); o.frequency.value = f; o.detune.value = (Math.random() - .5) * 12;
      const gg = c.createGain(); gg.gain.value = g; o.connect(gg); gg.connect(this.drone); o.start();
      const l = c.createOscillator(); l.frequency.value = 0.03 + Math.random() * 0.05; const lg = c.createGain(); lg.gain.value = g * 0.5; l.connect(lg); lg.connect(gg.gain); l.start();
    }
    const wind = c.createBufferSource(); wind.buffer = this.noise; wind.loop = true;
    this.windF = c.createBiquadFilter(); this.windF.type = 'bandpass'; this.windF.frequency.value = 380; this.windF.Q.value = 0.8;
    this.windG = c.createGain(); this.windG.gain.value = 0.05; wind.connect(this.windF); this.windF.connect(this.windG); this.windG.connect(this.master); wind.start();
    // crystal hum (near the core)
    this.hum = c.createGain(); this.hum.gain.value = 0; this.hum.connect(this.master);
    for (const f of [220, 330.5, 441.2]) { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f; const g = c.createGain(); g.gain.value = 0.04; o.connect(g); g.connect(this.hum); o.start(); }
    this.drone.gain.setTargetAtTime(0.5, c.currentTime, 3);
    this.musicT = 4; this.chord = 0;
  }
  env(node, t, a, peak, d) { node.gain.setValueAtTime(0.0001, t); node.gain.exponentialRampToValueAtTime(peak, t + a); node.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  vol(pos, base = 1) { if (!pos || !this.G.player) return base; const d = pos.distanceTo(this.G.player.pos); return base / (1 + d * d * 0.04); }
  tone(f, dur, type = 'sine', peak = 0.2, f2, dest) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = c.createGain(); this.env(g, t, 0.005, peak, dur); o.connect(g); g.connect(dest || this.sfx); o.start(t); o.stop(t + dur + 0.05);
  }
  burst(dur, freq, q, peak, type = 'bandpass', dest) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    const s = c.createBufferSource(); s.buffer = this.noise; const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); this.env(g, t, 0.004, peak, dur); s.connect(f); f.connect(g); g.connect(dest || this.sfx); s.start(t, Math.random()); s.stop(t + dur + 0.1);
  }
  drip(pos, kind) { const v = this.vol(pos, 1); if (v < 0.02) return; if (kind === 0) this.tone(1800 + Math.random() * 300, 0.05, 'sine', 0.03 * v, 2600); else if (kind === 1) { this.tone(900 + Math.random() * 500, 0.18, 'sine', 0.12 * v, 1700); } else this.tone(500, 0.1, 'triangle', 0.08 * v, 700); }
  step(pos, k = 1) { this.burst(0.07 * k, 300 + Math.random() * 200, 0.7, 0.07 * k, 'lowpass'); }
  zap(i, pos) { const v = this.vol(pos, 0.4 + i); this.burst(0.12, 3000, 2, 0.05 * v, 'highpass'); this.tone(80 + Math.random() * 60, 0.15, 'sawtooth', 0.02 * v); }
  thunder(s, dist) { if (!this.ctx) return; const c = this.ctx; setTimeout(() => { this.burst(2.2 + s, 90, 0.6, 0.22 * Math.min(1.5, s) * (220 / (dist + 120)), 'lowpass'); }, dist * 3); }
  tether() { this.tone(300, 0.4, 'sine', 0.08, 900); this.tone(600, 0.35, 'triangle', 0.03, 1800); }
  hammer(pos, k = 1) { const v = this.vol(pos, k); this.burst(0.05, 1800, 1.4, 0.12 * v); this.tone(110, 0.08, 'sine', 0.1 * v, 70); }
  chop(pos) { this.burst(0.08, 700, 1, 0.2); this.tone(140, 0.12, 'triangle', 0.12, 90); }
  drink(k = 1) { this.tone(260, 0.12, 'sine', 0.06 * k, 180); setTimeout(() => this.tone(240, 0.12, 'sine', 0.05 * k, 170), 160); }
  land(pos) { this.burst(0.6, 120, 0.7, 0.3, 'lowpass'); this.tone(70, 0.5, 'sine', 0.2, 40); }
  arrival() { [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => this.tone(f, 2.2, 'sine', 0.05), i * 180)); }
  stormStart() { this.burst(4, 60, 0.5, 0.4, 'lowpass'); }
  voice(v, len) { // a soft murmured syllable stream under spoken lines
    if (!this.ctx) return; const base = { precise: 210, warm: 150, terse: 120, curious: 240, gruff: 105, archive: 330 }[v] || 180;
    const n = Math.min(14, Math.ceil(len / 9));
    for (let i = 0; i < n; i++) setTimeout(() => this.tone(base * (0.9 + Math.random() * 0.3), 0.07, v === 'archive' ? 'sine' : 'triangle', v === 'archive' ? 0.025 : 0.018), i * 75);
  }
  ui(kind, pos) {
    if (!this.ctx) return;
    const T = (f, d, ty, p, f2) => this.tone(f, d, ty, p, f2);
    switch (kind) {
      case 'place': T(220, 0.12, 'triangle', 0.08, 160); this.burst(0.1, 400, 1, 0.08, 'lowpass'); break;
      case 'built': [392, 523, 659].forEach((f, i) => setTimeout(() => T(f, 0.5, 'sine', 0.06), i * 90)); break;
      case 'deny': T(160, 0.15, 'square', 0.03, 120); break;
      case 'archive': T(660, 0.6, 'sine', 0.05, 990); T(330, 0.8, 'sine', 0.04, 495); break;
      case 'tick': T(1200, 0.04, 'sine', 0.03); break;
      case 'craft': this.burst(0.2, 1200, 2, 0.06); T(520, 0.2, 'triangle', 0.05, 780); break;
      case 'objective': [523, 784, 1046].forEach((f, i) => setTimeout(() => T(f, 0.9, 'sine', 0.05), i * 120)); break;
      case 'relic': [392, 466, 587, 698].forEach((f, i) => setTimeout(() => T(f, 1.6, 'sine', 0.05), i * 220)); break;
      case 'grow': [659, 880].forEach((f, i) => setTimeout(() => T(f, 0.8, 'sine', 0.04), i * 140)); break;
      case 'pick': T(880, 0.08, 'sine', 0.06, 1200); break;
      case 'plant': this.burst(0.15, 300, 0.8, 0.12, 'lowpass'); break;
      case 'eat': this.burst(0.08, 900, 1, 0.08); setTimeout(() => this.burst(0.08, 800, 1, 0.07), 140); break;
      case 'fell': this.burst(0.5, 200, 0.8, 0.25, 'lowpass'); T(90, 0.4, 'triangle', 0.12, 50); break;
      case 'scan': [880, 1174, 1568, 2093].forEach((f, i) => setTimeout(() => T(f, 0.25, 'sine', 0.025), i * 55)); this.burst(0.5, 5000, 3, 0.012, 'highpass'); break;
      case 'close': T(990, 0.35, 'sine', 0.04, 330); break;
      case 'council': T(294, 1.2, 'sine', 0.05); T(440, 1.2, 'sine', 0.04); break;
    }
  }
  // per-frame: ambience follows storm and population; sparse generative music
  update(dt) {
    if (!this.ctx) return; const G = this.G, c = this.ctx, t = c.currentTime;
    const st = G.env ? G.env.storm : 0;
    this.windG.gain.setTargetAtTime(0.04 + st * 0.35, t, 0.5);
    this.windF.frequency.setTargetAtTime(300 + st * 500 + Math.sin(t * 0.2) * 120, t, 0.5);
    const core = G.player ? G.player.pos.distanceTo(G.island.coreLight.getWorldPosition(G.island._v || (G.island._v = G.player.pos.clone()))) : 10;
    this.hum.gain.setTargetAtTime(Math.max(0, 0.6 - core * 0.12) * (1 + st), t, 0.4);
    // music: lonely single notes at first; chords and warmth as people arrive
    this.musicT -= dt;
    if (this.musicT < 0) {
      const pop = G.pop ? G.pop.list.length : 0;
      const prog = [[0, 3, 7, 10], [5, 8, 12, 15], [3, 7, 10, 14], [-2, 2, 5, 9]];
      const root = 146.83, ch = prog[this.chord % prog.length]; this.chord++;
      const voices = Math.min(4, 1 + Math.floor(pop / 2));
      const night = G.time && G.time.isNight;
      for (let i = 0; i < voices; i++) {
        const f = root * Math.pow(2, ch[i] / 12) * (i === 0 && !pop ? 2 : 1) * (night ? 0.5 : 1);
        setTimeout(() => this.pad(f, 7, 0.022 / Math.sqrt(voices) * (st > 0.3 ? 0.5 : 1)), i * 400 * (pop ? 1 : 3));
      }
      this.musicT = pop ? 8 : 11 + Math.random() * 8;
    }
  }
  pad(f, dur, peak) {
    const c = this.ctx, t = c.currentTime;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + dur * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 1200;
    for (const d of [-6, 6]) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = d; o.connect(fl); o.start(t); o.stop(t + dur + 0.1); }
    fl.connect(g); g.connect(this.master); g.connect(this.verb);
  }
}
