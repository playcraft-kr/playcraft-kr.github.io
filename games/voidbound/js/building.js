// VOIDBOUND — freeform construction: architectural pieces, materials, preview, optional snapping,
// construction sites that people work on, and functional buildings that NPCs recognise.
import * as THREE from 'three';
import { material, boxGeo, scaleUV } from './textures.js';
import { chunkGeometry, chunkMaterial, crystalCluster } from './island.js';
import { ITEMS } from './items.js';
import { glowTex } from './env.js';
import { isUnlocked } from './recipes.js';

export const MATS = {
  wood:    { label: 'Wood',    item: 'wood',    mat: 'wood',    trim: 'darkwood', roof: 'thatch', req: null },
  dirt:    { label: 'Soil',   item: 'dirt',    mat: 'dirt',    trim: 'darkwood', roof: 'thatch', req: null },
  stone:   { label: 'Stone',   item: 'stone',   mat: 'stone',   trim: 'rock',     roof: 'rock',   req: 'masonry' },
  metal:   { label: 'Metal',   item: 'ingot',   mat: 'metal',   trim: 'metal',    roof: 'metal',  req: 'smelting' },
  crystal: { label: 'Crystal', item: 'crystal', mat: 'crystal', trim: 'metal',    roof: 'crystal', req: 'resonance' },
};
const STRUCT = ['wood', 'dirt', 'stone', 'metal', 'crystal'];
const f_ = G => G.flags;

// ---------------------------------------------------------------------------
// Piece catalogue. dims: adjustable dimensions [key, min, max, step]
export const PIECES = {
  foundation: { name: 'Foundation Block', mats: STRUCT, dims: { w: 2, d: 2, h: 0.35 }, adj: [['w', 1, 6, .25], ['d', 1, 6, .25], ['h', .2, 1.2, .05]], cost: 2, time: 4, desc: 'A raised floor. You can stand on it and build on top of it.' },
  floor:      { name: 'Floor', mats: STRUCT, dims: { w: 2, d: 2, h: 0.12 }, adj: [['w', .5, 6, .25], ['d', .5, 6, .25]], cost: 1, time: 2.5, tilt: true, desc: 'A thin floor or upper storey. Tilt it to make a ramp.' },
  wall:       { name: 'Wall', mats: STRUCT, dims: { w: 2, h: 2.4 }, adj: [['w', .5, 5, .25], ['h', .6, 4, .2]], cost: 1.5, time: 3.5, desc: 'One solid wall section.' },
  window:     { name: 'Window Wall', mats: STRUCT, dims: { w: 2, h: 2.4 }, adj: [['w', 1.2, 5, .25], ['h', 1.8, 4, .2]], cost: 1.6, time: 4, desc: 'A wall with a window frame.' },
  doorway:    { name: 'Door Wall', mats: STRUCT, dims: { w: 2, h: 2.4 }, adj: [['w', 1.3, 5, .25], ['h', 2.2, 4, .2]], cost: 1.6, time: 4.5, desc: 'A wall with a door that opens when someone comes near.' },
  pillar:     { name: 'Pillar', mats: STRUCT, dims: { h: 2.4, r: .16 }, adj: [['h', .6, 6, .2], ['r', .1, .5, .02]], cost: .6, time: 2, desc: 'A round pillar with a base and a cap.' },
  stairs:     { name: 'Stairs', mats: STRUCT, dims: { w: 1.2, h: 1.2 }, adj: [['w', .8, 3, .1], ['h', .4, 3.2, .2]], cost: 1.2, time: 3.5, desc: 'Leads up to the next floor.' },
  ladder:     { name: 'Ladder', fixed: { wood: 3, cord: 1 }, dims: { h: 2.4 }, adj: [['h', 1, 5, .2]], time: 2, desc: 'Lean it against a wall or roof. Walk into it to climb. The height is adjustable.' },
  roof:       { name: 'Gable Roof', mats: STRUCT, dims: { w: 2.4, d: 2.4, h: 1 }, adj: [['w', 1, 7, .2], ['d', 1, 7, .2], ['h', .4, 3, .1]], cost: 2, time: 4.5, desc: 'A roof sloping both ways. Shelters what is below from rain and storms.' },
  lean:       { name: 'Lean-to Roof', mats: STRUCT, dims: { w: 2.4, d: 2, h: .6 }, adj: [['w', 1, 6, .2], ['d', 1, 5, .2], ['h', 0, 2, .1]], cost: 1.4, time: 3, desc: 'A roof sloping one way.' },
  curve:      { name: 'Curved Wall', mats: STRUCT, dims: { r: 2.5, a: 90, h: 2.4 }, adj: [['r', 1, 8, .25], ['a', 20, 180, 10], ['h', .6, 4, .2]], cost: 2, time: 5, desc: 'A rounded wall. For towers, round rooms, amphitheatres.' },
  railing:    { name: 'Railing', mats: ['wood', 'stone', 'metal'], dims: { w: 2 }, adj: [['w', .5, 5, .25]], cost: .5, time: 1.5, desc: 'Keeps people from stepping off into the Void.' },
  bridge:     { name: 'Bridge', mats: ['wood', 'metal', 'stone'], dims: { w: 1.2, l: 3 }, adj: [['w', .8, 3, .1], ['l', 1.5, 10, .5]], cost: 1.2, time: 4, tilt: true, desc: 'Crosses a gap. One end must touch ground.' },
  soil:       { name: 'Soil Foundation', fixed: { dirt: 4, crystal: 1 }, dims: { r: 1.3 }, adj: [['r', 1, 1.6, .1]], time: 6, edge: true, adjUnlock: G => f_(G).research.soil, adjMax: 3.2, desc: 'A clod of soil holding a crystal shard. It attaches to the island\'s edge and makes the island bigger.' },
  basin:      { name: 'Clay Water Bowl', fixed: { dirt: 3, stone: 1 }, time: 3, use: 'water', cap: 14, desc: 'Catches falling drops. Holds 14 drops. Place it on the Weeping Stone\'s blue ring.' },
  cistern:    { name: 'Stone Cistern', fixed: { stone: 6, brick: 2 }, time: 6, use: 'water', cap: 40, desc: 'A large water vessel. Holds 40 drops.' },
  catcher:    { name: 'Rain Catcher', fixed: { wood: 3, fiber: 4 }, time: 4, desc: 'A wide cloth gathers mist and rain and drips one drop every 10 seconds. Five times faster when it rains. Build it over a water bowl.' },
  spring:     { name: 'Crystal Spring', fixed: { stone: 4, crystal: 6, coil: 1 }, time: 7, desc: 'A crystal pulls moisture from the Void and drips one drop every 0.8 s (about 225 a day). Three times faster than a condenser. Build it over a bowl or cistern.' },
  wellspring: { name: 'Void Wellspring Tower', fixed: { stone: 8, crystal: 12, coil: 3, ingot: 2 }, time: 12, desc: 'A huge crystal tower draws water straight out of the Void. It pours three drops a second (about 540 a day) into the vessel right below. Best built over a water tank.' },
  tank:       { name: 'Large Water Tank', fixed: { stone: 10, ingot: 2, plank: 4 }, time: 9, use: 'water', cap: 150, desc: 'A big iron-banded tank. Holds 150 drops.' },
  condenser:  { name: 'Mist Condenser', fixed: { plank: 2, cord: 2, coil: 1 }, time: 6, desc: 'Pulls water from the mist and drips a drop every few seconds. Build it over a water bowl.' },
  planter:    { name: 'Planter', fixed: { dirt: 3, wood: 2 }, time: 3, use: 'farm', desc: 'Plant glowroot seeds here. Needs water.' },
  workbench:  { name: 'Workbench', fixed: { wood: 3, stone: 2 }, time: 4, use: 'work', desc: 'Makes planks, bricks and coils. Where building begins.' },
  desk:       { name: 'Research Desk', fixed: { plank: 4, stone: 2, relic: 1 }, time: 6, use: 'research', desc: 'Study relics and crystals to unlock new technology.' },
  bedroll:    { name: 'Bedroll', fixed: { fiber: 4, wood: 1 }, time: 2, use: 'sleep', desc: 'A place to sleep through the night. Sleeps one.' },
  bed:        { name: 'Bed', fixed: { plank: 3, cord: 2, fiber: 3 }, time: 4, use: 'sleep', desc: 'A proper bed. Sleeps one, with better rest.' },
  crate:      { name: 'Storage Crate', fixed: { plank: 4 }, time: 3, use: 'store', desc: 'Stores 40 more of every material.' },
  table:      { name: 'Meeting Table', fixed: { plank: 6, wood: 2 }, time: 6, use: 'meet', desc: 'Where the settlement gathers every ten days. Six seats.' },
  campfire:   { name: 'Campfire', fixed: { wood: 3, stone: 3 }, time: 3, desc: 'Fire-making learned from the island of fire. Lights and warms everything around it. People gather here at night.' },
  torch:      { name: 'Torch', fixed: { wood: 1, fiber: 1 }, time: 1.5, desc: 'A burning torch on a pole. Cheap, so put up many to light paths and homes.' },
  lantern:    { name: 'Lantern Post', fixed: { wood: 1, crystal: 1 }, time: 2, desc: 'A warm light for the night. People like it.' },
  field:      { name: 'Field Generator', fixed: { stone: 4, crystal: 3, cord: 2 }, time: 8, use: 'maintain', range: 7, desc: 'Spreads a magnetic barrier (a dome) 7m around it. It blocks Void Storm lightning that falls inside. Each block uses charge; refill it with crystal shards. Once built, \'Field Upgrade\' in the Archive widens the radius to 10m → 14m → 19m.' },
  mushbox:    { name: 'Mushroom Box', fixed: { wood: 6, fiber: 4, dirt: 4 }, time: 5, use: 'food', desc: 'Void mushrooms grow on a damp log by themselves. About 6 a day. With a water bowl within 4m it drinks from it and grows twice as fast. Grown mushrooms go straight into storage.' },
  algae:      { name: 'Glowmoss Tank', fixed: { stone: 6, plank: 2, crystal: 2 }, time: 6, use: 'food', desc: 'Glowmoss spreads fast in a water tank lit by crystal. About 18 a day. It sips water from a bowl within 4m (stops without water).' },
  greenhouse: { name: 'Crystal Greenhouse', fixed: { plank: 10, crystal: 8, coil: 2, ingot: 2 }, time: 14, use: 'food', desc: 'A glass greenhouse that grows day and night by crystal light. Glowpears and glowroots come out in turns, about 30 a day. Needs no water.' },
  grower:     { name: 'Crystal Generator', fixed: { stone: 6, coil: 1, crystal: 2, plank: 2 }, time: 8, desc: 'A resonance coil gathers the island\'s power and grows crystal shards. About 6 a day. With a filled water bowl within 4m it drinks and grows twice as fast. Finished shards go straight into storage.' },
  skiff:      { name: 'Crystal Airship', fixed: { plank: 10, cord: 6, coil: 2, crystal: 6 }, time: 16, desc: 'A small ship that floats on crystal power. When finished, press E to board and fly it (W/S forward/back, A/D turn, Space up, Shift down). Crystal shards are its fuel. Fly to other islands to trade and bring people back.' },
  pylon:      { name: 'Stabiliser Pylon', fixed: { stone: 3, coil: 1, crystal: 2 }, time: 7, use: 'maintain', desc: 'Strengthens the island\'s field. Stability rises and more debris is drawn in.' },
  ward:       { name: 'Storm Ward', fixed: { stone: 4, coil: 2, crystal: 4 }, time: 9, use: 'maintain', desc: 'Bleeds storm energy off into the Void and protects nearby buildings.' },
};

// ---------------------------------------------------------------------------
// geometry helpers
function M(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, typeof mat === 'string' ? material(mat) : mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; m.receiveShadow = true; return m;
}
const BX = (w, h, d, mat, x, y, z, ry = 0) => M(boxGeo(w, h, d), mat, x, y, z, 0, ry);

