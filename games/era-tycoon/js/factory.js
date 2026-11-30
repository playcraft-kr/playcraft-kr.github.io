// ERA TYCOON — production lines, pooled physical resources, items, economy, save state
import { THREE, TEX, mat, MT, labelSprite, drawLabel, rb, cyl, sph, tor, grp, cone } from './gfx.js';
import { buildBin, ERAS, NE, RES, BELT_Y, buildConveyor, buildCollector, buildPad } from './machines.js';
import { zoneOrigin, PLAT, SECRETS } from './world.js';
import { eraParts, skyDone } from './build.js';
import { phys } from './player.js';
import { E, paced } from './ctx.js';

export const LANE_Z = [-12, 0, 12], X0 = -19, X1 = 15, SLOT_X = [-15, -9, -3, 3], UPG_X = 9;
export const BASE = ERAS.map(e => e.base);
const FLOAT = ERAS.map(e => ({ future: 1, cyber: 1, digital: 1, space: 2, cosmic: 2 }[e.key] || 0));
const T0 = 0.4; // platform top
// tycoon-style layout: 4 generators per floor in a row along the back wall. Each one stores its own cash
// (shown above it) until you step on the green collect strip right in front of it.
export const GEN_N = 4, GEN_X = [-10.5, -3.5, 3.5, 10.5], GEN_Z = -17.6, COL_Z = -14.7;
export const genPos = i => ({ x: GEN_X[i], z: GEN_Z, pz: COL_Z });
export const genTick = e => 1.0;
// tycoon prices: Stone Generator 1–4 = $0 / $100 / $200 / $1,000; Wood Generator 1–2 = $1,250 / $2,000 …
// prices read off this game gameplay: Stone $0/$30/$200/$1,000 · Wood $1,250/$2,000/$3,500/$5,000 · Iron $10K/$15K/$20K/$35K · Oil $80K …
const GPT = [[0, 40, 250, 1200], [1500, 2600, 4200, 6500], [12000, 18000, 26000, 40000], [90000, 140000, 200000, 300000], [700000, 1.05e6, 1.5e6, 2.3e6], [5.5e6, 8e6, 1.2e7, 1.8e7], [4.5e7, 7e7, 1e8, 1.6e8]];
const GVT = [[2, 5, 10, 20], [30, 50, 75, 100], [150, 250, 350, 500], [900, 1400, 2000, 3000], [6000, 9000, 13000, 20000], [50000, 75000, 110000, 160000], [400000, 600000, 900000, 1400000]];
const ev = (T, e, i) => e < T.length ? T[e][i] : T[T.length - 1][i] * Math.pow(8, e - T.length + 1);
export const genBase = (e, i) => ev(GVT, e, i);
export const genPrice = (e, i) => ev(GPT, e, i);
const UPST = [1500, 9000, 70000, 5e5, 3.8e6, 3e7].map((v, e) => paced(e, v));
GPT.forEach((row, e) => row.forEach((v, i) => { row[i] = paced(e, v); }));
export const genValue = (e, i) => genBase(e, i);

// ---------- money formatting ----------
const SUF = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc', 'Ud', 'Dd', 'Td', 'Qad', 'Qid', 'Sxd', 'Spd', 'Ocd', 'Nod', 'Vg', 'Uvg', 'Dvg'];
export function fmt(n) { if (n >= 1000 && n < 1e9) return Math.floor(n).toLocaleString('en-US'); /* tycoon shows full numbers with commas: $1,250 · $35,000 · $1,250,000 */ if (n < 1000) return (n < 10 && n % 1 ? n.toFixed(1) : Math.floor(n)).toString(); let i = 0; while (n >= 1000 && i < SUF.length - 1) { n /= 1000; i++; } return (n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : Math.floor(n)) + SUF[i]; }
export const money = n => '$' + fmt(n);

// ---------- state ----------
export function newState() {
  return { v: 3, gs: {}, money: 5, era: 0, owned: [], up: ERAS.map(() => ({ spd: 0, val: 0, belt: 0, col: 0 })), relics: [], blueprints: [], abil: {}, tw: [], weapons: [], eq: null, rebirths: 0, stats: { earned: 0, collected: 0, time: 0, purchases: 0 }, last: Date.now(), settings: { music: 0.5, sfx: 0.8, sens: 1, quality: 'high', invert: false, outfit: 0 } };
}

