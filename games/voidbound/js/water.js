// VOIDBOUND — the Weeping Stone, physical droplets, basins, rain and wet earth
import * as THREE from 'three';
import { fbm3 } from './textures.js';

export class WaterSystem {
  constructor(G) {
    this.G = G; this.drops = []; this.decals = []; this.timer = 0; this.produced = 0; this.level = 1;
    // --- the Weeping Stone: dark river stone veined with blue light
    const g = new THREE.IcosahedronGeometry(0.26, 4), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i);
      const n = fbm3(v.x * 5, v.y * 5, v.z * 5, 3, 13);
      v.multiplyScalar(0.85 + n * 0.3); v.y *= 1.25; if (v.y < -0.1) v.y = -0.1 + (v.y + 0.1) * 0.4;
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: 0.22, metalness: 0.15, emissive: 0x1a6fa0, emissiveIntensity: 0.0 });
    mat.onBeforeCompile = s => { // glowing veins from object-space noise
      s.uniforms.uT = { value: 0 }; this.stoneU = s.uniforms;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vOP; uniform float uT;
        float h3(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
        float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float vn = n3(vOP*7.) * .7 + n3(vOP*19.) * .3;
          float vein = smoothstep(.022, .0, abs(vn - .5));
          totalEmissiveRadiance += vec3(.15,.55,1.) * vein * (.55 + .3*sin(uT*1.6 + vOP.y*20.));`);
    };
    this.stone = new THREE.Group();
    const sm = new THREE.Mesh(g, mat); sm.castShadow = true; sm.receiveShadow = true; this.stone.add(sm);
    // wet sheen lip where water gathers
    const lip = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshStandardMaterial({ color: 0x7fd8ff, roughness: 0.02, metalness: 0.1, transparent: true, opacity: 0.85, emissive: 0x2a8ac0, emissiveIntensity: 0.6 }));
    lip.position.set(0.12, 0.14, 0.0); this.stone.add(lip); this.lip = lip;
    this.stoneLight = new THREE.PointLight(0x58b8ff, 0.8, 2.5, 2); this.stoneLight.position.set(0, 0.4, 0); this.stone.add(this.stoneLight);
    this.stone.visible = false; G.scene.add(this.stone);
    this.stonePlaced = false;
    // ghost for placement
    this.ghost = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x63f0dc, transparent: true, opacity: 0.35, depthWrite: false }));
    this.ghost.visible = false; G.scene.add(this.ghost);
    // drop geometry: teardrop
    this.dropGeo = new THREE.SphereGeometry(0.03, 10, 8);
    this.dropMat = new THREE.MeshStandardMaterial({ color: 0x9fe4ff, roughness: 0.02, metalness: 0.2, transparent: true, opacity: 0.9, emissive: 0x2a8ac0, emissiveIntensity: 0.9 });
    this.decalMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false });
    this.decalGeo = new THREE.CircleGeometry(0.16, 16);
    this.ringGeo = new THREE.RingGeometry(0.02, 0.035, 24);
    this.rings = [];
    // rain
    this.rain = null; this.raining = 0;
    this.drizzle = { active: false, until: 0 };
  }
  get interval() { return [5, 3.5, 2.5, 1.6][(this.level || 1) - 1]; }
  upgrade(level) { this.level = level; this.timer = Math.min(this.timer, this.interval); this.G.fx.sparks(this.stone.position.clone().setY(this.stone.position.y + 0.3), 40); this.G.emit('inv'); }
  get spout() { return this.lip.getWorldPosition(new THREE.Vector3()); }
  placeStone(pos, support) {
    this.support = support || null;
    this.stone.position.copy(pos); this.stone.visible = true; this.stonePlaced = true; this.ghost.visible = false;
    this.timer = 2.5;
    // 물방울이 떨어지는 자리를 파란 고리로 보여 준다
    if (!this.dripRing) {
      this.dripRing = new THREE.Mesh(new THREE.RingGeometry(0.17, 0.22, 36), new THREE.MeshBasicMaterial({ color: 0x7fd0f0, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
      this.dripRing.rotation.x = -Math.PI / 2; this.G.scene.add(this.dripRing);
    }
    this.stone.updateMatrixWorld(true);
    const sp = this.spout, h = this.G.world.ground(sp.x, sp.y, sp.z, 20);
    this.dripPoint = h ? h.point.clone() : pos.clone();
    this.dripRing.position.copy(this.dripPoint).y += 0.025; this.dripRing.visible = true;
    this.G.emit('stonePlaced');
  }
  // 받치던 구조물이 사라지면 돌은 아래 땅으로 내려앉는다
  supportGone(piece) {
    if (!this.stonePlaced || this.support !== piece) return;
    const s = this.stone.position, h = this.G.world.ground(s.x, s.y + 0.2, s.z, 30);
    this.placeStone(h ? h.point : this.G.island.arrival.clone(), null);
    this.G.ui.toast('Its support is gone, so the Weeping Stone sank down.', 'Water');
  }
  pickupStone() { this.stone.visible = false; this.stonePlaced = false; if (this.dripRing) this.dripRing.visible = false; }
  total() { return this.G.build.ofType('basin', 'cistern', 'tank').filter(p => p.complete).reduce((s, p) => s + p.data.water, 0); }
  capacity() { return this.G.build.ofType('basin', 'cistern', 'tank').filter(p => p.complete).reduce((s, p) => s + p.def.cap, 0); }
  draw(n, near) {
    let need = n;
    const list = this.G.build.ofType('basin', 'cistern', 'tank').filter(p => p.complete && p.data.water > 0);
    if (near) list.sort((a, b) => a.pos.distanceToSquared(near) - b.pos.distanceToSquared(near));
    else list.sort((a, b) => b.data.water - a.data.water);
    for (const b of list) { const t = Math.min(need, b.data.water); b.data.water -= t; need -= t; if (need <= 0) break; }
    return n - need;
  }
  spawnDrop(pos, src = 'stone') {
    const m = new THREE.Mesh(this.dropGeo, this.dropMat); m.position.copy(pos); m.castShadow = false;
    this.G.scene.add(m);
    this.drops.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 0.05, 0, (Math.random() - 0.5) * 0.05), src, age: 0 });
    this.produced++;
    this.G.audio.drip(pos, 0);
  }
  addWet(p) {
    const d = new THREE.Mesh(this.decalGeo, this.decalMat.clone()); d.rotation.x = -Math.PI / 2; d.position.copy(p); d.position.y += 0.012;
    d.scale.setScalar(0.6 + Math.random() * 0.8); this.G.scene.add(d); this.decals.push({ d, t: 0 });
    if (this.decals.length > 40) { const o = this.decals.shift(); this.G.scene.remove(o.d); }
  }
  ripple(p) {
    const r = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: 0xbfefff, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
    r.rotation.x = -Math.PI / 2; r.position.copy(p); r.position.y += 0.005; this.G.scene.add(r); this.rings.push({ r, t: 0 });
  }
  // receivers: things that catch drops before they hit the ground
  catchDrop(d) {
    const p = d.m.position, G = this.G;
    // player cupped hands
    if (G.player.catching && d.src === 'stone') {
      const P = G.player.pos;
      if (Math.hypot(P.x - p.x, P.z - p.z) < 2.1 && p.y < P.y + 1.25) { G.player.drinkDrop(); G.fx.splash(p, 4); return true; }
    }
    // NPC buckets
    for (const n of G.pop.list) if (n.bucket && n.bucketPos && n.bucketPos.distanceTo(p) < 0.4) { n.bucketWater++; G.fx.splash(p, 3); G.audio.drip(p, 2); return true; }
    for (const b of G.build.pieces) {
      if (!b.complete || !b.o.catchR) continue;
      const dx = p.x - b.pos.x, dz = p.z - b.pos.z;
      if (dx * dx + dz * dz > b.o.catchR * b.o.catchR) continue;
      if (b.def.use === 'water') {
        const surf = b.pos.y + (b.o.waterY ? b.o.waterY[0] + (b.o.waterY[1] - b.o.waterY[0]) * Math.min(1, b.data.water / b.def.cap) : 0.3);
        if (p.y <= surf + 0.02) {
          if (b.data.water < b.def.cap) b.data.water++;
          this.ripple(new THREE.Vector3(p.x, surf, p.z)); G.fx.splash(new THREE.Vector3(p.x, surf, p.z), 3);
          G.audio.drip(p, 1); G.emit('waterCaught', b); return true;
        }
      } else if (b.type === 'planter' && p.y <= b.pos.y + 0.3) {
        G.farm.waterPlanter(b, 1); this.addWet(new THREE.Vector3(p.x, b.pos.y + 0.28, p.z)); G.fx.splash(p, 3); return true;
      }
    }
    return false;
  }
  update(dt, sdt) {
    const G = this.G;
    if (this.stoneU) this.stoneU.uT.value = G.time.elapsed;
    if (this.dripRing && this.dripRing.visible) { const k = 1 - Math.max(0, this.timer) / this.interval; this.dripRing.scale.setScalar(1.5 - k * 0.5); this.dripRing.material.opacity = 0.35 + k * 0.6; }
    // the stone weeps one drop every five seconds (storms make it irregular)
    if (this.stonePlaced) {
      this.timer -= sdt;
      const k = 1 - Math.max(0, this.timer) / this.interval;
      this.lip.scale.setScalar(0.4 + k * 0.9);
      if (this.timer <= 0) {
        this.spawnDrop(this.spout);
        let next = this.interval;
        if (G.storm.warning || G.storm.active) next *= (0.4 + Math.random() * 1.6);
        this.timer += next;
      }
    }
    // drops fall
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i]; d.age += dt;
      d.v.y -= 9.8 * dt; d.m.position.addScaledVector(d.v, dt);
      const sp = -d.v.y; d.m.scale.set(1, 1 + Math.min(2.2, sp * 0.35), 1);
      let gone = false;
      if (this.catchDrop(d)) gone = true;
      else {
        const p = d.m.position;
        const h = G.world.ground(p.x, p.y + 0.25, p.z, 0.3);
        if (h && p.y <= h.point.y + 0.02) {
          gone = true; G.fx.splash(h.point, 6); G.audio.drip(p, 1); this.addWet(h.point);
          G.farm.waterAt(h.point, 1);
        } else if (p.y < -60) gone = true;
      }
      if (gone) { G.scene.remove(d.m); this.drops.splice(i, 1); }
    }
    for (let i = this.decals.length - 1; i >= 0; i--) {
      const o = this.decals[i]; o.t += sdt; o.d.material.opacity = 0.35 * Math.max(0, 1 - o.t / 90);
      if (o.t > 90) { G.scene.remove(o.d); this.decals.splice(i, 1); }
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const o = this.rings[i]; o.t += dt; o.r.scale.setScalar(1 + o.t * 14); o.r.material.opacity = 0.8 * (1 - o.t / 0.7);
      if (o.t > 0.7) { G.scene.remove(o.r); o.r.material.dispose(); this.rings.splice(i, 1); }
    }
    this.updateRain(dt, sdt);
  }
  // ---- rain: storms and the occasional Void drizzle ---------------------------
  startDrizzle(seconds) { this.drizzle = { active: true, until: G_time(this.G) + seconds }; this.G.ui.toast('The mist gathers into a drizzle. Bowls with no roof over them fill up.', 'Weather'); this.G.log('event', 'A drizzle fell from the Void. The stone is not the only source of water.'); }
  updateRain(dt, sdt) {
    const G = this.G;
    if (this.drizzle.active && G_time(G) > this.drizzle.until) this.drizzle.active = false;
    const target = G.storm.active ? 1 : (this.drizzle.active ? 0.45 : 0);
    this.raining += (target - this.raining) * Math.min(1, dt * 0.4);
    if (this.raining > 0.02 && !this.rain) this.makeRain();
    if (this.rain) {
      this.rain.visible = this.raining > 0.02;
      const u = this.rain.material.uniforms; u.time.value = G.time.elapsed; u.center.value.copy(G.camera.position); u.amount.value = this.raining; u.wind.value = G.storm.active ? 4 : 0.6;
      if (this.raining > 0.05) {
        // basins collect in proportion to their opening; planters and trees get watered
        for (const b of G.build.pieces) if (b.complete) {
          if (b.def.use === 'water' && !b.sheltered) b.data.water = Math.min(b.def.cap, b.data.water + this.raining * sdt * b.o.catchR * b.o.catchR * 0.9);
          if (b.type === 'planter' && !b.sheltered) G.farm.waterPlanter(b, this.raining * sdt * 0.15);
        }
        G.farm.rainAll(this.raining * sdt * 0.12);
      }
    }
  }
  makeRain() {
    const N = 4000, g = new THREE.BufferGeometry(), p = new Float32Array(N * 6), s = new Float32Array(N * 2), tip = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) {
      const x = (Math.random() - .5) * 40, y = Math.random() * 30, z = (Math.random() - .5) * 40, r = Math.random();
      p.set([x, y, z, x, y, z], i * 6); s[i * 2] = r; s[i * 2 + 1] = r; tip[i * 2 + 1] = 1;
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 1)); g.setAttribute('tip', new THREE.BufferAttribute(tip, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, center: { value: new THREE.Vector3() }, amount: { value: 0 }, wind: { value: 0 } }, transparent: true, depthWrite: false,
      vertexShader: `attribute float seed; attribute float tip; uniform float time, amount, wind; uniform vec3 center; varying float vA;
        void main(){ vec3 p = position; float fall = time*(9.+seed*4.);
          p.y = mod(p.y - fall, 30.) - 12. - tip*.4; p.x += p.y*wind*.05 + time*wind*.3 + tip*wind*.03;
          vec3 rel = mod(p - center + vec3(20.,0.,20.), vec3(40.,1000.,40.)) - vec3(20.,0.,20.);
          vec3 w = vec3(center.x + rel.x, center.y + p.y, center.z + rel.z);
          vA = step(seed, amount) * .35; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `varying float vA; void main(){ gl_FragColor = vec4(.65,.8,.95, vA); }`
    });
    this.rain = new THREE.LineSegments(g, m); this.rain.frustumCulled = false; this.G.scene.add(this.rain);
  }
  toJSON() { return { placed: this.stonePlaced, pos: this.stone.position.toArray(), timer: this.timer, produced: this.produced, level: this.level || 1 }; }
  load(o) { this.level = o.level || 1; if (o.placed) this.placeStone(new THREE.Vector3(...o.pos)); this.timer = o.timer || 3; this.produced = o.produced || 0; }
}
const G_time = G => G.time.total;