// Each builder returns { g: Group, walk: [meshes], block: [{x,y,z,hx,hy,hz,yaw}], snaps: [{p,n,k,t}], spots: [] }
function wallParts(w, h, mk, opening) {
  // panel with optional rectangular opening {x0,x1,y0,y1}
  const t = 0.2, out = { g: new THREE.Group(), walk: [], block: [], snaps: [] }, m = MATS[mk];
  const panel = (x0, x1, y0, y1) => {
    const pw = x1 - x0, ph = y1 - y0; if (pw < 0.01 || ph < 0.01) return;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    out.g.add(BX(pw, ph, mk === 'crystal' ? 0.08 : t, m.mat, cx, cy, 0));
    out.block.push({ x: cx, y: cy, z: 0, hx: pw / 2, hy: ph / 2, hz: t / 2 });
  };
  if (!opening) panel(-w / 2, w / 2, 0, h);
  else {
    const { x0, x1, y0, y1 } = opening;
    panel(-w / 2, x0, 0, h); panel(x1, w / 2, 0, h); panel(x0, x1, y1, h); panel(x0, x1, 0, y0);
    // frame around opening
    const ft = 0.07, fm = m.trim;
    out.g.add(BX(x1 - x0 + ft * 2, ft, t + 0.06, fm, (x0 + x1) / 2, y1 + ft / 2, 0));
    if (y0 > 0.01) out.g.add(BX(x1 - x0 + ft * 2 + 0.1, ft, t + 0.16, fm, (x0 + x1) / 2, y0 - ft / 2, 0.02));
    out.g.add(BX(ft, y1 - y0, t + 0.06, fm, x0 - ft / 2, (y0 + y1) / 2, 0));
    out.g.add(BX(ft, y1 - y0, t + 0.06, fm, x1 + ft / 2, (y0 + y1) / 2, 0));
  }
  // structural detailing per material
  const tm = m.trim;
  if (mk === 'wood' || mk === 'dirt') {
    out.g.add(BX(0.16, h, 0.26, tm, -w / 2 + 0.08, h / 2, 0)); out.g.add(BX(0.16, h, 0.26, tm, w / 2 - 0.08, h / 2, 0));
    out.g.add(BX(w, 0.14, 0.26, tm, 0, h - 0.07, 0));
    if (mk === 'dirt') out.g.add(BX(w + 0.04, 0.18, 0.3, 'rock', 0, 0.09, 0));
  } else if (mk === 'stone') {
    out.g.add(BX(w + 0.06, 0.12, t + 0.1, 'rock', 0, h - 0.06, 0)); out.g.add(BX(w + 0.08, 0.2, t + 0.12, 'rock', 0, 0.1, 0));
  } else if (mk === 'metal') {
    for (let x = -w / 2 + 0.05; x <= w / 2; x += Math.max(0.5, w / 4)) out.g.add(BX(0.06, h, t + 0.05, 'metal', x, h / 2, 0));
  } else if (mk === 'crystal') {
    out.g.add(BX(0.1, h, 0.14, 'metal', -w / 2 + 0.05, h / 2, 0)); out.g.add(BX(0.1, h, 0.14, 'metal', w / 2 - 0.05, h / 2, 0));
    out.g.add(BX(w, 0.1, 0.14, 'metal', 0, h - 0.05, 0)); out.g.add(BX(w, 0.1, 0.14, 'metal', 0, 0.05, 0));
  }
  out.snaps.push({ p: [-w / 2, 0, 0], n: [-1, 0, 0], k: 'end' }, { p: [w / 2, 0, 0], n: [1, 0, 0], k: 'end' },
    { p: [0, 0, 0], n: [0, -1, 0], k: 'bottom', t: [1, 0, 0] }, { p: [0, h, 0], n: [0, 1, 0], k: 'top', t: [1, 0, 0] });
  return out;
}

