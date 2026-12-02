// VOIDBOUND — 공포 모드: 밤이면 공허에서 무언가가 온다
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
const dark = () => new THREE.MeshBasicMaterial({ color: 0x040407, transparent: true, opacity: 0 });
const eye = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, fog: false });

// 지켜보는 자: 키 크고 마른 그림자. 해치지 않는다. 그저 본다.
function watcherMesh() {
  const g = new THREE.Group(), m = dark(), e = eye(0xffffff);
  const add = (geo, x, y, z, mat = m) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); g.add(o); return o; };
  add(new THREE.CapsuleGeometry(0.2, 1.5, 4, 10), 0, 1.75, 0);
  add(new THREE.SphereGeometry(0.19, 12, 10), 0, 2.85, 0).scale.set(0.85, 1.25, 0.9);
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.035, 0.05, 1.9, 6), s * 0.3, 1.6, 0).rotation.z = s * 0.06; // 무릎까지 내려오는 팔
    add(new THREE.CylinderGeometry(0.06, 0.05, 1.1, 6), s * 0.11, 0.55, 0);
    add(new THREE.SphereGeometry(0.028, 8, 6), s * 0.065, 2.88, 0.16, e);
  }
  g.userData.mats = [m, e]; return g;
}
// 그림자: 낮게 떠서 기어오는 것. 닿으면 다친다.
function shadeMesh() {
  const g = new THREE.Group(), m = dark(), e = eye(0xff3020);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), m); body.scale.set(1, 0.7, 1.5); body.position.y = 0.75; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), m); head.position.set(0, 0.95, 0.6); g.add(head);
  g.userData.legs = [];
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? 1 : -1, z = -0.4 + Math.floor(i / 2) * 0.4, leg = new THREE.Group();
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 1.0, 5), m); a.position.set(s * 0.45, 0.25, 0); a.rotation.z = s * 0.9; leg.add(a);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.01, 0.9, 5), m); b.position.set(s * 0.95, 0.05, 0); b.rotation.z = -s * 0.5; leg.add(b);
    leg.position.set(0, 0.7, z); g.add(leg); g.userData.legs.push(leg);
  }
  for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), e); o.position.set(s * 0.09, 1.0, 0.82); g.add(o); }
  g.userData.mats = [m, e]; return g;
}

