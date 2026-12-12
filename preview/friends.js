// Zanycade friends and chat (supabase/054_friends.sql).
// Until 054 is run on the server, Account.friendsStatus() is null and everything here stays hidden.
// Players only ever see nicknames. The server filters every chat message; the filter here only shows it early.
(() => {
'use strict';
const ACC = window.Account;
const Z = () => window.ZC;
let ST = null, lastUnread = null, tab = 'all', LIST = [], chatWith = null, chatTimer = null, pollTimer = null, lastKey = '', searchT = null;

/* ---------- the same filter the server uses (a preview: the server's copy is what counts) ---------- */
const HIDE = '[hidden for safety]';
const rot13 = w => w.replace(/[a-z]/g, c => String.fromCharCode((c.charCodeAt(0) - 84) % 26 + 97));
const LEET = { a: '[a@4]', b: '[b8]', c: '[ck(]', e: '[e3]', g: '[g9]', i: '[i1!|]', l: '[l1|]', o: '[o0]', s: '[s5$z]', t: '[t7+]', u: '[uv]' };
const leet = w => [...w].map((ch, i) => (i ? '[._*~-]?' : '') + (LEET[ch] || ch) + '+').join('');
const ANY = ['shpx', 'fuvg', 'ovgpu', 'avttre', 'avttn', 'snttbg', 'juber', 'zbgureshpx', 'nffubyr', 'qhzonff', 'wnpxnff', 'tbqqnza', 'ohyyfuvg', 'qbhpuront'];
const WHOLE = ['phag', 'nff', 'qvpx', 'pbpx', 'chffl', 'fyhg', 'qnza', 'cvff', 'jnaxre', 'gjng', 'cevpx', 'ergneq', 'snt', 'qbhpur', 'obyybpxf', 'uryy', 'fgsh', 'jgs', 'xlf', 'ubr'];
const KO = ['씨발', '씨빨', '씨바', '씨팔', '시팔', '씹', 'ㅅㅂ', 'ㅆㅂ', 'ㅂㅅ', '병신', '븅신', '빙신', '개새', '좆', '존나', '졸라', '지랄', 'ㅈㄹ', '미친놈', '미친년', '엠창', '니애미', '느금', '닥쳐', '꺼져'];
let SW = null, PI = null;
try { // lookbehind needs a newer browser; without it the preview is skipped and the server still filters
  SW = [...ANY.map(w => new RegExp(leet(rot13(w)), 'gi')),
    ...WHOLE.map(w => new RegExp('(?<![a-z0-9])' + leet(rot13(w)) + '(s|es|ed|er|ers|ing|in|y|ie|ies|head|hole|face)?(?![a-z0-9])', 'gi')),
    ...KO.map(w => new RegExp([...w].join('[\\s._*~-]?'), 'g')), /시[\s._*~-]?발(?!점)/g];
  PI = [
    [/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi, HIDE], [/(https?:\/\/|www\.)\S+/gi, HIDE],
    [/(?<![a-z0-9@])[a-z0-9-]+(\.[a-z0-9-]+)*\.(com|net|org|io|gg|kr|co|me|tv|xyz|app|dev|ly|us|uk|info|link|gl|be)(?![a-z0-9])(\/\S*)?/gi, HIDE],
    [/(?<![0-9])\+?[0-9](?:[\s().-]?[0-9]){6,}(?![0-9])/g, HIDE],
    [/[0-9]{1,6}\s+(?:[a-z]+\s+){0,3}(street|st|avenue|ave|road|rd|lane|ln|drive|dr|boulevard|blvd|court|ct|way|place|pl|circle|cir|highway|hwy|apt|apartment)\.?(?![a-z])/gi, HIDE],
    [/[가-힣]+(로|길)\s*[0-9]+(-[0-9]+)?/g, HIDE], [/[0-9]+\s*(동|호|번지)(?![가-힣])/g, HIDE],
    [/how\s+old\s+(are|r)\s+(you|u|ya)/gi, HIDE], [/where\s+(do\s+|d\s+)?(you|u|ya)\s+live/gi, HIDE],
    [/(what|which|wat|wut)\s+(school|grade|city|town|state|country)/gi, HIDE],
    [/(what|wat|wut)('?s|\s+is)?\s+(ur|your|yo)\s+(age|address|phone|number|school|real\s+name|last\s+name|full\s+name|password|snap\w*|insta\w*|discord|email|mail)/gi, HIDE],
    [/(my|ur|your|yo)\s+(phone|number|address|password|snap\w*|insta\w*|discord|tiktok|whatsapp|kik|telegram|email|e-mail|school|real\s+name|last\s+name)/gi, HIDE],
    [/(add|follow|dm|message)\s+me\s+on\s+\w+/gi, HIDE],
    [/(?<![a-z])(snapchat|snap|instagram|insta|discord|tiktok|whatsapp|kik|telegram|facetime)(?![a-z])/gi, HIDE],
    [/meet\s+(me\s+|up\s+)?(irl|in\s+real\s+life|in\s+person|at\s+the|after\s+school)/gi, HIDE],
    [/kill\s+(your|ur|yo)\s*self/gi, '***'],
    [/몇\s*살|어디\s*살|(무슨|어느|어디)\s*학교|전화\s*번호|폰\s*번호|핸드폰|번호\s*(줘|알려)|주소|비밀\s*번호|비번|카톡|카카오톡|인스타|디코|디스코드|틱톡|실제로\s*만나|만나자|진짜\s*이름|본명/g, HIDE],
  ];
} catch { SW = PI = null; }
const swears = t => SW ? SW.reduce((s, re) => s.replace(re, '***'), t) : t;
function filter(text) {
  let t = String(text || '');
  if (!SW) return t;
  for (const m of [...t.matchAll(/(?<![a-z0-9])((?:[a-z0-9@$!|+]\s){2,}[a-z0-9@$!|+])(?![a-z0-9])/gi)]) {
    const j = m[1].replace(/\s/g, ''); if (swears(j) !== j) t = t.replace(m[1], '***');
  }
  for (const [re, to] of PI) t = t.replace(re, to);
  return swears(t);
}

/* ---------- status, badge, polling ---------- */
const signed = () => !!(ACC && ACC.signedIn);
async function refresh() {
  if (!signed()) ST = null;
  else { try { ST = await ACC.friendsStatus(); } catch { /* keep the last one */ } }
  const on = !!ST, n = on ? (+ST.requests || 0) + (+ST.unread || 0) : 0;
  const un = on ? +ST.unread || 0 : null;
  if (un && lastUnread !== null && un > lastUnread && !location.hash.startsWith('#/friends')) Z().toast('💬 New message! Open 👥 Friends → Chats to read it.');
  lastUnread = un;
  const nav = document.getElementById('nav-friends'), menu = document.getElementById('menu-friends'), b = document.getElementById('fr-badge');
  if (nav) nav.hidden = !on; if (menu) menu.hidden = !on;
  if (b) { b.hidden = !n; b.textContent = n > 99 ? '99+' : String(n); }
  return ST;
}
function startPoll() { clearInterval(pollTimer); pollTimer = setInterval(() => { if (!document.hidden && signed()) refresh().then(() => { if (isOpen() && !chatWith) draw(); }); }, 30000); }
const isOpen = () => { const v = document.getElementById('v-friends'); return v && !v.hidden; };

/* ---------- page ---------- */
const WHY = {
  parent_off: ['👪 Friends and chat are off', 'A parent can turn them on. On a grown-up’s phone or computer: My Games → Your account → Friends & chat, or the link in the parent email.', true],
  waiting: ['👪 Ask a parent first', 'Friends and chat open after your parent approves your account.', true],
  paused: ['⏸️ Your account is paused', 'Friends and chat are off while your account is paused.', false],
  site_off: ['🌙 Friends and chat are resting', 'They are turned off for everyone for now. Your friends are still saved. Check back later!', false],
  admin_off: ['🌙 Friends and chat are off for now', 'They are turned off on your account for now. You can still play every game.', false],
};
const chatOff = () => ST && (ST.chat_on === false || ST.chat_paused);
const chatOffText = () => ST && ST.chat_on === false ? '🌙 Chat is resting for everyone right now. You can still read old messages.' : '⏸️ Chat is paused on your account for now. You can still see your friends.';
const when = t => {
  if (!t) return ''; const d = new Date(t), now = new Date();
  return d.toDateString() === now.toDateString() ? d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};
function empty(title, text, ...btns) {
  const { h } = Z();
  return h('div', { class: 'empty' }, h('div', {}, h('h2', { text: title }), h('p', { text }), ...btns));
}
async function open(arg) {
  const { $ } = Z();
  stopChat();
  await refresh();
  const m = /^chat\/(.+)$/.exec(arg || '');
  if (m && ST && ST.why === 'ok') return openChat(m[1]);
  if (['all', 'chats', 'requests', 'find', 'blocked'].includes(arg)) tab = arg;
  $('#fr-title').textContent = 'Friends';
  draw();
}
async function draw() {
  const { h, $, openSignIn } = Z(), body = $('#fr-body');
  $('#fr-count').textContent = '';
  if (!signed()) return body.replaceChildren(empty('Sign in to add friends', 'Friends and chat need a free account.', h('button', { class: 'btn primary', onclick: () => openSignIn(false) }, 'Sign in')));
  if (!ST) return body.replaceChildren(empty('Friends are coming soon', 'Check back a little later.'));
  if (ST.why !== 'ok') {
    const [t, x, parent] = WHY[ST.why] || ['Friends are not open yet', 'Try again later.', false];
    return body.replaceChildren(empty(t, x, parent ? h('a', { class: 'btn primary', href: '#/my' }, 'Go to My Games') : null));
  }
  try { LIST = await ACC.friendsList(); } catch { return body.replaceChildren(h('p', { class: 'note', text: 'Couldn’t load your friends. Try again.' })); }
  const friends = LIST.filter(f => f.status === 'friends'), inc = LIST.filter(f => f.status === 'pending' && f.incoming), out = LIST.filter(f => f.status === 'pending' && !f.incoming);
  $('#fr-count').textContent = `${friends.length} friend${friends.length === 1 ? '' : 's'}`;
  const tabBtn = (k, label, n) => h('button', { class: 'fr-tab' + (tab === k ? ' on' : ''), role: 'tab', 'aria-selected': String(tab === k), onclick: () => { tab = k; draw(); } }, label, n ? h('b', { class: 'fr-badge', text: String(n) }) : null);
  const unread = friends.reduce((a, f) => a + (+f.unread || 0), 0);
  const tabs = h('div', { class: 'fr-tabs', role: 'tablist' }, tabBtn('all', 'Friends'), tabBtn('chats', '💬 Chats', unread), tabBtn('requests', 'Requests', inc.length), tabBtn('find', '🔍 Find'), tabBtn('blocked', 'Blocked'));
  const note = chatOff() ? h('p', { class: 'fr-warn', text: chatOffText() }) : null;
  let panel;
  if (tab === 'chats') {
    const talked = friends.filter(f => f.last_at || +f.unread);
    panel = friends.length ? h('div', {},
      h('p', { class: 'note', text: 'Tap a friend to open your chat.' }),
      h('ul', { class: 'fr-list fr-chats' }, ...[...talked, ...friends.filter(f => !talked.includes(f))].map(f => h('li', {},
        h('a', { class: 'fr-chat-row', href: '#/friends/chat/' + f.id },
          h('span', { class: 'fr-nick', text: '💬 ' + f.nickname }),
          h('small', { class: 'note', text: f.last_at ? 'last message ' + when(f.last_at) : 'no messages yet · say hi!' }),
          +f.unread ? h('b', { class: 'fr-badge', text: String(f.unread), title: 'new messages' }) : null)))))
      : empty('No chats yet', 'You can chat with friends. Find a player by nickname, send a friend request, and chat once they accept.', h('button', { class: 'btn primary', onclick: () => { tab = 'find'; draw(); } }, '🔍 Find friends'));
  }
  else if (tab === 'all') panel = friends.length ? h('ul', { class: 'fr-list' }, ...friends.map(friendRow)) : empty('No friends yet', 'Find a player by their nickname and send a friend request.', h('button', { class: 'btn primary', onclick: () => { tab = 'find'; draw(); } }, '🔍 Find friends'));
  else if (tab === 'requests') panel = h('div', {},
    h('h3', { class: 'fr-h', text: 'Asked to be your friend' }),
    inc.length ? h('ul', { class: 'fr-list' }, ...inc.map(f => h('li', {}, h('span', { class: 'fr-nick', text: f.nickname }),
      h('button', { class: 'btn primary tiny', onclick: () => answer(f, true) }, 'Accept'),
      h('button', { class: 'btn ghost tiny', onclick: () => answer(f, false) }, 'Decline'),
      h('button', { class: 'btn ghost tiny', onclick: () => block(f) }, 'Block')))) : h('p', { class: 'note', text: 'No requests right now.' }),
    h('h3', { class: 'fr-h', text: 'Requests you sent' }),
    out.length ? h('ul', { class: 'fr-list' }, ...out.map(f => h('li', {}, h('span', { class: 'fr-nick', text: f.nickname }), h('span', { class: 'pill', text: 'Request sent' }),
      h('button', { class: 'btn ghost tiny', onclick: () => cancel(f) }, 'Cancel')))) : h('p', { class: 'note', text: 'None waiting.' }));
  else if (tab === 'find') panel = findPanel();
  else panel = await blockedPanel();
  body.replaceChildren(tabs, note || '', panel);
  if (tab === 'find') { const i = body.querySelector('#fr-q'); if (i) i.focus(); }
}
function friendRow(f) {
  const { h } = Z();
  return h('li', {},
    h('a', { class: 'fr-nick', href: '#/friends/chat/' + f.id }, f.nickname, +f.unread ? h('b', { class: 'fr-badge', text: String(f.unread), title: 'new messages' }) : null),
    h('small', { class: 'note', text: f.last_at ? 'last chat ' + when(f.last_at) : 'friends since ' + when(f.since) }),
    h('a', { class: 'btn primary tiny', href: '#/friends/chat/' + f.id }, '💬 Chat'),
    h('details', { class: 'fr-more' }, h('summary', { class: 'btn ghost tiny' }, '⋯'), h('div', {},
      h('button', { class: 'btn ghost tiny', onclick: () => unfriend(f) }, 'Remove friend'),
      h('button', { class: 'btn ghost tiny', onclick: () => block(f) }, 'Block'),
      h('button', { class: 'btn ghost tiny', onclick: () => report(f) }, 'Report'))));
}
function findPanel() {
  const { h } = Z();
  const res = h('ul', { class: 'fr-list', id: 'fr-res' });
  const inp = h('input', { id: 'fr-q', type: 'search', class: 'ask-input', maxlength: '30', placeholder: 'Type a nickname (2 letters or more)', 'aria-label': 'Search players by nickname', autocomplete: 'off' });
  const go = async () => {
    const v = inp.value.trim();
    if (v.length < 2) { res.replaceChildren(); return; }
    let rows; try { rows = await ACC.friendsSearch(v); } catch { res.replaceChildren(h('li', { class: 'note', text: 'Couldn’t search. Try again.' })); return; }
    if (inp.value.trim() !== v) return;
    res.replaceChildren(...(rows.length ? rows.map(searchRow) : [h('li', { class: 'note', text: 'No player with that nickname.' })]));
  };
  inp.addEventListener('input', () => { clearTimeout(searchT); searchT = setTimeout(go, 350); });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { clearTimeout(searchT); go(); } });
  return h('div', {}, h('p', { class: 'note', text: 'Find players by nickname. They need to accept before you are friends.' }), inp, res);
}
function searchRow(r) {
  const { h } = Z();
  const btn = r.rel === 'friends' ? h('span', { class: 'pill ok', text: 'Friends ✓' })
    : r.rel === 'sent' ? h('span', { class: 'pill', text: 'Request sent' })
    : r.rel === 'incoming' ? h('button', { class: 'btn primary tiny', onclick: () => answer(r, true) }, 'Accept')
    : h('button', { class: 'btn primary tiny', onclick: e => addFriend(r, e.currentTarget) }, '➕ Add Friend');
  return h('li', {}, h('span', { class: 'fr-nick', text: r.nickname }), btn);
}
async function blockedPanel() {
  const { h } = Z();
  let rows; try { rows = await ACC.blocksList(); } catch { rows = []; }
  return h('div', {}, h('p', { class: 'note', text: 'Blocked players can’t find you, send you requests or chat with you.' }),
    rows.length ? h('ul', { class: 'fr-list' }, ...rows.map(b => h('li', {}, h('span', { class: 'fr-nick', text: b.nickname }), h('span', { class: 'pill bad', text: 'Blocked' }),
      h('button', { class: 'btn ghost tiny', onclick: async () => { try { await ACC.userBlock(b.id, false); Z().toast(`${b.nickname} is unblocked.`); } catch { Z().toast('Couldn’t change it. Try again.'); } draw(); } }, 'Unblock')))) : h('p', { class: 'note', text: 'You haven’t blocked anyone.' }));
}

/* ---------- actions ---------- */
const SAY = {
  sent: 'Friend request sent!', accepted: 'You are friends now! 🎉', already: 'You are already friends.', blocked: 'You can’t add this player.',
  them_off: 'This player can’t add friends right now.', too_many: 'That’s a lot of requests. Try again tomorrow.', self: 'That’s you!',
  parent_off: 'Ask a parent to turn on friends first.', waiting: 'Ask a parent to approve your account first.', paused: 'Your account is paused.',
  declined: 'Request declined.', gone: 'That request isn’t there any more.',
  site_off: 'Friends are resting for everyone right now.', admin_off: 'Friends are off on your account for now.',
};
async function addFriend(r, btn) {
  if (btn) btn.disabled = true;
  let x; try { x = await ACC.friendRequest(r.id); } catch { x = null; }
  Z().toast(SAY[x] || 'Couldn’t send. Try again.');
  if (btn && (x === 'sent' || x === 'accepted')) btn.replaceWith(Z().h('span', { class: 'pill' + (x === 'accepted' ? ' ok' : ''), text: x === 'accepted' ? 'Friends ✓' : 'Request sent' }));
  else if (btn) btn.disabled = false;
  refresh();
}
async function answer(f, yes) {
  let x; try { x = await ACC.friendAnswer(f.id, yes); } catch { x = null; }
  Z().toast(SAY[x] || 'Couldn’t do that. Try again.'); await refresh(); draw();
}
async function cancel(f) {
  try { await ACC.friendRemove(f.id); Z().toast('Request cancelled.'); } catch { Z().toast('Couldn’t cancel. Try again.'); } draw();
}
async function unfriend(f) {
  if (!(await Z().ask(`Remove ${f.nickname} from your friends? Your chat with them will close.`, 'Remove'))) return;
  try { await ACC.friendRemove(f.id); Z().toast(`${f.nickname} is no longer your friend.`); } catch { Z().toast('Couldn’t remove. Try again.'); }
  location.hash = '#/friends'; draw();
}
async function block(f) {
  if (!(await Z().ask(`Block ${f.nickname}? You won’t be friends any more, and they can’t find you, send requests or chat with you. You can unblock later.`, 'Block'))) return;
  try { await ACC.userBlock(f.id, true); Z().toast(`${f.nickname} is blocked.`); } catch { Z().toast('Couldn’t block. Try again.'); }
  await refresh(); if (location.hash.startsWith('#/friends/chat/')) location.hash = '#/friends'; else draw();
}
async function report(f, msg) {
  const why = await Z().askText(`Report ${f.nickname}${msg ? ' for this message' : ''}? Tell us what happened. A grown-up on our team will read it.`, '', 'Send report', true);
  if (why === null) return;
  let x; try { x = await ACC.userReport(f.id, why.slice(0, 300), msg ? msg.id : null); } catch { x = null; }
  Z().toast(x === 'ok' ? 'Thanks. Your report was sent. You can also block this player.' : x === 'too_many' ? 'You sent a lot of reports today. Try again tomorrow.' : 'Couldn’t send. Try again.');
}

/* ---------- chat ---------- */
const CHAT_WHY = {
  chat_paused: 'Chat is paused on your account for now.', not_friends: 'You can only chat with friends.', them_off: 'Your friend can’t chat right now.',
  empty: 'Type a message first.', too_long: 'That’s too long. Keep it under 200 letters.', slow_down: 'Slow down a little! Wait a minute, then send again.',
  parent_off: 'Ask a parent to turn on friends and chat first.', waiting: 'Ask a parent to approve your account first.', paused: 'Your account is paused.',
  chat_site_off: 'Chat is resting for everyone right now.', site_off: 'Friends and chat are resting for everyone right now.', admin_off: 'Chat is off on your account for now.',
};
function stopChat() { clearInterval(chatTimer); chatTimer = null; chatWith = null; lastKey = ''; }
async function openChat(id) {
  const { h, $ } = Z();
  if (!LIST.length) { try { LIST = await ACC.friendsList(); } catch {} }
  const f = LIST.find(x => x.id === id && x.status === 'friends');
  if (!f) { tab = 'chats'; location.hash = '#/friends'; return; }
  chatWith = f;
  $('#fr-title').textContent = '💬 ' + f.nickname; $('#fr-count').textContent = '';
  const log = h('div', { class: 'fr-log', id: 'fr-log', 'aria-live': 'polite' }, h('p', { class: 'note', text: 'Loading…' }));
  const inp = h('input', { id: 'fr-msg', class: 'ask-input', maxlength: '200', placeholder: chatOff() ? (ST.chat_on === false ? 'Chat is resting for now' : 'Chat is paused') : 'Say something nice…', 'aria-label': 'Message to ' + f.nickname, autocomplete: 'off', disabled: !!chatOff() });
  const cnt = h('small', { class: 'note', id: 'fr-cnt', text: '0 / 200' }), prev = h('p', { class: 'fr-prev', id: 'fr-prev', hidden: true });
  const send = h('button', { class: 'btn primary', id: 'fr-send', disabled: !!chatOff() }, 'Send');
  inp.addEventListener('input', () => {
    cnt.textContent = `${inp.value.length} / 200`;
    const c = filter(inp.value); prev.hidden = c === inp.value; prev.textContent = 'Others will see: ' + c;
  });
  const doSend = async () => {
    const v = inp.value.trim(); if (!v) return;
    send.disabled = true;
    let r; try { r = await ACC.chatSend(f.id, v); } catch { r = null; }
    send.disabled = false;
    if (!r) return Z().toast('Couldn’t send. Try again.');
    if (!r.ok) return Z().toast(CHAT_WHY[r.why] || 'Couldn’t send.');
    inp.value = ''; cnt.textContent = '0 / 200'; prev.hidden = true;
    if (r.filtered) Z().toast('Some words were hidden for safety.');
    loadChat(true); inp.focus();
  };
  send.addEventListener('click', doSend);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); doSend(); } });
  $('#fr-body').replaceChildren(
    h('div', { class: 'fr-chat-head' }, h('a', { class: 'btn ghost tiny', href: '#/friends/chats' }, '← All chats'),
      h('span', { class: 'note', text: 'Be kind. Never share your real name, school, address, phone or other apps.' }),
      h('button', { class: 'btn ghost tiny', onclick: () => block(f) }, 'Block'), h('button', { class: 'btn ghost tiny', onclick: () => report(f) }, 'Report')),
    chatOff() ? h('p', { class: 'fr-warn', text: chatOffText() }) : '',
    log, h('div', { class: 'fr-compose' }, inp, send), h('div', { class: 'fr-under' }, prev, cnt));
  await loadChat(true);
  chatTimer = setInterval(() => { if (!document.hidden && chatWith === f) loadChat(false); }, 4000);
  inp.focus();
}
async function loadChat(force) {
  const f = chatWith; if (!f) return;
  const { h } = Z(), log = document.getElementById('fr-log'); if (!log) return;
  let rows; try { rows = await ACC.chatHistory(f.id); } catch { if (force) log.replaceChildren(h('p', { class: 'note', text: 'Couldn’t load the chat. Try again.' })); return; }
  if (chatWith !== f) return;
  const key = rows.map(r => r.id + (r.read ? 'r' : '')).join(',');
  if (!force && key === lastKey) return; lastKey = key;
  const atEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
  log.replaceChildren(...(rows.length ? rows.map(m => h('div', { class: 'fr-m' + (m.mine ? ' mine' : '') },
    h('span', { class: 'fr-b', text: m.body }),
    h('small', {}, when(m.created_at), m.mine && m.read ? ' · seen' : '', !m.mine ? h('button', { class: 'fr-rep', title: 'Report this message', onclick: () => report(f, m) }, 'Report') : null)))
    : [h('p', { class: 'note', text: `Say hi to ${f.nickname}! 👋` })]));
  if (atEnd || force) log.scrollTop = log.scrollHeight;
  refresh();
}

