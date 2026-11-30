// ERA TYCOON — era definitions, resources, and the five families of machines
import { THREE, TEX, mat, MT, rb, box, cyl, sph, cone, tor, grp, beam, gear, mergeGeometries, dyn, bake } from './gfx.js';

export const BELT_Y = 1.0;      // belt surface height above platform
export const BELT_W = 2.0;

export { ERAS, NE } from './eras.js';
import { ERAS } from './eras.js';
import { RES2, DROP2, CONV2, COL2, UPG2 } from './machines2.js';

// ---------- resources ----------
const merged = list => mergeGeometries(list.map(g => (g.index ? g.toNonIndexed() : g)).map(g => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; }));
function rockGeo(r, seed = 1, sq = 0.8) { const g = new THREE.DodecahedronGeometry(r, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.85 + (Math.sin(i * 12.9 + seed) * 0.5 + 0.5) * 0.3; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * sq, p.getZ(i) * k); } g.computeVertexNormals(); return g; }
export const RES = {
  rock: { geo: rockGeo(0.3, 1), mat: mat(0x9a948a, { map: TEX.stone, r: 0.95, flat: true }), r: 0.24 },
  log: { geo: (() => { const g = new THREE.CylinderGeometry(0.16, 0.16, 0.7, 10); g.rotateZ(Math.PI / 2); return g; })(), mat: mat(0x8a5a32, { r: 0.9 }), r: 0.16 },
  flint: { geo: (() => { const g = new THREE.OctahedronGeometry(0.28, 0); g.scale(1, 1.3, 0.7); return g; })(), mat: mat(0x3a3a46, { r: 0.25, m: 0.3, flat: true }), r: 0.26 },
  iron: { geo: (() => { const g = new THREE.BoxGeometry(0.56, 0.18, 0.28); return g; })(), mat: mat(0x6a6e74, { r: 0.35, m: 0.9 }), r: 0.09 },
  gold: { geo: rockGeo(0.22, 4, 0.75), mat: mat(0xffc93a, { r: 0.2, m: 1, e: 0x5a3a00, ei: 0.5, flat: true }), r: 0.17 },
  block: { geo: new THREE.BoxGeometry(0.42, 0.34, 0.42), mat: mat(0xd8d0c0, { map: TEX.stone, r: 0.85 }), r: 0.17 },
  coal: { geo: rockGeo(0.28, 9, 0.85), mat: mat(0x1e1e22, { r: 0.6, m: 0.2, flat: true, e: 0x2a0800, ei: 0.4 }), r: 0.22 },
  steel: { geo: (() => { const g = new THREE.BoxGeometry(0.8, 0.16, 0.16); return g; })(), mat: mat(0xc0c8d0, { r: 0.18, m: 1 }), r: 0.08 },
  cog: { geo: (() => { const gs = [new THREE.CylinderGeometry(0.24, 0.24, 0.12, 16)]; for (let i = 0; i < 8; i++) { const t = new THREE.BoxGeometry(0.1, 0.12, 0.1); const a = i / 8 * Math.PI * 2; t.translate(Math.cos(a) * 0.27, 0, Math.sin(a) * 0.27); gs.push(t); } return merged(gs); })(), mat: mat(0xc9a14a, { r: 0.25, m: 1 }), r: 0.06 },
  crystal: { geo: (() => { const g = new THREE.OctahedronGeometry(0.28, 0); g.scale(0.8, 1.4, 0.8); return g; })(), mat: mat(0x6af0ff, { e: 0x20c8ff, ei: 2.4, r: 0.1, flat: true }), r: 0.3 },
  plasma: { geo: new THREE.IcosahedronGeometry(0.25, 2), mat: mat(0xff6ae0, { e: 0xff30d0, ei: 2.6, r: 0.2 }), r: 0.25 },
  chip: { geo: (() => { const g = new THREE.BoxGeometry(0.5, 0.08, 0.5); return g; })(), mat: mat(0x2f8a5a, { e: 0x3aff8a, ei: 0.9, r: 0.3, m: 0.4 }), r: 0.04 },
  star: { geo: (() => { const g = new THREE.OctahedronGeometry(0.3, 0); return g; })(), mat: mat(0xfff0b0, { e: 0xffc040, ei: 3.2, flat: true }), r: 0.3 },
  exotic: { geo: new THREE.TorusKnotGeometry(0.17, 0.06, 48, 8), mat: mat(0xb070ff, { e: 0x8a40ff, ei: 2.8, r: 0.2 }), r: 0.26 },
  orb: { geo: new THREE.IcosahedronGeometry(0.24, 1), mat: mat(0x50ffd0, { e: 0x20e0b0, ei: 2.6, flat: true }), r: 0.24 },
  ...RES2,
  golden: { geo: rockGeo(0.3, 7), mat: mat(0xffd34a, { r: 0.15, m: 1, e: 0x6a4400, ei: 0.8, flat: true }), r: 0.24 },
};

// ---------- tiny helpers ----------
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function legsStraddle(g, h, m, w = 1.45, d = 1.45, r = 0.09) { for (const x of [-w, w]) for (const z of [-d, d]) cyl(g, r, r * 1.15, h, m, x, h / 2, z, 8); }
const tierTrim = [mat(0xc9c1a8), mat(0xc0703f, { m: 0.6, r: 0.4 }), mat(0xd8dde2, { m: 0.9, r: 0.25 }), mat(0xffd34a, { m: 1, r: 0.2, e: 0x3a2a00, ei: 0.3 })];

