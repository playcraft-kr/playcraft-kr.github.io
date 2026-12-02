// VOIDBOUND — drifting debris: the crystal field pulls fragments of other places toward the island
import * as THREE from 'three';
import { material, fbm3 } from './textures.js';
import { chunkGeometry, chunkMaterial, crystalCluster } from './island.js';
import { ITEMS } from './items.js';
import { glowTex } from './env.js';

function rockGeo(r, seed) {
  const g = new THREE.IcosahedronGeometry(r, 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i), n = fbm3(v.x * 4 + seed, v.y * 4, v.z * 4, 3, seed); v.multiplyScalar(0.7 + n * 0.6); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
const MODELS = {
  dirt: () => { const m = new THREE.Mesh(chunkGeometry(0.32, 0.4, Math.random() * 99, { seg: 16, rings: 10 }), chunkMaterial()); return m; },
  stone: () => new THREE.Mesh(rockGeo(0.22, Math.random() * 50), material('rock')),
  wood: () => {
    const g = new THREE.Group(), l = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.0, 8), material('bark')); l.rotation.z = Math.PI / 2; g.add(l);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.04, 0.35, 5), material('bark')); b.position.set(0.15, 0.1, 0); b.rotation.z = -0.6; g.add(b);
    return g;
  },
  fiber: () => {
    const g = new THREE.Group(), base = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), material('soil')); base.scale.y = 0.5; g.add(base);
    for (let i = 0; i < 9; i++) { const l = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.45, 4), material('leaf')); l.position.y = 0.2; l.rotation.set((Math.random() - .5), 0, (Math.random() - .5)); g.add(l); }
    return g;
  },
  crystal: () => { const g = crystalCluster(4, 0.32, Math.random() < 0.3 ? 'violet' : 'teal', 0.6); const s = new THREE.Mesh(rockGeo(0.14, 3), material('rock')); g.add(s); return g; },
  ore: () => new THREE.Mesh(rockGeo(0.2, Math.random() * 50), new THREE.MeshStandardMaterial({ color: 0x2a2e36, metalness: 0.9, roughness: 0.35, flatShading: true })),
  rootseed: () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshStandardMaterial({ color: 0xb9905a, emissive: 0x804010, emissiveIntensity: 0.4 })); m.scale.y = 1.3; return m; },
  fruit: () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffb850, emissiveIntensity: 0.9, roughness: 0.4 })); m.scale.y = 1.25; return m; },
  seed: () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshStandardMaterial({ color: 0xc7a066 })); m.scale.y = 1.4; return m; },
  relic: () => {
    const g = new THREE.Group(), t = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.07), material('stone')); g.add(t);
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    x.strokeStyle = '#e0b86a'; x.lineWidth = 3; x.shadowColor = '#ffcf80'; x.shadowBlur = 8;
    x.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; x.moveTo(64, 64); x.lineTo(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44); x.moveTo(64 + Math.cos(a) * 44 + 8, 64 + Math.sin(a) * 44); x.arc(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44, 8, 0, 7); } x.stroke();
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ map: tx, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    face.position.z = 0.04; g.add(face); return g;
  },
};
const WEIGHTS = [['dirt', 50], ['stone', 22], ['wood', 36], ['fiber', 22], ['crystal', 40], ['rootseed', 4], ['ore', 4], ['fruit', 8], ['seed', 7]];
const AMOUNT = { dirt: [3, 5], stone: [1, 2], wood: [2, 4], fiber: [3, 5], crystal: [2, 3], rootseed: [1, 2], ore: [1, 2], relic: [1, 1], seed: [1, 1], fruit: [1, 2] };

