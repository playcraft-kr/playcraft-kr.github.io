// ERA TYCOON — every tower floor has its own weapon rack: 5 weapons (Common → Legendary), better the higher you climb.
// Pay once to own a weapon; after that it's yours forever and lives in your backpack / hotbar.
import { THREE, mat, MT, box, cyl, sph, cone, tor, labelSprite, drawLabel, TEX, optimize } from './gfx.js';
import { buildPad, ERAS, NE } from './machines.js';
import { E, paced } from './ctx.js';

export const RARITY = [['Common', '#c4cad4'], ['Uncommon', '#5ad06a'], ['Rare', '#4aa8ff'], ['Epic', '#c07aff'], ['Legendary', '#ffb020']];
const FAM = ['Club', 'Axe', 'Sword', 'Spear', 'Hammer'];
export const MOVE = ['Quick swings', 'Heavy knockback', '3-hit combo: every third swing hits 50% harder', 'Long reach + lunge forward', 'Ground slam: hits everyone around you'];
const ADJ = ['Gleaming', 'Storm', 'Ember', 'Frost', 'Venom', 'Solar', 'Nova', 'Quantum', 'Astral', 'Celestial', 'Titan', 'Mythic', 'Divine', 'Eternal', 'Omega', 'Infinity', 'Godforged', 'Cosmic', 'Phantom'];
const ROMAN = ['', ' II', ' III', ' IV', ' V', ' VI'];
const BASE = ERAS.map(e => e.base), EPRICE = [12, 45, 140, 420, 1300], SPRICE = [0.8, 2, 4.5, 9, 18];
export const wid = (f, s) => `${f}-${s}`;
// this game weapons per floor (slots 0/2/4 = the three pads): [name, price, family, attack]
// family: 0 club · 1 axe · 2 sword · 3 spear/gun · 4 hammer;  attack: melee | throw | shoot | chain
export const EVO_W = [
  [['Club', 200, 0, 'melee'], ['Sling Stone', 400, 2, 'throw'], ['Stone Hammer', 650, 4, 'melee']],
  [['Bronze Sword', 1500, 2, 'melee'], ['Bronze Axe', 2400, 1, 'melee'], ['Bronze Spear', 4000, 3, 'melee']],
  [['Mace', 14000, 0, 'melee'], ['Longsword', 26000, 2, 'melee'], ['Crossbow', 42000, 3, 'shoot']],
  [['Wrench', 70000, 1, 'melee'], ['Nail Gun', 130000, 3, 'shoot'], ['Sledgehammer', 210000, 4, 'melee']],
  [['Star Blade', 700000, 2, 'melee'], ['Plasma Blaster', 1100000, 3, 'shoot'], ['Meteor Hammer', 1800000, 4, 'melee']],
  [['Neon Katana', 6e6, 2, 'melee'], ['Laser Rifle', 9e6, 3, 'shoot'], ['Cyber Fist', 1.4e7, 4, 'melee']],
  [['Plasma Sword', 4.5e7, 2, 'melee'], ['Ray Gun', 7e7, 3, 'shoot'], ['Gravity Hammer', 1.1e8, 4, 'melee']],
];
export const evoW = (f, slot) => (f < EVO_W.length ? EVO_W[f][Math.min(2, slot >> 1)] : null);
export function weapon(f, s) {
  const ew = evoW(f, s), slot = s; if (ew) s = ew[2];
  const name = ew ? ew[0] : f < NE ? ERAS[f].weapons[slot] : `${ADJ[(f - NE) % ADJ.length]} ${FAM[slot]}${ROMAN[Math.min(5, Math.floor((f - NE) / ADJ.length))]}`;
  const dmg = Math.round((10 + f * 6) * (1 + s * 0.16) * (s === 4 ? 1.06 : 1));
  
  const price = ew ? ew[1] : f < NE ? Math.round(EVO_W[6][Math.min(2, slot >> 1)][1] * Math.pow(8, f - 6)) : Math.round(60 * Math.pow(1.32, f - NE) * SPRICE[slot]);
  const reach = [3.0, 3.1, 3.2, 4.2, 3.1][s], cd = [0.34, 0.5, 0.4, 0.52, 0.72][s];
  const wk = ew ? ew[3] : 'melee';
  return { id: wid(f, slot), kind: 'weapon', f, s, slot, wk, fam: FAM[s], name, dmg: wk === 'shoot' ? Math.round(dmg * 0.7) : dmg, price, reach, cd, rarity: slot, move: MOVE[s] + (s === 4 || (s === 3 && f >= 4) ? ' · every 4th hit: SHOCKWAVE' : '') };
}
export const parseW = id => { const m = /^(\d+)-(\d)$/.exec(id || ''); return m ? weapon(Math.min(98, +m[1]), Math.min(4, +m[2])) : null; };