// =====================================================================
// DROPPERS — returns { group, out (local), anim(t, since, interval) }
// =====================================================================
const DROP = {};
// ---- STONE AGE ----
DROP.stone = [
  (g, tier) => { // Pebble Chute: lashed tripod, swinging woven basket, bark chute
    const top = V(0, 4.6, 0); for (const [x, z] of [[-1.6, -1.5], [1.6, -1.5], [0, 1.7]]) beam(g, V(x, 0, z), top, 0.1, MT.log);
    tor(g, 0.22, 0.08, MT.rope, 0, 4.5, 0).rotation.x = Math.PI / 2;
    const sw = grp(g, 0, 4.4, 0); cyl(sw, 0.02, 0.02, 0.9, MT.rope, 0, -0.45, 0, 4);
    const bask = cyl(sw, 0.55, 0.35, 0.6, MT.woodLight, 0, -1.1, 0, 12, true); bask.material = mat(0xc8a06a, { map: TEX.beltWood, r: 1, ds: true });
    for (let i = 0; i < 4; i++) sph(sw, 0.13, MT.stoneDark, Math.cos(i * 1.6) * 0.25, -0.95, Math.sin(i * 1.6) * 0.25, 6);
    const ch = rb(g, 0.6, 0.08, 1.4, MT.bark, 0, 2.7, -0.2, 0.03); ch.rotation.x = 0.6;
    tierTrim[tier] && cyl(g, 0.14, 0.14, 0.2, tierTrim[tier], 0, 4.75, 0, 8);
    if (tier >= 2) { for (const s of [-1, 1]) { const f = cone(g, 0.06, 0.5, MT.bone, s * 0.3, 5.05, 0, 5); f.rotation.z = s * 0.4; } }
    return { out: V(0, 2.9, 0), anim(t, since) { sw.rotation.z = Math.sin(t * 1.4) * 0.08 + (since < 0.4 ? Math.sin(since * 16) * 0.35 * (0.4 - since) : 0); } };
  },
  (g, tier) => { // Log Tipper: A-frame with see-saw lever that flips logs
    for (const s of [-1, 1]) { beam(g, V(-1.4, 0, s * 1.5), V(0, 3.6, s * 1.5), 0.12, MT.log); beam(g, V(1.4, 0, s * 1.5), V(0, 3.6, s * 1.5), 0.12, MT.log); }
    const ax = cyl(g, 0.11, 0.11, 3.4, MT.log, 0, 3.6, 0, 8); ax.rotation.x = Math.PI / 2;
    const lev = grp(g, 0, 3.6, 0); rb(lev, 3.4, 0.22, 0.5, MT.wood, 0, 0.1, 0, 0.05); const tray = rb(lev, 0.9, 0.3, 1.0, MT.woodDark, 1.4, 0.32, 0, 0.05);
    for (let i = 0; i < 3; i++) { const l = cyl(lev, 0.13, 0.13, 0.8, MT.log, 1.4, 0.55 + i * 0.05, -0.3 + i * 0.3, 8); l.rotation.x = Math.PI / 2; }
    sph(lev, 0.4, MT.stoneDark, -1.5, 0.45, 0, 8);
    tierTrim[tier] && rb(g, 0.4, 0.4, 0.4, tierTrim[tier], 0, 4.05, 0);
    return { out: V(1.0, 2.8, 0), anim(t, since, iv) { const k = Math.min(1, since / Math.min(0.5, iv * 0.4)); lev.rotation.z = -0.35 * Math.sin(k * Math.PI) + 0.08; } };
  },
  (g, tier) => { // Flint Hammer: stone pillar with a swinging stone hammer that cracks flint
    rb(g, 1.0, 4.2, 1.0, MT.stone, -1.2, 2.1, -1.2, 0.2); rb(g, 1.0, 4.2, 1.0, MT.stone, -1.2, 2.1, 1.2, 0.2);
    const piv = cyl(g, 0.15, 0.15, 3.2, MT.log, -1.2, 3.9, 0, 8); piv.rotation.x = Math.PI / 2;
    const arm = grp(g, -1.2, 3.9, 0); rb(arm, 2.6, 0.22, 0.3, MT.log, 1.2, 0, 0, 0.06); const hd = rb(arm, 0.8, 0.9, 0.9, MT.stoneDark, 2.4, -0.2, 0, 0.25);
    tor(arm, 0.25, 0.06, MT.rope, 2.4, 0.3, 0).rotation.y = Math.PI / 2;
    rb(g, 1.3, 0.6, 1.3, MT.stoneDark, 1.0, 3.0, 0, 0.2); // anvil rock the flint is split on
    tierTrim[tier] && sph(g, 0.22, tierTrim[tier], -1.2, 4.4, 0, 10);
    return { out: V(1.0, 3.5, 0), anim(t, since, iv) { const k = (since / iv) % 1; arm.rotation.z = k < 0.85 ? -0.05 - 0.85 * (k / 0.85) : -0.9 + 0.85 * ((k - 0.85) / 0.15); } };
  },
];
// ---- MEDIEVAL ----
DROP.medieval = [
  (g, tier) => { // Bellows Forge: stone furnace + pumping leather bellows + iron chute
    legsStraddle(g, 2.4, MT.woodDark, 1.35, 1.35, 0.12); rb(g, 3.0, 0.3, 3.0, MT.wood, 0, 2.5, 0, 0.05);
    rb(g, 1.8, 1.8, 1.8, MT.stone, 0, 3.55, 0, 0.18); const mouth = rb(g, 0.8, 0.6, 0.1, MT.fire, 0, 3.3, 0.91, 0.05);
    cyl(g, 0.3, 0.38, 1.6, MT.stoneDark, 0.4, 5.2, -0.3, 10);
    const bel = grp(g, -1.4, 3.5, 0); const bag = rb(bel, 0.9, 0.5, 1.0, MT.leather, 0, 0, 0, 0.2); rb(bel, 1.0, 0.08, 1.1, MT.wood, 0, 0.3, 0, 0.03); rb(bel, 1.0, 0.08, 1.1, MT.wood, 0, -0.3, 0, 0.03);
    const ch = cyl(g, 0.25, 0.32, 0.9, MT.iron, 0, 2.2, 0, 10);
    tierTrim[tier] && rb(g, 1.9, 0.18, 1.9, tierTrim[tier], 0, 4.5, 0, 0.05);
    return { out: V(0, 1.9, 0), anim(t) { bag.scale.y = 0.75 + Math.sin(t * 5) * 0.35; mouth.material.emissiveIntensity = 2 + Math.sin(t * 9) * 0.6; } };
  },
  (g, tier) => { // Gold Panner Wheel: bucket wheel turning, tipping nuggets
    for (const s of [-1, 1]) { beam(g, V(-1.3, 0, s * 1.5), V(0, 3.8, s * 1.5), 0.12, MT.woodDark); beam(g, V(1.3, 0, s * 1.5), V(0, 3.8, s * 1.5), 0.12, MT.woodDark); }
    const ax = cyl(g, 0.1, 0.1, 3.3, MT.iron, 0, 3.8, 0, 8); ax.rotation.x = Math.PI / 2;
    const wh = grp(g, 0, 3.8, 0);
    for (const s of [-1, 1]) { const r = tor(wh, 1.4, 0.07, MT.wood, 0, 0, s * 0.45); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const sp = rb(wh, 2.8, 0.1, 0.1, MT.woodDark, 0, 0, 0, 0.02); sp.rotation.z = a; const bk = rb(wh, 0.4, 0.35, 0.8, MT.iron, Math.cos(a) * 1.45, Math.sin(a) * 1.45, 0, 0.05); sph(wh, 0.12, MT.gold, Math.cos(a) * 1.45, Math.sin(a) * 1.45 + 0.15, 0, 6); }
    if (tierTrim[tier]) cyl(g, 0.2, 0.2, 3.5, tierTrim[tier], 0, 3.8, 0, 8).rotation.x = Math.PI / 2;
    return { out: V(0.6, 2.4, 0), anim(t, since, iv) { wh.rotation.z = -t * (1.2 / Math.max(0.6, iv)); } };
  },
  (g, tier) => { // Mason's Crane: treadwheel crane lowering stone blocks
    rb(g, 3.0, 0.3, 3.2, MT.wood, 0, 0.15, -2.1, 0.05);
    beam(g, V(-0.6, 0, -2.4), V(0, 5.2, -0.3), 0.14, MT.woodDark); beam(g, V(0.6, 0, -2.4), V(0, 5.2, -0.3), 0.14, MT.woodDark); beam(g, V(0, 0, -3.4), V(0, 5.2, -0.3), 0.14, MT.woodDark);
    beam(g, V(0, 5.2, -0.3), V(0, 5.0, 0.6), 0.12, MT.woodDark);
    const tw = grp(g, 0, 1.5, -2.6); const tr = tor(tw, 1.1, 0.08, MT.wood, 0, 0, 0); tr.rotation.y = Math.PI / 2; for (let i = 0; i < 6; i++) { const sp = rb(tw, 0.08, 2.2, 0.08, MT.woodDark, 0, 0, 0, 0.02); sp.rotation.x = i / 6 * Math.PI; }
    const rope = dyn(cyl(g, 0.025, 0.025, 1, MT.rope, 0, 4.5, 0.6, 4)); const blk = dyn(rb(g, 0.6, 0.5, 0.6, MT.stone, 0, 3.8, 0.6, 0.08));
    tierTrim[tier] && rb(g, 0.4, 0.3, 0.4, tierTrim[tier], 0, 5.35, -0.3, 0.05);
    return { out: V(0, 2.6, 0.2), anim(t, since, iv) { tw.rotation.x = t * 1.5; const k = (since / iv) % 1; const y = 4.6 - Math.min(1, k * 1.8) * 1.5; blk.position.y = y; rope.scale.y = (5.0 - y) / 1; rope.position.y = (5.0 + y) / 2 + 0.2; blk.visible = k < 0.8; } };
  },
];
// ---- INDUSTRIAL ----
DROP.industrial = [
  (g, tier) => { // Coal Hopper: steel legs, inverted cone hopper, valve wheel
    for (const x of [-1.3, 1.3]) for (const z of [-1.4, 1.4]) rb(g, 0.22, 4.0, 0.22, MT.iron, x, 2.0, z, 0.03);
    rb(g, 3.0, 0.2, 3.1, MT.hazard, 0, 3.0, 0, 0.03);
    const hop = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 0.35, 1.8, 4, 1, true), MT.steel); hop.rotation.y = Math.PI / 4; hop.position.y = 4.3; hop.material.side = THREE.DoubleSide; hop.castShadow = true; g.add(hop);
    for (let i = 0; i < 5; i++) sph(g, 0.22, RES.coal.mat, Math.sin(i) * 0.5, 5.0, Math.cos(i * 2) * 0.5, 6);
    const valve = grp(g, 0.6, 3.2, 0); tor(valve, 0.3, 0.05, MT.paintRed, 0, 0, 0).rotation.y = Math.PI / 2; for (let i = 0; i < 4; i++) { const s = rb(valve, 0.04, 0.6, 0.04, MT.paintRed, 0, 0, 0, 0.01); s.rotation.x = i * Math.PI / 4; }
    cyl(g, 0.32, 0.3, 0.6, MT.iron, 0, 2.9, 0, 10);
    tierTrim[tier] && rb(g, 0.6, 0.3, 0.6, tierTrim[tier], -0.9, 3.25, -0.9, 0.05);
    return { out: V(0, 2.5, 0), steam: V(0, 3.0, 0), anim(t, since) { valve.rotation.x = since < 0.4 ? since * 10 : 4; } };
  },
  (g, tier) => { // Steam Press: boxy riveted press with piston + gauges
    rb(g, 3.0, 0.4, 3.1, MT.iron, 0, 3.0, 0, 0.05); for (const x of [-1.3, 1.3]) for (const z of [-1.3, 1.3]) rb(g, 0.35, 3.0, 0.35, MT.steel, x, 1.5, z, 0.05);
    rb(g, 2.2, 1.8, 2.2, MT.paintGreen, 0, 4.1, 0, 0.12); rb(g, 2.26, 0.22, 2.26, MT.hazard, 0, 3.35, 0, 0.04); for (const z of [-0.6, 0.6]) { const pp = cyl(g, 0.09, 0.09, 2.3, MT.copper, -1.18, 4.1, z, 8); } for (let i = 0; i < 2; i++) { const ga = cyl(g, 0.22, 0.22, 0.08, MT.white, -0.5 + i, 4.4, 1.12, 16); ga.rotation.x = Math.PI / 2; tor(g, 0.22, 0.03, MT.brass, -0.5 + i, 4.4, 1.15); }
    const pis = dyn(cyl(g, 0.3, 0.3, 1.4, MT.chrome, 0, 2.6, 0, 14)); const head = dyn(rb(g, 1.0, 0.25, 1.0, MT.iron, 0, 1.95, 0, 0.05));
    cyl(g, 0.15, 0.15, 1.8, MT.copper, 1.0, 5.3, -0.6, 10);
    tierTrim[tier] && rb(g, 2.3, 0.15, 2.3, tierTrim[tier], 0, 5.05, 0, 0.04);
    return { out: V(0, 1.9, 0), steam: V(1.0, 6.2, -0.6), anim(t, since) { const k = since < 0.25 ? since / 0.25 : Math.max(0, 1 - (since - 0.25) * 2); pis.position.y = 2.9 - k * 0.6; head.position.y = 2.25 - k * 0.6; } };
  },
  (g, tier) => { // Gear Foundry: round furnace with spinning gear train and chimney
    cyl(g, 1.3, 1.4, 2.4, MT.brickDark, 0, 4.0, -0.2, 18); cyl(g, 1.45, 1.45, 0.2, MT.iron, 0, 5.2, -0.2, 18); cyl(g, 1.45, 1.45, 0.2, MT.iron, 0, 2.8, -0.2, 18);
    for (const x of [-1.3, 1.3]) for (const z of [-1.4, 1.4]) rb(g, 0.25, 2.9, 0.25, MT.iron, x, 1.45, z, 0.03);
    const glowM = mat(0xff8a3a, { e: 0xff5a10, ei: 2.2 }); rb(g, 0.8, 0.5, 0.1, glowM, 0, 3.8, 1.15, 0.05);
    const g1 = dyn(gear(g, 0.7, 0.16, 12, MT.brass, 1.5, 4.0, 0)); g1.rotation.z = Math.PI / 2; const g2 = dyn(gear(g, 0.45, 0.16, 9, MT.copper, 1.5, 5.1, -0.6)); g2.rotation.z = Math.PI / 2;
    cyl(g, 0.28, 0.35, 2.2, MT.brick, -0.6, 6.3, -0.6, 10);
    if (tierTrim[tier]) tor(g, 1.42, 0.06, tierTrim[tier], 0, 4.0, -0.2).rotation.x = Math.PI / 2;
    return { out: V(0, 2.4, 0), steam: V(-0.6, 7.5, -0.6), anim(t) { g1.rotation.x = t * 1.6; g2.rotation.x = -t * 2.5; glowM.emissiveIntensity = 2 + Math.sin(t * 7) * 0.5; } };
  },
];
// ---- FUTURE ----
DROP.future = [
  (g, tier) => { // Plasma Emitter: floating ring with pulsing plasma core
    for (const x of [-1.3, 1.3]) { rb(g, 0.4, 3.0, 2.6, MT.glossWhite, x, 1.5, 0, 0.18); rb(g, 0.05, 2.4, 0.08, MT.neonPink, x * 1.07, 1.6, 0, 0.02); }
    rb(g, 3.0, 0.3, 2.6, MT.graphite, 0, 3.1, 0, 0.12);
    const ring = grp(g, 0, 4.6, 0); tor(ring, 1.0, 0.12, MT.chrome, 0, 0, 0); const r2 = tor(ring, 0.75, 0.05, MT.neonPink, 0, 0, 0);
    const coreM = mat(0xff6ae0, { e: 0xff30d0, ei: 3, anim: true }); const core = dyn(sph(g, 0.42, coreM, 0, 4.6, 0, 20));
    cone(g, 0.3, 0.6, MT.graphite, 0, 2.75, 0, 12).rotation.x = Math.PI;
    tierTrim[tier] && tor(g, 1.25, 0.05, tierTrim[tier], 0, 4.6, 0);
    return { out: V(0, 2.4, 0), anim(t, since) { ring.rotation.y = t * 1.5; ring.rotation.x = Math.sin(t) * 0.4; const p = since < 0.3 ? 1 - since / 0.3 : 0; core.scale.setScalar(0.85 + Math.sin(t * 6) * 0.08 + p * 0.4); coreM.emissiveIntensity = 2.4 + p * 3; } };
  },
  (g, tier) => { // Crystal Synthesizer: glass chamber, rotating crystal, holo rings
    rb(g, 3.0, 0.4, 3.0, MT.graphite, 0, 3.0, 0, 0.15); for (const x of [-1.25, 1.25]) for (const z of [-1.25, 1.25]) rb(g, 0.3, 3.0, 0.3, MT.glossWhite, x, 1.5, z, 0.1);
    cyl(g, 0.9, 0.9, 2.4, MT.glass, 0, 4.4, 0, 20, true); cyl(g, 1.0, 1.0, 0.2, MT.glossWhite, 0, 5.7, 0, 20); cyl(g, 1.0, 1.0, 0.2, MT.glossWhite, 0, 3.25, 0, 20);
    const cr = dyn(new THREE.Mesh(RES.crystal.geo, RES.crystal.mat)); cr.scale.setScalar(2.2); cr.position.y = 4.4; g.add(cr);
    const holo = mat(0x40e0ff, { e: 0x40e0ff, ei: 1.8, t: true, op: 0.55, ds: true, anim: true }); const h1 = dyn(tor(g, 1.25, 0.02, holo, 0, 4.0, 0)); h1.rotation.x = Math.PI / 2; const h2 = dyn(tor(g, 1.35, 0.02, holo, 0, 4.8, 0)); h2.rotation.x = Math.PI / 2;
    tierTrim[tier] && rb(g, 0.5, 0.15, 0.5, tierTrim[tier], 0, 5.9, 0, 0.05);
    return { out: V(0, 2.5, 0), anim(t) { cr.rotation.y = t * 1.2; cr.position.y = 4.4 + Math.sin(t * 2) * 0.15; h1.position.y = 4.4 + Math.sin(t * 1.5) * 0.9; h2.position.y = 4.4 - Math.sin(t * 1.5) * 0.9; } };
  },
  (g, tier) => { // Robo Fabricator: articulated robot arm placing chips
    rb(g, 1.6, 0.8, 1.6, MT.graphite, 0, 0.4, -2.0, 0.15); const base = grp(g, 0, 0.8, -2.0); cyl(base, 0.55, 0.65, 0.5, MT.glossWhite, 0, 0.25, 0, 18);
    const sh = grp(base, 0, 0.6, 0); rb(sh, 0.5, 2.6, 0.5, MT.glossWhite, 0, 1.3, 0, 0.2); sph(sh, 0.35, MT.graphite, 0, 2.6, 0, 14);
    const el = grp(sh, 0, 2.6, 0); rb(el, 0.4, 0.4, 2.4, MT.glossWhite, 0, 0, 1.2, 0.18); rb(el, 0.06, 0.08, 2.0, MT.neonCyan, 0, 0.22, 1.2, 0.02);
    const hand = grp(el, 0, 0, 2.4); cyl(hand, 0.22, 0.28, 0.4, MT.graphite, 0, -0.2, 0, 12); const chip = rb(hand, 0.5, 0.08, 0.5, RES.chip.mat, 0, -0.5, 0, 0.02);
    tierTrim[tier] && rb(g, 1.7, 0.12, 1.7, tierTrim[tier], 0, 0.86, -2.0, 0.04);
    return { out: V(0, 2.3, 0.1), anim(t, since, iv) { const k = (since / iv) % 1; sh.rotation.x = -0.25 + Math.sin(k * Math.PI * 2) * 0.12; el.rotation.x = 0.35 + Math.sin(k * Math.PI * 2) * 0.15; base.rotation.y = Math.sin(t * 0.8) * 0.15; chip.visible = k > 0.15; } };
  },
];
// ---- COSMIC ----
DROP.cosmic = [
  (g, tier) => { // Star Forge: tiny star held by orbiting golden rings
    for (const a of [0, 2.1, 4.2]) { const p = grp(g, Math.cos(a) * 1.6, 0, Math.sin(a) * 1.6); cone(p, 0.35, 4.6, MT.spaceRock, 0, 2.3, 0, 6); cyl(p, 0.12, 0.12, 0.3, MT.starGold, 0, 4.7, 0, 8); }
    const starM = mat(0xfff2c0, { e: 0xffb030, ei: 4, anim: true }); const star = dyn(sph(g, 0.55, starM, 0, 4.4, 0, 24));
    const corona = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: 0xffb040, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); corona.scale.set(3, 3, 1); corona.position.y = 4.4; g.add(corona);
    const r1 = dyn(tor(g, 1.0, 0.05, MT.gold, 0, 4.4, 0)), r2 = dyn(tor(g, 1.25, 0.04, MT.gold, 0, 4.4, 0));
    if (tierTrim[tier]) tor(g, 1.5, 0.03, tierTrim[tier], 0, 4.4, 0).rotation.x = Math.PI / 2;
    return { out: V(0, 3.4, 0), anim(t, since) { r1.rotation.x = t * 1.3; r1.rotation.y = t * 0.7; r2.rotation.y = -t; r2.rotation.z = t * 0.5; const p = since < 0.35 ? 1 - since / 0.35 : 0; star.scale.setScalar(1 + Math.sin(t * 4) * 0.05 + p * 0.3); starM.emissiveIntensity = 3.5 + p * 4; corona.scale.setScalar(3 + p * 2); } };
  },
  (g, tier) => { // Singularity Tap: black sphere + spinning accretion disk
    const fr = grp(g, 0, 0, 0); for (const s of [-1, 1]) { rb(fr, 0.3, 5.2, 0.3, MT.graphite, s * 1.5, 2.6, 0, 0.1); rb(fr, 0.06, 4.6, 0.06, MT.neonPink, s * 1.5, 2.6, 0.16, 0.02); }
    rb(fr, 3.3, 0.3, 0.3, MT.graphite, 0, 5.2, 0, 0.1);
    sph(g, 0.6, MT.voidM, 0, 4.0, 0, 24);
    const diskM = new THREE.MeshBasicMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const gr = x.createRadialGradient(64, 64, 20, 64, 64, 64); gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(0.4, 'rgba(255,120,220,.9)'); gr.addColorStop(0.8, 'rgba(120,60,255,.4)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })(), transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const disk = dyn(new THREE.Mesh(new THREE.RingGeometry(0.65, 1.6, 48), diskM)); disk.position.y = 4.0; disk.rotation.x = -Math.PI / 2 + 0.35; g.add(disk);
    tierTrim[tier] && tor(g, 0.7, 0.04, tierTrim[tier], 0, 4.0, 0);
    return { out: V(0, 3.0, 0), anim(t, since) { disk.rotation.z = t * 2; disk.scale.setScalar(1 + (since < 0.3 ? (0.3 - since) : 0)); } };
  },
  (g, tier) => { // Dimensional Prism: floating rotating prism shooting a light beam
    const pad = cyl(g, 1.2, 1.4, 0.3, MT.graphite, 0, 0.15, -2.2, 6); tor(g, 1.2, 0.04, MT.neonCyan, 0, 0.32, -2.2).rotation.x = Math.PI / 2;
    const pr = new THREE.Mesh(new THREE.TetrahedronGeometry(0.9, 0), mat(0xc8f4ff, { e: 0x60c0ff, ei: 1.6, r: 0.05, m: 0.2, flat: true, anim: true })); pr.position.set(0, 4.6, 0); pr.castShadow = true; g.add(dyn(pr));
    const beamM = new THREE.MeshBasicMaterial({ color: 0x9ae8ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.25, 1.8, 10, 1, true), beamM); b.position.y = 3.3; g.add(b);
    for (let i = 0; i < 3; i++) { const sh = dyn(new THREE.Mesh(new THREE.OctahedronGeometry(0.18), MT.crystal)); sh.userData.a = i * 2.1; g.add(sh); (g.userData.shards ||= []).push(sh); }
    if (tierTrim[tier]) tor(g, 0.5, 0.04, tierTrim[tier], 0, 5.6, 0).rotation.x = Math.PI / 2;
    return { out: V(0, 2.6, 0), anim(t, since) { pr.rotation.y = t * 1.1; pr.rotation.x = t * 0.7; pr.position.y = 4.6 + Math.sin(t * 1.7) * 0.2; beamM.opacity = 0.3 + (since < 0.3 ? 0.6 : 0); for (const s of g.userData.shards) { const a = s.userData.a + t * 1.5; s.position.set(Math.cos(a) * 1.3, 4.6 + Math.sin(a * 2) * 0.3, Math.sin(a) * 1.3); s.rotation.y = t * 3; } } };
  },
];
export function buildDropper(era, lane, tier) {
  const g = new THREE.Group(); const fn = (DROP[ERAS[era].key] || DROP2[ERAS[era].key])[lane]; const r = fn(g, tier);
  const s = 0.86 + tier * 0.07; g.scale.set(s, 1, s);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  bake(g);
  return { group: g, out: r.out, steam: r.steam, anim: r.anim };
}

