// VOIDBOUND — procedural material textures (colour + normal maps) and shared materials
import * as THREE from 'three';

// ---- noise ---------------------------------------------------------------
export function hash(x, y, s = 0) {
  let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0;
  h = (h ^ (h >>> 13)) * 1274126177; h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
export function vnoise(x, y, s = 0, period = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const P = (a, b) => period ? hash(((a % period) + period) % period, ((b % period) + period) % period, s) : hash(a, b, s);
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = P(xi, yi), b = P(xi + 1, yi), c = P(xi, yi + 1), d = P(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, oct = 4, s = 0, period = 0) {
  let v = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { v += a * vnoise(x * f, y * f, s + i * 17, period ? period * f : 0); f *= 2; a *= 0.5; }
  return v;
}
// 3D value noise for terrain
export function noise3(x, y, z, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const H = (a, b, c) => hash(a + c * 7919, b - c * 104729, s);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(H(xi, yi, zi), H(xi + 1, yi, zi), u), l(H(xi, yi + 1, zi), H(xi + 1, yi + 1, zi), u), v),
           l(l(H(xi, yi, zi + 1), H(xi + 1, yi, zi + 1), u), l(H(xi, yi + 1, zi + 1), H(xi + 1, yi + 1, zi + 1), u), v), w);
}
export function fbm3(x, y, z, oct = 4, s = 0) {
  let v = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { v += a * noise3(x * f, y * f, z * f, s + i * 31); f *= 2.03; a *= 0.5; }
  return v;
}

// ---- canvas helpers -------------------------------------------------------
function canvas(n) { const c = document.createElement('canvas'); c.width = c.height = n; return c; }
const clamp = (v, a = 0, b = 255) => Math.max(a, Math.min(b, v));

