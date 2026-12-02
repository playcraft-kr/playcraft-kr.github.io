// VOIDBOUND — 하나뿐인 제작법 데이터베이스.
// 손으로 만드는 물건(item)과 설치물(build) 모두 여기서 해금 조건(gate)을 관리한다.
// gate: s = 발견해야 하는 재료, b = 먼저 지어야 하는 것, r = 필요한 연구, nr = 이 연구가 끝나면 사라짐
import { ITEMS, RESEARCH } from './items.js';

export const CATS = [['tools', 'Tools'], ['build', 'Building'], ['farm', 'Farming'], ['water', 'Water Collection'], ['store', 'Saved'], ['tech', 'Tech'], ['crystal', 'Crystal Research'], ['transport', 'Transport'], ['elements', 'Element Crafting'], ['decor', 'Living & Decor']];

const B = (id, cat, gate) => ({ id, kind: 'build', cat, gate });
export const DB = [
  // 도구
  { id: 'soup', kind: 'item', cat: 'farm', name: 'Cook Root Soup', out: { soup: 2 }, in: { tuber: 2, water: 2 }, time: 3, station: 'campfire', gate: { s: ['tuber'], b: ['campfire'] } },
  { id: 'dirt1', kind: 'item', cat: 'tools', name: 'Crush stone → soil', out: { dirt: 3 }, in: { stone: 1 }, time: 1.5, gate: { s: ['stone'] } },
  { id: 'dirt2', kind: 'item', cat: 'farm', name: 'Make compost soil', out: { dirt: 4 }, in: { fiber: 3, fruit: 1 }, time: 2, gate: { s: ['fiber', 'fruit'] } },
  { id: 'cord',   kind: 'item', cat: 'tools', out: { cord: 1 },   in: { fiber: 3 },                   time: 1.5, gate: { s: ['fiber'] } },
  { id: 'cucoil', kind: 'item', cat: 'elements', name: 'Wind a copper coil', out: { coil: 1 }, in: { cu: 2, crystal: 1 }, time: 3, station: 'workbench', gate: { s: ['cu'] } },
  { id: 'steel', kind: 'item', cat: 'elements', name: 'Steel ingot (iron + carbon)', out: { ingot: 2 }, in: { fe: 2, cc: 1 }, time: 3, station: 'workbench', gate: { s: ['fe'] } },
  { id: 'silens', kind: 'item', cat: 'elements', name: 'Silicon lens (farsight lens)', out: { lens: 1 }, in: { si: 2, al: 1 }, time: 4, station: 'workbench', gate: { s: ['si'] } },
  { id: 'goldc', kind: 'item', cat: 'elements', effect: 'flag', flag: 'goldContacts', iconKey: 'item:au', name: 'Gold Contacts', desc: 'Fit gold contacts to every crystal generator. Crystals grow 1.5× faster.', out: {}, in: { au: 2, cu: 1 }, time: 4, gate: { s: ['au'] } },
  { id: 'leadsh', kind: 'item', cat: 'elements', effect: 'flag', flag: 'leadShield', max: 3, iconKey: 'item:pb', name: 'Lead Shielding', desc: 'Bury lead plates around the island. Void Storm protection +8% (stacks up to three times).', out: {}, in: { pb: 4 }, time: 4, gate: { s: ['pb'] } },
  { id: 'agfilter', kind: 'item', cat: 'elements', effect: 'flag', flag: 'silverFilter', iconKey: 'item:ag', name: 'Silver Filter', desc: 'Fit silver filters to rain catchers and mist condensers. Water collects 1.5× faster.', out: {}, in: { ag: 2, sn: 1 }, time: 4, gate: { s: ['ag'] } },
  { id: 'alhull', kind: 'item', cat: 'elements', effect: 'flag', flag: 'lightHull', iconKey: 'item:al', name: 'Aluminum Hull', desc: 'Clad the airship in aluminum. 1.4× faster and uses 40% less fuel.', out: {}, in: { al: 4, fe: 1 }, time: 5, gate: { s: ['al'] } },
  { id: 'fert', kind: 'item', cat: 'elements', effect: 'fert', iconKey: 'item:sul', name: 'Sulfur Fertilizer', desc: 'Mix sulfur and calcium and spread it on fields and trees. All crops and trees grow 1.6× faster for three days.', out: {}, in: { sul: 1, ca: 2 }, time: 3, gate: { s: ['sul'] } },
  { id: 'heartup', kind: 'item', cat: 'elements', effect: 'flag', flag: 'heartLv', max: 99, iconKey: 'item:crystal', name: 'Island Heart Resonance (endless upgrade)', desc: 'Melt elements into the island\'s crystal. Each time, every device that produces water, crystals or food by itself gets 10% faster. Stacks without limit.', out: {}, in: { au: 1, ag: 1, fe: 3, cu: 2, crystal: 8 }, time: 5, gate: { s: ['au', 'ag'] } },
  { id: 'glider', kind: 'item', cat: 'transport', out: { glider: 1 }, in: { plank: 2, cord: 4, fiber: 8 }, time: 4, once: true, gate: { s: ['fiber'], r: ['woodwork'] } },
  { id: 'shaper', kind: 'item', cat: 'tools', out: { shaper: 1 }, in: { wood: 1, stone: 2, cord: 1 }, time: 3, once: true, gate: { s: ['wood', 'stone'] } },
  { id: 'lens',   kind: 'item', cat: 'tools', out: { lens: 1 },   in: { crystal: 3, plank: 1 },       time: 5, station: 'workbench', gate: { r: ['farsight'] } },
  // 건축
  { id: 'plank',  kind: 'item', cat: 'build', out: { plank: 2 },  in: { wood: 1 },                    time: 2, station: 'workbench', gate: { b: ['workbench'] } },
  { id: 'brick',  kind: 'item', cat: 'build', out: { brick: 2 },  in: { dirt: 2, water: 1 },          time: 2, station: 'workbench', gate: { r: ['masonry'] } },
  B('soil', 'build', { s: ['crystal'] }),
  B('foundation', 'build', { b: ['workbench'] }), B('floor', 'build', { b: ['workbench'] }), B('wall', 'build', { b: ['workbench'] }),
  B('pillar', 'build', { b: ['workbench'] }), B('ladder', 'build', { b: ['workbench'] }), B('lean', 'build', { b: ['workbench'] }), B('railing', 'build', { b: ['workbench'] }), B('bridge', 'build', { b: ['workbench'] }),
  B('window', 'build', { r: ['woodwork'] }), B('doorway', 'build', { r: ['woodwork'] }), B('stairs', 'build', { r: ['woodwork'] }), B('roof', 'build', { r: ['woodwork'] }),
  B('curve', 'build', { r: ['curves'] }),
  // 농업
  { id: 'seedF',  kind: 'item', cat: 'farm', out: { seed: 1 },    in: { fruit: 2 },                   time: 2, name: 'Take out pear seeds', gate: { s: ['fruit'] } },
  B('planter', 'farm', { b: ['workbench'] }),
  // 물 수집
  B('basin', 'water', { s: ['dirt', 'stone'] }), B('catcher', 'water', { b: ['workbench'] }),
  { id: 'field2', kind: 'item', cat: 'crystal', effect: 'field', level: 2, iconKey: 'build:field:', name: 'Field Upgrade Ⅰ — range 10m', desc: 'Widens the barrier of the nearest field generator. Radius 7m → 10m.', out: {}, in: { crystal: 4, stone: 4, cord: 2 }, time: 3, gate: { s: ['crystal'] } },
  { id: 'field3', kind: 'item', cat: 'crystal', effect: 'field', level: 3, iconKey: 'build:field:', name: 'Field Upgrade Ⅱ — range 14m', desc: 'Amplify the field with resonance coils. Radius 10m → 14m.', out: {}, in: { crystal: 6, coil: 1, stone: 4 }, time: 4, gate: { r: ['resonance'] } },
  { id: 'field4', kind: 'item', cat: 'crystal', effect: 'field', level: 4, iconKey: 'build:field:', name: 'Field Upgrade Ⅲ — range 19m', desc: 'Iron-banded coils cover the whole island. Radius 14m → 19m.', out: {}, in: { crystal: 8, coil: 2, ingot: 2 }, time: 5, gate: { r: ['wards'] } },
  { id: 'stone2', kind: 'item', cat: 'water', effect: 'stone', level: 2, icon: 'stoneup', name: 'Awaken the Weeping Stone Ⅰ', desc: 'Feed crystal shards to the stone. A drop every 5 s → 3.5 s.', out: {}, in: { crystal: 2 }, time: 3, gate: { s: ['crystal'] } },
  { id: 'stone3', kind: 'item', cat: 'water', effect: 'stone', level: 3, icon: 'stoneup', name: 'Awaken the Weeping Stone Ⅱ', desc: 'Resonance coils strengthen the stone\'s hum. A drop every 3.5 s → 2.5 s.', out: {}, in: { crystal: 3, coil: 1 }, time: 4, gate: { r: ['resonance'] } },
  { id: 'stone4', kind: 'item', cat: 'water', effect: 'stone', level: 4, icon: 'stoneup', name: 'Awaken the Weeping Stone Ⅲ', desc: 'The stone weeps without rest. A drop every 2.5 s → 1.6 s.', out: {}, in: { crystal: 5, coil: 2 }, time: 5, gate: { r: ['condense'] } }, B('cistern', 'water', { r: ['masonry'] }), B('condenser', 'water', { r: ['condense'] }), B('spring', 'water', { r: ['resonance'] }), B('wellspring', 'water', { r: ['condense'] }), B('tank', 'water', { r: ['smelting'] }),
  // 저장
  B('crate', 'store', { r: ['woodwork'] }),
  // 기술
  B('workbench', 'tech', { s: ['wood', 'stone'] }), B('desk', 'tech', { b: ['workbench'], s: ['relic'] }),
  { id: 'ingot',  kind: 'item', cat: 'tech', out: { ingot: 1 },   in: { ore: 2, wood: 1 },            time: 4, station: 'workbench', gate: { r: ['smelting'] } },
  // 크리스털 연구
  { id: 'coilB',  kind: 'item', cat: 'crystal', out: { coil: 1 }, in: { crystal: 2, cord: 2 },        time: 4, station: 'workbench', name: 'Resonance coil (wound with cord)', gate: { r: ['resonance'], nr: ['smelting'] } },
  { id: 'coil',   kind: 'item', cat: 'crystal', out: { coil: 1 }, in: { crystal: 1, ingot: 1 },       time: 4, station: 'workbench', gate: { r: ['resonance', 'smelting'] } },
  B('field', 'crystal', { s: ['crystal'], b: ['workbench'] }), B('skiff', 'transport', { r: ['levitation'] }), B('grower', 'crystal', { r: ['resonance'] }), B('mushbox', 'farm', { b: ['workbench'] }), B('algae', 'farm', { s: ['crystal'], b: ['basin'] }), B('greenhouse', 'farm', { r: ['condense'] }), B('pylon', 'crystal', { r: ['resonance'] }), B('ward', 'crystal', { r: ['wards'] }),
  // 생활·장식
  B('bedroll', 'decor', { s: ['fiber'] }), B('bed', 'decor', { r: ['woodwork'] }), B('table', 'decor', { b: ['workbench'] }), B('lantern', 'decor', { s: ['crystal'], b: ['workbench'] }), B('campfire', 'decor', { i: ['fire'] }), B('torch', 'decor', { i: ['fire'] }),
];
const INDEX = {}; DB.forEach(e => INDEX[e.id] = e);
export const byId = id => INDEX[id];

