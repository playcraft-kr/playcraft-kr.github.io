// Zany Studio code mode: make a game with ELIX (preview/echo.js) or type it yourself, run it in a locked frame
// (no internet, no site storage), keep versions, and send it in like any player game.
// A project is index.html (p.code) plus optional more files (p.files: { n, c } of your own or { n, lib } shared read-only
// files like the Zany Engine). Run and Publish put them together into one HTML file.
// 3D games from ELIX are a recipe (recipe.json) played by preview/zany-engine.js, plus my-code.js for your own code:
// ELIX only ever changes recipe.json, so what you type stays.
// Loaded by app.js with studio.js; studio.js lists these projects next to the 3D worlds.
window.ZanyCode = (function () {
  const LKEY = 'zany.studio.code', SLUG = 'zany-studio-code', MAXP = 24, MAXB = 2 * 1024 * 1024, VKEY = 'zany.studio.code.v.', MAXF = 12;
  const LIBS = { 'engine.js': { path: 'preview/zany-engine.js', est: 168000, what: 'the Zany Engine: plays the recipe' }, 'avatar.js': { path: 'preview/avatar.js', est: 13000, what: 'your Zanycade robot' } };
  const $ = s => document.querySelector(s), E = () => window.ZanyEcho;
  let ctx = null, h = null, projs = [], cur = null, dirty = false, built = false, autoT = 0, cloudT = 0, lastCloud = 0, hiT = 0, running = false, busy = false;
  let vers = [], logs = [], readyAt = 0, tab = 'index.html', lineMap = [], errMarks = {}, tabView = {}, libCache = {}, libText = {}, find = { q: '', i: -1, hits: [] }, ac = null, runN = 0;
  const uid = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const kb = n => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(2) + ' MB';
  const bytes = s => new Blob([s || '']).size;
  const okName = n => typeof n === 'string' && /^[a-z0-9_-]{1,24}\.(?:js|css|json|txt|html)$/i.test(n) && n !== 'index.html';
  const fixFiles = fs => {
    if (!Array.isArray(fs)) return null; const seen = new Set(), out = [];
    for (const f of fs) {
      if (!f || !okName(f.n) || seen.has(f.n) || out.length >= MAXF) continue; seen.add(f.n);
      if (typeof f.lib === 'string' && LIBS[f.n] && f.lib === f.n) out.push({ n: f.n, lib: f.n });
      else if (typeof f.c === 'string') out.push({ n: f.n, c: f.c.slice(0, MAXB) });
    }
    return out.length ? out : null;
  };
  const fix = p => ({ id: typeof p.id === 'string' ? p.id.slice(0, 24) : uid(), name: String(p.name || 'My code game').replace(/[^\p{L}\p{N} '!?.-]/gu, '').slice(0, 30).trim() || 'My code game',
    code: typeof p.code === 'string' ? p.code.slice(0, MAXB) : '', files: fixFiles(p.files), params: p.params && typeof p.params === 'object' ? p.params : null,
    renamed: !!p.renamed, remixOf: typeof p.remixOf === 'string' ? p.remixOf.slice(0, 40) : undefined, chat: Array.isArray(p.chat) ? p.chat.filter(m => m && typeof m.text === 'string').slice(-30).map(m => ({ who: m.who === 'me' ? 'me' : 'echo', text: m.text.slice(0, 1500) })) : [], updated: +p.updated || 0 });

  // ---------- files ----------
  const fileOf = n => n === 'index.html' ? null : (cur.files || []).find(f => f.n === n);
  const isLib = n => { const f = cur && fileOf(n); return !!(f && f.lib); };
  function getFile(n) { if (n === 'index.html') return cur.code; const f = fileOf(n); return !f ? '' : f.lib ? (libText[n] || '') : f.c; }
  function putFile(n, c) { if (n === 'index.html') { cur.code = c; return; } const f = fileOf(n); if (f && !f.lib) f.c = c; }
  const names = () => ['index.html', ...(cur.files || []).map(f => f.n)];
  const ownSize = p => bytes(p.code) + (p.files || []).reduce((a, f) => a + (f.lib ? 0 : bytes(f.c)), 0);
  const isEngine = p => !!(p && p.files && p.files.some(f => f.n === 'recipe.json') && p.files.some(f => f.n === 'engine.js'));
  function recipeOf(p) { const f = p && p.files && p.files.find(x => x.n === 'recipe.json'); if (!f || f.lib) return null; try { const r = JSON.parse(f.c); return r && typeof r === 'object' && !Array.isArray(r) ? r : false; } catch { return false; } }
  function loadLib(n) {
    if (!libCache[n]) libCache[n] = fetch(ctx.root + LIBS[n].path, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(t => (libText[n] = t)).catch(e => { delete libCache[n]; throw e; });
    return libCache[n];
  }
  const prettyRecipe = r => JSON.stringify(r, null, 2).replace(/\[\s+([^\]]*?)\s+\]/g, (m, a) => '[' + a.replace(/\s*\n\s*/g, ' ') + ']') + '\n';
  const shell = (title, lang) => `<!DOCTYPE html>
<html lang="${lang === 'ko' ? 'ko' : 'en'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${String(title || 'My 3D game').replace(/[<>&"]/g, '')}</title>
<style>html, body { margin: 0; height: 100%; overflow: hidden; background: #000; touch-action: none; }</style>
</head>
<body>
<!-- Made in Zany Studio.
     recipe.json  = the choices for this game (ELIX changes only this file)
     my-code.js   = your own code (see 📚 Help for what "game" can do)
     engine.js and avatar.js are shared parts (read-only). -->
<div id="ze-root"></div>
<script type="application/json" id="recipe" src="recipe.json"></script>
<script src="avatar.js"></script>
<script src="engine.js"></script>
<script src="my-code.js"></script>
<script type="module">
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
const recipe = JSON.parse(document.getElementById('recipe').textContent);
ZanyEngine.start(THREE, recipe, window.myCode);
</script>
</body>
</html>
`;
  const MYCODE = K => K ? `// my-code.js: 나만의 코드를 쓰는 곳이에요. 엘릭스는 이 파일을 절대 바꾸지 않아요.
// 게임이 시작되기 전에 한 번 실행돼요. "game"으로 물건을 넣고, 일이 생길 때 할 일을 정해요.
// 줄 앞의 // 를 지우면 그 줄이 작동해요. 📚 도움말에 더 많은 예시가 있어요.

function myCode(game) {
  // game.R.lives = 5;                                     // 레시피를 코드로 바꾸기
  // game.on('start', () => game.say('행운을 빌어요!'));
  // game.on('start', () => game.box(0, 1, -8, 2, 2, 2, '#ff66cc'));   // 분홍 상자 놓기
  // game.on('start', () => game.sprite('🌟', 4, 3, -6, 2));            // 이모지 그림 띄우기
  // game.on('kill', () => { game.score += 5; });          // 적을 펑 터뜨릴 때마다 보너스
  // game.on('win', () => game.burst(0, 2, 0, '#ffd84d', 60));
}
` : `// my-code.js: your own code goes here. ELIX never changes this file.
// It runs once before the game starts. Use "game" to add things and to do something when things happen.
// Remove the // at the start of a line to turn it on. 📚 Help has more ideas.

function myCode(game) {
  // game.R.lives = 5;                                     // change the recipe from code
  // game.on('start', () => game.say('Good luck!'));
  // game.on('start', () => game.box(0, 1, -8, 2, 2, 2, '#ff66cc'));   // put a pink box
  // game.on('start', () => game.sprite('🌟', 4, 3, -6, 2));            // an emoji picture
  // game.on('kill', () => { game.score += 5; });          // bonus points for every pop
  // game.on('win', () => game.burst(0, 2, 0, '#ffd84d', 60));
}
`;

  // ---------- saving: this computer right away, the account at most every 20 seconds ----------
  function readLocal() { try { const d = JSON.parse(localStorage.getItem(LKEY) || 'null'); return Array.isArray(d && d.projects) ? d.projects.map(fix) : []; } catch { return []; } }
  function writeLocal() { try { localStorage.setItem(LKEY, JSON.stringify({ projects: projs })); return true; } catch { return false; } }
  async function load(c) {
    ctx = c; h = c.h; let list = readLocal();
    if (ctx.signedIn()) {
      try {
        const sv = await ctx.ACC.loadSave(SLUG), cloud = (sv && sv.data && Array.isArray(sv.data.projects) ? sv.data.projects : []).map(fix);
        const by = new Map(list.map(p => [p.id, p]));
        for (const p of cloud) if (!by.has(p.id) || by.get(p.id).updated < p.updated) by.set(p.id, p);
        list = [...by.values()];
      } catch {}
    }
    projs = list.sort((a, b) => b.updated - a.updated).slice(0, MAXP);
    takeRemix();
  }
  // a published ELIX game the player asked to remix (the game page leaves it in sessionStorage): becomes a new project
  function takeRemix() {
    let x = null; try { x = JSON.parse(sessionStorage.getItem('zany.remix') || 'null'); sessionStorage.removeItem('zany.remix'); } catch {}
    if (!x || typeof x.recipe !== 'string') return;
    let r; try { r = JSON.parse(x.recipe); } catch { return; } if (!r || typeof r !== 'object' || Array.isArray(r)) return;
    if (projs.length >= MAXP) { ctx.toast(`You can keep up to ${MAXP} code games. Delete one first, then press Remix again.`); return; }
    const from = String(x.title || r.title || 'a game').slice(0, 40), K = r.lang === 'ko';
    r.title = (String(r.title || from).slice(0, 32) + (K ? ' 리믹스' : ' Remix')).slice(0, 40);
    const mine = typeof x.mine === 'string' && /function\s+myCode/.test(x.mine) ? x.mine : MYCODE(K);
    const p = fix({ id: uid(), name: r.title, remixOf: from, code: shell(r.title, r.lang), files: [{ n: 'recipe.json', c: prettyRecipe(r) }, { n: 'my-code.js', c: mine }, { n: 'engine.js', lib: 'engine.js' }, { n: 'avatar.js', lib: 'avatar.js' }], updated: Date.now(),
      chat: [{ who: 'echo', text: K ? `“${from}”의 리믹스예요! 원래 게임은 그대로 있고, 이건 내 복사본이에요. 무엇을 바꿔 볼까요? (올리면 다른 게임처럼 검토를 받아요.)` : `This is a remix of “${from}”! The original stays as it is; this copy is yours. What should we change? (If you publish it, it gets checked like any other game.)` }] });
    projs.unshift(p); writeLocal();
    try { localStorage.setItem('zany.studio.open', p.id); } catch {}
  }
  function status(t, k) { const s = $('#cd-status'); if (s) { s.textContent = t; s.dataset.k = k || ''; } }
  function keep() { if (!cur) return; cur.updated = Date.now(); const i = projs.findIndex(p => p.id === cur.id); if (i >= 0) projs[i] = cur; else projs.unshift(cur); }
  async function persist(quiet, force) {
    keep(); const ok = writeLocal(); dirty = false; keepVers();
    if (!ok) { status('Couldn’t save on this computer', 'err'); log('Saving on this computer failed (storage full?). Make the code smaller or delete an old game.', 'err'); }
    if (!ctx.signedIn()) { if (ok) status('Saved on this computer', 'ok'); if (!quiet) ctx.toast('Saved on this computer. Sign in to keep it everywhere. 💾'); return; }
    const wait = 20000 - (Date.now() - lastCloud);
    if (!force && wait > 0) { clearTimeout(cloudT); cloudT = setTimeout(() => persist(true, true), wait); if (ok) status('Saved', 'ok'); return; }
    clearTimeout(cloudT); lastCloud = Date.now();
    try { await ctx.ACC.writeSave(SLUG, { projects: projs }); status('Saved to your account', 'ok'); if (!quiet) ctx.toast('Saved to your account! 💾'); }
    catch { status('Saved on this computer', 'warn'); if (!quiet) ctx.toast('Saved on this computer. Couldn’t reach your account, so try Save again later.'); }
  }
  function autosave() { dirty = true; status('Unsaved changes…', 'dirty'); clearTimeout(autoT); autoT = setTimeout(() => { if (dirty && cur) persist(true, false); }, 900); meter(); }
  function flush() { if (!dirty || !cur) return; keep(); writeLocal(); keepVers(); dirty = false; if (ctx && ctx.signedIn()) ctx.ACC.writeSave(SLUG, { projects: projs }).catch(() => {}); }
  // versions: the last 12 projects before each change by ELIX (or a Back), kept in this tab
  function keepVers() { if (!cur) return; for (const n of [12, 4, 0]) { try { sessionStorage.setItem(VKEY + cur.id, JSON.stringify(vers.slice(-n))); return; } catch {} } }
  function readVers(id) { try { const v = JSON.parse(sessionStorage.getItem(VKEY + id) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } }
  const snapOf = p => ({ code: p.code, files: p.files ? JSON.parse(JSON.stringify(p.files)) : null });
  const sameSnap = (a, b) => a.code === b.code && JSON.stringify(a.files || null) === JSON.stringify(b.files || null);
  function remember(why) {
    if (!why || !cur || (!cur.code && !cur.files)) return; const s = snapOf(cur);
    if (vers.length && sameSnap(vers[vers.length - 1], s)) return;
    vers.push({ at: Date.now(), why, ...s }); if (vers.length > 12) vers.shift();
  }

  // ---------- the editor: line numbers + colored code under a see-through textarea ----------
  const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const TOK = /(<!--[\s\S]*?(?:-->|$)|\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\n]*)|("(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|`(?:\\[\s\S]|[^`\\])*`?)|(<\/?[a-zA-Z][\w-]*|\/?>)|\b(var|let|const|function|return|if|else|for|while|do|new|this|true|false|null|undefined|typeof|break|continue|switch|case|default|class|try|catch|of|in|async|await|import|from|export)\b|(\b\d+(?:\.\d+)?\b|#[0-9a-fA-F]{3,8}\b)/g;
  const TOKCSS = /(\/\*[\s\S]*?(?:\*\/|$))|("(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)|([.#]?[a-zA-Z][\w-]*(?=\s*[{,]))|([a-z-]+(?=\s*:))|(\b\d+(?:\.\d+)?(?:px|em|rem|%|s|vh|vw)?\b|#[0-9a-fA-F]{3,8}\b)/g;
  function paint(src, name) {
    if (src.length > 300000) return esc(src);
    let out = '', last = 0; const re = /\.css$/i.test(name) ? TOKCSS : TOK;
    src.replace(re, (m, c, s, t, k, n, i) => { out += esc(src.slice(last, i)); out += `<span class="cd-${c ? 'c' : s ? 's' : t ? 't' : k ? 'k' : 'n'}">${esc(m)}</span>`; last = i + m.length; return m; });
    return out + esc(src.slice(last)) + '\n';
  }
  let LH = 19.375, CW = 7.5, PAD = 10, PADL = 12;
  function measure() {
    const ta = $('#cd-ta'); if (!ta) return; const cs = getComputedStyle(ta); LH = parseFloat(cs.lineHeight) || LH; PAD = parseFloat(cs.paddingTop) || PAD; PADL = parseFloat(cs.paddingLeft) || PADL;
    const sp = h('span', { text: 'M'.repeat(40), style: `font:${cs.font};position:absolute;visibility:hidden;white-space:pre` }); document.body.append(sp); CW = sp.getBoundingClientRect().width / 40 || CW; sp.remove();
  }
  function repaint() {
    const ta = $('#cd-ta'); if (!ta || !cur) return;
    $('#cd-hl').innerHTML = paint(ta.value, tab);
    const n = ta.value.split('\n').length, g = $('#cd-gut'), errs = errMarks[tab] || {}, key = n + ':' + Object.keys(errs).join(',');
    if (g.dataset.k !== key) { g.dataset.k = key; g.dataset.n = n; g.innerHTML = Array.from({ length: n }, (_, i) => errs[i + 1] ? `<span class="cd-gerr" title="${esc(errs[i + 1]).replace(/"/g, '&quot;')}">${i + 1}</span>` : String(i + 1)).join('\n'); }
    $('#cd-size').textContent = `${n} lines · ${kb(bytes(ta.value))}`;
    marks(); syncScroll();
  }
  function marks() {
    const box = $('#cd-mk'), ta = $('#cd-ta'); if (!box || !ta) return;
    const errs = errMarks[tab] || {}, parts = [];
    for (const ln of Object.keys(errs)) parts.push(`<div class="cd-eline" style="top:${PAD + (ln - 1) * LH}px;height:${LH}px"></div>`);
    if (find.q && find.hits.length && find.hits.length < 3000) {
      const src = ta.value; let out = '', last = 0;
      find.hits.forEach((s, i) => { out += esc(src.slice(last, s)); out += `<mark${i === find.i ? ' class="cur"' : ''}>${esc(src.slice(s, s + find.q.length))}</mark>`; last = s + find.q.length; });
      parts.push(`<pre class="cd-fm">${out + esc(src.slice(last))}\n</pre>`);
    }
    box.innerHTML = parts.join('');
  }
  function syncScroll() {
    const ta = $('#cd-ta'); if (!ta) return; const t = `translate(${-ta.scrollLeft}px,${-ta.scrollTop}px)`;
    $('#cd-hl').style.transform = t; $('#cd-mk').style.transform = t; $('#cd-gut').style.transform = `translateY(${-ta.scrollTop}px)`;
  }
  // show one file in the editor
  function showTab(n, keepView) {
    if (!cur) return; const ta = $('#cd-ta');
    if (tab && ta && !keepView) tabView[cur.id + '/' + tab] = { s: ta.selectionStart, e: ta.selectionEnd, top: ta.scrollTop, left: ta.scrollLeft };
    if (!names().includes(n)) n = 'index.html';
    tab = n; const lib = isLib(n);
    ta.readOnly = lib; ta.classList.toggle('cd-ro', lib);
    if (lib && libText[n] == null) { ta.value = '// Loading ' + n + '…'; loadLib(n).then(() => { if (tab === n) showTab(n, true); }).catch(() => { if (tab === n) { ta.value = '// Couldn’t load ' + n + '. Check the internet.'; repaint(); } }); }
    else ta.value = getFile(n);
    ta.setAttribute('aria-label', 'Code: ' + n);
    ta.placeholder = n === 'index.html' ? '<!-- Your game code goes here. Ask ELIX on the left to write one, or type HTML yourself. -->' : '// ' + n;
    const v = tabView[cur.id + '/' + n]; if (v) { try { ta.setSelectionRange(v.s, v.e); } catch {} ta.scrollTop = v.top; ta.scrollLeft = v.left; } else { ta.scrollTop = 0; ta.scrollLeft = 0; }
    if (find.q) findAll(false);
    drawTabs(); repaint();
  }
  function drawTabs() {
    const box = $('#cd-tabs'); if (!box || !cur) return;
    box.replaceChildren(...names().map(n => {
      const f = fileOf(n), lib = !!(f && f.lib), ic = /\.html$/.test(n) ? '📄' : /\.js$/.test(n) ? '📜' : /\.css$/.test(n) ? '🎨' : /\.json$/.test(n) ? '🧾' : '📝';
      const ne = errMarks[n] ? Object.keys(errMarks[n]).length : 0;
      return h('div', { class: 'cd-tab' + (n === tab ? ' on' : '') + (lib ? ' lib' : ''), role: 'presentation' },
        h('button', { type: 'button', role: 'tab', 'aria-selected': String(n === tab), title: lib ? n + ': ' + LIBS[n].what + ' (read-only)' : n, onclick: () => showTab(n) }, ic + ' ' + n + (lib ? ' 🔒' : '') + (ne ? ' ⚠' : '')),
        n !== 'index.html' && !lib ? h('button', { type: 'button', class: 'cd-tx', title: 'Delete ' + n, 'aria-label': 'Delete ' + n, onclick: () => delFile(n) }, '×') : null);
    }), h('button', { type: 'button', class: 'cd-tab cd-tadd', title: 'Add a file (like game.js or style.css)', onclick: addFile }, '＋'));
    const lb = $('#cd-libbar'); if (lb) { lb.hidden = !isLib(tab); if (!lb.hidden) $('#cd-libtxt').textContent = `🔒 ${tab} is ${LIBS[tab].what}. It’s shared and read-only, so it stays up to date.`; }
  }
  async function addFile() {
    if (!cur) return; if ((cur.files || []).length >= MAXF) { ctx.toast(`Up to ${MAXF} extra files.`); return; }
    let n = await ctx.askText('New file name (like game.js, level2.js or style.css):', '', 'Add file'); if (n == null) return;
    n = String(n).trim().toLowerCase().replace(/\s+/g, '-');
    if (!okName(n)) { ctx.toast('Use letters, numbers and - in the name, ending in .js, .css, .json, .txt or .html'); return; }
    if (names().includes(n)) { ctx.toast('There’s already a file called ' + n); return; }
    remember('add ' + n);
    const start = /\.js$/.test(n) ? `// ${n}\n` : /\.css$/.test(n) ? `/* ${n} */\n` : /\.json$/.test(n) ? '{}\n' : '';
    cur.files = (cur.files || []).concat([{ n, c: start }]);
    // link it in index.html so it’s part of the game
    if (/\.js$/.test(n) && !new RegExp('src=["\']' + n.replace('.', '\\.')).test(cur.code)) {
      const tag = `<script src="${n}"></script>\n`; cur.code = /<script src="my-code\.js"><\/script>\n/.test(cur.code) ? cur.code.replace(/<script src="my-code\.js"><\/script>\n/, m => m + tag) : /<\/body>/i.test(cur.code) ? cur.code.replace(/<\/body>/i, tag + '</body>') : cur.code + '\n' + tag;
      log(`Added ${n} and a <script src="${n}"> line in index.html.`);
    } else if (/\.css$/.test(n) && !new RegExp('href=["\']' + n.replace('.', '\\.')).test(cur.code)) {
      const tag = `<link rel="stylesheet" href="${n}">\n`; cur.code = /<\/head>/i.test(cur.code) ? cur.code.replace(/<\/head>/i, tag + '</head>') : tag + cur.code;
      log(`Added ${n} and a <link href="${n}"> line in index.html.`);
    } else log(`Added ${n}.`);
    drawVers(); autosave(); showTab(n);
  }
  async function delFile(n) {
    if (!(await ctx.ask(`Delete ${n}? (You can get it back with 🕘 Versions while this page is open.)`, 'Delete', 'Keep'))) return;
    remember('delete ' + n); cur.files = (cur.files || []).filter(f => f.n !== n); if (!cur.files.length) cur.files = null;
    delete errMarks[n]; drawVers(); autosave(); showTab(tab === n ? 'index.html' : tab);
  }
  async function ownCopy() {
    const n = tab; if (!isLib(n)) return; let t;
    try { t = await loadLib(n); } catch { ctx.toast('Couldn’t load it. Check the internet.'); return; }
    if (ownSize(cur) + bytes(t) > MAXB) { ctx.toast('That would make your game too big.'); return; }
    if (!(await ctx.ask(`Make your own copy of ${n}? Then you can change it, but it won’t get Zanycade’s updates any more.`, 'Make my copy', 'Cancel'))) return;
    remember('own copy of ' + n); const f = fileOf(n); delete f.lib; f.c = t; drawVers(); autosave(); showTab(n, true); log('Now ' + n + ' is your own copy. Change anything you like.');
  }
  // change a file from code (ELIX, Back, tidy…): keeps a version first when why is given
  function setFile(n, code, why) {
    if (!cur || getFile(n) === code) return; remember(why); putFile(n, code);
    if (n === tab) { const ta = $('#cd-ta'); ta.value = code; repaint(); }
    drawVers(); autosave();
  }
  function setProject(snap, why) { remember(why); cur.code = snap.code; cur.files = fixFiles(snap.files); errMarks = {}; drawVers(); autosave(); showTab(names().includes(tab) ? tab : 'index.html', true); }
  function drawVers() {
    const s = $('#cd-vers'); if (!s) return;
    const t = d => new Date(d).toTimeString().slice(0, 5);
    s.replaceChildren(h('option', { value: '', text: vers.length ? `🕘 Versions (${vers.length})` : '🕘 No older versions yet' }), ...vers.map((v, i) => h('option', { value: String(i), text: `${t(v.at)} · before: ${v.why}` })).reverse());
    s.disabled = !vers.length; s.value = '';
  }
  // size of the finished game (what Publish sends)
  function gameSize() { let n = ownSize(cur); for (const f of cur.files || []) if (f.lib) n += libText[f.n] != null ? bytes(libText[f.n]) : LIBS[f.n].est; return n; }
  function meter() {
    const m = $('#cd-meter'); if (!m || !cur) return; const n = gameSize(), p = Math.min(100, n / MAXB * 100);
    m.querySelector('i').style.width = p.toFixed(1) + '%'; m.dataset.k = p > 95 ? 'err' : p > 75 ? 'warn' : '';
    m.title = `Your game is ${kb(n)} of the 2 MB a game can be` + (cur.files && cur.files.some(f => f.lib) ? ' (shared engine included).' : '.');
    $('#cd-mtxt').textContent = `${kb(n)} / 2 MB`;
  }

  // ---------- search and replace (Ctrl+F, Ctrl+H) ----------
  function findAll(move) {
    const ta = $('#cd-ta'), q = find.q; find.hits = [];
    if (q) { const src = ta.value.toLowerCase(), ql = q.toLowerCase(); let i = src.indexOf(ql); while (i >= 0 && find.hits.length < 5000) { find.hits.push(i); i = src.indexOf(ql, i + Math.max(1, ql.length)); } }
    if (move) { const at = ta.selectionStart; find.i = find.hits.findIndex(s => s >= at); if (find.i < 0) find.i = find.hits.length ? 0 : -1; }
    else if (find.i >= find.hits.length) find.i = find.hits.length - 1;
    findInfo(); marks();
  }
  function findInfo() { const c = $('#cd-fcount'); if (c) c.textContent = !find.q ? '' : find.hits.length ? `${find.i + 1} of ${find.hits.length}` : 'none'; }
  function findGo(d) {
    if (!find.hits.length) return; find.i = (find.i + d + find.hits.length) % find.hits.length;
    const ta = $('#cd-ta'), s = find.hits[find.i]; ta.setSelectionRange(s, s + find.q.length); scrollToPos(s); findInfo(); marks();
  }
  function scrollToPos(pos) {
    const ta = $('#cd-ta'), before = ta.value.slice(0, pos), line = before.split('\n').length - 1, col = pos - before.lastIndexOf('\n') - 1;
    const y = PAD + line * LH, x = PADL + col * CW;
    if (y < ta.scrollTop + LH || y > ta.scrollTop + ta.clientHeight - 2 * LH) ta.scrollTop = Math.max(0, y - ta.clientHeight / 2);
    if (x < ta.scrollLeft || x > ta.scrollLeft + ta.clientWidth - 40) ta.scrollLeft = Math.max(0, x - 60);
    syncScroll();
  }
  function openFind(rep) {
    const bar = $('#cd-find'), ta = $('#cd-ta'); bar.hidden = false;
    if (isLib(tab)) $('#cd-rrow').hidden = true; else if (rep) $('#cd-rrow').hidden = false;
    const sel = ta.value.slice(ta.selectionStart, ta.selectionEnd); if (sel && sel.length < 80 && !sel.includes('\n')) $('#cd-fq').value = sel;
    find.q = $('#cd-fq').value; findAll(true); $('#cd-fq').focus(); $('#cd-fq').select();
  }
  function closeFind() { $('#cd-find').hidden = true; find.q = ''; find.hits = []; marks(); $('#cd-ta').focus(); }
  function replaceOne() {
    if (isLib(tab) || !find.hits.length) return; const ta = $('#cd-ta'), s = find.hits[Math.max(0, find.i)];
    ta.focus(); ta.setSelectionRange(s, s + find.q.length); document.execCommand('insertText', false, $('#cd-fr').value);
    onEdit(); findAll(false); if (find.hits.length) { find.i = Math.max(0, find.hits.findIndex(x => x >= s + $('#cd-fr').value.length)); findGo(0); } $('#cd-fq').focus();
  }
  function replaceAll() {
    if (isLib(tab) || !find.hits.length) return; const ta = $('#cd-ta'), r = $('#cd-fr').value, n = find.hits.length;
    let out = '', last = 0; for (const s of find.hits) { out += ta.value.slice(last, s) + r; last = s + find.q.length; } out += ta.value.slice(last);
    ta.focus(); ta.select(); document.execCommand('insertText', false, out); if (ta.value !== out) ta.value = out;
    onEdit(); findAll(false); log(`Replaced ${n} time${n > 1 ? 's' : ''}.`); $('#cd-fq').focus();
  }

  // ---------- autocomplete ----------
  const WORDS = ['function', 'return', 'const', 'let', 'while', 'for (let i = 0; i < 10; i++) {', 'if (', 'else', 'true', 'false', 'null', 'new', 'this',
    'Math.random()', 'Math.floor(', 'Math.round(', 'Math.min(', 'Math.max(', 'Math.abs(', 'Math.sin(', 'Math.cos(', 'Math.atan2(', 'Math.hypot(', 'Math.PI', 'Math.sqrt(',
    'console.log(', 'document.getElementById(', 'document.querySelector(', 'document.createElement(', 'document.body', 'addEventListener(', "addEventListener('keydown', e => {", "addEventListener('pointerdown', e => {",
    'requestAnimationFrame(', 'setTimeout(', 'setInterval(', 'clearInterval(', 'localStorage.getItem(', 'localStorage.setItem(', 'innerWidth', 'innerHeight', 'performance.now()',
    'ctx.fillRect(', 'ctx.fillStyle', 'ctx.strokeStyle', 'ctx.lineWidth', 'ctx.beginPath()', 'ctx.arc(', 'ctx.fill()', 'ctx.stroke()', 'ctx.fillText(', 'ctx.font', 'ctx.textAlign', 'ctx.drawImage(', 'ctx.clearRect(', 'ctx.save()', 'ctx.restore()', 'ctx.translate(', 'ctx.rotate(', 'ctx.moveTo(', 'ctx.lineTo(', 'ctx.globalAlpha',
    'canvas.width', 'canvas.height', 'getContext(\'2d\')', 'e.key', 'e.clientX', 'e.clientY', 'e.preventDefault()', 'textContent', 'innerHTML', 'style.', 'classList.add(', 'push(', 'splice(', 'forEach(', 'filter(', 'length',
    "game.on('start', () => {", "game.on('update', dt => {", "game.on('kill', e => {", "game.on('win', () => {", "game.on('lose', () => {", "game.on('hurt', dmg => {", "game.on('shoot', w => {", "game.on('wave', n => {", "game.on('level', n => {", "game.on('boss', e => {", "game.on('spawn', e => {", "game.on('pickup', k => {", "game.on('checkpoint', n => {", "game.on('build', tower => {",
    'game.say(', 'game.box(', 'game.sprite(', 'game.burst(', 'game.shake(', 'game.sound(', 'game.score', 'game.kills', 'game.level', 'game.R', 'game.R.lives', 'game.R.boss', 'game.R.speed', 'game.spawnEnemy(', 'game.player()', 'game.addPickup(', 'game.enemies()', 'game.win()', 'game.lose()', 'game.hitStop(', 'game.scene', 'game.THREE', 'game.camera', 'game.state'];
  function acHide() { const b = $('#cd-ac'); if (b) b.hidden = true; ac = null; }
  function acShow() {
    const ta = $('#cd-ta'); if (!ta || ta.readOnly || /\.(json|txt)$/.test(tab)) return acHide();
    const pos = ta.selectionStart, before = ta.value.slice(Math.max(0, pos - 60), pos), m = before.match(/[\w$.']{2,}$/); if (!m || /^\d/.test(m[0])) return acHide();
    const pre = m[0].replace(/^'+/, ''), pl = pre.toLowerCase(); if (pre.length < 2) return acHide();
    const mine = new Set((ta.value.match(/\b[a-zA-Z_$][\w$]{3,}\b/g) || []).slice(0, 4000));
    const all = [...new Set([...WORDS, ...mine])].filter(w => w.toLowerCase().startsWith(pl) && w !== pre).sort((a, b) => a.length - b.length).slice(0, 8);
    if (!all.length) return acHide();
    ac = { pre, items: all, i: 0, at: pos };
    const lines = ta.value.slice(0, pos).split('\n'), line = lines.length - 1, col = lines[line].length - pre.length;
    const b = $('#cd-ac'), area = $('#cd-area').getBoundingClientRect();
    let x = PADL + col * CW - ta.scrollLeft, y = PAD + (line + 1) * LH - ta.scrollTop + 2;
    if (y + 8 * 24 > area.height) y = Math.max(0, y - LH - 4 - all.length * 24);
    b.style.left = Math.max(0, Math.min(x, area.width - 260)) + 'px'; b.style.top = y + 'px'; b.hidden = false; acDraw();
  }
  function acDraw() { const b = $('#cd-ac'); b.replaceChildren(...ac.items.map((w, i) => h('div', { class: 'cd-aci' + (i === ac.i ? ' on' : ''), role: 'option', onmousedown: e => { e.preventDefault(); ac.i = i; acPick(); } }, h('b', { text: w.slice(0, ac.pre.length) }), w.slice(ac.pre.length)))); }
  function acPick() {
    if (!ac) return; const ta = $('#cd-ta'), w = ac.items[ac.i], pos = ta.selectionStart;
    ta.setSelectionRange(pos - ac.pre.length, pos); let ins = w;
    if (w.endsWith('{')) { const ind = (ta.value.slice(0, pos).split('\n').pop().match(/^\s*/) || [''])[0]; ins = w + '\n' + ind + '  \n' + ind + (/^(?:game\.on|addEventListener)/.test(w) ? '});' : '}'); }
    document.execCommand('insertText', false, ins);
    if (w.endsWith('{')) { const ind = (ta.value.slice(0, pos).split('\n').pop().match(/^\s*/) || [''])[0], p = pos - ac.pre.length + w.length + 1 + ind.length + 2; ta.setSelectionRange(p, p); }
    acHide(); onEdit();
  }

  // ---------- tidy (re-indent by brackets) ----------
  function tidyJs(src, base) {
    let st = null; const out = [], stack = []; // stack: the line each open bracket was on
    const level = () => { let n = 0, last = -1; for (const l of stack) if (l !== last) { n++; last = l; } return n; };
    src.split('\n').forEach((raw, ln) => {
      const t = raw.trim(), s0 = st; let other = false, ind = -1;
      for (let i = 0; i < t.length; i++) {
        const c = t[i], n = t[i + 1];
        if (st === '/*') { if (c === '*' && n === '/') { st = null; i++; } continue; }
        if (st) { if (c === '\\') { i++; continue; } if (c === st) st = null; continue; }
        if (c === '/' && n === '/') break;
        if (c === '/' && n === '*') { st = '/*'; i++; continue; }
        if (c === '"' || c === "'" || c === '`') { if (ind < 0) ind = level(); st = c; other = true; continue; }
        if ('}])'.includes(c)) { stack.pop(); if (!other) continue; }
        if (ind < 0 && c !== ' ' && c !== '\t') ind = level();
        if ('{[('.includes(c)) stack.push(ln);
        if (c !== ' ' && c !== '\t') other = true;
      }
      if (ind < 0) ind = level();
      if (st === '"' || st === "'") st = null;
      if (s0 === '`' || (s0 === '/*' && !/^\*/.test(t))) out.push(raw.replace(/\s+$/, ''));
      else if (!t) out.push('');
      else out.push(base + '  '.repeat(ind) + (s0 === '/*' ? ' ' : '') + t);
    });
    return out.join('\n');
  }
  function tidy() {
    if (!cur || isLib(tab)) return; const ta = $('#cd-ta'), src = ta.value; let out;
    if (/\.json$/.test(tab)) { try { out = tab === 'recipe.json' ? prettyRecipe(JSON.parse(src)) : JSON.stringify(JSON.parse(src), null, 2) + '\n'; } catch (e) { log('Can’t tidy: ' + tab + ' has a mistake (' + e.message + ').', 'err'); return; } }
    else if (/\.(js|css)$/.test(tab)) out = tidyJs(src, '');
    else if (/\.html$/.test(tab)) out = src.replace(/(^[ \t]*)(<(script|style)\b(?![^>]*\bsrc=)[^>]*>)([\s\S]*?)(<\/\3>)/gim, (m, ind, open, tg, body, close) => {
      if (/application\/json/i.test(open)) return m;
      const inner = tidyJs(body.replace(/^\n/, '').replace(/\n[ \t]*$/, ''), ind + '  ');
      return ind + open + '\n' + inner + '\n' + ind + close;
    });
    else return;
    if (out === src) { log('Already tidy. ✨'); return; }
    const top = ta.scrollTop; ta.focus(); ta.select(); document.execCommand('insertText', false, out); if (ta.value !== out) ta.value = out; ta.scrollTop = top;
    onEdit(); log('Tidied the spacing in ' + tab + '. ✨ (Ctrl+Z undoes it.)');
  }

  // ---------- running: a locked frame (scripts only; no internet, no site storage, no sign-in) ----------
  const CSP = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\' \'unsafe-eval\' https://cdn.jsdelivr.net; style-src \'unsafe-inline\'; img-src data: blob:; media-src data: blob:; font-src data:; worker-src blob:">';
  const CON = '<script>(function(){function s(k,a){try{parent.postMessage({zc:1,k:k,m:[].map.call(a,function(x){try{return x&&typeof x=="object"?JSON.stringify(x):String(x)}catch(e){return String(x)}}).join(" ").slice(0,300)},"*")}catch(e){}}["log","info","warn","error"].forEach(function(k){var o=console[k];console[k]=function(){s(k,arguments);return o.apply(console,arguments)}});addEventListener("error",function(e){s("error",[(e.message||"Error")+(e.lineno?" (line "+e.lineno+")":"")])});addEventListener("unhandledrejection",function(e){s("error",["Promise: "+(e.reason&&e.reason.message||e.reason)])});document.addEventListener("securitypolicyviolation",function(e){s("warn",["Blocked "+(e.blockedURI||"something")+": games made here can’t use the internet."])});addEventListener("load",function(){s("ready",[""])});addEventListener("message",function(e){if(!e.data||e.data.zsnap!==1||window.__zsnapOwn)return;try{var c=[].slice.call(document.querySelectorAll("canvas")).sort(function(a,b){return b.width*b.height-a.width*a.height})[0];if(c)parent.postMessage({zsnap:2,url:c.toDataURL("image/jpeg",0.8)},"*")}catch(_){}})})();<\/script>';
  const avatarTag = () => { try { return window.ZanyAvatar ? '<script>window.ZANY_AVATAR=' + JSON.stringify(window.ZanyAvatar.local()).replace(/</g, '\\u003c') + ';<\/script>' : ''; } catch { return ''; } };
  // put the files together into one HTML file; map[] says which file each line came from
  // ▶ Try on an Engine API card: run the game once with the example added (my-code.js is not changed), and start playing
  let tryCode = null;
  async function tryEx(code) {
    if (!cur || !isEngine(cur)) return; tryCode = code; try { await run(); } finally { tryCode = null; }
    const f = $('#cd-frame'); if (f) f.addEventListener('load', () => setTimeout(() => { try { f.contentWindow.postMessage({ zplay: 1 }, '*'); } catch {} }, 600), { once: true });
    log('🧪 Trying the example (not saved). Like it? Press Insert to keep it in my-code.js.', 'info');
  }
  async function bundle(p) {
    p = p || cur; const files = new Map((p.files || []).map(f => [f.n, f])), idx = p.code;
    for (const f of files.values()) if (f.lib) await loadLib(f.n);
    const pieces = []; let last = 0, line = 1;
    const lineAt = i => { let n = 1; for (let k = idx.indexOf('\n'); k >= 0 && k < i; k = idx.indexOf('\n', k + 1)) n++; return n; };
    const re = /<script\b([^>]*?)\s+src\s*=\s*["']([^"'<>]+)["']([^>]*)>\s*<\/script\s*>|<link\b[^>]*?\bhref\s*=\s*["']([^"'<>]+)["'][^>]*>/gi; let m;
    while ((m = re.exec(idx))) {
      const nm = (m[2] || m[4] || '').replace(/^\.\//, ''), f = files.get(nm);
      if (!f || (m[4] && !/rel\s*=\s*["']?stylesheet/i.test(m[0]))) continue;
      pieces.push({ text: idx.slice(last, m.index), file: 'index.html', from: lineAt(last) });
      let body = (f.lib ? libText[f.n] : f.c) || ''; const css = !!m[4];
      if (tryCode && nm === 'my-code.js') { const e = body.lastIndexOf('}'); body = e > 0 ? body.slice(0, e) + '\n  // ▶ trying an example (not saved)\n  ' + tryCode.replace(/\n/g, '\n  ') + '\n' + body.slice(e) : body; }
      // data-zfile names your own files inside the finished game, so a published ELIX game can be remixed back into Studio
      pieces.push({ text: css ? '<style>' : '<script' + (m[1] + m[3]).replace(/\s+/g, ' ').replace(/\s+$/, '') + (f.lib ? '' : ' data-zfile="' + nm.replace(/[^\w.-]/g, '') + '"') + '>', file: 'index.html', from: lineAt(m.index) });
      pieces.push({ text: css ? body.replace(/<\/style/gi, '<\\/style') : body.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--'), file: nm, from: 1 });
      pieces.push({ text: css ? '</style>' : '</script>', file: 'index.html', from: lineAt(m.index + m[0].length) });
      last = m.index + m[0].length;
    }
    pieces.push({ text: idx.slice(last), file: 'index.html', from: lineAt(last) });
    const map = []; let html = '';
    for (const pc of pieces) { map.push({ at: line, file: pc.file, from: pc.from }); html += pc.text; line += (pc.text.match(/\n/g) || []).length; }
    return { html, map };
  }
  function whereIs(n) { let hit = null; for (const s of lineMap) { if (s.at <= n) hit = s; else break; } return hit ? { file: hit.file, line: hit.from + (n - hit.at) } : null; }
  async function run() {
    if (!cur) return; const me = ++runN;
    const box = $('#cd-stage');
    if (!cur.code.trim()) { box.replaceChildren(h('div', { class: 'cd-empty' }, h('b', { text: 'Nothing to run yet' }), h('span', { text: 'Ask ELIX for a game on the left, or type HTML in the middle.' }))); running = false; tb(); return; }
    clearLog(); errMarks = {}; drawTabs(); repaint();
    let doc;
    try { doc = await bundle(); } catch (e) { if (me !== runN) return; box.replaceChildren(h('div', { class: 'cd-empty' }, h('b', { text: 'Couldn’t load the game engine' }), h('span', { text: 'Check the internet, then press ▶ Run again.' }))); log('Couldn’t load engine.js (' + e.message + ').', 'err'); running = false; tb(); return; }
    if (me !== runN || !cur) return;
    box.replaceChildren();
    const f = h('iframe', { id: 'cd-frame', sandbox: 'allow-scripts allow-pointer-lock', allow: 'autoplay; fullscreen; gamepad', title: 'Your game: ' + cur.name });
    readyAt = 0; lineMap = doc.map; f.srcdoc = CSP + (ctx.sandboxShim || '') + avatarTag() + CON + doc.html;
    box.append(f); running = true; tb(); log('▶ Running “' + cur.name + '”', 'info'); meter();
    setTimeout(() => { try { f.focus(); } catch {} }, 150);
  }
  function stop() { runN++; const box = $('#cd-stage'); if (!box) return; box.replaceChildren(h('div', { class: 'cd-empty' }, h('b', { text: 'Stopped' }), h('span', { text: 'Press ▶ Run (Ctrl+Enter) to play.' }))); running = false; tb(); }
  function tb() { const r = $('#cd-run'), s = $('#cd-stop'); if (r) r.textContent = running ? '↻ Restart' : '▶ Run'; if (s) s.disabled = !running; }
  addEventListener('message', e => {
    const f = $('#cd-frame'); if (!f || e.source !== f.contentWindow || !e.data || e.data.zc !== 1) return;
    if (e.data.k === 'ready') { readyAt = Date.now(); return; }
    let m = String(e.data.m || ''), at = null; const k = e.data.k === 'error' ? 'err' : e.data.k === 'warn' ? 'warn' : 'info';
    const lm = m.match(/\(line (\d+)\)\s*$/);
    if (lm) { at = whereIs(+lm[1]); if (at) { m = m.replace(/\(line \d+\)\s*$/, `(${at.file} line ${at.line})`); if (k === 'err') { (errMarks[at.file] = errMarks[at.file] || {})[at.line] = m; drawTabs(); if (at.file === tab) { $('#cd-gut').dataset.k = ''; repaint(); } } } }
    log(m, k, at);
  });
  function log(m, k, at) {
    logs.push({ m: String(m).slice(0, 300), k: k || 'info', t: new Date().toTimeString().slice(0, 8), at: at || null }); if (logs.length > 200) logs.shift();
    const c = $('#cd-log'); if (!c) return;
    c.replaceChildren(...logs.slice(-80).map(l => h('div', { class: 'st-log st-log-' + l.k + (l.at ? ' cd-jump' : ''), title: l.at ? 'Show ' + l.at.file + ' line ' + l.at.line : null, onclick: l.at ? () => jump(l.at.file, l.at.line) : null }, h('time', { text: l.t }), h('span', { text: l.m }))));
    c.scrollTop = c.scrollHeight;
    const n = logs.filter(l => l.k === 'err').length, b = $('#cd-errs'); if (b) { b.textContent = n ? `⚠ ${n} error${n > 1 ? 's' : ''}` : ''; b.hidden = !n; }
  }
  function jump(file, line) {
    if (!cur || !names().includes(file)) return; showTab(file); const ta = $('#cd-ta'), ls = ta.value.split('\n');
    let s = 0; for (let i = 0; i < Math.min(line - 1, ls.length); i++) s += ls[i].length + 1;
    ta.focus(); ta.setSelectionRange(s, s + (ls[line - 1] || '').length); scrollToPos(s);
  }
  function clearLog() { logs = []; log('Console cleared. console.log() from your game shows up here.'); logs = logs.slice(-1); }
  // a square picture of the running game, for the cover
  function snap() {
    return new Promise(res => {
      const f = $('#cd-frame'); if (!f || !running) return res(null);
      const done = url => { removeEventListener('message', on); clearTimeout(tm); if (!url) return res(null);
        const im = new Image(); im.onload = () => { try {
          const s = Math.min(im.width, im.height); if (s < 40) return res(null);
          const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 512, 512);
          const d = g.getImageData(0, 0, 512, 512).data; let mn = 255, mx = 0; for (let i = 0; i < d.length; i += 4 * 97) { const v = d[i] + d[i + 1] + d[i + 2]; mn = Math.min(mn, v); mx = Math.max(mx, v); }
          if (mx - mn < 30) return res(null); // all one color: probably nothing drawn
          c.toBlob(b => res(b), 'image/jpeg', 0.86);
        } catch { res(null); } }; im.onerror = () => res(null); im.src = url; };
      const on = e => { if (e.source === f.contentWindow && e.data && e.data.zsnap === 2 && typeof e.data.url === 'string' && /^data:image\/(png|jpeg);/.test(e.data.url)) done(e.data.url); };
      const tm = setTimeout(() => done(null), 1500); addEventListener('message', on);
      try { f.contentWindow.postMessage({ zsnap: 1 }, '*'); } catch { done(null); }
    });
  }

  // ---------- ELIX chat ----------
  function say(who, text, extra) {
    cur.chat.push({ who, text: String(text).slice(0, 1500) }); cur.chat = cur.chat.slice(-30);
    drawChat(extra); autosave();
  }
  // ELIX's look (preview/elix/elix.js): the gold core avatar; it spins faster while ELIX is thinking
  const AV = () => E().ui ? E().ui.avatar() : h('span', { class: 'cd-av', 'aria-hidden': 'true', text: '✦' });
  function drawChat(extra) {
    const box = $('#cd-msgs'); if (!box || !cur) return;
    if (E().ui) E().ui.think(busy);
    const items = cur.chat.map(m => h('div', { class: 'cd-msg cd-' + (m.who === 'me' ? 'me' : 'bot') }, m.who === 'echo' ? AV() : null, h('p', { text: m.text })));
    if (!cur.chat.length) items.push(h('div', { class: 'cd-msg cd-bot' }, AV(), h('p', { text: (E().welcome || E().helpText)(/^ko/i.test(navigator.language || '')) })));
    if (extra && extra.gallery || !cur.code && !(extra && extra.chips)) items.push(h('div', { class: 'cd-gal' }, ...E().GAL.map(([ic, ko, en, q]) => h('button', { type: 'button', class: 'cd-gi', title: 'Make a ' + en + ' game', onclick: () => send(extra && extra.K ? ko + ' 만들어줘' : 'make a ' + q + ' game') }, h('span', { text: ic }), h('small', { text: extra && extra.K ? ko : en })))));
    const rec = isEngine(cur) ? recipeOf(cur) : null;
    const ch = (extra && extra.chips) || (rec ? E().chips3(rec, false) : cur.code ? E().editChips(false) : null);
    if (ch) items.push(h('div', { class: 'cd-chips' }, ...ch.map(c => h('button', { type: 'button', class: 'st-cat', onclick: () => send(c) }, c))));
    if (extra && extra.smart && !E().smart.state.ready) items.push(h('div', { class: 'cd-chips' }, h('button', { type: 'button', class: 'st-cat cd-smartbtn', onclick: smartAsk }, '🧠 Turn on Smart ELIX')));
    if (busy) items.push(h('div', { class: 'cd-msg cd-bot cd-typing' }, AV(), h('p', { id: 'cd-live', text: '…' })));
    box.replaceChildren(...items); box.scrollTop = box.scrollHeight;
  }
  const cleanName = t => String(t || '').replace(/[^\p{L}\p{N} '!?.-]/gu, '').slice(0, 30).trim();
  function nameFrom(title) { if (cur.renamed || !title) return; const n = cleanName(title); if (n) { cur.name = n; $('#cd-name').value = n; } }
  async function send(text) {
    text = String(text || '').trim().slice(0, 400); if (!text || busy || !cur) return;
    const inp = $('#cd-in'); if (inp) inp.value = '';
    say('me', text);
    const K = E().isKo(text), eng = isEngine(cur), rec = eng ? recipeOf(cur) : null;
    let r;
    if (eng && rec === false) {
      r = E().reply(text, {}) || { say: '…' };
      if (!(r.recipe && r.newGame) && !r.code) { say('echo', K ? 'recipe.json에 틀린 곳이 있어서 읽을 수 없어요. 고치거나 🕘 버전에서 예전 것으로 돌아가 보세요. (✨ 정리 버튼이 어디가 틀렸는지 알려 줘요.)' : 'I can’t read recipe.json: there’s a mistake in it. Fix it, or go back with 🕘 Versions. (✨ Tidy tells you what’s wrong.)', { K }); return; }
    } else r = E().reply(text, { code: cur.code, params: cur.params, recipe: rec || null, history: vers || [] }) || { say: '…' };
    if (r.smart && E().smart.state.ready) return smartSend(text, K);
    if (r.undo) { // "undo" / "go back" / "되돌려": the game before the last change
      if (!vers.length) { say('echo', K ? '되돌릴 게 없어요. 아직 바꾼 게 없거든요!' : 'Nothing to undo yet: we haven’t changed anything!', { K }); return; }
      const v = vers.pop(); cur.code = v.code; cur.files = fixFiles(v.files); errMarks = {}; drawVers(); autosave(); showTab(names().includes(tab) ? tab : 'index.html', true); run();
      say('echo', (K ? '↩️ 되돌렸어요: “' : '↩️ Undone: “') + (v.why || '?') + (K ? '” 하기 전으로 돌아갔어요.' : '” is gone, back to how it was before.'), { K, chips: r.chips }); return; }
    busy = true; drawChat(); await new Promise(res => setTimeout(res, r.code || r.recipe ? 450 : 200)); busy = false;
    if (!cur) return;
    if (r.recipe) {
      const rj = prettyRecipe(r.recipe);
      if (eng) setFile('recipe.json', rj, text.slice(0, 40));
      else { setProject({ code: shell(r.recipe.title, r.recipe.lang), files: [{ n: 'recipe.json', c: rj }, { n: 'my-code.js', c: MYCODE(K) }, { n: 'engine.js', lib: 'engine.js' }, { n: 'avatar.js', lib: 'avatar.js' }] }, text.slice(0, 40)); showTab('recipe.json'); }
      cur.params = null; nameFrom(r.recipe.title); run();
      if (r.newGame && innerWidth <= 760) setTimeout(() => { const g = $('.cd-run'); if (g) g.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 900); // phone: show the new game; the reply is just below
    } else if (r.code) {
      if (eng) setProject({ code: r.code, files: null }, text.slice(0, 40)); else setFile('index.html', r.code, text.slice(0, 40));
      if (tab !== 'index.html') showTab('index.html');
      if (r.params) cur.params = r.params; if (r.params) nameFrom(r.params.title); run();
    }
    say('echo', r.say, { ...r, K });
  }
  const SMART_CTX = rec => `The game object has: game.R (the recipe, can be changed inside myCode before the game starts: ${JSON.stringify(rec || {}).slice(0, 900)}),
game.on(event, fn) with events start, update(dt), kill(enemy), win, lose, hurt(damage), shoot(weapon), wave(n), level(n), boss(enemy), spawn(enemy), pickup(kind), checkpoint(n), build(tower);
game.say(text, seconds), game.box(x, y, z, w, h, d, '#color') adds a solid box (use inside game.on('start')), game.sprite('emoji', x, y, z, size), game.burst(x, y, z, '#color', count), game.shake(0.5), game.sound(name: coin, jump, pop, boom, win, zap, power),
game.score (number, add to it), game.kills, game.level, game.spawnEnemy({ x, z, boss }), game.addPickup(kind: heart|shield|speed|double, x, z), game.player(), game.enemies(), game.win(), game.lose(), game.THREE, game.scene.
Recipe keys: genre blaster|obby|racer|defense|space|sport (sport baseball|bowling|golf|tennis|archery, skin cricket|softball|pingpong|badminton|volleyball|darts; levels = innings/frames/holes/sets/rounds), seed (a number for the map layout), map city|forest|desert|snow|moon|castle|beach|lava|candy, time day|sunset|night, look normal|neon|toon, enemy robot|zombie|alien|slime|ghost|skeleton|dino|spider|pumpkin|bee|ninja|yeti|bots|mix (mix = all kinds), goal fight|escape|soccer|basketball|wall (blaster; escape = a maze with keys and an exit; soccer/basketball = a ball and teams: bots = teammates, rivals = other team; wall = protect a crystal, build walls between waves) or fight|trial|adventure (obby; trial = timed run with medals and a ghost; adventure = gems, secret stars, boss arena at the end), course classic|zigzag|tower|rooftops (obby), boss, bossSize 1-3, story (one short line shown on the title), coins 0-3 (obby), levels 0-10, bots 0-6, lives, doubleJump, jetpack, weapons [blaster, shotgun, laser, rocket, freeze, sword], speed 0.4-2.5, gravity 0.3-2, difficulty 1-3, laps 1-9, rivals 0-7, money (defense) 50-5000, size 1-3, extras { tree: 5, heart: 2 } (blaster and obby; trees and other things also beside race tracks and around tower defense maps; heart/shield/fast/dbl work in every kind: on the race road, as bubbles to click each tower defense wave, floating by in space). size also sets the tower defense board (13×9, 18×12, 24×15). myEnemy { base: slime, color: "#9b5de5", size 0.5-2, speed 0.4-2, hp 0.4-3, jump, fly, shoot: true, name } changes how that enemy kind looks and acts (blaster, maze, tower defense).`;
  async function smartSend(text, K) {
    busy = true; drawChat(); const eng = isEngine(cur);
    const onRaw = raw => { const el = $('#cd-live'); if (el) { const lines = (raw.match(/\n/g) || []).length; el.textContent = (K ? '✏️ 코드를 쓰는 중… ' : '✏️ Writing code… ') + lines + (K ? '줄' : ' lines'); } };
    try {
      let r;
      if (eng) { if (!fileOf('my-code.js')) cur.files.push({ n: 'my-code.js', c: MYCODE(K) }); r = await E().smart.ask(text, getFile('my-code.js'), onRaw, { file: 'my-code.js', context: SMART_CTX(recipeOf(cur)) }); }
      else r = await E().smart.ask(text, cur.code, onRaw);
      busy = false; if (!cur) return;
      if (r.code) {
        if (bytes(r.code) > MAXB) { say('echo', K ? '코드가 너무 커서(2MB 넘음) 넣지 않았어요.' : 'That code was too big (over 2 MB), so I didn’t put it in.'); return; }
        if (eng) { setFile('my-code.js', r.code, text.slice(0, 40)); showTab('my-code.js'); } else { setFile('index.html', r.code, text.slice(0, 40)); cur.params = null; }
        run();
      }
      say('echo', r.say);
    } catch (e) { busy = false; say('echo', K ? '똑똑한 엘릭스가 지금 답하지 못했어요. 다시 해 볼래요?' : 'Smart ELIX couldn’t answer just now. Try again?'); }
  }
  // Smart ELIX: downloads an AI model to this computer once (asks first)
  async function smartAsk() {
    const S = E().smart;
    if (!S.supported()) { ctx.toast('Smart ELIX needs a browser with WebGPU (like Chrome on a laptop). ELIX still works without it!'); return; }
    const ok = await ctx.ask(`Smart ELIX downloads an AI model (about ${S.TIERS.small.size}) onto this computer, once. It runs here: nothing you type is sent anywhere. Big download, so ask a grown-up first. Turn it on?`);
    if (!ok) return;
    const b = $('#cd-smart'); b.disabled = true;
    const done = await S.start('small', p => { b.textContent = `🧠 Loading ${Math.round(p * 100)}%`; });
    b.disabled = false; smartBtn();
    if (done) say('echo', 'Smart ELIX is on! 🧠 Now I can try ideas the quick way can’t. In 3D games I write them into my-code.js.');
    else ctx.toast(S.state.err === 'nogpu' ? 'This computer can’t run Smart ELIX (no WebGPU).' : S.state.err === 'memory' ? 'This computer doesn’t have enough graphics memory for Smart ELIX.' : 'Couldn’t load Smart ELIX. Check the internet and try again.');
  }
  function smartBtn() { const b = $('#cd-smart'), on = E().smart.state.ready; if (!b) return; b.textContent = on ? '🧠 Smart: on' : '🧠 Smart ELIX'; b.setAttribute('aria-pressed', String(on)); b.title = on ? 'Smart ELIX is on (runs on this computer). Click to turn it off.' : 'Turn on Smart ELIX: an AI model that runs on this computer (about 1.2 GB download, once)'; }

  // ---------- help drawer: what you can write, with Insert buttons; and pictures, sounds and colors ----------
  const SNIP3D = [
    ['Say something at the start', "game.on('start', () => game.say('Let’s go!', 2));", 'A big message on the screen for 2 seconds.'],
    ['Put a box', "game.on('start', () => {\n    game.box(0, 1, -8, 2, 2, 2, '#ff66cc');   // x, y, z, width, height, depth, color\n  });", 'A solid box you can stand on. y is up.'],
    ['Make a tower of boxes', "game.on('start', () => {\n    for (let i = 0; i < 6; i++) game.box(6, 0.5 + i, -6, 1, 1, 1, i % 2 ? '#ffd84d' : '#4dd2ff');\n  });", 'A loop that stacks 6 boxes.'],
    ['An emoji picture', "game.on('start', () => game.sprite('🌈', 0, 6, -12, 5));", 'A flat picture that always faces you.'],
    ['Bonus points', "game.on('kill', e => { game.score += 5; });", 'Every pop gives 5 more points.'],
    ['Confetti when you win', "game.on('win', () => game.burst(0, 2, 0, '#ffd84d', 80));", 'A burst of sparkles.'],
    ['Every 10 seconds', "let timer = 0;\n  game.on('update', dt => {\n    timer += dt;\n    if (timer > 10) { timer = 0; game.say('10 more seconds!'); }\n  });", "update runs every frame; dt is the seconds since the last one."],
    ['Extra enemy', "game.on('wave', n => game.spawnEnemy({ x: 0, z: -20 }));", 'One more enemy every wave.'],
    ['A heart pickup', "game.on('start', () => game.addPickup('heart', 4, -4));", 'Kinds: heart, shield, speed, double.'],
    ['Shake and boom', "game.on('hurt', dmg => { game.shake(0.6); game.sound('boom'); });", 'Sounds: coin, jump, pop, boom, win, zap, power, hit, click.'],
    ['Low gravity', 'game.R.gravity = 0.4;', 'Jump way higher. 1 is normal, 2 is heavy.'],
    ['A ring of rainbows', "game.on('start', () => {\n    for (let i = 0; i < 8; i++) {\n      const a = i / 8 * Math.PI * 2;\n      game.sprite('🌈', Math.cos(a) * 14, 4, Math.sin(a) * 14, 3);\n    }\n  });", 'Math.cos and Math.sin go around a circle.'],
    ['A jump pad', "game.on('start', () => game.box(5, 0.05, -5, 3, 0.1, 3, '#b28bff'));\n  game.on('update', () => {\n    const p = game.player();\n    if (Math.abs(p.pos.x - 5) < 1.5 && Math.abs(p.pos.z + 5) < 1.5 && p.pos.y < 0.5) p.vel.y = 25;\n  });", 'Step on the purple pad to fly up.'],
    ['Score on every wave', "game.on('wave', n => game.say('Wave ' + n + ' · ' + game.score + ' points', 2));", 'Waves happen in blaster and survival games.'],
    ['Change the recipe in code', 'game.R.lives = 9;\n  game.R.doubleJump = true;', 'Runs before the game starts. 📚 Recipe shows every choice.']];
  const SNIP2D = [
    ['Canvas + game loop', "const canvas = document.createElement('canvas');\ndocument.body.append(canvas);\nconst ctx = canvas.getContext('2d');\nfunction fit() { canvas.width = innerWidth; canvas.height = innerHeight; }\naddEventListener('resize', fit); fit();\nlet last = performance.now();\nfunction loop(now) {\n  const dt = Math.min(0.05, (now - last) / 1000); last = now;\n  ctx.fillStyle = '#123'; ctx.fillRect(0, 0, canvas.width, canvas.height);\n  // move and draw things here\n  requestAnimationFrame(loop);\n}\nrequestAnimationFrame(loop);", 'The start of almost every game.'],
    ['Keys that are held down', "const keys = {};\naddEventListener('keydown', e => { keys[e.key] = true; });\naddEventListener('keyup', e => { keys[e.key] = false; });\n// in the loop: if (keys.ArrowLeft) x -= 200 * dt;", 'Smooth moving with arrow keys.'],
    ['Tap or click', "addEventListener('pointerdown', e => {\n  console.log('tapped at', e.clientX, e.clientY);\n});", 'Works with a mouse and on phones.'],
    ['Do two things touch?', 'function hits(a, b) {\n  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;\n}', 'Box collision for things with x, y, w, h.'],
    ['Keep the best score', "let best = +localStorage.getItem('best') || 0;\nfunction saveBest(score) { if (score > best) { best = score; localStorage.setItem('best', best); } }", 'Remembers it while the game is open.'],
    ['Draw a circle', "ctx.fillStyle = '#ffd84d';\nctx.beginPath(); ctx.arc(100, 100, 30, 0, Math.PI * 2); ctx.fill();", 'x, y, radius.'],
    ['Random number', 'const r = Math.floor(Math.random() * 10);   // 0 to 9', '']];
  const SOUNDS = {
    coin: 'o.type = "square"; o.frequency.setValueAtTime(988, t); o.frequency.setValueAtTime(1319, t + 0.07); g.gain.setValueAtTime(0.15, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3); o.start(t); o.stop(t + 0.3);',
    jump: 'o.type = "square"; o.frequency.setValueAtTime(300, t); o.frequency.exponentialRampToValueAtTime(700, t + 0.15); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2); o.start(t); o.stop(t + 0.2);',
    laser: 'o.type = "sawtooth"; o.frequency.setValueAtTime(1600, t); o.frequency.exponentialRampToValueAtTime(200, t + 0.18); g.gain.setValueAtTime(0.1, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2); o.start(t); o.stop(t + 0.2);',
    hurt: 'o.type = "sawtooth"; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.3); g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35); o.start(t); o.stop(t + 0.35);',
    powerup: 'o.type = "triangle"; [523, 659, 784, 1047].forEach((f, i) => o.frequency.setValueAtTime(f, t + i * 0.08)); g.gain.setValueAtTime(0.15, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45); o.start(t); o.stop(t + 0.45);',
    boom: 'o.type = "sine"; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.5); g.gain.setValueAtTime(0.4, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.6); o.start(t); o.stop(t + 0.6);',
    blip: 'o.type = "sine"; o.frequency.setValueAtTime(880, t); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.1); o.start(t); o.stop(t + 0.1);' };
  const soundFn = n => `function sound${n[0].toUpperCase() + n.slice(1)}() {\n  const A = window.sfx = window.sfx || new AudioContext(), t = A.currentTime, o = A.createOscillator(), g = A.createGain();\n  o.connect(g); g.connect(A.destination);\n  ${SOUNDS[n]}\n}\n`;
  const EMOJI = [['🐸', 'frog'], ['🐱', 'cat'], ['🐶', 'dog'], ['🐰', 'bunny'], ['🐧', 'penguin'], ['🦊', 'fox'], ['🐢', 'turtle'], ['🐠', 'fish'], ['🦖', 'dino'], ['🐝', 'bee'], ['👾', 'alien'], ['🤖', 'robot'], ['👻', 'ghost'], ['🧟', 'zombie'],
    ['🚀', 'rocket'], ['🛸', 'ufo'], ['🚗', 'car'], ['⭐', 'star'], ['🌟', 'shine'], ['💎', 'gem'], ['🪙', 'coin'], ['❤️', 'heart'], ['🍎', 'apple'], ['🍕', 'pizza'], ['🍩', 'donut'], ['🍬', 'candy'], ['🌳', 'tree'], ['🌵', 'cactus'], ['🌸', 'flower'], ['🍄', 'mushroom'],
    ['🔥', 'fire'], ['💣', 'bomb'], ['⚡', 'zap'], ['🌈', 'rainbow'], ['☁️', 'cloud'], ['🌙', 'moon'], ['☀️', 'sun'], ['🏰', 'castle'], ['🎁', 'gift'], ['🏆', 'trophy'], ['🔑', 'key'], ['🧱', 'brick'], ['🪨', 'rock'], ['⚽', 'ball'], ['🎈', 'balloon'], ['🛡️', 'shield'], ['🗡️', 'sword'], ['🎯', 'target']];
  const COLORS = ['#ff4d6d', '#ff8c42', '#ffd84d', '#7bd389', '#2ec4b6', '#4dd2ff', '#4361ee', '#9b5de5', '#f15bb5', '#ffffff', '#adb5bd', '#343a40', '#8d5524', '#06d6a0', '#118ab2', '#ef476f'];
  function emojiPng(ch) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.font = '52px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 32, 36); return c.toDataURL('image/png'); }
  function insert(code) {
    if (!cur) return; if (isLib(tab)) showTab(isEngine(cur) && fileOf('my-code.js') ? 'my-code.js' : 'index.html');
    const ta = $('#cd-ta'); ta.focus(); let s = ta.selectionStart;
    if (isEngine(cur) && tab === 'my-code.js' && /^game\./m.test(code)) { // put it inside myCode(game) { … } if the caret isn’t already in it
      const open = ta.value.search(/function\s+myCode\s*\([^)]*\)\s*\{/), end = ta.value.lastIndexOf('}');
      if (open >= 0 && end > open && (s <= open || s > end)) { s = end; code = '  ' + code + '\n'; ta.setSelectionRange(s, s); }
    }
    const lineStart = ta.value.lastIndexOf('\n', s - 1) + 1, atStart = !ta.value.slice(lineStart, s).trim();
    document.execCommand('insertText', false, (atStart ? '' : '\n') + code + (code.endsWith('\n') ? '' : '\n'));
    onEdit(); log('Put it in ' + tab + '. Press ▶ Run to try it.');
  }
  function drawer(which) {
    const d = $('#cd-drawer'); if (!which || (!d.hidden && d.dataset.w === which)) { d.hidden = true; return; }
    d.hidden = false; d.dataset.w = which; const eng = isEngine(cur), body = [];
    const card = ([t, c, note, live]) => h('div', { class: 'cd-snip' }, h('div', { class: 'cd-snh' }, h('b', { text: t }), live ? h('button', { type: 'button', class: 'st-tb cd-sm cd-try', title: 'Run the game with this example (not saved)', onclick: () => tryEx(c) }, '▶ Try') : null, h('button', { type: 'button', class: 'st-tb cd-sm', onclick: () => insert(c) }, 'Insert')), note ? h('small', { text: note }) : null, h('pre', { text: c }));
    if (which === 'help') {
      if (eng) {
        body.push(h('h4', { text: '🎮 Your 3D game' }), h('p', { text: 'recipe.json holds the choices (map, enemies, boss…). ELIX changes only that file, or you can change it yourself. my-code.js is for your own code: it gets "game" and can listen for things that happen.' }));
        body.push(h('h4', { text: '✨ Ideas for my-code.js' }), ...SNIP3D.map(x => card([x[0], x[1], x[2], true])));
        body.push(h('h4', { text: '🧾 Recipe choices' }), h('pre', { class: 'cd-ref', text: 'genre      blaster · obby · racer · defense · space · sport\nsport      baseball · bowling · golf · tennis · archery (genre sport)\nskin       cricket · softball (baseball) · pingpong · badminton · volleyball (tennis) · darts (archery)\nseed       any number: a different map layout\nmap        city · forest · desert · snow · moon · castle · beach · lava · candy\ntime       day · sunset · night\nlook       normal · neon · toon\ncolor      "#ff66cc"\nview       third · first\nenemy      robot · zombie · alien · slime · ghost · skeleton · dino\n           spider · pumpkin · bee · ninja · yeti · bots · mix (all kinds)\nenemyIQ    1 to 3        enemyCount 0 to 4\ndifficulty 1 to 3        speed 0.4 to 2.5\nlevels     0 (endless) to 10\nboss       true · false  bots 0 to 6 (teammates)\nbossSize   1 (small) · 2 · 3 (huge)\ngoal       blaster: "fight" (waves) · "escape" (maze) · "soccer" · "basketball" · "wall" (build walls, guard the crystal)\n           obby: "fight" · "trial" (timed, medals, ghost) · "adventure" (gems, secret stars, boss)\ncourse     obby: classic · zigzag · tower · rooftops\nbots       teammates · rivals = the other team (soccer, basketball) · timer = match length\nstory      "The robots stole the moon!" (shown on the title)\ncoins      0 to 3 (how many coins in an obby)\nlives      1 to 9        timer seconds (0 = none)\ndoubleJump, jetpack, powerups, music   true · false\nweapons    ["blaster", "shotgun", "laser", "rocket", "freeze", "sword"]\narmed      true · false (blaster in an obby)\nlaps 1 to 9 · rivals 0 to 7 (racer)\nmoney      50 to 5000 (tower defense coins at the start)\nsize       1 (small) · 2 · 3 (big map, long course, big tower board)\nextras     { "tree": 5, "heart": 2 }  (blaster, racer, defense: tree pine rock crystal\n           palm cactus lamp snowman lollipop gumdrop tower building\n           heart shield fast dbl (every kind), up to 30 each)\nmyEnemy    { "base": "slime", "color": "#9b5de5", "jump": true,\n             "size": 1.4, "speed": 1, "hp": 1, "fly": false,\n             "shoot": false, "name": "Grape" }  (your own enemy)\ngravity    0.3 to 2' }));
        // 🧩 Engine API: made from the "// @api" lines inside zany-engine.js, so it always matches the engine
        const apiBox = h('div', { class: 'cd-api' }, h('small', { text: 'Loading…' })); body.push(h('h4', { text: '🧩 Engine API (what game can do)' }), apiBox);
        loadLib('engine.js').then(() => { const rows = (libText['engine.js'] || '').split('\n').map(l => /^\s*\/\/ @api (.+?) \| (.+?) \| (.+)$/.exec(l)).filter(Boolean);
          apiBox.replaceChildren(...(rows.length ? rows.map(m => card([m[1], m[3].replace(/; /g, ';\n').replace(/\{ /g, '{\n  ').replace(/ \}\);?$/, '\n});'), m[2], true])) : [h('small', { text: 'Couldn’t read the engine. Check the internet and open Help again.' })])); }).catch(() => apiBox.replaceChildren(h('small', { text: 'Couldn’t read the engine.' })));
        body.push(h('h4', { text: '📖 Quick list' }), h('pre', { class: 'cd-ref', text: "game.on('start' | 'update' | 'kill' | 'win' | 'lose' | 'hurt' |\n        'shoot' | 'wave' | 'level' | 'boss' | 'spawn' | 'pickup' |\n        'checkpoint' | 'build', fn)\ngame.say(text, seconds)\ngame.box(x, y, z, w, h, d, color)     a solid box\ngame.sprite(emoji, x, y, z, size)     a picture\ngame.burst(x, y, z, color, count)     sparkles\ngame.shake(0.5)  game.sound('coin')\ngame.score  game.kills  game.level  game.R (recipe)\ngame.spawnEnemy({ x, z, boss })\ngame.addPickup('heart' | 'shield' | 'speed' | 'double', x, z)\ngame.player()  game.enemies()  game.win()  game.lose()\ngame.THREE  game.scene  game.camera   (for three.js experts)" }));
      }
      body.push(h('h4', { text: eng ? '🧩 Code for any game' : '🧩 Code to start from' }), ...SNIP2D.map(card));
      body.push(h('h4', { text: '⌨️ Keys' }), h('pre', { class: 'cd-ref', text: 'Ctrl+Enter  run            Ctrl+S  save\nCtrl+F      find           Ctrl+H  find and replace\nShift+Alt+F tidy spacing   Tab     indent\nEnter/Tab   pick a suggestion   Esc  close it' }));
      body.push(h('h4', { text: '🔒 Safe by design' }), h('p', { text: 'Games made here can’t use the internet (except three.js for 3D), can’t see your account and can’t keep saves on the site. Published games are checked by a grown-up first.' }));
    } else {
      body.push(h('h4', { text: '🖼️ Pictures' }), h('p', { text: eng ? 'Click one to put it in your 3D world (my-code.js).' : 'Click one to add a picture you can draw with ctx.drawImage.' }),
        h('div', { class: 'cd-emo' }, ...EMOJI.map(([e, n]) => h('button', { type: 'button', title: n, 'aria-label': n, onclick: () => insert(eng && tab !== 'index.html' ? `game.on('start', () => game.sprite('${e}', ${(Math.random() * 16 - 8).toFixed(0)}, 2, ${(-6 - Math.random() * 8).toFixed(0)}, 2));` : `const ${n}Img = new Image();\n${n}Img.src = '${emojiPng(e)}';\n// draw it: ctx.drawImage(${n}Img, x, y, 64, 64);`) }, e))));
      body.push(h('h4', { text: '🔊 Sounds' }), h('p', { text: eng && tab !== 'index.html' ? 'The engine has sounds built in: click to insert one.' : 'Click to add a sound function, then call it, like soundCoin().' }),
        h('div', { class: 'cd-chips' }, ...(eng && tab !== 'index.html' ? ['coin', 'jump', 'pop', 'boom', 'zap', 'power', 'win', 'hit'] : Object.keys(SOUNDS)).map(n => h('button', { type: 'button', class: 'st-cat', onclick: () => insert(eng && tab !== 'index.html' ? `game.on('pickup', () => game.sound('${n}'));` : soundFn(n)) }, '♪ ' + n))));
      body.push(h('h4', { text: '🎨 Colors' }), h('div', { class: 'cd-sw' }, ...COLORS.map(c => h('button', { type: 'button', title: c, style: `background:${c}`, 'aria-label': c, onclick: () => { const ta = $('#cd-ta'); if (isLib(tab)) return; ta.focus(); document.execCommand('insertText', false, `'${c}'`); onEdit(); } }))));
    }
    $('#cd-dbody').replaceChildren(...body); $('#cd-dtitle').textContent = which === 'help' ? '📚 Help' : '🎨 Pictures, sounds, colors';
  }

  // ---------- building the view (once) ----------
  function onEdit() { const ta = $('#cd-ta'); if (!cur || ta.readOnly) return; putFile(tab, ta.value); if (errMarks[tab]) { delete errMarks[tab]; drawTabs(); } cancelAnimationFrame(hiT); hiT = requestAnimationFrame(() => { repaint(); if (find.q) findAll(false); }); autosave(); }
  function build() {
    if (built) return; built = true;
    const box = $('#st-coder');
    const tbtn = (id, label, title, fn, cls) => h('button', { class: 'st-tb' + (cls ? ' ' + cls : ''), type: 'button', id, title, onclick: fn }, label);
    const ta = h('textarea', { id: 'cd-ta', class: 'cd-ta', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', wrap: 'off', 'aria-label': 'Game code' });
    box.append(
      h('div', { class: 'st-top', role: 'toolbar', 'aria-label': 'Code toolbar' },
        h('div', { class: 'st-tg' }, tbtn('cd-home', '← My games', 'Back to My games', () => ctx.home()),
          h('label', { class: 'sr', for: 'cd-name', text: 'Game name' }), h('input', { id: 'cd-name', class: 'st-name', maxlength: '30', placeholder: 'Game name' }),
          h('span', { class: 'st-status', id: 'cd-status', role: 'status', 'aria-live': 'polite' })),
        h('div', { class: 'st-tg' }, h('label', { class: 'sr', for: 'cd-vers', text: 'Older versions' }), h('select', { id: 'cd-vers', class: 'st-tb cd-vers', title: 'Go back to the game before a change' })),
        h('div', { class: 'st-tg st-tg-r' },
          tbtn('cd-run', '▶ Run', 'Run your game (Ctrl+Enter)', run, 'st-go'), tbtn('cd-stop', '■ Stop', 'Stop the game', stop),
          tbtn('cd-full', '⛶ Full screen', 'Play in full screen', () => { const s = $('#cd-stage'); if (s.requestFullscreen) s.requestFullscreen().catch(() => {}); }),
          tbtn('cd-save', '💾 Save', 'Save now (Ctrl+S). Changes also save by themselves.', () => persist(false, true)),
          tbtn('cd-pub', '📤 Publish', 'Send your game in to be put on Zanycade', publish, 'st-pub'))),
      h('aside', { class: 'cd-echo', 'aria-label': 'ELIX' },
        h('div', { class: 'cd-eh' }, E().ui ? E().ui.head('makes games with you') : h('b', { text: 'ELIX' }), h('button', { class: 'st-tb cd-sm', type: 'button', id: 'cd-smart', onclick: () => { if (E().smart.state.ready) { E().smart.stop(); smartBtn(); ctx.toast('Smart ELIX is off.'); } else smartAsk(); } })),
        h('div', { class: 'cd-msgs', id: 'cd-msgs', 'aria-live': 'polite' }),
        h('form', { class: 'cd-form', onsubmit: e => { e.preventDefault(); send($('#cd-in').value); } },
          h('label', { class: 'sr', for: 'cd-in', text: 'Message to ELIX' }), h('input', { id: 'cd-in', maxlength: '400', autocomplete: 'off', placeholder: 'Tell ELIX: make a zombie gun game…' }), h('button', { class: 'st-tb st-go', type: 'submit', title: 'Send (Enter)' }, 'Send')),
        h('p', { class: 'cd-note', text: 'ELIX runs in your browser. Don’t type names or anything about real people.' })),
      h('section', { class: 'cd-code', 'aria-label': 'Code' },
        h('div', { class: 'cd-tabs', id: 'cd-tabs', role: 'tablist', 'aria-label': 'Files' }),
        h('div', { class: 'cd-ch' }, h('small', { id: 'cd-size' }),
          h('span', { class: 'cd-meter', id: 'cd-meter' }, h('b', {}, h('i')), h('small', { id: 'cd-mtxt' })),
          h('span', { class: 'cd-tools' },
            h('button', { type: 'button', class: 'st-tb cd-sm', title: 'Find and replace (Ctrl+F)', onclick: () => openFind(true) }, '🔍', h('span', { class: 'cd-lb', text: ' Find' })),
            h('button', { type: 'button', class: 'st-tb cd-sm', title: 'Tidy the spacing (Shift+Alt+F)', onclick: tidy }, '✨', h('span', { class: 'cd-lb', text: ' Tidy' })),
            h('button', { type: 'button', class: 'st-tb cd-sm', title: 'Pictures, sounds and colors', onclick: () => drawer('assets') }, '🎨', h('span', { class: 'cd-lb', text: ' Assets' })),
            h('button', { type: 'button', class: 'st-tb cd-sm', title: 'What you can write, with examples', onclick: () => drawer('help') }, '📚', h('span', { class: 'cd-lb', text: ' Help' })))),
        h('div', { class: 'cd-libbar', id: 'cd-libbar', hidden: true }, h('span', { id: 'cd-libtxt' }), h('button', { type: 'button', class: 'st-tb cd-sm', onclick: ownCopy }, 'Make my own copy')),
        h('div', { class: 'cd-find', id: 'cd-find', hidden: true, role: 'search' },
          h('div', { class: 'cd-frow' }, h('label', { class: 'sr', for: 'cd-fq', text: 'Find' }), h('input', { id: 'cd-fq', placeholder: 'Find', autocomplete: 'off', spellcheck: 'false' }), h('small', { id: 'cd-fcount' }),
            h('button', { type: 'button', class: 'st-tb cd-sm', title: 'Previous (Shift+Enter)', onclick: () => findGo(-1) }, '↑'), h('button', { type: 'button', class: 'st-tb cd-sm', title: 'Next (Enter)', onclick: () => findGo(1) }, '↓'),
            h('button', { type: 'button', class: 'st-tb cd-sm', title: 'Replace too', onclick: () => { $('#cd-rrow').hidden = !$('#cd-rrow').hidden; } }, '⇄'), h('button', { type: 'button', class: 'st-tb cd-sm', title: 'Close (Esc)', onclick: closeFind }, '×')),
          h('div', { class: 'cd-frow', id: 'cd-rrow', hidden: true }, h('label', { class: 'sr', for: 'cd-fr', text: 'Replace with' }), h('input', { id: 'cd-fr', placeholder: 'Replace with', autocomplete: 'off', spellcheck: 'false' }),
            h('button', { type: 'button', class: 'st-tb cd-sm', onclick: replaceOne }, 'Replace'), h('button', { type: 'button', class: 'st-tb cd-sm', onclick: replaceAll }, 'All'))),
        h('div', { class: 'cd-wrap' }, h('pre', { class: 'cd-gut', id: 'cd-gut', 'aria-hidden': 'true' }),
          h('div', { class: 'cd-area', id: 'cd-area' }, h('div', { class: 'cd-mk', id: 'cd-mk', 'aria-hidden': 'true' }), h('pre', { class: 'cd-hl', id: 'cd-hl', 'aria-hidden': 'true' }), ta, h('div', { class: 'cd-ac', id: 'cd-ac', role: 'listbox', hidden: true })),
          h('aside', { class: 'cd-drawer', id: 'cd-drawer', hidden: true }, h('div', { class: 'cd-dh' }, h('b', { id: 'cd-dtitle' }), h('button', { type: 'button', class: 'st-tb cd-sm', 'aria-label': 'Close', onclick: () => drawer(null) }, '×')), h('div', { class: 'cd-dbody', id: 'cd-dbody' })))),
      h('section', { class: 'cd-run', 'aria-label': 'Game' },
        h('div', { class: 'cd-stage', id: 'cd-stage' }),
        h('div', { class: 'cd-con' }, h('div', { class: 'cd-ch' }, h('b', { text: 'Console' }), h('span', { class: 'cd-errs', id: 'cd-errs', hidden: true }), h('button', { class: 'st-tb cd-sm', type: 'button', onclick: clearLog }, 'Clear')), h('div', { class: 'st-console', id: 'cd-log' }))));
    ta.addEventListener('input', e => { onEdit(); if (e.inputType === 'insertText' && e.data && /[\w$.]/.test(e.data)) acShow(); else if (e.inputType !== 'insertText') acHide(); });
    ta.addEventListener('scroll', () => { syncScroll(); acHide(); });
    ta.addEventListener('blur', () => setTimeout(acHide, 120));
    ta.addEventListener('click', acHide);
    ta.addEventListener('keydown', e => {
      const mod = e.ctrlKey || e.metaKey;
      if (ac) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); ac.i = (ac.i + (e.key === 'ArrowDown' ? 1 : -1) + ac.items.length) % ac.items.length; acDraw(); return; }
        if ((e.key === 'Enter' || e.key === 'Tab') && !mod) { e.preventDefault(); acPick(); return; }
        if (e.key === 'Escape') { e.preventDefault(); acHide(); return; }
      }
      if (mod && e.key === 'Enter') { e.preventDefault(); run(); }
      else if (mod && (e.key === 's' || e.key === 'S')) { e.preventDefault(); persist(false, true); }
      else if (mod && (e.key === 'f' || e.key === 'F')) { e.preventDefault(); openFind(false); }
      else if (mod && (e.key === 'h' || e.key === 'H')) { e.preventDefault(); openFind(true); }
      else if (e.shiftKey && e.altKey && (e.code === 'KeyF')) { e.preventDefault(); tidy(); }
      else if (e.key === 'Escape' && !$('#cd-find').hidden) { e.preventDefault(); closeFind(); }
      else if (e.key === 'Tab' && !mod && !e.altKey && !ta.readOnly) {
        e.preventDefault(); const s = ta.selectionStart, en = ta.selectionEnd;
        if (s !== en && ta.value.slice(s, en).includes('\n')) { // indent or outdent the chosen lines
          const ls = ta.value.lastIndexOf('\n', s - 1) + 1, block = ta.value.slice(ls, en), nb = e.shiftKey ? block.replace(/^ {1,2}/gm, '') : block.replace(/^/gm, '  ');
          ta.setSelectionRange(ls, en); document.execCommand('insertText', false, nb); ta.setSelectionRange(ls, ls + nb.length);
        } else if (e.shiftKey) { const ls = ta.value.lastIndexOf('\n', s - 1) + 1; if (ta.value.slice(ls, ls + 2) === '  ') { ta.setSelectionRange(ls, ls + 2); document.execCommand('insertText', false, ''); ta.setSelectionRange(s - 2, s - 2); } }
        else document.execCommand('insertText', false, '  ');
        onEdit();
      } else if (e.key === 'Enter' && !mod && !e.shiftKey && !ta.readOnly) { // keep the indent of the line above
        const s = ta.selectionStart, ls = ta.value.lastIndexOf('\n', s - 1) + 1, ind = (ta.value.slice(ls, s).match(/^[ \t]*/) || [''])[0], more = /[{[(]\s*$/.test(ta.value.slice(ls, s)) ? '  ' : '';
        if (ind || more) { e.preventDefault(); document.execCommand('insertText', false, '\n' + ind + more); onEdit(); }
      }
    });
    const fq = $('#cd-fq');
    fq.addEventListener('input', () => { find.q = fq.value; findAll(true); if (find.hits.length) findGo(0); });
    fq.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); findGo(e.shiftKey ? -1 : 1); } else if (e.key === 'Escape') { e.preventDefault(); closeFind(); } });
    $('#cd-fr').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); replaceOne(); } else if (e.key === 'Escape') { e.preventDefault(); closeFind(); } });
    $('#cd-name').addEventListener('change', e => { cur.name = fix({ name: e.target.value }).name; cur.renamed = true; e.target.value = cur.name; autosave(); });
    $('#cd-vers').addEventListener('change', e => { const i = e.target.value; if (i === '') return; const v = vers[+i]; vers.splice(+i); cur.code = v.code; cur.files = fixFiles(v.files); errMarks = {}; drawVers(); autosave(); showTab(names().includes(tab) ? tab : 'index.html', true); run(); log('Went back to the version from ' + new Date(v.at).toTimeString().slice(0, 5) + '.'); });
    addEventListener('keydown', e => { if (!cur || $('#st-coder').hidden) return; const mod = e.ctrlKey || e.metaKey; if (mod && e.key === 'Enter') { e.preventDefault(); run(); } else if (mod && (e.key === 's' || e.key === 'S') && e.target.id !== 'cd-ta') { e.preventDefault(); persist(false, true); } });
    addEventListener('resize', () => { if (cur) { measure(); marks(); } });
    measure();
  }
  async function publish() {
    if (!cur) return;
    if (!/<(?:script|canvas|body|div)/i.test(cur.code)) { ctx.toast('Make a game first (ask ELIX, or type HTML), then publish it.'); return; }
    let html;
    try { html = (await bundle()).html; } catch { ctx.toast('Couldn’t load the game engine. Check the internet and try again.'); return; }
    if (bytes(html) > MAXB) { ctx.toast(`Your game is ${kb(bytes(html))}. Games can be up to 2 MB.`); return; }
    persist(true, true);
    const b = $('#cd-pub'); if (b) b.disabled = true;
    const cover = await snap().catch(() => null);
    if (b) b.disabled = false;
    let rc = null; try { rc = isEngine(cur) && recipeOf(cur); } catch {}
    const pd = rc && E().pub3 ? E().pub3(rc).desc : '';
    ctx.handOff({ title: cur.name, html, cover, desc: (pd || (isEngine(cur) ? 'A 3D game I made with ELIX in Zany Studio' : 'A game I made with ELIX in Zany Studio')) + (cur.remixOf ? (rc && rc.lang === 'ko' ? ` (“${cur.remixOf}”를 리믹스했어요.)` : ` (a remix of “${cur.remixOf}”).`) : pd ? '' : '.') });
  }

  // ---------- projects ----------
  function create(name, first) {
    if (projs.length >= MAXP) { ctx.toast(`You can keep up to ${MAXP} code games. Delete one first.`); return null; }
    const p = fix({ id: uid(), name: name || `My code game ${projs.length + 1}`, code: '', updated: Date.now() });
    projs.unshift(p); writeLocal(); open(p); if (first) send(first); return p;
  }
  function open(p, play) {
    build(); cur = p; vers = readVers(p.id); logs = []; dirty = false; busy = false; errMarks = {}; find.q = ''; find.hits = []; $('#cd-find').hidden = true; $('#cd-drawer').hidden = true; acHide();
    try { localStorage.setItem('zany.studio.open', p.id); } catch {}
    $('#st-home').hidden = true; $('#st-edit').hidden = true; $('#st-play').hidden = true; $('#st-coder').hidden = false;
    $('#cd-name').value = p.name; tab = ''; showTab(isEngine(p) ? 'recipe.json' : 'index.html', true); drawVers(); drawChat(); smartBtn(); meter();
    requestAnimationFrame(() => { measure(); repaint(); });
    status(ctx.signedIn() ? 'Saved to your account' : 'Saved on this computer', 'ok');
    if (play || p.code) run(); else stop();
    log(`Opened “${p.name}”`);
    if (!p.code) setTimeout(() => { const i = $('#cd-in'); if (i) i.focus(); }, 50);
  }
  function close() { flush(); runN++; const s = $('#st-coder'); if (s) s.hidden = true; const st = $('#cd-stage'); if (st) st.replaceChildren(); running = false; cur = null; acHide(); }
  async function del(p) { projs = projs.filter(x => x.id !== p.id); try { sessionStorage.removeItem(VKEY + p.id); } catch {} writeLocal(); if (ctx.signedIn()) { try { await ctx.ACC.writeSave(SLUG, { projects: projs }); } catch {} } }
  function copy(p) { if (projs.length >= MAXP) { ctx.toast(`You can keep up to ${MAXP} code games. Delete one first.`); return; } const c = fix({ ...JSON.parse(JSON.stringify(p)), id: uid(), name: (p.name + ' copy').slice(0, 30), updated: Date.now() }); projs.unshift(c); writeLocal(); }
  addEventListener('pagehide', () => flush());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });

  return { load, list: () => projs, create, open, close, del, copy, flush, isOpen: () => !!cur, MAXP, isEngine,
    _state: () => ({ cur, vers: vers.length, whys: vers.map(v => v.why), logs: logs.slice(), running, busy, projs, readyAt, tab, errMarks }), _send: send, _run: run, _tab: showTab, _bundle: () => bundle(), _tidy: tidy, _find: q => { openFind(true); $('#cd-fq').value = q; find.q = q; findAll(true); return find.hits.length; }, _insert: insert, _drawer: drawer, _snap: snap, _try: tryEx, _jump: jump };
})();
