// ERA TYCOON — blocky hotbar (keys 1–9), backpack with drag & drop, and what each held item does.
import { THREE, mat, sph, MT } from './gfx.js';
import { item, iconURL, equipModel, RARITY, GEAR, BOMB_DMG, ROCKET_DMG } from './items.js';
import { phys } from './player.js';
import { me } from './combat.js';
import { E } from './ctx.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const SLOTS = 9;
export const inv = { cd: {}, fuel: 1, pull: null, bombs: [], rockets: [], bolts: [], rope: null, hook: null };

// ---------- state ----------
export function normalize(S) {
  S.weapons = Array.isArray(S.weapons) ? S.weapons.filter(w => typeof w === 'string' && item(w)) : []; // tycoon: you start empty-handed and buy the Stick
  S.gear = Array.isArray(S.gear) ? S.gear.filter(g => GEAR[g]) : [];
  const owned = new Set([...S.weapons, ...S.gear]);
  if (!Array.isArray(S.hotbar)) S.hotbar = S.eq && owned.has(S.eq) ? [S.eq] : [];
  S.hotbar = S.hotbar.slice(0, SLOTS).map(id => (id && owned.has(id) ? id : null));
  const seen = new Set(); S.hotbar = S.hotbar.map(id => { if (!id || seen.has(id)) return null; seen.add(id); return id; });
  while (S.hotbar.length && S.hotbar[S.hotbar.length - 1] == null) S.hotbar.pop();
  if (typeof S.sel !== 'number' || S.sel >= S.hotbar.length || !S.hotbar[S.sel]) S.sel = S.hotbar.findIndex(Boolean);
}
export const owned = () => [...E.S.weapons, ...E.S.gear];
export function addToHotbar(id) {
  const H = E.S.hotbar; let i = H.indexOf(id); if (i >= 0) return i;
  i = H.findIndex(x => !x); if (i < 0) { if (H.length >= SLOTS) return -1; H.push(id); return H.length - 1; }
  H[i] = id; return i;
}
export function heldId() { const S = E.S; return S && S.sel >= 0 ? S.hotbar[S.sel] || '' : ''; }
export function held() { return item(heldId()); }
export function select(i, toggle = true) {
  const S = E.S; if (i >= 0 && !S.hotbar[i]) return;
  S.sel = toggle && S.sel === i ? -1 : i; applyHeld(); E.audio && E.audio.click(); dirty = true;
}
export function applyHeld() {
  const it = held(); me.held = it; me.w = it && it.kind === 'weapon' ? it : null;
  equipModel(E.player.rig, it ? it.id : '');
  E.player.mod = { spd: it && it.id === 'g-speed' ? 1.45 : 1, grav: it && it.id === 'g-grav' ? 0.42 : 1, jump: it && it.id === 'g-grav' ? 1.35 : 1, jet: !!(it && it.id === 'g-jet'), glide: !!(it && it.id === 'g-glide') };
  if (inv.pull && !(it && it.id === 'g-hook')) endPull();
  const c = $('cross'); if (c) c.classList.toggle('on', !!it && (['g-hook', 'g-bomb', 'g-rocket'].includes(it.id)));
}
export function move(from, to) { // swap two hotbar slots
  const H = E.S.hotbar; while (H.length <= Math.max(from, to)) H.push(null);
  const hid = heldId(); [H[from], H[to]] = [H[to], H[from]]; E.S.sel = hid ? H.indexOf(hid) : -1;
  while (H.length && H[H.length - 1] == null) H.pop(); applyHeld(); dirty = true;
}
export function put(id, slot) { // place an owned item into a slot (moving it if it's already elsewhere)
  const H = E.S.hotbar, hid = heldId(); while (H.length <= slot) H.push(null);
  const at = H.indexOf(id); if (at >= 0) { H[at] = H[slot]; } H[slot] = id;
  E.S.sel = hid ? H.indexOf(hid) : -1; while (H.length && H[H.length - 1] == null) H.pop(); applyHeld(); dirty = true;
}
export function remove(slot) { const H = E.S.hotbar, hid = heldId(); H[slot] = null; E.S.sel = hid ? H.indexOf(hid) : -1; while (H.length && H[H.length - 1] == null) H.pop(); applyHeld(); dirty = true; }

