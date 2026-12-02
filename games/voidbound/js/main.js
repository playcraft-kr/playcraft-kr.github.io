// VOIDBOUND — 시작, 입력, 그리기 루프
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Characters } from './characters.js';
import { Environment } from './env.js';
import { Island } from './island.js';
import { World } from './world.js';
import { Inventory } from './inventory.js';
import { WaterSystem } from './water.js';
import { Farm } from './farm.js';
import { BuildSystem, PIECES } from './building.js';
import { Debris } from './debris.js';
import { FX } from './fx.js';
import { Player } from './player.js';
import { Population } from './npc.js';
import { Story, Research } from './story.js';
import { Storm } from './storm.js';
import { Meeting } from './meeting.js';
import { Flight } from './ship.js';
import { Horror } from './horror.js';
import { Calendar } from './calendar.js';
import { UI } from './ui.js';
import { Audio } from './audio.js';
import { Save } from './save.js';
import { ITEMS } from './items.js';
import { ArchiveDevice } from './device.js';
import { Preview } from './archive3d.js';
import { setupTouch, IS_TOUCH, TOUCH_KEYS_HTML } from './touch.js';

const $ = id => document.getElementById(id);
const canvas = $('c');
const params = new URLSearchParams(location.search);
const QUALITY = { high: { pr: Math.min(devicePixelRatio, 1.25), bloom: true }, med: { pr: 1, bloom: true }, low: { pr: 0.75, bloom: false } };

// ---- 입력 ------------------------------------------------------------------
class Input {
  constructor() {
    this.keys = new Set(); this.down = new Set(); this.mouse = new Set(); this.clicks = new Set();
    this.mdx = 0; this.mdy = 0; this.wheel = 0; this.wantLock = false; this.dragLook = false; this.everLocked = false;
    addEventListener('keydown', e => {
      if (['Tab', 'Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
      if (!this.keys.has(e.code)) this.down.add(e.code); this.keys.add(e.code); G.onKey && G.onKey(e);
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.mouse.clear(); });
    canvas.addEventListener('mousedown', e => {
      this.mouse.add(e.button); this.downAt = [e.clientX, e.clientY, performance.now()];
      if (!G.started || G.ui.modal || G.paused) return;
      if (this.dragLook) return;                                   // 끌기 모드에서는 뗄 때 클릭으로 판정
      if (document.pointerLockElement !== canvas) { this.lock(); return; } // 첫 클릭은 마우스를 잡는 데만 쓴다
      this.clicks.add(e.button);
    });
    addEventListener('mouseup', e => {
      this.mouse.delete(e.button);
      if (this.dragLook && this.downAt && G.started && !G.ui.modal && !G.paused) {
        const d = Math.hypot(e.clientX - this.downAt[0], e.clientY - this.downAt[1]);
        if (d < 6 && performance.now() - this.downAt[2] < 400 && e.target === canvas) this.clicks.add(e.button);
      }
    });
    addEventListener('mousemove', e => {
      if (document.pointerLockElement === canvas) { this.mdx += e.movementX; this.mdy += e.movementY; }
      else if (this.dragLook && this.mouse.size && G.started && !G.ui.modal) { this.mdx += e.movementX * 1.5; this.mdy += e.movementY * 1.5; }
    });
    addEventListener('wheel', e => { this.wheel += e.deltaY; if (G.build && !G.ui.modal && G.build.input({ type: 'wheel', delta: e.deltaY, shift: e.shiftKey })) this.wheel = 0; }, { passive: true });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement === canvas) { this.everLocked = true; return; }
      // Esc 등으로 마우스가 풀려도 게임은 멈추지 않는다. 화면을 클릭하면 다시 잡힌다.
    });
    document.addEventListener('pointerlockerror', () => this.fail());
  }
  fail() {
    if (this.everLocked || this.dragLook) return;   // 한 번이라도 잡혔다면 잠깐의 실패일 뿐
    this.dragLook = true;
    G.ui && G.ui.toast('On this screen, hold the mouse button and drag to look around. The ← → keys also turn the view.', 'Camera');
  }
  lock() {
    this.wantLock = true; if (this.dragLook || IS_TOUCH) return;
    try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => this.fail()); } catch (e) { this.fail(); }
  }
  relock() { if (G.started && !G.paused) setTimeout(() => this.lock(), 60); }
  key(c) { return this.keys.has(c); }
  pressed(c) { return this.down.has(c); }
  clicked(b) { return this.clicks.has(b); }
  end() { this.down.clear(); this.clicks.clear(); this.mdx = this.mdy = 0; this.wheel = 0; }
}

