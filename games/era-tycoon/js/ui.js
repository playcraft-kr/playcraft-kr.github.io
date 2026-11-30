// ERA TYCOON — HUD, shop, upgrades, travel, collection and menu
import { E } from './ctx.js';
import { ZANY, QUICK } from './zany.js';
import { OUTFITS, setOutfit } from './player.js';
import { ERAS } from './machines.js';
import { RELICS, SECRETS } from './world.js';
import * as F from './factory.js';
import { me } from './combat.js';
import { net, NSERV, MAXP, joinServer, pickServer } from './net.js';
import { floorsDone, stats as tstats, MAXF, ERA_FLOORS, PARTS } from './build.js';
import { parseW, RARITY } from './weapons.js';
import { packHTML, bindPack, held } from './inventory.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const ui = {
  shopEra: 0, upEra: 0, tab: 'prod',
  init() {
    this.initChat();
    $('acts').innerHTML = [['pack', 'Backpack', 'I'], ['col', 'Collection', 'C'], ['menu', 'Menu', 'Esc']].map(([k, n, key]) => `<button data-open="${k}"><span>${n}</span><kbd>${key}</kbd></button>`).join('');
    $('build').onclick = () => { const r = E.buyPart(); if (!r.ok) { E.audio.error(); this.toast(r.why, 'bad'); } };
    $('chatTog').onclick = e => { e.stopPropagation(); $('chat').classList.toggle('hide'); };
    for (const id of ['evo', 'rbx']) $(id).onclick = e => { const b = e.target.closest('[data-open]'); if (b) { E.audio.click(); this.open(b.dataset.open); } };
    $('acts').onclick = e => { const b = e.target.closest('[data-open]'); if (b) { E.audio.click(); this.open(b.dataset.open); } };
    $('panel').addEventListener('click', e => this.click(e));
    $('panel').addEventListener('input', e => this.input(e));
  },
  hud(dt) {
    { const sn = net.lobby ? (net.server >= 0 ? `Server ${net.server + 1} · ${Math.max(1, net.online | 0)}/${MAXP}` : 'Joining…') : 'Offline'; if (sn !== this._sn) { this._sn = sn; const el = $('srvName'); if (el) el.textContent = sn; } }
    if (E.panel === 'servers') { this._srvT = (this._srvT || 0) - dt; if (this._srvT <= 0) { this._srvT = 1; const k = JSON.stringify([net.counts, net.server]); if (k !== this._srvK) { this._srvK = k; this.render(); } } }
    const S = E.S; if (!S) return;
    const mv = F.fmt(S.money), mp = '+' + F.money(E.rate) + '/s' + ` · stored ${F.money(S.bank || 0)}`; if (mv !== this._mv) { this._mv = mv; $('mval').textContent = mv; } if (mp !== this._mp) { this._mp = mp; $('mps').textContent = mp; }
    const era = ERAS[S.era];
    const ag = era.name.replace(/ Age$/, ''); if (ag !== this._ag) { this._ag = ag; $('agev').textContent = ag; }
    document.documentElement.style.setProperty('--acc', ERAS[E.viewEra ?? S.era].accent);
    let next = '';
    if (S.era < ERAS.length - 1) { const p = F.byId[`portal-${S.era}`], have = F.countGens(S.era); const pr = F.price(p); const pct = Math.min(1, S.money / pr) * 0.6 + Math.min(1, have / 8) * 0.4; const stairs = (S.tw[S.era] || []).length >= 4; next = `<div class="bar"><i style="width:${(pct * 100).toFixed(1)}%"></i></div><div class="next">Floor ${S.era + 2}: ${ERAS[S.era + 1].name} · ${F.money(pr)} · generators ${Math.min(8, have)}/8 · stairs ${stairs ? '✓' : '✗'}</div>`; }
    else { const p = F.byId.rebirth; const have = F.countGens(ERAS.length - 1); next = `<div class="bar"><i style="width:${(Math.min(1, S.money / F.price(p)) * 70 + have / 12 * 30).toFixed(1)}%"></i></div><div class="next">Rebirth: ${F.money(F.price(p))} · generators ${have}/12 · rebirths ${S.rebirths}</div>`; }
    const eraHtml = `<div class="row"><div class="num">${era.num}</div><div><b>${esc(era.name)}</b><span>${esc(era.tag)}</span></div></div>${next}`; if (eraHtml !== this._eh) { this._eh = eraHtml; $('era').innerHTML = eraHtml; }
    this._lt = (this._lt || 0) - (dt || 0.016); if (this._lt <= 0) { this._lt = 0.5; this.list(); }
    this._gt = (this._gt || 0) - (dt || 0.016); if (this._gt <= 0) { this._gt = 0.4; const g = this.goal(); if (g !== this._g) { this._g = g; $('goal').innerHTML = g; } }
    const H = held(), T = me.st || tstats(0), hpPct = Math.max(0, Math.min(100, me.hp / me.mh * 100)), on = net.status === 'online', others = Math.max(0, net.online - 1);
    const fh = `<div class="fight"><div class="row1"><b style="color:${H ? RARITY[H.rarity][1] : 'var(--soft)'}">${H ? esc(H.name) : 'Empty hands'}</b><span>${H && H.kind === 'weapon' ? H.dmg + ' dmg · ' : ''}floors ${T.F} · speed +${Math.round((T.spd - 1) * 100)}%</span></div><div class="hp"><i style="width:${hpPct.toFixed(1)}%;background:${hpPct > 50 ? 'var(--good)' : hpPct > 25 ? 'var(--gold)' : 'var(--bad)'}"></i><em>${Math.ceil(me.hp)} / ${me.mh}${me.prot > 0 ? ' · shield' : ''}${me.dead ? ' · knocked out' : ''}</em></div><div class="row2"><span class="dot ${on ? 'on' : ''}"></span>${on ? `Online · ${others} other${others === 1 ? '' : 's'} here` : net.status === 'connecting' ? 'Connecting…' : 'Solo'} · KOs ${me.kills} · <kbd>E</kbd>/click attack</div></div>`;
    if (fh !== this._ah) { this._ah = fh; $('abil').innerHTML = fh; }
    const np = E.tb && E.tb.partInfo(), bb = $('build');
    if (np) { const can = S.money >= np.price, bh = `<small>BUILD YOUR TOWER<kbd>G</kbd></small><b>${esc(np.name)}</b><small>${F.money(np.price)}${can ? '' : ' · need ' + F.money(np.price - S.money)}</small>`; if (bh !== this._bh) { this._bh = bh; bb.innerHTML = bh; bb.classList.toggle('no', !can); } bb.classList.remove('hidden'); }
    else { bb.classList.add('hidden'); this._bh = ''; }
    const st = `Tower ${E.floors || 0}/${MAXF} floors · ${S.rebirths} rebirths · ×${F.globalMul().toFixed(2)} boost`; if (st !== this._st) { this._st = st; $('stats').textContent = st; }
  },
  toast(msg, cls = '') { if (cls !== 'bad' && cls !== 'gold') { this.sys(msg, cls === 'good' ? '#9affa0' : '#e8e8e8'); return; } /* classic: info goes to chat; only warnings pop up */ const t = document.createElement('div'); t.className = 'toast ' + cls; t.textContent = msg; $('toasts').appendChild(t); while ($('toasts').children.length > 4) $('toasts').firstChild.remove(); setTimeout(() => t.remove(), 3600); },
  hint(html) { const h = $('hint'); if (html) { h.innerHTML = html; h.classList.remove('hidden'); } else h.classList.add('hidden'); },
  // blocky chat: [Server] system lines + player messages
  chat(name, text, color = '#ffffff') {
    const log = $('chatLog'); if (!log) return; const d = document.createElement('div');
    d.innerHTML = name ? `<b style="color:${color}">${esc(name)}:</b> ${esc(text)}` : `<span style="color:${color}">${esc(text)}</span>`;
    log.append(d); while (log.children.length > 40) log.firstChild.remove(); setTimeout(() => d.classList.add('old'), 12000);
  },
  sys(text, color = '#e8e8e8') { this.chat('', '[Server]: ' + text, color); },
  initChat() {
    const box = $('chat'), inp = $('chatIn'); if (!inp) return;
    inp.addEventListener('focus', () => box.classList.add('focus')); inp.addEventListener('blur', () => box.classList.remove('focus'));
    inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { const t = inp.value.trim().slice(0, 100); inp.value = ''; inp.blur(); if (t) E.localSay(t); } else if (e.key === 'Escape') inp.blur(); });
    if (ZANY) { // quick chat: tap a phrase (typing works too, but only these phrases are sent)
      inp.placeholder = 'Quick chat: tap a phrase or press "/"';
      const q = document.createElement('div'); q.id = 'quick';
      q.innerHTML = QUICK.map(t => `<button type="button" data-q="${t.replace(/"/g, '&quot;')}">${t[0] === '/' ? t.slice(3) : t}</button>`).join('');
      q.addEventListener('mousedown', e => e.preventDefault());
      q.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); E.localSay(b.dataset.q); });
      box.append(q);
    }
    this.sys('Welcome to ERA TYCOON! Walk into an empty tycoon to claim it.', '#ffe36a');
  },
  feed(msg, cls = '') { this.sys(msg.replace('⚔', 'knocked out').replace('💰', 'raided').replace('⚡', 'zapped'), cls === 'good' ? '#8aff8a' : cls === 'bad' ? '#ff9a8a' : '#e8e8e8'); return; const f = $('feed'); const d = document.createElement('div'); d.className = cls; d.textContent = msg; f.prepend(d); while (f.children.length > 5) f.lastChild.remove(); setTimeout(() => d.remove(), 8000); },
  // blocky player list, always in the top-right corner
  list() {
    const S = E.S; if (!S) return; const rows = [{ n: net.myName || 'You', k: me.kills, c: S.money, me: true }, ...[...net.remotes.values()].map(r => ({ n: r.name, k: r.k || 0, c: null })), ...(E.bots && E.bots.on ? E.bots.list.map(b => ({ n: b.name, k: b.kills || 0, c: Math.floor(b.cash + b.bank) })) : [])];
    const h = `<div class="lh"><span>People</span><span>KOs</span><span>Cash</span></div>` + rows.map(r => `<div class="lr${r.me ? ' me' : ''}"><span>${esc(r.n)}</span><span>${r.k}</span><span>${r.c == null ? '—' : F.fmt(r.c)}</span></div>`).join('');
    if (h !== this._lh) { this._lh = h; $('plist').innerHTML = h; }
  },
  board(on) {
    const b = $('board'); if (!on) { b.classList.add('hidden'); return; }
    const rows = [{ n: 'You', F: (me.st || tstats(0)).F, k: me.kills, me: true }, ...[...net.remotes.values()].map(r => ({ n: r.name, F: r.F || 0, k: r.k || 0 }))].sort((a, c) => c.k - a.k || c.F - a.F);
    b.innerHTML = `<h3>Players here (${rows.length})</h3><table><tr><th>Name</th><th>Floors</th><th>KOs</th></tr>${rows.map(r => `<tr class="${r.me ? 'me' : ''}"><td>${esc(r.n)}</td><td>${r.F}</td><td>${r.k}</td></tr>`).join('')}</table><p>${net.status === 'online' ? 'Hold Tab to see this' : 'Solo — share the game to fight friends'}</p>`;
    b.classList.remove('hidden');
  },
  banner(t) { this.sys(t, '#ffe36a'); const b = $('banner'); b.textContent = t; b.classList.add('on'); clearTimeout(this._bt); this._bt = setTimeout(() => b.classList.remove('on'), 4500); },
  success(t = 'Purchased!') { const s = $('succ'); s.textContent = t; s.classList.add('on'); clearTimeout(this._st); this._st = setTimeout(() => s.classList.remove('on'), 900); },
  bump() { const m = $('money'); m.classList.remove('bump'); void m.offsetWidth; m.classList.add('bump'); },
  // ---------- panels ----------
  open(name, arg) { document.body.classList.add('panelopen'); E.panel = name; this.arg = arg; if (name === 'shop') this.shopEra = E.viewEra ?? E.S.era; if (name === 'up') this.upEra = arg ?? E.viewEra ?? E.S.era; this.render(); $('panel').classList.remove('hidden'); document.exitPointerLock?.(); },
  close() { document.body.classList.remove('panelopen'); E.panel = null; $('panel').classList.add('hidden'); $('panel').innerHTML = ''; },
  render() { if (!E.panel) return; const b = $('panel').querySelector('.body'), sc = b ? b.scrollTop : 0; $('panel').innerHTML = this['P_' + E.panel](this.arg); const nb = $('panel').querySelector('.body'); if (nb) nb.scrollTop = sc; this.afterRender(); },
  head(t, sub) { return `<header><div><h2>${t}</h2>${sub ? `<p>${sub}</p>` : ''}</div><button class="x" data-act="close" aria-label="Close">✕</button></header>`; },
  eraTabs(cur, act) { return `<div class="tabs">${ERAS.map((e, i) => i <= E.S.era ? `<button class="tab ${cur === i ? 'on' : ''}" data-${act}="${i}">${e.num} · ${esc(e.name)}</button>` : '').join('')}</div>`; },
  // Store (items not for sale yet)
  P_shop() {
    const P = [['Double Money', 'Your generators make twice as much', '💵'], ['Cash Bundle', 'A pile of instant cash', '💰'], ['Big Cash Bundle', 'A bigger pile of instant cash', '💰'], ['Mega Bomb', 'One huge explosion', '💣'], ['Collector Bot', 'Picks up your cash for you', '🤖']];
    const cards = P.map(([n, d, ic]) => `<div class="card"><div class="row"><span class="tag" style="font-size:22px">${ic}</span></div><b>${esc(n)}</b><p>${esc(d)}</p><div class="row"><span class="pr">Soon</span><button data-robux="1" class="ghost">Coming soon</button></div></div>`).join('');
    return `<div class="panel">${this.head('Shop', 'Everything else you buy on the buttons in your tycoon')}<div class="body"><div class="grid">${cards}</div><p style="color:var(--soft);font-weight:700;font-size:13px">Store items are coming soon.</p></div></div>`;
  },
  P_up() {
    const S = E.S, e = this.upEra;
    const rows = Object.entries(F.UPG).map(([k, U]) => { const l = S.up[e][k], max = l >= U.max, c = U.cost(e, l); return `<div class="up"><div><b>${U.name} <span class="tag">Lv ${l}/${U.max}</span></b><p>${esc(U.desc(l))}${max ? '' : ` → next: ${esc(U.desc(l + 1))}`}</p><div class="pips">${Array.from({ length: U.max }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div></div><button data-up="${k}" ${!max && S.money >= c ? '' : 'disabled'}>${max ? 'Max' : F.money(c)}</button></div>`; }).join('');
    return `<div class="panel" style="width:min(640px,100%)">${this.head('Upgrades', `Boost every machine of the ${esc(ERAS[e].name)}`)}${this.eraTabs(e, 'upera')}<div class="body">${rows}<p style="color:var(--soft);font-weight:700;font-size:13px">Income from this era right now: <b style="color:var(--gold)">${F.money(F.eraRate(e))}/s</b></p></div></div>`;
  },
  P_travel() {
    const S = E.S, top = E.tb.topFloor();
    const eraCards = ERAS.map((e, i) => `<div class="card ${i > S.era ? 'lock' : ''}"><span class="tag">Floor ${i + 1}</span><b style="color:${e.accent}">${esc(e.name)}</b><p>${esc(e.tag)}</p><div class="row"><span class="pr">${i <= S.era ? F.money(F.eraRate(i)) + '/s' : 'Locked'}</span><button data-go="${i}" ${i <= S.era ? '' : 'disabled'}>Go</button></div></div>`).join('');
    const sky = []; for (let i = ERA_FLOORS; i <= top; i++) if (E.tb.hasSlab(i)) sky.push(i);
    const skyHtml = sky.length ? `<h3>Sky floors</h3><div class="floors">${sky.map(i => `<button data-go="${i}" class="ghost">${i + 1}${(S.tw[i] || []).length >= 5 ? ' ✓' : ''}</button>`).join('')}</div>` : '';
    return `<div class="panel" style="width:min(760px,100%)">${this.head('Elevator', 'Ride to any floor of your tower')}<div class="body"><div class="card" style="flex-direction:row;gap:8px;flex-wrap:wrap"><button data-go="ground" class="ghost">Ground · training yard</button></div><h3>Factory floors</h3><div class="grid">${eraCards}</div>${skyHtml}</div></div>`;
  },
  P_col() {
    const S = E.S;
    return `<div class="panel" style="width:min(760px,100%)">${this.head('Collection', 'Your progress so far')}<div class="body">
      <h3>Tower & fighting</h3><p style="color:var(--soft);font-weight:700">${floorsDone(S.tw)}/${MAXF} floors finished · ${S.weapons.length} weapon${S.weapons.length === 1 ? '' : 's'} · ${S.gear.length} gear · KOs ${me.kills} · knocked out ${me.deaths} times. Every floor has 3 new weapons and an ability pad.</p><div class="floors"><button data-act="pack">Open backpack (I)</button></div><p></p>
      <h3>Rebirth</h3><p style="color:var(--soft);font-weight:700">Rebirths: ${S.rebirths} · permanent boost ×${(1 + 0.75 * S.rebirths).toFixed(2)}. Rebirth unlocks on the top floor.</p>
      <h3>Stats</h3><p style="color:var(--soft);font-weight:700">Earned ${F.money(S.stats.earned)} · ${S.stats.purchases} purchases · ${Math.floor(S.stats.time / 60)} min played</p>
    </div></div>`;
  },
  P_menu() {
    const s = E.S.settings;
    return `<div class="panel" style="width:min(560px,100%)">${this.head('Menu', 'Your factory saves automatically')}<div class="body">
      <div class="card" style="flex-direction:row;flex-wrap:wrap;gap:8px"><button data-act="close">Resume Game</button><button data-act="reset" class="ghost">Reset Character</button><button data-act="save" class="ghost">Save now</button><button data-act="new" class="ghost">New Game</button></div>
      <h3>Settings</h3>
      <label class="set">Graphics<select data-set="quality"><option value="high">High (bloom, sharp shadows)</option><option value="low">Fast (best for laptops)</option></select></label>
      <label class="set">Music<input type="range" min="0" max="1" step="0.05" value="${s.music}" data-set="music"></label>
      <label class="set">Sound effects<input type="range" min="0" max="1" step="0.05" value="${s.sfx}" data-set="sfx"></label>
      <label class="set">Look sensitivity<input type="range" min="0.3" max="2.5" step="0.1" value="${s.sens}" data-set="sens"></label>
      <label class="set">Invert look<select data-set="invert"><option value="false">No</option><option value="true">Yes</option></select></label>
      <h3>Your outfit</h3><div class="outfits">${OUTFITS.map((o, i) => `<button data-outfit="${i}" class="${(s.outfit | 0) === i ? 'on' : ''}" style="background:linear-gradient(180deg,#${o[0].toString(16).padStart(6, '0')} 50%,#${o[1].toString(16).padStart(6, '0')} 50%)" aria-label="Outfit ${i + 1}"></button>`).join('')}</div>
      <h3>Save code</h3><textarea id="code" spellcheck="false" placeholder="Paste a save code to load it"></textarea>
      <div class="card" style="flex-direction:row;flex-wrap:wrap;gap:8px;margin-top:8px;background:none;border:0;padding:0"><button data-act="copy" class="ghost">Copy my save code</button><button data-act="load" class="ghost">Load pasted code</button></div>
      <h3>Controls</h3><p style="color:var(--soft);font-weight:700;margin:0">WASD move · drag mouse (or click to lock) to look · scroll zoom · Space jump (twice to double jump) · Shift sprint · 1–9 hold an item (again to put away) · E or click use / attack · I backpack · Shift = Shift Lock · right-drag to look · C collection · / chat · Esc menu</p>
    </div></div>`;
  },
  /* what to buy next on your current floor: generators first, then the tower part, then the Next Floor button */
  goal() {
    const S = E.S; if (!S || !S.claimed) return S && !S.claimed ? 'Next: <b>walk into an empty base</b> to claim it' : '';
    const e = S.era, cands = [];
    for (const it of F.items) { if (it.e !== e || (it.type !== 'gen' && it.type !== 'portal' && it.type !== 'rebirth') || S.owned.includes(it.id) || !F.available(it)) continue; cands.push([it.name, F.price(it), it.type === 'gen' ? 0 : 2]); }
    const np = E.tb && E.tb.partInfo(); if (np && np.f === e) cands.push([np.name, np.price, 1]);
    if (!cands.length) return '';
    cands.sort((a, b) => a[2] - b[2] || a[1] - b[1]); const [n, pr] = cands[0], ok = S.money >= pr;
    return `Next: <b>${esc(n)}</b> · <i class="${ok ? '' : 'no'}">${pr ? F.money(pr) : 'FREE'}</i>${ok ? ' · go step on it!' : ''}`;
  },
  P_servers() {
    const c = net.counts || [], rows = [];
    for (let i = 0; i < NSERV; i++) { const n = Math.min(MAXP, (c[i] | 0) + (i === net.server && !(c[i] | 0) ? 1 : 0)), mine = i === net.server, full = n >= MAXP && !mine;
      rows.push(`<div class="srow ${mine ? 'me' : ''}"><b>Server ${i + 1}</b><div class="bar"><i style="width:${n / MAXP * 100}%"></i></div><span class="n">${n}/${MAXP}</span>${mine ? '<button class="ghost" disabled>You are here</button>' : `<button data-srv="${i}" ${full ? 'disabled' : ''}>${full ? 'Full' : 'Join'}</button>`}</div>`); }
    const on = !!net.lobby;
    return `<div class="panel" style="width:min(560px,100%)">${this.head('Servers', 'Each server holds 10 bases. Free bases are filled by bots.')}<div class="body">${on ? rows.join('') + '<div class="card" style="flex-direction:row;gap:8px;background:none;border:0;padding:0"><button data-srv="quick">Quick Join</button></div>' : '<p style="font-weight:700">You are playing offline. Servers need the online version of the game.</p>'}</div></div>`;
  },
  P_pack() { return packHTML(this.head('Backpack', 'Your weapons and gear — choose what goes on keys 1–9')); },
  P_rebirth() { return `<div class="panel" style="width:min(520px,100%)">${this.head('Rebirth?', 'Start again from the Stone Age — stronger')}<div class="body"><p style="font-weight:700">Your generators, money and floors reset. You keep your weapons and gear, and gain a permanent <b style="color:var(--gold)">×${(1 + 0.75 * (E.S.rebirths + 1)).toFixed(2)}</b> income boost.</p><div style="display:flex;gap:8px"><button data-act="dorebirth">Rebirth now</button><button data-act="close" class="ghost">Not yet</button></div></div></div>`; },
  afterRender() { if (E.panel === 'pack') bindPack($('panel')); if (E.panel === 'menu') { const s = E.S.settings; for (const el of $('panel').querySelectorAll('select[data-set]')) el.value = String(s[el.dataset.set]); } },
  click(e) {
    if (e.target.id === 'panel') { this.close(); E.resume(); return; }
    const t = e.target.closest('button'); if (!t) return; E.audio.click();
    const d = t.dataset;
    if (d.srv != null) { const n = d.srv === 'quick' ? pickServer() : +d.srv; if (n !== net.server) { joinServer(n).then(() => { this.toast && this.toast(`Joined Server ${n + 1}`); }); } this.close(); E.resume(); return; }
    if (d.act === 'close') { this.close(); E.resume(); }
    else if (d.act === 'reset') { this.close(); E.resume(); E.resetChar && E.resetChar(); }
    else if (d.act === 'save') { E.save(); this.toast('Saved', 'good'); }
    else if (d.act === 'new') { if (d.sure) { E.newGame(); this.close(); E.resume(); } else { d.sure = 1; t.textContent = 'Click again to wipe your factory'; t.className = 'warn'; } }
    else if (d.act === 'copy') { const c = btoa(unescape(encodeURIComponent(E.serialize()))); $('code').value = c; navigator.clipboard?.writeText(c).then(() => this.toast('Save code copied', 'good'), () => this.toast('Select the code below and copy it')); }
    else if (d.act === 'load') { try { const s = decodeURIComponent(escape(atob($('code').value.trim()))); if (E.load(s)) { this.close(); this.toast('Factory loaded', 'good'); E.resume(); } } catch (err) { this.toast('That code is not valid', 'bad'); } }
    else if (d.act === 'dorebirth') { this.close(); const r = F.tryBuy(F.byId.rebirth); if (!r.ok) this.toast(r.why, 'bad'); }
    else if (d.robux) { E.audio.error(); this.toast('Store items are coming soon!', 'bad'); }
    else if (d.buy) { const it = F.byId[d.buy]; const r = F.tryBuy(it); if (!r.ok) { E.audio.error(); this.toast(r.why, 'bad'); } if (E.panel) this.render(); }
    else if (d.up) { if (F.buyUpgrade(this.upEra, d.up)) { E.audio.buy(this.upEra); this.toast(`${F.UPG[d.up].name} upgraded`, 'good'); } else E.audio.error(); this.render(); }
    else if (d.shopera !== undefined) { this.shopEra = +d.shopera; this.render(); }
    else if (d.upera !== undefined) { this.upEra = +d.upera; this.render(); }
    else if (d.go !== undefined) { this.close(); if (d.go === 'ground') E.goGround(); else E.travel(+d.go); }
    else if (d.act === 'pack') { this.open('pack'); return; }
    else if (d.outfit !== undefined) { E.S.settings.outfit = +d.outfit; setOutfit(E.player.rig, +d.outfit); E.save(); this.render(); }
    else if (d.part) { const r = E.buyPart(); if (!r.ok) { E.audio.error(); this.toast(r.why, 'bad'); } if (E.panel) this.render(); }
    this.afterRender();
  },
  input(e) { const k = e.target.dataset.set; if (!k) return; let v = e.target.value; if (['music', 'sfx', 'sens'].includes(k)) v = +v; if (k === 'invert') v = v === 'true'; E.S.settings[k] = v; E.applySettings(); },
  mini() {
    const c = $('mini'); if (!c || c.offsetParent === null) return; const g = c.getContext('2d'), W = c.width, p = E.player.pos, R = 60, s = W / (R * 2);
    g.clearRect(0, 0, W, W); g.save(); g.beginPath(); g.roundRect(0, 0, W, W, 36); g.clip();
    g.fillStyle = 'rgba(12,16,24,.9)'; g.fillRect(0, 0, W, W);
    g.translate(W / 2, W / 2); g.rotate(E.camRig.yaw); g.translate(-W / 2, -W / 2);
    const P = (x, z) => [(x - p.x + R) * s, (z - p.z + R) * s];
    for (const Z of F.zones) { if (!E.zoneOpen(Z.e) || Math.abs(Z.o.y - p.y) > 6) continue; const [x, z] = P(Z.o.x - 28, Z.o.z - 23); g.fillStyle = ERAS[Z.e].accent + '44'; g.fillRect(x, z, 56 * s, 46 * s); g.strokeStyle = ERAS[Z.e].accent; g.lineWidth = 3; g.strokeRect(x, z, 56 * s, 46 * s); for (const L of Z.lanes) if (L.active) { const [a, b] = P(L.x0, L.z); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(a, b - 3, 34 * s, 6); } }
    for (const pd of F.allPads) if (pd.shown && Math.abs(pd.g.position.y - p.y) < 6) { const [x, z] = P(pd.g.position.x, pd.g.position.z); g.fillStyle = pd.afford ? '#4ee38a' : '#ff6a5a'; g.beginPath(); g.arc(x, z, 6, 0, 7); g.fill(); }
    { const [x, z] = P(-28, -23); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.strokeRect(x, z, 56 * s, 46 * s); }
    for (const r of net.remotes.values()) { if (!r.rig.root.visible || Math.abs(r.pos.y - p.y) > 8) continue; const [x, z] = P(r.pos.x, r.pos.z); g.fillStyle = '#ff5a4a'; g.beginPath(); g.arc(x, z, 7, 0, 7); g.fill(); }
    for (const r of E.relicObjs) if (r.obj.visible && Math.hypot(r.obj.position.x - p.x, r.obj.position.z - p.z) < 25) { const [x, z] = P(r.obj.position.x, r.obj.position.z); g.fillStyle = '#ffd34a'; g.fillRect(x - 5, z - 5, 10, 10); }
    g.restore();
    g.save(); g.translate(W / 2, W / 2); g.rotate(Math.PI - (E.player.yaw - E.camRig.yaw)); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -16); g.lineTo(11, 12); g.lineTo(0, 6); g.lineTo(-11, 12); g.closePath(); g.fill(); g.restore();
  },
};
