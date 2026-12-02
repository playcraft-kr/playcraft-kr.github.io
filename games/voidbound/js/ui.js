// VOIDBOUND — 화면: HUD, 안내, 보이드 아카이브(홀로그램), 대화, 회의, 건축 패널
import * as THREE from 'three';
import { ITEMS, RESEARCH } from './items.js';
import { PIECES, MATS } from './building.js';
import { CATS, DB, byId, recipeStatus, gateHints, fieldTarget } from './recipes.js';
import { ROLES } from './npc.js';
import { ISLANDS, ACTS } from './story.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ICON = {
  hands: '<path d="M7 13V6a1.5 1.5 0 013 0v5m0-6a1.5 1.5 0 013 0v6m0-5a1.5 1.5 0 013 0v6m0-3a1.5 1.5 0 013 0v5c0 4-3 7-7 7s-6-2-7-5l-2-4a1.5 1.5 0 012.5-1.5L7 15"/>',
  stone: '<path d="M5 15c0-5 3-9 7-9s7 4 7 9c0 3-3 4-7 4s-7-1-7-4z"/><path d="M12 19v3" stroke-dasharray="1 2"/>',
  seed: '<path d="M12 4c4 3 5 8 0 16-5-8-4-13 0-16z"/>',
  rootseed: '<circle cx="12" cy="13" r="5"/><path d="M12 8V4M9 5l3 3 3-3"/>',
  food: '<path d="M12 7c4 0 6 3 6 7s-3 6-6 6-6-2-6-6 2-7 6-7z"/><path d="M12 7c0-2 1-3 3-3"/>',
};
const ST_LABEL = { ready: 'Can make now', station: 'Materials ready · craft beside the workbench', partial: 'Not enough materials', locked: 'Locked', unknown: 'Unidentified record', done: 'Already owned' };
const stLabel = I => I.st === 'station' && I.e.effect === 'field' ? 'Materials ready · upgrade beside the generator' : I.st === 'station' && I.e.effect === 'stone' ? 'Materials ready · set down the Weeping Stone first' : ST_LABEL[I.st];
// 재료를 어디서 구하는지
const SOURCE = { dirt: 'pick up drifting debris with E', stone: 'pick up drifting debris with E', wood: 'cut trees or pick up drifting debris', fiber: 'from drifting debris or trees', crystal: 'from drifting debris (sometimes)', ore: 'from drifting debris after nightfall', fruit: 'pick from a glowpear tree', tuber: 'grow in a planter', seed: 'from glowpear trees or drifting debris', rootseed: 'from glowpear trees or drifting debris', relic: 'from drifting debris (rare)' };
const RANK = { ready: 0, station: 1, partial: 2, done: 3, locked: 4, unknown: 5 };
const DIM = { w: 'Width', d: 'Depth', h: 'Height', r: 'Radius', a: 'Arc', l: 'Length' };
const TASK = { build: 'Building', gather: 'Gathering', drink: 'Drinking', eat: 'Meal', sleep: 'Sleeping', fetch: 'Fetching water', water: 'Watering', harvest: 'Harvest', pick: 'Picking fruit', plant: 'Sowing', catch: 'Catching water', craft: 'Crafting', pour: 'Pouring water', research: 'Research', maintain: 'Attuning crystal', chat: 'Chatting', shelter: 'Sheltering', idle: 'Rest' };
const TABS = [['recipes', 'Crafting'], ['research', 'Research'], ['people', 'Residents'], ['log', 'Log'], ['void', 'The Void'], ['help', 'Help']];

