// VOIDBOUND — survivors: arrivals, needs, jobs, relationships, and dialogue built from their state
import * as THREE from 'three';
import { Characters, lookFromSeed } from './characters.js';
import { angDiff, PIECES } from './building.js';
import { ITEMS } from './items.js';
import { DB, gateOK } from './recipes.js';

// 주민이 스스로 짓는 오두막: 바닥 → 벽 셋 → 외쪽지붕 → 사다리  [종류, 크기, 옆, 위, 앞, 돌림]
const HUT = [['floor', { w: 2.6, d: 2.6, h: 0.12 }, 0, 0, 0, 0], ['wall', { w: 2.6, h: 2.2 }, 0, 0.12, -1.2, 0], ['wall', { w: 2.4, h: 2.2 }, -1.2, 0.12, 0, Math.PI / 2], ['wall', { w: 2.4, h: 2.2 }, 1.2, 0.12, 0, Math.PI / 2], ['lean', { w: 2.8, d: 2.6, h: 0.5 }, 0, 2.32, 0, 0], ['ladder', { h: 2.4 }, 1.5, 0, 0.4, Math.PI / 2]];

export const ROLES = { auto: 'Decides for self', gatherer: 'Gatherer', farmer: 'Farmer', builder: 'Builder', water: 'Water Keeper', researcher: 'Researcher', warden: 'Warden' };

// 처음 다섯 생존자 — 저마다 사연이 있는 사람들
const ORIGINALS = [
  { name: 'Mira Solen', kind: 'female', scale: 1.0, tint: { top: 0x5a8aa6, bottom: 0x2d3a48, hair: 0x3a2418 }, look: { pants: 0x2f7f86, top: 0xd8d0c0, scarf: 0xe0b86a, pack: true, packColor: 0x4a5a6a, build: 0.96 }, prof: 'Hydrologist', pref: 'water', pouch: { crystal: 1, cord: 1 }, voice: 'precise',
    traits: { optimism: .55, caution: .5, curiosity: .85, sociability: .55, diligence: .85 },
    story: ['I was surveying groundwater under a dry valley. The sky turned the colour of a bruise, and the ground just… let go.', 'That stone of yours makes no sense. Water doesn\'t come from nowhere. So it\'s coming from somewhere.', 'I dream of rain falling upward. Into the lattice. Into the light.'] },
  { name: 'Tomas Varga', kind: 'male', scale: 1.02, tint: { top: 0x7a6a48, bottom: 0x40342a, hair: 0x6a5a48 }, look: { hat: 'brim', hatColor: 0xc8a860, beard: true, hair: 0x8a8a8a, skin: 0xe8c8a8, scarf: 0x9c4a3a, build: 1.12 }, prof: 'Farmer', pref: 'farmer', pouch: { rootseed: 3, fruit: 2 }, voice: 'warm',
    traits: { optimism: .8, caution: .4, curiosity: .45, sociability: .85, diligence: .75 },
    story: ['Forty harvests off the same hill. Then the storm took the barn, the hill, and me.', 'Soil is soil, even out here. Feed it and it feeds you. That much I trust.', 'My daughter would be about your age. I just hope she landed somewhere soft.'] },
  { name: 'Kael Oduya', kind: 'soldier', scale: 0.98, tint: { top: 0x8a8a7a }, look: { cloak: 0x5a2a2a, build: 1.0 }, prof: 'Guard', pref: 'warden', pouch: { ore: 2, stone: 2 }, voice: 'terse',
    traits: { optimism: .3, caution: .9, curiosity: .3, sociability: .35, diligence: .9 },
    story: ['Border patrol. Night shift. Lightning struck that didn\'t come from any cloud.', 'The armour stays on. Don\'t ask.', 'That crystal is a weapon or a lock. Either way, I don\'t like the hum.'] },
  { name: 'Ines Halloran', kind: 'female', scale: 0.97, tint: { top: 0x7a4a7a, bottom: 0x2a2a3a, hair: 0x1a1414 }, look: { pants: 0x5a3a8a, top: 0x303038, cloak: 0x6a4a7a, build: 0.9 }, prof: 'Archivist', pref: 'researcher', pouch: { relic: 1, fiber: 2 }, voice: 'curious',
    traits: { optimism: .6, caution: .35, curiosity: .95, sociability: .5, diligence: .6 },
    story: ['I sorted old letters at a museum. A few of them described storms like this one.', 'That Archive device — may I look for a second? No? Later, then. The border pattern matches the relics.', 'Seven lights, seven nodes. We\'re one of them. I\'m almost certain.'] },
  { name: 'Bram Holt', kind: 'male', scale: 1.06, tint: { top: 0x8a4a2a, bottom: 0x3a3028, hair: 0x2a1a10 }, look: { hat: 'cap', hatColor: 0x6a3a2a, beard: true, hair: 0x2a1a10, skin: 0x9a6a48, pack: true, accent: 0xb08458, build: 1.18 }, prof: 'Carpenter', pref: 'builder', pouch: { plank: 4, wood: 2 }, voice: 'gruff',
    traits: { optimism: .5, caution: .55, curiosity: .4, sociability: .6, diligence: .95 },
    story: ['I was roofing a church when the bell rang by itself. Then I fell, bell and all.', 'Give me timber and a level. I\'ll raise the walls.', 'That relic — somebody made it. Somebody makes everything. Where did they all go?'] },
];
const FIRST = ['Ada', 'Ilya', 'Nur', 'Sefa', 'Oren', 'Rio', 'Maren', 'Theo', 'Yara', 'Juno', 'Ravi', 'Esme', 'Dario', 'Hana', 'Fell', 'Suri', 'Vic', 'Wren', 'Kato', 'Lumi'];
const LAST = ['Aden', 'Brisk', 'Calder', 'Dunmore', 'Eque', 'Faro', 'Grell', 'Hask', 'Ivers', 'Joss', 'Kettle', 'Lorne', 'Mabry', 'Nakano', 'Osk', 'Pryce', 'Quell', 'Rook', 'Sato', 'Tamsin'];
const PROFS = [['Masonry', 'builder'], ['Cook', 'farmer'], ['Herbalist', 'farmer'], ['Sailor', 'gatherer'], ['Miner', 'gatherer'], ['Teacher', 'researcher'], ['Engineer', 'researcher'], ['Sentry', 'warden'], ['Potter', 'water'], ['Blacksmith', 'builder']];
const VOICES = ['precise', 'warm', 'terse', 'curious', 'gruff'];

// 말투별 대사
const V = {
  precise: { hi: ['Good to see you.', 'A moment, if you have time.', 'Hello.'], ok: 'No problems. Thank you for asking.', bad: 'Honestly, not great.', yes: 'Understood. I\'ll start right away.', bye: 'Take care out there.' },
  warm:    { hi: ['Here\'s our leader!', 'Ah, lovely to see you.', 'Come and sit a while.'], ok: 'Nothing to complain about. Well, I could, but I won\'t.', bad: 'I\'ve had better days.', yes: 'Gladly. Leave it to me.', bye: 'Mind the edge.' },
  terse:   { hi: ['Leader.', 'What is it.', 'What.'], ok: 'Fine.', bad: 'Bad.', yes: 'On it.', bye: 'Stay sharp.' },
  curious: { hi: ['Oh! I was hoping you\'d come by.', 'Did you see the crystal today?', 'Hi, hello.'], ok: 'Honestly? I\'m dying of curiosity. And I\'m fine.', bad: 'I\'m frazzled. And hungry. Mostly hungry.', yes: 'Ooh, that sounds fun. Sure.', bye: 'Tell me if you find anything strange!' },
  gruff:   { hi: ['Hm. It\'s you.', 'Boss.', 'Make it short. I\'ve got work.'], ok: 'Still standing.', bad: 'It\'s rough. Won\'t lie.', yes: 'Yeah. Fine. I\'ll do it.', bye: 'Off you go.' },
};
const NEED_LINES = {
  thirst: { precise: 'I\'m dehydrated. We need to store water, not just make it.', warm: 'I\'d trade my boots for a cup of water.', terse: 'Need water.', curious: 'My tongue feels like paper. Is the bowl empty?', gruff: 'Throat\'s dry as sawdust.' },
  hunger: { precise: 'I haven\'t eaten properly. The stores are thin.', warm: 'My stomach\'s been singing all day. Any pears left?', terse: 'Hungry.', curious: 'I keep thinking about bread. Real bread.', gruff: 'Can\'t swing a hammer on an empty stomach.' },
  energy: { precise: 'I need to sleep. Somewhere flat.', warm: 'These old bones want a bed.', terse: 'Tired.', curious: 'I\'ve been awake so long the dust looks like letters.', gruff: 'I\'ll fall asleep standing.' },
  bed:    { precise: 'I\'m still sleeping on bare ground. I\'d like a bed.', warm: 'If there\'s fiber to spare, just one bed. The ground is cold.', terse: 'Nowhere to sleep.', curious: 'Is there a bed for me? I keep getting dirt in my ears.', gruff: 'Give me a bed and I\'ll build you a house.' },
};
const CONCERNS = {
  water:  { precise: '{water} drops stored. At this rate that\'s about {waterDays} days.', warm: 'I\'m worried about water. We only have {water} drops.', terse: 'Short on water.', curious: 'Have you thought about catching the mist? That must be water too.', gruff: 'The water bowl\'s at the bottom.' },
  food:   { precise: '{food} food. That\'s {foodDays} days.', warm: 'We need more planters. {food} meals won\'t last.', terse: 'Short on food.', curious: 'Would glowroot grow faster next to the crystal?', gruff: 'Everyone\'s stomach will be growling soon.' },
  housing:{ precise: '{pop} people and {beds} beds. The sums don\'t work.', warm: 'Everyone needs a place to sleep. Beds, walls, a roof.', terse: 'We need beds.', curious: 'People keep falling in — where will they all sleep?', gruff: 'Not enough beds. Give me wood and I\'ll fix that.' },
  storm:  { precise: '{stormDays} days to the storm. Island stability {stab}%.', warm: 'That storm comes in {stormDays} days. I can\'t settle.', terse: 'Storm in {stormDays} days. Pylon.', curious: 'The storm is tied to the crystal. We have {stormDays} days to work it out.', gruff: 'Storm in {stormDays} days. Walls don\'t stop lightning.' },
  research:{ precise: 'We need to research. The relics are a manual we can\'t read yet.', warm: 'Ines says the answer is in those carvings.', terse: 'Know your enemy. Research.', curious: 'With a desk — no, with more time — I think the relics would open up.', gruff: 'Reading won\'t stop the roof leaking. Well, it might help.' },
  fine:   { precise: 'Things are stable. Stable is good.', warm: 'You know, it\'s rather beautiful here.', terse: 'Quiet. Good.', curious: 'Have you ever just watched the dust drift? It draws patterns.', gruff: 'Not bad. Not bad at all.' },
};

