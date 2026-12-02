// VOIDBOUND — collision world: walkable surfaces (raycast) and blocking volumes (yaw-oriented boxes)
import * as THREE from 'three';

const DOWN = new THREE.Vector3(0, -1, 0);
export class World {
  constructor(G) {
    this.G = G;
    this.walkables = [];   // meshes you can stand on
    this.blockers = [];    // { cx, cy, cz, hx, hy, hz, yaw, cos, sin, owner }
    this.ray = new THREE.Raycaster(); this.ray.firstHitOnly = true;
  }
  addWalkable(m) { if (!this.walkables.includes(m)) this.walkables.push(m); }
  removeWalkable(m) { const i = this.walkables.indexOf(m); if (i >= 0) this.walkables.splice(i, 1); }
  addBlocker(b) { b.cos = Math.cos(b.yaw); b.sin = Math.sin(b.yaw); this.blockers.push(b); return b; }
  removeOwner(owner) {
    this.blockers = this.blockers.filter(b => b.owner !== owner);
    this.walkables = this.walkables.filter(m => m.userData.owner !== owner);
  }
  // Highest walkable surface below (x, fromY, z)
  ground(x, fromY, z, maxDrop = 60) {
    // 큰 땅(섬)은 칸으로 나눈 삼각형 표에서 바로 찾는다. 작은 것들만 일반 광선으로 검사한다. (예전엔 매번 삼각형 수천 개를 다 검사해서 느렸다)
    let best = null; const small = this._small || (this._small = []); small.length = 0;
    for (const m of this.walkables) {
      const g = m.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3;
      if (n < 300) { small.push(m); continue; }
      const grid = this.gridFor(m); if (!grid) { small.push(m); continue; }
      const h = gridHit(grid, m, x, fromY, z, maxDrop); if (h && (!best || h.point.y > best.point.y)) best = h;
    }
    if (small.length) {
      this.ray.set(new THREE.Vector3(x, fromY, z), DOWN); this.ray.far = maxDrop;
      const h = this.ray.intersectObjects(small, false);
      if (h.length && (!best || h[0].point.y > best.point.y)) best = h[0];
    }
    return best;
  }
  gridFor(m) {
    const e = m.matrixWorld.elements; let c = m.userData._grid;
    if (c) { let same = true; for (let i = 0; i < 16; i++) if (c.e[i] !== e[i]) { same = false; break; } if (same && c.geo === m.geometry) { if (!c.grid) c.grid = buildGrid(m); return c.grid; } }
    const now = performance.now();
    if (c && now - c.t < 400) { c.t = now; c.e = e.slice(); c.grid = null; return null; } // 움직이는 중: 멈출 때까지 일반 광선
    const grid = buildGrid(m); m.userData._grid = { e: e.slice(), geo: m.geometry, t: now, grid }; return grid;
  }
  groundY(x, z, fromY = 30) { const h = this.ground(x, fromY, z); return h ? h.point.y : null; }
  // Push a vertical capsule (radius r, from feet y to y+height) out of blocking boxes
  resolve(p, r, height = 1.7) {
    let hit = false;
    for (const b of this.blockers) {
      if (p.y + height < b.cy - b.hy || p.y > b.cy + b.hy - 0.05) continue;
      // into box space
      const dx = p.x - b.cx, dz = p.z - b.cz;
      const lx = dx * b.cos - dz * b.sin, lz = dx * b.sin + dz * b.cos;
      const qx = Math.max(-b.hx, Math.min(b.hx, lx)), qz = Math.max(-b.hz, Math.min(b.hz, lz));
      let ox = lx - qx, oz = lz - qz; const d2 = ox * ox + oz * oz;
      if (d2 > r * r) continue;
      let nx, nz, pen;
      if (d2 > 1e-8) { const d = Math.sqrt(d2); nx = ox / d; nz = oz / d; pen = r - d; }
      else { // centre inside box: push out along smallest axis
        const px = b.hx - Math.abs(lx), pz = b.hz - Math.abs(lz);
        if (px < pz) { nx = Math.sign(lx) || 1; nz = 0; pen = px + r; } else { nx = 0; nz = Math.sign(lz) || 1; pen = pz + r; }
      }
      const wx = nx * b.cos + nz * b.sin, wz = -nx * b.sin + nz * b.cos;
      p.x += wx * pen; p.z += wz * pen; hit = true;
    }
    return hit;
  }
  // Line-of-sight for camera
  castFirst(origin, dir, far, objs) {
    this.ray.set(origin, dir); this.ray.far = far;
    const h = this.ray.intersectObjects(objs, false); return h.length ? h[0] : null;
  }
  // Does an OBB overlap any blocker? (2D SAT in XZ + Y interval)
  overlaps(box, ignoreOwner) {
    for (const b of this.blockers) {
      if (b.owner === ignoreOwner) continue;
      if (Math.abs(box.cy - b.cy) > box.hy + b.hy - 0.02) continue;
      if (obbXZ(box, b)) return b;
    }
    return null;
  }
}
export function obbXZ(a, b) {
  const ax = [[a.cos, -a.sin], [a.sin, a.cos]], bx = [[b.cos, -b.sin], [b.sin, b.cos]];
  const axes = [ax[0], ax[1], bx[0], bx[1]];
  const dx = b.cx - a.cx, dz = b.cz - a.cz;
  for (const [x, z] of axes) {
    const ra = a.hx * Math.abs(x * a.cos - z * a.sin) + a.hz * Math.abs(x * a.sin + z * a.cos);
    const rb = b.hx * Math.abs(x * b.cos - z * b.sin) + b.hz * Math.abs(x * b.sin + z * b.cos);
    if (Math.abs(dx * x + dz * z) > ra + rb - 0.04) return false;
  }
  return true;
}

