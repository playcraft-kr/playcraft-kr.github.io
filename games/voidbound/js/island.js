// VOIDBOUND — floating earth chunks, crystal cores and their electrical field
import * as THREE from 'three';
import { fbm3, texSet, material } from './textures.js';
import { glowTex } from './env.js';

// Irregular floating chunk: flat-ish dirt top, layered strata sides, tapering roots of rock & crystal.
export function chunkGeometry(R, H, seed = 1, opt = {}) {
  const seg = opt.seg || 64, rings = opt.rings || 34;
  const topRings = 7;
  const pos = [], col = [], uv = [], idx = [];
  const C = (r, g, b) => [r / 255, g / 255, b / 255];
  const soil = C(92, 68, 48), soil2 = C(70, 52, 38), clay = C(150, 96, 62), rock = C(112, 106, 100), deep = C(66, 70, 88), cry = C(80, 170, 180);
  const rim = a => 1 + (fbm3(Math.cos(a) * 1.6, Math.sin(a) * 1.6, seed, 4, seed) - 0.5) * (opt.rimNoise ?? 0.55);
  // profile: rings from top centre to bottom tip
  for (let i = 0; i <= rings; i++) {
    let rf, y;
    if (i <= topRings) { const t = i / topRings; rf = t; y = (1 - t * t) * 0.06 * R; }
    else { const t = (i - topRings) / (rings - topRings); rf = Math.pow(1 - t, 0.75) * (1 - t * 0.1) + 0.0; y = -t * H - (t < 0.12 ? t * 0.4 : 0); rf = i === topRings + 1 ? 1.03 : rf; if (i === topRings + 1) y = -0.12; }
    for (let j = 0; j <= seg; j++) {
      const a = j / seg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      let r = R * rf * rim(a);
      let yy = y;
      if (i > topRings) { // lumpy sides + hanging tendrils
        const n = fbm3(ca * 2.2, y * 1.4, sa * 2.2, 4, seed + 3);
        r *= (0.66 + n * 0.72) * (1 + (fbm3(ca * 7, y * 6, sa * 7, 2, seed + 21) - 0.5) * 0.35);
        const tend = Math.max(0, fbm3(ca * 3.5, 0, sa * 3.5, 3, seed + 7) - 0.5) * 4.2;
        yy -= tend * H * 0.35 * ((i - topRings) / (rings - topRings));
      } else if (i > 0) {
        yy += (fbm3(ca * rf * 2.2, 0, sa * rf * 2.2, 4, seed + 11) - 0.5) * 0.2 * Math.min(1, rf * 1.6) + Math.max(0, fbm3(ca * rf * 6, 2, sa * rf * 6, 2, seed + 12) - 0.6) * 0.18;
      }
      pos.push(ca * r, yy, sa * r);
      uv.push(i <= topRings ? ca * r / 1.6 : a * R / 1.4, i <= topRings ? sa * r / 1.6 : yy / 1.4);
      // strata colour
      let c;
      if (i <= topRings) { const n = fbm3(ca * r * 2, 1, sa * r * 2, 3, seed); c = lerpC(soil2, soil, n); }
      else {
        const d = -yy + (fbm3(ca * 2, yy * 3, sa * 2, 3, seed + 5) - 0.5) * 0.5;
        if (d < 0.35) c = lerpC(soil, clay, d / 0.35);
        else if (d < 0.6 * H) c = lerpC(clay, rock, Math.min(1, (d - 0.35) / (0.3 * H)));
        else c = lerpC(rock, deep, Math.min(1, (d - 0.6 * H) / (0.4 * H)));
        const band = Math.sin(d * 9) * 0.06; c = c.map(v => v * (1 + band));
        if (d > H * 0.7 && fbm3(ca * 5, yy * 5, sa * 5, 2, seed + 9) > 0.62) c = lerpC(c, cry, 0.6);
      }
      col.push(...c);
    }
  }
  const W = seg + 1;
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
    const a = i * W + j, b = a + W;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  // seam fix: average normals at j=0 / j=seg
  const n = g.attributes.normal;
  for (let i = 0; i <= rings; i++) {
    const a = i * W, b = i * W + seg, v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z);
  }
  g.userData = { R, topRings, seg, rings };
  return g;
}
const lerpC = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, t)));

let chunkMat;
export function chunkMaterial() {
  if (chunkMat) return chunkMat;
  const t = texSet('dirt');
  chunkMat = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(1.1, 1.1), vertexColors: true, roughness: 0.97 });
  chunkMat.onBeforeCompile = s => { // let the vertex colour lead, texture only adds detail
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `
      #ifdef USE_MAP
        vec4 sampledDiffuseColor = texture2D( map, vMapUv );
        diffuseColor.rgb *= mix(vec3(1.), sampledDiffuseColor.rgb * 2.6, .55);
      #endif`);
  };
  return chunkMat;
}

