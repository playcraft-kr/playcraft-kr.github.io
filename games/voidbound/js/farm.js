// VOIDBOUND — agriculture: Lumen Pear trees in open soil, Glowroot crops in planter beds
import * as THREE from 'three';
import { material } from './textures.js';
import { fbm3 } from './textures.js';

const TREE_STAGES = ['Planted seed', 'Sprout', 'Sapling', 'Growing tree', 'Full-grown glowpear tree'];
const GROW_NEED = [0.45, 0.9, 1.3, 1.7];   // growth units to pass each stage
const DAY = () => 180;                     // seconds of game time per day at 1×

function leafBlob(r, seed) {
  const g = new THREE.IcosahedronGeometry(r, 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i), n = fbm3(v.x * 3 + seed, v.y * 3, v.z * 3, 3, seed);
    v.multiplyScalar(0.75 + n * 0.55); v.y *= 0.8; p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}

class Tree {
  constructor(farm, pos, data = {}) {
    this.farm = farm; data = Object.assign({}, data); delete data.pos; this.pos = pos.clone();
    Object.assign(this, { stage: 0, growth: 0, moisture: 2, fruit: 0, fruitT: 0, fiberT: 0, chopped: 0, thirst: 0, seed: (Math.random() * 100) | 0, hp: 1 }, data);
    this.group = new THREE.Group(); this.group.position.copy(pos);
    this.group.rotation.y = this.seed;
    farm.G.scene.add(this.group);
    // mound
    const mound = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), material('soil'));
    mound.scale.y = 0.35; mound.receiveShadow = true; this.group.add(mound); this.mound = mound;
    // trunk: a gently curving tube
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.08, 0.7, 0.02), new THREE.Vector3(-0.06, 1.5, 0.05), new THREE.Vector3(0.05, 2.2, -0.03)]);
    const tg = new THREE.TubeGeometry(curve, 20, 0.11, 8); const tp = tg.attributes.position;
    for (let i = 0; i < tp.count; i++) { const y = tp.getY(i), k = 1 - y / 2.6 * 0.6; const c = curve.getPoint(Math.max(0, Math.min(1, y / 2.2))); tp.setX(i, c.x + (tp.getX(i) - c.x) * k); tp.setZ(i, c.z + (tp.getZ(i) - c.z) * k); }
    tg.computeVertexNormals();
    this.trunk = new THREE.Mesh(tg, material('bark')); this.trunk.castShadow = true; this.group.add(this.trunk);
    // branches
    for (const [a, h, l] of [[0.5, 1.4, 0.6], [2.6, 1.7, 0.5], [4.4, 1.2, 0.55]]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.05, l, 6), material('bark'));
      b.position.set(Math.cos(a) * l * 0.4, h, Math.sin(a) * l * 0.4); b.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
      b.castShadow = true; this.trunk.add(b);
    }
    this.leafMat = material('leaf').clone(); this.leafMat.color = new THREE.Color(0x9fd9a8);
    this.canopy = new THREE.Group(); this.group.add(this.canopy);
    for (const [x, y, z, r] of [[0, 2.35, 0, 0.75], [0.45, 2.0, 0.2, 0.55], [-0.4, 2.1, -0.25, 0.6], [0.1, 1.85, -0.45, 0.45], [-0.25, 1.8, 0.45, 0.45]]) {
      const m = new THREE.Mesh(leafBlob(r, this.seed + x * 10), this.leafMat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; this.canopy.add(m);
    }
    // sprout leaves
    this.sprout = new THREE.Group(); this.group.add(this.sprout);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.16, 5), this.leafMat); stem.position.y = 0.08; this.sprout.add(stem);
    for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 4), this.leafMat); l.scale.set(1, 0.2, 0.55); l.position.set(s * 0.05, 0.16, 0); l.rotation.z = s * 0.4; this.sprout.add(l); }
    // fruit
    this.pears = [];
    const pm = new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffb850, emissiveIntensity: 0.9, roughness: 0.4 });
    for (const [x, y, z] of [[0.55, 1.75, 0.3], [-0.5, 1.85, -0.2], [0.2, 1.65, -0.55], [-0.2, 1.7, 0.55]]) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), pm); p.scale.y = 1.25; p.position.set(x, y, z); p.userData.base = p.position.clone(); p.visible = false; this.group.add(p); this.pears.push(p);
    }
    this.stump = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.22, 8), material('bark')); this.stump.position.y = 0.11; this.stump.visible = false; this.group.add(this.stump);
    this.refresh();
  }
  get name() { return this.chopped ? 'Glowpear stump' : TREE_STAGES[this.stage]; }
  get pct() { if (this.stage >= 4) return 100; const tot = GROW_NEED.reduce((a, b) => a + b, 0); let d = this.growth; for (let i = 0; i < this.stage; i++) d += GROW_NEED[i]; return Math.round(d / tot * 100); }
  get mature() { return this.stage >= 4 && !this.chopped; }
  refresh() {
    const s = this.stage, k = s < 4 ? Math.min(1, this.growth / GROW_NEED[s]) : 1;
    this.sprout.visible = s === 1 && !this.chopped; this.sprout.scale.setScalar(0.6 + k * 0.8);
    const treeScale = this.chopped ? 0 : s === 2 ? 0.22 + k * 0.18 : s === 3 ? 0.42 + k * 0.4 : s >= 4 ? 0.85 + Math.min(0.25, (this.growth || 0) * 0.02) : 0;
    this.trunk.visible = this.canopy.visible = treeScale > 0;
    this.trunk.scale.setScalar(treeScale); this.canopy.scale.setScalar(treeScale);
    this.canopy.position.y = 0;
    this.pears.forEach((p, i) => { p.visible = this.mature && i < this.fruit; p.position.copy(p.userData.base).multiplyScalar(treeScale); });
    this.pears.forEach(p => p.scale.setScalar(treeScale / 0.85 * (p.visible ? 1 : 0.01)).multiply(new THREE.Vector3(1, 1.25, 1)));
    this.stump.visible = !!this.chopped;
    this.mound.visible = s <= 1;
    // drought tints leaves
    const dry = Math.min(1, this.thirst / 1.2);
    this.leafMat.color.setRGB(0.62 + dry * 0.3, 0.85 - dry * 0.35, 0.66 - dry * 0.4);
    this.scale = treeScale;
  }
  update(sdt) {
    const dayK = sdt / DAY() * (window.G && G.flags.fertUntil > G.time.day ? 1.6 : 1);
    if (this.moisture > 0) {
      const use = Math.min(this.moisture, dayK * 14);
      this.moisture -= use; this.thirst = Math.max(0, this.thirst - dayK * 3);
      if (this.chopped) { this.chopped -= dayK * 5; if (this.chopped <= 0) { this.chopped = 0; this.stage = 2; this.growth = 0; } }
      else if (this.stage < 4) { this.growth += dayK * 11 * (use > 0 ? 1 : 0); if (this.growth >= GROW_NEED[this.stage]) { this.growth = 0; this.stage++; this.farm.onStage(this); } }
      else {
        this.fruitT += dayK; if (this.fruitT > 0.11 && this.fruit < 4) { this.fruitT = 0; this.fruit++; }
        this.growth = Math.min(12, this.growth + dayK);
      }
    } else { this.thirst += dayK; }
    this.fiberT = Math.max(0, this.fiberT - sdt);
    this.refresh();
  }
  // canopy sway
  animate(t) { if (this.canopy.visible) { this.canopy.rotation.z = Math.sin(t * 0.8 + this.seed) * 0.015 * (1 + this.farm.G.env.storm * 8); this.canopy.rotation.x = Math.cos(t * 0.6 + this.seed) * 0.01 * (1 + this.farm.G.env.storm * 8); } }
  toJSON() { return { pos: this.pos.toArray(), stage: this.stage, growth: this.growth, moisture: this.moisture, fruit: this.fruit, fruitT: this.fruitT, chopped: this.chopped, thirst: this.thirst, seed: this.seed }; }
}

