// Zany Studio player: runs a world made in Zany Studio with the player's avatar (third person).
// Used by the Studio's Test button and copied into every game the Studio sends in.
//   ZanyPlay.TYPES                       the kinds of blocks
//   ZanyPlay.start(THREE, host, world, { look, onWin, onExit }) -> { stop() }
(function () {
  const TYPES = {
    block: { name: 'Block', icon: '🧱', solid: true },
    glass: { name: 'Glass', icon: '🔷', solid: true },
    ice: { name: 'Ice', icon: '🧊', solid: true },
    jump: { name: 'Jump pad', icon: '🦘', solid: true },
    lava: { name: 'Lava', icon: '🔥', solid: true },
    vanish: { name: 'Vanishing', icon: '💨', solid: true },
    move: { name: 'Moving', icon: '↔️', solid: true },
    coin: { name: 'Coin', icon: '🪙', solid: false },
    check: { name: 'Checkpoint', icon: '🚩', solid: true },
    goal: { name: 'Finish', icon: '🏁', solid: true },
    spawn: { name: 'Start', icon: '⭐', solid: true },
    wedge: { name: 'Ramp / roof', icon: '📐', solid: false, group: 'house' },
    wall: { name: 'Wall', icon: '🏠', solid: true, group: 'house' },
    window: { name: 'Window', icon: '🪟', solid: true, group: 'house' },
    door: { name: 'Door', icon: '🚪', solid: false, group: 'house' },
    lamp: { name: 'Lamp', icon: '💡', solid: true, group: 'house' },
    tree: { name: 'Tree', icon: '🌳', solid: true, group: 'garden' },
    flower: { name: 'Flowers', icon: '🌷', solid: false, group: 'garden' },
    bush: { name: 'Bush', icon: '🌿', solid: false, group: 'garden' },
    fence: { name: 'Fence', icon: '🪵', solid: true, group: 'garden' },
    rock: { name: 'Rock', icon: '🪨', solid: true, group: 'garden' },
    zombie: { name: 'Zombie', icon: '🧟', solid: false, group: 'chars' },
    bot: { name: 'Talking bot', icon: '🤖', solid: false, group: 'chars' },
  };
  const GROUPS = [['blocks', 'Blocks'], ['house', 'House'], ['garden', 'Garden'], ['chars', 'Characters']];
  const sayText = t => typeof t === 'string' ? t.replace(/<[^>]*>/g, '').replace(/[^\p{L}\p{N} '!?.,:;()-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 80) : '';
  const SENS_KEY = 'zany.camsens';
  const getSens = () => { try { const v = +localStorage.getItem(SENS_KEY); return v >= 0.2 && v <= 3 ? v : 1; } catch { return 1; } };
  const COLORS = ['#8ee05a', '#2fbf71', '#3fc6d9', '#3b82f6', '#7a4fd0', '#b28bff', '#ff6fae', '#e63946', '#f26b3a', '#ffa15c', '#ffd84d', '#f5e6c8', '#8b5a2b', '#ffffff', '#9aa3b5', '#3a3f4b'];
  const SKIES = { day: ['#8fd3ff', '#e9f7ff'], sunset: ['#ff9a6b', '#ffe1a8'], night: ['#151a3d', '#3b2f6b'] };
  const MAX = 4000, MAXS = 8;
  // Size of a placed thing: [width, height, depth] in blocks (1-8). Characters and coins grow evenly.
  function ext(b) {
    let [sx, sy, sz] = Array.isArray(b[7]) ? b[7] : [1, 1, 1]; const t = b[3];
    if (t === 'zombie' || t === 'bot') sx = sz = sy;
    if (t === 'coin') sx = sy = sz = Math.max(sx, sy, sz);
    const r = (b[5] || 0) % 2, ex = r ? sz : sx, ez = r ? sx : sz;
    return { sx, sy, sz, ex, ey: sy, ez, cx: b[0] + (ex - 1) / 2, cz: b[2] + (ez - 1) / 2, big: sx > 1 || sy > 1 || sz > 1 };
  }
  function clean(w) {
    const o = { v: 1, name: 'My world', sky: 'day', blocks: [] };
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
  function blockMesh(THREE, t, c, cache) {
    const key = t + c; let m = cache[key];
    if (!m) {
      const col = t === 'lava' ? '#ff5a1f' : t === 'jump' ? '#ffd84d' : t === 'check' ? '#2fbf71' : t === 'goal' ? '#ffffff' : t === 'spawn' ? '#3fc6d9' : COLORS[c];
      const o = { color: col, roughness: 0.7 };
      if (t === 'glass') Object.assign(o, { transparent: true, opacity: 0.35, roughness: 0.1 });
      if (t === 'ice') Object.assign(o, { color: '#bfefff', roughness: 0.15, metalness: 0.1 });
      if (t === 'lava') Object.assign(o, { emissive: '#ff3d00', emissiveIntensity: 0.8 });
      if (t === 'coin') Object.assign(o, { color: '#ffd84d', metalness: 0.6, roughness: 0.25, emissive: '#7a5a00', emissiveIntensity: 0.4 });
      if (t === 'vanish') Object.assign(o, { transparent: true, opacity: 0.8 });
      m = cache[key] = new THREE.MeshStandardMaterial(o);
    }
    return m;
  }
  // One mesh (or small group) for a block, centered on its cell. Shared by the Studio editor.
  function wedgeGeo(THREE) {
    const sh = new THREE.Shape(); sh.moveTo(-0.5, -0.5); sh.lineTo(0.5, -0.5); sh.lineTo(0.5, 0.5); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate(0.5, 0, 0); return g;
  }
  const ZLOOK = { body: '#8ee05a', accent: '#2fbf71', trim: '#3a3f4b', eyes: '#e63946', face: 'square', shirt: 'tee', shirtColor: '#3a3f4b', pants: 'long', pantsColor: '#8b5a2b', shoes: 'boots', shoeColor: '#3a3f4b' };
  function charModel(t, c) {
    const Z = window.ZanyAvatar;
    const look = t === 'zombie' ? ZLOOK : { body: COLORS[c], accent: '#ffd84d', trim: '#ffffff', eyes: '#3fc6d9', face: 'happy', hat: 'antenna', hatColor: '#ffd84d' };
    return Z.build(THREE_, look);
  }
  let THREE_ = null;
  function place(me, b) {
    const E = ext(b); me.rotation.y = (b[5] || 0) * Math.PI / 2;
    me.scale.set(E.sx, E.sy, E.sz); me.position.set(E.cx, b[1] + E.ey / 2, E.cz);
    me.userData.block = b; me.userData.base = [E.sx, E.sy, E.sz]; return me;
  }
  function makeBlock(THREE, b, cache, geo) {
    THREE_ = THREE;
    const [x, y, z, t, c] = b, rot = b[5] || 0; let me;
    const M = (col, o) => { const k = 'p' + col + JSON.stringify(o || {}); return cache[k] || (cache[k] = new THREE.MeshStandardMaterial({ color: col, roughness: 0.75, ...(o || {}) })); };
    const part = (parent, g, m, px, py, pz) => { const q = new THREE.Mesh(g, m); q.position.set(px, py, pz); q.castShadow = true; parent.add(q); return q; };
    if (TYPES[t] && TYPES[t].group) {
      me = new THREE.Group();
      if (t === 'wedge') part(me, geo.wedge || (geo.wedge = wedgeGeo(THREE)), blockMesh(THREE, 'block', c, cache), 0, 0, 0);
      if (t === 'wall') part(me, geo.box || (geo.box = new THREE.BoxGeometry(1, 1, 1)), M(COLORS[c], { roughness: 0.9 }), 0, 0, 0);
      if (t === 'window') { part(me, geo.frame || (geo.frame = new THREE.BoxGeometry(1, 1, 0.3)), M(COLORS[c]), 0, 0, 0).scale.set(1, 1, 1); part(me, geo.pane || (geo.pane = new THREE.BoxGeometry(0.7, 0.7, 0.32)), M('#bfefff', { transparent: true, opacity: 0.55, roughness: 0.1 }), 0, 0, 0); }
      if (t === 'door') { part(me, geo.door || (geo.door = new THREE.BoxGeometry(0.9, 1, 0.12)), M(COLORS[c]), 0, 0, -0.44); part(me, geo.knob || (geo.knob = new THREE.SphereGeometry(0.06, 10, 8)), M('#ffd84d', { metalness: 0.6 }), 0.3, 0, -0.37); }
      if (t === 'lamp') { part(me, geo.post || (geo.post = new THREE.CylinderGeometry(0.07, 0.09, 1, 10)), M('#3a3f4b'), 0, 0, 0); part(me, geo.bulb || (geo.bulb = new THREE.SphereGeometry(0.2, 14, 10)), M('#ffe9a0', { emissive: '#ffd84d', emissiveIntensity: 1.2 }), 0, 0.6, 0); }
      if (t === 'tree') { part(me, geo.trunk || (geo.trunk = new THREE.CylinderGeometry(0.16, 0.22, 1, 10)), M('#8b5a2b'), 0, 0, 0); const lv = M(COLORS[c] === '#ffffff' ? '#2fbf71' : COLORS[c]); part(me, geo.leaf || (geo.leaf = new THREE.IcosahedronGeometry(0.85, 1)), lv, 0, 1.2, 0); part(me, geo.leaf2 || (geo.leaf2 = new THREE.IcosahedronGeometry(0.55, 1)), lv, 0.35, 1.8, 0.1); }
      if (t === 'flower') for (const [fx, fz, k] of [[-0.2, -0.15, 0], [0.18, 0.1, 1], [-0.05, 0.25, 2], [0.25, -0.22, 3]]) { part(me, geo.stem || (geo.stem = new THREE.CylinderGeometry(0.02, 0.02, 0.4, 5)), M('#2fbf71'), fx, -0.3, fz); part(me, geo.petal || (geo.petal = new THREE.SphereGeometry(0.09, 10, 8)), M(k % 2 ? COLORS[c] : '#ffd84d'), fx, -0.08, fz); }
      if (t === 'bush') { part(me, geo.bush || (geo.bush = new THREE.IcosahedronGeometry(0.45, 1)), M(COLORS[c] === '#ffffff' ? '#2fbf71' : COLORS[c]), 0, -0.15, 0); part(me, geo.bush2 || (geo.bush2 = new THREE.IcosahedronGeometry(0.3, 1)), M('#2fbf71'), 0.25, -0.2, 0.15); }
      if (t === 'fence') { for (const fx of [-0.4, 0, 0.4]) part(me, geo.picket || (geo.picket = new THREE.BoxGeometry(0.12, 0.9, 0.08)), M(COLORS[c]), fx, -0.05, 0); for (const fy of [-0.2, 0.2]) part(me, geo.rail || (geo.rail = new THREE.BoxGeometry(1, 0.08, 0.06)), M(COLORS[c]), 0, fy, 0.05); }
      if (t === 'rock') { const r = part(me, geo.rock || (geo.rock = new THREE.DodecahedronGeometry(0.55, 0)), M('#9aa3b5', { flatShading: true }), 0, -0.1, 0); r.scale.set(1, 0.75, 0.9); }
      if (t === 'zombie' || t === 'bot') { const ch = charModel(t, c); ch.scale.setScalar(0.74); ch.position.y = -0.5; if (t === 'zombie') for (const a of ['armL', 'armR']) ch.getObjectByName(a).rotation.x = -1.4; me.add(ch); me.userData.char = ch; }
      return place(me, b);
    }
    if (t === 'coin') { me = new THREE.Mesh(geo.coin || (geo.coin = new THREE.CylinderGeometry(0.32, 0.32, 0.08, 20)), blockMesh(THREE, t, c, cache)); me.rotation.x = Math.PI / 2; }
    else {
      me = new THREE.Mesh(geo.box || (geo.box = new THREE.BoxGeometry(1, 1, 1)), blockMesh(THREE, t, c, cache));
      if (t === 'goal') { const pole = new THREE.Mesh(geo.pole || (geo.pole = new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8)), blockMesh(THREE, 'block', 14, cache)); pole.position.y = 1.3; me.add(pole); const fl = new THREE.Mesh(geo.flag || (geo.flag = new THREE.BoxGeometry(0.6, 0.4, 0.04)), blockMesh(THREE, 'block', 7, cache)); fl.position.set(0.32, 1.85, 0); me.add(fl); }
      if (t === 'check') { const f = new THREE.Mesh(geo.flag || (geo.flag = new THREE.BoxGeometry(0.6, 0.4, 0.04)), blockMesh(THREE, 'block', 10, cache)); f.position.set(0, 0.75, 0); f.scale.set(0.6, 0.6, 1); me.add(f); }
      if (t === 'spawn') { const s = new THREE.Mesh(geo.star || (geo.star = new THREE.OctahedronGeometry(0.22)), blockMesh(THREE, 'block', 10, cache)); s.position.y = 0.8; me.add(s); }
      if (t === 'jump') { const s = new THREE.Mesh(geo.pad || (geo.pad = new THREE.CylinderGeometry(0.38, 0.38, 0.1, 20)), blockMesh(THREE, 'block', 7, cache)); s.position.y = 0.55; me.add(s); }
      if (t === 'move') { const s = new THREE.Mesh(geo.arrow || (geo.arrow = new THREE.BoxGeometry(0.7, 0.04, 0.12)), blockMesh(THREE, 'block', 13, cache)); s.position.y = 0.52; me.add(s); }
    }
    me.castShadow = t !== 'glass' && t !== 'coin'; me.receiveShadow = true;
    return place(me, b);
  }
  function lights(THREE, scene, sky) {
    const [a, b] = SKIES[sky] || SKIES.day;
    scene.background = new THREE.Color(a); scene.fog = new THREE.Fog(b, 40, 120);
    scene.add(new THREE.HemisphereLight(0xffffff, sky === 'night' ? 0x302860 : 0x88aa77, sky === 'night' ? 1.0 : 1.7));
    const sun = new THREE.DirectionalLight(sky === 'sunset' ? 0xffd2a0 : 0xffffff, sky === 'night' ? 0.8 : 1.8);
    sun.position.set(20, 40, 15); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, far: 120 });
    scene.add(sun); scene.add(sun.target); return sun;
  }

  function start(THREE, host, worldIn, opts = {}) {
    const W = clean(worldIn), Z = window.ZanyAvatar;
    host.classList.add('zp-host');
    const cv = document.createElement('canvas'); cv.className = 'zp-canvas'; cv.tabIndex = 0; host.append(cv);
    const hud = document.createElement('div'); hud.className = 'zp-hud'; host.append(hud);
    const css = document.createElement('style');
    css.textContent = `.zp-host{position:relative;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none}.zp-canvas{display:block;width:100%;height:100%;outline:0}
.zp-hud{position:absolute;inset:0;pointer-events:none;font:800 18px system-ui,sans-serif;color:#fff;text-shadow:0 2px 3px #0008}
.zp-top{position:absolute;top:10px;left:12px;right:12px;display:flex;gap:14px;align-items:center}.zp-top span{background:#0005;border-radius:99px;padding:4px 12px}
.zp-msg{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);text-align:center;font-size:34px;background:#0007;border-radius:18px;padding:16px 26px;display:none;pointer-events:auto}
.zp-msg button{font:800 18px system-ui;margin:12px 6px 0;border:0;border-radius:99px;padding:10px 20px;background:#ffd84d;color:#17153a;cursor:pointer}
.zp-help{position:absolute;bottom:10px;left:12px;font-size:13px;opacity:.85}
.zp-tools{position:absolute;top:10px;right:12px;display:flex;gap:8px;align-items:flex-start;pointer-events:auto}
.zp-tools button{font:800 15px system-ui;border:0;border-radius:99px;padding:7px 13px;background:#0006;color:#fff;cursor:pointer}
.zp-tools button[aria-pressed=true]{background:#ffd84d;color:#17153a}
.zp-set{position:absolute;top:44px;right:0;background:#17153ae6;border-radius:14px;padding:10px 14px;font-size:14px;white-space:nowrap}.zp-set input{display:block;width:180px;margin-top:6px}
.zp-say{position:absolute;transform:translate(-50%,-100%);background:#fff;color:#17153a;text-shadow:none;font-size:16px;border-radius:14px;padding:7px 12px;max-width:240px;display:none;box-shadow:0 3px 0 #0003}
.zp-joy{position:absolute;left:24px;bottom:24px;width:120px;height:120px;border-radius:50%;background:#fff3;border:3px solid #fff6;pointer-events:auto;display:none}.zp-joy i{position:absolute;left:35px;top:35px;width:50px;height:50px;border-radius:50%;background:#fffa}
.zp-jump{position:absolute;right:28px;bottom:34px;width:86px;height:86px;border-radius:50%;background:#ffd84dcc;border:0;font:900 16px system-ui;color:#17153a;pointer-events:auto;display:none}
@media (pointer:coarse){.zp-joy,.zp-jump{display:block}.zp-help{display:none}}`;
    host.append(css);
    const coinsTotal = W.blocks.filter(b => b[3] === 'coin').length;
    hud.innerHTML = `<div class="zp-top"><span class="zp-name"></span><span class="zp-coins"></span><span class="zp-time"></span></div><div class="zp-msg"></div>
<div class="zp-help">Move: WASD or arrows · Jump: Space · Turn the camera: drag · Shift: shift lock</div>
<div class="zp-tools"><button class="zp-lock" aria-pressed="false" title="Shift lock (Shift)">🔒 Shift lock</button><button class="zp-gear" aria-expanded="false" title="Camera settings">⚙️</button>
<div class="zp-set" hidden><label>Camera sensitivity <b class="zp-sv"></b><input type="range" class="zp-sens" min="0.2" max="3" step="0.1"></label></div></div><div class="zp-joy"><i></i></div><button class="zp-jump">JUMP</button>`;
    hud.querySelector('.zp-name').textContent = W.name;
    const $h = s => hud.querySelector(s);

    const ren = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
    ren.setPixelRatio(Math.min(2, devicePixelRatio || 1)); ren.shadowMap.enabled = true;
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, 0.1, 300);
    const sun = lights(THREE, scene, W.sky);
    const cache = {}, geo = {}, solid = new Map(), specials = [], bigs = [], ramps = [];
    const key = (x, y, z) => x + ',' + y + ',' + z;
    let spawn = [0, 1, 0];
    for (const b of W.blocks) {
      const me = makeBlock(THREE, b, cache, geo); scene.add(me);
      const [x, y, z, t] = b, E = ext(b), s = { b, me, t, x, y, z, E, on: true, timer: 0, ox: E.cx };
      if (t === 'spawn') spawn = [E.cx, y + E.ey, E.cz];
      if (t === 'move' || t === 'coin' || t === 'vanish') specials.push(s);
      if (t === 'wedge') ramps.push(s);
      else if (t !== 'move' && t !== 'coin' && TYPES[t].solid && E.big) {
        const w = t === 'tree' ? Math.max(0.4, E.ex * 0.3) / 2 : null;
        bigs.push({ s, x0: w ? E.cx - w : E.cx - E.ex / 2, x1: w ? E.cx + w : E.cx + E.ex / 2, y0: y, y1: y + E.ey, z0: w ? E.cz - w : E.cz - E.ez / 2, z1: w ? E.cz + w : E.cz + E.ez / 2 });
      } else if (t !== 'move' && t !== 'coin') solid.set(key(x, y, z), s);
    }
    const movers = specials.filter(s => s.t === 'move');
    const chars = [];
    scene.traverse(o => { const b = o.userData && o.userData.block; if (b && (b[3] === 'zombie' || b[3] === 'bot')) { const E = ext(b); chars.push({ b, me: o, t: b[3], k: E.sy, x: E.cx, y: b[1], z: E.cz, hx: E.cx, hz: E.cz, on: true, say: b[6] || '' }); } });
    const bubble = document.createElement('div'); bubble.className = 'zp-say'; hud.append(bubble);
    // player
    const look = Z.normalize(opts.look || Z.local()), av = Z.build(THREE, look); av.scale.setScalar(0.74); scene.add(av);
    const P = { x: spawn[0], y: spawn[1], z: spawn[2], vx: 0, vy: 0, vz: 0, ground: null, face: 0, check: spawn.slice(), coins: 0, t0: performance.now(), won: false, dead: 0 };
    const HW = 0.3, HH = 1.7;
    let yaw = Math.PI, pitch = 0.35, dist = 7, sens = getSens(), lock = false;
    const keys = {}, joy = { x: 0, y: 0 }; let jumpQ = false;
    const kd = e => { if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) setLock(!lock); if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault(); keys[e.code] = true; if (e.code === 'Space') jumpQ = true; };
    const ku = e => { keys[e.code] = false; };
    addEventListener('keydown', kd); addEventListener('keyup', ku);
    let drag = null;
    cv.addEventListener('pointerdown', e => { cv.focus(); drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; cv.setPointerCapture(e.pointerId); });
    const turn = (mx, my) => { yaw -= mx * 0.008 * sens; pitch = Math.max(-0.2, Math.min(1.2, pitch + my * 0.006 * sens)); };
    cv.addEventListener('pointermove', e => { if (lock) return; if (!drag || drag.id !== e.pointerId) return; turn(e.clientX - drag.x, e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; });
    // Shift lock: Shift (or the 🔒 button) locks the mouse; moving it turns the camera and you face where you look
    const mm = e => { if (lock && document.pointerLockElement === cv) turn(e.movementX, e.movementY); };
    document.addEventListener('mousemove', mm);
    const setLock = on => {
      lock = on; lb.setAttribute('aria-pressed', String(on));
      if (on && cv.requestPointerLock && !matchMedia('(pointer:coarse)').matches) { try { const r = cv.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch {} }
      if (!on && document.pointerLockElement === cv) document.exitPointerLock();
    };
    const plc = () => { if (lock && document.pointerLockElement !== cv && !matchMedia('(pointer:coarse)').matches) { lock = false; lb.setAttribute('aria-pressed', 'false'); } };
    document.addEventListener('pointerlockchange', plc);
    cv.addEventListener('pointerup', () => { drag = null; }); cv.addEventListener('pointercancel', () => { drag = null; });
    cv.addEventListener('wheel', e => { e.preventDefault(); dist = Math.max(3, Math.min(16, dist + e.deltaY * 0.01)); }, { passive: false });
    const lb = $h('.zp-lock'), gb = $h('.zp-gear'), sb = $h('.zp-sens'), sv = $h('.zp-sv');
    sb.value = String(sens); sv.textContent = sens.toFixed(1) + '×';
    lb.addEventListener('click', () => setLock(!lock));
    gb.addEventListener('click', () => { const p = $h('.zp-set'); p.hidden = !p.hidden; gb.setAttribute('aria-expanded', String(!p.hidden)); });
    sb.addEventListener('input', () => { sens = +sb.value; sv.textContent = sens.toFixed(1) + '×'; try { localStorage.setItem(SENS_KEY, String(sens)); } catch {} });
    const jb = $h('.zp-jump'), jy = $h('.zp-joy'), knob = jy.querySelector('i');
    jb.addEventListener('pointerdown', e => { e.preventDefault(); jumpQ = true; });
    let jid = null; const jr = 60;
    const jmove = e => { const r = jy.getBoundingClientRect(); let dx = e.clientX - r.left - jr, dy = e.clientY - r.top - jr; const l = Math.hypot(dx, dy); if (l > jr) { dx *= jr / l; dy *= jr / l; } joy.x = dx / jr; joy.y = dy / jr; knob.style.transform = `translate(${dx}px,${dy}px)`; };
    jy.addEventListener('pointerdown', e => { jid = e.pointerId; jy.setPointerCapture(jid); jmove(e); });
    jy.addEventListener('pointermove', e => { if (e.pointerId === jid) jmove(e); });
    const jend = () => { jid = null; joy.x = joy.y = 0; knob.style.transform = ''; };
    jy.addEventListener('pointerup', jend); jy.addEventListener('pointercancel', jend);

    const msg = (html, buttons) => { const m = $h('.zp-msg'); m.innerHTML = html; for (const [t, f] of buttons || []) { const b = document.createElement('button'); b.textContent = t; b.onclick = f; m.append(b); } m.style.display = html ? 'block' : 'none'; };
    const respawn = () => { [P.x, P.y, P.z] = P.check; P.vx = P.vy = P.vz = 0; P.dead = 0.4; };
    const restart = () => { msg(''); P.check = spawn.slice(); respawn(); P.coins = 0; P.won = false; P.t0 = performance.now(); for (const s of specials) { s.on = true; s.me.visible = true; s.timer = 0; } for (const c of chars) { c.on = true; c.me.visible = true; c.x = c.hx; c.z = c.hz; } };

    // a ramp's floor height at (x, z) in its cell, or null
    function rampFloor(x, z, py) {
      let best = null;
      for (const s of ramps) {
        const E = s.E, r = s.b[5] || 0, dx = [0, 1, 0, -1][r], dz = [1, 0, -1, 0][r];
        const ax = x - E.cx, az = z - E.cz, along = ax * dx + az * dz, across = ax * dz - az * dx;
        if (Math.abs(along) > E.sz / 2 || Math.abs(across) > E.sx / 2 + 0.2) continue;
        const h = s.y + Math.max(0, Math.min(1, along / E.sz + 0.5)) * E.sy;
        if (py <= h + 0.05 && py >= h - 0.7 && (best == null || h > best)) best = h;
      }
      return best;
    }
    function blockAt(x, y, z) {
      const s = solid.get(key(x, y, z)); if (s && s.on && TYPES[s.t].solid) return s;
      return null;
    }
    function boxes(x0, y0, z0, x1, y1, z1) {
      const out = [];
      for (let x = Math.floor(x0 - 0.5) + 0; x <= Math.floor(x1 + 0.5); x++)
        for (let y = Math.floor(y0); y <= Math.floor(y1); y++)
          for (let z = Math.floor(z0 - 0.5); z <= Math.floor(z1 + 0.5); z++) { const s = blockAt(x, y, z); if (s) out.push({ s, x0: x - 0.5, x1: x + 0.5, y0: y, y1: y + 1, z0: z - 0.5, z1: z + 0.5 }); }
      for (const s of movers) { const mx = s.me.position.x, E = s.E; out.push({ s, x0: mx - E.ex / 2, x1: mx + E.ex / 2, y0: s.y, y1: s.y + E.ey, z0: E.cz - E.ez / 2, z1: E.cz + E.ez / 2 }); }
      for (const b of bigs) if (b.s.on && b.x1 > x0 && b.x0 < x1 && b.y1 > y0 && b.y0 < y1 && b.z1 > z0 && b.z0 < z1) out.push(b);
      return out;
    }
    const hit = (b, x, y, z) => x + HW > b.x0 && x - HW < b.x1 && y + HH > b.y0 && y < b.y1 && z + HW > b.z0 && z - HW < b.z1;
    // sideways: a block whose top is at (or just under) your feet is floor, not a wall
    // tiny ledges (like the top of a ramp) are stepped onto, not walls
    const stepUp = b => { if (!P.ground || b.y1 - P.y > 0.35 || b.s.t === 'lava') return false; for (let k = 0; k < 2; k++) if (blockAt(Math.round(P.x), b.y1 + k, Math.round(P.z))) return false; P.y = b.y1; return true; };
    const side = (b, x, y, z) => y + 0.05 < b.y1 && hit(b, x, y, z);
    function touch(s, fromTop) {
      if (s.t === 'lava') return respawn();
      if (s.t === 'jump' && fromTop) P.vy = 17;
      if (s.t === 'check' && (P.check[0] !== s.E.cx || P.check[2] !== s.E.cz || P.check[1] !== s.y + s.E.ey)) { P.check = [s.E.cx, s.y + s.E.ey, s.E.cz]; flash('Checkpoint! 🚩'); }
      if (s.t === 'vanish' && s.timer <= 0) s.timer = 0.8;
      if (s.t === 'goal' && !P.won) win();
    }
    let flashT = 0; const flash = t => { $h('.zp-time').dataset.flash = t; flashT = 1.4; };
    function win() {
      P.won = true; const secs = (performance.now() - P.t0) / 1000;
      msg(`🏁 You made it!<br><small>${secs.toFixed(1)} s${coinsTotal ? ` · 🪙 ${P.coins}/${coinsTotal}` : ''}</small><br>`, [['Play again', restart]].concat(opts.onExit ? [['Back to building', () => opts.onExit()]] : []));
      if (opts.onWin) opts.onWin({ secs, coins: P.coins });
    }
    let last = performance.now(), raf = 0, alive = true, t = 0;
    function step(now) {
      if (!alive) return;
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; t += dt;
      const w = host.clientWidth, h = host.clientHeight;
      if (cv.width !== Math.round(w * ren.getPixelRatio()) || cv.height !== Math.round(h * ren.getPixelRatio())) { ren.setSize(w, h, false); cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix(); }
      // specials
      for (const s of specials) {
        if (s.t === 'move') { const nx = s.ox + Math.sin(t * 1.2) * 2; s.dx = nx - s.me.position.x; s.me.position.x = nx; }
        if (s.t === 'coin' && s.on) { s.me.rotation.z += dt * 3; if (Math.abs(P.x - s.E.cx) < s.E.ex / 2 + 0.2 && Math.abs(P.z - s.E.cz) < s.E.ez / 2 + 0.2 && P.y < s.y + s.E.ey && P.y + HH > s.y) { s.on = false; s.me.visible = false; P.coins++; } }
        if (s.t === 'vanish' && s.timer > 0) { s.timer -= dt; s.me.material = s.me.material; { const f = s.on ? 0.85 + 0.15 * Math.max(0, s.timer / 0.8) : 1, B = s.me.userData.base; s.me.scale.set(B[0] * f, B[1] * f, B[2] * f); } if (s.timer <= 0) { if (s.on) { s.on = false; s.me.visible = false; s.timer = -3; } } }
        if (s.t === 'vanish' && !s.on) { s.timer += dt; if (s.timer >= 0) { s.on = true; s.me.visible = true; const B = s.me.userData.base; s.me.scale.set(B[0], B[1], B[2]); s.timer = 0; } }
      }
      if (!P.won) {
        // input relative to the camera
        let ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x;
        let iz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + joy.y;
        const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
        const sy = Math.sin(yaw), cy = Math.cos(yaw);
        const wx = ix * cy + iz * sy, wz = -ix * sy + iz * cy;
        const ice = P.ground && P.ground.t === 'ice', acc = ice ? 4 : P.ground ? 40 : 12, spd = 6.5;
        P.vx += (wx * spd - P.vx) * Math.min(1, acc * dt / spd * 2.5); P.vz += (wz * spd - P.vz) * Math.min(1, acc * dt / spd * 2.5);
        if (lock) P.face = yaw + Math.PI; else if (il > 0.1) P.face = Math.atan2(wx, wz);
        if (jumpQ && P.ground) { P.vy = 10.5; P.ground = null; }
        jumpQ = false;
        P.vy -= 30 * dt; if (P.vy < -40) P.vy = -40;
        if (P.ground && P.ground.t === 'move' && P.ground.dx) P.x += P.ground.dx;
        // move one axis at a time and stop at blocks
        const near = boxes(P.x - 2, P.y - 2, P.z - 2, P.x + 2, P.y + 3, P.z + 2);
        P.x += P.vx * dt; for (const b of near) if (P.vx && side(b, P.x, P.y, P.z) && !stepUp(b)) { P.x = P.vx > 0 ? b.x0 - HW - 1e-4 : b.x1 + HW + 1e-4; P.vx = 0; touch(b.s, false); }
        P.z += P.vz * dt; for (const b of near) if (P.vz && side(b, P.x, P.y, P.z) && !stepUp(b)) { P.z = P.vz > 0 ? b.z0 - HW - 1e-4 : b.z1 + HW + 1e-4; P.vz = 0; touch(b.s, false); }
        P.y += P.vy * dt; P.ground = null;
        for (const b of near) if (hit(b, P.x, P.y, P.z)) {
          if (P.vy <= 0) { P.y = b.y1; P.vy = 0; P.ground = b.s; touch(b.s, true); } else { P.y = b.y0 - HH - 1e-4; P.vy = 0; touch(b.s, false); }
        }
        if (P.vy <= 0 && ramps.length) { const rh = rampFloor(P.x, P.z, P.y); if (rh != null) { P.y = rh; P.vy = 0; P.ground = { t: 'wedge' }; } }
        if (P.y < -25) respawn();
        // zombies chase you; jump on their heads to knock them out. Bots turn to you and talk.
        let talk = null, nd = 3.5;
        for (const c of chars) {
          if (!c.on) continue;
          const dx = P.x - c.x, dz = P.z - c.z, d = Math.hypot(dx, dz), dy = P.y - c.y;
          const g = c.me.userData.char;
          if (c.t === 'zombie') {
            let moving = 0;
            if (d < 12 + 2 * c.k && d > 0.4 && Math.abs(dy) < 3 * c.k) {
              const sp = 2.4 * dt, nx = c.x + dx / d * sp, nz = c.z + dz / d * sp, gx = Math.round(nx), gz = Math.round(nz);
              if (blockAt(gx, c.y - 1, gz) && !blockAt(gx, c.y, gz) && Math.hypot(nx - c.hx, nz - c.hz) < 10) { c.x = nx; c.z = nz; moving = 1; }
              c.me.rotation.y = Math.atan2(dx, dz);
            }
            c.me.position.set(c.x, c.y + c.k / 2, c.z); window.ZanyAvatar.animate(g, t + c.hx, moving * 0.6);
            for (const a of ['armL', 'armR']) g.getObjectByName(a).rotation.x = -1.4;
            if (d < 0.45 + 0.3 * c.k && P.y < c.y + 1.75 * c.k && P.y + HH > c.y) {
              if (P.vy < 0 && P.y > c.y + 1.1 * c.k) { c.on = false; c.me.visible = false; P.vy = 9; flash('Zombie down! 💥'); } else if (P.dead <= 0) respawn();
            }
          } else {
            if (d < 6) { let a = Math.atan2(dx, dz) - c.me.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); c.me.rotation.y += a * Math.min(1, dt * 6); }
            window.ZanyAvatar.animate(g, t + c.hx, 0);
            if (d < nd && Math.abs(dy) < 2.5) { nd = d; talk = c; }
          }
        }
        if (talk) {
          const v = new THREE.Vector3(talk.x, talk.y + 2.4, talk.z).project(cam), r = cv.getBoundingClientRect();
          bubble.textContent = talk.say; bubble.style.display = 'block';
          bubble.style.left = ((v.x + 1) / 2 * r.width) + 'px'; bubble.style.top = ((1 - v.y) / 2 * r.height) + 'px';
        } else bubble.style.display = 'none';
      }
      // avatar
      av.position.set(P.x, P.y, P.z);
      let d = P.face - av.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); av.rotation.y += d * Math.min(1, dt * 12);
      Z.animate(av, t, Math.min(1, Math.hypot(P.vx, P.vz) / 6.5));
      if (P.dead > 0) { P.dead -= dt; av.visible = Math.floor(P.dead * 20) % 2 === 0; } else av.visible = true;
      // camera follows behind
      const sh = lock ? 0.9 : 0, tx = P.x - Math.cos(yaw) * sh, ty = P.y + 1.4, tz = P.z + Math.sin(yaw) * sh;
      const cx = tx + Math.sin(yaw) * Math.cos(pitch) * dist, cyy = ty + Math.sin(pitch) * dist, cz = tz + Math.cos(yaw) * Math.cos(pitch) * dist;
      cam.position.lerp(new THREE.Vector3(cx, cyy, cz), Math.min(1, dt * 10)); cam.lookAt(tx, ty, tz);
      sun.position.set(P.x + 20, P.y + 40, P.z + 15); sun.target.position.set(P.x, P.y, P.z);
      // hud
      $h('.zp-coins').textContent = coinsTotal ? `🪙 ${P.coins}/${coinsTotal}` : '';
      $h('.zp-coins').style.display = coinsTotal ? '' : 'none';
      if (flashT > 0) { flashT -= dt; $h('.zp-time').textContent = $h('.zp-time').dataset.flash; }
      else $h('.zp-time').textContent = P.won ? '' : `⏱ ${((performance.now() - P.t0) / 1000).toFixed(0)} s`;
      ren.render(scene, cam); raf = requestAnimationFrame(step);
    }
    cam.position.set(P.x, P.y + 4, P.z + 8);
    raf = requestAnimationFrame(step); setTimeout(() => cv.focus(), 50);
    return {
      stop() { alive = false; cancelAnimationFrame(raf); removeEventListener('keydown', kd); removeEventListener('keyup', ku); document.removeEventListener('mousemove', mm); document.removeEventListener('pointerlockchange', plc); if (document.pointerLockElement === cv) document.exitPointerLock(); ren.dispose(); host.replaceChildren(); host.classList.remove('zp-host'); },
      state: () => ({ x: P.x, y: P.y, z: P.z, coins: P.coins, won: P.won, ground: !!P.ground }),
      lock: on => { if (on !== undefined) setLock(on); return { lock, sens, face: P.face, yaw }; },
      chars: () => chars.map(c => ({ t: c.t, on: c.on, x: +c.x.toFixed(2), z: +c.z.toFixed(2) })),
      press: (code, on) => { keys[code] = on; if (code === 'Space' && on) jumpQ = true; },
    };
  }
  window.ZanyPlay = { ext, MAXS, GROUPS, sayText, TYPES, COLORS, SKIES, MAX, clean, makeBlock, lights, start };
})();