// ---- 게임 전체가 공유하는 것 ------------------------------------------------------
const G = window.G = {
  started: false, paused: false, cinematic: false,
  flags: { seen: {}, built: {}, research: {}, islands: {}, firstOf: {}, craftSeen: {}, drankDrop: false, latticeSeen: false },
  prio: { gatherer: 1, farmer: 1, builder: 1, water: 1, researcher: 1, warden: 1 },
  ration: { w: 1, f: 1 },
  handlers: {},
  on(e, f) { (this.handlers[e] = this.handlers[e] || []).push(f); },
  emit(e, d) { (this.handlers[e] || []).forEach(f => f(d)); },
  log(kind, text) { this.story.addLog(kind, text); },
  agents() { return [this.player, ...this.pop.list]; },
};

let qKey = 'high'; try { qKey = localStorage.getItem('vb_q') || 'high'; } catch (e) {}
const q = QUALITY[qKey] || QUALITY.high;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(q.pr); renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
renderer.localClippingEnabled = true;
const scene = new THREE.Scene();
// 주변 반사광: 금속·나무·돌이 새까맣게 보이지 않고 은은하게 빛을 받는다
{ const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.32; pm.dispose(); }
// 세로로 긴 화면(휴대폰)에서는 옆이 너무 좁아 보이지 않게 시야를 넓힌다
const fovFor = a => a < 1 ? Math.min(80, 58 + (1 - a) * 40) : 58;
const camera = new THREE.PerspectiveCamera(fovFor(innerWidth / innerHeight), innerWidth / innerHeight, 0.05, 2000);
camera.position.set(30, 14, 30);
Object.assign(G, { renderer, scene, camera, input: new Input() });

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
// 깨진 픽셀(NaN·무한대)이 빛 번짐 효과를 타고 검은 사각형으로 번지지 않게 걸러 낸다
composer.addPass(new ShaderPass({
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); bool bad = c.r != c.r || c.g != c.g || c.b != c.b || c.a != c.a || any(greaterThan(abs(c.rgb), vec3(1e4))); gl_FragColor = bad ? vec4(0.0, 0.0, 0.0, 1.0) : vec4(min(c.rgb, vec3(64.0)), c.a); }',
}));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.75, 0.55, 0.82);
if (q.bloom) composer.addPass(bloom);
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, storm: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, storm; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){ vec4 c = texture2D(tDiffuse, vUv);
      vec2 d = vUv-.5; float v = smoothstep(.85,.25,length(d*vec2(1.15,1.)));
      c.rgb *= mix(.55,1.,v);
      c.rgb = mix(c.rgb, c.rgb*vec3(1.08,.9,1.12), storm*.6);
      c.rgb += (h(vUv*vec2(1920.,1080.)+time)-.5)*.012;
      gl_FragColor = c; }`
});
composer.addPass(grade);
composer.addPass(new OutputPass());

// ---- 불러오기 ---------------------------------------------------------------------
async function boot() {
  const setBar = v => { $('bar').firstElementChild.style.width = `${Math.round(v * 100)}%`; };
  setBar(0.05);
  try { await Characters.load(p => setBar(0.1 + p * 0.75)); }
  catch (e) { $('ldtxt').textContent = 'Could not load the characters: ' + (e && e.message || e); console.error(e); return; }
  $('ldtxt').textContent = 'Shaping the Void';
  await new Promise(r => setTimeout(r, 30));
  G.world = new World(G);
  G.time = new Calendar(G);
  G.env = new Environment(G);
  G.island = new Island(G);
  G.inv = new Inventory(G);
  G.fx = new FX(G);
  G.water = new WaterSystem(G);
  G.farm = new Farm(G);
  G.build = new BuildSystem(G);
  G.debris = new Debris(G);
  G.storm = new Storm(G);
  G.pop = new Population(G);
  G.story = new Story(G);
  G.research = new Research(G);
  G.meeting = new Meeting(G);
  G.flight = new Flight(G);
  G.horror = new Horror(G);
  G.audio = new Audio(G);
  G.preview = new Preview();
  G.ui = new UI(G);
  G.save = new Save(G);
  G.player = new Player(G);
  G.device = new ArchiveDevice(G);
  G.story.buildIslands();
  wireEvents();
  setupTouch(G, canvas);
  if (IS_TOUCH) document.querySelector('#title .keys').innerHTML = TOUCH_KEYS_HTML;
  setBar(1);
  $('loading').classList.add('hide'); $('title').classList.remove('hide');
  await G.save.migrateLang();
  if (G.save.exists()) $('bContinue').classList.remove('hide');
  $('optQ').value = qKey;
  $('optQ').onchange = e => { try { localStorage.setItem('vb_q', e.target.value); } catch (_) {} location.reload(); };
  $('bNew').onclick = () => { // 새 게임: 공포 모드를 켤지 먼저 묻는다
    const q = $('horrorAsk'); q.classList.remove('hide');
    $('hYes').onclick = () => { q.classList.add('hide'); start(false, true); };
    $('hNo').onclick = () => { q.classList.add('hide'); start(false, false); };
  };
  $('bContinue').onclick = () => start(true);
  $('bResume').onclick = () => G.pause(false);
  $('optHorror').onchange = e => { G.flags.horror = e.target.value === '1'; G.ui.toast(G.flags.horror ? 'Horror mode is on. Things will come at night.' : 'Horror mode is off.', 'Horror Mode', G.flags.horror ? 'red' : null); G.save.save(); };
  $('bSave').onclick = () => { G.save.save(); G.ui.toast('Saved on this device.', 'Saved'); };
  $('bQuit').onclick = () => { G.save.save(); location.reload(); };
  const sp = v => { G.time.scale = +v; $('optSpeed').value = v; $('optSpeed2').value = v; };
  $('optSpeed').onchange = e => sp(e.target.value); $('optSpeed2').onchange = e => sp(e.target.value);
  lastT = performance.now(); requestAnimationFrame(loop);
  if (params.get('auto')) start(params.get('auto') === 'continue', !!params.get('horror'));
}

function start(cont, horror) {
  G.audio.start();
  G.time.scale = +$('optSpeed').value;
  $('title').classList.add('hide'); $('hud').classList.remove('hide');
  G.started = true;
  if (cont && G.save.exists()) {
    G.save.apply(G.save.read());
    G.ui.toast(`Day ${G.time.day}. The Archive remembers.`, 'Welcome back', 'gold');
  } else {
    G.save.clear();
    G.flags.horror = !!horror;
    G.inv.add('seed', 1, true); G.flags.seen.seed = true;
    intro();
  }
  if (!params.get('nolock')) G.input.lock();
}

function intro() {
  G.cinematic = true; G.player.sitting = true;
  let t0 = performance.now(); const dur = 5200;
  const from = new THREE.Vector3(-22, 8, 28);
  const lines = [['…The Archive awakens.', 0], ['Bearer confirmed. Seventh Node — soil and water. Keeper: none.', 1500], ['You have: one clod of soil, one Weeping Stone, one seed.', 3300]];
  const timers = lines.map(([l, t]) => setTimeout(() => { G.ui.toast(l, 'Void Archive'); G.audio.voice('archive', l.length * 2); }, t));
  const skip = () => { if (performance.now() - t0 > 600) t0 = -1e9; };
  addEventListener('keydown', skip); canvas.addEventListener('pointerdown', skip);
  G.introCam = t => {
    const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
    const p = from.clone().lerp(G.player.camPos, e); p.y += Math.sin(k * Math.PI) * 4;
    camera.position.copy(p); camera.lookAt(G.player.pos.clone().add(new THREE.Vector3(0, 0.6 + e * 0.9, 0)));
    if (k >= 1) {
      G.introCam = null; G.cinematic = false; G.player.sitting = false; removeEventListener('keydown', skip); canvas.removeEventListener('pointerdown', skip);
      G.log('story', 'I woke on a clod of soil in endless dark. No sun, no sky, no horizon. Only dust, and a single weeping stone.');
    }
  };
}

function wireEvents() {
  G.on('drankDrop', () => { if (!G.flags.drankDrop) { G.flags.drankDrop = true; G.log('discovery', 'The stone gives one drop every 5 seconds. I can drink it, or grow something with it. Not both at once.'); } });
  G.on('discover', id => { if (id !== 'seed') G.log('discovery', `${ITEMS[id].name}: ${ITEMS[id].desc}`); });
  G.on('built', p => {
    const first = !G.flags['first_' + p.type]; G.flags['first_' + p.type] = true;
    if (first) G.log('discovery', `Built the first ${PIECES[p.type].name}.`);
    if (p.type === 'soil') G.log('discovery', 'The soil clung to the island\'s edge like a held breath let go. The crystal shard inside rings in time with the island\'s heart.');
    if (p.type === 'basin' && first) G.ui.toast('When a water bowl sits on the Weeping Stone\'s blue ring, drops collect by themselves. Press E at the bowl to drink the stored water.', 'Collecting water', 'gold');
  });
  G.on('removed', p => G.water.supportGone(p));
  G.on('arrival', () => G.log('event', `On day ${G.time.day}, a light fell toward the sigil.`));
  G.on('newDay', () => {
    const tuners = G.build.count('field') + G.build.count('pylon') + G.build.count('ward');
    // 발생기·첨탑이 있으면 날마다 안정도가 회복되고, 없으면 조금씩 닳는다
    G.island.stability = Math.max(0, Math.min(100, G.island.stability + (tuners ? 6 * tuners : -3)));
    if (G.island.stability < 50) G.ui.toast(tuners ? `Island stability is ${Math.round(G.island.stability)}%. Hold Q at a field generator or pylon to attune the crystal.` : `Island stability has dropped to ${Math.round(G.island.stability)}%. Building a field generator restores it (Tab → Crystal Research · 4 stone, 3 crystal shards, 2 cord).`, 'The island\'s power', 'red');
  });
  G.on('stonePlaced', () => { if (!G.flags.stoneOnce) { G.flags.stoneOnce = true; G.log('discovery', 'The Weeping Stone makes one drop exactly every 5 seconds. The drop falls right beside the stone, on the blue ring.'); G.ui.toast('A drop of water falls on the blue ring every 5 seconds. Plant a seed there, or hold E to catch and drink it.', 'Weeping Stone', 'gold'); } });
}

G.pause = on => {
  if (!G.started) return;
  G.paused = on; $('paused').classList.toggle('hide', !on); $('optHorror').value = G.flags.horror ? '1' : '0';
  if (on) document.exitPointerLock?.(); else G.input.relock();
};
G.onKey = e => {
  if (!G.started) return;
  const B = G.build;
  if (e.code === 'Escape') {
    if (G.ui.modal === 'archive' || G.ui.modal === 'dialog') return G.ui.closeAll();
    if (G.paused) return G.pause(false);
    if (B.active) B.cancel();
    document.exitPointerLock?.(); return; // Esc: 마우스 풀기
  }
  if (e.code === 'KeyP' && !G.ui.modal && !G.meeting.active && !G.cinematic) return G.pause(!G.paused);
  if (G.paused || G.meeting.active || G.cinematic) return;
  if (e.code === 'Tab' || e.code === 'KeyI') { if (G.ui.modal === 'archive') G.ui.closeAll(); else if (!G.ui.modal) G.ui.openArchive(); return; }
  if (G.ui.modal) return;
  if (e.code === 'KeyB') { if (B.active) B.cancel(); else G.ui.openArchive('recipes', 'build'); return; }
  if (B.input({ type: 'key', code: e.code, shift: e.shiftKey })) return;
  if (/^Digit[1-6]$/.test(e.code)) { G.player.slot = +e.code.slice(5) - 1; G.audio.ui('tick'); }
};

// ---- 자동 화질: 느려지면 해상도를 낮추고, 여유가 생기면 다시 올린다 ----
let prNow = q.pr, fpsAcc = 0, fpsN = 0, adaptT = 0;
function adapt(dt) {
  fpsAcc += dt; fpsN++; adaptT += dt;
  if (adaptT < 2.5) return;
  const fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; adaptT = 0;
  let pr = prNow;
  const lo = Math.min(1, q.pr); // 화면이 깨져 보이지 않게, 기본 해상도 밑으로는 내리지 않는다
  if (fps < 34 && pr > lo) pr = Math.max(lo, pr - 0.1);
  else if (fps > 56 && pr < q.pr) pr = Math.min(q.pr, pr + 0.1);
  if (Math.abs(pr - prNow) > 0.01) { prNow = pr; renderer.setPixelRatio(pr); composer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); }
}
// ---- 루프 -----------------------------------------------------------------------------
let lastT = 0;
function loop(now) {
  requestAnimationFrame(loop);
  let dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  if (!G.started) { // 타이틀: 외로운 섬 둘레를 천천히 돈다
    G.time.elapsed += dt;
    const a = G.time.elapsed * 0.05; camera.position.set(Math.cos(a) * 13, 0.5 + Math.sin(a * 0.7) * 1.5, Math.sin(a) * 13); camera.lookAt(0, 3.4, 0);
    G.env.update(dt, 0.8, 0); G.island.update(dt, 0); G.player.anim.update(dt, 0, {}); G.player.model.position.copy(G.player.pos); G.device.update(dt);
    grade.uniforms.time.value = G.time.elapsed;
    composer.render(); return;
  }
  if (G.paused) { composer.render(); G.input.end(); return; }
  step(dt, now);
  adapt(dt);
  composer.render();
  if (G.ui.modal === 'archive' && G.ui.tab === 'recipes') G.preview.render(dt);
  G.input.end();
}
function step(dt, now) {
  const sdt = G.time.update(dt); G.time.tick();
  const I = G.input;
  if (G.build.active && !G.ui.modal) {
    if (I.clicked(0)) G.build.place();
    if (I.clicked(2)) G.build.cancel();
  }
  G.player.update(dt, sdt);
  G.device.update(dt);
  G.storm.update(dt, sdt);
  G.env.update(dt, G.time.light * (1 - G.storm.level * 0.5), G.storm.level);
  G.flight.update(dt);
  G.horror.update(dt);
  G.island.update(dt, G.storm.level);
  G.water.update(dt, sdt);
  G.farm.update(sdt, G.time.elapsed);
  G.build.update(dt); G.build.tick(dt);
  G.debris.update(dt, sdt);
  G.pop.update(dt, sdt);
  G.story.update(); G.story.animateIslands(dt, G.time.elapsed);
  G.fx.update(dt);
  G.audio.update(dt);
  if (G.introCam) G.introCam(now);
  else if (!G.meeting.updateCamera(dt)) G.player.updateCamera(dt);
  G.ui.update(dt);
  G.save.update(dt);
  grade.uniforms.time.value = G.time.elapsed; grade.uniforms.storm.value = G.env.storm;
  G.env.warm.intensity = Math.min(2, (G.build.count('lantern') + G.build.count('torch') + G.build.count('campfire') * 2) * 0.3 + G.pop.list.length * 0.1);
}
// 시험용: 그리지 않고 시뮬레이션만 앞으로 돌린다
G.sim = (seconds, dt = 0.05) => { const n = Math.round(seconds / dt); for (let i = 0; i < n; i++) step(dt, performance.now()); return G.time.day + ':' + G.time.t.toFixed(3); };

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.fov = fovFor(camera.aspect); camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
});
boot();
