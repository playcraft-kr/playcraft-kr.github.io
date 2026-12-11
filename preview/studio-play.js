// Zany Studio player: runs a world made in Zany Studio with the player's avatar (third person).
// Used by the Studio's Test button and copied into every game the Studio sends in.
//   ZanyPlay.TYPES / GROUPS / GAME_TYPES / WEAPONS   what can be placed and chosen
//   ZanyPlay.clean(world)                          only allowed values survive
//   ZanyPlay.start(THREE, host, world, { look, onWin, onExit }) -> { stop(), state(), ... }
(function () {
  // box: [width, height, depth] of what you bump into, as parts of the thing's size (default: all of it)
  const TYPES = {
    block: { name: 'Block', icon: '🧱', solid: true },
    glass: { name: 'Glass', icon: '🔷', solid: true },
    ice: { name: 'Ice', icon: '🧊', solid: true },
    jump: { name: 'Jump pad', icon: '🦘', solid: true },
    boost: { name: 'Speed pad', icon: '⚡', solid: true },
    lava: { name: 'Lava', icon: '🔥', solid: true },
    water: { name: 'Water', icon: '🌊', solid: false },
    vanish: { name: 'Vanishing', icon: '💨', solid: true },
    move: { name: 'Moving', icon: '↔️', solid: true },
    check: { name: 'Checkpoint', icon: '🚩', solid: true },
    goal: { name: 'Finish', icon: '🏁', solid: true },
    spawn: { name: 'Start', icon: '⭐', solid: true },
    wedge: { name: 'Ramp / roof', icon: '📐', solid: false, ramp: true, group: 'house' },
    stairs: { name: 'Stairs', icon: '🪜', solid: false, ramp: true, group: 'house' },
    wall: { name: 'Wall', icon: '🏠', solid: true, group: 'house' },
    window: { name: 'Window', icon: '🪟', solid: true, group: 'house' },
    door: { name: 'Door', icon: '🚪', solid: false, group: 'house' },
    pillar: { name: 'Pillar', icon: '🏛️', solid: true, box: [0.5, 1, 0.5], group: 'house' },
    table: { name: 'Table', icon: '🍽️', solid: true, box: [0.9, 0.6, 0.9], group: 'house' },
    chair: { name: 'Chair', icon: '🪑', solid: true, box: [0.7, 0.5, 0.7], group: 'house' },
    bed: { name: 'Bed', icon: '🛏️', solid: true, box: [1, 0.45, 1], group: 'house' },
    crate: { name: 'Crate', icon: '📦', solid: true, group: 'house' },
    barrel: { name: 'Barrel', icon: '🛢️', solid: true, box: [0.75, 1, 0.75], group: 'house' },
    bridge: { name: 'Bridge', icon: '🌉', solid: true, box: [1, 0.2, 1], group: 'house' },
    lamp: { name: 'Lamp', icon: '💡', solid: true, box: [0.25, 1, 0.25], group: 'house' },
    torch: { name: 'Torch', icon: '🔦', solid: false, group: 'house' },
    tree: { name: 'Tree', icon: '🌳', solid: true, box: [0.35, 1, 0.35], group: 'garden' },
    pine: { name: 'Pine', icon: '🌲', solid: true, box: [0.3, 1, 0.3], group: 'garden' },
    palm: { name: 'Palm', icon: '🌴', solid: true, box: [0.3, 1, 0.3], group: 'garden' },
    flower: { name: 'Flowers', icon: '🌷', solid: false, group: 'garden' },
    bush: { name: 'Bush', icon: '🌿', solid: false, group: 'garden' },
    mushroom: { name: 'Bouncy mushroom', icon: '🍄', solid: true, box: [0.8, 0.6, 0.8], group: 'garden' },
    fence: { name: 'Fence', icon: '🪵', solid: true, box: [1, 0.9, 0.25], group: 'garden' },
    rock: { name: 'Rock', icon: '🪨', solid: true, box: [0.9, 0.7, 0.9], group: 'garden' },
    crystal: { name: 'Crystal', icon: '💎', solid: true, box: [0.6, 0.9, 0.6], group: 'garden' },
    cloud: { name: 'Cloud', icon: '☁️', solid: true, box: [1, 0.5, 1], group: 'garden' },
    coin: { name: 'Coin', icon: '🪙', solid: false, group: 'items' },
    heart: { name: 'Heart', icon: '❤️', solid: false, group: 'items' },
    chest: { name: 'Treasure', icon: '🧰', solid: false, group: 'items' },
    zombie: { name: 'Zombie', icon: '🧟', solid: false, char: true, group: 'chars' },
    fighter: { name: 'Fighter', icon: '🤺', solid: false, char: true, group: 'chars' },
    spawner: { name: 'Enemy portal', icon: '🌀', solid: false, group: 'chars' },
    bot: { name: 'Talking bot', icon: '🤖', solid: false, char: true, group: 'chars' },
    // ---- asset library (v3): designed models. def: the size they are placed at; c: their starting color; tags: search words ----
    grass: { name: 'Grass', icon: '🟩', solid: true, c: 0, tags: 'ground lawn field' },
    dirt: { name: 'Dirt', icon: '🟫', solid: true, c: 12, tags: 'ground soil mud' },
    sand: { name: 'Sand', icon: '🏖️', solid: true, c: 11, tags: 'ground beach desert' },
    snow: { name: 'Snow', icon: '❄️', solid: true, c: 13, tags: 'ground winter ice' },
    stone: { name: 'Stone', icon: '🪨', solid: true, c: 14, tags: 'ground cobble rock floor' },
    brick: { name: 'Brick', icon: '🧱', solid: true, c: 8, tags: 'wall bricks' },
    planks: { name: 'Wood planks', icon: '🪵', solid: true, c: 12, tags: 'wood floor boards' },
    cottage: { name: 'Cottage', icon: '🏡', solid: true, group: 'build', def: [4, 4, 4], c: 11, tags: 'house home building' },
    shop: { name: 'Shop', icon: '🏪', solid: true, group: 'build', def: [4, 4, 3], c: 3, tags: 'store market building' },
    apartment: { name: 'Apartments', icon: '🏢', solid: true, group: 'build', def: [4, 8, 4], c: 8, tags: 'flats city building tall' },
    tower: { name: 'Glass tower', icon: '🏙️', solid: true, group: 'build', def: [3, 8, 3], c: 2, tags: 'skyscraper city office tall' },
    school: { name: 'School', icon: '🏫', solid: true, group: 'build', def: [6, 4, 4], c: 7, tags: 'building clock' },
    keep: { name: 'Castle tower', icon: '🏰', solid: true, group: 'build', def: [3, 6, 3], c: 14, box: [0.9, 1, 0.9], tags: 'castle turret medieval' },
    rampart: { name: 'Castle wall', icon: '🧱', solid: true, group: 'build', def: [4, 3, 1], c: 14, tags: 'castle wall medieval fort' },
    barn: { name: 'Barn', icon: '🛖', solid: true, group: 'build', def: [4, 4, 5], c: 7, tags: 'farm building' },
    tent: { name: 'Tent', icon: '⛺', solid: true, group: 'build', def: [3, 2, 3], c: 8, box: [0.8, 0.6, 1], tags: 'camp camping' },
    lighthouse: { name: 'Lighthouse', icon: '🗼', solid: true, group: 'build', def: [2, 7, 2], c: 7, box: [0.8, 1, 0.8], tags: 'sea beach tower' },
    windmill: { name: 'Windmill', icon: '🌬️', solid: true, group: 'build', def: [3, 6, 3], c: 11, box: [0.75, 0.75, 0.75], tags: 'farm mill' },
    well: { name: 'Well', icon: '🪣', solid: true, group: 'build', def: [2, 2, 2], c: 14, box: [0.85, 0.4, 0.85], tags: 'water village' },
    birch: { name: 'Birch', icon: '🌳', solid: true, group: 'garden', def: [1, 3, 1], c: 0, box: [0.25, 1, 0.25], tags: 'tree forest' },
    autumn: { name: 'Autumn tree', icon: '🍂', solid: true, group: 'garden', def: [2, 3, 2], c: 8, box: [0.2, 1, 0.2], tags: 'tree fall orange forest' },
    snowpine: { name: 'Snowy pine', icon: '🎄', solid: true, group: 'garden', def: [2, 4, 2], c: 1, box: [0.2, 1, 0.2], tags: 'tree winter christmas forest' },
    cactus: { name: 'Cactus', icon: '🌵', solid: true, group: 'garden', def: [1, 2, 1], c: 1, box: [0.5, 1, 0.5], tags: 'desert plant' },
    tallgrass: { name: 'Tall grass', icon: '🌾', solid: false, group: 'garden', c: 0, tags: 'plant field weeds' },
    sunflower: { name: 'Sunflower', icon: '🌻', solid: false, group: 'garden', def: [1, 2, 1], c: 10, tags: 'flower plant garden' },
    pumpkin: { name: 'Pumpkin', icon: '🎃', solid: true, group: 'garden', c: 8, box: [0.8, 0.6, 0.8], tags: 'farm halloween vegetable' },
    hedge: { name: 'Hedge', icon: '🟢', solid: true, group: 'garden', def: [2, 1, 1], c: 1, box: [1, 1, 0.8], tags: 'bush wall garden' },
    log: { name: 'Log', icon: '🪵', solid: true, group: 'garden', def: [2, 1, 1], c: 12, box: [1, 0.7, 0.8], tags: 'wood tree forest' },
    stump: { name: 'Tree stump', icon: '🪵', solid: true, group: 'garden', c: 12, box: [0.8, 0.5, 0.8], tags: 'wood tree forest' },
    lilypad: { name: 'Lily pad', icon: '🪷', solid: false, group: 'garden', c: 1, tags: 'pond water flower' },
    hill: { name: 'Hill', icon: '⛰️', solid: true, group: 'garden', def: [6, 2, 6], c: 0, box: [0.7, 0.75, 0.7], tags: 'ground grass land' },
    mountain: { name: 'Mountain', icon: '🏔️', solid: true, group: 'garden', def: [6, 5, 6], c: 14, box: [0.5, 0.6, 0.5], tags: 'snow peak rock land' },
    bench: { name: 'Bench', icon: '🪑', solid: true, group: 'props', def: [2, 1, 1], c: 12, box: [1, 0.5, 0.6], tags: 'park seat' },
    streetlight: { name: 'Street light', icon: '🚦', solid: true, group: 'props', def: [1, 4, 1], c: 15, box: [0.2, 1, 0.2], tags: 'lamp road city' },
    signpost: { name: 'Signpost', icon: '🪧', solid: true, group: 'props', def: [1, 2, 1], c: 10, box: [0.15, 1, 0.15], tags: 'sign arrow way' },
    mailbox: { name: 'Mailbox', icon: '📫', solid: true, group: 'props', c: 3, box: [0.35, 1, 0.5], tags: 'post letter' },
    trashcan: { name: 'Trash can', icon: '🗑️', solid: true, group: 'props', c: 14, box: [0.6, 0.9, 0.6], tags: 'bin garbage' },
    cone: { name: 'Traffic cone', icon: '🔶', solid: true, group: 'props', c: 8, box: [0.5, 0.75, 0.5], tags: 'road' },
    hydrant: { name: 'Fire hydrant', icon: '🧯', solid: true, group: 'props', c: 7, box: [0.4, 0.8, 0.4], tags: 'street city' },
    fountain: { name: 'Fountain', icon: '⛲', solid: true, group: 'props', def: [3, 2, 3], c: 2, box: [0.95, 0.25, 0.95], tags: 'water park' },
    campfire: { name: 'Campfire', icon: '🔥', solid: false, group: 'props', c: 8, tags: 'fire camp' },
    flag: { name: 'Flag', icon: '🚩', solid: true, group: 'props', def: [1, 3, 1], c: 7, box: [0.15, 1, 0.15], tags: 'pole banner' },
    umbrella: { name: 'Beach umbrella', icon: '⛱️', solid: true, group: 'props', def: [2, 2, 2], c: 6, box: [0.1, 1, 0.1], tags: 'beach parasol' },
    picnic: { name: 'Picnic table', icon: '🧺', solid: true, group: 'props', def: [2, 1, 2], c: 12, box: [1, 0.5, 1], tags: 'park table' },
    swings: { name: 'Swing set', icon: '🛝', solid: false, group: 'props', def: [3, 3, 2], c: 3, tags: 'playground park' },
    bookshelf: { name: 'Bookshelf', icon: '📚', solid: true, group: 'house', def: [2, 2, 1], c: 12, box: [1, 1, 0.8], tags: 'books furniture' },
    sofa: { name: 'Sofa', icon: '🛋️', solid: true, group: 'house', def: [2, 1, 1], c: 4, box: [1, 0.55, 1], tags: 'couch furniture' },
    plant: { name: 'Potted plant', icon: '🪴', solid: true, group: 'house', c: 1, box: [0.5, 0.9, 0.5], tags: 'pot furniture' },
    rug: { name: 'Rug', icon: '🟥', solid: false, group: 'house', def: [2, 1, 3], c: 6, tags: 'carpet floor furniture' },
    car: { name: 'Car', icon: '🚗', solid: true, group: 'vehicles', def: [2, 2, 4], c: 7, box: [0.95, 0.6, 0.95], tags: 'vehicle road drive' },
    truck: { name: 'Truck', icon: '🚚', solid: true, group: 'vehicles', def: [2, 3, 5], c: 3, box: [1, 0.85, 1], tags: 'vehicle lorry road' },
    bus: { name: 'Bus', icon: '🚌', solid: true, group: 'vehicles', def: [3, 3, 7], c: 10, box: [0.85, 0.95, 1], tags: 'vehicle school road' },
    motorbike: { name: 'Motorbike', icon: '🏍️', solid: true, group: 'vehicles', def: [1, 1, 2], c: 7, box: [0.5, 0.9, 0.95], tags: 'vehicle bike road' },
    tractor: { name: 'Tractor', icon: '🚜', solid: true, group: 'vehicles', def: [2, 2, 3], c: 1, box: [1, 0.8, 1], tags: 'vehicle farm' },
    boat: { name: 'Boat', icon: '🚤', solid: true, group: 'vehicles', def: [2, 1, 4], c: 13, box: [0.85, 0.7, 0.95], tags: 'vehicle water sea' },
    plane: { name: 'Airplane', icon: '✈️', solid: true, group: 'vehicles', def: [6, 2, 6], c: 3, box: [0.95, 0.45, 0.95], tags: 'vehicle aircraft fly sky' },
    rocket: { name: 'Rocket', icon: '🚀', solid: true, group: 'vehicles', def: [2, 6, 2], c: 7, box: [0.6, 1, 0.6], tags: 'space vehicle' },
    dog: { name: 'Dog', icon: '🐕', solid: false, group: 'animals', c: 12, tags: 'pet puppy animal' },
    cat: { name: 'Cat', icon: '🐈', solid: false, group: 'animals', c: 9, tags: 'pet kitten animal' },
    cow: { name: 'Cow', icon: '🐄', solid: true, group: 'animals', def: [1, 1, 2], c: 13, box: [0.8, 0.9, 0.8], tags: 'farm animal' },
    pig: { name: 'Pig', icon: '🐖', solid: false, group: 'animals', c: 6, tags: 'farm animal' },
    sheep: { name: 'Sheep', icon: '🐑', solid: false, group: 'animals', c: 13, tags: 'farm animal wool' },
    horse: { name: 'Horse', icon: '🐎', solid: true, group: 'animals', def: [1, 2, 2], c: 12, box: [0.6, 0.75, 0.8], tags: 'farm animal pony' },
    chicken: { name: 'Chicken', icon: '🐔', solid: false, group: 'animals', c: 13, tags: 'farm bird animal' },
    duck: { name: 'Duck', icon: '🦆', solid: false, group: 'animals', c: 10, tags: 'pond bird animal' },
    bunny: { name: 'Bunny', icon: '🐇', solid: false, group: 'animals', c: 13, tags: 'rabbit pet animal' },
    penguin: { name: 'Penguin', icon: '🐧', solid: false, group: 'animals', c: 15, tags: 'snow bird animal' },
  };
  const GROUPS = [['blocks', '🧱 Blocks'], ['build', '🏠 Buildings'], ['house', '🛋️ House'], ['garden', '🌳 Nature'], ['props', '🏙️ Town'], ['vehicles', '🚗 Vehicles'], ['animals', '🐶 Animals'], ['items', '🪙 Pick-ups'], ['chars', '🧟 Characters']];
  // what each thing's extra settings can change (Studio inspector): see-through/material/shadow for all;
  // hiding only for things that don't come and go; collision only for plain solid things
  const canHide = t => !!TYPES[t] && !TYPES[t].char && !['coin', 'heart', 'chest', 'vanish', 'spawner', 'spawn', 'goal', 'check'].includes(t);
  const canPass = t => !!TYPES[t] && (TYPES[t].solid || !!TYPES[t].ramp) && !['move', 'vanish', 'jump', 'boost', 'lava', 'check', 'goal', 'spawn'].includes(t);
  // tilting (leaning over sideways/forwards) only for things that don't walk, slide, get picked up or act as ramps/water
  const canTilt = t => !!TYPES[t] && !TYPES[t].char && !TYPES[t].ramp && !['coin', 'heart', 'chest', 'spawn', 'check', 'goal', 'move', 'water', 'spawner'].includes(t);
  // turn (b[5]) is in quarter turns: 0-3 are the old 90° steps; any angle is allowed, kept to whole degrees
  const cleanTurn = r => { if (typeof r !== 'number' || !isFinite(r)) return 0; const d = ((Math.round(r * 90) % 360) + 360) % 360; return d / 90; };
  const cleanTilt = v => { if (!Number.isInteger(v)) return 0; const d = ((v % 360) + 540) % 360 - 180; return d === -180 ? 180 : d; };
  function cleanProps(p) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) return null;
    const o = {};
    const tx = cleanTilt(p.tx), tz = cleanTilt(p.tz); if (tx) o.tx = tx; if (tz) o.tz = tz;
    if (Number.isInteger(p.op) && p.op >= 10 && p.op < 100) o.op = p.op;
    if (['shiny', 'metal', 'glow'].includes(p.mat)) o.mat = p.mat;
    if (p.nc === true) o.nc = true;
    if (p.hide === true) o.hide = true;
    if (p.ns === true) o.ns = true;
    return Object.keys(o).length ? o : null;
  }
  const GAME_TYPES = {
    obby: { name: 'Obstacle course', icon: '🏃', blurb: 'Jump to the finish flag.' },
    adventure: { name: 'Adventure', icon: '🗺️', blurb: 'Explore, find treasure, beat enemies, reach the flag.' },
    action: { name: 'Action', icon: '💥', blurb: 'Survive waves of enemies from portals.' },
    fight: { name: 'Fighting', icon: '🥊', blurb: 'Knock out every fighter in the arena.' },
    race: { name: 'Racing', icon: '🏎️', blurb: 'Pass every checkpoint and reach the finish fast.' },
    hangout: { name: 'Hangout', icon: '🏡', blurb: 'A place to explore and hang out with friends.' },
  };
  const WEAPONS = { none: 'No weapon', sword: '🗡️ Sword', hammer: '🔨 Hammer', blaster: '🔫 Blaster', staff: '🪄 Magic staff' };
  const COMBAT = t => t === 'adventure' || t === 'action' || t === 'fight';
  // game settings: [default, min, max]
  const KNOBS = { hp: [5, 1, 20], dmg: [3, 1, 10], rate: [4, 1, 10], range: [3, 1, 10], speed: [5, 1, 10], jump: [5, 1, 10], ehp: [3, 1, 20], edmg: [1, 1, 10], espeed: [4, 1, 10], waves: [3, 1, 10] };
  const sayText = t => typeof t === 'string' ? t.replace(/<[^>]*>/g, '').replace(/[^\p{L}\p{N} '!?.,:;()-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 80) : '';
  const SENS_KEY = 'zany.camsens';
  const getSens = () => { try { const v = +localStorage.getItem(SENS_KEY); return v >= 0.2 && v <= 3 ? v : 1; } catch { return 1; } };
  const COLORS = ['#8ee05a', '#2fbf71', '#3fc6d9', '#3b82f6', '#7a4fd0', '#b28bff', '#ff6fae', '#e63946', '#f26b3a', '#ffa15c', '#ffd84d', '#f5e6c8', '#8b5a2b', '#ffffff', '#9aa3b5', '#3a3f4b'];
  const SKIES = { day: ['#8fd3ff', '#e9f7ff'], sunset: ['#ff9a6b', '#ffe1a8'], night: ['#151a3d', '#3b2f6b'] };
  const MAX = 4000, MAXS = 8;

  function cleanGame(g) {
    const o = { type: 'obby', weapon: 'none', wcolor: 14, wshape: 0, wsize: 2, wcolor2: 12, wglow: false, fweapon: 'sword' };
    for (const k in KNOBS) o[k] = KNOBS[k][0];
    if (!g || typeof g !== 'object') return o;
    if (GAME_TYPES[g.type]) o.type = g.type;
    if (WEAPONS[g.weapon]) o.weapon = g.weapon;
    if (Number.isInteger(g.wcolor) && g.wcolor >= 0 && g.wcolor < COLORS.length) o.wcolor = g.wcolor;
    for (const k in KNOBS) if (Number.isInteger(g[k]) && g[k] >= KNOBS[k][1] && g[k] <= KNOBS[k][2]) o[k] = g[k];
    if (Number.isInteger(g.wshape) && g.wshape >= 0 && g.wshape <= 2) o.wshape = g.wshape;
    if (Number.isInteger(g.wsize) && g.wsize >= 1 && g.wsize <= 3) o.wsize = g.wsize;
    if (Number.isInteger(g.wcolor2) && g.wcolor2 >= 0 && g.wcolor2 < COLORS.length) o.wcolor2 = g.wcolor2;
    if (g.wglow === true) o.wglow = true;
    if (FWEAPONS.includes(g.fweapon)) o.fweapon = g.fweapon;
    const z = cleanLook(g.zlook), f = cleanLook(g.flook); if (z) o.zlook = z; if (f) o.flook = f;
    return o;
  }
  // Size of a placed thing: [width, height, depth] in blocks (1-8). Characters and pick-ups grow evenly.
  function ext(b) {
    let [sx, sy, sz] = Array.isArray(b[7]) ? b[7] : [1, 1, 1]; const t = b[3];
    if (TYPES[t] && TYPES[t].char) sx = sz = sy;
    if (t === 'coin' || t === 'heart') sx = sy = sz = Math.max(sx, sy, sz);
    const r = Math.round(b[5] || 0) % 2, ex = r ? sz : sx, ez = r ? sx : sz;
    return { sx, sy, sz, ex, ey: sy, ez, cx: b[0] + (ex - 1) / 2, cz: b[2] + (ez - 1) / 2, big: sx > 1 || sy > 1 || sz > 1 };
  }
  function clean(w) {
    const o = { v: 2, name: 'My world', sky: 'day', game: cleanGame(w && w.game), blocks: [] };
    if (!w || typeof w !== 'object') return o;
    if (typeof w.name === 'string') o.name = w.name.replace(/[^\p{L}\p{N} '!?.-]/gu, '').slice(0, 30).trim() || 'My world';
    if (SKIES[w.sky]) o.sky = w.sky;
    const seen = new Set();
    for (const b of Array.isArray(w.blocks) ? w.blocks : []) {
      if (!Array.isArray(b) || o.blocks.length >= MAX) continue;
      const [x, y, z, t, c] = b; if (![x, y, z].every(n => Number.isInteger(n) && Math.abs(n) <= 200) || !TYPES[t]) continue;
      const k = x + ',' + y + ',' + z; if (seen.has(k)) continue; seen.add(k);
      const nb = [x, y, z, t, Number.isInteger(c) && c >= 0 && c < COLORS.length ? c : 0, cleanTurn(b[5])];
      nb.push(t === 'bot' ? sayText(b[6]) || 'Hi! Good luck!' : null);
      const sz = Array.isArray(b[7]) && b[7].length === 3 && b[7].every(n => Number.isInteger(n) && n >= 1 && n <= MAXS) ? b[7] : null;
      if (sz && sz.some(n => n > 1)) nb.push(sz.slice()); else if (t !== 'bot') nb.pop();
      // [8]: extra settings from the Studio inspector (see-through, material, no collision, hidden, no shadow)
      const pr = cleanProps(b[8]);
      if (pr) { if (pr.hide && !canHide(t)) delete pr.hide; if (pr.nc && !canPass(t)) delete pr.nc; if (!canTilt(t)) { delete pr.tx; delete pr.tz; } }
      if (pr && Object.keys(pr).length) { while (nb.length < 8) nb.push(null); nb.push(pr); }
      o.blocks.push(nb);
    }
    return o;
  }

  // ---------- how things look ----------
  let THREE_ = null;
  function blockMesh(THREE, t, c, cache) {
    const key = t + c; let m = cache[key];
    if (!m) {
      const col = t === 'lava' ? '#ff5a1f' : t === 'jump' ? '#ffd84d' : t === 'boost' ? '#3a3f4b' : t === 'check' ? '#2fbf71' : t === 'goal' ? '#ffffff' : t === 'spawn' ? '#3fc6d9' : COLORS[c];
      const o = { color: col, roughness: 0.7 };
      if (t === 'glass') Object.assign(o, { transparent: true, opacity: 0.35, roughness: 0.1 });
      if (t === 'ice') Object.assign(o, { color: '#bfefff', roughness: 0.15, metalness: 0.1 });
      if (t === 'lava') Object.assign(o, { emissive: '#ff3d00', emissiveIntensity: 0.8 });
      if (t === 'coin') Object.assign(o, { color: '#ffd84d', metalness: 0.6, roughness: 0.25, emissive: '#7a5a00', emissiveIntensity: 0.4 });
      if (t === 'vanish') Object.assign(o, { transparent: true, opacity: 0.8 });
      if (t === 'water') Object.assign(o, { color: c ? COLORS[c] : '#3b82f6', transparent: true, opacity: 0.45, roughness: 0.05, depthWrite: false });
      m = cache[key] = new THREE.MeshStandardMaterial(o);
    }
    return m;
  }
  function wedgeGeo(THREE) {
    const sh = new THREE.Shape(); sh.moveTo(-0.5, -0.5); sh.lineTo(0.5, -0.5); sh.lineTo(0.5, 0.5); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate(0.5, 0, 0); return g;
  }
  const LOOKS = {
    zombie: { body: '#8ee05a', accent: '#2fbf71', trim: '#3a3f4b', eyes: '#e63946', face: 'square', shirt: 'tee', shirtColor: '#3a3f4b', pants: 'long', pantsColor: '#8b5a2b', shoes: 'boots', shoeColor: '#3a3f4b' },
    fighter: c => ({ body: '#9aa3b5', accent: '#f5e6c8', trim: COLORS[c], eyes: '#e63946', face: 'visor', hat: 'cap', hatColor: COLORS[c], shirt: 'jacket', shirtColor: COLORS[c], pants: 'long', pantsColor: '#3a3f4b', shoes: 'boots', shoeColor: '#3a3f4b' }),
    bot: c => ({ body: COLORS[c], accent: '#ffd84d', trim: '#ffffff', eyes: '#3fc6d9', face: 'happy', hat: 'antenna', hatColor: '#ffd84d' }),
  };
  // Weapon design: shape (3 per weapon), size, main color, second color, glow. Enemy design: avatar parts and colors.
  const WSHAPES = { sword: ['Classic', 'Broadsword', 'Katana'], hammer: ['Hammer', 'Axe', 'Spiky mace'], blaster: ['Blaster', 'Ray gun', 'Cannon'], staff: ['Orb staff', 'Crystal staff', 'Star wand'] };
  const FWEAPONS = ['sword', 'hammer', 'staff', 'none'];
  const LOOK_KEYS = () => window.ZanyAvatar ? { opt: window.ZanyAvatar.OPT, cols: Object.keys(window.ZanyAvatar.COLORS), pal: window.ZanyAvatar.PALETTE } : null;
  function cleanLook(x) {
    const K = LOOK_KEYS(); if (!K || !x || typeof x !== 'object') return null;
    const o = {}; for (const k in K.opt) if (K.opt[k].includes(x[k])) o[k] = x[k];
    for (const k of K.cols) if (typeof x[k] === 'string' && K.pal.includes(x[k].toLowerCase())) o[k] = x[k].toLowerCase();
    return Object.keys(o).length ? o : null;
  }
  let CUR = null; // the game whose enemy design makeBlock uses
  function useGame(g) { CUR = cleanGame(g); return CUR; }
  function weaponModel(THREE, kind, color, d) {
    d = d || {}; const shape = d.wshape || 0, c2 = COLORS[d.wcolor2 == null ? 12 : d.wcolor2], glow = d.wglow ? { emissive: color, emissiveIntensity: 0.7 } : {};
    const g = new THREE.Group(), M = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, metalness: 0.3, ...(o || {}) });
    const add = (geo, m, x, y, z) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = true; g.add(me); return me; };
    const steel = M('#e9eef7', { metalness: 0.8, roughness: 0.2, ...(d.wglow ? { emissive: color, emissiveIntensity: 0.5 } : {}) });
    if (kind === 'sword') {
      add(new THREE.BoxGeometry(0.06, 0.22, 0.06), M(c2), 0, 0, 0);
      if (shape === 0) { add(new THREE.BoxGeometry(0.3, 0.05, 0.08), M(color), 0, -0.12, 0); add(new THREE.BoxGeometry(0.09, 0.85, 0.025), steel, 0, -0.57, 0); }
      if (shape === 1) { add(new THREE.BoxGeometry(0.42, 0.07, 0.1), M(color), 0, -0.13, 0); add(new THREE.BoxGeometry(0.17, 0.95, 0.04), steel, 0, -0.64, 0); const tip = add(new THREE.ConeGeometry(0.12, 0.2, 4), steel, 0, -1.2, 0); tip.rotation.x = Math.PI; tip.rotation.y = Math.PI / 4; }
      if (shape === 2) { add(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 12), M(color), 0, -0.12, 0); const b = add(new THREE.BoxGeometry(0.05, 1.0, 0.02), steel, 0.03, -0.64, 0); b.rotation.z = 0.06; }
    }
    if (kind === 'hammer') {
      add(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 8), M(c2), 0, -0.3, 0);
      if (shape === 0) add(new THREE.BoxGeometry(0.45, 0.24, 0.24), M(color, { metalness: 0.5, ...glow }), 0, -0.75, 0);
      if (shape === 1) { const a = add(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 16, 1, false, 0, Math.PI), M(color, { metalness: 0.6, ...glow }), 0.02, -0.68, 0); a.rotation.x = Math.PI / 2; a.rotation.z = -Math.PI / 2; }
      if (shape === 2) { add(new THREE.SphereGeometry(0.2, 14, 10), M(color, { metalness: 0.5, ...glow }), 0, -0.78, 0); for (let i = 0; i < 6; i++) { const sp = add(new THREE.ConeGeometry(0.05, 0.16, 6), M('#e9eef7', { metalness: 0.8 }), 0, -0.78, 0); const v = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]][i]; sp.position.x += v[0] * 0.22; sp.position.y += v[1] * 0.22; sp.position.z += v[2] * 0.22; sp.lookAt(sp.position.x + v[0], sp.position.y + v[1], sp.position.z + v[2]); sp.rotateX(Math.PI / 2); } }
    }
    if (kind === 'blaster') {
      const light = M(color === '#3fc6d9' ? '#ffd84d' : '#3fc6d9', { emissive: color === '#3fc6d9' ? '#ffd84d' : '#3fc6d9', emissiveIntensity: 1 });
      if (shape === 0) { add(new THREE.BoxGeometry(0.14, 0.3, 0.18), M(color, glow), 0, -0.1, 0); add(new THREE.CylinderGeometry(0.045, 0.045, 0.35, 10), M(c2), 0, -0.38, 0.02); add(new THREE.SphereGeometry(0.05, 8, 6), light, 0, -0.56, 0.02); }
      if (shape === 1) { add(new THREE.SphereGeometry(0.13, 12, 10), M(color, glow), 0, -0.12, 0); add(new THREE.CylinderGeometry(0.03, 0.05, 0.32, 10), M(c2), 0, -0.38, 0); for (const y of [-0.3, -0.42]) { const r = add(new THREE.TorusGeometry(0.07, 0.015, 6, 16), light, 0, y, 0); r.rotation.x = Math.PI / 2; } }
      if (shape === 2) { add(new THREE.BoxGeometry(0.2, 0.28, 0.22), M(color, glow), 0, -0.1, 0); add(new THREE.CylinderGeometry(0.11, 0.09, 0.5, 14), M(c2), 0, -0.45, 0.02); add(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 14), light, 0, -0.71, 0.02); }
    }
    if (kind === 'staff') {
      const orb = M(color, { emissive: color, emissiveIntensity: d.wglow ? 1.4 : 0.9 });
      if (shape === 0) { add(new THREE.CylinderGeometry(0.03, 0.035, 1.1, 8), M(c2), 0, -0.35, 0); add(new THREE.IcosahedronGeometry(0.12, 0), orb, 0, -0.95, 0); }
      if (shape === 1) { add(new THREE.CylinderGeometry(0.03, 0.04, 1.2, 6), M(c2), 0, -0.38, 0); for (const [x, r] of [[0, 0], [0.07, 0.5], [-0.07, -0.5]]) { const c = add(new THREE.OctahedronGeometry(0.1, 0), orb, x, -1.05, 0); c.scale.y = 1.8; c.rotation.z = r; } }
      if (shape === 2) { add(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 8), M(c2), 0, -0.1, 0); const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, r = i % 2 ? 0.07 : 0.17; st[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } const m = add(new THREE.ExtrudeGeometry(st, { depth: 0.04, bevelEnabled: false }), orb, 0, -0.52, -0.02); m.rotation.z = Math.PI; }
    }
    g.scale.setScalar([0.8, 1, 1.3][(d.wsize || 2) - 1]); g.position.y = -0.58; return g;
  }
  function charModel(THREE, t, c) {
    const G = CUR || cleanGame(null), mine = t === 'zombie' ? G.zlook : t === 'fighter' ? G.flook : null;
    const base = t === 'zombie' ? LOOKS.zombie : LOOKS[t](c), L = mine ? { ...base, ...mine } : base, ch = window.ZanyAvatar.build(THREE, L);
    if (t === 'fighter' && G.fweapon !== 'none') ch.getObjectByName('armR').add(weaponModel(THREE, G.fweapon, mine && mine.trim ? mine.trim : COLORS[c], { wsize: 2 }));
    return ch;
  }
  function place(me, b) {
    const E = ext(b), pr = b[8] || {}; me.rotation.set((pr.tx || 0) * Math.PI / 180, (b[5] || 0) * Math.PI / 2, (pr.tz || 0) * Math.PI / 180);
    me.scale.set(E.sx, E.sy, E.sz); me.position.set(E.cx, b[1] + E.ey / 2, E.cz);
    me.userData.block = b; me.userData.base = [E.sx, E.sy, E.sz]; return me;
  }
  // ---------- asset library models (v3) ----------
  // Each model is drawn at its placed size (TYPES[t].def) in block units: y = 0 is the floor, x/z centered, front is +z.
  function kit(THREE, cache, geo) {
    const G = (k, f) => geo[k] || (geo[k] = f());
    const M = (cl, o) => { const k = 'p' + cl + JSON.stringify(o || {}); return cache[k] || (cache[k] = new THREE.MeshStandardMaterial({ color: cl, roughness: 0.75, ...(o || {}) })); };
    const add = (p, g, m, x, y, z) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.castShadow = true; q.receiveShadow = true; p.add(q); return q; };
    const ub = G('U:box', () => new THREE.BoxGeometry(1, 1, 1));
    return {
      THREE, M,
      b: (p, w, h, d, m, x, y, z) => { const q = add(p, ub, m, x, y, z); q.scale.set(w, h, d); return q; },
      c: (p, rt, rb, h, m, x, y, z, n = 14) => add(p, G('U:c' + [rt, rb, h, n], () => new THREE.CylinderGeometry(rt, rb, h, n)), m, x, y, z),
      s: (p, r, m, x, y, z) => add(p, G('U:s' + r, () => new THREE.SphereGeometry(r, 18, 12)), m, x, y, z),
      i: (p, r, m, x, y, z, d = 0) => add(p, G('U:i' + [r, d], () => new THREE.IcosahedronGeometry(r, d)), m, x, y, z),
      k: (p, r, h, m, x, y, z, n = 14) => add(p, G('U:k' + [r, h, n], () => new THREE.ConeGeometry(r, h, n)), m, x, y, z),
      t: (p, R, r, m, x, y, z) => add(p, G('U:t' + [R, r], () => new THREE.TorusGeometry(R, r, 8, 22)), m, x, y, z),
      half: (p, r, m, x, y, z) => add(p, G('U:h' + r, () => new THREE.SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2)), m, x, y, z),
      disc: (p, r, cut, m, x, y, z) => { const q = add(p, G('U:d' + [r, cut], () => new THREE.CircleGeometry(r, 20, cut / 2, Math.PI * 2 - cut)), m, x, y, z); q.rotation.x = -Math.PI / 2; return q; },
      // a gable roof / tent: triangle across x, ridge along z, bottom at y
      roof: (p, w, h, d, m, x, y, z) => { const q = add(p, G('U:roof', () => { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 1); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -0.5); return g; }), m, x, y, z); q.scale.set(w, h, d); return q; },
      // a flat shape seen from above ([x, z] points), raised h
      slab: (p, pts, h, m, x, y, z) => add(p, G('U:sl' + pts.join() + ',' + h, () => { const s = new THREE.Shape(); pts.forEach(([a, c], i) => s[i ? 'lineTo' : 'moveTo'](a, -c)); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }); g.rotateX(-Math.PI / 2); return g; }), m, x, y, z),
      sh: (hex, f) => '#' + new THREE.Color(hex).multiplyScalar(f).getHexString(),
      group: (p, x, y, z) => { const q = new THREE.Group(); q.position.set(x, y, z); p.add(q); return q; },
    };
  }
  const PI = Math.PI, BOOKS = ['#e63946', '#3b82f6', '#ffd84d', '#2fbf71', '#7a4fd0', '#f26b3a', '#3fc6d9'];
  function assetModel(t, k, g, col) {
    const { b, c, s, i, M } = k, W = M('#ffffff'), DK = M('#2b2f3a'), WOOD = M('#8b5a2b'), GL = M('#9fd8ff', { roughness: 0.1, metalness: 0.2 }), TIRE = M('#22252c', { roughness: 0.9 }), HUB = M('#c9ced8', { metalness: 0.6, roughness: 0.3 });
    const LIGHT = M('#fff3b0', { emissive: '#ffe08a', emissiveIntensity: 1 }), TAIL = M('#ff3b3b', { emissive: '#ff2020', emissiveIntensity: 0.8 }), BUMP = M('#3a3f4b');
    const wheel = (x, y, z, r, w) => { c(g, r, r, w, TIRE, x, y, z, 18).rotation.z = PI / 2; c(g, r * 0.55, r * 0.55, w + 0.01, HUB, x, y, z, 12).rotation.z = PI / 2; };
    const leaf = col === '#ffffff' ? '#2fbf71' : col;
    switch (t) {
      // ---- buildings ----
      case 'cottage': {
        const wall = M(col, { roughness: 0.9 }), rf = M('#c0452f', { roughness: 0.8 }), st = M('#9aa3b5');
        b(g, 3.4, 2.3, 3.4, wall, 0, 1.15, 0); b(g, 3.6, 0.14, 3.6, W, 0, 2.33, 0); k.roof(g, 4, 1.5, 4, rf, 0, 2.4, 0);
        b(g, 0.5, 1.1, 0.5, st, 1, 3.3, -0.7); b(g, 0.85, 1.45, 0.08, WOOD, 0, 0.73, 1.72); s(g, 0.05, M('#ffd84d', { metalness: 0.6 }), 0.28, 0.75, 1.78);
        for (const x of [-1.05, 1.05]) { b(g, 0.9, 0.9, 0.06, W, x, 1.35, 1.71); b(g, 0.72, 0.72, 0.08, GL, x, 1.35, 1.72); b(g, 0.06, 0.72, 0.09, W, x, 1.35, 1.73); }
        for (const sx of [-1, 1]) { b(g, 0.06, 0.9, 0.9, W, sx * 1.71, 1.35, 0); b(g, 0.08, 0.72, 0.72, GL, sx * 1.72, 1.35, 0); }
        b(g, 0.9, 0.9, 0.06, W, 0, 1.35, -1.71); b(g, 0.72, 0.72, 0.08, GL, 0, 1.35, -1.72); b(g, 1.3, 0.14, 0.5, st, 0, 0.07, 1.95);
        break;
      }
      case 'shop': {
        const cc = M(col);
        b(g, 3.6, 2.8, 2.6, M('#f5e6c8', { roughness: 0.9 }), 0, 1.4, 0); b(g, 3.8, 0.3, 2.8, cc, 0, 2.95, 0);
        b(g, 2.36, 1.46, 0.06, W, -0.5, 1.15, 1.3); b(g, 2.2, 1.3, 0.08, GL, -0.5, 1.15, 1.31); b(g, 0.8, 1.7, 0.08, M(k.sh(col, 0.6)), 1.15, 0.85, 1.31);
        for (let n = 0; n < 6; n++) b(g, 0.6, 0.06, 0.9, n % 2 ? W : cc, -1.5 + n * 0.6, 2.1, 1.7).rotation.x = 0.38;
        b(g, 2.2, 0.45, 0.08, W, 0, 2.58, 1.33); b(g, 1.8, 0.14, 0.09, cc, 0, 2.58, 1.34);
        break;
      }
      case 'apartment': {
        const wall = M(col, { roughness: 0.9 }), trim = M('#f5e6c8'), gl = M('#bfe3ff', { roughness: 0.15, metalness: 0.2 });
        b(g, 3.6, 7.5, 3.6, wall, 0, 3.75, 0); b(g, 3.8, 0.3, 3.8, trim, 0, 7.6, 0); b(g, 1, 0.35, 1, M('#9aa3b5'), 0.8, 7.9, -0.6);
        for (const y of [2.3, 3.9, 5.5, 7.0]) {
          b(g, 3.66, 0.1, 3.66, trim, 0, y - 0.75, 0);
          for (const o of [-0.85, 0.85]) for (const sd of [-1, 1]) {
            b(g, 0.7, 0.8, 0.08, gl, o, y, sd * 1.81); b(g, 0.85, 0.08, 0.14, trim, o, y - 0.45, sd * 1.84);
            b(g, 0.08, 0.8, 0.7, gl, sd * 1.81, y, o); b(g, 0.14, 0.08, 0.85, trim, sd * 1.84, y - 0.45, o);
          }
        }
        b(g, 1, 1.4, 0.08, GL, 0, 0.7, 1.81); b(g, 1.4, 0.08, 0.6, trim, 0, 1.5, 2.05);
        break;
      }
      case 'tower': {
        const gl = M(col, { roughness: 0.15, metalness: 0.45 }), fr = M('#e9eef7', { metalness: 0.4, roughness: 0.35 });
        b(g, 2.6, 7.2, 2.6, gl, 0, 3.6, 0);
        for (let n = 0; n < 9; n++) b(g, 2.68, 0.1, 2.68, fr, 0, 0.2 + n * 0.85, 0);
        for (const x of [-1.3, 1.3]) for (const z of [-1.3, 1.3]) b(g, 0.16, 7.2, 0.16, fr, x, 3.6, z);
        b(g, 0.08, 7.2, 2.66, fr, 0, 3.6, 0); b(g, 2.66, 7.2, 0.08, fr, 0, 3.6, 0);
        b(g, 2, 0.5, 2, fr, 0, 7.45, 0); c(g, 0.04, 0.05, 0.9, DK, 0.4, 8.1, 0.4, 6); s(g, 0.07, M('#e63946', { emissive: '#e63946', emissiveIntensity: 1 }), 0.4, 8.55, 0.4);
        b(g, 1, 1, 0.1, DK, 0, 0.5, 1.31);
        break;
      }
      case 'school': {
        const wall = M(col, { roughness: 0.9 }), trim = M('#f5e6c8');
        b(g, 5.6, 2.6, 3.4, wall, 0, 1.3, 0); b(g, 5.8, 0.22, 3.6, trim, 0, 2.7, 0);
        for (const x of [-2.1, -1.2, 1.2, 2.1]) { b(g, 0.65, 0.8, 0.08, GL, x, 1.55, 1.71); b(g, 0.8, 0.1, 0.12, trim, x, 1.1, 1.73); }
        b(g, 1.2, 1.4, 0.08, WOOD, 0, 0.7, 1.71); b(g, 0.06, 1.4, 0.09, trim, 0, 0.7, 1.72); b(g, 1.6, 0.1, 0.7, trim, 0, 1.5, 1.95);
        b(g, 1.3, 1.1, 1.3, wall, 0, 3.35, 0.4); c(g, 0.38, 0.38, 0.06, W, 0, 3.35, 1.08, 24).rotation.x = PI / 2;
        b(g, 0.04, 0.28, 0.02, DK, 0, 3.45, 1.12); b(g, 0.2, 0.04, 0.02, DK, 0.08, 3.35, 1.12);
        k.k(g, 1.05, 0.7, M('#3a3f4b'), 0, 4.25, 0.4, 4).rotation.y = PI / 4;
        c(g, 0.03, 0.03, 1.4, W, 2.3, 3.4, -1, 6); b(g, 0.5, 0.32, 0.03, M('#3b82f6'), 2.56, 3.9, -1);
        break;
      }
      case 'keep': {
        const st = M(col, { roughness: 0.95, flatShading: true }), r = y => 1.3 - 0.15 * (y / 4.6);
        c(g, 1.15, 1.3, 4.6, st, 0, 2.3, 0, 12); c(g, 1.4, 1.4, 0.35, st, 0, 4.75, 0, 12);
        for (let n = 0; n < 8; n++) { const a = n / 8 * PI * 2; b(g, 0.42, 0.45, 0.42, st, Math.sin(a) * 1.22, 5.15, Math.cos(a) * 1.22).rotation.y = a; }
        k.k(g, 1.05, 1.5, M('#7a4fd0'), 0, 5.67, 0, 12); c(g, 0.025, 0.025, 0.6, W, 0, 6.65, 0, 6); b(g, 0.35, 0.22, 0.02, M('#ffd84d'), 0.18, 6.85, 0);
        b(g, 0.75, 1.2, 0.1, WOOD, 0, 0.6, 1.26); c(g, 0.375, 0.375, 0.1, WOOD, 0, 1.2, 1.26, 12).rotation.x = PI / 2;
        for (const y of [2.2, 3.5]) { b(g, 0.16, 0.55, 0.1, DK, 0, y, r(y) + 0.02); for (const sd of [-1, 1]) b(g, 0.1, 0.55, 0.16, DK, sd * (r(y + 0.4) + 0.02), y + 0.4, 0); }
        break;
      }
      case 'rampart': {
        const st = M(col, { roughness: 0.95 }), d2 = M(k.sh(col, 0.8), { roughness: 0.95 });
        b(g, 4, 2.3, 0.9, st, 0, 1.15, 0); b(g, 4.1, 0.2, 1, d2, 0, 2.35, 0);
        for (const x of [-1.5, -0.5, 0.5, 1.5]) b(g, 0.6, 0.55, 0.9, st, x, 2.72, 0);
        for (const [x, y] of [[-1.2, 0.5], [0.3, 0.9], [1.4, 0.4], [-0.4, 1.5], [1, 1.7], [-1.6, 1.9], [0.6, 0.2]]) b(g, 0.5, 0.24, 0.94, d2, x, y, 0);
        break;
      }
      case 'barn': {
        const red = M(col, { roughness: 0.9 });
        b(g, 3.6, 2.4, 4.6, red, 0, 1.2, 0); k.roof(g, 4, 1.5, 5, M('#3a3f4b', { roughness: 0.8 }), 0, 2.4, 0);
        b(g, 1.8, 1.9, 0.06, W, 0, 0.95, 2.31); b(g, 1.6, 1.75, 0.08, red, 0, 0.92, 2.32);
        for (const r of [0.74, -0.74]) b(g, 0.12, 2.3, 0.09, W, 0, 0.92, 2.33).rotation.z = r;
        b(g, 0.8, 0.6, 0.04, W, 0, 2.95, 2.52); b(g, 0.6, 0.45, 0.05, M('#3a3f4b'), 0, 2.95, 2.53);
        for (const x of [-1.8, 1.8]) for (const z of [-2.3, 2.3]) b(g, 0.1, 2.4, 0.1, W, x, 1.2, z);
        break;
      }
      case 'tent': {
        k.roof(g, 2.8, 1.9, 2.8, M(col, { roughness: 0.95 }), 0, 0, 0); k.roof(g, 1, 1.1, 0.06, M(k.sh(col, 0.45)), 0, 0, 1.41);
        for (const z of [-1.4, 1.4]) c(g, 0.03, 0.03, 0.4, WOOD, 0, 1.95, z, 6);
        for (const x of [-1.6, 1.6]) for (const z of [-1.3, 1.3]) b(g, 0.06, 0.15, 0.06, WOOD, x, 0.07, z);
        break;
      }
      case 'lighthouse': {
        const cc = M(col);
        for (let n = 0; n < 5; n++) c(g, 0.9 - (n + 1) * 0.056, 0.9 - n * 0.056, 1, n % 2 ? W : cc, 0, n + 0.5, 0, 16);
        c(g, 0.85, 0.85, 0.12, DK, 0, 5.06, 0, 16); k.t(g, 0.8, 0.025, DK, 0, 5.4, 0).rotation.x = PI / 2;
        c(g, 0.42, 0.42, 0.8, M('#fff3b0', { emissive: '#ffd84d', emissiveIntensity: 1.1, roughness: 0.2 }), 0, 5.52, 0, 12);
        k.k(g, 0.6, 0.6, cc, 0, 6.22, 0, 16); s(g, 0.08, DK, 0, 6.58, 0);
        b(g, 0.4, 0.75, 0.1, WOOD, 0, 0.38, 0.88); b(g, 0.18, 0.3, 0.08, DK, 0, 2.3, 0.78); b(g, 0.18, 0.3, 0.08, DK, 0, 3.6, 0.72);
        break;
      }
      case 'windmill': {
        c(g, 0.85, 1.3, 4.2, M(col, { roughness: 0.9 }), 0, 2.1, 0, 8); k.k(g, 1.05, 1.2, M('#7a4a22'), 0, 4.8, 0, 8);
        c(g, 0.14, 0.14, 0.5, DK, 0, 4.1, 1.05, 10).rotation.x = PI / 2;
        const bl = k.group(g, 0, 4.1, 1.3); g.userData.turn = bl;
        for (let n = 0; n < 4; n++) { const arm = k.group(bl, 0, 0, 0); arm.rotation.z = n * PI / 2 + PI / 4; b(arm, 0.08, 2.4, 0.05, WOOD, 0, 1.25, 0); b(arm, 0.5, 1.9, 0.03, M('#f5e6c8'), 0.3, 1.45, 0.02); }
        b(g, 0.6, 1, 0.1, WOOD, 0, 0.5, 1.27); b(g, 0.35, 0.35, 0.08, DK, 0, 2.6, 1.03);
        break;
      }
      case 'well': {
        const st = M(col, { roughness: 0.95, flatShading: true });
        c(g, 0.8, 0.85, 0.75, st, 0, 0.375, 0, 10); c(g, 0.62, 0.62, 0.02, M('#1e3a6b'), 0, 0.76, 0, 16); c(g, 0.55, 0.55, 0.02, M('#3b82f6', { roughness: 0.1 }), 0, 0.775, 0, 16);
        k.t(g, 0.72, 0.08, st, 0, 0.76, 0).rotation.x = PI / 2;
        for (const x of [-0.72, 0.72]) b(g, 0.12, 1, 0.12, WOOD, x, 1.25, 0);
        k.roof(g, 1.9, 0.5, 1.3, M('#c0452f'), 0, 1.7, 0); c(g, 0.04, 0.04, 1.5, WOOD, 0, 1.5, 0, 6).rotation.z = PI / 2;
        c(g, 0.01, 0.01, 0.3, W, 0, 1.35, 0, 4); c(g, 0.12, 0.1, 0.18, HUB, 0, 1.12, 0, 10);
        break;
      }
      // ---- nature ----
      case 'birch': {
        const lv = M(leaf, { flatShading: true });
        c(g, 0.08, 0.11, 2.2, M('#f2f0ea'), 0, 1.1, 0, 8);
        for (const [y, sd] of [[0.5, 1], [1, -1], [1.5, 1], [1.9, -1]]) b(g, 0.1, 0.05, 0.04, DK, sd * 0.04, y, 0.09);
        i(g, 0.55, lv, 0, 2.3, 0, 1); i(g, 0.4, lv, 0.25, 2, 0.15, 1); i(g, 0.38, lv, -0.22, 2.05, -0.15, 1); i(g, 0.32, lv, 0, 2.75, 0, 1);
        break;
      }
      case 'autumn': {
        c(g, 0.14, 0.2, 1.5, WOOD, 0, 0.75, 0, 8); c(g, 0.05, 0.07, 0.6, WOOD, 0.2, 1.4, 0, 6).rotation.z = -0.6;
        const a = M(col, { flatShading: true }), a2 = M(k.sh(col, 0.8), { flatShading: true }), y = M('#ffd84d', { flatShading: true });
        for (const [x, yy, z, r, m] of [[0, 2, 0, 0.75, a], [0.5, 1.8, 0.2, 0.5, a2], [-0.45, 1.85, -0.15, 0.55, a2], [0.1, 2.5, -0.1, 0.5, a], [-0.2, 2.3, 0.4, 0.4, y]]) i(g, r, m, x, yy, z, 1);
        for (const [x, z] of [[0.6, 0.3], [-0.5, 0.5], [0.3, -0.6]]) b(g, 0.12, 0.02, 0.1, a, x, 0.01, z);
        break;
      }
      case 'snowpine': {
        const gr = M(col === '#8ee05a' ? '#1f8a55' : col, { flatShading: true }), sn = M('#ffffff', { flatShading: true, roughness: 0.9 });
        c(g, 0.12, 0.16, 0.8, WOOD, 0, 0.4, 0, 8);
        for (const [r, h, y] of [[0.95, 1.3, 0.9], [0.75, 1.1, 1.75], [0.52, 0.95, 2.55], [0.3, 0.7, 3.25]]) { k.k(g, r, h, gr, 0, y, 0, 8); k.k(g, r * 0.6, h * 0.55, sn, 0, y + h * 0.225, 0, 8); }
        break;
      }
      case 'cactus': {
        const gm = M(col, { roughness: 0.8 });
        c(g, 0.35, 0.4, 0.08, M('#f5e6c8'), 0, 0.04, 0, 12); c(g, 0.2, 0.22, 1.5, gm, 0, 0.75, 0, 10); s(g, 0.2, gm, 0, 1.5, 0);
        c(g, 0.1, 0.1, 0.3, gm, 0.3, 0.8, 0, 8).rotation.z = PI / 2; c(g, 0.1, 0.1, 0.45, gm, 0.42, 1, 0, 8); s(g, 0.1, gm, 0.42, 1.22, 0);
        c(g, 0.1, 0.1, 0.3, gm, -0.3, 0.6, 0, 8).rotation.z = PI / 2; c(g, 0.1, 0.1, 0.35, gm, -0.42, 0.75, 0, 8); s(g, 0.1, gm, -0.42, 0.93, 0);
        s(g, 0.08, M('#ff6fae'), 0, 1.72, 0);
        break;
      }
      case 'tallgrass': {
        const g1 = M(col), g2 = M(k.sh(col, 0.75));
        for (let n = 0; n < 11; n++) {
          const h = 0.45 + ((n * 29) % 5) / 10, q = k.k(g, 0.05, h, n % 2 ? g1 : g2, ((n * 37) % 10) / 10 - 0.45, h / 2, ((n * 53) % 10) / 10 - 0.45, 4);
          q.rotation.z = ((n % 3) - 1) * 0.2; q.rotation.x = (((n * 7) % 3) - 1) * 0.15;
        }
        break;
      }
      case 'sunflower': {
        const lf = M('#2fbf71');
        c(g, 0.035, 0.045, 1.5, lf, 0, 0.75, 0, 6);
        s(g, 0.16, lf, 0.15, 0.6, 0).scale.set(1.3, 0.25, 0.6); s(g, 0.16, lf, -0.15, 0.9, 0).scale.set(1.3, 0.25, 0.6);
        const hd = k.group(g, 0, 1.6, 0.05); hd.rotation.x = -0.2;
        c(hd, 0.17, 0.17, 0.06, M('#6b3f1f'), 0, 0, 0.03, 16).rotation.x = PI / 2;
        for (let n = 0; n < 12; n++) { const a = n / 12 * PI * 2; b(hd, 0.1, 0.22, 0.03, M(col), Math.cos(a) * 0.25, Math.sin(a) * 0.25, 0).rotation.z = a - PI / 2; }
        break;
      }
      case 'pumpkin': {
        const pm = M(col, { roughness: 0.6 });
        for (let n = 0; n < 6; n++) { const a = n / 6 * PI * 2; s(g, 0.25, pm, Math.cos(a) * 0.16, 0.27, Math.sin(a) * 0.16).scale.set(1, 0.85, 1); }
        s(g, 0.26, pm, 0, 0.28, 0).scale.set(1, 0.9, 1); c(g, 0.04, 0.06, 0.18, M('#2f6b2a'), 0, 0.58, 0, 6); s(g, 0.08, M('#2fbf71'), 0.08, 0.55, 0).scale.set(1.4, 0.3, 0.8);
        break;
      }
      case 'hedge': {
        const hm = M(col, { flatShading: true, roughness: 0.95 });
        b(g, 1.9, 0.08, 0.82, M('#6b4a2b'), 0, 0.04, 0); b(g, 1.9, 0.8, 0.8, hm, 0, 0.45, 0);
        for (const x of [-0.7, -0.2, 0.3, 0.75]) i(g, 0.3, hm, x, 0.9, 0, 1);
        for (const [x, y] of [[-0.5, 0.6], [0.4, 0.35], [0.8, 0.7]]) s(g, 0.04, W, x, y, 0.41);
        break;
      }
      case 'log': {
        const ring = M('#e0b98a'), core = M('#c8935a');
        c(g, 0.32, 0.32, 1.8, M(col), 0, 0.32, 0, 14).rotation.z = PI / 2;
        for (const sd of [-1, 1]) { c(g, 0.3, 0.3, 0.02, ring, sd * 0.905, 0.32, 0, 14).rotation.z = PI / 2; c(g, 0.15, 0.15, 0.022, core, sd * 0.906, 0.32, 0, 14).rotation.z = PI / 2; }
        s(g, 0.1, M('#2fbf71'), 0.3, 0.62, 0.1).scale.set(1.5, 0.4, 1.2);
        break;
      }
      case 'stump': {
        const bk = M(col);
        c(g, 0.36, 0.42, 0.5, bk, 0, 0.25, 0, 12); c(g, 0.34, 0.34, 0.02, M('#e0b98a'), 0, 0.51, 0, 12); c(g, 0.18, 0.18, 0.022, M('#c8935a'), 0, 0.515, 0, 12);
        for (let n = 0; n < 4; n++) { const a = n * PI / 2 + 0.4; b(g, 0.14, 0.12, 0.3, bk, Math.cos(a) * 0.4, 0.06, Math.sin(a) * 0.4).rotation.y = PI / 2 - a; }
        c(g, 0.02, 0.02, 0.1, W, 0.15, 0.57, 0.1, 5); k.half(g, 0.06, M('#e63946'), 0.15, 0.61, 0.1);
        break;
      }
      case 'lilypad': {
        k.disc(g, 0.42, 0.6, M(col, { side: k.THREE.DoubleSide }), 0, 0.02, 0);
        for (let n = 0; n < 6; n++) { const a = n / 6 * PI * 2, q = k.k(g, 0.05, 0.14, M('#ff9ec3'), 0.12 + Math.cos(a) * 0.06, 0.09, 0.08 + Math.sin(a) * 0.06, 5); q.rotation.z = -Math.cos(a) * 0.5; q.rotation.x = Math.sin(a) * 0.5; }
        s(g, 0.04, M('#ffd84d'), 0.12, 0.08, 0.08);
        break;
      }
      case 'hill': {
        k.half(g, 1, M(col, { roughness: 0.95 }), 0, 0, 0).scale.set(2.95, 2, 2.95);
        for (const [x, z] of [[1.2, 1.6], [-1.6, 0.8], [0.4, -1.9]]) s(g, 0.07, M('#ffd84d'), x, Math.sqrt(Math.max(0, 1 - (x * x + z * z) / 8.7)) * 2 + 0.02, z);
        i(g, 0.25, M('#9aa3b5', { flatShading: true }), 2.4, 0.1, -1.2, 0);
        break;
      }
      case 'mountain': {
        const rk = M(col, { flatShading: true, roughness: 0.95 }), rk2 = M(k.sh(col, 0.85), { flatShading: true, roughness: 0.95 }), sn = M('#ffffff', { flatShading: true });
        k.k(g, 2.9, 4.8, rk, 0, 2.4, 0, 9); k.k(g, 1.15, 1.75, sn, 0, 3.925, 0, 9);
        k.k(g, 1.6, 2.8, rk2, 1.6, 1.4, 1, 8); k.k(g, 0.62, 0.95, sn, 1.6, 2.33, 1, 8);
        break;
      }
      // ---- town & park ----
      case 'bench': {
        const wd = M(col), mt = M('#3a3f4b', { metalness: 0.5, roughness: 0.4 });
        for (const z of [-0.12, 0.04, 0.2]) b(g, 1.8, 0.06, 0.14, wd, 0, 0.45, z);
        for (const y of [0.68, 0.86]) b(g, 1.8, 0.12, 0.05, wd, 0, y, -0.28).rotation.x = -0.15;
        for (const x of [-0.75, 0.75]) { b(g, 0.07, 0.45, 0.07, mt, x, 0.22, 0.18); b(g, 0.07, 0.95, 0.07, mt, x, 0.47, -0.24); b(g, 0.07, 0.06, 0.5, mt, x, 0.64, -0.02); }
        break;
      }
      case 'streetlight': {
        const mt = M(col, { metalness: 0.4, roughness: 0.4 });
        c(g, 0.16, 0.2, 0.3, mt, 0, 0.15, 0, 10); c(g, 0.05, 0.07, 3.4, mt, 0, 1.85, 0, 8); b(g, 0.06, 0.06, 0.7, mt, 0, 3.45, 0.3);
        b(g, 0.22, 0.12, 0.42, mt, 0, 3.4, 0.6); b(g, 0.16, 0.04, 0.3, M('#fff3b0', { emissive: '#ffd84d', emissiveIntensity: 1.3 }), 0, 3.33, 0.6);
        break;
      }
      case 'signpost': {
        b(g, 0.1, 1.8, 0.1, WOOD, 0, 0.9, 0);
        for (const [y, r, m] of [[1.45, 0.3, M(col)], [1.1, PI - 0.4, W]]) {
          const ar = k.group(g, 0, y, 0); ar.rotation.y = r; b(ar, 0.7, 0.24, 0.05, m, 0.4, 0, 0);
          const tip = k.k(ar, 0.17, 0.17, m, 0.83, 0, 0, 3); tip.rotation.z = -PI / 2; tip.scale.set(1, 1, 0.3);
        }
        k.k(g, 0.08, 0.12, WOOD, 0, 1.86, 0, 4);
        break;
      }
      case 'mailbox': {
        const m = M(col);
        b(g, 0.08, 0.7, 0.08, WOOD, 0, 0.35, 0); b(g, 0.3, 0.22, 0.5, m, 0, 0.81, 0); c(g, 0.15, 0.15, 0.5, m, 0, 0.92, 0, 12).rotation.x = PI / 2;
        b(g, 0.26, 0.26, 0.02, M(k.sh(col, 0.7)), 0, 0.84, 0.255); b(g, 0.03, 0.22, 0.06, M('#e63946'), 0.17, 0.92, -0.1); b(g, 0.03, 0.08, 0.14, M('#e63946'), 0.17, 1, -0.06);
        break;
      }
      case 'trashcan': {
        const m = M(col, { metalness: 0.5, roughness: 0.4 }), dm = M(k.sh(col, 0.7), { metalness: 0.5, roughness: 0.4 });
        c(g, 0.28, 0.24, 0.75, m, 0, 0.375, 0, 14); for (const y of [0.2, 0.55]) c(g, 0.285, 0.285, 0.04, dm, 0, y, 0, 14);
        c(g, 0.31, 0.31, 0.06, m, 0, 0.78, 0, 14); b(g, 0.16, 0.05, 0.05, dm, 0, 0.84, 0);
        break;
      }
      case 'cone': {
        const m = M(col);
        b(g, 0.6, 0.05, 0.6, m, 0, 0.025, 0); c(g, 0.04, 0.24, 0.7, m, 0, 0.4, 0, 16); c(g, 0.105, 0.139, 0.12, W, 0, 0.48, 0, 16);
        break;
      }
      case 'hydrant': {
        const m = M(col), gy = M('#d0d4dc', { metalness: 0.5 });
        c(g, 0.2, 0.22, 0.08, m, 0, 0.04, 0, 12); c(g, 0.15, 0.16, 0.5, m, 0, 0.33, 0, 12); s(g, 0.15, m, 0, 0.58, 0); c(g, 0.04, 0.05, 0.08, m, 0, 0.75, 0, 8);
        c(g, 0.06, 0.06, 0.42, gy, 0, 0.42, 0, 10).rotation.z = PI / 2; c(g, 0.07, 0.07, 0.12, gy, 0, 0.38, 0.17, 10).rotation.x = PI / 2;
        break;
      }
      case 'fountain': {
        const st = M('#d8dce6', { roughness: 0.8 }), wa = M(col, { transparent: true, opacity: 0.75, roughness: 0.05, emissive: col, emissiveIntensity: 0.15 });
        c(g, 1.45, 1.5, 0.5, st, 0, 0.25, 0, 24); c(g, 1.28, 1.28, 0.04, wa, 0, 0.51, 0, 24); k.t(g, 1.37, 0.1, st, 0, 0.52, 0).rotation.x = PI / 2;
        c(g, 0.14, 0.2, 0.9, st, 0, 0.95, 0, 12); c(g, 0.55, 0.22, 0.25, st, 0, 1.45, 0, 16); c(g, 0.5, 0.5, 0.03, wa, 0, 1.58, 0, 16);
        c(g, 0.05, 0.07, 0.3, st, 0, 1.72, 0, 8); s(g, 0.12, wa, 0, 1.95, 0);
        for (let n = 0; n < 6; n++) { const a = n / 6 * PI * 2; s(g, 0.05, wa, Math.cos(a) * 0.62, 1.3, Math.sin(a) * 0.62); }
        break;
      }
      case 'campfire': {
        const st = M('#9aa3b5', { flatShading: true }), or = M('#ff6a00', { emissive: '#ff6a00', emissiveIntensity: 1.4 });
        c(g, 0.3, 0.3, 0.02, M('#3a3f4b'), 0, 0.01, 0, 12);
        for (let n = 0; n < 8; n++) { const a = n / 8 * PI * 2; i(g, 0.1, st, Math.cos(a) * 0.36, 0.07, Math.sin(a) * 0.36, 0); }
        for (let n = 0; n < 3; n++) { const q = c(g, 0.06, 0.06, 0.62, WOOD, 0, 0.1, 0, 7); q.rotation.z = PI / 2; q.rotation.y = n * PI / 3; }
        k.k(g, 0.2, 0.5, or, 0, 0.38, 0, 8); k.k(g, 0.12, 0.36, M('#ffd84d', { emissive: '#ffd84d', emissiveIntensity: 1.5 }), 0.05, 0.33, 0.04, 8); k.k(g, 0.09, 0.25, or, -0.1, 0.25, -0.06, 7);
        break;
      }
      case 'flag': {
        c(g, 0.12, 0.15, 0.1, DK, 0, 0.05, 0, 10); c(g, 0.03, 0.04, 2.8, HUB, 0, 1.4, 0, 8); s(g, 0.06, M('#ffd84d', { metalness: 0.6 }), 0, 2.84, 0);
        for (let n = 0; n < 3; n++) b(g, 0.32, 0.6, 0.03, M(col), 0.2 + n * 0.31, 2.45, Math.sin(n * 1.4) * 0.04).rotation.y = n % 2 ? 0.12 : -0.12;
        break;
      }
      case 'umbrella': {
        c(g, 0.2, 0.24, 0.06, DK, 0, 0.03, 0, 12); c(g, 0.03, 0.03, 1.9, W, 0, 0.95, 0, 8);
        k.k(g, 1, 0.45, M(col), 0, 1.75, 0, 8); k.t(g, 0.98, 0.03, W, 0, 1.53, 0).rotation.x = PI / 2; s(g, 0.05, W, 0, 2, 0);
        break;
      }
      case 'picnic': {
        const wd = M(col), wd2 = M(k.sh(col, 0.8));
        for (const x of [-0.3, 0, 0.3]) b(g, 0.28, 0.06, 1.6, wd, x, 0.72, 0);
        for (const sd of [-1, 1]) { b(g, 0.28, 0.06, 1.6, wd, sd * 0.75, 0.42, 0); for (const z of [-0.6, 0.6]) b(g, 0.07, 0.85, 0.07, wd2, sd * 0.35, 0.38, z).rotation.z = sd * 0.5; }
        for (const z of [-0.6, 0.6]) b(g, 1.7, 0.06, 0.07, wd2, 0, 0.38, z);
        b(g, 0.5, 0.01, 0.5, M('#e63946'), -0.05, 0.755, -0.2); c(g, 0.13, 0.11, 0.12, M('#c8935a'), 0.1, 0.81, 0.2, 10);
        break;
      }
      case 'swings': {
        const m = M(col, { metalness: 0.3, roughness: 0.5 }), seat = M('#e63946');
        for (const sx of [-1, 1]) for (const zz of [-1, 1]) c(g, 0.05, 0.05, 2.7, m, sx * 1.4, 1.275, zz * 0.45, 8).rotation.x = -zz * 0.34;
        c(g, 0.06, 0.06, 3, m, 0, 2.55, 0, 8).rotation.z = PI / 2;
        for (const x of [-0.6, 0.6]) { for (const r of [-0.2, 0.2]) c(g, 0.012, 0.012, 1.9, DK, x + r, 1.6, 0, 4); b(g, 0.5, 0.05, 0.22, seat, x, 0.65, 0); }
        break;
      }
      // ---- house & furniture ----
      case 'bookshelf': {
        const wd = M(col);
        for (const x of [-0.92, 0.92]) b(g, 0.08, 1.9, 0.5, wd, x, 0.95, 0);
        for (const y of [0.04, 0.66, 1.28, 1.88]) b(g, 1.92, 0.08, 0.5, wd, 0, y, 0);
        b(g, 1.84, 1.9, 0.04, M(k.sh(col, 0.7)), 0, 0.95, -0.23);
        for (const base of [0.08, 0.7, 1.32]) { let x = -0.86, n = Math.round(base * 10); while (x < 0.78) { const w = 0.08 + ((n * 7) % 4) * 0.02, h = 0.36 + ((n * 5) % 4) * 0.04; b(g, w, h, 0.36, M(BOOKS[n % 7]), x + w / 2, base + h / 2, 0.02); x += w + 0.01; if (n % 9 === 5) x += 0.15; n++; } }
        break;
      }
      case 'sofa': {
        const m = M(col, { roughness: 0.95 }), m2 = M(k.sh(col, 1.2), { roughness: 0.95 });
        b(g, 1.9, 0.35, 0.85, m, 0, 0.25, 0); b(g, 1.9, 0.5, 0.22, m, 0, 0.6, -0.32);
        for (const sd of [-1, 1]) { b(g, 0.2, 0.25, 0.85, m, sd * 0.85, 0.55, 0); b(g, 0.72, 0.14, 0.62, m2, sd * 0.37, 0.49, 0.07); b(g, 0.72, 0.36, 0.12, m2, sd * 0.37, 0.67, -0.16); for (const z of [-0.35, 0.35]) b(g, 0.06, 0.08, 0.06, WOOD, sd * 0.85, 0.04, z); }
        break;
      }
      case 'plant': {
        const tc = M('#c8643c'), lf = M(col);
        c(g, 0.22, 0.16, 0.35, tc, 0, 0.175, 0, 14); c(g, 0.24, 0.24, 0.06, tc, 0, 0.35, 0, 14); c(g, 0.2, 0.2, 0.02, M('#4a3220'), 0, 0.37, 0, 14);
        for (let n = 0; n < 7; n++) { const a = n / 7 * PI * 2, q = s(g, 0.12, lf, Math.cos(a) * 0.12, 0.6 + (n % 3) * 0.08, Math.sin(a) * 0.12); q.scale.set(0.6, 1.6, 0.35); q.rotation.z = -0.5; q.rotation.y = -a; }
        break;
      }
      case 'rug': {
        b(g, 1.9, 0.04, 2.8, M(col), 0, 0.02, 0); b(g, 1.7, 0.045, 2.6, M('#f5e6c8'), 0, 0.022, 0); b(g, 1.5, 0.05, 2.4, M(col), 0, 0.025, 0);
        b(g, 0.6, 0.055, 0.6, M('#ffd84d'), 0, 0.028, 0).rotation.y = PI / 4;
        break;
      }
      // ---- vehicles ----
      case 'car': {
        const bd = M(col, { roughness: 0.35, metalness: 0.25 }), gl = M('#1f2a44', { roughness: 0.1, metalness: 0.5 });
        b(g, 1.8, 0.55, 3.7, bd, 0, 0.62, 0); b(g, 1.6, 0.55, 1.9, bd, 0, 1.17, -0.25);
        b(g, 1.45, 0.48, 0.06, gl, 0, 1.17, 0.71); b(g, 1.45, 0.45, 0.06, gl, 0, 1.17, -1.21);
        for (const sd of [-1, 1]) { b(g, 0.06, 0.42, 1.65, gl, sd * 0.805, 1.18, -0.25); b(g, 0.07, 0.44, 0.08, bd, sd * 0.81, 1.18, -0.25); b(g, 0.32, 0.14, 0.05, LIGHT, sd * 0.6, 0.72, 1.86); b(g, 0.3, 0.12, 0.05, TAIL, sd * 0.62, 0.72, -1.86); }
        for (const x of [-0.85, 0.85]) for (const z of [-1.15, 1.15]) wheel(x, 0.36, z, 0.36, 0.26);
        b(g, 1.84, 0.16, 0.12, BUMP, 0, 0.44, 1.88); b(g, 1.84, 0.16, 0.12, BUMP, 0, 0.44, -1.88); b(g, 0.7, 0.16, 0.04, BUMP, 0, 0.66, 1.86); b(g, 0.36, 0.12, 0.02, W, 0, 0.5, -1.95);
        break;
      }
      case 'truck': {
        const bd = M(col, { roughness: 0.35, metalness: 0.25 });
        b(g, 1.6, 0.25, 4.7, DK, 0, 0.45, 0); b(g, 1.9, 1.5, 1.5, bd, 0, 1.2, 1.65);
        b(g, 1.6, 0.6, 0.06, GL, 0, 1.6, 2.41); for (const sd of [-1, 1]) { b(g, 0.06, 0.5, 0.8, GL, sd * 0.955, 1.62, 1.8); b(g, 0.3, 0.15, 0.05, LIGHT, sd * 0.65, 0.8, 2.41); b(g, 0.25, 0.15, 0.05, TAIL, sd * 0.8, 0.75, -2.36); }
        b(g, 2, 2.2, 3.2, M('#f2f4f8'), 0, 1.65, -0.75); b(g, 2.02, 0.25, 3.1, bd, 0, 1.1, -0.75);
        b(g, 1, 0.35, 0.05, BUMP, 0, 0.75, 2.41); b(g, 1.94, 0.18, 0.14, BUMP, 0, 0.45, 2.45);
        for (const x of [-0.85, 0.85]) for (const z of [1.7, -1.3, -2]) wheel(x, 0.42, z, 0.42, 0.3);
        break;
      }
      case 'bus': {
        const bd = M(col, { roughness: 0.4 });
        b(g, 2.5, 2.2, 6.8, bd, 0, 1.45, 0); b(g, 2.4, 0.1, 6.6, M(k.sh(col, 1.1)), 0, 2.6, 0); b(g, 2.54, 0.12, 6.84, DK, 0, 1.2, 0);
        for (const sd of [-1, 1]) { b(g, 0.06, 0.75, 5, GL, sd * 1.255, 1.85, -0.5); for (let n = 0; n < 6; n++) b(g, 0.07, 0.78, 0.1, bd, sd * 1.26, 1.85, -2.9 + n * 0.95); b(g, 0.36, 0.18, 0.05, LIGHT, sd * 0.9, 0.75, 3.41); b(g, 0.3, 0.18, 0.05, TAIL, sd * 0.95, 0.75, -3.41); }
        b(g, 2.2, 0.95, 0.06, GL, 0, 1.85, 3.41); b(g, 2, 0.7, 0.06, GL, 0, 1.9, -3.41); b(g, 0.06, 1.55, 0.85, GL, -1.256, 1.15, 2.55);
        b(g, 1.4, 0.25, 0.05, M('#ffb000', { emissive: '#ff9000', emissiveIntensity: 0.6 }), 0, 2.42, 3.41); b(g, 2.54, 0.2, 0.14, BUMP, 0, 0.45, 3.42);
        for (const x of [-1.1, 1.1]) for (const z of [-2.3, 2.3]) wheel(x, 0.45, z, 0.45, 0.32);
        break;
      }
      case 'motorbike': {
        const bd = M(col, { roughness: 0.3, metalness: 0.3 });
        for (const z of [-0.68, 0.68]) { k.t(g, 0.27, 0.08, TIRE, 0, 0.35, z).rotation.y = PI / 2; c(g, 0.08, 0.08, 0.18, HUB, 0, 0.35, z, 10).rotation.z = PI / 2; }
        b(g, 0.32, 0.26, 0.6, bd, 0, 0.75, 0.15); b(g, 0.3, 0.12, 0.55, DK, 0, 0.82, -0.32); b(g, 0.28, 0.25, 0.4, HUB, 0, 0.5, 0); b(g, 0.2, 0.06, 0.45, bd, 0, 0.68, -0.6);
        for (const x of [-0.09, 0.09]) c(g, 0.03, 0.03, 0.6, HUB, x, 0.62, 0.58, 6).rotation.x = -0.35;
        c(g, 0.02, 0.02, 0.6, DK, 0, 0.95, 0.45, 6).rotation.z = PI / 2; s(g, 0.08, LIGHT, 0, 0.85, 0.58); c(g, 0.04, 0.05, 0.6, HUB, 0.18, 0.42, -0.3, 8).rotation.x = PI / 2;
        break;
      }
      case 'tractor': {
        const bd = M(col, { roughness: 0.45 }), yl = M('#ffd84d');
        b(g, 0.9, 0.7, 1.4, bd, 0, 0.95, 0.55); b(g, 1.1, 0.4, 1.1, bd, 0, 0.85, -0.5); b(g, 0.6, 0.45, 0.05, DK, 0, 0.95, 1.26);
        for (const x of [-0.55, 0.55]) for (const z of [-0.95, 0.1]) b(g, 0.07, 0.8, 0.07, DK, x, 1.55, z);
        b(g, 1.3, 0.08, 1.25, bd, 0, 1.97, -0.42); b(g, 0.5, 0.1, 0.45, DK, 0, 1.1, -0.45); k.t(g, 0.15, 0.025, DK, 0, 1.45, 0.05).rotation.x = -1;
        for (const sd of [-1, 1]) { c(g, 0.62, 0.62, 0.4, TIRE, sd * 0.8, 0.62, -0.6, 18).rotation.z = PI / 2; c(g, 0.3, 0.3, 0.42, yl, sd * 0.8, 0.62, -0.6, 12).rotation.z = PI / 2; c(g, 0.35, 0.35, 0.25, TIRE, sd * 0.6, 0.35, 0.95, 14).rotation.z = PI / 2; c(g, 0.17, 0.17, 0.27, yl, sd * 0.6, 0.35, 0.95, 10).rotation.z = PI / 2; s(g, 0.06, LIGHT, sd * 0.3, 1.15, 1.26); }
        c(g, 0.05, 0.05, 0.7, DK, 0.3, 1.6, 0.9, 8);
        break;
      }
      case 'boat': {
        const hull = [[-0.8, -1.9], [0.8, -1.9], [0.8, 0.7], [0, 1.95], [-0.8, 0.7]], deck = [[-0.7, -1.8], [0.7, -1.8], [0.7, 0.65], [0, 1.75], [-0.7, 0.65]];
        k.slab(g, hull, 0.55, M(col, { roughness: 0.4 }), 0, 0, 0); k.slab(g, hull, 0.15, M('#e63946'), 0, -0.002, 0).scale.set(1.02, 1, 1.01);
        k.slab(g, deck, 0.05, M('#c8935a'), 0, 0.55, 0);
        b(g, 1.1, 0.45, 1, W, 0, 0.82, -0.3); b(g, 1.1, 0.35, 0.05, GL, 0, 1.05, 0.25).rotation.x = -0.4;
        b(g, 1, 0.2, 0.35, M('#3b82f6'), 0, 0.7, -1.4); b(g, 0.3, 0.45, 0.25, DK, 0, 0.55, -2);
        break;
      }
      case 'plane': {
        const bd = M('#f4f6fa', { roughness: 0.4 }), ac = M(col, { roughness: 0.4 });
        c(g, 0.42, 0.32, 4.6, bd, 0, 0.9, 0, 16).rotation.x = PI / 2; s(g, 0.42, bd, 0, 0.9, 2.3).scale.set(1, 1, 0.9);
        c(g, 0.405, 0.39, 1, ac, 0, 0.9, -0.3, 16).rotation.x = PI / 2;
        b(g, 5.8, 0.1, 1.1, ac, 0, 0.75, 0.4); b(g, 2, 0.08, 0.6, ac, 0, 1, -2.1); b(g, 0.08, 0.75, 0.7, ac, 0, 1.35, -2.1);
        s(g, 0.3, GL, 0, 1.22, 1.2).scale.set(1, 0.8, 1.5);
        for (const sd of [-1, 1]) for (let n = 0; n < 4; n++) s(g, 0.06, GL, sd * 0.37, 1, 0.5 - n * 0.45);
        c(g, 0.1, 0.12, 0.2, DK, 0, 0.9, 2.72, 10).rotation.x = PI / 2;
        const pr = k.group(g, 0, 0.9, 2.82); g.userData.turn = pr; b(pr, 0.12, 1.3, 0.04, DK, 0, 0, 0); b(pr, 1.3, 0.12, 0.04, DK, 0, 0, 0);
        for (const [x, z] of [[0.6, 0.6], [-0.6, 0.6], [0, -1.9]]) { c(g, 0.04, 0.04, 0.45, DK, x, 0.4, z, 6); c(g, 0.15, 0.15, 0.1, TIRE, x, 0.15, z, 12).rotation.z = PI / 2; }
        break;
      }
      case 'rocket': {
        const bd = M('#f4f6fa', { roughness: 0.35 }), ac = M(col);
        c(g, 0.55, 0.6, 3.2, bd, 0, 2.1, 0, 20); k.k(g, 0.55, 1.5, ac, 0, 4.45, 0, 20); s(g, 0.06, ac, 0, 5.2, 0); c(g, 0.565, 0.575, 0.25, ac, 0, 3.4, 0, 20);
        c(g, 0.22, 0.22, 0.06, GL, 0, 2.9, 0.56, 16).rotation.x = PI / 2; k.t(g, 0.22, 0.04, HUB, 0, 2.9, 0.58);
        for (let n = 0; n < 4; n++) { const a = n * PI / 2 + PI / 4; b(g, 0.06, 1.2, 0.6, ac, Math.sin(a) * 0.75, 0.6, Math.cos(a) * 0.75).rotation.y = a; }
        c(g, 0.3, 0.42, 0.5, DK, 0, 0.35, 0, 16);
        break;
      }
      // ---- animals ----
      case 'dog': {
        const fur = M(col), dark = M(k.sh(col, 0.6)), lt = M(k.sh(col, 1.35));
        b(g, 0.3, 0.28, 0.55, fur, 0, 0.42, -0.02); b(g, 0.28, 0.26, 0.26, fur, 0, 0.62, 0.3); b(g, 0.16, 0.12, 0.14, lt, 0, 0.57, 0.48); b(g, 0.07, 0.05, 0.04, DK, 0, 0.61, 0.555);
        for (const sd of [-1, 1]) { s(g, 0.025, DK, sd * 0.07, 0.67, 0.43); b(g, 0.06, 0.16, 0.1, dark, sd * 0.15, 0.62, 0.28).rotation.z = sd * 0.25; }
        for (const [x, z] of [[0.09, 0.17], [-0.09, 0.17], [0.09, -0.2], [-0.09, -0.2]]) b(g, 0.08, 0.28, 0.08, fur, x, 0.14, z);
        b(g, 0.05, 0.05, 0.25, fur, 0, 0.58, -0.36).rotation.x = 0.7; b(g, 0.3, 0.05, 0.1, M('#e63946'), 0, 0.52, 0.2);
        break;
      }
      case 'cat': {
        const fur = M(col), dark = M(k.sh(col, 0.7)), lt = M(k.sh(col, 1.35));
        b(g, 0.24, 0.22, 0.5, fur, 0, 0.36, -0.02); b(g, 0.26, 0.22, 0.22, fur, 0, 0.55, 0.27); b(g, 0.12, 0.07, 0.04, lt, 0, 0.5, 0.38); b(g, 0.04, 0.03, 0.02, M('#ff6fae'), 0, 0.53, 0.395);
        for (const sd of [-1, 1]) { k.k(g, 0.06, 0.12, fur, sd * 0.08, 0.71, 0.27, 4); s(g, 0.028, M('#8ee05a', { emissive: '#2fbf71', emissiveIntensity: 0.3 }), sd * 0.065, 0.58, 0.38); }
        for (const [x, z] of [[0.07, 0.15], [-0.07, 0.15], [0.07, -0.18], [-0.07, -0.18]]) b(g, 0.06, 0.25, 0.06, fur, x, 0.125, z);
        b(g, 0.05, 0.05, 0.22, fur, 0, 0.4, -0.36); b(g, 0.05, 0.3, 0.05, fur, 0, 0.53, -0.46);
        for (const z of [-0.15, 0, 0.15]) b(g, 0.245, 0.03, 0.06, dark, 0, 0.475, z);
        break;
      }
      case 'cow': {
        const wh = M(col), sp = DK, pk = M('#ffb3c7');
        b(g, 0.62, 0.55, 1.25, wh, 0, 0.72, -0.05); b(g, 0.63, 0.25, 0.3, sp, 0, 0.8, 0.2); b(g, 0.63, 0.3, 0.25, sp, 0, 0.65, -0.4); b(g, 0.3, 0.02, 0.3, sp, 0.1, 1, -0.2);
        b(g, 0.42, 0.4, 0.4, wh, 0, 0.95, 0.72); b(g, 0.36, 0.18, 0.12, pk, 0, 0.85, 0.95);
        for (const sd of [-1, 1]) { b(g, 0.04, 0.04, 0.01, sp, sd * 0.08, 0.86, 1.01); s(g, 0.035, sp, sd * 0.15, 1.03, 0.92); k.k(g, 0.04, 0.16, M('#f5e6c8'), sd * 0.2, 1.2, 0.68, 6).rotation.z = -sd * 0.5; b(g, 0.14, 0.06, 0.08, wh, sd * 0.27, 1.08, 0.66); }
        for (const x of [-0.2, 0.2]) for (const z of [-0.45, 0.45]) { b(g, 0.14, 0.45, 0.14, wh, x, 0.225, z); b(g, 0.145, 0.07, 0.145, sp, x, 0.035, z); }
        s(g, 0.1, pk, 0, 0.42, -0.3).scale.set(1, 0.6, 1); b(g, 0.04, 0.45, 0.04, wh, 0, 0.7, -0.69); b(g, 0.07, 0.1, 0.07, sp, 0, 0.47, -0.69); s(g, 0.05, M('#ffd84d', { metalness: 0.6 }), 0, 0.72, 0.88);
        break;
      }
      case 'pig': {
        const pk = M(col), dk = M(k.sh(col, 0.75));
        s(g, 0.3, pk, 0, 0.36, -0.02).scale.set(0.9, 0.85, 1.3); s(g, 0.2, pk, 0, 0.45, 0.34);
        c(g, 0.09, 0.09, 0.08, dk, 0, 0.42, 0.54, 12).rotation.x = PI / 2;
        for (const sd of [-1, 1]) { b(g, 0.025, 0.035, 0.01, DK, sd * 0.03, 0.42, 0.585); s(g, 0.025, DK, sd * 0.08, 0.52, 0.49); k.k(g, 0.06, 0.12, pk, sd * 0.11, 0.62, 0.32, 4).rotation.x = 0.4; for (const z of [-0.2, 0.2]) c(g, 0.05, 0.05, 0.16, pk, sd * 0.13, 0.08, z, 8); }
        k.t(g, 0.05, 0.015, pk, 0, 0.45, -0.42);
        break;
      }
      case 'sheep': {
        const wool = M(col, { roughness: 1, flatShading: true }), face = M('#3a3f4b');
        for (const [x, y, z] of [[0, 0.5, 0], [0.14, 0.52, 0.15], [-0.14, 0.52, 0.15], [0.14, 0.52, -0.15], [-0.14, 0.52, -0.15], [0, 0.62, 0.05], [0, 0.6, -0.18], [0, 0.48, 0.22], [0, 0.48, -0.24]]) i(g, 0.17, wool, x, y, z, 1);
        b(g, 0.18, 0.2, 0.2, face, 0, 0.6, 0.36);
        for (const sd of [-1, 1]) { s(g, 0.025, W, sd * 0.06, 0.65, 0.46); b(g, 0.12, 0.04, 0.06, face, sd * 0.12, 0.64, 0.33); for (const z of [-0.16, 0.16]) b(g, 0.06, 0.3, 0.06, face, sd * 0.1, 0.15, z); }
        break;
      }
      case 'horse': {
        const bd = M(col), mn = M('#2b2f3a'), lt = M(k.sh(col, 1.25));
        b(g, 0.45, 0.55, 1.2, bd, 0, 1.15, -0.05); b(g, 0.3, 0.7, 0.3, bd, 0, 1.55, 0.55).rotation.x = 0.5; b(g, 0.26, 0.26, 0.55, bd, 0, 1.85, 0.82).rotation.x = 0.35; b(g, 0.24, 0.2, 0.15, lt, 0, 1.72, 1.07);
        b(g, 0.08, 0.75, 0.12, mn, 0, 1.65, 0.45).rotation.x = 0.5; b(g, 0.1, 0.6, 0.1, mn, 0, 1, -0.72).rotation.x = -0.3; b(g, 0.47, 0.06, 0.4, M('#8b5a2b'), 0, 1.44, 0);
        for (const sd of [-1, 1]) { s(g, 0.03, DK, sd * 0.13, 1.9, 0.85); k.k(g, 0.04, 0.12, bd, sd * 0.08, 2.03, 0.7, 4); for (const z of [-0.45, 0.45]) { b(g, 0.12, 0.9, 0.12, bd, sd * 0.15, 0.45, z); b(g, 0.13, 0.1, 0.13, DK, sd * 0.15, 0.05, z); } }
        break;
      }
      case 'chicken': {
        const wh = M(col), rd = M('#e63946'), or = M('#ffa15c');
        s(g, 0.17, wh, 0, 0.32, 0).scale.set(0.9, 0.95, 1.15); b(g, 0.14, 0.16, 0.08, wh, 0, 0.42, -0.19).rotation.x = -0.5; s(g, 0.1, wh, 0, 0.52, 0.13);
        b(g, 0.03, 0.08, 0.1, rd, 0, 0.63, 0.13); b(g, 0.03, 0.05, 0.03, rd, 0, 0.45, 0.22); k.k(g, 0.03, 0.07, or, 0, 0.51, 0.25, 4).rotation.x = PI / 2;
        for (const sd of [-1, 1]) { s(g, 0.018, DK, sd * 0.06, 0.55, 0.2); c(g, 0.012, 0.012, 0.16, or, sd * 0.05, 0.08, 0, 4); b(g, 0.06, 0.01, 0.07, or, sd * 0.05, 0.005, 0.02); s(g, 0.09, wh, sd * 0.15, 0.33, -0.02).scale.set(0.35, 0.8, 1.2); }
        break;
      }
      case 'duck': {
        const bd = M(col), or = M('#ffa15c');
        s(g, 0.18, bd, 0, 0.18, 0).scale.set(0.95, 0.75, 1.25); s(g, 0.11, bd, 0, 0.42, 0.15); b(g, 0.1, 0.03, 0.1, or, 0, 0.41, 0.27);
        k.k(g, 0.06, 0.12, bd, 0, 0.28, -0.24, 6).rotation.x = -1.2;
        for (const sd of [-1, 1]) { s(g, 0.018, DK, sd * 0.06, 0.45, 0.22); s(g, 0.09, bd, sd * 0.15, 0.2, -0.02).scale.set(0.35, 0.7, 1.3); b(g, 0.06, 0.01, 0.08, or, sd * 0.06, 0.005, 0.02); }
        break;
      }
      case 'bunny': {
        const wh = M(col), pk = M('#ffb3c7');
        s(g, 0.16, wh, 0, 0.17, -0.03).scale.set(1, 1, 1.2); s(g, 0.12, wh, 0, 0.36, 0.1); s(g, 0.05, W, 0, 0.2, -0.23); s(g, 0.015, pk, 0, 0.35, 0.22);
        for (const sd of [-1, 1]) { s(g, 0.05, wh, sd * 0.05, 0.56, 0.07).scale.set(0.7, 2.2, 0.5); s(g, 0.03, pk, sd * 0.05, 0.56, 0.095).scale.set(0.6, 2, 0.3); s(g, 0.02, DK, sd * 0.06, 0.39, 0.2); b(g, 0.06, 0.04, 0.12, wh, sd * 0.07, 0.02, 0.04); }
        break;
      }
      case 'penguin': {
        const bk = M(col), or = M('#ffa15c');
        s(g, 0.2, bk, 0, 0.32, 0).scale.set(0.9, 1.35, 0.85); s(g, 0.16, W, 0, 0.3, 0.06).scale.set(0.85, 1.3, 0.75); s(g, 0.14, bk, 0, 0.66, 0);
        k.k(g, 0.035, 0.09, or, 0, 0.63, 0.16, 6).rotation.x = PI / 2;
        for (const sd of [-1, 1]) { s(g, 0.05, W, sd * 0.05, 0.68, 0.1); s(g, 0.02, DK, sd * 0.05, 0.69, 0.14); const f = s(g, 0.07, bk, sd * 0.18, 0.35, 0); f.scale.set(0.35, 1.5, 0.7); f.rotation.z = sd * 0.3; b(g, 0.08, 0.03, 0.12, or, sd * 0.06, 0.015, 0.05); }
        break;
      }
      default: return false;
    }
    return true;
  }
  // ground blocks: a small drawn picture repeated once per block on every side
  const SURF = { grass: 1, dirt: 1, sand: 1, snow: 1, stone: 1, brick: 1, planks: 1 };
  function surfTex(THREE, kind, cache) {
    const key = 'tex:' + kind; if (cache[key] !== undefined) return cache[key];
    if (typeof document === 'undefined') return (cache[key] = null);
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d');
    if (!x) return (cache[key] = null);
    let sd = kind.length * 97 + kind.charCodeAt(0) * 13; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    const grey = (lo, span) => { const v = lo + Math.floor(r() * span); return `rgb(${v},${v},${v})`; };
    const fill = cl => { x.fillStyle = cl; x.fillRect(0, 0, 64, 64); };
    if (kind === 'brick') { fill('#9c9c9c'); for (let row = 0; row < 4; row++) for (let n = -1; n < 2; n++) { x.fillStyle = grey(212, 43); x.fillRect((row % 2 ? 16 : 0) + n * 32 + 2, row * 16 + 2, 28, 12); } }
    else if (kind === 'planks') { fill('#e8e8e8'); for (let row = 0; row < 4; row++) { x.fillStyle = grey(205, 45); x.fillRect(0, row * 16, 64, 15); x.fillStyle = '#8a8a8a'; x.fillRect(0, row * 16 + 15, 64, 1); x.fillRect(row % 2 ? 20 : 44, row * 16, 1, 15); x.fillStyle = 'rgba(0,0,0,.08)'; for (let n = 0; n < 3; n++) x.fillRect(0, row * 16 + 3 + Math.floor(r() * 10), 64, 1); } }
    else if (kind === 'stone') { fill('#8f8f8f'); for (let n = 0; n < 16; n++) { x.fillStyle = grey(188, 62); x.beginPath(); x.ellipse(r() * 64, r() * 64, 6 + r() * 7, 5 + r() * 5, r() * 3, 0, 7); x.fill(); } }
    else {
      fill('#e4e4e4');
      const cols = kind === 'snow' ? ['#ffffff', '#e8eef5', '#dfe6ee'] : ['#ffffff', '#d2d2d2', '#bdbdbd', '#f0f0f0'];
      for (let n = 0; n < (kind === 'sand' ? 300 : 200); n++) { x.fillStyle = cols[Math.floor(r() * cols.length)]; const w = 1 + Math.floor(r() * (kind === 'grass' ? 2 : 1.6)); x.fillRect(Math.floor(r() * 64), Math.floor(r() * 64), w, w); }
      if (kind === 'grass') { x.fillStyle = 'rgba(0,0,0,.13)'; for (let n = 0; n < 50; n++) x.fillRect(Math.floor(r() * 64), Math.floor(r() * 64), 1, 3); }
    }
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return (cache[key] = t);
  }
  // a 1x1x1 box whose picture repeats once per block on each face of a sx x sy x sz thing
  function tileBox(THREE, geo, sx, sy, sz) {
    const k = 'TB' + sx + ',' + sy + ',' + sz; if (geo[k]) return geo[k];
    const g = new THREE.BoxGeometry(1, 1, 1), uv = g.attributes.uv, dims = [[sz, sy], [sz, sy], [sx, sz], [sx, sz], [sx, sy], [sx, sy]];
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const n = f * 4 + v; uv.setXY(n, uv.getX(n) * dims[f][0], uv.getY(n) * dims[f][1]); }
    uv.needsUpdate = true; return (geo[k] = g);
  }
  // inspector settings on one thing: see-through, shiny/metal/glow, no shadow; hidden things are faint in the editor
  function applyProps(me, pr, cache, ed) {
    const fade = (pr.op ? pr.op / 100 : 1) * (ed && pr.hide ? 0.35 : 1);
    me.traverse(o => {
      if (!o.isMesh) return;
      if (pr.ns) o.castShadow = false;
      if (fade < 1 || pr.mat) {
        const m0 = o.material, k = 'pp' + m0.uuid + (pr.mat || '') + fade;
        o.material = cache[k] || (cache[k] = (() => {
          const m = m0.clone();
          if (pr.mat === 'shiny') { m.roughness = 0.12; m.metalness = 0.1; }
          if (pr.mat === 'metal') { m.roughness = 0.25; m.metalness = 0.55; }
          if (pr.mat === 'glow' && m.emissive) { m.emissive.copy(m.color); m.emissiveIntensity = 0.9; }
          if (fade < 1) { m.transparent = true; m.opacity = (m0.opacity == null ? 1 : m0.opacity) * fade; m.depthWrite = fade > 0.6; }
          return m;
        })());
      }
    });
    if (pr.hide && !ed) me.visible = false;
  }
  // One thing, centered on its space. Shared by the Studio editor (ed: drawn for the editor).
  function makeBlock(THREE, b, cache, geo, ed) {
    THREE_ = THREE;
    const [, , , t, c] = b, col = COLORS[c], green = col === '#ffffff' ? '#2fbf71' : col;
    const G = (k, f) => geo[k] || (geo[k] = f());
    const M = (cl, o) => { const k = 'p' + cl + JSON.stringify(o || {}); return cache[k] || (cache[k] = new THREE.MeshStandardMaterial({ color: cl, roughness: 0.75, ...(o || {}) })); };
    const part = (parent, g, m, px, py, pz) => { const q = new THREE.Mesh(g, m); q.position.set(px, py, pz); q.castShadow = true; q.receiveShadow = true; parent.add(q); return q; };
    const box = (w, h, d) => G('b' + w + h + d, () => new THREE.BoxGeometry(w, h, d));
    const cyl = (a, r, h, n = 12) => G('c' + a + r + h + n, () => new THREE.CylinderGeometry(a, r, h, n));
    const ball = (r, d = 1) => G('i' + r + d, () => new THREE.IcosahedronGeometry(r, d));
    const me = new THREE.Group();
    if (SURF[t]) {
      const E = ext(b), mk = (kind, cl) => { const k = 'sf' + kind + cl; return cache[k] || (cache[k] = new THREE.MeshStandardMaterial({ color: cl, roughness: kind === 'stone' ? 0.9 : 0.85, map: surfTex(THREE, kind, cache) })); };
      if (t === 'grass') {
        const top = Math.min(0.5, 0.2 / E.sy);
        part(me, tileBox(THREE, geo, E.sx, E.sy, E.sz), mk('dirt', '#9a6a3a'), 0, -top / 2, 0).scale.y = 1 - top;
        part(me, tileBox(THREE, geo, E.sx, 1, E.sz), mk('grass', green), 0, 0.5 - top / 2, 0).scale.set(1.002, top, 1.002);
      } else part(me, tileBox(THREE, geo, E.sx, E.sy, E.sz), mk(t, col), 0, 0, 0);
      return finish(me, b, cache, ed);
    }
    if (TYPES[t] && TYPES[t].tags && !SURF[t]) {
      const D = TYPES[t].def || [1, 1, 1], g = new THREE.Group();
      g.scale.set(1 / D[0], 1 / D[1], 1 / D[2]); g.position.y = -0.5; me.add(g);
      assetModel(t, kit(THREE, cache, geo), g, col);
      if (g.userData.turn) me.userData.turn = g.userData.turn;
      return finish(me, b, cache, ed);
    }
    switch (t) {
      case 'coin': { const q = part(me, cyl(0.32, 0.32, 0.08, 20), blockMesh(THREE, 'coin', 0, cache), 0, 0, 0); q.rotation.x = Math.PI / 2; me.userData.spin = q; break; }
      case 'heart': { const m = M('#e63946', { emissive: '#e63946', emissiveIntensity: 0.4 }); const h = new THREE.Group(); part(h, ball(0.17, 1), m, -0.11, 0.08, 0); part(h, ball(0.17, 1), m, 0.11, 0.08, 0); const p = part(h, G('hc', () => new THREE.ConeGeometry(0.25, 0.35, 16)), m, 0, -0.14, 0); p.rotation.z = Math.PI; me.add(h); me.userData.spin = h; break; }
      case 'chest': part(me, box(0.8, 0.45, 0.55), M('#8b5a2b'), 0, -0.27, 0); part(me, box(0.82, 0.18, 0.57), M(col), 0, 0.03, 0); part(me, box(0.12, 0.12, 0.04), M('#ffd84d', { metalness: 0.6 }), 0, -0.12, 0.29); me.userData.lid = me.children[1]; break;
      case 'water': part(me, box(1, 0.9, 1), blockMesh(THREE, 'water', c, cache), 0, -0.05, 0).castShadow = false; break;
      case 'wedge': part(me, G('wedge', () => wedgeGeo(THREE)), blockMesh(THREE, 'block', c, cache), 0, 0, 0); break;
      case 'stairs': for (let i = 0; i < 4; i++) part(me, box(1, 0.25 * (i + 1), 0.25), M(col), 0, -0.5 + 0.125 * (i + 1), -0.375 + 0.25 * i); break;
      case 'wall': part(me, box(1, 1, 1), M(col, { roughness: 0.9 }), 0, 0, 0); break;
      case 'crate': part(me, box(1, 1, 1), M('#c8935a'), 0, 0, 0); for (const [x, z] of [[0, 0.505], [0, -0.505]]) { part(me, box(0.9, 0.12, 0.02), M(col), x, 0.3, z); part(me, box(0.9, 0.12, 0.02), M(col), x, -0.3, z); } break;
      case 'window': part(me, box(1, 1, 0.3), M(col), 0, 0, 0); part(me, box(0.7, 0.7, 0.32), M('#bfefff', { transparent: true, opacity: 0.55, roughness: 0.1 }), 0, 0, 0); break;
      case 'door': part(me, box(0.9, 1, 0.12), M(col), 0, 0, -0.44); part(me, G('knob', () => new THREE.SphereGeometry(0.06, 10, 8)), M('#ffd84d', { metalness: 0.6 }), 0.3, 0, -0.37); break;
      case 'pillar': part(me, cyl(0.25, 0.25, 0.9, 16), M(col === '#8ee05a' ? '#f5e6c8' : col), 0, 0, 0); part(me, box(0.6, 0.06, 0.6), M('#f5e6c8'), 0, 0.47, 0); part(me, box(0.6, 0.06, 0.6), M('#f5e6c8'), 0, -0.47, 0); break;
      case 'table': part(me, box(0.95, 0.08, 0.95), M(col), 0, 0.06, 0); for (const [x, z] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) part(me, box(0.07, 0.5, 0.07), M('#8b5a2b'), x, -0.24, z); break;
      case 'chair': part(me, box(0.65, 0.07, 0.65), M(col), 0, -0.02, 0); part(me, box(0.65, 0.55, 0.07), M(col), 0, 0.28, -0.29); for (const [x, z] of [[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]]) part(me, box(0.06, 0.45, 0.06), M('#8b5a2b'), x, -0.27, z); break;
      case 'bed': part(me, box(0.95, 0.25, 0.95), M('#8b5a2b'), 0, -0.37, 0); part(me, box(0.9, 0.12, 0.9), M('#ffffff'), 0, -0.2, 0); part(me, box(0.9, 0.06, 0.6), M(col), 0, -0.12, 0.15); part(me, box(0.5, 0.1, 0.2), M('#ffffff'), 0, -0.09, -0.32); break;
      case 'barrel': part(me, cyl(0.36, 0.36, 1, 16), M('#a8703f'), 0, 0, 0); for (const y of [-0.3, 0.3]) part(me, cyl(0.375, 0.375, 0.07, 16), M(col), 0, y, 0); break;
      case 'bridge': part(me, box(1, 0.2, 1), M('#a8703f'), 0, -0.4, 0); for (const x of [-0.25, 0.25]) part(me, box(0.02, 0.21, 1), M('#7a4a22'), x, -0.4, 0); break;
      case 'lamp': part(me, cyl(0.07, 0.09, 1, 10), M('#3a3f4b'), 0, 0, 0); part(me, G('bulb', () => new THREE.SphereGeometry(0.2, 14, 10)), M('#ffe9a0', { emissive: '#ffd84d', emissiveIntensity: 1.2 }), 0, 0.6, 0); break;
      case 'torch': part(me, cyl(0.04, 0.05, 0.6, 8), M('#8b5a2b'), 0, -0.2, 0); part(me, G('flame', () => new THREE.ConeGeometry(0.1, 0.25, 10)), M('#ffa15c', { emissive: '#ff6a00', emissiveIntensity: 1.5 }), 0, 0.2, 0); break;
      case 'tree': { part(me, cyl(0.16, 0.22, 1, 10), M('#8b5a2b'), 0, 0, 0); const lv = M(green); part(me, ball(0.85), lv, 0, 1.2, 0); part(me, ball(0.55), lv, 0.35, 1.8, 0.1); break; }
      case 'pine': { part(me, cyl(0.12, 0.16, 1, 8), M('#8b5a2b'), 0, 0, 0); const lv = M(green === '#8ee05a' ? '#1f8a55' : green); for (let i = 0; i < 3; i++) part(me, G('pc' + i, () => new THREE.ConeGeometry(0.8 - i * 0.2, 0.9, 10)), lv, 0, 0.8 + i * 0.55, 0); break; }
      case 'palm': { const tr = part(me, cyl(0.09, 0.13, 2, 8), M('#b07a45'), 0, 0.5, 0); tr.rotation.z = 0.12; for (let i = 0; i < 6; i++) { const l = part(me, box(1.1, 0.04, 0.3), M(green), Math.cos(i) * 0.5 - 0.1, 1.5, Math.sin(i * 1.05) * 0.5); l.rotation.y = i * 1.05; l.rotation.z = -0.35; } part(me, ball(0.12, 0), M('#8b5a2b'), -0.05, 1.45, 0.1); break; }
      case 'flower': for (const [fx, fz, k] of [[-0.2, -0.15, 0], [0.18, 0.1, 1], [-0.05, 0.25, 2], [0.25, -0.22, 3]]) { part(me, cyl(0.02, 0.02, 0.4, 5), M('#2fbf71'), fx, -0.3, fz); part(me, G('petal', () => new THREE.SphereGeometry(0.09, 10, 8)), M(k % 2 ? col : '#ffd84d'), fx, -0.08, fz); } break;
      case 'bush': part(me, ball(0.45), M(green), 0, -0.15, 0); part(me, ball(0.3), M('#2fbf71'), 0.25, -0.2, 0.15); break;
      case 'mushroom': { part(me, cyl(0.15, 0.2, 0.5, 10), M('#f5e6c8'), 0, -0.25, 0); const cap = part(me, G('mcap', () => new THREE.SphereGeometry(0.45, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2)), M(col === '#8ee05a' ? '#e63946' : col), 0, 0, 0); cap.scale.y = 0.7; for (const [x, z] of [[0.2, 0.1], [-0.15, 0.2], [0, -0.25]]) part(me, ball(0.06, 0), M('#ffffff'), x, 0.25, z); break; }
      case 'fence': for (const fx of [-0.4, 0, 0.4]) part(me, box(0.12, 0.9, 0.08), M(col), fx, -0.05, 0); for (const fy of [-0.2, 0.2]) part(me, box(1, 0.08, 0.06), M(col), 0, fy, 0.05); break;
      case 'rock': part(me, G('rock', () => new THREE.DodecahedronGeometry(0.55, 0)), M('#9aa3b5', { flatShading: true }), 0, -0.1, 0).scale.set(1, 0.75, 0.9); break;
      case 'crystal': for (const [x, h, r] of [[0, 0.9, 0], [0.18, 0.55, 0.4], [-0.16, 0.6, -0.4]]) { const q = part(me, G('cr' + h, () => new THREE.OctahedronGeometry(0.2)), M(col === '#8ee05a' ? '#b28bff' : col, { emissive: col === '#8ee05a' ? '#7a4fd0' : col, emissiveIntensity: 0.4, roughness: 0.2, flatShading: true }), x, -0.5 + h / 2, 0); q.scale.set(0.8, h * 2.4, 0.8); q.rotation.z = r; } break;
      case 'cloud': for (const [x, y, r] of [[0, 0, 0.38], [0.3, -0.05, 0.28], [-0.3, -0.05, 0.3], [0.1, 0.15, 0.25]]) part(me, ball(r, 1), M('#ffffff', { roughness: 1 }), x, y - 0.1, 0); break;
      case 'spawner': { part(me, cyl(0.45, 0.45, 0.1, 20), M('#3a3f4b'), 0, -0.45, 0); const ring = part(me, G('ring', () => new THREE.TorusGeometry(0.38, 0.07, 10, 28)), M('#7a4fd0', { emissive: '#7a4fd0', emissiveIntensity: 1 }), 0, 0.05, 0); me.userData.spin = ring; part(me, G('disc', () => new THREE.CircleGeometry(0.34, 24)), M('#3b1f4f', { emissive: '#7a4fd0', emissiveIntensity: 0.4, side: THREE.DoubleSide }), 0, 0.05, 0); break; }
      case 'zombie': case 'fighter': case 'bot': { const ch = charModel(THREE, t, c); ch.scale.setScalar(0.74); ch.position.y = -0.5; if (t === 'zombie') for (const a of ['armL', 'armR']) ch.getObjectByName(a).rotation.x = -1.4; me.add(ch); me.userData.char = ch; break; }
      default: {
        const q = part(me, box(1, 1, 1), blockMesh(THREE, t, c, cache), 0, 0, 0); if (t === 'glass') q.castShadow = false;
        if (t === 'goal') { part(me, cyl(0.05, 0.05, 1.6, 8), blockMesh(THREE, 'block', 14, cache), 0, 1.3, 0); part(me, box(0.6, 0.4, 0.04), blockMesh(THREE, 'block', 7, cache), 0.32, 1.85, 0); }
        if (t === 'check') part(me, box(0.36, 0.24, 0.04), blockMesh(THREE, 'block', 10, cache), 0, 0.75, 0);
        if (t === 'spawn') part(me, G('star', () => new THREE.OctahedronGeometry(0.22)), blockMesh(THREE, 'block', 10, cache), 0, 0.8, 0);
        if (t === 'jump') part(me, cyl(0.38, 0.38, 0.1, 20), blockMesh(THREE, 'block', 7, cache), 0, 0.55, 0);
        if (t === 'boost') for (const z of [-0.2, 0.15]) { const a = part(me, G('chev', () => new THREE.ConeGeometry(0.22, 0.25, 3)), M('#ffd84d', { emissive: '#ffd84d', emissiveIntensity: 0.8 }), 0, 0.52, z); a.rotation.x = Math.PI / 2; a.scale.y = 0.4; }
        if (t === 'move') part(me, box(0.7, 0.04, 0.12), blockMesh(THREE, 'block', 13, cache), 0, 0.52, 0);
      }
    }
    return finish(me, b, cache, ed);
  }
  function finish(me, b, cache, ed) { if (b[8] && typeof b[8] === 'object') applyProps(me, b[8], cache, ed); return place(me, b); }
  function lights(THREE, scene, sky) {
    const [a, b] = SKIES[sky] || SKIES.day;
    scene.background = new THREE.Color(a); scene.fog = new THREE.Fog(b, 50, 150);
    scene.add(new THREE.HemisphereLight(0xffffff, sky === 'night' ? 0x302860 : 0x88aa77, sky === 'night' ? 1.0 : 1.7));
    const sun = new THREE.DirectionalLight(sky === 'sunset' ? 0xffd2a0 : 0xffffff, sky === 'night' ? 0.8 : 1.8);
    sun.position.set(20, 40, 15); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, far: 120 });
    scene.add(sun); scene.add(sun.target); return sun;
  }

  // ---------- playing ----------
  function start(THREE, host, worldIn, opts = {}) {
    const W = clean(worldIn), Z = window.ZanyAvatar, GM = W.game, combat = COMBAT(GM.type);
    useGame(GM);
    const SPD = 3 + GM.speed * 0.7, JMP = 6 + GM.jump * 0.9, COOL = 1.2 / (0.5 + GM.rate * 0.25), REACH = 1.0 + GM.range * 0.35, SHOT = 6 + GM.range * 3;
    const PDMG = GM.dmg * 5, EHP = GM.ehp * 10, EDMG = GM.edmg, ESPD = 1 + GM.espeed * 0.45;
    host.classList.add('zp-host');
    const cv = document.createElement('canvas'); cv.className = 'zp-canvas'; cv.tabIndex = 0; host.append(cv);
    const hud = document.createElement('div'); hud.className = 'zp-hud'; host.append(hud);
    const css = document.createElement('style');
    css.textContent = `.zp-host{position:relative;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none}.zp-canvas{display:block;width:100%;height:100%;outline:0}
.zp-hud{position:absolute;inset:0;pointer-events:none;font:800 18px system-ui,sans-serif;color:#fff;text-shadow:0 2px 3px #0008}
.zp-top{position:absolute;top:10px;left:12px;right:200px;display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center}.zp-top span:not(:empty){background:#0005;border-radius:99px;padding:4px 12px}
.zp-msg{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);text-align:center;font-size:34px;background:#0007;border-radius:18px;padding:16px 26px;display:none;pointer-events:auto}
.zp-msg button{font:800 18px system-ui;margin:12px 6px 0;border:0;border-radius:99px;padding:10px 20px;background:#ffd84d;color:#17153a;cursor:pointer}
.zp-help{position:absolute;bottom:10px;left:12px;font-size:13px;opacity:.85}
.zp-tools{position:absolute;top:10px;right:12px;display:flex;gap:8px;align-items:flex-start;pointer-events:auto}
.zp-tools button{font:800 15px system-ui;border:0;border-radius:99px;padding:7px 13px;background:#0006;color:#fff;cursor:pointer}
.zp-tools button[aria-pressed=true]{background:#ffd84d;color:#17153a}
.zp-set{position:absolute;top:44px;right:0;background:#17153ae6;border-radius:14px;padding:10px 14px;font-size:14px;white-space:nowrap}.zp-set input{display:block;width:180px;margin-top:6px}
.zp-say{position:absolute;transform:translate(-50%,-100%);background:#fff;color:#17153a;text-shadow:none;font-size:16px;border-radius:14px;padding:7px 12px;max-width:240px;display:none;box-shadow:0 3px 0 #0003}
.zp-nick{position:absolute;transform:translate(-50%,-100%);font-size:13px;background:#0006;border-radius:8px;padding:1px 7px;white-space:nowrap}
.zp-hurt{position:absolute;inset:0;background:radial-gradient(transparent 55%,#e6394688);opacity:0;transition:opacity .25s}
.zp-joy{position:absolute;left:24px;bottom:24px;width:120px;height:120px;border-radius:50%;background:#fff3;border:3px solid #fff6;pointer-events:auto;display:none}.zp-joy i{position:absolute;left:35px;top:35px;width:50px;height:50px;border-radius:50%;background:#fffa}
.zp-jump,.zp-atk{position:absolute;right:28px;bottom:34px;width:86px;height:86px;border-radius:50%;background:#ffd84dcc;border:0;font:900 16px system-ui;color:#17153a;pointer-events:auto;display:none}
.zp-atk{right:126px;bottom:60px;width:74px;height:74px;background:#e63946cc;color:#fff;font-size:26px}
@media (pointer:coarse){.zp-joy,.zp-jump{display:block}.zp-atk.on{display:block}.zp-help{display:none}}`;
    host.append(css);
    hud.innerHTML = `<div class="zp-hurt"></div><div class="zp-top"><span class="zp-name"></span><span class="zp-hp"></span><span class="zp-coins"></span><span class="zp-goal"></span><span class="zp-time"></span></div><div class="zp-msg"></div>
<div class="zp-help"></div>
<div class="zp-tools"><button class="zp-lock" aria-pressed="false" title="Shift lock (Shift)">🔒 Shift lock</button><button class="zp-gear" aria-expanded="false" title="Camera settings">⚙️</button>
<div class="zp-set" hidden><label>Camera sensitivity <b class="zp-sv"></b><input type="range" class="zp-sens" min="0.2" max="3" step="0.1"></label></div></div><div class="zp-joy"><i></i></div><button class="zp-atk" aria-label="Attack">⚔</button><button class="zp-jump">JUMP</button>`;
    const $h = s => hud.querySelector(s);
    $h('.zp-name').textContent = W.name;
    const armed = GM.weapon !== 'none' && combat;
    $h('.zp-help').textContent = 'Move: WASD or arrows · Jump: Space · Camera: drag · Shift: shift lock' + (armed ? ' · Attack: click or F' : '');
    if (armed) $h('.zp-atk').classList.add('on');

    const ren = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
    ren.setPixelRatio(Math.min(2, devicePixelRatio || 1)); ren.shadowMap.enabled = true;
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
    const sun = lights(THREE, scene, W.sky);
    const cache = {}, geo = {};
    // everything you can bump into, in 4x4 buckets so it stays fast with thousands of blocks
    const boxes = [], buckets = new Map(), movers = [], ramps = [], waters = [], pickups = [], vanishers = [], chars = [], portals = [], spinners = [], turners = [];
    const bk = (x, z) => Math.floor(x / 4) + ',' + Math.floor(z / 4);
    const addBox = bx => { boxes.push(bx); for (let i = Math.floor(bx.x0 / 4); i <= Math.floor(bx.x1 / 4); i++) for (let j = Math.floor(bx.z0 / 4); j <= Math.floor(bx.z1 / 4); j++) { const k = i + ',' + j; (buckets.get(k) || buckets.set(k, []).get(k)).push(bx); } };
    let spawn = [0, 1, 0], checksTotal = 0;
    for (const b of W.blocks) {
      const me = makeBlock(THREE, b, cache, geo); scene.add(me);
      const [, y, , t] = b, E = ext(b), T = TYPES[t], s = { b, me, t, y, E, on: true, timer: 0 };
      if (me.userData.spin) spinners.push(me.userData.spin);
      if (t === 'spawn') spawn = [E.cx, y + E.ey, E.cz];
      if (t === 'check') checksTotal++;
      const pr = b[8] || {};
      if (me.userData.turn) turners.push(me.userData.turn);
      if (T.ramp && !pr.nc) ramps.push(s);
      if (t === 'water') waters.push({ x0: E.cx - E.ex / 2, x1: E.cx + E.ex / 2, y0: y, y1: y + E.ey * 0.9, z0: E.cz - E.ez / 2, z1: E.cz + E.ez / 2 });
      if (t === 'coin' || t === 'heart' || t === 'chest') pickups.push(s);
      if (t === 'spawner') portals.push({ s, x: E.cx, y, z: E.cz, k: E.sy, timer: 2 + Math.random() * 2, alive: 0 });
      if (T.char) chars.push(newChar(t, me, b, E));
      if (!T.solid || pr.nc) continue;
      if (t === 'vanish') vanishers.push(s);
      let [wx, hy, wz] = T.box || [1, 1, 1]; const r = b[5] || 0, ang = r * Math.PI / 2; let bx;
      if (pr.tx || pr.tz) {
        // tilted: bump into the box that holds the whole tilted thing (simple and safe, never fall through)
        const eu = new THREE.Euler((pr.tx || 0) * Math.PI / 180, ang, (pr.tz || 0) * Math.PI / 180), v = new THREE.Vector3(), cy = y + E.sy / 2;
        bx = { s, x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 };
        for (const ix of [-1, 1]) for (const iy of [0, 1]) for (const iz of [-1, 1]) {
          v.set(ix * E.sx * wx / 2, -E.sy / 2 + iy * E.sy * hy, iz * E.sz * wz / 2).applyEuler(eu);
          bx.x0 = Math.min(bx.x0, E.cx + v.x); bx.x1 = Math.max(bx.x1, E.cx + v.x); bx.y0 = Math.min(bx.y0, cy + v.y); bx.y1 = Math.max(bx.y1, cy + v.y); bx.z0 = Math.min(bx.z0, E.cz + v.z); bx.z1 = Math.max(bx.z1, E.cz + v.z);
        }
      } else if (Number.isInteger(r)) {
        if (r % 2) [wx, wz] = [wz, wx];
        bx = { s, x0: E.cx - E.ex * wx / 2, x1: E.cx + E.ex * wx / 2, y0: y, y1: y + E.ey * hy, z0: E.cz - E.ez * wz / 2, z1: E.cz + E.ez * wz / 2 };
      } else {
        // turned to any angle: a turned box (o), plus the square around it for the quick lookup
        const o = { cx: E.cx, cz: E.cz, c: Math.cos(ang), s: Math.sin(ang), hx: E.sx * wx / 2, hz: E.sz * wz / 2 };
        const rx = Math.abs(o.c) * o.hx + Math.abs(o.s) * o.hz, rz = Math.abs(o.s) * o.hx + Math.abs(o.c) * o.hz;
        bx = { s, o, x0: E.cx - rx, x1: E.cx + rx, y0: y, y1: y + E.ey * hy, z0: E.cz - rz, z1: E.cz + rz };
      }
      if (t === 'move') { s.ox = E.cx; s.bx = bx; movers.push(s); } else addBox(bx);
    }
    function newChar(t, me, b, E) {
      const k = E.sy, hp = t === 'bot' ? 0 : EHP * k;
      const c = { t, me, b, k, x: E.cx, y: b[1], z: E.cz, hx: E.cx, hz: E.cz, on: true, say: b[6] || '', hp, max: hp, cd: 0, swing: 0, hitT: 0 };
      if (t !== 'bot' && combat) { const bar = new THREE.Mesh(G2('bar', () => new THREE.PlaneGeometry(0.9, 0.1)), new THREE.MeshBasicMaterial({ color: 0x2fbf71, depthTest: false })); bar.position.y = 1.35; bar.renderOrder = 9; me.add(bar); c.bar = bar; }
      return c;
    }
    function G2(k, f) { return geo[k] || (geo[k] = f()); }
    const enemiesAtStart = chars.filter(c => c.t !== 'bot').length;
    // player
    const look = Z.normalize(opts.look || Z.local()), av = Z.build(THREE, look); av.scale.setScalar(0.74); scene.add(av);
    let weapon = null; if (armed) { weapon = weaponModel(THREE, GM.weapon, COLORS[GM.wcolor], GM); av.getObjectByName('armR').add(weapon); }
    const P = { x: spawn[0], y: spawn[1], z: spawn[2], vx: 0, vy: 0, vz: 0, ground: null, face: 0, check: spawn.slice(), coins: 0, t0: performance.now(), won: false, dead: 0, hp: GM.hp, hurt: 0, cd: 0, swing: 0, boost: 0, swim: false, passed: new Set(), kos: 0 };
    const HW = 0.3, HH = 1.7;
    let yaw = Math.PI, pitch = 0.35, dist = 7, sens = getSens(), lock = false;
    const keys = {}, joy = { x: 0, y: 0 }; let jumpQ = false, atkQ = false;
    const kd = e => {
      if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) setLock(!lock);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      keys[e.code] = true; if (e.code === 'Space') jumpQ = true; if (e.code === 'KeyF' || e.code === 'KeyE') atkQ = true;
    };
    const ku = e => { keys[e.code] = false; };
    addEventListener('keydown', kd); addEventListener('keyup', ku);
    let drag = null;
    cv.addEventListener('pointerdown', e => { cv.focus(); if (lock) { atkQ = true; return; } drag = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: 0 }; cv.setPointerCapture(e.pointerId); });
    const turn = (mx, my) => { yaw -= mx * 0.008 * sens; pitch = Math.max(-0.2, Math.min(1.2, pitch + my * 0.006 * sens)); };
    cv.addEventListener('pointermove', e => { if (lock || !drag || drag.id !== e.pointerId) return; drag.moved += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y); turn(e.clientX - drag.x, e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; });
    cv.addEventListener('pointerup', () => { if (drag && drag.moved < 6) atkQ = true; drag = null; }); cv.addEventListener('pointercancel', () => { drag = null; });
    // Shift lock: Shift (or the 🔒 button) locks the mouse; moving it turns the camera and you face where you look
    const mm = e => { if (lock && document.pointerLockElement === cv) turn(e.movementX, e.movementY); };
    document.addEventListener('mousemove', mm);
    const lb = $h('.zp-lock'), gb = $h('.zp-gear'), sb = $h('.zp-sens'), sv = $h('.zp-sv');
    const setLock = on => {
      lock = on; lb.setAttribute('aria-pressed', String(on));
      if (on && cv.requestPointerLock && !matchMedia('(pointer:coarse)').matches) { try { const r = cv.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch {} }
      if (!on && document.pointerLockElement === cv) document.exitPointerLock();
    };
    const plc = () => { if (lock && document.pointerLockElement !== cv && !matchMedia('(pointer:coarse)').matches) { lock = false; lb.setAttribute('aria-pressed', 'false'); } };
    document.addEventListener('pointerlockchange', plc);
    cv.addEventListener('wheel', e => { e.preventDefault(); dist = Math.max(3, Math.min(20, dist + e.deltaY * 0.01)); }, { passive: false });
    sb.value = String(sens); sv.textContent = sens.toFixed(1) + '×';
    lb.addEventListener('click', () => setLock(!lock));
    gb.addEventListener('click', () => { const p = $h('.zp-set'); p.hidden = !p.hidden; gb.setAttribute('aria-expanded', String(!p.hidden)); });
    sb.addEventListener('input', () => { sens = +sb.value; sv.textContent = sens.toFixed(1) + '×'; try { localStorage.setItem(SENS_KEY, String(sens)); } catch {} });
    $h('.zp-jump').addEventListener('pointerdown', e => { e.preventDefault(); jumpQ = true; });
    $h('.zp-atk').addEventListener('pointerdown', e => { e.preventDefault(); atkQ = true; });
    const jy = $h('.zp-joy'), knob = jy.querySelector('i'); let jid = null; const jr = 60;
    const jmove = e => { const r = jy.getBoundingClientRect(); let dx = e.clientX - r.left - jr, dy = e.clientY - r.top - jr; const l = Math.hypot(dx, dy); if (l > jr) { dx *= jr / l; dy *= jr / l; } joy.x = dx / jr; joy.y = dy / jr; knob.style.transform = `translate(${dx}px,${dy}px)`; };
    jy.addEventListener('pointerdown', e => { jid = e.pointerId; jy.setPointerCapture(jid); jmove(e); });
    jy.addEventListener('pointermove', e => { if (e.pointerId === jid) jmove(e); });
    const jend = () => { jid = null; joy.x = joy.y = 0; knob.style.transform = ''; };
    jy.addEventListener('pointerup', jend); jy.addEventListener('pointercancel', jend);
    const bubble = document.createElement('div'); bubble.className = 'zp-say'; hud.append(bubble);

    const msg = (html, buttons) => { const m = $h('.zp-msg'); m.innerHTML = html; for (const [t, f] of buttons || []) { const b = document.createElement('button'); b.textContent = t; b.onclick = f; m.append(b); } m.style.display = html ? 'block' : 'none'; };
    let flashT = 0, flashTxt = ''; const flash = t => { flashTxt = t; flashT = 1.4; };
    const respawn = () => { [P.x, P.y, P.z] = P.check; P.vx = P.vy = P.vz = 0; P.dead = 0.6; P.hp = GM.hp; };
    function hurt(n, fromX, fromZ) {
      if (P.dead > 0 || P.hurt > 0 || P.won) return;
      if (!combat) return respawn();
      P.hp -= n; P.hurt = 0.7; $h('.zp-hurt').style.opacity = '1'; setTimeout(() => { $h('.zp-hurt').style.opacity = '0'; }, 250);
      const dx = P.x - fromX, dz = P.z - fromZ, d = Math.hypot(dx, dz) || 1; P.vx = dx / d * 9; P.vz = dz / d * 9; P.vy = 6;
      if (P.hp <= 0) { flash('Knocked out! Back to the checkpoint'); respawn(); }
    }
    // waves of enemies from portals (Action)
    const W8 = { n: 0, left: 0, wait: 2, on: GM.type === 'action' && portals.length > 0 };
    function spawnFrom(p, t) {
      const b = [Math.round(p.x), p.y, Math.round(p.z), t, 7, 0, null], E = ext(b);
      const me = makeBlock(THREE, b, cache, geo); scene.add(me); const c = newChar(t, me, b, E); c.portal = p; p.alive++; chars.push(c); return c;
    }
    const restart = () => {
      msg(''); P.check = spawn.slice(); respawn(); P.coins = 0; P.won = false; P.t0 = performance.now(); P.passed.clear(); P.kos = 0;
      for (const s of pickups) { s.on = true; s.me.visible = true; if (s.me.userData.lid) s.me.userData.lid.rotation.x = 0; }
      for (const s of vanishers) { s.on = true; s.me.visible = true; s.timer = 0; }
      for (let i = chars.length - 1; i >= 0; i--) { const c = chars[i]; if (c.portal) { scene.remove(c.me); chars.splice(i, 1); continue; } c.on = true; c.me.visible = true; c.x = c.hx; c.z = c.hz; c.hp = c.max; }
      for (const p of portals) p.alive = 0; W8.n = 0; W8.left = 0; W8.wait = 2;
    };

    function near(x0, y0, z0, x1, y1, z1) {
      const out = [], seen = new Set();
      for (let i = Math.floor(x0 / 4); i <= Math.floor(x1 / 4); i++) for (let j = Math.floor(z0 / 4); j <= Math.floor(z1 / 4); j++) for (const b of buckets.get(i + ',' + j) || []) {
        if (seen.has(b) || !b.s.on) continue; seen.add(b);
        if (b.x1 > x0 && b.x0 < x1 && b.y1 > y0 && b.y0 < y1 && b.z1 > z0 && b.z0 < z1) out.push(b);
      }
      for (const s of movers) { const b = s.bx; if (b.x1 > x0 && b.x0 < x1 && b.y1 > y0 && b.y0 < y1 && b.z1 > z0 && b.z0 < z1) out.push(b); }
      return out;
    }
    // a turned box: where (x, z) is in the box's own frame
    const loc = (o, x, z) => { const dx = x - o.cx, dz = z - o.cz; return [dx * o.c - dz * o.s, dx * o.s + dz * o.c]; };
    const inO = (o, x, z, pad) => { const [lx, lz] = loc(o, x, z); return Math.abs(lx) < o.hx + pad && Math.abs(lz) < o.hz + pad; };
    const floorAt = (x, z, y) => near(x - 0.05, y - 0.2, z - 0.05, x + 0.05, y + 0.05, z + 0.05).some(b => Math.abs(b.y1 - y) < 0.15 && (!b.o || inO(b.o, x, z, 0.05)));
    const hit = (b, x, y, z) => x + HW > b.x0 && x - HW < b.x1 && y + HH > b.y0 && y < b.y1 && z + HW > b.z0 && z - HW < b.z1 && (!b.o || inO(b.o, x, z, HW));
    // sideways: a block whose top is at (or just under) your feet is floor, not a wall
    const side = (b, x, y, z) => y + 0.05 < b.y1 && hit(b, x, y, z);
    // tiny ledges (the top of a ramp, a bridge) are stepped onto, not walls
    const stepUp = (b, list) => { if (!P.ground || b.y1 - P.y > 0.35 || b.s.t === 'lava') return false; if (list.some(o => o !== b && o.y0 < b.y1 + HH && o.y1 > b.y1 + 0.01 && hit(o, P.x, b.y1 + 0.01, P.z))) return false; P.y = b.y1; return true; };
    function rampFloor(x, z, py) {
      let best = null;
      for (const s of ramps) {
        const E = s.E, a = (s.b[5] || 0) * Math.PI / 2, dx = Math.round(Math.sin(a) * 1e9) / 1e9, dz = Math.round(Math.cos(a) * 1e9) / 1e9;
        const ax = x - E.cx, az = z - E.cz, along = ax * dx + az * dz, across = ax * dz - az * dx;
        if (Math.abs(along) > E.sz / 2 || Math.abs(across) > E.sx / 2 + 0.2) continue;
        let u = Math.max(0, Math.min(1, along / E.sz + 0.5)); if (s.t === 'stairs') u = Math.min(1, Math.ceil(u * 4 - 1e-6) / 4);
        const h = s.y + u * E.sy;
        if (py <= h + 0.05 && py >= h - 0.7 && (best == null || h > best)) best = h;
      }
      return best;
    }
    function touch(s, fromTop) {
      const t = s.t;
      if (t === 'lava') return combat ? (hurt(1, P.x - P.vx, P.z - P.vz), P.vy = 9) : respawn();
      if ((t === 'jump' || t === 'mushroom') && fromTop) { P.vy = t === 'jump' ? 17 : 14; if (t === 'mushroom') { const B = s.me.userData.base; s.me.scale.set(B[0] * 1.1, B[1] * 0.8, B[2] * 1.1); s.squash = 0.2; } }
      if (t === 'boost' && fromTop) P.boost = 1.2;
      if (t === 'check') { const k = s.b.slice(0, 3).join(','); if (!P.passed.has(k)) { P.passed.add(k); } const c = [s.E.cx, s.y + s.E.ey, s.E.cz]; if (P.check.join() !== c.join()) { P.check = c; flash('Checkpoint! 🚩'); } }
      if (t === 'vanish' && s.timer <= 0) s.timer = 0.8;
      if (t === 'goal' && !P.won) tryFinish();
    }
    function tryFinish() {
      if (GM.type === 'hangout') return;
      if (GM.type === 'race' && P.passed.size < checksTotal) { flash(`Go through every 🚩 first (${P.passed.size}/${checksTotal})`); return; }
      if (GM.type === 'fight' && enemiesLeft() > 0) { flash('Knock out every fighter first!'); return; }
      win();
    }
    const enemiesLeft = () => chars.filter(c => c.t !== 'bot' && c.on).length;
    function win() {
      P.won = true; const secs = (performance.now() - P.t0) / 1000;
      const coinsTotal = pickups.filter(s => s.t === 'coin').length;
      msg(`🏆 You won!<br><small>${secs.toFixed(1)} s${coinsTotal ? ` · 🪙 ${P.coins}` : ''}${P.kos ? ` · 💥 ${P.kos}` : ''}</small><br>`, [['Play again', restart]].concat(opts.onExit ? [['Back to building', () => opts.onExit()]] : []));
      if (opts.onWin) opts.onWin({ secs, coins: P.coins });
    }
    // attacking
    const shots = [];
    function attack() {
      if (!armed || P.cd > 0 || P.won) return;
      P.cd = COOL; P.swing = 0.3;
      const fx = Math.sin(P.face), fz = Math.cos(P.face);
      if (GM.weapon === 'blaster' || GM.weapon === 'staff') {
        let dx = fx, dz = fz, dy = 0; // aim at the closest enemy in front
        let best = null, bd = SHOT; for (const c of chars) { if (c.t === 'bot' || !c.on) continue; const ex = c.x - P.x, ez = c.z - P.z, d = Math.hypot(ex, ez); if (d < bd && (ex * fx + ez * fz) / (d || 1) > 0.85) { bd = d; best = c; } }
        if (best) { const ex = best.x - P.x, ey = best.y + 0.8 * best.k - (P.y + 1.1), ez = best.z - P.z, d = Math.hypot(ex, ey, ez) || 1; dx = ex / d; dy = ey / d; dz = ez / d; }
        const me = new THREE.Mesh(G2('shot', () => new THREE.SphereGeometry(0.13, 10, 8)), new THREE.MeshBasicMaterial({ color: GM.weapon === 'staff' ? COLORS[GM.wcolor] : '#3fc6d9' }));
        me.position.set(P.x + fx * 0.6, P.y + 1.1, P.z + fz * 0.6); scene.add(me); shots.push({ me, vx: dx * 20, vy: dy * 20, vz: dz * 20, life: SHOT / 20 });
      } else {
        for (const c of chars) {
          if (c.t === 'bot' || !c.on) continue;
          const ex = c.x - P.x, ez = c.z - P.z, d = Math.hypot(ex, ez);
          if (d < REACH + 0.35 * c.k && Math.abs(c.y - P.y) < 1.8 * c.k && (d < 0.6 || (ex * fx + ez * fz) / d > 0.35)) damage(c, PDMG * (GM.weapon === 'hammer' ? 1.4 : 1), ex / (d || 1), ez / (d || 1));
        }
      }
    }
    function damage(c, n, kx, kz) {
      c.hp -= n; c.hitT = 0.15; c.x += kx * 0.6 / c.k; c.z += kz * 0.6 / c.k;
      if (c.hp <= 0) { c.on = false; c.me.visible = false; P.kos++; flash(c.k > 1.5 ? 'Boss down! 🏆' : c.t === 'zombie' ? 'Zombie down! 💥' : 'Knocked out! 💥'); if (c.portal) c.portal.alive--; if (c.portal && W8.on) W8.left--; }
    }
    // friends playing with you (Studio "Play with friends")
    const peers = new Map();
    function peer(id, nick, lk, st) {
      let p = peers.get(id);
      if (!p) { const g = Z.build(THREE, Z.normalize(lk)); g.scale.setScalar(0.74); scene.add(g); const tag = document.createElement('div'); tag.className = 'zp-nick'; tag.textContent = String(nick || 'Friend').slice(0, 24); hud.append(tag); p = { g, tag, x: st.x, y: st.y, z: st.z, face: st.face, spd: 0 }; peers.set(id, p); }
      p.tx = st.x; p.ty = st.y; p.tz = st.z; p.face = st.face; p.spd = st.spd || 0; p.seen = performance.now();
    }
    function peerGone(id) { const p = peers.get(id); if (p) { scene.remove(p.g); p.tag.remove(); peers.delete(id); } }

    let last = performance.now(), raf = 0, alive = true, t = 0;
    const proj = new THREE.Vector3();
    function onScreen(x, y, z, el) { proj.set(x, y, z).project(cam); const r = cv.getBoundingClientRect(); if (proj.z > 1) { el.style.display = 'none'; return; } el.style.display = 'block'; el.style.left = ((proj.x + 1) / 2 * r.width) + 'px'; el.style.top = ((1 - proj.y) / 2 * r.height) + 'px'; }
    function step(now) {
      if (!alive) return;
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; t += dt;
      const w = host.clientWidth, h = host.clientHeight;
      if (cv.width !== Math.round(w * ren.getPixelRatio()) || cv.height !== Math.round(h * ren.getPixelRatio())) { ren.setSize(w, h, false); cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix(); }
      for (const sp of spinners) sp.rotation.y += dt * 2.5;
      for (const tw of turners) tw.rotation.z += dt * 1.2;
      for (const s of movers) { const nx = s.ox + Math.sin(t * 1.2) * 2; s.dx = nx - s.me.position.x; s.me.position.x = nx; const hw = (s.bx.x1 - s.bx.x0) / 2; s.bx.x0 = nx - hw; s.bx.x1 = nx + hw; if (s.bx.o) s.bx.o.cx = nx; }
      for (const s of vanishers) {
        const B = s.me.userData.base;
        if (s.timer > 0) { s.timer -= dt; const f = 0.85 + 0.15 * Math.max(0, s.timer / 0.8); s.me.scale.set(B[0] * f, B[1] * f, B[2] * f); if (s.timer <= 0) { s.on = false; s.me.visible = false; s.timer = -3; } }
        else if (!s.on) { s.timer += dt; if (s.timer >= 0) { s.on = true; s.me.visible = true; s.me.scale.set(B[0], B[1], B[2]); s.timer = 0; } }
      }
      if (!P.won) {
        // input relative to the camera
        let ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x;
        let iz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + joy.y;
        const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
        const sy = Math.sin(yaw), cy = Math.cos(yaw);
        const wx = ix * cy + iz * sy, wz = -ix * sy + iz * cy;
        P.swim = waters.some(v => P.x > v.x0 && P.x < v.x1 && P.z > v.z0 && P.z < v.z1 && P.y + 0.6 > v.y0 && P.y < v.y1);
        const ice = P.ground && P.ground.t === 'ice', acc = ice ? 4 : P.ground ? 40 : 12;
        const spd = SPD * (P.boost > 0 ? 1.9 : 1) * (P.swim ? 0.6 : 1);
        if (P.hurt <= 0.45) { P.vx += (wx * spd - P.vx) * Math.min(1, acc * dt / spd * 2.5); P.vz += (wz * spd - P.vz) * Math.min(1, acc * dt / spd * 2.5); }
        if (lock) P.face = yaw + Math.PI; else if (il > 0.1) P.face = Math.atan2(wx, wz);
        if (jumpQ && (P.ground || P.swim)) { P.vy = P.swim ? 6 : JMP; P.ground = null; }
        jumpQ = false;
        if (atkQ) attack(); atkQ = false;
        P.vy -= (P.swim ? 9 : 30) * dt; if (P.vy < (P.swim ? -3 : -40)) P.vy = P.swim ? -3 : -40;
        if (P.ground && P.ground.t === 'move' && P.ground.dx) P.x += P.ground.dx;
        // move one axis at a time and stop at things
        const list = near(P.x - 2, P.y - 2, P.z - 2, P.x + 2, P.y + 3, P.z + 2);
        P.x += P.vx * dt; for (const b of list) if (P.vx && !b.o && side(b, P.x, P.y, P.z) && !stepUp(b, list)) { P.x = P.vx > 0 ? b.x0 - HW - 1e-4 : b.x1 + HW + 1e-4; P.vx = 0; touch(b.s, false); }
        P.z += P.vz * dt; for (const b of list) if (P.vz && !b.o && side(b, P.x, P.y, P.z) && !stepUp(b, list)) { P.z = P.vz > 0 ? b.z0 - HW - 1e-4 : b.z1 + HW + 1e-4; P.vz = 0; touch(b.s, false); }
        // things turned to any angle: push out the short way, along that thing's own sides
        for (const b of list) if (b.o && side(b, P.x, P.y, P.z) && !stepUp(b, list)) {
          const o = b.o; let [lx, lz] = loc(o, P.x, P.z); const px = o.hx + HW - Math.abs(lx), pz = o.hz + HW - Math.abs(lz);
          let nx, nz; if (px < pz) { const g = Math.sign(lx) || 1; lx = g * (o.hx + HW + 1e-4); nx = g * o.c; nz = -g * o.s; } else { const g = Math.sign(lz) || 1; lz = g * (o.hz + HW + 1e-4); nx = g * o.s; nz = g * o.c; }
          P.x = o.cx + o.c * lx + o.s * lz; P.z = o.cz - o.s * lx + o.c * lz;
          const vn = P.vx * nx + P.vz * nz; if (vn < 0) { P.vx -= vn * nx; P.vz -= vn * nz; }
          touch(b.s, false);
        }
        P.y += P.vy * dt; P.ground = null;
        for (const b of list) if (hit(b, P.x, P.y, P.z)) {
          if (P.vy <= 0) { P.y = b.y1; P.vy = 0; P.ground = b.s; touch(b.s, true); } else { P.y = b.y0 - HH - 1e-4; P.vy = 0; touch(b.s, false); }
        }
        if (P.vy <= 0 && ramps.length) { const rh = rampFloor(P.x, P.z, P.y); if (rh != null) { P.y = rh; P.vy = 0; P.ground = { t: 'wedge' }; } }
        if (P.y < -25) { if (combat) { flash('Ouch! Back to the checkpoint'); } respawn(); }
        if (P.boost > 0) P.boost -= dt; if (P.hurt > 0) P.hurt -= dt; if (P.cd > 0) P.cd -= dt;
        // pick-ups
        for (const s of pickups) {
          if (!s.on) continue; const E = s.E;
          if (Math.abs(P.x - E.cx) < E.ex / 2 + 0.25 && Math.abs(P.z - E.cz) < E.ez / 2 + 0.25 && P.y < s.y + E.ey && P.y + HH > s.y) {
            if (s.t === 'coin') { s.on = false; s.me.visible = false; P.coins++; }
            if (s.t === 'heart' && (P.hp < GM.hp || !combat)) { s.on = false; s.me.visible = false; P.hp = Math.min(GM.hp, P.hp + 2); flash('+2 ❤️'); }
            if (s.t === 'chest') { s.on = false; s.me.userData.lid.rotation.x = -1.1; P.coins += 5; flash('Treasure! +5 🪙'); }
          }
        }
        // shots
        for (let i = shots.length - 1; i >= 0; i--) {
          const s = shots[i]; s.life -= dt; s.me.position.x += s.vx * dt; s.me.position.y += s.vy * dt; s.me.position.z += s.vz * dt;
          let gone = s.life <= 0;
          for (const c of chars) { if (gone || c.t === 'bot' || !c.on) continue; const p = s.me.position; if (Math.hypot(p.x - c.x, p.z - c.z) < 0.45 * c.k + 0.2 && p.y > c.y && p.y < c.y + 1.8 * c.k) { damage(c, PDMG * 0.8, s.vx / 20, s.vz / 20); gone = true; } }
          if (!gone && near(s.me.position.x - 0.1, s.me.position.y - 0.1, s.me.position.z - 0.1, s.me.position.x + 0.1, s.me.position.y + 0.1, s.me.position.z + 0.1).length) gone = true;
          if (gone) { scene.remove(s.me); shots.splice(i, 1); }
        }
        // portals and waves
        if (W8.on) {
          if (W8.left <= 0) {
            if (W8.n >= GM.waves) { if (!P.won) win(); }
            else if ((W8.wait -= dt) <= 0) { W8.n++; const n = 1 + W8.n * 2; W8.left = n; for (let i = 0; i < n; i++) spawnFrom(portals[i % portals.length], W8.n >= 3 && i % 3 === 2 ? 'fighter' : 'zombie'); flash(`Wave ${W8.n}!`); W8.wait = 3; }
          }
        } else for (const p of portals) { if ((p.timer -= dt) <= 0) { p.timer = 6; if (p.alive < 3 && Math.hypot(P.x - p.x, P.z - p.z) < 25) spawnFrom(p, 'zombie'); } }
        // characters: zombies chase you, fighters swing, bots turn to you and talk
        let talk = null, nd = 3.5;
        for (const c of chars) {
          if (!c.on) continue;
          const dx = P.x - c.x, dz = P.z - c.z, d = Math.hypot(dx, dz), dy = P.y - c.y, g = c.me.userData.char;
          if (c.t === 'bot') {
            if (d < 6) { let a = Math.atan2(dx, dz) - c.me.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); c.me.rotation.y += a * Math.min(1, dt * 6); }
            Z.animate(g, t + c.hx, 0); if (d < nd && Math.abs(dy) < 2.5) { nd = d; talk = c; }
            continue;
          }
          let moving = 0; const reach = 0.45 + 0.3 * c.k, sp = ESPD * (c.t === 'fighter' ? 1.1 : 0.85);
          if (d < 14 + 2 * c.k && d > reach * 0.8 && Math.abs(dy) < 3 * c.k && c.hitT <= 0 && c.swing <= 0) {
            const nx = c.x + dx / d * sp * dt, nz = c.z + dz / d * sp * dt;
            if (floorAt(nx, nz, c.y) && !near(nx - 0.2, c.y + 0.1, nz - 0.2, nx + 0.2, c.y + 1, nz + 0.2).some(b => b.y0 < c.y + 0.9)) { c.x = nx; c.z = nz; moving = 1; }
          }
          if (d < 16) c.me.rotation.y = Math.atan2(dx, dz);
          c.me.position.set(c.x, c.y + c.k / 2, c.z); Z.animate(g, t + c.hx, moving * 0.6);
          if (c.hitT > 0) c.hitT -= dt; if (c.cd > 0) c.cd -= dt;
          if (c.t === 'zombie') {
            for (const a of ['armL', 'armR']) g.getObjectByName(a).rotation.x = -1.4;
            if (d < reach + 0.3 && P.y < c.y + 1.75 * c.k && P.y + HH > c.y) {
              if (P.vy < 0 && P.y > c.y + 1.1 * c.k) { if (combat) damage(c, PDMG * 2, 0, 0); else { c.on = false; c.me.visible = false; flash('Zombie down! 💥'); } P.vy = 9; }
              else if (c.cd <= 0) { c.cd = 0.9; hurt(EDMG, c.x, c.z); }
            }
          } else {
            // fighter: wind up, then swing
            const arm = g.getObjectByName('armR');
            if (c.swing > 0) { c.swing -= dt; arm.rotation.x = c.swing > 0.25 ? -2.6 : 0.4; if (c.swing <= 0.25 && !c.struck) { c.struck = true; if (d < reach + 1.1 * c.k && Math.abs(dy) < 1.8 * c.k) hurt(EDMG * (c.k > 1.5 ? 2 : 1), c.x, c.z); } }
            else if (d < reach + 0.9 * c.k && c.cd <= 0 && Math.abs(dy) < 1.8 * c.k) { c.swing = 0.6; c.struck = false; c.cd = 1.4; }
          }
          if (c.bar) { c.bar.scale.x = Math.max(0.02, c.hp / c.max); c.bar.position.x = -(1 - c.bar.scale.x) * 0.45; c.bar.quaternion.copy(cam.quaternion); c.bar.material.color.set(c.hitT > 0 ? '#ffffff' : c.hp / c.max > 0.4 ? '#2fbf71' : '#e63946'); }
        }
        if (talk) { bubble.textContent = talk.say; onScreen(talk.x, talk.y + 2.4 * talk.k, talk.z, bubble); } else bubble.style.display = 'none';
        if (combat && GM.type === 'fight' && enemiesAtStart && !enemiesLeft() && !P.won) win();
        if (GM.type === 'action' && !W8.on && enemiesAtStart && !enemiesLeft() && !P.won) win();
      }
      // you
      av.position.set(P.x, P.y, P.z);
      let d = P.face - av.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); av.rotation.y += d * Math.min(1, dt * 12);
      Z.animate(av, t, Math.min(1, Math.hypot(P.vx, P.vz) / SPD));
      const armR = av.getObjectByName('armR');
      if (P.swing > 0) { P.swing -= dt; armR.rotation.x = GM.weapon === 'blaster' || GM.weapon === 'staff' ? -1.5 : P.swing > 0.15 ? -2.7 : 0.5; }
      else if (armed && (GM.weapon === 'blaster' || GM.weapon === 'staff')) armR.rotation.x = -0.5;
      if (P.dead > 0) { P.dead -= dt; av.visible = Math.floor(P.dead * 20) % 2 === 0; } else av.visible = P.hurt > 0 ? Math.floor(P.hurt * 16) % 2 === 0 : true;
      // friends
      for (const [id, p] of peers) {
        if (performance.now() - p.seen > 6000) { peerGone(id); continue; }
        const k = Math.min(1, dt * 10); p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; p.z += (p.tz - p.z) * k;
        p.g.position.set(p.x, p.y, p.z); p.g.rotation.y = p.face; Z.animate(p.g, t, p.spd); onScreen(p.x, p.y + 2.1, p.z, p.tag);
      }
      // camera follows behind (a little over the shoulder in shift lock)
      const shl = lock ? 0.9 : 0, tx = P.x - Math.cos(yaw) * shl, ty = P.y + 1.4, tz = P.z + Math.sin(yaw) * shl;
      const cx = tx + Math.sin(yaw) * Math.cos(pitch) * dist, cyy = ty + Math.sin(pitch) * dist, cz = tz + Math.cos(yaw) * Math.cos(pitch) * dist;
      cam.position.lerp(new THREE.Vector3(cx, cyy, cz), Math.min(1, dt * 10)); cam.lookAt(tx, ty, tz);
      sun.position.set(P.x + 20, P.y + 40, P.z + 15); sun.target.position.set(P.x, P.y, P.z);
      // hud
      const coinsTotal = pickups.filter(s => s.t === 'coin').length + pickups.filter(s => s.t === 'chest').length * 5;
      $h('.zp-hp').textContent = combat ? '❤️'.repeat(Math.max(0, Math.min(P.hp, 10))) + (P.hp > 10 ? ` ${P.hp}` : '') : '';
      $h('.zp-coins').textContent = coinsTotal ? `🪙 ${P.coins}` : '';
      $h('.zp-goal').textContent = GM.type === 'race' && checksTotal ? `🚩 ${P.passed.size}/${checksTotal}` : W8.on ? `🌀 Wave ${W8.n}/${GM.waves}${W8.left > 0 ? ` · ${W8.left} left` : ''}` : combat && enemiesAtStart ? `💥 ${enemiesLeft()} left` : '';
      $h('.zp-time').textContent = flashT > 0 ? flashTxt : P.won || GM.type === 'hangout' ? '' : `⏱ ${((performance.now() - P.t0) / 1000).toFixed(0)} s`;
      if (flashT > 0) flashT -= dt;
      ren.render(scene, cam); raf = requestAnimationFrame(step);
    }
    cam.position.set(P.x, P.y + 4, P.z - 8);
    raf = requestAnimationFrame(step); setTimeout(() => cv.focus(), 50);
    return {
      stop() { alive = false; cancelAnimationFrame(raf); removeEventListener('keydown', kd); removeEventListener('keyup', ku); document.removeEventListener('mousemove', mm); document.removeEventListener('pointerlockchange', plc); if (document.pointerLockElement === cv) document.exitPointerLock(); ren.dispose(); host.replaceChildren(); host.classList.remove('zp-host'); },
      state: () => ({ x: P.x, y: P.y, z: P.z, coins: P.coins, won: P.won, ground: !!P.ground, hp: P.hp, kos: P.kos, wave: W8.n, swim: P.swim }),
      lock: on => { if (on !== undefined) setLock(on); return { lock, sens, face: P.face, yaw }; },
      chars: () => chars.map(c => ({ t: c.t, on: c.on, x: +c.x.toFixed(2), z: +c.z.toFixed(2), hp: c.hp })),
      press: (code, on) => { keys[code] = on; if (code === 'Space' && on) jumpQ = true; if (code === 'KeyF' && on) atkQ = true; },
      face: a => { P.face = a; },
      angles: () => scene.children.filter(o => o.userData.block).map(o => [o.userData.block.slice(0, 4).join(), +o.rotation.x.toFixed(4), +o.rotation.y.toFixed(4), +o.rotation.z.toFixed(4)]),
      net: () => ({ x: +P.x.toFixed(2), y: +P.y.toFixed(2), z: +P.z.toFixed(2), face: +av.rotation.y.toFixed(2), spd: +Math.min(1, Math.hypot(P.vx, P.vz) / SPD).toFixed(2) }),
      peer, peerGone,
    };
  }
  window.ZanyPlay = { ext, MAXS, canTilt, cleanTurn, cleanTilt, GROUPS, canHide, canPass, cleanProps, GAME_TYPES, WEAPONS, WSHAPES, FWEAPONS, KNOBS, COMBAT, cleanGame, useGame, weaponModel, charModel, sayText, TYPES, COLORS, SKIES, MAX, clean, makeBlock, lights, start };
})();
