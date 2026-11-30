// ERA TYCOON — collision world, blocky builder character, controller, camera
import { THREE, rb, mat, sph, cyl, box, TEX } from './gfx.js';
import { clamp, damp, angDiff, lerp } from './util.js';

// ---------- collision world (axis-aligned boxes in a spatial hash) ----------
export const phys = {
  cell: 8, map: new Map(), terrain: () => 0, providers: [], fy: 0,
  key(i, j) { return (i + 1000) * 4000 + (j + 1000); },
  add(b) { b.cells = []; for (let i = Math.floor(b.minx / this.cell); i <= Math.floor(b.maxx / this.cell); i++) for (let j = Math.floor(b.minz / this.cell); j <= Math.floor(b.maxz / this.cell); j++) { const k = this.key(i, j); let a = this.map.get(k); if (!a) this.map.set(k, a = []); a.push(b); b.cells.push(k); } return b; },
  remove(b) { if (!b || !b.cells) return; for (const k of b.cells) { const a = this.map.get(k); if (a) { const i = a.indexOf(b); if (i >= 0) a.splice(i, 1); } } b.cells = null; },
  query(x, z, r) { const out = new Set(); for (let i = Math.floor((x - r) / this.cell); i <= Math.floor((x + r) / this.cell); i++) for (let j = Math.floor((z - r) / this.cell); j <= Math.floor((z + r) / this.cell); j++) { const a = this.map.get(this.key(i, j)); if (a) for (const b of a) out.add(b); } for (const p of this.providers) p.collect(x, z, r, out); return out; },
  // box from centre/size, optional rotation by 90° multiples handled by caller
  boxAt(x, y, z, w, h, d, extra) { return this.add(Object.assign({ minx: x - w / 2, maxx: x + w / 2, minz: z - d / 2, maxz: z + d / 2, bottom: y, top: y + h }, extra)); },
  ground(x, z, y, r = 0.3) {
    let g = this.terrain(x, z), hit = null;
    for (const b of this.query(x, z, r + 0.1)) { if (x + r * 0.6 < b.minx || x - r * 0.6 > b.maxx || z + r * 0.6 < b.minz || z - r * 0.6 > b.maxz) continue; if (b.top <= y + 0.6 && b.top > g) { g = b.top; hit = b; } }
    return { y: g, box: hit };
  },
};

