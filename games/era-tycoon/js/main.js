// ERA TYCOON — boot, render pipeline, input, era atmosphere, cinematics, save/load
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { E } from './ctx.js';
import { TEX, mat, MT, rb, cyl, sph, grp, labelSprite, drawLabel } from './gfx.js';
import { ERAS, NE, buildPortal, buildPad, buildDropper, buildConveyor, buildCollector, buildUpgrader } from './machines.js';
import { makeRain, buildWorld, zoneOrigin, RELICS, SECRETS, activateZone, deactivateZone, PLAT, FH, floorOf, insideTower, terrainH } from './world.js';
import { Player, CameraRig, phys, setCosmetics, setOutfit } from './player.js';
import * as F from './factory.js';
import { Audio } from './audio.js';
import { ui } from './ui.js';
import { TowerBuilder, floorsDone, stats as towerStats, ERA_FLOORS, MAXF, PARTS } from './build.js';
import { WeaponShop, weapon, RARITY } from './weapons.js';
import { Bots } from './bots.js';
import { Base } from './base.js';
import { GearShop, item as itemOf, buildItemModel } from './items.js';
import { throwRock, shootGun, chainGrip, inv, normalize as normInv, addToHotbar, select as selectSlot, applyHeld, heldId, held, useGear, updateInventory, renderHotbar, initHotbar, markDirty } from './inventory.js';
import { updateTrail, makeBubble , sayBubble, updateBubbles, emoteOf } from './combat.js';
import { Dummies, me, applyStats, swing, tick as combatTick } from './combat.js';
import { net, connect, netUpdate, sendHit, targets as netTargets, remoteDoors, collectPadOf, onRaidStrip } from './net.js';
import { clamp, lerp, damp } from './util.js';
import { ZANY, cloudPull, cloudPush, safeChat, QUICK } from './zany.js';

const $ = id => document.getElementById(id);
const load = p => { $('lb').style.width = p + '%'; return new Promise(r => setTimeout(r, 16)); };
const KEY = 'era-tycoon-save-v1'; // key kept so old saves are found; the data itself is upgraded to v2
let renderer, scene, cam, composer, bloom, sun, hemi, W;

async function boot() {
  await load(8);
  /* labels are painted once, so wait (briefly) for the web fonts before building the world */
  try { await Promise.race([Promise.all(['700 40px Fredoka', '800 20px Montserrat'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]); } catch (_) { }
  renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(innerWidth, innerHeight); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.LinearToneMapping; // blocky punchy, saturated colours renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0xbfdcea, 0.0042);
  cam = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 2000);
  sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = sc.bottom = -58; sc.right = sc.top = 58; sc.near = 1; sc.far = 300; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target); hemi = new THREE.HemisphereLight(0xcfe0f5, 0x6a5a3a, 1); scene.add(hemi);
  // image-based light for metals & glass
  const pm = new THREE.PMREMGenerator(renderer); const es = new THREE.Scene(); es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 8), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 v; void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 v; void main(){ float y=normalize(v).y; vec3 c = mix(vec3(0.25,0.22,0.2), mix(vec3(0.9,0.92,0.95), vec3(0.45,0.62,0.9), max(y,0.)), step(-0.05,y)); c += vec3(2.5)*smoothstep(0.96,1.0,dot(normalize(v), normalize(vec3(0.4,0.8,0.3)))); gl_FragColor=vec4(c,1.); }' })));
  scene.environment = pm.fromScene(es, 0.04).texture; scene.environmentIntensity = 0.6;
  const audio = new Audio(); audio.map = ERAS.map(e => e.snd); audio.keys = ERAS.map(e => e.key);
  Object.assign(E, { renderer, scene, cam, audio, ui, rate: 0, relicObjs: [], blueObjs: [], floats: [] });
  await load(20);
  W = buildWorld(scene); E.W = W; E.groundDeco = W.ground;
  await load(55);
  F.initFactory(scene); E.fx = { puff: F.puff, burst: F.burst, pop: F.pop };
  E.player = new Player(scene); E.camRig = new CameraRig(cam);
  E.player.respawn = () => { if (E.S && E.S.claimed) E.player.pos.set(0, PLAT.top + 0.2, PLAT.d / 2 - 8); else E.player.pos.set(0, 0.2, 30); E.player.vy = 0; };
  E.player.onJump = n => E.audio.jump(n); E.player.onLand = () => E.audio.land2(); E.player.onStep = () => E.audio.step();
  buildZoneProps(); buildQuickFall(); buildPlaza();
  E.rain = makeRain(scene);
  E.itemModel = buildItemModel; E.base = new Base(scene); E.onLasers = () => E.base.setDoors(E.tb.topFloor(), true); E.fmt = F.money; E.tb = new TowerBuilder(scene); E.dummies = new Dummies(scene); E.item = itemOf; E.blocked = (x, y, z) => { for (const b of phys.query(x, z, 0.5)) if (x > b.minx - 0.4 && x < b.maxx + 0.4 && z > b.minz - 0.4 && z < b.maxz + 0.4 && b.bottom < y + 1.8 && b.top > y + 0.5) return true; return false; }; E.me = me; E.F = F; E.bots = new Bots(scene); E.shop = new WeaponShop(scene); E.glowTex = TEX.glow; E.gearShop = new GearShop(scene, (x, z) => Math.max(0, terrainH(x, z)));
  E.guide = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.7, 4), new THREE.MeshBasicMaterial({ color: 0x4ee38a, transparent: true, opacity: 0.9, depthTest: false })); E.guide.renderOrder = 20; E.guide.rotation.order = 'YXZ'; E.guide.visible = false; scene.add(E.guide);
  await load(80);
  // composer
  composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, cam));
  bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.3, 0.35, 0.9); composer.addPass(bloom); composer.addPass(new OutputPass());
  ui.init(); initHotbar(); setupInput();
  // warm up every shader now so new eras never stutter when they first appear
  // warm up shaders for the eras you can reach soon (the rest are warmed in the background as you advance)
  await cloudPull(KEY); // signed in on Zanycade: a newer save from the account wins
  const se = (() => { try { const o = safeParse(readSave()); return o ? o.era | 0 : 0; } catch (_) { return 0; } })();
  const hidden = W.zones.filter(z => !z.group.visible); hidden.forEach(z => z.group.visible = true);
  for (let e = 0; e <= Math.min(NE - 1, se + 1); e++) warm(e, true);
  try { renderer.compile(scene, cam); } catch (err) { console.warn(err); } hidden.forEach(z => z.group.visible = false);
  await load(92);
  // backdrop state for the title screen
  const saved = readSave();
  applyState(saved ? safeParse(saved) || demoState() : demoState());
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); });
  E.applySettings();
  $('loading').classList.add('hidden'); $('title').classList.remove('hidden'); E.mode = 'title'; E.bootMs = performance.now();
  addEventListener('beforeunload', () => save(true)); document.addEventListener('visibilitychange', () => { if (document.hidden) save(true); });
  $('bcont').disabled = false; $('bnew').onclick = () => start(false); $('bcont').onclick = () => start(!!saved); if (!saved) $('bnew').style.display = 'none';
  loop();
  connect(onNet);
}
const warmed = new Set();
function warm(e, sync) {
  if (e < 0 || e >= NE || warmed.has(e)) return; warmed.add(e);
  try {
    const tmp = new THREE.Group(); tmp.position.set(0, -500, 0); scene.add(tmp);
    for (let l = 0; l < 3; l++) tmp.add(buildDropper(e, l, 3).group); tmp.add(buildConveyor(e, 6).group, buildCollector(e).group, buildUpgrader(e).group);
    const done = () => { scene.remove(tmp); tmp.traverse(o => { if (o.geometry) o.geometry.dispose(); }); };
    if (sync) { renderer.compile(scene, cam); done(); } else if (renderer.compileAsync) renderer.compileAsync(tmp, cam, scene).then(done, done); else { renderer.compile(scene, cam); done(); }
  } catch (err) { console.warn(err); }
}
E.warm = warm;
function demoState() { const S = F.newState(); S.owned = ['gen-0-0', 'gen-0-1', 'gen-0-2']; return S; }
function safeParse(s) { try { const o = JSON.parse(s); if (o && o.v === 1) migrate1(o); if (o && o.v === 2) migrate2(o); return o && o.v === 3 ? o : null; } catch (e) { return null; } }
// v2 → v3: droppers/conveyors became tycoon-style generators — keep the same amount of progress per floor
function migrate2(o) {
  const keep = [], cnt = {};
  for (const id of o.owned || []) { const m = /^(conv|drop|upg|gen)-(\d+)-/.exec(id); if (m) cnt[m[2]] = (cnt[m[2]] || 0) + 1; else keep.push(id); }
  for (const [e, n] of Object.entries(cnt)) for (let i = 0; i < Math.min(F.GEN_N, Math.max(1, Math.round(n * 0.75))); i++) keep.push(`gen-${e}-${i}`);
  o.owned = keep; o.v = 3; return o;
}
// saves from the 5-era version: Stone, Medieval, Industrial, Future, Cosmic → their places among the 14 eras
function migrate1(o) {
  const MAP = [0, 4, 7, 11, 13].map(k => Math.min(k, NE - 1)), me = e => MAP[Math.max(0, Math.min(4, e | 0))];
  const fl = f => (f < 5 ? me(f) : f - 5 + NE);
  o.era = me(o.era);
  o.owned = (o.owned || []).map(id => id.replace(/^(conv|drop|upg|portal|deco)-(\d+)/, (m, t, e) => `${t}-${me(+e)}`));
  const up = []; (o.up || []).forEach((u, i) => { up[me(i)] = u; }); o.up = up;
  o.relics = (o.relics || []).map(i => me(Math.floor(i / 2)) * 2 + (i % 2));
  const tw = []; (o.tw || []).forEach((f, i) => { tw[fl(i)] = (f || []).map(v => me(v)); }); o.tw = tw.map(f => f || []);
  const wid = id => { const m = /^(\d+)-(\d)$/.exec(id || ''); return m ? `${fl(+m[1])}-${m[2]}` : id; };
  o.weapons = (o.weapons || []).map(wid); if (o.eq) o.eq = wid(o.eq); if (Array.isArray(o.hotbar)) o.hotbar = o.hotbar.map(x => x && wid(x));
  o.v = 2; o.claimed = true; return o;
}
function start(cont) {
  E.audio.start();
  if (!cont) applyState(F.newState()); else { const s = readSave(); const o = s && safeParse(s); if (o) { applyState(o); offline(o); } else applyState(F.newState()); }
  $('title').classList.add('hidden'); $('hud').classList.remove('hidden'); E.mode = 'play';
  const o = zoneOrigin(E.S.era); if (E.S.claimed) E.player.pos.set(o.x, o.y + PLAT.top, o.z + 19); else E.player.pos.set(0, 0.1, 36); E.player.yaw = Math.PI; E.camRig.yaw = 0; E.camRig.target.copy(E.player.pos);
  me.hp = me.mh; me.dead = 0; me.prot = 3;
  if (!E.S.claimed) { setTimeout(() => ui.toast('Walk through the glowing gate to claim this tycoon!', 'gold'), 600); }
  else if (!cont) { setTimeout(() => ui.toast('Step onto the green pad to get your first generator', 'gold'), 700); setTimeout(() => ui.toast('Drag the mouse (or click) to look around · WASD to move'), 4000); setTimeout(() => ui.toast('Gold pads build your tower: walls, windows, stairs. Every floor has a weapon rack — E or click to attack', 'gold'), 9000); }
  E.applySettings(); E.audio.vol = { music: E.S.settings.music, sfx: E.S.settings.sfx }; E.audio.apply();
}
function offline(o) { const away = Math.min(7200, (Date.now() - (o.last || Date.now())) / 1000); if (away > 60 && o.lastRate) { const g = o.lastRate * away * 0.5; E.S.money += g; setTimeout(() => ui.toast(`While you were away your factory earned ${F.money(g)}`, 'gold'), 900); } }

