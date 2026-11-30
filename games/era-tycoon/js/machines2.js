// ERA TYCOON — machines for the nine newer eras: Bronze, Pharaohs, Classical, Renaissance, Sail, Atomic, Digital, Cyberpunk, Space.
// Same contracts as machines.js: droppers return { out, steam?, anim }, conveyors return update(), collectors { flash, update }, upgraders anim().
import { THREE, TEX, mat, MT, rb, box, cyl, sph, cone, tor, grp, beam, gear, mergeGeometries, dyn } from './gfx.js';
import { MAT2 as M } from './eras.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const BELT_Y = 1.0, W = 2.0;
const neon = (c, ei = 1.8) => mat(c, { e: c, ei, r: 0.3, anim: true });
function legs4(g, h, m, w = 1.45, d = 1.45, r = 0.09) { for (const x of [-w, w]) for (const z of [-d, d]) cyl(g, r, r * 1.15, h, m, x, h / 2, z, 8); }
function rockGeo(r, seed = 1, sq = 0.8) { const g = new THREE.DodecahedronGeometry(r, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.85 + (Math.sin(i * 12.9 + seed) * 0.5 + 0.5) * 0.3; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * sq, p.getZ(i) * k); } g.computeVertexNormals(); return g; }
const lathe = (pts, seg = 12) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
const mergedGeo = list => mergeGeometries(list.map(g => (g.index ? g.toNonIndexed() : g)).map(g => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; }));
const tt = (t, x, y, z) => { t.translate(x, y, z); return t; };

// ---------- resources ----------
export const RES2 = {
  copper: { geo: new THREE.BoxGeometry(0.5, 0.16, 0.26), mat: mat(0xd87a3a, { r: 0.3, m: 0.9 }), r: 0.08 },
  tin: { geo: (() => { const g = new THREE.CylinderGeometry(0.14, 0.16, 0.42, 8); g.rotateZ(Math.PI / 2); return g; })(), mat: mat(0xb8bcc0, { r: 0.35, m: 0.9 }), r: 0.14 },
  bronze: { geo: new THREE.CylinderGeometry(0.24, 0.24, 0.07, 18), mat: mat(0xc8903a, { r: 0.25, m: 1, e: 0x2a1400, ei: 0.4 }), r: 0.035 },
  sandblock: { geo: new THREE.BoxGeometry(0.44, 0.34, 0.44), mat: M.sandstone, r: 0.17 },
  scroll: { geo: (() => { const g = new THREE.CylinderGeometry(0.1, 0.1, 0.55, 10); g.rotateX(Math.PI / 2); return g; })(), mat: M.papyrus, r: 0.1 },
  scarab: { geo: (() => { const g = new THREE.SphereGeometry(0.2, 10, 8); g.scale(1, 0.6, 1.3); return g; })(), mat: mat(0x2a5ad8, { r: 0.15, m: 0.6, e: 0x0a1a6a, ei: 0.6 }), r: 0.12 },
  amphora: { geo: lathe([[0, 0], [0.12, 0.02], [0.2, 0.15], [0.2, 0.3], [0.1, 0.45], [0.07, 0.55], [0.1, 0.58], [0, 0.58]]), mat: M.terracotta, r: 0.0 },
  marble: { geo: new THREE.BoxGeometry(0.4, 0.4, 0.4), mat: M.marble, r: 0.2 },
  laurel: { geo: new THREE.TorusGeometry(0.2, 0.06, 6, 16), mat: mat(0xe8c040, { r: 0.3, m: 1 }), r: 0.06 },
  book: { geo: new THREE.BoxGeometry(0.42, 0.12, 0.32), mat: mat(0x8a1a2a, { r: 0.7 }), r: 0.06 },
  lens: { geo: new THREE.CylinderGeometry(0.22, 0.22, 0.06, 18), mat: mat(0xd8f0ff, { r: 0.05, m: 0.4, t: true, op: 0.7 }), r: 0.03 },
  spring: { geo: new THREE.TorusKnotGeometry(0.14, 0.035, 40, 6, 1, 6), mat: MT.brass, r: 0.16 },
  barrel: { geo: lathe([[0, 0], [0.16, 0], [0.2, 0.18], [0.16, 0.38], [0, 0.38]]), mat: mat(0x9a6a3a, { map: TEX.planks, r: 0.85 }), r: 0.0 },
  spice: { geo: (() => { const g = new THREE.SphereGeometry(0.22, 10, 8); g.scale(1, 0.8, 1); return g; })(), mat: mat(0xe87a2a, { r: 0.95 }), r: 0.17 },
  pearl: { geo: new THREE.SphereGeometry(0.17, 16, 12), mat: mat(0xf8f4ff, { r: 0.08, m: 0.3, e: 0x302838, ei: 0.5 }), r: 0.17 },
  tube: { geo: mergedGeo([new THREE.CylinderGeometry(0.11, 0.11, 0.32, 10), tt(new THREE.SphereGeometry(0.11, 10, 6), 0, 0.16, 0), tt(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 10), 0, -0.18, 0)]), mat: mat(0xffb070, { e: 0xff7a20, ei: 1.6, r: 0.2 }), r: 0.22 },
  rod: { geo: (() => { const g = new THREE.CylinderGeometry(0.08, 0.08, 0.6, 10); g.rotateZ(Math.PI / 2); return g; })(), mat: M.uranium, r: 0.08 },
  soda: { geo: lathe([[0, 0], [0.11, 0], [0.12, 0.2], [0.06, 0.34], [0.04, 0.46], [0, 0.46]]), mat: mat(0x3ab8a8, { r: 0.1, m: 0.2, t: true, op: 0.85 }), r: 0.0 },
  floppy: { geo: new THREE.BoxGeometry(0.4, 0.04, 0.4), mat: mat(0x2a4ad8, { r: 0.5 }), r: 0.02 },
  disc: { geo: new THREE.CylinderGeometry(0.26, 0.26, 0.02, 24), mat: mat(0xe0e8f0, { r: 0.08, m: 1, e: 0x2a2a5a, ei: 0.5 }), r: 0.01 },
  phone: { geo: new THREE.BoxGeometry(0.22, 0.05, 0.42), mat: mat(0x1a1c22, { r: 0.2, m: 0.5, e: 0x2a5aff, ei: 0.7 }), r: 0.025 },
  neonchip: { geo: new THREE.BoxGeometry(0.4, 0.08, 0.4), mat: mat(0xff2a9a, { e: 0xff2a9a, ei: 2.4, r: 0.3 }), r: 0.04 },
  shard: { geo: (() => { const g = new THREE.OctahedronGeometry(0.26, 0); g.scale(0.6, 1.4, 0.6); return g; })(), mat: mat(0x2af0ff, { e: 0x2af0ff, ei: 2.6, flat: true }), r: 0.3 },
  synth: { geo: (() => { const g = new THREE.SphereGeometry(0.2, 12, 10); g.scale(1, 1.1, 0.8); return g; })(), mat: mat(0xff3a4a, { e: 0xff1a3a, ei: 2.2, r: 0.3, m: 0.4 }), r: 0.2 },
  moonrock: { geo: rockGeo(0.28, 5, 0.75), mat: mat(0xb0b0a8, { map: TEX.stone, r: 1, flat: true }), r: 0.2 },
  fuel: { geo: (() => { const g = new THREE.CylinderGeometry(0.14, 0.14, 0.5, 12); g.rotateZ(Math.PI / 2); return g; })(), mat: mat(0xff8a2a, { e: 0xff5a10, ei: 1.0, r: 0.3, m: 0.5 }), r: 0.14 },
  sat: { geo: mergedGeo([new THREE.BoxGeometry(0.22, 0.22, 0.22), new THREE.BoxGeometry(0.7, 0.02, 0.18)]), mat: mat(0xd8dce4, { r: 0.3, m: 0.8, e: 0x1a2a5a, ei: 0.4 }), r: 0.11 },
};
// amphorae / barrels / bottles sit upright on their base: their origin is at the bottom, so rest radius 0 is right

