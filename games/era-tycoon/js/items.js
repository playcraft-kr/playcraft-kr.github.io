// ERA TYCOON — every item you can hold: weapons from the tower racks + gear from the Gear Shop.
// Models, rarity colours, hotbar icons (rendered once with the game's own renderer) and the Gear Shop on the ground.
import { THREE, mat, MT, box, cyl, sph, cone, tor, rb, labelSprite, drawLabel, TEX, optimize } from './gfx.js';
import { buildPad } from './machines.js';
import { parseW, buildWeaponModel, RARITY } from './weapons.js';
import { E } from './ctx.js';

export { RARITY };
export const GEAR = {
  'g-med': { name: 'Medkit', price: 400, rarity: 0, desc: 'Click to heal 40% of your health.', cd: 12, use: 'click' },
  'g-xbow': { name: 'Crossbow', price: 1200, rarity: 2, desc: 'Click to shoot bolts where you aim — hit from far away.', cd: 0.85, use: 'click', dmg: 22 },
  'g-thorn': { name: 'Thorn Armor', price: 8000, rarity: 3, desc: 'Worn while you own it: +25 max health and attackers take 25% of their hit back.', use: 'passive' },
  'g-speed': { name: 'Speed Coil', price: 900, rarity: 1, desc: 'Hold it to run 45% faster.', use: 'hold' },
  'g-grav': { name: 'Gravity Coil', price: 1600, rarity: 2, desc: 'Hold it to jump way higher and fall slowly.', use: 'hold' },
  'g-hook': { name: 'Grappling Hook', price: 2500, rarity: 3, desc: 'Aim and click: the hook grabs what you aim at and zips you there.', cd: 0.8, use: 'click', range: 260 },
  'g-bomb': { name: 'Bomb', price: 6000, rarity: 3, desc: 'Click to throw. Explodes after 1.6s — big damage around it.', cd: 4, use: 'click', dmg: 60 },
  'g-glide': { name: 'Glider', price: 12000, rarity: 2, desc: 'Hold it, then hold Space while falling to glide far.', use: 'hold' },
  'g-blink': { name: 'Teleport', price: 10000, rarity: 3, desc: 'Click: teleport 14 studs where you are facing.', cd: 6, use: 'click' },
  'g-field': { name: 'Force Field', price: 20000, rarity: 3, desc: 'Click: nothing can hurt you for 4 seconds.', cd: 20, use: 'click' },
  'g-jet': { name: 'Jetpack', price: 40000, rarity: 4, desc: 'Hold it, then hold Space in the air to fly.', use: 'hold' },
  'g-rocket': { name: 'Rocket Launcher', price: 250000, rarity: 4, desc: 'Aim and click: the rocket explodes where it hits. Rocket-jump!', cd: 2.2, use: 'click', dmg: 80 },
};
export const GEAR_IDS = Object.keys(GEAR);
export const BOMB_DMG = 60, ROCKET_DMG = 80, XBOW_DMG = 22;
export function item(id) {
  if (!id) return null;
  if (GEAR[id]) return { id, kind: 'gear', ...GEAR[id] };
  return parseW(id);
}

