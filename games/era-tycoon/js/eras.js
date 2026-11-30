// ERA TYCOON — the fourteen eras. Each era is one factory floor of your tower, with its own machines,
// resources, sky, music style, building style and weapon rack.
import { THREE, TEX, mat, MT } from './gfx.js';

const NUM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV'];
const sky = (top, hor, fog, sun, sunI, hemiS, hemiG, hemi, den, exp, stars = 0, neb = 0, bloom = 0.22, env = 0.65) => ({ top, hor, fog, sun, sunI, hemiS, hemiG, hemi, den, exp, stars, neb, bloom, env });
const tex = (t, rep) => { const c = t.clone(); c.repeat.set(rep, rep); c.needsUpdate = true; return c; };
const neon = c => mat(c, { e: c, ei: 1.6, r: 0.3 });
// tower building styles
const glassG = mat(0xb8f0c8, { r: 0.1, t: true, op: 0.35 }), glassB = mat(0x9ad8ff, { r: 0.05, m: 0.3, t: true, op: 0.32 }), glassP = mat(0xd0a8ff, { r: 0.05, m: 0.3, t: true, op: 0.36, e: 0x6a3aff, ei: 0.25 }), glassPink = mat(0xff9ad8, { r: 0.05, m: 0.3, t: true, op: 0.34, e: 0xff2a9a, ei: 0.35 }), glassAmber = mat(0xffd890, { r: 0.1, t: true, op: 0.4 });
const sandstone = mat(0xe2c48a, { map: TEX.stone, r: 0.95 }), marble = mat(0xf2efe8, { map: TEX.concrete, r: 0.35 }), bronzeM = mat(0xb07a3a, { r: 0.35, m: 0.85 }), terracotta = mat(0xc4683a, { r: 0.85 }), teak = mat(0x8a5a32, { map: TEX.planks, r: 0.8 }), sailcloth = mat(0xf2ead6, { r: 1, ds: true });
const ceramic = mat(0xe8eef0, { r: 0.25, m: 0.1 }), mint = mat(0x8ad8c0, { r: 0.4 }), chromeRed = mat(0xd83a3a, { r: 0.25, m: 0.6 }), beige = mat(0xd8d0c0, { r: 0.6 }), screenBlue = neon(0x3a8aff), cyberPink = neon(0xff2a9a), cyberCyan = neon(0x2af0ff), asphalt = mat(0x202228, { r: 0.85 }), wetPanel = mat(0x1a1c26, { map: TEX.panel, r: 0.15, m: 0.6 }), solar = mat(0x1a2a5a, { map: TEX.panel, r: 0.2, m: 0.6 }), hull = mat(0xdadfe6, { map: TEX.plate, r: 0.35, m: 0.7 });
export const MAT2 = { sandstone, marble, bronzeM, terracotta, teak, sailcloth, ceramic, mint, chromeRed, beige, screenBlue, cyberPink, cyberCyan, asphalt, wetPanel, solar, hull, gold2: mat(0xe8b830, { r: 0.25, m: 1 }), lapis: mat(0x2a4ab8, { r: 0.3 }), papyrus: mat(0xe8d8a0, { r: 1, ds: true }), velvet: mat(0x7a1a3a, { r: 1 }), parchment: mat(0xf0e0b8, { r: 1 }), rust: mat(0x8a4a2a, { r: 0.9, m: 0.3 }), uranium: mat(0x6aff4a, { e: 0x3aff2a, ei: 1.8 }), atomicTeal: mat(0x3ab8a8, { r: 0.4, m: 0.3 }), crt: mat(0x1a2a2a, { e: 0x2a6a5a, ei: 0.6, r: 0.2 }), cyberYellow: neon(0xffe02a), plasmaG: neon(0x4affb0), moon: mat(0xb8b8b0, { map: TEX.stone, r: 1 }) };
const sty = (slab, under, wall, trim, frame, glass, stair, rug, lamp, furn, cloth, plant) => ({ slab, under, wall, trim, frame, glass, stair, rug, lamp, furn, cloth, plant });
const wp = (grip, wrap, head, edge, metal, glow, gem) => ({ grip, wrap, head, edge, metal, glow, gem });

