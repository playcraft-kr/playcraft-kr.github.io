// VOIDBOUND — 아카이브의 3D 미리보기: 제작법마다 실제 모델을 돌려 볼 수 있고, 목록용 작은 그림도 여기서 찍는다
import * as THREE from 'three';
import { material, boxGeo } from './textures.js';
import { BUILDERS, PIECES } from './building.js';
import { crystalCluster } from './island.js';
import { ITEMS } from './items.js';

const M = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, typeof mat === 'string' ? material(mat) : mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m; };
const std = o => new THREE.MeshStandardMaterial(o);
export function itemModel(id) {
  const g = new THREE.Group();
  const E = ITEMS[id] && ITEMS[id].el;
  if (E) { // 원소: 금속은 주괴 더미, 나머지는 덩어리
    const col = new THREE.Color(ITEMS[id].color), metal = E === 'metal';
    const mat = std({ color: col, metalness: metal ? 0.9 : 0.05, roughness: metal ? 0.3 : 0.8, emissive: col.clone().multiplyScalar(0.08) });
    if (metal) { const geo = new THREE.CylinderGeometry(0.2, 0.28, 0.16, 4); for (const [x, y, z] of [[-0.2, 0.08, 0], [0.2, 0.08, 0.05], [0, 0.25, 0.02]]) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = Math.PI / 4; m.castShadow = true; g.add(m); } }
    else for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16 + i * 0.03, 0), mat); m.position.set(Math.cos(i * 1.7) * 0.2, 0.15 + (i === 3 ? 0.15 : 0), Math.sin(i * 1.7) * 0.2); m.rotation.set(i, i * 2, 0); g.add(m); }
    return g;
  }
  switch (id) {
    case 'cord': for (let i = 0; i < 4; i++) g.add(M(new THREE.TorusGeometry(0.3 - i * 0.012, 0.045, 8, 28), 'rope', 0, i * 0.075, 0, Math.PI / 2, 0, i * 0.5)); g.add(M(new THREE.CylinderGeometry(0.04, 0.04, 0.35, 6), 'rope', 0.32, 0.1, 0.1, 0.4, 0, 1.2)); break;
    case 'shaper': g.add(M(new THREE.CylinderGeometry(0.035, 0.045, 0.9, 8), 'darkwood', 0, 0.45, 0)); { const h = M(new THREE.DodecahedronGeometry(0.2, 0), 'rock', 0.1, 0.86, 0); h.scale.set(1.5, 0.75, 0.5); g.add(h); } g.add(M(new THREE.TorusGeometry(0.06, 0.02, 6, 12), 'rope', 0, 0.82, 0, Math.PI / 2)); g.rotation.z = -0.5; break;
    case 'mushroom': { const m = std({ color: 0xd8c8b0, roughness: 0.8, emissive: 0x2a6a60, emissiveIntensity: 0.2 }); for (let i = 0; i < 3; i++) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.3, 8), m); st.position.set((i - 1) * 0.25, 0.15, 0); const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2 - i * 0.03, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), m); cap.position.set((i - 1) * 0.25, 0.28, 0); g.add(st, cap); } } break;
    case 'algae': { const m = std({ color: 0x3fb080, roughness: 0.7, emissive: 0x2fd08a, emissiveIntensity: 0.35 }); for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 1), m); b.position.set(Math.cos(i * 1.3) * 0.18, 0.15 + (i % 2) * 0.1, Math.sin(i * 1.3) * 0.18); g.add(b); } } break;
    case 'soup': { const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.4, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), material('darkwood')); bowl.position.y = 0.4; g.add(bowl); const s2 = new THREE.Mesh(new THREE.CircleGeometry(0.36, 20), std({ color: 0xe0a060, roughness: 0.4 })); s2.rotation.x = -Math.PI / 2; s2.position.y = 0.36; g.add(s2); } break;
    case 'glider': { const w = new THREE.Shape(); w.moveTo(0, 0.1); w.lineTo(0.9, -0.15); w.lineTo(0.75, -0.3); w.lineTo(0, -0.12); w.lineTo(-0.75, -0.3); w.lineTo(-0.9, -0.15); w.closePath();
      const sail = M(new THREE.ShapeGeometry(w), std({ color: 0xd8c8a0, roughness: 1, side: THREE.DoubleSide }), 0, 0.5, 0, -Math.PI / 2 + 0.25); g.add(sail);
      g.add(M(new THREE.CylinderGeometry(0.02, 0.02, 1.8, 6), 'darkwood', 0, 0.52, 0.05, 0, 0, Math.PI / 2)); g.add(M(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), 'darkwood', 0, 0.5, 0.1, Math.PI / 2)); } break;
    case 'plank': for (let i = 0; i < 3; i++) g.add(M(boxGeo(1.2, 0.06, 0.26), 'wood', (i - 1) * 0.04, i * 0.07, (i - 1) * 0.05, 0, (i - 1) * 0.12)); break;
    case 'brick': g.add(M(boxGeo(0.5, 0.2, 0.26), 'dirt', -0.14, 0.1, 0)); g.add(M(boxGeo(0.5, 0.2, 0.26), 'dirt', 0.14, 0.1, 0.3)); g.add(M(boxGeo(0.5, 0.2, 0.26), 'dirt', 0, 0.31, 0.14, 0, 0.3)); break;
    case 'ingot': { const geo = new THREE.CylinderGeometry(0.2, 0.28, 0.16, 4); for (const [x, y, z] of [[-0.2, 0.08, 0], [0.2, 0.08, 0.05], [0, 0.25, 0.02]]) { const m = M(geo, 'metal', x, y, z, 0, Math.PI / 4); m.scale.set(1.6, 1, 0.8); g.add(m); } } break;
    case 'coil': { const c = crystalCluster(1, 0.7, 'violet', 0); c.children[0].rotation.set(0, 0, 0); g.add(c); for (let i = 0; i < 5; i++) g.add(M(new THREE.TorusGeometry(0.2 - i * 0.012, 0.022, 6, 24), 'metal', 0, 0.12 + i * 0.13, 0, Math.PI / 2)); } break;
    case 'lens': g.add(M(new THREE.TorusGeometry(0.34, 0.045, 8, 36), 'metal', 0, 0.45, 0)); g.add(M(new THREE.SphereGeometry(0.33, 28, 14), std({ color: 0xbfe9ff, transparent: true, opacity: 0.35, roughness: 0.02, metalness: 0.3, emissive: 0x3aa0c0, emissiveIntensity: 0.5 }), 0, 0.45, 0)).scale.z = 0.18; g.add(M(new THREE.CylinderGeometry(0.03, 0.04, 0.4, 8), 'darkwood', 0, -0.05, 0)); break;
    case 'stoneup': { const s = M(new THREE.IcosahedronGeometry(0.34, 2), std({ color: 0x23272e, roughness: 0.25, emissive: 0x1a6fa0, emissiveIntensity: 0.5 }), 0, 0.34, 0); s.scale.y = 1.2; g.add(s); for (let i = 0; i < 3; i++) { const c = crystalCluster(1, 0.5, 'teal', 0); c.position.set(Math.cos(i * 2.1) * 0.42, 0, Math.sin(i * 2.1) * 0.42); g.add(c); } g.add(M(new THREE.SphereGeometry(0.07, 10, 8), std({ color: 0x9fe4ff, emissive: 0x2a8ac0, emissiveIntensity: 1.2 }), 0.2, 0.86, 0)); } break;
    case 'seed': default: { const s = M(new THREE.SphereGeometry(0.22, 16, 12), std({ color: 0xc7a066, roughness: 0.6 }), 0, 0.3, 0); s.scale.set(0.8, 1.35, 0.6); g.add(s); const l = M(new THREE.SphereGeometry(0.12, 10, 6), 'leaf', 0.08, 0.62, 0); l.scale.set(1, 0.25, 0.6); l.rotation.z = 0.6; g.add(l); }
  }
  return g;
}