export class UI {
  constructor(G) {
    this.G = G; this.tab = 'recipes'; this.cat = 'all'; this.sel = null; this.modal = null; this.meetingSpeaker = null;
    this.bubbles = new Map(); this.marks = new Map(); this.logFilter = 'all'; this.newCount = 0; this.fresh = new Set(); this.dirty = true; this.crafting = null;
    for (const ev of ['inv', 'discover', 'built', 'researchDone', 'removed', 'waterCaught']) G.on(ev, () => { this.dirty = true; });
    $('aclose').onclick = () => this.closeAll();
    $('anav').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (!b) return; this.tab = b.dataset.tab; G.audio.ui('tick'); this.renderArchive(true); });
    const body = $('abody');
    body.addEventListener('click', e => {
      const t = e.target.closest('[data-cat],[data-sel],[data-act]'); if (!t) return;
      if (t.dataset.cat) { this.cat = t.dataset.cat; G.audio.ui('tick'); this.renderArchive(false); }
      else if (t.dataset.sel) {
        const id = t.dataset.sel, now = performance.now();
        if (this._lastClick && this._lastClick[0] === id && now - this._lastClick[1] < 450) { this._lastClick = null; this.craft(id); }
        else { this._lastClick = [id, now]; this.select(id); G.audio.ui('tick'); }
      } else this.act(t.dataset.act, t.dataset.arg);
    });
    body.addEventListener('change', e => { const s = e.target.closest('select[data-role]'); if (!s) return; const n = G.pop.list.find(x => x.id == s.dataset.role); this.toast(G.pop.setRole(n, s.value), n.name); });
    $('astage').addEventListener('click', e => { const b = e.target.closest('[data-craft]'); if (b) this.craft(b.dataset.craft); });
    // 왼쪽 빈 공간을 끌면 장치를 든 모습을 돌려 볼 수 있다
    const av = $('aview'); let drag = null;
    av.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; av.setPointerCapture(e.pointerId); });
    av.addEventListener('pointermove', e => { if (!drag) return; const P = G.player; P.inspYaw -= (e.clientX - drag[0]) * 0.006; P.inspPitch = Math.max(-0.3, Math.min(0.9, P.inspPitch + (e.clientY - drag[1]) * 0.004)); drag = [e.clientX, e.clientY]; });
    av.addEventListener('pointerup', () => drag = null);
    av.addEventListener('wheel', e => { const P = G.player; P.inspDist = Math.max(0.9, Math.min(3.2, P.inspDist + Math.sign(e.deltaY) * 0.15)); }, { passive: true });
  }
  // ---- 알림 -------------------------------------------------------------------
  toast(text, title = '', kind = '') {
    const box = $('toasts'), el = document.createElement('div');
    el.className = `toast panel ${kind}`; el.innerHTML = `${title ? `<small>${esc(title)}</small>` : ''}${esc(text)}`;
    box.prepend(el); while (box.children.length > 4) box.lastChild.remove();
    setTimeout(() => { el.style.transition = 'opacity .6s'; el.style.opacity = 0; setTimeout(() => el.remove(), 700); }, 5000 + text.length * 45);
  }
  pickup(type, n) { if (n > 0) this.toast(`+${n} ${ITEMS[type].name}`, this.G.flags.firstOf[type] ? '' : 'New material found', this.G.flags.firstOf[type] ? '' : 'gold'); this.G.flags.firstOf[type] = true; }
  prompt(html, progress) {
    const p = $('prompt');
    if (!html) { p.classList.add('hide'); return; }
    p.classList.remove('hide'); if (this._lastPrompt !== html) { $('ptxt').innerHTML = html; this._lastPrompt = html; }
    const pb = $('pbar');
    if (progress == null) pb.classList.add('hide'); else { pb.classList.remove('hide'); pb.firstElementChild.style.width = `${Math.min(100, progress * 100)}%`; }
  }
  fade(v) { $('fade').style.opacity = v; }
  vignette(v) { $('vign').style.boxShadow = `inset 0 0 ${120 + v * 200}px rgba(120,40,90,${v})`; }
  // ---- HUD ---------------------------------------------------------------------
  update(dt) {
    const G = this.G, P = G.player;
    if (this.modal === 'archive' && this.tab === 'void') { this._mapT = (this._mapT || 0) - dt; if (this._mapT < 0) { this._mapT = 0.25; this.updateMap(); } }
    const bar = (id, tid, v) => { $(id).style.width = `${v}%`; $(tid).textContent = Math.round(v); };
    bar('vH', 'tH', P.health); bar('vT', 'tT', P.thirst); bar('vF', 'tF', P.hunger); bar('vE', 'tE', P.energy);
    const T = G.time;
    $('cDay').textContent = `Day ${T.day}`; $('cPh').textContent = `${T.phaseName}${T.scale > 1 ? ` · ${T.scale}× speed` : ''}`;
    $('cArc').style.width = `${T.t * 100}%`;
    const dd = n => n === 0 ? 'Today' : `in ${n} days`;
    $('cA').textContent = dd(T.daysUntil(5, 0.24)); $('cM').textContent = dd(T.daysUntil(10, 0.33));
    const ds = G.storm.daysUntil; $('cS').textContent = G.storm.active ? 'Now!' : dd(ds); $('cS').style.color = ds <= 3 || G.storm.active ? '#ff8a7a' : '';
    const sb = $('storm');
    if (G.storm.active) { sb.classList.remove('hide'); sb.innerHTML = `Void Storm · island stability <b>${Math.round(G.island.stability)}%</b> · protection ${Math.round(G.storm.protection * 100)}%`; }
    else if (G.storm.warning) { sb.classList.remove('hide'); sb.textContent = `Storm omen: the dust quickens and the crystal flickers — Void Storm in ${ds} day(s)`; }
    else sb.classList.add('hide');
    this.hbT = (this.hbT || 0) - dt;
    if (this.hbT < 0) { this.hbT = 0.25; this.drawHotbar(); this.drawRes(); this.drawGuide(); if (this.dirty) this.refresh(); this.placeToasts(); }
    this.drawBubbles(); this.drawMarks();
    $('mousehint').classList.toggle('hide', !!this.modal || G.paused || G.input.dragLook || document.pointerLockElement === $('c') || !!G.cinematic);
    if (this.modal === 'archive') this.fillThumbs();
  }
  drawHotbar() {
    const P = this.G.player, h = P.hotbar;
    const html = h.map((s, i) => `<div class="slot ${i === Math.min(P.slot, h.length - 1) ? 'on' : ''}"><span class="k">${i + 1}</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4">${ICON[s.id] || ''}</svg>${esc(s.label)}${s.n != null ? `<span class="n">${s.n}</span>` : ''}</div>`).join('');
    if (html !== this._hb) { $('hotbar').innerHTML = html; this._hb = html; }
  }
  drawRes() {
    const G = this.G, inv = G.inv.items;
    const ids = Object.keys(ITEMS).filter(k => inv[k] > 0 && !['seed', 'rootseed'].includes(k));
    let html = ids.slice(0, 7).map(k => `<span class="chip" style="border-color:${ITEMS[k].color}55">${ITEMS[k].name}<b>${inv[k]}</b></span>`).join('');
    if (ids.length > 7) html += `<span class="chip" style="opacity:.75">+${ids.length - 7} more · Tab → Residents</span>`;
    const w = G.water.capacity(); if (w) html += `<span class="chip" style="border-color:#63c8f066">Stored water<b>${Math.floor(G.water.total())}/${w}</b></span>`;
    if (html !== this._res) { $('res').innerHTML = html; this._res = html; }
    const b = $('abadge'); b.textContent = this.newCount; b.classList.toggle('hide', !this.newCount);
  }
  drawGuide() {
    const list = this.G.story.activeObjectives(), o = list[0];
    const html = o ? `<small>What to do now</small><b>${esc(o.text)}</b>${o.hint ? `<span>${o.hint}</span>` : ''}` : '';
    if (html !== this._guide) { $('guide').innerHTML = html; $('guide').classList.toggle('hide', !o); this._guide = html; }
    const rest = list.slice(1).map(x => `<div class="q">${esc(x.text)}</div>`).join('');
    if (rest !== this._obj) { $('objList').innerHTML = rest; $('obj').classList.toggle('hide', !rest); this._obj = rest; }
  }
  // 알림은 달력 바로 밑에서 시작한다 (달력 높이가 바뀌어도 가리지 않게)
  placeToasts() {
    const t = $('toasts'); if (document.body.classList.contains('arch')) { t.style.top = ''; return; }
    const c = $('cal').getBoundingClientRect(); if (!c.height) return;
    let top = c.bottom + 10;
    const tw = t.offsetWidth || 260;
    for (const id of ['guide', 'buildhud']) { // 좁은 화면: 안내·건축 정보와 나란히 겹치면 그 밑으로
      const g = $(id), gr = g.offsetParent ? g.getBoundingClientRect() : null;
      if (gr && gr.height && gr.right > innerWidth - 8 - tw && gr.top < top + 40) top = Math.max(top, gr.bottom + 10);
    }
    t.style.top = `${Math.round(top)}px`;
  }
  drawBubbles() {
    const G = this.G, box = $('say'), cam = G.camera, w = innerWidth, h = innerHeight, seen = new Set(), list = [];
    for (const n of G.pop.list) {
      if (!n.say || G.meeting.active || this.modal === 'archive') continue;
      const p = n.pos.clone().add(new THREE.Vector3(0, 2.05, 0)).project(cam), d = n.pos.distanceTo(G.player.pos);
      if (p.z > 1 || d > 14) continue;
      list.push({ n, p, d });
    }
    // 가까운 사람부터 자리를 잡는다. 겹치면 위로 쌓고, 그래도 자리가 없으면 먼 사람의 말풍선은 잠시 숨긴다.
    list.sort((a, b) => a.d - b.d);
    const placed = [], avoid = [];
    for (const id of ['toasts', 'cal', 'vitals', 'guide', 'obj']) { const el = $(id); if (el && el.offsetParent) for (const r of (id === 'toasts' ? [...el.children].map(c => c.getBoundingClientRect()) : [el.getBoundingClientRect()])) if (r.width) avoid.push(r); }
    const hit = (a, b) => a.left < b.right + 4 && a.right > b.left - 4 && a.top < b.bottom + 4 && a.bottom > b.top - 4;
    for (const { n, p } of list) {
      let el = this.bubbles.get(n.id);
      if (!el) { el = document.createElement('div'); el.className = 'bub'; box.appendChild(el); this.bubbles.set(n.id, el); }
      const html = `<b>${esc(n.name.split(' ')[0])}</b>${esc(n.say)}`; if (el._h !== html) { el.innerHTML = html; el._h = html; el._w = 0; }
      if (!el._w) { el._w = el.offsetWidth || 160; el._hh = el.offsetHeight || 40; }
      const x = (p.x * 0.5 + 0.5) * w; let y = (-p.y * 0.5 + 0.5) * h, ok = false;
      for (let k = 0; k < 4; k++) {
        const r = { left: x - el._w / 2, right: x + el._w / 2, top: y - el._hh, bottom: y };
        const o = placed.find(q => hit(r, q));
        if (!o) { ok = !avoid.some(q => hit(r, q)); if (ok) placed.push(r); break; }
        y = o.top - 6;
      }
      el.style.left = `${x}px`; el.style.top = `${y}px`; el.style.opacity = ok ? Math.min(1, n.sayT) : 0;
      seen.add(n.id);
    }
    for (const [id, el] of this.bubbles) if (!seen.has(id)) { el.remove(); this.bubbles.delete(id); }
  }
  // 세계 속 표지: 떠내려오는 조각, 눈물의 돌, 도움이 필요한 사람
  drawMarks() {
    const G = this.G, box = $('marks'), cam = G.camera, w = innerWidth, h = innerHeight, P = G.player.pos, seen = new Set();
    const list = [];
    if (!this.modal && !G.meeting.active && !G.cinematic) {
      for (const d of G.debris.list) { const dist = d.obj.position.distanceTo(P); if (dist < 22) list.push({ id: 'd' + d.uid, pos: d.obj.position, text: `${ITEMS[d.type].name}${dist < 3.6 ? ' · E' : ` · ${Math.round(dist)}m`}`, color: ITEMS[d.type].color, near: dist < 3.6 }); }
      if (G.water.stonePlaced) { const s = G.water.stone.position; if (s.distanceTo(P) < 9) list.push({ id: 'stone', pos: s.clone().setY(s.y + 0.75), text: `Weeping Stone${G.water.level > 1 ? ' ' + 'ⅠⅡⅢ'[G.water.level - 2] : ''} · next drop in ${Math.max(0, Math.ceil(G.water.timer))}s`, color: '#7fd0f0' }); }
      for (const I of ISLANDS) if (I.dir !== undefined && G.flags.islands[I.id] && !(G.flags.merged || {})[I.id]) { const ip = G.story.islandMeshes[I.id] ? G.story.islandMeshes[I.id].g.position : new THREE.Vector3(Math.cos(I.dir) * I.dist, I.h, Math.sin(I.dir) * I.dist); const tr = ((G.flags.visits || {})[I.id] || {}).trust; list.push({ id: 'i' + I.id, pos: ip, text: `${I.name} · ${Math.round(Math.hypot(ip.x - P.x, ip.z - P.z))}m${tr ? ` · trust ${tr}` : ''}`, color: I.color }); }
      if (G.flight && G.flight.ship && Math.hypot(P.x, P.z) > 30) list.push({ id: 'home', pos: G.island.arrival.clone(), text: `Our island · ${Math.round(Math.hypot(P.x, P.z))}m`, color: '#63f0dc' });
      if (G.flight) for (const v of G.flight.islanders()) if (v.leader && v.pos.distanceTo(P) < 60) list.push({ id: 'lead' + v.I.id, pos: v.pos.clone().setY(v.pos.y + 2.1), text: `Chief ${v.name} · trade`, color: '#e0b86a', near: v.pos.distanceTo(P) < 2.6 });
      if (G.story.gaze) list.push({ id: 'gaze', pos: G.story.gaze.pos, text: `Scanning with the lens… ${Math.round(G.story.gaze.k * 100)}%`, color: '#bfe9ff', near: true });
      for (const n of G.pop.list) { if (n.state === 'dazed') list.push({ id: 'n' + n.id, pos: n.pos.clone().setY(n.pos.y + 1.2), text: 'Collapsed person · go and press E', color: '#e0b86a', near: true }); else if (n.state === 'falling') list.push({ id: 'n' + n.id, pos: n.pos.clone(), text: 'Someone is falling', color: '#e0b86a' }); }
    }
    for (const m of list) {
      const p = m.pos.clone().project(cam); let x = p.x, y = p.y, off = false;
      if (p.z > 1) { x = -x; y = -y; off = true; }
      if (Math.abs(x) > 0.92 || Math.abs(y) > 0.86 || off) { const k = Math.max(Math.abs(x) / 0.92, Math.abs(y) / 0.86, 1e-3); x /= k; y /= k; off = true; }
      let el = this.marks.get(m.id);
      if (!el) { el = document.createElement('div'); el.className = 'mark'; el.innerHTML = '<i></i><span></span>'; box.appendChild(el); this.marks.set(m.id, el); }
      if (el._t !== m.text) { el.lastChild.textContent = m.text; el._t = m.text; }
      el.style.left = `${(x * 0.5 + 0.5) * w}px`; el.style.top = `${(-y * 0.5 + 0.5) * h}px`; el.style.color = m.color; el.classList.toggle('near', !!m.near); el.classList.toggle('off', off);
      seen.add(m.id);
    }
    for (const [id, el] of this.marks) if (!seen.has(id)) { el.remove(); this.marks.delete(id); }
  }
  // ---- 건축 패널 -----------------------------------------------------------------
  buildHud(on) { $('buildhud').classList.toggle('hide', !on); $('cross').style.borderColor = on ? '#63f0dc' : ''; }
  buildHudUpdate(B, cost) {
    const G = this.G, d = PIECES[B.sel], c = B.cfg;
    const dims = Object.entries(c.dims).filter(([k]) => k !== 'seed').map(([k, v]) => `${DIM[k] || k} ${k === 'a' ? v + '°' : (+v).toFixed(2) + 'm'}`).join(' · ');
    const costs = Object.entries(cost).map(([k, v]) => `<span class="${(k === 'water' ? G.water.total() : G.inv.get(k)) >= v ? 'ok' : 'bad'}">${k === 'water' ? 'Water' : ITEMS[k].name} ${k === 'water' ? Math.floor(G.water.total()) : G.inv.get(k)}/${v}</span>`).join(' · ');
    const adj = (d.adj || []).map((a, i) => `<kbd>${['Z/X', 'C/V', '[/]'][i]}</kbd> ${DIM[a[0]]}`).join(' ');
    const html = `<h3>Place: ${d.name}</h3>
      <div class="row"><span>Material</span><b>${d.mats ? MATS[c.mat].label : 'Fixed'}</b></div>
      <div class="row"><span>Size</span><b>${dims || '—'}</b></div>
      <div class="row"><span>Rotation</span><b>${Math.round(((B.cur ? B.cur.yaw : c.yaw) * 180 / Math.PI % 360 + 360) % 360)}°${c.tilt ? ` · tilt ${Math.round(c.tilt * 57)}°` : ''}${c.lift ? ` · height ${c.lift.toFixed(1)}m` : ''}</b></div>
      <div class="row"><span>Materials (have/need)</span><b>${B.carrying ? 'Moving — costs no materials' : costs}</b></div>
      <div class="row"><span>Status</span><b class="${B.valid ? 'ok' : 'bad'}">${B.valid ? B.reason : ''}</b></div>${B.valid ? '' : `<div class="bad" style="margin:2px 0 4px">${B.reason}</div>`}
      <div class="kb"><kbd>Click</kbd> place · <kbd>Wheel</kbd> rotate · <kbd>R/F</kbd> raise/lower<br>${adj}${d.tilt ? ' <kbd>Y/H</kbd> tilt' : ''}${d.mats ? ' · <kbd>T</kbd> change material' : ''}<br>Look near another structure and it snaps into place · <kbd>G</kbd> auto-snap ${c.snap ? 'on' : 'off'} · <kbd>Del</kbd> demolish what you look at · <kbd>Right-click</kbd> finish</div>`;
    if (html !== this._bh) { $('buildhud').innerHTML = html; this._bh = html; }
  }
  // ---- 보이드 아카이브 --------------------------------------------------------------
  info(e) {
    const G = this.G; let name, desc, cost, mat = null, key, outN = '';
    if (e.effect) { name = e.name; desc = e.desc; cost = Object.assign({}, e.in); key = e.iconKey || `item:${e.icon}`; }
    else if (e.kind === 'item') { const o = Object.keys(e.out)[0]; name = e.name || ITEMS[o].name; desc = ITEMS[o].desc; cost = Object.assign({}, e.in); if (e.out[o] > 1) outN = ` ×${e.out[o]}`; key = `item:${o}`; }
    else {
      const d = PIECES[e.id]; name = d.name; desc = d.desc;
      if (d.mats) { const ok = d.mats.filter(m => G.build.matOK(m)); mat = ok.find(m => G.inv.has(G.build.cost(e.id, m))) || ok[0] || d.mats[0]; }
      cost = G.build.cost(e.id, mat); key = `build:${e.id}:${mat || ''}`;
    }
    return { e, name, desc, cost, mat, key, outN, st: recipeStatus(G, e, cost) };
  }
  rows() { return DB.map(e => this.info(e)).filter(I => I.st !== 'hidden'); }
  // 재료가 바뀔 때마다 다시 분석한다
  refresh() {
    const G = this.G; this.dirty = false;
    const rows = this.rows(), seen = G.flags.craftSeen || (G.flags.craftSeen = {});
    const fresh = rows.filter(I => I.st === 'ready' && !seen[I.e.id]);
    if (fresh.length) {
      fresh.forEach(I => { seen[I.e.id] = true; this.fresh.add(I.e.id); });
      if (this.modal !== 'archive') {
        this.newCount += fresh.length; G.device && G.device.ping(); G.audio.ui('scan');
        this.toast(`${fresh.slice(0, 3).map(I => I.name).join(', ')}${fresh.length > 3 ? ` and ${fresh.length - 3} more` : ''} — press Tab to see.`, 'Archive: new things you can make', 'gold');
      }
    }
    // 실제로 달라진 것이 있을 때만 다시 그린다
    const sig = rows.map(I => I.e.id + I.st).join() + JSON.stringify(G.inv.items) + Math.floor(G.water.total()) + this.tab;
    if (this.modal === 'archive' && sig !== this._sig) this.renderArchive(false);
    this._sig = sig;
  }
  openArchive(tab, cat) {
    const G = this.G; if (tab) this.tab = tab; if (cat) this.cat = cat; this.modal = 'archive';
    if (G.build.active) G.build.cancel();
    G.flags.archiveOpened = true;
    const a = $('archive'); a.classList.remove('hide', 'closing'); document.body.classList.add('arch'); document.exitPointerLock?.();
    G.player.inspYaw = -0.55; G.player.inspPitch = 0.14; G.player.inspDist = 2.1;
    G.audio.ui('archive'); setTimeout(() => G.audio.ui('scan'), 250);
    this.renderArchive(true); this.newCount = 0;
  }
  closeAll() {
    const a = $('archive');
    if (this.modal === 'archive') { a.classList.add('closing'); this.G.audio.ui('close'); setTimeout(() => { if (this.modal !== 'archive') a.classList.add('hide'); }, 260); this.fresh.clear(); }
    else a.classList.add('hide');
    $('dialog').classList.add('hide'); document.body.classList.remove('arch');
    this.modal = null; this.G.input.relock();
  }
  renderArchive(anim) {
    const G = this.G;
    $('aact').textContent = ACTS[G.story.act];
    $('anav').innerHTML = TABS.map(([k, l]) => `<button data-tab="${k}" class="${this.tab === k ? 'on' : ''}">${l}</button>`).join('');
    const holo = $('holo'), body = $('abody'), keep = body.querySelector('.rlist')?.scrollTop || 0;
    holo.classList.toggle('wide', this.tab !== 'recipes'); $('astage').classList.toggle('hide', this.tab !== 'recipes');
    body.innerHTML = this['tab_' + this.tab]();
    const rl = body.querySelector('.rlist'); if (rl) rl.scrollTop = keep;
    if (anim) { holo.classList.remove('scan'); void holo.offsetWidth; holo.classList.add('scan'); clearTimeout(this._scanT); this._scanT = setTimeout(() => holo.classList.remove('scan'), 1100); }
    if (this.tab === 'recipes') this.drawStage();
  }
  act(a, arg) {
    const G = this.G;
    if (a === 'research') { if (G.research.start(arg)) this.renderArchive(false); }
    else if (a === 'map') { this.mapNear = arg === 'near'; this.renderArchive(false); }
    else if (a === 'log') { this.logFilter = arg; this.renderArchive(false); }
    else if (a === 'automake') { G.pop.autoMake = !G.pop.autoMake; this.renderArchive(false); }
    else if (a === 'ready') { this.onlyReady = !this.onlyReady; this.renderArchive(false); }
  }
  select(id) {
    this.sel = id;
    $('abody').querySelectorAll('.rt').forEach(el => el.classList.toggle('sel', el.dataset.sel === id));
    this.drawStage(true);
  }
  // 더블클릭 또는 버튼: 실제로 재료를 쓰고 물건을 만든다 (설치물은 설치 모드로)
  craft(id) {
    const G = this.G, e = byId(id), I = this.info(e);
    this.select(id);
    if (this.crafting) return;
    if (I.st !== 'ready') { G.audio.ui('deny'); this.toast(I.st === 'partial' ? 'Not enough materials. Check what\'s missing under the hologram in the middle.' : I.st === 'station' ? (e.effect === 'field' ? 'Stand close (within 9m) to the field generator you want to upgrade, then open the Archive.' : e.effect ? 'Set the Weeping Stone on the ground first.' : 'You must open the Archive right beside a workbench to make this.') : I.st === 'done' ? 'You already have it.' : 'This record can\'t be made yet.', 'Archive', 'red'); return; }
    if (e.kind === 'build') { this.closeAll(); if (I.mat) G.build.cfg.mat = I.mat; G.build.select(e.id); this.toast('Look where you want it and click. After placing, hold E to finish building.', `Place: ${I.name}`); return; }
    if (!G.inv.take(I.cost)) return;
    this.crafting = id; G.audio.ui('craft'); if (G.preview) G.preview.spin = 14; this.drawStage();
    setTimeout(() => {
      for (const k in e.out) G.inv.add(k, e.out[k]);
      this.crafting = null; G.audio.ui('built');
      if (e.effect === 'flag') { G.flags[e.flag] = e.max ? (G.flags[e.flag] || 0) + 1 : true; this.toast(e.desc, `${e.name} done`, 'gold'); }
      else if (e.effect === 'fert') { G.flags.fertUntil = G.time.day + 3; this.toast('All crops and trees grow 1.6× faster for three days.', 'Sulfur fertilizer spread', 'gold'); }
      else if (e.effect === 'field') { const p = fieldTarget(G, e.level); if (p) { p.setFieldLevel(e.level); G.fx.sparks(p.pos.clone().setY(p.pos.y + 1.4), 60); this.toast(`The field barrier's radius is now ${p.range}m.`, 'Field Upgrade', 'gold'); } }
      else if (e.effect === 'stone') { G.water.upgrade(e.level); this.toast(`The Weeping Stone now makes a drop every ${G.water.interval} seconds.`, 'The stone has awakened', 'gold'); }
      else if (!e.effect) this.toast(`${Object.entries(e.out).map(([k, v]) => `${ITEMS[k].name} ×${v}`).join(', ')} done`, 'Crafted', 'gold');
      if (id === 'glider') this.toast('Jump off the island\'s edge with Space, then hold Space in the air to glide. Steer with W/A/S/D.', 'Glider', 'gold');
      if (id === 'lens') this.toast('Check the direction of the \'?\' marks on the map (Tab → Void), then keep the centre dot on the faint light in that dark for about 3 seconds. You will find the island.', 'Farsight Lens', 'gold'); G.emit('crafted', id);
      this.dirty = true; if (this.modal === 'archive') this.renderArchive(false);
    }, (e.time || 2) * 380);
  }
  ingredients(I) {
    const G = this.G;
    return Object.entries(I.cost).map(([k, v]) => {
      const water = k === 'water', own = water ? Math.floor(G.water.total()) : G.inv.get(k), lack = Math.max(0, v - own);
      const rec = !water && DB.find(r => r.kind === 'item' && r.out && r.out[k]), recOK = rec && this.info(rec).st !== 'hidden';
      const src = water ? 'collect in a water bowl with the Weeping Stone, rain catcher or condenser' : rec ? (recOK ? `Make it in the Archive — click to view` : 'Recipe unknown — needs research') : SOURCE[k] || '';
      return `<li class="${lack ? 'lack' : 'ok'}${recOK ? ' go' : ''}" ${recOK ? `data-go="${rec.id}"` : ''}><i style="background:${water ? '#63c8f0' : ITEMS[k].color}"></i><span>${water ? 'Stored water' : ITEMS[k].name}${lack && src ? `<small>${src}</small>` : ''}</span><b>${own} / ${v}</b>${lack ? `<em>${lack} short</em>` : '<em>enough</em>'}</li>`;
    }).join('');
  }
  // 가운데 홀로그램: 고른 물건의 3D 모습과 필요한 재료
  drawStage(spin) {
    const G = this.G, st = $('astage'), e = this.sel && byId(this.sel);
    if (!e) { st.querySelector('.sinfo').innerHTML = '<p class="dim">Click an entry in the list on the right.</p>'; G.preview && G.preview.set(null); return; }
    const I = this.info(e), unknown = I.st === 'unknown';
    const slot = st.querySelector('.sholo'); if (G.preview && G.preview.canvas.parentElement !== slot) slot.appendChild(G.preview.canvas);
    if (G.preview) { G.preview.set(unknown ? null : I.key); if (spin) G.preview.spin = 3; }
    slot.classList.toggle('unk', unknown);
    const hints = gateHints(G, e, k => PIECES[k].name);
    const busy = this.crafting === e.id;
    let btn;
    if (busy) btn = '<button disabled>Crafting…</button>';
    else if (I.st === 'ready') btn = `<button class="go" data-craft="${e.id}">${e.kind === 'build' ? 'Go and place it' : 'Make'}</button><span class="dim">You can also double-click it in the list</span>`;
    else btn = `<button disabled>${stLabel(I)}</button>`;
    st.querySelector('.sinfo').innerHTML = unknown
      ? `<h2>???</h2><div class="stl unknown">${ST_LABEL.unknown}</div><p>This record can't be read yet. Keep researching and exploring to unlock it.</p>`
      : `<h2>${esc(I.name)}${I.outN}</h2><div class="stl ${I.st}">${stLabel(I)}</div><p>${esc(I.desc)}</p>
         ${I.mat ? `<p class="dim">Material: ${MATS[I.mat].label} (press T while placing to change)</p>` : ''}
         <ul class="ing">${this.ingredients(I)}</ul>
         ${e.station ? '<p class="dim">Can only be made beside a workbench.</p>' : ''}
         ${hints.map(h => `<p class="lockh">${esc(h)}</p>`).join('')}
         <div class="sbtn">${btn}</div>`;
    st.querySelectorAll('[data-go]').forEach(li => li.onclick = () => this.select(li.dataset.go));
  }
  fillThumbs() {
    const G = this.G; if (!G.preview || !G.preview.ok) return;
    const imgs = $('abody').querySelectorAll('img[data-k]:not([src])');
    for (let i = 0; i < Math.min(2, imgs.length); i++) { const u = G.preview.thumb(imgs[i].dataset.k); if (u) imgs[i].src = u; else imgs[i].removeAttribute('data-k'); }
  }
  tab_recipes() {
    const G = this.G, rows = this.rows(), cat = this.cat;
    const list = rows.filter(I => cat === 'all' || I.e.cat === cat).filter(I => !this.onlyReady || I.st === 'ready').sort((a, b) => RANK[a.st] - RANK[b.st]);
    if (!list.some(I => I.e.id === this.sel)) this.sel = list[0] ? list[0].e.id : null;
    const chips = [['all', 'All'], ...CATS].map(([k, l]) => { const n = rows.filter(I => (k === 'all' || I.e.cat === k) && I.st === 'ready').length; return `<button class="cat ${cat === k ? 'on' : ''}" data-cat="${k}">${l}${n ? `<b>${n}</b>` : ''}</button>`; }).join('');
    const tiles = list.map((I, i) => {
      const unk = I.st === 'unknown', cached = !unk && G.preview && G.preview.thumbs.get(I.key);
      return `<button class="rt ${I.st} ${I.e.id === this.sel ? 'sel' : ''}" data-sel="${I.e.id}" style="--i:${Math.min(i, 14)}">${unk ? '<div class="q">?</div>' : `<img data-k="${I.key}" alt="" ${cached ? `src="${cached}"` : ''}>`}<span>${unk ? '???' : esc(I.name)}</span>${this.fresh.has(I.e.id) && I.st === 'ready' ? '<em>NEW</em>' : ''}</button>`;
    }).join('');
    const nReady = rows.filter(I => I.st === 'ready').length;
    return `<div class="rhead">You can make <b>${nReady}</b> thing(s) now <button class="mini ${this.onlyReady ? 'on' : ''}" data-act="ready">Available only</button></div>
      <div class="cats">${chips}</div>
      <div class="legend"><i class="ready"></i>Available <i class="partial"></i>Missing materials <i class="locked"></i>Locked</div>
      <div class="rlist">${tiles || '<p class="dim">No records in this category yet.</p>'}</div>
      <div class="rfoot">Click once: view as a hologram in the middle · <b>Double-click: make</b></div>`;
  }
  formula(cost) {
    const G = this.G;
    return `<div class="cost">${Object.entries(cost).map(([k, v]) => `<span class="${(k === 'water' ? G.water.total() : G.inv.get(k)) >= v ? '' : 'lack'}">${k === 'water' ? 'Water' : ITEMS[k].name} ${k === 'water' ? Math.floor(G.water.total()) : G.inv.get(k)}/${v}</span>`).join('')}</div>`;
  }
  tab_research() {
    const G = this.G, R = G.research, f = G.flags.research, desk = G.build.count('desk');
    let html = `<h2>Research</h2><p class="lead">${desk ? 'After starting a research, hold E at the research desk to make progress. Researcher residents help.' : 'You need a research desk to do research. Building the desk takes a Carved Relic.'}</p>`;
    if (R.current) html += `<div class="card" style="border-color:var(--violet)"><span class="tag">In progress</span><h4>${R.current.name}</h4><p>${esc(R.current.desc)}</p><div class="prog"><i style="width:${R.progress() * 100}%"></i></div><p>Insight ${Math.floor(R.points)} / ${R.current.pts}</p></div>`;
    const av = R.available();
    html += `<h3>Research you can start</h3><div class="grid">` + (av.map(r => `<div class="card"><span class="tag">Insight ${r.pts}</span><h4>${r.name}</h4><p>${esc(r.desc)}</p>${this.formula(r.cost)}<button data-act="research" data-arg="${r.id}" ${!desk || R.current || !G.inv.has(r.cost) ? 'disabled' : ''}>Start research</button></div>`).join('') || '<p class="dim">Nothing new to research right now.</p>') + '</div>';
    const done = RESEARCH.filter(r => f[r.id]);
    if (done.length) html += `<h3>Completed research</h3><div class="grid">${done.map(r => `<div class="card"><h4>${r.name}</h4><p>${esc(r.desc)}</p></div>`).join('')}</div>`;
    const lockedN = RESEARCH.filter(r => !f[r.id] && !av.includes(r)).length;
    if (lockedN) html += `<p class="dim" style="margin-top:14px">${lockedN} more research topic(s) lie beyond these.</p>`;
    return html;
  }
  tab_people() {
    const G = this.G, s = G.pop.stats(), pr = G.pop.problems();
    const tile = (l, v, e) => `<div class="stat"><small>${l}</small><div>${v}</div><em>${e || ''}</em></div>`;
    let html = `<h2>Residents</h2><p class="lead">${G.pop.list.length ? 'Everyone here fell from somewhere. Feed them, give them a bed, and listen to their stories.' : 'You are still alone. Every 5 days the Void sends someone.'}</p>
      <div class="stats">${tile('Population', s.pop, `next arrival in ${G.time.daysUntil(5, 0.24)} day(s)`)}${tile('Food', s.food, `${s.foodDays.toFixed(1)} days' worth`)}${tile('Stored water', Math.floor(s.water), `${s.waterDays.toFixed(1)} days' worth · +${Math.round(s.supply)} a day`)}${tile('Beds', `${s.beds}/${s.pop}`, '')}${tile('Happiness', s.happiness == null ? '—' : Math.round(s.happiness) + '%', '')}${tile('Island stability', Math.round(G.island.stability) + '%', '')}</div>
      <h3>Storage</h3><div class="store">${Object.keys(ITEMS).filter(k => G.inv.items[k] > 0).map(k => `<span class="chip" style="border-color:${ITEMS[k].color}55">${ITEMS[k].name}<b>${G.inv.items[k]}</b></span>`).join('') || '<span class="dim">Empty.</span>'}</div>
      <h3>Current problems</h3>${pr.length ? pr.map(p => `<div class="prob">• ${esc(p)}</div>`).join('') : '<div class="prob ok">No urgent problems.</div>'}`;
    if (G.pop.list.length) {
      html += `<h3>Survivors</h3><p class="dim" style="margin:0 0 8px">Residents build what's needed from stored materials by themselves: <button class="mini ${G.pop.autoMake ? 'on' : ''}" style="margin-left:6px" data-act="automake">${G.pop.autoMake ? 'on' : 'off'}</button> — beds, water bowls, rain catchers, workbench, planters, field generator, lanterns, huts (floor, walls, roof, ladder), awakening the Weeping Stone, cord, planks. They always leave 2 of each material.</p><div class="scroll"><table class="pop"><tr><th>Name</th><th>Background</th><th>Job</th><th>Now</th><th>Mood</th><th>Water</th><th>Food</th><th>Energy</th><th>Trust</th></tr>` +
        G.pop.list.map(n => `<tr><td>${esc(n.name)}</td><td>${esc(n.prof)}</td><td><select data-role="${n.id}">${Object.entries(ROLES).map(([k, l]) => `<option value="${k}" ${n.role === k ? 'selected' : ''}>${l}</option>`).join('')}</select></td><td>${n.state === 'dazed' ? 'Collapsed' : n.task ? TASK[n.task.kind] || '' : '—'}</td><td>${Math.round(n.needs.mood)}</td><td>${Math.round(n.needs.thirst)}</td><td>${Math.round(n.needs.hunger)}</td><td>${Math.round(n.needs.energy)}</td><td>${Math.round(n.approval)}</td></tr>`).join('') + '</table></div>';
    }
    return html;
  }
  tab_log() {
    const G = this.G, kinds = [['all', 'All'], ['story', 'Story'], ['discovery', 'Discovery'], ['npc', 'People'], ['council', 'Meeting'], ['event', 'Events'], ['research', 'Research'], ['island', 'Islands']];
    const KN = Object.fromEntries(kinds);
    const list = G.story.log.filter(e => this.logFilter === 'all' || e.kind === this.logFilter);
    const mats = Object.keys(G.flags.seen).filter(k => ITEMS[k]);
    return `<h2>Discovery Log</h2><p class="lead">The Archive remembers everything it has seen.</p>
      <div class="cats">${kinds.map(([k, l]) => `<button class="cat ${this.logFilter === k ? 'on' : ''}" data-act="log" data-arg="${k}">${l}</button>`).join('')}</div>
      <div class="log">${list.map(e => `<div class="e"><small>Day ${e.day} · ${KN[e.kind] || ''}</small><p>${esc(e.text)}</p></div>`).join('') || '<p class="dim">No records yet.</p>'}</div>
      <h3>Known materials (${mats.length})</h3><div class="grid">${mats.map(k => `<div class="card"><h4 style="color:${ITEMS[k].color}">${ITEMS[k].name}</h4><p>${esc(ITEMS[k].desc)}</p></div>`).join('')}</div>`;
  }
  tab_void() {
    const G = this.G, near = this.mapNear ?? Math.hypot(G.player.pos.x, G.player.pos.z) < 40;
    this.mapNearNow = near;
    const isl = ISLANDS.filter(I => I.dir !== undefined && !(I.hidden && !G.flags.islands[I.id]));
    const known = isl.filter(I => G.flags.islands[I.id]), unknownN = isl.filter(I => !G.flags.islands[I.id]).length;
    const toggle = `<div class="cats" style="margin:0 0 10px"><button class="cat ${near ? 'on' : ''}" data-act="map" data-arg="near">Near our island</button><button class="cat ${near ? '' : 'on'}" data-act="map" data-arg="far">Whole Void</button></div>`;
    let body;
    if (near) {
      body = `<p class="lead">Our island seen from above. <b style="color:#ffe08a">▲ The yellow arrow is you</b>; its tip points where you are facing. North is up.</p>
        <div class="mapv near"><canvas id="mapc" width="520" height="520"></canvas></div>
        <p class="dim" style="margin:8px 0 0">■ buildings · <span style="color:#63c8f0">●</span> Weeping Stone · <span style="color:#e0b86a">●</span> residents · <span style="color:#9ff5e6">◆</span> airship · one grid square = 5m</p>`;
    } else {
      const pos = (x, z) => [50 + x / 500 * 46, 50 + z / 500 * 46];
      const dots = isl.map(I => {
        const gp = G.story.islandMeshes[I.id] && G.story.islandMeshes[I.id].g.position, [x, y] = gp ? pos(gp.x, gp.z) : pos(Math.cos(I.dir) * I.dist, Math.sin(I.dir) * I.dist), k = G.flags.islands[I.id];
        const mg = (G.flags.merged || {})[I.id], tr = ((G.flags.visits || {})[I.id] || {}).trust || 0;
        return k ? `<div class="isl" style="left:${x}%;top:${y}%;color:${I.color}"><i style="background:${I.color}"></i><b>${esc(I.name)}</b><br>${mg ? 'Joined with our island' : `about ${I.dist}m · ${I.pop} people · trust ${tr}`}</div>`
          : `<div class="isl unk" style="left:${x}%;top:${y}%"><i>?</i>Unknown island<br>about ${Math.round(I.dist / 50) * 50}m</div>`;
      }).join('');
      body = `<p class="lead">Rough positions guessed from relic carvings and distant lights. <b style="color:#63f0dc">The green dot in the middle is our island</b>, and <b style="color:#ffe08a">▲ the yellow arrow is you</b>. A faint light really is visible in the dark in each direction.</p>
        <div class="mapv"><div class="ring" style="width:36.8%"></div><div class="ring" style="width:73.6%"></div><div class="ring" style="width:92%"></div>
          <span class="rl" style="top:calc(50% - 18.4% - 14px)">200m</span><span class="rl" style="top:calc(50% - 36.8% - 14px)">400m</span>
          ${dots}${G.flags.latticeSeen ? '<div class="isl" style="left:50%;top:60%;color:#a78bff">· the lattice below ·</div>' : ''}
          <div class="isl home" style="left:50%;top:50%;color:#63f0dc"><i style="background:#63f0dc"></i><b>Our island</b></div>
          <div class="ship" id="mapship" style="display:none">◆<br>Airship</div>
          <div class="me" id="mapme"><i></i><b>Me</b></div></div>`;
    }
    setTimeout(() => this.updateMap(), 0);
    return `<h2>Map of the Void</h2>${toggle}${body}
      <p class="dim" style="margin:10px 0 0">Many people live on the other islands too. But they have no Void Archive, so their technology is far behind ours. ${unknownN ? `${unknownN} island(s) still unknown — the 'Farsight' and 'Void Cartography' research reveal them.` : ''}${G.flags.research.levitation ? ' You can fly there yourself in the crystal airship.' : ''}</p>
      <div class="grid" style="margin-top:12px">${known.map(I => `<div class="card"><span class="tag">${I.attitude}</span><h4 style="color:${I.color}">${I.name}</h4><p>Island of ${I.element} · about ${I.pop} people · ${(G.flags.merged || {})[I.id] ? '<b style="color:#ffe08a">Joined with our island</b>' : `about ${I.dist}m · trust ${((G.flags.visits || {})[I.id] || {}).trust || 0}/100`}</p><p>${esc(I.culture)}</p><p><b>Technology:</b> ${esc(I.tech)}</p>${(G.flags.merged || {})[I.id] ? '' : `<div class="trustbar"><i style="width:${((G.flags.visits || {})[I.id] || {}).trust || 0}%"></i></div><p class="dim" style="font-size:12px">How to raise trust: fly there in the crystal airship and press <kbd>Q</kbd> near the island (or get off and press <kbd>E</kbd> on the chief with the yellow marker) → trade +10, gift +15, take people aboard +10, teach technology +25. At 100 the two islands can be joined.</p>`}</div>`).join('')}</div>`;
  }
  // 지도 위의 내 위치는 열려 있는 동안 계속 움직인다
  updateMap() {
    const G = this.G, P = G.player, ship = G.flight && (G.flight.ship || G.build.ofType('skiff').find(p => p.complete));
    const me = document.getElementById('mapme');
    if (me) {
      const x = 50 + P.pos.x / 500 * 46, y = 50 + P.pos.z / 500 * 46;
      me.style.left = `${x}%`; me.style.top = `${y}%`;
      me.querySelector('i').style.transform = `rotate(${Math.atan2(-Math.cos(P.camYaw), -Math.sin(P.camYaw)) * 180 / Math.PI}deg)`;
      const sh = document.getElementById('mapship');
      if (sh) { sh.style.display = ship && ship.pos.distanceTo(P.pos) > 8 ? '' : 'none'; if (ship) { sh.style.left = `${50 + ship.pos.x / 500 * 46}%`; sh.style.top = `${50 + ship.pos.z / 500 * 46}%`; } }
    }
    const c = document.getElementById('mapc'); if (!c) return;
    const ctx = c.getContext('2d'), W = c.width;
    let ext = (G.island.R || 4) + 4; for (const p of G.build.pieces) if (p.type !== 'skiff') ext = Math.max(ext, Math.abs(p.pos.x) + 3, Math.abs(p.pos.z) + 3);
    for (const n of G.pop.list) ext = Math.max(ext, Math.abs(n.pos.x) + 2, Math.abs(n.pos.z) + 2);
    for (const id in (G.flags.merged || {})) { const g = G.story.islandMeshes[id]; if (g) ext = Math.max(ext, Math.abs(g.g.position.x) + 20, Math.abs(g.g.position.z) + 20); }
    const S = Math.min(90, Math.max(9, Math.ceil(ext))), sc = W / (S * 2);
    if (S !== this._mapS) { this._mapS = S; this._mapBg = null; }
    const px = x => W / 2 + x * sc, pz = z => W / 2 + z * sc;
    if (!this._mapBg || G.time.elapsed - this._mapBgT > 8) { // 땅의 모양은 가끔만 다시 잰다
      const bg = document.createElement('canvas'); bg.width = bg.height = W; const b = bg.getContext('2d'), step = Math.max(0.25, S / 50);
      b.fillStyle = '#05080e'; b.fillRect(0, 0, W, W);
      for (let x = -S; x < S; x += step) for (let z = -S; z < S; z += step) {
        const h = G.world.ground(x, 40, z, 90); if (!h) continue;
        const own = h.object.userData.piece; if (own && own.type === 'skiff') continue;
        const y = h.point.y, soil = !own; b.fillStyle = soil ? `rgb(${80 + y * 6 | 0},${64 + y * 5 | 0},${50 + y * 4 | 0})` : '#7a6a58';
        b.fillRect(px(x), pz(z), step * sc + 0.6, step * sc + 0.6);
      }
      b.strokeStyle = 'rgba(99,240,220,.08)'; b.lineWidth = 1;
      for (let g = -40; g <= 40; g += 5) { b.beginPath(); b.moveTo(px(g), 0); b.lineTo(px(g), W); b.stroke(); b.beginPath(); b.moveTo(0, pz(g)); b.lineTo(W, pz(g)); b.stroke(); }
      this._mapBg = bg; this._mapBgT = G.time.elapsed;
    }
    ctx.drawImage(this._mapBg, 0, 0);
    // 건물
    const col = { field: '#63f0dc', pylon: '#63f0dc', ward: '#63f0dc', basin: '#63c8f0', cistern: '#63c8f0', catcher: '#63c8f0', condenser: '#63c8f0', planter: '#7fb08a', bed: '#c49a6c', bedroll: '#c49a6c', campfire: '#ff8a4a', torch: '#ff8a4a' };
    for (const p of G.build.pieces) {
      if (p.type === 'skiff' || p.type === 'soil') continue;
      ctx.fillStyle = col[p.type] || (p.complete ? 'rgba(220,200,170,.75)' : 'rgba(220,200,170,.3)');
      if (col[p.type]) { ctx.beginPath(); ctx.arc(px(p.pos.x), pz(p.pos.z), Math.max(4, 0.6 * sc), 0, Math.PI * 2); ctx.fill(); }
      else { const b = p.box, w = Math.max(3, (b.max.x - b.min.x) * sc), h = Math.max(3, (b.max.z - b.min.z) * sc); ctx.fillRect(px(b.min.x), pz(b.min.z), w, h); }
      if (p.type === 'field' && p.complete) { ctx.strokeStyle = 'rgba(99,240,220,.45)'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(px(p.pos.x), pz(p.pos.z), p.range * sc, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
    }
    for (const t of G.farm.trees) { ctx.fillStyle = '#5f9a5a'; ctx.beginPath(); ctx.arc(px(t.pos.x), pz(t.pos.z), 3 + t.stage, 0, Math.PI * 2); ctx.fill(); }
    if (G.water.stonePlaced) { const s = G.water.stone.position; ctx.fillStyle = '#63c8f0'; ctx.beginPath(); ctx.arc(px(s.x), pz(s.z), 5, 0, Math.PI * 2); ctx.fill(); }
    ctx.font = '11px "Noto Sans KR", sans-serif'; ctx.textAlign = 'center';
    for (const n of G.pop.list) { if (n.state === 'falling') continue; ctx.fillStyle = '#e0b86a'; ctx.beginPath(); ctx.arc(px(n.pos.x), pz(n.pos.z), 4, 0, Math.PI * 2); ctx.fill(); ctx.fillText(n.name.split(' ')[0], px(n.pos.x), pz(n.pos.z) - 7); }
    if (ship) { ctx.save(); ctx.translate(px(ship.pos.x), pz(ship.pos.z)); ctx.rotate(-ship.yaw); ctx.fillStyle = '#9ff5e6'; ctx.beginPath(); ctx.ellipse(0, 0, 1.25 * sc, 2.95 * sc, 0, 0, Math.PI * 2); ctx.globalAlpha = .55; ctx.fill(); ctx.restore(); ctx.globalAlpha = 1; }
    // 나
    const mx = THREE.MathUtils.clamp(px(P.pos.x), 10, W - 10), mz = THREE.MathUtils.clamp(pz(P.pos.z), 10, W - 10);
    const fx = -Math.sin(P.camYaw), fz = -Math.cos(P.camYaw);
    ctx.save(); ctx.translate(mx, mz); ctx.rotate(Math.atan2(fz, fx) + Math.PI / 2);
    ctx.fillStyle = '#ffe08a'; ctx.shadowColor = '#ffe08a'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(8, 9); ctx.lineTo(0, 4); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#ffe08a'; ctx.fillText('Me', mx, mz + 22);
    if (Math.abs(P.pos.x) > S || Math.abs(P.pos.z) > S) { ctx.fillStyle = '#ffe08a'; ctx.fillText(`${Math.round(Math.hypot(P.pos.x, P.pos.z))}m from the island`, W / 2, 18); }
  }
  tab_help() {
    return `<h2>Help</h2>
      <h3>How water works</h3>
      <div class="grid">
        <div class="card"><h4>1. The Weeping Stone</h4><p>Set it on the ground and <b>one drop of water every 5 seconds</b> falls right beside it (the blue ring). At first this is the only water in the game.</p></div>
        <div class="card"><h4>2. Drinking</h4><p>Hold <kbd>E</kbd> beside the stone to catch the falling drops in your hands and drink. The 'Water' bar goes up.</p></div>
        <div class="card"><h4>3. Growing the seed</h4><p>Plant the seed on the blue ring and it drinks every drop that falls and grows by itself. While you are drinking, the seed gets no water.</p></div>
        <div class="card"><h4>4. Storing</h4><p>Put a <b>Clay Water Bowl</b> on the blue ring and the drops collect in it. Press <kbd>E</kbd> at the bowl to drink stored water in one go; residents drink from it too.</p></div>
        <div class="card"><h4>5. Moving and raising the stone</h4><p>Hold <kbd>Q</kbd> at the stone to pick it up again. It can go on the ground or on top of <b>pillars, walls, crates and roofs</b>, and the drops fall below it. Raise it and put a bowl or planter underneath.</p></div>
        <div class="card"><h4>Getting water faster</h4><p><b>① Awaken the Weeping Stone</b> (Archive → Water Collection): 2 crystal shards for a drop every 3.5 s, later 2.5 s and 1.6 s.<br><b>② Rain Catcher</b>: 3 wood, 4 fiber. Over a bowl it gives a drop every 10 s, five times faster in rain.<br><b>③ Drizzle</b>: falls about every third day and fills bowls that have no roof over them.<br><b>④ Mist Condenser</b> (after research): a drop every 2.6 s.<br><b>⑤ Stone Cistern</b>: stores 40 drops.</p></div>
      </div>
      <h3>Stopping the Void Storm</h3>
      <div class="grid">
        <div class="card"><h4>Field Generator</h4><p>4 stone, 3 crystal shards, 2 cord (after building a workbench). It makes a dome barrier 7m around it and blocks lightning that falls inside. Each block uses 5% charge.</p></div>
        <div class="card"><h4>Charge</h4><p>Outside storms it recharges by itself at 60% a day. In a hurry, press <kbd>E</kbd> at the generator — 1 crystal shard gives 50%.</p></div>
        <div class="card"><h4>Island stability</h4><p>With no generator or pylon it wears down 3% a day; each one you have restores 6% a day. In a hurry, hold <kbd>Q</kbd> at one to attune it yourself. Below 30% during a storm, part of the island can break off.</p></div>
        <div class="card"><h4>Stronger still</h4><p>Several generators take turns blocking. After research, stabiliser pylons and storm wards draw lightning in and bleed it off.</p></div>
      </div>
      <h3>Light</h3>
      <div class="grid">
        <div class="card"><h4>Lantern Post</h4><p>1 wood, 1 crystal shard (after building a workbench). Lights the night with crystal light. Available from the start.</p></div>
        <div class="card"><h4>Campfire · Torch</h4><p>Real fire is learned by finding the <b>island of fire</b>. Research 'Farsight' → make a farsight lens → look at the light in the '?' direction on the map for 3 seconds. After that you can build campfires (3 wood, 3 stone) and torches (1 wood, 1 fiber).</p></div>
      </div>
      <h3>Controls</h3>
      <div class="grid">
        <div class="card"><h4>Moving</h4><p><kbd>WASD</kbd> walk · <kbd>Shift</kbd> run · <kbd>Space</kbd> jump · look around with the mouse (or <kbd>←</kbd><kbd>→</kbd>). You cannot walk off the island.</p></div>
        <div class="card"><h4>Doing</h4><p><kbd>E</kbd> pick up, talk, use · hold <kbd>Q</kbd>: other action (cut, pick up the stone) · hold <kbd>X</kbd>: demolish the structure you look at · <kbd>1~5</kbd> choose what to hold · <kbd>Click</kbd> use what you hold</p></div>
        <div class="card"><h4>Archive</h4><p><kbd>Tab</kbd> open/close (<kbd>Esc</kbd> frees the mouse, <kbd>P</kbd> is the pause menu). Click an entry once for a hologram, <b>double-click to make it</b>.</p></div>
        <div class="card"><h4>The flow of a day</h4><p>A day is about 3 minutes. A survivor arrives every 5 days, a meeting every 10, a Void Storm every 30. Time stops while the Archive is open.</p></div>
      </div>`;
  }
  // ---- 주민과의 대화 ------------------------------------------------------------------
  openDialog(n, line, opts) {
    const G = this.G; this.modal = 'dialog'; document.exitPointerLock?.();
    const d = $('dialog'); d.classList.remove('hide');
    const draw = (text, mode) => {
      const items = Object.entries(n.pouch).filter(([, c]) => c > 0);
      const btns = mode === 'roles' ? Object.entries(ROLES).map(([k, l]) => `<button data-r="${k}">${l}${k === n.pref ? ' ★' : ''}</button>`).join('') + '<button data-back="1">Back</button>'
        : mode === 'items' ? (items.length > 1 ? '<button data-ga="1"><b>Give me everything you have</b></button>' : '') + items.map(([k, c]) => `<button data-g="${k}">Give me ${ITEMS[k].name} ×${c}</button>`).join('') + '<button data-back="1">Back</button>'
        : opts.map((o, i) => `<button data-i="${i}">${esc(o.label)}</button>`).join('');
      d.innerHTML = `<div class="who">${esc(n.name)}</div><div class="role">${esc(n.prof)} · ${esc(n.roleName)} · mood ${Math.round(n.needs.mood)} · trust ${Math.round(n.approval)}</div><div class="txt">${esc(text)}</div><div class="ch">${btns}</div>`;
      d.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
        const o = opts[+b.dataset.i]; G.audio.ui('tick');
        if (o.bye) { n.speak(o.bye, 3); return this.closeAll(); }
        if (o.roles) return draw('What job should I take?', 'roles');
        if (o.items) { const it = Object.entries(n.pouch).filter(([, c]) => c > 0); return it.length ? draw(`Right now I have ${it.map(([k, c]) => `${ITEMS[k].name} ×${c}`).join(', ')}. Tell me what you need.`, 'items') : draw(G.pop.noItems(n)); }
        draw(o.fn());
      });
      d.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { draw(G.pop.setRole(n, b.dataset.r)); });
      d.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { const t = G.pop.give(n, b.dataset.g); draw(t, Object.values(n.pouch).some(c => c > 0) ? 'items' : undefined); });
      d.querySelectorAll('[data-ga]').forEach(b => b.onclick = () => draw(G.pop.giveAll(n)));
      d.querySelectorAll('[data-back]').forEach(b => b.onclick = () => draw('…'));
    };
    draw(line);
    n.yaw = Math.atan2(G.player.pos.x - n.pos.x, G.player.pos.z - n.pos.z); n.task = null; n.decideT = 4;
  }
  // ---- 회의 ---------------------------------------------------------------------
  meetingLine(agenda, speaker, text, npc) {
    const box = $('mbox'); $('meeting').classList.remove('hide'); $('hud').classList.add('hide'); this.modal = 'meeting'; document.exitPointerLock?.();
    this.meetingSpeaker = npc;
    return new Promise(res => {
      box.innerHTML = `<div class="agenda">${esc(agenda)}</div><div class="sp">${esc(speaker)}</div><div class="line"></div><div class="dim" style="font-size:12px;margin-top:8px">Click or press Space to continue</div>`;
      const line = box.querySelector('.line'); let i = 0, done = false;
      const tick = setInterval(() => { i += 1; line.textContent = text.slice(0, i); if (i >= text.length) { clearInterval(tick); done = true; } }, 24);
      this.G.audio.voice(npc ? npc.voice : 'archive', text.length * 2);
      const next = () => {
        if (!done) { clearInterval(tick); line.textContent = text; done = true; return; }
        $('meeting').onclick = null; window.removeEventListener('keydown', key); res();
      };
      const key = e => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); next(); } };
      $('meeting').onclick = next; window.addEventListener('keydown', key);
    });
  }
  meetingChoice(topic, stances) {
    const box = $('mbox'); this.meetingSpeaker = null;
    return new Promise(res => {
      box.innerHTML = `<div class="agenda">${esc(topic.title)}</div><div class="sp">Everyone is looking at you. Decide.</div>
        <div class="opts">${topic.options.map((o, i) => `<button data-o="${i}"><b>${esc(o.label)}</b><small>${esc(o.desc)}</small><small>In favour: ${stances.filter(s => s.opt === o).map(s => esc(s.n.name.split(' ')[0])).join(', ') || 'none'}</small></button>`).join('')}</div>`;
      $('meeting').onclick = null;
      box.querySelectorAll('[data-o]').forEach(b => b.onclick = e => { e.stopPropagation(); this.G.audio.ui('council'); res(topic.options[+b.dataset.o]); });
    });
  }
  meetingClose() { $('meeting').classList.add('hide'); $('hud').classList.remove('hide'); this.modal = null; this.meetingSpeaker = null; this.G.input.relock(); }
}