// =====================================================================
// DROPPERS
// =====================================================================
export const DROP2 = {
  bronze: [
    (g) => { // Clay Kiln: beehive kiln on legs with a glowing mouth, ingots slide down a clay chute
      legs4(g, 2.2, M.terracotta, 1.3, 1.3, 0.16);
      const k = sph(g, 1.5, M.terracotta, 0, 3.4, 0, 18); k.scale.set(1, 0.95, 1); cyl(g, 1.55, 1.55, 0.3, MT.stoneDark, 0, 2.3, 0, 18);
      const glow = neon(0xff7a20, 2.2); const mouth = dyn(sph(g, 0.5, glow, 0, 2.9, 1.25, 12)); mouth.scale.set(1, 0.8, 0.4);
      cyl(g, 0.3, 0.35, 1.2, M.terracotta, 0.3, 5.0, -0.2, 10); const ch = rb(g, 0.5, 0.08, 1.4, M.terracotta, 0, 2.0, 0.6, 0.03); ch.rotation.x = -0.5;
      return { out: V(0, 2.1, 0), steam: V(0.3, 5.8, -0.2), anim(t, since) { glow.emissiveIntensity = 2 + Math.sin(t * 6) * 0.6 + (since < 0.3 ? 2 : 0); } };
    },
    (g) => { // Crucible Pourer: a tilting crucible of molten bronze on a wooden frame
      for (const s of [-1, 1]) { beam(g, V(-1.3, 0, s * 1.5), V(0, 4.6, s * 1.5), 0.12, MT.woodDark); beam(g, V(1.3, 0, s * 1.5), V(0, 4.6, s * 1.5), 0.12, MT.woodDark); }
      const ax = cyl(g, 0.08, 0.08, 3.2, M.bronzeM, 0, 4.2, 0, 8); ax.rotation.x = Math.PI / 2;
      const cr = grp(g, 0, 4.2, 0); cyl(cr, 0.6, 0.45, 1.0, MT.stoneDark, 0, -0.4, 0, 14, true); const melt = cyl(cr, 0.55, 0.55, 0.08, mat(0xffa030, { e: 0xff7010, ei: 2.6 }), 0, 0.05, 0, 14);
      const pour = dyn(cyl(g, 0.06, 0.04, 1.6, mat(0xffa030, { e: 0xff7010, ei: 2.8 }), 0.55, 2.9, 0, 6));
      return { out: V(0.5, 2.0, 0), anim(t, since, iv) { const k = Math.min(1, since / Math.min(0.6, iv * 0.4)); cr.rotation.z = -Math.sin(k * Math.PI) * 0.9; pour.visible = since < 0.35; } };
    },
    (g) => { // Ox Mill: big stone millstones turned by a beam, grinding ore
      cyl(g, 1.6, 1.7, 1.4, MT.stone, 0, 3.2, -0.2, 20); legs4(g, 2.5, MT.woodDark, 1.4, 1.2, 0.14);
      const top = grp(g, 0, 4.0, -0.2); cyl(top, 1.4, 1.4, 0.4, MT.stoneDark, 0, 0.1, 0, 20); const arm = rb(top, 4.6, 0.2, 0.25, MT.woodDark, 0, 0.6, 0, 0.05); cyl(top, 0.12, 0.12, 1.0, MT.woodDark, 0, 0.4, 0, 8);
      const ox = grp(top, 2.4, 0.2, 0); rb(ox, 0.9, 0.7, 0.5, MT.leather, 0, 0, 0, 0.2); sph(ox, 0.28, MT.leather, 0.5, 0.1, 0, 8); for (const s of [-1, 1]) cone(ox, 0.05, 0.3, MT.bone, 0.65, 0.35, s * 0.18, 5);
      return { out: V(0, 2.3, 0.2), anim(t) { top.rotation.y = t * 0.8; } };
    },
  ],
  egypt: [
    (g) => { // Shaduf Lever: counterweighted lever dipping a bucket of sand-blocks
      rb(g, 0.5, 4.0, 0.5, M.sandstone, -1.4, 2.0, -1.2, 0.08); rb(g, 0.5, 4.0, 0.5, M.sandstone, -1.4, 2.0, 1.2, 0.08); const ax = cyl(g, 0.08, 0.08, 2.8, MT.woodDark, -1.4, 3.9, 0, 8); ax.rotation.x = Math.PI / 2;
      const lev = grp(g, -1.4, 3.9, 0); rb(lev, 4.4, 0.16, 0.2, MT.woodDark, 0.8, 0, 0, 0.04); rb(lev, 0.8, 0.8, 0.8, M.sandstone, -1.3, -0.2, 0, 0.1);
      const bk = grp(lev, 2.8, 0, 0); cyl(bk, 0.02, 0.02, 1.0, MT.rope, 0, -0.5, 0, 4); cyl(bk, 0.35, 0.28, 0.4, M.papyrus, 0, -1.1, 0, 10, true);
      return { out: V(1.0, 2.4, 0), anim(t, since, iv) { const k = (since / iv) % 1; lev.rotation.z = -0.3 + Math.sin(k * Math.PI * 2) * 0.25; bk.rotation.z = -lev.rotation.z; } };
    },
    (g) => { // Obelisk Chute: a gold-tipped obelisk with a hieroglyph slot that blocks slide out of
      rb(g, 3.0, 0.8, 3.0, M.sandstone, 0, 2.2, 0, 0.05); legs4(g, 1.9, M.sandstone, 1.2, 1.2, 0.2);
      const ob = cyl(g, 0.5, 0.75, 4.4, M.sandstone, 0, 4.8, -0.4, 4); ob.rotation.y = Math.PI / 4; const cap = cone(g, 0.55, 0.8, M.gold2, 0, 7.4, -0.4, 4); cap.rotation.y = Math.PI / 4;
      const eye = neon(0x40a8ff, 1.4); for (let i = 0; i < 3; i++) box(g, 0.3, 0.12, 0.05, eye, 0, 4.0 + i * 0.7, 0.05);
      const door = dyn(box(g, 0.9, 0.8, 0.1, M.lapis, 0, 3.0, 0.9));
      return { out: V(0, 2.0, 0.4), anim(t, since) { door.position.y = since < 0.4 ? 3.5 : 3.0; eye.emissiveIntensity = 1.2 + Math.sin(t * 3) * 0.6; } };
    },
    (g) => { // Sphinx Dispenser: a crouching sphinx that 'coughs' scarabs from its mouth
      rb(g, 3.2, 1.2, 3.0, M.sandstone, 0, 1.8, -0.4, 0.2); legs4(g, 1.2, M.sandstone, 1.3, 1.2, 0.22);
      rb(g, 2.0, 1.4, 1.6, M.sandstone, 0, 2.9, -0.8, 0.4);
      const head = grp(g, 0, 3.7, 0.4); rb(head, 1.0, 1.1, 0.9, M.sandstone, 0, 0.3, 0, 0.25); for (const s of [-1, 1]) { const n = box(head, 0.18, 1.2, 0.8, M.lapis, s * 0.6, 0.1, -0.1); } box(head, 1.2, 0.2, 0.9, M.gold2, 0, 0.9, -0.1); const jaw = rb(head, 0.6, 0.18, 0.4, M.sandstone, 0, -0.35, 0.35, 0.05);
      return { out: V(0, 2.8, 0.9), anim(t, since) { head.rotation.x = since < 0.3 ? -0.25 : Math.sin(t * 0.8) * 0.04; } };
    },
  ],
  classical: [
    (g) => { // Aqueduct Spout: an arched aqueduct pouring amphorae from a lion's-head spout
      for (const s of [-1, 1]) rb(g, 0.6, 4.2, 0.8, M.marble, 0, 2.1, s * 1.5, 0.05); rb(g, 3.6, 0.6, 3.8, M.marble, 0, 4.4, 0, 0.05);
      const water = mat(0x4ab8e8, { e: 0x2a7ab8, ei: 0.5, t: true, op: 0.75, anim: true }); box(g, 3.2, 0.1, 1.0, water, 0, 4.72, 0);
      sph(g, 0.4, MT.gold, 0.4, 3.9, 0, 10); const str = dyn(cyl(g, 0.12, 0.12, 1.4, water, 0.4, 3.0, 0, 8));
      return { out: V(0.4, 2.3, 0), anim(t, since) { str.scale.y = since < 0.4 ? 1 : 0.4 + Math.sin(t * 9) * 0.05; water.opacity = 0.65 + Math.sin(t * 3) * 0.1; } };
    },
    (g) => { // Olive Press: a giant screw press squeezing marble blocks out (tradition says olives)
      for (const x of [-1.3, 1.3]) for (const z of [-1.3, 1.3]) cyl(g, 0.25, 0.3, 4.6, M.marble, x, 2.3, z, 12);
      rb(g, 3.4, 0.5, 3.4, M.marble, 0, 4.8, 0, 0.05);
      const scr = grp(g, 0, 4.0, 0); cyl(scr, 0.2, 0.2, 2.2, MT.woodDark, 0, 0.6, 0, 10); for (let i = 0; i < 6; i++) tor(scr, 0.28, 0.05, MT.woodDark, 0, i * 0.3, 0).rotation.x = Math.PI / 2; const pl = rb(scr, 1.8, 0.3, 1.8, MT.woodDark, 0, -0.5, 0, 0.05);
      const bar = rb(g, 3.0, 0.12, 0.12, MT.woodDark, 0, 5.4, 0, 0.03); dyn(bar);
      return { out: V(0, 2.4, 0), anim(t, since, iv) { const k = Math.min(1, since / (iv * 0.5)); scr.position.y = 4.0 - Math.sin(k * Math.PI) * 0.7; scr.rotation.y = t * 1.2; bar.rotation.y = t * 1.2; } };
    },
    (g) => { // Catapult: flings golden laurels onto the belt
      rb(g, 2.8, 0.4, 2.4, MT.woodDark, -0.4, 1.8, 0, 0.05); legs4(g, 1.6, MT.woodDark, 1.2, 1.0, 0.14);
      for (const s of [-1, 1]) beam(g, V(-0.6, 2.0, s * 0.9), V(-0.6, 3.8, s * 0.6), 0.1, MT.woodDark); const ax = cyl(g, 0.08, 0.08, 1.6, M.bronzeM, -0.6, 3.6, 0, 8); ax.rotation.x = Math.PI / 2;
      const arm = grp(g, -0.6, 3.6, 0); rb(arm, 0.2, 2.6, 0.2, MT.wood, 0, 1.0, 0, 0.04); cyl(arm, 0.35, 0.25, 0.25, MT.leather, 0, 2.3, 0, 10, true); sph(g, 0.5, MT.stoneDark, -1.6, 2.4, 0, 8);
      return { out: V(0.6, 3.2, 0), anim(t, since, iv) { const k = since / Math.min(0.8, iv * 0.5); arm.rotation.z = k < 1 ? -1.2 + Math.sin(Math.min(1, k) * Math.PI / 2) * 1.6 : 0.4 - Math.min(1, (k - 1) * 0.5) * 1.6; } };
    },
  ],
  renaissance: [
    (g) => { // Printing Press: screw press with a platen that slams down and spits out books
      for (const s of [-1, 1]) rb(g, 0.35, 4.6, 0.35, M.teak, 0, 2.3, s * 1.5, 0.05); rb(g, 0.6, 0.6, 3.6, M.teak, 0, 4.6, 0, 0.05); rb(g, 2.8, 0.3, 2.4, M.teak, 0, 1.9, 0, 0.05);
      const pl = grp(g, 0, 3.4, 0); rb(pl, 1.6, 0.3, 1.8, MT.iron, 0, 0, 0, 0.05); cyl(pl, 0.12, 0.12, 1.2, MT.brass, 0, 0.7, 0, 8);
      const handle = grp(g, 0, 4.2, 0); rb(handle, 2.4, 0.1, 0.1, MT.brass, 0, 0, 0, 0.03); sph(handle, 0.15, MT.brass, 1.2, 0, 0, 8);
      for (let i = 0; i < 4; i++) box(g, 0.5, 0.06, 0.4, M.parchment, -1.0, 2.1 + i * 0.07, -0.9);
      return { out: V(0.8, 2.3, 0), anim(t, since, iv) { const k = Math.min(1, since / (iv * 0.35)); pl.position.y = 3.4 - Math.sin(k * Math.PI) * 0.9; handle.rotation.y = Math.sin(k * Math.PI) * 1.2; } };
    },
    (g) => { // Ornithopter: Da Vinci's flapping flying machine hovering over the belt, dropping lenses
      for (const s of [-1, 1]) beam(g, V(s * 1.4, 0, -1.4), V(0, 5.0, -1.4), 0.08, M.teak); rb(g, 0.3, 0.3, 1.6, M.teak, 0, 5.0, -0.7, 0.04);
      const fly = grp(g, 0, 4.6, 0); rb(fly, 0.6, 0.4, 1.8, M.teak, 0, 0, 0, 0.1); const wl = grp(fly, -0.3, 0.15, 0), wr = grp(fly, 0.3, 0.15, 0);
      for (const [w, s] of [[wl, -1], [wr, 1]]) { beam(w, V(0, 0, 0), V(s * 2.0, 0, 0.4), 0.04, M.teak); const sail = box(w, 2.0, 0.02, 1.0, M.parchment, s * 1.0, 0, 0.1); }
      return { out: V(0, 4.0, 0), anim(t) { fly.position.y = 4.6 + Math.sin(t * 2) * 0.25; wl.rotation.z = -Math.sin(t * 8) * 0.5; wr.rotation.z = Math.sin(t * 8) * 0.5; } };
    },
    (g) => { // Clockwork Tower: a clock tower whose gears spin and hands tick out springs
      rb(g, 2.4, 3.0, 2.4, M.terracotta, 0, 3.5, -0.6, 0.05); legs4(g, 2.0, M.teak, 1.2, 1.2, 0.15); cone(g, 1.9, 1.6, M.teak, 0, 5.8, -0.6, 4).rotation.y = Math.PI / 4;
      cyl(g, 0.9, 0.9, 0.1, M.parchment, 0, 3.8, 0.62, 20).rotation.x = Math.PI / 2; const hh = grp(g, 0, 3.8, 0.7); box(hh, 0.06, 0.6, 0.04, MT.dark, 0, 0.3, 0); const mh = grp(g, 0, 3.8, 0.72); box(mh, 0.05, 0.8, 0.04, MT.dark, 0, 0.4, 0);
      const g1 = dyn(gear(g, 0.6, 0.15, 12, MT.brass, 1.3, 3.2, -0.6)); g1.rotation.z = Math.PI / 2; const g2 = dyn(gear(g, 0.4, 0.15, 9, MT.brass, 1.3, 4.1, -0.2)); g2.rotation.z = Math.PI / 2;
      return { out: V(0, 2.2, 0.6), anim(t) { mh.rotation.z = -t * 0.8; hh.rotation.z = -t * 0.07; g1.rotation.x = t; g2.rotation.x = -t * 1.5; } };
    },
  ],
  sail: [
    (g) => { // Cargo Crane: a ship's yard crane swinging cargo nets of barrels
      cyl(g, 0.25, 0.3, 5.4, M.teak, -1.3, 2.7, 0, 10); for (const z of [-1.2, 1.2]) beam(g, V(-1.3, 0, z), V(-1.3, 3, 0), 0.08, M.teak);
      const boom = grp(g, -1.3, 4.8, 0); beam(boom, V(0, 0, 0), V(2.6, 0.6, 0), 0.1, M.teak); for (let i = 0; i < 4; i++) beam(boom, V(0, 0.6, 0), V(i * 0.7, 0.2 + i * 0.12, 0), 0.015, MT.rope);
      const net = grp(boom, 2.4, 0.4, 0); cyl(net, 0.015, 0.015, 1.4, MT.rope, 0, -0.7, 0, 4); const n = sph(net, 0.5, MT.rope, 0, -1.6, 0, 8); n.material = mat(0xd8c08a, { r: 1, ds: true }); n.material.wireframe = true;
      return { out: V(1.1, 2.4, 0), anim(t, since) { boom.rotation.y = Math.sin(t * 0.7) * 0.2; net.rotation.z = Math.sin(t * 2) * 0.1; } };
    },
    (g) => { // Cannon Battery: a cannon that fires sacks of spice with a puff of smoke
      rb(g, 2.6, 0.6, 2.4, M.teak, -0.3, 2.0, 0, 0.05); legs4(g, 1.7, M.teak, 1.1, 1.0, 0.13); for (const z of [-0.9, 0.9]) { const w = cyl(g, 0.45, 0.45, 0.15, M.teak, -0.6, 2.4, z, 12); w.rotation.x = Math.PI / 2; }
      const can = grp(g, -0.6, 2.9, 0); const bar = cyl(can, 0.32, 0.38, 2.2, MT.iron, 0.6, 0, 0, 14); bar.rotation.z = -Math.PI / 2 + 0.5; tor(can, 0.36, 0.06, MT.brass, 1.5, 0.55, 0).rotation.y = Math.PI / 2;
      const flash = dyn(sph(g, 0.4, mat(0xffc060, { e: 0xffa020, ei: 3 }), 1.0, 3.6, 0, 8));
      return { out: V(1.1, 3.4, 0), steam: V(1.1, 3.8, 0), anim(t, since) { can.position.x = -0.6 - (since < 0.2 ? (0.2 - since) * 2 : 0); flash.visible = since < 0.12; } };
    },
    (g) => { // Treasure Chest: a giant chest whose lid creaks open and pearls tumble out
      rb(g, 2.6, 1.4, 1.8, M.teak, 0, 3.0, -0.4, 0.06); legs4(g, 2.3, M.teak, 1.2, 1.0, 0.14); for (const x of [-0.9, 0.9]) box(g, 0.15, 1.45, 1.85, MT.brass, x, 3.0, -0.4);
      const lid = grp(g, 0, 3.7, -1.3); const l = rb(lid, 2.6, 0.5, 1.8, M.teak, 0, 0.25, 0.9, 0.15); box(lid, 0.3, 0.3, 0.1, MT.gold, 0, 0.1, 1.82);
      for (let i = 0; i < 6; i++) sph(g, 0.17, MT.gold, -0.8 + i * 0.32, 3.75, -0.2 + (i % 2) * 0.3, 8);
      const ch = rb(g, 0.6, 0.06, 1.2, M.teak, 0, 2.4, 0.5, 0.02); ch.rotation.x = -0.6;
      return { out: V(0, 2.4, 0.2), anim(t, since, iv) { const k = Math.min(1, since / (iv * 0.6)); lid.rotation.x = -Math.sin(k * Math.PI) * 1.1; } };
    },
  ],
  atomic: [
    (g) => { // Cooling Tower: a mini hyperboloid cooling tower venting steam, glowing rods inside
      const tw = new THREE.Mesh(lathe([[1.4, 0], [1.0, 1.4], [0.85, 2.6], [1.0, 3.6]], 20), M.atomicTeal === undefined ? MT.concrete : MT.concrete); tw.position.set(0, 2.2, -0.5); tw.castShadow = true; g.add(tw);
      legs4(g, 2.2, MT.chrome, 1.3, 1.3, 0.1); cyl(g, 1.45, 1.45, 0.2, M.atomicTeal, 0, 2.2, -0.5, 20); box(g, 3.0, 0.1, 0.2, MT.hazard, 0, 2.9, 0.96);
      const glow = neon(0x6aff4a, 2.2); for (let i = 0; i < 3; i++) dyn(cyl(g, 0.08, 0.08, 1.2, glow, -0.4 + i * 0.4, 2.9, -0.5, 6));
      return { out: V(0, 2.0, 0.3), steam: V(0, 6.0, -0.5), anim(t, since) { glow.emissiveIntensity = 1.8 + Math.sin(t * 4) * 0.5 + (since < 0.3 ? 2 : 0); } };
    },
    (g) => { // Rocket Gantry: a shiny tail-fin rocket that pops open its hatch to drop uranium rods
      for (const x of [-1.4, 1.4]) rb(g, 0.25, 6.0, 0.25, MT.paintRed, x, 3.0, -1.3, 0.04); for (let y = 1; y < 6; y += 1.2) rb(g, 3.0, 0.1, 0.1, MT.paintRed, 0, y, -1.3, 0.02);
      const r = grp(g, 0, 2.0, -0.2); cyl(r, 0.55, 0.6, 2.8, MT.chrome, 0, 1.4, 0, 14); cone(r, 0.55, 1.2, MT.paintRed, 0, 3.4, 0, 14); for (let i = 0; i < 3; i++) { const a = i / 3 * 6.28; const f = box(r, 0.08, 0.9, 0.6, MT.paintRed, Math.cos(a) * 0.6, 0.3, Math.sin(a) * 0.6); f.rotation.y = -a; }
      cyl(r, 0.2, 0.2, 0.06, M.uranium, 0, 1.6, 0.58, 10).rotation.x = Math.PI / 2; const flame = dyn(cone(g, 0.3, 0.9, mat(0xffb040, { e: 0xff7020, ei: 3 }), 0, 1.7, -0.2, 8)); flame.rotation.x = Math.PI;
      return { out: V(0, 2.4, 0.5), anim(t, since) { r.position.y = 2.0 + Math.sin(t * 2) * 0.05; flame.scale.y = 0.6 + Math.sin(t * 25) * 0.2; } };
    },
    (g) => { // Tube Radio Stack: a wall of glowing vacuum-tube radios with a big dial
      rb(g, 3.0, 2.6, 1.4, mat(0x8a5a32, { map: TEX.planks, r: 0.5 }), 0, 3.6, -0.9, 0.15); legs4(g, 2.3, MT.chrome, 1.3, 1.1, 0.08);
      const grill = mat(0xe8d8b0, { r: 0.8 }); box(g, 1.2, 1.2, 0.05, grill, -0.6, 3.7, -0.18); const dial = grp(g, 0.8, 3.7, -0.15); cyl(dial, 0.45, 0.45, 0.06, MT.chrome, 0, 0, 0, 20).rotation.x = Math.PI / 2; box(dial, 0.04, 0.4, 0.03, MT.paintRed, 0, 0.2, 0.05);
      const tg = neon(0xffa050, 1.8); for (let i = 0; i < 5; i++) cyl(g, 0.12, 0.12, 0.4, tg, -1.1 + i * 0.55, 5.1, -0.9, 8);
      return { out: V(0, 2.3, 0.2), anim(t, since) { dial.rotation.z = Math.sin(t * 0.7) * 1.2; tg.emissiveIntensity = 1.4 + Math.sin(t * 9) * 0.3 + (since < 0.25 ? 1.5 : 0); } };
    },
  ],
  digital: [
    (g) => { // Server Rack: a tall rack with blinking lights; floppies eject from a slot
      rb(g, 2.2, 4.6, 1.6, MT.graphite, 0, 3.0, -1.0, 0.06); legs4(g, 0.8, MT.graphite, 1.0, 0.7, 0.08); rb(g, 2.6, 0.2, 2.8, M.beige, 0, 2.2, 0, 0.03);
      const led = mat(0x3aff8a, { e: 0x3aff8a, ei: 2, anim: true }), led2 = mat(0x3a8aff, { e: 0x3a8aff, ei: 2, anim: true });
      for (let r = 0; r < 8; r++) { box(g, 1.9, 0.38, 0.05, M.beige, 0, 1.2 + r * 0.5, -0.18); box(g, 0.1, 0.08, 0.06, r % 2 ? led : led2, 0.7, 1.2 + r * 0.5, -0.15); }
      return { out: V(0, 2.4, 0.4), anim(t) { led.emissiveIntensity = (Math.sin(t * 13) > 0 ? 2.4 : 0.3); led2.emissiveIntensity = (Math.sin(t * 7 + 1) > 0 ? 2.4 : 0.3); } };
    },
    (g) => { // Satellite Dish: a rotating dish beaming down discs
      rb(g, 1.2, 2.2, 1.2, M.beige, -0.8, 1.1, -1.0, 0.08); cyl(g, 0.15, 0.15, 2.0, MT.chrome, -0.8, 3.2, -1.0, 8);
      const dish = grp(g, -0.8, 4.2, -1.0); const d = new THREE.Mesh(new THREE.SphereGeometry(1.4, 20, 8, 0, Math.PI * 2, 0, 0.9), mat(0xf0f0f0, { r: 0.4, ds: true })); d.rotation.x = -Math.PI / 2 - 0.6; d.position.z = 0.3; dish.add(d); cyl(dish, 0.04, 0.04, 1.4, MT.chrome, 0, 0.3, 0.9, 6).rotation.x = 0.9;
      const beamM = new THREE.MeshBasicMaterial({ color: 0x3a8aff, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }); const bm = dyn(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.4, 2.2, 10, 1, true), beamM)); bm.position.set(0, 3.2, 0); g.add(bm);
      rb(g, 2.6, 0.2, 2.6, MT.graphite, 0, 2.0, 0, 0.03); legs4(g, 1.9, MT.graphite, 1.2, 1.2, 0.07);
      return { out: V(0, 2.3, 0), anim(t, since) { dish.rotation.y = Math.sin(t * 0.5) * 0.8; beamM.opacity = since < 0.4 ? 0.6 : 0.15; } };
    },
    (g) => { // 3D Printer: a gantry printer whose head zips around building phones
      for (const x of [-1.3, 1.3]) for (const z of [-1.3, 1.3]) rb(g, 0.18, 4.6, 0.18, MT.graphite, x, 2.3, z, 0.03); rb(g, 2.9, 0.2, 2.9, MT.graphite, 0, 4.6, 0, 0.03); rb(g, 2.6, 0.15, 2.6, M.beige, 0, 2.6, 0, 0.03);
      const rail = grp(g, 0, 4.3, 0); rb(rail, 0.15, 0.15, 2.7, MT.chrome, 0, 0, 0, 0.02); const head = grp(rail, 0, -0.2, 0); rb(head, 0.4, 0.4, 0.4, MT.paintBlue, 0, 0, 0, 0.06); cone(head, 0.1, 0.25, MT.brass, 0, -0.3, 0, 8).rotation.x = Math.PI;
      const hot = neon(0xff6a2a, 1.6); box(g, 0.6, 0.04, 0.9, hot, 0, 2.7, 0);
      return { out: V(0, 2.3, 0), anim(t) { rail.position.x = Math.sin(t * 3) * 0.9; head.position.z = Math.cos(t * 4.3) * 0.9; } };
    },
  ],
  cyber: [
    (g) => { // Neon Vending Machine: a glowing vending machine that spits neon chips
      rb(g, 2.0, 4.0, 1.4, mat(0x1a1a24, { r: 0.3, m: 0.6 }), 0, 2.8, -1.0, 0.1); legs4(g, 0.8, MT.graphite, 0.9, 0.6, 0.08); rb(g, 2.6, 0.2, 2.8, M.asphalt, 0, 2.0, 0, 0.03);
      const scr = neon(0xff2a9a, 2.2); box(g, 1.4, 2.0, 0.05, scr, -0.2, 3.3, -0.28); const side = neon(0x2af0ff, 2); box(g, 0.1, 3.6, 0.05, side, 0.85, 2.8, -0.28);
      for (let i = 0; i < 4; i++) box(g, 1.2, 0.05, 0.3, MT.chrome, -0.2, 2.6 + i * 0.5, -0.35);
      return { out: V(0, 2.3, 0.2), anim(t, since) { scr.emissiveIntensity = 1.6 + (Math.sin(t * 17) > 0.6 ? 1 : 0) + (since < 0.2 ? 2 : 0); side.emissiveIntensity = 1.5 + Math.sin(t * 5) * 0.5; } };
    },
    (g) => { // Hacker Drone: a quad drone that hovers above the belt and drops data shards
      for (const x of [-1.4, 1.4]) rb(g, 0.25, 5.2, 0.25, MT.graphite, x, 2.6, -1.3, 0.04); rb(g, 3.0, 0.2, 0.3, MT.graphite, 0, 5.2, -1.3, 0.04); const pad = neon(0x2af0ff, 1.2); box(g, 2.6, 0.05, 0.4, pad, 0, 5.32, -1.3);
      const dr = grp(g, 0, 4.0, 0); rb(dr, 0.9, 0.35, 0.9, MT.graphite, 0, 0, 0, 0.12); const eye = neon(0xff2a9a, 2.4); sph(dr, 0.15, eye, 0, -0.1, 0.45, 10); const props = [];
      for (const [x, z] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) { beam(dr, V(0, 0, 0), V(x, 0.1, z), 0.04, MT.graphite); const p = grp(dr, x, 0.2, z); box(p, 0.7, 0.02, 0.08, MT.chrome); props.push(p); }
      return { out: V(0, 3.4, 0), anim(t) { dr.position.set(Math.sin(t * 0.9) * 0.3, 4.0 + Math.sin(t * 2.1) * 0.25, Math.cos(t * 0.7) * 0.2); dr.rotation.y = Math.sin(t * 0.5) * 0.5; props.forEach(p => p.rotation.y = t * 30); } };
    },
    (g) => { // Holo Billboard: a giant flickering hologram ad with a synth-heart beating inside
      for (const x of [-1.3, 1.3]) rb(g, 0.3, 6.4, 0.3, MT.graphite, x, 3.2, -1.2, 0.04); rb(g, 3.2, 0.3, 0.5, MT.graphite, 0, 6.4, -1.2, 0.04);
      const holo = new THREE.MeshBasicMaterial({ color: 0xff3ab8, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }); const pl = dyn(new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.4), holo)); pl.position.set(0, 4.8, -1.2); g.add(pl);
      const heart = dyn(sph(g, 0.5, mat(0xff3a4a, { e: 0xff1a3a, ei: 2.5, anim: true }), 0, 4.8, -1.1, 12)); rb(g, 2.6, 0.2, 2.6, M.asphalt, 0, 2.1, 0, 0.03); legs4(g, 2.0, MT.graphite, 1.2, 1.2, 0.07);
      return { out: V(0, 2.4, 0), anim(t, since) { const b = 1 + Math.max(0, Math.sin(t * 7)) * 0.2 + (since < 0.25 ? 0.3 : 0); heart.scale.setScalar(b); holo.opacity = 0.3 + (Math.sin(t * 23) > 0.85 ? 0.3 : 0.1); holo.color.setHSL(0.9 + Math.sin(t * 0.5) * 0.1, 1, 0.6); } };
    },
  ],
  space: [
    (g) => { // Mining Rover: a six-wheeled rover drilling moon rock out of a crater
      rb(g, 2.6, 0.6, 2.0, M.hull, -0.2, 2.8, -0.4, 0.1); legs4(g, 2.5, MT.chrome, 1.2, 1.0, 0.08); for (const x of [-1.2, 0, 1.2]) for (const z of [-1.5, 0.7]) { const w = cyl(g, 0.35, 0.35, 0.3, MT.dark, x - 0.2, 2.6, z, 10); w.rotation.x = Math.PI / 2; }
      const mast = grp(g, -0.8, 3.1, -0.6); cyl(mast, 0.06, 0.06, 1.2, MT.chrome, 0, 0.6, 0, 6); rb(mast, 0.4, 0.25, 0.25, MT.graphite, 0, 1.25, 0, 0.04);
      const drill = grp(g, 0.6, 2.6, 0.4); cone(drill, 0.25, 1.0, MT.steel, 0, -0.4, 0, 8).rotation.x = Math.PI; for (let i = 0; i < 3; i++) tor(drill, 0.2 - i * 0.05, 0.03, MT.steel, 0, -0.2 - i * 0.25, 0).rotation.x = Math.PI / 2;
      return { out: V(0.6, 1.9, 0.4), anim(t) { mast.rotation.y = Math.sin(t * 0.6) * 1.2; drill.rotation.y = t * 12; } };
    },
    (g) => { // Launch Pad: a little rocket that lifts off and comes back, dropping fuel cells
      rb(g, 2.8, 0.3, 2.8, MT.concrete, 0, 2.2, 0, 0.03); legs4(g, 2.1, MT.hazard, 1.2, 1.2, 0.1); box(g, 2.0, 0.02, 2.0, MT.hazard, 0, 2.37, 0);
      for (const x of [-1.2, 1.2]) rb(g, 0.2, 4.2, 0.2, MT.paintRed, x, 4.4, -1.1, 0.03);
      const rk = grp(g, 0, 2.4, -0.4); cyl(rk, 0.35, 0.4, 1.8, M.hull, 0, 0.9, 0, 12); cone(rk, 0.35, 0.7, MT.paintRed, 0, 2.15, 0, 12); const fl = cone(rk, 0.25, 0.8, mat(0xffb040, { e: 0xff7020, ei: 3 }), 0, -0.4, 0, 8); fl.rotation.x = Math.PI;
      return { out: V(0, 2.6, 0.5), anim(t, since, iv) { const k = (since / iv) % 1; rk.position.y = 2.4 + Math.max(0, Math.sin(k * Math.PI)) * 2.0; fl.scale.y = 0.6 + Math.sin(t * 30) * 0.3; } };
    },
    (g) => { // Orbital Elevator: a cable climbing up out of sight with cargo pods bringing satellites down
      cyl(g, 0.08, 0.08, 9.2, MT.chrome, 0, 4.6, -0.8, 6); rb(g, 2.6, 0.4, 2.6, M.hull, 0, 2.0, -0.2, 0.1); legs4(g, 1.8, MT.chrome, 1.2, 1.2, 0.08); const ring = neon(0xffb84a, 1.4); tor(g, 0.5, 0.06, ring, 0, 2.3, -0.8).rotation.x = Math.PI / 2;
      const pod = grp(g, 0, 6, -0.8); cyl(pod, 0.5, 0.5, 0.8, M.hull, 0, 0, 0, 12); box(pod, 1.8, 0.04, 0.5, M.solar, 0, 0, 0);
      return { out: V(0, 2.5, 0.2), anim(t, since, iv) { const k = (since / iv) % 1; pod.position.y = 2.9 + (1 - k) * 5.6; pod.rotation.y = t * 0.6; } };
    },
  ],
};