// ---------- economy formulas ----------
const di = (l, s) => l * 4 + s;
export const dropBase = (e, l, s) => ({ value: BASE[e] * Math.pow(1.45, di(l, s)) * [1, 1.15, 1.3][l], interval: [1.7, 2.3, 2.9][l] + s * 0.12 });
export const UPG = {}; // this game has no upgrades
export function globalMul() { const S = E.S; return (S.x2 ? 2 : 1) * (1 + 0.05 * S.relics.length) * (1 + 0.75 * S.rebirths) * (1 + 0.03 * skyDone(S.tw || [])); }
export function eraMul(e) { const S = E.S; const deco = 1 + 0.06 * eraParts(S.tw || [], e); return deco * globalMul(); }
export const beltSpeed = e => 3.2 * (1 + 0.25 * E.S.up[e].belt);
export function spawnValue(e, l, s) { const u = E.S.up[e]; return dropBase(e, l, s).value * (1 + 0.25 * u.val) * (1 + 0.06 * u.belt); }
export const interval = (e, l, s) => dropBase(e, l, s).interval * Math.pow(0.9, E.S.up[e].spd);
export const upgMul = 1.6;

// ---------- items ----------
export const items = [], byId = {};
function add(it) { items.push(it); byId[it.id] = it; return it; }
function genItems() {
  for (let e = 0; e < NE; e++) {
    const B = BASE[e], N = ERAS[e];
    for (let i = 0; i < GEN_N; i++) { const P = genPos(i); add({ id: `gen-${e}-${i}`, e, type: 'gen', i, name: `${N.gname || N.name.split(' ')[0]} Generator ${i + 1}`, desc: `Makes ${'$'}${fmt(genBase(e, i))} every second. Step on the green strip in front of it to collect.`, price: genPrice(e, i), req: i ? [`gen-${e}-${i - 1}`] : [], pad: [P.x, P.pz] }); }
    if (e < NE - 1) add({ id: `portal-${e}`, e, type: 'portal', name: 'Next Floor', desc: `Build the next floor and reach ${ERAS[e + 1].name}. Needs all 4 generators and the stairs on this floor.`, price: e < UPST.length ? UPST[e] : UPST[UPST.length - 1] * Math.pow(8, e - UPST.length + 1), req: [`gen-${e}-3`], extra: () => !!(E.S.tw && (E.S.tw[e] || []).length >= 4), pad: [0, 10] });
  }
  add({ id: 'rebirth', e: NE - 1, type: 'rebirth', name: 'Rebirth', desc: 'Start over from floor 1 with a permanent ×1.75 income boost. Asks before it resets.', price: BASE[NE - 1] * 3e4, req: [`gen-${NE - 1}-3`], pad: [0, 10], repeat: true });
  for (const sc of SECRETS) add({ id: `secret-${sc.id}`, e: sc.e, type: 'secret', sid: sc.id, name: sc.name, desc: sc.desc, price: BASE[sc.e] * (sc.e === 0 ? 400 : 2000), req: [], extra: () => E.S.blueprints.includes(sc.id), pad: [sc.p[0] + 3.5, sc.p[2]], padY: sc.p[1], value: BASE[sc.e] * (sc.e === 0 ? 30 : 220), iv: 1.2, res: sc.e === 0 ? 'crystal' : 'chip' });
  add({ id: 'double-cash', e: 0, type: 'mult', name: '2x Cash', desc: 'Doubles ALL income, forever (kept after rebirth).', price: 50000, req: ['gen-0-3'], pad: [20.5, -14.7] });
  add({ id: 'laser-door', e: 0, type: 'laser', name: 'Laser Doors', desc: 'Your doors KO anyone who is not you. Stops raiders.', price: 600, req: [], pad: [6.0, 15.4] });
  add({ id: 'idol', e: 0, type: 'secret', sid: 'idol', name: 'Golden Idol', desc: 'Rebirth reward: drops pure-gold rocks forever.', price: 500, req: [], extra: () => E.S.rebirths >= 1, pad: [-22, 19.5], padY: T0, value: 25, iv: 1.0, res: 'golden', scaleWithEra: true });
}
genItems();
export const countGens = e => E.S.owned.filter(id => id.startsWith(`gen-${e}-`)).length;
export const countDrops = countGens;
export function available(it) { const S = E.S; if (!S.claimed) return false; if (it.e > S.era) return false; if ((it.type === 'auto' && S.auto) || (it.type === 'mult' && S.x2)) return false; if (it.type === 'portal' && it.e !== S.era) return false; if (!it.repeat && S.owned.includes(it.id)) return false; if (!it.req.every(r => S.owned.includes(r))) return false; if (it.extra && !it.extra()) return false; return true; }
export const price = it => it.id === 'idol' ? BASE[E.S ? E.S.era : 0] * 500 : it.price;

// ---------- runtime structures ----------
export const zones = [];     // {e, lanes[], items models}
export const models = {};    // id -> {group, ...}
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
export function initFactory(scene) {
  for (let e = 0; e < NE; e++) { const o = zoneOrigin(e); zones.push({ e, o, lanes: [0, 1, 2].map(l => ({ e, l, z: o.z + LANE_Z[l], x0: o.x + X0, x1: o.x + X1, y: o.y + T0 + BELT_Y, active: false, drops: [], upg: null, col: null, conv: null })) }); }
  initPools(scene); initPads(scene); initFx(scene);
}

