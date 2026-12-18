(() => {
'use strict';
// The app runs at zanycade.com/ (index.html made by stamp.sh) and also at /preview/.
const ROOT = /\/preview\//.test(location.pathname) ? '../' : '';
const $ = s => document.querySelector(s);
const h = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
};
const CATS = [
  ['Action', 'cat-action', '💥'], ['Fighting', 'cat-fighting', '🥊'], ['3D', 'cat-3d', '🧊'], ['Space', 'cat-space', '🪐'],
  ['Adventure', 'cat-adventure', '🗺️'], ['Sports', 'cat-sports', '⚽'], ['Puzzle', 'cat-puzzle', '🧩'], ['Racing', 'cat-racing', '🏎️'],
];
const CAT_READY = new Set(['cat-action', 'cat-fighting', 'cat-3d', 'cat-space', 'cat-adventure', 'cat-sports', 'cat-puzzle', 'cat-racing']);
// 'Online' is a category of its own: every game you can play online with others (games.json multiplayer)
const TILES = [['Online', 'cat-online', '👥']].concat(CATS);
const inCat = (g, name) => name === 'Online' ? !!g.multiplayer : g.cats.includes(name);
const WEEK = 7 * 864e5;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
let GAMES = [];
const MAIN = () => GAMES.filter(g => !g.variantOf);
// Games you can play now come first; "Coming soon" games go to the end (order inside each group is kept).
const openFirst = list => list.filter(g => !g.soon).concat(list.filter(g => g.soon));
const bySlug = s => GAMES.find(g => g.slug === s);

// Remembered on this device when an under-13 birthday is entered or an under-13 account is used here:
// a 13+ account made here afterwards gets a note for the admin (supabase/043).
const KID_KEY = 'zc.kidseen';
const kidSeen = () => { try { return localStorage.getItem(KID_KEY) || ''; } catch { return ''; } };
const markKid = why => { try { if (!localStorage.getItem(KID_KEY)) localStorage.setItem(KID_KEY, why); } catch {} };
/* ---------- small storage helpers (this device only) ---------- */
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('pc.' + k)) || []; } catch { return []; } },
  set(k, v) { try { localStorage.setItem('pc.' + k, JSON.stringify(v)); } catch {} },
};
const ACC = window.Account || null;
const signedIn = () => !!(ACC && ACC.signedIn);
let cloudSaved = [], cloudStats = null;   // filled from the account when signed in
const savedList = () => signedIn() ? cloudSaved : store.get('saved');
const playedList = () => signedIn() && cloudStats ? [...cloudStats.games].sort((a, b) => b.last.localeCompare(a.last)).map(x => x.slug) : store.get('played');
const isSaved = s => savedList().includes(s);
function toggleSave(s) {
  const list = [...savedList()]; const i = list.indexOf(s);
  if (i >= 0) list.splice(i, 1); else list.unshift(s);
  if (signedIn()) { cloudSaved = list; ACC.setSaved(s, i < 0).catch(() => toast('Couldn’t save to your account. Check your internet.')); }
  else store.set('saved', list);
  return i < 0;
}
function markPlayed(s) { const l = store.get('played').filter(x => x !== s); l.unshift(s); store.set('played', l.slice(0, 12)); }
async function refreshAccountData() {
  if (signedIn() && ACC.profile && ACC.profile.age && ACC.profile.age < 13) markKid('account');
  if (!signedIn()) { cloudSaved = []; cloudStats = null; loadProgress(); return; }
  try { [cloudSaved, cloudStats] = await Promise.all([ACC.savedList(), ACC.stats()]); cloudSaved = cloudSaved || []; } catch {}
  loadProgress();
}
/* ---------- level and badges: worked out from play time, games tried, streak, ideas and #1 places (supabase/035) ---------- */
let PROG = null;
async function loadProgress() {
  if (!signedIn() || !ACC.myProgress) { PROG = null; renderLevel(); return; }
  try { PROG = await ACC.myProgress(); } catch { PROG = null; }
  if (PROG && ACC.loadSave) {   // learning games' own saves (the player's own rows): Word League answers, Math Space War problems
    const [wl, ms] = await Promise.all([ACC.loadSave('ssat-word-league').catch(() => null), ACC.loadSave('math-space-war').catch(() => null)]);
    let n = 0, r = 0, g = 0; const docs = wl && wl.data && wl.data.docs;
    if (docs && typeof docs === 'object') for (const [k, v] of Object.entries(docs)) if (/studylog\/\d{4}-\d\d-\d\d$/.test(k) && v) { n += +v.n || 0; r += +v.r || 0; g += +v.g || 0; }
    let sv = null; try { sv = ms && ms.data && ms.data.save ? JSON.parse(ms.data.save) : null; } catch {}
    PROG.wl = { n, r, g }; PROG.msw = { solved: (sv && +sv.solved) || 0, correct: (sv && +sv.correct) || 0 };
  }
  renderLevel(); newBadges(); if (!$('#v-home').hidden) renderDaily();
}
function progressNums(P) {
  const mins = Math.floor((+P.secs || 0) / 60), tried = Object.keys(P.games || {}).length, best = (P.streak && +P.streak.best) || 0;
  const firstList = P.firsts || [], firsts = firstList.length, ideas = +P.ideas || 0;
  const xp = mins + 25 * tried + 10 * best + 5 * ideas + 50 * firsts;
  let lv = 1; while (xp >= 25 * lv * (lv + 1)) lv++;           // Level 2 at 50 XP, 3 at 150, 4 at 300, 5 at 500…
  const from = 25 * (lv - 1) * lv, to = 25 * lv * (lv + 1);
  const gm = slug => Math.floor((+(P.games || {})[slug] || 0) / 60);
  return { mins, tried, best, firsts, firstList, ideas, xp, lv, from, to, gm, wl: P.wl || { n: 0, r: 0, g: 0 }, msw: P.msw || { solved: 0 } };
}
/* ---------- 100+ badges in 5 tiers (Bronze → Legend). Locked badges show their back; a new one flips over. ---------- */
const TIERS = ['bronze', 'silver', 'gold', 'platinum', 'legend'], TIER_NAME = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', platinum: 'Platinum', legend: 'Legend' };
const tierAt = (i, len) => TIERS[Math.min(4, Math.floor(5 * i / len))];
const hrs = m => m < 60 ? `${m} min` : `${m / 60} hour${m === 60 ? '' : 's'}`;
function badgeList() {
  const L = [], add = (cat, id, emo, name, how, ok, tier, thumb, cur, target) => L.push({ cat, id, emo, name, how, ok, tier, thumb, cur, target });
  const ladder = (cat, key, emo, steps, nameOf, howOf, val) => steps.forEach((t, i) => add(cat, `${key}${t}`, Array.isArray(emo) ? emo[Math.min(emo.length - 1, Math.floor(emo.length * i / steps.length))] : emo, nameOf(t, i), howOf(t), n => val(n) >= t, tierAt(i, steps.length), null, val, t));
  ladder('🎮 Play time', 'time', ['⏱️', '⏰', '⌛', '🕰️', '🌌'], [10, 30, 60, 120, 180, 300, 600, 1200, 3000, 6000],
    (t, i) => ['Warm-up', 'Getting going', 'One hour', 'Two hours', 'Three hours', 'Five hours', 'Ten hours', 'Twenty hours', 'Fifty hours', 'Hundred hours'][i], t => `Play for ${hrs(t)} in total`, n => n.mins);
  const open = MAIN().filter(g => !g.soon && !g.community);
  ladder('🧭 Explorer', 'tried', ['🧭', '🗺️', '🌍', '🚀'], [1, 2, 3, 4, 5, 6, 7, Math.max(8, open.length)],
    (t, i) => i === 7 ? 'Tried them all' : ['First game', 'Second game', 'Explorer', 'Adventurer', 'Pathfinder', 'Globetrotter', 'Voyager'][i], t => `Try ${t} different game${t === 1 ? '' : 's'}`, n => n.tried);
  for (const g of open) [10, 60, 300, 1200].forEach((t, i) => add('🕹️ Game masters', `g-${g.slug}-${t}`, g.emoji || '🎮', `${g.title} ${['Rookie', 'Fan', 'Pro', 'Legend'][i]}`,
    `Play ${g.title} for ${hrs(t)}`, n => n.gm(g.slug) >= t, ['bronze', 'silver', 'gold', 'legend'][i], g.cover ? ROOT + g.cover : null, n => n.gm(g.slug), t));
  ladder('🔥 Streaks', 'streak', ['🔥', '🔥', '☄️', '🌋'], [2, 3, 5, 7, 10, 14, 21, 30, 50, 100],
    t => `${t}-day streak`, t => `Play Today’s challenge ${t} days in a row`, n => n.best);
  ladder('⭐ Levels', 'lv', ['⭐', '🌟', '💫', '👑'], [2, 3, 4, 5, 7, 10, 15, 20, 25, 30, 40, 50], t => `Level ${t}`, t => `Reach Level ${t}`, n => n.lv);
  ladder('📖 Word League', 'wl', ['📗', '📘', '📙', '📚', '🎓'], [25, 100, 250, 500, 1000, 2500, 5000], t => `${t} words`, t => `Answer ${t} questions in Word League`, n => n.wl.n);
  ladder('📖 Word League', 'wlg', ['🌱', '🌿', '🌳', '🏛️'], [5, 25, 50, 100, 250, 500], t => `${t} words mastered`, t => `Master ${t} words in Word League`, n => n.wl.g);
  ladder('🧮 Math Space War', 'msw', ['➕', '✖️', '📐', '🧮', '🛸'], [10, 50, 100, 250, 500, 1000, 2500], t => `${t} problems`, t => `Solve ${t} problems in Math Space War`, n => n.msw.solved);
  ladder('💡 Ideas', 'idea', ['💡', '💡', '🧠', '🌈'], [1, 3, 5, 10, 25], t => t === 1 ? 'First idea' : `${t} ideas`, t => `Share ${t} idea${t === 1 ? '' : 's'} for games`, n => n.ideas);
  ladder('🏆 Champions', 'top', ['🥇', '🏆', '🏆', '👑'], [1, 2, 3, 4], t => t === 1 ? 'Number one' : `#1 in ${t} games`, t => `Be #1 on ${t} game leaderboard${t === 1 ? '' : 's'}`, n => n.firsts);
  for (const slug of Object.keys(CHALLENGE)) { const g = bySlug(slug); if (g) add('🏆 Champions', `top-${slug}`, '👑', `${g.title} champion`, `Be #1 on the ${g.title} leaderboard`, n => n.firstList.includes(slug), 'legend', g.cover ? ROOT + g.cover : null, n => n.firstList.includes(slug) ? 1 : 0, 1); }
  return L;
}
// Card style comes from Word League's trophy room; pictures are neutral gold objects (no sports), tinted per tier by the card.
const TROPHY = { '🎮 Play time': 'watch', '🧭 Explorer': 'compass', '🕹️ Game masters': 'controller', '🔥 Streaks': 'flame', '⭐ Levels': 'star', '📖 Word League': 'book', '🧮 Math Space War': 'rocket', '💡 Ideas': 'bulb', '🏆 Champions': 'crown' };
const trophySrc = b => `${ROOT}img/badges/tro/tro_${TROPHY[b.cat] || 'medal'}.webp`;
const TIER_R = { bronze: 1, silver: 2, gold: 3, platinum: 4, legend: 5 };
const LOCK_SVG = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2.5" fill="currentColor"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>';
const flipKey = () => 'zc.badges.flipped.' + ((ACC && ACC.profile && ACC.profile.username) || '');
const fmtN = v => v >= 1000 ? (v / 1000).toFixed(v >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'k' : String(v);
function renderLevel() {
  const panel = $('#my-level'), chip = $('#acct-lv');
  if (!PROG || !signedIn()) { if (panel) panel.hidden = true; if (chip) chip.remove(); return; }
  const n = progressNums(PROG), pct = Math.round(100 * (n.xp - n.from) / (n.to - n.from));
  let c = chip; if (!c) { c = h('span', { id: 'acct-lv', class: 'acct-lv' }); $('#acct-label').after(c); }
  c.textContent = 'Lv ' + n.lv;
  panel.hidden = false;
  const all = badgeList(), got = all.filter(b => b.ok(n));
  let seen = []; try { seen = JSON.parse(localStorage.getItem(flipKey()) || '[]'); } catch {}
  const pendN = got.filter(b => !seen.includes(b.id)).length, cats = [...new Set(all.map(b => b.cat))];
  const card = (b, i) => {
    const ok = b.ok(n), isNew = ok && !seen.includes(b.id), r = TIER_R[b.tier];
    const cur = b.cur ? Math.max(0, +b.cur(n) || 0) : 0, target = b.target || 1, pc = Math.min(100, Math.round(100 * cur / target));
    const top = () => h('div', { class: 'tt' }, h('span', { text: '#' + String(i + 1).padStart(3, '0') }), h('span', { text: TIER_NAME[b.tier] }));
    const el = h('button', { type: 'button', class: `tc r${r}${ok && !isNew ? ' open' : ''}${isNew ? ' pend' : ''}`, 'data-b': b.id, 'aria-label': `${b.name}: ${b.how}${ok ? ' (earned)' : ''}` },
      h('div', { class: 'tci' },
        h('div', { class: 'face tb' }, top(),
          (d => { d.innerHTML = isNew ? '<b>NEW</b>' : LOCK_SVG; return d; })(h('div', { class: 'crest' })),
          h('b', { class: 'nm', text: b.name }), h('span', { class: 'cd', text: b.how }),
          isNew ? h('span', { class: 'tap', text: 'Tap to open' })
            : h('div', { class: 'pw' }, h('div', { class: 'pb' }, h('i', { style: `width:${pc}%` })), h('span', { class: 'tpv', text: `${fmtN(Math.min(cur, target))} / ${fmtN(target)}` }))),
        h('div', { class: 'face tf' }, top(),
          h('span', { class: 'ti-wrap' }, h('img', { class: 'ti', src: trophySrc(b), alt: '', loading: 'lazy', decoding: 'async' }),
            b.thumb ? h('img', { class: 'bdg-thumb', src: b.thumb, alt: '', loading: 'lazy' }) : null),
          h('b', { class: 'nm', text: b.name }), h('span', { class: 'cd', text: b.how }))));
    el.onclick = () => {
      if (el.classList.contains('pend')) {
        el.classList.remove('pend'); el.classList.add('open', 'reveal'); setTimeout(() => el.classList.remove('reveal'), 1300);
        try { const s2 = JSON.parse(localStorage.getItem(flipKey()) || '[]'); s2.push(b.id); localStorage.setItem(flipKey(), JSON.stringify([...new Set(s2)])); } catch {}
        setTimeout(() => toast(`🏅 ${TIER_NAME[b.tier]} badge: ${b.name}!`), 420);
        const hd = $('#bdg-new'); if (hd) { const left = panel.querySelectorAll('.tc.pend').length; hd.textContent = left ? `· ${left} new to open` : ''; }
      } else if (!el.classList.contains('open')) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
    };
    el.onpointermove = e => { if (!el.classList.contains('open') || e.pointerType === 'touch') return; const rc = el.getBoundingClientRect(), x = (e.clientX - rc.left) / rc.width, y = (e.clientY - rc.top) / rc.height;
      el.style.setProperty('--ry', ((x - .5) * 18) + 'deg'); el.style.setProperty('--rx', ((.5 - y) * 14) + 'deg'); el.style.setProperty('--mx', (x * 100) + '%'); };
    el.onpointerleave = () => { el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg'); };
    return h('li', {}, el);
  };
  let idx = 0;
  panel.replaceChildren(
    h('div', { class: 'lv-top' }, h('div', { class: 'lv-num' }, h('small', { text: 'Level' }), h('b', { text: n.lv })),
      h('div', { class: 'lv-bar-wrap' }, h('h2', { id: 'lv-h', text: `${n.xp} XP` }),
        h('div', { class: 'lv-bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': pct }, h('i', { style: `width:${pct}%` })),
        h('p', { class: 'note', text: `${n.to - n.xp} XP to Level ${n.lv + 1}. You get XP for every minute you play, each new game you try, your longest streak, ideas and #1 places.` }))),
    h('h3', { class: 'sub' }, `🏆 Trophy room · ${got.length} of ${all.length} `, h('span', { id: 'bdg-new', class: 'bdg-new', text: pendN ? `· ${pendN} new to open` : '' })),
    ...cats.map(cat => { const bs = all.filter(b => b.cat === cat); return h('section', { class: 'bdg-cat' },
      h('h4', {}, cat, h('span', { class: 'count', text: `${bs.filter(b => b.ok(n)).length} / ${bs.length}` })),
      h('ul', { class: 'tgrid' }, ...bs.map(b => card(b, idx++)))); }));
}
function newBadges() {
  if (!PROG || !signedIn() || !ACC.profile) return;
  const n = progressNums(PROG), all = badgeList(), got = all.filter(b => b.ok(n)).map(b => b.id), key = 'zc.badges.' + ACC.profile.username;
  let seen = null; try { seen = JSON.parse(localStorage.getItem(key) || 'null'); } catch {}
  try { localStorage.setItem(key, JSON.stringify(got)); } catch {}
  if (!seen) return;                                  // first time on this device: no pile of old badges
  const fresh = all.filter(b => got.includes(b.id) && !seen.includes(b.id));
  if (fresh.length) toast(`🏅 New badge${fresh.length > 1 ? 's' : ''}: ${fresh.slice(0, 3).map(b => b.emo + ' ' + b.name).join(', ')}${fresh.length > 3 ? ` and ${fresh.length - 3} more` : ''}! See them in My Games`);
}
const fmtTime = sec => { sec = Math.round(sec || 0); if (sec < 60) return `${sec}s`; const m = Math.floor(sec / 60); if (m < 60) return `${m} min`; return `${Math.floor(m / 60)} h ${m % 60} min`; };

let toastT;
const toast = m => { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 2600); };

/* ---------- art & credit helpers ---------- */
const coverOf = g => g.community ? g.coverUrl : ROOT + g.cover;
const wideOf = g => g.community ? g.coverUrl : ROOT + g.wide;
// Community games: only the nickname is shown, never the sign-in ID (it waits for the nickname list at start).
const makerName = g => g.authorName || (g.community ? 'a Zanycade player' : g.author);
const madeBy = g => (g.authorName || g.author) ? `Made by ${makerName(g)}` : 'Zanycade Original';
const EMO = { Action: '💥', Fighting: '🥊', '3D': '🧊', Space: '🪐', Adventure: '🗺️', Sports: '⚽', Puzzle: '🧩', Racing: '🏎️' };
function artNode(g, cls) {
  const u = coverOf(g);
  if (u) return h('img', { src: u, alt: '', loading: 'lazy', class: cls || null });
  return h('div', { class: 'gen-art', style: genBg(g.slug) }, h('span', { 'aria-hidden': 'true', text: EMO[g.cats[0]] || '🎮' }), g.title);
}
function genBg(s) { let n = 0; for (const c of s) n = (n * 31 + c.charCodeAt(0)) >>> 0; const hue = n % 360; return `background:linear-gradient(140deg,hsl(${hue} 70% 55%),hsl(${(hue + 50) % 360} 70% 38%))`; }

/* ---------- cards ---------- */
/* new & updated: NEW for 2 weeks after a game is added (not the launch-day games), UPDATED for 1 week after "updated" */
const dayOf = d => d ? Date.parse(d + 'T12:00') : 0;
// NEW only for the 4 most recently added games (within 2 weeks, not launch day), so the badge still means something.
let NEW_SET = null;
function newSet() {
  if (NEW_SET) return NEW_SET;
  const launch = Math.min(...GAMES.map(x => dayOf(x.added))), now = Date.now();
  NEW_SET = new Set(MAIN().filter(g => dayOf(g.added) > launch && now - dayOf(g.added) < 2 * WEEK).sort((a, b) => dayOf(b.added) - dayOf(a.added)).slice(0, 4).map(g => g.slug));
  return NEW_SET;
}
function newness(g) {
  if (newSet().has(g.slug)) return 'new';
  if (g.updated && Date.now() - dayOf(g.updated) < WEEK) return 'upd';
  return '';
}
const freshAt = g => Math.max(dayOf(g.added), dayOf(g.updated));
// "New & updated" row: at most 5, newest first.
const freshList = () => openFirst(MAIN().filter(newness).sort((a, b) => freshAt(b) - freshAt(a))).slice(0, 5);
// "▶ 79 plays" on a card: plays from the last 30 days (every account, 20 seconds or more), shown once there is at least one
function playsNode(g) {
  const n = (PLAYS || {})[g.slug] || 0;
  return n && !g.soon ? h('span', { class: 'plays', title: 'Plays in the last 30 days' }, `▶ ${plural(n, 'play')}`) : null;
}
function card(g, opt) {
  const nw0 = newness(g), nw = nw0 === 'upd' && !(opt && opt.notes) ? '' : nw0;
  return h('a', { class: 'card' + (g.soon ? ' is-soon' : nw ? ' is-' + nw : '') + (coinLocked(g) ? ' is-locked' : ''), href: '#/game/' + g.slug, 'aria-label': `${g.title}. ${g.desc}` },
    h('div', { class: 'art' },
      artNode(g),
      h('div', { class: 'badges' },
        g.soon ? h('span', { class: 'badge soon' }, '🔜 COMING SOON') : nw === 'new' ? h('span', { class: 'badge new' }, '🆕 NEW') : nw === 'upd' ? h('span', { class: 'badge upd' }, '✨ UPDATED', h('span', { class: 'bv' }, ` · v${verOf(g)}`)) : null,
        coinLocked(g) ? h('span', { class: 'badge lock', title: 'Unlock with Zany Coins' }, '🔒 ', coinIc(), fmtC(priceOf(g))) : null,
        g.multiplayer ? h('span', { class: 'badge mp' }, '👥 Online') : null,
        g.lang !== 'English' ? h('span', { class: 'badge lang', title: `In-game text is in ${g.lang}` }, g.lang === 'Korean' ? '한국어' : /English/.test(g.lang) && /Korean/.test(g.lang) ? 'EN · 한국어' : g.lang) : null)),
    h('span', { class: 't', text: g.title }),
    h('span', { class: 'by', text: madeBy(g) }),
    h('span', { class: 's', text: g.cats.slice(0, 2).join(' · ') }),
    playsNode(g),
    opt && opt.notes && g.notes && !/new name: Zanycade/i.test(g.notes) ? h('span', { class: 'whatsnew', text: (nw === 'new' ? 'New! ' : 'What’s new: ') + g.notes }) : null);
}
const fill = (el, games) => el.replaceChildren(...games.map(card));

function catTile(name, img, emoji) {
  const n = MAIN().filter(g => inCat(g, name)).length;
  return h('a', { class: 'cat' + (n ? '' : ' none'), href: '#/cat/' + encodeURIComponent(name) },
    CAT_READY.has(img) ? h('img', { src: `${ROOT}img/${img}.webp`, alt: '', loading: 'lazy', onerror: e => e.target.replaceWith(h('span', { class: 'ph', text: emoji })) }) : h('span', { class: 'ph', text: emoji }),
    h('b', { text: name }), h('span', { text: n ? plural(n, 'game') : 'Coming soon' }));
}

/* ---------- hero carousel ---------- */
let heroI = 0, heroT = null, heroPaused = false;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
function buildHero() {
  const fr = freshList().filter(g => wideOf(g)), feat = openFirst(fr.concat(MAIN().filter(g => wideOf(g) && !fr.includes(g)))).slice(0, 6);
  const slides = $('#hero-slides'), picks = $('#hero-picks');
  slides.replaceChildren(...feat.map((g, i) => h('div', { class: 'slide', id: 'slide-' + i, role: 'tabpanel', 'aria-roledescription': 'slide', 'aria-label': `${i + 1} of ${feat.length}: ${g.title}` },
    h('img', { src: wideOf(g), alt: '', loading: i ? 'lazy' : 'eager' }),
    h('div', { class: 'slide-copy' },
      h('span', { class: 'eyebrow' + (newness(g) ? ' fresh' : ''), text: g.soon ? '🔜 Coming soon' : newness(g) === 'new' ? '🆕 New game!' : newness(g) === 'upd' ? '✨ Just updated · v' + verOf(g) : i === 0 ? '★ Featured' : '★ Top pick' }),
      h('h2', { text: g.title }), h('p', { text: g.desc }),
      h('div', { class: 'chips' }, ...g.cats.map(c => h('a', { class: 'chip hero-chip', href: '#/cat/' + encodeURIComponent(c), text: c }))),
      h('div', {}, h('a', { class: 'btn primary', href: '#/game/' + g.slug }, g.soon ? '🔜 Take a look' : '▶ Play now'))))));
  picks.replaceChildren(...feat.map((g, i) => h('button', { class: 'pick', role: 'tab', 'aria-controls': 'slide-' + i, 'aria-label': g.title, onclick: () => showSlide(i, true) },
    h('img', { src: coverOf(g), alt: '' }))));
  showSlide(0);
  const hero = $('#hero');
  const pause = on => { heroPaused = on; hero.classList.toggle('paused', on); };
  hero.addEventListener('mouseenter', () => pause(true)); hero.addEventListener('mouseleave', () => pause(false));
  hero.addEventListener('focusin', () => pause(true)); hero.addEventListener('focusout', () => pause(false));
  if (!reduced) heroT = setInterval(() => { if (!heroPaused && !document.hidden && !$('#v-home').hidden) showSlide(heroI + 1); }, 7000);
}
function showSlide(i, user) {
  const slides = [...document.querySelectorAll('.slide')], picks = [...document.querySelectorAll('.pick')];
  if (!slides.length) return;
  heroI = (i + slides.length) % slides.length;
  slides.forEach((s, k) => { s.classList.toggle('on', k === heroI); s.toggleAttribute('inert', k !== heroI); });
  picks.forEach((p, k) => { p.setAttribute('aria-selected', String(k === heroI)); p.tabIndex = k === heroI ? 0 : -1; });
  if (user) picks.forEach(p => { if (p.getAttribute('aria-selected') === 'true') { p.style.animation = 'none'; p.offsetHeight; p.style.animation = ''; } });
}
$('#hero-picks').addEventListener('keydown', e => {
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); showSlide(heroI + (e.key === 'ArrowRight' ? 1 : -1), true); document.querySelectorAll('.pick')[heroI].focus(); }
});

/* ---------- search (forgiving) ---------- */
const norm = s => s.toLowerCase().replace(/[^a-z0-9가-힣 ]/g, ' ').replace(/\s+/g, ' ').trim();
function near(a, b) { // one typo allowed for words of 4+ letters
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, d = 0;
  while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
  return d + (a.length - i) + (b.length - j) <= 1;
}
function search(q) {
  const words = norm(q).split(' ').filter(Boolean); if (!words.length) return [];
  return GAMES.map(g => {
    const hay = norm(`${g.title} ${g.desc} ${g.cats.join(' ')}`), toks = hay.split(' ');
    let score = 0;
    for (const w of words) {
      if (norm(g.title).includes(w)) score += 3; else if (hay.includes(w)) score += 2;
      else if (w.length >= 4 && toks.some(t => near(w, t.slice(0, w.length + 1)) || near(w, t))) score += 1; else return null;
    }
    return { g, score };
  }).filter(Boolean).sort((a, b) => b.score - a.score).map(x => x.g);
}
const q = $('#q'), sug = $('#suggest');
let sugI = -1;
function renderSuggest() {
  const v = q.value.trim(); const res = v ? search(v).slice(0, 5) : [];
  sugI = -1;
  if (!v) { sug.hidden = true; q.setAttribute('aria-expanded', 'false'); return; }
  sug.replaceChildren(...res.map(g => h('a', { href: '#/game/' + g.slug, role: 'option' }, artNode(g), h('span', {}, g.title, h('small', { text: g.cats.join(' · ') })))),
    h('a', { class: 'all', href: '#/search/' + encodeURIComponent(v), role: 'option' }, res.length ? `See all results for “${v}”` : `No quick match. Search for “${v}”`));
  sug.hidden = false; q.setAttribute('aria-expanded', 'true');
}
q.addEventListener('input', renderSuggest);
q.addEventListener('focus', renderSuggest);
q.addEventListener('keydown', e => {
  const items = [...sug.querySelectorAll('a')];
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault(); if (!items.length) return;
    sugI = (sugI + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items.forEach((a, k) => a.setAttribute('aria-selected', String(k === sugI)));
  } else if (e.key === 'Enter') {
    e.preventDefault(); const v = q.value.trim(); if (!v) return;
    location.hash = sugI >= 0 ? items[sugI].getAttribute('href') : '#/search/' + encodeURIComponent(v);
    closeSuggest();
  } else if (e.key === 'Escape') closeSuggest();
});
const closeSuggest = () => { sug.hidden = true; q.setAttribute('aria-expanded', 'false'); };
document.addEventListener('click', e => { if (!e.target.closest('.search')) closeSuggest(); });
sug.addEventListener('click', () => { closeSuggest(); q.blur(); });

