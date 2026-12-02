// VOIDBOUND — 이야기 진행, 할 일 안내, 발견 기록, 연구, 먼 섬들
import * as THREE from 'three';
import { RESEARCH } from './items.js';
import { chunkGeometry } from './island.js';
import { glowTex } from './env.js';

export const ACTS = ['Act 1 — The First Clod', 'Act 2 — The First Civilization', 'Act 3 — Other Islands', 'Act 4 — The Crystal\'s Secret', 'Act 5 — The Kingdom'];

const RELICS = [
  { title: 'Carved Relic: Seven Lights', text: 'Seven lights joined by threads. Six strands shine. The seventh — the one nearest the carver\'s thumb — has been scratched out.' },
  { title: 'Carved Relic: The Singers', text: '"We did not make the crystal. We learned to sing to it, and while we sang it held up the world."' },
  { title: 'Carved Relic: Breath', text: '"When the lattice trembles, the Void breathes in. Every thirtieth day it breathes out, and that breath is the storm."' },
  { title: 'Carved Relic: The Seventh Node', text: 'A drawing of an island floating on a crystal root. Two marks: a drop and a seed. Soil and water. Below: "Keeper — none."' },
  { title: 'Carved Relic: The Calling', text: '"A node calls people in, one at a time, from where the storm has torn the world thin — until there are hands enough to keep it."' },
  { title: 'Carved Relic: The Kings', text: 'People around a table, one of them tall and wearing a crystal crown. Below, scratched later by a rougher hand: "Never alone again."' },
];

// 다른 섬들: 사람은 많지만 아카이브가 없어 기술은 우리보다 뒤처져 있다
export const ISLANDS = [
  { id: 'earth',     name: 'The Seventh Node (our island)', element: 'soil and water', color: '#63f0dc', known: true, culture: 'Our settlement.' },
  { id: 'wind',      name: 'Echo Spire',  element: 'wind',   color: '#bfe9ff', dir: 0.6, dist: 340, h: 60,   pop: 240, attitude: 'Friendly',     tech: 'Kites, rope and stacked stone. They hold crystals sacred and do not touch them.', culture: 'Hollow stone towers that sing when the wind passes. A kite is tied to every roof. Many people, but their only tools are bone and stone.' },
  { id: 'fire',      name: 'Emberhold',  element: 'fire',     color: '#ff8a4a', dir: 2.4, dist: 380, h: -20,  pop: 410, attitude: 'Wary',     tech: 'They can beat iron with fire and hammer, but they are always short of water and can only hide from storms.', culture: 'A forge town that glows from within. They call the storm "the Hammer" and have endured more storms unprotected than anyone.' },
  { id: 'ice',       name: 'Stillwater',  element: 'ice',   color: '#9fd8ff', dir: 4.0, dist: 420, h: 30,   pop: 130, attitude: 'Isolated',     tech: 'They carve houses from ice and dry fish. They use even fire sparingly.', culture: 'A frozen lake held in a crystal bowl. No lights, no answer to signals — not yet.' },
  { id: 'nature',    name: 'Greenwood',    element: 'nature',   color: '#7fe08a', dir: 5.2, dist: 360, h: -40,  pop: 520, attitude: 'Friendly',     tech: 'Tree huts and vine bridges. Plenty to eat, but few things they know how to make.', culture: 'The most populous island, covered in grass and trees. Something there grows faster than it should.' },
  { id: 'lightning', name: 'Thunder Ridge',  element: 'lightning',   color: '#c0a8ff', dir: 1.3, dist: 460, h: 90,   pop: 300, attitude: 'Hostile',     tech: 'They fear and worship lightning. They call it down with iron rods but cannot control it.', culture: 'Seen clearly only by storm light. When a storm comes, its crystals blaze — as if they were feeding on it.' },
  { id: 'crystal',   name: 'The Heart',      element: 'Crystal', color: '#ffffff', dir: 3.2, dist: 600, h: -160, pop: 0, hidden: true, attitude: 'Unknown', tech: '', culture: 'Where every thread of the lattice meets.' },
];