/* ---------- My Games: Friends & chat row (parent switch) ---------- */
async function renderAcct() {
  const row = document.getElementById('ma-friends'); if (!row) return;
  const st = await refresh();
  row.hidden = !st; if (!st) return;
  const { askText, askParent, toast } = Z(), stEl = document.getElementById('ma-friends-state'), btn = document.getElementById('ma-friends-btn');
  const on = st.why === 'ok', kid = !!(ACC.profile && ACC.profile.age && ACC.profile.age < 13);
  stEl.textContent = on ? (st.chat_paused ? 'On (chat paused by an admin)' : st.chat_on === false ? `On · chat resting for everyone` : `On · ${st.friends} friend${+st.friends === 1 ? '' : 's'}`)
    : st.why === 'parent_off' ? 'Off' : st.why === 'waiting' ? 'After your parent approves' : st.why === 'site_off' ? 'Resting for everyone for now' : st.why === 'admin_off' ? 'Off for now' : 'Paused';
  btn.hidden = true;
  if (st.why === 'paused' || st.why === 'site_off' || st.why === 'admin_off') return;
  let ls = null; try { ls = await ACC.learnStatus(); } catch {}
  if (kid || !(ls && ls.has_pin)) {
    if (on && !kid) return; // 13+ without a parent PIN: on by default
    btn.hidden = false; btn.textContent = on ? 'Ask my parent to change it' : 'Ask my parent to turn it on';
    btn.onclick = () => askParent('Type your parent’s email. We’ll send them a link where they can turn friends and chat on or off.');
    return;
  }
  btn.hidden = false; btn.textContent = on ? 'Turn off (parent PIN)' : 'Turn on (parent PIN)';
  btn.onclick = async () => {
    const pin = await askText(`Parent: enter your PIN to turn friends and chat ${on ? 'off' : 'on'}.`, '', on ? 'Turn off' : 'Turn on', false, 'password'); if (pin === null) return;
    let r; try { r = await ACC.setFriendsAllowed(pin, !on); } catch { return toast('Couldn’t change it. Try again.'); }
    toast(r === 'ok' ? `Friends and chat are ${on ? 'off' : 'on'}.` : r === 'locked' ? 'Too many wrong tries. Try again in 15 minutes.' : r === 'wrong' ? 'Wrong PIN.' : 'Couldn’t change it.');
    renderAcct();
  };
}

