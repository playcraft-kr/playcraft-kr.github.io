// ERA TYCOON — textures, material cache and modelling helpers
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './util.js';

const R = rng(7);
function canvasTex(size, draw, rep = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); draw(g, size);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function noise(g, s, amp) { const im = g.getImageData(0, 0, s, s), d = im.data; for (let i = 0; i < d.length; i += 4) { const n = (R() - 0.5) * amp; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(im, 0, 0); }
export const TEX = {
  planks: canvasTex(256, (g, s) => { for (let i = 0; i < 8; i++) { const v = 195 + R() * 45; g.fillStyle = `rgb(${v},${v * 0.96},${v * 0.9})`; g.fillRect(0, i * 32, s, 32); g.strokeStyle = 'rgba(70,45,20,.14)'; for (let k = 0; k < 6; k++) { g.beginPath(); const y = i * 32 + R() * 32; g.moveTo(0, y); g.bezierCurveTo(80, y + R() * 6 - 3, 170, y + R() * 6 - 3, s, y); g.stroke(); } g.fillStyle = 'rgba(40,25,10,.5)'; g.fillRect(0, i * 32, s, 2); g.fillRect(R() * s, i * 32, 2, 32); } noise(g, s, 16); }),
  stone: canvasTex(256, (g, s) => { g.fillStyle = '#8f8f8f'; g.fillRect(0, 0, s, s); for (let i = 0; i < 70; i++) { const x = R() * s, y = R() * s, r = 12 + R() * 22, v = 165 + R() * 70; for (const [ox, oy] of [[0, 0], [s, 0], [-s, 0], [0, s], [0, -s]]) { g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(x + ox, y + oy, r, r * 0.7, R() * 3, 0, 7); g.fill(); g.strokeStyle = 'rgba(30,30,30,.35)'; g.lineWidth = 2; g.stroke(); } } noise(g, s, 18); }),
  bricks: canvasTex(256, (g, s) => { g.fillStyle = '#6e6e6e'; g.fillRect(0, 0, s, s); for (let i = 0; i < 10; i++) for (let j = -1; j < 5; j++) { const v = 175 + R() * 60, w = s / 4, x = j * w + (i % 2) * w / 2; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x + 2, i * s / 10 + 2, w - 4, s / 10 - 4); } noise(g, s, 14); }),
  concrete: canvasTex(256, (g, s) => { g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, s, s); noise(g, s, 26); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 2; g.strokeRect(1, 1, s - 2, s - 2); }),
  plate: canvasTex(256, (g, s) => { g.fillStyle = '#cfcfcf'; g.fillRect(0, 0, s, s); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 3; g.strokeRect(2, 2, s - 4, s - 4); g.fillStyle = 'rgba(0,0,0,.3)'; for (const [x, y] of [[14, 14], [s - 14, 14], [14, s - 14], [s - 14, s - 14]]) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); } noise(g, s, 10); }),
  belt: canvasTex(128, (g, s) => { g.fillStyle = '#2b2b2b'; g.fillRect(0, 0, s, s); for (let i = 0; i < 8; i++) { g.fillStyle = '#3d3d3d'; g.fillRect(i * 16, 0, 8, s); } noise(g, s, 12); }),
  beltWood: canvasTex(128, (g, s) => { for (let i = 0; i < 6; i++) { const v = 150 + R() * 40; g.fillStyle = `rgb(${v},${v * 0.8},${v * 0.55})`; g.fillRect(i * s / 6, 0, s / 6 - 2, s); g.fillStyle = 'rgba(30,18,8,.6)'; g.fillRect(i * s / 6 + s / 6 - 2, 0, 2, s); } noise(g, s, 14); }),
  dirt: canvasTex(256, (g, s) => { g.fillStyle = '#8a7a5a'; g.fillRect(0, 0, s, s); noise(g, s, 34); for (let i = 0; i < 260; i++) { const v = 120 + R() * 80; g.fillStyle = `rgba(${v},${v * 0.92},${v * 0.8},.8)`; g.beginPath(); g.ellipse(R() * s, R() * s, 1.5 + R() * 4, 1 + R() * 3, R() * 3, 0, 7); g.fill(); } for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(90,140,60,.55)'; g.beginPath(); g.ellipse(R() * s, R() * s, 6 + R() * 14, 4 + R() * 9, R() * 3, 0, 7); g.fill(); } }),
  cobble: canvasTex(256, (g, s) => { g.fillStyle = '#5e5a54'; g.fillRect(0, 0, s, s); const n = 8; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = 140 + R() * 60, ox = (y % 2) * s / n / 2; g.fillStyle = `rgb(${v},${v * 0.97},${v * 0.92})`; g.beginPath(); g.roundRect(x * s / n + ox + 2 + R() * 2, y * s / n + 2 + R() * 2, s / n - 5, s / n - 5, 7); g.fill(); g.roundRect(x * s / n + ox + 2 - s, y * s / n + 2, s / n - 5, s / n - 5, 7); g.fill(); } noise(g, s, 14); }),
  hazard: canvasTex(128, (g, s) => { g.fillStyle = '#f2c230'; g.fillRect(0, 0, s, s); g.fillStyle = '#222'; for (let i = -4; i < 8; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + 16, 0); g.lineTo(i * 32 + 16 + s, s); g.lineTo(i * 32 + s, s); g.fill(); } }),
  panel: canvasTex(256, (g, s) => { g.fillStyle = '#1b2230'; g.fillRect(0, 0, s, s); g.strokeStyle = 'rgba(120,200,255,.35)'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * s / 4, 0); g.lineTo(i * s / 4, s); g.moveTo(0, i * s / 4); g.lineTo(s, i * s / 4); g.stroke(); } noise(g, s, 6); }),
  maglev: canvasTex(128, (g, s) => { g.fillStyle = '#000'; g.fillRect(0, 0, s, s); for (let i = 0; i < 4; i++) { const grd = g.createLinearGradient(i * 32, 0, i * 32 + 32, 0); grd.addColorStop(0, 'rgba(60,220,255,0)'); grd.addColorStop(0.7, 'rgba(60,220,255,1)'); grd.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = grd; g.fillRect(i * 32, s * 0.35, 32, s * 0.3); } }),
  windows: canvasTex(256, (g, s) => { g.fillStyle = '#1a2233'; g.fillRect(0, 0, s, s); for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) { const on = R() < 0.6; g.fillStyle = on ? (R() < 0.5 ? '#9fe8ff' : '#ffd38a') : '#26324a'; g.fillRect(x * 32 + 5, y * 16 + 3, 22, 10); } }),
  windowsWarm: canvasTex(256, (g, s) => { g.fillStyle = '#000'; g.fillRect(0, 0, s, s); for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) { if (R() < 0.55) { g.fillStyle = R() < 0.5 ? '#7fe0ff' : '#ffc070'; g.fillRect(x * 32 + 5, y * 16 + 3, 22, 10); } } }),
  glow: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })(),
  shadow: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })(),
};// classic look: material textures are subtle — flatten the contrast of the busy ones
for (const k of ['stone', 'bricks', 'cobble', 'dirt', 'planks', 'concrete', 'plate']) { const t = TEX[k]; if (!t) continue; const c = t.image, g = c.getContext('2d'); g.globalAlpha = 0.55; g.fillStyle = '#d2d2d2'; g.fillRect(0, 0, c.width, c.height); g.globalAlpha = 1; t.needsUpdate = true; }