// 긴 팔: 키가 크고 팔을 앞으로 뻗은 채 천천히 걸어온다
function reacherMesh() {
  const g = watcherMesh(); g.userData.mats[1].color.setHex(0xff5030); g.scale.setScalar(1.25);
  g.children.forEach(c => { if (c.geometry.type === 'CylinderGeometry' && Math.abs(c.position.y - 1.6) < 0.01) { c.rotation.x = -1.25; c.position.set(c.position.x, 2.3, 0.85); c.scale.y = 1.25; } });
  return g;
}
// 따라오는 자: 눈이 없는 하얀 얼굴. 보고 있을 때는 움직이지 않는다
function stalkerMesh() {
  const g = watcherMesh(); g.userData.mats[1].opacity = 0; g.children.filter(c => c.material === g.userData.mats[1]).forEach(c => c.visible = false);
  const face = eye(0xe8e4dc); const f = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), face); f.scale.set(0.9, 1.3, 0.35); f.position.set(0, 2.84, 0.13); g.add(f);
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), g.userData.mats[0]); mouth.scale.set(1, 2.2, 0.5); mouth.position.set(0, 2.74, 0.18); g.add(mouth);
  g.userData.mats = [g.userData.mats[0], face]; return g;
}
// 하늘의 눈: 밤하늘에 떠서 내려다본다. 해치지 않는다
function eyeMesh() {
  const g = new THREE.Group(), w = eye(0xd8d0c8), k = new THREE.MeshBasicMaterial({ color: 0x050507, transparent: true, opacity: 0, fog: false }), r = eye(0xff4030);
  g.add(new THREE.Mesh(new THREE.SphereGeometry(6, 28, 20), w));
  const iris = new THREE.Mesh(new THREE.SphereGeometry(2.6, 20, 14), r); iris.position.z = 4.3; iris.scale.z = 0.5; g.add(iris);
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 12), k); pupil.position.z = 5.4; pupil.scale.z = 0.4; g.add(pupil);
  g.userData.mats = [w, r, k]; g.userData.maxO = 0.5; return g;
}
// 공허의 거인: 섬보다 큰 그림자가 먼 공허를 걸어 지나간다. 해치지 않는다
function giantMesh() {
  const g = watcherMesh(); g.scale.setScalar(17); g.userData.mats.forEach(m => m.fog = false); g.userData.maxO = 0.55; return g;
}
const HOSTILE = {
  shade:   { mesh: shadeMesh, hp: 2, speed: 1.7, dmg: 9, reach: 1.15, legs: true },
  swarm:   { mesh: () => { const g = shadeMesh(); g.scale.setScalar(0.5); return g; }, hp: 1, speed: 3.3, dmg: 4, reach: 0.9, legs: true },
  reacher: { mesh: reacherMesh, hp: 4, speed: 1.15, dmg: 16, reach: 1.9 },
  stalker: { mesh: stalkerMesh, hp: 3, speed: 3.6, dmg: 24, reach: 1.2, frozenWhenSeen: true },
};
const TIERS = [ // 땅이 넓어질수록 더 무서운 것들이 섬을 알아본다
  { need: 0, type: 'shade', w: 5 },
  { need: 3, type: 'reacher', w: 2, msg: 'As the land grew, something bigger noticed the island. \'Long Arms\' — slow, but it reaches far and hits hard (−16 health). Four hits with F, or use light.' },
  { need: 6, type: 'swarm', w: 2, msg: 'A swarm of small shadows is coming. They are fast, but one hit with F scatters each.' },
  { need: 10, type: 'stalker', w: 2, msg: '\'The Follower\' has come. It cannot move while you look at it. The moment you look away, it runs at you (−24 health). Don\'t turn your back; lure it into light or hit it three times with F.' },
];