// ---------- models: family shape × floor palette × rarity ----------
const palCache = new Map();
function palette(f) {
  if (palCache.has(f)) return palCache.get(f);
  let p;
  if (f < NE) p = ERAS[f].wpal;
  else {
    const h = ((f - NE) * 0.137) % 1, c = new THREE.Color().setHSL(h, 0.85, 0.6).getHex(), c2 = new THREE.Color().setHSL((h + 0.5) % 1, 0.9, 0.62).getHex();
    const g = mat(c, { e: c, ei: 1.8 + Math.min(1.4, (f - NE) * 0.02), r: 0.3 });
    p = { grip: f >= 40 ? MT.gold : MT.graphite, wrap: f >= 70 ? MT.chrome : MT.gold, head: f >= 70 ? MT.gold : MT.chrome, edge: g, metal: f >= 40 ? MT.gold : MT.chrome, glow: g, gem: mat(c2, { e: c2, ei: 2 }) };
  }
  palCache.set(f, p); return p;
}
let axeGeo = null;
function axeBlade() {
  if (axeGeo) return axeGeo;
  const s = new THREE.Shape(); s.moveTo(0, -0.18); s.quadraticCurveTo(0.22, -0.32, 0.5, -0.36); s.quadraticCurveTo(0.62, 0, 0.5, 0.36); s.quadraticCurveTo(0.22, 0.32, 0, 0.18); s.lineTo(0, -0.18);
  axeGeo = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1, curveSegments: 8 }); axeGeo.translate(0, 0, -0.03); return axeGeo;
}
function glowSprite(g, color, y, s) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 })); sp.scale.set(s, s, 1); sp.position.y = y; g.add(sp); return sp; }
export function buildWeaponModel(f, s) {
  const ew = evoW(f, s);
  if (ew && f > 0) { const m = evoModel(f, ew); if (m) return m; s = ew[2]; }
  const g = new THREE.Group(), P = palette(f), big = 1 + Math.min(0.3, f * 0.008), rar = new THREE.Color(RARITY[s][1]).getHex();
  const handle = (L, r = 0.055) => { cyl(g, r, r * 1.1, L, P.grip, 0, L / 2 - 0.15, 0, 8); for (let i = 0; i < 3; i++) cyl(g, r * 1.25, r * 1.25, 0.05, P.wrap, 0, -0.05 + i * 0.12, 0, 8); sph(g, r * 1.6, P.metal, 0, -0.17, 0, 8); };
  let len = 1;
  const boneM = mat(0xf2ead8, { r: 0.7 }), rockM = mat(0xe8e6e0, { r: 0.85, flat: true });
  if (f === 0 && s === 2) { // Rock: a big white stone in your hand
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3, 1), rockM); r.position.y = 0.28; r.scale.set(1, 0.9, 0.95); r.castShadow = true; g.add(r); len = 0.6;
  } else if (false) { // Dinosaur Bone: a huge white bone club
    cyl(g, 0.09, 0.11, 1.3, boneM, 0, 0.5, 0, 10); for (const y of [-0.12, 1.12]) for (const x of [-0.1, 0.1]) sph(g, y > 0 ? 0.2 : 0.14, boneM, x, y, 0, 10); len = 1.25;
  } else if (s === 0) { // club / mace
    if (f === 0) { const st = cyl(g, 0.04, 0.07, 1.1, MT.log, 0, 0.4, 0, 7); st.rotation.z = 0.08; sph(g, 0.09, MT.leaf, 0.06, 0.9, 0.04, 6); len = 0.95; }
    else { handle(0.6); cyl(g, 0.16 * big, 0.1, 0.6 * big, P.head, 0, 0.75, 0, 10); cyl(g, 0.18 * big, 0.18 * big, 0.06, P.metal, 0, 0.6, 0, 10); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; const c = cone(g, 0.05, 0.16, P.edge, Math.cos(a) * 0.17 * big, 0.85, Math.sin(a) * 0.17 * big, 4); c.rotation.set(Math.sin(a) * 1.5, 0, -Math.cos(a) * 1.5); } len = 1.1; }
  } else if (s === 1) { // axe
    handle(1.0);
    const b = new THREE.Mesh(axeBlade(), P.head); b.position.set(0.05, 0.75, 0); b.scale.setScalar(big); b.castShadow = true; g.add(b);
    const e = new THREE.Mesh(axeBlade(), P.edge); e.position.set(0.31 * big, 0.75, 0); e.scale.set(0.45 * big, 0.95 * big, 1.25); g.add(e);
    box(g, 0.14, 0.2, 0.12, P.metal, 0, 0.75, 0); if (f >= 2) { const sp = cone(g, 0.05, 0.25, P.edge, -0.16, 0.75, 0, 4); sp.rotation.z = Math.PI / 2; } len = 1.0;
  } else if (s === 2) { // sword
    handle(0.32, 0.048); sph(g, 0.06, P.gem, 0, -0.2, 0, 8);
    box(g, 0.56, 0.08, 0.12, P.metal, 0, 0.18, 0); for (const x of [-0.3, 0.3]) sph(g, 0.055, P.gem, x, 0.18, 0, 8); sph(g, 0.05, P.gem, 0, 0.18, 0.07, 8);
    const bl = cyl(g, 0.07, 0.085, 1.1 * big, P.edge, 0, 0.2 + 0.55 * big, 0, 4); bl.scale.set(1, 1, 0.28);
    const tip = cone(g, 0.07, 0.2, P.edge, 0, 0.2 + 1.1 * big + 0.1, 0, 4); tip.scale.set(1, 1, 0.28);
    if (P.glow) box(g, 0.02, 0.95 * big, 0.04, P.glow, 0, 0.25 + 0.5 * big, 0); len = 0.3 + 1.1 * big;
  } else if (s === 3) { // spear
    cyl(g, 0.042, 0.045, 1.9, P.grip, 0, 0.75, 0, 8); for (const y of [0.1, 0.5, 1.55]) cyl(g, 0.055, 0.055, 0.06, P.metal, 0, y, 0, 8);
    const h = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), P.edge); h.scale.set(0.9, 2.6 * big, 0.35); h.position.y = 1.95; h.castShadow = true; g.add(h);
    box(g, 0.3, 0.05, 0.05, P.metal, 0, 1.68, 0); const tas = box(g, 0.08, 0.3, 0.02, s >= 3 ? mat(new THREE.Color(RARITY[3][1]).getHex(), { r: 0.8, ds: true }) : MT.banner, 0.06, 1.5, 0); tas.rotation.z = 0.2; len = 2.2;
  } else { // hammer
    handle(1.05, 0.06);
    box(g, 0.38 * big, 0.42 * big, 0.68 * big, P.head, 0, 0.98, 0); for (const z of [-0.22, 0.22]) box(g, 0.42 * big, 0.46 * big, 0.06, P.metal, 0, 0.98, z * big);
    if (P.glow) box(g, 0.4 * big, 0.1, 0.7 * big, P.glow, 0, 0.98, 0); const sp = cone(g, 0.12, 0.3, P.edge, 0, 0.98, -0.48 * big, 4); sp.rotation.x = -Math.PI / 2; sph(g, 0.08, P.gem, 0, 1.24 * big, 0, 8); len = 1.2;
  }
  if ((s >= 3 || P.glow) && f > 0) glowSprite(g, rar, len * 0.8, s === 4 ? 0.9 : 0.6).userData.pulse = true;
  optimize(g); g.scale.multiplyScalar(1.12); g.userData.len = len * 1.12;
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// special tycoon models: guns, glowing blades, the Chain Grip claw
function evoModel(f, ew) {
  const [name, , fam, wk] = ew, P = palette(f), g = new THREE.Group();
  const glowC = /Laser|Star|Neon|Plasma|Ray/.test(name) ? (f >= 5 ? 0xff2a9a : f === 4 ? 0xffd34a : f === 6 ? 0x40e0ff : 0xff3030) : null;
  if (wk === 'shoot') {
    if (/Crossbow/.test(name)) { /* wooden stock + bow limbs + string */ box(g, 0.12, 0.28, 0.12, MT.woodDark, 0, 0.0, 0); box(g, 0.14, 0.14, 0.9, MT.woodDark, 0, 0.2, 0.25); box(g, 1.0, 0.07, 0.08, MT.iron, 0, 0.24, 0.62); for (const x of [-0.5, 0.5]) box(g, 0.06, 0.06, 0.22, MT.iron, x, 0.24, 0.52); box(g, 1.0, 0.02, 0.02, MT.rope || MT.graphite, 0, 0.26, 0.42); box(g, 0.04, 0.04, 0.6, MT.chrome, 0, 0.3, 0.45);
      g.rotation.x = -Math.PI / 2; const w = new THREE.Group(); w.add(g); g.position.y = 0.2; optimize(w); w.userData.len = 0.6; w.traverse(o => { if (o.isMesh) o.castShadow = true; }); return w; }
    box(g, 0.14, 0.32, 0.14, MT.graphite, 0, 0.0, 0); box(g, 0.16, 0.2, 0.7, P.metal || MT.graphite, 0, 0.22, 0.2); box(g, 0.07, 0.07, 0.4, MT.graphite, 0, 0.26, 0.7);
    if (glowC) { const gm = mat(glowC, { e: glowC, ei: 2.2 }); box(g, 0.17, 0.05, 0.5, gm, 0, 0.34, 0.2); sph(g, 0.06, gm, 0, 0.26, 0.92, 8); }
    g.rotation.x = -Math.PI / 2; const w = new THREE.Group(); w.add(g); g.position.y = 0.2; optimize(w); w.userData.len = 0.6; w.traverse(o => { if (o.isMesh) o.castShadow = true; }); return w;
  }
  if (wk === 'chain') {
    cyl(g, 0.06, 0.07, 0.5, MT.graphite, 0, 0.1, 0, 8); box(g, 0.3, 0.16, 0.2, MT.iron, 0, 0.42, 0);
    for (const x of [-0.12, 0.12]) { const c = cone(g, 0.05, 0.3, MT.chrome, x, 0.62, 0, 5); c.rotation.z = x > 0 ? -0.35 : 0.35; }
    for (let i = 0; i < 4; i++) tor(g, 0.06, 0.018, MT.iron, 0, -0.2 - i * 0.1, 0).rotation.y = i % 2 ? Math.PI / 2 : 0;
    optimize(g); g.userData.len = 0.8; return g;
  }
  if (glowC && fam === 2) {
    cyl(g, 0.06, 0.065, 0.38, MT.graphite, 0, 0.05, 0, 10); cyl(g, 0.08, 0.08, 0.06, MT.chrome, 0, 0.26, 0, 10);
    const bm = mat(glowC, { e: glowC, ei: 2.6 }); cyl(g, 0.045, 0.045, 1.25, bm, 0, 0.92, 0, 10); glowSprite(g, glowC, 0.9, 0.8);
    optimize(g, new Set()); g.userData.len = 1.5; return g;
  }
  return null;
}