export class Preview {
  constructor() {
    this.canvas = document.createElement('canvas'); this.canvas.className = 'pv';
    this.thumbs = new Map(); this.key = null; this.rotY = 0.7; this.rotX = 0.22; this.spin = 0.5; this.ok = false;
    try {
      this.r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
      this.ok = true;
    } catch (e) { return; }
    this.r.setPixelRatio(1); this.r.setSize(540, 375, false); this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.35; this.r.setClearColor(0, 0);
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight(0xcfe8ff, 0x30404a, 1.5));
    const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(2, 4, 3); this.scene.add(d);
    const rim = new THREE.DirectionalLight(0x63f0dc, 1.6); rim.position.set(-3, 1, -3); this.scene.add(rim);
    this.cam = new THREE.PerspectiveCamera(30, 540 / 375, 0.1, 50);
    this.pivot = new THREE.Group(); this.scene.add(this.pivot);
    this.base = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.04, 64), new THREE.MeshBasicMaterial({ color: 0x63f0dc, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
    this.base.rotation.x = -Math.PI / 2; this.base.position.y = -0.82; this.scene.add(this.base);
    this.base2 = new THREE.Mesh(new THREE.RingGeometry(1.12, 1.13, 64, 1, 0, 4.2), this.base.material); this.base2.rotation.x = -Math.PI / 2; this.base2.position.y = -0.82; this.scene.add(this.base2);
    // 끌어서 돌려 보기
    let drag = null;
    this.canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; this.canvas.setPointerCapture(e.pointerId); });
    this.canvas.addEventListener('pointermove', e => { if (!drag) return; this.rotY += (e.clientX - drag[0]) * 0.012; this.rotX = Math.max(-0.6, Math.min(1.1, this.rotX + (e.clientY - drag[1]) * 0.008)); drag = [e.clientX, e.clientY]; this.spin = 0; });
    const end = () => { drag = null; }; this.canvas.addEventListener('pointerup', end); this.canvas.addEventListener('pointercancel', end);
  }
  make(key) {
    const [kind, id, mat] = key.split(':');
    let o;
    if (kind === 'item') o = itemModel(id);
    else { const d = PIECES[id], b = BUILDERS[id](Object.assign({}, d.dims), mat || (d.mats ? d.mats[0] : 'wood')); if (b.rangeRing) b.g.remove(b.rangeRing); o = b.g; }
    // 중심을 맞추고 반지름 1 안에 들어오게
    const box = new THREE.Box3().setFromObject(o), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
    const r = Math.max(0.001, Math.hypot(s.x, s.z) / 2, s.y / 2), k = 0.82 / r;
    const wrap = new THREE.Group(); o.position.sub(c); wrap.add(o); wrap.scale.setScalar(k);
    wrap.userData.h = s.y * k;
    return wrap;
  }
  place(wrap) { this.pivot.clear(); this.pivot.add(wrap); wrap.position.y = -0.8 + wrap.userData.h / 2; }
  set(key) {
    if (!this.ok || key === this.key) return; this.key = key; this.pivot.clear();
    if (key) { try { this.place(this.make(key)); } catch (e) { console.warn(e); } this.spin = 0.5; }
  }
  frame(w, h) { this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.cam.position.set(0, 0.55, 5.2); this.cam.lookAt(0, -0.1, 0); }
  render(dt) {
    if (!this.ok) return;
    this.rotY += dt * this.spin; if (this.spin > 0.5) this.spin = Math.max(0.5, this.spin - dt * 8);
    this.pivot.rotation.set(this.rotX, this.rotY, 0, 'YXZ'); this.base2.rotation.z -= dt * 0.6;
    this.frame(540, 375); this.r.render(this.scene, this.cam);
  }
  // 목록용 작은 그림 (한 번 찍어 두고 다시 쓴다)
  thumb(key) {
    if (!this.ok) return '';
    if (this.thumbs.has(key)) return this.thumbs.get(key);
    let url = '';
    try {
      const keep = this.pivot.children.slice(), rx = this.pivot.rotation.x, ry = this.pivot.rotation.y;
      this.place(this.make(key)); this.pivot.rotation.set(0.25, 0.75, 0, 'YXZ'); this.base.visible = this.base2.visible = false;
      this.r.setSize(112, 112, false); this.frame(1, 1); this.cam.position.set(0, 0.5, 4.3); this.cam.lookAt(0, -0.05, 0); this.r.render(this.scene, this.cam);
      url = this.canvas.toDataURL('image/png');
      this.r.setSize(540, 375, false); this.base.visible = this.base2.visible = true;
      this.pivot.clear(); keep.forEach(k => this.pivot.add(k)); this.pivot.rotation.set(rx, ry, 0, 'YXZ');
    } catch (e) { console.warn('thumb', key, e); }
    this.thumbs.set(key, url); return url;
  }
}