/* ---------- views ---------- */
const VIEWS = ['home', 'categories', 'list', 'my', 'about', 'game', 'admin', 'submit', 'avatar', 'studio', 'friends'];
function show(v, nav) {
  VIEWS.forEach(x => ($('#v-' + x).hidden = x !== v));
  document.querySelectorAll('.nav a').forEach(a => { if (a.dataset.nav === nav) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  window.scrollTo({ top: 0 });
}
function route() {
  if (!GAMES.length) return;
  closeSuggest();
  const [raw, qs = ''] = location.hash.replace(/^#\/?/, '').split('?');
  readChallenge(raw, qs);
  let dec; try { dec = decodeURIComponent(raw); } catch { dec = raw; }
  const [p0, ...rest] = dec.split('/');
  const arg = rest.join('/');
  if (p0 !== 'game') { stopGame(); if (window.GameChat) window.GameChat.hide(); }
  if (p0 !== 'studio' && window.ZanyStudio) window.ZanyStudio.hide();
  if (p0 !== 'search') q.value = '';
  menu.hidden = true;
  document.title = 'Zanycade — Free Original Browser Games';
  if (p0 === 'game' && bySlug(arg)) return openGame(bySlug(arg));
  if (p0 === 'categories') { show('categories', 'categories'); return; }
  if (p0 === 'maker') { const ref = MAIN().find(g => g.slug === arg), who = ref ? ref.author : arg; const mine = MAIN().filter(g => g.author === who); const nm = mine[0] ? makerName(mine[0]) : 'this maker'; return openList(`🎨 Games made by ${nm}`, mine, 'home'); }
  if (p0 === 'cat') return openList(arg === 'Online' ? '👥 Play online together' : `${arg} games`, MAIN().filter(g => inCat(g, arg)), 'categories');
  if (p0 === 'search' && !arg.trim()) { location.hash = '#/'; return; }
  if (p0 === 'search') { q.value = arg; return openList(`Results for “${arg}”`, search(arg), null, arg); }
  if (p0 === 'my') return openMy();
  if (p0 === 'about') { show('about', 'about'); return; }
  if (p0 === 'avatar') return openAvatar();
  if (p0 === 'studio') return openStudio();
  if (p0 === 'submit') return openSubmit();
  if (p0 === 'admin') return openAdmin();
  if (p0 === 'friends' && window.Friends) { show('friends', 'friends'); return window.Friends.open(arg); }
  renderHome(); show('home', 'home');
}
addEventListener('hashchange', route);

// ---- Zany Studio (preview/studio.js, loaded the first time it opens) ----
const APPV = ((document.currentScript && document.currentScript.src.match(/v=(\d+)/)) || [])[1] || '1';
const loadJs = src => new Promise((ok, no) => { if (document.querySelector(`script[data-src="${src}"]`)) return ok(); const t = document.createElement('script'); t.src = src + '?v=' + APPV; t.dataset.src = src; t.onload = ok; t.onerror = no; document.head.append(t); });
async function openStudio() {
  show('studio', 'studio'); document.title = 'Zany Studio — Zanycade';
  try { await Promise.all(['studio-play', 'blockkit', 'studio-gen', 'echo', 'studio-code'].map(f => loadJs(ROOT + 'preview/' + f + '.js'))); await loadJs(ROOT + 'preview/elix/elix.js'); await loadJs(ROOT + 'preview/studio.js'); } // ELIX (the Studio AI) sits in front of echo.js
  catch { toast('Couldn’t open the Studio. Check your internet and try again.'); return; }
  try {
    await window.ZanyStudio.show({ h, toast, ask, askText, ACC, root: ROOT, signedIn, handOff: studioHandOff, sandboxShim: SANDBOX_SHIM });
  } catch { toast('This browser can’t show 3D right now.'); }
}
// The Studio sends a world in through the normal "Submit a game" form (same checks, an owner approves it)
let studioGame = null;
function studioHandOff(g) { studioGame = g; location.hash = '#/submit'; }
function fillFromStudio() {
  if (!studioGame || $('#game-form').hidden) return;
  const g = studioGame; studioGame = null;
  try {
    const dt = new DataTransfer(); dt.items.add(new File([g.html], (g.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'world') + '.html', { type: 'text/html' }));
    $('#g-file-in').files = dt.files;
  } catch { toast('Couldn’t attach your world. Try again.'); return; }
  if (g.cover instanceof Blob) { try { const ct = new DataTransfer(); ct.items.add(new File([g.cover], 'cover.jpg', { type: g.cover.type || 'image/jpeg' })); const ci = $('#g-cover-in'); ci.files = ct.files; ci.dispatchEvent(new Event('change', { bubbles: true })); } catch {} }
  $('#g-title-in').value = g.title;
  if (!$('#g-desc-in').value) $('#g-desc-in').value = g.desc || 'An obstacle world I built in Zany Studio. Reach the finish flag!';
  const o = [...gCat.options].find(x => /action|adventure/i.test(x.value)); if (o) gCat.value = o.value;
  toast('Your game is attached. Check the details, tick the box, then send it. 🛠️');
}


// ---- My avatar: the player's person, dressed up by the player (preview/avatar.js builds it) ----
const AV = { look: null, saved: '', three: null, scene: null, cam: null, ren: null, model: null, raf: 0, tab: 'colors', yaw: 0.5, drag: null };
const AV_TABS = [['colors', '🎨 Colors'], ['face', '🙂 Face'], ['hair', '💇 Hair'], ['hat', '🎩 Hats'], ['shirt', '👕 Shirts'], ['pants', '👖 Pants'], ['shoes', '👟 Shoes']];
const AV_TAB_COLOR = { hair: 'hairColor', hat: 'hatColor', shirt: 'shirtColor', pants: 'pantsColor', shoes: 'shoeColor', face: 'eyes' };
async function loadAvatar() {
  const Z = window.ZanyAvatar; let look = Z.local();
  if (signedIn()) { try { const sv = await ACC.loadSave(Z.SAVE_SLUG); if (sv && sv.data) look = Z.normalize(sv.data.look || sv.data); } catch {} }
  return look;
}
async function openAvatar() {
  show('avatar', 'avatar'); document.title = 'My avatar — Zanycade';
  const Z = window.ZanyAvatar; if (!Z) return;
  AV.look = await loadAvatar(); AV.saved = JSON.stringify(AV.look); AV.yaw = 0.35;
  $('#av-where').textContent = signedIn() ? 'Your avatar is saved to your account, so it follows you to any computer.' : 'Sign in to keep your avatar on every computer. Until then it stays on this one.';
  avTabs(); avOpts();
  try { await avStage(); avRebuild(); } catch { $('#av-hint').textContent = 'This browser can’t show 3D right now, but you can still choose and save.'; }
}
function avTabs() {
  $('#av-tabs').replaceChildren(...AV_TABS.map(([k, t]) => h('button', { class: 'chip av-tab', role: 'tab', 'aria-selected': String(AV.tab === k), onclick: () => { AV.tab = k; avTabs(); avOpts(); } }, t)));
}
function avSet(k, v) { AV.look = window.ZanyAvatar.normalize({ ...AV.look, [k]: v }); avOpts(); avRebuild(); }
function avSwatches(key) {
  const Z = window.ZanyAvatar, cols = key === 'skin' ? Z.SKINS : Z.PALETTE.filter(c => !Z.SKINS.slice(0, 6).includes(c));
  return h('div', { class: 'av-sw', role: 'group', 'aria-label': Z.COLORS[key] + ' color' }, ...cols.map(c => h('button', { class: 'av-dot', style: 'background:' + c, 'aria-label': Z.COLORS[key] + ' ' + c, 'aria-pressed': String(AV.look[key] === c), onclick: () => avSet(key, c) })));
}
function avOpts() {
  const Z = window.ZanyAvatar, t = AV.tab, box = $('#av-opts');
  if (t === 'colors') { box.replaceChildren(...[['skin', 'Skin'], ['trim', 'Glow lines']].flatMap(([k, n]) => [h('h3', { class: 'av-h', text: n }), avSwatches(k)])); return; }
  const kids = [h('div', { class: 'chips av-styles' }, ...(Z.HUMAN[t] || Z.OPT[t]).map(v => h('button', { class: 'chip', 'aria-pressed': String(AV.look[t] === v), onclick: () => avSet(t, v) }, Z.NAMES[t][v])))];
  if (AV_TAB_COLOR[t]) kids.push(h('h3', { class: 'av-h', text: Z.COLORS[AV_TAB_COLOR[t]] + ' color' }), avSwatches(AV_TAB_COLOR[t]));
  box.replaceChildren(...kids);
}
async function avStage() {
  if (AV.ren) { avLoop(); return; }
  const T = AV.three || (AV.three = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js'));
  const cv = $('#av-canvas'), ren = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true });
  ren.setPixelRatio(Math.min(2, devicePixelRatio || 1)); ren.shadowMap.enabled = true;
  const sc = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, 0.1, 50);
  cam.position.set(0, 1.5, 6.2); cam.lookAt(0, 1.15, 0);
  sc.add(new T.HemisphereLight(0xffffff, 0x8877cc, 1.6));
  const sun = new T.DirectionalLight(0xffffff, 1.8); sun.position.set(2.5, 5, 4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sc.add(sun);
  const floor = new T.Mesh(new T.CircleGeometry(1.4, 48), new T.MeshStandardMaterial({ color: 0xe9e5ff, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; sc.add(floor);
  Object.assign(AV, { scene: sc, cam, ren });
  cv.addEventListener('pointerdown', e => { AV.drag = e.clientX; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (AV.drag == null) return; AV.yaw += (e.clientX - AV.drag) * 0.012; AV.drag = e.clientX; });
  cv.addEventListener('pointerup', () => { AV.drag = null; }); cv.addEventListener('pointercancel', () => { AV.drag = null; });
  avLoop();
}
function avRebuild() {
  if (!AV.scene) return;
  if (AV.model) { AV.scene.remove(AV.model); AV.model.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  AV.model = window.ZanyAvatar.build(AV.three, AV.look); AV.model.rotation.y = AV.yaw; AV.scene.add(AV.model);
}
function avLoop() {
  cancelAnimationFrame(AV.raf);
  const step = ms => {
    if ($('#v-avatar').hidden) { AV.raf = 0; return; }
    const cv = AV.ren.domElement, w = cv.clientWidth, hh = cv.clientHeight;
    if (cv.width !== Math.round(w * AV.ren.getPixelRatio()) || cv.height !== Math.round(hh * AV.ren.getPixelRatio())) { AV.ren.setSize(w, hh, false); AV.cam.aspect = w / Math.max(1, hh); AV.cam.updateProjectionMatrix(); }
    if (AV.model) { if (AV.drag == null) AV.yaw += 0.0025; AV.model.rotation.y = AV.yaw; window.ZanyAvatar.animate(AV.model, ms / 1000, 0); }
    AV.ren.render(AV.scene, AV.cam); AV.raf = requestAnimationFrame(step);
  };
  AV.raf = requestAnimationFrame(step);
}
async function avSave() {
  const Z = window.ZanyAvatar; Z.saveLocal(AV.look);
  if (signedIn()) { try { await ACC.writeSave(Z.SAVE_SLUG, { look: AV.look }); } catch { toast('Saved on this computer. Couldn’t reach your account, so try Save again later.'); return; } }
  AV.saved = JSON.stringify(AV.look); toast('Saved! 😎');
}
$('#av-save').addEventListener('click', avSave);
$('#av-random').addEventListener('click', () => { AV.look = window.ZanyAvatar.random(); avOpts(); avRebuild(); });
$('#av-reset').addEventListener('click', () => { AV.look = window.ZanyAvatar.normalize(null); avOpts(); avRebuild(); });

addEventListener('hashchange', () => { const d = document.querySelector('#signin'); if (d && d.open) d.close(); });

// play counts (last 30 days, every account): kept from the last visit so the page draws at once, then refreshed
var PLAYS = (() => { try { return JSON.parse(localStorage.getItem('zc-plays') || '{}') || {}; } catch { return {}; } })();
let playsAsked = false;
function refreshPlays() {
  if (playsAsked || typeof ACC === 'undefined' || !ACC || !ACC.playCounts) return; playsAsked = true;
  ACC.playCounts().then(m => {
    if (!m || typeof m !== 'object') m = {};
    const same = JSON.stringify(m) === JSON.stringify(PLAYS);
    PLAYS = m; try { localStorage.setItem('zc-plays', JSON.stringify(m)); } catch {}
    if (!same && !$('#v-home').hidden) renderHome();
  }).catch(() => {});
}
// card size step from plays: 0 = normal, each step is 1/8 bigger, up to step 4 = 1.5 times (never bigger).
// The most-played game gets step 4; others grow with the square root of their share, and never more steps than plays.
function sizeStep(plays, max) {
  if (!plays) return 0;
  const rel = max <= 1 ? 1 : Math.round(4 * Math.sqrt(plays / max));
  return Math.max(1, Math.min(4, plays, rel));
}
// All games is laid out in tidy rows: every card in a row is the same size and the row is filled edge to edge.
// Cards come most-played first; a row starting with a bigger step holds fewer cards, so those cards are bigger.
// A normal row holds as many cards as before (about 200px each); a row never holds fewer than 2 fewer
// (on a phone: 1 card for the top game, otherwise 2), so nothing gets too big.
function packAll() {
  const g = $('#grid-all'); if (!g || !g.children.length || g.offsetParent === null) return;
  const gap = parseFloat(getComputedStyle(g).columnGap) || 22, W = g.clientWidth;
  const phone = W <= 600, per = phone ? 2 : Math.max(2, Math.floor((W + gap) / (200 + gap))), minN = phone ? 1 : Math.max(2, per - 2);
  const cards = [...g.children];
  for (let i = 0; i < cards.length;) {
    const st = +cards[i].dataset.step || 0;
    let n = phone ? (st >= 4 ? 1 : 2) : Math.max(minN, Math.min(per, Math.round(per / (1 + st / 8))));
    const w = Math.floor((W - (n - 1) * gap) / n * 100) / 100 - 0.01;
    for (const el of cards.slice(i, i + n)) el.style.width = w + 'px';
    i += n;
  }
}
let packObs = null;
function renderHome() {
  refreshPlays();
  renderDaily(); renderEvents();
  $('#parent-strip').hidden = signedIn();   // shown to visitors who aren't signed in (parents usually aren't)
  perksBand();
  const played = playedList().map(bySlug).filter(Boolean);
  const fresh = freshList();
  $('#shelf-new').hidden = !fresh.length; $('#row-new').replaceChildren(...fresh.map(g => card(g, { notes: true })));
  $('#shelf-recent').hidden = !played.length; fill($('#row-recent'), played);
  const open = MAIN().filter(g => !g.soon), soon = MAIN().filter(g => g.soon);
  // more-played games come first in All games, as bigger cards (see sizeStep)
  const max = Math.max(0, ...open.map(g => PLAYS[g.slug] || 0));
  const all = open.map((g, i) => ({ g, i, n: PLAYS[g.slug] || 0 })).sort((a, b) => b.n - a.n || a.i - b.i).map(x => x.g);
  fill($('#grid-all'), all); $('#all-count').textContent = plural(open.length, 'game');
  [...$('#grid-all').children].forEach((el, k) => { const st = sizeStep(PLAYS[all[k].slug] || 0, max); el.dataset.step = st; el.classList.toggle('is-big', st >= 4); });
  packAll();
  if (!packObs && window.ResizeObserver) { packObs = new ResizeObserver(() => requestAnimationFrame(packAll)); packObs.observe($('#grid-all')); }
  $('#shelf-soon').hidden = !soon.length; fill($('#grid-soon'), soon); $('#soon-count').textContent = plural(soon.length, 'game');
}
function openList(title, games, nav, term) {
  $('#list-title').textContent = title; $('#list-count').textContent = plural(games.length, 'game');
  fill($('#grid-list'), openFirst(games));
  $('#list-empty').hidden = games.length > 0;
  if (!games.length) {
    $('#empty-title').textContent = term ? `No games match “${term}” yet.` : 'No games in this category yet. More are on the way!';
    $('#empty-chips').replaceChildren(...['Space', 'Fighting', 'Action', 'Adventure'].map(c => h('a', { class: 'chip', href: '#/cat/' + c, text: c })));
  }
  show('list', nav);
}
let myRefreshing = false;
function openMy(fromRefresh) {
  if (!fromRefresh && signedIn() && !myRefreshing) { myRefreshing = true; refreshAccountData().then(() => { myRefreshing = false; if (!$('#v-my').hidden) openMy(true); }); }
  const saved = savedList().map(bySlug).filter(Boolean), played = playedList().map(bySlug).filter(Boolean);
  fill($('#grid-saved'), saved); fill($('#grid-played'), played);
  renderMySubs();
  const acc = $('#my-account'); acc.hidden = !signedIn();
  if (signedIn() && ACC.profile) { $('#ma-id').textContent = ACC.profile.username; $('#ma-nick').textContent = ACC.profile.nickname; $('#ma-age').textContent = ACC.profile.age ? (ACC.profile.age >= 18 ? '18+' : String(ACC.profile.age)) : '—'; }
  $('#my-paused').hidden = !(signedIn() && ACC.profile && ACC.profile.blocked);
  $('#my-waiting').hidden = !(signedIn() && ACC.profile && ACC.profile.approved === false);
  if (!$('#my-waiting').hidden) $('#my-waiting-t').textContent = isTeenWait() ? '✉️ You can play every game. Leaderboards, online play and sending in games turn on after you confirm your email.' : '👪 You can play every game. Leaderboards, online play and sending in games turn on after your parent approves.';
  if (!$('#my-waiting').hidden && isTeenWait()) { $('#my-parent-line').textContent = ''; $('#my-parent-btn').textContent = 'Confirm my email'; }
  else if (!$('#my-waiting').hidden) ACC.myParentConsent().then(c => { $('#my-parent-line').textContent = c ? (c.status === 'declined' ? `Your parent (${c.email_hint}) said not yet.` : c.expired ? `The message to ${c.email_hint} ran out.` : `We sent a message to ${c.email_hint}.`) : 'We haven’t emailed your parent yet.'; $('#my-parent-btn').textContent = c ? 'Send to my parent again' : 'Ask my parent'; }).catch(() => {});
  if (signedIn()) { renderLearnAcct(); renderRecovery(); if (window.Friends) window.Friends.renderAcct(); }
  const st = $('#my-stats'), on = signedIn() && cloudStats;
  $('#my-lead').hidden = signedIn();
  st.hidden = !on;
  if (on) {
    const fav = [...cloudStats.games].sort((a, b) => b.seconds - a.seconds)[0];
    st.replaceChildren(
      h('div', { class: 'stat' }, h('b', { text: fmtTime(cloudStats.totalSeconds) }), h('span', { text: 'Total play time' })),
      h('div', { class: 'stat' }, h('b', { text: String(cloudStats.totalPlays) }), h('span', { text: cloudStats.totalPlays === 1 ? 'Game played' : 'Games played' })),
      h('div', { class: 'stat' }, h('b', { text: String(cloudStats.games.length) }), h('span', { text: 'Different games tried' })),
      ...(fav && bySlug(fav.slug) ? [h('div', { class: 'stat name' }, h('b', { text: bySlug(fav.slug).title }), h('span', { text: 'Your most played' }))] : []));
    // add per-game records under each played card
    [...$('#grid-played').children].forEach((el, k) => { const r = cloudStats.games.find(x => x.slug === played[k].slug); if (r) el.append(h('span', { class: 'rec', text: `${r.plays}× · ${fmtTime(r.seconds)} · last ${new Date(r.last).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` })); });
  }
  document.querySelectorAll('#v-my h2.sub').forEach((el, i) => (el.hidden = !(i ? played.length : saved.length)));
  $('#my-empty').hidden = saved.length + played.length > 0;
  show('my', 'my');
}

/* ---------- game page ---------- */
let current = null, playing = false;
/* ---------- ideas & hearts under each game ---------- */
const nextVersion = g => (+(g && g.version) || 1) + 1;
// What players see: "1.7", "2.0" (games.json "ver"). The whole number "version" stays for loading fresh files.
const verOf = g => (g && g.ver) || (v => `${1 + Math.floor((v - 1) / 10)}.${(v - 1) % 10}`)(+(g && g.version) || 1);
async function renderComments() {
  const g = current, list = $('#cmt-list'), form = $('#cmt-form'), gate = $('#cmt-gate');
  if (!g || !list) return;
  const isAdm = signedIn() && ACC.profile && ACC.profile.is_admin;
  form.hidden = true; gate.hidden = true;
  if (!signedIn()) { gate.hidden = false; gate.replaceChildren('Sign in to write an idea or give a ❤️. ', h('a', { href: '#', onclick: e => { e.preventDefault(); openSignIn(false); } }, 'Sign in')); }
  else if (ACC.limited) { gate.hidden = false; gate.textContent = `Writing ideas opens ${unlockWhen()}. You can still give ❤️ to ideas you like.`; }
  else form.hidden = false;
  let rows = []; try { rows = await ACC.comments(g.slug); } catch { list.replaceChildren(h('li', { class: 'note', text: 'Couldn’t load ideas right now.' })); return; }
  if (current !== g) return;
  if (!rows.length) { list.replaceChildren(h('li', { class: 'cmt-empty', text: 'No ideas yet. Be the first!' })); return; }
  list.replaceChildren(...rows.map(c => {
    const heart = h('button', { class: 'cmt-heart' + (c.my_heart ? ' on' : ''), 'aria-pressed': String(!!c.my_heart), title: 'Give a heart',
      onclick: async () => { if (!signedIn()) return openSignIn(false); let n; try { n = await ACC.toggleHeart(c.id); } catch { return; } if (n < 0) return toast('Hearts are only for ideas others can see.'); renderComments(); } },
      (c.my_heart ? '❤️ ' : '🤍 ') + c.hearts);
    const tools = h('span', { class: 'cmt-tools' });
    if (c.mine) tools.append(h('button', { class: 'linkish', onclick: async () => { if (!(await ask('Delete your idea?'))) return; try { await ACC.deleteComment(c.id); renderComments(); } catch { toast('Couldn’t delete it.'); } } }, 'Delete'));
    if (isAdm) {
      if (isOwner()) tools.append(c.picked_version
        ? h('button', { class: 'linkish', onclick: async () => { await ACC.adminPickComment(c.id, null).catch(() => {}); renderComments(); } }, 'Unpick')
        : h('button', { class: 'linkish', onclick: async () => { if (!(await ask(`Pick this idea for the next update? It moves to the top and is added to the game requests.`))) return; try { await ACC.adminPickComment(c.id, nextVersion(g)); toast('Picked! It’s in the game requests too.'); } catch { toast('Couldn’t pick it.'); } renderComments(); } }, `⭐ Pick for v${nextVersion(g)}`));
      if (isOwner() || c.status !== 'pending') tools.append(h('button', { class: 'linkish', onclick: async () => { await ACC.adminCommentStatus(c.id, c.status === 'pending' ? 'shown' : 'hidden').catch(() => {}); renderComments(); } }, c.status === 'pending' ? 'Show' : 'Hide'));
    }
    return h('li', { class: 'cmt' + (c.picked_version ? ((+g.version || 1) >= c.picked_version ? ' picked added' : ' picked') : '') + (c.status === 'pending' ? ' pending' : '') },
      c.picked_version ? ((+g.version || 1) >= c.picked_version ? h('div', { class: 'cmt-badge done', text: `✅ Added in an update! Thanks, ${c.nickname}` }) : h('div', { class: 'cmt-badge', text: `⭐ Picked! Coming in the next update` })) : null,
      c.status === 'pending' ? h('div', { class: 'cmt-wait', text: c.mine ? '⏳ Waiting for a grown-up to check it. Only you can see it for now.' : '⏳ Waiting for your check' }) : null,
      h('p', { class: 'cmt-body', text: c.body }),
      h('div', { class: 'cmt-meta' }, h('span', { class: 'cmt-who', text: isAdm && c.username ? `${c.nickname} (${c.username})` : c.nickname }), heart, tools));
  }));
}
$('#cmt-body').addEventListener('input', () => { $('#cmt-count').textContent = `${$('#cmt-body').value.length} / 300`; });
$('#cmt-form').addEventListener('submit', async e => {
  e.preventDefault();
  const body = $('#cmt-body').value.trim(); if (!body || !current) return;
  const go = $('#cmt-go'); go.disabled = true;
  let r; try { r = await ACC.addComment(current.slug, body); } catch { r = 'error'; }
  go.disabled = false;
  if (r === 'shown' || r === 'pending') { $('#cmt-body').value = ''; $('#cmt-count').textContent = '0 / 300'; toast(r === 'shown' ? 'Thanks for your idea! 💡' : 'Thanks! A grown-up will check your idea, then everyone can see it.'); renderComments(); return; }
  toast(r === 'contact' ? 'Please take out emails, phone numbers and links.' : r === 'wait' ? 'That’s a lot of ideas! Wait a little and try again.' : r === 'long' ? 'Please keep it under 300 characters.'
    : r === 'limited' ? `Writing ideas opens ${unlockWhen()}.` : r === 'signin' ? 'Please sign in first.' : 'Couldn’t post. Try again.');
});
async function renderPendingComments() {
  const wrap = $('#adm-cmt-wrap'); let rows = [];
  try { rows = await ACC.adminPendingComments(); } catch { wrap.hidden = true; return; }
  wrap.hidden = !rows.length; $('#adm-cmt-count').textContent = rows.length || '';
  $('#adm-cmt').replaceChildren(...rows.map(c => h('li', {}, h('div', {}, h('b', { text: c.username }), ' on ', h('a', { href: '#/game/' + c.slug, text: c.slug }), h('p', { class: 'cmt-body', text: c.body })),
    h('div', { class: 'si-actions' },
      h('button', { class: 'btn ghost tiny', onclick: async () => { await ACC.adminCommentStatus(c.id, 'hidden').catch(() => {}); renderPendingComments(); } }, 'Hide'),
      !isOwner() ? null : h('button', { class: 'btn primary tiny', onclick: async () => { await ACC.adminCommentStatus(c.id, 'shown').catch(() => {}); renderPendingComments(); } }, 'Show')))));
}
/* ---------- under-13 accounts waiting for a parent: make it obvious what's locked and how to unlock ---------- */
const isWaiting = () => signedIn() && ACC.profile && ACC.profile.approved === false;
// 13+ accounts made from 12/1 start the same way (supabase/044); they turn everything on by confirming their own email.
const isTeenWait = () => isWaiting() && ACC.profile.age >= 13;
const unlockWhen = () => isTeenWait() ? 'after you confirm your email' : 'after your parent approves your account';
const unlockNow = () => isTeenWait() ? confirmMyEmail() : askParent();
async function confirmMyEmail() {
  let r = null; try { r = await ACC.myRecoveryEmail(); } catch {}
  if (r && r.pending_hint && (await ask(`We sent a code to ${r.pending_hint}. Type it now? (Choose Cancel to use a different email.)`))) await enterRecoveryCode();
  else await addRecovery();
}
function lockBand() {
  const b = $('#lock-band'); if (!b) return; b.hidden = !isWaiting(); if (b.hidden) return;
  $('#lock-band-t').textContent = isTeenWait() ? '1:1 battles and rankings open after you confirm your email.' : '1:1 battles and rankings open after your parent says OK.';
  $('#lock-band-btn').textContent = isTeenWait() ? 'Confirm my email' : 'Ask my parent';
}
$('#lock-band-btn').addEventListener('click', () => unlockNow());
// Home: a bright box for accounts still waiting for a parent's OK, listing what they unlock, with the Ask my parent button.
function perksBand() {
  const b = $('#home-perks'); if (!b) return; b.hidden = !isWaiting(); if (b.hidden) return;
  const teen = isTeenWait();
  $('#perks-emo').textContent = teen ? '✉️' : '👪'; $('#perks-h').textContent = teen ? 'Confirm your email to unlock more!' : 'Get your parent’s OK to unlock more!';
  if (teen) { $('#perks-status').textContent = 'Type the 6-number code we email you and all of these turn on.'; $('#perks-btn').textContent = '✉️ Confirm my email'; return; }
  ACC.myParentConsent().then(c => {
    $('#perks-status').textContent = !c ? 'Ask a parent once and all of these turn on.' : c.status === 'declined' ? `Your parent (${c.email_hint}) said not yet. You can ask again.` : c.expired ? `The email to ${c.email_hint} ran out. Send a new one.` : `We emailed ${c.email_hint}. Waiting for their OK.`;
    $('#perks-btn').textContent = c ? '👪 Send to my parent again' : '👪 Ask my parent';
  }).catch(() => { $('#perks-status').textContent = 'Ask a parent once and all of these turn on.'; });
}
$('#perks-btn').addEventListener('click', () => unlockNow());
// welcome = { nick, teen, sent, tried }: shown once right after sign-up, after the parent email has gone out.
async function waitingPopup(welcome) {
  if (!welcome) {
    if (!isWaiting()) return;
    try { if (sessionStorage.getItem('pc.lockpop') === ACC.profile.username) return; sessionStorage.setItem('pc.lockpop', ACC.profile.username); } catch {}
  }
  const hi = welcome ? `Welcome, ${welcome.nick}!` : null;
  if (welcome ? welcome.teen : isTeenWait()) {
    const t = h('dialog', { class: 'confirm gt-dialog' },
      h('div', { class: 'gt-big', text: welcome ? '🎉' : '✉️' }),
      h('h3', { text: hi || 'Confirm your email to unlock more' }),
      h('p', { class: 'gt-sub', text: 'You can already play every game.\nTo battle other players 1:1 and put your nickname on the rankings, confirm your email with a 6-number code.' }),
      h('ul', { class: 'lock-list' }, h('li', { text: '🥊 1:1 battles with other players' }), h('li', { text: '🏆 Your nickname on the rankings' }), h('li', { text: '🎮 Sharing games you make' })),
      h('div', { class: 'gt-foot' }, h('button', { class: 'btn ghost', onclick: () => t.close() }, 'Later'),
        h('button', { class: 'btn primary', onclick: () => { t.close(); confirmMyEmail(); } }, 'Confirm my email')));
    t.addEventListener('close', () => setTimeout(() => t.remove(), 0)); document.body.append(t); t.showModal(); return;
  }
  let c = null; try { c = await ACC.myParentConsent(); } catch {}
  const status = welcome && welcome.tried && !welcome.sent && !c ? 'We couldn’t send the email to your parent just now. Choose Ask my parent to try again.'
    : !c ? (welcome && welcome.sent ? 'We sent your parent an email. Waiting for their OK.' : 'We haven’t emailed your parent yet.') : c.status === 'declined' ? `Your parent (${c.email_hint}) said not yet.` : c.expired ? `The email to ${c.email_hint} ran out. Send a new one.` : `We emailed ${c.email_hint}. Waiting for their OK.`;
  const d = h('dialog', { class: 'confirm gt-dialog' },
    h('div', { class: 'gt-big', text: welcome ? '🎉' : '👪' }),
    h('h3', { text: hi || 'Ask your parent to unlock more' }),
    h('p', { class: 'gt-sub', text: 'You can already play every game.\nTo battle friends 1:1 and put your nickname on the rankings, your parent needs to say OK by email.' }),
    h('ul', { class: 'lock-list' }, h('li', { text: '🥊 1:1 battles with other players' }), h('li', { text: '🏆 Your nickname on the rankings' }), h('li', { text: '🎮 Sharing games you make' })),
    h('p', { class: 'gt-sub', text: status }),
    h('div', { class: 'gt-foot' }, h('button', { class: 'btn ghost', onclick: () => d.close() }, 'Later'),
      h('button', { class: 'btn primary', onclick: () => { d.close(); askParent(); } }, c ? 'Send to my parent again' : 'Ask my parent')));
  d.addEventListener('close', () => setTimeout(() => d.remove(), 0)); document.body.append(d); d.showModal();
}
/* "How to play": draw each control like the real thing — keyboard keys, a WASD or arrow block, a mouse or a finger. */
const mouseSvg = side => `<svg class="kc-mouse" viewBox="0 0 18 24" aria-hidden="true"><rect x="1.5" y="1.5" width="15" height="21" rx="7.5" fill="#fff" stroke="#3b2f86" stroke-width="2"/>${side === 'l' ? '<path d="M9 2.5A6.5 6.5 0 0 0 2.5 9v1.5H9z" fill="#ff4f8b"/>' : side === 'r' ? '<path d="M9 2.5A6.5 6.5 0 0 1 15.5 9v1.5H9z" fill="#ff4f8b"/>' : ''}<path d="M9 2.5v8M2.5 10.5h13" stroke="#3b2f86" stroke-width="1.6"/></svg>`;
function keyCaps(text) {
  const kb = t => h('kbd', { class: t.length > 2 ? 'wide' : '', text: t });
  const cluster = (top, row, label) => h('span', { class: 'kc-pad', role: 'img', 'aria-label': label }, h('span', {}, kb(top)), h('span', {}, ...row.map(kb)));
  const one = raw => {
    const t = raw.trim(), hold = /\(hold\)/i.test(t), base = t.replace(/\s*\(hold\)/i, '');
    if (/^w ?a ?s ?d$/i.test(base)) return cluster('W', ['A', 'S', 'D'], 'W A S D keys');
    if (/^arrow(s| keys)$/i.test(base)) return cluster('↑', ['←', '↓', '→'], 'arrow keys');
    if (/click|mouse|drag/i.test(base)) { const side = /right/i.test(base) ? 'r' : /left|^click/i.test(base) ? 'l' : ''; const m = h('span', { class: 'kc-dev' }); m.innerHTML = mouseSvg(side); m.append(base); return m; }
    if (/^(tap|swipe)/i.test(base)) return h('span', { class: 'kc-dev' }, h('span', { 'aria-hidden': 'true', text: '👆 ' }), base);
    const keys = base.split(/\s*(\+|·)\s*/).filter(Boolean);
    const isKey = x => x === '+' || x === '·' || /^([A-Za-z0-9]|F\d+|Space|Shift|Ctrl|Esc|Enter|Tab|[0-9]–[0-9])$/i.test(x);
    if (keys.every(isKey)) return h('span', { class: 'kc-keys' }, ...keys.map(x => x === '+' || x === '·' ? h('span', { class: 'kc-sep', text: x === '+' ? '+' : '' }) : kb(x)), hold ? h('span', { class: 'kc-hold', text: 'hold' }) : null);
    return h('span', { class: 'kc-dev' }, base);                 // a button or menu in the game, not a key
  };
  const parts = text.split(/\s*\/\s*/);
  const out = h('span', { class: 'kc' });
  parts.forEach((x, i) => { if (i) out.append(h('span', { class: 'kc-or', text: 'or' })); out.append(one(x)); });
  return out;
}
function openGame(g) {
  remixData = null; { const rb = $('#remix-btn'); if (rb) rb.hidden = true; }
  if (current !== g) stopGame();
  current = g; document.title = `${g.title} · Zanycade`; playLabel(); renderComments(); showChallenge();
  if (window.GameChat) window.GameChat.show(g);   // chat for everyone playing this game (gamechat.js)
  setTimeout(() => { if (current === g) countIt('open', g.slug); }, 1500);
  $('#crumbs').replaceChildren(h('a', { href: '#/', text: 'Home' }), h('span', { 'aria-hidden': 'true', text: '›' }), h('a', { href: '#/cat/' + encodeURIComponent(g.cats[0]), text: g.cats[0] }), h('span', { 'aria-hidden': 'true', text: '›' }), h('span', { 'aria-current': 'page', text: g.title }));
  const wb = wideOf(g); $('#start-bg').hidden = !wb; if (wb) $('#start-bg').src = wb;
  $('#start').style.cssText = wb ? '' : genBg(g.slug);
  $('#g-title').textContent = g.title; $('#g-desc').textContent = g.desc;
  const touch = matchMedia('(pointer: coarse)').matches;
  $('#start-note').textContent = touch ? (g.mobile ? 'Tip: tap ⛶ Big screen for the best view.' : 'This game needs a keyboard and mouse. It works best on a computer.')
    : 'Tip: click inside the game first so it can hear your keys.';
  $('#start-note').classList.toggle('mobile-note', touch && !g.mobile);
  $('#keys').replaceChildren(...(g.controls && g.controls.length ? g.controls.map(([k, a]) => h('li', {}, keyCaps(k), h('span', { class: 'act', text: a }))) : [h('li', { class: 'note', text: 'This game explains its controls when it starts.' })]));
  $('#tip').textContent = g.tip || ''; $('#tip').hidden = !g.tip;
  $('#device').textContent = g.mobile ? '📱 Works on a computer or a touch screen.' : '⌨️ Best on a computer with a keyboard and mouse.';
  const cu = coverOf(g); $('#g-cover').hidden = !cu; if (cu) $('#g-cover').src = cu;
  $('#g-name').textContent = g.title;
  $('#req-btn').hidden = !isOwner();
  lockBand();
  showCoins();
  $('#g-meta').replaceChildren(g.author ? h('a', { class: 'by-link', href: '#/maker/' + encodeURIComponent(g.slug), text: madeBy(g) }) : madeBy(g),
    ` · v${verOf(g)} · ${g.cats.join(', ')}${g.multiplayer ? ' · 👥 Online' : ''}`);
  // "From the maker": a line the game's maker wrote about it (games.json "story"); hidden when there is none
  const st = $('#story'); if (st) { st.hidden = !g.story; st.replaceChildren(...(g.story ? [h('b', { text: `✏️ From ${g.author ? makerName(g) : 'the maker'}: ` }), g.story] : [])); }
  const alt = GAMES.find(x => x.variantOf === g.slug) || bySlug(g.variantOf);
  const meta = $('#g-meta'); meta.querySelectorAll('.alt-lang').forEach(n => n.remove());
  if (alt) meta.append(' · ', h('a', { class: 'alt-lang', href: '#/game/' + alt.slug, text: alt.lang === 'Korean' ? '🇰🇷 Play in Korean' : '🇺🇸 Play in English' }));
  syncSave();
  const next = MAIN().filter(x => x !== g && x.slug !== g.variantOf && x.variantOf !== g.slug)
    .sort((a, b) => b.cats.filter(c => g.cats.includes(c)).length - a.cats.filter(c => g.cats.includes(c)).length);
  fill($('#row-next'), next);
  $('#versions').replaceChildren(h('li', {}, h('span', { class: 'v', text: 'v' + verOf(g) }), h('span', { class: 'd', text: new Date((g.updated || g.added) + 'T12:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) }), h('span', { class: 'n', text: g.notes })));
  show('game', null);
}
function syncSave() { const on = current && isSaved(current.slug); const b = $('#save-btn'); b.setAttribute('aria-pressed', String(on)); b.textContent = on ? '♥ Saved' : '♡ Save'; }
/* playing needs an account: without one the sign-in window opens, and the game starts right after signing in */
let pendingPlay = null;
// games.json "soon": true = not open yet; only admins can play it (to test)
const soonLocked = g => !!(g && g.soon && !(signedIn() && ACC.profile && ACC.profile.is_admin));
function playLabel() { const b = $('#play-btn'); if (!b) return; const st = $('#start'); if (st) st.classList.toggle('is-locked', coinLocked(current)); const lk = soonLocked(current); b.disabled = lk; b.innerHTML = lk ? '<span aria-hidden="true">🔜</span> Coming soon' : coinLocked(current) ? `<span aria-hidden="true">🔒</span> Unlock · ${fmtC(priceOf(current))} coins` : signedIn() ? '<span aria-hidden="true">▶</span> Play' : guestLeft() > 0 ? `<span aria-hidden="true">▶</span> Try it · ${mmss(guestLeft())} left today` : '<span aria-hidden="true">🔒</span> Sign in to play'; guestNote(); }
// Under the Play button (no account): say plainly that signing up removes the 5-minute limit (and costs nothing).
function guestNote() {
  const b = $('#play-btn'); if (!b) return;
  let n = $('#guest-note');
  if (!n) { n = h('p', { id: 'guest-note', class: 'guest-note' }); b.after(n); }
  const show = !signedIn() && !soonLocked(current); n.hidden = !show; if (!show) return;
  n.replaceChildren(guestLeft() > 0 ? 'No account yet? You can try games for 10 minutes a day. ' : 'Today’s 10 try-out minutes are used. ',
    h('button', { type: 'button', class: 'linkish', onclick: () => { pendingPlay = current && current.slug; openSignIn(true); } }, 'Sign up'),
    ' to play as much as you like. It’s free!');
}
/* ---------- free play without an account: 10 minutes a day on this device, all games together ---------- */
// Only counted while a game is on screen (tab visible). Leaderboards and online play still need an account.
const GUEST_SECS = 600;
const guestDay = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
function guestUsed() { try { const g = JSON.parse(localStorage.getItem('zc.guest') || '{}'); return g.d === guestDay() ? +g.s || 0 : 0; } catch { return GUEST_SECS; } }
function guestSave(s) { try { localStorage.setItem('zc.guest', JSON.stringify({ d: guestDay(), s: Math.round(s) })); } catch {} }
const guestLeft = () => Math.max(0, GUEST_SECS - guestUsed());
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
let guestTimer = null, guestOn = false;
window.Zany = { guestOk: () => guestOn && !signedIn() && guestLeft() > 0 };   // games/guard.js asks this
function guestClock() {
  let c = $('#guest-clock');
  if (!c) { c = h('button', { id: 'guest-clock', class: 'guest-clock', type: 'button', title: 'Make a free account to keep playing', onclick: () => { pendingPlay = current && current.slug; openSignIn(true); } }); $('#stage').append(c); }
  c.textContent = `⏱ Try-out ${mmss(guestLeft())} · Sign up to keep playing`;
  c.classList.toggle('low', guestLeft() <= 60);
}
function guestStart() {
  guestStop(); guestOn = true; guestClock();
  let last = Date.now();
  guestTimer = setInterval(() => {
    const now = Date.now(), dt = (now - last) / 1000; last = now;
    if (signedIn()) { guestStop(); return; }          // signed in while playing: no more counting
    if (!document.hidden && playing) guestSave(guestUsed() + dt);
    guestClock();
    if (guestLeft() <= 0) guestOver();
  }, 1000);
}
function guestStop() { clearInterval(guestTimer); guestTimer = null; guestOn = false; const c = $('#guest-clock'); if (c) c.remove(); }
function guestOver() {
  guestStop(); stopGame(); playLabel();
  const d = h('dialog', { class: 'confirm gt-dialog' },
    h('div', { class: 'gt-big', text: '🎟️' }),
    h('p', {}, h('b', { text: 'Your 10 try-out minutes for today are up!' })),
    h('p', { text: 'Sign up to keep playing with no time limit. It’s free. Your games and scores come with you, and you can join the leaderboards and online games.' }),
    h('div', { class: 'si-actions' },
      h('button', { class: 'btn ghost', onclick: () => d.close() }, 'Later'),
      h('button', { class: 'btn primary', onclick: () => { d.close(); pendingPlay = current && current.slug; openSignIn(true); } }, 'Sign up (free)')));
  d.addEventListener('close', () => setTimeout(() => d.remove(), 0)); document.body.append(d); d.showModal();
}
// a locked game area asks for the sign-up window (message from games/guard.js, same site only)
addEventListener('message', e => {
  if (e.origin !== location.origin || !e.data || e.data.pc !== 'signup') return;
  if (current) pendingPlay = current.slug;
  stopGame(); openSignIn(true);
});

/* ---------- learning mode: other games cost game minutes (from Math Space War) or 10 Word League coins a minute, with a daily limit ---------- */
const LEARN_GAMES = new Set(['ssat-word-league', 'math-space-war', 'study-arcade']);
const learnOn = () => !!(signedIn() && ACC.profile && ACC.profile.learn_mode);
const needsCoins = g => learnOn() && g && !LEARN_GAMES.has(g.slug);

async function askParent(reason) {
  // Once a parent has approved, the link always goes back to that parent; only the parent can change their email (on their page).
  let cur = null; try { cur = await ACC.myParentConsent(); } catch {}
  let em = '';
  if (cur && cur.status === 'approved') {
    if (!(await ask(`We’ll email a link to your parent (${cur.email_hint}). They can change settings and the parent PIN there. Send it?`))) return;
  } else if (cur && cur.email_hint && !reason) {
    // The parent email is already saved (typed at sign-up): send again to it with one tap, or type a different one.
    const pick = await new Promise(res => {
      const d = h('dialog', { class: 'confirm' }, h('p', {}, 'We’ll send the link again to your parent at ', h('b', { text: cur.email_hint }), '.'),
        h('div', { class: 'si-actions' },
          h('button', { class: 'btn ghost', onclick: () => { d.close(); res('other'); } }, 'Use a different email'),
          h('button', { class: 'btn primary', onclick: () => { d.close(); res('same'); } }, 'Send again')));
      d.addEventListener('close', () => { setTimeout(() => d.remove(), 0); res(null); }); document.body.append(d); d.showModal();
    });
    if (!pick) return;
    if (pick === 'other') { em = await askText('Type your parent’s email. We’ll send them a link to approve your account (and to choose learning mode).', '', 'Send'); if (em === null) return; }
  } else {
    em = await askText(reason || 'Type your parent’s email. We’ll send them a link to approve your account (and to choose learning mode).', '', 'Send');
    if (em === null) return;
  }
  let r; try { r = await ACC.requestParentConsent(em); } catch { return toast('Couldn’t send. Try again.'); }
  if (!r.ok && r.why === 'email' && !em && !(cur && cur.status === 'approved')) { // server not updated yet: ask for the email after all
    em = await askText('Type your parent’s email. We’ll send them a link to approve your account (and to choose learning mode).', '', 'Send'); if (em === null) return;
    try { r = await ACC.requestParentConsent(em); } catch { return toast('Couldn’t send. Try again.'); }
  }
  toast(r.ok ? (r.mailed ? 'Sent! Ask your parent to check their email.' : 'Saved! A Zanycade grown-up will pass the message to your parent.')
    : r.why === 'same' ? 'That’s your own recovery email. Please type your parent’s email.' : r.why === 'email' ? 'That email doesn’t look right.' : r.why === 'wait' ? 'Please wait 2 minutes before sending again.' : r.why === 'limit' ? 'You’ve sent 5 today. Try again tomorrow.' : 'Couldn’t send.');
  if (!$('#v-my').hidden) openMy(true);
}
$('#my-parent-btn').addEventListener('click', () => unlockNow());
/* ---------- password recovery ---------- */
function infoDialog(title, text) {
  const d = h('dialog', { class: 'confirm' }, h('p', {}, h('b', { text: title })), h('p', { text }),
    h('div', { class: 'si-actions' }, h('button', { class: 'btn primary', onclick: () => d.close() }, 'OK')));
  d.addEventListener('close', () => setTimeout(() => d.remove(), 0)); document.body.append(d); d.showModal();
}
$('#forgot-pw').addEventListener('click', async e => {
  e.preventDefault();
  const id = await askText('Type your Zanycade ID. If your account has a confirmed email (your parent’s, or your own recovery email), we’ll send a link to set a new password.', $('#si-id').value.trim(), 'Send link');
  if (id === null) return;
  try { await ACC.requestPasswordReset(id); } catch {}
  // Same answer every time, so nobody can find out which accounts exist or have an email.
  infoDialog('Check your email 📬', 'If your account has a verified email address, we’ve sent you a password reset link. Under 13? We’ll send the link to your parent’s email address instead.\n\nStill no email after 10 minutes? Check your spam folder.\n\nIf your account doesn’t have an email address, you won’t be able to reset your password. Ask a grown-up to help you create a new account.');
});
$('#forgot-id').addEventListener('click', async e => {
  e.preventDefault();
  const em = await askText('Parents: type the email you used to approve your child. We’ll email you every Zanycade ID linked to it.', '', 'Email me the IDs');
  if (em === null) return;
  try { await ACC.sendUsernames(em); } catch {}
  infoDialog('Check your email 📬', 'If any Zanycade IDs are linked to this email, we just sent you the list.');
});
async function addRecovery(pw, email) {
  if (!pw) { pw = await askText('To add a recovery email, first type your current password.', '', 'Next', false, 'password'); if (pw === null) return; }
  if (!email) { email = await askText('Type the email you want to use if you forget your password.', '', 'Send code'); if (email === null) return; }
  let r; try { r = await ACC.setRecoveryEmail(pw, email); } catch { return toast('Couldn’t send the code. Try again.'); }
  if (r !== 'sent') return toast(r === 'password' ? 'That password isn’t right.' : r === 'email' ? 'That email doesn’t look right.' : r === 'wait' ? 'Too many tries. Wait an hour and try again.' : r === 'child' ? (ACC.profile && ACC.profile.age >= 13 ? (ACC.reloadProfile && ACC.reloadProfile(), 'This email belongs to a child account, so this account is now a child account. A parent can turn things on.') : 'Under 13, your parent’s email is used instead.') : 'Couldn’t send the code.');
  await enterRecoveryCode();
}
async function enterRecoveryCode() {
  const was = isTeenWait();
  for (let i = 0; i < 5; i++) {
    const code = await askText('We emailed you a 6-number code. Type it here (it works for 15 minutes).', '', 'Confirm');
    if (code === null) break;
    let r; try { r = await ACC.confirmRecoveryEmail(code); } catch { toast('Couldn’t check the code. Try again.'); break; }
    if (r === 'ok') {
      await ACC.reloadProfile().catch(() => {});
      toast(was && !isWaiting() ? 'Email confirmed ✓ Leaderboards and online play are on!' : 'Email saved. ✓'); break;
    }
    if (r !== 'wrong') { toast('That code ran out. Add the email again to get a new one.'); break; }
    toast('That code isn’t right. Try again.');
  }
  renderRecovery();
}
async function renderRecovery() {
  const row = $('#ma-recovery'); if (!row) return;
  let r; try { r = await ACC.myRecoveryEmail(); } catch { row.hidden = true; return; }
  if (!r || !r.can_add) { row.hidden = true; return; }
  row.hidden = false;
  $('#ma-recovery-state').textContent = r.email_hint ? `${r.email_hint} ✓` : r.pending_hint ? `${r.pending_hint} (waiting for the code)` : 'None — without one, a forgotten password can’t be recovered.';
  const add = $('#ma-recovery-add'), code = $('#ma-recovery-code'), del = $('#ma-recovery-del');
  add.hidden = false; add.textContent = r.email_hint ? 'Change' : 'Add'; add.onclick = () => addRecovery();
  code.hidden = !r.pending_hint; code.onclick = () => enterRecoveryCode();
  del.hidden = !r.email_hint; del.onclick = async () => {
    const pw = await askText('To remove your recovery email, type your current password.', '', 'Remove', false, 'password'); if (pw === null) return;
    let x; try { x = await ACC.removeRecoveryEmail(pw); } catch { return toast('Couldn’t remove it.'); }
    toast(x === 'ok' ? 'Recovery email removed.' : x === 'password' ? 'That password isn’t right.' : 'Too many tries. Wait an hour.'); renderRecovery();
  };
}
// Forgot the parent PIN: a link goes to the parent's email (or the player's confirmed recovery email).
async function forgotPin() {
  let r; try { r = await ACC.requestPinReset(); } catch { return toast('Couldn’t send. Try again.'); }
  if (r === 'parent') toast('We sent a link to your parent’s email to choose a new PIN.');
  else if (r === 'wait') toast('A link was just sent. Please wait an hour before asking again.');
  else askParent('There’s no email on this account yet. Type your parent’s email and we’ll send them a link to choose a new PIN.');
}
async function renderLearnAcct() {
  const st = $('#ma-learn-state'), btn = $('#ma-learn-btn'), coinEl = $('#ma-coins');
  let ls; try { ls = await ACC.learnStatus(); } catch { st.textContent = '—'; return; }
  st.textContent = ls.learn_mode ? 'On' : 'Off';
  coinEl.textContent = '';
  if (ls.learn_mode) walletText(true).then(t => { coinEl.textContent = t; }).catch(() => {});
  const lb = $('#ma-limits-btn'); if (lb) lb.hidden = true;
  const pf = $('#ma-pin-forgot'); if (pf) { pf.hidden = !ls.has_pin; pf.onclick = forgotPin; }
  btn.hidden = false;
  // The parent PIN is only ever set from the parent's email link, so a child can't make one.
  if (!ls.has_pin || (ACC.profile && ACC.profile.age && ACC.profile.age < 13)) {
    btn.textContent = ls.has_pin ? 'Ask my parent to change it' : 'Ask my parent to set it up';
    btn.onclick = () => askParent('Type your parent’s email. We’ll send them a link where they can set the parent PIN and turn learning mode on or off.');
  }
  else {
    if (lb && ls.learn_mode) { lb.hidden = false; lb.onclick = changeLimits; }
    btn.textContent = ls.learn_mode ? 'Turn off (parent PIN)' : 'Turn on (parent PIN)';
    btn.onclick = async () => { const pin = await askText(`Parent: enter your PIN to turn learning mode ${ls.learn_mode ? 'off' : 'on'}.`, '', ls.learn_mode ? 'Turn off' : 'Turn on', false, 'password'); if (pin === null) return;
      let r; try { r = await ACC.setLearnMode(pin, !ls.learn_mode); } catch { return toast('Couldn’t change it. Try again.'); }
      toast(r === 'ok' ? `Learning mode is ${ls.learn_mode ? 'off' : 'on'}.` : r === 'locked' ? 'Too many wrong tries. Try again in 15 minutes.' : r === 'wrong' ? 'Wrong PIN.' : 'Couldn’t change it.'); renderLearnAcct(); };
  }
}
let coinTimer = null, coinMins = 0, wlMins = 0, coinGame = null;
// Paid time is counted by the second, only while a game is on screen and the window is in use.
// "credit" = seconds already paid for; unused seconds carry over to the next game (no new minute each time a game opens).
let leftMin = 0, credit = 0, warned = false, paying = false;
const activeNow = () => playing && !document.hidden && document.hasFocus();
async function refreshLeft() {
  const [w, c] = await Promise.all([ACC.learnWallet().catch(() => null), ACC.walletCoins().catch(() => 0)]);
  let n = (w ? w.math_min : 0) + Math.floor(c / ACC.WL_PER_MIN);
  if (w && w.play_cap != null) n = Math.min(n, Math.max(0, w.play_cap - w.play_today));
  leftMin = n; drawLeft();
}
function drawLeft() {
  let el = $('#play-timer');
  if (!coinTimer) { if (el) el.hidden = true; return; }
  if (!el) { el = h('div', { id: 'play-timer', class: 'play-timer', 'aria-live': 'polite' }); $('#stage').append(el); }
  const secs = Math.max(0, leftMin * 60 + credit), t = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  el.textContent = activeNow() ? `⏱ ${t} left` : `⏸ Paused · ${t} left`;
  el.classList.toggle('low', secs <= 60); el.hidden = false;
  if (secs <= 60 && !warned) { warned = true; toast('1 minute of game time left!'); }
}
const capText = c => c == null ? 'no daily limit' : `${c} min a day`;
// "⏱ 3 game min · 🪙 120 coins (= 12 min) · today 20 / 60 min"
async function walletText(long) {
  const [w, c] = await Promise.all([ACC.learnWallet().catch(() => null), ACC.walletCoins().catch(() => 0)]);
  const per = ACC.WL_PER_MIN, gm = w ? w.math_min : 0;
  if (long) {
    const mins = gm + Math.floor(c / per);
    return `You have ${plural(mins, 'minute')} of game time (${plural(gm, 'minute')} from Math Space War + ${plural(c, 'Word League coin')}). ` +
      (w ? (w.play_cap == null ? `Today: ${plural(w.play_today, 'minute')} played.` : `Today: ${w.play_today} of ${w.play_cap} minutes used.`) : '');
  }
  const parts = [`⏱ ${gm} game min`, `🪙 ${c} coin${c === 1 ? '' : 's'}${long ? ` (${per} coins = 1 min)` : ''}`];
  if (w) parts.push(w.play_cap == null ? `today ${w.play_today} min` : `today ${w.play_today} / ${w.play_cap} min`);
  return parts.join(' · ');
}
async function showCoins() { const el = $('#g-coins'); if (!needsCoins(current)) { el.hidden = true; return; } try { el.textContent = await walletText(false); el.hidden = false; } catch { el.hidden = true; } }
async function changeLimits() {
  let w = null; try { w = await ACC.learnWallet(); } catch {}
  const cap = await askText(`Parent: minutes of other games per day (now ${capText(w && w.play_cap)}). Type 0–600, or leave empty for no limit.`, w && w.play_cap != null ? String(w.play_cap) : '', 'Next', false, 'text', true);
  if (cap === null) return;
  const capN = cap.trim() === '' ? null : parseInt(cap, 10);
  if (capN !== null && !(capN >= 0 && capN <= 600)) return toast('Type a number from 0 to 600.');
  const gr = await askText(`School grade for Math Space War (1–12). Only rounds at this grade or higher give game minutes. Leave empty to use the age (grade ${w ? w.math_grade : '?'} now).`, w && w.math_grade ? String(w.math_grade) : '', 'Next', false, 'text', true);
  if (gr === null) return;
  const grN = gr.trim() === '' ? null : parseInt(gr, 10);
  if (grN !== null && !(grN >= 1 && grN <= 12)) return toast('Type a grade from 1 to 12.');
  const ec = await askText(`Most game time your child can earn per day from the learning games, Math Space War, Study Arcade and Word League together (now ${w ? w.math_cap : 30} min). Type 0–600.`, w ? String(w.math_cap) : '30', 'Next');
  if (ec === null) return;
  const ecN = parseInt(ec, 10);
  if (!(ecN >= 0 && ecN <= 600)) return toast('Type a number from 0 to 600.');
  const pin = await askText('Parent: enter your PIN to save.', '', 'Save', false, 'password'); if (pin === null) return;
  let r; try { r = await ACC.setLearnLimits(pin, capN, grN, ecN); } catch { return toast('Couldn’t save. Try again.'); }
  toast(r === 'ok' ? 'Saved.' : r === 'locked' ? 'Too many wrong tries. Try again in 15 minutes.' : r === 'wrong' ? 'Wrong PIN.' : 'Couldn’t save.'); renderLearnAcct();
}
function needCoinsDialog(g, why) {
  const cap = why === 'cap';
  const go = slug => () => { d.close(); location.hash = '#/game/' + slug; };
  const card = (slug, icon, name, line) => h('button', { class: 'gt-card', onclick: go(slug) },
    h('span', { class: 'gt-ic', text: icon }), h('span', { class: 'gt-tx' }, h('b', { text: name }), h('small', { text: line })), h('span', { class: 'gt-go', text: '›' }));
  const d = h('dialog', { class: 'confirm gt-dialog' },
    h('div', { class: 'gt-big', text: cap ? '⏰' : '⏱' }),
    h('h3', { text: cap ? 'That’s all for today!' : why === 'out' ? 'Your game time is up!' : 'You need game time first' }),
    h('p', { class: 'gt-sub', text: cap ? 'Come back tomorrow for more game time.\nThe learning games are still open.' : 'Play a learning game to earn more.' }),
    card('math-space-war', '🧮', 'Math Space War', '8 right out of 10 = 1 minute'),
    bySlug('study-arcade') && !soonLocked(bySlug('study-arcade')) ? card('study-arcade', '🕹️', 'Study Arcade', '8 right out of 10 = 1 minute') : null,
    card('ssat-word-league', '📚', 'Word League', 'Earn coins = more minutes'),
    h('div', { class: 'gt-foot' }, h('a', { href: ROOT + 'learning.html', target: '_blank', rel: 'noopener' }, 'How it works'),
      h('button', { class: 'btn ghost', onclick: () => d.close() }, 'Not now')));
  d.addEventListener('close', () => setTimeout(() => d.remove(), 0)); document.body.append(d); d.showModal();
}
function stopCoinTimer() {
  clearInterval(coinTimer); coinTimer = null; drawLeft();
  if (wlMins && coinGame) { const n = wlMins, t = coinGame; ACC.walletNote(`Zanycade: ${t} (${n} min)`, n * ACC.WL_PER_MIN).catch(() => {}); }
  coinMins = 0; wlMins = 0; coinGame = null;
}
// Pays one minute: game minutes first, then Word League coins. Returns 'math' | 'wl' | 'cap' | 'none'.
async function payMinute() {
  const per = ACC.WL_PER_MIN;
  let coins = 0; try { coins = await ACC.walletCoins(); } catch {}
  let r = 'none'; try { r = await ACC.playMinute(coins >= per); } catch { return 'none'; }
  if (r === 'wl') { let ok = false; try { ok = await ACC.walletSpend(per); } catch {} if (!ok) return 'none'; wlMins++; }
  return r;
}
async function secondTick() {
  if (!playing || !current || !coinTimer) return;
  if (activeNow() && !paying) {
    credit--;
    if (credit <= 0) {
      paying = true; const r = await payMinute(); paying = false;
      if (r !== 'math' && r !== 'wl') { credit = 0; const g = current; stopGame(); needCoinsDialog(g, r === 'cap' ? 'cap' : 'out'); return; }
      credit += 60; coinMins++; showCoins(); refreshLeft();
    }
  }
  drawLeft();
}
let starting = false;
async function playGame() {
  if (!current || starting) return;
  starting = true;
  try { await playGameInner(); } finally { starting = false; }
}
async function playGameInner() {
  if (soonLocked(current)) { toast(`${current.title} is coming soon. Check back later!`); return; }
  if (!signedIn() && guestLeft() > 0) guestStart();
  else if (!signedIn()) {
    pendingPlay = current.slug; openSignIn(false);
    $('#si-form .si-lead').textContent = `Sign in to play ${current.title}. New here? Make a free account — it only takes a minute.`;
    return;
  }
  pendingPlay = null;
  if (coinLocked(current)) { buyDialog(current); return; }
  if (needsCoins(current)) {
    stopCoinTimer(); coinGame = current.title;
    if (credit <= 0) {
      const r = await payMinute();
      if (r !== 'math' && r !== 'wl') { coinGame = null; wlMins = 0; needCoinsDialog(current, r === 'cap' ? 'cap' : 'none'); return; }
      credit = 60; coinMins = 1;
    }
    warned = false; coinTimer = setInterval(secondTick, 1000); showCoins(); refreshLeft();
  }
  csStop(); pgStop();
  const game = current, saved = game.community ? await pgLoad(game.slug) : (await csBefore(game.slug), null);
  if (current !== game) return;   // the player left while the save was loading
  const st = $('#stage'); st.querySelectorAll('iframe').forEach(f => f.remove());
  let f;
  if (current.community) {
    f = h('iframe', { sandbox: 'allow-scripts allow-pointer-lock', allow: 'autoplay; gamepad', title: current.title });
    pgLive = { slug: current.slug, frame: f, keys: Object.assign({}, saved.keys), t: saved.t, dirty: false, cache: pgCacheKey(current.slug), uid: csUid() };
    const loadGame = (tries = 0) => fetch(current.fileUrl, { cache: tries ? 'reload' : 'no-cache' })
      .then(r => { if (!r.ok) throw new Error('file ' + r.status); return r.text(); })
      .then(avatarFresh).then(html => {
        const linked = signedIn() && COIN.on && COIN.bridge.has(game.slug);
        if (linked) html = coinPatch(game.slug, html);
        const shim = pgShim(saved.keys) + (linked ? coinShim(COIN.coins) : '');
        let page = shim + avatarShim() + html;
        try { const on = onlineShim(html); if (on) page = shim + avatarShim() + on + overloadMaps(html); } catch (e) { console.warn('online extras skipped', e); }
        f.srcdoc = page;
        try { remixOffer(html); } catch (e) {}
      })
      .catch(e => { console.error('game load', e); if (tries < 1) return loadGame(tries + 1); toast('We couldn’t load this game. Try again. (' + String(e && e.message || e).slice(0, 40) + ')'); });
    loadGame();
  } else f = h('iframe', { src: `${ROOT}games/${current.slug}/?v=${encodeURIComponent(current.version || 1)}`, allow: 'autoplay; fullscreen; gamepad', title: current.title });
  if (!current.community) csStart(current.slug);
  $('#start').hidden = true; st.append(f); fitFrame(); playing = true; markPlayed(current.slug); beginSession(current.slug); coinEarnStart(current.slug); watchDaily(current); watchBest(current);
  setTimeout(() => f.focus(), 400);
  if (SMALL()) setFull(true);   // phones: open the game full screen, like other game sites
}
// Games are designed for a full desktop window. When the player box is smaller than 1280×720,
// render the game at that size and scale it down so nothing gets cut off.
const MIN_W = 1280, MIN_H = 720;
const SMALL = () => window.innerWidth < 860;
function fitFrame() {
  const st = $('#stage'), f = st && st.querySelector('iframe'); if (!f) return;
  const top = st.classList.contains('full') ? (st.querySelector('.big-bar')?.offsetHeight || 0) : 0;
  const w = st.clientWidth, hgt = st.clientHeight - top;
  const s = SMALL() ? 1 : Math.min(1, w / MIN_W, hgt / MIN_H);
  f.style.width = (w / s) + 'px'; f.style.height = (hgt / s) + 'px';
  f.style.transform = s < 1 ? `scale(${s})` : ''; f.style.transformOrigin = '0 0';
  f.style.top = top + 'px'; f.style.left = '0';
}
new ResizeObserver(fitFrame).observe(document.querySelector('#stage'));
/* ---------- progress saved to the account (not for quick minigames) ----------
   Site games keep their progress in this browser (localStorage). For the bigger games the site copies those keys
   to the player's account (game_saves row 'ls-<slug>') and puts them back on another computer. Game files are not touched.
   Player-made games run in a sandbox with no storage of their own: their storage is handed in at start and every
   change comes back here by message, then is kept in this browser and in the account (row 'pg-<slug>'). */
const CS_KEYS = {
  'black-hole': ['bhs_save', 'bhs_set'], 'doctor-beat': ['drbeat_v4'], 'blue-sea-fishing': ['calm-lake-3d'],
  'click-clack-rush': ['keycapEscape.v1'], 'voidbound': ['voidbound_save_v1'], 'starheir': ['cosmic-accretion-v10', 'cosmic-accretion-meta'],
  'deep-space-miner': ['dsm_save_v5'], 'echoes-of-the-unknown': ['echoes.save.v1', 'echoes.settings.v1'], 'planet-maker': ['planet_*']
};
const CS_MAX = 1024 * 1024, PG_MAX_KEYS = 500;
const csMeta = {
  get(slug) { try { return JSON.parse(localStorage.getItem('zc.cs.' + slug)) || null; } catch { return null; } },
  set(slug, m) { try { localStorage.setItem('zc.cs.' + slug, JSON.stringify(m)); } catch {} }
};
function csHash(str) { let h = 5381; for (let i = 0; i < str.length; i++) h = (h * 33 + str.charCodeAt(i)) | 0; return h + ':' + str.length; }
function csRead(slug) {   // the game's own keys, as stored now in this browser
  const out = {};
  for (const k of CS_KEYS[slug] || []) {
    if (k.endsWith('*')) { const pre = k.slice(0, -1); for (let i = 0; i < localStorage.length; i++) { const kk = localStorage.key(i); if (kk && kk.startsWith(pre) && !kk.endsWith('.bak')) out[kk] = localStorage.getItem(kk); } }
    else { const v = localStorage.getItem(k); if (v != null) out[k] = v; }
  }
  return out;
}
function csWrite(slug, keys, backupOld) {
  const old = csRead(slug);
  try {
    if (backupOld) for (const [k, v] of Object.entries(old)) localStorage.setItem(k + '.bak', v);
    for (const k of Object.keys(old)) if (!(k in keys)) localStorage.removeItem(k);
    for (const [k, v] of Object.entries(keys)) if (typeof v === 'string') localStorage.setItem(k, v);
  } catch (e) { console.warn('cloud save: could not restore', e); }
}
let csLive = null;   // { slug, timer }
const csTimeout = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(undefined), ms))]);
// Before the game opens: bring the account's copy in if it is newer than what this browser has.
async function csBefore(slug) {
  if (!CS_KEYS[slug] || !signedIn() || !ACC.loadSave) return;
  let row; try { row = await csTimeout(ACC.loadSave('ls-' + slug), 3000); } catch { return; }
  if (row === undefined) return;   // too slow: play with this browser's copy, it will be sent later
  const cloud = row && row.data && row.data.keys && typeof row.data.keys === 'object' ? row.data : null;
  const uid = csUid(); let local = csRead(slug), lstr = JSON.stringify(local), meta = csMeta.get(slug);
  if (meta && meta.u && meta.u !== uid) {   // another account played this game on this computer: keep theirs aside as .bak
    if (cloud) { csWrite(slug, cloud.keys, true); csMeta.set(slug, { u: uid, t: +cloud.t || 0, h: csHash(JSON.stringify(csRead(slug))) }); }
    else { csWrite(slug, {}, true); csMeta.set(slug, { u: uid, t: 0, h: csHash('{}') }); }
    return;
  }
  if (!cloud) return;
  const cstr = JSON.stringify(cloud.keys);
  if (cstr === lstr) { csMeta.set(slug, { u: uid, t: +cloud.t || 0, h: csHash(lstr) }); return; }
  const localEmpty = !Object.keys(local).length;
  const localChanged = !meta || meta.h !== csHash(lstr);          // played here since the last copy
  const cloudChanged = !meta || (+cloud.t || 0) !== meta.t;       // played somewhere else since the last copy
  let useCloud;
  if (localEmpty) useCloud = true;
  else if (!meta) useCloud = true;                 // first time on this computer: the account wins, this browser's copy is kept as .bak
  else if (cloudChanged && !localChanged) useCloud = true;
  else useCloud = false;                           // this computer has newer play (or both changed): keep it, keep the account's copy as .bak
  if (useCloud) { csWrite(slug, cloud.keys, !localEmpty); csMeta.set(slug, { u: uid, t: +cloud.t || 0, h: csHash(JSON.stringify(csRead(slug))) }); }
  else if (cloudChanged) { try { for (const [k, v] of Object.entries(cloud.keys)) if (typeof v === 'string') localStorage.setItem(k + '.bak', v); } catch {} }
}
async function csPush(slug) {
  if (!CS_KEYS[slug] || !signedIn() || !ACC.writeSave) return;
  const uid = csUid(), keys = csRead(slug), str = JSON.stringify(keys), h = csHash(str), meta = csMeta.get(slug);
  if (meta && meta.u && meta.u !== uid) return;   // not this account's copy
  if (meta && meta.h === h) return;
  if (!Object.keys(keys).length) return;
  if (str.length > CS_MAX) { console.warn('cloud save: ' + slug + ' is too big to copy to the account (' + str.length + ' bytes)'); return; }
  const t = Date.now();
  try { await ACC.writeSave('ls-' + slug, { v: 1, t, keys }); csMeta.set(slug, { u: uid, t, h }); } catch (e) { console.warn('cloud save: not sent', e && e.message); }
}
function csStart(slug) { csStop(); if (!CS_KEYS[slug] || !signedIn()) return; csLive = { slug, timer: setInterval(() => csPush(slug), 20000) }; }
function csStop() { if (!csLive) return; clearInterval(csLive.timer); const s = csLive.slug; csLive = null; csPush(s); }

// Player-made games: the sandbox's storage, kept here.
let pgLive = null;   // { slug, frame, keys, t, dirty, saveT, pushT }
const csUid = () => (signedIn() && ACC.user && ACC.user.id) || '';
const pgCacheKey = slug => 'zc.pg.' + (csUid() || 'guest') + '.' + slug;   // each account (and guests) keeps its own copy on a shared computer
function pgLocal(slug) { try { const d = JSON.parse(localStorage.getItem(pgCacheKey(slug))); return d && d.keys && typeof d.keys === 'object' ? d : null; } catch { return null; } }
async function pgLoad(slug) {
  const local = pgLocal(slug); let cloud = null;
  if (signedIn() && ACC.loadSave) { try { const row = await csTimeout(ACC.loadSave('pg-' + slug), 3000); cloud = row && row.data && row.data.keys && typeof row.data.keys === 'object' ? row.data : null; } catch {} }
  const pick = cloud && (!local || (+cloud.t || 0) >= (+local.t || 0)) ? cloud : local;
  return pick ? { keys: pick.keys, t: +pick.t || 0 } : { keys: {}, t: 0 };
}
function pgShim(keys) {   // the sandbox's storage: starts with the saved keys and sends every change to the site
  const init = JSON.stringify(keys || {}).replace(/</g, '\\u003c');
  return '<script>(function(){var m=' + init + ';function send(o){try{parent.postMessage(Object.assign({type:"zc:ls"},o),"*")}catch(e){}}' +
    'function mk(p){var d={};return{getItem:function(k){k=String(k);var o=p?m:d;return Object.prototype.hasOwnProperty.call(o,k)?o[k]:null},' +
    'setItem:function(k,v){k=String(k);v=String(v);if(p){if(m[k]===v)return;m[k]=v;send({op:"set",k:k,v:v})}else d[k]=v},' +
    'removeItem:function(k){k=String(k);if(p){if(!(k in m))return;delete m[k];send({op:"del",k:k})}else delete d[k]},' +
    'clear:function(){if(p){m={};send({op:"clear"})}else d={}},key:function(i){return Object.keys(p?m:d)[i]||null},get length(){return Object.keys(p?m:d).length}}}' +
    'try{window.localStorage.getItem("x")}catch(e){try{Object.defineProperty(window,"localStorage",{value:mk(true)});Object.defineProperty(window,"sessionStorage",{value:mk(false)})}catch(_){}}})();<\/script>';
}
function pgSaveLocal() { if (!pgLive) return; const str = JSON.stringify({ t: pgLive.t, keys: pgLive.keys }); if (str.length > CS_MAX) return; try { localStorage.setItem(pgLive.cache, str); } catch {} }
async function pgPush(live) {
  live = live || pgLive; if (!live || !live.dirty || !live.uid || live.uid !== csUid() || !ACC.writeSave) return;
  const str = JSON.stringify(live.keys); if (str.length > CS_MAX) { console.warn('cloud save: this game keeps too much to copy to the account'); return; }
  live.dirty = false;
  try { await ACC.writeSave('pg-' + live.slug, { v: 1, t: live.t, keys: live.keys }); } catch (e) { live.dirty = true; console.warn('cloud save: not sent', e && e.message); }
}
addEventListener('message', e => {
  const d = e.data; if (!d || d.type !== 'zc:ls' || !pgLive || !pgLive.frame || e.source !== pgLive.frame.contentWindow) return;
  const K = pgLive.keys;
  if (d.op === 'set') {
    if (typeof d.k !== 'string' || typeof d.v !== 'string' || d.k.length > 200) return;
    if (!(d.k in K) && Object.keys(K).length >= PG_MAX_KEYS) return;
    K[d.k] = d.v;
  } else if (d.op === 'del') { if (typeof d.k !== 'string') return; delete K[d.k]; }
  else if (d.op === 'clear') { for (const k of Object.keys(K)) delete K[k]; }
  else return;
  pgLive.t = Date.now(); pgLive.dirty = true;
  clearTimeout(pgLive.saveT); pgLive.saveT = setTimeout(pgSaveLocal, 800);
  clearTimeout(pgLive.pushT); pgLive.pushT = setTimeout(() => pgPush(), 8000);
});
function pgStop() { if (!pgLive) return; const live = pgLive; clearTimeout(live.saveT); clearTimeout(live.pushT); pgSaveLocal(); pgLive = null; pgPush(live); }
document.addEventListener('visibilitychange', () => { if (!document.hidden) return; if (csLive) csPush(csLive.slug); if (pgLive) { pgSaveLocal(); pgPush(); } });
addEventListener('pagehide', () => { if (csLive) csPush(csLive.slug); if (pgLive) { pgSaveLocal(); pgPush(); } });

// Player-made games can't use the site's storage inside the sandbox, so give them a temporary one.
const SANDBOX_SHIM = '<script>(function(){var m={};var s={getItem:function(k){return Object.prototype.hasOwnProperty.call(m,k)?m[k]:null},setItem:function(k,v){m[k]=String(v)},removeItem:function(k){delete m[k]},clear:function(){m={}},key:function(i){return Object.keys(m)[i]||null},get length(){return Object.keys(m).length}};try{window.localStorage.getItem("x")}catch(e){try{Object.defineProperty(window,"localStorage",{value:s});Object.defineProperty(window,"sessionStorage",{value:s})}catch(_){}}})();<\/script>';
// Games made in Zany Studio carry a copy of avatar.js from the day they were published. Swap it for today's, so every
// Studio game shows the new person avatar (request: old Studio games use the new character). Left alone if not found.
let avatarSrc = null;
function avatarFresh(html) {
  const RE = /\/\/ Zanycade avatar:[\s\S]*?window\.ZanyAvatar = \{[^{}]*\};\s*\}\)\(\);/;
  if (!RE.test(html)) return html;
  const tag = document.querySelector('script[src*="avatar.js"]'), url = tag ? tag.src : ROOT + 'preview/avatar.js';
  avatarSrc = avatarSrc || fetch(url).then(r => r.ok ? r.text() : '').catch(() => '');
  return avatarSrc.then(src => (src && RE.test(src)) ? html.replace(RE, () => src.match(RE)[0].replace(/<\/script/gi, '<\\/script')) : html);
}
// Player games can't read the site's storage, so hand them the player's avatar (only allowed choices, see avatar.js)
function avatarShim() { try { return '<script>window.ZANY_AVATAR=' + JSON.stringify(window.ZanyAvatar.local()).replace(/</g, '\\u003c') + ';</' + 'script>'; } catch { return ''; } }
// PROJECT: OVERLOAD (player-made) brings its own online menu that needs a game server. overload-net.js plays that server
// over Supabase Realtime. Only for signed-in players who may battle friends (same rule as "Beat my score!").
const mayPlayOnline = () => signedIn() && !isWaiting() && !(ACC.profile && ACC.profile.blocked);
function onlineShim(html) {
  try { return onlineShimTags(html); } catch (e) { console.warn('online play off', e); return ''; }   // never stop the game from loading
}
function onlineShimTags(html) {
  if (!html.includes('OVERLOAD_MP') || !mayPlayOnline()) return '';
  const tag = (document.querySelector('script[src*="app.js"]') || {}).src || '', v = (tag.match(/[?&]v=(\d+)/) || [])[1] || '1';
  const net = new URL(ROOT + 'preview/overload-net.js?v=' + v, location.href).href;
  return '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.57.4/dist/umd/supabase.min.js" crossorigin="anonymous"></' + 'script>' +
    '<script>window.ZANY_NET=' + JSON.stringify(ACC.realtimeConfig()).replace(/</g, '\\u003c') + ';</' + 'script><script src="' + net + '"></' + 'script>';
}
// Online maps (overload-net.js): three small openings in the game's room builder so each online map has its own size
// and layout. If the game was rebuilt and these spots changed, nothing is touched and online play uses its usual rooms.
// The Christmas 1 keeps its coins in Zany Coins when the site links it (request #229). Applied only when every spot is found
// exactly once, so a new version of the game that changes these lines simply keeps its own coins.
const COIN_PATCH = {
  'the-christmas-1-q9co': [
    ["function emptyPlot(k)", "// Zanycade coin bridge: when the site links this game to the player's Zany Coins (signed in), the coins in this game ARE\n// Zany Coins: spending here spends them, piñatas earn them (the site limits how fast). Guests keep this browser's coins as\n// before. Coins from before the link stay in the save (localCoins) for guest play and are not added to Zany Coins.\nconst ZC = (typeof window !== 'undefined' && window.ZANY_COINS && window.ZANY_COINS.linked) ? window.ZANY_COINS : null;\nlet zcRefund = false, zcNote = 0, zcHooked = false;\nfunction zcNotice(text) { if (Date.now() - zcNote < 120000) return; zcNote = Date.now(); for (const p of room.players.values()) send(p.ws, { t: 'notice', kind: 'error', text }); }\nfunction zcLink(prof) {\n  if (!ZC) { if (typeof prof.coins !== 'number') prof.coins = typeof prof.localCoins === 'number' ? prof.localCoins : START_COINS; return; }\n  const dsc = Object.getOwnPropertyDescriptor(prof, 'coins'); if (dsc && dsc.get) return;\n  if (typeof prof.coins === 'number') prof.localCoins = prof.coins;\n  Object.defineProperty(prof, 'coins', { configurable: true, enumerable: false,\n    get() { return ZC.coins; },\n    set(v) {\n      const d = Math.round(v - ZC.coins);\n      if (d < 0) ZC.spend(-d, 'christmas').then(r => { if (r && !r.ok && r.why !== 'short') zcNotice('Couldn’t reach Zanycade. Check your internet.'); });\n      else if (d > 0) (zcRefund ? ZC.refund(d, 'sold') : ZC.earn(d, 'pinata')).then(r => { if (r && r.capped) zcNotice(r.given ? `Coin limit: +${r.given} Zany Coins this time. Other games earn coins too!` : 'Piñata coin limit reached for now. Play on, or earn coins in other games!'); });\n    } });\n  if (!zcHooked) { zcHooked = true; ZC.onChange(() => { for (const p of room.players.values()) sendProfile(p); }); }\n}\n\nfunction emptyPlot(k)"],
    ["  const prof = db[token]; if (m.name) prof.name = cleanName(m.name);", "  const prof = db[token]; if (m.name) prof.name = cleanName(m.name); zcLink(prof);"],
    ["  send(ws, { t: 'chat', sys: true, text: 'Solo preview — progress is saved in this browser.' });", "  send(ws, { t: 'chat', sys: true, text: 'Solo preview — progress is saved in this browser.' });\n  if (ZC) send(ws, { t: 'chat', sys: true, text: 'Your coins here are your Zany Coins: the same coins you use on Zanycade.' });"],
    ["pr.machines.splice(i, 1); pr.coins += value;", "pr.machines.splice(i, 1); zcRefund = true; pr.coins += value; zcRefund = false;"]
  ]
};
function coinPatch(slug, html) {
  const swaps = COIN_PATCH[slug]; if (!swaps) return html;
  if (!swaps.every(([a]) => html.split(a).length === 2)) return html;
  return swaps.reduce((t, [a, b]) => t.replace(a, () => b), html);
}
function overloadMaps(html) {
  const swaps = [
    ['n=i?54:s?_o(42,48):_o(26,30),A=i?56:s?_o(50,58):_o(28,32)', 'n=o.ovW||(i?54:s?_o(42,48):_o(26,30)),A=o.ovD||(i?56:s?_o(50,58):_o(28,32))'],
    ['{type:"combat",sector:t%$s.length,idx:3,exits:[{type:"combat"},{type:"combat"}],pvp:!0}', 'Object.assign({type:"combat",sector:t%$s.length,idx:3,exits:[{type:"combat"},{type:"combat"}],pvp:!0},window.__ovMapDef||{})'],
    ['function VB(o){Ku(o);', 'function VB(o){if(o.room.def.ovLay&&window.__ovLay){window.__ovLay(o,{Ku,mA,Bs,_u,xd,wI,Zd,RB,te});return}Ku(o);']
  ];
  if (!swaps.every(([a]) => html.split(a).length === 2)) return html;
  return swaps.reduce((h, [a, b]) => h.replace(a, () => b), html);
}
// The game says hello: give it the player's nickname and Zanycade friends (never the sign-in ID).
addEventListener('message', async e => {
  if (!e.data || e.data.type !== 'overload:hello' || !current || !current.community) return;
  const f = $('#stage iframe'); if (!f || e.source !== f.contentWindow || !mayPlayOnline()) return;
  const send = m => { try { f.contentWindow.postMessage(m, '*'); } catch {} };
  send({ type: 'zanycade:user', user: { id: ACC.user.id, name: (ACC.profile && ACC.profile.nickname) || 'Player' } });
  let friends = [];
  try { friends = (await ACC.friendsList()).filter(x => x.status === 'accepted').map(x => ({ id: x.id, name: x.nickname || 'Friend' })); } catch { /* friends not turned on yet */ }
  send({ type: 'zanycade:friends', friends });
});
function stopGame() { stopCoinTimer(); coinEarnStop(); endSession(); guestStop(); csStop(); pgStop(); const st = $('#stage'); st.querySelectorAll('iframe').forEach(f => f.remove()); $('#start').hidden = false; playing = false; setFull(false); }
// "Big screen": the game fills the browser window, with a slim bar ABOVE the game (never on top of it).
// We don't use the browser's own full screen, because there Esc both frees the mouse and exits full screen.
// Here Esc belongs to the game only.
let bar = null;
function setFull(on) {
  const st = $('#stage'); if (!st) return;
  st.classList.toggle('full', on); document.body.style.overflow = on ? 'hidden' : '';
  $('#full-btn').textContent = '⛶ Big screen';
  if (on && !bar) {
    bar = h('div', { class: 'big-bar' },
      h('strong', { text: current ? current.title : '' }),
      h('span', { class: 'hint', text: 'Esc is for the game (it frees the mouse). Use the button to leave big screen.' }),
      h('button', { class: 'btn primary small', onclick: () => setFull(false) }, '✕ Small screen'));
    st.prepend(bar); fitFrame();
    setTimeout(() => { const f = st.querySelector('iframe'); if (f) f.focus(); }, 100);
  }
  if (!on && bar) { bar.remove(); bar = null; }
  requestAnimationFrame(fitFrame);
}
$('#play-btn').addEventListener('click', playGame);
// 🔀 Remix: a published Echo 3D game (recipe + my-code.js) can be copied into the player's own Studio.
// Only a copy is made; publishing the copy goes through the same review as every game.
let remixData = null;
function remixOffer(html) {
  const unesc = t => t.replace(/<\\\/script/gi, '</script').replace(/<\\!--/g, '<!--');
  const rm = /window\.ZanyEngine|ZanyEngine\.start/.test(html) && html.match(/<script\b[^>]*\bid=["']recipe["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!rm || !current) return;
  try { JSON.parse(unesc(rm[1])); } catch { return; }
  const mm = html.match(/<script\b[^>]*\bdata-zfile=["']my-code\.js["'][^>]*>([\s\S]*?)<\/script>/i);
  remixData = { title: current.title, slug: current.slug, recipe: unesc(rm[1]).trim(), mine: mm ? unesc(mm[1]) : '' };
  const rb = $('#remix-btn'); if (rb) rb.hidden = false;
}
if ($('#remix-btn')) $('#remix-btn').addEventListener('click', () => {
  if (!remixData) return;
  try { sessionStorage.setItem('zany.remix', JSON.stringify(remixData)); } catch { toast('Couldn’t copy this game. Try again.'); return; }
  toast('Making your own copy in Studio… 🔀'); location.hash = '#/studio';
});
$('#restart-btn').addEventListener('click', () => { if (playing) playGame(); else playGame(); });
$('#full-btn').addEventListener('click', async () => { if (!playing) await playGame(); if (playing) setFull(true); });
$('#save-btn').addEventListener('click', () => { if (!current) return; const on = toggleSave(current.slug); syncSave(); toast(on ? 'Saved to My Games ♥' : 'Removed from My Games'); });

/* ---------- play sessions (signed-in players) ---------- */
// Counts time while the game is open and the tab is visible; saves every 20 s and when the game closes.
let sess = null;
async function beginSession(slug) {
  endSession();
  if (!signedIn()) return;
  const s = { slug, id: null, secs: 0, last: Date.now() }; sess = s;
  s.timer = setInterval(() => { tick(s); if (s.id) ACC.updatePlay(s.id, s.secs).catch(() => {}); }, 20000);
  s.id = await ACC.startPlay(slug).catch(() => null);
  if (sess !== s && s.id) ACC.updatePlay(s.id, s.secs).catch(() => {}); // the game was closed while we were starting
}
function tick(s) { const now = Date.now(); if (!document.hidden) s.secs += (now - s.last) / 1000; s.last = now; }
function endSession() {
  const s = sess; if (!s) return; sess = null; clearInterval(s.timer); tick(s);
  if (s.id) ACC.updatePlay(s.id, s.secs).then(() => refreshAccountData()).then(() => { if (!$('#v-my').hidden) openMy(true); if (!$('#v-home').hidden) renderHome(); }).catch(() => {});
}
document.addEventListener('visibilitychange', () => { if (!sess) return; if (document.hidden) { tick(sess); if (sess.id) ACC.updatePlay(sess.id, sess.secs).catch(() => {}); } else sess.last = Date.now(); });
addEventListener('pagehide', () => { if (sess && sess.id) { tick(sess); ACC.updatePlayOnExit(sess.id, sess.secs); } });

/* ---------- sign in / create account ---------- */
const dlg = $('#signin');
function setTab(up) {
  $('#tab-in').setAttribute('aria-selected', String(!up)); $('#tab-up').setAttribute('aria-selected', String(up));
  $('#si-form').hidden = up; $('#su-form').hidden = !up;
  if (up) signupStep(suAge ? 2 : 1); else setTimeout(() => $('#si-id').focus(), 30);
}
function openSignIn(up) {
  $('#si-form .si-lead').textContent = 'Your plays, play time and saved games follow you to any computer.';
  $('#si-err').hidden = true; $('#su-err').hidden = true; $('#si-pw').value = '';
  if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  setTab(!!up);
}
$('#tab-in').addEventListener('click', () => setTab(false));
$('#tab-up').addEventListener('click', () => setTab(true));
$('#go-up').addEventListener('click', e => { e.preventDefault(); setTab(true); });
document.querySelectorAll('.si-cancel').forEach(b => b.addEventListener('click', () => dlg.close()));
$('#si-form').addEventListener('submit', async e => {
  e.preventDefault();
  const err = $('#si-err'), go = $('#si-go'); err.hidden = true; go.disabled = true; go.textContent = 'Signing in…';
  try {
    await ACC.signIn($('#si-id').value, $('#si-pw').value);
    dlg.close(); toast('Welcome back! Your records are saved to your account now.');
  } catch (x) {
    err.textContent = x && x.message === 'bad-id' ? 'IDs use only letters, numbers, dots, dashes or underscores.'
      : x && x.message === 'offline' ? 'We can’t reach the sign-in service. Check your internet and try again.'
      : 'That ID and password don’t match. Check them and try again.';
    err.hidden = false;
  }
  go.disabled = false; go.textContent = 'Sign in';
});

// eye buttons: show / hide what was typed in a password box
document.querySelectorAll('.eye').forEach(b => b.addEventListener('click', () => {
  const inp = document.getElementById(b.dataset.for), show = inp.type === 'password';
  inp.type = show ? 'text' : 'password';
  b.setAttribute('aria-pressed', String(show)); b.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  inp.focus();
}));
// hide old error messages as soon as the player changes something
$('#si-form').addEventListener('input', () => ($('#si-err').hidden = true));
$('#su-form').addEventListener('input', () => ($('#su-err').hidden = true));
dlg.addEventListener('close', () => document.querySelectorAll('.eye').forEach(b => { const i = document.getElementById(b.dataset.for); i.type = 'password'; b.setAttribute('aria-pressed', 'false'); }));

// sign-up form
// Sign-up step 1 (FTC-style neutral age screen): birth month and year, the same screen for every age, nothing hints at a cutoff.
// Once Next is pressed the birthday stays on this device for a day, so going back can't change it.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
MONTHS.forEach((m, i) => $('#su-bm').append(h('option', { value: i + 1, text: m })));
for (let y = new Date().getFullYear() - 3; y >= new Date().getFullYear() - 100; y--) $('#su-by').append(h('option', { value: y, text: String(y) }));
const BIRTH_KEY = 'zc.birth', BIRTH_HOLD = 24 * 3600e3;
const savedBirth = () => { try { const b = JSON.parse(localStorage.getItem(BIRTH_KEY) || 'null'); return b && Date.now() - b.t < BIRTH_HOLD ? b : null; } catch { return null; } };
// Only the month is asked, so a birthday counts once its month is over (born in December: a year older from January).
const ageFrom = (y, m) => { const n = new Date(); return n.getFullYear() - y - (n.getMonth() + 1 <= m ? 1 : 0); };
let suAge = 0;
function signupStep(n) {
  $('#su-step1').hidden = n !== 1; $('#su-step2').hidden = n !== 2; $('#su-err1').hidden = true;
  const b = savedBirth();
  $('#su-bm').disabled = $('#su-by').disabled = !!b;
  if (b) { $('#su-bm').value = String(b.m); $('#su-by').value = String(b.y); $('#su-birth-hint').replaceChildren('Your birthday is saved on this device.\nPicked the wrong one? Email ', h('a', { href: 'mailto:hello@zanycade.com', text: 'hello@zanycade.com' }), ' and we’ll fix it.'); }
  else $('#su-birth-hint').textContent = 'We use this to keep Zanycade safe.\nOther players never see it.';
  if (n === 2) {
    $('#su-parent-row').hidden = !(suAge < 13); $('#su-recovery-row').hidden = !(suAge >= 13);
    setTimeout(() => $('#su-id').focus(), 30);
  } else setTimeout(() => ($('#su-bm').disabled ? $('#su-next') : $('#su-bm')).focus(), 30);
}
$('#su-next').addEventListener('click', async () => {
  const b = savedBirth(), err = $('#su-err1');  // a birthday kept on this device wins over the boxes
  const m = b ? +b.m : +$('#su-bm').value, y = b ? +b.y : +$('#su-by').value;
  if (!m || !y) { err.textContent = 'Please choose the month and year you were born.'; err.hidden = false; return; }
  const a = ageFrom(y, m);
  if (a < 5) { err.textContent = 'Zanycade accounts are for ages 5 and up.'; err.hidden = false; return; }
  // 13 or older: ask once more, with a plain warning, before the birthday is kept on this device.
  if (a >= 13 && !(b && b.ok)) {
    const kid = kidSeen();
    if (!(await ask(`You were born in ${MONTHS[m - 1]} ${y}, so you are ${a >= 18 ? '18 or older' : a}. Is that your real birthday?${kid ? '\nSomeone under 13 used this device before.' : ''}\n\nA false birthday breaks our rules, and we may close the account.\nUnder 13? Choose Go back and pick your real birthday. You can still play every game.`, 'Yes, it’s true', 'Go back'))) return;
  }
  if (!b) { try { localStorage.setItem(BIRTH_KEY, JSON.stringify({ y, m, t: Date.now(), ok: a >= 13 })); } catch {} }
  else if (a >= 13 && !b.ok) { try { localStorage.setItem(BIRTH_KEY, JSON.stringify({ ...b, ok: true })); } catch {} }
  if (a < 13) markKid('picked');
  suAge = Math.min(a, 120); signupStep(2);
});
// Password rule (NIST SP 800-63B-4 style): length, no easy passwords, not the ID. No character-type rules. The server checks the same on resets.
const COMMON_PW = new Set('12345678 123456789 1234567890 password password1 password12 password123 passw0rd qwerty123 qwertyuiop iloveyou iloveyou1 11111111 00000000 88888888 12341234 asdfasdf asdfghjkl qwertyui abc12345 abcd1234 1q2w3e4r 1qaz2wsx zaq12wsx zxcvbnm1 baseball baseball1 football football1 basketball soccer123 princess princess1 sunshine sunshine1 superman superman1 starwars pokemon1 pokemon123 minecraft minecraft1 fortnite fortnite1 roblox123 robloxian letmein1 welcome1 welcome123 trustno1 computer michelle jennifer whatever dragon123 monkey123 shadow123 master123 killer123 charlie1 freedom1 internet 00001111 87654321 11223344 12121212 qwer1234 asdf1234 zxcv1234 game1234 gamer123 playgame password! iloveyou! chocolate butterfly unicorn1 spiderman batman123 ninja123 hello123 hello1234 abcdefgh aaaaaaaa'.split(' '));
const pwCommon = p => { const l = p.toLowerCase(); return COMMON_PW.has(l) || /^(.)\1+$/.test(l) || '01234567890123456789'.includes(l) || '98765432109876543210'.includes(l) || 'abcdefghijklmnopqrstuvwxyz'.includes(l); };
const pwHasName = (p, id) => { const l = p.toLowerCase(); return l.includes('playcraft') || l.includes('zanycade') || (id && id.length >= 3 && l.includes(id.toLowerCase())); };
const RULES = { len: p => p.length >= 8, common: p => p.length > 0 && !pwCommon(p), name: p => p.length > 0 && !pwHasName(p, ($('#su-id') ? $('#su-id').value.trim() : '')) };
const pwOk = p => Object.values(RULES).every(f => f(p));
const drawRules = () => { const p = $('#su-pw').value; document.querySelectorAll('#pw-rules li').forEach(li => li.classList.toggle('ok', RULES[li.dataset.r](p))); };
$('#su-pw').addEventListener('input', drawRules); $('#su-id').addEventListener('input', drawRules);
function checkMatch() {
  const a = $('#su-pw').value, b = $('#su-pw2').value, hint = $('#su-pw2-hint');
  hint.className = 'hint';
  if (!b) { hint.textContent = ''; return; }
  const ok = a === b; hint.textContent = ok ? '✓ Passwords match.' : '✗ Not the same yet.'; hint.classList.add(ok ? 'good' : 'bad');
}
$('#su-pw').addEventListener('input', checkMatch); $('#su-pw2').addEventListener('input', checkMatch);

const ID_RE = /^[a-z0-9][a-z0-9._-]{2,19}$/;
let idTimer;
$('#su-id').addEventListener('input', () => {
  const v = $('#su-id').value.trim().toLowerCase(), hint = $('#su-id-hint');
  clearTimeout(idTimer); hint.className = 'hint'; hint.textContent = '';
  if (!v) return;
  if (!ID_RE.test(v)) { hint.textContent = 'Use 3–20 letters or numbers (you can also use . _ -). Start with a letter or number.'; hint.classList.add('bad'); return; }
  idTimer = setTimeout(async () => { const ok = await ACC.idAvailable(v); if ($('#su-id').value.trim().toLowerCase() !== v) return; hint.textContent = ok ? '✓ This ID is free.' : '✗ Someone already has this ID. Try another one.'; hint.classList.add(ok ? 'good' : 'bad'); }, 350);
});
$('#su-form').addEventListener('submit', async e => {
  e.preventDefault();
  const err = $('#su-err'), go = $('#su-go');
  const say = (m, sel) => {
    const f = sel && $(sel);
    if (f) (f.closest('.pw-field') || f).after(err); else $('#su-step2 .si-actions').before(err);
    err.textContent = m; err.hidden = false;
    err.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); if (f) f.focus({ preventScroll: true });
  };
  err.hidden = true;
  const id = $('#su-id').value.trim().toLowerCase(), nick = $('#su-nick').value.trim(), age = suAge, pw = $('#su-pw').value;
  if (!ID_RE.test(id)) return say(id ? 'Use 3–20 letters or numbers for your ID (you can also use . _ -).' : 'Please choose an ID.', '#su-id');
  if (nick.length < 2) return say('Please choose a nickname with at least 2 characters.', '#su-nick');
  if (!age) { signupStep(1); return; }
  const parentEmail = $('#su-parent').value.trim(), later = $('#su-later').checked;
  if (age < 13 && !later && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(parentEmail)) return say(parentEmail ? 'That email doesn’t look right. Check it, or tick “I’ll ask my parent later”.' : 'Type your parent’s email, or tick “I’ll ask my parent later”.', '#su-parent');
  if (pw.length < 8) return say('Your password needs at least 8 characters.', '#su-pw');
  if (pwCommon(pw)) return say('That password is too easy to guess. Try three words, like tiger-pizza-moon.', '#su-pw');
  if (pwHasName(pw, id)) return say('Your password can’t contain your ID or “zanycade”.', '#su-pw');
  const recEmail = age >= 13 ? $('#su-recovery').value.trim() : '';
  if (recEmail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(recEmail)) return say('That email doesn’t look right. Fix it or leave it empty.', '#su-recovery');
  if (pw !== $('#su-pw2').value) return say('The two passwords don’t match. Type them again.', '#su-pw2');
  if (pw.toLowerCase().includes(id)) return say('Your password can’t contain your ID.', '#su-pw');
  const kid = kidSeen();
  go.disabled = true; go.textContent = 'Creating…';
  try {
    if (!(await ACC.idAvailable(id))) { say('Someone already has this ID. Try another one.', '#su-id'); }
    else {
      try { sessionStorage.setItem('pc.lockpop', id); } catch {} // the welcome popup below (or the code window) replaces the automatic one
      await ACC.signUp({ id, password: pw, nickname: nick, age, guardianOk: age < 13 });
      if (age >= 13 && kid) ACC.flagMyAge(kid === 'account' ? 'This device was used by an under-13 account' : 'An under-13 birthday was entered on this device before').catch(() => {});
      let sent = false;
      if (age < 13 && !later && parentEmail) { try { await ACC.requestParentConsent(parentEmail); sent = true; } catch {} }
      dlg.close(); $('#su-form').reset(); $('#su-parent-row').hidden = true; $('#su-recovery-row').hidden = true; suAge = 0;
      if (recEmail) setTimeout(() => addRecovery(pw, recEmail), 400); document.querySelectorAll('#pw-rules li').forEach(li => li.classList.remove('ok')); $('#su-pw2-hint').textContent = '';
      if (!recEmail) setTimeout(() => waitingPopup({ nick, teen: age >= 13, sent, tried: age < 13 && !later && !!parentEmail }), 300);
    }
  } catch (x) {
    const m = (x && x.message || '').toLowerCase();
    if (m.includes('already')) say('Someone already has this ID. Try another one.', '#su-id');
    else if (m.includes('password')) say('That password is too easy to guess. Try a longer one.', '#su-pw');
    else say(m.includes('rate') ? 'Too many tries right now. Wait a minute and try again.'
      : 'We couldn’t create your account. Check your internet and try again.');
  }
  go.disabled = false; go.textContent = 'Create account';
});
const menu = $('#acct-menu');
$('#acct-btn').addEventListener('click', e => {
  e.stopPropagation();
  if (!signedIn()) return ACC ? openSignIn(false) : toast('Sign-in isn’t available right now.');
  menu.hidden = !menu.hidden;
});
document.addEventListener('click', e => { if (!e.target.closest('.acct')) menu.hidden = true; });
menu.addEventListener('click', () => (menu.hidden = true));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { menu.hidden = true; $('#acct-btn').focus(); } });
$('#signout-btn').addEventListener('click', async () => { endSession(); await ACC.signOut(); toast('Signed out.'); });
$('#my-signin').addEventListener('click', e => { e.preventDefault(); openSignIn(false); });
/* ---------- Zany Coins (supabase/058) ----------
   Signed-in players own a starter set of games and earn 10 coins a minute while a game is open and in front.
   Other games are unlocked with coins (the server sets every price from plays). Admin level 2 and up own every game.
   Guests play as before, and until 058 is run (coinState() is null) nothing is locked and no coins show. */
const COIN = { on: false, coins: 0, owned: new Set(), all: false, prices: {}, bridge: new Set(), earn: null };
// The coin system is switched off (request #238): every game is free for everyone, no coin pill, no earning, no gift,
// and The Christmas 1 keeps its own coins again. The coin code stays so it can come back by setting this to false.
const COINS_OFF = true;
async function refreshCoins() {
  let s = null;
  if (COINS_OFF) { COIN.on = false; COIN.owned = new Set(); coinUi(); return; }
  if (signedIn() && ACC.coinState) { try { s = await ACC.coinState(); } catch { s = null; } }
  if (!s) { COIN.on = false; COIN.owned = new Set(); coinUi(); return; }
  Object.assign(COIN, { on: true, coins: s.coins | 0, owned: new Set(s.owned || []), all: !!s.all, prices: s.prices || {}, bridge: new Set(s.bridge || []) });
  coinUi(true);
  if (s.gift) giftDialog(s.gift);
}
const myGame = g => !!(g && g.community && ACC && ACC.profile && g.author === ACC.profile.username);
function ownsGame(g) {
  if (!COIN.on || COIN.all || !g) return true;
  if (COIN.owned.has(g.slug) || myGame(g)) return true;
  if (g.variantOf && COIN.owned.has(g.variantOf)) return true;           // the other-language copy of a game you own
  return GAMES.some(x => x.variantOf === g.slug && COIN.owned.has(x.slug));
}
const coinLocked = g => !!(g && signedIn() && COIN.on && !g.soon && !ownsGame(g));
const priceOf = g => COIN.prices[g.slug] || COIN.prices[g.variantOf] || 200;
const fmtC = n => Number(n || 0).toLocaleString('en-US');
const coinIc = () => h('span', { class: 'coin-ic', 'aria-hidden': 'true' });
function setCoins(n, bump, from) {
  if (typeof n !== 'number' || !isFinite(n)) return;
  const was = COIN.coins; COIN.coins = n; const b = $('#coin-top'), t = $('#coin-top-n');
  if (bump && n !== was && t) coinFx(n - was, was, n, from);
  else { if (COIN.countA) cancelAnimationFrame(COIN.countA); if (t) t.textContent = fmtC(n); }
  if (b && bump) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
  if (pgLive && pgLive.frame && COIN.bridge.has(pgLive.slug)) { try { pgLive.frame.contentWindow.postMessage({ type: 'zc:coin:bal', coins: n }, '*'); } catch {} }
}
function coinUi(full) {
  const b = $('#coin-top'); if (b) b.hidden = !(signedIn() && COIN.on);
  setCoins(COIN.coins);
  if (!full && !GAMES.length) return;
  if (current) playLabel();
  if (GAMES.length) { if (!$('#v-home').hidden) renderHome(); else if (!$('#v-list').hidden) document.querySelectorAll('#grid-list .card').forEach(lockCard); if (current && !$('#v-game').hidden) document.querySelectorAll('#row-next .card').forEach(lockCard); }
}
// the 🔒 price on a game card (cards are drawn by card(); this also fixes cards already on the page)
function lockCard(el) {
  const slug = decodeURIComponent((el.getAttribute('href') || '').replace('#/game/', '')), g = bySlug(slug); if (!g) return;
  const old = el.querySelector('.badge.lock'); if (old) old.remove();
  const lk = coinLocked(g); el.classList.toggle('is-locked', lk); if (!lk) return;
  const bd = el.querySelector('.badges'); if (bd) bd.prepend(h('span', { class: 'badge lock', title: 'Unlock with Zany Coins' }, '🔒 ', coinIc(), fmtC(priceOf(g))));
}
function coinDialog(kids) {
  const d = h('dialog', { class: 'confirm coin-dlg' }, ...kids);
  d.addEventListener('close', () => setTimeout(() => d.remove(), 0)); document.body.append(d); d.showModal(); return d;
}
function coinInfo() {
  const mine = GAMES.filter(g => !g.soon && ownsGame(g) && (g.community || MAIN().includes(g)));
  const d = coinDialog([
    h('div', { class: 'cd-big', text: '🪙' }),
    h('h3', { text: 'Zany Coins' }),
    h('div', { class: 'cd-price' }, coinIc(), fmtC(COIN.coins)),
    h('ul', {},
      h('li', { text: 'Play any game: you get 10 coins for every minute you play.' }),
      h('li', { text: 'Use coins to unlock more games. Popular games cost more, quiet ones cost less.' }),
      h('li', { text: 'Coins come only from playing. They can’t be bought.' })),
    COIN.all ? h('p', { class: 'cd-have', text: 'You can play every game.' }) : h('p', { class: 'cd-have', text: `You have ${plural(mine.length, 'game')} unlocked.` }),
    h('div', { class: 'cd-row' }, h('button', { class: 'btn primary', onclick: () => d.close() }, 'OK'))]);
}
function buyDialog(g) {
  let price = priceOf(g), busy = false;
  const priceEl = h('div', { class: 'cd-price' }), haveEl = h('p', { class: 'cd-have' }), buyB = h('button', { class: 'btn primary' }), playB = h('a', { class: 'btn ghost', href: '#/' }, 'Pick another game');
  const draw = () => {
    priceEl.replaceChildren(coinIc(), fmtC(price));
    const short = Math.max(0, price - COIN.coins);
    haveEl.textContent = short ? `You have ${fmtC(COIN.coins)} coins. Play about ${plural(Math.ceil(short / 10), 'more minute')} of any game you have to earn the rest.` : `You have ${fmtC(COIN.coins)} coins.`;
    buyB.disabled = !!short || busy; buyB.textContent = short ? 'Not enough coins yet' : `Unlock for ${fmtC(price)} coins`;
  };
  buyB.addEventListener('click', async () => {
    if (busy) return; busy = true; draw();
    let r = null; try { r = await ACC.coinBuy(g.slug, price); } catch { r = null; }
    busy = false;
    if (!r) { toast('Couldn’t unlock it. Check your internet and try again.'); draw(); return; }
    if (typeof r.coins === 'number') setCoins(r.coins, !!r.ok);
    if (r.why === 'price') { price = r.price; COIN.prices[g.slug] = r.price; toast(`The price changed to ${fmtC(r.price)} coins.`); draw(); return; }
    if (r.why === 'short') { toast('Not enough coins yet.'); draw(); return; }
    if (r.why === 'paused') { toast('Your account is paused right now.'); d.close(); return; }
    if (!r.ok) { toast('Couldn’t unlock it. Try again.'); draw(); return; }
    COIN.owned.add(g.slug); d.close(); await unlockFx(g); coinUi(true);
    if (current === g) playGame();
  });
  const d = coinDialog([h('div', { class: 'cd-big', text: '🔒' }), h('h3', { text: `Unlock ${g.title}` }), priceEl, haveEl,
    h('div', { class: 'cd-row' }, buyB, playB, h('button', { class: 'btn ghost', onclick: () => d.close() }, 'Not now'))]);
  playB.addEventListener('click', () => d.close());
  draw();
}
function giftDialog(gift) {
  const key = 'zc.gift.' + (ACC.profile ? ACC.profile.username : ''); try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, '1'); } catch {}
  const games = (gift.games || []).map(bySlug).filter(Boolean);
  const d = coinDialog([h('div', { class: 'cd-big', text: '🎁' }), h('h3', { text: 'A gift for you!' }),
    h('p', { text: 'Thanks for playing Zanycade. Games now unlock with Zany Coins, and you start with:' }),
    h('div', { class: 'cd-price' }, coinIc(), fmtC(gift.coins || 0)),
    games.length ? h('p', { class: 'cd-have', text: `…and ${plural(games.length, 'extra game')} picked for you:` }) : null,
    h('div', { class: 'cd-games' }, ...games.map(g => h('a', { href: '#/game/' + g.slug, onclick: () => d.close() }, g.title))),
    h('p', { class: 'cd-have', text: 'You also get 10 coins for every minute you play.' }),
    h('div', { class: 'cd-row' }, h('button', { class: 'btn primary', onclick: () => d.close() }, 'Yay!'))]);
  const amt = d.querySelector('.cd-price');
  d.addEventListener('close', () => {
    ACC.coinGiftSeen().catch(() => {});
    const from = amt ? amt.getBoundingClientRect() : null, have = COIN.coins, start = Math.max(0, have - (gift.coins || 0));
    COIN.coins = start; setCoins(have, true, from && from.width ? from : null);
    if (games.length && !calm()) setTimeout(() => unlockFx(games[0], games.length > 1 ? `${plural(games.length, 'new game')} for you!` : null), 900);
  });
}
// 10 coins for each minute of play while the game is in front (the server pays at most once a minute)
function coinEarnStart(slug) {
  coinEarnStop(); if (!signedIn() || !COIN.on || !ACC.coinMinute) return;
  const e = { slug, secs: 0, busy: false }; COIN.earn = e;
  e.timer = setInterval(async () => {
    if (COIN.earn !== e || !activeNow() || e.busy) return;
    if (++e.secs < 60) return;
    e.busy = true;
    try { const r = await ACC.coinMinute(slug); if (r && typeof r.coins === 'number') setCoins(r.coins, !!r.ok, stageRect()); if (r && (r.ok || r.why === 'soon')) e.secs = r.ok ? 0 : 50; }
    catch { e.secs = 45; }
    e.busy = false;
  }, 1000);
}
/* ---------- getting things: coins fly to the counter, the number counts up, an unlocked game fills with color (request #231) ---------- */
const stageRect = () => { const st = $('#stage'); const r = st && st.getBoundingClientRect(); return r && r.width ? { left: r.left + r.width - 80, top: r.top + 20, width: 40, height: 40 } : null; };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const fxLayer = () => document.fullscreenElement || document.body;
function coinCount(a, b) {
  const t = $('#coin-top-n'); if (!t) return; if (COIN.countA) cancelAnimationFrame(COIN.countA);
  if (calm()) { t.textContent = fmtC(b); return; }
  const t0 = performance.now(), ms = Math.min(1400, 500 + Math.abs(b - a) * 0.6);
  const step = now => { const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3); t.textContent = fmtC(Math.round(a + (b - a) * e)); COIN.countA = k < 1 ? requestAnimationFrame(step) : 0; };
  COIN.countA = requestAnimationFrame(step);
}
function coinTarget() {
  const b = $('#coin-top'); if (!b || b.hidden || document.fullscreenElement) return null;
  const r = b.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight ? r : null;
}
// delta > 0: "+N" pops up and coins fly into the counter; delta < 0: "−N" drops away. from: where the coins start (a DOM rect)
function coinFx(delta, was, now, from) {
  const tg = coinTarget(), layer = fxLayer(), gain = delta > 0;
  const pop = h('div', { class: 'coin-pop' + (gain ? '' : ' minus') + (tg ? '' : ' corner') }, coinIc(), (gain ? '+' : '−') + fmtC(Math.abs(delta)));
  if (tg) { pop.style.left = (tg.left + tg.width / 2) + 'px'; pop.style.top = (tg.bottom + 6) + 'px'; }
  layer.append(pop); setTimeout(() => pop.remove(), 1700);
  if (!gain || calm() || !tg) { coinCount(was, now); return; }
  const src = from || { left: innerWidth / 2 - 20, top: innerHeight / 2 - 20, width: 40, height: 40 };
  const sx = src.left + src.width / 2, sy = src.top + src.height / 2, tx = tg.left + 22, ty = tg.top + tg.height / 2;
  const n = Math.max(4, Math.min(12, Math.round(3 + Math.log10(Math.max(1, delta)) * 3))); let landed = 0;
  for (let i = 0; i < n; i++) {
    const c = h('span', { class: 'coin-ic coin-fly', 'aria-hidden': 'true' }); layer.append(c);
    const ang = Math.random() * Math.PI * 2, rad = 30 + Math.random() * 50, mx = sx + Math.cos(ang) * rad, my = sy + Math.sin(ang) * rad - 30;
    const a = c.animate([
      { transform: `translate(${sx - 10}px,${sy - 10}px) scale(.4)`, opacity: 0 },
      { transform: `translate(${mx - 10}px,${my - 10}px) scale(1.25)`, opacity: 1, offset: .35 },
      { transform: `translate(${tx - 10}px,${ty - 10}px) scale(.7)`, opacity: 1 }],
      { duration: 750 + i * 45, delay: i * 55, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'forwards' });
    a.onfinish = () => { c.remove(); if (++landed === 1) coinCount(was, now); const b = $('#coin-top'); if (b) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); } };
  }
}
function confetti(layer, x, y, n) {
  if (calm()) return; const cols = ['#ffd23f', '#ff6b9d', '#4ade80', '#60a5fa', '#c084fc', '#fb923c'];
  for (let i = 0; i < n; i++) {
    const p = h('i', { class: 'confetti', 'aria-hidden': 'true' }); p.style.background = cols[i % cols.length]; layer.append(p);
    const ang = Math.random() * Math.PI * 2, sp = 120 + Math.random() * 260, dx = Math.cos(ang) * sp, dy = Math.sin(ang) * sp - 160;
    p.animate([{ transform: `translate(${x}px,${y}px) rotate(0deg)`, opacity: 1 }, { transform: `translate(${x + dx}px,${y + dy + 380}px) rotate(${Math.random() * 900 - 450}deg)`, opacity: 0 }],
      { duration: 1300 + Math.random() * 700, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'forwards' }).onfinish = () => p.remove();
  }
}
// the unlocked game's picture starts grey under a lock, the lock pops open and the color fills in. Resolves when it's done.
function unlockFx(g, title) {
  return new Promise(done => {
    const art = h('div', { class: 'ux-art' }, artNode(g)), lock = h('div', { class: 'ux-lock', 'aria-hidden': 'true', text: '🔒' });
    const ov = h('div', { class: 'unlock-fx', role: 'status' }, h('div', { class: 'ux-card' }, art, lock), h('div', { class: 'ux-t', text: title || `${g.title} is yours!` }));
    let over = false; const end = () => { if (over) return; over = true; ov.classList.add('out'); setTimeout(() => { ov.remove(); done(); }, 300); };
    ov.addEventListener('click', end); fxLayer().append(ov);
    if (calm()) { ov.classList.add('open', 'color'); setTimeout(end, 1400); return; }
    setTimeout(() => { lock.textContent = '🔓'; ov.classList.add('open'); }, 650);
    setTimeout(() => { ov.classList.add('color'); const r = art.getBoundingClientRect(); confetti(ov, r.left + r.width / 2, r.top + r.height / 2, 70); }, 900);
    setTimeout(end, 2700);
  });
}
function coinEarnStop() { if (COIN.earn) { clearInterval(COIN.earn.timer); COIN.earn = null; } }
{ const ct = $('#coin-top'); if (ct) ct.addEventListener('click', coinInfo); }
// Coin bridge: a few player games (the server's list) use Zany Coins as their own coins: window.ZANY_COINS inside the game.
function coinShim(coins) {
  return '<script>(function(){var c=' + (coins | 0) + ',n=0,w={},ls=[];function fire(){for(var i=0;i<ls.length;i++)try{ls[i](c)}catch(e){}}' +
    'function ask(op,a,b){return new Promise(function(ok){var id=++n;w[id]=ok;try{parent.postMessage({type:"zc:coin",id:id,op:op,n:a,reason:String(b||"").slice(0,40)},"*")}catch(e){delete w[id];ok({ok:false,coins:c})}})}' +
    'addEventListener("message",function(e){var d=e.data;if(!d||e.source!==parent)return;if(d.type==="zc:coin:r"&&w[d.id]){var f=w[d.id];delete w[d.id];if(typeof d.coins==="number"){c=d.coins;fire()}f(d)}else if(d.type==="zc:coin:bal"&&typeof d.coins==="number"){c=d.coins;fire()}});' +
    'function amt(x){x=Math.floor(+x||0);return x>0?x:0}' +
    'window.ZANY_COINS={linked:true,get coins(){return c},balance:function(){return ask("balance").then(function(){return c})},' +
    'spend:function(x,r){x=amt(x);if(!x||x>c)return Promise.resolve({ok:false,why:"short",coins:c});c-=x;fire();return ask("spend",x,r)},' +
    'earn:function(x,r){x=amt(x);if(!x)return Promise.resolve({ok:false,coins:c});c+=x;fire();return ask("earn",x,r)},' +
    'refund:function(x,r){x=amt(x);if(!x)return Promise.resolve({ok:false,coins:c});c+=x;fire();return ask("refund",x,r)},' +
    'onChange:function(f){if(typeof f==="function")ls.push(f)}}})();<\/script>';
}
let coinQ = Promise.resolve();
addEventListener('message', e => {
  const d = e.data; if (!d || d.type !== 'zc:coin' || !pgLive || !pgLive.frame || e.source !== pgLive.frame.contentWindow) return;
  const fr = pgLive.frame, slug = pgLive.slug, n = Math.floor(+d.n || 0);
  const reply = o => { try { fr.contentWindow.postMessage(Object.assign({ type: 'zc:coin:r', id: d.id }, o), '*'); } catch {} };
  coinQ = coinQ.then(async () => {
    if (!signedIn() || !COIN.on || !COIN.bridge.has(slug)) return reply({ ok: false, why: 'off', coins: COIN.coins });
    let r;
    try {
      if (d.op === 'balance') r = { ok: true, coins: COIN.coins };
      else if (d.op === 'spend') r = await ACC.coinGameSpend(slug, n, d.reason);
      else if (d.op === 'earn' || d.op === 'refund') r = await ACC.coinGameEarn(slug, n, d.reason, d.op === 'refund');
      else return;
    } catch { r = { ok: false, why: 'net', coins: COIN.coins }; }
    if (r && typeof r.coins === 'number') setCoins(r.coins, d.op !== 'spend' && r.given > 0, stageRect());
    reply(r || { ok: false, coins: COIN.coins });
  });
});

