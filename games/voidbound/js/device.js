// VOIDBOUND — 보이드 아카이브: 플레이어가 늘 지니고 다니는 고대의 장치.
// 평소엔 허리춤에 매달려 있고, 열면 손 위로 올라와 두 조각으로 갈라지며 가운데 크리스털이 떠오른다.
import * as THREE from 'three';
import { glowTex } from './env.js';

function glyphTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 400; const x = c.getContext('2d');
  x.strokeStyle = '#9ffcf0'; x.fillStyle = '#9ffcf0'; x.lineCap = 'round'; x.shadowColor = '#63f0dc'; x.shadowBlur = 6;
  const cx = 128, cy = 200;
  // 끊어진 동심 호
  [[62, 2.2, 0.3, 2.4], [62, 2.2, 3.4, 5.6], [80, 1.4, 1.1, 2.9], [80, 1.4, 4.2, 6.0], [98, 1, 0.1, 1.2], [98, 1, 2.6, 3.9]].forEach(([r, w, a, b]) => { x.lineWidth = w; x.beginPath(); x.arc(cx, cy, r, a, b); x.stroke(); });
  // 방사형 눈금과 일곱 개의 점 (일곱 마디)
  x.lineWidth = 1.2;
  for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, r0 = 104, r1 = i % 4 === 0 ? 116 : 110; x.beginPath(); x.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 1.0); x.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); x.stroke(); }
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 - Math.PI / 2; x.beginPath(); x.arc(cx + Math.cos(a) * 71, cy + Math.sin(a) * 71, i === 3 ? 2 : 3.6, 0, 7); i === 3 ? x.stroke() : x.fill(); }
  // 위아래의 세로 문자열 (지어낸 글자)
  const rune = (px, py, s) => { x.beginPath(); const n = 2 + (s % 3); for (let k = 0; k < n; k++) { const a = (s * 7 + k * 5) % 4; if (a === 0) { x.moveTo(px - 7, py + k * 5); x.lineTo(px + 7, py + k * 5); } else if (a === 1) { x.moveTo(px - 7, py + k * 5); x.lineTo(px, py + k * 5 + 4); x.lineTo(px + 7, py + k * 5); } else if (a === 2) { x.moveTo(px + 5, py + k * 5); x.arc(px, py + k * 5, 5, 0, Math.PI); } else { x.moveTo(px - 2, py + k * 5 - 2); x.lineTo(px + 2, py + k * 5 + 2); } } x.stroke(); };
  x.lineWidth = 1.6;
  for (let i = 0; i < 7; i++) { rune(40 + i * 29, 30, i + 1); rune(40 + i * 29, 352, i + 4); }
  x.lineWidth = 1; x.strokeRect(20, 14, 216, 372);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export class ArchiveDevice {
  constructor(G) {
    this.G = G; this.k = 0; this.t = 0; this.pulse = 0;
    const g = this.group = new THREE.Group(); G.scene.add(g);
    const W = 0.105, H = 0.165, c = 0.026;
    const body = new THREE.MeshStandardMaterial({ color: 0x14171e, metalness: 0.8, roughness: 0.26 });
    const rim = new THREE.MeshStandardMaterial({ color: 0x9a7440, metalness: 0.9, roughness: 0.35 });
    const tex = glyphTex();
    this.glyphMats = [];
    const half = top => {
      const s = new THREE.Shape(), sg = top ? 1 : -1;
      s.moveTo(-W / 2, sg * 0.0015); s.lineTo(W / 2, sg * 0.0015); s.lineTo(W / 2, sg * (H / 2 - c)); s.lineTo(W / 2 - c, sg * H / 2); s.lineTo(-W / 2 + c, sg * H / 2); s.lineTo(-W / 2, sg * (H / 2 - c)); s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.011, bevelEnabled: true, bevelThickness: 0.0025, bevelSize: 0.0025, bevelSegments: 2 });
      const grp = new THREE.Group();
      const m = new THREE.Mesh(geo, body); m.castShadow = true; grp.add(m);
      const r = new THREE.Mesh(geo, rim); r.scale.set(1.07, 1.045, 0.6); r.position.z = -0.001; grp.add(r);
      const pg = new THREE.PlaneGeometry(W * 0.9, H / 2 * 0.94), uv = pg.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setY(i, top ? 0.5 + uv.getY(i) * 0.5 : uv.getY(i) * 0.5);
      const gm = new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: 0x7ff5e6, opacity: 0.3 });
      const p = new THREE.Mesh(pg, gm); p.position.set(0, sg * H / 4, 0.0142); grp.add(p); this.glyphMats.push(gm);
      g.add(grp); return grp;
    };
    this.top = half(true); this.bot = half(false);
    this.crystalMat = new THREE.MeshStandardMaterial({ color: 0x1c6f6a, emissive: 0x45e6d6, emissiveIntensity: 1, roughness: 0.1, metalness: 0.2, flatShading: true });
    this.crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.016, 0), this.crystalMat); this.crystal.scale.set(1, 1.55, 1); g.add(this.crystal);
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.0026, 6, 36), rim); g.add(this.ring);
    this.ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0012, 4, 36, Math.PI * 1.3), new THREE.MeshBasicMaterial({ color: 0x63f0dc, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); g.add(this.ring2);
    this.cone = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.01, 0.16, 28, 1, true), new THREE.MeshBasicMaterial({ color: 0x63f0dc, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    this.cone.rotation.x = Math.PI / 2; this.cone.position.z = 0.11; g.add(this.cone);
    const N = 26, pos = new Float32Array(N * 3); this.seeds = Array.from({ length: N }, () => [Math.random() * 6.28, 0.03 + Math.random() * 0.1, Math.random(), 0.3 + Math.random()]);
    const pgeo = new THREE.BufferGeometry(); pgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.motes = new THREE.Points(pgeo, new THREE.PointsMaterial({ size: 0.009, map: glowTex(), color: 0x9ffcf0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.motes.frustumCulled = false; g.add(this.motes);
    this.light = new THREE.PointLight(0x63f0dc, 0, 2.4, 2); this.light.position.z = 0.08; g.add(this.light);
    this._m = new THREE.Matrix4(); this._qa = new THREE.Quaternion(); this._qb = new THREE.Quaternion();
  }
  ping() { this.pulse = 1.4; }
  update(dt) {
    const G = this.G, P = G.player, open = !!(G.ui && G.ui.modal === 'archive');
    this.k += ((open ? 1 : 0) - this.k) * Math.min(1, dt * 5.5); const k = this.k, e = k * k * (3 - 2 * k);
    this.t += dt; this.pulse = Math.max(0, this.pulse - dt); const t = this.t;
    P.model.updateMatrixWorld(true);
    const yaw = P.yaw, f = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), up = new THREE.Vector3(0, 1, 0), left = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const B = P.anim.bones, hip = new THREE.Vector3(), hand = new THREE.Vector3();
    if (B.Hips) B.Hips.getWorldPosition(hip); else hip.copy(P.pos).setY(P.pos.y + 0.95);
    if (B.LeftHand) B.LeftHand.getWorldPosition(hand); else hand.copy(P.pos).setY(P.pos.y + 1.2).addScaledVector(f, 0.3);
    // 닫힘: 오른쪽 허리춤 / 열림: 왼손 위, 얼굴을 향해
    const pa = hip.clone().addScaledVector(left, -0.185).addScaledVector(up, -0.05).addScaledVector(f, 0.01);
    const za = left.clone().negate(), ya = up, xa = new THREE.Vector3().crossVectors(ya, za);
    this._qa.setFromRotationMatrix(this._m.makeBasis(xa, ya, za));
    const pb = hand.clone().addScaledVector(up, 0.075).addScaledVector(f, 0.03);
    const zb = f.clone().multiplyScalar(-0.62).addScaledVector(up, 0.78).normalize(), yb = f.clone().multiplyScalar(0.78).addScaledVector(up, 0.62).normalize(), xb = new THREE.Vector3().crossVectors(yb, zb);
    this._qb.setFromRotationMatrix(this._m.makeBasis(xb, yb, zb));
    const g = this.group;
    g.position.lerpVectors(pa, pb, e); g.position.y += Math.sin(e * Math.PI) * 0.12;
    g.quaternion.slerpQuaternions(this._qa, this._qb, e);
    g.scale.setScalar(1 + e * 0.45);
    // 열리는 동작
    this.top.position.y = e * 0.017; this.bot.position.y = -e * 0.017;
    this.crystal.position.z = 0.016 + e * 0.05 + Math.sin(t * 2) * 0.004 * e; this.crystal.rotation.y = t * (0.6 + e * 1.6);
    this.ring.position.z = 0.014 + e * 0.022; this.ring.rotation.z = t * (0.3 + e);
    this.ring2.position.z = 0.016 + e * 0.05; this.ring2.rotation.z = -t * 1.3; this.ring2.material.opacity = e * 0.9;
    const glow = 0.22 + e * 0.8 + this.pulse * 0.7 + Math.sin(t * 2.2) * 0.05;
    this.glyphMats.forEach(m => m.opacity = Math.min(0.75, glow));
    this.crystalMat.emissiveIntensity = 0.6 + glow * 0.5;
    this.cone.material.opacity = e * 0.018 * (0.8 + 0.2 * Math.sin(t * 11));
    this.motes.material.opacity = e * 0.9;
    const p = this.motes.geometry.attributes.position;
    this.seeds.forEach((s, i) => { const a = s[0] + t * s[3], z = ((s[2] + t * 0.12 * s[3]) % 1) * 0.3; p.setXYZ(i, Math.cos(a) * s[1] * (0.3 + z * 1.6), Math.sin(a) * s[1] * (0.3 + z * 1.6), 0.03 + z * 0.6); });
    p.needsUpdate = true;
    this.light.intensity = e * 0.3 + this.pulse * 0.5;
  }
}
