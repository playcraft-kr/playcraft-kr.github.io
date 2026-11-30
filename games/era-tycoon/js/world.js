// ERA TYCOON — one tall tower on one plot: every era is a floor stacked on the one below
import { THREE, TEX, mat, MT, rb, box, cyl, sph, cone, tor, grp, beam, gear, optimize, labelSprite, bake, dyn } from './gfx.js';
import { ERAS, BELT_Y } from './machines.js';
import { fbm, smooth, clamp, lerp, rng } from './util.js';
import { phys } from './player.js';

export const FH = 12;                 // height of one tower floor
export const PLAT = { w: 56, d: 46, top: 0.4 };
export const zoneOrigin = e => new THREE.Vector3(0, e * FH, 0);
export const floorOf = y => Math.max(0, Math.round((y - PLAT.top - 0.5) / FH));
export const insideTower = p => Math.abs(p.x) < 34 && Math.abs(p.z) < 24;

// ---------- terrain: a green valley ringed by mountains ----------
// tycoon plots sit in a row, PLOT_DX apart (yours is always at x = 0; other players' are to the sides)
// 10 tycoons per server, like tycoon: 4 at the back, 4 at the front (facing them across the road),
// 1 on the right and 1 on the left — all facing the middle. Everything is drawn relative to YOUR plot,
// which always sits at the origin facing +z.
export const PLOTS = 10, PLOT_DX = 80;
export const SLOTS = [0, 1, 2, 3].map(i => ({ x: (i - 1.5) * 80, z: -62, r: 0 })).concat([0, 1, 2, 3].map(i => ({ x: (i - 1.5) * 80, z: 62, r: Math.PI })), [{ x: 205, z: 0, r: -Math.PI / 2 }, { x: -205, z: 0, r: Math.PI / 2 }]);
const mkXf = (x, z, r) => { const c = Math.cos(r), s = Math.sin(r); return { x, z, r, c, s, apply: (px, pz) => [x + px * c + pz * s, z - px * s + pz * c], inv: (wx, wz) => { const dx = wx - x, dz = wz - z; return [dx * c - dz * s, dx * s + dz * c]; } }; };
// transform of plot `s` in the coordinates of a player who owns plot `my`
export function plotXf(s, my) {
  const A = SLOTS[s] || SLOTS[0], M = SLOTS[my] || SLOTS[0], c = Math.cos(-M.r), sn = Math.sin(-M.r), dx = A.x - M.x, dz = A.z - M.z;
  return mkXf(dx * c + dz * sn, -dx * sn + dz * c, A.r - M.r);
}
export const plotCx = x => 0;
export function terrainH(x, z) { // a big flat town in the middle, hills and mountains far around it
  const r = Math.hypot(x, z);
  const hills = smooth(380, 470, r) * (fbm(x * 0.02, z * 0.02, 4) * 4 + 3.5);
  const mtn = smooth(520, 640, r) * (34 + fbm(x * 0.012 + 3, z * 0.012, 3) * 26);
  return hills + mtn;
}
function terrainColor(x, z, h, c) {
  const n = fbm(x * 0.05, z * 0.05, 3) * 0.5 + 0.5;
  c.set(0x4fae3c).lerp(new THREE.Color(0x62bd48), n);
  if (h > 12) c.lerp(new THREE.Color(0x8a8780), clamp((h - 12) / 14, 0, 0.85));
  if (h > 44) c.lerp(new THREE.Color(0xf2f4f8), clamp((h - 44) / 10, 0, 1));
  // dirt path to the tower door
  return c;
}
// blocky studded baseplate texture (very subtle)
function studsTex(rx, ry) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#ececec'; g.beginPath(); g.arc(32, 32, 17, 0, 7); g.fill();
  g.fillStyle = '#f9f9f9'; g.beginPath(); g.arc(30, 30, 13, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.06)'; g.lineWidth = 2; g.strokeRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
}
function buildTerrain(scene) {
  const g = new THREE.PlaneGeometry(1400, 1400, 160, 160); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), h = terrainH(x, z); p.setY(i, h); terrainColor(x, z, h, c); col.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, map: studsTex(2400, 2400) }));
  m.receiveShadow = true; scene.add(m); return m;
}