// ---------- resource pools (instanced, recycled) ----------
const pools = {}; const active = []; const CAP = 220;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _zero = new THREE.Matrix4().makeScale(0, 0, 0);
function initPools(scene) {
  for (const [k, r] of Object.entries(RES)) { const im = new THREE.InstancedMesh(r.geo, r.mat, CAP); im.castShadow = true; im.receiveShadow = false; im.frustumCulled = false; for (let i = 0; i < CAP; i++) im.setMatrixAt(i, _zero); im.count = 0; scene.add(im); pools[k] = { im, free: [...Array(CAP).keys()].reverse(), r: r.r, dirty: true }; }
}
function spawn(kind, x, y, z, val, lane, opt = {}) {
  const P = pools[kind]; P.free.sort((a, b) => b - a); let i = P.free.pop();
  if (i === undefined) { const old = active.find(a => a.k === kind); if (!old) return; collect(old, true); i = P.free.pop(); }
  active.push({ k: kind, i, x, y, z, vx: opt.vx || 0, vy: opt.vy ?? -1, vz: opt.vz || 0, rx: Math.random() * 6, ry: Math.random() * 6, rz: Math.random() * 6, wx: (Math.random() - 0.5) * 8, wz: (Math.random() - 0.5) * 8, val, lane, land: false, bounced: false, up: false, pit: opt.pit, t: 0 });
}
// all income goes into the bank until you buy Auto Collect (then straight to your wallet)
export function earn(v, G) { const S = E.S; S.stats.earned += v; if (!G) S.money += v; else { const gs = S.gs || (S.gs = {}); gs[G.it.id] = (gs[G.it.id] || 0) + v; S.bank = (S.bank || 0) + v; } }
export const stored = G => (E.S.gs && E.S.gs[G.it.id]) || 0;
export function collectGen(G) { const S = E.S, v = stored(G); if (v <= 0) return 0; S.money += v; S.gs[G.it.id] = 0; S.bank = Math.max(0, (S.bank || 0) - v); return v; }
export function takeStored(frac) { const S = E.S; let b = 0; for (const k in S.gs || {}) { S.gs[k] *= 1 - frac; b += S.gs[k]; } S.bank = b; }
export function genUnder(pos) { for (const Z of zones) for (const G of Z.gens || []) if (Math.abs(pos.y - G.y0) < 1.3 && Math.abs(pos.x - G.x) < 2.1 && Math.abs(pos.z - G.cz) < 1.0) return G; return null; }
export const gens = () => zones.flatMap(Z => Z.gens || []);
function collect(a, silent) {
  const P = pools[a.k]; P.im.setMatrixAt(a.i, _zero); P.free.push(a.i); P.dirty = true; active.splice(active.indexOf(a), 1);
  if (silent) return;
  const L = a.lane, e = L ? L.e : a.pit.e; const v = a.val * eraMul(e);
  earn(v, a.pit && a.pit.gen ? a.pit : null); E.S.stats.collected++;
  const src = L ? L : a.pit; if (!src.gen) src.acc = (src.acc || 0) + v;
  if (L && L.colFx) L.colFx.hit = 1;
  pop(a.x, a.y, a.z, e, a.pit && a.pit.gen ? 1 : 3);
}

