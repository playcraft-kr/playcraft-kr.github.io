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
  };
  const GROUPS = [['blocks', 'Blocks'], ['house', 'House'], ['garden', 'Garden'], ['items', 'Things to pick up'], ['chars', 'Characters']];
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
    const r = (b[5] || 0) % 2, ex = r ? sz : sx, ez = r ? sx : sz;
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
      const nb = [x, y, z, t, Number.isInteger(c) && c >= 0 && c < COLORS.length ? c : 0, [0, 1, 2, 3].includes(b[5]) ? b[5] : 0];
      nb.push(t === 'bot' ? sayText(b[6]) || 'Hi! Good luck!' : null);
      const sz = Array.isArray(b[7]) && b[7].length === 3 && b[7].every(n => Number.isInteger(n) && n >= 1 && n <= MAXS) ? b[7] : null;
      if (sz && sz.some(n => n > 1)) nb.push(sz.slice()); else if (t !== 'bot') nb.pop();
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
    const E = ext(b); me.rotation.y = (b[5] || 0) * Math.PI / 2;
    me.scale.set(E.sx, E.sy, E.sz); me.position.set(E.cx, b[1] + E.ey / 2, E.cz);
    me.userData.block = b; me.userData.base = [E.sx, E.sy, E.sz]; return me;
  }
  // One thing, centered on its space. Shared by the Studio editor.
  function makeBlock(THREE, b, cache, geo) {
    THREE_ = THREE;
    const [, , , t, c] = b, col = COLORS[c], green = col === '#ffffff' ? '#2fbf71' : col;
    const G = (k, f) => geo[k] || (geo[k] = f());
    const M = (cl, o) => { const k = 'p' + cl + JSON.stringify(o || {}); return cache[k] || (cache[k] = new THREE.MeshStandardMaterial({ color: cl, roughness: 0.75, ...(o || {}) })); };
    const part = (parent, g, m, px, py, pz) => { const q = new THREE.Mesh(g, m); q.position.set(px, py, pz); q.castShadow = true; q.receiveShadow = true; parent.add(q); return q; };
    const box = (w, h, d) => G('b' + w + h + d, () => new THREE.BoxGeometry(w, h, d));
    const cyl = (a, r, h, n = 12) => G('c' + a + r + h + n, () => new THREE.CylinderGeometry(a, r, h, n));
    const ball = (r, d = 1) => G('i' + r + d, () => new THREE.IcosahedronGeometry(r, d));
    const me = new THREE.Group();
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
    return place(me, b);
  }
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
    const boxes = [], buckets = new Map(), movers = [], ramps = [], waters = [], pickups = [], vanishers = [], chars = [], portals = [], spinners = [];
    const bk = (x, z) => Math.floor(x / 4) + ',' + Math.floor(z / 4);
    const addBox = bx => { boxes.push(bx); for (let i = Math.floor(bx.x0 / 4); i <= Math.floor(bx.x1 / 4); i++) for (let j = Math.floor(bx.z0 / 4); j <= Math.floor(bx.z1 / 4); j++) { const k = i + ',' + j; (buckets.get(k) || buckets.set(k, []).get(k)).push(bx); } };
    let spawn = [0, 1, 0], checksTotal = 0;
    for (const b of W.blocks) {
      const me = makeBlock(THREE, b, cache, geo); scene.add(me);
      const [, y, , t] = b, E = ext(b), T = TYPES[t], s = { b, me, t, y, E, on: true, timer: 0 };
      if (me.userData.spin) spinners.push(me.userData.spin);
      if (t === 'spawn') spawn = [E.cx, y + E.ey, E.cz];
      if (t === 'check') checksTotal++;
      if (T.ramp) ramps.push(s);
      if (t === 'water') waters.push({ x0: E.cx - E.ex / 2, x1: E.cx + E.ex / 2, y0: y, y1: y + E.ey * 0.9, z0: E.cz - E.ez / 2, z1: E.cz + E.ez / 2 });
      if (t === 'coin' || t === 'heart' || t === 'chest') pickups.push(s);
      if (t === 'spawner') portals.push({ s, x: E.cx, y, z: E.cz, k: E.sy, timer: 2 + Math.random() * 2, alive: 0 });
      if (T.char) chars.push(newChar(t, me, b, E));
      if (!T.solid) continue;
      if (t === 'vanish') vanishers.push(s);
      let [wx, hy, wz] = T.box || [1, 1, 1]; if ((b[5] || 0) % 2) [wx, wz] = [wz, wx];
      const bx = { s, x0: E.cx - E.ex * wx / 2, x1: E.cx + E.ex * wx / 2, y0: y, y1: y + E.ey * hy, z0: E.cz - E.ez * wz / 2, z1: E.cz + E.ez * wz / 2 };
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
    const floorAt = (x, z, y) => near(x - 0.05, y - 0.2, z - 0.05, x + 0.05, y + 0.05, z + 0.05).some(b => Math.abs(b.y1 - y) < 0.15);
    const hit = (b, x, y, z) => x + HW > b.x0 && x - HW < b.x1 && y + HH > b.y0 && y < b.y1 && z + HW > b.z0 && z - HW < b.z1;
    // sideways: a block whose top is at (or just under) your feet is floor, not a wall
    const side = (b, x, y, z) => y + 0.05 < b.y1 && hit(b, x, y, z);
    // tiny ledges (the top of a ramp, a bridge) are stepped onto, not walls
    const stepUp = (b, list) => { if (!P.ground || b.y1 - P.y > 0.35 || b.s.t === 'lava') return false; if (list.some(o => o !== b && o.y0 < b.y1 + HH && o.y1 > b.y1 + 0.01 && hit(o, P.x, b.y1 + 0.01, P.z))) return false; P.y = b.y1; return true; };
    function rampFloor(x, z, py) {
      let best = null;
      for (const s of ramps) {
        const E = s.E, r = s.b[5] || 0, dx = [0, 1, 0, -1][r], dz = [1, 0, -1, 0][r];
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
      for (const s of movers) { const nx = s.ox + Math.sin(t * 1.2) * 2; s.dx = nx - s.me.position.x; s.me.position.x = nx; const hw = (s.bx.x1 - s.bx.x0) / 2; s.bx.x0 = nx - hw; s.bx.x1 = nx + hw; }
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
        P.x += P.vx * dt; for (const b of list) if (P.vx && side(b, P.x, P.y, P.z) && !stepUp(b, list)) { P.x = P.vx > 0 ? b.x0 - HW - 1e-4 : b.x1 + HW + 1e-4; P.vx = 0; touch(b.s, false); }
        P.z += P.vz * dt; for (const b of list) if (P.vz && side(b, P.x, P.y, P.z) && !stepUp(b, list)) { P.z = P.vz > 0 ? b.z0 - HW - 1e-4 : b.z1 + HW + 1e-4; P.vz = 0; touch(b.s, false); }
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
      net: () => ({ x: +P.x.toFixed(2), y: +P.y.toFixed(2), z: +P.z.toFixed(2), face: +av.rotation.y.toFixed(2), spd: +Math.min(1, Math.hypot(P.vx, P.vz) / SPD).toFixed(2) }),
      peer, peerGone,
    };
  }
  window.ZanyPlay = { ext, MAXS, GROUPS, GAME_TYPES, WEAPONS, WSHAPES, FWEAPONS, KNOBS, COMBAT, cleanGame, useGame, weaponModel, charModel, sayText, TYPES, COLORS, SKIES, MAX, clean, makeBlock, lights, start };
})();
