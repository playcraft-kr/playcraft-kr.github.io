// ERA TYCOON — online fights through the artifact's live room.
// Everyone who has the game open at the same time shows up as a builder you can fight.
// Each player's own page decides the damage it takes (hits travel in presence, addressed by peer label).
import { THREE, mat, MT, rb, box, labelSprite } from './gfx.js';
import { buildPad, buildBin } from './machines.js';
import { makeBuilder, animate, setCosmetics, setOutfit } from './player.js';
import { makeTag, drawTag, me, updateTrail, makeBubble } from './combat.js';
import { stats, TowerBuilder, topFloor as twTop, MAXF } from './build.js';
import { PLOTS, PLAT, plotXf } from './world.js';
import { equipModel, item, RARITY, BOMB_DMG } from './items.js';
import { heldId } from './inventory.js';
import { E } from './ctx.js';
import { laserDoorMat } from './base.js';
import { damp, angDiff } from './util.js';
import { ZANY, zanyRoom, zanyUser } from './zany.js';

export const net = { on: false, room: null, user: null, myPeer: null, remotes: new Map(), names: {}, online: 1, status: 'offline', slot: 0, slotT: Date.now() };
const seenHit = new Map(), seenKill = new Map(), seenSteal = new Map(), seenGive = new Map();
const HX = PLAT.w / 2, HZ = PLAT.d / 2;
// ---------- plots: everyone gets their own slot in the row; you always see yourself at x = 0 ----------
function negotiate() {
  const taken = new Set(); let clash = false;
  for (const r of net.remotes.values()) { if (r.slot == null) continue; taken.add(r.slot); if (r.slot === net.slot && (r.slotT < net.slotT || (r.slotT === net.slotT && r.peer < (net.myPeer || '')))) clash = true; }
  if (clash) { for (let k = 0; k < PLOTS; k++) if (!taken.has(k)) { net.slot = k; break; } net.slotT = Date.now(); for (const r of net.remotes.values()) if (r.peerObj) upsert(r.peerObj); }
}
const xfOf = r => plotXf(r.slot, net.slot);
export { xfOf };
// tower summary sent in presence: two characters per floor (parts 0-5, era style in base 36)
export function encodeTw(tw, era) { const top = twTop(tw, era); let s = ''; for (let i = 0; i <= top; i++) { const f = tw[i] || []; s += Math.min(5, f.length) + (f[0] ?? Math.min(i, 13)).toString(36); } return s; }
function decodeTw(str) { const tw = []; if (typeof str !== 'string') return tw; for (let i = 0; i + 1 < Math.min(str.length, MAXF * 2); i += 2) { const n = Math.max(0, Math.min(5, +str[i] || 0)), st = Math.max(0, Math.min(13, parseInt(str[i + 1], 36) || 0)); tw.push(new Array(n).fill(st)); } return tw; }
// laser doors of a remote base: in their plot's own coordinates, and as boxes in mine
function localDoors(r) {
  const out = [{ x: 0, y: PLAT.top + 3, z: HZ + 0.9, w: 9.2, h: 6, front: true, minx: -4.6, maxx: 4.6, minz: HZ + 0.4, maxz: HZ + 1.4, bottom: -1, top: PLAT.top + 6 }];
  for (let i = 0; i <= Math.min(r.top | 0, MAXF - 1); i++) { const y = i * 12 + PLAT.top; for (const z of [20, -20]) out.push({ x: HX, y: y + 2.5, z, w: 5.6, h: 5, front: false, minx: HX - 0.5, maxx: HX + 0.5, minz: z - 2.8, maxz: z + 2.8, bottom: y, top: y + 5 }); }
  return out;
}
export function remoteDoors(r) {
  if (!r.ld || r.slot == null || r.slot === net.slot) return []; const xf = xfOf(r);
  return localDoors(r).map(d => { const [ax, az] = xf.apply(d.minx, d.minz), [bx, bz] = xf.apply(d.maxx, d.maxz); return { minx: Math.min(ax, bx), maxx: Math.max(ax, bx), minz: Math.min(az, bz), maxz: Math.max(az, bz), bottom: d.bottom, top: d.top }; });
}
export function makeExtras(xf) {
  const g = new THREE.Group(); g.position.set(xf.x, 0, xf.z); g.rotation.y = xf.r; E.scene.add(g);
  for (let i = 0; i < 4; i++) { const b = buildBin(0, i).group; b.position.set(-10.5 + i * 7, PLAT.top, -17.6); g.add(b); rb(g, 4.0, 0.16, 1.5, mat(0xff5a3a, { e: 0xff3a1a, ei: 0.6 }), -10.5 + i * 7, PLAT.top + 0.08, -14.7, 0.04); }
  const lab = labelSprite(['RAID', 'step on a strip to steal cash'], { w: 3.4, acc: '#ff8a5a' }); lab.position.set(0, PLAT.top + 4.5, -14.7); g.add(lab);
  const ld = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), laserDoorMat(), 220); ld.count = 0; ld.frustumCulled = false; g.add(ld);
  return { g, xf, key: `${xf.x.toFixed(1)}|${xf.z.toFixed(1)}|${xf.r.toFixed(2)}`, ld, lab };
}
// is `pos` (my coords) standing on one of this remote base's collect strips?
export function onRaidStrip(r, pos) { if (r.slot == null) return false; const [lx, lz] = xfOf(r).inv(pos.x, pos.z); return Math.abs(lx) < 12.5 && Math.abs(lz + 14.7) < 1.0 && Math.abs(pos.y - PLAT.top) < 1.2; }
export const collectPadOf = r => { const [x, z] = xfOf(r).apply(0, -14.7); return new THREE.Vector3(x, PLAT.top, z); };

