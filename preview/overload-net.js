// Online play for PROJECT: OVERLOAD (a player-made game, community slug project-overload-*).
// The game talks to a game server over a WebSocket (window.OVERLOAD_MP). Zanycade has no game server,
// so this file plays that server inside the browser: players meet in a Supabase Realtime room
// (who is online, search, 1v1 challenges, quick match), and in a match one player (the host) keeps the
// score: health, kills, respawns, the timer and the result. If the host leaves, the next player takes over.
// app.js puts this file into the game's frame only for signed-in players who may play online,
// after the Supabase script and window.ZANY_NET = { url, key }.
(function () {
  'use strict';
  var CFG = window.ZANY_NET, URL_ = 'zany://overload';
  if (!CFG || !window.supabase) return;
  window.OVERLOAD_MP = URL_;

  var MODES = { '1v1': 1, '2v2': 2, '3v3': 3, '5v5': 5 };
  var SCORE_TO = { '1v1': 10, '2v2': 15, '3v3': 20, '5v5': 30 };
  var MATCH_TIME = 300, QUEUE_WAIT = CFG.queueWait || 20, INVITE_WAIT = 30, RESPAWN = 3.2, SPAWN_SAFE = 1.5;
  var BOT_NAMES = ['VEX', 'NOVA', 'BOLT', 'RIFT', 'ONYX', 'KITE', 'ZERO', 'FLUX', 'ECHO', 'JOLT'];
  // Online maps: the game has four looks (theme 0-3) and builds the room from a seed, so a look + a fixed seed is a map.
  var MAPS = [
    { id: 'lab-a', name: 'Lab Crossroads', kind: 'CROSSROADS', theme: 0, seed: 110321, lay: 'cross', W: 62, D: 70, c: ['#1b2a31', '#5f6b72', '#46e0d0'] },
    { id: 'lab-b', name: 'Lab Corridors', kind: 'LONG HALLS', theme: 0, seed: 52117, lay: 'corridors', W: 58, D: 84, c: ['#1b2a31', '#2b3338', '#ff9a3d'] },
    { id: 'ind-a', name: 'Core Grid', kind: 'PILLAR FOREST', theme: 1, seed: 77003, lay: 'grid', W: 66, D: 66, c: ['#2a1f17', '#4b5359', '#ff9a3d'] },
    { id: 'ind-b', name: 'Foundry Trenches', kind: 'TRENCH LINES', theme: 1, seed: 908411, lay: 'trench', W: 74, D: 64, c: ['#2a1f17', '#2a2f33', '#46e0d0'] },
    { id: 'rea-a', name: 'Reactor Ring', kind: 'CIRCLE ARENA', theme: 2, seed: 31337, lay: 'ring', W: 68, D: 68, c: ['#0c1724', '#29343f', '#3fd0ff'] },
    { id: 'rea-b', name: 'Neon Maze', kind: 'MAZE', theme: 2, seed: 640229, lay: 'maze', W: 66, D: 74, c: ['#0c1724', '#151c24', '#c46bff'] },
    { id: 'san-a', name: 'Sanctum Towers', kind: 'HIGH GROUND', theme: 3, seed: 424242, lay: 'towers', W: 62, D: 78, c: ['#160a0d', '#1c1e22', '#ff4d5e'] },
    { id: 'san-b', name: 'Sanctum Halls', kind: 'ROOMS AND DOORS', theme: 3, seed: 15551, lay: 'halls', W: 72, D: 76, c: ['#160a0d', '#0c0d10', '#e8f0f2'] }
  ];
  var mapPref = 'random';
  var mapById = function (id) { for (var i = 0; i < MAPS.length; i++) if (MAPS[i].id === id) return MAPS[i]; return null; };
  var esc = function (t) { return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var onMapPick = null;
  function mapUI() {
    var css = document.createElement('style');
    css.textContent = '#ovMaps{margin:12px 0 6px}#ovMaps h3{margin:0 0 8px;color:#46e0d0;font:700 13px var(--f3,inherit);letter-spacing:3px;text-transform:uppercase}' +
      '#ovMaps .ov-row{display:grid;grid-template-columns:1.1fr repeat(4,1fr);gap:8px}#ovMaps button[data-ovmap=random]{grid-row:span 2}' +
      '#ovMaps button{position:relative;min-width:0;padding:9px 12px 8px;text-align:left;color:#fff;cursor:pointer;border:1px solid rgba(255,255,255,.14);font:700 12px inherit;letter-spacing:.5px;' +
      'clip-path:polygon(0 0,calc(100% - 10px) 0,100% 10px,100% 100%,0 100%);transition:border-color .2s,transform .15s}' +
      '#ovMaps button:hover{transform:translateY(-1px);border-color:rgba(255,255,255,.4)}#ovMaps button.on{border-color:var(--ac,#46e0d0);box-shadow:inset 0 -3px 0 var(--ac,#46e0d0)}' +
      '#ovMaps button small{display:block;font-weight:500;font-size:10px;opacity:.7;letter-spacing:1px;margin-top:2px}' +
      '#ovMapBanner{position:fixed;left:50%;top:18%;transform:translateX(-50%);z-index:9999;pointer-events:none;padding:10px 22px;background:rgba(5,10,14,.78);border:1px solid var(--ac,#46e0d0);color:#fff;font:700 15px inherit;letter-spacing:3px;transition:opacity .6s}' +
      '#ovMapBanner small{display:block;font-size:10px;letter-spacing:2px;opacity:.7;text-align:center}' +
      '.ov-invmap{display:block;margin-top:4px;font-size:11px;letter-spacing:2px;opacity:.85}';
    document.head.appendChild(css);
    function cards() {
      var b = '<button data-ovmap="random" class="' + (mapPref === 'random' ? 'on' : '') + '" style="background:linear-gradient(135deg,#ffffff14,#ffffff03)">Random<small>ANY MAP</small></button>';
      MAPS.forEach(function (m) {
        b += '<button data-ovmap="' + m.id + '" class="' + (mapPref === m.id ? 'on' : '') + '" style="--ac:' + m.c[2] + ';background:linear-gradient(135deg,' + m.c[1] + ',' + m.c[0] + ')">' +
          esc(m.name) + '<small style="color:' + m.c[2] + '">' + m.kind + '</small></button>';
      });
      return b;
    }
    function decorate() {
      var panel = document.querySelector('.panel.online');
      if (panel && !panel.querySelector('#ovMaps')) {
        var box = document.createElement('div'); box.id = 'ovMaps';
        box.innerHTML = '<h3>Map</h3><div class="ov-row">' + cards() + '</div>';
        var sub = panel.querySelector('.h2s'); if (sub) sub.after(box); else panel.prepend(box);
        box.addEventListener('click', function (e) {
          var btn = e.target.closest('[data-ovmap]'); if (!btn) return;
          mapPref = btn.getAttribute('data-ovmap');
          box.querySelectorAll('[data-ovmap]').forEach(function (x) { x.classList.toggle('on', x === btn); });
          if (onMapPick) onMapPick();
        });
      }
    }
    new MutationObserver(decorate).observe(document.body, { childList: true, subtree: true });
  }
  function mapBanner(m) {
    var old = document.getElementById('ovMapBanner'); if (old) old.remove();
    var b = document.createElement('div'); b.id = 'ovMapBanner'; b.style.setProperty('--ac', m.c[2]);
    b.innerHTML = '<small>MAP</small>' + esc(m.name.toUpperCase());
    document.body.appendChild(b);
    setTimeout(function () { b.style.opacity = '0'; }, 3200); setTimeout(function () { b.remove(); }, 4000);
  }
  if (document.body) mapUI(); else addEventListener('DOMContentLoaded', mapUI);

  // Builds an online map's room. The game calls this from its room builder (see overloadMaps in app.js) with its own
  // building pieces: F.mA (is this spot free), F.Bs (keep this spot free), F._u (tall pillar), F.xd (waist-high wall),
  // F.wI (crates), F.Zd (a prop that fits the look), F.RB (raised platform with steps), F.Ku (side balconies and a
  // middle bridge), F.te (random number). Math.random is the match's own seed here, so every player gets the same room.
  window.__ovLay = function (o, F) {
    var lay = o.room.def.ovLay, W = o.W, D = o.D, H = o.H, b = o.b, m = o.mats, R = Math.random;
    function tall(x, z, w, d) {   // a wall from floor to ceiling
      b.box(m.wallDark, x, H / 2, z, w, H, d, { col: true });
      b.box(m.trim, x, 0.4, z, w + 0.2, 0.8, d + 0.2);
      b.box(m.trim, x, H - 0.6, z, w + 0.2, 1.2, d + 0.2);
      if (w > d) { b.box(m.glow, x, 2.6, z + d / 2 + 0.01, w * 0.8, 0.12, 0.03, { cast: false }); b.box(m.glow, x, 2.6, z - d / 2 - 0.01, w * 0.8, 0.12, 0.03, { cast: false }); }
      else { b.box(m.glow, x + w / 2 + 0.01, 2.6, z, 0.03, 0.12, d * 0.8, { cast: false }); b.box(m.glow, x - w / 2 - 0.01, 2.6, z, 0.03, 0.12, d * 0.8, { cast: false }); }
      var L = Math.max(w, d), n = Math.max(1, Math.ceil(L / 2));
      for (var i = 0; i <= n; i++) { var t = -L / 2 + L * i / n; F.Bs(o, w > d ? x + t : x, w > d ? z : z + t, 1.6); }
    }
    function put(x, z, r, fn) { if (!F.mA(o, x, z, r)) return false; fn(); F.Bs(o, x, z, r); return true; }
    function low(x, z, len, across) { return put(x, z, len / 2 * 0.6, function () { F.xd(o, x, z, len, across); }); }
    function crates(x, z) { return put(x, z, 1.8, function () { F.wI(o, x, z, 1.4, R() < 0.4 ? 2 : 1); if (R() < 0.5) F.wI(o, x + 1.45, z + F.te(-0.3, 0.3), 1.4, 1); }); }
    function pillar(x, z, size) { return put(x, z, (size || 2) * 0.8, function () { F._u(o, x, z, size || 2); }); }
    function scatter(n, zMax) { for (var k = 0, t = 0; k < n && t < 200; t++) { var x = F.te(-W / 2 + 5, W / 2 - 5), z = F.te(-zMax, zMax); if (R() < 0.6 ? crates(x, z) : put(x, z, 1.6, function () { F.Zd(o, x, z); })) k++; } }
    // keep both teams' start lines clear (the game puts players at ±D*0.36)
    [-1, 1].forEach(function (side) { for (var k = 0; k < 8; k++) F.Bs(o, (k / 7 - 0.5) * W * 0.62, side * D * 0.36, 2.2); });
    var withBalconies = { cross: 1, grid: 1, trench: 1, towers: 1 }[lay];
    if (withBalconies) F.Ku(o); else o.room.upper = [];

    if (lay === 'cross') {            // a raised center with four ways in
      F.RB(o, 0, 0, 10, 10, 1.2); F.Bs(o, 0, 0, 7.5);
      [[-7.5, -7.5], [7.5, -7.5], [-7.5, 7.5], [7.5, 7.5]].forEach(function (q) { pillar(q[0], q[1], 2.4); });
      low(0, -13, 8, true); low(0, 13, 8, true); low(-14, 0, 8, false); low(14, 0, 8, false);
      [[-W * 0.3, -D * 0.14], [W * 0.3, -D * 0.14], [-W * 0.3, D * 0.14], [W * 0.3, D * 0.14]].forEach(function (q) { crates(q[0], q[1]); crates(q[0] + 2.5, q[1] + 2); });
      scatter(6, D * 0.26);
    } else if (lay === 'corridors') { // three long lanes split by tall walls with doorways
      [-W / 6, W / 6].forEach(function (x) {
        var z = -D * 0.29;
        while (z < D * 0.29) { var len = F.te(9, 13), e = Math.min(z + len, D * 0.29); tall(x, (z + e) / 2, 1.2, e - z); z = e + F.te(3.5, 5); }
      });
      for (var lane = -1; lane <= 1; lane++) for (var z = -D * 0.22; z <= D * 0.22; z += D * 0.11) { var x = lane * W / 3 + F.te(-3, 3); if (R() < 0.5) low(x, z, 4, true); else crates(x, z); }
    } else if (lay === 'grid') {       // a forest of pillars
      for (var gx = -2; gx <= 2; gx++) for (var gz = -2; gz <= 2; gz++) { var px = gx * W / 6.2 + F.te(-1, 1), pz = gz * D / 7 + F.te(-1, 1); if (R() < 0.82) pillar(px, pz, R() < 0.3 ? 3 : 2); else crates(px, pz); }
      scatter(8, D * 0.27);
    } else if (lay === 'trench') {     // rows of waist-high walls with gaps to run through
      [-0.22, -0.08, 0.08, 0.22].forEach(function (f, row) {
        var z = f * D, x = -W / 2 + 4 + (row % 2 ? 5 : 0);
        while (x < W / 2 - 4) { var len = F.te(6, 10); if (x + len > W / 2 - 4) break; F.xd(o, x + len / 2, z, len, true); F.Bs(o, x + len / 2, z, 1); x += len + F.te(3, 4.5); }
      });
      for (var k = 0; k < 6; k++) pillar(F.te(-W * 0.35, W * 0.35), F.te(-D * 0.15, D * 0.15), 2);
      scatter(6, D * 0.27);
    } else if (lay === 'ring') {       // a reactor in the middle, a ring of pillars, an outer ring of cover
      pillar(0, 0, 4.5); F.Bs(o, 0, 0, 5);
      for (var k = 0; k < 8; k++) { var a = k / 8 * Math.PI * 2; pillar(Math.cos(a) * 10, Math.sin(a) * 10, 2); }
      for (var k = 0; k < 12; k++) { var a = (k + 0.5) / 12 * Math.PI * 2, rx = Math.cos(a) * 19, rz = Math.sin(a) * 19; low(rx, rz, 5, Math.abs(Math.sin(a)) > 0.7); }
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { crates(q[0] * W * 0.36, q[1] * D * 0.2); });
    } else if (lay === 'maze') {       // a maze of tall walls (with extra openings so nobody gets stuck)
      var cols = 5, rows = 4, cw = (W - 14) / cols, ch = (D * 0.56) / rows, x0 = -(W - 14) / 2, z0 = -D * 0.28;
      var seen = [], walls = [];
      for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) { if (c < cols - 1) walls.push({ v: 1, c: c, r: r, on: 1 }); if (r < rows - 1) walls.push({ v: 0, c: c, r: r, on: 1 }); }
      var wallAt = function (v, c, r) { for (var i = 0; i < walls.length; i++) if (walls[i].v === v && walls[i].c === c && walls[i].r === r) return walls[i]; };
      (function dig(c, r) { seen[r * cols + c] = 1; var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].sort(function () { return R() - 0.5; });
        dirs.forEach(function (d) { var nc = c + d[0], nr = r + d[1]; if (nc < 0 || nr < 0 || nc >= cols || nr >= rows || seen[nr * cols + nc]) return;
          var w = d[0] ? wallAt(1, Math.min(c, nc), r) : wallAt(0, c, Math.min(r, nr)); w.on = 0; dig(nc, nr); }); })(0, 0);
      walls.forEach(function (w) { if (w.on && R() < 0.3) w.on = 0; });
      walls.forEach(function (w) {
        if (!w.on) return;
        if (w.v) tall(x0 + (w.c + 1) * cw, z0 + (w.r + 0.5) * ch, 1.2, ch - 3);
        else tall(x0 + (w.c + 0.5) * cw, z0 + (w.r + 1) * ch, cw - 3, 1.2);
      });
      for (var k = 0; k < 6; k++) crates(F.te(-W * 0.4, W * 0.4), F.te(-D * 0.26, D * 0.26));
    } else if (lay === 'towers') {     // two high platforms facing each other, pillar towers in between
      [1, -1].forEach(function (s) {
        F.RB(o, s * W * 0.2, s * D * 0.16, 9, 7, 1.6); F.Bs(o, s * W * 0.2, s * D * 0.16, 6.5);
        F.RB(o, -s * W * 0.26, s * D * 0.2, 6, 6, 1.2); F.Bs(o, -s * W * 0.26, s * D * 0.2, 5);
        for (var tx = -1; tx <= 1; tx++) pillar(s * W * 0.06 + tx * 3, -s * D * 0.02, 1.8);
      });
      low(0, D * 0.1, 7, true); low(0, -D * 0.1, 7, true);
      scatter(6, D * 0.26);
    } else if (lay === 'halls') {      // the middle is split into rooms with doors
      [-D * 0.13, D * 0.13].forEach(function (z) {
        var door = F.te(-W * 0.2, W * 0.2), half = W / 2 - 4;
        var segs = [[-half, door - 3], [door + 3, half]];
        segs.forEach(function (sg) { if (sg[1] - sg[0] > 2) tall((sg[0] + sg[1]) / 2, z, sg[1] - sg[0], 1.2); });
      });
      [-W / 4, W / 4].forEach(function (x) { tall(x, 0, 1.2, D * 0.26 - 6); });
      for (var k = 0; k < 4; k++) pillar((k % 2 ? 1 : -1) * W * 0.38, (k < 2 ? 1 : -1) * D * 0.22, 2);
      scatter(10, D * 0.24);
    }
  };
  var now = function () { return Date.now() / 1000; };
  var rid = function () { return Math.random().toString(36).slice(2, 10); };
  var clean = function (s, n) { return String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, '').slice(0, n || 18); };

  var RealWS = window.WebSocket;
  var sb = window.supabase.createClient(CFG.url, CFG.key, {
    auth: { persistSession: false, autoRefreshToken: false },
    realtime: { params: { eventsPerSecond: 30 }, transport: RealWS }
  });

  function FakeSocket() {
    var ws = this;
    ws.readyState = 0; ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null;
    var me = { id: 'p' + rid(), uid: null, name: 'Operative', status: 'idle', mode: null, qAt: 0 };
    var lobby = null, lobbyReady = false, welcomed = false, closed = false;
    var invOut = null, invIn = {}, match = null, qTimer = null;

    if (CFG.debug) { window.__ov = ws; ws.log = {}; }
    function toGame(msg) {
      if (closed) return;
      if (ws.log) ws.log[msg.t] = (ws.log[msg.t] || 0) + 1, ws.last = msg;
      setTimeout(function () { if (!closed && ws.onmessage) ws.onmessage({ data: JSON.stringify(msg) }); }, 0);
    }
    function people() {
      var out = [], st = lobby ? lobby.presenceState() : {};
      Object.keys(st).forEach(function (k) { var p = st[k] && st[k][0]; if (p && p.id) out.push(p); });
      return out;
    }
    function others() { return people().filter(function (p) { return p.id !== me.id; }); }
    function track() { if (lobby && lobbyReady) lobby.track({ id: me.id, uid: me.uid, name: me.name, status: me.status, mode: me.mode, qAt: me.qAt, map: mapPref }); }
    function dm(to, type, body) { if (lobby) lobby.send({ type: 'broadcast', event: 'dm', payload: { to: to, from: me.id, type: type, body: body || {} } }); }
    function setStatus(s, mode) { me.status = s; me.mode = mode || null; if (s === 'queue') me.qAt = now(); track(); }

    // ---------- the lobby room ----------
    var ROOM = CFG.room || 'overload';
    lobby = sb.channel(ROOM + ':lobby', { config: { presence: { key: me.id }, broadcast: { self: false } } });
    var synced = false;
    lobby.on('presence', { event: 'sync' }, function () { synced = true; if (me.status === 'queue') matchmake(); });
    lobby.on('broadcast', { event: 'dm' }, function (m) {
      var d = m.payload; if (!d || d.to !== me.id) return;
      onDirect(d.from, d.type, d.body || {});
    });
    lobby.subscribe(function (s) {
      if (s === 'SUBSCRIBED') {
        lobbyReady = true; track();
        if (ws.readyState === 0) { ws.readyState = 1; if (ws.onopen) ws.onopen({}); }
      } else if ((s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' || s === 'CLOSED') && !lobbyReady) {
        shut();
      }
    });

    onMapPick = function () { if (me.status === 'queue') track(); };
    function welcome() {
      if (welcomed) return; welcomed = true;
      toGame({ t: 'welcome', id: me.id, online: people().length });
    }

    function onDirect(from, type, b) {
      if (type === 'invite') {
        if (me.status !== 'idle' || match) { dm(from, 'inviteReply', { inv: b.inv, accept: false, why: me.status === 'match' ? 'in a match' : 'busy' }); return; }
        invIn[b.inv] = { from: from, name: clean(b.name) };
        toGame({ t: 'invite', id: b.inv, from: { id: from, name: clean(b.name) }, mode: '1v1' });
        var bm = mapById(b.map);
        setTimeout(function () {
          var pop = document.getElementById('invitePop'); if (!pop) return;
          var tag = pop.querySelector('.ov-invmap') || document.createElement('span'); tag.className = 'ov-invmap';
          tag.textContent = 'MAP · ' + (bm ? bm.name.toUpperCase() : 'RANDOM');
          var span = pop.querySelector('span'); if (!tag.parentNode) { if (span) span.after(tag); else pop.appendChild(tag); }
        }, 30);
      } else if (type === 'inviteGone') {
        if (invIn[b.inv]) { delete invIn[b.inv]; toGame({ t: 'inviteGone', id: b.inv }); }
      } else if (type === 'inviteReply') {
        if (!invOut || invOut.inv !== b.inv) return;
        var o = invOut; clearTimeout(o.timer); invOut = null;
        if (!b.accept) { toGame({ t: 'inviteResult', ok: false, why: b.why || 'declined', name: o.name }); return; }
        var target = others().find(function (p) { return p.id === from; });
        if (!target) { toGame({ t: 'inviteResult', ok: false, why: 'offline', name: o.name }); return; }
        startMatch('1v1', [{ id: me.id, name: me.name }, { id: target.id, name: target.name || o.name }], true, o.map);
      } else if (type === 'match') {
        if (match) return;
        if (b.friendly ? me.status !== 'match' : me.status !== 'queue') return;
        joinMatch(b);
      }
    }

    // ---------- what the game sends ----------
    ws.send = function (raw) {
      if (closed) return;
      var m; try { m = JSON.parse(raw); } catch (e) { return; }
      if (!m || typeof m.t !== 'string') return;
      if (match && match.handles[m.t]) { match.fromGame(m); return; }
      switch (m.t) {
        case 'hello':
          me.uid = m.uid ? clean(m.uid, 64) : null; me.name = clean(m.name) || 'Operative'; track();
          (function wait(n) { if (lobbyReady && (synced || n > 15)) welcome(); else setTimeout(function () { wait(n + 1); }, 100); })(0);
          break;
        case 'search': {
          var list = others().map(function (p) { return { id: p.id, uid: p.uid, name: clean(p.name), status: p.status || 'idle' }; });
          var q = clean(m.q).toLowerCase();
          if (Array.isArray(m.uids) && !q) { var want = m.uids.map(String); list = list.filter(function (p) { return p.uid && want.indexOf(p.uid) >= 0; }); }
          else list = q ? list.filter(function (p) { return p.name.toLowerCase().indexOf(q) >= 0; }).slice(0, 20) : [];
          var rank = { idle: 0, queue: 1, match: 2 };
          list.sort(function (a, b) { return (rank[a.status] || 0) - (rank[b.status] || 0); });
          var seen = {}; list = list.filter(function (p) { var k = p.uid || p.id; if (seen[k]) return false; seen[k] = 1; return true; });
          toGame({ t: 'results', q: m.q == null ? '' : String(m.q), list: list });
          break;
        }
        case 'queue':
          if (!MODES[m.mode] || match) return;
          setStatus('queue', m.mode); queuedNote();
          clearInterval(qTimer); qTimer = setInterval(function () { if (me.status === 'queue') { queuedNote(); matchmake(); } else clearInterval(qTimer); }, 1000);
          break;
        case 'unqueue':
          if (me.status === 'queue') { setStatus('idle'); clearInterval(qTimer); }
          toGame({ t: 'unqueued' });
          break;
        case 'invite': {
          if (invOut || match) return;
          var all = others(), t = null;
          if (m.to) t = all.find(function (p) { return p.id === m.to; });
          if (!t && m.toUid) t = all.filter(function (p) { return p.uid === String(m.toUid); }).sort(function (a, b) { return (a.status === 'idle' ? 0 : 1) - (b.status === 'idle' ? 0 : 1); })[0];
          var nm = t ? clean(t.name) : 'That player';
          if (!t) { toGame({ t: 'inviteResult', ok: false, why: 'offline', name: nm }); return; }
          if (t.status !== 'idle') { toGame({ t: 'inviteResult', ok: false, why: t.status === 'match' ? 'in a match' : 'searching a match', name: nm }); return; }
          if (me.status === 'queue') { setStatus('idle'); clearInterval(qTimer); }
          var inv = me.id + ':' + rid();
          invOut = { inv: inv, to: t.id, name: nm, timer: setTimeout(function () {
            if (!invOut || invOut.inv !== inv) return;
            dm(t.id, 'inviteGone', { inv: inv }); invOut = null;
            toGame({ t: 'inviteResult', ok: false, why: 'no answer', name: nm });
          }, INVITE_WAIT * 1000) };
          invOut.map = mapPref;
          dm(t.id, 'invite', { inv: inv, name: me.name, map: mapPref });
          toGame({ t: 'inviteSent', name: nm });
          break;
        }
        case 'cancelInvite':
          if (invOut) { clearTimeout(invOut.timer); dm(invOut.to, 'inviteGone', { inv: invOut.inv }); invOut = null; }
          break;
        case 'inviteReply': {
          var i = invIn[m.id]; if (!i) return; delete invIn[m.id];
          if (m.accept) setStatus('match');   // keep others from grabbing us until the match arrives
          dm(i.from, 'inviteReply', { inv: m.id, accept: !!m.accept });
          if (m.accept) setTimeout(function () { if (!match && me.status === 'match') setStatus('idle'); }, 8000);
          break;
        }
      }
    };

    function queuedNote() {
      var mode = me.mode, need = MODES[mode] * 2;
      var n = people().filter(function (p) { return p.status === 'queue' && p.mode === mode; }).length;
      toGame({ t: 'queued', mode: mode, n: Math.max(1, n), need: need, wait: Math.max(0, Math.ceil(QUEUE_WAIT - (now() - me.qAt))) });
    }
    // The player who has waited longest in a mode makes the match: when the room is full, or after the wait with bots.
    function matchmake() {
      if (me.status !== 'queue' || match) return;
      var mode = me.mode, need = MODES[mode] * 2;
      var q = people().filter(function (p) { return p.status === 'queue' && p.mode === mode; })
        .sort(function (a, b) { return (a.qAt - b.qAt) || (a.id < b.id ? -1 : 1); });
      if (!q.length || q[0].id !== me.id) return;
      if (q.length >= need || now() - me.qAt >= QUEUE_WAIT) {
        clearInterval(qTimer);
        var group = q.slice(0, need), votes = {};
        group.forEach(function (p) { if (mapById(p.map)) votes[p.map] = (votes[p.map] || 0) + 1 + Math.random() * 0.5; });
        var pick = Object.keys(votes).sort(function (a, b) { return votes[b] - votes[a]; })[0] || 'random';
        startMatch(mode, group.map(function (p) { return { id: p.id, name: clean(p.name) }; }), false, pick);
      }
    }

    function startMatch(mode, humans, friendly, mapId) {
      var map = mapById(mapId) || MAPS[Math.floor(Math.random() * MAPS.length)];
      var n = MODES[mode], order = humans.slice();
      for (var i = order.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var x = order[i]; order[i] = order[j]; order[j] = x; }
      if (friendly) order = humans.slice();
      var players = [], cnt = [0, 0], names = BOT_NAMES.slice().sort(function () { return Math.random() - 0.5; });
      order.forEach(function (p, k) { var team = k % 2; players.push({ id: p.id, name: p.name, team: team, spawn: cnt[team]++, bot: false }); });
      for (var t = 0; t < 2; t++) while (cnt[t] < n) players.push({ id: 'b' + rid(), name: names.pop() + ' (bot)', team: t, spawn: cnt[t]++, bot: true });
      var d = { mid: rid() + rid(), host: me.id, players: players, seed: map.seed, theme: map.theme, map: map.id,
                mode: mode, time: MATCH_TIME, scoreTo: SCORE_TO[mode], friendly: !!friendly, startIn: 5, at: now() + 1 };
      players.forEach(function (p) { if (!p.bot && p.id !== me.id) dm(p.id, 'match', d); });
      joinMatch(d);
    }

    // ---------- a match ----------
    function joinMatch(d) {
      setStatus('match'); invIn = {};
      var players = {}; d.players.forEach(function (p) { players[p.id] = { id: p.id, name: clean(p.name), team: p.team | 0, bot: !!p.bot, hp: 100, alive: true, safeTill: 0, k: 0, d: 0, a: 0, dealt: 0, by: {} }; });
      var M = match = { d: d, host: d.host, players: players, score: [0, 0], over: false, startAt: d.at + (d.startIn || 4), out: [], timers: [], lastSt: 0,
                        handles: { st: 1, hit: 1, fx: 1, leave: 1 } };
      var ch = sb.channel(ROOM + ':m:' + d.mid, { config: { presence: { key: me.id }, broadcast: { self: false } } });
      M.ch = ch;
      var isHost = function () { return M.host === me.id; };
      var deliver = function (msg) { applyMirror(msg); toGame(msg); };
      function tl() { return Math.max(0, d.time - Math.max(0, now() - M.startAt)); }

      // Everyone keeps the same copy of the score, so a new host can carry on.
      function applyMirror(m) {
        var p;
        if (m.t === 'hp' && (p = players[m.v])) p.hp = m.hp;
        else if (m.t === 'kill') {
          M.score = m.score.slice();
          if ((p = players[m.v])) { p.alive = false; p.d++; p.hp = 0; }
          if ((p = players[m.k])) p.k++;
          (m.as || []).forEach(function (id) { if (players[id]) players[id].a++; });
        } else if (m.t === 'spawn' && (p = players[m.id])) { p.alive = true; p.hp = 100; p.by = {}; p.safeTill = now() + SPAWN_SAFE; }
        else if (m.t === 'left' && (p = players[m.id])) { p.bot = true; p.name = m.name; }
        else if (m.t === 'host') M.host = m.id;
      }
      // Messages to the others leave in small bundles, ten times a second.
      function push(ev) { M.out.push(ev); M.lastPush = now(); }
      function flush() {
        if (!M.out.length || !M.joined) return;
        var list = M.out; M.out = [];
        ch.send({ type: 'broadcast', event: 'b', payload: { from: me.id, list: list } });
      }
      function hostSay(ev) { push(ev); deliver(ev); }

      function onHit(from, m) {
        if (!isHost() || M.over || now() < M.startAt) return;
        var by = m.by && players[m.by] && players[m.by].bot ? m.by : from;
        var v = players[m.v], k = players[by];
        if (!v || !k || !v.alive || v.team === k.team || now() < v.safeTill) return;
        var dmg = Math.max(1, Math.min(150, Math.round(+m.d || 0)));
        v.hp = Math.max(0, v.hp - dmg); k.dealt += dmg; v.by[by] = 1;
        hostSay({ t: 'hp', v: v.id, by: by, hp: v.hp, h: !!m.h });
        if (v.hp > 0) return;
        var score = M.score.slice(); score[k.team]++;
        var as = Object.keys(v.by).filter(function (id) { return id !== by && players[id] && players[id].team === k.team; });
        hostSay({ t: 'kill', k: by, v: v.id, h: !!m.h, w: clean(m.w, 12), score: score, as: as });
        if (score[k.team] >= d.scoreTo) { end(); return; }
        var vid = v.id;
        M.timers.push(setTimeout(function () {
          if (M.over || !isHost() || !players[vid]) return;
          hostSay({ t: 'spawn', id: vid, s: Math.floor(Math.random() * 8) });
        }, RESPAWN * 1000));
      }
      function end() {
        if (M.over) return;
        var w = M.score[0] > M.score[1] ? 0 : M.score[1] > M.score[0] ? 1 : -1;
        var stats = Object.keys(players).map(function (id) { var p = players[id]; return { id: id, name: p.name, team: p.team, k: p.k, d: p.d, a: p.a, dealt: p.dealt }; });
        var mvp = stats.slice().sort(function (a, b) { return (b.k - a.k) || (b.dealt - a.dealt); })[0];
        hostSay({ t: 'end', winner: w, score: M.score.slice(), stats: stats, mvp: mvp ? mvp.id : null });
        flush(); setTimeout(finish, 600);
      }
      function finish() {
        if (match !== M) return;
        M.over = true; clearInterval(M.tick); M.timers.forEach(clearTimeout);
        setTimeout(function () { try { sb.removeChannel(ch); } catch (e) {} }, 1500);
        match = null; setStatus('idle');
      }
      function leaveOf(id) {
        var p = players[id]; if (!p || p.bot || M.over) return;
        var ev = { t: 'left', id: id, name: p.name + ' (bot)' };
        applyMirror(ev); toGame(ev);
        if (M.host === id) {
          var next = Object.keys(players).filter(function (k) { return !players[k].bot; }).sort()[0];
          if (next) { var h = { t: 'host', id: next }; applyMirror(h); toGame(h); }
        }
      }

      M.fromGame = function (m) {
        if (M.over && m.t !== 'leave') return;
        if (m.t === 'st') {
          if (m.id == null) { var t = now(); if (t - M.lastSt < 0.09) return; M.lastSt = t; }
          push({ t: 'st', id: m.id || me.id, p: m.p, y: m.y, x: m.x, a: m.a, w: m.w });
        } else if (m.t === 'hit') {
          var ev = { t: 'hit', v: m.v, d: m.d, h: !!m.h, w: m.w, by: m.by || null };
          if (isHost()) onHit(me.id, ev); else push(ev);
        } else if (m.t === 'fx') {
          var f = { t: 'fx', by: m.by || me.id, k: m.k, a: m.a, b: m.b, w: m.w };
          push(f);
        } else if (m.t === 'leave') {
          push({ t: 'bye' }); flush(); finish();
        }
      };

      ch.on('broadcast', { event: 'b' }, function (msg) {
        var b = msg.payload; if (!b || !players[b.from] || !Array.isArray(b.list)) return;
        var from = b.from, states = []; M.seen[from] = now();
        b.list.forEach(function (e) {
          if (!e || typeof e.t !== 'string') return;
          if (e.t === 'st') {
            var id = e.id || from;
            if (id !== from && !(players[id] && players[id].bot && from === M.host)) return;
            states.push({ id: id, p: e.p, y: e.y, x: e.x, a: e.a, w: e.w });
          } else if (e.t === 'hit') onHit(from, e);
          else if (e.t === 'fx') toGame({ t: 'fx', by: e.by, k: e.k, a: e.a, b: e.b, w: e.w });
          else if (e.t === 'bye') leaveOf(from);
          else if (from === M.host && /^(hp|kill|spawn|end)$/.test(e.t)) { deliver(e); if (e.t === 'end') finish(); }
        });
        if (states.length) toGame({ t: 'ps', tl: tl(), s: states });
      });
      ch.on('presence', { event: 'leave' }, function (x) {
        (x.leftPresences || []).forEach(function (p) { if (p && p.id && p.id !== me.id) leaveOf(p.id); });
      });
      ch.subscribe(function (s) {
        if (s === 'SUBSCRIBED') { M.joined = true; ch.track({ id: me.id }); }
      });

      // A player we have not heard from for a while has left (closing a window does not always say goodbye).
      M.seen = {}; Object.keys(players).forEach(function (id) { M.seen[id] = now() + 10; });
      M.tick = setInterval(function () {
        if (!M.over && M.out.length === 0 && now() - (M.lastPush || 0) > 2) push({ t: 'ka' });
        flush();
        Object.keys(players).forEach(function (id) { var p = players[id]; if (!p.bot && id !== me.id && now() - (M.seen[id] || 0) > 15) leaveOf(id); });
        if (isHost() && !M.over && now() >= M.startAt && tl() <= 0) end();
        if (!M.over && now() - M.lastSent > 0.5) { M.lastSent = now(); toGame({ t: 'ps', tl: tl(), s: [] }); }
      }, 100);
      M.lastSent = 0;

      var mm = mapById(d.map);
      window.__ovMapDef = mm ? { ovW: mm.W, ovD: mm.D, ovLay: mm.lay } : null;
      if (mm) setTimeout(function () { mapBanner(mm); }, 600);
      toGame({ t: 'match', you: me.id, host: d.host, players: d.players, seed: d.seed, theme: d.theme, mode: d.mode, time: d.time,
               scoreTo: d.scoreTo, friendly: d.friendly, startIn: Math.max(1, M.startAt - now()) });
    }

    addEventListener('pagehide', function () { try { if (match) match.fromGame({ t: 'leave' }); } catch (e) {} });
    function shut() {
      if (closed) return;
      closed = true; ws.readyState = 3; clearInterval(qTimer);
      try { if (match) match.fromGame({ t: 'leave' }); } catch (e) {}
      try { sb.removeChannel(lobby); } catch (e) {}
      if (ws.onclose) ws.onclose({});
    }
    ws.close = shut;
  }

  function ZanyWS(url, proto) {
    if (url === URL_) return new FakeSocket();
    return proto === undefined ? new RealWS(url) : new RealWS(url, proto);
  }
  ZanyWS.CONNECTING = 0; ZanyWS.OPEN = 1; ZanyWS.CLOSING = 2; ZanyWS.CLOSED = 3;
  ZanyWS.prototype = RealWS.prototype;
  window.WebSocket = ZanyWS;
})();
