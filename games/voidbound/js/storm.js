// VOIDBOUND — 공허 폭풍: 날씨가 아니라, 고장 나는 격자망이 모든 마디로 내쉬는 숨
import * as THREE from 'three';
import { PIECES } from './building.js';
import { ITEMS } from './items.js';

export class Storm {
  constructor(G) { this.G = G; this.active = false; this.warning = false; this.level = 0; this.intensity = 0; this.count = 0; this.strikeT = 3; this.report = null; this.warnedDay = 0; }
  get daysUntil() { return this.G.time.daysUntil(30, 0.42); }
  get protection() {
    const B = this.G.build;
    const fields = B.ofType('field').filter(p => p.complete && p.data.charge > 0).reduce((s, p) => s + 0.85 + ((p.data.lvl || 1) - 1) * 0.12, 0);
    return Math.min(0.95, fields * 0.45 + B.count('pylon') * 0.12 + B.count('ward') * 0.28 + (this.G.flags.research.wards ? 0.08 : 0) + (this.G.flags.leadShield || 0) * 0.08 + (this.G.prio.warden > 1 ? 0.05 : 0));
  }
  update(dt, sdt) {
    const G = this.G, T = G.time, d = T.day, until = this.daysUntil;
    this.warning = until > 0 && until <= 3;
    let level = 0;
    if (this.warning) level = (3 - until + T.t) / 3 * 0.28;
    const stormDay = d % 30 === 0, was = this.active;
    this.active = stormDay && T.t > 0.42 && T.t < 0.92;
    if (this.active) { const k = (T.t - 0.42) / 0.5; this.intensity = Math.min(1, Math.sin(Math.min(1, k) * Math.PI) * 1.6); level = 0.35 + this.intensity * 0.65; }
    else if (stormDay && T.t <= 0.42) level = 0.28 + T.t / 0.42 * 0.07;
    this.level = level;
    if (this.active && !was) this.begin();
    if (!this.active && was) this.end();
    if (this.warning && this.warnedDay !== d) {
      this.warnedDay = d;
      const msg = until === 3 ? 'The dust quickens. The crystal flickers. Something is coming.' : until === 2 ? 'The distant flashes draw nearer. The Weeping Stone weeps unevenly.' : 'It\'s tomorrow. Everyone can feel it.';
      G.ui.toast(msg, `Void Storm in ${until} day(s)`, 'red'); G.log('event', `Storm omen (${until} day(s) before): ${msg}`);
    }
    G.island.energy = 1 - (this.warning ? level * 0.6 : 0) - (this.active ? this.intensity * 0.35 : 0) + (Math.random() - 0.5) * level * 0.4;
    if (!this.active) return;
    G.island.stability = Math.max(0, G.island.stability - sdt * this.intensity * 0.55 * (1 - this.protection));
    this.report.minStab = Math.min(this.report.minStab, G.island.stability);
    if (G.island.stability < 30 && !this.report.crumbled && Math.random() < sdt * 0.02 && !G.build.ofType('field').some(p => p.complete && p.data.charge > 0)) this.crumble();
    this.strikeT -= sdt * (0.4 + this.intensity * 1.2);
    if (this.strikeT < 0) { this.strikeT = 2 + Math.random() * 4; this.strike(); }
    G.ui.vignette(this.intensity * 0.5);
  }
  begin() {
    const G = this.G; this.count++;
    this.report = { strikes: 0, grounded: 0, blocked: 0, damaged: [], lost: {}, minStab: G.island.stability, crumbled: false };
    G.ui.toast('The Void Storm is here. Get under a roof and protect the island\'s power.', `Void Storm no. ${this.count}`, 'red');
    G.log('event', `Day ${G.time.day}: a Void Storm hit the island.`);
    G.audio.stormStart(); G.emit('stormBegin');
  }
  strike() {
    const G = this.G, R = this.report;
    const a = Math.random() * Math.PI * 2, r = Math.random() * 3.5, x = Math.cos(a) * r, z = Math.sin(a) * r, y = G.world.groundY(x, z, 20);
    if (y === null) return;
    let pt = new THREE.Vector3(x, y, z);
    const top = pt.clone().add(new THREE.Vector3((Math.random() - .5) * 8, 30, (Math.random() - .5) * 8));
    const ward = G.build.nearest(pt, ['ward', 'pylon'], p => p.pos.distanceTo(pt) < (p.type === 'ward' ? 7 : 3.5));
    R.strikes++;
    // 자기장 방벽 안이라면 번개는 돔에 부딪혀 흩어진다
    const fg = G.build.ofType('field').find(p => p.complete && p.data.charge > 0 && Math.hypot(p.pos.x - pt.x, p.pos.z - pt.z) < p.range);
    if (fg) {
      const dir = top.clone().sub(fg.pos).normalize(); if (dir.y < 0.2) { dir.y = 0.2; dir.normalize(); }
      const hitP = fg.pos.clone().addScaledVector(dir, fg.range);
      G.island.arcs.spawn(top, hitP, 0.35, true); G.fx.sparks(hitP, 40, new THREE.Color(0x9ff7ff)); G.env.triggerFlash(1.2);
      fg.fieldHit(dir); R.blocked++;
      if (fg.data.charge <= 0) G.ui.toast('The field generator has run out of charge! Refill it with crystal shards (E at the generator).', 'Barrier down', 'red');
      return;
    }
    if (ward) { // 첨탑이 번개를 끌어당겨 흘려보낸다
      pt = ward.pos.clone().add(new THREE.Vector3(0, 2.3, 0)); R.grounded++;
      G.island.arcs.spawn(top, pt, 0.35, true); G.island.arcs.spawn(pt, ward.pos.clone().add(new THREE.Vector3(0, -3, 0)), 0.3);
      G.fx.sparks(pt, 24, new THREE.Color(0xc0a8ff)); G.env.triggerFlash(1.4); return;
    }
    G.island.arcs.spawn(top, pt, 0.3, Math.random() < 0.5); G.fx.sparks(pt, 30); G.fx.dust(pt, 10); G.env.triggerFlash(1.6);
    const hit = G.build.pieces.find(p => p.complete && p.box.distanceToPoint(pt) < 0.6 && !['basin', 'cistern', 'tank', 'soil'].includes(p.type));
    if (hit) {
      hit.data.hp = (hit.data.hp ?? 100) - 45;
      if (hit.data.hp <= 0) { R.damaged.push(PIECES[hit.type].name); G.build.remove(hit, false); G.ui.toast(`Lightning destroyed: ${PIECES[hit.type].name}.`, 'Storm', 'red'); }
    }
    for (const t of G.farm.trees) if (t.pos.distanceTo(pt) < 1.2) { t.fruit = 0; t.thirst += 0.4; t.refresh(); }
    if (G.player.pos.distanceTo(pt) < 1.6) { G.player.health -= 18; G.ui.toast('Lightning threw you back!', 'Storm', 'red'); }
    for (const n of G.pop.list) if (n.pos.distanceTo(pt) < 1.6) { n.needs.mood -= 15; n.remember('struck', -12); }
  }
  crumble() {
    const G = this.G, R = this.report; R.crumbled = true;
    const soil = G.build.ofType('soil').filter(p => p.complete);
    if (soil.length) {
      const s = soil[(Math.random() * soil.length) | 0];
      for (const p of [...G.build.pieces]) if (p !== s && p.pos.distanceTo(s.pos) < s.dims.r * 0.9) G.build.remove(p, false);
      G.build.remove(s, false); R.damaged.push('Soil Foundation');
      G.ui.toast('Part of the island broke off into the Void!', 'Island stability critical', 'red');
    } else {
      const ids = ['dirt', 'stone', 'wood', 'fiber'], id = ids[(Math.random() * ids.length) | 0];
      const n = Math.ceil(G.inv.get(id) * 0.4); G.inv.items[id] = G.inv.get(id) - n; R.lost[id] = n; G.emit('inv');
      G.ui.toast(`The ground shook hard: ${ITEMS[id].name} ×${n} fell into the Void.`, 'Island stability critical', 'red');
    }
  }
  end() {
    const G = this.G, R = this.report;
    G.ui.vignette(0); G.flags.latticeSeen = true;
    G.island.stability = Math.max(G.island.stability, 20);
    const lines = [`${R.strikes} lightning strikes — the field barrier blocked ${R.blocked}, the pylons bled off ${R.grounded}.`, `Lowest stability: ${Math.round(R.minStab)}%.`];
    if (R.damaged.length) lines.push(`Lost: ${R.damaged.join(', ')}.`);
    G.ui.toast(lines.join(' '), 'The storm has passed', 'gold'); G.log('event', `The storm passed. ${lines.join(' ')}`);
    G.story.afterStorm(this.count, R); G.emit('stormEnd', R); G.save.save();
  }
  toJSON() { return { count: this.count }; }
  load(o) { this.count = o.count || 0; }
}