export const ERAS = [
  { key: 'stone', name: 'Stone Age', accent: '#f0a54a', tag: 'Fire, flint and the first machines.', snd: 0,
    sky: sky(0x5aa8f8, 0xd6ecff, 0xcfe4f4, 0xfff1d8, 3.0, 0xcfe0f5, 0x6a5a3a, 1.0, 0.0042, 1.05),
    lanes: ['Pebble Chute', 'Log Tipper', 'Flint Hammer'], res: ['rock', 'log', 'flint'], conveyor: 'Log Roller Track', collector: 'Fire Pit', upgrader: 'Stone Grinder',
    plat: { top: mat(0x959db0, { r: 0.97 }), under: MT.stoneDark, edge: MT.stone }, kiosk: MT.stone, frame: MT.stone, perch: MT.stone,
    sty: sty(mat(0x9aa2b2, { r: 0.95 }), mat(0x8c92a0, { r: 0.95 }), mat(0xc9cfdb, { r: 0.95 }), mat(0x9aa0ac, { r: 0.9 }), mat(0xa8aebb, { r: 0.9 }), glassG, MT.stoneDark, mat(0xb88a5a, { r: 1 }), MT.fire, MT.wood, MT.hide, MT.leaf),
    weapons: ['Club', 'Flint Axe', 'Sling Stone', 'Flint Spear', 'Stone Hammer'], wpal: wp(MT.woodDark, MT.rope, MT.stoneDark, MT.stone, MT.bone, null, mat(0xd84a3a, { r: 0.3 })) },
  { key: 'bronze', name: 'Bronze Age', gname: 'Bronze', accent: '#d8963a', tag: 'Wood planks, timber and the first swords.', snd: 0,
    sky: sky(0x5a9ae0, 0xf0dcb8, 0xe0cfae, 0xffe8c0, 3.0, 0xe8dcc8, 0x6a5232, 1.0, 0.0045, 1.05),
    lanes: ['Clay Kiln', 'Crucible Pourer', 'Ox Mill'], res: ['copper', 'tin', 'bronze'], conveyor: 'Reed Mat Belt', collector: 'Clay Granary', upgrader: 'Anvil Stamper',
    plat: { top: mat(0xd2a66a, { map: tex(MT.wood.map, 10), r: 0.85 }), under: MT.woodDark, edge: MT.woodDark }, kiosk: MT.wood, frame: terracotta, perch: terracotta,
    sty: sty(terracotta, MT.stoneDark, mat(0xd8a878, { map: TEX.bricks, r: 0.9 }), bronzeM, bronzeM, glassAmber, terracotta, mat(0x9a4a2a, { r: 1 }), MT.fire, MT.woodDark, MT.leather, MT.leaf),
    weapons: ['Bronze Sword', 'Bronze Axe', 'Bronze Dagger', 'Bronze Spear', 'Bronze Hammer'], wpal: wp(MT.leather, bronzeM, bronzeM, mat(0xe0a060, { r: 0.25, m: 1 }), MT.copper, null, mat(0x2ab8a0, { r: 0.3 })) },
  { key: 'egypt', name: 'Age of Pharaohs', accent: '#f2c84a', tag: 'Pyramids, papyrus and gold.', snd: 1,
    sky: sky(0x3a8ae8, 0xf8e2b0, 0xf0dca8, 0xfff0c8, 3.3, 0xf2e2c0, 0x8a6a3a, 1.05, 0.004, 1.08),
    lanes: ['Shaduf Lever', 'Obelisk Chute', 'Sphinx Dispenser'], res: ['sandblock', 'scroll', 'scarab'], conveyor: 'Sand Sledge Track', collector: 'Pyramid Vault', upgrader: 'Eye of Ra',
    plat: { top: mat(0xe8cc90, { map: tex(TEX.dirt, 6), r: 1 }), under: sandstone, edge: MAT2.gold2 }, kiosk: sandstone, frame: sandstone, perch: sandstone,
    sty: sty(sandstone, sandstone, sandstone, MAT2.gold2, MAT2.lapis, glassAmber, sandstone, MAT2.lapis, MT.neonGold, MAT2.gold2, MAT2.papyrus, MT.leaf),
    weapons: ['Reed Staff', 'Khopesh Axe', 'Desert Sickle', 'Pharaoh Spear', 'Anubis Maul'], wpal: wp(MAT2.lapis, MAT2.gold2, MAT2.gold2, mat(0xf2d26a, { r: 0.2, m: 1 }), MAT2.gold2, null, MAT2.lapis) },
  { key: 'classical', name: 'Classical Age', accent: '#8ab8ff', tag: 'Marble temples and clever engines.', snd: 1,
    sky: sky(0x3a8ae8, 0xdcecf8, 0xd0e2ee, 0xfff4e0, 3.0, 0xe0ecf8, 0x6a6a5a, 1.0, 0.0038, 1.05),
    lanes: ['Aqueduct Spout', 'Olive Press', 'Catapult'], res: ['amphora', 'marble', 'laurel'], conveyor: 'Marble Slide', collector: 'Temple Treasury', upgrader: 'Archimedes Screw',
    plat: { top: mat(0xeae6dc, { map: tex(TEX.cobble, 9), r: 0.6 }), under: marble, edge: MT.gold }, kiosk: marble, frame: marble, perch: marble,
    sty: sty(marble, marble, marble, MT.gold, MT.bronze || bronzeM, glassB, marble, mat(0x2a5aa8, { r: 1 }), MT.fire, marble, mat(0xc83a3a, { r: 1 }), MT.leaf),
    weapons: ['Olive Club', 'Labrys Axe', 'Gladius', 'Hoplite Spear', 'Titan Hammer'], wpal: wp(MT.leather, MT.gold, bronzeM, MT.steel, MT.gold, null, mat(0xc83a3a, { r: 0.3 })) },
  { key: 'medieval', name: 'Castle Age', gname: 'Castle', accent: '#e6c25a', tag: 'Castles, water wheels and iron.', snd: 1,
    sky: sky(0x6a9ad8, 0xf3dfb8, 0xe6d8bc, 0xffe2b0, 2.8, 0xe0d8c8, 0x6a5838, 0.95, 0.0048, 1.05),
    lanes: ['Bellows Forge', 'Gold Panner Wheel', "Mason's Crane"], res: ['iron', 'gold', 'block'], conveyor: 'Waterwheel Belt', collector: 'Royal Vault', upgrader: 'Drop Hammer',
    plat: { top: mat(0xffffff, { map: tex(TEX.cobble, 14), r: 0.9 }), under: MT.stone, edge: MT.stone }, kiosk: MT.stone, frame: MT.stone, perch: MT.stone,
    sty: sty(MT.cobble, MT.stone, MT.plaster, MT.woodDark, MT.woodDark, glassG, MT.wood, mat(0x8a2a3a, { r: 1 }), MT.neonGold, MT.woodDark, MT.bannerBlue, MT.leaf),
    weapons: ['Rusty Mace', 'Woodcutter Axe', 'Iron Sword', 'Knight Pike', 'War Hammer'], wpal: wp(MT.leather, MT.woodDark, MT.iron, MT.steel, MT.brass, null, mat(0x3a62d8, { r: 0.2, m: 0.3 })) },
  { key: 'renaissance', name: 'Renaissance', accent: '#d07ad8', tag: 'Printing presses and flying machines.', snd: 1,
    sky: sky(0x5a8ad8, 0xf6e0c8, 0xe8d6c2, 0xffe6c0, 2.8, 0xeadcd0, 0x6a5040, 0.95, 0.0045, 1.04),
    lanes: ['Printing Press', 'Ornithopter', 'Clockwork Tower'], res: ['book', 'lens', 'spring'], conveyor: 'Gilded Roller Line', collector: 'Medici Bank', upgrader: 'Alchemist Still',
    plat: { top: mat(0xd8b898, { map: tex(TEX.cobble, 10), r: 0.7 }), under: terracotta, edge: MT.gold }, kiosk: teak, frame: marble, perch: terracotta,
    sty: sty(mat(0xc8a070, { map: TEX.planks, r: 0.7 }), terracotta, mat(0xf0d8b8, { r: 0.9 }), MT.gold, teak, glassAmber, teak, MAT2.velvet, MT.neonGold, teak, MAT2.velvet, MT.leaf),
    weapons: ['Fencing Cane', 'Halberd Axe', 'Rapier', 'Lance', 'Clockwork Hammer'], wpal: wp(MAT2.velvet, MT.gold, MT.gold, MT.chrome, MT.gold, null, mat(0x2ab86a, { r: 0.2 })) },
  { key: 'sail', name: 'Age of Sail', accent: '#3ab8d8', tag: 'Tall ships, cannons and treasure.', snd: 1,
    sky: sky(0x3a90e0, 0xd8eef8, 0xc8e2ee, 0xfff0d8, 3.0, 0xd8e8f8, 0x3a5a6a, 1.0, 0.0042, 1.05),
    lanes: ['Cargo Crane', 'Cannon Battery', 'Treasure Chest'], res: ['barrel', 'spice', 'pearl'], conveyor: 'Rope Pulley Deck', collector: 'Galleon Hold', upgrader: 'Ship Wheel Polisher',
    plat: { top: mat(0xc89a6a, { map: tex(TEX.planks, 10), r: 0.8 }), under: teak, edge: MT.rope }, kiosk: teak, frame: teak, perch: teak,
    sty: sty(teak, teak, mat(0xe8dcc0, { map: TEX.planks, r: 0.85 }), mat(0x2a3a5a, { r: 0.7 }), MT.brass, glassB, teak, mat(0x1a3a6a, { r: 1 }), MT.neonGold, teak, sailcloth, MT.leaf),
    weapons: ['Belaying Pin', 'Boarding Axe', 'Cutlass', 'Harpoon', 'Anchor Hammer'], wpal: wp(teak, MT.rope, MT.iron, MT.steel, MT.brass, null, mat(0xf0f0ff, { r: 0.1, m: 0.2 })) },
  { key: 'industrial', name: 'Factory Age', gname: 'Steam', accent: '#ff8a3a', tag: 'Steam, steel and smokestacks.', snd: 2,
    sky: sky(0x8a98a8, 0xe8c8a0, 0xc8b49c, 0xffd2a0, 2.4, 0xc8c0b8, 0x4a3c30, 0.9, 0.0065, 1.0, 0, 0, 0.28),
    lanes: ['Coal Hopper', 'Steam Press', 'Gear Foundry'], res: ['coal', 'steel', 'cog'], conveyor: 'Steam Belt', collector: 'Blast Furnace', upgrader: 'Hydraulic Press',
    plat: { top: MT.concrete, under: MT.concrete, edge: MT.hazard }, kiosk: MT.iron, frame: MT.iron, perch: MT.woodDark,
    sty: sty(MT.concrete, MT.concrete, MT.brick, MT.iron, MT.iron, glassB, MT.steel, mat(0x5a3a2a, { r: 1 }), MT.neonGold, MT.brass, MT.leather, MT.pine),
    weapons: ['Pipe Wrench', 'Steam Axe', 'Steel Sabre', 'Piston Lance', 'Steam Hammer'], wpal: wp(MT.iron, MT.leather, MT.brass, MT.steel, MT.copper, mat(0xffa040, { e: 0xff7a20, ei: 1.6 }), mat(0xffa040, { e: 0xff7a20, ei: 1.2 })) },
  { key: 'atomic', name: 'Atomic Age', accent: '#7aff6a', tag: 'Reactors, rockets and tail fins.', snd: 2,
    sky: sky(0x5aa8e8, 0xf0e8d0, 0xd8dcd0, 0xfff2d8, 2.8, 0xe0e8e8, 0x4a5a4a, 0.95, 0.0045, 1.03, 0, 0, 0.3),
    lanes: ['Cooling Tower', 'Rocket Gantry', 'Tube Radio Stack'], res: ['tube', 'rod', 'soda'], conveyor: 'Chrome Diner Belt', collector: 'Fallout Bunker', upgrader: 'Ray Gun Zapper',
    plat: { top: mat(0xe8e0d0, { map: tex(TEX.plate, 12), r: 0.5 }), under: MT.concrete, edge: MAT2.atomicTeal }, kiosk: chromeRed, frame: MAT2.atomicTeal, perch: MAT2.atomicTeal,
    sty: sty(mat(0xe8e0d0, { map: TEX.plate, r: 0.5 }), MT.concrete, mint, MT.chrome, MT.chrome, glassB, MAT2.atomicTeal, chromeRed, MAT2.uranium, chromeRed, MAT2.atomicTeal, MT.pine),
    weapons: ['Pipe Club', 'Fire Axe', 'Atomic Blade', 'Rocket Lance', 'Reactor Hammer'], wpal: wp(chromeRed, MT.chrome, MT.chrome, MAT2.uranium, MT.chrome, MAT2.uranium, MAT2.uranium) },
  { key: 'digital', name: 'Digital Age', accent: '#4a8aff', tag: 'Servers, satellites and the internet.', snd: 3,
    sky: sky(0x4a8ae0, 0xdce8f8, 0xc8d8ec, 0xf0f4ff, 2.7, 0xd8e4f8, 0x3a4a5a, 0.95, 0.0042, 1.0, 0, 0, 0.28),
    lanes: ['Server Rack', 'Satellite Dish', '3D Printer'], res: ['floppy', 'disc', 'phone'], conveyor: 'Fiber Optic Line', collector: 'Data Center', upgrader: 'Firewall Scanner',
    plat: { top: mat(0xd8dce4, { map: tex(TEX.panel, 10), r: 0.4 }), under: beige, edge: screenBlue }, kiosk: beige, frame: beige, perch: beige,
    sty: sty(mat(0x8a90a0, { map: TEX.panel, r: 0.5 }), beige, beige, MT.graphite, MT.graphite, glassB, MT.graphite, mat(0x3a4a8a, { r: 0.8 }), screenBlue, beige, mat(0x3a62a8, { r: 0.6 }), MT.pine),
    weapons: ['Keyboard Club', 'Circuit Axe', 'Fiber Blade', 'Antenna Spear', 'Server Hammer'], wpal: wp(MT.graphite, beige, beige, screenBlue, MT.chrome, screenBlue, mat(0x3aff8a, { e: 0x3aff8a, ei: 1.5 })) },
  { key: 'cyber', name: 'Neon Age', gname: 'Neon', accent: '#ff2a9a', tag: 'Neon rain, hackers and chrome.', snd: 4,
    sky: sky(0x0a0418, 0x5a1040, 0x2a0a2a, 0xff7ad8, 1.3, 0xb040c0, 0x10061a, 0.85, 0.0062, 1.0, 0.25, 0.35, 0.46, 0.4),
    lanes: ['Neon Vending Machine', 'Hacker Drone', 'Holo Billboard'], res: ['neonchip', 'shard', 'synth'], conveyor: 'Neon Rail', collector: 'Black Market ATM', upgrader: 'Netrunner Rig',
    plat: { top: wetPanel, under: asphalt, edge: cyberPink }, kiosk: asphalt, frame: asphalt, perch: asphalt,
    sty: sty(wetPanel, asphalt, mat(0x22222e, { map: TEX.bricks, r: 0.5, m: 0.3 }), cyberPink, cyberCyan, glassPink, asphalt, mat(0x3a0a3a, { r: 0.6 }), cyberCyan, asphalt, cyberPink, cyberCyan),
    weapons: ['Neon Bat', 'Mono Axe', 'Katana.exe', 'Taser Lance', 'Chrome Crusher'], wpal: wp(asphalt, cyberPink, MT.chrome, cyberPink, MT.graphite, cyberCyan, cyberCyan) },
  { key: 'future', name: 'Future Age', gname: 'Fusion', accent: '#40e0ff', tag: 'Neon towers and thinking machines.', snd: 3,
    sky: sky(0x0d1238, 0x5a3a8a, 0x2a1f4a, 0xc8b0ff, 1.6, 0x6a70c0, 0x1a1430, 0.8, 0.005, 0.95, 0.7, 0.15, 0.42, 0.4),
    lanes: ['Plasma Emitter', 'Crystal Synthesizer', 'Robo Fabricator'], res: ['crystal', 'plasma', 'chip'], conveyor: 'Mag-Lev Track', collector: 'Quantum Receiver', upgrader: 'Laser Scanner',
    plat: { top: mat(0x2a3040, { map: tex(TEX.panel, 9), r: 0.25, m: 0.4 }), under: MT.graphite, edge: mat(0x2a6a8a, { e: 0x30c8ff, ei: 0.7, r: 0.3 }) }, kiosk: MT.glossWhite, frame: MT.glossWhite, perch: MT.glossWhite,
    sty: sty(MT.glossWhite, MT.graphite, MT.graphite, MT.neonCyan, MT.chrome, glassB, MT.glossWhite, mat(0x2a3a5a, { r: 0.8 }), MT.neonPink, MT.glossWhite, mat(0x3a62a8, { r: 0.6 }), MT.neonGreen),
    weapons: ['Shock Baton', 'Laser Axe', 'Laser Blade', 'Plasma Lance', 'Gravity Hammer'], wpal: wp(MT.graphite, MT.chrome, MT.chrome, mat(0x40e0ff, { e: 0x40e0ff, ei: 2.4 }), MT.glossWhite, mat(0x40e0ff, { e: 0x40e0ff, ei: 2.2 }), mat(0xff4fd8, { e: 0xff4fd8, ei: 1.8 })) },
  { key: 'space', name: 'Space Age', gname: 'Rocket', accent: '#ffb84a', tag: 'Moon bases, rovers and rockets.', snd: 3,
    sky: sky(0x04060e, 0x1a2238, 0x0c1020, 0xfff0e0, 2.6, 0x8a90b0, 0x1a1a22, 0.8, 0.0022, 1.0, 1.0, 0.25, 0.36, 0.45),
    lanes: ['Mining Rover', 'Launch Pad', 'Orbital Elevator'], res: ['moonrock', 'fuel', 'sat'], conveyor: 'Lunar Tram', collector: 'Cargo Bay', upgrader: 'Solar Array',
    plat: { top: mat(0xa8a8a0, { map: tex(TEX.stone, 9), r: 1 }), under: hull, edge: MT.hazard }, kiosk: hull, frame: hull, perch: MAT2.moon,
    sty: sty(hull, hull, hull, MT.hazard, MT.chrome, glassB, hull, mat(0x3a4a5a, { r: 0.8 }), mat(0xfff0d0, { e: 0xffe8c0, ei: 1.6 }), hull, MT.paintRed, MT.leaf),
    weapons: ['Wrench of Mars', 'Ice Pick Axe', 'Ion Sword', 'Meteor Lance', 'Moon Hammer'], wpal: wp(hull, MT.hazard, hull, mat(0xffb84a, { e: 0xff9a2a, ei: 2.2 }), MT.chrome, mat(0xffb84a, { e: 0xff9a2a, ei: 2 }), mat(0x4aa8ff, { e: 0x4aa8ff, ei: 1.8 })) },
  { key: 'cosmic', name: 'Cosmic Age', accent: '#c48aff', tag: 'Stars, singularities and beyond.', snd: 4,
    sky: sky(0x020210, 0x1a0a3a, 0x0a0620, 0xd8c8ff, 2.0, 0x7a6ad8, 0x10081a, 0.75, 0.0016, 0.95, 1.0, 0.9, 0.48, 0.45),
    lanes: ['Star Forge', 'Singularity Tap', 'Dimensional Prism'], res: ['star', 'exotic', 'orb'], conveyor: 'Gravity Stream', collector: 'Event Horizon', upgrader: 'Nebula Ring',
    plat: { top: mat(0x2c2448, { map: tex(TEX.panel, 9), r: 0.2, m: 0.5 }), under: mat(0x1a1430, { r: 0.4, m: 0.5 }), edge: mat(0x6a3a8a, { e: 0xc060ff, ei: 0.7, r: 0.3 }) }, kiosk: MT.graphite, frame: MT.graphite, perch: MT.spaceRock,
    sty: sty(mat(0x2c2448, { r: 0.3, m: 0.5 }), mat(0x1a1430, { r: 0.4, m: 0.5 }), mat(0x3a2a6a, { r: 0.35, m: 0.4 }), MT.starGold, MT.chrome, glassP, MT.spaceRock, mat(0x4a1fb6, { r: 0.6 }), MT.crystal, MT.chrome, MT.cosmicPurple, MT.crystal),
    weapons: ['Meteor Mace', 'Nebula Axe', 'Star Saber', 'Comet Spear', 'Planet Smasher'], wpal: wp(MT.graphite, MT.gold, MT.chrome, mat(0xc48aff, { e: 0xa060ff, ei: 2.4 }), MT.gold, mat(0xc48aff, { e: 0xa060ff, ei: 2.2 }), mat(0xffd34a, { e: 0xffb020, ei: 2 })) },
];
// the 7 floors first (Stone → Ancient → Iron → Modern → Star → Cyberpunk → Future), then 7 bonus ages
const ORDER = ['stone', 'bronze', 'medieval', 'industrial', 'space', 'cyber', 'future', 'egypt', 'classical', 'renaissance', 'sail', 'atomic', 'digital', 'cosmic'];
ERAS.sort((a, b) => ORDER.indexOf(a.key) - ORDER.indexOf(b.key));
ERAS.splice(7); // tycoon has exactly 7 floors
// classic look: plain, smooth floors (no big cobblestone blotches) except the wooden Ancient floor
for (const e of ERAS) if (e.key !== 'bronze' && e.plat.top.map) { const c = e.plat.top.color.clone().multiplyScalar(0.68).getHex(); e.plat.top = mat(c, { r: 0.9, m: e.plat.top.metalness || 0 }); }
for (const e of ERAS) { const c = e.plat.top.color, L = c.r * 0.3 + c.g * 0.59 + c.b * 0.11; if (L > 0.42) c.multiplyScalar(0.42 / L); } // keep floors from glaring white
ERAS.forEach((e, i) => { e.num = NUM[i]; e.base = Math.pow(6, i); if (i === 0) e.gname = 'Stone'; }); // tycoon-like gentle price curve between ages
export const NE = ERAS.length;