/* ---------- Events on the home page (a short list: add the next event here) ---------- */
const EVENTS = [
  { slug: 'the-christmas-1-q9co', title: 'The Christmas 1', tag: 'CHRISTMAS EVENT', line: 'Smash festive piñatas, build your machines and grow your snowy plot!', emoji: '🎄', ends: '2027-02-14T00:00:00' },
];
let evTimer = null;
function renderEvents() {
  const box = $('#home-events'); if (!box) return;
  const now = Date.now(), live = EVENTS.filter(ev => new Date(ev.ends).getTime() > now);   // no time zone in "ends" = the player's own local time
  box.hidden = !live.length; clearInterval(evTimer); evTimer = null;
  if (!live.length) { $('#ev-list').replaceChildren(); return; }
  $('#ev-list').replaceChildren(...live.map(ev => {
    const g = bySlug(ev.slug), cover = g && coverOf(g);
    return h('a', { class: 'ev-card', href: '#/game/' + ev.slug, 'aria-label': `${ev.title}: event, play now` },
      h('div', { class: 'ev-art' }, cover ? h('img', { src: cover, alt: '', onerror: e => e.target.replaceWith(ev.emoji) }) : ev.emoji),
      h('div', { class: 'ev-tx' }, h('span', { class: 'ev-tag', text: ev.tag }), h('b', { text: ev.title }), h('small', { text: ev.line }),
        h('div', { class: 'ev-time', 'data-ends': ev.ends, 'aria-label': 'Time left in the event' })),
      h('span', { class: 'ev-go', text: '▶ Play now' }));
  }));
  const tick = () => {
    if ($('#v-home').hidden) { clearInterval(evTimer); evTimer = null; return; }
    let gone = false;
    document.querySelectorAll('#ev-list .ev-time').forEach(el => {
      const left = new Date(el.dataset.ends).getTime() - Date.now(); if (left <= 0) { gone = true; return; }
      const m = Math.floor(left / 60000), parts = [[Math.floor(m / 1440), 'days'], [Math.floor(m / 60) % 24, 'hours'], [m % 60, 'min']];
      el.replaceChildren(...parts.map(([v, l]) => h('span', {}, h('b', { text: String(v) }), h('i', { text: l }))));
    });
    if (gone) renderEvents();
  };
  tick(); evTimer = setInterval(tick, 15000);
}

