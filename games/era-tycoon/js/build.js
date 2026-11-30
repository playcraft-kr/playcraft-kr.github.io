// ERA TYCOON — the tower itself. Every floor is bought part by part (floor, walls, windows, stairs, furniture),
// styled by the era it was built in. Floors 1–5 hold your era factories; floors 6–99 are sky floors you keep stacking.
// Every finished floor makes your weapon hit harder and your builder run faster.
import { THREE, mat, MT, box, cyl, sph, cone, grp, optimize, labelSprite, drawLabel } from './gfx.js';
import { buildPad, ERAS, NE } from './machines.js';
import { phys } from './player.js';
import { FH, PLAT } from './world.js';
import { E, paced } from './ctx.js';

export const MAXF = NE, ERA_FLOORS = NE, /* tycoon: 7 floors, one per age */ HX = PLAT.w / 2, HZ = PLAT.d / 2, WT = 0.5;
export const PARTS = ['Floor', 'Walls', 'Windows', 'Stairs', 'Lights'];
const PDESC = ['A solid floor to stand on', 'Four strong walls', 'Glass windows all around', 'A staircase up to the next floor', 'Furniture and lights — finishes the floor'];
const PMUL = [1, 1.5, 1.2, 1.3, 1.8], ERA_P = [0, 500, 800, 1500, 300], 
  BASE = ERAS.map(e => e.base);

// ---------- rules ----------
export const isDone = f => !!f && f.length >= 5;
export const floorsDone = tw => tw.reduce((a, f) => a + (isDone(f) ? 1 : 0), 0);
export const skyDone = tw => tw.reduce((a, f, i) => a + (i >= ERA_FLOORS && isDone(f) ? 1 : 0), 0);
// finished floors make you tougher and faster (weapons come from the weapon racks)
export function stats(F) { return { F, hp: 100 + F * 12, spd: 1 + Math.min(F, 60) * 0.01, jump: 11.6 + Math.min(F, 30) * 0.06 }; }
// highest floor whose base exists: era floors come from era portals, sky floors are bought
export function topFloor(tw, era) { let top = Math.min(era, ERA_FLOORS - 1); if (era >= ERA_FLOORS - 1) for (let i = ERA_FLOORS; i < MAXF; i++) { if ((tw[i] || []).length >= 1) top = i; else break; } return top; }
// next part: finish every floor you have, bottom up; the next floor's base only once the top floor is finished
// (era floors 2–5 are opened by the era portal instead)
export function nextPart(tw, era) {
  const top = topFloor(tw, era);
  for (let i = 0; i <= top; i++) { const f = tw[i] || []; if (f.length < 5) return { f: i, k: Math.max(f.length, i < ERA_FLOORS ? 1 : 0) }; }
  if (top < ERA_FLOORS - 1 || top + 1 >= MAXF) return null;
  return { f: top + 1, k: 0 };
}
export function partName(np) { if (np.f >= ERA_FLOORS) return `Floor ${np.f + 1} ${PARTS[np.k]}`; const E0 = ERAS[Math.min(NE - 1, np.f)], w = WALLN[np.f] || E0.name.split(' ')[0]; return np.k === 1 ? `${w} Walls` : PARTS[np.k]; }
const PT = [null, [600, 2000, 15000, 120000, 1e6, 7e6, 5e7], [900, 3500, 25000, 180000, 1.4e6, 9e6, 7e7], [1200, 6000, 30000, 90000, 800000, 6e6, 4.5e7], [300, 1000, 8000, 60000, 500000, 4e6, 3e7]];
PT.forEach(row => { if (row) row.forEach((v, f) => { row[f] = paced(f, v); }); });
const WALLN = ['Stone', 'Bronze', 'Castle', 'Brick', 'Space', 'Neon', 'Plasma'];
export const partPrice = (f, k) => f < ERA_FLOORS ? (k === 0 ? 0 : f < 7 ? PT[k][f] : PT[k][6] * Math.pow(8, f - 6)) : Math.round(60 * Math.pow(1.32, f - ERA_FLOORS) * PMUL[k]);
export const eraParts = (tw, e) => Math.max(0, ((tw[e] || []).length) - 1); // walls/windows/stairs/furniture on an era floor