// ---------- state ----------
function applyState(S) {
  const base = F.newState(); S = Object.assign(base, S); S.stats = Object.assign(F.newState().stats, S.stats); S.settings = Object.assign(F.newState().settings, S.settings || {}); S.up = ERAS.map((_, i) => Object.assign({ spd: 0, val: 0, belt: 0, col: 0 }, (S.up || [])[i] || {}));
  S.era = Math.min(S.era | 0, NE - 1); normInv(S); S.auto = false; // tycoon: no auto collect — you walk to the generator strips
  S.tw = Array.isArray(S.tw) ? S.tw.slice(0, MAXF).map(f => Array.isArray(f) ? f.slice(0, 5).map(v => Math.max(0, Math.min(NE - 1, v | 0))) : []) : [];
  for (let i = 0; i <= S.era; i++) { S.tw[i] = S.tw[i] || []; if (!S.tw[i].length) S.tw[i].push(i); }
  E.S = S; F.clearModels();
  W.zones.forEach((z, e) => { z.group.scale.set(1, 1, 1); E.zoneProps[e].scale.set(1, 1, 1); if (e <= S.era) { z.group.visible = true; activateZone(z); E.zoneProps[e].visible = true; } else { z.group.visible = false; deactivateZone(z); E.zoneProps[e].visible = false; } });
  for (const id of S.owned) { const it = F.byId[id]; if (it && it.e <= S.era) F.buildItem(it, false); }
  setCosmetics(E.player.rig, S.rebirths); setOutfit(E.player.rig, S.settings.outfit | 0);
  E.relicObjs.forEach(r => r.obj.visible = !S.relics.includes(r.i) && r.e <= S.era);
  E.blueObjs.forEach(b => b.obj.visible = !S.blueprints.includes(b.id) && b.e <= S.era);
  F.refreshPads(); E.rate = F.totalRate(); E.laneMarks && E.laneMarks.forEach((row, e) => row.forEach((m, l) => m.visible = !F.zones[e].lanes[l].active));
  updateTower(false); applyHeld(); markDirty();
}
function updateTower(anim) { E.tb.set(E.S.tw, E.S.era, anim); E.floors = floorsDone(E.S.tw); applyStats(E.S, E.floors); E.base.setDoors(E.tb.topFloor(), !!E.S.lasers); }
E.zoneOpen = e => e <= (E.S ? E.S.era : 0);
E.zoneVisible = e => detailVis[e];
// buy the next part of the tower
E.buyPart = () => {
  const S = E.S, np = E.tb.partInfo(); if (!np) return { ok: false, why: E.tb.topFloor() < ERA_FLOORS - 1 ? 'Floor done! Step on the Next Floor button' : 'Your tower is finished!' };
  if (S.money < np.price) return { ok: false, why: `Need ${F.money(np.price - S.money)} more` };
  const before = towerStats(floorsDone(S.tw));
  S.money -= np.price; S.stats.purchases++; S.tw[np.f] = S.tw[np.f] || []; while (S.tw.length < np.f) S.tw.push([]);
  if (np.f < ERA_FLOORS && !S.tw[np.f].length) S.tw[np.f].push(np.f);
  S.tw[np.f].push(np.f < ERA_FLOORS ? np.f : S.era);
  E.audio.buy(S.era); setTimeout(() => E.audio.build(S.era), 120); ui.bump();
  updateTower(true); E.rate = F.totalRate();
  const bp = E.tb.buyPad.position; F.burst(bp.x, bp.y + 1.5, bp.z, 0xffc040, 16);
  const after = towerStats(floorsDone(S.tw));
  if (after.F > before.F) { ui.toast(`Floor ${np.f + 1} finished! Max HP ${after.hp} · speed +${Math.round((after.spd - 1) * 100)}%`, 'gold'); E.audio.relic(); }
  else if (np.k === 0) ui.toast(`Floor ${np.f + 1} is up! New weapon rack inside.`, 'gold');
  else ui.success();
  save(); return { ok: true };
};
E.onPurchase = it => {
  ui.success();
  E.audio.buy(it.e); setTimeout(() => E.audio.build(it.e), 120); ui.bump();
  const o = zoneOrigin(it.e); F.burst(o.x + it.pad[0], o.y + 1.5, o.z + it.pad[1], new THREE.Color(ERAS[it.e].accent).getHex(), 14);

  E.rate = F.totalRate(); updateTower(true); save();
};
function serialize() { const S = E.S; S.last = Date.now(); S.lastRate = E.rate; return JSON.stringify(S); }
function save(force) { if (!E.S || E.mode === 'title') return false; const d = serialize(); E.lastSave = d; cloudPush(d, force); try { localStorage.setItem(KEY, d); return true; } catch (e) { return false; } }
function readSave() { try { return localStorage.getItem(KEY) || E.lastSave; } catch (e) { return E.lastSave; } }
E.save = save; E.serialize = serialize;
E.load = s => { const o = safeParse(s); if (!o) { ui.toast('That save could not be read', 'bad'); return false; } applyState(o); E.travel(E.S.era, true); save(); return true; };
E.newGame = () => { applyState(F.newState()); E.travel(0, true); save(); };