// ---------- character ----------
function faceTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#f2c25a'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#111'; g.beginPath(); g.ellipse(46, 56, 6, 12, 0, 0, 7); g.ellipse(82, 56, 6, 12, 0, 0, 7); g.fill();
  
  g.strokeStyle = '#111'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(64, 78, 18, 0.25, Math.PI - 0.25); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function makeBuilder(o = {}) {
  // classic R6-style blocky avatar: yellow skin, shirt + pants, smiley face
  const skin = mat(0xf2c25a, { r: 0.45 }), shirt = mat(o.shirt ?? 0xe0663a, { r: 0.55 }).clone(), over = mat(o.overalls ?? 0x2f4a6a, { r: 0.6 }).clone(), boot = over;
  const root = new THREE.Group(), hips = new THREE.Group(); hips.position.y = 0.95; root.add(hips);
  const torso = new THREE.Group(); hips.add(torso);
  rb(torso, 0.8, 0.86, 0.4, shirt, 0, 0.43, 0, 0.03);
  rb(torso, 0.8, 0.12, 0.48, over, 0, 0.02, 0, 0.03);
  const neck = new THREE.Group(); neck.position.y = 0.86; torso.add(neck);
  const headMats = [skin, skin, skin, skin, new THREE.MeshStandardMaterial({ map: faceTex(), roughness: 0.6 }), skin];
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.6, 0.6, 1, 1, 1), headMats); head.position.y = 0.32; head.castShadow = true; neck.add(head);
  const hatM = mat(o.hat ?? 0xf2c230, { r: 0.35, m: o.goldHat ? 1 : 0.1 });
  const hat = new THREE.Group(); hat.position.y = 0.6; neck.add(hat); hat.visible = false;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), hatM); dome.castShadow = true; hat.add(dome);
  cyl(hat, 0.44, 0.44, 0.05, hatM, 0, 0.02, 0.04, 20); rb(hat, 0.08, 0.1, 0.62, hatM, 0, 0.34, 0, 0.03);
  // R6: each arm and leg is one solid block
  const mkArm = s => { const sh = new THREE.Group(); sh.position.set(s * 0.54, 0.74, 0); torso.add(sh); rb(sh, 0.28, 0.86, 0.3, shirt, 0, -0.36, 0, 0.03); const el = new THREE.Group(); el.position.y = -0.38; sh.add(el); return { sh, el }; };
  const mkLeg = s => { const hp = new THREE.Group(); hp.position.set(s * 0.2, 0.02, 0); hips.add(hp); rb(hp, 0.38, 0.95, 0.4, over, 0, -0.47, 0, 0.03); const kn = new THREE.Group(); kn.position.y = -0.44; hp.add(kn); return { hp, kn }; };
  const rig = { root, hips, torso, neck, hat, armL: mkArm(1), armR: mkArm(-1), legL: mkLeg(1), legR: mkLeg(-1), phase: 0, idleT: 0 };
  // cosmetics (rebirth)
  rig.shades = new THREE.Group(); neck.add(rig.shades); rig.shades.visible = false;
  rb(rig.shades, 0.24, 0.12, 0.04, mat(0x111111, { r: 0.1, m: 0.6 }), -0.13, 0.36, 0.31, 0.03); rb(rig.shades, 0.24, 0.12, 0.04, mat(0x111111, { r: 0.1, m: 0.6 }), 0.13, 0.36, 0.31, 0.03);
  rig.crown = new THREE.Group(); rig.crown.position.y = 1.05; neck.add(rig.crown); rig.crown.visible = false;
  cyl(rig.crown, 0.26, 0.26, 0.16, mat(0xffd34a, { r: 0.2, m: 1, e: 0x553300, ei: 0.4 }), 0, 0, 0, 16, true);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const sp = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 6), mat(0xffd34a, { r: 0.2, m: 1 })); sp.position.set(Math.cos(a) * 0.24, 0.14, Math.sin(a) * 0.24); rig.crown.add(sp); }
  rig.aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: 0xffd34a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5 })); rig.aura.scale.set(3.4, 3.4, 1); rig.aura.position.y = 1.2; root.add(rig.aura); rig.aura.visible = false;
  rig.hatM = hatM; rig.shirtM = shirt; rig.overM = over; rig.head = head;
  rig.hairG = new THREE.Group(); rig.hairG.position.y = 0.32; neck.add(rig.hairG); if (o.hair) setHair(rig, o.hair, o.hairC);
  return rig;
}
// simple blocky accessories: 1 short hair · 2 baseball cap · 3 long hair · 4 headband
export function setHair(rig, type, color = 0x5a3a22) {
  const g = rig.hairG; if (!g) return; g.clear(); rig.hairType = type; if (!type) return; const m = mat(color, { r: 0.7 });
  if (type === 1) { rb(g, 0.66, 0.16, 0.64, m, 0, 0.32, -0.01, 0.03); rb(g, 0.66, 0.36, 0.12, m, 0, 0.16, -0.27, 0.03); rb(g, 0.1, 0.24, 0.5, m, -0.3, 0.2, -0.04, 0.02); rb(g, 0.1, 0.24, 0.5, m, 0.3, 0.2, -0.04, 0.02); }
  else if (type === 2) { rb(g, 0.66, 0.2, 0.64, m, 0, 0.33, 0, 0.06); rb(g, 0.58, 0.05, 0.3, m, 0, 0.25, 0.42, 0.02); }
  else if (type === 3) { rb(g, 0.68, 0.18, 0.66, m, 0, 0.32, -0.01, 0.04); rb(g, 0.68, 0.7, 0.14, m, 0, 0.0, -0.29, 0.04); rb(g, 0.12, 0.5, 0.5, m, -0.32, 0.08, -0.05, 0.03); rb(g, 0.12, 0.5, 0.5, m, 0.32, 0.08, -0.05, 0.03); }
  else if (type === 4) { rb(g, 0.66, 0.1, 0.64, m, 0, 0.16, 0, 0.02); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
}
export const HAIRS = [[1, 0x5a3a22], [2, 0x222222], [3, 0xd8a040], [1, 0x1a1a1a], [4, 0xd83a3a], [2, 0x2a5ad8], [3, 0x6a3a2a], [1, 0xf2e0b0]];
export const OUTFITS = [[0xe0663a, 0x2f4a6a], [0xd83a3a, 0x2a3a5a], [0x3aa85a, 0x6a4a2a], [0x9a5ad8, 0x2a2a34], [0xffc040, 0x3a62a8], [0x2a2a30, 0xff2a9a], [0xf2f2f2, 0x40c8ff], [0xff8ab8, 0xffffff]];
export function setOutfit(rig, i) { const o = OUTFITS[Math.max(0, Math.min(OUTFITS.length - 1, i | 0))]; rig.shirtM.color.setHex(o[0]); rig.overM.color.setHex(o[1]); rig.outfit = i; const h = i === 0 ? [0] : HAIRS[(i | 0) % HAIRS.length]; setHair(rig, h[0], h[1]); }
export function setCosmetics(rig, rebirths) {
  rig.hatM.color.set(rebirths >= 1 ? 0xffd34a : 0xf2c230); rig.hatM.metalness = rebirths >= 1 ? 1 : 0.1; rig.hatM.roughness = rebirths >= 1 ? 0.2 : 0.35;
  rig.shades.visible = rebirths >= 2; rig.crown.visible = rebirths >= 3; rig.hat.visible = rebirths >= 1 && rebirths < 3; rig.aura.visible = rebirths >= 5;
}
export function animate(rig, st, dt) {
  const sp = st.speed || 0, run = clamp((sp - 6) / 4, 0, 1), mv = clamp(sp / 1.5, 0, 1);
  rig.phase += dt * (sp > 0.1 ? 3 + sp * 1.2 : 0); rig.idleT += dt;
  const s = Math.sin(rig.phase), c = Math.cos(rig.phase), k = 1 - Math.exp(-16 * dt), amp = lerp(0.6, 1.0, run) * mv;
  const set = (o, x, y = 0, z = 0) => { o.rotation.x += (x - o.rotation.x) * k; o.rotation.y += (y - o.rotation.y) * k; o.rotation.z += (z - o.rotation.z) * k; };
  // classic classic R6: stiff limbs swinging from the shoulders and hips, no knees or elbows, no bobbing
  const r6 = mv * 0.95; let hy = 0.95;
  set(rig.torso, 0, 0, 0);
  set(rig.legL.hp, s * r6, 0, 0); set(rig.legR.hp, -s * r6, 0, 0); set(rig.legL.kn, 0); set(rig.legR.kn, 0);
  const holdArm = rig.heldId && rig.heldId !== 'g-jet' && st.grounded && !(st.swing > 0);
  set(rig.armL.sh, -s * r6, 0, 0); if (!holdArm) set(rig.armR.sh, s * r6, 0, 0); set(rig.armL.el, 0); set(rig.armR.el, 0);
  set(rig.neck, 0, 0, 0);
  if (!st.grounded) { if (st.glide) { set(rig.armL.sh, 0, 0, 1.4); set(rig.armR.sh, -3.0, 0, -0.2); set(rig.legL.hp, 0.2); set(rig.legR.hp, 0.2); } else { set(rig.legL.hp, 0); set(rig.legR.hp, 0); set(rig.armL.sh, -3.1, 0, 0); set(rig.armR.sh, -3.1, 0, 0); } } // R6 jump: both arms straight up
  if (st.swing > 0) {
    const k2 = 1 - st.swing, up = Math.min(1, k2 / 0.3), dn = Math.min(1, Math.max(0, (k2 - 0.3) / 0.35)), ty = st.swingType | 0, alt = st.swingAlt ? -1 : 1, E2 = x => 1 - (1 - x) * (1 - x);
    if (ty === 3) { // spear thrust
      rig.armR.sh.rotation.set(-1.45, 0, -0.15); rig.armR.el.rotation.x = k2 < 0.3 ? lerp(-0.3, -1.7, up) : lerp(-1.7, 0.15, E2(dn)); rig.torso.rotation.y = k2 < 0.3 ? 0.35 * up : 0.35 - 0.6 * dn; rig.armL.sh.rotation.set(-1.2, 0, 0.3);
    } else if (ty === 1 || ty === 2) { // wide horizontal (axe) / alternating diagonal (sword)
      const diag = ty === 2 ? 0.9 : 0.15; rig.armR.sh.rotation.set(k2 < 0.3 ? lerp(-1.57, -2.6 - diag * 0.3, up) : lerp(-2.6 - diag * 0.3, -1.0 + diag * 0.4, E2(dn)), 0, -0.25 * alt); rig.armR.el.rotation.x = 0;
      rig.torso.rotation.y = alt * (k2 < 0.3 ? lerp(0, 0.9, up) : lerp(0.9, -0.9, E2(dn)));
    } else { // overhead (club, hammer: both hands)
      const a = k2 < 0.3 ? lerp(-1.57, -2.9, up) : lerp(-2.9, -0.6, E2(dn)); rig.armR.sh.rotation.set(a, 0, -0.1); rig.armR.el.rotation.x = 0; rig.torso.rotation.y = k2 < 0.3 ? 0.3 * up : 0.3 - 0.7 * dn;
      if (ty === 4) { rig.armL.sh.rotation.set(a, 0, 0.35); rig.torso.rotation.x = k2 < 0.3 ? -0.25 * up : -0.25 + 0.7 * dn; }
    }
  } else { rig.torso.rotation.y *= 0.8; if (rig.heldId && rig.heldId !== 'g-jet' && st.grounded) { set(rig.armR.sh, -1.57, 0, 0); set(rig.armR.el, 0); } } // classic tool hold: right arm straight out
  if (st.hurt > 0) { rig.torso.rotation.x = -0.35 * st.hurt; }
  if (st.flip > 0) { rig.hips.rotation.x = (1 - st.flip) * Math.PI * 2; } else rig.hips.rotation.x *= 0.8;
  if (st.dash > 0) set(rig.torso, 0.6, 0, 0);
  if (st.cheer > 0) { set(rig.armL.sh, -2.9, 0, 0.4); set(rig.armR.sh, -2.9, 0, -0.4); hy += Math.abs(Math.sin(st.cheer * 12)) * 0.12; }
  // classic /e emotes (stop as soon as you move)
  if (st.emote) { if ((st.speed || 0) > 0.8 || !st.grounded) st.emote = null; else {
    const E2 = st.emote, tt = (E2.t += dt); if (E2.name !== 'dance' && tt > 3.2) st.emote = null;
    if (E2.name === 'wave') { set(rig.armR.sh, -2.7, 0, -0.35 + Math.sin(tt * 9) * 0.45); }
    else if (E2.name === 'point') { set(rig.armR.sh, -1.6, 0, 0); }
    else if (E2.name === 'cheer') { set(rig.armL.sh, -3.0, 0, 0.3); set(rig.armR.sh, -3.0, 0, -0.3); hy += Math.abs(Math.sin(tt * 7)) * 0.25; }
    else if (E2.name === 'laugh') { rig.torso.rotation.x = -0.25 + Math.sin(tt * 18) * 0.08; set(rig.armL.sh, -0.4, 0, 0.3); set(rig.armR.sh, -0.4, 0, -0.3); }
    else if (E2.name === 'dance') { const b = Math.sin(tt * 6); set(rig.armL.sh, b > 0 ? -2.9 : -0.3, 0, 0.5); set(rig.armR.sh, b > 0 ? -0.3 : -2.9, 0, -0.5); set(rig.legL.hp, 0, 0, Math.max(0, b) * 0.5); set(rig.legR.hp, 0, 0, -Math.max(0, -b) * 0.5); rig.torso.rotation.y = Math.sin(tt * 3) * 0.4; hy += Math.abs(Math.sin(tt * 6)) * 0.12; }
  } }
  rig.hips.position.y += (hy - rig.hips.position.y) * k;
  if (st.squash > 0) { rig.root.scale.set(1 + st.squash * 0.1, 1 - st.squash * 0.15, 1 + st.squash * 0.1); st.squash = Math.max(0, st.squash - dt * 5); } else rig.root.scale.set(1, 1, 1);
}

// ---------- controller ----------
export class Player {
  constructor(scene) {
    this.rig = makeBuilder(); scene.add(this.rig.root);
    this.pos = new THREE.Vector3(0, 0.5, 18); this.vel = new THREE.Vector3(); this.vy = 0; this.yaw = Math.PI; this.grounded = true; this.jumps = 0;
    this.st = { speed: 0, grounded: true, swing: 0, hurt: 0 }; this.stat = { spd: 1, jump: 9.5 }; this.mod = { spd: 1, grav: 1, jump: 1, jet: false, glide: false }; this.pull = null; this.fuel = 1; this.jetting = false; this.lowGrav = false; this.onStep = null; this.onJump = null; this.onLand = null; this.respawn = () => this.pos.set(0, 1, 18); this.frozen = false;
  }
  update(dt, inp, camYaw) {
    const st = this.st; phys.fy = this.pos.y;
    let mx = 0, mz = 0; if (!this.frozen) { if (inp.jx || inp.jy) { mx = inp.jx; mz = inp.jy; } else { if (inp.f) mz++; if (inp.b) mz--; if (inp.l) mx--; if (inp.r) mx++; } }
    const len = Math.hypot(mx, mz);
    let maxS = 7.2 * this.stat.spd * this.mod.spd;
    let tx = 0, tz = 0; if (len) { const kk = Math.max(1, len); mx /= kk; mz /= kk; const s = Math.sin(camYaw), c = Math.cos(camYaw); tx = (mx * c - mz * s) * maxS; tz = (-mx * s - mz * c) * maxS; }
    const ak = Math.max(1, this.stat.spd * 0.7), acc = (this.grounded ? (len ? 60 : 50) : (len ? 22 : 4)) * ak;  // snappy, blocky (scales with your speed)
    this.vel.x = damp(this.vel.x, tx, acc, dt); this.vel.z = damp(this.vel.z, tz, acc, dt);
    if (this.pull) { const dx = this.pull.x - this.pos.x, dy = this.pull.y - (this.pos.y + 1), dz = this.pull.z - this.pos.z, L = Math.hypot(dx, dy, dz) || 1, sp2 = Math.min(75, 12 + L * 3); this.vel.x = dx / L * sp2; this.vel.z = dz / L * sp2; this.vy = dy / L * sp2; this.grounded = false; }
    if (this.knock) { this.vel.x += this.knock.x; this.vel.z += this.knock.z; this.knock = null; }
    const sp = Math.hypot(this.vel.x, this.vel.z);
    if (inp.lockYaw != null) this.yaw = inp.lockYaw;
    else if (st.swing > 0 && this.faceYaw !== undefined) this.yaw += angDiff(this.yaw, this.faceYaw) * (1 - Math.exp(-25 * dt));
    else if (sp > 0.4 && len) { const want = Math.atan2(tx, tz); this.yaw += angDiff(this.yaw, want) * (1 - Math.exp(-22 * dt)); }
    // conveyor carry
    let cx = 0; if (this.grounded && this.standBox && this.standBox.belt) cx = this.standBox.belt.vx();
    // move in small sub-steps so very fast speeds (up to 8×) never tunnel through walls
    const mvx = (this.vel.x + cx) * dt, mvz = this.vel.z * dt, nsub = Math.max(1, Math.ceil(Math.hypot(mvx, mvz) / 0.3));
    let nx = this.pos.x, nz = this.pos.z;
    for (let ss = 0; ss < nsub; ss++) {
      nx += mvx / nsub; nz += mvz / nsub;
      for (let it = 0; it < 3; it++) for (const b of phys.query(nx, nz, 1.2)) {
        if (b.top <= this.pos.y + 0.55 || b.bottom >= this.pos.y + 1.8 || b.ghost) continue;
        const R = 0.38; if (nx + R <= b.minx || nx - R >= b.maxx || nz + R <= b.minz || nz - R >= b.maxz) continue;
        const pl = nx + R - b.minx, pr = b.maxx - (nx - R), pd = nz + R - b.minz, pu = b.maxz - (nz - R), m = Math.min(pl, pr, pd, pu);
        if (m === pl) nx -= pl; else if (m === pr) nx += pr; else if (m === pd) nz -= pd; else nz += pu;
      }
    }
    this.pos.x = nx; this.pos.z = nz;
    // vertical: jump + double jump (stronger with every tower floor), low gravity high up in the cosmos
    const G = (this.lowGrav ? 11 : 26) * this.mod.grav, jv = this.stat.jump * (this.lowGrav ? 1.1 : 1) * this.mod.jump;
    if (inp.jumpHeld && this.grounded && this.vy <= 0.01 && !this.mod.jet && !this.mod.glide) inp.jump = true; // classic: hold Space to keep jumping
    if (inp.jump) {
      inp.jump = false;
      if (this.grounded) { this.vy = jv; this.grounded = false; this.jumps = 1; this.onJump && this.onJump(1); }
      else if (this.jumps < 2 && this.mod.grav < 1) { this.vy = jv * 0.92; this.jumps = 2; st.flip = 1; this.onJump && this.onJump(2); }  // double jump only with the Gravity Coil
    }
    this.jetting = !!(this.mod.jet && inp.jumpHeld && !this.grounded && this.fuel > 0 && !this.pull);
    if (this.jetting) this.vy = Math.min(this.vy + 46 * dt, 8.5);
    this.gliding = !!(this.mod.glide && inp.jumpHeld && !this.grounded && this.vy < 0 && !this.pull); if (this.gliding) { this.vy = Math.max(this.vy, -2.2); this.vel.x *= 1 + dt * 0.6; this.vel.z *= 1 + dt * 0.6; }
    if (!this.pull) this.vy -= G * dt; this.pos.y += this.vy * dt;
    // head bump
    if (this.vy > 0) for (const b of phys.query(this.pos.x, this.pos.z, 0.5)) { if (b.ghost || this.pos.x + 0.3 < b.minx || this.pos.x - 0.3 > b.maxx || this.pos.z + 0.3 < b.minz || this.pos.z - 0.3 > b.maxz) continue; if (b.bottom > this.pos.y + 1.2 && b.bottom < this.pos.y + 1.95) { this.pos.y = b.bottom - 1.95; this.vy = 0; if (this.pull) this.pull = null; } }
    phys.fy = this.pos.y;
    const g = phys.ground(this.pos.x, this.pos.z, this.pos.y - this.vy * dt);
    if (this.pos.y <= g.y && !(this.pull && this.vy > 0)) {
      if (!this.grounded && this.vy < -9) { st.squash = 1; this.onLand && this.onLand(); }
      this.pos.y = g.y; this.vy = 0; this.grounded = true; this.jumps = 0; this.standBox = g.box;
    } else if (this.grounded && this.pos.y - g.y < 0.6 && this.vy <= 0) { this.pos.y = g.y; this.vy = 0; this.standBox = g.box; }
    else { this.grounded = false; this.standBox = null; }
    if (this.pos.y < -60) { this.respawn(); this.vy = 0; }
    if (st.flip > 0) st.flip = Math.max(0, st.flip - dt * 2.4);
    if (st.swing > 0) st.swing = Math.max(0, st.swing - dt / 0.38); if (st.hurt > 0) st.hurt = Math.max(0, st.hurt - dt * 4);
    st.speed = this.grounded ? sp : sp * 0.4; st.grounded = this.grounded; st.glide = this.gliding;
    const prev = Math.floor(this.rig.phase / Math.PI);
    animate(this.rig, st, dt);
    if (this.grounded && sp > 1 && Math.floor(this.rig.phase / Math.PI) !== prev) this.onStep && this.onStep(this.standBox);
    this.rig.root.position.copy(this.pos); this.rig.root.rotation.y = this.yaw;
  }
}

// ---------- camera ----------
export class CameraRig {
  constructor(cam) { this.cam = cam; this.yaw = Math.PI; this.pitch = 0.38; this.dist = 11; this.cur = 11; this.target = new THREE.Vector3(); this.ray = new THREE.Ray(); this.bb = new THREE.Box3(); }
  update(dt, focus, side = 0) {
    const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);  // camera right vector
    this.target.lerp(new THREE.Vector3(focus.x + rx * side, focus.y + (this.dist < 1 ? 1.62 : 1.8), focus.z + rz * side), 1 - Math.exp(-28 * dt));
    this.dist = clamp(this.dist, 0.5, 40);
    if (this.dist < 1) { const cp = Math.cos(this.pitch), d = new THREE.Vector3(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp); this.cur = 0.5; this.cam.position.copy(this.target); this.cam.lookAt(this.target.x - d.x, this.target.y - d.y, this.target.z - d.z); return; }
    const cp = Math.cos(this.pitch), dir = new THREE.Vector3(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp);
    let allowed = this.dist; this.ray.origin.copy(this.target); this.ray.direction.copy(dir); const hit = new THREE.Vector3();
    const mid = this.target.clone().addScaledVector(dir, this.dist * 0.5);
    for (const b of phys.query(mid.x, mid.z, Math.min(this.dist * 0.6 + 2, 22))) {
      if (b.noCam) continue; this.bb.min.set(b.minx, b.bottom, b.minz); this.bb.max.set(b.maxx, b.top, b.maxz);
      if (this.bb.containsPoint(this.target)) continue;
      if (this.ray.intersectBox(this.bb, hit)) { const d = hit.distanceTo(this.target) - 0.3; if (d < allowed) allowed = Math.max(1.2, d); }
    }
    for (let i = 1; i <= 16; i++) { const d = allowed * i / 16, x = this.target.x + dir.x * d, y = this.target.y + dir.y * d, z = this.target.z + dir.z * d; if (phys.terrain(x, z) + 0.4 > y) { allowed = Math.max(1.2, d - allowed / 16); break; } }
    this.cur = allowed < this.cur ? damp(this.cur, allowed, 22, dt) : damp(this.cur, allowed, 3.5, dt);
    this.cam.position.copy(this.target).addScaledVector(dir, this.cur);
    this.cam.lookAt(this.target);
  }
}