function renderAccount() {
  const b = $('#acct-btn'), on = signedIn();
  b.classList.toggle('on', on);
  $('#acct-label').textContent = on ? (ACC.profile ? ACC.profile.nickname : 'Me') : 'Sign in';
  $('#admin-link').hidden = !admLevel();
  if (on) { $('#acct-nick').textContent = ACC.profile ? ACC.profile.nickname : ''; $('#acct-id').textContent = 'ID: ' + (ACC.profile ? ACC.profile.username : ''); }
}
let mergedOnce = false;
if (ACC) ACC.onChange(async () => {
  renderAccount(); refreshCoins(); playLabel(); lockBand(); waitingPopup();
  if (signedIn() && window.ZanyAvatar) ACC.loadSave(window.ZanyAvatar.SAVE_SLUG).then(sv => { if (sv && sv.data) window.ZanyAvatar.saveLocal(sv.data.look || sv.data); }).catch(() => {});
  if (!signedIn() && playing) stopGame();
  if (signedIn() && pendingPlay && current && current.slug === pendingPlay && !$('#v-game').hidden) { if (dlg.open) dlg.close(); playGame(); }
  if (signedIn() && !mergedOnce) { // bring games saved on this device into the account, once
    mergedOnce = true; const local = store.get('saved');
    await refreshAccountData();
    for (const s of local) if (!cloudSaved.includes(s)) { await ACC.setSaved(s, true).catch(() => {}); cloudSaved.push(s); }
    store.set('saved', []); store.set('played', []);
  } else await refreshAccountData();
  if (!signedIn()) mergedOnce = false;
  $('#req-btn').hidden = !isOwner();
  notCounted(); // remembers this browser as ours once an admin or family account signs in
  if (GAMES.length) { if (current) { syncSave(); if (!$('#v-game').hidden) renderComments(); } if (!$('#v-home').hidden) renderHome(); if (!$('#v-my').hidden) openMy(); if (!$('#v-admin').hidden) openAdmin(); if (!$('#v-submit').hidden) openSubmit(); }
});
renderAccount();