export class Horror {
  constructor(G) { this.G = G; this.watchers = []; this.shades = []; this.wT = 6; this.sT = 10; this.beat = 0; this.hitCD = 0; }
  get on() { return !!this.G.flags.horror; }
  // 땅 크기: 흙 지반 수 + 합쳐진 섬 하나당 8
  get land() { const G = this.G; return G.build.count('soil') + Object.keys(G.flags.merged || {}).length * 8; }
  fade(o, to, dt, rate = 2) { to *= o.mesh.userData.maxO || 1; for (const m of o.mesh.userData.mats) m.opacity += (to - m.opacity) * Math.min(1, dt * rate); return o.mesh.userData.mats[0].opacity; }
  around(min, max, behind) {
    const G = this.G, P = G.player, a = behind ? P.camYaw + (Math.random() - 0.5) * 0.8 : Math.random() * Math.PI * 2, r = min + Math.random() * (max - min);
    const p = new THREE.Vector3(P.pos.x + Math.sin(a) * r, P.pos.y, P.pos.z + Math.cos(a) * r);
    const gy = G.world.groundY(p.x, p.z, P.pos.y + 6); if (gy !== null && gy !== undefined) p.y = gy; return p;
  }
  safe(p) { // 자기장 안, 또는 불빛 가까이
    const B = this.G.build;
    for (const f of B.ofType('field')) if (f.complete && f.data.charge > 0 && f.pos.distanceTo(p) < f.range) return 'field';
    for (const l of B.pieces) if (l.complete && (l.o.fire || l.type === 'lantern') && l.pos.distanceTo(p) < 5) return 'light';
    return null;
  }
  spawnWatcher(close) {
    const mesh = watcherMesh(), pos = close ? this.around(2.6, 3.4, true) : this.around(9, 17);
    mesh.position.copy(pos); this.G.scene.add(mesh);
    this.watchers.push({ mesh, pos, seen: 0, gone: false, life: 25 + Math.random() * 50, close });
    if (!this.G.flags.sawWatcher) { this.G.flags.sawWatcher = true; setTimeout(() => this.G.ui.toast('…Someone is watching. The Watcher does no harm. Look straight at it and it vanishes.', 'Horror Mode', 'red'), 2500); }
    this.G.audio.tone && this.G.audio.tone(140, 2.2, 'sawtooth', 0.012, 70);
  }
  spawnBig(kind) { // 하늘의 눈, 공허의 거인
    const G = this.G, P = G.player.pos, a = Math.random() * Math.PI * 2;
    const mesh = kind === 'eye' ? eyeMesh() : giantMesh();
    const pos = kind === 'eye' ? new THREE.Vector3(P.x + Math.sin(a) * 75, P.y + 48, P.z + Math.cos(a) * 75) : new THREE.Vector3(Math.sin(a) * 120, P.y - 34, Math.cos(a) * 120);
    mesh.position.copy(pos); G.scene.add(mesh);
    this.watchers.push({ mesh, pos, seen: 0, gone: false, life: kind === 'eye' ? 45 : 80, kind, a });
    if (!G.flags['saw_' + kind]) { G.flags['saw_' + kind] = true; setTimeout(() => G.ui.toast(kind === 'eye' ? 'A giant eye has opened in the night sky. It only looks down. It does no harm.' : 'A shadow bigger than the island walks through the far Void. It sees us, but it does not come closer.', 'Horror Mode', 'red'), 2000); }
    G.audio.tone && G.audio.tone(kind === 'eye' ? 60 : 38, 4, 'sawtooth', 0.05, kind === 'eye' ? 45 : 30);
  }
  spawnShade() {
    const G = this.G, L = this.land, pool = TIERS.filter(t => L >= t.need); let r = Math.random() * pool.reduce((s, t) => s + t.w, 0);
    const T = pool.find(t => (r -= t.w) < 0) || pool[0], S = HOSTILE[T.type], n = T.type === 'swarm' ? 4 : 1, base = this.around(15, 22);
    if (this.safe(base)) return;
    if (T.msg && !G.flags['saw_' + T.type]) { G.flags['saw_' + T.type] = true; G.ui.toast(T.msg, 'Horror Mode', 'red'); G.audio.tone && G.audio.tone(90, 1.5, 'sawtooth', 0.04, 50); }
    for (let i = 0; i < n; i++) {
      const mesh = S.mesh(), pos = base.clone().add(new THREE.Vector3((Math.random() - .5) * 3 * (n - 1), 0, (Math.random() - .5) * 3 * (n - 1)));
      mesh.position.copy(pos); G.scene.add(mesh);
      this.shades.push({ mesh, pos, S, type: T.type, hp: S.hp, gone: false, t: Math.random() * 9, burn: 0, kb: new THREE.Vector3() });
    }
    if (!this.G.flags.sawShade) { this.G.flags.sawShade = true; this.G.ui.toast('At night, shadows crawl in from the Void. Their touch hurts. Two hits with F destroy one, and they cannot enter light (campfire, torch, lantern) or a field barrier.', 'Horror Mode', 'red'); }
  }
  update(dt) {
    const G = this.G; if (!this.on || !G.started || G.cinematic) { if (this.watchers.length || this.shades.length) this.clear(); return; }
    const P = G.player, night = G.time.isNight, cam = G.camera, fwd = cam.getWorldDirection(new THREE.Vector3());
    const frozen = !!G.ui.modal || G.meeting.active, flying = G.flight && G.flight.ship;
    if (P.collapsed) { this.shades.forEach(o => G.scene.remove(o.mesh)); this.shades.length = 0; this.sT = Math.max(this.sT || 0, 25); } // you wake up safe: the shadows scatter
    if (night) G.scene.fog.density += 0.01; // 밤이 더 짙다
    // ---- 지켜보는 자 ----
    this.wT -= dt;
    if (this.wT < 0 && !frozen) {
      this.wT = night ? 6 + Math.random() * 10 : 40 + Math.random() * 60;
      if (this.watchers.filter(w => !w.kind).length < (night ? 3 : 1)) this.spawnWatcher(night && Math.random() < 0.18);
      const L = this.land;
      if (night && L >= 14 && !this.watchers.some(w => w.kind === 'eye') && Math.random() < 0.25) this.spawnBig('eye');
      if (night && L >= 20 && !this.watchers.some(w => w.kind === 'giant') && Math.random() < 0.2) this.spawnBig('giant');
    }
    for (const w of this.watchers) {
      if (w.kind) { // 큰 것들: 눈은 나를 따라 돌고, 거인은 섬 둘레를 걷는다
        w.life -= dt; if (w.life < 0 || !night) w.gone = true;
        if (w.kind === 'giant') { w.a += dt * 0.012; w.pos.set(Math.sin(w.a) * 120, w.pos.y, Math.cos(w.a) * 120); w.mesh.position.copy(w.pos); w.mesh.position.y += Math.abs(Math.sin(G.time.elapsed * 0.5)) * 1.5; w.mesh.rotation.y = Math.atan2(P.pos.x - w.pos.x, P.pos.z - w.pos.z);
          w.step = (w.step || 0) - dt; if (w.step < 0) { w.step = 6.3; G.audio.tone && G.audio.tone(34, 1.2, 'sine', 0.16, 26); } }
        else w.mesh.lookAt(P.pos.x, P.pos.y + 1.5, P.pos.z);
        const o2 = this.fade(w, w.gone ? 0 : 1, dt, w.gone ? 1.5 : 0.4);
        if (w.gone && o2 < 0.02) { G.scene.remove(w.mesh); w.dead = true; }
        continue;
      }
      const to = new THREE.Vector3().subVectors(w.pos, cam.position), d = to.length(), dp = P.pos.distanceTo(w.pos);
      w.mesh.rotation.y = Math.atan2(P.pos.x - w.pos.x, P.pos.z - w.pos.z); // 늘 나를 본다
      w.mesh.position.y = w.pos.y + Math.sin(G.time.elapsed * 0.6 + w.life) * 0.03;
      const looking = to.normalize().dot(fwd) > (w.close ? 0.8 : 0.975);
      if (looking) w.seen += dt;
      w.life -= dt;
      if (w.seen > (w.close ? 0.35 : 1.6) || (!w.close && dp < 4.5) || w.life < 0 || this.safe(w.pos) === 'light') w.gone = true;
      const o = this.fade(w, w.gone ? 0 : (night ? 0.96 : 0.7), dt, w.gone ? 4 : 0.7);
      if (w.gone && o < 0.03) { G.scene.remove(w.mesh); w.dead = true; if (w.close) G.audio.tone && G.audio.tone(900, 0.25, 'sine', 0.03, 200); }
    }
    this.watchers = this.watchers.filter(w => !w.dead);
    // ---- 그림자 ----
    this.sT -= dt; this.hitCD -= dt;
    if (night && G.time.day >= 3 && !frozen && !flying && this.sT < 0) { // 처음 이틀 밤은 지켜보는 자만 온다
      this.sT = 9 + Math.random() * 9;
      if (this.shades.length < Math.min(6 + Math.floor(this.land / 5), 1 + Math.floor(G.time.day / 4) + Math.floor(this.land / 3), 12)) this.spawnShade();
    }
    let nearest = 99, target = null;
    for (const s of this.shades) {
      s.t += dt;
      const to = new THREE.Vector3(P.pos.x - s.pos.x, 0, P.pos.z - s.pos.z), d = to.length(); to.normalize();
      if (!night) s.gone = true; // 새벽빛에 녹는다
      if (!s.gone && !frozen) {
        const sf = this.safe(s.pos);
        if (sf === 'light') { s.burn += dt; if (s.burn > 1.2) { s.gone = true; G.fx.sparks(s.pos.clone().setY(s.pos.y + 0.8), 30); } }
        const seen = s.S.frozenWhenSeen && d < 45 && new THREE.Vector3().subVectors(s.pos, cam.position).setY(0).normalize().dot(new THREE.Vector3(fwd.x, 0, fwd.z).normalize()) > 0.55;
        const next = s.pos.clone().addScaledVector(to, (sf ? -1.5 : seen ? 0 : s.S.speed) * dt).add(s.kb.clone().multiplyScalar(dt));
        s.kb.multiplyScalar(Math.max(0, 1 - dt * 4));
        if (!this.safe(next) || sf) s.pos.copy(next); // 방벽·불빛 앞에서 멈춘다
        const gy = G.world.groundY(s.pos.x, s.pos.z, s.pos.y + 4); s.pos.y += ((gy ?? P.pos.y) - s.pos.y) * Math.min(1, dt * 4);
        if (d < s.S.reach && this.hitCD < 0 && !flying && Math.abs(P.pos.y - s.pos.y) < 2) {
          this.hitCD = 1.4; P.health = Math.max(0, P.health - s.S.dmg); s.kb.copy(to).multiplyScalar(-6);
          G.audio.ui('deny'); G.audio.tone && G.audio.tone(70, 0.4, 'sawtooth', 0.08, 40); G.ui.flash && G.ui.flash();
          if (performance.now() - (this.biteMsg || -1e9) > 12000) { this.biteMsg = performance.now(); G.ui.toast({ shade: 'A shadow bit you!', swarm: 'A small shadow bit you!', reacher: 'Long Arms struck you!', stalker: 'The Follower caught you!' }[s.type] + ' Hit it with F or run toward a light.', `Health −${s.S.dmg}`, 'red'); }
        }
        if (d < nearest) { nearest = d; target = s; }
      }
      s.mesh.position.copy(s.pos); s.mesh.position.y += 0.05 + Math.sin(s.t * 3) * 0.05;
      s.mesh.rotation.y = Math.atan2(to.x, to.z);
      if (s.S.legs) s.mesh.userData.legs.forEach((l, i) => l.rotation.y = Math.sin(s.t * 9 + i * 1.7) * 0.5);
      const o = this.fade(s, s.gone ? 0 : 0.97, dt, s.gone ? 3 : 1.2);
      if (s.gone && o < 0.03) { G.scene.remove(s.mesh); s.dead = true; }
    }
    this.shades = this.shades.filter(s => !s.dead);
    // 공격: F
    if (!frozen && !flying && !G.build.active && G.input.pressed('KeyF')) {
      G.audio.ui('place');
      if (target && nearest < 2.7 + (target.S.reach - 1.15)) {
        const dir = new THREE.Vector3(target.pos.x - P.pos.x, 0, target.pos.z - P.pos.z).normalize();
        target.hp--; target.kb.copy(dir).multiplyScalar(7); G.fx.sparks(target.pos.clone().setY(target.pos.y + 0.8), 18);
        if (target.hp <= 0) { target.gone = true; const n = target.type === 'swarm' ? 0 : target.type === 'shade' ? 1 : 3; if (n) { G.inv.add('crystal', n); G.ui.toast(`It scattered and left ${n} crystal shard(s) behind.`, 'Defeated'); } }
      }
    }
    // 가까이 오면 심장 소리
    if (nearest < 8) { this.beat -= dt; if (this.beat < 0) { this.beat = 0.35 + nearest * 0.09; G.audio.tone && G.audio.tone(52, 0.14, 'sine', 0.14, 40); } }
  }
  clear() { [...this.watchers, ...this.shades].forEach(o => this.G.scene.remove(o.mesh)); this.watchers = []; this.shades = []; }
}
