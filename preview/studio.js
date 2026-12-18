// Zany Studio: make many 3D games (projects), each from a game type's template; build with blocks and things,
// tune weapons and balance, test as your avatar, play together with friends, send a game in for review.
// Loaded by app.js when #/studio opens. Needs avatar.js and studio-play.js.
window.ZanyStudio = (function () {
  const LKEY = 'zany.studio', SLUG = 'zany-studio', MAXW = 24;
  const P = () => window.ZanyPlay, $ = s => document.querySelector(s);
  let TRD = null, trMesh = null, pickPlane = null, brushing = null;
  let THREE, ren, scene, cam, raf = 0, ghost, ghostM = null, ghostKey = '', ground, grid, gscene, gizmo, gz, selBox, preview = null, pick = null;
  let meshes = new Map(), cache = {}, gcache = {}, geo = {}, thumbs = new Map(), dragType = null, sel = null, multi = new Set(), clip = null, boxSel = null, clickShift = false;
  let st = { tool: 'build', gizmo: 'move', type: 'block', kid: 0, color: 3, rot: 0, size: [1, 1, 1], cat: 'all', q: '', grid: true }, world = null, worlds = [], undo = [], redo = [], view = { yaw: 0.8, pitch: 0.75, dist: 22, tx: 0, ty: 0, tz: 0 };
  let player = null, ctx = null, dirty = false, net = null, lastDesc = '', roll = 0;
  const key = (x, y, z) => x + ',' + y + ',' + z;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  // ---------- templates: every game type starts with a small world to change ----------
  const F = (x, z, w, d, c, y = 0) => [x, y, z, 'block', c, 0, null, [w, 1, d]];
  function floor(b, x0, z0, w, d, c) { for (let x = 0; x < w; x += 8) for (let z = 0; z < d; z += 8) b.push(F(x0 + x, z0 + z, Math.min(8, w - x), Math.min(8, d - z), c)); }
  function house(b, x0, z0, wall, roof) { // 6 wide, 5 deep, 3 tall, door in front (+z), roof on top
    for (let y = 1; y <= 3; y++) for (let x = 0; x < 6; x++) for (let z = 0; z < 5; z++) {
      if (x > 0 && x < 5 && z > 0 && z < 4) continue;
      if (z === 4 && (x === 2 || x === 3) && y < 3) { if (y === 1) b.push([x0 + x, 1, z0 + z, 'door', 12, 2, null, [1, 2, 1]]); continue; }
      b.push([x0 + x, y, z0 + z, y === 2 && (x === 0 || x === 5) && z === 2 ? 'window' : 'wall', wall, (x === 0 || x === 5) ? 1 : 0]);
    }
    b.push([x0, 4, z0, 'wedge', roof, 1, null, [5, 2, 3]], [x0 + 3, 4, z0, 'wedge', roof, 3, null, [5, 2, 3]]);
  }
  const TEMPLATES = {
    obby: () => {
      const b = [];
      floor(b, -2, -2, 5, 5, 0); b.push([0, 1, 0, 'spawn', 0]);
      b.push([-2, 1, -2, 'bot', 5, 1, 'Hi! Jump up the steps to the flag!'], [2, 1, -2, 'tree', 1, 0], [1, 1, -2, 'flower', 6, 0], [-2, 1, 2, 'bush', 1, 0]);
      for (let i = 0; i < 4; i++) b.push([-1, 1 + i, 3 + i * 3, 'block', 3 + i, 0, null, [3, 1, 2]]);
      b.push([0, 5, 13, 'coin', 0], [-1, 5, 15, 'block', 10, 0, null, [3, 1, 3]], [0, 6, 17, 'goal', 0]);
      return { sky: 'day', game: { type: 'obby' }, blocks: b };
    },
    adventure: () => {
      const b = []; floor(b, -12, -12, 24, 24, 0); b.push([0, 1, -9, 'spawn', 0]);
      house(b, -10, -6, 11, 7);
      b.push([-1, 1, -7, 'bot', 9, 0, 'Zombies took the treasure! Beat them and find the chest.'], [3, 1, -9, 'heart', 0]);
      for (const [x, z, t] of [[6, -8, 'tree'], [9, -2, 'pine'], [-11, 6, 'pine'], [8, 8, 'tree'], [-4, 9, 'tree'], [10, 4, 'pine']]) b.push([x, 1, z, t, 1, 0]);
      for (const [x, z] of [[4, -5], [-6, 4], [2, 6], [7, 0]]) b.push([x, 1, z, 'flower', 6 + (x & 1), 0]);
      for (const [x, z] of [[5, 3], [-3, 4], [0, 8]]) b.push([x, 1, z, 'zombie', 0, 2]);
      for (const [x, z] of [[-8, 2], [-7, 2], [6, 6], [2, -2]]) b.push([x, 1, z, 'coin', 0]);
      b.push([6, 1, 9, 'chest', 10, 2]);
      b.push([-11, 1, 9, 'stairs', 14, 1, null, [2, 2, 3]], [-8, 1, 8, 'block', 14, 0, null, [4, 2, 4]], [-7, 3, 10, 'goal', 0]);
      b.push([-2, 1, 1, 'water', 2, 0, null, [3, 1, 3]], [4, 1, -1, 'rock', 0, 0]);
      return { sky: 'day', game: { type: 'adventure', weapon: 'sword', wcolor: 7 }, blocks: b };
    },
    action: () => {
      const b = []; floor(b, -10, -10, 20, 20, 14); b.push([0, 1, 0, 'spawn', 0]);
      for (let i = -10; i < 10; i++) b.push([i, 1, -10, 'fence', 12, 0], [i, 1, 9, 'fence', 12, 0]);
      for (let i = -9; i < 9; i++) b.push([-10, 1, i, 'fence', 12, 1], [9, 1, i, 'fence', 12, 1]);
      b.push([-7, 1, 6, 'spawner', 0], [7, 1, 6, 'spawner', 0], [0, 1, 8, 'spawner', 0]);
      for (const [x, z] of [[-4, -4], [4, -4]]) b.push([x, 1, z, 'heart', 0]);
      for (const [x, z, t] of [[-3, 2, 'crate'], [3, 2, 'crate'], [-6, -2, 'barrel'], [6, -2, 'barrel'], [0, 4, 'crate']]) b.push([x, 1, z, t, 12, 0]);
      for (const [x, z] of [[-8, -8], [8, -8], [-8, 7], [8, 7]]) b.push([x, 1, z, 'torch', 0]);
      b.push([0, 1, -3, 'bot', 7, 0, 'Enemies come from the portals. Survive every wave!']);
      return { sky: 'sunset', game: { type: 'action', weapon: 'blaster', wcolor: 3, waves: 3 }, blocks: b };
    },
    fight: () => {
      const b = []; floor(b, -7, -7, 14, 14, 15); b.push([0, 1, -5, 'spawn', 0]);
      for (const [x, z] of [[-7, -7], [6, -7], [-7, 6], [6, 6]]) b.push([x, 1, z, 'pillar', 11, 0, null, [1, 3, 1]], [x, 4, z, 'torch', 0]);
      b.push([-3, 1, 2, 'fighter', 7, 2], [3, 1, 2, 'fighter', 3, 2], [0, 1, 5, 'fighter', 4, 2, null, [1, 2, 1]]);
      b.push([-5, 1, -5, 'heart', 0], [5, 1, -5, 'heart', 0]);
      return { sky: 'night', game: { type: 'fight', weapon: 'sword', wcolor: 10, hp: 6 }, blocks: b };
    },
    race: () => {
      const b = [];
      b.push(F(0, 0, 4, 2, 15)); for (const x of [4, 12, 20]) b.push(F(x, 0, 8, 4, 15), F(x, 28, 8, 4, 15)); for (const z of [4, 12, 20]) b.push(F(0, z, 4, 8, 15), F(28, z, 4, 8, 15));
      b.push([0, 0, 28, 'check', 0, 0, null, [4, 1, 4]], [28, 0, 28, 'check', 0, 0, null, [4, 1, 4]], [28, 0, 0, 'check', 0, 0, null, [4, 1, 4]]);
      b.push([0, 0, 2, 'goal', 0, 0, null, [4, 1, 2]], [1, 1, 8, 'spawn', 0]);
      b.push([1, 0, 16, 'boost', 0, 0, null, [2, 1, 2]], [14, 0, 29, 'boost', 0, 1, null, [2, 1, 2]], [29, 0, 14, 'boost', 0, 2, null, [2, 1, 2]], [14, 0, 1, 'boost', 0, 3, null, [2, 1, 2]]);
      floor(b, 4, 4, 24, 24, 1);
      for (const [x, z] of [[10, 10], [20, 12], [14, 20], [8, 22], [22, 22]]) b.push([x, 1, z, 'tree', 1, 0, null, [2, 2, 2]]);
      return { sky: 'day', game: { type: 'race', speed: 8 }, blocks: b };
    },
    hangout: () => {
      const b = []; floor(b, -12, -12, 24, 24, 0); b.push([0, 1, 0, 'spawn', 0]);
      house(b, -10, -10, 13, 7); house(b, 3, -10, 11, 3);
      b.push([-2, 1, 4, 'table', 12, 0], [-3, 1, 4, 'chair', 7, 1], [-1, 1, 4, 'chair', 7, 3]);
      b.push([4, 1, 3, 'water', 2, 0, null, [4, 1, 4]], [9, 1, 9, 'mushroom', 7, 0, null, [2, 2, 2]], [6, 5, 8, 'cloud', 13, 0, null, [3, 1, 3]], [2, 8, 9, 'cloud', 13, 0, null, [3, 1, 3]]);
      for (const [x, z] of [[-6, 6], [-10, 10], [10, -2], [0, 10]]) b.push([x, 1, z, 'palm', 1, 0]);
      for (const [x, z] of [[-4, -2], [4, -2], [-4, 8], [8, 0]]) b.push([x, 1, z, 'lamp', 0, 0]);
      b.push([0, 1, -3, 'bot', 5, 0, 'Welcome! Bounce on the big mushroom to reach the clouds.'], [-8, 1, 3, 'crystal', 5, 0]);
      return { sky: 'sunset', game: { type: 'hangout' }, blocks: b };
    },
  };
  // ---------- ready-made games: bigger starter worlds that show off behaviors, rules and looks ----------
  // q(x, y, z, type, color, turn, size, props) – one thing; bh(...) – its behaviors
  const q = (x, y, z, t, c = 0, r = 0, sz = null, pr = null, say = null) => { const o = [x, y, z, t, c, r, say, sz]; if (pr) o.push(pr); return o; };
  const bh = (...list) => ({ bh: list });
  const pad = (b, x0, z0, w, d, c, y = 0, pr = null) => { for (let x = 0; x < w; x += 8) for (let z = 0; z < d; z += 8) b.push(q(x0 + x, y, z0 + z, 'block', c, 0, [Math.min(8, w - x), 1, Math.min(8, d - z)], pr)); };
  const ring = (b, x0, z0, w, d, y, t, c, pr) => { for (let x = x0; x < x0 + w; x++) { b.push(q(x, y, z0, t, c, 0, null, pr), q(x, y, z0 + d - 1, t, c, 0, null, pr)); } for (let z = z0 + 1; z < z0 + d - 1; z++) { b.push(q(x0, y, z, t, c, 1, null, pr), q(x0 + w - 1, y, z, t, c, 1, null, pr)); } };
  const STARTERS = {
    skyobby: { icon: '🌈', name: 'Rainbow Sky Obby', blurb: 'Moving and floating platforms, vanishing steps, lava, jump pads and checkpoints.', make: () => {
      const b = []; pad(b, -4, -4, 8, 8, 0); b.push(q(0, 1, -1, 'spawn'));
      b.push(q(-3, 1, -3, 'bot', 5, 1, null, null, 'Reach the golden flag! Red is lava. Green pads save your spot.'), q(3, 1, -3, 'tree', 1), q(-3, 1, 2, 'flower', 6), q(3, 1, 2, 'flower', 10));
      [[5, 1, 7], [9, 2, 3], [13, 3, 10]].forEach(([z, y, c]) => b.push(q(-1, y, z, 'block', c, 0, [3, 1, 3], { tex: 'tiles' }), q(0, y + 1, z + 1, 'coin')));
      b.push(q(-1, 3, 17, 'block', 10, 0, [3, 1, 3], { mat: 'shiny', ...bh({ k: 'slide', ax: 'x', d: 5, s: 3 }) }));
      b.push(q(-1, 3, 22, 'check', 0, 0, [3, 1, 3]));
      for (let i = 0; i < 3; i++) b.push(q(-1 + (i % 2) * 2, 3, 26 + i * 2, 'vanish', 5, 0, [2, 1, 2]));
      b.push(q(-5, 0, 32, 'lava', 0, 0, [8, 1, 8]), q(3, 0, 32, 'lava', 0, 0, [4, 1, 8]));
      b.push(q(-1, 3, 33, 'block', 2, 0, [2, 1, 2], bh({ k: 'float', h: 2, s: 3 })), q(2, 3, 36, 'block', 4, 0, [2, 1, 2], bh({ k: 'float', h: 3, s: 4 })), q(-1, 3, 39, 'block', 6, 0, [2, 1, 2], bh({ k: 'orbit', r: 2, s: 3 })));
      b.push(q(-2, 2, 42, 'block', 8, 0, [4, 1, 4], { tex: 'stripes' }), q(-1, 3, 43, 'jump'), q(0, 3, 44, 'coin'));
      b.push(q(-2, 6, 47, 'block', 10, 0, [4, 1, 4], { mat: 'shiny', tex: 'stars' }), q(0, 7, 49, 'goal'), q(-2, 7, 50, 'confetti', 10), q(1, 7, 50, 'sparkles', 10));
      for (const [x, y, z] of [[-9, 6, 8], [7, 8, 18], [-10, 9, 30], [8, 7, 40], [-7, 12, 46]]) b.push(q(x, y, z, 'cloud', 13, 0, [3, 1, 3]));
      return { sky: 'day', game: { type: 'obby', music: 'happy' }, blocks: b };
    } },
    arena: { icon: '🔫', name: 'Neon Blaster Arena', blurb: 'Survive 4 waves from the portals with a blaster. Neon lights, cover and jump pads.', make: () => {
      const b = [], floorPr = { tex: 'hex' };
      pad(b, -12, -12, 24, 24, 15, 0, floorPr); b.push(q(0, 1, -2, 'spawn'));
      // neon walls with a glass fence on top, so a jump can't take you out of the arena
      for (let i = -12; i < 12; i += 4) b.push(q(i, 1, -12, 'block', 4, 0, [4, 1, 1], { mat: 'neon' }), q(i, 1, 11, 'block', 6, 0, [4, 1, 1], { mat: 'neon' }), q(i, 2, -12, 'glass', 0, 0, [4, 3, 1]), q(i, 2, 11, 'glass', 0, 0, [4, 3, 1]));
      for (let i = -11; i < 11; i += 4) b.push(q(-12, 1, i, 'block', 2, 0, [1, 1, Math.min(4, 11 - i)], { mat: 'neon' }), q(11, 1, i, 'block', 2, 0, [1, 1, Math.min(4, 11 - i)], { mat: 'neon' }), q(-12, 2, i, 'glass', 0, 0, [1, 3, Math.min(4, 11 - i)]), q(11, 2, i, 'glass', 0, 0, [1, 3, Math.min(4, 11 - i)]));
      for (const [x, z] of [[-9, 8], [8, 8], [-9, -9], [8, -9]]) b.push(q(x, 1, z, 'spawner'));
      for (const [x, z] of [[-5, 4], [4, 4], [-5, -6], [4, -6]]) b.push(q(x, 1, z, 'crate', 12, 0, [2, 2, 1]));
      for (const [x, z] of [[-1, 6], [-8, -1], [7, -1]]) b.push(q(x, 1, z, 'barrel', 7));
      b.push(q(-2, 3, -2, 'block', 14, 0, [4, 1, 4], { mat: 'metal', tex: 'metal' }), q(-4, 1, 0, 'jump'), q(2, 1, 0, 'jump'));
      for (const [x, z] of [[-11, -11], [10, -11], [-11, 10], [10, 10]]) b.push(q(x, 1, z, 'pillar', 14, 0, [1, 3, 1], { mat: 'metal' }), q(x, 4, z, 'block', 6, 0, null, { mat: 'neon' }));
      b.push(q(-8, 1, 4, 'heart'), q(7, 1, 4, 'heart'), q(0, 4, -1, 'heart'));
      b.push(q(0, 1, -5, 'bot', 7, 0, null, null, 'Robots come out of the portals. Blast them all! Grab hearts to heal.'));
      for (const [x, z] of [[-6, 0], [6, 0]]) b.push(q(x, 1, z, 'sparkles', 2));
      return { sky: 'night', fog: 2, game: { type: 'action', weapon: 'blaster', wcolor: 4, wglow: true, waves: 4, music: 'battle' }, blocks: b };
    } },
    race: { icon: '🏁', name: 'Sunset Speedway', blurb: 'A big loop with speed pads, a ramp jump and 4 checkpoints. How fast can you go?', make: () => {
      const b = [], road = { tex: 'stripes' };
      for (const x of [-20, -12, -4, 4, 12]) b.push(q(x, 0, -20, 'block', 15, 0, [8, 1, 6], road), q(x, 0, 14, 'block', 15, 0, [8, 1, 6], road));
      for (const z of [-14, -6, 2, 10]) b.push(q(-20, 0, z, 'block', 15, 0, [6, 1, Math.min(8, 14 - z)], road), q(14, 0, z, 'block', 15, 0, [6, 1, Math.min(8, 14 - z)], road));
      pad(b, -14, -14, 28, 28, 1);
      b.push(q(-18, 1, -18, 'spawn'), q(-20, 0, -12, 'goal', 0, 0, [6, 1, 2]));
      b.push(q(-8, 0, -20, 'check', 0, 0, [2, 1, 6]), q(14, 0, -2, 'check', 0, 0, [6, 1, 2]), q(8, 0, 14, 'check', 0, 0, [2, 1, 6]), q(-20, 0, 4, 'check', 0, 0, [6, 1, 2]));
      b.push(q(-19, 0, -4, 'boost', 0, 0, [3, 1, 3]), q(-12, 0, 15, 'boost', 0, 1, [3, 1, 3]), q(15, 0, 4, 'boost', 0, 2, [3, 1, 3]), q(4, 0, -19, 'boost', 0, 3, [3, 1, 3]));
      b.push(q(-4, 1, 14, 'wedge', 8, 1, [6, 2, 3]), q(-1, 0, 14, 'water', 2, 0, [3, 1, 6]), q(2, 1, 14, 'wedge', 8, 3, [6, 2, 3]));
      for (let i = -20; i <= 18; i += 4) b.push(q(i, 1, -21, 'cone', 8), q(i, 1, 20, 'cone', 8));
      for (const [x, z] of [[-8, -8], [6, -6], [-6, 6], [7, 7], [0, 0]]) b.push(q(x, 1, z, 'tree', 1, 0, [2, 2, 2]));
      for (const [x, z] of [[-22, -15], [-22, 0], [21, -15], [21, 0], [-10, 21], [10, 21]]) b.push(q(x, 1, z, 'streetlight', 14));
      b.push(q(-10, 0, -25, 'stairs', 3, 2, [8, 3, 3]), q(-9, 3, -25, 'flag', 7), q(-4, 3, -25, 'flag', 10));
      return { sky: 'sunset', game: { type: 'race', speed: 8, music: 'race' }, blocks: b };
    } },
    quest: { icon: '🗝️', name: 'Key Quest', blurb: 'Find the red key on the sky island, open the vault and grab the treasure.', make: () => {
      const b = []; pad(b, -16, -16, 32, 32, 0); b.push(q(0, 1, -12, 'spawn'));
      house(b, -14, -13, 11, 7);
      b.push(q(-2, 1, -10, 'bot', 9, 0, null, null, 'Vault locked! The red key is on the sky island. Use the purple teleporter.'));
      // vault: walls with a red door in front
      for (let y = 1; y <= 3; y++) for (let x = 6; x < 14; x++) for (let z = 6; z < 14; z++) {
        if (x > 6 && x < 13 && z > 6 && z < 13) continue; if (z === 6 && (x === 9 || x === 10)) continue;
        b.push(q(x, y, z, 'block', 14, 0, null, { tex: 'stone' }));
      }
      b.push(q(9, 1, 6, 'block', 7, 0, [2, 3, 1], { mat: 'metal', ...bh({ k: 'door', ch: 1, how: 'slides up' }) }), q(6, 4, 6, 'block', 14, 0, [8, 1, 8], { tex: 'stone' }));
      b.push(q(9, 1, 10, 'chest', 10, 2), q(10, 1, 11, 'block', 10, 0, null, { mat: 'glow', ...bh({ k: 'win' }, { k: 'spin', s: 2, ax: 'y' }) }), q(8, 1, 11, 'sparkles', 10), q(11, 1, 8, 'torch'), q(7, 1, 8, 'torch'));
      // sky island
      b.push(q(-3, 1, -4, 'block', 4, 0, [2, 1, 2], { mat: 'glow', ...bh({ k: 'teleport', ch: 5 }, { k: 'say', text: 'Teleporter to the sky island' }) }));
      pad(b, -14, 2, 7, 7, 0, 10, { tex: 'checker' });
      b.push(q(-14, 9, 2, 'block', 12, 0, [7, 1, 7]), q(-12, 11, 4, 'block', 4, 0, [2, 1, 2], { mat: 'glow', ...bh({ k: 'teleport', ch: 5 }) }));
      b.push(q(-9, 11, 6, 'crystal', 7, 0, null, bh({ k: 'collect', pts: 10, ch: 1 }, { k: 'float', h: 1, s: 3 }, { k: 'spin', s: 3, ax: 'y' })), q(-13, 11, 7, 'tree', 1), q(-9, 11, 3, 'heart'), q(-11, 11, 8, 'magic', 7));
      for (const [x, z] of [[4, -6], [-6, 8], [2, 10]]) b.push(q(x, 1, z, 'zombie', 0, 2));
      for (const [x, z, t] of [[12, -12, 'tree'], [14, -4, 'pine'], [-15, 13, 'pine'], [3, 14, 'tree'], [-6, -2, 'pine'], [14, 14, 'tree']]) b.push(q(x, 1, z, t, 1));
      for (const [x, z] of [[2, -6], [-8, 12], [5, 3], [12, 2], [0, 4]]) b.push(q(x, 1, z, 'coin'));
      b.push(q(-1, 1, 0, 'water', 2, 0, [4, 1, 3]), q(3, 1, -2, 'rock'), q(-10, 1, -3, 'campfire'), q(-8, 1, -3, 'log', 12, 1));
      for (let i = 0; i < 6; i++) b.push(q(-5 + i * 3, 1, -15, 'fence', 12));
      return { sky: 'day', game: { type: 'adventure', weapon: 'sword', wcolor: 7, music: 'adventure' }, blocks: b };
    } },
    mine: { icon: '💎', name: 'Gem Mine Tycoon', blurb: 'Grab gems from the moving belts, step on upgrade pads to open new mines, reach 100 points.', make: () => {
      const b = []; pad(b, -12, -12, 24, 32, 12, 0, { tex: 'planks' }); b.push(q(0, 1, -10, 'spawn'));
      b.push(q(-3, 1, -9, 'bot', 10, 0, null, null, 'Grab gems for points! Upgrade pads open new mines. Reach 100 to win.'));
      const zone = (z0, c, ch, pts, open) => {
        for (let x = -12; x < 12; x++) if (x < -1 || x > 1) b.push(q(x, 1, z0, 'block', 14, 0, [1, 2, 1], { tex: 'stone' }));
        if (open) b.push(q(-1, 1, z0, 'block', c, 0, [3, 2, 1], { mat: 'metal', ...bh({ k: 'door', ch: open, how: 'slides up' }) }));
        b.push(q(-9, 1, z0 + 2, 'block', 15, 0, [8, 1, 1], { tex: 'stripes' }), q(4, 1, z0 + 2, 'block', 15, 0, [6, 1, 1], { tex: 'stripes' }));
        for (let i = 0; i < 4; i++) b.push(q(-9 + i * 2, 2, z0 + 2, 'crystal', c, 0, null, bh({ k: 'collect', pts, ch: 0 }, { k: 'slide', ax: 'x', d: 3, s: 2 })));
        for (let i = 0; i < 3; i++) b.push(q(4 + i * 2, 2, z0 + 2, 'crystal', c, 0, null, bh({ k: 'collect', pts, ch: 0 }, { k: 'spin', s: 3, ax: 'y' })));
        if (ch) b.push(q(8, 1, z0 + 5, 'block', 10, 0, [2, 1, 2], { mat: 'glow', ...bh({ k: 'button', ch }, { k: 'say', text: 'Upgrade pad: opens the next mine' }) }), q(9, 2, z0 + 6, 'sparkles', 10));
      };
      zone(-6, 2, 1, 2, 0); zone(2, 4, 2, 5, 1); zone(10, 7, 0, 10, 2);
      b.push(q(-11, 1, -11, 'lamp'), q(10, 1, -11, 'lamp'), q(-11, 1, 18, 'torch'), q(10, 1, 18, 'torch'), q(-6, 1, 16, 'crate', 12), q(5, 1, 16, 'barrel', 12), q(-10, 1, -2, 'campfire'));
      return { sky: 'cloudy', game: { type: 'hangout', sgoal: 100, music: 'chill' }, blocks: b };
    } },
    spooky: { icon: '🎃', name: 'Spooky Candy Hunt', blurb: 'A foggy night in a pumpkin patch. Find 8 candies while a friendly ghost follows you.', make: () => {
      const b = []; pad(b, -16, -16, 32, 32, 15, 0, { tex: 'dots' }); b.push(q(0, 1, -12, 'spawn'));
      b.push(q(2, 1, -11, 'cloud', 13, 0, null, { op: 70, ...bh({ k: 'follow', r: 30, s: 5 }, { k: 'float', h: 1, s: 4 }, { k: 'say', text: 'Boo! Just kidding. Find 8 candies!' }) }));
      // the old house
      for (let y = 1; y <= 4; y++) for (let x = -5; x <= 5; x++) for (let z = 4; z <= 11; z++) {
        if (x > -5 && x < 5 && z > 4 && z < 11) continue; if (z === 4 && x >= -1 && x <= 0 && y <= 2) continue;
        b.push(q(x, y, z, (y === 2 || y === 3) && (x === -3 || x === 3) && z === 4 ? 'window' : 'block', 4, 0, null, { tex: 'brick' }));
      }
      b.push(q(-5, 5, 4, 'wedge', 15, 1, [8, 2, 6]), q(1, 5, 4, 'wedge', 15, 3, [8, 2, 5]));
      b.push(q(-2, 1, 7, 'table', 12), q(2, 1, 9, 'bookshelf', 12, 2), q(-4, 1, 9, 'torch'), q(3, 1, 6, 'fireflies', 10));
      const candy = [[-1, 1, 8], [10, 1, -6], [-12, 1, -2], [12, 1, 12], [-10, 1, 13], [6, 1, 1], [-13, 1, -13], [14, 1, -14]];
      candy.forEach(([x, y, z], i) => b.push(q(x, y, z, 'crystal', [6, 8, 10, 2, 5][i % 5], 0, null, bh({ k: 'collect', pts: 1, ch: 0 }, { k: 'spin', s: 4, ax: 'y' }, { k: 'sound', snd: 'magic' }))));
      for (const [x, z] of [[-8, -8], [-6, -5], [7, -9], [9, -4], [-11, 6], [11, 7], [4, 14], [-4, 14]]) b.push(q(x, 1, z, 'pumpkin', 8));
      for (const [x, z] of [[-14, -6], [13, 0], [-13, 10], [14, 10], [0, 13]]) b.push(q(x, 1, z, 'autumn', 8, 0, [2, 2, 2]));
      for (let i = 0; i < 6; i++) b.push(q(-14 + i * 2, 1, -9, 'rock', 14, i % 4));
      b.push(q(8, 1, -12, 'campfire'), q(-8, 1, -12, 'fireflies', 10), q(10, 1, 9, 'fireflies', 10), q(-15, 1, -15, 'smoke'));
      for (let i = -16; i < 16; i += 2) b.push(q(i, 1, -16, 'fence', 12), q(i, 1, 15, 'fence', 12));
      return { sky: 'night', fog: 3, weather: 'leaves', game: { type: 'hangout', sgoal: 8, music: 'spooky' }, blocks: b };
    } },
    parkour: { icon: '🧗', name: 'Rooftop Parkour', blurb: 'Run across city roofs: a beam, a moving crane, bounce and speed pads. 3 minutes!', make: () => {
      const b = [], roof = (x, z, w, d, h, c, tex) => { b.push(q(x, 0, z, 'block', c, 0, [w, Math.min(8, h), d], { tex: tex || 'brick' })); if (h > 8) b.push(q(x, 8, z, 'block', c, 0, [w, h - 8, d], { tex: tex || 'brick' })); };
      roof(-3, -8, 6, 6, 6, 11); b.push(q(0, 6, -6, 'spawn'), q(-2, 6, -7, 'bot', 3, 0, null, null, 'Get to the gold roof in 3 minutes! Falling costs a life.'), q(2, 6, -8, 'barrel', 14));
      b.push(q(0, 5, -2, 'block', 15, 0, [1, 1, 5], { mat: 'metal' }));
      roof(-3, 3, 6, 5, 6, 8); b.push(q(-3, 6, 3, 'pillar', 14, 0, [1, 2, 1]));
      roof(-3, 10, 6, 6, 7, 3, 'tiles'); b.push(q(-1, 7, 11, 'check', 0, 0, [2, 1, 2]), q(0, 7, 14, 'block', 10, 0, [2, 1, 1], { mat: 'glow', ...bh({ k: 'bounce', p: 7 }) }));
      roof(-3, 18, 6, 6, 11, 4); b.push(q(-1, 11, 21, 'boost', 0, 0, [2, 1, 2]));
      b.push(q(-1, 10, 25, 'block', 10, 0, [3, 1, 3], { mat: 'shiny', ...bh({ k: 'slide', ax: 'z', d: 5, s: 3 }) }));
      roof(-3, 33, 6, 6, 11, 6); b.push(q(-1, 11, 34, 'check', 0, 0, [2, 1, 2]), q(1, 11, 36, 'ice', 0, 0, [2, 1, 2]));
      b.push(q(5, 10, 35, 'block', 2, 0, [2, 1, 2], bh({ k: 'orbit', r: 1, s: 2 })), q(9, 10, 35, 'block', 2, 0, [2, 1, 2], bh({ k: 'float', h: 3, s: 3 })));
      roof(12, 33, 6, 6, 12, 10, 'stars'); b.push(q(15, 12, 36, 'goal'), q(13, 12, 34, 'flag', 7), q(16, 12, 38, 'confetti', 10));
      for (const [x, z, h, c] of [[-14, -6, 10, 5], [-13, 9, 14, 13], [-15, 24, 9, 9], [9, 0, 12, 1], [10, 15, 16, 11], [-12, 38, 13, 7]]) roof(x, z, 5, 5, h, c);
      for (const [x, y, z] of [[-20, 3, 0], [16, 4, -6], [-22, 5, 30], [24, 6, 24]]) b.push(q(x, y, z, 'cloud', 13, 0, [4, 1, 3]));
      return { sky: 'sunset', game: { type: 'obby', lives: 5, tlimit: 180, music: 'race' }, blocks: b };
    } },
    seek: { icon: '🙈', name: 'Hide and Seek Park', blurb: 'Six pets are hiding around the park. Find them all before time runs out!', make: () => {
      const b = []; pad(b, -20, -20, 40, 40, 0); b.push(q(0, 1, 0, 'spawn'));
      b.push(q(-2, 1, 1, 'bot', 6, 0, null, null, 'Six pets are hiding! Look behind trees, in the maze and in the houses.'));
      house(b, -18, -18, 13, 7); house(b, 10, -18, 9, 3);
      for (const [x, z, w, d] of [[-16, 6, 1, 10], [-16, 6, 8, 1], [-12, 10, 1, 6], [-9, 6, 1, 6], [-16, 15, 9, 1], [-6, 9, 1, 7]]) for (let i = 0; i < Math.max(w, d); i++) b.push(q(x + (w > 1 ? i : 0), 1, z + (d > 1 ? i : 0), 'hedge', 1));
      b.push(q(6, 1, 6, 'fountain'), q(10, 1, 12, 'swings', 7), q(-4, 1, -6, 'picnic', 7), q(4, 1, -6, 'bench', 12), q(12, 1, 4, 'umbrella', 6), q(-2, 1, 14, 'water', 2, 0, [6, 1, 5]), q(0, 1, 13, 'lilypad', 1));
      for (const [x, z, t] of [[14, 14, 'tree'], [17, 8, 'pine'], [-18, -4, 'pine'], [3, 18, 'tree'], [-6, -14, 'tree'], [16, -6, 'birch'], [8, -12, 'birch'], [-10, 18, 'tree']]) b.push(q(x, 1, z, t, 1, 0, [2, 2, 2]));
      const pets = [['bunny', -14, 1, 13], ['cat', -15, 1, -15], ['dog', 12, 1, -15], ['duck', 1, 1, 15], ['chicken', 18, 1, 9], ['penguin', -7, 1, -16]];
      for (const [t, x, y, z] of pets) b.push(q(x, y, z, t, 0, 2, null, bh({ k: 'collect', pts: 1, ch: 0 }, { k: 'say', text: 'You found me!' }, { k: 'sound', snd: 'bell' })));
      for (const [x, z] of [[-10, -6], [12, 0], [-2, -12], [16, 16]]) b.push(q(x, 1, z, 'bush', 1));
      for (const [x, z] of [[-6, 2], [6, -2], [0, -16], [-16, 0]]) b.push(q(x, 1, z, 'streetlight', 14));
      return { sky: 'day', game: { type: 'hangout', sgoal: 6, tlimit: 180, music: 'happy' }, blocks: b };
    } },
    soccer: { icon: '⚽', name: 'Kick-off Park', blurb: 'Kick the ball into the goals to score 5. Two go-karts wait by the field and the coach asks you a question.', make: () => {
      const b = [];
      // grass all around, a striped field in the middle (all flat, so the ball rolls everywhere)
      for (let x = -24; x < 24; x += 8) for (let z = -24; z < 24; z += 8) if (!(x >= -8 && x < 8 && z >= -16 && z < 16)) b.push(q(x, 0, z, 'block', 1, 0, [8, 1, 8]));
      for (let i = 0; i < 8; i++) for (const x of [-8, 0]) b.push(q(x, 0, -16 + i * 4, 'block', i % 2 ? 1 : 0, 0, [8, 1, 4]));
      b.push(q(0, 1, -20, 'spawn'));
      b.push(q(-1, 1, 14, 'soccer', 13, 2, [3, 2, 1]), q(-1, 1, -16, 'soccer', 13, 0, [3, 2, 1]), q(0, 1, -1, 'ball', 13));
      for (const [x, z] of [[-9, -17], [8, -17], [-9, 16], [8, 16]]) b.push(q(x, 1, z, 'streetlight', 14));
      for (let z = -16; z < 16; z += 4) b.push(q(-10, 1, z, 'bench', 12, 1), q(9, 1, z + 2, 'bench', 12, 3));
      // the coach asks a question
      b.push(q(3, 1, -20, 'bot', 7, 0, null, { ...bh({ k: 'ask', text: 'Which part of your body kicks the ball?', a1: 'My foot!', r1: 'Yes! Now kick 5 goals!', d1: 'nothing', a2: 'My ear', r2: 'Hmm, try again!', d2: 'asks again', ch: 1 }) }));
      // go-karts you can drive (E), and a bus to drive around
      b.push(q(14, 1, -18, 'car', 4, 0, [2, 2, 4], bh({ k: 'drive', s: 7 })), q(17, 1, -18, 'car', 7, 0, [2, 2, 4], bh({ k: 'drive', s: 5 })), q(14, 1, -8, 'bus', 6, 1, [3, 3, 7]));
      for (const [x, z] of [[13, -2], [15, -2], [17, -2], [19, -2]]) b.push(q(x, 1, z, 'cone', 8));
      for (const [x, z, t] of [[-20, -20, 'tree'], [-18, 16, 'pine'], [20, 18, 'tree'], [-22, 4, 'pine'], [18, 8, 'birch'], [-16, -6, 'tree']]) b.push(q(x, 1, z, t, 1, 0, [2, 2, 2]));
      b.push(q(-20, 1, -10, 'fountain'));
      return { sky: 'day', game: { type: 'hangout', sgoal: 5, music: 'happy' }, blocks: b };
    } },
  };
  function fromStarter(k) { const S = STARTERS[k], t = S.make(); return { ...P().clean({ ...t, name: S.name }), id: uid(), updated: Date.now() }; }
  // a small picture of a world (for the ready-made game cards), drawn one at a time in the background
  async function worldShots(list, done, W = 320, H = 200) {
    THREE = THREE || await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js').catch(() => null); if (!THREE) return;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    let r; try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }); } catch { return; }
    r.setPixelRatio(1); r.setSize(W, H, false); r.shadowMap.enabled = true;
    const camS = new THREE.PerspectiveCamera(40, W / H, 0.1, 600), tc = {}, tg = {};
    try {
      for (const [k, w] of list) {
        const sc = new THREE.Scene(); P().lights(THREE, sc, w.sky, { fog: 0, dome: false }); sc.background = new THREE.Color(P().SKY[w.sky] ? P().SKY[w.sky].hor : '#8fd3ff');
        const grp = new THREE.Group(); for (const b of w.blocks) if (b[3] !== 'spawn') grp.add(P().makeBlock(THREE, b, tc, tg));
        { const D = P().terrainData(w.terrain); if (D) { grp.add(P().terrainMesh(THREE, D, tc)); const wm = P().terrainWater(THREE, D, tc); if (wm) grp.add(wm); } } sc.add(grp);
        const bb = new THREE.Box3().setFromObject(grp), c = bb.getCenter(new THREE.Vector3()), rad = Math.max(4, bb.getSize(new THREE.Vector3()).length() / 2);
        const fit = W / H < 1.4 ? 1.25 : 1; camS.position.set(c.x + rad * 0.9 * fit, c.y + rad * 0.75 * fit, c.z + rad * 1.05 * fit); camS.lookAt(c);
        camS.fov = w.shot ? 55 : 40; camS.updateProjectionMatrix();
        if (w.shot) { camS.position.set(...w.shot.p); camS.lookAt(...w.shot.t); }
        r.render(sc, camS); done(k, cv.toDataURL('image/jpeg', 0.8));
        await new Promise(rs => setTimeout(rs, 0));
      }
    } catch (e) { log('Couldn’t draw the game pictures: ' + (e && e.message || e), 'warn'); }
    r.dispose(); if (r.forceContextLoss) r.forceContextLoss();
  }
  const starterShots = new Map();
  function fromTemplate(type, name) { const t = TEMPLATES[type](); return { ...P().clean({ ...t, name }), id: uid(), updated: Date.now() }; }

  function readLocal() { try { const d = JSON.parse(localStorage.getItem(LKEY) || 'null'); return Array.isArray(d && d.worlds) ? d.worlds : []; } catch { return []; } }
  function writeLocal() { try { localStorage.setItem(LKEY, JSON.stringify({ worlds })); return true; } catch { return false; } }
  const fix = w => ({ ...P().clean(w), id: typeof w.id === 'string' ? w.id.slice(0, 20) : uid(), updated: +w.updated || 0 });

  async function load() {
    let list = readLocal().map(fix);
    if (ctx.signedIn()) {
      try {
        const sv = await ctx.ACC.loadSave(SLUG), cloud = (sv && sv.data && Array.isArray(sv.data.worlds) ? sv.data.worlds : []).map(fix);
        const by = new Map(list.map(w => [w.id, w]));
        for (const w of cloud) if (!by.has(w.id) || by.get(w.id).updated < w.updated) by.set(w.id, w);
        list = [...by.values()];
      } catch { log('Couldn’t reach your account, so these are the games saved on this computer.', 'warn'); }
    }
    list.sort((a, b) => b.updated - a.updated);
    worlds = list.slice(0, MAXW);
  }
  // Saving: every change is kept on this computer a moment later (autosave); your account gets it at most every 20 seconds,
  // and right away when you press Save, leave, or switch tabs.
  let lastCloud = 0, cloudT = 0, autoT = 0;
  function status(t, kind) { const s = $('#st-status'); if (s) { s.textContent = t; s.dataset.k = kind || ''; } }
  async function persist(quiet, force = true) {
    const okLocal = writeLocal(); dirty = false;
    if (!okLocal) { status('Couldn’t save on this computer', 'err'); log('Saving on this computer failed (storage full?).', 'err'); }
    if (!ctx.signedIn()) { if (okLocal) status('Saved on this computer', 'ok'); if (!quiet) ctx.toast('Saved on this computer. Sign in to keep it everywhere. 💾'); return; }
    const wait = 20000 - (Date.now() - lastCloud);
    if (!force && wait > 0) { clearTimeout(cloudT); cloudT = setTimeout(() => persist(true, true), wait); if (okLocal) status('Saved', 'ok'); return; }
    clearTimeout(cloudT); lastCloud = Date.now();
    try { await ctx.ACC.writeSave(SLUG, { worlds }); status('Saved to your account', 'ok'); }
    catch { status('Saved on this computer', 'warn'); log('Couldn’t reach your account. Saved on this computer; it will try again.', 'warn'); if (!quiet) ctx.toast('Saved on this computer. Couldn’t reach your account, so try Save again later.'); return; }
    if (!quiet) ctx.toast('Saved to your account! 💾');
  }
  function keep() { if (!world) return; world.updated = Date.now(); const i = worlds.findIndex(w => w.id === world.id); if (i >= 0) worlds[i] = world; else worlds.unshift(world); }
  async function save(quiet, force = true) { keep(); keepUndo(); await persist(quiet, force); if (!quiet) log('Saved.'); }
  function autosave() { clearTimeout(autoT); autoT = setTimeout(() => { if (dirty && world) save(true, false); }, 1200); status('Unsaved changes…', 'dirty'); }
  // undo history survives a refresh (this tab only)
  const UKEY = 'zany.studio.undo', OKEY = 'zany.studio.open';
  function keepUndo() {
    if (!world) return;
    for (const n of [40, 10, 0]) { try { sessionStorage.setItem(UKEY, JSON.stringify({ id: world.id, undo: undo.slice(-n), redo: redo.slice(-n) })); return; } catch {} }
  }
  function flush() { if (!dirty || !world) return; keep(); keepUndo(); if (!writeLocal()) return; dirty = false; if (ctx.signedIn()) ctx.ACC.writeSave(SLUG, { worlds }).catch(() => {}); }
  // ---------- 3D editor ----------
  // tools: select (click a thing, then move / turn / resize it with the handles), build, paint, erase
  const T = () => P().TYPES;
  const DEFC = { block: 3, glass: 2, water: 2, wall: 11, window: 11, door: 12, pillar: 11, table: 12, chair: 7, bed: 3, crate: 12, barrel: 12, bridge: 12, fence: 12, wedge: 7, stairs: 14, bot: 5, fighter: 7, flower: 6, mushroom: 7, crystal: 5, chest: 10, cloud: 13 };
  const defColor = k => { const t = T()[k]; return t && Number.isInteger(t.c) ? t.c : DEFC[k] || 0; };
  const selBlock = () => { if (!sel) return null; const [x, y, z] = sel.split(',').map(Number), i = find(x, y, z); return i >= 0 ? world.blocks[i] : null; };
  async function stage() {
    THREE = THREE || await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
    if (ren) return;
    const cv = $('#st-canvas');
    ren = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
    ren.setPixelRatio(Math.min(matchMedia('(pointer: coarse)').matches ? 1.5 : 2, devicePixelRatio || 1)); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap;
    cam = new THREE.PerspectiveCamera(50, 1, 0.1, 500);
    gscene = new THREE.Scene(); makeGizmo();
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    const aim = e => { const r = cv.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, cam); return ray; };
    pick = e => {
      aim(e);
      const hits = ray.intersectObjects([...[...meshes.values()].filter(m => m.visible), ...(trMesh ? [trMesh] : []), ground], true);
      if (!hits.length) return null;
      let o = hits[0].object; while (o && !o.userData.block && o !== ground) o = o.parent;
      const pt = hits[0].point;
      if (hits[0].object === trMesh) return { place: [Math.round(pt.x), Math.max(0, Math.round(pt.y - 0.2)), Math.round(pt.z)], on: null, pt };
      if (!o || o === ground) return { place: [Math.round(pt.x), 0, Math.round(pt.z)], on: null, pt };
      const b = o.userData.block, n = hits[0].face ? hits[0].face.normal.clone().transformDirection(hits[0].object.matrixWorld) : new THREE.Vector3(0, 1, 0);
      const ax = Math.abs(n.x) > 0.5 ? Math.sign(n.x) : 0, ay = Math.abs(n.y) > 0.5 ? Math.sign(n.y) : 0, az = Math.abs(n.z) > 0.5 ? Math.sign(n.z) : 0;
      // the space just outside the face you clicked (works for big things too)
      return { place: [Math.round(pt.x + ax * 0.5), Math.max(0, Math.floor(pt.y + ay * 0.5 + 1e-4)), Math.round(pt.z + az * 0.5)], on: b };
    };
    // the spot on a flat layer under the pointer (drawing a row of blocks stays on one layer)
    pickPlane = (e, y) => { aim(e); const d = ray.ray.direction, o = ray.ray.origin; if (Math.abs(d.y) < 1e-4) return null; const t = (y - o.y) / d.y; if (t <= 0 || t > 400) return null; return [Math.round(o.x + d.x * t), y, Math.round(o.z + d.z * t)]; };
    const shown = o => { for (; o && o !== gizmo; o = o.parent) if (!o.visible) return false; return true; };
    const pickHandle = e => { if (!gizmo.visible) return null; gizmo.updateMatrixWorld(true); aim(e); const h = ray.intersectObject(gz[st.gizmo], true).find(x => x.object.userData.h && shown(x.object)); return h ? h.object.userData.h : null; };
    // where along a handle's line the pointer is (in blocks)
    const along = (e, o, a) => {
      aim(e); const d = ray.ray.direction, w0 = o.clone().sub(ray.ray.origin), b = a.dot(d), dd = a.dot(w0), ee = d.dot(w0), den = 1 - b * b;
      return Math.abs(den) < 1e-4 ? null : (b * ee - dd) / den;
    };
    // which way the pointer is from the center, on the flat plane through it (degrees, counter-clockwise from above)
    const angleAt = (e, o) => { aim(e); const d = ray.ray.direction, q = ray.ray.origin; if (Math.abs(d.y) < 1e-3) return null; const t = (o.y - q.y) / d.y; if (t <= 0) return null; return Math.atan2(-(q.z + d.z * t - o.z), q.x + d.x * t - o.x) * 180 / Math.PI; };
    const pts = new Map(); let down = null, moved = false, drag = null, pinch = null;
    // box select: Ctrl/Alt + drag (or the ⬚ Box button), Shift adds to what is selected
    const boxDraw = () => { const b = boxSel, pr = cv.parentElement.getBoundingClientRect(); Object.assign(b.el.style, { left: Math.min(b.x0, b.x1) - pr.left + 'px', top: Math.min(b.y0, b.y1) - pr.top + 'px', width: Math.abs(b.x1 - b.x0) + 'px', height: Math.abs(b.y1 - b.y0) + 'px' }); };
    const boxStart = e => { const el = h('div', { class: 'st-boxsel' }); cv.parentElement.append(el); boxSel = { x0: e.clientX, y0: e.clientY, x1: e.clientX, y1: e.clientY, add: e.shiftKey, el }; boxDraw(); };
    const boxEnd = () => {
      const b = boxSel; boxSel = null; b.el.remove(); const r = cv.getBoundingClientRect();
      const lx = Math.min(b.x0, b.x1), hx = Math.max(b.x0, b.x1), ly = Math.min(b.y0, b.y1), hy = Math.max(b.y0, b.y1);
      if (hx - lx < 4 && hy - ly < 4) { if (!b.add) setSel(null); return; }
      const v = new THREE.Vector3(), ks = new Set();
      for (const o of world.blocks) { if (isLocked(o) || (o[8] && o[8].eh)) continue; const E = P().ext(o); v.set(E.cx, o[1] + E.ey / 2, E.cz).project(cam); if (v.z > 1) continue; const sx = r.left + (v.x + 1) / 2 * r.width, sy = r.top + (1 - v.y) / 2 * r.height; if (sx >= lx && sx <= hx && sy >= ly && sy <= hy) for (const k of groupKeys(o)) ks.add(k); }
      selectKeys([...ks], b.add); log(ks.size ? `Selected ${selKeys().length} things` : 'Nothing in the box.');
    };
    cv.addEventListener('pointerdown', e => {
      cv.focus({ preventScroll: true });
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); cv.setPointerCapture(e.pointerId);
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; if (brushing) brushEnd(); down = null; drag = null; endPreview(); return; }
      const h = e.button === 0 && !linkFrom && st.tool === 'select' && selBlock() && !(e.shiftKey && st.gizmo !== 'rot') && pickHandle(e);
      if (h) {
        const b = selBlock(), E = P().ext(b), o = new THREE.Vector3(E.cx, b[1] + E.ey / 2, E.cz), a = new THREE.Vector3(...h.axis || [0, 1, 0]);
        drag = { h, b: b.slice(), o, a, t0: h.kind === 'rot' ? 0 : along(e, o, a), x0: e.clientX, step: 0 };
        if (h.kind === 'rot') { drag.a0 = angleAt(e, o); drag.last = drag.a0; drag.turn = 0; }
        if (multi.size && h.kind === 'move') drag.others = [...multi].map(k => meshes.get(k)).filter(Boolean).map(me => ({ me, p: me.position.clone() }));
        down = null; return;
      }
      if (e.button === 0 && st.tool === 'terrain' && !e.shiftKey) { strokeStart(pick(e)); down = { terr: true, id: e.pointerId }; return; }
      if (e.button === 0 && st.tool === 'select' && (st.boxMode || e.ctrlKey || e.metaKey || e.altKey)) { boxStart(e); down = null; return; }
      if (e.button === 0 && !e.shiftKey && !linkFrom && canBrush()) { brushStart(e); down = { brush: true, id: e.pointerId }; return; }
      down = { x: e.clientX, y: e.clientY, id: e.pointerId, b: e.button, pan: e.button === 1 || e.button === 2 || e.shiftKey }; moved = false;
    });
    cv.addEventListener('pointermove', e => {
      if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (boxSel) { boxSel.x1 = e.clientX; boxSel.y1 = e.clientY; boxDraw(); return; }
      if (down && down.terr) { if (down.id === e.pointerId && stroke && performance.now() - stroke.t > 110) { stroke.t = performance.now(); terrBrush(pick(e)); } return; }
      if (down && down.brush) { if (down.id === e.pointerId) brushMove(e); return; }
      if (pinch && pts.size === 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        view.dist = Math.max(4, Math.min(120, view.dist * pinch.d / Math.max(20, d))); pan(mx - pinch.mx, my - pinch.my); pinch = { d, mx, my }; return;
      }
      if (drag) {
        let step;
        if (drag.h.kind === 'rot') {
          // turn smoothly to any whole degree; hold Shift to snap to 15° steps
          const a = drag.a0 == null ? null : angleAt(e, drag.o);
          if (a == null || drag.last == null) drag.turn = (e.clientX - drag.x0) * 0.6;
          else { let d = a - drag.last; if (d > 180) d -= 360; if (d < -180) d += 360; drag.turn += d; drag.last = a; }
          const base = Math.round((drag.b[5] || 0) * 90); let to = base + drag.turn; to = e.shiftKey ? Math.round(to / 15) * 15 : Math.round(to);
          step = to - base;
        }
        else { const t = along(e, drag.o, drag.a); if (t == null || drag.t0 == null) return; step = Math.round(t - drag.t0); }
        if (step !== drag.step) {
          drag.step = step; drag.nb = handleResult(drag.b, drag.h, step); previewBlock(drag.nb);
          if (drag.others) { const dx = drag.nb[0] - drag.b[0], dy = drag.nb[1] - drag.b[1], dz = drag.nb[2] - drag.b[2]; for (const o of drag.others) o.me.position.set(o.p.x + dx, o.p.y + dy, o.p.z + dz); }
        }
        return;
      }
      if (down && down.id === e.pointerId) {
        const dx = e.clientX - down.x, dy = e.clientY - down.y;
        if (!moved && Math.hypot(dx, dy) > 6) moved = true;
        if (moved) { if (down.pan) pan(dx, dy); else { view.yaw -= dx * 0.008; view.pitch = Math.max(0.08, Math.min(1.54, view.pitch + dy * 0.006)); } down.x = e.clientX; down.y = e.clientY; }
        return;
      }
      if (e.pointerType === 'mouse') { const h = st.tool === 'select' && pickHandle(e); hoverHandle(h); cv.style.cursor = h ? 'grab' : st.tool === 'select' ? 'pointer' : 'crosshair'; showGhost(h || st.tool === 'terrain' ? null : pick(e)); }
    });
    const up = e => {
      pts.delete(e.pointerId); if (pts.size < 2) pinch = null;
      if (boxSel) { boxEnd(); return; }
      if (down && down.terr) { strokeEnd(); down = null; return; }
      if (down && down.brush) { brushEnd(); down = null; return; }
      if (drag) {
        const d = drag; drag = null; if (d.others) for (const o of d.others) o.me.position.copy(o.p); endPreview();
        if (d.nb && d.step) { if (d.others) moveMany(d.nb[0] - d.b[0], d.nb[1] - d.b[1], d.nb[2] - d.b[2]); else replaceAt(key(d.b[0], d.b[1], d.b[2]), d.nb, { move: 'Moved', rot: 'Turned', size: 'Resized' }[d.h.kind]); }
        return;
      }
      if (down && down.id === e.pointerId && !moved && e.type === 'pointerup') { clickShift = e.shiftKey; act(pick(e), down.b === 2); clickShift = false; }
      down = null;
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('pointerleave', () => { if (ghost) ghost.visible = false; if (ghostM) ghostM.visible = false; });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('wheel', e => { e.preventDefault(); view.dist = Math.max(4, Math.min(120, view.dist * (1 + Math.max(-0.5, Math.min(0.5, e.deltaY * 0.001))))); }, { passive: false });
    // drag a thing from the library onto the world
    cv.addEventListener('dragover', e => { if (!dragType) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; const k = st.type, kd = st.kid, sz = st.size; if (dragType.startsWith('kit:')) { st.type = 'kit'; st.kid = +dragType.slice(4); st.size = window.ZanyKit.def(st.kid).slice(); } else st.type = dragType; showGhost(pick(e), 'build'); st.type = k; st.kid = kd; st.size = sz; });
    cv.addEventListener('drop', e => { if (!dragType) return; e.preventDefault(); const t = dragType; dragType = null; choose(t); act(pick(e), false, 'build'); });
    addEventListener('keydown', onKey);
  }
  function onKey(e) {
    if ($('#v-studio').hidden || $('#st-edit').hidden || player || /INPUT|SELECT|TEXTAREA/.test((e.target && e.target.tagName) || '') || document.querySelector('dialog[open]')) return;
    const m = 1, s = Math.sin(view.yaw), c = Math.cos(view.yaw), mod = e.ctrlKey || e.metaKey;
    if (mod && e.code === 'KeyZ') e.shiftKey ? doRedo() : doUndo();
    else if (mod && e.code === 'KeyY') doRedo();
    else if (mod && e.code === 'KeyS') save();
    else if (mod && e.code === 'KeyD') dupSel();
    else if (mod && e.code === 'KeyC') copySel();
    else if (mod && e.code === 'KeyX') copySel(true);
    else if (mod && e.code === 'KeyV') pasteClip();
    else if (mod && e.code === 'KeyA') selectAll();
    else if (mod && e.code === 'KeyG') { if (e.shiftKey) ungroupSel(); else groupSel(); }
    else if (mod) return;
    else if (e.key === '?') keysSheet();
    else if (e.altKey && /^(Arrow|Page)/.test(e.code)) nudge(e.code);
    else if (e.code === 'Delete' || e.code === 'Backspace') { if (!selBlock()) return; delSel(); }
    else if (e.code === 'Escape' && linkFrom) stopLink();
    else if (e.code === 'Escape') { setSel(null); if (st.tool !== 'select') setTool('select'); }
    else if (e.code === 'KeyV') setTool('select'); else if (e.code === 'KeyB') setTool('build'); else if (e.code === 'KeyP') setTool('paint'); else if (e.code === 'KeyX') setTool('erase'); else if (e.code === 'KeyT') setTool('terrain');
    else if (e.code === 'Digit1') setGizmo('move'); else if (e.code === 'Digit2') setGizmo('rot'); else if (e.code === 'Digit3') setGizmo('size');
    else if (e.code === 'KeyF') focusSel();
    else if (e.code === 'KeyG') toggleGrid();
    else if (e.code === 'KeyR' && !e.shiftKey && multi.size && st.tool === 'select') turnMany();
    else if (e.code === 'KeyR') { const by = e.shiftKey ? 15 : 90, b = selBlock(); if (b && st.tool === 'select') { const nb = b.slice(); nb[5] = P().cleanTurn((b[5] || 0) + by / 90); replaceAt(sel, nb, 'Turned'); } else { st.rot = P().cleanTurn(st.rot + by / 90); ghostKey = ''; tools(); } }
    else if (e.code === 'KeyW' || e.code === 'ArrowUp') { view.tx -= s * m; view.tz -= c * m; }
    else if (e.code === 'KeyS' || e.code === 'ArrowDown') { view.tx += s * m; view.tz += c * m; }
    else if (e.code === 'KeyA' || e.code === 'ArrowLeft') { view.tx -= c * m; view.tz += s * m; }
    else if (e.code === 'KeyD' || e.code === 'ArrowRight') { view.tx += c * m; view.tz -= s * m; }
    else if (e.code === 'KeyQ') view.ty = Math.max(0, view.ty - 1); else if (e.code === 'KeyE') view.ty += 1;
    else return;
    e.preventDefault();
  }
  function pan(dx, dy) {
    const k = view.dist * 0.0016, s = Math.sin(view.yaw), c = Math.cos(view.yaw);
    view.tx -= (c * dx - s * dy) * k; view.tz -= (-s * dx - c * dy) * k;
  }
  function resetScene() {
    scene = new THREE.Scene(); meshes = new Map(); P().useGame(world.game);
    P().lights(THREE, scene, world.sky, { fog: world.fog == null ? 1 : world.fog });
    if (scene.fog && scene.fog.isFog) scene.userData.fog0 = [scene.fog.near, scene.fog.far];
    const wx = P().weather(THREE, world.weather); if (wx) { scene.add(wx.obj); scene.userData.weather = wx; }
    const g = new THREE.PlaneGeometry(400, 400); g.rotateX(-Math.PI / 2);
    ground = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: (P().SKY[world.sky] || P().SKY.day).ground, roughness: 1 }));
    ground.position.y = -0.001; ground.receiveShadow = true; scene.add(ground);
    grid = softGrid(world.sky === 'night' || world.sky === 'storm'); grid.visible = st.grid; scene.add(grid);
    ghost = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.02, 1.02), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false }));
    ghost.visible = false; scene.add(ghost); ghostM = null; ghostKey = ''; preview = null;
    for (const b of world.blocks) addMesh(b);
    trMesh = null; TRD = P().terrainData(world.terrain); drawTerrain();
    refreshSel();
  }
  // the building grid: thin lines on block edges, a brighter line every 8 blocks, fading out far away (smooth on any screen)
  function softGrid(dark) {
    const g = new THREE.PlaneGeometry(80, 80); g.rotateX(-Math.PI / 2);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, extensions: { derivatives: true },
      uniforms: { c1: { value: new THREE.Color(dark ? 0x9aa6ff : 0x5a6488) }, c2: { value: new THREE.Color(dark ? 0xd8deff : 0x3a4266) } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform vec3 c1; uniform vec3 c2; varying vec3 vW;' +
        'float ln(vec2 p, float s){ vec2 q = p / s; vec2 d = abs(fract(q - 0.5) - 0.5) / fwidth(q); return 1.0 - min(min(d.x, d.y), 1.0); }' +
        'void main(){ vec2 p = vW.xz - 0.5; float a = ln(p, 1.0) * 0.4, b = ln(p, 8.0) * 0.7; float axis = 1.0 - min(min(abs(p.x), abs(p.y)) / max(fwidth(p.x), 0.0001) / 1.5, 1.0);' +
        'float r = length(vW.xz - cameraPosition.xz); float fade = 1.0 - smoothstep(30.0, 75.0, r); float edge = 1.0 - smoothstep(36.0, 40.0, max(abs(p.x), abs(p.y)));' +
        'float al = max(max(a, b), axis * 0.5) * fade * edge; if (al < 0.01) discard; gl_FragColor = vec4(mix(c1, c2, max(b, axis)), al); }' });
    const me = new THREE.Mesh(g, m); me.position.set(0.5, 0.003, 0.5); me.renderOrder = 1; me.raycast = () => {}; return me;
  }
  // a little icon over things that have behaviors (only while building)
  const badgeTex = {};
  function badge(b, me) {
    const list = b[8] && b[8].bh; if (!list || !list.length) return;
    const icons = list.map(x => (P().BEHAVIORS[x.k] || {}).icon || '').join(''), k = icons;
    if (!badgeTex[k]) { const c = document.createElement('canvas'); c.width = 64 * Math.min(4, list.length); c.height = 64; const x = c.getContext('2d'); if (!x) return; x.fillStyle = 'rgba(23,21,58,.72)'; x.beginPath(); x.roundRect ? x.roundRect(2, 6, c.width - 4, 52, 24) : x.rect(2, 6, c.width - 4, 52); x.fill(); x.font = '38px system-ui, sans-serif'; x.textBaseline = 'middle'; list.slice(0, 4).forEach((o, i) => x.fillText((P().BEHAVIORS[o.k] || {}).icon || '?', 10 + i * 64, 34)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; badgeTex[k] = { t, n: Math.min(4, list.length) }; }
    const T0 = badgeTex[k], sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: T0.t, depthTest: false, transparent: true })), E = P().ext(b);
    sp.scale.set(0.8 * T0.n / E.sx, 0.8 / E.sy, 1); sp.position.y = 0.5 + 0.6 / E.sy; sp.renderOrder = 8; sp.raycast = () => {}; sp.userData.badge = true; me.add(sp);
  }
  function addMesh(b) { if (b[8] && Number.isInteger(b[8].lt)) { let n = 0; for (const m of meshes.values()) if (m.userData.light) n++; P().lightBudget(8 - n); } const me = P().makeBlock(THREE, b, cache, geo, true); badge(b, me); if (b[8] && b[8].eh) me.visible = false; scene.add(me); meshes.set(key(b[0], b[1], b[2]), me); }
  function delMesh(x, y, z) { const k = key(x, y, z), me = meshes.get(k); if (me) { scene.remove(me); meshes.delete(k); } }
  // the see-through copy of what you are about to place
  function ghostModel(b) {
    const k = [b[3], b[4], b[5], b[7], b[8] && b[8].kid].join('|');
    if (k !== ghostKey) {
      if (ghostM) scene.remove(ghostM);
      ghostM = P().makeBlock(THREE, b, gcache, geo, b[3] === 'spawn');
      ghostM.traverse(o => { if (!o.isMesh) return; o.castShadow = false; const k2 = 'g' + o.material.uuid; o.material = gcache[k2] || (gcache[k2] = Object.assign(o.material.clone(), { transparent: true, opacity: 0.5, depthWrite: false })); });
      scene.add(ghostM); ghostKey = k;
    }
    return ghostM;
  }
  function showGhost(p, tool) {
    if (!ghost) return; tool = tool || st.tool;
    if (ghostM) ghostM.visible = false;
    if (!p || tool === 'select') { ghost.visible = false; return; }
    const build = tool === 'build', c = build ? p.place : p.on;
    if (!c) { ghost.visible = false; return; }
    const b = build ? [c[0], c[1], c[2], st.type, st.color, st.rot, null, st.size.some(n => n > 1) ? st.size : null, st.type === 'kit' ? { kid: st.kid || 0 } : null] : c, E = P().ext(b);
    ghost.visible = true; ghost.position.set(E.cx, b[1] + E.ey / 2, E.cz); ghost.rotation.y = (b[5] || 0) * Math.PI / 2; ghost.scale.set(E.sx, E.sy, E.sz);
    ghost.material.opacity = build ? 0.12 : 0.35;
    ghost.material.color.set(tool === 'erase' ? '#ff4d4d' : tool === 'paint' ? P().COLORS[st.color] : '#ffffff');
    if (build) { const g = ghostModel(b); g.visible = true; g.position.set(E.cx, b[1] + E.ey / 2, E.cz); }
  }
  // ---- the move / turn / resize handles ----
  function makeGizmo() {
    gizmo = new THREE.Group(); gizmo.visible = false; gscene.add(gizmo);
    const mat = c => new THREE.MeshBasicMaterial({ color: c, depthTest: false, depthWrite: false, transparent: true, opacity: 0.95 });
    const hit = new THREE.MeshBasicMaterial({ visible: false });
    const AX = [['x', [1, 0, 0], 0xff5a5a], ['y', [0, 1, 0], 0x5ee87a], ['z', [0, 0, 1], 0x5aa8ff]];
    gz = { move: new THREE.Group(), rot: new THREE.Group(), size: new THREE.Group() };
    for (const g of Object.values(gz)) gizmo.add(g);
    const point = (o, v) => o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...v));
    for (const [n, v, c] of AX) {
      const m = mat(c), h = { kind: 'move', axis: v, name: n };
      for (const sgn of [1, -1]) {
        const arm = new THREE.Group(); point(arm, v.map(x => x * sgn)); gz.move.add(arm);
        const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.85, 8), m); sh.position.y = 0.6; sh.renderOrder = 10; sh.userData.h = h; arm.add(sh);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.3, 14), m); tip.position.y = 1.15; tip.renderOrder = 10; tip.userData.h = h; arm.add(tip);
        const fat = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.2, 6), hit); fat.position.y = 0.75; fat.userData.h = h; arm.add(fat);
      }
      const sm = mat(c), sh2 = { kind: 'size', axis: v, name: n }, arm = new THREE.Group(); point(arm, v); gz.size.add(arm);
      const line = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 8), sm); line.position.y = 0.6; line.renderOrder = 10; line.userData.h = sh2; arm.add(line);
      const cube = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), sm); cube.position.y = 1.15; cube.renderOrder = 10; cube.userData.h = sh2; arm.add(cube);
      const fat = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.3, 6), hit); fat.position.y = 0.75; fat.userData.h = sh2; arm.add(fat);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.05, 8, 48), mat(0xffd84d)); ring.rotation.x = Math.PI / 2; ring.renderOrder = 10; ring.userData.h = { kind: 'rot', name: 'y' }; gz.rot.add(ring);
    const rfat = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.2, 6, 32), hit); rfat.rotation.x = Math.PI / 2; rfat.userData.h = ring.userData.h; gz.rot.add(rfat);
    for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) { const tk = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.25, 10), mat(0xffd84d)); tk.position.set(Math.cos(a) * 1.1, 0, Math.sin(a) * 1.1); tk.rotation.z = Math.PI / 2; tk.rotation.y = -a; tk.renderOrder = 10; tk.userData.h = ring.userData.h; gz.rot.add(tk); }
    selBox = new THREE.BoxHelper(undefined, 0xffd84d); selBox.material.depthTest = false; selBox.material.transparent = true; selBox.renderOrder = 9; selBox.visible = false; gscene.add(selBox);
  }
  let hovered = null;
  function hoverHandle(h) {
    if (hovered === h) return; hovered = h;
    gizmo.traverse(o => { if (o.isMesh && o.material.visible !== false && o.userData.h) o.material.opacity = h && o.userData.h === h ? 1 : 0.8; });
  }
  // what a block becomes after dragging a handle n steps
  function handleResult(b, h, n) {
    const nb = b.slice();
    if (h.kind === 'move') { const i = { x: 0, y: 1, z: 2 }[h.name]; nb[i] = b[i] + n; if (nb[1] < 0) nb[1] = 0; }
    else if (h.kind === 'rot') nb[5] = P().cleanTurn((b[5] || 0) + n / 90);
    else {
      const sz = Array.isArray(b[7]) ? b[7].slice() : [1, 1, 1], odd = Math.round(b[5] || 0) % 2, TT = T()[b[3]];
      let i = h.name === 'y' ? 1 : (h.name === 'x') === !odd ? 0 : 2; if (TT.char) i = 1;
      sz[i] = Math.max(1, Math.min(P().MAXS, sz[i] + n)); while (nb.length < 8) nb.push(null); nb[7] = sz;
    }
    return P().clean({ blocks: [nb] }).blocks[0] || b;
  }
  function previewBlock(nb) {
    endPreview(); const me = meshes.get(sel); if (me) me.visible = false;
    preview = P().makeBlock(THREE, nb, cache, geo, true); scene.add(preview);
    placeGizmo(nb);
  }
  function endPreview() { if (preview) { scene.remove(preview); preview = null; const me = meshes.get(sel); if (me) me.visible = !(me.userData.block[8] && me.userData.block[8].eh); placeGizmo(selBlock()); } }
  function placeGizmo(b) {
    if (!gizmo) return;
    const show = !!b && st.tool === 'select';
    gizmo.visible = show; selBox.visible = !!b;
    if (!b) return;
    const E = P().ext(b); gizmo.position.set(E.cx, b[1] + E.ey / 2, E.cz); gz.rot.rotation.y = (b[5] || 0) * Math.PI / 2;
    for (const k in gz) gz[k].visible = st.gizmo === k && (!multi.size || k === 'move');
    // resize handles sit on the far faces so they grow the thing that way
    if (st.gizmo === 'size') gz.size.position.set(E.ex / 2, E.ey / 2, E.ez / 2).divideScalar(gizmo.scale.x || 1); else gz.size.position.set(0, 0, 0);
    gz.size.children.forEach(a => { a.visible = !T()[b[3]].char || a.children[0].userData.h.name === 'y'; });
    const me = preview || meshes.get(key(b[0], b[1], b[2])); if (me) { selBox.setFromObject(me); }
  }
  function refreshSel() {
    if (sel && !selBlock()) sel = null; for (const k of [...multi]) if (k === sel || !blockAt(k)) multi.delete(k);
    if (!sel && multi.size) { sel = multi.values().next().value; multi.delete(sel); }
    placeGizmo(selBlock()); drawMulti(); drawLinks(); touchPad();
  }
  // phones and tablets: a pad of big buttons to move, lift, turn, size, copy and delete what is selected
  const coarse = () => matchMedia('(pointer: coarse)').matches || innerWidth <= 700;
  let tpBig = false;
  function touchPad() {
    tpBig = matchMedia('(pointer: coarse)').matches;
    const el = $('#st-tpad'); if (!el) return;
    const b = selBlock(), on = !!b && coarse() && !$('#st-edit').classList.contains('st-cd');
    el.hidden = !on; if (!on) return;
    const many = multi.size > 0, TT = T()[b[3]] || {}, sz = Array.isArray(b[7]) ? b[7] : [1, 1, 1];
    const btn = (id, txt, label, fn, dis) => h('button', { class: 'st-tb', type: 'button', id, 'aria-label': label, title: label, disabled: dis || null, onclick: e => { e.stopPropagation(); fn(); } }, txt);
    const size = d => { const nb = b.slice(); while (nb.length < 8) nb.push(null); const s0 = Array.isArray(b[7]) ? b[7] : [1, 1, 1]; nb[7] = TT.char ? Array(3).fill(Math.max(1, Math.min(P().MAXS, s0[1] + d))) : s0.map(v => Math.max(1, Math.min(P().MAXS, v + d))); replaceAt(sel, nb, d > 0 ? 'Bigger' : 'Smaller'); };
    const turn = () => { if (many) return turnMany(); const nb = b.slice(); nb[5] = P().cleanTurn((b[5] || 0) + 1); replaceAt(sel, nb, 'Turned'); };
    el.replaceChildren(
      h('div', { class: 'st-tp-arrows' }, h('span'), btn('st-tp-f', '▲', 'Move away', () => nudge('ArrowUp')), h('span'), btn('st-tp-l', '◀', 'Move left', () => nudge('ArrowLeft')), btn('st-tp-up', '⤒', 'Lift up', () => nudge('PageUp')), btn('st-tp-r', '▶', 'Move right', () => nudge('ArrowRight')), h('span'), btn('st-tp-b', '▼', 'Move closer', () => nudge('ArrowDown')), btn('st-tp-dn', '⤓', 'Put down', () => nudge('PageDown'), b[1] <= 0)),
      h('div', { class: 'st-tp-col' }, btn('st-tp-turn', '⟳', many ? 'Turn the group' : 'Turn', turn), btn('st-tp-big', '＋', 'Bigger', () => size(1), many || (TT.char ? sz[1] : Math.min(...sz)) >= P().MAXS), btn('st-tp-small', '－', 'Smaller', () => size(-1), many || (TT.char ? sz[1] : Math.max(...sz)) <= 1)),
      h('div', { class: 'st-tp-col' }, btn('st-tp-dup', '⧉', 'Copy', () => dupSel()), btn('st-tp-del', '🗑', 'Delete', () => delSel())));
  }
  function setSel(k) { multi.clear(); sel = k; if (k) for (const x of groupKeys(blockAt(k))) if (x !== k) multi.add(x); refreshSel(); insp(); hierSoon(); }
  const find = (x, y, z) => world.blocks.findIndex(b => b[0] === x && b[1] === y && b[2] === z);
  function change(fn) {
    if (brushing) { if (fn() === false) return false; brushing.n++; dirty = true; return true; } // one drag with ✏️ Draw = one undo step
    const before = snap(); if (fn() === false) return false;
    undo.push(before); if (undo.length > 60) undo.shift(); redo = []; dirty = true; count(); autosave(); hierSoon(); return true;
  }
  // put a changed copy of one thing in place of the old one (moving checks the space is free)
  function replaceAt(k0, nb, what) {
    const [x0, y0, z0] = k0.split(',').map(Number), i = find(x0, y0, z0); if (i < 0) return false;
    const c = P().clean({ blocks: [nb] }).blocks[0];
    if (!c || c[1] < 0) { log('That place is outside the world.', 'warn'); return false; }
    const k1 = key(c[0], c[1], c[2]);
    if (k1 !== k0 && find(c[0], c[1], c[2]) >= 0) { log(`Something is already at ${c[0]}, ${c[1]}, ${c[2]}, so it didn’t move.`, 'warn'); ctx.toast('Something is already there.'); insp(); return false; }
    if (JSON.stringify(c) === JSON.stringify(world.blocks[i])) { insp(); return false; }
    change(() => { world.blocks[i] = c; delMesh(x0, y0, z0); addMesh(c); });
    if (sel === k0) sel = k1;
    log(`${what || 'Changed'} ${T()[c[3]].name} (${c[0]}, ${c[1]}, ${c[2]})`);
    refreshSel(); insp(); return true;
  }
  let botSay = 'Hi! Good luck!';
  // ---------- many things at once: shift-click, box select, group, copy/paste, line up, lock and hide ----------
  const blockAt = k => { if (!k) return null; const [x, y, z] = k.split(',').map(Number), i = find(x, y, z); return i >= 0 ? world.blocks[i] : null; };
  const selKeys = () => (sel ? [sel, ...multi] : []).filter(k => blockAt(k));
  const selBlocks = () => selKeys().map(blockAt);
  const isLocked = b => !!(b && b[8] && b[8].lk);
  const groupKeys = b => { const g = b && b[8] && b[8].g; return g ? world.blocks.filter(o => o[8] && o[8].g === g).map(o => key(o[0], o[1], o[2])) : b ? [key(b[0], b[1], b[2])] : []; };
  function toggleSel(k) {
    const b = blockAt(k); if (!b) return;
    const ks = groupKeys(b), on = sel === k || multi.has(k);
    for (const x of ks) { if (on) { if (sel === x) sel = null; multi.delete(x); } else if (!sel) sel = x; else if (x !== sel) multi.add(x); }
    if (!sel && multi.size) { sel = multi.values().next().value; multi.delete(sel); }
    refreshSel(); insp(); hierSoon();
  }
  function selectKeys(ks, add) {
    if (!add) { sel = null; multi.clear(); }
    for (const k of ks) { if (!sel) sel = k; else if (k !== sel) multi.add(k); }
    refreshSel(); insp(); hierSoon();
  }
  const mboxes = [];
  // ---- click-to-link: a button and its door, two teleporters, a key and its door share a color ----
  const LINK = { button: ['door', 'Click the door it opens'], door: ['button', 'Click the button that opens it'], collect: ['door', 'Click the door it unlocks'], ask: ['door', 'Click the door an answer opens'], teleport: ['teleport', 'Click where it sends you'] };
  let linkFrom = null, linkLines = [];
  const chOf = b => { const l = b && b[8] && b[8].bh; if (!l) return []; return l.filter(x => LINK[x.k] && x.ch).map(x => x.ch); };
  function startLink(k, bk) {
    linkFrom = { k, bk }; document.body.classList.add('st-linking');
    ctx.toast(`🔗 ${LINK[bk][1]} (Esc to stop)`); const hb = $('#st-hint'); if (hb) { hb.dataset.old = hb.dataset.old || hb.textContent; hb.textContent = `🔗 ${LINK[bk][1]}. Esc stops.`; }
  }
  function stopLink() { if (!linkFrom) return; linkFrom = null; document.body.classList.remove('st-linking'); const hb = $('#st-hint'); if (hb && hb.dataset.old) { hb.textContent = hb.dataset.old; delete hb.dataset.old; } }
  function doLink(on) {
    const L = linkFrom; stopLink();
    const src = blockAt(L.k), tk = key(on[0], on[1], on[2]), tgt = blockAt(tk), Z = P();
    if (!src || !tgt) return;
    if (tk === L.k) { ctx.toast('Pick a different thing to link to.'); return; }
    if (!Z.canBh(tgt[3])) { ctx.toast(`${T()[tgt[3]].name} can’t have behaviors. Pick something else.`); return; }
    const want = LINK[L.bk][0], tl = (tgt[8] && tgt[8].bh) || [];
    if (!tl.some(x => x.k === want) && tl.length >= Z.BH_MAX) { ctx.toast('That thing already has 4 behaviors.'); return; }
    const used = new Set(); for (const b of world.blocks) for (const c of chOf(b)) used.add(c);
    const sb = src[8].bh.find(x => x.k === L.bk); let ch = sb && sb.ch;
    if (L.bk === 'teleport' && ch) { const others = world.blocks.filter(b => b !== src && b !== tgt && (b[8] && b[8].bh || []).some(x => x.k === 'teleport' && x.ch === ch)); if (others.length) ch = 0; }
    if (!ch) { ch = Z.CH_NAMES.findIndex((n, i) => i && !used.has(i)); if (ch < 1) ch = 1; }
    const setBh = (b, fn) => { const nb = b.slice(); while (nb.length < 9) nb.push(null); const pr = { ...(nb[8] || {}) }; pr.bh = fn((pr.bh || []).map(x => ({ ...x }))); nb[8] = pr; const c = Z.clean({ blocks: [nb] }).blocks[0]; world.blocks[find(b[0], b[1], b[2])] = c; delMesh(b[0], b[1], b[2]); addMesh(c); };
    change(() => {
      setBh(src, l => l.map(x => x.k === L.bk ? { ...x, ch } : x));
      setBh(tgt, l => { const i = l.findIndex(x => x.k === want); if (i >= 0) l[i].ch = ch; else l.push({ ...Z.bhDefault(want), ch }); return l; });
    });
    const nm = Z.CH_NAMES[ch];
    log(`Linked ${T()[src[3]].name} → ${T()[tgt[3]].name} (${nm})`); ctx.toast(`🔗 Linked! Both are ${nm} now.`);
    refreshSel(); insp();
  }
  // dashed lines from the selected thing to everything that shares its color link
  function drawLinks() {
    if (!gscene) return; for (const l of linkLines) { l.visible = false; if (l.userData.dot) l.userData.dot.visible = false; }
    const b = selBlock(), chs = chOf(b); if (!chs.length) return;
    const Z = P(), E0 = Z.ext(b), a = new THREE.Vector3(E0.cx, b[1] + E0.ey / 2, E0.cz); let i = 0;
    for (const o of world.blocks) {
      if (o === b || i >= 40) continue; const c = chOf(o).find(x => chs.includes(x)); if (!c) continue;
      const E = Z.ext(o), v = new THREE.Vector3(E.cx, o[1] + E.ey / 2, E.cz);
      let ln = linkLines[i]; if (!ln) { ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, v]), new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 0.4, gapSize: 0.25, depthTest: false, transparent: true })); ln.renderOrder = 10; gscene.add(ln); linkLines.push(ln); }
      ln.geometry.setFromPoints([a, v]); ln.computeLineDistances(); ln.material.color.set(Z.CH_COLORS[c]); ln.visible = true;
      if (!ln.userData.dot) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, opacity: 0.95 })); d.renderOrder = 11; gscene.add(d); ln.userData.dot = d; }
      const dot = ln.userData.dot; dot.material.color.set(Z.CH_COLORS[c]); dot.position.set(v.x, o[1] + E.ey + 0.35, v.z); dot.visible = true; i++;
    }
  }
  function drawMulti() {
    if (!gscene) return; let i = 0;
    for (const k of multi) {
      if (i >= 300) break; const me = meshes.get(k); if (!me) continue;
      let bh = mboxes[i]; if (!bh) { bh = new THREE.BoxHelper(undefined, 0x7ad7ff); bh.material.depthTest = false; bh.material.transparent = true; bh.renderOrder = 9; gscene.add(bh); mboxes.push(bh); }
      bh.setFromObject(me); bh.visible = true; i++;
    }
    for (; i < mboxes.length; i++) mboxes[i].visible = false;
  }
  // move/copy many things: every new place must be free (or one of the moving things) and inside the world
  function relocate(pairs, what, keep) {
    const from = new Set(keep ? [] : pairs.map(([b]) => key(b[0], b[1], b[2]))), to = new Set();
    for (const [, nb] of pairs) {
      const k = key(nb[0], nb[1], nb[2]);
      if (nb[1] < 0 || nb[1] > 200 || Math.abs(nb[0]) > 200 || Math.abs(nb[2]) > 200) { ctx.toast('That would go outside the world.'); return null; }
      if (to.has(k) || (!from.has(k) && find(nb[0], nb[1], nb[2]) >= 0)) { ctx.toast('Something is in the way.'); return null; }
      to.add(k);
    }
    if (keep && world.blocks.length + pairs.length > P().MAX) { ctx.toast(`A world can have up to ${P().MAX} things.`); return null; }
    const out = [];
    change(() => {
      if (!keep) for (const [b] of pairs) { const i = find(b[0], b[1], b[2]); if (i >= 0) { world.blocks.splice(i, 1); delMesh(b[0], b[1], b[2]); } }
      for (const [, nb] of pairs) { const c = P().clean({ blocks: [nb] }).blocks[0]; if (c) { world.blocks.push(c); addMesh(c); out.push(key(c[0], c[1], c[2])); } }
    });
    log(`${what} ${pairs.length} ${pairs.length === 1 ? 'thing' : 'things'}`);
    return out;
  }
  // turn everything selected (a group) a quarter turn around its middle: places and facing both turn
  function turnMany() {
    const bl = selBlocks(); if (bl.length < 2) return null; const Z = P();
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const b of bl) { const E = Z.ext(b); x0 = Math.min(x0, E.cx - E.ex / 2); x1 = Math.max(x1, E.cx + E.ex / 2); z0 = Math.min(z0, E.cz - E.ez / 2); z1 = Math.max(z1, E.cz + E.ez / 2); }
    const cx = Math.round((x0 + x1)) / 2, cz = Math.round((z0 + z1)) / 2;
    const pairs = bl.map(b => {
      const E = Z.ext(b), nb = b.slice(), ncx = cx + (E.cz - cz), ncz = cz - (E.cx - cx);
      nb[5] = Z.cleanTurn((b[5] || 0) + 1); const r = Math.round(nb[5]) % 2, ex = r ? E.sz : E.sx, ez = r ? E.sx : E.sz;
      nb[0] = Math.round(ncx - (ex - 1) / 2); nb[2] = Math.round(ncz - (ez - 1) / 2); return [b, nb];
    });
    const out = relocate(pairs, 'Turned the group'); if (out) selectKeys(out); return out;
  }
  function moveMany(dx, dy, dz, what) {
    if (!dx && !dy && !dz) return null;
    const out = relocate(selBlocks().map(b => { const nb = b.slice(); nb[0] += dx; nb[1] += dy; nb[2] += dz; return [b, nb]; }), what || 'Moved');
    if (out) selectKeys(out); return out;
  }
  // change settings on every selected thing (color, material, lock...) as one undo step
  function editMany(fn, what) {
    const ks = selKeys(); let n = 0;
    change(() => {
      for (const k of ks) {
        const b = blockAt(k); if (!b) continue; const nb = b.slice(); while (nb.length < 9) nb.push(null); fn(nb);
        const c = P().clean({ blocks: [nb] }).blocks[0]; if (!c || key(c[0], c[1], c[2]) !== k || JSON.stringify(c) === JSON.stringify(b)) continue;
        world.blocks[find(b[0], b[1], b[2])] = c; delMesh(b[0], b[1], b[2]); addMesh(c); n++;
      }
      if (!n) return false;
    });
    if (n) log(`${what} ${n} ${n === 1 ? 'thing' : 'things'}`); refreshSel(); insp();
  }
  const setPrMany = (k, v, what) => editMany(nb => { const p = { ...(nb[8] || {}) }; if (v === undefined) delete p[k]; else p[k] = v; nb[8] = p; }, what);
  const newGroupId = () => world.blocks.reduce((m, b) => Math.max(m, (b[8] && b[8].g) || 0), 0) + 1;
  function groupSel() { if (selKeys().length < 2) { ctx.toast('Select 2 or more things first (Shift-click).'); return; } const g = newGroupId(); setPrMany('g', g, 'Grouped'); }
  function ungroupSel() { if (!selBlocks().some(b => b[8] && b[8].g)) { ctx.toast('Nothing here is in a group.'); return; } setPrMany('g', undefined, 'Ungrouped'); }
  // line up: same x / z / height as the first one picked; spread: even spaces between the first and last
  function keepAfter(pairs, label) {
    if (!pairs.length) { ctx.toast('They are already lined up.'); return; }
    const moving = new Set(pairs.map(([b]) => key(b[0], b[1], b[2]))), stay = selKeys().filter(k => !moving.has(k)), out = relocate(pairs, label);
    if (out) selectKeys([...stay, ...out]);
  }
  function lineUp(i, label) {
    const p0 = selBlock(); if (!p0 || !multi.size) return;
    keepAfter(selBlocks().filter(b => b !== p0).map(b => { const nb = b.slice(); nb[i] = p0[i]; return [b, nb]; }).filter(([b, nb]) => b[i] !== nb[i]), label);
  }
  function spread(i, label) {
    const bl = selBlocks().slice().sort((a, b) => a[i] - b[i]); if (bl.length < 3) { ctx.toast('Select 3 or more things to spread them out.'); return; }
    const lo = bl[0][i], hi = bl[bl.length - 1][i];
    keepAfter(bl.map((b, j) => { const nb = b.slice(); nb[i] = Math.round(lo + (hi - lo) * j / (bl.length - 1)); return [b, nb]; }).filter(([b, nb]) => b[i] !== nb[i]), label);
  }
  // copy and paste (also between your games, on this device)
  const CLIP = 'zany.studio.clip';
  function copySel(cut) {
    const bl = selBlocks().filter(b => b[3] !== 'spawn'); if (!bl.length) { ctx.toast(selBlocks().length ? 'The ⭐ Start can’t be copied.' : 'Select something to copy.'); return false; }
    const a = bl[0], data = { at: a.slice(0, 3), blocks: bl.map(b => b.slice()) };
    try { localStorage.setItem(CLIP, JSON.stringify(data)); } catch {}
    clip = data;
    if (cut) { change(() => { for (const b of bl) { world.blocks.splice(find(b[0], b[1], b[2]), 1); delMesh(b[0], b[1], b[2]); } }); log(`Cut ${bl.length} ${bl.length === 1 ? 'thing' : 'things'}`); sel = null; multi.clear(); refreshSel(); insp(); }
    else { log(`Copied ${bl.length} ${bl.length === 1 ? 'thing' : 'things'} (Ctrl+V to paste)`); ctx.toast(`Copied ${bl.length}. Press Ctrl+V to paste.`); }
    return true;
  }
  function pasteClip() {
    let data = clip; try { data = JSON.parse(localStorage.getItem(CLIP) || 'null') || clip; } catch {}
    if (!data || !Array.isArray(data.blocks) || !data.blocks.length) { ctx.toast('Copy something first (Ctrl+C).'); return; }
    const bl = P().clean({ blocks: data.blocks }).blocks.filter(b => b[3] !== 'spawn'); if (!bl.length) return;
    const gmap = new Map(); let gn = newGroupId();
    const ax = Math.round(view.tx), az = Math.round(view.tz), [ox, , oz] = data.at;
    for (let tr = 0; tr < 40; tr++) {
      const sx = ax + (tr % 8) * 2, sz = az + Math.floor(tr / 8) * 2;
      const pairs = bl.map(b => { const nb = b.slice(); nb[0] = b[0] - ox + sx; nb[1] = b[1]; nb[2] = b[2] - oz + sz; return [b, nb]; });
      if (pairs.some(([, nb]) => find(nb[0], nb[1], nb[2]) >= 0 || nb[1] < 0)) continue;
      for (const [, nb] of pairs) if (nb[8] && nb[8].g) { if (!gmap.has(nb[8].g)) gmap.set(nb[8].g, gn++); nb[8] = { ...nb[8], g: gmap.get(nb[8].g) }; }
      const out = relocate(pairs, 'Pasted', true); if (out) selectKeys(out); return;
    }
    ctx.toast('No free space here to paste. Move the view and try again.');
  }
  function selectAll() { selectKeys(world.blocks.filter(b => !isLocked(b) && !(b[8] && b[8].eh)).map(b => key(b[0], b[1], b[2]))); log(`Selected ${selKeys().length} things`); }
  function nudge(code) {
    const c = Math.cos(view.yaw), s = Math.sin(view.yaw), ax = v => Math.abs(v[0]) >= Math.abs(v[1]) ? [Math.sign(v[0]), 0] : [0, Math.sign(v[1])];
    const r = ax([c, -s]), f = ax([-s, -c]);
    const d = { ArrowRight: [r[0], 0, r[1]], ArrowLeft: [-r[0], 0, -r[1]], ArrowUp: [f[0], 0, f[1]], ArrowDown: [-f[0], 0, -f[1]], PageUp: [0, 1, 0], PageDown: [0, -1, 0] }[code];
    if (d && selKeys().length) moveMany(d[0], d[1], d[2], 'Nudged');
  }
  function keysSheet() {
    const K = [['Click', 'Select a thing'], ['Shift + click', 'Add or remove from the selection'], ['Ctrl + drag (or ⬚ Box)', 'Select everything in a box'], ['Ctrl + A', 'Select everything'], ['Ctrl + C / X / V', 'Copy / cut / paste'], ['Ctrl + D', 'Duplicate'], ['Delete', 'Delete what is selected'], ['Ctrl + G / Ctrl + Shift + G', 'Group / ungroup'], ['Alt + arrows, Alt + PgUp/PgDn', 'Nudge the selection one block'], ['1 / 2 / 3', 'Move, turn or size handles'], ['R (Shift + R)', 'Turn 90° (15°)'], ['F', 'Focus on the selection'], ['V / B / P / X / T', 'Select, build, paint, erase, terrain tool'], ['W A S D, Q / E', 'Move the view, down / up'], ['Right-drag or Shift-drag', 'Pan the view'], ['Wheel or pinch', 'Zoom'], ['G', 'Show or hide the grid'], ['Ctrl + Z / Ctrl + Y', 'Undo / redo'], ['Ctrl + S', 'Save'], ['?', 'This list']];
    const dl = h('dialog', { class: 'confirm st-keys' }, h('h3', { text: '⌨️ Keyboard shortcuts' }), h('div', { class: 'st-keyl' }, ...K.flatMap(([k, d]) => [h('kbd', { text: k }), h('span', { text: d })])), h('div', { class: 'si-actions' }, h('button', { class: 'btn ghost', id: 'st-tourbtn', onclick: () => { dl.close(); startTour(true); } }, '🧭 Show me the tour'), h('button', { class: 'btn primary', onclick: () => dl.close() }, 'Done')));
    dl.addEventListener('close', () => setTimeout(() => dl.remove(), 0)); document.body.append(dl); dl.showModal();
  }
  // panel for many selected things
  // one group selected: its behaviors live on one thing (the leader) and the whole group follows it when you play
  function groupBhSec(bl, sec) {
    const g = bl[0] && bl[0][8] && bl[0][8].g; if (!g || bl.some(b => !b[8] || b[8].g !== g)) return null;
    const Z = P(), lb = bl.find(b => b[8].bh && b[8].bh.length) || bl.find(b => key(b[0], b[1], b[2]) === sel && Z.canBh(b[3])) || bl.find(b => Z.canBh(b[3]));
    if (!lb) return null;
    const k0 = key(lb[0], lb[1], lb[2]);
    const setPrL = (k, v, what) => { const nb = lb.slice(); while (nb.length < 9) nb.push(null); const pr = { ...(nb[8] || {}) }; if (v === undefined) delete pr[k]; else pr[k] = v; nb[8] = pr; replaceAt(k0, nb, what); };
    return behaviorsSec(lb, lb[8] || {}, setPrL, (t, ...kids) => sec('🔗 Group behaviors', h('small', { class: 'st-tip', text: `Set on the ${T()[lb[3]].name}; the whole group does it.` }), ...kids));
  }
  function inspMany(box, sec, swatches) {
    const bl = selBlocks(), n = bl.length, grouped = bl.some(b => b[8] && b[8].g), locked = bl.some(isLocked), hid = bl.some(b => b[8] && b[8].eh);
    const btn = (label, fn, title, id) => h('button', { class: 'st-tb', type: 'button', title: title || '', onclick: fn, ...(id ? { id } : {}) }, label);
    const rows = [
      h('div', { class: 'st-ihead' }, h('span', { class: 'st-ico', text: '🧩' }), h('div', {}, h('b', { text: `${n} things selected` }), h('small', { text: 'Shift-click to add or remove. Drag the arrows to move them all.' }))),
      sec('Color', swatches(null, i => editMany(nb => { nb[4] = i; if (nb[3] === 'kit') { while (nb.length < 8) nb.push(null); nb[8] = { ...(nb[8] || {}), cu: true }; } }, 'Painted'), 'st-mcol')),
      groupBhSec(bl, sec),
      sec('Material', h('div', { class: 'st-seg', id: 'st-mmat' }, ...MATS.map(([k, nm]) => h('button', { type: 'button', onclick: () => setPrMany('mat', k || undefined, 'Material:') }, nm)))),
      sec('Line up', h('div', { class: 'st-seg', id: 'st-align' }, btn('⇥ Same X', () => lineUp(0, 'Lined up'), 'Same left-right spot as the first one'), btn('⤓ Same Z', () => lineUp(2, 'Lined up'), 'Same front-back spot as the first one'), btn('⬍ Same height', () => lineUp(1, 'Lined up'), 'Same height as the first one')),
        h('div', { class: 'st-seg', style: 'margin-top:4px' }, btn('↔ Spread evenly', () => spread(0, 'Spread out'), 'Even spaces left to right'), btn('↕ Spread evenly', () => spread(2, 'Spread out'), 'Even spaces front to back'))),
      sec('Group', h('div', { class: 'st-seg' }, btn('🔗 Group', groupSel, 'Ctrl+G: click one to pick them all', 'st-group'), btn('⛓️‍💥 Ungroup', ungroupSel, 'Ctrl+Shift+G', 'st-ungroup')), grouped ? h('small', { class: 'st-tip', text: 'Grouped things are picked together.' }) : ''),
      sec('While building', h('div', { class: 'st-seg' }, btn(locked ? '🔓 Unlock' : '🔒 Lock', () => setPrMany('lk', locked ? undefined : true, locked ? 'Unlocked' : 'Locked'), 'Locked things can’t be clicked in the world'), btn(hid ? '👁 Show' : '🙈 Hide', () => setPrMany('eh', hid ? undefined : true, hid ? 'Showing' : 'Hid while building'), 'Hide them while you build (they still show in the game)'))),
      h('div', { class: 'st-iacts' }, btn('⟳ Turn', turnMany, 'R: a quarter turn around the middle', 'st-mturn'), btn('⧉ Duplicate', dupSel, 'Ctrl+D'), btn('📋 Copy', () => copySel(), 'Ctrl+C'), btn('◎ Focus', focusSel, 'F'), h('button', { class: 'st-tb st-danger', type: 'button', onclick: delSel, title: 'Delete' }, '🗑 Delete all')),
    ];
    box.replaceChildren(h('h3', { class: 'st-ph', text: 'Properties' }), ...rows);
  }
  function dupMany() {
    const bl = selBlocks().filter(b => b[3] !== 'spawn'); if (!bl.length) { ctx.toast('A game has one ⭐ Start.'); return; }
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const b of bl) { const E = P().ext(b); x0 = Math.min(x0, b[0]); x1 = Math.max(x1, b[0] + E.ex); y0 = Math.min(y0, b[1]); y1 = Math.max(y1, b[1] + E.ey); z0 = Math.min(z0, b[2]); z1 = Math.max(z1, b[2] + E.ez); }
    const gmap = new Map(); let gn = newGroupId();
    for (const [dx, dy, dz] of [[x1 - x0, 0, 0], [0, 0, z1 - z0], [x0 - x1, 0, 0], [0, 0, z0 - z1], [0, y1 - y0, 0]]) {
      const pairs = bl.map(b => { const nb = b.slice(); nb[0] += dx; nb[1] += dy; nb[2] += dz; return [b, nb]; });
      if (pairs.some(([, nb]) => find(nb[0], nb[1], nb[2]) >= 0)) continue;
      for (const [, nb] of pairs) if (nb[8] && nb[8].g) { if (!gmap.has(nb[8].g)) gmap.set(nb[8].g, gn++); nb[8] = { ...nb[8], g: gmap.get(nb[8].g) }; }
      const out = relocate(pairs, 'Copied', true); if (out) selectKeys(out); return;
    }
    ctx.toast('No free space next to them.');
  }
  // ---------- terrain: shape the ground with a brush (columns of grass, dirt, sand, stone or snow blocks) ----------
  const TERR = ['grass', 'dirt', 'sand', 'stone', 'snow', 'forest', 'path', 'ice', 'magic', 'red rock'];
  const TERRL = { grass: '🌿 Grass', dirt: '🟤 Dirt', sand: '🏖️ Sand', stone: '🪨 Stone', snow: '❄️ Snow', forest: '🌲 Forest', path: '🥾 Path', ice: '🧊 Ice', magic: '🔮 Magic', 'red rock': '🏜️ Red rock' };
  const TB = { mode: 'raise', size: 3, mat: 'grass', n: 0 };
  // old block hills (columns of 1×1×1 ground blocks) can be turned into smooth ground
  const isTerr = b => TERR.includes(b[3]) && (!Array.isArray(b[7]) || b[7].every(n => n === 1));
  const TRAD = [1.5, 2.5, 4, 6, 9];
  let twMesh = null;
  function drawTerrain() {
    if (!scene) return; if (trMesh) { scene.remove(trMesh); trMesh.geometry.dispose(); trMesh = null; }
    if (twMesh) { scene.remove(twMesh); twMesh.geometry.dispose(); twMesh = null; }
    if (TRD && TRD.m.some(v => v)) { trMesh = P().terrainMesh(THREE, TRD, cache); scene.add(trMesh); twMesh = P().terrainWater(THREE, TRD, cache); if (twMesh) { twMesh.raycast = () => {}; scene.add(twMesh); } }
  }
  // water over the smooth ground: one undo step
  function setWater(wl) {
    if (!TRD || !TRD.m.some(v => v)) { ctx.toast('Shape some ground first, then add water.'); insp(); return; }
    change(() => { TRD.wl = wl; world.terrain = P().packTerrain(TRD); drawTerrain(); });
    log(wl ? `Water level ${wl / 4}` : 'Water removed');
  }
  // grow or shrink the smooth ground around its middle (one change step; shrinking cuts off the edges)
  async function setGroundSize(n) {
    TB.n = n; if (!TRD || TRD.n === n) return;
    if (n < TRD.n) { const D = TRD, off = (D.n - n) / 2; let lost = 0; for (let j = 0; j < D.n; j++) for (let i = 0; i < D.n; i++) if ((i < off || j < off || i >= off + n || j >= off + n) && D.m[j * D.n + i]) lost++;
      if (lost && !(await ctx.ask('Make the ground smaller? Hills near the edges will be cut off. (Ctrl+Z brings them back.)'))) { TB.n = D.n; insp(); return; } }
    change(() => { const D = TRD, cx = D.x0 + (D.n - 1) / 2, cz = D.z0 + (D.n - 1) / 2, N = newTerrain(cx, cz, n), dx = D.x0 - N.x0, dz = D.z0 - N.z0;
      for (let j = 0; j < D.n; j++) for (let i = 0; i < D.n; i++) { const I = i + dx, J = j + dz; if (I < 0 || J < 0 || I >= n || J >= n) continue; N.h[J * n + I] = D.h[j * D.n + i]; N.m[J * n + I] = D.m[j * D.n + i]; }
      if (D.wl) N.wl = D.wl; TRD = N; world.terrain = P().packTerrain(TRD); drawTerrain(); });
    log(n > 97 ? 'Ground is big now (192 across)' : 'Ground is normal size (96 across)'); insp();
  }
  function newTerrain(x, z, n = TB.n || P().TN) { return { n, x0: Math.round(x) - (n - 1) / 2, z0: Math.round(z) - (n - 1) / 2, h: new Array(n * n).fill(0), m: new Array(n * n).fill(0) }; }
  let stroke = null;
  function terrBrush(p) {
    if (!p) return; const pt = p.pt || (p.on ? { x: p.on[0], z: p.on[2] } : { x: p.place[0], z: p.place[2] });
    if (!TRD) TRD = newTerrain(pt.x, pt.z);
    const D = TRD, n = D.n, R = TRAD[TB.size - 1], mat = TERR.indexOf(TB.mat) + 1, Z = P();
    const ci = pt.x - D.x0 + 0.5, cj = pt.z - D.z0 + 0.5;
    if (ci < 0 || cj < 0 || ci > n - 1 || cj > n - 1) { if (!stroke || !stroke.warned) ctx.toast('Smooth ground is 96 × 96 blocks; that spot is outside it.'); if (stroke) stroke.warned = true; return; }
    const here = Z.terrainAt(D, pt.x, pt.z);
    if (stroke && TB.mode === 'flatten' && stroke.flat == null) stroke.flat = here == null ? 0 : Math.round((here - 0.01) * 4);
    let n0 = 0; const H = D.h, M = D.m, old = TB.mode === 'smooth' ? H.slice() : null;
    for (let j = Math.max(0, Math.floor(cj - R - 1)); j <= Math.min(n - 1, Math.ceil(cj + R + 1)); j++) for (let i = Math.max(0, Math.floor(ci - R - 1)); i <= Math.min(n - 1, Math.ceil(ci + R + 1)); i++) {
      const d = Math.hypot(i - ci, j - cj), k = j * n + i; if (d > R + 1) continue;
      const w = d >= R ? 0 : 0.5 * (1 + Math.cos(Math.PI * d / R)), h0 = H[k], m0 = M[k];
      if (TB.mode === 'paint') { if (w > 0.15 && M[k] && M[k] !== mat) M[k] = mat; }
      else {
        if (!M[k] && TB.mode !== 'lower') M[k] = mat;
        if (TB.mode === 'raise') H[k] = Math.min(Z.THMAX, H[k] + Math.round(w * 4));
        else if (TB.mode === 'lower') H[k] = Math.max(0, H[k] - Math.round(w * 4));
        else if (TB.mode === 'flatten') H[k] = Math.round(H[k] + (stroke.flat - H[k]) * Math.min(1, w * 1.5));
        else if (TB.mode === 'smooth' && w > 0) { let sm = 0, c = 0; for (const [a, b2] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ii = i + a, jj = j + b2; if (ii < 0 || jj < 0 || ii >= n || jj >= n) continue; sm += old[jj * n + ii]; c++; } H[k] = Math.round(H[k] + (sm / c - H[k]) * w * 0.8); }
      }
      if (H[k] !== h0 || M[k] !== m0) n0++;
    }
    if (!n0) return;
    world.terrain = Z.packTerrain(D) || undefined; if (!world.terrain) { delete world.terrain; TRD = null; }
    drawTerrain(); dirty = true; count(); autosave(); if (stroke) stroke.n += n0;
  }
  function strokeStart(p) { stroke = { before: snap(), n: 0, flat: null, t: performance.now() }; terrBrush(p); }
  function strokeEnd() {
    if (!stroke) return; const s = stroke; stroke = null;
    if (s.n) { undo.push(s.before); if (undo.length > 60) undo.shift(); redo = []; count(); hierSoon(); log(`Terrain: ${{ raise: 'raised', lower: 'lowered', flatten: 'flattened', smooth: 'smoothed', paint: 'painted' }[TB.mode]} the ground`); }
  }
  // turn old block hills into smooth ground (one undo step)
  function blocksToSmooth() {
    const cols = new Map(); for (const b of world.blocks) if (isTerr(b) && b[1] >= 0) { const k = b[0] + ',' + b[2], c = cols.get(k); if (!c || b[1] + 1 > c.h) cols.set(k, { x: b[0], z: b[2], h: b[1] + 1, t: b[3] }); }
    if (!cols.size) return;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const c of cols.values()) { x0 = Math.min(x0, c.x); x1 = Math.max(x1, c.x); z0 = Math.min(z0, c.z); z1 = Math.max(z1, c.z); }
    const D = TRD || newTerrain((x0 + x1) / 2, (z0 + z1) / 2), n = D.n; let moved = 0;
    change(() => {
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        // a corner touches four columns: its height is their average, its ground the tallest one's
        const vx = D.x0 + i - 0.5, vz = D.z0 + j - 0.5; let sm = 0, cnt = 0, top = null;
        for (const [a, b2] of [[0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]]) { const c = cols.get((vx + a) + ',' + (vz + b2)); sm += c ? c.h : 0; cnt++; if (c && (!top || c.h > top.h)) top = c; }
        if (!top) continue; const k = j * n + i; D.h[k] = Math.max(D.h[k], Math.min(P().THMAX, Math.round(sm / cnt * 4))); D.m[k] = TERR.indexOf(top.t) + 1;
      }
      const keep = []; for (const b of world.blocks) { const ix = b[0] - D.x0 + 0.5, iz = b[2] - D.z0 + 0.5; if (isTerr(b) && b[1] >= 0 && ix >= 0 && iz >= 0 && ix < n - 1 && iz < n - 1) { delMesh(b[0], b[1], b[2]); moved++; } else keep.push(b); }
      world.blocks = keep; TRD = D; world.terrain = P().packTerrain(D); drawTerrain();
    });
    log(`Made ${moved} ground blocks into smooth ground`); ctx.toast(`✨ ${moved} blocks became smooth ground.`); refreshSel(); insp();
  }
  function clearSmooth() { if (!world.terrain) return; change(() => { delete world.terrain; TRD = null; drawTerrain(); }); log('Removed the smooth ground'); insp(); }
  function terrPanel(sec) {
    const seg = (id, list, cur, set) => h('div', { class: 'st-seg', id }, ...list.map(([k, n]) => h('button', { type: 'button', 'aria-pressed': String(cur === k), onclick: () => { set(k); insp(); } }, n)));
    const old = world.blocks.filter(b => isTerr(b) && b[1] >= 0).length;
    return [h('div', { class: 'st-ihead' }, h('span', { class: 'st-ico', text: '🏔️' }), h('div', {}, h('b', { text: 'Terrain brush' }), h('small', { text: 'Click or drag on the ground to shape smooth hills. Each drag is one undo.' }))),
      sec('Brush', seg('st-tmode', [['raise', '⬆️ Raise'], ['lower', '⬇️ Lower'], ['flatten', '▬ Flatten'], ['smooth', '〰️ Smooth'], ['paint', '🎨 Paint']], TB.mode, k => { TB.mode = k; })),
      sec('Size', seg('st-tsize', [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']], TB.size, k => { TB.size = k; })),
      sec('Ground', seg('st-tmat', TERR.map(k => [k, TERRL[k]]), TB.mat, k => { TB.mat = k; })),
      sec('Ground size', seg('st-tgsize', [[97, '🟩 Normal (96)'], [193, '🟩🟩 Big (192)']], TRD ? TRD.n : TB.n || 97, k => setGroundSize(k))),
      sec('Water level', (() => { const wl = TRD ? TRD.wl || 0 : 0, r = h('input', { type: 'range', min: '0', max: '20', step: '1', id: 'st-twater', 'aria-label': 'Water level' }), v = h('b', { text: wl ? `${wl / 4} high` : 'none' }); r.value = String(Math.round(wl / 4));
        r.addEventListener('input', () => { v.textContent = +r.value ? `${r.value} high` : 'none'; });
        r.addEventListener('change', () => setWater(+r.value * 4)); return h('div', { class: 'st-range' }, r, v); })()),
      h('p', { class: 'st-tip', text: 'Tip: drag Raise to grow a hill, Smooth to round it, Paint Snow on the top and Sand by the water. Smooth ground doesn’t count toward the 4000 things.' }),
      old ? sec('Old block hills', h('button', { class: 'btn ghost small', type: 'button', id: 'st-tconv', onclick: blocksToSmooth }, `✨ Make ${old} ground blocks smooth`)) : null,
      world.terrain ? h('button', { class: 'btn ghost small', type: 'button', id: 'st-tclear', onclick: async () => { if (await ctx.ask('Remove all the smooth ground? (Ctrl+Z brings it back.)')) clearSmooth(); } }, '🧹 Remove smooth ground') : null];
  }
  async function act(p, right, force) {
    if (linkFrom) { if (p && p.on && !right) doLink(p.on); else stopLink(); return; }
    if (!p) { if (st.tool === 'select' && !force && !clickShift) setSel(null); return; }
    const tool = right ? 'erase' : force || st.tool;
    if (tool === 'select') { const k = p.on && !isLocked(p.on) ? key(p.on[0], p.on[1], p.on[2]) : null; if (clickShift) { if (k) toggleSel(k); } else setSel(k); return; }
    if (tool === 'build' && st.type === 'bot' && !ctx.quiet) {
      const v = await ctx.askText('What does this bot say? (up to 80 letters)', botSay, 'Place bot');
      if (v == null) return; botSay = P().sayText(v) || 'Hi!';
    }
    if (tool === 'build') {
      const [x, y, z] = p.place; if (find(x, y, z) >= 0) return;
      if (world.blocks.length >= P().MAX) { ctx.toast(`A world can have up to ${P().MAX} things.`); return; }
      let b;
      change(() => {
        if (st.type === 'spawn') { const i = world.blocks.findIndex(o => o[3] === 'spawn'); if (i >= 0) { const o = world.blocks[i]; world.blocks.splice(i, 1); delMesh(o[0], o[1], o[2]); } }
        b = P().clean({ blocks: [[x, y, z, st.type, st.color, st.rot, st.type === 'bot' ? botSay : null, st.size, st.type === 'kit' ? { kid: st.kid || 0 } : null]] }).blocks[0]; world.blocks.push(b); addMesh(b);
      });
      log(`Placed ${nameOf(b)} (${x}, ${y}, ${z})`);
    } else if (p.on) {
      if (isLocked(p.on)) { ctx.toast('That is locked 🔒. Unlock it in Properties first.'); return; }
      const [x, y, z] = p.on, i = find(x, y, z); if (i < 0) return;
      if (tool === 'erase') { const name = T()[world.blocks[i][3]].name; change(() => { world.blocks.splice(i, 1); delMesh(x, y, z); }); if (sel === key(x, y, z)) sel = null; log(`Erased ${name} (${x}, ${y}, ${z})`); refreshSel(); insp(); }
      else if (tool === 'paint') { const o = world.blocks[i], kit = o[3] === 'kit'; if (o[4] === st.color && (!kit || (o[8] && o[8].cu))) return; const nb = o.slice(); nb[4] = st.color; if (kit) { while (nb.length < 8) nb.push(null); nb[8] = { ...(o[8] || {}), cu: true }; } replaceAt(key(x, y, z), nb, 'Painted'); }
    }
  }
  function dupSel() {
    if (multi.size) return dupMany();
    const b = selBlock(); if (!b) return;
    if (b[3] === 'spawn') { ctx.toast('A game has one ⭐ Start.'); return; }
    if (world.blocks.length >= P().MAX) { ctx.toast(`A world can have up to ${P().MAX} things.`); return; }
    const E = P().ext(b), tries = [[E.ex, 0, 0], [0, 0, E.ez], [-E.ex, 0, 0], [0, 0, -E.ez], [0, E.ey, 0]];
    for (const [dx, dy, dz] of tries) {
      const nb = b.slice(); nb[0] += dx; nb[1] += dy; nb[2] += dz;
      if (find(nb[0], nb[1], nb[2]) >= 0) continue;
      const c = P().clean({ blocks: [nb] }).blocks[0]; if (!c) continue;
      change(() => { world.blocks.push(c); addMesh(c); });
      log(`Copied ${T()[c[3]].name} to (${c[0]}, ${c[1]}, ${c[2]})`); setSel(key(c[0], c[1], c[2])); return;
    }
    ctx.toast('No free space next to it.');
  }
  function delSel() {
    const many = selBlocks(); if (many.length > 1) { change(() => { for (const o of many) { world.blocks.splice(find(o[0], o[1], o[2]), 1); delMesh(o[0], o[1], o[2]); } }); log(`Deleted ${many.length} things`); setSel(null); return; }
    const b = selBlock(); if (!b) return; const i = find(b[0], b[1], b[2]);
    change(() => { world.blocks.splice(i, 1); delMesh(b[0], b[1], b[2]); });
    log(`Deleted ${T()[b[3]].name} (${b[0]}, ${b[1]}, ${b[2]})`); setSel(null);
  }
  // where "Play from here" starts: on top of the selected thing, or on the ground the camera looks at
  function herePoint() {
    const b = selBlock(), Z = P();
    if (b && b[3] !== 'spawn') { const E = Z.ext(b); return [E.cx, b[1] + E.ey + 0.05, E.cz]; }
    const x = Math.round(view.tx), z = Math.round(view.tz); let top = null;
    for (const o of world.blocks) { const T0 = T()[o[3]]; if (!T0 || !T0.solid) continue; const E = Z.ext(o); if (Math.abs(E.cx - x) <= E.ex / 2 && Math.abs(E.cz - z) <= E.ez / 2) top = Math.max(top == null ? -1e9 : top, o[1] + E.ey); }
    return [x, (top == null ? Math.max(0, view.ty) : top) + 0.05, z];
  }
  function focusSel() {
    const many = selBlocks(); if (many.length > 1) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; for (const o of many) { const E = P().ext(o); x0 = Math.min(x0, o[0] - 0.5); x1 = Math.max(x1, o[0] - 0.5 + E.ex); y0 = Math.min(y0, o[1]); y1 = Math.max(y1, o[1] + E.ey); z0 = Math.min(z0, o[2] - 0.5); z1 = Math.max(z1, o[2] - 0.5 + E.ez); } view.tx = (x0 + x1) / 2; view.ty = (y0 + y1) / 2; view.tz = (z0 + z1) / 2; view.dist = Math.max(8, Math.min(120, Math.max(x1 - x0, y1 - y0, z1 - z0) * 1.8)); return; }
    const b = selBlock();
    if (!b) { const sp = world.blocks.find(o => o[3] === 'spawn'); view.tx = sp ? sp[0] : 0; view.ty = 0; view.tz = sp ? sp[2] : 0; view.dist = 26; return; }
    const E = P().ext(b); view.tx = E.cx; view.ty = b[1] + E.ey / 2; view.tz = E.cz; view.dist = Math.max(7, Math.max(E.ex, E.ey, E.ez) * 3.2);
  }
  function toggleGrid() { st.grid = !st.grid; if (grid) grid.visible = st.grid; tools(); }
  function setView(v) {
    if (v === 'top') { view.pitch = 1.54; } else if (v === 'front') { view.yaw = 0; view.pitch = 0.1; } else { view.yaw = 0.8; view.pitch = 0.75; }
    tools();
  }
  const snap = () => JSON.stringify(world.terrain ? { b: world.blocks, t: world.terrain } : world.blocks);
  function reload(x) { const blocks = Array.isArray(x) ? x : x.b; if (Array.isArray(x)) delete world.terrain; else world.terrain = x.t; TRD = P().terrainData(world.terrain); drawTerrain(); world.blocks = blocks; for (const k of [...meshes.keys()]) scene.remove(meshes.get(k)); meshes.clear(); for (const b of world.blocks) addMesh(b); dirty = true; count(); autosave(); refreshSel(); insp(); hierSoon(); }
  function doUndo() { if (!undo.length) { log('Nothing to undo.'); return; } redo.push(snap()); reload(JSON.parse(undo.pop())); log('Undo'); }
  function doRedo() { if (!redo.length) { log('Nothing to redo.'); return; } undo.push(snap()); reload(JSON.parse(redo.pop())); log('Redo'); }
  function count() { const c = $('#st-count'); if (c) c.textContent = String(world.blocks.length); const u = $('#st-undo'), r = $('#st-redo'); if (u) u.disabled = !undo.length; if (r) r.disabled = !redo.length; }
  function loop() {
    cancelAnimationFrame(raf);
    let tPrev = performance.now(), tAll = 0;
    const step = () => {
      if ($('#v-studio').hidden) { raf = 0; return; }
      const now = performance.now(), dt = Math.min(0.05, (now - tPrev) / 1000); tPrev = now;
      if (!player && !$('#st-edit').hidden && scene) {
        tAll += dt; const fxs = []; for (const me of meshes.values()) if (me.userData.fxs) fxs.push(...me.userData.fxs);
        P().tick(dt, tAll, scene, cache, fxs, { position: { x: view.tx, y: view.ty + 8, z: view.tz } });
        const cv = ren.domElement, w = cv.clientWidth, h = cv.clientHeight;
        if (w && h && (cv.width !== Math.round(w * ren.getPixelRatio()) || cv.height !== Math.round(h * ren.getPixelRatio()))) { ren.setSize(w, h, false); cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix(); }
        const { yaw, pitch, dist, tx, ty, tz } = view;
        cam.position.set(tx + Math.sin(yaw) * Math.cos(pitch) * dist, ty + Math.sin(pitch) * dist, tz + Math.cos(yaw) * Math.cos(pitch) * dist); cam.lookAt(tx, ty, tz);
        if (gizmo.visible) { const s = Math.max(0.5, cam.position.distanceTo(gizmo.position) * (tpBig ? 0.14 : 0.09)); gizmo.scale.setScalar(s); if (st.gizmo === 'size') { const b = preview ? preview.userData.block : selBlock(); if (b) { const E = P().ext(b); gz.size.position.set(E.ex / 2 / s, E.ey / 2 / s, E.ez / 2 / s); } } }
        // fog starts past the camera's target, so pulling back to see the whole world doesn't wash it out
        const f0 = scene.userData.fog0; if (f0 && scene.fog) { scene.fog.near = f0[0] + view.dist * 0.9; scene.fog.far = f0[1] + view.dist * 1.2; }
        ren.render(scene, cam);
        if (gizmo.visible || selBox.visible || multi.size) { ren.autoClear = false; ren.clearDepth(); ren.render(gscene, cam); ren.autoClear = true; }
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  // ---------- panels ----------
  const h = (...a) => ctx.h(...a);
  function setTool(k) { st.tool = k; if (ghost) ghost.visible = false; if (ghostM) ghostM.visible = false; refreshSel(); tools(); insp(); }
  function setGizmo(k) { st.gizmo = k; if (st.tool !== 'select') st.tool = 'select'; refreshSel(); tools(); }
  function choose(k) {
    if (typeof k === 'string' && k.startsWith('kit:')) return chooseKit(+k.slice(4));
    pushRecent(k);
    const TT = T()[k], was = T()[st.type];
    st.type = k; st.tool = 'build'; st.color = defColor(k);
    if (TT.def) st.size = TT.def.slice(); else if (was && was.def) st.size = [1, 1, 1];
    ghostKey = ''; refreshSel(); tools(); insp();
  }
  function tools() {
    // icon + word; on narrow screens the view and handle buttons show just the icon (the word stays as the tooltip)
    const il = l => { const m = /^(\S+) (.+)$/.exec(l); return m ? [h('span', { class: 'st-ic', text: m[1] }), h('span', { class: 'st-lb', text: ' ' + m[2] })] : [l]; };
    const tb = (on, label, title, fn, extra) => h('button', { class: 'st-tb', type: 'button', 'aria-pressed': String(!!on), title, onclick: fn, ...(extra || {}) }, ...il(label));
    $('#st-tools').replaceChildren(...[['select', '🖱️ Select', 'Select and change things (V)'], ['build', '🧱 Build', 'Place things (B)'], ['paint', '🎨 Paint', 'Paint things (P)'], ['erase', '🧽 Erase', 'Erase things (X or right-click)'], ['terrain', '🏔️ Terrain', 'Shape the ground: hills, valleys, beaches (T)']].map(([k, t, ti]) => tb(st.tool === k, t, ti, () => setTool(k), { 'data-tool': k })),
      tb(st.brush, '✏️ Draw', 'Draw mode: drag on the world to build, paint or erase many in one go. Right-drag still turns the camera.', () => setBrush(!st.brush), { id: 'st-brushbtn', class: 'st-tb st-brushbtn' }));
    const ed = $('#st-edit'); ed.dataset.tool = st.tool; ed.classList.toggle('st-drawing', !!st.brush && /^(build|paint|erase)$/.test(st.tool));
    $('#st-gizmo').replaceChildren(...[['move', '✥ Move', 'Move handles (1)'], ['rot', '⟳ Turn', 'Turn handle (2)'], ['size', '⤡ Size', 'Size handles (3)']].map(([k, t, ti]) => tb(st.tool === 'select' && st.gizmo === k, t, ti, () => setGizmo(k))));
    $('#st-views').replaceChildren(tb(false, '◩ Angle', 'Angled view', () => setView('angle')), tb(false, '⬒ Top', 'Look from above', () => setView('top')), tb(false, '▭ Front', 'Look from the front', () => setView('front')), tb(false, '◎ Focus', 'Look at the selected thing (F)', focusSel), tb(st.grid, '▦ Grid', 'Show the grid (G)', toggleGrid), tb(st.boxMode, '⬚ Box', 'Drag to select many things (or Ctrl+drag)', () => { st.boxMode = !st.boxMode; if (st.tool !== 'select') setTool('select'); else tools(); }, { id: 'st-boxbtn' }), tb(false, '⌨️', 'Keyboard shortcuts (?)', keysSheet, { 'aria-label': 'Keyboard shortcuts', id: 'st-keysbtn' }));
    const GT = P().GAME_TYPES[world.game.type]; $('#st-gtype').textContent = `${GT.icon} ${GT.name}`;
    lib(); count();
  }
  // ---- asset library: categories, search, thumbnails, click or drag to place ----
  let libSig = '';
  function lib() {
    const TT = T(), q = st.q.trim().toLowerCase(), box = $('#st-types');
    drawRecent();
    $('#st-cats').replaceChildren(...[['all', 'All'], ['kit', '🧩 30,000 Blocks'], ...P().GROUPS].map(([g, gn]) => h('button', { class: 'st-cat' + (g === 'kit' ? ' st-catkit' : ''), type: 'button', 'aria-pressed': String(st.cat === g), 'data-cat': g, onclick: () => { st.cat = g; lib(); } }, gn)));
    if (st.cat === 'kit') { libSig = ''; kitView(box); return; }
    if (box.dataset.kit) { delete box.dataset.kit; box.classList.remove('st-kitmode'); box.onscroll = null; libSig = ''; }
    const ko = q && window.ZanyEcho && window.ZanyEcho.koTypes ? window.ZanyEcho.koTypes(q, TT) : [];
    const keys = Object.keys(TT).filter(k => !TT[k].hide && (st.cat === 'all' || q || (TT[k].group || 'blocks') === st.cat) && (!q || ko.includes(k) || (TT[k].name + ' ' + (TT[k].tags || '') + ' ' + k).toLowerCase().includes(q)));
    const kn = q && ZK() ? ZK().find(q).ids.length : 0;
    const sig = keys.join() + '|' + thumbs.size + '|' + kn;
    if (sig === libSig) { for (const el of box.querySelectorAll('.st-type')) el.setAttribute('aria-pressed', String(el.dataset.t === st.type && st.tool === 'build')); return; }
    libSig = sig;
    const more = kn ? [h('button', { class: 'st-kmore', type: 'button', id: 'st-kmore', onclick: () => { st.cat = 'kit'; KIT.show = 'all'; lib(); } }, `🧩 ${kn.toLocaleString('en-US')} Block Kit blocks match “${st.q.trim()}” →`)] : [];
    box.replaceChildren(...(keys.length ? keys.map(k => {
      const src = thumbs.get(k), btn = h('button', { class: 'st-type', type: 'button', draggable: 'true', 'data-t': k, 'aria-pressed': String(st.type === k && st.tool === 'build'), title: TT[k].name + ' — click, then click the world (or drag it in)', onclick: () => choose(k) },
        src ? h('img', { src, alt: '', width: '64', height: '64' }) : h('span', { class: 'st-ico', 'aria-hidden': 'true', text: TT[k].icon }), h('small', { text: TT[k].name }));
      btn.addEventListener('dragstart', e => { dragType = k; e.dataTransfer.setData('text/plain', k); e.dataTransfer.effectAllowed = 'copy'; });
      btn.addEventListener('dragend', () => { dragType = null; if (ghostM) ghostM.visible = false; if (ghost) ghost.visible = false; });
      return btn;
    }) : more.length ? [] : [h('p', { class: 'st-empty', text: 'Nothing found. Try another word.' })]), ...more);
  }
  // ---- Block Kit: 30,000 blocks (blockkit.js) to filter, sort and favorite; the grid only makes the cells you can see ----
  const KF = 'zany.kit.fav', KR = 'zany.kit.recent', KU = 'zany.kit.uses';
  const kload = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch { return d; } };
  const ZK = () => window.ZanyKit;
  const KIT = { fam: '', m: -1, p: -1, v: -1, sort: 'pop', show: 'all', list: null, sig: '',
    fav: new Set((Array.isArray(kload(KF, [])) ? kload(KF, []) : []).filter(Number.isInteger)), rec: (Array.isArray(kload(KR, [])) ? kload(KR, []) : []).filter(Number.isInteger), uses: (o => o && typeof o === 'object' && !Array.isArray(o) ? o : {})(kload(KU, {})) };
  const kitName = (id, ko) => ZK() ? ZK().name(id || 0, ko) : 'Block Kit';
  const nameOf = b => !b ? '' : b[3] === 'kit' ? kitName(b[8] && b[8].kid) : (T()[b[3]] || {}).name || b[3];
  function kitSave() { try { localStorage.setItem(KF, JSON.stringify([...KIT.fav].slice(-500))); localStorage.setItem(KR, JSON.stringify(KIT.rec.slice(0, 40))); localStorage.setItem(KU, JSON.stringify(KIT.uses)); } catch {} }
  function chooseKit(id) {
    const K = ZK(); if (!K || !K.ok(id)) return;
    KIT.rec = [id, ...KIT.rec.filter(x => x !== id)].slice(0, 40); KIT.uses[id] = Math.min(99, (KIT.uses[id] || 0) + 1);
    const ks = Object.keys(KIT.uses); if (ks.length > 300) ks.sort((a, b) => KIT.uses[a] - KIT.uses[b]).slice(0, ks.length - 300).forEach(k => delete KIT.uses[k]);
    kitSave(); pushRecent('kit:' + id);
    st.type = 'kit'; st.kid = id; st.tool = 'build'; st.color = 3; st.size = K.def(id).slice();
    ghostKey = ''; refreshSel(); tools(); insp();
  }
  function toggleFav(id) { if (KIT.fav.has(id)) KIT.fav.delete(id); else KIT.fav.add(id); kitSave(); for (const el of document.querySelectorAll(`.st-kfav[data-k="${id}"]`)) { el.textContent = KIT.fav.has(id) ? '★' : '☆'; el.setAttribute('aria-pressed', String(KIT.fav.has(id))); } const f = $('#st-kshow-fav'); if (f) f.textContent = `★ Favorites (${KIT.fav.size})`; if (KIT.show === 'fav') { KIT.sig = ''; lib(); } }
  function kitList() {
    const K = ZK(); if (!K) return [];
    const sig = [st.q, KIT.fam, KIT.m, KIT.p, KIT.v, KIT.sort, KIT.show, KIT.show === 'fav' ? [...KIT.fav].join() : KIT.show === 'rec' ? KIT.rec.join() : ''].join('|');
    if (sig === KIT.sig && KIT.list) return KIT.list;
    const r = K.find(st.q, { fam: KIT.fam, m: KIT.m, p: KIT.p, v: KIT.v });
    let ids;
    if (KIT.show === 'rec') { const ok = new Set(r.ids); ids = KIT.rec.filter(i => ok.has(i)); }
    else ids = K.sort(KIT.show === 'fav' ? Array.from(r.ids).filter(i => KIT.fav.has(i)) : r.ids, KIT.sort, KIT.uses);
    KIT.sig = sig; KIT.list = ids; return ids;
  }
  function kitHead() {
    const K = ZK(), n = KIT.list ? KIT.list.length : 0, again = () => { KIT.sig = ''; lib(); };
    const sel = (id, label, opts, cur, set) => { const s = h('select', { id, class: 'st-ksel', 'aria-label': label, title: label }, ...opts.map(([v, t]) => { const o = h('option', { value: String(v), text: t }); if (String(v) === String(cur)) o.selected = true; return o; })); s.addEventListener('change', () => { set(s.value); again(); }); return s; };
    return h('div', { class: 'st-khead' },
      h('div', { class: 'st-kfams', role: 'group', 'aria-label': 'Shape groups' }, ...[['', 'All shapes'], ...K.FAMS.map(f => [f[0], f[1]])].map(([k, t]) => h('button', { type: 'button', class: 'st-cat', 'data-fam': k, 'aria-pressed': String(KIT.fam === k), onclick: () => { KIT.fam = k; again(); } }, t))),
      h('div', { class: 'st-kpals', role: 'group', 'aria-label': 'Color themes' }, h('button', { type: 'button', class: 'st-kpal st-kany', title: 'Any colors', 'aria-label': 'Any colors', 'aria-pressed': String(KIT.p < 0), onclick: () => { KIT.p = -1; again(); } }, '✱'),
        ...K.PALS.map((p, i) => h('button', { type: 'button', class: 'st-kpal', 'data-pal': p[0], title: `${p[1]} · ${p[2]}`, 'aria-label': p[1] + ' colors', 'aria-pressed': String(KIT.p === i), style: `background:linear-gradient(135deg,${p[4]} 55%,${p[5]} 55%)`, onclick: () => { KIT.p = KIT.p === i ? -1 : i; again(); } }))),
      h('div', { class: 'st-ksels' },
        sel('st-kmat', 'Material', [[-1, '🧱 Any material'], ...K.MATS.map((m, i) => [i, m[1]])], KIT.m, v => { KIT.m = +v; }),
        sel('st-kvar', 'Style', [[-1, '✨ Any style'], ...K.VARS.map((v, i) => [i, v[1] || 'Plain'])], KIT.v, v => { KIT.v = +v; }),
        sel('st-ksort', 'Sort by', [['pop', '⭐ Popular'], ['new', '🆕 Newest'], ['az', '🔤 A to Z'], ['size', '📏 Size'], ['color', '🌈 Color']], KIT.sort, v => { KIT.sort = v; })),
      h('div', { class: 'st-kshow' }, ...[['all', '🧩 All'], ['fav', `★ Favorites (${KIT.fav.size})`], ['rec', '🕘 Recent']].map(([k, t]) => h('button', { type: 'button', class: 'st-cat', id: 'st-kshow-' + k, 'aria-pressed': String(KIT.show === k), onclick: () => { KIT.show = k; again(); } }, t)),
        h('small', { class: 'st-kcount', id: 'st-kcount', text: `${n.toLocaleString('en-US')} of ${K.N.toLocaleString('en-US')}` })));
  }
  function kitView(box) {
    const K = ZK();
    if (!K) { box.replaceChildren(h('p', { class: 'st-empty', text: 'The Block Kit is still loading…' })); return; }
    const sig0 = KIT.sig, ids = kitList(), fresh = box.dataset.kit !== '1';
    box.classList.add('st-kitmode'); box.dataset.kit = '1';
    let grid = $('#st-kgrid');
    if (fresh || !grid) { grid = h('div', { class: 'st-kgrid', id: 'st-kgrid', role: 'list' }); box.replaceChildren(kitHead(), grid); box.onscroll = () => kitDraw(); box.scrollTop = 0; if (!box._ro && window.ResizeObserver) { box._ro = new ResizeObserver(() => kitDraw()); box._ro.observe(box); } }
    else { box.querySelector('.st-khead').replaceWith(kitHead()); if (sig0 !== KIT.sig) { grid.replaceChildren(); box.scrollTop = 0; } }
    grid.querySelector('.st-empty') && grid.replaceChildren();
    if (!ids.length) grid.append(h('p', { class: 'st-empty', text: KIT.show === 'fav' ? 'No favorites yet. Tap ☆ on a block to keep it here.' : KIT.show === 'rec' ? 'Blocks you use show up here.' : 'No blocks match. Try another word or filter.' }));
    kitDraw();
  }
  const KH = 98, KW = 76, KG = 6;
  function kitDraw() {
    const box = $('#st-types'), grid = $('#st-kgrid'); if (!grid || !KIT.list || box.dataset.kit !== '1') return;
    const list = KIT.list, W = grid.clientWidth || Math.max(150, box.clientWidth - 16), cols = Math.max(2, Math.floor((W + KG) / (KW + KG))), cw = (W - (cols - 1) * KG) / cols, n = list.length, rows = Math.ceil(n / cols);
    grid.style.height = Math.max(rows * KH, n ? 0 : 60) + 'px';
    const top = box.scrollTop - grid.offsetTop, r0 = Math.max(0, Math.floor(top / KH) - 1), r1 = Math.min(rows, Math.ceil((top + (box.clientHeight || 500)) / KH) + 1), want = new Map();
    for (let r = r0; r < r1; r++) for (let c = 0; c < cols; c++) { const i = r * cols + c; if (i >= n) break; want.set(list[i], [c * (cw + KG), r * KH]); }
    const have = new Map();
    for (const el of [...grid.querySelectorAll('.st-kcell')]) { const id = +el.dataset.k; if (want.has(id) && !have.has(id)) have.set(id, el); else el.remove(); }
    for (const [id, [x, y]] of want) {
      let el = have.get(id); if (!el) { el = kitCell(id); grid.append(el); }
      el.style.transform = `translate(${x}px,${y}px)`; el.style.width = cw + 'px';
      el.setAttribute('aria-pressed', String(st.tool === 'build' && st.type === 'kit' && st.kid === id));
    }
    kitThumbsFor([...want.keys()]);
  }
  function kitCell(id) {
    const I = ZK().info(id), src = kthumbs.get(id);
    const el = h('button', { class: 'st-type st-kcell', type: 'button', draggable: 'true', role: 'listitem', 'data-k': String(id), title: `${I.name} · ${I.ko} (#${id}) — click, then click the world`, onclick: () => chooseKit(id) },
      src ? h('img', { src, alt: '', width: '56', height: '56' }) : h('span', { class: 'st-kph', 'aria-hidden': 'true', style: `background:linear-gradient(135deg,${I.c1} 55%,${I.c2} 55%)` }),
      h('small', { text: I.name }),
      h('span', { class: 'st-kfav', role: 'button', tabindex: '-1', 'data-k': String(id), 'aria-label': 'Favorite', 'aria-pressed': String(KIT.fav.has(id)), onclick: e => { e.stopPropagation(); toggleFav(id); } }, KIT.fav.has(id) ? '★' : '☆'));
    el.addEventListener('dragstart', e => { dragType = 'kit:' + id; e.dataTransfer.setData('text/plain', dragType); e.dataTransfer.effectAllowed = 'copy'; });
    el.addEventListener('dragend', () => { dragType = null; if (ghostM) ghostM.visible = false; if (ghost) ghost.visible = false; });
    return el;
  }
  // kit pictures: drawn when a cell comes into view (a few per frame), kept for the last 900 blocks
  const kthumbs = new Map(); let kq = [], kBusy = false, kRen = null, kScene = null, kCam = null; const kc = {}, kg = {};
  function kitThumbsFor(ids, extra) { if (!THREE) return; const need = ids.filter(id => !kthumbs.has(id)); kq = extra ? kq.concat(need.filter(i => !kq.includes(i))) : need.concat(kq.filter(i => !need.includes(i)).slice(0, 12)); if (kq.length && !kBusy) { kBusy = true; requestAnimationFrame(kitPump); } }
  function kitPump() {
    try {
      if (!kRen) {
        const cv = document.createElement('canvas'); cv.width = cv.height = 112;
        kRen = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true }); kRen.setPixelRatio(1); kRen.setSize(112, 112, false);
        kScene = new THREE.Scene(); P().lights(THREE, kScene, 'day', { dome: false }); kScene.background = null; kScene.fog = null; kCam = new THREE.PerspectiveCamera(30, 1, 0.05, 500);
      }
      const t0 = performance.now(), dir = new THREE.Vector3(1, 0.8, 1.35).normalize();
      while (kq.length && performance.now() - t0 < 14) {
        const id = kq.shift(); if (kthumbs.has(id)) continue;
        const D = ZK().def(id), me = P().makeBlock(THREE, [0, 0, 0, 'kit', 3, 0, null, D.some(v => v > 1) ? D.slice() : null, { kid: id }], kc, kg, false); kScene.add(me);
        const bb = new THREE.Box3().setFromObject(me), ctr = bb.getCenter(new THREE.Vector3()), rad = Math.max(0.3, bb.getSize(new THREE.Vector3()).length() / 2);
        kCam.position.copy(ctr).addScaledVector(dir, rad / Math.sin(15 * Math.PI / 180) * 0.92); kCam.lookAt(ctr);
        kRen.render(kScene, kCam); kScene.remove(me);
        const url = kRen.domElement.toDataURL('image/png'); kthumbs.set(id, url); if (kthumbs.size > 900) kthumbs.delete(kthumbs.keys().next().value);
        for (const ph of document.querySelectorAll(`.st-kcell[data-k="${id}"] .st-kph, [data-kthumb="${id}"]`)) ph.replaceWith(h('img', { src: url, alt: '', width: ph.dataset.kthumb ? ph.getAttribute('width') || '40' : '56', height: ph.dataset.kthumb ? ph.getAttribute('height') || '40' : '56' }));
      }
    } catch (e) { kq = []; log('Couldn’t draw Block Kit pictures: ' + (e && e.message || e), 'warn'); }
    if (kq.length) requestAnimationFrame(kitPump); else kBusy = false;
  }
  // a kit picture (or a placeholder that turns into one when it's drawn)
  function kitImg(id, size) { const src = kthumbs.get(id); if (src) return h('img', { src, alt: '', width: String(size), height: String(size) }); const I = ZK() ? ZK().info(id) : null; kitThumbsFor([id], true); return h('span', { class: 'st-kph st-kph-s', 'data-kthumb': String(id), width: String(size), height: String(size), style: `width:${size}px;height:${size}px;` + (I ? `background:linear-gradient(135deg,${I.c1} 55%,${I.c2} 55%)` : '') }); }
  // one small picture per thing, drawn once in the background
  let thumbsBusy = false;
  async function makeThumbs() {
    if (thumbsBusy) return; thumbsBusy = true;
    try {
      const cv = document.createElement('canvas'); cv.width = cv.height = 128;
      const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(128, 128, false);
      const camT = new THREE.PerspectiveCamera(30, 1, 0.05, 500), tc = {}, tg = {}, dir = new THREE.Vector3(1, 0.8, 1.35).normalize();
      const keys = Object.keys(T()).filter(k => !T()[k].hide);
      for (let n = 0; n < keys.length; n++) {
        const k = keys[n]; if (thumbs.has(k)) continue;
        const sc = new THREE.Scene(); P().lights(THREE, sc, 'day', { dome: false }); sc.background = null; sc.fog = null;
        const TT = T()[k], me = P().makeBlock(THREE, [0, 0, 0, k, defColor(k), 0, k === 'bot' ? 'Hi!' : null, TT.def || null], tc, tg, !!TT.fx || k === 'spawn'); sc.add(me);
        const bb = new THREE.Box3().setFromObject(me), ctr = bb.getCenter(new THREE.Vector3()), rad = Math.max(0.3, bb.getSize(new THREE.Vector3()).length() / 2);
        camT.position.copy(ctr).addScaledVector(dir, rad / Math.sin(15 * Math.PI / 180) * 0.92); camT.lookAt(ctr);
        r.render(sc, camT); thumbs.set(k, cv.toDataURL('image/png'));
        const el = document.querySelector(`#st-types .st-type[data-t="${k}"]`);
        if (el) { const ico = el.querySelector('.st-ico'); if (ico) ico.replaceWith(h('img', { src: thumbs.get(k), alt: '', width: '64', height: '64' })); }
        if (n % 5 === 4) await new Promise(rq => setTimeout(rq, 0));
      }
      r.dispose(); if (r.forceContextLoss) r.forceContextLoss();
      for (const g of Object.values(tg)) g.dispose && g.dispose();
      log(`Asset library ready: ${keys.length} things.`);
    } catch (e) { log('Couldn’t draw the library pictures: ' + (e && e.message || e), 'warn'); }
    thumbsBusy = false;
  }
  // ---- behaviors: what a thing does in the game, no code needed ----
  const ASKD = { nothing: '💬 Just reply', opens: '🚪 Opens doors', points: '⭐ +10 points', win: '🏆 You win', lose: '☠️ You lose', 'asks again': '🔁 Asks again' };
  const BHL = { ask: ASKD, spin: { y: '↻ Like a top', x: '⤵ Flip over', z: '↺ Cartwheel' }, slide: { x: '↔ Sideways', z: '↕ Forward', y: '⬆ Up and down' }, door: { 'slides up': '⬆ Slides up', disappears: '💨 Disappears', appears: '✨ Appears' }, chase: { walks: '🚶 Walks', hops: '🐸 Hops', dashes: '💨 Dashes', throws: '🟣 Throws goo' }, quest: { stars: '⭐ Stars', coins: '🪙 Coins', enemies: '💥 Beat enemies', nothing: 'Nothing more', win: '🏆 You win' } };
  function linkCount(b, x) {
    const want = LINK[x.k][0], n = world.blocks.filter(o => o !== b && (o[8] && o[8].bh || []).some(y => y.k === want && y.ch === x.ch)).length, w = want === 'teleport' ? 'teleporter' : want;
    return n ? `Linked to ${n} ${w}${n > 1 ? 's' : ''} (dashed line).` : `Not linked to a ${w} yet.`;
  }
  function behaviorsSec(b, pr, setPr, sec) {
    const Z = P(), BH = Z.BEHAVIORS, list = Array.isArray(pr.bh) ? pr.bh : [];
    const setBh = (nl, what) => setPr('bh', nl.length ? nl : undefined, what);
    const cards = list.filter(x => BH[x.k]).map((x, i) => {
      const B = BH[x.k];
      const upd = (key, v, label) => { const nl = list.map(o => ({ ...o })); nl[i][key] = v; setBh(nl, `${B.name} (${label}):`); };
      const ctrls = B.p.map(([key, label, a, b2, d]) => {
        let c;
        if (x.k === 'ask' && key === 'ch' && x.d1 !== 'opens' && x.d2 !== 'opens') return null;
        if (Array.isArray(a) && key === 'ch') c = h('div', { class: 'st-seg st-chs' }, ...a.map(v => h('button', { type: 'button', 'aria-pressed': String(x[key] === v), title: Z.CH_NAMES[v], style: v ? `--ch:${Z.CH_COLORS[v]}` : '', onclick: () => upd(key, v, label) }, v ? Z.CH_NAMES[v].split(' ')[0] : 'None')));
        else if (Array.isArray(a) && key === 'snd') {
          const s = h('select', { 'aria-label': label }, ...a.map(v => { const o = h('option', { value: v, text: Z.SOUNDS[v] }); if (v === x[key]) o.selected = true; return o; }));
          s.addEventListener('change', () => { Z.Sound.play(s.value); upd(key, s.value, label); });
          c = h('div', { class: 'st-bhrow' }, s, h('button', { class: 'st-tb', type: 'button', 'aria-label': 'Hear it', onclick: () => Z.Sound.play(s.value) }, '▶'));
        } else if (Array.isArray(a)) c = h('div', { class: 'st-seg' }, ...a.map(v => h('button', { type: 'button', 'aria-pressed': String(x[key] === v), onclick: () => upd(key, v, label) }, (BHL[x.k] && BHL[x.k][v]) || String(v))));
        else if (a === 'text') { const ti = h('input', { type: 'text', maxlength: '80', class: 'st-text', 'aria-label': label }); ti.value = x[key] || ''; ti.addEventListener('change', () => upd(key, Z.sayText(ti.value) || b2, label)); c = ti; }
        else {
          const r = h('input', { type: 'range', min: String(a), max: String(b2), step: '1', 'aria-label': label }), v = h('b', { text: String(x[key]) }); r.value = String(x[key]);
          r.addEventListener('input', () => { v.textContent = r.value; }); r.addEventListener('change', () => upd(key, +r.value, label));
          c = h('div', { class: 'st-range' }, r, v);
        }
        return h('label', { class: 'st-bhp' }, h('span', { text: label }), c);
      });
      return h('div', { class: 'st-bh', 'data-k': x.k },
        h('div', { class: 'st-bhh' }, h('b', { text: `${B.icon} ${B.name}` }), h('button', { class: 'st-tb cd-sm', type: 'button', 'aria-label': 'Remove ' + B.name, title: 'Remove', onclick: () => setBh(list.filter((_, j) => j !== i), 'Removed a behavior from') }, '✕')),
        h('small', { class: 'st-bhb', text: B.blurb }), ...ctrls,
        LINK[x.k] ? h('button', { class: 'btn ghost small st-linkbtn', type: 'button', onclick: () => startLink(key(b[0], b[1], b[2]), x.k) }, `🔗 ${LINK[x.k][1].replace('Click', 'Pick')}`) : null,
        LINK[x.k] && x.ch ? h('small', { class: 'st-tip', text: linkCount(b, x) }) : null);
    });
    const avail = Object.keys(BH).filter(k => !list.some(o => o.k === k) && (!BH[k].move || Z.canMoveBh(b[3])) && (k !== 'drive' || Z.canDrive(b[3])) && (!Z.bhFor || Z.bhFor(k, b[3])));
    const add = h('select', { id: 'st-bhadd', class: 'st-bhadd', 'aria-label': 'Add a behavior' }, h('option', { value: '', text: '＋ Add a behavior…' }), ...avail.map(k => h('option', { value: k, text: `${BH[k].icon} ${BH[k].name}` })));
    add.addEventListener('change', () => { if (add.value) setBh([...list, Z.bhDefault(add.value)], `Added “${BH[add.value].name}” to`); });
    const grp = pr.g && list.some(x => BH[x.k] && (BH[x.k].move || ['door', 'collect'].includes(x.k))) ? [h('p', { class: 'st-tip', text: '🔗 It’s in a group: the whole group moves, opens or disappears with it.' })] : [];
    if (Z.canDrive(b[3]) && !list.length) grp.push(h('button', { class: 'btn ghost small', type: 'button', id: 'st-mkdrive', onclick: () => setBh([Z.bhDefault('drive')], 'Made drivable:') }, '🚗 Make it drivable'));
    if (b[3] === 'ball' && !list.length) grp.push(h('p', { class: 'st-tip', text: '⚽ Players kick this ball when they run into it. Put a 🥅 Soccer goal (or a 🏀 hoop) in your world and goals give points.' }));
    // nothing yet: a few one-tap favorites (a talking bot gets its talking ones)
    const qk = (b[3] === 'bot' ? ['ask', 'quest', 'say'] : ['spin', 'float', 'collect', 'say', 'slide', 'bounce', 'hurt', 'heal', 'speed', 'checkpoint', 'win', 'lose', 'sound']).filter(k => avail.includes(k));
    const quick = !list.length && qk.length ? [h('div', { class: 'st-bhquick' }, ...qk.map(k => h('button', { type: 'button', class: 'chip', id: 'st-q-' + k, onclick: () => setBh([Z.bhDefault(k)], `Added “${BH[k].name}” to`) }, `${BH[k].icon} ${BH[k].name}`)))] : [];
    return sec('Behaviors', ...grp, ...(list.length ? [] : [h('p', { class: 'st-tip', text: b[3] === 'bot' ? 'Make your bot talk when players walk up: ask a question with two answers, give a quest, or say something.' : 'Make it do something when you play: spin, float, chase, give points, open doors, talk…' })]), ...quick, ...cards, list.length < Z.BH_MAX ? add : h('small', { class: 'st-tip', text: 'Up to 4 behaviors on one thing.' }));
  }
  // ---- Block Kit section: change the shape, material, colors or style of a placed kit block ----
  function kitSec(b, id, setPr, sec) {
    const K = ZK(), I = K.info(id), go = (s2, m, p2, v) => setPr('kid', K.idOf(s2, m, p2, v), 'Block Kit:');
    const sel = (label, list, cur, f, sid) => { const s2 = h('select', { class: 'st-ksel', id: sid, 'aria-label': label }, ...list.map((r, i) => { const o = h('option', { value: String(i), text: r[1] || 'Plain' }); if (i === cur) o.selected = true; return o; })); s2.addEventListener('change', () => f(+s2.value)); return h('label', { class: 'st-bhp' }, h('span', { text: label }), s2); };
    return sec('🧩 Block Kit',
      sel('Shape', K.SHAPES, I.s, x => go(x, I.m, I.p, I.v), 'st-kishape'),
      sel('Material', K.MATS, I.m, x => go(I.s, x, I.p, I.v), 'st-kimat'),
      h('label', { class: 'st-bhp' }, h('span', { text: 'Color theme' }), h('div', { class: 'st-kpals', id: 'st-kipal' }, ...K.PALS.map((p2, i) => h('button', { type: 'button', class: 'st-kpal', title: `${p2[1]} · ${p2[2]}`, 'aria-label': p2[1] + ' colors', 'aria-pressed': String(I.p === i), style: `background:linear-gradient(135deg,${p2[4]} 55%,${p2[5]} 55%)`, onclick: () => go(I.s, I.m, i, I.v) })))),
      sel('Style', K.VARS, I.v, x => go(I.s, I.m, I.p, x), 'st-kivar'),
      h('div', { class: 'st-iacts' },
        h('button', { class: 'st-tb', type: 'button', id: 'st-kifav', onclick: () => { toggleFav(id); insp(); } }, KIT.fav.has(id) ? '★ Favorite' : '☆ Favorite'),
        h('button', { class: 'st-tb', type: 'button', id: 'st-kirand', title: 'Same shape, new look', onclick: () => go(I.s, Math.floor(Math.random() * K.MATS.length), Math.floor(Math.random() * K.PALS.length), Math.floor(Math.random() * K.VARS.length)) }, '🎲 Surprise me'),
        h('button', { class: 'st-tb', type: 'button', onclick: () => chooseKit(id) }, '🧱 Build more')));
  }
  // ---- properties (inspector) ----
  const MATS = [['', 'Normal'], ['shiny', 'Shiny'], ['metal', 'Metal'], ['matte', 'Matte'], ['glass', 'Glass'], ['glow', 'Glow'], ['neon', 'Neon']];
  function inspBase() {
    const box = $('#st-insp'); if (!box || !world) return;
    const b = selBlock(), TT = T();
    // sections fold away with a tap on their title (remembered on this computer)
    const sec = (title, ...kids) => { const el = h('section', { class: 'st-sec' + (foldSet().has(title) ? ' fold' : '') + (ADV.has(title) ? ' st-adv' : '') }, h('h4', { text: title, role: 'button', tabindex: '0', 'aria-expanded': String(!foldSet().has(title)), onclick: e => foldSec(el, title, e.currentTarget), onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); foldSec(el, title, e.currentTarget); } } }), ...kids); return el; };
    const num = (label, v, lo, hi, set, id) => { const i = h('input', { type: 'number', min: String(lo), max: String(hi), step: '1', 'aria-label': label, ...(id ? { id } : {}) }); i.value = String(v); i.addEventListener('change', () => { const n = Math.round(+i.value); if (!Number.isFinite(n) || n < lo || n > hi) { i.value = String(v); ctx.toast(`${label}: ${lo} to ${hi}.`); return; } set(n); }); return h('label', { class: 'st-num' }, h('span', { text: label }), i); };
    const swatches = (cur, set, id) => h('div', { class: 'st-sw', ...(id ? { id } : {}) }, ...P().COLORS.map((c, i) => h('button', { class: 'av-dot', type: 'button', style: 'background:' + c, 'aria-label': 'Color ' + c, 'aria-pressed': String(cur === i), onclick: () => set(i) })));
    // turn: quick 90° buttons plus any angle typed in degrees (stored as quarter turns)
    const turns = (cur, set, id, nid) => {
      const d = Math.round((cur || 0) * 90) % 360, i = h('input', { type: 'number', step: '1', 'aria-label': 'Turn (degrees)', id: nid }); i.value = String(d);
      i.addEventListener('change', () => { const n = Math.round(+i.value); if (!Number.isFinite(n)) { i.value = String(d); return; } set(P().cleanTurn(n / 90)); });
      return h('div', { class: 'st-turn', style: 'display:grid;gap:6px' }, h('div', { class: 'st-seg', ...(id ? { id } : {}) }, ...[0, 1, 2, 3].map(r => h('button', { type: 'button', 'aria-pressed': String(d === r * 90), title: `Turn ${r * 90}°`, onclick: () => set(r) }, r * 90 + '°'))),
        h('label', { class: 'st-num st-deg' }, h('span', { text: 'Angle °' }), i));
    };
    const tog = (label, on, set, id) => { const i = h('input', { type: 'checkbox', ...(id ? { id } : {}) }); i.checked = on; i.addEventListener('change', () => set(i.checked)); return h('label', { class: 'st-tog' }, i, h('span', { text: label })); };
    if (b && multi.size) return inspMany(box, sec, swatches);
    if (b) {
      const k0 = key(b[0], b[1], b[2]), t = TT[b[3]], pr = { ...(b[8] || {}) }, sz = Array.isArray(b[7]) ? b[7] : [1, 1, 1];
      const edit = (fn, what) => { const nb = b.slice(); while (nb.length < 9) nb.push(null); fn(nb); replaceAt(k0, nb, what); };
      const setPr = (k, v, what) => edit(nb => { const p = { ...(nb[8] || {}) }; if (v === undefined) delete p[k]; else p[k] = v; nb[8] = p; }, what);
      const isKit = b[3] === 'kit' && ZK(), kid0 = isKit ? (ZK().ok(pr.kid) ? pr.kid : 0) : 0;
      const colorSec = isKit ? sec('Color', h('div', { class: 'st-seg', id: 'st-ktheme' }, h('button', { type: 'button', 'aria-pressed': String(!pr.cu), onclick: () => setPr('cu', undefined, 'Theme colors:') }, '🎨 Theme colors'), h('button', { type: 'button', 'aria-pressed': String(!!pr.cu), onclick: () => edit(nb => { nb[8] = { ...(nb[8] || {}), cu: true }; }, 'Own color:') }, '🖌️ My color')),
          swatches(pr.cu ? b[4] : -1, i => edit(nb => { nb[4] = i; nb[8] = { ...(nb[8] || {}), cu: true }; }, 'Painted'), 'st-icol'),
          h('small', { class: 'st-tip', text: 'Second color (trims, studs, stripes, lights)' }),
          h('div', { class: 'st-seg' }, h('button', { type: 'button', id: 'st-ic2-theme', 'aria-pressed': String(!Number.isInteger(pr.c2)), onclick: () => setPr('c2', undefined, 'Second color:') }, 'Theme')), swatches(Number.isInteger(pr.c2) ? pr.c2 : -1, i => setPr('c2', i, 'Second color:'), 'st-ic2'))
        : sec('Color', swatches(b[4], i => edit(nb => { nb[4] = i; }, 'Painted'), 'st-icol'));
      const rows = [
        h('div', { class: 'st-ihead' }, isKit ? kitImg(kid0, 40) : thumbs.get(b[3]) ? h('img', { src: thumbs.get(b[3]), alt: '', width: '40', height: '40' }) : h('span', { class: 'st-ico', text: t.icon }), h('div', {}, h('b', { text: nameOf(b) }), h('small', { text: isKit ? `${kitName(kid0, true)} · #${kid0}` : `at ${b[0]}, ${b[1]}, ${b[2]}` }))),
        sec('Position', h('div', { class: 'st-xyz' }, num('X', b[0], -200, 200, n => edit(nb => { nb[0] = n; }, 'Moved'), 'st-px'), num('Y', b[1], 0, 200, n => edit(nb => { nb[1] = n; }, 'Moved'), 'st-py'), num('Z', b[2], -200, 200, n => edit(nb => { nb[2] = n; }, 'Moved'), 'st-pz'))),
        sec('Turn', turns(b[5] || 0, r => edit(nb => { nb[5] = r; }, 'Turned'), 'st-irot', 'st-irotn'),
          ...(P().canTilt(b[3]) ? [h('div', { class: 'st-xyz st-tilt', style: 'grid-template-columns:repeat(2,minmax(0,1fr));margin-top:6px' }, num('Tilt X', pr.tx || 0, -180, 180, n => setPr('tx', P().cleanTilt(n) || undefined, 'Tilted:'), 'st-itx'), num('Tilt Z', pr.tz || 0, -180, 180, n => setPr('tz', P().cleanTilt(n) || undefined, 'Tilted:'), 'st-itz'))] : [])),
        sec(t.char ? 'Size' : 'Size (blocks)', h('div', { class: 'st-xyz' }, ...(t.char ? [num('Size', sz[1], 1, P().MAXS, n => edit(nb => { nb[7] = [n, n, n]; }, 'Resized'), 'st-sh')] : [num('W', sz[0], 1, P().MAXS, n => edit(nb => { nb[7] = [n, sz[1], sz[2]]; }, 'Resized'), 'st-sw-w'), num('H', sz[1], 1, P().MAXS, n => edit(nb => { nb[7] = [sz[0], n, sz[2]]; }, 'Resized'), 'st-sh'), num('D', sz[2], 1, P().MAXS, n => edit(nb => { nb[7] = [sz[0], sz[1], n]; }, 'Resized'), 'st-sd')]))),
        colorSec,
        sec('Material', h('div', { class: 'st-seg', id: 'st-imat' }, ...MATS.map(([k, n]) => h('button', { type: 'button', 'aria-pressed': String((pr.mat || '') === k), onclick: () => setPr('mat', k || undefined, 'Material:') }, n)))),
        ...(t.fx ? [] : [sec('Pattern', h('div', { class: 'st-seg', id: 'st-itex' }, ...[['', 'None'], ...Object.entries(P().PATTERNS)].map(([k, n]) => h('button', { type: 'button', 'aria-pressed': String((pr.tex || '') === k), onclick: () => setPr('tex', k || undefined, 'Pattern:') }, n))))]),
      ];
      const op = h('input', { type: 'range', min: '10', max: '100', step: '5', id: 'st-iop', 'aria-label': 'How solid it looks' }); op.value = String(pr.op || 100);
      const opv = h('b', { text: (pr.op || 100) + '%' }); op.addEventListener('input', () => { opv.textContent = op.value + '%'; }); op.addEventListener('change', () => { const v = +op.value; setPr('op', v >= 100 ? undefined : v, 'See-through:'); });
      rows.push(sec('See-through', h('label', { class: 'st-range' }, op, opv)));
      const Z = P(), seg2 = (id, list, cur, f) => h('div', { class: 'st-seg', id }, ...list.map(([k, n]) => h('button', { type: 'button', 'aria-pressed': String(cur === k), onclick: () => f(k) }, n)));
      const rng = (id, label, lo, hi, v, f, fmt) => { const r = h('input', { type: 'range', min: String(lo), max: String(hi), step: '1', id, 'aria-label': label }), o = h('b', { text: fmt(v) }); r.value = String(v); r.addEventListener('input', () => { o.textContent = fmt(+r.value); }); r.addEventListener('change', () => f(+r.value)); return h('label', { class: 'st-bhp' }, h('span', { text: label }), h('div', { class: 'st-range' }, r, o)); };
      if (Z.canXtra && Z.canXtra(b[3])) {
        const lit = Number.isInteger(pr.lt);
        rows.push(sec('Light & effects',
          rng('st-iglow', '✨ Glow', 0, 10, pr.gl || 0, v => setPr('gl', v || undefined, 'Glow:'), v => v ? v + '' : 'off'),
          h('label', { class: 'st-bhp' }, h('span', { text: '💡 Shines light' }), h('div', {}, h('div', { class: 'st-seg' }, h('button', { type: 'button', id: 'st-ilt-off', 'aria-pressed': String(!lit), onclick: () => edit(nb => { const q = { ...(nb[8] || {}) }; delete q.lt; delete q.lr; nb[8] = q; }, 'Light off:') }, 'Off')), swatches(lit ? pr.lt : -1, i => setPr('lt', i, 'Light:'), 'st-ilt'))),
          lit ? rng('st-ilr', '📏 Light reach', 2, 20, pr.lr || 8, v => setPr('lr', v, 'Light reach:'), v => v + ' blocks') : null,
          h('label', { class: 'st-bhp' }, h('span', { text: '🎆 Effect' }), seg2('st-ipt', [['', 'None'], ...Object.entries(Z.XFX)], pr.pt || '', k => setPr('pt', k || undefined, 'Effect:'))),
          h('label', { class: 'st-bhp' }, h('span', { text: '🎐 Motion (in the game)' }), seg2('st-ian', [['', 'None'], ...Object.entries(Z.XAN)], pr.an || '', k => setPr('an', k || undefined, 'Motion:'))),
          (() => { const ti = h('input', { type: 'text', maxlength: '30', class: 'st-text', id: 'st-ilb', placeholder: 'A sign above it (optional)', 'aria-label': 'Label' }); ti.value = pr.lb || ''; ti.addEventListener('change', () => setPr('lb', Z.sayText(ti.value).slice(0, 30).trim() || undefined, 'Label:')); return h('label', { class: 'st-bhp' }, h('span', { text: '🏷️ Label' }), ti); })(),
          lit ? h('small', { class: 'st-tip', text: 'Up to 8 things in a world shine light; more just glow.' }) : null));
        const surf = Z.canSurf(b[3]);
        rows.push(sec('Surface & timing',
          surf ? h('label', { class: 'st-bhp' }, h('span', { text: '👟 When you stand on it' }), seg2('st-isf', Object.entries(Z.XSF).map(([k, n]) => [k === 'none' ? '' : k, n]), pr.sf || '', k => setPr('sf', k || undefined, 'Surface:'))) : null,
          surf && pr.sf === 'conv' ? rng('st-ics', '➡️ Conveyor speed', 1, 10, pr.cs || 4, v => setPr('cs', v, 'Conveyor speed:'), v => v + '') : null,
          surf && pr.sf === 'conv' ? h('small', { class: 'st-tip', text: 'It carries players the way it faces. Turn it to change the way.' }) : null,
          h('label', { class: 'st-bhp' }, h('span', { text: '⏱️ Blinks on and off' }), seg2('st-ibl', [[0, 'Off'], ...Z.XBL.map(n => [n, `every ${n}s`])], pr.bl || 0, k => setPr('bl', k || undefined, 'Blinks:')))));
      }
      const opts = [];
      if (P().canPass(b[3])) opts.push(tog('Players bump into it', !pr.nc, on => setPr('nc', on ? undefined : true, on ? 'Solid again:' : 'Walk-through:'), 'st-icol-on'));
      if (P().canHide(b[3])) opts.push(tog('Shows in the game', !pr.hide, on => setPr('hide', on ? undefined : true, on ? 'Visible:' : 'Hidden in game:'), 'st-ivis'));
      opts.push(tog('Casts a shadow', !pr.ns, on => setPr('ns', on ? undefined : true, 'Shadow:'), 'st-ishadow'));
      rows.push(sec('In the game', ...opts));
      rows.push(sec('While building', tog('🔒 Locked (clicks go through it)', !!pr.lk, on => setPr('lk', on || undefined, on ? 'Locked' : 'Unlocked'), 'st-ilock'), tog('🙈 Hidden while building', !!pr.eh, on => setPr('eh', on || undefined, on ? 'Hid while building' : 'Showing'), 'st-ieh')));

      if (P().canBh(b[3])) rows.splice(5, 0, behaviorsSec(b, pr, setPr, sec));
      if (isKit) rows.splice(1, 0, kitSec(b, kid0, setPr, sec));
      if (b[3] === 'bot') { const ti = h('input', { type: 'text', maxlength: '80', class: 'st-text', 'aria-label': 'What the bot says' }); ti.value = b[6] || ''; ti.addEventListener('change', () => edit(nb => { nb[6] = P().sayText(ti.value) || 'Hi!'; }, 'Bot words:')); rows.push(sec('Bot says', ti)); }
      rows.push(h('div', { class: 'st-iacts' }, h('button', { class: 'st-tb', type: 'button', onclick: dupSel, title: 'Ctrl+D' }, '⧉ Duplicate'), h('button', { class: 'st-tb', type: 'button', onclick: focusSel, title: 'F' }, '◎ Focus'), h('button', { class: 'st-tb st-danger', type: 'button', onclick: delSel, title: 'Delete' }, '🗑 Delete')));
      box.replaceChildren(h('h3', { class: 'st-ph', text: 'Properties' }), ...rows);
      return;
    }
    const t = TT[st.type], stepper = (i, label) => h('div', { class: 'st-step' }, h('span', { text: label }),
      h('button', { class: 'st-tb', type: 'button', 'aria-label': label + ' smaller', onclick: () => { st.size[i] = Math.max(1, st.size[i] - 1); ghostKey = ''; insp(); } }, '−'),
      h('b', { text: String(st.size[i]) }),
      h('button', { class: 'st-tb', type: 'button', 'aria-label': label + ' bigger', onclick: () => { st.size[i] = Math.min(P().MAXS, st.size[i] + 1); ghostKey = ''; insp(); } }, '+'));
    const rows = [h('h3', { class: 'st-ph', text: st.tool === 'build' ? 'Placing' : 'Nothing selected' })];
    if (st.tool === 'build' || st.tool === 'paint') {
      const pk = st.type === 'kit' && ZK();
      if (st.tool === 'build') rows.push(h('div', { class: 'st-ihead' }, pk ? kitImg(st.kid || 0, 40) : thumbs.get(st.type) ? h('img', { src: thumbs.get(st.type), alt: '', width: '40', height: '40' }) : h('span', { class: 'st-ico', text: t.icon }), h('div', {}, h('b', { text: pk ? kitName(st.kid) : t.name }), h('small', { text: pk ? `${kitName(st.kid, true)} · click the world to place it` : 'Click the world to place it' }))),
        sec('Turn', turns(st.rot, r => { st.rot = r; ghostKey = ''; insp(); }, 'st-rot', 'st-rotn')),
        sec('Size', h('div', { class: 'st-size', id: 'st-size' }, stepper(0, '↔ Wide'), stepper(1, '↕ Tall'), stepper(2, '⤢ Deep'), h('button', { class: 'st-tb', type: 'button', onclick: () => { st.size = (pk ? ZK().def(st.kid || 0) : t.def || [1, 1, 1]).slice(); ghostKey = ''; insp(); } }, '↺ Normal size'))));
      rows.push(sec(st.tool === 'paint' ? 'Paint color' : 'Color', swatches(st.color, i => { st.color = i; ghostKey = ''; insp(); }, 'st-colors')));
    } else if (st.tool === 'terrain') rows.push(...terrPanel(sec));
    else rows.push(h('p', { class: 'st-tip', text: st.tool === 'erase' ? 'Click things to erase them. Undo brings them back.' : 'Click a thing in the world or in the list below to change it. Pick something in the library to build.' }));
    const look = (k, v, what) => { world[k] = v; dirty = true; autosave(); resetScene(); insp(); log(what); };
    rows.push(sec('Mood', moodCards(() => { resetScene(); insp(); })));
    rows.push(sec('Sky', h('div', { class: 'st-seg', id: 'st-sky' }, ...Object.keys(P().SKY).map(k => h('button', { type: 'button', 'aria-pressed': String(world.sky === k), onclick: () => look('sky', k, 'Sky: ' + k) }, P().SKY_NAMES[k])))),
      sec('Fog', h('div', { class: 'st-seg', id: 'st-fog' }, ...P().FOG_NAMES.map((n, i) => h('button', { type: 'button', 'aria-pressed': String((world.fog == null ? 1 : world.fog) === i), onclick: () => look('fog', i === 1 ? undefined : i, 'Fog: ' + n) }, n)))),
      sec('Weather', h('div', { class: 'st-seg', id: 'st-weather' }, ...Object.entries(P().WEATHER).map(([k, n]) => h('button', { type: 'button', 'aria-pressed': String((world.weather || 'none') === k), onclick: () => look('weather', k === 'none' ? undefined : k, 'Weather: ' + k) }, n)))));
    const G = P().GAME_TYPES[world.game.type];
    rows.push(sec('Game', h('p', { class: 'st-tip', text: `${G.icon} ${G.name}: ${G.blurb}` }), h('button', { class: 'st-tb', type: 'button', onclick: settings }, '⚙️ Game settings')));
    box.replaceChildren(...rows);
  }
  function foldSet() { if (!foldSet.s) { let a = []; try { a = JSON.parse(localStorage.getItem('zany.st.fold') || '[]'); } catch {} foldSet.s = new Set(Array.isArray(a) ? a : []); } return foldSet.s; }
  function foldSec(el, title, hd) { const f = el.classList.toggle('fold'); hd.setAttribute('aria-expanded', String(!f)); const F = foldSet(); if (f) F.add(title); else F.delete(title); try { localStorage.setItem('zany.st.fold', JSON.stringify([...foldSet()].slice(-40))); } catch {} }
  // one tap sets the sky, fog and weather together
  const MOODS = [['sunny', '☀️ Sunny', 'day', 1, 'none'], ['golden', '🌅 Golden', 'sunset', 1, 'none'], ['dawn', '🌸 Blossom', 'dawn', 1, 'sparkles'], ['spooky', '🎃 Spooky', 'night', 2, 'leaves'], ['winter', '❄️ Winter', 'cloudy', 2, 'snow'], ['stormy', '⛈️ Stormy', 'storm', 2, 'rain'], ['volcano', '🌋 Volcano', 'storm', 3, 'ash'], ['space', '🪐 Space', 'space', 0, 'sparkles'], ['candy', '🍭 Candy', 'candy', 1, 'sparkles']];
  function moodCards(after) {
    const cur = MOODS.find(m => world.sky === m[2] && (world.fog == null ? 1 : world.fog) === m[3] && (world.weather || 'none') === m[4]);
    return h('div', { class: 'st-moods', id: 'st-moods' }, ...MOODS.map(m => { const [a, b] = P().SKIES[m[2]] || ['#89c', '#cde'];
      return h('button', { type: 'button', class: 'st-mood', 'data-mood': m[0], 'aria-pressed': String(cur === m), style: `background:linear-gradient(180deg,${a},${b})`, onclick: () => {
        world.sky = m[2]; if (m[3] === 1) delete world.fog; else world.fog = m[3]; if (m[4] === 'none') delete world.weather; else world.weather = m[4];
        dirty = true; autosave(); log('Mood: ' + m[1]); after && after(); } }, h('span', { text: m[1] })); }));
  }
  // ---- hierarchy (everything in the world) and console ----
  let hierT = 0;
  function hierSoon() { cancelAnimationFrame(hierT); hierT = requestAnimationFrame(hier); }
  function hier() {
    const list = $('#st-hier-list'); if (!list || !world) return;
    const q = ($('#st-hsearch') && $('#st-hsearch').value || '').trim().toLowerCase(), TT = T();
    const rows = world.blocks.filter(b => !q || (nameOf(b) + ' ' + b[3] + (b[3] === 'kit' ? ' ' + kitName(b[8] && b[8].kid, true) : '')).toLowerCase().includes(q));
    const MAXR = 300;
    list.replaceChildren(...rows.slice(0, MAXR).map(b => { const k = key(b[0], b[1], b[2]); return h('button', { type: 'button', class: 'st-row', 'aria-pressed': String(sel === k || multi.has(k)), onclick: e => { if (st.tool !== 'select') setTool('select'); if (e.shiftKey) toggleSel(k); else { setSel(k); focusSel(); } } }, h('span', { 'aria-hidden': 'true', text: TT[b[3]].icon }), h('span', { text: nameOf(b) }), h('small', { text: `${b[0]}, ${b[1]}, ${b[2]}` }), b[8] && b[8].hide ? h('small', { class: 'st-flag', text: 'hidden' }) : '', b[8] && b[8].eh ? h('small', { class: 'st-flag', text: '🙈' }) : '', b[8] && b[8].lk ? h('small', { class: 'st-flag', text: '🔒' }) : '', b[8] && b[8].g ? h('small', { class: 'st-flag', text: '🔗' + b[8].g }) : ''); }));
    $('#st-hier-more').textContent = rows.length > MAXR ? `Showing ${MAXR} of ${rows.length}. Search to find more.` : `${rows.length} of ${world.blocks.length} things`;
  }
  const logs = [];
  function log(msg, kind) {
    if (brushing && !kind) return; // a drawn row logs once at the end
    const t = new Date(), stamp = t.toTimeString().slice(0, 8);
    logs.push({ stamp, msg: String(msg).slice(0, 200), kind: kind || 'info' }); if (logs.length > 200) logs.shift();
    const c = $('#st-console'); if (!c) return;
    if (!c.hidden) drawLog();
    if (kind === 'err' || kind === 'warn') { const tb = $('#st-tab-c'); if (tb && c.hidden) tb.dataset.alert = kind; }
  }
  function drawLog() { const c = $('#st-console'); c.replaceChildren(...logs.slice().reverse().map(l => h('div', { class: 'st-log st-log-' + l.kind }, h('time', { text: l.stamp }), h('span', { text: l.msg })))); }
  function bottomTab(k) {
    $('#st-tab-h').setAttribute('aria-selected', String(k === 'h')); $('#st-tab-c').setAttribute('aria-selected', String(k === 'c'));
    $('#st-hier').hidden = k !== 'h'; $('#st-console').hidden = k !== 'c';
    if (k === 'c') { delete $('#st-tab-c').dataset.alert; drawLog(); } else hier();
  }
  // ---------- first-run tour: "make your first game in 2 minutes" (a small coach bubble; never blocks the world) ----------
  const TKEY = 'zany.studio.tour';
  let tour = null;
  const TOUR = [
    { el: '#st-types', t: '1 / 5 · Pick something', d: 'Click a block or a thing in the library. Try the Trees or a Coin!', ok: () => st.tool === 'build' && tour.type0 !== st.type },
    { el: '#st-canvas', t: '2 / 5 · Put it in your world', d: 'Click on the ground to place it. Click more to build. Right-click erases.', ok: () => world.blocks.length > tour.n0 },
    { el: '#st-canvas', t: '3 / 5 · Look around', d: 'Drag to turn the camera, scroll (or pinch) to zoom, right-drag to slide.', next: true },
    { el: '#st-test', t: '4 / 5 · Play it!', d: 'Press ▶ Play to try your game as your robot. Press Stop to come back.', ok: () => !!player },
    { el: '#st-publish', t: '5 / 5 · Share it', d: 'When it’s fun, press 📤 Publish to send it in. A grown-up checks it first. Have fun building!', next: 'Got it!' },
  ];
  function startTour(force) {
    if (tour || (!force && (() => { try { return localStorage.getItem(TKEY); } catch { return '1'; } })())) return;
    tour = { i: 0, n0: world.blocks.length, type0: st.type, iv: 0 };
    tour.box = h('div', { class: 'st-tour', role: 'dialog', 'aria-label': 'Quick tour' });
    tour.ring = h('div', { class: 'st-tring', 'aria-hidden': 'true' });
    document.body.append(tour.ring, tour.box); showTour(); tour.iv = setInterval(tickTour, 400);
  }
  function endTour(done) { if (!tour) return; clearInterval(tour.iv); tour.box.remove(); tour.ring.remove(); tour = null; try { localStorage.setItem(TKEY, done ? 'done' : 'skip'); } catch {} }
  function showTour() {
    const S = TOUR[tour.i];
    tour.box.replaceChildren(h('b', { text: S.t }), h('p', { text: S.d }),
      h('div', { class: 'st-tacts' }, h('button', { class: 'btn ghost small', type: 'button', onclick: () => endTour(false) }, 'Skip tour'), S.next ? h('button', { class: 'btn primary small', type: 'button', onclick: () => stepTour() }, S.next === true ? 'Next →' : S.next) : h('small', { text: '…waiting for you' })));
    placeTour();
  }
  function placeTour() {
    if (!tour) return; const S = TOUR[tour.i], el = $(S.el), r = el && !el.closest('[hidden]') ? el.getBoundingClientRect() : null;
    if (!r || !r.width) { tour.box.style.display = tour.ring.style.display = 'none'; return; }
    tour.box.style.display = tour.ring.style.display = '';
    const big = r.width > 400 && r.height > 300;
    Object.assign(tour.ring.style, big ? { left: r.left + 8 + 'px', top: r.top + 8 + 'px', width: r.width - 16 + 'px', height: r.height - 16 + 'px' } : { left: r.left - 6 + 'px', top: r.top - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px' });
    const bw = Math.min(300, innerWidth - 24), bh = tour.box.offsetHeight || 130;
    let x, y;
    if (big) { x = r.left + 20; y = r.bottom - bh - 60; }
    else if (r.right + bw + 16 < innerWidth) { x = r.right + 14; y = r.top; }
    else if (r.left - bw - 16 > 0) { x = r.left - bw - 14; y = r.top; }
    else { x = Math.min(innerWidth - bw - 12, Math.max(12, r.left)); y = r.bottom + 12; }
    if (y + bh > innerHeight - 8) y = Math.max(8, r.top - bh - 12);
    Object.assign(tour.box.style, { left: Math.max(12, x) + 'px', top: Math.max(8, y) + 'px', width: bw + 'px' });
  }
  function stepTour() { if (!tour) return; tour.i++; if (tour.i >= TOUR.length) return endTour(true); tour.n0 = world.blocks.length; tour.type0 = st.type; showTour(); }
  function tickTour() {
    if (!tour) return; if ($('#v-studio').hidden || ($('#st-edit').hidden && $('#st-play').hidden)) return endTour(false);
    const S = TOUR[tour.i]; if (S.ok && S.ok()) stepTour(); else placeTour();
  }
  // the first view shows the whole world (the middle 90% of things, so one far cloud doesn't zoom out)
  function fitWorld(w) {
    // frame what is built on the floor (not the floor itself) so the things don't look tiny
    let bs = w.blocks.filter(b => b[3] !== 'cloud'); const up = bs.filter(b => b[1] >= 1); if (up.length >= 4) bs = up; if (bs.length < 4) return;
    const q = (a, f) => a[Math.floor((a.length - 1) * f)], xs = bs.map(b => b[0]).sort((a, b) => a - b), zs = bs.map(b => b[2]).sort((a, b) => a - b), ys = bs.map(b => b[1]).sort((a, b) => a - b);
    const x0 = q(xs, 0.05), x1 = q(xs, 0.95) + 1, z0 = q(zs, 0.05), z1 = q(zs, 0.95) + 1;
    view.tx = (x0 + x1) / 2; view.tz = (z0 + z1) / 2; view.ty = Math.max(0, q(ys, 0.5));
    const narrow = matchMedia('(max-width: 700px)').matches;
    view.dist = Math.max(16, Math.min(80, Math.max(x1 - x0, z1 - z0) * (narrow ? 1.25 : 0.95) + 6));
  }
  function open(w) {
    world = w; undo = []; redo = []; dirty = false; sel = null; view = { yaw: 0.8, pitch: 0.75, dist: 26, tx: 0, ty: 0, tz: 4 };
    try { const u = JSON.parse(sessionStorage.getItem(UKEY) || 'null'); if (u && u.id === w.id) { undo = u.undo || []; redo = u.redo || []; } } catch {}
    try { localStorage.setItem(OKEY, w.id); } catch {}
    const sp = w.blocks.find(b => b[3] === 'spawn'); if (sp) { view.tx = sp[0]; view.tz = sp[2] + 4; }
    fitWorld(w);
    if (C()) C().close(); $('#st-home').hidden = true; $('#st-edit').hidden = false; $('#st-name').value = world.name;
    resetScene(); tools(); insp(); count(); hier(); status(ctx.signedIn() ? 'Saved to your account' : 'Saved on this computer', 'ok');
    log(`Opened “${w.name}” (${w.blocks.length} things)`);
  }

  // ---------- my games (projects) ----------
  // a 3D game ELIX made (a recipe played by the Zany Engine) gets its own card: a little scene banner in the map's colors
  const E3_MAP = { city: ['#6aa9ff', '#cfe6ff', '🏙️'], forest: ['#1f9d5a', '#a6e3a1', '🌲'], desert: ['#e0a548', '#f8e2b0', '🌵'], snow: ['#8fc4ff', '#ffffff', '❄️'], moon: ['#1b1f3a', '#5a5f8a', '🌙'], castle: ['#6a5a8a', '#c9b6e4', '🏰'], beach: ['#2fb3d0', '#ffe6a8', '🏖️'], lava: ['#6a1a0c', '#f26b3a', '🌋'], candy: ['#ff8ec0', '#ffe0f2', '🍭'] };
  const E3_GEN = { blaster: ['💥', 'Blaster'], obby: ['🧗', 'Obby'], racer: ['🏎️', 'Kart race'], defense: ['🛡️', 'Tower defense'], space: ['🚀', 'Space shooter'] };
  function echo3dCard(p, d) {
    const f = p && p.files && p.files.find(x => x.n === 'recipe.json');
    if (!f || !p.files.some(x => x.n === 'engine.js')) return null;
    let r = {}; try { r = JSON.parse(f.c) || {}; } catch {}
    const m = E3_MAP[r.genre === 'space' ? 'moon' : r.map] || E3_MAP.city, g = E3_GEN[r.genre] || ['🎮', '3D game'], night = r.time === 'night' || r.genre === 'space';
    const bg = (night ? 'linear-gradient(rgba(8,12,40,.45), rgba(8,12,40,.45)), ' : '') + `linear-gradient(160deg, ${m[0]}, ${m[1]})`;
    const ban = h('div', { class: 'st-e3-ban' + (night ? ' night' : ''), style: `background:${bg}` }, h('span', { class: 'st-e3-gen', text: g[0] }), h('span', { class: 'st-e3-map', text: m[2] }), h('span', { class: 'st-e3-tag', text: '3D · ELIX' }));
    return h('div', { class: 'st-card st-card-e3', 'data-genre': r.genre || '' }, ban,
      h('b', { text: p.name }), h('small', { text: `${g[1]}${r.map && r.genre !== 'space' ? ' · ' + r.map[0].toUpperCase() + r.map.slice(1) : ''} · ${d(p.updated || Date.now())}` }),
      h('div', { class: 'st-card-acts' },
        h('button', { class: 'btn primary small', onclick: () => C().open(p) }, '✏️ Change'),
        h('button', { class: 'btn ghost small', onclick: () => C().open(p, true), disabled: !p.code }, '▶ Play'),
        h('button', { class: 'btn ghost small', title: 'Make a copy', onclick: () => { C().copy(p); home(); } }, '⧉'),
        h('button', { class: 'btn ghost small', title: 'Delete', onclick: async () => { if (await ctx.ask(`Delete “${p.name}”? This can’t be undone.`)) { await C().del(p); home(); } } }, '🗑')));
  }
  // pictures of your worlds on the My games cards (drawn once per change, kept while the page is open)
  const cardPics = new Map(); let picsBusy = false;
  const picKey = w => w.id + ':' + (w.updated || 0) + ':' + w.blocks.length + ':' + w.sky + ':' + (w.terrain ? w.terrain.h.length : 0);
  async function drawCardPics() {
    if (picsBusy) return; const todo = worlds.filter(w => !cardPics.has(picKey(w)) && (w.terrain || w.blocks.some(b => b[3] !== 'spawn'))).slice(0, 24);
    if (!todo.length) return; picsBusy = true;
    try {
      await worldShots(todo.map(w => [picKey(w), w]), (k, url) => {
        cardPics.set(k, url); const w = worlds.find(x => picKey(x) === k), el = w && document.querySelector(`.st-card-w[data-id="${CSS.escape(w.id)}"] .st-wban`);
        if (el) { el.querySelector('img').src = url; el.classList.add('on'); }
      }, 400, 170);
    } catch {} finally { picsBusy = false; }
  }
  function home() {
    stopTest(); if (C()) C().close(); closeEcho(); $('#st-edit').hidden = true; $('#st-home').hidden = false; sel = null;
    try { localStorage.removeItem(OKEY); } catch {}
    const G = P().GAME_TYPES, d = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    $('#st-cards').replaceChildren(
      h('button', { class: 'st-card st-new', onclick: newGame }, h('span', { class: 'st-big', text: '＋' }), h('b', { text: 'New game' }), h('small', { text: worlds.length >= MAXW ? `Up to ${MAXW} games. Delete one first.` : 'Describe it, or pick a template' })),
      ...worlds.map(w => { const g = G[w.game.type], pk = picKey(w), pic = cardPics.get(pk); return h('div', { class: 'st-card st-card-w', 'data-id': w.id },
        h('div', { class: 'st-wban' + (pic ? ' on' : '') }, h('img', { class: 'st-wpic', alt: '', src: pic || '' }), h('span', { class: 'st-big', text: g.icon })), h('b', { text: w.name }), h('small', { text: `${g.name} · ${w.blocks.length} ${w.blocks.length === 1 ? 'thing' : 'things'} · ${d(w.updated || Date.now())}` }),
        h('div', { class: 'st-card-acts' },
          h('button', { class: 'btn primary small', onclick: () => open(w) }, '✏️ Build'),
          h('button', { class: 'btn ghost small', onclick: () => { open(w); test(); } }, '▶ Play'),
          h('button', { class: 'btn ghost small', title: 'Make a copy', onclick: () => copyGame(w) }, '⧉'),
          h('button', { class: 'btn ghost small', title: 'Delete', onclick: () => delGame(w) }, '🗑'))); }),
      ...(C() ? C().list() : []).map(p => echo3dCard(p, d) || h('div', { class: 'st-card st-card-code' },
        h('div', { class: 'st-cban' }, h('span', { class: 'st-big', text: '💻' }), h('code', { text: '</>' })), h('b', { text: p.name }), h('small', { text: `Code game · ${p.code ? Math.max(1, Math.round(new Blob([p.code]).size / 1024)) + ' KB' : 'empty'} · ${d(p.updated || Date.now())}` }),
        h('div', { class: 'st-card-acts' },
          h('button', { class: 'btn primary small', onclick: () => C().open(p) }, '✏️ Code'),
          h('button', { class: 'btn ghost small', onclick: () => C().open(p, true), disabled: !p.code }, '▶ Play'),
          h('button', { class: 'btn ghost small', title: 'Make a copy', onclick: () => { C().copy(p); home(); } }, '⧉'),
          h('button', { class: 'btn ghost small', title: 'Delete', onclick: async () => { if (await ctx.ask(`Delete “${p.name}”? This can’t be undone.`)) { await C().del(p); home(); } } }, '🗑')))));
    if (!worlds.length && !(C() && C().list().length)) $('#st-cards').append(h('div', { class: 'st-welcome' },
      h('b', { text: '👋 Welcome to Zany Studio!' }),
      h('small', { text: 'Build a 3D world with blocks and play it as your avatar, or make any game with code together with ELIX, the AI helper.' }),
      h('div', { class: 'st-card-acts' }, h('button', { class: 'btn primary small', onclick: newGame }, '🧱 Make a 3D game'), h('button', { class: 'btn ghost small', onclick: () => codeGame('') }, '💻 Code with ELIX')),
      quickRow()));
    $('#st-where').textContent = ctx.signedIn() ? 'Your games save to your account.' : 'Your games save on this computer. Sign in to keep them everywhere.';
    setTimeout(drawCardPics, 300);
  }
  function newGame() {
    if (worlds.length >= MAXW) { ctx.toast(`You can keep up to ${MAXW} games. Delete one first.`); return; }
    const G = P().GAME_TYPES, Z = window.ZanyGen;
    const ta = h('textarea', { id: 'st-desc', class: 'st-desc', maxlength: '300', rows: '3', placeholder: 'Tell me your game! Like: ' + Z.EXAMPLES[0] });
    ta.value = lastDesc;
    const make = async () => {
      const text = ta.value.trim(); if (text.length < 3) { ctx.toast('Write a few words about your game first.'); ta.focus(); return; }
      roll = text === lastDesc ? roll + 1 : 0; lastDesc = text;
      // signed in: ask Gemini for a plan (supabase/053); anything wrong -> make it without AI
      let ai = null, why = '';
      if (ctx.signedIn() && ctx.ACC.studioAI) {
        const b = dl.querySelector('#st-make'); b.disabled = true; b.textContent = '✦ ELIX is thinking…';
        try { ai = await ctx.ACC.studioAI(text); } catch (e) {
          const m = String((e && e.message) || e);
          why = /daily limit/.test(m) ? 'You used the AI 20 times today, so I made it the quick way.' : /parent ok/.test(m) ? 'The AI opens after a parent says OK, so I made it the quick way.' : 'The AI is resting, so I made it the quick way.';
        }
        b.disabled = false; b.textContent = '✨ Make my game';
      }
      const r = Z.make(text, roll, ai), w = { ...r.world, id: uid(), updated: Date.now() };
      dl.close(); worlds.unshift(w); await persist(true); open(w);
      ctx.toast(`✨ Made: ${r.said}. ${why || 'Change anything you like!'}`);
    };
    const dl = h('dialog', { class: 'confirm st-pick' }, h('h3', { text: '✨ Tell me your game idea' }),
      h('label', { class: 'sr', for: 'st-desc', text: 'Describe your game' }), ta,
      h('p', { class: 'note', text: ctx.signedIn() ? 'Google’s AI reads your words to plan the game. Don’t write names or anything about real people.' : 'Sign in to let the AI plan it. Without signing in, it’s made the quick way.' }),
      h('div', { class: 'chips st-ex' }, ...Z.EXAMPLES.slice(0, 4).map(e => h('button', { class: 'chip', type: 'button', onclick: () => { ta.value = e; ta.focus(); } }, e))),
      h('div', { class: 'si-actions' }, h('button', { class: 'btn primary', id: 'st-make', onclick: make }, '✨ Make my 3D game'),
        h('button', { class: 'btn ghost', id: 'st-make-code', title: 'ELIX writes the game as code that you can change', onclick: () => { const t = ta.value.trim(); dl.close(); codeGame(t); } }, '💻 Code it with ELIX')),
      h('p', { class: 'note st-codenote', text: '💻 Code it with ELIX: ELIX writes the whole game as code (3D blaster, kart race, soccer, snake and more). Then just ask for changes.' }),
      h('h3', { text: '🎮 Or pick a ready-made game: play it, then make it yours' }),
      h('div', { class: 'st-start-grid' }, ...Object.entries(STARTERS).map(([k, S]) => h('button', { class: 'st-card st-sc', 'data-k': k, onclick: async () => {
        dl.close(); const w = fromStarter(k); worlds.unshift(w); await persist(true); open(w); ctx.toast(`${S.icon} ${S.name}: press ▶ Play to try it, then change anything!`); playNudge();
      } }, h('div', { class: 'st-scimg' }, starterShots.has(k) ? h('img', { src: starterShots.get(k), alt: '' }) : h('span', { class: 'st-big', text: S.icon })), h('b', { text: `${S.icon} ${S.name}` }), h('small', { text: S.blurb })))),
      h('details', { class: 'st-tmpl' }, h('summary', { text: '📄 Or start almost empty (pick a game type)' }),
        h('div', { class: 'st-pick-grid' }, ...Object.keys(G).map(k => h('button', { class: 'st-card', onclick: async () => {
          dl.close(); const w = fromTemplate(k, `My ${G[k].name.toLowerCase()} ${worlds.filter(x => x.game.type === k).length + 1}`);
          worlds.unshift(w); await persist(true); open(w); setTimeout(() => startTour(), 600);
        } }, h('span', { class: 'st-big', text: G[k].icon }), h('b', { text: G[k].name }), h('small', { text: G[k].blurb }))))),
      h('div', { class: 'si-actions' }, h('button', { class: 'btn ghost', onclick: () => dl.close() }, 'Cancel')));
    dl.addEventListener('close', () => setTimeout(() => dl.remove(), 0)); document.body.append(dl); dl.showModal();
    const need = Object.keys(STARTERS).filter(k => !starterShots.has(k)).map(k => [k, P().clean(STARTERS[k].make())]);
    if (need.length) worldShots(need, (k, url) => { starterShots.set(k, url); const box = dl.querySelector(`.st-sc[data-k="${k}"] .st-scimg`); if (box) box.replaceChildren(h('img', { src: url, alt: '' })); });
  }
  const C = () => window.ZanyCode;
  function codeGame(first) {
    if (!C()) { ctx.toast('Couldn’t open the code editor. Refresh and try again.'); return; }
    stopTest(); closeEcho(); $('#st-edit').hidden = true;
    const p = C().create('', first && first.length > 2 ? first : ''); if (!p) home();
  }
  async function copyGame(w) {
    if (worlds.length >= MAXW) { ctx.toast(`You can keep up to ${MAXW} games. Delete one first.`); return; }
    const c = { ...JSON.parse(JSON.stringify(w)), id: uid(), updated: Date.now(), name: P().clean({ name: (w.name + ' copy').slice(0, 30) }).name };
    worlds.unshift(c); await persist(true); home();
  }
  async function delGame(w) {
    if (!(await ctx.ask(`Delete “${w.name}”? This can’t be undone.`))) return;
    worlds = worlds.filter(x => x.id !== w.id); await persist(true); home();
  }

  // ---------- game settings: type, weapon, balance ----------
  const KN = { hp: '❤️ Your hearts', speed: '🏃 Your speed', jump: '🦘 Jump height', dmg: '💪 Weapon damage', rate: '⚡ Attack speed', range: '📏 Weapon reach', ehp: '🧟 Enemy health', edmg: '💢 Enemy damage', espeed: '👣 Enemy speed', waves: '🌀 Waves to win' };
  function settings() {
    const g = JSON.parse(JSON.stringify(world.game)), G = P().GAME_TYPES, combat = () => P().COMBAT(g.type), A = window.ZanyAvatar;
    let tab = 'game', foe = world.blocks.some(b => b[3] === 'fighter') && !world.blocks.some(b => b[3] === 'zombie' || b[3] === 'spawner') ? 'fighter' : 'zombie';
    const body = h('div', { class: 'st-set' }), tabs = h('div', { class: 'chips st-tabs' }), cv = h('canvas', { class: 'st-prev', width: '240', height: '240', 'aria-label': 'Preview' });
    const chips = (list, cur, set, label = x => x) => h('div', { class: 'chips' }, ...list.map(k => h('button', { class: 'chip', 'aria-pressed': String(cur === k), onclick: () => { set(k); draw(); } }, label(k))));
    const swatch = (pal, cur, set, name) => h('div', { class: 'av-sw' }, ...pal.map((c, i) => h('button', { class: 'av-dot', style: 'background:' + c, 'aria-label': name + ' ' + c, 'aria-pressed': String(cur === i || cur === c), onclick: () => { set(i, c); draw(); } })));
    const capw = x => x[0].toUpperCase() + x.slice(1);
    // a small 3D preview of the weapon in your avatar's hand, or of the enemy
    let pr = null;
    const preview = () => {
      if (!THREE) return;
      if (!pr) { pr = { ren: new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }), cam: new THREE.PerspectiveCamera(35, 1, 0.1, 50), raf: 0, t0: performance.now() }; pr.ren.setPixelRatio(Math.min(2, devicePixelRatio || 1)); pr.ren.setSize(240, 240, false); }
      const sc = new THREE.Scene(); P().lights(THREE, sc, 'day', { dome: false }); sc.background = null;
      const grp = new THREE.Group(); sc.add(grp);
      if (tab === 'weapon') {
        if (g.weapon !== 'none') {
          const w = P().weaponModel(THREE, g.weapon, P().COLORS[g.wcolor], g), box = new THREE.Box3().setFromObject(w), c = box.getCenter(new THREE.Vector3());
          w.position.sub(c); const holder = new THREE.Group(); holder.add(w); holder.rotation.z = Math.PI; holder.rotation.x = 0.2; grp.add(holder);
          const sz = box.getSize(new THREE.Vector3()), m = Math.max(sz.x, sz.y, sz.z);
          pr.cam.position.set(0, 0.15, m * 2.1 + 0.4); pr.cam.lookAt(0, 0, 0);
        } else { const av = A.build(THREE, A.local()); grp.add(av); pr.cam.position.set(0, 1.6, 4.6); pr.cam.lookAt(0, 1.1, 0); }
      } else {
        P().useGame(g);
        const ch = P().charModel(THREE, foe, foe === 'zombie' ? 0 : 7);
        if (foe === 'zombie') for (const a of ['armL', 'armR']) ch.getObjectByName(a).rotation.x = -1.4;
        grp.add(ch); const bb = new THREE.Box3().setFromObject(ch), cy = (bb.min.y + bb.max.y) / 2, hh = bb.max.y - bb.min.y; pr.cam.position.set(0, cy + 0.3, hh * 1.9 + 1); pr.cam.lookAt(0, cy, 0);
      }
      pr.sc = sc; pr.grp = grp;
      cancelAnimationFrame(pr.raf);
      const step = () => { if (!cv.isConnected) return; pr.grp.rotation.y = (performance.now() - pr.t0) / 1400; pr.ren.render(pr.sc, pr.cam); pr.raf = requestAnimationFrame(step); };
      pr.raf = requestAnimationFrame(step);
    };
    const draw = () => {
      if (!combat() && tab !== 'game') tab = 'game';
      tabs.replaceChildren(...[['game', '⚙️ Game'], ['weapon', '🗡️ Weapon design'], ['enemy', '🧟 Enemy design']].filter(([k]) => k === 'game' || combat()).map(([k, t]) => h('button', { class: 'chip', 'aria-pressed': String(tab === k), onclick: () => { tab = k; draw(); } }, t)));
      const rows = [];
      if (tab === 'game') {
        const moodBox = h('div', {}); const moodDraw = () => moodBox.replaceChildren(moodCards(moodDraw));
        moodDraw();
        rows.push(h('h4', { text: 'Mood (sky, fog and weather)' }), moodBox);
        const sp = world.blocks.find(b => b[3] === 'spawn');
        rows.push(h('h4', { text: 'Start' }), h('div', { class: 'st-startrow' }, h('span', { text: sp ? '⭐ Players start on the Start pad.' : '⚠️ There is no Start pad yet. Add one from Things.' }),
          sp ? h('button', { class: 'chip', type: 'button', id: 'st-findstart', onclick: () => { dl.close(); selectKeys([key(sp[0], sp[1], sp[2])]); focusSel(); } }, '📍 Find the start') : null));
        rows.push(h('h4', { text: 'Game type' }), chips(Object.keys(G), g.type, k => { g.type = k; }, k => `${G[k].icon} ${G[k].name}`), h('p', { class: 'note', text: G[g.type].blurb }));
        if (combat()) rows.push(h('h4', { text: 'Weapon' }), chips(Object.keys(P().WEAPONS), g.weapon, k => { g.weapon = k; }, k => P().WEAPONS[k]));
        rows.push(h('h4', { text: 'Balance' }));
        const hpBh = world.blocks.some(b => b[8] && b[8].bh && b[8].bh.some(x => x.k === 'hurt' || x.k === 'chase' || x.k === 'heal'));
        const show = ['speed', 'jump'].concat(combat() ? ['hp', 'dmg', 'rate', 'range', 'ehp', 'edmg', 'espeed'] : hpBh ? ['hp'] : []).concat(g.type === 'action' ? ['waves'] : []);
        for (const k of show) {
          const [, lo, hi] = P().KNOBS[k], v = h('b', { text: String(g[k]) });
          const r = h('input', { type: 'range', min: String(lo), max: String(hi), step: '1', 'aria-label': KN[k] }); r.value = String(g[k]);
          r.addEventListener('input', () => { g[k] = +r.value; v.textContent = r.value; });
          rows.push(h('label', { class: 'st-knob' }, h('span', { text: KN[k] }), r, v));
        }
        rows.push(h('button', { class: 'chip', onclick: () => { const d = P().cleanGame(null), t = TEMPLATES[g.type]().game; for (const k in P().KNOBS) g[k] = k in t ? t[k] : d[k]; draw(); } }, '↺ Normal balance'));
        rows.push(h('h4', { text: 'Rules' }));
        const rule = (label, list, cur, set, name) => rows.push(h('div', { class: 'st-rule' }, h('span', { text: label }), chips(list, cur, set, name)));
        rule('🧡 Lives', [0, 1, 3, 5, 9], g.lives || 0, k => { if (k) g.lives = k; else delete g.lives; }, k => k ? String(k) : '∞ Endless');
        rule('⭐ Score to win', [0, 5, 10, 20, 50, 100], g.sgoal || 0, k => { if (k) g.sgoal = k; else delete g.sgoal; }, k => k ? String(k) : 'Off');
        rule('⏳ Time limit', [0, 30, 60, 120, 180, 300], g.tlimit || 0, k => { if (k) g.tlimit = k; else delete g.tlimit; }, k => !k ? 'Off' : k < 60 ? k + ' s' : k / 60 + ' min');
        if (g.tlimit) rule('When time runs out', ['lose', 'win'], g.tmode === 'win' ? 'win' : 'lose', k => { if (k === 'win') g.tmode = 'win'; else delete g.tmode; }, k => k === 'win' ? '🏆 You win (survive!)' : '💀 Game over');
        rows.push(h('p', { class: 'note', text: 'Score: coins give 1, chests 5, and things with the ⭐ Collectible behavior give their points.' }));
        rows.push(h('h4', { text: 'Music' }), chips(Object.keys(P().MUSIC), g.music || 'none', k => { if (k === 'none') { delete g.music; P().Sound.stopMusic(); } else { g.music = k; P().Sound.unlock(); P().Sound.music(k); } }, k => P().MUSIC[k]));
      } else if (tab === 'weapon') {
        rows.push(h('h4', { text: 'Weapon' }), chips(Object.keys(P().WEAPONS), g.weapon, k => { g.weapon = k; }, k => P().WEAPONS[k]));
        if (g.weapon !== 'none') {
          const W = P().WSHAPES[g.weapon];
          rows.push(h('h4', { text: 'Shape' }), chips([0, 1, 2], g.wshape, k => { g.wshape = k; }, k => W[k]),
            h('h4', { text: 'Size' }), chips([1, 2, 3], g.wsize, k => { g.wsize = k; }, k => ['Small', 'Normal', 'Big'][k - 1]),
            h('h4', { text: 'Main color' }), swatch(P().COLORS, g.wcolor, i => { g.wcolor = i; }, 'Main color'),
            h('h4', { text: g.weapon === 'sword' || g.weapon === 'hammer' || g.weapon === 'staff' ? 'Handle color' : 'Barrel color' }), swatch(P().COLORS, g.wcolor2, i => { g.wcolor2 = i; }, 'Second color'),
            h('h4', { text: 'Glow' }), chips([false, true], !!g.wglow, k => { g.wglow = k; }, k => k ? '✨ Glowing' : 'Plain'));
        }
      } else {
        const lk = foe === 'zombie' ? 'zlook' : 'flook', L = g[lk] || {};
        const set = (k, v) => { g[lk] = { ...(g[lk] || {}), [k]: v }; };
        rows.push(h('h4', { text: 'Which enemy' }), chips(['zombie', 'fighter'], foe, k => { foe = k; }, k => k === 'zombie' ? '🧟 Zombie' : '🥷 Fighter'));
        for (const k of ['face', 'hair', 'hat', 'shirt', 'pants', 'shoes']) rows.push(h('h4', { text: capw(k) }), chips(A.OPT[k], L[k] || (k === 'face' ? (foe === 'zombie' ? 'square' : 'visor') : null), v => set(k, v), capw));
        for (const [k, n] of [['body', 'Body'], ['eyes', 'Eyes'], ['trim', foe === 'fighter' ? 'Team color' : 'Trim'], ['hairColor', 'Hair color'], ['hatColor', 'Hat color'], ['shirtColor', 'Shirt color'], ['pantsColor', 'Pants color'], ['shoeColor', 'Shoe color']]) rows.push(h('h4', { text: n }), swatch(A.PALETTE, L[k], (i, c) => set(k, c), n));
        if (foe === 'fighter') rows.push(h('h4', { text: 'Fighter’s weapon' }), chips(P().FWEAPONS, g.fweapon, k => { g.fweapon = k; }, k => k === 'none' ? 'No weapon' : P().WEAPONS[k]));
        rows.push(h('div', { class: 'chips' }, h('button', { class: 'chip', onclick: () => { const r = A.random(); g[lk] = {}; for (const k of ['face', 'hair', 'hat', 'shirt', 'pants', 'shoes', 'body', 'eyes', 'trim', 'hairColor', 'hatColor', 'shirtColor', 'pantsColor', 'shoeColor']) g[lk][k] = r[k]; draw(); } }, '🎲 Random'),
          h('button', { class: 'chip', onclick: () => { delete g[lk]; draw(); } }, '↺ Normal look')));
      }
      body.replaceChildren(...rows);
      cv.hidden = tab === 'game'; if (tab !== 'game') preview();
    };
    const dl = h('dialog', { class: 'confirm st-setd' }, h('h3', { text: '⚙️ Game settings' }), tabs, h('div', { class: 'st-setwrap' }, cv, body), h('div', { class: 'si-actions' }, h('button', { class: 'btn primary', onclick: () => dl.close() }, 'Done')));
    dl.addEventListener('close', () => {
      if (pr) { cancelAnimationFrame(pr.raf); pr.ren.dispose(); }
      P().Sound.stopMusic();
      world.game = P().cleanGame(g); dirty = true; autosave(); resetScene(); tools(); insp(); log('Game settings changed.'); setTimeout(() => dl.remove(), 0);
    });
    document.body.append(dl); dl.showModal(); draw();
  }

  // ---------- ELIX in the 3D builder: "add 5 trees", "remove all rocks", "make it night" ----------
  let echoBox = null;
  function closeEcho() { if (echoBox) { echoBox.remove(); echoBox = null; const b = $('#st-echo'); if (b) b.setAttribute('aria-pressed', 'false'); } }
  function toggleEcho() {
    if (echoBox) { closeEcho(); return; }
    const msgs = h('div', { class: 'cd-msgs' }), inp = h('input', { maxlength: '200', autocomplete: 'off', placeholder: 'Like: add 5 trees', 'aria-label': 'Message to ELIX' });
    const add = (who, text) => { msgs.append(h('div', { class: 'cd-msg cd-' + (who === 'me' ? 'me' : 'bot') }, who === 'echo' ? (window.ZanyEcho.ui ? window.ZanyEcho.ui.avatar() : h('span', { class: 'cd-av', text: '✦' })) : null, h('p', { text }))); msgs.scrollTop = msgs.scrollHeight; };
    const go = text => { text = String(text || '').trim().slice(0, 200); if (!text) return; inp.value = ''; add('me', text); add('echo', echoDo(text)); };
    const K = false, EG = { obby: ['add 3 checkpoints', 'add 5 jump pads'], race: ['add 4 speed pads', 'add 10 trees'], action: ['add 5 zombies', 'add 3 hearts'], fight: ['add 3 zombies', 'add 10 coins'], adventure: ['add 10 coins', 'add 3 zombies'], hangout: ['add 5 trees', 'add 4 lamps'] };
    const eg = [...new Set([...(EG[world.game.type] || []), 'add 5 trees', world.sky === 'night' ? 'make it day' : 'make it night', 'add 10 coins'])].slice(0, 4);
    echoBox = h('div', { class: 'st-echo3d', role: 'dialog', 'aria-label': 'ELIX helper' },
      h('div', { class: 'cd-eh' }, window.ZanyEcho.ui ? window.ZanyEcho.ui.head('builds with you') : h('b', { text: 'ELIX' }), h('button', { class: 'st-tb cd-sm', type: 'button', 'aria-label': 'Close ELIX', onclick: closeEcho }, '✕')),
      msgs, h('div', { class: 'cd-chips' }, ...eg.map(e => h('button', { type: 'button', class: 'st-cat', onclick: () => go(e) }, e))),
      h('form', { class: 'cd-form', onsubmit: e => { e.preventDefault(); go(inp.value); } }, inp, h('button', { class: 'st-tb st-go', type: 'submit' }, 'Send')));
    add('echo', K ? '' : 'Hi! Tell me what to add to your world, like “add 5 trees” or “나무 5그루 넣어줘”. Ctrl+Z undoes anything I do.');
    $('.st-ed .st-view').append(echoBox); $('#st-echo').setAttribute('aria-pressed', 'true'); setTimeout(() => inp.focus(), 30);
  }
  function echoDo(text) {
    const E = window.ZanyEcho; if (!E) return 'ELIX isn’t loaded. Refresh and try again.';
    const kr = kitAsk(text); if (kr) return kr;
    const r = E.world(text, T()); if (!r) return '…';
    if (r.say) return r.say;
    const K = r.K, nm = T()[r.type] ? T()[r.type].name.toLowerCase() : '';
    if (r.op === 'sky') { world.sky = r.sky; dirty = true; autosave(); resetScene(); insp(); log('ELIX: sky ' + r.sky); return K ? { night: '밤으로 바꿨어요! 🌙', sunset: '노을로 바꿨어요! 🌅', day: '낮으로 바꿨어요! ☀️' }[r.sky] : { night: 'It’s night now! 🌙', sunset: 'Sunset it is! 🌅', day: 'It’s daytime! ☀️' }[r.sky]; }
    if (r.op === 'count') { const n = world.blocks.filter(b => b[3] === r.type).length; return K ? `${nm} ${n}개 있어요.` : `There ${n === 1 ? 'is' : 'are'} ${n} ${nm}${n === 1 ? '' : 's'}.`; }
    if (r.op === 'remove') {
      const n = world.blocks.filter(b => b[3] === r.type).length; if (!n) return K ? '그건 지금 하나도 없어요.' : `There aren’t any ${nm}s right now.`;
      if (r.type === 'spawn') return K ? '⭐ 시작은 지울 수 없어요.' : 'I can’t remove the ⭐ Start.';
      change(() => { for (const b of world.blocks.filter(b => b[3] === r.type)) delMesh(b[0], b[1], b[2]); world.blocks = world.blocks.filter(b => b[3] !== r.type); });
      refreshSel(); insp(); log(`ELIX removed ${n} × ${T()[r.type].name}`);
      return K ? `${n}개 지웠어요! (Ctrl+Z로 되돌릴 수 있어요)` : `Removed ${n}! (Ctrl+Z brings them back)`;
    }
    const n = echoAdd(r.type, r.n);
    if (!n) return K ? '놓을 빈자리를 찾지 못했어요. 카메라를 빈 땅 쪽으로 옮기고 다시 말해 줘요.' : 'I couldn’t find empty space. Point the camera at open ground and ask again.';
    return K ? `${n}개 놓았어요! 화면 가운데 근처에 있어요. (Ctrl+Z로 되돌릴 수 있어요)` : `Added ${n}! They’re near the middle of your view. (Ctrl+Z undoes it)`;
  }
  // "add 10 crystal lamps" / "수정 램프 10개 넣어줘": ELIX finds the Block Kit block whose words fit best
  const KNUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twenty: 20, some: 5, few: 3, lots: 12, many: 12, 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10 };
  function kitAsk(text) {
    const K = ZK(), t = String(text || ''); if (!K) return null;
    if (!/\b(?:add|put|place|make|build|give|more)\b|넣어|놓아|추가|만들어|깔아|쌓아|세워/i.test(t)) return null;
    let n = 1; const d = t.match(/\d+/); if (d) n = +d[0]; else for (const [w, v] of Object.entries(KNUM)) if (new RegExp('(?:^|\\s)' + w + '(?:\\s|개|$)', 'i').test(' ' + t + ' ')) { n = v; break; }
    const qx = t.replace(/\d+/g, ' ').replace(/\b(?:add|put|place|make|build|give|more|me|please|some|a|an|the|of|lots|many|few|one|two|three|four|five|six|seven|eight|nine|ten|twenty|in|on|here|there|my|world|new|to|it)\b/gi, ' ')
      .replace(/넣어\S*|놓아\S*|추가\S*|만들어\S*|깔아\S*|쌓아\S*|세워\S*|(?:^|\s)(?:한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)(?=\s|개)|개|줘|주세요|좀/g, ' ');
    const r = K.find(qx); if (!r.ids.length || r.unknown.length || !r.dims) return null;
    const plain = window.ZanyEcho && window.ZanyEcho.world ? window.ZanyEcho.world(text, T()) : null;
    if (r.dims < 2 && plain && plain.op) return null; // "add 5 trees": a normal thing wins when only one word fits
    const id = K.sort(r.ids, 'pop', KIT.uses)[0], ko = /[가-힣]/.test(t), placed = echoAdd('kit', Math.max(1, Math.min(30, n)), { kid: id });
    if (!placed) return ko ? '놓을 빈자리를 찾지 못했어요. 카메라를 빈 땅 쪽으로 옮기고 다시 말해 줘요.' : 'I couldn’t find empty space. Point the camera at open ground and ask again.';
    return ko ? `🧩 ${K.name(id, true)} ${placed}개 놓았어요! 화면 가운데 근처에 있어요. (Ctrl+Z로 되돌릴 수 있어요)` : `🧩 Added ${placed} × ${K.name(id)}! They’re near the middle of your view. (Ctrl+Z undoes it)`;
  }
  // put n things on free ground (or on flat floor) around the middle of the view
  function echoAdd(type, n, pr) {
    const TT = T()[type], sz = type === 'kit' && ZK() ? ZK().def((pr && pr.kid) || 0).slice() : TT.def ? TT.def.slice() : [1, 1, 1], col = defColor(type), sp = Math.max(sz[0], sz[2]) + 1;
    const FLOOR = new Set(['block', 'grass', 'dirt', 'sand', 'snow', 'stone', 'brick', 'planks', 'glass', 'ice']);
    const cx = Math.round(view.tx), cz = Math.round(view.tz), cand = [];
    for (let r = 1; r <= 14; r++) for (let i = -r; i <= r; i++) for (const [dx, dz] of [[i, -r], [i, r], [-r, i], [r, i]]) cand.push([cx + dx * sp + Math.round((Math.random() - 0.5) * (sp - 1)), cz + dz * sp + Math.round((Math.random() - 0.5) * (sp - 1)), Math.hypot(dx, dz) + Math.random() * 1.5]);
    cand.sort((a, b) => a[2] - b[2]);
    const placed = [], seen = new Set();
    for (const [x, z] of cand) {
      if (placed.length >= n || world.blocks.length + placed.length >= P().MAX) break;
      const k0 = x + ',' + z; if (seen.has(k0)) continue; seen.add(k0);
      const all = world.blocks.concat(placed); let top = 0, bad = false;
      for (const b of all) {
        const E = P().ext(b);
        if (x + sz[0] - 1 < b[0] || x > b[0] + E.ex - 1 || z + sz[2] - 1 < b[2] || z > b[2] + E.ez - 1) continue;
        if (!FLOOR.has(b[3]) || E.ey > 1) { bad = true; break; }
        top = Math.max(top, b[1] + E.ey);
      }
      if (bad || top > 3) continue;
      const nb = P().clean({ blocks: [[x, top, z, type, col, 0, type === 'bot' ? 'Hi!' : null, sz, pr || null]] }).blocks[0];
      if (!nb || find(nb[0], nb[1], nb[2]) >= 0) continue;
      placed.push(nb);
    }
    if (!placed.length) return 0;
    change(() => { for (const b of placed) { world.blocks.push(b); addMesh(b); } });
    log(`ELIX added ${placed.length} × ${nameOf(placed[0])}`); hierSoon();
    return placed.length;
  }

  // ---------- test, play with friends, send in ----------
  function canPlay() { if (!world.blocks.some(b => b[3] === 'spawn')) { ctx.toast('Add a ⭐ Start block first.'); return false; } return true; }
  function test(from) {
    if (!canPlay()) return;
    $('#st-play').hidden = false; $('#st-edit').hidden = true; $('#st-home').hidden = true; $('#st-room').textContent = 'Testing with your avatar.';
    player = P().start(THREE, $('#st-play-stage'), world, { look: window.ZanyAvatar.local(), onExit: stopTest, onShot: setShot, from: Array.isArray(from) ? from : null });
    if (Array.isArray(from)) ctx.toast('📍 Playing from here. Published games still start at ⭐ Start.');
  }
  function stopTest() {
    if (afterPlayTip && player) { afterPlayTip = false; setTimeout(() => { if (world && !$('#st-edit').hidden) ctx.toast(matchMedia('(max-width:700px)').matches ? '🧱 Now make it yours: tap 🧱 Things, pick one, then tap the world!' : '🧱 Now make it yours: pick a thing on the left and click the world. ✏️ Draw builds many at once!'); }, 250); }
    leaveRoom(); if (player) { player.stop(); player = null; }
    if (!$('#st-play').hidden) { $('#st-play').hidden = true; if (world) $('#st-edit').hidden = false; }
  }
  // Friends: a room code; the host sends the world, everyone shares where they are. Nicknames only, no chat.
  const CODE_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const newCode = () => Array.from({ length: 5 }, () => CODE_ABC[Math.floor(Math.random() * CODE_ABC.length)]).join('');
  function roomOk() {
    if (!ctx.signedIn()) { ctx.toast('Sign in to play with friends.'); return null; }
    const rt = ctx.ACC.realtime; if (!rt) { ctx.toast('Online play opens after a parent says OK.'); return null; }
    return rt;
  }
  function joinChannel(rt, code, host) {
    const me = { id: uid(), nick: (ctx.ACC.profile && ctx.ACC.profile.nickname) || 'Player', look: window.ZanyAvatar.local() };
    const ch = rt.channel('zs-' + code, { config: { broadcast: { self: false } } });
    net = { rt, ch, code, host, me, timer: 0, peers: new Set(), w: null };
    ch.on('broadcast', { event: 'pos' }, ({ payload: p }) => {
      if (!player || !p || typeof p.id !== 'string' || p.id === me.id) return;
      if (!net.peers.has(p.id) && net.peers.size >= 7) return;
      net.peers.add(p.id); player.peer(p.id, String(p.nick || 'Player').slice(0, 24), p.look, { x: +p.x || 0, y: +p.y || 0, z: +p.z || 0, face: +p.face || 0, spd: +p.spd || 0 });
      $('#st-room').textContent = `Room ${code} · ${net.peers.size + 1} playing` + (host ? ' · friends type this code in Zany Studio → Join' : '');
    });
    ch.on('broadcast', { event: 'bye' }, ({ payload: p }) => { if (player && p && net && net.peers.delete(p.id)) player.peerGone(p.id); });
    if (host) ch.on('broadcast', { event: 'hi' }, () => ch.send({ type: 'broadcast', event: 'world', payload: { w: P().clean(world) } }));
    return ch;
  }
  function startNet() {
    clearInterval(net.timer);
    net.timer = setInterval(() => { if (player && net) net.ch.send({ type: 'broadcast', event: 'pos', payload: { id: net.me.id, nick: net.me.nick, look: net.me.look, ...player.net() } }); }, 100);
  }
  function hostRoom() {
    if (!canPlay()) return; const rt = roomOk(); if (!rt) return;
    const code = newCode(), ch = joinChannel(rt, code, true);
    ch.subscribe(s => { if (s === 'SUBSCRIBED') startNet(); });
    $('#st-play').hidden = false; $('#st-edit').hidden = true; $('#st-home').hidden = true;
    $('#st-room').textContent = `Room ${code} · friends type this code in Zany Studio → Join`;
    player = P().start(THREE, $('#st-play-stage'), world, { look: window.ZanyAvatar.local(), onExit: stopTest, onShot: setShot });
  }
  async function joinRoom(code) {
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    if (code.length !== 5) { ctx.toast('Type the 5-letter room code.'); return; }
    const rt = roomOk(); if (!rt) return;
    await stage();
    const ch = joinChannel(rt, code, false);
    const got = new Promise(res => { ch.on('broadcast', { event: 'world' }, ({ payload }) => res(payload && payload.w)); setTimeout(() => res(null), 12000); });
    ch.subscribe(s => { if (s === 'SUBSCRIBED') { const ask = () => net && !net.w && ch.send({ type: 'broadcast', event: 'hi', payload: {} }); ask(); net.ask = setInterval(ask, 1500); } });
    ctx.toast('Joining…');
    const w = await got; if (net) clearInterval(net.ask);
    if (!w || !net) { leaveRoom(); ctx.toast('Couldn’t find that room. Check the code, and ask your friend to keep the game open.'); return; }
    net.w = P().clean(w);
    $('#st-play').hidden = false; $('#st-edit').hidden = true; $('#st-home').hidden = true; $('#st-room').textContent = `Room ${code}`;
    player = P().start(THREE, $('#st-play-stage'), net.w, { look: window.ZanyAvatar.local(), onExit: () => { stopTest(); home(); } });
    startNet();
  }
  function leaveRoom() {
    if (!net) return; const n = net; net = null; clearInterval(n.timer); clearInterval(n.ask);
    try { n.ch.send({ type: 'broadcast', event: 'bye', payload: { id: n.me.id } }); } catch {}
    try { n.rt.removeChannel(n.ch); } catch {}
  }
  async function gameHtml() {
    const get = async f => (await fetch(ctx.root + 'preview/' + f, { cache: 'no-cache' })).text();
    const usesKit = world.blocks.some(b => b[3] === 'kit');
    const [a, p, kt] = await Promise.all([get('avatar.js'), get('studio-play.js'), usesKit ? get('blockkit.js') : Promise.resolve('')]);
    const W = P().clean(world), json = JSON.stringify(W).replace(/</g, '\\u003c');
    const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(W.name)}</title>