// ---------- era styles ----------
const STY = ERAS.map(e => e.sty);
const SCAF = { slab: mat(0xc8a878, { map: MT.wood.map, r: 0.9 }), pole: mat(0xe0a030, { r: 0.6, m: 0.3 }) };

// ---------- layout ----------
const WALL_H = FH - PLAT.top - 0.7;            // floor surface to underside of the next slab
const AX0 = HX, AXM = HX + 2.6, AX1 = HX + 5.2;  // stair annex on the east side: two strips
const STEPS = 24, SZ = 17, RUN = (SZ * 2) / STEPS, RISE = FH / STEPS;
const NS_WIN = [-21, -14, -7, 7, 14, 21], EW_WIN = [-11, -4, 4, 11], WW = 4.4, WV0 = 2.6, WV1 = 7.4, WR = 2.3, WV = 5.2;
const ANNEX_OPEN = [{ u0: 17.2, u1: 22.8, v0: 0, v1: 5 }, { u0: -22.8, u1: -17.2, v0: 0, v1: 5 }];
const DOOR = { u0: -4.5, u1: 4.5, v0: 0, v1: 6 };
// sides: along x at z=±HZ (north -, south +) and along z at x=±HX (west -, east +)
const SIDES = [{ ax: 'x', c: -1, n: 'N' }, { ax: 'x', c: 1, n: 'S' }, { ax: 'z', c: -1, n: 'W' }, { ax: 'z', c: 1, n: 'E' }];
function wallPieces(len, hgt, open) {
  const out = [], cuts = [...new Set([-len / 2, len / 2, ...open.flatMap(o => [o.u0, o.u1])])].sort((a, b) => a - b);
  for (let i = 0; i < cuts.length - 1; i++) {
    const a = cuts[i], b = cuts[i + 1], m = (a + b) / 2, os = open.filter(o => o.u0 <= m && o.u1 >= m).sort((p, q) => p.v0 - q.v0);
    let v = 0; for (const o of os) { if (o.v0 > v + 0.01) out.push([a, b, v, o.v0]); v = Math.max(v, o.v1); } if (hgt > v + 0.01) out.push([a, b, v, hgt]);
  }
  return out;
}
const overlaps = (o, list) => list.some(d => o.u0 < d.u1 + 0.4 && o.u1 > d.u0 - 0.4);