// ---------- sky ----------
function buildSky(scene) {
  const mat2 = new THREE.ShaderMaterial({
    uniforms: { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0.4, 0.7, 0.3) }, uSunC: { value: new THREE.Color() }, uStars: { value: 0 }, uNeb: { value: 0 }, uTime: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 uTop,uHor,uSun,uSunC; uniform float uStars,uNeb,uTime; varying vec3 vD;
      float h3(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
      float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float a=h3(i),b=h3(i+vec3(1,0,0)),c=h3(i+vec3(0,1,0)),d=h3(i+vec3(1,1,0)),e=h3(i+vec3(0,0,1)),f2=h3(i+vec3(1,0,1)),g=h3(i+vec3(0,1,1)),h=h3(i+vec3(1,1,1)); return mix(mix(mix(a,b,f.x),mix(c,d,f.x),f.y),mix(mix(e,f2,f.x),mix(g,h,f.x),f.y),f.z); }
      void main(){ vec3 d = normalize(vD); float y = d.y;
        vec3 c = mix(uHor, uTop, pow(clamp(y*1.1+0.05,0.0,1.0), 0.6)); if (y < 0.0) c = mix(uHor, uHor*0.7, clamp(-y*4.0,0.0,1.0));
        float sd = max(dot(d, normalize(uSun)), 0.0); c += uSunC * (pow(sd, 700.0)*5.0 + pow(sd, 12.0)*0.25);
        vec3 sp = floor(d*300.0); float st = step(0.997, h3(sp)) * (0.5+0.5*sin(uTime*2.0 + h3(sp+1.0)*30.0)); c += vec3(st) * uStars;
        float nb = n3(d*3.0) * n3(d*7.0+3.0); c += uNeb * (vec3(0.55,0.2,0.9)*smoothstep(0.15,0.6,nb) + vec3(0.1,0.5,0.9)*smoothstep(0.3,0.8,n3(d*4.0+9.0)) * 0.6);
        // classic default sky: soft white puffy clouds drifting slowly (daytime only)
        if (y > 0.0) { vec2 uv = d.xz / (y + 0.12) * 1.3 + vec2(uTime * 0.006, 0.0); float cl = n3(vec3(uv, 1.0)) * 0.55 + n3(vec3(uv * 2.3, 4.0)) * 0.3 + n3(vec3(uv * 5.1, 9.0)) * 0.15;
          float m = smoothstep(0.5, 0.72, cl) * smoothstep(0.0, 0.18, y) * (1.0 - clamp(uStars * 1.5, 0.0, 1.0)); vec3 cc = mix(vec3(0.82, 0.86, 0.92), vec3(1.0), smoothstep(0.55, 0.85, cl)); c = mix(c, cc, m * 0.92); }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`, side: THREE.BackSide, depthWrite: false });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), mat2); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky); return sky;
}

// ---------- instanced scatter (trees, rocks, crystals) ----------
function scatter(scene, geo, m, pts, shadow = true) {
  const im = new THREE.InstancedMesh(geo, m, pts.length); const M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  pts.forEach(([x, y, z, s, ry, sy = 1], i) => { e.set(0, ry, 0); q.setFromEuler(e); M4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s * sy, s)); im.setMatrixAt(i, M4); });
  im.castShadow = shadow; im.receiveShadow = true; scene.add(im); return im;
}
function treeGeo(kind) { // classic classic trees: a round ball of leaves, or a smooth cone pine
  const parts = [];
  const tr = new THREE.CylinderGeometry(0.28, 0.34, 2.6, 10); tr.translate(0, 1.3, 0); parts.push([tr, 0]);
  if (kind === 'pine') { const c = new THREE.ConeGeometry(1.9, 4.2, 14); c.translate(0, 4.0, 0); parts.push([c, 1]); const c2 = new THREE.ConeGeometry(1.4, 3.0, 14); c2.translate(0, 5.6, 0); parts.push([c2, 1]); }
  else { const a = new THREE.SphereGeometry(2.0, 11, 8); a.translate(0, 3.9, 0); parts.push([a, 1]); }
  return parts;
}

// ---------- zone platform ----------
// ---------- one era floor of the tower ----------
function platform(e) {
  const g = new THREE.Group(), { w, d, top } = PLAT, P = ERAS[e].plat;
  box(g, w, 0.4, d, P.top, 0, top - 0.2, 0);
  box(g, w, 0.7, d, P.under, 0, -0.35, 0);
  for (const s of [-1, 1]) { box(g, w + 0.4, 0.22, 0.4, P.edge, 0, top + 0.02, s * (d / 2)); box(g, 0.4, 0.22, d + 0.4, P.edge, s * (w / 2), top + 0.02, 0); }
  g.traverse(o => { if (o.isMesh) o.castShadow = false; });
  return g;
}
function solid(list, o, x, y, z, w, h, d, extra) { list.push(Object.assign({ minx: o.x + x - w / 2, maxx: o.x + x + w / 2, minz: o.z + z - d / 2, maxz: o.z + z + d / 2, bottom: o.y + y, top: o.y + y + h }, extra)); }

// relic perches inside every floor (back corners): an easy climb and a harder one that needs a double jump
function perches(g, o, B, e) {
  const m = ERAS[e].perch, top = PLAT.top;
  for (const [x, z, h] of [[-25.6, -13.6, 1.4], [-25.6, -17.2, 2.8], [-23.2, -20.6, 4.2]]) { rb(g, 2.2, h, 2.2, m, x, top + h / 2, z, 0.12); solid(B, o, x, top, z, 2.2, h, 2.2); }
  for (const [x, z, h] of [[25.4, -12.6, 1.4], [25.4, -16.6, 3.6], [22.4, -20.6, 5.6]]) { rb(g, 2.2, h, 2.2, m, x, top + h / 2, z, 0.12); solid(B, o, x, top, z, 2.2, h, 2.2); }
}

// ---------- relics & secrets ----------
export const RELICS = [];
for (let e = 0; e < ERAS.length; e++) { RELICS.push({ e, p: [-23.2, PLAT.top + 4.2 + 1.3, -20.6], hint: 'on the stepping stones, back-left corner' }, { e, p: [22.4, PLAT.top + 5.6 + 1.3, -20.6], hint: 'on the tall blocks, back-right — time your jumps!' }); }
export const SECRETS = [
  { id: 'geode', e: 0, p: [-25.6, 0.4, 6], bp: [0, null, -34], bpHint: 'outside, behind the tower', name: 'Crystal Geode', desc: 'A secret machine that grows gem crystals.' },
  { id: 'vault', e: 10, p: [-25.6, 0.4, -5], bp: [31, 0.4, -20], bpHint: 'on the stairway landing', name: 'Neon Vault', desc: 'A hidden money printer.' },
];
RELICS.splice(0); SECRETS.splice(0); // keep it like tycoon: no relics, blueprints or secret machines

export function buildWorld(scene) {
  const W = { zones: [], terrain: buildTerrain(scene), sky: buildSky(scene) };
  phys.terrain = (x, z) => (Math.abs(x) > 698 || Math.abs(z) > 698 ? -999 : terrainH(x, z));
  // trees, rocks & mountains around the plot
  const r = rng(11), pine = [], oak = [], rocks = [];
  for (let i = 0; i < 3600; i++) {
    const x = (r() * 2 - 1) * 690, z = (r() * 2 - 1) * 690; if (Math.hypot(x, z) < 330) continue;
    const h = terrainH(x, z); if (h > 36) continue; if (r() > 0.75) continue;
    const s = 0.8 + r() * 0.9; (r() < 0.55 ? pine : oak).push([x, h - 0.2, z, s, r() * 6, 0.9 + r() * 0.4]);
    if (r() < 0.25) rocks.push([x + 2, h, z + 1, 0.5 + r(), r() * 6, 0.7]);
  }
  const leafM = mat(0x4b974b, { r: 0.7 }), pineM = mat(0x2c6a3c, { r: 0.7 });
  for (const [kind, pts, lm] of [['pine', pine, pineM], ['oak', oak, leafM]]) { const parts = treeGeo(kind); scatter(scene, parts[0][0], MT.bark, pts); for (const l of parts.slice(1)) scatter(scene, l[0], lm, pts); }
  scatter(scene, new THREE.DodecahedronGeometry(1, 0), mat(0x8a8780, { map: TEX.stone, r: 0.95, flat: true }), rocks);
  // ground details: campfire, fences, lamp posts along the path
  const gd = new THREE.Group(); scene.add(gd);
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; sph(gd, 0.3, MT.stoneDark, -14 + Math.cos(a) * 0.9, 0.2, 34 + Math.sin(a) * 0.9, 6); }
  const fire = cone(scene, 0.5, 1.2, MT.fire, -14, 0.7, 34, 7);
  for (const [x, z, a] of [[-16.5, 34, 0], [-11.5, 34.4, 0.3]]) { const l = cyl(gd, 0.3, 0.3, 2.2, MT.log, x, 0.3, z, 8); l.rotation.x = Math.PI / 2; l.rotation.y = a; }
  for (let z = 32; z < 90; z += 12) for (const s of [-1, 1]) { cyl(gd, 0.12, 0.14, 3.4, MT.woodDark, s * 4.2, 1.7, z, 8); sph(gd, 0.32, MT.neonGold, s * 4.2, 3.5, z, 10); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, x = Math.cos(a) * 60, z = Math.sin(a) * 52; if (z > 40 && Math.abs(x) < 10) continue; const s = 1 + (i % 3) * 0.4; rb(gd, s, s * 1.8, s * 0.8, MT.stone, x, terrainH(x, z) + s * 0.8, z, 0.3).rotation.y = a; }
  optimize(gd);
  gd.visible = false; fire.visible = false; W.anim = { fire }; W.ground = gd;
  // the other plots in the row (foundations + gate); other players' towers appear on them
  W.plots = []; W.layout = new THREE.Group(); scene.add(W.layout); const FOUND = mat(0x959db0, { r: 0.95 });
  const road = mat(0xbfc4cc, { r: 0.92 }), roadG = new THREE.Group(); W.layout.add(roadG);
  box(roadG, 340, 0.1, 16, road, 0, 0.05, 0); box(roadG, 16, 0.1, 340, road, 0, 0.05, 0);       // main crossing roads
  for (const S of SLOTS) { const L = Math.hypot(S.x, S.z) > 150 ? 22 : 30; const g2 = new THREE.Group(); g2.position.set(S.x, 0, S.z); g2.rotation.y = S.r; box(g2, 9, 0.1, L, road, 0, 0.055, PLAT.d / 2 + L / 2); roadG.add(g2); } // path from every door to the road
  box(roadG, 12, 0.1, 140, road, 160, 0.05, 0); box(roadG, 12, 0.1, 140, road, -160, 0.05, 0);
  optimize(roadG);
  SLOTS.forEach((S, k) => {
    const pg = new THREE.Group(); pg.position.set(S.x, 0, S.z); pg.rotation.y = S.r; W.layout.add(pg);
    box(pg, PLAT.w, 0.8, PLAT.d, FOUND, 0, 0, 0); for (const s of [-1, 1]) rb(pg, 0.7, 6.4, 0.7, MT.graphite, s * 5, 3.2, PLAT.d / 2 + 0.9, 0.1); rb(pg, 10.7, 0.6, 0.8, MT.graphite, 0, 6.3, PLAT.d / 2 + 0.9, 0.1);
    optimize(pg); const sign = labelSprite(['UNCLAIMED PLOT', 'another player can build here'], { w: 6, acc: '#9aa4b2' }); sign.position.set(0, 8.4, PLAT.d / 2 + 0.9); pg.add(sign);
    W.plots.push({ k, g: pg, sign, owner: null });
  });
  { // a few classic trees on the grass around the town
    const tg = new THREE.Group(); W.layout.add(tg); const parts = treeGeo('oak'), pp = treeGeo('pine'), lm = mat(0x4b974b, { r: 0.7 }), pm = mat(0x2c6a3c, { r: 0.7 });
    const spots = []; for (const sx of [-1, 1]) for (const sz of [-1, 1]) { spots.push([sx * 80, sz * 24, 'oak'], [sx * 140, sz * 24, 'pine'], [sx * 24, sz * 26, 'oak'], [sx * 80, sz * 104, 'pine'], [sx * 160, sz * 104, 'oak'], [sx * 205, sz * 48, 'pine']); }
    for (const [x, z, k] of spots) { const g2 = new THREE.Group(); g2.position.set(x, 0, z); g2.scale.setScalar(1.1 + ((x * 7 + z * 3) % 5 + 5) % 5 * 0.08); for (const [geo, m] of (k === 'oak' ? parts : pp)) { const me = new THREE.Mesh(geo, m ? (k === 'oak' ? lm : pm) : MT.bark); me.castShadow = true; g2.add(me); } tg.add(g2); }
    optimize(tg);
  }
  // place the whole town relative to my plot
  W.setSlot = my => { const M = SLOTS[my] || SLOTS[0], c = Math.cos(-M.r), sn = Math.sin(-M.r); W.layout.rotation.y = -M.r; W.layout.position.set(-M.x * c - M.z * sn, 0, M.x * sn - M.z * c); W.plots.forEach(P => P.g.visible = P.k !== my); W.mySlot = my; };
  W.setSlot(0);
  // the five era floors
  for (let e = 0; e < ERAS.length; e++) {
    const o = zoneOrigin(e), z = { e, origin: o, group: new THREE.Group(), boxes: [] };
    z.group.position.copy(o); scene.add(z.group);
    z.group.add(platform(e));
    const sc = new THREE.Group(); z.group.add(sc); const B = z.boxes;
    solid(B, o, 0, -1.6, 0, PLAT.w, 1.6 + PLAT.top, PLAT.d, { floor: true });
    // (no relic perches — this game has no hidden collectibles)
    optimize(sc); z.scenery = sc;
    z.group.visible = e === 0;
    W.zones.push(z);
  }
  // planets in the sky (visible from the upper floors)
  const pl = new THREE.Group(); scene.add(pl);
  for (const [x, y, z, rad, c, ring] of [[-360, 300, -500, 70, 0xd86a3a, true], [380, 220, -300, 40, 0x4a8ad8, false], [120, 420, -700, 110, 0x9a6ad8, true], [-160, 160, 420, 24, 0xe8e0c8, false]]) {
    const p = sph(pl, rad, mat(c, { r: 0.85, map: TEX.stone }), x, y, z, 40); p.castShadow = false; p.receiveShadow = false;
    if (ring) { const rr = new THREE.Mesh(new THREE.RingGeometry(rad * 1.4, rad * 2, 80), new THREE.MeshBasicMaterial({ color: 0xe8d0b0, side: THREE.DoubleSide, transparent: true, opacity: 0.55, fog: false })); rr.position.set(x, y, z); rr.rotation.x = -Math.PI / 2 + 0.4; pl.add(rr); }
    p.material = p.material.clone(); p.material.fog = false;
  }
  W.planets = pl;
  return W;
}
// neon rain for the cyberpunk floor (only drawn when you're up there)
export function makeRain(scene) {
  const N = 900, pos = new Float32Array(N * 6), sp = new Float32Array(N), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  for (let i = 0; i < N; i++) { const x = (Math.random() - 0.5) * 70, y = Math.random() * 30, z = (Math.random() - 0.5) * 70; pos.set([x, y, z, x, y - 0.7, z], i * 6); sp[i] = 24 + Math.random() * 10; }
  const m = new THREE.LineBasicMaterial({ color: 0xbfa0ff, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending });
  const L = new THREE.LineSegments(g, m); L.frustumCulled = false; L.visible = false; scene.add(L);
  return { update(dt, c, w) { L.visible = w > 0.05; if (!L.visible) return; m.opacity = 0.45 * w; L.position.set(c.x, c.y - 12, c.z); for (let i = 0; i < N; i++) { let y = pos[i * 6 + 1] - sp[i] * dt; if (y < 0) y += 30; pos[i * 6 + 1] = y; pos[i * 6 + 4] = y - 0.7; } g.attributes.position.needsUpdate = true; } };
}
export function activateZone(z) { for (const b of z.boxes) if (!b.cells) phys.add(b); }
export function deactivateZone(z) { for (const b of z.boxes) phys.remove(b); }