export class Farm {
  constructor(G) { this.G = G; this.trees = []; this.crops = new Map(); this.cropMeshes = new Map(); }
  canPlantTree(p) {
    const h = this.G.world.ground(p.x, p.y + 0.5, p.z, 1.2);
    if (!h || !h.object.userData.soil) return 'Seeds can only be planted in bare soil';
    for (const t of this.trees) if (t.pos.distanceTo(h.point) < 1.1) return 'Too close to another tree';
    for (const b of this.G.build.pieces) for (const blk of b.blockers()) if (Math.abs(blk.cx - h.point.x) < blk.hx + 0.3 && Math.abs(blk.cz - h.point.z) < blk.hz + 0.3) return 'Something is built on that spot';
    return null;
  }
  plantTree(p, data) {
    const h = this.G.world.ground(p.x, p.y + 0.5, p.z, 1.2); const pos = h ? h.point : p;
    const t = new Tree(this, pos, data); this.trees.push(t); return t;
  }
  onStage(t) {
    const G = this.G;
    if (t.stage === 1) { G.ui.toast('The seed splits and a sprout lifts its head toward the dark.', 'Growth', 'gold'); G.emit('sprout'); G.log('discovery', 'The seed sprouted. Even here, water and soil were enough.'); }
    if (t.stage === 4) { G.ui.toast('The glowpear tree is fully grown. It bears glowing fruit as long as it gets water. Press E at the tree to pick.', 'Growth', 'gold'); G.emit('treeMature'); }
    G.audio.ui('grow', t.pos);
  }
  waterAt(p, amount) {
    for (const t of this.trees) { const d = Math.hypot(t.pos.x - p.x, t.pos.z - p.z); if (d < 0.55 + t.stage * 0.12) { t.moisture = Math.min(10, t.moisture + amount); return t; } }
    return null;
  }
  rainAll(a) { for (const t of this.trees) t.moisture = Math.min(10, t.moisture + a); }
  // planters
  slots(b) { if (!this.crops.has(b.id)) this.crops.set(b.id, b.data.crops || (b.data.crops = [null, null])); return this.crops.get(b.id); }
  waterPlanter(b, a) { b.data.moisture = Math.min(12, (b.data.moisture || 0) + a); }
  plantCrop(b) {
    const s = this.slots(b), i = s.findIndex(x => !x); if (i < 0) return false;
    s[i] = { g: 0, stage: 0 }; this.refreshCrop(b); return true;
  }
  ripeIn(b) { return this.slots(b).filter(c => c && c.stage >= 3).length; }
  harvest(b) {
    const s = this.slots(b); let n = 0;
    s.forEach((c, i) => { if (c && c.stage >= 3) { s[i] = null; n++; } });
    if (n) { this.G.inv.add('tuber', n * 3); if (Math.random() < 0.6) this.G.inv.add('rootseed', 1); this.refreshCrop(b); }
    return n;
  }
  removeIn(b) { const m = this.cropMeshes.get(b.id); if (m) { m.forEach(x => x && this.G.scene.remove(x)); this.cropMeshes.delete(b.id); } }
  refreshCrop(b) {
    const s = this.slots(b); let ms = this.cropMeshes.get(b.id);
    if (!ms) { ms = [null, null]; this.cropMeshes.set(b.id, ms); }
    s.forEach((c, i) => {
      if (!c) { if (ms[i]) { this.G.scene.remove(ms[i]); ms[i] = null; } return; }
      if (!ms[i]) {
        const g = new THREE.Group();
        for (let k = 0; k < 7; k++) {
          const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.4, 4), material('leaf'));
          leaf.position.set((Math.random() - .5) * 0.15, 0.2, (Math.random() - .5) * 0.15); leaf.rotation.set((Math.random() - .5) * 0.8, 0, (Math.random() - .5) * 0.8);
          g.add(leaf);
        }
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshStandardMaterial({ color: 0xe0b070, emissive: 0xff9a40, emissiveIntensity: 0.6 }));
        bulb.position.y = 0.03; bulb.name = 'bulb'; g.add(bulb);
        g.position.copy(b.worldPoint(b.o.slots[i])); this.G.scene.add(g); ms[i] = g;
      }
      const k = [0.15, 0.45, 0.75, 1][c.stage];
      ms[i].scale.setScalar(k); ms[i].getObjectByName('bulb').visible = c.stage >= 3;
    });
  }
  interact(target, alt) { // returns message or null
    const G = this.G;
    if (target.kind === 'tree') {
      const t = target.ref;
      if (alt) return null;
      if (t.mature && t.fruit > 0) { t.fruit--; G.inv.add('fruit', 1); G.audio.ui('pick', t.pos); t.refresh(); return 'Picked a glowpear'; }
      if (t.stage >= 3 && !t.chopped) {
        if (t.fiberT > 0) return 'The leaves and twigs need time to grow back';
        t.fiberT = 12; G.inv.add('fiber', 4); G.inv.add('wood', 1); G.audio.ui('pick', t.pos); return 'Got twigs (1 wood) and 4 fiber';
      }
      return null;
    }
    if (target.kind === 'planter') {
      const b = target.ref;
      if (this.ripeIn(b)) { const n = this.harvest(b); return `Harvested ${n * 3} glowroots`; }
      if (G.inv.get('rootseed') > 0 && this.slots(b).some(x => !x)) { G.inv.take({ rootseed: 1 }); this.plantCrop(b); return 'Planted a glowroot'; }
      if (G.water.total() >= 2 && (b.data.moisture || 0) < 8) { G.water.draw(2, b.pos); this.waterPlanter(b, 3); G.water.addWet(b.pos.clone().setY(b.pos.y + 0.28)); return 'Watered the planter from your stored water'; }
      return null;
    }
  }
  chop(t, amount) { // returns true when felled
    if (!t || t.stage < 2 || t.chopped) return false;
    t.hp -= amount;
    this.G.fx.sparks(t.pos.clone().setY(t.pos.y + 0.6), 3, new THREE.Color(0xb08458));
    if (t.hp <= 0) {
      const G = this.G, big = t.stage >= 4;
      G.inv.add('wood', big ? 7 : t.stage === 3 ? 4 : 2); G.inv.add('fiber', big ? 6 : 3);
      if (big || Math.random() < 0.5) G.inv.add('seed', 1);
      t.chopped = 1; t.fruit = 0; t.hp = 1; t.stage = 2; t.growth = 0; t.refresh(); G.audio.ui('fell', t.pos);
      G.ui.toast('Cut down. The stump will regrow when water reaches it.', 'Harvest');
      return true;
    }
    return false;
  }
  update(sdt, t) {
    for (const tr of this.trees) { tr.update(sdt); tr.animate(t); }
    const dayK = sdt / DAY();
    for (const b of this.G.build.ofType('planter')) {
      if (!b.complete) continue;
      const s = this.slots(b); let changed = false;
      for (const c of s) {
        if (!c || c.stage >= 3) continue;
        if ((b.data.moisture || 0) > 0) { const use = Math.min(b.data.moisture, dayK * 8); b.data.moisture -= use; c.g += dayK * 10 * (G.flags.fertUntil > G.time.day ? 1.6 : 1); if (c.g >= 1) { c.g = 0; c.stage++; changed = true; } }
      }
      if (changed) this.refreshCrop(b);
    }
  }
  totalFruitOnTrees() { return this.trees.reduce((s, t) => s + (t.mature ? t.fruit : 0), 0); }
  toJSON() { return { trees: this.trees.map(t => t.toJSON()) }; }
  load(o) {
    for (const t of o.trees || []) this.plantTree(new THREE.Vector3(...t.pos), t);
    for (const b of this.G.build.ofType('planter')) this.refreshCrop(b);
  }
}