// ---------- static per-zone props: era portal, upgrade kiosk, relics, blueprints, launch pads ----------
function buildZoneProps() {
  E.zoneProps = []; E.portals = []; E.kiosks = [];
  for (let e = 0; e < NE; e++) {
    const o = zoneOrigin(e), g = grp(scene, o.x, o.y, o.z); E.zoneProps.push(g);
    // (no era portal arch — in tycoon you just build Upstairs)
    // (no upgrade terminals — this game has no upgrades)

  }
  // blueprint markings where each production line will go
  const bc = document.createElement('canvas'); bc.width = 1024; bc.height = 80; const bg = bc.getContext('2d'); bg.strokeStyle = 'rgba(255,255,255,.9)'; bg.lineWidth = 6; bg.setLineDash([26, 18]); bg.strokeRect(6, 6, 1012, 68); bg.fillStyle = 'rgba(255,255,255,.12)'; bg.fillRect(6, 6, 1012, 68);
  const btex = new THREE.CanvasTexture(bc); E.laneMarks = [];
  // (tycoon-style floors have no conveyor lanes to mark)
  RELICS.forEach((r, i) => {
    const o = zoneOrigin(r.e), g = grp(scene, o.x + r.p[0], o.y + r.p[1], o.z + r.p[2]);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), mat(0xffd34a, { e: 0xffb020, ei: 2.4, r: 0.2, m: 0.6, flat: true })); g.add(gem);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: 0xffd34a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.set(2.6, 2.6, 1); g.add(halo);
    E.relicObjs.push({ i, e: r.e, obj: g, gem, base: g.position.y });
  });
  SECRETS.forEach(s => {
    const o = zoneOrigin(s.e), b = s.bp || s.p, by = b[1] == null ? terrainH(b[0], b[2]) : o.y + b[1], g = grp(scene, o.x + b[0], by + 1.3, o.z + b[2]);
    const sc = cyl(g, 0.16, 0.16, 0.9, mat(0x4a8ad8, { e: 0x2a6ad8, ei: 1.2 }), 0, 0, 0, 12); sc.rotation.z = Math.PI / 2; const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: 0x6ab0ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.set(2.2, 2.2, 1); g.add(halo);
    E.blueObjs.push({ id: s.id, e: s.e, obj: g, base: g.position.y, name: s.name, ground: b[1] == null });
  });
}
const zoneAt = p => Math.min(E.S.era, floorOf(p.y), NE - 1);

// ---------- era advance cinematic ----------
E.advanceEra = e => {
  const S = E.S; S.era = e; applyStats(S, E.floors); setTimeout(() => ui.toast(`Speed ${Math.min(8, e + 1)}×!`, 'gold'), 4000); setTimeout(() => ui.banner(`${net.myName || 'You'} has reached The ${ERAS[e].name}!`), 2500); S.era = e; S.tw[e] = S.tw[e] || []; if (!S.tw[e].length) S.tw[e].push(e); save();
  const z = W.zones[e]; z.group.visible = true; z.group.scale.set(1, 0.01, 1); E.zoneProps[e].visible = true; E.zoneProps[e].scale.set(1, 0.01, 1);
  const o = zoneOrigin(e), view = new THREE.Vector3(62, o.y + 20, 74);
  E.cine = { t: 0, e, from: cam.position.clone(), fromLook: E.camRig.target.clone(), view, look: o.clone().add(new THREE.Vector3(0, 4, 0)), risen: false };
  $('cine').classList.add('on'); $('hud').classList.add('hidden'); ui.close();
  $('cnum').textContent = `Floor ${e + 1} · Era ${ERAS[e].num} unlocked`; $('cname').textContent = ERAS[e].name; $('ctag').textContent = `${ERAS[e].tag}  New: ${ERAS[e].lanes.join(' · ')}`;
  E.audio.eraUnlock(e); warm(e); setTimeout(() => warm(e + 1), 9000);
};
function updateCine(dt) {
  const C = E.cine; if (!C) return; C.t += dt; const t = C.t, z = W.zones[C.e];
  const mid = C.from.clone().lerp(C.view, 0.5).add(new THREE.Vector3(0, 20, 0));
  const k = clamp((t - 0.3) / 3.0, 0, 1), s = k * k * (3 - 2 * k);
  const a = C.from.clone().lerp(mid, s), b = mid.clone().lerp(C.view, s); cam.position.copy(a.lerp(b, s));
  const look = C.fromLook.clone().lerp(C.look, s); cam.lookAt(look);
  if (t > 1.6) {
    const r = clamp((t - 1.6) / 2.0, 0, 1), e2 = r < 1 ? 1 - Math.pow(1 - r, 3) * Math.cos(r * 9) : 1; const sy = Math.max(0.01, e2);
    z.group.scale.set(1, sy, 1); E.zoneProps[C.e].scale.set(1, sy, 1);
    if (!C.built) { C.built = true; updateTower(false); }
    if (r > 0.05 && r < 0.9 && Math.random() < 0.6) F.puff((Math.random() - 0.5) * 56, z.origin.y + Math.random() * 3, 23 + Math.random() * 2, 0xd8c8a8, 3);
    if (r >= 1 && !C.risen) { C.risen = true; activateZone(z); $('flash').style.opacity = 0.7; setTimeout(() => $('flash').style.opacity = 0, 120); F.burst(0, z.origin.y + 6, 24, new THREE.Color(ERAS[C.e].accent).getHex(), 40); }
  }
  if (t > 2.6) $('cine').classList.add('show');
  if (t > 5.2) {
    $('cine').classList.remove('show', 'on'); $('hud').classList.remove('hidden'); E.cine = null;
    const o = zoneOrigin(C.e); E.player.pos.set(o.x, o.y + PLAT.top + 0.1, o.z + 19); E.player.vy = 0; E.player.yaw = Math.PI; E.camRig.yaw = 0; E.camRig.pitch = 0.38; E.camRig.target.copy(E.player.pos).add(new THREE.Vector3(0, 1.8, 0)); E.camRig.cur = 4;
    E.relicObjs.forEach(r => r.obj.visible = !E.S.relics.includes(r.i) && r.e <= E.S.era); E.blueObjs.forEach(b => b.obj.visible = !E.S.blueprints.includes(b.id) && b.e <= E.S.era);
    F.refreshPads(); E.rate = F.totalRate();
    ui.toast(`Welcome to floor ${C.e + 1}: the ${ERAS[C.e].name}! New pads are glowing.`, 'gold'); save();
  }
}
E.rebirth = () => {
  const S = E.S, keep = { claimed: true, auto: S.auto, x2: S.x2, relics: S.relics, blueprints: S.blueprints, weapons: S.weapons, gear: S.gear, hotbar: S.hotbar, sel: S.sel, rebirths: S.rebirths + 1, stats: S.stats, settings: S.settings };
  E.audio.rebirth(); $('flash').style.opacity = 1;
  setTimeout(() => { const N = Object.assign(F.newState(), keep); N.money = 50 * Math.pow(3, keep.rebirths); applyState(N); E.travel(0, true); $('flash').style.opacity = 0; ui.toast(`Rebirth ${N.rebirths}! Permanent boost ×${(1 + 0.75 * N.rebirths).toFixed(2)}`, 'gold'); save(); }, 600);
};
E.travel = (e, instant) => E.travelFloor(e, instant);
E.goGround = () => { $('fade').style.opacity = 1; setTimeout(() => { E.player.pos.set(-16, 0.2, 32); E.player.vy = 0; E.camRig.target.copy(E.player.pos); E.camRig.cur = 6; $('fade').style.opacity = 0; }, 380); };
E.travelFloor = (e, instant) => {
  const go = () => { const y = e * FH + PLAT.top; E.player.pos.set(0, y + 0.1, e < ERA_FLOORS ? 19 : 12); E.player.vy = 0; E.player.yaw = Math.PI; E.camRig.yaw = 0; E.camRig.target.copy(E.player.pos); E.camRig.cur = 6; };
  if (instant) { go(); return; }
  $('fade').style.opacity = 1; setTimeout(() => { go(); $('fade').style.opacity = 0; E.resume(); }, 380);
};