// ---------- pads ----------
const pads = [];
function initPads(scene) {
  for (const it of items) {
    const o = zoneOrigin(it.e), col = it.type === 'portal' || it.type === 'rebirth' ? 0xffc040 : it.type === 'abil' ? 0x40c8ff : it.type === 'deco' ? 0xff7ad0 : it.type === 'upg' ? 0xb07aff : it.type === 'secret' ? 0xffd34a : 0x3aff8a;
    const g = it.type === 'gen' ? buildPad(col, 3.8, 1.8) : buildPad(col); g.position.set(o.x + it.pad[0], o.y + (it.padY ?? T0), o.z + it.pad[1]); g.visible = false; scene.add(g);
    const lab = labelSprite([it.name, money(price(it))], { plain: true, w: 4.2 }); lab.position.set(0, 3.0, 0); g.add(lab); g.userData.beam.visible = false;
    pads.push({ it, g, lab, col, shown: false, afford: null, hw: g.userData.hw + 0.1, hd: g.userData.hd + 0.1 });
    if (it.type === 'gen') { lab.position.y = 2.4; }
  }
}
export function refreshPads() {
  for (const p of pads) {
    const show = available(p.it) && E.zoneOpen(p.it.e); p.g.visible = show && (!E.detailVis || E.detailVis[p.it.e]); p.shown = show;
    if (show) { const pr = price(p.it), can = E.S.money >= pr; if (can !== p.afford || p.pr !== pr) { p.afford = can; p.pr = pr; p.g.userData.setCol(can ? 0x3aff5a : 0xff3a3a); drawLabel(p.lab, [p.it.name, pr === 0 ? 'FREE' : money(pr)], { plain: true }); } }
  }
}
let lastUnder = null;
export function padUnder(pos) { for (const p of pads) { if (!p.shown) continue; const g = p.g.position; if (Math.abs(pos.y - g.y) < 1.2 && Math.abs(pos.x - g.x) < p.hw && Math.abs(pos.z - g.z) < p.hd) return (lastUnder = p); } return (lastUnder = null); }
export function animatePads(t) { for (const p of pads) if (p.shown) { p.g.userData.top.position.y = p === lastUnder ? 0.2 : 0.3; const k = 0.5 + Math.sin(t * 3 + p.g.position.x) * 0.5; p.g.userData.ring.material.opacity = 0.3 + k * 0.5 * (p.afford ? 1 : 0.3); p.g.userData.top.material.emissiveIntensity = p.afford ? 1.2 + k : 0.25; p.lab.position.y = (p.it.type === 'gen' ? 2.4 : 3.0) + Math.sin(t * 2 + p.g.position.x) * 0.12;  } }
export const allPads = pads;