/* ---------- admin page ---------- */
let admData = null;
// Only the site owners approve things, publish games and choose admins; the database checks this too (supabase/048)
function isOwner() { return !!(signedIn() && ACC.profile && ACC.profile.is_admin && ACC.profile.is_owner !== false); }
// Admin levels (supabase/051): 1 = play time only, 2 = helper, 3 = hugo and luke
function admLevel() { const p = signedIn() && ACC.profile; return !p ? 0 : isOwner() ? 3 : p.is_admin ? 2 : p.play_viewer && !p.blocked ? 1 : 0; }
async function openAdmin() {
  show('admin', null);
  const lv = admLevel();
  $('#adm-denied').hidden = lv > 0; $('#adm-body').hidden = !lv; $('#adm-body').classList.toggle('lv1', lv === 1);
  if (!lv) return;
  $('#adm-level').textContent = lv === 1 ? 'Admin level 1: you can see play time.' : lv === 2 ? 'Admin level 2: you can look after players and ideas.' : 'Admin level 3: you can do everything.';
  if (lv === 1) { renderPlayDays(); renderPlayTimes(); return; }
  renderReview(); renderPubGames(); renderPlayDays(); renderRequests(); renderPendingComments(); renderReactions(); if (window.Friends) window.Friends.renderAdmin();
  try { admData = await ACC.adminData(); } catch { toast('Couldn’t load admin data. Try Refresh.'); return; }
  try { admData.flags = Object.fromEntries((await ACC.adminAgeFlags()).map(f => [f.user_id, f])); } catch { admData.flags = null; } // supabase/044
  admFold = await ACC.adminFolders().catch(() => null); // supabase/046
  renderAdmin();
}