// ---------- settings & atmosphere ----------
E.applySettings = () => {
  const s = E.S.settings, hi = s.quality !== 'low';
  E.dprCap = hi ? Math.min(devicePixelRatio, 1.5) : Math.min(devicePixelRatio, 1); E.dpr = Math.min(E.dpr || E.dprCap, E.dprCap);
  renderer.setPixelRatio(E.dpr); renderer.setSize(innerWidth, innerHeight); if (composer) { composer.setPixelRatio(E.dpr); composer.setSize(innerWidth, innerHeight); }
  const ms = hi ? 2048 : 1024; if (sun.shadow.mapSize.x !== ms) { sun.shadow.mapSize.set(ms, ms); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  E.audio.vol = { music: s.music, sfx: s.sfx }; E.audio.apply();
};
const cA = new THREE.Color(), cB = new THREE.Color(), cT = new THREE.Color();
function eraWeights(p) { const L = NE - 1, w = new Array(NE).fill(0), f = clamp((p.y - 1) / FH, 0, L); if (f >= L) { w[L] = 1; return w; } const i = Math.floor(f), k = f - i; w[i] = 1 - k; w[i + 1] = k; return w; }
function mixCol(w, key, out) { out.setRGB(0, 0, 0); w.forEach((k, i) => { if (!k) return; cT.set(ERAS[i].sky[key]); out.r += cT.r * k; out.g += cT.g * k; out.b += cT.b * k; }); return out; }
const mixNum = (w, key) => w.reduce((a, k, i) => a + k * ERAS[i].sky[key], 0);
const skyCol = { top: new THREE.Color(), hor: new THREE.Color(), fog: new THREE.Color(), sun: new THREE.Color(), hs: new THREE.Color(), hg: new THREE.Color() };
function atmosphere(dt, focus, t) {
  const w = eraWeights(focus); E.viewEra = w.indexOf(Math.max(...w));
  mixCol(w, 'top', skyCol.top); mixCol(w, 'hor', skyCol.hor); mixCol(w, 'fog', skyCol.fog); mixCol(w, 'sun', skyCol.sun); mixCol(w, 'hemiS', skyCol.hs); mixCol(w, 'hemiG', skyCol.hg);
  const u = W.sky.material.uniforms; u.uTop.value.copy(skyCol.top); u.uHor.value.copy(skyCol.hor); u.uSunC.value.copy(skyCol.sun); u.uStars.value = mixNum(w, 'stars'); u.uNeb.value = mixNum(w, 'neb'); u.uTime.value = t;
  W.sky.position.copy(cam.position);
  scene.fog.color.copy(skyCol.fog); scene.fog.density = mixNum(w, 'den') * 0.22; // crisp blocky view distance
  sun.color.copy(skyCol.sun); sun.intensity = mixNum(w, 'sunI'); hemi.color.copy(skyCol.hs); hemi.groundColor.copy(skyCol.hg); hemi.intensity = mixNum(w, 'hemi');
  renderer.toneMappingExposure = mixNum(w, 'exp') * 0.58;
  scene.environmentIntensity = mixNum(w, 'env');
  const sd = new THREE.Vector3(0.45, 0.8, 0.35).normalize(); u.uSun.value.copy(sd);
  sun.target.position.set(Math.round(focus.x), Math.round(focus.y), Math.round(focus.z)); sun.position.copy(sun.target.position).addScaledVector(sd, 120);
  if (bloom) bloom.strength = mixNum(w, 'bloom') * 0.45; // classic: crisp, barely any glow
  W.planets.visible = mixNum(w, 'stars') > 0.2;
  E.rain && E.rain.update(dt, cam.position, insideTower(cam.position) ? 0 : (w[ERAS.findIndex(e => e.key === 'cyber')] || 0));
}

// ---------- input ----------
const inp = { f: 0, b: 0, l: 0, r: 0, sprint: 0, jump: false, jumpHeld: false, attack: false, lockYaw: null };
let drag = false, lastX = 0, lastY = 0, moved = 0;
E.resume = () => { };
function setupInput() {
  const c = $('gl');
  addEventListener('keydown', e => {
    if (e.target.tagName === 'TEXTAREA' || (e.target.tagName === 'INPUT' && e.target.type !== 'range')) return;
    const k = e.code; if (E.mode !== 'play' || E.cine) return;
    if (k === 'Slash') { e.preventDefault(); $('chatIn').focus(); return; }
    if (k === 'Tab') { e.preventDefault(); ui.board(true); return; }
    if (k === 'Escape') { if (E.panel) ui.close(); else ui.open('menu'); return; }
    const panels = { KeyI: 'pack', Backquote: 'pack', KeyC: 'col' };
    if (panels[k]) { if (E.panel === panels[k]) ui.close(); else { E.audio.click(); ui.open(panels[k]); } return; }
    if (E.panel) return;
    if (k === 'KeyW' || k === 'ArrowUp') inp.f = 1; if (k === 'KeyS' || k === 'ArrowDown') inp.b = 1; if (k === 'KeyA') inp.l = 1; if (k === 'KeyD') inp.r = 1;
    if (k === 'ArrowLeft') E.camRig.yaw += 0.12; if (k === 'ArrowRight') E.camRig.yaw -= 0.12;
    if ((k === 'ShiftLeft' || k === 'ShiftRight') && !e.repeat) setShiftLock(!E.shiftLock);
    if (k === 'Space') { e.preventDefault(); if (!e.repeat) inp.jump = true; inp.jumpHeld = true; }
    if ((k === 'KeyE' || k === 'KeyF') && !e.repeat) inp.attack = true;
    if (/^Digit[1-9]$/.test(k) && !e.repeat) { selectSlot(+k.slice(5) - 1); markDirty(); }
    if (k === 'KeyQ' && !e.repeat && E.S.sel >= 0) { selectSlot(E.S.sel); markDirty(); }
  });
  addEventListener('keyup', e => { const k = e.code; if (k === 'Tab') ui.board(false); if (k === 'KeyW' || k === 'ArrowUp') inp.f = 0; if (k === 'KeyS' || k === 'ArrowDown') inp.b = 0; if (k === 'KeyA') inp.l = 0; if (k === 'KeyD') inp.r = 0; if (k === 'Space') inp.jumpHeld = false; });
  addEventListener('blur', () => { inp.f = inp.b = inp.l = inp.r = 0; inp.jumpHeld = false; });
  // blocky mouse: right-drag (or left-drag) turns the camera, a left click uses your item, wheel zooms (all the way to first person), Shift toggles Shift Lock
  const look = (dx, dy) => { const s = E.S.settings.sens; E.camRig.yaw -= dx * 0.0046 * s; E.camRig.pitch = clamp(E.camRig.pitch + dy * 0.0036 * s * (E.S.settings.invert ? -1 : 1), -1.2, 1.35); };
  let btn = -1;
  c.addEventListener('pointerdown', e => {
    if (E.mode !== 'play' || E.panel) return;
    if (document.pointerLockElement === c) { if (e.button === 0) inp.attack = true; return; }
    btn = e.button; drag = true; moved = 0; lastX = e.clientX; lastY = e.clientY; try { c.setPointerCapture(e.pointerId); } catch (_) { }
  });
  c.addEventListener('pointermove', e => {
    E.mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    if (document.pointerLockElement === c) { look(e.movementX, e.movementY); return; }
    if (!drag) return; const dx = e.clientX - lastX, dy = e.clientY - lastY; lastX = e.clientX; lastY = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (btn === 2 || moved > 6) look(dx, dy);
  });
  c.addEventListener('pointerup', e => { if (drag && btn === 0 && moved <= 6 && E.mode === 'play' && !E.panel) { inp.attack = true; if (E.camRig.dist < 1.3) setShiftLock(true, true); } drag = false; btn = -1; });
  c.addEventListener('contextmenu', e => e.preventDefault());
  c.addEventListener('wheel', e => { e.preventDefault(); const d = E.camRig.dist; let n = d * (1 + Math.sign(e.deltaY) * 0.12); if (e.deltaY < 0 && d < 3.2) n = 0.5; if (e.deltaY > 0 && d < 1) n = 3.2; E.camRig.dist = clamp(n, 0.5, 40); if (E.camRig.dist < 1 && !E.shiftLock) setShiftLock(true, true); if (E.camRig.dist >= 1 && E.fpLock) { E.fpLock = false; setShiftLock(false); } }, { passive: false });
  /* touch controls: a thumb stick on the left, jump and attack on the right; one-finger drag on the world turns the camera, two fingers zoom */
  {
    const tui = document.createElement('div'); tui.id = 'touch';
    tui.innerHTML = '<div id="tjoy"><i></i></div><button id="tjump" aria-label="Jump">⤒</button><button id="tatk" aria-label="Attack">⚔</button>';
    document.body.appendChild(tui);
    const on = () => { if (!document.body.classList.contains('touchui')) { document.body.classList.add('touchui'); } };
    if (matchMedia('(pointer: coarse)').matches) on();
    addEventListener('touchstart', on, { passive: true });
    const joy = $('tjoy'), knob = joy.querySelector('i'); let jid = null, jx0 = 0, jy0 = 0;
    const setJ = (dx, dy) => { const R = 46, d = Math.hypot(dx, dy), k = d > R ? R / d : 1; knob.style.transform = `translate(${dx * k}px,${dy * k}px)`; const ax = dx * k / R, ay = -dy * k / R, m = Math.hypot(ax, ay); if (m < 0.15) { inp.jx = inp.jy = 0; } else { inp.jx = ax; inp.jy = ay; } };
    joy.addEventListener('pointerdown', e => { e.preventDefault(); jid = e.pointerId; const r = joy.getBoundingClientRect(); jx0 = r.left + r.width / 2; jy0 = r.top + r.height / 2; try { joy.setPointerCapture(jid); } catch (_) { } setJ(e.clientX - jx0, e.clientY - jy0); });
    joy.addEventListener('pointermove', e => { if (e.pointerId !== jid) return; setJ(e.clientX - jx0, e.clientY - jy0); });
    const jEnd = e => { if (e.pointerId !== jid) return; jid = null; inp.jx = inp.jy = 0; knob.style.transform = ''; };
    joy.addEventListener('pointerup', jEnd); joy.addEventListener('pointercancel', jEnd);
    const jb = $('tjump'); jb.addEventListener('pointerdown', e => { e.preventDefault(); inp.jump = true; inp.jumpHeld = true; }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) jb.addEventListener(ev, () => { inp.jumpHeld = false; });
    $('tatk').addEventListener('pointerdown', e => { e.preventDefault(); if (E.mode === 'play' && !E.panel) inp.attack = true; });
    /* pinch zoom on the world */
    const pts = new Map(); let pd0 = 0, dist0 = 0;
    c.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()]; pd0 = Math.hypot(a[0] - b[0], a[1] - b[1]); dist0 = E.camRig.dist; drag = false; } });
    c.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2 && pd0 > 0) { const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); E.camRig.dist = clamp(dist0 * pd0 / Math.max(20, d), 3.2, 40); drag = false; } });
    const pEnd = e => { pts.delete(e.pointerId); if (pts.size < 2) pd0 = 0; };
    c.addEventListener('pointerup', pEnd); c.addEventListener('pointercancel', pEnd);
  }
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement !== c && E.shiftLock) { E.shiftLock = false; E.fpLock = false; $('cross').classList.remove('lock'); } });
}
E.mouse = new THREE.Vector2();
function setShiftLock(on, fp) {
  const c = $('gl'); E.shiftLock = on; E.fpLock = !!(on && fp);
  if (on) { try { const p = c.requestPointerLock(); p && p.catch && p.catch(() => { E.shiftLock = false; }); } catch (_) { E.shiftLock = false; } if (!fp) ui.toast('Shift Lock on — your builder faces where you look (Shift to turn off)'); }
  else { if (document.pointerLockElement) document.exitPointerLock(); }
  $('cross').classList.toggle('lock', !!on);
}
// which way you swing: the camera in Shift Lock / first person, otherwise the way your builder faces (like classic)
E.aimYaw = () => (E.shiftLock || E.camRig.dist < 1) ? E.camRig.yaw + Math.PI : E.player.yaw;
// aim ray through the mouse (screen centre when the mouse is locked)
const _rc = new THREE.Raycaster();
E.aimRay = () => { _rc.setFromCamera(document.pointerLockElement ? new THREE.Vector2(0, 0) : E.mouse, cam); return _rc.ray; };