export class Debris {
  constructor(G) {
    this.G = G; this.list = []; this.timer = 9; this.scripted = [];
    this.haloMat = new THREE.SpriteMaterial({ map: glowTex(), color: 0x63f0dc, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false });
  }
  pick() {
    const f = this.G.flags, day = this.G.time.day;
    let w = WEIGHTS.filter(([k]) => k !== 'ore' || day >= 4);
    // early game guarantees: the Void offers what the first steps need
    if ((!f.seen.wood || this.G.inv.get('wood') < 4) && Math.random() < 0.45) return 'wood';
    if (!f.seen.stone && Math.random() < 0.4) return 'stone';
    if ((!f.seen.fiber || this.G.inv.get('fiber') < 5) && f.seen.wood && Math.random() < 0.4) return 'fiber';
    if (!f.seen.crystal && f.seen.wood && f.seen.stone && Math.random() < 0.3) return 'crystal';
    const tot = w.reduce((s, x) => s + x[1], 0); let r = Math.random() * tot;
    for (const [k, v] of w) { r -= v; if (r < 0) return k; }
    return 'dirt';
  }
  // edge distance of the island in direction a (sampled from walkable ground)
  edgeAt(a) {
    const key = Math.round(((a % 6.2832) + 6.2832) % 6.2832 * 12), now = this.G.time.elapsed;
    this.ec = this.ec || new Map(); const c = this.ec.get(key);
    if (c && now - c.t < 3) return c.v;
    const v = this._edge(a); this.ec.set(key, { v, t: now }); return v;
  }
  _edge(a) {
    const W = this.G.world; let last = 1;
    for (let r = 0.5; r < 30; r += 0.35) { if (W.groundY(Math.cos(a) * r, Math.sin(a) * r, 10) === null) { if (r - last > 1.5) break; } else last = r; }
    return last;
  }
  spawn(type, opts = {}) {
    const G = this.G; type = type || this.pick();
    const obj = new THREE.Group(); const m = MODELS[type](); obj.add(m);
    obj.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
    const halo = new THREE.Sprite(this.haloMat.clone()); halo.scale.set(1.3, 1.3, 1); obj.add(halo);
    const a = opts.angle ?? Math.random() * Math.PI * 2, edge = this.edgeAt(a);
    const far = 55 + Math.random() * 25;
    obj.position.set(Math.cos(a) * far, -4 + Math.random() * 10, Math.sin(a) * far);
    G.scene.add(obj);
    const [lo, hi] = AMOUNT[type];
    const d = {
      uid: (this.uidN = (this.uidN || 0) + 1), obj, type, amount: lo + ((Math.random() * (hi - lo + 1)) | 0), halo,
      angle: a, orbitR: edge + 0.9 + Math.random() * 0.5, orbitY: 0.4 + Math.random() * 0.9, phase: 'approach', t: 0,
      spin: new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(0.8), story: opts.story,
      stay: opts.stay || 55 + Math.random() * 25, claimed: null,
    };
    this.list.push(d); return d;
  }
  get attraction() { return 1 + this.G.build.count('pylon') * 0.35 + (this.G.island.energy - 1); }
  update(dt, sdt) {
    const G = this.G;
    this.timer -= sdt * this.attraction * (G.storm.active ? 2.2 : 1);
    if (this.timer <= 0 && this.list.length < 8) {
      this.spawn(); this.timer = 9 + Math.random() * 10;
      if (G.time.day < 2) this.timer *= 0.65;
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const d = this.list[i], o = d.obj; d.t += dt;
      o.rotation.x += d.spin.x * dt; o.rotation.y += d.spin.y * dt; o.rotation.z += d.spin.z * dt;
      if (d.phase === 'approach') {
        const target = new THREE.Vector3(Math.cos(d.angle) * d.orbitR, d.orbitY, Math.sin(d.angle) * d.orbitR);
        const to = target.clone().sub(o.position), dist = to.length();
        const sp = Math.min(6, 0.6 + dist * 0.12);
        o.position.addScaledVector(to.normalize(), sp * dt);
        o.position.y += Math.sin(d.t * 1.3) * 0.004;
        if (dist < 0.3) { d.phase = 'orbit'; d.t = 0; }
      } else if (d.phase === 'orbit') {
        d.angle += dt * 0.03;
        d.orbitR = Math.max(d.orbitR - dt * 0.0, this.edgeAt(d.angle) + 0.8);
        const tgt = new THREE.Vector3(Math.cos(d.angle) * d.orbitR, d.orbitY + Math.sin(d.t * 0.9) * 0.12, Math.sin(d.angle) * d.orbitR);
        o.position.lerp(tgt, Math.min(1, dt * 1.5));
        if (d.t > d.stay && !d.claimed && !d.story) { d.phase = 'leave'; d.t = 0; }
      } else if (d.phase === 'leave') {
        o.position.add(new THREE.Vector3(Math.cos(d.angle), -0.15, Math.sin(d.angle)).multiplyScalar(dt * (0.4 + d.t * 0.6)));
        if (d.t > 18) { this.remove(d); continue; }
      }
      const pd = o.position.distanceTo(G.player.pos);
      d.halo.material.opacity += ((pd < 3.4 && d.phase !== 'approach' ? 0.55 : d.phase === 'orbit' ? 0.12 : 0.05) - d.halo.material.opacity) * Math.min(1, dt * 4);
    }
  }
  remove(d) { this.G.scene.remove(d.obj); this.list.splice(this.list.indexOf(d), 1); }
  // collect by someone at position `from` (the hand of the collector)
  collect(d, from, by) {
    const G = this.G; if (!this.list.includes(d)) return;
    this.list.splice(this.list.indexOf(d), 1);
    G.fx.beam(from.clone(), d.obj.position.clone(), 0.4);
    G.audio.tether(d.obj.position);
    G.fx.fly(d.obj, () => from.clone(), () => {
      const got = G.inv.add(d.type, d.amount, true);
      G.ui.pickup(d.type, got);
      if (d.type === 'relic') G.story.relicFound(d.story);
      G.emit('collected', { type: d.type, by });
    });
  }
  nearest(pos, maxD) {
    let best = null, bd = maxD;
    for (const d of this.list) if (d.phase !== 'approach' || d.obj.position.length() < 12) { const dd = d.obj.position.distanceTo(pos); if (dd < bd) { bd = dd; best = d; } }
    return best;
  }
  label(d) { return `${ITEMS[d.type].name}${d.amount > 1 ? ' ×' + d.amount : ''}`; }
}
