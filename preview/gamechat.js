// Chat on every game page (supabase/057_game_chat.sql): a room for everyone playing this game, and a Friends tab.
// The server decides everything: who may type, who only gets quick messages, what is blocked, mutes.
// Until 057 is run, Account.gameChatList() is null and the panel stays hidden.
// The panel never takes keyboard focus from the game unless the player clicks the message box.
(() => {
'use strict';
const ACC = window.Account;
const Z = () => window.ZC;
const MIN_KEY = 'zany.gchat.min';
const ROOM_RE = /^[gp]:[a-z0-9][a-z0-9_-]{0,63}$/;
let room = null, el = null, bubble = null, tab = 'room', data = null, lastKey = '', floatOpen = false, friend = null, fKey = '';
let timer = null, ticks = 0, seenId = 0, unseen = 0, busy = false, msgT = null;

const $ = s => document.querySelector(s);
const isMin = () => localStorage.getItem(MIN_KEY) === '1';
const floating = () => innerWidth < 860 || !!($('#stage') && $('#stage').classList.contains('full'));
const gameOpen = () => { const v = $('#v-game'); return !!(room && v && !v.hidden); };
const active = () => gameOpen() && !document.hidden && (floating() ? floatOpen : !isMin());
const time = t => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const backToGame = () => { const f = $('#stage iframe'); if (f) f.focus(); };

/* ---------- the panel ---------- */
function build() {
  if (el) return;
  const { h } = Z();
  el = h('section', { class: 'gchat', id: 'gchat', 'aria-label': 'Game chat', hidden: true },
    h('div', { class: 'gc-head' },
      h('strong', { class: 'gc-title', text: '💬 Chat' }),
      h('div', { class: 'gc-tabs', role: 'tablist' },
        h('button', { class: 'gc-tab on', id: 'gc-tab-room', role: 'tab', 'aria-selected': 'true', onclick: () => setTab('room') }, 'This game', h('b', { class: 'gc-dot', id: 'gc-dot', hidden: true })),
        h('button', { class: 'gc-tab', id: 'gc-tab-fr', role: 'tab', 'aria-selected': 'false', onclick: () => setTab('friends') }, 'Friends')),
      h('button', { class: 'gc-min', id: 'gc-min', type: 'button', title: 'Hide chat', 'aria-label': 'Hide chat', onclick: toggleMin }, '–')),
    h('div', { class: 'gc-body', id: 'gc-body' }));
  // Clicking buttons in the panel keeps the keyboard in the game; only the message box takes it.
  el.addEventListener('mousedown', e => { if (!e.target.closest('input, textarea')) e.preventDefault(); });
  const slot = $('#gchat-slot'); (slot || document.body).append(el);
  bubble = h('button', { class: 'gc-bubble', id: 'gc-bubble', type: 'button', hidden: true, 'aria-label': 'Open chat', title: 'Chat',
    onclick: () => { floatOpen = !floatOpen; layout(); if (floatOpen) load(true); } }, '💬', h('b', { class: 'gc-dot', id: 'gc-bdot', hidden: true }));
  bubble.addEventListener('mousedown', e => e.preventDefault());
  document.body.append(bubble);
}
function layout() {
  if (!el) return;
  const ready = !!data && gameOpen();
  const fl = floating();
  document.body.classList.toggle('gc-float', fl);
  document.body.classList.toggle('gc-full', !!($('#stage') && $('#stage').classList.contains('full')));
  el.hidden = !ready || (fl && !floatOpen);
  el.classList.toggle('min', !fl && isMin());
  bubble.hidden = !ready || !fl;
  bubble.classList.toggle('open', fl && floatOpen);
  bubble.setAttribute('aria-label', floatOpen ? 'Close chat' : 'Open chat');
  const m = $('#gc-min'); if (m) { const t = fl ? 'Close chat' : isMin() ? 'Show chat' : 'Hide chat'; m.textContent = fl ? '✕' : isMin() ? '+' : '–'; m.title = t; m.setAttribute('aria-label', t); }
  dots();
}
function toggleMin() {
  if (floating()) { floatOpen = false; layout(); backToGame(); return; }
  localStorage.setItem(MIN_KEY, isMin() ? '0' : '1'); layout();
  if (!isMin()) load(true);
}
function dots() {
  const show = unseen > 0 && !(active() && tab === 'room');
  for (const id of ['gc-dot', 'gc-bdot']) { const d = document.getElementById(id); if (d) { d.hidden = !show; d.textContent = unseen > 9 ? '9+' : String(unseen); } }
}
function setTab(t) {
  tab = t; friend = null; fKey = ''; lastKey = '';
  for (const [k, id] of [['room', 'gc-tab-room'], ['friends', 'gc-tab-fr']]) { const b = document.getElementById(id); b.classList.toggle('on', k === t); b.setAttribute('aria-selected', String(k === t)); }
  draw(true);
}

/* ---------- show / hide with the game page ---------- */
function roomOf(g) {
  const slug = String(g.slug || '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^[^a-z0-9]+/, '').slice(0, 64);
  const r = (g.community ? 'p:' : 'g:') + slug;
  return ROOM_RE.test(r) ? r : null;
}
async function show(g) {
  if (!ACC || !ACC.gameChatList || !window.ZC) return;
  build();
  const r = roomOf(g);
  if (r !== room) { room = r; data = null; lastKey = ''; seenId = 0; unseen = 0; friend = null; floatOpen = false; tab = 'room'; setTab('room'); }
  await load(true);
  startTimer();
}
function hide() { room = null; floatOpen = false; stopTimer(); if (el) layout(); }
function startTimer() { stopTimer(); ticks = 0; timer = setInterval(tick, 4000); }
function stopTimer() { clearInterval(timer); timer = null; }
function tick() {
  if (!gameOpen()) return;
  ticks++;
  if (active()) return tab === 'friends' && friend ? loadFriend(false) : load(false);
  if (!document.hidden && ticks % 5 === 0) load(false);   // closed or minimized: look now and then, for the new-message dot
}

/* ---------- the room ---------- */
async function load(force) {
  if (!room || busy) return;
  const r = room; busy = true;
  let d; try { d = await ACC.gameChatList(r); } catch { d = undefined; } finally { busy = false; }
  if (r !== room || d === undefined) return;
  data = d;                       // null = 057 not run yet: the panel stays hidden
  if (data && data.messages) {
    const last = data.messages.length ? +data.messages[data.messages.length - 1].id : 0;
    if (seenId && last > seenId) unseen += data.messages.filter(m => +m.id > seenId && !m.mine).length;
    if (active() && tab === 'room') unseen = 0;
    seenId = Math.max(seenId, last);
  }
  layout();
  if (tab === 'room' && (active() || force)) drawRoom(force);
}
const NOTE = {
  signin: 'Sign in to chat with other players.',
  noaccount: 'Sign in to chat with other players.',
  paused: '⏸️ Chat is off while your account is paused.',
  site_chat_off: '🌙 Chat is resting for everyone right now. Have fun playing!',
  parent_off: '👪 Quick messages only. A parent can turn on typing: My Games → Your account → Friends & chat.',
  waiting: '👪 Quick messages only until your parent approves your account.',
  new: '🌱 Quick messages only for new accounts. Typing opens 3 days after you join.',
  chat_paused: '⏸️ Quick messages only. Typing is paused on your account.',
  site_off: '🌙 Quick messages only right now.',
  admin_off: '🌙 Quick messages only for now.',
};
const SAY = {
  slow: 'Wait a moment before sending again.', slow_down: 'Slow down a little! Try again in a minute.', repeat: 'You just said that.',
  too_long: 'Keep it under 100 letters.', empty: 'Type a message first.', preset_only: 'Only quick messages for now.',
  personal: 'Not sent: it may share personal info (names, age, school, places, numbers or other apps). Keep chat about the game!',
  kind: 'Not sent. Let’s keep chat kind.', site_chat_off: 'Chat is resting for everyone right now.', paused: 'Your account is paused.',
  signin: 'Sign in to chat.', room: 'This game has no chat.', preset: 'Pick a quick message.',
};
function say(text) {
  const m = document.getElementById('gc-say'); if (!m) { Z().toast(text); return; }
  m.textContent = text; m.hidden = false; clearTimeout(msgT); msgT = setTimeout(() => { m.hidden = true; }, 7000);
}
function drawRoom(force) {
  const { h, openSignIn } = Z(), body = document.getElementById('gc-body'); if (!body || !data) return;
  const msgs = data.messages || [];
  const key = data.mode + '|' + data.why + '|' + msgs.map(m => m.id + (m.hidden ? 'h' : '')).join(',');
  if (!force && key === lastKey) return;
  const keepTyping = document.activeElement && document.activeElement.id === 'gc-in' ? document.getElementById('gc-in').value : null;
  lastKey = key;
  const mode = data.mode;
  if (mode === 'guest') return body.replaceChildren(h('p', { class: 'gc-note', text: NOTE.signin }), h('button', { class: 'btn primary tiny', onclick: () => openSignIn(false) }, 'Sign in'));
  if (mode === 'off') return body.replaceChildren(h('p', { class: 'gc-note', text: NOTE[data.why] || NOTE.site_chat_off }));
  const log = h('div', { class: 'gc-log', id: 'gc-log', 'aria-live': 'polite' },
    ...(msgs.length ? msgs.map(msgRow) : [h('p', { class: 'gc-empty', text: mode === 'free' ? 'No messages yet. Say hi! 👋' : 'No quick messages yet. Say hi! 👋' })]));
  const parts = [];
  if (mode === 'muted') parts.push(h('p', { class: 'gc-note warn', text: `🔇 You can’t chat until ${time(data.muted_until)}. Let’s keep chat kind and safe.` }));
  else if (mode === 'preset') parts.push(h('p', { class: 'gc-note', text: (NOTE[data.why] || '🙂 Quick messages only.') + ' You see quick messages only.' }));
  parts.push(log);
  if (mode === 'free' || mode === 'preset') {
    parts.push(h('div', { class: 'gc-presets', role: 'group', 'aria-label': 'Quick messages' },
      ...(data.presets || []).map(p => h('button', { class: 'gc-chip', type: 'button', onclick: () => send(null, p.id) }, p.text))));
  }
  if (mode === 'free') {
    const inp = h('input', { id: 'gc-in', class: 'gc-input', maxlength: '100', placeholder: 'Say something nice…', 'aria-label': 'Message to everyone playing', autocomplete: 'off', enterkeyhint: 'send' });
    inp.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); send(inp.value, null); }
      else if (e.key === 'Escape') { e.preventDefault(); inp.blur(); backToGame(); }
    });
    inp.addEventListener('keyup', e => e.stopPropagation());
    parts.push(h('div', { class: 'gc-compose' }, inp, h('button', { class: 'btn primary tiny', type: 'button', onclick: () => send(inp.value, null) }, 'Send')));
    if (keepTyping !== null) setTimeout(() => { const i = document.getElementById('gc-in'); if (i) { i.value = keepTyping; i.focus(); } }, 0);
  }
  parts.push(h('p', { class: 'gc-say', id: 'gc-say', hidden: true, role: 'status' }));
  parts.push(h('small', { class: 'gc-rules', text: 'Be kind. Never share your name, age, school, address, phone or other apps.' }));
  const old = document.getElementById('gc-log'), atEnd = !old || old.scrollHeight - old.scrollTop - old.clientHeight < 40;
  body.replaceChildren(...parts);
  if (atEnd || force) log.scrollTop = log.scrollHeight;
}
function msgRow(m) {
  const { h } = Z();
  const lvl = +data.level || 0;
  const acts = m.mine ? null : h('details', { class: 'gc-more' }, h('summary', { title: 'More', 'aria-label': 'More for this message' }, '⋯'),
    h('div', { class: 'gc-acts' },
      h('button', { type: 'button', onclick: () => report(m) }, 'Report'),
      h('button', { type: 'button', onclick: () => block(m) }, 'Block'),
      lvl >= 2 ? h('button', { type: 'button', onclick: () => hideMsg(m, !m.hidden) }, m.hidden ? 'Show again' : 'Hide') : null,
      lvl >= 3 ? h('button', { type: 'button', onclick: () => mute(m) }, 'Mute 1 day') : null));
  return h('div', { class: 'gc-m' + (m.mine ? ' mine' : '') + (m.preset ? ' preset' : '') + (m.hidden ? ' hid' : '') },
    h('b', { class: 'gc-nick', text: m.mine ? 'You' : m.nick }), h('span', { class: 'gc-txt', text: m.body }),
    h('small', { class: 'gc-time', text: (m.hidden ? 'hidden · ' : '') + time(m.at) }), acts);
}
async function send(text, preset) {
  if (preset == null && !String(text || '').trim()) return;
  let r; try { r = await ACC.gameChatSend(room, preset == null ? String(text).trim() : null, preset); } catch { r = null; }
  if (!r) return say('Couldn’t send. Check your internet and try again.');
  if (!r.ok) {
    if (r.muted_minutes) say(`${SAY[r.why] || 'Not sent.'} That was 3 blocked messages, so chat is off for you for ${r.muted_minutes >= 60 ? (r.muted_minutes / 60) + ' hour' + (r.muted_minutes > 60 ? 's' : '') : r.muted_minutes + ' minutes'}.`);
    else if (r.why === 'muted') say(`Chat is off for you until ${time(r.muted_until)}.`);
    else say((SAY[r.why] || 'Couldn’t send.') + (r.strikes ? ` (${r.strikes} of 3: three blocked messages = a break from chat)` : ''));
    if (r.muted_minutes || r.why === 'muted' || r.why === 'preset_only' || r.why === 'site_chat_off') load(true);
    return;
  }
  const i = document.getElementById('gc-in'); if (preset == null && i) i.value = '';
  await load(true);
  const j = document.getElementById('gc-in'); if (preset == null && j) j.focus();
}
async function report(m) {
  const why = await Z().askText(`Report ${m.nick}’s message? Tell us what happened. A grown-up on our team will read it.`, '', 'Send report', true);
  if (why === null) return;
  let x; try { x = await ACC.gameChatReport(m.id, why.slice(0, 300) || 'Reported'); } catch { x = null; }
  Z().toast(x === 'ok' ? 'Thanks. Your report was sent. You can also block this player.' : x === 'too_many' ? 'You sent a lot of reports today. Try again tomorrow.' : x === 'reason' ? 'Tell us what happened first.' : 'Couldn’t send. Try again.');
  load(true);
}
async function block(m) {
  if (!(await Z().ask(`Block ${m.nick}? You won’t see each other’s messages, and they can’t find you or chat with you. You can unblock in 👥 Friends → Blocked.`, 'Block'))) return;
  try { await ACC.userBlock(m.uid, true); Z().toast(`${m.nick} is blocked.`); } catch { Z().toast('Couldn’t block. Try again.'); }
  load(true);
}
async function hideMsg(m, on) {
  try { await ACC.adminGameChatHide(m.id, on); Z().toast(on ? 'Message hidden.' : 'Message shown again.'); } catch { Z().toast('Couldn’t change it.'); }
  load(true);
}
async function mute(m) {
  if (!(await Z().ask(`Mute ${m.nick} in every game chat for 1 day?`, 'Mute'))) return;
  try { await ACC.adminGameChatMute(m.uid, 1440); Z().toast(`${m.nick} is muted for 1 day.`); } catch { Z().toast('Couldn’t mute.'); }
}

