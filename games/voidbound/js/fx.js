// VOIDBOUND — small particle effects: splashes, dust, sparks, tether beams, floating pickups
import * as THREE from 'three';
import { glowTex } from './env.js';

export class FX {
  constructor(G) {
    this.G = G; this.N = 1500; this.alive = 0;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(this.N * 3); this.col = new Float32Array(this.N * 3); this.size = new Float32Array(this.N);
    this.vel = new Float32Array(this.N * 3); this.life = new Float32Array(this.N); this.max = new Float32Array(this.N); this.grav = new Float32Array(this.N);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
      vertexShader: `attribute float size; varying vec3 vC; void main(){ vC=color; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=size*(300./-mv.z); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vC, smoothstep(.5,0.,d)); }`
    }));
    this.pts.frustumCulled = false; G.scene.add(this.pts);
    this.i = 0; this.beams = []; this.floaters = [];
  }
  emit(p, v, color, size, life, grav = 9.8) {
    const i = this.i; this.i = (this.i + 1) % this.N;
    this.pos.set([p.x, p.y, p.z], i * 3); this.vel.set([v.x, v.y, v.z], i * 3);
    this.col.set([color.r, color.g, color.b], i * 3); this.size[i] = size; this.life[i] = life; this.max[i] = life; this.grav[i] = grav;
  }
  splash(p, n = 8, color = new THREE.Color(0x7fd0f0)) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.28, s = 0.5 + Math.random() * 1.2;
      this.emit(p, { x: Math.cos(a) * s * 0.6, y: 1 + Math.random() * 1.6, z: Math.sin(a) * s * 0.6 }, color, 0.04 + Math.random() * 0.03, 0.35 + Math.random() * 0.2);
    }
  }
  dust(p, n = 14) {
    const c = new THREE.Color(0x6a5240);
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.28, s = Math.random();
      this.emit({ x: p.x + Math.cos(a) * s, y: p.y + 0.1 + Math.random() * 0.6, z: p.z + Math.sin(a) * s }, { x: Math.cos(a) * 0.6, y: 0.3 + Math.random() * 0.4, z: Math.sin(a) * 0.6 }, c, 0.25 + Math.random() * 0.25, 1 + Math.random(), 0.2);
    }
  }
  sparks(p, n = 12, color = new THREE.Color(0x8ff7ff)) {
    for (let k = 0; k < n; k++) this.emit(p, { x: (Math.random() - .5) * 3, y: Math.random() * 3, z: (Math.random() - .5) * 3 }, color, 0.05 + Math.random() * 0.05, 0.3 + Math.random() * 0.4, 4);
  }
  // a crackling tether from a to b
  beam(a, b, life = 0.35, color = 0x8ff7ff) {
    const pts = []; const N = 18;
    for (let i = 0; i <= N; i++) pts.push(a.clone().lerp(b, i / N));
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    l.frustumCulled = false; this.G.scene.add(l); this.beams.push({ l, a: a.clone(), b: b.clone(), t: 0, life });
  }
  // an object flying to a target then vanishing
  fly(obj, target, done) { this.floaters.push({ obj, from: obj.position.clone(), target, t: 0, done }); }
  update(dt) {
    for (let i = 0; i < this.N; i++) {
      if (this.life[i] <= 0) { this.size[i] = 0; continue; }
      this.life[i] -= dt; const k = i * 3;
      this.vel[k + 1] -= this.grav[i] * dt;
      this.pos[k] += this.vel[k] * dt; this.pos[k + 1] += this.vel[k + 1] * dt; this.pos[k + 2] += this.vel[k + 2] * dt;
      if (this.life[i] <= 0) this.size[i] = 0;
    }
    const g = this.pts.geometry; g.attributes.position.needsUpdate = true; g.attributes.size.needsUpdate = true; g.attributes.color.needsUpdate = true;
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const B = this.beams[i]; B.t += dt;
      const p = B.l.geometry.attributes.position, d = B.a.distanceTo(B.b);
      for (let j = 1; j < p.count - 1; j++) {
        const t = j / (p.count - 1), q = B.a.clone().lerp(B.b, t);
        q.x += (Math.random() - .5) * d * 0.08 * Math.sin(t * Math.PI); q.y += (Math.random() - .5) * d * 0.08 * Math.sin(t * Math.PI); q.z += (Math.random() - .5) * d * 0.08 * Math.sin(t * Math.PI);
        p.setXYZ(j, q.x, q.y, q.z);
      }
      p.needsUpdate = true; B.l.material.opacity = 1 - B.t / B.life;
      if (B.t > B.life) { this.G.scene.remove(B.l); B.l.geometry.dispose(); this.beams.splice(i, 1); }
    }
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i]; f.t += dt * 2.2;
      const tgt = typeof f.target === 'function' ? f.target() : f.target;
      const k = Math.min(1, f.t), e = k * k * (3 - 2 * k);
      f.obj.position.lerpVectors(f.from, tgt, e); f.obj.position.y += Math.sin(k * Math.PI) * 0.6;
      f.obj.scale.setScalar(Math.max(0.01, 1 - e * 0.85)); f.obj.rotation.y += dt * 8;
      if (k >= 1) { this.G.scene.remove(f.obj); f.done && f.done(); this.floaters.splice(i, 1); }
    }
  }
}
export { glowTex };