// =====================================================================
// CONVEYORS — from x=0 to x=len, belt top at BELT_Y. Return update(dt, speed, t).
// =====================================================================
function beltMesh(g, len, tex, color, rep, w = W - 0.1) { const bt = tex.clone(); bt.needsUpdate = true; bt.repeat.set(len / rep, 1); const bm = mat(color, { map: bt, r: 0.85, anim: true }); box(g, len, 0.1, w, bm, len / 2, BELT_Y - 0.05, 0); return bt; }
function glowStrips(g, len, color, rep = 2) { const mt = TEX.maglev.clone(); mt.needsUpdate = true; mt.repeat.set(len / rep, 1); const sm = new THREE.MeshBasicMaterial({ map: mt, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color }); for (const s of [-0.6, 0.6]) { const st = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.22), sm); st.rotation.x = -Math.PI / 2; st.position.set(len / 2, BELT_Y + 0.01, s); g.add(st); } return mt; }
export const CONV2 = {
  bronze(g, len) {
    for (let x = 1; x < len; x += 3.5) for (const s of [-1, 1]) { const p = cyl(g, 0.32, 0.25, BELT_Y - 0.1, M.terracotta, x, (BELT_Y - 0.1) / 2, s * (W / 2), 10); }
    for (const s of [-1, 1]) rb(g, len + 0.4, 0.14, 0.14, M.bronzeM, len / 2, BELT_Y + 0.05, s * (W / 2 + 0.08), 0.03);
    const bt = beltMesh(g, len, TEX.beltWood, 0xd8c08a, 1.6); return (dt, sp) => { bt.offset.x -= dt * sp / 1.6; };
  },
  egypt(g, len) {
    for (let x = 0.8; x < len; x += 3.2) rb(g, 0.8, BELT_Y - 0.2, W + 0.6, M.sandstone, x, (BELT_Y - 0.2) / 2, 0, 0.05);
    for (const s of [-1, 1]) { rb(g, len + 0.4, 0.25, 0.3, M.sandstone, len / 2, BELT_Y - 0.05, s * (W / 2 + 0.15), 0.04); box(g, len + 0.4, 0.06, 0.32, M.gold2, len / 2, BELT_Y + 0.1, s * (W / 2 + 0.15)); }
    const bt = beltMesh(g, len, TEX.beltWood, 0xe8c890, 1.2); for (let x = 2; x < len; x += 6) { const ob = cone(g, 0.25, 1.4, M.sandstone, x, 0.7, -(W / 2 + 0.7), 4); ob.rotation.y = Math.PI / 4; cone(g, 0.12, 0.3, M.gold2, x, 1.55, -(W / 2 + 0.7), 4); }
    return (dt, sp) => { bt.offset.x -= dt * sp / 1.2; };
  },
  classical(g, len) {
    for (let x = 1; x < len; x += 4) for (const s of [-1, 1]) cyl(g, 0.18, 0.22, BELT_Y - 0.1, M.marble, x, (BELT_Y - 0.1) / 2, s * (W / 2 - 0.1), 12);
    for (const s of [-1, 1]) rb(g, len + 0.4, 0.4, 0.2, M.marble, len / 2, BELT_Y + 0.05, s * (W / 2 + 0.1), 0.06);
    const water = TEX.maglev.clone(); water.needsUpdate = true; water.repeat.set(len / 3, 1); box(g, len, 0.1, W - 0.1, mat(0x5ac0f0, { map: water, e: 0x2a7ab8, ei: 0.6, r: 0.1, anim: true }), len / 2, BELT_Y - 0.05, 0);
    return (dt, sp) => { water.offset.x -= dt * sp / 3; };
  },
  renaissance(g, len) {
    for (let x = 1; x < len; x += 3.6) for (const s of [-1, 1]) rb(g, 0.3, BELT_Y - 0.15, 0.3, M.teak, x, (BELT_Y - 0.15) / 2, s * (W / 2 - 0.1), 0.04);
    for (const s of [-1, 1]) rb(g, len + 0.4, 0.2, 0.14, MT.gold, len / 2, BELT_Y + 0.02, s * (W / 2 + 0.07), 0.04);
    const bt = beltMesh(g, len, TEX.belt, 0x8a2a3a, 1.5); const gs = []; for (let x = 2; x < len; x += 7) { const ge = dyn(gear(g, 0.45, 0.12, 10, MT.brass, x, BELT_Y - 0.2, W / 2 + 0.3)); ge.rotation.x = Math.PI / 2; gs.push(ge); }
    return (dt, sp) => { bt.offset.x -= dt * sp / 1.5; gs.forEach(x => x.rotation.y -= dt * sp / 0.45); };
  },
  sail(g, len) {
    for (let x = 0.8; x < len; x += 3) rb(g, 0.4, BELT_Y - 0.1, W + 0.5, M.teak, x, (BELT_Y - 0.1) / 2, 0, 0.04);
    for (const s of [-1, 1]) { const r = cyl(g, 0.06, 0.06, len + 0.4, MT.rope, len / 2, BELT_Y + 0.35, s * (W / 2 + 0.15), 6); r.rotation.z = Math.PI / 2; for (let x = 0; x <= len; x += 3) cyl(g, 0.07, 0.07, 0.5, M.teak, x, BELT_Y + 0.15, s * (W / 2 + 0.15), 6); }
    const bt = beltMesh(g, len, TEX.planks, 0xb88a5a, 2.0); const pw = [0, len].map(x => { const w = dyn(cyl(g, 0.5, 0.5, 0.15, M.teak, x, BELT_Y - 0.2, W / 2 + 0.3, 12)); w.rotation.x = Math.PI / 2; return w; });
    return (dt, sp) => { bt.offset.x -= dt * sp / 2; pw.forEach(w => w.rotation.y -= dt * sp / 0.5); };
  },
  atomic(g, len) {
    for (let x = 1; x < len; x += 3.2) for (const s of [-1, 1]) { const l = cyl(g, 0.07, 0.12, BELT_Y - 0.1, MT.chrome, x, (BELT_Y - 0.1) / 2, s * (W / 2 - 0.1), 8); }
    for (const s of [-1, 1]) { rb(g, len + 0.4, 0.3, 0.16, M.chromeRed, len / 2, BELT_Y - 0.02, s * (W / 2 + 0.06), 0.06); box(g, len + 0.4, 0.05, 0.18, MT.chrome, len / 2, BELT_Y + 0.15, s * (W / 2 + 0.06)); }
    const bt = beltMesh(g, len, TEX.hazard, 0xf0f0f0, 1.0); return (dt, sp) => { bt.offset.x -= dt * sp / 1.0; };
  },
  digital(g, len) {
    rb(g, len + 0.4, BELT_Y - 0.1, W + 0.2, M.beige, len / 2, (BELT_Y - 0.1) / 2, 0, 0.08);
    box(g, len, 0.06, W - 0.1, MT.dark, len / 2, BELT_Y - 0.03, 0); const mt = glowStrips(g, len, 0x3a8aff, 1.5);
    for (let x = 1; x < len; x += 2.5) box(g, 0.1, 0.06, 0.1, mat(0x3aff8a, { e: 0x3aff8a, ei: 2 }), x, BELT_Y - 0.1, W / 2 + 0.11);
    return (dt, sp) => { mt.offset.x -= dt * sp / 1.5; };
  },
  cyber(g, len) {
    for (let x = 1.5; x < len; x += 4) rb(g, 0.9, BELT_Y - 0.25, 0.6, M.asphalt, x, (BELT_Y - 0.25) / 2, 0, 0.1);
    rb(g, len + 0.4, 0.3, W + 0.2, MT.graphite, len / 2, BELT_Y - 0.25, 0, 0.08); box(g, len, 0.05, W - 0.1, mat(0x14141c, { r: 0.1, m: 0.7 }), len / 2, BELT_Y - 0.08, 0);
    const a = glowStrips(g, len, 0xff2a9a, 2); for (const s of [-1, 1]) rb(g, len + 0.4, 0.05, 0.08, s < 0 ? M.cyberPink : M.cyberCyan, len / 2, BELT_Y + 0.3, s * (W / 2 + 0.05), 0.02);
    for (const s of [-1, 1]) rb(g, len + 0.4, 0.4, 0.05, mat(0x2af0ff, { t: true, op: 0.18, e: 0x2af0ff, ei: 0.4 }), len / 2, BELT_Y + 0.1, s * (W / 2 + 0.05), 0.01);
    return (dt, sp) => { a.offset.x -= dt * sp / 2; };
  },
  space(g, len) {
    for (let x = 1; x < len; x += 4) rb(g, 0.6, BELT_Y - 0.2, W + 0.4, M.hull, x, (BELT_Y - 0.2) / 2, 0, 0.08);
    for (const s of [-1, 1]) { rb(g, len + 0.4, 0.2, 0.2, MT.chrome, len / 2, BELT_Y - 0.05, s * (W / 2 + 0.05), 0.05); box(g, len + 0.4, 0.04, 0.22, MT.hazard, len / 2, BELT_Y + 0.07, s * (W / 2 + 0.05)); }
    const bt = beltMesh(g, len, TEX.plate, 0xb0b8c4, 1.4); const lamps = []; for (let x = 1; x < len; x += 5) lamps.push(dyn(sph(g, 0.1, mat(0xffb84a, { e: 0xff9a2a, ei: 2.5, anim: true }), x, BELT_Y + 0.25, -(W / 2 + 0.05), 8)));
    return (dt, sp, t) => { bt.offset.x -= dt * sp / 1.4; lamps.forEach((l, i) => l.material.emissiveIntensity = Math.sin(t * 6 - i) > 0 ? 2.5 : 0.3); };
  },
};

