// VOIDBOUND — 크리스털 비행선: 공허를 건너 다른 섬에 간다
import * as THREE from 'three';
import { ISLANDS } from './story.js';
import { ITEMS } from './items.js';
import { chunkMaterial } from './island.js';
import { Characters, lookFromSeed } from './characters.js';
import { material } from './textures.js';

// 섬마다 사는 사람들: 이름, 하는 말, 집 모양
const FOLK = {
  wind:      { names: ['Seren', 'Aul', 'Miru', 'Habin', 'Toa', 'Nera', 'Kian', 'Rosha'], hut: 'tent', cloth: 0xbfe9ff, fire: false,
    lines: ['When the wind shifts we fly kites. Where a kite comes down, there\'s lots of fish-like debris.', 'Your ship flies? It\'s so much bigger than our kites!', 'We twist rope from grass with bare hands. My palms are all cracked.', 'Nobody touches the crystals. They scare us. Touch one and your head hums.'] },
  fire:      { names: ['Garr', 'Brin', 'Tork', 'Maya', 'Hess', 'Igna', 'Rook', 'Sen'], hut: 'forge', cloth: 0xff8a4a, fire: true,
    lines: ['Nobody beats us at hammering. But water… we\'re always short of water.', 'When a storm comes we hide in the tunnels under the forge. That\'s our way.', 'That crystal set in your airship\'s keel — what would come out if you melted it?', 'They say stones weep on your island. Ours are just hot.'] },
  ice:       { names: ['Ila', 'Sorn', 'Bea', 'Kai', 'Niv', 'Orr', 'Tala'], hut: 'igloo', cloth: 0x9fd8ff, fire: false,
    lines: ['…No one has ever come this far before.', 'We catch fish in the lake under the ice. One a day is a lucky day.', 'Fire? Light a fire and the house melts.', 'There are glowing stones trapped in the ice. Is that what you call crystal?'] },
  nature:    { names: ['Ria', 'Grove', 'Daon', 'Moss', 'Blue', 'Sol', 'Sunset', 'Hangyeol'], hut: 'treehut', cloth: 0x7fe08a, fire: false,
    lines: ['We have fruit to spare! But we don\'t know how to saw a plank straight.', 'The trees talk. Really. Only when the wind blows.', 'The vine bridge snapped and two children fell into the Void… no one goes near the edge now.', 'Is your airship made of wood? Could we make one from our trees?'] },
  lightning: { names: ['Bolt', 'Kas', 'Zed', 'Rag', 'Sira', 'Tron'], hut: 'spike', cloth: 0xc0a8ff, fire: false,
    lines: ['Lightning is a god. You mock the god.', 'We raise iron rods and take the lightning. Whoever takes it is the next chief.', '…You brought a coil? Hmph. Just this once.', 'Get out. No, wait… show me that ring one more time.'] },
};

const DOWN = new THREE.Vector3(0, -1, 0);
const isleCentre = I => new THREE.Vector3(Math.cos(I.dir) * I.dist, I.h, Math.sin(I.dir) * I.dist);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// 섬마다 원하는 것과 내주는 것. 다른 섬들은 사람이 많지만 기술은 우리보다 못하다.
const TRADE = {
  wind:      { give: { cord: 3 }, get: { fiber: 8, dirt: 6, al: 4, si: 4 }, line: 'Cord! We fly our kites on grass twisted by hand. Take what the wind brought us in return.', gift: 'They hand you a relic carved with the grain of the wind.' },
  fire:      { give: { water: 10 }, get: { fe: 6, pb: 4, sul: 3 }, line: 'Water! Real water? Our forges are always thirsty. Iron we have plenty of.', gift: 'They pry an old relic out of the forge wall and give it to you.' },
  ice:       { give: { fruit: 4 }, get: { ag: 3, sn: 4, crystal: 2 }, line: '…Fruit. Nothing grows under the ice. Trade it for the crystals in the ice.', gift: 'They break a relic free from the ice and give it to you.' },
  nature:    { give: { plank: 4 }, get: { wood: 10, dirt: 10, cc: 5, ca: 4 }, line: 'You saw planks this straight! We have more wood and fruit than we can use.', gift: 'They free a relic held in tree roots and give it to you.' },
  lightning: { give: { coil: 1 }, get: { cu: 5, au: 2, crystal: 3 }, line: '…A ring that tames lightning? Fine. Crystals, just this once. Come back and you\'ll get lightning.', gift: 'They toss you a relic from the lightning-struck altar.' },
};

