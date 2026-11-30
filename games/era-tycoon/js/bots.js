// ERA TYCOON — AI test players. Each one owns a tycoon on a neighbouring plot that grows over time
// (tower floors, generators, laser doors). They go home to collect, roam out to fight you, try to raid
// your generators, and you can raid theirs. Local only — nothing is networked.
import { THREE, drawLabel, rb, mat } from './gfx.js';
import { makeBuilder, animate } from './player.js';
import { makeTag, drawTag } from './combat.js';
import { equipModel } from './items.js';
import { weapon } from './weapons.js';
import { PLAT, PLOTS, terrainH, plotXf } from './world.js';
import { TowerBuilder } from './build.js';
import { net, makeExtras } from './net.js';
import { laserDoorMat } from './base.js';
import { E } from './ctx.js';
import { ERAS } from './eras.js';

const HX = PLAT.w / 2, HZ = PLAT.d / 2, GX = [-10.5, -3.5, 3.5, 10.5], COLZ = -14.7;
const DEFS = [
  ['Bot_Rookie', 0x3aa04a, 0x5a3a2a, 0, 0.55, 1, 0x8a5a2a],
  ['xX_Slayer_Xx', 0x262626, 0xc63a3a, 2, 0.9, 2, 0x111111],
  ['RaiderBot', 0xe0c040, 0x3a5aa0, 1, 0.7, 1, 0x5a3a22],
];
// every plot's transform in my coordinates (refreshed when my plot changes)
let XF = [], XF_FOR = -1;
const xfs = () => { if (XF_FOR !== net.slot) { XF = []; for (let s = 0; s < PLOTS; s++) XF.push(plotXf(s, net.slot)); XF_FOR = net.slot; } return XF; };
const onPlot = (x, z) => { for (const f of xfs()) { const [lx, lz] = f.inv(x, z); if (Math.abs(lx) < HX + 0.5 && Math.abs(lz) < HZ + 0.5) return true; } return false; };
const groundY = (x, z) => (onPlot(x, z) ? PLAT.top : Math.max(0, terrainH(x, z)));
const GV = [2, 6, 15, 35];

