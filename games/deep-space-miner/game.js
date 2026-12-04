import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// ================================================================ UTIL
const $ = s => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, l, dt) => mix(a, b, 1 - Math.exp(-l * dt));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fmt = n => Math.round(n).toLocaleString('en-US');
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const fadeF = t => t * t * t * (t * (t * 6 - 15) + 10);
const pl = (t, a, b) => a + t * (b - a);
function grad3(h, x, y, z) { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : (h === 12 || h === 14 ? x : z); return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); }
class Perlin {
  constructor(seed) {
    const r = mulberry32(seed), p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
    this.p = new Uint8Array(512); for (let i = 0; i < 512; i++) this.p[i] = p[i & 255];
  }
  n3(x, y, z) {
    const p = this.p; let X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    x -= X; y -= Y; z -= Z; X &= 255; Y &= 255; Z &= 255;
    const u = fadeF(x), v = fadeF(y), w = fadeF(z);
    const A = p[X] + Y, AA = p[A] + Z, AB = p[A + 1] + Z, B = p[X + 1] + Y, BA = p[B] + Z, BB = p[B + 1] + Z;
    return pl(w, pl(v, pl(u, grad3(p[AA], x, y, z), grad3(p[BA], x - 1, y, z)), pl(u, grad3(p[AB], x, y - 1, z), grad3(p[BB], x - 1, y - 1, z))),
      pl(v, pl(u, grad3(p[AA + 1], x, y, z - 1), grad3(p[BA + 1], x - 1, y, z - 1)), pl(u, grad3(p[AB + 1], x, y - 1, z - 1), grad3(p[BB + 1], x - 1, y - 1, z - 1))));
  }
  fbm(x, y, z, o = 5) { let a = 1, f = 1, s = 0, n = 0; for (let i = 0; i < o; i++) { s += a * this.n3(x * f, y * f, z * f); n += a; a *= 0.5; f *= 2.03; } return s / n; }
  ridged(x, y, z, o = 4) { let a = 1, f = 1, s = 0, n = 0; for (let i = 0; i < o; i++) { let v = 1 - Math.abs(this.n3(x * f, y * f, z * f)); v *= v; s += a * v; n += a; a *= 0.5; f *= 2.1; } return s / n; }
  pn2(x, y, P) { // periodic 2D
    const p = this.p; const X = Math.floor(x), Y = Math.floor(y), xf = x - X, yf = y - Y;
    const X0 = ((X % P) + P) % P, Y0 = ((Y % P) + P) % P, X1 = (X0 + 1) % P, Y1 = (Y0 + 1) % P;
    const g = (h, a, b) => { h &= 7; const u = h < 4 ? a : b, v = h < 4 ? b : a; return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
    const u = fadeF(xf), v = fadeF(yf);
    return pl(v, pl(u, g(p[p[X0] + Y0], xf, yf), g(p[p[X1] + Y0], xf - 1, yf)), pl(u, g(p[p[X0] + Y1], xf, yf - 1), g(p[p[X1] + Y1], xf - 1, yf - 1))) * 0.7;
  }
}

// ================================================================ DATA
const RES = {
  iron:     { name: 'Iron Ore', brk: 0, en: 'IRON', hex: '#9a6a52', value: 14, hard: 1.0, tier: 1, mass: 2.0, metal: .7, rough: .5, glow: 0 },
  copper:   { name: 'Copper', brk: 0, en: 'COPPER', hex: '#d97a3e', value: 26, hard: 1.3, tier: 1, mass: 1.8, metal: 1, rough: .3, glow: 0 },
  titanium: { name: 'Titanium', brk: 1, en: 'TITANIUM', hex: '#c9d3de', value: 58, hard: 2.2, tier: 2, mass: 1.4, metal: 1, rough: .2, glow: 0 },
  gold:     { name: 'Gold', brk: 1, en: 'GOLD', hex: '#ffc23f', value: 120, hard: 1.7, tier: 2, mass: 2.4, metal: 1, rough: .15, glow: 0 },
  crystal:  { name: 'Aether Crystal', brk: 2, en: 'AETHER CRYSTAL', hex: '#5fe4ff', value: 240, hard: 3.0, tier: 3, mass: .8, metal: .1, rough: .06, glow: 2.4 },
  xeno:     { name: 'Xenolith', brk: 4, en: 'XENOLITH', hex: '#c255ff', value: 560, hard: 4.2, tier: 4, mass: 1.0, metal: .2, rough: .1, glow: 3.2 },
};
const RK = Object.keys(RES);

// hand tools — four numbers each, like a spec card: damage per hit, blast radius, hits per second, reach. brk = hardest rock class it breaks
const TOOLS = [
  { id: 'pick', name: 'Pickaxe', en: 'PICKAXE', model: 'pick', brk: 0, dmg: 0.55, r: 1.2, rate: 3, reach: 4.5, cost: 0, desc: 'Standard gear. Breaks rock with every swing.' },
  { id: 'sledge', name: 'Sledgehammer', en: 'SLEDGEHAMMER', model: 'pick', heavy: true, brk: 1, dmg: 0.9, r: 1.5, rate: 2, reach: 4.5, cost: 500, desc: 'Slower than the pickaxe, but breaks harder rock.' },
  { id: 'drill', name: 'Drill', en: 'DRILL', model: 'drill', brk: 1, dmg: 1.3, r: 1.8, rate: 4, reach: 5, cost: 2000, desc: 'Hold the button to keep digging.' },
  { id: 'laser', name: 'Laser', en: 'LASER', model: 'laser', brk: 2, dmg: 2.0, r: 2.1, rate: 4.5, reach: 14, cost: 12000, desc: 'Cuts rock from far away.' },
  { id: 'plasma', name: 'Plasma Cutter', en: 'PLASMA CUTTER', model: 'laser', brk: 4, dmg: 3.0, r: 2.5, rate: 3, reach: 18, cost: 40000, col: '#ff3cc8', desc: 'A thick beam that scoops out whole caves.' },
  { id: 'swarm', name: 'Missile Swarm', en: 'MISSILE SWARM', model: 'laser', brk: 5, dmg: 3.5, r: 2.2, rate: 7.2, reach: 110, cost: 150000, col: '#ff4a2a', desc: 'Missiles fly to the pieces you aim at.' },
  { id: 'lance', name: 'Lance', en: 'LANCE', model: 'laser', brk: 6, dmg: 5, r: 3, rate: 0.85, reach: 60, cost: 400000, col: '#ffd27a', desc: 'Blasts a straight tunnel, one explosion every meter.' },
  { id: 'slicer', name: 'Slicer', en: 'SLICER', model: 'laser', brk: 6, dmg: 5, r: 1.1, rate: 1.5, reach: 40, cost: 400000, col: '#7ad8ff', desc: 'Cuts a thin slice 20 m wide.' },
];
const CHARGES = [
  { id: 'plain', name: 'Basic Bomb', price: 400, per: 3, max: 12, r: 4, d: 3.0, kind: 'pit', col: '#ff6a3a', desc: 'Digs a pit in the rock. Radius 4 m.' },
  { id: 'shaped', name: 'Shaped Bomb', price: 1200, per: 3, max: 6, r: 2.2, d: 2.6, len: 14, kind: 'tunnel', col: '#ffb347', desc: 'Burns a tunnel 14 m long the way you throw it.' },
  { id: 'shaker', name: 'Shaker Bomb', price: 10000, per: 2, max: 4, r: 9, d: 1.0, kind: 'shaker', col: '#ffd27a', desc: 'Drops everything loose within 9 m. Breaks ore rocks in one go.' },
  { id: 'sing', name: 'Singularity', price: 25000, per: 1, max: 3, r: 6, d: 2.2, kind: 'sing', col: '#b066ff', desc: 'A pocket-size black hole. Pulls in everything within 6 m for 4 seconds.' },
];
const GEAR = [
  { id: 'rig', name: 'Mining Rig', prices: [6000, 12000, 24000], desc: 'Put it down and it digs by itself all shift. Press N to place.' },
  { id: 'beacon', name: 'Beacon', prices: [200, 600, 1800], desc: 'Shows the way back to where you put it. Press B to place.' },
];
const DRONES = [
  { id: 'digger', name: 'Digger', price: 4000, col: '#ff6a3a', ups: [12000, 40000, 120000], desc: 'Carves away the rock around you.' },
  { id: 'prospector', name: 'Prospector', price: 20000, col: '#ffd27a', ups: [30000, 90000, 250000], desc: 'Mines the ore around you, even underground.' },
  { id: 'oxy', name: 'Oxygen Drone', price: 20000, col: '#8ae9ff', ups: [25000, 80000], desc: 'Refills the oxygen in your suit.' },
  { id: 'sapper', name: 'Sapper', price: 50000, col: '#ff3a2a', ups: [60000, 180000, 450000], desc: 'Plants bombs and sets them off.' },
];
const FINDS = [
  { name: 'Old Probe Piece', val: 800 }, { name: 'Meteorite Fossil', val: 1500 }, { name: 'Mystery Metal Ball', val: 3000 },
  { name: 'Frozen Seed Capsule', val: 2000 }, { name: 'Old Satellite Black Box', val: 1200 }, { name: 'Glowing Crystal Skull', val: 5000 },
];
// ship guns — fire at the asteroid by themselves while you are out on a shift
const GUNS = [
  { id: 'turret', name: 'Turret', cost: 500, iv: 1 / 2.6, r: 2.1, d: 0.7, kind: 'tracer', col: '#ff5a3a', desc: 'Twin barrels. Fires small shells steadily.' },
  { id: 'auto', name: 'Autocannon', cost: 8000, iv: 0.1, r: 2.2, d: 0.49, kind: 'tracer', col: '#ff8a3a', desc: 'Six spinning barrels. 10 shots a second.' },
  { id: 'seismic', name: 'Quake Cannon', cost: 30000, iv: 6.7, r: 6.3, d: 1.5, kind: 'seismic', col: '#ffcf4a', desc: 'One shot explodes twice underground.' },
  { id: 'rail', name: 'Railgun', cost: 40000, iv: 2.0, r: 6.3, d: 2.1, kind: 'rail', col: '#7ad8ff', desc: 'A deep, piercing rail shot every 2 seconds.' },
  { id: 'mass', name: 'Mass Driver', cost: 90000, iv: 3.1, r: 3.3, d: 2.2, kind: 'mass', col: '#ff6ad5', desc: 'Scatters 10 shells at once.' },
  { id: 'rocket', name: 'Rocket', cost: 100000, iv: 1 / 1.4, r: 5, d: 1.4, kind: 'rocket', col: '#ffb347', desc: 'Fires rocket after rocket with big blasts.' },
  { id: 'lbeam', name: 'Laser Beam', cost: 250000, iv: 1 / 22, r: 3.2, d: 0.42, kind: 'beam', col: '#ff3cc8', desc: 'Scrapes the ground with a nonstop beam.' },
  { id: 'orbital', name: 'Orbital Strike', cost: 300000, iv: 22, r: 16.5, d: 4.2, kind: 'orbital', col: '#ff2a1a', desc: 'A huge strike every 22 seconds, after a red warning. You can’t aim it by hand.' },
  { id: 'collapsar', name: 'Collapsar', cost: 1200000, iv: 8, r: 8, d: 2, kind: 'collapsar', col: '#b066ff', desc: 'Every 8 seconds, plants a singularity that crushes rock for 4 seconds.' },
];
const SLOT_COST = [0, 25000, 90000, 250000, 500000, 869000];
const JETS = l => l ? 5 + l * 6.25 : 0;
const COMPACT = { iron: 3, copper: 3, titanium: 3, gold: 2 };
// upgrades: one line, one number per level — sold at five ship stations
const UPG = {
  hit:      { st: 'work', name: 'Hit Power', desc: 'Damage per hit for all tools', max: 20, base: 30, g: 1.42, fmt: l => `Damage +${l * 5}%` },
  tempo:    { st: 'work', name: 'Tempo', desc: 'Hits per second', max: 20, base: 20, g: 1.42, fmt: l => `Speed +${l * 2}%` },
  sweep:    { st: 'work', name: 'Dig Size', desc: 'How wide each hit digs', max: 20, base: 30, g: 1.45, fmt: l => `Radius +${l * 2}%` },
  luck:     { st: 'work', name: 'Luck', desc: 'Sometimes 3× damage (red ×3)', max: 20, base: 150, g: 1.32, fmt: l => `${(l * 1.25).toFixed(1)}% chance of ×3` },
  blast:    { st: 'work', name: 'Blast Size', desc: 'Radius of all bombs', max: 10, base: 2000, g: 1.55, fmt: l => `+${l * 15}%` },
  stock:    { st: 'work', name: 'Bomb Bag', desc: 'Basic +4, others +1 each', max: 3, base: 4000, g: 1.9, fmt: l => `Basic: ${12 + l * 4}` },
  oxygen:   { st: 'suit', name: 'Oxygen Tank', desc: 'Shift time = oxygen time', max: 12, base: 40, g: 1.5, fmt: l => `${90 + l * 13} sec` },
  mobility: { st: 'suit', name: 'Jetpack', desc: 'Hold Space in the air to fly', max: 12, base: 600, g: 1.75, fmt: l => l ? `Fly ${JETS(l).toFixed(0)} sec` : 'Not owned' },
  boots:    { st: 'suit', name: 'Boots', desc: 'Speed +4%, jump +2.5% · Anchor (X) at level 5', max: 10, base: 100, g: 1.31, fmt: l => `Speed +${l * 4}%${l >= 5 ? ' · Anchor' : ''}` },
  tether:   { st: 'suit', name: 'Tether', desc: 'T: pulls you to the lander · Anchor range', max: 4, base: 900, g: 1.9, fmt: l => l ? `Anchor ${10 + l * 7.5}m · Pull ${l >= 4 ? 'no limit' : l * 60 + 'm'}` : 'Not owned' },
  scanner:  { st: 'suit', name: 'Ore Scanner', desc: 'Right-click to scan · Lv 4 sees through rock · Lv 6 shows relics', max: 6, base: 300, g: 1.85, fmt: l => l ? `${25 + (l - 1) * 13} m${l >= 6 ? ' · relics' : l >= 4 ? ' · see-through' : ''}` : 'Not owned' },
  light:    { st: 'suit', name: 'Searchlight', desc: 'L: lights up the way ahead', max: 3, base: 5000, g: 2.2, fmt: l => l ? `${[0, 45, 68, 90][l]} m` : 'Not owned' },
  phones:   { st: 'suit', name: 'Headphones', desc: 'Play music on the asteroid too', max: 1, base: 1000, g: 1, fmt: l => l ? 'Owned' : 'Not owned' },
  cargo:    { st: 'lander', name: 'Cargo Hold', desc: '+50% per level', max: 17, base: 70, g: 1.62, fmt: l => `${Math.round(40 * Math.pow(1.5, l)).toLocaleString()} kg` },
  compactor:{ st: 'lander', name: 'Compactor', desc: 'Packs common ore tighter', max: 6, base: 400, g: 1.75, fmt: l => l ? `Iron ×${(1 + 2 * l / 6).toFixed(1)}` : 'None' },
  navigator:{ st: 'lander', name: 'Landing Navigator', desc: 'Pick your landing spot before you go', max: 1, base: 1500, g: 1, fmt: l => l ? 'Owned' : 'Not owned' },
  hop:      { st: 'lander', name: 'Hop', desc: 'H: move to another spot during a shift', max: 1, base: 6000, g: 1, fmt: l => l ? 'Owned' : 'Not owned' },
  refine:   { st: 'trade', name: 'Refining', desc: 'Ore selling price', max: 20, base: 200, g: 1.35, fmt: l => `Price +${l * 6}%` },
  buyers:   { st: 'trade', name: 'Buyers', desc: 'How much you can sell at full price each day', max: 10, base: 3000, g: 1.6, fmt: l => `Demand +${l * 20}%` },
  gfire:    { st: 'guns', name: 'Gun Power', desc: 'How deep each ship gun shot digs', max: 10, base: 20000, g: 1.6, fmt: l => `+${l * 8}%` },
  gcal:     { st: 'guns', name: 'Caliber', desc: 'Blast radius of each ship gun shot', max: 10, base: 15000, g: 1.6, fmt: l => `Radius +${l * 6}%` },
  ghold:    { st: 'guns', name: 'Ship Hold', desc: 'How much ship gun ore the tractor beam can store', max: 10, base: 10000, g: 1.55, fmt: l => `${20 + l * 15} units` },
  solar:    { st: 'guns', name: 'Solar Panels', desc: 'Battery time for manual firing', max: 5, base: 40000, g: 1.8, fmt: l => `${180 + l * 20} sec` },
  grate:    { st: 'guns', name: 'Gun Speed', desc: 'How fast ship guns fire', max: 10, base: 25000, g: 1.6, fmt: l => `+${l * 4}%` },
};
const upCost = k => Math.round(UPG[k].base * Math.pow(UPG[k].g, S.upg[k]));
const fmtUpg = (k, lv) => UPG[k].fmt(lv);

const ASTEROIDS = [
  { id: 'k7', en: 'NORTH CRUST', mult: 1, prog: 0, name: 'North Crust', cls: 'Nemesis Sector 1 · Carbon crust', danger: 1, seed: 1337, R: 1500, limit: 210, relief: 15, ridge: 6, craters: 34, gravity: 2.6, o2: 1.0, caves: 1, arches: 2, deposits: 72, boulders: 420,
    weights: { iron: 6, copper: 3.5, titanium: .8, gold: .25, crystal: .15 },
    pal: { base: '#6e675f', dark: '#37322d', light: '#a59d92', dust: '#8a8174', stain: '#7a5a40', rock: '#8a837a' },
    sky: { a: '#5a3ca0', b: '#2a6ab0', sun: '#fff1dc' }, sunDir: [0.62, 0.26, 0.22],
    planet: { type: 4, c1: '#3a7a3a', c2: '#06264a', c3: '#ffffff', atm: '#7ab8ff', rings: false, dir: [-0.55, 0.22, -0.8], size: 1 }, cost: 0,
    desc: 'The outer shell of Nemesis. Lots of iron and copper. Digging counts ×1.0' },
  { id: 'rb', en: 'RUBICON FAULT', mult: 1.3, prog: 0.08, name: 'Rubicon Fault', cls: 'Nemesis Sector 2 · Iron-nickel layer', danger: 2, seed: 4242, R: 2000, limit: 225, relief: 22, ridge: 10, craters: 26, gravity: 3.4, o2: 1.0, caves: 1, arches: 4, deposits: 80, boulders: 460,
    weights: { iron: 4, copper: 4, titanium: 3, gold: 1.4, crystal: .3 },
    pal: { base: '#7a4a36', dark: '#3a1f17', light: '#b37555', dust: '#91604a', stain: '#5e5e66', rock: '#8e5a44' },
    sky: { a: '#a0381a', b: '#c07a2a', sun: '#ffe4c4' }, sunDir: [-0.45, 0.3, 0.55],
    planet: { type: 4, c1: '#3a7a3a', c2: '#06264a', c3: '#ffffff', atm: '#7ab8ff', rings: false, dir: [0.6, 0.3, -0.75], size: 0.8 }, cost: 800,
    desc: 'A metal layer showing through the cracked crust. Has titanium and gold. Digging counts ×1.3' },
  { id: 'gl', en: 'SERENA RIFT', mult: 1.6, prog: 0.25, name: 'Serena Rift', cls: 'Nemesis Sector 3 · Ice and rock rift', danger: 3, seed: 9001, R: 1200, limit: 200, relief: 18, ridge: 13, craters: 22, gravity: 2.0, o2: 1.15, caves: 3, arches: 3, deposits: 80, boulders: 380,
    weights: { iron: 1, copper: 1.5, titanium: 3.5, gold: 1.5, crystal: 3.0 },
    pal: { base: '#8c9aa6', dark: '#3e4a57', light: '#dbe6ef', dust: '#b7c6d2', stain: '#5fa4b8', rock: '#a8b6c2' },
    sky: { a: '#1a6a8a', b: '#2aa89a', sun: '#e4f2ff' }, sunDir: [0.3, 0.22, -0.7],
    planet: { type: 4, c1: '#3a7a3a', c2: '#06264a', c3: '#ffffff', atm: '#7ab8ff', rings: false, dir: [-0.7, 0.35, 0.55], size: 1.1 }, cost: 3000,
    desc: 'An icy zone in a deep rift. Many crystal caves. Uses 15% more oxygen. Digging counts ×1.6' },
  { id: 'oc', en: 'ORCUS CORE', mult: 2.2, prog: 0.5, name: 'Orcus Core', cls: 'Nemesis Sector 4 · Unknown core', danger: 4, seed: 666, R: 1000, limit: 190, relief: 26, ridge: 15, craters: 30, gravity: 1.6, o2: 1.35, caves: 4, arches: 5, deposits: 86, boulders: 360,
    weights: { titanium: 2, gold: 2, crystal: 3, xeno: 2.2 },
    pal: { base: '#2c2830', dark: '#121015', light: '#4e4658', dust: '#3a3442', stain: '#5a2a6a', rock: '#3c3644' },
    sky: { a: '#7a1a9a', b: '#1a9a7a', sun: '#ffd6f0' }, sunDir: [0.5, 0.18, 0.6],
    planet: { type: 4, c1: '#3a7a3a', c2: '#06264a', c3: '#ffffff', atm: '#7ab8ff', rings: false, dir: [-0.4, 0.28, -0.85], size: 1.3 }, cost: 9000, req: 2,
    desc: 'The heart of Nemesis. Radiation uses 35% more oxygen. Needs a T3 laser. Digging counts ×2.2' },
];
const LASER_COLS = ['#ff6a2a', '#3cf0ff', '#7dff6a', '#ff3cc8', '#fff09a'];
const PAINT_COLS = ['#d9822b', '#3a7bd5', '#c8352e', '#e8e6df', '#6b7a3a'];
const GOAL = 600000; // m³
const BEATS = [
  [0.1, 'We see the first drop in mass. Nemesis is wobbling a tiny bit in its orbit. Keep going.'],
  [0.25, 'The metal core under the crust is showing. Sending you coordinates for a deeper sector.'],
  [0.5, 'Past halfway! The chance of impact is going down for the first time. All of Earth is cheering.'],
  [0.75, 'The deep core is acting stranger. The xenolith signal is getting stronger. Be careful.'],
  [0.9, 'The last 10%. Every observatory on Earth is watching you.'],
];
const TITLES = ['Station repair parts', 'Shipyard hull alloy', 'Lab sample request', 'Colony power grid parts', 'Private collector order', 'Fleet supply contract', 'Orbital refinery ore'];

// ================================================================ SAVE STATE
const SAVE_KEY = 'dsm_save_v5';
const defaultState = () => ({ credits: 0, upg: Object.fromEntries(Object.keys(UPG).map(k => [k, 0])), tools: ['pick'], tool: 'pick', charges: {}, chargeSel: 'plain', gear: { rig: 0, beacon: 0 }, drones: {}, dronesOn: true, sold: {}, finds: [], site: { seed: 0, tag: null }, guns: [], slots: 1, gunEarn: 0, tractor: false, hold: 0, gunDay: 0,
  cargo: {}, storage: { raw: {}, ref: {} }, unlocked: ['k7'], current: 'k7', mission: null, contracts: [], laserColor: 0, paint: 0, dur: 1, stats: { earned: 0, trips: 0, mined: 0 }, day: 1, removed: 0, beats: 0, log: [], contrib: {}, found: {}, bonus: { coffee: false, ration: false }, gunsOn: true, lastIncident: 1, music: false });
let S = defaultState(); let hasSave = false;
try { const t = localStorage.getItem(SAVE_KEY); if (t) { const o = JSON.parse(t); S = Object.assign(defaultState(), o); S.upg = Object.assign(defaultState().upg, o.upg || {}); hasSave = true; } } catch (e) { }
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { } }
function U(k) { const l = S.upg[k]; switch (k) { case 'oxygen': return 90 + l * 13; case 'cargo': return Math.round(40 * Math.pow(1.5, l)); case 'scanner': return l ? 25 + (l - 1) * 13 : 0; default: return l; } }
const cMax = c => CHARGES.find(x => x.id === c).max + S.upg.stock * (c === 'plain' ? 4 : 1);
const compactF = k => 1 + ((COMPACT[k] || 1) - 1) * S.upg.compactor / 6;
const curTool = () => TOOLS.find(t => t.id === S.tool) || TOOLS[0];
const curAst = () => ASTEROIDS.find(a => a.id === S.current) || ASTEROIDS[0];
const massOf = c => RK.reduce((s, k) => s + (c[k] || 0) * RES[k].mass / compactF(k), 0);
const countOf = c => RK.reduce((s, k) => s + (c[k] || 0), 0);
const valueOf = c => RK.reduce((s, k) => s + (c[k] || 0) * RES[k].value, 0);
const haveRes = k => (S.storage.raw[k] || 0) + (S.storage.ref[k] || 0);

// ================================================================ RENDERER
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
document.body.prepend(renderer.domElement);
const maxAniso = renderer.capabilities.getMaxAnisotropy();
const pmrem = new THREE.PMREMGenerator(renderer);

const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.1, 9000);
camera.rotation.order = 'YXZ';
const vmCam = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.01, 10);
vmCam.rotation.order = 'YXZ';

const surf = new THREE.Scene();
const ship = new THREE.Scene();
const viewScene = new THREE.Scene();
surf.add(camera);

const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
const mainPass = new RenderPass(surf, camera);
const vmPass = new RenderPass(viewScene, vmCam); vmPass.clear = false; vmPass.clearDepth = true;
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.45, 0.5, 0.95);
const gradePass = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uDanger: { value: 0 }, uFlash: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime,uDanger,uFlash; varying vec2 vUv;
  void main(){ vec2 c=vUv-.5; float r=dot(c,c); float ca=0.0012+uDanger*0.004;
    vec3 col=vec3(texture2D(tDiffuse,vUv+c*ca).r, texture2D(tDiffuse,vUv).g, texture2D(tDiffuse,vUv-c*ca).b);
    col*=1.0-r*0.55;
    float pulse=0.5+0.5*sin(uTime*5.0);
    col=mix(col, col*vec3(1.2,0.25,0.2)+vec3(0.12,0.,0.), uDanger*smoothstep(0.08,0.35,r)*(0.55+0.45*pulse));
    col+=vec3(1.0,0.9,0.75)*uFlash;
    float g=fract(sin(dot(vUv*vec2(1271.1,3113.7)+uTime,vec2(12.9898,78.233)))*43758.5453);
    col+=(g-.5)*0.022;
    gl_FragColor=vec4(col,1.);}`
});
const scrubPass = new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: `varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c=texture2D(tDiffuse,vUv); vec3 r=c.rgb; if(!(r.r==r.r)||!(r.g==r.g)||!(r.b==r.b)||r.r>1e4||r.g>1e4||r.b>1e4) r=vec3(0.); gl_FragColor=vec4(clamp(r,0.,80.),1.); }` });
composer.addPass(mainPass); composer.addPass(vmPass); composer.addPass(scrubPass); composer.addPass(bloom); composer.addPass(new OutputPass()); composer.addPass(gradePass);

addEventListener('resize', () => {
  camera.aspect = vmCam.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); vmCam.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); bloom.setSize(innerWidth, innerHeight);
});

// ================================================================ TEXTURES
function makeRockTex(seed) {
  const N = 512, P = new Perlin(seed), P2 = new Perlin(seed + 7), r = mulberry32(seed);
  const H = new Float32Array(N * N), A = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N;
    let h = 0, a = 1, n = 0; for (let o = 0; o < 6; o++) { const f = 4 << o; h += a * P.pn2(u * f, v * f, f); n += a; a *= 0.58; } h /= n;
    let cr = 0; a = 1; n = 0; for (let o = 0; o < 3; o++) { const f = 8 << o; cr += a * (1 - Math.abs(P2.pn2(u * f, v * f, f) * 1.6)); n += a; a *= .5; } cr /= n;
    const crack = Math.pow(clamp(cr, 0, 1), 10);
    const i = y * N + x; H[i] = 0.5 + h * 1.3 - crack * 0.3; A[i] = 0.5 + h * 0.75 - crack * 0.22;
  }
  for (let k = 0; k < 1800; k++) { // pebbles
    const cx = r() * N, cy = r() * N, rad = 2.5 + Math.pow(r(), 3) * 10, lift = 0.2 + r() * 0.25, al = (r() - 0.5) * 0.18;
    for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
      const d = (dx * dx + dy * dy) / (rad * rad); if (d > 1) continue;
      const px = ((Math.floor(cx + dx) % N) + N) % N, py = ((Math.floor(cy + dy) % N) + N) % N, i = py * N + px;
      H[i] += Math.sqrt(1 - d) * lift; A[i] += al * (1 - d);
    }
  }
  const data = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    data[i * 4] = clamp(A[i] * 255, 0, 255); data[i * 4 + 1] = clamp(H[i] * 200, 0, 255);
    data[i * 4 + 2] = clamp((0.5 + (r() - 0.5) * 0.3 + (A[i] - 0.5) * 0.4) * 255, 0, 255); data[i * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = maxAniso; t.needsUpdate = true; return t;
}
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.userData.ctx = x; t.userData.canvas = c; return t;
}
const radialTex = canvasTex(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
const smokeTex = canvasTex(128, 128, (x) => {
  const r = mulberry32(5);
  for (let i = 0; i < 26; i++) { const cx = 64 + (r() - .5) * 50, cy = 64 + (r() - .5) * 50, rad = 18 + r() * 30; const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad); g.addColorStop(0, 'rgba(255,255,255,.18)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
});

// ================================================================ TRIPLANAR ROCK MATERIAL
const TRI = { uAim: { value: new THREE.Vector4(0, -9999, 0, 1) }, uAimS: { value: 0 }, uHot: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -9999, 0, 1)) }, uHotI: { value: new Array(8).fill(0) }, uTex: { value: null }, uScanC: { value: new THREE.Vector3() }, uScanR: { value: 0 }, uScanS: { value: 0 }, uScanCol: { value: new THREE.Color(0x4fe0ff) } };
function triMat(opts, cfg = {}) {
  const m = new THREE.MeshStandardMaterial(opts);
  const uScale = { value: cfg.scale ?? 0.5 }, uBump = { value: cfg.bump ?? 1.3 }, uMacro = { value: cfg.macro ?? 0.04 };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uAim: TRI.uAim, uAimS: TRI.uAimS, uHot: TRI.uHot, uHotI: TRI.uHotI, uTex: TRI.uTex, uScanC: TRI.uScanC, uScanR: TRI.uScanR, uScanS: TRI.uScanS, uScanCol: TRI.uScanCol, uScale, uBump, uMacro });
    sh.vertexShader = 'varying vec3 vWPos; varying vec3 vWNrm;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 twp = vec4(transformed,1.0); vec3 twn = objectNormal;
      #ifdef USE_INSTANCING
        twp = instanceMatrix*twp; twn = mat3(instanceMatrix)*twn;
      #endif
      vWPos = (modelMatrix*twp).xyz; vWNrm = normalize(mat3(modelMatrix)*twn);`);
    sh.fragmentShader = `varying vec3 vWPos; varying vec3 vWNrm; uniform vec4 uAim; uniform float uAimS; uniform vec4 uHot[8]; uniform float uHotI[8]; uniform sampler2D uTex; uniform float uScale,uBump,uMacro,uScanR,uScanS; uniform vec3 uScanC,uScanCol;
      vec4 triS(float s){ vec3 w=abs(normalize(vWNrm)+vec3(1e-5)); w*=w; w*=w; w/=max(w.x+w.y+w.z,1e-5);
        return texture2D(uTex,vWPos.zy*s)*w.x + texture2D(uTex,vWPos.xz*s+0.37)*w.y + texture2D(uTex,vWPos.xy*s+0.71)*w.z; }
      vec3 perturbTri(vec3 sp, vec3 sn, vec2 dH, float fd){ vec3 sx=dFdx(sp), sy=dFdy(sp); vec3 r1=cross(sy,sn), r2=cross(sn,sx); float det=dot(sx,r1)*fd; if(abs(det)<1e-12) return sn; vec3 g=sign(det)*(dH.x*r1+dH.y*r2); vec3 res=abs(det)*sn-g; float l=length(res); return l>1e-12 ? res/l : sn; }
      ` + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec4 tA = triS(uScale); vec4 tB = triS(uScale*0.21); vec4 tM = triS(uMacro);
        float tAlb = mix(0.68,1.22,tA.r)*0.5 + mix(0.72,1.2,tB.r)*0.5; tAlb *= mix(0.8,1.15,tM.r);
        diffuseColor.rgb *= tAlb;
        float tH = tA.g*0.35 + tB.g*0.65;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor*mix(0.78,1.12,tA.b),0.04,1.0);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float camD=length(vViewPosition); float bs=uBump*(1.0-smoothstep(2.0,45.0,camD));
          vec2 dH=vec2(dFdx(tH),dFdy(tH))*bs; normal=perturbTri(-vViewPosition,normal,dH,faceDirection); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if(uScanS>0.001){ float dd=length(vWPos-uScanC); float q1=(dd-uScanR)/1.4, q2=(dd-uScanR+7.0)/6.0; float ring=exp(-q1*q1)+0.3*exp(-q2*q2);
          float gl=max(smoothstep(0.96,1.0,abs(sin(vWPos.x*0.6))),smoothstep(0.96,1.0,abs(sin(vWPos.z*0.6))));
          float inside=step(dd,uScanR)*exp(-max(uScanR-dd,0.0)*0.06);
          totalEmissiveRadiance += uScanCol*(ring*1.8 + gl*inside*0.35)*uScanS; }
        if(uAimS>0.001){ float da=length(vWPos-uAim.xyz)/uAim.w; float rg=1.0-smoothstep(0.0,0.07,abs(da-1.0)); float fl=1.0-smoothstep(0.0,1.0,da);
          totalEmissiveRadiance += vec3(1.0,0.06,0.03)*(rg*(0.9+uAimS*1.6) + fl*fl*max(uAimS-0.5,0.0)*2.4); }
        for(int i=0;i<8;i++){ float I=uHotI[i]; if(abs(I)<0.002) continue; float dh=length(vWPos-uHot[i].xyz)/uHot[i].w;
          if(I>0.0){ float g=1.0-smoothstep(0.15,1.0,dh); totalEmissiveRadiance += vec3(1.0,0.16,0.04)*g*g*I*2.6; }
          else { float rg=1.0-smoothstep(0.0,0.05,abs(dh-1.0)); float fl=1.0-smoothstep(0.0,1.0,dh); totalEmissiveRadiance += vec3(1.0,0.04,0.02)*(rg*3.0+fl*0.35)*(-I); } }`);
  };
  m.customProgramCacheKey = () => 'tri' + (opts.vertexColors ? 'v' : '') + (opts.side === THREE.DoubleSide ? 'd' : '');
  return m;
}

// ================================================================ ROCK GEOMETRY
function makeRockGeo(seed, detail = 4, rough = 0.36, cuts = 3) {
  let g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g);
  const n = new Perlin(seed), r = mulberry32(seed), p = g.attributes.position, v = new THREE.Vector3();
  const sx = 0.8 + r() * 0.5, sy = 0.6 + r() * 0.45, sz = 0.8 + r() * 0.5;
  const planes = []; for (let i = 0; i < cuts; i++) planes.push({ n: new THREE.Vector3(r() - .5, r() - .3, r() - .5).normalize(), o: 0.55 + r() * 0.3 });
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const d = 1 + n.fbm(v.x * 1.3, v.y * 1.3, v.z * 1.3, 4) * rough * 2 + (n.ridged(v.x * 2.8, v.y * 2.8 + 3, v.z * 2.8, 3) - 0.5) * rough * 0.7 + n.n3(v.x * 8, v.y * 8, v.z * 8) * 0.035;
    v.multiplyScalar(d);
    for (const pl2 of planes) { const k = v.dot(pl2.n); if (k > pl2.o) v.addScaledVector(pl2.n, -(k - pl2.o) * 0.85); }
    v.x *= sx; v.y *= sy; v.z *= sz; if (v.y < -0.35) v.y = -0.35 + (v.y + 0.35) * 0.25;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
const rockGeos = [], boulderGeos = [], nuggetGeos = [];
const fragGeo = makeRockGeo(91, 1, 0.45, 2);
const chunkGeo = makeRockGeo(97, 1, 0.4, 2);
for (let i = 0; i < 7; i++) rockGeos.push(makeRockGeo(100 + i * 13, 4, 0.34));
for (let i = 0; i < 4; i++) boulderGeos.push(makeRockGeo(300 + i * 7, 3, 0.4, 4));
for (let i = 0; i < 3; i++) nuggetGeos.push(makeRockGeo(500 + i, 1, 0.5, 1));
const crystalGeo = (() => { const g = new THREE.CylinderGeometry(0.0, 1, 1, 6, 1); g.translate(0, 0.5, 0); const g2 = new THREE.CylinderGeometry(1, 1, 2.2, 6, 1); g2.translate(0, -1.1, 0); g.deleteAttribute('uv'); g2.deleteAttribute('uv'); const m = mergeGeometries([g, g2]); m.translate(0, 1.1, 0); return m; })();

// ================================================================ MATERIALS (shared)
const rockMat = triMat({ color: 0x8a837a, roughness: 0.92, metalness: 0, envMapIntensity: 0.35 }, { scale: 0.7, bump: 0.9, macro: 0.12 });
const terrainMat = triMat({ vertexColors: true, roughness: 0.95, metalness: 0, envMapIntensity: 0.3 }, { scale: 0.28, bump: 0.75, macro: 0.025 });
const caveMat = triMat({ color: 0x8a837a, roughness: 0.92, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.3 }, { scale: 0.5, bump: 0.9, macro: 0.08 });
const oreMats = {};
for (const k of RK) {
  const R = RES[k], c = new THREE.Color(R.hex);
  if (R.glow) oreMats[k] = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: R.glow, roughness: R.rough, metalness: R.metal, flatShading: true, transparent: true, opacity: 0.93, envMapIntensity: 1.5 });
  else oreMats[k] = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.06, roughness: R.rough, metalness: R.metal, envMapIntensity: 1.4 });
}

// ================================================================ SURFACE LIGHTING / SKY
const sun = new THREE.DirectionalLight(0xfff1dc, 3.9);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 420 });
sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.22;
surf.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0x8090b0, 0x302820, 0.18); surf.add(hemi);
const planetShine = new THREE.DirectionalLight(0x9fb8ff, 0.35); surf.add(planetShine);
const impactLight = new THREE.PointLight(0xff6a2a, 0, 7, 2); surf.add(impactLight);
const glowLights = []; for (let i = 0; i < 3; i++) { const l = new THREE.PointLight(0xffffff, 0, 12, 2); surf.add(l); glowLights.push(l); }
const caveLights = []; for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffffff, 0, 20, 2); surf.add(l); caveLights.push(l); }

const skyUniforms = { uSun: { value: new THREE.Vector3(1, 0, 0) }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uSunCol: { value: new THREE.Color() }, uSeed: { value: 0 } };
const skyMat = new THREE.ShaderMaterial({
  uniforms: skyUniforms, side: THREE.BackSide, depthWrite: false,
  vertexShader: `varying vec3 vDir; void main(){ vDir=position; vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position=p.xyww; }`,
  fragmentShader: `uniform vec3 uSun,uA,uB,uSunCol; uniform float uSeed; varying vec3 vDir;
  float h3(vec3 p){ p=fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float vn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
    return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float fbm(vec3 p){ float s=0.,a=.5; for(int i=0;i<6;i++){ s+=a*vn(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5;} return s; }
  void main(){
    vec3 d=normalize(vDir);
    vec3 q=d*2.2+uSeed;
    float n1=fbm(q+fbm(q*1.6)*1.3);
    float n2=fbm(d*5.0+uSeed*1.7+n1*1.4);
    float band=exp(-pow(dot(d,normalize(vec3(0.25,1.0,-0.35)))*2.4,2.0));
    vec3 col=uA*pow(smoothstep(0.36,0.86,n1),1.6)*(0.2+band*1.1)*0.5;
    col+=uB*pow(smoothstep(0.45,0.95,n2),2.0)*(0.12+band)*0.55;
    col*=1.0-smoothstep(0.52,0.72,fbm(d*7.0+3.3))*0.65*band;
    col+=vec3(0.75,0.8,1.0)*pow(fbm(d*60.0),6.0)*band*0.25;
    vec3 sp=d*420.0; vec3 id=floor(sp); float r=h3(id);
    vec3 fp=fract(sp)-0.5-(vec3(h3(id+1.3),h3(id+2.7),h3(id+5.1))-0.5)*0.7;
    col+=vec3(0.8,0.88,1.0)*(1.0-smoothstep(0.0,0.12,length(fp)))*step(0.94,r)*(r-0.94)*10.0*(0.35+band);
    float s=max(dot(d,uSun),0.0);
    col+=uSunCol*(pow(s,2600.0)*70.0+pow(s,300.0)*1.2+pow(s,40.0)*0.08+pow(s,6.0)*0.02);
    gl_FragColor=vec4(col,1.0);
  }`
});
const skyGeo = new THREE.SphereGeometry(5000, 64, 32);
function makeStars(n, seed) {
  const r = mulberry32(seed), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sz = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const u = r() * 2 - 1, th = r() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    pos[i * 3] = s * Math.cos(th) * 4200; pos[i * 3 + 1] = u * 4200; pos[i * 3 + 2] = s * Math.sin(th) * 4200;
    const t = r(); const c = t < 0.2 ? [0.7, 0.8, 1] : t < 0.8 ? [1, 0.97, 0.92] : [1, 0.82, 0.6];
    const b = 0.6 + Math.pow(r(), 4) * 4; col.set([c[0] * b, c[1] * b, c[2] * b], i * 3); sz[i] = 1.2 + Math.pow(r(), 6) * 4.5;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  const m = new THREE.ShaderMaterial({ uniforms: { uPR: { value: renderer.getPixelRatio() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aCol; attribute float aSize; uniform float uPR; varying vec3 vC; void main(){ vC=aCol; vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); p.z=p.w*0.99999; gl_Position=p; gl_PointSize=aSize*uPR; }`,
    fragmentShader: `varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5); float a=(1.0-smoothstep(0.,.5,d)); gl_FragColor=vec4(vC*a*a*1.6,1.); }` });
  const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
}
const planetUniforms = { uSun: { value: new THREE.Vector3() }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() }, uC3: { value: new THREE.Color() }, uAtm: { value: new THREE.Color() }, uType: { value: 0 } };
const planetMat = new THREE.ShaderMaterial({ uniforms: planetUniforms,
  vertexShader: `varying vec3 vN; varying vec3 vP; varying vec3 vW; void main(){ vP=position/900.0; vN=normalize(mat3(modelMatrix)*normal); vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
  fragmentShader: `uniform vec3 uSun,uC1,uC2,uC3,uAtm; uniform float uType; varying vec3 vN; varying vec3 vP; varying vec3 vW;
  float h3(vec3 p){ p=fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float vn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
    return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float fbm(vec3 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.1+3.1; a*=.5;} return s; }
  void main(){
    vec3 n=normalize(vN); vec3 v=normalize(cameraPosition-vW); vec3 col;
    if(uType<0.5){ float tb=fbm(vP*3.0+vec3(0.,0.,1.))*0.7+fbm(vP*11.)*0.2; float t=sin(vP.y*16.0+tb*5.0)*.5+.5; float t2=sin(vP.y*45.0+tb*7.0)*.5+.5;
      col=mix(uC1,uC2,t); col=mix(col,uC3,t2*0.35); float storm=1.0-smoothstep(0.0,0.12,length(vP.xy-vec2(0.35,-0.25))+fbm(vP*8.)*0.05); col=mix(col,uC2*0.8,storm*0.6); }
    else if(uType<1.5){ float c=fbm(vP*2.6); float c2=fbm(vP*9.); col=mix(uC2,uC1,smoothstep(0.35,0.62,c)); col=mix(col,uC3,smoothstep(0.62,0.78,c2)*0.4); col=mix(col,uC3,smoothstep(0.8,0.92,abs(vP.y))); }
    else if(uType<2.5){ float tb=fbm(vP*4.0); float t=sin(vP.y*9.0+tb*3.0)*.5+.5; col=mix(uC1,uC2,t*0.6); col=mix(col,uC3,smoothstep(0.7,0.95,abs(vP.y))); }
    else if(uType<3.5){ float c=fbm(vP*3.0); float cr=pow(1.0-abs(fbm(vP*7.0)*2.0-1.0),8.0); col=mix(uC2,uC1,c*0.6); col+=uC3*cr*1.4*(1.0-smoothstep(-0.2,0.3,dot(n,uSun))); }
    else { float c=fbm(vP*2.1+vec3(3.0,1.0,7.0)); float land=smoothstep(0.5,0.53,c);
      vec3 ocean=mix(vec3(0.01,0.045,0.15),vec3(0.02,0.12,0.3),fbm(vP*7.0));
      vec3 lnd=mix(vec3(0.1,0.2,0.06),vec3(0.42,0.32,0.18),smoothstep(0.55,0.68,c)); lnd=mix(lnd,vec3(0.55,0.42,0.28),smoothstep(0.62,0.75,fbm(vP*9.0)));
      col=mix(ocean,lnd,land); col=mix(col,vec3(0.95),smoothstep(0.84,0.93,abs(vP.y)));
      float cl=smoothstep(0.5,0.78,fbm(vP*4.5+vec3(9.0)))*0.9; col=mix(col,vec3(1.0),cl);
      float night=1.0-smoothstep(-0.25,0.05,dot(n,uSun)); col+=vec3(1.0,0.72,0.35)*land*(1.0-cl)*night*pow(fbm(vP*40.0),3.0)*1.6;
      vec3 hv=normalize(uSun+normalize(cameraPosition-vW)); col+=vec3(0.9,0.85,0.7)*(1.0-land)*(1.0-cl)*pow(max(dot(n,hv),0.0),60.0)*0.8; }
    float ndl=dot(n,uSun); float diff=smoothstep(-0.12,1.0,ndl);
    float fres=pow(1.0-max(dot(n,v),0.),3.0);
    vec3 c=col*diff*1.15 + uAtm*fres*smoothstep(-0.35,0.6,ndl)*1.5 + col*0.015;
    gl_FragColor=vec4(c,1.);
  }` });
const atmMat = new THREE.ShaderMaterial({ uniforms: planetUniforms, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `varying vec3 vN; varying vec3 vW; void main(){ vN=normalize(mat3(modelMatrix)*normal); vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
  fragmentShader: `uniform vec3 uSun,uAtm; varying vec3 vN; varying vec3 vW; void main(){ vec3 n=normalize(vN); vec3 v=normalize(cameraPosition-vW); gl_FragColor=vec4(uAtm*pow(1.0-abs(dot(n,v)),5.0)*1.8*smoothstep(-0.4,0.5,dot(-n,uSun)),1.); }` });
const ringMat = new THREE.ShaderMaterial({ uniforms: planetUniforms, side: THREE.DoubleSide, transparent: true, depthWrite: false,
  vertexShader: `varying vec3 vL; varying vec3 vW; void main(){ vL=position; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
  fragmentShader: `uniform vec3 uSun,uC1,uC3; varying vec3 vL; varying vec3 vW;
  float h(float x){return fract(sin(x*127.1)*43758.5);}
  void main(){ float r=length(vL.xy)/900.0; float t=(r-1.35)/0.95; if(t<0.||t>1.) discard;
    float b=0.5+0.5*sin(t*90.0)*0.5+0.5*sin(t*31.0+1.0)*0.5; b*=smoothstep(0.,0.06,t)*smoothstep(1.,0.85,t)*(1.0-0.75*smoothstep(0.52,0.55,t)*smoothstep(0.6,0.57,t));
    vec3 c=mix(uC1,uC3,0.6)*1.3; gl_FragColor=vec4(c*b*0.9,b*0.75); }` });
function buildSkyFor(scene) {
  const sky = new THREE.Mesh(skyGeo, skyMat); sky.frustumCulled = false; sky.renderOrder = -10;
  const stars = makeStars(6000, 42);
  const planet = new THREE.Group();
  const pm = new THREE.Mesh(new THREE.SphereGeometry(900, 96, 64), planetMat);
  const am = new THREE.Mesh(new THREE.SphereGeometry(900 * 1.06, 64, 32), atmMat);
  const rg = new THREE.Mesh(new THREE.RingGeometry(900 * 1.35, 900 * 2.3, 160, 1), ringMat);
  rg.rotation.x = Math.PI / 2 - 0.35; rg.rotation.y = 0.2;
  planet.add(pm, am, rg); planet.rotation.z = 0.25;
  scene.add(sky, stars, planet);
  return { sky, stars, planet, rings: rg };
}
const surfSky = buildSkyFor(surf);
const shipSky = buildSkyFor(ship);

// env map for surface
let surfEnv = null;
function buildEnv(def) {
  const es = new THREE.Scene();
  const sd = new THREE.Vector3(...def.sunDir).normalize();
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { uSun: { value: sd }, uG: { value: new THREE.Color(def.pal.base) }, uS: { value: new THREE.Color(def.sky.a) } },
    vertexShader: `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 uSun,uG,uS; varying vec3 vD; void main(){ vec3 d=normalize(vD); vec3 c=mix(uG*0.25, uS*0.04+vec3(0.006,0.008,0.014), smoothstep(-0.15,0.1,d.y)); c+=vec3(1.,.95,.85)*pow(max(dot(d,uSun),0.),220.)*40.; c+=vec3(1.,.95,.85)*pow(max(dot(d,uSun),0.),8.)*0.15; gl_FragColor=vec4(c,1.); }` });
  es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), m));
  if (surfEnv) surfEnv.dispose();
  surfEnv = pmrem.fromScene(es, 0, 0.1, 100);
  surf.environment = surfEnv.texture; viewScene.environment = surfEnv.texture;
}

// ambient floating dust
const dustPts = (() => {
  const n = 1400, r = mulberry32(3), pos = new Float32Array(n * 3), vel = new Float32Array(n * 3), sz = new Float32Array(n);
  for (let i = 0; i < n; i++) { pos.set([(r() - .5) * 50, (r() - .5) * 50, (r() - .5) * 50], i * 3); vel.set([(r() - .5) * .25, (r() - .3) * .12, (r() - .5) * .25], i * 3); sz[i] = 0.6 + r() * 1.6; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aVel', new THREE.BufferAttribute(vel, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  const m = new THREE.ShaderMaterial({ uniforms: { uCam: { value: new THREE.Vector3() }, uTime: { value: 0 }, uPR: { value: renderer.getPixelRatio() }, uCol: { value: new THREE.Color(1, .92, .8) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform vec3 uCam; uniform float uTime,uPR; attribute vec3 aVel; attribute float aSize; varying float vA;
      void main(){ vec3 b=vec3(50.); vec3 p=position+aVel*uTime; p=mod(p-uCam+b*0.5,b)-b*0.5+uCam; vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; float d=-mv.z; vA=(1.0-smoothstep(5.,24.,d))*smoothstep(0.3,1.5,d); gl_PointSize=aSize*uPR*(26./max(d,0.5)); }`,
    fragmentShader: `uniform vec3 uCol; varying float vA; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(uCol*(1.0-smoothstep(0.,.5,d))*vA*0.35,1.); }` });
  const p = new THREE.Points(g, m); p.frustumCulled = false; surf.add(p); return p;
})();

// ================================================================ WORLD (ASTEROID)
const W = { root: null, def: null, noise: null, N: 601, S: 600, step: 1, heights: null, craters: [], caves: [], deposits: [], colliders: [], limit: 200, padH: 0, terrain: null, shipPos: new THREE.Vector3() };
function baseH(x, z) {
  const n = W.noise, d = W.def;
  let h = n.fbm(x * 0.0055, 0.5, z * 0.0055, 5) * d.relief * 1.6;
  h += (n.ridged(x * 0.012, 3.7, z * 0.012, 4) - 0.45) * d.ridge;
  h += n.fbm(x * 0.05, 9.1, z * 0.05, 3) * 1.5;
  h += n.n3(x * 0.3, 2.2, z * 0.3) * 0.16;
  for (const c of W.craters) {
    const dx = x - c.x, dz = z - c.z, q = (dx * dx + dz * dz) / (c.r * c.r); if (q > 6) continue;
    const dd = Math.sqrt(q);
    if (dd < 1) h -= c.depth * (1 - q) * (0.85 + 0.15 * (1 - q));
    h += c.rim * Math.exp(-Math.pow((dd - 1) / 0.26, 2));
    if (c.r > 26 && dd < 0.3) h += c.depth * 0.4 * Math.pow(1 - dd / 0.3, 2);
  }
  return h;
}
function heightRaw(x, z) {
  let h = baseH(x, z);
  const r2 = x * x + z * z, r = Math.sqrt(r2);
  const pw = sstep(28, 15, r); if (pw > 0) h = mix(h, W.padH, pw);
  for (const cv of W.caves) { const dx = x - cv.x, dz = z - cv.z, dd = Math.sqrt(dx * dx + dz * dz); const w = sstep(cv.R + 13, cv.R * 0.92, dd); if (w > 0) h = mix(h, cv.floor, w); }
  h -= r2 / (2 * W.def.R);
  const edge = W.limit + 50; if (r > edge) { const e = r - edge; h -= e * e * 0.025; }
  return h;
}
function getH(x, z) {
  const N = W.N, gx = (x + W.S / 2) / W.step, gz = (z + W.S / 2) / W.step;
  const ix = clamp(Math.floor(gx), 0, N - 2), iz = clamp(Math.floor(gz), 0, N - 2), fx = clamp(gx - ix, 0, 1), fz = clamp(gz - iz, 0, 1);
  const h = W.heights, a = h[iz * N + ix], b = h[iz * N + ix + 1], c = h[(iz + 1) * N + ix], d = h[(iz + 1) * N + ix + 1];
  return (fx + fz <= 1) ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
}
const MAXDIG = 28;
const _dc = new THREE.Color(), _dd = new THREE.Color();
function veinAt(k, x, y, z) { return W.noise.n3(x * 0.045 + RK.indexOf(k) * 17.3, y * 0.08, z * 0.045); }
// carve a smooth bowl into the heightfield; returns m³ removed
function digAt(cx, cz, r, depth) {
  if (!W.heights) return 0;
  const N = W.N, st = W.step, half = W.S / 2, H = W.heights, H0 = W.H0, geo = W.terrain.geometry;
  const pos = geo.attributes.position.array, nrm = geo.attributes.normal.array, col = geo.attributes.color.array;
  const i0 = Math.max(1, Math.floor((cx - r + half) / st)), i1 = Math.min(N - 2, Math.ceil((cx + r + half) / st));
  const j0 = Math.max(1, Math.floor((cz - r + half) / st)), j1 = Math.min(N - 2, Math.ceil((cz + r + half) / st));
  let vol = 0;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const x = -half + i * st, z = -half + j * st, d = Math.hypot(x - cx, z - cz) / r; if (d >= 1) continue;
    const f = (1 - d * d), idx = j * N + i, nh = Math.max(H[idx] - depth * f * f, H0[idx] - MAXDIG);
    vol += H[idx] - nh; H[idx] = nh; pos[idx * 3 + 1] = nh;
  }
  if (vol <= 0) return 0;
  const P_ = W.def.pal; const dark = _dd.set(P_.dark);
  for (let j = j0 - 1; j <= j1 + 1; j++) for (let i = i0 - 1; i <= i1 + 1; i++) {
    const idx = j * N + i;
    let nx = H[idx - 1] - H[idx + 1], ny = 2 * st, nz = H[idx - N] - H[idx + N]; const l = Math.hypot(nx, ny, nz); nrm[idx * 3] = nx / l; nrm[idx * 3 + 1] = ny / l; nrm[idx * 3 + 2] = nz / l;
    const dug = clamp((H0[idx] - H[idx]) / 1.6, 0, 1); if (dug <= 0) continue;
    const x = -half + i * st, z = -half + j * st, y = H[idx];
    _dc.setRGB(W.col0[idx * 3], W.col0[idx * 3 + 1], W.col0[idx * 3 + 2]).lerp(dark, dug * 0.55);
    for (const k in W.def.weights) { const v = veinAt(k, x, y, z); if (v > 0.32) { _dc.lerp(_dd.set(RES[k].hex), clamp((v - 0.32) * 4, 0, 0.7) * dug); dark.set(P_.dark); } }
    col[idx * 3] = _dc.r; col[idx * 3 + 1] = _dc.g; col[idx * 3 + 2] = _dc.b;
  }
  const a = j0 - 1, b = j1 + 1; W.dirty = W.dirty ? [Math.min(W.dirty[0], a), Math.max(W.dirty[1], b)] : [a, b];
  return vol * st * st;
}
function flushTerrain() {
  if (!W.dirty || !W.terrain) return; const N = W.N, g = W.terrain.geometry, [a, b] = W.dirty;
  for (const k of ['position', 'normal', 'color']) { const at = g.attributes[k]; at.clearUpdateRanges(); at.addUpdateRange(a * N * 3, (b - a + 1) * N * 3); at.needsUpdate = true; }
  W.dirty = null;
}
// ore comes out of the rock you dig; rarer minerals sit deeper and in veins
function oreFromDig(pt, n, vol) {
  W.oreAcc += vol * 0.16;
  while (W.oreAcc >= 1) {
    W.oreAcc -= 1;
    const N = W.N, half = W.S / 2, i = clamp(Math.round(pt.x + half), 0, N - 1), j = clamp(Math.round(pt.z + half), 0, N - 1), depth = W.H0[j * N + i] - W.heights[j * N + i];
    let tot = 0; const w = {};
    for (const k in W.def.weights) { const v = veinAt(k, pt.x, pt.y, pt.z); w[k] = W.def.weights[k] * (1 + depth * 0.12 * (RES[k].tier - 1)) * (v > 0.32 ? 6 : 1); tot += w[k]; }
    let r = Math.random() * tot, pick = Object.keys(w)[0]; for (const k in w) { r -= w[k]; if (r <= 0) { pick = k; break; } }
    spawnChunk(pick, pt, n);
  }
}
const hotIdx = { i: 0 };
function addHot(p, r, I) { const k = hotIdx.i++ % 8; TRI.uHot.value[k].set(p.x, p.y, p.z, r); TRI.uHotI.value[k] = I; return k; }
function terrainNormal(x, z, out) { const e = 0.6; return out.set(getH(x - e, z) - getH(x + e, z), 2 * e, getH(x, z - e) - getH(x, z + e)).normalize(); }

function disposeWorld() {
  if (!W.root) return;
  surf.remove(W.root);
  W.root.traverse(o => { if (o.geometry && o.userData.own) o.geometry.dispose(); });
  W.root = null;
}

function buildAsteroid(def0, site = S.site || { seed: 0 }) {
  disposeWorld();
  const def = Object.assign({}, def0, { seed: def0.seed + (site.seed || 0) * 7919 }, site.tag === 'rich' ? { weights: Object.fromEntries(Object.entries(def0.weights).map(([k, w]) => [k, w * (RES[k].tier >= 2 ? 2.2 : 0.8)])), deposits: def0.deposits + 15 } : {}, site.tag === 'caves' ? { caves: def0.caves + 2, relief: def0.relief * 1.2 } : {}, site.tag === 'flat' ? { relief: def0.relief * 0.55, ridge: def0.ridge * 0.5, boulders: def0.boulders * 0.6 } : {});
  W.def = def; W.noise = new Perlin(def.seed); W.limit = def.limit;
  const rng = mulberry32(def.seed * 7 + 1);
  const root = new THREE.Group(); W.root = root;
  W.craters = []; W.caves = []; W.deposits = []; W.colliders = []; W.chunks = [];
  // craters
  for (let i = 0; i < def.craters; i++) {
    const r = 5 + Math.pow(rng(), 2.2) * 46, a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * W.limit * 1.15;
    const x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.hypot(x, z) - r < 30) continue;
    W.craters.push({ x, z, r, depth: r * (0.16 + rng() * 0.12), rim: r * (0.04 + rng() * 0.04) });
  }
  W.padH = baseH(0, 0);
  // caves
  for (let i = 0; i < def.caves; i++) {
    for (let t = 0; t < 20; t++) {
      const a = rng() * Math.PI * 2, d = 55 + rng() * (W.limit - 80), x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (W.caves.some(c => Math.hypot(c.x - x, c.z - z) < 50)) continue;
      const R = 9 + rng() * 5, oa = Math.atan2(-z, -x) + (rng() - .5) * 1.6; // opening roughly faces the ship
      W.caves.push({ x, z, R, floor: baseH(x, z) - 0.6, ox: Math.cos(oa), oz: Math.sin(oa) }); break;
    }
  }
  // terrain grid
  const N = W.N, SZ = W.S, st = W.step, n = W.noise;
  const H = new Float32Array(N * N); W.heights = H;
  const pos = new Float32Array(N * N * 3);
  for (let iz = 0; iz < N; iz++) for (let ix = 0; ix < N; ix++) {
    const x = -SZ / 2 + ix * st, z = -SZ / 2 + iz * st, h = heightRaw(x, z), i = iz * N + ix;
    H[i] = h; pos[i * 3] = x; pos[i * 3 + 1] = h; pos[i * 3 + 2] = z;
  }
  const idx = new Uint32Array((N - 1) * (N - 1) * 6); let k = 0;
  for (let iz = 0; iz < N - 1; iz++) for (let ix = 0; ix < N - 1; ix++) {
    const a = iz * N + ix, b = a + 1, c = a + N, d = c + 1;
    idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
  const nrm = g.attributes.normal.array, col = new Float32Array(N * N * 3);
  const P = def.pal, cb = new THREE.Color(P.base), cd = new THREE.Color(P.dark), cl = new THREE.Color(P.light), cu = new THREE.Color(P.dust), cs = new THREE.Color(P.stain), c = new THREE.Color();
  for (let i = 0; i < N * N; i++) {
    const x = pos[i * 3], z = pos[i * 3 + 2], ny = nrm[i * 3 + 1], slope = 1 - ny;
    const m1 = n.fbm(x * 0.02, 4.4, z * 0.02, 3) * 0.5 + 0.5, m2 = n.fbm(x * 0.09, 7.7, z * 0.09, 2) * 0.5 + 0.5, m3 = n.fbm(x * 0.03, 1.1, z * 0.03, 3) * 0.5 + 0.5;
    c.copy(cb).lerp(cl, sstep(0.45, 0.78, m1) * 0.55);
    c.lerp(cu, sstep(0.12, 0.0, slope) * 0.4 * m2);
    c.lerp(cs, sstep(0.6, 0.78, m3) * 0.45);
    c.lerp(cd, sstep(0.12, 0.5, slope) * 0.8);
    const v = 0.9 + (m2 - 0.5) * 0.25; col[i * 3] = c.r * v; col[i * 3 + 1] = c.g * v; col[i * 3 + 2] = c.b * v;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeBoundingSphere();
  W.H0 = H.slice(); W.col0 = col.slice(); W.oreAcc = 0; W.dirty = null;
  for (const k of ['position', 'normal', 'color']) g.attributes[k].setUsage(THREE.DynamicDrawUsage);
  const terrain = new THREE.Mesh(g, terrainMat); terrain.receiveShadow = true; terrain.castShadow = true; terrain.userData.own = true; root.add(terrain); W.terrain = terrain;

  rockMat.color.set(P.rock); caveMat.color.set(P.rock);

  // landing pad + ship
  W.shipPos.set(0, W.padH, 0);
  const shipEx = buildShipExterior(); shipEx.position.copy(W.shipPos); root.add(shipEx); W.shipEx = shipEx;
  for (const [x, z, r, t] of [[0, -4.5, 3.2, 8], [0, 0, 3.4, 8], [0, 4.2, 3.0, 8], [-4.3, 1.5, 1.9, 5], [4.3, 1.5, 1.9, 5], [-3.4, 6.3, 1.4, 5], [3.4, 6.3, 1.4, 5]]) W.colliders.push({ x, z, r, top: W.padH + t, solid: true });

  // caves
  W.caves.forEach((cv, ci) => {
    let sg = new THREE.SphereGeometry(cv.R, 72, 44); sg.deleteAttribute('uv'); sg.deleteAttribute('normal'); sg = mergeVertices(sg);
    const p = sg.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const u = v.clone().normalize(); const d = 1 + n.fbm(u.x * 2 + ci, u.y * 2, u.z * 2, 4) * 0.35 + n.n3(u.x * 7, u.y * 7, u.z * 7) * 0.05; v.multiplyScalar(d); p.setXYZ(i, v.x, v.y, v.z); }
    const ix = sg.index.array, keep = [], a = new THREE.Vector3(), b = new THREE.Vector3(), cc = new THREE.Vector3();
    for (let i = 0; i < ix.length; i += 3) {
      a.fromBufferAttribute(p, ix[i]); b.fromBufferAttribute(p, ix[i + 1]); cc.fromBufferAttribute(p, ix[i + 2]);
      const m = a.add(b).add(cc).multiplyScalar(1 / 3); const hl = Math.hypot(m.x, m.z) || 1;
      const open = (m.x * cv.ox + m.z * cv.oz) / hl > 0.72 && m.y < cv.R * 0.55;
      if (!open && m.y > -cv.R * 0.3) keep.push(ix[i], ix[i + 1], ix[i + 2]);
    }
    sg.setIndex(keep); sg.computeVertexNormals();
    const mesh = new THREE.Mesh(sg, caveMat); mesh.position.set(cv.x, cv.floor + cv.R * 0.22, cv.z); mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.own = true; root.add(mesh);
    cv.cy = mesh.position.y;
  });

  // boulders (instanced)
  const per = Math.ceil(def.boulders / boulderGeos.length), dummy = new THREE.Object3D(), bc = new THREE.Color();
  boulderGeos.forEach((bg, gi) => {
    const im = new THREE.InstancedMesh(bg, rockMat, per); im.castShadow = true; im.receiveShadow = true; let cnt = 0;
    for (let i = 0; i < per; i++) {
      let x, z, tries = 0;
      do { const a = rng() * Math.PI * 2, d = 22 + Math.sqrt(rng()) * (W.limit + 40); x = Math.cos(a) * d; z = Math.sin(a) * d; tries++; }
      while (tries < 8 && W.caves.some(c => Math.hypot(c.x - x, c.z - z) < c.R + 3));
      if (rng() < 0.35 && W.craters.length) { const cr = W.craters[Math.floor(rng() * W.craters.length)]; const a = rng() * Math.PI * 2, d = cr.r * (0.9 + rng() * 0.5); x = cr.x + Math.cos(a) * d; z = cr.z + Math.sin(a) * d; }
      if (Math.hypot(x, z) < 22) continue;
      const s = 0.2 + Math.pow(rng(), 3.2) * 5.5, y = getH(x, z) - s * 0.28;
      dummy.position.set(x, y, z); dummy.rotation.set(rng() * 0.6, rng() * 6.28, rng() * 0.6); dummy.scale.set(s * (0.8 + rng() * 0.5), s * (0.7 + rng() * 0.5), s * (0.8 + rng() * 0.5)); dummy.updateMatrix();
      im.setMatrixAt(cnt, dummy.matrix); bc.setScalar(0.75 + rng() * 0.5); im.setColorAt(cnt, bc); cnt++;
      if (s > 0.7) W.colliders.push({ x, z, r: s * 0.95, top: y + s * 0.75 });
    }
    im.count = cnt; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere(); root.add(im);
  });
  // arches & spires
  for (let i = 0; i < def.arches; i++) {
    const a = rng() * Math.PI * 2, d = 45 + rng() * (W.limit - 60), x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (W.caves.some(c => Math.hypot(c.x - x, c.z - z) < c.R + 14)) continue;
    const R = 6 + rng() * 6, tube = 1.4 + rng() * 1.1;
    let tg = new THREE.TorusGeometry(R, tube, 18, 72, Math.PI); tg.deleteAttribute('uv'); tg.deleteAttribute('normal'); tg = mergeVertices(tg);
    const p = tg.attributes.position, v = new THREE.Vector3();
    for (let j = 0; j < p.count; j++) { v.fromBufferAttribute(p, j); const s = 0.35 * tube; v.x += n.n3(v.x * 0.35, v.y * 0.35, v.z * 0.35 + i) * s * 2; v.y += n.n3(v.x * 0.35 + 5, v.y * 0.35, v.z * 0.35) * s; v.z += n.n3(v.x * 0.35, v.y * 0.35 + 9, v.z * 0.35) * s * 2; p.setXYZ(j, v.x, v.y, v.z); }
    tg.computeVertexNormals();
    const m = new THREE.Mesh(tg, rockMat); const ry = rng() * Math.PI; m.rotation.y = ry; m.position.set(x, getH(x, z) - 1.2, z); m.castShadow = m.receiveShadow = true; m.userData.own = true; root.add(m);
    for (const sx of [-1, 1]) { const fx = x + Math.cos(ry) * R * sx, fz = z - Math.sin(ry) * R * sx; W.colliders.push({ x: fx, z: fz, r: tube * 1.3, top: getH(fx, fz) + R * 0.5 }); }
    // spire
    const sa = rng() * 6.28, sx2 = x + Math.cos(sa) * (R + 8), sz2 = z + Math.sin(sa) * (R + 8), sh = 5 + rng() * 9;
    const sp = new THREE.Mesh(rockGeos[i % rockGeos.length], rockMat); sp.scale.set(1.6 + rng(), sh, 1.6 + rng()); sp.position.set(sx2, getH(sx2, sz2) + sh * 0.25, sz2); sp.rotation.y = rng() * 6; sp.castShadow = sp.receiveShadow = true; root.add(sp);
    W.colliders.push({ x: sx2, z: sz2, r: 2.2, top: sp.position.y + sh * 0.6 });
  }
  // deposits
  const weights = def.weights;
  const pick = (distF, caveBoost) => {
    let tot = 0; const w = {};
    for (const kk in weights) { w[kk] = weights[kk] * (1 + distF * Math.sqrt(RES[kk].value / 14) * 0.5) * (caveBoost ? (RES[kk].glow ? 6 : 1) : 1); tot += w[kk]; }
    let r = rng() * tot; for (const kk in w) { r -= w[kk]; if (r <= 0) return kk; } return Object.keys(w)[0];
  };
  for (let i = 0; i < def.deposits; i++) {
    const a = rng() * Math.PI * 2, d = 28 + Math.sqrt(rng()) * (W.limit - 30);
    let x = Math.cos(a) * d, z = Math.sin(a) * d;
    const type = pick(d / W.limit, false);
    if (RES[type].glow && W.craters.length && rng() < 0.5) { const cr = W.craters[Math.floor(rng() * W.craters.length)]; if (Math.hypot(cr.x, cr.z) > 35) { x = cr.x + (rng() - .5) * cr.r * 0.6; z = cr.z + (rng() - .5) * cr.r * 0.6; } }
    if (W.caves.some(c => Math.hypot(c.x - x, c.z - z) < c.R + 2)) continue;
    addDeposit(type, x, z, 0.75 + rng() * 0.75 * (RES[type].glow ? 0.7 : 1), rng() < 0.28, rng);
  }
  W.caves.forEach((cv, ci) => {
    const cnt = 3 + Math.floor(rng() * 3);
    for (let j = 0; j < cnt; j++) { const a = rng() * Math.PI * 2, d = rng() * cv.R * 0.55; addDeposit(pick(1, true), cv.x + Math.cos(a) * d, cv.z + Math.sin(a) * d, 0.8 + rng() * 0.5, false, rng, cv); }
    const l = caveLights[ci]; if (l) { const best = W.deposits.filter(dd => dd.inCave === cv)[0]; l.color.set(best ? RES[best.type].hex : '#88ccff'); l.position.set(cv.x, cv.floor + cv.R * 0.7, cv.z); l.intensity = 30; l.distance = cv.R * 2.4; }
  });
  for (let i = W.caves.length; i < caveLights.length; i++) caveLights[i].intensity = 0;

  // distant asteroids
  for (let i = 0; i < 14; i++) {
    const a = rng() * Math.PI * 2, el = 0.05 + rng() * 0.35, d = 1400 + rng() * 1800;
    const m = new THREE.Mesh(rockGeos[i % rockGeos.length], rockMat); const s = 8 + rng() * 40;
    m.scale.setScalar(s); m.position.set(Math.cos(a) * Math.cos(el) * d, Math.sin(el) * d, Math.sin(a) * Math.cos(el) * d); m.rotation.set(rng() * 6, rng() * 6, 0); m.userData.spin = (rng() - .5) * 0.05; m.userData.distant = true;
    root.add(m);
  }
  surf.add(root);

  // sky/planet/lighting
  const sd = new THREE.Vector3(...def.sunDir).normalize();
  skyUniforms.uSun.value.copy(sd); skyUniforms.uA.value.set(def.sky.a); skyUniforms.uB.value.set(def.sky.b); skyUniforms.uSunCol.value.set(def.sky.sun); skyUniforms.uSeed.value = def.seed % 97;
  const pd = new THREE.Vector3(...def.planet.dir).normalize();
  planetUniforms.uSun.value.copy(sd); planetUniforms.uC1.value.set(def.planet.c1); planetUniforms.uC2.value.set(def.planet.c2); planetUniforms.uC3.value.set(def.planet.c3); planetUniforms.uAtm.value.set(def.planet.atm); planetUniforms.uType.value = def.planet.type;
  for (const sk of [surfSky, shipSky]) { sk.rings.visible = def.planet.rings; sk.planet.userData.dir = pd; } shipSky.planet.userData.dir = new THREE.Vector3(-1, 0.16, 0.12).normalize(); sizeEarth();
  sun.color.set(def.sky.sun); W.sunDir = sd;
  planetShine.color.set(def.planet.atm); planetShine.position.copy(pd).multiplyScalar(100); planetShine.intensity = 0.3;
  hemi.color.set(def.sky.b).multiplyScalar(0.6); hemi.groundColor.set(def.pal.dark);
  dustPts.material.uniforms.uCol.value.set(def.pal.light);
  vmSun.color.set(def.sky.sun);
  buildEnv(def);
  for (const d of dustPool) d.sprite.material.color.set(def.pal.dust);
  // reset effects
  chunks.forEach(c => { c.mesh.visible = false; c.active = false; });
  spawnFinds(mulberry32(def.seed + 77));
}

function sizeEarth() { const k = 0.42 + Math.min(1, (S.day - 1) / 89) * 1.25; for (const sk of [surfSky, shipSky]) sk.planet.scale.setScalar(k); }
// ================================================================ DEPOSITS
const wpCoreGeo = new THREE.IcosahedronGeometry(0.055, 1), wpRingGeo = new THREE.RingGeometry(0.085, 0.11, 32);
const wpCoreMat = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffc860, emissiveIntensity: 4 });
const wpRingMat = new THREE.MeshBasicMaterial({ color: 0xffc860, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
function placeWeak(d) {
  const p = d.body.geometry.attributes.position, v = new THREE.Vector3(); d.body.updateMatrix();
  let best = 0; for (let t = 0; t < 30; t++) { const i = Math.floor(Math.random() * p.count); v.fromBufferAttribute(p, i); if (v.y > 0.12 && i !== d.wpLocal) { best = i; break; } }
  d.wpLocal = best; v.fromBufferAttribute(p, best).applyMatrix4(d.body.matrix);
  d.wp.position.copy(v); d.wp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), v.clone().normalize()); d.wp.scale.setScalar(0.7 + d.size * 0.5);
}
function addDeposit(type, x, z, size, buried, rng, cave = null) {
  const R = RES[type], group = new THREE.Group();
  const geo = rockGeos[Math.floor(rng() * rockGeos.length)];
  const body = new THREE.Mesh(geo, rockMat);
  body.scale.set(size * (1 + rng() * 0.4), size * (0.75 + rng() * 0.3), size * (1 + rng() * 0.4)); body.rotation.y = rng() * 6.28;
  body.castShadow = body.receiveShadow = true; body.updateMatrix();
  const parts = [], pAttr = geo.attributes.position, v = new THREE.Vector3(), nn = new THREE.Vector3(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4(), sc = new THREE.Vector3();
  const count = R.glow ? 7 + Math.floor(rng() * 6) : 10 + Math.floor(rng() * 8);
  for (let i = 0; i < count; i++) {
    let vi, tries = 0; do { vi = Math.floor(rng() * pAttr.count); v.fromBufferAttribute(pAttr, vi); tries++; } while (v.y < -0.1 && tries < 10);
    v.applyMatrix4(body.matrix); nn.copy(v).normalize();
    if (R.glow) {
      nn.x += (rng() - .5) * 0.6; nn.z += (rng() - .5) * 0.6; nn.y += 0.4; nn.normalize();
      q.setFromUnitVectors(up, nn); const w = (0.06 + rng() * 0.08) * size, h = (0.25 + rng() * 0.45) * size;
      sc.set(w, h, w); m4.compose(v.clone().addScaledVector(nn, -0.12 * size), q, sc);
      const cg = crystalGeo.clone(); cg.applyMatrix4(m4); parts.push(cg);
    } else {
      const s = (0.1 + rng() * 0.16) * size; q.setFromEuler(new THREE.Euler(rng() * 6, rng() * 6, rng() * 6)); sc.set(s, s * (0.7 + rng() * 0.4), s);
      m4.compose(v.clone().multiplyScalar(0.97), q, sc);
      const ng = nuggetGeos[i % 3].clone(); ng.applyMatrix4(m4); parts.push(ng);
    }
  }
  const og = mergeGeometries(parts); parts.forEach(p => p.dispose());
  const ore = new THREE.Mesh(og, oreMats[type]); ore.castShadow = true; ore.userData.own = true;
  group.add(body, ore);
  const yb = getH(x, z);
  const y = yb - (buried ? size * 0.55 : size * 0.2);
  group.position.set(x, y, z);
  W.root.add(group);
  const hp = 9 * size * (0.8 + R.hard * 0.2);
  const d = { group, body, ore, type, size, hp, maxHp: hp, yield: Math.max(2, Math.round(2 + size * 3.5 * (R.glow ? 0.8 : 1))), released: 0, x, y, z, r: size * 1.15, buried, revealed: buried ? 0 : 0, shake: 0, base: body.scale.clone(), alive: true, glow: !!R.glow, inCave: cave };
  body.userData.dep = d; ore.userData.dep = d;
  const wp = new THREE.Group(); wp.add(new THREE.Mesh(wpCoreGeo, wpCoreMat), new THREE.Mesh(wpRingGeo, wpRingMat)); group.add(wp); d.wp = wp; d.wpStage = 0; d.wpLocal = -1; placeWeak(d);
  d.col = { x, z, r: size * 1.05, top: y + size * 0.65, dep: d };
  W.colliders.push(d.col);
  W.deposits.push(d);
  return d;
}

// ================================================================ SHIP EXTERIOR
const hullTex = canvasTex(1024, 512, (x) => {
  const r = mulberry32(77); x.fillStyle = '#bfc3c8'; x.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 280; i++) { const w = 30 + r() * 170, h = 20 + r() * 90, px = r() * 1024, py = r() * 512, l = r() > 0.5; x.fillStyle = l ? `rgba(255,255,255,${0.04 + r() * 0.07})` : `rgba(20,24,30,${0.04 + r() * 0.07})`; x.fillRect(px, py, w, h); x.strokeStyle = 'rgba(30,34,40,0.6)'; x.lineWidth = 1.6; x.strokeRect(px + .5, py + .5, w, h); }
  x.fillStyle = 'rgba(40,44,50,.55)'; for (let i = 0; i < 1600; i++) x.fillRect(r() * 1024, r() * 512, 2, 2);
  x.fillStyle = '#d9822b'; x.fillRect(0, 300, 1024, 26); x.fillStyle = '#2a2d33'; x.fillRect(0, 330, 1024, 8);
  for (let i = 0; i < 18; i++) { x.fillStyle = i % 2 ? '#e0b030' : '#22252a'; x.beginPath(); x.moveTo(640 + i * 16, 60); x.lineTo(656 + i * 16, 60); x.lineTo(686 + i * 16, 92); x.lineTo(670 + i * 16, 92); x.fill(); }
  for (let i = 0; i < 70; i++) { const cx = r() * 1024, cy = r() * 512, rad = 20 + r() * 80; const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad); g.addColorStop(0, `rgba(70,55,40,${0.1 + r() * 0.15})`); g.addColorStop(1, 'rgba(70,55,40,0)'); x.fillStyle = g; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2); }
  const gr = x.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0.6, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(50,40,30,.35)'); x.fillStyle = gr; x.fillRect(0, 0, 1024, 512);
  x.fillStyle = '#23272d'; x.font = '700 58px Rajdhani, sans-serif'; x.fillText('DSM-04  KESTREL', 60, 285); x.font = '700 22px Rajdhani, sans-serif'; x.fillText('DEEP SPACE MINING CORP.  ·  HULL 7731', 62, 372); x.fillText('NO STEP', 820, 140);
});
const shipNav = [];
function buildShipExterior() {
  shipNav.length = 0;
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ map: hullTex, bumpMap: hullTex, bumpScale: 1.4, metalness: 0.55, roughness: 0.42 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2d33, metalness: 0.85, roughness: 0.35 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x0b1622, metalness: 1, roughness: 0.04, envMapIntensity: 2.5, emissive: 0x0a2a3a, emissiveIntensity: 0.6 });
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const hull = add(new THREE.CapsuleGeometry(2.6, 9, 12, 40), hullMat, 0, 4.3, 0, Math.PI / 2); hull.scale.set(1.25, 1, 0.82);
  add(new RoundedBoxGeometry(1.6, 1.0, 8.5, 3, 0.3), hullMat, 0, 6.6, 0.4);
  const canopy = add(new THREE.SphereGeometry(1.5, 32, 16), glass, 0, 5.5, -6.0); canopy.scale.set(1.05, 0.6, 1.35);
  add(new RoundedBoxGeometry(9.6, 0.32, 3.4, 2, 0.12), hullMat, 0, 3.6, 2.2);
  for (const sx of [-1, 1]) {
    add(new THREE.CylinderGeometry(1.0, 1.2, 4.2, 28), dark, sx * 3.4, 3.7, 6.3, Math.PI / 2);
    const nz = add(new THREE.CylinderGeometry(1.25, 0.95, 1.0, 28, 1, true), dark, sx * 3.4, 3.7, 8.8, Math.PI / 2); nz.material = dark.clone(); nz.material.side = THREE.DoubleSide;
    const glow = add(new THREE.CircleGeometry(0.92, 28), new THREE.MeshStandardMaterial({ color: 0, emissive: 0x58b8ff, emissiveIntensity: 1.6 }), sx * 3.4, 3.7, 8.45); glow.rotation.y = 0;
    add(new RoundedBoxGeometry(0.4, 2.2, 2.4, 2, 0.1), hullMat, sx * 4.8, 4.6, 3.0, 0, 0, sx * 0.25);
    const nl = add(new THREE.SphereGeometry(0.12, 12, 8), new THREE.MeshStandardMaterial({ color: 0, emissive: sx < 0 ? 0xff2a2a : 0x2aff6a, emissiveIntensity: 4 }), sx * 4.8, 3.6, 3.8); shipNav.push(nl);
    for (const sz of [-4.5, 4.3]) {
      const lx = sx * 2.9, lz = sz;
      add(new THREE.CylinderGeometry(0.12, 0.16, 3.4, 10), dark, lx, 1.8, lz, sz < 0 ? 0.25 : -0.25, 0, sx * -0.25);
      add(new THREE.CylinderGeometry(0.55, 0.7, 0.2, 18), dark, lx + sx * 0.4, 0.1, lz + (sz < 0 ? -0.4 : 0.4));
    }
    const fl = new THREE.SpotLight(0xffe4b8, 90, 40, 0.75, 0.6, 1.6); fl.position.set(sx * 4, 3.2, 1); fl.target.position.set(sx * 9, 0, 8); g.add(fl, fl.target);
  }
  // ramp + hatch
  const ramp = add(new THREE.BoxGeometry(2.2, 0.14, 4.6), hullMat, 0, 1.2, 8.15, 0.51);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.08, 0.22, 4.6), dark, sx * 1.12, 1.25, 8.15, 0.51);
  add(new THREE.PlaneGeometry(1.9, 1.7), new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffd6a0, emissiveIntensity: 2.2 }), 0, 3.0, 6.35);
  const hatchL = new THREE.SpotLight(0xffd6a0, 40, 18, 0.6, 0.8, 1.5); hatchL.position.set(0, 3.2, 6.2); hatchL.target.position.set(0, 0, 11); g.add(hatchL, hatchL.target);
  // antenna + greebles
  add(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8), dark, 1.2, 7.6, -1.5);
  const dish = add(new THREE.SphereGeometry(0.7, 24, 10, 0, Math.PI * 2, 0, 1.1), new THREE.MeshStandardMaterial({ color: 0xd8dcdf, metalness: 0.5, roughness: 0.4, side: THREE.DoubleSide }), 1.2, 8.4, -1.5, -0.6);
  const strobe = add(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffffff, emissiveIntensity: 0 }), -0.5, 7.2, 3.5); shipNav.push(strobe);
  const r = mulberry32(9);
  for (let i = 0; i < 34; i++) add(new THREE.BoxGeometry(0.2 + r() * 0.7, 0.12 + r() * 0.3, 0.2 + r() * 0.9), r() > 0.5 ? dark : hullMat, (r() - .5) * 1.6, 7.1 + r() * 0.15, -3 + r() * 7);
  // landing pad decal ring
  const pad = new THREE.Mesh(new THREE.RingGeometry(9.5, 10.2, 64), new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffa040, emissiveIntensity: 0.7, transparent: true, opacity: 0.55 })); pad.rotation.x = -Math.PI / 2; pad.position.y = 0.06; g.add(pad);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const b = add(new THREE.CylinderGeometry(0.12, 0.15, 0.3, 10), new THREE.MeshStandardMaterial({ color: 0x111, emissive: 0xffa040, emissiveIntensity: 2.5 }), Math.cos(a) * 11, 0.15, Math.sin(a) * 11); shipNav.push(b); b.userData.beacon = i; }
  return g;
}

// ================================================================ VIEW MODEL (first-person equipment)
const vmSun = new THREE.DirectionalLight(0xffffff, 3.6); viewScene.add(vmSun);
const vmHemi = new THREE.HemisphereLight(0x8090b0, 0x30261e, 0.35); viewScene.add(vmHemi);
const vmFill = new THREE.DirectionalLight(0x9fb8ff, 0.55); vmFill.position.set(-1, 0.4, 0.6); viewScene.add(vmFill);
const vmMuzzle = new THREE.PointLight(0xff6a2a, 0, 1.5, 2); viewScene.add(vmMuzzle);

// --- surface textures for equipment
const wearTex = canvasTex(256, 256, (x) => {
  const r = mulberry32(11), id = x.createImageData(256, 256);
  for (let i = 0; i < 65536; i++) { const v = 140 + (r() - .5) * 46; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; }
  x.putImageData(id, 0, 0);
  for (let i = 0; i < 40; i++) { const cx = r() * 256, cy = r() * 256, rad = 10 + r() * 40, g = x.createRadialGradient(cx, cy, 0, cx, cy, rad); const c = r() > .5 ? '220,220,220' : '70,70,70'; g.addColorStop(0, `rgba(${c},.35)`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }
  for (let i = 0; i < 260; i++) { const c = r() > .4 ? 235 : 40; x.strokeStyle = `rgba(${c},${c},${c},${0.15 + r() * 0.35})`; x.lineWidth = 0.4 + r() * 0.9; x.beginPath(); const sx = r() * 256, sy = r() * 256, a = r() * 6.28, l = 3 + r() * 26; x.moveTo(sx, sy); x.lineTo(sx + Math.cos(a) * l, sy + Math.sin(a) * l); x.stroke(); }
}, false);
wearTex.repeat.set(4, 4);
const brushedTex = canvasTex(256, 256, (x) => {
  const r = mulberry32(12); x.fillStyle = '#8a8a8a'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) { const c = r() > .5 ? 255 : 0; x.fillStyle = `rgba(${c},${c},${c},${0.03 + r() * 0.09})`; x.fillRect(r() * 256 - 128, r() * 256, 256 + r() * 128, 0.5 + r() * 1.2); }
}, false);
brushedTex.repeat.set(6, 6);
const fabricTex = canvasTex(256, 256, (x) => {
  x.fillStyle = '#9a9a9a'; x.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) for (let i = 0; i < 256; i += 6) { x.fillStyle = ((i / 6 + y / 3) % 2) ? 'rgba(0,0,0,.16)' : 'rgba(255,255,255,.1)'; x.fillRect(i, y, 6, 2); }
  x.strokeStyle = 'rgba(20,20,20,.55)'; x.lineWidth = 2; for (const p of [64, 192]) { x.beginPath(); x.moveTo(0, p); x.lineTo(256, p); x.stroke(); x.setLineDash([3, 3]); x.strokeStyle = 'rgba(230,230,230,.35)'; x.beginPath(); x.moveTo(0, p + 4); x.lineTo(256, p + 4); x.stroke(); x.setLineDash([]); x.strokeStyle = 'rgba(20,20,20,.55)'; }
}, false);
fabricTex.repeat.set(3, 3);
const knurlTex = canvasTex(128, 128, (x) => {
  x.fillStyle = '#777'; x.fillRect(0, 0, 128, 128);
  for (let i = -128; i < 256; i += 8) { x.strokeStyle = 'rgba(0,0,0,.5)'; x.lineWidth = 2; x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 128, 128); x.stroke(); x.beginPath(); x.moveTo(i + 128, 0); x.lineTo(i, 128); x.stroke(); }
}, false);
knurlTex.repeat.set(5, 5);
const decalTex = canvasTex(512, 128, (x) => {
  x.clearRect(0, 0, 512, 128);
  x.fillStyle = 'rgba(235,235,225,.92)'; x.font = '700 58px Rajdhani, sans-serif'; x.fillText('HELIOS M-7', 10, 62);
  x.font = '600 20px Rajdhani, sans-serif'; x.fillStyle = 'rgba(235,235,225,.7)'; x.fillText('DSM INDUSTRIAL · CLASS IV MINING LASER', 12, 92);
  for (let i = 0; i < 10; i++) { x.fillStyle = i % 2 ? '#f0b020' : '#1b1d20'; x.beginPath(); x.moveTo(330 + i * 18, 0); x.lineTo(348 + i * 18, 0); x.lineTo(330 + i * 18, 30); x.lineTo(312 + i * 18, 30); x.fill(); }
});
const decalTex2 = canvasTex(512, 128, (x) => {
  x.clearRect(0, 0, 512, 128);
  x.fillStyle = 'rgba(20,22,26,.9)'; x.font = '700 60px Rajdhani, sans-serif'; x.fillText('GORGON-3', 10, 62);
  x.font = '600 20px Rajdhani, sans-serif'; x.fillText('CORE DRILL · 9000 RPM MAX', 12, 92);
});
const reticleTex = canvasTex(128, 128, (x) => {
  x.clearRect(0, 0, 128, 128); x.strokeStyle = '#fff'; x.lineWidth = 3;
  x.beginPath(); x.arc(64, 64, 34, 0, 7); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 64, 4, 0, 7); x.fill();
  for (const [a, b, c, d] of [[64, 14, 64, 26], [64, 102, 64, 114], [14, 64, 26, 64], [102, 64, 114, 64]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); }
});

const VMM = {
  paint: new THREE.MeshPhysicalMaterial({ color: 0xd9822b, metalness: 0.15, roughness: 0.45, roughnessMap: wearTex, clearcoat: 0.7, clearcoatRoughness: 0.28 }),
  gun: new THREE.MeshPhysicalMaterial({ color: 0x2c3038, metalness: 0.88, roughness: 0.4, roughnessMap: brushedTex, clearcoat: 0.25, clearcoatRoughness: 0.4 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x17191d, metalness: 0.55, roughness: 0.6, roughnessMap: wearTex }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xe2e6ec, metalness: 1, roughness: 0.08 }),
  steel: new THREE.MeshStandardMaterial({ color: 0xa2a8b0, metalness: 1, roughness: 0.3, roughnessMap: brushedTex }),
  copper: new THREE.MeshStandardMaterial({ color: 0xc87a45, metalness: 1, roughness: 0.24, emissive: 0xff4a10, emissiveIntensity: 0 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x1b1d20, metalness: 0, roughness: 0.92, bumpMap: knurlTex, bumpScale: 1.2 }),
  glove: new THREE.MeshStandardMaterial({ color: 0x4c525b, metalness: 0.02, roughness: 0.88, map: fabricTex, bumpMap: fabricTex, bumpScale: 1.6 }),
  pad: new THREE.MeshStandardMaterial({ color: 0x23262b, metalness: 0.1, roughness: 0.62, roughnessMap: wearTex }),
  armor: new THREE.MeshPhysicalMaterial({ color: 0xe8e6de, metalness: 0.08, roughness: 0.42, roughnessMap: wearTex, clearcoat: 0.45, clearcoatRoughness: 0.3, side: THREE.DoubleSide }),
  suit: new THREE.MeshStandardMaterial({ color: 0xd6d4cc, metalness: 0.02, roughness: 0.78, map: fabricTex, bumpMap: fabricTex, bumpScale: 1.2 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0xbfe6ff, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.28, clearcoat: 1, depthWrite: false }),
  cell: new THREE.MeshStandardMaterial({ color: 0, emissive: 0xff6a2a, emissiveIntensity: 3 }),
  lens: new THREE.MeshStandardMaterial({ color: 0, emissive: 0xff6a2a, emissiveIntensity: 2 }),
  led: new THREE.MeshStandardMaterial({ color: 0, emissive: 0x6affb0, emissiveIntensity: 2.5 }),
  vent: new THREE.MeshStandardMaterial({ color: 0x120804, emissive: 0xff5a10, emissiveIntensity: 0 }),
  decal: new THREE.MeshStandardMaterial({ map: decalTex, transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
  decal2: new THREE.MeshStandardMaterial({ map: decalTex2, transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
  reticle: new THREE.MeshBasicMaterial({ map: reticleTex, color: 0xff6a2a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
};
VMM.drillPaint = VMM.paint.clone(); VMM.drillPaint.color.set(0xd8b229);

const vmMesh = (p, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); p.add(m); return m; };
const capX = (r, len) => { const g = new THREE.CapsuleGeometry(r, len, 6, 14); g.rotateZ(Math.PI / 2); g.translate(-len / 2, 0, 0); return g; };
// side-profile shape → extruded along x (width), shape x axis = forward (-z)
const extX = (shape, depth, bev = 0.004, seg = 3) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: seg, curveSegments: 14 }); g.translate(0, 0, -depth / 2); g.rotateY(Math.PI / 2); g.computeVertexNormals(); return g; };
const rrect = (x0, y0, x1, y1, r) => { const s = new THREE.Shape(); s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r); s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1); s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0); return s; };
const rpath = (x0, y0, x1, y1, r) => { const s = new THREE.Path(); s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r); s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1); s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0); return s; };
const boltGeo = new THREE.CylinderGeometry(0.0028, 0.0028, 0.0025, 6);

// --- gloved hand. Local origin = centre of the grip it holds, grip axis = +y. Palm sits on +x, fingers wrap the front (-z) toward -x.
function makeHand() {
  const h = new THREE.Group();
  vmMesh(h, new RoundedBoxGeometry(0.024, 0.088, 0.07, 4, 0.011), VMM.glove, 0.027, 0, 0.008);
  vmMesh(h, new RoundedBoxGeometry(0.009, 0.068, 0.052, 3, 0.0045), VMM.armor, 0.041, 0.004, 0.01);
  vmMesh(h, new RoundedBoxGeometry(0.003, 0.05, 0.006, 2, 0.0012), VMM.paint, 0.0458, 0.004, -0.006);
  vmMesh(h, new RoundedBoxGeometry(0.013, 0.08, 0.015, 3, 0.006), VMM.pad, 0.033, 0, -0.024);
  for (const [y, z] of [[0.028, 0.03], [-0.02, 0.03]]) vmMesh(h, boltGeo, VMM.steel, 0.0465, y, z, 0, 0, Math.PI / 2);
  const fingers = [], fy = [0.029, 0.0095, -0.0105, -0.0295], fs = [1, 1.07, 1.0, 0.84], fr = [0.0097, 0.0102, 0.0097, 0.0087];
  for (let i = 0; i < 4; i++) {
    const L = [0.03 * fs[i], 0.021 * fs[i], 0.016 * fs[i]];
    const j1 = new THREE.Group(); j1.position.set(0.024, fy[i], -0.024); h.add(j1);
    vmMesh(j1, capX(fr[i], L[0]), VMM.glove);
    vmMesh(j1, new RoundedBoxGeometry(L[0] * 0.62, fr[i] * 1.3, 0.005, 2, 0.002), VMM.pad, -L[0] * 0.5, 0, -fr[i] * 0.9);
    const j2 = new THREE.Group(); j2.position.x = -L[0]; j1.add(j2); vmMesh(j2, capX(fr[i] * 0.95, L[1]), VMM.glove);
    vmMesh(j2, new RoundedBoxGeometry(L[1] * 0.55, fr[i] * 1.2, 0.004, 2, 0.0018), VMM.pad, -L[1] * 0.5, 0, -fr[i] * 0.88);
    const j3 = new THREE.Group(); j3.position.x = -L[1]; j2.add(j3); vmMesh(j3, capX(fr[i] * 0.9, L[2]), VMM.glove);
    vmMesh(j3, new THREE.SphereGeometry(fr[i] * 0.92, 12, 10), VMM.pad, -L[2] - fr[i] * 0.15, 0, 0);
    fingers.push([j1, j2, j3]);
  }
  const t1 = new THREE.Group(); t1.position.set(0.015, 0.036, 0.022); t1.rotation.set(0.2, 1.0, -0.45); h.add(t1);
  vmMesh(t1, capX(0.0115, 0.026), VMM.glove);
  vmMesh(t1, new RoundedBoxGeometry(0.016, 0.006, 0.012, 2, 0.0025), VMM.pad, -0.013, 0.009, 0);
  const t2 = new THREE.Group(); t2.position.x = -0.026; t1.add(t2); vmMesh(t2, capX(0.0105, 0.02), VMM.glove);
  vmMesh(t2, new THREE.SphereGeometry(0.0098, 12, 10), VMM.pad, -0.022, 0, 0);
  // wrist + forearm (local +y of 'arm' runs up the forearm toward the elbow)
  const arm = new THREE.Group(); arm.position.set(0.026, -0.05, 0.032); h.add(arm);
  arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.3, -0.48, 1).normalize());
  vmMesh(arm, new THREE.CylinderGeometry(0.035, 0.038, 0.034, 28), VMM.glove, 0, 0, 0);
  vmMesh(arm, new THREE.TorusGeometry(0.042, 0.0065, 12, 40), VMM.steel, 0, 0.024, 0, Math.PI / 2);
  vmMesh(arm, new THREE.CylinderGeometry(0.044, 0.044, 0.012, 28), VMM.dark, 0, 0.034, 0);
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; vmMesh(arm, boltGeo, VMM.chrome, Math.cos(a) * 0.0445, 0.034, Math.sin(a) * 0.0445, 0, -a, Math.PI / 2); }
  vmMesh(arm, new THREE.CylinderGeometry(0.047, 0.057, 0.34, 32), VMM.suit, 0, 0.21, 0);
  vmMesh(arm, new THREE.CylinderGeometry(0.0525, 0.0605, 0.17, 32, 1, true, Math.PI * 0.15, Math.PI * 1.15), VMM.armor, 0, 0.13, 0);
  vmMesh(arm, new THREE.CylinderGeometry(0.0535, 0.0535, 0.008, 32, 1, true, Math.PI * 0.15, Math.PI * 1.15), VMM.paint, 0, 0.055, 0);
  vmMesh(arm, new THREE.CylinderGeometry(0.06, 0.06, 0.006, 32, 1, true, Math.PI * 0.15, Math.PI * 1.15), VMM.paint, 0, 0.21, 0);
  vmMesh(arm, new RoundedBoxGeometry(0.026, 0.06, 0.01, 2, 0.003), VMM.dark, 0.0, 0.13, -0.059);
  vmMesh(arm, new THREE.BoxGeometry(0.006, 0.03, 0.002), VMM.led, 0.004, 0.13, -0.065);
  return { g: h, fingers, thumb: [t1, t2], arm };
}
function poseHand(H, curl, trig = 0, mirror = false) {
  H.fingers.forEach((f, i) => {
    const c = i === 0 && trig >= 0 ? 0.5 + trig * 0.32 : curl;
    f[0].rotation.y = 0.12 + c * 0.95; f[1].rotation.y = c * 1.45; f[2].rotation.y = c * 1.05;
  });
  H.thumb[1].rotation.y = 0.3 + curl * 0.45;
}

// --- HELIOS M-7 mining laser
function buildLaser() {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(-0.12, -0.035); s.lineTo(-0.12, 0.028); s.quadraticCurveTo(-0.12, 0.05, -0.096, 0.052); s.lineTo(0.11, 0.052);
  s.quadraticCurveTo(0.15, 0.052, 0.172, 0.04); s.lineTo(0.236, 0.03); s.lineTo(0.256, 0.012); s.lineTo(0.256, -0.022); s.lineTo(0.12, -0.036);
  s.lineTo(0.088, -0.05); s.lineTo(-0.03, -0.05); s.lineTo(-0.06, -0.036); s.lineTo(-0.12, -0.035);
  vmMesh(g, extX(s, 0.054, 0.007), VMM.gun);
  // side armour panels with vent slots
  const pan = rrect(-0.095, -0.024, 0.16, 0.041, 0.008);
  for (let k = 0; k < 5; k++) pan.holes.push(rpath(0.004 + k * 0.024, -0.006, 0.018 + k * 0.024, 0.028, 0.004));
  const panG = extX(pan, 0.004, 0.0018, 2);
  const panels = [];
  for (const sx of [-1, 1]) {
    const p = vmMesh(g, panG, VMM.paint, sx * 0.0375, 0, 0); p.userData.x0 = sx * 0.0375; p.userData.sx = sx; panels.push(p);
    vmMesh(g, new THREE.PlaneGeometry(0.12, 0.036), VMM.vent, sx * 0.0345, 0.011, -0.067, 0, sx * Math.PI / 2, 0);
    for (const [zz, yy] of [[0.085, 0.032], [0.085, -0.016], [-0.15, 0.032], [-0.15, -0.016]]) vmMesh(g, boltGeo, VMM.steel, sx * 0.0405, yy, zz, 0, 0, Math.PI / 2);
  }
  vmMesh(g, new THREE.PlaneGeometry(0.084, 0.021), VMM.decal, 0.0402, -0.013, 0.03, 0, Math.PI / 2, 0);
  // top rail + holo sight
  vmMesh(g, new THREE.BoxGeometry(0.022, 0.008, 0.19), VMM.steel, 0, 0.06, -0.015);
  for (let i = 0; i < 13; i++) vmMesh(g, new THREE.BoxGeometry(0.026, 0.0045, 0.006), VMM.gun, 0, 0.065, 0.07 - i * 0.014);
  const sight = new THREE.Group(); sight.position.set(0, 0.078, 0.02); g.add(sight);
  vmMesh(sight, new RoundedBoxGeometry(0.03, 0.012, 0.05, 2, 0.004), VMM.dark, 0, -0.004, 0);
  const hood = new THREE.Shape(); hood.moveTo(-0.017, -0.004); hood.lineTo(-0.017, 0.014); hood.quadraticCurveTo(0, 0.026, 0.017, 0.014); hood.lineTo(0.017, -0.004); hood.lineTo(0.013, -0.004); hood.lineTo(0.013, 0.012); hood.quadraticCurveTo(0, 0.021, -0.013, 0.012); hood.lineTo(-0.013, -0.004);
  const hg = new THREE.ExtrudeGeometry(hood, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0012, bevelSegments: 2 }); hg.translate(0, 0, -0.004);
  vmMesh(sight, hg, VMM.gun, 0, 0.004, -0.018);
  vmMesh(sight, new THREE.PlaneGeometry(0.024, 0.016), VMM.glass, 0, 0.011, -0.016);
  const ret = vmMesh(sight, new THREE.PlaneGeometry(0.016, 0.016), VMM.reticle, 0, 0.011, -0.0155);
  vmMesh(sight, new THREE.BoxGeometry(0.004, 0.004, 0.004), VMM.led, 0.013, 0.002, 0.02);
  // barrel assembly
  vmMesh(g, new THREE.CylinderGeometry(0.025, 0.028, 0.14, 32), VMM.gun, 0, 0.008, -0.325, Math.PI / 2);
  for (let i = 0; i < 7; i++) vmMesh(g, new THREE.CylinderGeometry(0.039, 0.039, 0.0032, 40), VMM.steel, 0, 0.008, -0.268 - i * 0.011, Math.PI / 2);
  const hel = []; for (let i = 0; i <= 120; i++) { const t = i / 120, a = t * Math.PI * 2 * 7; hel.push(new THREE.Vector3(Math.cos(a) * 0.0305, 0.008 + Math.sin(a) * 0.0305, -0.342 - t * 0.048)); }
  vmMesh(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hel), 240, 0.0028, 8), VMM.copper);
  vmMesh(g, new THREE.CylinderGeometry(0.033, 0.028, 0.03, 32), VMM.gun, 0, 0.008, -0.405, Math.PI / 2);
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + Math.PI / 2; const p = new THREE.Group(); p.position.set(0, 0.008, -0.42); p.rotation.z = a; g.add(p); vmMesh(p, new RoundedBoxGeometry(0.009, 0.012, 0.042, 2, 0.003), VMM.paint, 0, 0.031, -0.006); vmMesh(p, new THREE.BoxGeometry(0.004, 0.004, 0.012), VMM.lens, 0, 0.025, -0.024); }
  vmMesh(g, new THREE.TorusGeometry(0.02, 0.0045, 12, 32), VMM.lens, 0, 0.008, -0.421);
  const lens = vmMesh(g, new THREE.SphereGeometry(0.016, 24, 12), VMM.lens, 0, 0.008, -0.42); lens.scale.z = 0.45;
  // energy cell (right side) — glowing core shows remaining charge
  const cell = new THREE.Group(); cell.position.set(0.052, -0.006, 0.02); g.add(cell);
  vmMesh(cell, new THREE.CylinderGeometry(0.017, 0.017, 0.11, 28, 1, true), VMM.glass, 0, 0, 0, Math.PI / 2);
  const core = vmMesh(cell, new THREE.CylinderGeometry(0.0105, 0.0105, 0.1, 18), VMM.cell, 0, 0, 0, Math.PI / 2);
  for (const z of [-0.058, 0.058]) { vmMesh(cell, new THREE.CylinderGeometry(0.02, 0.02, 0.012, 28), VMM.steel, 0, 0, z, Math.PI / 2); vmMesh(cell, new RoundedBoxGeometry(0.018, 0.012, 0.01, 2, 0.003), VMM.gun, -0.014, 0, z); }
  for (let i = 0; i < 4; i++) vmMesh(cell, new THREE.TorusGeometry(0.0172, 0.0012, 6, 28), VMM.steel, 0, 0, -0.035 + i * 0.023);
  vmMesh(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.052, -0.006, 0.084), new THREE.Vector3(0.062, -0.035, 0.105), new THREE.Vector3(0.035, -0.055, 0.1), new THREE.Vector3(0.012, -0.046, 0.078)]), 32, 0.0045, 10), VMM.rubber);
  // rear heatsink + status screen
  vmMesh(g, new RoundedBoxGeometry(0.048, 0.06, 0.018, 3, 0.005), VMM.dark, 0, 0.006, 0.128);
  for (let i = 0; i < 6; i++) vmMesh(g, new THREE.BoxGeometry(0.044, 0.0025, 0.012), VMM.steel, 0, -0.016 + i * 0.008, 0.14);
  const scr = new THREE.Group(); scr.position.set(0, 0.07, 0.095); scr.rotation.x = -0.95; g.add(scr);
  vmMesh(scr, new RoundedBoxGeometry(0.056, 0.038, 0.006, 2, 0.003), VMM.dark, 0, 0, -0.002);
  const lScreenTex = canvasTex(256, 160, () => { });
  vmMesh(scr, new THREE.PlaneGeometry(0.05, 0.031), new THREE.MeshBasicMaterial({ map: lScreenTex }), 0, 0, 0.0015);
  // trigger + guard
  const tg = new THREE.TorusGeometry(0.019, 0.0032, 8, 24, Math.PI); tg.rotateZ(Math.PI); tg.rotateY(Math.PI / 2);
  vmMesh(g, tg, VMM.gun, 0, -0.05, 0.02);
  const trigger = vmMesh(g, new RoundedBoxGeometry(0.006, 0.022, 0.007, 2, 0.0025), VMM.chrome, 0, -0.058, 0.016, 0.3);
  // pistol grip
  const grip = new THREE.Group(); grip.position.set(0, -0.05, 0.062); grip.rotation.x = -0.28; g.add(grip);
  vmMesh(grip, new RoundedBoxGeometry(0.03, 0.11, 0.042, 4, 0.013), VMM.rubber, 0, -0.055, 0);
  for (let i = 0; i < 3; i++) { const c = new THREE.CapsuleGeometry(0.006, 0.02, 4, 10); c.rotateZ(Math.PI / 2); vmMesh(grip, c, VMM.rubber, 0, -0.03 - i * 0.025, -0.02); }
  vmMesh(grip, new RoundedBoxGeometry(0.034, 0.012, 0.046, 2, 0.004), VMM.paint, 0, -0.112, 0);
  const rh = makeHand(); rh.g.position.set(0, -0.052, 0); grip.add(rh.g);
  // fore grip + left hand
  const fore = new THREE.Group(); fore.position.set(0, -0.04, -0.17); fore.rotation.x = 0.12; g.add(fore);
  vmMesh(fore, new RoundedBoxGeometry(0.03, 0.012, 0.05, 2, 0.004), VMM.gun, 0, 0.002, 0);
  vmMesh(fore, new THREE.CylinderGeometry(0.0145, 0.0155, 0.075, 24), VMM.rubber, 0, -0.04, 0);
  vmMesh(fore, new THREE.CylinderGeometry(0.018, 0.016, 0.01, 24), VMM.paint, 0, -0.081, 0);
  const lh = makeHand(); lh.g.scale.x = -1; lh.g.position.set(0, -0.042, 0); fore.add(lh.g);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.008, -0.43); g.add(muzzle);
  return { g, muzzle, core, panels, trigger, rh, lh, ret, lScreenTex, steamPts: [new THREE.Vector3(0.045, 0.011, -0.067), new THREE.Vector3(-0.045, 0.011, -0.067)] };
}

// --- GORGON-3 core drill
function buildDrill() {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(-0.11, -0.04); s.lineTo(-0.11, 0.035); s.quadraticCurveTo(-0.11, 0.062, -0.08, 0.064); s.lineTo(0.06, 0.064); s.quadraticCurveTo(0.1, 0.064, 0.12, 0.05);
  s.lineTo(0.14, 0.05); s.lineTo(0.14, -0.04); s.lineTo(0.09, -0.052); s.lineTo(-0.03, -0.052); s.lineTo(-0.06, -0.04); s.lineTo(-0.11, -0.04);
  vmMesh(g, extX(s, 0.07, 0.008), VMM.drillPaint);
  for (const sx of [-1, 1]) {
    const pp = rrect(-0.08, -0.03, 0.1, 0.05, 0.01); pp.holes.push(rpath(-0.05, -0.012, 0.02, 0.032, 0.006));
    vmMesh(g, extX(pp, 0.004, 0.0015, 2), VMM.dark, sx * 0.045, 0, 0);
    vmMesh(g, new THREE.PlaneGeometry(0.068, 0.04), VMM.vent, sx * 0.0425, 0.01, 0.015, 0, sx * Math.PI / 2, 0);
    for (const [zz, yy] of [[0.07, 0.04], [0.07, -0.02], [-0.09, 0.04], [-0.09, -0.02]]) vmMesh(g, boltGeo, VMM.steel, sx * 0.0485, yy, zz, 0, 0, Math.PI / 2);
  }
  vmMesh(g, new THREE.PlaneGeometry(0.075, 0.019), VMM.decal2, 0.0475, -0.032, 0.0, 0, Math.PI / 2, 0);
  // exposed gear (spins with motor)
  const gs = new THREE.Shape(); const T = 14;
  for (let i = 0; i <= T * 2; i++) { const a = i / (T * 2) * Math.PI * 2, r = i % 2 ? 0.022 : 0.026; const a2 = a + Math.PI / (T * 2); if (i === 0) gs.moveTo(Math.cos(a) * r, Math.sin(a) * r); else gs.lineTo(Math.cos(a) * r, Math.sin(a) * r); gs.lineTo(Math.cos(a2) * r, Math.sin(a2) * r); }
  gs.holes.push((() => { const p = new THREE.Path(); p.absarc(0, 0, 0.006, 0, Math.PI * 2, true); return p; })());
  const gearG = new THREE.ExtrudeGeometry(gs, { depth: 0.006, bevelEnabled: false }); gearG.translate(0, 0, -0.003); gearG.rotateY(Math.PI / 2);
  const gear = vmMesh(g, gearG, VMM.steel, 0.046, 0.01, -0.015);
  // motor + cooling rings
  vmMesh(g, new THREE.CylinderGeometry(0.046, 0.046, 0.12, 36), VMM.gun, 0, 0.012, -0.2, Math.PI / 2);
  for (let i = 0; i < 8; i++) vmMesh(g, new THREE.TorusGeometry(0.048, 0.0042, 8, 40), VMM.steel, 0, 0.012, -0.15 - i * 0.014);
  for (const sx of [-1, 1]) vmMesh(g, new THREE.CylinderGeometry(0.007, 0.007, 0.05, 12), VMM.chrome, sx * 0.025, 0.07, 0.03, 0.6, 0, 0);
  vmMesh(g, new THREE.CylinderGeometry(0.036, 0.03, 0.04, 32), VMM.chrome, 0, 0.012, -0.28, Math.PI / 2);
  vmMesh(g, new THREE.TorusGeometry(0.037, 0.006, 10, 32), VMM.dark, 0, 0.012, -0.262);
  const bitG = (() => { const gg = new THREE.ConeGeometry(0.04, 0.24, 32, 28, true); const p = gg.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const a = Math.atan2(v.z, v.x), rr = Math.hypot(v.x, v.z), nr = rr * (1 + 0.24 * Math.sin(a * 3 + v.y * 70)); p.setXYZ(i, Math.cos(a) * nr, v.y, Math.sin(a) * nr); } gg.computeVertexNormals(); gg.rotateX(-Math.PI / 2); return gg; })();
  const bit = new THREE.Group(); bit.position.set(0, 0.012, -0.3); g.add(bit);
  vmMesh(bit, bitG, VMM.steel, 0, 0, -0.12);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; vmMesh(bit, new THREE.BoxGeometry(0.01, 0.008, 0.014), VMM.chrome, Math.cos(a) * 0.04, Math.sin(a) * 0.04, -0.008, 0, 0, a); }
  // grip, hands
  const tg = new THREE.TorusGeometry(0.019, 0.0032, 8, 24, Math.PI); tg.rotateZ(Math.PI); tg.rotateY(Math.PI / 2);
  vmMesh(g, tg, VMM.gun, 0, -0.052, 0.02);
  const trigger = vmMesh(g, new RoundedBoxGeometry(0.008, 0.022, 0.007, 2, 0.0025), VMM.chrome, 0, -0.06, 0.016, 0.3);
  const grip = new THREE.Group(); grip.position.set(0, -0.052, 0.062); grip.rotation.x = -0.28; g.add(grip);
  vmMesh(grip, new RoundedBoxGeometry(0.032, 0.11, 0.044, 4, 0.013), VMM.rubber, 0, -0.055, 0);
  vmMesh(grip, new RoundedBoxGeometry(0.036, 0.012, 0.048, 2, 0.004), VMM.drillPaint, 0, -0.112, 0);
  const rh = makeHand(); rh.g.position.set(0, -0.052, 0); grip.add(rh.g);
  const fore = new THREE.Group(); fore.position.set(0, -0.034, -0.2); fore.rotation.x = 0.12; g.add(fore);
  vmMesh(fore, new THREE.CylinderGeometry(0.016, 0.017, 0.08, 24), VMM.rubber, 0, -0.04, 0);
  vmMesh(fore, new THREE.CylinderGeometry(0.02, 0.018, 0.012, 24), VMM.drillPaint, 0, -0.084, 0);
  const lh = makeHand(); lh.g.scale.x = -1; lh.g.position.set(0, -0.044, 0); fore.add(lh.g);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.012, -0.55); g.add(muzzle);
  return { g, muzzle, bit, gear, trigger, rh, lh, panels: [], steamPts: [new THREE.Vector3(0.05, 0.01, 0.015), new THREE.Vector3(-0.05, 0.01, 0.015)] };
}

// --- pickaxe / sledgehammer (handle along +y, head on top; pivots at the grip)
function buildPick(heavy) {
  const g = new THREE.Group(), sw = new THREE.Group(); g.add(sw);
  const hm = VMM.rubber, shaft = new THREE.MeshPhysicalMaterial({ color: heavy ? 0x3a3f46 : 0x5a3e2a, metalness: heavy ? 0.7 : 0.05, roughness: heavy ? 0.4 : 0.6, roughnessMap: wearTex, clearcoat: 0.3 });
  vmMesh(sw, new THREE.CylinderGeometry(0.017, 0.021, 0.62, 18), shaft, 0, 0.2, 0);
  vmMesh(sw, new THREE.CylinderGeometry(0.024, 0.024, 0.17, 18), hm, 0, -0.02, 0);
  vmMesh(sw, new THREE.CylinderGeometry(0.027, 0.022, 0.025, 18), VMM.steel, 0, -0.115, 0);
  for (let i = 0; i < 5; i++) vmMesh(sw, new THREE.TorusGeometry(0.0245, 0.003, 6, 18), VMM.paint, 0, 0.08 + i * 0.012, 0, Math.PI / 2);
  const head = new THREE.Group(); head.position.y = 0.52; sw.add(head);
  if (heavy) {
    vmMesh(head, new RoundedBoxGeometry(0.075, 0.075, 0.2, 4, 0.012), VMM.gun);
    for (const z of [-0.105, 0.105]) vmMesh(head, new THREE.CylinderGeometry(0.042, 0.042, 0.016, 8), VMM.steel, 0, 0, z, Math.PI / 2);
    vmMesh(head, new RoundedBoxGeometry(0.08, 0.04, 0.06, 2, 0.008), VMM.drillPaint, 0, 0, 0);
  } else {
    vmMesh(head, new RoundedBoxGeometry(0.04, 0.045, 0.05, 3, 0.008), VMM.gun);
    const pg = new THREE.ConeGeometry(0.016, 0.17, 10); pg.rotateX(-Math.PI / 2); pg.translate(0, 0, -0.105);
    const p1 = vmMesh(head, pg, VMM.steel); p1.rotation.x = 0.18;
    const ad = new THREE.BoxGeometry(0.034, 0.012, 0.11); ad.translate(0, 0, 0.07);
    const p2 = vmMesh(head, ad, VMM.steel); p2.rotation.x = -0.16;
    vmMesh(head, new THREE.BoxGeometry(0.044, 0.01, 0.03), VMM.paint, 0, 0.026, 0);
  }
  const rh = makeHand(); rh.g.position.set(0, -0.02, 0); sw.add(rh.g);
  const lh = makeHand(); lh.g.scale.x = -1; lh.g.position.set(0, heavy ? 0.13 : 0.1, 0); sw.add(lh.g); lh.arm.visible = false;
  g.position.set(0, -0.04, -0.1);
  return { g, sw, head, rh, lh, panels: [], trigger: new THREE.Object3D(), steamPts: [] };
}

// --- left forearm wrist-scanner
function buildScanArm() {
  const g = new THREE.Group();
  const fa = new THREE.Group(); g.add(fa);
  vmMesh(fa, new THREE.CylinderGeometry(0.05, 0.058, 0.36, 32), VMM.suit, -0.2, 0, 0, 0, 0, Math.PI / 2);
  vmMesh(fa, new THREE.CylinderGeometry(0.055, 0.061, 0.2, 32, 1, true, Math.PI * 0.6, Math.PI * 1.0), VMM.armor, -0.15, 0, 0, 0, 0, Math.PI / 2);
  vmMesh(fa, new THREE.TorusGeometry(0.046, 0.007, 12, 40), VMM.steel, -0.02, 0, 0, 0, Math.PI / 2, 0);
  // fist
  vmMesh(fa, new RoundedBoxGeometry(0.055, 0.07, 0.066, 4, 0.022), VMM.glove, 0.03, 0, 0);
  vmMesh(fa, new RoundedBoxGeometry(0.04, 0.01, 0.05, 3, 0.004), VMM.pad, 0.03, 0.039, 0);
  for (let i = 0; i < 4; i++) vmMesh(fa, new THREE.CapsuleGeometry(0.01, 0.03, 4, 10), VMM.glove, 0.062, 0.025 - i * 0.017, -0.012, Math.PI / 2, 0, 0);
  // device
  const dev = new THREE.Group(); dev.position.set(-0.14, 0.062, 0); g.add(dev);
  vmMesh(dev, new RoundedBoxGeometry(0.13, 0.018, 0.08, 3, 0.007), VMM.gun);
  vmMesh(dev, new RoundedBoxGeometry(0.135, 0.008, 0.085, 2, 0.003), VMM.paint, 0, -0.01, 0);
  const sScreenTex = canvasTex(256, 160, () => { });
  vmMesh(dev, new THREE.PlaneGeometry(0.112, 0.068), new THREE.MeshBasicMaterial({ map: sScreenTex }), 0, 0.0095, 0, -Math.PI / 2);
  vmMesh(dev, new THREE.CylinderGeometry(0.008, 0.008, 0.006, 16), VMM.led, 0.058, 0.01, 0.03);
  for (const x of [-0.05, 0.05]) for (const z of [-0.035, 0.035]) vmMesh(dev, boltGeo, VMM.steel, x, 0.0095, z);
  const holo = vmMesh(dev, new THREE.PlaneGeometry(0.17, 0.106), new THREE.MeshBasicMaterial({ map: sScreenTex, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), 0, 0.085, -0.01, -1.15);
  const beam = vmMesh(dev, new THREE.ConeGeometry(0.06, 0.075, 4, 1, true), new THREE.MeshBasicMaterial({ color: 0x4fe0ff, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), 0, 0.045, 0, Math.PI, Math.PI / 4, 0);
  return { g, sScreenTex, holo, beam };
}

const steamPool = Array.from({ length: 18 }, () => { const m = new THREE.SpriteMaterial({ map: smokeTex, color: 0xe8eef2, transparent: true, depthWrite: false, opacity: 0 }); const s = new THREE.Sprite(m); s.visible = false; viewScene.add(s); return { s, v: new THREE.Vector3(), life: 0, max: 1 }; });
let steamHead = 0;
function emitSteam(p, dir, n = 3) { for (let i = 0; i < n; i++) { const o = steamPool[steamHead++ % steamPool.length]; o.s.position.copy(p); o.v.copy(dir).multiplyScalar(0.25 + Math.random() * 0.2).add(new THREE.Vector3((Math.random() - .5) * .1, 0.12 + Math.random() * 0.1, (Math.random() - .5) * .1)); o.max = o.life = 0.6 + Math.random() * 0.5; o.s.visible = true; o.s.material.rotation = Math.random() * 6; } }

const VM = (() => {
  const root = new THREE.Group(); viewScene.add(root);
  const holder = new THREE.Group(); root.add(holder);
  const LZ = buildLaser(), DR = buildDrill(), SA = buildScanArm(), PK = buildPick(false), SH = buildPick(true);
  holder.add(LZ.g, DR.g, PK.g, SH.g); DR.g.visible = false; LZ.g.visible = false; SH.g.visible = false;
  root.add(SA.g); SA.g.visible = false;
  return { root, holder, LZ, DR, SA, PK, SH, laser: LZ.g, drill: DR.g, scanner: SA.g, muzzleL: LZ.muzzle, muzzleD: DR.muzzle, bit: DR.bit, lScreenTex: LZ.lScreenTex, sScreenTex: SA.sScreenTex, M: VMM };
})();

// ================================================================ EFFECTS
const MAXS = 700;
const sparkGeo = new THREE.BufferGeometry();
const sPos = new Float32Array(MAXS * 3), sCol = new Float32Array(MAXS * 3), sSize = new Float32Array(MAXS), sVel = new Float32Array(MAXS * 3), sLife = new Float32Array(MAXS), sMax = new Float32Array(MAXS), sBase = new Float32Array(MAXS * 3);
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3)); sparkGeo.setAttribute('aCol', new THREE.BufferAttribute(sCol, 3)); sparkGeo.setAttribute('aSize', new THREE.BufferAttribute(sSize, 1));
const sparks = new THREE.Points(sparkGeo, new THREE.ShaderMaterial({ uniforms: { uPR: { value: renderer.getPixelRatio() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `attribute vec3 aCol; attribute float aSize; uniform float uPR; varying vec3 vC; void main(){ vC=aCol; vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=aSize*uPR*240./max(-mv.z,0.2); }`,
  fragmentShader: `varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5); float a=(1.0-smoothstep(0.,.5,d)); gl_FragColor=vec4(vC*a*a,1.); }` }));
sparks.frustumCulled = false; surf.add(sparks);
let sHead = 0;
function emitSparks(p, n, count, speed, col, spread = 1, size = 0.05, life = 0.6) {
  for (let i = 0; i < count; i++) {
    const k = sHead++ % MAXS;
    sPos[k * 3] = p.x; sPos[k * 3 + 1] = p.y; sPos[k * 3 + 2] = p.z;
    const dx = n.x + (Math.random() - .5) * spread * 2, dy = n.y + (Math.random() - .5) * spread * 2, dz = n.z + (Math.random() - .5) * spread * 2;
    const l = Math.hypot(dx, dy, dz) || 1, sp = speed * (0.3 + Math.random());
    sVel[k * 3] = dx / l * sp; sVel[k * 3 + 1] = dy / l * sp; sVel[k * 3 + 2] = dz / l * sp;
    sMax[k] = sLife[k] = life * (0.4 + Math.random()); sSize[k] = size * (0.5 + Math.random());
    sBase[k * 3] = col.r; sBase[k * 3 + 1] = col.g; sBase[k * 3 + 2] = col.b;
  }
}
const FRAGN = 160;
const frags = new THREE.InstancedMesh(fragGeo, rockMat, FRAGN); frags.castShadow = true; frags.frustumCulled = false; surf.add(frags);
const fr = Array.from({ length: FRAGN }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), rv: new THREE.Vector3(), life: 0, s: 0 }));
let fHead = 0; const dummy = new THREE.Object3D();
for (let i = 0; i < FRAGN; i++) { dummy.scale.setScalar(0); dummy.updateMatrix(); frags.setMatrixAt(i, dummy.matrix); }
function emitFrags(p, n, count, speed, scale = 1) {
  for (let i = 0; i < count; i++) {
    const f = fr[fHead++ % FRAGN]; f.p.copy(p).addScaledVector(n, 0.15);
    f.v.set(n.x + (Math.random() - .5) * 1.6, n.y + Math.random() * 0.8, n.z + (Math.random() - .5) * 1.6).normalize().multiplyScalar(speed * (0.4 + Math.random()));
    f.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); f.rv.set((Math.random() - .5) * 14, (Math.random() - .5) * 14, (Math.random() - .5) * 14);
    f.life = 2.5 + Math.random() * 2.5; f.s = (0.04 + Math.random() * 0.11) * scale;
  }
}
const dustPool = Array.from({ length: 48 }, () => { const m = new THREE.SpriteMaterial({ map: smokeTex, color: 0x998877, transparent: true, depthWrite: false, opacity: 0 }); const s = new THREE.Sprite(m); s.visible = false; surf.add(s); return { sprite: s, life: 0, max: 1, v: new THREE.Vector3(), s0: 1, s1: 3 }; });
let dHead = 0;
function emitDust(p, n, count, size = 1) {
  for (let i = 0; i < count; i++) {
    const d = dustPool[dHead++ % dustPool.length]; d.sprite.position.copy(p).addScaledVector(n, 0.2);
    d.v.set(n.x + (Math.random() - .5), n.y * 0.6 + Math.random() * 0.5, n.z + (Math.random() - .5)).multiplyScalar(0.8 + Math.random() * 1.2);
    d.max = d.life = 1.4 + Math.random() * 1.6; d.s0 = 0.3 * size; d.s1 = (1.8 + Math.random() * 2) * size; d.sprite.visible = true; d.sprite.material.rotation = Math.random() * 6;
  }
}
const impactSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTex, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); impactSprite.visible = false; surf.add(impactSprite);
const beamMat = (w) => new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color() }, uT: { value: 0 }, uI: { value: 0 }, uW: { value: w } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `varying vec3 vN; varying vec2 vUv; void main(){ vUv=uv; vN=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform vec3 uC; uniform float uT,uI,uW; varying vec3 vN; varying vec2 vUv; void main(){ float f=abs(vN.z); float core=pow(f,uW); float flow=0.72+0.28*sin(vUv.y*90.-uT*55.)*sin(vUv.y*23.+uT*17.); vec3 c=mix(uC,vec3(1.),pow(f,10.)*0.75)*core*flow*uI; gl_FragColor=vec4(c,1.); }` });
const beamGeo = (() => { const g = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true); g.translate(0, 0.5, 0); g.rotateX(Math.PI / 2); return g; })();
const beamCore = new THREE.Mesh(beamGeo, beamMat(3)), beamGlow = new THREE.Mesh(beamGeo, beamMat(1.4));
beamCore.frustumCulled = beamGlow.frustumCulled = false; beamCore.visible = beamGlow.visible = false; surf.add(beamCore, beamGlow);

// chunks (collectible ore)
const chunks = [];
function spawnChunk(type, p, n) {
  let c = chunks.find(c => !c.active);
  if (!c) { if (chunks.length >= 90) c = chunks[0]; else { c = { mesh: new THREE.Mesh(chunkGeo, oreMats[type]), v: new THREE.Vector3(), rv: new THREE.Vector3() }; c.mesh.castShadow = true; surf.add(c.mesh); chunks.push(c); } }
  c.type = type; c.mesh.material = oreMats[type]; c.mesh.visible = true; c.active = true; c.age = 0; c.seek = false; c.rest = false;
  c.mesh.position.copy(p).addScaledVector(n, 0.35); c.mesh.scale.setScalar(0.17 + Math.random() * 0.06);
  c.v.set(n.x * 2.6 + (Math.random() - .5) * 2.4, 2.2 + Math.random() * 2.2, n.z * 2.6 + (Math.random() - .5) * 2.4);
  c.rv.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
}

// ================================================================ SHIP INTERIOR
const SHIP = { stations: [], crates: [], holos: [], cols: [], anim: [], screens: [], holo: null, walk: [], cases: [], switches: [] };
ship.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
function panelTex(seed, base = '#8f979f') {
  return canvasTex(512, 512, (x) => {
    const r = mulberry32(seed); x.fillStyle = base; x.fillRect(0, 0, 512, 512);
    const rows = [[0, 0, 512, 150], [0, 150, 256, 230], [256, 150, 256, 230], [0, 380, 512, 132]];
    for (const [px, py, w, h] of rows) {
      const g = x.createLinearGradient(0, py, 0, py + h); g.addColorStop(0, 'rgba(255,255,255,.07)'); g.addColorStop(1, 'rgba(0,0,0,.08)'); x.fillStyle = g; x.fillRect(px + 5, py + 5, w - 10, h - 10);
      x.strokeStyle = 'rgba(25,30,36,.85)'; x.lineWidth = 5; x.strokeRect(px + 3, py + 3, w - 6, h - 6);
      x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 1; x.strokeRect(px + 7, py + 7, w - 14, h - 14);
      x.fillStyle = 'rgba(30,34,40,.6)'; for (const [cx, cy] of [[px + 18, py + 18], [px + w - 18, py + 18], [px + 18, py + h - 18], [px + w - 18, py + h - 18]]) { x.beginPath(); x.arc(cx, cy, 4.5, 0, 7); x.fill(); }
    }
    x.fillStyle = 'rgba(20,24,28,.75)'; for (let i = 0; i < 12; i++) x.fillRect(40, 196 + i * 13, 170, 6);
    x.fillStyle = 'rgba(20,24,28,.35)'; x.fillRect(300, 200, 170, 110); x.strokeStyle = 'rgba(20,24,28,.7)'; x.lineWidth = 3; x.strokeRect(300, 200, 170, 110);
    x.fillStyle = '#d9822b'; x.fillRect(0, 392, 512, 12); x.fillStyle = '#25282d'; x.font = '700 22px Rajdhani, sans-serif';
    x.fillText('DECK 2 · SECTION ' + 'ABCDEF'[Math.floor(r() * 6)] + '-' + Math.floor(r() * 9 + 1), 24, 440); x.font = '600 17px Rajdhani, sans-serif'; x.fillText('PRESSURE HULL · RATED 101 kPa · DO NOT VENT', 24, 466);
    for (let i = 0; i < 26; i++) { const cx = r() * 512, cy = 300 + r() * 212, rad = 20 + r() * 60, g = x.createRadialGradient(cx, cy, 0, cx, cy, rad); g.addColorStop(0, 'rgba(50,40,30,.12)'); g.addColorStop(1, 'rgba(50,40,30,0)'); x.fillStyle = g; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2); }
  });
}
function treadTex() {
  return canvasTex(256, 256, (x) => {
    x.fillStyle = '#4a5058'; x.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { x.save(); x.translate(i * 16 + 8 + (j % 2) * 8, j * 16 + 8); x.rotate(j % 2 ? 0.8 : -0.8); x.fillStyle = 'rgba(255,255,255,.16)'; x.fillRect(-6, -1.5, 12, 3); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(-6, 1.5, 12, 1.5); x.restore(); }
    x.strokeStyle = 'rgba(20,22,26,.9)'; x.lineWidth = 3; x.strokeRect(1, 1, 254, 254);
  });
}
function grateTexA() {
  return canvasTex(256, 256, (x) => {
    x.clearRect(0, 0, 256, 256); x.fillStyle = '#5a616a'; x.fillRect(0, 0, 256, 256);
    x.clearRect(0, 0, 0, 0);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 16; i++) x.clearRect(i * 16 + 3, j * 32 + 4, 10, 24);
    x.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < 16; i++) x.fillRect(i * 16, 0, 2, 256);
  });
}
function liveScreenTex(kind, color) {
  const t = canvasTex(512, 320, () => { }); t.userData.kind = kind; t.userData.color = color; SHIP.screens.push(t); return t;
}
function drawLive(t) {
  const x = t.userData.ctx, c = t.userData.color, k = t.userData.kind;
  x.fillStyle = '#03101a'; x.fillRect(0, 0, 512, 320);
  const g = x.createLinearGradient(0, 0, 0, 320); g.addColorStop(0, c + '30'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 512, 320);
  x.strokeStyle = c; x.globalAlpha = .8; x.lineWidth = 2; x.strokeRect(8, 8, 496, 304); x.globalAlpha = 1;
  x.fillStyle = c; x.font = '700 22px Rajdhani, sans-serif';
  if (k === 'graph') {
    x.fillText('CORE TELEMETRY', 22, 40); x.globalAlpha = .25; for (let i = 0; i < 6; i++) x.fillRect(20, 70 + i * 40, 472, 1); x.globalAlpha = 1;
    x.lineWidth = 3; x.beginPath(); for (let i = 0; i <= 60; i++) { const y = 190 + Math.sin(i * 0.35 + time * 2) * 40 + Math.sin(i * 1.3 + time * 5) * 12; i ? x.lineTo(20 + i * 7.9, y) : x.moveTo(20, y); } x.stroke();
    x.globalAlpha = .6; x.font = '600 18px Rajdhani'; x.fillText(`T+${(time % 1000).toFixed(1)}  ·  FLUX ${(80 + Math.sin(time) * 9).toFixed(1)}%`, 22, 296); x.globalAlpha = 1;
  } else if (k === 'bars') {
    x.fillText('SYSTEM LOAD', 22, 40);
    for (let i = 0; i < 14; i++) { const h = 40 + (Math.sin(i * 1.7 + time * 1.6) * 0.5 + 0.5) * 180; x.globalAlpha = .35 + (i % 3) * .2; x.fillRect(24 + i * 34, 280 - h, 24, h); } x.globalAlpha = 1;
  } else if (k === 'count') {
    const dl = Math.max(0, 91 - S.day), p = clamp(S.removed / GOAL, 0, 1);
    x.font = '700 24px Rajdhani'; x.fillText('NEMESIS · EARTH IMPACT', 24, 44);
    x.font = '900 120px Rajdhani'; x.fillStyle = dl <= 10 ? '#ff5b4d' : c; x.fillText(`T-${dl}`, 24, 170); x.fillStyle = c;
    x.font = '700 26px Rajdhani'; x.fillText('DAYS', 300, 168);
    x.font = '600 20px Rajdhani'; x.fillText(`REMAINING VOLUME ${(100 - p * 100).toFixed(2)}%`, 24, 230);
    x.globalAlpha = .2; x.fillRect(24, 246, 464, 18); x.globalAlpha = 1; x.fillStyle = '#79f2a6'; x.fillRect(24, 246, 464 * p, 18);
    x.fillStyle = c; x.font = '600 18px Rajdhani'; x.fillText(`DAY ${S.day} / 90  ·  ${fmt(GOAL - S.removed)} m³ LEFT`, 24, 292);
  } else if (k === 'nav') {
    x.fillText('JUMP PLOT · NEMESIS SECTORS', 22, 40);
    x.strokeStyle = c; x.globalAlpha = .4; x.beginPath(); x.arc(256, 180, 100, 0, 7); x.stroke(); x.beginPath(); x.arc(256, 180, 60, 0, 7); x.stroke(); x.globalAlpha = 1;
    ASTEROIDS.forEach((a, i) => { const an = i / 4 * Math.PI * 2 + 0.5, px = 256 + Math.cos(an) * 100, py = 180 + Math.sin(an) * 100; x.fillStyle = a.id === S.current ? '#fff' : c; x.beginPath(); x.arc(px, py, a.id === S.current ? 8 : 5, 0, 7); x.fill(); x.font = '600 16px Rajdhani'; x.fillText(a.en, px + 10, py + 5); });
    const sa = time; x.strokeStyle = c; x.globalAlpha = .7; x.beginPath(); x.moveTo(256, 180); x.lineTo(256 + Math.cos(sa) * 110, 180 + Math.sin(sa) * 110); x.stroke(); x.globalAlpha = 1;
  } else if (k === 'incident') {
    x.fillStyle = '#15181c'; x.fillRect(0, 0, 512, 256); x.strokeStyle = c; x.lineWidth = 8; x.strokeRect(6, 6, 500, 244);
    x.fillStyle = '#f2f2ea'; x.font = '700 26px "Noto Sans KR"'; x.fillText('No accidents for', 28, 54); x.fillStyle = c; x.font = '700 18px Rajdhani'; x.fillText('DAYS SINCE LAST INCIDENT', 30, 80);
    x.fillStyle = '#f2f2ea'; x.font = '900 120px Rajdhani'; x.fillText(String(Math.max(0, S.day - (S.lastIncident || 1))), 30, 214); x.font = '700 34px "Noto Sans KR"'; x.fillText('days', 230, 210);
  } else if (k === 'contrib') {
    x.font = '700 24px Rajdhani'; x.fillText('CONTRIBUTION · m³ DUG', 22, 42);
    const rows = Object.entries(S.contrib || {}).sort((a, b) => b[1] - a[1]).slice(0, 7), mx = rows.length ? rows[0][1] : 1;
    rows.forEach(([id, v], i) => { const y = 70 + i * 34; x.globalAlpha = .25; x.fillRect(150, y, 330, 22); x.globalAlpha = 1; x.fillRect(150, y, 330 * v / mx, 22); x.fillStyle = '#e8f6ff'; x.font = '600 19px "Noto Sans KR"'; x.fillText(srcName(id), 22, y + 18, 122); x.fillStyle = '#03101a'; x.font = '700 17px Rajdhani'; x.fillText(spaced(v), 156, y + 17); x.fillStyle = c; });
    if (!rows.length) { x.font = '600 20px "Noto Sans KR"'; x.fillText('No records yet', 22, 90); }
  } else if (k === 'title') {
    x.font = '900 54px "Noto Sans KR", sans-serif'; x.fillText(t.userData.title, 28, 96, 460);
    x.font = '700 24px Rajdhani'; x.globalAlpha = .7; x.fillText(t.userData.sub, 30, 132); x.globalAlpha = .5; x.font = '600 19px Rajdhani';
    (t.userData.lines || []).forEach((l, i) => x.fillText(l, 30, 186 + i * 28)); x.globalAlpha = 1;
    for (let i = 0; i < 12; i++) { x.globalAlpha = .5; x.fillRect(340 + i * 12, 290 - (Math.sin(i + time * 2) * 0.5 + 0.5) * 70, 8, 999); } x.globalAlpha = 1;
  }
  t.needsUpdate = true;
}
const holoEarthMat = new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `varying vec3 vN; varying vec3 vP; varying vec3 vV; void main(){ vP=position; vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform float uT; varying vec3 vN; varying vec3 vP; varying vec3 vV;
  float h3(vec3 p){ p=fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float vn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float fbm(vec3 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.1+3.1; a*=.5;} return s; }
  void main(){ vec3 p=normalize(vP); float land=smoothstep(0.5,0.53,fbm(p*2.2+4.0));
    float lat=abs(fract(asin(p.y)*6.0/3.14159+0.5)-0.5); float lon=abs(fract(atan(p.z,p.x)*8.0/3.14159)-0.5);
    float grid=(1.0-smoothstep(0.0,0.03,lat))+(1.0-smoothstep(0.0,0.03,lon));
    float fres=pow(1.0-abs(dot(vN,vV)),2.0);
    vec3 c=vec3(0.15,0.55,1.0)*(0.12+grid*0.35) + vec3(0.35,1.0,0.75)*land*0.55 + vec3(0.4,0.8,1.0)*fres*1.2;
    float scan=smoothstep(0.03,0.0,abs(fract(p.y*1.5-uT*0.3)-0.5)-0.47);
    gl_FragColor=vec4(c*(1.0+scan*0.8),1.); }`
});
function signTex(text, sub = '', col = '#ffb547', w = 512, h = 128) {
  return canvasTex(w, h, (x) => {
    x.fillStyle = '#15181c'; x.fillRect(0, 0, w, h); x.strokeStyle = col; x.lineWidth = 6; x.strokeRect(5, 5, w - 10, h - 10);
    for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? col : '#15181c'; x.beginPath(); x.moveTo(12 + i * 12, h - 12); x.lineTo(24 + i * 12, h - 12); x.lineTo(36 + i * 12, 12); x.lineTo(24 + i * 12, 12); x.fill(); }
    x.fillStyle = '#f2f2ea'; x.font = `900 ${Math.round(h * 0.42)}px "Noto Sans KR", Rajdhani, sans-serif`; x.fillText(text, 130, h * 0.58, w - 144);
    if (sub) { x.fillStyle = col; x.font = `700 ${Math.round(h * 0.2)}px Rajdhani, sans-serif`; x.fillText(sub, 132, h * 0.84, w - 146); }
  });
}
function uvPlane(w, h, su = 2, sv = 2) { const g = new THREE.PlaneGeometry(w, h); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / su, uv.getY(i) * h / sv); return g; }
function buildShipInterior() {
  const wt = panelTex(31), ft = treadTex(), gt = grateTexA(), hgt = panelTex(53, '#6f777f');
  wt.repeat.set(1, 1); hgt.repeat.set(1, 1); ft.repeat.set(1, 1); gt.repeat.set(1, 1);
  const wallMat = new THREE.MeshStandardMaterial({ map: wt, bumpMap: wt, bumpScale: 1.4, roughness: 0.55, metalness: 0.35 });
  const hangMat = new THREE.MeshStandardMaterial({ map: hgt, bumpMap: hgt, bumpScale: 1.4, roughness: 0.6, metalness: 0.4 });
  const floorMat = new THREE.MeshStandardMaterial({ map: ft, bumpMap: ft, bumpScale: 2, roughness: 0.45, metalness: 0.8 });
  const grateMat = new THREE.MeshStandardMaterial({ map: gt, alphaTest: 0.5, roughness: 0.45, metalness: 0.85, side: THREE.DoubleSide });
  const frame = new THREE.MeshPhysicalMaterial({ color: 0x30353c, metalness: 0.85, roughness: 0.38, roughnessMap: brushedTex, clearcoat: 0.2 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1d2025, metalness: 0.7, roughness: 0.5 });
  const pipe = new THREE.MeshStandardMaterial({ color: 0x737a82, metalness: 0.95, roughness: 0.28 });
  const accent = new THREE.MeshPhysicalMaterial({ color: 0xd9822b, metalness: 0.2, roughness: 0.45, clearcoat: 0.6 });
  const yellow = new THREE.MeshPhysicalMaterial({ color: 0xe0b030, metalness: 0.2, roughness: 0.5, clearcoat: 0.4 });
  const fabric = new THREE.MeshStandardMaterial({ color: 0x2c3138, roughness: 0.95, map: fabricTex, bumpMap: fabricTex, bumpScale: 1 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x6a4a32, roughness: 0.7 });
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0xbfe6ff, metalness: 0, roughness: 0.03, transparent: true, opacity: 0.12, clearcoat: 1, depthWrite: false });
  const glow = (c, i = 2) => new THREE.MeshStandardMaterial({ color: 0, emissive: c, emissiveIntensity: i });
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, p = ship) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); p.add(m); return m; };
  const box = (x0, x1, z0, z1) => SHIP.cols.push({ x0, x1, z0, z1 });
  const circ = (cx, cz, r) => SHIP.cols.push({ cx, cz, r });
  const M = 0.35;
  // --- room builder: floor, ceiling, walls with door openings; registers walkable area
  function room(o) {
    const { x0, x1, z0, z1, h } = o, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, wm = o.wall || wallMat;
    add(uvPlane(w, d, 2, 2), o.floor || floorMat, cx, 0, cz, -Math.PI / 2);
    add(uvPlane(w, d, 4, 4), o.ceil || frame, cx, h, cz, Math.PI / 2);
    const sides = { n: [x0, x1, z0, 0], s: [x0, x1, z1, Math.PI], w: [z0, z1, x0, Math.PI / 2], e: [z0, z1, x1, -Math.PI / 2] };
    for (const k in sides) {
      if ((o.skip || []).includes(k)) continue;
      const [a, b, fixed, ry] = sides[k], doors = (o.doors || []).filter(q => q.side === k).sort((p, q) => p.a - q.a);
      let cur = a; const segs = [];
      for (const dr of doors) { if (dr.a > cur) segs.push([cur, dr.a, 0, h]); segs.push([dr.a, dr.b, dr.h, h]); cur = dr.b; }
      if (cur < b) segs.push([cur, b, 0, h]);
      for (const [s0, s1, y0, y1] of segs) {
        if (s1 - s0 < 0.01 || y1 - y0 < 0.01) continue;
        const mid = (s0 + s1) / 2, pw = s1 - s0, ph = y1 - y0, g = uvPlane(pw, ph, 4, 3.6);
        if (k === 'n' || k === 's') add(g, wm, mid, y0 + ph / 2, fixed, 0, ry);
        else add(g, wm, fixed, y0 + ph / 2, k === 'w' ? -mid : mid, 0, ry).position.z = mid;
        if (y0 === 0) { // skirting + handrail
          if (k === 'n' || k === 's') { add(new THREE.BoxGeometry(pw, 0.14, 0.05), dark, mid, 0.07, fixed + (k === 'n' ? 0.025 : -0.025)); add(new THREE.BoxGeometry(pw, 0.03, 0.03), glow(0xff9a3a, 0.7), mid, 0.16, fixed + (k === 'n' ? 0.04 : -0.04)); }
          else { add(new THREE.BoxGeometry(0.05, 0.14, pw), dark, fixed + (k === 'w' ? 0.025 : -0.025), 0.07, mid); add(new THREE.BoxGeometry(0.03, 0.03, pw), glow(0xff9a3a, 0.7), fixed + (k === 'w' ? 0.04 : -0.04), 0.16, mid); }
        }
      }
      for (const dr of doors) { // door frame
        const fx = (k === 'n' || k === 's');
        for (const e of [dr.a, dr.b]) add(new THREE.BoxGeometry(fx ? 0.18 : 0.3, dr.h, fx ? 0.3 : 0.18), frame, fx ? e : fixed, dr.h / 2, fx ? fixed : e);
        add(new THREE.BoxGeometry(fx ? dr.b - dr.a + 0.36 : 0.3, 0.2, fx ? 0.3 : dr.b - dr.a + 0.36), frame, fx ? (dr.a + dr.b) / 2 : fixed, dr.h + 0.1, fx ? fixed : (dr.a + dr.b) / 2);
        add(new THREE.BoxGeometry(fx ? dr.b - dr.a : 0.32, 0.04, fx ? 0.32 : dr.b - dr.a), glow(0x8ae9ff, 1.8), fx ? (dr.a + dr.b) / 2 : fixed, dr.h - 0.02, fx ? fixed : (dr.a + dr.b) / 2);
        const s0 = fx ? { x0: dr.a + M, x1: dr.b - M, z0: fixed - 0.9, z1: fixed + 0.9 } : { x0: fixed - 0.9, x1: fixed + 0.9, z0: dr.a + M, z1: dr.b - M };
        SHIP.walk.push(s0);
      }
    }
    SHIP.walk.push({ x0: x0 + M, x1: x1 - M, z0: z0 + M, z1: z1 - M });
  }
  function sign(text, sub, col, x, y, z, ry, w = 2.2) { const t = signTex(text, sub, col); const m = add(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.55, roughness: 0.5 }), x, y, z, 0, ry); return m; }
  function spot(x, y, z, tx, ty, tz, c = 0xffe6c8, I = 26, ang = 1.0, dist = 12) { const sl = new THREE.SpotLight(c, I, dist, ang, 0.7, 1.4); sl.position.set(x, y, z); sl.target.position.set(tx, ty, tz); ship.add(sl, sl.target); add(new RoundedBoxGeometry(0.9, 0.06, 0.5, 2, 0.02), dark, x, y + 0.05, z); add(new THREE.PlaneGeometry(0.8, 0.4), glow(0xfff0dc, 2.6), x, y + 0.01, z, Math.PI / 2); }
  ship.add(new THREE.HemisphereLight(0xbcd2ff, 0x2a2420, 0.32));

  // ================= HANGAR  x[-36,-10] z[-12,12]
  room({ x0: -36, x1: -10, z0: -12, z1: 12, h: 11, wall: hangMat, doors: [{ side: 'e', a: -1.6, b: 1.6, h: 3.2 }, { side: 'w', a: -9, b: 9, h: 9 }] });
  // giant hangar mouth with force field — Earth hangs outside
  add(new THREE.PlaneGeometry(18, 9), new THREE.MeshBasicMaterial({ color: 0x4fb8ff, transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), -35.9, 4.5, 0, 0, Math.PI / 2);
  for (const z of [-9.2, 9.2]) { add(new THREE.BoxGeometry(0.9, 9.4, 0.5), frame, -35.6, 4.7, z); add(new THREE.BoxGeometry(0.2, 9, 0.12), glow(0x4fb8ff, 2.2), -35.15, 4.5, z * 0.985); }
  add(new THREE.BoxGeometry(0.9, 0.6, 19), frame, -35.6, 9.3, 0);
  for (let i = -8; i <= 8; i += 2) add(new THREE.BoxGeometry(0.12, 0.06, 1.2), new THREE.MeshStandardMaterial({ color: 0xe0b030 }), -35.3, 0.03, i, 0, 0, 0);
  // floor markings & lander
  const lander = buildShipExterior(); const lights = []; lander.traverse(o => { if (o.isLight) lights.push(o); }); lights.forEach(l => l.parent.remove(l));
  lander.position.set(-24, 0, 0); lander.rotation.y = Math.PI / 2; ship.add(lander);
  for (const [lx, lz, r] of [[0, -4.5, 3.3], [0, 0, 3.4], [0, 4.2, 3.1], [-4.3, 1.5, 1.9], [4.3, 1.5, 1.9], [-3.4, 6.3, 1.4], [3.4, 6.3, 1.4]]) circ(-24 + lz, -lx, r);
  add(new THREE.RingGeometry(12.2, 12.5, 96), new THREE.MeshBasicMaterial({ color: 0xe0b030 }), -24, 0.015, 0, -Math.PI / 2);
  const padTex = signTex('PAD 1', 'LANDING PAD 1', '#e0b030', 512, 128);
  add(new THREE.PlaneGeometry(6, 1.5), new THREE.MeshStandardMaterial({ map: padTex, transparent: true, roughness: 0.7 }), -24, 0.02, 10.4, -Math.PI / 2);
  // overhead crane
  add(new THREE.BoxGeometry(0.6, 0.6, 23.6), yellow, -20, 10.1, 0); add(new THREE.BoxGeometry(1.2, 0.5, 1.2), dark, -20, 9.6, 2.5);
  add(new THREE.CylinderGeometry(0.03, 0.03, 4, 6), pipe, -20, 7.4, 2.5); add(new THREE.TorusGeometry(0.25, 0.06, 8, 16, Math.PI * 1.5), pipe, -20, 5.3, 2.5);
  // fuel tanks & crates
  for (let i = 0; i < 3; i++) { add(new THREE.CylinderGeometry(0.9, 0.9, 3.2, 28), i % 2 ? accent : pipe, -34, 1.6, -10.6 + i * 2.1); add(new THREE.TorusGeometry(0.92, 0.05, 8, 28), dark, -34, 2.6, -10.6 + i * 2.1, Math.PI / 2); }
  box(-35.2, -32.8, -11.8, -5.2);
  const crateG = new RoundedBoxGeometry(0.9, 0.75, 0.9, 2, 0.04);
  const crateTex = canvasTex(128, 128, (x) => { x.fillStyle = '#888'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#333'; x.lineWidth = 6; x.strokeRect(3, 3, 122, 122); x.beginPath(); x.moveTo(0, 0); x.lineTo(128, 128); x.moveTo(128, 0); x.lineTo(0, 128); x.lineWidth = 4; x.stroke(); x.fillStyle = '#222'; x.fillRect(34, 50, 60, 28); });
  for (let i = 0; i < 24; i++) {
    const c = i % 4, r = Math.floor(i / 4) % 2, lay = Math.floor(i / 8);
    const m = new THREE.Mesh(crateG, new THREE.MeshStandardMaterial({ map: crateTex, color: 0x777, metalness: 0.5, roughness: 0.5, emissive: 0, emissiveIntensity: 0.25 }));
    m.position.set(-34.8 + c * 0.95, 0.375 + lay * 0.76, 11.3 - r * 0.95); m.rotation.y = (Math.random() - .5) * 0.12; m.visible = false; ship.add(m); SHIP.crates.push(m);
  }
  box(-35.6, -30.6, 9.3, 12);
  sign('HANGAR', 'LANDING PAD 1', '#e0b030', -10.05, 4.2, 0, -Math.PI / 2, 4);
  const incTex = canvasTex(512, 256, () => { }); incTex.userData.kind = 'incident'; incTex.userData.color = '#ffb547'; SHIP.screens.push(incTex);
  add(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshStandardMaterial({ map: incTex, emissive: 0xffffff, emissiveMap: incTex, emissiveIntensity: 0.7 }), -10.06, 2.4, 5, 0, -Math.PI / 2);
  const bigCnt = liveScreenTex('count', '#ff8a5a');
  add(new RoundedBoxGeometry(4.4, 2.8, 0.1, 2, 0.04), dark, -10.1, 6.8, -5, 0, -Math.PI / 2);
  add(new THREE.PlaneGeometry(4.2, 2.62), new THREE.MeshBasicMaterial({ map: bigCnt }), -10.16, 6.8, -5, 0, -Math.PI / 2);
  spot(-24, 10.8, -4, -24, 0, -2, 0xffe6c8, 120, 0.9, 24); spot(-17, 10.8, 5, -17, 0, 4, 0xffe6c8, 90, 0.9, 22);
  // ================= MAIN DECK  x[-10,6] z[-4,4]
  room({ x0: -10, x1: 6, z0: -4, z1: 4, h: 3.6, doors: [{ side: 'w', a: -1.6, b: 1.6, h: 3.2 }, { side: 'e', a: -1.5, b: 1.5, h: 3.0 }, { side: 'n', a: -4.2, b: -1.8, h: 2.8 }, { side: 's', a: -4.2, b: -1.8, h: 2.8 }] });
  add(uvPlane(16, 2.4, 1, 1), grateMat, -2, 0.012, 0, -Math.PI / 2);
  for (const z of [-1.18, 1.18]) add(new THREE.BoxGeometry(16, 0.03, 0.05), glow(0x4fd8ff, 1.6), -2, 0.02, z);
  for (let x = -9; x <= 5; x += 2) { add(new THREE.BoxGeometry(0.24, 0.24, 8), frame, x, 3.48, 0); add(new THREE.BoxGeometry(0.06, 0.02, 7.4), glow(0xcfeeff, 1.4), x, 3.355, 0); }
  for (const sz of [-1, 1]) [[0.04, pipe, 0], [0.032, accent, 0.09], [0.028, dark, -0.09]].forEach(([r, m, dz]) => add(new THREE.CylinderGeometry(r, r, 16, 12), m, -2, 3.2 + r, sz * 3.8 + dz, 0, 0, Math.PI / 2));
  spot(-7, 3.5, 0, -7, 0, 0, 0xffe6c8, 22, 1.1, 9); spot(-1, 3.5, 0, -1, 0, 0, 0xffe6c8, 22, 1.1, 9); spot(4, 3.5, 0, 4, 0, 0, 0xffe6c8, 18, 1.1, 9);
  sign('MAIN DECK', 'WORKSHOP · LOCKER · ENGINEERING', '#8ae9ff', -9.94, 3.0, 0, Math.PI / 2, 2.6);
  sign('CANTEEN', '', '#79f2a6', -3, 3.15, -3.94, 0, 1.8);
  sign('ENGINE ROOM', '', '#ff6a4a', -3, 3.15, 3.94, Math.PI, 1.8);
  sign('BRIDGE', '', '#5fb8ff', 5.94, 3.3, 0, -Math.PI / 2, 1.8);
  sign('MUSEUM', 'ORES YOU HAVE MINED', '#c9a0ff', 2.8, 2.95, -3.94, 0, 2.4);
  // ---- consoles
  const prof = new THREE.Shape(); prof.moveTo(-0.36, 0); prof.lineTo(0.22, 0); prof.lineTo(0.22, 0.07); prof.lineTo(0.17, 0.1); prof.lineTo(0.17, 0.74); prof.lineTo(0.42, 0.86); prof.lineTo(0.42, 0.92); prof.lineTo(-0.08, 1.0); prof.lineTo(-0.36, 1.0); prof.lineTo(-0.36, 0);
  const deskG = new THREE.ExtrudeGeometry(prof, { depth: 1.9, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 }); deskG.translate(0, 0, -0.95); deskG.rotateY(-Math.PI / 2);
  const keysTex = canvasTex(256, 64, (x) => { x.fillStyle = '#0b0e12'; x.fillRect(0, 0, 256, 64); for (let j = 0; j < 3; j++) for (let i = 0; i < 16; i++) { x.fillStyle = (i + j) % 5 ? 'rgba(160,200,220,.35)' : 'rgba(255,180,80,.8)'; x.fillRect(6 + i * 15.5, 6 + j * 19, 12, 14); } });
  const defs = [
    { id: 'market', name: 'Trade Terminal', sub: 'SELL YOUR ORE', color: '#ffb547', x: -13.2, z: -11.45, ry: 0, lines: ['ORE PRICE INDEX ▲ 2.4%', 'PAD 1 · CARGO LINK'] },
    { id: 'lservice', name: 'Lander Service', sub: 'LANDER UPGRADES', color: '#79f2a6', x: -13.2, z: 11.45, ry: Math.PI, lines: ['CARGO HOLD · COMPACTOR', 'NAVIGATOR · HOP'] },
    { id: 'upgrade', name: 'Workshop', sub: 'TOOLS', color: '#8ae9ff', x: -7.4, z: -3.45, ry: 0, lines: ['TOOL BENCH', 'FABRICATOR ONLINE'] },
    { id: 'suit', name: 'Suit Locker', sub: 'SUIT UPGRADES', color: '#c9a0ff', x: -7.4, z: 3.45, ry: Math.PI, lines: ['O2 · CARGO · BOOTS', 'JETPACK RACK'] },
    { id: 'guns', name: 'Engineering', sub: 'SHIP GUNS', color: '#ff6a4a', x: 2.6, z: 3.45, ry: Math.PI, lines: ['BATTERY STATUS · ARMED', 'TARGET · NEMESIS'] },
    { id: 'nav', name: 'Navigation', sub: 'NAVIGATION', color: '#5fb8ff', x: 13.6, z: 0, ry: -Math.PI / 2, lines: [] },
  ];
  for (const d of defs) {
    const g = new THREE.Group(); g.position.set(d.x, 0, d.z); g.rotation.y = d.ry; ship.add(g);
    const c = new THREE.Color(d.color);
    const a2 = (geo, mat, x, y, z, rx = 0, ry = 0) => add(geo, mat, x, y, z, rx, ry, 0, g);
    a2(deskG, frame, 0, 0, 0);
    a2(new THREE.PlaneGeometry(1.6, 0.36), new THREE.MeshStandardMaterial({ map: keysTex, emissive: 0xffffff, emissiveMap: keysTex, emissiveIntensity: 0.9, roughness: 0.3 }), 0, 0.885, 0.17, -Math.PI / 2 + 0.45);
    a2(new THREE.BoxGeometry(1.9, 0.025, 0.025), glow(c, 2.6), 0, 0.88, 0.43);
    a2(new THREE.CylinderGeometry(0.03, 0.04, 0.45, 12), pipe, 0, 1.15, -0.26);
    const st = liveScreenTex(d.id === 'nav' ? 'nav' : 'title', d.color); Object.assign(st.userData, { title: d.name, sub: d.sub, lines: d.lines });
    const side1 = liveScreenTex(Math.random() > .5 ? 'graph' : 'bars', d.color), side2 = liveScreenTex(d.id === 'guns' ? 'count' : 'bars', d.color);
    const scrG = new THREE.Group(); scrG.position.set(0, 1.55, -0.22); scrG.rotation.x = -0.1; g.add(scrG);
    [[0, 0, st, 1.0], [-0.83, 0.42, side1, 0.62], [0.83, -0.42, side2, 0.62]].forEach(([x, ry, tex, w]) => {
      const sg = new THREE.Group(); sg.position.set(x, 0, Math.abs(ry) * 0.25); sg.rotation.y = ry; scrG.add(sg);
      add(new RoundedBoxGeometry(w + 0.06, 0.66, 0.05, 2, 0.02), dark, 0, 0, -0.03, 0, 0, 0, sg);
      add(new THREE.PlaneGeometry(w, 0.6), new THREE.MeshBasicMaterial({ map: tex }), 0, 0, 0.0, 0, 0, 0, sg);
    });
    const l = new THREE.PointLight(c, 3.5, 4.5, 1.6); l.position.set(0, 1.5, 0.7); g.add(l);
    a2(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshBasicMaterial({ map: radialTex, color: c, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0.006, 0.5, -Math.PI / 2);
    const hm = new THREE.MeshBasicMaterial({ color: c, wireframe: true, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
    let holo = null;
    if (d.id === 'upgrade') holo = new THREE.Mesh(new THREE.TorusKnotGeometry(0.15, 0.035, 90, 8), hm);
    else if (d.id === 'market') holo = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), hm);
    else if (d.id === 'guns') holo = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18, 1), hm);
    else if (d.id === 'suit') holo = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.2, 4, 8), hm);
    else if (d.id === 'lservice') holo = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.32, 6), hm);
    if (holo) { holo.position.set(0, 2.25, -0.2); g.add(holo); SHIP.holos.push(holo); }
    const front = new THREE.Vector3(Math.sin(d.ry), 0, Math.cos(d.ry));
    SHIP.stations.push({ ...d, pos: new THREE.Vector3(d.x, 0, d.z), front });
    const hx = Math.abs(front.z) > 0.5 ? 1.0 : 0.45, hz = Math.abs(front.z) > 0.5 ? 0.45 : 1.0;
    box(d.x - hx, d.x + hx, d.z - hz, d.z + hz);
  }
  // ---- war table (centre of main deck)
  const ht = new THREE.Group(); ht.position.set(-0.6, 0, 0); ship.add(ht);
  add(new THREE.CylinderGeometry(0.45, 0.7, 0.82, 48), frame, 0, 0.41, 0, 0, 0, 0, ht);
  add(new THREE.CylinderGeometry(1.15, 1.05, 0.09, 64), dark, 0, 0.86, 0, 0, 0, 0, ht);
  add(new THREE.CylinderGeometry(1.06, 1.06, 0.02, 64), new THREE.MeshPhysicalMaterial({ color: 0x0a2030, metalness: 0.2, roughness: 0.05, clearcoat: 1, emissive: 0x0a3a50, emissiveIntensity: 0.6 }), 0, 0.915, 0, 0, 0, 0, ht);
  add(new THREE.TorusGeometry(1.12, 0.018, 8, 96), glow(0x4fe0ff, 2.6), 0, 0.91, 0, Math.PI / 2, 0, 0, ht);
  add(new THREE.ConeGeometry(0.75, 0.95, 48, 1, true), new THREE.MeshBasicMaterial({ color: 0x4fe0ff, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), 0, 1.4, 0, Math.PI, 0, 0, ht);
  const H = new THREE.Group(); H.position.set(0, 1.72, 0); ht.add(H);
  const earth = new THREE.Mesh(new THREE.SphereGeometry(0.3, 64, 40), holoEarthMat); H.add(earth);
  const nemesis = new THREE.Mesh(rockGeos[2], new THREE.MeshBasicMaterial({ color: 0xff7a3a, wireframe: true, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })); nemesis.scale.setScalar(0.06); H.add(nemesis);
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(1.0, 0.35, -0.75), new THREE.Vector3(0.9, -0.1, 0.4), new THREE.Vector3(0.21, 0.05, 0.21));
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(80)), new THREE.LineDashedMaterial({ color: 0xff7a3a, dashSize: 0.04, gapSize: 0.025, transparent: true, opacity: 0.8 })); line.computeLineDistances(); H.add(line);
  const imp = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTex, color: 0xff4a2a, blending: THREE.AdditiveBlending, depthWrite: false })); imp.position.copy(curve.getPoint(1)); imp.scale.setScalar(0.12); H.add(imp);
  const lblTex = canvasTex(512, 128, () => { }); const lbl = new THREE.Sprite(new THREE.SpriteMaterial({ map: lblTex, transparent: true, depthWrite: false })); lbl.scale.set(0.9, 0.225, 1); lbl.position.set(0, 0.55, 0); H.add(lbl);
  const hl = new THREE.PointLight(0x4fe0ff, 3, 4, 1.6); hl.position.set(0, 1.4, 0); ht.add(hl);
  SHIP.holo = { H, earth, nemesis, curve, imp, lblTex };
  SHIP.stations.push({ id: 'briefing', name: 'Mission Table', round: true, rad: 2.3, pos: new THREE.Vector3(-0.6, 0, 0), front: new THREE.Vector3(1, 0, 0) });
  circ(-0.6, 0, 1.3);
  // ---- museum cases (north wall, east of the canteen door)
  SHIP.cases = [];
  for (let i = 0; i < 3; i++) {
    const x = 1.0 + i * 1.3, g = new THREE.Group(); g.position.set(x, 0, -3.55); ship.add(g);
    add(new RoundedBoxGeometry(1.0, 0.9, 0.7, 2, 0.03), dark, 0, 0.45, 0, 0, 0, 0, g);
    add(new THREE.BoxGeometry(0.96, 0.8, 0.66), glassM, 0, 1.3, 0, 0, 0, 0, g);
    add(new THREE.BoxGeometry(0.96, 0.03, 0.66), glow(0xc9a0ff, 1.8), 0, 1.71, 0, 0, 0, 0, g);
    for (let k = 0; k < 2; k++) { const rk = RK[i * 2 + k]; const m = add(chunkGeo, oreMats[rk], -0.22 + k * 0.44, 1.2, 0, 0, 0, 0, g); m.scale.setScalar(0.13); m.visible = false; m.userData.res = rk; SHIP.cases.push(m); }
    box(x - 0.55, x + 0.55, -4, -3.15);
  }
  SHIP.stations.push({ id: 'museum', name: 'Museum: what you’ve mined', round: true, rad: 1.9, pos: new THREE.Vector3(2.3, 0, -2.6), front: new THREE.Vector3(0, 0, -1) });
  // ---- robot vacuum
  const vac = new THREE.Group(); ship.add(vac); vac.position.set(-4, 0, 1.6);
  add(new THREE.CylinderGeometry(0.2, 0.21, 0.09, 32), new THREE.MeshPhysicalMaterial({ color: 0xe8e6de, roughness: 0.35, clearcoat: 0.8 }), 0, 0.06, 0, 0, 0, 0, vac);
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 20), glow(0x79f2a6, 2), 0.06, 0.11, 0, 0, 0, 0, vac);
  add(new THREE.BoxGeometry(0.2, 0.03, 0.06), dark, 0.18, 0.04, 0, 0, 0, 0, vac);
  SHIP.vac = { g: vac, dir: Math.random() * 6, t: 0 };
  SHIP.stations.push({ id: 'vacuum', name: 'Pet the cleaning robot', round: true, rad: 1.2, pos: vac.position, front: new THREE.Vector3(1, 0, 0) });

  // ================= CANTEEN  x[-7,1] z[-11,-4]
  room({ x0: -7, x1: 1, z0: -11, z1: -4, h: 3.2, doors: [{ side: 's', a: -4.2, b: -1.8, h: 2.8 }] });
  const pl = new THREE.PointLight(0xffd2a0, 10, 10, 1.5); pl.position.set(-3, 2.9, -7.5); ship.add(pl);
  add(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 24), glow(0xffe0b8, 2), -3, 3.17, -7.5);
  // table + benches
  add(new RoundedBoxGeometry(2.6, 0.07, 1.1, 2, 0.02), wood, -3, 0.76, -7.6); for (const [lx, lz] of [[-1.1, -0.4], [1.1, -0.4], [-1.1, 0.4], [1.1, 0.4]]) add(new THREE.CylinderGeometry(0.04, 0.04, 0.74, 8), pipe, -3 + lx, 0.37, -7.6 + lz);
  for (const dz of [-0.95, 0.95]) add(new RoundedBoxGeometry(2.4, 0.08, 0.38, 2, 0.02), fabric, -3, 0.45, -7.6 + dz);
  box(-4.4, -1.6, -8.75, -6.45);
  // counter with coffee machine + ration dispenser
  add(new RoundedBoxGeometry(4.2, 0.92, 0.65, 2, 0.03), frame, -4.6, 0.46, -10.6); add(new THREE.BoxGeometry(4.2, 0.04, 0.68), new THREE.MeshPhysicalMaterial({ color: 0xd8dcdf, roughness: 0.2, metalness: 0.3, clearcoat: 1 }), -4.6, 0.94, -10.6);
  box(-6.75, -2.45, -11, -10.2);
  const coffee = new THREE.Group(); coffee.position.set(-5.8, 0.96, -10.7); ship.add(coffee);
  add(new RoundedBoxGeometry(0.5, 0.62, 0.4, 3, 0.04), accent, 0, 0.31, 0, 0, 0, 0, coffee); add(new THREE.BoxGeometry(0.34, 0.16, 0.05), glow(0xffb547, 1.6), 0, 0.46, 0.2, 0, 0, 0, coffee);
  add(new THREE.CylinderGeometry(0.05, 0.04, 0.09, 16), new THREE.MeshStandardMaterial({ color: 0xf2f2ea, roughness: 0.4 }), 0, 0.06, 0.12, 0, 0, 0, coffee);
  SHIP.stations.push({ id: 'coffee', name: 'Coffee ₵25: +20 sec oxygen next shift', round: true, rad: 1.5, pos: new THREE.Vector3(-5.8, 0, -9.9), front: new THREE.Vector3(0, 0, -1) });
  const ration = new THREE.Group(); ration.position.set(-4.3, 0.96, -10.7); ship.add(ration);
  add(new RoundedBoxGeometry(0.7, 0.8, 0.4, 3, 0.04), pipe, 0, 0.4, 0, 0, 0, 0, ration); add(new THREE.PlaneGeometry(0.5, 0.28), new THREE.MeshStandardMaterial({ map: signTex('FOOD', 'RATION', '#79f2a6', 256, 128), emissive: 0xffffff, emissiveMap: signTex('FOOD', 'RATION', '#79f2a6', 256, 128), emissiveIntensity: 0.6 }), 0, 0.52, 0.205, 0, 0, 0, ration);
  SHIP.stations.push({ id: 'ration', name: 'Ration pack ₵40: +15% hit power next shift', round: true, rad: 1.5, pos: new THREE.Vector3(-4.3, 0, -9.9), front: new THREE.Vector3(0, 0, -1) });
  // old PC
  const pc = new THREE.Group(); pc.position.set(0.2, 0, -10.2); pc.rotation.y = -0.6; ship.add(pc);
  add(new RoundedBoxGeometry(1.1, 0.75, 0.6, 2, 0.02), wood, 0, 0.375, 0, 0, 0, 0, pc);
  add(new RoundedBoxGeometry(0.5, 0.42, 0.44, 3, 0.05), new THREE.MeshStandardMaterial({ color: 0xcfc6ad, roughness: 0.6 }), 0, 0.99, -0.05, 0, 0, 0, pc);
  const pcTex = canvasTex(256, 200, (x) => { x.fillStyle = '#052a12'; x.fillRect(0, 0, 256, 200); x.fillStyle = '#5aff8a'; x.font = '700 20px monospace'; ['C:\\NEMESIS> DIR', ' CONTRIB.EXE', ' BETS.DAT', ' DOOM.TXT', 'C:\\NEMESIS> _'].forEach((l, i) => x.fillText(l, 12, 34 + i * 30)); });
  add(new THREE.PlaneGeometry(0.4, 0.31), new THREE.MeshStandardMaterial({ map: pcTex, emissive: 0xffffff, emissiveMap: pcTex, emissiveIntensity: 0.9 }), 0, 1.0, 0.175, 0, 0, 0, pc);
  add(new THREE.BoxGeometry(0.45, 0.03, 0.16), new THREE.MeshStandardMaterial({ color: 0xcfc6ad }), 0, 0.77, 0.2, 0, 0, 0, pc);
  box(-0.6, 1, -11, -9.5);
  SHIP.stations.push({ id: 'contrib', name: 'Old PC: digging records', round: true, rad: 1.6, pos: new THREE.Vector3(0.0, 0, -9.6), front: new THREE.Vector3(0, 0, -1) });
  // boombox + plants + poster
  const bb = new THREE.Group(); bb.position.set(-2.4, 0.8, -7.8); ship.add(bb);
  add(new RoundedBoxGeometry(0.44, 0.22, 0.13, 3, 0.03), new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.5 }), 0, 0.11, 0, 0, 0, 0, bb);
  for (const sx of [-0.13, 0.13]) add(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 20), pipe, sx, 0.11, 0.066, Math.PI / 2, 0, 0, bb);
  SHIP.stations.push({ id: 'boombox', name: 'Boombox on/off', round: true, rad: 1.4, pos: new THREE.Vector3(-2.4, 0, -7.0), front: new THREE.Vector3(0, 0, -1) });
  const leaf = new THREE.MeshStandardMaterial({ color: 0x3f8a3a, roughness: 0.7, side: THREE.DoubleSide });
  for (const [px, pz] of [[-6.5, -4.6], [0.5, -4.6], [-6.5, -8.5]]) {
    add(new THREE.CylinderGeometry(0.22, 0.17, 0.42, 20), accent, px, 0.21, pz);
    for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; const lf = add(new THREE.ConeGeometry(0.07, 0.6, 6), leaf, px + Math.cos(a) * 0.08, 0.7, pz + Math.sin(a) * 0.08); lf.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); }
    circ(px, pz, 0.3);
  }
  const poster = canvasTex(256, 360, (x) => { x.fillStyle = '#ffb547'; x.fillRect(0, 0, 256, 360); x.fillStyle = '#1b1d20'; x.beginPath(); x.arc(128, 150, 80, 0, 7); x.fill(); x.fillStyle = '#ffb547'; x.beginPath(); x.arc(160, 120, 26, 0, 7); x.fill(); x.fillStyle = '#1b1d20'; x.font = '900 46px "Noto Sans KR"'; x.fillText('DIG!', 70, 290); x.font = '700 22px Rajdhani'; x.fillText('EVERY m³ COUNTS', 38, 330); });
  add(new THREE.PlaneGeometry(0.9, 1.26), new THREE.MeshStandardMaterial({ map: poster, roughness: 0.7 }), -6.97, 1.7, -7.5, 0, Math.PI / 2);

  // ================= ENGINE ROOM  x[-7,1] z[4,11]
  room({ x0: -7, x1: 1, z0: 4, z1: 11, h: 4.5, floor: grateMat, doors: [{ side: 'n', a: -4.2, b: -1.8, h: 2.8 }] });
  add(new THREE.PlaneGeometry(8, 7), dark, -3, -0.3, 7.5, -Math.PI / 2);
  const reactor = new THREE.Group(); reactor.position.set(-3, 0, 7.6); ship.add(reactor);
  add(new THREE.CylinderGeometry(1.3, 1.5, 0.6, 48), frame, 0, 0.3, 0, 0, 0, 0, reactor);
  add(new THREE.CylinderGeometry(0.75, 0.75, 3.2, 40, 1, true), glassM, 0, 2.2, 0, 0, 0, 0, reactor);
  const core = add(new THREE.CylinderGeometry(0.35, 0.35, 3.0, 32), glow(0x4fe0ff, 3.5), 0, 2.2, 0, 0, 0, 0, reactor);
  const rings = []; for (let i = 0; i < 3; i++) rings.push(add(new THREE.TorusGeometry(0.95, 0.06, 10, 48), accent, 0, 1.2 + i * 1.0, 0, Math.PI / 2, 0, 0, reactor));
  add(new THREE.CylinderGeometry(1.0, 1.2, 0.5, 48), frame, 0, 4.05, 0, 0, 0, 0, reactor);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 12), pipe, Math.cos(a) * 1.25, 1.9, Math.sin(a) * 1.25, 0, 0, 0, reactor); }
  for (const [tx, tz] of [[3.5, 0], [-3.5, 0], [0, 3.2]]) { const l = Math.hypot(tx, tz); const pp = add(new THREE.CylinderGeometry(0.12, 0.12, l, 12), pipe, tx / 2, 3.6, tz / 2, 0, 0, Math.PI / 2, reactor); pp.rotation.set(0, -Math.atan2(tz, tx), Math.PI / 2); }
  const rl = new THREE.PointLight(0x4fe0ff, 14, 10, 1.5); rl.position.set(-3, 2.2, 7.6); ship.add(rl);
  circ(-3, 7.6, 1.7);
  SHIP.reactor = { core, rings };
  // reactor cabinet with contribution screen
  const cab = new THREE.Group(); cab.position.set(0.55, 0, 8.6); cab.rotation.y = -Math.PI / 2; ship.add(cab);
  add(new RoundedBoxGeometry(2.0, 2.3, 0.7, 2, 0.04), frame, 0, 1.15, 0, 0, 0, 0, cab);
  const conTex = liveScreenTex('contrib', '#79f2a6');
  add(new THREE.PlaneGeometry(1.7, 1.06), new THREE.MeshBasicMaterial({ map: conTex }), 0, 1.45, 0.36, 0, 0, 0, cab);
  add(new THREE.BoxGeometry(2.0, 0.04, 0.04), glow(0x79f2a6, 2), 0, 0.3, 0.36, 0, 0, 0, cab);
  box(0.1, 1, 7.6, 9.6);
  SHIP.stations.push({ id: 'contrib', name: 'Reactor screen: who dug how many m³', round: true, rad: 1.9, pos: new THREE.Vector3(-0.4, 0, 8.6), front: new THREE.Vector3(1, 0, 0) });
  const hz = canvasTex(256, 64, (x) => { for (let i = -4; i < 20; i++) { x.fillStyle = i % 2 ? '#e0b030' : '#1d1f23'; x.beginPath(); x.moveTo(i * 16, 64); x.lineTo(i * 16 + 16, 64); x.lineTo(i * 16 + 48, 0); x.lineTo(i * 16 + 32, 0); x.fill(); } });
  add(new THREE.RingGeometry(1.75, 2.0, 48), new THREE.MeshStandardMaterial({ map: hz, roughness: 0.6 }), -3, 0.02, 7.6, -Math.PI / 2);

  // ================= BRIDGE  x[6,15] z[-5,5]
  room({ x0: 6, x1: 15, z0: -5, z1: 5, h: 4, doors: [{ side: 'w', a: -1.5, b: 1.5, h: 3.0 }], skip: ['e'] });
  add(new THREE.PlaneGeometry(10, 4), glassM, 15, 2, 0, 0, -Math.PI / 2);
  for (const z of [-3, -1, 1, 3]) add(new THREE.BoxGeometry(0.18, 4, 0.14), frame, 14.95, 2, z);
  add(new THREE.BoxGeometry(0.3, 0.9, 10), frame, 14.9, 0.45, 0); add(new THREE.BoxGeometry(0.3, 0.2, 10), frame, 14.9, 3.92, 0);
  SHIP.walk[SHIP.walk.length - 1].x1 = 14.4;
  spot(10, 3.9, 0, 10, 0, 0, 0xcfe0ff, 16, 1.1, 9);
  for (const sz of [-1, 1]) {
    const s = new THREE.Group(); s.position.set(12.3, 0, sz * 1.4); s.rotation.y = -Math.PI / 2; ship.add(s);
    add(new THREE.CylinderGeometry(0.08, 0.22, 0.42, 16), frame, 0, 0.21, 0, 0, 0, 0, s);
    add(new RoundedBoxGeometry(0.58, 0.14, 0.58, 3, 0.05), fabric, 0, 0.5, 0, 0, 0, 0, s);
    add(new RoundedBoxGeometry(0.56, 0.78, 0.14, 3, 0.05), fabric, 0, 0.95, 0.3, -0.18, 0, 0, s);
    add(new RoundedBoxGeometry(0.34, 0.2, 0.12, 3, 0.04), fabric, 0, 1.43, 0.4, -0.18, 0, 0, s);
    for (const sx of [-1, 1]) add(new RoundedBoxGeometry(0.08, 0.06, 0.46, 2, 0.02), accent, sx * 0.33, 0.68, 0.02, 0, 0, 0, s);
    box(11.95, 12.65, sz * 1.4 - 0.36, sz * 1.4 + 0.36);
  }
  // ship control (switches)
  const scg = new THREE.Group(); scg.position.set(11.4, 0, -4.4); ship.add(scg);
  add(new RoundedBoxGeometry(2.2, 1.0, 0.7, 2, 0.03), frame, 0, 0.5, 0, 0, 0, 0, scg);
  SHIP.switches = [];
  for (let i = 0; i < 5; i++) { add(new THREE.BoxGeometry(0.22, 0.04, 0.3), dark, -0.8 + i * 0.4, 1.02, 0.1, 0, 0, 0, scg); const sw_ = add(new THREE.BoxGeometry(0.05, 0.14, 0.05), glow(i === 0 ? 0xff5a3a : 0x79f2a6, 2), -0.8 + i * 0.4, 1.1, 0.1, 0.5, 0, 0, scg); SHIP.switches.push(sw_); }
  const swTex = signTex('SHIP CONTROL', 'GUNS · GRAVITY · LIGHTS', '#79f2a6');
  add(new THREE.PlaneGeometry(2.0, 0.5), new THREE.MeshStandardMaterial({ map: swTex, emissive: 0xffffff, emissiveMap: swTex, emissiveIntensity: 0.6 }), 0, 1.6, -0.3, 0, 0, 0, scg);
  box(10.25, 12.55, -5, -4.0);
  SHIP.stations.push({ id: 'shipctl', name: 'Ship Control: gun switch', round: true, rad: 1.8, pos: new THREE.Vector3(11.4, 0, -3.6), front: new THREE.Vector3(0, 0, -1) });
  SHIP.stations.push({ id: 'gunseat', name: 'Pilot seat: fire the ship guns (once a day)', round: true, rad: 1.1, pos: new THREE.Vector3(11.7, 0, 1.4), front: new THREE.Vector3(1, 0, 0) });
  // telescope
  const tel = new THREE.Group(); tel.position.set(13.6, 0, 3.6); ship.add(tel);
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; const leg = add(new THREE.CylinderGeometry(0.02, 0.025, 1.3, 8), pipe, Math.cos(a) * 0.25, 0.62, Math.sin(a) * 0.25, 0, 0, 0, tel); leg.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); }
  const tube = new THREE.Group(); tube.position.y = 1.3; tube.rotation.set(0, Math.PI / 2 + 0.4, 0.35); tel.add(tube);
  add(new THREE.CylinderGeometry(0.11, 0.09, 0.95, 24), new THREE.MeshPhysicalMaterial({ color: 0xe8e6de, roughness: 0.3, clearcoat: 1 }), 0, 0, 0, 0, 0, Math.PI / 2, tube);
  add(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 24), accent, 0.45, 0, 0, 0, 0, Math.PI / 2, tube);
  circ(13.6, 3.6, 0.45);
  SHIP.stations.push({ id: 'telescope', name: 'Telescope: look at Earth', round: true, rad: 1.6, pos: new THREE.Vector3(13.6, 0, 3.6), front: new THREE.Vector3(1, 0, 0) });
  const brTex = liveScreenTex('count', '#5fb8ff');
  add(new RoundedBoxGeometry(2.4, 1.5, 0.08, 2, 0.03), dark, 9.5, 2.3, 4.94, 0, Math.PI); add(new THREE.PlaneGeometry(2.25, 1.4), new THREE.MeshBasicMaterial({ map: brTex }), 9.5, 2.3, 4.89, 0, Math.PI);
  // the lander ramp is how you go out
  SHIP.stations.push({ id: 'lander', name: 'Board the lander: start shift', round: true, rad: 2.6, pos: new THREE.Vector3(-13.3, 0, 0), front: new THREE.Vector3(-1, 0, 0) });
  // ---- floating motes in main deck
  const n = 500, pos = new Float32Array(n * 3), r = mulberry32(8);
  for (let i = 0; i < n; i++) pos.set([-36 + r() * 51, r() * 6, (r() - .5) * 22], i * 3);
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const motes = new THREE.Points(mg, new THREE.PointsMaterial({ color: 0xfff2dc, size: 0.014, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); ship.add(motes); SHIP.motes = motes;
  updateShipScreens(true);
}
function shipWalk(x, z) { for (const w of SHIP.walk) if (x >= w.x0 && x <= w.x1 && z >= w.z0 && z <= w.z1) return true; return false; }
const srcName = id => (TOOLS.find(t => t.id === id) || GUNS.find(g => g.id === id) || CHARGES.find(c => 'c_' + c.id === id) || DRONES.find(d => d.id === id) || { name: { rig: 'Mining Rig', hand: 'Hands', rock: 'Ore rocks' }[id] || id }).name;
let shipScrT = 0;
function updateShipScreens(all = false) {
  for (const t of SHIP.screens) if (all || t.userData.kind !== 'title' || Math.random() < 0.3) drawLive(t);
  const h = SHIP.holo; if (!h) return;
  const dl = Math.max(0, 91 - S.day), p = clamp(S.removed / GOAL, 0, 1);
  const x = h.lblTex.userData.ctx; x.clearRect(0, 0, 512, 128);
  x.fillStyle = dl <= 10 ? '#ff6a5a' : '#ffb54a'; x.font = '900 64px Rajdhani'; x.textAlign = 'center'; x.fillText(`IMPACT  T-${dl}`, 256, 64);
  x.fillStyle = '#8ae9ff'; x.font = '700 30px Rajdhani'; x.fillText(`NEMESIS ${(100 - p * 100).toFixed(1)}% LEFT`, 256, 108); x.textAlign = 'left';
  h.lblTex.needsUpdate = true;
  h.nemesis.position.copy(h.curve.getPoint(clamp((S.day - 1) / 90, 0, 0.97)));
  h.nemesis.scale.setScalar(0.03 + 0.05 * (1 - p));
}
function updateCrates() {
  const list = []; for (const k of RK) { const n = (S.storage.raw[k] || 0) + (S.storage.ref[k] || 0); for (let i = 0; i < Math.ceil(n / 4); i++) list.push(k); }
  SHIP.crates.forEach((c, i) => { const k = list[i]; c.visible = !!k; if (k) { c.material.color.set(RES[k].hex).multiplyScalar(0.7); c.material.emissive.set(RES[k].hex); c.material.emissiveIntensity = RES[k].glow ? 0.5 : 0.06; } });
}

// ================================================================ AUDIO
const AU = {
  ctx: null, ok: false,
  init() {
    if (this.ok) return; try {
      const C = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = C.createGain(); this.master.gain.value = 0.75;
      const comp = C.createDynamicsCompressor(); this.master.connect(comp); comp.connect(C.destination);
      const len = C.sampleRate * 2; this.noise = C.createBuffer(1, len, C.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.brown = C.createBuffer(1, len, C.sampleRate); const e = this.brown.getChannelData(0); let last = 0; for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; e[i] = last * 3.5; }
      const G = v => { const g = C.createGain(); g.gain.value = v; return g; };
      const F = (type, f, q = 1) => { const b = C.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
      const O = (type, f) => { const o = C.createOscillator(); o.type = type; o.frequency.value = f; o.start(); return o; };
      // ambient bed
      this.amb = G(0); this.amb.connect(this.master);
      const bn = this.loop(this.brown), lp = F('lowpass', 170); bn.connect(lp); lp.connect(this.amb);
      const lfo = O('sine', 0.06), lg = G(90); lfo.connect(lg); lg.connect(lp.frequency);
      for (const f of [41.2, 61.8, 82.6]) { const o = O('sine', f), g = G(0.03); o.connect(g); g.connect(this.amb); }
      const hn = this.loop(this.noise), hb = F('bandpass', 3200, 6), hg = G(0.012); hn.connect(hb); hb.connect(hg); hg.connect(this.amb);
      const lf2 = O('sine', 0.11), lg2 = G(0.01); lf2.connect(lg2); lg2.connect(hg.gain);
      // suit breathing / hum
      // laser
      this.laserG = G(0); const lf = F('lowpass', 1500, 5); lf.connect(this.laserG); this.laserG.connect(this.master); this.laserF = lf;
      this.lo1 = O('sawtooth', 92); this.lo2 = O('square', 184.6); const g1 = G(0.22), g2 = G(0.08); this.lo1.connect(g1); this.lo2.connect(g2); g1.connect(lf); g2.connect(lf);
      const wob = O('sine', 7), wg = G(6); wob.connect(wg); wg.connect(this.lo1.frequency);
      const ln = this.loop(this.noise), lb = F('bandpass', 2600, 0.9), lng = G(0.45); ln.connect(lb); lb.connect(lng); lng.connect(lf);
      // drill
      this.drillG = G(0); this.drillG.connect(this.master);
      const dO = O('square', 38); this.drillF = dO.frequency; const _d0 = 0, dg = G(0.25), dlp = F('lowpass', 900); dO.connect(dg); dg.connect(dlp);
      const dn = this.loop(this.noise), dnf = F('bandpass', 1300, 0.7), dng = G(0.6); dn.connect(dnf); dnf.connect(dng); dng.connect(dlp);
      const am = G(0.6); dlp.connect(am); am.connect(this.drillG); const amL = O('square', 23), amg = G(0.4); amL.connect(amg); amg.connect(am.gain);
      // jet
      this.jetG = G(0); const jn = this.loop(this.noise), jf = F('bandpass', 550, 0.6); jn.connect(jf); jf.connect(this.jetG); this.jetG.connect(this.master);
      // ship hum
      this.shipG = G(0); this.shipG.connect(this.master);
      for (const f of [50, 100.3, 150.8]) { const o = O('sine', f), g = G(f === 50 ? 0.09 : 0.03); o.connect(g); g.connect(this.shipG); }
      const sn = this.loop(this.brown), sf = F('lowpass', 260); sn.connect(sf); const sg = G(0.35); sf.connect(sg); sg.connect(this.shipG);
      // refinery
      this.refG = G(0); const ro = O('sawtooth', 55), rf = F('lowpass', 400, 3), rl = O('sine', 3), rlg = G(200); rl.connect(rlg); rlg.connect(rf.frequency); ro.connect(rf); rf.connect(this.refG); this.refG.connect(this.master);
      this.ok = true;
    } catch (e) { this.ok = false; }
  },
  loop(buf) { const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, Math.random() * 1.5); return s; },
  set(g, v, t = 0.08) { if (!this.ok) return; g.gain.setTargetAtTime(v, this.ctx.currentTime, t); },
  out(pos) {
    if (!pos) return this.master;
    const p = this.ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 2.5; p.maxDistance = 300; p.rolloffFactor = 1.1;
    if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; } else p.setPosition(pos.x, pos.y, pos.z);
    p.connect(this.master); return p;
  },
  burst({ f = 1500, q = 1, dur = 0.1, gain = 0.3, type = 'bandpass', pos = null, to = null, delay = 0 }) {
    if (!this.ok) return; const C = this.ctx, t = C.currentTime + delay;
    const s = C.createBufferSource(); s.buffer = this.noise; const fl = C.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q; if (to) fl.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = C.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(this.out(pos)); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  },
  tone({ f = 440, f2 = null, type = 'sine', dur = 0.15, gain = 0.2, pos = null, delay = 0, att = 0.005 }) {
    if (!this.ok) return; const C = this.ctx, t = C.currentTime + delay;
    const o = C.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = C.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.out(pos)); o.start(t); o.stop(t + dur + 0.05);
  },
  crack(pos) { this.burst({ f: 900 + Math.random() * 2200, q: 2, dur: 0.05 + Math.random() * 0.06, gain: 0.25, pos }); },
  boom(pos) { this.burst({ f: 900, to: 80, type: 'lowpass', q: 1, dur: 0.9, gain: 0.9, pos }); this.tone({ f: 95, f2: 32, dur: 0.7, gain: 0.6, pos }); for (let i = 0; i < 6; i++) this.burst({ f: 1500 + Math.random() * 2500, q: 3, dur: 0.08, gain: 0.2, pos, delay: 0.05 + Math.random() * 0.4 }); },
  pickup() { const b = 700 + Math.random() * 120; this.tone({ f: b, f2: b * 2, dur: 0.12, gain: 0.12 }); this.tone({ f: b * 1.5, f2: b * 3, dur: 0.1, gain: 0.06, delay: 0.04 }); },
  ui() { this.tone({ f: 1800, dur: 0.04, gain: 0.06, type: 'triangle' }); },
  deny() { this.tone({ f: 220, dur: 0.15, gain: 0.12, type: 'square' }); this.tone({ f: 180, dur: 0.15, gain: 0.12, type: 'square', delay: 0.12 }); },
  buy() { [660, 880, 1320].forEach((f, i) => this.tone({ f, dur: 0.12, gain: 0.1, type: 'triangle', delay: i * 0.07 })); },
  beep(f = 880) { this.tone({ f, dur: 0.1, gain: 0.13, type: 'square' }); },
  radio() { this.burst({ f: 1800, q: 1.2, dur: 0.18, gain: 0.18 }); this.tone({ f: 1250, dur: 0.06, gain: 0.07, type: 'square', delay: 0.16 }); },
  step() { this.burst({ f: 220 + Math.random() * 80, type: 'lowpass', dur: 0.09, gain: 0.12 }); },
  thud() { this.burst({ f: 160, type: 'lowpass', dur: 0.2, gain: 0.35 }); },
  scan() { this.tone({ f: 300, f2: 2200, dur: 0.6, gain: 0.12 }); this.tone({ f: 2200, f2: 1400, dur: 1.2, gain: 0.05, delay: 0.55 }); this.tone({ f: 1100, dur: 0.08, gain: 0.05, delay: 1.0 }); },
  ping() { this.tone({ f: 1760, dur: 0.25, gain: 0.05 }); },
  vent() { this.burst({ f: 3000, to: 900, type: 'bandpass', q: 0.6, dur: 1.2, gain: 0.35 }); this.burst({ f: 6000, type: 'highpass', dur: 0.9, gain: 0.12 }); this.tone({ f: 300, f2: 120, dur: 0.4, gain: 0.08 }); },
  perfect() { this.burst({ f: 4000, to: 1500, type: 'bandpass', q: 0.8, dur: 0.5, gain: 0.3 }); [523, 784, 1046, 1568].forEach((f, i) => this.tone({ f, dur: 0.25, gain: 0.08, type: 'triangle', delay: i * 0.05 })); },
  door() { this.burst({ f: 600, to: 120, type: 'lowpass', dur: 0.9, gain: 0.35 }); this.tone({ f: 80, dur: 0.6, gain: 0.2 }); },
  warp() { this.tone({ f: 60, f2: 900, dur: 2.4, gain: 0.25, type: 'sawtooth', att: 0.4 }); this.burst({ f: 200, to: 4000, dur: 2.5, gain: 0.3, q: 2 }); },
  listener(pos, fwd) {
    if (!this.ok) return; const L = this.ctx.listener;
    if (L.positionX) { L.positionX.value = pos.x; L.positionY.value = pos.y; L.positionZ.value = pos.z; L.forwardX.value = fwd.x; L.forwardY.value = fwd.y; L.forwardZ.value = fwd.z; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; }
    else { L.setPosition(pos.x, pos.y, pos.z); L.setOrientation(fwd.x, fwd.y, fwd.z, 0, 1, 0); }
  },
};

// ================================================================ UI HELPERS
const hud = $('#hud');
const fadeEl = $('#fade');
function fade(on, ms = 500, color = '#000') { fadeEl.style.transition = `opacity ${ms}ms`; fadeEl.style.background = color; fadeEl.style.opacity = on ? 1 : 0; return sleep(ms); }
const radioQ = []; let radioBusy = false;
function radio(text, who = 'Control · HELIX Station') { radioQ.push({ text, who }); if (!radioBusy) nextRadio(); }
function nextRadio() {
  const m = radioQ.shift(), el = $('#radio');
  if (!m) { radioBusy = false; el.classList.remove('on'); return; }
  radioBusy = true; AU.radio(); el.classList.add('on'); el.querySelector('.who').textContent = m.who; const msg = el.querySelector('.msg'); msg.textContent = '';
  let i = 0; const iv = setInterval(() => { i++; msg.textContent = m.text.slice(0, i); if (i >= m.text.length) { clearInterval(iv); setTimeout(nextRadio, 2400 + m.text.length * 35); } }, 24);
}
function feed(html, color = '#8ae9ff') {
  const f = $('#feed'), d = document.createElement('div'); d.innerHTML = html; d.style.borderRightColor = color; f.appendChild(d);
  while (f.children.length > 6) f.removeChild(f.firstChild);
  setTimeout(() => { d.style.opacity = 0; d.style.transform = 'translateX(20px)'; }, 2600); setTimeout(() => d.remove(), 3300);
}
let warnT = 0; function warn(t, dur = 2.5) { const w = $('#warn'); w.textContent = t; w.classList.add('on'); warnT = dur; }
const markerEls = []; for (let i = 0; i < 24; i++) { const e = document.createElement('div'); e.className = 'mk'; e.innerHTML = '<i></i><span></span><br><small></small>'; e.style.display = 'none'; $('#markers').appendChild(e); markerEls.push(e); }

// ================================================================ GAME STATE (runtime)
let mode = 'title', loc = 'surface', uiOpen = null, locked = false, busy = false, time = 0;
const keys = {}; let mouseL = false, mouseR = false, mdx = 0, mdy = 0, spaceEdge = false;
const P = { pos: new THREE.Vector3(0, 0, 11), vel: new THREE.Vector3(), yaw: Math.PI, pitch: -0.05, grounded: false, fuel: 1, phase: 0, stepT: 0, o2: 150, warned: 1, jetting: false, inShadow: 0 };
let heat = 0, overheated = false, tool = 'laser', scanCD = 0, shake = 0, fovZoom = 0, firing = false, crackT = 0, fragT = 0, dustT = 0, glowT = 0, lastFullWarn = 0;
const scan = { active: false, r: 0, max: 0, s: 0 };
let currentTarget = null, refining = null, chatterT = 40;

// ================================================================ INPUT
// Pointer lock: click the view to lock the mouse-look camera, Esc releases it.
const cvs = renderer.domElement;
let shiftLock = false, hadPL = false, fallbackLook = false;
function setLock(on) {
  shiftLock = on; locked = on && !uiOpen;
  document.body.classList.toggle('slock', on && !uiOpen);
  if (on && !uiOpen) { try { const p = cvs.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch (e) { } }
  else if (document.pointerLockElement) { try { document.exitPointerLock(); } catch (e) { } }
  if (!on) { mouseL = mouseR = false; }
  updateLockHint();
}
function updateLockHint() { const h = $('#lockHint'); if (h) { h.classList.toggle('on', mode === 'play' && !uiOpen); h.innerHTML = shiftLock ? '<b>Esc</b> Free the mouse' : '<b>Click</b> the screen to look around'; h.classList.toggle('off', !shiftLock); } }
function lockPointer() { setLock(true); }
cvs.addEventListener('click', () => { if (mode === 'play' && !uiOpen && !shiftLock) setLock(true); });
$('#pause').addEventListener('click', () => { if (mode === 'play' && !uiOpen) setLock(true); });
document.addEventListener('pointerlockchange', () => {
  const has = document.pointerLockElement === cvs;
  if (!has && hadPL && loc === 'gunner') endGunShift();
  if (!has && hadPL && shiftLock && !uiOpen && mode === 'play') setLock(false); // browser Esc released it
  hadPL = has;
});
addEventListener('mousemove', e => { if (locked && !uiOpen) { mdx += e.movementX || 0; mdy += e.movementY || 0; } });
addEventListener('mousedown', e => {
  if (!locked || uiOpen || mode !== 'play') return;
  if (e.button === 0) mouseL = true;
  if (e.button === 2) { mouseR = true; if (loc === 'surface') startScan(); }
});
addEventListener('mouseup', e => { if (e.button === 0) mouseL = false; if (e.button === 2) mouseR = false; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (e.code === 'Tab') e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  if (mode !== 'play') return;
  if (loc === 'gunner') { if (e.code === 'Escape' || e.code === 'KeyE') endGunShift(); else if (e.code === 'KeyX') { GS.manual = !GS.manual; AU.ui(); feed(GS.manual ? 'Manual fire: left-click to shoot where you aim' : 'Auto fire: the guns pick their own targets', '#ffb547'); } return; }
  if (e.code === 'Escape') { if (uiOpen) closePanel(); else if (shiftLock) setLock(false); return; }
  if (e.code === 'Tab' || e.code === 'KeyI') { if (uiOpen === 'inventory') closePanel(); else if (!uiOpen) openPanel('inventory'); return; }
  if (uiOpen) return;
  if (e.code === 'Space') spaceEdge = true;
  const dk = /^Digit([1-8])$/.exec(e.code); if (dk) { const id = S.tools[+dk[1] - 1]; if (id) equipTool(id); }
  if (e.code === 'KeyE') interact();
  if (loc === 'surface') {
    if (e.code === 'KeyG') throwCharge();
    if (e.code === 'KeyV') cycleCharge();
    if (e.code === 'KeyN') placeRig();
    if (e.code === 'KeyB') placeBeacon();
    if (e.code === 'KeyX') toggleAnchor();
    if (e.code === 'KeyT') { if (S.upg.tether) { tetherPull = !tetherPull; AU.ui(); } else { warn('No tether yet. Get it at the Suit Locker'); AU.deny(); } }
    if (e.code === 'KeyL') { if (S.upg.light) { lightOn = !lightOn; AU.ui(); } else { warn('No searchlight yet. Get it at the Suit Locker'); AU.deny(); } }
    if (e.code === 'KeyH') doHop();
  }
});
addEventListener('keyup', e => { keys[e.code] = false; });

function setTool(t) { vmState.want = t; }
function equipTool(id) { if (S.tool === id) return; S.tool = id; vmState.want = curTool().model; AU.ui(); feed(`Equipped: ${curTool().name}`, '#8ae9ff'); }

// ================================================================ CORE ACTIONS
function startScan() {
  if (!S.upg.scanner) { warn('No ore scanner yet. Suit Locker, ₵300'); AU.deny(); return; }
  if (scanCD > 0) { AU.deny(); return; }
  scanCD = 3.5; scan.active = true; scan.r = 0; scan.max = U('scanner'); scan.s = 1; TRI.uScanC.value.copy(P.pos);
  AU.scan(); vmState.scanHold = 2.2;
  let found = 0, rare = 0;
  if (S.upg.scanner >= 6) for (const f of live.finds) if (!f.got && Math.hypot(f.p.x - P.pos.x, f.p.z - P.pos.z) < scan.max) f.revealed = 40;
  for (const d of W.deposits) if (d.alive && (!d.buried || S.upg.scanner >= 4) && Math.hypot(d.x - P.pos.x, d.z - P.pos.z) < scan.max) { d.revealDelay = Math.hypot(d.x - P.pos.x, d.z - P.pos.z) / 70; d.revealed = 40; found++; if (RES[d.type].tier >= 3) rare++; }
  setTimeout(() => { feed(`Scan done · Ore veins: <b>${found}</b>${rare ? ` · <span style="color:#c9a0ff">Rare: ${rare}</span>` : ''}`, '#4fe0ff'); if (rare) AU.ping(); }, (scan.max / 70) * 1000);
}
function cargoRoom(type) { return massOf(S.cargo) + RES[type].mass / compactF(type) <= U('cargo') + 0.001; }
function collectChunk(c) {
  S.cargo[c.type] = (S.cargo[c.type] || 0) + 1; S.stats.mined++; S.found[c.type] = (S.found[c.type] || 0) + 1;
  c.active = false; c.mesh.visible = false; AU.pickup();
  const R = RES[c.type]; feed(`<span class="sw" style="background:${R.hex};color:${R.hex}"></span>+1 ${R.name} <span style="color:#8fb0bf">· You have ${S.cargo[c.type]}</span>`, R.hex);
}
function interact() {
  if (busy) return;
  if (loc === 'surface') { if (nearShip()) enterShip(); }
  else { const st = nearStation(); if (st) shipAction(st); }
}
function shipAction(st) {
  const id = st.id;
  if (id === 'lander') return exitShip();
  if (id === 'gunseat') return startGunShift();
  if (id === 'coffee' || id === 'ration') {
    const c = id === 'coffee' ? 25 : 40; if (S.bonus[id]) { feed('Already set for your next shift', '#8fb0bf'); return; }
    if (S.credits < c) { AU.deny(); feed(`You need ₵${c}`, '#ff6a5a'); return; }
    S.credits -= c; S.bonus[id] = true; AU.buy(); feed(id === 'coffee' ? '☕ Coffee: +20 sec oxygen next shift' : '🍱 Ration pack: +15% hit power next shift', '#79f2a6'); save(); return;
  }
  if (id === 'boombox') { S.music = !S.music; feed(S.music ? 'Boombox ON' : 'Boombox OFF', '#ffb547'); AU.ui(); save(); return; }
  if (id === 'vacuum') { SHIP.vac.pet = 1.5; AU.tone({ f: 880, f2: 1320, dur: 0.18, gain: 0.08 }); AU.tone({ f: 1320, f2: 1760, dur: 0.18, gain: 0.06, delay: 0.15 }); feed('The cleaning robot is happy ♥', '#79f2a6'); return; }
  openPanel(id);
}
function nearShip() { return Math.hypot(P.pos.x - 0, P.pos.z - 10.6) < 3.0; }
function nearStation() {
  const f = new THREE.Vector3(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)); let best = null, bd = 9;
  for (const s of SHIP.stations) {
    const ip = s.round ? s.pos : s.pos.clone().addScaledVector(s.front, 0.95); const d = Math.hypot(P.pos.x - ip.x, P.pos.z - ip.z);
    const to = new THREE.Vector3(s.pos.x - P.pos.x, 0, s.pos.z - P.pos.z).normalize();
    if (d < (s.round ? (s.rad || 2.3) : 1.7) && (f.dot(to) > 0.25 || d < 0.9) && d < bd) { bd = d; best = s; }
  }
  return best;
}
async function enterShip() {
  busy = true; AU.door(); await fade(true, 450);
  const fromSurface = loc === 'surface';
  loc = 'ship'; mainPass.scene = ship; VM.root.visible = false; clearMiningFx();
  P.pos.set(-12.4, 0, 0); P.vel.set(0, 0, 0); P.yaw = -Math.PI / 2; P.pitch = 0;
  const n = countOf(S.cargo), v = valueOf(S.cargo);
  const before = S.removed / GOAL; const gunCash = Math.round((S.hold || 0) * unitVal() + (S.gunEarn || 0)); S.gunEarn = 0; S.hold = 0; clearShiftGear(); S.credits += gunCash; S.stats.earned += gunCash;
  if (fromSurface) { S.sold = {}; S.day += 1; S.log.push({ day: S.day - 1, t: Math.round(shiftVol), where: curAst().name }); if (S.log.length > 40) S.log.shift(); sizeEarth(); }
  for (const k of RK) if (S.cargo[k]) S.storage.raw[k] = (S.storage.raw[k] || 0) + S.cargo[k];
  S.cargo = {}; P.o2 = U('oxygen'); P.fuel = 1; S.stats.trips++;
  if (!S.contracts.length) genContracts();
  updateCrates(); save();
  AU.set(AU.amb, 0.05, 0.5); AU.set(AU.shipG, 0.5, 0.5);
  updateShipScreens(true);
  await sleep(200); fade(false, 700); busy = false;
  if (fromSurface) { if (checkEnding()) return; storyBeats(before); }
  if (fromSurface) radio(`Shift over. You dug ${spaced(shiftVol)} m³${n ? ` · ${n} ore unloaded (worth ₵${fmt(v)})` : ''}${gunCash ? ` · ship guns earned ₵${fmt(gunCash)}` : ''}. Days to impact: ${Math.max(0, 91 - S.day)}.`, 'Ship AI · KESTREL');
}
async function exitShip(site) {
  if (S.upg.navigator && !site && !busy) { openPanel('landing'); return; }
  if (site) { closePanelSilent(); }
  busy = true; AU.door(); await fade(true, 450);
  if (site) { S.site = site; buildAsteroid(curAst(), site); }
  loc = 'surface'; mainPass.scene = surf; VM.root.visible = true;
  P.pos.set(0, getH(0, 11.8), 11.8); P.vel.set(0, 0, 0); P.yaw = Math.PI; P.pitch = -0.05; P.o2 = U('oxygen'); P.warned = 1;
  shiftVol = 0; gunT.length = 0; vmState.want = curTool().model; setupShiftGear();
  shiftRation = S.bonus.ration; if (S.bonus.coffee) P.o2 += 20; const bon = [S.bonus.coffee && 'Oxygen +20 sec', S.bonus.ration && 'Hit power +15%'].filter(Boolean); S.bonus = { coffee: false, ration: false }; if (bon.length) setTimeout(() => feed('Shift bonus: ' + bon.join(' · '), '#79f2a6'), 800);
  if (S.guns.length) setTimeout(() => radio(`Ship guns firing: ${S.guns.length}. Stay out of the red warning circles.`, 'Ship AI · KESTREL'), 1200);
  AU.set(AU.amb, 0.5, 0.5); AU.set(AU.shipG, 0, 0.3);
  await sleep(200); fade(false, 700); busy = false;
}
async function blackout() {
  if (busy) return; busy = true; mode = 'blackout';
  AU.set(AU.laserG, 0); AU.set(AU.drillG, 0); AU.set(AU.jetG, 0);
  radio('Out of oxygen! A rescue drone is on its way. Stay awake!', 'Emergency · Suit System');
  await fade(true, 1800, '#200000');
  let lost = 0; for (const k of RK) if (S.cargo[k]) { const l = Math.ceil(S.cargo[k] / 2); S.cargo[k] -= l; lost += l; }
  S.dur = Math.max(0, S.dur - 0.15); S.day += 1; S.lastIncident = S.day;
  mode = 'play'; busy = false;
  await enterShip();
  radio(`A rescue drone picked you up. You lost ${lost} cargo and spent one more day getting better.`, 'Ship AI · KESTREL');
}
function clearMiningFx() { beamCore.visible = beamGlow.visible = impactSprite.visible = false; impactLight.intensity = 0; vmMuzzle.intensity = 0; AU.set(AU.laserG, 0); AU.set(AU.drillG, 0); AU.set(AU.jetG, 0); }

// ================================================================ STORY
function storyBeats(before) {
  const p = S.removed / GOAL;
  for (let i = S.beats; i < BEATS.length; i++) if (p >= BEATS[i][0]) { radio(BEATS[i][1], 'Earth Defense · EDC'); S.beats = i + 1; }
  const dl = 91 - S.day;
  if (dl === 30 || dl === 10 || dl === 3) radio(`Days to impact: ${dl}. You need to dig about ${fmt(Math.max(0, GOAL - S.removed) / Math.max(1, dl))} m³ a day.`, 'Earth Defense · EDC');
  save();
}
function checkEnding() {
  const p = S.removed / GOAL;
  if (p >= 1) { showEnding(true); return true; }
  if (S.day > 90) { showEnding(false); return true; }
  return false;
}
function showEnding(win) {
  mode = 'ended'; try { document.exitPointerLock(); } catch (e) { }
  const p = clamp(S.removed / GOAL, 0, 1);
  $('#endT').textContent = win ? 'Nemesis Is Gone' : 'IMPACT';
  $('#endT').style.color = win ? 'var(--g)' : 'var(--r)';
  $('#endS').textContent = win ? `DAY ${S.day - 1} · Earth is safe` : `DAY 90 · ${(100 - p * 100).toFixed(1)}% of Nemesis left`;
  $('#endP').textContent = win ? `As the last ore was unloaded, the path of Nemesis vanished from the observatory screens. Trips: ${S.stats.trips}. Ore mined: ${fmt(S.stats.mined)}. The 90-day countdown stopped at ${91 - S.day}.`
    : `Nemesis has entered the atmosphere. You dug away ${Math.round(p * 100)}% of it, and that pushed its path toward the sea, but the giant waves could not be stopped. Try again: faster and deeper.`;
  $('#ending').classList.remove('hidden'); hud.classList.remove('on');
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { }
}

// ================================================================ CONTRACTS
function genContracts() {
  const avail = new Set(); for (const id of S.unlocked) { const a = ASTEROIDS.find(x => x.id === id); for (const k in a.weights) avail.add(k); }
  const pool = [...avail]; const r = Math.random;
  S.contracts = [];
  for (let i = 0; i < 3; i++) {
    const k = pool[Math.floor(r() * pool.length)], R = RES[k];
    const n = Math.max(2, Math.round((8 + r() * 12) * Math.sqrt(14 / R.value) * 1.3));
    S.contracts.push({ res: k, n, reward: Math.round((n * R.value * 1.75 + 60) / 10) * 10, title: TITLES[Math.floor(r() * TITLES.length)], desc: `Deliver ${R.name} ×${n}.` });
  }
}

// ================================================================ PANELS
const pBody = $('#pBody');
function openPanel(id) { uiOpen = id; locked = false; document.body.classList.remove('slock'); try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) { } $('#panel').classList.remove('hidden'); $('#pause').classList.add('hidden'); updateLockHint(); mouseL = mouseR = false; renderPanel(); AU.ui(); }
function closePanel() { uiOpen = null; $('#panel').classList.add('hidden'); AU.ui(); if (mode === 'play') setLock(shiftLock); }
const sw = k => `<span class="sw" style="background:${RES[k].hex};color:${RES[k].hex}"></span>`;
const haveRes2 = k => (S.storage.raw[k] || 0) + (S.storage.ref[k] || 0);
function consume(k, n) { const a = Math.min(n, S.storage.raw[k] || 0); S.storage.raw[k] = (S.storage.raw[k] || 0) - a; S.storage.ref[k] = (S.storage.ref[k] || 0) - (n - a); }
const price = k => Math.round(RES[k].value * (1 + S.upg.refine * 0.06));
const demandOf = k => Math.round((RES[k].tier >= 3 ? 25 : 80) * (1 + S.upg.buyers * 0.2));
const demandF = k => clamp(1 - (S.sold[k] || 0) / demandOf(k) * 0.55, 0.3, 1);
function sellAll(k) { let g = 0; const n = haveRes2(k); for (let i = 0; i < n; i++) { g += price(k) * demandF(k); S.sold[k] = (S.sold[k] || 0) + 1; } S.storage.raw[k] = 0; S.storage.ref[k] = 0; return Math.round(g); }
function pips(lv, max) { const n = Math.min(max, 20); return `<div class="pips">${Array.from({ length: n }, (_, i) => `<i class="${i < Math.round(lv / max * n) ? 'on' : ''}"></i>`).join('')}</div>`; }
function upCard(k) {
  const u = UPG[k], lv = S.upg[k], mx = lv >= u.max, c = upCost(k);
  return `<div class="it"><div class="nm"><span>${u.name}</span><span class="sm">Lv ${lv}/${u.max}</span></div>${pips(lv, u.max)}<div class="ds">${u.desc}</div>
    <div class="big3">${u.fmt(lv)}${mx ? '' : ` <span class="arrow">→</span> <b>${u.fmt(lv + 1)}</b>`}</div>
    <div class="row" style="margin-top:10px"><span class="cost">${mx ? 'Max level' : '₵ ' + fmt(c)}</span>${mx ? '' : `<button data-act="buyup" data-k="${k}" ${S.credits >= c ? '' : 'disabled'}>Buy</button>`}</div></div>`;
}
function nextGoal() {
  const items = [...TOOLS.filter(t => !S.tools.includes(t.id)).map(t => ({ n: t.name, c: t.cost })), ...GUNS.map(g => ({ n: 'Ship gun: ' + g.name, c: g.cost }))].filter(x => x.c > S.credits).sort((a, b) => a.c - b.c);
  const g = items[0]; if (!g) return '';
  return `<div class="goal"><div class="row"><span class="sm">Next goal · <b style="color:var(--t)">${g.n}</b></span><span class="sm">₵${fmt(g.c - S.credits)} to go</span></div><div class="bar"><i style="width:${S.credits / g.c * 100}%;background:var(--a)"></i></div></div>`;
}
function renderPanel() {
  $('#pCred').textContent = `₵ ${fmt(S.credits)}`;
  const T = (t, s) => { $('#pTitle').textContent = t; $('#pSub').textContent = s; };
  let h = '';
  if (uiOpen === 'market') {
    T('Trade Terminal', 'SELL YOUR ORE');
    const ks = RK.filter(k => haveRes2(k) > 0); const tot = ks.reduce((a, k) => a + haveRes2(k) * price(k) * demandF(k), 0);
    h += nextGoal();
    h += `<div class="sellbox"><div><div class="sm">All your stored ore</div><div class="cost" style="font-size:34px">₵ ${fmt(tot)}</div></div><button class="warm bigbtn" data-act="sellall" ${tot ? '' : 'disabled'}>Sell all</button></div>`;
    h += ks.length ? `<table class="t"><tr><th>Ore</th><th style="text-align:right">Amount</th><th style="text-align:right">Each</th><th>Demand today</th></tr>` + ks.map(k => `<tr><td>${sw(k)}${RES[k].name}</td><td class="n">${haveRes2(k)}</td><td class="n">₵${Math.round(price(k) * demandF(k))}</td><td style="min-width:120px"><div class="bar"><i style="width:${demandF(k) * 100}%;background:${demandF(k) > 0.7 ? 'var(--g)' : 'var(--a)'}"></i></div></td></tr>`).join('') + `</table>` : `<p class="sm" style="padding:8px 0">No ore stored. The ore you mine comes here by itself when you board the lander.</p>`;
    h += `<p class="sm" style="margin-top:8px">The more you sell, the lower today’s price gets. Demand comes back every day.</p><h3>Raise your prices</h3><div class="grid">${['refine', 'buyers'].map(upCard).join('')}</div>`;
  } else if (uiOpen === 'upgrade') {
    T('Workshop', 'TOOLS · BOMBS · DRONES');
    h += nextGoal();
    h += `<div class="tabs">${['tools', 'charges', 'drones', 'skills'].map(t => `<button class="${wsTab === t ? '' : 'ghost'}" data-act="wstab" data-k="${t}">${{ tools: 'Hand tools', charges: 'Bombs & gear', drones: 'Drones', skills: 'Upgrades' }[t]}</button>`).join('')}</div>`;
    if (wsTab === 'tools') h += `<div class="grid">` + TOOLS.map(t => {
      const own = S.tools.includes(t.id), eq = S.tool === t.id;
      return `<div class="it ${eq ? 'cur' : ''}"><div class="nm"><span>${t.name}</span><span class="sm">Max hardness ${t.brk}</span></div><div class="ds">${t.desc}</div>
        <div class="stat4"><span><b>${t.dmg}</b>Damage</span><span><b>${t.r}m</b>Radius</span><span><b>${t.rate}</b>Per sec</span><span><b>${t.reach}m</b>Range</span></div>
        <div class="row" style="margin-top:10px">${eq ? '<span class="sm" style="color:var(--g)">Equipped</span>' : own ? `<button class="ghost" data-act="equip" data-k="${t.id}">Equip</button>` : `<span class="cost">₵ ${fmt(t.cost)}</span><button data-act="buytool" data-k="${t.id}" ${S.credits >= t.cost ? '' : 'disabled'}>Buy</button>`}</div></div>`;
    }).join('') + `</div>`;
    if (wsTab === 'charges') {
      h += `<h3>Bombs: G to throw, V to switch · A red circle blinks where it lands, then it blows up</h3><div class="grid">` + CHARGES.map(c => {
        const have = S.charges[c.id] || 0, mx = cMax(c.id), n = Math.min(c.per, mx - have);
        return `<div class="it"><div class="nm"><span>${c.name}</span><span class="sm">${have} / ${mx}</span></div><div class="ds">${c.desc}</div><div class="row" style="margin-top:8px"><span class="cost">₵ ${fmt(c.price)} <span class="sm">· ×${c.per}</span></span><button data-act="buycharge" data-k="${c.id}" ${S.credits >= c.price && n > 0 ? '' : 'disabled'}>${n > 0 ? 'Buy' : 'Full'}</button></div></div>`;
      }).join('') + GEAR.map(g => {
        const own = S.gear[g.id] || 0, nx = g.prices[own];
        return `<div class="it"><div class="nm"><span>${g.name}</span><span class="sm">${own} / 3</span></div><div class="ds">${g.desc}</div><div class="row" style="margin-top:8px"><span class="cost">${nx ? '₵ ' + fmt(nx) : 'Max'}</span>${nx ? `<button data-act="buygear" data-k="${g.id}" ${S.credits >= nx ? '' : 'disabled'}>Buy</button>` : ''}</div></div>`;
      }).join('') + `</div><h3>Bomb upgrades</h3><div class="grid">${['blast', 'stock'].map(upCard).join('')}</div>`;
    }
    if (wsTab === 'drones') h += `<h3>Drones: they land with you, follow you and work by themselves</h3><div class="grid">` + DRONES.map(d => {
      const lv = S.drones[d.id] || 0, nx = lv === 0 ? d.price : d.ups[lv - 1];
      return `<div class="it"><div class="nm"><span><span class="sw" style="background:${d.col};color:${d.col}"></span>${d.name}</span><span class="sm">${lv ? `Lv ${lv}/${d.ups.length + 1}` : 'Not owned'}</span></div><div class="ds">${d.desc}${lv > 1 ? ` · Power +${(lv - 1) * 60}%` : ''}</div><div class="row" style="margin-top:8px"><span class="cost">${nx ? '₵ ' + fmt(nx) : 'Max level'}</span>${nx ? `<button data-act="buydrone" data-k="${d.id}" ${S.credits >= nx ? '' : 'disabled'}>${lv ? 'Upgrade' : 'Buy'}</button>` : ''}</div></div>`;
    }).join('') + `</div>`;
    if (wsTab === 'skills') h += `<h3>Works on all hand tools</h3><div class="grid">${['hit', 'tempo', 'sweep', 'luck'].map(upCard).join('')}</div>`;
  } else if (uiOpen === 'suit') {
    T('Suit Locker', 'OXYGEN · MOVEMENT · EXPLORING');
    h += nextGoal();
    h += `<h3>Survival · Movement</h3><div class="grid">${['oxygen', 'mobility', 'boots', 'tether'].map(upCard).join('')}</div>`;
    h += `<h3>Exploring gear</h3><div class="grid">${['scanner', 'light', 'phones'].map(upCard).join('')}</div>`;
    h += `<h3>Gear colors</h3><div class="it"><div class="row" style="flex-wrap:wrap;gap:20px"><div><div class="sm" style="margin-bottom:6px">Laser beam</div><div class="swatches">${LASER_COLS.map((c, i) => `<button aria-label="Beam color ${i + 1}" class="${S.laserColor === i ? 'sel' : ''}" style="background:${c}" data-act="lcol" data-k="${i}"></button>`).join('')}</div></div><div><div class="sm" style="margin-bottom:6px">Paint</div><div class="swatches">${PAINT_COLS.map((c, i) => `<button aria-label="Paint ${i + 1}" class="${S.paint === i ? 'sel' : ''}" style="background:${c}" data-act="paint" data-k="${i}"></button>`).join('')}</div></div></div></div>`;
  } else if (uiOpen === 'lservice') {
    T('Lander Service', 'CARGO · LANDING SPOTS');
    h += nextGoal();
    h += `<div class="grid">${['cargo', 'compactor', 'navigator', 'hop'].map(upCard).join('')}</div>`;
  } else if (uiOpen === 'landing') {
    T('Choose a Landing Spot', 'LANDING NAVIGATOR · ' + curAst().name);
    const opts = landingOpts();
    h += `<div class="grid">` + opts.map((o, i) => `<div class="it ${S.site.seed === o.seed ? 'cur' : ''}"><div class="nm"><span>${o.name}</span></div><div class="ds">${o.desc}</div><button data-act="land" data-k="${i}">Land here</button></div>`).join('') + `</div>`;
  } else if (uiOpen === 'guns') {
    T('Engineering', 'SHIP GUNS · 6 SLOTS UNDER THE SHIP');
    h += nextGoal();
    h += `<div class="it" style="margin-bottom:12px;line-height:1.6"><b>Ship guns sit on the bottom of the ship.</b> During a shift they fire at Nemesis by themselves from the ship above you (Ship Control switch ON). Sit in the <b>pilot seat</b> on the bridge to aim and fire them yourself for ${gunSecs()} seconds, once a day. Red circles show where shots will land.</div>`;
    h += `<h3>Gun slots ${S.guns.length} / ${S.slots}</h3><div class="slots">` + SLOT_COST.map((_, i) => {
      if (i < S.slots) { const g = GUNS.find(x => x.id === S.guns[i]); return `<div class="slot ${g ? 'full' : ''}"><div class="sm">Slot ${i + 1}</div><b style="${g ? `color:${g.col}` : ''}">${g ? g.name : 'Empty'}</b>${g ? `<button class="ghost" data-act="sellgun" data-k="${i}">Remove (₵${fmt(g.cost / 2)})</button>` : ''}</div>`; }
      if (i === S.slots) return `<div class="slot lock"><div class="sm">Slot ${i + 1}</div><span class="cost">₵ ${fmt(SLOT_COST[i])}</span><button data-act="buyslot" ${S.credits >= SLOT_COST[i] ? '' : 'disabled'}>Add slot</button></div>`;
      return `<div class="slot lock"><div class="sm">Slot ${i + 1}</div><span class="sm">Locked</span></div>`;
    }).join('') + `</div>`;
    const free = S.guns.length < S.slots;
    h += `<h3>Ship guns</h3><div class="grid">` + GUNS.map(g => {
      const rr = g.r * (1 + S.upg.gcal * 0.06), per = g.kind === 'mass' ? '×10 shots' : g.kind === 'seismic' ? '×2 blasts' : g.kind === 'collapsar' ? 'lasts 4 s' : '';
      return `<div class="it"><div class="nm"><span style="color:${g.col}">${g.name}</span><span class="sm">${S.guns.filter(x => x === g.id).length ? `Owned: ${S.guns.filter(x => x === g.id).length}` : ''}</span></div><div class="ds">${g.desc}</div>
      <div class="stat4"><span><b>${(g.d * (1 + S.upg.gfire * 0.08)).toFixed(2)}</b>Power ${per}</span><span><b>${rr.toFixed(1)}m</b>Radius</span><span><b>${g.iv < 1 ? (1 / g.iv * (1 + S.upg.grate * 0.04)).toFixed(1) + '/s' : (g.iv / (1 + S.upg.grate * 0.04)).toFixed(1) + 's'}</b>${g.iv < 1 ? 'Fire rate' : 'Per shot'}</span></div>
      <div class="row" style="margin-top:10px"><span class="cost">₵ ${fmt(g.cost)}</span><button data-act="buygun" data-k="${g.id}" ${S.credits >= g.cost && free ? '' : 'disabled'}>${free ? 'Buy & install' : 'No empty slot'}</button></div></div>`;
    }).join('') + `</div>`;
    h += `<h3>Tractor beam · Ship hold</h3><div class="grid"><div class="it"><div class="nm"><span>Tractor Beam</span><span class="sm">${S.tractor ? '<span style="color:var(--g)">Installed</span>' : ''}</span></div><div class="ds">Pulls the ore your ship guns break into the ship hold. Without it, the ore drifts off into space and only the volume goes down. The cargo is sold when the shift ends.</div><div class="sm">Hold ${(S.hold || 0).toFixed(1)} / ${holdCap()} units · each ≈ ₵${fmt(Math.round(unitVal()))}</div><div class="row" style="margin-top:10px"><span class="cost">₵ 20,000</span>${S.tractor ? '<span class="sm" style="color:var(--g)">Owned</span>' : `<button data-act="buytractor" ${S.credits >= 20000 ? '' : 'disabled'}>Install</button>`}</div></div></div>`;
    h += `<h3>Gun upgrades: work on all ship guns</h3><div class="grid">${['gcal', 'gfire', 'grate', 'ghold', 'solar'].map(upCard).join('')}</div>`;
  } else if (uiOpen === 'nav') {
    T('Navigation', 'NEMESIS SECTORS');
    const best = Math.max(...S.tools.map(id => TOOLS.find(t => t.id === id).brk));
    h += `<div class="grid">` + ASTEROIDS.map(a => {
      const un = S.unlocked.includes(a.id), cur = a.id === S.current, progOk = S.removed / GOAL >= a.prog, reqOk = (!a.req || best >= a.req) && progOk;
      const res = Object.keys(a.weights).sort((x, y) => a.weights[y] - a.weights[x]).map(k => `<span class="chip">${sw(k)}${RES[k].name}</span>`).join('');
      const btn = cur ? `<span class="sm" style="color:var(--g)">You are here</span>` : un ? `<button data-act="travel" data-k="${a.id}">Travel · 1 day</button>` : `<button class="warm" data-act="unlock" data-k="${a.id}" ${S.credits >= a.cost && reqOk ? '' : 'disabled'}>Buy coordinates · ₵${fmt(a.cost)}</button>`;
      return `<div class="it ${cur ? 'cur' : ''}"><div class="nm"><span>${a.name}</span><span style="color:var(--a)">${'◆'.repeat(a.danger)}<span style="opacity:.25">${'◆'.repeat(4 - a.danger)}</span></span></div><div class="sm">${a.cls}</div><div class="ds">${a.desc.replace(/ Digging counts.*$/, '')}</div><div class="sm">Gravity ${a.gravity} · Oxygen use ×${a.o2}</div><div style="margin:6px 0">${res}</div>${!un && !progOk ? `<div class="sm" style="color:var(--r);margin-bottom:6px">Unlocks when ${Math.round(a.prog * 100)}% of Nemesis is dug away</div>` : ''}${!un && a.req && best < a.req ? `<div class="sm" style="color:var(--r);margin-bottom:6px">Needs a T${a.req} tool</div>` : ''}<div class="row">${btn}</div></div>`;
    }).join('') + `</div>`;
  } else if (uiOpen === 'briefing') {
    T('Mission Table', 'OPERATION NEMESIS');
    const p = clamp(S.removed / GOAL, 0, 1), dl = Math.max(0, 91 - S.day), need = Math.max(0, GOAL - S.removed), per = dl ? need / dl : need;
    h += `<div class="grid"><div class="it"><div class="sm">Days until it hits Earth</div><div class="cost" style="font-size:40px;color:${dl <= 10 ? 'var(--r)' : 'var(--a)'}">${dl}</div><div class="sm">DAY ${S.day} / 90 · 1 shift = 1 day</div></div>
      <div class="it"><div class="sm">Nemesis volume left</div><div class="cost" style="font-size:34px;color:var(--c)">${spaced(need)} m³</div><div class="bar" style="margin-top:6px"><i style="width:${p * 100}%;background:var(--g)"></i></div></div>
      <div class="it"><div class="sm">Needed per day</div><div class="cost" style="font-size:34px;color:var(--t)">${spaced(per)} m³</div><div class="sm">Your digging + your ship guns</div></div></div>`;
    h += `<h3>Your mission</h3><div class="it ds" style="line-height:1.75;color:var(--t)">The asteroid <b>Nemesis</b>, ${spaced(GOAL)} m³ in size, will hit Earth in 90 days. Your job is simple. <b>Go down every day, dig until your oxygen runs out, sell the ore, and buy bigger tools and ship guns.</b> The ship guns fire at Nemesis by themselves while you dig. When the number above reaches 0, Earth is safe.</div>`;
    h += `<h3>Shift log</h3>` + (S.log.length ? `<table class="t"><tr><th>Day</th><th>Sector</th><th style="text-align:right">Volume dug</th></tr>` + S.log.slice(-8).reverse().map(l => `<tr><td>DAY ${l.day}</td><td>${l.where}</td><td class="n">${spaced(l.t)} m³</td></tr>`).join('') + `</table>` : `<p class="sm">No records yet.</p>`);
  } else if (uiOpen === 'shipctl') {
    T('Ship Control', 'BRIDGE');
    h += `<div class="it row" style="padding:18px"><div><div style="font-size:18px;font-weight:700">Ship guns</div><div class="sm">ON: ship guns fire at Nemesis during your shift. OFF: you dig alone in peace.</div></div><button class="${S.gunsOn ? '' : 'warm'} bigbtn" data-act="gunsToggle">${S.gunsOn ? 'ON' : 'OFF'}</button></div>`;
    h += `<div class="it row" style="padding:18px;margin-top:10px"><div><div style="font-size:18px;font-weight:700">Drones</div><div class="sm">When OFF, all drones stay on the ship.</div></div><button class="${S.dronesOn ? '' : 'warm'} bigbtn" data-act="dronesToggle">${S.dronesOn ? 'ON' : 'OFF'}</button></div>`;
    h += `<h3>Installed ship guns</h3>` + (S.guns.length ? `<div class="slots">${S.guns.map(id => { const g = GUNS.find(x => x.id === id); return `<div class="slot full"><b>${g.name}</b><span class="sm">Dug ${spaced(S.contrib[id] || 0)} m³</span></div>`; }).join('')}</div>` : `<p class="sm">No ship guns yet. Buy one in Engineering on the main deck.</p>`);
  } else if (uiOpen === 'telescope') {
    T('Telescope', 'LOOKING AT EARTH');
    const p = clamp(S.removed / GOAL, 0, 1), dl = Math.max(0, 91 - S.day);
    const news = [
      [0, 'People in the square are looking up at the sky. Their banner says: "Go, miner, go!"'],
      [0, 'People are guessing which city Nemesis will hit. Top guess: the sea'],
      [0.05, 'Government meetings are still about "who will pay for it"'],
      [0.15, 'Breaking news: "Lone miner takes a visible bite out of asteroid in one day"'],
      [0.3, 'Murals of your face are popping up all over the streets'],
      [0.5, 'The chance of impact is going down for the first time. There is a festival outside the observatory'],
      [0.75, 'The government suddenly says, "This was our plan all along"'],
      [0.9, 'The whole world is watching the counter live. You’re almost there'],
    ].filter(n => p >= n[0]).slice(-4).reverse();
    h += `<div class="scope"><div class="earthdot"></div><div><div class="sm">Days until it hits Earth</div><div class="cost" style="font-size:40px;color:${dl <= 10 ? 'var(--r)' : 'var(--a)'}">${dl}</div><div class="sm">Nemesis volume left: ${(100 - p * 100).toFixed(2)}%</div></div></div>`;
    h += `<h3>Earth through the lens</h3>` + news.map(n => `<div class="it" style="margin-bottom:8px">${n[1]}</div>`).join('');
  } else if (uiOpen === 'contrib') {
    T('Digging Records', 'WHO DUG HOW MANY M³');
    const rows = Object.entries(S.contrib).sort((a, b) => b[1] - a[1]), tot = rows.reduce((a, r) => a + r[1], 0) || 1;
    h += rows.length ? `<table class="t"><tr><th>Tool · Ship gun</th><th style="text-align:right">Volume dug</th><th style="text-align:right">Share</th></tr>` + rows.map(([id, v]) => `<tr><td>${srcName(id)}</td><td class="n">${spaced(v)} m³</td><td class="n">${(v / tot * 100).toFixed(1)}%</td></tr>`).join('') + `</table>` : `<p class="sm">Nothing dug yet.</p>`;
    h += `<p class="sm" style="margin-top:12px">When your ship guns dig more than you do by hand, the mission is on track.</p>`;
  } else if (uiOpen === 'museum') {
    T('Museum', 'ORES YOU HAVE MINED');
    h += S.finds.length ? `<h3>Relics found: ${S.finds.length}</h3><div class="grid">${S.finds.map(f => `<div class="it"><b style="color:#ffd27a">★ ${f}</b></div>`).join('')}</div><h3>Ore samples</h3>` : '';
    h += `<div class="grid">` + RK.map(k => { const n = S.found[k] || 0; return `<div class="it" style="${n ? '' : 'opacity:.45'}"><div class="nm"><span>${sw(k)}${n ? RES[k].name : '???'}</span><span class="sm">T${RES[k].tier}</span></div><div class="ds">${n ? `Mined so far: ${fmt(n)} · ₵${price(k)} each` : 'You haven’t found this ore yet. Look deeper and in farther sectors.'}</div></div>`; }).join('') + `</div>`;
  } else if (uiOpen === 'inventory') {
    T('Cargo & Gear', 'INVENTORY');
    const items = RK.filter(k => S.cargo[k]);
    h += `<h3>Cargo hold ${massOf(S.cargo).toFixed(1)} / ${U('cargo')} kg</h3>`;
    h += items.length ? `<table class="t"><tr><th>Ore</th><th style="text-align:right">Amount</th><th style="text-align:right">Weight</th><th style="text-align:right">Value</th></tr>` + items.map(k => `<tr><td>${sw(k)}${RES[k].name}</td><td class="n">${S.cargo[k]}</td><td class="n">${(S.cargo[k] * RES[k].mass).toFixed(1)} kg</td><td class="n">₵${fmt(S.cargo[k] * price(k))}</td></tr>`).join('') + `</table>` : `<p class="sm" style="padding:8px 0">Your cargo hold is empty.</p>`;
    h += `<h3>Your upgrades</h3><div class="grid">` + Object.keys(UPG).map(k => `<div class="it"><div class="nm"><span>${UPG[k].name}</span><span class="sm">Lv ${S.upg[k]}/${UPG[k].max}</span></div><div class="sm">${UPG[k].fmt(S.upg[k])}</div></div>`).join('') + `</div>`;
  }
  pBody.innerHTML = h;
}
$('#panel').addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  const act = b.dataset.act, k = b.dataset.k;
  if (act === 'close') { closePanel(); return; }
  if (act === 'sellall') {
    let gain = 0; for (const kk of RK) gain += sellAll(kk);
    S.credits += gain; S.stats.earned += gain; AU.buy(); feed(`Sold! +₵${fmt(gain)}`, '#ffb54a');
  }
  if (act === 'buyup') { const c = upCost(k); if (S.credits < c || S.upg[k] >= UPG[k].max) { AU.deny(); return; } S.credits -= c; S.upg[k]++; AU.buy(); feed(`${UPG[k].name} Lv ${S.upg[k]} · ${UPG[k].fmt(S.upg[k])}`, '#8ae9ff'); if (k === 'oxygen') P.o2 = U('oxygen'); }
  if (act === 'buytool') { const t = TOOLS.find(x => x.id === k); if (S.credits < t.cost) { AU.deny(); return; } S.credits -= t.cost; S.tools.push(k); S.tool = k; vmState.want = t.model; AU.buy(); feed(`${t.name} bought and equipped`, '#8ae9ff'); }
  if (act === 'equip') { S.tool = k; vmState.want = curTool().model; AU.ui(); }
  if (act === 'buygun') { const g = GUNS.find(x => x.id === k); if (S.credits < g.cost || S.guns.length >= S.slots) { AU.deny(); return; } S.credits -= g.cost; S.guns.push(k); AU.buy(); feed(`${g.name} installed. It starts firing next shift`, g.col); }
  if (act === 'sellgun') { const g = GUNS.find(x => x.id === S.guns[+k]); S.credits += Math.round(g.cost / 2); S.guns.splice(+k, 1); AU.ui(); }
  if (act === 'buytractor') { if (S.tractor || S.credits < 20000) { AU.deny(); return; } S.credits -= 20000; S.tractor = true; AU.buy(); feed('Tractor beam installed. It pulls ore from the ship guns into the ship hold', '#79f2a6'); }
  if (act === 'buyslot') { if (S.slots >= SLOT_COST.length) return; const c = SLOT_COST[S.slots]; if (S.credits < c) { AU.deny(); return; } S.credits -= c; S.slots++; AU.buy(); }
  if (act === 'wstab') { wsTab = k; }
  if (act === 'buycharge') { const c = CHARGES.find(x => x.id === k); const n = Math.min(c.per, cMax(k) - (S.charges[k] || 0)); if (S.credits < c.price || n <= 0) { AU.deny(); return; } S.credits -= c.price; S.charges[k] = (S.charges[k] || 0) + n; S.chargeSel = k; AU.buy(); feed(`${c.name} +${n}`, c.col); }
  if (act === 'buygear') { const g = GEAR.find(x => x.id === k); const p = g.prices[S.gear[k] || 0]; if (!p || S.credits < p) { AU.deny(); return; } S.credits -= p; S.gear[k] = (S.gear[k] || 0) + 1; AU.buy(); feed(`${g.name}: you have ${S.gear[k]}`, '#ffb347'); }
  if (act === 'buydrone') { const d = DRONES.find(x => x.id === k), lv = S.drones[k] || 0, p = lv === 0 ? d.price : d.ups[lv - 1]; if (!p || S.credits < p) { AU.deny(); return; } S.credits -= p; S.drones[k] = lv + 1; AU.buy(); feed(`${d.name} ${lv ? 'Lv ' + (lv + 1) : 'bought'}. It joins you next shift`, d.col); }
  if (act === 'land') { const o = landingOpts()[+k]; closePanelSilent(); exitShip({ seed: o.seed, tag: o.tag }); return; }
  if (act === 'gunsToggle') { S.gunsOn = !S.gunsOn; AU.ui(); }
  if (act === 'dronesToggle') { S.dronesOn = !S.dronesOn; AU.ui(); }
  if (act === 'lcol') { S.laserColor = +k; applyCustom(); AU.ui(); }
  if (act === 'paint') { S.paint = +k; applyCustom(); AU.ui(); }
  if (act === 'unlock') { const a = ASTEROIDS.find(x => x.id === k); if (S.credits >= a.cost) { S.credits -= a.cost; S.unlocked.push(k); AU.buy(); feed(`You have the coordinates for ${a.name}`, '#5fb8ff'); } }
  if (act === 'travel') { closePanelSilent(); travelTo(k); return; }
  save(); updateCrates(); renderPanel();
});
function closePanelSilent() { uiOpen = null; $('#panel').classList.add('hidden'); updateLockHint(); }
function applyCustom() {
  const lc = new THREE.Color(LASER_COLS[S.laserColor]);
  VM.M.lens.emissive.copy(lc); vmMuzzle.color.copy(lc); impactLight.color.copy(lc).lerp(new THREE.Color(1, .8, .5), 0.3);
  beamCore.material.uniforms.uC.value.copy(lc); beamGlow.material.uniforms.uC.value.copy(lc);
  impactSprite.material.color.copy(lc).multiplyScalar(2.5);
  VM.M.paint.color.set(PAINT_COLS[S.paint]); VMM.reticle.color.copy(lc); VMM.cell.emissive.copy(lc);
}
async function travelTo(id) {
  const a = ASTEROIDS.find(x => x.id === id); busy = true; mode = 'travel';
  try { document.exitPointerLock(); } catch (e) { }
  $('#travelTo').textContent = a.name; $('#travel').classList.remove('hidden');
  const bar = $('#travelBar'); bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = 'pg 2.8s linear forwards';
  AU.warp();
  await sleep(120);
  S.current = id; S.day += 1; buildAsteroid(a); updateShipScreens(true); save();
  await sleep(2700);
  $('#travel').classList.add('hidden'); mode = 'play'; busy = false; updateLockHint();
  if (checkEnding()) return;
  radio(`${a.name} reached. The trip took one day. ${a.o2 > 1 ? `Warning: you use ${Math.round((a.o2 - 1) * 100)}% more oxygen here.` : 'Safe to go outside.'}`);
}

// ================================================================ UPDATE: PLAYER
const fwd = new THREE.Vector3(), right = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
function movePlayer(dt, onSurface) {
  const g = onSurface ? W.def.gravity : 9.0;
  P.yaw -= mdx * 0.0022; P.pitch = clamp(P.pitch - mdy * 0.0022, -1.45, 1.45);
  fwd.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)); right.set(Math.cos(P.yaw), 0, -Math.sin(P.yaw));
  const ix = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), iz = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
  tmp.set(0, 0, 0).addScaledVector(fwd, iz).addScaledVector(right, ix); if (tmp.lengthSq() > 0) tmp.normalize();
  const mob = S.upg.mobility;
  const sprint = false;
  const speed = (onSurface ? 8.5 : 6.2) * (1 + S.upg.boots * 0.04);
  if (P.grounded) { P.vel.x = damp(P.vel.x, tmp.x * speed, 9, dt); P.vel.z = damp(P.vel.z, tmp.z * speed, 9, dt); }
  else { P.vel.x += tmp.x * speed * dt * 1.1; P.vel.z += tmp.z * speed * dt * 1.1; const hs = Math.hypot(P.vel.x, P.vel.z), mx = speed * 1.15; if (hs > mx) { P.vel.x *= mx / hs; P.vel.z *= mx / hs; } }
  P.vel.y -= g * dt;
  if (spaceEdge && P.grounded) { P.vel.y = (onSurface ? 4.4 : 3.6) * (1 + S.upg.boots * 0.025); P.grounded = false; AU.step(); }
  spaceEdge = false;
  P.jetting = false;
  if (onSurface && mob > 0 && !P.grounded && keys.Space && P.fuel > 0 && P.vel.y < 6) {
    P.vel.y += (g + 4 + Math.min(mob, 4)) * dt; P.fuel -= dt / JETS(mob); P.jetting = true;
    if (Math.random() < 0.7) { tmp2.copy(P.pos).addScaledVector(right, (Math.random() - .5) * 0.4); emitSparks(tmp2, new THREE.Vector3(0, -1, 0), 2, 5, new THREE.Color(0.6, 0.8, 1.6), 0.2, 0.06, 0.4); }
  }
  if (P.grounded) P.fuel = Math.min(1, P.fuel + dt * 0.5);
  const px0 = P.pos.x, pz0 = P.pos.z;
  P.pos.addScaledVector(P.vel, dt);
  let gy;
  if (onSurface) {
    gy = getH(P.pos.x, P.pos.z);
    for (const c of W.colliders) {
      const dx = P.pos.x - c.x, dz = P.pos.z - c.z, d = Math.hypot(dx, dz);
      if (d > c.r + 0.45) continue;
      if (!c.solid && P.pos.y >= c.top - 0.55 && d < c.r * 0.8) { gy = Math.max(gy, c.top); continue; }
      if (P.pos.y < c.top - 0.3) { const push = (c.r + 0.45 - d); if (d > 0.001) { P.pos.x += dx / d * push; P.pos.z += dz / d * push; } }
    }
    for (const cv of W.caves) { // cave shell
      const dx = P.pos.x - cv.x, dz = P.pos.z - cv.z, d = Math.hypot(dx, dz), wallR = cv.R * 0.93;
      if (Math.abs(d - wallR) < 0.9 && P.pos.y < cv.cy + cv.R * 0.6) {
        const facing = (dx * cv.ox + dz * cv.oz) / (d || 1);
        if (facing < 0.78) { const tgt = d < wallR ? wallR - 0.9 : wallR + 0.9; P.pos.x = cv.x + dx / d * tgt; P.pos.z = cv.z + dz / d * tgt; }
      }
    }
    const r = Math.hypot(P.pos.x, P.pos.z);
    if (r > W.limit) { P.pos.x *= W.limit / r; P.pos.z *= W.limit / r; if (time - lastFullWarn > 6) { lastFullWarn = time; warn('Edge of the search area. Radio signal is weak'); } }
  } else {
    gy = 0;
    if (!shipWalk(P.pos.x, pz0)) P.pos.x = px0; if (!shipWalk(P.pos.x, P.pos.z)) P.pos.z = pz0;
    for (const c of SHIP.cols) {
      if (c.r) { const dx = P.pos.x - c.cx, dz = P.pos.z - c.cz, d = Math.hypot(dx, dz), m = c.r + 0.35; if (d < m && d > 0.001) { P.pos.x = c.cx + dx / d * m; P.pos.z = c.cz + dz / d * m; } continue; }
      const cx = (c.x0 + c.x1) / 2, cz = (c.z0 + c.z1) / 2, dx = P.pos.x - cx, dz = P.pos.z - cz, ox = (c.x1 - c.x0) / 2 + 0.32 - Math.abs(dx), oz = (c.z1 - c.z0) / 2 + 0.32 - Math.abs(dz);
      if (ox > 0 && oz > 0) { if (ox < oz) P.pos.x += Math.sign(dx) * ox; else P.pos.z += Math.sign(dz) * oz; }
    }
  }
  if (P.pos.y <= gy) {
    if (!P.grounded && P.vel.y < -3.5) { AU.thud(); shake = Math.max(shake, Math.min(0.6, -P.vel.y * 0.05)); }
    P.pos.y = gy; if (P.vel.y < 0) P.vel.y = 0; P.grounded = true;
  } else P.grounded = P.pos.y - gy < 0.05 && P.vel.y <= 0;
  // footsteps
  const hs = Math.hypot(P.vel.x, P.vel.z);
  if (P.grounded && hs > 0.5) { P.phase += dt * hs * 1.7; P.stepT -= dt * hs; if (P.stepT <= 0) { P.stepT = 2.1; AU.step(); } }
  // camera
  const bob = P.grounded ? Math.sin(P.phase * 2) * 0.03 * Math.min(1, hs / 5) : 0;
  camera.position.set(P.pos.x, P.pos.y + 1.65 + bob, P.pos.z);
  shake = Math.max(0, shake - dt * 2.5);
  const sk = shake * shake * 0.04;
  camera.rotation.set(P.pitch + (Math.random() - .5) * sk, P.yaw + (Math.random() - .5) * sk, (Math.random() - .5) * sk * 0.5);
  const tf = 72 + (sprint && hs > 5 ? 6 : 0) - fovZoom * 26;
  camera.fov = damp(camera.fov, tf, 8, dt); camera.updateProjectionMatrix();
  return hs;
}

// ================================================================ UPDATE: MINING
const ray = new THREE.Raycaster(), hitN = new THREE.Vector3(), endP = new THREE.Vector3(), muz = new THREE.Vector3();
const VENT_LO = 0.6, VENT_HI = 0.85;
const W2 = { focus: 0, overcharge: 0, venting: 0, lastDep: null, weak: false };
const _wp2 = new THREE.Vector3();
function doVent() { }
function isWeakHit(d, pt) { if (!d.wp || !d.wp.visible) return false; d.wp.getWorldPosition(_wp2); return _wp2.distanceTo(pt) < 0.25 + d.size * 0.25; }
let shiftRation = false, hitAcc = 0, shiftVol = 0, aimPt = new THREE.Vector3(), aimOk = false, aimDep = null;
const toolStats = (T = curTool()) => ({ dmg: T.dmg * (1 + S.upg.hit * 0.05) * (shiftRation ? 1.15 : 1), r: T.r * (1 + S.upg.sweep * 0.03), rate: T.rate * (1 + S.upg.tempo * 0.02), reach: T.reach });
function addRemoved(v, src = 'hand') {
  S.removed += v; shiftVol += v; S.contrib[src] = (S.contrib[src] || 0) + v;
  if (S.beats < BEATS.length && S.removed / GOAL >= BEATS[S.beats][0]) { radio(BEATS[S.beats][1], 'Earth Defense · EDC'); S.beats++; }
  if (S.removed >= GOAL && mode === 'play') { save(); showEnding(true); }
}
function popup(text, color = '#ffd27a', big = false) {
  const e = document.createElement('div'); e.className = 'pop' + (big ? ' big' : ''); e.textContent = text; e.style.color = color;
  e.style.left = (52 + Math.random() * 6) + '%'; e.style.top = (44 + Math.random() * 6) + '%'; $('#pops').appendChild(e); setTimeout(() => e.remove(), 1100);
}
function updateMining(dt) {
  const T = curTool(), st = toolStats(T), isBeam = T.model === 'laser' && T.id !== 'swarm', isDrill = T.model === 'drill';
  tool = T.model; heat = 0; overheated = false;
  camera.getWorldDirection(tmp);
  ray.set(camera.position, tmp); ray.far = st.reach + 6;
  let hit = null; const cands = [];
  for (const d of W.deposits) {
    if (!d.alive) continue; tmp2.set(d.x - camera.position.x, d.y - camera.position.y, d.z - camera.position.z);
    const t = tmp2.dot(tmp); if (t < 0 || t > st.reach + 6) continue; const dist2 = tmp2.lengthSq() - t * t; if (dist2 < Math.pow(d.r * 1.8 + 0.5, 2)) cands.push(d.group);
  }
  if (cands.length) { const hs = ray.intersectObjects(cands, true); for (const h of hs) if (h.object.userData.dep) { hit = h; break; } }
  let tHit = -1; for (let t = 0.4, stp = 0.25; t < st.reach + 6; t += stp, stp = t > 20 ? 0.7 : 0.25) { const x = camera.position.x + tmp.x * t, y = camera.position.y + tmp.y * t, z = camera.position.z + tmp.z * t; if (y < getH(x, z)) { tHit = t; break; } }
  if (hit && tHit > 0 && tHit < hit.distance - 0.3) hit = null;
  const dep = hit ? hit.object.userData.dep : null;
  currentTarget = dep ? { dep, dist: hit.distance } : null;
  aimOk = false; aimDep = null;
  if (hit && hit.distance <= st.reach) { aimPt.copy(hit.point); hitN.copy(hit.face.normal).transformDirection(hit.object.matrixWorld); aimOk = true; aimDep = dep; }
  else if (tHit > 0 && tHit <= st.reach) { aimPt.copy(camera.position).addScaledVector(tmp, tHit); terrainNormal(aimPt.x, aimPt.z, hitN); aimOk = true; }
  firing = mouseL && locked && !uiOpen;
  W2.weak = !!(aimDep && aimOk && isWeakHit(aimDep, aimPt));
  // red attack zone on the ground
  TRI.uAim.value.set(aimPt.x, aimPt.y, aimPt.z, T.id === 'swarm' ? st.r * 2.2 : st.r);
  TRI.uAimS.value = aimOk ? (firing ? 0.95 + Math.sin(time * 30) * 0.05 : 0.35) : 0;
  const lc = new THREE.Color(T.col || LASER_COLS[S.laserColor]);
  if (firing) {
    hitAcc += dt * st.rate * (isDrill ? Math.max(0.25, vmState.rpm) : 1);
    while (hitAcc >= 1) { hitAcc -= 1; doHit(T, st); }
    VM.root.updateMatrixWorld(true);
    (isDrill ? VM.muzzleD : VM.muzzleL).getWorldPosition(muz); muz.add(camera.position);
    if (isBeam) {
      const end = aimOk ? aimPt : endP.copy(camera.position).addScaledVector(tmp, st.reach);
      const len = muz.distanceTo(end), w = T.id === 'plasma' ? 2.2 : 1;
      for (const b of [beamCore, beamGlow]) { b.visible = true; b.position.copy(muz); b.lookAt(end); b.material.uniforms.uT.value = time; b.material.uniforms.uC.value.copy(lc); }
      beamCore.scale.set(0.011 * w, 0.011 * w, len); beamGlow.scale.set(0.055 * w, 0.055 * w, len);
      beamCore.material.uniforms.uI.value = 2.8 * (0.85 + Math.random() * 0.3); beamGlow.material.uniforms.uI.value = 0.6 * (0.8 + Math.random() * 0.4);
      vmMuzzle.intensity = 1.5 + Math.random() * 0.5; vmMuzzle.position.copy(muz).sub(camera.position); vmMuzzle.color.copy(lc);
    } else { beamCore.visible = beamGlow.visible = false; vmMuzzle.intensity = T.id === 'swarm' ? 0.6 : 0; }
    if (aimOk && (isBeam || isDrill)) {
      impactSprite.visible = true; impactSprite.material.color.setRGB(3, 0.5, 0.25); impactSprite.position.copy(aimPt).addScaledVector(hitN, 0.05); impactSprite.scale.setScalar(0.45 + Math.random() * 0.25);
      impactLight.color.setRGB(1, 0.25, 0.1); impactLight.position.copy(aimPt).addScaledVector(hitN, 0.4); impactLight.intensity = 8 + Math.random() * 4;
      emitSparks(aimPt, hitN, isDrill ? Math.round(2 + 5 * vmState.rpm) : 3, isDrill ? 6 : 4, new THREE.Color(4, 1.2, 0.5), 0.9, 0.035, 0.7);
      dustT -= dt; if (dustT <= 0) { dustT = 0.25; emitDust(aimPt, hitN, 1, 0.8); }
    } else { impactSprite.visible = false; impactLight.intensity = 0; }
    AU.set(isBeam ? AU.laserG : AU.drillG, isBeam ? 0.3 : isDrill ? 0.2 + 0.3 * vmState.rpm : 0, 0.04); AU.set(isBeam ? AU.drillG : AU.laserG, 0, 0.05);
    if (AU.ok && isDrill) AU.drillF.setTargetAtTime(20 + 30 * vmState.rpm, AU.ctx.currentTime, 0.1);
    shake = Math.max(shake, isDrill ? 0.15 + 0.3 * vmState.rpm : isBeam ? 0.18 : 0);
  } else {
    hitAcc = Math.min(hitAcc, 0.999);
    beamCore.visible = beamGlow.visible = impactSprite.visible = false; impactLight.intensity = 0; vmMuzzle.intensity = 0;
    AU.set(AU.laserG, 0, 0.06); AU.set(AU.drillG, 0, 0.12);
  }
  VM.M.copper.emissiveIntensity = firing ? 1.2 : 0;
  VM.M.lens.emissiveIntensity = firing && isBeam ? 7 : 1.5;
}
function doHit(T, st) {
  if (!aimOk) return;
  const crit = Math.random() < S.upg.luck * 0.0125;
  const dmg = st.dmg * (crit ? 3 : 1);
  if (T.id === 'swarm') { launchMissile(aimPt, st.r, dmg, crit); return; }
  if (T.id === 'lance' || T.id === 'slicer') {
    camera.getWorldDirection(tmp); tmp.y = 0; tmp.normalize(); const rt = new THREE.Vector3(-tmp.z, 0, tmp.x); const pts = [];
    if (T.id === 'lance') for (let k = 0; k < 30; k++) pts.push([aimPt.clone().addScaledVector(tmp, k * 2), st.r * (1 - k / 30 * 0.3)]);
    else for (let a = -10; a <= 10; a += 1.25) for (let d2 = 0; d2 < 3; d2++) pts.push([aimPt.clone().addScaledVector(rt, a).addScaledVector(tmp, d2 * 1.2), st.r * 1.3]);
    pts.forEach(([p, r], k) => { if (Math.hypot(p.x, p.z) > W.limit + 30) return; const v = digAt(p.x, p.z, r, dmg * 0.42); if (v > 0) { addRemoved(v, S.tool); if (k % 4 === 0) { p.y = getH(p.x, p.z); oreFromDig(p, hitN, v); } } if (k % 3 === 0) { p.y = getH(p.x, p.z); addHot(p, r * 1.4, 1.2); emitSparks(p, hitN, 6, 6, new THREE.Color(T.col).multiplyScalar(4), 1, 0.06, 0.7); } });
    if (aimDep && aimDep.alive) hitDeposit(aimDep, dmg * 3, T.brk, aimPt, hitN, false);
    AU.boom(aimPt); shake = Math.max(shake, 0.6); gradePass.uniforms.uFlash.value = 0.04; return;
  }
  if (T.model === 'pick') { AU.thud(); shake = Math.max(shake, T.heavy ? 0.45 : 0.28); }
  applyHit(aimPt.clone(), hitN.clone(), aimDep, dmg, st.r, T.brk, crit, false);
}
function applyHit(pt, n, dep, dmg, r, tier, crit, big) {
  let weak = false;
  if (dep && dep.alive) { weak = isWeakHit(dep, pt); hitDeposit(dep, dmg, tier, pt, n, weak); }
  else { const v = digAt(pt.x, pt.z, r, dmg * 0.42); if (v > 0) { addRemoved(v, S.tool); oreFromDig(pt, n, v); } }
  addHot(pt, r * 1.15, big ? 1.3 : 0.9);
  emitFrags(pt, n, big ? 6 : 2, big ? 6 : 3.5); if (Math.random() < 0.5 || big) emitDust(pt, n, big ? 3 : 1, big ? 1.6 : 0.8);
  emitSparks(pt, n, big ? 26 : 6, big ? 7 : 4, new THREE.Color(5, 0.9, 0.35), 1, 0.045, 0.6);
  if (crit) { popup('×3', '#ff4a3a', true); emitSparks(pt, n, 20, 7, new THREE.Color(6, 0.6, 0.3), 1, 0.06, 0.7); AU.burst({ f: 500, to: 90, type: 'lowpass', dur: 0.35, gain: 0.5, pos: pt }); }
  if (weak) popup('Weak spot ×2.5', '#ffc860');
  big ? AU.boom(pt) : AU.crack(pt);
}
function hitDeposit(d, dmg, tier, pt, n, weak) {
  const R = RES[d.type], under = tier < R.brk;
  if (under && Math.random() < 0.2) popup(`Needs a hardness ${R.brk} tool`, '#ff6a5a');
  const amount = dmg * 2.4 / R.hard * (weak ? 2.5 : 1) * (under ? 0.15 : 1);
  d.hp -= amount; d.shake = 1;
  const want = Math.floor((1 - Math.max(0, d.hp) / d.maxHp) * d.yield);
  while (d.released < Math.min(want, d.yield)) { d.released++; spawnChunk(d.type, pt, n); emitDust(pt, n, 2, 1); emitFrags(pt, n, 4, 4); }
  const f = 1 - Math.max(0, d.hp) / d.maxHp;
  d.body.scale.copy(d.base).multiplyScalar(1 - f * 0.55); d.ore.scale.setScalar(1 - f * 0.25);
  if (d.wp) { d.body.updateMatrix(); _wp2.fromBufferAttribute(d.body.geometry.attributes.position, d.wpLocal).applyMatrix4(d.body.matrix); d.wp.position.copy(_wp2); }
  if (d.wp && d.wpStage < 2 && d.hp / d.maxHp < [0.66, 0.33][d.wpStage]) { d.wpStage++; d.wp.getWorldPosition(_wp2); emitSparks(_wp2, n, 30, 6, new THREE.Color(5, 3.4, 1), 1, 0.05, 0.8); emitFrags(_wp2, n, 8, 5, 1.3); shake = Math.max(shake, 0.5); if (d.wpStage < 2) placeWeak(d); else d.wp.visible = false; }
  if (d.hp <= 0) { addRemoved(d.size * d.size * d.size * 2.5, S.tool); breakDeposit(d, pt, n); }
}

// ---------------- projectiles: seeker missiles & ship-gun shells
const projGeo = new THREE.CapsuleGeometry(0.06, 0.32, 4, 8); projGeo.rotateX(Math.PI / 2);
const projs = [];
function getProj(color) {
  let p = projs.find(q => !q.on);
  if (!p) { const m = new THREE.Mesh(projGeo, new THREE.MeshBasicMaterial({ color: 0xffffff })); m.frustumCulled = false; surf.add(m); p = { m, v: new THREE.Vector3(), tgt: new THREE.Vector3(), on: false }; projs.push(p); }
  p.m.material.color.set(color).multiplyScalar(4); p.on = true; p.m.visible = true; p.age = 0; return p;
}
function launchMissile(target, r, dmg, crit) {
  const p = getProj('#ff4a2a'); VM.root.updateMatrixWorld(true); VM.muzzleL.getWorldPosition(muz); muz.add(camera.position);
  p.m.position.copy(muz); p.m.scale.setScalar(0.7);
  const off = new THREE.Vector3((Math.random() - .5) * r * 3, 0, (Math.random() - .5) * r * 3);
  p.tgt.copy(target).add(off); p.tgt.y = getH(p.tgt.x, p.tgt.z);
  camera.getWorldDirection(tmp); p.v.copy(tmp).multiplyScalar(14).add(new THREE.Vector3((Math.random() - .5) * 8, 4 + Math.random() * 5, (Math.random() - .5) * 8));
  p.kind = 'missile'; p.r = r; p.dmg = dmg; p.crit = crit; p.speed = 34; p.col = new THREE.Color(4, 0.8, 0.3);
  AU.burst({ f: 1800, to: 500, type: 'bandpass', q: 1, dur: 0.25, gain: 0.12 });
}
function updateProjs(dt) {
  for (const p of projs) {
    if (!p.on) continue; p.age += dt;
    if (p.kind === 'missile') {
      tmp.copy(p.tgt).sub(p.m.position); const d = tmp.length();
      p.v.lerp(tmp.normalize().multiplyScalar(p.speed + p.age * 30), Math.min(1, dt * (2 + p.age * 6)));
      if (Math.random() < 0.8) emitSparks(p.m.position, tmp2.copy(p.v).normalize().negate(), 1, 2, p.col, 0.3, 0.05, 0.35);
      if (d < 0.8 || p.age > 4 || p.m.position.y < getH(p.m.position.x, p.m.position.z)) {
        p.on = false; p.m.visible = false; const n = terrainNormal(p.tgt.x, p.tgt.z, new THREE.Vector3());
        let dep = null; for (const q of W.deposits) if (q.alive && Math.hypot(q.x - p.tgt.x, q.z - p.tgt.z) < q.r + 0.4) { dep = q; break; }
        applyHit(p.tgt.clone(), n, dep, p.dmg, p.r, 5, p.crit, true); boomFx(p.tgt, p.r * 0.7, '#ff5a2a', 0.6);
        continue;
      }
    } else {
      tmp.copy(p.tgt).sub(p.m.position); const d = tmp.length(), stp = p.speed * dt;
      if (p.kind === 'rocket' && Math.random() < 0.9) emitSparks(p.m.position, tmp2.copy(tmp).normalize().negate(), 1, 3, p.col, 0.2, 0.25, 0.5);
      if (d <= stp) { p.on = false; p.m.visible = false; if (p.gun.kind === 'sing') { const G = p.gun; spawnSing(p.tgt.clone(), { r: G.r, d: G.d, k: 1 + S.upg.gfire * 0.08, col: G.col, id: G.id, earn: true }); } else gunImpact(p.gun, p.tgt); continue; }
    }
    p.m.position.addScaledVector(p.kind === 'missile' ? p.v : tmp.normalize().multiplyScalar(p.speed), p.kind === 'missile' ? dt : dt);
    p.m.lookAt(tmp2.copy(p.m.position).add(p.kind === 'missile' ? p.v : tmp));
  }
}

// ---------------- explosions
const flashPool = Array.from({ length: 10 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTex, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); s.visible = false; surf.add(s); return { s, life: 0, max: 1, size: 1 }; });
const boomLights = Array.from({ length: 3 }, () => { const l = new THREE.PointLight(0xff5a2a, 0, 30, 2); surf.add(l); return { l, life: 0, max: 1, I: 0 }; });
let flashHead = 0, lightHead = 0;
function boomFx(p, r, color, power = 1) {
  const f = flashPool[flashHead++ % flashPool.length]; f.s.position.copy(p).y += r * 0.4; f.s.visible = true; f.max = f.life = 0.45 + r * 0.03; f.size = r * 3.2; f.s.material.color.set(color).multiplyScalar(3.5);
  const L = boomLights[lightHead++ % boomLights.length]; L.l.position.copy(p).y += 2; L.l.color.set(color); L.I = 40 * power * Math.min(3, r / 2); L.max = L.life = 0.5; L.l.distance = r * 8;
  const n = new THREE.Vector3(0, 1, 0);
  emitSparks(p, n, Math.min(80, Math.round(r * 14 * power)), 5 + r * 1.5, new THREE.Color(color).multiplyScalar(4), 1.1, 0.07 + r * 0.01, 1.0);
  emitFrags(p, n, Math.min(30, Math.round(r * 5)), 4 + r, 1 + r * 0.15); emitDust(p, n, Math.min(8, Math.round(r * 1.5)), 0.8 + r * 0.35);
  const dist = camera.position.distanceTo(p); shake = Math.max(shake, clamp((1 - dist / (r * 18)) * 0.9, 0, 1));
}
function updateBooms(dt) {
  for (const f of flashPool) { if (f.life <= 0) continue; f.life -= dt; const t = 1 - f.life / f.max; f.s.scale.setScalar(f.size * (0.4 + t)); f.s.material.opacity = (1 - t) * (1 - t); if (f.life <= 0) f.s.visible = false; }
  for (const L of boomLights) { if (L.life <= 0) { L.l.intensity = 0; continue; } L.life -= dt; L.l.intensity = L.I * Math.max(0, L.life / L.max); }
  for (let k = 0; k < 8; k++) { const I = TRI.uHotI.value[k]; if (I > 0) TRI.uHotI.value[k] = Math.max(0, I - dt * 0.7); }
}

// ---------------- ship guns — modules on the hull of the ship hanging above the asteroid
const gunT = [];
const skyDir = new THREE.Vector3(0.35, 1, 0.25).normalize();
let beamGun = null;
const gunBeam = new THREE.Mesh(beamGeo, beamMat(1.8)); gunBeam.frustumCulled = false; gunBeam.visible = false; surf.add(gunBeam);
const singul = (() => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshBasicMaterial({ color: 0x000000 }))); const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 3.2, 64), new THREE.MeshBasicMaterial({ map: radialTex, color: 0xb066ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; g.add(ring); g.visible = false; surf.add(g); return { g, ring, life: 0, p: new THREE.Vector3(), t: 0 }; })();
const orbitals = [], pendingShots = [];
const holdCap = (l = S.upg.ghold) => 20 + l * 15;
function unitVal() { const w = W.def.weights; let a = 0, t = 0; for (const k in w) { a += w[k] * RES[k].value; t += w[k]; } return (t ? a / t : 20) * (1 + S.upg.refine * 0.06) * (curAst().mult || 1); }
function gunOre(v) { if (!S.tractor) return; S.hold = Math.min(holdCap(), (S.hold || 0) + v * 0.05); }

// --- the orbiting ship (KESTREL) with one turret per slot
const ORB = (() => {
  const g = new THREE.Group(); g.userData.own = false;
  const hullM = new THREE.MeshStandardMaterial({ color: 0x8a9099, metalness: 0.75, roughness: 0.42 });
  const darkM = new THREE.MeshStandardMaterial({ color: 0x2a2e35, metalness: 0.7, roughness: 0.5 });
  const redM = new THREE.MeshStandardMaterial({ color: 0x9a2418, metalness: 0.4, roughness: 0.45 });
  const glowE = (c, i) => new THREE.MeshStandardMaterial({ color: 0, emissive: c, emissiveIntensity: i });
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0, par = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); par.add(o); return o; };
  // spine along x
  add(new THREE.CylinderGeometry(6.5, 7.5, 62, 24), hullM, 0, 0, 0, 0, 0, Math.PI / 2);
  add(new THREE.ConeGeometry(6.5, 16, 24), hullM, -39, 0, 0, 0, 0, Math.PI / 2);
  add(new THREE.BoxGeometry(18, 9, 22), hullM, 22, 0.5, 0);
  add(new THREE.BoxGeometry(40, 2.2, 30), darkM, 2, -1.5, 0);
  for (const s of [-1, 1]) { add(new THREE.BoxGeometry(26, 5, 7), hullM, 6, 0, s * 13); add(new THREE.BoxGeometry(26, 1, 7.4), redM, 6, 2.6, s * 13); }
  add(new THREE.BoxGeometry(62, 1.2, 1.2), redM, 0, 7.4, 0);
  for (let i = 0; i < 4; i++) { const y = (i % 2 ? 1 : -1) * 3.2, z = (i < 2 ? -1 : 1) * 5.5; add(new THREE.CylinderGeometry(2.6, 3.4, 5, 20), darkM, 33, y, z, 0, 0, Math.PI / 2); add(new THREE.CircleGeometry(2.4, 20), glowE(0x5fb8ff, 6), 35.6, y, z, 0, Math.PI / 2, 0); }
  for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(0.6, 0.6, 0.6), glowE(i % 2 ? 0xff3a2a : 0x79f2a6, 5), -28 + i * 11, -7.6, 0);
  add(new THREE.CylinderGeometry(0.25, 0.25, 12, 6), darkM, -14, 12, 0); add(new THREE.SphereGeometry(0.8, 10, 8), glowE(0xff3a2a, 6), -14, 18, 0);
  for (const s of [-1, 1]) for (let i = 0; i < 14; i++) add(new THREE.BoxGeometry(2.2, 0.3, 0.5), glowE(i % 5 === 0 ? 0xffb547 : 0x9fd8ff, 3.5), -30 + i * 4.4, -2.2, s * 7.2);
  add(new THREE.BoxGeometry(50, 0.3, 0.6), glowE(0xff3a2a, 2.5), 0, -7.3, -4.2); add(new THREE.BoxGeometry(50, 0.3, 0.6), glowE(0xff3a2a, 2.5), 0, -7.3, 4.2);
  const under = new THREE.PointLight(0xffd2a0, 400, 120, 1.6); under.position.set(0, -14, 0); g.add(under);
  g.scale.setScalar(1.5);
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  surf.add(g);
  return { g, turrets: [], sig: '', vel: new THREE.Vector3() };
})();
const SLOT_POS = [[-20, -7.8, -5], [-20, -7.8, 5], [-4, -7.8, -9], [-4, -7.8, 9], [12, -7.8, -6], [12, -7.8, 6]];
function buildTurret(G) {
  const t = new THREE.Group(), c = new THREE.Color(G.col);
  const mt = new THREE.MeshStandardMaterial({ color: 0x3a3f47, metalness: 0.8, roughness: 0.35 });
  const red = new THREE.MeshStandardMaterial({ color: 0xb02a1a, metalness: 0.4, roughness: 0.4, emissive: 0x300800 });
  const gl = new THREE.MeshStandardMaterial({ color: 0, emissive: c, emissiveIntensity: 4 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.8, 1.4, 20), mt); base.position.y = -0.4; t.add(base);
  const head = new THREE.Group(); head.position.y = -2; t.add(head);
  head.add(new THREE.Mesh(new THREE.SphereGeometry(1.9, 20, 14), red));
  const bar = (r, L, x, y) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r, L, 12), mt); m.rotation.x = Math.PI / 2; m.position.set(x, y, L / 2 + 1); head.add(m); return m; };
  let muzZ = 4;
  if (G.kind === 'tracer' && G.id === 'turret') { bar(0.25, 4, -0.5, 0); bar(0.25, 4, 0.5, 0); muzZ = 5; }
  else if (G.id === 'auto') { for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; bar(0.14, 5, Math.cos(a) * 0.45, Math.sin(a) * 0.45); } muzZ = 6; }
  else if (G.kind === 'seismic') { bar(0.9, 3.2, 0, 0); muzZ = 4.4; }
  else if (G.kind === 'rail') { for (const x of [-0.45, 0.45]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.5, 8), mt); r.position.set(x, 0, 5); head.add(r); } const coil = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 7), gl); coil.position.set(0, 0, 5); head.add(coil); muzZ = 9; }
  else if (G.kind === 'mass') { bar(0.6, 9, 0, 0); for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.15, 6, 16), gl); r.position.z = 3 + i * 2; head.add(r); } muzZ = 10; }
  else if (G.kind === 'rocket') { const pod = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 3), mt); pod.position.z = 2.2; head.add(pod); for (let i = 0; i < 6; i++) { const h = new THREE.Mesh(new THREE.CircleGeometry(0.3, 10), gl); h.position.set(-0.8 + (i % 3) * 0.8, i < 3 ? 0.5 : -0.5, 3.71); head.add(h); } muzZ = 3.8; }
  else if (G.kind === 'beam') { bar(0.5, 3.5, 0, 0); const lens = new THREE.Mesh(new THREE.SphereGeometry(0.6, 14, 10), gl); lens.position.z = 4.6; head.add(lens); muzZ = 4.8; }
  else if (G.kind === 'orbital') { const dish = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 0.6, 1.2, 24, 1, true), mt); dish.material.side = THREE.DoubleSide; dish.rotation.x = Math.PI / 2; dish.position.z = 1.4; head.add(dish); const core = new THREE.Mesh(new THREE.SphereGeometry(0.7, 14, 10), gl); core.position.z = 1.8; head.add(core); muzZ = 2; }
  else if (G.kind === 'collapsar') { bar(0.7, 3, 0, 0); const orb = new THREE.Mesh(new THREE.SphereGeometry(1.1, 18, 12), gl); orb.position.z = 4.4; head.add(orb); for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.1, 6, 24), gl); r.position.z = 4.4; r.rotation.set(i, i * 0.7, 0); head.add(r); } muzZ = 5; }
  else { bar(0.3, 4, 0, 0); muzZ = 5; }
  const muzzle = new THREE.Object3D(); muzzle.position.z = muzZ; head.add(muzzle);
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTex, color: c.clone().multiplyScalar(4), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); flash.scale.setScalar(6); muzzle.add(flash);
  t.traverse(o => { if (o.isMesh) o.castShadow = false; });
  return { g: t, head, muzzle, flash, f: 0, aim: null };
}
function syncTurrets() {
  const sig = S.guns.join(',') + '|' + S.slots; if (sig === ORB.sig) return; ORB.sig = sig;
  for (const t of ORB.turrets) if (t) ORB.g.remove(t.g); ORB.turrets = [];
  S.guns.forEach((id, i) => { const G = GUNS.find(g => g.id === id); if (!G) return; const t = buildTurret(G); t.g.position.set(...SLOT_POS[i]); ORB.g.add(t.g); ORB.turrets[i] = t; });
}
const _mz = new THREE.Vector3();
function muzzleOf(si, tgt) {
  const t = ORB.turrets[si]; if (!t) return tmp2.copy(tgt).addScaledVector(skyDir, 200);
  t.aim = tgt.clone(); t.head.lookAt(tgt); ORB.g.updateMatrixWorld(true); t.muzzle.getWorldPosition(_mz); t.f = 1;
  if (camera.position.distanceTo(_mz) < 120) AU.tone({ f: 90, f2: 40, dur: 0.18, gain: 0.05, pos: _mz });
  return _mz;
}
function updateOrbiter(dt) {
  syncTurrets();
  const c = loc === 'gunner' ? GS.base : P.pos;
  const want = tmp.set(c.x + 55, W.padH + 140, c.z - 45);
  if (loc !== 'gunner') ORB.g.position.lerp(want, 1 - Math.exp(-dt * 0.08));
  if (ORB.g.position.y < 10) ORB.g.position.copy(want);
  ORB.g.rotation.set(0, 0.5 + Math.sin(time * 0.05) * 0.05, Math.sin(time * 0.3) * 0.01);
  for (const t of ORB.turrets) { if (!t) continue; t.f = Math.max(0, t.f - dt * 6); t.flash.material.opacity = t.f; t.flash.scale.setScalar(4 + t.f * 6); if (t.aim) t.head.lookAt(t.aim); }
}

function gunTarget() {
  const C = loc === 'gunner' ? (GS.aim || GS.base) : P.pos;
  for (let t = 0; t < 12; t++) {
    camera.getWorldDirection(tmp); const a = Math.atan2(tmp.z, tmp.x) + (Math.random() < 0.6 ? (Math.random() - .5) * 1.6 : Math.random() * Math.PI * 2);
    const d = 28 + Math.random() * 110, x = C.x + Math.cos(a) * d * (loc === 'gunner' ? 0.4 : 1), z = C.z + Math.sin(a) * d * (loc === 'gunner' ? 0.4 : 1);
    if (Math.hypot(x, z) > W.limit || Math.hypot(x - W.shipPos.x, z - W.shipPos.z) < 26) continue;
    return new THREE.Vector3(x, getH(x, z), z);
  }
  return null;
}
function gunImpact(G, p) {
  const k = 1 + S.upg.gfire * 0.08, r = G.r * (1 + S.upg.gcal * 0.06), v = digAt(p.x, p.z, r, G.d * k);
  if (v > 0) { addRemoved(v, G.id); gunOre(v); }
  p.y = getH(p.x, p.z);
  addHot(p, r * 1.25, 1.2);
  boomFx(p, r, G.col, G.kind === 'tracer' ? 0.5 : 1);
  if (r >= 3 || Math.random() < 0.3) AU.boom(p); else AU.crack(p);
}
function fireProj(G, from, tgt, speed) {
  const p = getProj(G.col); p.kind = G.kind === 'rocket' ? 'rocket' : 'tracer'; p.gun = G; p.tgt.copy(tgt); p.m.position.copy(from); p.speed = speed;
  const big = G.kind === 'rocket' ? 4 : G.kind === 'mass' ? 4 : G.kind === 'seismic' ? 6 : 3; p.m.scale.set(big, big, G.kind === 'rocket' ? 4 : 16); p.col = new THREE.Color(G.col).multiplyScalar(3);
}
function shoot(G, si, tgt) {
  const from = muzzleOf(si, tgt).clone();
  if (G.kind === 'orbital') { const h = addHot(tgt, G.r, -1); orbitals.push({ G, tgt, t: 1.8, h }); AU.tone({ f: 880, dur: 0.15, gain: 0.08, type: 'square', pos: tgt }); AU.tone({ f: 880, dur: 0.15, gain: 0.08, type: 'square', pos: tgt, delay: 0.4 }); if (loc === 'surface') warn('Orbital strike coming! Get out of the red circle!', 1.6); return; }
  if (G.kind === 'collapsar') { const p = getProj(G.col); p.kind = 'tracer'; p.gun = { ...G, kind: 'sing' }; p.tgt.copy(tgt); p.m.position.copy(from); p.speed = 200; p.m.scale.set(8, 8, 8); return; }
  if (G.kind === 'rail') { gunBeam.visible = true; gunBeam.position.copy(from); gunBeam.lookAt(tgt); gunBeam.scale.set(0.5, 0.5, from.distanceTo(tgt)); gunBeam.material.uniforms.uC.value.set(G.col); gunBeam.material.uniforms.uI.value = 4; railFlash = 0.2; gunImpact(G, tgt); return; }
  if (G.kind === 'mass') { for (let i = 0; i < 10; i++) pendingShots.push({ t: i * 0.07, G: { ...G, kind: 'tracer' }, si, tgt: new THREE.Vector3(tgt.x + (Math.random() - .5) * 7, 0, tgt.z + (Math.random() - .5) * 7) }); return; }
  if (G.kind === 'seismic') { fireProj(G, from, tgt, 220); pendingShots.push({ t: 0.5, G: { ...G, kind: 'tracer' }, si, tgt: tgt.clone(), echo: true }); return; }
  fireProj(G, from, tgt, G.kind === 'rocket' ? 150 : 300);
}
const GS = { t: 0, manual: true, yaw: 0, pitch: -1.1, aim: null, base: new THREE.Vector3(), vol0: 0, hold0: 0 };
function updateGuns(dt) {
  updateOrbiter(dt);
  const gunner = loc === 'gunner';
  if (!gunner && !S.gunsOn) { gunBeam.visible = false; beamGun = null; }
  else {
    const rate = 1 + S.upg.grate * 0.04, manual = gunner && GS.manual;
    S.guns.forEach((id, si) => {
      const G = GUNS.find(g => g.id === id); if (!G) return;
      gunT[si] = (gunT[si] ?? Math.random() * G.iv) - dt * rate;
      const hand = manual && G.kind !== 'orbital';
      if (hand && !(mouseL && GS.aim)) { gunT[si] = Math.max(gunT[si], 0); if (beamGun && beamGun.si === si) beamGun = null; return; }
      if (G.kind === 'beam') {
        if (!beamGun || beamGun.si !== si) beamGun = { si, G, tgt: hand ? GS.aim.clone() : gunTarget(), t: 0, dir: new THREE.Vector3(Math.random() - .5, 0, Math.random() - .5).normalize() };
        const B = beamGun; if (!B.tgt) { B.tgt = gunTarget(); return; }
        B.t += dt; if (hand) B.tgt.lerp(GS.aim, 1 - Math.exp(-dt * 12)); else B.tgt.addScaledVector(B.dir, dt * 6); B.tgt.y = getH(B.tgt.x, B.tgt.z);
        const from = muzzleOf(si, B.tgt); t_f(si);
        gunBeam.visible = true; gunBeam.position.copy(from); gunBeam.lookAt(B.tgt); gunBeam.scale.set(0.6, 0.6, from.distanceTo(B.tgt));
        gunBeam.material.uniforms.uC.value.set(G.col); gunBeam.material.uniforms.uI.value = 2.4; gunBeam.material.uniforms.uT.value = time;
        while (gunT[si] <= 0) { gunT[si] += G.iv; gunImpact(G, B.tgt.clone()); }
        if (!hand && B.t > 3.5) beamGun = null;
        return;
      }
      if (gunT[si] > 0) return; gunT[si] += G.iv; if (gunT[si] < 0) gunT[si] = 0;
      let tgt = hand ? GS.aim.clone().add(new THREE.Vector3((Math.random() - .5) * 2.5, 0, (Math.random() - .5) * 2.5)) : gunTarget(); if (!tgt) return;
      tgt.y = getH(tgt.x, tgt.z);
      shoot(G, si, tgt);
    });
  }
  for (let k = pendingShots.length - 1; k >= 0; k--) { const s = pendingShots[k]; s.t -= dt; if (s.t > 0) continue; pendingShots.splice(k, 1); s.tgt.y = getH(s.tgt.x, s.tgt.z); if (s.echo) { gunImpact(s.G, s.tgt); shake = Math.max(shake, loc === 'surface' && camera.position.distanceTo(s.tgt) < 40 ? 0.5 : 0); } else fireProj(s.G, muzzleOf(s.si, s.tgt).clone(), s.tgt, 320); }
  if (railFlash > 0) { railFlash -= dt; gunBeam.material.uniforms.uI.value = Math.max(0, railFlash / 0.2) * 4; if (railFlash <= 0 && !beamGun) gunBeam.visible = false; }
  if (!beamGun && railFlash <= 0) gunBeam.visible = false;
  for (let k = orbitals.length - 1; k >= 0; k--) {
    const o = orbitals[k]; o.t -= dt; TRI.uHotI.value[o.h] = -(0.6 + 0.4 * Math.sin(time * 18));
    if (o.t <= 0) { TRI.uHotI.value[o.h] = 0; const from = o.tgt.clone().addScaledVector(skyDir, 500); gunBeam.visible = true; gunBeam.position.copy(from); gunBeam.lookAt(o.tgt); gunBeam.scale.set(4, 4, 500); gunBeam.material.uniforms.uC.value.set('#ff3a1a'); railFlash = 0.5; gunBeam.material.uniforms.uI.value = 5; gunImpact(o.G, o.tgt); orbitals.splice(k, 1); gradePass.uniforms.uFlash.value = 0.12; }
  }
}
function t_f(si) { const t = ORB.turrets[si]; if (t) t.f = 0.7 + Math.random() * 0.3; }
let railFlash = 0;

// ---------------- manual gun shift (pilot seat on the bridge)
const gunSecs = () => 180 + S.upg.solar * 20;
async function startGunShift() {
  if (busy) return;
  if (!S.guns.length) { AU.deny(); feed('No ship guns installed. Buy one in Engineering', '#ff6a5a'); return; }
  if (S.gunDay === S.day) { AU.deny(); feed('Gun battery is empty. It recharges by tomorrow morning', '#ff6a5a'); return; }
  busy = true; AU.door(); await fade(true, 400);
  S.gunDay = S.day; GS.t = gunSecs(); GS.manual = true; GS.yaw = 0.5 + Math.PI; GS.pitch = -1.05; GS.aim = null;
  GS.base.set(0, W.padH, 0); ORB.g.position.set(55, W.padH + 140, -45); GS.vol0 = S.removed; GS.hold0 = S.hold || 0;
  loc = 'gunner'; mainPass.scene = surf; VM.root.visible = false; clearMiningFx(); mouseL = mouseR = false;
  document.body.classList.add('gunner'); setLock(true);
  await sleep(100); fade(false, 600); busy = false;
  radio('Manual fire mode. Aim with the mouse, left-click to fire, X for auto/manual, Esc to stop.', 'Ship AI · KESTREL');
}
async function endGunShift() {
  if (loc !== 'gunner' || busy) return;
  busy = true; await fade(true, 350);
  const vol = S.removed - GS.vol0, cash = Math.round((S.hold || 0) * unitVal()); S.hold = 0; S.credits += cash; S.stats.earned += cash;
  loc = 'ship'; mainPass.scene = ship; document.body.classList.remove('gunner'); TRI.uAimS.value = 0; gunBeam.visible = false; beamGun = null; mouseL = false;
  camera.fov = 72; camera.updateProjectionMatrix(); save();
  await sleep(100); fade(false, 500); busy = false; updateLockHint();
  radio(`Manual fire over. You blasted away ${spaced(vol)} m³${S.tractor ? ` · ship cargo ₵${fmt(cash)}` : ' · No tractor beam, so the ore was lost'}.`, 'Ship AI · KESTREL');
}
function gunnerUpdate(dt) {
  const active = locked && !uiOpen && mode === 'play';
  if (active) { GS.yaw -= mdx * 0.0018; GS.pitch = clamp(GS.pitch - mdy * 0.0018, -1.5, -0.2); }
  fovZoom = damp(fovZoom, mouseR && active ? 1 : 0, 10, dt);
  camera.position.copy(ORB.g.position).add(tmp.set(0, -24, 0));
  camera.rotation.set(GS.pitch, GS.yaw, 0, 'YXZ');
  camera.fov = damp(camera.fov, 60 - fovZoom * 32, 8, dt); camera.updateProjectionMatrix();
  // ray march to the ground
  camera.getWorldDirection(tmp); GS.aim = null; const half = W.S / 2 - 2;
  for (let d = 20; d < 900; d += 1.5) { const x = camera.position.x + tmp.x * d, y = camera.position.y + tmp.y * d, z = camera.position.z + tmp.z * d; if (Math.abs(x) > half || Math.abs(z) > half) break; if (y <= getH(x, z)) { GS.aim = new THREE.Vector3(x, getH(x, z), z); break; } }
  if (GS.aim) { TRI.uAim.value.set(GS.aim.x, GS.aim.y, GS.aim.z, 5); TRI.uAimS.value = GS.manual ? (mouseL ? 0.95 : 0.45) : 0.15; } else TRI.uAimS.value = 0;
  if (mode === 'play' && !uiOpen) { GS.t -= dt; if (GS.t <= 0) { GS.t = 0; endGunShift(); } }
  updateGuns(dt); updateProjs(dt); updateGadgets(dt);
  // HUD
  const h = $('#gunHud'); if (!h) return; const s = Math.ceil(GS.t);
  h.innerHTML = `<div class="gh1">Ship gun firing <span>${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</span></div>
  <div class="gh2"><b>X</b> ${GS.manual ? '<em>Manual</em> · Left-click = fire where you aim' : '<em style="color:#79f2a6">Auto</em> · Guns fire by themselves'} &nbsp; <b>Right-click</b> Zoom &nbsp; <b>Esc</b> Stop</div>
  <div class="gh3">${S.guns.map((id, i) => { const G = GUNS.find(g => g.id === id); const rdy = G.kind === 'orbital' ? 1 - clamp((gunT[i] || 0) / G.iv, 0, 1) : 1 - clamp((gunT[i] || 0) / G.iv, 0, 1); return `<div><span style="color:${G.col}">●</span> ${G.name}${G.kind === 'orbital' ? ' <i>own timer</i>' : ''}<u><s style="width:${rdy * 100}%;background:${G.col}"></s></u></div>`; }).join('')}</div>
  <div class="gh4">${S.tractor ? `Ship hold ${(S.hold || 0).toFixed(1)} / ${holdCap()} units · ≈ ₵${fmt(Math.round((S.hold || 0) * unitVal()))}` : 'No tractor beam. Broken ore drifts off into space'} · This run −${spaced(S.removed - GS.vol0)} m³</div>`;
}

// ================================================================ CHARGES · GEAR · DRONES · SUIT GADGETS
const live = { charges: [], rigs: [], beacons: [], sings: [], drones: [], finds: [] };
let tetherPull = false, lightOn = false, anchor = null, hopUsed = false;
const chargeMeshG = new THREE.CylinderGeometry(0.09, 0.09, 0.26, 12);
function cycleCharge() { const ids = CHARGES.map(c => c.id).filter(id => (S.charges[id] || 0) > 0); if (!ids.length) { warn('No bombs. Buy some in the Workshop'); AU.deny(); return; } const i = ids.indexOf(S.chargeSel); S.chargeSel = ids[(i + 1) % ids.length]; AU.ui(); feed(`Bomb: ${CHARGES.find(c => c.id === S.chargeSel).name} ×${S.charges[S.chargeSel]}`, '#ffb547'); }
function throwCharge() {
  let id = S.chargeSel; if (!(S.charges[id] > 0)) { id = CHARGES.map(c => c.id).find(c => S.charges[c] > 0); if (!id) { warn('No bombs. Buy some in the Workshop'); AU.deny(); return; } S.chargeSel = id; }
  const C = CHARGES.find(c => c.id === id); S.charges[id]--;
  const m = new THREE.Mesh(chargeMeshG, new THREE.MeshStandardMaterial({ color: 0x2a2d33, emissive: C.col, emissiveIntensity: 2, metalness: 0.6, roughness: 0.4 })); surf.add(m);
  camera.getWorldDirection(tmp); m.position.copy(camera.position).addScaledVector(tmp, 0.6).y -= 0.2;
  const v = tmp.clone().multiplyScalar(11).add(new THREE.Vector3(0, 3.5, 0));
  live.charges.push({ C, m, v, fuse: -1, dir: new THREE.Vector3(tmp.x, 0, tmp.z).normalize(), hot: -1 });
  AU.tone({ f: 300, f2: 160, dur: 0.15, gain: 0.08 });
}
function blast(C, p, dir, srcO) {
  const r = C.r * (1 + S.upg.blast * 0.15), src = srcO || 'c_' + C.id;
  const dig = (x, z, rr, d) => { const v = digAt(x, z, rr, d); if (v > 0) { addRemoved(v, src); oreFromDig(new THREE.Vector3(x, getH(x, z), z), new THREE.Vector3(0, 1, 0), v); } };
  if (C.kind === 'pit') dig(p.x, p.z, r, C.d);
  if (C.kind === 'tunnel') for (let k = 0; k < C.len * (1 + S.upg.blast * 0.15); k += 1) { dig(p.x + dir.x * k, p.z + dir.z * k, r, C.d); if (k % 3 === 0) { const q = new THREE.Vector3(p.x + dir.x * k, 0, p.z + dir.z * k); q.y = getH(q.x, q.z); emitSparks(q, new THREE.Vector3(0, 1, 0), 10, 5, new THREE.Color(C.col).multiplyScalar(4), 1, 0.06, 0.8); } }
  if (C.kind === 'shaker') { dig(p.x, p.z, r, C.d); for (const d of W.deposits) if (d.alive && Math.hypot(d.x - p.x, d.z - p.z) < r) { addRemoved(d.size ** 3 * 2.5, src); breakDeposit(d, new THREE.Vector3(d.x, d.y + d.size, d.z), new THREE.Vector3(0, 1, 0)); } shake = Math.max(shake, 1); }
  if (C.kind === 'sing') { spawnSing(p, { r: r * 0.55, d: C.d, col: C.col, id: src }); return; }
  p.y = getH(p.x, p.z); addHot(p, r * 1.2, 1.3); boomFx(p, r, C.col, 1.2); AU.boom(p);
}
function spawnSing(p, G) {
  const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshBasicMaterial({ color: 0x000000 })));
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 3.2, 64), new THREE.MeshBasicMaterial({ map: radialTex, color: G.col || 0xb066ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; g.add(ring);
  g.position.copy(p).y += 1.5; surf.add(g); live.sings.push({ g, ring, p: p.clone(), life: 4, t: 0, G }); AU.tone({ f: 60, f2: 25, dur: 4, gain: 0.4, pos: p, att: 0.3 });
}
function placeRig() {
  if (!S.gear.rig) { warn('No mining rig yet. Get it in the Workshop'); AU.deny(); return; }
  if (live.rigs.length >= S.gear.rig) { warn(`Rig limit: ${S.gear.rig}`); AU.deny(); return; }
  const p = aimOk && aimPt.distanceTo(P.pos) < 8 ? aimPt.clone() : P.pos.clone().add(new THREE.Vector3(-Math.sin(P.yaw) * 2, 0, -Math.cos(P.yaw) * 2));
  if (Math.hypot(p.x - W.shipPos.x, p.z - W.shipPos.z) < 7) { warn('You can’t place it right next to the lander'); return; }
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; const l = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.7, 8), VMM.steel); l.position.set(Math.cos(a) * 0.5, 0.75, Math.sin(a) * 0.5); l.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); g.add(l); }
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.45, 0.5, 3, 0.06), VMM.drillPaint); body.position.y = 1.45; g.add(body);
  const bit = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.1, 12), VMM.steel); bit.rotation.x = Math.PI; bit.position.y = 0.75; g.add(bit);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshStandardMaterial({ color: 0, emissive: 0xff3a2a, emissiveIntensity: 4 })); led.position.y = 1.72; g.add(led);
  g.position.set(p.x, getH(p.x, p.z), p.z); surf.add(g); live.rigs.push({ g, bit, led, t: 0 }); AU.tone({ f: 200, dur: 0.3, gain: 0.15 }); feed('Mining rig placed. It digs by itself until the shift ends', '#ffb347');
}
function placeBeacon() {
  if (!S.gear.beacon) { warn('No beacon yet. Get it in the Workshop'); AU.deny(); return; }
  if (live.beacons.length >= S.gear.beacon) { const b = live.beacons.shift(); surf.remove(b.g); }
  const g = new THREE.Group(); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 8), VMM.steel); pole.position.y = 1.1; g.add(pole);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), new THREE.MeshStandardMaterial({ color: 0, emissive: 0x79f2a6, emissiveIntensity: 5 })); lamp.position.y = 2.25; g.add(lamp);
  g.position.copy(P.pos); surf.add(g); live.beacons.push({ g, lamp, n: live.beacons.length + 1 }); AU.ping(); feed('Beacon placed', '#79f2a6');
}
function toggleAnchor() {
  if (S.upg.boots < 5) { warn('Anchor unlocks at Boots level 5. Suit Locker'); AU.deny(); return; }
  if (anchor) { anchor = null; AU.ui(); return; }
  const reach = 10 + S.upg.tether * 7.5; camera.getWorldDirection(tmp);
  for (let t = 1; t < reach; t += 0.3) { const x = camera.position.x + tmp.x * t, y = camera.position.y + tmp.y * t, z = camera.position.z + tmp.z * t; if (y < getH(x, z)) { anchor = new THREE.Vector3(x, getH(x, z) + 0.2, z); AU.tone({ f: 1200, f2: 400, dur: 0.15, gain: 0.1 }); return; } }
  warn(`No rock within anchor range (${reach} m)`); AU.deny();
}
const anchorLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xffd27a })); anchorLine.frustumCulled = false; anchorLine.visible = false; surf.add(anchorLine);
const searchLight = new THREE.SpotLight(0xf4f8ff, 0, 45, 0.45, 0.5, 1.2); surf.add(searchLight, searchLight.target);
function droneMesh(col) {
  const g = new THREE.Group(); const c = new THREE.Color(col);
  g.add(new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.14, 0.34, 3, 0.05), VMM.gun));
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshStandardMaterial({ color: 0, emissive: c, emissiveIntensity: 4 })); eye.position.set(0, -0.05, -0.15); g.add(eye);
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + Math.PI / 4; const r = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 6, 20), VMM.paint); r.rotation.x = Math.PI / 2; r.position.set(Math.cos(a) * 0.24, 0.04, Math.sin(a) * 0.24); g.add(r); }
  const glowS = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTex, color: c, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.6, transparent: true })); glowS.scale.setScalar(0.7); glowS.position.y = -0.1; g.add(glowS);
  return g;
}
function clearShiftGear() {
  for (const k of ['charges', 'rigs', 'beacons']) { for (const o of live[k]) { surf.remove(o.g || o.m); if (o.hot >= 0 && o.hot !== undefined) TRI.uHotI.value[o.hot] = 0; } live[k].length = 0; }
  for (const d of live.drones) surf.remove(d.g); live.drones.length = 0; anchor = null; tetherPull = false; lightOn = false;
}
function setupShiftGear() { // called when a shift starts
  clearShiftGear(); for (const o of live.sings) surf.remove(o.g); live.sings.length = 0;
  if (S.dronesOn) DRONES.forEach((D, i) => { const lv = S.drones[D.id] || 0; if (!lv) return; const g = droneMesh(D.col); g.scale.setScalar(1.8); g.position.copy(P.pos).y += 3; surf.add(g); live.drones.push({ D, lv, g, t: 1 + i, a: i * 1.6 }); });
  anchor = null; tetherPull = false; hopUsed = false;
}
const droneBeam = new THREE.Mesh(beamGeo, beamMat(1.6)); droneBeam.frustumCulled = false; droneBeam.visible = false; surf.add(droneBeam); let droneBeamT = 0;
function updateGadgets(dt) {
  // thrown charges
  for (let i = live.charges.length - 1; i >= 0; i--) {
    const c = live.charges[i];
    if (c.fuse < 0) { c.v.y -= W.def.gravity * dt; c.m.position.addScaledVector(c.v, dt); c.m.rotation.x += dt * 8; const h = getH(c.m.position.x, c.m.position.z); if (c.m.position.y < h + 0.12) { c.m.position.y = h + 0.12; c.fuse = 2.4; c.hot = addHot(c.m.position, c.C.r * (1 + S.upg.blast * 0.15), -1); AU.beep(1200); } continue; }
    c.fuse -= dt; TRI.uHotI.value[c.hot] = -(0.6 + 0.4 * Math.sin(time * (10 + (2.4 - c.fuse) * 8)));
    c.m.material.emissiveIntensity = 1 + (Math.sin(time * 20) > 0 ? 4 : 0);
    if (c.fuse <= 0) { TRI.uHotI.value[c.hot] = 0; surf.remove(c.m); blast(c.C, c.m.position.clone(), c.dir, c.src); live.charges.splice(i, 1); }
  }
  // singularities (charges + collapsar gun)
  for (let i = live.sings.length - 1; i >= 0; i--) {
    const sg = live.sings[i]; sg.life -= dt; sg.t += dt; const sc = Math.min(1, sg.t * 2) * Math.min(1, sg.life * 2);
    sg.g.scale.setScalar(1.2 * sc * (sg.G.r / 6 + 0.4)); sg.ring.rotation.z += dt * 3;
    emitFrags(tmp2.copy(sg.p).add(new THREE.Vector3((Math.random() - .5) * 14, 2, (Math.random() - .5) * 14)), tmp.copy(sg.g.position).sub(tmp2).normalize(), 1, 9);
    if (Math.floor(sg.t * 4) !== Math.floor((sg.t - dt) * 4)) { const q = sg.p.clone().add(new THREE.Vector3((Math.random() - .5) * 3, 0, (Math.random() - .5) * 3)); const v = digAt(q.x, q.z, sg.G.r, sg.G.d * (sg.G.k || 1)); if (v > 0) { addRemoved(v, sg.G.id); if (sg.G.earn) gunOre(v); } q.y = getH(q.x, q.z); addHot(q, sg.G.r * 1.2, 1); boomFx(q, sg.G.r * 0.6, sg.G.col, 0.6); }
    if (sg.life <= 0) { surf.remove(sg.g); live.sings.splice(i, 1); }
  }
  // mining rigs
  for (const r of live.rigs) {
    r.t += dt; r.bit.rotation.y += dt * 25; r.led.material.emissiveIntensity = 2 + Math.sin(time * 8) * 2;
    if (r.t > 0.9) { r.t = 0; const p = r.g.position; const v = digAt(p.x, p.z, 1.9, 0.45); if (v > 0) { addRemoved(v, 'rig'); oreFromDig(new THREE.Vector3(p.x + 1.2, getH(p.x, p.z), p.z), new THREE.Vector3(0.4, 1, 0).normalize(), v); } emitSparks(new THREE.Vector3(p.x, getH(p.x, p.z), p.z), new THREE.Vector3(0, 1, 0), 6, 4, new THREE.Color(4, 1.4, 0.4), 1, 0.04, 0.6); if (camera.position.distanceTo(p) < 30) AU.crack(p); }
    r.g.position.y = damp(r.g.position.y, getH(r.g.position.x, r.g.position.z), 3, dt);
  }
  for (const b of live.beacons) b.lamp.material.emissiveIntensity = 3 + Math.sin(time * 4) * 2;
  // anchor & tether
  anchorLine.visible = !!anchor;
  if (anchor) { tmp.copy(anchor).sub(P.pos); const d = tmp.length(); if (d > 1.4) P.vel.copy(tmp.normalize().multiplyScalar(16)); else P.vel.set(0, 0, 0); P.grounded = d < 1.4; const ap = anchorLine.geometry.attributes.position; ap.setXYZ(0, camera.position.x + 0.2, camera.position.y - 0.3, camera.position.z); ap.setXYZ(1, anchor.x, anchor.y, anchor.z); ap.needsUpdate = true; if (keys.Space) anchor = null; }
  if (tetherPull) { tmp.set(W.shipPos.x - P.pos.x, 0, W.shipPos.z + 11 - P.pos.z); const d = tmp.length(), lv = S.upg.tether, range = lv >= 4 ? 1e9 : lv * 60; if (d > range) { warn(`Too far to pull (over ${range} m)`); tetherPull = false; } else if (d < 3) tetherPull = false; else { const sp = 8 + lv * 3; P.vel.x = tmp.x / d * sp; P.vel.z = tmp.z / d * sp; if (P.grounded) P.vel.y = 2.5; } }
  // searchlight
  const lv = S.upg.light; searchLight.intensity = lightOn && lv ? 60 : 0; searchLight.distance = [0, 45, 68, 90][lv] || 1;
  camera.getWorldDirection(tmp); searchLight.position.copy(camera.position).add(new THREE.Vector3(0.3, -0.2, 0)); searchLight.target.position.copy(camera.position).addScaledVector(tmp, 10);
  // drones
  droneBeamT -= dt; if (droneBeamT <= 0) droneBeam.visible = false;
  live.drones.forEach((dr, i) => {
    dr.a += dt * 0.6; const tgt = tmp2.set(P.pos.x + Math.cos(dr.a + i * 1.6) * 2.4, P.pos.y + 2.6 + Math.sin(time * 1.4 + i) * 0.3, P.pos.z + Math.sin(dr.a + i * 1.6) * 2.4);
    dr.g.position.lerp(tgt, 1 - Math.exp(-dt * 3)); dr.g.rotation.y = -dr.a;
    const mult = 1 + (dr.lv - 1) * 0.6; dr.t -= dt;
    if (dr.D.id === 'oxy') { P.o2 = Math.min(U('oxygen'), P.o2 + dt * (0.25 + 0.2 * (dr.lv - 1))); return; }
    if (dr.t > 0) return;
    const ang = Math.random() * Math.PI * 2, dist = dr.D.id === 'sapper' ? 9 + Math.random() * 6 : 2.5 + Math.random() * 4.5;
    const p = new THREE.Vector3(P.pos.x + Math.cos(ang) * dist, 0, P.pos.z + Math.sin(ang) * dist); if (Math.hypot(p.x, p.z) > W.limit) return; p.y = getH(p.x, p.z);
    if (dr.D.id === 'digger') { dr.t = 0.9 / mult; const v = digAt(p.x, p.z, 1.4, 0.55); if (v > 0) { addRemoved(v, 'digger'); oreFromDig(p, new THREE.Vector3(0, 1, 0), v); } addHot(p, 1.6, 0.9); emitSparks(p, new THREE.Vector3(0, 1, 0), 8, 4, new THREE.Color(4, 1, 0.4), 1, 0.04, 0.6); droneBeam.visible = true; droneBeamT = 0.12; droneBeam.position.copy(dr.g.position); droneBeam.lookAt(p); droneBeam.scale.set(0.03, 0.03, dr.g.position.distanceTo(p)); droneBeam.material.uniforms.uC.value.set('#ff4a2a'); droneBeam.material.uniforms.uI.value = 3; }
    if (dr.D.id === 'prospector') { dr.t = 3.2 / mult; W.oreAcc += 1; oreFromDig(p, new THREE.Vector3(0, 1, 0), 0); emitDust(p, new THREE.Vector3(0, 1, 0), 2, 0.8); AU.ping(); }
    if (dr.D.id === 'sapper') { dr.t = 7 / mult; const C = CHARGES[0], m = new THREE.Mesh(chargeMeshG, new THREE.MeshStandardMaterial({ color: 0x2a2d33, emissive: '#ff3a2a', emissiveIntensity: 2 })); m.position.copy(p).y += 0.12; surf.add(m); live.charges.push({ C: { ...C, id: 'plain' }, m, v: new THREE.Vector3(), fuse: 2.4, dir: new THREE.Vector3(1, 0, 0), hot: addHot(p, C.r, -1), src: 'sapper' }); }
  });
  // finds
  for (const f of live.finds) {
    if (f.got) continue; f.m.rotation.y += dt; const exposed = getH(f.p.x, f.p.z) < f.p.y + 0.8;
    if (exposed && !f.m.visible) { f.m.visible = true; f.m.position.y = getH(f.p.x, f.p.z) + 0.35; popup('Relic found!', '#ffd27a', true); AU.buy(); }
    if (f.m.visible && Math.hypot(P.pos.x - f.p.x, P.pos.z - f.p.z) < 2.2) { f.got = true; f.m.visible = false; S.finds.push(f.F.name); S.credits += f.F.val; S.stats.earned += f.F.val; feed(`Relic: ${f.F.name} · +₵${fmt(f.F.val)} · Now in the museum`, '#ffd27a'); AU.buy(); save(); }
  }
}
function spawnFinds(rng) {
  for (const f of live.finds) surf.remove(f.m); live.finds.length = 0;
  for (let i = 0; i < 3; i++) {
    const a = rng() * Math.PI * 2, d = 40 + rng() * (W.limit - 50), x = Math.cos(a) * d, z = Math.sin(a) * d, F = FINDS[Math.floor(rng() * FINDS.length)];
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 0), new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffb040, emissiveIntensity: 2.5, metalness: 0.8, roughness: 0.2, flatShading: true })); m.visible = false; surf.add(m);
    live.finds.push({ F, m, p: new THREE.Vector3(x, getH(x, z) - 2.2 - rng() * 1.5, z), got: false });
  }
}
async function doHop() {
  if (!S.upg.hop) { warn('No hop yet. Get it at Lander Service'); AU.deny(); return; }
  if (hopUsed) { warn('You can hop only once per shift'); AU.deny(); return; }
  if (busy) return; busy = true; hopUsed = true; AU.warp(); await fade(true, 600);
  S.site = { seed: Math.floor(Math.random() * 9000) + 1, tag: null }; buildAsteroid(curAst(), S.site); const keepHop = true;
  P.pos.set(0, getH(0, 11.8), 11.8); P.vel.set(0, 0, 0); setupShiftGear(); hopUsed = keepHop;
  await sleep(150); fade(false, 800); busy = false; radio('You’ve reached the new landing spot. Your oxygen and cargo are the same.', 'Ship AI · KESTREL');
}
function breakDeposit(d, pt, n) {
  d.alive = false; W.root.remove(d.group); d.ore.geometry.dispose();
  const i = W.colliders.indexOf(d.col); if (i >= 0) W.colliders.splice(i, 1);
  const c = tmp2.set(d.x, d.y + d.size * 0.4, d.z).clone();
  while (d.released < d.yield) { d.released++; spawnChunk(d.type, c, new THREE.Vector3((Math.random() - .5), 1, (Math.random() - .5)).normalize()); }
  emitFrags(c, new THREE.Vector3(0, 1, 0), 28, 6, 1.6); emitDust(c, new THREE.Vector3(0, 0.6, 0), 10, 1.8 * d.size);
  emitSparks(c, new THREE.Vector3(0, 1, 0), 70, 7, new THREE.Color(RES[d.type].hex).multiplyScalar(4), 1.2, 0.05, 1.0);
  AU.boom(c); shake = 1.0; gradePass.uniforms.uFlash.value = 0.08;
}

// ================================================================ UPDATE: EFFECTS
const _c = new THREE.Color();
function updateEffects(dt) {
  const g = W.def ? W.def.gravity : 3;
  for (let i = 0; i < MAXS; i++) {
    if (sLife[i] <= 0) { sSize[i] = 0; continue; }
    sLife[i] -= dt; const t = Math.max(0, sLife[i] / sMax[i]);
    sVel[i * 3 + 1] -= g * dt; sPos[i * 3] += sVel[i * 3] * dt; sPos[i * 3 + 1] += sVel[i * 3 + 1] * dt; sPos[i * 3 + 2] += sVel[i * 3 + 2] * dt;
    if (W.heights) { const h = getH(sPos[i * 3], sPos[i * 3 + 2]); if (sPos[i * 3 + 1] < h) { sPos[i * 3 + 1] = h; sVel[i * 3 + 1] *= -0.35; sVel[i * 3] *= 0.6; sVel[i * 3 + 2] *= 0.6; } }
    const k = t * t; sCol[i * 3] = sBase[i * 3] * k * 1.4; sCol[i * 3 + 1] = sBase[i * 3 + 1] * k * k; sCol[i * 3 + 2] = sBase[i * 3 + 2] * k * k * k;
    if (sLife[i] <= 0) sSize[i] = 0;
  }
  sparkGeo.attributes.position.needsUpdate = true; sparkGeo.attributes.aCol.needsUpdate = true; sparkGeo.attributes.aSize.needsUpdate = true;
  for (let i = 0; i < FRAGN; i++) {
    const f = fr[i]; if (f.life <= 0) continue;
    f.life -= dt; f.v.y -= g * dt; f.p.addScaledVector(f.v, dt); f.r.x += f.rv.x * dt; f.r.y += f.rv.y * dt; f.r.z += f.rv.z * dt;
    const h = getH(f.p.x, f.p.z); if (f.p.y < h + f.s * 0.5) { f.p.y = h + f.s * 0.5; f.v.y *= -0.3; f.v.x *= 0.55; f.v.z *= 0.55; f.rv.multiplyScalar(0.6); }
    dummy.position.copy(f.p); dummy.rotation.copy(f.r); dummy.scale.setScalar(f.s * Math.min(1, f.life * 1.5)); dummy.updateMatrix(); frags.setMatrixAt(i, dummy.matrix);
    if (f.life <= 0) { dummy.scale.setScalar(0); dummy.updateMatrix(); frags.setMatrixAt(i, dummy.matrix); }
  }
  frags.instanceMatrix.needsUpdate = true;
  for (const d of dustPool) {
    if (d.life <= 0) continue; d.life -= dt; const t = 1 - d.life / d.max;
    d.sprite.position.addScaledVector(d.v, dt); d.v.multiplyScalar(1 - dt * 0.6);
    d.sprite.scale.setScalar(mix(d.s0, d.s1, 1 - Math.pow(1 - t, 2))); d.sprite.material.opacity = Math.sin(Math.min(1, t * 1.2) * Math.PI) * 0.45;
    if (d.life <= 0) d.sprite.visible = false;
  }
  // chunks
  const cap = U('cargo'), mag = 3.2 + S.upg.cargo * 0.4;
  for (const c of chunks) {
    if (!c.active) continue; c.age += dt;
    const m = c.mesh, dx = camera.position.x - m.position.x, dy = (camera.position.y - 0.5) - m.position.y, dz = camera.position.z - m.position.z, dist = Math.hypot(dx, dy, dz);
    if (!c.seek && c.age > 0.55 && dist < mag && loc === 'surface') {
      if (cargoRoom(c.type)) c.seek = true;
      else if (time - lastFullWarn > 4) { lastFullWarn = time; warn('Cargo is full. Go back to the lander'); AU.deny(); }
    }
    if (c.seek) {
      const sp = 4 + c.age * 6; c.v.set(dx / dist * sp, dy / dist * sp, dz / dist * sp); m.position.addScaledVector(c.v, dt);
      m.scale.multiplyScalar(1 - dt * 1.2);
      if (dist < 0.6) { if (cargoRoom(c.type)) collectChunk(c); else c.seek = false; }
    } else {
      c.v.y -= g * dt; m.position.addScaledVector(c.v, dt);
      const h = getH(m.position.x, m.position.z) + 0.1;
      if (m.position.y < h) { m.position.y = h; c.v.y *= -0.35; c.v.x *= 0.6; c.v.z *= 0.6; c.rv.multiplyScalar(0.6); }
    }
    m.rotation.x += c.rv.x * dt; m.rotation.y += c.rv.y * dt;
  }
}

// ================================================================ VIEW MODEL ANIMATION
const VMB = { x: 0.165, y: -0.125, z: -0.47, rx: 0.03, ry: 0.26, ax: 0.0, ay: -0.13, az: -0.42, arx: 1.1 };
const vmState = { want: 'laser', cur: 'laser', lower: 1, sx: 0, sy: 0, sprint: 0, scan: 0, scanHold: 0, vent: 0, rpm: 0, trig: 0, kick: 0, steamT: 0 };
const _wp = new THREE.Vector3();
function updateVM(dt, hs) {
  const s = vmState;
  const want = curTool().model === 'pick' ? (curTool().heavy ? 'sledge' : 'pick') : curTool().model; s.want = want;
  if (s.cur !== s.want) { s.lower = Math.min(1, s.lower + dt * 5); if (s.lower >= 1) { s.cur = s.want; VM.laser.visible = s.cur === 'laser'; VM.drill.visible = s.cur === 'drill'; VM.PK.g.visible = s.cur === 'pick'; VM.SH.g.visible = s.cur === 'sledge'; } }
  else s.lower = Math.max(0, s.lower - dt * 3.2);
  const T = s.cur === 'laser' ? VM.LZ : s.cur === 'drill' ? VM.DR : s.cur === 'pick' ? VM.PK : VM.SH;
  if (T.sw) { // swing: slow wind-up, fast strike that lands exactly on the hit
    const a = hitAcc, up = a < 0.72 ? Math.sin(a / 0.72 * Math.PI / 2) : 1 - Math.pow((a - 0.72) / 0.28, 2);
    s.fireBlend = damp(s.fireBlend || 0, firing ? 1 : 0, 10, dt); s.swing = damp(s.swing || 0, up, 30, dt);
    const idle = [-0.35, 0.2, -0.85, 0.02, -0.06, 0.05], wind = [0.35, 0.1, -0.55, 0.03, 0.0, 0.12], hitP = [-1.2, 0.05, -0.2, -0.02, -0.07, -0.05];
    const q = idle.map((v, i) => mix(v, mix(hitP[i], wind[i], s.swing), s.fireBlend));
    T.sw.rotation.set(q[0], q[1], q[2]); T.sw.position.set(q[3], q[4], q[5]); T.g.scale.setScalar(0.85);
  }
  s.sx = damp(s.sx, clamp(-mdx * 0.0007, -0.04, 0.04), 10, dt); s.sy = damp(s.sy, clamp(mdy * 0.0007, -0.04, 0.04), 10, dt);
  const sprinting = false;
  s.sprint = damp(s.sprint, sprinting ? 1 : 0, 8, dt);
  s.vent = damp(s.vent, W2.venting > 0 ? 1 : 0, 9, dt);
  s.rpm = damp(s.rpm, firing && s.cur === 'drill' ? 1 : 0, firing ? 2.6 : 1.6, dt);
  s.trig = damp(s.trig, firing ? 1 : 0, 22, dt);
  s.scanHold = Math.max(0, s.scanHold - dt);
  s.scan = damp(s.scan, (mouseR || s.scanHold > 0) && loc === 'surface' ? 1 : 0, 8, dt);
  const amp = Math.min(1, hs / 5) * (P.grounded ? 1 : 0.2);
  const bx = Math.sin(P.phase) * 0.011 * amp, by = -Math.abs(Math.cos(P.phase)) * 0.011 * amp;
  const vib = firing ? (s.cur === 'drill' ? 0.0045 * s.rpm : 0.0018) : 0;
  const jx = (Math.random() - .5) * vib, jy = (Math.random() - .5) * vib;
  const breathe = Math.sin(time * 1.5) * 0.0025;
  s.kick = damp(s.kick, firing ? (s.cur === 'drill' ? 0.014 * s.rpm : 0.008) + W2.focus * 0.004 : 0, 14, dt);
  VM.holder.position.set(VMB.x + bx + s.sx + jx + s.scan * 0.03, VMB.y + by + s.sy + breathe + jy - s.lower * 0.45 - s.sprint * 0.05 - s.vent * 0.02, VMB.z + s.kick - fovZoom * 0.035);
  VM.holder.rotation.set(VMB.rx + s.sy * 2 + s.lower * 0.7 - s.sprint * 0.3 + s.vent * 0.25, VMB.ry + s.sx * 2 + s.sprint * 0.5 + s.vent * 0.35 - fovZoom * 0.03 + s.scan * 0.08, s.sprint * 0.22 + s.vent * 0.75 - s.scan * 0.1);
  // hands
  poseHand(T.rh, 0.86 + s.trig * 0.06, T.sw ? -1 : s.trig);
  poseHand(T.lh, 0.92 + (firing ? 0.06 : 0), -1);
  T.trigger.rotation.x = 0.3 - s.trig * 0.45;
  const off = clamp(s.scan * 1.6, 0, 1);
  if (!T.sw) T.lh.g.position.y = -0.042 - off * 0.32; T.lh.g.visible = off < 0.95;
  // laser specifics
  if (s.cur === 'laser') {
    const L = VM.LZ;
    L.core.scale.y = Math.max(0.04, 1 - heat);
    VMM.cell.emissiveIntensity = (overheated ? 0.6 + Math.sin(time * 20) * 0.5 : 2 + W2.overcharge * 2) * (0.85 + Math.sin(time * 3) * 0.15);
    for (const p of L.panels) p.position.x = p.userData.x0 + p.userData.sx * s.vent * 0.007;
    VMM.reticle.opacity = 0.6 + W2.focus * 0.4;
  }
  if (s.cur === 'drill') { VM.DR.bit.rotation.z += dt * 70 * s.rpm; VM.DR.gear.rotation.x += dt * 30 * s.rpm; }
  VMM.vent.emissiveIntensity = heat * heat * 3.5 + s.vent * 2.5 + (overheated ? 1.5 : 0);
  // steam
  s.steamT -= dt;
  if ((W2.venting > 0 || overheated) && s.steamT <= 0) {
    s.steamT = 0.05; VM.root.updateMatrixWorld(true);
    for (const sp of T.steamPts) { _wp.copy(sp); T.g.localToWorld(_wp); emitSteam(_wp, new THREE.Vector3(Math.sign(sp.x), 0.3, 0).applyQuaternion(camera.quaternion), 1); }
  }
  for (const o of steamPool) { if (o.life <= 0) continue; o.life -= dt; const t = 1 - o.life / o.max; o.s.position.addScaledVector(o.v, dt); o.s.scale.setScalar(0.012 + t * 0.045); o.s.material.opacity = Math.sin(Math.min(1, t * 1.3) * Math.PI) * 0.35; if (o.life <= 0) o.s.visible = false; }
  // scanner arm
  const SA = VM.SA;
  SA.g.visible = s.scan > 0.02;
  SA.g.position.set(VMB.ax + bx * 0.5, VMB.ay - (1 - s.scan) * 0.35 + by * 0.5 + breathe, VMB.az);
  SA.g.rotation.set(VMB.arx - (1 - s.scan) * 0.4, 0.3, 0.12);
  SA.holo.material.opacity = (0.35 + Math.sin(time * 9) * 0.05) * clamp(s.scan * 2 - 1, 0, 1);
  SA.holo.position.y = 0.085 + Math.sin(time * 2) * 0.003;
  VM.root.quaternion.copy(camera.quaternion); vmCam.quaternion.copy(camera.quaternion); vmCam.fov = camera.fov * 0.85; vmCam.updateProjectionMatrix();
}
let screenT = 0;
function drawScreens(dt) {
  screenT -= dt; if (screenT > 0) return; screenT = 0.1;
  const x = VM.lScreenTex.userData.ctx, W_ = 256, H_ = 160; const lc = LASER_COLS[S.laserColor];
  x.fillStyle = '#021016'; x.fillRect(0, 0, W_, H_);
  x.fillStyle = overheated ? '#ff5b4d' : W2.venting > 0 ? '#ffb54a' : '#8ae9ff'; x.font = '700 26px Rajdhani';
  x.fillText(curTool().en, 12, 30);
  x.fillStyle = '#0f2630'; x.fillRect(12, 46, 232, 20);
  x.fillStyle = 'rgba(255,181,74,.28)'; x.fillRect(12 + 232 * VENT_LO, 46, 232 * (VENT_HI - VENT_LO), 20);
  x.fillStyle = heat > 0.85 ? '#ff5b4d' : heat >= VENT_LO ? '#ffd27a' : '#ffb54a'; x.fillRect(12, 46, 232 * heat, 20);
  x.fillStyle = '#8fb0bf'; x.font = '600 16px Rajdhani'; x.fillText('HEAT', 12, 84); x.fillText('FOCUS', 130, 84);
  x.fillStyle = '#0f2630'; x.fillRect(12, 92, 100, 10); x.fillStyle = '#79f2a6'; x.fillRect(12, 92, 100 * S.dur, 10);
  x.fillStyle = '#0f2630'; x.fillRect(130, 92, 114, 10); x.fillStyle = lc; x.fillRect(130, 92, 114 * W2.focus, 10);
  x.fillStyle = '#8fb0bf'; x.fillText(`${massOf(S.cargo).toFixed(0)}/${U('cargo')} KG`, 12, 130); x.fillText(`D-${Math.max(0, 91 - S.day)}`, 190, 130);
  VM.lScreenTex.needsUpdate = true;
  if (VM.scanner.visible) {
    const s = VM.sScreenTex.userData.ctx; s.fillStyle = '#02121a'; s.fillRect(0, 0, 256, 160);
    s.strokeStyle = 'rgba(80,224,255,.35)'; s.lineWidth = 1; for (const r of [25, 50, 70]) { s.beginPath(); s.arc(128, 84, r, 0, 7); s.stroke(); }
    const a = time * 3 % (Math.PI * 2); s.strokeStyle = 'rgba(80,224,255,.9)'; s.lineWidth = 2; s.beginPath(); s.moveTo(128, 84); s.lineTo(128 + Math.cos(a) * 72, 84 + Math.sin(a) * 72); s.stroke();
    const rr = U('scanner');
    for (const d of W.deposits) { if (!d.alive || d.revealed <= 0) continue; const dx = d.x - P.pos.x, dz = d.z - P.pos.z; const lx = dx * Math.cos(P.yaw) - dz * Math.sin(P.yaw), lz = dx * Math.sin(P.yaw) + dz * Math.cos(P.yaw); const px = 128 + lx / rr * 70, py = 84 + lz / rr * 70; if (Math.hypot(px - 128, py - 84) > 72) continue; s.fillStyle = RES[d.type].hex; s.fillRect(px - 3, py - 3, 6, 6); }
    s.fillStyle = '#fff'; s.beginPath(); s.moveTo(128, 78); s.lineTo(124, 88); s.lineTo(132, 88); s.fill();
    s.fillStyle = '#8ae9ff'; s.font = '700 16px Rajdhani'; s.fillText(`SCAN ${rr}M`, 8, 18); s.fillText(scanCD > 0 ? `CHG ${scanCD.toFixed(1)}` : 'READY', 180, 18);
    s.fillStyle = '#ffb54a'; s.fillText(`O2 ${Math.ceil(P.o2)}s`, 8, 152);
    VM.sScreenTex.needsUpdate = true;
  }
}

// ================================================================ HUD
let hudT = 0;
const projV = new THREE.Vector3();
const spaced = n => String(Math.max(0, Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
function updateHUD(dt) {
  const onS = loc === 'surface';
  hud.classList.toggle('inship', !onS);
  let mi = 0;
  if (onS && mode === 'play') {
    const vis = W.deposits.filter(d => d.alive && d.revealed > 0 && (d.revealDelay || 0) <= 0).map(d => ({ d, dist: Math.hypot(d.x - P.pos.x, d.z - P.pos.z) })).sort((a, b) => a.dist - b.dist);
    for (const { d, dist } of vis) {
      if (mi >= markerEls.length) break;
      projV.set(d.x, d.y + d.size * 0.9 + 0.6, d.z).project(camera);
      if (projV.z > 1 || Math.abs(projV.x) > 1.05 || Math.abs(projV.y) > 1.05) continue;
      const e = markerEls[mi++], R = RES[d.type];
      e.style.display = ''; e.style.left = ((projV.x + 1) / 2 * innerWidth) + 'px'; e.style.top = ((1 - projV.y) / 2 * innerHeight) + 'px'; e.style.color = R.hex;
      e.style.opacity = Math.min(1, d.revealed / 3) * (dist < 6 ? 0.3 : 1);
      e.children[1].textContent = dist < 60 ? R.name : ''; e.children[3].textContent = Math.round(dist) + 'm';
    }
    // lander marker (clamped to the screen edge when off-screen)
    const le = $('#lander'); projV.set(W.shipPos.x, W.shipPos.y + 9, W.shipPos.z).project(camera);
    let lx = projV.x, ly = projV.y; if (projV.z > 1) { lx = -lx; ly = -1; }
    lx = clamp(lx, -0.92, 0.92); ly = clamp(ly, -0.75, 0.85);
    le.style.left = ((lx + 1) / 2 * innerWidth) + 'px'; le.style.top = ((1 - ly) / 2 * innerHeight) + 'px';
    le.children[1].textContent = `Lander · ${Math.round(Math.hypot(P.pos.x - W.shipPos.x, P.pos.z - W.shipPos.z))} m`;
  }
  if (onS && mode === 'play') {
    const extra = [...live.beacons.map(b => ({ p: b.g.position, y: 2.6, col: '#79f2a6', name: `Beacon ${b.n}` })), ...live.finds.filter(f => !f.got && (f.revealed > 0 || f.m.visible)).map(f => ({ p: f.p, y: 1, col: '#ffd27a', name: '★ Relic' }))];
    for (const o of extra) {
      if (mi >= markerEls.length) break; projV.set(o.p.x, Math.max(o.p.y, getH(o.p.x, o.p.z)) + o.y, o.p.z).project(camera);
      if (projV.z > 1 || Math.abs(projV.x) > 1.05 || Math.abs(projV.y) > 1.05) continue;
      const e = markerEls[mi++]; e.style.display = ''; e.style.opacity = 1; e.style.left = ((projV.x + 1) / 2 * innerWidth) + 'px'; e.style.top = ((1 - projV.y) / 2 * innerHeight) + 'px'; e.style.color = o.col;
      e.children[1].textContent = o.name; e.children[3].textContent = Math.round(Math.hypot(o.p.x - P.pos.x, o.p.z - P.pos.z)) + 'm';
    }
    for (const f of live.finds) if (f.revealed > 0) f.revealed -= dt;
  }
  for (let i = mi; i < markerEls.length; i++) markerEls[i].style.display = 'none';
  const tg = $('#target'), cr = $('#cross');
  cr.classList.toggle('fire', onS && firing);
  if (onS && currentTarget && mode === 'play') {
    const d = currentTarget.dep, R = RES[d.type], T = curTool(), rangeOk = currentTarget.dist <= T.reach;
    tg.classList.add('on'); cr.classList.toggle('weak', W2.weak && rangeOk);
    tg.innerHTML = `<div class="tn" style="color:${R.hex}">${R.name}</div><div class="bar"><i style="width:${Math.max(0, d.hp / d.maxHp) * 100}%;background:${R.hex}"></i></div><div class="ts">Hardness ${R.brk} · Ore left ${d.yield - d.released} · ₵${R.value} each</div>${d.wp && d.wp.visible ? `<div class="ts" style="color:#ffc860">◆ Golden weak spot = damage ×2.5</div>` : ''}${T.brk < R.brk ? `<div class="tw">Needs a tool for hardness ${R.brk} or more. Only 15% damage now</div>` : ''}${!rangeOk ? `<div class="tw" style="color:#ffb54a">Out of range (${T.reach} m)</div>` : ''}`;
  } else { tg.classList.remove('on'); cr.classList.remove('weak'); }
  let prm = '';
  if (mode === 'play' && !uiOpen) {
    if (onS && nearShip()) prm = '<b>E</b>Board the lander · End shift';
    if (loc === 'ship') { const st = nearStation(); if (st) prm = `<b>E</b>${st.name}`; }
  }
  $('#prompt').innerHTML = prm;
  if (warnT > 0) { warnT -= dt; if (warnT <= 0) $('#warn').classList.remove('on'); }
  hudT -= dt; if (hudT > 0) return; hudT = 0.1;
  const dl = Math.max(0, 91 - S.day);
  $('#volNum').textContent = spaced(GOAL - S.removed);
  $('#volSub').innerHTML = `DAY ${S.day} · Days to impact: <b style="color:${dl <= 10 ? '#ff5b4d' : '#ffb54a'}">${dl}</b>`;
  $('#volShift').textContent = onS ? `−${spaced(shiftVol)} m³ this shift` : `${(100 - clamp(S.removed / GOAL, 0, 1) * 100).toFixed(2)}% of Nemesis left`;
  const mx = U('oxygen'), p = clamp(P.o2 / mx, 0, 1), sec = Math.max(0, Math.ceil(P.o2));
  $('#airTime').textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; $('#airTime').style.color = p < 0.2 ? 'var(--r)' : '';
  $('#airBar').style.width = p * 100 + '%'; $('#airBar').style.background = p < 0.2 ? '#ff5b4d' : p < 0.4 ? '#ffb54a' : '#8ae9ff';
  $('#fuelBar').style.width = (S.upg.mobility ? P.fuel * 100 : 0) + '%'; $('#jetLbl').textContent = S.upg.mobility ? `Jetpack ${JETS(S.upg.mobility).toFixed(0)} sec` : 'Jetpack: not owned';
  const cm = massOf(S.cargo), cap = U('cargo');
  $('#cargoKg').textContent = cm.toFixed(0); $('#cargoCap').textContent = cap; $('#cargoBar').style.width = Math.min(100, cm / cap * 100) + '%';
  $('#cargoList').innerHTML = RK.filter(k => S.cargo[k]).map(k => `<span><i style="background:${RES[k].hex}"></i>${S.cargo[k]}</span>`).join('') || '<span class="sm" style="font-weight:500">Empty</span>';
  $('#cred').textContent = `₵ ${fmt(S.credits)}`;
  $('#gunTxt').textContent = S.guns.length ? S.guns.map(id => GUNS.find(g => g.id === id).name).join(' · ') : 'None. Buy in Engineering';
  const T = curTool(), st = toolStats(T);
  $('#toolName').textContent = T.name;
  $('#toolStats').textContent = `Damage\u00a0${st.dmg.toFixed(2)} · Radius\u00a0${st.r.toFixed(1)}m · ${st.rate.toFixed(1)}\u00a0hits/s · Range\u00a0${T.reach}m · Hardness\u00a0${T.brk}`;
  $('#toolKeys').innerHTML = S.tools.map((id, i) => `<b style="${id === S.tool ? 'background:#8ae9ff;color:#061018' : ''}">${i + 1}</b>`).join('') + ' Tools' + (S.upg.scanner ? ' <b>Right-click</b>Scan' : '');
  const cs = CHARGES.find(c => c.id === S.chargeSel) || CHARGES[0], it = [];
  if (CHARGES.some(c => S.charges[c.id] > 0)) it.push(`<b>G</b><span style="color:${cs.col}">${cs.name} ${S.charges[cs.id] || 0}</span> <b>V</b>`);
  if (S.gear.rig) it.push(`<b>N</b>Rig ${S.gear.rig - live.rigs.length}/${S.gear.rig}`);
  if (S.gear.beacon) it.push(`<b>B</b>Beacon ${live.beacons.length}/${S.gear.beacon}`);
  if (S.upg.boots >= 5) it.push(`<b>X</b>Anchor${anchor ? ' ●' : ''}`);
  if (S.upg.tether) it.push(`<b>T</b>Tether${tetherPull ? ' ●' : ''}`);
  if (S.upg.light) it.push(`<b>L</b>Light${lightOn ? ' ●' : ''}`);
  if (S.upg.hop) it.push(`<b>H</b>Hop${hopUsed ? ' (used)' : ''}`);
  if (live.drones.length) it.push(`Drones ${live.drones.map(d => `<span style="color:${d.D.col}">●</span>`).join('')}`);
  $('#itemRow').innerHTML = it.join(' &nbsp;') || '<span class="sm">Buy bombs, gear and drones in the Workshop</span>';
  $('#locInfo').textContent = loc === 'gunner' ? `KESTREL guns · 140 m above ${W.def.name}` : onS ? `Nemesis · ${W.def.name} · Gravity ${W.def.gravity}m/s²` : `On board KESTREL · Above ${W.def.name}`;
}

// ================================================================ MAIN UPDATE
const clock = new THREE.Clock();
let titleA = 0;
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05); time += dt;
  if (!W.def) { mdx = mdy = 0; return; }
  let hs = 0;
  if (mode === 'title') {
    titleA += dt * 0.05; const r = 26;
    camera.position.set(Math.sin(titleA) * r, W.padH + 6 + Math.sin(titleA * 0.7) * 1.5, Math.cos(titleA) * r + 2);
    camera.lookAt(0, W.padH + 4, 0); VM.root.visible = false;
  } else if (mode === 'play' || mode === 'blackout') {
    const active = locked && !uiOpen && mode === 'play';
    if (!active) { mdx = mdy = 0; }
    const savedKeys = active ? null : { ...keys };
    if (!active) for (const k in keys) keys[k] = false;
    if (loc === 'gunner') { if (savedKeys) Object.assign(keys, savedKeys); gunnerUpdate(dt); }
    else {
      hs = movePlayer(dt, loc === 'surface');
      if (savedKeys) Object.assign(keys, savedKeys);
      if (loc === 'surface') surfaceUpdate(dt, hs);
      else shipUpdate(dt);
    }
  }
  updateEffects(dt); updateBooms(dt); flushTerrain();
  // sky follow
  for (const sk of [surfSky, shipSky]) {
    sk.sky.position.copy(camera.position); sk.stars.position.copy(camera.position);
    const pd = sk.planet.userData.dir; if (pd) sk.planet.position.copy(camera.position).addScaledVector(pd, 4200);
    sk.planet.children[0].rotation.y += dt * 0.004;
  }
  if (W.root) W.root.children.forEach(o => { if (o.userData.distant) { o.rotation.y += o.userData.spin * dt; o.rotation.x += o.userData.spin * dt * 0.5; } });
  dustPts.material.uniforms.uCam.value.copy(camera.position); dustPts.material.uniforms.uTime.value = time;
  // ship lights blink
  shipNav.forEach((m, i) => { if (m.userData.beacon !== undefined) m.material.emissiveIntensity = 1 + 2.5 * Math.max(0, Math.sin(time * 3 - m.userData.beacon * 0.8)); else if (i === shipNav.length - 9) m.material.emissiveIntensity = (time % 1.6) < 0.08 ? 12 : 0; else m.material.emissiveIntensity = 2 + Math.sin(time * 2 + i) * 1.5; });
  oreMats.xeno.emissiveIntensity = 2.4 + Math.sin(time * 2.3) * 1.4; oreMats.crystal.emissiveIntensity = 2.2 + Math.sin(time * 1.3) * 0.5;
  // sun follow
  const fp = loc === 'gunner' ? (GS.aim || W.shipPos) : loc === 'surface' && mode !== 'title' ? P.pos : W.shipPos;
  sun.position.copy(fp).addScaledVector(W.sunDir, 200); sun.target.position.copy(fp);
  vmSun.position.copy(W.sunDir);
  // scan anim
  if (scan.active) { scan.r += dt * 70; TRI.uScanR.value = scan.r; if (scan.r > scan.max) { scan.s -= dt * 0.8; if (scan.s <= 0) { scan.active = false; scan.s = 0; } } TRI.uScanS.value = scan.s; }
  scanCD = Math.max(0, scanCD - dt);
  gradePass.uniforms.uTime.value = time; gradePass.uniforms.uFlash.value = Math.max(0, gradePass.uniforms.uFlash.value - dt * 0.3);
  gradePass.uniforms.uDanger.value = loc === 'surface' && mode === 'play' ? clamp(1 - (P.o2 / U('oxygen')) / 0.25, 0, 1) : 0;
  if (mode === 'play' || mode === 'blackout') { updateHUD(dt); if (loc === 'surface') { updateVM(dt, hs); drawScreens(dt); } }
  camera.getWorldDirection(tmp); AU.listener(camera.position, tmp);
  mdx = mdy = 0;
  composer.render(dt);
}
function surfaceUpdate(dt, hs) {
  // oxygen
  const sprint = false;
  P.o2 -= dt * W.def.o2 * (sprint ? 1.5 : 1) * (P.jetting ? 1.3 : 1);
  const p = P.o2 / U('oxygen');
  for (const [th, msg] of [[0.5, 'Oxygen at 50%. Keep your way back in mind.'], [0.25, 'Oxygen at 25%. You should go back now.'], [0.1, 'Oxygen at 10%! This is dangerous!']]) {
    if (p < th && P.warned > th) { radio(msg, 'Suit System'); AU.beep(th < 0.2 ? 1200 : 900); if (th <= 0.25) warn(th < 0.2 ? 'Oxygen danger' : 'Oxygen low'); }
  }
  P.warned = p;
  if (p < 0.25 && Math.floor(time * (p < 0.1 ? 2 : 1)) !== Math.floor((time - dt) * (p < 0.1 ? 2 : 1))) AU.beep(p < 0.1 ? 1400 : 1000);
  if (P.o2 <= 0 && mode === 'play') { blackout(); return; }
  if (mode !== 'play') return;
  // tool & mining
  fovZoom = damp(fovZoom, mouseR && !uiOpen ? 1 : 0, 10, dt);
  updateMining(dt);
  updateGuns(dt); updateProjs(dt); updateGadgets(dt);
  AU.set(AU.jetG, P.jetting ? 0.22 : 0, 0.05);
  // deposits shake / reveal
  for (const d of W.deposits) {
    if (!d.alive) continue;
    if (d.revealDelay > 0) d.revealDelay -= dt;
    if (d.revealed > 0 && !(d.revealDelay > 0)) d.revealed -= dt;
    if (d.shake > 0) { d.shake = Math.max(0, d.shake - dt * 4); d.group.position.set(d.x + (Math.random() - .5) * 0.04 * d.shake, d.y + (Math.random() - .5) * 0.03 * d.shake, d.z + (Math.random() - .5) * 0.04 * d.shake); }
  }
  wpRingMat.opacity = 0.55 + Math.sin(time * 5) * 0.35; wpCoreMat.emissiveIntensity = 3 + Math.sin(time * 5) * 1.5;
  for (const d of W.deposits) if (d.alive && d.wp && d.wp.visible) d.wp.children[1].rotation.z += dt * 1.5;
  // glow light pool
  glowT -= dt; if (glowT <= 0) {
    glowT = 0.5;
    const near = W.deposits.filter(d => d.alive && d.glow).map(d => ({ d, k: Math.hypot(d.x - P.pos.x, d.z - P.pos.z) })).filter(o => o.k < 50).sort((a, b) => a.k - b.k);
    glowLights.forEach((l, i) => { const o = near[i]; if (o) { l.position.set(o.d.x, o.d.y + o.d.size * 0.9, o.d.z); l.color.set(RES[o.d.type].hex); l.intensity = 7 * o.d.size; } else l.intensity = 0; });
  }
  // shadow check for viewmodel light
  let sh = 0; const ex = P.pos.x, ey = P.pos.y + 1.5, ez = P.pos.z;
  for (let t = 1; t < 70; t += 2) { if (getH(ex + W.sunDir.x * t, ez + W.sunDir.z * t) > ey + W.sunDir.y * t) { sh = 1; break; } }
  for (const cv of W.caves) if (Math.hypot(ex - cv.x, ez - cv.z) < cv.R * 0.85) sh = 1;
  P.inShadow = damp(P.inShadow, sh, 4, dt);
  vmSun.intensity = 3.6 * (1 - P.inShadow * 0.92);
  // ambient radio chatter
  chatterT -= dt; if (chatterT <= 0) { chatterT = 70 + Math.random() * 60; const lines = ['KESTREL, the orbital relay signal is good. Keep working.', 'Small meteor shower reported in a nearby sector. This area is safe.', 'Station price update: demand for crystals is going up.', 'Heart rate normal. Don’t forget to drink water.', 'Find rare ore veins with your scanner and you may get a bonus contract.']; radio(lines[Math.floor(Math.random() * lines.length)]); }
}
let musicT = 0, musicStep = 0;
function shipUpdate(dt) {
  SHIP.holos.forEach((h, i) => { h.rotation.y += dt * (0.5 + i * 0.1); h.rotation.x = Math.sin(time * 0.7 + i) * 0.3; h.position.y = 2.25 + Math.sin(time * 1.5 + i) * 0.04; });
  const H = SHIP.holo; if (H) { H.earth.rotation.y += dt * 0.15; H.nemesis.rotation.x += dt * 0.6; H.nemesis.rotation.y += dt * 0.4; H.imp.material.opacity = 0.5 + Math.sin(time * 6) * 0.5; holoEarthMat.uniforms.uT.value = time; H.H.position.y = 1.72 + Math.sin(time * 0.9) * 0.02; }
  shipScrT -= dt; if (shipScrT <= 0) { shipScrT = 0.2; updateShipScreens(false); }
  if (SHIP.reactor) { SHIP.reactor.core.material.emissiveIntensity = 3 + Math.sin(time * 4) * 0.8 + Math.sin(time * 13) * 0.3; SHIP.reactor.rings.forEach((r, i) => r.rotation.z += dt * (0.6 + i * 0.4) * (i % 2 ? 1 : -1)); }
  if (SHIP.vac) { const v = SHIP.vac, g = v.g; v.t -= dt; if (v.pet > 0) { v.pet -= dt; g.rotation.y += dt * 12; } else { const nx = g.position.x + Math.cos(v.dir) * dt * 0.5, nz = g.position.z + Math.sin(v.dir) * dt * 0.5; if (v.t <= 0 || !shipWalk(nx, nz) || Math.hypot(nx + 0.6, nz) < 1.6) { v.dir += 1.2 + Math.random() * 2.5; v.t = 2 + Math.random() * 4; } else { g.position.x = nx; g.position.z = nz; g.rotation.y = -v.dir; } } }
  SHIP.cases.forEach((m, i) => { m.visible = (S.found[m.userData.res] || 0) > 0; m.rotation.y += dt * 0.6; m.position.y = 1.2 + Math.sin(time * 1.3 + i) * 0.03; });
  SHIP.switches.forEach((w, i) => { if (i === 0) { w.rotation.x = S.gunsOn ? -0.5 : 0.5; w.material.emissive.set(S.gunsOn ? 0x79f2a6 : 0xff5a3a); } });
  if (S.music && AU.ok) { musicT -= dt; if (musicT <= 0) { musicT = 0.32; const sc = [0, 3, 5, 7, 10, 12, 15], step = musicStep++; const root = [55, 55, 65.4, 49][Math.floor(step / 16) % 4]; if (step % 4 === 0) AU.tone({ f: root, dur: 0.6, gain: 0.08, type: 'triangle', att: 0.02 }); if (Math.random() < 0.75) AU.tone({ f: root * 4 * Math.pow(2, sc[(step * 3 + (step >> 2)) % sc.length] / 12), dur: 0.28, gain: 0.03, type: 'square', att: 0.01 }); } }
  if (SHIP.motes) { SHIP.motes.rotation.y = Math.sin(time * 0.05) * 0.05; SHIP.motes.position.y = Math.sin(time * 0.2) * 0.05; }
  fovZoom = 0;
}

// ================================================================ BOOT
async function boot() {
  try { await Promise.race([document.fonts.ready, sleep(2500)]); } catch (e) { }
  TRI.uTex.value = makeRockTex(2024);
  buildShipInterior();
  applyCustom();
  buildAsteroid(curAst());
  updateCrates();
  if (!S.contracts.length) genContracts();
  P.o2 = U('oxygen');
  $('#loading').textContent = '';
  $('#btnNew').disabled = false;
  if (hasSave) { $('#btnCont').classList.remove('hidden'); $('#btnNew').textContent = 'New Expedition'; }
  fade(false, 1600);
}
async function start(fresh) {
  if (fresh) { S = defaultState(); genContracts(); save(); if (S.current !== W.def.id) buildAsteroid(curAst()); else buildAsteroid(curAst()); updateCrates(); applyCustom(); }
  AU.init(); if (AU.ok) { AU.ctx.resume(); AU.set(AU.amb, 0.5, 1); }
  lockPointer();
  await fade(true, 500);
  $('#title').classList.add('hidden'); hud.classList.add('on');
  mode = 'play'; loc = 'surface'; mainPass.scene = surf; VM.root.visible = true; updateLockHint();
  P.pos.set(0, getH(0, 11.8), 11.8); P.vel.set(0, 0, 0); P.yaw = Math.PI; P.pitch = -0.05; P.o2 = U('oxygen'); P.warned = 1;
  setupShiftGear(); vmState.lower = 1; vmState.want = vmState.cur = curTool().model; VM.laser.visible = vmState.cur === 'laser'; VM.drill.visible = vmState.cur === 'drill'; shiftVol = 0;
  await sleep(150); fade(false, 1200);
  const def = curAst();
  setTimeout(() => radio(`KESTREL, you have landed on Nemesis, ${def.name}. Oxygen: ${U('oxygen')} seconds. Right-click to send a scan pulse and find ore veins.`), 900);
  if (S.stats.trips === 0) { setTimeout(() => radio('Hold the left mouse button to dig the ground. The red circle shows how much you dig at once. The number at the top (m³) goes down as you dig.'), 8000); setTimeout(() => radio('Ore pops out as you dig. Dig deeper to find rare ore. Before your oxygen runs out, press E at the lander.'), 20000); setTimeout(() => radio('Sell ore, then buy tools in the Workshop and ship guns in Engineering. Ship guns fire at Nemesis by themselves while you dig.'), 33000); }
  else radio(`DAY ${S.day}. Days to impact: ${Math.max(0, 91 - S.day)}. Volume left: ${spaced(GOAL - S.removed)} m³.`, 'Earth Defense · EDC');
}
let introSkip = false, wsTab = 'tools', landCache = null;
function landingOpts() {
  if (landCache && landCache.day === S.day && landCache.ast === S.current) return landCache.opts;
  const r = () => Math.floor(Math.random() * 9000) + 1;
  const opts = [{ name: 'Last spot', desc: 'Where you dug yesterday. The holes you dug fill back in when you land again.', seed: S.site.seed, tag: S.site.tag }, { name: 'Rich ore field', desc: 'Twice as much rare ore, and lots of ore rocks.', seed: r(), tag: 'rich' }, { name: 'Cave area', desc: 'Lots of caves and hills. A good place to find hidden ore veins.', seed: r(), tag: 'caves' }, { name: 'Flat plain', desc: 'Flat with few rocks. Good for digging wide with hand tools.', seed: r(), tag: 'flat' }];
  landCache = { day: S.day, ast: S.current, opts }; return opts;
}
$('#intro').addEventListener('click', e => { if (e.target.id !== 'btnGo') introSkip = true; });
const INTRO = ['March 2191. Nemesis, an asteroid of 600,000 m³, is on a path to hit Earth.', 'A nuclear strike would only break it into thousands of pieces. People chose the one way left:', 'Dig Nemesis away, down to the last rock, before it hits.', 'You are the miner who works outside the mining ship KESTREL. One trip is one day.', 'Time left until impact: 90 days.'];
async function showIntro() {
  AU.init(); if (AU.ok) { AU.ctx.resume(); AU.set(AU.amb, 0.35, 1); }
  $('#title').classList.add('hidden'); $('#intro').classList.remove('hidden'); const box = $('#introText'); box.innerHTML = ''; $('#btnGo').classList.add('hidden');
  introSkip = false;
  for (const line of INTRO) { const p = document.createElement('p'); box.appendChild(p); for (let i = 1; i <= line.length; i++) { if (introSkip) { p.textContent = line; break; } p.textContent = line.slice(0, i); if (i % 3 === 0) AU.tone({ f: 1500 + Math.random() * 300, dur: 0.02, gain: 0.015, type: 'square' }); await sleep(32); } if (!introSkip) await sleep(500); }
  $('#btnGo').classList.remove('hidden');
}
$('#btnGo').addEventListener('click', () => { $('#intro').classList.add('hidden'); start(true); });
$('#btnRestart').addEventListener('click', () => location.reload());
$('#btnNew').addEventListener('click', () => showIntro());
$('#btnCont').addEventListener('click', () => start(false));
setTimeout(boot, 60);
frame();