// =====================================================================
// CONVEYORS — from x=0 to x=len (local), belt top at BELT_Y
// =====================================================================
export function buildConveyor(era, len) {
  const g = new THREE.Group(), key = ERAS[era].key; let upd = () => { };
  const W = BELT_W;
  if (CONV2[key]) upd = CONV2[key](g, len);
  else if (key === 'stone') {
    for (const s of [-1, 1]) { const lg = cyl(g, 0.22, 0.24, len + 0.6, MT.log, len / 2, BELT_Y - 0.05, s * (W / 2 + 0.2), 10); lg.rotation.z = Math.PI / 2; }
    for (let x = 0.6; x < len; x += 3.2) { rb(g, 0.7, BELT_Y - 0.25, W + 1.0, MT.stone, x, (BELT_Y - 0.25) / 2, 0, 0.12); }
    const rollers = []; const rg = new THREE.CylinderGeometry(0.17, 0.17, W, 10); rg.rotateX(Math.PI / 2);
    const rm = mat(0xb78150, { map: TEX.planks, r: 0.85 }); const n = Math.floor(len / 0.62);
    const im = new THREE.InstancedMesh(rg, rm, n); im.castShadow = im.receiveShadow = true; g.add(im);
    for (let i = 0; i < n; i++) rollers.push((i + 0.5) * len / n);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1); let ang = 0;
    upd = (dt, speed) => { ang -= dt * speed / 0.17; for (let i = 0; i < n; i++) { e.set(0, 0, ang + i * 0.7); q.setFromEuler(e); p.set(rollers[i], BELT_Y - 0.17, 0); m4.compose(p, q, sc); im.setMatrixAt(i, m4); } im.instanceMatrix.needsUpdate = true; };
    upd(0, 0);
  } else if (key === 'medieval') {
    for (let x = 1; x < len; x += 4) for (const s of [-1, 1]) rb(g, 0.5, BELT_Y - 0.2, 0.5, MT.stone, x, (BELT_Y - 0.2) / 2, s * (W / 2 - 0.1), 0.06);
    for (const s of [-1, 1]) rb(g, len, 0.35, 0.22, MT.woodDark, len / 2, BELT_Y - 0.05, s * (W / 2 + 0.1), 0.04);
    const bt = TEX.beltWood.clone(); bt.needsUpdate = true; bt.repeat.set(len / 2, 1); const bm = mat(0xffffff, { map: bt, r: 0.9, anim: true });
    const belt = box(g, len, 0.12, W, bm, len / 2, BELT_Y - 0.06, 0);
    const ga = dyn(gear(g, 0.7, 0.2, 12, MT.woodDark, 0, BELT_Y - 0.3, W / 2 + 0.45)); ga.rotation.x = Math.PI / 2; const gb = dyn(gear(g, 0.7, 0.2, 12, MT.woodDark, len, BELT_Y - 0.3, W / 2 + 0.45)); gb.rotation.x = Math.PI / 2;
    const ww = grp(g, -0.6, 1.3, -(W / 2 + 0.6)); tor(ww, 1.2, 0.08, MT.wood, 0, 0, 0); for (let i = 0; i < 10; i++) { const p2 = rb(ww, 0.5, 0.12, 0.6, MT.woodLight, Math.cos(i * 0.628) * 1.2, Math.sin(i * 0.628) * 1.2, 0, 0.02); p2.rotation.z = i * 0.628; } const wb = rb(g, 1.0, 0.4, 0.9, MT.water, -0.6, 0.2, -(W / 2 + 0.6), 0.05);
    upd = (dt, speed) => { bt.offset.x -= dt * speed / 2; ga.rotation.y -= dt * speed / 0.7; gb.rotation.y -= dt * speed / 0.7; ww.rotation.z -= dt * speed * 0.6; };
  } else if (key === 'industrial') {
    for (let x = 1; x < len; x += 3.2) for (const s of [-1, 1]) { rb(g, 0.2, BELT_Y - 0.15, 0.36, MT.iron, x, (BELT_Y - 0.15) / 2, s * (W / 2 - 0.1), 0.02); }
    for (const s of [-1, 1]) { rb(g, len + 0.4, 0.3, 0.16, MT.steel, len / 2, BELT_Y - 0.08, s * (W / 2 + 0.06), 0.03); rb(g, len + 0.4, 0.06, 0.18, MT.hazard, len / 2, BELT_Y + 0.08, s * (W / 2 + 0.06), 0.02); }
    const bt = TEX.belt.clone(); bt.needsUpdate = true; bt.repeat.set(len / 1.5, 1); const bm = mat(0xffffff, { map: bt, r: 0.85, anim: true });
    box(g, len, 0.1, W - 0.1, bm, len / 2, BELT_Y - 0.05, 0);
    const pipe = cyl(g, 0.12, 0.12, len, MT.copper, len / 2, 0.45, -(W / 2 + 0.4), 10); pipe.rotation.z = Math.PI / 2;
    rb(g, 1.0, 1.0, 1.0, MT.paintGreen, -0.7, 0.5, W / 2 + 0.7, 0.08); const fly = dyn(gear(g, 0.45, 0.12, 10, MT.iron, -0.7, 0.6, W / 2 + 1.25)); fly.rotation.x = Math.PI / 2;
    upd = (dt, speed) => { bt.offset.x -= dt * speed / 1.5; fly.rotation.y += dt * speed * 3; };
  } else if (key === 'future') {
    for (let x = 1.5; x < len; x += 4) rb(g, 1.0, BELT_Y - 0.3, 0.5, MT.glossWhite, x, (BELT_Y - 0.3) / 2, 0, 0.15);
    rb(g, len + 0.4, 0.3, W + 0.2, MT.graphite, len / 2, BELT_Y - 0.25, 0, 0.12);
    const mt = TEX.maglev.clone(); mt.needsUpdate = true; mt.repeat.set(len / 2, 1);
    const sm = new THREE.MeshBasicMaterial({ map: mt, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: 0x7fe8ff });
    for (const s of [-0.55, 0.55]) { const st = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.28), sm); st.rotation.x = -Math.PI / 2; st.position.set(len / 2, BELT_Y - 0.09, s); g.add(st); }
    for (const s of [-1, 1]) { rb(g, len + 0.4, 0.4, 0.06, MT.glass, len / 2, BELT_Y + 0.15, s * (W / 2 + 0.05), 0.02); rb(g, len + 0.4, 0.05, 0.08, MT.neonCyan, len / 2, BELT_Y + 0.36, s * (W / 2 + 0.05), 0.02); }
    upd = (dt, speed) => { mt.offset.x -= dt * speed / 2; };
  } else {
    // cosmic gravity stream: translucent half-pipe, floating guide rings, flowing motes
    const chan = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, len, 24, 1, true, Math.PI / 2, Math.PI), mat(0x8a6aff, { e: 0x5a3ad6, ei: 0.9, t: true, op: 0.35, ds: true, anim: true }));
    chan.rotation.z = Math.PI / 2; chan.position.set(len / 2, BELT_Y + 0.6, 0); g.add(chan);
    const rings = []; for (let x = 1; x < len; x += 2.5) { const r = dyn(tor(g, 1.15, 0.05, MT.starGold, x, BELT_Y + 0.6, 0)); r.rotation.y = Math.PI / 2; rings.push(r); }
    for (let x = 1; x < len; x += 5) cone(g, 0.3, 1.2, MT.spaceRock, x, -0.1, 0, 5).rotation.x = Math.PI;
    const N = 60, pg = new THREE.BufferGeometry(), pa = new Float32Array(N * 3); for (let i = 0; i < N; i++) { pa[i * 3] = Math.random() * len; pa[i * 3 + 1] = BELT_Y + Math.random() * 0.5; pa[i * 3 + 2] = (Math.random() - 0.5) * 1.4; } pg.setAttribute('position', new THREE.BufferAttribute(pa, 3));
    const pts = new THREE.Points(pg, new THREE.PointsMaterial({ map: TEX.glow, color: 0xc8a8ff, size: 0.35, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); g.add(pts); pts.frustumCulled = false;
    upd = (dt, speed, t) => { for (let i = 0; i < N; i++) { pa[i * 3] += dt * speed * 1.2; if (pa[i * 3] > len) pa[i * 3] = 0; } pg.attributes.position.needsUpdate = true; rings.forEach((r, i) => r.rotation.x = t * 1.5 + i); };
  }
  g.traverse(o => { if (o.isMesh) { o.receiveShadow = true; } });
  bake(g);
  return { group: g, update: upd };
}