export class Bots {
  constructor(scene) {
    this.scene = scene; this.list = []; this.on = true; this.raidT = 30; this.homeT = 0;
    DEFS.forEach(([name, shirt, over, s, skill, hair, hairC], i) => {
      const rig = makeBuilder({ shirt, overalls: over, hair, hairC }); scene.add(rig.root);
      const tag = makeTag(name, '#ffffff'); tag.position.y = 3.3; rig.root.add(tag);
      const w = weapon(0, s); equipModel(rig, w.id);
      const b = { bot: true, i, name, rig, tag, w, skill, pos: new THREE.Vector3(), tgt: new THREE.Vector3(), yaw: 0, st: { speed: 0, grounded: true, swing: 0, hurt: 0, swingType: s }, hp: 100, mh: 100, dead: 0, cd: 1, think: 0, mode: 'home', kb: new THREE.Vector3(), F: 0,
        // their tycoon
        k: null, dx: 0, gens: 1, floors: 1, parts: 2, ld: false, bank: 0, grow: 20 + i * 9, cash: 0, raidCD: 0, kills: 0 };
      this.list.push(b);
    });
    this.place(); for (const b of this.list) this.spawn(b);
  }
  // pick free neighbouring plots (not taken by real players)
  place() {
    const taken = new Set([net.slot]); for (const r of net.remotes.values()) if (r.slot != null && r.cl) taken.add(r.slot);
    const X = xfs(), ks = [...Array(PLOTS).keys()].filter(k => !taken.has(k)).sort((a, b) => Math.hypot(X[a].x, X[a].z) - Math.hypot(X[b].x, X[b].z));
    this.list.forEach((b, i) => { const k = ks[i] ?? null, key = `${k}|${net.slot}`; if (key === b.hk) return; b.hk = key; b.k = k; b.xf = k == null ? null : X[k]; b.dx = b.xf ? b.xf.x : 0; this.buildHome(b); });
  }
  buildHome(b) {
    if (b.tower) { b.tower.dispose(); b.tower = null; } if (b.extra) { this.scene.remove(b.extra.g); b.extra = null; }
    if (b.k == null) return;
    b.tower = new TowerBuilder(this.scene, { remote: true, xf: b.xf }); b.twKey = '';
    b.extra = makeExtras(b.xf);
    const xg = new THREE.Group(); xg.position.set(0, PLAT.top, HZ + 0.9); b.extra.g.add(xg);
    const xp = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 6.0), laserDoorMat()); xp.position.y = 3; xg.add(xp); rb(xg, 0.6, 0.6, 0.25, mat(0xff2020, { e: 0xff1010, ei: 1.6 }), 5.9, 2.6, 0.4, 0.05);
    b.xg = xg; b.xm = xp.material;
    this.refreshHome(b, true);
  }
  refreshHome(b, force) {
    if (!b.tower) return;
    const tw = []; for (let f = 0; f < b.floors; f++) tw.push(new Array(f < b.floors - 1 ? 5 : b.parts).fill(Math.min(13, f)));
    const key = tw.map(f => f.length).join(',') + '|' + b.floors; if (force || key !== b.twKey) { b.twKey = key; b.tower.set(tw, Math.min(13, b.floors - 1), false); }
    b.extra.g.children.forEach((c, j) => { if (j < 8) c.visible = Math.floor(j / 2) < b.gens; });
    b.xg.visible = b.ld;
    drawLabel(b.extra.lab, [`${b.name}'s generators`, '$' + E.fmt(b.bank).replace('$', '')], { acc: '#ff8a5a' });
  }
  rate(b) { let r = 0; for (let i = 0; i < b.gens; i++) r += GV[i]; return r * Math.pow(1000, Math.min(3, b.floors - 1)) * 0.6; }
  spawn(b) {
    const [x, z] = b.xf ? b.xf.apply((Math.random() - 0.5) * 6, HZ - 4) : [(Math.random() - 0.5) * 6, HZ + 30];
    b.pos.set(x, 0, z); b.pos.y = groundY(b.pos.x, b.pos.z);
    b.hp = b.mh; b.dead = 0; b.mode = 'home'; b.rig.root.visible = this.on; b.prot = 2; b.think = 6 + Math.random() * 6; this.pickHome(b);
  }
  pickHome(b) { if (!b.xf) return this.pickRoam(b); const g = Math.floor(Math.random() * b.gens); const [x, z] = b.xf.apply(GX[g], COLZ); b.tgt.set(x, 0, z); }
  pickRoam(b) { // wander the roads in front of the tycoons
    const X = xfs(), f = X[Math.floor(Math.random() * X.length)], [x, z] = f.apply((Math.random() - 0.5) * 20, HZ + 6 + Math.random() * 14); b.tgt.set(x, 0, z); b.think = 4 + Math.random() * 5;
  }
  setOn(on) { this.on = on; for (const b of this.list) { b.rig.root.visible = on && !b.dead; if (b.tower) b.tower.g.visible = on; if (b.extra) b.extra.g.visible = on; } }
  targets() { return this.on ? this.list.filter(b => !b.dead && b.prot <= 0).map(b => ({ kind: 'bot', pos: b.pos, b })) : []; }
  hit(b, dmg, kb = 6) {
    if (b.dead) return; b.hp -= dmg; b.st.hurt = 1; if (b.mode !== 'raid') b.mode = 'chase';
    const p = E.player.pos, k = b.pos.clone().sub(p).setY(0); if (k.lengthSq() > 0.01) b.kb.copy(k.normalize().multiplyScalar(Math.min(14, kb * 1.1)));
    if (b.hp <= 0) this.die(b, true);
    drawTag(b.tag, Math.max(0, Math.round(b.hp)), b.mh);
  }
  say(b, list) { if (Math.random() < 0.6) E.botChat && E.botChat(b, list[Math.floor(Math.random() * list.length)]); }
  die(b, byPlayer, why) {
    this.say(b, why === 'laser' ? ['ouch!!', 'who put lasers there', 'bruh'] : ['gg', 'no fair', 'ill be back', 'lag!!', 'ok you got me']);
    E.shatter && E.shatter(b.rig, b.pos); if (E.player.pos.distanceTo(b.pos) < 60) E.audio.ko(); b.dead = 5; b.hp = 0; b.rig.root.visible = false; E.fx.burst(b.pos.x, b.pos.y + 1, b.pos.z, why === 'laser' ? 0xff3a3a : 0xff8a5a, 26);
    if (byPlayer) E.onBotKill && E.onBotKill(b); else if (why === 'laser') E.onBotZapped && E.onBotZapped(b);
  }
  // walled bases (mine + the bots'): which one is (x,z) inside?
  bases() { const X = xfs(), out = [X[net.slot]]; for (const b of this.list) if (b.xf) out.push(b.xf); return out; }
  inside(x, z) { for (const f of this.bases()) { const [lx, lz] = f.inv(x, z); if (Math.abs(lx) < HX - 0.6 && Math.abs(lz) < HZ - 0.6) return f; } return null; }
  // walk toward a point; in or out of a base only through its front door
  steer(b, goal) {
    const bi = this.inside(b.pos.x, b.pos.z), gi = this.inside(goal.x, goal.z), v = this._dv || (this._dv = new THREE.Vector3());
    const door = (f, goingIn) => { const [lx, lz] = f.inv(b.pos.x, b.pos.z), near = Math.abs(lx) < 3.4; let tz; if (goingIn) tz = near && lz < HZ + 4.5 ? HZ - 3.5 : HZ + 3.5; else tz = near && lz > HZ - 4.5 ? HZ + 3.5 : HZ - 3.5; const [x, z] = f.apply(0, tz); return v.set(x, 0, z); };
    if (bi && bi !== gi) return door(bi, false);
    if (!bi && gi) return door(gi, true);
    return goal;
  }
  update(dt, t) {
    const P = E.player, me = E.me, S = E.S; if (!S) return;
    this.raidT -= dt; this.homeT -= dt;
    if (this.homeT <= 0) { this.homeT = 5; this.place(); }
    for (const b of this.list) {
      // their tycoon keeps earning and growing even when they're out
      b.bank += this.rate(b) * dt; b.grow -= dt; b.raidCD = Math.max(0, b.raidCD - dt);
      if (b.grow <= 0) {
        b.grow = 35 + Math.random() * 30;
        if (b.gens < 4) b.gens++; else if (b.parts < 5) b.parts++; else if (b.floors < 4) { b.floors++; E.banner && E.banner(`${b.name} has reached The ${ERAS[Math.min(13, b.floors - 1)].name}!`); b.parts = 2; b.gens = 2; b.w = weapon(Math.min(13, b.floors - 1), [0, 2, 4][b.i]); equipModel(b.rig, b.w.id); b.mh = 100 + b.floors * 12; }
        if (!b.ld && b.gens >= 2 && Math.random() < 0.5) b.ld = true;
        this.refreshHome(b);
      }
      if (b.extra && (b.lt = (b.lt || 0) - dt) <= 0) { b.lt = 0.5; drawLabel(b.extra.lab, [`${b.name}'s generators`, '$' + E.fmt(b.bank).replace('$', '')], { acc: '#ff8a5a' }); }
      if (b.xm) b.xm.opacity = 0.75 + Math.sin(t * 9 + b.i) * 0.08;
      if (!this.on) continue;
      // their laser door zaps you
      const L = b.xf ? b.xf.inv(P.pos.x, P.pos.z) : null;
      if (L && b.ld && !me.dead && Math.abs(L[0]) < 4.6 && Math.abs(L[1] - (HZ + 0.9)) < 0.6 && P.pos.y < 6.5) E.onBotLaser && E.onBotLaser(b);
      // you raid their generators by stepping on the red strips
      if (L && !me.dead && b.raidCD <= 0 && Math.abs(L[1] - COLZ) < 1.0 && Math.abs(L[0]) < 12.5 && P.pos.y < 2 && b.bank > 1) { const amt = b.bank * 0.5; b.bank -= amt; b.raidCD = 8; E.onRaidBot && E.onRaidBot(b, amt); }
      if (b.dead > 0) { b.dead -= dt; if (b.dead <= 0) this.spawn(b); continue; }
      b.prot = Math.max(0, (b.prot || 0) - dt); b.cd -= dt; b.think -= dt;
      const pp = P.pos, dist = b.pos.distanceTo(pp), sameLevel = Math.abs(pp.y - b.pos.y) < 2.5, alive = !me.dead && me.prot <= 0;
      // decide what to do
      if (b.mode !== 'raid' && alive && sameLevel && dist < 14 + b.skill * 8) b.mode = 'chase';
      if (b.mode === 'chase' && (!alive || !sameLevel || dist > 34)) { b.mode = 'roam'; this.pickRoam(b); }
      if (b.mode === 'home' && b.think <= 0) { b.mode = 'roam'; this.pickRoam(b); b.think = 18 + Math.random() * 15; }
      if (b.mode === 'roam' && b.think <= 0) { if (this.raidT <= 0 && S.claimed && (S.bank || 0) > 5) { b.mode = 'raid'; this.raidT = 40 + Math.random() * 30; } else if (Math.random() < 0.35) { b.mode = 'home'; this.pickHome(b); b.think = 8 + Math.random() * 6; } else this.pickRoam(b); }
      let goal = b.tgt;
      if (b.mode === 'chase') goal = pp;
      else if (b.mode === 'raid') {
        const gens = (E.F.zones[0].gens || []); let best = null, bv = -1; for (const G of gens) { const v = E.F.stored(G); if (v > bv) { bv = v; best = G; } }
        if (!best) { b.mode = 'roam'; this.pickRoam(b); } else { goal = b.rtmp || (b.rtmp = new THREE.Vector3()); goal.set(best.x, 0, best.cz); if (Math.abs(b.pos.x - best.x) < 1.6 && Math.abs(b.pos.z - best.cz) < 0.9) { E.onBotRaid && E.onBotRaid(b); this.say(b, ['ez money', 'thanks for the cash lol', 'buy lasers noob']); b.mode = 'home'; this.pickHome(b); b.think = 10; } }
      } else if (b.mode === 'home') { if (b.pos.distanceToSquared(b.tgt) < 1.5) { b.bank > 0 && (b.cash += b.bank, b.bank = 0); this.pickHome(b); } }
      else if (b.pos.distanceToSquared(b.tgt) < 4) this.pickRoam(b);
      const step = b.st.emote && b.st.emote.t < 3 ? b.pos : this.steer(b, goal); // stand still while emoting
      const dx = step.x - b.pos.x, dz = step.z - b.pos.z, dd = Math.hypot(dx, dz);
      const stop = b.mode === 'chase' && goal === pp ? 2.0 : 0.3;
      let sp = 0;
      if (dd > stop) { sp = (b.mode === 'chase' || b.mode === 'raid' ? 6.2 + b.skill * 0.8 : 5.0) * Math.min(8, b.floors); const k = Math.min(dd, sp * dt) / dd; b.pos.x += dx * k; b.pos.z += dz * k; b.yaw = Math.atan2(dx, dz); }
      else if (b.mode === 'chase') b.yaw = Math.atan2(pp.x - b.pos.x, pp.z - b.pos.z);
      if (b.kb.lengthSq() > 0.01) { b.pos.addScaledVector(b.kb, dt); b.kb.multiplyScalar(Math.max(0, 1 - dt * 6)); }
      // walls: only the door gap lets you through the front of a base; your own laser door zaps them
      let zapped = false;
      for (const f of this.bases()) {
        let [lx, lz] = f.inv(b.pos.x, b.pos.z); if (Math.abs(lx) > HX + 0.6 || Math.abs(lz) > HZ + 0.6) continue;
        const nowIn = Math.abs(lx) < HX - 0.6 && Math.abs(lz) < HZ - 0.6;
        if (Math.abs(lz - HZ) < 1.0) { if (Math.abs(lx) > 4.2) lz = nowIn || lz < HZ ? HZ - 1.0 : HZ + 1.0; else if (f === xfs()[net.slot] && S.lasers && S.claimed) { zapped = true; break; } }
        else if (!nowIn && lz < HZ - 1) lx = Math.sign(lx || 1) * (HX + 0.6);
        const [x, z] = f.apply(lx, lz); b.pos.x = x; b.pos.z = z; break;
      }
      if (zapped) { this.die(b, false, 'laser'); continue; }
      b.pos.y = groundY(b.pos.x, b.pos.z);
      // attack
      if (b.mode === 'chase' && alive && dist < 2.8 && b.cd <= 0) {
        b.cd = 1.0 + (1 - b.skill) * 0.3; b.st.swing = 1;
        if (Math.random() < 0.55 + b.skill * 0.35) (Math.random() < 0.03 && this.say(b, ['come here!', 'fight me', 'get rekt', '1v1'])), E.onBotHit && E.onBotHit(b, Math.max(3, Math.round(b.w.dmg * (0.55 + b.skill * 0.3))), 6);
      }
      b.st.speed = sp; b.st.swing = Math.max(0, b.st.swing - dt * 3); b.st.hurt = Math.max(0, b.st.hurt - dt * 3);
      animate(b.rig, b.st, dt); b.rig.root.position.copy(b.pos); b.rig.root.rotation.y = b.yaw;
      drawTag(b.tag, Math.max(0, Math.round(b.hp)), b.mh);
    }
  }
}