export const BUILDERS = {
  foundation(d, mk) {
    const m = MATS[mk], o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    const top = BX(d.w, d.h, d.d, m.mat, 0, d.h / 2, 0); o.g.add(top); o.walk.push(top);
    const sk = mk === 'wood' ? 'darkwood' : (mk === 'crystal' || mk === 'metal' ? 'metal' : 'rock');
    o.g.add(BX(d.w + 0.08, Math.min(0.18, d.h * 0.5), d.d + 0.08, sk, 0, Math.min(0.09, d.h * 0.25), 0));
    if (mk === 'wood') for (const sx of [-1, 1]) for (const sz of [-1, 1]) o.g.add(BX(0.18, d.h + 0.25, 0.18, 'darkwood', sx * (d.w / 2 - 0.1), d.h / 2 - 0.12, sz * (d.d / 2 - 0.1)));
    edgeSnaps(o, d.w, d.d, d.h);
    return o;
  },
  floor(d, mk) {
    const m = MATS[mk], o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    const top = BX(d.w, d.h, d.d, m.mat, 0, d.h / 2, 0); o.g.add(top); o.walk.push(top);
    if (mk === 'wood') { o.g.add(BX(d.w, 0.08, 0.12, 'darkwood', 0, -0.04, -d.d / 2 + 0.06)); o.g.add(BX(d.w, 0.08, 0.12, 'darkwood', 0, -0.04, d.d / 2 - 0.06)); }
    edgeSnaps(o, d.w, d.d, d.h);
    return o;
  },
  wall(d, mk) { return wallParts(d.w, d.h, mk); },
  window(d, mk) {
    const ow = Math.min(1.1, d.w * 0.5), o = wallParts(d.w, d.h, mk, { x0: -ow / 2, x1: ow / 2, y0: 0.95, y1: Math.min(d.h - 0.35, 2.0) });
    // mullions + glass
    const y0 = 0.95, y1 = Math.min(d.h - 0.35, 2.0);
    o.g.add(BX(0.04, y1 - y0, 0.06, MATS[mk].trim, 0, (y0 + y1) / 2, 0)); o.g.add(BX(ow, 0.04, 0.06, MATS[mk].trim, 0, (y0 + y1) / 2, 0));
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(ow, y1 - y0), new THREE.MeshStandardMaterial({ color: 0x9fd6e0, transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.5 }));
    glass.position.set(0, (y0 + y1) / 2, 0); o.g.add(glass);
    o.block.push({ x: 0, y: (y0 + y1) / 2, z: 0, hx: ow / 2, hy: (y1 - y0) / 2, hz: 0.1 });
    return o;
  },
  doorway(d, mk) {
    const ow = Math.min(1.05, d.w * 0.6), oh = Math.min(2.1, d.h - 0.2);
    const o = wallParts(d.w, d.h, mk, { x0: -ow / 2, x1: ow / 2, y0: 0, y1: oh });
    // door leaf on a hinge at x0
    const hinge = new THREE.Group(); hinge.position.set(-ow / 2, 0, 0);
    const leaf = BX(ow - 0.02, oh - 0.02, 0.06, 'darkwood', ow / 2, oh / 2, 0); hinge.add(leaf);
    hinge.add(BX(ow * 0.8, 0.06, 0.08, 'metal', ow / 2, oh * 0.25, 0)); hinge.add(BX(ow * 0.8, 0.06, 0.08, 'metal', ow / 2, oh * 0.75, 0));
    const knob = M(new THREE.SphereGeometry(0.035, 8, 6), 'metal', ow - 0.12, oh * 0.5, 0.06); hinge.add(knob);
    o.g.add(hinge); o.door = hinge;
    return o;
  },
  pillar(d, mk) {
    const m = MATS[mk], o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    const sh = mk === 'wood' ? 'bark' : m.mat;
    const c = M(scaleUV(new THREE.CylinderGeometry(d.r * 0.9, d.r, d.h - 0.3, 12), d.r * 4, d.h / 1.2), sh, 0, d.h / 2, 0); o.g.add(c);
    const capM = mk === 'wood' ? 'darkwood' : (mk === 'crystal' ? 'metal' : 'rock');
    o.g.add(BX(d.r * 2.6, 0.15, d.r * 2.6, capM, 0, 0.075, 0)); o.g.add(BX(d.r * 2.4, 0.15, d.r * 2.4, capM, 0, d.h - 0.075, 0));
    if (mk === 'crystal') o.g.add(M(new THREE.CylinderGeometry(d.r * 0.5, d.r * 0.5, d.h - 0.3, 6), 'glowTeal', 0, d.h / 2, 0));
    o.block.push({ x: 0, y: d.h / 2, z: 0, hx: d.r, hy: d.h / 2, hz: d.r });
    o.snaps.push({ p: [0, 0, 0], n: [0, -1, 0], k: 'bottom', t: [1, 0, 0] }, { p: [0, d.h, 0], n: [0, 1, 0], k: 'top', t: [1, 0, 0] });
    return o;
  },
  stairs(d, mk) {
    const m = MATS[mk], o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    const n = Math.max(2, Math.round(d.h / 0.22)), rise = d.h / n, run = 0.3, L = n * run;
    for (let i = 0; i < n; i++) o.g.add(BX(d.w, rise * (i + 1), run, m.mat, 0, rise * (i + 1) / 2, -L / 2 + run * (i + 0.5)));
    for (const s of [-1, 1]) {
      const st = BX(0.08, 0.12, Math.hypot(L, d.h) + 0.1, m.trim, s * (d.w / 2 + 0.04), d.h / 2 + 0.25, 0); st.rotation.x = Math.atan2(d.h, L); o.g.add(st);
      o.g.add(BX(0.07, 0.9, 0.07, m.trim, s * (d.w / 2 + 0.04), d.h + 0.45, L / 2 - 0.1));
      o.g.add(BX(0.07, 0.9, 0.07, m.trim, s * (d.w / 2 + 0.04), 0.45, -L / 2 + 0.1));
    }
    const ramp = new THREE.Mesh(new THREE.PlaneGeometry(d.w, Math.hypot(L, d.h)), material('holo'));
    ramp.rotation.x = -Math.PI / 2 + Math.atan2(d.h, L); ramp.position.set(0, d.h / 2 + 0.02, 0); ramp.visible = false;
    o.g.add(ramp); o.walk.push(ramp);
    const top = BX(d.w, 0.04, 0.3, m.mat, 0, d.h - 0.02, L / 2 + 0.15); o.g.add(top); o.walk.push(top);
    o.snaps.push({ p: [0, 0, -L / 2], n: [0, 0, -1], k: 'side', t: [1, 0, 0] }, { p: [0, d.h, L / 2 + 0.3], n: [0, 0, 1], k: 'side', t: [1, 0, 0] });
    o.footL = L;
    return o;
  },
  ladder(d) {
    const o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    const h = d.h, run = h * 0.27, L = Math.hypot(h, run), a = -Math.atan2(run, h);
    for (const s of [-1, 1]) o.g.add(M(boxGeo(0.06, L + 0.3, 0.06), 'darkwood', s * 0.26, h / 2 + 0.12, run / 2 - 0.03, a));
    const n = Math.round(L / 0.3);
    for (let i = 1; i <= n; i++) { const t = i / (n + 1); o.g.add(M(boxGeo(0.52, 0.045, 0.045), 'wood', 0, h * t, run * (1 - t), a)); }
    const ramp = new THREE.Mesh(new THREE.PlaneGeometry(0.7, L), material('holo')); ramp.rotation.x = a; ramp.position.set(0, h / 2, run / 2); ramp.visible = false; o.g.add(ramp); o.walk.push(ramp);
    o.snaps.push({ p: [0, 0, 0], n: [0, -1, 0], k: 'bottom', t: [1, 0, 0] });
    return o;
  },
  roof(d, mk) {
    const m = MATS[mk], o = { g: new THREE.Group(), walk: [], block: [], snaps: [] }, rm = m.roof;
    const half = d.d / 2 + 0.25, slope = Math.hypot(half, d.h), ang = Math.atan2(d.h, half);
    for (const s of [-1, 1]) {
      const p = BX(d.w + 0.3, 0.1, slope, rm, 0, d.h / 2, s * half / 2);
      p.rotation.x = s * ang; o.g.add(p); o.walk.push(p);
    }
    o.g.add(BX(d.w + 0.36, 0.14, 0.18, m.trim, 0, d.h + 0.03, 0));
    // gable triangles
    const tri = new THREE.Shape(); tri.moveTo(-d.d / 2, 0); tri.lineTo(d.d / 2, 0); tri.lineTo(0, d.h); tri.lineTo(-d.d / 2, 0);
    const tg = new THREE.ExtrudeGeometry(tri, { depth: 0.12, bevelEnabled: false }); scaleUV(tg, 0.8, 0.8);
    for (const s of [-1, 1]) { const t = M(tg, m.mat, s * (d.w / 2 - 0.06) - 0.06 * (s < 0 ? -1 : 1) * 0, 0, 0, 0, Math.PI / 2, 0); t.position.x = s * d.w / 2 - (s > 0 ? 0.12 : 0); o.g.add(t); }
    o.snaps.push({ p: [0, 0, -d.d / 2], n: [0, -1, 0], k: 'bottom', t: [1, 0, 0] }, { p: [0, 0, d.d / 2], n: [0, -1, 0], k: 'bottom', t: [1, 0, 0] });
    o.shelter = true;
    return o;
  },
  lean(d, mk) {
    const m = MATS[mk], o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    const L = Math.hypot(d.d + 0.3, d.h), ang = Math.atan2(d.h, d.d + 0.3);
    const p = BX(d.w + 0.2, 0.1, L, m.roof, 0, d.h / 2, 0); p.rotation.x = -ang; o.g.add(p); o.walk.push(p);
    o.g.add(BX(d.w + 0.24, 0.12, 0.14, m.trim, 0, d.h, -d.d / 2 - 0.15));
    o.snaps.push({ p: [0, 0, d.d / 2], n: [0, -1, 0], k: 'bottom', t: [1, 0, 0] }, { p: [0, d.h, -d.d / 2], n: [0, -1, 0], k: 'bottom', t: [1, 0, 0] });
    o.shelter = true;
    return o;
  },
  curve(d, mk) {
    const m = MATS[mk], o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    const a = d.a * Math.PI / 180, arc = d.r * a, n = Math.max(3, Math.ceil(arc / 0.45)), t = 0.22;
    for (let i = 0; i < n; i++) {
      const th = -a / 2 + a * (i + 0.5) / n, len = 2 * d.r * Math.sin(a / n / 2) + 0.03;
      const x = d.r * Math.sin(th), z = d.r * Math.cos(th) - d.r;
      const seg = BX(len, d.h, t, m.mat, x, d.h / 2, z, th); o.g.add(seg);
      o.block.push({ x, y: d.h / 2, z, hx: len / 2, hy: d.h / 2, hz: t / 2, yaw: th });
      if (i % 2 === 0 && mk !== 'crystal') o.g.add(BX(0.1, d.h, t + 0.08, m.trim, x, d.h / 2, z, th));
    }
    const cap = new THREE.Mesh(scaleUV(new THREE.TorusGeometry(d.r, 0.08, 4, n * 2, a), arc, 1), material(m.trim));
    cap.rotation.set(Math.PI / 2, 0, Math.PI / 2 - a / 2); cap.position.set(0, d.h, -d.r); cap.scale.z = 1.6; o.g.add(cap);
    for (const s of [-1, 1]) o.snaps.push({ p: [s * d.r * Math.sin(a / 2), 0, d.r * Math.cos(a / 2) - d.r], n: [s * Math.cos(a / 2), 0, -Math.sin(a / 2)], k: 'end' });
    o.snaps.push({ p: [0, 0, 0], n: [0, -1, 0], k: 'bottom', t: [1, 0, 0] });
    return o;
  },
  railing(d, mk) {
    const m = MATS[mk], o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    const tm = mk === 'wood' ? 'darkwood' : m.mat;
    const n = Math.max(2, Math.round(d.w / 0.5) + 1);
    for (let i = 0; i < n; i++) o.g.add(BX(0.07, 0.95, 0.07, tm, -d.w / 2 + d.w * i / (n - 1), 0.475, 0));
    o.g.add(BX(d.w + 0.06, 0.08, 0.1, tm, 0, 0.95, 0)); o.g.add(BX(d.w, 0.05, 0.05, tm, 0, 0.5, 0));
    o.block.push({ x: 0, y: 0.5, z: 0, hx: d.w / 2, hy: 0.5, hz: 0.06 });
    o.snaps.push({ p: [-d.w / 2, 0, 0], n: [-1, 0, 0], k: 'end' }, { p: [d.w / 2, 0, 0], n: [1, 0, 0], k: 'end' }, { p: [0, 0, 0], n: [0, -1, 0], k: 'bottom', t: [1, 0, 0] });
    return o;
  },
  bridge(d, mk) {
    const m = MATS[mk], o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    const deck = mk === 'stone' ? 'stone' : (mk === 'metal' ? 'metal' : 'wood');
    const n = Math.round(d.l / 0.22);
    for (let i = 0; i < n; i++) { const pl = BX(d.w, 0.07, 0.2, deck, 0, -Math.sin(i / (n - 1) * Math.PI) * 0.05, -d.l / 2 + d.l * (i + 0.5) / n); pl.rotation.z = (Math.random() - .5) * 0.04; o.g.add(pl); }
    const walk = BX(d.w, 0.07, d.l, deck, 0, -0.02, 0); walk.visible = false; o.g.add(walk); o.walk.push(walk);
    for (const s of [-1, 1]) {
      for (const e of [-1, 1]) o.g.add(BX(0.09, 1.0, 0.09, m.trim === 'rock' ? 'rock' : 'darkwood', s * d.w / 2, 0.45, e * (d.l / 2 - 0.05)));
      const rope = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(s * d.w / 2, 0.92, -d.l / 2), new THREE.Vector3(s * d.w / 2, 0.75, 0), new THREE.Vector3(s * d.w / 2, 0.92, d.l / 2)), 16, 0.02, 4), material(mk === 'metal' ? 'metal' : 'rope'));
      o.g.add(rope);
      o.block.push({ x: s * (d.w / 2 + 0.03), y: 0.5, z: 0, hx: 0.04, hy: 0.5, hz: d.l / 2 - 0.2 });
    }
    o.snaps.push({ p: [0, 0, -d.l / 2], n: [0, 0, -1], k: 'side', t: [1, 0, 0] }, { p: [0, 0, d.l / 2], n: [0, 0, 1], k: 'side', t: [1, 0, 0] });
    o.ends = [[0, 0, -d.l / 2 + 0.2], [0, 0, d.l / 2 - 0.2]];
    return o;
  },
  soil(d) {
    const o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    const geo = chunkGeometry(d.r, d.r * 1.4, (d.seed || 7), { rimNoise: 0.35, seg: 36, rings: 18 });
    const mesh = M(geo, chunkMaterial()); mesh.userData.soil = true; o.g.add(mesh); o.walk.push(mesh);
    const cl = crystalCluster(3, 0.4, 'teal', 0.5); cl.position.set(0, -d.r * 1.1, 0); cl.rotation.x = Math.PI; o.g.add(cl); o.crystal = cl;
    return o;
  },
  basin(d) {
    const o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    const pts = [[0, 0], [0.3, 0], [0.42, 0.06], [0.46, 0.26], [0.44, 0.36], [0.38, 0.36], [0.36, 0.12], [0, 0.1]].map(p => new THREE.Vector2(p[0], p[1]));
    const g = scaleUV(new THREE.LatheGeometry(pts, 28), 3, 1);
    o.g.add(M(g, 'dirt'));
    o.water = waterDisc(0.37); o.water.position.y = 0.11; o.g.add(o.water);
    o.block.push({ x: 0, y: 0.18, z: 0, hx: 0.42, hy: 0.18, hz: 0.42 });
    o.catchR = 0.38; o.waterY = [0.11, 0.33];
    return o;
  },
  cistern(d) {
    const o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    const pts = [[0, 0], [0.82, 0], [0.86, 0.75], [0.8, 0.8], [0.72, 0.8], [0.7, 0.1], [0, 0.1]].map(p => new THREE.Vector2(p[0], p[1]));
    o.g.add(M(scaleUV(new THREE.LatheGeometry(pts, 32), 4, 1), 'stone'));
    for (let i = 0; i < 3; i++) o.g.add(M(new THREE.TorusGeometry(0.85, 0.03, 4, 32), 'metal', 0, 0.15 + i * 0.28, 0, Math.PI / 2));
    o.water = waterDisc(0.72); o.water.position.y = 0.12; o.g.add(o.water);
    o.block.push({ x: 0, y: 0.4, z: 0, hx: 0.84, hy: 0.4, hz: 0.84 });
    o.catchR = 0.72; o.waterY = [0.12, 0.74];
    return o;
  },
  catcher() {
    const o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    for (const [x, z, h] of [[-0.75, -0.75, 1.9], [0.75, -0.75, 1.9], [-0.75, 0.75, 1.6], [0.75, 0.75, 1.6]]) { o.g.add(BX(0.08, h, 0.08, 'darkwood', x, h / 2, z)); o.block.push({ x, y: h / 2, z, hx: 0.05, hy: h / 2, hz: 0.05 }); }
    const cloth = M(new THREE.ConeGeometry(1.08, 0.55, 4, 1, true), 'cloth', 0, 1.45, 0, Math.PI, Math.PI / 4); cloth.material = material('cloth').clone(); cloth.material.side = THREE.DoubleSide; o.g.add(cloth);
    for (const [x, z] of [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75], [0.75, 0.75]]) o.g.add(M(new THREE.SphereGeometry(0.05, 6, 5), 'rope', x, 1.72, z));
    o.g.add(M(new THREE.CylinderGeometry(0.035, 0.02, 0.16, 6), 'darkwood', 0, 1.12, 0));
    o.spout = [0, 1.02, 0];
    return o;
  },
  condenser() {
    const o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2, l = BX(0.05, 2.3, 0.05, 'metal', Math.cos(a) * 0.55, 1.1, Math.sin(a) * 0.55); l.rotation.set(Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22); o.g.add(l); }
    const funnel = M(new THREE.ConeGeometry(0.5, 0.6, 20, 1, true), 'metal', 0, 1.75, 0, Math.PI); funnel.material = material('metal'); o.g.add(funnel);
    for (let i = 0; i < 4; i++) o.g.add(M(new THREE.TorusGeometry(0.32 - i * 0.04, 0.025, 6, 24), 'woodTrim', 0, 2.15 + i * 0.09, 0, Math.PI / 2));
    const cr = crystalCluster(3, 0.35, 'teal', 0.3); cr.position.y = 2.5; o.g.add(cr); o.crystal = cr;
    o.g.add(M(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 6), 'metal', 0, 1.3, 0));
    o.spout = [0, 1.08, 0];
    o.block.push({ x: 0, y: 1.7, z: 0, hx: 0.25, hy: 0.7, hz: 0.25 });
    return o;
  },
  spring() {
    const o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4, l = BX(0.09, 2.0, 0.09, 'stone', Math.cos(a) * 0.5, 1.0, Math.sin(a) * 0.5); l.rotation.set(Math.sin(a) * 0.15, 0, -Math.cos(a) * 0.15); o.g.add(l); }
    o.g.add(M(new THREE.TorusGeometry(0.42, 0.06, 8, 24), 'stone', 0, 1.95, 0, Math.PI / 2));
    const cr = crystalCluster(6, 0.6, 'teal', 0.35); cr.position.y = 1.95; o.g.add(cr); o.crystal = cr; o.spin = cr;
    const lip = M(new THREE.ConeGeometry(0.16, 0.35, 10, 1, true), 'crystal', 0, 1.35, 0, Math.PI); o.g.add(lip);
    o.spout = [0, 1.12, 0]; o.lampPos = [0, 1.6, 0]; o.lampPower = 0.8;
    o.block.push({ x: 0, y: 1.6, z: 0, hx: 0.3, hy: 0.6, hz: 0.3 });
    return o;
  },
  wellspring() {
    const o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2, l = M(new THREE.CylinderGeometry(0.08, 0.12, 3.4, 8), 'metal', Math.cos(a) * 0.75, 1.7, Math.sin(a) * 0.75); l.rotation.set(Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12); o.g.add(l); }
    const rings = new THREE.Group(); for (let i = 0; i < 5; i++) rings.add(M(new THREE.TorusGeometry(0.6 - i * 0.06, 0.03, 6, 32), 'metal', 0, 2.3 + i * 0.16, 0, Math.PI / 2)); o.g.add(rings); o.spin = rings;
    const cr = crystalCluster(9, 1.0, 'teal', 0.45); cr.position.y = 3.2; o.g.add(cr); o.crystal = cr;
    const col = M(new THREE.CylinderGeometry(0.07, 0.07, 1.3, 10), 'water', 0, 1.65, 0); o.g.add(col); o.stream = col;
    o.spout = [0, 1.0, 0]; o.lampPos = [0, 2.6, 0]; o.lampPower = 1.4;
    o.block.push({ x: 0, y: 2.4, z: 0, hx: 0.35, hy: 1.0, hz: 0.35 });
    return o;
  },
  tank() {
    const o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    o.g.add(M(scaleUV(new THREE.CylinderGeometry(1.0, 1.05, 1.1, 20, 1, true), 4, 1), 'stone', 0, 0.55, 0));
    o.g.items = null; const inner = M(new THREE.CylinderGeometry(0.96, 0.96, 0.08, 20), 'stone', 0, 0.06, 0); o.g.add(inner);
    for (const y of [0.2, 0.85]) o.g.add(M(new THREE.TorusGeometry(1.04, 0.04, 6, 32), 'metal', 0, y, 0, Math.PI / 2));
    const w = M(new THREE.CylinderGeometry(0.95, 0.95, 0.04, 20), 'water', 0, 0.12, 0); o.g.add(w); o.water = w; o.waterY = [0.12, 1.02]; o.catchR = 0.9;
    o.block.push({ x: 0, y: 0.55, z: 0, hx: 0.95, hy: 0.55, hz: 0.95 });
    return o;
  },
  planter() {
    const o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    o.g.add(BX(1.5, 0.34, 0.08, 'darkwood', 0, 0.17, 0.36)); o.g.add(BX(1.5, 0.34, 0.08, 'darkwood', 0, 0.17, -0.36));
    o.g.add(BX(0.08, 0.34, 0.8, 'darkwood', 0.71, 0.17, 0)); o.g.add(BX(0.08, 0.34, 0.8, 'darkwood', -0.71, 0.17, 0));
    const s = BX(1.36, 0.28, 0.66, 'soil', 0, 0.14, 0); o.g.add(s); o.soilMesh = s;
    o.block.push({ x: 0, y: 0.17, z: 0, hx: 0.76, hy: 0.17, hz: 0.4 });
    o.slots = [[-0.4, 0.28, 0], [0.4, 0.28, 0]]; o.catchR = 0.8;
    return o;
  },
  workbench() {
    const o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    o.g.add(BX(1.6, 0.1, 0.75, 'wood', 0, 0.86, 0));
    for (const x of [-0.7, 0.7]) for (const z of [-0.3, 0.3]) o.g.add(BX(0.09, 0.82, 0.09, 'darkwood', x, 0.41, z));
    o.g.add(BX(1.4, 0.06, 0.6, 'darkwood', 0, 0.25, 0));
    o.g.add(BX(0.25, 0.14, 0.18, 'metal', 0.6, 0.98, 0.22)); o.g.add(BX(0.3, 0.05, 0.08, 'woodTrim', -0.3, 0.94, 0.1, 0.4));
    o.g.add(M(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 8), 'rock', -0.55, 0.98, -0.15, 0, 0, Math.PI / 2));
    o.g.add(BX(0.45, 0.04, 0.3, 'wood', 0.1, 0.93, -0.15, 0.2));
    o.block.push({ x: 0, y: 0.45, z: 0, hx: 0.8, hy: 0.45, hz: 0.38 });
    o.spots = [[0, 0, 0.75, Math.PI]];
    return o;
  },
  desk() {
    const o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    o.g.add(BX(1.4, 0.08, 0.7, 'darkwood', 0, 0.78, 0));
    for (const x of [-0.62, 0.62]) o.g.add(BX(0.12, 0.74, 0.64, 'darkwood', x, 0.37, 0));
    const cols = [0x6b2f2a, 0x2a4a6b, 0x4a6b2a, 0x6b5a2a];
    for (let i = 0; i < 4; i++) { const b = BX(0.06, 0.24, 0.18, new THREE.MeshStandardMaterial({ color: cols[i], roughness: .8 }), -0.55 + i * 0.07, 0.94, -0.2); o.g.add(b); }
    o.g.add(BX(0.4, 0.01, 0.3, 'cloth', 0.05, 0.825, 0.05, 0.2));
    o.g.add(M(new THREE.CylinderGeometry(0.06, 0.1, 0.12, 10), 'metal', 0.45, 0.88, -0.1));
    const orb = M(new THREE.IcosahedronGeometry(0.11, 2), 'glowTeal', 0.45, 1.03, -0.1); o.g.add(orb); o.orb = orb;
    o.block.push({ x: 0, y: 0.4, z: 0, hx: 0.7, hy: 0.4, hz: 0.35 });
    o.spots = [[0, 0, 0.7, Math.PI]];
    return o;
  },
  bedroll() {
    const o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    o.g.add(BX(0.8, 0.07, 1.9, 'cloth', 0, 0.035, 0));
    o.g.add(M(new THREE.CylinderGeometry(0.11, 0.11, 0.8, 12), 'clothTeal', 0, 0.11, 0.85, 0, 0, Math.PI / 2));
    o.g.add(BX(0.45, 0.1, 0.25, 'cloth', 0, 0.1, -0.75));
    o.spots = [[0, 0.06, 0.1, 0]];
    return o;
  },
  bed() {
    const o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    o.g.add(BX(1.0, 0.3, 2.1, 'darkwood', 0, 0.25, 0)); o.g.add(BX(1.0, 0.75, 0.08, 'darkwood', 0, 0.45, -1.06));
    o.g.add(BX(0.92, 0.16, 1.95, 'cloth', 0, 0.48, 0.02)); o.g.add(BX(0.94, 0.06, 1.3, 'clothRed', 0, 0.58, 0.32));
    o.g.add(BX(0.5, 0.1, 0.3, 'cloth', 0, 0.62, -0.78));
    o.block.push({ x: 0, y: 0.3, z: 0, hx: 0.5, hy: 0.3, hz: 1.05 });
    o.spots = [[0, 0.56, 0.1, 0]];
    return o;
  },
  crate() {
    const o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    const c = BX(0.9, 0.7, 0.7, 'wood', 0, 0.35, 0); o.g.add(c); o.walk.push(c);
    for (const y of [0.06, 0.64]) o.g.add(BX(0.94, 0.08, 0.74, 'darkwood', 0, y, 0));
    for (const x of [-0.43, 0.43]) o.g.add(BX(0.06, 0.7, 0.74, 'darkwood', x, 0.35, 0));
    o.block.push({ x: 0, y: 0.35, z: 0, hx: 0.46, hy: 0.35, hz: 0.36 });
    return o;
  },
  table() {
    const o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    o.g.add(M(scaleUV(new THREE.CylinderGeometry(1.0, 1.0, 0.08, 32), 2, 2), 'wood', 0, 0.76, 0));
    o.g.add(M(new THREE.CylinderGeometry(0.12, 0.3, 0.72, 12), 'darkwood', 0, 0.36, 0));
    o.spots = [];
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2, x = Math.sin(a) * 1.45, z = Math.cos(a) * 1.45;
      o.g.add(M(new THREE.CylinderGeometry(0.2, 0.18, 0.44, 12), 'darkwood', x, 0.22, z));
      o.spots.push([x, 0, z, a + Math.PI]);
    }
    o.g.add(M(new THREE.IcosahedronGeometry(0.08, 1), 'glowTeal', 0, 0.88, 0));
    o.block.push({ x: 0, y: 0.4, z: 0, hx: 0.95, hy: 0.4, hz: 0.95 });
    return o;
  },
  campfire() {
    const o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, s = M(new THREE.DodecahedronGeometry(0.11 + (i % 3) * 0.02, 0), 'rock', Math.cos(a) * 0.42, 0.07, Math.sin(a) * 0.42, a, a * 2, 0); o.g.add(s); }
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4; o.g.add(M(new THREE.CylinderGeometry(0.045, 0.055, 0.62, 6), 'bark', Math.cos(a) * 0.12, 0.2, Math.sin(a) * 0.12, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9)); }
    o.flame = flameMesh(0.5); o.flame.position.y = 0.16; o.g.add(o.flame);
    o.lampPos = [0, 0.55, 0]; o.lampPower = 3.4; o.fire = true;
    o.block.push({ x: 0, y: 0.15, z: 0, hx: 0.3, hy: 0.15, hz: 0.3 });
    o.spots = [[0, 0, 1.0, Math.PI], [1.0, 0, 0, -Math.PI / 2], [-1.0, 0, 0, Math.PI / 2]];
    return o;
  },
  torch() {
    const o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    o.g.add(BX(0.08, 1.6, 0.08, 'darkwood', 0, 0.8, 0));
    o.g.add(M(new THREE.CylinderGeometry(0.08, 0.06, 0.2, 8), 'rope', 0, 1.62, 0));
    o.flame = flameMesh(0.26); o.flame.position.y = 1.7; o.g.add(o.flame);
    o.lampPos = [0, 1.85, 0]; o.lampPower = 2.0; o.fire = true;
    o.snaps.push({ p: [0, 0, 0], n: [0, -1, 0], k: 'bottom', t: [1, 0, 0] });
    return o;
  },
  lantern() {
    const o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    o.g.add(BX(0.12, 2.2, 0.12, 'darkwood', 0, 1.1, 0)); o.g.add(BX(0.6, 0.08, 0.08, 'darkwood', 0.25, 2.1, 0));
    o.g.add(M(new THREE.CylinderGeometry(0.004, 0.004, 0.2, 4), 'metal', 0.5, 1.98, 0));
    const cage = M(new THREE.CylinderGeometry(0.09, 0.12, 0.26, 6, 1, true), 'metal', 0.5, 1.78, 0); cage.material = material('metal'); o.g.add(cage);
    const lamp = M(new THREE.IcosahedronGeometry(0.07, 1), 'glow', 0.5, 1.78, 0); o.g.add(lamp);
    o.lampPos = [0.5, 1.78, 0];
    o.block.push({ x: 0, y: 1.1, z: 0, hx: 0.08, hy: 1.1, hz: 0.08 });
    return o;
  },
  field() {
    const o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    o.g.add(M(scaleUV(new THREE.CylinderGeometry(0.5, 0.62, 0.4, 10), 3, 1), 'stone', 0, 0.2, 0));
    o.g.add(M(scaleUV(new THREE.CylinderGeometry(0.2, 0.3, 0.7, 10), 1, 1), 'stone', 0, 0.75, 0));
    for (let i = 0; i < 4; i++) o.g.add(M(new THREE.TorusGeometry(0.24, 0.035, 6, 20), 'rope', 0, 0.5 + i * 0.13, 0, Math.PI / 2));
    const cr = crystalCluster(4, 0.6, 'teal', 0.25); cr.position.y = 1.1; o.g.add(cr); o.crystal = cr;
    o.rings = [];
    for (let i = 0; i < 2; i++) { const r = M(new THREE.TorusGeometry(0.62 + i * 0.14, 0.03, 6, 40), 'metal', 0, 1.45, 0, 0.6 + i * 0.9, 0, 0); o.g.add(r); o.rings.push(r); }
    const ring = new THREE.Mesh(new THREE.RingGeometry(6.9, 7, 96), new THREE.MeshBasicMaterial({ color: 0x63f0dc, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; ring.raycast = () => {}; o.g.add(ring); o.rangeRing = ring;
    o.block.push({ x: 0, y: 0.6, z: 0, hx: 0.5, hy: 0.6, hz: 0.5 });
    o.spots = [[0, 0, 1.0, Math.PI]];
    return o;
  },
  grower() {
    const o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    o.g.add(M(scaleUV(new THREE.CylinderGeometry(0.62, 0.72, 0.35, 12), 3, 1), 'stone', 0, 0.175, 0));
    o.g.add(M(scaleUV(new THREE.CylinderGeometry(0.5, 0.55, 0.12, 12), 2, 1), 'rock', 0, 0.41, 0));
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; o.g.add(M(new THREE.CylinderGeometry(0.05, 0.07, 1.25, 6), 'metal', Math.cos(a) * 0.52, 0.95, Math.sin(a) * 0.52, Math.sin(a) * 0.15, 0, -Math.cos(a) * 0.15)); }
    const coil = new THREE.Group(); for (let i = 0; i < 4; i++) coil.add(M(new THREE.TorusGeometry(0.42 - i * 0.04, 0.025, 6, 30), 'metal', 0, 1.25 + i * 0.09, 0, Math.PI / 2)); o.g.add(coil); o.coil = coil;
    const cr = crystalCluster(6, 0.75, 'teal', 0.35); cr.position.y = 0.46; o.g.add(cr); o.crystal = cr; o.grow = cr;
    o.lampPos = [0, 0.9, 0]; o.lampPower = 0.6;
    o.block.push({ x: 0, y: 0.6, z: 0, hx: 0.6, hy: 0.6, hz: 0.6 });
    o.spots = [[0, 0, 1.0, Math.PI]];
    return o;
  },
  mushbox() {
    const o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    const log = M(new THREE.CylinderGeometry(0.28, 0.32, 1.5, 10), 'bark', 0, 0.3, 0, 0, 0, Math.PI / 2); o.g.add(log);
    o.g.add(BX(1.6, 0.12, 0.7, 'darkwood', 0, 0.06, 0));
    const caps = new THREE.Group(), capM = new THREE.MeshStandardMaterial({ color: 0xd8c8b0, roughness: 0.8, emissive: 0x2a6a60, emissiveIntensity: 0.25 });
    for (let i = 0; i < 7; i++) { const c = new THREE.Group(); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.14, 6), capM); st.position.y = 0.07; const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), capM); cap.position.y = 0.13; c.add(st, cap); c.position.set(-0.6 + i * 0.2, 0.55 + Math.sin(i * 2) * 0.03, Math.sin(i * 1.7) * 0.12); c.rotation.z = Math.sin(i) * 0.3; caps.add(c); }
    o.g.add(caps); o.grow = caps;
    o.block.push({ x: 0, y: 0.35, z: 0, hx: 0.8, hy: 0.35, hz: 0.35 });
    return o;
  },
  algae() {
    const o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    o.g.add(BX(1.4, 0.55, 1.0, 'stone', 0, 0.275, 0));
    const w = M(new THREE.PlaneGeometry(1.2, 0.8), new THREE.MeshStandardMaterial({ color: 0x1f6a58, roughness: 0.3, emissive: 0x2fd08a, emissiveIntensity: 0.4 }), 0, 0.56, 0, -Math.PI / 2); o.g.add(w); o.grow = w;
    const cr = crystalCluster(3, 0.35, 'teal', 0.25); cr.position.set(0.55, 0.55, 0.35); o.g.add(cr); o.crystal = cr;
    o.block.push({ x: 0, y: 0.3, z: 0, hx: 0.7, hy: 0.3, hz: 0.5 });
    return o;
  },
  greenhouse() {
    const o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    const glass = new THREE.MeshStandardMaterial({ color: 0xcff6ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
    for (const [x, z] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) o.g.add(BX(0.08, 2.0, 0.08, 'woodTrim', x, 1.0, z));
    for (const [x, z, w, d] of [[0, -1.2, 2.4, 0.02], [0, 1.2, 2.4, 0.02], [-1.2, 0, 0.02, 2.4], [1.2, 0, 0.02, 2.4]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(w, 1.9, d), glass); p.position.set(x, 1.0, z); o.g.add(p); }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.75, 0.9, 4, 1, true), glass); roof.position.y = 2.45; roof.rotation.y = Math.PI / 4; o.g.add(roof);
    o.g.add(BX(2.2, 0.3, 0.7, 'darkwood', 0, 0.15, -0.6)); o.g.add(BX(2.2, 0.3, 0.7, 'darkwood', 0, 0.15, 0.6));
    const plants = new THREE.Group();
    for (let i = 0; i < 10; i++) { const p = M(new THREE.IcosahedronGeometry(0.22, 0), 'leaf', -0.9 + (i % 5) * 0.45, 0.45, i < 5 ? -0.6 : 0.6); plants.add(p); }
    o.g.add(plants); o.grow = plants;
    const cr = crystalCluster(4, 0.5, 'teal', 0.3); cr.position.y = 2.9; o.g.add(cr); o.crystal = cr;
    o.lampPos = [0, 1.8, 0]; o.lampPower = 1.2;
    o.block.push({ x: 0, y: 1.0, z: 0, hx: 1.2, hy: 1.0, hz: 1.2 });
    return o;
  },
  skiff() {
    const o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    const hull = M(new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 'darkwood', 0, 0.95, 0); hull.scale.set(1.3, 0.95, 3.0); o.g.add(hull);
    for (let i = 0; i < 3; i++) { const b = M(new THREE.TorusGeometry(1, 0.035, 6, 48), 'metal', 0, 0.95 - 0.28 * (i + 1), 0, Math.PI / 2); const k = Math.sqrt(1 - Math.pow(0.28 * (i + 1) / 0.95, 2)); b.scale.set(1.3 * k, 3.0 * k, 1); o.g.add(b); }
    const deck = M(new THREE.CylinderGeometry(1, 1, 0.08, 32), 'wood', 0, 0.95, 0); deck.scale.set(1.24, 1, 2.92); o.g.add(deck); o.walk.push(deck);
    const rail = M(new THREE.TorusGeometry(1, 0.04, 6, 56), 'darkwood', 0, 1.55, 0, Math.PI / 2); rail.scale.set(1.2, 2.86, 1); o.g.add(rail);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; if (Math.abs(Math.cos(a) * 2.86 + 2.2) < 0.5 && Math.abs(Math.sin(a)) > 0.3) continue; o.g.add(M(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 6), 'darkwood', Math.sin(a) * 1.2, 1.25, Math.cos(a) * 2.86)); }
    o.g.add(M(new THREE.CylinderGeometry(0.07, 0.09, 3.6, 8), 'darkwood', 0, 2.75, 0.5));
    o.g.add(M(new THREE.CylinderGeometry(0.04, 0.04, 2.0, 6), 'darkwood', 0, 4.0, 0.5, 0, 0, Math.PI / 2));
    const sailG = new THREE.PlaneGeometry(1.9, 2.3, 8, 8); const sp = sailG.attributes.position; for (let i = 0; i < sp.count; i++) sp.setZ(i, (1 - Math.pow(sp.getX(i) / 0.95, 2)) * 0.25);
    const sail = M(sailG, 'clothTeal', 0, 2.8, 0.58); sail.material = sail.material.clone(); sail.material.side = THREE.DoubleSide; o.g.add(sail); o.sail = sail;
    o.g.add(M(new THREE.CylinderGeometry(0.08, 0.1, 0.9, 8), 'darkwood', 0, 1.4, -2.0));
    const wheel = M(new THREE.TorusGeometry(0.32, 0.03, 6, 20), 'darkwood', 0, 1.9, -2.0); o.g.add(wheel); o.wheel = wheel;
    for (let i = 0; i < 4; i++) wheel.add(M(new THREE.CylinderGeometry(0.015, 0.015, 0.8, 4), 'darkwood', 0, 0, 0, 0, 0, i * Math.PI / 4));
    const core = crystalCluster(5, 0.55, 'teal', 0.3); core.position.set(0, 1.0, -1.1); o.g.add(core); o.crystal = core;
    o.keel = [];
    for (let i = 0; i < 3; i++) { const c = crystalCluster(2, 0.45, 'teal', 0.2); c.rotation.x = Math.PI; c.position.set(0, 0.18, -1.4 + i * 1.4); o.g.add(c); o.keel.push(c); }
    o.helm = [0, 0.99, -2.5]; o.spots = [[0, 0.99, -2.5, 0]];
    return o;
  },
  pylon() {
    const o = { g: new THREE.Group(), walk: [], block: [], snaps: [] };
    o.g.add(M(scaleUV(new THREE.CylinderGeometry(0.45, 0.6, 0.5, 8), 3, 1), 'stone', 0, 0.25, 0));
    o.g.add(M(scaleUV(new THREE.CylinderGeometry(0.16, 0.24, 1.6, 8), 1, 2), 'stone', 0, 1.3, 0));
    for (let i = 0; i < 3; i++) o.g.add(M(new THREE.TorusGeometry(0.32 - i * 0.05, 0.03, 6, 24), 'metal', 0, 1.0 + i * 0.4, 0, Math.PI / 2));
    const cr = crystalCluster(5, 0.75, 'teal', 0.35); cr.position.y = 2.05; o.g.add(cr); o.crystal = cr;
    o.block.push({ x: 0, y: 1, z: 0, hx: 0.45, hy: 1, hz: 0.45 });
    o.spots = [[0, 0, 0.9, Math.PI]];
    return o;
  },
  ward() {
    const o = BUILDERS.pylon();
    o.g.children[o.g.children.length - 1].visible = false;
    const cr = crystalCluster(7, 1.1, 'violet', 0.3); cr.position.y = 2.05; o.g.add(cr); o.crystal = cr;
    o.g.add(M(new THREE.TorusGeometry(0.75, 0.04, 6, 40), 'metal', 0, 2.6, 0, Math.PI / 2));
    return o;
  },
};
function edgeSnaps(o, w, d, h) {
  o.snaps.push(
    { p: [w / 2, 0, 0], n: [1, 0, 0], k: 'side', t: [0, 0, 1] }, { p: [-w / 2, 0, 0], n: [-1, 0, 0], k: 'side', t: [0, 0, 1] },
    { p: [0, 0, d / 2], n: [0, 0, 1], k: 'side', t: [1, 0, 0] }, { p: [0, 0, -d / 2], n: [0, 0, -1], k: 'side', t: [1, 0, 0] },
    { p: [w / 2, h, 0], n: [0, 1, 0], k: 'edge', t: [0, 0, 1] }, { p: [-w / 2, h, 0], n: [0, 1, 0], k: 'edge', t: [0, 0, 1] },
    { p: [0, h, d / 2], n: [0, 1, 0], k: 'edge', t: [1, 0, 0] }, { p: [0, h, -d / 2], n: [0, 1, 0], k: 'edge', t: [1, 0, 0] },
    { p: [w / 2, h, d / 2], n: [0, 1, 0], k: 'corner' }, { p: [-w / 2, h, d / 2], n: [0, 1, 0], k: 'corner' },
    { p: [w / 2, h, -d / 2], n: [0, 1, 0], k: 'corner' }, { p: [-w / 2, h, -d / 2], n: [0, 1, 0], k: 'corner' });
}
// 불꽃: 겹친 원뿔 세 개가 일렁인다
function flameMesh(s) {
  const g = new THREE.Group();
  [[0xff5a1a, 1, 0.9], [0xffa030, 0.7, 0.95], [0xffe680, 0.42, 1]].forEach(([c, k, o], i) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(s * 0.42 * k, s * 1.5 * k, 7), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    m.position.y = s * 0.75 * k; m.raycast = () => {}; m.userData.ph = i * 1.7; g.add(m);
  });
  return g;
}
function waterDisc(r) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 32), material('water'));
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return m;
}