// Level 1 sees this instead of the Players list: nicknames and minutes only
async function renderPlayTimes() {
  let rows; try { rows = await ACC.adminPlayTimes(); } catch { $('#adm-pt-rows').replaceChildren(h('tr', {}, h('td', { colspan: '5', class: 'note', text: 'Couldn’t load play times. Try Refresh.' }))); return; }
  const m = v => fmtTime(Math.round(+v * 60)), d = t => t ? new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—';
  $('#adm-pt-rows').replaceChildren(...(rows.length ? rows.map(r => h('tr', {}, h('td', { text: r.nickname }), h('td', { text: m(r.today_min) }), h('td', { text: m(r.week_min) }), h('td', { text: m(r.total_min) }), h('td', { text: d(r.last_played) }))) : [h('tr', {}, h('td', { colspan: '5', class: 'note', text: 'No plays yet.' }))]));
}
const LEVELS = ['Player', 'Level 1: play time', 'Level 2: helper', 'Level 3: everything'];
function levelMenu(p) {
  if (p.is_owner) return h('span', { class: 'note', text: 'Level 3' });
  const now = p.is_admin ? 2 : p.play_viewer ? 1 : 0;
  const s = h('select', { class: 'lv-menu', 'aria-label': 'Admin level for ' + p.username }, ...LEVELS.map((t, i) => h('option', { value: String(i), text: t })));
  s.value = String(now);
  s.addEventListener('change', async () => {
    const to = +s.value, what = ['a normal player', 'admin level 1 (sees play time only)', 'admin level 2 (sees every player’s records, can pause players and hide ideas)', 'admin level 3 (can do everything, like hugo and luke; this can’t be undone here)'][to];
    if (!(await ask(`Make ${p.username} ${what}?`))) { s.value = String(now); return; }
    try { await ACC.adminSetLevel(p.id, to); toast('Done.'); openAdmin(); }
    catch (x) { s.value = String(now); toast(/bad level/i.test((x && x.message) || '') ? 'Run supabase/052 first, then try again.' : /function|schema/i.test((x && x.message) || '') ? 'Run supabase/051 first, then try again.' : 'That didn’t work: ' + ((x && x.message) || 'try again')); }
  });
  return s;
}

async function approveUser(p) {
  if (!(await ask(`Approve ${p.username}${p.age ? ' (age ' + p.age + ')' : ''}? Do this only after their parent has said OK. Leaderboards, online play and sending in games open for them.`))) return;
  try { await ACC.adminSetApproved(p.id, true); toast(`${p.username} now has every feature.`); openAdmin(); } catch { toast('Couldn’t approve. Try again.'); }
}
async function renderWaiting(profiles) {
  const w = profiles.filter(p => p.approved === false && !(p.age >= 13)), d = t => t ? new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—';
  $('#adm-wait-wrap').hidden = !w.length; $('#adm-wait-count').textContent = w.length ? `${w.length} waiting` : '';
  if (!w.length) return;
  const reqs = await ACC.adminParentConsents().catch(() => []), by = Object.fromEntries(reqs.map(r => [r.user_id, r]));
  const ready = reqs.length ? reqs[0].mail_ready : null;
  const head = ready === false ? [h('li', { class: 'note', text: '✉️ The email service isn’t set up yet, so nothing is sent automatically. Copy each parent link below and send it to the parent yourself.' })] : [];
  $('#adm-wait').replaceChildren(...head, ...w.map(p => {
    const r = by[p.id];
    const info = !isOwner() ? 'Hugo or Luke approves' : r ? `parent ${r.parent_email} · ${r.status === 'declined' ? 'parent said not yet' : 'waiting for parent'} · sent ${r.sends}× · last ${d(r.last_sent)} · link until ${d(r.expires_at)}` : 'no parent email yet';
    return h('li', {},
      h('span', { class: 'pill wait', text: 'Needs parent OK' }),
      h('span', { class: 't' }, `${p.username} · ${p.nickname}`, h('small', { text: `age ${p.age ?? '—'} · signed up ${d(p.created_at)} · ${info}` })),
      r && r.manual_link ? h('button', { class: 'btn ghost tiny', onclick: () => navigator.clipboard.writeText(r.manual_link).then(() => toast('Parent link copied. Send it to the parent.'), () => toast(r.manual_link)) }, '📋 Copy parent link') : null,
      isOwner() ? h('button', { class: 'btn primary tiny', onclick: () => approveUser(p) }, 'Approve') : null,
      h('button', { class: 'btn ghost tiny', onclick: () => adminAct(p, 'block') }, p.blocked ? 'Unpause' : 'Pause'));
  }));
}
async function renderReactions() {
  const box = $('#adm-react-body');
  let r; try { r = await ACC.adminReactions(); } catch { box.replaceChildren(h('p', { class: 'note', text: 'Visitor counts are not set up on the server yet.' })); return; }
  const days = r.days || [], poll = r.poll || {}, max = Math.max(1, ...days.map(d => d.visits));
  const sum = k => days.reduce((a, d) => a + Number(d[k] || 0), 0);
  const votes = ['love', 'ok', 'meh'].map(k => Number(poll[k] || 0)), all = votes.reduce((a, b) => a + b, 0);
  box.replaceChildren(
    h('div', { class: 'stats' },
      h('div', { class: 'stat' }, h('b', { text: String(days[0] && days[0].day === new Date().toISOString().slice(0, 10) ? days[0].visits : 0) }), h('span', { text: 'Visitors today' })),
      h('div', { class: 'stat' }, h('b', { text: String(sum('visits')) }), h('span', { text: 'Visitors, last 30 days' })),
      h('div', { class: 'stat' }, h('b', { text: String(sum('signed_in')) }), h('span', { text: 'Of them signed in' }))),
    h('p', { class: 'note', text: 'One count per browser per day. No names, IP addresses or device details are kept, only totals.' }),
    h('ul', { class: 'bars' }, ...(days.length ? days.slice(0, 14).map(d => statBar(d.day.slice(5), Number(d.visits), max, `${d.visits} visitors · ${d.signed_in} signed in`)) : [h('li', { class: 'note', text: 'No visits counted yet.' })])),
    h('h3', { text: `New name poll · ${all} vote${all === 1 ? '' : 's'}` }),
    h('ul', { class: 'bars' }, ...[['😀 Love it', 0], ['😐 It’s OK', 1], ['🙁 Not really', 2]].map(([t, i]) => statBar(t, votes[i], Math.max(1, ...votes), `${votes[i]} votes`))));
  if (Array.isArray(r.counts)) {
    const list = (kind, label, unit) => {
      const rows = r.counts.filter(c => c.kind === kind).slice(0, 10), top = Math.max(1, ...rows.map(c => Number(c.n)));
      return [h('h3', { text: label }), rows.length
        ? h('ul', { class: 'bars' }, ...rows.map(c => statBar(kind === 'tz' ? tzLabel(c.key) : (bySlug(c.key) ? bySlug(c.key).title : c.key), Number(c.n), top, `${c.n} ${unit}`)))
        : h('p', { class: 'note', text: 'Nothing counted yet.' })];
    };
    box.append(...list('tz', 'Where visitors are (from their clock’s time zone), last 30 days', 'visits'),
      ...list('open', 'Games opened, last 30 days (once per browser per day)', 'opens'),
      ...list('share', '“Send to a friend” presses, last 30 days', 'presses'));
  }
  const mine = h('button', { class: 'btn ghost tiny', type: 'button' });
  const paint = () => { let off = false; try { off = localStorage.getItem('zc.ours') === '1'; } catch {} mine.textContent = off ? '🙈 This device is not counted · count it again' : '👀 This device is counted · stop counting it'; mine.dataset.off = off ? '1' : ''; };
  mine.addEventListener('click', () => { try { if (mine.dataset.off) localStorage.removeItem('zc.ours'); else localStorage.setItem('zc.ours', '1'); } catch {} paint(); });
  paint();
  box.append(h('p', { class: 'note', text: 'Admin, hugo and luke devices stop being counted once they sign in. Use this for any other family device:' }), mine);
}
function tzLabel(tz) {
  if (tz === 'Asia/Seoul') return '🇰🇷 Korea';
  if (!tz || tz === 'unknown') return 'Unknown';
  const parts = tz.split('/'), area = { America: 'Americas', Europe: 'Europe', Asia: 'Asia', Australia: 'Australia', Pacific: 'Pacific', Africa: 'Africa' }[parts[0]] || parts[0];
  return `${parts[parts.length - 1].replace(/_/g, ' ')} (${area})`;
}
/* ---------- Admin: player folders (like Drive) ----------
   "All", "Not in a folder", then the admins' own folders. Click one to see only those players.
   Move a player by dragging their row onto a folder, or with the Folder menu under their ID (works on phones too). */
let admFold = null, admView = (() => { try { return localStorage.getItem('zc.admView') || 'all'; } catch { return 'all'; } })();
const setAdmView = v => { admView = v; try { localStorage.setItem('zc.admView', v); } catch {} renderAdmin(); };
async function reloadFolders(msg) { admFold = await ACC.adminFolders().catch(() => admFold); renderAdmin(); if (msg) toast(msg); }
async function filePlayer(p, folderId) {
  try { await ACC.adminFilePlayer(p.id, folderId || null); } catch (x) { return toast('Couldn’t move it: ' + ((x && x.message) || 'try again')); }
  const f = admFold.folders.find(x => x.id === folderId);
  if (folderId) admFold.map[p.id] = folderId; else delete admFold.map[p.id];
  renderAdmin(); toast(f ? `${p.username} → 📁 ${f.name}` : `${p.username} is not in a folder now.`);
}
async function newFolder(thenFile) {
  const name = await askText('Name of the new folder (for example: Family, School friends)', '', 'Make folder'); if (name === null) return;
  const n = name.trim().slice(0, 40); if (!n) return toast('Type a name.');
  let id; try { id = await ACC.adminAddFolder(n, admFold.folders.length); } catch (x) { return toast('Couldn’t make it: ' + ((x && x.message) || 'try again')); }
  admFold.folders.push({ id, name: n });
  if (thenFile) await filePlayer(thenFile, id); else setAdmView(id);
}
async function renameFolder(f) {
  const name = await askText(`New name for 📁 ${f.name}`, f.name, 'Rename'); if (name === null) return;
  const n = name.trim().slice(0, 40); if (!n) return;
  try { await ACC.adminRenameFolder(f.id, n); } catch { return toast('Couldn’t rename it.'); }
  reloadFolders('Renamed.');
}
async function deleteFolder(f, count) {
  if (!(await ask(`Delete the folder 📁 ${f.name}? The ${plural(count, 'player')} in it are not deleted: they go back to “Not in a folder”.`))) return;
  try { await ACC.adminDeleteFolder(f.id); } catch { return toast('Couldn’t delete it.'); }
  admView = 'all'; reloadFolders('Folder deleted. The players are still here.');
}
function renderFolders(profiles) {
  const bar = $('#adm-folders'); if (!bar) return;
  if (!admFold) { bar.replaceChildren(h('p', { class: 'note', text: '📁 Folders need supabase/046. Run it, then press Refresh.' })); admView = 'all'; return; }
  const ids = new Set(profiles.map(p => p.id)), count = id => Object.entries(admFold.map).filter(([u, f]) => f === id && ids.has(u)).length;
  const loose = profiles.filter(p => !admFold.map[p.id]).length;
  if (admView !== 'all' && admView !== 'none' && !admFold.folders.some(f => f.id === admView)) admView = 'all';
  const chip = (view, label, n, folderId) => {
    const b = h('button', { type: 'button', class: 'fd' + (admView === view ? ' on' : ''), 'aria-pressed': admView === view ? 'true' : 'false', onclick: () => setAdmView(view) }, label, h('b', { text: String(n) }));
    if (folderId !== undefined) { // a drop target: drag a player row here
      b.addEventListener('dragover', e => { e.preventDefault(); b.classList.add('drop'); });
      b.addEventListener('dragleave', () => b.classList.remove('drop'));
      b.addEventListener('drop', e => { e.preventDefault(); b.classList.remove('drop'); const p = profiles.find(x => x.id === e.dataTransfer.getData('text/zc-player')); if (p && (admFold.map[p.id] || null) !== folderId) filePlayer(p, folderId); });
    }
    return b;
  };
  const cur = admFold.folders.find(f => f.id === admView);
  bar.replaceChildren(...[
    chip('all', '🗂️ All', profiles.length),
    chip('none', '📄 Not in a folder', loose, null),
    ...admFold.folders.map(f => chip(f.id, '📁 ' + f.name, count(f.id), f.id)),
    h('button', { type: 'button', class: 'fd add', onclick: () => newFolder() }, '+ New folder'),
    cur ? h('span', { class: 'fd-tools' },
      h('button', { type: 'button', class: 'btn ghost tiny', onclick: () => renameFolder(cur) }, '✏️ Rename'),
      h('button', { type: 'button', class: 'btn ghost tiny', onclick: () => deleteFolder(cur, count(cur.id)) }, '🗑️ Delete folder')) : null].filter(Boolean));
}
function folderMenu(p) {
  if (!admFold) return null;
  const s = h('select', { class: 'fmove', 'aria-label': `Folder for ${p.username}`, title: 'Move to a folder' },
    h('option', { value: '', text: '📄 No folder' }), ...admFold.folders.map(f => h('option', { value: f.id, text: '📁 ' + f.name })), h('option', { value: '__new', text: '+ New folder…' }));
  s.value = admFold.map[p.id] || '';
  s.addEventListener('change', () => { const v = s.value; s.value = admFold.map[p.id] || ''; if (v === '__new') newFolder(p); else filePlayer(p, v); });
  return s;
}
function renderAdmin() {
  if (!admData) return;
  const { profiles, userStats, gameStats, totals } = admData, now = Date.now(), WEEKMS = 7 * 864e5;
  const per = {}; for (const u of userStats) per[u.user_id] = { plays: Number(u.plays), secs: Number(u.seconds), last: u.last_played };
  const totalSecs = Number(totals.seconds || 0), activeWeek = Number(totals.active_week || 0), totalPlays = Number(totals.plays || 0);
  $('#adm-stats').replaceChildren(
    h('div', { class: 'stat' }, h('b', { text: String(profiles.length) }), h('span', { text: 'Players signed up' })),
    h('div', { class: 'stat' }, h('b', { text: String(profiles.filter(p => now - Date.parse(p.created_at) < WEEKMS).length) }), h('span', { text: 'New this week' })),
    h('div', { class: 'stat' }, h('b', { text: String(activeWeek) }), h('span', { text: 'Played this week' })),
    h('div', { class: 'stat' }, h('b', { text: String(totalPlays) }), h('span', { text: 'Games played' })),
    h('div', { class: 'stat' }, h('b', { text: fmtTime(totalSecs) }), h('span', { text: 'Total play time' })));
  const gRows = gameStats.map(g => [g.game_slug, Number(g.plays), Number(g.players), Number(g.seconds)]).sort((a, b) => b[1] - a[1]); const gMax = Math.max(1, ...gRows.map(r => r[1]));
  $('#adm-games').replaceChildren(...(gRows.length ? gRows.map(([s, n, pl, sec]) => statBar(bySlug(s) ? bySlug(s).title : s, n, gMax, `${plural(n, 'play')} · ${plural(pl, 'player')} · ${fmtTime(sec)}`)) : [h('li', { class: 'note', text: 'No plays yet.' })]));
  const bands = [['6–9', a => a <= 9], ['10–12', a => a >= 10 && a <= 12], ['13–15', a => a >= 13 && a <= 15], ['16–17', a => a >= 16 && a <= 17], ['18+', a => a >= 18]];
  const aRows = bands.map(([l, f]) => [l, profiles.filter(p => p.age && f(p.age)).length]); const aMax = Math.max(1, ...aRows.map(r => r[1]));
  $('#adm-ages').replaceChildren(...aRows.map(([l, n]) => statBar(l, n, aMax, plural(n, 'player'))));
  const q = ($('#adm-q').value || '').trim().toLowerCase();
  renderFolders(profiles);
  const inView = p => !admFold || admView === 'all' || (admView === 'none' ? !admFold.map[p.id] : admFold.map[p.id] === admView);
  const list = profiles.filter(p => (!q || p.username.includes(q) || (p.nickname || '').toLowerCase().includes(q)) && (q || inView(p))); // a search looks in every folder
  $('#adm-count').textContent = `${list.length} of ${profiles.length}`;
  const me = ACC.user && ACC.user.id, d = t => t ? new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
  renderWaiting(profiles);
  $('#adm-rows').replaceChildren(...list.map(p => {
    const u = per[p.id] || { plays: 0, secs: 0, last: null };
    const status = p.approved === false ? h('span', { class: 'pill wait', text: p.age >= 13 ? 'Needs email' : 'Needs parent OK' }) : p.blocked ? h('span', { class: 'pill bad', text: 'Paused' }) : p.is_admin || p.play_viewer ? h('span', { class: 'pill adm', text: 'Level ' + (p.is_owner ? 3 : p.is_admin ? 2 : 1) }) : h('span', { class: 'pill ok', text: 'Active' });
    const acts = h('div', { class: 'acts' });
    acts.append(h('button', { class: 'btn primary tiny', onclick: () => openPlayLog(p) }, 'Play log'));
    if (p.id !== me && p.is_admin && !isOwner()) acts.append(h('span', { class: 'note', text: 'Admin' }));
    else if (p.id !== me) {
      if (p.approved === false && isOwner()) acts.append(h('button', { class: 'btn primary tiny', onclick: () => approveUser(p) }, 'Approve'));
      acts.append(h('button', { class: 'btn ghost tiny', onclick: () => adminAct(p, 'block') }, p.blocked ? 'Unpause' : 'Pause'));
      if (isOwner()) acts.append(levelMenu(p));
      if (!p.age || p.age >= 13) acts.append(h('button', { class: 'btn ghost tiny', style: p.age_note || (admData.flags && admData.flags[p.id] && admData.flags[p.id].flags.length) ? 'color:#b3123d;border-color:#f3b6c6' : null, title: p.age_note || 'This player is really under 13', onclick: () => setChildAge(p) }, '🧒 Under 13'));
      acts.append(h('button', { class: 'btn ghost tiny', title: 'Send a reset link to an email confirmed before (parent or recovery email)', onclick: () => sendResetLink(p) }, 'Send reset link'));
      acts.append(h('button', { class: 'btn ghost tiny', title: 'Learning mode: other games cost coins earned in Word League', onclick: async () => { if (!(await ask(`${p.learn_mode ? 'Turn off' : 'Turn on'} learning mode for ${p.username}?`))) return; try { await ACC.adminSetLearnMode(p.id, !p.learn_mode); toast('Saved.'); openAdmin(); } catch { toast('Couldn’t change it.'); } } }, p.learn_mode ? '📘 Learning: on' : '📘 Learning: off'));
      acts.append(h('button', { class: 'btn ghost tiny', title: 'Clear a forgotten parent PIN', onclick: async () => { if (!(await ask(`Clear the parent PIN for ${p.username}? A parent can then choose a new one.`))) return; try { await ACC.adminClearPin(p.id); toast('PIN cleared.'); } catch { toast('Couldn’t clear it.'); } } }, 'Clear PIN'));
      if (!p.is_admin) acts.append(h('button', { class: 'btn ghost tiny', style: 'color:#b3123d;border-color:#f3b6c6', title: 'Delete this account for good', onclick: () => deleteAccount(p) }, 'Delete account'));
    } else acts.append(h('span', { class: 'note', text: 'You' }));
    const row = h('tr', { draggable: admFold ? 'true' : null }, h('td', { class: 'mono' }, p.username, folderMenu(p)), h('td', { text: p.nickname }),
      h('td', {}, p.age ? String(p.age >= 18 ? '18+' : p.age) : '—', p.age && p.age < 13 ? h('span', { class: 'g', title: 'Guardian OK ticked at sign-up', text: p.guardian_ok ? ' ✓G' : ' !G' }) : null,
        ageBadges(p)),
      h('td', { text: d(p.created_at) }), h('td', { text: d(u.last) }), h('td', { text: String(u.plays) }), h('td', { text: fmtTime(u.secs) }), h('td', {}, status), h('td', {}, acts));
    if (admFold) {
      row.addEventListener('dragstart', e => { if (e.target.closest && e.target.closest('button,select')) return; e.dataTransfer.setData('text/zc-player', p.id); e.dataTransfer.effectAllowed = 'move'; row.classList.add('dragging'); });
      row.addEventListener('dragend', () => row.classList.remove('dragging'));
    }
    return row;
  }));
  if (!list.length) $('#adm-rows').replaceChildren(h('tr', {}, h('td', { colspan: '9', class: 'note', text: q ? 'No player matches that search.' : 'No players in this folder yet. Drag a player here, or use the Folder menu under an ID.' })));
}
// Admin: when and how long one player played each game, grouped by day (shown in the viewer's local time)
async function openPlayLog(p) {
  const box = $('#adm-log'); box.hidden = false; $('#adm-log-who').textContent = p.username; $('#adm-log-sum').textContent = '';
  $('#adm-log-body').replaceChildren(h('p', { class: 'note', text: 'Loading…' })); box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  let rows; try { rows = await ACC.adminUserPlays(p.id); } catch (x) { $('#adm-log-body').replaceChildren(h('p', { class: 'note', text: 'Couldn’t load the play log: ' + ((x && x.message) || 'try again') })); return; }
  if (!rows.length) { $('#adm-log-body').replaceChildren(h('p', { class: 'note', text: `${p.username} hasn’t played anything yet.` })); return; }
  const dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const dayLabel = t => new Date(t).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  const clock = t => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const dur = s => (s > 0 ? fmtTime(s) : '<1 min / still open');
  const days = []; const byDay = {};
  for (const r of rows) { const k = dayKey(r.started_at); if (!byDay[k]) { byDay[k] = { label: dayLabel(r.started_at), rows: [], secs: 0, games: {} }; days.push(byDay[k]); } const D = byDay[k]; D.rows.push(r); D.secs += Number(r.seconds) || 0; D.games[r.game_slug] = (D.games[r.game_slug] || 0) + (Number(r.seconds) || 0); }
  const total = rows.reduce((a, r) => a + (Number(r.seconds) || 0), 0);
  $('#adm-log-sum').textContent = `${plural(rows.length, 'play')} · ${fmtTime(total)}${rows.length >= 500 ? ' (latest 500)' : ''}`;
  const title = s => (bySlug(s) ? bySlug(s).title : s);
  const agg = {}; for (const r of rows) { const k = dayKey(r.started_at) + '|' + r.game_slug; const A = agg[k] || (agg[k] = { day: dayKey(r.started_at), game_slug: r.game_slug, minutes: 0, plays: 0 }); A.minutes += (Number(r.seconds) || 0) / 60; A.plays++; }
  const aggRows = Object.values(agg).map(r => ({ ...r, minutes: Math.round(r.minutes * 10) / 10 }));
  const chartBox = h('div', { class: 'log-chart' }), legBox = h('ul', { class: 'daily-legend' });
  const span = Math.ceil((Date.now() - Math.min(...rows.map(r => Date.parse(r.started_at)))) / 864e5) + 1;
  let logDays = span <= 14 ? 14 : 30;
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'How many days' }, ...[14, 30, 90].map(n => h('button', { class: 'btn ghost tiny', 'data-n': n, onclick: () => { logDays = n; drawLog(); } }, `${n} days`)));
  const drawLog = () => { const c = dailyChart(aggRows, logDays); chartBox.replaceChildren(c.chart); legBox.replaceChildren(...c.legend); seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.n === logDays)); };
  drawLog();
  $('#adm-log-body').replaceChildren(h('div', { class: 'log-chart-wrap' }, h('div', { class: 'adm-users-head' }, h('h3', { text: 'Play time by day' }), seg), chartBox, legBox), ...days.map(D => h('div', { class: 'log-day' },
    h('h3', {}, D.label, h('span', { class: 'note', text: ` · ${fmtTime(D.secs)} · ` + Object.entries(D.games).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]).map(([g, s]) => `${title(g)} ${fmtTime(s)}`).join(', ') })),
    h('div', { class: 'table-wrap' }, h('table', { class: 'adm-table log-table' },
      h('thead', {}, h('tr', {}, h('th', { text: 'Started' }), h('th', { text: 'Ended' }), h('th', { text: 'Game' }), h('th', { text: 'Time played' }))),
      h('tbody', {}, ...D.rows.map(r => { const s = Number(r.seconds) || 0; return h('tr', {}, h('td', { text: clock(r.started_at) }), h('td', { text: s > 0 ? clock(Date.parse(r.started_at) + s * 1000) : '—' }), h('td', { text: title(r.game_slug) }), h('td', { text: dur(s) })); })))))));
}
function statBar(label, n, max, title) {
  return h('li', {}, h('span', { class: 'bl', text: label }), h('span', { class: 'bt' }, h('span', { class: 'bf', style: `width:${Math.round(n / max * 100)}%` })), h('span', { class: 'bn', text: String(n), title }));
}
// Small confirm step built into the page (the browser’s confirm() is not used)
// How the age was checked, and warning signs that a 13+ account may be a child or a parent approval may be the child's own (supabase/044)
const FLAG_TEXT = { quick: 'Parent approval came within 10 minutes of the email', 'same-device': 'The approval link was opened on the child’s own device', 'own-email': 'The parent email is a player’s own email or contains the ID', 'school-email': 'The parent email looks like a school student email', 'kid-grade': '13+ account using a grade 1–6 math level', 'child-nick': 'Same nickname as an account set to under 13' };
function ageBadges(p) {
  const f = admData && admData.flags && admData.flags[p.id], out = [];
  if (f) out.push(h('small', { class: 'g', style: 'display:block;color:#5d5878', text: { parent: 'Parent OK', email: 'Email ✓', self: 'Self-reported', none: 'Not checked' }[f.verified] || '' }));
  const why = [...((f && f.flags) || []).map(k => FLAG_TEXT[k] || k), ...(p.age_note ? [p.age_note] : [])];
  if (why.length) out.push(h('span', { class: 'g', style: 'color:#b3123d;cursor:help', title: why.join('\n'), 'aria-label': 'Warning: ' + why.join('. '), text: ' ⚠' }));
  return out;
}
// A child who signed up as 13+: set the real age. The account goes back to "needs parent OK" (games still work,
// leaderboards and online play stay off), any recovery email is deleted, and they can ask a parent from My Games.
async function setChildAge(p) {
  const v = await askText(`How old is ${p.username} really? (5–12)`, '', 'Next', false, 'number');
  if (v == null) return; const a = Math.round(+v);
  if (!(a >= 5 && a <= 12)) return toast('Type an age from 5 to 12.');
  if (!(await ask(`Make ${p.username} age ${a}? Their account will need a parent’s OK again: they keep playing every game, but leaderboards, online play and sending in games turn off until a parent approves. Any recovery email on the account is deleted. On My Games they can send their parent the approval email.`))) return;
  try { await ACC.adminSetChildAge(p.id, a); toast(`${p.username} is now age ${a} and waiting for a parent’s OK.`); openAdmin(); }
  catch (x) { toast(/function|schema/i.test((x && x.message) || '') ? 'Run supabase/043 first, then try again.' : 'That didn’t work: ' + ((x && x.message) || 'try again')); }
}
async function adminAct(p, kind) {
  const label = kind === 'block' ? (p.blocked ? `Unpause ${p.username}?` : `Pause ${p.username}? They can still sign in but their plays won’t be recorded.`) : (p.is_admin ? `Remove admin from ${p.username}?` : `Make ${p.username} an admin? Admins can see every player’s records.`);
  if (!(await ask(label))) return;
  try {
    if (kind === 'block') await ACC.adminSetBlocked(p.id, !p.blocked); else await ACC.adminSetAdmin(p.id, !p.is_admin);
    toast('Done.'); const fl = admData && admData.flags; admData = await ACC.adminData(); admData.flags = fl; renderAdmin();
  } catch (x) { toast('That didn’t work: ' + ((x && x.message) || 'try again')); }
}
// Give a player who forgot their password a temporary one (shown once, for the admin to pass on)
// Admin can only re-send a reset link to an email that was confirmed before (never type a password or attach a new email).
async function sendResetLink(p) {
  if (!(await ask(`Send a password reset link for ${p.username}? It goes only to the email already confirmed for this account (parent or recovery email).`))) return;
  let r; try { r = await ACC.adminSendReset(p.id); } catch { return toast('Couldn’t send. Try again.'); }
  toast(r === 'parent' ? 'Sent to the parent’s email.' : r === 'self' ? 'Sent to their recovery email.' : r === 'limit' ? 'Too many links for this account today. Try again later.'
    : 'This account has no confirmed email, so no link can be sent. They’ll need a new account.');
}
// Delete an account for good. To avoid mistakes the admin must type the nickname exactly (the server checks it too).
async function deleteAccount(p) {
  const typed = await askText(`Delete ${p.username} for good? Their saves, play records, game time and parent settings are erased, and this can’t be undone. Games they sent in stay on the site.\n\nType the nickname exactly to confirm:\n${p.nickname}`, '', 'Delete for good');
  if (typed === null) return;
  if (typed !== p.nickname) return toast('The nickname doesn’t match, so nothing was deleted.');
  let r; try { r = await ACC.adminDeleteUser(p.id, typed); } catch { return toast('Couldn’t delete. Try again.'); }
  toast(r === 'ok' ? `${p.username} was deleted.` : r === 'mismatch' ? 'The nickname doesn’t match, so nothing was deleted.' : r === 'admin' ? 'Admins can’t be deleted here.' : 'Couldn’t delete.');
  if (r === 'ok') openAdmin();
}
async function resetPw(p) {
  const pw = await askText(`New temporary password for ${p.username}. Tell them in person, and ask them to remember it.`, makeTempPw());
  if (!pw) return;
  try { await ACC.adminResetPassword(p.id, pw); toast(`Password for ${p.username} changed.`); }
  catch (x) { toast('That didn’t work: ' + ((x && x.message) || 'try again')); }
}
function makeTempPw() {
  const words = ['Rocket', 'Comet', 'Tiger', 'Pixel', 'Planet', 'Dragon', 'Falcon', 'Nova'], sym = '!@#$%';
  const r = n => Math.floor((crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32) * n);
  return words[r(words.length)] + (100 + r(900)) + sym[r(sym.length)];
}
function askText(text, value, okLabel = 'Set password', multi = false, inputType = 'text', allowEmpty = false) {
  return new Promise(res => {
    const inp = multi ? h('textarea', { rows: 4, maxlength: 2000, 'aria-label': text, class: 'ask-input' }) : h('input', { type: inputType, value, 'aria-label': okLabel === 'Set password' ? 'New password' : text, class: 'ask-input' });
    if (multi) inp.value = value || '';
    const d = h('dialog', { class: 'confirm' }, h('p', { text }), inp, h('div', { class: 'si-actions' },
      h('button', { class: 'btn ghost', onclick: () => { d.close(); res(null); } }, 'Cancel'),
      h('button', { class: 'btn primary', onclick: () => { const v = inp.value.trim(); d.close(); res(v || (allowEmpty ? '' : null)); } }, okLabel)));
    d.addEventListener('close', () => setTimeout(() => d.remove(), 0)); document.body.append(d); d.showModal(); inp.select();
  });
}
function ask(text, okLabel = 'Yes, do it', noLabel = 'Cancel') {
  return new Promise(res => {
    const d = h('dialog', { class: 'confirm' }, h('p', { text }), h('div', { class: 'si-actions' },
      h('button', { class: 'btn ghost', onclick: () => { d.close(); res(false); } }, noLabel),
      h('button', { class: 'btn primary', onclick: () => { d.close(); res(true); } }, okLabel)));
    d.addEventListener('close', () => setTimeout(() => d.remove(), 0)); document.body.append(d); d.showModal();
  });
}
// friends.js (supabase/054) uses these
window.ZC = { h, $, toast, ask, askText, show, signedIn, openSignIn, askParent, isOwner };
$('#adm-q').addEventListener('input', renderAdmin);
$('#ma-delete').addEventListener('click', async () => {
  if (!(await ask('Delete your Zanycade account? Your ID, nickname, saved games and play records will be gone for good. This can’t be undone.'))) return;
  try { endSession(); await ACC.deleteMyAccount(); toast('Your account was deleted.'); location.hash = '#/'; }
  catch { toast('We couldn’t delete your account. Check your internet and try again.'); }
});
$('#adm-refresh').addEventListener('click', openAdmin);
$('#adm-log-close').addEventListener('click', () => { $('#adm-log').hidden = true; });
/* ---------- Admin cards: each section folds to one header line; open/closed is remembered ---------- */
const admCardState = (() => { try { return JSON.parse(localStorage.getItem('zany.adm.cards') || '{}'); } catch { return {}; } })();
const admNeeds = sec => { const c = sec.querySelector(':scope > h2 .count, :scope > .adm-users-head h2 .count'); const t = c ? c.textContent.trim() : ''; return !!t && !/^(none|0\b|no\b)/i.test(t); };
function admCardApply(sec) {
  const saved = admCardState[sec.id], open = saved != null ? saved : (sec.dataset.auto === '1' && admNeeds(sec));
  sec.classList.toggle('shut', !open); const btn = sec.querySelector('.adm-card-tog'); if (btn) btn.setAttribute('aria-expanded', String(open));
}
function admCardsSetup() {
  document.querySelectorAll('#adm-body > section.adm-card').forEach(sec => {
    if (sec.dataset.cardOk) return; sec.dataset.cardOk = '1';
    const head = sec.querySelector(':scope > .adm-users-head') || sec.querySelector(':scope > h2'); if (!head) return;
    head.classList.add('adm-card-head');
    const tog = h('button', { class: 'adm-card-tog', type: 'button', 'aria-label': 'Show or hide this section', 'aria-expanded': 'true' }, '❯');
    (head.querySelector('h2') || head).prepend(tog);
    head.addEventListener('click', e => {
      if (e.target.closest('input,select,textarea,a,button:not(.adm-card-tog),.seg,.req-filters')) return;
      const open = sec.classList.contains('shut'); admCardState[sec.id] = open;
      try { localStorage.setItem('zany.adm.cards', JSON.stringify(admCardState)); } catch {}
      admCardApply(sec);
    });
    const c = head.querySelector('h2 .count'); if (c) new MutationObserver(() => admCardApply(sec)).observe(c, { childList: true, characterData: true, subtree: true });
    admCardApply(sec);
  });
  document.querySelectorAll('#adm-body details.adm-sub').forEach(d => {
    if (d.dataset.foldOk) return; d.dataset.foldOk = '1';
    const k = 'sub:' + d.dataset.fold; d.open = !!admCardState[k];
    d.addEventListener('toggle', () => { admCardState[k] = d.open; try { localStorage.setItem('zany.adm.cards', JSON.stringify(admCardState)); } catch {} });
  });
}
admCardsSetup();
$('#adm-q').addEventListener('input', () => { const s = $('#adm-users-wrap'); if (s && s.classList.contains('shut')) { s.classList.remove('shut'); } });