// =====================================================================
// COLLECTORS — origin at belt end, extends to +x ~3.2 (collision box is already there)
// =====================================================================
export const COL2 = {
  bronze(g) { const d = sph(g, 1.9, M.terracotta, 1.9, 0, 0, 18); d.scale.set(1, 1.1, 1.1); const gm = neon(0xff8a2a, 2.2); const m = rb(g, 0.2, 1.3, 1.4, gm, 0.1, 0.9, 0, 0.1); cyl(g, 0.3, 0.3, 0.8, M.terracotta, 2.2, 2.3, 0.5, 10); return { flash: { m: gm, base: 2.2 } }; },
  egypt(g) { const p = cone(g, 2.6, 4.0, M.sandstone, 1.9, 2.0, 0, 4); p.rotation.y = Math.PI / 4; cone(g, 0.5, 0.8, M.gold2, 1.9, 3.8, 0, 4).rotation.y = Math.PI / 4; const gm = neon(0xffc040, 1.8); box(g, 0.1, 1.4, 1.0, gm, 0.25, 0.8, 0); for (const s of [-1, 1]) box(g, 0.25, 1.8, 0.3, M.lapis, 0.3, 0.9, s * 0.65); return { flash: { m: gm, base: 1.8 } }; },
  classical(g) { rb(g, 3.6, 0.4, 4.2, M.marble, 1.9, 0.2, 0, 0.05); for (const z of [-1.6, -0.55, 0.55, 1.6]) cyl(g, 0.22, 0.26, 3.0, M.marble, 0.4, 1.9, z, 12); rb(g, 3.6, 0.5, 4.2, M.marble, 1.9, 3.6, 0, 0.05); const r = cone(g, 2.4, 1.0, M.marble, 1.9, 4.3, 0, 4); r.scale.set(0.8, 1, 1.2); r.rotation.y = Math.PI / 4; const gm = neon(0xffd34a, 1.4); box(g, 2.4, 2.6, 3.0, gm, 2.2, 1.7, 0); return { flash: { m: gm, base: 1.4 } }; },
  renaissance(g) { rb(g, 3.4, 3.4, 4.0, mat(0xf0d8b8, { r: 0.9 }), 1.9, 1.7, 0, 0.08); const d = sph(g, 1.2, M.terracotta, 1.9, 3.6, 0, 16); d.scale.y = 0.8; cone(g, 0.15, 0.6, MT.gold, 1.9, 4.8, 0, 8); const gm = neon(0xffd34a, 1.6); box(g, 0.1, 1.8, 1.4, gm, 0.15, 1.0, 0); for (const s of [-1, 1]) cyl(g, 0.15, 0.15, 3.0, M.marble, 0.15, 1.6, s * 1.0, 10); return { flash: { m: gm, base: 1.6 } }; },
  sail(g) { const h = rb(g, 3.4, 2.2, 3.6, M.teak, 1.9, 1.3, 0, 0.6); h.scale.set(1, 1, 1); rb(g, 3.6, 0.3, 3.8, mat(0x2a3a5a, { r: 0.7 }), 1.9, 2.5, 0, 0.1); cyl(g, 0.12, 0.12, 5.0, M.teak, 2.2, 4.5, 0, 8); const s = box(g, 0.05, 2.2, 2.6, M.sailcloth, 2.3, 4.6, 0); const gm = neon(0xffd34a, 1.6); box(g, 0.1, 1.0, 1.4, gm, 0.15, 1.3, 0); return { flash: { m: gm, base: 1.6 } }; },
  atomic(g) { const b = cyl(g, 2.0, 2.0, 4.0, MT.concrete, 1.9, 0.3, 0, 20, false); b.rotation.x = Math.PI / 2; b.scale.set(1, 1, 1); const gm = neon(0x6aff4a, 1.8); box(g, 0.1, 1.2, 1.6, gm, 0.0, 0.9, 0); const sign = cyl(g, 0.5, 0.5, 0.05, mat(0xffe02a, { r: 0.5 }), 0.05, 2.4, 0, 16); sign.rotation.z = Math.PI / 2; for (let i = 0; i < 3; i++) { const bl = box(g, 0.06, 0.3, 0.12, MT.dark, 0.0, 2.4 + Math.sin(i * 2.09) * 0.22, Math.cos(i * 2.09) * 0.22); bl.rotation.x = -i * 2.09; } return { flash: { m: gm, base: 1.8 } }; },
  digital(g) { rb(g, 3.4, 3.6, 4.2, M.beige, 1.9, 1.8, 0, 0.1); const led = mat(0x3a8aff, { e: 0x3a8aff, ei: 2, anim: true }); for (let r = 0; r < 5; r++) box(g, 0.05, 0.1, 3.4, led, 0.18, 0.8 + r * 0.55, 0); const gm = neon(0x3aff8a, 1.6); box(g, 0.1, 0.6, 1.2, gm, 0.15, 0.5, 0); return { flash: { m: gm, base: 1.6 }, update: t => { led.emissiveIntensity = 1.2 + Math.sin(t * 6) * 0.8; } }; },
  cyber(g) { rb(g, 2.4, 4.6, 2.6, mat(0x1a1a24, { r: 0.3, m: 0.6 }), 1.9, 2.3, 0, 0.1); const gm = neon(0xff2a9a, 2.2); box(g, 0.1, 1.6, 1.8, gm, 0.65, 2.6, 0); const sign = neon(0x2af0ff, 2.4); box(g, 0.1, 0.5, 2.4, sign, 0.65, 4.2, 0); box(g, 0.1, 0.5, 1.4, M.cyberYellow, 0.65, 0.8, 0); return { flash: { m: gm, base: 2.2 }, update: t => { sign.emissiveIntensity = Math.sin(t * 19) > 0.7 ? 0.6 : 2.4; } }; },
  space(g) { rb(g, 3.4, 3.4, 4.2, M.hull, 1.9, 1.7, 0, 0.3); box(g, 0.1, 2.0, 2.6, MT.hazard, 0.18, 1.2, 0); const gm = neon(0xffb84a, 1.8); box(g, 0.12, 1.6, 2.0, gm, 0.2, 1.1, 0); const light = grp(g, 1.9, 3.6, 0); const lm = sph(light, 0.25, mat(0xff4a2a, { e: 0xff2a10, ei: 3 }), 0, 0, 0, 10); return { flash: { m: gm, base: 1.8 }, update: t => { light.rotation.y = t * 4; lm.position.x = Math.sin(t * 4) * 0.05; } }; },
};