// ---------- building machines ----------
const STRIP_M = new THREE.MeshStandardMaterial({ color: 0xb8bec8, roughness: 0.92 });
const COL_M = new THREE.MeshStandardMaterial({ color: 0x2ee81a, emissive: 0x22c010, emissiveIntensity: 1.0, roughness: 0.5 });
function updGenLabel(G) { const k = money(stored(G)); if (k === G.labK) return; G.labK = k; drawLabel(G.lab, [k], { plain: true }); }
export function refreshGenLabels() { for (const Z of zones) for (const G of Z.gens || []) updGenLabel(G); }
const rising = [];
function rise(g, delay = 0) { g.scale.y = 0.001; rising.push({ g, t: -delay, sy: g.scale.x }); }
export function buildItem(it, anim) {
  const o = zoneOrigin(it.e), Z = zones[it.e];
  if (it.type === 'conv') {
    const L = Z.lanes[it.l]; L.active = true;
    const c = buildConveyor(it.e, X1 - X0); c.group.position.set(o.x + X0, o.y + T0, L.z); E.scene.add(c.group); L.conv = c;
    const col = buildCollector(it.e); col.group.position.set(o.x + X1, o.y + T0, L.z); E.scene.add(col.group); L.col = col; L.colFx = { hit: 0 };
    L.boxes = [phys.boxAt(o.x + (X0 + X1) / 2, o.y + T0, L.z, X1 - X0, BELT_Y, 2.4, { belt: { vx: () => beltSpeed(it.e) } }), phys.boxAt(o.x + X1 + 1.8, o.y + T0, L.z, 3.4, 3.8, 4.2)];
    models[it.id] = { groups: [c.group, col.group] }; if (anim) { rise(c.group); rise(col.group, 0.15); }
  } else if (it.type === 'drop') {
    const L = Z.lanes[it.l], d = buildDropper(it.e, it.l, it.s); const x = o.x + SLOT_X[it.s];
    d.group.position.set(x, o.y + T0, L.z); E.scene.add(d.group);
    const sc = d.group.scale.x; const out = v3(x + d.out.x * sc, o.y + T0 + d.out.y, L.z + d.out.z * sc);
    const D = { it, L, s: it.s, t: Math.random() * 0.5, since: 9, out, anim: d.anim, group: d.group, steam: d.steam ? v3(x + d.steam.x * sc, o.y + T0 + d.steam.y, L.z + d.steam.z * sc) : null };
    L.drops.push(D); D.box = phys.boxAt(x, o.y + T0 + BELT_Y + 0.1, L.z, 3.0, 3.4, 3.2);
    models[it.id] = { groups: [d.group] }; if (anim) rise(d.group);
  } else if (it.type === 'upg') {
    const L = Z.lanes[it.l], u = buildUpgrader(it.e); u.group.position.set(o.x + UPG_X, o.y + T0, L.z); E.scene.add(u.group); L.upg = { anim: u.anim, group: u.group, fx: 0 };
    models[it.id] = { groups: [u.group] }; if (anim) rise(u.group);
  } else if (it.type === 'gen') {
    const P = genPos(it.i), m = buildBin(it.e, it.i), x = o.x + P.x, z = o.z + P.z, y = o.y + T0;
    m.group.position.set(x, y, z); E.scene.add(m.group);
    if (it.i === 0) { const st = new THREE.Mesh(new THREE.BoxGeometry(29, 0.06, 6.4), STRIP_M); st.position.set(-P.x, 0.03, 1.2); st.receiveShadow = true; m.group.add(st); }
    const cs = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.16, 1.5), COL_M); cs.position.set(0, 0.08, COL_Z - GEN_Z); m.group.add(cs);
    const lab = labelSprite(['$0'], { plain: true, w: 4.2 }); lab.position.set(0, 3.5, 0); m.group.add(lab);
    const G = { it, e: it.e, gen: true, x, y: y + m.top, y0: y, z, cz: o.z + COL_Z, t: Math.random(), lab, labK: '', group: m.group, pos: m.group.position, anim: m.anim, cs, res: ERAS[it.e].res[Math.min(2, it.i)] };
    (Z.gens = Z.gens || []).push(G); updGenLabel(G);
    const bx = phys.boxAt(x, y, z, 4.7, 1.3, 3.5); models[it.id] = { groups: [m.group], boxes: [bx] }; if (anim) rise(m.group);
  } else if (it.type === 'trap') {
    const g = grp(E.scene, o.x + 23.5, o.y + T0, o.z + 19.5); rb(g, 5, 0.1, 5, mat(0xc02a2a, { r: 0.6 }), 0, 0.05, 0, 0.02);
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) cone(g, 0.18, 0.9, MT.wood, a * 0.95, 0.5, b * 0.95, 5);
    E.trap = { x: o.x + 23.5, y: o.y + T0, z: o.z + 19.5 }; models[it.id] = { groups: [g] }; if (anim) rise(g);
  } else if (it.type === 'auto') { E.S.auto = true; models[it.id] = { groups: [] };
  } else if (it.type === 'mult') { E.S.x2 = true; models[it.id] = { groups: [] };
  } else if (it.type === 'laser') { E.S.lasers = true; models[it.id] = { groups: [] }; E.onLasers && E.onLasers();
  } else if (it.type === 'secret') {
    const S = SECRETS.find(s => s.id === it.sid) || { p: [it.pad[0] + 2.5, it.padY, it.pad[1]] };
    const px = o.x + (it.sid === 'idol' ? -26 : S.p[0]), py = o.y + (it.sid === 'idol' ? T0 : S.p[1]), pz = o.z + (it.sid === 'idol' ? 19.5 : S.p[2]);
    const g = grp(E.scene, px, py, pz);
    // pit collector + floating emitter above it
    cyl(g, 1.3, 1.1, 0.5, it.sid === 'idol' ? MT.gold : it.e === 0 ? MT.stoneDark : MT.graphite, 0, 0.25, 0, 20); const glowM = mat(it.sid === 'vault' ? 0x40e0ff : 0xffc040, { e: it.sid === 'vault' ? 0x40e0ff : 0xffa020, ei: 1.5, anim: true }); cyl(g, 1.05, 1.05, 0.06, glowM, 0, 0.5, 0, 20);
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; cyl(g, 0.1, 0.12, 3.6, it.sid === 'idol' ? MT.gold : it.e === 0 ? MT.log : MT.chrome, Math.cos(a) * 1.2, 1.8, Math.sin(a) * 1.2, 8); }
    const head = grp(g, 0, 3.8, 0); if (it.sid === 'idol') { rb(head, 0.9, 1.2, 0.7, MT.gold, 0, 0, 0, 0.2); sph(head, 0.12, MT.neonGold, -0.2, 0.2, 0.36, 8); sph(head, 0.12, MT.neonGold, 0.2, 0.2, 0.36, 8); } else if (it.sid === 'geode') { const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), MT.crystal); head.add(c); } else { rb(head, 1.0, 0.6, 1.0, MT.graphite, 0, 0, 0, 0.15); rb(head, 1.02, 0.08, 1.02, MT.neonCyan, 0, 0, 0, 0.03); }
    const pit = { e: it.e, x: px, y: py + 0.5, z: pz, it, head, glowM, t: 0 }; Z.pits = Z.pits || []; Z.pits.push(pit);
    models[it.id] = { groups: [g] }; if (anim) rise(g);
  }
  const m = models[it.id]; if (m && E.detailVis && !E.detailVis[it.e]) for (const g of m.groups) g.visible = false;
}
export function clearModels() {
  for (const [id, m] of Object.entries(models)) { for (const g of m.groups) { E.scene.remove(g); g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } if (m.boxes) m.boxes.forEach(b => phys.remove(b)); delete models[id]; }
  for (const Z of zones) { for (const L of Z.lanes) { L.active = false; L.conv = L.col = L.upg = null; L.drops.forEach(d => phys.remove(d.box)); L.drops = []; (L.boxes || []).forEach(b => phys.remove(b)); L.boxes = []; } Z.pits = []; Z.gens = []; }
  while (active.length) collect(active[0], true);
}