// ---------- the weapon rack: one set of pads that follows you to whatever floor you are on ----------
export const RACK_X = [-18, -13, -8], RACK_Z = 17.5, RACK_S = [0, 2, 4]; // tycoon: 3 weapons per floor
// …plus one ability per age (these have cooldowns; plain attacks don't)
export const ABIL = ['g-field', 'g-blink', 'g-xbow', 'g-hook', 'g-bomb', 'g-speed', 'g-grav', 'g-rocket', 'g-glide', 'g-jet', 'g-med', 'g-thorn', 'g-blink', 'g-rocket'];
export const ABIL_X = -3;
EVO_W.forEach((fl, f) => fl.forEach(w => { w[1] = paced(f, w[1]); }));
export function ability(f) { const id = ABIL[Math.min(ABIL.length - 1, f)]; return { ...E.item(id), price: paced(f, Math.round(2400 * Math.pow(4.2, Math.min(f, 13)) / 10) * 10) }; }
export class WeaponShop {
  constructor(scene) {
    this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g); this.floor = -1; this.pads = [];
    for (let j = 0; j < 3; j++) {
      const s = RACK_S[j], x = RACK_X[j], pad = buildPad(0xff3a3a, 2.8, 2.0); pad.userData.beam.visible = false; pad.position.set(x, 0, RACK_Z); this.g.add(pad);
      const lab = labelSprite(['', ''], { w: 3.6, plain: true }); lab.position.set(0, 4.3, 0); pad.add(lab);
      const holder = new THREE.Group(); holder.position.set(0, 1.6, 0); pad.add(holder);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: new THREE.Color(RARITY[s][1]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 })); glow.scale.set(2.2, 2.2, 1); glow.position.y = 2.2; pad.add(glow);
      this.pads.push({ s, pad, lab, holder, glow, k: '' });
    }
    { const pad = buildPad(0xff3a3a, 2.8, 2.0); pad.userData.beam.visible = false; pad.position.set(ABIL_X, 0, RACK_Z); this.g.add(pad); const lab = labelSprite(['', ''], { w: 3.6, plain: true }); lab.position.set(0, 4.3, 0); pad.add(lab); const holder = new THREE.Group(); holder.position.set(0, 1.6, 0); pad.add(holder); const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: 0xc07aff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 })); glow.scale.set(2.2, 2.2, 1); glow.position.y = 2.2; pad.add(glow); this.ab = { s: 9, pad, lab, holder, glow, k: '' }; }
    for (const p of this.pads) p.pad.traverse(o => { if (o.isMesh) o.castShadow = false; });
  }
  setFloor(f, y) {
    this.g.visible = f >= 0; if (f < 0) return; this.g.position.y = y;
    if (f === this.floor) return; this.floor = f;
    for (const p of this.pads) { p.holder.clear(); const m = E.itemModel(wid(f, p.s)); m.scale.multiplyScalar(1.3); m.rotation.z = 0.5; p.holder.add(m); p.k = ''; }
    { const a = this.ab; a.holder.clear(); const m = E.itemModel(ability(f).id); m.scale.multiplyScalar(1.5); a.holder.add(m); a.k = ''; }
    this.refresh();
  }
  refresh() {
    if (this.floor < 0 || !E.S) return; const S = E.S;
    for (const p of this.pads) {
      const w = weapon(this.floor, p.s), own = S.weapons.includes(w.id), can = own || S.money >= w.price;
      const l2 = own ? 'Owned' : w.price === 0 ? 'FREE' : '$' + E.fmt(w.price).replace('$', '');
      const k = `${w.name}|${l2}|${can}`; if (k === p.k) continue; p.k = k;
      drawLabel(p.lab, [w.name, l2], { plain: true, acc: own ? '#9affc0' : '#5aff4a' }); p.pad.userData.setCol(can ? 0x4aff3a : 0xff3a3a); p.can = can;
    }
    { const a = this.ab, it = ability(this.floor), own = (S.gear || []).includes(it.id), can = own || S.money >= it.price, l2 = own ? 'Owned' : '$' + E.fmt(it.price).replace('$', ''), k = `${it.name}|${l2}|${can}`;
      if (k !== a.k) { a.k = k; drawLabel(a.lab, [it.name, l2], { plain: true, acc: own ? '#9affc0' : '#5aff4a' }); a.pad.userData.setCol(can ? 0x4aff3a : 0xff3a3a); a.can = can; } }
  }
  update(t) { if (!this.g.visible) return; for (const p of [...this.pads, this.ab]) { p.holder.rotation.y = t * 1.2 + p.s; p.holder.position.y = 1.6 + Math.sin(t * 2 + p.s) * 0.15; p.glow.material.opacity = 0.4 + Math.sin(t * 5 + p.s) * 0.15; const k = 0.5 + Math.sin(t * 3 + p.s) * 0.5; p.pad.userData.ring.material.opacity = 0.3 + k * 0.4; p.pad.userData.top.material.emissiveIntensity = p.can ? 1 + k * 0.6 : 0.5; } }
  padAt(pos) { if (!this.g.visible || this.floor < 0) return null; const y = this.g.position.y; if (Math.abs(pos.y - y) > 1.2) return null; for (const p of this.pads) { const dx = pos.x - p.pad.position.x, dz = pos.z - p.pad.position.z; if (Math.abs(dx) < 1.5 && Math.abs(dz) < 1.1) return weapon(this.floor, p.s); } { const dx = pos.x - ABIL_X, dz = pos.z - RACK_Z; if (Math.abs(dx) < 1.5 && Math.abs(dz) < 1.1) return ability(this.floor); } return null; }
}