export const NSERV = 8, MAXP = 10;
net.counts = new Array(NSERV).fill(0); net.server = -1;
export function pickServer() { const c = net.counts.map((n, i) => (i === net.server ? Math.max(0, n - 1) : n)); let best = -1; for (let i = 0; i < NSERV; i++) if (c[i] < MAXP && (best < 0 || c[i] > c[best])) best = i; return best < 0 ? 0 : best; }
/* each server is its own sub-room with up to 10 players (10 plots) */
export async function joinServer(n) {
  if (!net.lobby || n === net.server) return; const room = net.lobby;
  if (net.room) { try { net.room.leave && net.room.leave(); } catch (_) { } net.room = null; }
  for (const k of [...net.remotes.keys()]) removeRemote(k);
  net.server = n; net.online = 1; lastSent = ''; net.slot = 0; net.slotT = Date.now();
  try { room.presence({ sv: n }).catch(() => { }); } catch (_) { }
  const g = await room.join(`server-${n + 1}`); if (net.server !== n) { try { g.leave(); } catch (_) { } return; }
  net.room = g; net.status = 'online';
  g.onPeers(ch => { for (const p of ch.peers) if (p.sameTab) net.myPeer = p.peer; for (const p of ch.left) removeRemote(p.peer); for (const p of [...ch.joined, ...ch.updated]) if (!p.sameTab && p.kind === 'viewer') upsert(p); negotiate(); net.online = ch.peers.filter(p => p.kind === 'viewer').length; resolveNames(); }, () => { });
  net.onServer && net.onServer(n);
}
export async function connect(onEvent) {
  net.onEvent = onEvent;
  try {
    const artifact = window.claude && window.claude.use;
    if (!artifact && !ZANY) { net.status = 'solo'; return; }
    const [room, user] = artifact ? await Promise.all([window.claude.use('room'), window.claude.use('user').catch(() => null)]) : await Promise.all([zanyRoom(), zanyUser()]);
    net.user = user;
    try { const m = user ? await user.me() : null; net.myName = m && m.name ? m.name : ''; } catch (_) { }
    if (!room) { net.status = 'solo'; return; }
    net.lobby = room; net.on = true; net.status = 'connecting';
    try { const uid = user ? await user.id() : null; net.uid = uid; const m = user ? await user.me() : null; net.myName = m && m.name ? m.name : ''; } catch (_) { }
    /* lobby: everyone says which server they are on, so the server list can show player counts */
    room.onPeers(ch => { const c = new Array(NSERV).fill(0); for (const p of ch.peers) { if (p.kind !== 'viewer') continue; const v = p.presence && p.presence.sv; if (Number.isInteger(v) && v >= 0 && v < NSERV) c[v]++; } net.counts = c; net.lobbySeen = true; }, () => { });
    room.onConnection && room.onConnection(c => { net.status = c ? 'online' : 'connecting'; }, () => { net.status = 'solo'; net.on = false; });
    /* wait briefly for the lobby list, then quick-join the busiest server that still has room */
    const t0 = Date.now(); while (!net.lobbySeen && Date.now() - t0 < 2500) await new Promise(r => setTimeout(r, 100));
    await joinServer(pickServer());
  } catch (err) { console.warn('room unavailable', err); net.status = 'solo'; }
}
async function resolveNames() {
  if (!net.user) return; const ids = [...net.remotes.values()].map(r => r.by).filter(Boolean); if (!ids.length) return;
  try { const ps = await net.user.profiles(ids); for (const r of net.remotes.values()) if (r.by && ps[r.by]) { const n = ps[r.by].name || 'Builder'; if (r.tag.userData.name !== n) { r.tag.userData.name = n; r.tag.userData.k = null; } r.name = n; } } catch (_) { }
}
function upsert(p) {
  const pr = p.presence || {}; if (!Array.isArray(pr.p)) return;
  let r = net.remotes.get(p.peer);
  if (!r) {
    const rig = makeBuilder({ shirt: 0xc63a3a, overalls: 0x2a3a5a }); E.scene.add(rig.root);
    const tag = makeTag('Builder', '#ff8a7a'); tag.position.y = 3.3; rig.root.add(tag);
    r = { peer: p.peer, by: p.by, rig, tag, pos: new THREE.Vector3(...pr.p.slice(0, 3)), tgt: new THREE.Vector3(), yaw: pr.p[3] || 0, st: { speed: 0, grounded: true, swing: 0, hurt: 0 }, sw: pr.sw | 0, name: 'Builder', guest: p.guest };
    net.remotes.set(p.peer, r); r.chs = Array.isArray(pr.ch) ? pr.ch[0] | 0 : 0; // chat they said before we met stays unsaid
    // ignore anything they sent before we met
    seenHit.set(p.peer, Math.max(0, ...((pr.h || []).filter(h => Array.isArray(h) && h[0] === net.myPeer).map(h => h[1] | 0))));
    seenKill.set(p.peer, Array.isArray(pr.kb) ? pr.kb[1] | 0 : 0); seenSteal.set(p.peer, Array.isArray(pr.stl) ? pr.stl[1] | 0 : 0); seenGive.set(p.peer, Array.isArray(pr.gv) ? pr.gv[1] | 0 : 0);
    resolveNames();
  }
  r.peerObj = p; r.by = p.by; r.pr = pr; r.slot = Number.isInteger(pr.slot) && pr.slot >= 0 && pr.slot < PLOTS ? pr.slot : null; r.slotT = +pr.st || 0; r.ld = !!pr.ld; r.top = pr.top | 0; r.cl = !!pr.cl;
  const xf = r.slot == null ? null : xfOf(r), X = (x, z) => (xf ? xf.apply(x, z) : [x, z]);
  { const [x, z] = X(+pr.p[0] || 0, +pr.p[2] || 0); r.tgt.set(x, +pr.p[1] || 0, z); } r.tyaw = (+pr.p[3] || 0) + (xf ? xf.r : 0);
  // their tower, standing on their plot
  if (r.slot != null && r.slot !== net.slot && r.cl) {
    const xk = `${r.slot}|${net.slot}`; if (!r.tower || r.tower.xk !== xk) { if (r.tower) r.tower.dispose(); r.tower = new TowerBuilder(E.scene, { remote: true, xf }); r.tower.xk = xk; r.twKey = null; }
    const key = `${pr.tws}|${pr.era}`; if (key !== r.twKey) { r.twKey = key; r.tower.set(decodeTw(pr.tws), Math.max(0, Math.min(13, pr.era | 0)), false); }
    // their bank (raid it!) and their laser doors
    if (!r.extra || r.extra.xk !== xk) { if (r.extra) E.scene.remove(r.extra.g); r.extra = makeExtras(xf); r.extra.xk = xk; r.ldKey = null; }
    const lk = `${r.ld}|${r.top}|${xk}`; if (lk !== r.ldKey) { r.ldKey = lk; const m = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0)); let n = 0; if (r.ld) for (const d of localDoors(r)) { m.compose(new THREE.Vector3(d.x, d.y, d.z), d.front ? q1 : q2, new THREE.Vector3(d.w, d.h, 1)); r.extra.ld.setMatrixAt(n++, m); } r.extra.ld.count = n; r.extra.ld.instanceMatrix.needsUpdate = true; }
  } else { if (r.tower) { r.tower.dispose(); r.tower = null; } if (r.extra) { E.scene.remove(r.extra.g); r.extra = null; } }
  if (Array.isArray(pr.fx) && (pr.fx[3] | 0) !== (r.fxs | 0)) { if (r.fxs !== undefined && E.onBomb) { const [x, z] = X(+pr.fx[0] || 0, +pr.fx[2] || 0); E.onBomb(new THREE.Vector3(x, +pr.fx[1] || 0, z), 0, 0, true); } r.fxs = pr.fx[3] | 0; } else if (r.fxs === undefined) r.fxs = Array.isArray(pr.fx) ? pr.fx[3] | 0 : 0;
  r.F = Math.max(0, Math.min(99, pr.F | 0)); r.k = Math.max(0, pr.k | 0); r.hp = Math.max(0, +pr.hp || 0); r.mh = Math.max(1, +pr.mh || 100); r.dead = !!pr.dead; r.prot = !!pr.prot; r.spd = +pr.s || 0; r.gr = !!pr.g;
  if ((pr.sw | 0) !== r.sw) { r.sw = pr.sw | 0; r.st.swing = 1; const hw = item(typeof pr.w === 'string' ? pr.w : ''); r.st.swingType = hw && hw.kind === 'weapon' ? hw.s : 0; r.st.swingAlt = r.sw % 2 === 0; }
  r.wid = typeof pr.w === 'string' && item(pr.w) ? pr.w : ''; equipModel(r.rig, r.wid); r.ex = Math.max(0, Math.min(80, +pr.gb || 0)); r.bomb = r.ex > 0; r.jet = !!pr.jt; r.th = !!pr.th; r.gp = Array.isArray(pr.gp) ? (() => { const [x, z] = X(+pr.gp[0] || 0, +pr.gp[2] || 0); return [x, +pr.gp[1] || 0, z]; })() : null; setCosmetics(r.rig, Math.max(0, Math.min(9, pr.rb | 0))); if ((pr.o | 0) !== r.rig.outfit) setOutfit(r.rig, pr.o | 0);
  // hits addressed to me
  if (net.myPeer && Array.isArray(pr.h)) {
    let last = seenHit.get(p.peer) || 0;
    for (const h of pr.h) { if (!Array.isArray(h) || h[0] !== net.myPeer) continue; const seq = h[1] | 0; if (seq <= last) continue; last = seq; const hw = item(r.wid), cap = Math.max(hw && hw.kind === 'weapon' ? hw.dmg * 2.45 : 0, hw && hw.dmg ? hw.dmg : 0, r.ex, r.th ? 60 : 0); const dmg = Math.min(+h[2] || 0, cap); if (dmg > 0 && r.tgt.distanceTo(E.player.pos) < (r.bomb ? 30 : 9)) net.onEvent && net.onEvent('hurt', { from: p.peer, dmg, r, kb: Math.max(0, Math.min(14, +h[3] || 6)) }); }
    seenHit.set(p.peer, last);
  }
  // they're raiding my bank
  if (Array.isArray(pr.stl) && pr.stl[0] === net.myPeer) { const seq = pr.stl[1] | 0; if (seq > (seenSteal.get(p.peer) || 0)) { seenSteal.set(p.peer, seq); if (Math.abs(r.tgt.x) < 13 && Math.abs(r.tgt.z + 14.7) < 2 && r.tgt.y < 2) net.onEvent && net.onEvent('robbed', { r, seq }); } }
  // chat
  if (Array.isArray(pr.ch)) { const seq = pr.ch[0] | 0; if (seq > (r.chs | 0)) { r.chs = seq; net.onEvent && net.onEvent('chat', { r, text: String(pr.ch[1] || '').slice(0, 100) }); } }
  // they paid me what I stole
  if (Array.isArray(pr.gv) && pr.gv[0] === net.myPeer) { const seq = pr.gv[1] | 0; if (seq > (seenGive.get(p.peer) || 0)) { seenGive.set(p.peer, seq); net.onEvent && net.onEvent('loot', { r, amt: Math.max(0, +pr.gv[2] || 0) }); } }
  // they died — was it me?
  if (Array.isArray(pr.kb)) { const seq = pr.kb[1] | 0; if (seq > (seenKill.get(p.peer) || 0)) { seenKill.set(p.peer, seq); if (pr.kb[0] === net.myPeer) net.onEvent && net.onEvent('kill', { r }); else { const k = net.remotes.get(pr.kb[0]); net.onEvent && net.onEvent('feed', { a: k ? k.name : 'Someone', b: r.name }); } } }
}
function removeRemote(peer) { const r = net.remotes.get(peer); if (!r) return; if (r.tower) r.tower.dispose(); if (r.extra) E.scene.remove(r.extra.g); E.scene.remove(r.rig.root); if (r.rope) E.scene.remove(r.rope); if (r.rig.trail) E.scene.remove(r.rig.trail); r.rig.root.traverse(o => o.geometry && o.geometry.dispose && o.geometry.dispose()); net.remotes.delete(peer); }