// Crystal cluster: hexagonal prisms pointing outward/downward
const crystalGeo = (() => {
  const g = new THREE.CylinderGeometry(0.0, 1, 1, 6, 1, false); // tip at top
  g.translate(0, 0.5, 0); return g;
})();
const prismGeo = (() => {
  const top = new THREE.ConeGeometry(1, 0.6, 6); top.translate(0, 1.3, 0);
  const body = new THREE.CylinderGeometry(1, 0.85, 1, 6); body.translate(0, 0.5, 0);
  return mergeGeos([body, top]);
})();
function mergeGeos(list) {
  const pos = [], nor = [], idx = []; let off = 0;
  for (const g0 of list) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); idx.push(off + i); }
    off += p.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  return g;
}
export const CRYSTAL_COLORS = { teal: 0x45e6d6, violet: 0x9b6bff, amber: 0xffb347, white: 0xcfe8ff };
export function crystalMaterial(color = 'teal') {
  return new THREE.MeshStandardMaterial({ color: new THREE.Color(CRYSTAL_COLORS[color]).multiplyScalar(0.35), roughness: 0.12, metalness: 0.4, emissive: CRYSTAL_COLORS[color], emissiveIntensity: 0.55, flatShading: true, transparent: true, opacity: 0.93 });
}
export function crystalCluster(n, size, color = 'teal', spread = 0.4) {
  const g = new THREE.Group(), mat = crystalMaterial(color);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(prismGeo, mat);
    const s = size * (0.45 + Math.random() * 0.7);
    m.scale.set(s * 0.22, s, s * 0.22);
    m.rotation.set((Math.random() - 0.5) * spread * 2, Math.random() * 6, (Math.random() - 0.5) * spread * 2);
    m.position.set((Math.random() - 0.5) * size * 0.3, 0, (Math.random() - 0.5) * size * 0.3);
    g.add(m);
  }
  g.userData.mat = mat;
  return g;
}

// Electrical arcs between points — jagged, flickering
export class Arcs {
  constructor(scene) {
    this.scene = scene; this.list = [];
    this.mat = new THREE.LineBasicMaterial({ color: 0xaefcff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this.mat2 = new THREE.LineBasicMaterial({ color: 0xb48cff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  }
  spawn(a, b, life = 0.25, violet = false) {
    const pts = [], N = 14, d = a.distanceTo(b);
    for (let i = 0; i <= N; i++) {
      const t = i / N, p = a.clone().lerp(b, t);
      if (i > 0 && i < N) p.add(new THREE.Vector3((Math.random() - .5), (Math.random() - .5), (Math.random() - .5)).multiplyScalar(d * 0.14 * Math.sin(t * Math.PI)));
      pts.push(p);
    }
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), (violet ? this.mat2 : this.mat).clone());
    l.frustumCulled = false;
    this.scene.add(l); this.list.push({ l, life, t: 0 });
  }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const a = this.list[i]; a.t += dt;
      a.l.material.opacity = Math.random() > 0.25 ? 1 - a.t / a.life : 0.1;
      if (a.t > a.life) { this.scene.remove(a.l); a.l.geometry.dispose(); a.l.material.dispose(); this.list.splice(i, 1); }
    }
  }
}

