// ERA TYCOON — weapons, health, training dummies and the local side of fighting
import { THREE, mat, MT, box, cyl, sph, cone, rb, labelSprite, drawLabel, TEX } from './gfx.js';
import { stats } from './build.js';
import { phys } from './player.js';
import { E } from './ctx.js';

// ---------- health bars & name tags (sprites) ----------
export function makeTag(name, color = '#ffd34a') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false })); s.scale.set(2.4, 0.6, 1); s.renderOrder = 15; s.userData = { c, t, name, color, hp: -1, mh: -1 };
  return s;
}
export function drawTag(s, hp, mh, extra = '') {
  const u = s.userData; const k = `${hp}|${mh}|${extra}|${u.name}`; if (u.k === k) return; u.k = k;
  const g = u.c.getContext('2d'); g.clearRect(0, 0, 256, 64);
  // classic overhead: plain white name with a soft shadow; the health bar only shows once they're hurt
  g.font = '700 22px "Montserrat", "Nunito", sans-serif'; g.textAlign = 'center'; g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 4; g.shadowOffsetY = 1; const txt = u.name;
  g.fillStyle = '#ffffff'; g.fillText(txt, 128, 24, 248); g.shadowColor = 'transparent';
  const f = Math.max(0, Math.min(1, hp / mh)); if (f < 0.999) { g.fillStyle = '#6b0000'; g.fillRect(48, 36, 160, 10); g.fillStyle = '#3cdc3c'; g.fillRect(48, 36, 160 * f, 10); }
  u.t.needsUpdate = true;
}

// classic bubble chat: a white speech bubble over the speaker's head for a few seconds
const bubbles = new Set();
export function sayBubble(rig, text) {
  let b = rig.chatB; if (!b) { const c = document.createElement('canvas'); c.width = 512; c.height = 160; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false })); s.scale.set(3.6, 1.125, 1); s.renderOrder = 16; s.position.y = 4.3; rig.root.add(s); b = rig.chatB = { s, c, t, life: 0 }; }
  const g = b.c.getContext('2d'); g.clearRect(0, 0, 512, 160); g.font = '700 30px "Montserrat", "Nunito", sans-serif';
  const words = String(text).slice(0, 100).split(' '), lines = ['']; for (const w of words) { const L = lines[lines.length - 1]; if (g.measureText(L + ' ' + w).width > 440 && L) lines.push(w); else lines[lines.length - 1] = L ? L + ' ' + w : w; } lines.length = Math.min(lines.length, 3);
  const w = Math.min(480, Math.max(...lines.map(l => g.measureText(l).width)) + 40), h = lines.length * 36 + 22, x = 256 - w / 2, y = 132 - h;
  g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(x, y, w, h, 18); g.fill(); g.beginPath(); g.moveTo(244, y + h); g.lineTo(256, y + h + 18); g.lineTo(268, y + h); g.fill();
  g.fillStyle = '#1b1d22'; g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach((l, i) => g.fillText(l, 256, y + 29 + i * 36));
  b.t.needsUpdate = true; b.s.visible = true; b.life = 7; bubbles.add(b);
}
export function updateBubbles(dt) { for (const b of bubbles) { b.life -= dt; b.s.material.opacity = Math.min(1, b.life / 0.6); if (b.life <= 0) { b.s.visible = false; bubbles.delete(b); } } }
// /e emotes typed in chat
export const EMOTES = ['dance', 'wave', 'point', 'cheer', 'laugh'];
export function emoteOf(text) { const m = /^\/e\s+(\w+)/i.exec(String(text).trim()); return m && EMOTES.includes(m[1].toLowerCase()) ? m[1].toLowerCase() : null; }