// ---------- per frame ----------
let sendT = 0, lastSent = '';
export function netUpdate(dt) {
  for (const r of net.remotes.values()) {
    const far = r.tgt.distanceToSquared(r.pos) > 400; if (far) r.pos.copy(r.tgt); else { r.pos.x = damp(r.pos.x, r.tgt.x, 14, dt); r.pos.y = damp(r.pos.y, r.tgt.y, 14, dt); r.pos.z = damp(r.pos.z, r.tgt.z, 14, dt); }
    r.yaw += angDiff(r.yaw, r.tyaw) * (1 - Math.exp(-14 * dt));
    r.st.speed = r.spd; r.st.grounded = r.gr; if (r.st.swing > 0) r.st.swing = Math.max(0, r.st.swing - dt / 0.38); if (r.st.hurt > 0) r.st.hurt = Math.max(0, r.st.hurt - dt * 4);
    animate(r.rig, r.st, dt); r.rig.root.position.copy(r.pos); r.rig.root.rotation.y = r.yaw;
    r.rig.root.visible = !r.dead && r.pos.distanceToSquared(E.player.pos) < 220 * 220; if (r.tower) { const [lx, lz] = r.tower.xf ? r.tower.xf.inv(E.player.pos.x, E.player.pos.z) : [E.player.pos.x - r.tower.ox, E.player.pos.z]; r.tower.cull(E.player.pos.y, E.cam.position.y, Math.abs(lx) < 34 && Math.abs(lz) < 24); } if (r.dead) r.rig.root.visible = false;
    if (!r.bubble) { r.bubble = makeBubble(); r.rig.root.add(r.bubble); } r.bubble.visible = r.prot;
    drawTag(r.tag, Math.round(r.hp), Math.round(r.mh), `Lv ${r.F}${r.prot ? ' 🛡' : ''}`);
    const it = item(r.wid); updateTrail(r.rig, r.st.swing > 0.08 && it && it.kind === 'weapon', it ? RARITY[it.rarity][1] : '#fff', dt);
    if (r.gp && r.rig.root.visible) { if (!r.rope) { r.rope = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xd8c08a })); r.rope.frustumCulled = false; E.scene.add(r.rope); } const a = r.rope.geometry.attributes.position; a.setXYZ(0, r.pos.x, r.pos.y + 1.4, r.pos.z); a.setXYZ(1, r.gp[0], r.gp[1], r.gp[2]); a.needsUpdate = true; r.rope.visible = true; } else if (r.rope) r.rope.visible = false;
    if (r.jet && r.rig.root.visible && !r.gr && Math.random() < 0.5) E.fx.puff(r.pos.x, r.pos.y + 0.6, r.pos.z, 0xffb050, 0.5);
  }
  if (!net.on) return;
  sendT -= dt; if (sendT > 0) return; sendT = 0.1;
  const p = E.player, st = me.st || stats(0);
  const msg = { v: 1, uid: net.uid || null, p: [+p.pos.x.toFixed(2), +p.pos.y.toFixed(2), +p.pos.z.toFixed(2), +p.yaw.toFixed(2)], s: +p.st.speed.toFixed(1), g: p.grounded ? 1 : 0, sw: me.swings, hp: Math.round(me.hp), mh: me.mh, F: st.F, w: heldId(), gb: !E.S ? 0 : E.S.gear.includes('g-rocket') ? 80 : E.S.gear.includes('g-bomb') ? 60 : 0, jt: E.player.jetting ? 1 : 0, gp: E.player.pull ? [+E.player.pull.x.toFixed(1), +E.player.pull.y.toFixed(1), +E.player.pull.z.toFixed(1)] : null, rb: E.S ? Math.min(9, E.S.rebirths) : 0, dead: me.dead ? 1 : 0, prot: me.prot > 0 ? 1 : 0, h: me.hits.slice(-6), kb: me.killedBy, fx: me.fx || null, k: me.kills, era: E.S ? E.S.era : 0, o: E.S ? E.S.settings.outfit | 0 : 0, slot: net.slot, st: net.slotT, cl: E.S && E.S.claimed ? 1 : 0, ld: E.S && E.S.lasers ? 1 : 0, top: E.tb ? E.tb.topFloor() : 0, tws: E.S ? encodeTw(E.S.tw, E.S.era) : '', stl: me.steal || null, th: E.S && E.S.gear.includes('g-thorn') ? 1 : 0, gv: me.given || null };
  if (me.chat) msg.ch = me.chat;
  const key = JSON.stringify(msg); if (key === lastSent) return; lastSent = key;
  if (net.room) net.room.presence(msg).catch(() => { });
}
export function sendHit(r, dmg, kb = 6) { me.hitSeq++; me.hits.push([r.peer, me.hitSeq, dmg, kb]); if (me.hits.length > 8) me.hits.shift(); sendT = 0; }
export function targets() { const out = []; for (const r of net.remotes.values()) if (!r.dead && !r.prot && r.rig.root.visible) out.push({ kind: 'player', pos: r.pos, r }); return out; }
