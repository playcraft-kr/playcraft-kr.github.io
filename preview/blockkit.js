// Zany Block Kit: 30,000 different blocks, made from parts instead of a big list.
// A block's number (0-29999) says how it is made: shape × material × color theme × style
//   (24 shapes × 10 materials × 25 themes × 5 styles = 30,000). Nothing is downloaded or stored per block.
// Used by the Studio library (search, sort, filters) and by ZanyPlay.makeBlock to draw a 'kit' block
// (world block [x, y, z, 'kit', color, turn, null, size, { kid }]). Copied into every game that uses kit blocks.
window.ZanyKit = (function () {
  // [key, English, Korean, family, words to find it, placed size (blocks), bump box (parts of the size, null = walk through), kind]
  const SHAPES = [
    ['cube', 'Cube', '큐브', 'basic', 'block box square 네모 상자', [1, 1, 1], [1, 1, 1], 'box'],
    ['rounded', 'Rounded cube', '둥근 큐브', 'basic', 'soft smooth bevel 둥근', [1, 1, 1], [1, 1, 1], 'box'],
    ['slab', 'Slab', '반 블록', 'basic', 'half floor step 반', [2, 1, 2], [1, 0.5, 1], 'box'],
    ['plate', 'Tile', '타일', 'basic', 'floor plate flat thin 바닥 판', [2, 1, 2], [1, 0.15, 1], 'box'],
    ['cylinder', 'Cylinder', '원기둥', 'round', 'round post drum 원통', [1, 2, 1], [0.9, 1, 0.9], 'round'],
    ['sphere', 'Ball', '공', 'round', 'sphere orb round 구', [1, 1, 1], [0.8, 0.9, 0.8], 'round'],
    ['dome', 'Dome', '돔', 'round', 'half ball igloo roof 지붕', [2, 1, 2], [0.9, 1, 0.9], 'round'],
    ['ring', 'Ring', '고리', 'round', 'hoop donut circle portal 링 도넛', [2, 2, 1], null, 'other'],
    ['pipe', 'Pipe', '파이프', 'round', 'tube tunnel 관 터널', [1, 1, 2], [1, 1, 1], 'round'],
    ['cone', 'Cone', '원뿔', 'pointy', 'tip traffic cone 뿔', [1, 2, 1], [0.6, 1, 0.6], 'other'],
    ['pyramid', 'Pyramid', '피라미드', 'pointy', 'triangle 삼각', [2, 2, 2], [0.8, 1, 0.8], 'other'],
    ['gem', 'Gem', '보석', 'pointy', 'jewel diamond treasure 다이아', [1, 1, 1], [0.7, 1, 0.7], 'other'],
    ['shards', 'Shard cluster', '조각 무리', 'pointy', 'crystals cluster rock spikes 크리스탈', [1, 1, 1], [0.8, 1, 0.8], 'other'],
    ['spikes', 'Spike plate', '가시 판', 'pointy', 'spikes trap danger 가시 함정', [1, 1, 1], [1, 0.3, 1], 'other'],
    ['column', 'Column', '기둥', 'build', 'pillar temple 신전', [1, 3, 1], [0.6, 1, 0.6], 'other'],
    ['ramp', 'Ramp', '경사로', 'build', 'slope wedge 비탈', [1, 1, 2], [1, 1, 1], 'ramp'],
    ['steps', 'Steps', '계단', 'build', 'stairs staircase', [2, 2, 2], [1, 1, 1], 'ramp'],
    ['arch', 'Arch', '아치', 'build', 'gate doorway bridge 문', [3, 3, 1], null, 'other'],
    ['fence', 'Fence', '울타리', 'build', 'rail barrier 난간', [2, 1, 1], [1, 1, 0.2], 'other'],
    ['window', 'Window', '창문', 'build', 'glass frame 창', [2, 2, 1], [1, 1, 0.3], 'other'],
    ['lamp', 'Lamp post', '가로등', 'decor', 'light lamp lantern 램프 등불', [1, 3, 1], [0.25, 1, 0.25], 'other'],
    ['star', 'Star', '별', 'decor', 'star shine 반짝', [1, 1, 1], [0.8, 0.8, 0.4], 'other'],
    ['heart', 'Heart', '하트', 'decor', 'love 사랑', [1, 1, 1], [0.8, 0.8, 0.4], 'other'],
    ['hexagon', 'Hex block', '육각 블록', 'decor', 'hexagon honeycomb 육각형 벌집', [1, 1, 1], [0.95, 1, 0.95], 'box'],
  ];
  // [key, English, Korean, words, finish]
  const MATS = [
    ['plastic', 'Plastic', '플라스틱', 'smooth toy 매끈', { r: 0.35 }],
    ['wood', 'Wood', '나무', 'wooden plank timber 나무판', { r: 0.8, tex: 'wood' }],
    ['stone', 'Stone', '돌', 'rock cobble 바위', { r: 0.95, tex: 'stone' }],
    ['brick', 'Brick', '벽돌', 'bricks wall 벽', { r: 0.9, tex: 'brick' }],
    ['metal', 'Metal', '금속', 'steel iron robot 쇠 철', { r: 0.3, m: 0.7, tex: 'metal' }],
    ['glass', 'Glass', '유리', 'clear see-through 투명', { r: 0.05, m: 0.1, op: 0.42 }],
    ['crystal', 'Crystal', '수정', 'magic shiny 크리스탈 마법', { r: 0.12, m: 0.2, op: 0.84, em: 0.3, flat: 1 }],
    ['neon', 'Neon', '네온', 'glow bright light 형광 빛', { r: 0.4, em: 1.5 }],
    ['marble', 'Marble', '대리석', 'fancy polished 고급', { r: 0.18, tex: 'marble' }],
    ['ice', 'Ice', '얼음', 'frozen cold 차가운', { r: 0.08, m: 0.05, op: 0.78, wh: 0.45 }],
  ];
  // [key, English, Korean, words, main color, second color]
  const PALS = [
    ['sunset', 'Sunset', '노을', 'orange yellow warm 주황 노랑', '#ff8a5b', '#ffd166'],
    ['ocean', 'Ocean', '바다', 'blue sea water 파랑 파란', '#1f78c1', '#7fd8ff'],
    ['forest', 'Forest', '숲', 'green tree 초록 녹색', '#2f8f4e', '#a3d977'],
    ['candy', 'Candy', '사탕', 'pink sweet 분홍 핑크', '#ff7eb6', '#fff0f6'],
    ['lava', 'Lava', '용암', 'red orange hot fire 빨강 불', '#d7261e', '#ffb703'],
    ['frost', 'Frost', '서리', 'light blue white cold winter 하늘색 겨울', '#bfe9ff', '#ffffff'],
    ['royal', 'Royal', '왕실', 'purple gold king 보라 금', '#5b2a86', '#f4c542'],
    ['desert', 'Desert', '사막', 'tan sand beige 모래 베이지', '#d9a066', '#f6e7c1'],
    ['midnight', 'Midnight', '한밤', 'dark navy night 남색 밤', '#1b1f3b', '#6c7cff'],
    ['electric', 'Electric', '전기', 'lime bright green 연두 형광', '#39e07a', '#1a1a2e'],
    ['pastel', 'Pastel', '파스텔', 'soft lavender light 연보라', '#b8c0ff', '#ffd6e0'],
    ['jungle', 'Jungle', '정글', 'dark green yellow 초록', '#1e6b3a', '#f2c94c'],
    ['autumn', 'Autumn', '가을', 'orange brown fall 갈색', '#c4572a', '#f2a541'],
    ['cherry', 'Cherry blossom', '벚꽃', 'pink white spring 분홍 봄', '#ffb7c5', '#ffffff'],
    ['mint', 'Mint', '민트', 'teal fresh 청록', '#7fe3c4', '#e9fff8'],
    ['galaxy', 'Galaxy', '은하', 'purple space stars 우주 보라', '#2b1055', '#d4a5ff'],
    ['coral', 'Coral', '산호', 'salmon reef 산호초', '#ff6f61', '#ffe0d6'],
    ['honey', 'Honey', '꿀', 'yellow gold bee 노랑 벌', '#f4b400', '#7a4a00'],
    ['storm', 'Storm', '폭풍', 'gray grey cloud 회색 구름', '#4a5568', '#a0aec0'],
    ['ruby', 'Ruby', '루비', 'red jewel 빨강 빨간', '#b3123a', '#ff9eb5'],
    ['emerald', 'Emerald', '에메랄드', 'green jewel 초록', '#0f9d58', '#b7f5d0'],
    ['sapphire', 'Sapphire', '사파이어', 'blue jewel 파랑', '#1a3fb0', '#9fb8ff'],
    ['snow', 'Snow', '눈', 'white winter 흰 하양 겨울', '#f4f8ff', '#9fb3c8'],
    ['coal', 'Coal', '숯', 'black dark 검정 까만', '#2a2a2e', '#ff6a3d'],
    ['lemon', 'Lemon', '레몬', 'yellow sour 노랑 노란', '#ffe14d', '#fff9cc'],
  ];
  // [key, English, Korean, words]
  const VARS = [
    ['plain', '', '', 'plain basic 기본'],
    ['trim', 'Trimmed', '테두리', 'border edge band 테두리'],
    ['studs', 'Studded', '돌기', 'bumps dots knobs 점 돌기'],
    ['stripes', 'Striped', '줄무늬', 'stripe lines 줄'],
    ['glow', 'Glowing', '빛나는', 'glow light shine 빛 반짝'],
  ];
  const FAMS = [['basic', '🟥 Basic', '기본'], ['round', '🟢 Round', '둥근'], ['pointy', '🔺 Pointy', '뾰족'], ['build', '🏛️ Building', '건물'], ['decor', '⭐ Decor', '장식']];
  const NS = SHAPES.length, NM = MATS.length, NP = PALS.length, NV = VARS.length, N = NS * NM * NP * NV; // 30000

  const parts = id => { id = id | 0; const v = id % NV; id = (id - v) / NV; const p = id % NP; id = (id - p) / NP; const m = id % NM; return { s: (id - m) / NM, m, p, v }; };
  const idOf = (s, m, p, v) => ((s * NM + m) * NP + p) * NV + v;
  const ok = id => Number.isInteger(id) && id >= 0 && id < N;
  function name(id, ko) {
    const q = parts(id), V = VARS[q.v], i = ko ? 2 : 1;
    return [PALS[q.p][i], V[i], MATS[q.m][i], SHAPES[q.s][i]].filter(Boolean).join(' ');
  }
  function info(id) {
    const q = parts(id), S = SHAPES[q.s];
    return { id, name: name(id), ko: name(id, true), shape: S[0], fam: S[3], mat: MATS[q.m][0], pal: PALS[q.p][0], style: VARS[q.v][0], s: q.s, m: q.m, p: q.p, v: q.v, def: S[5].slice(), c1: PALS[q.p][4], c2: PALS[q.p][5] };
  }
  const def = id => SHAPES[parts(id).s][5];
  const box = id => SHAPES[parts(id).s][6];
  const ramp = id => SHAPES[parts(id).s][7] === 'ramp';
  const stairs = id => SHAPES[parts(id).s][0] === 'steps';

  // ---------- finding and sorting ----------
  const VOC = {
    s: SHAPES.map(r => (r[0] + ' ' + r[1] + ' ' + r[2] + ' ' + r[4]).toLowerCase().split(/\s+/)),
    m: MATS.map(r => (r[0] + ' ' + r[1] + ' ' + r[2] + ' ' + r[3]).toLowerCase().split(/\s+/)),
    p: PALS.map(r => (r[0] + ' ' + r[1] + ' ' + r[2] + ' ' + r[3]).toLowerCase().split(/\s+/)),
    v: VARS.map(r => (r[0] + ' ' + r[1] + ' ' + r[2] + ' ' + r[3]).toLowerCase().split(/\s+/).filter(Boolean)),
  };
  const isKo = s => /[가-힣]/.test(s);
  // one search word fits one dictionary word: "lamps" → lamp, "나무로" → 나무, "cry" → crystal
  function fits(w, t) {
    if (w.startsWith(t)) return true;
    if (isKo(t) && isKo(w)) return t.includes(w) && w.length >= 1 && (w.length >= 2 || t.length <= 2);
    return t.length >= 4 && w.length >= 3 && t.startsWith(w) && t.length - w.length <= 2;
  }
  const STOP = new Set(['a', 'an', 'the', 'of', 'and', 'with', 'block', 'blocks', 'piece', 'pieces', 'kit', 'some', 'please', '블록', '블럭', '개', '좀']);
  // which shapes / materials / themes / styles one word can mean
  function wordHits(t) {
    const o = { x: {} }; let any = false;
    for (const d of ['s', 'm', 'p', 'v']) { const set = new Uint8Array(VOC[d].length); VOC[d].forEach((ws, i) => { if (ws.some(w => fits(w, t))) { set[i] = 1; any = true; } if (ws.includes(t) || ws.includes(t.replace(/e?s$/, ''))) o.x[d] = 1; }); o[d] = set; }
    return any ? o : null;
  }
  // q: words; f: { fam, m, p, v } filters (-1 / '' for any); returns { ids: Int32Array, dims, unknown }
  function find(q, f) {
    f = f || {};
    const toks = String(q || '').toLowerCase().replace(/[^\p{L}\p{N}#\s-]/gu, ' ').split(/\s+/).filter(t => t && !STOP.has(t));
    const hits = [], unknown = []; let dims = 0, num = null;
    for (const t of toks) {
      if (/^#?\d+$/.test(t) && t.length >= 1 && (t[0] === '#' || toks.length === 1)) { const n = +t.replace('#', ''); if (ok(n)) num = n; continue; }
      const h = wordHits(t); if (h) hits.push(h); else unknown.push(t);
    }
    // how many different parts the words named (used by ELIX: "crystal lamp" names 2)
    { const named = new Set(); for (const h of hits) { const ex = ['s', 'm', 'p', 'v'].filter(d => h.x[d]), any = ['s', 'm', 'p', 'v'].filter(d => h[d].some(Boolean)); const d = ex.length === 1 ? ex[0] : any.length === 1 ? any[0] : null; if (d) named.add(d); } dims = named.size; }
    if (unknown.length && !hits.length && num == null) return { ids: new Int32Array(0), dims: 0, unknown };
    const out = new Int32Array(N); let n = 0;
    const fam = f.fam || '', fm = f.m == null ? -1 : f.m, fp = f.p == null ? -1 : f.p, fv = f.v == null ? -1 : f.v;
    for (let s = 0; s < NS; s++) {
      if (fam && SHAPES[s][3] !== fam) continue;
      for (let m = 0; m < NM; m++) {
        if (fm >= 0 && m !== fm) continue;
        for (let p = 0; p < NP; p++) {
          if (fp >= 0 && p !== fp) continue;
          for (let v = 0; v < NV; v++) {
            if (fv >= 0 && v !== fv) continue;
            let good = true;
            for (const h of hits) if (!(h.s[s] || h.m[m] || h.p[p] || h.v[v])) { good = false; break; }
            if (good) out[n++] = idOf(s, m, p, v);
          }
        }
      }
    }
    let ids = out.slice(0, n);
    if (num != null) ids = hits.length ? ids.filter(i => i === num) : Int32Array.of(num);
    return { ids, dims, unknown };
  }
  // sort keys (smaller first), made once
  let KEYS = null;
  const SHAPE_POP = [100, 72, 90, 86, 74, 70, 62, 50, 58, 60, 64, 66, 56, 48, 64, 84, 80, 60, 58, 62, 66, 60, 58, 54];
  const MAT_POP = [30, 29, 27, 24, 23, 21, 20, 22, 16, 18], VAR_POP = [22, 12, 9, 8, 13];
  const PAL_POP = [16, 15, 14, 16, 13, 10, 12, 9, 11, 12, 10, 9, 10, 12, 11, 14, 10, 9, 8, 9, 9, 9, 8, 9, 10];
  const hueOf = hex => { const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (d < 0.08) return 400 + (1 - mx) * 50; let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; return h; };
  function keys() {
    if (KEYS) return KEYS;
    const pop = new Float32Array(N), hue = new Float32Array(N), size = new Float32Array(N), az = new Float32Array(N);
    const rank = list => { const o = list.map((r, i) => [r[1] || '', i]).sort((a, b) => a[0].localeCompare(b[0])); const k = new Array(list.length); o.forEach(([, i], j) => { k[i] = j; }); return k; };
    const rs = rank(SHAPES), rm = rank(MATS), rp = rank(PALS), rv = rank(VARS);
    for (let id = 0; id < N; id++) {
      const q = parts(id), D = SHAPES[q.s][5];
      let hsh = Math.imul(id ^ 0x9e3779b9, 0x85ebca6b); hsh ^= hsh >>> 13; hsh = Math.imul(hsh, 0xc2b2ae35); hsh ^= hsh >>> 16;
      pop[id] = -(SHAPE_POP[q.s] + MAT_POP[q.m] + VAR_POP[q.v] + PAL_POP[q.p] + ((hsh >>> 0) % 1000) / 100);
      hue[id] = hueOf(PALS[q.p][4]) * 100 + q.m * 4 + q.v;
      size[id] = D[0] * D[1] * D[2] * 1e4 + q.s * 300 + q.m * 30 + q.v * 5 + q.p / 10;
      az[id] = ((rp[q.p] * NV + rv[q.v]) * NM + rm[q.m]) * NS + rs[q.s];
    }
    return (KEYS = { pop, hue, size, az });
  }
  // sort: 'pop' (popular), 'new', 'az', 'size', 'color'; uses: { id: times used } puts your favorites first in popular
  function sort(ids, how, uses) {
    const a = Array.from(ids);
    if (how === 'new') return a.sort((x, y) => y - x);
    const K = keys(), k = how === 'az' ? K.az : how === 'size' ? K.size : how === 'color' ? K.hue : K.pop;
    if (how === 'pop' && uses) return a.sort((x, y) => (k[x] - (uses[x] || 0) * 40) - (k[y] - (uses[y] || 0) * 40));
    return a.sort((x, y) => k[x] - k[y]);
  }

  // ---------- how a kit block looks ----------
  const PI = Math.PI;
  function tex(THREE, cache, key, draw) {
    if (cache[key] !== undefined) return cache[key];
    if (typeof document === 'undefined') return (cache[key] = null);
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'); if (!x) return (cache[key] = null);
    draw(x);
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return (cache[key] = t);
  }
  const marble = (THREE, cache) => tex(THREE, cache, 'ktex:marble', x => {
    x.fillStyle = '#f2f2f2'; x.fillRect(0, 0, 64, 64); let sd = 7; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    for (let n = 0; n < 7; n++) { x.strokeStyle = `rgba(110,110,120,${0.18 + r() * 0.3})`; x.lineWidth = 0.6 + r() * 1.6; x.beginPath(); let px = r() * 64, py = 0; x.moveTo(px, py); while (py < 64) { px += (r() - 0.5) * 14; py += 4 + r() * 8; x.lineTo(px, py); } x.stroke(); }
  });
  const stripes = (THREE, cache, a, b) => tex(THREE, cache, 'ktex:st' + a + b, x => { x.fillStyle = a; x.fillRect(0, 0, 64, 64); x.fillStyle = b; for (let i = -64; i < 64; i += 16) { x.beginPath(); x.moveTo(i, 64); x.lineTo(i + 8, 64); x.lineTo(i + 72, 0); x.lineTo(i + 64, 0); x.fill(); } });
  const dots = (THREE, cache, a, b) => tex(THREE, cache, 'ktex:dt' + a + b, x => { x.fillStyle = a; x.fillRect(0, 0, 64, 64); x.fillStyle = b; for (const [p, q] of [[16, 16], [48, 48], [48, 16], [16, 48]]) { x.beginPath(); x.arc(p, q, 6.5, 0, 7); x.fill(); } });
  function mats(THREE, cache, q, c1, c2, surfTex) {
    const M = MATS[q.m], F = M[4], V = VARS[q.v][0], flat = ['cube', 'rounded', 'slab', 'plate', 'cylinder', 'hexagon'].includes(SHAPES[q.s][0]);
    const key = 'kit|' + q.m + '|' + c1 + '|' + c2 + '|' + V + '|' + (V === 'studs' && !flat ? 'd' : '');
    if (cache[key]) return cache[key];
    const C = new THREE.Color(c1); if (F.wh) C.lerp(new THREE.Color('#ffffff'), F.wh);
    const o = { color: C, roughness: F.r, metalness: F.m || 0 };
    if (F.tex) { const t = F.tex === 'marble' ? marble(THREE, cache) : surfTex && surfTex(THREE, F.tex, cache); if (t) o.map = t; }
    if (V === 'stripes') { o.map = stripes(THREE, cache, c1, c2); o.color = new THREE.Color('#ffffff'); }
    if (V === 'studs' && !flat) { o.map = dots(THREE, cache, c1, c2); o.color = new THREE.Color('#ffffff'); }
    if (F.op) Object.assign(o, { transparent: true, opacity: F.op, depthWrite: F.op > 0.7 });
    if (F.em) Object.assign(o, { emissive: new THREE.Color(c1), emissiveIntensity: F.em });
    if (V === 'glow') Object.assign(o, { emissive: new THREE.Color(c2), emissiveIntensity: q.m === 7 ? 1.3 : 0.55 });
    if (F.flat) o.flatShading = true;
    const main = new THREE.MeshStandardMaterial(o);
    const acc = new THREE.MeshStandardMaterial({ color: c2, roughness: q.m === 4 ? 0.3 : 0.45, metalness: q.m === 4 ? 0.6 : 0.05, ...(q.m === 7 || V === 'glow' ? { emissive: new THREE.Color(c2), emissiveIntensity: 1.1 } : {}) });
    const light = new THREE.MeshStandardMaterial({ color: '#fff7d6', emissive: new THREE.Color(c2), emissiveIntensity: 1.6, roughness: 0.3 });
    const pane = new THREE.MeshStandardMaterial({ color: new THREE.Color(c2).lerp(new THREE.Color('#cfeeff'), 0.6), transparent: true, opacity: 0.42, roughness: 0.05, metalness: 0.1, depthWrite: false });
    return (cache[key] = { main, acc, light, pane, flat });
  }
  const G = (geo, k, f) => geo[k] || (geo[k] = f());
  function add(p, g, m, x, y, z) { const q = new THREE_.Mesh(g, m); q.position.set(x, y, z); q.castShadow = true; q.receiveShadow = true; p.add(q); return q; }
  let THREE_ = null;
  function extrude(THREE, shape, depth, bevel) { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: !!bevel, bevelThickness: bevel || 0, bevelSize: bevel || 0, bevelSegments: 2, curveSegments: 10 }); g.translate(0, 0, -depth / 2); return g; }
  function roundRect(THREE, w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
  // draws kit block `id` into group g (in placed-size units: y = 0 is the floor, x/z centered, front is +z)
  // c1 / c2: colors to use instead of the theme's (null = the theme's); surfTex: ZanyPlay's wood/stone/brick/metal pictures
  function build(THREE, id, g, cache, geo, c1, c2, surfTex) {
    THREE_ = THREE; if (!ok(id)) id = 0;
    const q = parts(id), S = SHAPES[q.s], [W, H, Dp] = S[5], P = PALS[q.p];
    const { main, acc, light, pane, flat } = mats(THREE, cache, q, c1 || P[4], c2 || P[5], surfTex);
    const box = (w, h, d) => G(geo, 'kb' + [w, h, d], () => new THREE.BoxGeometry(w, h, d));
    const cyl = (a, b, h, n) => G(geo, 'kc' + [a, b, h, n], () => new THREE.CylinderGeometry(a, b, h, n));
    let top = H; // height of the top surface (for trims and studs)
    switch (S[0]) {
      case 'cube': add(g, box(W, H, Dp), main, 0, H / 2, 0); break;
      case 'rounded': add(g, G(geo, 'krb', () => { const b = 0.09, e = extrude(THREE, roundRect(THREE, W - 2 * b, H - 2 * b, 0.14), Dp - 2 * b, b); return e; }), main, 0, H / 2, 0); break;
      case 'slab': top = H * 0.5; add(g, box(W, top, Dp), main, 0, top / 2, 0); break;
      case 'plate': top = 0.15; add(g, box(W, top, Dp), main, 0, top / 2, 0); break;
      case 'cylinder': add(g, cyl(W / 2, W / 2, H, 28), main, 0, H / 2, 0); break;
      case 'sphere': add(g, G(geo, 'ksp', () => new THREE.SphereGeometry(0.5, 26, 18)), main, 0, 0.5, 0).scale.set(W, H, Dp); top = 0; break;
      case 'dome': add(g, G(geo, 'kdm', () => new THREE.SphereGeometry(1, 28, 12, 0, PI * 2, 0, PI / 2)), main, 0, 0, 0).scale.set(W / 2, H, Dp / 2); top = 0; break;
      case 'ring': add(g, G(geo, 'krg', () => new THREE.TorusGeometry(0.72, 0.22, 14, 36)), main, 0, 1, 0); top = 0; break;
      case 'pipe': { const sh = new THREE.Shape(); sh.absarc(0, 0, 0.5, 0, PI * 2, false); const hole = new THREE.Path(); hole.absarc(0, 0, 0.32, 0, PI * 2, true); sh.holes.push(hole); add(g, G(geo, 'kpp', () => extrude(THREE, sh, Dp, 0)), main, 0, 0.5, 0); top = 0; break; }
      case 'cone': add(g, cyl(0, W / 2, H, 28), main, 0, H / 2, 0); top = 0; break;
      case 'pyramid': add(g, G(geo, 'kpy', () => { const c = new THREE.ConeGeometry(W / Math.SQRT2, H, 4); c.rotateY(PI / 4); return c; }), main, 0, H / 2, 0); top = 0; break;
      case 'gem': add(g, G(geo, 'kgm', () => new THREE.OctahedronGeometry(0.5, 0)), main, 0, 0.5, 0).scale.set(0.8, 1, 0.8); top = 0; break;
      case 'shards': for (const [x, z, h, r, t] of [[0, 0, 0.95, 0.17, 0], [0.24, 0.1, 0.62, 0.13, 0.35], [-0.22, 0.14, 0.7, 0.13, -0.3], [0.05, -0.25, 0.55, 0.12, 0.25]]) {
        const p = new THREE.Group(); p.position.set(x, 0, z); p.rotation.set(t * 0.5, 0, t); g.add(p);
        add(p, cyl(r, r, h * 0.75, 6), main, 0, h * 0.375, 0); add(p, cyl(0, r, h * 0.25, 6), main, 0, h * 0.875, 0);
      } top = 0; break;
      case 'spikes': add(g, box(W, 0.2, Dp), main, 0, 0.1, 0); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) add(g, cyl(0, 0.13, 0.5, 10), acc, -0.32 + i * 0.32, 0.45, -0.32 + j * 0.32); top = 0; break;
      case 'column': add(g, box(W * 0.92, 0.26, Dp * 0.92), main, 0, 0.13, 0); add(g, cyl(0.3, 0.33, H - 0.52, 20), main, 0, H / 2, 0); add(g, box(W * 0.92, 0.26, Dp * 0.92), main, 0, H - 0.13, 0); top = 0; break;
      case 'ramp': add(g, G(geo, 'krp' + [W, H, Dp], () => { const s = new THREE.Shape(); s.moveTo(-Dp / 2, 0); s.lineTo(Dp / 2, 0); s.lineTo(Dp / 2, H); s.closePath(); const e = new THREE.ExtrudeGeometry(s, { depth: W, bevelEnabled: false }); e.rotateY(-PI / 2); e.translate(W / 2, 0, 0); return e; }), main, 0, 0, 0); top = 0; break;
      case 'steps': for (let i = 0; i < 4; i++) add(g, box(W, H * (i + 1) / 4, Dp / 4), main, 0, H * (i + 1) / 8, -Dp / 2 + Dp / 8 + i * Dp / 4); top = 0; break;
      case 'arch': add(g, G(geo, 'kar' + [W, H, Dp], () => { const s = new THREE.Shape(); s.moveTo(-W / 2, 0); s.lineTo(-W * 0.25, 0); s.lineTo(-W * 0.25, H * 0.42); s.absarc(0, H * 0.42, W * 0.25, PI, 0, true); s.lineTo(W * 0.25, 0); s.lineTo(W / 2, 0); s.lineTo(W / 2, H); s.lineTo(-W / 2, H); s.closePath(); return extrude(THREE, s, Dp, 0); }), main, 0, 0, 0); break;
      case 'fence': for (const x of [-W / 2 + 0.1, 0, W / 2 - 0.1]) add(g, box(0.14, H * 0.95, 0.14), main, x, H * 0.475, 0); for (const y of [0.35, 0.75]) add(g, box(W, 0.1, 0.08), acc, 0, H * y, 0.06); top = 0; break;
      case 'window': { const t = 0.16, d = Dp * 0.32; add(g, box(W, t, d), main, 0, t / 2, 0); add(g, box(W, t, d), main, 0, H - t / 2, 0); add(g, box(t, H - 2 * t, d), main, -W / 2 + t / 2, H / 2, 0); add(g, box(t, H - 2 * t, d), main, W / 2 - t / 2, H / 2, 0);
        const pn = add(g, box(W - 2 * t, H - 2 * t, 0.04), pane, 0, H / 2, 0); pn.castShadow = false; add(g, box(0.07, H - 2 * t, 0.08), acc, 0, H / 2, 0); add(g, box(W - 2 * t, 0.07, 0.08), acc, 0, H / 2, 0); top = 0; break; }
      case 'lamp': add(g, box(0.5, 0.15, 0.5), main, 0, 0.075, 0); add(g, cyl(0.07, 0.08, H - 0.7, 12), main, 0, (H - 0.7) / 2 + 0.15, 0); add(g, box(0.42, 0.08, 0.42), acc, 0, H - 0.52, 0);
        add(g, G(geo, 'klb', () => new THREE.SphereGeometry(0.2, 18, 12)), light, 0, H - 0.3, 0).castShadow = false; add(g, cyl(0.06, 0.24, 0.1, 12), acc, 0, H - 0.06, 0); top = 0; break;
      case 'star': add(g, G(geo, 'kst', () => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, r = i % 2 ? 0.21 : 0.48; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); return extrude(THREE, s, 0.28, 0.04); }), main, 0, 0.52, 0); top = 0; break;
      case 'heart': add(g, G(geo, 'kht', () => { const s = new THREE.Shape(); s.moveTo(0, -0.42); s.bezierCurveTo(-0.15, -0.28, -0.48, -0.08, -0.48, 0.14); s.bezierCurveTo(-0.48, 0.36, -0.22, 0.46, 0, 0.26); s.bezierCurveTo(0.22, 0.46, 0.48, 0.36, 0.48, 0.14); s.bezierCurveTo(0.48, -0.08, 0.15, -0.28, 0, -0.42); return extrude(THREE, s, 0.28, 0.04); }), main, 0, 0.48, 0); top = 0; break;
      case 'hexagon': add(g, cyl(0.52, 0.52, H, 6), main, 0, H / 2, 0); break;
    }
    // styles that add parts: trim (bands in the second color) and studs (bumps on a flat top)
    const V = VARS[q.v][0], kind = S[7];
    if (V === 'trim') {
      if (kind === 'box' && top > 0) { const b = Math.min(0.1, top / 3); add(g, box(W + 0.03, b, Dp + 0.03), acc, 0, top - b / 2, 0); if (top > 0.3) add(g, box(W + 0.03, b, Dp + 0.03), acc, 0, b / 2, 0); }
      else if (S[0] === 'cylinder') { for (const y of [0.06, H - 0.06]) add(g, cyl(W / 2 + 0.02, W / 2 + 0.02, 0.12, 28), acc, 0, y, 0); }
      else if (S[0] === 'sphere') add(g, G(geo, 'ktr', () => new THREE.TorusGeometry(0.5, 0.04, 8, 36)), acc, 0, 0.5, 0).rotation.x = PI / 2;
      else if (S[0] === 'pipe') for (const z of [-Dp / 2 + 0.06, Dp / 2 - 0.06]) add(g, G(geo, 'ktp', () => new THREE.TorusGeometry(0.5, 0.05, 8, 32)), acc, 0, 0.5, z);
      else if (S[0] === 'ring') add(g, G(geo, 'ktrg', () => new THREE.TorusGeometry(0.72, 0.24, 6, 36, PI * 2)), acc, 0, 1, 0).scale.set(1, 1, 0.35);
      else add(g, box(W + 0.04, 0.08, Dp + 0.04), acc, 0, 0.04, 0);
    }
    if (V === 'studs' && flat && top > 0) {
      const nx = Math.max(1, Math.round(W * 2)), nz = Math.max(1, Math.round(Dp * 2)), sg = cyl(0.12, 0.12, 0.09, 14), r0 = S[0] === 'cylinder' ? W / 2 - 0.15 : S[0] === 'hexagon' ? 0.38 : 1e9;
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = -W / 2 + (i + 0.5) * W / nx, z = -Dp / 2 + (j + 0.5) * Dp / nz; if (Math.hypot(x, z) > r0) continue; add(g, sg, acc, x, top + 0.045, z); }
    }
    return g;
  }
  return { N, SHAPES, MATS, PALS, VARS, FAMS, parts, idOf, ok, name, info, def, box, ramp, stairs, find, sort, build, hueOf };
})();