// ---- 세로 광선 전용 삼각형 격자 ----
function buildGrid(m) {
  const g = m.geometry, pos = g.attributes.position, idx = g.index, n = (idx ? idx.count : pos.count) / 3;
  const W = new Float32Array(n * 9), v = new THREE.Vector3();
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < n * 3; i++) { v.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(m.matrixWorld); W[i * 3] = v.x; W[i * 3 + 1] = v.y; W[i * 3 + 2] = v.z; if (v.x < x0) x0 = v.x; if (v.x > x1) x1 = v.x; if (v.z < z0) z0 = v.z; if (v.z > z1) z1 = v.z; }
  const cell = Math.max(0.75, Math.max(x1 - x0, z1 - z0) / 64), nx = Math.max(1, Math.ceil((x1 - x0) / cell)), nz = Math.max(1, Math.ceil((z1 - z0) / cell));
  const cells = new Array(nx * nz), side = m.material.side;
  for (let t = 0; t < n; t++) {
    const o = t * 9, ax = W[o], az = W[o + 2], bx = W[o + 3], bz = W[o + 5], cx = W[o + 6], cz = W[o + 8];
    const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az); // 법선의 y (부호만 쓴다)
    if (Math.abs(ny) < 1e-9 || (side === THREE.FrontSide && ny <= 0) || (side === THREE.BackSide && ny >= 0)) continue;
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - x0) / cell)), i1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx, cx) - x0) / cell));
    const j0 = Math.max(0, Math.floor((Math.min(az, bz, cz) - z0) / cell)), j1 = Math.min(nz - 1, Math.floor((Math.max(az, bz, cz) - z0) / cell));
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) (cells[i + j * nx] || (cells[i + j * nx] = [])).push(t);
  }
  return { W, x0, z0, cell, nx, nz, cells, inv: new THREE.Matrix4().copy(m.matrixWorld).invert() };
}
function gridHit(G, m, x, fromY, z, maxDrop) {
  const i = Math.floor((x - G.x0) / G.cell), j = Math.floor((z - G.z0) / G.cell);
  if (i < 0 || j < 0 || i >= G.nx || j >= G.nz) return null;
  const list = G.cells[i + j * G.nx]; if (!list) return null;
  const W = G.W; let by = -Infinity, bt = -1;
  for (const t of list) {
    const o = t * 9, ax = W[o], az = W[o + 2], bx = W[o + 3], bz = W[o + 5], cx = W[o + 6], cz = W[o + 8];
    const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (d === 0) continue;
    const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, w = 1 - u - v;
    if (u < 0 || v < 0 || w < 0) continue;
    const y = u * W[o + 1] + v * W[o + 4] + w * W[o + 7];
    if (y <= fromY && y >= fromY - maxDrop && y > by) { by = y; bt = t; }
  }
  if (bt < 0) return null;
  const o = bt * 9, e1 = new THREE.Vector3(W[o + 3] - W[o], W[o + 4] - W[o + 1], W[o + 5] - W[o + 2]), e2 = new THREE.Vector3(W[o + 6] - W[o], W[o + 7] - W[o + 1], W[o + 8] - W[o + 2]);
  const nw = e1.cross(e2).normalize(); if (nw.y < 0) nw.negate();
  // 호출하는 쪽은 face.normal을 물체 좌표로 여기고 matrixWorld로 돌린다 → 미리 반대로 돌려 둔다
  const nl = nw.transformDirection(G.inv);
  return { point: new THREE.Vector3(x, by, z), distance: fromY - by, object: m, face: { normal: nl } };
}
