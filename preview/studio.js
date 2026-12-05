// Zany Studio: build a 3D obstacle world with blocks, test it with your avatar, send it in as a game.
// Loaded by app.js when #/studio opens. Needs avatar.js and studio-play.js.
window.ZanyStudio = (function () {
  const LKEY = 'zany.studio', SLUG = 'zany-studio', MAXW = 8;
  const P = () => window.ZanyPlay, $ = s => document.querySelector(s);
  let THREE, ren, scene, cam, raf = 0, ghost, ground, meshes = new Map(), cache = {}, geo = {}, sunObj, hemi;
  let st = { tool: 'build', type: 'block', color: 0, rot: 0, size: [1, 1, 1] }, world = null, worlds = [], undo = [], redo = [], view = { yaw: 0.8, pitch: 0.75, dist: 22, tx: 0, ty: 0, tz: 0 };
  let player = null, ctx = null, dirty = false;
  const key = (x, y, z) => x + ',' + y + ',' + z;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  function starter(name) {
    const b = [];
    for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) b.push([x, 0, z, 'block', 0]);
    b.push([0, 1, 0, 'spawn', 0]);
    b.push([-2, 1, -2, 'bot', 5, 1, 'Hi! Jump up the steps to the flag!'], [2, 1, -2, 'tree', 1, 0], [1, 1, -2, 'flower', 6, 0], [-2, 1, 2, 'bush', 1, 0]);
    // four wide steps up, a coin, then the finish
    for (let i = 0; i < 4; i++) for (let x = -1; x <= 1; x++) for (const z of [3 + i * 3, 4 + i * 3]) b.push([x, 1 + i, z, 'block', 3 + i]);
    b.push([0, 5, 13, 'coin', 0]);
    for (let x = -1; x <= 1; x++) for (let z = 15; z <= 17; z++) b.push([x, 5, z, 'block', 10]);
    b.push([0, 6, 17, 'goal', 0]);
    return { id: uid(), updated: Date.now(), v: 1, name: name || 'My world', sky: 'day', blocks: b };
  }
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
    worlds = list.slice(0, MAXW); if (!worlds.length) worlds = [starter()];
  }
  async function save(quiet) {
    world.updated = Date.now();
    const i = worlds.findIndex(w => w.id === world.id); if (i >= 0) worlds[i] = world; else worlds.unshift(world);
    writeLocal(); dirty = false;
    if (ctx.signedIn()) { try { await ctx.ACC.writeSave(SLUG, { worlds }); } catch { if (!quiet) ctx.toast('Saved on this computer. Couldn’t reach your account, so try Save again later.'); return; } }
    if (!quiet) ctx.toast(ctx.signedIn() ? 'Saved to your account! 💾' : 'Saved on this computer. Sign in to keep it everywhere. 💾');
    worldMenu();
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
      // the cell just outside the face you clicked (works for big things too)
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
    cv.addEventListener('wheel', e => { e.preventDefault(); view.dist = Math.max(6, Math.min(70, view.dist * (1 + e.deltaY * 0.001))); }, { passive: false });
    addEventListener('keydown', e => {
      if ($('#v-studio').hidden || player || /INPUT|SELECT|TEXTAREA/.test((e.target && e.target.tagName) || '')) return;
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
    scene = new THREE.Scene(); meshes = new Map();
    sunObj = P().lights(THREE, scene, world.sky);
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
      if (world.blocks.length >= P().MAX) { ctx.toast(`A world can have up to ${P().MAX} blocks.`); return; }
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
  function reload(blocks) { world.blocks = blocks; for (const k of [...meshes.keys()]) { scene.remove(meshes.get(k)); } meshes.clear(); for (const b of world.blocks) addMesh(b); dirty = true; count(); }
  function doUndo() { if (!undo.length) return; redo.push(JSON.stringify(world.blocks)); reload(JSON.parse(undo.pop())); }
  function doRedo() { if (!redo.length) return; undo.push(JSON.stringify(world.blocks)); reload(JSON.parse(redo.pop())); }
  function count() { $('#st-count').textContent = `${world.blocks.length} blocks`; }
  function loop() {
    cancelAnimationFrame(raf);
    const step = () => {
      if ($('#v-studio').hidden) { raf = 0; return; }
      if (!player) {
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
    $('#st-types').replaceChildren(...P().GROUPS.flatMap(([g, gn]) => [h('h4', { class: 'st-group', text: gn }), ...Object.keys(T).filter(k => (T[k].group || 'blocks') === g).map(btn)]));
    $('#st-rot').textContent = '↻ Turn ' + ['⬆', '➡', '⬇', '⬅'][st.rot];
    const stepper = (i, label) => h('div', { class: 'st-step' }, h('span', { text: label }),
      h('button', { class: 'btn ghost small', 'aria-label': label + ' smaller', onclick: () => { st.size[i] = Math.max(1, st.size[i] - 1); tools(); } }, '−'),
      h('b', { text: String(st.size[i]) }),
      h('button', { class: 'btn ghost small', 'aria-label': label + ' bigger', onclick: () => { st.size[i] = Math.min(P().MAXS, st.size[i] + 1); tools(); } }, '+'));
    $('#st-size').replaceChildren(h('h3', { class: 'av-h', text: 'Size' }), stepper(0, '↔ Wide'), stepper(1, '↕ Tall'), stepper(2, '⤢ Deep'),
      h('div', { class: 'st-step' }, h('button', { class: 'chip', onclick: () => { st.size = [1, 1, 1]; tools(); } }, '1×1×1'), h('button', { class: 'chip', onclick: () => { const m = Math.min(P().MAXS, Math.max(...st.size) + 1); st.size = [m, m, m]; tools(); } }, 'Bigger all'), h('button', { class: 'chip', 'aria-pressed': String(st.tool === 'size'), onclick: () => { st.tool = 'size'; tools(); } }, '📏 Use on a thing')));
    $('#st-colors').replaceChildren(...P().COLORS.map((c, i) => h('button', { class: 'av-dot', style: 'background:' + c, 'aria-label': 'Color ' + c, 'aria-pressed': String(st.color === i), onclick: () => { st.color = i; if (st.tool === 'erase') st.tool = 'build'; tools(); } })));
    $('#st-sky').replaceChildren(...Object.keys(P().SKIES).map(k => h('button', { class: 'chip', 'aria-pressed': String(world.sky === k), onclick: () => { world.sky = k; dirty = true; resetScene(); tools(); } }, { day: '☀️ Day', sunset: '🌅 Sunset', night: '🌙 Night' }[k])));
  }
  function worldMenu() {
    const s = $('#st-world');
    s.replaceChildren(...worlds.map(w => h('option', { value: w.id, text: w.name })), ...(worlds.length < MAXW ? [h('option', { value: '__new', text: '+ New world' })] : []));
    s.value = world.id; $('#st-name').value = world.name;
  }
  function open(w) { world = w; undo = []; redo = []; dirty = false; view = { yaw: 0.8, pitch: 0.75, dist: 22, tx: 0, ty: 0, tz: 6 }; resetScene(); tools(); worldMenu(); count(); }

  // ---------- test and send in ----------
  function test() {
    if (!world.blocks.some(b => b[3] === 'spawn')) { ctx.toast('Add a ⭐ Start block first.'); return; }
    const box = $('#st-play'); box.hidden = false; $('#st-edit').hidden = true;
    player = P().start(THREE, $('#st-play-stage'), world, { look: window.ZanyAvatar.local(), onExit: stopTest });
  }
  function stopTest() { if (player) { player.stop(); player = null; } $('#st-play').hidden = true; $('#st-edit').hidden = false; }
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
  async function publish() {
    if (!world.blocks.some(b => b[3] === 'spawn') || !world.blocks.some(b => b[3] === 'goal')) { ctx.toast('A game needs a ⭐ Start and a 🏁 Finish.'); return; }
    await save(true);
    const html = await gameHtml();
    ctx.handOff({ title: world.name, html });
  }

  async function show(c) {
    ctx = c;
    $('#st-hint').textContent = 'Click to place · Drag to turn · Scroll to zoom · Right-click or 🧽 to erase · R to turn · WASD to move around · Q/E down/up';
    await load(); await stage(); open(worlds[0]); loop();
    $('#st-where').textContent = ctx.signedIn() ? 'Worlds save to your account.' : 'Worlds save on this computer. Sign in to keep them everywhere.';
  }
  function hide() { stopTest(); }
  let wired = false;
  function wire() {
    if (wired) return; wired = true;
    $('#st-world').addEventListener('change', e => {
      if (e.target.value === '__new') { const w = starter('World ' + (worlds.length + 1)); worlds.unshift(w); open(w); save(true); return; }
      const w = worlds.find(x => x.id === e.target.value); if (w) open(w);
    });
    $('#st-name').addEventListener('change', e => { world.name = P().clean({ name: e.target.value }).name; e.target.value = world.name; dirty = true; worldMenu(); });
    $('#st-save').addEventListener('click', () => save());
    $('#st-test').addEventListener('click', test);
    $('#st-stop').addEventListener('click', stopTest);
    $('#st-rot').addEventListener('click', () => { st.rot = (st.rot + 1) % 4; tools(); });
    $('#st-undo').addEventListener('click', doUndo); $('#st-redo').addEventListener('click', doRedo);
    $('#st-zin').addEventListener('click', () => { view.dist = Math.max(6, view.dist * 0.8); });
    $('#st-zout').addEventListener('click', () => { view.dist = Math.min(70, view.dist * 1.25); });
    $('#st-publish').addEventListener('click', publish);
    $('#st-del').addEventListener('click', async () => {
      if (!(await ctx.ask(`Delete “${world.name}”? This can’t be undone.`))) return;
      worlds = worlds.filter(w => w.id !== world.id); if (!worlds.length) worlds = [starter()];
      writeLocal(); if (ctx.signedIn()) ctx.ACC.writeSave(SLUG, { worlds }).catch(() => {});
      open(worlds[0]);
    });
    addEventListener('beforeunload', e => { if (dirty && !$('#v-studio').hidden) { e.preventDefault(); e.returnValue = ''; } });
  }
  return { show: c => { wire(); return show(c); }, hide, _state: () => ({ world, worlds, st, player }), _act: (p, r) => act(p, r), _html: () => gameHtml() };
})();