export function makeBubble() { const m = new THREE.Mesh(new THREE.SphereGeometry(1.35, 24, 16), new THREE.MeshBasicMaterial({ color: 0x7ad8ff, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.y = 1.1; m.visible = false; m.renderOrder = 6; return m; }
// ---------- training dummies (outside the tower, for practice) ----------
export class Dummies {
  constructor(scene) {
    this.list = []; this.group = new THREE.Group(); scene.add(this.group); const scene0 = scene; scene = this.group;
    const post = MT.woodDark, sack = mat(0xd8b878, { r: 1 }), tgt = mat(0xd84a3a, { r: 0.7 });
    [].forEach(([x, z], i) => { // this game has no training dummies
      const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
      cyl(g, 0.12, 0.14, 2.6, post, 0, 1.3, 0, 8); const body = new THREE.Group(); body.position.y = 1.0; g.add(body);
      rb(body, 0.9, 1.1, 0.6, sack, 0, 0.6, 0, 0.2); sph(body, 0.38, sack, 0, 1.45, 0, 12); cyl(body, 0.3, 0.3, 0.05, tgt, 0, 0.7, 0.31, 16).rotation.x = Math.PI / 2; box(body, 1.6, 0.14, 0.14, post, 0, 1.0, 0);
      const tag = makeTag('Training Dummy', '#ffffff'); tag.position.y = 3.6; g.add(tag);
      const d = { g, body, tag, hp: 200, mh: 200, shake: 0, dead: 0, pos: new THREE.Vector3(x, 0, z) }; drawTag(tag, d.hp, d.mh); this.list.push(d);
      phys.boxAt(x, 0, z, 0.9, 2.6, 0.7);
    });
  }
  hit(d, dmg) { d.hp -= dmg; d.shake = 1; if (d.hp <= 0) { d.dead = 2.2; d.hp = 0; } drawTag(d.tag, d.hp, d.mh); }
  update(dt) {
    for (const d of this.list) {
      if (d.shake > 0) { d.shake = Math.max(0, d.shake - dt * 3); d.body.rotation.z = Math.sin(d.shake * 30) * 0.25 * d.shake; }
      if (d.dead > 0) { d.dead -= dt; d.body.rotation.x = Math.min(1.4, d.body.rotation.x + dt * 6); if (d.dead <= 0) { d.hp = d.mh; d.body.rotation.x = 0; drawTag(d.tag, d.hp, d.mh); } }
    }
  }
}

// ---------- local fighter state ----------
// bare hands, when you aren't holding a weapon
const FIST = { id: 'fist', kind: 'weapon', name: 'Fists', f: 0, s: 0, dmg: 6, reach: 2.6, cd: 0.3, rarity: 0, fam: 'fist' };
export const me = { hp: 100, mh: 100, dead: 0, prot: 0, lastHit: 0, cd: 0, swings: 0, kills: 0, deaths: 0, deathSeq: 0, killedBy: null, hitSeq: 0, hits: [] };
export function applyStats(S, F) {
  const st = stats(F); if (S.gear && S.gear.includes('g-thorn')) st.hp += 25; const ratio = me.mh ? me.hp / me.mh : 1; me.mh = st.hp; me.hp = Math.min(st.hp, Math.max(1, Math.round(st.hp * ratio))); if (me.dead) me.hp = 0;
  st.spd = Math.min(8, (S.era | 0) + 1); // tycoon: every floor you reach makes you faster — 1×, 2×, 3× … up to 8×
  E.player.stat = { spd: st.spd, jump: st.jump }; me.st = st; return st;
}
// try a swing with the held weapon: returns [{t, dmg, crit, kb}]
const _v = new THREE.Vector3();
export function swing(targets) {
  const w = me.w || FIST; if (me.cd > 0 || me.dead) return null;
  me.cd = 1.0; /* melee: one swing per second */ me.swings++; const p = E.player; p.st.swing = 1; p.faceYaw = E.aimYaw();
  const now = performance.now(); me.combo = now - (me.lastSwing || 0) < 1100 ? (me.combo || 0) + 1 : 1; me.lastSwing = now;
  const fx = Math.sin(p.faceYaw), fz = Math.cos(p.faceYaw), R = w.reach, out = [];
  p.st.swingType = w.s; p.st.swingAlt = me.combo % 2 === 0;
  let mul = 1; if (w.s === 2 && me.combo % 3 === 0) { mul = 1.5; me.comboHit = true; } else me.comboHit = false;
  if (w.s === 3) p.knock = new THREE.Vector3(fx * 9, 0, fz * 9);            // spear lunge
  for (const t of targets) {
    _v.set(t.pos.x - p.pos.x, t.pos.y - p.pos.y, t.pos.z - p.pos.z); if (Math.abs(_v.y) > 2.4) continue;
    const d = Math.hypot(_v.x, _v.z);
    if (w.s === 4) { if (d > R + 0.4) continue; }                            // hammer slam hits all around
    else { if (d > R + 0.5) continue; if (d > 0.6 && (_v.x * fx + _v.z * fz) / d < (w.s === 3 ? 0.7 : 0.35)) continue; }
    const crit = Math.random() < 0.12, dmg = Math.round(w.dmg * mul * (crit ? 1.6 : 1));
    out.push({ t, dmg, crit, kb: w.s === 1 ? 13 : w.s === 4 ? 10 : 6 });
  }
  // legendary weapons: every 4th swing that connects releases a shockwave around the target
  me.legend = false; if (w.s === 4 || (w.s === 3 && w.f >= 4)) { if (out.length) { me.lhits = (me.lhits || 0) + 1; if (me.lhits % 4 === 0) me.legend = true; } }
  return out;
}
// ---------- swing trails ----------
const N = 14;
const trailMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: {},
  vertexShader: 'attribute float a; attribute vec3 col; varying float va; varying vec3 vc; void main(){ va=a; vc=col; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'varying float va; varying vec3 vc; void main(){ gl_FragColor=vec4(vc*va, va); }' });
export function updateTrail(rig, swinging, color, dt) {
  if (!rig.tip) { if (rig.trail) rig.trail.visible = false; return; }
  let T = rig.trail;
  if (!T) {
    const g = new THREE.BufferGeometry(), pos = new Float32Array(N * 2 * 3), a = new Float32Array(N * 2), col = new Float32Array(N * 2 * 3), idx = [];
    for (let i = 0; i < N - 1; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 1)); g.setAttribute('col', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
    T = rig.trail = new THREE.Mesh(g, trailMat); T.frustumCulled = false; T.renderOrder = 5; E.scene.add(T); T.userData = { life: 0, c: new THREE.Color() };
  }
  const u = T.userData, g = T.geometry, P = g.attributes.position.array, A = g.attributes.a.array, C = g.attributes.col.array;
  const fresh = u.life < 0.01; if (swinging) u.life = 1; else u.life = Math.max(0, u.life - dt * 5);
  T.visible = u.life > 0.01; if (!T.visible) return;
  u.c.set(color);
  // shift history
  if (fresh) { rig.tip.getWorldPosition(_v); for (let i = 0; i < N; i++) { P.set([_v.x, _v.y, _v.z, _v.x, _v.y, _v.z], i * 6); A[i * 2] = A[i * 2 + 1] = 0; } }
  P.copyWithin(6, 0, (N - 1) * 6); A.copyWithin(2, 0, (N - 1) * 2); C.copyWithin(6, 0, (N - 1) * 6);
  rig.tip.getWorldPosition(_v); P[0] = _v.x; P[1] = _v.y; P[2] = _v.z; rig.base.getWorldPosition(_v); P[3] = _v.x; P[4] = _v.y; P[5] = _v.z;
  A[0] = swinging ? 0.9 : 0; A[1] = 0; for (let i = 1; i < N; i++) { A[i * 2] *= 0.82; }
  for (let k = 0; k < 2; k++) { C[k * 3] = u.c.r; C[k * 3 + 1] = u.c.g; C[k * 3 + 2] = u.c.b; }
  if (!swinging && u.life < 0.99 && A[2] < 0.02) { /* fading */ }
  g.attributes.position.needsUpdate = true; g.attributes.a.needsUpdate = true; g.attributes.col.needsUpdate = true;
}
export function tick(dt) { if (me.cd > 0) me.cd -= dt; if (me.prot > 0) me.prot -= dt; if (!me.dead && performance.now() - me.lastHit > 4000 && me.hp < me.mh) me.hp = Math.min(me.mh, me.hp + me.mh * 0.06 * dt); }