/* ---------- Admin level 3: switches for friends and chat (supabase/055) ---------- */
const WHY_ADMIN = { ok: 'can use friends', parent_off: 'parent switch off', waiting: 'waiting for parent OK', paused: 'account paused', site_off: 'site switch off', admin_off: 'turned off by admin', noaccount: 'no account' };
let admQ = '', admQT = null;
async function renderSwitches(site) {
  const wrap = document.getElementById('adm-frc-wrap'); if (!wrap) return;
  if (!site || !site.can_change) { wrap.hidden = true; return; }
  wrap.hidden = false;
  const { h, ask, toast } = Z();
  const sw = (label, help, on, set) => h('div', { class: 'frc-row' },
    h('span', { class: 't' }, h('b', { text: label }), h('small', { class: 'note', text: help })),
    h('span', { class: 'pill ' + (on ? 'ok' : 'bad'), text: on ? 'ON' : 'OFF' }),
    h('button', { class: 'btn ' + (on ? 'ghost' : 'primary') + ' tiny', onclick: async () => {
      if (!(await ask(on ? `Turn ${label} OFF for everyone?` : `Turn ${label} back ON for everyone?`, on ? 'Turn off' : 'Turn on'))) return;
      try { await set(!on); toast(`${label} is ${on ? 'off' : 'on'} for everyone.`); } catch { toast('Couldn’t change it.'); }
      renderAdmin();
    } }, on ? 'Turn off' : 'Turn on'));
  const d = site.updated_at ? new Date(site.updated_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
  const inp = h('input', { type: 'search', id: 'adm-frc-q', class: 'ask-input', maxlength: '40', value: admQ, placeholder: 'Find a player by nickname or ID', 'aria-label': 'Find a player for friends and chat', autocomplete: 'off' });
  const list = h('ul', { class: 'sub-list', id: 'adm-frc-list' }, h('li', { class: 'note', text: 'Loading…' }));
  inp.addEventListener('input', () => { clearTimeout(admQT); admQT = setTimeout(() => { admQ = inp.value.trim(); drawPlayers(list); }, 350); });
  document.getElementById('adm-frc').replaceChildren(
    sw('Friends', 'Find players, friend requests and chat. Off = nobody can use any of it.', site.friends_on, v => ACC.adminSetFriendsSite(v, null)),
    sw('Chat', 'Sending messages. Off = friends stay friends and can read old messages, but nobody can send.', site.chat_on, v => ACC.adminSetFriendsSite(null, v)),
    d ? h('p', { class: 'note', text: `Last changed ${d}${site.updated_by ? ' by ' + site.updated_by : ''}.` }) : '',
    h('h3', { class: 'hist-h', text: 'One player' }),
    h('p', { class: 'note', text: 'Allow or deny friends for one player, or pause their chat. Deny always wins. Allow opens friends and chat for that player even if the parent switch is off (under 13 too: only press it when you have the parent’s OK).' }),
    inp, list);
  drawPlayers(list);
}
async function drawPlayers(list) {
  const { h, ask, toast } = Z();
  let rows; try { rows = await ACC.adminFriendsPlayers(admQ); } catch { list.replaceChildren(h('li', { class: 'note', text: 'Couldn’t load players.' })); return; }
  if (!rows.length) { list.replaceChildren(h('li', { class: 'note', text: admQ ? 'No player found.' : 'No player has a special setting. Search to change one.' })); return; }
  const seg = (r, label, cur, opts, act) => h('span', { class: 'seg', role: 'group', 'aria-label': `${label} for ${r.nickname}` }, h('small', { class: 'note', text: label + ' ' }),
    ...opts.map(([v, t]) => h('button', { class: 'btn ghost tiny' + (cur === v ? ' on' : ''), 'aria-pressed': String(cur === v), onclick: async () => {
      if (cur === v) return;
      if (!(await ask(`${label} for ${r.nickname}: ${t}?${label === 'Friends' && v === 'allow' && r.age != null && r.age < 13 ? `\n\n${r.nickname} is under 13. Only allow if you have the parent’s OK.` : ''}`))) return;
      try { await act(v); toast('Done.'); } catch { toast('Couldn’t change it.'); }
      drawPlayers(list);
    } }, t)));
  list.replaceChildren(...rows.map(r => h('li', { class: 'frc-player' },
    h('span', { class: 't' }, `${r.nickname} `, h('small', { text: `${r.username} · ${r.age == null ? 'age ?' : r.age < 13 ? 'under 13' : '13+'} · parent: ${r.parent_allowed ? 'on' : 'off'}${r.parent_set ? '' : ' (default)'} · now: ${WHY_ADMIN[r.why] || r.why}` })),
    seg(r, 'Friends', r.admin_mode || 'default', [['default', 'Default'], ['allow', 'Allow'], ['deny', 'Deny']], v => ACC.adminSetFriendsPlayer(r.id, v)),
    seg(r, 'Chat', r.chat_paused ? 'paused' : 'on', [['on', 'On'], ['paused', 'Paused']], v => ACC.adminSetChatPaused(r.id, v === 'paused')))));
}

/* ---------- Admin: chat reports ---------- */
async function renderAdmin() {
  let site = null; if (ACC.adminFriendsSite) { try { site = await ACC.adminFriendsSite(); } catch { site = null; } } // null until 055 is run
  renderSwitches(site);
  const wrap = document.getElementById('adm-fr-wrap'); if (!wrap || !ACC.adminReports) return;
  const canPause = !site || site.can_change; // after 055 only level 3 pauses chat
  const { h, ask, toast } = Z();
  let rows; try { rows = await ACC.adminReports(false); } catch { wrap.hidden = true; return; } // 054 not run yet
  if (!Array.isArray(rows)) { wrap.hidden = true; return; }
  wrap.hidden = false;
  document.getElementById('adm-fr-count').textContent = rows.length ? `${rows.length} open` : 'none open';
  const d = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  document.getElementById('adm-fr').replaceChildren(...(rows.length ? rows.map(r => h('li', {},
    h('span', { class: 't' }, `${r.reporter} reported ${r.target}`,
      h('small', { text: `${d(r.created_at)} · ${r.room ? `in the game chat of ${(r.room || '').slice(2)} · ` : ''}reason: ${r.reason}` }),
      r.message_text ? h('small', { class: 'fr-quote', text: `message: “${r.message_text}”${r.game_msg_hidden ? ' (hidden)' : ''}` }) : null,
      r.target_muted_until ? h('small', { text: `${r.target} is muted in game chats until ${d(r.target_muted_until)}` }) : null),
    r.game_msg_id ? h('button', { class: 'btn ghost tiny', onclick: async () => {
      try { await ACC.adminGameChatHide(r.game_msg_id, !r.game_msg_hidden); toast(r.game_msg_hidden ? 'Message shown again.' : 'Message hidden.'); } catch { toast('Couldn’t change it.'); } renderAdmin();
    } }, r.game_msg_hidden ? 'Show message' : 'Hide message') : null,
    r.room && canPause && ACC.adminGameChatMute ? h('button', { class: 'btn ghost tiny', onclick: async () => {
      const off = !!r.target_muted_until;
      if (!(await ask(off ? `Let ${r.target} chat in games again?` : `Mute ${r.target} in every game chat for 1 day?`))) return;
      try { await ACC.adminGameChatMute(r.target_id, off ? 0 : 1440); toast('Done.'); } catch { toast('Couldn’t change it.'); } renderAdmin();
    } }, r.target_muted_until ? 'Unmute in games' : 'Mute in games 1 day') : null,
    !canPause ? null : h('button', { class: 'btn ghost tiny', onclick: async () => {
      const to = !r.target_chat_paused;
      if (!(await ask(`${to ? 'Pause' : 'Turn back on'} chat for ${r.target}?`))) return;
      try { await ACC.adminSetChatPaused(r.target_id, to); toast('Done.'); } catch { toast('Couldn’t change it.'); } renderAdmin();
    } }, r.target_chat_paused ? 'Turn chat back on' : 'Pause their chat'),
    r.room ? null : h('button', { class: 'btn ghost tiny', onclick: async () => {
      if (!(await ask(`End the friendship between ${r.reporter} and ${r.target}?`))) return;
      try { await ACC.adminRemoveFriendship(r.reporter_id, r.target_id); toast('Friendship ended.'); } catch { toast('Couldn’t do that.'); }
    } }, 'End friendship'),
    h('button', { class: 'btn primary tiny', onclick: async () => { try { await ACC.adminReportDone(r.id); toast('Marked as handled.'); } catch { toast('Couldn’t save.'); } renderAdmin(); } }, 'Handled')))
    : [h('li', { class: 'note', text: 'No open reports.' })]));
}

if (ACC && ACC.onChange) ACC.onChange(() => { refresh().then(() => { if (isOpen() && !chatWith) draw(); }); });
addEventListener('hashchange', () => { if (!/^#\/friends\/chat\//.test(location.hash)) stopChat(); });
startPoll(); refresh();
window.Friends = { open, refresh, renderAcct, renderAdmin, filter };
})();