// ---------- gear models (built pointing up from the grip, like weapons) ----------
function buildGearModel(id) {
  const g = new THREE.Group(); let len = 0.6;
  if (id === 'g-med') { rb(g, 0.5, 0.36, 0.22, MT.white, 0, 0.15, 0, 0.05); box(g, 0.22, 0.07, 0.24, MT.paintRed, 0, 0.15, 0); box(g, 0.07, 0.22, 0.24, MT.paintRed, 0, 0.15, 0); box(g, 0.2, 0.06, 0.06, MT.dark, 0, 0.36, 0); }
  else if (id === 'g-speed' || id === 'g-grav') {
    const c = id === 'g-speed' ? 0xff4a3a : 0x9a5aff, m = mat(c, { e: c, ei: 0.9, r: 0.3, m: 0.4 });
    cyl(g, 0.05, 0.05, 0.3, MT.graphite, 0, 0, 0, 8); for (let i = 0; i < 6; i++) tor(g, 0.13, 0.03, m, 0, 0.2 + i * 0.09, 0).rotation.x = Math.PI / 2; cyl(g, 0.06, 0.06, 0.65, MT.chrome, 0, 0.42, 0, 8); sph(g, 0.08, m, 0, 0.8, 0, 10); len = 0.85;
  } else if (id === 'g-hook') {
    rb(g, 0.16, 0.34, 0.14, MT.graphite, 0, 0.0, 0, 0.04); rb(g, 0.2, 0.5, 0.2, MT.paintRed, 0, 0.36, 0.02, 0.06); cyl(g, 0.06, 0.06, 0.3, MT.chrome, 0, 0.72, 0.02, 10); tor(g, 0.1, 0.025, MT.rope, 0, 0.36, -0.12).rotation.y = Math.PI / 2;
    const claw = new THREE.Group(); claw.position.set(0, 0.92, 0.02); g.add(claw); cone(claw, 0.06, 0.14, MT.gold, 0, 0, 0, 6); for (let i = 0; i < 3; i++) { const a = i / 3 * 6.28, c = cone(claw, 0.025, 0.16, MT.gold, Math.cos(a) * 0.07, -0.05, Math.sin(a) * 0.07, 5); c.rotation.set(Math.sin(a) * -2.4, 0, Math.cos(a) * 2.4); }
    claw.name = 'claw'; len = 0.95;
  } else if (id === 'g-bomb') { sph(g, 0.24, mat(0x1a1a22, { r: 0.4, m: 0.3 }), 0, 0.2, 0, 14); cyl(g, 0.07, 0.07, 0.08, MT.brass, 0, 0.45, 0, 8); const f = cyl(g, 0.015, 0.015, 0.16, MT.rope, 0.03, 0.55, 0, 5); f.rotation.z = -0.4; sph(g, 0.05, mat(0xffc040, { e: 0xffa020, ei: 3 }), 0.07, 0.63, 0, 6); len = 0.6; }
  else if (id === 'g-glide') { const w = mat(0x4aa8ff, { r: 0.6, ds: true }); cyl(g, 0.03, 0.03, 0.5, MT.graphite, 0, 0.2, 0, 6); for (const s of [-1, 1]) { const b = box(g, 0.7, 0.03, 0.34, w, s * 0.36, 0.5, 0); b.rotation.z = s * 0.25; } box(g, 0.06, 0.06, 1.0, MT.graphite, 0, 0.47, 0); len = 0.6; }
  else if (id === 'g-blink') { cyl(g, 0.05, 0.06, 0.5, MT.graphite, 0, 0.15, 0, 8); sph(g, 0.17, mat(0xc07aff, { e: 0x9a4aff, ei: 2.4 }), 0, 0.5, 0, 12); tor(g, 0.22, 0.025, MT.chrome, 0, 0.5, 0); }
  else if (id === 'g-field') { cyl(g, 0.06, 0.06, 0.4, MT.graphite, 0, 0.1, 0, 8); const o = sph(g, 0.2, mat(0x7ad8ff, { e: 0x40c8ff, ei: 2, t: true, op: 0.7 }), 0, 0.48, 0, 14); tor(g, 0.26, 0.025, MT.chrome, 0, 0.48, 0).rotation.x = Math.PI / 2; len = 0.7; }
  else if (id === 'g-rocket') { cyl(g, 0.12, 0.12, 1.2, mat(0x3f5a3a, { r: 0.6, m: 0.3 }), 0, 0.5, 0, 12); cyl(g, 0.14, 0.12, 0.12, MT.graphite, 0, 1.12, 0, 12); cone(g, 0.09, 0.2, MT.paintRed, 0, 1.22, 0, 10); box(g, 0.08, 0.26, 0.12, MT.graphite, 0, 0.1, 0.12); box(g, 0.1, 0.1, 0.18, MT.graphite, 0.12, 0.7, 0); len = 1.3; }
  else if (id === 'g-xbow') { box(g, 0.08, 1.0, 0.1, MT.woodDark, 0, 0.35, 0); const bow = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.035, 6, 16, Math.PI), MT.woodDark); bow.position.y = 0.75; bow.rotation.set(0, 0, 0); g.add(bow); cyl(g, 0.006, 0.006, 1.0, MT.white, 0, 0.75, 0, 3).rotation.z = Math.PI / 2; cone(g, 0.04, 0.14, MT.steel, 0, 0.92, 0, 6); box(g, 0.06, 0.25, 0.14, MT.leather, 0, 0.0, 0.08); len = 1.0; }
  else if (id === 'g-thorn') { const c = rb(g, 0.6, 0.6, 0.4, mat(0x3a5a2a, { r: 0.8 }), 0, 0.3, 0, 0.12); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; const t = cone(g, 0.05, 0.22, mat(0x8a6a3a, { r: 0.7 }), Math.cos(a) * 0.32, 0.15 + (i % 3) * 0.2, Math.sin(a) * 0.22, 4); t.rotation.set(Math.sin(a) * 1.4, 0, -Math.cos(a) * 1.4); } len = 0.6; }
  else if (id === 'g-jet') { for (const x of [-0.18, 0.18]) { cyl(g, 0.13, 0.13, 0.6, MT.chrome, x, 0.3, 0, 12); cone(g, 0.13, 0.16, MT.paintRed, x, 0.68, 0, 12); cyl(g, 0.09, 0.12, 0.1, MT.graphite, x, -0.04, 0, 10); } box(g, 0.2, 0.4, 0.14, MT.graphite, 0, 0.3, 0); len = 0.7; }
  const cl = g.getObjectByName('claw'); optimize(g, new Set(cl ? [cl] : [])); g.userData.len = len; g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