// =====================================================================
// COLLECTORS — origin at belt end, extends to +x ~3.2
// =====================================================================
export function buildCollector(era) {
  const g = new THREE.Group(), key = ERAS[era].key; let flash = null, update = () => { };
  if (COL2[key]) { const r = COL2[key](g); flash = r.flash; update = r.update || update; }
  else if (key === 'stone') {
    rb(g, 1.0, 3.4, 1.0, MT.stone, 1.4, 1.7, -1.6, 0.25); rb(g, 1.0, 3.4, 1.0, MT.stone, 1.4, 1.7, 1.6, 0.25); rb(g, 1.4, 1.0, 4.4, MT.stoneDark, 1.4, 3.6, 0, 0.3);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; sph(g, 0.3, MT.stoneDark, 1.6 + Math.cos(a) * 1.0, 0.25, Math.sin(a) * 1.0, 7); }
    const fm = mat(0xffa040, { e: 0xff6a10, ei: 2.5, anim: true }); const fire = dyn(cone(g, 0.6, 1.4, fm, 1.6, 0.8, 0, 8)); flash = { m: fm, base: 2.5, obj: fire };
    for (let i = 0; i < 4; i++) { const l = cyl(g, 0.1, 0.1, 1.3, MT.log, 1.6, 0.25, 0, 7); l.rotation.z = Math.PI / 2 - 0.3; l.rotation.y = i * 0.8; }
    update = t => { fire.scale.set(1 + Math.sin(t * 11) * 0.08, 1 + Math.sin(t * 13) * 0.15, 1); };
  } else if (key === 'medieval') {
    rb(g, 3.4, 3.6, 4.0, MT.stone, 1.8, 1.8, 0, 0.12); for (let i = 0; i < 4; i++) rb(g, 0.6, 0.6, 0.6, MT.stone, 1.8, 3.9, -1.5 + i, 0.06);
    box(g, 0.1, 1.9, 1.8, mat(0x120c08), 0.06, 1.2, 0);
    const port = grp(g, 0.0, 2.1, 0); for (let i = 0; i < 5; i++) rb(port, 0.08, 0.6, 0.08, MT.iron, 0, 0, -0.8 + i * 0.4, 0.02);
    for (const s of [-1, 1]) { const b = box(g, 0.05, 1.6, 0.9, MT.banner, -0.02, 2.4, s * 1.45); }
    const gm = mat(0xffd34a, { e: 0xffb020, ei: 1.2, anim: true }); const glow = box(g, 0.1, 1.3, 1.4, gm, 0.15, 1.0, 0); flash = { m: gm, base: 1.2 };
    const crest = cyl(g, 0.45, 0.45, 0.1, MT.gold, 0.0, 3.0, 0, 20); crest.rotation.z = Math.PI / 2;
  } else if (key === 'industrial') {
    cyl(g, 1.8, 2.0, 3.8, MT.brickDark, 2.0, 1.9, 0, 20); cyl(g, 1.95, 1.95, 0.25, MT.iron, 2.0, 3.6, 0, 20); cyl(g, 2.05, 2.05, 0.25, MT.iron, 2.0, 0.6, 0, 20);
    cyl(g, 0.55, 0.7, 5, MT.brick, 2.6, 6.0, -0.6, 14); cyl(g, 0.62, 0.62, 0.3, MT.iron, 2.6, 8.4, -0.6, 14);
    const gm = mat(0xff8a3a, { e: 0xff5010, ei: 2.6, anim: true }); rb(g, 0.4, 1.3, 1.6, gm, 0.25, 1.25, 0, 0.1); flash = { m: gm, base: 2.6 };
    rb(g, 0.5, 0.25, 2.0, MT.iron, 0.35, 2.05, 0, 0.05);
    g.userData.smoke = new THREE.Vector3(2.6, 8.7, -0.6);
  } else if (key === 'future') {
    rb(g, 1.2, 0.5, 4.0, MT.graphite, 1.4, 0.25, 0, 0.15);
    const ring = grp(g, 1.0, 2.2, 0); tor(ring, 1.6, 0.22, MT.glossWhite, 0, 0, 0).rotation.y = Math.PI / 2; const inner = tor(ring, 1.35, 0.06, MT.neonCyan, 0, 0, 0); inner.rotation.y = Math.PI / 2;
    const pm = mat(0x40e0ff, { e: 0x40e0ff, ei: 1.4, t: true, op: 0.45, ds: true, anim: true }); const portal = new THREE.Mesh(new THREE.CircleGeometry(1.3, 32), pm); portal.rotation.y = Math.PI / 2; portal.position.set(1.0, 2.2, 0); g.add(portal); flash = { m: pm, base: 1.4 };
    // holographic screen
    const sc = document.createElement('canvas'); sc.width = 256; sc.height = 128; const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.0), new THREE.MeshBasicMaterial({ map: st, transparent: true, side: THREE.DoubleSide })); scr.position.set(1.0, 4.6, 0); scr.rotation.y = -Math.PI / 2; g.add(scr);
    g.userData.screen = { c: sc, t: st }; update = t => { inner.rotation.x = t; };
  } else {
    const hole = sph(g, 0.9, MT.voidM, 1.8, 1.8, 0, 24);
    const dm = new THREE.MeshBasicMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); for (let i = 0; i < 6; i++) { x.strokeStyle = `hsla(${280 - i * 25},100%,${70 - i * 6}%,.7)`; x.lineWidth = 10; x.beginPath(); for (let a = 0; a < 12; a += 0.05) { const r = 30 + a * 8 + i * 6; x.lineTo(128 + Math.cos(a + i) * r, 128 + Math.sin(a + i) * r); } x.stroke(); } return new THREE.CanvasTexture(c); })(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const disk = dyn(new THREE.Mesh(new THREE.CircleGeometry(2.6, 48), dm)); disk.position.set(1.8, 1.8, 0); disk.rotation.y = Math.PI / 2; g.add(disk);
    const hm = mat(0xc48aff, { e: 0x9a5aff, ei: 1.5, anim: true }); const halo = tor(g, 1.0, 0.05, hm, 1.8, 1.8, 0); halo.rotation.y = Math.PI / 2; flash = { m: hm, base: 1.5 };
    for (const s of [-1, 1]) cone(g, 0.3, 3.6, MT.spaceRock, 1.8, 1.8, s * 2.4, 6);
    update = t => { disk.rotation.z = -t * 1.4; };
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  bake(g);
  return { group: g, flash, update };
}