TEX.windows.repeat.set(1, 3); TEX.windowsWarm.repeat.set(1, 3);

// material cache: mat(color, opts)
const cache = new Map();
export function mat(color, o = {}) {
  const key = color + JSON.stringify(o, (k, v) => (v && v.isTexture ? v.uuid : v));
  if (cache.has(key)) return cache.get(key);
  const m = new THREE.MeshStandardMaterial({ color, roughness: o.r ?? 0.7, metalness: o.m ?? 0, map: o.map || null, emissive: o.e ?? 0x000000, emissiveIntensity: o.ei ?? 1, transparent: !!o.t, opacity: o.op ?? 1, side: o.ds ? THREE.DoubleSide : THREE.FrontSide, emissiveMap: o.emap || null, bumpMap: o.bump || null, bumpScale: o.bs ?? 1, depthWrite: o.t ? false : true, flatShading: !!o.flat });
  if (o.anim) m.userData.anim = true;
  cache.set(key, m); return m;
}
// shorthand materials
export const MT = {
  wood: mat(0xa8713f, { map: TEX.planks, r: 0.85 }), woodDark: mat(0x6e4626, { map: TEX.planks, r: 0.9 }), woodLight: mat(0xd2a46a, { map: TEX.planks, r: 0.8 }),
  log: mat(0x8a5a32, { r: 0.95 }), bark: mat(0x6b4a2c, { r: 1 }), rope: mat(0xd8c08a, { r: 1 }), leather: mat(0xb07a48, { r: 0.9 }), bone: mat(0xefe6d2, { r: 0.6 }),
  stone: mat(0xa7a39b, { map: TEX.stone, r: 0.95 }), stoneDark: mat(0x6f6c66, { map: TEX.stone, r: 0.95 }), cobble: mat(0x9b968c, { map: TEX.stone, r: 0.9 }),
  brick: mat(0xb2563c, { map: TEX.bricks, r: 0.9 }), brickDark: mat(0x7d3a2a, { map: TEX.bricks, r: 0.9 }), concrete: mat(0xb9b6ae, { map: TEX.concrete, r: 0.95 }),
  iron: mat(0x4a4d52, { r: 0.45, m: 0.8 }), steel: mat(0x9aa1a8, { map: TEX.plate, r: 0.35, m: 0.85 }), brass: mat(0xc9a14a, { r: 0.3, m: 0.9 }), copper: mat(0xc0703f, { r: 0.35, m: 0.85 }), gold: mat(0xf2c14e, { r: 0.22, m: 1 }),
  rubber: mat(0x222222, { r: 0.9 }), hazard: mat(0xffffff, { map: TEX.hazard, r: 0.6 }), paintRed: mat(0xc6402f, { r: 0.55 }), paintBlue: mat(0x3a62a8, { r: 0.55 }), paintGreen: mat(0x3f7a4a, { r: 0.55 }), cream: mat(0xf1e6cc, { r: 0.8 }), plaster: mat(0xeee4d0, { r: 0.9 }), white: mat(0xf4f4f2, { r: 0.4 }), dark: mat(0x23262c, { r: 0.6 }),
  glossWhite: mat(0xe4e8ee, { r: 0.28, m: 0.1 }), graphite: mat(0x2a2f38, { r: 0.3, m: 0.6 }), glass: mat(0xa8e4ff, { r: 0.05, m: 0.2, t: true, op: 0.3 }), chrome: mat(0xe0e6ec, { r: 0.12, m: 1 }),
  neonCyan: mat(0x40e0ff, { e: 0x40e0ff, ei: 1.5, r: 0.3 }), neonPink: mat(0xff4fd8, { e: 0xff4fd8, ei: 1.5, r: 0.3 }), neonGold: mat(0xffc84a, { e: 0xffb030, ei: 1.4, r: 0.3 }), neonGreen: mat(0x5aff9a, { e: 0x3aff8a, ei: 1.4 }),
  fire: mat(0xffa040, { e: 0xff6a10, ei: 2.5, r: 1 }), lava: mat(0xff7a2a, { e: 0xff5a10, ei: 2.2, r: 0.6 }), water: mat(0x4aa8d8, { r: 0.05, m: 0.1, t: true, op: 0.8 }),
  crystal: mat(0xbff6ff, { e: 0x5fd8ff, ei: 1.4, r: 0.1, m: 0.2 }), voidM: mat(0x05030a, { r: 0.2, m: 0.5 }), cosmicPurple: mat(0x6a3fd6, { e: 0x4a1fb6, ei: 1.2, r: 0.3 }), starGold: mat(0xffe08a, { e: 0xffc040, ei: 2.6 }), spaceRock: mat(0x5a5470, { map: TEX.stone, r: 0.9 }),
  grass: mat(0x6fb24a, { r: 0.95 }), leaf: mat(0x4f9a3e, { r: 0.85 }), pine: mat(0x2f6a42, { r: 0.85 }), banner: mat(0xb02a3a, { r: 0.9, ds: true }), bannerBlue: mat(0x2a4ab0, { r: 0.9, ds: true }), canvasM: mat(0xe8d7b0, { r: 1, ds: true }), hide: mat(0xb88a5a, { r: 1, ds: true }),
};