const modelCache = new Map();
export function buildItemModel(id) {
  const it = item(id); if (!it) return new THREE.Group();
  let m = modelCache.get(id); if (!m) { m = it.kind === 'gear' ? buildGearModel(id) : buildWeaponModel(it.f, it.slot ?? it.s); modelCache.set(id, m); }
  const c = m.clone(); c.userData = { len: m.userData.len }; return c;  // clones share geometry & materials
}

// put the held item in the rig's right hand (jetpack goes on the back). Adds tip/base markers for swing trails.
export function equipModel(rig, id) {
  id = id || ''; if (rig.heldId === id) return;
  if (rig.weapon) { rig.weapon.parent && rig.weapon.parent.remove(rig.weapon); rig.weapon = null; }
  rig.heldId = id; rig.tip = rig.base = null; if (!id) return;
  const m = buildItemModel(id), holder = new THREE.Group(); holder.add(m);
  if (id === 'g-jet') { holder.position.set(0, 0.45, -0.32); holder.rotation.x = 0; rig.torso.add(holder); }
  else { holder.position.set(0, -0.42, 0); holder.rotation.x = Math.PI; rig.armR.el.add(holder); const L = m.userData.len || 1; rig.tip = new THREE.Object3D(); rig.tip.position.y = L; m.add(rig.tip); rig.base = new THREE.Object3D(); rig.base.position.y = L * 0.35; m.add(rig.base); }
  rig.weapon = holder; rig.claw = m.getObjectByName('claw') || null;
}

// ---------- icons for the hotbar: rendered once each with the main renderer ----------
const icons = new Map(); let iconRT = null, iconScene = null, iconCam = null;
export function iconURL(id) {
  if (!id) return ''; if (icons.has(id)) return icons.get(id);
  const R = E.renderer; if (!R) return '';
  const S = 96;
  if (!iconRT) {
    iconRT = new THREE.WebGLRenderTarget(S, S, { samples: 4 }); iconRT.texture.colorSpace = THREE.SRGBColorSpace;
    iconScene = new THREE.Scene(); iconScene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 2.2)); const d = new THREE.DirectionalLight(0xffffff, 2.4); d.position.set(2, 3, 4); iconScene.add(d);
    iconCam = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
  }
  iconScene.environment = E.scene ? E.scene.environment : null;
  const m = buildItemModel(id), piv = new THREE.Group(); piv.add(m); iconScene.add(piv);
  piv.rotation.set(0, 0, ['g-jet', 'g-med', 'g-bomb', 'g-field', 'g-thorn'].includes(id) ? 0 : -Math.PI / 4); piv.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(m), c = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3()), r = Math.max(sz.x, sz.y, sz.z) * 0.62;
  iconCam.position.set(c.x + r * 0.25, c.y + r * 0.35, c.z + r / Math.tan(15 * Math.PI / 180)); iconCam.lookAt(c);
  const prevT = R.getRenderTarget(), prevC = R.getClearColor(new THREE.Color()), prevA = R.getClearAlpha();
  R.setRenderTarget(iconRT); R.setClearColor(0x000000, 0); R.clear(); R.render(iconScene, iconCam); R.setRenderTarget(prevT); R.setClearColor(prevC, prevA);
  const buf = new Uint8Array(S * S * 4); R.readRenderTargetPixels(iconRT, 0, 0, S, S, buf);
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const ctx = cv.getContext('2d'), im = ctx.createImageData(S, S);
  for (let y = 0; y < S; y++) im.data.set(buf.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4);
  ctx.putImageData(im, 0, 0); const url = cv.toDataURL();
  iconScene.remove(piv);
  icons.set(id, url); return url;
}

