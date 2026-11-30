// ERA TYCOON — Zanycade bridge. On zanycade.com the game runs in a frame of the site, which gives it
// window.parent.Account. This file uses it for:
//  • online play: a live room on Zanycade's realtime channels, shaped like the room the game was built on
//    (onPeers / presence / join / leave), so net.js works unchanged;
//  • nicknames (players see nicknames, never sign-in IDs);
//  • saves in the player's Zanycade account (localStorage stays as a fallback);
//  • quick chat: only friendly preset phrases and /e emotes travel between players.
export const PCA = (() => { try { return window.parent !== window && window.parent.Account ? window.parent.Account : null; } catch (e) { return null; } })();
export const ZANY = !!PCA;
const SLUG = 'era-tycoon';
const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function ready() { if (!PCA) return; for (let i = 0; i < 50 && !PCA.ready; i++) await sleep(100); }
const uid = () => { try { return PCA && PCA.user ? PCA.user.id : null; } catch (e) { return null; } };
const nick = () => { try { const p = PCA && PCA.profile; return (p && (p.nickname || p.username)) || 'Guest'; } catch (e) { return 'Guest'; } };

// ---------- quick chat ----------
export const QUICK = ['Hi!', 'GG', 'Nice!', 'Wow!', 'Thanks!', 'Sorry!', 'Oops!', 'Follow me!', 'Help!', 'Let\'s team up!', 'Truce?', 'Rematch?', 'Good luck!', 'Bye!', 'lol', 'Yes', 'No', '/e dance', '/e wave', '/e point', '/e cheer', '/e laugh'];
const QK = new Map(QUICK.map(q => [q.toLowerCase().replace(/[^a-z/ ']/g, '').trim(), q]));
export const safeChat = t => QK.get(String(t || '').toLowerCase().replace(/[^a-z/ ']/g, '').trim()) || null;

// ---------- live room on Zanycade realtime ----------
const nicks = {}; // user id (or peer id for guests) -> nickname, learned from what each player sends
function makeRoom(name, lobby) {
  const RT = PCA.realtime; if (!RT) return null;
  const me = Math.random().toString(36).slice(2, 10), by = uid(), my = nick();
  const ch = RT.channel('era-tycoon:' + name, { config: { broadcast: { self: false }, presence: { key: me } } });
  const peers = new Map(), cbs = [], conn = [];
  let mine = {}, lastSend = 0, timer = 0, closed = false, live = false;
  const P = v => ({ peer: v.peer, sameTab: false, kind: 'viewer', presence: v.presence, by: v.by, guest: !v.by });
  const self = () => ({ peer: me, sameTab: true, kind: 'viewer', presence: mine, by });
  const list = () => [self(), ...[...peers.values()].map(P)];
  const fire = (joined = [], left = [], updated = []) => { const ev = { peers: list(), joined, left, updated }; for (const f of cbs) try { f(ev); } catch (e) { console.warn(e); } };
  const send = () => { if (closed || !live) return Promise.resolve(); lastSend = Date.now(); return Promise.resolve(ch.send({ type: 'broadcast', event: 'st', payload: { id: me, by, nick: my, st: mine } })).catch(() => { }); };
  const flush = () => { clearTimeout(timer); const gap = 120 - (Date.now() - lastSend); if (gap > 0) { timer = setTimeout(flush, gap); return Promise.resolve(); } return send(); };
  const drop = k => { const v = peers.get(k); if (!v) return; peers.delete(k); fire([], [P(v)], []); };
  ch.on('broadcast', { event: 'st' }, ({ payload: p }) => {
    if (!p || typeof p.id !== 'string' || p.id === me) return;
    const old = peers.get(p.id), v = { peer: p.id, by: typeof p.by === 'string' ? p.by : null, presence: p.st && typeof p.st === 'object' ? p.st : {}, at: Date.now() };
    peers.set(p.id, v); nicks[v.by || v.peer] = String(p.nick || 'Guest').slice(0, 24);
    if (old) fire([], [], [P(v)]); else { fire([P(v)], [], []); send(); } // say hello back so the newcomer sees me at once
  });
  ch.on('presence', { event: 'leave' }, ({ key }) => { if (key !== me) drop(key); });
  ch.subscribe(s => {
    if (s === 'SUBSCRIBED') { live = true; try { ch.track({ at: Date.now() }); } catch (e) { } send(); conn.forEach(f => f(true)); fire(); }
    else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' || s === 'CLOSED') { live = false; conn.forEach(f => f(false)); }
  });
  // the game only sends when something changed: keep saying "still here", and forget players who went quiet
  const hb = setInterval(() => { if (Date.now() - lastSend > 2000) send(); const now = Date.now(); for (const [k, v] of peers) if (now - v.at > 7000) drop(k); }, 1000);
  return {
    presence(obj) { mine = obj || {}; if (lobby) fire([], [], [self()]); return flush(); },
    onPeers(cb) { cbs.push(cb); setTimeout(() => cb({ peers: list(), joined: [...peers.values()].map(P), left: [], updated: [] }), 0); },
    onConnection(cb) { conn.push(cb); },
    async join(sub) { return makeRoom(name + '.' + sub, false); },
    leave() { closed = true; clearInterval(hb); clearTimeout(timer); try { RT.removeChannel(ch); } catch (e) { } },
  };
}
export async function zanyRoom() { await ready(); return PCA && PCA.realtime ? makeRoom('lobby', true) : null; }
export async function zanyUser() {
  await ready(); if (!PCA) return null;
  return {
    async me() { return { name: nick() }; },
    async id() { return uid(); },
    async profiles(ids) { const o = {}; for (const id of ids) if (nicks[id]) o[id] = { name: nicks[id] }; return o; },
  };
}

// ---------- saves in the Zanycade account ----------
let cloudStr = '', pushT = 0;
const stamp = s => { try { return +JSON.parse(s).last || 0; } catch (e) { return 0; } };
// before the game reads its save: if the account has a newer one, put it where the game looks
export async function cloudPull(key) {
  await ready(); if (!PCA || !PCA.signedIn) return;
  try {
    const sv = await PCA.loadSave(SLUG), s = sv && sv.data && typeof sv.data.state === 'string' ? sv.data.state : '';
    if (!s) return; cloudStr = s; let local = ''; try { local = localStorage.getItem(key) || ''; } catch (e) { }
    if (stamp(s) > stamp(local)) try { localStorage.setItem(key, s); } catch (e) { }
  } catch (e) { console.warn('cloud save unavailable', e); }
}
export function cloudPush(str, force) {
  if (!PCA || !PCA.signedIn || !str || str === cloudStr) return; const now = Date.now();
  if (!force && now - pushT < 25000) return; pushT = now; cloudStr = str;
  try { const p = PCA.writeSave(SLUG, { state: str }); if (p && p.catch) p.catch(() => { }); } catch (e) { }
}