/* ---------- the Friends tab (friend chat from supabase/054) ---------- */
async function draw(force) {
  if (tab === 'room') return drawRoom(force);
  const { h, openSignIn } = Z(), body = document.getElementById('gc-body'); if (!body) return;
  if (!ACC.signedIn) return body.replaceChildren(h('p', { class: 'gc-note', text: 'Sign in to chat with your friends.' }), h('button', { class: 'btn primary tiny', onclick: () => openSignIn(false) }, 'Sign in'));
  if (friend) return drawFriend();
  let st = null; try { st = await ACC.friendsStatus(); } catch {}
  if (tab !== 'friends' || friend) return;
  if (!st) return body.replaceChildren(h('p', { class: 'gc-note', text: 'Friends are coming soon.' }));
  if (st.why !== 'ok') return body.replaceChildren(h('p', { class: 'gc-note', text: '👪 Friend chat needs a parent’s OK. You can still send quick messages in This game.' }));
  let list = []; try { list = (await ACC.friendsList()).filter(f => f.status === 'friends'); } catch { return body.replaceChildren(h('p', { class: 'gc-note', text: 'Couldn’t load your friends. Try again.' })); }
  if (tab !== 'friends' || friend) return;
  body.replaceChildren(list.length
    ? h('ul', { class: 'gc-friends' }, ...list.map(f => h('li', {}, h('button', { class: 'gc-friend', type: 'button', onclick: () => { friend = f; fKey = ''; drawFriend(); } },
        h('span', { text: '💬 ' + f.nickname }), +f.unread ? h('b', { class: 'gc-dot', text: String(f.unread) }) : null))))
    : h('div', {}, h('p', { class: 'gc-note', text: 'No friends yet. Find players in 👥 Friends.' }), h('a', { class: 'btn ghost tiny', href: '#/friends/find' }, '🔍 Find friends')));
}
async function drawFriend() {
  const { h } = Z(), body = document.getElementById('gc-body'), f = friend; if (!body || !f) return;
  let st = null; try { st = await ACC.friendsStatus(); } catch {}
  const off = !st || st.why !== 'ok' || st.chat_on === false || st.chat_paused;
  const inp = h('input', { id: 'gc-fin', class: 'gc-input', maxlength: '200', placeholder: off ? 'Chat is off for now' : 'Message ' + f.nickname + '…', 'aria-label': 'Message to ' + f.nickname, autocomplete: 'off', disabled: off });
  const go = async () => {
    const v = inp.value.trim(); if (!v) return;
    let r; try { r = await ACC.chatSend(f.id, v); } catch { r = null; }
    if (!r) return say('Couldn’t send. Try again.');
    if (!r.ok) return say({ slow_down: 'Slow down a little! Wait a minute.', too_long: 'Keep it under 200 letters.', not_friends: 'You can only chat with friends.', them_off: 'Your friend can’t chat right now.' }[r.why] || 'Couldn’t send.');
    inp.value = ''; if (r.filtered) say('Some words were hidden for safety.');
    loadFriend(true); inp.focus();
  };
  inp.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); go(); }
    else if (e.key === 'Escape') { e.preventDefault(); inp.blur(); backToGame(); }
  });
  inp.addEventListener('keyup', e => e.stopPropagation());
  body.replaceChildren(
    h('div', { class: 'gc-fhead' }, h('button', { class: 'btn ghost tiny', type: 'button', onclick: () => { friend = null; draw(true); } }, '← Friends'), h('strong', { text: f.nickname })),
    h('div', { class: 'gc-log', id: 'gc-flog', 'aria-live': 'polite' }, h('p', { class: 'gc-empty', text: 'Loading…' })),
    h('div', { class: 'gc-compose' }, inp, h('button', { class: 'btn primary tiny', type: 'button', disabled: off, onclick: go }, 'Send')),
    h('p', { class: 'gc-say', id: 'gc-say', hidden: true, role: 'status' }),
    h('small', { class: 'gc-rules', text: 'Be kind. Never share your name, school, address, phone or other apps.' }));
  fKey = ''; loadFriend(true);
}
async function loadFriend(force) {
  const f = friend, log = document.getElementById('gc-flog'); if (!f || !log) return;
  let rows; try { rows = await ACC.chatHistory(f.id); } catch { return; }
  if (friend !== f) return;
  const key = rows.map(r => r.id).join(','); if (!force && key === fKey) return; fKey = key;
  const { h } = Z();
  log.replaceChildren(...(rows.length ? rows.slice(-50).map(m => h('div', { class: 'gc-m' + (m.mine ? ' mine' : '') },
    h('b', { class: 'gc-nick', text: m.mine ? 'You' : f.nickname }), h('span', { class: 'gc-txt', text: m.body }), h('small', { class: 'gc-time', text: time(m.created_at) })))
    : [h('p', { class: 'gc-empty', text: `Say hi to ${f.nickname}! 👋` })]));
  log.scrollTop = log.scrollHeight;
}

/* ---------- keep up with the page ---------- */
addEventListener('resize', () => { if (el) layout(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && gameOpen()) load(false); });
const stageWatch = () => { const st = $('#stage'); if (st) new MutationObserver(() => { if (el) layout(); }).observe(st, { attributes: true, attributeFilter: ['class'] }); };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', stageWatch); else stageWatch();
if (ACC && ACC.onChange) ACC.onChange(() => { if (room) { lastKey = ''; friend = null; load(true); if (tab === 'friends') draw(true); } });

window.GameChat = { show, hide, layout };
})();