// =====================================================================
// UPGRADERS — straddle the belt, centred at origin. Return anim(t).
// =====================================================================
function arch(g, m, h = 4.2, top = true) { for (const s of [-1, 1]) rb(g, 0.5, h, 0.6, m, 0, h / 2, s * 1.7, 0.08); if (top) rb(g, 0.7, 0.5, 4.0, m, 0, h, 0, 0.08); }
export const UPG2 = {
  bronze(g) { arch(g, M.terracotta); const h = grp(g, 0, 3.6, 0); cyl(h, 0.08, 0.08, 1.2, MT.woodDark, 0, -0.6, 0, 6); rb(h, 0.9, 0.5, 1.0, M.bronzeM, 0, -1.3, 0, 0.08); return t => { const k = (t * 1.5) % 1; h.position.y = 3.6 - (k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8) * 0.9; }; },
  egypt(g) { arch(g, M.sandstone, 4.4); const eye = grp(g, 0, 3.0, 0); tor(eye, 0.7, 0.1, M.gold2, 0, 0, 0).rotation.y = Math.PI / 2; const pu = neon(0x40a8ff, 2.4); sph(eye, 0.3, pu, 0, 0, 0, 12); const bm = new THREE.MeshBasicMaterial({ color: 0xffd060, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }); const b = dyn(new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.0, 16, 1, true), bm)); b.position.y = 1.9; g.add(b); return t => { eye.position.y = 3.0 + Math.sin(t * 2) * 0.15; eye.rotation.x = t; bm.opacity = 0.25 + Math.sin(t * 5) * 0.1; }; },
  classical(g) { arch(g, M.marble, 4.0); const sc = grp(g, 0, 2.5, 0); const ax = cyl(sc, 0.15, 0.15, 3.4, M.teak, 0, 0, 0, 8); ax.rotation.x = Math.PI / 2; for (let i = 0; i < 18; i++) { const b = box(sc, 0.06, 0.6, 0.18, MT.brass, 0, Math.cos(i * 0.7) * 0.3, -1.5 + i * 0.17); b.rotation.x = i * 0.7; } return t => { sc.rotation.z = t * 3; }; },
  renaissance(g) { arch(g, M.teak, 4.0, false); rb(g, 0.6, 0.3, 4.0, MT.brass, 0, 4.0, 0, 0.05); const pots = []; for (const z of [-1.0, 1.0]) { cyl(g, 0.45, 0.35, 0.8, MT.copper, 0, 3.4, z, 12); pots.push(dyn(sph(g, 0.3, mat(0x7aff9a, { e: 0x3aff6a, ei: 1.8, t: true, op: 0.8, anim: true }), 0, 3.85, z, 10))); } beam(g, V(0, 3.9, -1.0), V(0, 3.0, 0), 0.05, MT.copper); beam(g, V(0, 3.9, 1.0), V(0, 3.0, 0), 0.05, MT.copper); return t => { pots.forEach((p, i) => p.scale.setScalar(0.8 + Math.abs(Math.sin(t * 4 + i)) * 0.35)); }; },
  sail(g) { arch(g, M.teak, 4.4); const w = grp(g, 0, 3.0, 0); tor(w, 0.9, 0.08, M.teak, 0, 0, 0).rotation.y = Math.PI / 2; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; beam(w, V(0, 0, 0), V(0, Math.sin(a) * 1.25, Math.cos(a) * 1.25), 0.05, M.teak); } cyl(w, 0.18, 0.18, 0.2, MT.brass, 0, 0, 0, 10).rotation.z = Math.PI / 2; return t => { w.rotation.x = t * 1.4; }; },
  atomic(g) { arch(g, M.atomicTeal, 4.2); const gun = grp(g, 0, 3.6, 0); cyl(gun, 0.25, 0.25, 0.8, MT.chrome, 0, 0, 0, 12); for (let i = 0; i < 3; i++) tor(gun, 0.32, 0.04, M.chromeRed, 0, -0.2 - i * 0.18, 0).rotation.x = Math.PI / 2; const ring = dyn(tor(g, 0.5, 0.05, M.uranium, 0, 2.6, 0)); ring.rotation.x = Math.PI / 2; return t => { const k = (t * 1.2) % 1; ring.position.y = 3.1 - k * 1.6; ring.scale.setScalar(0.5 + k * 1.2); }; },
  digital(g) { arch(g, M.beige, 4.2); const sm = new THREE.MeshBasicMaterial({ color: 0x3a8aff, transparent: true, opacity: 0.4, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }); const pl = dyn(new THREE.Mesh(new THREE.PlaneGeometry(0.06, 3.2), sm)); pl.rotation.x = Math.PI / 2; g.add(pl); const pl2 = dyn(new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3.2), new THREE.MeshBasicMaterial({ color: 0x3a8aff, transparent: true, opacity: 0.1, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }))); pl2.rotation.y = Math.PI / 2; pl2.position.y = 2.2; g.add(pl2); return t => { pl.position.y = 1.3 + (Math.sin(t * 3) * 0.5 + 0.5) * 2.0; }; },
  cyber(g) { arch(g, M.asphalt, 4.4); for (const s of [-1, 1]) rb(g, 0.06, 3.8, 0.06, s < 0 ? M.cyberPink : M.cyberCyan, 0.28, 2.1, s * 1.7, 0.02); const ring = grp(g, 0, 2.6, 0); tor(ring, 1.3, 0.06, M.cyberPink, 0, 0, 0).rotation.y = Math.PI / 2; const r2 = tor(ring, 1.1, 0.03, M.cyberCyan, 0, 0, 0); r2.rotation.y = Math.PI / 2; const grid = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2a9a, wireframe: true, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })); grid.rotation.y = Math.PI / 2; grid.position.y = 2.6; dyn(grid); g.add(grid); return t => { ring.rotation.x = t * 1.6; grid.material.opacity = 0.3 + (Math.sin(t * 13) > 0.8 ? 0.4 : 0.1); }; },
  space(g) { arch(g, M.hull, 4.0); const arr = grp(g, 0, 4.6, 0); for (const s of [-1, 1]) { const p = box(arr, 1.8, 0.05, 1.2, M.solar, 0, 0, s * 1.2); } cyl(arr, 0.08, 0.08, 0.5, MT.chrome, 0, -0.25, 0, 6); const zap = dyn(cyl(g, 0.04, 0.04, 3.0, mat(0xffb84a, { e: 0xff9a2a, ei: 3, anim: true }), 0, 2.9, 0, 6)); return t => { arr.rotation.y = t * 0.6; zap.material.emissiveIntensity = Math.sin(t * 11) > 0 ? 3 : 0.4; }; },
};
