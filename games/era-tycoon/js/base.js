// ERA TYCOON — tycoon basics: the claim gate you walk through to own the base, owner-only laser doors,
// and the bank (all income piles up there until you step on COLLECT or buy Auto Collect).
import { THREE, mat, MT, box, cyl, rb, sph, labelSprite, drawLabel } from './gfx.js';
import { buildPad } from './machines.js';
import { FH, PLAT } from './world.js';
import { E } from './ctx.js';

const HX = PLAT.w / 2, HZ = PLAT.d / 2;
// tycoon laser door: a glowing red panel with a neon X across it
let xTex = null;
function laserX() {
  if (xTex) return xTex; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = 'rgba(255,40,60,0.14)'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6; i++) { const x = 22 + i * 42.4; const gr = g.createLinearGradient(x - 9, 0, x + 9, 0); gr.addColorStop(0, 'rgba(255,40,60,0)'); gr.addColorStop(0.5, 'rgba(255,70,90,0.95)'); gr.addColorStop(1, 'rgba(255,40,60,0)'); g.fillStyle = gr; g.fillRect(x - 9, 0, 18, 256); g.fillStyle = 'rgba(255,230,235,0.95)'; g.fillRect(x - 1.5, 0, 3, 256); }
  g.fillStyle = 'rgba(60,60,70,0.9)'; g.fillRect(0, 0, 256, 10); g.fillRect(0, 246, 256, 10); /* emitter rails */
  xTex = new THREE.CanvasTexture(c); xTex.colorSpace = THREE.SRGBColorSpace; return xTex;
}
export const laserDoorMat = () => new THREE.MeshBasicMaterial({ map: laserX(), transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
const laserMat = (c, o = 0.55) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

export class Base {
  constructor(scene) {
    this.scene = scene;
    // ---- claim gate at the front door ----
    const g = this.gate = new THREE.Group(); g.position.set(0, PLAT.top, HZ + 0.9); scene.add(g);
    for (const s of [-1, 1]) { rb(g, 0.7, 6.4, 0.7, MT.graphite, s * 5.0, 3.2, 0, 0.1); sph(g, 0.35, mat(0xff3a3a, { e: 0xff2a2a, ei: 2 }), s * 5.0, 6.7, 0, 10); }
    rb(g, 10.7, 0.6, 0.8, MT.graphite, 0, 6.3, 0, 0.1);
    this.barM = laserMat(0xffe070, 0.7); this.bars = new THREE.Group(); g.add(this.bars);
    for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 6.0, 6), this.barM); b.position.set(-4.0 + i, 3.0, 0); this.bars.add(b); }
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 6.0), laserMat(0xffe070, 0.12)); sheet.position.y = 3.0; this.bars.add(sheet); this.sheet = sheet;
    this.xDoor = new THREE.Group(); g.add(this.xDoor); this.xM = laserDoorMat();
    const xp = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 6.0), this.xM); xp.position.y = 3.0; this.xDoor.add(xp);
    rb(this.xDoor, 0.6, 0.6, 0.25, mat(0xff2020, { e: 0xff1010, ei: 1.6 }), 5.9, 2.6, 0.4, 0.05);
    this.sign = labelSprite(['UNCLAIMED TYCOON', 'walk in to claim it!'], { w: 6.5, acc: '#ffe070' }); this.sign.position.set(0, 8.4, 0); g.add(this.sign);
    // ---- laser doors on every floor's stair doorways (one instanced draw call) ----
    this.ldGeo = new THREE.PlaneGeometry(1, 1); this.ldMat = laserDoorMat();
    this.ld = new THREE.InstancedMesh(this.ldGeo, this.ldMat, 2 * 100); this.ld.count = 0; this.ld.frustumCulled = false; scene.add(this.ld);
    this.doors = []; // world-space boxes that KO non-owners
    // ---- bank + collect pad ----
    const b = this.bank = new THREE.Group(); b.position.set(6.2, PLAT.top, HZ - 1.1); b.visible = false; // tycoon: no bank — cash sits on each generator
    rb(b, 1.8, 1.0, 1.1, MT.woodDark, 0, 0.5, 0, 0.08); const lid = rb(b, 1.85, 0.4, 1.15, MT.woodDark, 0, 1.15, 0, 0.15); for (const x of [-0.6, 0.6]) box(b, 0.12, 1.4, 1.16, MT.gold, x, 0.7, 0);
    const gold = mat(0xffd34a, { e: 0xffb020, ei: 1.4, r: 0.3, m: 1 }); for (let i = 0; i < 7; i++) cyl(b, 0.16, 0.16, 0.05, gold, -0.6 + (i % 4) * 0.4, 1.38 + Math.floor(i / 4) * 0.06, -0.1 + (i % 2) * 0.2, 10);
    this.bankLab = labelSprite(['BANK', '$0'], { w: 3.2, acc: '#ffd34a' }); this.bankLab.position.set(0, 2.9, 0); b.add(this.bankLab);
    this.pad = buildPad(0x3aff5a); this.pad.position.set(6.2, PLAT.top, HZ - 3.5); this.pad.userData.beam.visible = false; this.pad.visible = false;
    this.padLab = labelSprite(['COLLECT', 'step here for your cash'], { w: 2.8, acc: '#5aff7a' }); this.padLab.position.y = 3.0; this.pad.add(this.padLab);
    this._k = '';
    /* spawn tile: grey pad with a blue ring, just inside the entrance */
    { const c = document.createElement('canvas'); c.width = c.height = 128; const g2 = c.getContext('2d'); g2.fillStyle = '#d9dee6'; g2.fillRect(0, 0, 128, 128); g2.strokeStyle = '#2f7fe0'; g2.lineWidth = 12; g2.beginPath(); g2.arc(64, 64, 46, 0, 7); g2.stroke(); g2.fillStyle = '#2f7fe0'; g2.beginPath(); g2.arc(64, 64, 14, 0, 7); g2.fill();
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 3.2), [MT.stone, MT.stone, new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }), MT.stone, MT.stone, MT.stone]);
      m.position.set(0, PLAT.top + 0.06, HZ - 8); m.receiveShadow = true; scene.add(m); this.spawn = m.position.clone(); }
  }
  // which world-space boxes are laser doors (front gate + both stair doorways on every floor you have)
  setDoors(top, on) {
    const doors = []; const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0)), sc = new THREE.Vector3(5.6, 5, 1); let n = 0;
    if (on) for (let i = 0; i <= top; i++) {
      const y = i * FH + PLAT.top;
      for (const z of [20, -20]) { m.compose(new THREE.Vector3(HX, y + 2.5, z), q, sc); this.ld.setMatrixAt(n++, m); doors.push({ minx: HX - 0.5, maxx: HX + 0.5, minz: z - 2.8, maxz: z + 2.8, bottom: y, top: y + 5 }); }
    }
    this.ld.count = n; this.ld.instanceMatrix.needsUpdate = true;
    if (on) doors.push({ minx: -4.6, maxx: 4.6, minz: HZ + 0.4, maxz: HZ + 1.4, bottom: 0, top: PLAT.top + 6 });
    this.doors = doors; this.lasersOn = on;
  }
  refresh(S, owner) {
    const claimed = !!S.claimed, k = `${claimed}|${S.lasers}|${owner}`;
    if (k !== this._k) {
      this._k = k;
      this.bars.visible = !claimed; this.xDoor.visible = claimed && !!S.lasers; this.barM.color.setHex(claimed ? 0xff2a2a : 0xffe070); this.sheet.material.color.setHex(claimed ? 0xff2a2a : 0xffe070);
      drawLabel(this.sign, claimed ? [`${owner}`, S.lasers ? 'Laser doors ON' : 'Laser doors OFF'] : ['UNCLAIMED TYCOON', 'walk in to claim it!'], { acc: claimed ? '#5aff7a' : '#ffe070' });
    }
  }
  update(t) { if (this.bars.visible) { const k = 0.55 + Math.sin(t * 9) * 0.15 + (Math.random() < 0.05 ? 0.2 : 0); this.barM.opacity = k; } const fl = 0.75 + Math.sin(t * 9) * 0.08 + (Math.random() < 0.04 ? 0.1 : 0); this.ldMat.opacity = fl; this.xM.opacity = fl; }
  onCollect(pos) { return false; const g = this.pad.position; return Math.abs(pos.y - g.y) < 1.2 && Math.abs(pos.x - g.x) < 1.3 && Math.abs(pos.z - g.z) < 1.3; }
}