document.addEventListener('click', e => {
  const a = e.target.closest('a.back'); if (!a) return;
  // 게임 안에서 생긴 기록(iframe 해시 이동)까지 되돌리지 않도록, 항상 목록 화면으로 바로 이동
  e.preventDefault(); const to = a.getAttribute('href') || '#/';
  if (location.hash === to || (to === '#/' && (location.hash === '' || location.hash === '#'))) route(); else location.hash = to;
  try { scrollTo({ top: 0 }); } catch {}
});
addEventListener('hashchange', () => { try { sessionStorage.setItem('pc.nav', '1'); } catch {} });

/* ---------- submit a game ---------- */
const gCat = $('#g-cat-in'); CATS.forEach(([n]) => gCat.append(h('option', { value: n, text: n })));
function openSubmit() {
  show('submit', null);
  const on = signedIn();
  const lim = on && ACC.limited;
  $('#sub-signin').hidden = on; $('#game-form').hidden = !on || lim; $('#sub-limited').hidden = !lim;
  if (lim) { $('#sub-limited-h').textContent = isTeenWait() ? 'Confirm your email first ✉️' : 'Ask a parent first 👪'; $('#sub-limited-p').textContent = `Sending in a game shows your nickname to everyone, so it opens ${unlockWhen()}.`; }
  if (on && ACC.profile) $('#sub-me').textContent = ACC.profile.nickname;
  fillFromStudio();
}
$('#sub-signin-btn').addEventListener('click', () => openSignIn(true));
$('#game-form').addEventListener('input', () => ($('#g-err').hidden = true));
$('#game-form').addEventListener('submit', async e => {
  e.preventDefault();
  const err = $('#g-err'), say = m => { err.textContent = m; err.hidden = false; }, go = $('#g-go');
  const title = $('#g-title-in').value.trim(), desc = $('#g-desc-in').value.trim(), file = $('#g-file-in').files[0], cover = $('#g-cover-in').files[0];
  if (title.length < 2) return say('Give your game a name (at least 2 letters).');
  if (!file) return say('Choose your game’s .html file.');
  if (!/\.html?$/i.test(file.name)) return say('The game file must end in .html');
  if (file.size > 2 * 1024 * 1024) return say('The game file is bigger than 2 MB. Try making it smaller.');
  if (cover && (!/^image\/(png|jpeg|webp)$/.test(cover.type) || cover.size > 2 * 1024 * 1024)) return say('The cover must be a PNG, JPG or WebP picture under 2 MB.');
  if (!$('#g-own-in').checked) return say('Please tick the box to confirm you made this game yourself.');
  if (ACC.profile && ACC.profile.blocked) return say('Your account is paused, so you can’t send games right now.');
  go.disabled = true; go.textContent = 'Sending…';
  try {
    await ACC.submitGame({ title, description: desc, category: gCat.value, multiplayer: $('#g-mp-in').checked, file, cover });
    $('#game-form').reset(); toast('Sent! An admin will check your game soon. 🎉'); location.hash = '#/my';
  } catch (x) {
    // Kid-friendly sentence first, then the real reason in small text so a grown-up can tell us what happened.
    const net = ACC.isNetErr(x), msg = String((x && x.message) || '').trim();
    const why = [x && x.name, x && (x.statusCode || x.status || x.code), msg].filter(Boolean).join(' · ');
    const main = net ? 'We couldn’t reach the Zanycade game server. Check your internet and try again. Some school or home filters block it, so another Wi‑Fi or browser may work.'
      : /jwt|token|expired|unauthori/i.test(msg) ? 'Your sign-in ran out. Sign out, sign in again, then send your game.'
      : /row-level security|policy/i.test(msg) ? (ACC.limited ? 'A parent needs to OK your account before you can send games.' : 'Your account can’t send games right now. Ask a parent or the admin.')
      : /exceeded|too large|payload|413/i.test(why) ? 'The file is too big. Game files and covers must be under 2 MB.'
      : /mime|content type|invalid.*type/i.test(why) ? 'That file type isn’t allowed. Send an .html game and a PNG, JPG or WebP cover.'
      : msg && !/violates|constraint|duplicate key/i.test(msg) ? msg : 'We couldn’t send your game. Try again in a minute.';
    err.textContent = main; if (why) err.append(h('small', { style: 'display:block;opacity:.7;margin-top:4px;font-size:12px', text: 'Reason: ' + why.slice(0, 160) })); err.hidden = false;
  }
  go.disabled = false; go.textContent = '📤 Send for review';
});
// My Games: send a new version of my published game. It waits for an owner; everyone keeps playing the current one until then.
function versionBits(g, v) {
  if (v && v.status === 'pending') return [h('span', { class: 'pill wait', text: `⏳ Version ${v.version} is waiting for review` }),
    h('button', { class: 'btn ghost tiny', onclick: async () => { if (await ask(`Take back version ${v.version} of “${g.title}”? The game stays as it is now.`)) { await ACC.cancelVersion(v).catch(() => toast('Couldn’t take it back.')); renderMySubs(); } } }, 'Take back')];
  const pick = h('input', { type: 'file', accept: '.html,.htm,text/html', hidden: true, 'aria-label': `New version of ${g.title}` });
  const btn = h('button', { class: 'btn primary tiny', onclick: () => pick.click() }, '⬆ New version');
  pick.addEventListener('change', async () => {
    const f = pick.files[0]; pick.value = ''; if (!f) return;
    if (!/\.html?$/i.test(f.name)) return toast('The game file must end in .html');
    if (f.size > 2 * 1024 * 1024) return toast('The game file is bigger than 2 MB. Try making it smaller.');
    const note = await askText(`What’s new in “${g.title}”? Hugo or Luke checks it first. Until then everyone plays the version that’s live now.`, '', 'Send for review'); if (note === null) return;
    btn.disabled = true;
    try { await ACC.submitVersion(g.slug, f, note.slice(0, 200)); toast('Sent! It goes live after it’s checked. 🎉'); }
    catch (x) { toast(x && x.message && !/fetch|network|schema/i.test(x.message) ? x.message : 'We couldn’t send it. Try again.'); }
    renderMySubs();
  });
  return [v && v.status === 'rejected' ? h('span', { class: 'note', text: `Version ${v.version} wasn’t approved${v.review_note ? ': ' + v.review_note : '.'}` }) : null, btn, pick];
}
async function renderMySubs() {
  const box = $('#my-subs'); if (!signedIn()) { box.hidden = true; return; }
  const [list, vers] = await Promise.all([ACC.myGames().catch(() => []), ACC.myVersions().catch(() => [])]);
  box.hidden = false;
  const label = { pending: ['wait', '⏳ Waiting for review'], approved: ['ok', '✓ Live on Zanycade'], rejected: ['bad', '✗ Not approved'], removed: ['bad', 'Taken down'] };
  const last = g => (vers || []).find(v => v.slug === g.slug); // newest version sent in
  $('#sub-list').replaceChildren(...(list.length ? list.map(g => h('li', {},
    h('span', { class: 't' }, g.title, h('small', { text: g.review_note ? `Admin note: ${g.review_note}` : new Date(g.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) })),
    h('span', { class: 'pill ' + label[g.status][0], text: label[g.status][1] }),
    g.status === 'approved' ? h('a', { class: 'btn ghost tiny', href: '#/game/' + g.slug }, 'Play') : null,
    ...(g.status === 'approved' ? versionBits(g, last(g)) : []),
    g.status === 'pending' ? h('button', { class: 'btn ghost tiny', onclick: async () => { if (await ask(`Take back “${g.title}”? It will be removed from the review list.`)) { await ACC.withdrawGame(g).catch(() => toast('Couldn’t remove it.')); renderMySubs(); } } }, 'Take back') : null))
    : [h('li', {}, h('span', { class: 't', text: 'You haven’t sent a game yet.' }), (ACC.limited ? null : h('a', { class: 'btn primary tiny', href: '#/submit' }, 'Submit one')))]));
}
async function renderReview() {
  const [list, vers, all] = await Promise.all([ACC.adminPendingGames().catch(() => []), ACC.adminVersions().catch(() => []), ACC.adminReviewedGames().catch(() => null)]);
  const ups = vers.filter(v => v.status === 'pending').map(v => versionItem(v, (all || []).find(g => g.slug === v.slug) || { title: v.slug, creator_username: '' }));
  const n = list.length + ups.length;
  $('#adm-review-count').textContent = n ? `${n} waiting` : '';
  $('#adm-review').replaceChildren(...ups, ...(list.length ? list.map(g => h('li', {},
    h('span', { class: 't' }, g.title, h('small', { text: `Made by ${g.creator_username} · ${g.category}${g.multiplayer ? ' · online' : ''} · ${g.description || ''}` })),
    h('button', { class: 'btn ghost tiny', onclick: () => previewGame(g) }, '▶ Try it'),
    !isOwner() ? h('span', { class: 'note', text: 'Hugo or Luke approves' }) : null,
    !isOwner() ? null : h('button', { class: 'btn primary tiny', onclick: async () => { if (!(await ask(`Publish “${g.title}” by ${g.creator_username}? Everyone will be able to play it.`))) return; try { await ACC.adminApprove(g, tried.get(g.file_path)); toast('Published!'); renderReview(); } catch (x) { toast('Couldn’t publish: ' + (x.message || 'try again')); } } }, 'Approve'),
    !isOwner() ? null : h('button', { class: 'btn ghost tiny', onclick: async () => { const note = await askText(`Why isn’t “${g.title}” ready? ${g.creator_username} will see this note.`, 'Please fix: ', 'Send back'); if (note === null) return; try { await ACC.adminReject(g, note); toast('Sent back with your note.'); renderReview(); } catch (x) { toast('Couldn’t update: ' + (x.message || 'try again')); } } }, 'Send back')))
    : ups.length ? [] : [h('li', { class: 'note', text: 'No games waiting. 🎉' })]));
  renderHistory(all, vers);
}
const tried = new Map(); // file → the exact game text an owner tried, so that is what gets published
function versionItem(v, g) {
  const run = async (f, ok) => { try { await f(); toast(ok); } catch (x) { toast('That didn’t work: ' + ((x && x.message) || 'try again')); } renderReview(); };
  return h('li', {}, h('span', { class: 'pill wait', text: `New version ${v.version}` }),
    h('span', { class: 't' }, g.title, h('small', { text: `Made by ${g.creator_username || '—'} · ${v.note || 'no note'}` })),
    h('button', { class: 'btn ghost tiny', onclick: () => previewGame({ ...g, file_path: v.file_path }) }, '▶ Try it'),
    ...(!isOwner() ? [h('span', { class: 'note', text: 'Hugo or Luke approves' })] : [
      h('button', { class: 'btn primary tiny', onclick: async () => {
        if (!tried.has(v.file_path)) return toast('Press ▶ Try it first, then approve.');
        if (await ask(`Make version ${v.version} of “${g.title}” live for everyone?`)) run(() => ACC.ownerApproveVersion(v, tried.get(v.file_path)), 'The new version is live!');
      } }, 'Approve'),
      h('button', { class: 'btn ghost tiny', onclick: async () => { const note = await askText(`Why isn’t version ${v.version} ready? ${g.creator_username} will see this note.`, 'Please fix: ', 'Send back'); if (note !== null) run(() => ACC.ownerRejectVersion(v, note), 'Sent back with your note.'); } }, 'Send back')]));
}
// Owners: go back to an earlier version, take a game down, put it back (supabase/050)
function liveTools(g, vers) {
  if (!isOwner() || !['approved', 'removed'].includes(g.status)) return [];
  const run = async (f, ok) => { try { await f(); toast(ok); } catch (x) { toast('That didn’t work: ' + ((x && x.message) || 'try again')); } renderReview(); };
  const now = +((/\/v(\d+)\.html$/.exec(g.file_path || '') || [])[1] || 1), nums = [...vers.filter(v => v.slug === g.slug && v.status === 'approved').map(v => v.version), 1];
  const sel = nums.length > 1 ? h('select', { class: 'fmove', 'aria-label': `Version of ${g.title} everyone plays`, onchange: async e => {
    const n = +e.target.value; if (await ask(`Everyone will play version ${n} of “${g.title}”. OK?`)) run(() => ACC.ownerUseVersion(g.slug, n), `Version ${n} is live.`); else e.target.value = now;
  } }, ...nums.map(n => h('option', { value: n, text: `Version ${n}`, selected: n === now }))) : null;
  return [sel, g.status === 'approved'
    ? h('button', { class: 'btn ghost tiny', onclick: async () => { if (await ask(`Take “${g.title}” down? Nobody can play it until you put it back.`)) run(() => ACC.ownerSetLive(g.slug, false), 'Taken down.'); } }, 'Take down')
    : h('button', { class: 'btn ghost tiny', onclick: async () => { if (await ask(`Put “${g.title}” back for everyone?`)) run(() => ACC.ownerSetLive(g.slug, true), 'It’s back.'); } }, 'Put back')];
}
// Owners: every published game in one list, with Hide / Show (request #234, supabase/060). Player games go to 'removed'.
let pubQ = '';
async function renderPubGames() {
  const wrap = $('#adm-pub-wrap'); if (!wrap) return; wrap.hidden = !isOwner(); if (!isOwner()) return;
  const players = await ACC.adminReviewedGames().catch(() => null);
  const rows = [...SITE_ALL.map(g => ({ slug: g.slug, title: g.title, by: madeBy(g), site: true, hidden: HIDDEN.has(g.slug), soon: !!g.soon })),
    ...(players || []).filter(g => g.status === 'approved' || g.status === 'removed').map(g => ({ slug: g.slug, title: g.title, by: `Made by ${g.creator_username || '—'}`, site: false, hidden: g.status === 'removed' }))];
  const q = pubQ.trim().toLowerCase(), shown = rows.filter(r => !q || (r.title + ' ' + r.slug + ' ' + r.by).toLowerCase().includes(q)).sort((a, b) => (b.hidden - a.hidden) || a.title.localeCompare(b.title));
  $('#adm-pub-count').textContent = `${rows.length - rows.filter(r => r.hidden).length} showing · ${rows.filter(r => r.hidden).length} hidden`;
  const flip = async r => {
    const hide = !r.hidden;
    if (!(await ask(hide ? `Hide “${r.title}”? Nobody can find or play it until you show it again.` : `Show “${r.title}” to everyone again?`, hide ? 'Hide it' : 'Show it'))) return;
    try { await ACC.ownerHideGame(r.slug, hide); }
    catch (x) { toast(/function|schema cache|PGRST202|42883/i.test((x && x.message) || '') ? 'Run supabase/060 first, then try again.' : 'That didn’t work: ' + ((x && x.message) || 'try again')); return; }
    if (r.site) { hide ? HIDDEN.add(r.slug) : HIDDEN.delete(r.slug); GAMES = GAMES.filter(g => g.slug !== r.slug); if (!hide) { const g = SITE_ALL.find(x => x.slug === r.slug); if (g) GAMES.unshift(g); } }
    else if (hide) GAMES = GAMES.filter(g => g.slug !== r.slug);
    toast(hide ? 'Hidden.' : (r.site ? 'It’s back.' : 'It’s back. Refresh the page to see it on the home page.')); renderPubGames(); renderReview();
  };
  $('#adm-pub').replaceChildren(...(shown.length ? shown.map(r => h('li', { class: r.hidden ? 'is-hidden' : '' },
    h('span', { class: 'pill ' + (r.hidden ? 'bad' : 'ok'), text: r.hidden ? '🙈 Hidden' : '✓ Showing' }),
    h('span', { class: 't' }, r.title, h('small', { text: `${r.site ? 'Zanycade game' : 'Player game'} · ${r.by}${r.soon ? ' · coming soon' : ''}` })),
    r.hidden ? null : h('a', { class: 'btn ghost tiny', href: '#/game/' + r.slug }, 'Play'),
    h('button', { class: 'btn ' + (r.hidden ? 'primary' : 'ghost') + ' tiny', onclick: () => flip(r) }, r.hidden ? 'Show' : 'Hide')))
    : [h('li', { class: 'note', text: q ? 'No game matches that.' : 'No games yet.' })]));
}
{ const pq = $('#adm-pub-q'); if (pq) pq.addEventListener('input', e => { pubQ = e.target.value; renderPubGames(); }); }
async function renderHistory(list, vers) {
  if (!list) { $('#adm-history').replaceChildren(h('li', { class: 'note', text: 'Couldn’t load the history.' })); return; }
  const d = t => t ? new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—';
  $('#adm-hist-count').textContent = list.length ? `${list.filter(g => g.status === 'approved').length} approved · ${list.filter(g => g.status === 'rejected').length} sent back` : '';
  $('#adm-history').replaceChildren(...(list.length ? list.map(g => h('li', {},
    h('span', { class: 'pill ' + (g.status === 'approved' ? 'ok' : 'bad'), text: g.status === 'approved' ? '✓ Approved' : g.status === 'removed' ? 'Taken down' : '↩ Sent back' }),
    h('span', { class: 't' }, g.title, h('small', { text: `Made by ${g.creator_username || '—'} · ${g.category} · sent ${d(g.created_at)} · decided ${d(g.reviewed_at)}${g.review_note ? ' · Note: ' + g.review_note : ''}` })),
    g.status === 'approved' ? h('a', { class: 'btn ghost tiny', href: '#/game/' + g.slug }, 'Play') : null, ...liveTools(g, vers)))
    : [h('li', { class: 'note', text: 'No games approved or sent back yet.' })]));
}
/* ---------- game requests: one inbox per game ---------- */
let reqStatus = 'open', reqGame = '';
const reqFoldOpen = new Set((() => { try { return JSON.parse(localStorage.getItem('zany.adm.reqopen') || '[]'); } catch { return []; } })());
const REQ_LABEL = { waiting: ['wait', '⏳ Waiting'], doing: ['adm', '🔧 Working on it'], done: ['ok', '✓ Done'], declined: ['bad', '✕ Declined'] };
const when = t => t ? new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
const gameName = s => bySlug(s) ? bySlug(s).title : s;
function fillReqGames() {
  const opts = sel => GAMES.slice().sort((a, b) => a.title.localeCompare(b.title)).map(g => h('option', { value: g.slug, text: g.title, selected: g.slug === sel }));
  $('#adm-req-game').replaceChildren(h('option', { value: '', text: 'All games' }), ...opts(reqGame));
  const keep = $('#adm-req-new-game').value || reqGame; $('#adm-req-new-game').replaceChildren(...opts(keep));
}
async function renderRequests() {
  fillReqGames(); $('#adm-req-form').hidden = !isOwner(); // only hugo and luke ask for changes (supabase/049)
  document.querySelectorAll('#adm-req-wrap [data-st]').forEach(b => b.classList.toggle('on', b.dataset.st === reqStatus));
  const list = $('#adm-req-list');
  let rows; try { rows = await ACC.adminRequests(); } catch { list.replaceChildren(h('li', { class: 'note', text: 'Couldn’t load requests.' })); return; }
  // Needs me = still being worked on, or finished but not checked yet. A ✓ Checked tick hides it (it stays under All).
  const isOpen = r => r.status === 'waiting' || r.status === 'doing', hasTick = rows.some(r => 'checked_at' in r);
  const toCheck = r => !isOpen(r) && hasTick && !r.checked_at;
  const mine = rows.filter(r => !reqGame || r.slug === reqGame), n = mine.filter(isOpen).length, c = mine.filter(toCheck).length;
  $('#adm-req-count').textContent = [n ? `${n} in progress` : '', c ? `${c} to check` : ''].filter(Boolean).join(' · ');
  // Every group stays folded behind one line; tap to open. Which ones are open is remembered.
  const groups = [['waiting', '⏳ Waiting', mine.filter(r => r.status === 'waiting')], ['doing', '🔧 Working on it', mine.filter(r => r.status === 'doing')],
    ['done', reqStatus === 'open' ? '✓ Finished, to check' : '✓ Finished', reqStatus === 'progress' ? [] : mine.filter(r => !isOpen(r) && (reqStatus === 'all' || toCheck(r)))]];
  const items = groups.filter(g => g[2].length).map(([k, label, rs]) => {
    const det = h('details', { class: 'req-fold', 'data-fold': k }, h('summary', {}, h('b', { text: label }), h('span', { class: 'count', text: ` (${rs.length})` })), h('ul', { class: 'sub-list req-list' }, ...rs.map(reqItem)));
    det.open = reqFoldOpen.has(k);
    det.addEventListener('toggle', () => { det.open ? reqFoldOpen.add(k) : reqFoldOpen.delete(k); try { localStorage.setItem('zany.adm.reqopen', JSON.stringify([...reqFoldOpen])); } catch {} });
    return h('li', { class: 'req-fold-li' }, det);
  });
  if (!items.length) items.push(h('li', { class: 'note', text: reqStatus === 'all' ? 'No requests yet.' : 'Nothing needs you. 🎉' }));
  list.replaceChildren(...items);
  renderReqGame();
}
function reqItem(r) {
  const [cls, lab] = REQ_LABEL[r.status] || ['wait', r.status];
  const upd = async (fields, msg) => { try { await ACC.adminUpdateRequest(r.id, fields); toast(msg); renderRequests(); } catch (x) { toast('Couldn’t update: ' + (x.message || 'try again')); } };
  const isOpen = r.status === 'waiting' || r.status === 'doing';
  return h('li', { class: 'req-item' },
    h('span', { class: 'pill ' + cls, text: lab }),
    h('span', { class: 't' }, h('b', { class: 'req-game-name', text: gameName(r.slug) + ' · ' }), h('span', { class: 'req-body' + (r.body && r.body.length > 160 ? ' clip' : ''), text: r.body }), r.body && r.body.length > 160 ? h('button', { class: 'linkish req-more', type: 'button', onclick: e => { const b = e.target.previousElementSibling; const c = b.classList.toggle('clip'); e.target.textContent = c ? 'more' : 'less'; } }, 'more') : null, !/^(hugo|luke|chat)$/i.test(r.author_name || '') && isOpen ? h('span', { class: 'pill bad req-na', text: '⛔ not approved' }) : null,
      h('small', { text: `#${r.id} · asked by ${r.author_name || '—'} · ${when(r.created_at)}${r.handled_by ? ' · handled by ' + r.handled_by : ''}${r.updated_at && r.status !== 'waiting' ? (r.status === 'done' ? ' · finished ' : r.status === 'declined' ? ' · declined ' : ' · started ') + when(r.updated_at) : ''}` }),
      r.reply ? h('small', { class: 'req-reply', text: '→ ' + r.reply }) : null,
      r.checked_at ? h('small', { text: '✓ Checked ' + when(r.checked_at) }) : null),
    ...(!isOwner() ? [] : [isOpen ? h('button', { class: 'btn primary tiny', onclick: async () => { const v = await askText('What was changed? (one line)', r.reply || '', 'Mark done', true); if (v !== null) upd({ status: 'done', reply: v }, 'Marked done.'); } }, 'Mark done') : null,
    isOpen ? h('button', { class: 'btn ghost tiny', onclick: async () => { const v = await askText('Why not? (the asker will see this)', '', 'Decline', true); if (v !== null) upd({ status: 'declined', reply: v }, 'Declined.'); } }, 'Decline') : null,
    !isOpen && 'checked_at' in r && !r.checked_at ? h('button', { class: 'btn primary tiny', title: 'You tried it and it’s fine: hide it from Needs me (it stays under All)', onclick: () => upd({ checked_at: new Date().toISOString() }, 'Checked ✓ It’s under All now.') }, '✓ Checked') : null,
    !isOpen ? h('button', { class: 'btn ghost tiny', title: 'Not fixed yet: send it back to the game’s window', onclick: () => upd({ status: 'waiting' }, 'Reopened.') }, 'Reopen') : null,
    h('button', { class: 'btn ghost tiny', 'aria-label': 'Delete request', onclick: async () => { if (!(await ask(`Delete request #${r.id}? This can’t be undone.`))) return; try { await ACC.adminDeleteRequest(r.id); toast('Deleted.'); renderRequests(); } catch { toast('Couldn’t delete.'); } } }, '🗑')]));
}
async function renderReqGame() {
  const box = $('#adm-req-info'); box.hidden = !reqGame; if (!reqGame) return;
  const slug = reqGame, owners = await ACC.adminOwners().catch(() => []), own = (owners.find(o => o.slug === slug) || {}).owner;
  const ownLine = h('p', { class: 'req-owner' }, h('b', { text: 'Looked after by: ' }), h('span', { text: own || 'not set yet' }), ' ',
    !isOwner() ? null : h('button', { class: 'btn ghost tiny', onclick: async () => { const v = await askText(`Which Claude window looks after ${gameName(slug)}? Only that window should change it. (Leave empty to clear.)`, own || '', 'Save'); if (v === null && !own) return; try { await ACC.adminSetOwner(slug, v || ''); toast('Saved.'); renderReqGame(); } catch { toast('Couldn’t save.'); } } }, own ? 'Change' : 'Set'));
  const hist = h('ul', { class: 'req-commits' }, h('li', { class: 'note', text: 'Loading recent changes…' }));
  box.replaceChildren(ownLine, h('h3', { class: 'hist-h', text: 'Recent changes to this game' }), hist);
  try {
    const cs = await ACC.gameCommits(slug); if (reqGame !== slug) return;
    hist.replaceChildren(...(cs.length ? cs.map(c => h('li', {}, h('span', { class: 'mono', text: when(c.date) }), ' ', h('a', { href: c.url, target: '_blank', rel: 'noopener', text: c.msg }))) : [h('li', { class: 'note', text: 'No changes yet.' })]));
  } catch { hist.replaceChildren(h('li', { class: 'note', text: 'Couldn’t load the change history (GitHub may be busy). Try again later.' })); }
}
$('#adm-req-game').addEventListener('change', e => { reqGame = e.target.value; if (reqGame) $('#adm-req-new-game').value = reqGame; renderRequests(); });
document.querySelectorAll('#adm-req-wrap [data-st]').forEach(b => b.addEventListener('click', () => { reqStatus = b.dataset.st; renderRequests(); }));
$('#adm-req-form').addEventListener('submit', async e => {
  e.preventDefault(); const slug = $('#adm-req-new-game').value, body = $('#adm-req-text').value.trim(); if (!slug || !body) return;
  try { await ACC.adminAddRequest(slug, body); $('#adm-req-text').value = ''; toast('Request added.'); renderRequests(); } catch (x) { toast('Couldn’t add: ' + (x.message || 'try again')); }
});
$('#req-btn').addEventListener('click', async () => {
  if (!current) return; const v = await askText(`What should change in ${current.title}? It goes to the Game requests list on the Admin page.`, '', 'Send request', true);
  if (v === null) return; try { await ACC.adminAddRequest(current.slug, v); toast('Request sent. You can follow it on the Admin page.'); } catch (x) { toast('Couldn’t send: ' + (x.message || 'try again')); }
});
let dailyDays = 14;
const DCOL = ['#6d28d9', '#f97316', '#10b981', '#3b82f6', '#ec4899', '#eab308', '#14b8a6', '#ef4444', '#8b5cf6', '#84cc16', '#0ea5e9', '#f43f5e'];
/* stacked bar chart: minutes per game per day. rows = [{day:'YYYY-MM-DD', game_slug, minutes, plays, players?}] */
function dailyChart(rows, nDays) {
  const key = dt => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  const days = []; for (let i = nDays - 1; i >= 0; i--) { const dt = new Date(); dt.setDate(dt.getDate() - i); days.push(key(dt)); }
  const inRange = rows.filter(r => days.includes(String(r.day).slice(0, 10)));
  const tot = {}; inRange.forEach(r => { tot[r.game_slug] = (tot[r.game_slug] || 0) + Number(r.minutes); });
  const games = Object.keys(tot).sort((a, b) => tot[b] - tot[a]), col = s => DCOL[games.indexOf(s) % DCOL.length], name = s => bySlug(s) ? bySlug(s).title : s;
  const by = {}; inRange.forEach(r => { const k = String(r.day).slice(0, 10); (by[k] = by[k] || {})[r.game_slug] = r; });
  const dayTot = days.map(k => Object.values(by[k] || {}).reduce((a, r) => a + Number(r.minutes), 0));
  const all = dayTot.reduce((a, b) => a + b, 0);
  if (!all) return { all, chart: h('p', { class: 'note', text: 'No play time in these days.' }), legend: [] };
  const step = [5, 10, 15, 30, 60, 120, 180, 300, 600].find(s => Math.max(...dayTot) / s <= 5) || 1200, top = Math.max(step, Math.ceil(Math.max(...dayTot) / step) * step);
  const W = 900, H = 300, L = 52, B = 34, T = 18, pw = W - L - 10, ph = H - B - T, bw = pw / days.length, NS = 'http://www.w3.org/2000/svg';
  const el = (n, a, kids) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); (kids || []).forEach(c => e.append(c)); return e; };
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'daily-svg', role: 'img', 'aria-label': `Minutes played per day, last ${nDays} days` });
  for (let v = 0; v <= top; v += step) { const y = T + ph - v / top * ph; svg.append(el('line', { x1: L, x2: W - 10, y1: y, y2: y, class: 'grid' }), el('text', { x: L - 8, y: y + 4, 'text-anchor': 'end', class: 'ax' }, [document.createTextNode(v >= 60 && v % 60 === 0 ? (v / 60) + 'h' : v + 'm')])); }
  const lab = k => { const [, m, d] = k.split('-'); return `${+m}/${+d}`; }, every = days.length > 45 ? 7 : days.length > 20 ? 3 : 1;
  days.forEach((k, i) => {
    let y = T + ph; const x = L + i * bw + bw * 0.14, w = bw * 0.72, g = el('g', {});
    games.forEach(s => { const r = by[k] && by[k][s]; if (!r) return; const hgt = Number(r.minutes) / top * ph; y -= hgt;
      g.append(el('rect', { x, y, width: w, height: Math.max(hgt, 0.5), fill: col(s), rx: 2 }, [el('title', {}, [document.createTextNode(`${lab(k)} · ${name(s)}: ${Number(r.minutes)} min · ${r.plays} plays${r.players != null ? ' · ' + r.players + ' players' : ''}`)])])); });
    if (dayTot[i]) g.append(el('text', { x: x + w / 2, y: y - 5, 'text-anchor': 'middle', class: 'val' }, [document.createTextNode(Math.round(dayTot[i]))]));
    if (i % every === 0 || i === days.length - 1) g.append(el('text', { x: x + w / 2, y: H - 12, 'text-anchor': 'middle', class: 'ax' }, [document.createTextNode(lab(k))]));
    svg.append(g); });
  const chart = h('div', { class: 'pt-chart' }); chart.append(svg);
  return { all, chart, legend: games.map(s => h('li', {}, h('i', { style: `background:${col(s)}` }), h('span', { text: name(s) }), h('b', { text: `${Math.round(tot[s])} min` }))) };
}
async function renderPlayDays() {
  const box = $('#adm-daily'), leg = $('#adm-daily-legend');
  document.querySelectorAll('#adm-daily-wrap [data-days]').forEach(b => b.classList.toggle('on', +b.dataset.days === dailyDays));
  box.replaceChildren(h('p', { class: 'note', text: 'Loading…' })); leg.replaceChildren();
  let rows; try { rows = await ACC.adminDailyMinutes(dailyDays); } catch { box.replaceChildren(h('p', { class: 'note', text: 'Couldn’t load the chart.' })); return; }
  const c = dailyChart(rows, dailyDays);
  $('#adm-daily-sum').textContent = `${Math.round(c.all)} min in ${dailyDays} days`;
  box.replaceChildren(c.chart); leg.replaceChildren(...c.legend);
}
document.querySelectorAll('#adm-daily-wrap [data-days]').forEach(b => b.addEventListener('click', () => { dailyDays = +b.dataset.days; renderPlayDays(); }));
async function previewGame(g) {
  try {
    const html = await ACC.submissionText(g.file_path); tried.set(g.file_path, html);
    const fr = h('iframe', { sandbox: 'allow-scripts allow-pointer-lock', title: 'Preview: ' + g.title, class: 'pv-frame' }); fr.srcdoc = SANDBOX_SHIM + html;
    const d = h('dialog', { class: 'pv' }, h('div', { class: 'pv-bar' }, h('strong', { text: `Preview: ${g.title} — by ${g.creator_username}` }), h('button', { class: 'btn primary small', onclick: () => d.close() }, '✕ Close')), fr);
    d.addEventListener('close', () => setTimeout(() => d.remove(), 0)); document.body.append(d); d.showModal();
  } catch { toast('Couldn’t open the preview.'); }
}

