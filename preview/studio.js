// Zany Studio: make many 3D games (projects), each from a game type's template; build with blocks and things,
// tune weapons and balance, test as your avatar, play together with friends, send a game in for review.
// Loaded by app.js when #/studio opens. Needs avatar.js and studio-play.js.
window.ZanyStudio = (function () {
  const LKEY = 'zany.studio', SLUG = 'zany-studio', MAXW = 24;
  const P = () => window.ZanyPlay, $ = s => document.querySelector(s);
  let THREE, ren, scene, cam, raf = 0, ghost, ground, meshes = new Map(), cache = {}, geo = {};
  let st = { tool: 'build', type: 'block', color: 0, rot: 0, size: [1, 1, 1], open: { blocks: true } }, world = null, worlds = [], undo = [], redo = [], view = { yaw: 0.8, pitch: 0.75, dist: 22, tx: 0, ty: 0, tz: 0 };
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
      } catch {}
    }
    list.sort((a, b) => b.updated - a.updated);
    worlds = list.slice(0, MAXW);
  }
  async function persist(quiet) {
    writeLocal(); dirty = false;
    if (ctx.signedIn()) { try { await ctx.ACC.writeSave(SLUG, { worlds }); } catch { if (!quiet) ctx.toast('Saved on this computer. Couldn’t reach your account, so try Save again later.'); return; } }
    if (!quiet) ctx.toast(ctx.signedIn() ? 'Saved to your account! 💾' : 'Saved on this computer. Sign in to keep it everywhere. 💾');
  }
  async function save(quiet) {
    world.updated = Date.now();
    const i = worlds.findIndex(w => w.id === world.id); if (i >= 0) worlds[i] = world; else worlds.unshift(world);
    await persist(quiet);
  }

  // ---------- 3D editor ----------
  async function stage() {
    THREE = THREE || await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
    if (ren) return;
    const cv = $('#st-canvas');
    ren = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
    ren.setPixelRatio(Math.min(2, devicePixelRatio || 1)); ren.shadowMap.enabled = true;
    cam = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    let down = null, moved = false;
    const pick = e => {
      const r = cv.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, cam);
      const hits = ray.intersectObjects([...meshes.values(), ground], true);
      if (!hits.length) return null;
      let o = hits[0].object; while (o && !o.userData.block && o !== ground) o = o.parent;
      const pt = hits[0].point;
      if (o === ground) return { place: [Math.round(pt.x), 0, Math.round(pt.z)], on: null };
      const b = o.userData.block, n = hits[0].face ? hits[0].face.normal.clone().transformDirection(hits[0].object.matrixWorld) : new THREE.Vector3(0, 1, 0);
      const ax = Math.abs(n.x) > 0.5 ? Math.sign(n.x) : 0, ay = Math.abs(n.y) > 0.5 ? Math.sign(n.y) : 0, az = Math.abs(n.z) > 0.5 ? Math.sign(n.z) : 0;
      // the space just outside the face you clicked (works for big things too)
      return { place: [Math.round(pt.x + ax * 0.5), Math.max(0, Math.floor(pt.y + ay * 0.5 + 1e-4)), Math.round(pt.z + az * 0.5)], on: b };
    };
    cv.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, id: e.pointerId, b: e.button }; moved = false; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => {
      if (down && down.id === e.pointerId) {
        const dx = e.clientX - down.x, dy = e.clientY - down.y;
        if (!moved && Math.hypot(dx, dy) > 6) moved = true;
        if (moved) { view.yaw -= dx * 0.008; view.pitch = Math.max(0.12, Math.min(1.45, view.pitch + dy * 0.006)); down.x = e.clientX; down.y = e.clientY; }
        return;
      }
      showGhost(pick(e));
    });
    cv.addEventListener('pointerup', e => { if (down && !moved) act(pick(e), e.button === 2); down = null; });
    cv.addEventListener('pointerleave', () => { if (ghost) ghost.visible = false; });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('wheel', e => { e.preventDefault(); view.dist = Math.max(6, Math.min(90, view.dist * (1 + e.deltaY * 0.001))); }, { passive: false });
    addEventListener('keydown', e => {
      if ($('#v-studio').hidden || $('#st-edit').hidden || player || /INPUT|SELECT|TEXTAREA/.test((e.target && e.target.tagName) || '') || document.querySelector('dialog[open]')) return;
      const m = 1, s = Math.sin(view.yaw), c = Math.cos(view.yaw);
      if (e.code === 'KeyW' || e.code === 'ArrowUp') { view.tx -= s * m; view.tz -= c * m; }
      else if (e.code === 'KeyS' || e.code === 'ArrowDown') { view.tx += s * m; view.tz += c * m; }
      else if (e.code === 'KeyA' || e.code === 'ArrowLeft') { view.tx -= c * m; view.tz += s * m; }
      else if (e.code === 'KeyD' || e.code === 'ArrowRight') { view.tx += c * m; view.tz -= s * m; }
      else if (e.code === 'KeyR') { st.rot = (st.rot + 1) % 4; tools(); }
      else if (e.code === 'KeyQ') view.ty = Math.max(0, view.ty - 1); else if (e.code === 'KeyE') view.ty += 1;
      else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); e.shiftKey ? doRedo() : doUndo(); }
      else return;
      e.preventDefault();
    });
  }
  function resetScene() {
    scene = new THREE.Scene(); meshes = new Map(); P().useGame(world.game);
    P().lights(THREE, scene, world.sky);
    const g = new THREE.PlaneGeometry(400, 400); g.rotateX(-Math.PI / 2);
    ground = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: world.sky === 'night' ? '#2b2950' : '#dfe9d6', roughness: 1 }));
    ground.position.y = -0.001; ground.receiveShadow = true; scene.add(ground);
    const grid = new THREE.GridHelper(80, 80, 0x99a, 0xbbc); grid.position.set(0.5, 0.002, 0.5); grid.material.transparent = true; grid.material.opacity = 0.35; scene.add(grid);
    ghost = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.02, 1.02), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false }));
    ghost.visible = false; scene.add(ghost);
    for (const b of world.blocks) addMesh(b);
  }
  function addMesh(b) { const me = P().makeBlock(THREE, b, cache, geo); scene.add(me); meshes.set(key(b[0], b[1], b[2]), me); }
  function delMesh(x, y, z) { const k = key(x, y, z), me = meshes.get(k); if (me) { scene.remove(me); meshes.delete(k); } }
  function showGhost(p) {
    if (!ghost) return; if (!p) { ghost.visible = false; return; }
    const build = st.tool === 'build', c = build ? p.place : p.on;
    if (!c) { ghost.visible = false; return; }
    const b = build ? [c[0], c[1], c[2], st.type, 0, st.rot, null, st.size] : st.tool === 'size' ? [c[0], c[1], c[2], c[3], 0, c[5] || 0, null, st.size] : c, E = P().ext(b);
    ghost.visible = true; ghost.position.set(E.cx, b[1] + E.ey / 2, E.cz); ghost.rotation.y = (b[5] || 0) * Math.PI / 2; ghost.scale.set(E.sx, E.sy, E.sz);
    ghost.material.color.set(st.tool === 'erase' ? '#ff4d4d' : st.tool === 'paint' ? P().COLORS[st.color] : st.tool === 'size' ? '#ffd84d' : '#ffffff');
  }
  const find = (x, y, z) => world.blocks.findIndex(b => b[0] === x && b[1] === y && b[2] === z);
  function change(fn) { const before = JSON.stringify(world.blocks); if (fn() === false) return; undo.push(before); if (undo.length > 60) undo.shift(); redo = []; dirty = true; count(); }
  let botSay = 'Hi! Good luck!';
  async function act(p, right) {
    if (!p) return;
    const tool = right ? 'erase' : st.tool;
    if (tool === 'build' && st.type === 'bot' && !ctx.quiet) {
      const v = await ctx.askText('What does this bot say? (up to 80 letters)', botSay, 'Place bot');
      if (v == null) return; botSay = P().sayText(v) || 'Hi!';
    }
    if (tool === 'build') {
      const [x, y, z] = p.place; if (find(x, y, z) >= 0) return;
      if (world.blocks.length >= P().MAX) { ctx.toast(`A world can have up to ${P().MAX} things.`); return; }
      change(() => {
        if (st.type === 'spawn') { const i = world.blocks.findIndex(b => b[3] === 'spawn'); if (i >= 0) { const o = world.blocks[i]; world.blocks.splice(i, 1); delMesh(o[0], o[1], o[2]); } }
        const b = P().clean({ blocks: [[x, y, z, st.type, st.color, st.rot, st.type === 'bot' ? botSay : null, st.size]] }).blocks[0]; world.blocks.push(b); addMesh(b);
      });
    } else if (p.on) {
      const [x, y, z] = p.on, i = find(x, y, z); if (i < 0) return;
      change(() => {
        if (tool === 'erase') { world.blocks.splice(i, 1); delMesh(x, y, z); }
        else if (tool === 'size') { const o = world.blocks[i], nb = P().clean({ blocks: [[...o.slice(0, 6), o[6] == null ? null : o[6], st.size]] }).blocks[0]; if (JSON.stringify(nb) === JSON.stringify(o)) return false; world.blocks[i] = nb; delMesh(x, y, z); addMesh(nb); }
        else { if (world.blocks[i][4] === st.color) return false; const nb = world.blocks[i].slice(); nb[4] = st.color; world.blocks[i] = nb; delMesh(x, y, z); addMesh(nb); }
      });
    }
  }
  function reload(blocks) { world.blocks = blocks; for (const k of [...meshes.keys()]) scene.remove(meshes.get(k)); meshes.clear(); for (const b of world.blocks) addMesh(b); dirty = true; count(); }
  function doUndo() { if (!undo.length) return; redo.push(JSON.stringify(world.blocks)); reload(JSON.parse(undo.pop())); }
  function doRedo() { if (!redo.length) return; undo.push(JSON.stringify(world.blocks)); reload(JSON.parse(redo.pop())); }
  function count() { $('#st-count').textContent = `${world.blocks.length} things`; }
  function loop() {
    cancelAnimationFrame(raf);
    const step = () => {
      if ($('#v-studio').hidden) { raf = 0; return; }
      if (!player && !$('#st-edit').hidden) {
        const cv = ren.domElement, w = cv.clientWidth, h = cv.clientHeight;
        if (cv.width !== Math.round(w * ren.getPixelRatio()) || cv.height !== Math.round(h * ren.getPixelRatio())) { ren.setSize(w, h, false); cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix(); }
        const { yaw, pitch, dist, tx, ty, tz } = view;
        cam.position.set(tx + Math.sin(yaw) * Math.cos(pitch) * dist, ty + Math.sin(pitch) * dist, tz + Math.cos(yaw) * Math.cos(pitch) * dist); cam.lookAt(tx, ty, tz);
        ren.render(scene, cam);
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  // ---------- panels ----------
  const h = (...a) => ctx.h(...a);
  function tools() {
    const T = P().TYPES;
    $('#st-tools').replaceChildren(...[['build', '🧱 Build'], ['paint', '🎨 Paint'], ['size', '📏 Resize'], ['erase', '🧽 Erase']].map(([k, t]) => h('button', { class: 'chip', 'aria-pressed': String(st.tool === k), onclick: () => { st.tool = k; tools(); } }, t)));
    const btn = k => h('button', { class: 'st-type', 'aria-pressed': String(st.type === k && st.tool === 'build'), title: T[k].name, onclick: () => { st.type = k; st.tool = 'build'; tools(); } }, h('span', { 'aria-hidden': 'true', text: T[k].icon }), h('small', { text: T[k].name }));
    $('#st-types').replaceChildren(...P().GROUPS.map(([g, gn]) => {
      const d = h('details', { class: 'st-grp' }, h('summary', { text: gn }), h('div', { class: 'st-grid' }, ...Object.keys(T).filter(k => (T[k].group || 'blocks') === g).map(btn)));
      d.open = !!st.open[g] || (T[st.type].group || 'blocks') === g; d.addEventListener('toggle', () => { st.open[g] = d.open; }); return d;
    }));
    $('#st-rot').textContent = '↻ Turn ' + ['⬆', '➡', '⬇', '⬅'][st.rot];
    const stepper = (i, label) => h('div', { class: 'st-step' }, h('span', { text: label }),
      h('button', { class: 'btn ghost small', 'aria-label': label + ' smaller', onclick: () => { st.size[i] = Math.max(1, st.size[i] - 1); tools(); } }, '−'),
      h('b', { text: String(st.size[i]) }),
      h('button', { class: 'btn ghost small', 'aria-label': label + ' bigger', onclick: () => { st.size[i] = Math.min(P().MAXS, st.size[i] + 1); tools(); } }, '+'));
    $('#st-size').replaceChildren(h('h3', { class: 'av-h', text: 'Size' }), stepper(0, '↔ Wide'), stepper(1, '↕ Tall'), stepper(2, '⤢ Deep'),
      h('div', { class: 'st-step' }, h('button', { class: 'chip', onclick: () => { st.size = [1, 1, 1]; tools(); } }, '1×1×1'), h('button', { class: 'chip', onclick: () => { const m = Math.min(P().MAXS, Math.max(...st.size) + 1); st.size = [m, m, m]; tools(); } }, 'Bigger all'), h('button', { class: 'chip', 'aria-pressed': String(st.tool === 'size'), onclick: () => { st.tool = 'size'; tools(); } }, '📏 Use on a thing')));
    $('#st-colors').replaceChildren(...P().COLORS.map((c, i) => h('button', { class: 'av-dot', style: 'background:' + c, 'aria-label': 'Color ' + c, 'aria-pressed': String(st.color === i), onclick: () => { st.color = i; if (st.tool === 'erase') st.tool = 'build'; tools(); } })));
    $('#st-sky').replaceChildren(...Object.keys(P().SKIES).map(k => h('button', { class: 'chip', 'aria-pressed': String(world.sky === k), onclick: () => { world.sky = k; dirty = true; resetScene(); tools(); } }, { day: '☀️ Day', sunset: '🌅 Sunset', night: '🌙 Night' }[k])));
    const GT = P().GAME_TYPES[world.game.type]; $('#st-gtype').textContent = `${GT.icon} ${GT.name}`;
  }
  function open(w) {
    world = w; undo = []; redo = []; dirty = false; view = { yaw: 0.8, pitch: 0.75, dist: 26, tx: 0, ty: 0, tz: 4 };
    const sp = w.blocks.find(b => b[3] === 'spawn'); if (sp) { view.tx = sp[0]; view.tz = sp[2] + 4; }
    $('#st-home').hidden = true; $('#st-edit').hidden = false; $('#st-name').value = world.name;
    resetScene(); tools(); count();
  }

  // ---------- my games (projects) ----------
  function home() {
    stopTest(); $('#st-edit').hidden = true; $('#st-home').hidden = false;
    const G = P().GAME_TYPES, d = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    $('#st-cards').replaceChildren(
      h('button', { class: 'st-card st-new', onclick: newGame }, h('span', { class: 'st-big', text: '＋' }), h('b', { text: 'New game' }), h('small', { text: worlds.length >= MAXW ? `Up to ${MAXW} games. Delete one first.` : 'Describe it, or pick a template' })),
      ...worlds.map(w => { const g = G[w.game.type]; return h('div', { class: 'st-card' },
        h('span', { class: 'st-big', text: g.icon }), h('b', { text: w.name }), h('small', { text: `${g.name} · ${w.blocks.length} things · ${d(w.updated || Date.now())}` }),
        h('div', { class: 'st-card-acts' },
          h('button', { class: 'btn primary small', onclick: () => open(w) }, '✏️ Build'),
          h('button', { class: 'btn ghost small', onclick: () => { open(w); test(); } }, '▶ Play'),
          h('button', { class: 'btn ghost small', title: 'Make a copy', onclick: () => copyGame(w) }, '⧉'),
          h('button', { class: 'btn ghost small', title: 'Delete', onclick: () => delGame(w) }, '🗑'))); }));
    $('#st-where').textContent = ctx.signedIn() ? 'Your games save to your account.' : 'Your games save on this computer. Sign in to keep them everywhere.';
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
        const b = dl.querySelector('#st-make'); b.disabled = true; b.textContent = '🤖 Thinking…';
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
    const dl = h('dialog', { class: 'confirm st-pick' }, h('h3', { text: '✨ Describe your game' }),
      h('label', { class: 'sr', for: 'st-desc', text: 'Describe your game' }), ta,
      h('p', { class: 'note', text: ctx.signedIn() ? 'Google’s AI reads your words to plan the game. Don’t write names or anything about real people.' : 'Sign in to let the AI plan it. Without signing in, it’s made the quick way.' }),
      h('div', { class: 'chips st-ex' }, ...Z.EXAMPLES.slice(0, 4).map(e => h('button', { class: 'chip', type: 'button', onclick: () => { ta.value = e; ta.focus(); } }, e))),
      h('div', { class: 'si-actions' }, h('button', { class: 'btn primary', id: 'st-make', onclick: make }, '✨ Make my game')),
      h('h3', { text: 'Or start from a template' }),
      h('div', { class: 'st-pick-grid' }, ...Object.keys(G).map(k => h('button', { class: 'st-card', onclick: async () => {
        dl.close(); const w = fromTemplate(k, `My ${G[k].name.toLowerCase()} ${worlds.filter(x => x.game.type === k).length + 1}`);
        worlds.unshift(w); await persist(true); open(w);
      } }, h('span', { class: 'st-big', text: G[k].icon }), h('b', { text: G[k].name }), h('small', { text: G[k].blurb })))),
      h('div', { class: 'si-actions' }, h('button', { class: 'btn ghost', onclick: () => dl.close() }, 'Cancel')));
    dl.addEventListener('close', () => setTimeout(() => dl.remove(), 0)); document.body.append(dl); dl.showModal();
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
      const sc = new THREE.Scene(); P().lights(THREE, sc, 'day'); sc.background = null;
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
        rows.push(h('h4', { text: 'Game type' }), chips(Object.keys(G), g.type, k => { g.type = k; }, k => `${G[k].icon} ${G[k].name}`), h('p', { class: 'note', text: G[g.type].blurb }));
        if (combat()) rows.push(h('h4', { text: 'Weapon' }), chips(Object.keys(P().WEAPONS), g.weapon, k => { g.weapon = k; }, k => P().WEAPONS[k]));
        rows.push(h('h4', { text: 'Balance' }));
        const show = ['speed', 'jump'].concat(combat() ? ['hp', 'dmg', 'rate', 'range', 'ehp', 'edmg', 'espeed'] : []).concat(g.type === 'action' ? ['waves'] : []);
        for (const k of show) {
          const [, lo, hi] = P().KNOBS[k], v = h('b', { text: String(g[k]) });
          const r = h('input', { type: 'range', min: String(lo), max: String(hi), step: '1', 'aria-label': KN[k] }); r.value = String(g[k]);
          r.addEventListener('input', () => { g[k] = +r.value; v.textContent = r.value; });
          rows.push(h('label', { class: 'st-knob' }, h('span', { text: KN[k] }), r, v));
        }
        rows.push(h('button', { class: 'chip', onclick: () => { const d = P().cleanGame(null), t = TEMPLATES[g.type]().game; for (const k in P().KNOBS) g[k] = k in t ? t[k] : d[k]; draw(); } }, '↺ Normal balance'));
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
      world.game = P().cleanGame(g); dirty = true; resetScene(); tools(); setTimeout(() => dl.remove(), 0);
    });
    document.body.append(dl); dl.showModal(); draw();
  }

  // ---------- test, play with friends, send in ----------
  function canPlay() { if (!world.blocks.some(b => b[3] === 'spawn')) { ctx.toast('Add a ⭐ Start block first.'); return false; } return true; }
  function test() {
    if (!canPlay()) return;
    $('#st-play').hidden = false; $('#st-edit').hidden = true; $('#st-home').hidden = true; $('#st-room').textContent = 'Testing with your avatar.';
    player = P().start(THREE, $('#st-play-stage'), world, { look: window.ZanyAvatar.local(), onExit: stopTest });
  }
  function stopTest() {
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
    player = P().start(THREE, $('#st-play-stage'), world, { look: window.ZanyAvatar.local(), onExit: stopTest });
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
    const [a, p] = await Promise.all([get('avatar.js'), get('studio-play.js')]);
    const W = P().clean(world), json = JSON.stringify(W).replace(/</g, '\\u003c');
    const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(W.name)}</title>
<!-- Made with Zany Studio on zanycade.com -->
<style>html,body{margin:0;height:100%;background:#8fd3ff;overflow:hidden}#game{position:fixed;inset:0}</style></head>
<body><div id="game"></div>
<script>${a.replace(/<\/script/gi, '<\\/script')}</script>
<script>${p.replace(/<\/script/gi, '<\\/script')}</script>
<script type="module">
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
const WORLD = ${json};
ZanyPlay.start(THREE, document.getElementById('game'), WORLD, { look: window.ZANY_AVATAR || ZanyAvatar.local() });
</script></body></html>`;
  }
  function readyToSend() {
    const t = world.game.type, has = k => world.blocks.some(b => b[3] === k);
    if (!has('spawn')) return 'A game needs a ⭐ Start.';
    if ((t === 'obby' || t === 'adventure' || t === 'race') && !has('goal')) return 'This game needs a 🏁 Finish.';
    if (t === 'race' && !has('check')) return 'A race needs at least one 🚩 Checkpoint.';
    if (t === 'fight' && !world.blocks.some(b => b[3] === 'zombie' || b[3] === 'fighter')) return 'A fighting game needs fighters or zombies.';
    if (t === 'action' && !world.blocks.some(b => b[3] === 'spawner' || b[3] === 'zombie' || b[3] === 'fighter')) return 'An action game needs 🌀 enemy portals or enemies.';
    return '';
  }
  async function publish() {
    const why = readyToSend(); if (why) { ctx.toast(why); return; }
    await save(true);
    ctx.handOff({ title: world.name, html: await gameHtml() });
  }

  async function show(c) {
    ctx = c;
    $('#st-hint').textContent = 'Click to place · Drag to turn · Scroll to zoom · Right-click or 🧽 to erase · R to turn · WASD to move around · Q/E down/up';
    await load(); await stage(); loop(); home();
  }
  function hide() { stopTest(); }
  let wired = false;
  function wire() {
    if (wired) return; wired = true;
    $('#st-homebtn').addEventListener('click', async () => { if (dirty) await save(true); home(); });
    $('#st-name').addEventListener('change', e => { world.name = P().clean({ name: e.target.value }).name; e.target.value = world.name; dirty = true; });
    $('#st-save').addEventListener('click', () => save());
    $('#st-test').addEventListener('click', test);
    $('#st-gset').addEventListener('click', settings);
    $('#st-friends').addEventListener('click', hostRoom);
    $('#st-join').addEventListener('submit', e => { e.preventDefault(); joinRoom($('#st-code').value); });
    $('#st-stop').addEventListener('click', () => { const joined = net && !net.host; stopTest(); if (joined || !world) home(); });
    $('#st-rot').addEventListener('click', () => { st.rot = (st.rot + 1) % 4; tools(); });
    $('#st-undo').addEventListener('click', doUndo); $('#st-redo').addEventListener('click', doRedo);
    $('#st-zin').addEventListener('click', () => { view.dist = Math.max(6, view.dist * 0.8); });
    $('#st-zout').addEventListener('click', () => { view.dist = Math.min(90, view.dist * 1.25); });
    $('#st-publish').addEventListener('click', publish);
    addEventListener('beforeunload', e => { if (dirty && !$('#v-studio').hidden) { e.preventDefault(); e.returnValue = ''; } });
  }
  return { show: c => { wire(); return show(c); }, hide, _state: () => ({ world, worlds, st, player, net }), _act: (p, r) => act(p, r), _html: () => gameHtml(), _open: i => open(worlds[i]), _new: async t => { const w = fromTemplate(t, 'QA ' + t); worlds.unshift(w); await persist(true); open(w); return w; }, TEMPLATES };
})();