export class Story {
  constructor(G) {
    this.G = G; this.log = []; this.relics = 0; this.act = 0; this.islandMeshes = {};
    const seenAny = () => ['dirt', 'wood', 'stone', 'crystal', 'fiber', 'ore', 'rootseed', 'fruit'].some(k => G.flags.seen[k]);
    this.objectives = [
      { id: 'stone', text: 'Set the Weeping Stone on the ground', hint: 'Press <kbd>2</kbd> to select the stone, look at the ground in front of you and <kbd>click</kbd> (later it can also go on pillars or walls)', done: () => G.water.stonePlaced || G.flags.stoneOnce },
      { id: 'drink', text: 'Catch the falling drops and drink', hint: 'Stand right beside the stone and hold <kbd>E</kbd> to catch and drink one drop every 5 seconds', done: () => G.flags.drankDrop, after: 'stone' },
      { id: 'plant', text: 'Plant the seed where the drops fall', hint: 'Select the seed with <kbd>3</kbd>, look at the <b style="color:#7fd0f0">blue ring</b> beside the stone and <kbd>click</kbd>. It only grows where drops reach it', done: () => G.farm.trees.length > 0, after: 'drink' },
      { id: 'gather', text: 'Pick up drifting debris', hint: 'When a ◆ marker reaches the island\'s edge, go up to it and press <kbd>E</kbd>. You need soil, stone and wood', done: seenAny, after: 'plant' },
      { id: 'archive', text: 'Open the Void Archive', hint: '<kbd>Tab</kbd> — shows what you can make from what you have. Double-click an entry to make it', done: () => G.flags.archiveOpened, after: 'gather' },
      { id: 'sprout', text: 'Wait for the seed to sprout', hint: 'If drops are falling on the seed, just leave it. Gather debris meanwhile', done: () => G.farm.trees.some(t => t.stage >= 1), after: 'archive' },
      { id: 'basin', text: 'Make a clay water bowl and collect water', hint: '<kbd>Tab</kbd> → double-click Clay Water Bowl → look at the blue ring and <kbd>click</kbd> → hold <kbd>E</kbd> to finish (3 soil, 1 stone)', done: () => G.flags.built.basin, after: 'archive', show: () => G.flags.seen.dirt && G.flags.seen.stone },
      { id: 'workbench', text: 'Build a workbench', hint: '3 wood, 2 stone. The workbench unlocks building such as walls and floors', done: () => G.flags.built.workbench, show: () => G.flags.seen.wood },
      { id: 'shaper', text: 'Twist cord and make a shaper', hint: '<kbd>Tab</kbd> → Tools. With a shaper you cut trees and build faster', done: () => G.inv.get('shaper') > 0, show: () => G.flags.seen.fiber },
      { id: 'bed', text: 'Make a place to sleep', hint: 'Bedroll: 4 fiber, 1 wood. When it gets dark, press <kbd>E</kbd> at it to sleep', done: () => G.flags.built.bedroll || G.flags.built.bed, show: () => G.flags.seen.fiber },
      { id: 'soil', text: 'Attach a soil foundation to the island\'s edge', hint: '4 soil, 1 crystal shard. Look at the very edge of the island and place it', done: () => G.flags.built.soil, show: () => G.flags.seen.crystal },
      { id: 'rescue', text: 'Someone fell! Help them up', hint: 'Go to the person lying on the glowing sigil and press <kbd>E</kbd>', done: () => G.pop.list.length > 0 && G.pop.list[0].state === 'active', show: () => G.pop.list.length > 0 },
      { id: 'house', text: 'Give every survivor a bed', done: () => G.pop.list.length > 0 && G.pop.beds() >= G.pop.list.length, show: () => G.pop.list.length > 0 },
      { id: 'desk', text: 'Build a research desk and study a relic', done: () => G.flags.built.desk, show: () => G.flags.seen.relic && G.flags.built.workbench },
      { id: 'table', text: 'Build a meeting table before the meeting', done: () => G.flags.built.table, show: () => G.pop.list.length > 0 && G.time.daysUntil(10, 0.33) <= 5 },
      { id: 'storm', text: 'Prepare for the Void Storm', hint: 'A <b>Field Generator</b> (4 stone, 3 crystal shards, 2 cord) makes a barrier 7m around it that blocks lightning', done: () => G.build.count('field') + G.build.count('pylon') + G.build.count('ward') > 0 || G.storm.count > 0, show: () => G.storm.daysUntil <= 12 && G.storm.count === 0 },
      { id: 'farsight', text: 'Research \'Farsight\'', hint: 'Is there something else out there?', done: () => G.flags.research.farsight, show: () => G.storm.count > 0 || G.flags.research.resonance },
      { id: 'levitation', text: 'Research \'Levitation\'', hint: '<kbd>Tab</kbd> → Research. Needs a copper coil, 4 crystal shards and 2 planks. It lets a ship float like the island does', done: () => G.flags.research.levitation, show: () => G.flags.research.farsight },
      { id: 'skiff', text: 'Build a crystal skiff', hint: '<kbd>Tab</kbd> → Crafting → Transport. Fuel it with crystal shards (<kbd>E</kbd> beside it)', done: () => G.flags.built.skiff, show: () => G.flags.research.levitation },
      { id: 'visit', text: 'Fly to another island and meet its chief', hint: 'Board with <kbd>E</kbd>. <kbd>W</kbd><kbd>S</kbd><kbd>A</kbd><kbd>D</kbd> fly, <kbd>Space</kbd>/<kbd>Shift</kbd> up/down. The map (<kbd>Tab</kbd> → The Void) shows where the islands are. Near an island press <kbd>Q</kbd>', done: () => Object.keys(G.flags.visits || {}).length > 0, show: () => G.flags.built.skiff },
      { id: 'trust', text: 'Raise an island\'s trust to 100', hint: 'In the chief\'s window: trade (+10), gift (+15), teach technology (+25), take people home (+10). Residents with the ship also do this by themselves', done: () => Object.values(G.flags.visits || {}).some(v => v.trust >= 100) || Object.keys(G.flags.merged || {}).length > 0, show: () => Object.keys(G.flags.visits || {}).length > 0 },
      { id: 'merge', text: 'Join an island to ours', hint: 'When trust is 100, talk to the chief (<kbd>Q</kbd> from the ship) and choose "Propose joining the two islands into one"', done: () => Object.keys(G.flags.merged || {}).length > 0, show: () => Object.values(G.flags.visits || {}).some(v => v.trust >= 100) },
      { id: 'mergeAll', text: 'Join every island you can find', hint: 'Each joined island brings its people and sends its elements every morning. New islands keep drifting in from the far Void', done: () => false, show: () => Object.keys(G.flags.merged || {}).length > 0 },
    ];
  }
  addTemp(text) { this.objectives.push({ id: 'tmp' + this.objectives.length, text, done: () => this.G.pop.beds() >= this.G.pop.list.length }); }
  addLog(kind, text) { this.log.unshift({ kind, text, day: this.G.time.day }); if (this.log.length > 200) this.log.pop(); }
  activeObjectives() {
    const done = id => { const o = this.objectives.find(x => x.id === id); return o ? (o.fin || o.done()) : true; };
    const out = [];
    for (const o of this.objectives) {
      if (o.fin) continue;
      if (o.after && !done(o.after)) continue;
      if (o.done()) { o.fin = true; this.G.ui.toast(o.text, 'Done', 'gold'); this.G.audio.ui('objective'); this.G.emit('objective', o.id); continue; }
      if (o.show && !o.show()) continue;
      out.push(o);
    }
    return out.slice(0, 4);
  }
  relicFound() {
    const G = this.G, r = RELICS[Math.min(this.relics, RELICS.length - 1)]; this.relics++;
    G.ui.toast(r.text, r.title, 'gold'); this.addLog('story', `${r.title} — ${r.text}`); G.audio.ui('relic');
  }
  // 멀리보기 렌즈가 있으면, 먼 불빛을 3초쯤 바라보는 것으로 그 섬을 찾아낸다
  gazeUpdate() {
    const G = this.G, now = G.time.elapsed, dt = Math.min(0.1, now - (this._gt || now)); this._gt = now;
    this.gaze = null;
    if (!G.inv.get('lens') || G.ui.modal) return;
    const f = G.camera.getWorldDirection(new THREE.Vector3());
    for (const I of ISLANDS) {
      if (I.dir === undefined || I.hidden || G.flags.islands[I.id]) continue;
      const p = new THREE.Vector3(Math.cos(I.dir) * I.dist, I.h, Math.sin(I.dir) * I.dist), ang = f.angleTo(p.clone().sub(G.camera.position).normalize());
      if (ang < 0.13) {
        I._g = (I._g || 0) + dt; this.gaze = { pos: p, k: Math.min(1, I._g / 3) };
        if (I._g >= 3) { this.reveal(I.id); I._g = 0; }
        return;
      } else I._g = Math.max(0, (I._g || 0) - dt);
    }
  }
  update() {
    const G = this.G, d = G.time.day; this.gazeUpdate();
    const sched = [[1, 0.75], [4, 0.4], [9, 0.3], [14, 0.5], [21, 0.4], [26, 0.5]];
    const idx = this.relicsSpawned || 0;
    if (idx < sched.length && (d > sched[idx][0] || (d === sched[idx][0] && G.time.t > sched[idx][1]))) {
      this.relicsSpawned = idx + 1; G.debris.spawn('relic', { story: idx, stay: 9999 });
      G.ui.toast('Something carved is drifting in. It glows like a lantern.', 'Void Archive', 'gold');
    }
    const act = G.flags.research.cartog ? 3 : G.flags.research.farsight ? 2 : (G.pop.list.length >= 3 || G.storm.count > 0) ? 1 : 0;
    if (act > this.act) { this.act = act; G.ui.toast(ACTS[act], 'New chapter', 'gold'); this.addLog('story', ACTS[act]); }
  }
  afterStorm(n) {
    const G = this.G;
    if (n === 1) {
      this.addLog('story', 'During the storm the lattice beneath the Void lit up — hexagons of light without end. Our crystal beat in time with it. The storm is not weather. It is a machine. And it is breaking down.');
      G.ui.toast('The Archive recorded: the lattice below beat in time with our crystal. The storm came from there.', 'Void Archive', 'gold');
      G.flags.latticeSeen = true; G.pop.list.forEach(p => p.remember('storm1', -5));
    } else if (n === 2) this.reveal('lightning');
  }
  buildIslands() {
    for (const I of ISLANDS) this.buildIsland(I);
  }
  buildIsland(I) {
    {
      if (!I.dir || this.islandMeshes[I.id]) return;
      const g = new THREE.Group();
      const m = new THREE.Mesh(chunkGeometry(18, 26, I.dir * 10, { rimNoise: 0.6, seg: 32, rings: 16 }), new THREE.MeshBasicMaterial({ color: new THREE.Color(I.color).multiplyScalar(0.18), transparent: true, opacity: 0, fog: false }));
      g.add(m);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: I.color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      glow.scale.set(70, 70, 1); glow.position.y = 6; g.add(glow);
      g.position.set(Math.cos(I.dir) * I.dist, I.h, Math.sin(I.dir) * I.dist);
      this.G.scene.add(g); this.islandMeshes[I.id] = { g, m, glow, target: 0 };
    }
  }
  reveal(id) {
    const G = this.G, I = ISLANDS.find(x => x.id === id);
    if (!I || G.flags.islands[id]) return;
    G.flags.islands[id] = true;
    G.ui.toast(`${I.name} — island of ${I.element}. ${I.culture}`, 'Island found', 'gold');
    this.addLog('island', `${I.name} (${I.element}, ${I.attitude}). ${I.culture}`); G.audio.ui('relic');
    if (id === 'fire') { setTimeout(() => G.ui.toast('The people of the island of fire know how to make fire. You can now build campfires and torches (Tab → Living & Decor).', 'You learned fire', 'gold'), 2500); this.addLog('discovery', 'Watching the lights of Emberhold, we worked out how to make fire. Campfires and torches.'); G.ui.dirty = true; }
  }
  animateIslands(dt, t) {
    for (const id in this.islandMeshes) {
      const o = this.islandMeshes[id]; o.target = this.G.flags.islands[id] ? 1 : (id === 'crystal' ? 0 : 0.22); // 아직 모르는 섬도 먼 불빛으로는 보인다
      o.m.material.opacity += (o.target * 0.95 - o.m.material.opacity) * dt * 0.3;
      o.glow.material.opacity = o.lit ? 0 : o.m.material.opacity * (0.35 + Math.sin(t * 0.5 + id.length) * 0.1); o.glow.visible = !o.lit; // 가까이서는 큰 빛무리를 끈다
    }
  }
  toJSON() { return { log: this.log, relics: this.relics, relicsSpawned: this.relicsSpawned || 0, act: this.act, fin: this.objectives.filter(o => o.fin).map(o => o.id) }; }
  load(o) { this.log = o.log || []; this.relics = o.relics || 0; this.relicsSpawned = o.relicsSpawned || 0; this.act = o.act || 0; (o.fin || []).forEach(id => { const x = this.objectives.find(q => q.id === id); if (x) x.fin = true; }); }
}