// The starting island — "one block of dirt" held up by a crystal core
export class Island {
  constructor(G) {
    this.G = G;
    const R = 2.05, H = 2.6;
    this.group = new THREE.Group(); G.scene.add(this.group);
    const geo = chunkGeometry(R, H, 4, { rimNoise: 0.45 });
    this.mesh = new THREE.Mesh(geo, chunkMaterial());
    this.mesh.receiveShadow = true; this.mesh.castShadow = true;
    this.mesh.userData.walkable = true; this.mesh.userData.soil = true;
    this.group.add(this.mesh);
    G.world.addWalkable(this.mesh);
    this.R = R;
    // crystal core beneath — the reason it floats
    this.crystals = [];
    const core = crystalCluster(7, 1.3, 'teal', 0.5);
    core.position.set(0.1, -H * 0.82, 0); core.rotation.x = Math.PI; this.group.add(core); this.crystals.push(core);
    const spots = [[1.0, -0.9, 0.5, 'teal'], [-0.9, -1.2, -0.4, 'violet'], [0.3, -1.6, -0.9, 'teal'], [-0.4, -0.7, 1.1, 'amber'], [1.2, -0.5, -0.8, 'teal']];
    for (const [x, y, z, c] of spots) {
      const cl = crystalCluster(3 + (Math.random() * 3 | 0), 0.45 + Math.random() * 0.35, c, 0.7);
      cl.position.set(x, y, z); cl.lookAt(x * 3, y - 2, z * 3); cl.rotateX(Math.PI / 2);
      this.group.add(cl); this.crystals.push(cl);
    }
    this.coreLight = new THREE.PointLight(0x45e6d6, 6, 9, 1.6); this.coreLight.position.set(0, -2.4, 0); this.group.add(this.coreLight);
    this.topLight = new THREE.PointLight(0x45e6d6, 0.0, 6, 2); this.topLight.position.set(0, -0.6, 0); this.group.add(this.topLight);
    // glow halo under the core
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0x45e6d6, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.position.set(0, -2.6, 0); halo.scale.set(5, 5, 1); this.group.add(halo); this.halo = halo;
    // hanging roots and pebbles
    const rootMat = material('bark');
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2, r = R * (0.75 + Math.random() * 0.2);
      const pts = []; let p = new THREE.Vector3(Math.cos(a) * r, -0.3, Math.sin(a) * r);
      p.multiplyScalar(1.02);
      for (let k = 0; k < 4; k++) { pts.push(p.clone()); p = p.clone().add(new THREE.Vector3((Math.random() - .5) * .35 + p.x * 0.08, -0.12 - Math.random() * .22, (Math.random() - .5) * .35 + p.z * 0.08)); }
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.012 + Math.random() * 0.014, 5), rootMat);
      tube.castShadow = true; this.group.add(tube);
    }
    const pebMat = material('rock');
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * R * 0.85;
      const s = 0.03 + Math.random() * 0.06;
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), pebMat);
      const gy = G.world.groundY(Math.cos(a) * r, Math.sin(a) * r, 2) ?? 0;
      m.position.set(Math.cos(a) * r, gy + s * 0.3, Math.sin(a) * r); m.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      m.castShadow = true; this.group.add(m);
    }
    // the landing sigil — where everyone arrives
    this.arrival = new THREE.Vector3(-0.95, 0, 0.75);
    this.arrival.y = G.world.groundY(this.arrival.x, this.arrival.z, 2) ?? 0;
    const sig = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.4, 48), new THREE.MeshBasicMaterial({ color: 0x63f0dc, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    sig.rotation.x = -Math.PI / 2; sig.position.copy(this.arrival).y += 0.03; this.group.add(sig); this.sigil = sig;
    const sig2 = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.2, 6), sig.material);
    sig2.rotation.x = -Math.PI / 2; sig2.position.copy(sig.position); this.group.add(sig2); this.sigil2 = sig2;
    this.arcs = new Arcs(G.scene);
    this.nextArc = 1;
    this.energy = 1; // field energy 0..1.5 (storms destabilise it)
    this.stability = 100;
    this.t = 0;
  }
  // All crystal groups including ones in pylons
  update(dt, storm) {
    this.t += dt;
    const instab = storm;
    const flick = 1 + Math.sin(this.t * 2.1) * 0.12 + (instab > 0.05 ? (Math.random() - 0.5) * instab * 1.6 : 0);
    for (const c of this.crystals) c.userData.mat.emissiveIntensity = 0.55 * flick * this.energy;
    this.coreLight.intensity = 6 * flick * this.energy;
    this.halo.material.opacity = 0.3 * flick;
    this.group.position.y = Math.sin(this.t * 0.35) * 0.0; // the world anchor stays put; float feel comes from particles
    this.sigil.material.opacity = 0.18 + Math.sin(this.t * 1.5) * 0.06 + (this.arrivalGlow || 0);
    this.sigil2.rotation.z += dt * 0.4;
    this.nextArc -= dt * (1 + instab * 10);
    if (this.nextArc < 0) {
      const a = this.crystals[(Math.random() * this.crystals.length) | 0], b = this.crystals[(Math.random() * this.crystals.length) | 0];
      if (a !== b) {
        const pa = new THREE.Vector3(), pb = new THREE.Vector3();
        a.getWorldPosition(pa); b.getWorldPosition(pb);
        this.arcs.spawn(pa, pb, 0.12 + Math.random() * 0.2, Math.random() < 0.3);
        if (this.G.audio && Math.random() < 0.5) this.G.audio.zap(0.2 + instab, pa);
      }
      this.nextArc = 1.5 + Math.random() * 4;
    }
    this.arcs.update(dt);
  }
}