export class Flight {
  constructor(G) {
    this.G = G; this.ship = null; this.speed = 0; this.vy = 0; this.turn = 0; this.near = {}; this.lights = {};
    this.passengers = []; this.folk = {};
    G.on('removed', p => { if (p === this.ship) this.exit(true); });
    G.on('newDay', () => this.maybeSpawn());
    G.on('newDay', () => { // 합쳐진 섬들의 특산물
      const m = G.flags.merged || {}, got = [];
      for (const id in m) { const T = TRADE[id]; if (!T) continue; for (const k in T.get) { const n = Math.max(1, Math.round(T.get[k] / 2)); G.inv.add(k, n, true); got.push(`${ITEMS[k].name} ${n}`); } }
      // each merged island keeps its own wells and gardens: they feed about nine residents a day, and send the surplus to storage
      const nI = Object.keys(m).filter(id => TRADE[id]).length;
      if (nI) {
        const need = [...G.pop.list].sort((a, b) => (a.needs.thirst + a.needs.hunger) - (b.needs.thirst + b.needs.hunger)).slice(0, nI * 9);
        for (const p of need) { p.needs.thirst = Math.min(100, p.needs.thirst + 38); p.needs.hunger = Math.min(100, p.needs.hunger + 28); }
        let w = nI * 8; for (const b of G.build.ofType('basin', 'cistern', 'tank')) { if (!b.complete || w <= 0) continue; const a = Math.min(w, b.def.cap - b.data.water); if (a > 0) { b.data.water += a; w -= a; } }
        G.inv.add('fruit', nI * 2, true); G.inv.add('tuber', nI, true); got.push(`Glowpear ${nI * 2}`, `Glowroot ${nI}`, `water ${nI * 8 - w}`);
      }
      if (got.length) G.ui.toast(`Goods arrived from the merged islands: ${got.join(', ')}. Their wells and gardens also fed ${Math.min(G.pop.list.length, nI * 9)} residents.`, 'Morning', 'gold');
    });
  }
  // ---- 타고 내리기 ----
  board(p) {
    const G = this.G;
    if (this.auto && this.auto.ship === p) return G.ui.toast(`${this.auto.n.name.split(' ')[0]} has taken the airship to ${this.auto.I.name} and is on the way back.`, 'Airship', 'red');
    if (p.data.fuel === undefined) p.data.fuel = 100;
    if (p.data.fuel <= 0) { if (G.inv.take({ crystal: 1 })) p.data.fuel = 25; else return G.ui.toast('No fuel. Put in a crystal shard (Q).', 'Airship', 'red'); }
    this.ship = p; this.speed = 0; this.vy = 0; this.boardT = performance.now(); this.camDist0 = G.player.camDist; G.player.camDist = Math.max(G.player.camDist, 8);
    G.ui.toast('W/S forward/back · A/D turn · Space up · Shift down · E get off. One crystal shard is 25% fuel. Near another island you can get off and trade.', 'Flying the airship', 'gold');
    G.audio.ui('scan');
  }
  exit(silent) {
    const G = this.G, p = this.ship; if (!p) return;
    this.ship = null; this.speed = 0; this.vy = 0; this.turn = 0;
    G.player.camDist = this.camDist0 || 4.5;
    if (G.build.pieces.includes(p)) { G.player.pos.copy(p.worldPoint(p.o.helm)); G.player.vel.set(0, 0, 0); }
    if (!silent) G.ui.toast(Math.hypot(p.pos.x, p.pos.z) > 40 ? 'The airship is hovering in the Void. Careful: jump off the deck and you fall into the Void.' : 'You got off the airship. Press Space to jump down from the deck.', 'Airship');
    G.save.save();
  }
  refuel(p) {
    const G = this.G; if (p.data.fuel === undefined) p.data.fuel = 100;
    if (p.data.fuel >= 100) return G.ui.toast('The fuel is full.', 'Airship');
    if (!G.inv.take({ crystal: 1 })) return G.ui.toast('No crystal shards.', 'Airship', 'red');
    p.data.fuel = Math.min(100, p.data.fuel + 25); G.fx.sparks(p.worldPoint([0, 1.2, -1.1]), 30); G.audio.ui('scan');
    G.ui.toast(`Fuel ${Math.round(p.data.fuel)}%`, 'Airship');
  }
  // ---- 조종 ----
  update(dt) {
    const G = this.G, p = this.ship;
    this.updateIslands(dt); this.updateFolk(dt); this.updateMerge(dt); this.updateAuto(dt);
    if (!p) return;
    const I = G.input, d = p.data, locked = !!G.ui.modal;
    // 올라탈 때 누른 E가 같은 순간 '내리기'로 읽히지 않게 잠깐 기다린다
    if (!locked && I.pressed('KeyE') && performance.now() - this.boardT > 500) return this.exit();
    // 섬 가까이에서는 배 위에서 바로 촌장을 부를 수 있다
    const nearI = ISLANDS.find(I => I.dir !== undefined && !I.hidden && G.flags.islands[I.id] && !this.merged(I.id) && G.story.islandMeshes[I.id] && G.story.islandMeshes[I.id].g.position.distanceTo(p.pos) < 75);
    if (!locked && nearI && I.pressed('KeyQ')) { this.speed = 0; return this.visit(nearI); }
    let thr = 0, tr = 0, up = 0;
    if (!locked) {
      if (I.key('KeyW')) thr += 1; if (I.key('KeyS')) thr -= 1;
      if (I.key('KeyA')) tr += 1; if (I.key('KeyD')) tr -= 1;
      if (I.key('Space')) up += 1; if (I.key('ShiftLeft') || I.key('ShiftRight') || I.key('KeyC')) up -= 1;
    }
    let yaw = p.yaw;
    const home = new THREE.Vector3(G.island.arrival.x, Math.max(p.pos.y, 3), G.island.arrival.z);
    if (d.fuel <= 0) { // 연료가 없으면 크리스털이 섬의 장에 이끌려 천천히 돌아간다
      const to = home.clone().sub(p.pos); to.y = 0;
      if (to.length() > 12) { const want = Math.atan2(to.x, to.z); tr = Math.max(-1, Math.min(1, angDiff(want, yaw) * 2)); thr = 0.35; } else thr = 0;
      if (!this._dry) { this._dry = true; G.ui.toast('Out of fuel. The crystal is being drawn slowly home by the island\'s power.', 'Airship', 'red'); }
    } else this._dry = false;
    this.turn += (tr - this.turn) * Math.min(1, dt * 3);
    yaw += this.turn * dt * 0.9;
    const light = G.flags.lightHull, maxV = light ? 21 : 15;
    this.speed += (thr * maxV - this.speed) * Math.min(1, dt * (thr ? 0.6 : 0.9));
    this.vy += (up * 5 - this.vy) * Math.min(1, dt * 2.5);
    if (d.fuel > 0) d.fuel = Math.max(0, d.fuel - dt * (0.06 + Math.abs(thr) * 0.42 + Math.abs(up) * 0.15) * (light ? 0.6 : 1));
    const fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const np = p.pos.clone().addScaledVector(fwd, this.speed * dt); np.y += this.vy * dt;
    // 땅이나 건물 속으로 파고들지 않게: 배 아래를 살핀다 (배 자신은 빼고)
    const own = m => m.userData.owner === p || m.userData.piece === p;
    const objs = G.world.walkables.filter(m => !own(m)).concat(G.island.mesh ? [G.island.mesh] : []);
    let floor = -40;
    for (const [x, z] of [[0, 0], [0, 2.6], [0, -2.6], [1.1, 0], [-1.1, 0]]) {
      const c = new THREE.Vector3(x, 0, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw).add(np);
      this.ray = this.ray || new THREE.Raycaster(); this.ray.set(new THREE.Vector3(c.x, np.y + 4, c.z), DOWN); this.ray.far = 30;
      const h = this.ray.intersectObjects(objs, false)[0]; if (h) floor = Math.max(floor, h.point.y);
    }
    if (np.y < floor) { np.y = floor; this.vy = Math.max(0, this.vy); }
    np.y = Math.min(np.y, 120);
    const r = Math.hypot(np.x, np.z); if (r > 700) np.multiplyScalar(700 / r);
    const bob = Math.sin(G.time.elapsed * 1.3) * 0.04;
    p.moveTo(np, yaw, -this.turn * 0.12 * Math.min(1, Math.abs(this.speed) / 6), -this.vy * 0.03 + bob);
    // 사람과 바람 소리
    G.player.pos.copy(p.worldPoint(p.o.helm)); G.player.yaw = G.player.facing = yaw; G.player.model.position.copy(G.player.pos); G.player.model.rotation.y = yaw;
    const homeD = Math.round(Math.hypot(p.pos.x - G.island.arrival.x, p.pos.z - G.island.arrival.z));
    const pas = this.passengers.length ? ` · ${this.passengers.length} passenger(s)` : '';
    G.ui.prompt(`<kbd>W</kbd><kbd>S</kbd> forward/back · <kbd>A</kbd><kbd>D</kbd> turn · <kbd>Space</kbd> up · <kbd>Shift</kbd> down · <kbd>E</kbd> get off<br>${nearI ? `<b style="color:#ffe08a"><kbd>Q</kbd> Talk to the chief of ${nearI.name} (trade · gift · trust ${((G.flags.visits || {})[nearI.id] || {}).trust || 0}/100)</b><br>` : ''}Fuel ${Math.round(d.fuel)}% · speed ${Math.abs(this.speed).toFixed(1)} · altitude ${Math.round(p.pos.y)} · ${homeD}m to our island${pas}`, d.fuel / 100);
    // 손님을 태우고 집에 오면 내려 준다
    if (this.passengers.length && homeD < 30) this.dropPassengers();
  }
  // ---- 다른 섬 ----
  updateIslands(dt) {
    const G = this.G, P = this.ship ? this.ship.pos : G.player.pos, S = G.story, AP = this.auto ? this.auto.ship.pos : null;
    for (const I of ISLANDS) {
      if (I.dir === undefined || I.hidden) continue;
      const o = S.islandMeshes[I.id], c = o ? o.g.position : isleCentre(I), dist = Math.hypot(P.x - c.x, P.z - c.z), dy = Math.abs(P.y - c.y);
      // 가까워질수록 마을 불빛과 섬의 색이 보인다
      const k = THREE.MathUtils.clamp(1 - (dist - 60) / 220, 0, 1);
      if (o) {
        // (마을 불빛 공은 화면을 뿌옇게 가려서 쓰지 않는다)
        const L = this.lights[I.id];
        if (L) { L.visible = k > 0; L.children.forEach(s => s.material.opacity = k * (0.6 + Math.sin(G.time.elapsed * 3 + s.id) * 0.2)); }
        if (k > 0.12 && !o.lit) this.light(I, o); // 가까이 가면 실루엣 대신 진짜 땅으로 보인다 (내려서 걸을 수 있다)
        if (o.lit && dist < 240 && !this.folk[I.id]) this.populate(I, o);
        if (this.folk[I.id] && dist > 420) this.unpopulate(I.id);
        if (!o.lit) o.m.material.color.copy(new THREE.Color(I.color).multiplyScalar(0.18 + k * 0.45));
      }
      if (!this.ship || this.merged(I.id)) continue;
      if (dist < 170 && !G.flags.islands[I.id]) S.reveal(I.id);
      if (I.id === 'lightning' && dist < 90 && !this.near.lstrike) { this.near.lstrike = true; this.ship.data.fuel = Math.max(0, this.ship.data.fuel - 15); G.fx.sparks(this.ship.pos.clone().setY(this.ship.pos.y + 2), 60); G.audio.ui('fell'); G.ui.toast('The people of Thunder Ridge shot lightning at you! Fuel −15%. It looks like you need a gift to get close.', 'Warning', 'red'); }
      if (dist > 120 && I.id === 'lightning') this.near.lstrike = false;
      if (dist < 48 && dy < 40 && !this.near[I.id]) { this.near[I.id] = true; G.ui.toast(`You reached ${I.name}. Press Q on the ship to talk to the chief right away (trade · gift · trust). You can also land the ship on the island and press E to get off and talk to people yourself.`, 'Arrived', 'gold'); }
      if (dist > 80) this.near[I.id] = false;
    }
    // 멀리 나가면 안개가 옅어져 더 멀리 보인다
    const away = this.ship ? THREE.MathUtils.clamp((Math.hypot(P.x, P.z) - 20) / 60, 0, 1) : 0;
    G.scene.fog.density *= 1 - away * 0.6;
  }
  village(I, o) {
    const g = new THREE.Group(), tex = o.glow.material.map;
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 12;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: i % 4 ? 0xffc27a : I.color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      s.position.set(Math.cos(a) * r, 0.8 + Math.random() * 1.5, Math.sin(a) * r); s.scale.setScalar(0.9 + Math.random() * 1.4); g.add(s);
    }
    o.g.add(g); return g;
  }
  visit(I) {
    const G = this.G, T = TRADE[I.id], f = G.flags.visits || (G.flags.visits = {}), v = f[I.id] || (f[I.id] = { trades: 0, people: 0, gift: false, lastDay: -1 }); v.trust = v.trust || 0;
    const gain = (n, why) => { const before = v.trust; v.trust = Math.min(100, v.trust + n); G.story.addLog('island', `${I.name} trust ${before} → ${v.trust} (${why})`); return v.trust >= 100 && before < 100 ? ' They trust us completely now — you can propose joining the islands!' : ''; };
    const hostile = I.id === 'lightning' && v.trades === 0;
    const costTxt = c => Object.entries(c).map(([k, n]) => `${k === 'water' ? 'Stored water' : ITEMS[k].name} ${n}`).join(', ');
    const d = document.getElementById('dialog'); G.ui.modal = 'visit'; document.exitPointerLock?.(); d.classList.remove('hide');
    const draw = text => {
      const canTrade = v.lastDay !== G.time.day;
      const btns = [
        `<button data-a="trade" ${canTrade ? '' : 'disabled'}>Trade: give ${costTxt(T.give)} → get ${costTxt(T.get)}${canTrade ? '' : ' (done for today)'}</button>`,
        !hostile && v.people < 2 ? `<button data-a="people">Take people aboard to come to our island (${2 - v.people} left)</button>` : '',
        !hostile && !v.gift ? '<button data-a="teach">Teach them our technology (trust +25)</button>' : '',
        v.giftDay !== G.time.day ? `<button data-a="present">Give ${costTxt(T.give)} as a gift (trust +15)</button>` : '',
        v.trust >= 100 && !this.merged(I.id) ? '<button data-a="merge" style="border-color:#e0b86a;color:#ffe08a"><b>Propose joining the two islands into one</b></button>' : '',
        '<button data-a="leave">Leave</button>'].join('');
      d.innerHTML = `<div class="who">${esc(I.name)} — Chief ${esc(FOLK[I.id].names[0])}</div><div class="role">Island of ${esc(I.element)} · about ${I.pop} people · ${esc(I.attitude)}</div><div class="role" style="color:#ffe08a">Elements here: ${Object.keys(T.get).filter(k => ITEMS[k].el).map(k => ITEMS[k].name).join(' · ')}</div><div class="trust"><span>Trust in our island <b>${v.trust}</b> / 100</span><i><em style="width:${v.trust}%"></em></i><small>${v.trust >= 100 ? 'They trust us completely. The islands can be joined.' : 'Trade +10 · take people aboard +10 · gift +15 · teach technology +25 — at 100 the two islands can be joined into one'}</small></div><div class="txt">${esc(text)}</div><div class="ch">${btns}</div>`;
      d.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
        G.audio.ui('tick'); const a = b.dataset.a;
        if (a === 'leave') return this.closeVisit();
        if (a === 'trade') {
          if (!G.inv.take(T.give)) return draw(`We don't have enough to give. Needed: ${costTxt(T.give)}.`);
          for (const k in T.get) G.inv.add(k, T.get[k]);
          v.trades++; v.lastDay = G.time.day; G.story.addLog('island', `Traded with ${I.name}: ${costTxt(T.give)} → ${costTxt(T.get)}.`);
          const m = gain(I.id === 'lightning' ? 6 : 10, 'trade');
          return draw(`${T.line} (Received: ${costTxt(T.get)})${m}`);
        }
        if (a === 'people') {
          const n = 1 + (Math.random() < 0.5 && v.people === 0 ? 1 : 0);
          for (let i = 0; i < n; i++) { const s = G.pop.randomSpec(); s.prof = `${I.name}-born ${s.prof}`; this.passengers.push(s); }
          v.people += n; const m = gain(10, 'took their people in');
          return draw(m + `${n} packed their things and boarded the airship. They get off when you fly back to our island. About them: ${I.tech}`);
        }
        if (a === 'present') {
          if (!G.inv.take(T.give)) return draw(`Not enough to give. Needed: ${costTxt(T.give)}.`);
          v.giftDay = G.time.day; const m = gain(15, 'gift');
          return draw(`Chief ${FOLK[I.id].names[0]} takes the gift and bows deeply.${m}`);
        }
        if (a === 'merge') { this.closeVisit(); return this.merge(I); }
        if (a === 'teach') {
          v.gift = true; G.inv.add('relic', 1); G.story.relics = (G.story.relics || 0);
          G.pop.list.forEach(n => n.needs.mood = Math.min(100, n.needs.mood + 4));
          G.story.addLog('island', `Taught our technology to ${I.name}. They gave us a relic.`);
          const m = gain(25, 'taught technology');
          return draw(m + `You showed them how to make water bowls, twist cord and make a shaper. People crowd round and copy you. In return: ${T.gift} (Carved Relic +1)`);
        }
      });
    };
    draw(hostile ? `People holding lightning poles glare at your deck. "Come no closer." A gift (${costTxt(T.give)}) might change their minds.` : `${I.culture} The people crowd to the island's edge to see the airship. They say they have never seen a ship like it.`);
  }
  closeVisit() { this.G.ui.closeAll(); }
  // ---- 주민이 스스로 비행선을 몰고 다른 섬에 다녀온다 ----
  envoyTarget() {
    const G = this.G, vs = G.flags.visits || {};
    const list = ISLANDS.filter(I => I.dir !== undefined && !I.hidden && G.flags.islands[I.id] && !this.merged(I.id) && ((vs[I.id] || {}).trust || 0) < 100 && G.story.islandMeshes[I.id]);
    return list.sort((a, b) => ((vs[b.id] || {}).trust || 0) - ((vs[a.id] || {}).trust || 0) || a.dist - b.dist)[0] || null;
  }
  canVoyage(ship) {
    const G = this.G;
    return ship && ship.complete && G.build.pieces.includes(ship) && !this.ship && !this.auto && !this.merging && !G.storm.active && !G.storm.warning && !G.meeting.active
      && G.player.pos.distanceTo(ship.pos) > 4 && this.envoyTarget();
  }
  wantEnvoy(n) {
    const G = this.G; if (G.time.elapsed < (this.nextVoyage ?? 200)) return false;
    const ship = G.build.ofType('skiff').find(p => p.complete);
    if (!this.canVoyage(ship) || n.traits.sociability + n.traits.curiosity < 1.0 || n.needs.thirst < 25 || n.needs.hunger < 25) return false;
    this.nextVoyage = G.time.elapsed + 180 * 1.2;
    n.speak({ precise: 'The airship is sitting idle. I\'ll take it to another island.', warm: 'I\'ll take the ship and go say hello to the neighbours.', terse: 'The airship. I\'ll go.', curious: 'May I fly that airship? I want to see another island!', gruff: 'Borrowing the ship. Back soon.' }[n.voice], 5);
    return n.setTask('board', n.edgeSafe(ship.pos), ship);
  }
  startVoyage(n, ship) {
    const G = this.G; if (!this.canVoyage(ship)) return false;
    const I = this.envoyTarget(); if (!I) return false;
    if ((ship.data.fuel ?? 100) < 70) for (let i = 0; i < 3 && n.spare({ crystal: 1 }); i++) { G.inv.take({ crystal: 1 }); ship.data.fuel = Math.min(100, (ship.data.fuel ?? 100) + 25); }
    this.auto = { n, ship, I, phase: 'go', home: ship.pos.clone(), yaw: ship.yaw, t: 0, pass: 0, speed: 0 };
    n.onShip = ship; n.task = null;
    G.ui.toast(`${n.name.split(' ')[0]} took the airship to ${I.name}. They'll trade, build trust and come back.`, 'Residents on their own', 'gold');
    G.story.addLog('npc', `${n.name} left for ${I.name} in the airship.`); G.pop.news(`${n.name.split(' ')[0]} flew the airship to ${I.name}.`);
    return true;
  }
  envoyDiplomacy(A) {
    const G = this.G, I = A.I, T = TRADE[I.id], n = A.n, vs = G.flags.visits || (G.flags.visits = {});
    const v = vs[I.id] || (vs[I.id] = { trades: 0, people: 0, gift: false, lastDay: -1 }); v.trust = v.trust || 0;
    const before = v.trust, did = [];
    const costTxt = c => Object.entries(c).map(([k, q]) => `${k === 'water' ? 'Stored water' : ITEMS[k].name} ${q}`).join(', ');
    if (!v.gift && !(I.id === 'lightning' && v.trades === 0)) { v.gift = true; G.inv.add('relic', 1); v.trust += 25; did.push('taught our technology (relic +1)'); }
    if (v.lastDay !== G.time.day && n.spare(T.give)) { G.inv.take(T.give); for (const k in T.get) G.inv.add(k, T.get[k], true); v.trades++; v.lastDay = G.time.day; v.trust += I.id === 'lightning' ? 6 : 10; did.push(`traded (got ${costTxt(T.get)})`); }
    if (v.giftDay !== G.time.day && n.spare(T.give)) { G.inv.take(T.give); v.giftDay = G.time.day; v.trust += 15; did.push('gift'); }
    if (v.people < 2 && !(I.id === 'lightning' && v.trades === 0)) { v.people++; A.pass++; v.trust += 10; did.push('took one person aboard'); }
    v.trust = Math.min(100, v.trust);
    A.report = `${n.name.split(' ')[0]} at ${I.name}: ${did.length ? did.join(', ') : 'only said hello'} — trust ${before} → ${v.trust}${v.trust >= 100 ? '. The islands can now be joined! (Fly there and press Q → join)' : ''}`;
    G.story.addLog('island', A.report);
    n.speak({ precise: 'Negotiation complete. The numbers are good.', warm: 'The chief gave me a warm welcome.', terse: 'Done. Heading back.', curious: 'Those islanders are so much fun!', gruff: 'Deal\'s done. Let\'s go.' }[n.voice], 5);
    G.ui.toast(A.report, 'Diplomacy', 'gold');
  }
  updateAuto(dt) {
    const A = this.auto; if (!A) return;
    const G = this.G, ship = A.ship, n = A.n;
    if (!G.build.pieces.includes(ship) || !G.pop.list.includes(n)) { if (n) n.onShip = null; this.auto = null; return; }
    const o = G.story.islandMeshes[A.I.id];
    const isle = o.g.position, toHome = new THREE.Vector3(A.home.x - isle.x, 0, A.home.z - isle.z).normalize();
    const tgt = A.phase === 'back' ? A.home.clone() : isle.clone().addScaledVector(toHome, 24).setY(isle.y + 7);
    const flat = new THREE.Vector3(tgt.x - ship.pos.x, 0, tgt.z - ship.pos.z), d = flat.length();
    const cruise = Math.max(A.home.y, isle.y) + 16;
    let yaw = ship.yaw;
    if (A.phase === 'stay') { A.t += dt; if (A.t > 10) { A.phase = 'back'; A.speed = 0; } }
    else {
      if (d > 0.5) yaw += angDiff(Math.atan2(flat.x, flat.z), yaw) * Math.min(1, dt * 1.2);
      A.speed += (Math.min(14, d * 0.7) - A.speed) * Math.min(1, dt * 0.8);
      const fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      const np = ship.pos.clone().addScaledVector(fwd, Math.min(A.speed * dt, d));
      const wantY = d > 45 ? cruise : tgt.y;
      np.y += THREE.MathUtils.clamp(wantY - np.y, -5 * dt, 5 * dt);
      ship.moveTo(np, yaw, 0, Math.sin(G.time.elapsed * 1.3) * 0.03);
      ship.data.fuel = Math.max(5, (ship.data.fuel ?? 100) - dt * 0.25);
      if (A.phase === 'go' && d < 6) { A.phase = 'stay'; A.t = 0; this.envoyDiplomacy(A); }
      if (A.phase === 'back' && d < 1.2 && Math.abs(ship.pos.y - A.home.y) < 0.4) {
        ship.moveTo(A.home, A.yaw); n.onShip = null; this.auto = null;
        n.pos.copy(n.edgeSafe(A.home)); n.task = null; n.lastDone = `I went to ${A.I.name}. Trust is now ${((G.flags.visits || {})[A.I.id] || {}).trust}`;
        for (let i = 0; i < A.pass; i++) { const s = G.pop.randomSpec(); s.prof = `${A.I.name}-born ${s.prof}`; const np2 = G.pop.scheduleArrival(s); if (np2) { np2.state = 'active'; np2.pos.copy(n.pos).add(new THREE.Vector3(0.6 * (i + 1), 0, 0)); } }
        G.ui.toast(`${n.name.split(' ')[0]} is back from ${A.I.name}.${A.pass ? ` ${A.pass} came along.` : ''}`, 'Return', 'gold');
        G.pop.news(`${n.name.split(' ')[0]} has been to ${A.I.name}.`); G.save.save();
        return;
      }
    }
    n.pos.copy(ship.worldPoint(ship.o.helm)); n.yaw = ship.yaw;
  }
  // ---- 끝없는 공허: 섬을 다 모아도 새 섬이 계속 떠내려온다 ----
  register(d) {
    if (ISLANDS.find(I => I.id === d.id)) return;
    ISLANDS.push(d.isle); TRADE[d.id] = d.trade; FOLK[d.id] = d.folk; this.G.story.buildIsland(d.isle);
  }
  maybeSpawn() {
    const G = this.G, f = G.flags;
    if (!f.merged || !Object.keys(f.merged).length) return; // 첫 합병 뒤부터
    const open = ISLANDS.filter(I => I.dir !== undefined && !I.hidden && !this.merged(I.id)).length;
    if (open >= 2 || (open === 1 && G.time.day % 6)) return;
    const n = (f.extraN = (f.extraN || 0) + 1), R = Math.random, pick = a => a[Math.floor(R() * a.length)];
    const els = ['fe', 'pb', 'sul', 'al', 'si', 'ag', 'sn', 'cc', 'ca', 'cu', 'au'], e1 = pick(els), e2 = pick(els.filter(e => e !== e1));
    const style = pick(['wind', 'fire', 'ice', 'nature', 'lightning']), hut = { wind: 'tent', fire: 'forge', ice: 'igloo', nature: 'treehut', lightning: 'spike' }[style];
    const color = pick(['#ffd27a', '#ff9ab0', '#9affd0', '#a0b8ff', '#e0a0ff', '#ffb070', '#c8ff8a', '#8ae8ff']);
    const name = pick(['Silver', 'Red', 'Black', 'Blue', 'Golden', 'Ash', 'Dawn', 'Mist', 'Starlight', 'Deep']) + ' ' + pick(['Anvil', 'Beacon', 'Nest', 'Hollow', 'Ridge', 'Spring', 'Hill', 'Ferry', 'Garden', 'Rock']);
    const want = pick([{ cord: 3 }, { water: 10 }, { fruit: 4 }, { plank: 4 }, { mushroom: 5 }, { soup: 2 }, { crystal: 4 }]);
    const id = 'x' + n, big = 1 + Math.min(2, n * 0.15);
    const d = { id,
      isle: { id, name, element: `${ITEMS[e1].name}·${ITEMS[e2].name}`, color, dir: 0.01 + R() * 6.27, dist: 300 + Math.round(R() * 220), h: Math.round(-50 + R() * 120), pop: 120 + Math.round(R() * 500), attitude: pick(['Friendly', 'Wary', 'Curious']), tech: 'People who drifted in from the far Void. They have held on with no Archive and no Weeping Stone.', culture: `An island that drifted in on the Void's current. It yields ${ITEMS[e1].name} and ${ITEMS[e2].name}.` },
      trade: { give: want, get: { [e1]: Math.round(5 * big), [e2]: Math.round(4 * big), crystal: 3, dirt: 6 }, line: 'You know how to make things like this? Take what our island yields. As much as you like.', gift: 'They give you a relic they have kept for a long time.' },
      folk: { style, hut, cloth: new THREE.Color(color).getHex(), fire: style === 'fire', names: Array.from({ length: 8 }, () => pick(['Gaon', 'Narae', 'Dasom', 'Raon', 'Ridge', 'Bada', 'Saeron', 'Ara', 'Joeun', 'Chansol', 'Taeyang', 'Haneul', 'Hanul', 'Boram', 'Seulgi', 'Eden'])),
        lines: ['I don\'t know how long we drifted. Yours is the first other light we\'ve seen.', `Our island is littered with ${ITEMS[e1].name}. We just don't know how to use it.`, 'That big island is yours? The islands were joined together… could you take us in too?', 'We lost a few people every time a storm came. Is there really such a thing as a barrier?'] } };
    (f.extraIsles || (f.extraIsles = [])).push(d); this.register(d); f.islands[id] = true;
    G.ui.toast(`A new island, '${name}', has drifted close on the Void's current. It yields ${d.isle.element}. Check where it is on the map (Tab → Void).`, 'New island found', 'gold');
    G.story.addLog('discovery', `A new island, ${name}, drifted in. About ${d.isle.pop} people.`); G.audio.ui('relic');
  }
  // ---- 두 섬을 하나로 ----
  merged(id) { const m = this.G.flags.merged; return !!(m && m[id]); }
  dockPoint(I) { // 우리 섬(과 이미 합쳐진 섬들) 가장자리 바깥, 그 섬 쪽 방향
    const G = this.G, o = G.story.islandMeshes[I.id], c = G.island.arrival, W = G.world;
    const dir = new THREE.Vector3(o.g.position.x - c.x, 0, o.g.position.z - c.z).normalize();
    let r = 1, gy = c.y;
    for (; r < 160; r += 0.4) { const h = W.ground(c.x + dir.x * r, c.y + 4, c.z + dir.z * r, 10); if (!h || h.object === o.m) break; gy = h.point.y; }
    return new THREE.Vector3(c.x + dir.x * (r + 18 * 0.72), gy - 0.15, c.z + dir.z * (r + 18 * 0.72));
  }
  merge(I) {
    const G = this.G, o = G.story.islandMeshes[I.id];
    if (!o || this.merging) return;
    this.merging = { I, o, from: o.g.position.clone(), to: this.dockPoint(I), t: 0 };
    G.audio.ui('relic'); G.island.arrivalGlow = 1;
    G.ui.toast(`The people of ${I.name} tune the crystal under their island to our field. The two islands begin to move toward each other…`, 'Two islands become one', 'gold');
  }
  updateMerge(dt) {
    const M = this.merging; if (!M) return;
    const G = this.G, prev = M.o.g.position.clone();
    M.t = Math.min(1, M.t + dt / 14); const k = M.t * M.t * (3 - 2 * M.t);
    M.o.g.position.lerpVectors(M.from, M.to, k); M.o.g.updateMatrixWorld(true);
    const d = M.o.g.position.clone().sub(prev);
    // 그 섬 위에 있는 것들도 함께 움직인다
    const f = this.folk[M.I.id]; if (f) { f.list.forEach(v => v.pos.add(d)); f.huts.position.add(d); }
    const onIt = p => { const h = G.world.ground(p.x, p.y + 1, p.z, 4); return h && h.object === M.o.m; };
    if (!this.ship && onIt(G.player.pos)) G.player.pos.add(d);
    for (const sk of G.build.ofType('skiff')) if (sk.pos.distanceTo(M.o.g.position) < 30) sk.moveTo(sk.pos.clone().add(d), sk.yaw);
    if (Math.random() < dt * 6) G.fx.sparks(M.o.g.position.clone().add(new THREE.Vector3((Math.random() - .5) * 30, 0, (Math.random() - .5) * 30)), 12);
    if (M.t >= 1) {
      const I = M.I; this.merging = null;
      (G.flags.merged || (G.flags.merged = {}))[I.id] = M.to.toArray();
      // 그 섬 사람 몇몇이 우리 주민이 된다
      const n = this.joinFolk(I, M.o);
      G.island.stability = Math.min(100, G.island.stability + 15);
      G.pop.list.forEach(p => p.needs.mood = Math.min(100, p.needs.mood + 10));
      G.ui.toast(`${I.name} has joined our island! The island is much bigger, and ${n} people became our residents. Goods from ${I.name} now come into storage every morning.`, 'A bigger island', 'gold');
      G.story.addLog('island', `${I.name} and our island became one.`); G.save.save();
      setTimeout(() => this.maybeSpawn(), 9000);
    }
  }
  // 그 섬에 살던 사람들이 모두 진짜 우리 주민이 된다 (일하고, 짓고, 말하고, 회의에도 나온다)
  joinFolk(I, o) {
    const G = this.G, f = this.folk[I.id], F = FOLK[I.id];
    const src = f && f.list.length ? f.list : Array.from({ length: 6 }, (_, i) => ({ name: F.names[i % F.names.length], kind: ['male', 'female'][i % 2], look: null, pos: null }));
    let n = 0;
    for (const v of src) {
      const s = G.pop.randomSpec(); s.name = v.name; s.kind = v.kind; if (v.look) s.look = v.look; s.prof = `${I.name}-born ${s.prof}`;
      const np = G.pop.scheduleArrival(s); if (!np) continue;
      np.state = 'active'; np.task = null;
      const p = v.pos ? v.pos.clone() : o.g.position.clone().add(new THREE.Vector3((Math.random() - .5) * 10, 0, (Math.random() - .5) * 10));
      const gy = G.world.groundY(p.x, p.z, o.g.position.y + 12);
      if (gy === null || gy === undefined) np.pos.copy(G.island.arrival).add(new THREE.Vector3((Math.random() - .5) * 2, 0, (Math.random() - .5) * 2)); else np.pos.set(p.x, gy, p.z);
      if (v.anim) G.scene.remove(v.anim.object);
      n++;
    }
    if (f) f.list.length = 0;
    (G.flags.joined || (G.flags.joined = {}))[I.id] = true;
    return n;
  }
  // 저장된 합병을 다시 적용한다
  applyMerges() {
    const G = this.G, m = G.flags.merged || {};
    for (const id in m) {
      const I = ISLANDS.find(x => x.id === id), o = G.story.islandMeshes[id]; if (!I || !o) continue;
      o.g.position.fromArray(m[id]); o.g.updateMatrixWorld(true); this.light(I, o);
      if (!(G.flags.joined || {})[id]) { const n = this.joinFolk(I, o); setTimeout(() => G.ui.toast(`From ${I.name}, ${n} people became our residents.`, 'New residents', 'gold'), 3000); } // 예전 저장: 합쳐졌는데 주민이 안 된 섬
    }
  }
  light(I, o) {
    const G = this.G; if (o.lit) return; o.lit = true;
    const mat = chunkMaterial().clone(); mat.onBeforeCompile = chunkMaterial().onBeforeCompile; mat.color = new THREE.Color(I.color).lerp(new THREE.Color(0xffffff), 0.82); o.m.material = mat;
    mat.emissive = new THREE.Color(I.color).multiplyScalar(0.035); // 점광원 대신 은은한 자체 발광 (가볍다)
    o.m.userData.walkable = true; o.m.userData.isle = I.id; o.g.updateMatrixWorld(true); G.world.addWalkable(o.m);
  }

  dropPassengers() {
    const G = this.G;
    for (const s of this.passengers) { const n = G.pop.scheduleArrival(s); if (n) { n.pos.copy(this.ship.worldPoint([0, 1.2, 0])); } }
    G.ui.toast(`${this.passengers.length} passenger(s) jumped down from the airship onto our island.`, 'New residents', 'gold');
    this.passengers = [];
  }
  // ---- 다른 섬의 사람들 ----
  populate(I, o) {
    const F = FOLK[I.id], G = this.G, list = [], top = (x, z) => { const h = G.world.ground(x, I.h + 20, z, 40); return h && h.object === o.m ? h.point.y : null; };
    const spot = r => { for (let k = 0; k < 20; k++) { const a = Math.random() * Math.PI * 2, rr = Math.random() * r; const x = o.g.position.x + Math.cos(a) * rr, z = o.g.position.z + Math.sin(a) * rr, y = top(x, z); if (y !== null) return new THREE.Vector3(x, y, z); } return null; };
    const huts = new THREE.Group(); G.scene.add(huts);
    for (let i = 0; i < 7; i++) { const p = spot(12); if (p) { const h = this.hut(F, I); h.position.copy(p); h.rotation.y = Math.random() * 6; huts.add(h); } }
    for (let i = 0; i < 26; i++) { const p = spot(16); if (p) { const d = this.decor(I.id, i); d.position.copy(p); d.rotation.y = Math.random() * 6; d.scale.setScalar(0.7 + Math.random() * 0.7); huts.add(d); } }
    const n = this.merged(I.id) ? 0 : Math.min(10, 5 + Math.round(I.pop / 80)); // 합쳐진 섬 사람들은 이미 우리 주민이다
    for (let i = 0; i < n; i++) {
      const p = spot(13); if (!p) continue;
      const kind = ['male', 'female', 'male', 'female', 'soldier'][i % 5], seed = I.dir * 100 + i * 7.7;
      const look = lookFromSeed(seed, kind); if (kind !== 'soldier' && Math.sin(seed) > 0) look.scarf = F.cloth; if (i === 0) { look.cloak = F.cloth; if (kind === 'male') look.hat = 'band'; }
      const anim = Characters.create(kind, { look }); G.scene.add(anim.object);
      list.push({ anim, pos: p, yaw: Math.random() * 6, target: null, wait: Math.random() * 4, name: F.names[i % F.names.length] + (i >= F.names.length ? ' ' + (i + 1) : ''), kind, look, leader: i === 0, I, o, line: 0 });
    }
    this.folk[I.id] = { list, huts, top };
  }
  unpopulate(id) { const f = this.folk[id]; if (!f) return; f.list.forEach(v => this.G.scene.remove(v.anim.object)); this.G.scene.remove(f.huts); delete this.folk[id]; }
  hut(F, I) {
    const g = new THREE.Group(), cloth = material('cloth').clone(); cloth.color = new THREE.Color(F.cloth).lerp(new THREE.Color(0xc8b8a0), 0.55); cloth.side = THREE.DoubleSide;
    const m = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
    if (F.hut === 'tent') { m(new THREE.ConeGeometry(1.3, 2.0, 6, 1, true), cloth, 0, 1.0, 0); m(new THREE.CylinderGeometry(0.03, 0.03, 2.6, 4), material('darkwood'), 0, 1.3, 0); }
    else if (F.hut === 'forge') { m(new THREE.CylinderGeometry(1.2, 1.4, 1.4, 8), material('stone'), 0, 0.7, 0); m(new THREE.ConeGeometry(1.5, 1.0, 8), material('rock'), 0, 1.9, 0); const f = m(new THREE.SphereGeometry(0.3, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff8a3a }), 0, 0.45, 1.25); f.scale.y = 0.6; }
    else if (F.hut === 'igloo') m(new THREE.SphereGeometry(1.3, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe6f4ff, roughness: 0.35 }), 0, 0, 0);
    else if (F.hut === 'treehut') { m(new THREE.CylinderGeometry(0.25, 0.35, 2.4, 7), material('bark'), 0, 1.2, 0); m(new THREE.BoxGeometry(1.6, 0.9, 1.6), material('wood'), 0, 2.6, 0); m(new THREE.ConeGeometry(1.4, 1.0, 4), material('thatch'), 0, 3.5, 0).rotation.y = Math.PI / 4; m(new THREE.SphereGeometry(1.2, 8, 6), material('leaf'), 0.9, 3.4, -0.4); }
    else { m(new THREE.CylinderGeometry(0.06, 0.12, 3.6, 6), material('metal'), 0, 1.8, 0); m(new THREE.BoxGeometry(1.4, 1.0, 1.4), material('rock'), 0, 0.5, 0); }
    return g;
  }
  // 섬마다 다른 풍경: 숲의 나무, 얼음 기둥, 용암 바위, 바람 풀, 번개 쇠기둥
  decor(id, i) {
    const g = new THREE.Group(), m = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
    const kind = i % 3; id = (FOLK[id] && FOLK[id].style) || id;
    if (id === 'nature' || (id === 'wind' && kind === 0)) {
      m(new THREE.CylinderGeometry(0.12, 0.2, 2.2, 7), material('bark'), 0, 1.1, 0);
      for (let k = 0; k < 3; k++) m(new THREE.IcosahedronGeometry(0.9 - k * 0.15, 1), material('leaf'), (k - 1) * 0.35, 2.2 + k * 0.45, (k % 2) * 0.3);
    } else if (id === 'ice') {
      const mt = new THREE.MeshStandardMaterial({ color: 0xcfefff, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85 });
      for (let k = 0; k < 3; k++) { const c = m(new THREE.ConeGeometry(0.25 + k * 0.08, 1.6 - k * 0.3, 5), mt, (k - 1) * 0.35, 0.8 - k * 0.15, (k % 2) * 0.25); c.rotation.z = (k - 1) * 0.25; }
    } else if (id === 'fire') {
      const lava = new THREE.MeshStandardMaterial({ color: 0x3a2a24, roughness: 0.9, emissive: 0xff5a1a, emissiveIntensity: kind === 0 ? 0.35 : 0.05 });
      for (let k = 0; k < 3; k++) m(new THREE.DodecahedronGeometry(0.35 + k * 0.12, 0), lava, (k - 1) * 0.45, 0.25 + k * 0.05, (k % 2) * 0.3).rotation.set(k, k * 2, 0);
    } else if (id === 'lightning') {
      m(new THREE.CylinderGeometry(0.04, 0.08, 2.6, 6), material('metal'), 0, 1.3, 0);
      m(new THREE.DodecahedronGeometry(0.45, 0), material('rock'), 0.2, 0.2, 0.1);
    } else { // 바람의 섬: 풀숲
      const grass = new THREE.MeshStandardMaterial({ color: 0x9fd68a, roughness: 0.9 });
      for (let k = 0; k < 6; k++) { const c = m(new THREE.ConeGeometry(0.06, 0.7 + Math.random() * 0.5, 4), grass, Math.cos(k) * 0.25, 0.35, Math.sin(k) * 0.25); c.rotation.z = Math.cos(k * 3) * 0.3; }
    }
    return g;
  }
  islanders() { const out = []; for (const k in this.folk) out.push(...this.folk[k].list); return out; }
  updateFolk(dt) {
    const G = this.G, P = G.player.pos;
    for (const k in this.folk) {
      const f = this.folk[k];
      const far = f.list.length && f.list[0].pos.distanceTo(G.camera.position) > 90;
      f.list.forEach(v => v.anim.object.visible = !far); if (far) continue;
      for (const v of f.list) {
        const near = v.pos.distanceTo(P) < 4.5 && !this.ship;
        let speed = 0;
        if (near) v.yaw += angDiff(Math.atan2(P.x - v.pos.x, P.z - v.pos.z), v.yaw) * Math.min(1, dt * 4);
        else if (v.target) {
          const to = v.target.clone().sub(v.pos); to.y = 0; const d = to.length();
          if (d < 0.3) { v.target = null; v.wait = 2 + Math.random() * 6; }
          else { speed = 1.1; const s = Math.min(d, speed * dt); const nx = v.pos.x + to.x / d * s, nz = v.pos.z + to.z / d * s, y = f.top(nx, nz); if (y === null) v.target = null; else { v.pos.set(nx, y, nz); v.yaw += angDiff(Math.atan2(to.x, to.z), v.yaw) * Math.min(1, dt * 6); } }
        } else if ((v.wait -= dt) < 0) { const a = Math.random() * Math.PI * 2, r = 2 + Math.random() * 5; v.target = v.pos.clone().add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); }
        v.anim.update(dt, speed, { wave: near && v.waveT > 0 });
        v.waveT = (v.waveT || 0) - dt;
        const o = v.anim.object; o.position.copy(v.pos); o.rotation.y = v.yaw; v.anim.syncAcc();
      }
    }
  }
  talk(v) {
    const G = this.G, F = FOLK[v.I.id];
    if (v.leader) return this.visit(v.I);
    v.waveT = 1.5; G.audio.ui('tick');
    if (!this.toldChief) { this.toldChief = true; setTimeout(() => G.ui.toast(`Trading, gifts, trust and joining islands are done by talking (E) to Chief ${FOLK[v.I.id].names[0]}, who has the yellow marker.`, 'Chief', 'gold'), 1200); }
    G.ui.toast(F.lines[(v.line++ + v.name.length) % F.lines.length], `${v.name} · ${v.I.name}`);
  }
  toJSON() { return { ship: this.ship ? this.ship.id : null, passengers: this.passengers }; }
  load(o) { (this.G.flags.extraIsles || []).forEach(d => this.register(d)); if (!o) return; this.passengers = o.passengers || []; }
}
function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