let NID = 1;
export class NPC {
  constructor(pop, spec, data = {}) {
    this.pop = pop; this.G = pop.G;
    Object.assign(this, { id: NID++, name: spec.name, kind: spec.kind, prof: spec.prof, pref: spec.pref, voice: spec.voice, traits: spec.traits, story: spec.story || [], tint: spec.tint, scale: spec.scale || 1 });
    this.role = 'auto'; this.state = 'falling';
    this.needs = { thirst: 80, hunger: 80, energy: 80, mood: 60 };
    this.approval = 55; this.rel = {}; this.mem = []; this.storyIdx = 0; this.talkedDay = 0;
    this.pos = new THREE.Vector3(); this.yaw = 0; this.task = null; this.path = null; this.stuck = 0;
    this.bucket = false; this.bucketWater = 0; this.carry = 0; this.say = null; this.sayT = 0;
    this.bedId = null; this.decideT = Math.random();
    this.pouch = Object.assign({}, spec.pouch || {}); // 저마다 지니고 다니는 물건
    Object.assign(this, data);
    NID = Math.max(NID, this.id + 1);
    this.look = spec.look || lookFromSeed(this.id * 7.31 + this.name.length, this.kind);
    this.anim = Characters.create(this.kind, { tint: this.tint, look: this.look, scale: this.scale, look: this.look });
    this.G.scene.add(this.anim.object);
    this.bucketMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.2, 10, 1, true), new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: 0.9, side: THREE.DoubleSide }));
    this.bucketMesh.visible = false; this.G.scene.add(this.bucketMesh);
  }
  get role_() { return this.role === 'auto' ? (this.autoRole || this.pref) : this.role; }
  get roleName() { return this.role === 'auto' ? `${ROLES[this.role_] || this.role_} (self-chosen)` : ROLES[this.role]; }
  remember(key, mood) { this.mem.unshift({ key, mood, day: this.G.time.day }); if (this.mem.length > 12) this.mem.pop(); this.needs.mood = clamp(this.needs.mood + mood * 0.5); }
  speak(text, dur = 4) { this.say = text; this.sayT = dur; }
  // ---- decision making --------------------------------------------------------
  decide() {
    const G = this.G, N = this.needs, T = G.time, B = G.build;
    if (G.meeting.active) return;
    if (G.storm.active) {
      const shelter = B.nearest(this.pos, ['bed', 'bedroll', 'crate', 'table', 'workbench', 'desk'], p => p.sheltered);
      if (this.role_ === 'warden' && B.count('pylon') + B.count('ward') + B.count('field')) { const py = B.nearest(this.pos, ['pylon', 'ward', 'field']); return this.setTask('maintain', py.spots()[0].p, py); }
      return this.setTask('shelter', shelter ? shelter.pos.clone().add(new THREE.Vector3(0.6, 0, 0.6)) : G.island.arrival.clone().add(new THREE.Vector3(0.6, 0, -0.4)));
    }
    if (N.thirst < 32 && G.water.total() >= 3) { const b = B.nearest(this.pos, ['basin', 'cistern', 'tank'], p => p.data.water >= 3); if (b) return this.setTask('drink', b.pos, b); }
    if (N.hunger < 34 && G.inv.food() > 0) return this.setTask('eat', this.pos.clone());
    if (T.isNight && N.energy < 75 || N.energy < 15) {
      let bed = this.bedId ? B.pieces.find(p => p.id === this.bedId && p.complete) : null;
      if (!bed) { bed = B.nearest(this.pos, ['bed', 'bedroll'], p => !this.pop.list.some(o => o !== this && o.bedId === p.id)); if (bed) this.bedId = bed.id; }
      if (bed) return this.setTask('sleep', bed.spots()[0].p, bed);
      return this.setTask('sleep', this.groundSpot(), null);
    }
    if (this.task && this.task.kind === 'craft') return; // 만드는 중에는 끝까지 한다
    if (this.pop.autoMake && this.tryMake()) return;
    if (G.flight && this.pop.autoMake && G.flight.wantEnvoy(this)) return;
    const P = G.player;
    if (!G.ui.modal && !(G.flight && G.flight.ship) && P.pos.distanceTo(this.pos) < 12 && G.time.elapsed > (this.pop.nextGreet || 0) && G.time.elapsed - (this.talkedPlayerT || -999) > 200 && Math.random() < 0.06 + this.traits.sociability * 0.08) {
      this.pop.nextGreet = G.time.elapsed + 35; this.talkedPlayerT = G.time.elapsed;
      return this.setTask('talkto', P.pos, P);
    }
    // work
    const r = this.role_;
    const tryRole = role => {
      switch (role) {
        case 'builder': { const site = this.nearestSite(); if (site) return this.setTask('build', this.edgeSafe(site.pos), site); return false; }
        case 'gatherer': { const d = G.debris.list.filter(x => x.phase === 'orbit' && (!x.claimed || x.claimed === this)).sort((a, b) => a.obj.position.distanceTo(this.pos) - b.obj.position.distanceTo(this.pos))[0];
          if (d) { d.claimed = this; return this.setTask('gather', this.edgeSafe(d.obj.position), d); } return false; }
        case 'farmer': {
          const ripe = B.ofType('planter').find(p => p.complete && G.farm.ripeIn(p)); if (ripe) return this.setTask('harvest', ripe.pos, ripe);
          const tree = G.farm.trees.find(t => t.mature && t.fruit > 1); if (tree) return this.setTask('pick', tree.pos, tree);
          const pl = B.ofType('planter').find(p => p.complete && G.inv.get('rootseed') > 0 && G.farm.slots(p).some(x => !x)); if (pl) return this.setTask('plant', pl.pos, pl);
          // 배 씨앗 심기: 나무가 모자라면 빈 흙에 직접 심는다 (씨앗 하나는 남겨 둔다)
          if (this.pop.autoMake && G.inv.get('seed') > 1 && G.farm.trees.length < 2 + Math.floor(this.pop.list.length / 2) && G.time.elapsed > (this.pop.nextSow || 0)) {
            const sp = this.treeSpot(); this.pop.nextSow = G.time.elapsed + 40;
            if (sp) return this.setTask('sow', this.edgeSafe(sp), null, { spot: sp });
          }
          if (G.water.total() >= 3) {
            const dry = B.ofType('planter').find(p => p.complete && G.farm.slots(p).some(x => x && x.stage < 3) && (p.data.moisture || 0) < 3);
            const dryT = G.farm.trees.find(t => t.moisture < 0.5 && !t.chopped);
            const tgt = dry || dryT;
            if (tgt) { const b = B.nearest(this.pos, ['basin', 'cistern', 'tank'], p => p.data.water >= 3); if (b) return this.setTask('fetch', b.pos, b, { then: tgt }); }
          }
          return false;
        }
        case 'water': {
          // 물을 부을 그릇이 있을 때만 돌 옆에서 받는다 (그릇이 없으면 씨앗에 갈 물을 가로채지 않는다)
          if (G.water.stonePlaced && !this.stoneFeedsBasin() && B.nearest(this.pos, ['basin', 'cistern', 'tank'], p => p.data.water < p.def.cap - 4)) {
            if (this.bucketWater >= 4) { const b = B.nearest(this.pos, ['basin', 'cistern', 'tank'], p => p.data.water < p.def.cap - 4); if (b) return this.setTask('pour', b.pos, b); }
            return this.setTask('catch', G.water.stone.position.clone().add(new THREE.Vector3(0.35, 0, 0.35)));
          }
          return false;
        }
        case 'researcher': { const desk = B.nearest(this.pos, ['desk'], p => p.complete);
          if (desk && !G.research.current && this.pop.autoMake && r === 'researcher') { // 아무 연구도 안 하고 있으면 재료가 넉넉한 것부터 스스로 시작한다
            const nx = G.research.available().find(x => this.spare(x.cost));
            if (nx && G.research.start(nx.id)) { this.speak(`I'll start researching ${nx.name}.`, 4); this.pop.news(`${this.name.split(' ')[0]} started researching ${nx.name}.`); }
          }
          if (desk && G.research.current) return this.setTask('research', desk.spots()[0].p, desk); return false; }
        case 'warden': {
          const py = B.nearest(this.pos, ['pylon', 'ward', 'field']); if (py && G.island.stability < 98) return this.setTask('maintain', py.spots()[0].p, py);
          return false;
        }
      }
      return false;
    };
    if (tryRole(r)) return;
    // fall back: whatever is useful, in priority order
    const order = Object.keys(G.prio).sort((a, b) => G.prio[b] - G.prio[a]);
    for (const x of order) if (x !== r && tryRole(x)) return;
    // social / idle
    const friend = this.pop.list.find(o => o !== this && o.state === 'active' && o.task && ['idle', 'chat'].includes(o.task.kind) && o.pos.distanceTo(this.pos) < 12 && !o.onShip);
    if (friend && Math.random() < 0.25 + this.traits.sociability * 0.6) return this.setTask('chat', friend.pos.clone().lerp(this.pos, 0.6), friend);
    this.setTask('idle', this.wanderSpot());
  }
  // 스스로 판단해서 만들기: 정착지에 필요한 것을 창고 재료로 직접 짓거나 제작한다 (재료를 바닥까지 쓰지는 않는다)
  tryMake() {
    const G = this.G, B = G.build, inv = G.inv, pop = this.pop;
    if (G.time.elapsed < (pop.nextMake || 0) || this.task && this.task.kind === 'craft') return false;
    const spare = cost => this.spare(cost);
    const can = type => B.unlocked(type) && spare(B.cost(type, null, PIECES[type].dims));
    // cord is needed by almost everything (field generator, tools): keep a few twisted before anything else
    if (G.flags.seen.fiber && inv.get('cord') < 4 && inv.get('fiber') >= 6) { pop.nextMake = G.time.elapsed + 12; return this.setTask('craft', this.pos.clone(), null, { make: { in: { fiber: 3 }, out: { cord: 1 } } }); }
    if (!B.sites().length) {
      let want = null, pos = null;
      const treeAtDrip = G.water.dripPoint && G.farm.trees.some(t => t.pos.distanceTo(G.water.dripPoint) < 0.6);
      if (!this.bedId && pop.beds() < pop.list.length && can('bedroll')) want = 'bedroll';
      else if (!B.count('basin', false) && !B.count('cistern', false) && G.water.stonePlaced && !treeAtDrip && can('basin')) { want = 'basin'; pos = G.water.dripPoint.clone(); }
      else if (!B.count('workbench', false) && can('workbench')) want = 'workbench';
      else if ((G.storm.daysUntil <= 12 || G.island.stability < 72) && !B.count('field', false) && can('field')) want = 'field'; // 폭풍이 다가오거나 섬이 흔들리면 방벽부터
      else if ((this.role_ === 'farmer' || pop.stats().foodDays < 3) && B.count('planter', false) < Math.ceil((pop.list.length + 1) / 2) && can('planter')) want = 'planter';
      else if (!B.count('desk', false) && inv.get('relic') >= 1 && can('desk')) want = 'desk';
      else if (!B.count('table', false) && pop.list.length >= 2 && G.time.daysUntil(10, 0.33) <= 4 && can('table')) want = 'table';
      else if (G.time.isNight && !B.count('lantern', false) && can('lantern')) want = 'lantern';
      // 물 모으는 장치: 마시는 양보다 생산이 적으면 빗물받이·응결기를 짓고, 그 밑에 물그릇을 받친다
      const st = pop.stats(), short = st.supply < st.drinkPerDay * 1.25;
      if (!want || want === 'lantern' || (short && want === 'planter')) {
        const ct = B.ofType('catcher', 'condenser', 'spring', 'wellspring'), basins = B.ofType('basin', 'cistern', 'tank');
        const lone = ct.find(c => !basins.some(b => Math.hypot(b.pos.x - c.pos.x, b.pos.z - c.pos.z) < 0.6));
        if (lone && (can('tank') || can('cistern') || can('basin'))) { want = can('tank') ? 'tank' : can('cistern') ? 'cistern' : 'basin'; pos = lone.pos.clone(); }
        else if (!lone && short && can('wellspring')) { want = 'wellspring'; pos = null; }
        else if (!lone && short && can('spring')) { want = 'spring'; pos = null; }
        else if (!lone && short && can('condenser')) { want = 'condenser'; pos = null; }
        else if (!lone && (short || ct.length < 1 + Math.floor(pop.list.length / 3)) && ct.length < 3 + pop.list.length && can('catcher')) { want = 'catcher'; pos = null; }
      }
      // 음식이 모자라면 음식이 저절로 나오는 장치를 짓는다
      if (!want && st.foodDays < 2.5 && B.count('mushbox', false) + B.count('algae', false) + B.count('greenhouse', false) < 2 + Math.floor(pop.list.length / 2)) {
        for (const k of ['greenhouse', 'algae', 'mushbox']) if (can(k)) { want = k; pos = null; break; }
      }
      // 지을 자리가 없으면 먼저 땅을 넓힌다
      let cramped = false;
      if (want && !pos) { pos = this.findSpot(); if (!pos) { cramped = true; want = null; } }
      // 땅 넓히기: 사람이 늘거나 자리가 모자라면 섬 가장자리에 흙 지반을 붙인다
      if (!want && (cramped || B.count('soil', false) < Math.min(14, 1 + pop.list.length * 1.5)) && (this.role_ === 'builder' || this.role_ === 'gatherer' || this.role_ === 'farmer' || pop.list.length >= 2) && can('soil') && inv.get('dirt') >= 4 + 10) {
        const ep = this.edgeSpot();
        if (ep) {
          const d = PIECES.soil; inv.take(B.cost('soil', null, d.dims));
          const p = B.add('soil', null, Object.assign({}, d.dims), ep, Math.random() * 6.28, 0, 0.02);
          pop.nextMake = G.time.elapsed + 25;
          this.speak({ precise: 'We\'re short of land. I\'ll widen the edge.', warm: 'We need more room for fields. I\'ll add some ground.', terse: 'Expanding the land.', curious: 'I\'m going to grow the island!', gruff: 'Not enough ground. Adding some.' }[this.voice], 5);
          G.ui.toast(`${this.name.split(' ')[0]} started attaching a soil foundation to the island's edge.`, 'Residents build by themselves');
          G.log('npc', `${this.name} began expanding the island.`); this.lastDone = 'I\'m attaching soil to the island\'s edge'; pop.news(`${this.name.split(' ')[0]} is expanding the island.`);
          return this.setTask('build', this.edgeSafe(p.pos), p);
        }
      }
      if (!want && this.hutStep()) return true;
      if (want) {
        pos = pos || this.findSpot(); if (!pos) return false;
        const d = PIECES[want]; inv.take(B.cost(want, null, d.dims));
        const p = B.add(want, null, Object.assign({}, d.dims || {}), pos, Math.random() * 6.28, 0, 0.02);
        pop.nextMake = G.time.elapsed + 30;
        const first = this.name.split(' ')[0];
        this.speak({ precise: `We need a ${d.name}. I'll build it.`, warm: `Time to put down a ${d.name}.`, terse: `${d.name}. Building.`, curious: `I'll try making a ${d.name}!`, gruff: `${d.name}. I've got it.` }[this.voice], 5);
        G.ui.toast(`${first} started building a ${d.name} from stored materials.`, 'Residents build by themselves');
        G.log('npc', `${this.name} started building a ${d.name} on their own.`); this.lastDone = `I'm building a ${d.name}`; pop.news(`${this.name.split(' ')[0]} has started building a ${d.name}.`);
        return this.setTask('build', this.edgeSafe(p.pos), p);
      }
    }
    // 눈물의 돌 깨우기: 다음 단계의 재료가 넉넉하면 돌에 가서 직접 한다
    const up = DB.find(e => e.effect === 'stone' && e.level === (G.water.level || 1) + 1);
    if (up && G.water.stonePlaced && gateOK(G, up) && spare(up.in) && (B.count('field', false) || inv.get('crystal') >= (up.in.crystal || 0) + 5)) {
      pop.nextMake = G.time.elapsed + 25;
      return this.setTask('craft', this.edgeSafe(G.water.stone.position.clone().add(new THREE.Vector3(0.5, 0, 0.4))), null, { make: { in: up.in, out: {} }, stoneLevel: up.level });
    }
    // 원소 가공: 다른 섬에서 얻은 원소로 섬 전체를 좋게 만드는 것들 (금 접점, 납 차폐, 은 필터, 비료…)
    for (const e of DB.filter(x => x.cat === 'elements').sort((a, b) => !!b.effect - !!a.effect)) {
      if (e.cat !== 'elements' || e.id === 'heartup' || !gateOK(G, e) || !spare(e.in)) continue;
      if (e.effect === 'flag' && (e.max ? (G.flags[e.flag] || 0) >= e.max : G.flags[e.flag])) continue;
      if (e.effect === 'fert' && (G.flags.fertUntil > G.time.day || !(B.count('planter') + G.farm.trees.length))) continue;
      if (!e.effect && (e.station && !B.count(e.station) || inv.get(Object.keys(e.out)[0]) >= 4)) continue;
      const st = e.station ? B.nearest(this.pos, [e.station]) : null;
      pop.nextMake = G.time.elapsed + 20;
      return this.setTask('craft', st ? st.spots()[0].p : this.pos.clone(), st, { make: { in: e.in, out: e.out || {} }, elem: e });
    }
    // 자기장 발생기 충전, 비행선 연료 채우기: 남는 크리스털로
    const lowF = B.ofType('field').find(p => p.complete && p.data.charge < (G.storm.daysUntil <= 2 || G.storm.active ? 85 : 50));
    if (lowF && spare({ crystal: 1 })) { pop.nextMake = G.time.elapsed + 15; return this.setTask('craft', this.edgeSafe(lowF.spots()[0].p), lowF, { make: { in: { crystal: 1 }, out: {} }, charge: lowF }); }
    const lowS = B.ofType('skiff').find(p => p.complete && (p.data.fuel ?? 100) < 60 && !(G.flight && (G.flight.ship === p || (G.flight.auto && G.flight.auto.ship === p))));
    if (lowS && spare({ crystal: 1 })) { pop.nextMake = G.time.elapsed + 15; return this.setTask('craft', this.edgeSafe(lowS.pos), lowS, { make: { in: { crystal: 1 }, out: {} }, refuel: lowS }); }
    // 자기장 강화: 폭풍이 가까우면 수호자·건축가가 남는 재료로 방벽을 넓힌다
    if ((this.pref === 'warden' || this.pref === 'builder' || G.storm.daysUntil <= 6) && G.storm.daysUntil <= 12) {
      const fp = B.ofType('field').filter(p => p.complete && (p.data.lvl || 1) < 4).sort((a, b) => (a.data.lvl || 1) - (b.data.lvl || 1))[0];
      const fu = fp && DB.find(e => e.effect === 'field' && e.level === (fp.data.lvl || 1) + 1);
      if (fu && gateOK(G, fu) && spare(fu.in)) { pop.nextMake = G.time.elapsed + 30; return this.setTask('craft', this.edgeSafe(fp.spots()[0].p), fp, { make: { in: fu.in, out: {} }, fieldLevel: fu.level }); }
    }
    // 간단한 제작: 끈은 손으로, 판자는 작업대에서
    const wb = B.nearest(this.pos, ['workbench']);
    if (G.flags.seen.fiber && inv.get('cord') < 4 && inv.get('fiber') >= 12) { pop.nextMake = G.time.elapsed + 20; return this.setTask('craft', this.pos.clone(), null, { make: { in: { fiber: 3 }, out: { cord: 1 } } }); }
    if (wb && inv.get('plank') < 4 && inv.get('wood') >= 5) { pop.nextMake = G.time.elapsed + 20; return this.setTask('craft', wb.spots()[0].p, wb, { make: { in: { wood: 1 }, out: { plank: 2 } } }); }
    return false;
  }
  // 나무 심을 자리: 맨흙이고, 다른 나무·건물과 떨어져 있고, 가장자리가 아닌 곳
  treeSpot() {
    const G = this.G, c = G.island.arrival;
    for (let k = 0; k < 24; k++) {
      const a = Math.random() * Math.PI * 2, r = 1.2 + Math.random() * 9, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
      const y = G.world.groundY(x, z, c.y + 4); if (y === null || y === undefined || !this.safeAt(x, z)) continue;
      const p = new THREE.Vector3(x, y, z);
      if (G.water.dripPoint && p.distanceTo(G.water.dripPoint) < 0.9) continue; // 물방울 자리는 비워 둔다
      if (!G.farm.canPlantTree(p)) return p;
    }
    return null;
  }
  // 섬 가장자리 바로 바깥: 흙 지반을 붙일 자리
  edgeSpot() {
    const G = this.G, W = G.world, c = G.island.arrival;
    for (let k = 0; k < 16; k++) {
      const a = Math.random() * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
      let r = 0.5; while (r < 60 && W.ground(c.x + dx * r, c.y + 3, c.z + dz * r, 8)) r += 0.25;
      if (r >= 60 || r < 1) continue;
      const gy = W.groundY(c.x + dx * (r - 0.5), c.z + dz * (r - 0.5), c.y + 3); if (gy === null) continue;
      const p = new THREE.Vector3(c.x + dx * (r + 0.4), gy, c.z + dz * (r + 0.4));
      if (G.build.pieces.some(q => q.type === 'soil' && !q.complete && q.pos.distanceTo(p) < 2.5)) continue;
      return p;
    }
    return null;
  }
  spare(cost) { const G = this.G; return Object.entries(cost).every(([k, v]) => (k === 'water' ? G.water.total() : G.inv.get(k)) >= v + 2); }
  // 오두막을 한 조각씩 놓아 간다
  hutStep() {
    const G = this.G, B = G.build, pop = this.pop;
    if (!G.flags.built.workbench) return false;
    if (!pop.hut) { const o = this.findSpot(1.6); if (!o) return false; pop.hut = { o: o.toArray(), yaw: Math.random() * 6.28, step: 0 }; }
    const H = pop.hut; if (H.step >= HUT.length) return false;
    const [type, dims, lx, ly, lz, dy] = HUT[H.step];
    if (!B.unlocked(type)) return false;
    const mat = PIECES[type].mats ? ['wood', 'dirt'].find(m => this.spare(B.cost(type, m, dims))) : null;
    if (PIECES[type].mats ? !mat : !this.spare(B.cost(type, null, dims))) return false;
    const c = Math.cos(H.yaw), s = Math.sin(H.yaw);
    const pos = new THREE.Vector3(H.o[0] + lx * c + lz * s, H.o[1] + ly, H.o[2] - lx * s + lz * c);
    G.inv.take(B.cost(type, mat, dims));
    const p = B.add(type, mat, Object.assign({}, dims), pos, H.yaw + dy, 0, 0.02);
    if (H.step === 0) { G.ui.toast(`${this.name.split(' ')[0]} started building a hut: floor, walls, roof, then ladder.`, 'Residents build by themselves', 'gold'); G.log('npc', `${this.name} started building a hut on their own.`); }
    this.speak({ precise: `Next is the ${PIECES[type].name}.`, warm: `Time for the ${PIECES[type].name}.`, terse: `${PIECES[type].name}.`, curious: `Now the ${PIECES[type].name}!`, gruff: `${PIECES[type].name} next.` }[this.voice], 4);
    H.step++; pop.nextMake = G.time.elapsed + 10;
    return this.setTask('build', this.edgeSafe(p.pos), p);
  }
  findSpot(clear = 0) {
    const G = this.G;
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * 6.28, d = 0.5 + Math.random() * 5.5, x = Math.cos(a) * d, z = Math.sin(a) * d, y = G.world.groundY(x, z, 3);
      if (y === null || !this.safeAt(x, z)) continue;
      if (clear && [[1, 1], [1, -1], [-1, 1], [-1, -1]].some(([a2, b2]) => { const gy = G.world.groundY(x + a2 * clear, z + b2 * clear, 3); return gy === null || Math.abs(gy - y) > 0.35; })) continue;
      const p = new THREE.Vector3(x, y, z);
      if (G.build.pieces.some(q => q.type !== 'soil' && q.type !== 'foundation' && q.type !== 'floor' && q.pos.distanceTo(p) < 1.7 + clear)) continue;
      if (G.farm.trees.some(t => t.pos.distanceTo(p) < 1.3) || p.distanceTo(G.island.arrival) < 1.3) continue;
      if (G.water.stonePlaced && (G.water.stone.position.distanceTo(p) < 1.1 || G.water.dripPoint.distanceTo(p) < 1.1)) continue;
      return p;
    }
    return null;
  }
  nearestSite() { let best = null, bd = 1e9; for (const p of this.G.build.pieces) if (!p.complete) { const d = p.pos.distanceToSquared(this.pos); if (d < bd) { bd = d; best = p; } } return best; }
  stoneFeedsBasin() { const s = this.G.water.stone.position; return this.G.build.ofType('basin', 'cistern', 'tank').some(b => b.complete && Math.hypot(b.pos.x - s.x - 0.12, b.pos.z - s.z) < b.o.catchR + 0.05); }
  groundSpot() { const a = this.id * 2.1, r = 0.6 + (this.id % 3) * 0.4; return this.edgeSafe(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); }
  wanderSpot() {
    for (let i = 0; i < 8; i++) { const a = Math.random() * 6.28, r = Math.random() * 4; const y = this.G.world.groundY(Math.cos(a) * r, Math.sin(a) * r, 6); if (y !== null && this.safeAt(Math.cos(a) * r, Math.sin(a) * r)) return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); }
    return this.pos.clone();
  }
  safeAt(x, z) { const W = this.G.world; let n = 0; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; if (W.groundY(x + Math.cos(a) * 0.45, z + Math.sin(a) * 0.45, 8) !== null) n++; } return n === 4; }
  edgeSafe(p) { // pull a point inward until it has solid ground around it
    const q = p.clone(); q.y = 0;
    for (let i = 0; i < 30 && !this.safeAt(q.x, q.z); i++) q.multiplyScalar(0.9);
    q.y = this.G.world.groundY(q.x, q.z, 8) ?? 0; return q;
  }
  setTask(kind, target, ref, extra = {}) {
    if (this.task && this.task.kind === kind && this.task.ref === ref && this.task.target.distanceTo(target) < 0.3) return true;
    if (this.task && this.task.kind === 'gather' && this.task.ref && this.task.ref !== ref) this.task.ref.claimed = null;
    this.task = Object.assign({ kind, target: target.clone(), ref, t: 0, arrived: false }, extra); this.stuck = 0;
    return true;
  }
  // ---- per-frame --------------------------------------------------------------
  update(dt, sdt) {
    const G = this.G, N = this.needs, day = sdt / 180;
    if (this.state === 'falling') return this.updateFall(dt);
    const sleeping = this.task && this.task.kind === 'sleep' && this.task.arrived;
    N.thirst = clamp(N.thirst - day * 34 * G.ration.w);
    N.hunger = clamp(N.hunger - day * 24 * G.ration.f);
    N.energy = clamp(sleeping ? N.energy + day * 240 : N.energy - day * 52);
    // mood drifts toward its causes
    const target = this.moodTarget();
    N.mood += (target - N.mood) * Math.min(1, day * 2.5);
    if (this.state === 'dazed') { this.animate(dt, 0, { sit: true, fear: true }); this.place(); this.dazedT = (this.dazedT || 0) + sdt; if (this.dazedT > 180 * 0.8) this.getUp(false); return; }
    if (this.onShip) { this.animate(dt, 0, { work: true }); this.place(); if (this.sayT > 0) { this.sayT -= dt; if (this.sayT <= 0) this.say = null; } return; }
    if (G.meeting.active && this.meetingSeat) { this.moveTo(this.meetingSeat.p, dt, 2.5); this.yaw = this.meetingSeat.yaw; this.animate(dt, 0, { sit: this.meetingSit }); this.place(); return; }
    this.decideT -= dt;
    if (this.decideT < 0 || !this.task) { this.decideT = 0.6 + Math.random() * 0.4; this.decide(); }
    const T = this.task; let speed = 0, opts = {};
    if (T) {
      const urgent = ['shelter', 'drink'].includes(T.kind) || G.storm.active;
      const reach = { sow: 1.0, talkto: 1.7, board: 2.6, build: 1.3, gather: 0.5, drink: 0.85, fetch: 0.85, pour: 0.85, harvest: 1.0, pick: 1.1, plant: 1.0, research: 0.35, maintain: 0.4, sleep: 0.3, chat: 1.1, catch: 0.25, craft: 0.6, idle: 0.3, shelter: 0.6, eat: 5, water: 1.1 }[T.kind] ?? 0.6;
      const d = Math.hypot(T.target.x - this.pos.x, T.target.z - this.pos.z);
      if (!T.arrived && d > reach) speed = this.moveTo(T.target, dt, urgent ? 3.2 : 1.35);
      else { T.arrived = true; speed = 0; T.t += sdt; opts = this.doTask(T, dt, sdt) || {}; }
      if (!T.arrived) { T.t += dt; if (T.t > 25) { this.task = null; } }
    }
    this.animate(dt, speed, Object.assign({ fear: G.storm.active || (G.storm.warning && Math.random() < 0.001) }, opts));
    this.place();
    this.bucketMesh.visible = this.bucket;
    if (this.bucket) { const h = this.anim.bones.RightHand; if (h) { h.getWorldPosition(this.bucketMesh.position); this.bucketMesh.position.y -= 0.1; } this.bucketPos = this.bucketMesh.position; }
    if (this.sayT > 0) { this.sayT -= dt; if (this.sayT <= 0) this.say = null; }
    // ambient remarks
    this.chatterT = (this.chatterT ?? 20 + Math.random() * 40) - dt;
    if (this.chatterT < 0) { this.chatterT = 35 + Math.random() * 60; const l = this.ambient(); if (l) this.speak(l, 4.5); }
  }
  // 멀리 있는 주민은 덜 자주 움직임을 계산하고, 아주 멀면 그리지 않는다 (사람이 많아져도 버벅이지 않게)
  animate(dt, speed, opts) {
    const d2 = this.pos.distanceToSquared(this.G.camera.position), o = this.anim.object;
    const lod = d2 > 85 * 85 ? 3 : d2 > 30 * 30 ? 2 : d2 > 14 * 14 ? 1 : 0;
    if (lod !== this.lod) { this.lod = lod; o.visible = lod < 3; const cs = lod === 0 || lod === 1; o.traverse(m => { if (m.isMesh) m.castShadow = cs; }); }
    if (lod === 3) return;
    this.animAcc = (this.animAcc || 0) + dt; this.animN = (this.animN || 0) + 1;
    if (lod && (this.animN + this.id) % (lod + 1)) return; // 1단계: 두 프레임에 한 번, 2단계: 세 프레임에 한 번
    this.anim.update(this.animAcc, speed, opts); this.animAcc = 0;
  }
  place() {
    const o = this.anim.object; o.position.copy(this.pos);
    o.rotation.y += angDiff(this.yaw, o.rotation.y) * 0.15;
    if (this.lod !== 3) this.anim.syncAcc(); else if (this.anim.acc) this.anim.acc.forEach(a => a.obj.visible = false);
  }
  moveTo(target, dt, speed) {
    const G = this.G, to = new THREE.Vector3(target.x - this.pos.x, 0, target.z - this.pos.z), d = to.length();
    if (d < 0.05) return 0;
    to.normalize(); const step = Math.min(d, speed * dt);
    const next = this.pos.clone().addScaledVector(to, step);
    G.world.resolve(next, 0.26, 1.6);
    // avoid other people a little
    for (const o of this.pop.list) if (o !== this && o.state !== 'falling') { const dx = next.x - o.pos.x, dz = next.z - o.pos.z, dd = Math.hypot(dx, dz); if (dd < 0.5 && dd > 0.001) { next.x += dx / dd * (0.5 - dd) * 0.5; next.z += dz / dd * (0.5 - dd) * 0.5; } }
    const h = G.world.ground(next.x, this.pos.y + 0.6, next.z, 1.4);
    // 가장자리 검사는 세 프레임에 한 번만 (한 프레임에 움직이는 거리는 아주 짧다)
    this.mvN = (this.mvN || 0) + 1;
    if (this.mvN % 3 === 0 || this.edgeBad) this.edgeBad = !this.safeAt(next.x, next.z);
    if (!h || this.edgeBad && this.safeAt(this.pos.x, this.pos.z)) {
      // would step off into the Void: slide sideways
      const side = new THREE.Vector3(-to.z, 0, to.x).multiplyScalar(step * (this.id % 2 ? 1 : -1));
      const alt = this.pos.clone().add(side); const h2 = G.world.ground(alt.x, this.pos.y + 0.6, alt.z, 1.4);
      if (h2) { this.pos.copy(alt); this.pos.y = h2.point.y; }
      this.stuck += dt;
    } else {
      const moved = Math.hypot(next.x - this.pos.x, next.z - this.pos.z);
      if (moved < step * 0.3) this.stuck += dt; else this.stuck = Math.max(0, this.stuck - dt);
      this.pos.set(next.x, h.point.y, next.z);
    }
    this.yaw = Math.atan2(to.x, to.z);
    if (this.stuck > 3.5) { // find another way round: hop to the target if it's safe ground
      const ty = G.world.groundY(target.x, target.z, target.y + 2);
      if (ty !== null && this.safeAt(target.x, target.z)) { G.fx.dust(this.pos, 4); this.pos.set(target.x, ty, target.z); }
      else this.task = null;
      this.stuck = 0;
    }
    return speed;
  }
  doTask(T, dt, sdt) {
    const G = this.G, N = this.needs;
    const face = p => { this.yaw = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); };
    switch (T.kind) {
      case 'build': if (!T.ref || T.ref.complete || !G.build.pieces.includes(T.ref)) { this.task = null; return; } face(T.ref.pos); T.ref.work(dt * (0.5 + this.traits.diligence * 0.6) * G.prio.builder); if (Math.random() < dt * 2) G.audio.hammer(T.ref.pos, 0.4); return { work: true };
      case 'gather': {
        const d = T.ref; if (!d || !G.debris.list.includes(d)) { this.task = null; return; }
        face(d.obj.position);
        if (d.obj.position.distanceTo(this.pos) < 3.8 && T.t > 0.4) { G.debris.collect(d, this.handPos(), this.name); this.remember('work', 1); this.task = null; }
        else if (T.t > 6) { d.claimed = null; this.task = null; }
        return { wave: T.t < 0.4 };
      }
      case 'drink': if (T.ref.data.water >= 3) { T.ref.data.water -= 3; N.thirst = clamp(N.thirst + 45); G.audio.drink(0.3); } this.task = null; return;
      case 'eat': if (T.t > 2.5) { const f = G.inv.eat(); if (f) N.hunger = clamp(N.hunger + f.food + 10); this.task = null; } return { work: true };
      case 'sleep': {
        if (T.ref) { this.yaw = T.ref.yaw; this.pos.copy(T.ref.spots()[0].p); }
        if (N.energy > 96 || (!G.time.isNight && N.energy > 60)) this.task = null;
        return { lie: true };
      }
      case 'fetch': face(T.ref.pos); if (T.t > 1.2) { const got = G.water.draw(3, T.ref.pos); if (got >= 2) { this.bucket = true; this.carry = got; const tgt = T.then; this.setTask('water', tgt.pos, tgt); } else this.task = null; } return { work: true };
      case 'water': face(T.target); if (T.t > 1.2) { const ref = T.ref; if (ref.type === 'planter') G.farm.waterPlanter(ref, this.carry * 1.3); else ref.moisture = Math.min(10, ref.moisture + this.carry * 1.3); G.water.addWet(T.target.clone()); G.fx.splash(T.target.clone().setY(T.target.y + 0.3), 10); this.carry = 0; this.bucket = false; this.task = null; this.remember('work', 1); } return { carry: T.t < 0.6 };
      case 'harvest': face(T.ref.pos); if (T.t > 1.5) { G.farm.harvest(T.ref); this.task = null; this.speak(this.voice === 'warm' ? 'Look at this root!' : 'Harvest done.', 3); } return { work: true };
      case 'pick': face(T.ref.pos); if (T.t > 1.2) { if (T.ref.fruit > 0) { T.ref.fruit--; G.inv.add('fruit', 1, true); T.ref.refresh(); } this.task = null; } return { wave: true };
      case 'sow': face(T.spot); if (T.t > 1.5) { if (!G.farm.canPlantTree(T.spot) && G.inv.take({ seed: 1 })) { G.farm.plantTree(T.spot); G.audio.ui('plant', T.spot); this.speak({ precise: 'Seed planted. It needs water now.', warm: 'There. Grow well, little one.', terse: 'Planted.', curious: 'I planted a pear seed!', gruff: 'Seed\'s in.' }[this.voice], 4); this.lastDone = 'I planted a pear seed'; this.pop.news(`${this.name.split(' ')[0]} planted a pear tree.`); } this.task = null; } return { work: true };
      case 'plant': face(T.ref.pos); if (T.t > 1.5) { if (G.inv.take({ rootseed: 1 })) G.farm.plantCrop(T.ref); this.task = null; } return { work: true };
      case 'catch': {
        const s = G.water.spout; this.bucket = true; face(s);
        if (this.bucketWater >= 4 || T.t > 40) { this.task = null; }
        return { carry: true };
      }
      case 'pour': face(T.ref.pos); if (T.t > 1) { T.ref.data.water = Math.min(T.ref.def.cap, T.ref.data.water + this.bucketWater); G.fx.splash(T.ref.pos.clone().setY(T.ref.pos.y + 0.3), 12); this.bucketWater = 0; this.bucket = false; this.task = null; } return { carry: true };
      case 'research': this.yaw = T.ref.yaw + Math.PI; face(T.ref.pos); G.research.work(sdt * (0.35 + this.traits.curiosity * 0.4) * G.prio.researcher * (this.role_ === 'researcher' ? 1.2 : 0.8)); if (!G.research.current) this.task = null; return { work: true };
      case 'maintain': face(T.ref.pos); G.island.stability = Math.min(100, G.island.stability + sdt * 0.5 * G.prio.warden); if (G.island.stability >= 99.5 && !G.storm.active) this.task = null; return { work: true };
      case 'board': { // 비행선에 오른다
        if (!G.flight || !G.flight.startVoyage(this, T.ref)) this.task = null;
        return {};
      }
      case 'talkto': { // 먼저 다가와 말을 건다
        const P = G.player;
        if (P.pos.distanceTo(this.pos) > 7 || G.ui.modal) { this.task = null; return {}; }
        face(P.pos);
        if (!T.said) { T.said = true; this.speak(this.pop.lineForPlayer(this), 6); G.ui.toast(this.say, this.name.split(' ')[0], null); }
        if (T.t > 5) this.task = null;
        return { wave: T.t < 1.2 };
      }
      case 'chat': {
        const o = T.ref; if (!o || o.state !== 'active') { this.task = null; return; }
        face(o.pos);
        if (!T.said) { T.said = true; this.pop.chat(this, o); }
        if (T.t > 6) this.task = null;
        return {};
      }
      case 'craft': {
        if (T.ref) face(T.ref.pos);
        if (T.t > 3) {
          if (G.inv.take(T.make.in)) {
            if (T.elem && T.elem.effect) {
              const e = T.elem; if (e.effect === 'flag') G.flags[e.flag] = e.max ? (G.flags[e.flag] || 0) + 1 : true; else if (e.effect === 'fert') G.flags.fertUntil = G.time.day + 3;
              this.speak(`${e.name} — I made that.`, 4); this.lastDone = `I made the ${e.name}`; G.ui.toast(`${this.name.split(' ')[0]} used elements to make: ${e.name}. ${e.desc || ''}`, 'Residents build by themselves', 'gold'); this.pop.news(`${this.name.split(' ')[0]} made: ${e.name}.`);
            }
            else if (T.charge) { T.charge.data.charge = Math.min(100, T.charge.data.charge + 50); this.speak('I charged the barrier.', 3); this.lastDone = 'I charged the field generator'; }
            else if (T.refuel) { T.refuel.data.fuel = Math.min(100, (T.refuel.data.fuel ?? 100) + 25); this.speak('I put crystals in the airship.', 3); this.lastDone = 'I refuelled the airship'; }
            else if (T.fieldLevel && T.ref && G.build.pieces.includes(T.ref) && (T.ref.data.lvl || 1) === T.fieldLevel - 1) { T.ref.setFieldLevel(T.fieldLevel); G.fx.sparks(T.ref.pos.clone().setY(T.ref.pos.y + 1.4), 50); this.speak('The barrier\'s wider now.', 4); G.ui.toast(`${this.name.split(' ')[0]} upgraded the field generator. Radius ${T.ref.range}m.`, 'Residents build by themselves', 'gold'); }
            else if (T.stoneLevel) { G.water.upgrade(T.stoneLevel); this.speak('The stone weeps faster now.', 4); G.ui.toast(`${this.name.split(' ')[0]} awakened the Weeping Stone. One drop every ${G.water.interval} seconds now.`, 'Residents build by themselves', 'gold'); }
            else { for (const k in T.make.out) G.inv.add(k, T.make.out[k], true); const o = Object.keys(T.make.out)[0]; this.speak(`Made ${ITEMS[o].name} ×${T.make.out[o]}.`, 3); }
            this.remember('work', 1);
          }
          this.task = null;
        }
        return { work: true };
      }
      case 'shelter': if (!G.storm.active) this.task = null; return { fear: true };
      case 'idle': if (T.t > 4 + Math.random() * 4) this.task = null; return {};
    }
  }
  handPos() { const b = this.anim.bones.RightHand, v = new THREE.Vector3(); if (b) b.getWorldPosition(v); else v.copy(this.pos).setY(this.pos.y + 1.1); return v; }
  moodTarget() {
    const G = this.G, N = this.needs;
    let m = 50;
    m += (N.thirst - 50) * 0.25 + (N.hunger - 50) * 0.2 + (N.energy - 50) * 0.1;
    const bed = this.bedId && G.build.pieces.find(p => p.id === this.bedId);
    m += bed ? (bed.type === 'bed' ? 10 : 5) + (bed.sheltered ? 8 : 0) : -10;
    m += (this.approval - 50) * 0.2;
    m += G.build.count('lantern') + G.build.count('torch') > 0 ? 4 : 0; m += G.build.count('campfire') > 0 ? 6 : 0;
    m += G.ration.f < 1 ? -6 : 0;
    const rels = Object.values(this.rel); if (rels.length) m += rels.reduce((a, b) => a + b, 0) / rels.length * 10;
    for (const x of this.mem) if (G.time.day - x.day < 3) m += x.mood;
    if (G.storm.active) m -= 15; else if (G.storm.warning) m -= 5;
    m += (this.traits.optimism - 0.5) * 20;
    return clamp(m);
  }
  // falling from the Void, landing at the sigil
  updateFall(dt) {
    const G = this.G; this.fallV = (this.fallV || 0) + dt * 3; // the field slows them
    const gy = G.island.arrival.y;
    this.pos.y -= Math.min(9, this.fallV) * dt;
    if (this.pos.y < gy + 6) this.fallV *= 0.94;
    this.anim.object.rotation.z = Math.sin(G.time.elapsed * 2) * 0.2;
    this.animate(dt, 0, { air: true, fear: true }); this.place();
    if (this.pos.y <= gy) {
      this.pos.y = gy; this.state = 'dazed'; this.anim.object.rotation.z = 0;
      G.fx.dust(this.pos, 30); G.fx.sparks(this.pos.clone().setY(gy + 0.2), 30); G.audio.land(this.pos);
      G.island.arrivalGlow = 0;
      G.ui.toast(`${this.name} fell from the Void and is lying on the sigil. Walk over and press E to help them up.`, 'Survivor arrived', 'gold');
      G.log('npc', `On day ${G.time.day}, ${this.name} fell from the Void. ${this.prof}.`);
    }
  }
  getUp(byPlayer) {
    const G = this.G; this.state = 'active';
    if (byPlayer) { this.approval += 12; this.remember('rescued', 8); this.speak(this.firstWords(), 6); }
    else { this.approval -= 10; this.remember('ignored', -8); this.speak('Nobody came. I got up by myself.', 5); }
    G.emit('npcActive', this);
  }
  firstWords() {
    const f = this.name.split(' ')[0];
    return { precise: `This is— no, don't tell me. I'll work it out. I'm ${f}. ${this.prof}. Thank you.`,
      warm: `Oh, my head. Thank you. I'm ${f}. I was a ${this.prof}.`,
      terse: `${f}. ${this.prof}. …Thanks.`,
      curious: `Is that— are we floating? We're floating! Oh, sorry. I'm ${f}. Thank you!`,
      gruff: `Ugh. Landed on my bad knee. ${f}. ${this.prof}. Much obliged.` }[this.voice];
  }
  ambient() {
    const G = this.G, N = this.needs;
    if (this.state !== 'active' || G.meeting.active) return null;
    if (G.storm.warning) return { precise: 'The dust flow has doubled. I measured it.', warm: 'Can you feel it in the air? I don\'t like it.', terse: 'Storm\'s coming.', curious: 'The crystal is flickering in patterns…', gruff: 'Weather\'s turning. If that\'s weather.' }[this.voice];
    if (N.thirst < 30) return NEED_LINES.thirst[this.voice];
    if (N.hunger < 30) return NEED_LINES.hunger[this.voice];
    const T = this.task;
    if (T && T.kind === 'catch') return { precise: 'Thirty-six drops a day. I\'m counting.', warm: 'Drip, drip. Waiting is a farmer\'s skill too.', terse: 'Catching water.', curious: 'Each drop sounds a little different. Did you notice?', gruff: 'Most boring job in the Void.' }[this.voice];
    if (Math.random() < 0.4) return fill(CONCERNS[this.pop.concernFor(this)][this.voice], this.G);
    return null;
  }
  toJSON() {
    return { id: this.id, spec: { name: this.name, kind: this.kind, prof: this.prof, pref: this.pref, voice: this.voice, traits: this.traits, story: this.story, tint: this.tint, scale: this.scale },
      pouch: this.pouch, role: this.role, state: this.state === 'falling' ? 'dazed' : this.state, needs: this.needs, approval: this.approval, rel: this.rel, mem: this.mem, storyIdx: this.storyIdx, bedId: this.bedId, pos: this.pos.toArray(), talkedDay: this.talkedDay };
  }
}
const PIECES_ALL = Object.keys(PIECES);
const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
function fill(s, G) {
  const P = G.pop, st = P.stats();
  return s.replace('{water}', Math.floor(st.water)).replace('{waterDays}', st.waterDays.toFixed(1)).replace('{food}', st.food).replace('{foodDays}', st.foodDays.toFixed(1))
    .replace('{beds}', st.beds).replace('{pop}', st.pop).replace(/\{stormDays\}/g, G.storm.daysUntil).replace('{stab}', Math.round(G.island.stability));
}