// ---------- geometry helpers ----------
const sh = m => { m.castShadow = true; m.receiveShadow = true; return m; };
export function rb(p, w, h, d, m, x = 0, y = 0, z = 0, r = 0.08) { const g = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m); g.position.set(x, y, z); p && p.add(g); return sh(g); }
export function box(p, w, h, d, m, x = 0, y = 0, z = 0) { const g = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); g.position.set(x, y, z); p && p.add(g); return sh(g); }
export function cyl(p, rt, rb_, h, m, x = 0, y = 0, z = 0, seg = 14, open = false) { const g = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb_, h, seg, 1, open), m); g.position.set(x, y, z); p && p.add(g); return sh(g); }
export function sph(p, r, m, x = 0, y = 0, z = 0, seg = 16) { const g = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg * 0.66)), m); g.position.set(x, y, z); p && p.add(g); return sh(g); }
export function cone(p, r, h, m, x = 0, y = 0, z = 0, seg = 14) { const g = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), m); g.position.set(x, y, z); p && p.add(g); return sh(g); }
export function tor(p, r, t, m, x = 0, y = 0, z = 0, arc = Math.PI * 2, seg = 32) { const g = new THREE.Mesh(new THREE.TorusGeometry(r, t, 10, seg, arc), m); g.position.set(x, y, z); p && p.add(g); return sh(g); }
export function grp(p, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.userData.dyn = true; g.position.set(x, y, z); p && p.add(g); return g; }
export const dyn = m => { m.userData.dyn = true; return m; };
export function bake(g) {
  const D = []; const walk = o => { for (const c of o.children) { if (c.userData.dyn) D.push(c); else walk(c); } }; walk(g);
  for (const d of D) if (!d.isMesh && d.children.length) bake(d);
  return optimize(g, new Set(D));
}
// a beam between two points
export function beam(p, a, b, r, m, seg = 8) { const d = new THREE.Vector3().subVectors(b, a), L = d.length(); const g = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, seg), m); g.position.copy(a).addScaledVector(d, 0.5); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); p && p.add(g); return sh(g); }
export function gear(p, r, th, teeth, m, x = 0, y = 0, z = 0) {
  const gs = [new THREE.CylinderGeometry(r, r, th, 24)];
  for (let i = 0; i < teeth; i++) { const t = new THREE.BoxGeometry(r * 0.28, th, r * 0.28); const a = i / teeth * Math.PI * 2; t.rotateY(-a); t.translate(Math.cos(a) * r, 0, Math.sin(a) * r); gs.push(t.toNonIndexed()); }
  gs[0] = gs[0].toNonIndexed(); const g = new THREE.Mesh(mergeGeometries(gs), m); g.position.set(x, y, z); p && p.add(g); return sh(g);
}
// merge all static meshes of a group by material (keeps animated sub-trees)
export function optimize(g, keep = new Set()) {
  g.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(); const groups = new Map(), dead = [];
  const keepAll = new Set(); for (const k of keep) k.traverse(c => keepAll.add(c));
  g.traverse(o => { if (!o.isMesh || keepAll.has(o) || o.isInstancedMesh || o.material.userData.anim || o.userData.noMerge) return; let geo = o.geometry.clone(); geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); if (geo.index) geo = geo.toNonIndexed(); for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k); if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2)); const k = o.material; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(geo); dead.push(o); });
  for (const o of dead) o.parent.remove(o);
  for (const [m, list] of groups) { const mm = new THREE.Mesh(mergeGeometries(list), m); mm.castShadow = mm.receiveShadow = true; g.add(mm); }
  return g;
}
// text label sprite (canvas)
export function labelSprite(lines, opts = {}) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.scale.set(opts.w || 3.6, (opts.w || 3.6) / 2, 1); s.userData.canvas = c; s.userData.tex = t; s.renderOrder = 10;
  drawLabel(s, lines, opts); return s;
}
export function drawLabel(s, lines, o = {}) {
  const c = s.userData.canvas, g = c.getContext('2d'); g.clearRect(0, 0, 512, 256);
  if (o.plain && lines[1] !== undefined) { g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.font = '900 78px "Fredoka", "Baloo 2", "Nunito", sans-serif'; g.lineWidth = 12; g.strokeStyle = 'rgba(20,20,30,.9)'; g.strokeText(lines[0], 256, 78, 490); g.fillStyle = '#fff'; g.fillText(lines[0], 256, 78, 490); g.font = '900 96px "Fredoka", "Baloo 2", "Nunito", sans-serif'; g.lineWidth = 14; g.strokeStyle = 'rgba(10,40,10,.9)'; g.strokeText(lines[1], 256, 180, 490); g.fillStyle = o.acc || '#5aff4a'; g.fillText(lines[1], 256, 180, 490); s.userData.tex.needsUpdate = true; return; }
  if (o.plain) { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 150px "Fredoka", "Baloo 2", "Nunito", sans-serif'; g.lineJoin = 'round'; g.lineWidth = 18; g.strokeStyle = 'rgba(10,40,10,.9)'; g.strokeText(lines[0], 256, 132, 490); g.fillStyle = o.acc || '#5aff4a'; g.fillText(lines[0], 256, 132, 490); s.userData.tex.needsUpdate = true; return; }
  const bg = o.bg || 'rgba(20,24,32,.82)', acc = o.acc || '#ffd34a';
  g.fillStyle = bg; const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.fill(); };
  rr(16, 40, 480, 176, 34); g.strokeStyle = acc; g.lineWidth = 6; g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#fff'; g.font = '800 46px "Fredoka", "Baloo 2", "Nunito", sans-serif'; g.fillText(lines[0], 256, 100, 450);
  if (lines[1]) { g.fillStyle = acc; g.font = '900 54px "Fredoka", "Baloo 2", "Nunito", sans-serif'; g.fillText(lines[1], 256, 162, 450); }
  s.userData.tex.needsUpdate = true;
}
export { THREE, RoundedBoxGeometry, mergeGeometries };