// ---------- purchasing ----------
export function tryBuy(it) {
  const S = E.S, pr = price(it);
  if (!available(it)) return { ok: false, why: 'Not available yet' };
  if (S.money < pr) return { ok: false, why: `Need ${money(pr - S.money)} more` };
  S.money -= pr; S.stats.purchases++;
  if (it.type === 'portal') { E.advanceEra(it.e + 1); return { ok: true }; }
  if (it.type === 'rebirth') { E.rebirth(); return { ok: true }; }
  if (!it.repeat) S.owned.push(it.id);
  buildItem(it, true); E.onPurchase(it); refreshPads();
  return { ok: true };
}
export function buyUpgrade(e, key) {
  const S = E.S, U = UPG[key], lvl = S.up[e][key]; if (lvl >= U.max) return false; const c = U.cost(e, lvl); if (S.money < c) return false;
  S.money -= c; S.up[e][key]++; refreshGenLabels(); return true;
}

// ---------- income rate (theoretical, used for HUD and far-away zones) ----------
export function laneRate(L) { let r = 0; for (const d of L.drops) r += spawnValue(L.e, L.l, d.s) / interval(L.e, L.l, d.s); return r * (L.upg ? upgMul : 1) * eraMul(L.e); }
export function pitRate(p) { return p.it.value * (p.it.scaleWithEra ? BASE[E.S.era] : 1) / p.it.iv * eraMul(p.e); }
export function totalRate() { let r = 0; for (const Z of zones) { for (const L of Z.lanes) r += laneRate(L); for (const p of Z.pits || []) r += pitRate(p); for (const G of Z.gens || []) r += genValue(Z.e, G.it.i) / genTick(Z.e) * eraMul(Z.e); } return r; }
export function eraRate(e) { const Z = zones[e]; let r = 0; for (const G of Z.gens || []) r += genValue(e, G.it.i) / genTick(e) * eraMul(e); for (const p of Z.pits || []) r += pitRate(p); return r; }

// ---------- effects: one Points cloud for every pop, spark and puff (single draw call each) ----------
const NP = 700; let fxAdd, fxNorm;
function makeCloud(scene, blending) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(NP * 3), col = new Float32Array(NP * 3), sz = new Float32Array(NP), al = new Float32Array(NP);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('size', new THREE.BufferAttribute(sz, 1)); g.setAttribute('alpha', new THREE.BufferAttribute(al, 1));
  const m = new THREE.ShaderMaterial({ uniforms: { uMap: { value: TEX.glow }, uScale: { value: innerHeight * 0.5 } }, transparent: true, depthWrite: false, blending,
    vertexShader: 'attribute float size; attribute float alpha; attribute vec3 color; varying vec3 vC; varying float vA; uniform float uScale; void main(){ vC = color; vA = alpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * uScale / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D uMap; varying vec3 vC; varying float vA; void main(){ vec4 t = texture2D(uMap, gl_PointCoord); gl_FragColor = vec4(vC, t.a * vA); if (gl_FragColor.a < 0.01) discard; }' });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; scene.add(pts);
  const P = []; for (let i = 0; i < NP; i++) P.push({ t: 9, life: 1, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, r: 1, g: 1, b: 1, s: 1, grow: 0, grav: 0 });
  return { pts, g, P, free: 0 };
}
function initFx(scene) { fxAdd = makeCloud(scene, THREE.AdditiveBlending); fxNorm = makeCloud(scene, THREE.NormalBlending); addEventListener('resize', () => { fxAdd.pts.material.uniforms.uScale.value = fxNorm.pts.material.uniforms.uScale.value = innerHeight * 0.5; }); }
const _c = new THREE.Color();
function emit(C, x, y, z, vx, vy, vz, color, size, life, grav, grow) { const P = C.P; let p = null; for (let k = 0; k < NP; k++) { const q = P[(C.free + k) % NP]; if (q.t >= q.life) { p = q; C.free = (C.free + k + 1) % NP; break; } } if (!p) return; _c.set(color); Object.assign(p, { t: 0, life, x, y, z, vx, vy, vz, r: _c.r, g: _c.g, b: _c.b, s: size, grav, grow }); }
const ERA_POP = [0xffa040, 0xffd34a, 0xff7a2a, 0x40e0ff, 0xd08aff];
export function pop(x, y, z, e, n = 3) { for (let k = 0; k < n; k++) emit(fxAdd, x, y, z, (Math.random() - 0.5) * 3, 2 + Math.random() * 2, (Math.random() - 0.5) * 3, ERA_POP[e], 0.55, 0.5, 9, -0.5); }
export function puff(x, y, z, color = 0xdddddd, size = 1) { emit(fxNorm, x, y, z, (Math.random() - 0.5) * 0.4 + 0.3, 1.1, (Math.random() - 0.5) * 0.4, color, 0.8 * size, 2.2, 0, 2.2 * size); }
export function burst(x, y, z, color, n = 12) { for (let k = 0; k < n; k++) emit(fxAdd, x + (Math.random() - 0.5) * 2, y + Math.random(), z + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 6, 3 + Math.random() * 4, (Math.random() - 0.5) * 6, color, 0.8, 0.9, 9, -0.4); }
function updateCloud(C, dt, add) {
  const pos = C.g.attributes.position.array, col = C.g.attributes.color.array, sz = C.g.attributes.size.array, al = C.g.attributes.alpha.array; let any = false;
  for (let i = 0; i < NP; i++) { const p = C.P[i]; if (p.t >= p.life) { if (al[i] !== 0) { al[i] = 0; any = true; } continue; } any = true; p.t += dt; const k = Math.min(1, p.t / p.life); p.vy -= p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; col[i * 3] = p.r; col[i * 3 + 1] = p.g; col[i * 3 + 2] = p.b; sz[i] = Math.max(0.05, p.s + p.grow * k); al[i] = add ? 1 - k : (1 - k) * 0.5; }
  if (any) { for (const a of ['position', 'color', 'size', 'alpha']) C.g.attributes[a].needsUpdate = true; }
}
function updateFx(dt) { updateCloud(fxAdd, dt, true); updateCloud(fxNorm, dt, false); }