// ---------------------------------------------------------------------------
export class Population {
  constructor(G) { this.G = G; this.list = []; this.arrivals = 0; this.autoMake = true; G.on('newDay', () => this.dailyFinds()); }
  stats() {
    const G = this.G, pop = this.list.length + 1;
    const water = G.water.total(), food = G.inv.food();
    const drinkPerDay = pop * 2.6, eatPerDay = pop * 0.6;
    const supply = (G.water.stonePlaced ? 180 / G.water.interval : 0) + (G.build.count('condenser') * 69 + G.build.count('catcher') * 18 + G.build.count('spring') * 225 + G.build.count('wellspring') * 540) * (G.flags.silverFilter ? 1.5 : 1);
    return { pop, water, food, waterDays: water / drinkPerDay, foodDays: food / eatPerDay, beds: this.beds(), supply, drinkPerDay,
      happiness: this.list.length ? this.list.reduce((s, n) => s + n.needs.mood, 0) / this.list.length : null };
  }
  beds() { return this.G.build.count('bed') + this.G.build.count('bedroll'); }
  problems() {
    const G = this.G, s = this.stats(), out = [];
    if (this.list.length && s.supply < s.drinkPerDay * 0.9) out.push(`Water output (about ${Math.round(s.supply)} a day) is less than what ${s.pop} people drink (about ${Math.round(s.drinkPerDay)} a day).`);
    if (this.list.length && s.water < 6) out.push('The water bowls are nearly empty.');
    if (s.foodDays < 1.5 && this.list.length) out.push(`Only ${s.food} food left — ${s.foodDays.toFixed(1)} days' worth.`);
    if (s.beds < s.pop - 1) out.push(`${s.pop - 1 - s.beds} survivor(s) without a bed.`);
    if (G.island.stability < 60) out.push(`Island stability ${Math.round(G.island.stability)}%. Build a field generator, or hold Q at one to attune it.`);
    if (G.storm.daysUntil <= 5 && G.storm.protection < 0.2) out.push(`The Void Storm is ${G.storm.daysUntil} days away and there is almost no preparation.`);
    const sad = this.list.filter(n => n.needs.mood < 35); if (sad.length) out.push(`${sad.map(n => n.name.split(' ')[0]).join(', ')} is in low spirits.`);
    for (const n of this.list) if (n.state === 'dazed') out.push(`${n.name} is lying on the sigil.`);
    return out;
  }
  // which concern is most on this person's mind
  concernFor(n) {
    const G = this.G, s = this.stats();
    const scores = {
      water: (s.waterDays < 1 ? 2 : 0.3) + (n.pref === 'water' ? 0.8 : 0),
      food: (s.foodDays < 1.5 ? 1.8 : 0.2) + (n.pref === 'farmer' ? 0.8 : 0),
      housing: (s.beds < s.pop - 1 ? 1.6 : 0) + (n.pref === 'builder' ? 0.6 : 0),
      storm: (G.storm.daysUntil <= 8 ? 2.2 - G.storm.daysUntil * 0.15 : 0) + (n.pref === 'warden' ? 0.9 : 0),
      research: (n.pref === 'researcher' ? 1.2 : 0.1) + (G.flags.seen.relic ? 0.4 : 0),
      fine: 0.6,
    };
    return Object.entries(scores).sort((a, b) => b[1] - a[1])[0][0];
  }
  scheduleArrival(custom) {
    const G = this.G, i = this.arrivals;
    const spec = custom || (i < ORIGINALS.length ? ORIGINALS[i] : this.randomSpec());
    if (!custom) this.arrivals++;
    const n = new NPC(this, spec);
    n.pos.copy(G.island.arrival).y += 45; n.state = 'falling';
    for (const o of this.list) { n.rel[o.id] = 0; o.rel[n.id] = 0; }
    this.list.push(n);
    G.island.arrivalGlow = 0.6;
    G.audio.arrival();
    if (!custom) G.ui.toast('A light is falling toward the sigil…', `Day ${G.time.day}`, 'gold');
    G.emit('arrival', n); return n;
  }
  randomSpec() {
    const f = FIRST[(Math.random() * FIRST.length) | 0], l = LAST[(Math.random() * LAST.length) | 0], [prof, pref] = PROFS[(Math.random() * PROFS.length) | 0];
    const kind = Math.random() < 0.5 ? 'female' : 'male';
    const r = () => Math.round((0.2 + Math.random() * 0.7) * 100) / 100;
    const hues = [0x5a7a8a, 0x7a5a4a, 0x4a6a4a, 0x8a7a5a, 0x6a4a6a, 0x4a4a6a, 0x8a5a3a];
    return { name: `${f} ${l}`, kind, prof, pref, pouch: ({ builder: { wood: 3 }, farmer: { rootseed: 2 }, gatherer: { stone: 3 }, researcher: { fiber: 3 }, warden: { ore: 1 }, water: { crystal: 1 } })[pref], voice: VOICES[(Math.random() * VOICES.length) | 0], scale: 0.94 + Math.random() * 0.12,
      tint: { top: hues[(Math.random() * hues.length) | 0], bottom: hues[(Math.random() * hues.length) | 0], hair: [0x1a1410, 0x3a2a1a, 0x6a5040, 0x2a2a2a][(Math.random() * 4) | 0] },
      traits: { optimism: r(), caution: r(), curiosity: r(), sociability: r(), diligence: r() },
      story: [`I used to be a ${prof}. The storm hit, and then there was nothing under my feet.`, 'I keep thinking somebody chose us. Sounds mad, doesn\'t it?'] };
  }
  update(dt, sdt) {
    // auto role assignment according to settlement priorities and needs
    this.roleT = (this.roleT || 0) - dt;
    if (this.roleT < 0) { this.roleT = 5; this.assignRoles(); }
    for (const n of this.list) n.update(dt, sdt);
  }
  assignRoles() {
    const G = this.G, auto = this.list.filter(n => n.role === 'auto' && n.state === 'active');
    if (!auto.length) return;
    const st = this.stats();
    const demand = {
      gatherer: 1.0 * G.prio.gatherer + (G.debris.list.filter(d => d.phase === 'orbit').length > 1 ? 0.6 : 0),
      builder: G.build.sites().length ? 1.6 * G.prio.builder : 0,
      farmer: (G.build.count('planter') + G.farm.trees.filter(t => t.stage >= 2).length) ? (0.8 + (st.foodDays < 2 ? 1 : 0)) * G.prio.farmer : 0,
      water: G.water.stonePlaced && !this.list[0]?.stoneFeedsBasin() ? (0.8 + (st.waterDays < 1 ? 1 : 0)) * G.prio.water : 0,
      researcher: G.research.current && G.build.count('desk') ? 1.1 * G.prio.researcher : 0,
      warden: G.build.count('pylon') + G.build.count('ward') + G.build.count('field') ? (G.island.stability < 90 || G.storm.warning ? 1.5 : 0.3) * G.prio.warden : 0,
    };
    const taken = {};
    for (const n of auto.sort((a, b) => b.traits.diligence - a.traits.diligence)) {
      let best = null, bs = -1;
      for (const r in demand) { const s = demand[r] / (1 + (taken[r] || 0) * 1.2) + (n.pref === r ? 0.5 : 0); if (s > bs) { bs = s; best = r; } }
      n.autoRole = demand[best] > 0 ? best : 'gatherer'; taken[best] = (taken[best] || 0) + 1;
    }
  }
  news(t) { (this.newsList || (this.newsList = [])).unshift({ t, day: this.G.time.day }); if (this.newsList.length > 12) this.newsList.pop(); }
  // 주민이 먼저 다가와 하는 말: 한 일, 부탁, 소식, 걱정
  lineForPlayer(n) {
    const G = this.G, N = n.needs, v = n.voice, opts = [];
    if (n.lastDone) opts.push({ precise: `Reporting: ${n.lastDone}.`, warm: `Guess what — ${n.lastDone}.`, terse: `${n.lastDone}.`, curious: `Just now! ${n.lastDone}!`, gruff: `${n.lastDone}. Thought you should know.` }[v]);
    if (N.thirst < 40) opts.push({ precise: 'We\'re a bit short of water. One more water bowl would help.', warm: 'I\'m rather thirsty. Could you collect a bit more water?', terse: 'Short on water.', curious: 'How about putting up another rain catcher?', gruff: 'Store more water.' }[v]);
    if (N.hunger < 40) opts.push({ precise: 'I\'m worried about food. Please add more planters.', warm: 'I\'m hungry. Is there anything to eat?', terse: 'Hungry.', curious: 'Could I have just one glowpear?', gruff: 'Food.' }[v]);
    if (!n.bedId && this.beds() < this.list.length) opts.push({ precise: 'I still don\'t have a bed.', warm: 'I\'d like a bed of my own too.', terse: 'A bed.', curious: 'I\'m getting a bit tired of sleeping on the floor.', gruff: 'Build me a bed.' }[v]);
    const vs = G.flags.visits || {}, isl = Object.keys(vs).filter(k => !(G.flags.merged || {})[k]).sort((a, b) => (vs[b].trust || 0) - (vs[a].trust || 0))[0];
    if (isl && vs[isl].trust) opts.push({ precise: `I'm tracking trust with the other islands. The closest is at ${vs[isl].trust}.`, warm: 'I think the other islanders are starting to trust us.', terse: `Trust ${vs[isl].trust}. At 100, we merge.`, curious: 'How big would we get if we merged with another island?', gruff: 'Merge with another island and we get more hands.' }[v]);
    const nw = (this.newsList || []).find(x => !x.t.startsWith(n.name.split(' ')[0]));
    if (nw) opts.push({ precise: `News: ${nw.t}`, warm: `Did you hear? ${nw.t}`, terse: nw.t, curious: `Did you know? ${nw.t}`, gruff: `${nw.t} So they say.` }[v]);
    opts.push(fill(CONCERNS[this.concernFor(n)][v], G));
    return opts[Math.floor(Math.random() * Math.min(opts.length, 3))];
  }
  chat(a, b) {
    // compatibility from trait similarity
    let sim = 0; for (const k in a.traits) sim += 1 - Math.abs(a.traits[k] - b.traits[k]); sim /= 5;
    const delta = (sim - 0.55) * 0.3 + (a.needs.mood + b.needs.mood - 100) * 0.0015;
    a.rel[b.id] = Math.max(-1, Math.min(1, (a.rel[b.id] || 0) + delta)); b.rel[a.id] = Math.max(-1, Math.min(1, (b.rel[a.id] || 0) + delta));
    const topic = this.concernFor(a), nw = (this.newsList || []).filter(x => !x.t.startsWith(a.name.split(' ')[0]))[Math.floor(Math.random() * 3)];
    a.speak(nw && Math.random() < 0.45 ? { precise: `Did you hear? ${nw.t}`, warm: `Listen — ${nw.t}`, terse: nw.t, curious: `Did you know? ${nw.t}`, gruff: `${nw.t} So I hear.` }[a.voice] : a.lastDone && Math.random() < 0.3 ? `Today, ${a.lastDone.replace(/\.$/, '')}.` : fill(CONCERNS[topic][a.voice], this.G), 4);
    setTimeout(() => b.speak(delta > 0 ? { precise: 'I agree.', warm: 'That\'s right.', terse: 'Yeah.', curious: 'Oh, good point.', gruff: 'Hm. Fair enough.' }[b.voice] : { precise: 'I don\'t think that\'s right.', warm: 'Well, I\'m not so sure.', terse: 'No.', curious: 'Really? I see it differently.', gruff: 'Rubbish.' }[b.voice], 3), 1800);
  }
  // ---- talking with the player --------------------------------------------------
  interact(n) {
    const G = this.G;
    if (n.state === 'dazed') { n.getUp(true); G.ui.toast(`${n.name} is back on their feet. ${n.prof}. They'll need water, food and a bed.`, 'Rescued', 'gold'); G.audio.ui('objective'); return; }
    G.ui.openDialog(n, this.greet(n), this.options(n));
  }
  greet(n) {
    const v = V[n.voice], G = this.G;
    const hi = v.hi[(G.time.day + n.id) % v.hi.length];
    const lowest = Object.entries(n.needs).filter(([k]) => k !== 'mood').sort((a, b) => a[1] - b[1])[0];
    let line = hi + ' ';
    if (lowest[1] < 35) line += NEED_LINES[lowest[0]][n.voice];
    else if (!n.bedId && this.beds() < this.list.length) line += NEED_LINES.bed[n.voice];
    else line += n.needs.mood > 55 ? v.ok : v.bad;
    if (n.talkedDay !== G.time.day) { n.talkedDay = G.time.day; n.approval = Math.min(100, n.approval + 2); }
    return line;
  }
  options(n) {
    const G = this.G, v = V[n.voice];
    const fr = Object.entries(n.rel).sort((a, b) => b[1] - a[1]);
    return [
      { label: 'What do you think we should do?', fn: () => {
        let s = fill(CONCERNS[this.concernFor(n)][n.voice], G);
        const last = n.mem.find(m => m.key.startsWith('meeting'));
        if (last) s += last.mood > 0 ? ' And I still think the council decided right.' : ' And honestly, I still think the council got it wrong.';
        return s;
      } },
      { label: 'Do you get along with the others?', fn: () => {
        if (!fr.length) return { precise: 'There\'s no one else yet. Ask me again later.', warm: 'It\'s only the two of us so far!', terse: 'No one else here.', curious: 'Others? I hope they come soon.', gruff: 'With who?' }[n.voice];
        const best = this.list.find(o => o.id == fr[0][0]), worst = this.list.find(o => o.id == fr[fr.length - 1][0]);
        let s = fr[0][1] > 0.15 ? `I get along well with ${best.name.split(' ')[0]}.` : 'We\'re still getting to know each other.';
        if (fr.length > 1 && fr[fr.length - 1][1] < -0.1) s += ` ${worst.name.split(' ')[0]} and I… don't really see eye to eye.`;
        return s;
      } },
      { label: 'Tell me your story.', fn: () => {
        const gate = [0, 60, 72][n.storyIdx] ?? 999;
        if (n.storyIdx >= n.story.length) return 'I\'ve told you all of it. What\'s left is what we make here.';
        if (n.approval < gate) return { precise: 'Not yet. Ask me when I know you better.', warm: 'Another time. When things are quieter.', terse: 'No.', curious: 'Hm, later. I\'m still deciding what I think of you!', gruff: 'Earn some trust first.' }[n.voice];
        const s = n.story[n.storyIdx++]; G.log('npc', `${n.name}: “${s}”`); n.approval += 2; return s;
      } },
      { label: 'What do you have? (Ask for it)', items: true },
      { label: `Assign a job (now: ${n.roleName})`, roles: true },
      { label: 'That\'s all.', bye: v.bye },
    ];
  }
  // 달라고 하면 가진 것을 건네준다
  give(n, k) {
    const c = n.pouch[k]; if (!c) return 'That\'s gone now.';
    delete n.pouch[k]; const got = this.G.inv.add(k, c); if (got < c) n.pouch[k] = c - got;
    this.G.audio.ui('pick'); this.G.ui.pickup(k, got);
    return { precise: `${ITEMS[k].name} ×${got}. Here, put it to good use.`, warm: `${ITEMS[k].name}? Of course, take it. All ${got}.`, terse: `${ITEMS[k].name} ×${got}. Take it.`, curious: `${ITEMS[k].name} ×${got}! Tell me later what you make with it.`, gruff: `${ITEMS[k].name} ×${got}. Here.` }[n.voice];
  }
  giveAll(n) {
    const got = [];
    for (const k of Object.keys(n.pouch)) { const c = n.pouch[k]; if (!c) continue; const g = this.G.inv.add(k, c); if (g < c) n.pouch[k] = c - g; else delete n.pouch[k]; if (g) { got.push(`${ITEMS[k].name} ×${g}`); this.G.ui.pickup(k, g); } }
    this.G.audio.ui('pick');
    if (!got.length) return this.noItems(n);
    return { precise: `All of it? Fine. ${got.join(', ')}. Use it well.`, warm: `Of course, take everything. ${got.join(', ')}.`, terse: `All of it. ${got.join(', ')}.`, curious: `You can have it all! ${got.join(', ')}.`, gruff: `Take the lot. ${got.join(', ')}.` }[n.voice];
  }
  noItems(n) { return { precise: 'I have nothing right now. Give me a few days and I\'ll set something aside.', warm: 'Oh dear, my pockets are empty. I\'ll save something for you next time.', terse: 'Nothing.', curious: 'Empty-handed right now! If I pick something up I\'ll keep it for you.', gruff: 'Flat broke. Come back later.' }[n.voice]; }
  // 날마다 일하다가 하나씩 챙겨 둔다 (맡은 일에 따라)
  dailyFinds() {
    const table = { gatherer: ['dirt', 'wood', 'stone', 'crystal'], farmer: ['dirt', 'rootseed', 'fruit', 'crystal'], builder: ['dirt', 'plank', 'crystal'], water: ['crystal', 'fiber'], researcher: ['crystal', 'relic'], warden: ['ore', 'crystal'] };
    for (const n of this.list) {
      if (n.state !== 'active') continue;
      const opts = table[n.role_] || table.gatherer;
      for (let i = 0; i < 3 && Object.values(n.pouch).reduce((a, b) => a + b, 0) < 12; i++) { // 하루에 세 개씩, 열두 개까지
        let k = opts[(Math.random() * opts.length) | 0];
        if (k === 'relic' && Math.random() < 0.85) k = 'fiber';
        if (k === 'crystal' && Math.random() < 0.5) k = 'fiber';
        n.pouch[k] = (n.pouch[k] || 0) + 1;
      }
    }
  }
  setRole(n, r) {
    n.role = r; n.task = null;
    const liked = r === 'auto' || r === n.pref;
    n.approval += liked ? 2 : -3;
    return liked ? V[n.voice].yes : { precise: 'It\'s not my field. I\'ll do it anyway.', warm: 'Not what I usually do, but all right.', terse: 'Understood.', curious: 'Oh. Well, I can learn.', gruff: 'Not my strong suit. As you wish.' }[n.voice];
  }
  toJSON() { return { hut: this.hut || null, autoMake: this.autoMake, arrivals: this.arrivals, list: this.list.map(n => n.toJSON()) }; }
  load(o) {
    this.arrivals = o.arrivals || 0; this.autoMake = o.autoMake !== false; this.hut = o.hut || null;
    for (const d of o.list || []) { const n = new NPC(this, d.spec, { id: d.id, pouch: d.pouch || {}, role: d.role, state: d.state, needs: d.needs, approval: d.approval, rel: d.rel, mem: d.mem, storyIdx: d.storyIdx, bedId: d.bedId, talkedDay: d.talkedDay }); n.pos.fromArray(d.pos); this.list.push(n); }
  }
}
export { V as VOICE_LINES, fill as fillLine, CONCERNS };