<!-- Made with Zany Studio on zanycade.com -->
<style>html,body{margin:0;height:100%;background:#8fd3ff;overflow:hidden}#game{position:fixed;inset:0}</style></head>
<body><div id="game"></div>
<script>${a.replace(/<\/script/gi, '<\\/script')}</script>
<script>${p.replace(/<\/script/gi, '<\\/script')}</script>${kt ? `
<script>${kt.replace(/<\/script/gi, '<\\/script')}</script>` : ''}
<script type="module">
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
const WORLD = ${json};
ZanyPlay.start(THREE, document.getElementById('game'), WORLD, { look: window.ZANY_AVATAR || ZanyAvatar.local() });
</script></body></html>`;
  }
  function readyToSend() {
    const t = world.game.type, has = k => world.blocks.some(b => b[3] === k);
    if (!has('spawn')) return 'A game needs a ⭐ Start.';
    const winBh = world.blocks.some(b => b[8] && b[8].bh && b[8].bh.some(x => x.k === 'win'));
    if ((t === 'obby' || t === 'adventure' || t === 'race') && !has('goal') && !winBh && !world.game.sgoal && !(world.game.tlimit && world.game.tmode === 'win')) return 'This game needs a 🏁 Finish (or a 🏆 Win zone behavior, or a score to win).';
    if (t === 'race' && !has('check')) return 'A race needs at least one 🚩 Checkpoint.';
    if (t === 'fight' && !world.blocks.some(b => b[3] === 'zombie' || b[3] === 'fighter')) return 'A fighting game needs fighters or zombies.';
    if (t === 'action' && !world.blocks.some(b => b[3] === 'spawner' || b[3] === 'zombie' || b[3] === 'fighter')) return 'An action game needs 🌀 enemy portals or enemies.';
    return '';
  }
  // 📷 photo mode in a test game: “Use as the cover” keeps that camera view for the game's picture
  function setShot(sh) {
    const c = P().clean({ shot: sh }).shot; if (!c || !world) return;
    world.shot = c; dirty = true; autosave(); cardPics.delete(picKey(world)); ctx.toast('📌 This view is now the game’s cover picture.');
  }
  async function publish() {
    const why = readyToSend(); if (why) { ctx.toast(why); return; }
    await save(true);
    let cover = null; await worldShots([['cover', P().clean(world)]], (k, url) => { cover = url; }, 600, 450);
    const blob = cover ? await (await fetch(cover)).blob().catch(() => null) : null;
    ctx.handOff({ title: world.name, html: await gameHtml(), cover: blob });
  }

  async function show(c) {
    ctx = c;
    setEasy(easy);
    $('#v-studio').classList.add('st-loading');
    const three = stage().then(() => true, () => false);
    await Promise.all([load(), C() ? C().load({ ...ctx, home: () => home() }) : null]);
    let last = null; try { last = localStorage.getItem(OKEY); } catch {}
    const cp = last && C() && C().list().find(x => x.id === last);
    if (cp) { $('#v-studio').classList.remove('st-loading'); C().open(cp); }
    const ok3d = await three; $('#v-studio').classList.remove('st-loading');
    if (!ok3d) { if (!cp) home(); log('This browser can’t show 3D right now. Code games still work.', 'warn'); return; }
    loop();
    const w = !cp && last && worlds.find(x => x.id === last);
    if (w) { open(w); log('Welcome back! Your game was opened where you left it.'); } else if (!cp) home();
    if (!thumbs.size) setTimeout(makeThumbs, 250);
  }
  function hide() { flush(); stopTest(); if (C()) C().flush(); }
  // ---------- easier Studio (2026-12): big screen, Easy mode, ✏️ Draw ----------
  // Easy mode (new builders start in it): only the tools a kid needs; "🛠️ More tools" shows everything (remembered).
  const ADV = new Set(['Light & effects', 'Surface & timing', 'Position', 'Material', 'Pattern', 'See-through', 'In the game', 'While building', 'Sky', 'Fog', 'Weather']);
  const EKEY = 'zany.st.easy';
  let easy = (() => { try { return localStorage.getItem(EKEY) !== '0'; } catch { return true; } })();
  const HINT_ALL = 'Click to place or select · Drag to turn the camera · Right-drag or Shift-drag to slide · Scroll to zoom · Shift-click picks many · Ctrl-drag box-selects · Del deletes · Ctrl+Z undo · ? all keys';
  const HINT_EASY = 'Click to place · Drag to look around · Scroll to zoom · Right-click erases · Ctrl+Z undo';
  function setEasy(v) {
    easy = !!v; try { localStorage.setItem(EKEY, easy ? '1' : '0'); } catch {}
    const ed = $('#st-edit'); if (ed) ed.classList.toggle('st-easy', easy);
    const b = $('#st-easybtn'); if (b) { b.textContent = easy ? '🛠️ More tools' : '🐣 Easy'; b.title = easy ? 'Show every tool and setting' : 'Show only the main tools'; b.setAttribute('aria-pressed', String(!easy)); }
    const hn = $('#st-hint'); if (hn) hn.textContent = easy ? HINT_EASY : HINT_ALL;
    if (easy && st.tool === 'terrain') st.tool = 'build';
    if (world) { tools(); insp(); }
  }
  function insp() {
    inspBase();
    const box = $('#st-insp'); if (!box || !world || !easy) return;
    box.append(h('div', { class: 'st-easymore' }, h('button', { class: 'st-tb', type: 'button', onclick: () => { setEasy(false); ctx.toast('🛠️ All the tools and settings are showing now.'); } }, '🛠️ More settings')));
  }
  // ✏️ Draw: drag on the world to build a row (on one layer), paint or erase many things; one drag = one undo step
  const canBrush = () => !!st.brush && /^(build|paint|erase)$/.test(st.tool) && !(st.tool === 'build' && (st.type === 'spawn' || st.type === 'bot'));
  function setBrush(v) { st.brush = !!v; tools(); if (v) ctx.toast('✏️ Draw: drag on the world to ' + (st.tool === 'paint' ? 'paint' : st.tool === 'erase' ? 'erase' : 'build') + ' many at once. Right-drag turns the camera.'); }
  function brushStart(e) {
    brushing = { before: snap(), n: 0, seen: new Set(), y: null, tool: st.tool, t: 0 };
    brushAt(e, true);
  }
  function brushAt(e, first) {
    const B = brushing; if (!B) return;
    if (B.tool === 'build') {
      let at = null;
      if (first || B.y == null) { const p = pick(e); if (!p) return; at = p.place; B.y = at[1]; }
      else at = pickPlane(e, B.y);
      if (!at) return; const k = key(at[0], at[1], at[2]); if (B.seen.has(k)) return; B.seen.add(k);
      if (find(at[0], at[1], at[2]) >= 0) return;
      if (world.blocks.length >= P().MAX) { if (!B.full) { B.full = true; ctx.toast(`A world can have up to ${P().MAX} things.`); } return; }
      act({ place: at, on: null }, false, 'build');
    } else {
      const p = pick(e); if (!p || !p.on) return; const k = key(p.on[0], p.on[1], p.on[2]); if (B.seen.has(k)) return; B.seen.add(k);
      act(p, false, B.tool);
    }
  }
  function brushMove(e) { if (!brushing) return; const now = performance.now(); if (now - brushing.t < 25) return; brushing.t = now; brushAt(e); }
  function brushEnd() {
    const B = brushing; brushing = null; if (!B || !B.n) return;
    undo.push(B.before); if (undo.length > 60) undo.shift(); redo = []; dirty = true; count(); autosave(); hierSoon(); refreshSel(); insp();
    log(`${{ build: 'Built', paint: 'Painted', erase: 'Erased' }[B.tool]} ${B.n} ${B.n === 1 ? 'thing' : 'things'} with ✏️ Draw`);
  }
  // Big screen: while you build, code or test, the Studio fills the window (the site's top bar comes back on My games)
  function syncFocus() {
    const vs = $('#v-studio'), on = !!vs && !vs.hidden && ['#st-edit', '#st-coder', '#st-play'].some(s => { const e = $(s); return e && !e.hidden; });
    document.body.classList.toggle('st-focus', on);
  }
  const UP_CSS = `
@media (min-width:701px){
  body.st-focus{overflow:hidden}
  body.st-focus .st-ed:not([hidden]){position:fixed;inset:0;z-index:85;height:100vh;height:100dvh;min-height:0;border-radius:0;border:0}
  body.st-focus #st-play:not([hidden]){position:fixed;inset:0;z-index:85;background:#000;display:flex;flex-direction:column}
  body.st-focus #st-play .st-bar{margin:0;padding:6px 10px;background:#17153a;display:flex;gap:12px;align-items:center}body.st-focus #st-play .st-bar .note{color:#fff}
  body.st-focus #st-play .st-play-stage{flex:1;height:auto;border-radius:0;border:0}
  .st-ed.st-easy:not(.st-cd){grid-template-rows:auto minmax(0,1fr) 0}.st-ed.st-easy:not(.st-cd) .st-bottom{display:none}
}
.st-ed.st-easy #st-views,.st-ed.st-easy #st-here,.st-ed.st-easy #st-tools [data-tool="terrain"],.st-ed.st-easy #st-ph-bot{display:none}
.st-ed.st-easy:not([data-tool="select"]) #st-gizmo{display:none}
.st-ed.st-easy #st-gizmo .st-lb{display:inline}
.st-ed.st-easy .st-adv{display:none}
.st-easymore{border-top:1px solid var(--ln);padding-top:10px;margin-top:4px}
#st-easybtn[aria-pressed="true"]{background:var(--s2);border-color:var(--ln);color:var(--tx)}
.st-ed[data-tool="select"] .st-brushbtn,.st-ed[data-tool="terrain"] .st-brushbtn{display:none}
.st-ed.st-drawing #st-canvas{cursor:cell}
.st-nudge{animation:stNudge 1.1s ease-in-out infinite}@keyframes stNudge{50%{box-shadow:0 0 0 7px #2fbf7160}}
@media (prefers-reduced-motion:reduce){.st-nudge{animation:none;outline:3px solid #ffd84d}}
.st-tmpl{margin-top:12px}.st-tmpl>summary{cursor:pointer;font-weight:800;font-size:16px;padding:8px 0;list-style-position:inside}
.st-codenote{font-size:13px;margin-top:4px}
.st-fabplay{display:none}
.st-recent{display:flex;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:thin;gap:4px;align-items:center;padding:0 8px 8px}.st-rc{flex:none}.st-recent[hidden]{display:none}.st-recent small{color:var(--mu);font-weight:800;font-size:11px;margin-right:2px}
.st-rc{width:36px;height:36px;display:grid;place-items:center;padding:0;border-radius:9px;border:1px solid var(--ln);background:var(--s2);cursor:pointer;font-size:18px}.st-rc img{width:30px;height:30px;pointer-events:none}
.st-rc:hover{border-color:var(--vi)}.st-rc[aria-pressed="true"]{border-color:var(--ac);box-shadow:0 0 0 1px var(--ac) inset}
@media (max-width:700px){.st-ed .st-fabplay{display:grid;place-items:center;position:absolute;right:10px;bottom:12px;z-index:4;width:58px;height:58px;min-height:0;padding:0;border-radius:50%;font-size:24px;box-shadow:0 6px 18px #0007}.st-ed.ph-lib .st-fabplay,.st-ed.ph-insp .st-fabplay,.st-ed.ph-bot .st-fabplay{display:none}}
.st-quick{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;width:100%;margin-top:10px}
.st-quick-h{grid-column:1/-1;font-size:14px}
.st-qc{display:grid;gap:4px;justify-items:start;text-align:left;padding:6px 6px 8px;border-radius:14px;border:2px solid var(--line,#ddd);background:#fff;cursor:pointer;font:inherit;font-weight:800;color:var(--ink,#222)}
.st-qc:hover{border-color:#8b6cff;transform:translateY(-1px)}.st-qc:focus-visible{outline:3px solid #8b6cff;outline-offset:2px}
.st-qimg{width:100%;aspect-ratio:16/9;border-radius:10px;overflow:hidden;background:#dfe9ff;display:grid;place-items:center}.st-qimg img{width:100%;height:100%;object-fit:cover;display:block}
.st-qc small{color:#1d7a46;font-weight:800}
@media (max-width:700px){.st-quick{grid-template-columns:repeat(2,minmax(0,1fr))}}
`;
  // first visit: four ready-made games right on My games; one click opens it and starts playing
  const QUICK = ['skyobby', 'arena', 'race', 'quest'];
  function quickRow() {
    const row = h('div', { class: 'st-quick', id: 'st-quick' }, h('b', { class: 'st-quick-h', text: '⚡ Or jump in: play one of these now, then change it' }),
      ...QUICK.map(k => { const S = STARTERS[k]; return h('button', { class: 'st-qc', type: 'button', 'data-k': k, onclick: () => quickStart(k) },
        h('div', { class: 'st-qimg' }, starterShots.has(k) ? h('img', { src: starterShots.get(k), alt: '' }) : h('span', { class: 'st-big', text: S.icon })), h('span', { text: `${S.icon} ${S.name}` }), h('small', { text: '▶ Play' })); }));
    const need = QUICK.filter(k => !starterShots.has(k)).map(k => [k, P().clean(STARTERS[k].make())]);
    if (need.length) setTimeout(() => worldShots(need, (k, url) => { starterShots.set(k, url); const box = document.querySelector(`.st-qc[data-k="${k}"] .st-qimg`); if (box) box.replaceChildren(h('img', { src: url, alt: '' })); }).catch(() => {}), 200);
    return row;
  }
  async function quickStart(k) {
    if (worlds.length >= MAXW) { ctx.toast(`You can keep up to ${MAXW} games. Delete one first.`); return; }
    const w = fromStarter(k); worlds.unshift(w); await persist(true); open(w);
    if (THREE) { test(); afterPlayTip = true; } else playNudge();
  }
  let afterPlayTip = false;
  // the last things you picked, one click away at the top of the library (remembered on this computer)
  const RKEY = 'zany.st.recent';
  let recent = (() => { try { const a = JSON.parse(localStorage.getItem(RKEY) || '[]'); return Array.isArray(a) ? a.filter(x => typeof x === 'string').slice(0, 8) : []; } catch { return []; } })();
  function pushRecent(k) { recent = [k, ...recent.filter(x => x !== k)].slice(0, 8); try { localStorage.setItem(RKEY, JSON.stringify(recent)); } catch {} drawRecent(); }
  function drawRecent() {
    let box = $('#st-recent'); const TT = T(); if (!TT) return;
    if (!box) { box = h('div', { class: 'st-recent', id: 'st-recent', 'aria-label': 'Recently used' }); $('#st-types').before(box); }
    const kid = k => /^kit:\d+$/.test(k) && ZK() && ZK().ok(+k.slice(4)) ? +k.slice(4) : null;
    const ks = recent.filter(k => (TT[k] && !TT[k].hide) || kid(k) != null); box.hidden = !ks.length || !!st.q.trim();
    const sig = ks.map(k => k + (kid(k) != null && kthumbs.has(kid(k)) ? '+' : '')).join() + '|' + st.type + '|' + st.kid + '|' + st.tool + '|' + thumbs.size; if (box.dataset.sig === sig) return; box.dataset.sig = sig;
    box.replaceChildren(h('small', { text: '🕘', title: 'Recently used' }), ...ks.map(k => { const id = kid(k), nm = id != null ? kitName(id) : TT[k].name;
      return h('button', { class: 'st-rc', type: 'button', 'data-t': k, title: nm, 'aria-label': nm, 'aria-pressed': String(st.tool === 'build' && (id != null ? st.type === 'kit' && st.kid === id : st.type === k)), onclick: () => choose(k) },
        id != null ? kitImg(id, 30) : thumbs.get(k) ? h('img', { src: thumbs.get(k), alt: '', width: '30', height: '30' }) : h('span', { text: TT[k].icon })); }));
  }
  // after picking a ready-made game: the ▶ Play button glows until it is pressed
  function playNudge() { const b = $('#st-test'); if (!b) return; b.classList.add('st-nudge'); const off = () => b.classList.remove('st-nudge'); b.addEventListener('click', off, { once: true }); setTimeout(off, 15000); }
  function upCss() { if ($('#st-up-css')) return; const s = document.createElement('style'); s.id = 'st-up-css'; s.textContent = UP_CSS; document.head.append(s); }
  let wired = false;
  function wire() {
    if (wired) return; wired = true;
    upCss();
    { const mo = new MutationObserver(syncFocus); for (const sel of ['#v-studio', '#st-edit', '#st-coder', '#st-play']) { const el = $(sel); if (el) mo.observe(el, { attributes: true, attributeFilter: ['hidden'] }); } }
    { const fb = document.createElement('button'); fb.type = 'button'; fb.className = 'st-tb st-go st-fabplay'; fb.id = 'st-fabplay'; fb.textContent = '▶'; fb.title = 'Play your game'; fb.setAttribute('aria-label', 'Play your game'); fb.addEventListener('click', () => test()); $('.st-ed .st-view').append(fb); }
    { const eb = document.createElement('button'); eb.type = 'button'; eb.className = 'st-tb'; eb.id = 'st-easybtn'; $('#st-echo').before(eb); eb.addEventListener('click', () => { setEasy(!easy); ctx.toast(easy ? '🐣 Easy mode: just the main tools.' : '🛠️ All the tools and settings are showing now.'); }); }
    // phones: the library, properties and list open as sheets over the world (one at a time)
    const phone = () => matchMedia('(max-width:700px)').matches;
    const sheet = k => { const ed = $('#st-edit'); for (const x of ['lib', 'insp', 'bot']) { const on = x === k && !ed.classList.contains('ph-' + x); ed.classList.toggle('ph-' + x, on); $('#st-ph-' + x).setAttribute('aria-pressed', String(on)); } };
    for (const x of ['lib', 'insp', 'bot']) $('#st-ph-' + x).addEventListener('click', () => sheet(x));
    $('#st-types').addEventListener('click', e => { if (phone() && e.target.closest('.st-type')) setTimeout(() => sheet(null), 120); });
    $('#st-homebtn').addEventListener('click', async () => { if (dirty) await save(true); home(); });
    $('#st-name').addEventListener('change', e => { world.name = P().clean({ name: e.target.value }).name; e.target.value = world.name; dirty = true; autosave(); log('Renamed to “' + world.name + '”'); });
    $('#st-save').addEventListener('click', () => save());
    $('#st-test').addEventListener('click', () => test());
    $('#st-here').addEventListener('click', () => test(herePoint()));
    $('#st-gset').addEventListener('click', settings);
    $('#st-friends').addEventListener('click', hostRoom);
    $('#st-join').addEventListener('submit', e => { e.preventDefault(); joinRoom($('#st-code').value); });
    $('#st-stop').addEventListener('click', () => { const joined = net && !net.host; stopTest(); if (joined || !world) home(); else { refreshSel(); log('Stopped playing.'); } });
    $('#st-undo').addEventListener('click', doUndo); $('#st-redo').addEventListener('click', doRedo);
    $('#st-zin').addEventListener('click', () => { view.dist = Math.max(4, view.dist * 0.8); });
    $('#st-zout').addEventListener('click', () => { view.dist = Math.min(120, view.dist * 1.25); });
    $('#st-publish').addEventListener('click', publish);
    $('#st-echo').addEventListener('click', toggleEcho);
    $('#st-search').addEventListener('input', e => { st.q = e.target.value; lib(); });
    $('#st-hsearch').addEventListener('input', hier);
    $('#st-tab-h').addEventListener('click', () => bottomTab('h')); $('#st-tab-c').addEventListener('click', () => bottomTab('c'));
    // the list under the world folds down to a thin bar, so the world view gets more room (remembered)
    { const ed = $('#st-edit'), bt = $('.st-btabs'); let mn = false; try { mn = localStorage.getItem('zany.st.botmin') === '1'; } catch {}
      const fb = document.createElement('button'); fb.type = 'button'; fb.className = 'st-botfold'; fb.id = 'st-botfold'; bt.append(fb);
      const setMin = v => { ed.classList.toggle('st-botmin', v); fb.textContent = v ? '▴' : '▾'; fb.title = v ? 'Show the list' : 'Hide the list (more room for the world)'; fb.setAttribute('aria-label', fb.title); try { localStorage.setItem('zany.st.botmin', v ? '1' : '0'); } catch {} };
      setMin(mn); fb.addEventListener('click', () => setMin(!ed.classList.contains('st-botmin'))); }
    addEventListener('error', e => { if (!$('#v-studio').hidden) log('Error: ' + (e.message || 'something went wrong'), 'err'); });
    addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
    addEventListener('beforeunload', e => { flush(); if (dirty && !$('#v-studio').hidden) { e.preventDefault(); e.returnValue = ''; } });
  }
  return { show: c => { wire(); return show(c); }, hide, _echo: t => echoDo(t), _home: () => home(), _code: t => codeGame(t), _state: () => ({ world, worlds, st, player, net, sel, view, multi: [...multi], undo: undo.length, redo: redo.length }), _act: (p, r) => act(p, r), _here: () => herePoint(), _tour: f => startTour(f), _tourState: () => tour && { i: tour.i, t: TOUR[tour.i].t }, _html: () => gameHtml(), _open: i => open(worlds[i]), _cover: async () => { let u = null; await worldShots([['c', P().clean(world)]], (k, x) => { u = x; }, 600, 450); return u; }, _ready: () => readyToSend(), _starters: () => Object.keys(STARTERS), _starter: async k => { const w = fromStarter(k); worlds.unshift(w); await persist(true); open(w); return w; }, _new: async t => { const w = fromTemplate(t, 'QA ' + t); worlds.unshift(w); await persist(true); open(w); return w; }, _thumbs: () => thumbs.size,
    // QA: where a world point, or a handle's tip, is on the screen
    _angles: () => [...meshes.values()].map(o => [o.userData.block.slice(0, 4).join(), +o.rotation.x.toFixed(4), +o.rotation.y.toFixed(4), +o.rotation.z.toFixed(4)]),
    _screen: (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(cam), r = ren.domElement.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; },
    _handle: (kind, name) => { gizmo.updateMatrixWorld(true); let best = null; gz[kind].traverse(o => { const hh = o.userData.h; if (o.isMesh && hh && hh.name === name && o.material.visible !== false && (!best || (kind === 'rot' ? o.position.length() > best.position.length() : o.position.y > best.position.y)) && (kind !== 'move' || o.getWorldPosition(new THREE.Vector3()).sub(gizmo.position).dot(new THREE.Vector3(...hh.axis)) > 0)) best = o; }); if (!best) return null; const w = best.getWorldPosition(new THREE.Vector3()), v = w.clone().project(cam), r = ren.domElement.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height, w: { x: w.x, y: w.y, z: w.z }, c: { x: gizmo.position.x, y: gizmo.position.y, z: gizmo.position.z } }; },
    TEMPLATES };
})();
