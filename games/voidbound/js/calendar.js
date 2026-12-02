// VOIDBOUND — 달력: 빛의 시간과 고요의 시간, 그리고 세계를 움직이는 세 개의 시계
// 5일마다 생존자가 떨어지고 · 10일마다 회의가 열리고 · 30일마다 공허 폭풍이 온다
import { ITEMS } from './items.js';
export const DAY_LEN = 180; // 보통 속도에서 하루의 길이(초)

export class Calendar {
  constructor(G) { this.G = G; this.day = 1; this.t = 0.07; this.total = 0; this.elapsed = 0; this.scale = 1; this.boost = 1; this.fired = {}; this.sleeping = false; }
  get phase() { const t = this.t; return t < 0.08 ? 'dawn' : t < 0.6 ? 'day' : t < 0.7 ? 'dusk' : 'night'; }
  get phaseName() { return { dawn: 'The Stillness lifts', day: 'Time of Light (day)', dusk: 'Dusk', night: 'Time of Stillness (night)' }[this.phase]; }
  get isNight() { return this.t > 0.68 || this.t < 0.05; }
  get light() {
    const t = this.t;
    if (t < 0.08) return 0.18 + (t / 0.08) * 0.82;
    if (t < 0.6) return 1;
    if (t < 0.72) return 1 - (t - 0.6) / 0.12 * 0.82;
    return 0.18;
  }
  daysUntil(mod, offsetT) {
    const d = this.day;
    if (d % mod === 0 && this.t < offsetT) return 0;
    let n = 1; while ((d + n) % mod !== 0) n++; return n;
  }
  update(dt) {
    const G = this.G;
    this.elapsed += dt;
    // 회의·연출 중, 그리고 아카이브를 들여다보는 동안에는 시간이 멈춘다
    const frozen = (G.meeting && G.meeting.active) || G.cinematic || (G.ui && G.ui.modal === 'archive');
    const sdt = frozen ? 0 : dt * this.scale * this.boost;
    this.total += sdt; this.t += sdt / DAY_LEN;
    if (this.t >= 1) { this.t -= 1; this.day++; this.fired = {}; G.emit('newDay', this.day); }
    const d = this.day;
    const once = (k, cond, fn) => { if (!this.fired[k] && cond) { this.fired[k] = true; fn(); } };
    once('arrive', d % 5 === 0 && this.t > 0.24, () => G.pop.scheduleArrival());
    once('meeting', d % 10 === 0 && this.t > 0.33 && G.pop.list.some(n => n.state === 'active'), () => G.meeting.begin());
    once('drizzle', d > 1 && d % 3 === 2 && this.t > 0.4 && !G.storm.active, () => G.water.startDrizzle(DAY_LEN * 0.12));
    if (this.sleeping && !this.wakeAt && this.t > 0.05 && this.t < 0.3 && this.boost > 1) this.wake();
    return sdt;
  }
  trySleep(bed) {
    const G = this.G;
    if (G.storm.active) return G.ui.toast('No one can sleep during a Void Storm.', 'Rest', 'red');
    if (!(this.t > 0.58 || this.t < 0.04 || G.player.energy < 35)) return G.ui.toast('You are not sleepy yet. You can sleep once it gets dark.', 'Rest');
    this.sleeping = true; this.boost = 28; G.player.sleeping = true;
    const sp = bed.spots()[0]; G.player.pos.copy(sp.p); G.player.yaw = G.player.facing = sp.yaw; G.player.sitting = false;
    G.ui.fade(0.85); G.ui.toast('You fall asleep. The Time of Stillness passes…', 'Rest');
    this.wakeAt = this.t > 0.3 ? null : this.t + 0.2;
    // remember how things stood, so the morning can show what the night changed
    this.night = { total: this.total, inv: { ...G.inv.items }, water: G.pop.stats().water, built: G.build.pieces.filter(p => p.complete).length };
    G.emit('sleep');
  }
  wake() {
    const G = this.G; this.sleeping = false; this.boost = 1; G.player.sleeping = false;
    G.ui.fade(0); G.ui.toast(`Day ${this.day}. The light has returned.`, 'Morning', 'gold');
    const n = this.night; this.night = null;
    if (n) {
      const hours = Math.round((this.total - n.total) / DAY_LEN * 24), part = Math.min(1, hours / 9);
      // a little night work: whoever woke early gathered a handful of things (never more than 6 in all)
      const awake = G.pop.list.filter(p => p.state === 'active'), pool = ['fiber', 'stone', 'wood', 'dirt'].filter(k => G.flags.seen[k]);
      let left = Math.round(Math.min(6, awake.length * 1.5) * part);
      while (left-- > 0 && pool.length) G.inv.add(pool[Math.floor(Math.random() * pool.length)], 1, true);
      const got = Object.keys(G.inv.items).map(k => [k, (G.inv.items[k] || 0) - (n.inv[k] || 0)]).filter(([, d]) => d > 0).map(([k, d]) => `${ITEMS[k] ? ITEMS[k].name : k} +${d}`);
      const dw = Math.round(G.pop.stats().water - n.water), db = G.build.pieces.filter(p => p.complete).length - n.built;
      const lines = [];
      if (got.length) lines.push(got.slice(0, 6).join(', '));
      if (dw > 0) lines.push(`stored water +${dw}`);
      if (db > 0) lines.push(`${db} thing${db > 1 ? 's' : ''} finished building`);
      G.ui.toast(`You slept about ${hours} hours. ` + (lines.length ? `Meanwhile: ${lines.join(' · ')}.` : 'The night was quiet. Nothing changed.'), 'While you slept', 'gold');
    }
    G.player.pos.y += 0.1; G.save.save();
  }
  tick() { if (this.sleeping && this.wakeAt && this.t > this.wakeAt) this.wake(); }
  toJSON() { return { day: this.day, t: this.t, total: this.total, fired: this.fired }; }
  load(o) { Object.assign(this, { day: o.day, t: o.t, total: o.total || 0, fired: o.fired || {} }); }
}