export class Research {
  constructor(G) { this.G = G; this.current = null; this.points = 0; }
  available() { const f = this.G.flags.research; return RESEARCH.filter(r => !f[r.id] && r.req.every(q => f[q])); }
  start(id) {
    const G = this.G, r = RESEARCH.find(x => x.id === id);
    if (!r || this.current) return false;
    if (!G.build.count('desk')) { G.ui.toast('You need a research desk.', 'Research', 'red'); return false; }
    if (!G.inv.take(r.cost)) { G.ui.toast('Not enough materials to start this research.', 'Research', 'red'); return false; }
    this.current = r; this.points = 0; G.ui.toast(`Started researching ${r.name}. Hold E at the research desk.`, 'Research');
    G.emit('researchStart', r); return true;
  }
  progress() { return this.current ? this.points / this.current.pts : 0; }
  work(pts) { if (!this.current) return; this.points += pts; if (this.points >= this.current.pts) this.complete(); }
  complete() {
    const G = this.G, r = this.current; this.current = null; this.points = 0;
    G.flags.research[r.id] = true;
    G.ui.toast(r.desc, `Research complete: ${r.name}`, 'gold'); G.story.addLog('research', `${r.name}: ${r.desc}`); G.audio.ui('objective');
    if (r.id === 'resonance') G.story.addLog('discovery', 'The crystal does not merely make things float. It holds a field shaped like the lattice below — as if each island were a cell of something vast.');
    if (r.id === 'farsight') G.story.reveal('wind');
    if (r.id === 'cartog') ['fire', 'ice', 'nature'].forEach((id, i) => setTimeout(() => G.story.reveal(id), 1500 * i));
    G.emit('researchDone', r);
  }
  toJSON() { return { cur: this.current && this.current.id, pts: this.points }; }
  load(o) { this.current = o.cur ? RESEARCH.find(r => r.id === o.cur) : null; this.points = o.pts || 0; }
}