/* ---------- boot ---------- */
let SITE_ALL = [], HIDDEN = new Set(); // every games.json game (Admin lists hidden ones too) and the slugs the owners hid (supabase/060)
fetch(ROOT + 'games.json', { cache: 'no-cache' }).then(r => r.json()).then(async list => {
  SITE_ALL = list.slice();
  if (ACC && ACC.hiddenGames) HIDDEN = new Set(await Promise.race([ACC.hiddenGames(), new Promise(r => setTimeout(() => r([]), 4000))]).catch(() => []));
  GAMES = list.filter(g => !HIDDEN.has(g.slug));
  return (ACC ? ACC.approvedGames().catch(() => []) : Promise.resolve([])).then(extra => {
    const nicks = extra.length && ACC.publicNicknames
      ? Promise.race([ACC.publicNicknames([...new Set(extra.map(c => c.creator_username))]), new Promise(r => setTimeout(() => r({}), 4000))]).catch(() => ({})) : Promise.resolve({});
    return nicks.then(nick => { nick = nick || {};
    for (const c of extra) GAMES.push({ slug: c.slug, title: c.title, desc: c.description || '', cats: [c.category], community: true, author: c.creator_username,
      coverUrl: ACC.publicUrl(c.cover_path), fileUrl: ACC.publicUrl(c.file_path), multiplayer: c.multiplayer, controls: [], tip: '', lang: 'English',
      version: +((/\/v(\d+)\.html$/.exec(c.file_path || '') || [])[1] || 1), added: (c.reviewed_at || c.created_at).slice(0, 10), notes: /\/v\d+\.html$/.test(c.file_path || '') ? 'New version' : 'First release', mobile: false, authorName: nick[c.creator_username] || '' });
    });
  });
}).then(() => {
  buildHero();
  const cats = TILES.map(([n, i, e]) => catTile(n, i, e));
  $('#cats-a').replaceChildren(...cats.map(c => c.cloneNode(true)));
  $('#cats-b').replaceChildren(...TILES.map(([n, i, e]) => catTile(n, i, e)));
  route();
}).catch(() => { $('#grid-all').replaceChildren(h('p', { text: 'We couldn’t load the games. Please refresh the page.' })); });
/* launch numbers: totals only. Our own devices are not counted: automated test browsers,
   any browser where an admin or a family account (hugo, luke) has signed in, or one switched off in Admin. */
const OUR_ACCOUNTS = ['hugo', 'luke'];
// Robots (search engines, link previews, scanners that visit every new https site) are not people:
// they say so in their browser name, or run on servers set to UTC / no real time zone.
function looksLikeBot() {
  const ua = navigator.userAgent || '';
  if (/bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|embedly|scan|python|curl|wget/i.test(ua)) return true;
  let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch {}
  return !tz || tz === 'UTC' || tz.startsWith('Etc/');
}
function notCounted() {
  try {
    if (navigator.webdriver || looksLikeBot()) return true;
    const p = signedIn() && ACC.profile;
    if (p && (p.is_admin || OUR_ACCOUNTS.includes(p.username))) localStorage.setItem('zc.ours', '1');
    return localStorage.getItem('zc.ours') === '1';
  } catch { return true; }
}
function countIt(kind, slug) {
  if (!ACC || typeof ACC.logCount !== 'function' || notCounted()) return;
  if (kind === 'open') { const k = 'zc.open.' + slug, d = new Date().toISOString().slice(0, 10); try { if (localStorage.getItem(k) === d) return; localStorage.setItem(k, d); } catch { return; } }
  ACC.logCount(kind, slug).catch(() => {});
}
/* send a game to a friend: the phone's share sheet, or copy the link */
/* ---------- Today's challenge: one game a day for everyone, today's best scores, and a 🔥 streak ---------- */
// The game changes at midnight (player's own time). Playing it keeps the streak going (saved on this device).
// Inside, it counts after 1 minute of play so a quick tap-and-leave doesn't count; the page doesn't mention the minute.
const dayNum = (d = new Date()) => Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
const dailyGame = () => { const l = MAIN().filter(g => !g.soon && !g.community); return l.length ? l[dayNum() % l.length] : null; };
const streakKey = () => 'zc.streak.' + ((signedIn() && ACC.profile && ACC.profile.username) || 'guest');
function streak() {
  const t0 = dayNum();
  if (signedIn() && PROG && PROG.streak) { const k = PROG.streak; return { n: k.last_day === t0 || k.last_day === t0 - 1 ? +k.n || 0 : 0, today: k.last_day === t0 }; }
  try { const s = JSON.parse(localStorage.getItem(streakKey()) || '{}'); const t = dayNum(); return { n: s.d === t || s.d === t - 1 ? +s.n || 0 : 0, today: s.d === t }; } catch { return { n: 0, today: false }; } }
function markStreak() {
  const t = dayNum(), s = streak(); if (s.today) return;
  try { localStorage.setItem(streakKey(), JSON.stringify({ d: t, n: s.n + 1 })); } catch {}
  toast(`🔥 Today's challenge done! Streak: ${s.n + 1} day${s.n + 1 === 1 ? '' : 's'}`);
  if (signedIn() && ACC.streakMark) ACC.streakMark(t).then(r => { if (r && PROG) PROG.streak = r; renderLevel(); newBadges(); }).catch(() => {});
  if (!$('#v-home').hidden) renderDaily();
}
let dailyWatch = null;
function watchDaily(g) {  // called when a game starts: 60 s of play on today's game = streak
  clearTimeout(dailyWatch); const d = dailyGame(); if (!d || !g || g.slug !== d.slug || streak().today) return;
  let secs = 0; const step = () => { if (!playing || current !== g) return; if (!document.hidden) secs += 5; if (secs >= 60) markStreak(); else dailyWatch = setTimeout(step, 5000); };
  dailyWatch = setTimeout(step, 5000);
}
async function renderDaily() {
  const box = $('#daily'), g = dailyGame(); if (!box) return; box.hidden = !g; if (!g) return;
  const s = streak(), unit = CHALLENGE[g.slug];
  const tomorrow = MAIN().filter(x => !x.soon && !x.community), next = tomorrow.length ? tomorrow[(dayNum() + 1) % tomorrow.length] : null;
  const board = h('ol', { class: 'daily-board' });
  box.replaceChildren(...[
    h('a', { class: 'daily-art', href: '#/game/' + g.slug }, h('img', { src: ROOT + (g.cover || ''), alt: '' })),
    h('div', { class: 'daily-copy' },
      h('p', { class: 'daily-kick', text: '🔥 Today’s challenge' }),
      h('h2', { id: 'daily-h', text: g.title }),
      h('p', { class: 'daily-sub', text: s.today ? `Done for today! Your streak: ${s.n} day${s.n === 1 ? '' : 's'} 🔥` : s.n ? `Play it today to keep your ${s.n}-day streak 🔥` : 'Play it today to start a streak 🔥' }),
      h('a', { class: 'btn primary', href: '#/game/' + g.slug }, s.today ? '▶ Play again' : '▶ Play today’s game'),
      next ? h('p', { class: 'daily-next', text: `Tomorrow: ${next.title}` }) : null),
    unit ? h('div', { class: 'daily-top' }, h('p', { class: 'daily-kick', text: '🏆 Today’s best' }), board) : null].filter(Boolean)); // replaceChildren would print a null as the word "null"
  if (!unit) return;
  board.replaceChildren(h('li', { class: 'muted', text: 'Loading…' }));
  let rows = []; try { rows = await ACC.kvList(g.slug, 'rank', 500); } catch {}
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const top = rows.map(r => r.data || {}).filter(d => +d.t >= +start && +d.s > 0 && d.nick).sort((a, b) => b.s - a.s).slice(0, 5);
  board.replaceChildren(...(top.length ? top.map((d, i) => h('li', {}, h('span', { text: ['🥇', '🥈', '🥉', '4', '5'][i] }), h('b', { text: d.nick }), h('span', { text: `${d.s} ${unit}` })))
    : [h('li', { class: 'muted', text: 'No scores yet today. Be the first!' })]));
}
/* ---------- "Beat my score!" challenge links ---------- */
// Games that keep the player's best as a number (data.s) on their leaderboard row. The site reads it, so the games
// themselves don't change. A link looks like #/game/tower-stack?beat=12&by=Nick (a nickname, never a sign-in ID).
const CHALLENGE = { 'tower-stack': 'floors', 'merge-2048': 'points', 'five-cuts': 'points', 'event-horizon': 'points' };
let chal = null, chalTimer = null;
function readChallenge(path, qs) {
  const m = path.match(/^game\/([a-z0-9-]+)$/); if (!m || !qs) return;
  const p = new URLSearchParams(qs), beat = Math.floor(+p.get('beat'));
  if (CHALLENGE[m[1]] && beat > 0 && beat < 1e9) chal = { slug: m[1], beat, by: String(p.get('by') || 'A friend').replace(/[<>]/g, '').slice(0, 24) || 'A friend', won: false };
}
async function myBest(slug) {
  if (!signedIn() || !ACC.profile) return null;
  try { const d = await ACC.kvGet(slug, 'rank', ACC.profile.username); return d && +d.s > 0 ? +d.s : null; } catch { return null; }
}
function chalBand() {
  let b = $('#chal-band');
  if (!b) { b = h('div', { id: 'chal-band', class: 'chal-band', role: 'status' }); $('#stage').before(b); }
  return b;
}
async function showChallenge() {
  const g = current; $('#chal-btn').hidden = !(g && CHALLENGE[g.slug]);
  clearInterval(chalTimer); const old = $('#chal-band');
  if (!g || !chal || chal.slug !== g.slug) { if (old) old.remove(); return; }
  const unit = CHALLENGE[g.slug], b = chalBand();
  const draw = best => {
    if (chal.won || (best != null && best > chal.beat)) {
      chal.won = true; clearInterval(chalTimer);
      b.className = 'chal-band won';
      b.replaceChildren(h('span', { text: `🎉 You beat ${chal.by}! Your best: ${best} ${unit}.` }), h('button', { class: 'btn primary small', onclick: sendChallenge }, '🏆 Send your score back'));
    } else {
      b.className = 'chal-band';
      b.replaceChildren(h('span', {}, '🏆 ', h('b', { text: chal.by }), ` scored ${chal.beat} ${unit}. Can you beat it?`),
        h('small', { text: signedIn() ? (best != null ? `Your best so far: ${best}` : 'Play and see!') : 'Sign in to save your score and see if you won.' }));
    }
  };
  draw(await myBest(g.slug));
  if (!chal.won) chalTimer = setInterval(async () => { if (current !== g || !chal) return clearInterval(chalTimer); if (signedIn()) draw(await myBest(g.slug)); }, 10000);
}
// Share or copy a message, and make it obvious what happened: phones use their own share sheet; computers copy,
// the button reads "✓ Copied!" for a moment and a window shows exactly what was copied (with Copy again).
async function shareOrCopy(btn, title, msg, note) {
  const phone = matchMedia('(pointer: coarse)').matches;
  if (phone && navigator.share) { try { await navigator.share({ title, text: msg }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  let ok = true; try { await navigator.clipboard.writeText(msg); } catch { ok = false; }
  if (btn) { const old = btn.innerHTML; btn.innerHTML = ok ? '✓ Copied!' : '📋 Copy it below'; btn.classList.add('copied'); clearTimeout(btn._ct); btn._ct = setTimeout(() => { btn.innerHTML = old; btn.classList.remove('copied'); }, 2500); }
  const box = h('textarea', { class: 'copy-box', readonly: true, rows: 3 }); box.value = msg;
  const d = h('dialog', { class: 'confirm copy-dlg' },
    h('p', {}, h('b', { text: ok ? '✓ Copied!' : 'Copy this message' })),
    h('p', { class: 'note', text: ok ? note : 'Select the text below and copy it, then paste it to your friend.' }),
    box,
    h('div', { class: 'si-actions' },
      h('button', { class: 'btn ghost', onclick: async () => { try { await navigator.clipboard.writeText(msg); toast('Copied again!'); } catch { box.select(); } } }, 'Copy again'),
      h('button', { class: 'btn primary', onclick: () => d.close() }, 'Done')));
  d.addEventListener('close', () => setTimeout(() => d.remove(), 0)); document.body.append(d); d.showModal();
  if (!ok) { box.focus(); box.select(); }
}
async function sendChallenge(ev) {
  const btn = ev && ev.currentTarget && ev.currentTarget.tagName === 'BUTTON' ? ev.currentTarget : null;
  const g = current; if (!g || !CHALLENGE[g.slug]) return;
  if (!signedIn()) { infoDialog('Sign in first', 'Sign in and play to set a score your friends can try to beat.'); return; }
  if (ACC.profile && ACC.profile.approved === false) { infoDialog(isTeenWait() ? 'Confirm your email first' : 'Ask your parent first', isTeenWait() ? 'Scores are saved after you confirm your email (My Games). Then you can challenge friends.' : 'Scores are saved after your parent says OK. Then you can challenge friends.'); return; }
  const best = await myBest(g.slug);
  if (best == null) { infoDialog('No score yet', `Play ${g.title} first to set your best score. Then challenge a friend to beat it!`); return; }
  countIt('share', g.slug);
  const nick = (ACC.profile && ACC.profile.nickname) || 'A friend', unit = CHALLENGE[g.slug];
  const url = `${location.origin}${location.pathname}#/game/${g.slug}?beat=${best}&by=${encodeURIComponent(nick)}`;
  const text = `I got ${best} ${unit} in ${g.title} on Zanycade. Can you beat me? 🏆`;
  await shareOrCopy(btn, g.title, `${text}\n${url}`, 'Paste it in a message to your friend (text, chat or email). When they open the link, they see your score to beat.');
}
$('#chal-btn').addEventListener('click', sendChallenge);
// While a game with a number score is played: when the player's best goes up, a small button offers "Challenge a friend".
let bestWatch = null;
async function watchBest(g) {
  clearInterval(bestWatch); const old = $('#best-pop'); if (old) old.remove();
  if (!g || !CHALLENGE[g.slug] || !signedIn() || (ACC.profile && ACC.profile.approved === false)) return;
  let base = await myBest(g.slug);
  bestWatch = setInterval(async () => {
    if (!playing || current !== g) { clearInterval(bestWatch); return; }
    const b = await myBest(g.slug);
    if (b != null && (base == null || b > base)) {
      base = b; const pop = $('#best-pop') || h('button', { id: 'best-pop', class: 'best-pop', type: 'button', onclick: () => { pop.remove(); sendChallenge(); } });
      pop.textContent = `🏆 New best: ${b} ${CHALLENGE[g.slug]}! Challenge a friend`;
      if (!pop.isConnected) $('#stage').append(pop);
      clearTimeout(pop._t); pop._t = setTimeout(() => pop.remove(), 20000);
    }
  }, 15000);
}
document.querySelectorAll('.js-share').forEach(btn => btn.addEventListener('click', async () => {
  if (!current) return;
  countIt('share', current.slug);
  const url = location.origin + location.pathname + '#/game/' + current.slug, text = `Play ${current.title} with me on Zanycade!`;
  await shareOrCopy(btn, current.title, `${text}\n${url}`, 'Paste it in a message to your friend (text, chat or email).');
}));

/* launch reactions: count this browser once a day, and ask once about the new name */
(() => {
  if (!ACC || typeof ACC.logVisit !== 'function') return;
  const today = new Date().toISOString().slice(0, 10), get = k => { try { return localStorage.getItem(k); } catch { return '1'; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch {}
  if (get('zc.visit') !== today) setTimeout(() => { if (!notCounted()) ACC.logVisit(tz).then(() => put('zc.visit', today)).catch(() => {}); }, 2500);
  const poll = $('#name-poll');
  // The new-name poll is closed (11/28): it no longer shows. Votes already given stay in Admin.
  $('#poll-btns') && $('#poll-btns').addEventListener('click', async e => {
    const b = e.target.closest('button[data-v]'); if (!b) return;
    poll.querySelectorAll('button').forEach(x => (x.disabled = true));
    try { await ACC.voteName(b.dataset.v); put('zc.poll', b.dataset.v); poll.replaceChildren(h('p', { text: 'Thanks for telling us! 🎉' })); setTimeout(() => (poll.hidden = true), 2500); }
    catch { poll.querySelectorAll('button').forEach(x => (x.disabled = false)); toast('Couldn’t send that. Try again in a moment.'); }
  });
})();
})();