// ---------- per-frame gameplay ----------
let detailT = 0; const detailVis = E.detailVis = new Array(NE).fill(true);
// only the floor you are on (and the one the camera is on) runs full machines; the others earn from their rate
function detailCull(dt) {
  const now = performance.now(); if (now < detailT) return; detailT = now + 300;
  const ref = E.mode === 'play' && !E.cine ? E.player.pos : E.cine ? E.cine.look : new THREE.Vector3(0, 0, 0), pf = floorOf(ref.y), cf = floorOf(cam.position.y);
  for (let e = 0; e < NE; e++) { const v = !!(e === pf || e === cf || (E.cine && E.cine.e === e)); if (v !== detailVis[e]) { detailVis[e] = v; F.setZoneDetail(e, v); } if (E.zoneOpen(e)) E.zoneProps[e].visible = Math.abs(e - pf) <= 1 || v; }
  if (E.mode === 'play' && pf < NE) warm(Math.min(pf, E.S.era));
  // floors far above/below you are hidden entirely while you're inside the tower (you can't see them through the slabs)
  const inside = E.mode === 'play' && !E.cine && insideTower(E.player.pos), S = E.S;
  W.zones.forEach((z, e) => { if (e > S.era) return; z.group.visible = !inside || Math.abs(e - pf) <= 1 || !!(E.cine && E.cine.e === e); });
  const near = e => !inside || Math.abs(e - pf) <= 1;
  E.relicObjs.forEach(r => r.obj.visible = !S.relics.includes(r.i) && r.e <= S.era && near(r.e));
  E.blueObjs.forEach(b => b.obj.visible = !S.blueprints.includes(b.id) && b.e <= S.era && (b.ground ? !inside || pf <= 1 : near(b.e)));
  const low = E.mode !== 'play' || E.player.pos.y < 30 || cam.position.y < 40; E.gearShop.g.visible = false; E.dummies.group && (E.dummies.group.visible = false); E.groundDeco && (E.groundDeco.visible = false);
}
let towerCD = 0, lastTower = null, lastWeapon = null;
let lastPad = null, padCD = 0, hudT = 0, saveT = 0, rateT = 0, floatT = 0, miniT = 0, fpsT = 0, frames = 0, lowChecked = false, playT = 0;
function gameplay(dt, t) {
  const S = E.S, p = E.player;
  S.stats.time += dt; playT += dt;
  p.frozen = me.dead > 0;
  p.lowGrav = p.pos.y > (NE - 2) * FH - 1;
  inp.lockYaw = (E.shiftLock || E.camRig.dist < 1) ? E.camRig.yaw + Math.PI : null;
  p.update(dt, E.panel ? {} : inp, E.camRig.yaw);
  // factory pads
  padCD -= dt; const pd = me.dead ? null : F.padUnder(p.pos);
  if (pd !== lastPad) { lastPad = pd; if (pd && pd.it.type === 'rebirth') { if (S.money >= F.price(pd.it) && F.available(pd.it)) { E.audio.click(); ui.open('rebirth'); } else ui.toast(`Rebirth: need ${F.money(F.price(pd.it) - S.money)} more`, 'bad'); padCD = 0.4; } else if (pd && padCD <= -0.2) { const r = F.tryBuy(pd.it); if (!r.ok) { E.audio.error(); ui.toast(`${pd.it.name}: ${r.why}`, 'bad'); } padCD = 0.4; } else if (pd) padCD = Math.max(padCD, 0.4); }
  else if (pd && pd.it.type !== 'rebirth' && padCD <= 0 && E.S.money >= F.price(pd.it) && F.available(pd.it)) { F.tryBuy(pd.it); padCD = 0.6; }
  // tower pads: build the next part (keeps building while you stand on it and can pay) / elevator
  towerCD -= dt; const tp = me.dead ? null : E.tb.padAt(p.pos);
  if (tp !== lastTower) { lastTower = tp; if (tp === 'buy') { const r = E.buyPart(); if (!r.ok) { E.audio.error(); ui.toast(r.why, 'bad'); } towerCD = 0.7; } if (tp === 'lift' && !E.panel) { E.audio.click(); ui.open('travel'); } }
  else if (tp === 'buy' && towerCD <= 0) { const np = E.tb.partInfo(); if (np && S.money >= np.price) E.buyPart(); towerCD = 0.7; }
  const wp = me.dead ? null : E.shop.padAt(p.pos);
  const ip = wp;
  if ((ip && ip.id) !== lastWeapon) { lastWeapon = ip && ip.id; if (ip) takeItem(ip); }
  const info = tp === 'buy' ? E.tb.partInfo() : null;
  if (pd) ui.hint(`<b>${pd.it.name}</b>&nbsp;·&nbsp;${pd.it.desc}`); else if (ip) ui.hint(`<b style="color:${RARITY[ip.rarity][1]}">${ip.name}</b>&nbsp;·&nbsp;${ip.kind === 'weapon' ? `${ip.dmg} damage · ${ip.move}` : ip.desc}${(ip.kind === 'gear' ? S.gear : S.weapons).includes(ip.id) ? ' · owned' : ''}`); else if (info) ui.hint(`<b>${info.name}</b>&nbsp;·&nbsp;${info.desc}`); else ui.hint(null);
  // claim the tycoon by walking in
  if (!S.claimed && insideTower(p.pos) && p.pos.y < 5) {
    S.claimed = true; E.audio.eraUnlock(0); F.burst(0, 3, 22, 0xffe070, 40); ui.toast('This tycoon is yours! Step on the green buttons to build.', 'gold'); setTimeout(() => ui.toast('Cash piles up on each generator — step on the green strip in front of it to collect', 'gold'), 3500);
    F.refreshPads(); E.tb.refresh(true); save();
  }
  // tycoon-style: step on the green strip in front of a generator to collect what it stored
  { const G = me.dead ? null : F.genUnder(p.pos); if (G && F.stored(G) >= 1) { const v = F.collectGen(G); E.audio.collect(0); ui.bump(); F.burst(G.x, G.y0 + 1, G.cz, 0x5aff4a, 16); floatText(G.x, G.y0 + 2.6, G.cz, '+' + F.money(v), '#5aff4a', 1.4); } }
  // generators pop their cash
  // relics & blueprints
  for (const r of E.relicObjs) { if (!r.obj.visible) continue; r.obj.position.y = r.base + Math.sin(t * 2 + r.i) * 0.18; r.gem.rotation.y = t * 1.6; if (p.pos.distanceToSquared(r.obj.position.clone().setY(r.obj.position.y - 1)) < 2.4) { r.obj.visible = false; S.relics.push(r.i); E.audio.relic(); F.burst(r.obj.position.x, r.obj.position.y, r.obj.position.z, 0xffd34a, 30); ui.toast(`Relic found (${S.relics.length}/${RELICS.length}) — +5% income forever!`, 'gold'); E.rate = F.totalRate(); F.refreshPads(); save(); } }
  for (const b of E.blueObjs) { if (!b.obj.visible) continue; b.obj.position.y = b.base + Math.sin(t * 2) * 0.15; b.obj.rotation.y = t; if (p.pos.distanceToSquared(b.obj.position.clone().setY(b.obj.position.y - 1.2)) < 2.4) { b.obj.visible = false; S.blueprints.push(b.id); E.audio.relic(); F.burst(b.obj.position.x, b.obj.position.y, b.obj.position.z, 0x6ab0ff, 24); ui.toast(`Secret blueprint: ${b.name}! A new pad appeared on its floor.`, 'gold'); F.refreshPads(); save(); } }
  // upgrade kiosks (open when you stop in front of one)

  // guidance arrow → cheapest pad you can afford on this floor
  let best = null, bd = 1e9; for (const q of F.allPads) { if (!q.shown) continue; const d = q.g.position.distanceToSquared(p.pos) + (q.afford ? 0 : 1e6) + F.price(q.it) * 1e-9; if (d < bd) { bd = d; best = q; } }
  const gd = best ? best.g.position.distanceTo(p.pos) : 0;
  E.guide.visible = !!best && gd > 5 && best.afford && Math.abs(best.g.position.y - p.pos.y) < 5;
  if (E.guide.visible) { const a = Math.atan2(best.g.position.x - p.pos.x, best.g.position.z - p.pos.z); E.guide.position.set(p.pos.x + Math.sin(a) * 1.7, p.pos.y + 0.6 + Math.sin(t * 5) * 0.08, p.pos.z + Math.cos(a) * 1.7); E.guide.rotation.set(Math.PI / 2, a, 0); }
  // combat
  combatTick(dt); updateInventory(dt, t);
  if (!E.bubble) { E.bubble = makeBubble(); E.player.rig.root.add(E.bubble); } E.bubble.visible = me.prot > 0; if (E.bubble.visible) E.bubble.material.opacity = 0.14 + Math.sin(t * 8) * 0.05;
  { const it = held(); updateTrail(E.player.rig, E.player.st.swing > 0.08 && !!me.w, it ? RARITY[it.rarity][1] : '#fff', dt); }
  if (inp.attack) { inp.attack = false; attack(); }
  if (me.dead > 0) { me.dead -= dt; if (me.dead <= 0) { me.dead = 0; me.hp = me.mh; me.prot = 3; E.player.respawn(); E.player.rig.root.visible = true; ui.toast('Back in the fight — 3 seconds of shield'); } }
  E.dummies.update(dt); if (E.mode === 'play') E.bots.update(dt, t); updateDebris(dt); updateBubbles(dt);
  // Spike Trap: hurts intruders standing on it
  trapT -= dt; if (E.trap && false && trapT <= 0) { trapT = 0.5; for (const tg of targetsAll()) if (Math.abs(tg.pos.x - E.trap.x) < 2.6 && Math.abs(tg.pos.z - E.trap.z) < 2.6 && Math.abs(tg.pos.y - E.trap.y) < 1.5) dealHit(tg, 12, 2, false); }
  // Quick Fall: the blue tile on every upper floor drops you straight back to the ground floor
  if (!me.dead) { const qf = floorOf(p.pos.y); if (qf >= 1 && qf <= S.era && insideTower(p.pos) && Math.abs(p.pos.x - QF.x) < 1.5 && Math.abs(p.pos.z - QF.z) < 1.5) { E.audio.blink(); F.burst(p.pos.x, p.pos.y + 1, p.pos.z, 0x40a8ff, 16); E.player.pos.set(0, PLAT.top + 0.2, PLAT.d / 2 - 8); E.player.vy = 0; ui.toast('Whoosh!'); } }
  // other players' bases: their laser doors KO you, their COLLECT pad lets you raid their bank
  raidT -= dt;
  for (const r of net.remotes.values()) {
    if (!r.cl || r.slot == null || r.slot === net.slot) continue;
    if (!me.dead && me.prot <= 0 && r.ld) for (const d of remoteDoors(r)) if (p.pos.x + 0.4 > d.minx && p.pos.x - 0.4 < d.maxx && p.pos.z + 0.4 > d.minz && p.pos.z - 0.4 < d.maxz && p.pos.y + 1.8 > d.bottom && p.pos.y < d.top) { knockOut(r.peer, r.name, 'laser'); break; }
    if (raidT <= 0 && !me.dead && onRaidStrip(r, p.pos)) { raidT = 8; me.stealSeq = (me.stealSeq || 0) + 1; me.steal = [r.peer, me.stealSeq]; ui.toast(`Raiding ${r.name}'s bank…`, 'gold'); E.audio.swing(2); }
  }
  plotsT -= dt; if (plotsT <= 0) { plotsT = 1; if (W.mySlot !== net.slot) W.setSlot(net.slot);
    for (const P of W.plots) { if (P.k === net.slot) continue; let o = null; for (const r of net.remotes.values()) if (r.slot === P.k && r.cl) o = r; const ob = !o && E.bots.on ? E.bots.list.find(b => b.k === P.k) : null; if (ob) o = { name: ob.name, F: ob.floors, pr: { era: ob.floors - 1 } }; const nm = o ? `${o.name}'s Tycoon` : ''; if (nm !== P.owner) { P.owner = nm; drawLabel(P.sign, o ? [nm, `${o.F | 0} floors · ${ERAS[Math.min(NE - 1, o.pr.era | 0)].name}`] : ['UNCLAIMED PLOT', 'another player can build here'], { acc: o ? '#ff8a7a' : '#9aa4b2' }); } } }
  { const pf = floorOf(p.pos.y); if (insideTower(p.pos) && E.tb.hasSlab(pf)) E.shop.setFloor(pf, E.tb.floorY(pf)); else E.shop.setFloor(-1); }
  netUpdate(dt);
  // factory
  F.step(dt, t, p.pos);
  F.animatePads(t);
  rateT -= dt; if (rateT <= 0) { rateT = 1; E.rate = F.totalRate(); F.refreshPads(); E.tb.refresh(); E.shop.refresh(); E.gearShop.refresh(); E.laneMarks.forEach((row, e) => row.forEach((m, l) => m.visible = !F.zones[e].lanes[l].active)); }
  floatT -= dt; if (floatT <= 0) { floatT = 0.35; F.drainCollected((x, y, z, v, e) => floatText(x, y, z, '+' + F.money(v), ERAS[e].accent)); }
  hudT -= dt; if (hudT <= 0) { hudT = 0.12; ui.hud(0.12); renderHotbar(); E.base.refresh(S, net.myName ? `${net.myName}'s Tycoon` : 'Your Tycoon'); if (E.panel === 'shop' || E.panel === 'up') { if (!E._pr || t - E._pr > 0.6) { E._pr = t; ui.render(); } } }
  miniT -= dt; if (miniT <= 0) { miniT = 0.1; ui.mini(); }
  saveT -= dt; if (saveT <= 0) { saveT = 15; save(); }
  adapt(dt);
  const nearM = Math.min(8, (F.zones[zoneAt(p.pos)].gens || []).length); E.audio.update(dt, E.viewEra ?? 0, nearM, p.pos.y > (NE - 2) * FH - 1);
}
// rack / gear-shop pads: buy once, then it's in your hotbar
function takeItem(it) {
  const S = E.S, list = it.kind === 'gear' ? S.gear : S.weapons;
  if (!list.includes(it.id)) {
    if (S.money < it.price) { E.audio.error(); ui.toast(`${it.name}: need ${F.money(it.price - S.money)} more`, 'bad'); return; }
    S.money -= it.price; list.push(it.id); E.audio.buy(it.kind === 'gear' ? 3 : Math.min(4, it.f)); ui.bump(); ui.success();

  }
  if (it.use === 'passive') { applyStats(S, E.floors); markDirty(); E.gearShop.refresh(); save(); return; }
  const i = addToHotbar(it.id); if (i < 0) { ui.toast('Hotbar full — open the backpack (I) to rearrange', 'bad'); }
  else if (S.sel !== i) { selectSlot(i, false); }
  markDirty(); E.shop.refresh(); E.gearShop.refresh(); const pp = E.player.pos; F.burst(pp.x, pp.y + 1.5, pp.z, new THREE.Color(RARITY[it.rarity][1]).getHex(), 12); save();
}
const targetsAll = () => [...E.dummies.list.filter(d => d.dead <= 0).map(d => ({ kind: 'dummy', pos: d.pos, d })), ...E.bots.targets(), ...netTargets()];
function dealHit(h, dmg, kb, crit, from) {
  const t = h;
  if (t.kind === 'dummy') E.dummies.hit(t.d, dmg); else if (t.kind === 'bot') E.bots.hit(t.b, dmg, kb); else { sendHit(t.r, dmg, kb); t.r.st.hurt = 1; }
  F.burst(t.pos.x, t.pos.y + 1.4, t.pos.z, crit ? 0xffd34a : 0xffe0a0, crit ? 16 : 8);
  floatText(t.pos.x, t.pos.y + 2.6, t.pos.z, (crit ? 'CRIT ' : '') + '-' + dmg, crit ? '#ffd34a' : '#ffb04a', crit ? 1.5 : 1);
}
function attack() {
  const it = held() || { kind: 'weapon', s: 0, f: 0, rarity: 0, dmg: 6, fist: true }; if (me.dead) return;
  if (it.kind === 'gear') { if (it.use === 'click') useGear(it); return; }
  if (it.wk === 'throw') { throwRock(it); return; } // the Rock is thrown, not swung
  if (it.wk === 'shoot') { shootGun(it); return; }
  if (it.wk === 'chain') { chainGrip(it); return; }
  const hits = swing(targetsAll()); if (!hits) return;
  E.audio.swing(Math.min(9, it.s + Math.min(4, it.f)));
  const p = E.player.pos;
  if (it.s === 4) { for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; F.puff(p.x + Math.cos(a) * 2.2, p.y + 0.3, p.z + Math.sin(a) * 2.2, 0xd8c8a8, 1.2); } shake(0.25); }
  if (me.comboHit) { const f = E.player.faceYaw; F.burst(p.x + Math.sin(f) * 1.6, p.y + 1.3, p.z + Math.cos(f) * 1.6, new THREE.Color(RARITY[it.rarity][1]).getHex(), 10); }
  for (const h of hits) { dealHit(h.t, h.dmg, h.kb, h.crit); E.audio.hit(); }
  if (me.legend && hits.length) { // shockwave: half damage to everyone within 4.5 m of the first target
    const c = hits[0].t.pos, col = new THREE.Color(RARITY[4][1]).getHex(); F.burst(c.x, c.y + 1, c.z, col, 30); for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; F.puff(c.x + Math.cos(a) * 3, c.y + 0.4, c.z + Math.sin(a) * 3, col, 1.4); }
    E.audio.boom(); shake(0.35); floatText(c.x, c.y + 3.4, c.z, 'SHOCKWAVE!', RARITY[4][1], 1.3);
    for (const t of targetsAll()) { if (hits.some(h => h.t === t)) continue; if (t.pos.distanceTo(c) < 4.5) dealHit(t, Math.round(it.dmg * 0.5), 12, false); }
  }
  if (hits.length) { shake(hits.some(h => h.crit) ? 0.3 : 0.15); hitStop = 0.05; }
}
E.boltTargets = () => targetsAll();
E.onBolt = (t, dmg) => { dealHit(t, dmg, 4, false); E.audio.hit(); };
E.onPull = t => { const p = E.player.pos, d = p.clone().sub(t.pos).setY(0); const L = d.length(); if (L < 2) return; d.normalize().multiplyScalar(Math.max(0, L - 2) * 6); if (t.kind === 'bot') t.b.kb.copy(d); };
E.onBomb = (at, dmg, R, remote) => {
  if (remote && E.player.pos.distanceTo(at) > 60) return;
  if (!remote) { me.fxSeq = (me.fxSeq || 0) + 1; me.fx = [+at.x.toFixed(1), +at.y.toFixed(1), +at.z.toFixed(1), me.fxSeq]; }
  E.audio.boom(); F.burst(at.x, at.y + 0.5, at.z, 0xff8a30, 40); for (let i = 0; i < 16; i++) F.puff(at.x + (Math.random() - 0.5) * 3, at.y + Math.random() * 2, at.z + (Math.random() - 0.5) * 3, 0x5a5250, 3);
  const dd = E.player.pos.distanceTo(at); if (dd < 25) shake(Math.max(0.1, 0.6 - dd / 40));
  if (remote) return;
  for (const t of targetsAll()) { const d = t.pos.distanceTo(at); if (d > R) continue; const dmg2 = Math.round(dmg * (1 - d / R * 0.5)); dealHit(t, dmg2, 14, false); }
};
let raidT = 0, plotsT = 0, trapT = 0;
const QF = { x: -24, z: 15 };
function buildPlaza() { // round plaza with blue rings where the roads cross
  const c = document.createElement('canvas'); c.width = c.height = 512; const g2 = c.getContext('2d'); g2.fillStyle = '#eceef2'; g2.beginPath(); g2.arc(256, 256, 254, 0, 7); g2.fill(); 
  for (const [r, w] of [[220, 22], [150, 16], [80, 12]]) { g2.strokeStyle = '#2f7fe0'; g2.lineWidth = w; g2.beginPath(); g2.arc(256, 256, r, 0, 7); g2.stroke(); } g2.fillStyle = '#2f7fe0'; g2.beginPath(); g2.arc(256, 256, 28, 0, 7); g2.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.CircleGeometry(20, 48), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2 })); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.12, 0); m.receiveShadow = true; W.layout.add(m); // the centre of the town
}
function buildQuickFall() { for (let e = 1; e < NE; e++) { const g = new THREE.Group(); g.position.set(QF.x, PLAT.top + 0.04, QF.z); const m = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 2.6), mat(0x3a8aff, { e: 0x1a5aff, ei: 0.8, r: 0.4 })); g.add(m); const l = labelSprite(['Drop Chute', 'back to ground floor'], { plain: true, w: 3.2 }); drawLabel(l, ['Drop Chute', 'down'], { plain: true, acc: '#7ac8ff' }); l.position.y = 2.6; g.add(l); E.zoneProps[e].add(g); } }
// blocky death: the avatar breaks apart into its blocks
const debris = [];
E.shatter = (rig, pos) => {
  const mats = [rig.shirtM, rig.overM, rig.overM, rig.shirtM, rig.shirtM, null];
  const sizes = [[0.8, 0.84, 0.44], [0.32, 0.8, 0.34], [0.32, 0.8, 0.34], [0.26, 0.8, 0.28], [0.26, 0.8, 0.28], [0.62, 0.6, 0.6]];
  const offs = [[0, 1.4, 0], [-0.2, 0.55, 0], [0.2, 0.55, 0], [-0.52, 1.4, 0], [0.52, 1.4, 0], [0, 2.15, 0]];
  sizes.forEach((sz, i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...sz), mats[i] || new THREE.MeshStandardMaterial({ color: 0xf2c25a, roughness: 0.5 })); m.castShadow = true;
    m.position.set(pos.x + offs[i][0], pos.y + offs[i][1], pos.z + offs[i][2]); scene.add(m);
    debris.push({ m, vx: (Math.random() - 0.5) * 6 + offs[i][0] * 6, vy: 3 + Math.random() * 4, vz: (Math.random() - 0.5) * 6, rx: (Math.random() - 0.5) * 10, rz: (Math.random() - 0.5) * 10, t: 0, gy: pos.y });
  });
};
function updateDebris(dt) {
  for (let i = debris.length - 1; i >= 0; i--) {
    const d = debris[i]; d.t += dt; d.vy -= 24 * dt; d.m.position.x += d.vx * dt; d.m.position.y += d.vy * dt; d.m.position.z += d.vz * dt; d.m.rotation.x += d.rx * dt; d.m.rotation.z += d.rz * dt;
    if (d.m.position.y < d.gy + 0.2) { d.m.position.y = d.gy + 0.2; d.vy *= -0.3; d.vx *= 0.6; d.vz *= 0.6; d.rx *= 0.5; d.rz *= 0.5; }
    if (d.t > 3) { scene.remove(d.m); d.m.geometry.dispose(); debris.splice(i, 1); }
  }
}
E.banner = t => ui.banner(t);
E.resetChar = () => { if (!me.dead) knockOut(null, 'yourself', 'reset'); };
E.sendChat = t => { me.chatSeq = (me.chatSeq || 0) + 1; me.chat = [me.chatSeq, t]; };
E.localSay = t => { if (ZANY) { const q = safeChat(t); if (!q) { ui.sys('On Zanycade you can send quick chat only: ' + QUICK.filter(x => x[0] !== '/').join(' · '), '#ffe36a'); return; } t = q; } const em = emoteOf(t); if (em) E.player.st.emote = { name: em, t: 0 }; else { ui.chat(net.myName || 'You', t, '#7ad0ff'); sayBubble(E.player.rig, t); } E.sendChat(t); };
E.botChat = (b, t) => { ui.chat(b.name, t, ['#8aff8a', '#ff7a7a', '#ffd34a'][b.i % 3]); sayBubble(b.rig, t); };
// AI test players hook into the same paths as real players
E.onBotHit = (b, dmg, kb) => { const was = me.dead; onNet('hurt', { dmg, kb, r: b, from: null }); if (!was && me.dead) { b.kills = (b.kills || 0) + 1; b.st.emote = { name: Math.random() < 0.5 ? 'dance' : 'laugh', t: 0 }; b.cd = 3; E.botChat(b, ['ez', 'get good', 'lol', 'gg ez'][Math.floor(Math.random() * 4)]); } };
E.onBotLaserKO = 0;
E.onBotKill = b => onNet('kill', { r: b });
E.onBotRaid = b => onNet('robbed', { r: b, seq: 0 });
E.onBotLaser = b => { if (!me.dead) { knockOut(null, b.name, 'laser'); b.kills = (b.kills || 0) + 1; } };
E.onRaidBot = (b, amt) => onNet('loot', { r: b, amt });
E.onBotZapped = b => { ui.feed(`Your laser door ⚡ ${b.name}`, 'good'); };
function knockOut(fromPeer, name, why) {
  if (me.dead) return; E.shatter(E.player.rig, E.player.pos); me.hp = 0; me.dead = 4; me.deaths++; me.deathSeq++; me.killedBy = [fromPeer, me.deathSeq]; E.player.rig.root.visible = false; E.audio.ko(); F.burst(E.player.pos.x, E.player.pos.y + 1, E.player.pos.z, 0xff5a4a, 30);
  if (why === 'reset') { ui.sys('You reset your character.'); return; }
  ui.toast(why === 'laser' ? `Zapped by ${name}'s laser door! Respawning…` : `Knocked out by ${name}! Respawning…`, 'bad'); ui.feed(`${name} ⚔ You`, 'bad');
}
let shakeAmt = 0, hitStop = 0; function shake(a) { shakeAmt = Math.max(shakeAmt, a); }
function onNet(type, d) {
  if (type === 'hurt') {
    if (me.dead || me.prot > 0 || E.mode !== 'play' || E.cine) return;
    me.hp -= d.dmg; me.lastHit = performance.now(); E.player.st.hurt = 1; E.audio.hurt();
    const k = E.player.pos.clone().sub(d.r.pos).setY(0); if (k.lengthSq() > 0.01) { k.normalize().multiplyScalar(d.kb || 6); E.player.knock = k; if ((d.kb || 0) > 9) E.player.vy = Math.max(E.player.vy, 5); } shake(0.2);
    $('flash').style.background = '#ff2a2a'; $('flash').style.opacity = 0.25; setTimeout(() => { $('flash').style.opacity = 0; setTimeout(() => $('flash').style.background = '', 200); }, 90);
    floatText(E.player.pos.x, E.player.pos.y + 2.4, E.player.pos.z, '-' + Math.round(d.dmg), '#ff5a4a');
    if (E.S.gear.includes('g-thorn') && d.dmg > 1) { if (d.r.bot) E.bots.hit(d.r, Math.round(d.dmg * 0.25), 3); else sendHit(d.r, Math.round(d.dmg * 0.25), 3); F.burst(d.r.pos.x, d.r.pos.y + 1.2, d.r.pos.z, 0x8aff5a, 8); }
    if (me.hp <= 0) knockOut(d.from, d.r.name, 'hit');
  } else if (type === 'robbed') {
    const S = E.S, fromBank = (S.bank || 0) > 0, amt = Math.min(fromBank ? S.bank * 0.25 : S.money * 0.03, Math.max(100, E.rate * 45));
    if (fromBank) F.takeStored(amt / S.bank); else S.money -= amt; if (d.r.peer) me.given = [d.r.peer, d.seq, Math.round(amt)];
    ui.toast(`${d.r.name} raided your ${fromBank ? 'generators' : 'wallet'}: -${F.money(amt)}! Buy Laser Doors to stop raiders.`, 'bad'); ui.feed(`${d.r.name} 💰 You`, 'bad'); E.audio.error();
  } else if (type === 'loot') {
    const amt = Math.min(d.amt, Math.max(1000, E.rate * 120)); E.S.money += amt; ui.bump(); E.audio.kill(); ui.toast(`You raided ${d.r.name}: +${F.money(amt)}!`, 'gold'); ui.feed(`You 💰 ${d.r.name}`, 'good');
  } else if (type === 'chat') { if (ZANY) { const q = safeChat(d.text); if (!q) return; d.text = q; } const em = emoteOf(d.text); if (em) d.r.st.emote = { name: em, t: 0 }; else { ui.chat(d.r.name, d.text, '#ffb86a'); sayBubble(d.r.rig, d.text); }
  } else if (type === 'feed') { ui.feed(`${d.a} ⚔ ${d.b}`);
  } else if (type === 'kill') {
    me.kills++; const bounty = Math.max(100, E.rate * 30) * (1 + (d.r.F || 0) * 0.05);
    E.S.money += bounty; E.S.stats.earned += bounty; E.audio.kill(); ui.bump(); ui.toast(`You knocked out ${d.r.name}! Bounty +${F.money(bounty)}`, 'gold'); ui.feed(`You ⚔ ${d.r.name}`, 'good');
  }
}
// adaptive resolution: keeps the frame rate smooth by trading a little sharpness
let aT = 0, aF = 0, slowStreak = 0;
function adapt(dt) {
  aF++; aT += dt; if (aT < 1.5) return; const fps = aF / aT; aF = 0; aT = 0; E.fps = fps;
  if (playT < 3) return;
  let d = E.dpr;
  if (fps < 48) d = Math.max(0.7, d - (fps < 30 ? 0.2 : 0.1)); else if (fps > 58) d = Math.min(E.dprCap, d + 0.05);
  if (Math.abs(d - E.dpr) > 0.01) { E.dpr = d; renderer.setPixelRatio(d); renderer.setSize(innerWidth, innerHeight); composer.setPixelRatio(d); composer.setSize(innerWidth, innerHeight); }
  if (fps < 28 && E.dpr <= 0.75) slowStreak++; else slowStreak = 0;
  if (slowStreak >= 3 && E.S.settings.quality !== 'low') { E.S.settings.quality = 'low'; E.applySettings(); ui.toast('Switched to Fast graphics for smoother play (change in Menu)'); slowStreak = 0; }
}
let tpLock = 0;
function teleportTo(e) { if (performance.now() < tpLock) return; tpLock = performance.now() + 2500; E.audio.blink(); $('fade').style.opacity = 1; setTimeout(() => { const o = zoneOrigin(e); E.player.pos.set(o.x - 18, o.y + PLAT.top + 0.2, o.z - 14); E.player.vy = 0; E.camRig.target.copy(E.player.pos); E.camRig.cur = 6; $('fade').style.opacity = 0; }, 380); }
// floating money text (pooled DOM)
const floatPool = [];
function floatText(x, y, z, txt, color, big = 1) {
  if (E.player.pos.distanceToSquared(new THREE.Vector3(x, y, z)) > 1600) return;
  let f = floatPool.find(f => !f.live); if (!f) { if (floatPool.length > 24) return; const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:0;top:0;font:800 20px "Baloo 2",sans-serif;pointer-events:none;white-space:nowrap;text-shadow:0 2px 0 rgba(0,0,0,.6),0 0 10px rgba(0,0,0,.4);will-change:transform'; document.body.appendChild(d); f = { d, p: new THREE.Vector3() }; floatPool.push(f); }
  f.live = true; f.t = 0; f.p.set(x, y, z); f.d.textContent = txt; f.d.style.color = color; f.d.style.display = 'block'; f.d.style.fontSize = (20 * big) + 'px';
}
const _v = new THREE.Vector3();
function updateFloats(dt) { for (const f of floatPool) { if (!f.live) continue; f.t += dt; f.p.y += dt * 1.4; _v.copy(f.p).project(cam); if (f.t > 1.3 || _v.z > 1) { f.live = false; f.d.style.display = 'none'; continue; } f.d.style.transform = `translate(${(_v.x * 0.5 + 0.5) * innerWidth - 24}px,${(-_v.y * 0.5 + 0.5) * innerHeight}px) scale(${1 + Math.max(0, 0.3 - f.t)})`; f.d.style.opacity = Math.min(1, (1.3 - f.t) * 2.5); } }

// ---------- world animation (scenery & purchased decorations) ----------
function animateWorld(t, dt) {
  const f = W.anim.fire; if (f) f.scale.set(1 + Math.sin(t * 11) * 0.1, 1 + Math.sin(t * 13) * 0.2, 1);
  for (const p of E.portals) p.userData.anim && p.userData.anim(t);
  E.tb.update(t, dt); E.shop.update(t); E.gearShop.update(t); E.base.update(t);
  E.tb.cull(E.mode === 'play' && !E.cine ? E.player.pos.y : cam.position.y, cam.position.y, E.mode === 'play' && !E.cine && insideTower(E.player.pos));
}

// ---------- loop ----------
const clock = new THREE.Clock();
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, clock.getDelta()), t = clock.elapsedTime;
  let focus;
  if (E.mode === 'title') {
    const a = t * 0.06, hy = Math.min(NE - 1, E.S.era) * FH * 0.5 + 6; cam.position.set(Math.sin(a) * 78, hy + 16 + Math.sin(t * 0.2) * 3, Math.cos(a) * 78); cam.lookAt(0, hy, 0);
    F.step(dt, t, new THREE.Vector3(0, 0, 0)); F.animatePads(t); focus = new THREE.Vector3(0, 0, 0); E.player.rig.root.visible = false;
  } else if (E.cine) { updateCine(dt); F.step(dt, t, E.cine.look); focus = E.cine.t > 1.4 ? E.cine.look : E.player.pos; }
  else { if (!me.dead) E.player.rig.root.visible = true; gameplay(dt, t); E.camRig.update(dt, E.player.pos, E.shiftLock && E.camRig.dist >= 1 ? 1.5 : 0); E.player.rig.root.visible = !me.dead && E.camRig.dist >= 1; if (shakeAmt > 0) { cam.position.x += (Math.random() - 0.5) * shakeAmt; cam.position.y += (Math.random() - 0.5) * shakeAmt; shakeAmt = Math.max(0, shakeAmt - dt * 1.6); } focus = E.player.pos; }
  detailCull(dt); atmosphere(dt, focus, t); animateWorld(t, dt); updateFloats(dt);
  renderer.info.autoReset = false; renderer.info.reset();
  if (E.S.settings.quality === 'low') renderer.render(scene, cam); else composer.render();
  E.frameInfo = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles };
}

window.ERA = E; E.test = { applyState, F, gameplay, updateCine, me, net, onNet, attack, inv, selectSlot, takeItem, itemOf };
boot().catch(err => { console.error(err); $('loading').innerHTML = `<div style="padding:20px;max-width:700px"><b style="font:800 40px 'Baloo 2';color:#ffd34a">ERA TYCOON</b><p>Something went wrong while loading.</p><pre style="white-space:pre-wrap;font-size:12px;opacity:.7;text-align:left">${String(err && err.stack || err).slice(0, 800)}</pre></div>`; });