// ---------------------------------------------------------------------------
let NEXT_ID = 1;
export class Piece {
  constructor(sys, type, mk, dims, pos, yaw, tilt = 0, built = 0, data = {}) {
    this.sys = sys; this.id = data.id || NEXT_ID++; NEXT_ID = Math.max(NEXT_ID, this.id + 1);
    this.type = type; this.def = PIECES[type]; this.mat = mk; this.dims = Object.assign({}, dims);
    this.pos = pos.clone(); this.yaw = yaw; this.tilt = tilt; this.built = built;
    this.data = data; delete this.data.id;
    if (this.def.use === 'water' && this.data.water === undefined) this.data.water = 0;
    if (type === 'soil' && !this.dims.seed) this.dims.seed = (Math.random() * 1000) | 0;
    const o = BUILDERS[type](this.dims, mk);
    this.o = o; this.group = new THREE.Group(); this.group.add(o.g);
    this.group.position.copy(pos); this.group.rotation.set(tilt, yaw, 0, 'YXZ');
    this.group.userData.piece = this;
    o.g.traverse(m => { if (m.isMesh) m.userData.piece = this; });
    sys.G.scene.add(this.group);
    this.group.updateMatrixWorld(true);
    this.box = new THREE.Box3().setFromObject(this.group);
    this.occupied = {};
    if (this.built < 1) this.makeSite(); else this.finish(true);
  }
  get complete() { return this.built >= 1; }
  worldPoint(p) { return new THREE.Vector3(...p).applyMatrix4(this.group.matrixWorld); }
  worldDir(n) { return new THREE.Vector3(...n).applyQuaternion(this.group.quaternion); }
  blockers() {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    return this.o.block.map(b => ({
      cx: this.pos.x + b.x * c + b.z * s, cy: this.pos.y + b.y, cz: this.pos.z - b.x * s + b.z * c,
      hx: b.hx, hy: b.hy, hz: b.hz, yaw: this.yaw + (b.yaw || 0), cos: Math.cos(this.yaw + (b.yaw || 0)), sin: Math.sin(this.yaw + (b.yaw || 0)), owner: this,
    }));
  }
  makeSite() {
    const y0 = this.box.min.y, y1 = this.box.max.y;
    this.siteY = [y0, y1];
    this.planeLow = new THREE.Plane(new THREE.Vector3(0, -1, 0), y0);
    this.planeHigh = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y0);
    const holo = material('holo').clone(); holo.clippingPlanes = [this.planeHigh]; this.holo = holo;
    this.siteMats = new Map();
    this.ghosts = [];
    this.o.g.traverse(m => {
      if (!m.isMesh || m.userData.ghost) return;
      m.userData.realMat = m.material;
      if (!this.siteMats.has(m.material)) { const c = m.material.clone(); c.clippingPlanes = [this.planeLow]; c.clipShadows = true; this.siteMats.set(m.material, c); }
      m.material = this.siteMats.get(m.material);
      if (m.visible) { const gm = new THREE.Mesh(m.geometry, holo); gm.userData.ghost = true; gm.raycast = () => {}; m.add(gm); this.ghosts.push(gm); }
    });
    // scaffold poles
    this.scaffold = new THREE.Group();
    const bw = this.box.max.x - this.box.min.x, bd = this.box.max.z - this.box.min.z, cx = (this.box.max.x + this.box.min.x) / 2, cz = (this.box.max.z + this.box.min.z) / 2, h = y1 - y0;
    if (h > 0.6) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, h + 0.2, 5), material('darkwood'));
      p.position.set(cx + sx * (bw / 2 + 0.1), y0 + h / 2, cz + sz * (bd / 2 + 0.1)); this.scaffold.add(p);
    }
    this.sys.G.scene.add(this.scaffold);
    this.setProgress(this.built);
  }
  setProgress(b) {
    this.built = Math.min(1, b);
    if (this.planeLow) {
      const y = this.siteY[0] + (this.siteY[1] - this.siteY[0]) * this.built;
      this.planeLow.constant = y + 0.001; this.planeHigh.constant = -y;
    }
    if (this.built >= 1 && this.planeLow) this.finish();
  }
  work(amount) { if (this.complete) return; this.setProgress(this.built + amount / (this.def.time || 3)); }
  finish(silent) {
    if (this.planeLow) {
      this.o.g.traverse(m => { if (m.isMesh && m.userData.realMat) { m.material = m.userData.realMat; delete m.userData.realMat; } });
      this.ghosts.forEach(g => g.parent.remove(g)); this.ghosts = [];
      this.siteMats.forEach(m => m.dispose()); this.holo.dispose();
      this.sys.G.scene.remove(this.scaffold); this.planeLow = null;
    }
    this.built = 1;
    const W = this.sys.G.world;
    for (const m of this.o.walk) { m.userData.owner = this; m.userData.walkable = true; if (this.type === 'soil') m.userData.soil = true; W.addWalkable(m); }
    for (const b of this.blockers()) W.addBlocker(b);
    if (this.o.lampPos) {
      this.lampPower = this.o.lampPower || 2.2; this.lampI = this.lampPower; // 실제 빛은 BuildSystem의 빛 묶음에서 가까운 것부터 나눠 준다
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffb860, transparent: true, opacity: .14, blending: THREE.AdditiveBlending, depthWrite: false }));
      halo.position.set(...this.o.lampPos); halo.scale.set(0.45, 0.45, 1); this.o.g.add(halo);
    }
    if (this.o.crystal && this.o.crystal.userData.mat) this.sys.G.island.crystals.push(this.o.crystal);
    if (this.type === 'field') { // 자기장 방벽: 반구 모양의 돔
      if (this.data.charge === undefined) this.data.charge = 100;
      this.o.rangeRing.material.opacity = 0.32;
      const u = this.domeU = { time: { value: 0 }, power: { value: 0 }, inside: { value: 1 }, hit: { value: new THREE.Vector3(0, 1, 0) }, hitT: { value: 9 } };
      const dome = new THREE.Mesh(new THREE.SphereGeometry(this.def.range, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.ShaderMaterial({
        uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
        vertexShader: `varying vec3 vN; varying vec3 vW; varying vec3 vL; void main(){ vL = normalize(position); vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
        fragmentShader: `varying vec3 vN; varying vec3 vW; varying vec3 vL; uniform float time, power, hitT, inside; uniform vec3 hit;
          vec2 hx(vec2 p){ vec2 r=vec2(1.,1.73); vec2 h=r*.5; vec2 a=mod(p,r)-h; vec2 b=mod(p-h,r)-h; return dot(a,a)<dot(b,b)?a:b; }
          void main(){
            vec3 v = normalize(cameraPosition - vW); float fr = pow(1. - abs(dot(normalize(vN), v)), 2.2);
            vec2 uv = vec2(atan(vL.z, vL.x)*9., vL.y*15.); vec2 g = hx(uv); vec2 q = abs(g);
            float line = smoothstep(.06, .0, abs(.5 - max(dot(q, normalize(vec2(1.,1.73))), q.x)));
            float sweep = .6 + .4*sin(vL.y*14. - time*2.);
            float d = distance(vL, hit); float rip = smoothstep(.12, .0, abs(d - hitT*1.6)) * max(0., 1. - hitT*1.2);
            float rim = smoothstep(.06, .0, vL.y) * .5; float a = ((fr*fr*.18 + line*.32*sweep + rim) * power) * inside + rip*1.4;
            vec3 c = mix(vec3(.25,.95,.9), vec3(.65,.5,1.), fr) + rip*vec3(.6,.6,1.);
            gl_FragColor = vec4(c, a);
          }` }));
      dome.raycast = () => {}; dome.frustumCulled = false; this.o.g.add(dome); this.dome = dome; this.setFieldLevel(this.data.lvl || 1);
    }
    if (!silent) this.sys.onFinished(this);
  }
  dispose() {
    const G = this.sys.G;
    G.world.removeOwner(this);
    if (this.o.crystal) { const i = G.island.crystals.indexOf(this.o.crystal); if (i >= 0) G.island.crystals.splice(i, 1); }
    G.scene.remove(this.group); if (this.scaffold) G.scene.remove(this.scaffold);
  }
  // world-space interaction spots for NPC use
  // 번개가 방벽에 부딪혔다
  // 비행선처럼 통째로 움직이는 구조물
  moveTo(pos, yaw, roll = 0, pitch = 0) {
    this.pos.copy(pos); this.yaw = yaw;
    this.group.position.copy(pos); this.group.rotation.set(pitch, yaw, roll, 'YXZ'); this.group.updateMatrixWorld(true);
    this.box.setFromObject(this.group);
  }
  get range() { return this.type === 'field' ? FIELD_R[(this.data.lvl || 1) - 1] : this.def.range; }
  // 자기장 발생기 강화: 방벽 반경이 커진다
  setFieldLevel(l) {
    this.data.lvl = l; const k = this.range / this.def.range;
    if (this.dome) this.dome.scale.setScalar(k);
    if (this.o.rangeRing) this.o.rangeRing.scale.set(k, k, 1);
    if (this.o.crystal) this.o.crystal.scale.setScalar(1 + (l - 1) * 0.22);
    (this.o.rings || []).forEach((r, i) => r.scale.setScalar(1 + (l - 1) * 0.12 + i * 0.02));
  }
  fieldHit(dir) { this.data.charge = Math.max(0, this.data.charge - 5); this.domeU.hit.value.copy(dir); this.domeU.hitT.value = 0; }
  spots() { return (this.o.spots || [[0, 0, 0.8, Math.PI]]).map(s => ({ p: this.worldPoint([s[0], s[1], s[2]]), yaw: this.yaw + s[3] })); }
  get centre() { return this.pos; }
  get sheltered() {
    if (this._shelterT && performance.now() - this._shelterT < 4000) return this._shelter;
    this._shelterT = performance.now();
    const W = this.sys.G.world, top = this.pos.clone(); top.y += 0.8;
    const r = W.castFirst(top, new THREE.Vector3(0, 1, 0), 6, this.sys.solidMeshes().filter(m => m.userData.piece !== this));
    return (this._shelter = !!r);
  }
  update(dt, t) {
    const o = this.o;
    if (o.water && this.def.cap) {
      const k = Math.min(1, this.data.water / this.def.cap);
      o.water.visible = this.data.water > 0.2; o.water.position.y = o.waterY[0] + (o.waterY[1] - o.waterY[0]) * k;
      if (o.water.material.normalMap) o.water.material.normalMap.offset.set(t * 0.02, t * 0.013);
    }
    if (o.door && this.complete) {
      let near = false; const p = this.pos;
      for (const a of this.sys.G.agents()) if (a.pos.distanceToSquared(p) < 2.6) { near = true; break; }
      const target = near ? -1.45 : 0; o.door.rotation.y += (target - o.door.rotation.y) * Math.min(1, dt * 5);
    }
    if (this.type === 'field' && this.complete) {
      const Gm = this.sys.G, d = this.data;
      o.rings.forEach((r, i) => { r.rotation.y += dt * (0.8 + i * 0.5) * (d.charge > 0 ? 1 : 0.1); r.rotation.x += dt * 0.3; });
      if (!Gm.storm.active && !(Gm.ui && Gm.ui.modal === 'archive')) d.charge = Math.min(100, d.charge + dt * Gm.time.scale / 180 * 60); // 하루에 60% 저절로 충전
      const want = d.charge > 0 ? 0.45 + Gm.storm.level * 0.55 : 0;
      this.domeU.power.value += (want - this.domeU.power.value) * Math.min(1, dt * 2); this.domeU.time.value = t; this.domeU.hitT.value += dt;
      { const cd = Gm.camera.position.distanceTo(this.pos), want2 = cd < this.range * 0.98 ? 0.4 : 1; this.domeU.inside.value += (want2 - this.domeU.inside.value) * Math.min(1, dt * 3); } // 안에서는 거의 투명하게
    }
    if ((this.type === 'mushbox' || this.type === 'algae' || this.type === 'greenhouse') && this.complete) {
      const Gm = this.sys.G, d = this.data;
      if (!(Gm.ui && Gm.ui.modal === 'archive') && !Gm.meeting.active) {
        const basin = this.type === 'greenhouse' ? null : this.sys.nearest(this.pos, ['basin', 'cistern', 'tank'], p => p.data.water >= 0.05 && p.pos.distanceTo(this.pos) < 4);
        let rate = this.type === 'mushbox' ? (basin ? 12 : 6) : this.type === 'algae' ? (basin ? 18 : 0) : 30; // 하루에 나오는 개수
        rate *= (Gm.flags.fertUntil > Gm.time.day ? 1.6 : 1) * (1 + (Gm.flags.heartLv || 0) * 0.1);
        const g = dt * Gm.time.scale * rate / 180; d.p = (d.p || 0) + g; this.wet = !!basin;
        if (basin) basin.data.water = Math.max(0, basin.data.water - g * (this.type === 'algae' ? 0.5 : 1));
        if (d.p >= 1) { d.p = 0;
          const k = this.type === 'mushbox' ? 'mushroom' : this.type === 'algae' ? 'algae' : ((d.n = (d.n || 0) + 1) % 2 ? 'fruit' : 'tuber');
          Gm.inv.add(k, 1, true); Gm.fx.sparks(this.worldPoint([0, 0.8, 0]), 14);
          if (!Gm.flags['firstFood_' + this.type]) { Gm.flags['firstFood_' + this.type] = true; Gm.ui.toast(`The ${this.def.name} produced its first ${ITEMS_NAME[k]} — it went into storage. From now on it will quietly keep piling up.`, 'Food', 'gold'); }
        }
      }
      if (this.type === 'mushbox') o.grow.children.forEach((c, i) => c.scale.setScalar(0.3 + Math.min(1, (d.p || 0) * 1.3 + (i % 3) * 0.15) * 0.9));
      else if (this.type === 'algae') o.grow.material.emissiveIntensity = 0.2 + (d.p || 0) * 0.6 + Math.sin(t * 2) * 0.05;
      else o.grow.children.forEach((c, i) => c.scale.setScalar(0.6 + ((d.p || 0) * 0.8 + i * 0.07) % 0.7));
    }
    if (this.type === 'grower' && this.complete) {
      const Gm = this.sys.G, d = this.data;
      if (!(Gm.ui && Gm.ui.modal === 'archive') && !Gm.meeting.active) {
        const basin = this.sys.nearest(this.pos, ['basin', 'cistern', 'tank'], p => p.data.water >= 0.05 && p.pos.distanceTo(this.pos) < 4);
        const rate = (basin ? 2 : 1) / 30 * (Gm.flags.goldContacts ? 1.5 : 1) * (1 + (Gm.flags.heartLv || 0) * 0.1); // 하루(180초)에 물 없이 6개, 물이 있으면 12개
        const g = dt * Gm.time.scale * rate; d.p = (d.p || 0) + g; this.wet = !!basin;
        if (basin) basin.data.water = Math.max(0, basin.data.water - g * 2); // 조각 하나에 물 2방울
        if (d.p >= 1) { d.p = 0; Gm.inv.add('crystal', 1); Gm.fx.sparks(this.worldPoint([0, 1.0, 0]), 30); Gm.audio.ui('scan');
          if (this.pos.distanceTo(Gm.player.pos) < 14) Gm.ui.toast('One crystal shard finished growing and went into storage.', 'Crystal Generator'); }
      }
      o.grow.scale.setScalar(0.45 + (d.p || 0) * 0.75); o.coil.rotation.y += dt * (this.wet ? 2.2 : 1.0);
      o.coil.children.forEach((r, i) => r.position.y = 1.25 + i * 0.09 + Math.sin(t * 2 + i) * 0.02);
    }
    if (this.type === 'skiff' && this.complete) {
      const fly = this.sys.G.flight && this.sys.G.flight.ship === this;
      o.sail.rotation.y = Math.sin(t * 0.7) * 0.08; o.keel.forEach((c, i) => { c.rotation.y += dt * (fly ? 2.5 : 0.4); c.position.y = 0.18 + Math.sin(t * 2 + i) * 0.04; });
      if (fly) o.wheel.rotation.z += (this.sys.G.flight.turn * 1.6 - o.wheel.rotation.z) * Math.min(1, dt * 4);
    }
    if (o.orb) { o.orb.rotation.y += dt; o.orb.position.y = 1.03 + Math.sin(t * 2) * 0.02; }
    if (this.lampPower) this.lampI = (this.lampPower || 2.2) * (0.9 + Math.sin(t * 7 + this.id) * 0.07 + Math.sin(t * 13) * 0.05 + (this.o.fire ? Math.sin(t * 23 + this.id) * 0.08 : 0));
    if (o.flame && this.complete) o.flame.children.forEach(m => { m.scale.set(1 + Math.sin(t * 9 + m.userData.ph) * 0.12, 1 + Math.sin(t * 13 + m.userData.ph * 2) * 0.2, 1 + Math.cos(t * 8 + m.userData.ph) * 0.12); m.rotation.y = t * 2 + m.userData.ph; });
    if ((this.type === 'spring' || this.type === 'wellspring') && this.complete && !(this.sys.G.ui && this.sys.G.ui.modal === 'archive')) {
      const Gm = this.sys.G; if (o.spin) o.spin.rotation.y += dt * (this.type === 'wellspring' ? 2.5 : 1.2);
      const k = dt * Gm.time.scale * (Gm.flags.silverFilter ? 1.5 : 1) * (1 + (Gm.flags.heartLv || 0) * 0.1);
      if (this.type === 'spring') { this.data.t = (this.data.t || 0) + k; if (this.data.t > 0.8) { this.data.t = 0; Gm.water.spawnDrop(this.worldPoint(o.spout), 'condenser'); } }
      else { // 아래 물통에 바로 붓는다
        const under = this.sys.nearest(this.pos, ['basin', 'cistern', 'tank'], p => Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z) < 1.2);
        o.stream.visible = !!under;
        if (under) under.data.water = Math.min(under.def.cap, under.data.water + k * 3);
        else { this.data.t = (this.data.t || 0) + k; if (this.data.t > 0.35) { this.data.t = 0; Gm.water.spawnDrop(this.worldPoint(o.spout), 'condenser'); } }
      }
    }
    if ((this.type === 'condenser' || this.type === 'catcher') && this.complete && !(this.sys.G.ui && this.sys.G.ui.modal === 'archive')) {
      const Gm = this.sys.G, rain = Gm.water.raining > 0.05;
      this.data.t = (this.data.t || 0) + dt * Gm.time.scale * (Gm.flags.silverFilter ? 1.5 : 1) * (1 + (Gm.flags.heartLv || 0) * 0.1) * (this.type === 'catcher' ? (rain ? 5 : 1) : (Gm.storm.active ? 2 : 1));
      if (this.data.t > (this.type === 'catcher' ? 10 : 2.6)) { this.data.t = 0; this.sys.G.water.spawnDrop(this.worldPoint(o.spout), 'condenser'); }
    }
  }
  toJSON() { return { id: this.id, type: this.type, mat: this.mat, dims: this.dims, pos: this.pos.toArray(), yaw: this.yaw, tilt: this.tilt, built: this.built, data: this.data }; }
}

// ---------------------------------------------------------------------------
const ITEMS_NAME = { mushroom: 'Void Mushroom', algae: 'Glowmoss', fruit: 'Glowpear', tuber: 'Glowroot' };
export const FIELD_R = [7, 10, 14, 19];
export class BuildSystem {
  constructor(G) {
    this.G = G; this.pieces = []; this.active = false; this.sel = null;
    this.preview = null; this.cfg = { yaw: 0, tilt: 0, lift: 0, snap: true, mat: 'wood', dims: {} };
    this.valid = false; this.reason = '';
    this.prevMats = new Map();
    this.cooldown = 0;
  }
  count(type, completeOnly = true) { return this.pieces.filter(p => p.type === type && (!completeOnly || p.complete)).length; }
  ofType(...types) { return this.pieces.filter(p => types.includes(p.type)); }
  sites() { return this.pieces.filter(p => !p.complete); }
  solidMeshes() {
    const key = this.pieces.length + ':' + this.pieces.filter(p => p.complete).length;
    if (this._solidKey === key) return this._solid;
    const l = []; for (const p of this.pieces) if (p.complete) p.o.g.traverse(m => { if (m.isMesh && m.visible && !m.userData.ghost && m.material && m.material.name !== 'holo' && m.material.name !== 'water' && m.material.opacity > 0.3) l.push(m); });
    this._solidKey = key; return (this._solid = l);
  }
  unlocked(type) { return isUnlocked(this.G, type); }
  matOK(mk) { const r = MATS[mk].req; return !r || this.G.flags.research[r]; }
  cost(type, mk, dims) {
    const d = PIECES[type];
    if (d.fixed) {
      const c = Object.assign({}, d.fixed);
      if (type === 'soil' && dims && dims.r > 1.6) { const f = (dims.r / 1.3) ** 2; c.dirt = Math.ceil(c.dirt * f); c.crystal = Math.ceil(f); }
      return c;
    }
    const D = Object.assign({}, d.dims, dims || {});
    let area = 1;
    if (type === 'foundation') area = D.w * D.d / 4 * (0.6 + D.h);
    else if (type === 'floor') area = D.w * D.d / 4;
    else if (['wall', 'window', 'doorway'].includes(type)) area = D.w * D.h / 4.8;
    else if (type === 'pillar') area = D.h / 2.4 * (D.r / 0.16);
    else if (type === 'stairs') area = D.w * D.h / 1.44;
    else if (type === 'roof' || type === 'lean') area = D.w * D.d / 5.76;
    else if (type === 'curve') area = D.r * D.a * Math.PI / 180 * D.h / 4.8;
    else if (type === 'railing') area = D.w / 2;
    else if (type === 'bridge') area = D.w * D.l / 3.6;
    const item = MATS[mk].item;
    const c = { [item]: Math.max(1, Math.ceil(d.cost * area)) };
    if (type === 'bridge' || type === 'railing') c.cord = Math.max(1, Math.ceil(area * 0.5));
    if (type === 'doorway' || type === 'window') c.wood = (c.wood || 0) + 1;
    return c;
  }
  // ---- placement mode ----------------------------------------------------
  select(type) {
    this.cancel(true);
    const d = PIECES[type];
    this.sel = type; this.active = true;
    this.cfg.dims = Object.assign({}, d.dims);
    if (d.mats && !d.mats.includes(this.cfg.mat)) this.cfg.mat = d.mats[0];
    if (d.mats && !this.matOK(this.cfg.mat)) this.cfg.mat = d.mats.find(m => this.matOK(m)) || 'wood';
    this.cfg.lift = 0; this.cfg.tilt = 0;
    this.rebuildPreview();
    this.G.ui.buildHud(true);
  }
  // 완성된 것을 통째로 들어 옮긴다 (사다리)
  carry(p) {
    if (this.carrying) this.cancel();
    const info = { type: p.type, mat: p.mat, dims: Object.assign({}, p.dims), pos: p.pos.clone(), yaw: p.yaw, tilt: p.tilt };
    p.dispose(); this.pieces.splice(this.pieces.indexOf(p), 1); this.G.emit('removed', p);
    this.select(p.type); this.carrying = info;
    this.cfg.dims = Object.assign({}, info.dims); this.cfg.yaw = info.yaw; this.cfg.mat = info.mat; this.rebuildPreview();
    this.G.ui.toast('Look where you want to move it and click. Scroll to rotate. Right-click to put it back.', `Carry ${PIECES[p.type].name}`);
  }
  cancel(keep) {
    if (this.carrying) { const c = this.carrying; this.carrying = null; this.add(c.type, c.mat, c.dims, c.pos, c.yaw, c.tilt, 1); this.G.ui.toast(`Put the ${PIECES[c.type].name} back where it was.`, 'Building'); }
    if (this.preview) { this.G.scene.remove(this.preview.g); this.preview = null; }
    if (!keep) { this.active = false; this.sel = null; this.G.ui.buildHud(false); }
  }
  rebuildPreview() {
    if (this.preview) this.G.scene.remove(this.preview.g);
    const o = BUILDERS[this.sel](this.cfg.dims, this.cfg.mat);
    o.g.traverse(m => { if (m.isMesh) { m.userData.base = m.material; m.castShadow = false; m.raycast = () => {}; } });
    this.preview = o; this.G.scene.add(o.g); this._lastValid = null;
  }
  previewMat(base, ok) {
    const key = base.uuid + ok;
    if (!this.prevMats.has(key)) {
      const m = base.clone(); m.transparent = true; m.opacity = ok ? 0.62 : 0.5; m.depthWrite = false;
      if (m.emissive) { m.emissive = new THREE.Color(ok ? 0x1a8a7a : 0xa02818); m.emissiveIntensity = ok ? 0.45 : 0.8; }
      this.prevMats.set(key, m);
    }
    return this.prevMats.get(key);
  }
  input(ev) { // ev: {type:'wheel'|'key', delta, code, shift}
    if (!this.active) return false;
    const d = PIECES[this.sel], c = this.cfg;
    if (ev.type === 'wheel') { c.yaw += Math.sign(ev.delta) * (ev.shift ? 3 : 15) * Math.PI / 180; return true; }
    const adj = (i, dir) => {
      const a = d.adj && d.adj[i]; if (!a) return;
      if (this.sel === 'soil' && !(d.adjUnlock && d.adjUnlock(this.G))) { this.G.ui.toast('Bigger foundations need the \'Soil Binding\' research', 'Building', 'red'); return; }
      const max = this.sel === 'soil' ? d.adjMax : a[2];
      c.dims[a[0]] = +(Math.min(max, Math.max(a[1], (c.dims[a[0]] ?? d.dims[a[0]]) + dir * a[3]))).toFixed(3);
      this.rebuildPreview();
    };
    switch (ev.code) {
      case 'KeyR': c.lift = Math.min(6, c.lift + 0.1); return true;
      case 'KeyF': c.lift = Math.max(-2, c.lift - 0.1); return true;
      case 'KeyZ': adj(0, -1); return true; case 'KeyX': adj(0, 1); return true;
      case 'KeyC': adj(1, -1); return true; case 'KeyV': adj(1, 1); return true;
      case 'BracketLeft': adj(2, -1); return true; case 'BracketRight': adj(2, 1); return true;
      case 'KeyY': if (d.tilt) c.tilt = Math.max(-0.6, c.tilt - 0.05); return true;
      case 'KeyH': if (d.tilt) c.tilt = Math.min(0.6, c.tilt + 0.05); return true;
      case 'KeyG': c.snap = !c.snap; this.G.ui.toast(c.snap ? 'Auto-snap on' : 'Free placement', 'Building'); return true;
      case 'KeyT': if (d.mats && !this.carrying) { const ok = d.mats.filter(m => this.matOK(m)); c.mat = ok[(ok.indexOf(c.mat) + 1) % ok.length]; this.rebuildPreview(); } return true;
      case 'Delete': case 'Backspace': this.demolishAimed(); return true;
    }
    return false;
  }
  aimPoint() {
    const G = this.G, cam = G.camera, ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(0, 0), cam); ray.far = 16;
    const objs = G.world.walkables.concat(this.solidMeshes());
    const hits = ray.intersectObjects(objs, false).filter(h => h.point.distanceTo(G.player.pos) < 10);
    if (hits.length) return { p: hits[0].point, n: hits[0].face ? hits[0].face.normal.clone().transformDirection(hits[0].object.matrixWorld) : new THREE.Vector3(0, 1, 0), obj: hits[0].object };
    // nothing solid: project onto the horizontal plane at the player's feet (to build out over the Void)
    const o = ray.ray.origin, d = ray.ray.direction; let k = d.y < -0.05 ? (G.player.pos.y - o.y) / d.y : 7;
    if (k < 0 || k > 12) k = 7;
    const p = o.clone().addScaledVector(d, k); p.y = Math.min(p.y, G.player.pos.y + 1);
    return { p, n: new THREE.Vector3(0, 1, 0), obj: null, air: true };
  }
  localSnaps(o) { return o.snaps || []; }
  update(dt) {
    for (const p of this.pieces) p.update(dt, this.G.time.elapsed);
    this.updateLights(dt);
    if (!this.active || !this.preview) return;
    const G = this.G, c = this.cfg, d = PIECES[this.sel];
    const aim = this.aimPoint();
    let pos = aim.p.clone(), yaw = c.yaw, snapped = false;
    pos.y += c.lift;
    // soil platforms hug the island edge
    if (this.sel === 'soil') {
      const ground = G.world.groundY(pos.x, pos.z, pos.y + 3);
      if (ground !== null) pos.y = ground - 0.02 + c.lift;
    }
    // optional snapping
    if (c.snap && this.sel !== 'soil') {
      const res = this.findSnap(pos, yaw, aim.obj && aim.obj.userData ? aim.obj.userData.piece : null);
      if (res) { pos = res.pos; yaw = res.yaw; snapped = true; }
    }
    const g = this.preview.g;
    g.position.copy(pos); g.rotation.set(c.tilt, yaw, 0, 'YXZ'); g.updateMatrixWorld(true);
    this.cur = { pos, yaw, snapped };
    // validate
    const cost = this.carrying ? {} : this.cost(this.sel, c.mat, c.dims);
    let ok = true, reason = snapped ? 'Can place — will snap into position' : 'Can place';
    if (pos.distanceTo(G.player.pos) > 10) { ok = false; reason = 'Too far away'; }
    else if (!this.supported(pos, yaw, snapped)) { ok = false; reason = this.sel === 'soil' ? 'Must overlap the island\'s edge' : 'Needs something underneath to support it'; }
    else if (this.blocked(pos, yaw)) { ok = false; reason = 'Something is in the way'; }
    else if (!G.inv.has(cost)) {
      ok = false;
      const lack = Object.entries(cost).filter(([k, v]) => (k === 'water' ? G.water.total() : G.inv.get(k)) < v).map(([k, v]) => `${k === 'water' ? 'Water' : ITEMS[k].name} ×${Math.ceil(v - (k === 'water' ? G.water.total() : G.inv.get(k)))}`).join(', ');
      const alt = d.mats ? d.mats.find(m => m !== c.mat && this.matOK(m) && G.inv.has(this.cost(this.sel, m, c.dims))) : null;
      reason = `Not enough materials: need ${lack} more` + (alt ? ` — press T to build it from ${MATS[alt].label} instead` : d.adj ? ' — try Z/C to make it smaller' : '');
    }
    this.valid = ok; this.reason = reason;
    if (this._lastValid !== ok) {
      g.traverse(m => { if (m.isMesh && m.userData.base) m.material = this.previewMat(m.userData.base, ok); });
      this._lastValid = ok;
    }
    G.ui.buildHudUpdate(this, cost);
  }
  // 가까운 건축물에 자동으로 맞춰 붙인다. 벽 옆면을 바라봐도 그 꼭대기에 붙도록 높이 차이는 너그럽게 본다.
  findSnap(pos, yaw, aimed) {
    const S = this.preview.snaps; if (!S.length) return null;
    // 어떤 건축물을 직접 바라보고 있다면 그것에 먼저 붙인다
    if (aimed && aimed.built > 0) { const r = this.snapTo([aimed], pos, yaw, 3.2); if (r) return r; }
    return this.snapTo(this.pieces.filter(p => p.built > 0 && p.pos.distanceTo(pos) < 10), pos, yaw, 1.5);
  }
  snapTo(near, pos, yaw, maxD) {
    const S = this.preview.snaps;
    let best = null, bestD = maxD;
    const q = new THREE.Quaternion(), ang = v => Math.atan2(v.x, v.z);
    // 벽 위에 얹는 바닥·지붕은 이미 지어진 것들이 있는 쪽(집 안쪽)으로 뻗게 한다
    const massOf = p => { let x = 0, z = 0, n = 0; for (const o of this.pieces) if (o !== p && o.built > 0 && o.pos.distanceTo(p.pos) < 5) { x += o.pos.x; z += o.pos.z; n++; } return n ? [x / n, z / n] : null; };
    const tryYaw = (y, ps, tp, mass) => {
      q.setFromEuler(new THREE.Euler(this.cfg.tilt, y, 0, 'YXZ'));
      const cand = tp.clone().sub(new THREE.Vector3(...ps.p).applyQuaternion(q));
      let d = Math.hypot(cand.x - pos.x, cand.z - pos.z, (cand.y - pos.y) * 0.3);
      if (mass) d = d * 0.4 + Math.hypot(cand.x - mass[0], cand.z - mass[1]) * 0.5;
      if (d < bestD) { bestD = d; best = { pos: cand, yaw: y }; }
    };
    for (const p of near) for (const ts of p.o.snaps) {
      const tp = p.worldPoint(ts.p), tn = p.worldDir(ts.n);
      const tt = ts.t ? new THREE.Vector3(...ts.t).applyQuaternion(p.group.quaternion) : null;
      for (const ps of S) {
        if ((ps.k === 'side' || ps.k === 'end') && (ts.k === 'side' || ts.k === 'end')) {
          // 옆면끼리: 서로 마주 보게
          const want = tn.clone().negate(); want.y = 0; if (want.lengthSq() < 0.01) continue;
          tryYaw(ang(want) - ang(new THREE.Vector3(...ps.n)), ps, tp);
        } else if (ps.k === 'side' && ts.k === 'top' && tt && ps.t) {
          // 바닥 가장자리를 벽 꼭대기에 걸친다 (양쪽 방향 모두 시도)
          const y0 = ang(tt) - ang(new THREE.Vector3(...ps.t)), m = massOf(p); tryYaw(y0, ps, tp, m); tryYaw(y0 + Math.PI, ps, tp, m);
        } else if (ps.k === 'bottom' && (ts.k === 'edge' || ts.k === 'top') && tt) {
          // 벽·지붕·기둥의 밑을 가장자리나 벽 꼭대기에 올린다
          const y0 = ps.t ? ang(tt) - ang(new THREE.Vector3(...ps.t)) : yaw;
          if (ts.k === 'top' && this.sel !== 'wall' && this.sel !== 'window' && this.sel !== 'doorway' && this.sel !== 'pillar' && this.sel !== 'railing') { const m = massOf(p); tryYaw(y0, ps, tp, m); tryYaw(y0 + Math.PI, ps, tp, m); }
          else tryYaw(nearestTurn(y0, yaw, Math.PI), ps, tp);
        } else if (ps.k === 'bottom' && ts.k === 'corner') tryYaw(nearestTurn(p.yaw, yaw, Math.PI / 2), ps, tp);
      }
    }
    return best;
  }
  supported(pos, yaw, snapped) {
    const G = this.G, t = this.sel, D = this.cfg.dims;
    if (t === 'soil') {
      // some island ground inside its footprint near the same height, but centre not deep inside
      let touch = 0;
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2, r = D.r * 0.85;
        const h = G.world.ground(pos.x + Math.cos(a) * r, pos.y + 1, pos.z + Math.sin(a) * r, 2);
        if (h && Math.abs(h.point.y - pos.y) < 0.5) touch++;
      }
      return touch >= 1 && touch <= 9;
    }
    if (snapped) return true;
    // 다른 건축물 가까이거나 발밑 어딘가에 땅이 있으면 된다
    if (this.pieces.some(p => p.box.distanceToPoint(pos) < 1.6) || G.world.ground(pos.x, pos.y + 0.6, pos.z, 9)) return true;
    const pts = [[0, 0]];
    const w = (D.w || D.r * 2 || 1) / 2 * 0.8, dd = (D.d || D.l || (t === 'stairs' ? this.preview.footL : 0.3)) / 2 * 0.8;
    if (t === 'bridge') { pts.length = 0; pts.push([0, -D.l / 2 + 0.2], [0, D.l / 2 - 0.2]); }
    else pts.push([w, dd], [-w, dd], [w, -dd], [-w, -dd]);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (const [lx, lz] of pts) {
      const x = pos.x + lx * c + lz * s, z = pos.z - lx * s + lz * c;
      const h = G.world.ground(x, pos.y + 0.35, z, 0.9);
      if (h) return true;
      // also supported by a solid piece beneath (e.g. wall tops, crates)
      const r = G.world.castFirst(new THREE.Vector3(x, pos.y + 0.05, z), new THREE.Vector3(0, -1, 0), 0.6, this.solidMeshes());
      if (r) return true;
    }
    return false;
  }
  // 겹쳐 짓는 것을 허용한다
  blocked(pos, yaw) {
    return false;
    const o = this.preview; if (!o.block.length) return false;
    const c = Math.cos(yaw), s = Math.sin(yaw), P = this.G.player.pos;
    for (const b of o.block) {
      const box = { cx: pos.x + b.x * c + b.z * s, cy: pos.y + b.y, cz: pos.z - b.x * s + b.z * c, hx: b.hx * 0.92, hy: b.hy * 0.95, hz: b.hz * 0.92, yaw: yaw + (b.yaw || 0) };
      box.cos = Math.cos(box.yaw); box.sin = Math.sin(box.yaw);
      if (this.G.world.overlaps(box)) return true;
      const pb = { cx: P.x, cy: P.y + 0.9, cz: P.z, hx: 0.28, hy: 0.9, hz: 0.28, cos: 1, sin: 0 };
      if (Math.abs(box.cy - pb.cy) < box.hy + pb.hy) {
        const dx = P.x - box.cx, dz = P.z - box.cz, lx = dx * box.cos - dz * box.sin, lz = dx * box.sin + dz * box.cos;
        if (Math.abs(lx) < box.hx + 0.28 && Math.abs(lz) < box.hz + 0.28) return true;
      }
    }
    return false;
  }
  place() {
    if (!this.active || !this.valid || this.cooldown > 0) { if (this.active && !this.valid) this.G.audio.ui('deny'); return; }
    const c = this.cfg;
    if (this.carrying) { // 들고 있던 것을 새 자리에 내려놓는다: 재료도 공사도 필요 없다
      const p = new Piece(this, this.sel, c.mat, c.dims, this.cur.pos, this.cur.yaw, c.tilt, 1);
      this.pieces.push(p); this.carrying = null; this.G.audio.ui('place'); this.G.emit('placed', p); this.G.emit('built', p);
      this.G.ui.toast(`Set the ${PIECES[p.type].name} down in its new spot.`, 'Building'); this.cancel(); return;
    }
    const cost = this.cost(this.sel, c.mat, c.dims);
    if (!this.G.inv.take(cost)) return;
    const p = new Piece(this, this.sel, c.mat, c.dims, this.cur.pos, this.cur.yaw, c.tilt, 0);
    this.pieces.push(p); this.cooldown = 0.25;
    this.G.audio.ui('place'); this.G.emit('placed', p);
    if (!this.G.inv.has(cost)) this.cancel();
  }
  demolishAimed() {
    const G = this.G, ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(0, 0), G.camera); ray.far = 12;
    const meshes = []; for (const p of this.pieces) p.o.g.traverse(m => { if (m.isMesh) meshes.push(m); });
    const h = ray.intersectObjects(meshes, false)[0]; if (!h) return;
    const p = h.object.userData.piece; if (!p) return;
    this.remove(p, true);
  }
  // 빛 묶음: 등불이 몇 개든 장면의 점광원은 늘 6개. (빛 개수가 바뀌면 모든 재질을 다시 컴파일해서 멈칫한다)
  updateLights(dt) {
    const G = this.G;
    if (!this.pool) { this.pool = []; for (let i = 0; i < 6; i++) { const l = new THREE.PointLight(0xffc27a, 0, 7, 1.8); G.scene.add(l); this.pool.push(l); } }
    this.lampT = (this.lampT || 0) - dt;
    if (this.lampT <= 0) { // 0.3초마다 카메라에서 가까운 등불을 고른다
      this.lampT = 0.3; const c = G.camera.position;
      this.lit = this.pieces.filter(p => p.complete && p.lampPower).map(p => ({ p, d: p.worldPoint(p.o.lampPos).distanceToSquared(c) })).sort((a, b) => a.d - b.d).slice(0, this.pool.length).map(x => x.p);
    }
    this.pool.forEach((l, i) => {
      const p = this.lit && this.lit[i];
      if (!p || !this.pieces.includes(p)) { l.intensity = 0; return; }
      l.position.copy(p.worldPoint(p.o.lampPos)); l.color.setHex(p.o.fire ? 0xff9a50 : 0xffc27a); l.distance = p.o.fire ? 10 : 7; l.intensity = p.lampI || 0;
    });
  }
  remove(p, refund) {
    const cost = this.cost(p.type, p.mat, p.dims), k = p.complete ? 0.5 : 1;
    if (refund) for (const id in cost) if (id !== 'water') this.G.inv.add(id, Math.floor(cost[id] * k), true);
    if (p.type === 'planter' && this.G.farm) this.G.farm.removeIn(p);
    p.dispose(); this.pieces.splice(this.pieces.indexOf(p), 1);
    this.G.ui.toast(`${PIECES[p.type].name} demolished`, 'Building'); this.G.emit('removed', p);
  }
  add(type, mk, dims, pos, yaw, tilt, built, data) {
    const p = new Piece(this, type, mk, dims, pos, yaw, tilt, built, data); this.pieces.push(p); return p;
  }
  onFinished(p) {
    const G = this.G;
    G.flags.built[p.type] = true;
    G.audio.ui('built', p.pos); G.fx && G.fx.dust(p.pos, 18);
    G.ui.toast(`${PIECES[p.type].name} complete!`, 'Building', 'gold');
    G.emit('built', p);
  }
  // nearest piece of given types (complete), optional filter
  nearest(pos, types, filter) {
    let best = null, bd = 1e9;
    for (const p of this.pieces) if (p.complete && types.includes(p.type) && (!filter || filter(p))) { const d = p.pos.distanceToSquared(pos); if (d < bd) { bd = d; best = p; } }
    return best;
  }
  tick(dt) { this.cooldown = Math.max(0, this.cooldown - dt); }
  toJSON() { return this.pieces.map(p => p.toJSON()); }
  load(list) {
    for (const s of list) this.add(s.type, s.mat, s.dims, new THREE.Vector3(...s.pos), s.yaw, s.tilt, s.built, Object.assign({ id: s.id }, s.data));
  }
}
function nearestTurn(target, current, period) {
  let best = target, bd = 1e9;
  for (let k = -4; k <= 4; k++) { const v = target + k * period; const d = Math.abs(angDiff(v, current)); if (d < bd) { bd = d; best = v; } }
  return best;
}
export function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
