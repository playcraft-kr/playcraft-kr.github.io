// Zany Studio: "Describe your game" -> a ready world. No AI: it reads words (English and some Korean),
// picks a game type, place, time of day, weapon, enemies and difficulty, then builds the world from hand-made pieces
// (castle, houses, forest, arena, obstacle course, race track). The maker changes anything after.
// ZanyGen.read(text) -> plan; ZanyGen.make(text, roll) -> { world, plan, said }. Needs studio-play.js.
window.ZanyGen = (function () {
  const P = () => window.ZanyPlay;
  // English: the word with an ending (s, es, ing, er, y), or any word starting with it when it ends in *; Korean: inside the text
  const has = (t, words) => words.some(w => (/^[a-z]/.test(w) ? new RegExp('\\b' + (w.endsWith('*') ? w.slice(0, -1) : w + '(?:s|es|ing|er|ers|y)?\\b'), 'i').test(t) : t.includes(w)));

  const TYPE_WORDS = {
    fight: ['fight', 'boxing', 'boxer', 'brawl', 'duel', 'karate', 'ninja', 'wrestl*', 'punch', 'arena', 'tournament', 'battle', '격투', '싸움', '복싱', '대결', '닌자'],
    action: ['wave', 'survive', 'survival', 'defend', 'horde', 'invasion', 'shooter', 'shoot', 'blast', '웨이브', '살아남', '방어', '슈팅'],
    race: ['race', 'racing', 'kart', 'car', 'track', 'lap', '레이싱', '경주', '자동차', '달리기'],
    obby: ['obby', 'parkour', 'obstacle', 'jump', 'climb', 'tower', 'platform', '장애물', '파쿠르', '점프', '타워'],
    hangout: ['hangout', 'hang out', 'chill', 'party', 'town', 'village', 'city', 'roleplay', 'beach', '놀이터', '마을', '도시', '파티'],
    adventure: ['adventure', 'quest', 'treasure', 'explore', 'dungeon', 'castle', 'knight', 'dragon', 'hero', '모험', '보물', '탐험', '기사', '드래곤'],
  };
  const THEMES = {
    // ground, wall, roof, sky, trees, extra props
    snow: { w: ['snow', 'ice', 'winter', 'frozen', 'christmas', '눈사람', '눈 덮인', '얼음', '겨울'], ground: 13, wall: 2, roof: 3, sky: 'day', trees: ['pine', 'pine', 'bush'], props: ['crystal', 'rock'], name: 'Snowy' },
    lava: { w: ['lava', 'volcano', 'fire', 'magma', '용암', '화산'], ground: 15, wall: 14, roof: 7, sky: 'sunset', trees: ['rock', 'crystal'], props: ['torch', 'rock'], name: 'Volcano' },
    desert: { w: ['desert', 'sand', 'pyramid', 'egypt', '사막', '모래', '피라미드'], ground: 11, wall: 9, roof: 8, sky: 'day', trees: ['palm', 'rock'], props: ['rock', 'barrel'], name: 'Desert' },
    beach: { w: ['beach', 'island', 'ocean', 'sea', 'pirate', 'tropical', '바다', '섬', '해변', '해적'], ground: 11, wall: 12, roof: 2, sky: 'day', trees: ['palm', 'palm', 'bush'], props: ['barrel', 'crate'], name: 'Island' },
    space: { w: ['space', 'alien', 'planet', 'moon', 'galaxy', 'stars', 'robot', '우주', '외계', '행성', '로봇'], ground: 4, wall: 14, roof: 5, sky: 'night', trees: ['crystal', 'crystal', 'rock'], props: ['lamp', 'crystal'], name: 'Space' },
    candy: { w: ['candy', 'sweet', 'cake', 'cute', 'unicorn', 'rainbow', '사탕', '과자', '케이크', '무지개'], ground: 6, wall: 5, roof: 10, sky: 'day', trees: ['mushroom', 'flower', 'tree'], props: ['cloud', 'crystal'], name: 'Candy' },
    city: { w: ['city', 'town', 'street', 'village', '도시', '마을'], ground: 14, wall: 11, roof: 7, sky: 'day', trees: ['tree', 'bush'], props: ['lamp', 'table'], name: 'Town' },
    spooky: { w: ['spooky', 'haunted', 'ghost', 'graveyard', 'halloween', 'scary', '유령', '귀신', '무서운', '할로윈'], ground: 15, wall: 14, roof: 4, sky: 'night', trees: ['pine', 'rock', 'mushroom'], props: ['torch', 'lamp'], name: 'Spooky' },
    forest: { w: ['forest', 'jungle', 'woods', 'tree', 'nature', 'garden', '숲', '정글', '나무', '정원'], ground: 0, wall: 12, roof: 7, sky: 'day', trees: ['tree', 'pine', 'tree', 'bush'], props: ['flower', 'mushroom', 'rock'], name: 'Forest' },
    grass: { w: [], ground: 0, wall: 11, roof: 7, sky: 'day', trees: ['tree', 'pine', 'bush'], props: ['flower', 'rock'], name: 'Super' },
  };
  const WEAPON_WORDS = { sword: ['sword', 'blade', 'knight', 'katana', '검으로', '칼'], hammer: ['hammer', 'axe', 'club', '망치', '도끼'], blaster: ['blaster', 'gun', 'laser', 'shoot', 'blast', 'ray', '총으로', '레이저'], staff: ['staff', 'magic', 'wizard', 'wand', 'spell', '마법', '지팡이'], none: ['no weapon', 'fists', 'punch', '맨손', '주먹'] };

  // a tiny dependable random so the same words make the same world (roll for another)
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const hash = s => { let h = 2166136261; for (const c of s) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const cap = s => s.replace(/\b\w/g, c => c.toUpperCase());

  function read(text) {
    const t = String(text || '').toLowerCase().slice(0, 400);
    let type = null;
    for (const k of ['fight', 'action', 'race', 'obby', 'hangout', 'adventure']) if (has(t, TYPE_WORDS[k])) { type = k; break; }
    let theme = 'grass';
    for (const k of Object.keys(THEMES)) if (THEMES[k].w.length && has(t, THEMES[k].w)) { theme = k; break; }
    if (!type) type = theme === 'city' ? 'hangout' : 'adventure';
    let sky = THEMES[theme].sky;
    if (has(t, ['night', 'dark', 'midnight', '밤', '어두운'])) sky = 'night'; else if (has(t, ['sunset', 'evening', 'dusk', '노을', '저녁'])) sky = 'sunset'; else if (has(t, ['day', 'sunny', 'morning', '낮', '아침'])) sky = 'day';
    let weapon = null;
    for (const k of Object.keys(WEAPON_WORDS)) if (has(t, WEAPON_WORDS[k])) { weapon = k; break; }
    if (!weapon) weapon = { adventure: 'sword', action: 'blaster', fight: 'sword' }[type] || 'none';
    const diff = has(t, ['impossible', 'insane', 'super hard', 'extreme', '엄청 어려', '불가능']) ? 3 : has(t, ['hard', 'difficult', 'tough', 'challenge', '어려운', '어렵']) ? 2 : has(t, ['easy', 'simple', 'little kid', 'baby', '쉬운', '쉽']) ? 0 : 1;
    const size = has(t, ['huge', 'giant', 'massive', 'enormous', 'big', 'large', '거대', '엄청 큰', '넓은']) ? 2 : has(t, ['tiny', 'small', 'little', '작은']) ? 0 : 1;
    const num = (words, def) => { const m = t.match(new RegExp('(\\d{1,2})\\s*(?:' + words + ')')); return m ? Math.min(+m[1], 20) : has(t, ['lots of', 'many', 'tons of', 'army', 'horde', '많은', '잔뜩']) ? def * 2 : def; };
    const zombies = has(t, ['zombie', 'monster', 'undead', 'creature', 'enemy', 'enemies', 'ghost', '좀비', '몬스터', '괴물']) || type === 'adventure' ? num('zombie|monster|enem|ghost|creature|좀비|몬스터|괴물|마리', type === 'adventure' ? 4 : 3) : 0;
    const fighters = type === 'fight' || has(t, ['ninja', 'boss', 'fighter', 'warrior', 'knight', 'robot', '보스', '닌자', '전사']) ? num('fighter|ninja|warrior|robot|knight|명', type === 'fight' ? 3 : 1) : 0;
    const boss = has(t, ['boss', 'giant enemy', 'dragon', '보스', '드래곤']);
    const fast = has(t, ['fast', 'speedy', 'quick', 'zoom', '빠른', '빨리']);
    const castle = has(t, ['castle', 'fortress', 'kingdom', 'palace', 'king', 'queen', 'princess', 'knight', '성에서', '성을', '궁전', '공주', '기사', '요새']);
    const houses = has(t, ['house', 'home', 'village', 'town', 'city', 'cabin', 'hut', '집들', '마을', '도시', '오두막']);
    const pond = has(t, ['water', 'lake', 'pond', 'river', 'swim', 'pool', '호수', '연못', '강물', '수영']) || theme === 'beach';
    let name = '';
    const q = String(text || '').match(/["“']([^"”']{2,30})["”']/) || String(text || '').match(/\b(?:called|named)\s+([A-Za-z0-9 ]{2,30})/i) || String(text || '').match(/(?:이름은|제목은)\s*([^\s.,!]{1,20})/);
    if (q) name = q[1].trim();
    if (!name) name = `${THEMES[theme].name}${castle ? ' Castle' : ''} ${{ adventure: 'Adventure', action: 'Survival', fight: 'Arena', race: 'Race', obby: 'Obby', hangout: 'Hangout' }[type]}`;
    // weapon design words
    const wd = {};
    const shapeWords = { sword: [['broadsword', 'greatsword', 'big sword'], ['katana', 'samurai', '카타나']], hammer: [['axe', '도끼'], ['mace', 'spiky', '철퇴']], blaster: [['ray gun', 'raygun', 'laser gun'], ['cannon', 'bazooka', '대포']], staff: [['crystal staff', 'crystal wand'], ['wand', 'star', '별']] };
    if (shapeWords[weapon]) shapeWords[weapon].forEach((ws, i) => { if (has(t, ws)) wd.wshape = i + 1; });
    const WN = '(?:sword|blade|katana|hammer|axe|mace|blaster|gun|ray gun|cannon|staff|wand|weapon|칼|검|망치|도끼|총|지팡이)';
    if (new RegExp('(?:giant|huge|big|massive|거대한|커다란|큰)\\s+(?:\\S+\\s+){0,2}' + WN).test(t)) wd.wsize = 3; else if (new RegExp('(?:tiny|little|small|작은)\\s+(?:\\S+\\s+){0,2}' + WN).test(t) || has(t, ['dagger', '단검'])) wd.wsize = 1;
    if (has(t, ['glow*', 'fire sword', 'flaming', 'flame', 'magic sword', 'laser sword', 'lightsaber', 'shiny', '빛나', '불타는'])) wd.wglow = true;
    const COLW = [[10, ['gold', 'golden', 'yellow', '황금', '금색', '노란']], [7, ['red', 'ruby', 'fire', '빨간']], [3, ['blue', 'ice', 'sapphire', '파란']], [1, ['green', 'emerald', 'poison', '초록']], [4, ['purple', 'violet', 'amethyst', '보라']], [6, ['pink', '분홍']], [15, ['black', 'shadow', 'dark', '검은']], [13, ['white', 'silver', 'diamond', '하얀', '은색']]];
    for (const [ci, ws] of COLW) if (ws.some(w => new RegExp((/^[a-z]/.test(w) ? '\\b' + w + '\\s+' : w + '\\s*') + '(?:sword|blade|katana|hammer|axe|mace|blaster|gun|ray|cannon|staff|wand|칼|검|망치|도끼|총|지팡이)').test(t))) { wd.wcolor = ci; break; }
    return { wd, type, theme, sky, weapon, diff, size, zombies, fighters, boss, fast, castle, houses, pond, coins: true, name: cap(name).slice(0, 30) };
  }

  // ---------- building ----------
  function builder(r) {
    const b = [], used = new Set(), key = (x, y, z) => x + ',' + y + ',' + z;
    const cells = (x, y, z, s = [1, 1, 1], rot = 0) => { const out = [], ex = rot % 2 ? s[2] : s[0], ez = rot % 2 ? s[0] : s[2]; for (let i = 0; i < ex; i++) for (let j = 0; j < ez; j++) for (let k = 0; k < s[1]; k++) out.push(key(x + i, y + k, z + j)); return out; };
    const put = (x, y, z, t, c = 0, rot = 0, say = null, s = null, force = false) => {
      const cs = cells(x, y, z, s || [1, 1, 1], rot); if (!force && cs.some(k => used.has(k))) return false;
      cs.forEach(k => used.add(k)); const blk = [x, y, z, t, c, rot, say]; if (s && (s[0] > 1 || s[1] > 1 || s[2] > 1)) blk.push(s); b.push(blk); return true;
    };
    const ground = (x0, z0, w, d, c) => { for (let x = 0; x < w; x += 8) for (let z = 0; z < d; z += 8) b.push([x0 + x, 0, z0 + z, 'block', c, 0, null, [Math.min(8, w - x), 1, Math.min(8, d - z)]]); };
    const free = (x, z, w = 1, d = 1) => { for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) if (used.has(key(x + i, 1, z + j))) return false; return true; };
    const reserve = (x, z, w, d, h = 1) => { for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) for (let k = 1; k <= h; k++) used.add(key(x + i, k, z + j)); };
    const ri = (a, z) => a + Math.floor(r() * (z - a + 1));
    const pick = a => a[Math.floor(r() * a.length)];
    // scatter n things inside a box, avoiding everything else
    const scatter = (n, types, x0, z0, w, d, color = () => 1, tries = 12) => { let k = 0; for (let i = 0; i < n * tries && k < n; i++) { const x = ri(x0, x0 + w - 1), z = ri(z0, z0 + d - 1), t = typeof types === 'function' ? types() : pick(types); if (free(x, z) && put(x, 1, z, t, color(t), ri(0, 3))) k++; } return k; };
    return { b, put, ground, free, reserve, ri, pick, scatter, used };
  }
  function house(B, x0, z0, wall, roof, face = 2) { // 6 wide, 5 deep, door toward +z
    if (!B.free(x0, z0, 6, 5)) return false;
    for (let y = 1; y <= 3; y++) for (let x = 0; x < 6; x++) for (let z = 0; z < 5; z++) {
      if (x > 0 && x < 5 && z > 0 && z < 4) continue;
      if (z === 4 && (x === 2 || x === 3) && y < 3) { if (y === 1 && x === 2) B.put(x0 + x, 1, z0 + z, 'door', 12, face, null, [1, 2, 1], true); continue; }
      B.put(x0 + x, y, z0 + z, y === 2 && (x === 0 || x === 5) && z === 2 ? 'window' : 'wall', wall, (x === 0 || x === 5) ? 1 : 0, null, null, true);
    }
    B.put(x0, 4, z0, 'wedge', roof, 1, null, [5, 2, 3], true); B.put(x0 + 3, 4, z0, 'wedge', roof, 3, null, [5, 2, 3], true);
    B.put(x0 + 1, 1, z0 + 1, 'table', 12, 0, null, null, true); B.put(x0 + 4, 1, z0 + 1, 'bed', 7, 0, null, null, true);
    B.reserve(x0, z0, 6, 6, 3); return true;
  }
  function castle(B, x0, z0, wall, roof) { // 11 x 11 walls, towers in the corners, a gate toward -z, a keep inside
    const N = 11;
    for (let i = 0; i < N; i++) for (const [x, z] of [[x0 + i, z0], [x0 + i, z0 + N - 1], [x0, z0 + i], [x0 + N - 1, z0 + i]]) {
      const gate = z === z0 && (x === x0 + 5);
      const corner = (x === x0 || x === x0 + N - 1) && (z === z0 || z === z0 + N - 1);
      if (gate) { B.put(x, 3, z, 'wall', wall, 0, null, null, true); continue; }
      for (let y = 1; y <= (corner ? 5 : 3); y++) B.put(x, y, z, 'wall', wall, 0, null, null, true);
      if (!corner && (x + z) % 2 === 0) B.put(x, 4, z, 'wall', wall, 0, null, null, true);
      if (corner) B.put(x, 6, z, 'torch', 0, 0, null, null, true);
    }
    B.put(x0 + 4, 1, z0 - 1, 'torch', 0, 0, null, null, true); B.put(x0 + 6, 1, z0 - 1, 'torch', 0, 0, null, null, true);
    // the keep: stairs up to a tower top
    for (let x = 0; x < 3; x++) for (let z = 0; z < 3; z++) B.put(x0 + 4 + x, 1, z0 + 6 + z, 'block', wall, 0, null, [1, 3, 1], true);
    B.put(x0 + 5, 1, z0 + 3, 'stairs', roof, 0, null, [1, 3, 3], true);
    B.reserve(x0, z0, N, N, 6);
    return { top: [x0 + 5, 4, z0 + 7], inside: [x0 + 1, z0 + 1, N - 2, 5] };
  }
  function decorate(B, th, x0, z0, w, d, dense) {
    B.scatter(Math.round(w * d / (dense ? 14 : 26)), th.trees, x0, z0, w, d, t => t === 'crystal' ? 5 : t === 'flower' ? B.pick([6, 7, 10, 5]) : t === 'mushroom' ? 7 : 1);
    B.scatter(Math.round(w * d / 40), th.props, x0, z0, w, d, t => t === 'flower' ? B.pick([6, 10]) : t === 'crystal' ? B.pick([5, 2]) : t === 'mushroom' ? 7 : t === 'cloud' ? 13 : 12);
  }
  const say = {
    adventure: 'Beat the monsters, open the chest and reach the flag!', action: 'Monsters come from the portals. Survive every wave!',
    fight: 'Knock out every fighter to win!', race: 'Pass every checkpoint, then cross the finish!', obby: 'Jump all the way to the flag!', hangout: 'Welcome! Look around and have fun.',
  };

  // Gemini's plan (supabase/053) on top of what the words say; anything odd is ignored
  const CNAMES = { orange: '#f26b3a', peach: '#ffa15c', yellow: '#ffd84d', lime: '#8ee05a', green: '#2fbf71', cyan: '#3fc6d9', blue: '#3b82f6', purple: '#7a4fd0', lilac: '#b28bff', pink: '#ff6fae', red: '#e63946', brown: '#8b5a2b', cream: '#f5e6c8', white: '#ffffff', gray: '#9aa3b5', charcoal: '#3a3f4b', black: '#1d1b26', plum: '#3b1f4f' };
  function fromAI(plan, a) {
    if (!a || typeof a !== 'object') return plan;
    const o = { ...plan, wd: { ...plan.wd } }, int = (v, lo, hi) => Number.isInteger(v) ? Math.max(lo, Math.min(hi, v)) : null, bool = v => typeof v === 'boolean' ? v : null;
    if (P().GAME_TYPES[a.type]) o.type = a.type;
    if (THEMES[a.theme]) o.theme = a.theme;
    if (['day', 'sunset', 'night'].includes(a.sky)) o.sky = a.sky;
    if (P().WEAPONS[a.weapon]) o.weapon = a.weapon;
    for (const [k, lo, hi] of [['diff', 0, 3], ['size', 0, 2], ['zombies', 0, 12], ['fighters', 0, 8]]) { const v = int(a[k], lo, hi); if (v != null) o[k] = v; }
    for (const k of ['boss', 'fast', 'castle', 'houses', 'pond']) { const v = bool(a[k]); if (v != null) o[k] = v; }
    const ws = int(a.weapon_shape, 0, 2), wz = int(a.weapon_size, 1, 3), wc = CNAMES[a.weapon_color], gl = bool(a.weapon_glow);
    if (ws != null) o.wd.wshape = ws; if (wz != null) o.wd.wsize = wz; if (gl != null) o.wd.wglow = gl;
    if (wc && P().COLORS.includes(wc)) o.wd.wcolor = P().COLORS.indexOf(wc);
    const look = x => { if (!x || typeof x !== 'object') return null; const L = {}; for (const k in x) L[k] = /color$|^body$|^eyes$/i.test(k) ? CNAMES[x[k]] : x[k]; return L; };
    o.zlook = look(a.zombie_look); o.flook = look(a.fighter_look);
    if (['sword', 'hammer', 'staff', 'none'].includes(a.fighter_weapon)) o.fweapon = a.fighter_weapon;
    if (typeof a.name === 'string' && a.name.trim()) o.name = P().clean({ name: a.name }).name;
    if (typeof a.intro === 'string' && a.intro.trim()) o.intro = P().sayText(a.intro);
    o.ai = true; return o;
  }
  function make(text, roll = 0, ai = null) {
    const plan = fromAI(read(text), ai), th = THEMES[plan.theme], r = rng(hash(String(text || '') + '#' + roll)), B = builder(r);
    const D = plan.diff, S = [20, 28, 36][plan.size], game = { type: plan.type, weapon: plan.weapon, wcolor: [7, 10, 3, 5][Math.floor(r() * 4)], ...plan.wd };
    if (plan.zlook) game.zlook = plan.zlook; if (plan.flook) game.flook = plan.flook; if (plan.fweapon) game.fweapon = plan.fweapon;
    const lw = { hp: [10, 6, 4, 3][D], ehp: [2, 3, 5, 8][D], edmg: [1, 1, 2, 3][D], espeed: [3, 4, 6, 8][D] };
    if (P().COMBAT(plan.type)) Object.assign(game, lw);
    if (plan.fast) game.speed = 8;
    const sayBot = (x, z) => B.put(x, 1, z, 'bot', B.pick([5, 9, 3, 6]), 2, (plan.intro || P().sayText(`Welcome to ${plan.name}! ${say[plan.type]}`)));
    const enemies = (n, x0, z0, w, d, kind = 'zombie') => B.scatter(n, [kind], x0, z0, w, d, () => kind === 'fighter' ? B.pick([7, 3, 4, 15]) : 0, 30);
    let sky = plan.sky;

    if (plan.type === 'adventure' || plan.type === 'hangout') {
      const h = S, w = S, x0 = -Math.floor(w / 2), z0 = -4;
      B.ground(x0, z0, w, h, th.ground);
      B.put(0, 1, -2, 'spawn', 0); B.reserve(-2, -4, 5, 5, 3); sayBot(-2, -1);
      let goalAt = null;
      if (plan.castle) { const c = castle(B, -5, z0 + h - 13, th.wall, th.roof); goalAt = c.top; if (plan.type === 'adventure') B.put(c.inside[0] + 1, 1, c.inside[1] + 1, 'chest', 10, 2, null, null, true); }
      if (!goalAt && plan.type === 'adventure') { // a little hill with stairs at the far end
        const gx = B.ri(x0 + 3, x0 + w - 8), gz = z0 + h - 6;
        B.put(gx, 1, gz, 'block', th.wall, 0, null, [4, 2, 4], true); B.put(gx - 3, 1, gz + 1, 'stairs', th.roof, 1, null, [2, 2, 3], true); B.reserve(gx - 3, gz, 7, 5, 3);
        goalAt = [gx + 1, 3, gz + 1]; B.put(gx + 3, 3, gz + 3, 'chest', 10, 2, null, null, true);
      }
      const nh = plan.houses || plan.type === 'hangout' ? (plan.castle ? 2 : [2, 3, 5][plan.size]) : (plan.castle ? 0 : 1);
      for (let i = 0, k = 0; i < 40 && k < nh; i++) if (house(B, B.ri(x0 + 1, x0 + w - 7), B.ri(z0 + 4, z0 + h - 7), plan.theme === 'city' ? B.pick([11, 13, 9, 2]) : th.wall, th.roof)) k++;
      if (plan.pond) { const px = B.ri(x0 + 2, x0 + w - 7), pz = B.ri(z0 + 6, z0 + h - 8); if (B.free(px, pz, 5, 4)) { B.put(px, 1, pz, 'water', 2, 0, null, [5, 1, 4]); B.put(px + 1, 1, pz + 1, 'bridge', 12, 0, null, [3, 1, 1], true); } }
      if (plan.type === 'hangout') {
        B.put(B.ri(x0 + 2, x0 + w - 4), 1, B.ri(z0 + 4, z0 + h - 4), 'mushroom', 7, 0, null, [2, 2, 2]);
        for (let i = 0; i < 3; i++) B.put(B.ri(x0, x0 + w - 3), B.ri(5, 8), B.ri(z0, z0 + h - 3), 'cloud', 13, 0, null, [3, 1, 3]);
        B.scatter(4, ['lamp'], x0 + 1, z0 + 1, w - 2, h - 2, () => 0);
        const tx = B.ri(x0 + 3, x0 + w - 5), tz = B.ri(z0 + 4, z0 + h - 3); if (B.free(tx - 1, tz, 3, 1)) { B.put(tx, 1, tz, 'table', 12); B.put(tx - 1, 1, tz, 'chair', 7, 1); B.put(tx + 1, 1, tz, 'chair', 7, 3); }
      } else {
        enemies(plan.zombies, x0 + 1, 2, w - 2, h - 8);
        if (plan.fighters) enemies(plan.fighters, x0 + 1, 4, w - 2, h - 10, 'fighter');
        if (plan.boss) { for (let i = 0; i < 30; i++) { const x = B.ri(x0 + 3, x0 + w - 5), z = B.ri(z0 + h - 12, z0 + h - 6); if (B.free(x, z, 2, 2) && B.put(x, 1, z, 'fighter', 7, 2, null, [2, 2, 2])) break; } }
        B.scatter(2 + D, ['heart'], x0 + 1, 0, w - 2, h - 6, () => 0);
      }
      if (goalAt && plan.type === 'adventure') B.put(goalAt[0], goalAt[1], goalAt[2], 'goal', 0, 0, null, null, true);
      if (plan.coins) B.scatter([6, 10, 16][plan.size], ['coin'], x0 + 1, z0 + 1, w - 2, h - 2, () => 0);
      decorate(B, th, x0, z0, w, h, plan.theme === 'forest' || plan.theme === 'spooky');
    } else if (plan.type === 'action' || plan.type === 'fight') {
      const A = plan.type === 'fight' ? [12, 16, 20][plan.size] : [18, 22, 28][plan.size], x0 = -Math.floor(A / 2), z0 = -Math.floor(A / 2);
      B.ground(x0, z0, A, A, plan.type === 'fight' ? 14 : 12); B.ground(x0 - 6, z0 - 6, A + 12, 6, th.ground); B.ground(x0 - 6, z0 + A, A + 12, 6, th.ground); B.ground(x0 - 6, z0, 6, A, th.ground); B.ground(x0 + A, z0, 6, A, th.ground);
      B.put(0, 1, z0 + 2, 'spawn', 0); B.reserve(-2, z0 + 1, 5, 4, 3);
      for (let i = 0; i < A; i++) { B.put(x0 + i, 1, z0 - 1, 'fence', 12, 0); B.put(x0 + i, 1, z0 + A, 'fence', 12, 0); B.put(x0 - 1, 1, z0 + i, 'fence', 12, 1); B.put(x0 + A, 1, z0 + i, 'fence', 12, 1); }
      for (const [x, z] of [[x0, z0], [x0 + A - 1, z0], [x0, z0 + A - 1], [x0 + A - 1, z0 + A - 1]]) { B.put(x, 1, z, 'pillar', th.wall, 0, null, [1, 3, 1], true); B.put(x, 4, z, 'torch', 0, 0, null, null, true); }
      sayBot(x0 - 3, z0 + 1);
      if (plan.type === 'fight') {
        enemies(Math.max(1, plan.fighters), x0 + 2, 0, A - 4, Math.floor(A / 2) - 1, 'fighter');
        if (plan.zombies) enemies(plan.zombies, x0 + 2, 0, A - 4, Math.floor(A / 2) - 1);
        if (plan.boss) B.put(-1, 1, z0 + A - 4, 'fighter', 7, 2, null, [2, 2, 2]);
        B.scatter(2, ['heart'], x0 + 1, z0 + 1, A - 2, A - 2, () => 0);
      } else {
        game.waves = [2, 3, 5, 8][D];
        const ports = [2, 3, 4][plan.size];
        for (let i = 0, k = 0; i < 40 && k < ports; i++) { const x = B.ri(x0 + 1, x0 + A - 2), z = B.ri(0, z0 + A - 2); if (B.free(x, z) && B.put(x, 1, z, 'spawner', 0)) k++; }
        B.scatter(Math.round(A * A / 40), ['crate', 'barrel', 'crate', 'rock'], x0 + 2, z0 + 5, A - 4, A - 6, t => t === 'rock' ? 0 : 12);
        B.scatter(2 + D, ['heart'], x0 + 1, z0 + 1, A - 2, A - 2, () => 0);
      }
      decorate(B, th, x0 - 6, z0 - 6, A + 12, 5, false); decorate(B, th, x0 - 6, z0 + A + 1, A + 12, 5, false);
      if (plan.type === 'fight' && sky === 'day') sky = 'night';
    } else if (plan.type === 'obby') {
      const n = [10, 16, 24, 32][D] + plan.size * 4, cols = [3, 2, 2, 1][D];
      B.ground(-3, -3, 7, 6, th.ground); B.put(0, 1, -1, 'spawn', 0); B.reserve(-3, -3, 7, 6, 2); sayBot(-2, -2);
      let x = -1, y = 1, z = 4, made = 0; // each step: a platform the player lands on
      const kinds = D === 0 ? ['block', 'block', 'jump', 'stairs'] : ['block', 'block', 'jump', 'ice', 'vanish', 'stairs', 'lava', 'move', 'boost'];
      const palette = [th.wall, th.roof, 3, 5, 6, 10, 2].filter((c, i, a) => a.indexOf(c) === i);
      for (let i = 0; i < n; i++) {
        const k = i === 0 ? 'block' : B.pick(kinds), c = palette[i % palette.length];
        if (k === 'jump') { B.put(x, y, z, 'block', c, 0, null, [cols, 1, 2], true); B.put(x + Math.floor(cols / 2), y + 1, z, 'jump', 0, 0, null, null, true); z += 3; y += 3; }
        else if (k === 'stairs') { B.put(x, y, z, 'stairs', c, 0, null, [cols, 2, 3], true); z += 3; y += 2; B.put(x, y - 1, z, 'block', c, 0, null, [cols, 1, 2], true); z += 3; }
        else if (k === 'lava') { B.put(x, y, z, 'lava', 0, 0, null, [cols, 1, 5], true); for (let j = 0; j < 2; j++) B.put(x + (j % 2 ? cols - 1 : 0), y + 1, z + 1 + j * 2, 'block', c, 0, null, null, true); z += 6; B.put(x, y, z, 'block', c, 0, null, [cols, 1, 2], true); z += 3; }
        else if (k === 'move') { B.put(x, y, z, 'move', c, 0, null, [2, 1, 2], true); z += 3; B.put(x, y, z, 'block', c, 0, null, [cols, 1, 2], true); z += 3; }
        else if (k === 'boost') { B.put(x, y, z, 'boost', 0, 0, null, [cols, 1, 3], true); z += 5; B.put(x, y, z, 'block', c, 0, null, [cols, 1, 3], true); z += 4; }
        else { const up = D > 0 && r() < 0.5 ? 1 : 0; y += up; B.put(x, y, z, k, c, 0, null, [cols, 1, k === 'ice' ? 3 : 2], true); z += (k === 'ice' ? 3 : 2) + (D >= 2 ? 2 : 1); }
        if (r() < 0.3) B.put(x, y + 1, z - 2, 'coin', 0, 0, null, null, true);
        if (++made % 6 === 0) { B.put(x, y, z, 'check', 0, 0, null, [cols, 1, 2], true); z += 3; }
        if (r() < 0.25 && D > 0) x += B.pick([-1, 1]);
      }
      B.put(x - 1, y, z, 'block', th.wall, 0, null, [cols + 2, 1, 3], true); B.put(x, y + 1, z + 1, 'goal', 0, 0, null, null, true);
      for (let i = 0; i < 6; i++) B.put(B.pick([-1, 1]) * B.ri(8, 14), B.ri(2, y + 4), B.ri(0, z), 'cloud', 13, 0, null, [3, 1, 3]);
      if (plan.theme !== 'grass') decorate(B, th, -3, -3, 7, 6, false);
    } else { // race: a loop of road, checkpoints in three corners, finish at the start
      const L = [24, 32, 44][plan.size], W = 4, road = 15;
      const seg = (x0, z0, w, d) => { for (let x = 0; x < w; x += 8) for (let z = 0; z < d; z += 8) B.put(x0 + x, 0, z0 + z, 'block', road, 0, null, [Math.min(8, w - x), 1, Math.min(8, d - z)], true); };
      seg(0, 0, W, 2); B.put(0, 0, 2, 'goal', 0, 0, null, [W, 1, 2], true); seg(0, 4, W, L - 4 - W);
      B.put(0, 0, L - W, 'check', 0, 0, null, [W, 1, W], true); seg(W, L - W, L - 2 * W, W);
      B.put(L - W, 0, L - W, 'check', 0, 0, null, [W, 1, W], true); seg(L - W, W, W, L - 2 * W);
      B.put(L - W, 0, 0, 'check', 0, 0, null, [W, 1, W], true); seg(W, 0, L - 2 * W, W);
      B.ground(W, W, L - 2 * W, L - 2 * W, th.ground); B.ground(-8, -8, L + 16, 8, th.ground); B.ground(-8, L, L + 16, 8, th.ground); B.ground(-8, 0, 8, L, th.ground); B.ground(L, 0, 8, L, th.ground);
      B.put(1, 1, 7, 'spawn', 0, 0, null, null, true); B.reserve(0, 0, W, 10, 2);
      const mid = Math.floor(L / 2);
      for (const [x, z, rot] of [[1, mid, 0], [mid, L - 3, 1], [L - 3, mid, 2], [mid, 1, 3]]) B.put(x, 0, z, 'boost', 0, rot, null, [2, 1, 2], true);
      if (D > 0) for (const [x, z] of [[2, mid + 4], [mid + 4, L - 2], [L - 2, mid - 4], [mid - 4, 1]].slice(0, D + 1)) B.put(x, 1, z, B.pick(['crate', 'rock', 'barrel']), 12);
      if (plan.theme === 'snow') B.put(mid - 4, 0, L - W, 'ice', 0, 0, null, [4, 1, W], true);
      if (plan.pond) B.put(mid - 3, 1, mid - 3, 'water', 2, 0, null, [6, 1, 6]);
      B.put(-3, 1, 3, 'bot', 5, 1, plan.intro || P().sayText(`Welcome to ${plan.name}! ${say.race}`));
      for (let i = 0; i < 4; i++) B.put(-2, 1, 8 + i * 6, 'lamp', 0);
      decorate(B, th, W + 1, W + 1, L - 2 * W - 2, L - 2 * W - 2, true);
      game.speed = plan.fast ? 9 : 8;
    }
    const world = P().clean({ name: plan.name, sky, game, blocks: B.b });
    const G = P().GAME_TYPES[plan.type], W = P().WEAPONS[game.weapon] || '';
    const bits = [`${G.icon} ${G.name}`, `${plan.theme === 'grass' ? '🌳 Grassland' : THEMES[plan.theme].name}`, { day: '☀️ Day', sunset: '🌅 Sunset', night: '🌙 Night' }[sky]];
    if (P().COMBAT(plan.type) && game.weapon !== 'none') bits.push(W);
    const foes = world.blocks.filter(b => b[3] === 'zombie').length, figs = world.blocks.filter(b => b[3] === 'fighter').length, ports = world.blocks.filter(b => b[3] === 'spawner').length;
    if (foes) bits.push(`🧟 ${foes}`); if (figs) bits.push(`🥷 ${figs}`); if (ports) bits.push(`🌀 ${ports} portals · ${game.waves} waves`);
    bits.push(['😊 Easy', '🙂 Normal', '😤 Hard', '🔥 Super hard'][D]);
    if (plan.ai) bits.unshift('🤖 AI plan');
    return { world, plan, said: bits.join(' · ') };
  }
  const EXAMPLES = [
    'A spooky castle adventure at night with 6 zombies and a sword',
    'A hard parkour tower in the clouds with lava',
    'Survive waves of monsters on a volcano with a blaster',
    'A ninja fighting arena with a boss',
    'A fast car race on a snowy track',
    'A beach town to hang out with friends',
  ];
  return { read, make, fromAI, EXAMPLES };
})();