// ---------- hotbar HUD ----------
let dirty = true, lastKey = '', dragFrom = -1;
export const markDirty = () => { dirty = true; };
function slotHTML(id, i, sel) {
  const it = item(id); if (!it) return `<div class="slot empty" data-slot="${i}"><span class="n">${i + 1}</span></div>`;
  const col = RARITY[it.rarity][1];
  return `<div class="slot ${sel ? 'sel' : ''}" data-slot="${i}" draggable="true" style="--r:${col}" title="${esc(it.name)}"><span class="n">${i + 1}</span><img src="${iconURL(id)}" alt="" draggable="false"><b>${esc(it.name)}</b><i class="cd"></i></div>`;
}
export function renderHotbar() {
  const el = $('hotbar'); if (!el || !E.S) return; const S = E.S;
  const key = S.hotbar.join(',') + '|' + S.sel; if (!dirty && key === lastKey) { updateCooldowns(); return; }
  dirty = false; lastKey = key;
  let h = ''; for (let i = 0; i < Math.max(S.hotbar.length, 1); i++) h += slotHTML(S.hotbar[i], i, i === S.sel);
  h += `<button class="slot pack" data-pack="1" title="Backpack (I)"><span class="n">I</span><span class="bag">🎒</span><b>Backpack</b></button>`;
  el.innerHTML = h; updateCooldowns();
}
function updateCooldowns() {
  const el = $('hotbar'); if (!el) return;
  for (const s of el.querySelectorAll('.slot[data-slot]')) {
    const id = E.S.hotbar[+s.dataset.slot], it = item(id), cd = s.querySelector('.cd'); if (!it || !cd) continue;
    let f = 0; if (it.cd && inv.cd[id] > 0) f = inv.cd[id] / it.cd; if (id === 'g-jet') f = 1 - inv.fuel;
    if (it.kind === 'weapon' && me.w && me.w.id === id && me.cd > 0) f = Math.min(1, me.cd / 1.0);
    cd.style.height = (Math.max(0, Math.min(1, f)) * 100).toFixed(0) + '%';
  }
}
export function initHotbar() {
  const el = $('hotbar');
  el.addEventListener('click', e => { const s = e.target.closest('.slot'); if (!s) return; if (s.dataset.pack) { E.ui.open('pack'); return; } select(+s.dataset.slot); });
  el.addEventListener('dragstart', e => { const s = e.target.closest('.slot[data-slot]'); if (!s) return; dragFrom = +s.dataset.slot; e.dataTransfer.setData('text/plain', 'slot:' + dragFrom); e.dataTransfer.effectAllowed = 'move'; s.classList.add('drag'); });
  el.addEventListener('dragend', () => { dragFrom = -1; el.querySelectorAll('.drag,.over').forEach(x => x.classList.remove('drag', 'over')); });
  el.addEventListener('dragover', e => { const s = e.target.closest('.slot[data-slot]'); if (!s) return; e.preventDefault(); el.querySelectorAll('.over').forEach(x => x.classList.remove('over')); s.classList.add('over'); });
  el.addEventListener('drop', e => { const s = e.target.closest('.slot[data-slot]'); if (!s) return; e.preventDefault(); dropOn(e.dataTransfer.getData('text/plain'), +s.dataset.slot); });
}
function dropOn(data, slot) {
  if (!data) return;
  if (data.startsWith('slot:')) { const from = +data.slice(5); if (from !== slot) move(from, slot); }
  else if (data.startsWith('item:')) put(data.slice(5), slot);
  E.audio.click(); renderHotbar(); if (E.panel === 'pack') E.ui.render();
}
// ---------- backpack panel ----------
export function packHTML(head) {
  const S = E.S, inBar = new Set(S.hotbar.filter(Boolean));
  const slots = Array.from({ length: SLOTS }, (_, i) => slotHTML(S.hotbar[i], i, i === S.sel)).join('');
  const card = id => { const it = item(id), col = RARITY[it.rarity][1]; return `<div class="icard ${inBar.has(id) ? 'inbar' : ''}" draggable="true" data-item="${esc(id)}" style="--r:${col}"><img src="${iconURL(id)}" alt="" draggable="false"><div><b>${esc(it.name)}</b><span style="color:${col}">${RARITY[it.rarity][0]}${it.kind === 'weapon' ? ` · ${it.dmg} dmg · ${esc(it.fam)}` : ' · Gear'}</span><p>${esc(it.kind === 'weapon' ? it.move : it.desc)}</p></div>${inBar.has(id) ? `<em>slot ${S.hotbar.indexOf(id) + 1}</em>` : ''}</div>`; };
  const ws = [...S.weapons].sort((a, b) => item(b).dmg - item(a).dmg);
  return `<div class="panel" style="width:min(860px,100%)">${head}<div class="body">
    <h3>Hotbar — drag to reorder, drop items here · keys 1–9</h3><div class="pbar" id="pbar">${slots}</div>
    <p style="color:var(--soft);font-weight:700;font-size:13px;margin:6px 0 0">Click an item to put it in the first free slot · click a slot to take it out · drag a slot out to the list to remove it.</p>
    <div id="packlist"><h3>Gear (${S.gear.length})</h3><div class="igrid">${S.gear.length ? S.gear.map(card).join('') : '<p style="color:var(--soft)">Get gear from the ability pad next to the weapons on each floor.</p>'}</div>
    <h3>Weapons (${ws.length})</h3><div class="igrid">${ws.map(card).join('')}</div></div>
  </div></div>`;
}
export function bindPack(root) {
  const bar = root.querySelector('#pbar'), list = root.querySelector('#packlist'); if (!bar) return;
  const host = root.querySelector('.panel') || root;
  host.addEventListener('dragstart', e => { const c = e.target.closest('[data-item]'), s = e.target.closest('.slot[data-slot]'); if (c) e.dataTransfer.setData('text/plain', 'item:' + c.dataset.item); else if (s && E.S.hotbar[+s.dataset.slot]) e.dataTransfer.setData('text/plain', 'slot:' + s.dataset.slot); else return; e.dataTransfer.effectAllowed = 'move'; });
  bar.addEventListener('dragover', e => { const s = e.target.closest('.slot[data-slot]'); if (s) { e.preventDefault(); bar.querySelectorAll('.over').forEach(x => x.classList.remove('over')); s.classList.add('over'); } });
  bar.addEventListener('drop', e => { const s = e.target.closest('.slot[data-slot]'); if (!s) return; e.preventDefault(); dropOn(e.dataTransfer.getData('text/plain'), +s.dataset.slot); });
  list.addEventListener('dragover', e => e.preventDefault());
  list.addEventListener('drop', e => { e.preventDefault(); const d = e.dataTransfer.getData('text/plain'); if (d.startsWith('slot:')) { remove(+d.slice(5)); E.audio.click(); renderHotbar(); E.ui.render(); } });
  bar.addEventListener('click', e => { const s = e.target.closest('.slot[data-slot]'); if (!s || !E.S.hotbar[+s.dataset.slot]) return; remove(+s.dataset.slot); E.audio.click(); renderHotbar(); E.ui.render(); });
  list.addEventListener('click', e => { const c = e.target.closest('[data-item]'); if (!c) return; const id = c.dataset.item, i = E.S.hotbar.indexOf(id); if (i >= 0) remove(i); else if (addToHotbar(id) < 0) E.ui.toast('Hotbar is full — drag an item onto a slot to swap', 'bad'); dirty = true; E.audio.click(); renderHotbar(); E.ui.render(); });
}

