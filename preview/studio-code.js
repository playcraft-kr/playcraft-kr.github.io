// Zany Studio code mode: a game is one HTML file. Make it with Echo (preview/echo.js) or type it yourself,
// run it in a locked frame (no internet, no site storage), keep versions, and send it in like any player game.
// Loaded by app.js with studio.js; studio.js lists these projects next to the 3D games.
window.ZanyCode = (function () {
  const LKEY = 'zany.studio.code', SLUG = 'zany-studio-code', MAXP = 24, MAXB = 2 * 1024 * 1024, VKEY = 'zany.studio.code.v.';
  const $ = s => document.querySelector(s), E = () => window.ZanyEcho;
  let ctx = null, h = null, projs = [], cur = null, dirty = false, built = false, autoT = 0, cloudT = 0, lastCloud = 0, hiT = 0, running = false, busy = false;
  let vers = [], logs = [], readyAt = 0;
  const uid = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const kb = n => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(2) + ' MB';
  const bytes = s => new Blob([s || '']).size;
  const fix = p => ({ id: typeof p.id === 'string' ? p.id.slice(0, 24) : uid(), name: String(p.name || 'My code game').replace(/[^\p{L}\p{N} '!?.-]/gu, '').slice(0, 30).trim() || 'My code game',
    code: typeof p.code === 'string' ? p.code.slice(0, MAXB) : '', params: p.params && typeof p.params === 'object' ? p.params : null,
    renamed: !!p.renamed, chat: Array.isArray(p.chat) ? p.chat.filter(m => m && typeof m.text === 'string').slice(-30).map(m => ({ who: m.who === 'me' ? 'me' : 'echo', text: m.text.slice(0, 1500) })) : [], updated: +p.updated || 0 });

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
  function autosave() { dirty = true; status('Unsaved changes…', 'dirty'); clearTimeout(autoT); autoT = setTimeout(() => { if (dirty && cur) persist(true, false); }, 900); }
  function flush() { if (!dirty || !cur) return; keep(); writeLocal(); keepVers(); dirty = false; if (ctx && ctx.signedIn()) ctx.ACC.writeSave(SLUG, { projects: projs }).catch(() => {}); }
  // versions: the last 12 codes before each change by Echo (or a Back), kept in this tab
  function keepVers() { if (!cur) return; for (const n of [12, 4, 0]) { try { sessionStorage.setItem(VKEY + cur.id, JSON.stringify(vers.slice(-n))); return; } catch {} } }
  function readVers(id) { try { const v = JSON.parse(sessionStorage.getItem(VKEY + id) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } }

  // ---------- the editor: line numbers + colored code under a see-through textarea ----------
  const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const TOK = /(<!--[\s\S]*?(?:-->|$)|\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\n]*)|("(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|`(?:\\[\s\S]|[^`\\])*`?)|(<\/?[a-zA-Z][\w-]*|\/?>)|\b(var|let|const|function|return|if|else|for|while|do|new|this|true|false|null|undefined|typeof|break|continue|switch|case|default|class|try|catch|of|in|async|await)\b|(\b\d+(?:\.\d+)?\b|#[0-9a-fA-F]{3,8}\b)/g;
  function paint(src) {
    if (src.length > 300000) return esc(src);
    let out = '', last = 0;
    src.replace(TOK, (m, c, s, t, k, n, i) => { out += esc(src.slice(last, i)); out += `<span class="cd-${c ? 'c' : s ? 's' : t ? 't' : k ? 'k' : 'n'}">${esc(m)}</span>`; last = i + m.length; return m; });
    return out + esc(src.slice(last)) + '\n';
  }
  function repaint() {
    const ta = $('#cd-ta'); if (!ta) return;
    $('#cd-hl').innerHTML = paint(ta.value);
    const n = ta.value.split('\n').length, g = $('#cd-gut');
    if (+g.dataset.n !== n) { g.dataset.n = n; g.textContent = Array.from({ length: n }, (_, i) => i + 1).join('\n'); }
    $('#cd-size').textContent = `${n} lines · ${kb(bytes(ta.value))}`;
    syncScroll();
  }
  function syncScroll() { const ta = $('#cd-ta'); $('#cd-hl').style.transform = `translate(${-ta.scrollLeft}px,${-ta.scrollTop}px)`; $('#cd-gut').style.transform = `translateY(${-ta.scrollTop}px)`; }
  function setCode(code, why) {
    if (!cur) return;
    if (why && cur.code && cur.code !== code && (!vers.length || vers[vers.length - 1].code !== cur.code)) { vers.push({ at: Date.now(), why, code: cur.code }); if (vers.length > 12) vers.shift(); }
    cur.code = code; const ta = $('#cd-ta'); ta.value = code; repaint(); drawVers(); autosave();
  }
  function drawVers() {
    const s = $('#cd-vers'); if (!s) return;
    const t = d => new Date(d).toTimeString().slice(0, 5);
    s.replaceChildren(h('option', { value: '', text: vers.length ? `🕘 Versions (${vers.length})` : '🕘 No older versions yet' }), ...vers.map((v, i) => h('option', { value: String(i), text: `${t(v.at)} · before: ${v.why}` })).reverse());
    s.disabled = !vers.length; s.value = '';
  }

  // ---------- running: a locked frame (scripts only; no internet, no site storage, no sign-in) ----------
  const CSP = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\' \'unsafe-eval\' https://cdn.jsdelivr.net; style-src \'unsafe-inline\'; img-src data: blob:; media-src data: blob:; font-src data:; worker-src blob:">';
  const CON = '<script>(function(){function s(k,a){try{parent.postMessage({zc:1,k:k,m:[].map.call(a,function(x){try{return x&&typeof x=="object"?JSON.stringify(x):String(x)}catch(e){return String(x)}}).join(" ").slice(0,300)},"*")}catch(e){}}["log","info","warn","error"].forEach(function(k){var o=console[k];console[k]=function(){s(k,arguments);return o.apply(console,arguments)}});addEventListener("error",function(e){s("error",[(e.message||"Error")+(e.lineno?" (line "+e.lineno+")":"")])});addEventListener("unhandledrejection",function(e){s("error",["Promise: "+(e.reason&&e.reason.message||e.reason)])});document.addEventListener("securitypolicyviolation",function(e){s("warn",["Blocked "+(e.blockedURI||"something")+": games made here can’t use the internet."])});addEventListener("load",function(){s("ready",[""])})})();<\/script>';
  function run() {
    if (!cur) return; const code = $('#cd-ta').value;
    const box = $('#cd-stage'); box.replaceChildren();
    if (!code.trim()) { box.append(h('div', { class: 'cd-empty' }, h('b', { text: 'Nothing to run yet' }), h('span', { text: 'Ask Echo for a game on the left, or type HTML in the middle.' }))); running = false; tb(); return; }
    clearLog();
    const f = h('iframe', { id: 'cd-frame', sandbox: 'allow-scripts allow-pointer-lock', allow: 'autoplay; fullscreen; gamepad', title: 'Your game: ' + cur.name });
    readyAt = 0; f.srcdoc = CSP + (ctx.sandboxShim || '') + CON + code;
    box.append(f); running = true; tb(); log('▶ Running “' + cur.name + '”', 'info');
    setTimeout(() => { try { f.focus(); } catch {} }, 150);
  }
  function stop() { const box = $('#cd-stage'); if (!box) return; box.replaceChildren(h('div', { class: 'cd-empty' }, h('b', { text: 'Stopped' }), h('span', { text: 'Press ▶ Run (Ctrl+Enter) to play.' }))); running = false; tb(); }
  function tb() { const r = $('#cd-run'), s = $('#cd-stop'); if (r) r.textContent = running ? '↻ Restart' : '▶ Run'; if (s) s.disabled = !running; }
  addEventListener('message', e => {
    const f = $('#cd-frame'); if (!f || e.source !== f.contentWindow || !e.data || e.data.zc !== 1) return;
    if (e.data.k === 'ready') { readyAt = Date.now(); return; }
    log(String(e.data.m || ''), e.data.k === 'error' ? 'err' : e.data.k === 'warn' ? 'warn' : 'info');
  });
  function log(m, k) {
    logs.push({ m: String(m).slice(0, 300), k: k || 'info', t: new Date().toTimeString().slice(0, 8) }); if (logs.length > 200) logs.shift();
    const c = $('#cd-log'); if (!c) return;
    c.replaceChildren(...logs.slice(-80).map(l => h('div', { class: 'st-log st-log-' + l.k }, h('time', { text: l.t }), h('span', { text: l.m }))));
    c.scrollTop = c.scrollHeight;
    const n = logs.filter(l => l.k === 'err').length, b = $('#cd-errs'); if (b) { b.textContent = n ? `⚠ ${n} error${n > 1 ? 's' : ''}` : ''; b.hidden = !n; }
  }
  function clearLog() { logs = []; log('Console cleared. console.log() from your game shows up here.'); logs = logs.slice(-1); }

  // ---------- Echo chat ----------
  function say(who, text, extra) {
    cur.chat.push({ who, text: String(text).slice(0, 1500) }); cur.chat = cur.chat.slice(-30);
    drawChat(extra); autosave();
  }
  function drawChat(extra) {
    const box = $('#cd-msgs'); if (!box || !cur) return;
    const items = cur.chat.map(m => h('div', { class: 'cd-msg cd-' + (m.who === 'me' ? 'me' : 'bot') }, m.who === 'echo' ? h('span', { class: 'cd-av', 'aria-hidden': 'true', text: '🤖' }) : null, h('p', { text: m.text })));
    if (!cur.chat.length) items.push(h('div', { class: 'cd-msg cd-bot' }, h('span', { class: 'cd-av', 'aria-hidden': 'true', text: '🤖' }), h('p', { text: E().helpText(false) })));
    if (extra && extra.gallery || !cur.code && !(extra && extra.chips)) items.push(h('div', { class: 'cd-gal' }, ...E().GAL.map(([ic, ko, en, q]) => h('button', { type: 'button', class: 'cd-gi', title: 'Make a ' + en + ' game', onclick: () => send(extra && extra.K ? ko + ' 만들어줘' : 'make a ' + q + ' game') }, h('span', { text: ic }), h('small', { text: extra && extra.K ? ko : en })))));
    const ch = (extra && extra.chips) || (cur.code ? E().editChips(false) : null);
    if (ch) items.push(h('div', { class: 'cd-chips' }, ...ch.map(c => h('button', { type: 'button', class: 'st-cat', onclick: () => send(c) }, c))));
    if (extra && extra.smart && !E().smart.state.ready) items.push(h('div', { class: 'cd-chips' }, h('button', { type: 'button', class: 'st-cat cd-smartbtn', onclick: smartAsk }, '🧠 Turn on Smart Echo')));
    if (busy) items.push(h('div', { class: 'cd-msg cd-bot cd-typing' }, h('span', { class: 'cd-av', text: '🤖' }), h('p', { id: 'cd-live', text: '…' })));
    box.replaceChildren(...items); box.scrollTop = box.scrollHeight;
  }
  async function send(text) {
    text = String(text || '').trim().slice(0, 400); if (!text || busy || !cur) return;
    const inp = $('#cd-in'); if (inp) inp.value = '';
    say('me', text);
    const code = $('#cd-ta').value, r = E().reply(text, { code, params: code === cur.code ? cur.params : cur.params }) || { say: '…' };
    const K = E().isKo(text);
    if (r.smart && E().smart.state.ready) return smartSend(text, code, K);
    busy = true; drawChat(); await new Promise(res => setTimeout(res, r.code ? 450 : 200)); busy = false;
    if (r.code) { setCode(r.code, text.slice(0, 40)); if (r.params) cur.params = r.params; if (r.params && !cur.renamed && r.params.title) { cur.name = String(r.params.title).replace(/[^\p{L}\p{N} '!?.-]/gu, '').slice(0, 30) || cur.name; $('#cd-name').value = cur.name; } run(); }
    say('echo', r.say, { ...r, K });
  }
  async function smartSend(text, code, K) {
    busy = true; drawChat();
    try {
      const r = await E().smart.ask(text, code, raw => { const el = $('#cd-live'); if (el) { const lines = (raw.match(/\n/g) || []).length; el.textContent = (K ? '✏️ 코드를 쓰는 중… ' : '✏️ Writing code… ') + lines + (K ? '줄' : ' lines'); } });
      busy = false;
      if (r.code) { if (bytes(r.code) > MAXB) { say('echo', K ? '코드가 너무 커서(2MB 넘음) 넣지 않았어요.' : 'That code was too big (over 2 MB), so I didn’t put it in.'); return; } setCode(r.code, text.slice(0, 40)); cur.params = null; run(); }
      say('echo', r.say);
    } catch (e) { busy = false; say('echo', K ? '똑똑한 에코가 지금 답하지 못했어요. 다시 해 볼래요?' : 'Smart Echo couldn’t answer just now. Try again?'); }
  }
  // Smart Echo: downloads an AI model to this computer once (asks first)
  async function smartAsk() {
    const S = E().smart;
    if (!S.supported()) { ctx.toast('Smart Echo needs a browser with WebGPU (like Chrome on a laptop). Echo still works without it!'); return; }
    const ok = await ctx.ask(`Smart Echo downloads an AI model (about ${S.TIERS.small.size}) onto this computer, once. It runs here: nothing you type is sent anywhere. Big download, so ask a grown-up first. Turn it on?`);
    if (!ok) return;
    const b = $('#cd-smart'); b.disabled = true;
    const done = await S.start('small', p => { b.textContent = `🧠 Loading ${Math.round(p * 100)}%`; });
    b.disabled = false; smartBtn();
    if (done) say('echo', 'Smart Echo is on! 🧠 Now I can try ideas the quick way can’t, like "add a boss" or "make a maze game".');
    else ctx.toast(S.state.err === 'nogpu' ? 'This computer can’t run Smart Echo (no WebGPU).' : S.state.err === 'memory' ? 'This computer doesn’t have enough graphics memory for Smart Echo.' : 'Couldn’t load Smart Echo. Check the internet and try again.');
  }
  function smartBtn() { const b = $('#cd-smart'), on = E().smart.state.ready; if (!b) return; b.textContent = on ? '🧠 Smart: on' : '🧠 Smart Echo'; b.setAttribute('aria-pressed', String(on)); b.title = on ? 'Smart Echo is on (runs on this computer). Click to turn it off.' : 'Turn on Smart Echo: an AI model that runs on this computer (about 1.2 GB download, once)'; }

  // ---------- building the view (once) ----------
  function build() {
    if (built) return; built = true;
    const box = $('#st-coder');
    const tbtn = (id, label, title, fn, cls) => h('button', { class: 'st-tb' + (cls ? ' ' + cls : ''), type: 'button', id, title, onclick: fn }, label);
    const ta = h('textarea', { id: 'cd-ta', class: 'cd-ta', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', wrap: 'off', 'aria-label': 'Game code (HTML)', placeholder: '<!-- Your game code goes here. Ask Echo on the left to write one, or type HTML yourself. -->' });
    box.append(
      h('div', { class: 'st-top', role: 'toolbar', 'aria-label': 'Code toolbar' },
        h('div', { class: 'st-tg' }, tbtn('cd-home', '← My games', 'Back to My games', () => ctx.home()),
          h('label', { class: 'sr', for: 'cd-name', text: 'Game name' }), h('input', { id: 'cd-name', class: 'st-name', maxlength: '30', placeholder: 'Game name' }),
          h('span', { class: 'st-status', id: 'cd-status', role: 'status', 'aria-live': 'polite' })),
        h('div', { class: 'st-tg' }, h('label', { class: 'sr', for: 'cd-vers', text: 'Older versions' }), h('select', { id: 'cd-vers', class: 'st-tb cd-vers', title: 'Go back to the code before a change' })),
        h('div', { class: 'st-tg st-tg-r' },
          tbtn('cd-run', '▶ Run', 'Run your game (Ctrl+Enter)', run, 'st-go'), tbtn('cd-stop', '■ Stop', 'Stop the game', stop),
          tbtn('cd-full', '⛶ Full screen', 'Play in full screen', () => { const s = $('#cd-stage'); if (s.requestFullscreen) s.requestFullscreen().catch(() => {}); }),
          tbtn('cd-save', '💾 Save', 'Save now (Ctrl+S). Changes also save by themselves.', () => persist(false, true)),
          tbtn('cd-pub', '📤 Publish', 'Send your game in to be put on Zanycade', publish, 'st-pub'))),
      h('aside', { class: 'cd-echo', 'aria-label': 'Echo' },
        h('div', { class: 'cd-eh' }, h('b', { text: '🤖 Echo' }), h('small', { text: 'makes games with you' }), h('button', { class: 'st-tb cd-sm', type: 'button', id: 'cd-smart', onclick: () => { if (E().smart.state.ready) { E().smart.stop(); smartBtn(); ctx.toast('Smart Echo is off.'); } else smartAsk(); } })),
        h('div', { class: 'cd-msgs', id: 'cd-msgs', 'aria-live': 'polite' }),
        h('form', { class: 'cd-form', onsubmit: e => { e.preventDefault(); send($('#cd-in').value); } },
          h('label', { class: 'sr', for: 'cd-in', text: 'Message to Echo' }), h('input', { id: 'cd-in', maxlength: '400', autocomplete: 'off', placeholder: 'Tell Echo: make a space snake game…' }), h('button', { class: 'st-tb st-go', type: 'submit', title: 'Send (Enter)' }, 'Send')),
        h('p', { class: 'cd-note', text: 'Echo runs in your browser. Don’t type names or anything about real people.' })),
      h('section', { class: 'cd-code', 'aria-label': 'Code' },
        h('div', { class: 'cd-ch' }, h('b', { text: '📄 index.html' }), h('small', { id: 'cd-size' }), h('span', { class: 'cd-keys', text: 'Ctrl+Enter run · Ctrl+S save · Tab indents' })),
        h('div', { class: 'cd-wrap' }, h('pre', { class: 'cd-gut', id: 'cd-gut', 'aria-hidden': 'true' }), h('div', { class: 'cd-area' }, h('pre', { class: 'cd-hl', id: 'cd-hl', 'aria-hidden': 'true' }), ta))),
      h('section', { class: 'cd-run', 'aria-label': 'Game' },
        h('div', { class: 'cd-stage', id: 'cd-stage' }),
        h('div', { class: 'cd-con' }, h('div', { class: 'cd-ch' }, h('b', { text: 'Console' }), h('span', { class: 'cd-errs', id: 'cd-errs', hidden: true }), h('button', { class: 'st-tb cd-sm', type: 'button', onclick: clearLog }, 'Clear')), h('div', { class: 'st-console', id: 'cd-log' }))));
    ta.addEventListener('input', () => { cur.code = ta.value; cancelAnimationFrame(hiT); hiT = requestAnimationFrame(repaint); autosave(); });
    ta.addEventListener('scroll', syncScroll);
    ta.addEventListener('keydown', e => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key === 'Enter') { e.preventDefault(); run(); }
      else if (mod && (e.key === 's' || e.key === 'S')) { e.preventDefault(); persist(false, true); }
      else if (e.key === 'Tab' && !mod && !e.altKey) { e.preventDefault(); document.execCommand('insertText', false, '  '); }
    });
    $('#cd-name').addEventListener('change', e => { cur.name = fix({ name: e.target.value }).name; cur.renamed = true; e.target.value = cur.name; autosave(); });
    $('#cd-vers').addEventListener('change', e => { const i = e.target.value; if (i === '') return; const v = vers[+i]; vers.splice(+i); setCode(v.code, null); drawVers(); run(); log('Went back to the version from ' + new Date(v.at).toTimeString().slice(0, 5) + '.'); });
    addEventListener('keydown', e => { if (!cur || $('#st-coder').hidden) return; const mod = e.ctrlKey || e.metaKey; if (mod && e.key === 'Enter') { e.preventDefault(); run(); } else if (mod && (e.key === 's' || e.key === 'S') && e.target.id !== 'cd-ta') { e.preventDefault(); persist(false, true); } });
  }
  function publish() {
    const code = $('#cd-ta').value;
    if (!/<(?:script|canvas|body|div)/i.test(code)) { ctx.toast('Make a game first (ask Echo, or type HTML), then publish it.'); return; }
    if (bytes(code) > MAXB) { ctx.toast(`Your game is ${kb(bytes(code))}. Games can be up to 2 MB.`); return; }
    persist(true, true);
    ctx.handOff({ title: cur.name, html: code, desc: 'A game I made with Echo in Zany Studio.' });
  }

  // ---------- projects ----------
  function create(name, first) {
    if (projs.length >= MAXP) { ctx.toast(`You can keep up to ${MAXP} code games. Delete one first.`); return null; }
    const p = fix({ id: uid(), name: name || `My code game ${projs.length + 1}`, code: '', updated: Date.now() });
    projs.unshift(p); writeLocal(); open(p); if (first) send(first); return p;
  }
  function open(p, play) {
    build(); cur = p; vers = readVers(p.id); logs = []; dirty = false; busy = false;
    try { localStorage.setItem('zany.studio.open', p.id); } catch {}
    $('#st-home').hidden = true; $('#st-edit').hidden = true; $('#st-play').hidden = true; $('#st-coder').hidden = false;
    $('#cd-name').value = p.name; $('#cd-ta').value = p.code; repaint(); drawVers(); drawChat(); smartBtn();
    status(ctx.signedIn() ? 'Saved to your account' : 'Saved on this computer', 'ok');
    if (play || p.code) run(); else stop();
    log(`Opened “${p.name}”`);
    if (!p.code) setTimeout(() => { const i = $('#cd-in'); if (i) i.focus(); }, 50);
  }
  function close() { flush(); const s = $('#st-coder'); if (s) s.hidden = true; const st = $('#cd-stage'); if (st) st.replaceChildren(); running = false; cur = null; }
  async function del(p) { projs = projs.filter(x => x.id !== p.id); try { sessionStorage.removeItem(VKEY + p.id); } catch {} writeLocal(); if (ctx.signedIn()) { try { await ctx.ACC.writeSave(SLUG, { projects: projs }); } catch {} } }
  function copy(p) { if (projs.length >= MAXP) { ctx.toast(`You can keep up to ${MAXP} code games. Delete one first.`); return; } const c = fix({ ...JSON.parse(JSON.stringify(p)), id: uid(), name: (p.name + ' copy').slice(0, 30), updated: Date.now() }); projs.unshift(c); writeLocal(); }
  addEventListener('pagehide', () => flush());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });

  return { load, list: () => projs, create, open, close, del, copy, flush, isOpen: () => !!cur, MAXP,
    _state: () => ({ cur, vers: vers.length, logs: logs.slice(), running, busy, projs, readyAt }), _send: send, _run: run };
})();