// =====================================================================
// UPGRADERS — straddle the belt, centered at origin
// =====================================================================
export function buildUpgrader(era) {
  const g = new THREE.Group(), key = ERAS[era].key; let anim = () => { };
  if (UPG2[key]) anim = UPG2[key](g);
  else if (key === 'stone') {
    for (const s of [-1, 1]) { rb(g, 0.8, 1.8, 0.8, MT.log, 0, 0.9, s * 2.0, 0.1); }
    const w1 = dyn(cyl(g, 0.9, 0.9, 0.5, MT.stone, 0, BELT_Y + 0.75, -1.3, 18)), w2 = dyn(cyl(g, 0.9, 0.9, 0.5, MT.stone, 0, BELT_Y + 0.75, 1.3, 18));
    w1.rotation.x = w2.rotation.x = Math.PI / 2; const ax = cyl(g, 0.12, 0.12, 4.4, MT.log, 0, BELT_Y + 0.75, 0, 8); ax.rotation.x = Math.PI / 2; ax.position.y = BELT_Y + 2.0;
    beam(g, new THREE.Vector3(0, BELT_Y + 0.75, -1.3), new THREE.Vector3(0, BELT_Y + 2.0, -2.0), 0.08, MT.log); beam(g, new THREE.Vector3(0, BELT_Y + 0.75, 1.3), new THREE.Vector3(0, BELT_Y + 2.0, 2.0), 0.08, MT.log);
    anim = t => { w1.rotation.y = t * 2; w2.rotation.y = -t * 2; };
  } else if (key === 'medieval') {
    for (const s of [-1, 1]) rb(g, 0.5, 4, 0.5, MT.woodDark, 0, 2, s * 1.6, 0.05); rb(g, 0.6, 0.4, 3.8, MT.woodDark, 0, 4.0, 0, 0.05);
    const ham = grp(g, 0, 3.8, 0); cyl(ham, 0.08, 0.08, 1.6, MT.wood, 0, -0.8, 0, 6); const hd = rb(ham, 0.9, 0.6, 0.9, MT.iron, 0, -1.7, 0, 0.08);
    const ww = grp(g, 0, 2.4, 2.3); tor(ww, 1.0, 0.07, MT.wood, 0, 0, 0); for (let i = 0; i < 8; i++) { const p = rb(ww, 0.4, 0.1, 0.5, MT.woodLight, Math.cos(i * 0.785), Math.sin(i * 0.785), 0, 0.02); p.rotation.z = i * 0.785; }
    anim = (t, pulse) => { const k = (t * 1.6) % 1; ham.position.y = 3.8 + (k < 0.7 ? k / 0.7 * 0.7 : 0.7 * (1 - (k - 0.7) / 0.3)); ww.rotation.z = -t * 1.5; };
  } else if (key === 'industrial') {
    for (const s of [-1, 1]) rb(g, 0.5, 4.6, 0.6, MT.iron, 0, 2.3, s * 1.6, 0.05); rb(g, 1.2, 1.0, 3.8, MT.paintRed, 0, 4.6, 0, 0.1);
    const pis = dyn(cyl(g, 0.22, 0.22, 2.0, MT.chrome, 0, 3.4, 0, 12)); const head = dyn(rb(g, 1.2, 0.35, 1.6, MT.steel, 0, 2.4, 0, 0.05));
    rb(g, 1.25, 0.12, 3.85, MT.hazard, 0, 5.1, 0, 0.03);
    anim = t => { const k = (t * 1.3) % 1, d = k < 0.15 ? k / 0.15 : Math.max(0, 1 - (k - 0.15) / 0.5); head.position.y = 2.4 - d * 0.75; pis.position.y = 3.4 - d * 0.75; };
  } else if (key === 'future') {
    for (const s of [-1, 1]) { rb(g, 0.6, 3.6, 0.6, MT.glossWhite, 0, 1.8, s * 1.6, 0.2); rb(g, 0.08, 3.0, 0.08, MT.neonCyan, 0.32, 1.8, s * 1.6, 0.02); }
    rb(g, 0.7, 0.5, 3.8, MT.glossWhite, 0, 3.7, 0, 0.2);
    const lm = new THREE.MeshBasicMaterial({ color: 0xff3ad8, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const laser = dyn(new THREE.Mesh(new THREE.PlaneGeometry(0.05, 3.0), lm)); laser.rotation.x = Math.PI / 2; laser.position.y = 2; g.add(laser);
    const fan = dyn(new THREE.Mesh(new THREE.PlaneGeometry(0.05, 3.0), lm)); fan.rotation.x = Math.PI / 2; fan.rotation.y = Math.PI / 2; fan.position.y = 2; g.add(fan);
    anim = t => { laser.position.y = BELT_Y + 0.3 + (Math.sin(t * 3) * 0.5 + 0.5) * 1.6; fan.position.x = Math.sin(t * 2) * 0.4; };
  } else {
    const ring = grp(g, 0, 2.3, 0); tor(ring, 2.0, 0.16, MT.starGold, 0, 0, 0).rotation.y = Math.PI / 2; const r2 = tor(ring, 1.7, 0.05, MT.cosmicPurple, 0, 0, 0); r2.rotation.y = Math.PI / 2;
    for (const s of [-1, 1]) cone(g, 0.4, 2.0, MT.spaceRock, 0, 0.3, s * 2.0, 6);
    const N = 40, pg = new THREE.BufferGeometry(), pa = new Float32Array(N * 3); pg.setAttribute('position', new THREE.BufferAttribute(pa, 3));
    const pts = new THREE.Points(pg, new THREE.PointsMaterial({ map: TEX.glow, color: 0xff9aff, size: 0.4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); pts.position.y = 2.3; g.add(pts);
    anim = t => { ring.rotation.x = t * 0.8; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2 + t * 2, r = 1.5 + Math.sin(i * 3 + t) * 0.3; pa[i * 3] = Math.sin(i + t) * 0.4; pa[i * 3 + 1] = Math.sin(a) * r; pa[i * 3 + 2] = Math.cos(a) * r; } pg.attributes.position.needsUpdate = true; };
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  bake(g);
  return { group: g, anim };
}

// =====================================================================
// ERA PORTAL (advance to the next era) and BUY PAD
// =====================================================================
export function buildPortal(era) {
  const g = new THREE.Group(), next = ERAS[Math.min(ERAS.length - 1, era + 1)], col = new THREE.Color(next.accent);
  const frameM = ERAS[era].frame;
  for (const s of [-1, 1]) rb(g, 1.0, 6.4, 1.0, frameM, s * 3.0, 3.2, 0, 0.2);
  rb(g, 7.0, 1.0, 1.1, frameM, 0, 6.8, 0, 0.2);
  const pm = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 6.2), pm); plane.position.y = 3.2; g.add(plane);
  const em = mat(col.getHex(), { e: col.getHex(), ei: 2.2, anim: true }); for (const s of [-1, 1]) rb(g, 0.14, 6.0, 0.14, em, s * 2.5, 3.2, 0.55, 0.04); rb(g, 5.2, 0.14, 0.14, em, 0, 6.25, 0.55, 0.04);
  g.userData.anim = t => { pm.opacity = 0.35 + Math.sin(t * 2) * 0.15; };
  return g;
}
// Generator: an era-styled power plant that makes cash on its own (no drops needed)
export function buildGenerator(era, tier) {
  const g = new THREE.Group(), E = ERAS[era], ac = new THREE.Color(E.accent).getHex(), glow = mat(ac, { e: ac, ei: 1.8, r: 0.3 }).clone(); glow.userData.anim = true;
  const body = E.kiosk, s = tier ? 1.25 : 1;
  rb(g, 3.0 * s, 0.4, 3.0 * s, E.plat.under, 0, 0.2, 0, 0.06);
  rb(g, 2.2 * s, 2.0 * s, 2.2 * s, body, 0, 1.4 * s, 0, 0.15);
  for (const x of [-1, 1]) for (const z of [-1, 1]) cyl(g, 0.12, 0.12, 2.2 * s, MT.iron, x * 1.05 * s, 1.3 * s, z * 1.05 * s, 6);
  const core = cyl(g, 0.45 * s, 0.45 * s, 1.6 * s, glow, 0, 2.6 * s, 0, 14); dyn(core);
  for (let i = 0; i < 3; i++) tor(g, 0.62 * s, 0.07, MT.copper, 0, (2.0 + i * 0.5) * s, 0).rotation.x = Math.PI / 2;
  const fan = grp(g, 0, 3.6 * s, 0); for (let i = 0; i < 3; i++) { const b = box(fan, 1.9 * s, 0.06, 0.32, MT.steel, 0, 0, 0); b.rotation.y = i * Math.PI / 3; } cyl(fan, 0.18, 0.18, 0.2, MT.iron, 0, 0, 0, 8);
  box(g, 0.08, 0.5 * s, 1.2 * s, glow, 1.12 * s, 1.4 * s, 0); box(g, 0.08, 0.5 * s, 1.2 * s, glow, -1.12 * s, 1.4 * s, 0);
  bake(g);
  return { group: g, anim(t) { fan.rotation.y = t * (tier ? 9 : 6); glow.emissiveIntensity = 1.5 + Math.sin(t * 5) * 0.5; core.scale.set(1, 1 + Math.sin(t * 7) * 0.04, 1); } };
}
// tycoon-style generator: a low open bin with corner posts; resources pop up out of it and fall back in
export function buildBin(era, i) {
  const g = new THREE.Group(), E = ERAS[era], ac = new THREE.Color(E.accent).getHex();
  if (E.key === 'medieval' || E.key === 'industrial') { // tycoon: Iron = red round basin of glowing molten iron · Oil = basin of black oil + pump
    const iron = E.key === 'medieval', k = 1 + i * 0.05, rim = mat(iron ? 0x9a2a22 : 0x6a2420, { r: 0.6, m: 0.3 });
    cyl(g, 1.9 * k, 2.0 * k, 0.4, MT.stoneDark, 0, 0.2, 0, 24); cyl(g, 1.72 * k, 1.82 * k, 1.1, rim, 0, 0.75, 0, 24, true);
    const liq = iron ? mat(0xff4a1a, { e: 0xff3a0a, ei: 2.2, r: 0.4 }) : mat(0x101014, { r: 0.08, m: 0.6 }); liq.userData.anim = true; liq.side = THREE.DoubleSide;
    const top = cyl(g, 1.6 * k, 1.6 * k, 0.08, liq, 0, 1.1, 0, 24);
    if (!iron) { const pj = grp(g, 0, 0, 0); box(pj, 0.25, 2.4, 0.25, MT.iron, -1.6 * k, 1.4, 0); const arm = box(pj, 2.2, 0.22, 0.22, MT.graphite, -1.6 * k, 2.6, 0); arm.userData.noMerge = true; }
    bake(g);
    return { group: g, top: 0.45, anim(t) { if (iron) liq.emissiveIntensity = 2 + Math.sin(t * 3 + i) * 0.5; top.position.y = 1.1 + Math.sin(t * 2 + i) * 0.03; } };
  }
  const W = 4.4, D = 3.2, H = 1.0, T = 0.3, k = 1 + i * 0.012;
  const wall = E.kiosk, trim = E.plat.edge || MT.stoneDark;
  rb(g, W + 0.3, 0.3, D + 0.3, trim, 0, 0.15, 0, 0.06);
  rb(g, W - 0.2, 0.2, D - 0.2, E.plat.under || MT.stoneDark, 0, 0.35, 0, 0.04);
  rb(g, W, H * k, T, wall, 0, 0.3 + H * k / 2, -D / 2 + T / 2, 0.06); rb(g, W, H * k, T, wall, 0, 0.3 + H * k / 2, D / 2 - T / 2, 0.06);
  rb(g, T, H * k, D, wall, -W / 2 + T / 2, 0.3 + H * k / 2, 0, 0.06); rb(g, T, H * k, D, wall, W / 2 - T / 2, 0.3 + H * k / 2, 0, 0.06);
  for (const x of [-1, 1]) for (const z of [-1, 1]) rb(g, 0.55, 1.7 * k, 0.55, trim, x * (W / 2 - 0.2), 0.3 + 0.85 * k, z * (D / 2 - 0.2), 0.08);
  const glow = mat(ac, { e: ac, ei: 1.6, r: 0.3 }).clone(); glow.userData.anim = true;
  if (i >= 4) { rb(g, W + 0.04, 0.08, 0.16, glow, 0, 0.3 + H * k + 0.02, -D / 2 + 0.15, 0.02); rb(g, W + 0.04, 0.08, 0.16, glow, 0, 0.3 + H * k + 0.02, D / 2 - 0.15, 0.02); }
  if (i >= 8) for (const x of [-1, 1]) for (const z of [-1, 1]) sph(g, 0.22, glow, x * (W / 2 - 0.2), 0.3 + 1.7 * k + 0.2, z * (D / 2 - 0.2), 10);
  bake(g);
  return { group: g, top: 0.45, anim(t) { glow.emissiveIntensity = 1.3 + Math.sin(t * 4 + i) * 0.5; } };
}
// tycoon-style button: green when you can afford it, red when you can't (w × d, square by default)
export function buildPad(color = 0x3aff5a, w = 2.6, d = 2.6) {
  const g = new THREE.Group(), sx = w / 2.6, sz = d / 2.6;
  rb(g, w, 0.24, d, mat(0x1c2027, { r: 0.5, m: 0.3 }), 0, 0.12, 0, 0.06);
  const m = mat(color, { e: color, ei: 1.2, r: 0.35 }).clone(); m.userData.anim = true;
  const top = rb(g, w - 0.55 * sx, 0.22, d - 0.55 * sz, m, 0, 0.3, 0, 0.08);
  const rg = new THREE.RingGeometry(1.42, 1.56, 4, 1); rg.rotateZ(Math.PI / 4); rg.scale(sx, sz, 1);
  const ring = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.25; g.add(ring);
  const bg = new THREE.CylinderGeometry(1.0, 1.25, 14, 4, 1, true); bg.rotateY(Math.PI / 4); bg.scale(sx, 1, sz);
  const bm = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.12, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  bm.position.y = 7.2; g.add(bm);
  g.userData.top = top; g.userData.ring = ring; g.userData.beam = bm; g.userData.hw = w / 2; g.userData.hd = d / 2;
  g.userData.setCol = c => { m.color.setHex(c); m.emissive.setHex(c); ring.material.color.setHex(c); bm.material.color.setHex(c); };
  return g;
}