export function gateOK(G, e) {
  const f = G.flags, g = e.gate || {};
  return (g.s || []).every(k => f.seen[k]) && (g.b || []).every(k => f.built[k]) && (g.r || []).every(k => f.research[k]) && (g.i || []).every(k => f.islands[k]);
}
export const isUnlocked = (G, id) => { const e = INDEX[id]; return !!e && gateOK(G, e); };

// 아직 풀리지 않은 조건을 사람이 읽을 말로
export function gateHints(G, e, pieceName) {
  const f = G.flags, g = e.gate || {}, out = [];
  for (const k of g.s || []) if (!f.seen[k]) out.push(`Material not found yet: ${k === 'relic' ? 'Carved Relic' : 'a material you haven\'t seen yet'}`);
  for (const k of g.b || []) if (!f.built[k]) out.push(`Build first: ${pieceName ? pieceName(k) : k}`);
  for (const k of g.r || []) if (!f.research[k]) out.push(`Research needed: ${RESEARCH.find(r => r.id === k).name}`);
  for (const k of g.i || []) if (!f.islands[k]) out.push('You must find the island of fire first — make a farsight lens, then look at the light in the dark in the \'?\' direction on the map (Void tab) for about 3 seconds');
  return out;
}
// 상태: hidden / unknown(미확인) / locked(잠김) / done(이미 보유) / ready(지금 가능) / station(작업대 필요) / partial(재료 부족)
// 강화할 자기장 발생기: 플레이어 가까이(9m) 있는, 한 단계 아래의 발생기
export function fieldTarget(G, level) {
  return G.build.ofType('field').filter(p => p.complete && (p.data.lvl || 1) === level - 1).sort((a, b) => a.pos.distanceTo(G.player.pos) - b.pos.distanceTo(G.player.pos)).find(p => p.pos.distanceTo(G.player.pos) < 9);
}
export function recipeStatus(G, e, cost) {
  const f = G.flags, g = e.gate || {};
  if ((g.nr || []).some(k => f.research[k])) return 'hidden';
  if (e.effect === 'stone' && (G.water.level || 1) !== e.level - 1) return 'hidden';
  if (e.effect === 'flag' && (e.max ? (G.flags[e.flag] || 0) >= e.max : G.flags[e.flag])) return 'done';
  if (e.effect === 'field' && !G.build.ofType('field').some(p => p.complete && (p.data.lvl || 1) === e.level - 1)) return 'hidden';
  if (!gateOK(G, e)) {
    // 필요한 연구 자체가 아직 시작할 수 없는 단계라면 "미확인 기록"
    const deep = (g.r || []).some(k => !f.research[k] && !RESEARCH.find(r => r.id === k).req.every(q => f.research[q]));
    return deep ? 'unknown' : 'locked';
  }
  if (e.once && G.inv.get(Object.keys(e.out)[0]) > 0) return 'done';
  if (e.effect === 'stone' && !G.water.stonePlaced) return 'station';
  if (!G.inv.has(cost)) return 'partial';
  if (e.effect === 'field' && !fieldTarget(G, e.level)) return 'station';
  if (e.station && !G.build.nearest(G.player.pos, [e.station], p => p.pos.distanceTo(G.player.pos) < 4.5)) return 'station';
  return 'ready';
}
