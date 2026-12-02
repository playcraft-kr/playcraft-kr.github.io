// VOIDBOUND — the Void: sky, fog, light, drifting particles, distant flashes, the lattice below
import * as THREE from 'three';
import { fbm3 } from './textures.js';

export class Environment {
  constructor(G) {
    this.G = G; const S = G.scene;
    this.storm = 0; this.light = 1; this.time = 0;
    S.fog = new THREE.FogExp2(0x070a12, 0.02);
    S.background = new THREE.Color(0x05060b);

    // --- sky dome: nebula drifting in near-black --------------------------
    this.skyU = { time: { value: 0 }, storm: { value: 0 }, light: { value: 1 } };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU,
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `
        varying vec3 vD; uniform float time, storm, light;
        float h(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
        float n(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
        float fb(vec3 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*n(p); p*=2.07; a*=.5; } return v; }
        void main(){
          vec3 d = normalize(vD);
          float t = time*.006;
          float neb = fb(d*2.2 + vec3(t, -t*.6, t*.3));
          float neb2 = fb(d*4.5 - vec3(t*.7, t, 0.) + neb);
          vec3 base = mix(vec3(.010,.012,.022), vec3(.018,.022,.038), smoothstep(-.8,.6,d.y));
          vec3 teal = vec3(.03,.13,.15) * smoothstep(.45,.85,neb) * (.6+.4*neb2);
          vec3 vio  = vec3(.10,.04,.16) * smoothstep(.5,.9,neb2) * .9;
          vec3 col = base + (teal + vio) * (.32 + .3*light);
          // storm: bruised red-violet churn
          float sw = fb(d*3. + vec3(time*.05, 0., time*.04));
          col = mix(col, col*.5 + vec3(.12,.03,.07)*smoothstep(.4,.8,sw), storm*.85);
          // faint stars / far debris glints
          vec3 sp = floor(d*380.); float st = h(sp); col += vec3(.7,.8,.9) * step(.9985, st) * (.4+.6*sin(time*2.+st*90.)) * .35;
          // abyss darkens below
          col *= mix(1., .35, smoothstep(.0,-.9,d.y));
          gl_FragColor = vec4(col,1.);
        }`
    }));
    sky.renderOrder = -10; S.add(sky); this.sky = sky;

    // --- lighting: no sun; a cold void-luminance key + crystal glow --------
    this.hemi = new THREE.HemisphereLight(0x8fb6d8, 0x2a2018, 0.55); S.add(this.hemi);
    this.key = new THREE.DirectionalLight(0xbcd2ff, 1.6);
    this.key.position.set(-14, 22, 9); this.key.castShadow = true;
    const sh = this.key.shadow; sh.mapSize.set(1536, 1536); sh.bias = -0.0004; sh.normalBias = 0.03;
    Object.assign(sh.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 70 });
    S.add(this.key); S.add(this.key.target);
    this.rim = new THREE.DirectionalLight(0x5ff0dc, 0.45); this.rim.position.set(10, -6, -12); S.add(this.rim);
    this.warm = new THREE.PointLight(0xffb070, 0, 14, 2); this.warm.position.set(0, 3, 0); S.add(this.warm);
    this.flash = new THREE.PointLight(0xc8b8ff, 0, 300, 1.2); S.add(this.flash);
    this.fill = new THREE.DirectionalLight(0xd8e4ff, 0.7); S.add(this.fill); S.add(this.fill.target);

    // --- particles -----------------------------------------------------------
    this.dust = this.makePoints(2600, 46, 0.06, new THREE.Color(0x8a6e52), 0.55, false);
    this.motes = this.makePoints(520, 60, 0.18, new THREE.Color(0x63f0dc), 0.9, true, new THREE.Color(0xe0b86a));
    this.far = this.makePoints(900, 260, 1.6, new THREE.Color(0x6a7d99), 0.5, true);
    this.makeFragments();
    this.makeLattice();
    this.flashes = [];
    this.flashSprites = [];
    const fs = new THREE.SpriteMaterial({ map: glowTex(), color: 0xb9a8ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    for (let i = 0; i < 4; i++) { const s = new THREE.Sprite(fs.clone()); s.visible = false; S.add(s); this.flashSprites.push(s); }
    this.nextFlash = 6;
  }

  makePoints(count, range, size, colA, alpha, additive, colB) {
    const g = new THREE.BufferGeometry(), p = new Float32Array(count * 3), seed = new Float32Array(count), col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      p[i * 3] = (Math.random() - .5) * range * 2; p[i * 3 + 1] = (Math.random() - .5) * range * 2; p[i * 3 + 2] = (Math.random() - .5) * range * 2;
      seed[i] = Math.random();
      const c = colB && Math.random() < .3 ? colB : colA; col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const u = { time: { value: 0 }, center: { value: new THREE.Vector3() }, range: { value: range }, size: { value: size }, alpha: { value: alpha }, speed: { value: 1 }, storm: { value: 0 } };
    const m = new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, vertexColors: true,
      vertexShader: `
        attribute float seed; uniform float time, range, size, speed, storm; uniform vec3 center; varying float vA; varying vec3 vC;
        void main(){
          vec3 p = position;
          float t = time*speed;
          p += vec3(sin(t*.11+seed*40.)*2., t*(.05+seed*.08)*(1.+storm*6.), cos(t*.09+seed*30.)*2.);
          p.x += t*storm*(2.+seed*4.);
          vec3 rel = mod(p - center + range, range*2.) - range;  // wrap around viewer
          vec4 mv = modelViewMatrix*vec4(center + rel, 1.);
          float tw = .55 + .45*sin(time*(1.+seed*2.)+seed*60.);
          vA = tw * smoothstep(range, range*.55, length(rel)) * smoothstep(.2, 1.2, -mv.z);
          vC = color;
          gl_PointSize = size * (300. / -mv.z) * (.6+seed*.8);
          gl_Position = projectionMatrix*mv;
        }`,
      fragmentShader: `uniform float alpha; varying float vA; varying vec3 vC;
        void main(){ float d = length(gl_PointCoord-.5); float a = smoothstep(.5,.0,d); gl_FragColor = vec4(vC*(1.+a), a*vA*alpha); }`
    });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; this.G.scene.add(pts);
    return pts;
  }

  makeFragments() {
    const geos = [];
    for (let i = 0; i < 4; i++) {
      const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const v = new THREE.Vector3().fromBufferAttribute(p, k), n = fbm3(v.x * 1.3 + i * 9, v.y * 1.3, v.z * 1.3, 3);
        v.multiplyScalar(0.6 + n * 0.9); v.y *= 0.7; p.setXYZ(k, v.x, v.y, v.z);
      }
      g.computeVertexNormals(); geos.push(g);
    }
    const mat = new THREE.MeshStandardMaterial({ color: 0x4a3c30, roughness: 1, flatShading: true });
    this.frags = [];
    const N = 46;
    this.fragMeshes = geos.map(g => { const m = new THREE.InstancedMesh(g, mat, N); m.castShadow = false; this.G.scene.add(m); return m; });
    for (let j = 0; j < geos.length; j++) for (let i = 0; i < N; i++) {
      const r = 28 + Math.random() * 120, a = Math.random() * Math.PI * 2;
      this.frags.push({ mesh: j, i, r, a, y: (Math.random() - 0.5) * 60 - 6, s: 0.12 + Math.random() * Math.random() * 2.2, w: (Math.random() - .5) * 0.02, spin: new THREE.Vector3(Math.random(), Math.random(), Math.random()).multiplyScalar(0.3), rot: new THREE.Euler(Math.random() * 6, Math.random() * 6, 0) });
    }
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion();
  }

  makeLattice() {
    // the ancient network far below: a faint hex lattice of light
    this.latU = { time: { value: 0 }, power: { value: 0.12 } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.latU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: `varying vec2 vU; void main(){ vU = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 vU; uniform float time, power;
        vec2 hx(vec2 p){ vec2 r=vec2(1.,1.73); vec2 h=r*.5; vec2 a=mod(p,r)-h; vec2 b=mod(p-h,r)-h; return dot(a,a)<dot(b,b)?a:b; }
        void main(){
          vec2 p = vU/38.;
          vec2 g = hx(p); vec2 q = abs(g); float hd = max(dot(q, normalize(vec2(1.,1.73))), q.x); float e = abs(.5 - hd);
          float line = smoothstep(.03,.0,e);
          float r = length(vU)/900.;
          float pulse = .5+.5*sin(length(vU)*.02 - time*.6);
          float fade = smoothstep(1., .1, r);
          vec3 c = mix(vec3(.2,.9,.85), vec3(.6,.4,1.), pulse);
          gl_FragColor = vec4(c, line*fade*power*(.35+.65*pulse));
        }`
    });
    const lat = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), m);
    lat.rotation.x = -Math.PI / 2; lat.position.y = -260; lat.renderOrder = -5;
    this.G.scene.add(lat); this.lattice = lat;
  }

  triggerFlash(strength = 1) {
    const s = this.flashSprites.find(x => !x.visible); if (!s) return;
    const a = Math.random() * Math.PI * 2, r = 120 + Math.random() * 200, y = -40 + Math.random() * 120;
    const c = this.G.camera.position;
    s.position.set(c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r);
    const sc = (40 + Math.random() * 90) * strength; s.scale.set(sc, sc, 1);
    s.visible = true; s.material.opacity = 0; s.life = 0; s.dur = 0.5 + Math.random() * 0.7;
    this.flash.position.copy(s.position).multiplyScalar(0.25);
    this.flash.userData.t = 0; this.flash.userData.peak = 2 + strength * 6;
    this.G.audio && this.G.audio.thunder(strength, r);
  }

  update(dt, light, storm) {
    this.time += dt; this.storm += (storm - this.storm) * Math.min(1, dt * 0.5); this.light = light;
    const st = this.storm, cam = this.G.camera.position;
    this.skyU.time.value = this.time; this.skyU.storm.value = st; this.skyU.light.value = light;
    for (const pts of [this.dust, this.motes, this.far]) {
      const u = pts.material.uniforms; u.time.value = this.time; u.center.value.copy(cam); u.storm.value = st;
    }
    this.dust.material.uniforms.alpha.value = 0.45 + st * 0.5;
    // lights follow day + storm
    const L = 0.35 + 0.65 * light;
    this.key.intensity = (1.7 * L) * (1 - st * 0.55);
    this.hemi.intensity = (0.32 + 0.45 * light) * (1 - st * 0.4);
    this.hemi.color.setHSL(0.58, 0.45, 0.6 + light * 0.1);
    this.G.scene.fog.density = 0.016 + (1 - light) * 0.008 + st * 0.02;
    this.G.scene.fog.color.setRGB(0.027 + st * 0.03, 0.039, 0.07 - st * 0.02);
    const p = this.G.player ? this.G.player.pos : cam;
    this.key.position.set(p.x - 14, p.y + 22, p.z + 9); this.key.target.position.copy(p);
    this.fill.position.copy(cam).add(new THREE.Vector3(0, 2, 0)); this.fill.target.position.copy(p); this.fill.intensity = (0.3 + 0.3 * light) * (1 - st * 0.4);
    // fragments slowly orbit
    for (const f of this.frags) {
      f.a += f.w * dt * (1 + st * 8); f.rot.x += f.spin.x * dt; f.rot.y += f.spin.y * dt;
      this._q.setFromEuler(f.rot);
      this._m.compose(new THREE.Vector3(Math.cos(f.a) * f.r, f.y + Math.sin(this.time * 0.1 + f.r) * 0.6, Math.sin(f.a) * f.r), this._q, new THREE.Vector3(f.s, f.s, f.s));
      this.fragMeshes[f.mesh].setMatrixAt(f.i, this._m);
    }
    this.fragMeshes.forEach(m => m.instanceMatrix.needsUpdate = true);
    this.latU.time.value = this.time;
    this.latU.power.value += ((this.G.flags && this.G.flags.latticeSeen ? 0.2 : 0.05) + st * 0.6 - this.latU.power.value) * dt;
    // distant flashes: rarer in calm, frequent before/during storms
    this.nextFlash -= dt;
    if (this.nextFlash < 0) { this.triggerFlash(0.5 + st); this.nextFlash = (st > 0.1 ? 0.6 + Math.random() * 2.5 : 9 + Math.random() * 16) / (1 + st * 2); }
    for (const s of this.flashSprites) if (s.visible) {
      s.life += dt; const k = s.life / s.dur;
      s.material.opacity = Math.max(0, Math.sin(Math.min(1, k) * Math.PI)) * (0.8 + Math.random() * 0.2);
      if (k >= 1) s.visible = false;
    }
    const fu = this.flash.userData; if (fu.t !== undefined) { fu.t += dt; this.flash.intensity = Math.max(0, fu.peak * (1 - fu.t / 0.35)) * (Math.random() > .3 ? 1 : .3); }
  }
}

let _glow;
export function glowTex() {
  if (_glow) return _glow;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, 'rgba(255,255,255,.55)'); g.addColorStop(0.5, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  _glow = new THREE.CanvasTexture(c); _glow.colorSpace = THREE.SRGBColorSpace; return _glow;
}