// ---------- using gear ----------
const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _p = new THREE.Vector3();
// march along the camera's aim until we hit a box or the ground
export function aimHit(range) {
  const ray = E.aimRay(); _o.copy(ray.origin); _d.copy(ray.direction);
  const start = Math.max(0.6, E.camRig.cur * 0.9);
  for (let d = start; d < range + E.camRig.cur; d += 0.35) {
    _p.copy(_o).addScaledVector(_d, d); if (_p.y < phys.terrain(_p.x, _p.z)) return _p.clone();
    const fy = phys.fy; phys.fy = _p.y; const bs = phys.query(_p.x, _p.z, 0.05); phys.fy = fy;
    for (const b of bs) if (!b.ghost && _p.x >= b.minx && _p.x <= b.maxx && _p.z >= b.minz && _p.z <= b.maxz && _p.y >= b.bottom && _p.y <= b.top) return _p.clone();
  }
  return null;
}
function ensureRope() {
  if (inv.rope) return;
  inv.rope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 6, 1, true), mat(0xd8c08a, { r: 0.9 })); inv.rope.visible = false; E.scene.add(inv.rope);
  inv.hook = sph(E.scene, 0.18, mat(0xffd34a, { r: 0.3, m: 1 }), 0, 0, 0, 8); inv.hook.visible = false;
}
function endPull() { inv.pull = null; E.player.pull = null; if (inv.rope) { inv.rope.visible = false; inv.hook.visible = false; } if (E.player.rig.claw) E.player.rig.claw.visible = true; }
const _hand = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion();
// the Rock is thrown: it flies in an arc where you aim and hits whoever it lands on
let rockGeo = null;
export function throwRock(it) {
  if (inv.cd.rock > 0) return false;
  const p = E.player, hit = aimHit(70), from = new THREE.Vector3(); p.rig.armR.el.getWorldPosition(from); from.y += 0.3;
  const dir = (hit ? hit.clone().sub(from) : E.aimRay().direction.clone()); dir.y += Math.min(6, dir.length() * 0.12); dir.normalize();
  rockGeo = rockGeo || new THREE.DodecahedronGeometry(0.28, 1);
  const m = new THREE.Mesh(rockGeo, mat(0xe8e6e0, { r: 0.85, flat: true })); m.castShadow = true; m.position.copy(from); E.scene.add(m);
  inv.bolts.push({ m, v: dir.multiplyScalar(36), t: 2.2, dmg: Math.round(it.dmg * 1.4), g: 16, spin: true, rock: true });
  inv.cd.rock = 0.55; p.st.swing = 1; p.st.swingType = 2; p.faceYaw = Math.atan2(dir.x, dir.z); E.audio.swing(1); return true;
}
// guns shoot fast straight tracers; the Chain Grip fires a hook that drags whoever it hits to you
export function shootGun(it) {
  if (inv.cd.gun > 0) return false;
  const p = E.player, hit = aimHit(120), from = new THREE.Vector3(); p.rig.armR.el.getWorldPosition(from); from.y += 0.2;
  const dir = (hit ? hit.clone().sub(from) : E.aimRay().direction.clone()).normalize(), col = it.f >= 5 ? 0xff3aa0 : it.f === 4 ? 0xffd34a : it.f === 6 ? 0x40e0ff : 0xfff0a0;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 5), mat(col, { e: col, ei: 3 })); m.position.copy(from); m.quaternion.setFromUnitVectors(_up, dir); E.scene.add(m);
  inv.bolts.push({ m, v: dir.multiplyScalar(120), t: 1.0, dmg: it.dmg, g: 0.01 }); inv.cd.gun = 0.35; p.faceYaw = Math.atan2(dir.x, dir.z); p.st.swing = 0.3; p.st.swingType = 3; E.audio.swing(3); return true;
}
export function chainGrip(it) {
  if (inv.cd.chain > 0) return false;
  const p = E.player, hit = aimHit(40), from = new THREE.Vector3(); p.rig.armR.el.getWorldPosition(from);
  const dir = (hit ? hit.clone().sub(from) : E.aimRay().direction.clone()).normalize();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.4, 6), MT.iron); m.position.copy(from); m.quaternion.setFromUnitVectors(_up, dir); E.scene.add(m);
  inv.bolts.push({ m, v: dir.multiplyScalar(70), t: 0.55, dmg: Math.round(it.dmg * 0.8), g: 0.01, pull: true }); inv.cd.chain = 1.2; p.faceYaw = Math.atan2(dir.x, dir.z); p.st.swing = 1; p.st.swingType = 3; E.audio.swing(2); return true;
}
export function useGear(it) {
  const id = it.id; if (inv.cd[id] > 0) return false;
  if (id === 'g-med') { if (me.hp >= me.mh) { E.ui.toast('Already at full health'); return false; } me.hp = Math.min(me.mh, me.hp + me.mh * 0.4); inv.cd[id] = it.cd; E.audio.relic(); const p = E.player.pos; E.fx.burst(p.x, p.y + 1.2, p.z, 0x4ee38a, 16); return true; }
  if (id === 'g-hook') {
    const hit = aimHit(it.range); inv.cd[id] = it.cd;
    if (!hit) { E.audio.error(); E.ui.toast('Nothing to hook onto there', 'bad'); return false; }
    ensureRope(); inv.pull = { target: hit, t: 0, fly: 0 }; E.audio.swing(2); if (E.player.rig.claw) E.player.rig.claw.visible = false; return true;
  }
  if (id === 'g-bomb') {
    const p = E.player, f = E.aimRay().direction.clone(); f.y = Math.max(f.y, -0.2); f.normalize();
    const m = sph(E.scene, 0.26, mat(0x1a1a22, { r: 0.4, m: 0.3 }), p.pos.x + f.x, p.pos.y + 1.8, p.pos.z + f.z, 12);
    const spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: E.glowTex, color: 0xffa030, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); spark.scale.set(0.7, 0.7, 1); spark.position.y = 0.32; m.add(spark);
    inv.bombs.push({ m, spark, v: f.multiplyScalar(15).add(new THREE.Vector3(0, 5, 0)), t: 1.6 }); inv.cd[id] = it.cd; p.st.swing = 1; p.st.swingType = 0; p.faceYaw = Math.atan2(f.x, f.z); E.audio.swing(0); return true;
  }
  if (id === 'g-xbow') {
    const p = E.player, hit = aimHit(90), from = new THREE.Vector3(); p.rig.armR.el.getWorldPosition(from); from.y += 0.15;
    const dir = (hit ? hit.clone().sub(from) : E.aimRay().direction.clone()).normalize();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 5), mat(0x8a6a3a, { r: 0.7 })); m.position.copy(from); m.quaternion.setFromUnitVectors(_up, dir); E.scene.add(m);
    inv.bolts.push({ m, v: dir.multiplyScalar(62), t: 1.6, dmg: it.dmg }); inv.cd[id] = it.cd; p.st.swing = 0.4; p.st.swingType = 3; p.faceYaw = Math.atan2(dir.x, dir.z); E.audio.swing(1); return true;
  }
  if (id === 'g-blink') {
    const p = E.player.pos, yaw = E.aimYaw(), fx = Math.sin(yaw), fz = Math.cos(yaw); E.fx.burst(p.x, p.y + 1, p.z, 0xc07aff, 18);
    let d = 0; for (let k = 1; k <= 14; k++) { const x = p.x + fx * k, z = p.z + fz * k; if (E.blocked && E.blocked(x, p.y, z)) break; d = k; }
    p.x += fx * d; p.z += fz * d; E.fx.burst(p.x, p.y + 1, p.z, 0xc07aff, 18); inv.cd[id] = it.cd; E.audio.blink(); return true;
  }
  if (id === 'g-field') { me.prot = Math.max(me.prot, 4); inv.cd[id] = it.cd; E.audio.blink(); return true; }
  if (id === 'g-rocket') {
    const p = E.player, d = E.aimRay().direction.clone();
    const hit = aimHit(80), from = new THREE.Vector3(); p.rig.armR.el.getWorldPosition(from); from.y += 0.2;
    const dir = (hit ? hit.clone().sub(from) : d.clone()).normalize();
    const m = new THREE.Group(); m.position.copy(from); E.scene.add(m); const body = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.6, 8), mat(0x3f5a3a, { r: 0.5 })); body.rotation.x = Math.PI / 2; m.add(body);
    const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: E.glowTex, color: 0xffa040, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); fl.scale.set(1.2, 1.2, 1); fl.position.z = -0.4; m.add(fl);
    m.lookAt(from.clone().add(dir)); inv.rockets.push({ m, v: dir.multiplyScalar(42), t: 2.5 }); inv.cd[id] = it.cd; p.st.swing = 0.6; p.st.swingType = 3; p.faceYaw = Math.atan2(d.x, d.z); E.audio.dash(); return true;
  }
  return false;
}
function pointSolid(q) { if (q.y < phys.terrain(q.x, q.z)) return true; const fy = phys.fy; phys.fy = q.y; const bs = phys.query(q.x, q.z, 0.05); phys.fy = fy; for (const b of bs) if (!b.ghost && q.x >= b.minx && q.x <= b.maxx && q.z >= b.minz && q.z <= b.maxz && q.y >= b.bottom && q.y <= b.top) return true; return false; }
// per frame
export function updateInventory(dt, t) {
  for (const k in inv.cd) if (inv.cd[k] > 0) inv.cd[k] -= dt;
  const p = E.player;
  // jetpack fuel
  if (p.mod && p.mod.jet) { if (p.jetting) inv.fuel = Math.max(0, inv.fuel - dt / 3.2); else if (p.grounded) inv.fuel = Math.min(1, inv.fuel + dt / 1.6); p.fuel = inv.fuel; if (p.jetting && Math.random() < 0.7) { const w = new THREE.Vector3(); p.rig.weapon && p.rig.weapon.getWorldPosition(w); E.fx.puff(w.x, w.y - 0.3, w.z, 0xffb050, 0.5); } }
  // grapple
  if (inv.pull) {
    const P = inv.pull; P.t += dt; P.fly = Math.min(1, P.fly + dt * 6);
    p.rig.armR.el.getWorldPosition(_hand);
    const tip = _p.copy(_hand).lerp(P.target, P.fly); ensureRope();
    const d = tip.clone().sub(_hand), L = d.length(); inv.rope.visible = L > 0.05; inv.rope.position.copy(_hand).addScaledVector(d, 0.5); inv.rope.scale.set(1, L, 1); inv.rope.quaternion.copy(_q.setFromUnitVectors(_up, d.normalize()));
    inv.hook.visible = true; inv.hook.position.copy(tip);
    if (P.fly >= 1) p.pull = P.target;
    const dist = p.pos.distanceTo(P.target); if (P.t > 6 || (p.pull && dist < 1.8) || me.dead) { if (p.pull) p.vy = Math.max(p.vy, 6); endPull(); }
  }
  // crossbow bolts
  for (let i = inv.bolts.length - 1; i >= 0; i--) {
    const b = inv.bolts[i]; b.t -= dt; b.v.y -= (b.g || 6) * dt; let done = b.t <= 0; const st = Math.ceil(b.v.length() * dt / 0.4);
    for (let k = 0; k < st && !done; k++) {
      b.m.position.addScaledVector(b.v, dt / st); if (pointSolid(b.m.position)) { done = true; break; }
      const tg = E.boltTargets ? E.boltTargets() : []; for (const t of tg) { const c = t.pos; const dx = b.m.position.x - c.x, dy = b.m.position.y - (c.y + 1.2), dz = b.m.position.z - c.z; if (dx * dx + dz * dz < 0.55 && Math.abs(dy) < 1.2) { E.onBolt && E.onBolt(t, b.dmg); if (b.pull && E.onPull) E.onPull(t); done = true; break; } }
    }
    if (b.spin) { b.m.rotation.x += dt * 12; b.m.rotation.z += dt * 7; } else b.m.quaternion.setFromUnitVectors(_up, _d.copy(b.v).normalize());
    if (done) { E.scene.remove(b.m); if (b.rock) { E.fx.burst(b.m.position.x, b.m.position.y, b.m.position.z, 0xd8d4c8, 6); } else b.m.geometry.dispose(); inv.bolts.splice(i, 1); }
  }
  // rockets
  for (let i = inv.rockets.length - 1; i >= 0; i--) {
    const r = inv.rockets[i]; r.t -= dt; let boom = r.t <= 0; const st = Math.ceil(r.v.length() * dt / 0.5);
    for (let k = 0; k < st && !boom; k++) { r.m.position.addScaledVector(r.v, dt / st); if (pointSolid(r.m.position)) boom = true; }
    if (!boom && Math.random() < 0.8) E.fx.puff(r.m.position.x, r.m.position.y, r.m.position.z, 0xcfc8c0, 0.6);
    if (boom) { const at = r.m.position.clone(); E.scene.remove(r.m); inv.rockets.splice(i, 1); E.onBomb && E.onBomb(at, ROCKET_DMG, 5); const pd = E.player.pos.distanceTo(at); if (pd < 4.5) { E.player.vy = Math.max(E.player.vy, 15 * (1 - pd / 6)); E.player.grounded = false; const k = E.player.pos.clone().sub(at).setY(0); if (k.lengthSq() > 0.01) E.player.knock = k.normalize().multiplyScalar(8); } }
  }
  // bombs
  for (let i = inv.bombs.length - 1; i >= 0; i--) {
    const b = inv.bombs[i]; b.t -= dt; b.v.y -= 22 * dt; const m = b.m;
    m.position.addScaledVector(b.v, dt); m.rotation.x += dt * 6;
    const fy = phys.fy; phys.fy = m.position.y; const g = phys.ground(m.position.x, m.position.z, m.position.y + 0.3); phys.fy = fy;
    if (m.position.y - 0.26 < g.y) { m.position.y = g.y + 0.26; b.v.y = Math.abs(b.v.y) * 0.35; b.v.x *= 0.6; b.v.z *= 0.6; }
    b.spark.material.opacity = 0.6 + Math.sin(t * 40) * 0.4; m.scale.setScalar(b.t < 0.5 ? 1 + Math.sin(t * 50) * 0.12 : 1);
    if (b.t <= 0) { const at = m.position.clone(); E.scene.remove(m); m.geometry.dispose(); inv.bombs.splice(i, 1); E.onBomb && E.onBomb(at, BOMB_DMG, 6); }
  }
}