// Draw via per-pixel function returning [r,g,b,height]
function paint(n, fn) {
  const c = canvas(n), ctx = c.getContext('2d'), img = ctx.createImageData(n, n), hgt = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const [r, g, b, h] = fn(x / n, y / n, x, y);
    const i = (y * n + x) * 4;
    img.data[i] = clamp(r); img.data[i + 1] = clamp(g); img.data[i + 2] = clamp(b); img.data[i + 3] = 255;
    hgt[y * n + x] = h;
  }
  ctx.putImageData(img, 0, 0);
  return { c, hgt, n };
}
function normalFrom(hgt, n, strength = 2) {
  const c = canvas(n), ctx = c.getContext('2d'), img = ctx.createImageData(n, n);
  const H = (x, y) => hgt[((y + n) % n) * n + ((x + n) % n)];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
    img.data[i] = (-dx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
function tex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---- texture painters (all tile seamlessly via periodic noise) --------------
const P = {
  dirt(u, v) {
    const n = fbm(u * 8, v * 8, 5, 3, 8), m = fbm(u * 32, v * 32, 3, 9, 32);
    const peb = vnoise(u * 40, v * 40, 5, 40) > 0.86 ? 1 : 0;
    const h = n * 0.7 + m * 0.3 + peb * 0.4;
    const k = 0.6 + n * 0.55;
    return [86 * k + peb * 40, 60 * k + peb * 34, 42 * k + peb * 28, h];
  },
  soil(u, v) { // darker, organic top soil
    const n = fbm(u * 6, v * 6, 5, 21, 6), m = fbm(u * 40, v * 40, 2, 4, 40);
    const k = 0.45 + n * 0.6 + m * 0.15;
    return [70 * k, 50 * k, 36 * k, n + m * 0.5];
  },
  planks(u, v) {
    const boards = 4, bi = Math.floor(u * boards), bu = u * boards - bi;
    const off = hash(bi, 7, 1);
    const grain = fbm(u * 6 + off * 10, v * 60 + bi * 3, 4, 11 + bi, 0);
    const ring = Math.sin((v * 22 + grain * 6 + off * 20) * Math.PI) * 0.5 + 0.5;
    const seam = bu < 0.03 || bu > 0.97 ? 0.35 : 1;
    const endJ = Math.abs(((v + off) % 1) - 0.5) < 0.006 ? 0.5 : 1;
    const tone = 0.75 + off * 0.35;
    const k = (0.62 + grain * 0.35 + ring * 0.12) * seam * endJ * tone;
    return [150 * k, 104 * k, 66 * k, seam * endJ * (0.6 + grain * 0.4)];
  },
  stone(u, v) { // dressed stone blocks
    const rows = 4, ri = Math.floor(v * rows), rv = v * rows - ri;
    const cols = 2, shift = (ri % 2) * 0.5, cu = u * cols + shift, ci = Math.floor(cu), cv = cu - ci;
    const id = hash(ci, ri, 5), n = fbm(u * 10, v * 10, 5, 31, 10);
    const mortar = rv < 0.06 || cv < 0.03 ? 1 : 0;
    const edge = Math.min(rv, 1 - rv, cv * 2, (1 - cv) * 2);
    const k = (0.55 + id * 0.25 + n * 0.35) * (mortar ? 0.45 : 1);
    return [148 * k, 142 * k, 132 * k, mortar ? 0 : Math.min(1, edge * 6) * 0.7 + n * 0.3];
  },
  rock(u, v) {
    const n = fbm(u * 6, v * 6, 6, 41, 6), cr = Math.abs(vnoise(u * 12, v * 12, 3, 12) - 0.5) < 0.03 ? 0.5 : 1;
    const k = (0.45 + n * 0.6) * cr;
    return [112 * k, 108 * k, 104 * k, n * cr];
  },
  adobe(u, v) { // packed-earth bricks
    const rows = 6, ri = Math.floor(v * rows), rv = v * rows - ri;
    const cols = 3, cu = u * cols + (ri % 2) * 0.5, ci = Math.floor(cu), cv = cu - ci;
    const n = fbm(u * 14, v * 14, 4, 51, 14), id = hash(ci, ri, 9);
    const gap = rv < 0.08 || cv < 0.04;
    const k = (0.7 + n * 0.3 + id * 0.15) * (gap ? 0.6 : 1);
    return [150 * k, 108 * k, 74 * k, gap ? 0.1 : 0.6 + n * 0.4];
  },
  metal(u, v) {
    const n = fbm(u * 2, v * 80, 3, 61, 0) * 0.5 + fbm(u * 20, v * 20, 3, 62, 20) * 0.5;
    const pu = (u * 2) % 1, pv = (v * 2) % 1;
    const seam = pu < 0.012 || pv < 0.012 ? 0.5 : 1;
    const rivet = (Math.hypot(pu - 0.06, pv - 0.06) < 0.018 || Math.hypot(pu - 0.94, pv - 0.06) < 0.018 || Math.hypot(pu - 0.06, pv - 0.94) < 0.018 || Math.hypot(pu - 0.94, pv - 0.94) < 0.018) ? 1.3 : 1;
    const k = (0.55 + n * 0.3) * seam * rivet;
    return [120 * k, 126 * k, 134 * k, seam * 0.5 + (rivet > 1 ? 1 : 0) + n * 0.2];
  },
  crystal(u, v) {
    const n = fbm(u * 5, v * 5, 4, 71, 5), f = Math.abs(vnoise(u * 9, v * 9, 7, 9) - 0.5) < 0.04 ? 1.4 : 1;
    const k = (0.6 + n * 0.5) * f;
    return [90 * k, 210 * k, 220 * k, n * f];
  },
  thatch(u, v) {
    const s = fbm(u * 70, v * 3, 3, 81, 0), r = Math.floor(v * 8), rv = v * 8 - r;
    const k = (0.55 + s * 0.5) * (rv < 0.08 ? 0.6 : 1);
    return [168 * k, 140 * k, 82 * k, s * (rv < 0.08 ? 0.3 : 1)];
  },
  bark(u, v) {
    const s = fbm(u * 12, v * 2, 5, 91, 12), k = 0.4 + s * 0.6;
    return [84 * k, 62 * k, 48 * k, s];
  },
  leaf(u, v) {
    const n = fbm(u * 10, v * 10, 4, 101, 10), k = 0.55 + n * 0.6;
    return [58 * k, 112 * k, 74 * k, n];
  },
  cloth(u, v, x, y) {
    const w = ((x >> 1) + (y >> 1)) % 2 ? 0.92 : 1, n = fbm(u * 8, v * 8, 3, 111, 8);
    const k = w * (0.75 + n * 0.25);
    return [150 * k, 128 * k, 104 * k, w];
  },
};

const cache = {};
export function texSet(kind, size = 256) {
  if (cache[kind]) return cache[kind];
  const { c, hgt, n } = paint(size, P[kind]);
  const map = tex(c), normalMap = tex(normalFrom(hgt, n, kind === 'metal' ? 1.5 : 3), false);
  return (cache[kind] = { map, normalMap });
}

// ---- shared materials ------------------------------------------------------
const mats = {};
export function material(kind) {
  if (mats[kind]) return mats[kind];
  let m;
  const std = (tk, o) => { const t = texSet(tk); return new THREE.MeshStandardMaterial(Object.assign({ map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(0.8, 0.8) }, o)); };
  switch (kind) {
    case 'wood': m = std('planks', { roughness: 0.78, metalness: 0 }); break;
    case 'woodTrim': m = std('planks', { roughness: 0.7, color: 0x8a6a50 }); break;
    case 'stone': m = std('stone', { roughness: 0.9 }); break;
    case 'rock': m = std('rock', { roughness: 0.95 }); break;
    case 'dirt': m = std('adobe', { roughness: 0.96 }); break;
    case 'soil': m = std('soil', { roughness: 1 }); break;
    case 'metal': m = std('metal', { roughness: 0.42, metalness: 0.55, color: 0xc4ccd4, envMapIntensity: 2.2 }); break;
    case 'crystal': m = std('crystal', { roughness: 0.12, metalness: 0.1, color: 0x9ff7f0, emissive: 0x1aa6a0, emissiveIntensity: 0.55, transparent: true, opacity: 0.86 }); break;
    case 'thatch': m = std('thatch', { roughness: 1 }); break;
    case 'bark': m = std('bark', { roughness: 1 }); break;
    case 'leaf': m = std('leaf', { roughness: 0.85, side: THREE.DoubleSide }); break;
    case 'cloth': m = std('cloth', { roughness: 1, color: 0xc8b8a0 }); break;
    case 'clothRed': m = std('cloth', { roughness: 1, color: 0x9c4a3a }); break;
    case 'clothTeal': m = std('cloth', { roughness: 1, color: 0x3d8a86 }); break;
    case 'rope': m = new THREE.MeshStandardMaterial({ color: 0xa48a5c, roughness: 1 }); break;
    case 'darkwood': m = std('planks', { roughness: 0.8, color: 0x6b4c38 }); break;
    case 'glow': m = new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb860, emissiveIntensity: 2.4 }); break;
    case 'glowTeal': m = new THREE.MeshStandardMaterial({ color: 0x9ff7f0, emissive: 0x45e6d6, emissiveIntensity: 2.2 }); break;
    case 'water': m = new THREE.MeshStandardMaterial({ color: 0x2a6f8f, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.78, normalMap: waterNormal(), normalScale: new THREE.Vector2(0.35, 0.35), emissive: 0x0b3346, emissiveIntensity: 0.6 }); break;
    case 'holo': m = new THREE.MeshBasicMaterial({ color: 0x63f0dc, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending }); break;
    default: m = new THREE.MeshStandardMaterial({ color: 0x888888 });
  }
  m.name = kind;
  return (mats[kind] = m);
}
let _wn;
function waterNormal() {
  if (_wn) return _wn;
  const n = 128, h = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] = fbm(x / n * 4, y / n * 4, 4, 7, 4);
  _wn = tex(normalFrom(h, n, 4), false); return _wn;
}

// Box geometry with world-scaled UVs so textures keep a constant density
export function boxGeo(w, h, d, s = 1.2) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
    const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0] / s, uv.getY(k) * dims[f][1] / s);
  }
  return g;
}
export function scaleUV(g, su, sv) {
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return g;
}