// ---------- simulation step ----------
let sndT = 0, labT = 0;
export function step(dt, t, player) {
  const S = E.S;
  // rising build animation
  for (let i = rising.length - 1; i >= 0; i--) { const r = rising[i]; r.t += dt * 2.2; const k = Math.max(0, Math.min(1, r.t)); const e2 = k < 1 ? 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2 : 1; r.g.scale.y = Math.max(0.001, e2 * r.sy); if (k >= 1) { r.g.scale.y = r.sy; rising.splice(i, 1); } }
  sndT -= dt;
  for (const Z of zones) {
    if (!E.zoneOpen(Z.e)) continue;
    const near = player.distanceTo(Z.o) < 110 && E.zoneVisible(Z.e);
    const bs = beltSpeed(Z.e);
    for (const L of Z.lanes) {
      if (!L.active) continue;
      L.conv.update(dt, bs, t); L.col.update && L.col.update(t);
      if (L.colFx.hit > 0) { L.colFx.hit = Math.max(0, L.colFx.hit - dt * 4); if (L.col.flash) L.col.flash.m.emissiveIntensity = L.col.flash.base * (1 + L.colFx.hit * 1.5); }
      if (L.upg) { L.upg.anim(t); }
      for (const d of L.drops) {
        const iv = interval(Z.e, L.l, d.s); d.t += dt; d.since += dt;
        if (d.t >= iv) {
          d.t -= iv; d.since = 0;
          if (near) { spawn(ERAS[Z.e].res[L.l], d.out.x + (Math.random() - 0.5) * 0.2, d.out.y, d.out.z + (Math.random() - 0.5) * 0.2, spawnValue(Z.e, L.l, d.s), L, { vx: L.l === 1 && Z.e === 0 ? 1.2 : 0 }); if (sndT <= 0 && player.distanceToSquared(d.out) < 400) { E.audio.drop(Z.e); sndT = 0.08; } if (d.steam) E.fx.puff(d.steam.x, d.steam.y, d.steam.z, 0xeeeeee, 0.8); }
          else { const v = spawnValue(Z.e, L.l, d.s) * (L.upg ? upgMul : 1) * eraMul(Z.e); earn(v); }
        }
        if (near) d.anim && d.anim(t, d.since, iv);
      }
    }
    const tk = genTick(Z.e);
    for (const G of Z.gens || []) {
      if (near) { G.anim(t); G.cs.material.emissiveIntensity = 0.9 + Math.sin(t * 4) * 0.25; } G.t += dt;
      if (G.t >= tk) {
        G.t -= tk; const v = genValue(Z.e, G.it.i);
        if (near) { const n = 2; for (let k = 0; k < n; k++) spawn(G.res, G.x + (Math.random() - 0.5) * 2.0, G.y + 0.3, G.z + (Math.random() - 0.5) * 1.2, v / n, null, { pit: G, vy: 6 + Math.random() * 3, vx: (Math.random() - 0.5) * 1.4, vz: (Math.random() - 0.5) * 1.0 }); if (sndT <= 0 && player.distanceToSquared(G.pos) < 120) { E.audio.drop(Z.e); sndT = 0.12; } }
        else earn(v * eraMul(Z.e), G);
      }
    }
    if (near) { labT -= dt; if (labT <= 0) { labT = 0.2; for (const G of Z.gens || []) updGenLabel(G); } }
    for (const p of Z.pits || []) {
      p.t += dt; p.head.rotation.y = t; p.head.position.y = 3.8 + Math.sin(t * 2) * 0.15;
      if (p.t >= p.it.iv) { p.t -= p.it.iv; const v = p.it.value * (p.it.scaleWithEra ? BASE[S.era] : 1); if (near) spawn(p.it.res, p.x + (Math.random() - 0.5) * 0.3, p.y + 2.8, p.z + (Math.random() - 0.5) * 0.3, v, null, { pit: p }); else { const vv = v * eraMul(p.e); earn(vv); } }
    }
  }
  // resources
  const g = 24;
  for (let n = active.length - 1; n >= 0; n--) {
    const a = active[n]; a.t += dt; const P = pools[a.k];
    if (a.pit) { a.vy -= g * dt; a.y += a.vy * dt; a.x += a.vx * dt; a.z += a.vz * dt; a.rx += a.wx * dt; a.rz += a.wz * dt; if (a.vy < 0 && a.y <= a.pit.y + P.r) { collect(a); continue; } if (a.t > 6) { collect(a, true); continue; } }
    else {
      const L = a.lane, Ze = L.e, fl = FLOAT[Ze], rest = L.y + P.r + (fl === 1 ? 0.22 : fl === 2 ? 0.55 : 0);
      if (!a.land) {
        a.vy -= g * dt * (fl === 2 ? 0.5 : 1); a.y += a.vy * dt; a.x += a.vx * dt; a.rx += a.wx * dt; a.rz += a.wz * dt;
        if (a.y <= rest) { if (!a.bounced && a.vy < -3.5 && !fl) { a.vy = -a.vy * 0.28; a.bounced = true; a.y = rest; if (sndT <= 0 && player.distanceToSquared(_p.set(a.x, a.y, a.z)) < 300) { E.audio.land(Ze); sndT = 0.05; } } else { a.y = rest; a.vy = 0; a.land = true; a.wx *= 0.1; a.wz *= 0.1; } }
      } else {
        a.x += beltSpeed(Ze) * dt; a.z += (L.z - a.z) * Math.min(1, dt * 3);
        if (fl) { a.y = rest + Math.sin(a.t * 3 + a.i) * 0.06; a.ry += dt * (fl === 2 ? 2 : 1); } else { a.rx += a.wx * dt; a.rz += a.wz * dt; a.wx *= 0.9; a.wz *= 0.9; }
      }
      if (L.upg && !a.up && a.x >= o_upg(L)) { a.up = true; a.val *= upgMul; L.upg.fx = 1; pop(a.x, a.y + 0.6, a.z, Ze, 2); }
      if (a.x >= L.x1 + 1.0) { if (fl === 2) { a.y += (L.y + 0.8 - a.y) * dt * 4; } collect(a); if (sndT <= 0 && player.distanceToSquared(_p.set(L.x1, L.y, L.z)) < 500) { E.audio.collect(Ze); sndT = 0.05; } continue; }
      if (a.t > 40) { collect(a, true); continue; }
    }
    _e.set(a.rx, a.ry, a.rz); _q.setFromEuler(_e); _p.set(a.x, a.y, a.z); _m.compose(_p, _q, _s); P.im.setMatrixAt(a.i, _m); P.dirty = true;
  }
  for (const P of Object.values(pools)) P.maxI = -1;
  for (const a of active) { const P = pools[a.k]; if (a.i > P.maxI) P.maxI = a.i; }
  for (const P of Object.values(pools)) { P.im.count = P.maxI + 1; P.im.visible = P.im.count > 0; if (P.dirty) { P.im.instanceMatrix.needsUpdate = true; P.dirty = false; } }
  updateFx(dt);
}
const o_upg = L => L.x0 - X0 + UPG_X;
export function activeCount() { return active.length; }
export function setZoneDetail(e, vis) {
  for (const [id, m] of Object.entries(models)) { const it = byId[id]; if (it && it.e === e && !m.deco) for (const g of m.groups) g.visible = vis; }
  for (const p of pads) if (p.it.e === e && p.shown) p.g.visible = vis;
}
// floating money text sources: lanes & pits accumulate collected value
export function drainCollected(cb) { for (const Z of zones) { for (const L of Z.lanes) if (L.acc) { cb(L.x1 + 1.6, L.y + 3.2, L.z, L.acc, Z.e); L.acc = 0; } for (const p of Z.pits || []) if (p.acc) { cb(p.x, p.y + 2, p.z, p.acc, Z.e); p.acc = 0; } } }