export class TowerBuilder {
  constructor(scene, opts = {}) {
    this.scene = scene; this.xf = opts.xf || null; this.ox = this.xf ? this.xf.x : opts.ox || 0; this.remote = !!opts.remote; this.g = grp(scene, this.ox, 0, this.xf ? this.xf.z : 0); if (this.xf) this.g.rotation.y = this.xf.r; this.chunks = []; this.boxes = []; this.tw = []; this.era = 0;
    this.provider = { collect: (x, z, r, out) => { if (this.xf) [x, z] = this.xf.inv(x, z); else x -= this.ox; if (x < -HX - r - 1 || x > AX1 + r + 1 || Math.abs(z) > HZ + r + 1) return; const i0 = Math.floor((phys.fy + 1) / FH); for (let i = Math.max(0, i0 - 1); i <= Math.min(this.boxes.length - 1, i0 + 1); i++) { const bs = this.boxes[i]; if (bs) for (const b of bs) out.add(b); } } };
    phys.providers.push(this.provider);
    if (this.remote) { this.crown = grp(this.g, 0, MAXF * FH, 0); this.crown.visible = false; return; }
    this.sign = labelSprite(['YOUR TOWER', '0 / 99 floors'], { w: 7, acc: '#ffd34a' }); this.sign.position.set(-16, 8.5, HZ + 3); this.sign.visible = false;
    const mk = (col, l1, l2) => { const p = buildPad(col); p.userData.beam.visible = false; scene.add(p); const lab = labelSprite([l1, l2], { plain: true, w: 4.2 }); lab.position.y = 3; p.add(lab); p.userData.lab = lab; return p; };
    this.buyPad = mk(0xffc040, 'Tower', ''); this.groundPad = mk(0xffc040, 'Tower', ''); this.groundPad.position.set(8, 0.05, HZ + 5.5);
    this.liftPad = mk(0x40c8ff, '', ''); this.liftPad.visible = false;  // tycoon-style: no elevator, you walk the stairs
    this.crown = grp(scene, 0, MAXF * FH, 0); this.crown.visible = false;
    cyl(this.crown, 6, 6.4, 2.2, MT.gold, 0, 1.1, 0, 28, true);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; cone(this.crown, 0.9, 3.2, MT.gold, Math.cos(a) * 5.8, 3.6, Math.sin(a) * 5.8, 6); sph(this.crown, 0.5, mat(0xff3a5a, { e: 0xff1a3a, ei: 1.2 }), Math.cos(a) * 5.8, 5.4, Math.sin(a) * 5.8, 8); }
  }
  floorY(i) { return i * FH + PLAT.top; }
  hasSlab(i) { return i <= topFloor(this.tw, this.era); }
  topFloor() { return topFloor(this.tw, this.era); }
  // ---------- geometry for one floor ----------
  addFloor(g, i, boxes) {
    const parts = this.tw[i] || [], n = parts.length, fy = this.floorY(i);
    const S = k => STY[Math.min(NE - 1, parts[k] ?? Math.min(i, NE - 1))];
    const B = (x0, x1, z0, z1, b0, t0, extra) => boxes.push({ minx: x0, maxx: x1, minz: z0, maxz: z1, bottom: b0, top: t0, ...extra });
    const landings = st => { for (const s of [-1, 1]) { box(g, AX1 - AX0, 0.5, HZ - SZ, st, (AX0 + AX1) / 2, fy - 0.25, s * (SZ + HZ) / 2); B(AX0, AX1, s > 0 ? SZ : -HZ, s > 0 ? HZ : -SZ, fy - 1.2, fy); box(g, 0.25, 1.1, HZ - SZ, MT.iron, AX1 - 0.12, fy + 0.55, s * (SZ + HZ) / 2); B(AX1 - 0.25, AX1, s > 0 ? SZ : -HZ, s > 0 ? HZ : -SZ, fy, fy + 1.1); box(g, AX1 - AX0, 1.1, 0.25, MT.iron, (AX0 + AX1) / 2, fy + 0.55, s * (HZ - 0.12)); B(AX0, AX1, s > 0 ? HZ - 0.25 : -HZ, s > 0 ? HZ : -HZ + 0.25, fy, fy + 1.1); } };
    const stairs = (st, rail) => {
      const even = i % 2 === 0, x0 = even ? AX0 : AXM, x1 = even ? AXM : AX1;
      for (let k = 0; k < STEPS; k++) {
        const za = even ? SZ - RUN * (k + 1) : -SZ + RUN * k, zb = za + RUN, top = fy + RISE * (k + 1), h = top - fy;
        box(g, x1 - x0, h, RUN, st, (x0 + x1) / 2, fy + h / 2, (za + zb) / 2); B(x0, x1, za, zb, fy, top);
      }
      if (rail) for (let k = 2; k < STEPS; k += 4) { const z = even ? SZ - RUN * (k + 0.5) : -SZ + RUN * (k + 0.5); cyl(g, 0.06, 0.06, 1.1, MT.iron, AX1 - 0.15, fy + RISE * (k + 1) + 0.55, z, 6); }
      B(AX1 - 0.2, AX1, -SZ, SZ, fy - 0.5, fy + FH + 1.1); // outer guard so you can't step off the side
    };
    if (i > topFloor(this.tw, this.era)) return; // no base until you get there
    // 0: slab (era floors get theirs from the factory platform)
    if ((i >= ERA_FLOORS || this.remote) && n >= 1) { const s0 = S(0); box(g, HX * 2, 0.4, HZ * 2, s0.slab, 0, fy - 0.2, 0); box(g, HX * 2, 0.7, HZ * 2, s0.under, 0, fy - 0.75, 0); for (const s of [-1, 1]) { box(g, HX * 2 + 0.4, 0.22, 0.4, s0.trim, 0, fy + 0.02, s * HZ); box(g, 0.4, 0.22, HZ * 2 + 0.4, s0.trim, s * HX, fy + 0.02, 0); } B(-HX, HX, -HZ, HZ, fy - 1.2, fy); }
    if (i >= ERA_FLOORS && n < 1) return;
    landings(S(0).under === MT.stoneDark ? MT.stone : S(0).slab);
    // 1-2: walls with window openings
    if (n >= 2) {
      const ws = S(1), win = n >= 3, st2 = win ? S(2) : null;
      for (const sd of SIDES) {
        const len = sd.ax === 'x' ? HX * 2 : HZ * 2, c = sd.c * ((sd.ax === 'x' ? HZ : HX) - WT / 2);
        const doors = [...(sd.n === 'E' ? ANNEX_OPEN : []), ...(sd.n === 'S' && i === 0 ? [DOOR] : [])];
        const wins = win ? (sd.ax === 'x' ? NS_WIN : EW_WIN).map(m => ({ u0: m - WW / 2, u1: m + WW / 2, v0: WV0, v1: WV1 })).filter(o => !overlaps(o, doors)) : [];
        // tycoon-style: plain concrete walls with big ROUND window holes
        const circles = win ? (sd.ax === 'x' ? NS_WIN : EW_WIN).filter(m => !overlaps({ u0: m - WW / 2, u1: m + WW / 2 }, doors)) : [];
        for (const [a, b, v0, v1] of wallPieces(len, WALL_H, doors)) {
          const inside = circles.filter(m => m - WR > a + 0.2 && m + WR < b - 0.2 && WV - WR > v0 + 0.2 && WV + WR < v1 - 0.2);
          if (!inside.length) { const L = b - a, H = v1 - v0, m = (a + b) / 2; if (sd.ax === 'x') box(g, L, H, WT, ws.wall, m, fy + (v0 + v1) / 2, c); else box(g, WT, H, L, ws.wall, c, fy + (v0 + v1) / 2, m); continue; }
          const sh = new THREE.Shape(); sh.moveTo(a, v0); sh.lineTo(b, v0); sh.lineTo(b, v1); sh.lineTo(a, v1); sh.lineTo(a, v0);
          for (const m of inside) { const h = new THREE.Path(), yb = WV - 1.9, yc = WV + 0.2; h.moveTo(m - WR, yb); h.lineTo(m - WR, yc); h.absarc(m, yc, WR, Math.PI, 0, true); h.lineTo(m + WR, yb); h.lineTo(m - WR, yb); sh.holes.push(h); } /* arched windows */
          const geo = new THREE.ExtrudeGeometry(sh, { depth: WT, bevelEnabled: false, curveSegments: 22 }); const uv = geo.attributes.uv; for (let q = 0; q < uv.count; q++) uv.setXY(q, uv.getX(q) * 0.12, uv.getY(q) * 0.12);
          const mesh = new THREE.Mesh(geo, ws.wall); mesh.castShadow = mesh.receiveShadow = true;
          if (sd.ax === 'x') mesh.position.set(0, fy, c - WT / 2); else { mesh.rotation.y = -Math.PI / 2; mesh.position.set(c + WT / 2, fy, 0); }
          g.add(mesh);
          if (false) for (const m of inside) { const ring = new THREE.Mesh(new THREE.TorusGeometry(WR, 0.16, 6, 28), st2.frame); if (sd.ax === 'x') ring.position.set(m, fy + WV, c + sd.c * (WT / 2 + 0.02)); else { ring.rotation.y = Math.PI / 2; ring.position.set(c + sd.c * (WT / 2 + 0.02), fy + WV, m); } g.add(ring); }
        }
        // collision: the wall minus doorways
        for (const [a, b, v0, v1] of wallPieces(len, WALL_H, doors)) { if (sd.ax === 'x') B(a, b, c - WT / 2, c + WT / 2, fy + v0, fy + v1, { wall: true }); else B(c - WT / 2, c + WT / 2, a, b, fy + v0, fy + v1, { wall: true }); }
      }
      { // outside accent band in the era's colour (neon for the later eras)
        const ek = Math.min(NE - 1, parts[1]), ac = ek === 0 ? 0x4a8ad8 : new THREE.Color(ERAS[ek].accent).getHex(), glow = ek >= 8 ? mat(ac, { e: ac, ei: 1.3, r: 0.4 }) : mat(ac, { r: 0.6, m: 0.1 }), yb = fy + WALL_H - 1.0;
        for (const s of [-1, 1]) { box(g, HX * 2 + 0.3, 1.1, 0.14, glow, 0, yb, s * (HZ + 0.07)); box(g, 0.14, 1.1, HZ * 2 + 0.3, glow, s * (HX + 0.07), yb, 0); }
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 1.0, WALL_H, 1.0, ws.trim, sx * (HX - 0.3), fy + WALL_H / 2, sz * (HZ - 0.3));
      for (const s of [-1, 1]) { box(g, HX * 2 + 0.3, 0.5, 0.7, ws.trim, 0, fy + WALL_H - 0.25, s * (HZ - 0.2)); box(g, 0.7, 0.5, HZ * 2 + 0.3, ws.trim, s * (HX - 0.2), fy + WALL_H - 0.25, 0); }
      if (i === 0) { box(g, 10, 1.0, 1.2, ws.trim, 0, fy + DOOR.v1 + 0.5, HZ); for (const s of [-1, 1]) box(g, 1.0, DOOR.v1, 1.2, ws.trim, s * 5, fy + DOOR.v1 / 2, HZ); }
    }
    // flat roof with a parapet on top of the highest floor (you can walk up there with the stairs)
    if (n >= 2 && i === topFloor(this.tw, this.era) && i + 1 < MAXF) {
      const ry = this.floorY(i + 1), rs = S(1);
      box(g, HX * 2, 0.4, HZ * 2, S(0).slab, 0, ry - 0.2, 0); box(g, HX * 2, 0.7, HZ * 2, S(0).under, 0, ry - 0.75, 0); B(-HX, HX, -HZ, HZ, ry - 1.2, ry);
      for (const s of [-1, 1]) { box(g, HX * 2, 1.1, 0.4, rs.trim, 0, ry + 0.55, s * (HZ - 0.2)); B(-HX, HX, s > 0 ? HZ - 0.4 : -HZ, s > 0 ? HZ : -HZ + 0.4, ry, ry + 1.1); }
      box(g, 0.4, 1.1, HZ * 2, rs.trim, -(HX - 0.2), ry + 0.55, 0); B(-HX, -HX + 0.4, -HZ, HZ, ry, ry + 1.1);
      box(g, 0.4, 1.1, 29, rs.trim, HX - 0.2, ry + 0.55, 0); B(HX - 0.4, HX, -14.5, 14.5, ry, ry + 1.1);
      cyl(g, 0.12, 0.12, 9, MT.iron, -HX + 3, ry + 4.5, -HZ + 3, 8); box(g, 3.2, 2.0, 0.06, ERAS[Math.min(NE - 1, this.era)].plat.edge, -HX + 4.7, ry + 8, -HZ + 3);
    }
    // 3: stairs up to the next floor
    if (n >= 4) stairs(S(3).stair, true);
    // 4: furniture & lights
    if (n >= 5) this.furnish(g, i, S(4), parts[4], fy, i < ERA_FLOORS);
  }
  furnish(g, i, st, e, fy, factory) {
    // ceiling light strips on every finished floor
    for (const z of [-12, 0, 12]) box(g, 40, 0.12, 0.35, st.lamp, -2, fy + WALL_H - 0.12, z);
    const v = i % 4;
    // along the back wall (both sides of the portal) and the front wall
    for (const sx of [-1, 1]) {
      const x0 = sx * 12;
      box(g, 6, 2.6, 1.0, st.furn, x0, fy + 1.3, -HZ + 1.0); for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) box(g, 0.9, 0.6, 0.7, [MT.paintRed, MT.paintBlue, MT.paintGreen, MT.brass][(r + k + i) % 4], x0 - 2.2 + k * 1.45, fy + 0.5 + r * 0.8, -HZ + 1.0);
      box(g, 2.6, 4.2, 0.08, st.cloth, x0 + sx * 5.5, fy + 5.5, -HZ + 0.32);
      cyl(g, 0.45, 0.35, 0.8, MT.stoneDark, sx * 7, fy + 0.4, HZ - 1.4, 10); sph(g, 0.9, st.plant, sx * 7, fy + 1.5, HZ - 1.4, 8);
      box(g, 2.6, 4.2, 0.08, st.cloth, sx * 7, fy + 5.5, HZ - 0.32);
    }
    if (factory) return;
    // sky floors: a lounge in the middle and a trophy on a plinth
    box(g, 18, 0.05, 12, st.rug, 0, fy + 0.03, 0);
    for (const s of [-1, 1]) { box(g, 7, 0.7, 1.6, st.cloth, s * 6, fy + 0.35, s * 4.5); box(g, 7, 1.3, 0.4, st.cloth, s * 6, fy + 0.65, s * 5.3); }
    box(g, 4, 0.6, 2.2, st.furn, 0, fy + 0.3, 0);
    box(g, 2.4, 1.6, 2.4, MT.stoneDark, v < 2 ? -18 : 18, fy + 0.8, 0); const tr = v % 2 ? sph(g, 0.8, MT.gold, v < 2 ? -18 : 18, fy + 2.4, 0, 12) : cone(g, 0.8, 1.8, MT.gold, v < 2 ? -18 : 18, fy + 2.5, 0, 6);
    for (const [x, z] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) box(g, 1.2, WALL_H, 1.2, st.furn === MT.chrome ? MT.graphite : MT.stone, x, fy + WALL_H / 2, z);
    for (const [x, z] of [[-20, -12], [20, 12]]) { cyl(g, 0.08, 0.08, 2.4, MT.iron, x, fy + 1.2, z, 6); sph(g, 0.35, st.lamp, x, fy + 2.5, z, 10); }
  }
  rebuildChunk(c) {
    const CS = 5, old = this.chunks[c]; if (old) { this.g.remove(old); old.traverse(o => o.geometry && o.geometry.dispose()); }
    const g = new THREE.Group();
    for (let i = c * CS; i < Math.min(MAXF, c * CS + CS); i++) { const bs = []; this.addFloor(g, i, bs); if (this.xf) for (const b of bs) { const [ax, az] = this.xf.apply(b.minx, b.minz), [bx, bz] = this.xf.apply(b.maxx, b.maxz); b.minx = Math.min(ax, bx); b.maxx = Math.max(ax, bx); b.minz = Math.min(az, bz); b.maxz = Math.max(az, bz); } else if (this.ox) for (const b of bs) { b.minx += this.ox; b.maxx += this.ox; } this.boxes[i] = bs; }
    this.g.add(g); optimize(g); g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } }); this.chunks[c] = g;
  }
  set(tw, era, anim) {
    const prev = this.tw, pe = this.era; this.tw = tw.map(f => (f || []).slice()); this.era = era;
    const last = Math.max(this.tw.length, prev.length, ERA_FLOORS), CS = 5;
    const t0 = topFloor(prev, pe), t1 = topFloor(this.tw, era), topDirty = new Set([Math.floor(t0 / CS), Math.floor(t1 / CS)]);
    for (let c = 0; c * CS < last; c++) {
      let dirty = !this.chunks[c] || (t0 !== t1 && topDirty.has(c)) || pe !== era;
      for (let i = c * CS; i < c * CS + CS; i++) { const a = prev[i] || [], b = this.tw[i] || []; if (a.length !== b.length || a.some((v, k) => v !== b[k])) dirty = true; if ((i <= topFloor(prev, pe)) !== (i <= topFloor(this.tw, era))) dirty = true; }
      if (dirty) this.rebuildChunk(c);
    }
    const done = floorsDone(this.tw);
    this.crown.visible = done >= MAXF;
    if (this.remote) return;
    drawLabel(this.sign, ['YOUR TOWER', `${done} / ${MAXF} floors finished`], { acc: '#ffd34a' });
    this.refresh(true);
  }
  refresh(force) {
    const np = E.S && !E.S.claimed ? null : nextPart(this.tw, this.era); this.next = np; this.buyPad.visible = this.groundPad.visible = !!np;
    if (!np) { this.groundPad.visible = false; }
    if (!np) return;
    this.buyPad.position.set(24.5, this.floorY(np.f) + 0.02, 4); this.groundPad.visible = np.f > 0;
    const pr = partPrice(np.f, np.k), can = !!E.S && E.S.money >= pr;
    if (force || can !== this._can || pr !== this._pr) {
      this._can = can; this._pr = pr; const t = [partName(np), (E.fmt ? E.fmt(pr) : '$' + pr)], o = { plain: true }; for (const p of [this.buyPad, this.groundPad]) p.userData.setCol(can ? 0x4aff3a : 0xff3a3a);
      drawLabel(this.buyPad.userData.lab, t, o); drawLabel(this.groundPad.userData.lab, t, o);
    }
  }
  dispose() { const i = phys.providers.indexOf(this.provider); if (i >= 0) phys.providers.splice(i, 1); this.scene.remove(this.g); this.g.traverse(o => o.geometry && o.geometry.dispose()); }
  // inside the tower only the chunks around you are drawn
  cull(py, cy, inside) { const f = Math.floor((py + 1) / FH); this.chunks.forEach((g, c) => { if (!g) return; const y0 = c * 5 * FH, y1 = y0 + 5 * FH; g.visible = inside ? (c * 5 <= f + 1 && c * 5 + 4 >= f - 1) : (y1 > cy - 160 && y0 < cy + 160); }); }
  partInfo() { const np = this.next; if (!np) return null; return { ...np, name: partName(np), desc: PDESC[np.k] + (np.f < ERA_FLOORS ? ' · +6% income on this floor' : ' · +3% income'), price: partPrice(np.f, np.k) }; }
  update(t) {
    for (const p of [this.buyPad, this.groundPad]) { if (!p.visible) continue; const k = 0.5 + Math.sin(t * 3 + p.position.y) * 0.5; p.userData.ring.material.opacity = 0.3 + k * 0.5; p.userData.top.material.emissiveIntensity = (p !== this.liftPad && !this._can) ? 0.3 : 1.2 + k; p.userData.lab.position.y = 3 + Math.sin(t * 2 + p.position.x) * 0.12; }
    if (this.crown.visible) this.crown.rotation.y = t * 0.3;
  }
  padAt(pos) {
    for (const [p, k] of [[this.buyPad, 'buy'], [this.groundPad, 'buy']]) { if (!p.visible) continue; const g = p.position; if (Math.abs(pos.y - g.y) < 1.2 && (pos.x - g.x) ** 2 + (pos.z - g.z) ** 2 < 1.4) return k; }
    return null;
  }
}