// ---------- the Gear Shop on the ground, right of the path ----------
export class GearShop {
  constructor(scene, groundY) {
    this.g = new THREE.Group(); scene.add(this.g); this.pads = [];
    GEAR_IDS.forEach((id, i) => {
      const x = 10 + i * 3.2, z = 38, y = groundY(x, z), col = new THREE.Color(RARITY[GEAR[id].rarity][1]).getHex();
      const pad = buildPad(col); pad.userData.beam.visible = false; pad.position.set(x, y + 0.02, z); this.g.add(pad);
      const lab = labelSprite(['', ''], { w: 2.5 }); lab.position.set(0, 3.6, 0); pad.add(lab);
      const stand = new THREE.Group(); stand.position.set(x, y, z + 2.2); this.g.add(stand);
      cyl(stand, 0.7, 0.8, 0.9, MT.stoneDark, 0, 0.45, 0, 14); cyl(stand, 0.72, 0.72, 0.08, mat(col, { e: col, ei: 1 }), 0, 0.92, 0, 14);
      const holder = new THREE.Group(); holder.position.y = 1.2; stand.add(holder); const m = buildItemModel(id); m.scale.multiplyScalar(1.5); holder.add(m);
      this.pads.push({ id, pad, lab, holder, k: '' });
    });
    for (const p of this.pads) p.stand = p.holder.parent;
    // awning
    const mid = 10 + (GEAR_IDS.length - 1) * 1.6, gy = groundY(mid, 40);
    for (const x of [9, mid * 2 - 9]) cyl(this.g, 0.15, 0.15, 4.6, MT.woodDark, x, gy + 2.3, 41.4, 8);
    const aw = box(this.g, mid * 2 - 16, 0.25, 3.4, mat(0x3a62d8, { r: 0.8 }), mid, gy + 4.6, 40.6); aw.rotation.x = 0.18;
    const sign = labelSprite(['GEAR SHOP', 'hook · jetpack · rockets…'], { w: 5, acc: '#4aa8ff' }); sign.position.set(mid, gy + 6.4, 41); this.g.add(sign);
  }
  refresh() {
    if (!E.S) return; const S = E.S;
    for (const p of this.pads) {
      const G = GEAR[p.id], own = S.gear.includes(p.id), can = S.money >= G.price, l2 = own ? 'owned' : E.fmt(G.price), k = `${l2}|${can}`; if (k === p.k) continue; p.k = k;
      drawLabel(p.lab, [G.name, l2], { acc: own ? '#4ee38a' : can ? RARITY[G.rarity][1] : '#ff6a5a', bg: own || can ? 'rgba(20,24,32,.85)' : 'rgba(40,20,20,.85)' });
    }
  }
  update(t) { for (const p of this.pads) { p.holder.rotation.y = t * 0.9 + p.pad.position.x; p.holder.position.y = 1.25 + Math.sin(t * 2 + p.pad.position.x) * 0.08; } }
  padAt(pos) { for (const p of this.pads) { const g = p.pad.position; if (Math.abs(pos.y - g.y) < 1.4 && (pos.x - g.x) ** 2 + (pos.z - g.z) ** 2 < 1.4) return item(p.id); } return null; }
}
