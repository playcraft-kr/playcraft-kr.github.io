// Zany Engine: the 3D game engine ELIX uses in Zany Studio. A game is a small "recipe" (recipe.json) plus this engine.
// ELIX changes the recipe when a kid asks ("add a boss", "night", "neon", "3 levels"), so the kid's own code stays.
//   ZanyEngine.start(THREE, recipe, myCode)  starts the game full screen. myCode(game) runs first (see my-code.js).
// Genres: blaster (3rd or 1st person), obby (jump course), racer (karts), defense (towers), space (ship shooter).
// Everything is made here from blocks and sounds made in the browser: no downloads besides three.js.
(function () {
'use strict';
var VERSION = 1;

// ---------------------------------------------------------------- recipe
var GENRES = ['blaster', 'obby', 'racer', 'defense', 'space', 'sport'];
// sport games: baseball (also cricket, softball), bowling, mini golf, net games (tennis, ping-pong, badminton, volleyball), archery (also darts)
var SPORTS = ['baseball', 'bowling', 'golf', 'tennis', 'archery'], SKINS = { baseball: ['cricket', 'softball'], tennis: ['pingpong', 'badminton', 'volleyball'], archery: ['darts'] };
// things a recipe can add to a blaster arena: "extras": { "tree": 5, "heart": 2 }
var EXTRAS = ['tree', 'pine', 'rock', 'crystal', 'palm', 'cactus', 'lamp', 'snowman', 'lollipop', 'gumdrop', 'tower', 'building', 'heart', 'shield', 'fast', 'dbl'];
var MAPS = ['city', 'forest', 'desert', 'snow', 'moon', 'castle', 'beach', 'lava', 'candy'];
var NAMES_EN = { robot: 'robots', zombie: 'zombies', alien: 'aliens', slime: 'slimes', ghost: 'ghosts', skeleton: 'skeletons', dino: 'dinos', spider: 'spiders', bots: 'robots', pumpkin: 'pumpkins', bee: 'bees', ninja: 'ninjas', yeti: 'yetis', mix: 'monsters' };
var NAMES_KO = { robot: '로봇', zombie: '좀비', alien: '외계인', slime: '슬라임', ghost: '유령', skeleton: '해골', dino: '공룡', spider: '거미', bots: '로봇', pumpkin: '호박', bee: '벌', ninja: '닌자', yeti: '설인', mix: '몬스터' };
var ENEMIES = ['robot', 'zombie', 'alien', 'slime', 'ghost', 'skeleton', 'dino', 'spider', 'bots', 'pumpkin', 'bee', 'ninja', 'yeti', 'mix'];
// "mix" sends a different kind of enemy each time
var MIXEN = ['robot', 'zombie', 'alien', 'slime', 'ghost', 'skeleton', 'dino', 'spider', 'pumpkin', 'bee', 'ninja', 'yeti'];
function defaults(g) {
  var r = { v: 1, genre: g || 'blaster', title: 'My Game', lang: 'en', map: 'city', time: 'day', look: 'normal', color: '#3fc6d9',
    view: 'third', enemy: 'robot', enemyIQ: 1, enemyCount: 1, difficulty: 2, speed: 1, levels: 3, boss: true, bots: 0, lives: 3,
    doubleJump: false, jetpack: false, weapons: ['blaster'], powerups: true, music: true, armed: false, laps: 3, rivals: 5, timer: 0, gravity: 1, size: 2, bossSize: 2, goal: 'fight' };
  if (r.genre === 'obby') { r.map = 'candy'; r.boss = false; r.enemyCount = 0; r.levels = 3; }
  if (r.genre === 'racer') { r.map = 'forest'; r.levels = 3; r.boss = false; }
  if (r.genre === 'defense') { r.map = 'forest'; r.enemy = 'slime'; r.levels = 3; r.lives = 20; r.money = 160; }
  if (r.genre === 'space') { r.map = 'moon'; r.enemy = 'alien'; r.levels = 3; }
  if (r.genre === 'sport') { r.boss = false; r.enemyCount = 0; r.levels = 3; r.sport = 'baseball'; r.skin = ''; }
  return r;
}
function fixRecipe(x) {
  x = x && typeof x === 'object' ? x : {};
  var r = defaults(GENRES.indexOf(x.genre) >= 0 ? x.genre : 'blaster');
  for (var k in r) if (x[k] !== undefined && typeof x[k] === typeof r[k]) r[k] = x[k];
  if (Array.isArray(x.weapons)) r.weapons = x.weapons.filter(function (w) { return WEAPONS[w]; }); if (!r.weapons.length) r.weapons = ['blaster'];
  if (MAPS.indexOf(r.map) < 0) r.map = 'city'; if (ENEMIES.indexOf(r.enemy) < 0) r.enemy = 'robot';
  if (['day', 'sunset', 'night'].indexOf(r.time) < 0) r.time = 'day'; if (['normal', 'neon', 'toon'].indexOf(r.look) < 0) r.look = 'normal';
  if (!/^#[0-9a-f]{6}$/i.test(r.color)) r.color = '#3fc6d9';
  var cl = function (v, a, b) { v = +v; return isFinite(v) ? Math.max(a, Math.min(b, v)) : a; };
  r.enemyIQ = Math.round(cl(r.enemyIQ, 1, 3)); r.enemyCount = cl(r.enemyCount, 0, 4); r.difficulty = Math.round(cl(r.difficulty, 1, 3));
  r.speed = cl(r.speed, 0.4, 2.5); r.levels = Math.round(cl(r.levels, 0, 10)); r.bots = Math.round(cl(r.bots, 0, 6)); r.lives = Math.round(cl(r.lives, 1, 99));
  r.laps = Math.round(cl(r.laps, 1, 9)); r.rivals = Math.round(cl(r.rivals, 0, 7)); r.timer = Math.round(cl(r.timer, 0, 3600)); r.gravity = cl(r.gravity, 0.3, 2); r.size = Math.round(cl(r.size, 1, 3)); r.bossSize = Math.round(cl(r.bossSize, 1, 3));
  if (r.money != null) r.money = Math.round(cl(r.money, 50, 5000));
  if (x.extras && typeof x.extras === 'object' && !Array.isArray(x.extras)) { r.extras = {}; for (var ek in x.extras) if (EXTRAS.indexOf(ek) >= 0) { var ev = Math.round(cl(x.extras[ek], 0, 30)); if (ev) r.extras[ek] = ev; } }
  if (r.genre === 'obby') r.goal = r.goal === 'trial' || r.goal === 'adventure' ? r.goal : 'fight';
  else if ((r.goal !== 'escape' && r.goal !== 'soccer' && r.goal !== 'basketball' && r.goal !== 'wall') || r.genre !== 'blaster') r.goal = 'fight';
  if (x.myEnemy && typeof x.myEnemy === 'object') { var me = x.myEnemy, mo = { base: ENEMIES.indexOf(me.base) >= 0 && me.base !== 'mix' && me.base !== 'bots' ? me.base : 'slime' };
    if (typeof me.color === 'string' && /^#[0-9a-f]{6}$/i.test(me.color)) mo.color = me.color; mo.size = cl(+me.size || 1, 0.5, 2); mo.speed = cl(+me.speed || 1, 0.4, 2); mo.hp = cl(+me.hp || 1, 0.4, 3);
    ['jump', 'fly', 'shoot'].forEach(function (k) { if (me[k]) mo[k] = true; }); if (typeof me.name === 'string' && me.name.trim()) mo.name = me.name.replace(/[<>]/g, '').trim().slice(0, 20); r.myEnemy = mo; } else delete r.myEnemy;
  if (typeof x.story === 'string' && x.story.trim()) r.story = x.story.trim().slice(0, 200);
  if (r.genre === 'obby' && x.coins != null) r.coins = Math.round(cl(x.coins, 0, 3));
  if (r.genre === 'obby' && ['classic', 'zigzag', 'tower', 'rooftops'].indexOf(x.course) >= 0) r.course = x.course;
  if (r.genre === 'sport') { r.sport = SPORTS.indexOf(x.sport) >= 0 ? x.sport : 'baseball'; r.skin = (SKINS[r.sport] || []).indexOf(x.skin) >= 0 ? x.skin : ''; }
  if (x.seed != null && isFinite(+x.seed)) r.seed = Math.abs(Math.round(+x.seed)) % 1000000;
  r.title = String(r.title).slice(0, 40); r.lang = r.lang === 'ko' ? 'ko' : 'en';
  return r;
}

var WEAPONS = {
  blaster: { en: 'Blaster', ko: '블래스터', dmg: 25, rate: 0.16, spd: 70, n: 1, spread: 0.01, ammo: Infinity, size: 0.16, icon: '🔫' },
  shotgun: { en: 'Scatter', ko: '산탄총', dmg: 13, rate: 0.62, spd: 60, n: 7, spread: 0.09, ammo: 30, size: 0.13, icon: '💥' },
  laser: { en: 'Laser', ko: '레이저', dmg: 11, rate: 0.065, spd: 120, n: 1, spread: 0.004, ammo: 200, size: 0.1, pierce: true, icon: '⚡' },
  rocket: { en: 'Rocket', ko: '로켓', dmg: 70, rate: 0.85, spd: 34, n: 1, spread: 0, ammo: 12, size: 0.3, splash: 4.5, icon: '🚀' },
  freeze: { en: 'Freeze ray', ko: '얼음 광선', dmg: 8, rate: 0.12, spd: 80, n: 1, spread: 0.01, ammo: 120, size: 0.14, freeze: true, icon: '❄️' },
  sword: { en: 'Sword', ko: '검', dmg: 48, rate: 0.38, spd: 0, n: 0, spread: 0, ammo: Infinity, size: 0, melee: 3.8, icon: '🗡️' }
};

// ---------------------------------------------------------------- words
var T = {
  en: { play: '▶ Play', how: 'How to play', settings: '⚙️ Settings', resume: '▶ Resume', restart: '↻ Restart', quit: '⌂ Title', again: '↻ Play again', next: 'Next level ▶',
    paused: 'Paused', over: 'Game over', win: 'You win!', level: 'Level', wave: 'Wave', score: 'Score', best: 'Best', kills: 'Pops', time: 'Time', lap: 'Lap', place: 'Place',
    boss: 'BOSS', sound: 'Sound', music: 'Music', sens: 'Camera speed', qual: 'Picture', q_auto: 'Auto', q_high: 'High', q_medium: 'Medium', q_low: 'Low (faster)', easy: 'Easy', normal: 'Normal', hard: 'Hard', myBot: 'My robot', robot: 'Robot', made: 'Made with ELIX in Zany Studio', close: 'Close', lives: 'Lives', money: 'Coins', deaths: 'Falls',
    checkpoint: 'Checkpoint!', finish: 'Finish!', go: 'GO!', waveClear: 'Wave cleared!', levelClear: 'Level clear!', ready: 'Get ready…', shift: '🔒 Shift lock',
    teammate: 'Teammate', downed: 'is down!', back: 'is back!', nextWave: 'Next wave ▶', sell: 'Sell', upgrade: 'Upgrade', build: 'Build', clickLock: 'Click to aim · Esc to stop',
    youWon: 'You won the race!', finished: 'You finished', ofN: 'of', fast: '⏩ 2×' },
  ko: { play: '▶ 시작', how: '하는 방법', settings: '⚙️ 설정', resume: '▶ 계속', restart: '↻ 다시 시작', quit: '⌂ 처음으로', again: '↻ 다시 하기', next: '다음 레벨 ▶',
    paused: '일시 정지', over: '게임 오버', win: '승리!', level: '레벨', wave: '웨이브', score: '점수', best: '최고', kills: '처치', time: '시간', lap: '바퀴', place: '등수',
    boss: '보스', sound: '효과음', music: '음악', sens: '카메라 속도', qual: '화질', q_auto: '자동', q_high: '높게', q_medium: '중간', q_low: '낮게 (더 빠름)', easy: '쉬움', normal: '보통', hard: '어려움', myBot: '내 로봇', robot: '로봇', made: '재니 스튜디오에서 엘릭스와 만들었어요', close: '닫기', lives: '목숨', money: '코인', deaths: '떨어짐',
    checkpoint: '체크포인트!', finish: '도착!', go: '출발!', waveClear: '웨이브 클리어!', levelClear: '레벨 클리어!', ready: '준비…', shift: '🔒 시점 고정',
    teammate: '팀원', downed: '쓰러졌어요!', back: '돌아왔어요!', nextWave: '다음 웨이브 ▶', sell: '팔기', upgrade: '업그레이드', build: '짓기', clickLock: '클릭하면 조준 · Esc로 해제',
    youWon: '1등으로 들어왔어요!', finished: '도착 순위', ofN: '/', fast: '⏩ 2배' }
};
var HOW = {
  blaster: { en: ['Move: WASD or arrows', 'Aim: drag the mouse, or Shift lock', 'Shoot: click or F', 'Jump: Space', 'Switch weapon: 1–5 or Q', 'Pause: P'],
    ko: ['이동: WASD 또는 방향키', '조준: 마우스 드래그 또는 Shift 시점 고정', '쏘기: 클릭 또는 F', '점프: 스페이스', '무기 바꾸기: 1–5 또는 Q', '일시 정지: P'] },
  soccer: { en: ['Move: WASD or arrows', 'Camera: drag, or Shift lock', 'Run into the ⚽ ball to dribble it', 'Kick: click or F (aim with the camera)', 'Score in the red goal before the time runs out!', 'Pause: P'],
    ko: ['이동: WASD 또는 방향키', '카메라: 드래그 또는 Shift 시점 고정', '⚽ 공에 닿으면 몰고 가요', '차기: 클릭 또는 F (카메라로 방향 잡기)', '시간이 끝나기 전에 빨간 골대에 골을 넣어요!', '일시 정지: P'] },
  basketball: { en: ['Move: WASD or arrows', 'Camera: drag, or Shift lock', 'Run into the 🏀 ball to dribble it', 'Shoot: click or F near the ball (face the red hoop). From far away it counts 3!', 'Steal: F next to a red player with the ball · Block: jump in front of their shot', 'Score more points than the red team before time runs out', 'Pause: P'],
    ko: ['이동: WASD 또는 화살표', '카메라: 드래그 또는 Shift 잠금', '🏀 공에 달려가면 드리블해요', '슛: 공 근처에서 클릭이나 F (빨간 골대를 보고). 멀리서 넣으면 3점!', '가로채기: 공 가진 빨간 선수 옆에서 F · 블록: 상대 슛 앞에서 점프', '시간 안에 빨간 팀보다 점수를 많이 내요', '멈춤: P'] },
  escape: { en: ['Move: WASD or arrows', 'Camera: drag, or Shift lock', 'Find every 🔑 key in the maze', 'Then run to the 🚪 exit before the monsters catch you', 'Pause: P'],
    ko: ['이동: WASD 또는 방향키', '카메라: 드래그 또는 Shift 시점 고정', '미로에서 🔑 열쇠를 모두 찾아요', '그다음 괴물에게 잡히기 전에 🚪 출구로 달려요', '일시 정지: P'] },
  obby: { en: ['Move: WASD or arrows', 'Jump: Space', 'Camera: drag, or Shift lock', 'Reach the 🏁 flag! Checkpoints save your spot.', 'Pause: P'],
    ko: ['이동: WASD 또는 방향키', '점프: 스페이스', '카메라: 드래그 또는 Shift 시점 고정', '🏁 깃발까지 가요! 체크포인트에서 다시 시작해요.', '일시 정지: P'] },
  racer: { en: ['Drive: W / ↑   Brake: S / ↓', 'Steer: A D or ← →', 'Drift: hold Space while turning, let go for a boost', 'Use item: E or Shift', 'Pause: P'],
    ko: ['가속: W / ↑   브레이크: S / ↓', '방향: A D 또는 ← →', '드리프트: 돌면서 스페이스를 누르고, 떼면 부스트!', '아이템: E 또는 Shift', '일시 정지: P'] },
  defense: { en: ['Click an empty square to build a tower', 'Click a tower to upgrade or sell it', 'Stop the enemies before they reach the end', 'Drag to turn the camera, wheel to zoom', 'Pause: P'],
    ko: ['빈 칸을 눌러 타워를 지어요', '타워를 누르면 업그레이드하거나 팔 수 있어요', '적이 끝까지 가지 못하게 막아요', '드래그로 카메라 회전, 휠로 확대', '일시 정지: P'] },
  baseball: { en: ['Watch the pitcher throw', 'Swing: click, Space or F when the ball reaches you', 'Early swing goes left, late swing goes right (A / D pushes it too)', 'Over the fence is a home run! 3 outs and the inning ends', 'Pause: P'],
    ko: ['투수가 던지는 공을 봐요', '공이 오면 클릭, 스페이스 또는 F로 쳐요', '일찍 치면 왼쪽, 늦게 치면 오른쪽 (A / D로도 밀어요)', '담장을 넘기면 홈런! 아웃 3개면 이닝이 끝나요', '멈춤: P'] },
  bowling: { en: ['Move left and right with ← → or the mouse, then click', 'Click again when the arrow points the right way', 'Click a third time for power', 'While the ball rolls, ← → curves it', 'Beat the ELIX bot\'s score'], ko: ['← → 나 마우스로 자리를 잡고 클릭', '화살표 방향이 좋을 때 다시 클릭', '세 번째 클릭으로 힘!', '공이 굴러갈 때 ← → 로 휘게 해요', '엘릭스 봇 점수를 넘겨요'] },
  golf: { en: ['Press the mouse, pull it down, let go to putt (farther pull = harder)', 'A / D or ← → turns your aim', 'Or hold Space and let go', 'Red bumpers bounce you faster. Watch out for moving blocks!', 'Fewer strokes is better'], ko: ['마우스를 누르고 아래로 당겼다 놓으면 쳐요 (많이 당길수록 세게)', 'A / D 나 ← → 로 방향', '스페이스를 눌렀다 떼도 돼요', '빨간 범퍼는 더 빠르게 튕겨요. 움직이는 블록 조심!', '적은 타수가 좋아요'] },
  tennis: { en: ['Move: WASD or arrows', 'Hit: click or Space when the ball is close', 'The yellow ring shows where the ball will land', 'Hit it high up for a smash!', 'Win points to win sets'], ko: ['이동: WASD 또는 방향키', '치기: 공이 가까우면 클릭이나 스페이스', '노란 동그라미가 공이 떨어질 곳이에요', '높은 공을 치면 스매시!', '점수를 내서 세트를 이겨요'] },
  archery: { en: ['Aim with the mouse', 'Click to shoot', 'Wind pushes the arrow: aim a little the other way', 'Pop 🎈 balloons for bonus points', 'Beat the target score each round'], ko: ['마우스로 조준해요', '클릭해서 쏴요', '바람이 화살을 밀어요: 반대쪽을 조금 겨눠요', '🎈 풍선을 맞히면 보너스 점수', '라운드마다 목표 점수를 넘겨요'] },
  space: { en: ['Fly: WASD or arrows (or the mouse)', 'Shoot: hold click or Space', 'Barrel roll: Q / E', 'Bomb: B', 'Pause: P'],
    ko: ['비행: WASD 또는 방향키 (마우스도 돼요)', '쏘기: 클릭 또는 스페이스를 누르고 있기', '회피 회전: Q / E', '폭탄: B', '일시 정지: P'] }
};

// ---------------------------------------------------------------- small helpers
function rng(seed) { var s = (seed >>> 0) || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function damp(a, b, k, dt) { return lerp(a, b, 1 - Math.exp(-k * dt)); }
function angDiff(a, b) { var d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
var store = { get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };

// ---------------------------------------------------------------- sound (made in the browser)
function Audio_() {
  var A = null, master = null, musicG = null, sfxG = null, on = store.get('zany.sfx', true), mOn = store.get('zany.music', true), seqT = 0, step = 0, mood = 0, playing = false, noiseBuf = null;
  function ctx() {
    if (!A) { try { A = new (window.AudioContext || window.webkitAudioContext)(); master = A.createGain(); master.gain.value = 0.8; master.connect(A.destination);
      sfxG = A.createGain(); sfxG.gain.value = on ? 0.5 : 0; sfxG.connect(master); musicG = A.createGain(); musicG.gain.value = mOn ? 0.16 : 0; musicG.connect(master);
      noiseBuf = A.createBuffer(1, A.sampleRate * 0.5, A.sampleRate); var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch (e) { A = null; } }
    if (A && A.state === 'suspended') A.resume(); return A;
  }
  function tone(f0, f1, dur, type, vol, dest, when) {
    if (!ctx()) return; var t = when || A.currentTime, o = A.createOscillator(), g = A.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || sfxG); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, freq, dest, when) {
    if (!ctx()) return; var t = when || A.currentTime, s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain();
    s.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.setValueAtTime(freq || 1200, t); f.frequency.exponentialRampToValueAtTime(80, t + dur);
    g.gain.setValueAtTime(vol || 0.3, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(dest || sfxG); s.start(t); s.stop(t + dur);
  }
  var last = {};
  function play(n) {
    var now = performance.now(); if (last[n] && now - last[n] < 35) return; last[n] = now;
    switch (n) {
      case 'shoot': tone(900, 260, 0.09, 'square', 0.12); break;
      case 'shotgun': noise(0.18, 0.35, 2400); tone(300, 90, 0.15, 'sawtooth', 0.12); break;
      case 'laser': tone(1800, 1200, 0.05, 'sawtooth', 0.06); break;
      case 'rocket': noise(0.4, 0.2, 700); tone(200, 120, 0.3, 'triangle', 0.15); break;
      case 'freeze': tone(2400, 1800, 0.08, 'sine', 0.08); break;
      case 'hit': tone(300, 120, 0.07, 'square', 0.1); break;
      case 'pop': tone(500, 1200, 0.1, 'triangle', 0.16); noise(0.12, 0.15, 3000); break;
      case 'boom': noise(0.6, 0.5, 900); tone(120, 40, 0.5, 'sine', 0.3); break;
      case 'hurt': tone(220, 90, 0.22, 'sawtooth', 0.16); break;
      case 'coin': tone(988, 988, 0.06, 'square', 0.1); tone(1319, 1319, 0.12, 'square', 0.1, null, A ? A.currentTime + 0.06 : 0); break;
      case 'power': [523, 659, 784, 1047].forEach(function (f, i) { tone(f, f, 0.1, 'triangle', 0.12, null, A ? A.currentTime + i * 0.06 : 0); }); break;
      case 'jump': tone(330, 660, 0.13, 'square', 0.08); break;
      case 'land': noise(0.06, 0.12, 500); break;
      case 'click': tone(700, 500, 0.04, 'square', 0.06); break;
      case 'boss': tone(80, 50, 1.0, 'sawtooth', 0.25); noise(0.8, 0.2, 400); break;
      case 'win': [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, f, 0.22, 'triangle', 0.16, null, A ? A.currentTime + i * 0.1 : 0); }); break;
      case 'lose': [392, 330, 262, 196].forEach(function (f, i) { tone(f, f * 0.98, 0.3, 'triangle', 0.15, null, A ? A.currentTime + i * 0.18 : 0); }); break;
      case 'beep': tone(660, 660, 0.15, 'square', 0.12); break;
      case 'go': tone(1320, 1320, 0.35, 'square', 0.14); break;
      case 'boost': noise(0.5, 0.2, 2500); tone(200, 800, 0.4, 'sawtooth', 0.08); break;
      case 'build': tone(300, 600, 0.12, 'square', 0.1); noise(0.1, 0.1, 1500); break;
      case 'zap': tone(1400, 300, 0.12, 'sawtooth', 0.08); break;
    }
  }
  // a tiny music loop: bass + chords + hats, a happy or a tense mood
  // each tune: 4 chords, speed, key, lead sound and an arpeggio pattern (even = happy, odd = tense, 6 = boss)
  var SONGS = [
    { ch: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [5, 9, 12]], bpm: 118, root: 48, lead: 'square', arp: [0, 1, 2, 1] },
    { ch: [[0, 3, 7], [8, 12, 15], [5, 8, 12], [7, 10, 14]], bpm: 118, root: 45, lead: 'square', arp: [0, 1, 2, 1] },
    { ch: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], bpm: 132, root: 50, lead: 'triangle', arp: [0, 2, 1, 2] },
    { ch: [[0, 3, 7], [5, 8, 12], [3, 7, 10], [7, 11, 14]], bpm: 126, root: 43, lead: 'sawtooth', arp: [2, 1, 0, 1] },
    { ch: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], bpm: 104, root: 52, lead: 'triangle', arp: [0, 1, 2, 3] },
    { ch: [[0, 3, 7], [10, 14, 17], [8, 12, 15], [7, 10, 14]], bpm: 112, root: 46, lead: 'square', arp: [0, 2, 0, 1] },
    { ch: [[0, 3, 6], [1, 4, 7], [0, 3, 6], [11, 14, 17]], bpm: 150, root: 40, lead: 'sawtooth', arp: [0, 1, 2, 1] }];
  function tick() {
    if (!playing || !A) return; var song = SONGS[mood] || SONGS[0], bpm = song.bpm, s16 = 60 / bpm / 4, now = A.currentTime;
    while (seqT < now + 0.25) {
      var bar = Math.floor(step / 16) % 4, ch = song.ch[bar], root = song.root, st = step % 16;
      var f = function (n) { return 440 * Math.pow(2, (n - 69) / 12); };
      if (st % 4 === 0) tone(f(root + ch[0] - 12), f(root + ch[0] - 12), s16 * 3, 'triangle', 0.5, musicG, seqT);
      if (st % 2 === 1) noise(0.03, 0.12, 6000, musicG, seqT);
      if (st === 0 || st === 10) noise(0.12, 0.35, 300, musicG, seqT);
      if (st % 4 === 2) { var ai = song.arp[(step >> 2) % 4], n = ai > 2 ? ch[0] + 12 : ch[ai]; tone(f(root + 12 + n), f(root + 12 + n), s16 * 1.5, song.lead, song.lead === 'sawtooth' ? 0.07 : 0.12, musicG, seqT); }
      if (mood === 6 && st % 2 === 0) noise(0.05, 0.2, 900, musicG, seqT);
      seqT += s16; step++;
    }
  }
  return {
    play: function (n) { if (on) play(n); if (n === 'boss' && playing) mood = 6; }, unlock: function () { ctx(); },
    music: function (m) { mood = m || 0; if (!ctx()) return; if (!playing) { playing = true; seqT = A.currentTime + 0.05; step = 0; } },
    stopMusic: function () { playing = false; }, tick: tick, mood: function () { return mood; },
    setSfx: function (v) { on = v; store.set('zany.sfx', v); if (sfxG) sfxG.gain.value = v ? 0.5 : 0; },
    setMusic: function (v) { mOn = v; store.set('zany.music', v); if (musicG) musicG.gain.value = v ? 0.16 : 0; },
    get sfxOn() { return on; }, get musicOn() { return mOn; }
  };
}

// ---------------------------------------------------------------- page look
var CSS = '\
html,body{margin:0;height:100%;overflow:hidden;background:#000;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-user-select:none;user-select:none;touch-action:none}\
#ze-root{position:fixed;inset:0}#ze-root canvas{display:block;width:100%;height:100%}\
.ze-ui{position:fixed;inset:0;pointer-events:none;color:#fff;text-shadow:0 2px 4px #0008;z-index:2}\
.ze-ui *{box-sizing:border-box}.ze-ui button,.ze-ui input,.ze-ui .ze-click{pointer-events:auto}\
.ze-hud{position:absolute;left:14px;top:12px;display:flex;flex-direction:column;gap:6px;font-weight:800;max-width:calc(100% - 250px)}\
.ze-bar{width:210px;height:18px;background:#0008;border-radius:9px;overflow:hidden;border:2px solid #fff6}.ze-bar i{display:block;height:100%;background:linear-gradient(90deg,#ff4d6d,#ffd84d);transition:width .15s}\
.ze-row{display:flex;flex-wrap:wrap;gap:8px 12px;font-size:17px;align-items:center}.ze-pill{background:#0007;border-radius:99px;padding:4px 12px;border:2px solid #fff3}\
.ze-tr{position:absolute;right:14px;top:12px;display:flex;flex-direction:column;align-items:flex-end;gap:6px;font-weight:800;font-size:17px}\
.ze-tools{display:flex;gap:6px}.ze-btn{font:inherit;font-weight:800;border:0;border-radius:12px;padding:8px 12px;background:#0009;color:#fff;cursor:pointer;border:2px solid #fff4;font-size:14px}\
.ze-btn:hover{background:#000c}.ze-btn[aria-pressed=true]{background:#3b82f6}\
.ze-cross{position:absolute;left:50%;top:50%;width:26px;height:26px;margin:-13px 0 0 -13px;opacity:.9}\
.ze-cross:before,.ze-cross:after{content:"";position:absolute;background:#fff;box-shadow:0 0 3px #000}.ze-cross:before{left:12px;top:2px;width:2px;height:22px}.ze-cross:after{top:12px;left:2px;height:2px;width:22px}\
.ze-cross.hit:before,.ze-cross.hit:after{background:#ff4d6d}\
.ze-banner{position:absolute;left:0;right:0;top:26%;text-align:center;font-size:clamp(28px,6vw,64px);font-weight:900;letter-spacing:1px;opacity:0;transform:scale(.6);transition:all .3s cubic-bezier(.3,1.6,.5,1)}\
.ze-banner.on{opacity:1;transform:scale(1)}.ze-banner small{display:block;font-size:.4em;font-weight:700;opacity:.9}\
.ze-boss{position:absolute;left:50%;top:14px;transform:translateX(-50%);width:min(520px,60vw);text-align:center;font-weight:900;display:none}.ze-boss .ze-bar{width:100%;height:16px}.ze-boss .ze-bar i{background:linear-gradient(90deg,#9b5de5,#ff4d6d)}\
.ze-feed{position:absolute;right:14px;top:110px;display:flex;flex-direction:column;align-items:flex-end;gap:4px;font-size:14px;font-weight:700}.ze-feed div{background:#0007;padding:3px 10px;border-radius:8px;animation:zefade 3s forwards}\
@keyframes zefade{0%,80%{opacity:1}100%{opacity:0}}\
.ze-dmg{position:absolute;font-weight:900;font-size:20px;pointer-events:none;transform:translate(-50%,-50%);white-space:nowrap}\
.ze-vig{position:absolute;inset:0;box-shadow:inset 0 0 120px 40px #ff003c;opacity:0;transition:opacity .3s}\
.ze-map{position:absolute;right:14px;bottom:14px;width:150px;height:150px;border-radius:50%;background:#0008;border:2px solid #fff5}\
.ze-scr{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 40%,#0006,#000c);pointer-events:auto;z-index:5}\
.ze-card{background:linear-gradient(160deg,#1e2a55ee,#130f2bee);border:3px solid #fff3;border-radius:26px;padding:28px 30px;min-width:min(380px,92vw);max-width:92vw;max-height:calc(100% - 16px);overflow:auto;text-align:center;box-shadow:0 20px 60px #0009;animation:zepop .35s cubic-bezier(.3,1.5,.5,1)}\
@keyframes zepop{from{transform:scale(.8);opacity:0}}\
.ze-card h1{margin:0 0 4px;font-size:clamp(30px,6vw,52px);line-height:1.05;background:linear-gradient(90deg,#ffd84d,#ff6fae,#3fc6d9);-webkit-background-clip:text;background-clip:text;color:transparent;text-shadow:none}\
@keyframes zeTin{0%{transform:scale(.5) rotate(-6deg);opacity:0}60%{transform:scale(1.08) rotate(1deg);opacity:1}100%{transform:none}}@keyframes zeTfl{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}@keyframes zeTsh{0%{background-position:0% 50%}100%{background-position:200% 50%}}\
.ze-card h1.ze-anim{background-size:200% 100%;animation:zeTin .7s cubic-bezier(.3,1.5,.5,1) both,zeTfl 3s ease-in-out .7s infinite,zeTsh 4s linear infinite}\
.ze-diff{display:flex;gap:6px;justify-content:center;margin:10px 0 4px}.ze-diff button{font:inherit;font-weight:800;font-size:14px;border-radius:99px;padding:6px 12px;border:2px solid #fff4;background:#0006;color:#fff;cursor:pointer}.ze-diff button[aria-pressed=true]{background:#ffd84d;color:#2a1b00;border-color:#ffd84d}\
.ze-pick{display:flex;align-items:center;justify-content:center;gap:8px;margin:4px 0}.ze-pick canvas{width:120px;height:140px}.ze-pick button{font:inherit;font-size:22px;font-weight:900;width:40px;height:40px;border-radius:50%;border:2px solid #fff4;background:#0006;color:#fff;cursor:pointer}.ze-pick small{display:block;font-size:12px;opacity:.8}\
.ze-card h2{margin:0 0 10px;font-size:30px}.ze-card p{margin:6px 0;opacity:.9}.ze-sub{font-size:13px;opacity:.7;margin-bottom:16px}.ze-story{font-style:italic;max-width:420px;margin:0 auto 12px!important;line-height:1.4}\
.ze-card .ze-big{display:block;width:100%;margin:8px 0;font-size:20px;padding:13px;border-radius:16px;background:linear-gradient(180deg,#ffd84d,#f5a524);color:#2a1b00;border:0;box-shadow:0 5px 0 #b7701a;cursor:pointer;font-weight:900}\
.ze-card .ze-big:active{transform:translateY(3px);box-shadow:0 2px 0 #b7701a}.ze-card .ze-big.alt{background:linear-gradient(180deg,#6aa8ff,#3b6fe0);color:#fff;box-shadow:0 5px 0 #2546a0}\
.ze-card ul{text-align:left;margin:8px auto;padding-left:20px;line-height:1.7}.ze-stats{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0}.ze-stats div{background:#0005;border-radius:12px;padding:8px}.ze-stats b{display:block;font-size:24px}\
.ze-stars{font-size:44px;letter-spacing:6px;margin:6px 0;animation:zeTin .6s cubic-bezier(.3,1.5,.5,1) both}.ze-newbest{font-weight:900;color:#ffd84d;font-size:20px;animation:zeTin .6s .3s cubic-bezier(.3,1.5,.5,1) both}.ze-set{display:flex;justify-content:space-between;align-items:center;gap:14px;margin:10px 0;font-weight:700}.ze-set select{font:inherit;font-weight:700;padding:4px 8px;border-radius:8px;border:0}\
.ze-touch{position:absolute;inset:0;display:none}.ze-touch.on{display:block}.ze-stick{position:absolute;left:22px;bottom:22px;width:140px;height:140px;border-radius:50%;background:#fff2;border:3px solid #fff5;pointer-events:auto;touch-action:none}\
.ze-stick i{position:absolute;left:45px;top:45px;width:50px;height:50px;border-radius:50%;background:#fff9}\
.ze-tb{position:absolute;width:78px;height:78px;border-radius:50%;background:#fff3;border:3px solid #fff7;color:#fff;font-size:30px;pointer-events:auto;touch-action:none;display:flex;align-items:center;justify-content:center}\
.ze-look{position:absolute;right:0;top:0;width:55%;height:100%;pointer-events:auto;touch-action:none}\
.ze-pop{position:absolute;background:#141a35f2;border:2px solid #fff4;border-radius:16px;padding:8px;display:flex;flex-direction:column;gap:6px;pointer-events:auto;z-index:4;min-width:180px}\
.ze-pop button{font:inherit;font-weight:800;display:flex;justify-content:space-between;gap:10px;align-items:center;background:#ffffff14;color:#fff;border:0;border-radius:10px;padding:8px 10px;cursor:pointer}\
.ze-pop button:hover{background:#ffffff2a}.ze-pop button:disabled{opacity:.45;cursor:default}\
.ze-center{position:absolute;left:50%;bottom:22px;transform:translateX(-50%);display:flex;gap:8px}\
.ze-coach{position:absolute;left:50%;top:70px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:6px;pointer-events:none;max-width:92vw;text-align:center}.ze-coach div{background:#000a;border:2px solid #ffd84d;border-radius:16px;padding:8px 16px;font-weight:800;font-size:17px;animation:zeTin .45s cubic-bezier(.3,1.5,.5,1) both}.ze-coach .ok{border-color:#3fd17a;color:#8ef0b0}.ze-coach .gl{border-color:#fff6;font-size:19px}.ze-goal{font-weight:800;color:#ffd84d;margin:6px 0 2px!important}@media (max-width:700px){.ze-coach{top:96px}.ze-coach div{font-size:14px;padding:6px 12px}}\
.ze-hint{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);background:#0008;padding:6px 14px;border-radius:99px;font-size:13px;font-weight:700;opacity:.9}\
.ze-speed{position:absolute;left:50%;bottom:20px;transform:translateX(-50%);font-size:34px;font-weight:900;font-style:italic}\
.ze-place{position:absolute;right:18px;bottom:180px;font-size:64px;font-weight:900;font-style:italic;line-height:1}\
.ze-item{position:absolute;left:50%;top:14px;transform:translateX(-50%);width:66px;height:66px;border-radius:16px;background:#0008;border:3px solid #fff6;font-size:38px;display:flex;align-items:center;justify-content:center}\
@media (max-width:700px){.ze-bar{width:140px}.ze-hud{max-width:calc(100% - 150px);left:10px;top:10px}.ze-row{font-size:13px;gap:5px 6px}.ze-pill{padding:3px 9px}.ze-map{width:100px;height:100px;bottom:auto;top:70px}.ze-place{font-size:44px;bottom:auto;top:60px}}';

// ---------------------------------------------------------------- the game
function start(THREE, recipe, mine) {
  var R = fixRecipe(recipe), L = T[R.lang], K = R.lang === 'ko', S = R.speed;
  var G = { R: R, THREE: THREE, VERSION: VERSION, score: 0, kills: 0, level: 1, state: 'title', hooks: {}, t: 0, paused: false };
  // @api game.on(event, fn) | Run your code when something happens. Events: 'start', 'update' (gets dt, many times a second), 'kill' (gets the enemy), 'hurt', 'shoot', 'pickup', 'wave', 'level', 'boss', 'spawn', 'win', 'lose', 'goal' (soccer), 'checkpoint' (obby), 'build' (tower defense) | game.on('kill', enemy => { game.score += 5; game.say('Nice!'); });
  G.on = function (ev, fn) { (G.hooks[ev] = G.hooks[ev] || []).push(fn); return G; };
  // a mistake in my code is shown in the console with its line, and the game keeps going
  var errN = 0;
  function myErr(where, e) { if (++errN > 30) return; var m = e && e.stack && /\bat\b[^\n]*?:(\d+):\d+/.exec(e.stack); console.error((where ? 'In game.on(\'' + where + '\'): ' : '') + ((e && e.message) || e) + (m ? ' (line ' + m[1] + ')' : '')); }
  G.emit = function (ev, a, b) { var h = G.hooks[ev]; if (h) for (var i = 0; i < h.length; i++) { try { h[i](a, b); } catch (e) { myErr(ev, e); } } };
  if (typeof mine === 'function') { try { mine(G); } catch (e) { myErr('', e); } }
  // @api game.score | Your points. Read it or add to it. game.kills and game.level work the same way. | game.on('kill', () => { game.score += 10; });
  // @api game.R | The recipe (map, enemy, boss…). Change it at the top of myCode, before the game starts. | game.R.enemy = 'bee'; game.R.time = 'night';
  // @api game.THREE / game.scene / game.camera | three.js and the 3D world itself, for big coders. | game.on('start', () => { const m = new game.THREE.Mesh(new game.THREE.TorusKnotGeometry(2, 0.5), game.mat('#ff66cc')); m.position.set(0, 5, -15); game.scene.add(m); });
  R = G.R = fixRecipe(G.R); // my code may change the recipe before the game starts

  var style = el('style'); style.textContent = CSS; document.head.appendChild(style);
  var root = document.getElementById('ze-root') || document.body.appendChild(el('div')); root.id = 'ze-root';
  var ren = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  ren.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap;
  ren.outputColorSpace = THREE.SRGBColorSpace; ren.toneMapping = THREE.ACESFilmicToneMapping; ren.toneMappingExposure = 1.05;
  root.appendChild(ren.domElement); var cv = ren.domElement; cv.tabIndex = 0;
  var scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(65, 1, 0.1, 900);
  G.scene = scene; G.camera = cam; G.renderer = ren;
  // @api game.sound(name) | Play a sound: shoot, laser, rocket, hit, pop, boom, hurt, coin, power, jump, land, click, boss, win, lose, beep, go, boost, build, zap | game.on('pickup', () => game.sound('coin'));
  var AU = Audio_(); G.sound = AU.play;
  var ui = el('div', 'ze-ui'); document.body.appendChild(ui); G.ui = ui;
  var touch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
  function resize() { var w = innerWidth, h = innerHeight; ren.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize();

  // ---------- colors and materials ----------
  var NEON = R.look === 'neon', TOON = R.look === 'toon';
  var PAL = {
    city: { ground: '#6b6f7a', g2: '#7d818c', fog: '#b9d2ee', props: ['#e9e4d8', '#9fb8d0', '#d9a679', '#c6cbd4', '#f2c46d', '#a3b18a'] },
    forest: { ground: '#5aa84a', g2: '#6cbb55', fog: '#bfe3c0', props: ['#3f8f3a', '#2f7a34', '#8b5a2b', '#7a5230', '#99c24d'] },
    desert: { ground: '#e3c27f', g2: '#d9b26a', fog: '#f3dcb0', props: ['#c98f4f', '#b67b3f', '#5f9e4a', '#e0a96d'] },
    snow: { ground: '#eef4fb', g2: '#dfe9f5', fog: '#dfeaf7', props: ['#2f6f5a', '#ffffff', '#b8d7f0', '#8aa6c1'] },
    moon: { ground: '#8d8f99', g2: '#7a7c86', fog: '#20234a', props: ['#b28bff', '#6c63ff', '#c9cbd6', '#3fc6d9'] },
    castle: { ground: '#7f8c5a', g2: '#8f9c66', fog: '#c9d2e3', props: ['#9aa0a6', '#8a8f96', '#b0b6bd', '#6d4c35', '#c84b4b'] },
    beach: { ground: '#f2dc9b', g2: '#ead08a', fog: '#cdeefc', props: ['#3fa34d', '#8b5a2b', '#ff6fae', '#ffd84d', '#4cc9f0'] },
    lava: { ground: '#3b2f33', g2: '#4a3a3e', fog: '#5a2a20', props: ['#2a2226', '#5b4a4e', '#ff6a00', '#ffb000'] },
    candy: { ground: '#ffb3d6', g2: '#ffc6e0', fog: '#ffe1f0', props: ['#ff6fae', '#7ad3ff', '#b28bff', '#ffd84d', '#8ee05a', '#ffffff'] }
  }[R.map];
  var SKY = { day: ['#5fb4ff', '#cfeaff', '#ffffff', 1.2], sunset: ['#3b3a8f', '#ff9a5c', '#ffd2a1', 0.95], night: ['#050a1e', '#1f3166', '#8fa6ff', 0.5] }[R.time];
  if (R.map === 'moon') SKY = R.time === 'day' ? ['#0b1030', '#3a3f7a', '#ffffff', 0.9] : ['#02030c', '#141a3a', '#9fb0ff', 0.45];
  if (R.map === 'lava') SKY = R.time === 'night' ? ['#12040a', '#5a1608', '#ffb080', 0.45] : ['#4a1a1a', '#e0642a', '#ffd0a0', 0.9];
  if (R.map === 'candy' && R.time === 'day') SKY = ['#8fc8ff', '#ffd6f0', '#ffffff', 1.2];
  if (R.map === 'snow' && R.time === 'day') SKY = ['#8fb8de', '#e8f4ff', '#ffffff', 1.15];
  if (NEON) SKY = ['#02010a', '#1a0630', '#ff6fff', 0.25];
  var matCache = {};
  function mat(c, o) {
    o = o || {}; var k = c + JSON.stringify(o); if (matCache[k]) return matCache[k];
    var m;
    if (NEON && !o.keep) m = new THREE.MeshStandardMaterial({ color: '#07060f', emissive: c, emissiveIntensity: o.glow ? 1.4 : 0.07, roughness: 0.4, metalness: 0.2, transparent: !!o.opacity, opacity: o.opacity || 1 });
    else if (TOON && !o.glow) m = new THREE.MeshToonMaterial({ color: c, transparent: !!o.opacity, opacity: o.opacity || 1 });
    else m = new THREE.MeshStandardMaterial({ color: c, roughness: o.rough == null ? 0.75 : o.rough, metalness: o.metal || 0, flatShading: !!o.flat, emissive: o.glow ? c : '#000000', emissiveIntensity: o.glow ? (o.gi || 0.9) : 0, transparent: !!o.opacity, opacity: o.opacity || 1 });
    return (matCache[k] = m);
  }
  G.mat = mat;
  // moving lava and water: a tiling picture that slowly drifts (lava glows)
  var liqTex = [];
  function liquidMat(kind, size) {
    if (NEON) return mat(kind === 'lava' ? '#ff6a00' : '#3fb7e6', { glow: 1, gi: 0.6 });
    var rep = Math.max(2, Math.round((size || 300) / 26)), k = 'liq' + kind + rep; if (matCache[k]) return matCache[k];
    var cv = document.createElement('canvas'); cv.width = cv.height = 256; var g = cv.getContext('2d'), r = rng(kind.length * 97 + 5);
    var P = { lava: ['#a8200a', 'rgba(255,170,0,', 'rgba(255,90,0,'], water: ['#1f86c9', 'rgba(140,220,255,', 'rgba(20,90,170,'], candy: ['#ff5fa8', 'rgba(255,220,240,', 'rgba(200,40,140,'], ice: ['#8fd0ff', 'rgba(255,255,255,', 'rgba(90,160,230,'] }[kind] || ['#1f86c9', 'rgba(140,220,255,', 'rgba(20,90,170,'];
    g.fillStyle = P[0]; g.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 90; i++) {
      var x = r() * 256, y = r() * 256, rad = 8 + r() * 30, col = i % 3 ? P[1] : P[2], a = kind === 'lava' ? 0.55 : 0.35;
      for (var ox = -256; ox <= 256; ox += 256) for (var oy = -256; oy <= 256; oy += 256) {
        var gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad); gr.addColorStop(0, col + a + ')'); gr.addColorStop(1, col + '0)'); g.fillStyle = gr; g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
      }
    }
    var tx = new THREE.CanvasTexture(cv); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(rep, rep); tx.colorSpace = THREE.SRGBColorSpace; liqTex.push(tx);
    var lava = kind === 'lava';
    return (matCache[k] = new THREE.MeshStandardMaterial({ map: tx, emissive: lava ? '#ffffff' : '#000000', emissiveMap: lava ? tx : null, emissiveIntensity: lava ? 0.85 : 0, roughness: lava ? 0.7 : 0.12, metalness: lava ? 0 : 0.1, transparent: kind === 'water', opacity: kind === 'water' ? 0.88 : 1 }));
  }
  G.liquidMat = liquidMat;
  var lowGeo = /"(?:low|medium)"/.test((function () { try { return localStorage.getItem('zany.quality') || ''; } catch (e) { return ''; } })()); // fewer triangles on slower picture settings
  var BOX = new THREE.BoxGeometry(1, 1, 1), SPH = lowGeo ? new THREE.SphereGeometry(0.5, 10, 7) : new THREE.SphereGeometry(0.5, 16, 12), CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, lowGeo ? 9 : 14), CONE = new THREE.ConeGeometry(0.5, 1, lowGeo ? 8 : 12);
  var ICO = new THREE.IcosahedronGeometry(0.5, 0);
  var edgeCache = new Map(); function edgeGeo(g) { var e = edgeCache.get(g); if (!e) { e = new THREE.EdgesGeometry(g, 30); edgeCache.set(g, e); } return e; }
  function mesh(geo, m, x, y, z, sx, sy, sz, parent) {
    var me = new THREE.Mesh(geo, m); me.position.set(x || 0, y || 0, z || 0); me.scale.set(sx == null ? 1 : sx, sy == null ? (sx == null ? 1 : sx) : sy, sz == null ? (sx == null ? 1 : sx) : sz);
    me.castShadow = true; me.receiveShadow = true; (parent || scene).add(me);
    if (NEON && geo !== SPH) { var ed = new THREE.LineSegments(edgeGeo(geo), new THREE.LineBasicMaterial({ color: m.emissive ? m.emissive.clone().multiplyScalar(1.6) : '#ff6fff', toneMapped: false })); me.add(ed); }
    return me;
  }
  var mineObjs = []; // things my code added: taken away again when the game restarts
  // @api game.box(x, y, z, width, height, depth, color) | Put a solid block in the world (you can stand on it). Gives back the block. | game.on('start', () => { game.box(0, 1, -10, 4, 2, 4, '#ff66cc'); });
  G.box = function (x, y, z, w, h, d, color) { var m = mesh(BOX, mat(color || '#ffffff'), x, y, z, w, h, d); addSolid(m); mineObjs.push(m); return m; };

  // ---------- sky, light, fog ----------
  var skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(SKY[0]) }, bot: { value: new THREE.Color(SKY[1]) }, sunC: { value: new THREE.Color(NEON ? '#ff3fd0' : R.time === 'night' ? '#cfd8ff' : R.time === 'sunset' ? '#ffb070' : '#fff6dc') },
      sunD: { value: new THREE.Vector3().fromArray(NEON ? [0, 0.06, -1] : R.time === 'sunset' ? [0.35, 0.1, -1] : R.time === 'night' ? [-0.45, 0.55, -0.8] : [0.45, 0.8, -0.55]).normalize() },
      cl: { value: NEON || R.map === 'moon' || R.genre === 'space' ? 0 : R.time === 'night' ? 0.3 : R.time === 'sunset' ? 0.75 : R.map === 'desert' ? 0.35 : 0.9 }, tm: { value: 0 }, night: { value: R.time === 'night' || R.map === 'moon' ? 1 : 0 }, big: { value: NEON ? 1 : 0 } },
    vertexShader: 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 top;uniform vec3 bot;uniform vec3 sunC;uniform vec3 sunD;uniform float cl;uniform float tm;uniform float night;uniform float big;varying vec3 vP;' +
      'float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y);}' +
      'float fb(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n2(p);p*=2.03;a*=.5;}return v;}' +
      'void main(){vec3 d=normalize(vP);float h=clamp(d.y*1.4+.15,0.,1.);vec3 c=mix(bot,top,pow(h,.8));float s=max(dot(d,sunD),0.);' +
      'float disc=big>.5?smoothstep(.985,.99,s)*(.6+.4*step(.5,fract(d.y*60.))):smoothstep(night>.5?.9993:.9985,night>.5?.9996:.9992,s);c+=sunC*(disc*(night>.5?1.2:2.5)+pow(s,10.)*(night>.5?.08:.3));' +
      'if(d.y>0.&&cl>0.){vec2 uv=d.xz/(d.y+.22)*1.4+vec2(tm*.012,tm*.004);float k=smoothstep(.52,.82,fb(uv))*cl*smoothstep(0.,.22,d.y);vec3 cc=mix(vec3(1.),top,.2)*(1.-night*.7)+sunC*pow(s,4.)*.35;c=mix(c,cc,k*.85);}' +
      'gl_FragColor=vec4(c,1.);}' });
  var sky = new THREE.Mesh(new THREE.SphereGeometry(600, 24, 12), skyMat); scene.add(sky);
  if (R.time === 'night' || R.map === 'moon' || NEON || R.genre === 'space') {
    var sg = new THREE.BufferGeometry(), sp = [];
    for (var i = 0; i < 1400; i++) { var a = Math.random() * 6.283, b = Math.acos(Math.random() * 1.6 - 0.6), rr = 560; sp.push(rr * Math.sin(b) * Math.cos(a), rr * Math.cos(b), rr * Math.sin(b) * Math.sin(a)); }
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    var stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: 1.6, sizeAttenuation: false, fog: false })); scene.add(stars);
  }
  scene.fog = new THREE.Fog(NEON ? '#0a0418' : R.time === 'night' ? '#0b1530' : R.time === 'sunset' ? '#c98a7a' : PAL.fog, 40, R.genre === 'racer' ? 330 : 190);
  if (R.genre === 'space') scene.fog = new THREE.Fog('#05061a', 120, 420);
  var hemi = new THREE.HemisphereLight(SKY[2], R.map === 'lava' ? '#ff5a1f' : '#6b5a4a', R.time === 'night' ? 0.95 : 0.75); scene.add(hemi);
  var sun = new THREE.DirectionalLight(R.time === 'sunset' ? '#ffb27a' : R.time === 'night' ? '#9fb3ff' : '#ffffff', SKY[3] * (NEON ? 0.3 : 1.6));
  sun.position.set(40, 70, 25); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  var sc_ = sun.shadow.camera; sc_.left = -60; sc_.right = 60; sc_.top = 60; sc_.bottom = -60; sc_.near = 1; sc_.far = 200; sun.shadow.bias = -0.0005;
  scene.add(sun); scene.add(sun.target);
  G.sun = sun;
  // floating bits that set the mood: embers over lava, snowflakes, candy sparkles, fireflies on forest nights, dust in space
  var amb = null, AMBN = 0, ambV = null;
  (function () {
    var kind = R.genre === 'space' ? 'dust' : R.map === 'lava' ? 'ember' : R.map === 'snow' ? 'snow' : R.map === 'candy' ? 'spark' : (R.time === 'night' && (R.map === 'forest' || R.map === 'castle' || R.map === 'beach')) ? 'fly' : R.map === 'desert' ? 'sand' : null;
    if (!kind) return;
    AMBN = kind === 'snow' ? 700 : kind === 'dust' ? 0 : 350; if (!AMBN) return;
    var pos = new Float32Array(AMBN * 3), r = rng(31); ambV = new Float32Array(AMBN * 3);
    var sp = { ember: [0.3, 1.6, 0.3], snow: [0.4, -1.8, 0.4], spark: [0.2, 0.25, 0.2], fly: [0.6, 0.3, 0.6], sand: [3, 0.1, 0.8] }[kind];
    for (var i = 0; i < AMBN; i++) { pos[i * 3] = (r() - 0.5) * 80; pos[i * 3 + 1] = r() * 30; pos[i * 3 + 2] = (r() - 0.5) * 80; ambV[i * 3] = (r() - 0.5 + (kind === 'sand' ? 0.8 : 0)) * sp[0]; ambV[i * 3 + 1] = (kind === 'snow' ? 0.5 + r() * 0.5 : r()) * sp[1]; ambV[i * 3 + 2] = (r() - 0.5) * sp[2]; }
    var geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var col = { ember: '#ffae42', snow: '#ffffff', spark: '#fff0a8', fly: '#d8ff6a', sand: '#e8c98a' }[kind];
    var dc = document.createElement('canvas'); dc.width = dc.height = 32; var dg = dc.getContext('2d'), gr = dg.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); dg.fillStyle = gr; dg.fillRect(0, 0, 32, 32);
    amb = new THREE.Points(geo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dc), color: col, size: kind === 'snow' ? 0.35 : kind === 'sand' ? 0.16 : 0.3, transparent: true, opacity: kind === 'sand' ? 0.5 : 0.9, depthWrite: false, blending: kind === 'snow' || kind === 'sand' ? THREE.NormalBlending : THREE.AdditiveBlending, fog: true }));
    amb.frustumCulled = false; scene.add(amb);
  })();
  // ---------- picture quality: auto lowers it on slow computers ----------
  var QUAL = store.get('zany.quality', 'auto'), qLevel = 2, qT = 0, qN = 0, qPlay = 0;
  function applyQ(l) {
    qLevel = l; var dpr = window.devicePixelRatio || 1;
    ren.setPixelRatio(l >= 2 ? Math.min(2, dpr) : l === 1 ? Math.min(1.25, dpr) : Math.min(1, dpr) * 0.75);
    sun.castShadow = l >= 1; var ms = l >= 2 ? 2048 : 1024, ext = l >= 2 ? 60 : 34, scq = sun.shadow.camera; scq.left = scq.bottom = -ext; scq.right = scq.top = ext; scq.updateProjectionMatrix(); ren.shadowMap.autoUpdate = l >= 2; ren.shadowMap.needsUpdate = true;
    if (sun.shadow.mapSize.x !== ms) { sun.shadow.mapSize.set(ms, ms); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    if (amb) amb.visible = l > 0; if (scene.fog && R.genre !== 'defense') { cam.far = l <= 1 ? scene.fog.far + 15 : 900; cam.updateProjectionMatrix(); }
    if (typeof sky !== 'undefined' && sky) sky.scale.setScalar(Math.min(1, (cam.far * 0.9) / 600)); if (typeof stars !== 'undefined' && stars) stars.scale.setScalar(Math.min(1, (cam.far * 0.9) / 600)); resize(); G.quality = l;
  }
  function qTick(dt) {
    if (QUAL !== 'auto' || G.state !== 'play' || qPlay > 40 || qLevel === 0) return;
    qPlay += dt; if (qPlay < 1.5) return; // skip the first moment while things load
    qT += dt; qN++;
    if (qT >= 2.5) { var fps = qN / qT; qT = 0; qN = 0; if (fps < 40) applyQ(qLevel - 1); }
  }
  G.setQuality = function (q) { QUAL = q; store.set('zany.quality', q); qPlay = 0; applyQ(q === 'low' ? 0 : q === 'medium' ? 1 : 2); };
  if (QUAL === 'low' || QUAL === 'medium') applyQ(QUAL === 'low' ? 0 : 1);
  function ambTick(dt) {
    if (!amb) return; var p = amb.geometry.attributes.position.array, cx = cam.position.x, cz = cam.position.z, cy = cam.position.y, t = G.t;
    for (var i = 0; i < AMBN; i++) {
      var k = i * 3; p[k] += (ambV[k] + Math.sin(t * 0.7 + i) * 0.15) * dt; p[k + 1] += ambV[k + 1] * dt; p[k + 2] += (ambV[k + 2] + Math.cos(t * 0.6 + i) * 0.15) * dt;
      if (p[k] < cx - 40) p[k] += 80; else if (p[k] > cx + 40) p[k] -= 80;
      if (p[k + 2] < cz - 40) p[k + 2] += 80; else if (p[k + 2] > cz + 40) p[k + 2] -= 80;
      if (p[k + 1] > cy + 22) p[k + 1] -= 30; else if (p[k + 1] < cy - 8) p[k + 1] += 30;
    }
    amb.geometry.attributes.position.needsUpdate = true;
  }

  // ---------- solids: boxes the player can stand on and bump into ----------
  var solids = []; G.solids = solids;
  function addSolid(m, opt) { m.updateMatrixWorld(true); var b = new THREE.Box3().setFromObject(m); var s = { box: b, mesh: m, kind: (opt && opt.kind) || 'solid', opt: opt || {} }; solids.push(s); return s; }
  function refreshSolid(s) { s.mesh.updateMatrixWorld(true); s.box.setFromObject(s.mesh); }

  // ---------- particles: many tiny boxes in one InstancedMesh ----------
  var PMAX = 900, pm = new THREE.InstancedMesh(BOX, new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), PMAX), parts = [], dummy = new THREE.Object3D();
  pm.instanceMatrix.setUsage(THREE.DynamicDrawUsage); pm.frustumCulled = false; scene.add(pm);
  for (var pi = 0; pi < PMAX; pi++) { pm.setColorAt(pi, new THREE.Color('#fff')); dummy.scale.set(0, 0, 0); dummy.updateMatrix(); pm.setMatrixAt(pi, dummy.matrix); }
  var pIdx = 0, tmpC = new THREE.Color();
  function burst(p, color, n, spd, size, life, grav) {
    for (var i = 0; i < n; i++) {
      var q = { i: pIdx, x: p.x, y: p.y, z: p.z, vx: (Math.random() - 0.5) * spd, vy: Math.random() * spd * 0.8 + (grav === 0 ? -spd * 0.4 : 0.5), vz: (Math.random() - 0.5) * spd,
        l: life * (0.6 + Math.random() * 0.6), ml: 0, s: size * (0.6 + Math.random() * 0.8), g: grav == null ? 18 : grav, rx: Math.random() * 6, ry: Math.random() * 6 };
      q.ml = q.l; pIdx = (pIdx + 1) % PMAX;
      tmpC.set(Array.isArray(color) ? color[(Math.random() * color.length) | 0] : color); pm.setColorAt(q.i, tmpC);
      for (var j = parts.length - 1; j >= 0; j--) if (parts[j].i === q.i) { parts.splice(j, 1); break; }
      parts.push(q);
    }
    if (pm.instanceColor) pm.instanceColor.needsUpdate = true;
  }
  // @api game.burst(x, y, z, color, count) | A pop of colored sparkles at a spot. | game.on('kill', e => game.burst(e.pos.x, 2, e.pos.z, '#ffd84d', 40));
  G.burst = function (x, y, z, color, n) { burst({ x: x, y: y, z: z }, color || '#ffd84d', n || 20, 10, 0.25, 0.8); };
  function stepParts(dt) {
    for (var i = parts.length - 1; i >= 0; i--) {
      var q = parts[i]; q.l -= dt; if (q.l <= 0) { dummy.scale.set(0, 0, 0); dummy.updateMatrix(); pm.setMatrixAt(q.i, dummy.matrix); parts.splice(i, 1); continue; }
      q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < 0.05 && q.g > 0) { q.y = 0.05; q.vy *= -0.4; q.vx *= 0.7; q.vz *= 0.7; }
      q.rx += dt * 5; q.ry += dt * 4; var s = q.s * Math.min(1, q.l / q.ml * 2);
      dummy.position.set(q.x, q.y, q.z); dummy.rotation.set(q.rx, q.ry, 0); dummy.scale.set(s, s, s); dummy.updateMatrix(); pm.setMatrixAt(q.i, dummy.matrix);
    }
    pm.instanceMatrix.needsUpdate = true;
  }

  // ---------- camera shake, hit-stop ----------
  var shakeA = 0, slowT = 0;
  function shake(a) { shakeA = Math.max(shakeA, a); }
  // @api game.shake(amount) | Shake the camera (0.3 is a little, 2 is a lot). | game.on('boss', () => game.shake(1.5));
  G.shake = shake;
  // game.sprite('🐸', x, y, z, size): a flat picture made from an emoji that always faces you
  // @api game.sprite(emoji, x, y, z, size) | Show an emoji picture that always faces you. Gives back the picture. | game.on('start', () => { game.sprite('🌈', 0, 8, -20, 6); });
  G.sprite = function (emoji, x, y, z, size) {
    var c = document.createElement('canvas'); c.width = c.height = 128; var g2 = c.getContext('2d'); g2.font = '100px serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText(String(emoji || '⭐').slice(0, 8), 64, 70);
    var tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true })); sp.position.set(+x || 0, +y || 1, +z || 0); sp.scale.setScalar(+size || 1.5); scene.add(sp); mineObjs.push(sp); return sp;
  };

  // ---------- HUD ----------
  var hud = el('div', 'ze-hud'), tr = el('div', 'ze-tr'), banner = el('div', 'ze-banner'), bossUI = el('div', 'ze-boss'), feed = el('div', 'ze-feed'), vig = el('div', 'ze-vig');
  bossUI.innerHTML = '<div class="ze-bname"></div><div class="ze-bar"><i style="width:100%"></i></div>';
  ui.append(vig, hud, tr, banner, bossUI, feed);
  var tools = el('div', 'ze-tools'); tr.appendChild(tools);
  var stat = el('div', 'ze-row'); tr.appendChild(stat);
  function tbtn(label, title, fn) { var b = el('button', 'ze-btn', label); b.title = title; b.onclick = function (e) { e.stopPropagation(); fn(b); cv.focus(); }; tools.appendChild(b); return b; }
  var bannerT = 0;
  function say(big, small, secs) { banner.innerHTML = esc(big) + (small ? '<small>' + esc(small) + '</small>' : ''); banner.classList.add('on'); bannerT = secs || 1.8; }
  // @api game.say(big, small) | Show a big message in the middle of the screen for a moment. | game.on('level', n => game.say('Level ' + n, 'Keep going!'));
  G.say = function (t, s) { say(t, s); };
  // @api game.onTouch(thing, fn) | Run fn when the player touches a block or picture you made (once each time they walk into it). | game.on('start', () => { const pad = game.box(6, 0.2, -6, 3, 0.4, 3, '#3fd17a'); game.onTouch(pad, () => { game.player().vel.y = 25; game.sound('jump'); }); });
  var touches = [];
  G.onTouch = function (o, fn) { if (o && typeof fn === 'function') touches.push({ o: o, fn: fn, inside: false }); return G; };
  function touchTick() {
    var P = mode && mode.player; if (!touches.length || !P || !P.pos || G.state !== 'play') return;
    var pt = new THREE.Vector3(P.pos.x, P.pos.y + 0.6, P.pos.z), bx = new THREE.Box3();
    for (var i = 0; i < touches.length; i++) { var tc = touches[i]; if (!tc.o.parent) continue; bx.setFromObject(tc.o).expandByScalar(1); var inn = bx.containsPoint(pt); if (inn && !tc.inside) { try { tc.fn(tc.o); } catch (e) { myErr('onTouch', e); } } tc.inside = inn; }
  }
  function feedMsg(t) { var d = el('div'); d.textContent = t; feed.appendChild(d); setTimeout(function () { d.remove(); }, 3000); while (feed.children.length > 5) feed.firstChild.remove(); }
  G.feed = feedMsg;
  var dmgPool = [];
  function dmgText(p, txt, color) {
    var d = dmgPool.find(function (x) { return !x.on; }); if (!d) { if (dmgPool.length > 24) return; d = { e: el('div', 'ze-dmg') }; ui.appendChild(d.e); dmgPool.push(d); }
    d.on = true; d.t = 0.8; d.p = new THREE.Vector3(p.x, p.y, p.z); d.e.textContent = txt; d.e.style.color = color || '#fff'; d.e.style.display = 'block';
  }
  var V3 = new THREE.Vector3();
  function stepDmg(dt) {
    for (var i = 0; i < dmgPool.length; i++) { var d = dmgPool[i]; if (!d.on) continue; d.t -= dt; d.p.y += dt * 2.2; if (d.t <= 0) { d.on = false; d.e.style.display = 'none'; continue; }
      V3.copy(d.p).project(cam); if (V3.z > 1) { d.e.style.display = 'none'; continue; } d.e.style.display = 'block';
      d.e.style.left = ((V3.x + 1) / 2 * innerWidth) + 'px'; d.e.style.top = ((1 - V3.y) / 2 * innerHeight) + 'px'; d.e.style.opacity = Math.min(1, d.t * 3); }
  }
  var vigT = 0; function hurtFlash() { vigT = 0.35; }

  // ---------- screens ----------
  var scr = null;
  function screen(html, buttons) {
    if (scr) scr.remove(); scr = el('div', 'ze-scr'); var card = el('div', 'ze-card', html); scr.appendChild(card);
    (buttons || []).forEach(function (b) { var x = el('button', 'ze-big' + (b.alt ? ' alt' : ''), esc(b.t)); x.onclick = function (e) { e.stopPropagation(); AU.unlock(); AU.play('click'); b.f(); }; card.appendChild(x); });
    ui.appendChild(scr); var f = card.querySelector('.ze-big') || card.querySelector('button'); if (f && !touch) setTimeout(function () { try { f.focus({ preventScroll: true }); } catch (e) {} }, 50);
    return card;
  }
  function closeScreen() { if (scr) { scr.remove(); scr = null; } }
  var best = store.get('zany.best.' + R.genre + '.' + R.title, 0);
  // difficulty the player picks on the title (kept per game in this browser)
  var dsaved = store.get('zany.diff.' + R.title, 0); if (dsaved >= 1 && dsaved <= 3) R.difficulty = dsaved;
  // robot picker for games where you walk around as your robot: your own robot, or 3 other looks
  var looks = null, lookI = 0, prevR = null, prevRaf = 0;
  function heroKind() { return (R.genre === 'blaster' || R.genre === 'obby') && window.ZanyAvatar; }
  G.chosenLook = function () { return looks && lookI > 0 ? looks[lookI] : null; };
  function stopPreview() { if (prevRaf) cancelAnimationFrame(prevRaf); prevRaf = 0; if (prevR) { try { prevR.dispose(); prevR.forceContextLoss(); } catch (e) {} prevR = null; } }
  function startPreview(cvp) {
    stopPreview(); if (QUAL === 'low') { cvp.style.display = 'none'; return; }
    try { prevR = new THREE.WebGLRenderer({ canvas: cvp, antialias: true, alpha: true }); } catch (e) { cvp.style.display = 'none'; return; }
    prevR.setPixelRatio(Math.min(2, devicePixelRatio || 1)); prevR.setSize(120, 140, false); prevR.outputColorSpace = THREE.SRGBColorSpace;
    var sc = new THREE.Scene(), pc = new THREE.PerspectiveCamera(32, 120 / 140, 0.1, 50); pc.position.set(0, 1.5, 6.2); pc.lookAt(0, 1.1, 0);
    sc.add(new THREE.HemisphereLight('#ffffff', '#445', 1.6)); var dl = new THREE.DirectionalLight('#ffffff', 1.6); dl.position.set(2, 4, 5); sc.add(dl);
    var holder = new THREE.Group(); sc.add(holder); var shown = -1, body = null;
    (function loop() { if (!prevR || !cvp.isConnected) { stopPreview(); return; }
      if (shown !== lookI) { if (body) holder.remove(body); body = window.ZanyAvatar.build(THREE, lookI ? looks[lookI] : (window.ZANY_AVATAR || window.ZanyAvatar.local())); holder.add(body); shown = lookI; }
      var t = performance.now() / 1000; holder.rotation.y = Math.sin(t * 0.8) * 0.6; window.ZanyAvatar.animate(body, t, 0); prevR.render(sc, pc); prevRaf = requestAnimationFrame(loop); })();
  }
  function titleScreen() {
    G.state = 'title'; unlockMouse();
    if (heroKind() && !looks) { looks = [null]; for (var li = 0; li < 3; li++) looks.push(window.ZanyAvatar.random()); }
    var pickH = heroKind() ? '<div class="ze-pick"><button type="button" data-pk="-1" aria-label="previous">‹</button><div><canvas width="240" height="280"></canvas><small id="ze-pkn"></small></div><button type="button" data-pk="1" aria-label="next">›</button></div>' : '';
    var diffH = R.genre === 'racer' && R.rivals === 0 ? '' : '<div class="ze-diff">' + [['easy', '😊'], ['normal', '😎'], ['hard', '🔥']].map(function (d, i) { return '<button type="button" data-d="' + (i + 1) + '" aria-pressed="' + (R.difficulty === i + 1) + '">' + d[1] + ' ' + L[d[0]] + '</button>'; }).join('') + '</div>';
    var tc = screen('<h1 class="ze-anim">' + esc(R.title) + '</h1><div class="ze-sub">' + esc(L.made) + '</div>' + (R.story ? '<p class="ze-story">📖 ' + esc(R.story) + '</p>' : '') + (mode.coach ? '<p class="ze-goal">🎯 ' + esc(mode.coach().goal) + '</p>' : '') + (best ? '<p>🏆 ' + L.best + ': ' + best + '</p>' : '') + pickH + diffH,
      [{ t: L.play, f: function () { stopPreview(); closeScreen(); begin(); } }, { t: L.how, alt: 1, f: function () { stopPreview(); howScreen(); } }, { t: L.settings, alt: 1, f: function () { stopPreview(); setScreen(titleScreen); } }]);
    tc.querySelectorAll('[data-d]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); AU.unlock(); AU.play('click'); R.difficulty = +b.dataset.d; store.set('zany.diff.' + R.title, R.difficulty); tc.querySelectorAll('[data-d]').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); }); }; });
    var pkn = tc.querySelector('#ze-pkn'); function nameIt() { if (pkn) pkn.textContent = lookI ? L.robot + ' ' + lookI : L.myBot; }
    tc.querySelectorAll('[data-pk]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); AU.unlock(); AU.play('click'); lookI = (lookI + +b.dataset.pk + looks.length) % looks.length; nameIt(); }; });
    nameIt(); var cvp = tc.querySelector('.ze-pick canvas'); if (cvp) startPreview(cvp);
  }
  function howScreen() { screen('<h2>' + L.how + '</h2><ul>' + HOW[R.genre === 'sport' ? R.sport : R.goal === 'escape' || R.goal === 'soccer' || R.goal === 'basketball' ? R.goal : R.genre][R.lang].map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + (touch ? '<li>' + (K ? '휴대폰: 화면의 버튼과 조이스틱을 써요' : 'Phone: use the stick and buttons on screen') + '</li>' : '') + '</ul>', [{ t: L.close, f: titleScreen }]); }
  function setScreen(back) {
    var c = screen('<h2>' + L.settings + '</h2>' +
      '<label class="ze-set">' + L.sound + '<input type="checkbox" id="ze-s1"' + (AU.sfxOn ? ' checked' : '') + '></label>' +
      '<label class="ze-set">' + L.music + '<input type="checkbox" id="ze-s2"' + (AU.musicOn ? ' checked' : '') + '></label>' +
      '<label class="ze-set">' + L.sens + ' <span id="ze-sv">' + sens.toFixed(1) + '×</span><input type="range" min="0.2" max="3" step="0.1" id="ze-s3" value="' + sens + '"></label>' +
      '<label class="ze-set">' + L.qual + '<select id="ze-s4">' + ['auto', 'high', 'medium', 'low'].map(function (q) { return '<option value="' + q + '"' + (QUAL === q ? ' selected' : '') + '>' + L['q_' + q] + '</option>'; }).join('') + '</select></label>', [{ t: L.close, f: back }]);
    c.querySelector('#ze-s4').onchange = function (e) { G.setQuality(e.target.value); };
    c.querySelector('#ze-s1').onchange = function (e) { AU.setSfx(e.target.checked); };
    c.querySelector('#ze-s2').onchange = function (e) { AU.setMusic(e.target.checked); if (e.target.checked && G.state === 'play') AU.music(songFor()); };
    c.querySelector('#ze-s3').oninput = function (e) { sens = +e.target.value; store.set('zany.camsens', sens); c.querySelector('#ze-sv').textContent = sens.toFixed(1) + '×'; };
  }
  function pause() {
    if (G.state !== 'play') return; G.state = 'pause'; unlockMouse(); AU.stopMusic();
    screen('<h2>' + L.paused + '</h2>', [{ t: L.resume, f: resume }, { t: L.settings, alt: 1, f: function () { setScreen(function () { G.state = 'play'; pause(); }); } }, { t: L.restart, alt: 1, f: function () { closeScreen(); begin(); } }, { t: L.quit, alt: 1, f: function () { cleanup(); titleScreen(); } }]);
  }
  // each game gets its own tune from its name: a happy one, or a tense one at night, on lava or in a maze
  function songFor() { var h = 0; for (var i = 0; i < R.title.length; i++) h = (h * 31 + R.title.charCodeAt(i)) >>> 0; var tense = R.time === 'night' || R.map === 'lava' || R.goal === 'escape'; return (tense ? [1, 3, 5] : [0, 2, 4])[h % 3]; }
  function resume() { closeScreen(); G.state = 'play'; if (R.music) AU.music(AU.mood() === 6 ? 6 : songFor()); if (mode.view === 'first' && !touch) lockMouse(); cv.focus(); }
  G.pause = pause;
  // level-up: pick one of three upgrades. list = [{ i: '❤️', t: 'More health', f: fn }]
  function perkScreen(list, done) {
    G.state = 'pause'; unlockMouse(); var pick = list.slice().sort(function () { return Math.random() - 0.5; }).slice(0, 3);
    var sc = screen('<h2>⬆️ ' + (K ? '업그레이드를 골라요!' : 'Pick an upgrade!') + '</h2><p class="ze-sub">' + (K ? '하나만 고를 수 있어요' : 'Choose one') + '</p>', pick.map(function (p) { return { t: p.i + ' ' + p.t, f: function () { try { p.f(); } catch (e) {} closeScreen(); G.state = 'play'; AU.play('power'); if (mode.view === 'first' && !touch) lockMouse(); cv.focus(); G.emit('perk', p.t); if (done) done(p); } }; }));
    return sc;
  }
  G.perkScreen = perkScreen;
  function endScreen(won, extra) {
    G.state = won ? 'won' : 'over'; unlockMouse(); AU.stopMusic(); AU.play(won ? 'win' : 'lose');
    var newBest = G.score > best && G.score > 0; if (G.score > best) { best = G.score; store.set('zany.best.' + R.genre + '.' + R.title, best); }
    G.emit(won ? 'win' : 'lose');
    var stars = won ? (extra && extra.stars) || 3 : 0;
    var html = '<h2>' + (won ? '🎉 ' + L.win : '💫 ' + L.over) + '</h2>' + (won ? '<div class="ze-stars">' + '⭐'.repeat(stars) + '<span style="opacity:.25">' + '⭐'.repeat(3 - stars) + '</span></div>' : '') +
      (newBest ? '<p class="ze-newbest">🏆 ' + (K ? '새 최고 기록!' : 'New best!') + '</p>' : '') + (extra && extra.line ? '<p>' + esc(extra.line) + '</p>' : '') +
      '<div class="ze-stats">' + (extra && extra.stats || [[L.score, G.score], [L.best, best]]).map(function (s) { return '<div>' + esc(s[0]) + '<b>' + esc(s[1]) + '</b></div>'; }).join('') + '</div>';
    if (won) for (var i = 0; i < 6; i++) setTimeout(function () { if (mode.player) burst({ x: mode.player.pos.x, y: mode.player.pos.y + 2, z: mode.player.pos.z }, ['#ffd84d', '#ff6fae', '#3fc6d9', '#8ee05a'], 30, 14, 0.3, 1.4); }, i * 250);
    var btns = [{ t: L.again, f: function () { closeScreen(); begin(); } }];
    if (won && R.difficulty < 3) btns.push({ t: '🔥 ' + (K ? '더 어렵게 다시' : 'Try it harder'), alt: 1, f: function () { R.difficulty++; store.set('zany.diff.' + R.title, R.difficulty); closeScreen(); begin(); } });
    if (!won && R.difficulty > 1) btns.push({ t: '😊 ' + (K ? '조금 쉽게 다시' : 'Try it easier'), alt: 1, f: function () { R.difficulty--; store.set('zany.diff.' + R.title, R.difficulty); closeScreen(); begin(); } });
    btns.push({ t: L.quit, alt: 1, f: function () { cleanup(); titleScreen(); } });
    setTimeout(function () { screen(html, btns); }, won ? 900 : 700);
  }
  // @api game.win() / game.lose() | End the game right now, as a win or a loss. | game.on('update', () => { if (game.score >= 500) game.win(); });
  G.win = function () { endScreen(true); }; G.lose = function () { endScreen(false); };

  // ---------- input ----------
  var keys = {}, mouse = { down: false, x: 0, y: 0, dx: 0, dy: 0, drag: false, sx: 0, sy: 0, moved: 0 }, sens = store.get('zany.camsens', 1), locked = false, shiftLock = false;
  G.keys = keys;
  addEventListener('keydown', function (e) {
    if (e.target && e.target.tagName === 'INPUT') return;
    keys[e.code] = true; AU.unlock();
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0) e.preventDefault();
    if (e.code === 'KeyP' || (e.code === 'Escape' && !locked)) { if (G.state === 'play') pause(); else if (G.state === 'pause') resume(); }
    if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat && mode.shiftLock && G.state === 'play') setShift(!shiftLock);
    if (mode.key) mode.key(e.code, e);
  });
  addEventListener('keyup', function (e) { keys[e.code] = false; });
  addEventListener('blur', function () { keys = G.keys = {}; mouse.down = false; });
  cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  cv.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'touch') return; AU.unlock(); cv.focus();
    mouse.down = true; mouse.btn = e.button; mouse.sx = e.clientX; mouse.sy = e.clientY; mouse.moved = 0; mouse.x = e.clientX; mouse.y = e.clientY;
    if (mode.view === 'first' && G.state === 'play' && !locked) lockMouse();
    if (mode.mouseDown) mode.mouseDown(e);
  });
  addEventListener('pointerup', function (e) { if (e.pointerType === 'touch') return; if (mouse.down && mode.click && mouse.moved < 6) mode.click(e); mouse.down = false; if (mode.mouseUp) mode.mouseUp(e); });
  addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    if (locked) { mouse.dx += e.movementX || 0; mouse.dy += e.movementY || 0; }
    else if (mouse.down) { var dx = e.clientX - mouse.x, dy = e.clientY - mouse.y; mouse.moved += Math.abs(dx) + Math.abs(dy); if (mode.drag !== false) { mouse.dx += dx; mouse.dy += dy; } }
    mouse.x = e.clientX; mouse.y = e.clientY;
  });
  cv.addEventListener('wheel', function (e) { if (mode.wheel) { e.preventDefault(); mode.wheel(e.deltaY); } }, { passive: false });
  function lockMouse() { if (touch || !cv.requestPointerLock) return; try { var r = cv.requestPointerLock(); if (r && r.catch) r.catch(function () {}); } catch (e) {} }
  function unlockMouse() { if (document.pointerLockElement === cv) { try { document.exitPointerLock(); } catch (e) {} } }
  document.addEventListener('pointerlockchange', function () {
    locked = document.pointerLockElement === cv;
    if (!locked && shiftLock) setShift(false, true);
    if (!locked && mode.view === 'first' && G.state === 'play') pause();
  });
  var lockBtn = null, sensBtn = null;
  function setShift(on, quiet) {
    shiftLock = on; if (lockBtn) lockBtn.setAttribute('aria-pressed', String(on));
    if (on) lockMouse(); else if (!quiet) unlockMouse();
  }
  // touch controls
  var tc = el('div', 'ze-touch' + (touch ? ' on' : '')), stick = el('div', 'ze-stick', '<i></i>'), look = el('div', 'ze-look'); tc.append(look, stick); ui.appendChild(tc); if (R.genre === 'defense') stick.style.display = 'none'; // tower defense: tap squares, no walking
  var joy = { x: 0, y: 0, id: null }, lookT = { id: null, x: 0, y: 0 }, tbtns = {};
  stick.addEventListener('pointerdown', function (e) { joy.id = e.pointerId; try { stick.setPointerCapture(e.pointerId); } catch (er) {} moveJoy(e); AU.unlock(); });
  stick.addEventListener('pointermove', function (e) { if (e.pointerId === joy.id) moveJoy(e); });
  function endJoy() { joy.id = null; joy.x = joy.y = 0; stick.firstChild.style.transform = ''; }
  stick.addEventListener('pointerup', endJoy); stick.addEventListener('pointercancel', endJoy);
  function moveJoy(e) { var r = stick.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2), m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } joy.x = x; joy.y = y; stick.firstChild.style.transform = 'translate(' + x * 45 + 'px,' + y * 45 + 'px)'; }
  look.addEventListener('pointerdown', function (e) { lookT.id = e.pointerId; lookT.x = e.clientX; lookT.y = e.clientY; try { look.setPointerCapture(e.pointerId); } catch (er) {} if (mode.touchTap) mode.touchTap(e); });
  look.addEventListener('pointermove', function (e) { if (e.pointerId !== lookT.id) return; mouse.dx += (e.clientX - lookT.x) * 1.4; mouse.dy += (e.clientY - lookT.y) * 1.4; lookT.x = e.clientX; lookT.y = e.clientY; });
  look.addEventListener('pointerup', function () { lookT.id = null; });
  function touchBtn(name, label, right, bottom, size) {
    var b = el('button', 'ze-tb', label); b.style.right = right + 'px'; b.style.bottom = bottom + 'px'; if (size) { b.style.width = b.style.height = size + 'px'; }
    b.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); tbtns[name] = true; AU.unlock(); if (mode.tbtn) mode.tbtn(name, true); });
    var up = function () { tbtns[name] = false; if (mode.tbtn) mode.tbtn(name, false); }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
    tc.appendChild(b); return b;
  }
  G.touch = touch;
  function moveInput() { // -1..1 on x (right) and y (forward)
    var x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), y = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    if (joy.id != null) { x = joy.x; y = -joy.y; }
    return { x: x, y: y };
  }
  function takeLook() { var d = { x: mouse.dx, y: mouse.dy }; mouse.dx = mouse.dy = 0; return d; }

  tbtn('⏸', L.paused + ' (P)', function () { pause(); });

  // ---------- shared building blocks ----------
  var ctx = { THREE: THREE, G: G, R: R, L: L, K: K, scene: scene, cam: cam, ren: ren, cv: cv, ui: ui, hud: hud, stat: stat, tools: tools, AU: AU, mat: mat, mesh: mesh, BOX: BOX, SPH: SPH, CYL: CYL, CONE: CONE, ICO: ICO,
    PAL: PAL, lowGeo: lowGeo, NEON: NEON, TOON: TOON, liquidMat: liquidMat, solids: solids, addSolid: addSolid, refreshSolid: refreshSolid, burst: burst, shake: shake, say: say, feedMsg: feedMsg, dmgText: dmgText, hurtFlash: hurtFlash,
    keys: function () { return keys; }, moveInput: moveInput, takeLook: takeLook, mouse: mouse, joy: joy, tbtns: tbtns, touchBtn: touchBtn, tbtn: tbtn, touch: touch,
    lockMouse: lockMouse, unlockMouse: unlockMouse, isLocked: function () { return locked; }, isShift: function () { return shiftLock; }, sens: function () { return sens; },
    endScreen: endScreen, perkScreen: perkScreen, screen: screen, closeScreen: closeScreen, bossUI: bossUI, el: el, esc: esc, rng: rng, clamp: clamp, lerp: lerp, damp: damp, angDiff: angDiff, S: S, sun: sun, WEAPONS: WEAPONS };
  var mode = MODES[R.genre](ctx);
  G.mode = mode;
  if (mode.shiftLock && !touch) {
    lockBtn = tbtn(L.shift, 'Shift lock (Shift)', function () { setShift(!shiftLock); });
    lockBtn.setAttribute('aria-pressed', 'false');
  }
  tbtn('⚙️', L.settings, function () { if (G.state === 'play') { G.state = 'pause'; unlockMouse(); setScreen(function () { closeScreen(); resume(); }); } });

  // ---------- run ----------
  var clearables = [];
  function cleanup() { if (mode.clear) mode.clear(); }
  var storyDone = 0;
  // the coach: says the goal, then 2-3 first steps that tick off when the player does them
  var coachEl = el('div', 'ze-coach'); ui.appendChild(coachEl); var coach = null, coachSeen = false, cnt = { shoot: 0, jump: 0, kick: 0 };
  G.on('shoot', function () { cnt.shoot++; });
  ctx.count = cnt;
  function startCoach() {
    var cf = mode.coach && mode.coach(); coachEl.innerHTML = ''; coach = null; if (!cf) return;
    coach = { goal: cf.goal, steps: coachSeen ? [] : (cf.steps || []), i: -1, t: 0, okT: 0 }; coachSeen = true;
  }
  function coachTick(dt) {
    if (!coach) return; coach.t += dt; coachEl.style.display = G.state === 'play' ? '' : 'none';
    if (coach.okT > 0) { coach.okT -= dt; if (coach.okT > 0) return; }
    if (coach.i === -1) { if (!coachEl.firstChild) coachEl.innerHTML = '<div class="gl">🎯 ' + esc(coach.goal) + '</div>'; if (coach.t > 3.2) { coach.i = 0; coach.t = 0; coachEl.innerHTML = ''; } return; }
    var st = coach.steps[coach.i]; if (!st) { coachEl.innerHTML = ''; coach = null; return; }
    if (!coachEl.firstChild) coachEl.innerHTML = '<div>' + esc(st.t) + '</div>';
    var done = false; try { done = st.done && st.done(); } catch (e) {}
    if (done || coach.t > (st.max || 12)) { coachEl.innerHTML = done ? '<div class="ok">✅ ' + esc(st.t.replace(/^[^ ]+ /, '')) + '</div>' : ''; if (done) AU.play('coin'); coach.okT = done ? 0.9 : 0.01; coach.i++; coach.t = 0; setTimeout(function () { if (coach && coach.okT <= 0) coachEl.innerHTML = ''; }, 950); }
  }
  G.coach = function () { return coach ? { goal: coach.goal, step: coach.i, steps: coach.steps.length } : null; };
  function begin() {
    mineObjs.forEach(function (o) { scene.remove(o); }); mineObjs.length = 0;
    cleanup(); G.score = 0; G.kills = 0; G.level = 1; G.t = 0; parts.length = 0;
    for (var i = 0; i < PMAX; i++) { dummy.scale.set(0, 0, 0); dummy.updateMatrix(); pm.setMatrixAt(i, dummy.matrix); }
    touches.length = 0; cnt.shoot = cnt.jump = cnt.kick = 0; mode.begin(); G.state = 'play'; G.emit('start'); startCoach();
    if (R.story && !storyDone) { storyDone = 1; say('📖 ' + R.title, R.story, 5); }
    if (R.music) AU.music(songFor());
    if (mode.view === 'first' && !touch) lockMouse();
    cv.focus();
  }
  G.restart = begin;
  var last = performance.now(), fpsAcc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (slowT > 0) { slowT -= dt; dt *= 0.25; }
    AU.tick();
    for (var li = 0; li < liqTex.length; li++) { liqTex[li].offset.x += dt * 0.012; liqTex[li].offset.y += dt * 0.007; }
    if (G.state === 'play') { G.t += dt; mode.update(dt * S, dt); G.emit('update', dt * S); coachTick(dt); } else if (coachEl.style.display !== 'none') coachEl.style.display = 'none';
    else if (mode.idle) mode.idle(dt);
    stepParts(dt); stepDmg(dt);
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) banner.classList.remove('on'); }
    if (vigT > 0) { vigT -= dt; vig.style.opacity = Math.max(0, vigT * 2); }
    // shake on top of the mode's camera
    if (shakeA > 0.01) { cam.position.x += (Math.random() - 0.5) * shakeA; cam.position.y += (Math.random() - 0.5) * shakeA; shakeA *= Math.pow(0.02, dt); } else shakeA = 0;
    skyMat.uniforms.tm.value = now / 1000; sky.position.copy(cam.position); if (typeof stars !== 'undefined') stars.position.copy(cam.position);
    sun.position.set(cam.position.x + 40, 70, cam.position.z + 25); sun.target.position.set(cam.position.x, 0, cam.position.z);
    touchTick(); ambTick(dt); qTick(Math.min(0.25, (now - (frame.p || now)) / 1000)); frame.p = now;
    if (!ren.shadowMap.autoUpdate && (frame.n = (frame.n || 0) + 1) % 2 === 0) ren.shadowMap.needsUpdate = true; // medium quality: shadows every other frame
    ren.render(scene, cam);
  }
  G.hitStop = function (s) { slowT = Math.max(slowT, s || 0.06); };
  ctx.hitStop = G.hitStop;
  if (mode.idle) mode.idle(0);
  titleScreen();
  requestAnimationFrame(frame);
  // a picture for the game's card (Zany Studio asks for it when publishing)
  window.__zsnapOwn = 1;
  // the cover: the 3D picture (square), a dark band, the game's name in big letters and a badge for the kind
  function coverURL() {
    var mp = mode.player, sp0 = cam.position.clone(), sq0 = cam.quaternion.clone();
    if (mp && mp.pos && mp.mesh && (R.genre === 'blaster' || R.genre === 'obby') && R.goal !== 'soccer' && R.goal !== 'basketball') { var ry = mp.mesh.rotation.y + 0.6; cam.position.set(mp.pos.x + Math.sin(ry) * 6.5, mp.pos.y + 2.6, mp.pos.z + Math.cos(ry) * 6.5); cam.lookAt(mp.pos.x, mp.pos.y + 1.5, mp.pos.z); }
    ren.render(scene, cam); cam.position.copy(sp0); cam.quaternion.copy(sq0); var S0 = 512, o = document.createElement('canvas'); o.width = o.height = S0; var g = o.getContext('2d'), w = cv.width, h = cv.height, sq = Math.min(w, h);
    g.drawImage(cv, (w - sq) / 2, (h - sq) / 2, sq, sq, 0, 0, S0, S0);
    var gr = g.createLinearGradient(0, S0 * 0.55, 0, S0); gr.addColorStop(0, 'rgba(10,8,30,0)'); gr.addColorStop(1, 'rgba(10,8,30,0.85)'); g.fillStyle = gr; g.fillRect(0, S0 * 0.5, S0, S0 * 0.5);
    var t = String(R.title || ''), fs = 64; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    var words = t.split(' '), lines = [t]; do { g.font = '900 ' + fs + 'px system-ui, sans-serif'; lines = []; var ln = ''; words.forEach(function (wd) { var tr = ln ? ln + ' ' + wd : wd; if (g.measureText(tr).width > S0 - 50 && ln) { lines.push(ln); ln = wd; } else ln = tr; }); lines.push(ln); fs -= 4; } while ((lines.length > 2 || lines.some(function (l) { return g.measureText(l).width > S0 - 40; })) && fs > 26);
    var y = S0 - 34 - (lines.length - 1) * (fs + 6);
    lines.forEach(function (l, i) { g.lineWidth = 8; g.strokeStyle = '#1a1033'; g.strokeText(l, S0 / 2, y + i * (fs + 6)); var tg = g.createLinearGradient(0, y - fs, 0, y + i * (fs + 6)); tg.addColorStop(0, '#ffffff'); tg.addColorStop(1, '#ffd84d'); g.fillStyle = tg; g.fillText(l, S0 / 2, y + i * (fs + 6)); });
    var badge = R.goal === 'trial' ? '⏱️' : R.goal === 'adventure' ? '💎' : R.goal === 'wall' ? '🧱' : R.goal === 'soccer' ? '⚽' : R.goal === 'basketball' ? '🏀' : R.goal === 'escape' ? '🗝️' : R.genre === 'sport' ? ({ baseball: R.skin === 'cricket' ? '🏏' : '⚾', bowling: '🎳', golf: '⛳', tennis: { pingpong: '🏓', badminton: '🏸', volleyball: '🏐' }[R.skin] || '🎾', archery: R.skin === 'darts' ? '🎯' : '🏹' }[R.sport]) : { blaster: R.weapons && R.weapons[0] === 'sword' ? '🗡️' : '🔫', obby: '🏃', racer: '🏎️', defense: '🏰', space: '🚀' }[R.genre] || '🎮';
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.arc(52, 52, 36, 0, 7); g.fill(); g.font = '44px serif'; g.textBaseline = 'middle'; g.fillText(badge, 52, 55);
    return o.toDataURL('image/jpeg', 0.86);
  }
  G.cover = coverURL;
  addEventListener('message', function (e) { if (e.data && e.data.zplay === 1 && (G.state === 'title' || G.state === 'over' || G.state === 'won')) { stopPreview(); closeScreen(); begin(); return; } if (e.data && e.data.zsnap === 1) { try { parent.postMessage({ zsnap: 2, url: coverURL() }, '*'); } catch (er) {} } });
  window.game = G;
  return G;
}

// ---------------------------------------------------------------- shared models
// the adventure boss: a big crystal golem (rock body, glowing crystals in the map's colour); about 3.4 tall at scale 1
function golemModel(c, map) {
  var THREE = c.THREE, g = new THREE.Group(), body = new THREE.Group(); g.add(body); var P = g.userData.parts = {};
  var pal = { lava: ['#4a3b3b', '#ff7a1a'], candy: ['#b07aa1', '#ff6fae'], snow: ['#8fa3b8', '#bfefff'], moon: ['#6b6f80', '#b28bff'], beach: ['#a8906a', '#3fe0d0'], desert: ['#a8825a', '#ffd84d'], castle: ['#77798a', '#7ad3ff'], forest: ['#6f7d63', '#8ee05a'], city: ['#7b7f8f', '#4dd2ff'] }[map] || ['#7b7f8f', '#7ad3ff'];
  var rock = c.mat(pal[0], { rough: 0.95, flat: true }), rock2 = c.mat(pal[0], { rough: 0.8 }), cry = c.mat(pal[1], { glow: 1, gi: 0.9, metal: 0.2, rough: 0.2 });
  ['legL', 'legR'].forEach(function (n, i) { var lg = new THREE.Group(); lg.name = n; lg.position.set(i ? 0.55 : -0.55, 1.05, 0); body.add(lg); P[n] = lg; c.mesh(c.BOX, rock, 0, -0.5, 0, 0.75, 1.05, 0.8, lg); c.mesh(c.BOX, rock2, 0, -0.98, 0.12, 0.9, 0.22, 1.05, lg); });
  var torso = new THREE.Mesh(c.ICO, rock); torso.position.set(0, 1.95, 0); torso.scale.set(2.1, 1.7, 1.5); torso.castShadow = true; body.add(torso);
  c.mesh(c.BOX, rock2, 0, 1.45, 0, 1.5, 0.35, 1.0, body); // belt of stone
  var head = c.mesh(c.BOX, rock, 0, 2.95, 0.1, 0.95, 0.75, 0.85, body);
  c.mesh(c.BOX, c.mat('#fff36a', { glow: 1, gi: 1.4 }), -0.22, 3.0, 0.53, 0.2, 0.12, 0.04, body); c.mesh(c.BOX, c.mat('#fff36a', { glow: 1, gi: 1.4 }), 0.22, 3.0, 0.53, 0.2, 0.12, 0.04, body);
  c.mesh(c.BOX, c.mat('#1d1b26'), 0, 2.72, 0.53, 0.5, 0.08, 0.04, body); // a grumpy mouth
  ['armL', 'armR'].forEach(function (n, i) { var ar = new THREE.Group(); ar.name = n; ar.position.set(i ? 1.3 : -1.3, 2.45, 0); body.add(ar); P[n] = ar; c.mesh(c.BOX, rock, 0, -0.55, 0, 0.6, 1.1, 0.65, ar); var fist = new THREE.Mesh(c.ICO, rock2); fist.position.set(0, -1.3, 0.05); fist.scale.set(0.95, 0.85, 0.95); fist.castShadow = true; ar.add(fist); });
  [[-0.8, 2.7, -0.5, 0.35, 0.9, -0.5], [0.8, 2.7, -0.5, 0.35, 0.9, 0.5], [0, 2.6, -0.75, 0.45, 1.2, 0], [-0.45, 2.1, -0.85, 0.3, 0.7, -0.3], [0.45, 2.1, -0.85, 0.3, 0.7, 0.3], [-1.3, 2.85, 0, 0.3, 0.6, -0.6], [1.3, 2.85, 0, 0.3, 0.6, 0.6]].forEach(function (q) { var k = c.mesh(c.CONE, cry, q[0], q[1], q[2], q[3], q[4], q[3], body); k.rotation.z = q[5]; k.rotation.x = -0.35; });
  return g;
}
function modelEnemy(c, type, scale, boss) {
  var THREE = c.THREE, g = new THREE.Group(), m = c.mat, ms = c.mesh, B = c.BOX, S_ = c.SPH;
  var col = { robot: '#9aa3b5', zombie: '#7bc96f', alien: '#b28bff', slime: '#8ee05a', ghost: '#e8f1ff', skeleton: '#f1ecdf', dino: '#3fa34d', spider: '#3a3f4b', bots: '#e63946', pumpkin: '#ff8a1f', bee: '#ffcf26', ninja: '#2a2d3a', yeti: '#f4f8ff' }[type] || '#9aa3b5';
  var eye = type === 'ghost' ? '#1d1b26' : type === 'robot' || type === 'bots' ? '#ff4d6d' : type === 'alien' ? '#1d1b26' : '#ffd84d';
  var body = new THREE.Group(); g.add(body); g.userData.parts = {};
  var P = g.userData.parts;
  if (type === 'pumpkin') {
    P.blob = ms(S_, m(col, { rough: 0.6 }), 0, 0.85, 0, 1.7, 1.35, 1.7, body);
    for (var rg = 0; rg < 6; rg++) { var rb2 = ms(S_, m('#e8740f'), Math.cos(rg * 1.047) * 0.55, 0.85, Math.sin(rg * 1.047) * 0.55, 0.7, 1.32, 0.7, body); rb2.castShadow = false; }
    ms(c.CYL, m('#3f8f3a'), 0, 1.62, 0, 0.14, 0.4, 0.14, body);
    ms(c.CONE, m('#ffe14d', { glow: 1, gi: 1.2 }), -0.32, 1.02, 0.8, 0.26, 0.26, 0.1, body).rotation.x = Math.PI / 2; ms(c.CONE, m('#ffe14d', { glow: 1, gi: 1.2 }), 0.32, 1.02, 0.8, 0.26, 0.26, 0.1, body).rotation.x = Math.PI / 2;
    ms(B, m('#ffe14d', { glow: 1, gi: 1.2 }), 0, 0.6, 0.82, 0.7, 0.14, 0.06, body);
  } else if (type === 'bee') {
    P.blob = ms(S_, m(col), 0, 1.5, 0, 1.1, 1, 1.4, body);
    for (var st = 0; st < 2; st++) ms(c.CYL, m('#1d1b26'), 0, 1.5, -0.15 - st * 0.35, 1.08, 0.16, 1.0, body).rotation.x = Math.PI / 2;
    ms(S_, m('#1d1b26'), -0.22, 1.7, 0.6, 0.2, 0.24, 0.12, body); ms(S_, m('#1d1b26'), 0.22, 1.7, 0.6, 0.2, 0.24, 0.12, body);
    ms(c.CONE, m('#1d1b26'), 0, 1.45, -0.85, 0.2, 0.4, 0.2, body).rotation.x = -Math.PI / 2;
    P.wings = [ms(S_, m('#e6f6ff', { opacity: 0.6 }), -0.55, 2.05, -0.1, 0.9, 0.08, 0.5, body), ms(S_, m('#e6f6ff', { opacity: 0.6 }), 0.55, 2.05, -0.1, 0.9, 0.08, 0.5, body)];
    ms(c.CYL, m('#1d1b26'), -0.2, 2.1, 0.45, 0.03, 0.4, 0.03, body).rotation.z = 0.3; ms(c.CYL, m('#1d1b26'), 0.2, 2.1, 0.45, 0.03, 0.4, 0.03, body).rotation.z = -0.3;
  } else if (type === 'slime') {
    P.blob = ms(S_, m(col, { opacity: 0.85 }), 0, 0.7, 0, 1.6, 1.3, 1.6, body);
    ms(S_, m('#ffffff'), -0.3, 1.0, 0.68, 0.32, 0.36, 0.2, body); ms(S_, m('#ffffff'), 0.3, 1.0, 0.68, 0.32, 0.36, 0.2, body);
    ms(S_, m('#1d1b26'), -0.3, 1.0, 0.76, 0.15, 0.18, 0.1, body); ms(S_, m('#1d1b26'), 0.3, 1.0, 0.76, 0.15, 0.18, 0.1, body);
  } else if (type === 'ghost') {
    P.blob = ms(S_, m(col, { opacity: 0.8 }), 0, 1.5, 0, 1.3, 1.5, 1.3, body);
    ms(c.CONE, m(col, { opacity: 0.8 }), 0, 0.55, 0, 1.2, 0.9, 1.2, body).rotation.x = Math.PI;
    ms(S_, m(eye), -0.25, 1.65, 0.55, 0.2, 0.32, 0.12, body); ms(S_, m(eye), 0.25, 1.65, 0.55, 0.2, 0.32, 0.12, body);
    ms(S_, m(eye), 0, 1.3, 0.6, 0.22, 0.18, 0.1, body);
  } else if (type === 'spider') {
    ms(S_, m(col), 0, 0.8, -0.3, 1.3, 1, 1.5, body); ms(S_, m(col), 0, 0.85, 0.6, 0.8, 0.7, 0.8, body);
    for (var e = 0; e < 4; e++) ms(S_, m('#ff4d6d', { glow: 1 }), -0.25 + (e % 2) * 0.5, 1.0 + (e > 1 ? 0.15 : 0), 0.95, 0.14, 0.14, 0.1, body);
    P.legs = [];
    for (var s = -1; s <= 1; s += 2) for (var k = 0; k < 4; k++) { var lg = new THREE.Group(); lg.position.set(0.5 * s, 0.85, 0.5 - k * 0.4); body.add(lg); ms(B, m('#1d1b26'), 0.6 * s, 0.1, 0, 1.3, 0.12, 0.12, lg).rotation.z = -0.5 * s; P.legs.push(lg); }
  } else if (type === 'dino') {
    ms(B, m(col), 0, 1.2, 0, 1.1, 1.1, 1.7, body); P.head = ms(B, m(col), 0, 1.9, 0.9, 0.9, 0.8, 1.1, body);
    ms(B, m('#ffffff'), 0, 1.65, 1.4, 0.7, 0.12, 0.2, body); ms(S_, m('#ffd84d'), -0.3, 2.1, 1.2, 0.18, 0.18, 0.18, body); ms(S_, m('#ffd84d'), 0.3, 2.1, 1.2, 0.18, 0.18, 0.18, body);
    ms(B, m(col), 0, 1.2, -1.2, 0.5, 0.5, 1.2, body); for (var q = 0; q < 3; q++) ms(c.CONE, m('#ff6a00'), 0, 1.85, 0.3 - q * 0.45, 0.3, 0.4, 0.3, body);
    P.legL = ms(B, m(col), -0.35, 0.35, 0, 0.35, 0.7, 0.4, body); P.legR = ms(B, m(col), 0.35, 0.35, 0, 0.35, 0.7, 0.4, body);
  } else {
    // a blocky person: robot, zombie, alien, skeleton, enemy bot
    var tc = type === 'zombie' ? '#5b7fbf' : type === 'skeleton' ? '#f1ecdf' : type === 'bots' ? '#e63946' : type === 'alien' ? '#6c63ff' : type === 'ninja' ? '#2a2d3a' : type === 'yeti' ? '#e3ecf7' : '#6b7383';
    P.torso = ms(B, m(tc), 0, 1.25, 0, 0.9, 0.9, 0.5, body);
    P.head = ms(B, m(col), 0, 2.05, 0, 0.7, 0.65, 0.65, body);
    if (type === 'alien') { P.head.scale.set(0.8, 0.9, 0.75); ms(S_, m('#1d1b26'), -0.18, 2.1, 0.33, 0.24, 0.3, 0.1, body); ms(S_, m('#1d1b26'), 0.18, 2.1, 0.33, 0.24, 0.3, 0.1, body); ms(c.CYL, m(col), 0, 2.55, 0, 0.05, 0.4, 0.05, body); ms(S_, m('#ffd84d', { glow: 1 }), 0, 2.78, 0, 0.16, 0.16, 0.16, body); }
    else { ms(B, m(eye, { glow: type === 'robot' || type === 'bots' ? 1 : 0 }), -0.16, 2.1, 0.33, 0.14, 0.1, 0.04, body); ms(B, m(eye, { glow: type === 'robot' || type === 'bots' ? 1 : 0 }), 0.16, 2.1, 0.33, 0.14, 0.1, 0.04, body); }
    if (type === 'robot' || type === 'bots') { ms(c.CYL, m('#3a3f4b'), 0, 2.5, 0, 0.05, 0.3, 0.05, body); ms(S_, m('#ff4d6d', { glow: 1 }), 0, 2.68, 0, 0.12, 0.12, 0.12, body); }
    if (type === 'ninja') { ms(B, m('#ff4d6d'), 0, 2.2, 0, 0.74, 0.12, 0.69, body); ms(B, m('#ff4d6d'), 0, 2.15, -0.42, 0.1, 0.1, 0.4, body).rotation.x = 0.6; ms(B, m('#f1c9a0'), 0, 2.08, 0.33, 0.5, 0.18, 0.02, body); ms(B, m('#ff4d6d'), 0, 0.95, 0, 0.94, 0.1, 0.54, body); }
    if (type === 'yeti') { P.torso.scale.set(1.25, 1.1, 1.3); P.head.scale.set(1.15, 1.05, 1.1); ms(B, m('#8fb7e0'), 0, 1.98, 0.36, 0.42, 0.34, 0.03, body); ms(B, m('#ffffff'), -0.1, 1.86, 0.38, 0.08, 0.1, 0.03, body); ms(B, m('#ffffff'), 0.1, 1.86, 0.38, 0.08, 0.1, 0.03, body); }
    if (type === 'skeleton') { ms(B, m('#1d1b26'), 0, 1.92, 0.33, 0.3, 0.06, 0.03, body); for (var rb = 0; rb < 3; rb++) ms(B, m('#cfc8b6'), 0, 1.05 + rb * 0.22, 0.26, 0.7, 0.06, 0.03, body); }
    var arm = function (x) { var a = new THREE.Group(); a.position.set(x * (type === 'yeti' ? 1.2 : 1), 1.6, 0); body.add(a); ms(B, m(type === 'zombie' ? col : tc), 0, -0.35, 0, type === 'yeti' ? 0.36 : 0.26, type === 'yeti' ? 0.9 : 0.75, type === 'yeti' ? 0.36 : 0.26, a); return a; };
    P.armL = arm(-0.6); P.armR = arm(0.6);
    if (type === 'zombie') { P.armL.rotation.x = P.armR.rotation.x = -1.4; }
    if (type === 'bots') { var gun = ms(B, m('#1d1b26'), 0, -0.7, 0.3, 0.16, 0.16, 0.6, P.armR); P.armR.rotation.x = -1.4; }
    if (type === 'ninja') { var nst = ms(B, m('#c9cbd6', { metal: 0.6, rough: 0.3 }), 0, -0.75, 0.45, 0.06, 0.06, 1.0, P.armR); nst.castShadow = false; }
    var leg = function (x) { var a = new THREE.Group(); a.position.set(x, 0.8, 0); body.add(a); ms(B, m(type === 'skeleton' ? '#f1ecdf' : '#3a3f4b'), 0, -0.4, 0, 0.3, 0.8, 0.3, a); return a; };
    P.legL = leg(-0.24); P.legR = leg(0.24);
  }
  if (boss) { var crown = ms(c.CYL, c.mat('#ffd84d', { glow: 1, gi: 0.5 }), 0, type === 'slime' ? 1.55 : type === 'spider' ? 1.5 : type === 'dino' ? 2.45 : type === 'ghost' ? 2.35 : type === 'pumpkin' ? 1.95 : type === 'bee' ? 2.25 : 2.55, 0.1, 0.55, 0.3, 0.55, body);
    // boss looks: spikes on the shoulders and a glowing cape for the big ones
    if (P.torso) { [-1, 1].forEach(function (sd) { ms(c.CONE, c.mat('#ffd84d', { metal: 0.6, rough: 0.3 }), 0.55 * sd, 1.78, 0, 0.22, 0.4, 0.22, body).rotation.z = -0.5 * sd; }); P.cape = ms(B, c.mat('#8b1e3f', { rough: 0.8 }), 0, 1.1, -0.32, 0.86, 1.3, 0.06, body); }
    else ms(c.CYL, c.mat('#ffd84d', { glow: 1, gi: 0.6, opacity: 0.5 }), 0, 0.05, 0, 1.6, 0.04, 1.6, body); }
  g.scale.setScalar(scale || 1);
  g.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
  return g;
}
function animEnemy(g, t, sp, type) {
  var P = g.userData.parts, s = Math.sin(t * 9) * 0.7 * sp;
  if (P.legL) { P.legL.rotation.x = s; P.legR.rotation.x = -s; }
  if (P.armL && type !== 'zombie' && type !== 'bots') { P.armL.rotation.x = -s; P.armR.rotation.x = s; }
  if (type === 'zombie' && P.armL) { P.armL.rotation.x = -1.4 + Math.sin(t * 3) * 0.15; P.armR.rotation.x = -1.4 - Math.sin(t * 3) * 0.15; }
  if (P.blob && !P.wings) { var b = 1 + Math.sin(t * 7) * 0.08; P.blob.scale.y = (type === 'ghost' ? 1.5 : 1.3) * b; g.children[0].position.y = type === 'ghost' ? Math.sin(t * 2.5) * 0.25 + 0.3 : Math.abs(Math.sin(t * 5)) * 0.3 * sp; }
  if (P.wings) { var wf = Math.sin(t * 40) * 0.5; P.wings[0].rotation.z = wf; P.wings[1].rotation.z = -wf; g.children[0].position.y = Math.sin(t * 3) * 0.3 + 0.6; }
  if (P.cape) P.cape.rotation.x = 0.15 + Math.sin(t * 4) * 0.08 + sp * 0.3;
  if (P.legs) P.legs.forEach(function (l, i) { l.rotation.x = Math.sin(t * 14 + i) * 0.4 * sp; });
}
function modelProp(c, kind, x, z, s, rnd, color) {
  var THREE = c.THREE, m = c.mat, ms = c.mesh, B = c.BOX, P = c.PAL.props, pick = function (a) { return a[(rnd() * a.length) | 0]; };
  var g = new THREE.Group(); g.position.set(x, 0, z); c.scene.add(g); s = s || 1;
  var solid = null;
  if (kind === 'tree') { ms(c.CYL, m('#8b5a2b'), 0, 1.2 * s, 0, 0.5 * s, 2.4 * s, 0.5 * s, g); ms(c.ICO, m(pick(['#3f8f3a', '#4caf50', '#2f7a34', '#6cbb55']), { flat: 1 }), 0, 3.3 * s, 0, 3 * s, 2.8 * s, 3 * s, g); solid = [0.5 * s, 4.5 * s]; }
  else if (kind === 'pine') { ms(c.CYL, m('#6d4c35'), 0, 0.8 * s, 0, 0.4 * s, 1.6 * s, 0.4 * s, g); for (var i = 0; i < 3; i++) ms(c.CONE, m(c.PAL === null ? '#2f6f5a' : '#2f6f5a', { flat: 1 }), 0, (2 + i * 1.1) * s, 0, (2.8 - i * 0.7) * s, 1.8 * s, (2.8 - i * 0.7) * s, g); if (c.R.map === 'snow') ms(c.CONE, m('#ffffff'), 0, 4.5 * s, 0, 0.9 * s, 0.7 * s, 0.9 * s, g); solid = [0.5 * s, 5 * s]; }
  else if (kind === 'rock') { var r = ms(c.ICO, m(pick(['#8a8f96', '#9aa0a6', '#7d838a']), { flat: 1 }), 0, 0.6 * s, 0, 2 * s, 1.5 * s, 1.8 * s, g); r.rotation.set(rnd() * 3, rnd() * 3, 0); solid = [0.9 * s, 1.2 * s]; }
  else if (kind === 'building') { var w = (4 + rnd() * 5) * s, h = (6 + rnd() * 16) * s, d = (4 + rnd() * 5) * s, col = color || pick(P); ms(B, m(col), 0, h / 2, 0, w, h, d, g);
    var win = m(c.R.time === 'night' || c.NEON ? '#ffd56b' : '#9fd3ff', { glow: c.R.time === 'night' || c.NEON ? 1 : 0, gi: 0.7 });
    for (var fy = 2; fy < h - 1; fy += 2.4) for (var fx = -w / 2 + 1; fx < w / 2 - 0.6; fx += 1.6) { if (rnd() < 0.3) continue; ms(B, win, fx + 0.4, fy, d / 2 + 0.02, 0.8, 1.1, 0.06, g); ms(B, win, fx + 0.4, fy, -d / 2 - 0.02, 0.8, 1.1, 0.06, g); }
    ms(B, m('#5a5f6a'), 0, h + 0.2, 0, w + 0.3, 0.4, d + 0.3, g); return { g: g, box: [w, h, d] }; }
  else if (kind === 'cactus') { ms(c.CYL, m('#5f9e4a'), 0, 1.5 * s, 0, 0.7 * s, 3 * s, 0.7 * s, g); var a1 = ms(c.CYL, m('#5f9e4a'), 0.6 * s, 1.8 * s, 0, 0.45 * s, 1.2 * s, 0.45 * s, g); a1.rotation.z = -0.9; ms(c.CYL, m('#5f9e4a'), -0.6 * s, 2.2 * s, 0, 0.4 * s, 1 * s, 0.4 * s, g).rotation.z = 0.9; solid = [0.5 * s, 3 * s]; }
  else if (kind === 'palm') { var tr = ms(c.CYL, m('#a0743f'), 0.3 * s, 2.5 * s, 0, 0.35 * s, 5 * s, 0.35 * s, g); tr.rotation.z = -0.12; for (var f = 0; f < 6; f++) { var lf = ms(B, m('#3fa34d'), 0, 5 * s, 0, 3.2 * s, 0.1 * s, 0.8 * s, g); lf.rotation.y = f * 1.05; lf.rotation.z = -0.35; lf.position.x = 0.9 * s; } solid = [0.4 * s, 5 * s]; }
  else if (kind === 'crystal') { var cc = color || pick(['#b28bff', '#3fc6d9', '#ff6fae']); for (var k = 0; k < 3; k++) { var cr = ms(c.CONE, m(cc, { glow: 1, gi: 0.6, rough: 0.2 }), (rnd() - 0.5) * 1.2 * s, 1 * s, (rnd() - 0.5) * 1.2 * s, 0.8 * s, (2 + rnd() * 2) * s, 0.8 * s, g); cr.rotation.set((rnd() - 0.5) * 0.6, 0, (rnd() - 0.5) * 0.6); } solid = [1 * s, 3 * s]; }
  else if (kind === 'tower') { ms(c.CYL, m('#9aa0a6'), 0, 5 * s, 0, 4 * s, 10 * s, 4 * s, g); for (var t2 = 0; t2 < 8; t2++) ms(B, m('#8a8f96'), Math.cos(t2 * 0.785) * 1.8 * s, 10.4 * s, Math.sin(t2 * 0.785) * 1.8 * s, 0.7 * s, 0.9 * s, 0.7 * s, g); ms(c.CONE, m('#c84b4b'), 0, 12 * s, 0, 4.5 * s, 3 * s, 4.5 * s, g); solid = [2 * s, 10 * s]; }
  else if (kind === 'lollipop') { ms(c.CYL, m('#ffffff'), 0, 2 * s, 0, 0.25 * s, 4 * s, 0.25 * s, g); var lp = ms(c.CYL, m(pick(['#ff6fae', '#7ad3ff', '#b28bff', '#ffd84d'])), 0, 4.6 * s, 0, 2.4 * s, 0.5 * s, 2.4 * s, g); lp.rotation.x = Math.PI / 2; solid = [0.4 * s, 4 * s]; }
  else if (kind === 'gumdrop') { ms(c.SPH, m(pick(['#ff6fae', '#7ad3ff', '#8ee05a', '#ffd84d', '#b28bff']), { rough: 0.3 }), 0, 0.6 * s, 0, 2.2 * s, 2 * s, 2.2 * s, g); solid = [1 * s, 1.2 * s]; }
  else if (kind === 'lamp') { ms(c.CYL, m('#3a3f4b'), 0, 2.5 * s, 0, 0.2 * s, 5 * s, 0.2 * s, g); ms(c.SPH, m('#fff2b0', { glow: 1 }), 0, 5.1 * s, 0, 0.7 * s, 0.7 * s, 0.7 * s, g); solid = [0.2 * s, 5 * s]; }
  else if (kind === 'lavarock') { ms(c.ICO, m('#2a2226', { flat: 1 }), 0, 0.8 * s, 0, 2.4 * s, 1.8 * s, 2 * s, g); ms(c.ICO, m('#ff6a00', { glow: 1 }), 0.4 * s, 1.5 * s, 0.3 * s, 0.6 * s, 0.5 * s, 0.6 * s, g); solid = [1 * s, 1.6 * s]; }
  else if (kind === 'snowman') { ms(c.SPH, m('#ffffff'), 0, 0.9 * s, 0, 1.8 * s, 1.8 * s, 1.8 * s, g); ms(c.SPH, m('#ffffff'), 0, 2.2 * s, 0, 1.3 * s, 1.3 * s, 1.3 * s, g); ms(c.SPH, m('#ffffff'), 0, 3.2 * s, 0, 0.9 * s, 0.9 * s, 0.9 * s, g); ms(c.CONE, m('#f77f00'), 0, 3.2 * s, 0.55 * s, 0.15 * s, 0.5 * s, 0.15 * s, g).rotation.x = Math.PI / 2; solid = [0.8 * s, 3.5 * s]; }
  g.rotation.y = rnd() * Math.PI * 2;
  return { g: g, solid: solid };
}
function propKinds(map) {
  return { city: ['building'], forest: ['tree', 'tree', 'pine', 'rock'], desert: ['cactus', 'rock', 'rock'], snow: ['pine', 'pine', 'snowman', 'rock'], moon: ['crystal', 'rock', 'rock'],
    castle: ['tower', 'rock', 'tree'], beach: ['palm', 'palm', 'rock'], lava: ['lavarock', 'rock'], candy: ['lollipop', 'gumdrop', 'gumdrop'] }[map];
}
// a ground with soft color patches, plus water/lava sheets where the map has them
function makeGround(c, size, cx, cz) {
  var THREE = c.THREE, seg = c.lowGeo ? 26 : 60, geo = new THREE.PlaneGeometry(size, size, seg, seg); geo.rotateX(-Math.PI / 2);
  var col = [], a = new THREE.Color(c.PAL.ground), b = new THREE.Color(c.PAL.g2), t = new THREE.Color(), pos = geo.attributes.position;
  for (var i = 0; i < pos.count; i++) { var x = pos.getX(i), z = pos.getZ(i), n = (Math.sin(x * 0.07) + Math.sin(z * 0.09 + 1.3) + Math.sin((x + z) * 0.031)) / 3; t.copy(a).lerp(b, n * 0.5 + 0.5); col.push(t.r, t.g, t.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  var m = c.NEON ? new THREE.MeshStandardMaterial({ color: '#06040e', roughness: 0.6 }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  var g = new THREE.Mesh(geo, m); g.position.set(cx || 0, 0, cz || 0); g.receiveShadow = true; c.scene.add(g);
  // grid and roads hang on the ground, so they go away with it on the next level (and can be merged into a few pieces)
  if (c.NEON) { var grid = new THREE.GridHelper(size, size / 4, '#ff2bd6', '#5a1a8a'); grid.position.set(0, 0.02, 0); g.add(grid); }
  if (c.R.map === 'city' && !c.NEON) { // roads
    var rm = c.mat('#3d4049'), lm = c.mat('#f5f5f5');
    for (var r = -size / 2 + 20; r < size / 2; r += 40) { c.mesh(c.BOX, rm, r, 0.03, 0, 8, 0.05, size, g).castShadow = false; c.mesh(c.BOX, rm, 0, 0.035, r, size, 0.05, 8, g).castShadow = false;
      for (var d = -size / 2; d < size / 2; d += 6) { c.mesh(c.BOX, lm, r, 0.07, d, 0.3, 0.02, 2.5, g).castShadow = false; } }
  }
  return g;
}

var MODES = {};
// ================================================================ BLASTER: walk, aim, pop enemies, waves, boss
MODES.blaster = function (c) { return heroMode(c, 'blaster'); };
MODES.obby = function (c) { return heroMode(c, 'obby'); };

function heroMode(c, kind) {
  var THREE = c.THREE, G = c.G, R = c.R, L = c.L, K = c.K, scene = c.scene, cam = c.cam;
  var BL = kind === 'blaster', ESC = BL && R.goal === 'escape', SOC = BL && (R.goal === 'soccer' || R.goal === 'basketball'), BB = BL && R.goal === 'basketball', TRIAL = !BL && R.goal === 'trial', ADV = !BL && R.goal === 'adventure', WALL = BL && R.goal === 'wall', core = null, walls = [], bricks = 0, starsGot = 0, starsAll = 0, gemOct = null, trialCD = 0, trialPar = 0, trialBest = c.store ? 0 : 0, armed = SOC ? false : BL ? (!ESC || R.armed || R.weapons.length > 1 || R.weapons[0] !== 'blaster') : (R.armed || ADV);
  var maze = null, keysGot = 0, keysAll = 0, escT = 0, escSpawnT = 0;
  var M = { view: BL ? R.view : 'third', shiftLock: true, player: null };
  var objs = [], enemies = [], bullets = [], ebullets = [], pickups = [], bots = [], timers = [], extraPicks = [];
  var P = null, yaw = 0, pitch = 0.25, camD = 7.5, wave = 0, waveLeft = 0, waveTimer = 0, between = 0, bossE = null, level = 1, lives = R.lives;
  var course = null, deaths = 0, coins = 0, runT = 0, ghostRec = [], ghostRun = null, ghostM = null, ghostT = 0;
  var hudHp = c.el('div', 'ze-bar', '<i style="width:100%"></i>'), hudRow = c.el('div', 'ze-row'), hudW = c.el('div', 'ze-row');
  c.hud.append(hudHp, hudRow, hudW); if (SOC) { hudHp.style.display = 'none'; hudW.style.display = 'none'; }
  var cross = c.el('div', 'ze-cross'); if (armed) c.ui.appendChild(cross); cross.style.display = 'none';
  var mapC = c.el('canvas', 'ze-map'); mapC.width = mapC.height = 150; if (BL) c.ui.appendChild(mapC); var mctx = mapC.getContext('2d');
  var hint = c.el('div', 'ze-hint'); c.ui.appendChild(hint); hint.style.display = 'none';
  if (BL && R.view === 'first') hint.textContent = L.clickLock;
  var arena = [0, 50, 70, 95][R.size] || 70; // half size of the blaster arena (recipe size 1 to 3)
  var grav = 30 * R.gravity;
  function track(o) { objs.push(o); return o; }
  // touch buttons
  if (c.touch) { c.touchBtn('jump', '⤒', 24, 30, 84); if (armed) { c.touchBtn('fire', '🔫', 120, 40, 92); c.touchBtn('swap', '🔁', 30, 130, 62); } if (SOC) c.touchBtn('fire', BB ? '🏀' : '⚽', 120, 40, 92); if (WALL) c.touchBtn('build', '🧱', 30, 220, 62); }

  // ---------- the world ----------
  // static scenery → one mesh per material (hundreds of draw calls become a few dozen). Things that move or change are left alone.
  function mergeStatic(from) {
    if (c.NEON) return 0; var groups = {}, kill = [], list = objs.slice(from);
    list.forEach(function (root) { if (root.userData.noMerge) return; root.updateMatrixWorld(true); root.traverse(function (o) {
      if (!o.isMesh || o.isInstancedMesh || !o.visible || o.userData.noMerge) return; var m = o.material; if (!m || Array.isArray(m) || m.map || m.vertexColors || m.transparent || !o.geometry.attributes.normal) return;
      for (var pp = o.parent; pp; pp = pp.parent) if (!pp.visible || pp.userData.noMerge) return;
      var g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
      var cx = Math.floor(o.matrixWorld.elements[12] / 36), cz = Math.floor(o.matrixWorld.elements[14] / 36); // chunks, so the camera and the shadow light can still skip far parts
      var k = m.uuid + (o.castShadow ? 's' : '') + cx + ',' + cz; (groups[k] = groups[k] || { m: m, cs: o.castShadow, gs: [] }).gs.push(g); kill.push(o); }); });
    if (kill.length < 24) return 0;
    kill.forEach(function (o) { if (o.parent) o.parent.remove(o); });
    var n = 0; for (var k in groups) { var gr = groups[k], tot = 0; gr.gs.forEach(function (g) { tot += g.attributes.position.count; });
      var pos = new Float32Array(tot * 3), nor = new Float32Array(tot * 3), off = 0; gr.gs.forEach(function (g) { pos.set(g.attributes.position.array, off * 3); nor.set(g.attributes.normal.array, off * 3); off += g.attributes.position.count; g.dispose(); });
      var geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.computeBoundingSphere(); geo.computeBoundingBox();
      var mm = new THREE.Mesh(geo, gr.m); mm.castShadow = gr.cs; mm.receiveShadow = true; scene.add(mm); track(mm); n++; }
    return kill.length;
  }
  // far scenery on Low/Medium: no shadows from it (they'd be off-screen anyway), and a third fewer of them
  function farLite(g) { if (c.lowGeo) g.traverse(function (o) { if (o.isMesh) o.castShadow = false; }); return g; }
  function buildArena() {
    extraPicks = []; var mergeFrom = objs.length;
    var rnd = c.rng(level * 977 + R.map.length * 31 + (R.seed || 0));
    track(makeGround(c, arena * 2 + 120, 0, 0));
    // walls around the edge (low and friendly), and cover blocks
    var wm = c.mat(c.PAL.props[0]);
    [[0, -arena, arena * 2, 1], [0, arena, arena * 2, 1], [-arena, 0, 1, arena * 2], [arena, 0, 1, arena * 2]].forEach(function (w) { var m = c.mesh(c.BOX, wm, w[0], 1.5, w[1], w[2] + 2, 3, w[3] + 2); track(m); c.addSolid(m); });
    var kinds = propKinds(R.map);
    if (SOC) { for (var i1 = 0; i1 < 36; i1++) { var a1 = i1 / 36 * Math.PI * 2, d1 = arena * 1.25 + 14 + rnd() * 24; if (c.lowGeo && i1 % 2) continue; farLite(track(modelProp(c, R.map === 'city' ? 'building' : kinds[(rnd() * kinds.length) | 0], Math.cos(a1) * d1, Math.sin(a1) * d1, 1.4 + rnd(), rnd).g)); } mergeStatic(mergeFrom); var fieldFrom = objs.length; buildField(); if (!BB) mergeStatic(fieldFrom); return; }
    if (ESC) { for (var i0 = 0; i0 < 30; i0++) { var a0 = i0 / 30 * Math.PI * 2, d0 = arena + 8 + rnd() * 30; track(modelProp(c, R.map === 'city' ? 'building' : kinds[(rnd() * kinds.length) | 0], Math.cos(a0) * d0, Math.sin(a0) * d0, 1.4 + rnd(), rnd).g); } buildMaze(rnd); return; }
    // big things around the outside
    for (var i = 0; i < 46; i++) { var a = i / 46 * Math.PI * 2, d = arena + 8 + rnd() * 30, kk = kinds[(rnd() * kinds.length) | 0], sc0 = 1.4 + rnd(); if (c.lowGeo && i % 3 === 2) continue; var p = modelProp(c, R.map === 'city' ? 'building' : kk, Math.cos(a) * d, Math.sin(a) * d, sc0, rnd); track(p.g); farLite(p.g); }
    // cover inside
    var n = 18 + level * 2;
    for (var j = 0; j < n; j++) {
      var x = (rnd() - 0.5) * arena * 1.7, z = (rnd() - 0.5) * arena * 1.7; if (Math.hypot(x, z) < 12) continue;
      if (rnd() < 0.45) { var w = 3 + rnd() * 6, h = 1.2 + rnd() * 3, d2 = 1.5 + rnd() * 2, bx = c.mesh(c.BOX, c.mat(c.PAL.props[(rnd() * c.PAL.props.length) | 0]), x, h / 2, z, w, h, d2); bx.rotation.y = rnd() < 0.5 ? 0 : Math.PI / 2; track(bx); c.addSolid(bx);
        if (rnd() < 0.4) { var top = c.mesh(c.BOX, c.mat(c.PAL.props[0]), x, h + 1.5, z, 2.5, 0.4, 2.5); track(top); } }
      else { var k = R.map === 'city' ? 'lamp' : kinds[(rnd() * kinds.length) | 0]; if (k === 'building') k = 'lamp'; var pr = modelProp(c, k, x, z, 0.9 + rnd() * 0.6, rnd); track(pr.g);
        if (pr.solid) { var hb = new THREE.Mesh(c.BOX); hb.visible = false; hb.position.set(x, pr.solid[1] / 2, z); hb.scale.set(pr.solid[0] * 2, pr.solid[1], pr.solid[0] * 2); scene.add(hb); track(hb); c.addSolid(hb); } }
    }
    // jump platforms for fun
    for (var q = 0; q < 6; q++) { var px = (rnd() - 0.5) * arena * 1.4, pz = (rnd() - 0.5) * arena * 1.4; if (Math.hypot(px, pz) < 14) continue;
      for (var s = 0; s < 3; s++) { var st = c.mesh(c.BOX, c.mat(c.PAL.props[1 % c.PAL.props.length]), px + s * 3, 0.8 + s * 1.4, pz, 2.6, 0.5, 2.6); track(st); c.addSolid(st); } }
    if (WALL) makeCore();
    // extras from the recipe ("add 5 trees", "put 3 hearts")
    var ex = R.extras || {};
    for (var ek in ex) for (var ei = 0, tries = 0; ei < ex[ek] && tries < 200; tries++) {
      var ex_ = (rnd() - 0.5) * arena * 1.6, ez = (rnd() - 0.5) * arena * 1.6; if (Math.hypot(ex_, ez) < 10) continue; ei++;
      if (ek === 'heart' || ek === 'shield' || ek === 'fast' || ek === 'dbl') { extraPicks.push([ek, ex_, ez]); continue; }
      var xp = modelProp(c, ek, ex_, ez, 1 + rnd() * 0.4, rnd); track(xp.g);
      if (xp.solid) { var xb = new THREE.Mesh(c.BOX); xb.visible = false; xb.position.set(ex_, xp.solid[1] / 2, ez); xb.scale.set(xp.solid[0] * 2, xp.solid[1], xp.solid[0] * 2); scene.add(xb); track(xb); c.addSolid(xb); }
    }
    mergeStatic(mergeFrom);
    extraPicks.forEach(function (q) { var pk = dropPickup({ x: q[1], z: q[2] }, q[0]); pk.life = Infinity; });
    if (R.map === 'lava' || R.map === 'beach') { var liq = c.mesh(c.BOX, c.liquidMat(R.map === 'lava' ? 'lava' : 'water', arena * 2 + 400), 0, -0.2, 0, arena * 2 + 400, 0.2, arena * 2 + 400); liq.position.y = -0.25; track(liq); }
  }

  // obby: a course of platforms
  function buildCourse() {
    var rnd = c.rng(level * 7919 + 13 + (R.seed || 0)), segs = Math.round((16 + level * 8 + (R.difficulty - 1) * 4) * [0, 0.6, 1, 1.5][R.size]), z = 0, x = 0, y = 0, list = [], checks = [], coinsL = [];
    var below = c.mesh(c.BOX, ({ lava: 1, candy: 1, beach: 1, snow: 1 })[R.map] ? c.liquidMat(R.map === 'beach' ? 'water' : R.map === 'snow' ? 'ice' : R.map, 2000) : c.mat('#2b2f45', { opacity: 0.9 }), 0, -6, 0, 2000, 1, 2000); track(below);
    below.castShadow = false;
    var colors = c.PAL.props;
    var plat = function (px, py, pz, w, d, col, opt) { var m = c.mesh(c.BOX, c.mat(col || colors[list.length % colors.length]), px, py - 0.4, pz, w, 0.8, d); track(m); var s = c.addSolid(m, opt); s.base = new THREE.Vector3(px, py - 0.4, pz); list.push(s); return s; };
    plat(0, 0, 0, 10, 10, '#ffffff'); checks.push(new THREE.Vector3(0, 0.5, 0));
    var spawnFlag = function (p, col) { var f = new THREE.Group(); f.position.copy(p); scene.add(f); track(f); c.mesh(c.CYL, c.mat('#ffffff'), 0, 2, 0, 0.15, 4, 0.15, f); c.mesh(c.BOX, c.mat(col, { glow: 1, gi: 0.4 }), 0.8, 3.4, 0, 1.6, 1, 0.1, f); return f; };
    var themeOK = R.map, style = R.course || (TRIAL ? ['classic', 'zigzag', 'tower', 'rooftops'][(level - 1 + (R.title || '').length) % 4] : 'classic'); course.style = style;
    for (var i = 1; i <= segs; i++) {
      var hard = Math.min(1, (i / segs) * 0.6 + (level - 1) * 0.15 + (R.difficulty - 1) * 0.15);
      var gap = 3.2 + rnd() * 2.6 * (0.6 + hard), dy = (rnd() - 0.35) * 2.2, dx = (rnd() - 0.5) * 6;
      if (R.doubleJump || R.jetpack) gap += 1.5;
      z -= gap + 3; x = c.clamp(x + dx, -14, 14); y = Math.max(0, y + dy);
      if (style === 'zigzag') { x = (i % 2 ? 1 : -1) * (5 + hard * 3); z += 1.5; y = Math.max(0, y - dy * 0.5); }
      else if (style === 'tower') { var ta = i * 0.72; x = Math.cos(ta) * 11; z = -i * 2.4 + Math.sin(ta) * 11 - 11; y = i * 0.95; }
      else if (style === 'rooftops') { z -= 2; y = Math.max(0, Math.min(8, y + (rnd() - 0.5) * 2)); }
      var type = rnd(), w = 4.5 - hard * 2 + rnd(), opt = {};
      if (i % 7 === 0) { plat(x, y, z, 8, 8, '#8ee05a'); var cp = new THREE.Vector3(x, y + 0.5, z); checks.push(cp); spawnFlag(new THREE.Vector3(x + 2.5, y, z), '#3fc6d9').userData.check = checks.length - 1; continue; }
      if (type < 0.18 && i > 2) { var s1 = plat(x, y, z, w, w, '#ffd84d', { move: 'x', amp: 4 + hard * 4, sp: 1 + hard, ph: rnd() * 6 }); }
      else if (type < 0.3 && i > 3) { plat(x, y, z, w, w, '#7ad3ff', { move: 'y', amp: 2 + hard * 2, sp: 1 + hard, ph: rnd() * 6 }); }
      else if (type < 0.42 && i > 3) { plat(x, y, z, w + 1, w + 1, '#ff8fab', { fall: true }); }
      else if (type < 0.52 && i > 4) { plat(x, y, z, w + 2, w + 2, colors[i % colors.length]); var bar = c.mesh(c.BOX, c.mat('#e63946'), x, y + 1, z, w + 4, 0.6, 0.6); track(bar); bar.userData.spin = 1 + hard * 1.5; bar.userData.r = (w + 4) / 2; bar.userData.ph = rnd() * 6; course.spinners.push(bar); }
      else if (type < 0.6 && i > 2) { plat(x, y, z, w, w, '#b28bff', { bounce: 22 + hard * 6 }); }
      else if (type < 0.7 && i > 5) { plat(x, y, z, 1.4, 9, colors[i % colors.length]); z -= 3; }
      else if (style === 'rooftops') { plat(x, y, z, 6, 9, colors[i % colors.length]); var bld = c.mesh(c.BOX, c.mat(['#6d7a8c', '#8a96a8', '#5b6677'][i % 3]), x, y - 0.8 - 7, z, 5.6, 14, 8.6); track(bld); bld.castShadow = false; }
      else plat(x, y, z, w + 1, w + 1);
      if (ADV) { if (!gemOct) gemOct = new THREE.OctahedronGeometry(0.55); var gm = new THREE.Mesh(gemOct, c.mat(['#7ad3ff', '#ff6fae', '#8ee05a'][i % 3], { glow: 1, gi: 0.5, metal: 0.3, rough: 0.2 })); gm.position.set(x, y + 1.6, z); gm.scale.y = 1.4; scene.add(gm); track(gm); gm.userData.gem = 1; coinsL.push(gm);
        if (i % 6 === 3 && course.stars.length < 3) { var sx = x + (x > 0 ? -1 : 1) * (8.5 + rnd() * 2), sy = y + 1.2 + rnd(); plat(sx, sy, z, 3.2, 3.2, '#ffffff', {}).mesh.material = c.mat('#e8f4ff', { opacity: 0.45, glow: 1, gi: 0.15 }); var st0 = emojiSprite(THREE, '⭐', 1.7); st0.position.set(sx, sy + 1.7, z); scene.add(st0); track(st0); st0.userData.y0 = sy + 1.7; course.stars.push(st0); } }
      else if (rnd() < [0, 0.3, 0.55, 0.9][R.coins == null ? 2 : R.coins]) { var cn = c.mesh(c.CYL, c.mat('#ffd84d', { glow: 1, gi: 0.5, metal: 0.6, rough: 0.3 }), x, y + 1.6, z, 0.9, 0.15, 0.9); cn.rotation.x = Math.PI / 2; track(cn); coinsL.push(cn); }
      if (R.enemyCount > 0 && i > 3 && rnd() < 0.18 * R.enemyCount && w > 3.5) course.patrol.push({ x: x, y: y, z: z, w: w });
    }
    course.flag = spawnFlag; starsAll += course.stars.length;
    if (ADV && R.boss !== false && level >= Math.max(1, R.levels)) { // the boss arena: a big round-ish stage with a few pillars; the finish flag shows up when the boss pops
      z -= 9; plat(x, y, z, 8, 8, '#8ee05a'); checks.push(new THREE.Vector3(x, y + 0.5, z)); spawnFlag(new THREE.Vector3(x + 2.5, y, z), '#3fc6d9');
      z -= 22; plat(x, y, z, 30, 30, '#5b4b8a'); var rim = c.mat('#ffd84d', { glow: 1, gi: 0.3 });
      [[0, -15.2, 30, 0.5], [-15.2, 0, 0.5, 30], [15.2, 0, 0.5, 30]].forEach(function (w) { var wm2 = c.mesh(c.BOX, rim, x + w[0], y + 0.5, z + w[1], w[2], 1, w[3]); track(wm2); c.addSolid(wm2); });
      [[-7, -6], [7, -6], [-7, 6], [7, 6]].forEach(function (q) { var pl = c.mesh(c.BOX, c.mat('#8a7bc4'), x + q[0], y + 1.6, z + q[1], 2, 3.2, 2); track(pl); c.addSolid(pl); });
      var sk = emojiSprite(THREE, '👑', 4); sk.position.set(x, y + 9, z - 10); scene.add(sk); track(sk);
      course.arena = { x: x, y: y, z: z, r: 14 }; course.finish = new THREE.Vector3(0, -999, 0); course.finAt = new THREE.Vector3(x, y + 0.5, z - 9); trialPar += segs + 30;
    } else { z -= 9; plat(x, y, z, 12, 12, '#ffd84d'); var fin = spawnFlag(new THREE.Vector3(x, y, z), '#ff4d6d'); course.finish = new THREE.Vector3(x, y + 0.5, z); trialPar += segs * (1.05 - (R.difficulty - 2) * 0.08) + 4;
    var arch = new THREE.Group(); arch.position.set(x, y, z - 3); scene.add(arch); track(arch);
    c.mesh(c.BOX, c.mat('#ffffff'), -4, 3, 0, 0.8, 6, 0.8, arch); c.mesh(c.BOX, c.mat('#ffffff'), 4, 3, 0, 0.8, 6, 0.8, arch);
    for (var ch = 0; ch < 8; ch++) c.mesh(c.BOX, c.mat(ch % 2 ? '#1d1b26' : '#ffffff'), -3.5 + ch, 6.2, 0, 1, 0.8, 0.8, arch); }
    course.plats = list; course.checks = checks; course.coins = coinsL;
    // scenery far away
    var kinds = propKinds(R.map);
    for (var k = 0; k < 40; k++) { var pr = modelProp(c, R.map === 'city' ? 'building' : kinds[(rnd() * kinds.length) | 0], (rnd() < 0.5 ? -1 : 1) * (30 + rnd() * 40), z * rnd(), 1.5 + rnd() * 1.5, rnd); pr.g.position.y = -6; track(pr.g); }
  }

  // ---------- player ----------
  function makePlayer() {
    var look = (G.chosenLook && G.chosenLook()) || window.ZANY_AVATAR || (window.ZanyAvatar && window.ZanyAvatar.local && window.ZanyAvatar.local());
    var g;
    if (window.ZanyAvatar) g = window.ZanyAvatar.build(THREE, look); else { g = new THREE.Group(); c.mesh(c.BOX, c.mat(R.color), 0, 1.1, 0, 0.9, 2.2, 0.6, g); }
    var holder = new THREE.Group(); holder.add(g); scene.add(holder); track(holder);
    if (armed) { var gun = new THREE.Group(); var hand = g.getObjectByName('armR') || g; hand.add(gun); gun.position.set(0, -0.75, 0.25);
      c.mesh(c.BOX, c.mat('#2a2d3a'), 0, 0, 0.15, 0.22, 0.26, 0.7, gun); c.mesh(c.BOX, c.mat(R.color, { glow: 1, gi: 0.6 }), 0, 0.06, 0.52, 0.14, 0.14, 0.12, gun); c.mesh(c.BOX, c.mat(R.color), 0, -0.2, 0.0, 0.16, 0.3, 0.18, gun);
      holder.userData.gun = gun;
      if (R.weapons.indexOf('sword') >= 0) { var sw = new THREE.Group(); hand.add(sw); sw.position.set(0, -0.8, 0.2); sw.rotation.x = Math.PI / 2;
        c.mesh(c.BOX, c.mat('#5a3b22'), 0, 0, 0, 0.12, 0.34, 0.12, sw); c.mesh(c.BOX, c.mat('#ffd84d', { metal: 0.6, rough: 0.3 }), 0, 0.2, 0, 0.5, 0.08, 0.14, sw);
        c.mesh(c.BOX, c.mat('#dfe6f2', { metal: 0.8, rough: 0.15, glow: R.look === 'neon' ? 1 : 0 }), 0, 0.95, 0, 0.14, 1.3, 0.05, sw); sw.visible = false; holder.userData.sword = sw; } }
    return { mesh: holder, body: g, pos: new THREE.Vector3(0, 0.1, 0), vel: new THREE.Vector3(), onGround: false, jumps: 0, hp: 100, maxHp: 100, r: 0.55, h: 2.2,
      inv: 0, weapon: R.weapons[0] === 'sword' ? 'sword' : 'blaster', ammo: R.weapons.indexOf('sword') >= 0 ? { sword: Infinity } : {}, cool: 0, shield: 0, fast: 0, dbl: 0, fuel: 1, walkT: 0, plat: null, lastSafe: new THREE.Vector3(), alive: true, fireHeld: false };
  }

  // ---------- collision: a standing capsule (as a box) against the solid boxes ----------
  var tmpB = new THREE.Box3();
  function collide(o, prevY) {
    o.onGround = false; o.plat = null;
    for (var i = 0; i < c.solids.length; i++) {
      var s = c.solids[i], b = s.box; if (s.off) continue;
      if (o.pos.x + o.r <= b.min.x || o.pos.x - o.r >= b.max.x || o.pos.z + o.r <= b.min.z || o.pos.z - o.r >= b.max.z) continue;
      if (o.pos.y >= b.max.y || o.pos.y + o.h <= b.min.y) continue;
      // landing on top
      if (prevY >= b.max.y - 0.35 && o.vel.y <= 0.5) { o.pos.y = b.max.y; if (o.vel.y < -12) c.AU.play('land'); o.vel.y = 0; o.onGround = true; o.plat = s; continue; }
      // head bump
      if (prevY + o.h <= b.min.y + 0.3 && o.vel.y > 0) { o.pos.y = b.min.y - o.h; o.vel.y = 0; continue; }
      // push out sideways (smallest way)
      var px1 = b.max.x - (o.pos.x - o.r), px2 = (o.pos.x + o.r) - b.min.x, pz1 = b.max.z - (o.pos.z - o.r), pz2 = (o.pos.z + o.r) - b.min.z;
      var mn = Math.min(px1, px2, pz1, pz2);
      if (b.max.y - o.pos.y < 0.6 && o.vel.y <= 0) { o.pos.y = b.max.y; o.onGround = true; o.plat = s; continue; } // little step up
      if (mn === px1) o.pos.x += px1; else if (mn === px2) o.pos.x -= px2; else if (mn === pz1) o.pos.z += pz1; else o.pos.z -= pz2;
    }
    if (o.pos.y <= 0 && kind === 'blaster') { o.pos.y = 0; if (o.vel.y < 0) o.vel.y = 0; o.onGround = true; }
  }

  // ---------- enemies ----------
  var EN = R.enemy;
  function spawnEnemy(opt) {
    opt = opt || {}; var boss = !!opt.boss, a = Math.random() * Math.PI * 2, d = 30 + Math.random() * 25;
    var pos = opt.pos ? opt.pos.clone() : new THREE.Vector3(c.clamp(P.pos.x + Math.cos(a) * d, -arena + 3, arena - 3), 0, c.clamp(P.pos.z + Math.sin(a) * d, -arena + 3, arena - 3));
    var ty = opt.type && ENEMIES.indexOf(opt.type) >= 0 && opt.type !== 'mix' ? opt.type : EN === 'mix' ? (boss ? MIXEN[level % MIXEN.length] : MIXEN[(Math.random() * MIXEN.length) | 0]) : EN;
    var lvlM = 1 + (level - 1) * 0.25 + (R.difficulty - 2) * 0.2, sc = boss ? 3.2 * [0, 0.7, 1, 1.5][R.bossSize || 2] : opt.big ? 1.5 : ty === 'yeti' ? 1.2 : ty === 'bee' ? 0.8 : 1;
    var ME = R.myEnemy && R.myEnemy.base === ty ? R.myEnemy : null; if (ME) sc *= ME.size;
    var m = modelEnemy(c, ty, sc, boss); if (ME && ME.color) tintEnemy(THREE, m, ME.color); m.position.copy(pos); scene.add(m);
    var ranged = ty === 'bots' || ty === 'alien' || (R.enemyIQ >= 2 && Math.random() < 0.3) || ty === 'skeleton' && Math.random() < 0.5;
    var e = { mesh: m, pos: pos, vel: new THREE.Vector3(), hp: (boss ? (1400 + level * 400) * [0, 0.8, 1, 1.4][R.bossSize || 2] : opt.big ? 160 : ty === 'yeti' ? 110 : ty === 'bee' ? 35 : 60) * lvlM, type: ty, maxHp: 0, r: 0.7 * sc, h: 2.4 * sc, boss: boss, ranged: ranged && !boss,
      spd: (boss ? 4.2 : opt.big ? 3.6 : ty === 'zombie' ? 3.4 : ty === 'slime' || ty === 'pumpkin' ? 4 : ty === 'spider' ? 6.2 : ty === 'ghost' ? 4.6 : ty === 'ninja' ? 7.2 : ty === 'bee' ? 6 : ty === 'yeti' ? 3.8 : 5) * (0.85 + Math.random() * 0.3) * (0.8 + R.difficulty * 0.12),
      dmg: (boss ? 26 : opt.big ? 18 : 10) * (0.7 + R.difficulty * 0.18), cool: 1 + Math.random(), t: Math.random() * 10, flank: (Math.random() - 0.5) * 2.4, frozen: 0, flash: 0, jump: 0, phase: 0, atkT: 3,
      fly: ty === 'ghost' || ty === 'bee', onGround: true, dodge: 0, plat: null, patrol: opt.patrol || null };
    if (ME) { e.hp *= ME.hp; e.spd *= ME.speed; if (ME.fly) e.fly = true; if (ME.shoot && !boss) e.ranged = true; else if (!ME.shoot && ty !== 'bots') e.ranged = false; e.hopper = !!ME.jump; e.myName = ME.name; }
    e.maxHp = e.hp; e.sc = sc; e.pop = 0; if (ESC) { e.spd *= 0.6; e.ranged = false; } enemies.push(e);
    if (boss) { bossE = e; c.bossUI.style.display = 'block'; c.bossUI.querySelector('.ze-bname').textContent = '👑 ' + L.boss + ' ' + bossName(ty); c.AU.play('boss'); c.shake(1.2); c.say('👑 ' + L.boss + '!', bossName(ty)); G.emit('boss', e); }
    G.emit('spawn', e);
    return e;
  }
  // @api game.spawnEnemy({ x, z, type, boss, big }) | Add an enemy. type can be robot, zombie, alien, slime, ghost, skeleton, dino, spider, pumpkin, bee, ninja or yeti. Gives back the enemy (change e.hp, e.spd). | game.on('wave', () => { game.spawnEnemy({ x: 0, z: -20, type: 'pumpkin', big: true }); });
  G.spawnEnemy = function (o) { if (o && o.x != null && !o.pos) o = Object.assign({}, o, { pos: new THREE.Vector3(+o.x || 0, 0, +o.z || 0) }); return spawnEnemy(o); };
  function bossName(ty) { ty = ty || (EN === 'mix' ? MIXEN[level % MIXEN.length] : EN); if (R.myEnemy && R.myEnemy.name && R.myEnemy.base === ty) return (K ? '킹 ' : 'King ') + R.myEnemy.name; return K ? { robot: '메가 로봇', zombie: '좀비 킹', alien: '외계 대장', slime: '킹 슬라임', ghost: '유령 왕', skeleton: '해골 기사', dino: '티라노 대장', spider: '여왕 거미', bots: '레드 대장', pumpkin: '호박 대왕', bee: '여왕벌', ninja: '그림자 닌자', yeti: '설인 대장' }[ty] : { robot: 'Mega Bot', zombie: 'Zombie King', alien: 'Alien Captain', slime: 'King Slime', ghost: 'Ghost King', skeleton: 'Bone Knight', dino: 'Rex Boss', spider: 'Spider Queen', bots: 'Red Captain', pumpkin: 'Pumpkin King', bee: 'Queen Bee', ninja: 'Shadow Ninja', yeti: 'Yeti Chief' }[ty]; }
  function hurtEnemy(e, dmg, from, wpn) {
    if (e.dead) return; var dbl = P.dbl > 0 ? 2 : 1; dmg *= dbl * (P.dmgUp || 1);
    if (e.arena) { if (e.st === 'stun') { dmg *= 2.5; if (Math.random() < 0.3) c.dmgText({ x: e.pos.x, y: e.pos.y + e.h + 1.2, z: e.pos.z }, K ? '약점!' : 'WEAK SPOT!', '#ffd84d'); } else dmg *= 0.3; } e.hp -= dmg; e.flash = 0.12; e.pop = 1;
    c.dmgText({ x: e.pos.x, y: e.pos.y + e.h + 0.3, z: e.pos.z }, Math.round(dmg), dbl > 1 ? '#ff6fae' : e.boss ? '#ffd84d' : '#ffffff');
    cross.classList.add('hit'); setTimeout(function () { cross.classList.remove('hit'); }, 90);
    if (from) { var kb = from.clone().normalize().multiplyScalar(e.boss ? 0.3 : 3); e.vel.x += kb.x; e.vel.z += kb.z; }
    if (wpn && wpn.freeze) e.frozen = 2.5;
    c.AU.play('hit');
    if (e.hp <= 0) killEnemy(e);
  }
  var combo = 0, lastKillT = -9;
  function killEnemy(e) {
    e.dead = true; scene.remove(e.mesh); G.kills++; var pts = e.boss ? 1000 : e.maxHp > 100 ? 50 : 10; G.score += pts * level;
    // quick kills make a combo with bonus points
    combo = G.t - lastKillT < 2.5 && G.t >= lastKillT ? combo + 1 : 1; lastKillT = G.t;
    if (combo >= 3) { G.score += combo * 5 * level; c.dmgText({ x: e.pos.x, y: e.pos.y + e.h + 1.4, z: e.pos.z }, '🔥 x' + combo, '#ffb000'); if (combo % 5 === 0) { c.AU.play('power'); c.feedMsg('🔥 ' + (K ? '콤보 ' : 'Combo ') + combo + '!'); } }
    var col = { robot: ['#9aa3b5', '#ff4d6d', '#ffd84d'], zombie: ['#7bc96f', '#5b7fbf'], alien: ['#b28bff', '#6c63ff', '#ffd84d'], slime: ['#8ee05a', '#c6ff9a'], ghost: ['#ffffff', '#cfe0ff'], skeleton: ['#f1ecdf', '#cfc8b6'], dino: ['#3fa34d', '#ff6a00'], spider: ['#3a3f4b', '#ff4d6d'], bots: ['#e63946', '#ffd84d'], pumpkin: ['#ff8a1f', '#ffe14d', '#3f8f3a'], bee: ['#ffcf26', '#1d1b26'], ninja: ['#2a2d3a', '#ff4d6d'], yeti: ['#f4f8ff', '#8fb7e0'] }[e.type] || ['#9aa3b5'];
    c.burst({ x: e.pos.x, y: e.pos.y + e.h * 0.5, z: e.pos.z }, col.concat(['#ffd84d', '#ffffff']), e.boss ? 160 : 34, e.boss ? 26 : 13, e.boss ? 0.6 : 0.3, e.boss ? 2 : 1.1);
    c.AU.play(e.boss ? 'boom' : 'pop'); c.shake(e.boss ? 2 : 0.25); if (e.boss) c.hitStop(0.4);
    if (R.powerups && (Math.random() < 0.13 || e.boss)) dropPickup(e.pos, e.boss ? 'heart' : null);
    if (e.boss) { bossE = null; c.bossUI.style.display = 'none'; if (e.marker) e.marker.visible = false; }
    G.emit('kill', e);
  }
  // the adventure boss: walk, crouch, leap at you, land with a shockwave (jump over it), then sit dizzy 💫 with its weak spot glowing
  function arenaBoss(e, dt) {
    var ar = course.arena, hpF = e.hp / e.maxHp, ph = hpF > 0.66 ? 1 : hpF > 0.33 ? 2 : 3;
    if (ph !== e.ph2) { e.ph2 = ph; c.say('👑 ' + (K ? '보스가 화났어요!' : 'The boss is getting angry!'), (K ? '페이즈 ' : 'Phase ') + ph + ' / 3', 1.6); c.AU.play('boss'); c.shake(0.8); if (ph === 3) tintEnemy(THREE, e.mesh, '#ff4d6d'); }
    var tx = P.pos.x - e.pos.x, tz = P.pos.z - e.pos.z, dist = Math.hypot(tx, tz) || 1, prevY = e.pos.y; e.stT -= dt;
    if (e.st === 'walk') { var sp = e.spd * (0.45 + ph * 0.12); e.vel.x = c.damp(e.vel.x, tx / dist * sp, 5, dt); e.vel.z = c.damp(e.vel.z, tz / dist * sp, 5, dt);
      e.cool -= dt; if (dist < e.r + 1.4 && e.cool <= 0 && Math.abs(P.pos.y - e.pos.y) < 2.5) { e.cool = 1; hurtPlayer(e.dmg * 0.7, new THREE.Vector3(tx / dist, 0, tz / dist)); }
      if (e.stT <= 0) { e.st = 'crouch'; e.stT = ph === 3 ? 0.45 : 0.7; e.vel.x = e.vel.z = 0; e.land = new THREE.Vector3(P.pos.x, ar.y, P.pos.z); e.marker.visible = true; e.marker.position.set(e.land.x, ar.y + 0.06, e.land.z); e.marker.scale.set(1, 1, 1); c.AU.play('beep'); } }
    else if (e.st === 'crouch') { var k = 1 - Math.max(0, e.stT) / 0.7; e.mesh.scale.set(e.sc * (1 + k * 0.15), e.sc * (1 - k * 0.25), e.sc * (1 + k * 0.15)); var rr0 = 6 + ph; e.marker.scale.set(rr0 * 2 * Math.min(1, k + 0.3), 1, rr0 * 2 * Math.min(1, k + 0.3));
      if (e.stT <= 0) { var T = ph === 3 ? 0.8 : 1.05; e.vel.set((e.land.x - e.pos.x) / T, grav * T / 2, (e.land.z - e.pos.z) / T); e.pos.y += 0.3; e.onGround = false; e.st = 'jump'; e.mesh.scale.setScalar(e.sc); c.AU.play('jump'); } }
    else if (e.st === 'jump') { e.vel.y -= grav * dt;
      if (e.onGround && e.vel.y <= 0) { e.st = 'stun'; e.stT = ph === 3 ? 1.4 : 2.2; e.marker.visible = false; e.vel.set(0, 0, 0); c.AU.play('boom'); c.shake(1.3); var rr = 6 + ph;
        c.burst({ x: e.pos.x, y: ar.y + 0.4, z: e.pos.z }, ['#ffffff', '#ff4d6d', '#ffd84d'], 60, 16, 0.3, 0.8);
        var ring = c.mesh(c.CYL, c.mat('#ffffff', { glow: 1, gi: 0.8, opacity: 0.6 }), e.pos.x, ar.y + 0.15, e.pos.z, 1, 0.12, 1); ring.castShadow = false; scene.add(ring); var rt = 0; timers.push({ t: 0.02, f: function grow() { rt += 0.03; ring.scale.set(rr * 2 * rt / 0.4, 1, rr * 2 * rt / 0.4); ring.material = c.mat('#ffffff', { glow: 1, gi: 0.8, opacity: Math.max(0, 0.6 - rt) }); if (rt < 0.45) timers.push({ t: 0.03, f: grow }); else scene.remove(ring); } });
        if (P.alive && P.onGround && Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z) < rr && Math.abs(P.pos.y - ar.y) < 1.5) { hurtPlayer(e.dmg, new THREE.Vector3(tx / dist, 0, tz / dist)); P.vel.y = 9; }
        else if (P.alive && !P.onGround && Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z) < rr + 2) c.feedMsg('🦘 ' + (K ? '피했다!' : 'Dodged!'));
        if (ph === 3) for (var a = 0; a < 14; a++) { var an = a / 14 * Math.PI * 2; enemyShot(e, new THREE.Vector3(Math.cos(an), 0, Math.sin(an)), 12); } } }
    else if (e.st === 'stun') { e.mesh.rotation.y += dt * 2; if (e.stT <= 0) { e.st = 'walk'; e.stT = [0, 2.6, 2, 1.3][ph];
        if (ph >= 2) for (var m = 0; m < ph - 1; m++) { var aa = Math.random() * Math.PI * 2; spawnEnemy({ pos: new THREE.Vector3(ar.x + Math.cos(aa) * 10, ar.y + 0.2, ar.z + Math.sin(aa) * 10) }); } } }
    e.dizzy.visible = e.st === 'stun'; e.weak.material = c.mat(e.st === 'stun' ? '#ffffff' : '#ffd84d', { glow: 1, gi: e.st === 'stun' ? 1.6 : 0.6 }); e.weak.rotation.y += dt * 4; e.weak.scale.setScalar(e.st === 'stun' ? 1.2 + Math.sin(G.t * 12) * 0.15 : 0.9);
    e.pos.x += e.vel.x * dt; e.pos.z += e.vel.z * dt; if (e.st !== 'jump') e.vel.y -= grav * dt; e.pos.y += e.vel.y * dt; collide(e, prevY);
    var ox = e.pos.x - ar.x, oz = e.pos.z - ar.z, od = Math.hypot(ox, oz); if (od > ar.r) { e.pos.x = ar.x + ox / od * ar.r; e.pos.z = ar.z + oz / od * ar.r; }
    if (e.pos.y < ar.y - 3) { e.pos.set(ar.x, ar.y + 0.5, ar.z); e.vel.set(0, 0, 0); }
    e.mesh.position.copy(e.pos); if (e.st !== 'stun') e.mesh.rotation.y = Math.atan2(tx, tz); animEnemy(e.mesh, e.t, e.st === 'walk' ? 1 : 0, e.type);
    if (e.flash > 0) e.flash -= dt;
  }
  function stepEnemies(dt) {
    var tgtList = [P].concat(bots.filter(function (b) { return b.alive; })); if (core && core.alive) tgtList.push(core);
    for (var i = enemies.length - 1; i >= 0; i--) {
      var e = enemies[i]; if (e.dead) { enemies.splice(i, 1); continue; }
      e.t += dt; if (e.flash > 0) e.flash -= dt; var slow = e.frozen > 0 ? 0.35 : 1; if (e.frozen > 0) e.frozen -= dt;
      if (e.patrol) { // obby: walk back and forth on a platform
        var pp = e.patrol; e.pos.x = pp.x + Math.sin(e.t * 1.3) * (pp.w / 2 - 0.8); e.pos.y = pp.y; e.pos.z = pp.z; e.mesh.position.copy(e.pos); e.mesh.rotation.y = Math.cos(e.t * 1.3) > 0 ? Math.PI / 2 : -Math.PI / 2; animEnemy(e.mesh, e.t, 1, e.type);
        if (P.alive && P.inv <= 0 && Math.abs(P.pos.x - e.pos.x) < 1.2 && Math.abs(P.pos.z - e.pos.z) < 1.2 && Math.abs(P.pos.y - e.pos.y) < 2) { var away = new THREE.Vector3(P.pos.x - e.pos.x, 0, P.pos.z - e.pos.z).normalize(); P.vel.x = away.x * 14; P.vel.z = away.z * 14; P.vel.y = 9; P.inv = 1; c.AU.play('hurt'); c.hurtFlash(); }
        continue;
      }
      if (e.arena) { arenaBoss(e, dt); continue; }
      // pick a target: closest of the player and the teammates
      var tg = P, bd = 1e9; for (var j = 0; j < tgtList.length; j++) { var t = tgtList[j]; if (!t.alive) continue; var dd = t.pos.distanceToSquared(e.pos); if (dd < bd) { bd = dd; tg = t; } }
      var to = new THREE.Vector3(tg.pos.x - e.pos.x, 0, tg.pos.z - e.pos.z), dist = to.length(); to.normalize();
      var want = to.clone();
      if (ESC && maze) { var ms = e.fly ? null : mazeStep(e.pos), far = e.fly ? dist > 24 && maze.alertT <= 0 : (!ms && cellOf(e.pos) !== cellOf(tg.pos) || ms && ms.steps > (maze.alertT > 0 ? 40 : 5 + R.enemyIQ * 2));
        if (far && !e.fly) { // patrol the halls: walk cell to cell, not back the way it came unless it has to
          var ck = cellOf(e.pos); if (e.pt == null || cellC(e.pt).setY(0).distanceTo(new THREE.Vector3(e.pos.x, 0, e.pos.z)) < 0.8) { var opts = nbrs(ck).filter(function (q) { return q !== e.prevC; }); if (!opts.length) opts = nbrs(ck); e.prevC = ck; e.pt = opts.length ? opts[(Math.random() * opts.length) | 0] : ck; }
          var pc = cellC(e.pt); want.set(pc.x - e.pos.x, 0, pc.z - e.pos.z).normalize().multiplyScalar(0.55); }
        else if (far) { var wa = e.t * 0.4 + e.flank * 3; want.set(Math.cos(wa), 0, Math.sin(wa)).multiplyScalar(0.45); }
        else { e.pt = null; var ms2 = R.enemyIQ >= 2 && e.flank > 0 && ms && ms.steps > 3 ? mazeStep(e.pos, maze.dist2) : null; if (ms2) want.copy(ms2.dir); else if (ms) want.copy(ms.dir); } }
      else if (R.enemyIQ >= 2 && !e.boss) { var side = new THREE.Vector3(-to.z, 0, to.x); want.addScaledVector(side, e.flank * (dist > 6 ? 1 : 0.2)).normalize(); }
      if (e.ranged) { if (dist < 12) want.multiplyScalar(-0.6); else if (dist < 20) want.set(-to.z * e.flank, 0, to.x * e.flank).normalize().multiplyScalar(0.7); }
      // smart ones dodge shots
      if (R.enemyIQ >= 3 && e.dodge <= 0) for (var b = 0; b < bullets.length; b++) { var bu = bullets[b]; if (bu.pos.distanceToSquared(e.pos) < 36) { e.dodge = 0.4; e.dodgeDir = new THREE.Vector3(-bu.vel.z, 0, bu.vel.x).normalize().multiplyScalar(Math.random() < 0.5 ? 1 : -1); break; } }
      if (e.dodge > 0) { e.dodge -= dt; if (e.dodgeDir) want.copy(e.dodgeDir).multiplyScalar(2); }
      // keep apart from each other
      for (var k2 = 0; k2 < enemies.length; k2++) { var o = enemies[k2]; if (o === e) continue; var dx = e.pos.x - o.pos.x, dz = e.pos.z - o.pos.z, d2 = dx * dx + dz * dz, rr = (e.r + o.r) * 1.6; if (d2 < rr * rr && d2 > 0.0001) { var dd2 = Math.sqrt(d2); want.x += dx / dd2 * 0.8; want.z += dz / dd2 * 0.8; } }
      // the boss has moves
      if (e.boss) {
        e.atkT -= dt;
        if (e.atkT <= 0) { e.phase = (e.phase + 1) % 3; e.atkT = 4 - R.difficulty * 0.5;
          if (e.phase === 0) { for (var r2 = 0; r2 < 16 + level * 2; r2++) { var an = r2 / (16 + level * 2) * Math.PI * 2; enemyShot(e, new THREE.Vector3(Math.cos(an), 0, Math.sin(an)), 14); } c.AU.play('boss'); }
          else if (e.phase === 1) { e.charge = 1.1; e.chargeDir = to.clone(); c.AU.play('boss'); }
          else { for (var m3 = 0; m3 < 2 + level; m3++) spawnEnemy({ pos: e.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 8, 0, (Math.random() - 0.5) * 8)) }); c.say('👑', K ? '부하들을 불렀어요!' : 'Calls for help!', 1.2); }
        }
        if (e.charge > 0) { e.charge -= dt; want.copy(e.chargeDir).multiplyScalar(3.2); }
      }
      want.y = 0; var spd = e.spd * slow * (e.boss && e.hp < e.maxHp / 2 ? 1.3 : 1);
      e.vel.x = c.damp(e.vel.x, want.x * spd, 6, dt); e.vel.z = c.damp(e.vel.z, want.z * spd, 6, dt);
      var prevY = e.pos.y; e.pos.x += e.vel.x * dt; e.pos.z += e.vel.z * dt;
      if (e.hopper && !e.fly && e.onGround && Math.random() < dt * 1.4) { e.vel.y = 9 + Math.random() * 4; e.onGround = false; }
      if (!e.fly) { e.vel.y -= grav * dt; e.pos.y += e.vel.y * dt; collide(e, prevY); if (e.onGround && R.enemyIQ >= 2 && dist < 9 && tg.pos.y > e.pos.y + 1.2 && Math.random() < 0.03) e.vel.y = 12; }
      else e.pos.y = c.damp(e.pos.y, tg.pos.y + 0.5, 2, dt);
      if (BL) { e.pos.x = c.clamp(e.pos.x, -arena + 1, arena - 1); e.pos.z = c.clamp(e.pos.z, -arena + 1, arena - 1); }
      else if (course && course.arena) { var ca = course.arena, ox = e.pos.x - ca.x, oz = e.pos.z - ca.z, od = Math.hypot(ox, oz); if (od > ca.r) { e.pos.x = ca.x + ox / od * ca.r; e.pos.z = ca.z + oz / od * ca.r; } }
      if (!BL && e.pos.y < -8) { killEnemy(e); continue; }
      if (WALL && !e.fly && walls.length) hitWalls(e, dt);
      e.mesh.position.copy(e.pos); e.mesh.rotation.y = Math.atan2(to.x, to.z);
      animEnemy(e.mesh, e.t, Math.min(1, Math.hypot(e.vel.x, e.vel.z) / 4), e.type);
      if (e.pop > 0) { e.pop = Math.max(0, e.pop - dt * 7); var pk = e.sc * (1 + e.pop * 0.12); e.mesh.scale.set(pk * (1 + e.pop * 0.08), pk * (1 - e.pop * 0.14), pk * (1 + e.pop * 0.08)); } // squash when hit
      if (e.flash > 0 || e.frozen > 0) e.mesh.traverse(function (o2) { if (o2.isMesh && o2.material.emissive) { if (!o2.userData.em) o2.userData.em = o2.material; o2.material = e.frozen > 0 ? c.mat('#9fe6ff', { glow: 1, gi: 0.6 }) : c.mat('#ffffff', { glow: 1, gi: 1 }); } });
      else e.mesh.traverse(function (o2) { if (o2.userData.em) { o2.material = o2.userData.em; delete o2.userData.em; } });
      // attack
      e.cool -= dt * slow;
      if (e.ranged && dist < 30 && e.cool <= 0) { e.cool = 1.6 - R.enemyIQ * 0.2 + Math.random(); var aim = new THREE.Vector3(tg.pos.x - e.pos.x, tg.pos.y + 1.2 - (e.pos.y + 1.6), tg.pos.z - e.pos.z).normalize(); if (R.enemyIQ >= 3) aim.add(new THREE.Vector3(tg.vel.x, 0, tg.vel.z).multiplyScalar(0.03)).normalize(); enemyShot(e, aim, 16 + R.difficulty * 3); }
      else if (!e.ranged && dist < e.r + 1.3 && Math.abs(tg.pos.y - e.pos.y) < 2.5 && e.cool <= 0) { e.cool = 1; hurtTarget(tg, e.dmg, to); if (e.mesh.userData.parts.armL) { e.mesh.userData.parts.armL.rotation.x = -2.2; e.mesh.userData.parts.armR.rotation.x = -2.2; } }
    }
    if (bossE) c.bossUI.querySelector('i').style.width = Math.max(0, bossE.hp / bossE.maxHp * 100) + '%';
  }
  function enemyShot(e, dir, spd) {
    var m = c.mesh(c.SPH, c.mat(e.type === 'bots' ? '#ff4d6d' : e.type === 'alien' ? '#8ee05a' : '#ff6a00', { glow: 1, gi: 1.2 }), e.pos.x, e.pos.y + 1.4 * (e.boss ? 2.5 : 1), e.pos.z, 0.45, 0.45, 0.45);
    m.castShadow = false; ebullets.push({ mesh: m, pos: m.position, vel: dir.clone().multiplyScalar(spd), life: 3, dmg: e.boss ? 14 : 8 * (0.7 + R.difficulty * 0.2) });
  }
  function hurtTarget(t, dmg, dir) {
    if (t === P) hurtPlayer(dmg, dir); else if (t.core) hurtCore(dmg); else if (t.alive) { t.hp -= dmg; if (t.hp <= 0) { t.alive = false; t.mesh.visible = false; t.back = 6; c.burst({ x: t.pos.x, y: t.pos.y + 1, z: t.pos.z }, ['#3fc6d9', '#ffffff'], 20, 8, 0.25, 0.8); c.feedMsg('🤖 ' + t.name + ' ' + L.downed); } }
  }
  function hurtPlayer(dmg, dir) {
    if (!P.alive || P.inv > 0) return;
    if (P.shield > 0) { c.AU.play('hit'); c.burst({ x: P.pos.x, y: P.pos.y + 1.2, z: P.pos.z }, '#7ad3ff', 8, 6, 0.15, 0.4); return; }
    P.hp -= dmg; P.inv = 0.35; c.hurtFlash(); c.AU.play('hurt'); c.shake(0.5);
    if (dir) { P.vel.x += dir.x * 7; P.vel.z += dir.z * 7; }
    G.emit('hurt', dmg);
    if (P.hp <= 0) playerDown();
  }
  function playerDown() {
    P.alive = false; P.mesh.visible = false; lives--; c.burst({ x: P.pos.x, y: P.pos.y + 1, z: P.pos.z }, [R.color, '#ffffff', '#ffd84d'], 50, 12, 0.3, 1.2); c.AU.play('boom');
    if (lives <= 0) { c.endScreen(false, { stats: statsList() }); return; }
    c.say('💫', (K ? '목숨 ' : 'Lives: ') + lives, 1.6);
    timers.push({ t: 1.8, f: function () { respawn(); } });
  }
  function respawn() { var p = course ? course.checks[course.check || 0] : ESC && maze ? maze.start : new THREE.Vector3(0, 0.1, 0); P.pos.copy(p); P.vel.set(0, 0, 0); P.hp = P.maxHp; P.alive = true; P.mesh.visible = true; P.inv = 2; }

  // ---------- teammates (bots) ----------
  var BOTNAMES = K ? ['번개', '쿠키', '로켓', '별빛', '바둑이', '토끼'] : ['Zip', 'Cookie', 'Rocket', 'Star', 'Pixel', 'Bolt'];
  function makeBots() {
    for (var i = 0; i < R.bots; i++) {
      var look = window.ZanyAvatar ? window.ZanyAvatar.random() : null, g = window.ZanyAvatar ? window.ZanyAvatar.build(THREE, look) : c.mesh(c.BOX, c.mat('#3fc6d9'), 0, 1.1, 0, 0.9, 2.2, 0.6);
      var holder = new THREE.Group(); holder.add(g); scene.add(holder); track(holder);
      var hand = g.getObjectByName ? g.getObjectByName('armR') : null; if (hand) { var gun = new THREE.Group(); hand.add(gun); gun.position.set(0, -0.75, 0.25); c.mesh(c.BOX, c.mat('#2a2d3a'), 0, 0, 0.15, 0.22, 0.26, 0.7, gun); hand.rotation.x = -1.4; }
      var tag = c.el('div', 'ze-dmg', '🤖 ' + c.esc(BOTNAMES[i])); tag.style.fontSize = '13px'; tag.style.color = '#7ad3ff'; c.ui.appendChild(tag);
      var a = i / Math.max(1, R.bots) * Math.PI * 2;
      bots.push({ mesh: holder, body: g, pos: new THREE.Vector3(Math.cos(a) * 4, 0, Math.sin(a) * 4), vel: new THREE.Vector3(), r: 0.55, h: 2.2, hp: 100, alive: true, cool: Math.random(), name: BOTNAMES[i], tag: tag, wander: Math.random() * 6, t: 0, onGround: true });
    }
  }
  var tmpV = new THREE.Vector3();
  function stepBots(dt) {
    for (var i = 0; i < bots.length; i++) {
      var b = bots[i]; b.t += dt;
      if (!b.alive) { b.back -= dt; b.tag.style.display = 'none'; if (b.back <= 0) { b.alive = true; b.hp = 100; b.mesh.visible = true; b.pos.set(P.pos.x + 2, 0, P.pos.z + 2); c.feedMsg('🤖 ' + b.name + ' ' + L.back); } continue; }
      var tgt = null, bd = 30 * 30; for (var j = 0; j < enemies.length; j++) { var e = enemies[j], d = e.pos.distanceToSquared(b.pos); if (d < bd) { bd = d; tgt = e; } }
      var want = new THREE.Vector3();
      var toP = tmpV.set(P.pos.x - b.pos.x, 0, P.pos.z - b.pos.z), dp = toP.length();
      if (tgt) { var to = new THREE.Vector3(tgt.pos.x - b.pos.x, 0, tgt.pos.z - b.pos.z), dd = to.length(); to.normalize(); if (dd > 14) want.copy(to); else if (dd < 7) want.copy(to).multiplyScalar(-0.7); else want.set(-to.z, 0, to.x).multiplyScalar(Math.sin(b.t * 0.7 + i) > 0 ? 0.6 : -0.6); b.face = Math.atan2(to.x, to.z);
        b.cool -= dt; if (b.cool <= 0 && dd < 28) { b.cool = 0.35 + Math.random() * 0.4; var dir = new THREE.Vector3(tgt.pos.x - b.pos.x, tgt.pos.y + tgt.h * 0.5 - (b.pos.y + 1.5), tgt.pos.z - b.pos.z).normalize(); dir.x += (Math.random() - 0.5) * 0.12; dir.y += (Math.random() - 0.5) * 0.08; fire(b.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), dir.normalize(), WEAPONS.blaster, true); } }
      else if (dp > 8) { want.copy(toP).normalize(); b.face = Math.atan2(want.x, want.z); }
      else { want.set(Math.sin(b.t * 0.5 + b.wander), 0, Math.cos(b.t * 0.4 + b.wander)).multiplyScalar(0.3); }
      if (dp > 40) { b.pos.set(P.pos.x + 2, P.pos.y, P.pos.z + 2); }
      b.vel.x = c.damp(b.vel.x, want.x * 7, 6, dt); b.vel.z = c.damp(b.vel.z, want.z * 7, 6, dt); var py = b.pos.y; b.vel.y -= grav * dt; b.pos.x += b.vel.x * dt; b.pos.z += b.vel.z * dt; b.pos.y += b.vel.y * dt; collide(b, py);
      b.pos.x = c.clamp(b.pos.x, -arena + 1, arena - 1); b.pos.z = c.clamp(b.pos.z, -arena + 1, arena - 1);
      b.mesh.position.copy(b.pos); if (b.face != null) b.mesh.rotation.y = c.lerp(b.mesh.rotation.y, b.mesh.rotation.y + c.angDiff(b.mesh.rotation.y, b.face), Math.min(1, dt * 10));
      if (window.ZanyAvatar) window.ZanyAvatar.animate(b.body, b.t, Math.min(1, Math.hypot(b.vel.x, b.vel.z) / 6)); var hand = b.body.getObjectByName && b.body.getObjectByName('armR'); if (hand) hand.rotation.x = -1.4;
      V.copy(b.pos); V.y += 2.8; V.project(cam); if (V.z < 1) { b.tag.style.display = 'block'; b.tag.style.left = ((V.x + 1) / 2 * innerWidth) + 'px'; b.tag.style.top = ((1 - V.y) / 2 * innerHeight) + 'px'; } else b.tag.style.display = 'none';
    }
  }
  var V = new THREE.Vector3();

  // ---------- shooting ----------
  var ray = new THREE.Raycaster(), center = new THREE.Vector2(0, 0);
  function fire(from, dir, w, byBot) {
    for (var n = 0; n < w.n; n++) {
      var d = dir.clone(); d.x += (Math.random() - 0.5) * w.spread * 2; d.y += (Math.random() - 0.5) * w.spread * 2; d.z += (Math.random() - 0.5) * w.spread * 2; d.normalize();
      var col = byBot ? '#7ad3ff' : w.freeze ? '#9fe6ff' : w === WEAPONS.rocket ? '#ff6a00' : R.color;
      var m = c.mesh(w === WEAPONS.rocket ? c.BOX : c.SPH, c.mat(col, { glow: 1, gi: 1.6 }), from.x, from.y, from.z, w.size, w.size, w.size * (w === WEAPONS.rocket ? 2.2 : 3.2)); m.castShadow = false;
      m.lookAt(from.x + d.x, from.y + d.y, from.z + d.z);
      bullets.push({ mesh: m, pos: m.position, vel: d.multiplyScalar(w.spd), life: 1.4, w: w, hit: [], bot: byBot });
    }
  }
  function swing(w) {
    // a sword hits every enemy close in front of you
    var fx = -Math.sin(yaw), fz = -Math.cos(yaw), hitAny = false;
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i]; if (e.dead) continue; var dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz) - e.r;
      if (d < w.melee && (d < 1 || (dx * fx + dz * fz) / Math.max(0.01, Math.hypot(dx, dz)) > 0.35) && Math.abs(e.pos.y - P.pos.y) < 3 + e.h * 0.5) { hurtEnemy(e, w.dmg, new THREE.Vector3(dx, 0, dz).multiplyScalar(2.5), w); hitAny = true; c.burst({ x: e.pos.x, y: e.pos.y + e.h * 0.5, z: e.pos.z }, ['#ffffff', R.color], 10, 9, 0.14, 0.35); }
    }
    var sp = { x: P.pos.x + fx * 1.6, y: P.pos.y + 1.3, z: P.pos.z + fz * 1.6 }; c.burst(sp, [R.color, '#ffffff'], 8, 5, 0.1, 0.25);
    c.AU.play(hitAny ? 'hit' : 'jump'); if (hitAny) { c.shake(0.3); c.hitStop(0.05); }
    slash = 1;
  }
  var slash = 0;
  function playerShoot() {
    var w = WEAPONS[P.weapon]; if (P.cool > 0 || !P.alive) return; P.cool = w.rate;
    if (w.melee) { swing(w); G.emit('shoot', P.weapon); return; }
    // aim where the crosshair points
    cam.updateMatrixWorld(); ray.setFromCamera(center, cam);
    var target = ray.ray.origin.clone().add(ray.ray.direction.clone().multiplyScalar(80));
    var hitE = null, hd = 80;
    for (var i = 0; i < enemies.length; i++) { var e = enemies[i], sph = new THREE.Sphere(new THREE.Vector3(e.pos.x, e.pos.y + e.h * 0.5, e.pos.z), e.r * 1.6 + (e.boss ? 1.5 : 0.3)); var hp = ray.ray.intersectSphere(sph, new THREE.Vector3()); if (hp) { var dd = hp.distanceTo(ray.ray.origin); if (dd < hd) { hd = dd; target = hp; } } }
    var muzzle = new THREE.Vector3(); if (P.mesh.userData.gun && M.view !== 'first') P.mesh.userData.gun.getWorldPosition(muzzle); else { muzzle.copy(cam.position).add(ray.ray.direction.clone().multiplyScalar(0.8)); muzzle.y -= 0.3; }
    var dir = target.clone().sub(muzzle).normalize();
    fire(muzzle, dir, w); c.AU.play(P.weapon === 'blaster' ? 'shoot' : P.weapon);
    if (w.ammo !== Infinity) { P.ammo[P.weapon]--; if (P.ammo[P.weapon] <= 0) { P.weapon = 'blaster'; c.feedMsg(K ? '탄이 다 떨어졌어요' : 'Out of ammo'); } }
    kick = 1; c.shake(P.weapon === 'rocket' ? 0.4 : P.weapon === 'shotgun' ? 0.3 : 0.05);
    G.emit('shoot', P.weapon);
  }
  var kick = 0;
  function explode(p, w) {
    c.burst(p, ['#ff6a00', '#ffd84d', '#ffffff', '#3a3f4b'], 60, 18, 0.35, 0.9); c.AU.play('boom'); c.shake(0.8);
    for (var i = 0; i < enemies.length; i++) { var e = enemies[i], d = e.pos.distanceTo(p); if (d < w.splash + e.r) hurtEnemy(e, w.dmg * (1 - d / (w.splash + e.r) * 0.6), e.pos.clone().sub(p), w); }
  }
  function stepBullets(dt) {
    for (var i = bullets.length - 1; i >= 0; i--) {
      var b = bullets[i]; b.life -= dt; var step = b.vel.clone().multiplyScalar(dt), prev = b.pos.clone(); b.pos.add(step);
      var dead = b.life <= 0 || b.pos.y < 0;
      // walls
      for (var s = 0; s < c.solids.length && !dead; s++) if (!c.solids[s].off && c.solids[s].box.containsPoint(b.pos)) dead = true;
      for (var j = 0; j < enemies.length && !dead; j++) {
        var e = enemies[j]; if (e.dead || b.hit.indexOf(e) >= 0) continue;
        var cy = e.pos.y + e.h * 0.5, dx = b.pos.x - e.pos.x, dy = b.pos.y - cy, dz = b.pos.z - e.pos.z, rr = e.r + 0.35 + (e.boss ? 0.8 : 0);
        if (dx * dx + dz * dz < rr * rr && Math.abs(dy) < e.h * 0.55 + 0.2) {
          if (b.w.splash) { explode(b.pos.clone(), b.w); dead = true; break; }
          hurtEnemy(e, b.w.dmg * (b.bot ? 0.6 : 1), b.vel, b.w); c.burst(b.pos, b.bot ? '#7ad3ff' : R.color, 5, 6, 0.12, 0.3); b.hit.push(e); if (!b.w.pierce) dead = true;
        }
      }
      if (dead) { if (b.w.splash && b.life > 0) explode(b.pos.clone(), b.w); else c.burst(prev, '#ffffff', 3, 4, 0.1, 0.2); scene.remove(b.mesh); bullets.splice(i, 1); }
    }
    for (var k = ebullets.length - 1; k >= 0; k--) {
      var q = ebullets[k]; q.life -= dt; q.pos.addScaledVector(q.vel, dt); var gone = q.life <= 0;
      var tg = [P].concat(bots); for (var t = 0; t < tg.length && !gone; t++) { var o = tg[t]; if (!o.alive) continue; var dx2 = q.pos.x - o.pos.x, dy2 = q.pos.y - (o.pos.y + 1.1), dz2 = q.pos.z - o.pos.z; if (dx2 * dx2 + dz2 * dz2 < 0.8 && Math.abs(dy2) < 1.3) { hurtTarget(o, q.dmg, q.vel.clone().normalize()); gone = true; } }
      for (var s2 = 0; s2 < c.solids.length && !gone; s2++) if (c.solids[s2].box.containsPoint(q.pos)) { gone = true; if (WALL) { var hw = walls.find(function (w1) { return w1.s === c.solids[s2]; }); if (hw) hw.hp -= q.dmg * 1.2; else if (core && core.s === c.solids[s2]) hurtCore(q.dmg); } }
      if (gone) { c.burst(q.pos, '#ff6a00', 6, 5, 0.12, 0.3); scene.remove(q.mesh); ebullets.splice(k, 1); }
    }
  }

  // ---------- pickups ----------
  var PK = { heart: ['❤️', '#ff4d6d'], shield: ['🛡️', '#7ad3ff'], fast: ['👟', '#8ee05a'], dbl: ['💪', '#ff6fae'], shotgun: ['💥', '#ffd84d'], laser: ['⚡', '#3fc6d9'], rocket: ['🚀', '#ff6a00'], freeze: ['❄️', '#9fe6ff'], sword: ['🗡️', '#dfe6f2'] };
  function dropPickup(p, kindIn) {
    var list = ['heart', 'heart', 'shield', 'fast', 'dbl'].concat(R.weapons.filter(function (w) { return w !== 'blaster'; }));
    if (R.weapons.length === 1) list.push('shotgun', 'laser', 'rocket');
    var k = kindIn || list[(Math.random() * list.length) | 0];
    var g = new THREE.Group(); g.position.set(p.x, 1.2, p.z); scene.add(g);
    var isW = WEAPONS[k]; c.mesh(isW ? c.BOX : c.ICO, c.mat(PK[k][1], { glow: 1, gi: 0.8 }), 0, 0, 0, isW ? 0.9 : 1, isW ? 0.9 : 1, isW ? 0.9 : 1, g);
    var ring = c.mesh(c.CYL, c.mat(PK[k][1], { glow: 1, gi: 0.5, opacity: 0.35 }), 0, -1.1, 0, 2.2, 0.06, 2.2, g); ring.castShadow = false;
    var pk = { mesh: g, pos: g.position, k: k, life: 22, t: 0 }; pickups.push(pk); return pk;
  }
  function stepPickups(dt) {
    for (var i = pickups.length - 1; i >= 0; i--) {
      var p = pickups[i]; p.life -= dt; p.t += dt; p.mesh.rotation.y += dt * 2; p.mesh.position.y = 1.2 + Math.sin(p.t * 3) * 0.25; p.mesh.visible = p.life > 4 || Math.sin(p.t * 20) > 0;
      if (P.alive && Math.hypot(P.pos.x - p.pos.x, P.pos.z - p.pos.z) < 1.6 && Math.abs(P.pos.y + 1 - p.pos.y) < 2.5) { take(p.k); p.life = 0; }
      if (p.life <= 0) { scene.remove(p.mesh); pickups.splice(i, 1); }
    }
  }
  function take(k) {
    c.AU.play(WEAPONS[k] ? 'power' : k === 'heart' ? 'coin' : 'power'); c.burst({ x: P.pos.x, y: P.pos.y + 1.2, z: P.pos.z }, PK[k][1], 20, 8, 0.2, 0.6);
    if (k === 'heart') P.hp = Math.min(P.maxHp, P.hp + 35); else if (k === 'shield') P.shield = 8; else if (k === 'fast') P.fast = 8; else if (k === 'dbl') P.dbl = 10;
    else { P.ammo[k] = (P.ammo[k] || 0) + WEAPONS[k].ammo; P.weapon = k; }
    c.feedMsg(PK[k][0] + ' ' + (WEAPONS[k] ? WEAPONS[k][R.lang] : K ? { heart: '체력', shield: '보호막', fast: '빠른 신발', dbl: '두 배 공격' }[k] : { heart: 'Health', shield: 'Shield', fast: 'Speed boots', dbl: 'Double damage' }[k]));
    G.emit('pickup', k);
  }

  // ---------- waves and levels ----------
  function wavesPerLevel() { return R.levels === 0 ? 999 : 2 + Math.min(3, level); }
  // ---------- soccer: a ball, two goals, teams of bots ----------
  var fld = null, ball = null, team = [], goalsUs = 0, goalsThem = 0, matchT = 0, kickoffT = 0, lastTouch = null;
  function buildField() {
    if (BB) return buildCourt();
    var FW = Math.round(arena * 0.45), FL = Math.round(arena * 0.7), GW = 7 + R.size, GH = 3.6;
    fld = { W: FW, L: FL, GW: GW, GH: GH };
    var cv = document.createElement('canvas'); cv.width = 256; cv.height = 512; var g = cv.getContext('2d');
    for (var i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#4caf50' : '#43a047'; g.fillRect(0, i * 32, 256, 32); }
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3; g.strokeRect(4, 4, 248, 504); g.beginPath(); g.moveTo(4, 256); g.lineTo(252, 256); g.stroke();
    g.beginPath(); g.arc(128, 256, 40, 0, 7); g.stroke(); g.strokeRect(128 - 62, 4, 124, 70); g.strokeRect(128 - 62, 508 - 70, 124, 70);
    var tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    var pitchM = new THREE.Mesh(new THREE.PlaneGeometry(FW * 2, FL * 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 })); pitchM.rotation.x = -Math.PI / 2; pitchM.position.y = 0.09; pitchM.receiveShadow = true; scene.add(pitchM); track(pitchM);
    // low boards around (the ball bounces off them), with gaps for the goals
    var bm = c.mat('#ffffff'), bm2 = c.mat(R.color);
    [[-FW - 0.6, 0, 1.2, FL * 2 + 2.4], [FW + 0.6, 0, 1.2, FL * 2 + 2.4]].forEach(function (w) { track(c.mesh(c.BOX, bm, w[0], 0.6, w[1], w[2], 1.2, w[3])); });
    [-1, 1].forEach(function (sd) { var side = (FW - GW / 2) ; [-1, 1].forEach(function (lr) { track(c.mesh(c.BOX, sd < 0 ? bm2 : c.mat('#e63946'), lr * (GW / 2 + side / 2), 0.6, sd * (FL + 0.6), side, 1.2, 1.2)); });
      // the goal: posts, bar and a net
      var col = sd < 0 ? R.color : '#e63946', gg = new THREE.Group(); gg.position.set(0, 0, sd * FL); scene.add(gg); track(gg);
      c.mesh(c.BOX, c.mat('#ffffff'), -GW / 2, GH / 2, sd * 0.2, 0.4, GH, 0.4, gg); c.mesh(c.BOX, c.mat('#ffffff'), GW / 2, GH / 2, sd * 0.2, 0.4, GH, 0.4, gg); c.mesh(c.BOX, c.mat('#ffffff'), 0, GH, sd * 0.2, GW + 0.4, 0.4, 0.4, gg);
      var net = c.mesh(c.BOX, c.mat(col, { opacity: 0.35 }), 0, GH / 2, sd * 2.2, GW, GH, 0.1, gg); net.castShadow = false;
      c.mesh(c.BOX, c.mat(col, { opacity: 0.25 }), 0, GH, sd * 1.2, GW, 0.1, 2, gg).castShadow = false; });
    // the ball: a white ball with dark patches
    var bc = document.createElement('canvas'); bc.width = 128; bc.height = 64; var b2 = bc.getContext('2d'); b2.fillStyle = '#fff'; b2.fillRect(0, 0, 128, 64); b2.fillStyle = '#1d1b26';
    for (var p = 0; p < 10; p++) { b2.beginPath(); var px = (p * 29) % 128, py = 10 + (p * 17) % 44; for (var q = 0; q < 5; q++) { var an = q / 5 * 6.283; b2.lineTo(px + Math.cos(an) * 7, py + Math.sin(an) * 7); } b2.fill(); }
    var btex = new THREE.CanvasTexture(bc); btex.colorSpace = THREE.SRGBColorSpace;
    var bmesh = new THREE.Mesh(new THREE.SphereGeometry(0.75, 20, 14), new THREE.MeshStandardMaterial({ map: btex, roughness: 0.5 })); bmesh.castShadow = true; scene.add(bmesh); track(bmesh);
    ball = { mesh: bmesh, pos: new THREE.Vector3(0, 0.75, 0), vel: new THREE.Vector3(), r: 0.75 };
  }
  // basketball: a wooden court with a hoop at each end
  function buildCourt() {
    var FW = Math.round(8 + R.size * 2.5), FL = Math.round(13 + R.size * 3.5), RY = 3.6;
    fld = { W: FW, L: FL, GW: 3, GH: RY, three: FL * 0.62, hoops: [] };
    var cv = document.createElement('canvas'); cv.width = 256; cv.height = 512; var g = cv.getContext('2d');
    for (var i = 0; i < 32; i++) { g.fillStyle = i % 2 ? '#d9a066' : '#cf955a'; g.fillRect(i * 8, 0, 8, 512); }
    for (var k = 0; k < 120; k++) { g.fillStyle = 'rgba(80,40,10,.12)'; g.fillRect((Math.random() * 32 | 0) * 8, Math.random() * 512, 8, 1 + Math.random() * 2); }
    g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 3; g.strokeRect(4, 4, 248, 504); g.beginPath(); g.moveTo(4, 256); g.lineTo(252, 256); g.stroke(); g.beginPath(); g.arc(128, 256, 34, 0, 7); g.stroke();
    var kc = R.color; [0, 1].forEach(function (e) { var y0 = e ? 508 : 4, dir = e ? -1 : 1; g.fillStyle = e ? 'rgba(230,57,70,.55)' : kc; g.globalAlpha = 0.55; g.fillRect(128 - 30, e ? 508 - 110 : 4, 60, 110); g.globalAlpha = 1; g.strokeRect(128 - 30, e ? 508 - 110 : 4, 60, 110);
      g.beginPath(); g.arc(128, y0 + dir * 18, 512 / 2 * 0.62 * 0.98, e ? Math.PI * 1.08 : Math.PI * 0.08, e ? Math.PI * 1.92 : Math.PI * 0.92); g.stroke(); });
    var tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    var fl = new THREE.Mesh(new THREE.PlaneGeometry(FW * 2, FL * 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 })); fl.rotation.x = -Math.PI / 2; fl.position.y = 0.09; fl.receiveShadow = true; scene.add(fl); track(fl);
    var bm = c.mat('#ffffff');
    [[-FW - 0.6, 0, 1.2, FL * 2 + 2.4], [FW + 0.6, 0, 1.2, FL * 2 + 2.4], [0, -FL - 0.6, FW * 2 + 2.4, 1.2], [0, FL + 0.6, FW * 2 + 2.4, 1.2]].forEach(function (w, i) { track(c.mesh(c.BOX, i < 2 ? bm : c.mat(i === 2 ? R.color : '#e63946'), w[0], 0.6, w[1], w[2], 1.2, w[3])); });
    [-1, 1].forEach(function (sd) { var col = sd < 0 ? R.color : '#e63946', hz = sd * (FL - 1.6);
      track(c.mesh(c.BOX, c.mat('#2a2d3a'), 0, 2.6, sd * (FL + 0.2), 0.35, 5.2, 0.35)); track(c.mesh(c.BOX, c.mat('#2a2d3a'), 0, 5.0, sd * (FL - 0.3), 0.3, 0.3, 1.0));
      var bb = c.mesh(c.BOX, c.mat('#ffffff', { opacity: 0.85 }), 0, RY + 0.9, sd * (FL - 0.8), 3.2, 2, 0.12); track(bb); track(c.mesh(c.BOX, c.mat(col), 0, RY + 0.6, sd * (FL - 0.86), 1.1, 0.8, 0.02));
      var rim = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.06, 8, 24), c.mat('#ff6a00', { glow: 1, gi: 0.3 })); rim.rotation.x = Math.PI / 2; rim.position.set(0, RY, hz); scene.add(rim); track(rim);
      var net = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.45, 0.9, 12, 1, true), new THREE.MeshStandardMaterial({ color: '#ffffff', wireframe: true })); net.position.set(0, RY - 0.45, hz); scene.add(net); track(net);
      fld.hoops.push({ side: sd, x: 0, y: RY, z: hz, net: net }); });
    var bc = document.createElement('canvas'); bc.width = 128; bc.height = 64; var b2 = bc.getContext('2d'); b2.fillStyle = '#e8772e'; b2.fillRect(0, 0, 128, 64); b2.strokeStyle = '#1d1b26'; b2.lineWidth = 2.5;
    b2.beginPath(); b2.moveTo(0, 32); b2.lineTo(128, 32); b2.moveTo(32, 0); b2.lineTo(32, 64); b2.moveTo(96, 0); b2.lineTo(96, 64); b2.stroke(); b2.beginPath(); b2.ellipse(64, 32, 18, 32, 0, 0, 7); b2.stroke();
    var btex = new THREE.CanvasTexture(bc); btex.colorSpace = THREE.SRGBColorSpace;
    var bmesh = new THREE.Mesh(new THREE.SphereGeometry(0.6, 20, 14), new THREE.MeshStandardMaterial({ map: btex, roughness: 0.6 })); bmesh.castShadow = true; scene.add(bmesh); track(bmesh);
    ball = { mesh: bmesh, pos: new THREE.Vector3(0, 0.6, 0), vel: new THREE.Vector3(), r: 0.6 };
  }
  // a throw that lands in the hoop: time to get there, then the speed needed; err makes it miss sometimes
  function shootAt(hoop, who, err) {
    var dx = hoop.x - ball.pos.x, dz = hoop.z - ball.pos.z, d = Math.hypot(dx, dz), T = 0.55 + d * 0.045, gB = 22;
    var ex = (Math.random() - 0.5) * err, ez = (Math.random() - 0.5) * err;
    ball.vel.set((dx + ex) / T, (hoop.y + 0.25 - ball.pos.y + 0.5 * gB * T * T) / T, (dz + ez) / T); ball.pos.y = Math.max(ball.pos.y, 2.2);
    shotFrom = d; lastTouch = who; shotT = T + 0.6; shotAge = 0; if (who === 'me') c.count.kick++; c.AU.play('jump');
  }
  var shotFrom = 0, shotT = 0, shotAge = 9, stealsN = 0, blocksN = 0;
  // a simple robot with few parts (low picture quality: many bots, fast)
  function liteBot(col) {
    var g = new THREE.Group(), grey = c.mat('#d9dde3'), dark = c.mat('#2a2d3a');
    c.mesh(c.BOX, c.mat(col), 0, 1.25, 0, 0.9, 0.85, 0.55, g);
    var hd = new THREE.Group(); hd.name = 'head'; hd.position.y = 1.86; g.add(hd); c.mesh(c.BOX, grey, 0, 0.1, 0, 0.7, 0.6, 0.6, hd); c.mesh(c.BOX, c.mat('#7ad3ff', { glow: 1, gi: 0.6 }), 0, 0.12, 0.31, 0.5, 0.25, 0.02, hd);
    ['legL', 'legR'].forEach(function (n, i) { var lg = new THREE.Group(); lg.name = n; lg.position.set(i ? 0.22 : -0.22, 0.85, 0); g.add(lg); c.mesh(c.BOX, dark, 0, -0.42, 0, 0.26, 0.85, 0.3, lg); });
    ['armL', 'armR'].forEach(function (n, i) { var ar = new THREE.Group(); ar.name = n; ar.position.set(i ? 0.58 : -0.58, 1.6, 0); g.add(ar); c.mesh(c.BOX, grey, 0, -0.35, 0, 0.2, 0.7, 0.22, ar); });
    g.traverse(function (o) { if (o.isMesh) o.castShadow = false; }); return g;
  }
  function makeTeam() {
    team.forEach(function (t) { scene.remove(t.mesh); }); team = [];
    var dflt = R.bots === 0 && R.rivals === 5, nUs = dflt ? 2 : Math.min(4, R.bots), nThem = dflt ? 3 : Math.min(5, Math.max(1, R.rivals));
    var mk = function (side, i, n, keeper) {
      var col = side < 0 ? R.color : '#e63946', lite = G.quality <= 1 || !window.ZanyAvatar;
      var g = lite ? liteBot(col) : window.ZanyAvatar.build(THREE, window.ZanyAvatar.random());
      var holder = new THREE.Group(); holder.add(g); scene.add(holder); track(holder);
      if (!lite) { var vest = c.mesh(c.CYL, c.mat(col), 0, 1.25, 0, 0.75, 0.75, 0.62, holder); vest.castShadow = false; }
      var ring = c.mesh(c.CYL, c.mat(col, { glow: 1, gi: 0.6, opacity: 0.7 }), 0, 0.05, 0, 1.6, 0.04, 1.6, holder); ring.castShadow = false;
      var lane = n > 1 ? (i / (n - 1) - 0.5) * fld.W * 1.1 : 0;
      var home = keeper ? new THREE.Vector3(0, 0, side * (fld.L - 3)) : new THREE.Vector3(lane, 0, side * fld.L * (0.25 + (i % 2) * 0.25));
      var t = { mesh: holder, body: g, pos: home.clone(), vel: new THREE.Vector3(), side: side, home: home, keeper: keeper, t: Math.random() * 5, cool: 0, spd: (side > 0 ? 7.2 + R.difficulty * 1.1 : 8.4) * (keeper ? 0.85 : 1) * (0.92 + Math.random() * 0.16) };
      team.push(t); return t; };
    for (var i = 0; i < nUs; i++) mk(-1, i, nUs, false);
    for (var j = 0; j < nThem; j++) mk(1, j, nThem, !BB && j === 0 && nThem >= 2);
  }
  function kickoff(toThem) {
    ball.pos.set(0, ball.r, 0); ball.vel.set(0, 0, 0); kickoffT = 1.2;
    P.pos.set(0, 0.1, -fld.L * 0.15); P.vel.set(0, 0, 0); yaw = Math.PI; // face the red goal
    team.forEach(function (t) { t.pos.copy(t.home); if (!t.keeper && t.side > 0) t.pos.z = Math.max(t.pos.z, 6); t.vel.set(0, 0, 0); });
    if (toThem) { var tk = team.find(function (t) { return t.side > 0 && !t.keeper; }); if (tk) tk.pos.set(0, 0, 2); } else P.pos.set(0, 0.1, -2.2);
  }
  function kickBall(dir, power, who) { if (who === P || who == null) c.count.kick++; ball.vel.x = dir.x * power; ball.vel.z = dir.z * power; ball.vel.y = Math.min(9, power * 0.22); lastTouch = who; c.AU.play('hit'); c.burst({ x: ball.pos.x, y: 0.4, z: ball.pos.z }, ['#ffffff', '#c6ff9a'], 8, 5, 0.12, 0.3); }
  function stepSoccer(dt) {
    if (kickoffT > 0) { kickoffT -= dt; }
    matchT -= dt;
    // the player: run into the ball to dribble, F / click to kick where the camera looks
    var px = P.pos.x - ball.pos.x, pz = P.pos.z - ball.pos.z, pd = Math.hypot(px, pz), kick = c.keys().KeyF || c.tbtns.fire || (c.mouse.down && c.mouse.btn === 0 && c.mouse.moved < 6) || c.isLocked() && c.mouse.down;
    P.cool = Math.max(0, P.cool - dt);
    // basketball: steal (F right next to a red player who has the ball) and block (be in the way of their shot, jump for high ones)
    if (BB && kick && P.cool <= 0 && kickoffT <= 0 && pd >= 1.7 && pd < 2.9 && ball.pos.y < 2.4 && lastTouch && lastTouch !== 'me' && lastTouch.side > 0 && shotT <= 0) {
      var sf = new THREE.Vector3(-px, 0, -pz).normalize(); ball.pos.set(P.pos.x - sf.x * -1.2, ball.r, P.pos.z - sf.z * -1.2); ball.vel.set(0, 0, 0); lastTouch = 'me'; P.cool = 0.35; stealsN++;
      team.forEach(function (t) { if (t.side > 0 && t.pos.distanceTo(P.pos) < 5) t.cool = 1.1; }); c.feedMsg('🖐️ ' + (K ? '가로채기!' : 'Steal!')); c.AU.play('power'); c.burst({ x: ball.pos.x, y: 1, z: ball.pos.z }, ['#ffd84d', '#ffffff'], 16, 6, 0.15, 0.4); G.emit('steal'); pd = 1.2; }
    var bdh = Math.hypot(ball.pos.x - P.pos.x, ball.pos.z - P.pos.z), early = shotAge < 0.5 && bdh < 2.6 && (!P.onGround || kick); // jump (or press F) right as they shoot next to you
    if (BB && shotT > 0 && lastTouch && lastTouch !== 'me' && lastTouch.side > 0 && (early || bdh < 1.8 && ball.pos.y > P.pos.y + 0.8 && ball.pos.y < P.pos.y + 3.6)) {
      ball.vel.set((ball.pos.x - P.pos.x) * 2, 4, 7); shotT = 0; lastTouch = 'me'; blocksN++; c.feedMsg('✋ ' + (K ? '블록!' : 'Block!')); c.AU.play('hit'); c.shake(0.3); c.burst({ x: ball.pos.x, y: ball.pos.y, z: ball.pos.z }, ['#ffffff', '#7ad3ff'], 18, 7, 0.15, 0.4); G.emit('block'); }
    if (pd < 1.7 && kickoffT <= 0) {
      if (kick && P.cool <= 0 && BB) { var hp = fld.hoops[1], aimD0 = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), toH = new THREE.Vector3(hp.x - P.pos.x, 0, hp.z - P.pos.z), dH = toH.length(); toH.normalize();
          if (aimD0.dot(toH) > 0.5 || dH < 6) shootAt(hp, 'me', 0.25 + dH * 0.06); else { kickBall(aimD0, 15, 'me'); ball.vel.y = 5; } P.cool = 0.5; kickT = 0.25; }
      else if (kick && P.cool <= 0) { var aimD = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)); kickBall(aimD, 26 + R.difficulty, 'me'); P.cool = 0.4; kickT = 0.25; c.shake(0.12); }
      else { var mv = Math.hypot(P.vel.x, P.vel.z); if (mv > 1) { var nd = new THREE.Vector3(P.vel.x, 0, P.vel.z).normalize(); ball.vel.x = c.lerp(ball.vel.x, P.vel.x * 1.25, 0.5); ball.vel.z = c.lerp(ball.vel.z, P.vel.z * 1.25, 0.5); ball.pos.x = P.pos.x + nd.x * 1.3; ball.pos.z = P.pos.z + nd.z * 1.3; lastTouch = 'me'; }
        else { ball.vel.x -= px / pd * 2; ball.vel.z -= pz / pd * 2; } } }
    // bots: the closest on each team runs for the ball, the others hold their spots, keepers guard
    [-1, 1].forEach(function (side) {
      var mates = team.filter(function (t) { return t.side === side && !t.keeper; }), chaser = null, best = 1e9;
      mates.forEach(function (t) { var d = t.pos.distanceTo(ball.pos); if (d < best) { best = d; chaser = t; } });
      if (side < 0 && P.pos.distanceTo(ball.pos) < best) chaser = null; // you are closer: your bots spread out
      team.forEach(function (t) { if (t.side !== side) return; var tgt;
        if (t.keeper) tgt = new THREE.Vector3(c.clamp(ball.pos.x, -fld.GW / 2, fld.GW / 2), 0, side * (fld.L - 2.5));
        else if (t === chaser) { var goalZ = -side * fld.L, toGoal = new THREE.Vector3(-ball.pos.x * 0.6, 0, goalZ - ball.pos.z).normalize(); tgt = ball.pos.clone().addScaledVector(toGoal, -1.0); tgt.y = 0; }
        else { tgt = t.home.clone(); tgt.z = c.clamp(t.home.z + (ball.pos.z - t.home.z) * 0.45, -fld.L + 4, fld.L - 4); tgt.x = c.lerp(t.home.x, ball.pos.x, 0.25); }
        var dx = tgt.x - t.pos.x, dz = tgt.z - t.pos.z, dd = Math.hypot(dx, dz), sp = dd > 0.4 ? t.spd * Math.min(1, dd / 2) : 0;
        if (kickoffT > 0) sp = 0; if (BB && side > 0 && level === 1) sp *= 0.8;
        t.vel.x = c.damp(t.vel.x, dd ? dx / dd * sp : 0, 8, dt); t.vel.z = c.damp(t.vel.z, dd ? dz / dd * sp : 0, 8, dt);
        t.pos.x = c.clamp(t.pos.x + t.vel.x * dt, -fld.W + 0.5, fld.W - 0.5); t.pos.z = c.clamp(t.pos.z + t.vel.z * dt, -fld.L + 0.5, fld.L - 0.5);
        t.cool -= dt; var bd = Math.hypot(t.pos.x - ball.pos.x, t.pos.z - ball.pos.z);
        if (BB && bd < 1.6 && t.cool <= 0 && kickoffT <= 0 && ball.pos.y < 2) { var hpB = fld.hoops[side < 0 ? 1 : 0], dB = Math.hypot(hpB.x - t.pos.x, hpB.z - t.pos.z);
          if (dB < 10 + R.difficulty) shootAt(hpB, t, 0.4 + dB * (side > 0 ? 0.11 - R.difficulty * 0.02 : 0.09));
          else { var fw = new THREE.Vector3(hpB.x - ball.pos.x + (Math.random() - 0.5) * 4, 0, hpB.z - ball.pos.z).normalize(); kickBall(fw, 9, t); ball.vel.y = 3; }
          t.cool = 0.7 - (side > 0 ? R.difficulty * 0.08 : 0); }
        else if (!BB && bd < 1.6 && t.cool <= 0 && kickoffT <= 0) { var gz = -side * fld.L, aim = new THREE.Vector3((Math.random() - 0.5) * fld.GW * 0.9 - ball.pos.x, 0, gz - ball.pos.z), dist2 = aim.length(); aim.normalize();
          // pass to a teammate (or you) who is further up, sometimes
          var up = (side < 0 ? team.filter(function (o) { return o.side < 0 && o !== t; }).concat([P]) : team.filter(function (o) { return o.side > 0 && o !== t && !o.keeper; })).filter(function (o) { return (o.pos.z - t.pos.z) * -side > 4; });
          if (dist2 > 26 && up.length && Math.random() < 0.5) { var mate = up[(Math.random() * up.length) | 0]; aim.set(mate.pos.x - ball.pos.x, 0, mate.pos.z - ball.pos.z).normalize(); kickBall(aim, 17, t); }
          else kickBall(aim, (dist2 > 30 ? 16 : 22) + (t.side > 0 ? R.difficulty * 2 : 3), t);
          t.cool = t.keeper ? 0.6 : 0.9 - (t.side > 0 ? R.difficulty * 0.1 : 0); }
        t.mesh.position.copy(t.pos); var mvv = Math.hypot(t.vel.x, t.vel.z); if (mvv > 0.5) t.mesh.rotation.y += c.angDiff(t.mesh.rotation.y, Math.atan2(t.vel.x, t.vel.z)) * Math.min(1, dt * 10); else t.mesh.rotation.y += c.angDiff(t.mesh.rotation.y, Math.atan2(ball.pos.x - t.pos.x, ball.pos.z - t.pos.z)) * Math.min(1, dt * 6);
        t.t += dt; if (window.ZanyAvatar) window.ZanyAvatar.animate(t.body, t.t, Math.min(1, mvv / 7)); });
    });
    // players bump each other a little
    for (var i = 0; i < team.length; i++) { var a = team[i], ox = a.pos.x - P.pos.x, oz = a.pos.z - P.pos.z, od = Math.hypot(ox, oz); if (od < 1.1 && od > 0.01) { a.pos.x += ox / od * (1.1 - od) * 0.5; a.pos.z += oz / od * (1.1 - od) * 0.5; } }
    // ball physics
    var by0 = ball.pos.y; ball.vel.y -= (BB ? 22 : 26) * dt; ball.pos.addScaledVector(ball.vel, dt);
    if (ball.pos.y < ball.r) { ball.pos.y = ball.r; if (ball.vel.y < -3) { ball.vel.y *= BB ? -0.68 : -0.45; if (BB && ball.vel.y > 3) c.AU.play('land'); } else ball.vel.y = BB && Math.hypot(ball.vel.x, ball.vel.z) > 2 ? 4 : 0; }
    if (BB) { if (shotT > 0) shotT -= dt; shotAge += dt;
      for (var hi = 0; hi < 2; hi++) { var H = fld.hoops[hi], hx = ball.pos.x - H.x, hz2 = ball.pos.z - H.z, hd = Math.hypot(hx, hz2);
        if (by0 > H.y && ball.pos.y <= H.y && hd < 0.62) { ball.vel.x *= 0.2; ball.vel.z *= 0.2; ball.vel.y = Math.min(ball.vel.y, -2); H.net.scale.y = 1.5; basket(H.side > 0, shotFrom); return; }
        if (Math.abs(ball.pos.y - H.y) < 0.35 && hd > 0.55 && hd < 1.0 && ball.vel.y < 4) { ball.vel.x += hx / hd * 3; ball.vel.z += hz2 / hd * 3; ball.vel.y = Math.abs(ball.vel.y) * 0.5 + 1.5; c.AU.play('hit'); }
        if (H.net.scale.y > 1) H.net.scale.y = Math.max(1, H.net.scale.y - dt * 2);
        if (Math.abs(ball.pos.z - H.side * (fld.L - 0.8)) < ball.r && ball.pos.y > H.y - 0.2 && ball.pos.y < H.y + 2 && Math.abs(ball.pos.x) < 1.7 && ball.vel.z * H.side > 0) { ball.vel.z *= -0.55; c.AU.play('land'); } } }
    var fr = Math.pow(ball.pos.y <= ball.r + 0.01 ? 0.55 : 0.92, dt); ball.vel.x *= fr; ball.vel.z *= fr;
    if (Math.abs(ball.pos.x) > fld.W - ball.r) { ball.pos.x = Math.sign(ball.pos.x) * (fld.W - ball.r); ball.vel.x *= -0.7; c.AU.play('land'); }
    var inMouth = !BB && Math.abs(ball.pos.x) < fld.GW / 2 - ball.r * 0.5 && ball.pos.y < fld.GH;
    if (Math.abs(ball.pos.z) > fld.L - ball.r && !inMouth) { ball.pos.z = Math.sign(ball.pos.z) * (fld.L - ball.r); ball.vel.z *= -0.7; c.AU.play('land'); }
    if (inMouth && Math.abs(ball.pos.z) > fld.L + 1) { var weScored = ball.pos.z > 0; goalScored(weScored); return; }
    ball.mesh.position.copy(ball.pos); var spd = Math.hypot(ball.vel.x, ball.vel.z); if (spd > 0.05) { var ax = new THREE.Vector3(ball.vel.z, 0, -ball.vel.x).normalize(); ball.mesh.rotateOnWorldAxis(ax, spd * dt / ball.r); }
    // keep the player on the pitch
    P.pos.x = c.clamp(P.pos.x, -fld.W + 0.5, fld.W - 0.5); P.pos.z = c.clamp(P.pos.z, -fld.L + 0.5, fld.L - 0.5); P.mesh.position.copy(P.pos);
    if (matchT <= 0 && G.state === 'play') endMatch();
  }
  var kickT = 0;
  function basket(us, from) {
    var pts = from > fld.three ? 3 : 2; if (us) { goalsUs += pts; G.score += 50 * pts * level; c.say('🏀 ' + (pts === 3 ? (K ? '3점슛!!' : '3 POINTER!') : (K ? '골인! 2점' : 'Swish! 2 points')), (lastTouch === 'me' ? (K ? '내가 넣었어요!' : 'You scored!') : '') + '  ' + goalsUs + ' : ' + goalsThem, 2.2); c.AU.play('win'); c.burst({ x: ball.pos.x, y: 3.6, z: ball.pos.z }, [R.color, '#ffd84d', '#ffffff'], 70, 12, 0.25, 1.1); c.shake(0.4); }
    else { goalsThem += pts; c.say('😮 ' + (K ? '상대 ' + pts + '점' : 'They scored ' + pts), goalsUs + ' : ' + goalsThem, 2); c.AU.play('lose'); }
    G.emit('goal', us); kickoff(us);
  }
  function goalScored(us) {
    if (us) { goalsUs++; G.score += 100 * level; c.say('⚽ ' + (K ? '골!!' : 'GOAL!'), (lastTouch === 'me' ? (K ? '내가 넣었어요!' : 'You scored!') : '') + '  ' + goalsUs + ' : ' + goalsThem, 2.4); c.AU.play('win'); c.burst({ x: ball.pos.x, y: 2, z: ball.pos.z }, [R.color, '#ffd84d', '#ffffff'], 90, 16, 0.3, 1.2); c.shake(0.6); }
    else { goalsThem++; c.say('😮 ' + (K ? '실점!' : 'They scored!'), goalsUs + ' : ' + goalsThem, 2.2); c.AU.play('lose'); }
    G.emit('goal', us); kickoff(us);
  }
  function endMatch() {
    var st = [[K ? '점수' : 'Score', goalsUs + ' : ' + goalsThem], [L.level, level + ' / ' + Math.max(1, R.levels)]];
    if (goalsUs > goalsThem) { if (level >= Math.max(1, R.levels)) { c.endScreen(true, { stars: goalsUs - goalsThem >= 3 ? 3 : goalsUs - goalsThem >= 2 ? 2 : 1, stats: st, line: K ? '우승이에요! 🏆' : 'Champions! 🏆' }); return; }
      level++; G.level = level; c.say('🏆 ' + (K ? '이겼어요!' : 'You won!'), L.level + ' ' + level + (K ? ': 상대가 더 빨라져요' : ': faster rivals'), 3); team.forEach(function (t) { if (t.side > 0) t.spd *= 1.08; }); }
    else if (goalsUs === goalsThem) { c.say('🤝 ' + (K ? '비겼어요! 다시 해요' : 'A draw! Play again'), goalsUs + ' : ' + goalsThem, 2.6); }
    else { c.endScreen(false, { stats: st }); return; }
    goalsUs = 0; goalsThem = 0; matchT = R.timer || (BB ? 120 : 150); kickoff(false);
  }
  // ---------- escape: a maze with keys and an exit ----------
  function buildMaze(rnd) {
    var n = Math.max(6, Math.round(arena * 2 / 10)), cs = arena * 2 / n, x0 = -arena, open = new Uint8Array(n * n), seen = new Uint8Array(n * n); // bits: 1 east, 2 south
    var at = function (i, j) { return j * n + i; }, st = [[n >> 1, n >> 1]]; seen[at(n >> 1, n >> 1)] = 1;
    while (st.length) { var cur = st[st.length - 1], i = cur[0], j = cur[1], nb = [];
      if (i > 0 && !seen[at(i - 1, j)]) nb.push([i - 1, j]); if (i < n - 1 && !seen[at(i + 1, j)]) nb.push([i + 1, j]); if (j > 0 && !seen[at(i, j - 1)]) nb.push([i, j - 1]); if (j < n - 1 && !seen[at(i, j + 1)]) nb.push([i, j + 1]);
      if (!nb.length) { st.pop(); continue; } var q = nb[(rnd() * nb.length) | 0]; seen[at(q[0], q[1])] = 1;
      if (q[0] > i) open[at(i, j)] |= 1; else if (q[0] < i) open[at(q[0], j)] |= 1; else if (q[1] > j) open[at(i, j)] |= 2; else open[at(i, q[1])] |= 2; st.push(q); }
    for (var x = 0; x < n * n * 0.12; x++) { var ri = (rnd() * (n - 1)) | 0, rj = (rnd() * (n - 1)) | 0; open[at(ri, rj)] |= rnd() < 0.5 ? 1 : 2; } // a few loops so you can run around monsters
    var wc = { forest: '#3f8f3a', castle: '#8a8f9e', candy: '#ff9ecf', snow: '#cfe6ff', desert: '#d9b77f', lava: '#5a3b3b', beach: '#e8d6a8', moon: '#9aa3b5', city: '#c9b8a3' }[R.map] || c.PAL.props[0];
    var wm = c.mat(wc, c.NEON ? { glow: 1, gi: 0.25 } : {}), WH = 3.3, WT = 1.2;
    var wall = function (x, z, w, d) { var m = c.mesh(c.BOX, wm, x, WH / 2, z, w, WH, d); track(m); c.addSolid(m); };
    for (var ci = 0; ci < n - 1; ci++) for (var cj = 0, run = -1; cj <= n; cj++) { var shut = cj < n && !(open[at(ci, cj)] & 1); if (shut && run < 0) run = cj; if (!shut && run >= 0) { wall(x0 + (ci + 1) * cs, x0 + (run + cj) / 2 * cs, WT, (cj - run) * cs + WT); run = -1; } }
    for (var rj2 = 0; rj2 < n - 1; rj2++) for (var ri2 = 0, run2 = -1; ri2 <= n; ri2++) { var shut2 = ri2 < n && !(open[at(ri2, rj2)] & 2); if (shut2 && run2 < 0) run2 = ri2; if (!shut2 && run2 >= 0) { wall(x0 + (run2 + ri2) / 2 * cs, x0 + (rj2 + 1) * cs, (ri2 - run2) * cs + WT, WT); run2 = -1; } }
    maze = { n: n, cs: cs, x0: x0, open: open, dist: new Int16Array(n * n), dist2: new Int16Array(n * n), at: at, distT: 0, alertT: 0 };
    var s0 = at(n >> 1, n >> 1); maze.start = cellC(s0); bfs(s0);
    var far = 0, ex = s0; for (var k = 0; k < n * n; k++) if (maze.dist[k] > far) { far = maze.dist[k]; ex = k; }
    maze.exit = cellC(ex); var door = new THREE.Group(); door.position.set(maze.exit.x, 0, maze.exit.z); scene.add(door); track(door);
    c.mesh(c.BOX, c.mat('#5a3b22'), -1.8, 2.2, 0, 0.5, 4.4, 0.5, door); c.mesh(c.BOX, c.mat('#5a3b22'), 1.8, 2.2, 0, 0.5, 4.4, 0.5, door); c.mesh(c.BOX, c.mat('#5a3b22'), 0, 4.4, 0, 4.1, 0.5, 0.5, door);
    maze.panel = c.mesh(c.BOX, c.mat('#e63946', { glow: 1, gi: 0.35 }), 0, 2.1, 0, 3.1, 4.1, 0.2, door);
    maze.beam = c.mesh(c.CYL, c.mat('#e63946', { glow: 1, gi: 0.8, opacity: 0.18 }), 0, 30, 0, 2.2, 60, 2.2, door); maze.beam.castShadow = false;
    // keys far from the start, spread out
    keysAll = Math.min(8, 2 + level + (R.difficulty - 1)); keysGot = 0; maze.keys = [];
    var cand = []; for (var k2 = 0; k2 < n * n; k2++) if (maze.dist[k2] >= Math.max(3, far * 0.35) && k2 !== ex) cand.push(k2);
    for (var kk = 0; kk < keysAll && cand.length; kk++) { var pick = cand.splice((rnd() * cand.length) | 0, 1)[0], p = cellC(pick);
      var g = new THREE.Group(); g.position.set(p.x, 1.5, p.z); scene.add(g); track(g); var gm = c.mat('#ffd84d', { glow: 1, gi: 0.7, metal: 0.6, rough: 0.3 });
      var ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.13, 8, 18), gm); ring.position.y = 0.55; g.add(ring); c.mesh(c.BOX, gm, 0, -0.15, 0, 0.18, 1.1, 0.18, g); c.mesh(c.BOX, gm, 0.2, -0.55, 0, 0.3, 0.14, 0.14, g); c.mesh(c.BOX, gm, 0.2, -0.3, 0, 0.22, 0.12, 0.14, g);
      var kb = c.mesh(c.CYL, c.mat('#ffd84d', { glow: 1, gi: 0.6, opacity: 0.14 }), 0, 12, 0, 1.2, 26, 1.2, g); kb.castShadow = false;
      maze.keys.push({ g: g, p: p }); }
    keysAll = maze.keys.length;
  }
  function cellC(k) { return new THREE.Vector3(maze.x0 + (k % maze.n + 0.5) * maze.cs, 0.1, maze.x0 + (Math.floor(k / maze.n) + 0.5) * maze.cs); }
  function cellOf(p) { var i = c.clamp(Math.floor((p.x - maze.x0) / maze.cs), 0, maze.n - 1), j = c.clamp(Math.floor((p.z - maze.x0) / maze.cs), 0, maze.n - 1); return maze.at(i, j); }
  function nbrs(k) { var n = maze.n, i = k % n, j = Math.floor(k / n), o = maze.open, out = []; if (i < n - 1 && o[k] & 1) out.push(k + 1); if (i > 0 && o[k - 1] & 1) out.push(k - 1); if (j < n - 1 && o[k] & 2) out.push(k + n); if (j > 0 && o[k - n] & 2) out.push(k - n); return out; }
  function bfs(from, arr) { var d = arr || maze.dist; d.fill(-1); d[from] = 0; var q = [from]; for (var h = 0; h < q.length; h++) { var nb = nbrs(q[h]); for (var t = 0; t < nb.length; t++) if (d[nb[t]] < 0) { d[nb[t]] = d[q[h]] + 1; q.push(nb[t]); } } }
  function mazeStep(pos, arr) { var D = arr || maze.dist, k = cellOf(pos), d = D[k]; if (d <= 0) return null; var nb = nbrs(k); for (var t = 0; t < nb.length; t++) if (D[nb[t]] === d - 1) { var tc = cellC(nb[t]); return { dir: new THREE.Vector3(tc.x - pos.x, 0, tc.z - pos.z).normalize(), steps: d }; } return null; }
  function stepEscape(dt) {
    // monsters' map: the way to you, and (for the clever ones) the way to where you are going, to cut you off
    maze.distT -= dt; if (maze.alertT > 0) maze.alertT -= dt;
    if (maze.distT <= 0) { maze.distT = 0.35; var pk0 = cellOf(P.pos); bfs(pk0);
      var hv = new THREE.Vector3(P.vel.x, 0, P.vel.z), ahead = pk0; if (hv.lengthSq() > 4) { hv.normalize(); for (var st2 = 0; st2 < 3; st2++) { var nb2 = nbrs(ahead), best2 = -1, bd2 = -2; for (var t2 = 0; t2 < nb2.length; t2++) { var cc = cellC(nb2[t2]), cc0 = cellC(ahead), dd = (cc.x - cc0.x) * hv.x + (cc.z - cc0.z) * hv.z; if (dd > bd2) { bd2 = dd; best2 = nb2[t2]; } } if (best2 < 0 || bd2 <= 0) break; ahead = best2; } }
      bfs(ahead, maze.dist2); }
    for (var i = maze.keys.length - 1; i >= 0; i--) { var ky = maze.keys[i]; ky.g.rotation.y += dt * 2.5; ky.g.position.y = 1.5 + Math.sin(G.t * 3 + i) * 0.25;
      if (P.alive && Math.hypot(P.pos.x - ky.p.x, P.pos.z - ky.p.z) < 2.2) { keysGot++; scene.remove(ky.g); maze.keys.splice(i, 1); G.score += 100 * level; c.AU.play('coin'); c.burst({ x: ky.p.x, y: 1.5, z: ky.p.z }, ['#ffd84d', '#ffffff'], 30, 9, 0.2, 0.6); G.emit('pickup', 'key'); maze.alertT = 6; // the monsters heard that!
        if (keysGot >= keysAll) { maze.panel.material = c.mat('#3fd17a', { glow: 1, gi: 0.5 }); maze.beam.material = c.mat('#3fd17a', { glow: 1, gi: 0.9, opacity: 0.25 }); c.say('🚪 ' + (K ? '출구가 열렸어요!' : 'The exit is open!'), K ? '초록 빛을 따라가요' : 'Follow the green light', 2.4); c.AU.play('power'); }
        else c.say('🔑 ' + keysGot + ' / ' + keysAll, '', 1.1); } }
    // monsters: keep a few in the maze, coming back after a while
    var want = Math.max(1, Math.round((2 + level) * R.enemyCount * (0.7 + R.difficulty * 0.2)));
    escSpawnT -= dt; if (enemies.length < want && escSpawnT <= 0) { escSpawnT = 4; var tries = 0, k; do { k = (Math.random() * maze.n * maze.n) | 0; tries++; } while (tries < 50 && maze.dist[k] >= 0 && maze.dist[k] < 4); var sp = cellC(k); sp.y = 0; spawnEnemy({ pos: sp }); }
    if (keysGot >= keysAll && P.alive && Math.hypot(P.pos.x - maze.exit.x, P.pos.z - maze.exit.z) < 3.2 && G.state === 'play') {
      c.AU.play('win'); G.score += 300 * level + Math.max(0, 600 - Math.round(escT * 2));
      if (level >= Math.max(1, R.levels)) { c.endScreen(true, { stars: lives >= R.lives ? 3 : lives > 1 ? 2 : 1, stats: statsList() }); return; }
      level++; G.level = level; c.say('🎉 ' + L.levelClear, L.level + ' ' + level, 2.2); nextLevel(); }
    escT += dt;
    // lost? after 15 s without finding a key, a glowing arrow on the floor points the way (to the nearest key, then the door)
    if (maze.keyT == null) maze.keyT = 0; if (keysGot !== maze.kg0) { maze.kg0 = keysGot; maze.keyT = escT; }
    var lost = escT - maze.keyT > 15 && P.alive;
    if (!maze.arrow) { var ag = new THREE.Group(), am = c.mat('#ffd84d', { glow: 1, gi: 0.9, opacity: 0.9 }); var sh = new THREE.Shape(); sh.moveTo(0, 1.1); sh.lineTo(0.8, 0); sh.lineTo(0.3, 0); sh.lineTo(0.3, -0.9); sh.lineTo(-0.3, -0.9); sh.lineTo(-0.3, 0); sh.lineTo(-0.8, 0); sh.lineTo(0, 1.1);
      var amesh = new THREE.Mesh(new THREE.ShapeGeometry(sh), am); amesh.rotation.x = -Math.PI / 2; ag.add(amesh); scene.add(ag); track(ag); maze.arrow = ag; maze.arrowM = amesh; maze.d3 = new maze.dist.constructor(maze.dist.length); maze.arT = 0; }
    maze.arrow.visible = lost;
    if (lost) { maze.arT -= dt; if (maze.arT <= 0) { maze.arT = 0.3; var tgt0 = keysGot >= keysAll ? maze.exit : null, bd = 1e9; if (!tgt0) maze.keys.forEach(function (k) { var d0 = Math.hypot(k.p.x - P.pos.x, k.p.z - P.pos.z); if (d0 < bd) { bd = d0; tgt0 = k.p; } });
        if (tgt0) { bfs(cellOf(tgt0), maze.d3); var st1 = mazeStep(P.pos, maze.d3); maze.arDir = st1 ? st1.dir : new THREE.Vector3(tgt0.x - P.pos.x, 0, tgt0.z - P.pos.z).normalize(); maze.arrowM.material = c.mat(keysGot >= keysAll ? '#3fd17a' : '#ffd84d', { glow: 1, gi: 0.9, opacity: 0.9 }); } }
      if (maze.arDir) { maze.arrow.position.set(P.pos.x + maze.arDir.x * 2.2, P.pos.y + 0.12 + Math.sin(G.t * 6) * 0.05, P.pos.z + maze.arDir.z * 2.2); maze.arrow.rotation.y = Math.atan2(-maze.arDir.x, -maze.arDir.z); } }
  }
  function startWave() {
    wave++; var n = Math.round((4 + wave * 2 + level * 2) * R.enemyCount * (0.7 + R.difficulty * 0.2));
    var bossWave = R.boss && (R.levels === 0 ? wave % 5 === 0 : level === R.levels && wave === wavesPerLevel());
    waveLeft = Math.max(1, n); waveTimer = 0;
    if (bossWave) { spawnEnemy({ boss: true }); waveLeft = Math.max(0, Math.round(n / 3)); }
    else c.say(L.wave + ' ' + wave, R.levels ? L.level + ' ' + level : '', 1.6);
    G.emit('wave', wave);
  }
  function stepWaves(dt) {
    if (between > 0) { between -= dt; if (between <= 0) startWave(); return; }
    if (waveLeft > 0) { waveTimer -= dt; if (waveTimer <= 0 && enemies.length < 14 + level * 2) { spawnEnemy({ big: Math.random() < 0.08 + level * 0.03 }); waveLeft--; waveTimer = Math.max(0.25, 1.3 - wave * 0.08 - R.difficulty * 0.15); } return; }
    if (enemies.length === 0) {
      G.score += 100 * wave; c.AU.play('win');
      if (R.levels && wave >= wavesPerLevel()) {
        if (level >= R.levels) { c.endScreen(true, { stars: P.hp > 70 ? 3 : P.hp > 35 ? 2 : 1, stats: statsList() }); return; }
        level++; G.level = level; wave = 0; c.say('🎉 ' + L.levelClear, L.level + ' ' + level, 2.2); nextLevel(); between = 3.2; heroPerks(); return;
      }
      if (WALL) { var gain = 4 + Math.min(6, wave); bricks += gain; between = 9; c.say('🧱 ' + (K ? '쌓기 시간!' : 'Build time!'), (K ? '벽돌 +' + gain + ' · ' + (c.touch ? '🧱 버튼' : 'B 키') + '로 벽을 놓아요' : '+' + gain + ' bricks · ' + (c.touch ? 'tap 🧱' : 'press B') + ' to place walls'), 2.6); c.AU.play('power'); }
      else { c.say('✅ ' + L.waveClear, '', 1.4); between = 2.5; }
    }
  }
  function heroPerks() {
    if (!R.powerups || SOC) return; var X = function (ko, en) { return K ? ko : en; };
    setTimeout(function () { if (G.state !== 'play') return; c.perkScreen([
      { i: '❤️', t: X('체력 +30', '+30 max health'), f: function () { P.maxHp += 30; P.hp = P.maxHp; } },
      { i: '💥', t: X('공격력 +25%', '+25% damage'), f: function () { P.dmgUp = (P.dmgUp || 1) * 1.25; } },
      { i: '👟', t: X('이동 속도 +15%', '+15% move speed'), f: function () { P.spdUp = Math.min(1.6, (P.spdUp || 1) * 1.15); } },
      { i: '🛡️', t: X('방패 20초', 'Shield for 20 seconds'), f: function () { P.shield = 20; } },
      { i: '⭐', t: X('보너스 500점', '+500 bonus points'), f: function () { G.score += 500; } },
      { i: '💗', t: X('목숨 +1', '+1 life'), f: function () { lives++; } }]); }, 900);
  }
  function nextLevel() {
    // a new map for the next level
    walls = []; clearWorld(); buildArena(); if (ESC) P.pos.copy(maze.start); else P.pos.set(0, 0.1, WALL ? -7 : 0); P.hp = Math.min(P.maxHp, P.hp + 40); bots.forEach(function (b, i) { b.pos.set(Math.cos(i) * 4, 0, Math.sin(i) * 4); scene.add(b.mesh); });
    scene.add(P.mesh);
    G.emit('level', level);
  }
  function statsList() { return BL ? [[L.score, G.score], [L.best, Math.max(G.score, c.G.best || 0)], [L.kills, G.kills], [L.level, level + (R.levels ? ' / ' + R.levels : '')]] : [[L.time, fmtT(runT)], [L.deaths, deaths], ['🪙', coins], [L.score, G.score]]; }
  function fmtT2(s) { var m = Math.floor(s / 60), r = s % 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1); }
  function fmtT(s) { var m = Math.floor(s / 60), r = Math.floor(s % 60); return m + ':' + (r < 10 ? '0' : '') + r; }

  // ---------- survival: build walls, keep the crystal safe ----------
  function makeCore() {
    var g = new THREE.Group(); g.position.set(0, 0, 0); g.userData.noMerge = 1; scene.add(g); track(g);
    c.mesh(c.CYL, c.mat('#3a3f5a'), 0, 0.4, 0, 3.4, 0.8, 3.4, g);
    var gem = new THREE.Mesh(new THREE.OctahedronGeometry(1.3), c.mat('#7ad3ff', { glow: 1, gi: 0.7, metal: 0.3, rough: 0.15 })); gem.position.y = 2.6; gem.scale.y = 1.5; g.add(gem);
    var hb = new THREE.Mesh(c.BOX); hb.visible = false; hb.position.set(0, 1.6, 0); hb.scale.set(3, 3.2, 3); scene.add(hb); track(hb); var coreS = c.addSolid(hb);
    var hp0 = core && core.hp > 0 ? core.hp : 100 + (R.lives - 3) * 10;
    core = { s: coreS, core: true, alive: true, hp: hp0, max: 100 + (R.lives - 3) * 10, pos: new THREE.Vector3(0, 0, 0), vel: new THREE.Vector3(), mesh: g, gem: gem, flash: 0 };
  }
  function hurtCore(d) {
    if (!core || !core.alive) return; core.hp -= d * 0.5; core.flash = 0.15; c.AU.play('hit');
    if (core.hp <= 0 && G.state === 'play') { core.alive = false; c.burst({ x: 0, y: 2.6, z: 0 }, ['#7ad3ff', '#ffffff'], 120, 18, 0.4, 1.4); c.AU.play('boom'); c.shake(1.5); c.endScreen(false, { line: K ? '💎 크리스탈이 깨졌어요! 웨이브 ' + wave + '까지 버텼어요' : '💎 The crystal broke! You held out until wave ' + wave, stats: statsList() }); }
  }
  // what B would do right now: { x, z, along, here (a wall to upgrade) }
  function wallSpot() {
    var fx = -Math.sin(yaw), fz = -Math.cos(yaw), along = Math.abs(fx) > Math.abs(fz), x = 0, z = 0;
    var here = walls.find(function (w0) { return Math.hypot(w0.m.position.x - (P.pos.x + fx * 3.2), w0.m.position.z - (P.pos.z + fz * 3.2)) < 2.2; });
    if (!here) for (var dd = 3.2; dd < 9; dd += 1.2) { x = Math.round((P.pos.x + fx * dd) * 2) / 2; z = Math.round((P.pos.z + fz * dd) * 2) / 2; if (!walls.some(function (w) { return Math.hypot(w.m.position.x - x, w.m.position.z - z) < 1.1; })) break; }
    return { x: x, z: z, along: along, here: here, onCore: !here && Math.hypot(x, z) < 2.6 };
  }
  function textSprite(txt, col) {
    var cv0 = document.createElement('canvas'); cv0.width = 512; cv0.height = 96; var g = cv0.getContext('2d'); g.font = '800 46px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    var w = Math.min(500, g.measureText(txt).width + 40); g.fillStyle = 'rgba(20,18,40,0.82)'; if (g.roundRect) { g.beginPath(); g.roundRect(256 - w / 2, 8, w, 80, 28); g.fill(); } else g.fillRect(256 - w / 2, 8, w, 80); g.fillStyle = col || '#ffffff'; g.fillText(txt, 256, 50);
    var tx = new THREE.CanvasTexture(cv0); tx.colorSpace = THREE.SRGBColorSpace; var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthTest: false })); sp.scale.set(5, 0.94, 1); sp.renderOrder = 10; return sp;
  }
  var wallHint = { ghost: null, label: null, txt: '' };
  function stepWallHint() {
    var show = P.alive && G.state === 'play' && (between > 0 || bricks > 0), sp = show ? wallSpot() : null;
    if (!wallHint.ghost) { wallHint.ghost = new THREE.Mesh(c.BOX, c.mat('#ffffff', { opacity: 0.28, glow: 1, gi: 0.3 })); wallHint.ghost.castShadow = false; scene.add(wallHint.ghost); }
    var key = c.touch ? '🧱' : 'B', txt = '', col = '#ffffff';
    if (sp && sp.here) { var cost = sp.here.lv === 1 ? 2 : 4; txt = sp.here.lv >= 3 ? (K ? '🗼 포탑 (최고)' : '🗼 Turret (max)') : key + (K ? (sp.here.lv === 1 ? ': 돌벽으로 🪨 ' : ': 포탑으로 🗼 ') : (sp.here.lv === 1 ? ': make it stone 🪨 ' : ': make a turret 🗼 ')) + cost + '🧱'; col = bricks >= cost || sp.here.lv >= 3 ? '#ffd84d' : '#ff8fa3'; }
    else if (sp && !sp.onCore && between > 0) { txt = key + (K ? ': 벽 놓기 1🧱' : ': place a wall 1🧱'); col = bricks > 0 ? '#ffffff' : '#ff8fa3'; }
    wallHint.ghost.visible = !!(sp && !sp.here && !sp.onCore && between > 0 && bricks > 0);
    if (wallHint.ghost.visible) { wallHint.ghost.position.set(sp.x, 1.2, sp.z); wallHint.ghost.scale.set(sp.along ? 1 : 4.2, 2.4, sp.along ? 4.2 : 1); }
    if (txt !== wallHint.txt) { if (wallHint.label) { scene.remove(wallHint.label); wallHint.label.material.map.dispose(); } wallHint.label = txt ? textSprite(txt, col) : null; if (wallHint.label) scene.add(wallHint.label); wallHint.txt = txt; }
    if (wallHint.label) { var hx = sp.here ? sp.here.m.position.x : sp.x, hz = sp.here ? sp.here.m.position.z : sp.z; wallHint.label.position.set(hx, 3.6 + Math.sin(G.t * 3) * 0.08, hz); }
  }
  function placeWall() {
    if (bricks <= 0) { c.feedMsg(K ? '🧱 벽돌이 없어요. 웨이브를 깨면 더 받아요' : '🧱 No bricks left. Clear a wave to get more'); c.AU.play('beep'); return; }
    var fx = -Math.sin(yaw), fz = -Math.cos(yaw), along = Math.abs(fx) > Math.abs(fz), x = 0, z = 0;
    for (var dd = 3.2; dd < 9; dd += 1.2) { x = Math.round((P.pos.x + fx * dd) * 2) / 2; z = Math.round((P.pos.z + fz * dd) * 2) / 2; if (!walls.some(function (w) { return Math.hypot(w.m.position.x - x, w.m.position.z - z) < 1.1; })) break; }
    if (Math.hypot(x, z) < 2.6) { c.feedMsg(K ? '크리스탈 위에는 못 놓아요' : 'Not on the crystal'); return; }
    var here = walls.find(function (w0) { return Math.hypot(w0.m.position.x - x, w0.m.position.z - z) < 1.1 || Math.hypot(w0.m.position.x - (P.pos.x + fx * 3.2), w0.m.position.z - (P.pos.z + fz * 3.2)) < 2.2; });
    if (here && here.lv < 3) { var cost = here.lv === 1 ? 2 : 4; if (bricks < cost) { c.feedMsg((K ? '🧱 벽돌 ' + cost + '개가 필요해요' : '🧱 Needs ' + cost + ' bricks')); c.AU.play('beep'); return; }
      bricks -= cost; here.lv++; c.count.build = (c.count.build || 0) + 1; here.m.scale.y = 2.4; here.m.position.y = 1.2;
      if (here.lv === 2) { here.max = here.hp = 320; here.m.material = c.mat('#9aa3b5', { rough: 0.95 }); c.feedMsg('🪨 ' + (K ? '돌벽이 됐어요! (튼튼)' : 'Stone wall! (much tougher)')); }
      else { here.max = here.hp = 380; var tu = new THREE.Group(); tu.position.y = 0.5; here.m.add(tu); tu.scale.set(1.7 / here.m.scale.x, 1.7 / 2.4, 1.7 / here.m.scale.z); c.mesh(c.CYL, c.mat('#5b6677'), 0, 0.35, 0, 0.9, 0.7, 0.9, tu); var gunT = c.mesh(c.BOX, c.mat(R.color, { glow: 1, gi: 0.5 }), 0, 0.75, 0.4, 0.28, 0.28, 0.9, tu); here.tu = tu; here.cool = 0.5; c.feedMsg('🗼 ' + (K ? '포탑! 가까운 적을 쏴요' : 'Turret! It shoots nearby enemies')); }
      c.AU.play('power'); c.burst({ x: here.m.position.x, y: 2.6, z: here.m.position.z }, ['#ffffff', '#ffd84d'], 24, 7, 0.2, 0.6); G.emit('wall', here); return; }
    var m = c.mesh(c.BOX, c.mat(walls.length % 2 ? '#c98b5a' : '#b5784a', { rough: 0.9 }), x, 1.2, z, along ? 1 : 4.2, 2.4, along ? 4.2 : 1); track(m);
    var cap = c.mesh(c.BOX, c.mat('#e0b07a'), 0, 0.62, 0, 1.06, 0.12, 1.06, m);
    var s = c.addSolid(m); var w = { s: s, m: m, hp: 120, max: 120, lv: 1 }; walls.push(w); bricks--; c.count.build = (c.count.build || 0) + 1;
    c.AU.play('land'); c.burst({ x: x, y: 0.4, z: z }, ['#c98b5a', '#ffffff'], 16, 6, 0.2, 0.5); G.emit('wall', w);
  }
  function hitWalls(e, dt) {
    for (var i = walls.length - 1; i >= 0; i--) { var w = walls[i], b = w.s.box, pad = e.r + 0.45;
      if (e.pos.x > b.min.x - pad && e.pos.x < b.max.x + pad && e.pos.z > b.min.z - pad && e.pos.z < b.max.z + pad && e.pos.y < b.max.y) {
        w.hp -= e.dmg * dt * (e.boss ? 1.6 : 0.55); var wf = 0.75 + 0.25 * Math.max(0, w.hp / w.max); w.m.scale.y = 2.4 * wf; w.m.position.y = 1.2 * wf;
        if (w.hp <= 0) { scene.remove(w.m); var k = c.solids.indexOf(w.s); if (k >= 0) c.solids.splice(k, 1); walls.splice(i, 1); c.burst({ x: w.m.position.x, y: 1, z: w.m.position.z }, ['#c98b5a', '#e0b07a', '#ffffff'], 30, 9, 0.3, 0.8); c.AU.play('pop'); }
        return; } }
  }
  function stepBuild(dt) {
    for (var wi = walls.length - 1; wi >= 0; wi--) if (walls[wi].hp <= 0) { var dw = walls[wi]; scene.remove(dw.m); var dk = c.solids.indexOf(dw.s); if (dk >= 0) c.solids.splice(dk, 1); walls.splice(wi, 1); c.burst({ x: dw.m.position.x, y: 1, z: dw.m.position.z }, ['#c98b5a', '#e0b07a', '#ffffff'], 30, 9, 0.3, 0.8); c.AU.play('pop'); }
    stepWallHint();
    var keys = c.keys(), want = keys.KeyB || c.tbtns.build; if (want && !M.bHeld && P.alive && G.state === 'play') placeWall(); M.bHeld = want;
    for (var ti = 0; ti < walls.length; ti++) { var tw = walls[ti]; if (!tw.tu) continue; tw.cool -= dt; var tgt = null, td = 18; enemies.forEach(function (en) { if (en.dead) return; var d1 = Math.hypot(en.pos.x - tw.m.position.x, en.pos.z - tw.m.position.z); if (d1 < td) { td = d1; tgt = en; } });
      if (tgt) { tw.tu.rotation.y = Math.atan2(tgt.pos.x - tw.m.position.x, tgt.pos.z - tw.m.position.z); if (tw.cool <= 0) { tw.cool = 0.7; var fromT = new THREE.Vector3(tw.m.position.x, 3.2, tw.m.position.z), dirT = new THREE.Vector3(tgt.pos.x, tgt.pos.y + tgt.h * 0.5, tgt.pos.z).sub(fromT).normalize(); fromT.addScaledVector(dirT, 0.9); fire(fromT, dirT, WEAPONS.blaster, true); } } }
    if (core) { core.gem.rotation.y += dt * 1.2; core.gem.position.y = 2.6 + Math.sin(G.t * 2) * 0.2; if (core.flash > 0) { core.flash -= dt; core.gem.material = c.mat(core.flash > 0 ? '#ffffff' : '#7ad3ff', { glow: 1, gi: 0.7, metal: 0.3, rough: 0.15 }); } }
  }
  // @api game.walls() | Survival mode: the walls built so far ({ hp, max }) and how many bricks are left. | game.on('wave', () => { game.say('🧱 ' + game.walls().bricks + ' bricks'); });
  G.walls = function () { return { bricks: bricks, list: walls.map(function (w) { return { lv: w.lv, hp: Math.round(w.hp), max: w.max, x: w.m.position.x, z: w.m.position.z }; }), core: core ? Math.round(core.hp) : null, build: function () { placeWall(); }, give: function (n) { bricks += +n || 0; } }; };
  // @api game.stars() | Adventure mode: secret stars found and how many there are. | game.on('star', n => game.say('⭐ ' + n));
  G.stars = function () { return { got: starsGot, all: starsAll, gems: coins, boss: course && course.arena ? (course.bossDone ? 'beaten' : course.bossOn ? 'fighting' : 'waiting') : null, arena: course && course.arena ? { x: course.arena.x, y: course.arena.y, z: course.arena.z } : null }; };

  // ---------- obby rules ----------
  function stepCourse(dt) {
    var t = G.t;
    for (var i = 0; i < course.plats.length; i++) {
      var s = course.plats[i], o = s.opt;
      if (o.move) { var old = s.mesh.position.clone(), off = Math.sin(t * o.sp * c.S + o.ph) * o.amp; s.mesh.position.copy(s.base); if (o.move === 'x') s.mesh.position.x += off; else s.mesh.position.y += off + o.amp; c.refreshSolid(s); s.delta = s.mesh.position.clone().sub(old); }
      if (o.fall) { if (s.touched != null) { s.touched += dt; s.mesh.position.y = s.base.y + (s.touched > 0.6 ? -(s.touched - 0.6) * 12 : Math.sin(s.touched * 60) * 0.05); s.mesh.material = c.mat('#ff8fab', { opacity: Math.max(0.2, 1 - s.touched * 0.5) }); s.off = s.touched > 0.7; if (s.touched > 3.5) { s.touched = null; s.off = false; s.mesh.position.copy(s.base); s.mesh.material = c.mat('#ff8fab'); } c.refreshSolid(s); } }
    }
    for (var k = 0; k < course.spinners.length; k++) { var b = course.spinners[k]; b.rotation.y = t * b.userData.spin * c.S + b.userData.ph;
      // push the player off if the bar hits them
      var ang = b.rotation.y, dx = P.pos.x - b.position.x, dz = P.pos.z - b.position.z, along = dx * Math.cos(ang) - dz * Math.sin(ang), across = dx * Math.sin(ang) + dz * Math.cos(ang);
      if (Math.abs(along) < b.userData.r && Math.abs(across) < 0.75 && P.pos.y < b.position.y + 0.5 && P.pos.y + P.h > b.position.y - 0.3 && P.inv <= 0) { var push = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang)).multiplyScalar(across > 0 ? 1 : -1); P.vel.x = push.x * 16; P.vel.z = push.z * 16; P.vel.y = 8; P.inv = 0.5; c.AU.play('hit'); c.shake(0.4); } }
    for (var j = course.coins.length - 1; j >= 0; j--) { var cn = course.coins[j]; if (cn.userData.gem) cn.rotation.y += dt * 2.5; else cn.rotation.z += dt * 3; if (P.pos.distanceTo(cn.position) < 1.8) { coins++; G.score += cn.userData.gem ? 20 : 10; c.AU.play('coin'); c.burst(cn.position, cn.userData.gem ? ['#7ad3ff', '#ffffff', '#ff6fae'] : '#ffd84d', 14, 6, 0.18, 0.5); scene.remove(cn); course.coins.splice(j, 1); } }
    for (var sj = course.stars.length - 1; sj >= 0; sj--) { var sr = course.stars[sj]; sr.position.y = sr.userData.y0 + Math.sin(t * 3 + sj) * 0.25; if (P.pos.distanceTo(sr.position) < 2.2) { starsGot++; G.score += 150; c.AU.play('power'); c.burst(sr.position, ['#ffd84d', '#ffffff'], 40, 10, 0.25, 0.9); c.say('⭐ ' + (K ? '비밀 별!' : 'Secret star!'), starsGot + ' / ' + starsAll, 1.4); scene.remove(sr); course.stars.splice(sj, 1); G.emit('star', starsGot); } }
    if (course.arena) { var ar = course.arena;
      if (!course.bossOn && P.alive && Math.hypot(P.pos.x - ar.x, P.pos.z - ar.z) < ar.r - 2 && P.pos.y > ar.y - 1) { course.bossOn = true; var be = spawnEnemy({ boss: true, pos: new THREE.Vector3(ar.x, ar.y + 0.2, ar.z - 8) }); be.arena = true; scene.remove(be.mesh); be.mesh = golemModel(c, R.map); be.sc = 2.3; be.mesh.scale.setScalar(be.sc); be.mesh.position.copy(be.pos); scene.add(be.mesh); be.hp = be.maxHp = 1500 * (0.6 + R.difficulty * 0.2) * (R.bossSize === 3 ? 1.3 : R.bossSize === 1 ? 0.75 : 1); be.st = 'walk'; be.stT = 2.2; be.ph2 = 1;
        var ws = new THREE.Mesh(gemOct || (gemOct = new THREE.OctahedronGeometry(0.55)), c.mat('#ffd84d', { glow: 1, gi: 1 })); ws.position.set(0, 3.55, 0.1); ws.scale.setScalar(0.7); be.mesh.add(ws); be.weak = ws;
        var dz0 = emojiSprite(THREE, '💫', 1.4); dz0.position.y = 4.2; dz0.visible = false; be.mesh.add(dz0); be.dizzy = dz0;
        var mk = c.mesh(c.CYL, c.mat('#ff4d6d', { glow: 1, gi: 0.6, opacity: 0.45 }), 0, ar.y + 0.06, 0, 1, 0.05, 1); mk.castShadow = false; mk.visible = false; track(mk); be.marker = mk;
        var gName = K ? '크리스탈 골렘' : 'Crystal Golem'; c.bossUI.querySelector('.ze-bname').textContent = '👑 ' + gName; c.say('👑 ' + gName, K ? '점프 공격은 뛰어서 피하고, 어지러울 때 💫 쏘세요!' : 'Jump over its shockwave, shoot it while it’s dizzy 💫', 2.6); }
      if (course.bossOn && !course.bossDone && !bossE) { course.bossDone = true; course.finish = course.finAt; course.flag(new THREE.Vector3(course.finAt.x, ar.y, course.finAt.z), '#ff4d6d'); c.say('🏁 ' + (K ? '결승 깃발이 나타났어요!' : 'The finish flag appeared!'), '', 2); c.AU.play('power'); } }
    for (var q = 0; q < course.checks.length; q++) if (q > (course.check || 0) && P.pos.distanceTo(course.checks[q]) < 4.5) { course.check = q; c.say('🚩 ' + L.checkpoint, '', 1.2); c.AU.play('power'); c.burst(course.checks[q], ['#3fc6d9', '#ffffff'], 30, 10, 0.2, 0.8); G.emit('checkpoint', q); }
    if (P.pos.distanceTo(course.finish) < 5 && G.state === 'play') {
      c.AU.play('win'); G.score += Math.max(0, 500 - Math.round(runT * 3)) + coins * 10;
      if (TRIAL && level >= Math.max(1, R.levels)) { var med = runT <= trialPar ? 3 : runT <= trialPar * 1.35 ? 2 : 1, key = 'zany.trial.' + R.title, old = 0; try { old = +localStorage.getItem(key) || 0; } catch (e) {} var rec = !old || runT < old; if (rec) { try { localStorage.setItem(key, String(runT)); } catch (e) {} saveGhost(); }
        c.endScreen(true, { stars: med, line: ['', '🥉 ', '🥈 ', '🥇 '][med] + (K ? ['', '동메달', '은메달', '금메달'][med] : ['', 'Bronze', 'Silver', 'Gold'][med]) + ' · ' + fmtT2(runT) + (rec ? (K ? ' · 🏆 새 기록!' : ' · 🏆 New record!') : ''), stats: [[L.time, fmtT2(runT)], [K ? '최고 기록' : 'Best', fmtT2(rec ? runT : old)], [K ? '🥇 목표' : '🥇 Target', fmtT2(trialPar)], [L.deaths, deaths]] }); return; }
      if (ADV && level >= Math.max(1, R.levels)) { c.endScreen(true, { stars: starsAll ? Math.max(1, Math.min(3, 1 + Math.round(starsGot / starsAll * 2))) : 3, line: '⭐ ' + starsGot + ' / ' + starsAll + (K ? ' 비밀 별' : ' secret stars') + (starsGot >= starsAll && starsAll ? (K ? ' · 전부 찾았어요!' : ' · You found them all!') : ''), stats: [[L.time, fmtT(runT)], ['💎', coins], ['⭐', starsGot + ' / ' + starsAll], [L.score, G.score]] }); return; }
      if (level >= Math.max(1, R.levels)) { c.endScreen(true, { stars: deaths === 0 ? 3 : deaths < 4 ? 2 : 1, stats: statsList() }); return; }
      level++; G.level = level; c.say('🏁 ' + L.levelClear, L.level + ' ' + level, 2.2); clearWorld(); course = { spinners: [], patrol: [], stars: [] }; buildCourse(); course.check = 0; scene.add(P.mesh); bots.forEach(function (b) { scene.add(b.mesh); }); spawnPatrols(); respawn(); G.emit('level', level);
    }
    if (P.pos.y < -5 && P.alive) { if (TRIAL) { runT += 3; c.feedMsg('⏱ +3s'); } deaths++; c.AU.play('hurt'); c.burst({ x: P.pos.x, y: -4, z: P.pos.z }, ['#ffffff', R.color], 20, 8, 0.2, 0.6); respawn(); c.say('💫', '', 0.6); }
  }
  // time trial ghost: your best run, see-through, racing beside you
  function ghostKey() { return 'zany.trialghost.' + R.title + '.' + R.difficulty + '.' + (R.course || '') + '.' + R.size; }
  function stepGhost(dt) {
    ghostT -= dt; if (ghostT <= 0 && ghostRec.length < 4000) { ghostT = 0.1; ghostRec.push([level, Math.round(P.pos.x * 10) / 10, Math.round(P.pos.y * 10) / 10, Math.round(P.pos.z * 10) / 10]); }
    if (!ghostRun) return;
    if (!ghostM) { ghostM = new THREE.Group(); var gm = c.mat('#ffffff', { opacity: 0.38, glow: 1, gi: 0.4 }); c.mesh(c.BOX, gm, 0, 1.0, 0, 0.9, 1.4, 0.6, ghostM); c.mesh(c.BOX, gm, 0, 2.0, 0, 0.8, 0.7, 0.7, ghostM); var gs = emojiSprite(THREE, '👻', 0.9); gs.position.y = 3; ghostM.add(gs); ghostM.traverse(function (o) { if (o.isMesh) o.castShadow = false; }); scene.add(ghostM); }
    var k = runT / 0.1, i0 = Math.floor(k), a = ghostRun[Math.min(i0, ghostRun.length - 1)], b = ghostRun[Math.min(i0 + 1, ghostRun.length - 1)], f = k - i0;
    ghostM.visible = a[0] === level && b[0] === level && i0 < ghostRun.length - 1; if (!ghostM.parent) scene.add(ghostM);
    if (ghostM.visible) { ghostM.position.set(a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3] + (b[3] - a[3]) * f); var gdx = b[1] - a[1], gdz = b[3] - a[3]; if (gdx * gdx + gdz * gdz > 0.001) ghostM.rotation.y = Math.atan2(gdx, gdz); }
  }
  function saveGhost() { try { localStorage.setItem(ghostKey(), JSON.stringify(ghostRec)); } catch (e) {} }
  // @api game.ghost() | Time trial: your best run's ghost (null before your first finish) and this run's recording. | game.on('start', () => { if (game.ghost().best) game.say('👻 Beat your ghost!'); });
  G.ghost = function () { return { best: ghostRun ? ghostRun.length : null, rec: ghostRec.length, style: course && course.style }; };
  function spawnPatrols() { if (!course) return; course.patrol.forEach(function (p) { spawnEnemy({ patrol: p, pos: new THREE.Vector3(p.x, p.y, p.z) }); }); }

  // ---------- each frame ----------
  var timeLeft = 0;
  function update(dt, realDt) {
    for (var ti = timers.length - 1; ti >= 0; ti--) { timers[ti].t -= dt; if (timers[ti].t <= 0) { var f = timers[ti].f; timers.splice(ti, 1); f(); } }
    var lk = c.takeLook(), s = 0.0042 * c.sens();
    var rotating = c.isLocked() || c.mouse.down || c.touch;
    if (rotating) { yaw -= lk.x * s; pitch = c.clamp(pitch + lk.y * s * (M.view === 'first' ? -1 : 1), M.view === 'first' ? -1.35 : -0.35, M.view === 'first' ? 1.35 : 1.25); }
    if (P.alive) movePlayer(dt);
    if (P.inv > 0) P.inv -= dt; if (P.shield > 0) P.shield -= dt; if (P.fast > 0) P.fast -= dt; if (P.dbl > 0) P.dbl -= dt; if (P.cool > 0) P.cool -= dt;
    var wantFire = armed && ((c.mouse.down && c.mouse.btn === 0 && (c.isLocked() || BL && M.view === 'third' && c.mouse.moved < 6 && false)) || c.keys().KeyF || c.tbtns.fire || autoFire);
    if (wantFire) playerShoot();
    if (SOC) { stepSoccer(dt); drawMap(); }
    else if (ESC) { stepEscape(dt); stepEnemies(dt); stepBots(dt); if (armed) stepBullets(dt); stepPickups(dt); drawMap(); }
    else if (BL) { stepEnemies(dt); stepBots(dt); stepBullets(dt); stepPickups(dt); stepWaves(dt); drawMap(); }
    else if (TRIAL && trialCD > 0) { var n0 = Math.ceil(trialCD); trialCD -= dt; P.pos.copy(course.checks[0]); P.vel.set(0, 0, 0); var n1 = Math.ceil(trialCD); if (n1 !== n0) { if (n1 > 0) { c.say(String(n1), '', 0.8); c.AU.play('beep'); } else { c.say(K ? '출발!' : 'GO!', ghostRun ? (K ? '👻 내 유령을 이겨요!' : '👻 Beat your ghost!') : '', 0.9); c.AU.play('go'); } } }
    else { if (TRIAL) stepGhost(dt); stepCourse(dt); runT += dt; if (enemies.length) stepEnemies(dt); if (armed) stepBullets(dt); if (ADV) stepPickups(dt); }
    if (WALL) stepBuild(dt);
    if (R.timer && G.state === 'play' && !SOC) { timeLeft -= dt; if (timeLeft <= 0) { if (BL) c.endScreen(true, { stars: 2, stats: statsList(), line: K ? '시간 끝! 살아남았어요!' : 'Time! You survived!' }); else c.endScreen(false, { stats: statsList() }); } }
    placeCamera(dt);
    drawHud();
  }
  var autoFire = false;
  function movePlayer(dt) {
    var inp = c.moveInput(), keys = c.keys(), spd = (BL ? 9 : 10) * (P.fast > 0 ? 1.5 : 1) * (P.spdUp || 1);
    var fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    var want = fwd.multiplyScalar(inp.y).add(right.multiplyScalar(inp.x)); if (want.lengthSq() > 1) want.normalize();
    var accel = P.onGround ? 14 : 5;
    P.vel.x = c.damp(P.vel.x, want.x * spd, accel, dt); P.vel.z = c.damp(P.vel.z, want.z * spd, accel, dt);
    var jump = keys.Space || c.tbtns.jump;
    if (jump && !P.jumpHeld) {
      if (P.onGround) { P.vel.y = 13.5; P.jumps = 1; c.AU.play('jump'); c.count.jump++; }
      else if (R.doubleJump && P.jumps < 2) { P.vel.y = 12; P.jumps = 2; c.AU.play('jump'); c.burst({ x: P.pos.x, y: P.pos.y, z: P.pos.z }, '#ffffff', 10, 5, 0.15, 0.4); }
    }
    P.jumpHeld = jump;
    if (R.jetpack && jump && !P.onGround && P.vel.y < 6 && P.fuel > 0) { P.vel.y += 40 * dt; P.fuel -= dt * 0.6; if (Math.random() < 0.6) c.burst({ x: P.pos.x, y: P.pos.y + 0.6, z: P.pos.z }, ['#ff6a00', '#ffd84d'], 2, 3, 0.15, 0.3, -2); }
    if (P.onGround) P.fuel = Math.min(1, P.fuel + dt);
    P.vel.y -= grav * dt; if (P.vel.y < -40) P.vel.y = -40;
    var prevY = P.pos.y;
    P.pos.x += P.vel.x * dt; P.pos.z += P.vel.z * dt; P.pos.y += P.vel.y * dt;
    collide(P, prevY);
    if (P.plat) { var o = P.plat.opt; if (o.bounce) { P.vel.y = o.bounce; P.onGround = false; c.AU.play('jump'); c.burst({ x: P.pos.x, y: P.pos.y, z: P.pos.z }, '#b28bff', 12, 7, 0.18, 0.5); }
      if (o.fall && P.plat.touched == null) P.plat.touched = 0; if (P.plat.delta) { P.pos.add(P.plat.delta); } if (P.onGround && P.vel.y <= 0) P.jumps = 0; }
    if (P.onGround) P.jumps = 0;
    if (BL) { P.pos.x = c.clamp(P.pos.x, -arena + 1, arena - 1); P.pos.z = c.clamp(P.pos.z, -arena + 1, arena - 1); }
    P.mesh.position.copy(P.pos);
    var moving = Math.hypot(P.vel.x, P.vel.z);
    var face = (c.isShift() || M.view === 'first' || (BL && !SOC && (c.isLocked() || c.touch))) ? yaw + Math.PI : moving > 0.5 ? Math.atan2(P.vel.x, P.vel.z) : null;
    if (BL && !SOC && (c.mouse.down || c.keys().KeyF || c.tbtns.fire)) face = yaw + Math.PI;
    if (face != null) P.mesh.rotation.y += c.angDiff(P.mesh.rotation.y, face) * Math.min(1, dt * 14);
    P.walkT += dt; if (window.ZanyAvatar) window.ZanyAvatar.animate(P.body, P.walkT, Math.min(1, moving / 8));
    if (armed) { var arm = P.body.getObjectByName && P.body.getObjectByName('armR'); var isSw = P.weapon === 'sword'; if (arm) { arm.rotation.x = isSw ? -0.6 - Math.sin(slash * Math.PI) * 2.2 : -1.45 - pitch * 0.5 + kick * 0.3; arm.rotation.z = isSw ? slash * 0.9 : 0; } kick = Math.max(0, kick - dt * 8); slash = Math.max(0, slash - dt * 4.5);
      var ug = P.mesh.userData; if (ug.gun) ug.gun.visible = !isSw; if (ug.sword) ug.sword.visible = isSw; }
    P.mesh.visible = M.view !== 'first' && (P.inv <= 0 || Math.sin(G.t * 30) > 0 || P.shield > 0);
    if (P.shield > 0 && !P.bubble) { P.bubble = c.mesh(c.SPH, c.mat('#7ad3ff', { glow: 1, gi: 0.4, opacity: 0.3 }), 0, 1.2, 0, 3, 3, 3, P.mesh); P.bubble.castShadow = false; }
    if (P.shield <= 0 && P.bubble) { P.mesh.remove(P.bubble); P.bubble = null; }
    if (P.fast > 0 && Math.random() < 0.3 && moving > 3) c.burst({ x: P.pos.x, y: P.pos.y + 0.2, z: P.pos.z }, '#8ee05a', 1, 2, 0.15, 0.3);
  }
  var camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  function placeCamera(dt) {
    var head = new THREE.Vector3(P.pos.x, P.pos.y + 1.9, P.pos.z);
    if (M.view === 'first') { cam.position.copy(head); var dir = new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)); cam.lookAt(head.clone().add(dir)); cam.fov = c.damp(cam.fov, P.fast > 0 ? 80 : 72, 5, dt); cam.updateProjectionMatrix(); return; }
    var aim = armed && (c.isShift() || c.isLocked() || c.touch), tallV = innerHeight > innerWidth * 1.1, side = aim ? (c.touch ? (tallV ? 0.45 : 0.9) : 1.4) : 0, dist = aim ? (c.touch ? (tallV ? 8.5 : 7) : 5.5) : camD * (tallV ? 1.25 : 1);
    var off = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist);
    var rightV = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(side);
    var want = head.clone().add(off).add(rightV);
    // don't go through walls: pull in if a box is in the way
    var dirV = want.clone().sub(head), len = dirV.length(); dirV.normalize(); var rc = new THREE.Ray(head, dirV), hitP = new THREE.Vector3();
    for (var i = 0; i < c.solids.length; i++) { var b = c.solids[i].box; if (b.containsPoint(head)) continue; if (rc.intersectBox(b, hitP)) { var d = hitP.distanceTo(head); if (d < len) len = Math.max(1.2, d - 0.3); } }
    want.copy(head).addScaledVector(dirV, len); if (want.y < 0.4) want.y = 0.4;
    camPos.lerp(want, 1 - Math.exp(-18 * dt)); if (camPos.distanceTo(want) > 20) camPos.copy(want);
    cam.position.copy(camPos); camLook.copy(head).add(rightV); cam.lookAt(camLook);
    cam.fov = c.damp(cam.fov, P.fast > 0 ? 78 : 65, 5, dt); cam.updateProjectionMatrix();
  }
  function drawHud() {
    hudHp.firstChild.style.width = Math.max(0, P.hp / P.maxHp * 100) + '%';
    var parts = [];
    if (SOC) parts.push('<span class="ze-pill" style="font-size:20px">🔵 ' + goalsUs + ' : ' + goalsThem + ' 🔴</span>', '<span class="ze-pill">⏱ ' + fmtT(Math.max(0, matchT)) + '</span>', '<span class="ze-pill">' + L.level + ' ' + level + '/' + Math.max(1, R.levels) + '</span>');
    else if (ESC) parts.push('<span class="ze-pill">🔑 ' + keysGot + ' / ' + keysAll + '</span>', '<span class="ze-pill">⏱ ' + fmtT(escT) + '</span>', '<span class="ze-pill">' + L.level + ' ' + level + '/' + Math.max(1, R.levels) + '</span>');
    else if (WALL) { parts.push('<span class="ze-pill">💎 ' + Math.max(0, Math.ceil(core ? core.hp : 0)) + '</span>', '<span class="ze-pill">🧱 ' + bricks + '</span>', '<span class="ze-pill">' + L.wave + ' ' + Math.max(1, wave) + '</span>', between > 0 && wave ? '<span class="ze-pill" style="background:#ffd84d;color:#1d1b26">' + (K ? '🧱 쌓기 ' : '🧱 Build ') + Math.ceil(between) + '</span>' : ''); }
    else if (BL) { parts.push('<span class="ze-pill">⭐ ' + G.score + '</span>', '<span class="ze-pill">' + L.wave + ' ' + Math.max(1, wave) + (R.levels ? ' · ' + L.level + ' ' + level + '/' + R.levels : '') + '</span>'); }
    else if (ADV) { parts.push('<span class="ze-pill">💎 ' + coins + '</span>', '<span class="ze-pill">⭐ ' + starsGot + ' / ' + starsAll + '</span>', '<span class="ze-pill">' + L.level + ' ' + level + '/' + Math.max(1, R.levels) + '</span>'); }
    else if (TRIAL) { parts.push('<span class="ze-pill" style="font-size:1.25em">⏱ ' + fmtT2(runT) + '</span>', '<span class="ze-pill">🥇 ' + fmtT2(trialPar) + '</span>', '<span class="ze-pill">' + L.level + ' ' + level + '/' + Math.max(1, R.levels) + '</span>'); }
    else { parts.push('<span class="ze-pill">⏱ ' + fmtT(runT) + '</span>', '<span class="ze-pill">🪙 ' + coins + '</span>', '<span class="ze-pill">' + L.level + ' ' + level + '/' + Math.max(1, R.levels) + '</span>'); }
    if (R.timer) parts.push('<span class="ze-pill">⏳ ' + fmtT(Math.max(0, timeLeft)) + '</span>');
    var h = parts.join(''); if (hudRow._h !== h) { hudRow.innerHTML = h; hudRow._h = h; }
    var w = WEAPONS[P.weapon], ws = (armed ? '<span class="ze-pill">' + w.icon + ' ' + w[R.lang] + (w.ammo !== Infinity ? ' · ' + (P.ammo[P.weapon] || 0) : '') + '</span>' : '') + (P.shield > 0 ? '<span class="ze-pill">🛡️ ' + Math.ceil(P.shield) + '</span>' : '') + (P.fast > 0 ? '<span class="ze-pill">👟 ' + Math.ceil(P.fast) + '</span>' : '') + (P.dbl > 0 ? '<span class="ze-pill">💪 ' + Math.ceil(P.dbl) + '</span>' : '') + (TRIAL ? '' : '<span class="ze-pill">❤️ ' + lives + '</span>') + (R.jetpack ? '<span class="ze-pill">🎒 ' + Math.round(P.fuel * 100) + '%</span>' : '');
    if (hudW._h !== ws) { hudW.innerHTML = ws; hudW._h = ws; }
    cross.style.display = armed && G.state === 'play' && (c.isShift() || c.isLocked() || c.touch || M.view === 'first' || BL) ? 'block' : 'none';
    hint.style.display = BL && M.view === 'first' && !c.isLocked() && !c.touch && G.state === 'play' ? 'block' : 'none';
  }
  function drawMap() {
    var W = 150, s = W / 2 / 45; mctx.clearRect(0, 0, W, W); mctx.save(); mctx.beginPath(); mctx.arc(75, 75, 74, 0, 7); mctx.clip();
    mctx.translate(75, 75); mctx.rotate(yaw);
    var dot = function (x, z, col, r) { mctx.fillStyle = col; mctx.beginPath(); mctx.arc((x - P.pos.x) * s, (z - P.pos.z) * s, r, 0, 7); mctx.fill(); };
    pickups.forEach(function (p) { dot(p.pos.x, p.pos.z, '#ffd84d', 3); });
    if (SOC && ball) { dot(ball.pos.x, ball.pos.z, '#ffffff', 5); team.forEach(function (t) { dot(t.pos.x, t.pos.z, t.side < 0 ? '#7ad3ff' : '#ff4d6d', 3.5); }); }
    if (ESC && maze) { maze.keys.forEach(function (k) { dot(k.p.x, k.p.z, '#ffd84d', 4.5); }); dot(maze.exit.x, maze.exit.z, keysGot >= keysAll ? '#3fd17a' : '#e63946', 5.5); }
    enemies.forEach(function (e) { dot(e.pos.x, e.pos.z, e.boss ? '#ff6fae' : '#ff4d6d', e.boss ? 6 : 3); });
    bots.forEach(function (b) { if (b.alive) dot(b.pos.x, b.pos.z, '#7ad3ff', 3.5); });
    mctx.restore(); mctx.fillStyle = '#fff'; mctx.beginPath(); mctx.moveTo(75, 68); mctx.lineTo(70, 80); mctx.lineTo(80, 80); mctx.fill();
  }

  // ---------- setup and teardown ----------
  function clearWorld() {
    objs.forEach(function (o) { scene.remove(o); }); objs = [];
    c.solids.length = 0;
    enemies.forEach(function (e) { scene.remove(e.mesh); }); enemies = [];
    bullets.forEach(function (b) { scene.remove(b.mesh); }); bullets = [];
    ebullets.forEach(function (b) { scene.remove(b.mesh); }); ebullets = [];
    pickups.forEach(function (p) { scene.remove(p.mesh); }); pickups = [];
    bossE = null; c.bossUI.style.display = 'none';
  }
  M.clear = function () { clearWorld(); bots.forEach(function (b) { b.tag.remove(); }); bots = []; timers = []; };
  M.coach = function () {
    var T = c.touch, en = (NAMES_EN[R.enemy] || R.enemy), mv = function (k, e) { return { t: '🕹️ ' + (K ? k : e), done: function () { return P && Math.hypot(P.pos.x - P.start0.x, P.pos.z - P.start0.z) > 4; } }; };
    if (BB) return { goal: K ? '빨간 팀보다 점수를 많이 내요! (멀리서 넣으면 3점)' : 'Score more points than the red team! (From far away it counts 3)',
      steps: [mv(T ? '왼쪽 조이스틱으로 공에게 달려가요' : 'WASD로 공에게 달려가요', T ? 'Run to the ball with the left stick' : 'Run to the ball with WASD'), { t: '🏀 ' + (K ? (T ? '빨간 골대를 보고 🏀 버튼으로 슛!' : '빨간 골대를 보고 F나 클릭으로 슛!') : (T ? 'Face the red hoop and shoot with 🏀' : 'Face the red hoop, shoot with F or click')), done: function () { return c.count.kick > 0; } }, { t: '🎯 ' + (K ? '가까울수록 잘 들어가요' : 'Closer shots go in more often'), max: 7 }] };
    if (SOC) return { goal: K ? '빨간 팀보다 골을 많이 넣어요! (⏱ 시간 안에)' : 'Score more goals than the red team before time runs out!',
      steps: [mv(T ? '왼쪽 조이스틱으로 공에게 달려가요' : 'WASD로 공에게 달려가요', T ? 'Run to the ball with the left stick' : 'Run to the ball with WASD'), { t: '⚽ ' + (K ? (T ? '⚽ 버튼으로 차요' : 'F나 클릭으로 차요') : (T ? 'Kick with the ⚽ button' : 'Kick with F or click')), done: function () { return c.count.kick > 0; } }, { t: '🥅 ' + (K ? '빨간 골대 쪽으로 차서 골!' : 'Kick it into the red goal!'), max: 8 }] };
    if (ESC) return { goal: K ? '🔑 열쇠를 다 모으고 문으로 탈출해요! 잡히지 마요' : 'Find every 🔑 key, then escape through the door. Don’t get caught!',
      steps: [mv(T ? '왼쪽 조이스틱으로 움직여요' : 'Move with WASD', T ? 'Move with the left stick' : 'Move with WASD'), { t: '🗺️ ' + (K ? '지도에 노란 점이 열쇠예요' : 'Yellow dots on the map are keys'), done: function () { return keysGot > 0; }, max: 14 }] };
    if (WALL) return { goal: K ? '💎 가운데 크리스탈을 지켜요! 웨이브 사이에 🧱 벽을 쌓아요' : 'Protect the 💎 crystal! Build 🧱 walls between waves',
      steps: [mv(T ? '왼쪽 조이스틱으로 움직여요' : 'Move with WASD', T ? 'Move with the left stick' : 'Move with WASD'), { t: '🧱 ' + (K ? (T ? '🧱 버튼으로 벽을 놓아요' : 'B를 눌러 앞에 벽을 놓아요') : (T ? 'Place a wall with the 🧱 button' : 'Press B to place a wall in front')), done: function () { return (c.count.build || 0) > 0; } }, { t: '🔫 ' + (K ? (T ? '🔫 버튼으로 쏴요' : '클릭해서 쏴요') : (T ? 'Shoot with the 🔫 button' : 'Click to shoot')), done: function () { return c.count.shoot > 0; } }] };
    if (BL) { var sw = R.weapons[0] === 'sword';
      return { goal: R.levels ? (K ? '모든 ' + (NAMES_KO[R.enemy] || '적') + '을 터뜨리고 레벨 ' + R.levels + '개를 깨요!' : 'Pop the ' + en + ' and clear ' + R.levels + ' levels!') : (K ? '최대한 오래 살아남아요!' : 'Survive as long as you can!'),
        steps: [mv(T ? '왼쪽 조이스틱으로 움직여요' : 'Move with WASD', T ? 'Move with the left stick' : 'Move with WASD'),
          armed ? { t: (sw ? '🗡️ ' : '🔫 ') + (K ? (T ? (sw ? '🗡️' : '🔫') + ' 버튼으로 공격해요' : '클릭해서 ' + (sw ? '휘둘러요' : '쏴요')) : (T ? 'Attack with the ' + (sw ? '🗡️' : '🔫') + ' button' : 'Click to ' + (sw ? 'swing' : 'shoot'))), done: function () { return c.count.shoot > 0; } } : null,
          { t: '⬆️ ' + (K ? (T ? '⬆ 버튼으로 점프' : '스페이스로 점프') : (T ? 'Jump with the ⬆ button' : 'Jump with Space')), done: function () { return c.count.jump > 0; } }].filter(Boolean) }; }
    if (ADV) return { goal: K ? '💎 보석을 모으고, ⭐ 비밀 별을 찾고, 끝에서 👑 보스를 물리쳐요!' : 'Grab 💎 gems, find the secret ⭐ stars, and beat the 👑 boss at the end!',
      steps: [mv(T ? '왼쪽 조이스틱으로 움직여요' : 'Move with WASD', T ? 'Move with the left stick' : 'Move with WASD'), { t: '⬆️ ' + (K ? (T ? '⬆ 버튼으로 점프' : '스페이스로 점프') : (T ? 'Jump with the ⬆ button' : 'Jump with Space')), done: function () { return c.count.jump > 0; } }, { t: '⭐ ' + (K ? '옆에 반짝이는 발판에 비밀 별이 있어요' : 'Secret stars hide on see-through side platforms'), done: function () { return starsGot > 0; }, max: 12 }] };
    if (TRIAL) return { goal: K ? '⏱ 최대한 빨리 결승선까지! 떨어지면 +3초' : '⏱ Reach the finish as fast as you can! Falling adds 3 seconds',
      steps: [mv(T ? '왼쪽 조이스틱으로 달려요' : 'Run with WASD', T ? 'Run with the left stick' : 'Run with WASD'), { t: '⬆️ ' + (K ? (T ? '⬆ 버튼으로 점프' : '스페이스로 점프') : (T ? 'Jump with the ⬆ button' : 'Jump with Space')), done: function () { return c.count.jump > 0; } }, { t: '🥇 ' + (K ? '목표 시간보다 빨리 들어오면 금메달!' : 'Beat the target time for gold!'), max: 6 }] };
    return { goal: K ? '🏁 끝까지 점프해서 가요!' + (R.coins ? ' 🪙 동전도 모아요' : '') : 'Jump all the way to the 🏁 finish!' + (R.coins ? ' Grab 🪙 coins too' : ''),
      steps: [mv(T ? '왼쪽 조이스틱으로 움직여요' : 'Move with WASD', T ? 'Move with the left stick' : 'Move with WASD'), { t: '⬆️ ' + (K ? (T ? '⬆ 버튼으로 점프' : '스페이스로 점프') : (T ? 'Jump with the ⬆ button' : 'Jump with Space')), done: function () { return c.count.jump > 0; } }, { t: '🚩 ' + (K ? '깃발에 닿으면 거기서 다시 시작해요' : 'Touch a flag to save your spot'), max: 6 }] };
  };
  M.begin = function () {
    level = 1; wave = 0; lives = R.lives; deaths = 0; coins = 0; runT = 0; G.level = 1; timeLeft = R.timer; trialPar = 0; trialCD = TRIAL ? 3.2 : 0; ghostRec = []; ghostT = 0; ghostRun = null; if (ghostM) { scene.remove(ghostM); ghostM = null; } if (TRIAL) try { var gr = JSON.parse(localStorage.getItem(ghostKey()) || 'null'); if (Array.isArray(gr) && gr.length > 5) ghostRun = gr; } catch (e) {}
    starsGot = 0; starsAll = 0; walls = []; bricks = WALL ? 8 : 0; if (BL) buildArena(); else { course = { spinners: [], patrol: [], stars: [] }; buildCourse(); course.check = 0; }
    P = makePlayer(); M.player = P; if (ESC) P.pos.copy(maze.start); P.mesh.position.copy(P.pos); P.start0 = P.pos.clone(); yaw = 0; pitch = M.view === 'first' ? 0 : ESC ? (innerHeight > innerWidth * 1.1 ? 1.0 : 0.75) : 0.25; escT = 0; escSpawnT = 2;
    if (!BL) { P.pos.set(0, 0.5, 0); } if (WALL) P.pos.set(0, 0.1, -7);
    camPos.set(0, 6, 9);
    if (!SOC) makeBots(); spawnPatrols();
    if (SOC) { between = 0; goalsUs = 0; goalsThem = 0; stealsN = 0; blocksN = 0; matchT = R.timer || (BB ? 120 : 150); makeTeam(); kickoff(false); camD = 10; pitch = 0.42; c.say((BB ? '🏀 ' : '⚽ ') + (K ? (BB ? '점프볼!' : '킥오프!') : (BB ? 'Tip off!' : 'Kick off!')), BB ? (K ? '빨간 골대에 넣어요' : 'Shoot at the red hoop') : K ? '빨간 골대에 골을 넣어요' : 'Score in the red goal', 2.2); }
    else if (ESC) { between = 0; c.say('🔑 ' + (K ? '열쇠 ' + keysAll + '개를 찾아요!' : 'Find ' + keysAll + ' keys!'), R.title, 2.4); }
    else if (WALL) { between = 9; c.say('🧱 ' + (K ? '벽을 쌓아 크리스탈을 지켜요!' : 'Build walls around the crystal!'), K ? (c.touch ? '🧱 버튼' : 'B 키') + '로 벽을 놓아요 · 첫 웨이브까지 9초' : (c.touch ? 'Tap 🧱' : 'Press B') + ' to place a wall · first wave in 9 s', 3); }
    else if (BL) { between = 2.2; c.say(L.ready, R.title, 2); } else c.say('🏁 ' + L.go, L.level + ' 1', 1.4);
  };
  M.update = update;
  M.idle = function (dt) { // slow spin around the world behind the title screen
    if (!P) { if (!objs.length) { if (BL) buildArena(); else { course = { spinners: [], patrol: [], stars: [] }; buildCourse(); } } var t = performance.now() / 1000; cam.position.set(Math.cos(t * 0.1) * 40, 18, Math.sin(t * 0.1) * 40 + (BL ? 0 : -40)); cam.lookAt(0, 2, BL ? 0 : -40); return; }
    if (G.state === 'pause') return;
    if (G.state === 'won' || G.state === 'over') { var t2 = performance.now() / 1000; cam.position.lerp(new THREE.Vector3(P.pos.x + Math.cos(t2 * 0.3) * 9, P.pos.y + 4, P.pos.z + Math.sin(t2 * 0.3) * 9), 0.05); cam.lookAt(P.pos.x, P.pos.y + 1.5, P.pos.z); if (window.ZanyAvatar && P.body) window.ZanyAvatar.animate(P.body, t2, 0); }
  };
  M.key = function (code) {
    if (G.state !== 'play') return;
    if (armed && (code === 'KeyQ' || /^Digit[1-6]$/.test(code))) {
      var have = ['blaster'].concat(Object.keys(P.ammo).filter(function (k) { return P.ammo[k] > 0; }));
      if (code === 'KeyQ') P.weapon = have[(have.indexOf(P.weapon) + 1) % have.length];
      else { var w = ['blaster', 'shotgun', 'laser', 'rocket', 'freeze', 'sword'][+code.slice(5) - 1]; if (have.indexOf(w) >= 0) P.weapon = w; }
      c.AU.play('click');
    }
    if (code === 'KeyV' && BL) { M.view = M.view === 'first' ? 'third' : 'first'; if (M.view === 'first') c.lockMouse(); }
  };
  M.tbtn = function (n, down) { if (n === 'swap' && down) M.key('KeyQ'); };
  M.drag = true;
  M.mouseDown = function (e) { if (armed && e.button === 0 && !c.isLocked() && BL && M.view === 'third') { autoFire = true; } };
  M.mouseUp = function () { autoFire = false; };
  // @api game.player() | The player: .pos (where), .vel (speed, set .vel.y to jump), .hp and .maxHp (health). | game.on('update', () => { const p = game.player(); if (p.pos.y > 20) game.say('So high!'); });
  G.player = function () { return P; };
  // @api game.addPickup(kind, x, z) | Drop an item: heart, shield, fast, dbl (double damage), or a weapon: shotgun, laser, rocket, freeze, sword. | game.on('kill', e => { if (Math.random() < 0.3) game.addPickup('heart', e.pos.x, e.pos.z); });
  G.addPickup = function (k, x, z) { k = { speed: 'fast', double: 'dbl', health: 'heart' }[k] || k; if (!PK[k]) return null; var pk = dropPickup({ x: x != null ? x : P.pos.x, z: z != null ? z : P.pos.z - 4 }, k); return pk; };
  // @api game.enemies() | A list of the enemies now. Each has .pos, .hp, .type, .boss. | game.on('update', () => { game.enemies().forEach(e => { if (e.pos.y < 0) e.hp = 0; }); });
  G.enemies = function () { return enemies; };
  G.soccer = function () { return ball && { ball: ball.pos.clone(), us: goalsUs, them: goalsThem, time: matchT, steals: stealsN, blocks: blocksN, rivalShoot: function () { var rv = null, bd0 = 1e9; team.forEach(function (t) { if (t.side > 0) { var d0 = t.pos.distanceTo(P.pos); if (d0 < bd0) { bd0 = d0; rv = t; } } }); if (!rv || !BB) return false; ball.pos.set(rv.pos.x, 1, rv.pos.z); ball.vel.set(0, 0, 0); shootAt(fld.hoops[0], rv, 0.4); return true; }, team: team.map(function (t) { return { side: t.side, x: t.pos.x, z: t.pos.z }; }), kick: function (x, z, p) { kickBall(new THREE.Vector3(x, 0, z).normalize(), p || 25, 'me'); }, place: function (x, z) { ball.pos.set(x, ball.r, z); ball.vel.set(0, 0, 0); }, shoot: BB ? function (err) { shootAt(fld.hoops[1], 'me', err || 0); } : null, three: BB ? fld.three : null }; };
  G.maze = function () { return maze && { keys: maze.keys.map(function (k) { return k.p.clone(); }), exit: maze.exit.clone(), start: maze.start.clone(), got: keysGot, all: keysAll }; };
  return M;
}

// ================================================================ RACER: karts on a loop track
// paint a monster in the kid's colour (keeps eyes and glowing bits)
function tintEnemy(THREE, m, col) {
  var tc = new THREE.Color(col), hsl = {}, cache = {};
  m.traverse(function (o) { if (!o.isMesh || !o.material || !o.material.color) return; var mt = o.material; if (mt.emissive && mt.emissiveIntensity > 0.2 && mt.emissive.getHex() !== 0) return;
    mt.color.getHSL(hsl); if (hsl.l < 0.12 || hsl.l > 0.93) return; var k = mt.uuid; if (!cache[k]) { cache[k] = mt.clone(); cache[k].color.lerp(tc, 0.8); } o.material = cache[k]; });
}
// an emoji picture that always faces the camera (pickups in racer / defense)
var EMOJI_TX = {};
function emojiSprite(THREE, emoji, size) {
  var tx = EMOJI_TX[emoji]; if (!tx) { var cv = document.createElement('canvas'); cv.width = cv.height = 128; var g2 = cv.getContext('2d'); g2.font = '100px serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText(emoji, 64, 70); tx = EMOJI_TX[emoji] = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; }
  var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false })); sp.scale.setScalar(size || 2); return sp;
}
var PICK_ICON = { heart: '❤️', shield: '🛡️', fast: '⚡', dbl: '💥' };
MODES.racer = function (c) {
  var THREE = c.THREE, G = c.G, R = c.R, L = c.L, K = c.K, scene = c.scene, cam = c.cam;
  var M = { view: 'third', shiftLock: false, drag: false, player: null };
  var objs = [], karts = [], items = [], pads = [], shots = [], drops = [], bons = [], track = null, me = null, level = 1, cd = 0, fin = [], camPos = new THREE.Vector3(), raceT = 0;
  // kart ghost: your best race on this track, see-through, driving beside you
  var kgRec = [], kgRun = null, kgM = null, kgT = 0, kgMem = {};
  function kgKey() { return 'zany.kartghost.' + R.title + '.' + R.difficulty + '.' + R.map + '.' + R.laps + '.' + level + '.' + (R.size || 2); }
  function kgLoad() { kgRec = []; kgT = 0; kgRun = kgMem[kgKey()] || null; if (!kgRun) try { var g = JSON.parse(localStorage.getItem(kgKey()) || 'null'); if (g && Array.isArray(g.p) && g.p.length > 5) kgRun = g; } catch (e) {} if (kgM) { scene.remove(kgM); kgM = null; } }
  function kgSave(t) { if (kgRun && kgRun.t <= t) return false; var g = { t: t, p: kgRec }; kgMem[kgKey()] = g; try { localStorage.setItem(kgKey(), JSON.stringify(g)); } catch (e) {} return true; }
  function kgStep(dt) {
    kgT -= dt; if (kgT <= 0 && kgRec.length < 6000 && !me.done) { kgT = 0.1; kgRec.push([Math.round(me.pos.x * 10) / 10, Math.round(me.pos.z * 10) / 10, Math.round(me.yaw * 100) / 100]); }
    if (!kgRun) return;
    if (!kgM) { kgM = kartModel('#ffffff', false); kgM.traverse(function (o) { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.35; o.material.depthWrite = false; o.castShadow = false; } }); var gs = emojiSprite(THREE, '👻', 1.1); gs.position.y = 3.2; kgM.add(gs); scene.add(kgM); }
    var P = kgRun.p, k = raceT / 0.1, i0 = Math.floor(k), a = P[Math.min(i0, P.length - 1)], b = P[Math.min(i0 + 1, P.length - 1)], f = k - i0;
    kgM.visible = i0 < P.length - 1; if (kgM.visible) { kgM.position.set(a[0] + (b[0] - a[0]) * f, 0, a[1] + (b[1] - a[1]) * f); kgM.rotation.y = a[2] + c.angDiff(a[2], b[2]) * f; }
  }
  // @api game.kartGhost() | Kart race: your best race's ghost on this track (its time in seconds, or null) and how much of this race is recorded. | game.on('start', () => { if (game.kartGhost().best) game.say('👻 Beat your ghost!'); });
  G.kartGhost = function () { return { best: kgRun ? kgRun.t : null, rec: kgRec.length }; };
  var place = c.el('div', 'ze-place'), speedo = c.el('div', 'ze-speed'), itemBox = c.el('div', 'ze-item'), mapC = c.el('canvas', 'ze-map'), lapRow = c.el('div', 'ze-row');
  mapC.width = mapC.height = 150; c.ui.append(place, speedo, itemBox, mapC); c.hud.append(lapRow); var mctx = mapC.getContext('2d');
  if (c.touch) { c.touchBtn('gas', '⬆', 24, 120, 84); c.touchBtn('brake', '⬇', 24, 24, 70); c.touchBtn('drift', '〰', 120, 30, 78); c.touchBtn('item', '🎁', 120, 120, 70); }
  var NAMES = K ? ['번개', '쿠키', '로켓', '별빛', '토끼', '바람', '구름'] : ['Bolt', 'Cookie', 'Rocket', 'Star', 'Bunny', 'Breeze', 'Cloud'];
  var KCOL = ['#e63946', '#ffd84d', '#8ee05a', '#b28bff', '#ff6fae', '#f77f00', '#4361ee'];
  var ITEMS = { boost: '🍄', rocket: '🚀', shield: '🛡️', oil: '🛢️' };
  function add(o) { objs.push(o); return o; }
  function buildTrack() {
    var rnd = c.rng(level * 4243 + 7 + (R.seed || 0)), n = 9 + level, pts = [];
    for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2, r = (110 + (rnd() - 0.5) * (70 + level * 12)) * [0, 0.72, 1, 1.35][R.size]; pts.push(new THREE.Vector3(Math.cos(a) * r * 1.2, 0, Math.sin(a) * r)); }
    var curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5), N = 600, P = curve.getSpacedPoints(N), W = 15;
    var tan = [], nor = [];
    for (var j = 0; j < N; j++) { var t = P[(j + 1) % N].clone().sub(P[j]).normalize(); tan.push(t); nor.push(new THREE.Vector3(-t.z, 0, t.x)); }
    // road ribbon
    var pos = [], uv = [], idx = [];
    for (var k = 0; k <= N; k++) { var q = P[k % N], nn = nor[k % N]; pos.push(q.x + nn.x * W / 2, 0.06, q.z + nn.z * W / 2, q.x - nn.x * W / 2, 0.06, q.z - nn.z * W / 2); uv.push(0, k / 4, 1, k / 4); if (k < N) { var b = k * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } } // faces up
    var geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    var tex = roadTex(); var road = new THREE.Mesh(geo, c.NEON ? new THREE.MeshStandardMaterial({ color: '#120a24', emissive: '#2a0a4a', emissiveIntensity: 0.6 }) : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 })); road.receiveShadow = true; scene.add(road); add(road);
    // curbs
    for (var s = 0; s < N; s += 3) { for (var side = -1; side <= 1; side += 2) { var cp = P[s].clone().addScaledVector(nor[s], side * (W / 2 + 0.6)); var cb = c.mesh(c.BOX, c.mat((s / 3) % 2 ? '#ffffff' : '#e63946', c.NEON ? { glow: 1 } : {}), cp.x, 0.2, cp.z, 1.2, 0.4, 2.6); cb.rotation.y = Math.atan2(tan[s].x, tan[s].z); cb.castShadow = false; add(cb); } }
    add(makeGround(c, 900, 0, 0));
    // scenery
    var kinds = propKinds(R.map);
    for (var p = 0; p < 140; p++) { var ti = (rnd() * N) | 0, sd = rnd() < 0.5 ? -1 : 1, off = W / 2 + 6 + rnd() * 40, pp = P[ti].clone().addScaledVector(nor[ti], sd * off); var ok = true;
      for (var z = 0; z < N; z += 10) if (P[z].distanceTo(pp) < W / 2 + 5) { ok = false; break; } if (!ok) continue;
      var pr = modelProp(c, R.map === 'city' ? 'building' : kinds[(rnd() * kinds.length) | 0], pp.x, pp.z, R.map === 'city' ? 0.8 : 1.2 + rnd(), rnd); add(pr.g); }
    // extras from the recipe ("add 10 trees"): close beside the road so you see them as you drive
    var exR = R.extras || {};
    bons = [];
    for (var ek in exR) { if (/^(heart|shield|fast|dbl)$/.test(ek)) { for (var bi0 = 0; bi0 < exR[ek]; bi0++) { var bix = Math.floor(N * 0.08 + N * 0.84 * (bi0 + 0.3 + rnd() * 0.4) / exR[ek]) % N, bpp = P[bix].clone().addScaledVector(nor[bix], (rnd() - 0.5) * (W - 6));
          var bsp = emojiSprite(THREE, PICK_ICON[ek], 2.4); bsp.position.set(bpp.x, 2, bpp.z); scene.add(bsp); add(bsp); bons.push({ k: ek, p: bpp, m: bsp, t: 0 }); } continue; }
      for (var ei = 0, tr = 0; ei < exR[ek] && tr < 400; tr++) { var ti2 = (rnd() * N) | 0, pp2 = P[ti2].clone().addScaledVector(nor[ti2], (rnd() < 0.5 ? -1 : 1) * (W / 2 + 4 + rnd() * 12)), ok2 = true;
        for (var z2 = 0; z2 < N; z2 += 4) if (P[z2].distanceTo(pp2) < W / 2 + 3) { ok2 = false; break; } if (!ok2) continue; ei++; add(modelProp(c, ek, pp2.x, pp2.z, 1 + rnd() * 0.4, rnd).g); } }
    // start line and arch
    var s0 = P[0], ang = Math.atan2(tan[0].x, tan[0].z), arch = new THREE.Group(); arch.position.copy(s0); arch.rotation.y = ang; scene.add(arch); add(arch);
    for (var ch = 0; ch < 10; ch++) for (var row = 0; row < 2; row++) { var sq = c.mesh(c.BOX, c.mat((ch + row) % 2 ? '#1d1b26' : '#ffffff'), -W / 2 + 0.75 + ch * 1.5, 0.08, row * 1.5 - 0.75, 1.5, 0.05, 1.5, arch); sq.castShadow = false; }
    c.mesh(c.BOX, c.mat('#ffffff'), -W / 2 - 1, 4, 0, 1, 8, 1, arch); c.mesh(c.BOX, c.mat('#ffffff'), W / 2 + 1, 4, 0, 1, 8, 1, arch); c.mesh(c.BOX, c.mat(R.color, { glow: 1, gi: 0.4 }), 0, 8, 0, W + 3, 1.6, 1, arch);
    // boost pads and item boxes
    for (var b2 = 1; b2 < 5 + level; b2++) { var bi = Math.floor(N * b2 / (5 + level) + rnd() * 20) % N, lo = (rnd() - 0.5) * (W - 5), bp = P[bi].clone().addScaledVector(nor[bi], lo);
      var pad = c.mesh(c.BOX, c.mat('#ffd84d', { glow: 1, gi: 0.8 }), bp.x, 0.1, bp.z, 3.2, 0.08, 4); pad.rotation.y = Math.atan2(tan[bi].x, tan[bi].z); pad.castShadow = false; add(pad);
      var ar = c.mesh(c.CONE, c.mat('#ff6a00', { glow: 1 }), 0, 0.5, 0, 1.6, 1.2, 0.2, pad); ar.rotation.x = Math.PI / 2; ar.scale.set(0.5, 0.5, 1.5);
      pads.push({ p: bp, i: bi }); }
    for (var ir = 1; ir <= 3; ir++) { var ii = Math.floor(N * (ir / 3.3 + 0.12)) % N; for (var col = -2; col <= 2; col++) { var ip = P[ii].clone().addScaledVector(nor[ii], col * 2.6); var box = c.mesh(c.BOX, c.mat(['#ff6fae', '#7ad3ff', '#ffd84d', '#8ee05a', '#b28bff'][col + 2], { glow: 1, gi: 0.5, opacity: 0.85 }), ip.x, 1.3, ip.z, 1.5, 1.5, 1.5); add(box); items.push({ m: box, p: ip, t: 0 }); } }
    track = { P: P, N: N, W: W, tan: tan, nor: nor, curve: curve };
  }
  function roadTex() {
    var cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; var x = cv.getContext('2d');
    x.fillStyle = R.map === 'candy' ? '#8a5a8a' : R.map === 'snow' ? '#7b8494' : R.map === 'desert' ? '#8a6a4a' : '#4a4d57'; x.fillRect(0, 0, 64, 64);
    for (var i = 0; i < 300; i++) { x.fillStyle = 'rgba(255,255,255,' + Math.random() * 0.06 + ')'; x.fillRect(Math.random() * 64, Math.random() * 64, 2, 2); }
    x.fillStyle = '#ffffffaa'; x.fillRect(30, 0, 4, 28);
    var t = new c.THREE.CanvasTexture(cv); t.wrapS = t.wrapT = c.THREE.RepeatWrapping; t.colorSpace = c.THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  function kartModel(col, player) {
    var g = new THREE.Group(), m = c.mat, ms = c.mesh;
    ms(c.BOX, m(col), 0, 0.55, 0, 1.9, 0.5, 3.2, g); ms(c.BOX, m(col), 0, 0.75, -1.4, 2.4, 0.25, 0.6, g); ms(c.BOX, m('#1d1b26'), 0, 1.0, 1.3, 1.6, 0.3, 0.5, g);
    ms(c.BOX, m('#2a2d3a'), 0, 0.95, -0.2, 1.1, 0.45, 1.1, g);
    var head = ms(c.SPH, m(player ? R.color : '#ffffff', { rough: 0.3 }), 0, 1.75, -0.2, 0.9, 0.9, 0.9, g); ms(c.BOX, m('#1d1b26', { rough: 0.2 }), 0, 1.78, 0.16, 0.7, 0.3, 0.2, g);
    var wh = []; [[-1.05, 1.1], [1.05, 1.1], [-1.1, -1.1], [1.1, -1.1]].forEach(function (w) { var wm = ms(c.CYL, m('#1d1b26'), w[0], 0.45, w[1], 0.9, 0.5, 0.9, g); wm.rotation.z = Math.PI / 2; wh.push(wm); });
    ms(c.BOX, m('#ffd84d', { glow: 1 }), -0.6, 0.6, 1.62, 0.35, 0.2, 0.05, g); ms(c.BOX, m('#ffd84d', { glow: 1 }), 0.6, 0.6, 1.62, 0.35, 0.2, 0.05, g);
    g.userData.wheels = wh; scene.add(g); return g;
  }
  function makeKart(i, player) {
    var row = Math.floor(i / 2), lane = i % 2 ? 1 : -1, ti = (track.N - 8 - row * 7) % track.N;
    var p = track.P[ti].clone().addScaledVector(track.nor[ti], lane * 3.5);
    var col = player ? R.color : KCOL[(i + KCOL.length - 1) % KCOL.length];
    var k = { mesh: kartModel(col, player), pos: p, yaw: Math.atan2(track.tan[ti].x, track.tan[ti].z), spd: 0, vy: 0, y: 0, idx: ti, lap: 0, prog: 0, player: player, name: player ? (K ? '나' : 'You') : NAMES[(i + NAMES.length - 1) % NAMES.length],
      item: null, boost: 0, spin: 0, shield: 0, drift: 0, dch: 0, lane: (Math.random() - 0.5) * 8, skill: 0.86 + Math.random() * 0.1 + (R.difficulty - 2) * 0.05, done: false, col: col, cool: 0, finishT: 0 };
    k.prog = -((track.N - ti) % track.N); k.mesh.position.copy(p); k.mesh.rotation.y = k.yaw; karts.push(k); return k;
  }
  function nearest(k) { var best = k.idx, bd = 1e9; for (var d = -25; d <= 25; d++) { var j = (k.idx + d + track.N) % track.N, dd = track.P[j].distanceToSquared(k.pos); if (dd < bd) { bd = dd; best = j; } } var old = k.idx; k.idx = best;
    var diff = best - old; if (diff < -track.N / 2) { k.lap++; onLap(k); } else if (diff > track.N / 2) k.lap--; k.prog = k.lap * track.N + best; return Math.sqrt(bd); }
  function onLap(k) {
    if (k.lap > R.laps && !k.done) { k.done = true; k.finishT = raceT; fin.push(k); if (k.player) finishRace(); return; }
    if (k.player && k.lap >= 1 && k.lap <= R.laps) { c.say(k.lap === R.laps ? (K ? '마지막 바퀴!' : 'Final lap!') : L.lap + ' ' + k.lap + '/' + R.laps, '', 1.3); c.AU.play('power'); }
  }
  function finishRace() {
    var pl = fin.indexOf(me) + 1, hadG = !!kgRun, newG = kgSave(me.finishT); c.AU.play(pl === 1 ? 'win' : 'power'); c.say('🏁 ' + L.finish, '#' + pl + (hadG && newG ? (K ? ' · 👻 유령을 이겼어요!' : ' · 👻 You beat your ghost!') : ''), 2);
    G.score += Math.max(0, 1000 - (pl - 1) * 200) + Math.max(0, 600 - Math.round(raceT * 3));
    setTimeout(function () {
      if (G.state !== 'play') return;
      if (pl <= 3 && level < Math.max(1, R.levels)) { level++; G.level = level; c.say('🎉 ' + L.levelClear, L.level + ' ' + level, 2.2); clearRace(); setupRace(); return; }
      var order = fin.concat(karts.filter(function (x) { return !x.done; }).sort(function (a, b) { return b.prog - a.prog; }));
      c.endScreen(pl <= 3, { stars: pl === 1 ? 3 : pl === 2 ? 2 : 1, line: pl === 1 ? L.youWon : L.finished + ' #' + pl + ' ' + L.ofN + ' ' + karts.length, stats: [[L.place, '#' + pl], [L.time, fmt(me.finishT)], [L.score, G.score], [L.level, level]].concat(order.slice(0, 4).map(function (k, i) { return ['#' + (i + 1), k.name]; })) });
    }, 2200);
  }
  function fmt(s) { return Math.floor(s / 60) + ':' + ('0' + Math.floor(s % 60)).slice(-2) + '.' + Math.floor(s * 10 % 10); }
  function useItem(k) {
    if (!k.item) return; var it = k.item; k.item = null; if (k.player) c.AU.play(it === 'boost' ? 'boost' : 'click');
    if (it === 'boost') k.boost = 1.6;
    else if (it === 'shield') k.shield = 6;
    else if (it === 'oil') { var bp = k.pos.clone().add(new THREE.Vector3(-Math.sin(k.yaw) * 3, 0, -Math.cos(k.yaw) * 3)); var oil = c.mesh(c.CYL, c.mat('#1d1b26', { rough: 0.1 }), bp.x, 0.08, bp.z, 2.6, 0.04, 2.6); oil.castShadow = false; add(oil); drops.push({ m: oil, p: bp, life: 20 }); }
    else if (it === 'rocket') { var tgt = karts.filter(function (o) { return o !== k && o.prog > k.prog; }).sort(function (a, b) { return a.prog - b.prog; })[0]; var rm = c.mesh(c.BOX, c.mat('#ff6a00', { glow: 1 }), k.pos.x, 1.2, k.pos.z, 0.5, 0.5, 1.4); add(rm); shots.push({ m: rm, p: rm.position, tgt: tgt, life: 6, yaw: k.yaw, from: k }); }
  }
  function spinOut(k) { if (k.shield > 0) { k.shield = 0; return; } k.spin = 1.2; k.spd *= 0.3; if (k.player) { c.AU.play('hurt'); c.shake(0.6); } c.burst({ x: k.pos.x, y: 1, z: k.pos.z }, ['#ffd84d', '#ffffff'], 16, 8, 0.2, 0.6); }
  function stepKart(k, dt) {
    var keys = c.keys(), max = 34 * (0.9 + level * 0.04), steer = 0, gas = 0, drift = false;
    if (k.player) {
      var inp = c.moveInput(); steer = -inp.x; gas = inp.y; if (c.touch && c.tbtns.gas) gas = 1; if (c.touch && c.tbtns.brake) gas = -1; if (c.touch && c.joy.id != null) steer = -c.joy.x;
      if (c.touch && !c.tbtns.brake && !c.tbtns.gas && (c.joy.id == null && gas === 0 || c.joy.id != null && inp.y > -0.45)) gas = 1;
      drift = keys.Space || c.tbtns.drift;
      if ((keys.KeyE || keys.ShiftLeft || keys.ShiftRight || c.tbtns.item) && k.item) useItem(k);
    } else if (!k.done || true) {
      var look = track.P[(k.idx + 14 + Math.floor(k.spd / 4)) % track.N].clone().addScaledVector(track.nor[(k.idx + 14) % track.N], k.lane);
      var want = Math.atan2(look.x - k.pos.x, look.z - k.pos.z); steer = c.clamp(c.angDiff(k.yaw, want) * 2.2, -1, 1); gas = 1;
      var lead = me ? (me.prog - k.prog) / track.N : 0; k.mx = c.clamp(k.skill + lead * 0.05, 0.75, 1.05);
      if (Math.random() < 0.003) k.lane = (Math.random() - 0.5) * 9;
      if (k.item && (k.cool -= dt) <= 0) { if (k.item !== 'rocket' || Math.random() < 0.5) useItem(k); k.cool = 2 + Math.random() * 3; }
    }
    var off = nearest(k), offroad = off > track.W / 2 + 1;
    var top = max * (k.player ? 1 : k.mx || 1) * (offroad ? 0.45 : 1) * (k.boost > 0 ? 1.45 : 1);
    if (k.done && k.player) gas = 0.4;
    if (k.spin > 0) { k.spin -= dt; k.yaw += dt * 12; gas = 0; }
    if (gas > 0) k.spd = Math.min(top, k.spd + (k.boost > 0 ? 60 : 22) * gas * dt); else if (gas < 0) k.spd = Math.max(-10, k.spd - 40 * dt); else k.spd *= Math.pow(0.6, dt);
    if (k.spd > top) k.spd = c.damp(k.spd, top, 3, dt);
    var turn = steer * (drift && k.spd > 12 ? 2.1 : 1.5) * Math.min(1, Math.abs(k.spd) / 10) * (k.spd < 0 ? -1 : 1);
    k.yaw += turn * dt;
    if (k.player) { if (drift && Math.abs(steer) > 0.3 && k.spd > 14) { k.dch += dt; k.drift = steer; if (Math.random() < 0.5) c.burst({ x: k.pos.x - Math.sin(k.yaw) * 1.6, y: 0.3, z: k.pos.z - Math.cos(k.yaw) * 1.6 }, k.dch > 1.2 ? ['#b28bff', '#ff6fae'] : k.dch > 0.6 ? ['#3fc6d9', '#ffffff'] : ['#ffd84d'], 1, 3, 0.18, 0.25); }
      else { if (k.dch > 0.6) { k.boost = Math.max(k.boost, k.dch > 1.2 ? 1.2 : 0.6); c.AU.play('boost'); } k.dch = 0; k.drift = 0; } }
    if (k.boost > 0) { k.boost -= dt; if (Math.random() < 0.7) c.burst({ x: k.pos.x - Math.sin(k.yaw) * 1.8, y: 0.6, z: k.pos.z - Math.cos(k.yaw) * 1.8 }, ['#ff6a00', '#ffd84d'], 2, 3, 0.2, 0.25, -1); }
    if (k.shield > 0) k.shield -= dt;
    k.pos.x += Math.sin(k.yaw) * k.spd * dt; k.pos.z += Math.cos(k.yaw) * k.spd * dt;
    // soft walls
    if (off > track.W / 2 + 9) { var cp = track.P[k.idx]; var back = cp.clone().sub(k.pos).setY(0).normalize(); k.pos.addScaledVector(back, (off - track.W / 2 - 9)); k.spd *= 0.92; }
    // bump other karts
    for (var i = 0; i < karts.length; i++) { var o = karts[i]; if (o === k) continue; var dx = k.pos.x - o.pos.x, dz = k.pos.z - o.pos.z, d = Math.hypot(dx, dz); if (d < 2.6 && d > 0.01) { k.pos.x += dx / d * (2.6 - d) * 0.5; k.pos.z += dz / d * (2.6 - d) * 0.5; if (k.player && d < 2.2) c.AU.play('hit'); } }
    // pads, items, oil
    for (var p = 0; p < pads.length; p++) if (pads[p].p.distanceToSquared(k.pos) < 7) { if (k.boost < 0.5 && k.player) c.AU.play('boost'); k.boost = Math.max(k.boost, 1); }
    for (var q = 0; q < items.length; q++) { var it = items[q]; if (it.t <= 0 && it.p.distanceToSquared(k.pos) < 4) { it.t = 4; it.m.visible = false; if (!k.item) { var pool = ['boost', 'boost', 'rocket', 'shield', 'oil']; if (k.player && fin.length === 0 && placeOf(k) > 3) pool.push('boost', 'rocket'); k.item = pool[(Math.random() * pool.length) | 0]; k.cool = 1 + Math.random() * 2; if (k.player) c.AU.play('coin'); } } }
    if (k.player) for (var bq = 0; bq < bons.length; bq++) { var bn = bons[bq]; bn.m.position.y = 2 + Math.sin(performance.now() / 300 + bq) * 0.35; if (bn.t > 0) { bn.t -= dt; bn.m.visible = bn.t <= 0; continue; }
      if (bn.p.distanceToSquared(k.pos) < 6) { bn.t = 8; bn.m.visible = false; c.AU.play('power'); c.burst({ x: bn.p.x, y: 2, z: bn.p.z }, ['#ffd84d', '#ffffff', '#ff6fae'], 18, 8, 0.2, 0.6);
        if (bn.k === 'fast') k.boost = Math.max(k.boost, 2); else if (bn.k === 'shield') k.shield = 8; else if (bn.k === 'dbl') { k.boost = Math.max(k.boost, 2.6); if (!k.item) k.item = 'rocket'; } else { k.spin = 0; k.shield = Math.max(k.shield, 3); k.boost = Math.max(k.boost, 1); }
        c.feedMsg({ fast: '⚡ ' + (K ? '부스트!' : 'Boost!'), shield: '🛡️ ' + (K ? '방패!' : 'Shield!'), dbl: '💥 ' + (K ? '슈퍼 부스트 + 로켓!' : 'Super boost + rocket!'), heart: '❤️ ' + (K ? '회복!' : 'Fixed up!') }[bn.k]); } }
    for (var r = drops.length - 1; r >= 0; r--) if (drops[r].p.distanceToSquared(k.pos) < 3) { spinOut(k); scene.remove(drops[r].m); drops.splice(r, 1); }
    k.mesh.position.set(k.pos.x, 0, k.pos.z); k.mesh.rotation.y = k.yaw + (k.drift ? k.drift * 0.35 : 0);
    k.mesh.rotation.z = c.damp(k.mesh.rotation.z, -steer * 0.06 * Math.min(1, k.spd / 20), 8, dt);
    k.mesh.userData.wheels.forEach(function (w) { w.rotation.x += k.spd * dt; });
    if (k.shield > 0 && !k.bub) { k.bub = c.mesh(c.SPH, c.mat('#7ad3ff', { glow: 1, gi: 0.4, opacity: 0.3 }), 0, 1, 0, 4.5, 3.5, 5, k.mesh); }
    if (k.shield <= 0 && k.bub) { k.mesh.remove(k.bub); k.bub = null; }
  }
  function placeOf(k) { var s = karts.slice().sort(function (a, b) { if (a.done !== b.done) return a.done ? -1 : 1; if (a.done) return a.finishT - b.finishT; return b.prog - a.prog; }); return s.indexOf(k) + 1; }
  function setupRace() {
    buildTrack(); karts = []; fin = []; raceT = 0; kgLoad();
    me = makeKart(0, true); M.player = { pos: me.pos };
    for (var i = 1; i <= R.rivals; i++) makeKart(i, false);
    cd = 3.6; camPos.set(me.pos.x - Math.sin(me.yaw) * 30, 12, me.pos.z - Math.cos(me.yaw) * 30);
  }
  function clearRace() { if (kgM) { scene.remove(kgM); kgM = null; } objs.forEach(function (o) { scene.remove(o); }); objs = []; karts.forEach(function (k) { scene.remove(k.mesh); }); karts = []; items = []; pads = []; shots = []; drops = []; }
  M.clear = clearRace;
  M.begin = function () { level = 1; G.level = 1; setupRace(); };
  M.coach = function () { var T = c.touch;
    return { goal: K ? R.laps + '바퀴를 돌아서 1등으로 들어와요! 🏁' : 'Finish ' + R.laps + ' laps in 1st place! 🏁',
      steps: [{ t: '🏎️ ' + (K ? (T ? '⬆ 버튼을 누르고 있으면 달려요' : 'W를 누르고 있으면 달려요') : (T ? 'Hold ⬆ to drive' : 'Hold W to drive')), done: function () { return me && me.spd > 12; } },
        { t: '↔️ ' + (K ? (T ? '조이스틱으로 방향을 틀어요' : 'A D로 방향을 틀어요') : (T ? 'Steer with the stick' : 'Steer with A and D')), max: 6 },
        { t: '🎁 ' + (K ? '색깔 상자를 지나가서 아이템을 받고 ' + (T ? '🎁 버튼' : 'E') + '로 써요' : 'Drive through the boxes, then use the item with ' + (T ? '🎁' : 'E')), done: function () { return me && !!me.item; }, max: 20 }] }; };
  var lastCd = 4;
  M.update = function (dt) {
    if (cd > 0) { cd -= dt; var n = Math.ceil(cd - 0.6); if (n !== lastCd) { lastCd = n; if (n > 0) { c.say(String(n), '', 0.7); c.AU.play('beep'); } else { c.say(L.go, kgRun ? (K ? '👻 내 유령을 이겨요!' : '👻 Beat your ghost!') : '', 0.9); c.AU.play('go'); } } }
    if (cd <= 0.6) raceT += dt;
    if (cd <= 0.6) { karts.forEach(function (k) { stepKart(k, dt); }); kgStep(dt); }
    for (var i = 0; i < items.length; i++) { var it = items[i]; it.m.rotation.y += dt * 2; it.m.rotation.x += dt; if (it.t > 0) { it.t -= dt; if (it.t <= 0) it.m.visible = true; } }
    for (var s = shots.length - 1; s >= 0; s--) { var sh = shots[s]; sh.life -= dt; var tp = sh.tgt ? sh.tgt.pos : sh.p.clone().add(new THREE.Vector3(Math.sin(sh.yaw), 0, Math.cos(sh.yaw)).multiplyScalar(10)); var dir = new THREE.Vector3(tp.x - sh.p.x, 0, tp.z - sh.p.z).normalize(); sh.p.addScaledVector(dir, 60 * dt); sh.m.lookAt(tp.x, 1.2, tp.z);
      if (Math.random() < 0.6) c.burst({ x: sh.p.x, y: 1.2, z: sh.p.z }, ['#ff6a00', '#ffd84d'], 1, 2, 0.2, 0.3, -1);
      if (sh.tgt && sh.p.distanceTo(sh.tgt.pos) < 2) { spinOut(sh.tgt); c.burst({ x: sh.p.x, y: 1, z: sh.p.z }, ['#ff6a00', '#ffd84d', '#ffffff'], 30, 12, 0.3, 0.7); c.AU.play('boom'); sh.life = 0; }
      if (sh.life <= 0) { scene.remove(sh.m); shots.splice(s, 1); } }
    for (var d = drops.length - 1; d >= 0; d--) if ((drops[d].life -= dt) <= 0) { scene.remove(drops[d].m); drops.splice(d, 1); }
    // camera
    var back = new THREE.Vector3(-Math.sin(me.yaw) * 9, 4.2, -Math.cos(me.yaw) * 9), want = me.pos.clone().add(back);
    camPos.lerp(want, 1 - Math.exp(-(cd > 0.6 ? 2 : 7) * dt)); cam.position.copy(camPos); cam.lookAt(me.pos.x + Math.sin(me.yaw) * 6, 1.6, me.pos.z + Math.cos(me.yaw) * 6);
    cam.fov = c.damp(cam.fov, 62 + Math.max(0, me.spd) * 0.5 + (me.boost > 0 ? 10 : 0), 4, dt); cam.updateProjectionMatrix();
    // hud
    var pl = placeOf(me); place.textContent = pl + (K ? '등' : ['st', 'nd', 'rd'][pl - 1] || 'th');
    speedo.textContent = Math.round(Math.max(0, me.spd) * 3.6) + ' km/h';
    itemBox.textContent = me.item ? ITEMS[me.item] : ''; itemBox.style.opacity = me.item ? 1 : 0.35;
    var h = '<span class="ze-pill">🏁 ' + L.lap + ' ' + Math.max(1, Math.min(R.laps, me.lap)) + '/' + R.laps + '</span><span class="ze-pill">⏱ ' + fmt(raceT) + '</span><span class="ze-pill">' + L.level + ' ' + level + '/' + Math.max(1, R.levels) + '</span>';
    if (lapRow._h !== h) { lapRow.innerHTML = h; lapRow._h = h; }
    drawMap();
  };
  function drawMap() {
    var W = 150; mctx.clearRect(0, 0, W, W); var s = 0.45; mctx.save(); mctx.translate(75, 75);
    mctx.strokeStyle = '#ffffffaa'; mctx.lineWidth = 4; mctx.beginPath(); for (var i = 0; i <= track.N; i += 6) { var p = track.P[i % track.N]; if (i === 0) mctx.moveTo(p.x * s / 1.2, p.z * s / 1.2); else mctx.lineTo(p.x * s / 1.2, p.z * s / 1.2); } mctx.stroke();
    karts.forEach(function (k) { mctx.fillStyle = k.col; mctx.beginPath(); mctx.arc(k.pos.x * s / 1.2, k.pos.z * s / 1.2, k.player ? 5 : 3.5, 0, 7); mctx.fill(); if (k.player) { mctx.strokeStyle = '#fff'; mctx.lineWidth = 2; mctx.stroke(); } });
    mctx.restore();
  }
  M.idle = function () { if (!track) { buildTrack(); for (var i = 0; i < 4; i++) makeKart(i, false); } var t = performance.now() / 1000, j = Math.floor(t * 20) % track.N, p = track.P[j]; cam.position.set(p.x + 30, 22, p.z + 30); cam.lookAt(p.x, 0, p.z); };
  return M;
};

// ================================================================ DEFENSE: build towers along a path
MODES.defense = function (c) {
  var THREE = c.THREE, G = c.G, R = c.R, L = c.L, K = c.K, scene = c.scene, cam = c.cam;
  var M = { view: 'third', shiftLock: false, drag: true, player: null };
  var CW = [0, 13, 18, 24][R.size] || 18, CH = [0, 9, 12, 15][R.size] || 12, CS = 4, DK = CW / 18, objs = [], grid = [], path = [], towers = [], enemies = [], shots = [], level = 1, wave = 0, money = 0, lives = R.lives, waveLeft = 0, waveT = 0, inWave = false, fast = 1, pop = null, auto = 0;
  var asp0 = Math.max(0.3, innerWidth / Math.max(1, innerHeight)), tall = asp0 < 0.9, yaw = tall ? 1.72 : 0.6, pitch = tall ? 1.05 : 0.95, dist = Math.min(150 * DK, 74 * DK * Math.max(1, (tall ? 0.85 : 1.4) / asp0)), tgt = new THREE.Vector3(), hl = null, bossE = null;
  var row = c.el('div', 'ze-row'); c.hud.append(row);
  var bar = c.el('div', 'ze-center'), nextB = c.el('button', 'ze-btn', L.nextWave), fastB = c.el('button', 'ze-btn', L.fast); bar.append(nextB, fastB); c.ui.appendChild(bar);
  nextB.onclick = function (e) { e.stopPropagation(); if (!inWave && G.state === 'play') startWave(); };
  fastB.onclick = function (e) { e.stopPropagation(); fast = fast === 1 ? 2 : 1; fastB.setAttribute('aria-pressed', String(fast === 2)); };
  var TW = {
    blaster: { en: 'Blaster', ko: '블래스터', cost: 50, range: 13, rate: 0.45, dmg: 14, col: '#3fc6d9', icon: '🔫' },
    cannon: { en: 'Cannon', ko: '대포', cost: 90, range: 15, rate: 1.4, dmg: 40, splash: 5, col: '#f77f00', icon: '💣' },
    frost: { en: 'Frost', ko: '얼음', cost: 70, range: 12, rate: 0.8, dmg: 6, slow: 0.5, col: '#9fe6ff', icon: '❄️' },
    laser: { en: 'Laser', ko: '레이저', cost: 140, range: 20, rate: 0.08, dmg: 4.5, col: '#ff6fae', icon: '⚡' }
  };
  function add(o) { objs.push(o); return o; }
  function cellPos(x, z) { return new THREE.Vector3((x - CW / 2 + 0.5) * CS, 0, (z - CH / 2 + 0.5) * CS); }
  function buildMap() {
    var rnd = c.rng(level * 3301 + 5 + (R.seed || 0)); grid = []; path = [];
    for (var x = 0; x < CW; x++) { grid[x] = []; for (var z = 0; z < CH; z++) grid[x][z] = 0; }
    var cz = 1 + ((rnd() * (CH - 2)) | 0), cx = 0; path.push([cx, cz]); grid[cx][cz] = 1;
    while (cx < CW - 1) {
      var r = rnd();
      if (r < 0.55 || cx % 2 === 1) { cx++; }
      else { var dir = rnd() < 0.5 ? -1 : 1, len = 2 + ((rnd() * 4) | 0); for (var s = 0; s < len; s++) { var nz = cz + dir; if (nz < 1 || nz > CH - 2 || grid[cx][nz]) break; cz = nz; grid[cx][cz] = 1; path.push([cx, cz]); } cx++; }
      grid[cx][cz] = 1; path.push([cx, cz]);
    }
    add(makeGround(c, 260, 0, 0));
    // the board's squares: one batch per colour (a few draw calls instead of hundreds)
    var tiles = {};
    for (var x2 = 0; x2 < CW; x2++) for (var z2 = 0; z2 < CH; z2++) { var p = cellPos(x2, z2), onP = grid[x2][z2] === 1, tc = onP ? (R.map === 'candy' ? '#ffd1e8' : R.map === 'snow' ? '#93b3d8' : '#d9b77f') : (x2 + z2) % 2 ? c.PAL.ground : c.PAL.g2;
      (tiles[tc] = tiles[tc] || []).push([p.x, onP ? 0.05 : 0.25, p.z, onP ? 0.1 : 0.5]); }
    var tm = new THREE.Matrix4(), tq = new THREE.Quaternion(), tv = new THREE.Vector3(), ts = new THREE.Vector3();
    for (var tk in tiles) { var tl = tiles[tk], im = new THREE.InstancedMesh(c.BOX, c.mat(tk), tl.length); im.receiveShadow = true; im.castShadow = false;
      for (var ti = 0; ti < tl.length; ti++) { tv.set(tl[ti][0], tl[ti][1], tl[ti][2]); ts.set(CS - 0.15, tl[ti][3], CS - 0.15); tm.compose(tv, tq, ts); im.setMatrixAt(ti, tm); }
      im.instanceMatrix.needsUpdate = true; scene.add(im); add(im);
      if (c.NEON) { var lp = [], hw = (CS - 0.15) / 2; for (var tj = 0; tj < tl.length; tj++) { var X = tl[tj][0], Y = tl[tj][1] + tl[tj][3] / 2 + 0.01, Z = tl[tj][2];
          lp.push(X - hw, Y, Z - hw, X + hw, Y, Z - hw, X + hw, Y, Z - hw, X + hw, Y, Z + hw, X + hw, Y, Z + hw, X - hw, Y, Z + hw, X - hw, Y, Z + hw, X - hw, Y, Z - hw); }
        var lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
        var ln = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: new THREE.Color(tk).multiplyScalar(1.6), toneMapped: false })); scene.add(ln); add(ln); } }
    var st = cellPos(path[0][0], path[0][1]), en = cellPos(path[path.length - 1][0], path[path.length - 1][1]);
    var portal = c.mesh(c.CYL, c.mat('#b28bff', { glow: 1, gi: 0.7 }), st.x - CS, 2, st.z, 3.5, 4, 0.6); portal.rotation.z = Math.PI / 2; add(portal);
    var home = new THREE.Group(); home.position.set(en.x + CS, 0, en.z); scene.add(home); add(home);
    var mk1 = emojiSprite(THREE, '👾', 6); mk1.position.set(st.x - CS, 7.5, st.z); scene.add(mk1); add(mk1); var mk2 = emojiSprite(THREE, '🏠', 6); mk2.position.set(en.x + CS, 9.5, en.z); scene.add(mk2); add(mk2); marks = [mk1, mk2];
    c.mesh(c.BOX, c.mat('#ffffff'), 0, 2, 0, 4, 4, 4, home); c.mesh(c.CONE, c.mat('#e63946'), 0, 5, 0, 6, 2.5, 6, home); c.mesh(c.BOX, c.mat('#8b5a2b'), 0, 1, 2.01, 1.4, 2, 0.1, home);
    var kinds = propKinds(R.map); for (var i = 0; i < 40; i++) { var a = rnd() * 6.28, d = Math.hypot(CW * CS / 2, CH * CS / 2) + 8 + rnd() * 40; add(modelProp(c, R.map === 'city' ? 'building' : kinds[(rnd() * kinds.length) | 0], Math.cos(a) * d, Math.sin(a) * d, 1.2 + rnd(), rnd).g); }
    // extras from the recipe: around the edge of the board, never on it
    var exD = R.extras || {};
    for (var ek in exD) { if (/^(heart|shield|fast|dbl)$/.test(ek)) continue;
      for (var ei = 0; ei < exD[ek]; ei++) { var side = rnd(), ex2, ez2; if (side < 0.5) { ex2 = (rnd() - 0.5) * CW * CS * 1.15; ez2 = (rnd() < 0.5 ? -1 : 1) * (CH * CS / 2 + 4 + rnd() * 10); } else { ex2 = (rnd() < 0.5 ? -1 : 1) * (CW * CS / 2 + 6 + rnd() * 10); ez2 = (rnd() - 0.5) * CH * CS * 1.25; }
        add(modelProp(c, ek, ex2, ez2, 1 + rnd() * 0.4, rnd).g); } }
    hl = c.mesh(c.BOX, c.mat('#ffffff', { glow: 1, gi: 0.3, opacity: 0.35 }), 0, 0.6, 0, CS - 0.3, 0.12, CS - 0.3); hl.castShadow = false; hl.visible = false; add(hl);
  }
  function buildTower(x, z, k) {
    var t = TW[k]; if (money < t.cost) return; money -= t.cost; grid[x][z] = 2; c.AU.play('build');
    var g = new THREE.Group(), p = cellPos(x, z); g.position.copy(p); scene.add(g); add(g);
    c.mesh(c.CYL, c.mat('#9aa0a6'), 0, 0.9, 0, 3, 1.2, 3, g); var head = new THREE.Group(); head.position.y = 2; g.add(head);
    c.mesh(k === 'cannon' ? c.SPH : c.BOX, c.mat(t.col), 0, 0.3, 0, 1.8, 1.4, 1.8, head); c.mesh(c.CYL, c.mat('#2a2d3a'), 0, 0.4, 1.2, k === 'cannon' ? 0.9 : 0.45, 1.6, k === 'cannon' ? 0.9 : 0.45, head).rotation.x = Math.PI / 2;
    c.mesh(c.SPH, c.mat(t.col, { glow: 1 }), 0, 1.2, 0, 0.5, 0.5, 0.5, head);
    var tw = { x: x, z: z, k: k, lvl: 1, g: g, head: head, cool: 0, spent: t.cost, p: p };
    towers.push(tw); c.burst({ x: p.x, y: 2, z: p.z }, [t.col, '#ffffff'], 20, 8, 0.25, 0.6); G.emit('build', tw); return tw;
  }
  function tStat(tw) { var t = TW[tw.k], m = 1 + (tw.lvl - 1) * 0.6; return { range: t.range * (1 + (tw.lvl - 1) * 0.12), rate: t.rate / (1 + (tw.lvl - 1) * 0.25), dmg: t.dmg * m * (dmgT > 0 ? 2 : 1), splash: t.splash, slow: t.slow }; }
  function spawn(opt) {
    var type = opt.type, boss = type === 'boss', sc = boss ? 2.6 : type === 'tank' ? 1.5 : type === 'fast' ? 0.8 : 1.1;
    var ety = R.enemy === 'bots' ? 'robot' : R.enemy === 'mix' ? MIXEN[(Math.random() * MIXEN.length) | 0] : R.enemy;
    if (boss) sc *= [0, 0.7, 1, 1.5][R.bossSize || 2];
    var MEd = R.myEnemy && R.myEnemy.base === ety ? R.myEnemy : null; if (MEd) sc *= MEd.size;
    var m = modelEnemy(c, ety, sc, boss); if (MEd && MEd.color) tintEnemy(THREE, m, MEd.color); scene.add(m);
    var hp = (boss ? 900 : type === 'tank' ? 160 : type === 'fast' ? 40 : 70) * (1 + (wave - 1) * 0.16 + (level - 1) * 0.5) * (0.7 + R.difficulty * 0.2);
    var hb = c.el('div', 'ze-dmg', '<div class="ze-bar" style="width:46px;height:6px;border-width:1px"><i style="width:100%"></i></div>'); c.ui.appendChild(hb);
    var e = { m: m, ety: ety, seg: 0, f: 0, pos: cellPos(path[0][0], path[0][1]).add(new THREE.Vector3(-CS, 0, 0)), hp: hp, max: hp, spd: (boss ? 2.4 : type === 'fast' ? 6.5 : type === 'tank' ? 2.6 : 3.8) * (0.9 + R.difficulty * 0.08), slow: 0, boss: boss, hb: hb, t: Math.random() * 5, reward: boss ? 200 : type === 'tank' ? 18 : type === 'fast' ? 8 : 10 };
    if (MEd) { e.hp *= MEd.hp; e.max = e.hp; e.spd *= MEd.speed; }
    enemies.push(e); if (boss) { bossE = e; c.bossUI.style.display = 'block'; c.bossUI.querySelector('.ze-bname').textContent = '👑 ' + L.boss; c.say('👑 ' + L.boss + '!', '', 1.6); c.AU.play('boss'); }
  }
  function startWave() {
    wave++; inWave = true; spawnBonus(); var n = Math.round((6 + wave * 3 + level * 2) * Math.max(0.5, R.enemyCount)); waveLeft = n; waveT = 0; auto = 0;
    var bossWave = R.boss && wave === wavesNeeded(); if (bossWave) waveLeft = Math.round(n / 2);
    c.say(L.wave + ' ' + wave + ' / ' + wavesNeeded(), bossWave ? '👑 ' + L.boss : '', 1.5); nextB.disabled = true; M.bossPending = bossWave;
  }
  function wavesNeeded() { return 4 + level * 2; }
  // hearts / shields / boosts from the recipe: a floating bubble shows up each wave; click it to collect
  var bons = [], bonLeft = {}, shieldN = 0, rateT = 0, dmgT = 0, marks = [];
  function spawnBonus() {
    for (var k in bonLeft) { if (bonLeft[k] <= 0) continue; var free = []; for (var x = 0; x < CW; x++) for (var z = 0; z < CH; z++) if (grid[x][z] === 0) free.push([x, z]); if (!free.length) return;
      var f = free[(Math.random() * free.length) | 0], p = cellPos(f[0], f[1]), sp = emojiSprite(THREE, PICK_ICON[k], 3.6 + 1.4 * DK); sp.position.set(p.x, 3.5, p.z); scene.add(sp); bonLeft[k]--;
      var ring = c.mesh(c.CYL, c.mat('#ffd84d', { glow: 1, gi: 0.6, opacity: 0.4 }), p.x, 0.6, p.z, CS - 0.4, 0.08, CS - 0.4); ring.castShadow = false; bons.push({ k: k, p: p, m: sp, ring: ring, t: Math.random() * 6 }); }
  }
  function takeBonus(cx, cy) {
    var bi = -1, bd = 44; // the closest bubble under the finger (two can overlap)
    for (var j = 0; j < bons.length; j++) { V.copy(bons[j].m.position).project(cam); var dj = Math.hypot((V.x + 1) / 2 * innerWidth - cx, (1 - V.y) / 2 * innerHeight - cy); if (dj < bd) { bd = dj; bi = j; } }
    for (var i = bi; i >= 0 && i === bi; i++) { var b = bons[i];
      { scene.remove(b.m); scene.remove(b.ring); bons.splice(i, 1); c.AU.play('power'); c.burst({ x: b.p.x, y: 3.5, z: b.p.z }, ['#ffd84d', '#ffffff', '#ff6fae'], 26, 10, 0.25, 0.7);
        if (b.k === 'heart') lives++; else if (b.k === 'shield') shieldN += 3; else if (b.k === 'fast') rateT = 20; else dmgT = 20;
        c.say({ heart: '❤️ +1', shield: '🛡️ ×3', fast: '⚡ ' + (K ? '타워가 빨라졌어요!' : 'Towers fire faster!'), dbl: '💥 ' + (K ? '타워 공격력 2배!' : 'Double tower damage!') }[b.k], { shield: K ? '다음 적 3마리를 막아요' : 'Blocks the next 3 that get through', fast: K ? '20초' : '20 seconds', dbl: K ? '20초' : '20 seconds' }[b.k] || '', 1.4); return true; } }
    return false;
  }
  G.bonuses = function () { return { left: bonLeft, out: bons.map(function (b) { return b.k; }), shield: shieldN, rateT: rateT, dmgT: dmgT, take: function (i) { var b = bons[i || 0]; if (!b) return false; V.copy(b.m.position).project(cam); return takeBonus((V.x + 1) / 2 * innerWidth, (1 - V.y) / 2 * innerHeight); }, CW: CW, CH: CH }; };
  function hurt(e, d) { e.hp -= d; if (e.hp <= 0 && !e.dead) { e.dead = true; money += e.reward; G.score += e.reward * 5; G.kills++; c.AU.play('pop'); c.burst({ x: e.pos.x, y: 1.5, z: e.pos.z }, ['#ffd84d', '#ffffff', '#8ee05a'], e.boss ? 120 : 20, e.boss ? 20 : 9, 0.25, 0.8); c.dmgText({ x: e.pos.x, y: 3, z: e.pos.z }, '+' + e.reward, '#ffd84d'); if (e.boss) { bossE = null; c.bossUI.style.display = 'none'; c.shake(1.5); } G.emit('kill', e); } }
  M.update = function (dt0) {
    var dt = dt0 * fast; if (rateT > 0) rateT -= dt; if (dmgT > 0) dmgT -= dt;
    for (var mi = 0; mi < marks.length; mi++) marks[mi].position.y = (mi ? 9.5 : 7.5) + Math.sin(G.t * 2.5 + mi) * 0.5;
    for (var bb = 0; bb < bons.length; bb++) { bons[bb].t += dt0; bons[bb].m.position.y = 3.5 + Math.sin(bons[bb].t * 3) * 0.4; }
    // camera
    var lk = c.takeLook(); if (c.mouse.down || c.touch) { yaw -= lk.x * 0.005 * c.sens(); pitch = c.clamp(pitch + lk.y * 0.004 * c.sens(), 0.45, 1.35); }
    cam.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist); cam.lookAt(tgt);
    if (scene.fog) { scene.fog.near = dist * 0.9; scene.fog.far = dist + 120 * DK; }
    if (inWave) {
      if (waveLeft > 0) { waveT -= dt; if (waveT <= 0) { var r = Math.random(), ty = wave > 2 && r < 0.2 ? 'fast' : wave > 3 && r < 0.32 ? 'tank' : 'norm'; spawn({ type: ty }); waveLeft--; waveT = Math.max(0.35, 1.1 - wave * 0.05); if (waveLeft === 0 && M.bossPending) { spawn({ type: 'boss' }); M.bossPending = false; } } }
      else if (!enemies.length) { inWave = false; money += 40 + wave * 5; c.AU.play('win');
        if (wave >= wavesNeeded()) { if (level >= Math.max(1, R.levels)) { c.endScreen(true, { stars: lives >= R.lives ? 3 : lives > R.lives / 2 ? 2 : 1, stats: [[L.score, G.score], [L.kills, G.kills], [L.lives, lives], [L.level, level]] }); return; }
          level++; G.level = level; c.say('🎉 ' + L.levelClear, L.level + ' ' + level, 2.2); clearAll(); setup(); return; }
        c.say('✅ ' + L.waveClear, '', 1.2); nextB.disabled = false; auto = 8; }
    } else if (auto > 0) { auto -= dt0; if (auto <= 0) startWave(); }
    for (var i = enemies.length - 1; i >= 0; i--) {
      var e = enemies[i]; e.t += dt; if (e.dead) { scene.remove(e.m); e.hb.remove(); enemies.splice(i, 1); continue; }
      var sp = e.spd * (e.slow > 0 ? 0.45 : 1) * c.S; if (e.slow > 0) e.slow -= dt;
      var target = e.seg < path.length ? cellPos(path[e.seg][0], path[e.seg][1]) : cellPos(path[path.length - 1][0] + 1, path[path.length - 1][1]);
      var d = target.clone().sub(e.pos).setY(0), len = d.length();
      if (len < 0.2) { e.seg++; if (e.seg > path.length) { if (shieldN > 0 && !e.boss) { shieldN--; c.AU.play('power'); c.burst({ x: e.pos.x, y: 1.5, z: e.pos.z }, ['#7ad3ff', '#ffffff'], 20, 8, 0.25, 0.6); } else { lives -= e.boss ? 10 : 1; c.AU.play('hurt'); c.hurtFlash(); c.shake(0.5); } e.dead = true; scene.remove(e.m); e.hb.remove(); enemies.splice(i, 1); if (e.boss) { bossE = null; c.bossUI.style.display = 'none'; } if (lives <= 0) { c.endScreen(false, { stats: [[L.score, G.score], [L.wave, wave], [L.kills, G.kills], [L.level, level]] }); return; } continue; } }
      else { d.normalize(); e.pos.addScaledVector(d, Math.min(len, sp * dt)); e.m.rotation.y = Math.atan2(d.x, d.z); }
      e.m.position.copy(e.pos); animEnemy(e.m, e.t, 1, e.ety);
      V.set(e.pos.x, (e.boss ? 7 : 3.4), e.pos.z).project(cam); e.hb.style.left = ((V.x + 1) / 2 * innerWidth) + 'px'; e.hb.style.top = ((1 - V.y) / 2 * innerHeight) + 'px'; e.hb.firstChild.firstChild.style.width = Math.max(0, e.hp / e.max * 100) + '%';
    }
    if (bossE) c.bossUI.querySelector('i').style.width = Math.max(0, bossE.hp / bossE.max * 100) + '%';
    towers.forEach(function (tw) {
      var s = tStat(tw); tw.cool -= dt * (rateT > 0 ? 1.6 : 1); var best = null, bp = -1;
      for (var j = 0; j < enemies.length; j++) { var e = enemies[j]; if (e.dead) continue; if (e.pos.distanceTo(tw.p) < s.range && e.seg + e.f > bp) { bp = e.seg; best = e; } }
      if (!best) return; var dx = best.pos.x - tw.p.x, dz = best.pos.z - tw.p.z; tw.head.rotation.y = Math.atan2(dx, dz);
      if (tw.cool > 0) return; tw.cool = s.rate;
      if (tw.k === 'laser') { hurt(best, s.dmg); if (Math.random() < 0.3) c.burst({ x: best.pos.x, y: 1.5, z: best.pos.z }, '#ff6fae', 2, 3, 0.12, 0.2); beam(tw, best); return; }
      var m = c.mesh(c.SPH, c.mat(TW[tw.k].col, { glow: 1, gi: 1.2 }), tw.p.x, 2.6, tw.p.z, tw.k === 'cannon' ? 0.9 : 0.45, tw.k === 'cannon' ? 0.9 : 0.45, tw.k === 'cannon' ? 0.9 : 0.45); m.castShadow = false;
      shots.push({ m: m, tgt: best, s: s, k: tw.k }); c.AU.play(tw.k === 'cannon' ? 'boom' : tw.k === 'frost' ? 'freeze' : 'shoot');
    });
    for (var q = shots.length - 1; q >= 0; q--) { var sh = shots[q], tp = new THREE.Vector3(sh.tgt.pos.x, 1.4, sh.tgt.pos.z), dv = tp.clone().sub(sh.m.position), dl = dv.length();
      if (dl < 0.8 || sh.tgt.dead) { if (!sh.tgt.dead) { if (sh.s.splash) { enemies.forEach(function (e) { if (e.pos.distanceTo(sh.tgt.pos) < sh.s.splash) hurt(e, sh.s.dmg); }); c.burst(tp, ['#ff6a00', '#ffd84d', '#3a3f4b'], 26, 12, 0.3, 0.6); c.shake(0.15); } else hurt(sh.tgt, sh.s.dmg); if (sh.s.slow) sh.tgt.slow = 2.2; } scene.remove(sh.m); shots.splice(q, 1); continue; }
      sh.m.position.addScaledVector(dv.normalize(), Math.min(dl, 40 * dt)); }
    beams.forEach(function (b) { b.t -= dt; if (b.t <= 0) scene.remove(b.l); }); beams = beams.filter(function (b) { return b.t > 0; });
    var h = '<span class="ze-pill">🪙 ' + money + '</span><span class="ze-pill">❤️ ' + lives + '</span>' + (shieldN ? '<span class="ze-pill">🛡️ ' + shieldN + '</span>' : '') + (rateT > 0 ? '<span class="ze-pill">⚡ ' + Math.ceil(rateT) + '</span>' : '') + (dmgT > 0 ? '<span class="ze-pill">💥 ' + Math.ceil(dmgT) + '</span>' : '') + '<span class="ze-pill">' + L.wave + ' ' + Math.max(1, wave) + '/' + wavesNeeded() + '</span><span class="ze-pill">' + L.level + ' ' + level + '/' + Math.max(1, R.levels) + '</span>' + (auto > 0 ? '<span class="ze-pill">⏳ ' + Math.ceil(auto) + '</span>' : '');
    if (row._h !== h) { row.innerHTML = h; row._h = h; }
    if (pop) pop.querySelectorAll('button[data-cost]').forEach(function (b) { b.disabled = money < +b.dataset.cost; });
  };
  var V = new THREE.Vector3(), beams = [];
  function beam(tw, e) { var g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(tw.p.x, 3.2, tw.p.z), new THREE.Vector3(e.pos.x, 1.4, e.pos.z)]); var l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: '#ff6fae' })); scene.add(l); beams.push({ l: l, t: 0.06 }); }
  var ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function cellAt(cx, cy) {
    ndc.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(ndc, cam); var pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.5), hit = new THREE.Vector3();
    if (!ray.ray.intersectPlane(pl, hit)) return null; var x = Math.floor(hit.x / CS + CW / 2), z = Math.floor(hit.z / CS + CH / 2); if (x < 0 || z < 0 || x >= CW || z >= CH) return null; return [x, z];
  }
  function closePop() { if (pop) { pop.remove(); pop = null; } if (hl) hl.visible = false; }
  function openPop(cx, cy) {
    closePop(); if (G.state !== 'play') return; if (takeBonus(cx, cy)) return; var cell = cellAt(cx, cy); if (!cell) return; var x = cell[0], z = cell[1];
    if (grid[x][z] === 1) return; var p = cellPos(x, z); hl.position.set(p.x, 0.6, p.z); hl.visible = true;
    pop = c.el('div', 'ze-pop'); pop.style.left = Math.min(innerWidth - 200, cx + 10) + 'px'; pop.style.top = Math.min(innerHeight - 220, cy - 20) + 'px';
    if (grid[x][z] === 0) Object.keys(TW).forEach(function (k) { var t = TW[k], b = c.el('button', '', '<span>' + t.icon + ' ' + c.esc(t[R.lang]) + '</span><span>🪙 ' + t.cost + '</span>'); b.dataset.cost = t.cost; b.disabled = money < t.cost; b.onclick = function (e) { e.stopPropagation(); buildTower(x, z, k); closePop(); }; pop.appendChild(b); });
    else { var tw = towers.find(function (t) { return t.x === x && t.z === z; }); if (!tw) return; var cost = Math.round(TW[tw.k].cost * 0.8 * tw.lvl);
      pop.appendChild(c.el('div', '', '<b>' + TW[tw.k].icon + ' ' + c.esc(TW[tw.k][R.lang]) + ' Lv ' + tw.lvl + '</b>'));
      if (tw.lvl < 3) { var up = c.el('button', '', '<span>⬆ ' + L.upgrade + '</span><span>🪙 ' + cost + '</span>'); up.dataset.cost = cost; up.disabled = money < cost; up.onclick = function (e) { e.stopPropagation(); if (money < cost) return; money -= cost; tw.spent += cost; tw.lvl++; tw.g.scale.setScalar(1 + (tw.lvl - 1) * 0.15); c.AU.play('power'); c.burst({ x: tw.p.x, y: 3, z: tw.p.z }, ['#ffd84d', '#ffffff'], 24, 8, 0.2, 0.6); closePop(); }; pop.appendChild(up); }
      var sell = c.el('button', '', '<span>💰 ' + L.sell + '</span><span>+' + Math.round(tw.spent * 0.6) + '</span>'); sell.onclick = function (e) { e.stopPropagation(); money += Math.round(tw.spent * 0.6); grid[x][z] = 0; scene.remove(tw.g); towers.splice(towers.indexOf(tw), 1); c.AU.play('coin'); closePop(); }; pop.appendChild(sell);
      var ring = c.mesh(c.CYL, c.mat(TW[tw.k].col, { glow: 1, opacity: 0.18 }), tw.p.x, 0.6, tw.p.z, tStat(tw).range * 2, 0.05, tStat(tw).range * 2); ring.castShadow = false; setTimeout(function () { scene.remove(ring); }, 1500); }
    c.ui.appendChild(pop);
  }
  M.click = function (e) { if (e.target !== c.cv) return; openPop(e.clientX, e.clientY); };
  M.touchTap = function (e) { M._tap = [e.clientX, e.clientY, performance.now()]; };
  c.cv.addEventListener('touchend', function () {});
  document.addEventListener('pointerup', function (e) { if (e.pointerType === 'touch' && M._tap && performance.now() - M._tap[2] < 300 && Math.hypot(e.clientX - M._tap[0], e.clientY - M._tap[1]) < 12) openPop(e.clientX, e.clientY); });
  M.wheel = function (d) { dist = c.clamp(dist + d * 0.05, 30, 150 * DK); };
  M.key = function (code) { if (code === 'KeyN' && !inWave && G.state === 'play') startWave(); if (code === 'Escape') closePop(); };
  function clearAll() { closePop(); objs.forEach(function (o) { scene.remove(o); }); objs = []; towers = []; enemies.forEach(function (e) { scene.remove(e.m); e.hb.remove(); }); enemies = []; shots.forEach(function (s) { scene.remove(s.m); }); shots = []; bons.forEach(function (b) { scene.remove(b.m); scene.remove(b.ring); }); bons = []; bossE = null; c.bossUI.style.display = 'none'; }
  function setup() { buildMap(); bonLeft = {}; var exB = R.extras || {}; ['heart', 'shield', 'fast', 'dbl'].forEach(function (k) { if (exB[k]) bonLeft[k] = exB[k]; }); shieldN = 0; rateT = 0; dmgT = 0; wave = 0; inWave = false; money = (R.money || 160) + level * 40; nextB.disabled = false; auto = 12; }
  M.clear = clearAll;
  M.coach = function () { var T = c.touch;
    return { goal: K ? '몬스터가 🏠 집에 닿지 못하게 막아요!' : 'Stop the monsters before they reach your 🏠 house!',
      steps: [{ t: '🏗️ ' + (K ? (T ? '빈 칸을 눌러 타워를 지어요' : '빈 칸을 클릭해서 타워를 지어요') : (T ? 'Tap an empty square to build a tower' : 'Click an empty square to build a tower')), done: function () { return towers.length > 0; }, max: 25 },
        { t: '▶️ ' + (K ? '준비되면 "다음 웨이브"를 눌러요' : 'Press “Next wave” when you are ready'), done: function () { return inWave; }, max: 15 },
        { t: '⬆️ ' + (K ? '코인이 모이면 타워를 눌러 업그레이드해요' : 'Got coins? Tap a tower to upgrade it'), max: 7 }] }; };
  M.begin = function () { level = 1; G.level = 1; lives = R.lives; setup(); c.say(K ? '타워를 지어요!' : 'Build towers!', K ? '빈 칸을 눌러요' : 'Click an empty square', 2.4); };
  M.idle = function () { if (!objs.length) buildMap(); var t = performance.now() / 1000; cam.position.set(Math.sin(t * 0.1) * 70 * DK, 50 * DK, Math.cos(t * 0.1) * 70 * DK); cam.lookAt(0, 0, 0); };
  M.player = null;
  return M;
};

// ================================================================ SPACE: fly forward, shoot, dodge, boss
MODES.space = function (c) {
  var THREE = c.THREE, G = c.G, R = c.R, L = c.L, K = c.K, scene = c.scene, cam = c.cam;
  var M = { view: 'third', shiftLock: false, drag: false, player: null };
  var xq = [];
  function makeXQ() { xq = []; var ex = R.extras || {}, map = { heart: 'heal', shield: 'shield', fast: 'gun', dbl: 'bomb' }; for (var k in map) for (var i = 0; i < (ex[k] || 0); i++) xq.push({ k: map[k], at: Math.random() * 0.9 + 0.05 }); xq.sort(function (a, b) { return a.at - b.at; }); }
  var ship = null, objs = [], foes = [], shots = [], eshots = [], rocks = [], pups = [], level = 1, dist = 0, goal = 0, spawnT = 0, rockT = 0, bossE = null, lives = R.lives, roll = 0, rollT = 0, bombs = 3;
  var row = c.el('div', 'ze-row'), hpBar = c.el('div', 'ze-bar', '<i style="width:100%"></i>'), prog = c.el('div', 'ze-bar', '<i style="width:0%;background:linear-gradient(90deg,#3fc6d9,#8ee05a)"></i>'); c.hud.append(hpBar, prog, row);
  if (c.touch) { c.touchBtn('fire', '🔫', 24, 30, 92); c.touchBtn('bomb', '💣', 24, 140, 66); c.touchBtn('roll', '🌀', 120, 30, 66); }
  function add(o) { objs.push(o); return o; }
  var BOUND = { x: 16, y: 9 };
  function shipModel(col) {
    var g = new THREE.Group(), m = c.mat, ms = c.mesh;
    ms(c.CONE, m('#e9eef7', { metal: 0.4, rough: 0.35 }), 0, 0, -0.8, 1.3, 4.2, 1.3, g).rotation.x = -Math.PI / 2;
    ms(c.BOX, m(col), 0, -0.1, 0.6, 5.6, 0.18, 1.6, g); ms(c.BOX, m(col), -2.7, 0.4, 0.9, 0.2, 1, 0.9, g); ms(c.BOX, m(col), 2.7, 0.4, 0.9, 0.2, 1, 0.9, g);
    ms(c.SPH, m('#3fc6d9', { glow: 1, gi: 0.5, rough: 0.1 }), 0, 0.45, -0.3, 0.7, 0.5, 1.2, g);
    var f1 = ms(c.SPH, m('#ffb000', { glow: 1, gi: 2 }), -0.6, 0, 1.6, 0.4, 0.4, 0.6, g), f2 = ms(c.SPH, m('#ffb000', { glow: 1, gi: 2 }), 0.6, 0, 1.6, 0.4, 0.4, 0.6, g);
    g.userData.flames = [f1, f2]; scene.add(g); return g;
  }
  function foeModel(type, boss) {
    var g = new THREE.Group(), col = { alien: '#8ee05a', robot: '#9aa3b5', bots: '#e63946' }[R.enemy] || '#b28bff';
    if (boss) { c.mesh(c.CYL, c.mat('#5a5f6a', { metal: 0.5, rough: 0.4 }), 0, 0, 0, 16, 3, 16, g); c.mesh(c.SPH, c.mat(col, { glow: 1, gi: 0.4 }), 0, 1.6, 0, 7, 4, 7, g); for (var i = 0; i < 8; i++) c.mesh(c.SPH, c.mat('#ff4d6d', { glow: 1 }), Math.cos(i * 0.785) * 7.5, -0.5, Math.sin(i * 0.785) * 7.5, 1, 1, 1, g); g.rotation.x = 0.35; }
    else if (type === 'saucer') { c.mesh(c.CYL, c.mat('#c9cbd6', { metal: 0.5, rough: 0.3 }), 0, 0, 0, 3.4, 0.5, 3.4, g); c.mesh(c.SPH, c.mat(col, { glow: 1, gi: 0.5 }), 0, 0.4, 0, 1.6, 1.1, 1.6, g); g.rotation.x = 0.4; }
    else { c.mesh(c.BOX, c.mat(col), 0, 0, 0, 1.4, 0.8, 2.4, g); c.mesh(c.BOX, c.mat('#3a3f4b'), 0, 0, 0.2, 4, 0.2, 1, g); c.mesh(c.SPH, c.mat('#ff4d6d', { glow: 1 }), 0, 0.3, -1, 0.5, 0.4, 0.5, g); g.rotation.y = Math.PI; }
    scene.add(g); return g;
  }
  function makeSpace() {
    // floating space dust that flies past to show speed
    var gg = new THREE.BufferGeometry(), pts = []; for (var i = 0; i < 1500; i++) pts.push((Math.random() - 0.5) * 200, (Math.random() - 0.5) * 120, -Math.random() * 400);
    gg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); var dust = new THREE.Points(gg, new THREE.PointsMaterial({ color: '#cfe0ff', size: 0.35 })); scene.add(dust); add(dust); M.dust = dust;
    var pcol = c.PAL.props; for (var p = 0; p < 5; p++) { var pl = c.mesh(c.SPH, c.mat(pcol[p % pcol.length], { rough: 0.8 }), (Math.random() - 0.5) * 300, (Math.random() - 0.5) * 160, -260 - Math.random() * 120, 20 + Math.random() * 40); pl.castShadow = false; add(pl); }
  }
  function spawnFoe() {
    var n = 1 + Math.floor(Math.random() * 3 + level * 0.5), pat = Math.random() < 0.5 ? 'sine' : 'dive', y0 = (Math.random() - 0.5) * BOUND.y * 1.4, x0 = (Math.random() - 0.5) * BOUND.x * 1.4;
    for (var i = 0; i < n; i++) { var type = Math.random() < 0.4 ? 'saucer' : 'fighter'; var g = foeModel(type); var p = new THREE.Vector3(x0 + (i - n / 2) * 4, y0, -160 - i * 8); g.position.copy(p);
      foes.push({ m: g, p: p, hp: (type === 'saucer' ? 45 : 30) * (1 + (level - 1) * 0.3), t: Math.random() * 6, pat: pat, x0: p.x, y0: p.y, cool: 1 + Math.random() * 2, type: type, spd: 34 + level * 4 + R.difficulty * 3 }); }
  }
  function spawnRock() { var s = 1.5 + Math.random() * 3.5, m = c.mesh(c.ICO, c.mat(['#8a8f96', '#7d838a', '#a08070'][(Math.random() * 3) | 0], { flat: 1 }), (Math.random() - 0.5) * BOUND.x * 2.4, (Math.random() - 0.5) * BOUND.y * 2.4, -170, s * 2); add(m); rocks.push({ m: m, r: s, hp: s * 20, spin: new THREE.Vector3(Math.random(), Math.random(), Math.random()) }); }
  function spawnBoss() { var g = foeModel('boss', true); g.position.set(0, 4, -150); bossE = { m: g, p: g.position, hp: 2500 * (1 + (level - 1) * 0.5) * (0.7 + R.difficulty * 0.2), max: 0, t: 0, cool: 2, boss: true, phase: 0 }; bossE.max = bossE.hp; c.bossUI.style.display = 'block'; c.bossUI.querySelector('.ze-bname').textContent = '👑 ' + L.boss; c.say('👑 ' + L.boss + '!', '', 1.6); c.AU.play('boss'); }
  function shoot() {
    if (S.cool > 0) return; S.cool = 0.13; c.count.shoot++; var lv = S.gun;
    var offs = lv >= 3 ? [-1.4, 0, 1.4] : lv === 2 ? [-0.8, 0.8] : [0];
    offs.forEach(function (o) { var m = c.mesh(c.BOX, c.mat(R.color, { glow: 1, gi: 1.8 }), ship.position.x + o, ship.position.y, ship.position.z - 2, 0.18, 0.18, 2.2); m.castShadow = false; shots.push({ m: m, vx: lv >= 3 ? o * 0.06 : 0 }); });
    c.AU.play('laser');
  }
  var S = { hp: 100, cool: 0, gun: 1, shield: 0, inv: 0 };
  function hurtShip(d) {
    if (S.inv > 0 || rollT > 0) return; if (S.shield > 0) { S.shield = 0; c.AU.play('hit'); return; }
    S.hp -= d; S.inv = 0.6; c.hurtFlash(); c.shake(0.6); c.AU.play('hurt');
    if (S.hp <= 0) { lives--; c.burst(ship.position, ['#ff6a00', '#ffd84d', '#ffffff'], 80, 20, 0.35, 1.2); c.AU.play('boom');
      if (lives <= 0) { ship.visible = false; c.endScreen(false, { stats: [[L.score, G.score], [L.kills, G.kills], [L.level, level], [L.lives, 0]] }); return; }
      S.hp = 100; S.inv = 2.5; S.gun = Math.max(1, S.gun - 1); c.say('💫', (K ? '목숨 ' : 'Lives: ') + lives, 1.4); }
  }
  function killFoe(f, i) { foes.splice(i, 1); scene.remove(f.m); G.kills++; G.score += 25 * level; c.AU.play('pop'); c.burst(f.p, ['#ff6a00', '#ffd84d', '#ffffff', '#8ee05a'], 30, 16, 0.3, 0.8, 0); if (R.powerups && Math.random() < 0.12) dropPup(f.p); G.emit('kill', f); }
  function dropPup(p, kk) { var k = kk || ['gun', 'gun', 'shield', 'heal', 'bomb'][(Math.random() * 5) | 0], col = { gun: '#ffd84d', shield: '#7ad3ff', heal: '#ff4d6d', bomb: '#ff6a00' }[k]; var m = c.mesh(c.ICO, c.mat(col, { glow: 1, gi: 0.8 }), p.x, p.y, p.z, 1.6); add(m); pups.push({ m: m, k: k }); }
  M.update = function (dt) {
    var keys = c.keys(), inp = c.moveInput(), tx = inp.x, ty = inp.y;
    if (!c.touch && !c.mouse.down && Math.abs(c.mouse.x - innerWidth / 2) + Math.abs(c.mouse.y - innerHeight / 2) > 0 && M.useMouse) { tx = c.clamp((c.mouse.x / innerWidth - 0.5) * 3, -1, 1); ty = c.clamp(-(c.mouse.y / innerHeight - 0.5) * 3, -1, 1); }
    if (c.touch && c.joy.id != null) { tx = c.joy.x; ty = -c.joy.y; }
    var v = ship.userData.v || (ship.userData.v = new THREE.Vector2()); v.x = c.damp(v.x, tx * 22, 6, dt); v.y = c.damp(v.y, ty * 16, 6, dt);
    ship.position.x = c.clamp(ship.position.x + v.x * dt, -BOUND.x, BOUND.x); ship.position.y = c.clamp(ship.position.y + v.y * dt, -BOUND.y, BOUND.y);
    if ((keys.KeyQ || keys.KeyE || c.tbtns.roll) && rollT <= -0.6) { rollT = 0.5; roll = keys.KeyE ? -1 : 1; c.AU.play('boost'); }
    if (rollT > -0.6) rollT -= dt;
    ship.rotation.z = rollT > 0 ? roll * (1 - rollT / 0.5) * Math.PI * 2 : c.damp(ship.rotation.z, -v.x * 0.03, 8, dt); ship.rotation.x = c.damp(ship.rotation.x, v.y * 0.02, 8, dt);
    ship.userData.flames.forEach(function (f) { f.scale.z = 0.6 + Math.random() * 0.6; });
    if (Math.random() < 0.8) c.burst({ x: ship.position.x, y: ship.position.y, z: ship.position.z + 2 }, ['#ffb000', '#ff6a00'], 1, 1, 0.2, 0.25, 0);
    S.cool -= dt; if (S.inv > 0) S.inv -= dt; ship.visible = S.inv <= 0 || Math.sin(G.t * 30) > 0;
    if (keys.Space || c.mouse.down || c.tbtns.fire || keys.KeyF) shoot();
    if ((keys.KeyB || c.tbtns.bomb) && bombs > 0 && !M.bHeld) { bombs--; c.AU.play('boom'); c.shake(1.5); c.burst(ship.position, ['#ffffff', '#ffd84d', '#ff6a00'], 120, 40, 0.4, 1, 0); for (var b = foes.length - 1; b >= 0; b--) if (foes[b].p.z > -120) killFoe(foes[b], b); eshots.forEach(function (s) { scene.remove(s.m); }); eshots = []; if (bossE) bossE.hp -= 200; }
    M.bHeld = keys.KeyB || c.tbtns.bomb;
    // move the world
    var fwd = 40 * c.S * (bossE ? 0.3 : 1); dist += fwd * dt;
    while (xq.length && dist >= xq[0].at * goal) dropPup({ x: (Math.random() - 0.5) * BOUND.x * 1.4, y: (Math.random() - 0.5) * BOUND.y * 1.2, z: -150 }, xq.shift().k);
    var pos = M.dust.geometry.attributes.position; for (var i = 0; i < pos.count; i++) { var z = pos.getZ(i) + fwd * 2.2 * dt; if (z > 20) z -= 400; pos.setZ(i, z); } pos.needsUpdate = true;
    if (!bossE && dist < goal) { spawnT -= dt; if (spawnT <= 0) { spawnFoe(); spawnT = Math.max(0.7, 2.6 - level * 0.3 - R.difficulty * 0.3) / Math.max(0.3, R.enemyCount); } rockT -= dt; if (rockT <= 0) { spawnRock(); rockT = 1.4 - level * 0.1; } }
    if (!bossE && dist >= goal && !M.bossDone && !foes.length) { if (R.boss || level === Math.max(1, R.levels)) spawnBoss(); else nextLevel(); }
    prog.firstChild.style.width = Math.min(100, dist / goal * 100) + '%';
    for (var f = foes.length - 1; f >= 0; f--) { var e = foes[f]; e.t += dt; e.p.z += e.spd * dt; if (e.pat === 'sine') { e.p.x = e.x0 + Math.sin(e.t * 2) * 6; e.p.y = e.y0 + Math.cos(e.t * 1.5) * 2; } else { e.p.x = c.damp(e.p.x, ship.position.x, 0.6, dt); e.p.y = c.damp(e.p.y, ship.position.y, 0.6, dt); }
      e.m.position.copy(e.p); if (e.type === 'saucer') e.m.rotation.y += dt * 3;
      e.cool -= dt; if (e.cool <= 0 && e.p.z < -20 && e.p.z > -120) { e.cool = 2.2 - R.difficulty * 0.3 + Math.random(); eShot(e.p, ship.position, 34); }
      if (e.p.distanceTo(ship.position) < 2.5) { hurtShip(25); killFoe(e, f); continue; }
      if (e.p.z > 20) { scene.remove(e.m); foes.splice(f, 1); } }
    for (var r = rocks.length - 1; r >= 0; r--) { var k = rocks[r]; k.m.position.z += fwd * 1.3 * dt; k.m.rotation.x += k.spin.x * dt; k.m.rotation.y += k.spin.y * dt; if (k.m.position.distanceTo(ship.position) < k.r + 1.2) { hurtShip(20); k.hp = 0; } if (k.hp <= 0) { c.burst(k.m.position, ['#8a8f96', '#a08070', '#ffd84d'], 20, 12, 0.35, 0.7, 0); c.AU.play('pop'); G.score += 5; scene.remove(k.m); rocks.splice(r, 1); continue; } if (k.m.position.z > 20) { scene.remove(k.m); rocks.splice(r, 1); } }
    for (var s = shots.length - 1; s >= 0; s--) { var sh = shots[s]; sh.m.position.z -= 160 * dt; sh.m.position.x += sh.vx * 160 * dt; var gone = sh.m.position.z < -200;
      for (var j = foes.length - 1; j >= 0 && !gone; j--) if (foes[j].p.distanceTo(sh.m.position) < 2.4) { foes[j].hp -= 15; c.burst(sh.m.position, R.color, 4, 6, 0.12, 0.25, 0); if (foes[j].hp <= 0) killFoe(foes[j], j); gone = true; }
      for (var q = 0; q < rocks.length && !gone; q++) if (rocks[q].m.position.distanceTo(sh.m.position) < rocks[q].r + 0.6) { rocks[q].hp -= 15; gone = true; c.burst(sh.m.position, '#cfc8b6', 3, 5, 0.12, 0.25, 0); }
      if (!gone && bossE && Math.abs(sh.m.position.z - bossE.p.z) < 4 && Math.hypot(sh.m.position.x - bossE.p.x, sh.m.position.y - bossE.p.y) < 8) { bossE.hp -= 15; gone = true; c.burst(sh.m.position, '#ffd84d', 4, 6, 0.15, 0.3, 0); c.dmgText(sh.m.position, '15', '#ffd84d'); }
      if (gone) { scene.remove(sh.m); shots.splice(s, 1); } }
    for (var es = eshots.length - 1; es >= 0; es--) { var o = eshots[es]; o.m.position.addScaledVector(o.v, dt); if (o.m.position.distanceTo(ship.position) < 1.4) { hurtShip(12); o.life = 0; } o.life -= dt; if (o.life <= 0 || o.m.position.z > 20) { scene.remove(o.m); eshots.splice(es, 1); } }
    for (var u = pups.length - 1; u >= 0; u--) { var pu = pups[u]; pu.m.position.z += fwd * 0.9 * dt; pu.m.rotation.y += dt * 3; if (pu.m.position.distanceTo(ship.position) < 2.6) { c.AU.play('power'); if (pu.k === 'gun') S.gun = Math.min(3, S.gun + 1); else if (pu.k === 'shield') S.shield = 1; else if (pu.k === 'heal') S.hp = Math.min(100, S.hp + 40); else bombs++; c.feedMsg({ gun: '🔫 +1', shield: '🛡️', heal: '❤️ +40', bomb: '💣 +1' }[pu.k]); scene.remove(pu.m); pups.splice(u, 1); continue; } if (pu.m.position.z > 20) { scene.remove(pu.m); pups.splice(u, 1); } }
    if (bossE) stepBoss(dt);
    if (S.shield > 0 && !S.bub) { S.bub = c.mesh(c.SPH, c.mat('#7ad3ff', { glow: 1, gi: 0.4, opacity: 0.3 }), 0, 0, 0, 7, 4, 7, ship); }
    if (S.shield <= 0 && S.bub) { ship.remove(S.bub); S.bub = null; }
    cam.position.set(ship.position.x * 0.6, ship.position.y * 0.6 + 3.2, 13); cam.lookAt(ship.position.x * 0.8, ship.position.y * 0.8, -20);
    hpBar.firstChild.style.width = Math.max(0, S.hp) + '%';
    var h = '<span class="ze-pill">⭐ ' + G.score + '</span><span class="ze-pill">❤️ ' + lives + '</span><span class="ze-pill">💣 ' + bombs + '</span><span class="ze-pill">🔫 ' + S.gun + '</span><span class="ze-pill">' + L.level + ' ' + level + '/' + Math.max(1, R.levels) + '</span>';
    if (row._h !== h) { row.innerHTML = h; row._h = h; }
  };
  function eShot(from, to, spd) { var m = c.mesh(c.SPH, c.mat('#ff4d6d', { glow: 1, gi: 1.5 }), from.x, from.y, from.z, 0.7); m.castShadow = false; var v = to.clone().sub(from).normalize().multiplyScalar(spd); eshots.push({ m: m, v: v, life: 5 }); }
  function stepBoss(dt) {
    var b = bossE; b.t += dt; b.p.z = c.damp(b.p.z, -60, 0.8, dt); b.p.x = Math.sin(b.t * 0.6) * 10; b.p.y = 4 + Math.sin(b.t * 0.9) * 3; b.m.rotation.y += dt * 0.8;
    b.cool -= dt; if (b.cool <= 0) { b.phase = (b.phase + 1) % 3; b.cool = 2.2 - R.difficulty * 0.3;
      if (b.phase === 0) for (var i = 0; i < 14; i++) { var a = i / 14 * Math.PI * 2; eShot(b.p, b.p.clone().add(new THREE.Vector3(Math.cos(a) * 20, Math.sin(a) * 12, 60)), 26); }
      else if (b.phase === 1) for (var j = 0; j < 5; j++) setTimeout(function () { if (bossE) eShot(bossE.p, ship.position, 40); }, j * 160);
      else { for (var k = 0; k < 3; k++) spawnFoe(); } }
    c.bossUI.querySelector('i').style.width = Math.max(0, b.hp / b.max * 100) + '%';
    if (b.hp <= 0) { c.burst(b.p, ['#ff6a00', '#ffd84d', '#ffffff', '#b28bff'], 200, 40, 0.5, 1.6, 0); c.AU.play('boom'); c.shake(2); c.hitStop(0.5); scene.remove(b.m); bossE = null; c.bossUI.style.display = 'none'; G.score += 2000 * level; M.bossDone = true; G.emit('kill', b);
      setTimeout(function () { if (G.state === 'play') nextLevel(); }, 1500); }
  }
  function nextLevel() {
    if (level >= Math.max(1, R.levels)) { c.endScreen(true, { stars: lives >= R.lives ? 3 : lives > 1 ? 2 : 1, stats: [[L.score, G.score], [L.kills, G.kills], [L.level, level], [L.lives, lives]] }); return; }
    level++; G.level = level; dist = 0; goal = (1200 + level * 300) * [0, 0.6, 1, 1.5][R.size]; makeXQ(); M.bossDone = false; c.say('🎉 ' + L.levelClear, L.level + ' ' + level, 2.2); c.AU.play('win'); G.emit('level', level);
    if (R.powerups) setTimeout(function () { if (G.state !== 'play') return; var X = function (ko, en) { return K ? ko : en; }; c.perkScreen([
      { i: '🔫', t: X('총 한 단계 업', 'Gun level up'), f: function () { S.gun = Math.min(3, S.gun + 1); } }, { i: '❤️', t: X('체력 가득 + 목숨 1', 'Full health + 1 life'), f: function () { S.hp = 100; lives++; } },
      { i: '💣', t: X('폭탄 +2', '+2 bombs'), f: function () { bombs += 2; } }, { i: '🛡️', t: X('방패', 'A shield'), f: function () { S.shield = 1; } }]); }, 900);
  }
  function clearAll() { objs.forEach(function (o) { scene.remove(o); }); objs = []; [foes, rocks, pups].forEach(function (a) { a.forEach(function (x) { scene.remove(x.m); }); }); foes = []; rocks = []; pups = []; shots.forEach(function (s) { scene.remove(s.m); }); shots = []; eshots.forEach(function (s) { scene.remove(s.m); }); eshots = []; if (bossE) scene.remove(bossE.m); bossE = null; c.bossUI.style.display = 'none'; if (ship) { scene.remove(ship); ship = null; } }
  M.clear = clearAll;
  M.coach = function () { var T = c.touch;
    return { goal: K ? '끝까지 날아가서 ' + (R.boss ? '보스를 물리쳐요!' : '모든 레벨을 깨요!') : 'Fly to the end and ' + (R.boss ? 'beat the boss!' : 'clear every level!'),
      steps: [{ t: '🚀 ' + (K ? (T ? '조이스틱으로 날아요' : 'WASD나 마우스로 날아요') : (T ? 'Fly with the stick' : 'Fly with WASD or the mouse')), done: function () { return ship && Math.hypot(ship.position.x, ship.position.y) > 3; } },
        { t: '💥 ' + (K ? (T ? '🔥 버튼으로 쏴요' : '클릭이나 스페이스로 쏴요') : (T ? 'Shoot with the fire button' : 'Shoot: hold click or Space')), done: function () { return c.count.shoot > 0; } },
        { t: '💣 ' + (K ? '위험할 땐 ' + (T ? '💣 버튼' : 'B') + '로 폭탄!' : 'In trouble? Bomb with ' + (T ? '💣' : 'B')), max: 6 }] }; };
  M.begin = function () { level = 1; G.level = 1; lives = R.lives; bombs = 3; dist = 0; goal = 1500 * [0, 0.6, 1, 1.5][R.size]; makeXQ(); M.bossDone = false; S.hp = 100; S.gun = 1; S.shield = 0; S.inv = 0; makeSpace(); ship = shipModel(R.color); M.player = { pos: ship.position }; c.say('🚀 ' + L.go, L.level + ' 1', 1.4); };
  M.idle = function () { if (!objs.length) makeSpace(); var t = performance.now() / 1000; cam.position.set(Math.sin(t * 0.2) * 6, 3, 14); cam.lookAt(0, 0, -30); var pos = M.dust.geometry.attributes.position; for (var i = 0; i < pos.count; i++) { var z = pos.getZ(i) + 0.6; if (z > 20) z -= 400; pos.setZ(i, z); } pos.needsUpdate = true; };
  M.useMouse = false;
  return M;
};

// ---------------------------------------------------------------- sports: baseball, bowling, mini golf, net games (tennis, ping-pong, badminton, volleyball), archery (and darts)
// recipe: { genre: 'sport', sport: 'baseball' | 'bowling' | 'golf' | 'tennis' | 'archery', skin: '' | 'cricket' | 'softball' | 'pingpong' | 'badminton' | 'volleyball' | 'darts', levels = innings / frames / holes / sets / rounds }
MODES.sport = function (c) {
  var THREE = c.THREE, G = c.G, R = c.R, L = c.L, K = c.K, scene = c.scene, cam = c.cam;
  var SP0 = SPORTS.indexOf(R.sport) >= 0 ? R.sport : 'baseball', M = { view: 'third', shiftLock: false, drag: SP0 === 'golf' ? undefined : false, player: null };
  var SP = SPORTS.indexOf(R.sport) >= 0 ? R.sport : 'baseball', SK = R.skin || '', objs = [], game = null, built = false, rnd = Math.random;
  var X = function (ko, en) { return K ? ko : en; };
  var row = c.el('div', 'ze-row'), hint = c.el('div', 'ze-hint'), meter = c.el('div', 'ze-bar', '<i style="width:0%;background:linear-gradient(90deg,#8ee05a,#ffd84d,#ff4d6d)"></i>');
  meter.style.cssText = 'position:absolute;left:50%;bottom:70px;transform:translateX(-50%);width:260px;height:22px;display:none'; c.hud.append(row); c.ui.append(hint, meter); hint.style.display = 'none';
  if (c.touch) c.touchBtn('go', { baseball: '🏏', bowling: '🎳', golf: '⛳', tennis: '🎾', archery: '🏹' }[SP], 24, 30, 96);
  function add(o) { objs.push(o); return o; }
  function m(col, o) { return c.mat(col, o); }
  function box(col, x, y, z, w, h, d, o, par) { var b = c.mesh(c.BOX, m(col, o), x, y, z, w, h, d, par); if (!par) add(b); return b; }
  function setRow(h) { if (row._h !== h) { row.innerHTML = h; row._h = h; } }
  function tip(t) { hint.textContent = t; hint.style.display = t ? '' : 'none'; }
  function pill(t) { return '<span class="ze-pill">' + t + '</span>'; }
  var prevGo = false, goEdge = false, goHeld = false;
  function readGo() { var k = c.keys(); goHeld = !!(k.Space || k.KeyF || k.Enter || c.mouse.down || c.tbtns.go); goEdge = goHeld && !prevGo; prevGo = goHeld; }
  // a sporty person: legs, body in the team color, head, cap; arm groups to swing things with
  function person(col, x, z, face, cap) {
    var g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = face || 0; scene.add(g); add(g);
    var pants = m('#2b2d42'), skin = m(['#f1c9a5', '#d9a273', '#a86b42', '#6b4226'][(rnd() * 4) | 0]);
    c.mesh(c.CYL, pants, -0.2, 0.42, 0, 0.3, 0.84, 0.3, g); c.mesh(c.CYL, pants, 0.2, 0.42, 0, 0.3, 0.84, 0.3, g);
    c.mesh(c.CYL, m(col), 0, 1.25, 0, 0.82, 0.95, 0.56, g); c.mesh(c.BOX, m('#ffffff'), 0, 1.3, 0.29, 0.34, 0.34, 0.02, g);
    c.mesh(c.SPH, skin, 0, 2.02, 0, 0.62, 0.62, 0.62, g);
    if (cap !== false) { c.mesh(c.SPH, m(col), 0, 2.16, 0, 0.66, 0.42, 0.66, g); c.mesh(c.BOX, m(col), 0, 2.12, 0.33, 0.5, 0.06, 0.34, g); }
    c.mesh(c.SPH, m('#1a1a1a'), -0.12, 2.06, 0.29, 0.08, 0.08, 0.04, g); c.mesh(c.SPH, m('#1a1a1a'), 0.12, 2.06, 0.29, 0.08, 0.08, 0.04, g);
    var arms = []; [-1, 1].forEach(function (s) { var a = new THREE.Group(); a.position.set(s * 0.5, 1.62, 0); g.add(a); c.mesh(c.CYL, skin, 0, -0.38, 0, 0.2, 0.75, 0.2, a); arms.push(a); });
    g.userData.arms = arms; return g;
  }
  function animRun(g, t, on) { var a = g.userData.arms; if (!a) return; var s = on ? Math.sin(t * 14) * 0.9 : 0; a[0].rotation.x = s; a[1].rotation.x = -s; }
  // seats full of fans around a spot; they jump when you do something great
  var crowd = null, hype = 0;
  function stands(cx, cz, rad, a0, a1, rows) {
    var n = 0, list = []; for (var r = 0; r < rows; r++) { var rr = rad + r * 1.6, step = 1.3 / rr; for (var a = a0; a <= a1; a += step) list.push([cx + Math.sin(a) * rr, r * 0.9 + 0.6, cz - Math.cos(a) * rr, a]); }
    var steps = new THREE.InstancedMesh(c.BOX, m('#6d7280'), list.length), fans = new THREE.InstancedMesh(c.SPH, new THREE.MeshStandardMaterial({ roughness: 0.8 }), list.length), d = new THREE.Object3D(), col = new THREE.Color();
    var PALF = ['#e63946', '#3fc6d9', '#ffd84d', '#8ee05a', '#ff6fae', '#ffffff', R.color, R.color];
    list.forEach(function (p, i) { d.position.set(p[0], p[1] - 0.5, p[2]); d.rotation.set(0, -p[3], 0); d.scale.set(1.4, 0.9 + p[1], 1.5); d.updateMatrix(); steps.setMatrixAt(i, d.matrix);
      d.position.set(p[0], p[1] + 0.55, p[2]); d.scale.set(0.7, 0.95, 0.7); d.updateMatrix(); fans.setMatrixAt(i, d.matrix); fans.setColorAt(i, col.set(PALF[(rnd() * PALF.length) | 0])); n++; });
    steps.receiveShadow = true; scene.add(steps); scene.add(fans); add(steps); add(fans); crowd = { m: fans, list: list, d: d };
  }
  function crowdTick(dt) {
    if (!crowd) return; hype = Math.max(0, hype - dt * 0.5); if (hype <= 0 && !crowd.moving) return; crowd.moving = hype > 0;
    var d = crowd.d, t = G.t || performance.now() / 1000; for (var i = 0; i < crowd.list.length; i++) { var p = crowd.list[i], j = hype > 0 ? Math.max(0, Math.sin(t * 12 + i * 1.7)) * 0.6 * Math.min(1, hype) : 0; d.position.set(p[0], p[1] + 0.55 + j, p[2]); d.rotation.set(0, 0, 0); d.scale.set(0.7, 0.95, 0.7); d.updateMatrix(); crowd.m.setMatrixAt(i, d.matrix); }
    crowd.m.instanceMatrix.needsUpdate = true;
  }
  function cheer(v) { hype = Math.max(hype, v || 1.5); }
  function lights(xs) { xs.forEach(function (p) { box('#9aa0a6', p[0], 9, p[1], 0.5, 18, 0.5); var head = box('#ffffff', p[0], 18.4, p[1], 3, 1.4, 0.6, { glow: 1, gi: R.time === 'night' ? 2.2 : 0.4 }); head.lookAt(0, 0, 0); }); }
  function grassCol() { return { forest: '#4fa046', city: '#4a9a42', castle: '#5d9a45', desert: '#9dbb5a', snow: '#e6f1fb', moon: '#8d8f99', beach: '#e9d08f', lava: '#4a3a3e', candy: '#ff9ccc' }[R.map] || '#4fa046'; }
  function plane(col, w, d, x, z, y, o) { var p = c.mesh(c.BOX, m(col, o), x || 0, (y || 0) - 0.05, z || 0, w, 0.1, d); p.castShadow = false; add(p); return p; }
  function endGame(won, stars, stats, line) { tip(''); meter.style.display = 'none'; c.endScreen(won, { stars: stars, stats: stats, line: line }); }
  function ballMesh(col, size, glow) { var b = c.mesh(c.SPH, m(col, glow ? { glow: 1, gi: 0.3 } : { rough: 0.5 }), 0, -50, 0, size, size, size); add(b); return b; }
  function shadowDisc() { var s = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.35, depthWrite: false })); s.rotation.x = -Math.PI / 2; scene.add(s); add(s); return s; }

  // ============ BASEBALL (also cricket, softball): you bat, the other team fields ============
  function baseball() {
    var B = { inning: 1, top: true, outs: 0, balls: 0, strikes: 0, runs: 0, opp: 0, hits: 0, hr: 0, phase: 'wait', t: 1.5, innings: Math.max(1, R.levels || 3), swingT: -1, swung: false, pitch: null, fly: null, runners: [], fielders: [], msg: '' };
    var FENCE = 60 + (R.size - 2) * 8, HOME = new THREE.Vector3(0, 0, 0), BASES = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(13.4, 0, -13.4), new THREE.Vector3(0, 0, -26.8), new THREE.Vector3(-13.4, 0, -13.4)];
    var CR = SK === 'cricket', SOFT = SK === 'softball';
    var ball, shadow, batter, bat, pitcher, fieldSpots = [[22, 40], [31, 14], [31, -14], [22, -40], [46, -30], [52, 0], [46, 30]];
    function build() {
      plane(grassCol(), 260, 260, 0, -40, 0);
      for (var i = 0; i < 12; i++) plane(i % 2 ? grassCol() : new THREE.Color(grassCol()).offsetHSL(0, 0, 0.04).getStyle(), 8, 140, (i - 6) * 8 + 4, -60, 0.01).castShadow = false;
      var dirt = plane('#c9955b', 19, 19, 0, -13.4, 0.03); dirt.rotation.y = Math.PI / 4;
      var inner = plane(grassCol(), 12.6, 12.6, 0, -13.4, 0.05); inner.rotation.y = Math.PI / 4;
      plane('#c9955b', 3.4, 3.4, 0, -13.4, 0.07).rotation.y = Math.PI / 4; add(c.mesh(c.CYL, m('#c08a52'), 0, 0.12, -13.4, 3.2, 0.25, 3.2));
      BASES.forEach(function (b, i) { var s = box('#ffffff', b.x, 0.12, b.z, i ? 0.9 : 1, 0.12, i ? 0.9 : 1); s.rotation.y = Math.PI / 4; });
      [-1, 1].forEach(function (s) { var ln = box('#ffffff', s * FENCE * 0.38, 0.09, -FENCE * 0.38, 0.18, 0.04, FENCE * 1.07); ln.rotation.y = -s * Math.PI / 4; ln.castShadow = false; });
      for (var a = -47; a <= 47; a += 4) { var r = FENCE, x = Math.sin(a * Math.PI / 180) * r, z = -Math.cos(a * Math.PI / 180) * r, w = box(a % 8 ? '#1d5c3a' : '#215f3f', x, 1.6, z, 4.4, 3.2, 0.5); w.rotation.y = -a * Math.PI / 180; var tp = box('#ffd84d', x, 3.25, z, 4.4, 0.15, 0.55); tp.rotation.y = w.rotation.y; }
      stands(0, 0, FENCE + 3, -0.82, 0.82, 7); stands(0, 0, 26, 2.4, 3.9, 5);
      lights([[-40, -40], [40, -40], [-30, 14], [30, 14]]);
      var bd = box('#1a1f2e', 0, 9, -FENCE - 14, 22, 8, 1); bd.userData.board = 1; B.board = bd;
      pitcher = person('#e63946', 0, -13.4, 0); batter = person(R.color, -1.15, 0.25, Math.PI / 2);
      bat = new THREE.Group(); bat.position.set(0.15, 1.5, 0.35); batter.add(bat);
      if (CR) c.mesh(c.BOX, m('#e8d3a3'), 0, 0.75, 0, 0.32, 1.5, 0.08, bat); else c.mesh(c.CYL, m(SOFT ? '#ffd84d' : '#c68a4a', { rough: 0.4 }), 0, 0.8, 0, 0.14, 1.6, 0.14, bat);
      bat.rotation.z = -0.5; bat.rotation.x = -0.9;
      if (CR) { [-0.3, 0, 0.3].forEach(function (x) { box('#f2e6c9', x, 0.6, 1.1, 0.07, 1.2, 0.07); box('#f2e6c9', x, 0.6, -14.6, 0.07, 1.2, 0.07); }); }
      fieldSpots.forEach(function (f) { var a = f[1] * Math.PI / 180, x = Math.sin(a) * f[0], z = -Math.cos(a) * f[0]; var p = person('#e63946', x, z, Math.atan2(-x, -z)); B.fielders.push({ m: p, home: new THREE.Vector3(x, 0, z) }); });
      ball = ballMesh(CR ? '#b3202a' : SOFT ? '#f5e96a' : '#ffffff', SOFT ? 0.42 : 0.3); shadow = shadowDisc(); shadow.scale.setScalar(0.5);
    }
    function scoreTxt() { return pill('⚾ ' + X('이닝 ', 'Inning ') + B.inning + '/' + B.innings) + pill(X('나 ', 'You ') + B.runs + ' : ' + B.opp + X(' 상대', ' Rival')) + pill(X('아웃 ', 'Outs ') + '●'.repeat(B.outs) + '○'.repeat(3 - B.outs)) + pill('B ' + B.balls + ' · S ' + B.strikes) + pill(B.runners.some(function (r) { return r.base < 4; }) ? '🏃 ' + B.runners.map(function (r) { return ['', '1', '2', '3'][r.base] || ''; }).filter(Boolean).join(' ') : '◇'); }
    function topHalf() { // the rival team bats (quickly, in words), then you bat
      var w = [[0.5, 0.3, 0.12, 0.06, 0.02], [0.38, 0.32, 0.18, 0.08, 0.04], [0.28, 0.3, 0.22, 0.13, 0.07]][R.difficulty - 1], r = rnd(), n = 0; while (n < 4 && r > w[n]) { r -= w[n]; n++; }
      B.opp += n; c.say(X('상대 팀 공격 끝', 'Rival team batted'), n ? X('상대가 ' + n + '점 냈어요', 'They scored ' + n) : X('0점! 잘 막았어요', 'No runs!'), 2); B.phase = 'wait'; B.t = 2.4; B.top = false;
    }
    function newBatter() { B.balls = 0; B.strikes = 0; }
    function out(why) { B.outs++; c.say(why, X('아웃 ', 'Outs: ') + B.outs, 1.4); c.AU.play('hurt'); newBatter(); if (B.outs >= 3) endHalf(); else { B.phase = 'wait'; B.t = 1.6; } }
    function endHalf() {
      B.phase = 'wait'; B.t = 2.2; B.outs = 0; B.runners.forEach(function (r) { scene.remove(r.m); }); B.runners = [];
      if (B.inning >= B.innings && B.runs !== B.opp) { B.phase = 'done'; setTimeout(finish, 1200); return; }
      if (B.inning >= B.innings + 3) { B.phase = 'done'; setTimeout(finish, 1200); return; }
      B.inning++; G.level = B.inning; B.top = true; c.say(X('이닝 ', 'Inning ') + B.inning, B.inning > B.innings ? X('연장전!', 'Extra innings!') : '', 1.6);
    }
    function finish() { var won = B.runs > B.opp, tie = B.runs === B.opp; G.score = B.runs * 100 + B.hits * 20 + B.hr * 150;
      endGame(won || tie, won ? (B.runs - B.opp >= 3 ? 3 : 2) : 1, [[X('점수', 'Runs'), B.runs + ' : ' + B.opp], [X('안타', 'Hits'), B.hits], [X('홈런', 'Home runs'), B.hr], [X('점수', 'Score'), G.score]], tie ? X('무승부! 좋은 경기였어요.', 'A tie game! Great match.') : won ? '' : X('상대가 이겼어요. 다시 해 봐요!', 'The rival team won. Try again!')); }
    function walkOffCheck() { if (!B.top && B.inning >= B.innings && B.runs > B.opp) { B.phase = 'done'; c.say('🎉 ' + X('끝내기!', 'Walk-off win!'), '', 2); cheer(4); setTimeout(finish, 1800); return true; } return false; }
    function runnerTo(r, base) { r.path = []; for (var b = r.base + 1; b <= base; b++) r.path.push(BASES[b % 4]); r.base = base; }
    function advance(n, walk) {
      var scored = 0, list = B.runners.slice().sort(function (a, b) { return b.base - a.base; });
      if (walk) { var occ = {}; B.runners.forEach(function (r) { occ[r.base] = r; }); var force = 1; while (occ[force]) force++; for (var b = force - 1; b >= 1; b--) { runnerTo(occ[b], b + 1); } }
      else list.forEach(function (r) { runnerTo(r, Math.min(4, r.base + n)); });
      var bt = person(R.color, BASES[0].x, BASES[0].z, 0); var me = { m: bt, base: 0, path: [] }; runnerTo(me, walk ? 1 : n); B.runners.push(me);
      B.runners.forEach(function (r) { if (r.base >= 4 && !r.counted) { r.counted = 1; scored++; } });
      if (scored) { B.runs += scored; G.score = B.runs * 100; cheer(2 + scored); c.feedMsg('🏃 +' + scored + X('점', (scored > 1 ? ' runs' : ' run'))); }
      newBatter(); walkOffCheck();
    }
    function pitchNow() {
      var kinds = R.difficulty === 1 ? ['fast', 'slow'] : ['fast', 'curve', 'slow', 'fast'], k = kinds[(rnd() * kinds.length) | 0];
      var inZone = rnd() < 0.7, tx = inZone ? (rnd() - 0.5) * 0.9 : (rnd() < 0.5 ? -1 : 1) * (0.75 + rnd() * 0.5), ty = inZone ? 0.75 + rnd() * 0.65 : (rnd() < 0.5 ? 0.35 : 1.75);
      var spd = ({ fast: 24, curve: 19, slow: 14 }[k]) * [0.72, 0.88, 1.05][R.difficulty - 1] * (SOFT ? 0.85 : 1) * Math.min(1.4, c.S);
      B.pitch = { k: k, s: new THREE.Vector3(0.35, 1.9, -12.9), e: new THREE.Vector3(tx, ty, 0), u: 0, T: 12.9 / spd, curve: k === 'curve' ? (rnd() < 0.5 ? -1 : 1) * 0.9 : 0, zone: inZone };
      B.phase = 'pitch'; B.swung = false; B.swingT = -1; c.AU.play('shoot'); tip(k === 'curve' ? X('🌀 커브!', '🌀 Curveball!') : k === 'slow' ? X('🐢 느린 공', '🐢 Slow pitch') : X('🔥 빠른 공', '🔥 Fastball'));
    }
    function ballAt(u) { var p = B.pitch, v = new THREE.Vector3().lerpVectors(p.s, p.e, u); v.x += Math.sin(u * Math.PI) * p.curve * (1 - u * 0.3) + p.curve * u * u * 0.4; v.y += Math.sin(u * Math.PI) * 0.35; return v; }
    function swing() {
      if (B.swung) return; B.swung = true; B.swingT = 0; c.AU.play('boost');
      var p = B.pitch, ideal = 0.97, err = (ideal - p.u) * p.T, win = [0.17, 0.12, 0.085][R.difficulty - 1] * (SOFT ? 1.15 : 1), pos = ballAt(Math.min(1, p.u + 0.03));
      if (p.u < 0.7 || Math.abs(err) > win || Math.abs(pos.x) > 1.05 || pos.y < 0.25 || pos.y > 1.95) return; // a miss: the ball keeps going
      var q = Math.max(0, 1 - Math.abs(err) / win), aim = (c.keys().KeyA || c.keys().ArrowLeft ? -12 : 0) + (c.keys().KeyD || c.keys().ArrowRight ? 12 : 0) + (c.touch && c.joy.id != null ? c.joy.x * 14 : 0);
      var ang = (-err / win) * 46 + aim + (rnd() - 0.5) * 10, vel = 12 + 30 * q * (0.92 + rnd() * 0.16), el = q < 0.22 ? 3 + rnd() * 5 : 12 + 26 * q + (rnd() - 0.5) * 10;
      if (q > 0.93) { vel *= 1.08; c.hitStop(0.25); c.shake(0.6); }
      var a = ang * Math.PI / 180, e = el * Math.PI / 180;
      B.fly = { p: pos.clone(), v: new THREE.Vector3(Math.sin(a) * Math.cos(e) * vel, Math.sin(e) * vel, -Math.cos(a) * Math.cos(e) * vel), ang: ang, t: 0, q: q, air: el > 8, bounced: false, over: false };
      B.phase = 'fly'; tip(''); c.AU.play(q > 0.8 ? 'boom' : 'hit'); c.burst(pos, ['#ffffff', '#ffd84d'], 14, 8, 0.15, 0.4);
      // the closest fielder runs to where the ball will come down
      var land = landing(B.fly), best = null, bd = 1e9; B.fielders.forEach(function (f) { var d = f.home.distanceTo(land); if (d < bd) { bd = d; best = f; } }); B.chase = best; B.land = land;
    }
    function landing(f) { var g = 22, t = (f.v.y + Math.sqrt(f.v.y * f.v.y + 2 * g * Math.max(0, f.p.y))) / g; return new THREE.Vector3(f.p.x + f.v.x * t, 0, f.p.z + f.v.z * t); }
    function result(f) {
      var d = Math.hypot(f.p.x, f.p.z), foul = Math.abs(f.ang) > 45;
      if (foul) { c.say(X('파울!', 'Foul ball!'), '', 1.1); if (B.strikes < 2) B.strikes++; B.phase = 'wait'; B.t = 1.3; return; }
      if (f.over) { B.hits++; B.hr++; c.say('💥 ' + X('홈런!', 'HOME RUN!'), '', 2.4); cheer(5); c.AU.play('win'); for (var i = 0; i < 5; i++) setTimeout(function () { c.burst({ x: (rnd() - 0.5) * 40, y: 14 + rnd() * 8, z: -FENCE - 5 }, ['#ffd84d', '#ff6fae', '#3fc6d9', '#8ee05a', '#ffffff'], 40, 18, 0.35, 1.4, 4); }, i * 220); advance(4); B.phase = B.phase === 'done' ? 'done' : 'wait'; B.t = 2.6; G.emit('kill', { hr: 1 }); return; }
      var ch = B.chase, caught = f.air && ch && ch.m.position.distanceTo(new THREE.Vector3(f.p.x, 0, f.p.z)) < 2.2;
      if (caught) { c.AU.play('pop'); out(X('잡혔어요! 아웃', 'Caught! Out')); return; }
      if (!f.air && ch && ch.home.distanceTo(B.land) < [6, 9, 12][R.difficulty - 1]) { out(X('땅볼 아웃', 'Ground out')); return; }
      var n = f.wall ? (d > FENCE * 0.8 ? 3 : 2) : d < 30 ? 1 : d < 46 ? 2 : 3; B.hits++;
      c.say(['', X('안타!', 'Single!'), X('2루타!', 'Double!'), X('3루타!', 'Triple!')][n], '', 1.5); cheer(n); c.AU.play('coin'); advance(n); if (B.phase !== 'done') { B.phase = 'wait'; B.t = 2.2; } G.emit('kill', { hit: n });
    }
    return {
      build: build,
      state: function () { return { phase: B.phase, u: B.pitch ? B.pitch.u : 0, hits: B.hits, runs: B.runs, opp: B.opp, outs: B.outs, strikes: B.strikes, inning: B.inning, hr: B.hr }; },
      begin: function () { B.inning = 1; B.top = true; B.outs = 0; B.runs = 0; B.opp = 0; B.hits = 0; B.hr = 0; B.phase = 'wait'; B.t = 1.2; newBatter(); B.runners.forEach(function (r) { scene.remove(r.m); }); B.runners = []; M.player = { pos: batter.position, mesh: batter }; },
      update: function (dt) {
        readGo(); var t = G.t;
        if (B.phase === 'wait') { B.t -= dt; if (B.t <= 0) { if (B.top) topHalf(); else pitchNow(); } }
        else if (B.phase === 'pitch') {
          var p = B.pitch; p.u += dt / p.T; var pos = ballAt(Math.min(1.25, p.u)); ball.position.copy(pos); shadow.position.set(pos.x, 0.03, pos.z);
          pitcher.userData.arms[1].rotation.x = Math.max(-3, -p.u * 6);
          if (goEdge) swing();
          if (B.phase === 'pitch' && p.u > 1.25) { // went past
            if (B.swung) { B.strikes++; c.say(X('헛스윙!', 'Swing and a miss!'), 'S ' + B.strikes, 1); }
            else if (p.zone) { B.strikes++; c.say(X('스트라이크!', 'Strike!'), 'S ' + B.strikes, 1); }
            else { B.balls++; c.say(X('볼', 'Ball'), 'B ' + B.balls, 0.9); }
            tip(''); if (B.strikes >= 3) out(X('삼진 아웃!', 'Strike three!')); else if (B.balls >= 4) { c.say(X('볼넷! 1루로', 'Walk! Take your base'), '', 1.4); advance(1, true); if (B.phase !== 'done') { B.phase = 'wait'; B.t = 1.6; } } else { B.phase = 'wait'; B.t = 1.1; }
          }
        } else if (B.phase === 'fly') {
          var f = B.fly; f.t += dt; f.v.y -= 22 * dt; f.p.addScaledVector(f.v, dt);
          var d = Math.hypot(f.p.x, f.p.z);
          if (!f.over && !f.wall && d >= FENCE && Math.abs(f.ang) <= 45) { if (f.p.y > 3.3) f.over = true; else { f.wall = true; f.v.x *= -0.3; f.v.z *= -0.3; c.AU.play('hit'); } }
          if (f.p.y <= 0.15) { f.p.y = 0.15; if (!f.bounced) { f.bounced = true; f.air = f.air && !f.wall; result(f); } f.v.y = Math.abs(f.v.y) * 0.35; f.v.x *= 0.6; f.v.z *= 0.6; }
          if (f.over && f.t > 0.2 && !f.done) { f.done = 1; result(f); }
          ball.position.copy(f.p); shadow.position.set(f.p.x, 0.03, f.p.z);
          if (B.chase) { var ch = B.chase.m, tg = B.land, dv = new THREE.Vector3(tg.x - ch.position.x, 0, tg.z - ch.position.z); var spd = [6.5, 8, 9.5][R.difficulty - 1]; if (dv.length() > 0.5) { dv.setLength(Math.min(dv.length(), spd * dt)); ch.position.add(dv); ch.rotation.y = Math.atan2(dv.x, dv.z); animRun(ch, t, true); } }
          if (f.bounced && f.v.length() < 2 || f.t > 7) { if (!f.bounced) result(f); }
        }
        // fielders walk back home between plays
        if (B.phase !== 'fly') B.fielders.forEach(function (f) { var dv = f.home.clone().sub(f.m.position); dv.y = 0; if (dv.length() > 0.3) { dv.setLength(Math.min(dv.length(), 7 * dt)); f.m.position.add(dv); f.m.rotation.y = Math.atan2(dv.x, dv.z); animRun(f.m, t, true); } else { f.m.rotation.y = Math.atan2(-f.home.x, -f.home.z); animRun(f.m, t, false); } });
        if (B.phase !== 'pitch' && B.phase !== 'fly') { ball.position.set(0.35, 1.9, -12.9); shadow.position.set(0, -5, 0); pitcher.userData.arms[1].rotation.x = 0; }
        // runners run the bases
        for (var i = B.runners.length - 1; i >= 0; i--) { var r = B.runners[i]; if (r.path.length) { var tgt = r.path[0], dv2 = tgt.clone().sub(r.m.position); dv2.y = 0; var st = 10 * dt; if (dv2.length() <= st) { r.m.position.copy(tgt); r.path.shift(); } else { dv2.setLength(st); r.m.position.add(dv2); r.m.rotation.y = Math.atan2(dv2.x, dv2.z); } animRun(r.m, t, true); }
          else { animRun(r.m, t, false); if (r.base >= 4) { c.burst(r.m.position, ['#ffd84d', R.color], 20, 8, 0.2, 0.7); scene.remove(r.m); B.runners.splice(i, 1); } } }
        // bat swing
        if (B.swingT >= 0) { B.swingT += dt; var k = Math.min(1, B.swingT / 0.22); bat.rotation.x = -0.9 + k * 2.6; bat.rotation.z = -0.5 + k * 0.4; batter.userData.arms[0].rotation.x = -k * 1.4; batter.userData.arms[1].rotation.x = -k * 1.4; if (B.swingT > 0.6) { B.swingT = -1; bat.rotation.set(-0.9, 0, -0.5); batter.userData.arms[0].rotation.x = batter.userData.arms[1].rotation.x = -0.6; } }
        // camera: behind the plate, then follow a big hit
        if (B.phase === 'fly' && B.fly.q > 0.25) { var fp = B.fly.p; cam.position.x = c.damp(cam.position.x, fp.x * 0.35, 2.5, dt); cam.position.y = c.damp(cam.position.y, 4 + Math.min(10, fp.y * 0.4), 2.5, dt); cam.position.z = c.damp(cam.position.z, 6 + fp.z * 0.25, 2.5, dt); cam.lookAt(fp.x, fp.y * 0.8, fp.z); }
        else { cam.position.x = c.damp(cam.position.x, -0.2, 4, dt); cam.position.y = c.damp(cam.position.y, 2.4, 4, dt); cam.position.z = c.damp(cam.position.z, 5.2, 4, dt); cam.lookAt(0, 1.3, -12); }
        setRow(scoreTxt());
      },
      coach: function () { var T = c.touch; return { goal: X('상대보다 점수를 더 많이 내요! 담장을 넘기면 홈런!', 'Score more runs than the rival team! Over the fence is a home run!'),
        steps: [{ t: '👀 ' + X('투수가 던지는 공을 봐요', 'Watch the pitch'), max: 3 }, { t: '🏏 ' + X('공이 오면 ' + (T ? '🏏 버튼' : '클릭이나 스페이스') + '로 쳐요', 'Swing with ' + (T ? 'the 🏏 button' : 'click or Space') + ' as the ball reaches you'), done: function () { return B.hits > 0; }, max: 20 },
          { t: '↔️ ' + X('일찍 치면 왼쪽, 늦게 치면 오른쪽으로 가요', 'Swing early to pull it left, late to push it right'), max: 6 }] }; }
    };
  }

  // ============ BOWLING ============
  function bowling() {
    var W = { frame: 0, roll: 0, rolls: [], frames: Math.min(10, Math.max(1, R.levels || 10)), phase: 'aim', x: 0, ang: 0, pow: 0, t: 0, pins: [], ball: null, bv: null, gut: false, rival: 0, spin: 0 };
    var LW = 2.2, PIN0 = -24;
    function build() {
      var floor = plane('#2a2236', 60, 80, 0, -14, 0);
      for (var l = -2; l <= 2; l++) { plane(l ? '#c9935a' : '#d9a66b', LW * 2, 34, l * 6.4, -10, 0.02, { rough: 0.25 }); [-1, 1].forEach(function (s) { plane('#55505e', 0.6, 34, l * 6.4 + s * (LW + 0.3), -10, 0.0); }); if (l) for (var p = 0; p < 10; p++) { var r = p < 1 ? 0 : p < 3 ? 1 : p < 6 ? 2 : 3, q = p - [0, 1, 3, 6][r]; add(c.mesh(c.CYL, m('#ffffff'), l * 6.4 + (q - r / 2) * 0.55, 0.45, PIN0 - r * 0.5, 0.24, 0.9, 0.24)); } }
      for (var a = 0; a < 7; a++) { var ar = box('#7a4a2a', (a - 3) * 0.6, 0.03, -4 - Math.abs(a - 3) * 0.5, 0.18, 0.02, 0.5); ar.castShadow = false; }
      box('#1b1726', 0, 3, PIN0 - 4, 40, 6, 1); box('#ff6fae', 0, 5.6, PIN0 - 3.4, 30, 0.3, 0.3, { glow: 1, gi: 1.2 }); box('#3fc6d9', 0, 5.2, PIN0 - 3.4, 30, 0.2, 0.3, { glow: 1, gi: 1.2 });
      for (var i = 0; i < 6; i++) box(['#ff6fae', '#3fc6d9', '#ffd84d', '#8ee05a'][i % 4], (i - 2.5) * 7, 7.5, -14, 0.3, 0.3, 30, { glow: 1, gi: 0.8 });
      W.ball = c.mesh(c.SPH, m(R.color, { rough: 0.15, metal: 0.3 }), 0, 0.36, 2, 0.72, 0.72, 0.72); add(W.ball);
      W.arrow = box('#ffd84d', 0, 0.06, -1, 0.12, 0.04, 3, { glow: 1, gi: 0.8 }); W.arrow.castShadow = false;
    }
    function rackPins(all) {
      W.pins.forEach(function (p) { if (all || p.down) { scene.remove(p.m); p.gone = true; } }); W.pins = W.pins.filter(function (p) { return !p.gone; });
      if (all || !W.pins.length) { W.pins.forEach(function (p) { scene.remove(p.m); }); W.pins = []; for (var p = 0; p < 10; p++) { var r = p < 1 ? 0 : p < 3 ? 1 : p < 6 ? 2 : 3, q = p - [0, 1, 3, 6][r];
        var g = new THREE.Group(); c.mesh(c.CYL, m('#ffffff', { rough: 0.3 }), 0, 0.45, 0, 0.26, 0.9, 0.26, g); c.mesh(c.SPH, m('#ffffff', { rough: 0.3 }), 0, 0.95, 0, 0.22, 0.26, 0.22, g); c.mesh(c.CYL, m('#e63946'), 0, 0.78, 0, 0.27, 0.07, 0.27, g);
        var x = (q - r / 2) * 0.55, z = PIN0 - r * 0.5; g.position.set(x, 0, z); scene.add(g); add(g); W.pins.push({ m: g, x: x, z: z, vx: 0, vz: 0, down: false, tilt: 0, dir: 0 }); } }
      else W.pins.forEach(function (p) { p.vx = p.vz = 0; });
    }
    function total(upTo) { var r = W.rolls, s = 0, i = 0; for (var f = 0; f < (upTo == null ? W.frames : upTo); f++) { if (i >= r.length) break; if (r[i] === 10) { s += 10 + (r[i + 1] || 0) + (r[i + 2] || 0); i++; } else if ((r[i] || 0) + (r[i + 1] || 0) === 10) { s += 10 + (r[i + 2] || 0); i += 2; } else { s += (r[i] || 0) + (r[i + 1] || 0); i += 2; } } return s; }
    function roll() { var spd = (11 + W.pow * 13) * Math.min(1.3, c.S); W.bv = new THREE.Vector2(Math.sin(W.ang) * spd, -Math.cos(W.ang) * spd); W.phase = 'roll'; W.t = 0; W.gut = false; meter.style.display = 'none'; W.arrow.visible = false; c.AU.play('boost'); tip(''); }
    function afterRoll() {
      var down = W.pins.filter(function (p) { return p.down; }).length, before = W.roll === 0 ? 0 : W.rolls[W.rolls.length - 1], n = W.roll === 0 ? down : down - 0; // pins down this roll (downed pins were cleared after roll 1)
      W.rolls.push(n); var strike = W.roll === 0 && n === 10, spare = W.roll === 1 && before + n === 10, last = W.frame === W.frames - 1;
      if (strike) { c.say('🎳 ' + X('스트라이크!', 'STRIKE!'), '', 2); c.AU.play('win'); c.burst({ x: 0, y: 2, z: PIN0 }, ['#ffd84d', '#ff6fae', '#3fc6d9'], 70, 16, 0.3, 1.2); c.shake(0.6); }
      else if (spare) { c.say(X('스페어!', 'SPARE!'), '', 1.6); c.AU.play('power'); }
      else if (W.gut) c.say(X('도랑에 빠졌어요', 'Gutter ball'), '', 1.2); else c.feedMsg('🎳 ' + n);
      G.score = total();
      var fr = W.rolls, endFrame = strike && !last || W.roll === 1 && !(last && (spare || fr[fr.length - 2] === 10)) || W.roll === 2;
      if (last && W.roll === 1 && (spare || fr[fr.length - 2] === 10)) endFrame = false;
      if (endFrame) { W.frame++; W.roll = 0; rackPins(true); if (W.frame >= W.frames) { var you = total(); endGame(you >= W.rival, you >= W.rival + 30 ? 3 : you >= W.rival + 10 ? 2 : 1, [[X('내 점수', 'You'), you], [X('엘릭스 봇', 'ELIX bot'), W.rival], [X('스트라이크', 'Strikes'), W.rolls.filter(function (x, i) { return x === 10; }).length], [X('프레임', 'Frames'), W.frames]], you >= W.rival ? '' : X('엘릭스 봇이 이겼어요!', 'ELIX bot won this time!')); W.phase = 'done'; return; } }
      else { W.roll++; rackPins(strike || spare); }
      W.phase = 'aim'; W.x = 0; W.ball.position.set(0, 0.36, 2); W.arrow.visible = true;
    }
    return {
      build: build,
      begin: function () { W.frame = 0; W.roll = 0; W.rolls = []; W.phase = 'aim'; W.x = 0; rackPins(true); W.ball.position.set(0, 0.36, 2); W.arrow.visible = true;
        var per = [4.5, 6.5, 8.2][R.difficulty - 1]; W.rival = Math.round(W.frames * (per + rnd() * 2.2) + (R.difficulty - 1) * W.frames * 1.2); M.player = { pos: W.ball.position, mesh: W.ball }; c.say('🎳 ' + X('엘릭스 봇 점수: ', 'ELIX bot scored ') + W.rival, X('이겨 봐요!', 'Can you beat it?'), 2.4); },
      update: function (dt) {
        readGo(); var k = c.keys(), t = G.t;
        if (W.phase === 'aim' || W.phase === 'angle' || W.phase === 'power') {
          if (W.phase === 'aim') { var mv = (k.KeyA || k.ArrowLeft ? -1 : 0) + (k.KeyD || k.ArrowRight ? 1 : 0) + (c.touch && c.joy.id != null ? c.joy.x : 0); if (!mv && !c.touch && c.mouse.x) W.x = c.damp(W.x, c.clamp((c.mouse.x / innerWidth - 0.5) * 4, -1.8, 1.8), 6, dt); else W.x = c.clamp(W.x + mv * 3 * dt, -1.8, 1.8); W.ang = 0; tip(X('← → 로 자리 잡고 클릭 (또는 스페이스)', 'Move with ← → or the mouse, then click (or Space)')); if (goEdge) { W.phase = 'angle'; W.t = 0; } }
          else if (W.phase === 'angle') { W.t += dt; W.ang = Math.sin(W.t * 2.4) * 0.12; tip(X('방향이 맞을 때 클릭!', 'Click when the arrow points the right way!')); if (goEdge) { W.phase = 'power'; W.t = 0; meter.style.display = 'block'; } }
          else { W.t += dt; W.pow = Math.abs(Math.sin(W.t * 2)); meter.firstChild.style.width = Math.round(W.pow * 100) + '%'; tip(X('힘이 셀 때 클릭!', 'Click for power!')); if (goEdge) roll(); }
          W.ball.position.set(W.x, 0.36, 2); W.arrow.position.set(W.x + Math.sin(W.ang) * 2, 0.06, 0.2 - Math.cos(W.ang) * 2); W.arrow.rotation.y = -W.ang;
        } else if (W.phase === 'roll') {
          W.t += dt; var b = W.ball.position, spin = ((k.KeyA || k.ArrowLeft ? -1 : 0) + (k.KeyD || k.ArrowRight ? 1 : 0) + (c.touch && c.joy.id != null ? c.joy.x : 0)) * 2.2;
          if (!W.gut) W.bv.x += spin * dt; b.x += W.bv.x * dt; b.z += W.bv.y * dt; W.ball.rotation.x -= W.bv.y * dt * 2.6;
          if (!W.gut && Math.abs(b.x) > LW - 0.15) { W.gut = true; b.x = Math.sign(b.x) * (LW + 0.3); W.bv.x = 0; b.y = 0.2; c.AU.play('hurt'); }
          if (!W.gut) W.pins.forEach(function (p) { if (p.down && p.hit) return; var dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz); if (d < 0.56) { var s = W.bv.length(); p.vx = dx / d * s * 0.75 + W.bv.x * 0.25; p.vz = dz / d * s * 0.75 + W.bv.y * 0.25; W.bv.multiplyScalar(0.93); W.bv.x += -dx / d * 0.4; p.hit = true; c.AU.play('hit'); } });
          if (b.z < PIN0 - 3 || W.t > 6) { W.phase = 'settle'; W.t = 0; }
        } else if (W.phase === 'settle') { W.t += dt; if (W.t > 1.6) afterRoll(); }
        // pins knock each other over
        W.pins.forEach(function (p) {
          var s = Math.hypot(p.vx, p.vz); if (s > 0.05) { p.x += p.vx * dt; p.z += p.vz * dt; var f = Math.max(0, 1 - 2.2 * dt); p.vx *= f; p.vz *= f; if (s > 1.2 && !p.down) { p.down = true; p.dir = Math.atan2(p.vx, p.vz); } }
          W.pins.forEach(function (o) { if (o === p || o.hit2 || s < 1) return; var dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz); if (d < 0.42 && d > 0) { o.vx += dx / d * s * 0.7; o.vz += dz / d * s * 0.7; p.vx *= 0.6; p.vz *= 0.6; o.hit2 = true; } });
          if (p.down) p.tilt = Math.min(Math.PI / 2, p.tilt + dt * 7); p.m.position.set(p.x, p.tilt > 0.1 ? 0.22 : 0, p.z); p.m.rotation.set(Math.cos(p.dir) * p.tilt, 0, -Math.sin(p.dir) * p.tilt);
          if (p.x < -LW - 1.2 || p.x > LW + 1.2 || p.z < PIN0 - 2.5) { p.down = true; p.vx *= 0.5; p.vz *= 0.5; }
        });
        W.pins.forEach(function (p) { p.hit2 = false; });
        var bz = W.ball.position.z; cam.position.x = c.damp(cam.position.x, W.ball.position.x * 0.5, 3, dt); cam.position.y = c.damp(cam.position.y, W.phase === 'roll' || W.phase === 'settle' ? 3 : 2.4, 3, dt); cam.position.z = c.damp(cam.position.z, W.phase === 'roll' || W.phase === 'settle' ? Math.max(PIN0 + 9, bz + 6) : 7.5, 3, dt); cam.lookAt(0, 0.6, Math.min(-6, bz - 14));
        setRow(pill('🎳 ' + X('프레임 ', 'Frame ') + Math.min(W.frames, W.frame + 1) + '/' + W.frames) + pill(X('점수 ', 'Score ') + total()) + pill(X('엘릭스 봇 ', 'ELIX bot ') + W.rival) + pill(X('남은 핀 ', 'Pins up ') + W.pins.filter(function (p) { return !p.down; }).length));
      },
      coach: function () { return { goal: X('엘릭스 봇보다 점수를 더 많이 내요!', 'Beat the ELIX bot\'s score!'), steps: [{ t: '↔️ ' + X('자리를 잡고 클릭', 'Pick a spot, then click'), done: function () { return W.phase !== 'aim'; } }, { t: '🎯 ' + X('방향, 그다음 힘! 공이 굴러갈 때 ← → 로 휘게 할 수 있어요', 'Aim, then power! While it rolls, ← → curves it'), max: 8 }] }; }
    };
  }

  // ============ MINI GOLF ============
  function golf() {
    var Gf = { hole: 0, holes: Math.max(1, R.levels || 3), strokes: 0, card: [], pars: [], phase: 'aim', aim: 0, pow: 0, drag: null, walls: [], movers: [], cup: null, ball: null, v: new THREE.Vector2(), t: 0, hole3: [] };
    var ICE = R.map === 'snow', FR = ICE ? 0.55 : 1.25, carpet = { candy: '#ff8cc6', snow: '#cfe8ff', moon: '#7d7fa0', lava: '#3b8f4a', desert: '#6cbf5a', beach: '#39b46a' }[R.map] || '#2fae5a';
    function clearHole() { Gf.hole3.forEach(function (o) { scene.remove(o); }); Gf.hole3 = []; Gf.walls = []; Gf.movers = []; }
    function hb(col, x, z, w, d, h, o) { var b = c.mesh(c.BOX, m(col, o), x, (h || 0.6) / 2, z, w, h || 0.6, d); Gf.hole3.push(b); return b; }
    function makeHole(n) {
      clearHole(); var r = c.rng((R.seed || 7) * 131 + n * 977 + 3), len = 26 + n * 6 + r() * 8, wd = 7 + r() * 2, obs = 1 + n + (R.difficulty - 1);
      var base = c.mesh(c.BOX, m(carpet, { rough: 0.95 }), 0, -0.05, -len / 2 + 2, wd, 0.1, len + 4); base.castShadow = false; Gf.hole3.push(base);
      var rim = R.map === 'candy' ? '#ffffff' : R.map === 'castle' ? '#9aa0a6' : '#8b5a2b';
      [[-wd / 2 - 0.25, -len / 2 + 2, 0.5, len + 4], [wd / 2 + 0.25, -len / 2 + 2, 0.5, len + 4], [0, 4.25, wd + 1, 0.5], [0, -len - 0.25, wd + 1, 0.5]].forEach(function (q) { hb(rim, q[0], q[1], q[2], q[3], 0.7); Gf.walls.push({ x: q[0], z: q[1], w: q[2], d: q[3] }); });
      for (var i = 0; i < obs; i++) { var z = -6 - (i + 0.5) * (len - 10) / obs, side = i % 2 ? 1 : -1, w = wd * (0.35 + r() * 0.2), x = side * (wd / 2 - w / 2);
        if (n >= 1 && i === obs - 1 && r() < 0.8) { var mv = hb('#ff6fae', 0, z, wd * 0.3, 0.6, 0.8, { glow: 1, gi: 0.2 }); Gf.movers.push({ m: mv, z: z, w: wd * 0.3, d: 0.6, amp: wd / 2 - wd * 0.15, sp: 1 + r() + R.difficulty * 0.3, x: 0 }); continue; }
        hb(['#ffd84d', '#3fc6d9', '#b28bff', '#8ee05a'][i % 4], x, z, w, 0.8, 0.7); Gf.walls.push({ x: x, z: z, w: w, d: 0.8 });
        if (r() < 0.5) { var bx = -side * (wd / 4), bz = z - (len - 10) / obs / 2, cy = c.mesh(c.CYL, m('#e63946'), bx, 0.4, bz, 0.9, 0.8, 0.9); Gf.hole3.push(cy); Gf.walls.push({ x: bx, z: bz, w: 0.9, d: 0.9, bump: 1 }); } }
      var cx = (r() - 0.5) * (wd - 2.5); Gf.cup = new THREE.Vector2(cx, -len + 2.2);
      var hole = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ color: '#111111' })); hole.rotation.x = -Math.PI / 2; hole.position.set(cx, 0.012, -len + 2.2); scene.add(hole); Gf.hole3.push(hole);
      var pole = c.mesh(c.CYL, m('#ffffff'), cx, 1.5, -len + 2.2, 0.06, 3, 0.06); Gf.hole3.push(pole); var flag = c.mesh(c.BOX, m('#e63946'), cx + 0.5, 2.7, -len + 2.2, 1, 0.6, 0.04); Gf.hole3.push(flag); Gf.flag = flag;
      Gf.pars[n] = 2 + Math.round(obs / 2); Gf.strokes = 0; Gf.v.set(0, 0); Gf.ball.position.set(0, 0.22, 1.5); Gf.aim = 0; Gf.phase = 'aim';
      c.say('⛳ ' + X('홀 ', 'Hole ') + (n + 1), X('파 ', 'Par ') + Gf.pars[n], 1.8);
    }
    function collide() {
      var b = Gf.ball.position, rr = 0.22, all = Gf.walls.concat(Gf.movers.map(function (q) { return { x: q.x, z: q.z, w: q.w, d: q.d, mv: 1 }; }));
      all.forEach(function (w) { var nx = c.clamp(b.x, w.x - w.w / 2, w.x + w.w / 2), nz = c.clamp(b.z, w.z - w.d / 2, w.z + w.d / 2), dx = b.x - nx, dz = b.z - nz, d = Math.hypot(dx, dz);
        if (d < rr && d > 1e-5) { var px = dx / d, pz = dz / d; b.x = nx + px * rr; b.z = nz + pz * rr; var dot = Gf.v.x * px + Gf.v.y * pz; if (dot < 0) { var k = w.bump ? 1.6 : 1.75; Gf.v.x -= k * dot * px; Gf.v.y -= k * dot * pz; if (w.bump) { Gf.v.multiplyScalar(1.15); c.AU.play('boost'); } else c.AU.play('hit'); } } });
    }
    return {
      build: function () { plane(R.map === 'candy' ? '#ffc6e0' : new THREE.Color(grassCol()).offsetHSL(0, -0.1, -0.08).getStyle(), 120, 140, 0, -30, -0.02); for (var i = 0; i < 18; i++) { var s = rnd() < 0.5 ? -1 : 1; var tr = c.mesh(c.CONE, m(R.map === 'snow' ? '#2f6f5a' : R.map === 'candy' ? '#ff6fae' : '#3f8f3a'), s * (9 + rnd() * 14), 2, -rnd() * 60, 2.4, 4, 2.4); add(tr); }
        Gf.ball = c.mesh(c.SPH, m('#ffffff', { rough: 0.3 }), 0, 0.22, 1.5, 0.44, 0.44, 0.44); add(Gf.ball); Gf.line = []; for (var j = 0; j < 8; j++) { var d = box('#ffffff', 0, 0.05, 0, 0.12, 0.03, 0.12, { glow: 1, gi: 0.6 }); d.castShadow = false; Gf.line.push(d); } },
      begin: function () { Gf.hole = 0; Gf.card = []; Gf.pars = []; makeHole(0); M.player = { pos: Gf.ball.position, mesh: Gf.ball }; },
      update: function (dt) {
        readGo(); var k = c.keys(), b = Gf.ball.position, t = G.t;
        Gf.movers.forEach(function (q) { q.x = Math.sin(t * q.sp) * q.amp; q.m.position.x = q.x; });
        if (Gf.flag) Gf.flag.rotation.y = Math.sin(t * 3) * 0.3;
        if (Gf.phase === 'aim') {
          var turn = (k.KeyA || k.ArrowLeft ? 1 : 0) - (k.KeyD || k.ArrowRight ? 1 : 0) - (c.touch && c.joy.id != null ? c.joy.x : 0); Gf.aim += turn * 1.6 * dt;
          if (c.mouse.down && !c.touch) { var lk = c.takeLook(); if (!Gf.drag) Gf.drag = { y: 0 }; Gf.drag.y += lk.y; Gf.aim -= lk.x * 0.004; Gf.pow = c.clamp(Gf.drag.y / 240, 0, 1); }
          else if (k.Space || c.tbtns.go) { Gf.drag = Gf.drag || { y: 0, key: 1 }; Gf.drag.t = (Gf.drag.t || 0) + dt; Gf.pow = Math.abs(Math.sin(Gf.drag.t * 1.6)); }
          else if (Gf.drag) { if (Gf.pow > 0.04) { var s = (2.5 + Gf.pow * 19) * Math.min(1.3, c.S); Gf.v.set(-Math.sin(Gf.aim) * s, -Math.cos(Gf.aim) * s); Gf.strokes++; Gf.phase = 'roll'; c.AU.play('hit'); G.emit('shoot'); } Gf.drag = null; Gf.pow = 0; }
          else c.takeLook();
          meter.style.display = Gf.drag ? 'block' : 'none'; meter.firstChild.style.width = Math.round(Gf.pow * 100) + '%';
          tip(c.touch ? X('조이스틱으로 방향, ⛳ 버튼을 누르고 떼서 쳐요', 'Aim with the stick, hold and let go of ⛳ to putt') : X('마우스를 누르고 아래로 당겼다 놓아요 (A D로 방향)', 'Press, pull the mouse down, let go! (A D to aim)'));
          Gf.line.forEach(function (d, i) { var l = 0.8 + i * (0.4 + Gf.pow * 0.6); d.visible = true; d.position.set(b.x - Math.sin(Gf.aim) * l, 0.05, b.z - Math.cos(Gf.aim) * l); });
        } else {
          Gf.line.forEach(function (d) { d.visible = false; }); tip('');
          var sp = Gf.v.length(), steps = Math.ceil(sp * dt / 0.15) || 1;
          for (var s2 = 0; s2 < steps; s2++) { b.x += Gf.v.x * dt / steps; b.z += Gf.v.y * dt / steps; collide(); }
          var dec = FR * 2.2 * dt; if (sp > dec) Gf.v.multiplyScalar((sp - dec) / sp); else Gf.v.set(0, 0);
          Gf.ball.rotation.x -= Gf.v.y * dt * 3; Gf.ball.rotation.z += Gf.v.x * dt * 3;
          var dc = Math.hypot(b.x - Gf.cup.x, b.z - Gf.cup.y);
          if (dc < 0.4 && sp < 11) { Gf.phase = 'in'; Gf.t = 0; var par = Gf.pars[Gf.hole], d2 = Gf.strokes - par; Gf.card.push(Gf.strokes);
            c.say(Gf.strokes === 1 ? '🏆 ' + X('홀인원!', 'HOLE IN ONE!') : d2 <= -2 ? X('이글!', 'Eagle!') : d2 === -1 ? X('버디!', 'Birdie!') : d2 === 0 ? X('파!', 'Par!') : d2 === 1 ? X('보기', 'Bogey') : '+' + d2, Gf.strokes + X('타', ' strokes'), 2);
            c.AU.play(d2 <= 0 ? 'win' : 'coin'); c.burst({ x: Gf.cup.x, y: 0.5, z: Gf.cup.y }, ['#ffd84d', '#ffffff', R.color], d2 <= 0 ? 60 : 20, 10, 0.25, 1); G.score += Math.max(10, (par - Gf.strokes + 3) * 100); G.emit('kill', { hole: Gf.hole }); }
          else if (Gf.v.lengthSq() === 0) { if (Gf.strokes >= Gf.pars[Gf.hole] + 4) { Gf.card.push(Gf.strokes + 1); c.say(X('다음 홀로!', 'Next hole!'), X('공을 주웠어요', 'Picked up'), 1.6); Gf.phase = 'in'; Gf.t = 0; } else Gf.phase = 'aim'; }
        }
        if (Gf.phase === 'in') { Gf.t += dt; b.y = Math.max(-0.4, 0.22 - Gf.t); if (Gf.t > 1.8) { Gf.hole++; G.level = Gf.hole + 1; if (Gf.hole >= Gf.holes) { var tot = Gf.card.reduce(function (a, x) { return a + x; }, 0), par = Gf.pars.reduce(function (a, x) { return a + x; }, 0); Gf.phase = 'done';
          endGame(true, tot <= par ? 3 : tot <= par + Gf.holes ? 2 : 1, [[X('타수', 'Strokes'), tot], [X('파', 'Par'), par], [X('홀', 'Holes'), Gf.holes], [X('점수', 'Score'), G.score]]); } else { b.y = 0.22; makeHole(Gf.hole); } } }
        var behind = Gf.phase === 'aim' ? Gf.aim : Math.atan2(-Gf.v.x || -Math.sin(Gf.aim) * 0.01, -Gf.v.y || -Math.cos(Gf.aim) * 0.01);
        cam.position.x = c.damp(cam.position.x, b.x + Math.sin(behind) * 6, 3, dt); cam.position.y = c.damp(cam.position.y, 4.2, 3, dt); cam.position.z = c.damp(cam.position.z, b.z + Math.cos(behind) * 6, 3, dt); cam.lookAt(b.x - Math.sin(behind) * 4, 0, b.z - Math.cos(behind) * 4);
        setRow(pill('⛳ ' + X('홀 ', 'Hole ') + Math.min(Gf.holes, Gf.hole + 1) + '/' + Gf.holes) + pill(X('타수 ', 'Strokes ') + Gf.strokes) + pill(X('파 ', 'Par ') + (Gf.pars[Gf.hole] || '')) + (ICE ? pill('🧊 ' + X('미끄러워요', 'Icy!')) : ''));
      },
      coach: function () { return { goal: X('적은 타수로 모든 홀에 넣어요!', 'Sink every hole in as few strokes as you can!'), steps: [{ t: '⛳ ' + X(c.touch ? '⛳ 버튼을 누르고 떼서 쳐요' : '마우스를 누르고 아래로 당겼다 놓아요', c.touch ? 'Hold and let go of ⛳ to putt' : 'Press, pull the mouse down, let go'), done: function () { return Gf.strokes > 0 || Gf.hole > 0; } }, { t: '🎯 ' + X('빨간 범퍼에 맞으면 더 빨라져요!', 'Red bumpers bounce you faster!'), max: 6 }] }; }
    };
  }

  // ============ NET GAMES: tennis, ping-pong, badminton, volleyball ============
  function tennis() {
    var V = SK === 'volleyball', BD = SK === 'badminton', PP = SK === 'pingpong';
    var CW = PP ? 7 : V ? 9 : 10, CL = PP ? 10 : V ? 9 : 12, NET = V ? 2.4 : BD ? 1.6 : PP ? 0.55 : 1.0, GR = BD ? 9 : V ? 12 : 16, HS = BD ? 10 : V ? 9.5 : PP ? 13 : 15, BOUNCE = !(V || BD);
    var Tn = { me: 0, cpu: 0, setMe: 0, setCpu: 0, sets: Math.max(1, R.levels || 3), to: 5, phase: 'serve', server: 0, last: -1, bounces: 0, side: 0, t: 0, swingT: -1, rally: 0, b: new THREE.Vector3(), v: new THREE.Vector3() };
    var me, cpu, ball, shadow, ring, myRack, cpuRack;
    function racket(g) { var r = new THREE.Group(); g.userData.arms[1].add(r); r.position.set(0, -0.8, 0.1); if (V) return r; if (PP) c.mesh(c.CYL, m('#e63946'), 0, -0.25, 0, 0.5, 0.06, 0.5, r).rotation.x = Math.PI / 2; else { c.mesh(c.CYL, m('#222'), 0, -0.1, 0, 0.06, 0.5, 0.06, r); var h = c.mesh(c.CYL, m(BD ? '#ffffff' : '#ffd84d'), 0, -0.6, 0, 0.62, 0.05, 0.75, r); h.rotation.x = Math.PI / 2; } return r; }
    function build() {
      var court = PP ? '#1f5fa8' : V ? '#e9c87a' : BD ? '#2f8f5a' : { snow: '#5b8fc9', candy: '#ff8cc6', desert: '#c76b3a', beach: '#e9c87a', lava: '#7a3a2a' }[R.map] || '#3d8fd1';
      plane(new THREE.Color(court).offsetHSL(0, -0.1, -0.12).getStyle(), CW + 16, CL * 2 + 16, 0, 0, 0); plane(court, CW, CL * 2, 0, 0, 0.02, { rough: 0.6 });
      [[0, CL, CW, 0.12], [0, -CL, CW, 0.12], [CW / 2, 0, 0.12, CL * 2], [-CW / 2, 0, 0.12, CL * 2], [0, CL / 2, CW, 0.08], [0, -CL / 2, CW, 0.08], [0, 0, 0.08, CL]].forEach(function (q) { plane('#ffffff', q[2], q[3], q[0], q[1], 0.04).castShadow = false; });
      var net = box('#f5f5f5', 0, NET / 2, 0, CW + 1, NET, 0.05, { opacity: 0.55 }); box('#ffffff', 0, NET, 0, CW + 1, 0.08, 0.08); [-1, 1].forEach(function (s) { box('#555', s * (CW / 2 + 0.5), NET / 2, 0, 0.12, NET + 0.1, 0.12); });
      if (PP) { [-1, 1].forEach(function (s) { [-1, 1].forEach(function (u) { box('#333', s * CW * 0.4, -0.3, u * CL * 0.8, 0.2, 0.6, 0.2); }); }); }
      stands(0, 0, Math.max(CW, CL) + 10, 1.0, 2.1, 5); stands(0, 0, Math.max(CW, CL) + 10, -2.1, -1.0, 5); lights([[-CW, -CL - 6], [CW, -CL - 6], [-CW, CL + 6], [CW, CL + 6]]);
      me = person(R.color, 0, CL - 1, Math.PI, !V); cpu = person('#e63946', 0, -CL + 1, 0, !V); myRack = racket(me); cpuRack = racket(cpu);
      ball = BD ? (function () { var g = new THREE.Group(); c.mesh(c.SPH, m('#ffffff'), 0, 0, 0, 0.22, 0.22, 0.22, g); c.mesh(c.CONE, m('#f5f5f5', { opacity: 0.85 }), 0, 0.22, 0, 0.4, 0.45, 0.4, g); scene.add(g); add(g); return g; })() : ballMesh(V ? '#ffffff' : PP ? '#ffb000' : '#d7f542', V ? 0.6 : PP ? 0.16 : 0.24);
      shadow = shadowDisc(); ring = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.5, 24), new THREE.MeshBasicMaterial({ color: '#ffd84d', transparent: true, opacity: 0.8, depthWrite: false })); ring.rotation.x = -Math.PI / 2; scene.add(ring); add(ring);
    }
    function shoot(from, toSide, power, aimX) { // send the ball to the other side
      var tz = toSide < 0 ? -(CL * 0.3 + rnd() * CL * 0.55) : CL * 0.3 + rnd() * CL * 0.55, tx = c.clamp(aimX, -CW / 2 + 0.6, CW / 2 - 0.6), dist = Math.hypot(tx - from.x, tz - from.z), hs = HS * (power ? 1.35 : 1) * Math.min(1.3, c.S), T = dist / hs;
      var vy = (0 - from.y + 0.5 * GR * T * T) / T, tn = Math.abs(from.z) / Math.max(0.1, Math.abs(tz - from.z)) * T, yn = from.y + vy * tn - 0.5 * GR * tn * tn;
      if (yn < NET + 0.4) vy += (NET + 0.4 - yn) / Math.max(0.15, tn);
      Tn.b.copy(from); Tn.v.set((tx - from.x) / T, vy, (tz - from.z) / T); Tn.bounces = 0; Tn.side = toSide; Tn.rally++; Tn.land = new THREE.Vector3(tx, 0, tz);
      c.AU.play(power ? 'boom' : 'hit'); if (power) { c.say(V ? X('스파이크!', 'SPIKE!') : X('스매시!', 'SMASH!'), '', 0.8); c.shake(0.3); }
    }
    function point(toMe, why) {
      if (Tn.phase !== 'play') return; Tn.phase = 'point'; Tn.t = 0; if (toMe) { Tn.me++; G.score += 100; cheer(2); c.AU.play('coin'); } else { Tn.cpu++; c.AU.play('hurt'); }
      c.say(toMe ? X('내 점수!', 'Your point!') : X('상대 점수', 'Their point'), why + ' · ' + Tn.me + ' : ' + Tn.cpu, 1.5); Tn.server = toMe ? 0 : 1;
      if (Tn.me >= Tn.to || Tn.cpu >= Tn.to) { var meWon = Tn.me > Tn.cpu; if (meWon) Tn.setMe++; else Tn.setCpu++; c.say(meWon ? X('세트 승리!', 'Set won!') : X('세트를 졌어요', 'Set lost'), Tn.setMe + ' : ' + Tn.setCpu, 2); Tn.me = Tn.cpu = 0; G.level = Tn.setMe + Tn.setCpu + 1;
        var need = Math.floor(Tn.sets / 2) + 1; if (Tn.setMe >= need || Tn.setCpu >= need) { Tn.phase = 'done'; setTimeout(function () { var won = Tn.setMe > Tn.setCpu; endGame(won, won ? (Tn.setCpu === 0 ? 3 : 2) : 0, [[X('세트', 'Sets'), Tn.setMe + ' : ' + Tn.setCpu], [X('가장 긴 랠리', 'Longest rally'), Tn.best || 0], [X('점수', 'Score'), G.score]], won ? '' : X('상대가 이겼어요. 다시 해 봐요!', 'They won this match. Try again!')); }, 1600); } }
    }
    function inCourt(p, side) { return Math.abs(p.x) <= CW / 2 + 0.15 && (side < 0 ? p.z <= 0.05 && p.z >= -CL - 0.15 : p.z >= -0.05 && p.z <= CL + 0.15); }
    return {
      build: build,
      begin: function () { Tn.me = Tn.cpu = Tn.setMe = Tn.setCpu = 0; Tn.phase = 'serve'; Tn.server = 0; Tn.t = 0; Tn.best = 0; me.position.set(0, 0, CL - 1); cpu.position.set(0, 0, -CL + 1); M.player = { pos: me.position, mesh: me }; },
      update: function (dt) {
        readGo(); var t = G.t, inp = c.moveInput(), reach = [2.6, 2.1, 1.75][R.difficulty - 1] + (V ? 0.6 : 0);
        var mvx = inp.x, mvz = -inp.y; me.position.x = c.clamp(me.position.x + mvx * 9 * dt, -CW / 2 - 2, CW / 2 + 2); me.position.z = c.clamp(me.position.z + mvz * 9 * dt, 1.2, CL + 3); animRun(me, t, Math.abs(mvx) + Math.abs(mvz) > 0.1 && Tn.swingT < 0);
        if (Tn.swingT >= 0) { Tn.swingT += dt; me.userData.arms[1].rotation.x = -Math.sin(Math.min(1, Tn.swingT / 0.25) * Math.PI) * 2.2; if (Tn.swingT > 0.35) Tn.swingT = -1; }
        if (Tn.phase === 'serve') {
          var srv = Tn.server ? cpu : me; Tn.t += dt; Tn.b.set(srv.position.x + 0.4, 2.2 + Math.abs(Math.sin(Tn.t * 3)) * 0.8, srv.position.z + (Tn.server ? 0.4 : -0.4));
          tip(Tn.server ? '' : X('서브: 클릭이나 스페이스', 'Serve: click or Space'));
          if (!Tn.server && goEdge) { Tn.phase = 'play'; Tn.swingT = 0; Tn.rally = 0; shoot(Tn.b, -1, false, (rnd() - 0.5) * CW * 0.6); Tn.last = 0; tip(''); }
          if (Tn.server && Tn.t > 1.4) { Tn.phase = 'play'; Tn.rally = 0; shoot(Tn.b, 1, false, (rnd() - 0.5) * CW * 0.6); Tn.last = 1; }
        } else if (Tn.phase === 'play') {
          var pz = Tn.b.z; Tn.v.y -= GR * dt; if (BD) { Tn.v.x *= 1 - 0.25 * dt; Tn.v.z *= 1 - 0.25 * dt; } Tn.b.addScaledVector(Tn.v, dt);
          if (pz * Tn.b.z <= 0 && Tn.b.y < NET) { point(Tn.last === 1, X('네트에 걸렸어요', 'Into the net')); }
          if (Tn.b.y <= (V ? 0.3 : 0.12) && Tn.phase === 'play') { Tn.b.y = V ? 0.3 : 0.12; var sideNow = Tn.b.z < 0 ? -1 : 1;
            if (Tn.bounces === 0 && !inCourt(Tn.b, Tn.side)) point(Tn.last === 1, X('밖으로 나갔어요', 'Out!'));
            else if (!BOUNCE || Tn.bounces >= 1) point(sideNow < 0, X('못 받았어요', sideNow < 0 ? 'They missed it' : 'You missed it'));
            else { Tn.bounces++; Tn.v.y = Math.abs(Tn.v.y) * (PP ? 0.85 : 0.7); c.AU.play('click'); } }
          // you hit it
          if (Tn.phase === 'play' && Tn.side > 0 && Tn.last === 1) { var d = Math.hypot(Tn.b.x - me.position.x, Tn.b.z - me.position.z);
            if (d < reach && Tn.b.y < 3.4 && (goEdge || R.difficulty === 1 && d < reach * 0.6 && Tn.b.y < 2.2)) { var aim = (Tn.b.x - me.position.x) * 1.6 + inp.x * 3 + (rnd() - 0.5) * 1.5; Tn.swingT = 0; shoot(Tn.b.clone(), -1, Tn.b.y > 2.1 && goEdge, aim); Tn.last = 0; Tn.best = Math.max(Tn.best || 0, Tn.rally); G.emit('shoot'); } }
          // the other side hits it back
          if (Tn.phase === 'play' && Tn.side < 0 && Tn.last === 0) { var cd = Math.hypot(Tn.b.x - cpu.position.x, Tn.b.z - cpu.position.z);
            if (cd < 2 && Tn.b.y < 3.2) { var miss = [0.3, 0.15, 0.06][R.difficulty - 1] + Tn.rally * 0.01; if (rnd() < miss) { Tn.v.x += (rnd() - 0.5) * 8; Tn.v.y += 2; Tn.last = 1; Tn.side = 1; Tn.bounces = 0; } else { shoot(Tn.b.clone(), 1, rnd() < R.difficulty * 0.08, (rnd() - 0.5) * CW * 0.9); Tn.last = 1; } cpu.userData.arms[1].rotation.x = -2; setTimeout(function () { cpu.userData.arms[1].rotation.x = 0; }, 250); } }
          shadow.position.set(Tn.b.x, 0.03, Tn.b.z); var hs2 = Math.max(0.3, 1 - Tn.b.y * 0.12); shadow.scale.setScalar(V ? hs2 * 1.2 : hs2 * 0.6);
          if (Tn.land && Tn.side > 0) { ring.visible = true; ring.position.set(Tn.land.x, 0.04, Tn.land.z); } else ring.visible = false;
        } else if (Tn.phase === 'point') { Tn.t += dt; ring.visible = false; if (Tn.t > 1.6) { Tn.phase = 'serve'; Tn.t = 0; me.position.set(0, 0, CL - 1); cpu.position.set(0, 0, -CL + 1); } }
        // the other side runs to the ball
        var tx = Tn.side < 0 && Tn.phase === 'play' && Tn.land ? Tn.land.x : 0, tz = Tn.side < 0 && Tn.phase === 'play' && Tn.land ? c.clamp(Tn.land.z - 1, -CL - 2, -1.5) : -CL + 1, cs = [4.2, 6, 8][R.difficulty - 1];
        var dvx = tx - cpu.position.x, dvz = tz - cpu.position.z, dl = Math.hypot(dvx, dvz); if (dl > 0.2) { cpu.position.x += dvx / dl * Math.min(dl, cs * dt); cpu.position.z += dvz / dl * Math.min(dl, cs * dt); } animRun(cpu, t, dl > 0.3);
        ball.position.copy(Tn.b); if (BD) { ball.lookAt(Tn.b.x - Tn.v.x, Tn.b.y - Tn.v.y, Tn.b.z - Tn.v.z); ball.rotateX(-Math.PI / 2); }
        cam.position.x = c.damp(cam.position.x, me.position.x * 0.5, 3, dt); cam.position.y = c.damp(cam.position.y, PP ? 5 : 7, 3, dt); cam.position.z = c.damp(cam.position.z, CL + 9, 3, dt); cam.lookAt(me.position.x * 0.3, 0, -CL * 0.35);
        setRow(pill({ tennis: '🎾', pingpong: '🏓', badminton: '🏸', volleyball: '🏐' }[SK || 'tennis'] + ' ' + X('나 ', 'You ') + Tn.me + ' : ' + Tn.cpu + X(' 상대', ' Rival')) + pill(X('세트 ', 'Sets ') + Tn.setMe + ' : ' + Tn.setCpu) + pill(X(Tn.to + '점 내면 세트', 'First to ' + Tn.to)) + pill(X('랠리 ', 'Rally ') + Tn.rally));
      },
      coach: function () { var T = c.touch; return { goal: X('상대보다 먼저 ' + Tn.to + '점을 내서 세트를 이겨요!', 'Get to ' + Tn.to + ' points first to win each set!'), steps: [{ t: '🏃 ' + X(T ? '조이스틱으로 움직여요' : 'WASD나 방향키로 움직여요', T ? 'Move with the stick' : 'Move with WASD or the arrows'), max: 5 },
        { t: '🎾 ' + X('공이 가까이 오면 ' + (T ? '버튼' : '클릭이나 스페이스') + '로 쳐요. 노란 동그라미가 공이 떨어질 곳이에요', 'When the ball comes close, hit it with ' + (T ? 'the button' : 'click or Space') + '. The yellow ring shows where it lands'), done: function () { return Tn.rally > 1; }, max: 20 }] }; }
    };
  }

  // ============ ARCHERY (also darts) ============
  function archery() {
    var D = SK === 'darts', A = { round: 0, rounds: Math.max(1, R.levels || 3), shots: 0, per: 5, score: 0, roundScore: 0, phase: 'aim', aim: new THREE.Vector2(), sway: 0, wind: 0, arrows: [], fly: null, t: 0, balloons: [], tgt: null, tgtX: 0, need: 0, bulls: 0 };
    var DIST = D ? 9 : 32, RAD = D ? 0.9 : 1.6, TY = D ? 1.75 : 1.6;
    function build() {
      plane(D ? '#3a2a22' : grassCol(), 60, 80, 0, -20, 0);
      if (D) { box('#5a3d2e', 0, 3, -DIST - 0.4, 14, 6, 0.4); box('#2a1d16', 0, 0.02, 0, 14, 0.04, 22); for (var i = 0; i < 4; i++) box('#ffcf6b', (i - 1.5) * 3.5, 5.5, -DIST, 0.4, 0.4, 0.4, { glow: 1, gi: 1.5 }); }
      else { for (var j = 0; j < 14; j++) { var s = j % 2 ? 1 : -1; add(c.mesh(c.CONE, m(R.map === 'snow' ? '#2f6f5a' : '#3f8f3a'), s * (8 + rnd() * 10), 2.5, -rnd() * 50, 2.6, 5, 2.6)); } box('#8b5a2b', 0, 0.6, -DIST - 0.6, 5, 1.2, 1.2); stands(0, 4, 12, 1.7, 2.3, 3); stands(0, 4, 12, -2.3, -1.7, 3); }
      var tg = new THREE.Group(); tg.position.set(0, TY, -DIST); scene.add(tg); add(tg);
      var cols = D ? ['#111111', '#f2e6c9', '#111111', '#f2e6c9', '#e63946', '#2f8f5a', '#e63946', '#2f8f5a', '#111111', '#e63946'] : ['#ffffff', '#ffffff', '#222222', '#222222', '#3fa7ff', '#3fa7ff', '#e63946', '#e63946', '#ffd84d', '#ffd84d'];
      for (var k = 0; k < 10; k++) { var r = RAD * (1 - k / 10), d = new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshStandardMaterial({ color: cols[k], roughness: 0.8 })); d.position.z = 0.01 + k * 0.004; tg.add(d); }
      if (!D) { c.mesh(c.CYL, m('#d9b26a', { rough: 1 }), 0, 0, -0.15, RAD * 2.1, 0.28, RAD * 2.1, tg).rotation.x = Math.PI / 2; [-1, 1].forEach(function (s) { var lg = c.mesh(c.BOX, m('#7a5230'), s * 0.9, -1.2, -0.4, 0.15, 2.6, 0.15, tg); lg.rotation.z = s * 0.2; }); }
      A.tgt = tg; A.cross = c.el('div', 'ze-cross'); c.ui.appendChild(A.cross);
      A.bow = new THREE.Group(); cam.add(A.bow); scene.add(cam); if (!D) { var arc = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.018, 6, 20, Math.PI), m('#7a4a2a')); arc.rotation.z = -Math.PI / 2; arc.position.set(0.5, -0.3, -1.1); A.bow.add(arc); } else { var dt0 = c.mesh(c.CYL, m('#ffd84d'), 0.3, -0.25, -0.8, 0.04, 0.4, 0.04, A.bow); dt0.rotation.x = Math.PI / 2; }
    }
    function newRound() { A.shots = 0; A.roundScore = 0; A.need = Math.round(A.per * ([4, 5, 6.2][R.difficulty - 1] + A.round * 0.5)); A.arrows.forEach(function (a) { scene.remove(a); }); A.arrows = [];
      A.balloons.forEach(function (b) { scene.remove(b.m); }); A.balloons = []; if (A.round >= 1 && !D) for (var i = 0; i < 3 + A.round; i++) { var b = c.mesh(c.SPH, m(['#ff4d6d', '#ffd84d', '#3fc6d9', '#8ee05a', '#b28bff'][i % 5], { rough: 0.3 }), (rnd() - 0.5) * 12, 3 + rnd() * 4, -DIST + 2 + rnd() * 4, 0.7, 0.85, 0.7); add(b); A.balloons.push({ m: b, y0: b.position.y, ph: rnd() * 6 }); }
      c.say((D ? '🎯 ' : '🏹 ') + X('라운드 ', 'Round ') + (A.round + 1), X(A.need + '점 넘기기', 'Score ' + A.need + ' to pass'), 2); newWind(); }
    function newWind() { A.wind = (rnd() - 0.5) * (D ? 0 : [1, 2.2, 3.4][R.difficulty - 1] * (1 + A.round * 0.3)); }
    function shoot() {
      var dir = new THREE.Vector3(); cam.getWorldDirection(dir); var sp = D ? 22 : 62; A.fly = { p: cam.position.clone().add(new THREE.Vector3(0.3, -0.25, 0)), v: dir.multiplyScalar(sp), t: 0 };
      var ar = new THREE.Group(); c.mesh(c.CYL, m(D ? '#ffd84d' : '#c9a36b'), 0, 0, 0, 0.05, D ? 0.45 : 1.1, 0.05, ar).rotation.x = Math.PI / 2; c.mesh(c.CONE, m(R.color), 0, 0, D ? 0.25 : 0.55, 0.16, 0.25, 0.16, ar).rotation.x = Math.PI / 2; scene.add(ar); add(ar); A.fly.m = ar; A.arrows.push(ar); A.shots++; A.phase = 'fly'; c.AU.play('shoot'); G.emit('shoot');
    }
    function hit(score, p) {
      A.roundScore += score; A.score += score; G.score = A.score; if (score >= 10) { A.bulls++; c.say('🎯 ' + X('정중앙!', 'BULLSEYE!'), '+10', 1.2); cheer(3); c.AU.play('win'); c.burst(p, ['#ffd84d', '#ffffff', '#ff6fae'], 40, 10, 0.2, 0.9); } else if (score) { c.dmgText(p, '+' + score, score >= 8 ? '#ffd84d' : '#ffffff'); c.AU.play(score >= 7 ? 'coin' : 'hit'); } else c.say(X('빗나갔어요', 'Missed!'), '', 0.8);
      if (A.shots >= A.per) setTimeout(function () { if (G.state !== 'play') return; if (A.roundScore >= A.need) { A.round++; G.level = A.round + 1; if (A.round >= A.rounds) endGame(true, A.bulls >= A.rounds * 2 ? 3 : A.bulls >= 1 ? 2 : 1, [[X('점수', 'Score'), A.score], [X('정중앙', 'Bullseyes'), A.bulls], [X('라운드', 'Rounds'), A.rounds]]); else newRound(); } else endGame(false, 0, [[X('이번 라운드', 'This round'), A.roundScore + ' / ' + A.need], [X('점수', 'Score'), A.score]], X('조금만 더! 바람을 보고 조준해요.', 'So close! Watch the wind when you aim.')); }, 1100);
      else newWind();
    }
    return {
      build: build,
      begin: function () { A.round = 0; A.score = 0; A.bulls = 0; A.phase = 'aim'; A.aim.set(0, 0); newRound(); M.player = { pos: cam.position }; },
      update: function (dt) {
        readGo(); var t = G.t;
        A.tgtX = A.round >= 1 ? Math.sin(t * (0.6 + A.round * 0.25)) * (D ? 0.8 : 2.2 + A.round * 0.6) : 0; A.tgt.position.x = A.tgtX;
        A.balloons.forEach(function (b) { b.m.position.y = b.y0 + Math.sin(t * 1.5 + b.ph) * 0.6; });
        if (c.touch) { if (c.joy.id != null) { A.aim.x = c.clamp(A.aim.x + c.joy.x * 0.6 * dt, -0.35, 0.35); A.aim.y = c.clamp(A.aim.y - c.joy.y * 0.4 * dt, -0.2, 0.25); } }
        else if (c.mouse.x) { A.aim.x = c.clamp((c.mouse.x / innerWidth - 0.5) * 0.7, -0.35, 0.35); A.aim.y = c.clamp(-(c.mouse.y / innerHeight - 0.5) * 0.45, -0.2, 0.25); }
        A.sway += dt; var sw = (D ? 0.004 : 0.008) * R.difficulty, ax = A.aim.x + Math.sin(A.sway * 1.3) * sw + Math.sin(A.sway * 3.1) * sw * 0.4, ay = A.aim.y + Math.cos(A.sway * 1.7) * sw;
        cam.position.set(0, TY + 0.1, D ? 1.2 : 4); cam.rotation.set(ay, -ax, 0, 'YXZ');
        if (A.phase === 'aim') { tip((D ? '' : (Math.abs(A.wind) > 0.05 ? (A.wind > 0 ? X('바람 → ', 'Wind → ') : X('← 바람 ', '← Wind ')) + Math.abs(A.wind).toFixed(1) + ' · ' : X('바람 없음 · ', 'No wind · '))) + X('조준하고 클릭!', 'Aim and click!') + ' (' + (A.per - A.shots) + ' ' + (D ? '🎯' : '🏹') + ')'); if (goEdge && A.shots < A.per) shoot(); }
        else if (A.phase === 'fly') { var f = A.fly; f.t += dt; f.v.y -= (D ? 3 : 9.8) * dt; f.v.x += A.wind * dt; var prev = f.p.z; f.p.addScaledVector(f.v, dt); f.m.position.copy(f.p); f.m.lookAt(f.p.clone().add(f.v));
          for (var i = A.balloons.length - 1; i >= 0; i--) if (A.balloons[i].m.position.distanceTo(f.p) < 0.6) { var bp = A.balloons[i].m.position; c.burst(bp, ['#ffffff', '#ffd84d'], 25, 8, 0.2, 0.6); c.AU.play('pop'); scene.remove(A.balloons[i].m); A.balloons.splice(i, 1); A.roundScore += 5; A.score += 5; G.score = A.score; c.dmgText(bp, '🎈 +5', '#ff6fae'); }
          if (f.p.z <= -DIST && prev > -DIST) { var dx = f.p.x - A.tgtX, dy = f.p.y - TY, r = Math.hypot(dx, dy), sc = r <= RAD ? Math.max(1, 10 - Math.floor(r / RAD * 10)) : 0; if (sc) { f.p.z = -DIST + 0.2; f.m.position.copy(f.p); A.tgt.attach(f.m); } A.phase = 'wait'; A.t = 0; hit(sc, f.p.clone()); }
          if (f.t > 4) { A.phase = 'wait'; A.t = 0; hit(0, f.p.clone()); } }
        else if (A.phase === 'wait') { A.t += dt; if (A.t > 0.5 && A.shots < A.per) A.phase = 'aim'; }
        A.cross.style.display = A.phase === 'aim' ? '' : 'none';
        setRow(pill((D ? '🎯 ' : '🏹 ') + X('라운드 ', 'Round ') + Math.min(A.rounds, A.round + 1) + '/' + A.rounds) + pill(X('이번 ', 'This round ') + A.roundScore + ' / ' + A.need) + pill(X('총점 ', 'Total ') + A.score) + pill((D ? '🎯 ' : '🏹 ') + (A.per - A.shots)));
      },
      clear: function () { if (A.cross) A.cross.remove(); if (A.bow) { cam.remove(A.bow); } cam.rotation.set(0, 0, 0); },
      coach: function () { return { goal: X('라운드마다 목표 점수를 넘겨요!', 'Beat the target score every round!'), steps: [{ t: '🎯 ' + X(c.touch ? '조이스틱으로 조준, 버튼으로 쏴요' : '마우스로 조준하고 클릭!', c.touch ? 'Aim with the stick, shoot with the button' : 'Aim with the mouse and click!'), done: function () { return A.shots > 0; } }, (D ? { t: '🎯 ' + X('2라운드부터 판이 움직여요!', 'From round 2 the board moves!'), max: 6 } : { t: '💨 ' + X('바람이 화살을 밀어요. 반대쪽을 조금 겨눠요', 'Wind pushes the arrow. Aim a little the other way'), max: 7 })] }; }
    };
  }

  game = { baseball: baseball, bowling: bowling, golf: golf, tennis: tennis, archery: archery }[SP]();
  function clearAll() { if (game.clear) game.clear(); objs.forEach(function (o) { if (o.parent) o.parent.remove(o); }); objs = []; crowd = null; built = false; tip(''); meter.style.display = 'none'; }
  function ensure() { if (!built) { built = true; rnd = c.rng((R.seed || 1) * 977 + 11); game.build(); rnd = Math.random; } }
  M.begin = function () { if (built) clearAll(); game = { baseball: baseball, bowling: bowling, golf: golf, tennis: tennis, archery: archery }[SP](); ensure(); game.begin(); c.say({ baseball: '⚾', bowling: '🎳', golf: '⛳', tennis: '🎾', archery: '🏹' }[SP] + ' ' + L.go, '', 1.2); };
  M.update = function (dt) { game.update(dt); crowdTick(dt); };
  M.clear = clearAll;
  M.state = function () { return game.state ? game.state() : null; };
  M.coach = function () { return game.coach ? game.coach() : null; };
  M.idle = function () { ensure(); var t = performance.now() / 1000; cam.position.set(Math.sin(t * 0.15) * 16, 7, 14 + Math.cos(t * 0.15) * 4); cam.lookAt(0, 1, SP === 'baseball' ? -18 : SP === 'archery' || SP === 'bowling' ? -12 : 0); crowdTick(0.016); };
  return M;
};

window.ZanyEngine = { start: start, VERSION: VERSION, defaults: defaults, fix: fixRecipe, GENRES: GENRES, MAPS: MAPS, ENEMIES: ENEMIES, WEAPONS: Object.keys(WEAPONS) };
})();
