// ELIX: luke's own in-browser AI, brought into Zany Studio. It writes whole games as one HTML file from what a kid asks
// ("make a space snake game", "우주 뱀 게임 만들어줘"), changes them ("faster", "make it red", "ocean theme", "call it …"),
// and helps in the 3D builder ("add 5 trees"). Everything runs in this browser: no outside AI, nothing typed is sent anywhere.
// Optional Smart ELIX loads a small AI model onto this computer (WebGPU, ~1.2 GB, once) for ideas the templates can't do.
// The game templates below (MK_*, mkGame, mkApp) are copied from the ELIX artifact; keep them in step with it.
window.ZanyEcho = (function () {
const HANGUL=/[가-힣ㄱ-ㆎ]/;
const COLORS={red:'#E63946',blue:'#4361EE',green:'#3FA34D',yellow:'#FFD23F',pink:'#FF6FA5',purple:'#9B5DE5',orange:'#F77F00',black:'#3A3A3A',white:'#F8F9FA',brown:'#8B5A2B',gray:'#9AA0A6',grey:'#9AA0A6','빨간':'#E63946','빨강':'#E63946','파란':'#4361EE','파랑':'#4361EE','초록':'#3FA34D','노란':'#FFD23F','노랑':'#FFD23F','분홍':'#FF6FA5','보라':'#9B5DE5','주황':'#F77F00','검은':'#3A3A3A','검정':'#3A3A3A','하얀':'#F8F9FA','흰':'#F8F9FA','갈색':'#8B5A2B','회색':'#9AA0A6'};
const MK_THEMES=[
  {re:/space|galaxy|star|planet|rocket|alien|우주|별|행성|로켓|외계/i,e:'🚀',food:'⭐',set:['🚀','🌍','🌙','⭐','🪐','☄️','👽','🛸'],bg:'#0b1026',ko:'우주',en:'Space'},
  {re:/ocean|sea|fish|shark|underwater|바다|물고기|상어/i,e:'🐠',food:'🐟',set:['🐠','🐙','🦀','🐬','🐳','🦈','🐚','🌊'],bg:'#06283d',ko:'바다',en:'Ocean'},
  {re:/food|pizza|candy|cake|snack|음식|피자|사탕|케이크|간식/i,e:'🍕',food:'🍕',set:['🍕','🍔','🍟','🌭','🍦','🍩','🍪','🍎'],bg:'#2b1408',ko:'음식',en:'Food'},
  {re:/dino|dinosaur|공룡/i,e:'🦖',food:'🥩',set:['🦖','🦕','🌋','🥚','🌴','🦴','🪨','☄️'],bg:'#14260f',ko:'공룡',en:'Dino'},
  {re:/cat|kitten|고양이/i,e:'🐱',food:'🐟',set:['🐱','😺','😸','😻','🐾','🧶','🐟','🥛'],bg:'#1f1530',ko:'고양이',en:'Cat'},
  {re:/dog|puppy|강아지|개/i,e:'🐶',food:'🦴',set:['🐶','🐕','🐩','🦮','🦴','🎾','🐾','🏠'],bg:'#1a1f10',ko:'강아지',en:'Dog'},
  {re:/animal|zoo|동물|동물원/i,e:'🦁',food:'🍎',set:['🐶','🐱','🐭','🐹','🐰','🦊','🐻','🐼'],bg:'#13241a',ko:'동물',en:'Animal'},
  {re:/soccer|football|sport|ball|축구|스포츠|공/i,e:'⚽',food:'⚽',set:['⚽','🏀','🏈','⚾','🎾','🏐','🏓','🏆'],bg:'#0e2a14',ko:'스포츠',en:'Sports'},
  {re:/music|song|음악|노래/i,e:'🎵',food:'🎵',set:['🎵','🎸','🎹','🥁','🎺','🎻','🎤','🎧'],bg:'#1d1033',ko:'음악',en:'Music'},
  {re:/christmas|winter|snow|크리스마스|겨울|눈/i,e:'🎄',food:'🎁',set:['🎄','🎁','⛄','❄️','🦌','🔔','🧦','🍪'],bg:'#0f2233',ko:'겨울',en:'Winter'},
  {re:/halloween|ghost|spooky|핼러윈|할로윈|유령/i,e:'🎃',food:'🍬',set:['🎃','👻','🦇','🕷️','🍬','🧙','💀','🌕'],bg:'#1c0f24',ko:'핼러윈',en:'Spooky'}
];
const MK_DEF={e:'✨',food:'🍎',set:['🍎','⭐','🐶','🚀','🎈','🌈','⚽','🎵'],bg:'#12152b',ko:'',en:''};
const MK_GAMES={
  hockey:{re:/air\s*hockey|hockey|pong|ping\s*pong|table tennis|에어\s*하키|하키|퐁|탁구/i,en:'Air Hockey',ko:'에어 하키'},
  blocks:{re:/tetris|block puzzle|falling blocks|stack(?:ing)? blocks|테트리스|블록\s*쌓기|블럭\s*쌓기|블록\s*퍼즐|떨어지는\s*블록/i,en:'Block Stack',ko:'블록 쌓기'},
  platformer:{re:/platformer|platform game|mario|side.?scroll|jump(?:ing)? game|점프\s*게임|점프\s*모험|모험\s*게임|플랫폼|마리오|횡스크롤|달리기\s*점프/i,en:'Jump Adventure',ko:'점프 모험'},
  racing:{re:/racing|race|car game|driving|drive|레이싱|레이스|자동차\s*게임|자동차|경주|드라이브|운전/i,en:'Turbo Racer',ko:'터보 레이서'},
  snake:{re:/snake|뱀|스네이크/i,en:'Snake',ko:'뱀 게임'},
  ttt:{re:/tic.?tac.?toe|tictactoe|noughts|틱택토|삼목|오목/i,en:'Tic-Tac-Toe',ko:'틱택토'},
  memory:{re:/memory|matching|match.?pairs|card|기억력|카드|짝\s*맞추기|짝맞추기/i,en:'Memory Match',ko:'카드 짝 맞추기'},
  clicker:{re:/clicker|click(?:ing)? game|idle|tap game|클리커|클릭\s*게임|키우기/i,en:'Clicker',ko:'클리커'},
  breakout:{re:/breakout|brick|block.?break|arkanoid|벽돌|블록\s*깨기|벽돌\s*깨기/i,en:'Brick Breaker',ko:'벽돌 깨기'},
  guess:{re:/guess|number game|up.?down|숫자\s*맞추기|업\s*다운|숫자\s*게임/i,en:'Number Guess',ko:'숫자 맞추기'},
  flappy:{re:/flappy|fly(?:ing)? game|bird game|플래피|날기|새\s*게임/i,en:'Flappy Flyer',ko:'플래피 플라이어'},
  dodge:{re:/dodge|avoid|runner|survive|피하기|피해|러너|생존/i,en:'Dodge!',ko:'피하기 게임'},
  fighter:{re:/격투|복싱|권투|태권도|무술|주먹|펀치|킥|대결|1\s*:\s*1|1대1|fighting|fighter|boxing|karate|kung.?fu|martial|punch|kick|street fight|versus|\bvs\b/i,en:'Fight Club',ko:'격투 대결'},
  battle:{re:/battle|fight|combat|war\b|shoot|shooter|arena|zombie|monster|enemy|enemies|attack|rpg|action|전투|싸움|싸우|전쟁|슈팅|총|대결|몬스터|좀비|적|공격|액션|격투|배틀/i,en:'Battle Arena',ko:'전투 아레나'}
};
const MK_APPS={
  calc:{re:/calculator|계산기/i,en:'Calculator',ko:'계산기'},
  todo:{re:/to.?do|task list|checklist|할\s*일|투두|체크리스트/i,en:'To-Do List',ko:'할 일 목록'},
  timer:{re:/timer|stopwatch|타이머|스톱워치/i,en:'Stopwatch',ko:'스톱워치'},
  paint:{re:/paint|drawing (?:app|pad|board)|sketch ?pad|그림판|그리기\s*앱/i,en:'Paint Pad',ko:'그림판'},
  clock:{re:/clock|시계/i,en:'Clock',ko:'시계'}
};
const MK_ASK=/^(?:hey |yo |echo,? )?(?:can you |could you |will you |please |pls |i want you to |let'?s )?(?:make|build|create|code|program|write|design|generate|develop|i want|i'd like|give me|gimme)\s+(?:me\s+|us\s+)?(?:a\s+|an\s+|the\s+|some\s+|my\s+own\s+)?(.+?)[.!?]*$|^(.+?)\s*(?:을|를)?\s*(?:만들어(?:\s*(?:줘|봐|주세요|줄래|줄\s*수\s*있어|볼래|요|라))?|만들자|만들래|만들기|만들\s*수\s*있어|코딩(?:해)?(?:\s*(?:줘|봐|주세요|줄래))?|짜\s*(?:줘|봐|주세요|줄래)|작성해\s*(?:줘|주세요)?|개발해\s*(?:줘|주세요)?|제작해\s*(?:줘|주세요)?)\s*[.!?~]*$/i;
function mkEsc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
function mkTheme(w){for(const t of MK_THEMES)if(t.re.test(w))return t;return MK_DEF}
function mkColor(w){for(const[k,v]of Object.entries(COLORS))if(new RegExp('(?:^|\\s)'+k+'(?:색|색깔)?(?:\\s|$)','i').test(' '+w+' '))return v;return null}
function mkShell(title,col,bg,body,css,script){
  return '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>'+mkEsc(title)+'</title>\n<style>\n*{box-sizing:border-box}body{margin:0;min-height:100vh;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:'+bg+';color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:14px;user-select:none;-webkit-user-select:none}\nh1{margin:0;font-size:22px;color:'+col+';letter-spacing:.5px}.bar{display:flex;gap:16px;font-size:15px;opacity:.9}button{font:inherit;cursor:pointer;border:0;border-radius:10px;padding:9px 16px;background:'+col+';color:#111;font-weight:700}button:active{transform:scale(.96)}canvas{background:rgba(255,255,255,.04);border-radius:14px;max-width:100%;touch-action:none}.hint{font-size:13px;opacity:.65;text-align:center}html,body{overscroll-behavior:none;touch-action:manipulation;-webkit-tap-highlight-color:transparent}@media (pointer:coarse){button{min-height:44px;min-width:44px;-webkit-touch-callout:none}}\n'+(css||'')+'\n</style>\n</head>\n<body>\n'+body+'\n<script>\n'+script+'\n<\/script>\n</body>\n</html>';
}
const SFX_JS="var AC=null,MUTE=false;function sfx(t){if(MUTE)return;try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();var P={coin:[880,1500,.12,'square',.06],hit:[220,70,.16,'sawtooth',.1],jump:[320,700,.13,'square',.05],over:[440,70,.7,'triangle',.14],win:[523,1568,.45,'triangle',.12],click:[700,520,.05,'square',.04],shoot:[1100,500,.06,'square',.02],boom:[160,40,.32,'sawtooth',.12],block:[300,280,.08,'triangle',.08]}[t]||[440,440,.1,'sine',.05];var n=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.type=P[3];o.frequency.setValueAtTime(P[0],n);o.frequency.exponentialRampToValueAtTime(P[1],n+P[2]);g.gain.setValueAtTime(P[4],n);g.gain.exponentialRampToValueAtTime(.0001,n+P[2]);o.connect(g);g.connect(AC.destination);o.start(n);o.stop(n+P[2]+.03);if(navigator.vibrate&&matchMedia('(pointer:coarse)').matches){var V={hit:40,boom:80,over:[60,40,120],win:[30,30,30,30,80]}[t];if(V)navigator.vibrate(V)}}catch(e){}}\ndocument.addEventListener('contextmenu',function(e){if(e.target&&e.target.closest&&e.target.closest('button,canvas'))e.preventDefault()});\nfunction loadBest(k){try{return +localStorage.getItem('echo_best_'+k)||0}catch(e){return 0}}function saveBest(k,v){var o=loadBest(k);try{if(v>o)localStorage.setItem('echo_best_'+k,v)}catch(e){}return Math.max(o,v)}\n(function(){var b=document.createElement('button');b.textContent='🔊';b.title='Sound';b.style.cssText='position:fixed;right:10px;top:10px;width:36px;height:36px;padding:0;border-radius:50%;background:#fff2;color:#fff;font-size:16px;z-index:9';b.onclick=function(e){e.stopPropagation();MUTE=!MUTE;b.textContent=MUTE?'🔇':'🔊'};document.addEventListener('DOMContentLoaded',function(){document.body.appendChild(b)});if(document.body)document.body.appendChild(b)})();\n(function(){var PA=false,pt=0,p0=0,on=performance.now.bind(performance),raf=window.requestAnimationFrame.bind(window),Q=[];\nperformance.now=function(){return (PA?p0:on())-pt};\nwindow.requestAnimationFrame=function(cb){if(PA){Q.push(cb);return 0}return raf(function(t){if(PA){Q.push(cb);return}cb(t-pt)})};\nvar si=window.setInterval;window.setInterval=function(f,d){var a=[].slice.call(arguments,2);return si(function(){if(!PA&&typeof f=='function')f.apply(this,a)},d)};\nvar ov,btn,KO=/[가-힣]/.test(document.title);\nfunction set(v){if(v==PA||!btn)return;if(v){PA=true;p0=on();ov.style.display='flex'}else{pt+=on()-p0;PA=false;ov.style.display='none';var q=Q;Q=[];q.forEach(function(cb){raf(function(t){cb(t-pt)})})}btn.textContent=PA?'▶':'⏸'}\nwindow.echoPause=set;\nfunction init(){if(btn||!document.body||!document.querySelector('canvas'))return;btn=document.createElement('button');btn.textContent='⏸';btn.title='Pause (P)';btn.style.cssText='position:fixed;right:54px;top:10px;width:36px;height:36px;padding:0;border-radius:50%;background:#fff2;color:#fff;font-size:15px;z-index:9';btn.onclick=function(e){e.stopPropagation();set(!PA)};\nov=document.createElement('div');ov.style.cssText='position:fixed;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:rgba(0,0,0,.6);backdrop-filter:blur(4px);z-index:8;color:#fff;font:800 34px system-ui,sans-serif;cursor:pointer';\nvar a=document.createElement('div');a.textContent='⏸ '+(KO?'일시정지':'Paused');var s=document.createElement('div');s.textContent=KO?'누르거나 P 키로 계속':'Tap or press P to resume';s.style.cssText='font:500 15px system-ui,sans-serif;opacity:.8';ov.appendChild(a);ov.appendChild(s);\nov.onclick=function(e){e.stopPropagation();set(false)};document.body.appendChild(ov);document.body.appendChild(btn)}\ndocument.addEventListener('DOMContentLoaded',init);setTimeout(init,0);\ndocument.addEventListener('keydown',function(e){if(!btn)return;if(e.key=='p'||e.key=='P'||e.key=='Escape'){e.preventDefault();e.stopImmediatePropagation();set(!PA)}else if(PA)e.stopImmediatePropagation()},true);\ndocument.addEventListener('visibilitychange',function(){if(document.hidden)set(true)})})();\n";
function mkGame(kind,th,col,title,K){
  const L=K?{score:'점수',best:'최고',start:'탭하거나 스페이스를 눌러 시작!',over:'게임 오버! 다시 하려면 탭',win:'승리!',again:'다시 하기',moves:'횟수',you:'당신',cpu:'엘릭스',draw:'무승부!',yourTurn:'당신 차례',youWin:'당신이 이겼어요! 🎉',cpuWin:'엘릭스가 이겼어요!',lives:'목숨',level:'레벨',guess:'1부터 100 사이의 숫자를 맞혀 보세요',go:'확인',up:'더 커요 ⬆️',down:'더 작아요 ⬇️',right:'정답!',tries:'시도',perClick:'클릭당',perSec:'초당',buy:'구매',auto:'자동 도우미',power:'클릭 파워',time:'시간',keys:'방향키 / 스와이프 / 버튼'}
    :{score:'Score',best:'Best',start:'Tap or press Space to start!',over:'Game over! Tap to retry',win:'You win!',again:'Play again',moves:'Moves',you:'You',cpu:'ELIX',draw:"It's a draw!",yourTurn:'Your turn',youWin:'You win! 🎉',cpuWin:'ELIX wins!',lives:'Lives',level:'Level',guess:'Guess a number from 1 to 100',go:'Guess',up:'Higher ⬆️',down:'Lower ⬇️',right:'Correct!',tries:'Tries',perClick:'per click',perSec:'per sec',buy:'Buy',auto:'Auto helper',power:'Click power',time:'Time',keys:'Arrow keys / swipe / buttons'};
  const J=JSON.stringify,sh=(b,css,s)=>mkShell(title,col,th.bg,'<h1>'+mkEsc(title)+'</h1>'+b,css,'var L='+J(L)+',COL='+J(col)+',E='+J(th.e)+',FOOD='+J(th.food)+',SET='+J(th.set)+',GAME='+J(kind)+';\n'+SFX_JS+s);
  if(kind==='snake')return sh(`<div class="bar"><span>${L.score}: <b id="s">0</b></span><span>${L.best}: <b id="b">0</b></span></div><canvas id="c" width="400" height="400"></canvas><div class="pad"><button data-d="0,-1">▲</button><div><button data-d="-1,0">◀</button><button data-d="0,1">▼</button><button data-d="1,0">▶</button></div></div><div class="hint">${L.keys}</div>`,
  '.pad{display:flex;flex-direction:column;align-items:center;gap:4px}.pad div{display:flex;gap:4px}.pad button{width:50px;height:36px;padding:0}canvas{width:min(330px,86vw);height:auto}',
  `var c=document.getElementById('c'),x=c.getContext('2d'),N=20,S=c.width/N,sn,d,nd,f,sc=0,best=loadBest('snake'),run=false,t;
function reset(){rocks=[];parts=[];sn=[{x:10,y:10},{x:9,y:10},{x:8,y:10}];d={x:1,y:0};nd=d;sc=0;place();upd()}
function place(){do{f={x:Math.floor(Math.random()*N),y:Math.floor(Math.random()*N)}}while(sn.some(function(p){return p.x==f.x&&p.y==f.y})||(typeof rocks!=='undefined'&&rocks.some(function(r){return r.x==f.x&&r.y==f.y})))}
function upd(){document.getElementById('s').textContent=sc;document.getElementById('b').textContent=best}
var parts=[],rocks=[];
function draw(){var g=x.createLinearGradient(0,0,0,c.height);g.addColorStop(0,'#16203a');g.addColorStop(1,'#0d1426');x.fillStyle=g;x.fillRect(0,0,c.width,c.height);
 for(var i=0;i<N;i++)for(var j=0;j<N;j++)if((i+j)%2){x.fillStyle='rgba(255,255,255,.035)';x.fillRect(i*S,j*S,S,S)}
 rocks.forEach(function(r){x.fillStyle='#5b6178';x.beginPath();x.arc(r.x*S+S/2,r.y*S+S/2,S*.45,0,7);x.fill();x.fillStyle='#7a8099';x.beginPath();x.arc(r.x*S+S/2-3,r.y*S+S/2-3,S*.18,0,7);x.fill()});
 var t=Date.now()/300,pulse=1+Math.sin(t)*.08;x.save();x.translate(f.x*S+S/2,f.y*S+S/2);x.scale(pulse,pulse);x.shadowColor='#FFD23F';x.shadowBlur=16;x.fillStyle='#E63946';x.beginPath();x.arc(0,1,S*.38,0,7);x.fill();x.shadowBlur=0;x.fillStyle='rgba(255,255,255,.5)';x.beginPath();x.arc(-3,-3,S*.12,0,7);x.fill();x.fillStyle='#3FA34D';x.beginPath();x.ellipse(3,-S*.38,4,2.5,-.6,0,7);x.fill();if(FOOD!=='🍎')x.font=(S-2)+'px serif';else x.font='0px serif';x.textAlign='center';x.textBaseline='middle';x.fillText(FOOD,0,1);x.restore();x.shadowBlur=0;
 if(sn.length>1){x.lineCap='round';x.lineJoin='round';for(var pass=0;pass<2;pass++){x.strokeStyle=pass?COL:'rgba(0,0,0,.35)';x.lineWidth=pass?S*.78:S*.9;x.beginPath();for(var k=0;k<sn.length;k++){var px=sn[k].x*S+S/2+(pass?0:2),py=sn[k].y*S+S/2+(pass?0:3);if(k&&(Math.abs(sn[k].x-sn[k-1].x)>1||Math.abs(sn[k].y-sn[k-1].y)>1))x.moveTo(px,py);else if(k)x.lineTo(px,py);else x.moveTo(px,py)}x.stroke()}
  x.strokeStyle='rgba(255,255,255,.25)';x.lineWidth=S*.22;x.beginPath();for(var k=0;k<sn.length;k++){var px=sn[k].x*S+S/2-2,py=sn[k].y*S+S/2-3;if(k)x.lineTo(px,py);else x.moveTo(px,py)}x.stroke()}
 var hd=sn[0],hx=hd.x*S+S/2,hy=hd.y*S+S/2;x.fillStyle=COL;x.beginPath();x.arc(hx,hy,S*.5,0,7);x.fill();
 var ex=-d.y,ey=d.x;[1,-1].forEach(function(s2){var cx=hx+d.x*4+ex*5*s2,cy=hy+d.y*4+ey*5*s2;x.fillStyle='#fff';x.beginPath();x.arc(cx,cy,4,0,7);x.fill();x.fillStyle='#111';x.beginPath();x.arc(cx+d.x*1.5,cy+d.y*1.5,2,0,7);x.fill()});
 if(Math.floor(Date.now()/400)%5==0){x.strokeStyle='#E63946';x.lineWidth=2;x.beginPath();x.moveTo(hx+d.x*S*.5,hy+d.y*S*.5);x.lineTo(hx+d.x*S*.85,hy+d.y*S*.85);x.stroke()}
 parts.forEach(function(q){q.x+=q.vx;q.y+=q.vy;q.l--;x.globalAlpha=q.l/25;x.fillStyle=q.c;x.fillRect(q.x-2,q.y-2,4,4)});x.globalAlpha=1;parts=parts.filter(function(q){return q.l>0})}
function msg(m){draw();x.fillStyle='rgba(0,0,0,.55)';x.fillRect(0,0,c.width,c.height);x.fillStyle='#fff';x.font='bold 20px system-ui';x.textAlign='center';x.fillText(m,c.width/2,c.height/2)}
function step(){d=nd;var h={x:sn[0].x+d.x,y:sn[0].y+d.y};if(h.x<0||h.y<0||h.x>=N||h.y>=N||sn.some(function(p){return p.x==h.x&&p.y==h.y})||rocks.some(function(r){return r.x==h.x&&r.y==h.y})){run=false;clearInterval(t);sfx('over');msg(L.over);return}
 sn.unshift(h);if(h.x==f.x&&h.y==f.y){sc++;sfx('coin');for(var q=0;q<14;q++){var an=Math.random()*7;parts.push({x:f.x*S+S/2,y:f.y*S+S/2,vx:Math.cos(an)*3,vy:Math.sin(an)*3,l:25,c:q%2?'#FFD23F':COL})}if(sc%4==0){var rk;do{rk={x:Math.floor(Math.random()*N),y:Math.floor(Math.random()*N)}}while(Math.abs(rk.x-sn[0].x)+Math.abs(rk.y-sn[0].y)<5||sn.some(function(p){return p.x==rk.x&&p.y==rk.y}));rocks.push(rk)}best=saveBest('snake',sc);upd();place();clearInterval(t);t=setInterval(step,Math.max(60,130-sc*3))}else sn.pop();draw()}
function start(){if(run)return;reset();run=true;draw();clearInterval(t);t=setInterval(step,130)}
function dir(a,b){if(!run){start()}if(a==-d.x&&b==-d.y)return;nd={x:a,y:b}}
document.addEventListener('keydown',function(e){var k={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0],w:[0,-1],s:[0,1],a:[-1,0],d:[1,0]}[e.key];if(k){e.preventDefault();dir(k[0],k[1])}else if(e.key==' '){e.preventDefault();start()}});
document.querySelectorAll('[data-d]').forEach(function(b){b.addEventListener('click',function(){var v=b.dataset.d.split(',');dir(+v[0],+v[1])})});
var sx,sy;c.addEventListener('pointerdown',function(e){sx=e.clientX;sy=e.clientY;if(!run)start()});c.addEventListener('pointerup',function(e){var dx=e.clientX-sx,dy=e.clientY-sy;if(Math.max(Math.abs(dx),Math.abs(dy))<20)return;if(Math.abs(dx)>Math.abs(dy))dir(dx>0?1:-1,0);else dir(0,dy>0?1:-1)});
reset();msg(L.start);(function anim(){if(run)draw();requestAnimationFrame(anim)})();`);
  if(kind==='ttt')return sh(`<div class="bar"><span>${L.you} <b id="w">0</b></span><span>${K?'무':'Draw'} <b id="dr">0</b></span><span>${L.cpu} <b id="l">0</b></span></div><div class="lv"><button data-lv="0">${K?'쉬움':'Easy'}</button><button data-lv="1" class="on">${K?'보통':'Normal'}</button><button data-lv="2">${K?'어려움':'Hard'}</button></div><div id="bd"><svg id="ln" viewBox="0 0 300 300"></svg></div><div id="st" class="hint" style="font-size:17px;opacity:1;min-height:24px">${L.yourTurn}</div><button id="r">${L.again}</button>`,
  '.lv{display:flex;gap:6px}.lv button{background:#ffffff1a;color:#fff;font-weight:600}.lv button.on{background:'+col+';color:#111}#bd{position:relative;display:grid;grid-template-columns:repeat(3,96px);grid-template-rows:repeat(3,96px);gap:8px;padding:8px;background:#ffffff10;border-radius:18px}#bd .cl{background:#ffffff0d;border-radius:12px;padding:0;display:grid;place-items:center;transition:background .2s}#bd .cl:hover{background:#ffffff1f}#bd svg.m{width:70%;height:70%}#bd svg.m path,#bd svg.m circle{fill:none;stroke-width:12;stroke-linecap:round;stroke-dasharray:200;stroke-dashoffset:200;animation:dr .35s forwards}@keyframes dr{to{stroke-dashoffset:0}}#ln{position:absolute;inset:8px;width:calc(100% - 16px);height:calc(100% - 16px);pointer-events:none}#ln line{stroke:#FFD23F;stroke-width:10;stroke-linecap:round;stroke-dasharray:400;stroke-dashoffset:400;animation:dr .5s forwards;filter:drop-shadow(0 0 6px #FFD23F)}.think:after{content:"";display:inline-block;width:1em;animation:dots 1s steps(4) infinite}@keyframes dots{0%{content:""}25%{content:"."}50%{content:".."}75%{content:"..."}}',
  `var b,over,w=0,l=0,dr=0,lvl=1,first='X',bd=document.getElementById('bd'),st=document.getElementById('st'),LN=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]],cells=[];
var XS='<svg class="m" viewBox="0 0 100 100"><path d="M20 20 L80 80 M80 20 L20 80" style="stroke:'+COL+'"/></svg>',OS='<svg class="m" viewBox="0 0 100 100"><circle cx="50" cy="50" r="32" style="stroke:#FF6B6B" transform="rotate(-90 50 50)"/></svg>';
for(var i=0;i<9;i++){(function(i){var k=document.createElement('button');k.className='cl';k.onclick=function(){play(i)};bd.appendChild(k);cells.push(k)})(i)}
function win(p,s){for(var i=0;i<8;i++){var a=LN[i];if(s[a[0]]==p&&s[a[1]]==p&&s[a[2]]==p)return a}return null}
function mm(s,p,d){if(win('O',s))return 10-d;if(win('X',s))return d-10;if(s.every(Boolean))return 0;var best=p=='O'?-99:99;for(var i=0;i<9;i++)if(!s[i]){s[i]=p;var v=mm(s,p=='O'?'X':'O',d+1);s[i]=null;best=p=='O'?Math.max(best,v):Math.min(best,v)}return best}
function cpu(){var e=[],bi=-1,bv=-99;for(var i=0;i<9;i++)if(!b[i]){e.push(i);b[i]='O';var v=mm(b,'X',0);b[i]=null;if(v>bv){bv=v;bi=i}}st.className='';var miss=[.65,.2,0][lvl];if(Math.random()<miss)bi=e[Math.floor(Math.random()*e.length)];put(bi,'O');sfx('block');check();if(!over){st.className='';st.textContent=L.yourTurn}}
function put(i,p){b[i]=p;cells[i].innerHTML=p=='X'?XS:OS}
function line(a){var c=function(i){return [50+(i%3)*104-4,50+Math.floor(i/3)*104-4]},p1=c(a[0]),p2=c(a[2]);document.getElementById('ln').innerHTML='<line x1="'+p1[0]+'" y1="'+p1[1]+'" x2="'+p2[0]+'" y2="'+p2[1]+'"/>'}
function check(){var a=win('X',b)||win('O',b);if(a){over=true;line(a);if(b[a[0]]=='X'){w++;st.textContent=L.youWin;sfx('win')}else{l++;st.textContent=L.cpuWin;sfx('over')}}else if(b.every(Boolean)){over=true;dr++;st.textContent=L.draw;sfx('hit')}
 document.getElementById('w').textContent=w;document.getElementById('l').textContent=l;document.getElementById('dr').textContent=dr;return over}
function play(i){if(over||b[i]||st.className=='think')return;put(i,'X');sfx('click');if(!check()){st.className='think';st.textContent=${K?"'엘릭스가 생각 중'":"'ELIX is thinking'"};setTimeout(cpu,450+Math.random()*300)}}
function reset(){b=Array(9).fill(null);over=false;cells.forEach(function(k){k.innerHTML=''});document.getElementById('ln').innerHTML='';st.className='';first=first=='X'?'O':'X';if(first=='O'){st.className='think';st.textContent=${K?"'엘릭스가 먼저 둬요'":"'ELIX goes first'"};setTimeout(cpu,500)}else st.textContent=L.yourTurn}
document.querySelectorAll('[data-lv]').forEach(function(k){k.onclick=function(){lvl=+k.dataset.lv;document.querySelectorAll('[data-lv]').forEach(function(o){o.classList.toggle('on',o==k)});reset()}});
document.getElementById('r').onclick=reset;first='O';reset();`);
  if(kind==='memory')return sh(`<div class="bar"><span>${L.level} <b id="st">1</b>/4</span><span>${L.moves}: <b id="m">0</b></span><span>⏱ <b id="tm">0</b>s</span><span>${L.best}: <b id="b">-</b></span></div><div id="g"></div><div id="st2" class="hint" style="font-size:17px;opacity:1;min-height:24px"></div><div style="display:flex;gap:8px"><button id="nx" hidden>${K?'다음 단계 ▶':'Next level ▶'}</button><button id="r">${L.again}</button></div>`,
  '#g{display:grid;gap:9px;perspective:900px}.cd{position:relative;width:var(--s);height:calc(var(--s)*1.25);padding:0;background:none;border-radius:12px}.cd .in{position:absolute;inset:0;transition:transform .45s cubic-bezier(.3,.7,.3,1.2);transform-style:preserve-3d}.cd.up .in,.cd.ok .in{transform:rotateY(180deg)}.cd .f,.cd .bk{position:absolute;inset:0;border-radius:12px;backface-visibility:hidden;-webkit-backface-visibility:hidden;display:grid;place-items:center}.cd .bk{background:linear-gradient(135deg,'+col+',#22263f);box-shadow:0 4px 12px #0006;border:2px solid #fff3}.cd .bk:after{content:"?";font-size:calc(var(--s)*.4);font-weight:800;color:#fff5}.cd .f{background:#fff;transform:rotateY(180deg);font-size:calc(var(--s)*.55);box-shadow:0 4px 12px #0006}.cd.ok .f{background:#e8fff1;box-shadow:0 0 0 3px #3FA34D,0 0 18px #3FA34D88}.cd.ok{animation:pop .4s}.cd.no .f{background:#ffe8ea}@keyframes pop{50%{transform:scale(1.12)}}.cd:hover .bk{filter:brightness(1.15)}',
  `var EX=SET.concat(['🍎','⭐','🎈','🌈','⚽','🎵','🚀','🐶','🍕','🎁','🦄','🌻']).filter(function(v,i,a){return a.indexOf(v)==i});
var LV=[[4,3],[4,4],[5,4],[6,4]],stage=0,g=document.getElementById('g'),open=[],moves=0,found=0,lock=false,t0=0,timer=null,pairs=0,total=0,$=function(i){return document.getElementById(i)};
function size(){var c=LV[stage][0],s=Math.min(84,Math.floor((Math.min(innerWidth,560)-40)/c)-9);g.style.gridTemplateColumns='repeat('+c+',var(--s))';g.style.setProperty('--s',s+'px')}
function deal(){var c=LV[stage][0],r=LV[stage][1];pairs=c*r/2;var pick=EX.slice().sort(function(){return Math.random()-.5}).slice(0,pairs);var d=pick.concat(pick).sort(function(){return Math.random()-.5});
 g.innerHTML='';open=[];moves=0;found=0;lock=false;$('m').textContent=0;$('st').textContent=stage+1;$('st2').textContent='';$('nx').hidden=true;size();t0=Date.now();clearInterval(timer);timer=setInterval(function(){$('tm').textContent=Math.floor((Date.now()-t0)/1000)},250);
 d.forEach(function(e,i){var k=document.createElement('button');k.className='cd';k.innerHTML='<div class="in"><div class="bk"></div><div class="f">'+e+'</div></div>';k.dataset.e=e;k.onclick=function(){flip(k)};g.appendChild(k);k.style.opacity=0;k.style.transform='translateY(20px)';setTimeout(function(){k.style.transition='opacity .3s,transform .3s';k.style.opacity=1;k.style.transform='none'},i*40)})}
function flip(k){if(lock||k.classList.contains('up')||k.classList.contains('ok'))return;sfx('click');k.classList.add('up');open.push(k);if(open.length<2)return;moves++;$('m').textContent=moves;
 if(open[0].dataset.e==open[1].dataset.e){var pr=open;open=[];setTimeout(function(){pr.forEach(function(o){o.classList.remove('up');o.classList.add('ok')});sfx('coin')},300);found++;
  if(found==pairs){clearInterval(timer);var secs=Math.floor((Date.now()-t0)/1000),stars=moves<=pairs*1.4?3:moves<=pairs*2?2:1;total+=moves;setTimeout(function(){sfx('win');$('st2').textContent=(stage<3?(${K?"'단계 성공! '":"'Level clear! '"}):'🏆 '+L.win+' ')+'⭐'.repeat(stars)+'☆'.repeat(3-stars)+' · '+moves+' '+L.moves+' · '+secs+'s';if(stage<3)$('nx').hidden=false;else{var b=loadBest('memory');if(!b||total<b){try{localStorage.setItem('echo_best_memory',total)}catch(e){}b=total}$('b').textContent=b}},500)}}
 else{lock=true;var pr2=open;setTimeout(function(){pr2.forEach(function(o){o.classList.add('no')})},350);setTimeout(function(){pr2.forEach(function(o){o.classList.remove('up','no')});open=[];lock=false},900)}}
$('nx').onclick=function(){stage=Math.min(3,stage+1);deal()};$('r').onclick=function(){stage=0;total=0;deal()};addEventListener('resize',size);
var bb=loadBest('memory');$('b').textContent=bb||'-';deal();`);
  if(kind==='clicker')return sh(`<div class="top"><div class="big"><b id="s">0</b><span id="ps">0 ${L.perSec}</span></div></div><div class="main"><div class="left"><button id="big">${th.e}</button><div class="hint" id="pc"></div></div><div class="shop" id="shop"></div></div><div id="gold" hidden>🌟</div><div id="ach"></div>`,
  'body{justify-content:flex-start;padding-top:20px}.top{text-align:center}.big b{font-size:40px;display:block;color:'+col+'}.big span{opacity:.7;font-size:14px}.main{display:flex;gap:22px;flex-wrap:wrap;justify-content:center;align-items:flex-start;max-width:720px}.left{display:flex;flex-direction:column;align-items:center;gap:6px}#big{font-size:92px;width:180px;height:180px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff4,'+col+' 60%,#0004);box-shadow:0 10px 40px '+col+'66,inset 0 -8px 20px #0003;transition:transform .07s}.left{animation:bob 3s ease-in-out infinite}@keyframes bob{50%{transform:translateY(-6px)}}#big:active{transform:scale(.9)}.shop{display:flex;flex-direction:column;gap:7px;width:min(320px,92vw)}.it{display:flex;align-items:center;gap:10px;background:#ffffff12;color:#fff;border-radius:12px;padding:8px 10px;text-align:left;font-weight:500}.it:disabled{opacity:.4}.it .ic{font-size:26px;width:34px;text-align:center}.it .nm{flex:1;line-height:1.2}.it small{display:block;opacity:.7;font-size:12px}.it .ow{font-size:20px;font-weight:800;opacity:.6}.pop{position:fixed;pointer-events:none;font-weight:800;color:#fff;text-shadow:0 2px 6px #000;animation:up .9s forwards;font-size:20px}@keyframes up{to{transform:translateY(-70px);opacity:0}}#gold{position:fixed;font-size:44px;cursor:pointer;animation:gl 1s ease-in-out infinite;filter:drop-shadow(0 0 12px #FFD23F);z-index:5}@keyframes gl{50%{transform:scale(1.2) rotate(15deg)}}#ach{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);display:flex;flex-direction:column;gap:6px;z-index:6}.ac{background:#FFD23F;color:#111;font-weight:700;padding:8px 14px;border-radius:10px;animation:fade 3s forwards}@keyframes fade{0%{opacity:0;transform:translateY(10px)}10%,80%{opacity:1;transform:none}100%{opacity:0}}',
  `var $=function(i){return document.getElementById(i)},s=0,total=0,clicks=0,mult=1,boostT=0,got={};
var B=[{n:${K?"'자동 손가락'":"'Auto finger'"},ic:'👆',c:15,p:.2},{n:${K?"'도우미'":"'Helper'"},ic:'🧑‍🔧',c:100,p:1},{n:${K?"'공장'":"'Factory'"},ic:'🏭',c:1100,p:8},{n:${K?"'연구소'":"'Lab'"},ic:'🧪',c:12000,p:47},{n:${K?"'로켓 기지'":"'Rocket base'"},ic:'🚀',c:130000,p:260},{n:${K?"'타임머신'":"'Time machine'"},ic:'⏳',c:1.4e6,p:1400}];
var UP={n:${K?"'클릭 파워 x2'":"'Click power x2'"},ic:'💪',c:50,lv:0};B.forEach(function(b){b.o=0});
try{var sv=JSON.parse(localStorage.getItem('echo_clicker')||'null');if(sv){s=sv.s;total=sv.t;clicks=sv.k;UP.lv=sv.u;sv.o.forEach(function(o,i){if(B[i])B[i].o=o})}}catch(e){}
function fmt(n){if(n<1000)return n<10?n.toFixed(1).replace('.0',''):Math.floor(n)+'';var u=['K','M','B','T'],i=-1;while(n>=1000&&i<3){n/=1000;i++}return n.toFixed(n<10?2:1)+u[i]}
function cost(b){return Math.ceil(b.c*Math.pow(1.15,b.o))}function upCost(){return Math.ceil(UP.c*Math.pow(6,UP.lv))}
function pps(){return B.reduce(function(a,b){return a+b.o*b.p},0)*(boostT>0?7:1)}function per(){return Math.pow(2,UP.lv)*(1+pps()*.01)*(boostT>0?7:1)}
function render(){var h='<button class="it" data-u="1"><span class="ic">'+UP.ic+'</span><span class="nm">'+UP.n+' <small>Lv '+UP.lv+' · 🪙 '+fmt(upCost())+'</small></span></button>';
 B.forEach(function(b,i){var vis=i==0||B[i-1].o>0||total>=b.c*.5;if(!vis){h+='<button class="it" disabled><span class="ic">❔</span><span class="nm">??? <small>🪙 '+fmt(b.c)+'</small></span></button>';return}h+='<button class="it" data-b="'+i+'"><span class="ic">'+b.ic+'</span><span class="nm">'+b.n+' <small>+'+fmt(b.p)+'/s · 🪙 '+fmt(cost(b))+'</small></span><span class="ow">'+b.o+'</span></button>'});$('shop').innerHTML=h;upd()}
function upd(){$('s').textContent=fmt(s);$('ps').textContent=fmt(pps())+' '+L.perSec+(boostT>0?' 🔥x7':'');$('pc').textContent=fmt(per())+' '+L.perClick;document.querySelectorAll('[data-b]').forEach(function(k){k.disabled=s<cost(B[+k.dataset.b])});var u=document.querySelector('[data-u]');if(u)u.disabled=s<upCost()}
function pop(t,x0,y0){var p=document.createElement('div');p.className='pop';p.textContent=t;p.style.left=(x0-20+Math.random()*40)+'px';p.style.top=(y0-20)+'px';document.body.appendChild(p);setTimeout(function(){p.remove()},900)}
function ach(t){var d=document.createElement('div');d.className='ac';d.textContent='🏆 '+t;$('ach').appendChild(d);sfx('win');setTimeout(function(){d.remove()},3000)}
var ACH=[[function(){return clicks>=10},${K?"'첫 10번 클릭!'":"'First 10 clicks!'"}],[function(){return total>=1000},${K?"'코인 1천 모음'":"'1K coins earned'"}],[function(){return B[1].o>=5},${K?"'도우미 5명'":"'5 helpers'"}],[function(){return B[2].o>=1},${K?"'첫 공장!'":"'First factory!'"}],[function(){return total>=1e6},${K?"'백만장자!'":"'Millionaire!'"}],[function(){return B[5].o>=1},${K?"'시간 여행자'":"'Time traveler'"}]];
function checkAch(){ACH.forEach(function(a,i){if(!got[i]&&a[0]()){got[i]=1;ach(a[1])}})}
$('big').addEventListener('click',function(e){var g=per();s+=g;total+=g;clicks++;sfx('click');pop('+'+fmt(g),e.clientX||innerWidth/2,e.clientY||200);upd();checkAch()});
$('shop').addEventListener('click',function(e){var k=e.target.closest('button');if(!k||k.disabled)return;if(k.dataset.u){var c=upCost();if(s<c)return;s-=c;UP.lv++}else{var b=B[+k.dataset.b],c2=cost(b);if(s<c2)return;s-=c2;b.o++}sfx('coin');render();checkAch()});
$('gold').onclick=function(){$('gold').hidden=true;boostT=600;sfx('win');pop(${K?"'🔥 7배 부스트!'":"'🔥 x7 boost!'"},innerWidth/2,200)};
setInterval(function(){var g=pps()/10;s+=g;total+=g;if(boostT>0)boostT--;upd();if(Math.random()<.0015&&$('gold').hidden&&boostT<=0){var gd=$('gold');gd.style.left=(40+Math.random()*(innerWidth-120))+'px';gd.style.top=(80+Math.random()*(innerHeight-200))+'px';gd.hidden=false;setTimeout(function(){gd.hidden=true},6000)}},100);
setInterval(function(){checkAch();try{localStorage.setItem('echo_clicker',JSON.stringify({s:s,t:total,k:clicks,u:UP.lv,o:B.map(function(b){return b.o})}))}catch(e){}},3000);
render();`);
  if(kind==='breakout')return sh(`<div class="bar"><span>${L.score}: <b id="s">0</b></span><span>❤️ <b id="lv">3</b></span><span>${L.level}: <b id="lvl">1</b></span><span>${L.best}: <b id="b">0</b></span></div><canvas id="c" width="480" height="560"></canvas><div class="hint">${K?'마우스·손가락·방향키로 막대 이동 · 떨어지는 아이템을 받아요: 🟢넓게 🔵공 3개 🟣느리게 ❤️목숨':'Move with mouse/finger/arrows · Catch power-ups: 🟢wide 🔵multi-ball 🟣slow ❤️life'}</div>`,
  'canvas{width:min(480px,92vw);height:auto;background:radial-gradient(circle at 50% 0%,#232a55,#0d1020)}',
  `var c=document.getElementById('c'),x=c.getContext('2d'),W=c.width,H=c.height,px=W/2,pw=90,pwT=0,slowT=0,balls,br,ups,parts,sc=0,lv=3,lvl=1,best=loadBest('breakout'),run=false,stuck=true,keys={},shake=0;
var COLS=['#E63946','#F77F00','#FFD23F','#3FA34D',COL,'#4361EE','#9B5DE5'];
function bricks(){br=[];var rows=5+Math.min(3,lvl-1),pat=lvl%3;for(var r=0;r<rows;r++)for(var i=0;i<10;i++){if(pat==1&&(i+r)%4==0)continue;if(pat==2&&Math.abs(i-4.5)+r<2)continue;var hp=1+(r<lvl-1?1:0)+(lvl>3&&r==0?1:0);br.push({x:12+i*46,y:60+r*24,w:42,h:20,c:COLS[r%COLS.length],hp:hp,max:hp})}}
function newBall(){balls=[{x:px,y:H-48,vx:0,vy:0,r:7,tr:[]}];stuck=true}
function launch(){if(!stuck)return;stuck=false;var sp=5+lvl*.4,a=-Math.PI/2+(Math.random()-.5)*.6;balls.forEach(function(b){b.vx=Math.cos(a)*sp;b.vy=Math.sin(a)*sp});sfx('jump')}
function upd(){document.getElementById('s').textContent=sc;document.getElementById('lv').textContent=lv;document.getElementById('lvl').textContent=lvl;document.getElementById('b').textContent=best}
function burst(bx,by,col,n){for(var i=0;i<n;i++){var a=Math.random()*7,v=1+Math.random()*3;parts.push({x:bx,y:by,vx:Math.cos(a)*v,vy:Math.sin(a)*v-1,l:28,c:col})}}
function start(){sc=0;lv=3;lvl=1;pw=90;pwT=slowT=0;ups=[];parts=[];bricks();newBall();run=true;upd()}
function power(t){sfx('win');if(t=='wide'){pw=150;pwT=900}else if(t=='multi'){var b0=balls[0]||{x:px,y:H-60,vx:0,vy:-6};for(var k=0;k<2;k++){var a=Math.atan2(b0.vy,b0.vx)+(k?.4:-.4),sp=Math.hypot(b0.vx,b0.vy)||6;balls.push({x:b0.x,y:b0.y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,r:7,tr:[]})}}else if(t=='slow'){slowT=600}else if(t=='life'){lv++;upd()}}
function step(){if(keys.ArrowLeft||keys.a)px-=9;if(keys.ArrowRight||keys.d)px+=9;px=Math.max(pw/2,Math.min(W-pw/2,px));if(pwT>0&&--pwT==0)pw=90;if(slowT>0)slowT--;
 if(stuck){balls[0].x=px;balls[0].y=H-48}
 balls.forEach(function(b){if(stuck)return;var f=slowT>0?.6:1;b.x+=b.vx*f;b.y+=b.vy*f;b.tr.push({x:b.x,y:b.y});if(b.tr.length>8)b.tr.shift();
  if(b.x<b.r){b.x=b.r;b.vx*=-1}if(b.x>W-b.r){b.x=W-b.r;b.vx*=-1}if(b.y<b.r){b.y=b.r;b.vy*=-1}
  if(b.vy>0&&b.y>H-40-b.r&&b.y<H-26&&Math.abs(b.x-px)<pw/2+b.r){var rel=(b.x-px)/(pw/2),sp=Math.min(11,Math.hypot(b.vx,b.vy)*1.02),a=-Math.PI/2+rel*1.05;b.vx=Math.cos(a)*sp;b.vy=Math.sin(a)*sp;b.y=H-40-b.r;sfx('click')}
  for(var i=0;i<br.length;i++){var k=br[i];if(k.hp<=0)continue;if(b.x>k.x-b.r&&b.x<k.x+k.w+b.r&&b.y>k.y-b.r&&b.y<k.y+k.h+b.r){var ox=Math.min(b.x-(k.x-b.r),k.x+k.w+b.r-b.x),oy=Math.min(b.y-(k.y-b.r),k.y+k.h+b.r-b.y);if(ox<oy)b.vx*=-1;else b.vy*=-1;k.hp--;sc+=10*lvl;
    if(k.hp<=0){burst(k.x+k.w/2,k.y+k.h/2,k.c,14);sfx('boom');shake=3;if(Math.random()<.14){var ts=['wide','multi','slow','multi','life'];ups.push({x:k.x+k.w/2,y:k.y,t:ts[Math.floor(Math.random()*(lv<3?5:4))]})}}else sfx('block');upd();break}}});
 balls=balls.filter(function(b){return b.y<H+20});
 if(!balls.length){lv--;sfx(lv>0?'hit':'over');shake=8;upd();if(lv<=0){run=false;best=saveBest('breakout',sc);upd();return}newBall();pw=90;pwT=0}
 ups.forEach(function(u){u.y+=2.4;if(u.y>H-44&&u.y<H-20&&Math.abs(u.x-px)<pw/2+12){u.got=1;power(u.t);burst(u.x,u.y,'#fff',12)}});ups=ups.filter(function(u){return !u.got&&u.y<H+20});
 if(br.every(function(k){return k.hp<=0})){lvl++;sc+=200;sfx('win');bricks();newBall();upd()}
 parts.forEach(function(q){q.x+=q.vx;q.y+=q.vy;q.vy+=.15;q.l--});parts=parts.filter(function(q){return q.l>0})}
function rr(X,Y,w,hh,r){x.beginPath();if(x.roundRect)x.roundRect(X,Y,w,hh,r);else x.rect(X,Y,w,hh)}
function draw(){x.save();if(shake>0){x.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);shake*=.8}x.clearRect(-10,-10,W+20,H+20);
 br.forEach(function(k){if(k.hp<=0)return;var g=x.createLinearGradient(0,k.y,0,k.y+k.h);g.addColorStop(0,'#fff');g.addColorStop(.18,k.c);g.addColorStop(1,k.c);x.fillStyle=g;x.globalAlpha=k.hp<k.max?.6:1;rr(k.x,k.y,k.w,k.h,5);x.fill();x.globalAlpha=1;if(k.max>1){x.strokeStyle='#fff';x.lineWidth=2;rr(k.x+2,k.y+2,k.w-4,k.h-4,4);x.stroke()}});
 var IC={wide:['#3FA34D','↔'],multi:['#4361EE','●●'],slow:['#9B5DE5','🐢'],life:['#E63946','❤']};ups.forEach(function(u){x.fillStyle=IC[u.t][0];rr(u.x-16,u.y-9,32,18,9);x.fill();x.fillStyle='#fff';x.font='bold 11px system-ui';x.textAlign='center';x.textBaseline='middle';x.fillText(IC[u.t][1],u.x,u.y+1)});
 balls.forEach(function(b){b.tr.forEach(function(t,i){x.globalAlpha=i/b.tr.length*.35;x.fillStyle=COL;x.beginPath();x.arc(t.x,t.y,b.r*i/b.tr.length,0,7);x.fill()});x.globalAlpha=1;x.fillStyle='#fff';x.shadowColor=COL;x.shadowBlur=14;x.beginPath();x.arc(b.x,b.y,b.r,0,7);x.fill();x.shadowBlur=0});
 var g=x.createLinearGradient(0,H-40,0,H-26);g.addColorStop(0,'#fff');g.addColorStop(.3,pwT>0?'#3FA34D':COL);g.addColorStop(1,pwT>0?'#2a7a36':COL);x.fillStyle=g;rr(px-pw/2,H-40,pw,13,7);x.fill();
 parts.forEach(function(q){x.globalAlpha=q.l/28;x.fillStyle=q.c;x.fillRect(q.x-2.5,q.y-2.5,5,5)});x.globalAlpha=1;
 if(slowT>0){x.fillStyle='#9B5DE5';x.font='12px system-ui';x.textAlign='left';x.fillText('🐢 '+Math.ceil(slowT/60)+'s',8,H-8)}
 if(!run){x.fillStyle='rgba(0,0,0,.55)';x.fillRect(0,H/2-46,W,84);x.fillStyle='#fff';x.font='bold 22px system-ui';x.textAlign='center';x.fillText(lv<=0?L.over:L.start,W/2,H/2)}else if(stuck){x.fillStyle='rgba(255,255,255,.75)';x.font='14px system-ui';x.textAlign='center';x.fillText(${K?"'탭/스페이스로 발사!'":"'Tap or Space to launch!'"},W/2,H-80)}
 x.restore()}
function loop(){if(run)step();draw();requestAnimationFrame(loop)}
function mv(e){var r=c.getBoundingClientRect();px=(e.clientX-r.left)/r.width*W}
c.addEventListener('pointermove',mv);c.addEventListener('pointerdown',function(e){mv(e);if(!run)start();else launch()});
document.addEventListener('keydown',function(e){keys[e.key]=1;if(/^Arrow| $/.test(e.key))e.preventDefault();if(e.key==' '){if(!run)start();else launch()}});document.addEventListener('keyup',function(e){keys[e.key]=0});
ups=[];parts=[];bricks();newBall();upd();loop();`);
  if(kind==='guess')return sh(`<div class="lv"><button data-mx="50">1–50</button><button data-mx="100" class="on">1–100</button><button data-mx="1000">1–1000</button></div><div class="bar"><span>${L.tries}: <b id="t">0</b></span><span>${L.best}: <b id="b">-</b></span></div><div id="th"><div id="mer"></div></div><div id="hint">🌡️</div><p id="m" style="margin:0;font-size:18px;text-align:center"></p><div class="nl"><span id="lo">1</span><div class="bar2"><div id="rg"></div></div><span id="hi">100</span></div><div style="display:flex;gap:8px"><input id="i" type="number" inputmode="numeric"><button id="go">${L.go}</button></div><div id="hs"></div><button id="r" hidden>${L.again}</button>`,
  '.lv{display:flex;gap:6px}.lv button{background:#ffffff1a;color:#fff}.lv button.on{background:'+col+';color:#111}input{font:inherit;font-size:22px;width:130px;padding:8px 10px;border-radius:12px;border:2px solid '+col+';background:#0006;color:#fff;text-align:center}#th{width:min(340px,86vw);height:16px;border-radius:9px;background:linear-gradient(90deg,#4361EE,#4CC9F0,#FFD23F,#F77F00,#E63946);position:relative}#mer{position:absolute;top:-5px;width:6px;height:26px;border-radius:3px;background:#fff;box-shadow:0 0 8px #fff;left:0;transition:left .5s}#hint{font-size:42px;height:52px;transition:transform .3s}.nl{display:flex;align-items:center;gap:8px;width:min(340px,86vw);font-size:13px;opacity:.85}.bar2{flex:1;height:8px;background:#ffffff1a;border-radius:4px;position:relative;overflow:hidden}#rg{position:absolute;top:0;bottom:0;background:'+col+';transition:all .4s}#hs{display:flex;flex-wrap:wrap;gap:5px;justify-content:center;max-width:360px}#hs span{padding:3px 9px;border-radius:9px;font-size:13px;font-weight:700}.shake{animation:sh .35s}@keyframes sh{25%{transform:translateX(-8px)}75%{transform:translateX(8px)}}',
  `var mx=100,n,t,lo,hi,done,$=function(i){return document.getElementById(i)},T=K=${K?'true':'false'};
function best(){var b=loadBest('guess'+mx);return b||'-'}
function reset(){n=1+Math.floor(Math.random()*mx);t=0;lo=1;hi=mx;done=false;$('t').textContent=0;$('b').textContent=best();$('m').textContent=${K?"'1부터 '+mx+' 사이의 숫자를 맞혀 보세요'":"'Guess a number from 1 to '+mx"};$('r').hidden=true;$('go').disabled=false;$('i').value='';$('i').min=1;$('i').max=mx;$('hs').innerHTML='';$('hint').textContent='🤔';$('mer').style.left='0';range()}
function range(){$('lo').textContent=lo;$('hi').textContent=hi;$('rg').style.left=((lo-1)/mx*100)+'%';$('rg').style.width=((hi-lo+1)/mx*100)+'%'}
function go(){if(done)return;var v=parseInt($('i').value);if(!v||v<1||v>mx){$('i').classList.remove('shake');void $('i').offsetWidth;$('i').classList.add('shake');return}t++;$('t').textContent=t;var d=Math.abs(v-n)/mx,heat=Math.max(0,1-d*2.2);$('mer').style.left='calc('+(heat*100)+'% - 3px)';
 var col=heat>.9?'#E63946':heat>.7?'#F77F00':heat>.45?'#FFD23F':'#4CC9F0',sp=document.createElement('span');sp.textContent=v+(v<n?' ↑':v>n?' ↓':' ✓');sp.style.background=col;sp.style.color='#111';$('hs').appendChild(sp);
 if(v<n){lo=Math.max(lo,v+1);$('m').textContent=v+' → '+L.up;sfx('click')}else if(v>n){hi=Math.min(hi,v-1);$('m').textContent=v+' → '+L.down;sfx('click')}
 else{done=true;lo=hi=n;$('m').textContent='🎉 '+L.right+' '+n+' ('+t+' '+L.tries+')';sfx('win');$('hint').textContent='🏆';var b=loadBest('guess'+mx);if(!b||t<b){try{localStorage.setItem('echo_best_guess'+mx,t)}catch(e){}}$('b').textContent=best();$('r').hidden=false;$('go').disabled=true;range();return}
 $('hint').textContent=heat>.9?'🔥':heat>.7?'♨️':heat>.45?'🌤️':heat>.2?'🌥️':'🧊';$('hint').style.transform='scale(1.3)';setTimeout(function(){$('hint').style.transform=''},250);range();$('i').value='';$('i').focus()}
$('go').onclick=go;$('i').addEventListener('keydown',function(e){if(e.key=='Enter')go()});$('r').onclick=reset;
document.querySelectorAll('[data-mx]').forEach(function(k){k.onclick=function(){mx=+k.dataset.mx;document.querySelectorAll('[data-mx]').forEach(function(o){o.classList.toggle('on',o==k)});reset()}});
reset();`);
  if(kind==='flappy')return sh(`<div class="bar"><span>${L.score}: <b id="s">0</b></span><span>${L.best}: <b id="b">0</b></span></div><canvas id="c" width="400" height="600"></canvas><div class="hint">${K?'탭 / 스페이스로 날개짓':'Tap or press Space to flap'}</div>`,
  'canvas{height:min(600px,72vh);width:auto;border-radius:16px}',
  `var c=document.getElementById('c'),x=c.getContext('2d'),W=c.width,H=c.height,GND=H-70,y,v,rot,pipes,sc,best=loadBest('flappy'),state='ready',fr=0,parts=[],gx=0,flash=0,GAP=150;
function reset(){y=H/2-40;v=0;rot=0;pipes=[];sc=0;fr=0;parts=[];document.getElementById('s').textContent=0;document.getElementById('b').textContent=best}
function flap(){if(state=='over'){if(fr>40){reset();state='ready'}return}if(state=='ready')state='play';v=-7.2;sfx('jump');for(var i=0;i<5;i++)parts.push({x:95,y:y+8,vx:-1-Math.random()*2,vy:Math.random()*2,l:18,c:'rgba(255,255,255,.8)'})}
function die(){if(state!='play')return;state='over';fr=0;flash=10;sfx('over');best=saveBest('flappy',sc);document.getElementById('b').textContent=best;for(var i=0;i<24;i++){var a=Math.random()*7;parts.push({x:110,y:y,vx:Math.cos(a)*4,vy:Math.sin(a)*4,l:35,c:i%2?'#FFD23F':COL})}}
function step(){fr++;if(state!='over')gx=(gx+2.6)%48;
 if(state=='ready'){y=H/2-40+Math.sin(fr/12)*8;return}
 v+=.42;y+=v;rot=Math.max(-.5,Math.min(1.3,v/9));
 if(state=='play'){if(fr%95==1)pipes.push({x:W+30,g:110+Math.random()*(GND-GAP-170)});pipes.forEach(function(p){p.x-=2.6;if(!p.s&&p.x+60<110){p.s=1;sc++;sfx('coin');document.getElementById('s').textContent=sc}});pipes=pipes.filter(function(p){return p.x>-80});
  if(y>GND-14||y<-20||pipes.some(function(p){return 110+15>p.x&&110-15<p.x+60&&(y-12<p.g||y+12>p.g+GAP)}))die()}
 if(y>GND-14){y=GND-14;v=0}
 parts.forEach(function(q){q.x+=q.vx;q.y+=q.vy;q.vy+=.15;q.l--});parts=parts.filter(function(q){return q.l>0})}
function pipe(px,top,bot){var g=x.createLinearGradient(px,0,px+60,0);g.addColorStop(0,'#3a9a3a');g.addColorStop(.35,'#7ed957');g.addColorStop(1,'#2d7a2d');x.fillStyle=g;x.fillRect(px,top,60,bot-top);x.strokeStyle='#1f5a1f';x.lineWidth=2;x.strokeRect(px+1,top,58,bot-top)}
function draw(){var sky=x.createLinearGradient(0,0,0,GND);sky.addColorStop(0,'#4fb8ff');sky.addColorStop(1,'#c9f0ff');x.fillStyle=sky;x.fillRect(0,0,W,H);
 x.fillStyle='#fff6b0';x.beginPath();x.arc(320,90,34,0,7);x.fill();
 x.fillStyle='rgba(255,255,255,.85)';for(var i=0;i<5;i++){var cx=((i*120-fr*.4)%(W+160)+W+160)%(W+160)-80,cy=60+(i%3)*45;x.beginPath();x.ellipse(cx,cy,40,14,0,0,7);x.ellipse(cx+22,cy-8,26,14,0,0,7);x.ellipse(cx-20,cy-4,20,10,0,0,7);x.fill()}
 x.fillStyle='#9fd3a8';for(var i=0;i<6;i++){var bx=((i*90-fr*.8)%(W+120)+W+120)%(W+120)-60,bh=60+(i*37)%70;x.fillRect(bx,GND-bh,50,bh);x.fillStyle='#b9e3c0';for(var w=0;w<3;w++)x.fillRect(bx+8+w*14,GND-bh+10,6,8);x.fillStyle='#9fd3a8'}
 pipes.forEach(function(p){pipe(p.x,0,p.g);pipe(p.x,p.g+GAP,GND);x.fillStyle='#5cc84a';x.fillRect(p.x-5,p.g-24,70,24);x.fillRect(p.x-5,p.g+GAP,70,24);x.strokeStyle='#1f5a1f';x.strokeRect(p.x-5,p.g-24,70,24);x.strokeRect(p.x-5,p.g+GAP,70,24)});
 x.fillStyle='#ded895';x.fillRect(0,GND,W,H-GND);x.fillStyle='#73bf2e';x.fillRect(0,GND,W,14);x.fillStyle='#5aa021';for(var i=-1;i<W/48+1;i++){x.beginPath();x.moveTo(i*48-gx,GND+14);x.lineTo(i*48-gx+24,GND+14);x.lineTo(i*48-gx+12,GND);x.fill()}
 parts.forEach(function(q){x.globalAlpha=q.l/35;x.fillStyle=q.c;x.beginPath();x.arc(q.x,q.y,3,0,7);x.fill()});x.globalAlpha=1;
 x.save();x.translate(110,y);x.rotate(rot);x.fillStyle='rgba(0,0,0,.15)';x.beginPath();x.ellipse(2,4,18,14,0,0,7);x.fill();x.fillStyle=COL;x.beginPath();x.ellipse(0,0,18,14,0,0,7);x.fill();x.fillStyle='rgba(255,255,255,.3)';x.beginPath();x.ellipse(-4,-5,10,5,0,0,7);x.fill();
 var wing=Math.sin(fr/(state=='play'?2.5:5))*6;x.fillStyle='#fff';x.beginPath();x.ellipse(-6,2+wing*.5,10,6+Math.abs(wing)*.4,-.3,0,7);x.fill();x.strokeStyle='#22263f';x.lineWidth=1.5;x.stroke();
 x.fillStyle='#fff';x.beginPath();x.arc(8,-5,6,0,7);x.fill();x.fillStyle='#111';x.beginPath();x.arc(10,-5,2.6,0,7);x.fill();x.fillStyle='#F77F00';x.beginPath();x.moveTo(14,0);x.lineTo(26,3);x.lineTo(14,7);x.fill();x.restore();
 if(state=='play'||state=='over'){x.fillStyle='#fff';x.strokeStyle='#22263f';x.lineWidth=5;x.font='bold 44px system-ui';x.textAlign='center';x.strokeText(sc,W/2,70);x.fillText(sc,W/2,70)}
 if(state=='ready'){x.fillStyle='rgba(0,0,0,.35)';x.fillRect(40,H/2+20,W-80,60);x.fillStyle='#fff';x.font='bold 18px system-ui';x.textAlign='center';x.fillText(L.start,W/2,H/2+56)}
 if(state=='over'){var md=sc>=30?'🥇':sc>=20?'🥈':sc>=10?'🥉':'';x.fillStyle='rgba(255,248,220,.95)';x.fillRect(60,H/2-90,W-120,150);x.strokeStyle='#22263f';x.lineWidth=3;x.strokeRect(60,H/2-90,W-120,150);x.fillStyle='#22263f';x.font='bold 24px system-ui';x.textAlign='center';x.fillText(${K?"'게임 오버'":"'Game Over'"},W/2,H/2-55);x.font='18px system-ui';x.fillText(L.score+' '+sc+'   '+L.best+' '+best,W/2,H/2-20);x.font='36px serif';x.fillText(md,W/2,H/2+25);x.font='13px system-ui';x.fillText(${K?"'탭해서 다시'":"'Tap to retry'"},W/2,H/2+50)}
 if(flash>0){x.fillStyle='rgba(255,255,255,'+(flash/10)+')';x.fillRect(0,0,W,H);flash--}}
function loop(){step();draw();requestAnimationFrame(loop)}
c.addEventListener('pointerdown',flap);document.addEventListener('keydown',function(e){if(e.key==' '||e.key=='ArrowUp'){e.preventDefault();flap()}});
reset();loop();`);
  if(kind==='dodge')return sh(`<div class="bar"><span>${L.time}: <b id="s">0</b>s</span><span>${L.best}: <b id="b">0</b>s</span></div><canvas id="c" width="420" height="560"></canvas><div class="hint">${K?'떨어지는 운석을 피하세요! 🛡방패 · ⏳느리게 · ⭐점수 아이템 · 마우스·손가락·방향키':'Dodge the meteors! 🛡shield · ⏳slow-mo · ⭐bonus · mouse, finger or arrows'}</div>`,
  'canvas{height:min(560px,70vh);width:auto;touch-action:none;border-radius:16px}',
  `var c=document.getElementById('c'),x=c.getContext('2d'),W=c.width,H=c.height,px=W/2,vx=0,rocks=[],items=[],parts=[],stars=[],t0,tt=0,run=false,best=loadBest('dodge'),keys={},shield=0,slow=0,bonus=0,tgt=null,shake=0;
for(var i=0;i<60;i++)stars.push({x:Math.random()*W,y:Math.random()*H,s:Math.random()*1.6+.3});
function start(){rocks=[];items=[];parts=[];tt=0;bonus=0;shield=0;slow=0;run=true;sfx('jump')}
function burst(bx,by,col,n){for(var i=0;i<n;i++){var a=Math.random()*7,v=1+Math.random()*4;parts.push({x:bx,y:by,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:30,c:col})}}
function step(){var f=slow>0?.45:1;tt+=1/60;if(slow>0)slow--;if(shield>0)shield--;
 if(tgt!=null)vx=(tgt-px)*.25;else vx=((keys.ArrowRight||keys.d?1:0)-(keys.ArrowLeft||keys.a?1:0))*6;px=Math.max(20,Math.min(W-20,px+vx));
 var rate=.035+tt*.004;if(Math.random()<rate){var big=Math.random()<.15+tt*.004;rocks.push({x:Math.random()*W,y:-30,r:big?22+Math.random()*10:10+Math.random()*8,v:2.2+Math.random()*2+tt*.07,rot:Math.random()*7,vr:(Math.random()-.5)*.1,warn:big?40:0})}
 if(Math.random()<.006)items.push({x:30+Math.random()*(W-60),y:-20,t:['shield','slow','star'][Math.floor(Math.random()*3)]});
 rocks.forEach(function(r){if(r.warn>0){r.warn--;return}r.y+=r.v*f;r.rot+=r.vr;if(Math.random()<.5)parts.push({x:r.x+(Math.random()-.5)*r.r,y:r.y-r.r,vx:0,vy:-1,l:14,c:'rgba(255,150,60,.8)'})});
 items.forEach(function(it){it.y+=2*f});
 rocks=rocks.filter(function(r){return r.y<H+40});items=items.filter(function(it){return it.y<H+20&&!it.got});
 items.forEach(function(it){if(Math.hypot(it.x-px,it.y-(H-40))<28){it.got=1;sfx('coin');burst(it.x,it.y,'#FFD23F',12);if(it.t=='shield')shield=360;else if(it.t=='slow')slow=240;else bonus+=5}});
 for(var k=0;k<rocks.length;k++){var r=rocks[k];if(r.warn>0)continue;if(Math.hypot(r.x-px,r.y-(H-40))<r.r+14){if(shield>0){burst(r.x,r.y,'#4CC9F0',20);rocks.splice(k,1);k--;sfx('block');shield=Math.max(0,shield-120)}else{run=false;shake=14;burst(px,H-40,'#F77F00',40);sfx('over');var sc=Math.round((tt+bonus)*10)/10;best=saveBest('dodge',sc);document.getElementById('b').textContent=best;return}}}
 parts.forEach(function(q){q.x+=q.vx;q.y+=q.vy;q.l--});parts=parts.filter(function(q){return q.l>0});
 document.getElementById('s').textContent=(tt+bonus).toFixed(1)}
function draw(){x.save();if(shake>0){x.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);shake*=.85}
 var g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'#0b1026');g.addColorStop(1,'#2a1f4a');x.fillStyle=g;x.fillRect(-20,-20,W+40,H+40);
 stars.forEach(function(s){s.y+=s.s*.6;if(s.y>H)s.y=0;x.fillStyle='rgba(255,255,255,'+(.3+s.s*.3)+')';x.fillRect(s.x,s.y,s.s,s.s)});
 if(slow>0){x.fillStyle='rgba(155,93,229,.12)';x.fillRect(0,0,W,H)}
 rocks.forEach(function(r){if(r.warn>0){x.fillStyle='rgba(230,57,70,'+(.3+.3*Math.sin(r.warn))+')';x.fillRect(r.x-r.r,0,r.r*2,H);x.fillStyle='#E63946';x.font='bold 20px system-ui';x.textAlign='center';x.fillText('!',r.x,24);return}
  x.save();x.translate(r.x,r.y);x.rotate(r.rot);var rg=x.createRadialGradient(-r.r*.3,-r.r*.3,2,0,0,r.r);rg.addColorStop(0,'#a3836b');rg.addColorStop(1,'#4a3628');x.fillStyle=rg;x.beginPath();for(var k=0;k<9;k++){var a=k/9*Math.PI*2,rr=r.r*(.82+((k*37)%10)/50);x.lineTo(Math.cos(a)*rr,Math.sin(a)*rr)}x.fill();x.fillStyle='rgba(0,0,0,.25)';x.beginPath();x.arc(r.r*.3,r.r*.1,r.r*.22,0,7);x.arc(-r.r*.25,r.r*.35,r.r*.14,0,7);x.fill();x.restore()});
 items.forEach(function(it){var col=it.t=='shield'?'#4CC9F0':it.t=='slow'?'#9B5DE5':'#FFD23F';x.fillStyle=col;x.shadowColor=col;x.shadowBlur=14;x.beginPath();x.arc(it.x,it.y,12,0,7);x.fill();x.shadowBlur=0;x.fillStyle='#111';x.font='bold 12px system-ui';x.textAlign='center';x.textBaseline='middle';x.fillText(it.t=='shield'?'S':it.t=='slow'?'T':'★',it.x,it.y+1)});
 parts.forEach(function(q){x.globalAlpha=q.l/30;x.fillStyle=q.c;x.fillRect(q.x-2,q.y-2,4,4)});x.globalAlpha=1;
 if(run||parts.length){var sy=H-40;x.fillStyle='rgba(255,140,0,.8)';x.beginPath();x.moveTo(px-7,sy+14);x.lineTo(px,sy+26+Math.random()*10);x.lineTo(px+7,sy+14);x.fill();
  x.fillStyle=COL;x.beginPath();x.moveTo(px,sy-20);x.lineTo(px+16,sy+14);x.lineTo(px,sy+8);x.lineTo(px-16,sy+14);x.fill();x.fillStyle='#7df9ff';x.beginPath();x.ellipse(px,sy-4,4,7,0,0,7);x.fill();
  if(shield>0){x.strokeStyle='rgba(76,201,240,'+(shield<90&&shield%10<5?.2:.8)+')';x.lineWidth=3;x.beginPath();x.arc(px,sy,26,0,7);x.stroke()}}
 if(!run){x.fillStyle='rgba(0,0,0,.55)';x.fillRect(0,H/2-46,W,84);x.fillStyle='#fff';x.font='bold 22px system-ui';x.textAlign='center';x.fillText(tt>0?L.over:L.start,W/2,H/2)}x.restore()}
function loop(){if(run)step();draw();requestAnimationFrame(loop)}
function mv(e){var r=c.getBoundingClientRect();tgt=(e.clientX-r.left)/r.width*W}
c.addEventListener('pointermove',mv);c.addEventListener('pointerdown',function(e){mv(e);if(!run)start()});
document.addEventListener('keydown',function(e){keys[e.key]=1;tgt=null;if(/^Arrow| $/.test(e.key))e.preventDefault();if(!run&&(e.key==' '||e.key=='Enter'))start()});document.addEventListener('keyup',function(e){keys[e.key]=0});
document.getElementById('b').textContent=best;loop();`);
  if(kind==='hockey')return sh(`<div class="bar"><span>${L.you} <b id="ps">0</b></span><span>:</span><span><b id="cs">0</b> ${L.cpu}</span><span>${K?'7점 먼저!':'First to 7!'}</span></div><canvas id="c" width="400" height="640"></canvas><div class="hint">${K?'마우스나 손가락으로 아래쪽 채를 움직여 퍽을 쳐요 (방향키/WASD도 돼요)':'Move the bottom paddle with mouse/finger (arrows/WASD work too)'}</div>`,
  '#c{height:min(640px,72vh);width:auto;touch-action:none;cursor:none;border-radius:22px}',
  `var c=document.getElementById('c'),x=c.getContext('2d'),W=c.width,H=c.height,GW=130,keys={},P,A,pk,ps=0,cs=0,run=false,msg='',msgT=0,parts=[],trail=[],shake=0,tx=null,ty=null;
function resetPuck(dir){pk={x:W/2,y:H/2,vx:(Math.random()-.5)*3,vy:dir*3,r:16};trail=[]}
function start(){P={x:W/2,y:H-90,r:30,px:W/2,py:H-90};A={x:W/2,y:90,r:30,px:W/2,py:90};ps=cs=0;upd();resetPuck(Math.random()<.5?1:-1);run=true;msg='';}
function upd(){document.getElementById('ps').textContent=ps;document.getElementById('cs').textContent=cs}
function burst(px,py,col,n){for(var i=0;i<n;i++){var a=Math.random()*7,v=1+Math.random()*4;parts.push({x:px,y:py,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:30,c:col})}}
function paddleHit(pd){var dx=pk.x-pd.x,dy=pk.y-pd.y,d=Math.hypot(dx,dy),m=pd.r+pk.r;if(d<m&&d>0){var nx=dx/d,ny=dy/d;pk.x=pd.x+nx*m;pk.y=pd.y+ny*m;var pvx=pd.x-pd.px,pvy=pd.y-pd.py;var rel=(pk.vx-pvx)*nx+(pk.vy-pvy)*ny;if(rel<0){pk.vx-=1.9*rel*nx;pk.vy-=1.9*rel*ny;pk.vx+=pvx*.6;pk.vy+=pvy*.6;var sp=Math.hypot(pk.vx,pk.vy);if(sp>17){pk.vx*=17/sp;pk.vy*=17/sp}sfx('click');burst(pk.x,pk.y,'#fff',6)}}}
function step(){P.px=P.x;P.py=P.y;A.px=A.x;A.py=A.y;
 if(tx!=null){P.x+=(tx-P.x)*.5;P.y+=(ty-P.y)*.5}var kx=(keys.ArrowRight||keys.d?1:0)-(keys.ArrowLeft||keys.a?1:0),ky=(keys.ArrowDown||keys.s?1:0)-(keys.ArrowUp||keys.w?1:0);P.x+=kx*7;P.y+=ky*7;
 P.x=Math.max(P.r,Math.min(W-P.r,P.x));P.y=Math.max(H/2+P.r,Math.min(H-P.r,P.y));
 var lvl=Math.min(1,.55+(ps+cs)*.05),aimY=pk.y<H/2?pk.y-30:110,aimX=pk.x+(pk.vy<0?0:(W/2-pk.x)*.3);A.x+=Math.max(-6*lvl-1,Math.min(6*lvl+1,(aimX-A.x)*.2));A.y+=Math.max(-5*lvl,Math.min(5*lvl,(aimY-A.y)*.15));
 A.x=Math.max(A.r,Math.min(W-A.r,A.x));A.y=Math.max(A.r,Math.min(H/2-A.r,A.y));
 pk.x+=pk.vx;pk.y+=pk.vy;pk.vx*=.995;pk.vy*=.995;
 if(pk.x<pk.r||pk.x>W-pk.r){pk.vx*=-1;pk.x=Math.max(pk.r,Math.min(W-pk.r,pk.x));sfx('block')}
 var inGoal=Math.abs(pk.x-W/2)<GW/2;
 if(pk.y<pk.r){if(inGoal&&pk.y<-pk.r){ps++;goal(true)}else if(!inGoal){pk.vy*=-1;pk.y=pk.r;sfx('block')}}
 if(pk.y>H-pk.r){if(inGoal&&pk.y>H+pk.r){cs++;goal(false)}else if(!inGoal){pk.vy*=-1;pk.y=H-pk.r;sfx('block')}}
 paddleHit(P);paddleHit(A);trail.push({x:pk.x,y:pk.y});if(trail.length>12)trail.shift()}
function goal(me){upd();sfx(me?'coin':'hit');shake=10;burst(pk.x,me?20:H-20,me?COL:'#E63946',30);if(ps>=7||cs>=7){run=false;msg=ps>=7?L.youWin:L.cpuWin;sfx(ps>=7?'win':'over');best=saveBest('hockey',ps)}else{msg=me?'GOAL! 🎉':(${K?"'실점!'":"'Ouch!'"});msgT=60;resetPuck(me?-1:1)}}
var best=loadBest('hockey');
function draw(){x.save();if(shake>0){x.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);shake*=.85}
 var g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'#e9f4ff');g.addColorStop(1,'#cfe6fb');x.fillStyle=g;x.fillRect(-20,-20,W+40,H+40);
 x.strokeStyle='#E63946';x.lineWidth=4;x.beginPath();x.moveTo(0,H/2);x.lineTo(W,H/2);x.stroke();x.strokeStyle='#4361EE';x.beginPath();x.arc(W/2,H/2,60,0,7);x.stroke();x.beginPath();x.arc(W/2,0,80,0,Math.PI);x.stroke();x.beginPath();x.arc(W/2,H,80,Math.PI,0);x.stroke();
 x.fillStyle='#22263f';x.fillRect(W/2-GW/2,-4,GW,10);x.fillRect(W/2-GW/2,H-6,GW,10);
 trail.forEach(function(t,i){x.globalAlpha=i/trail.length*.3;x.fillStyle='#22263f';x.beginPath();x.arc(t.x,t.y,pk.r*i/trail.length,0,7);x.fill()});x.globalAlpha=1;
 x.fillStyle='rgba(0,0,0,.15)';x.beginPath();x.arc(pk.x+3,pk.y+4,pk.r,0,7);x.fill();x.fillStyle='#22263f';x.beginPath();x.arc(pk.x,pk.y,pk.r,0,7);x.fill();x.strokeStyle='#555a7a';x.lineWidth=3;x.beginPath();x.arc(pk.x,pk.y,pk.r-5,0,7);x.stroke();
 function pad(pd,col){x.fillStyle='rgba(0,0,0,.18)';x.beginPath();x.arc(pd.x+3,pd.y+5,pd.r,0,7);x.fill();x.fillStyle=col;x.beginPath();x.arc(pd.x,pd.y,pd.r,0,7);x.fill();x.fillStyle='rgba(255,255,255,.35)';x.beginPath();x.arc(pd.x,pd.y,pd.r*.55,0,7);x.fill();x.fillStyle=col;x.beginPath();x.arc(pd.x,pd.y,pd.r*.35,0,7);x.fill()}
 pad(A,'#E63946');pad(P,COL);
 parts.forEach(function(q){q.x+=q.vx;q.y+=q.vy;q.l--;x.globalAlpha=q.l/30;x.fillStyle=q.c;x.fillRect(q.x-3,q.y-3,6,6)});x.globalAlpha=1;parts=parts.filter(function(q){return q.l>0});
 if(msg&&(msgT>0||!run)){x.fillStyle='rgba(0,0,0,.45)';x.fillRect(0,H/2-40,W,80);x.fillStyle='#fff';x.font='bold 26px system-ui';x.textAlign='center';x.fillText(msg,W/2,H/2+4);if(!run){x.font='14px system-ui';x.fillText(${K?"'탭해서 시작'":"'Tap to play'"},W/2,H/2+28)}}if(msgT>0)msgT--;x.restore()}
function loop(){if(run&&msgT<=30)step();draw();requestAnimationFrame(loop)}
function pos(e){var r=c.getBoundingClientRect();tx=(e.clientX-r.left)/r.width*W;ty=(e.clientY-r.top)/r.height*H}
c.addEventListener('pointermove',pos);c.addEventListener('pointerdown',function(e){pos(e);if(!run)start()});
document.addEventListener('keydown',function(e){var k=e.key.length==1?e.key.toLowerCase():e.key;keys[k]=1;tx=null;if(/^Arrow| $/.test(e.key))e.preventDefault();if(!run)start()});document.addEventListener('keyup',function(e){var k=e.key.length==1?e.key.toLowerCase():e.key;keys[k]=0});
P={x:W/2,y:H-90,r:30,px:W/2,py:H-90};A={x:W/2,y:90,r:30,px:W/2,py:90};resetPuck(1);msg=L.start;loop();`);
  if(kind==='blocks')return sh(`<div class="bar"><span>${L.score}: <b id="s">0</b></span><span>${K?'줄':'Lines'}: <b id="ln">0</b></span><span>${L.level}: <b id="lv">1</b></span><span>${L.best}: <b id="b">0</b></span></div><div class="wrap"><canvas id="c" width="300" height="600"></canvas><div class="side"><div class="small">${K?'다음':'Next'}</div><canvas id="nx" width="100" height="100"></canvas><div class="small">${K?'보관 (C)':'Hold (C)'}</div><canvas id="hd" width="100" height="100"></canvas></div></div><div class="pad"><button data-k="ArrowLeft">◀</button><button data-k="ArrowUp">⟳</button><button data-k="ArrowDown">▼</button><button data-k="ArrowRight">▶</button><button data-k=" ">⤓</button><button data-k="c">⇄</button></div><div class="hint">${K?'←→ 이동 · ↑ 회전 · ↓ 빨리 · 스페이스 한 번에 내리기 · C 보관 · 연속으로 줄을 지우면 콤보!':'←→ move · ↑ rotate · ↓ soft drop · Space hard drop · C hold · clear lines in a row for combos!'}</div>`,
  '.wrap{display:flex;gap:12px;align-items:flex-start}#c{height:min(600px,62vh);width:auto;background:#0d1020;border:2px solid #fff2}.side{display:flex;flex-direction:column;gap:8px;align-items:center}.small{font-size:13px;opacity:.7}#nx,#hd{background:#0d1020;border-radius:10px;width:90px;height:90px}.pad{display:flex;gap:6px}.pad button{width:54px;height:46px;padding:0;font-size:20px;touch-action:none}',
  `var c=document.getElementById('c'),x=c.getContext('2d'),nx=document.getElementById('nx').getContext('2d'),hd=document.getElementById('hd').getContext('2d'),hold=null,canHold=true,combo=0,pops=[],COLS=10,ROWS=20,S=30,B,cur,next,sc,lines,lvl,best=loadBest('blocks'),drop=0,run=false,paused=false,flash=[],last=0,parts=[];
var SH={I:[[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],O:[[1,1],[1,1]],T:[[0,1,0],[1,1,1],[0,0,0]],S:[[0,1,1],[1,1,0],[0,0,0]],Z:[[1,1,0],[0,1,1],[0,0,0]],J:[[1,0,0],[1,1,1],[0,0,0]],L:[[0,0,1],[1,1,1],[0,0,0]]};
var CL={I:'#4CC9F0',O:'#FFD23F',T:'#9B5DE5',S:'#3FA34D',Z:'#E63946',J:'#4361EE',L:'#F77F00'},bag=[];
function piece(){if(!bag.length)bag='IOTSZJL'.split('').sort(function(){return Math.random()-.5});var k=bag.pop();return {k:k,m:SH[k].map(function(r){return r.slice()}),x:k=='O'?4:3,y:k=='I'?-1:0}}
function hit(p,ox,oy,m){m=m||p.m;for(var r=0;r<m.length;r++)for(var q=0;q<m[r].length;q++)if(m[r][q]){var X=p.x+q+ox,Y=p.y+r+oy;if(X<0||X>=COLS||Y>=ROWS||(Y>=0&&B[Y][X]))return true}return false}
function rot(m){var n=m.length,o=[];for(var r=0;r<n;r++){o[r]=[];for(var q=0;q<n;q++)o[r][q]=m[n-1-q][r]}return o}
function turn(){var m=rot(cur.m);for(var k of [0,-1,1,-2,2])if(!hit(cur,k,0,m)){cur.m=m;cur.x+=k;sfx('click');return}}
function doHold(){if(!run||paused||!canHold)return;var k=cur.k;if(hold){cur={k:hold,m:SH[hold].map(function(r){return r.slice()}),x:hold=='O'?4:3,y:hold=='I'?-1:0}}else{cur=next;next=piece()}hold=k;canHold=false;sfx('click')}
function pop(t,c){pops.push({t:t,c:c||'#fff',l:70})}
function lock(){canHold=true;cur.m.forEach(function(r,i){r.forEach(function(v,j){if(v&&cur.y+i>=0)B[cur.y+i][cur.x+j]=CL[cur.k]})});
 var full=[];for(var y=0;y<ROWS;y++)if(B[y].every(Boolean))full.push(y);
 if(full.length){flash=full.map(function(y){return {y:y,t:12}});full.forEach(function(y){for(var i=0;i<14;i++)parts.push({x:Math.random()*300,y:y*S+15,vx:(Math.random()-.5)*6,vy:-Math.random()*4,l:30,c:B[y][Math.floor(Math.random()*10)]})});setTimeout(function(){full.forEach(function(y){B.splice(y,1);B.unshift(Array(COLS).fill(0))})},120);
  lines+=full.length;combo++;sc+=[0,100,300,500,800][full.length]*lvl+(combo>1?50*(combo-1)*lvl:0);if(full.length>=4)pop(${K?"'네 줄! 💥'":"'QUAD! 💥'"},'#FFD23F');else if(full.length>1)pop((${K?"['','','두 줄!','세 줄!']":"['','','DOUBLE!','TRIPLE!']"})[full.length],'#4CC9F0');if(combo>1)pop(${K?"'콤보 x'":"'COMBO x'"}+combo,'#FF6FA5');lvl=1+Math.floor(lines/10);sfx(full.length>=4?'win':'coin')}else{sfx('block');combo=0}
 cur=next;next=piece();if(hit(cur,0,0)){run=false;sfx('over');best=saveBest('blocks',sc)}upd()}
function upd(){document.getElementById('s').textContent=sc;document.getElementById('ln').textContent=lines;document.getElementById('lv').textContent=lvl;document.getElementById('b').textContent=best}
function start(){B=[];for(var y=0;y<ROWS;y++)B.push(Array(COLS).fill(0));bag=[];cur=piece();next=piece();hold=null;canHold=true;combo=0;pops=[];sc=0;lines=0;lvl=1;run=true;paused=false;upd()}
function cell(g,X,Y,col,s,a){g.globalAlpha=a||1;g.fillStyle=col;g.fillRect(X+1,Y+1,s-2,s-2);g.fillStyle='rgba(255,255,255,.3)';g.fillRect(X+1,Y+1,s-2,4);g.fillStyle='rgba(0,0,0,.25)';g.fillRect(X+1,Y+s-5,s-2,4);g.globalAlpha=1}
function draw(){x.fillStyle='#0d1020';x.fillRect(0,0,300,600);x.strokeStyle='rgba(255,255,255,.04)';for(var i=1;i<COLS;i++){x.beginPath();x.moveTo(i*S,0);x.lineTo(i*S,600);x.stroke()}for(var j=1;j<ROWS;j++){x.beginPath();x.moveTo(0,j*S);x.lineTo(300,j*S);x.stroke()}
 if(B)B.forEach(function(r,y){r.forEach(function(v,q){if(v)cell(x,q*S,y*S,v,S)})});
 if(cur&&run){var gy=0;while(!hit(cur,0,gy+1))gy++;cur.m.forEach(function(r,i){r.forEach(function(v,j){if(v){x.strokeStyle=CL[cur.k];x.globalAlpha=.4;x.strokeRect((cur.x+j)*S+2,(cur.y+i+gy)*S+2,S-4,S-4);x.globalAlpha=1;if(cur.y+i>=0)cell(x,(cur.x+j)*S,(cur.y+i)*S,CL[cur.k],S)}})})}
 flash.forEach(function(f){x.fillStyle='rgba(255,255,255,'+(f.t/12)+')';x.fillRect(0,f.y*S,300,S);f.t--});flash=flash.filter(function(f){return f.t>0});
 parts.forEach(function(q){q.x+=q.vx;q.y+=q.vy;q.vy+=.2;q.l--;x.globalAlpha=q.l/30;x.fillStyle=q.c||'#fff';x.fillRect(q.x,q.y,5,5)});x.globalAlpha=1;parts=parts.filter(function(q){return q.l>0});
 nx.fillStyle='#0d1020';nx.fillRect(0,0,100,100);if(next){var m=next.m,s=20,ox=(100-m[0].length*s)/2,oy=(100-m.length*s)/2;m.forEach(function(r,i){r.forEach(function(v,j){if(v)cell(nx,ox+j*s,oy+i*s,CL[next.k],s)})})}
 hd.fillStyle='#0d1020';hd.fillRect(0,0,100,100);if(hold){var hm=SH[hold],hs=20,hx=(100-hm[0].length*hs)/2,hy=(100-hm.length*hs)/2;hm.forEach(function(r,i){r.forEach(function(v,j){if(v)cell(hd,hx+j*hs,hy+i*hs,CL[hold],hs,canHold?1:.35)})})}
 pops.forEach(function(p,i){var a=Math.min(1,p.l/30),sz=26+(70-p.l)*.15;x.globalAlpha=a;x.textAlign='center';x.font='900 '+sz+'px system-ui';x.lineWidth=5;x.strokeStyle='rgba(0,0,0,.6)';var yy=200+i*40-(70-p.l)*.8;x.strokeText(p.t,150,yy);x.fillStyle=p.c;x.fillText(p.t,150,yy);p.l--});x.globalAlpha=1;pops=pops.filter(function(p){return p.l>0});
 if(!run||paused){x.fillStyle='rgba(0,0,0,.6)';x.fillRect(0,240,300,110);x.fillStyle='#fff';x.textAlign='center';x.font='bold 20px system-ui';x.fillText(paused?'⏸':(B?L.over:L.start),150,290);x.font='14px system-ui';x.fillText(${K?"'탭하거나 아무 키나 누르세요'":"'Tap or press any key'"},150,320)}}
function loop(t){var dt=t-last;last=t;if(run&&!paused){drop+=dt;var sp=Math.max(80,800-(lvl-1)*70);if(drop>sp){drop=0;if(!hit(cur,0,1))cur.y++;else lock()}}draw();requestAnimationFrame(loop)}
function key(k){if(!run){start();return}if(paused)return;if(k=='ArrowLeft'&&!hit(cur,-1,0)){cur.x--}else if(k=='ArrowRight'&&!hit(cur,1,0)){cur.x++}else if(k=='ArrowDown'){if(!hit(cur,0,1)){cur.y++;sc+=1;upd()}else lock()}else if(k=='ArrowUp'||k=='x')turn();else if(k=='c'||k=='C'||k=='Shift')doHold();else if(k==' '){var n=0;while(!hit(cur,0,1)){cur.y++;n++}sc+=n*2;lock()}}
document.addEventListener('keydown',function(e){if(/^Arrow| $|^x$|^[cC]$|^Shift$/.test(e.key)){e.preventDefault();key(e.key)}else if(e.key=='p')paused=!paused;else if(!run)start()});
document.querySelectorAll('[data-k]').forEach(function(b){var k=b.dataset.k,iv=null;b.addEventListener('pointerdown',function(e){e.preventDefault();key(k);if(k!='ArrowUp'&&k!=' '&&k!='c')iv=setInterval(function(){key(k)},110)});['pointerup','pointerleave'].forEach(function(ev){b.addEventListener(ev,function(){clearInterval(iv)})})});
c.addEventListener('pointerdown',function(){if(!run)start()});
upd();requestAnimationFrame(loop);`);
  if(kind==='platformer')return sh(`<div class="bar"><span>🪙 <b id="co">0</b></span><span>❤️ <b id="lv">3</b></span><span>${L.level} <b id="st">1</b></span></div><canvas id="c" width="720" height="400"></canvas><div class="pad"><div><button data-k="l">◀</button><button data-k="r">▶</button></div><div><button data-k="j">${K?'점프':'Jump'}</button></div></div><div class="hint">${K?'←→ 또는 A/D 이동 · 스페이스/W 점프 (공중에서 한 번 더 = 2단 점프!) · 적은 밟으면 쓰러져요 · 깃발까지!':'←→ or A/D move · Space/W jump (again in mid-air = double jump!) · Stomp enemies · Reach the flag!'}</div>`,
  'canvas{width:min(720px,94vw);height:auto}.pad{display:flex;gap:24px}.pad div{display:flex;gap:6px}.pad button{min-width:64px;height:46px;touch-action:none}',
  `var c=document.getElementById('c'),x=c.getContext('2d'),W=c.width,H=c.height,keys={},tap={},T=32,stage=1,coins=0,lives=3,P,lvl,cam=0,parts=[],run=false,msg='',won=false;
function gen(){var n=60+stage*20,g=[],pl=[],co=[],en=[];var gx=0;while(gx<n){var len=4+Math.floor(Math.random()*8);g.push([gx,len]);if(gx>8&&Math.random()<.6){var py=7+Math.floor(Math.random()*3),px=gx+1+Math.floor(Math.random()*Math.max(1,len-3));pl.push([px,py,3]);for(var i=0;i<3;i++)co.push({x:(px+i)*T+16,y:(py-1)*T+16})}
  if(gx>10&&len>5&&Math.random()<.5+stage*.08)en.push({x:(gx+len/2)*T,y:0,vx:-1-stage*.2,dead:0});for(var i=0;i<len;i+=2)if(Math.random()<.3)co.push({x:(gx+i)*T+16,y:9*T});gx+=len+(gx>6?1+Math.floor(Math.random()*Math.min(3,1+stage)):0)}
 g.push([gx,10]);return {g:g,pl:pl,co:co,en:en,end:(gx+5)*T}}
function solid(px,py){var tx=Math.floor(px/T),ty=Math.floor(py/T);if(ty>=11&&ty<13){for(var i=0;i<lvl.g.length;i++){var s=lvl.g[i];if(tx>=s[0]&&tx<s[0]+s[1])return true}}for(var j=0;j<lvl.pl.length;j++){var p=lvl.pl[j];if(ty==p[1]&&tx>=p[0]&&tx<p[0]+p[2])return true}return false}
function start(){lvl=gen();P={x:80,y:200,vx:0,vy:0,w:24,h:30,on:false,face:1,inv:0};cam=0;run=true;won=false;msg=''}
function hud(){document.getElementById('co').textContent=coins;document.getElementById('lv').textContent=lives;document.getElementById('st').textContent=stage}
function burst(px,py,col){for(var i=0;i<12;i++){var a=Math.random()*7;parts.push({x:px,y:py,vx:Math.cos(a)*3,vy:Math.sin(a)*3-2,l:30,c:col})}}
function die(){lives--;sfx(lives>0?'hit':'over');burst(P.x,P.y,'#E63946');if(lives<=0){run=false;msg=L.over}else{P.x=Math.max(80,P.x-200);P.y=100;P.vx=P.vy=0;P.inv=90;while(P.x>80&&!solid(P.x,11*T+2))P.x-=T}hud()}
function step(){var l=keys.ArrowLeft||keys.a||tap.l,r=keys.ArrowRight||keys.d||tap.r,j=keys[' ']||keys.ArrowUp||keys.w||tap.j;
 P.vx+=((r?1:0)-(l?1:0))*.7;P.vx*=.82;if(r)P.face=1;if(l)P.face=-1;if(j&&!P.jh){if(P.on){P.vy=-11.5;P.on=false;P.dj=1;sfx('jump')}else if(P.dj){P.vy=-10;P.dj=0;sfx('jump');burst(P.x,P.y,'#ffffff')}}P.jh=j;if(!j&&P.vy<-4)P.vy+=.6;P.vy=Math.min(P.vy+.55,12);
 P.x+=P.vx;if(solid(P.x+P.w/2,P.y-4)||solid(P.x+P.w/2,P.y-P.h+4)){P.x-=P.vx;P.vx=0}if(solid(P.x-P.w/2,P.y-4)||solid(P.x-P.w/2,P.y-P.h+4)){P.x-=P.vx;P.vx=0}P.x=Math.max(16,P.x);
 P.y+=P.vy;P.on=false;if(P.vy>0&&(solid(P.x-P.w/2+3,P.y)||solid(P.x+P.w/2-3,P.y))){P.y=Math.floor(P.y/T)*T;P.vy=0;P.on=true}if(P.vy<0&&solid(P.x,P.y-P.h)){P.vy=0}
 if(P.inv>0)P.inv--;if(P.y>H+60)die();
 lvl.co.forEach(function(o){if(!o.got&&Math.abs(o.x-P.x)<20&&Math.abs(o.y-(P.y-15))<24){o.got=1;coins++;sfx('coin');burst(o.x,o.y,'#FFD23F');hud()}});
 lvl.en.forEach(function(e){if(e.dead)return;e.vy=(e.vy||0)+.5;e.y+=e.vy;if(solid(e.x,e.y)){e.y=Math.floor(e.y/T)*T;e.vy=0}var ahead=e.x+(e.vx>0?14:-14);if(!solid(ahead,e.y+4)||solid(ahead,e.y-10))e.vx*=-1;e.x+=e.vx;if(e.y>H+50)e.dead=1;
  if(Math.abs(e.x-P.x)<24&&Math.abs(e.y-P.y)<26){if(P.vy>1&&P.y<e.y-6){e.dead=1;P.vy=-8;coins+=2;sfx('boom');burst(e.x,e.y-10,COL);hud()}else if(P.inv<=0)die()}});
 if(P.x>lvl.end-3*T){stage++;coins+=10;hud();won=true;sfx('win');msg=${K?"'스테이지 클리어! 🎉'":"'Stage clear! 🎉'"};setTimeout(function(){start()},1400);run=false}
 cam+=((P.x-W*.4)-cam)*.12;cam=Math.max(0,cam);
 parts.forEach(function(q){q.x+=q.vx;q.y+=q.vy;q.vy+=.2;q.l--});parts=parts.filter(function(q){return q.l>0})}
function draw(){var g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'#5DA9F6');g.addColorStop(1,'#BFE3FF');x.fillStyle=g;x.fillRect(0,0,W,H);
 x.fillStyle='#FFF3B0';x.beginPath();x.arc(W-90,70,34,0,7);x.fill();x.fillStyle='rgba(255,243,176,.25)';x.beginPath();x.arc(W-90,70,54,0,7);x.fill();
 for(var i=0;i<5;i++){var mx=((i*240-cam*.15)%(W+480)+W+480)%(W+480)-240;x.fillStyle='#8fb3d9';x.beginPath();x.moveTo(mx-150,H-60);x.lineTo(mx,H-230-(i%2)*40);x.lineTo(mx+150,H-60);x.fill();x.fillStyle='#fff';x.beginPath();x.moveTo(mx-30,H-230-(i%2)*40+40);x.lineTo(mx,H-230-(i%2)*40);x.lineTo(mx+30,H-230-(i%2)*40+40);x.fill()}
 x.fillStyle='rgba(255,255,255,.8)';for(var i=0;i<6;i++){var cx=((i*260-cam*.3)%(W+300)+W+300)%(W+300)-150;x.beginPath();x.ellipse(cx,60+(i%3)*30,50,16,0,0,7);x.ellipse(cx+30,52+(i%3)*30,30,14,0,0,7);x.fill()}
 x.fillStyle='#7FB77E';for(var i=0;i<8;i++){var hx=((i*200-cam*.5)%(W+400)+W+400)%(W+400)-200;x.beginPath();x.ellipse(hx,H-40,140,110,0,Math.PI,0);x.fill()}
 x.save();x.translate(-Math.round(cam),0);
 lvl.g.forEach(function(s){var gx=s[0]*T,gw=s[1]*T;x.fillStyle='#8B5A2B';x.fillRect(gx,11*T,gw,H-11*T);x.fillStyle='#5DBB3F';x.fillRect(gx,11*T,gw,10);x.fillStyle='rgba(0,0,0,.1)';for(var k=0;k<s[1];k++)x.fillRect(gx+k*T+4,11*T+18,8,6);for(var k=0;k<s[1];k++){var hsh=(s[0]*7+k*13)%10;var dx=gx+k*T+16;if(hsh<2){x.fillStyle='#2e8b3a';x.beginPath();x.arc(dx,11*T-6,12,Math.PI,0);x.arc(dx+12,11*T-4,9,Math.PI,0);x.fill()}else if(hsh<4){x.fillStyle='#5DBB3F';x.fillRect(dx-1,11*T-8,2,8);x.fillStyle=hsh<3?'#FF6FA5':'#FFD23F';x.beginPath();x.arc(dx,11*T-10,4,0,7);x.fill()}else if(hsh==4){x.fillStyle='#6b4a2a';x.fillRect(dx-4,11*T-40,8,40);x.fillStyle='#3f9a3f';x.beginPath();x.arc(dx,11*T-48,20,0,7);x.fill();x.fillStyle='#4fb04f';x.beginPath();x.arc(dx-6,11*T-54,10,0,7);x.fill()}}});
 lvl.pl.forEach(function(p){x.fillStyle='#C9783F';x.fillRect(p[0]*T,p[1]*T,p[2]*T,T*.6);x.fillStyle='#E9A86B';x.fillRect(p[0]*T,p[1]*T,p[2]*T,5);x.strokeStyle='#8B4A1F';x.strokeRect(p[0]*T+.5,p[1]*T+.5,p[2]*T-1,T*.6-1)});
 var t=Date.now()/200;lvl.co.forEach(function(o){if(o.got)return;var s=Math.abs(Math.cos(t+o.x));x.fillStyle='#FFD23F';x.beginPath();x.ellipse(o.x,o.y,9*s+2,10,0,0,7);x.fill();x.strokeStyle='#C99A00';x.lineWidth=2;x.stroke()});
 lvl.en.forEach(function(e){if(e.dead)return;x.fillStyle='#9B5DE5';x.beginPath();x.ellipse(e.x,e.y-12,15,13,0,Math.PI,0);x.fillRect(e.x-15,e.y-12,30,12);x.fill();x.fillStyle='#fff';x.fillRect(e.x-8,e.y-17,5,6);x.fillRect(e.x+3,e.y-17,5,6);x.fillStyle='#111';x.fillRect(e.x-7+(e.vx>0?2:0),e.y-15,2,3);x.fillRect(e.x+4+(e.vx>0?2:0),e.y-15,2,3)});
 var fx=lvl.end-3*T;x.fillStyle='#ddd';x.fillRect(fx,5*T,5,6*T);x.fillStyle='#E63946';x.beginPath();x.moveTo(fx+5,5*T);x.lineTo(fx+45,5*T+14);x.lineTo(fx+5,5*T+28);x.fill();
 if(!(P.inv>0&&P.inv%8<4)){var bx=P.x-12,by=P.y-30;x.fillStyle=COL;x.beginPath();if(x.roundRect)x.roundRect(bx,by,24,30,7);else x.rect(bx,by,24,30);x.fill();x.fillStyle='#E63946';x.fillRect(bx-1,by,26,7);var blink=(Date.now()%3000)<120;x.fillStyle='#fff';x.fillRect(bx+(P.face>0?12:4),by+10,7,blink?2:7);if(!blink){x.fillStyle='#111';x.fillRect(bx+(P.face>0?16:5),by+12,3,4)}if(!P.on&&!P.dj){x.fillStyle='rgba(255,255,255,.5)';x.beginPath();x.arc(P.x,P.y+4,10,0,Math.PI);x.fill()}x.fillStyle='#22263f';x.fillRect(bx+2,by+26,8,5);x.fillRect(bx+14,by+26,8,5)}
 parts.forEach(function(q){x.globalAlpha=q.l/30;x.fillStyle=q.c;x.fillRect(q.x-3,q.y-3,6,6)});x.globalAlpha=1;x.restore();
 if(msg){x.fillStyle='rgba(0,0,0,.45)';x.fillRect(0,H/2-40,W,70);x.fillStyle='#fff';x.font='bold 30px system-ui';x.textAlign='center';x.fillText(msg,W/2,H/2+8)}}
function loop(){if(run)step();draw();requestAnimationFrame(loop)}
document.addEventListener('keydown',function(e){var k=e.key.length==1?e.key.toLowerCase():e.key;keys[k]=1;if(/^Arrow| $/.test(e.key))e.preventDefault();if(!run&&!won){lives=3;coins=0;stage=1;hud();start()}});document.addEventListener('keyup',function(e){var k=e.key.length==1?e.key.toLowerCase():e.key;keys[k]=0});
document.querySelectorAll('[data-k]').forEach(function(b){var k=b.dataset.k;b.addEventListener('pointerdown',function(e){e.preventDefault();tap[k]=1;if(!run&&!won){lives=3;coins=0;stage=1;hud();start()}});['pointerup','pointerleave'].forEach(function(ev){b.addEventListener(ev,function(){tap[k]=0})})});
c.addEventListener('pointerdown',function(){if(!run&&!won){lives=3;coins=0;stage=1;hud();start()}});
lvl=gen();P={x:80,y:11*32,vx:0,vy:0,w:24,h:30,on:true,face:1,inv:0};msg=L.start;hud();loop();`);
  if(kind==='racing')return sh(`<div class="bar"><span>${K?'거리':'Distance'} <b id="d">0</b>m</span><span>🪙 <b id="co">0</b></span><span>${L.best} <b id="b">0</b>m</span></div><canvas id="c" width="420" height="600"></canvas><div class="pad"><button data-k="l">◀</button><button data-k="n" style="background:#F77F00;width:110px">🔥 ${K?'니트로':'Nitro'}</button><button data-k="r">▶</button></div><div class="hint">${K?'←→ 또는 A/D 핸들 · 다른 차를 피하고 코인을 모으세요 · 코인으로 니트로가 차면 ↑/N/스페이스로 부스트!':'←→ or A/D to steer · Dodge cars, grab coins · Coins fill nitro: ↑/N/Space to boost!'}</div>`,
  'canvas{width:min(420px,90vw);height:auto}.pad{display:flex;gap:10px}.pad button{width:90px;height:46px;touch-action:none}',
  `var c=document.getElementById('c'),x=c.getContext('2d'),W=c.width,H=c.height,keys={},tap={},R=60,RW=W-120,P,cars,coins,dist,spd,off,run=false,nitro=0,boost=0,trees=[],best=loadBest('racing'),co=0,parts=[],CC=['#E63946','#4361EE','#FFD23F','#F77F00','#9B5DE5','#FFFFFF'];
function lane(i){return R+RW*(i+.5)/3}
function start(){nitro=0;boost=0;P={x:W/2,y:H-110,vx:0,tilt:0};cars=[];coins=[];dist=0;spd=6;off=0;co=0;run=true;parts=[]}
function car(cx,cy,col,me,tilt){x.save();x.translate(cx,cy);x.rotate(tilt||0);x.fillStyle='rgba(0,0,0,.3)';x.fillRect(-21,-34,46,74);x.fillStyle='#111';[[-24,-24],[18,-24],[-24,14],[18,14]].forEach(function(w){x.fillRect(w[0],w[1],7,16)});
 x.fillStyle=col;x.beginPath();if(x.roundRect)x.roundRect(-20,-38,40,76,10);else x.rect(-20,-38,40,76);x.fill();x.fillStyle='rgba(255,255,255,.25)';x.fillRect(-14,-34,6,68);
 x.fillStyle='#1d2b3a';x.beginPath();if(x.roundRect)x.roundRect(-15,me?-18:-8,30,16,4);else x.rect(-15,-18,30,16);x.fill();x.beginPath();if(x.roundRect)x.roundRect(-15,me?8:-28,30,12,4);else x.rect(-15,8,30,12);x.fill();
 x.fillStyle=me?'#FFF7B0':'#ff4d4d';x.fillRect(-16,me?-38:34,8,4);x.fillRect(8,me?-38:34,8,4);x.restore()}
function step(){var l=keys.ArrowLeft||keys.a||tap.l,r=keys.ArrowRight||keys.d||tap.r;P.vx+=((r?1:0)-(l?1:0))*1.1;P.vx*=.85;P.x+=P.vx;P.tilt=P.vx*.03;P.x=Math.max(R+22,Math.min(R+RW-22,P.x));
 if((keys.ArrowUp||keys.n||keys[' ']||tap.n)&&nitro>=100&&boost<=0){boost=180;nitro=0;sfx('win')}if(boost>0)boost--;spd=Math.min(16,6+dist/600)+(boost>0?7:0);off=(off+spd)%80;dist+=spd/10;
 if(Math.random()<.018+dist/40000&&!cars.some(function(k){return k.y<120})){var ln=Math.floor(Math.random()*3);cars.push({x:lane(ln),y:-60,v:2+Math.random()*2.5,col:CC[Math.floor(Math.random()*CC.length)]})}
 if(Math.random()<.02)coins.push({x:lane(Math.floor(Math.random()*3)),y:-20});
 cars.forEach(function(k){k.y+=spd-k.v});cars=cars.filter(function(k){return k.y<H+80});coins.forEach(function(o){o.y+=spd});coins=coins.filter(function(o){return o.y<H+20&&!o.got});
 coins.forEach(function(o){if(Math.abs(o.x-P.x)<28&&Math.abs(o.y-P.y)<40){o.got=1;co++;sfx('coin');nitro=Math.min(100,nitro+20);for(var i=0;i<10;i++)parts.push({x:o.x,y:o.y,vx:(Math.random()-.5)*5,vy:(Math.random()-.5)*5,l:20,c:'#FFD23F'})}});
 if(cars.some(function(k){return Math.abs(k.x-P.x)<38&&Math.abs(k.y-P.y)<70})){run=false;sfx('boom');best=saveBest('racing',Math.floor(dist));for(var i=0;i<30;i++)parts.push({x:P.x,y:P.y,vx:(Math.random()-.5)*8,vy:(Math.random()-.5)*8,l:40,c:i%2?'#F77F00':'#555'})}
 document.getElementById('d').textContent=Math.floor(dist);document.getElementById('co').textContent=co;document.getElementById('b').textContent=best}
function draw(){var dusk=Math.min(1,dist/2500);x.fillStyle='rgb('+Math.round(62-30*dusk)+','+Math.round(142-70*dusk)+','+Math.round(65-15*dusk)+')';x.fillRect(0,0,W,H);
 if(!trees.length)for(var i=0;i<14;i++)trees.push({s:i%2,y:i*48,k:Math.random()});trees.forEach(function(t){t.y+=spd*.98;if(t.y>H+40){t.y-=14*48;t.k=Math.random()}var tx=t.s?W-30:30;if(t.k<.5){x.fillStyle='rgba(0,0,0,.25)';x.beginPath();x.ellipse(tx+6,t.y+10,16,8,0,0,7);x.fill();x.fillStyle='#5b3a1e';x.fillRect(tx-3,t.y,6,14);x.fillStyle=t.k<.25?'#2d6a2f':'#3f8f3a';x.beginPath();x.arc(tx,t.y-4,16,0,7);x.fill();x.fillStyle='rgba(255,255,255,.12)';x.beginPath();x.arc(tx-5,t.y-9,6,0,7);x.fill()}else{x.fillStyle='#d9d4c0';x.fillRect(tx-10,t.y,20,12);x.fillStyle='#bfb8a0';x.fillRect(tx-10,t.y+10,20,3)}});
 x.fillStyle='#3b3f48';x.fillRect(R,0,RW,H);x.fillStyle='#fff';x.fillRect(R-6,0,6,H);x.fillRect(R+RW,0,6,H);x.fillStyle='#E63946';for(var i=-1;i<16;i++){x.fillRect(R-6,i*40+off%40,6,20);x.fillRect(R+RW,i*40+off%40,6,20)}
 x.fillStyle='rgba(255,255,255,.8)';for(var ln=1;ln<3;ln++)for(var i=-1;i<9;i++)x.fillRect(R+RW*ln/3-3,i*80+off,6,40);
 coins.forEach(function(o){x.fillStyle='#FFD23F';x.beginPath();x.arc(o.x,o.y,11,0,7);x.fill();x.strokeStyle='#C99A00';x.lineWidth=3;x.stroke();x.fillStyle='#C99A00';x.font='bold 12px system-ui';x.textAlign='center';x.fillText('$',o.x,o.y+4)});
 cars.forEach(function(k){car(k.x,k.y,k.col,false,0)});if(run||parts.length)car(P.x,P.y,COL,true,P.tilt);
 parts.forEach(function(q){q.x+=q.vx;q.y+=q.vy;q.l--;x.globalAlpha=q.l/40;x.fillStyle=q.c;x.fillRect(q.x-4,q.y-4,8,8)});x.globalAlpha=1;parts=parts.filter(function(q){return q.l>0});
 if(boost>0){x.strokeStyle='rgba(255,255,255,.35)';x.lineWidth=2;for(var i=0;i<14;i++){var lx=Math.random()*W,ly=Math.random()*H;x.beginPath();x.moveTo(lx,ly);x.lineTo(lx,ly+40);x.stroke()}x.fillStyle='rgba(255,140,0,.9)';for(var i=0;i<3;i++){x.beginPath();x.moveTo(P.x-10+i*10,P.y+38);x.lineTo(P.x-6+i*10+(Math.random()-.5)*4,P.y+58+Math.random()*16);x.lineTo(P.x-2+i*10,P.y+38);x.fill()}}
 if(dusk>.3){var gl=x.createRadialGradient(P.x,P.y-120,10,P.x,P.y-120,140);gl.addColorStop(0,'rgba(255,250,200,'+(.25*dusk)+')');gl.addColorStop(1,'rgba(255,250,200,0)');x.fillStyle=gl;x.fillRect(0,0,W,H);x.fillStyle='rgba(10,10,40,'+(.35*dusk)+')';x.fillRect(0,0,W,H)}
 x.fillStyle='rgba(0,0,0,.5)';x.fillRect(10,H-34,104,24);x.fillStyle=nitro>=100?(Math.floor(Date.now()/150)%2?'#FFD23F':'#F77F00'):'#F77F00';x.fillRect(14,H-30,96*nitro/100,16);x.fillStyle='#fff';x.font='bold 11px system-ui';x.textAlign='center';x.fillText('NITRO',62,H-18);
 x.fillStyle='rgba(0,0,0,.5)';x.fillRect(W-110,H-34,100,24);x.fillStyle='#fff';x.font='bold 14px system-ui';x.textAlign='center';x.fillText(Math.round(spd*14)+' km/h',W-60,H-17);
 if(!run){x.fillStyle='rgba(0,0,0,.5)';x.fillRect(0,H/2-50,W,90);x.fillStyle='#fff';x.font='bold 24px system-ui';x.fillText(dist>0?L.over:L.start,W/2,H/2)}}
function loop(){if(run)step();draw();requestAnimationFrame(loop)}
function go(){if(!run)start()}
document.addEventListener('keydown',function(e){var k=e.key.length==1?e.key.toLowerCase():e.key;keys[k]=1;if(/^Arrow| $/.test(e.key))e.preventDefault();go()});document.addEventListener('keyup',function(e){var k=e.key.length==1?e.key.toLowerCase():e.key;keys[k]=0});
document.querySelectorAll('[data-k]').forEach(function(b){var k=b.dataset.k;b.addEventListener('pointerdown',function(e){e.preventDefault();tap[k]=1;go()});['pointerup','pointerleave'].forEach(function(ev){b.addEventListener(ev,function(){tap[k]=0})})});
c.addEventListener('pointerdown',function(e){go();var r=c.getBoundingClientRect();var px=(e.clientX-r.left)/r.width*W;tap.l=px<P.x;tap.r=px>P.x});c.addEventListener('pointerup',function(){tap.l=tap.r=0});
P={x:W/2,y:H-110,vx:0,tilt:0};cars=[];coins=[];dist=0;spd=6;off=0;loop();`);
  if(kind==='fighter')return sh(`<div class="bar"><span>${K?'라운드':'Round'} <b id="rd">1</b></span><span>${K?'승':'Wins'} <b id="w">0</b> : <b id="l">0</b></span><span>⏱ <b id="tm">60</b></span></div><canvas id="c" width="720" height="380"></canvas><div class="pad"><div><button data-k="a">◀</button><button data-k="w">▲</button><button data-k="d">▶</button></div><div><button data-k="j">${K?'펀치':'Punch'}</button><button data-k="k">${K?'킥':'Kick'}</button><button data-k="l">${K?'막기':'Block'}</button><button data-k="u" style="background:#FFD23F">${K?'필살기':'Special'}</button></div></div><div class="hint">${K?'이동 A/D · 점프 W · 펀치 J · 킥 K · 막기 L · 게이지가 차면 U로 필살기!':'Move A/D · Jump W · Punch J · Kick K · Block L · Special U when the gauge is full!'}</div>`,
  'canvas{width:min(720px,94vw);height:auto;background:linear-gradient(#1b1f3b,#2a2350 60%,#3a2a3a)}.pad{display:flex;gap:18px;flex-wrap:wrap;justify-content:center}.pad div{display:flex;gap:6px}.pad button{min-width:58px;height:42px;padding:0 10px;touch-action:none}',
  `var c=document.getElementById('c'),x=c.getContext('2d'),W=c.width,H=c.height,G=320,keys={},tap={},P,Q,round=1,wins=0,loss=0,timer=60,tick=0,state='intro',msg='',msgT=0,shake=0,sparks=[],waves=[],crowd=[];
var ENEMY='#E63946';
function fighter(px,col,face){return {x:px,y:G,vx:0,vy:0,face:face,hp:100,col:col,atk:null,at:0,cd:0,block:false,hurt:0,ko:false,combo:0,walk:0,sp:0}}
function reset(){var ps=P?P.sp:0,qs=Q?Q.sp:0;P=fighter(200,COL,1);Q=fighter(W-200,ENEMY,-1);P.sp=Math.min(50,ps);Q.sp=Math.min(50,qs);waves=[];timer=60;tick=0;sparks=[];state='intro';msg=(L.level?'':'')+(${K?"'라운드 '":"'ROUND '"})+round;msgT=90}
function hud(){document.getElementById('rd').textContent=round;document.getElementById('w').textContent=wins;document.getElementById('l').textContent=loss;document.getElementById('tm').textContent=Math.ceil(timer)}
function special(f){if(f.atk||f.ko||f.hurt>0)return;f.sp=0;f.atk='special';f.at=0;f.cd=40;sfx('win');setTimeout(function(){waves.push({x:f.x+f.face*40,y:f.y-80,vx:f.face*9,o:f,l:90})},250)}
function startAtk(f,kind){if(f.cd>0||f.atk||f.hurt>0||f.ko)return;f.atk=kind;f.at=0;f.cd=kind=='kick'?34:22}
function input(){var l=keys.a||keys.ArrowLeft||tap.a,r=keys.d||keys.ArrowRight||tap.d;P.block=!!(keys.l||keys.c||tap.l)&&P.y>=G;
 if(!P.block&&!P.hurt){P.vx=(r?4:0)-(l?4:0);if((keys.w||keys.ArrowUp||tap.w)&&P.y>=G)P.vy=-11}else P.vx*=.7;
 if(keys.j||keys.z||tap.j){startAtk(P,'punch');keys.j=keys.z=tap.j=0}if(keys.k||keys.x||tap.k){startAtk(P,'kick');keys.k=keys.x=tap.k=0}if((keys.u||keys.v||tap.u)&&P.sp>=100){special(P);keys.u=keys.v=tap.u=0}}
function ai(){var d=P.x-Q.x,ad=Math.abs(d);Q.face=d>0?1:-1;if(Q.hurt>0||Q.ko)return;
 var lvl=Math.min(1,.45+round*.12);if(P.atk&&P.at==1&&ad<130)Q.block=Math.random()<.3*lvl;else if(!P.atk)Q.block=false;
 if(Q.block){Q.vx=0;return}
 if(ad>110){Q.vx=Q.face*(2.6+round*.3)}else if(ad<60){Q.vx=-Q.face*2}else Q.vx=0;
 if(Q.sp>=100&&ad>140&&Math.random()<.03)special(Q);else if(ad<120&&Math.random()<.05*lvl)startAtk(Q,Math.random()<.4?'kick':'punch');if(Math.random()<.004&&Q.y>=G)Q.vy=-10}
function phys(f,o){f.x+=f.vx;f.y+=f.vy;f.vy+=.6;if(f.y>G){f.y=G;f.vy=0}f.x=Math.max(40,Math.min(W-40,f.x));if(f.cd>0)f.cd--;if(f.hurt>0)f.hurt--;if(Math.abs(f.vx)>.5&&f.y>=G)f.walk+=.25;
 if(!o.ko&&!f.ko&&f.hurt==0)f.face=o.x>f.x?1:-1;
 if(f.atk){f.at++;if(f.atk=='special'){if(f.at>=30)f.atk=null}else{var dur=f.atk=='kick'?22:14,hitF=f.atk=='kick'?9:6,reach=f.atk=='kick'?88:74,dmg=f.atk=='kick'?11:7;
  if(f.at==hitF){var dx=(o.x-f.x)*f.face;if(dx>0&&dx<reach&&Math.abs(o.y-f.y)<70){if(o.block&&o.face==-f.face){spark(o.x-o.face*18,o.y-60,'#9fd8ff',6);sfx('block');o.vx=f.face*3;o.hp-=1}else{o.hp-=dmg;o.hurt=16;sfx('hit');f.sp=Math.min(100,f.sp+14);o.sp=Math.min(100,o.sp+8);o.vx=f.face*(f.atk=='kick'?7:4);o.vy=f.atk=='kick'?-4:0;f.combo++;shake=f.atk=='kick'?8:5;spark(o.x-o.face*14,o.y-(f.atk=='kick'?45:70),'#FFD23F',14)}}}
  if(f.at>=dur)f.atk=null}}
 if(f.hurt==0&&!f.atk&&f.combo&&f.cd==0)f.combo=0}
function spark(px,py,col,n){for(var i=0;i<n;i++){var a=Math.random()*7,v=2+Math.random()*4;sparks.push({x:px,y:py,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:22,c:col})}}
function limb(x1,y1,x2,y2,w,col){x.strokeStyle=col;x.lineWidth=w;x.lineCap='round';x.beginPath();x.moveTo(x1,y1);x.lineTo(x2,y2);x.stroke()}
function drawF(f){var s=f.face,bx=f.x,by=f.y,sw=Math.sin(f.walk)*14,hurt=f.hurt>0,col=hurt?'#fff':f.col,dark='#22263f';
 x.fillStyle='rgba(0,0,0,.35)';x.beginPath();x.ellipse(bx,G+6,34*(1-(G-by)/300),8,0,0,7);x.fill();
 var hipY=by-62,shY=by-118,lean=f.atk=='punch'?8*s:f.atk=='kick'?-6*s:hurt?-10*s:0;
 var kickOut=f.atk=='kick'&&f.at>4&&f.at<16;
 limb(bx+lean*.3,hipY,bx-10*s+(kickOut?-6*s:sw),by,13,dark);
 if(kickOut)limb(bx+lean*.3,hipY,bx+70*s,hipY-14,14,dark);else limb(bx+lean*.3,hipY,bx+10*s-sw,by,13,dark);
 x.fillStyle=col;x.beginPath();if(x.roundRect)x.roundRect(bx-20+lean,shY,40,62,12);else x.rect(bx-20+lean,shY,40,62);x.fill();
 x.fillStyle='rgba(255,255,255,.18)';x.fillRect(bx-14+lean,shY+6,8,44);
 x.fillStyle='#111';x.fillRect(bx-21+lean,hipY-8,42,8);
 var punchOut=(f.atk=='punch'&&f.at>2&&f.at<11)||f.atk=='special',hx=bx+lean;if(f.atk=='special'){x.fillStyle='rgba(255,210,63,'+(.25+.2*Math.sin(f.at))+')';x.beginPath();x.arc(bx,by-70,60,0,7);x.fill()}
 if(f.block){limb(hx+8*s,shY+14,hx+30*s,shY+4,11,col);limb(hx+30*s,shY+4,hx+30*s,shY-20,10,col);x.fillStyle='#F2C9A0';x.beginPath();x.arc(hx+30*s,shY-24,9,0,7);x.fill()}
 else{var fx=punchOut?hx+78*s:hx+26*s,fy=punchOut?shY+12:shY+30;limb(hx+10*s,shY+12,fx,fy,11,col);x.fillStyle=f.col==COL?'#FFD23F':'#fff';x.beginPath();x.arc(fx,fy,10,0,7);x.fill();
  limb(hx-10*s,shY+12,hx-4*s,shY+40,10,shadeC(col));x.fillStyle='#F2C9A0';x.beginPath();x.arc(hx-4*s,shY+44,8,0,7);x.fill()}
 x.fillStyle='#F2C9A0';x.beginPath();x.arc(hx+3*s,shY-20,19,0,7);x.fill();x.fillStyle=col;x.fillRect(hx-17+3*s,shY-34,40,8);
 x.fillStyle='#111';x.beginPath();x.arc(hx+10*s,shY-22,hurt?1.5:3,0,7);x.fill();if(f.ko){x.font='bold 14px system-ui';x.fillText('✕',hx+6*s,shY-18)}}
function shadeC(c){return c}
function bars(){function b(f,px,dir,name){x.fillStyle='#0008';x.fillRect(px,18,260,18);x.fillStyle=f.hp>30?f.col:'#E63946';var w=260*Math.max(0,f.hp)/100;x.fillRect(dir>0?px:px+260-w,18,w,18);x.strokeStyle='#fff8';x.strokeRect(px,18,260,18);x.fillStyle='#fff';x.font='bold 13px system-ui';x.textAlign=dir>0?'left':'right';x.fillText(name,dir>0?px:px+260,52);x.fillStyle='#0008';x.fillRect(px,40,260,6);x.fillStyle=f.sp>=100?(Math.floor(Date.now()/150)%2?'#FFD23F':'#fff'):'#FFD23F';var sw=260*f.sp/100;x.fillRect(dir>0?px:px+260-sw,40,sw,6);if(f.combo>1){x.fillStyle='#FFD23F';x.fillText(f.combo+' HIT',dir>0?px:px+260,70)}}
 b(P,20,1,${K?"'나 '":"'YOU '"}+E);b(Q,W-280,-1,${K?"'상대 '":"'RIVAL '"}+'👊');x.textAlign='center';x.fillStyle='#fff';x.font='bold 22px system-ui';x.fillText(Math.ceil(timer),W/2,36)}
function draw(){x.save();if(shake>0){x.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);shake*=.85;if(shake<.5)shake=0}x.clearRect(-20,-20,W+40,H+40);
 x.fillStyle='rgba(255,255,255,.04)';for(var i=0;i<12;i++)x.fillRect(i*64,G+8,32,H-G);x.fillStyle='#4b3a55';x.fillRect(0,G+6,W,3);
 for(var i=0;i<4;i++){var lx=90+i*180;var gr=x.createRadialGradient(lx,0,0,lx,0,160);gr.addColorStop(0,'rgba(255,240,200,.25)');gr.addColorStop(1,'rgba(255,240,200,0)');x.fillStyle=gr;x.beginPath();x.moveTo(lx-20,0);x.lineTo(lx-120,G);x.lineTo(lx+120,G);x.lineTo(lx+20,0);x.fill()}
 if(!crowd.length)for(var i=0;i<36;i++)crowd.push({x:i*21+5,s:.7+Math.random()*.5,p:Math.random()*7,c:['#3a3560','#4a3f6b','#2f2b4f'][i%3]});crowd.forEach(function(m){var cy=G-150+Math.sin(tick/8+m.p)*3*(state=='ko'?3:1);x.fillStyle=m.c;x.beginPath();x.arc(m.x,cy,9*m.s,0,7);x.fill();x.fillRect(m.x-10*m.s,cy+8*m.s,20*m.s,40)});x.fillStyle='#2a2240';x.fillRect(0,G-110,W,10);
 drawF(Q);drawF(P);waves.forEach(function(w){var g2=x.createRadialGradient(w.x,w.y,2,w.x,w.y,34);g2.addColorStop(0,'#fff');g2.addColorStop(.4,w.o.col);g2.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g2;x.beginPath();x.arc(w.x,w.y,34,0,7);x.fill()});sparks.forEach(function(p){x.globalAlpha=p.l/22;x.fillStyle=p.c;x.fillRect(p.x-3,p.y-3,6,6)});x.globalAlpha=1;bars();
 if(msgT>0){x.fillStyle='rgba(0,0,0,.35)';x.fillRect(0,H/2-50,W,80);x.fillStyle='#fff';x.font='bold 44px system-ui';x.textAlign='center';x.fillText(msg,W/2,H/2+5)}x.restore()}
function loop(){tick++;if(state=='intro'){if(--msgT<=0)state='fight'}else if(state=='fight'){input();ai();phys(P,Q);phys(Q,P);timer-=1/60;waves.forEach(function(w){w.x+=w.vx;w.l--;var t=w.o==P?Q:P;if(!w.hit&&Math.abs(t.x-w.x)<40&&Math.abs((t.y-70)-w.y)<60){w.hit=1;w.l=0;if(t.block&&t.face==-w.o.face){t.hp-=6;sfx('block');spark(w.x,w.y,'#9fd8ff',14)}else{t.hp-=24;t.hurt=30;t.vx=w.o.face*10;t.vy=-6;shake=16;sfx('boom');spark(w.x,w.y,'#FFD23F',30)}}});waves=waves.filter(function(w){return w.l>0&&w.x>-50&&w.x<W+50});
  if(P.hp<=0||Q.hp<=0||timer<=0){var pw=P.hp>Q.hp;if(pw)wins++;else loss++;(pw?Q:P).ko=true;sfx(pw?'win':'over');state='ko';msg=timer<=0?(${K?"'시간 종료!'":"'TIME!'"}):'K.O.!';msgT=120;shake=12}}
 else if(state=='ko'){phys(P,Q);phys(Q,P);if(--msgT<=0){if(wins==2||loss==2){state='end';msg=wins==2?(${K?"'승리! 🏆 탭해서 다시'":"'YOU WIN! 🏆 Tap to replay'"}):(${K?"'패배… 탭해서 다시'":"'YOU LOSE… Tap to retry'"});msgT=1e9}else{round++;reset()}}}
 sparks.forEach(function(p){p.x+=p.vx;p.y+=p.vy;p.vy+=.2;p.l--});sparks=sparks.filter(function(p){return p.l>0});hud();draw();requestAnimationFrame(loop)}
function restart(){round=1;wins=0;loss=0;reset()}
document.addEventListener('keydown',function(e){var k=e.key.length==1?e.key.toLowerCase():e.key;keys[k]=1;if(/^Arrow| $/.test(e.key))e.preventDefault();if(state=='end')restart()});document.addEventListener('keyup',function(e){var k=e.key.length==1?e.key.toLowerCase():e.key;if(!/^[jkuzxv]$/.test(k))keys[k]=0});
document.querySelectorAll('[data-k]').forEach(function(b){var k=b.dataset.k;b.addEventListener('pointerdown',function(e){e.preventDefault();tap[k]=1;if(state=='end')restart()});['pointerup','pointerleave'].forEach(function(ev){b.addEventListener(ev,function(){if(k!='j'&&k!='k')tap[k]=0})})});
c.addEventListener('pointerdown',function(){if(state=='end')restart()});
reset();loop();`);
  if(kind==='battle')return sh(`<div class="bar"><span>${L.score}: <b id="s">0</b></span><span>${L.level}: <b id="lv">1</b></span><span>${L.best}: <b id="b">0</b></span></div><canvas id="c" width="480" height="480"></canvas><div class="hint">${K?'이동: WASD/방향키 또는 화면 드래그 · 자동 조준 사격 · 하트=회복 · R 연사 · S 확산탄 · P 관통탄 · 3레벨마다 보스!':'Move: WASD/arrows or drag · Auto-aim · Hearts heal · R rapid · S spread · P pierce · Boss every 3 levels!'}</div>`,
  'canvas{width:min(480px,92vw);height:auto;cursor:crosshair}',
  `var c=document.getElementById('c'),x=c.getContext('2d'),W=c.width,H=c.height,keys={},P,en,bul,eb,parts,hearts,sc,lvl,best=loadBest('battle'),run=false,t0,last,shotT,drag=null;
var FOES=E==='✨'?['👾','👹','👻','🧟']:SET.slice(4,8);if(E==='✨')E='🦸';
var guns=[],msgB=0;function reset(){guns=[];msgB=0;P={x:W/2,y:H/2,hp:100,inv:0,aim:0,pw:null,pwT:0};en=[];bul=[];eb=[];parts=[];hearts=[];sc=0;lvl=1;shotT=0;upd()}
function upd(){document.getElementById('s').textContent=sc;document.getElementById('lv').textContent=lvl;document.getElementById('b').textContent=best}
function spawn(){var s=Math.floor(Math.random()*4),ex=s==0?-20:s==1?W+20:Math.random()*W,ey=s==2?-20:s==3?H+20:Math.random()*H;if(s<2)ey=Math.random()*H;var boss=lvl%5==0&&Math.random()<.15;en.push({x:ex,y:ey,hp:boss?12:1+Math.floor(lvl/3),max:boss?12:1+Math.floor(lvl/3),sp:(boss?.7:1+Math.random()*.6)+lvl*.06,e:FOES[Math.floor(Math.random()*FOES.length)],r:boss?26:15,boss:boss,cd:60+Math.random()*80})}
function boom(px,py,col,n){for(var i=0;i<n;i++){var a=Math.random()*7,v=1+Math.random()*3;parts.push({x:px,y:py,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:30,c:col})}}
function step(){var dx=(keys.ArrowRight||keys.d?1:0)-(keys.ArrowLeft||keys.a?1:0),dy=(keys.ArrowDown||keys.s?1:0)-(keys.ArrowUp||keys.w?1:0);
 if(drag){dx=drag.tx-P.x;dy=drag.ty-P.y;var dd=Math.hypot(dx,dy);if(dd<6){dx=dy=0}else{dx/=dd;dy/=dd}}else{var m=Math.hypot(dx,dy)||1;dx/=m;dy/=m}
 P.x=Math.max(16,Math.min(W-16,P.x+dx*3.4));P.y=Math.max(16,Math.min(H-16,P.y+dy*3.4));if(P.inv>0)P.inv--;
 if(Math.random()<.02+lvl*.006&&en.length<8+lvl*2)spawn();
 if(--shotT<=0&&en.length){var tg=null,bd=1e9;en.forEach(function(e){var d=Math.hypot(e.x-P.x,e.y-P.y);if(d<bd){bd=d;tg=e}});var a=Math.atan2(tg.y-P.y,tg.x-P.x);P.aim=a;var spr=P.pw=='spread'?[-.3,-.15,0,.15,.3]:lvl>=4?[-.18,0,.18]:[0];spr.forEach(function(o){bul.push({x:P.x+Math.cos(a)*18,y:P.y+Math.sin(a)*18,vx:Math.cos(a+o)*9,vy:Math.sin(a+o)*9,pierce:P.pw=='pierce'})});sfx('shoot');shotT=Math.max(5,16-lvl)*(P.pw=='rapid'?.45:1)}
 if(P.pwT>0&&--P.pwT==0)P.pw=null;
 if(lvl%3==0&&!P['boss'+lvl]){P['boss'+lvl]=1;en.push({x:W/2,y:-40,hp:25+lvl*4,max:25+lvl*4,sp:.8,r:34,boss:true,big:true,cd:60,e:''});msgB=90;sfx('over')}
 bul.forEach(function(b){b.x+=b.vx;b.y+=b.vy});bul=bul.filter(function(b){return b.x>-10&&b.x<W+10&&b.y>-10&&b.y<H+10&&!b.dead});
 en.forEach(function(e){var a=Math.atan2(P.y-e.y,P.x-e.x);e.x+=Math.cos(a)*e.sp;e.y+=Math.sin(a)*e.sp;
  if(e.boss&&--e.cd<=0){e.cd=70;for(var i=0;i<8;i++){var q=i*Math.PI/4;eb.push({x:e.x,y:e.y,vx:Math.cos(q)*3,vy:Math.sin(q)*3})}}
  bul.forEach(function(b){if(!b.dead&&!(b.hitE&&b.hitE.indexOf(e)>=0)&&Math.hypot(b.x-e.x,b.y-e.y)<e.r){if(b.pierce){b.hitE=(b.hitE||[]).concat([e])}else b.dead=1;e.hp--;boom(b.x,b.y,'#fff',3);if(e.hp<=0){e.dead=1;sc+=e.boss?50:10;sfx(e.boss?'win':'boom');boom(e.x,e.y,COL,18);if(Math.random()<.08)hearts.push({x:e.x,y:e.y,l:400});else if(Math.random()<(e.boss?1:.07))guns.push({x:e.x,y:e.y,l:500,t:['rapid','spread','pierce'][Math.floor(Math.random()*3)]});if(sc>=lvl*120){lvl++;sfx('win');boom(P.x,P.y,'#FFD23F',30)}upd()}}});
  if(!e.dead&&P.inv<=0&&Math.hypot(e.x-P.x,e.y-P.y)<e.r+12){P.hp-=e.boss?25:12;P.inv=40;sfx('hit');boom(P.x,P.y,'#E63946',12)}});
 en=en.filter(function(e){return !e.dead});
 eb.forEach(function(b){b.x+=b.vx;b.y+=b.vy;if(P.inv<=0&&Math.hypot(b.x-P.x,b.y-P.y)<12){b.dead=1;P.hp-=10;P.inv=30}});eb=eb.filter(function(b){return !b.dead&&b.x>-10&&b.x<W+10&&b.y>-10&&b.y<H+10});
 guns.forEach(function(g){g.l--;if(Math.hypot(g.x-P.x,g.y-P.y)<22){g.l=0;P.pw=g.t;P.pwT=600;sfx('win');boom(g.x,g.y,'#FFD23F',18)}});guns=guns.filter(function(g){return g.l>0});
 hearts.forEach(function(hh){hh.l--;if(Math.hypot(hh.x-P.x,hh.y-P.y)<20){hh.l=0;P.hp=Math.min(100,P.hp+25);boom(hh.x,hh.y,'#FF6FA5',14)}});hearts=hearts.filter(function(hh){return hh.l>0});
 parts.forEach(function(p){p.x+=p.vx;p.y+=p.vy;p.vx*=.94;p.vy*=.94;p.l--});parts=parts.filter(function(p){return p.l>0});
 if(P.hp<=0){run=false;sfx('over');best=saveBest('battle',sc);upd()}}
function draw(){x.clearRect(0,0,W,H);x.strokeStyle='rgba(255,255,255,.05)';for(var i=0;i<W;i+=32){x.beginPath();x.moveTo(i,0);x.lineTo(i,H);x.stroke();x.beginPath();x.moveTo(0,i);x.lineTo(W,i);x.stroke()}
 x.textAlign='center';x.textBaseline='middle';hearts.forEach(function(hh){x.globalAlpha=hh.l<80?(hh.l%10<5?.3:1):1;x.fillStyle='#FF4D6D';x.beginPath();x.moveTo(hh.x,hh.y+8);x.bezierCurveTo(hh.x-14,hh.y-2,hh.x-8,hh.y-14,hh.x,hh.y-5);x.bezierCurveTo(hh.x+8,hh.y-14,hh.x+14,hh.y-2,hh.x,hh.y+8);x.fill();x.globalAlpha=1});
 var GC={rapid:['#FFD23F','R'],spread:['#4CC9F0','S'],pierce:['#9B5DE5','P']};guns.forEach(function(g){x.globalAlpha=g.l<80?(g.l%10<5?.3:1):1;x.fillStyle=GC[g.t][0];x.beginPath();x.arc(g.x,g.y,11+Math.sin(Date.now()/150)*2,0,7);x.fill();x.fillStyle='#111';x.font='bold 12px system-ui';x.fillText(GC[g.t][1],g.x,g.y+1);x.globalAlpha=1});
 bul.forEach(function(b){x.strokeStyle=b.pierce?'#C8A2FF':COL;x.lineWidth=4;x.lineCap='round';x.beginPath();x.moveTo(b.x,b.y);x.lineTo(b.x-b.vx*1.3,b.y-b.vy*1.3);x.stroke()});x.fillStyle='#FF5D73';eb.forEach(function(b){x.beginPath();x.arc(b.x,b.y,5,0,7);x.fill()});
 en.forEach(function(e){var t=Date.now()/180+e.x,sq=1+Math.sin(t)*.08,ec=e.boss?'#E63946':['#9B5DE5','#3FA34D','#F77F00','#4361EE'][Math.floor(e.max)%4];x.save();x.translate(e.x,e.y);x.scale(1/sq,sq);x.fillStyle='rgba(0,0,0,.3)';x.beginPath();x.ellipse(2,e.r*.8,e.r*.9,e.r*.3,0,0,7);x.fill();x.fillStyle=ec;x.beginPath();x.arc(0,0,e.r,Math.PI,0);x.lineTo(e.r,e.r*.6);for(var k=3;k>=0;k--)x.lineTo(-e.r+k*e.r*.5+e.r*.25,e.r*(k%2?.6:.9)-e.r*.15);x.lineTo(-e.r,e.r*.6);x.fill();if(e.boss){x.fillStyle='#FFD23F';x.beginPath();x.moveTo(-e.r*.7,-e.r*.6);x.lineTo(-e.r*.9,-e.r*1.3);x.lineTo(-e.r*.3,-e.r*.85);x.fill();x.beginPath();x.moveTo(e.r*.7,-e.r*.6);x.lineTo(e.r*.9,-e.r*1.3);x.lineTo(e.r*.3,-e.r*.85);x.fill()}var ang=Math.atan2(P.y-e.y,P.x-e.x);[-1,1].forEach(function(s){x.fillStyle='#fff';x.beginPath();x.arc(s*e.r*.35,-e.r*.15,e.r*.25,0,7);x.fill();x.fillStyle='#111';x.beginPath();x.arc(s*e.r*.35+Math.cos(ang)*e.r*.1,-e.r*.15+Math.sin(ang)*e.r*.1,e.r*.12,0,7);x.fill()});x.restore();if(e.max>1){x.fillStyle='#0008';x.fillRect(e.x-e.r,e.y-e.r-9,e.r*2,4);x.fillStyle='#E63946';x.fillRect(e.x-e.r,e.y-e.r-9,e.r*2*e.hp/e.max,4)}});
 parts.forEach(function(p){x.globalAlpha=p.l/30;x.fillStyle=p.c;x.fillRect(p.x-2,p.y-2,4,4)});x.globalAlpha=1;
 if(!(P.inv>0&&P.inv%6<3)){x.save();x.translate(P.x,P.y);if(P.pw){x.strokeStyle=GC[P.pw][0];x.lineWidth=3;x.globalAlpha=.6+Math.sin(Date.now()/100)*.3;x.beginPath();x.arc(0,0,22,0,7);x.stroke();x.globalAlpha=1}x.fillStyle='rgba(0,0,0,.3)';x.beginPath();x.ellipse(2,14,15,5,0,0,7);x.fill();x.rotate(P.aim||0);x.fillStyle='#22263f';x.fillRect(6,-4,20,8);x.fillStyle='#aab';x.fillRect(22,-3,6,6);x.rotate(-(P.aim||0));x.fillStyle=COL;x.beginPath();x.arc(0,0,15,0,7);x.fill();x.fillStyle='rgba(255,255,255,.25)';x.beginPath();x.arc(-4,-5,6,0,7);x.fill();x.fillStyle='#22263f';x.beginPath();x.ellipse(Math.cos(P.aim||0)*5,Math.sin(P.aim||0)*5-2,9,5,P.aim||0,0,7);x.fill();x.fillStyle='#7df9ff';x.beginPath();x.ellipse(Math.cos(P.aim||0)*6,Math.sin(P.aim||0)*6-3,5,2,P.aim||0,0,7);x.fill();x.restore()}
 if(P.pw){x.fillStyle=GC[P.pw][0];x.font='bold 12px system-ui';x.textAlign='right';x.fillText(({rapid:${K?"'연사'":"'RAPID'"},spread:${K?"'확산탄'":"'SPREAD'"},pierce:${K?"'관통탄'":"'PIERCE'"}})[P.pw]+' '+Math.ceil(P.pwT/60)+'s',W-12,H-17);x.textAlign='center'}
 var boss=en.find(function(e){return e.big});if(boss){x.fillStyle='#0009';x.fillRect(W/2-120,12,240,12);x.fillStyle='#E63946';x.fillRect(W/2-120,12,240*boss.hp/boss.max,12);x.fillStyle='#fff';x.font='bold 11px system-ui';x.fillText('BOSS',W/2,34)}if(msgB>0){msgB--;x.fillStyle='rgba(230,57,70,'+(msgB/90*.6)+')';x.fillRect(0,H/2-30,W,60);x.fillStyle='#fff';x.font='bold 26px system-ui';x.fillText(${K?"'⚠ 보스 등장!'":"'⚠ BOSS!'"},W/2,H/2+2)}
 x.fillStyle='#0008';x.fillRect(12,H-22,160,10);x.fillStyle=P.hp>40?'#3FA34D':'#E63946';x.fillRect(12,H-22,160*Math.max(0,P.hp)/100,10);x.fillStyle='#fff';x.font='bold 11px system-ui';x.textAlign='left';x.fillText('HP',178,H-17)}
function txt(m,s){x.fillStyle='rgba(0,0,0,.55)';x.fillRect(0,0,W,H);x.fillStyle='#fff';x.textAlign='center';x.font='bold 22px system-ui';x.fillText(m,W/2,H/2-8);if(s){x.font='15px system-ui';x.fillText(s,W/2,H/2+20)}}
function loop(ts){if(!run){draw();txt(L.over,L.score+': '+sc);return}last=last||ts;var n=0;while(ts-last>=16.6&&n<4){step();last+=16.6;n++}if(ts-last>100)last=ts;draw();requestAnimationFrame(loop)}
function start(){reset();run=true;last=0;requestAnimationFrame(loop)}
document.addEventListener('keydown',function(e){keys[e.key]=1;if((e.key==' '||e.key=='Enter')&&!run){e.preventDefault();start()}if(e.key.indexOf('Arrow')==0)e.preventDefault()});document.addEventListener('keyup',function(e){keys[e.key]=0});
function pos(e){var r=c.getBoundingClientRect();return {tx:(e.clientX-r.left)/r.width*W,ty:(e.clientY-r.top)/r.height*H}}
c.addEventListener('pointerdown',function(e){if(!run){start();return}drag=pos(e);c.setPointerCapture(e.pointerId)});c.addEventListener('pointermove',function(e){if(drag)drag=pos(e)});c.addEventListener('pointerup',function(){drag=null});
reset();draw();txt(L.start);`);
  return null;
}
function mkApp(kind,th,col,title,K){
  const J=JSON.stringify,sh=(b,css,s)=>mkShell(title,col,th.bg,'<h1>'+mkEsc(title)+'</h1>'+b,css,'var K='+J(!!K)+';\n'+s);
  if(kind==='calc')return sh(`<div class="calc"><div class="scr"><div id="ex"></div><div id="d">0</div></div><div id="k"></div></div><div id="hist"></div>`,
  '.calc{background:linear-gradient(160deg,rgba(255,255,255,.12),rgba(255,255,255,.03));border:1px solid rgba(255,255,255,.15);border-radius:26px;padding:16px;box-shadow:0 20px 50px #0008}.scr{background:#0009;border-radius:16px;padding:12px 16px;margin-bottom:12px;text-align:right;min-height:84px;box-shadow:inset 0 3px 10px #000a}#ex{font-size:15px;opacity:.6;min-height:20px;white-space:nowrap;overflow:hidden}#d{font-size:40px;font-weight:800;white-space:nowrap;overflow:hidden;font-variant-numeric:tabular-nums}#d.pop{animation:pp .25s}@keyframes pp{50%{transform:scale(1.07)}}#k{display:grid;grid-template-columns:repeat(4,64px);gap:10px}#k button{height:60px;font-size:24px;border-radius:18px;background:rgba(255,255,255,.1);color:#fff;box-shadow:0 4px 0 #0006;transition:transform .08s}#k button:active{transform:translateY(3px);box-shadow:0 1px 0 #0006}#k button.op{background:'+col+';color:#111;font-weight:800}#k button.fn{background:rgba(255,255,255,.22)}#k button.z{grid-column:span 2}#hist{width:300px;display:flex;flex-direction:column;gap:4px;font-size:14px}#hist div{background:rgba(255,255,255,.07);border-radius:10px;padding:6px 10px;text-align:right;cursor:pointer;opacity:.8}#hist div:hover{opacity:1}',
  `var e='',d=document.getElementById('d'),ex=document.getElementById('ex'),k=document.getElementById('k'),H=[],done=false;
'AC ± % ÷ 7 8 9 × 4 5 6 − 1 2 3 + 0 . ='.split(' ').forEach(function(t){var b=document.createElement('button');b.textContent=t;if('÷×−+='.indexOf(t)>=0)b.className='op';else if(t=='AC'||t=='±'||t=='%')b.className='fn';else if(t=='0')b.className='z';b.onclick=function(){press(t)};k.appendChild(b)});
function js(s){return s.split('×').join('*').split('÷').join('/').split('−').join('-')}
function ok(s){for(var i=0;i<s.length;i++)if('0123456789+-*/(). '.indexOf(s[i])<0)return false;return s.length>0}
function calc(s){var j=js(s);if(!ok(j))return null;try{var r=Function('return ('+j+')')();if(typeof r!='number'||!isFinite(r))return 'Error';return String(Math.round(r*1e10)/1e10)}catch(x){return null}}
function show(){d.textContent=e||'0';var p=calc(e);ex.textContent=(p!==null&&p!==e&&p!=='Error'&&/[÷×−+]/.test(e))?('= '+p):''}
function hist(){var hb=document.getElementById('hist');hb.innerHTML='';H.slice(-4).reverse().forEach(function(q){var v=document.createElement('div');v.textContent=q[0]+' = '+q[1];v.onclick=function(){e=q[1];show()};hb.appendChild(v)})}
function press(t){if(typeof sfx=='function')sfx('click');if(t=='AC'){e='';done=false}else if(t=='⌫')e=e.slice(0,-1);else if(t=='±'){var m=e.match(/(-?[0-9.]+)$/);if(m){var n=m[1];e=e.slice(0,e.length-n.length)+(n[0]=='-'?n.slice(1):'-'+n)}}else if(t=='%'){var m2=e.match(/([0-9.]+)$/);if(m2)e=e.slice(0,e.length-m2[1].length)+String(parseFloat(m2[1])/100)}else if(t=='='){var r=calc(e);if(r!==null&&e){H.push([e,r]);hist();e=r=='Error'?'':r;d.textContent=r;ex.textContent='';d.className='';void d.offsetWidth;d.className='pop';done=true;return}}else{if(done&&'0123456789.'.indexOf(t)>=0)e='';done=false;var last=e.slice(-1);if('÷×−+'.indexOf(t)>=0&&'÷×−+'.indexOf(last)>=0&&last)e=e.slice(0,-1);e+=t}show()}
document.addEventListener('keydown',function(ev){var m={Enter:'=',Backspace:'⌫',Escape:'AC','*':'×','/':'÷','-':'−'}[ev.key]||ev.key;if('0123456789+.'.indexOf(m)>=0||'÷×−=⌫%'.indexOf(m)>=0||m=='AC'){ev.preventDefault();press(m)}});`);
  if(kind==='todo')return sh(`<div class="card"><div class="top"><div><div id="pc" class="pc">0%</div><div class="hint" id="n"></div></div><svg viewBox="0 0 44 44" class="pr"><circle cx="22" cy="22" r="18" class="bg"/><circle cx="22" cy="22" r="18" id="arc" class="fg"/></svg></div><div class="bar"><div id="fill"></div></div><div class="row"><input id="i" placeholder="${K?'할 일을 적고 Enter':'Add a task, press Enter'}"><button id="a">+</button></div><div class="tabs"><button data-f="all" class="on">${K?'전체':'All'}</button><button data-f="act">${K?'할 일':'Active'}</button><button data-f="dn">${K?'완료':'Done'}</button><button id="cc" class="cc">${K?'완료 지우기':'Clear done'}</button></div><ul id="l"></ul><div id="empty" class="hint"></div></div>`,
  '.card{width:min(400px,94vw);background:linear-gradient(160deg,rgba(255,255,255,.1),rgba(255,255,255,.03));border:1px solid rgba(255,255,255,.14);border-radius:22px;padding:18px;box-shadow:0 20px 50px #0007}.top{display:flex;justify-content:space-between;align-items:center}.pc{font-size:30px;font-weight:800;color:'+col+'}.pr{width:56px;height:56px;transform:rotate(-90deg)}.pr circle{fill:none;stroke-width:5}.pr .bg{stroke:rgba(255,255,255,.12)}.pr .fg{stroke:'+col+';stroke-linecap:round;stroke-dasharray:113;stroke-dashoffset:113;transition:stroke-dashoffset .4s}.bar{height:6px;background:rgba(255,255,255,.1);border-radius:9px;margin:10px 0 14px;overflow:hidden}#fill{height:100%;width:0;background:'+col+';transition:width .4s}.row{display:flex;gap:8px}input#i{flex:1;font:inherit;padding:11px 14px;border-radius:12px;border:2px solid transparent;background:#0006;color:#fff;outline:none}input#i:focus{border-color:'+col+'}.tabs{display:flex;gap:6px;margin:12px 0 4px;flex-wrap:wrap}.tabs button{background:rgba(255,255,255,.08);color:#fff;padding:6px 12px;font-size:14px;border-radius:99px}.tabs button.on{background:'+col+';color:#111}.tabs .cc{margin-left:auto;background:transparent;opacity:.6}ul{list-style:none;padding:0;margin:0}li{display:flex;align-items:center;gap:10px;background:rgba(255,255,255,.07);border-radius:12px;padding:10px 12px;margin:7px 0;animation:in .25s;border-left:4px solid transparent}li.star{border-left-color:#FFD23F}@keyframes in{from{opacity:0;transform:translateX(-16px)}}li.dn span{text-decoration:line-through;opacity:.45}li span{flex:1;word-break:break-word;cursor:text}li button{padding:2px 6px;background:transparent;color:#fff;font-size:17px;opacity:.55}li button:hover{opacity:1}li button.st.on{opacity:1}.ck{flex:none;width:24px;height:24px;border-radius:50%;border:2px solid '+col+';display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:14px;color:#111}li.dn .ck{background:'+col+'}#empty{text-align:center;padding:16px 0}',
  `var T=[],F='all';try{T=JSON.parse(localStorage.getItem('todo')||'[]')}catch(e){}var $=function(i){return document.getElementById(i)};
function save(){try{localStorage.setItem('todo',JSON.stringify(T))}catch(e){}}
function render(){var L=$('l');L.innerHTML='';var list=T.map(function(t,i){return [t,i]}).filter(function(p){return F=='all'||(F=='act'?!p[0].d:p[0].d)});list.sort(function(a,b){return (a[0].d-b[0].d)||((b[0].s?1:0)-(a[0].s?1:0))});
list.forEach(function(p){var t=p[0],i=p[1],li=document.createElement('li');li.className=(t.d?'dn ':'')+(t.s?'star':'');var ck=document.createElement('div');ck.className='ck';ck.textContent=t.d?'✓':'';ck.onclick=function(){t.d=!t.d;if(t.d&&typeof sfx=='function')sfx('coin');save();render()};
var s=document.createElement('span');s.textContent=t.t;s.title=K?'두 번 눌러 고치기':'Double-click to edit';s.ondblclick=function(){var v=prompt(K?'고치기':'Edit',t.t);if(v&&v.trim()){t.t=v.trim();save();render()}};
var st=document.createElement('button');st.className='st'+(t.s?' on':'');st.textContent=t.s?'★':'☆';st.onclick=function(){t.s=!t.s;save();render()};var x=document.createElement('button');x.textContent='✕';x.onclick=function(){T.splice(i,1);save();render()};li.append(ck,s,st,x);L.appendChild(li)});
var dn=T.filter(function(t){return t.d}).length,left=T.length-dn,pc=T.length?Math.round(dn/T.length*100):0;$('pc').textContent=pc+'%';$('fill').style.width=pc+'%';$('arc').style.strokeDashoffset=113-113*pc/100;
$('n').textContent=K?('남은 일 '+left+'개 · 끝낸 일 '+dn+'개'):(left+' left · '+dn+' done');$('empty').textContent=list.length?'':(T.length&&!left&&F!='dn'?(K?'🎉 다 끝냈어요!':'🎉 All done!'):(K?'할 일이 없어요':'Nothing here'))}
function add(){var v=$('i').value.trim();if(!v)return;T.push({t:v,d:false,s:false});$('i').value='';if(typeof sfx=='function')sfx('click');save();render()}
document.querySelectorAll('.tabs button[data-f]').forEach(function(b){b.onclick=function(){F=b.dataset.f;document.querySelectorAll('.tabs button[data-f]').forEach(function(o){o.classList.toggle('on',o==b)});render()}});
$('cc').onclick=function(){T=T.filter(function(t){return !t.d});save();render()};
$('a').onclick=add;$('i').addEventListener('keydown',function(e){if(e.key=='Enter')add()});render();`);
  if(kind==='timer')return sh(`<div class="tabs"><button id="m1" class="on">${K?'스톱워치':'Stopwatch'}</button><button id="m2">${K?'타이머':'Timer'}</button></div><div class="ring"><svg viewBox="0 0 220 220"><circle cx="110" cy="110" r="96" class="bg"/><circle cx="110" cy="110" r="96" id="arc" class="fg"/></svg><div id="t">00:00.0</div></div><div class="row" id="pre" style="display:none"><button data-s="60">1${K?'분':'m'}</button><button data-s="180">3${K?'분':'m'}</button><button data-s="300">5${K?'분':'m'}</button><button data-s="600">10${K?'분':'m'}</button></div><div class="row"><button id="s" class="big">${K?'시작':'Start'}</button><button id="lp">${K?'랩':'Lap'}</button><button id="r">${K?'초기화':'Reset'}</button></div><ol id="laps"></ol>`,
  '.tabs{display:flex;background:#0006;border-radius:99px;padding:4px}.tabs button{background:transparent;color:#fff;border-radius:99px;padding:8px 18px}.tabs button.on{background:'+col+';color:#111}.ring{position:relative;width:240px;height:240px}.ring svg{width:100%;height:100%;transform:rotate(-90deg)}.ring circle{fill:none;stroke-width:12}.bg{stroke:rgba(255,255,255,.1)}.fg{stroke:'+col+';stroke-linecap:round;stroke-dasharray:603;stroke-dashoffset:603;transition:stroke-dashoffset .1s;filter:drop-shadow(0 0 8px '+col+')}#t{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:44px;font-variant-numeric:tabular-nums;font-weight:800}#t.ring2{animation:al .5s infinite}@keyframes al{50%{color:#ff5a5a;transform:scale(1.06)}}.row{display:flex;gap:8px}.big{min-width:96px}#pre button{background:rgba(255,255,255,.12);color:#fff}ol{margin:0;padding:0;list-style:none;width:260px;max-height:170px;overflow:auto;font-variant-numeric:tabular-nums}ol li{display:flex;justify-content:space-between;background:rgba(255,255,255,.07);border-radius:10px;padding:6px 12px;margin:4px 0}ol li.best{color:#7CFFB2}ol li.worst{color:#ff8a8a}',
  `var st=0,acc=0,run=false,mode=1,goal=180000,rang=false,L=[],$=function(i){return document.getElementById(i)};function now(){return acc+(run?performance.now()-st:0)}
function f(ms){ms=Math.max(0,ms);var m=Math.floor(ms/60000),s=Math.floor(ms/1000)%60,d=Math.floor(ms/100)%10;return (m<10?'0':'')+m+':'+(s<10?'0':'')+s+(mode==1?'.'+d:'')}
function setMode(m){mode=m;run=false;acc=0;rang=false;$('t').className='';$('m1').className=m==1?'on':'';$('m2').className=m==2?'on':'';$('pre').style.display=m==2?'flex':'none';$('lp').style.display=m==1?'':'none';$('laps').innerHTML='';L=[];$('s').textContent=K?'시작':'Start'}
$('m1').onclick=function(){setMode(1)};$('m2').onclick=function(){setMode(2)};
document.querySelectorAll('#pre button').forEach(function(b){b.onclick=function(){goal=b.dataset.s*1000;acc=0;run=false;rang=false;$('t').className='';$('s').textContent=K?'시작':'Start'}});
(function tick(){var n=now(),arc=$('arc');if(mode==1){$('t').textContent=f(n);arc.style.strokeDashoffset=603-603*((n%60000)/60000)}else{var left=goal-n;$('t').textContent=f(Math.ceil(left/1000)*1000);arc.style.strokeDashoffset=603*(1-Math.max(0,left)/goal);if(left<=0&&run&&!rang){rang=true;run=false;acc=goal;$('t').className='ring2';if(typeof sfx=='function'){sfx('win');setTimeout(function(){sfx('win')},500)}$('s').textContent=K?'시작':'Start'}}requestAnimationFrame(tick)})();
$('s').onclick=function(){if(typeof sfx=='function')sfx('click');if(run){acc=now();run=false;$('s').textContent=K?'시작':'Start'}else{if(mode==2&&acc>=goal){acc=0;rang=false;$('t').className=''}st=performance.now();run=true;$('s').textContent=K?'멈춤':'Stop'}};
$('r').onclick=function(){acc=0;st=performance.now();rang=false;$('t').className='';$('laps').innerHTML='';L=[]};
$('lp').onclick=function(){var n=now();L.push(n-(L.length?L.reduce(function(a,b){return a+b},0):0));var ol=$('laps');ol.innerHTML='';var mn=Math.min.apply(0,L),mx=Math.max.apply(0,L);L.slice().reverse().forEach(function(v,j){var i=L.length-j,li=document.createElement('li');if(L.length>2&&v==mn)li.className='best';if(L.length>2&&v==mx)li.className='worst';li.innerHTML='<span>'+(K?'랩 ':'Lap ')+i+'</span><span>'+f(v)+'</span>';ol.appendChild(li)})};`);
  if(kind==='paint')return sh(`<div class="bar"><div id="tools"></div><div id="p"></div><input type="color" id="pick" value="#2266ff"></div><canvas id="c" width="560" height="380"></canvas><div class="bar"><span>${K?'굵기':'Size'}</span><input id="sz" type="range" min="2" max="40" value="8"><span id="szv" class="dot"></span><button id="un">↶ ${K?'되돌리기':'Undo'}</button><button id="clr">🗑 ${K?'지우기':'Clear'}</button></div>`,
  '.bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:center;background:rgba(255,255,255,.07);padding:8px 12px;border-radius:16px}#tools,#p{display:flex;gap:5px}#tools button{background:rgba(255,255,255,.1);color:#fff;padding:6px 10px;font-size:18px;border-radius:10px}#tools button.on{background:'+col+';color:#111}#p button{width:28px;height:28px;border-radius:50%;padding:0;border:3px solid rgba(255,255,255,.25)}#p button.on{border-color:#fff;transform:scale(1.15)}#pick{width:34px;height:30px;border:none;background:none;padding:0}canvas{background:#fff;width:min(560px,94vw);height:auto;cursor:crosshair;border-radius:14px;box-shadow:0 14px 40px #0008;touch-action:none}.dot{display:inline-block;border-radius:50%;background:#fff}.bar>button{background:rgba(255,255,255,.12);color:#fff}',
  `var c=document.getElementById('c'),x=c.getContext('2d'),col='#222',tool='pen',dn=false,lx,ly,hue=0,U=[],$=function(i){return document.getElementById(i)};x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
[['pen','✏️'],['brush','🖌️'],['spray','💨'],['rainbow','🌈'],['erase','🧽'],['fill','🪣']].forEach(function(t,i){var b=document.createElement('button');b.textContent=t[1];b.title=t[0];if(!i)b.className='on';b.onclick=function(){tool=t[0];document.querySelectorAll('#tools button').forEach(function(o){o.className=''});b.className='on'};$('tools').appendChild(b)});
function setCol(v,b){col=v;document.querySelectorAll('#p button').forEach(function(o){o.className=''});if(b)b.className='on';dot()}
['#222','#E63946','#F77F00','#FFD23F','#3FA34D','#4361EE','#9B5DE5','#FF6FA5','#8B5A2B','#fff'].forEach(function(v,i){var b=document.createElement('button');b.style.background=v;if(!i)b.className='on';b.onclick=function(){setCol(v,b)};$('p').appendChild(b)});
$('pick').oninput=function(){setCol(this.value,null)};
function dot(){var s=+$('sz').value,d=$('szv');d.style.width=d.style.height=Math.min(30,s)+'px';d.style.background=col}$('sz').oninput=dot;dot();
function snap(){try{U.push(x.getImageData(0,0,c.width,c.height));if(U.length>25)U.shift()}catch(e){}}
function pos(e){var r=c.getBoundingClientRect();return [(e.clientX-r.left)/r.width*c.width,(e.clientY-r.top)/r.height*c.height]}
function hex(v){var d=document.createElement('canvas').getContext('2d');d.fillStyle=v;d.fillRect(0,0,1,1);return d.getImageData(0,0,1,1).data}
function flood(px,py){px|=0;py|=0;var W=c.width,Hh=c.height,im=x.getImageData(0,0,W,Hh),D=im.data,o=(py*W+px)*4,tr=D[o],tg=D[o+1],tb=D[o+2],f=hex(col);if(Math.abs(tr-f[0])+Math.abs(tg-f[1])+Math.abs(tb-f[2])<8)return;var st=[px,py],seen=new Uint8Array(W*Hh);while(st.length){var yy=st.pop(),xx=st.pop();if(xx<0||yy<0||xx>=W||yy>=Hh)continue;var k=yy*W+xx;if(seen[k])continue;seen[k]=1;var q=k*4;if(Math.abs(D[q]-tr)+Math.abs(D[q+1]-tg)+Math.abs(D[q+2]-tb)>60)continue;D[q]=f[0];D[q+1]=f[1];D[q+2]=f[2];D[q+3]=255;st.push(xx+1,yy,xx-1,yy,xx,yy+1,xx,yy-1)}x.putImageData(im,0,0)}
function stroke(x0,y0,x1,y1){var s=+$('sz').value;x.lineCap=x.lineJoin='round';x.globalAlpha=1;
 if(tool=='spray'){x.fillStyle=col;for(var i=0;i<s*2;i++){var a=Math.random()*7,r=Math.random()*s*1.4;x.fillRect(x1+Math.cos(a)*r,y1+Math.sin(a)*r,1.5,1.5)}return}
 if(tool=='rainbow'){hue=(hue+4)%360;x.strokeStyle='hsl('+hue+',90%,55%)'}else x.strokeStyle=tool=='erase'?'#fff':col;
 if(tool=='brush'){x.globalAlpha=.35;x.lineWidth=s*1.8}else x.lineWidth=tool=='erase'?s*2:s;x.beginPath();x.moveTo(x0,y0);x.lineTo(x1,y1);x.stroke();x.globalAlpha=1}
c.addEventListener('pointerdown',function(e){var p=pos(e);snap();if(tool=='fill'){flood(p[0],p[1]);if(typeof sfx=='function')sfx('coin');return}dn=true;lx=p[0];ly=p[1];stroke(lx,ly,lx+.1,ly);c.setPointerCapture(e.pointerId)});
c.addEventListener('pointerup',function(){dn=false});c.addEventListener('pointermove',function(e){if(!dn)return;var p=pos(e);stroke(lx,ly,p[0],p[1]);lx=p[0];ly=p[1]});
$('un').onclick=function(){var s=U.pop();if(s)x.putImageData(s,0,0)};document.addEventListener('keydown',function(e){if((e.ctrlKey||e.metaKey)&&e.key=='z'){e.preventDefault();$('un').onclick()}});
$('clr').onclick=function(){snap();x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height)};`);
  if(kind==='clock')return sh(`<div class="face"><canvas id="c" width="560" height="560"></canvas></div><div id="dt"></div><div id="dd" class="hint"></div><div id="w"></div>`,
  '.face canvas{background:none!important;box-shadow:none!important;border:none!important}.face{width:280px;height:280px;border-radius:50%;padding:10px;background:linear-gradient(145deg,rgba(255,255,255,.18),rgba(255,255,255,.02));box-shadow:0 20px 50px #0009,inset 0 2px 4px rgba(255,255,255,.2)}canvas{width:100%;height:100%}#dt{font-size:40px;font-weight:800;font-variant-numeric:tabular-nums;letter-spacing:1px}#dt small{font-size:20px;opacity:.6;margin-left:4px}#w{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;width:min(460px,94vw)}#w div{background:rgba(255,255,255,.07);border-radius:12px;padding:8px;text-align:center;font-size:13px}#w b{display:block;font-size:18px;font-variant-numeric:tabular-nums}',
  `var c=document.getElementById('c'),x=c.getContext('2d'),C=280,R=250;x.scale(2,2);x.translate(0,0);
var Z=[['🇰🇷 '+(K?'서울':'Seoul'),'Asia/Seoul'],['🇺🇸 '+(K?'뉴욕':'New York'),'America/New_York'],['🇬🇧 '+(K?'런던':'London'),'Europe/London'],['🇯🇵 '+(K?'도쿄':'Tokyo'),'Asia/Tokyo']];
var W=document.getElementById('w');Z.forEach(function(z){var d=document.createElement('div');d.innerHTML=z[0]+'<b></b>';W.appendChild(d)});
function hand(a,l,w,s,t){x.save();x.translate(140,140);x.rotate(a);x.strokeStyle=s;x.lineWidth=w;x.lineCap='round';x.shadowColor='#0008';x.shadowBlur=6;x.shadowOffsetY=3;x.beginPath();x.moveTo(0,t||14);x.lineTo(0,-l);x.stroke();x.restore()}
var last=-1;(function tick(){var d=new Date();x.clearRect(0,0,280,280);var g=x.createRadialGradient(140,120,20,140,140,135);g.addColorStop(0,'#2b2f45');g.addColorStop(1,'#12141f');x.fillStyle=g;x.beginPath();x.arc(140,140,134,0,7);x.fill();
 for(var i=0;i<60;i++){var a=i*Math.PI/30,big=i%5==0,r1=big?112:118;x.strokeStyle=big?'#fff':'rgba(255,255,255,.35)';x.lineWidth=big?3:1;x.beginPath();x.moveTo(140+Math.sin(a)*r1,140-Math.cos(a)*r1);x.lineTo(140+Math.sin(a)*126,140-Math.cos(a)*126);x.stroke()}
 x.fillStyle='#fff';x.font='bold 18px system-ui';x.textAlign='center';x.textBaseline='middle';for(var n=1;n<=12;n++){var b=n*Math.PI/6;x.fillText(n,140+Math.sin(b)*94,140-Math.cos(b)*94)}
 var hr=d.getHours();x.font='12px system-ui';x.fillStyle='rgba(255,255,255,.55)';x.fillText(hr<12?'AM':'PM',140,190);
 var s=d.getSeconds()+d.getMilliseconds()/1000,m=d.getMinutes()+s/60,h=hr%12+m/60;hand(h*Math.PI/6,58,8,'#fff');hand(m*Math.PI/30,90,5,'#e8e8f0');hand(s*Math.PI/30,104,2,'${col}',24);
 x.fillStyle='${col}';x.beginPath();x.arc(140,140,6,0,7);x.fill();x.fillStyle='#fff';x.beginPath();x.arc(140,140,2.5,0,7);x.fill();
 if(d.getSeconds()!=last){last=d.getSeconds();var t=d.toLocaleTimeString(K?'ko-KR':'en-US',{hour:'2-digit',minute:'2-digit'});document.getElementById('dt').innerHTML=t+'<small>'+String(last).padStart(2,'0')+'</small>';
  document.getElementById('dd').textContent=d.toLocaleDateString(K?'ko-KR':'en-US',{year:'numeric',month:'long',day:'numeric',weekday:'long'});
  W.querySelectorAll('b').forEach(function(b,i){try{b.textContent=d.toLocaleTimeString(K?'ko-KR':'en-US',{hour:'2-digit',minute:'2-digit',timeZone:Z[i][1]})}catch(e){b.textContent='--'}})}
 requestAnimationFrame(tick)})();`);
  return null;
}

// ===================== Zany Studio side of ELIX =====================
const GAL = [['🔫','총 게임 3D','Blaster 3D','3d gun'],['🧟','좀비 서바이벌 3D','Zombie survival 3D','3d zombie survival'],['🧗','장애물 점프 3D','Obby 3D','3d obby'],['🏎️','카트 레이싱 3D','Kart racing 3D','3d kart racing'],['🗝️','미로 탈출 3D','Maze escape 3D','3d maze escape game'],['⚽','축구 3D','Soccer 3D','3d soccer game'],['🏀','농구 3D','Basketball 3D','3d basketball game'],['⏱️','파쿠르 타임 어택 3D','Parkour time trial 3D','3d parkour time trial'],['💎','보석 대모험 3D','Platform adventure 3D','3d platform adventure'],['🧱','벽 쌓고 지키기 3D','Build & defend 3D','3d build walls and defend the crystal'],['🏰','타워 디펜스 3D','Tower defense 3D','3d tower defense'],['🚀','우주선 슈팅 3D','Space shooter 3D','3d space shooter'],['🐍','뱀 게임','Snake','snake'],['🧱','블록 쌓기','Block stack','block stacking'],['🏓','벽돌 깨기','Brick breaker','brick breaker'],['🐤','플래피','Flappy','flappy'],['☄️','피하기','Dodge','dodge'],['🥊','격투','Fighter','fighting'],['🏒','에어하키','Air hockey','air hockey'],['🃏','카드 짝 맞추기','Memory','memory'],['⭕','틱택토','Tic-tac-toe','tic tac toe'],['🍪','클리커','Clicker','clicker'],['🔢','숫자 맞추기','Number guess','number guessing']];
const SAY = (K, ko, en) => K ? ko : en;
const josa = w => { const c = String(w).charCodeAt(String(w).length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? '을' : '를'; };
const isKo = t => HANGUL.test(t || '');
function findColor(t) {
  const s = ' ' + String(t).toLowerCase() + ' ';
  for (const [k, v] of Object.entries(COLORS)) if (HANGUL.test(k) ? s.includes(' ' + k) : new RegExp('\\b' + k + '\\b').test(s)) return v;
  return null;
}
const GAMEW = /\bgames?\b|게임|\bplay\b/i;

// what game (or small app) the words ask for; null if none
function pick(text) {
  const t = String(text || '').trim(); if (!t) return null;
  const m = t.match(MK_ASK); const w = ((m && (m[1] || m[2])) || t).trim();
  const asked = !!m || GAMEW.test(t);
  const K = isKo(t), th = mkTheme(w), col = findColor(w) || '#4ECDC4';
  for (const [k, g] of Object.entries(MK_APPS)) if (g.re.test(w) && asked) return { app: true, kind: k, theme: MK_THEMES.indexOf(th), col, K, title: K ? g.ko : g.en };
  for (const [k, g] of Object.entries(MK_GAMES)) if (g.re.test(w) && (asked || w.length < 24) && (GAMEW.test(w) || !['guess', 'racing', 'platformer'].includes(k) || !!m)) {
    const pre = th === MK_DEF ? '' : (K ? th.ko + ' ' : th.en + ' ');
    return { kind: k, theme: MK_THEMES.indexOf(th), col, K, title: pre + (K ? g.ko : g.en) };
  }
  if (m && GAMEW.test(w)) return { menu: true, K };
  return null;
}
function build(p) {
  const th = p.theme >= 0 ? MK_THEMES[p.theme] : MK_DEF;
  const html = p.app ? mkApp(p.kind, th, p.col, p.title, p.K) : mkGame(p.kind, th, p.col, p.title, p.K);
  return tune(html, p.speed || 1);
}

// Speed: a small script at the top of the game runs each animation frame more (or less) often and
// shortens (or stretches) setInterval timers. Kids can change the number by hand too.
const TUNE_RE = /<script data-echo-speed>[\s\S]*?<\/script>\n?/;
function speedOf(html) { const m = String(html).match(/<script data-echo-speed>[\s\S]*?\}\)\(([\d.]+)\);<\/script>/); return m ? +m[1] : 1; }
function tune(html, sp) {
  html = String(html).replace(TUNE_RE, '');
  sp = Math.round(Math.max(0.3, Math.min(3, sp)) * 100) / 100;
  if (sp === 1) return html;
  const s = '<script data-echo-speed>/* Game speed from ELIX: change the number at the very end (2 = twice as fast, 0.5 = half speed) */' +
    '(function(SP){var R=window.requestAnimationFrame.bind(window),Q=[],on=false,acc=0,nid=0;' +
    'function kick(){if(!on&&Q.length){on=true;R(frame)}}' +
    'function frame(t){on=false;var q=Q;Q=[];acc+=SP;var n=Math.floor(acc);acc-=n;if(n<1){Q=q.concat(Q);kick();return}' +
    'q.forEach(function(e){var c=e.cb;for(var i=0;i<n;i++){var b=Q.length;c(t);if(i<n-1){var a=Q.splice(b);if(a.length!==1){Q=Q.concat(a);break}c=a[0].cb}}});kick()}' +
    'window.requestAnimationFrame=function(cb){var id=++nid;Q.push({id:id,cb:cb});kick();return id};' +
    'window.cancelAnimationFrame=function(id){Q=Q.filter(function(e){return e.id!==id})};' +
    'var si=window.setInterval;window.setInterval=function(f,d){var a=[].slice.call(arguments,2);return si.apply(window,[f,Math.max(4,(+d||0)/SP)].concat(a))};' +
    '})(' + sp + ');</script>\n';
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, x => x + '\n' + s);
  return s + html;
}

// ---- small safety filter for anything ELIX shows as words ----
const BAD = /\b(?:fuck\w*|shit\w*|bitch\w*|asshole|dick|cunt|bastard|slut|whore|nigg\w*|fag\w*|retard\w*)\b|씨발|시발|ㅅㅂ|병신|ㅂㅅ|개새|좆|존나|지랄|미친놈|미친년/gi;
function clean(s) { return String(s || '').replace(/https?:\/\/\S+/g, '(link removed)').replace(BAD, '***').slice(0, 1200); }

function chips(K) { return K ? ['밤의 도시 좀비 총 게임 만들어줘', '사탕 나라 장애물 점프 게임 만들어줘', '카트 레이싱 게임 만들어줘', '우주 뱀 게임 만들어줘'] : ['make a zombie gun game in a city at night', 'make a candy obby game', 'make a kart racing game', 'make a space snake game']; }
function editChips(K) { return K ? ['더 빠르게', '더 느리게', '빨간색으로 바꿔', '우주 테마로 바꿔'] : ['make it faster', 'make it slower', 'make it red', 'make it a space theme']; }
// the first thing a kid sees: short, friendly, points at the cards
function welcome(K) {
  return SAY(K, '안녕, 나는 엘릭스야! 아래에서 게임을 하나 고르거나, 만들고 싶은 게임을 말해 줘.\n예: "밤의 좀비 게임", "레벨 5개짜리 사탕 장애물 점프", "농구 게임"\n다 만들면 "보스 넣어줘", "더 어렵게"처럼 말로 바꿀 수 있어!\n궁금한 것도 물어봐: "목성이 뭐야?", "12 곱하기 8"',
    'Hi, I\'m ELIX! Tap a game below, or tell me what to make.\nLike: "a zombie game at night", "a candy obby with 5 levels", "basketball"\nThen just say what to change: "add a boss", "make it harder"!\nYou can ask me things too: "what is Jupiter?", "12 times 8"');
}
function helpText(K) {
  return SAY(K,
    '저는 엘릭스(ELIX)예요! 코드로만 만든 AI라서 이 브라우저 안에서만 생각해요. 같이 게임을 만들어요. 🎮\n• 3D 게임: "밤의 도시 좀비 총 게임", "사탕 나라 장애물 점프", "카트 레이싱", "타워 디펜스", "우주선 슈팅"\n• 그다음 "보스 추가해", "더블 점프", "레벨 5개", "팀원 봇 3명", "네온 모습으로"처럼 말하면 바꿔요.\n• 2D 게임: "우주 뱀 게임 만들어줘"처럼 말해도 돼요.\n• 만든 뒤에는 "더 빠르게", "파란색으로", "바다 테마로", "60초 타이머", "30점이면 이기게", "눈 내리게", "네온 스타일로", "더 재밌게" 같은 말로 고칠 수 있어요.\n• "아이디어 줘"라고 하면 새 게임 아이디어를, "코드 설명해줘"라고 하면 코드가 어떻게 움직이는지 알려 줘요. 3D 게임에서는 "목숨 5개 코드 써줘"처럼 my-code.js에 넣을 코드도 써 줘요.\n• 코드는 가운데에서 직접 고쳐도 돼요. ▶ 실행을 누르면 바로 반영돼요.\n• 더 어려운 부탁은 "똑똑한 엘릭스"를 켜면 할 수 있어요(이 컴퓨터에 한 번 내려받아요).',
    'I\'m ELIX, an AI made only from code: I think right here in your browser. Let\'s make a game together. 🎮\n• 3D games: "a zombie gun game in a city at night", "a candy obby", "kart racing", "tower defense", "a space shooter"\n• Then say "add a boss", "double jump", "5 levels", "3 teammate bots" or "make it neon" to change it.\n• 2D games too: "make a space snake game".\n• Then change it with "faster", "make it blue", "ocean theme", "a 60 second timer", "win at 30 points", "make it snow", "make it neon" or "make it more fun".\n• Say "give me ideas" for new game ideas, or "explain the code" to see how it works. In 3D games I can write code for my-code.js too: "write code for 5 lives".\n• You can edit the code in the middle yourself. Press ▶ Run to see it.\n• For harder changes, turn on Smart ELIX (it downloads once to this computer).');
}

// ===================== more ELIX powers (request #235) =====================
// 2D games get two small scripts ELIX can add, change or take out without touching the game's own code:
//   <script data-echo-rules>  game rules: a countdown timer, a score that wins, a bigger or smaller screen
//   <script data-echo-look>   the look: falling snow, stars, bubbles, confetti, hearts, leaves, fireflies; neon, retro or pastel style
// ELIX can also explain a game's code, write code for my-code.js (3D games), and think up new game ideas.
const RULES_RE = /<script data-echo-rules>[\s\S]*?<\/script>\n?/, LOOK_RE = /<script data-echo-look>[\s\S]*?<\/script>\n?/;
function readJ(html, re) { const m = String(html).match(re); if (!m) return {}; const j = m[0].match(/\/\*cfg\*\/(\{[^}]*\})/); try { return j ? JSON.parse(j[1]) : {}; } catch { return {}; } }
const rulesOf = html => readJ(html, RULES_RE), lookOf = html => readJ(html, LOOK_RE);
function putBody(html, s) { return /<\/body>/i.test(html) ? html.replace(/<\/body>(?![\s\S]*<\/body>)/i, s + '</body>') : html + s; }
function setRules(html, cfg) {
  html = String(html).replace(RULES_RE, ''); const c = {}; for (const k of ['timer', 'goal', 'zoom']) if (cfg[k]) c[k] = cfg[k];
  if (!Object.keys(c).length) return html;
  const K = cfg.ko ? 1 : 0; c.ko = K;
  return putBody(html, '<script data-echo-rules>/* Game rules from ELIX: change the numbers (timer = seconds, goal = points to win, zoom = screen size) */var ECHO_RULES=/*cfg*/' + JSON.stringify(c) + ';' +
    '(function(R){var T=R.ko?{up:"⏰ 시간 끝!",win:"🏆 이겼어요!",sc:"점수",again:"다시 하기",keep:"계속 하기",left:"남은 시간"}:{up:"⏰ Time\'s up!",win:"🏆 You win!",sc:"Score",again:"Play again",keep:"Keep playing",left:"Time left"};' +
    'if(R.zoom)document.body.style.zoom=R.zoom;' +
    'function sc(){var e=document.getElementById("s")||document.getElementById("ps")||document.getElementById("sc");return e?parseFloat(String(e.textContent).replace(/[^0-9.\\-]/g,""))||0:0}' +
    'function card(t,more,keep){if(document.getElementById("echo-card"))return;var d=document.createElement("div");d.id="echo-card";d.style.cssText="position:fixed;inset:0;z-index:99;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.6);font-family:system-ui,sans-serif";' +
    'd.innerHTML="<div style=\\"background:#fff;color:#222;border-radius:20px;padding:24px 30px;text-align:center;box-shadow:0 10px 40px #0008;animation:ecpop .35s\\"><div style=\\"font-size:30px;font-weight:900\\">"+t+"</div><div style=\\"font-size:18px;margin:8px 0 16px\\">"+more+"</div><button id=\\"ec-a\\" style=\\"font:inherit;font-weight:800;border:0;border-radius:12px;padding:10px 18px;background:#ffd84d;cursor:pointer\\">"+T.again+"</button>"+(keep?" <button id=\\"ec-k\\" style=\\"font:inherit;font-weight:800;border:0;border-radius:12px;padding:10px 18px;background:#e8e4ff;cursor:pointer\\">"+T.keep+"</button>":"")+"</div><style>@keyframes ecpop{from{transform:scale(.6);opacity:0}}</style>";' +
    'document.body.appendChild(d);document.getElementById("ec-a").onclick=function(){location.reload()};var k=document.getElementById("ec-k");if(k)k.onclick=function(){d.remove()};if(typeof sfx=="function")sfx(keep?"win":"over")}' +
    'var go=false,left=R.timer||0,won=false,bar=null;function begin(){if(go)return;go=true;if(R.timer){bar=document.createElement("div");bar.style.cssText="position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:98;background:rgba(0,0,0,.55);color:#fff;font:800 16px system-ui;padding:6px 14px;border-radius:999px";document.body.appendChild(bar);tick()}}' +
    'function tick(){if(!bar)return;bar.textContent="⏱ "+T.left+" "+left+"s";bar.style.background=left<=10?"rgba(230,57,70,.85)":"rgba(0,0,0,.55)";if(left<=0){card(T.up,T.sc+": "+sc(),false);return}left--;setTimeout(tick,1000)}' +
    '["keydown","pointerdown","touchstart"].forEach(function(e){addEventListener(e,begin,{once:false,passive:true})});' +
    'if(R.goal)setInterval(function(){if(!won&&sc()>=R.goal){won=true;card(T.win,T.sc+": "+sc()+" / "+R.goal,true)}},250);' +
    '})(ECHO_RULES);</script>\n');
}
const FX = { snow: ['❄️', '눈', 'snow'], stars: ['✨', '반짝이는 별', 'twinkling stars'], bubbles: ['🫧', '비눗방울', 'bubbles'], confetti: ['🎉', '색종이', 'confetti'], hearts: ['💖', '하트', 'hearts'], leaves: ['🍂', '낙엽', 'falling leaves'], fireflies: ['🌟', '반딧불이', 'fireflies'] };
const STYLES = { neon: ['💡', '네온', 'neon'], retro: ['👾', '레트로 픽셀', 'retro pixel'], pastel: ['🍬', '파스텔', 'pastel'] };
function setLook(html, cfg) {
  html = String(html).replace(LOOK_RE, ''); const c = {}; if (FX[cfg.fx]) c.fx = cfg.fx; if (STYLES[cfg.style]) c.style = cfg.style;
  if (!Object.keys(c).length) return html;
  return putBody(html, '<script data-echo-look>/* The look from ELIX: fx = snow, stars, bubbles, confetti, hearts, leaves or fireflies; style = neon, retro or pastel */var ECHO_LOOK=/*cfg*/' + JSON.stringify(c) + ';' +
    '(function(L){var st=document.createElement("style");st.textContent={neon:"canvas,h1,.bar,button{filter:drop-shadow(0 0 6px currentColor) saturate(1.5) brightness(1.1)}h1{text-shadow:0 0 12px currentColor,0 0 24px currentColor}",' +
    'retro:"canvas{image-rendering:pixelated}body{font-family:\\"Courier New\\",monospace!important;letter-spacing:1px}body::after{content:\\"\\";position:fixed;inset:0;pointer-events:none;z-index:97;background:repeating-linear-gradient(0deg,rgba(0,0,0,.18) 0 2px,transparent 2px 4px)}",' +
    'pastel:"canvas,h1,.bar,button,.board,.grid{filter:saturate(.6) brightness(1.15) hue-rotate(-10deg)}"}[L.style]||"";document.head.appendChild(st);' +
    'if(!L.fx)return;var c=document.createElement("canvas");c.style.cssText="position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:96";document.body.appendChild(c);var x=c.getContext("2d"),P=[],W,H;' +
    'function fit(){W=c.width=innerWidth;H=c.height=innerHeight}fit();addEventListener("resize",fit);var C=["#ffd84d","#ff6fae","#4ade80","#60a5fa","#c084fc","#fb923c"];' +
    'function mk(top){var p={x:Math.random()*W,y:top?-20:Math.random()*H,r:2+Math.random()*4,v:.4+Math.random()*1.2,a:Math.random()*6.3,s:(Math.random()-.5)*.04,c:C[Math.floor(Math.random()*6)]};if(L.fx=="bubbles")p.y=top?H+20:p.y;return p}' +
    'for(var i=0;i<60;i++)P.push(mk(false));' +
    'function f(t){x.clearRect(0,0,W,H);P.forEach(function(p,i){p.a+=p.s+.01;var k=L.fx;' +
    'if(k=="bubbles"){p.y-=p.v;p.x+=Math.sin(p.a)*.6;x.strokeStyle="rgba(255,255,255,.55)";x.lineWidth=1.5;x.beginPath();x.arc(p.x,p.y,p.r*2,0,7);x.stroke();if(p.y<-20)P[i]=mk(true)}' +
    'else if(k=="stars"||k=="fireflies"){p.x+=Math.cos(p.a)*(k=="fireflies"?.5:0);p.y+=Math.sin(p.a)*(k=="fireflies"?.4:0);var g=.35+.65*Math.abs(Math.sin(t/600+i));x.globalAlpha=g;x.fillStyle=k=="stars"?"#fff":"#ffe066";x.shadowColor=x.fillStyle;x.shadowBlur=k=="stars"?6:14;x.beginPath();x.arc(p.x,p.y,k=="stars"?p.r*.5:p.r*.8,0,7);x.fill();x.shadowBlur=0;x.globalAlpha=1}' +
    'else{p.y+=p.v*(k=="confetti"?1.6:1);p.x+=Math.sin(p.a)*(k=="leaves"?1.2:.5);x.save();x.translate(p.x,p.y);x.rotate(p.a);' +
    'if(k=="snow"){x.fillStyle="rgba(255,255,255,.85)";x.beginPath();x.arc(0,0,p.r,0,7);x.fill()}else if(k=="confetti"){x.fillStyle=p.c;x.fillRect(-p.r,-p.r/2,p.r*2,p.r)}else{x.font=(p.r*4+8)+"px serif";x.globalAlpha=.8;x.fillText(k=="hearts"?"♥":"🍂",0,0)}x.restore();if(k=="hearts"){}if(p.y>H+20)P[i]=mk(true)}});requestAnimationFrame(f)}requestAnimationFrame(f)' +
    '})(ECHO_LOOK);</script>\n');
}
// what a sentence asks of the 2D extras: { rules?, look?, said: [] } or null
function readExtras(t, code, K) {
  const R = { ...rulesOf(code) }, L = { ...lookOf(code) }, said = [], X = (ko, en) => said.push(K ? ko : en);
  let rules = false, look = false, m;
  if (/\b(?:no|remove|take (?:out|away)|turn off|without)\s*(?:the\s*)?timer\b|타이머\s*(?:를|을)?\s*(?:없애|빼|끄)|시간\s*제한\s*(?:을|를)?\s*(?:없애|빼)/i.test(t)) { delete R.timer; rules = true; X('타이머 없앰', 'no timer'); }
  else if ((m = t.match(/(\d{1,3})\s*(?:-?\s*sec(?:ond)?s?|s\b|초)/i)) && /timer|time limit|countdown|seconds?\b|초|타이머|시간\s*제한|안에/i.test(t) || /\btimer\b|time limit|countdown|타이머|시간\s*제한/i.test(t)) {
    const n = m ? +m[1] : (/(\d{1,2})\s*(?:min(?:ute)?s?|분)/i.exec(t) ? +RegExp.$1 * 60 : 60); R.timer = Math.max(10, Math.min(600, n)); rules = true; X(`⏱ ${R.timer}초 타이머`, `⏱ ${R.timer}-second timer`); }
  if (/\b(?:no|remove|take (?:out|away)|without)\s*(?:the\s*)?(?:goal|target)\b|목표\s*(?:를|을)?\s*(?:없애|빼)/i.test(t)) { delete R.goal; rules = true; X('목표 없앰', 'no goal'); }
  else if ((m = t.match(/(\d{1,6})\s*(?:points?|pts|점)/i)) && /win|goal|target|reach|이기|승리|목표|되면|이면|넘으면|모으면/i.test(t) || (m = t.match(/(?:goal|target|목표)\s*(?:of|is|:|=|는|은)?\s*(\d{1,6})/i))) {
    R.goal = Math.max(1, +m[1]); rules = true; X(`🏆 ${R.goal}점이면 승리`, `🏆 win at ${R.goal} points`); }
  if (/\b(?:bigger|larger|zoom in)\s*(?:screen|game)|(?:screen|game)\s*(?:bigger|larger)|화면\s*(?:을|를)?\s*(?:더\s*)?크게|크게\s*보이게/i.test(t)) { R.zoom = Math.min(1.6, Math.round(((R.zoom || 1) + 0.2) * 10) / 10); rules = true; X(`🔍 화면 ${Math.round(R.zoom * 100)}%`, `🔍 screen ${Math.round(R.zoom * 100)}%`); }
  else if (/\b(?:smaller|zoom out)\s*(?:screen|game)|(?:screen|game)\s*smaller|화면\s*(?:을|를)?\s*(?:더\s*)?작게|작게\s*보이게/i.test(t)) { R.zoom = Math.max(0.6, Math.round(((R.zoom || 1) - 0.2) * 10) / 10); rules = true; X(`🔍 화면 ${Math.round(R.zoom * 100)}%`, `🔍 screen ${Math.round(R.zoom * 100)}%`); }
  const theme = /theme|테마/i.test(t);
  if (/\b(?:no|remove|turn off|stop)\s*(?:the\s*)?(?:effects?|snow|stars|bubbles|confetti|hearts|leaves|fireflies)\b|효과\s*(?:를|을)?\s*(?:없애|빼|끄)|(?:눈|별|비눗방울|색종이|하트|낙엽|반딧불이?)\s*(?:를|을|은|는)?\s*(?:없애|빼|그만)/i.test(t)) { if (L.fx) { delete L.fx; look = true; X('효과 끔', 'effects off'); } }
  else if (!theme) {
    const FXRE = [['snow', /\bsnow(?:ing|fall|flakes?)?\b|let it snow|눈\s*(?:이|송이)?\s*(?:내리|오게|와|날리|펑펑)|눈송이|함박눈/i], ['stars', /\b(?:twinkl\w*|sparkl\w*|stars?)\b|별\s*(?:이|빛)?\s*(?:반짝|빛나|떠|효과)|반짝반짝|반짝이/i], ['bubbles', /\bbubbles?\b|비눗방울|거품|물방울/i],
      ['confetti', /\bconfetti\b|\bparty\s*effect|색종이|빵빠레|축하\s*효과/i], ['hearts', /\bhearts?\b|하트/i], ['leaves', /\b(?:falling\s*)?leaves\b|autumn|fall\s*leaves|낙엽|나뭇잎|가을/i], ['fireflies', /\bfire\s*flies|fireflies|firefly|반딧불/i]];
    const cue = /\b(?:add|with|make it|put|turn on|i want|let|effect|falling|everywhere|background|floating|plz|please)\b|효과|내리|떨어지|날리|떠다니|넣어|해\s*줘|해줘|하게|배경|가득|뿌려/i.test(t);
    for (const [k, re] of FXRE) if (re.test(t) && (cue || t.split(/\s+/).length <= 2)) { if (k === 'hearts' && /lives?|목숨|생명/i.test(t)) continue; L.fx = k; look = true; X(FX[k][0] + ' ' + FX[k][1] + ' 효과', FX[k][0] + ' ' + FX[k][2]); break; }
  }
  if (/\b(?:normal|plain|original)\s*(?:style|look)|원래\s*(?:모습|스타일)|스타일\s*(?:을|를)?\s*(?:없애|빼)/i.test(t)) { if (L.style) { delete L.style; look = true; X('원래 스타일', 'normal style'); } }
  else { const SRE = [['neon', /\bneon\b|\bglow(?:ing|y)?\b|네온|빛나게|형광/i], ['retro', /\bretro\b|\bpixel(?:ated|s)?\b|8.?bit|arcade\s*style|old.?school|레트로|픽셀|옛날\s*(?:게임|오락실)|오락실/i], ['pastel', /\bpastel\b|soft\s*colou?rs|cute\s*style|파스텔|부드러운\s*색|귀여운\s*스타일/i]];
    for (const [k, re] of SRE) if (re.test(t)) { L.style = k; look = true; X(STYLES[k][0] + ' ' + STYLES[k][1] + ' 스타일', STYLES[k][0] + ' ' + STYLES[k][2] + ' style'); break; } }
  if (!rules && !look) return null;
  R.ko = K;
  return { rules: rules ? R : null, look: look ? L : null, said };
}
function applyExtras(code, ex) { let c = code; if (ex.rules) c = setRules(c, ex.rules); if (ex.look) c = setLook(c, ex.look); return c; }
const hasScore = code => /id=["'](?:s|ps|sc)["']/.test(String(code));
// "make it more fun" for a 2D game: two extras it doesn't have yet, matched to its theme
function spice2(code, P, K) {
  const R = rulesOf(code), L = lookOf(code), th = P && P.theme >= 0 ? MK_THEMES[P.theme] : null, said = [];
  const fx = th ? ({ Space: 'stars', Ocean: 'bubbles', Winter: 'snow', Spooky: 'fireflies', Music: 'confetti', Cat: 'hearts', Dog: 'hearts', Food: 'confetti', Dino: 'leaves', Animal: 'leaves', Sports: 'confetti' }[th.en] || 'stars') : 'stars';
  const ex = { rules: { ...R, ko: K }, look: { ...L } };
  if (!L.fx) { ex.look.fx = fx; said.push(K ? FX[fx][0] + ' ' + FX[fx][1] + ' 효과' : FX[fx][0] + ' ' + FX[fx][2]); }
  if (hasScore(code) && !R.timer && !R.goal) { ex.rules.timer = 60; said.push(K ? '⏱ 60초 도전' : '⏱ a 60-second challenge'); }
  else if (!L.style) { ex.look.style = 'neon'; said.push(K ? '💡 네온 스타일' : '💡 neon style'); }
  if (!said.length) return null;
  return { code: applyExtras(code, ex), said };
}
// chips after a 2D game: things it doesn't have yet
function editChips2(code, K) {
  const R = rulesOf(code), L = lookOf(code), out = [], A = (ok, ko, en) => { if (ok && out.length < 4) out.push(K ? ko : en); };
  A(!R.timer && hasScore(code), '60초 타이머 넣어줘', 'add a 60 second timer');
  A(!L.fx, '눈 내리게 해줘', 'make it snow');
  A(!L.style, '네온 스타일로', 'make it neon');
  A(!R.goal && hasScore(code), '30점이면 이기게', 'win at 30 points');
  A(true, '더 빠르게', 'make it faster'); A(true, '코드 설명해줘', 'explain the code');
  return out;
}
// ---- coding help ----
const FN_KO = { start: '게임을 처음 상태로 시작해요', reset: '모든 걸 처음으로 되돌려요', step: '한 프레임마다 움직임과 충돌을 계산해요', update: '한 프레임마다 게임 상태를 바꿔요', draw: '화면에 그림을 그려요', loop: '게임을 계속 돌리는 심장이에요 (step → draw를 반복)', upd: '점수판 숫자를 새로 써요', hud: '목숨·점수 표시를 새로 써요', spawn: '적이나 물건을 새로 만들어요', burst: '터지는 파티클 효과를 만들어요', boom: '폭발 파티클을 만들어요', spark: '반짝이는 불꽃을 만들어요', die: '맞거나 떨어졌을 때 목숨을 줄여요', place: '먹이 위치를 정해요', flap: '날개를 쳐서 위로 올라가요', launch: '공을 발사해요', jump: '점프해요', sfx: '효과음을 내요 (coin, hit, jump, win…)', saveBest: '최고 기록을 저장해요', loadBest: '저장된 최고 기록을 불러와요', piece: '다음 블록을 골라요', turn: '블록을 돌려요', lock: '블록을 바닥에 고정해요', ai: '컴퓨터 상대가 어떻게 움직일지 정해요', input: '키보드·터치 입력을 읽어요', cpu: '컴퓨터가 둘 칸을 골라요', deal: '카드를 섞어서 나눠요', flip: '카드를 뒤집어요', power: '파워업을 켜요', bricks: '벽돌 줄을 만들어요', gen: '맵(땅·발판·코인)을 만들어요', msg: '화면에 메시지를 띄워요', go: '입력한 답을 확인해요' };
const FN_EN = { start: 'starts the game fresh', reset: 'puts everything back to the start', step: 'moves things and checks hits once every frame', update: 'changes the game once every frame', draw: 'paints the picture on the screen', loop: 'the heart of the game: runs step → draw again and again', upd: 'writes the score numbers', hud: 'writes lives and score', spawn: 'makes a new enemy or item', burst: 'makes a particle pop', boom: 'makes an explosion', spark: 'makes sparks', die: 'takes a life when you get hit or fall', place: 'picks where the food goes', flap: 'flaps to go up', launch: 'launches the ball', jump: 'jumps', sfx: 'plays a sound (coin, hit, jump, win…)', saveBest: 'saves your best score', loadBest: 'loads your best score', piece: 'picks the next block', turn: 'turns the block', lock: 'locks the block in place', ai: 'decides how the computer player moves', input: 'reads keys and taps', cpu: 'picks the computer\'s square', deal: 'shuffles and deals the cards', flip: 'flips a card', power: 'turns on a power-up', bricks: 'builds the rows of bricks', gen: 'builds the map (ground, platforms, coins)', msg: 'shows a message on screen', go: 'checks your answer' };
function explainCode(code, K) {
  const s = String(code || ''), names = [...new Set([...s.matchAll(/function\s+([A-Za-z_$][\w$]*)\s*\(/g)].map(m => m[1]))];
  const known = names.filter(n => FN_KO[n]).slice(0, 7), lines = s.split('\n').length;
  const parts = known.map(n => `• ${n}() — ${K ? FN_KO[n] : FN_EN[n]}`);
  const extras = [];
  if (/data-echo-speed/.test(s)) extras.push(K ? '• 맨 위 data-echo-speed 스크립트 — 게임 속도예요. 끝의 숫자를 바꿔 보세요(2 = 두 배 빠르게).' : '• the data-echo-speed script at the top — game speed. Change the last number (2 = twice as fast).');
  if (/data-echo-rules/.test(s)) extras.push(K ? '• data-echo-rules 스크립트 — 타이머(초)와 이기는 점수예요. ECHO_RULES의 숫자를 바꿔 보세요.' : '• the data-echo-rules script — timer (seconds) and the winning score. Change the numbers in ECHO_RULES.');
  if (/data-echo-look/.test(s)) extras.push(K ? '• data-echo-look 스크립트 — 눈·별 같은 효과와 스타일이에요. ECHO_LOOK의 fx를 "snow"에서 "hearts"로 바꿔 보세요.' : '• the data-echo-look script — effects like snow and the style. Try changing fx in ECHO_LOOK from "snow" to "hearts".');
  const col = (s.match(/#[0-9a-fA-F]{6}\b/) || [])[0];
  const tip = col ? (K ? `💡 해 보기: 코드에서 ${col}를 찾아 다른 색 코드로 바꾸고 ▶ 실행을 눌러 보세요.` : `💡 Try it: find ${col} in the code, change it to another color code and press ▶ Run.`) : (K ? '💡 해 보기: 숫자 하나를 바꾸고 ▶ 실행을 눌러 무엇이 달라지는지 보세요.' : '💡 Try it: change one number, press ▶ Run and see what changes.');
  return (K ? `🧑‍💻 이 게임 코드는 ${lines}줄이에요. HTML이 화면 틀을 만들고, <style>이 꾸미고, <script>가 게임을 움직여요.\n` : `🧑‍💻 This game's code is ${lines} lines. HTML builds the page, <style> decorates it, and <script> makes the game move.\n`) +
    (parts.length ? (K ? '중요한 함수:\n' : 'The important functions:\n') + parts.join('\n') + '\n' : '') + (extras.length ? extras.join('\n') + '\n' : '') + tip;
}
// 3D games: ELIX writes lines for my-code.js (ELIX never changes that file itself; the kid pastes them)
function codeFor3(t, K) {
  const out = [], X = (line, ko, en) => out.push(line + '   // ' + (K ? ko : en)); let m;
  if ((m = t.match(/(\d{1,3})\s*(?:lives|hearts|목숨|하트|생명)|(?:lives|목숨|생명)\s*(\d{1,3})/i))) X(`game.R.lives = ${+(m[1] || m[2])};`, `목숨 ${+(m[1] || m[2])}개`, `${+(m[1] || m[2])} lives`);
  if (/bonus|extra points|보너스|점수\s*더/i.test(t)) { const n = (t.match(/(\d{1,4})\s*(?:points?|점)/i) || [])[1] || 5; X(`game.on('kill', () => { game.score += ${n}; });`, `적을 터뜨릴 때마다 ${n}점 보너스`, `${n} bonus points for every pop`); }
  if (/say|message|hello|greet|말하|메시지|인사|안녕/i.test(t)) { const q = (t.match(/["“']([^"”']{1,40})["”']/) || [])[1] || (K ? '행운을 빌어요!' : 'Good luck!'); X(`game.on('start', () => game.say(${JSON.stringify(clean(q))}));`, '시작할 때 말풍선', 'a message at the start'); }
  if (/confetti|celebrat|firework|폭죽|축하|색종이/i.test(t)) X(`game.on('win', () => game.burst(0, 2, 0, '#ffd84d', 80));`, '이기면 색종이 펑', 'confetti when you win');
  if (/\bbox(?:es)?\b|block|상자|블록/i.test(t)) X(`game.on('start', () => game.box(0, 1, -8, 2, 2, 2, '#ff66cc'));`, '분홍 상자 하나', 'a pink box');
  if (/emoji|이모지|sticker|그림/i.test(t)) X(`game.on('start', () => game.sprite('🌟', 4, 3, -6, 2));`, '떠 있는 이모지', 'a floating emoji');
  if (!out.length) { X(`game.on('start', () => game.say(${JSON.stringify(K ? '내가 만든 게임!' : 'My own game!')}));`, '시작할 때 말풍선', 'a message at the start'); X(`game.on('kill', () => { game.score += 5; });`, '적을 터뜨리면 5점 더', '5 bonus points per pop'); }
  return (K ? '🧑‍💻 my-code.js 안 function myCode(game) { … } 사이에 이 줄을 붙여 넣고 ▶ 실행을 눌러요:\n' : '🧑‍💻 Paste these lines inside function myCode(game) { … } in my-code.js, then press ▶ Run:\n') + out.join('\n') + (K ? '\n(엘릭스는 my-code.js를 직접 바꾸지 않아요. 내 코드는 내가 지켜요!)' : '\n(ELIX never changes my-code.js itself, so your code stays yours!)');
}
// ---- creativity: fresh game ideas that mix a kind, a place, enemies and a twist ----
function ideas(K, n) {
  const R = a => a[Math.floor(Math.random() * a.length)], out = new Set();
  const maps = K ? ['밤의 도시', '숲속', '사막', '눈나라', '달나라', '성', '해변', '용암', '사탕 나라'] : ['in a city at night', 'in a forest', 'in the desert', 'in the snow', 'on the moon', 'in a castle', 'on the beach', 'in a lava world', 'in candy land'];
  const foes = K ? ['좀비', '로봇', '외계인', '슬라임', '유령', '해골', '공룡', '호박', '닌자', '설인'] : ['zombies', 'robots', 'aliens', 'slimes', 'ghosts', 'skeletons', 'dinosaurs', 'pumpkins', 'ninjas', 'yetis'];
  const twists = K ? ['보스 넣어서', '더블 점프랑', '레벨 5개로', '팀원 봇 3명이랑', '제트팩 달고', '노을 질 때'] : ['with a boss', 'with a double jump', 'with 5 levels', 'with 3 teammate bots', 'with a jetpack', 'at sunset'];
  const kinds = [() => K ? `${R(maps)}에서 ${R(foes)} 물리치는 3D 총 게임 ${R(twists)} 만들어줘` : `make a 3D gun game against ${R(foes)} ${R(maps)} ${R(twists)}`,
    () => K ? `${R(maps)} 장애물 점프 게임 레벨 ${3 + Math.floor(Math.random() * 4)}개 만들어줘` : `make a ${R(['candy', 'lava', 'snow', 'castle', 'moon'])} obby game with ${3 + Math.floor(Math.random() * 4)} levels`,
    () => K ? `${R(maps)}에서 ${R(foes)} 막는 타워 디펜스 게임 만들어줘` : `make a tower defense game against ${R(foes)} ${R(maps)}`,
    () => K ? `${R(['눈', '사막', '용암', '사탕', '해변'])} 맵 카트 레이싱 ${R(['3바퀴', '5바퀴'])} 만들어줘` : `make a kart racing game on a ${R(['snow', 'desert', 'lava', 'candy', 'beach'])} track with ${R(['3', '5'])} laps`,
    () => K ? `${R(foes)}이 나오는 미로 탈출 게임 만들어줘` : `make a 3D maze escape game with ${R(foes)}`,
    () => K ? `${R(['눈나라', '달나라', '사탕 나라', '해변', '사막'])}에서 하는 ${R(['야구', '볼링', '미니 골프', '테니스', '양궁', '탁구', '배드민턴'])} 게임 만들어줘` : `make a ${R(['baseball', 'bowling', 'mini golf', 'tennis', 'archery', 'ping pong', 'volleyball'])} game ${R(['in the snow', 'on the moon', 'in candy land', 'on the beach', 'at night'])}`,
    () => K ? R(['해적 게임 만들어줘', '드래곤 게임 만들어줘', '슈퍼히어로 게임 만들어줘', '농장 지키기 게임 만들어줘']) : R(['make a pirate game', 'make a dragon game', 'make a superhero game', 'make a farm game']),
    () => K ? `${R(['우주', '바다', '공룡', '고양이', '핼러윈', '음악'])} ${R(['뱀 게임', '벽돌 깨기', '플래피 게임', '피하기 게임', '카드 짝 맞추기'])} 만들어줘` : `make a ${R(['space', 'ocean', 'dino', 'cat', 'halloween', 'music'])} ${R(['snake game', 'brick breaker', 'flappy game', 'dodge game', 'memory game'])}`];
  for (let i = 0; i < 30 && out.size < (n || 3); i++) out.add(R(kinds)());
  return [...out];
}

// ===================== ELIX makes any game: sports, honest look-alikes, "not X", questions first, and every game different =====================
// sports with their own engine mode (genre 'sport'): the word, the sport, a skin, names
const SPORT3 = [
  ['softball', 'baseball', 'softball', /soft\s*ball|소프트\s*볼/i, '소프트볼', 'Softball', '🥎'],
  ['cricket', 'baseball', 'cricket', /cricket|크리켓/i, '크리켓', 'Cricket', '🏏'],
  ['baseball', 'baseball', '', /base\s*-?\s*ball|home\s*runs?|\bbatting\b|\bbatter\b|\bpitcher\b|tee\s*-?\s*ball|야구|홈런|타자|투수/i, '야구', 'Baseball', '⚾'],
  ['bowling', 'bowling', '', /bowling|볼링/i, '볼링', 'Bowling', '🎳'],
  ['golf', 'golf', '', /golf|putt(?:ing|\s*putt)?\b|골프|퍼팅/i, '미니 골프', 'Mini Golf', '⛳'],
  ['pingpong', 'tennis', 'pingpong', /ping\s*-?\s*pong|table\s*tennis|탁구/i, '탁구', 'Ping-Pong', '🏓'],
  ['badminton', 'tennis', 'badminton', /badminton|shuttle\s*cock|배드민턴/i, '배드민턴', 'Badminton', '🏸'],
  ['volleyball', 'tennis', 'volleyball', /volley\s*ball|배구/i, '배구', 'Volleyball', '🏐'],
  ['tennis', 'tennis', '', /tennis|테니스/i, '테니스', 'Tennis', '🎾'],
  ['darts', 'archery', 'darts', /\bdarts?\b|다트/i, '다트', 'Darts', '🎯'],
  ['archery', 'archery', '', /archery|bow\s*(?:and|&)\s*arrows?|\barrows?\s*game|양궁|활\s*쏘기|활쏘기|활\s*게임/i, '양궁', 'Archery', '🏹']];
function sport3(t) { for (const s of SPORT3) if (s[3].test(t)) return { key: s[0], sport: s[1], skin: s[2], ko: s[4], en: s[5], e: s[6] }; return null; }
const sportName = (r, K) => { const s = SPORT3.find(x => x[1] === r.sport && x[2] === (r.skin || '')) || SPORT3.find(x => x[1] === r.sport); return s ? (K ? s[4] : s[5]) : (K ? '스포츠' : 'Sports'); };
const SPORT_HOW = { baseball: [' 투수가 던진 공이 오면 클릭이나 스페이스로 쳐요. 일찍 치면 왼쪽, 늦게 치면 오른쪽! 담장을 넘기면 홈런, 아웃 3개면 이닝 끝.', ' When the pitch comes, swing with click or Space. Early goes left, late goes right! Over the fence is a home run; 3 outs ends the inning.'],
  bowling: [' 자리 잡고 클릭, 방향에 클릭, 힘에 클릭! 굴러갈 때 ← → 로 휘게 해요. 엘릭스 봇 점수를 넘겨요.', ' Click for your spot, the aim, then the power! While it rolls, ← → curves it. Beat the ELIX bot\'s score.'],
  golf: [' 마우스를 누르고 아래로 당겼다 놓으면 쳐요. 적은 타수로 홀에 넣어요!', ' Press, pull the mouse down and let go to putt. Sink every hole in as few strokes as you can!'],
  tennis: [' WASD로 움직이고, 공이 가까이 오면 클릭이나 스페이스로 쳐요. 노란 동그라미가 공이 떨어질 곳이에요.', ' Move with WASD and hit with click or Space when the ball comes close. The yellow ring shows where it lands.'],
  archery: [' 마우스로 조준하고 클릭! 바람을 보고 반대쪽을 조금 겨눠요. 라운드마다 목표 점수를 넘겨요.', ' Aim with the mouse and click! Watch the wind and aim a little the other way. Beat the target score each round.'] };
const SPORT_LVW = { baseball: ['이닝', 'innings'], bowling: ['프레임', 'frames'], golf: ['홀', 'holes'], tennis: ['세트', 'sets'], archery: ['라운드', 'rounds'] };
const sportLv = (r, K) => { const w = SPORT_LVW[r.sport] || ['판', 'rounds'], n = r.levels || 3; return K ? `${w[0]} ${n}개` : `${n} ${w[1]}`; };
const sportEmoji = r => { const s = SPORT3.find(x => x[1] === r.sport && x[2] === (r.skin || '')); return s ? s[6] : '🏅'; };
// things ELIX has no real block for yet: it builds the closest game and says so (never a quiet swap)
const ALIKE = [
  [/ice\s*hockey|field\s*hockey|\bhockey\b(?!\s*table)|아이스\s*하키|필드\s*하키|하키/i, '3d soccer game on snow', '하키 스틱은 아직 없어서, 얼음 위 축구로 만들었어요: 공을 몰아서 빨간 골대에 넣어요. ⛸️', 'I don\'t have hockey sticks yet, so I made soccer on ice: dribble the ball into the red goal. ⛸️'],
  [/american\s*football|\brugby\b|미식\s*축구|럭비/i, '3d soccer game', '미식축구 공은 아직 없어서, 같은 팀 경기인 축구로 만들었어요.', 'I don\'t have an American football yet, so I made the closest team game: soccer.'],
  [/hand\s*ball|핸드볼/i, '3d soccer game', '핸드볼은 아직 없어서 축구로 만들었어요(손 대신 발!).', 'No handball yet, so it\'s soccer (feet instead of hands!).'],
  [/dodge\s*ball|피구/i, '3d blaster game with enemy bots', '피구 공은 아직 없어서, 빨간 팀을 맞히는 블래스터 팀전으로 만들었어요.', 'No dodgeballs yet, so it\'s a team blaster: tag the red team.'],
  [/boxing|karate|taekwondo|wrestling|sumo|judo|kung\s*fu|복싱|권투|태권도|가라테|레슬링|씨름|유도|쿵푸/i, 'fighting game', '격투 게임으로 만들었어요: 둘이 겨루는 2D 대결이에요.', 'I made it a fighting game: a 2D one-on-one match.'],
  [/\bski(?:ing)?\b|snow\s*board|sledding|\bsled\b|스키|스노\s*보드|썰매/i, '3d kart racing game in the snow', '스키는 아직 없어서, 눈 덮인 코스를 달리는 레이스로 만들었어요. 🎿', 'No skis yet, so it\'s a race down a snowy track. 🎿'],
  [/swimming|\bswim\b|수영/i, '3d kart racing game on the beach', '수영은 아직 없어서, 해변 레이스로 만들었어요.', 'Swimming isn\'t in yet, so it\'s a beach race.'],
  [/surfing|\bsurf\b|서핑/i, '3d kart racing game on the beach', '서핑 보드는 아직 없어서, 해변 레이스로 만들었어요. 🏄', 'No surfboards yet, so it\'s a beach race. 🏄'],
  [/cycling|bicycle|\bbikes?\b|\bbmx\b|자전거/i, '3d kart racing game', '자전거 대신 카트로 달리는 레이스예요.', 'It\'s a race with karts instead of bikes.'],
  [/horse\s*rac|horse\s*riding|경마|승마/i, '3d kart racing game in the desert', '말은 아직 없어서, 사막 트랙 레이스로 만들었어요.', 'No horses yet, so it\'s a desert track race.'],
  [/skate\s*board|roller\s*skat|스케이트\s*보드|인라인/i, '3d obby game on rooftops in the city', '스케이트보드는 아직 없어서, 도시 지붕을 뛰어넘는 장애물 코스로 만들었어요.', 'No skateboards yet, so it\'s a rooftop jump course in the city.'],
  [/marathon|sprint|hurdles?|running\s*race|track\s*and\s*field|달리기|육상|마라톤|허들/i, '3d parkour time trial', '달리기 시합으로 만들었어요: 시간을 재는 파쿠르 코스예요.', 'I made it a running race: a timed parkour course.'],
  [/gymnastics|체조/i, '3d obby game', '체조는 장애물 점프 코스로 만들었어요.', 'Gymnastics became a jump course.'],
  [/climbing|bouldering|암벽|클라이밍|등반/i, '3d obby game with a spiral tower course', '나선 탑을 오르는 클라이밍 코스로 만들었어요. 🧗', 'I made a climbing course up a spiral tower. 🧗'],
  [/pirates?|해적/i, '3d blaster game on the beach against skeletons with a boss', '해적 게임! 해변에서 해골 해적 선원들과 싸워요. 🏴‍☠️', 'A pirate game! Fight a crew of skeleton pirates on the beach. 🏴‍☠️'],
  [/dragons?|드래곤|(?<![가-힣])용(?!암|기|사|돈|감|량|품|도|어|해)/i, '3d blaster game in lava against dinos with a big boss', '드래곤 게임! 용암 땅에서 공룡 드래곤들과 커다란 보스를 물리쳐요. 🐉', 'A dragon game! Beat the dino-dragons and a giant boss in the lava lands. 🐉'],
  [/super\s*heroes?|superhero|히어로|슈퍼\s*영웅/i, '3d blaster game in the city with a jetpack and a boss', '슈퍼히어로처럼 제트팩으로 날면서 도시를 지켜요! 🦸', 'Fly with a jetpack like a superhero and save the city! 🦸'],
  [/police|cops?\b|car\s*chase|경찰|추격/i, '3d kart racing game in the city at night', '경찰 추격전 느낌의 밤 도시 레이스예요. 🚓', 'A night city race, like a police chase. 🚓'],
  [/farm(?:ing)?\b|농장|농사/i, '3d tower defense game in the forest against slimes', '농장을 지키는 게임! 타워를 세워서 슬라임 벌레들이 밭에 못 오게 막아요. 🌽', 'A farm game! Build towers to keep the slime bugs away from your crops. 🌽'],
  [/fishing|\bfish(?:es)?\s*game|낚시/i, 'ocean clicker game', '낚시 클리커로 만들었어요: 눌러서 물고기를 잡고, 도우미를 사요. 🎣', 'I made a fishing clicker: tap to catch fish and buy helpers. 🎣'],
  [/cooking|\bchef\b|bakery|restaurant|요리|셰프|빵집|식당/i, 'food clicker game', '요리 클리커로 만들었어요: 눌러서 음식을 만들고, 도우미를 사요. 🍳', 'I made a cooking clicker: tap to cook and buy kitchen helpers. 🍳'],
  [/\bpets?\b|puppy|강아지|애완/i, 'cat memory game', '귀여운 동물 짝 맞추기 게임으로 만들었어요. 🐾', 'I made a cute animal matching game. 🐾'],
  [/chess|checkers|체스|장기|바둑|오목/i, 'tic tac toe game', '체스는 아직 없어서, 엘릭스랑 두는 틱택토로 만들었어요.', 'Chess isn\'t in yet, so it\'s tic-tac-toe against ELIX.'],
  [/\bquiz\b|math\s*game|퀴즈|수학\s*게임/i, 'number guessing game', '숫자 맞추기 게임으로 만들었어요. 🔢', 'I made a number guessing game. 🔢']];
// game kinds a kid might say "not …" about
const KINDS = SPORT3.map(s => [s[0], s[3]]).concat([['soccer', /soccer|football|축구/i], ['basketball', /basket\s*ball|\bhoops?\b|농구/i], ['racing', /kart|racing|\brace\b|레이싱|카트|경주/i],
  ['obby', /obby|parkour|장애물|파쿠르|점프\s*맵/i], ['maze', /\bmaze\b|\bescape\b|미로|탈출/i], ['defense', /tower\s*defen[cs]e|타워\s*디펜스|디펜스/i], ['space', /space\s*shoot|spaceship|우주선/i],
  ['shooter', /shoot(?:ing|er)\s*game|\bfps\b|총\s*게임|슈팅/i], ['platformer', /platformer|adventure|플랫포머|모험/i], ['snake', /\bsnake\b|뱀/i], ['tetris', /tetris|block\s*stack|테트리스|블록\s*쌓기/i], ['flappy', /flappy|플래피/i], ['fighting', /fight(?:ing)?\s*game|격투/i]]);
const NEG_BEFORE = /(?:\bnot|\bno|\bisn'?t|\bwasn'?t|\bnever|\binstead\s+of|\brather\s+than|\bnot\s+a|\bnot\s+an|\bnot\s+the)\s*(?:a\s+|an\s+|the\s+)?$/i, NEG_AFTER = /^\s*(?:게임)?\s*(?:이|가)?\s*(?:말고|아니고|아니라|아니야|아닌데|아니|대신)/;
function negKinds(t) { // → { neg: [kind words], rest: text without them } or null
  const neg = []; let rest = t;
  for (const [k, re] of KINDS) { const g = new RegExp(re.source, 'gi'); let m; while ((m = g.exec(t))) { const before = t.slice(Math.max(0, m.index - 14), m.index), after = t.slice(m.index + m[0].length, m.index + m[0].length + 10);
    if (NEG_BEFORE.test(before) || NEG_AFTER.test(after)) { neg.push(k); rest = rest.replace(m[0], ' '); } } }
  if (!neg.length) return null;
  rest = rest.replace(/(?:\bnot|\bno|\bisn'?t|\bwasn'?t|\binstead\s+of|\brather\s+than)\s*(?:a\s+|an\s+|the\s+)?(?=\s|[,.!?]|$)/gi, ' ').replace(/(?:말고|아니고|아니라|아니야|아닌데|대신)/g, ' ').replace(/\s+/g, ' ').trim();
  return { neg, rest };
}
const KIND_NAME = { en: { soccer: 'soccer', basketball: 'basketball', racing: 'racing', obby: 'an obby', maze: 'a maze', defense: 'tower defense', space: 'a space shooter', shooter: 'a shooter', platformer: 'a platformer', snake: 'snake', tetris: 'block stacking', flappy: 'flappy', fighting: 'a fighting game' },
  ko: { soccer: '축구', basketball: '농구', racing: '레이싱', obby: '장애물 점프', maze: '미로', defense: '타워 디펜스', space: '우주선 게임', shooter: '슈팅 게임', platformer: '모험 게임', snake: '뱀 게임', tetris: '블록 쌓기', flappy: '플래피', fighting: '격투 게임' } };
const kindName = (k, K) => { const s = SPORT3.find(x => x[0] === k); return s ? (K ? s[4] : s[5].toLowerCase()) : KIND_NAME[K ? 'ko' : 'en'][k] || k; };

// every new game is a little different: a fresh map seed, and ELIX picks what the kid did not say
const RND = a => a[Math.floor(Math.random() * a.length)];
const VARY_MAPS = { blaster: ['city', 'forest', 'desert', 'snow', 'moon', 'castle', 'beach', 'lava', 'candy'], obby: ['candy', 'lava', 'snow', 'moon', 'castle', 'city', 'desert', 'forest', 'beach'], racer: ['forest', 'snow', 'desert', 'beach', 'candy', 'lava', 'moon', 'city'],
  defense: ['forest', 'desert', 'snow', 'castle', 'beach', 'lava', 'candy'], space: ['moon', 'lava', 'candy', 'snow'], soccer: ['forest', 'city', 'beach', 'snow', 'moon', 'candy', 'desert'], basketball: ['city', 'beach', 'snow', 'moon', 'candy', 'forest'],
  sport: ['city', 'forest', 'desert', 'snow', 'beach', 'candy', 'castle'], adventure: ['forest', 'candy', 'snow', 'desert', 'lava', 'castle'], trial: ['city', 'candy', 'snow', 'desert', 'forest', 'lava'], wall: ['castle', 'forest', 'snow', 'desert', 'lava', 'moon'] };
const VARY_ENEMY = { blaster: ['robot', 'zombie', 'alien', 'slime', 'skeleton', 'dino', 'spider', 'pumpkin', 'bee', 'ninja', 'yeti'], defense: ['slime', 'robot', 'zombie', 'spider', 'skeleton', 'bee', 'pumpkin', 'yeti'], space: ['alien', 'robot', 'bots'], wall: ['zombie', 'robot', 'skeleton', 'slime', 'yeti', 'ninja'] };
const COLORS3 = ['#3fc6d9', '#ff6fae', '#ffd84d', '#8ee05a', '#b28bff', '#ff8c42', '#4d96ff', '#e63946', '#2ec4b6', '#f72585'];
function vary3(r, rd, t, vague) {
  const said = rd.set, K = r.lang === 'ko', picked = [], P = (ko, en) => picked.push(K ? ko : en), G = r.genre === 'sport' ? 'sport' : r.goal === 'fight' || !r.goal ? r.genre : r.goal;
  r.seed = 1 + Math.floor(Math.random() * 999998);
  if (!said.color) r.color = RND(COLORS3);
  if (G === 'escape') return picked; // a maze keeps its spooky night castle
  const halloween = /halloween|할로윈/i.test(t), zombie = /zombie|좀비/i.test(t);
  if (!said.map && VARY_MAPS[G] && !halloween) { r.map = RND(VARY_MAPS[G]); P(NAMES3.map.ko[r.map] + ' 맵', NAMES3.map.en[r.map] + ' map'); }
  if (!said.time && !zombie && !halloween && r.map !== 'moon') { const x = Math.random(); r.time = x < 0.55 ? 'day' : x < 0.8 ? 'sunset' : 'night'; if (r.time !== 'day') P(r.time === 'night' ? '밤 🌙' : '노을 🌇', r.time === 'night' ? 'night 🌙' : 'sunset 🌇'); }
  if (!said.enemy && VARY_ENEMY[G] && !/\b(?:robot|droid)s?\b|로봇/i.test(t) && !halloween) { r.enemy = RND(VARY_ENEMY[G]); P('적: ' + NAMES3.enemy.ko[r.enemy], NAMES3.enemy.en[r.enemy] + ' enemies'); }
  if (vague) { // a twist nobody asked for, so two kids get two different games
    const tw = [
      [G === 'blaster' && !said.doubleJump, () => { r.doubleJump = true; P('더블 점프', 'double jump'); }], [G === 'blaster' && !said.jetpack, () => { r.jetpack = true; P('제트팩', 'a jetpack'); }],
      [G === 'blaster' && !said.weapons, () => { r.weapons = ['blaster', RND(['shotgun', 'laser', 'rocket', 'freeze'])]; P('무기 2개', 'a second weapon'); }], [G === 'blaster' && !said.bots, () => { r.bots = 2; P('팀원 봇 2명', '2 teammate bots'); }],
      [G === 'blaster', () => { r.enemyIQ = 2; P('똑똑한 적', 'smarter enemies'); }], 
      [(G === 'obby' || G === 'trial') && !said.course, () => { r.course = RND(['zigzag', 'tower', 'rooftops']); P({ zigzag: '지그재그 코스', tower: '나선 탑 코스', rooftops: '지붕 코스' }[r.course], r.course + ' course'); }],
      [G === 'obby' && !said.doubleJump, () => { r.doubleJump = true; P('더블 점프', 'double jump'); }], [(G === 'obby' || G === 'adventure') && !said.coins, () => { r.coins = 3; P('코인 가득', 'lots of coins'); }],
      [G === 'racer' && !said.laps, () => { r.laps = RND([2, 4, 5]); P(r.laps + '바퀴', r.laps + ' laps'); }], [G === 'space' && !said.levels, () => { r.levels = RND([2, 4, 5]); P('레벨 ' + r.levels + '개', r.levels + ' levels'); }],
      [G === 'defense' && !said.money, () => { r.money = 260; P('시작 코인 260', '260 starting coins'); }], [G === 'sport' && !said.levels, () => { r.levels = r.sport === 'bowling' ? RND([3, 10]) : RND([2, 4, 5]); P((K ? '' : '') + r.levels + (K ? '판' : ' rounds'), r.levels + ' rounds'); }],
      [!said.look && Math.random() < 0.25, () => { r.look = RND(['neon', 'toon']); P(r.look === 'neon' ? '네온 ✨' : '만화 모습', r.look === 'neon' ? 'neon look ✨' : 'cartoon look'); }],
      [(G === 'blaster' || G === 'space' || G === 'defense') && !said.boss && !r.boss, () => { r.boss = true; P('보스', 'a boss'); }], [r.genre === 'blaster' && r.boss && !said.bossSize, () => { r.bossSize = 3; P('거대 보스', 'a giant boss'); }]].filter(x => x[0]);
    for (let i = 0; i < 2 && tw.length; i++) tw.splice(Math.floor(Math.random() * tw.length), 1)[0][1]();
  }
  return picked;
}

// questions first: on a short "make a 3d shooting game" ELIX asks a few quick things, like a designer would
let ASK = null;
const ASKQ = {
  blaster: [['🗺️', '어디에서 싸울까요?', 'Where does it happen?', ['🏙️ 도시', '🌲 정글', '❄️ 눈나라', '🌙 달나라', '🏰 성', '🌋 용암', '🍭 사탕 나라', '🏖️ 해변'], ['🏙️ City', '🌲 Jungle', '❄️ Snow', '🌙 Moon', '🏰 Castle', '🌋 Lava', '🍭 Candy', '🏖️ Beach']],
    ['👾', '누구랑 싸워요?', 'Who are the bad guys?', ['🧟 좀비', '🤖 로봇', '👽 외계인', '🥷 닌자', '🦖 공룡', '👻 유령', '🎃 여러 종류 섞어서'], ['🧟 Zombies', '🤖 Robots', '👽 Aliens', '🥷 Ninjas', '🦖 Dinos', '👻 Ghosts', '🎃 All kinds mixed']],
    ['⚡', '특별한 힘은 뭐로 할까요?', 'What special power do you get?', ['🎒 제트팩', '⤒ 더블 점프', '🗡️ 검', '🚀 로켓', '🔫 무기 전부', '🤖 팀원 봇 3명'], ['🎒 Jetpack', '⤒ Double jump', '🗡️ Sword', '🚀 Rocket launcher', '🔫 All weapons', '🤖 3 teammate bots']],
    ['🏆', '어떻게 이겨요?', 'How do you win?', ['👑 레벨 3개와 보스', '♾️ 끝없는 생존', '🗝️ 미로 탈출', '🧱 벽 쌓고 크리스탈 지키기'], ['👑 3 levels and a boss', '♾️ Endless survival', '🗝️ Escape a maze', '🧱 Build walls, guard the crystal']],
    ['🔥', '얼마나 어렵게?', 'How hard?', ['😊 쉽게', '😎 보통', '🔥 어렵게'], ['😊 Easy', '😎 Normal', '🔥 Hard']]],
  space: [['🗺️', '어디를 날아요?', 'Where do you fly?', ['🌙 달나라', '🌋 용암 세상', '🍭 사탕 나라', '❄️ 얼음 세상'], ['🌙 Moon', '🌋 Lava world', '🍭 Candy land', '❄️ Ice world']],
    ['👾', '누가 쳐들어와요?', 'Who is attacking?', ['👽 외계인', '🤖 로봇', '🔴 빨간 함대'], ['👽 Aliens', '🤖 Robots', '🔴 Red team fleet']],
    ['🏆', '어떻게 이겨요?', 'How do you win?', ['👑 마지막에 보스', '레벨 5개', '♾️ 끝없이', '❤️ 목숨 5개'], ['👑 A boss at the end', '5 levels', '♾️ Endless', '❤️ 5 lives']],
    ['🔥', '얼마나 어렵게?', 'How hard?', ['😊 쉽게', '😎 보통', '🔥 어렵게'], ['😊 Easy', '😎 Normal', '🔥 Hard']]],
  racer: [['🗺️', '어디에서 달려요?', 'Where is the track?', ['🌲 숲', '❄️ 눈나라', '🏜️ 사막', '🏖️ 해변', '🍭 사탕 나라', '🌋 용암', '🌙 달나라', '🏙️ 도시'], ['🌲 Forest', '❄️ Snow', '🏜️ Desert', '🏖️ Beach', '🍭 Candy', '🌋 Lava', '🌙 Moon', '🏙️ City']],
    ['🏎️', '누구랑 달려요?', 'Who do you race?', ['🏁 혼자 달리기 (시간 기록)', '상대 3명', '상대 7명'], ['🏁 Race alone (beat the clock)', '3 rivals', '7 rivals']],
    ['🔄', '몇 바퀴?', 'How many laps?', ['3바퀴', '5바퀴', '9바퀴'], ['3 laps', '5 laps', '9 laps']],
    ['🌇', '언제 달려요?', 'What time of day?', ['☀️ 낮', '🌇 노을', '🌙 밤', '✨ 네온'], ['☀️ Day', '🌇 Sunset', '🌙 Night', '✨ Neon']]],
  obby: [['🗺️', '어떤 세상이에요?', 'What kind of world?', ['🍭 사탕 나라', '🌋 용암', '❄️ 눈나라', '🌙 달나라', '🏰 성', '🏙️ 도시', '🏜️ 사막'], ['🍭 Candy', '🌋 Lava', '❄️ Snow', '🌙 Moon', '🏰 Castle', '🏙️ City', '🏜️ Desert']],
    ['🧱', '코스 모양은?', 'What shape is the course?', ['🧱 기본 코스', '↔️ 지그재그', '🌀 나선 탑', '🏙️ 지붕 점프'], ['🧱 Classic', '↔️ Zigzag', '🌀 Spiral tower', '🏙️ Rooftops']],
    ['⚡', '뭘 넣을까요?', 'What should it have?', ['⤒ 더블 점프', '🎒 제트팩', '🪙 코인 더 많이', '🔫 블래스터', '👾 적 넣어줘'], ['⤒ Double jump', '🎒 Jetpack', '🪙 More coins', '🔫 A blaster', '👾 Enemies on the course']],
    ['🏆', '어떻게 이겨요?', 'How do you win?', ['🏁 레벨 3개 깃발까지', '⏱️ 타임 어택', '💎 보석 모험과 보스'], ['🏁 3 levels to the flag', '⏱️ Time trial', '💎 Gem adventure with a boss']]]
};
const ASK_ANY = /^(?:🎲\s*)?(?:you\s*(?:choose|pick|decide)|surprise\s*me|random|any|whatever|idk|i\s*don'?t\s*know|네가\s*(?:골라|정해)(?:\s*줘)?|너가\s*(?:골라|정해)(?:\s*줘)?|아무거나|랜덤|몰라|상관\s*없어)[\s!.~?]*$/i;
const ASK_GO = /^(?:⚡\s*)?(?:just\s*(?:make|build|do)\s*it|make\s*it\s*now|skip|go|start|done|that'?s\s*(?:it|all)|그냥\s*만들어(?:\s*줘)?|바로\s*만들어(?:\s*줘)?|이제\s*만들어(?:\s*줘)?|건너뛰기|됐어|시작)[\s!.~?]*$/i;
function askChips(q, K) { return q[K ? 3 : 4].concat([K ? '🎲 네가 골라' : '🎲 You choose', K ? '⚡ 그냥 만들어' : '⚡ Just make it']); }
function askSay(K, first) {
  const qs = ASKQ[ASK.g], q = qs[ASK.step], n = `(${ASK.step + 1}/${qs.length})`;
  return (first ? (K ? `좋아요, ${ASK.what} 만들어 볼게요! 딱 원하는 게임이 되게 몇 가지만 물어볼게요. 버튼을 누르거나 직접 써도 돼요. ` : `Cool, ${ASK.what}! A few quick questions so I make exactly your game. Tap a button or type your own idea. `) : '') + `${q[0]} ${K ? q[1] : q[2]} ${n}`;
}
function askStart(t, p3, K) {
  const r = p3.recipe, g = r.goal === 'fight' ? r.genre : null;
  ASK = { base: t, g, step: 0, ans: [], at: Date.now(), K, what: K ? { blaster: '3D 슈팅 게임', space: '3D 우주선 게임', racer: '3D 레이싱', obby: '3D 장애물 점프' }[g] : { blaster: 'a 3D shooting game', space: 'a 3D space shooter', racer: 'a 3D race', obby: 'a 3D obby' }[g] };
  return { say: askSay(K, true), chips: askChips(ASKQ[g][0], K), asking: true };
}
function shouldAsk(t, p3, st) {
  if (!p3 || st.code || st.recipe || p3.said.length || p3.surprise) return false;
  if (!(MK_ASK.test(t) || /만들|\bwant\b/i.test(t))) return false;
  if (/\b(?:just|right\s*now|quick(?:ly)?|now|asap)\b|바로|그냥|빨리|당장/i.test(t)) return false;
  const r = p3.recipe; return r.goal === 'fight' && !!ASKQ[r.genre] && t.length < 60;
}
function askStep(t, st) {
  const K = ASK.K, qs = ASKQ[ASK.g], q = qs[ASK.step];
  let go = ASK_GO.test(t), picked = '';
  if (!go) { if (ASK_ANY.test(t)) { picked = RND(q[K ? 3 : 4]); ASK.ans.push(picked); } else ASK.ans.push(t); ASK.step++; }
  if (!go && ASK.step < qs.length) return { say: (picked ? (K ? `🎲 "${picked}"로 골랐어요! ` : `🎲 I picked "${picked}"! `) : (K ? '좋아요! ' : 'Got it! ')) + askSay(K), chips: askChips(qs[ASK.step], K), asking: true };
  const text = ASK.base + ' ' + ASK.ans.join(' '), answered = ASK.ans.length; ASK = null;
  const p3 = pick3(text, true); if (!p3) return null;
  p3.answered = answered; return { p3 };
}

// The reply to one message. st = { code, params } of the project now.
// Returns { say, code?, params?, chips?, gallery?, smart? } — smart: true means "only Smart ELIX can do this".
// kids type fast: fix small spelling slips in English words ELIX knows ("zombi", "socer", "obbie", "laval")
const VOCAB = ('zombie zombies robot robots alien aliens slime slimes ghost ghosts skeleton skeletons dinosaur spider spiders pumpkin pumpkins ninja ninjas yeti yetis ' +
  'soccer football escape maze haunted blaster shooter shooting racing racer kart karts defense defence tower towers obby obstacle parkour space spaceship ' +
  'forest desert snow castle beach lava candy city moon night sunset daytime neon cartoon boss bigger smaller harder easier faster slower ' +
  'jetpack double jump levels level weapons weapon shotgun laser rocket rockets freeze sword teammates teammate rivals enemies enemy story coins trees rocks hearts shields ' +
  'gravity music powerups lives minutes seconds make create build game ' +
  'shoot shoots shot jumps jumping hops hopping bounce bounces flies flying wings floats tough strong weak giant huge tiny small little purple green yellow orange black white brown called named custom monster monsters own spits throws lasers fireball fireballs ' +
  'shop store buy soldier soldiers basketball hoop hoops platformer adventure survival survive wall walls parkour trial sports ' +
  'baseball softball cricket bowling golf tennis badminton volleyball archery darts hockey rugby pingpong innings holes rounds pirate pirates dragon dragons ' +
  'clicker clickers snake flappy breakout brick bricks breaker memory tetris dodge guess guessing number fighting fighter tic tac toe blocks block stacking cooking fishing farming quiz puppy skiing skating surfing swimming boxing karate pitcher batter ' +
  'gold golden flame flames chest form farm cards card pulling goals goal heroes').split(' ');
function lev(a, b) { // edit distance where swapping two letters counts as one slip
  if (Math.abs(a.length - b.length) > 2) return 9; const D = []; for (let i = 0; i <= a.length; i++) { D.push([i]); for (let j = 1; j <= b.length; j++) D[i][j] = i ? 0 : j; }
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) { const cst = a[i - 1] === b[j - 1] ? 0 : 1; D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + cst); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) D[i][j] = Math.min(D[i][j], D[i - 2][j - 2] + 1); }
  return D[a.length][b.length]; }
function fixTypos(t) { // never touch the kid's own words: a story, a name, or anything in quotes
  const m = /(?:\bstory\b|\bcall(?:ed)?\b|\bname(?:d)?\b|\btitle\b|이야기|스토리|이름|["“«]|(?:^|\s)['‘])/i.exec(t);
  if (m) return fixTypos(t.slice(0, m.index)) + t.slice(m.index);
  return t.replace(/[A-Za-z]{4,}/g, w => { const lw = w.toLowerCase(); if (VOCAB.includes(lw)) return w; let best = null, bd = 9;
    for (const v of VOCAB) { if (v[0] !== lw[0]) continue; const d = lev(lw, v); if (d < bd) { bd = d; best = v; } }
    return best && (bd === 1 || bd === 2 && lw.length >= 5 && (lw.length >= 7 || lw.slice(0, 3) === best.slice(0, 3))) && best[0] === lw[0] ? best : w; });
}
// your own enemy from words: base kind, colour, size, speed, toughness, jump / fly / shoot, a name
function myEnemy3(t, r) {
  let base = null; for (const [k, re] of ENEMY3) if (k !== 'bots' && re.test(t)) { base = k; break; }
  if (!base) base = r.enemy && r.enemy !== 'mix' && r.enemy !== 'bots' ? r.enemy : /\bblob|goo|젤리/i.test(t) ? 'slime' : 'slime';
  const me = { base };
  const col = findColor(t); if (col) me.color = col;
  me.size = /\b(?:giant|huge|enormous|massive)\b|거대|엄청\s*큰/i.test(t) ? 1.8 : /\b(?:big|large|chunky|fat)\b|큰|커다란/i.test(t) ? 1.4 : /\b(?:tiny|mini|little)\b|아주\s*작은|조그만/i.test(t) ? 0.6 : /\bsmall\b|작은/i.test(t) ? 0.8 : 1;
  me.speed = /\b(?:super ?fast|very fast|lightning)\b|엄청\s*빠른/i.test(t) ? 1.8 : /\b(?:fast|quick|speedy|zooms?)\b|빠른|빨리/i.test(t) ? 1.4 : /\b(?:slow|sleepy|lazy)\b|느린|느릿/i.test(t) ? 0.6 : 1;
  me.hp = /\b(?:tough|strong|tanky|armou?red|hard to (?:beat|kill|pop))\b|튼튼|강한|단단/i.test(t) ? 2 : /\b(?:weak|fragile|easy)\b|약한/i.test(t) ? 0.6 : 1;
  if (/\b(?:jumps?|jumping|hops?|hopping|bounc\w*)\b|점프|뛰는|뛰어|통통/i.test(t)) me.jump = true;
  if (/\b(?:fly|flies|flying|wings?|floats?)\b|날아|나는|날개/i.test(t)) me.fly = true;
  if (/\b(?:shoots?|shooting|spits?|throws?|lasers?|fireballs?)\b|쏘는|쏴|던지|발사/i.test(t)) me.shoot = true;
  const nm = t.match(/\b(?:called|named)\s+["“']?([^"”'.,!]{1,20})/i) || t.match(/이름(?:은|는|이)?\s*["“']?([^"”'.,!]{1,20}?)["”']?\s*(?:이야|야|이에요|예요|로|으로|$)/);
  if (nm) me.name = clean(nm[1].trim()).slice(0, 20);
  return me;
}
// what is in the game right now, from recipe.json
function describe3(r, K) {
  const N = (k, v) => NAMES3[k][K ? 'ko' : 'en'][v] || v, out = [];
  if (r.genre === 'sport') { out.push((K ? '종류: ' : 'Kind: ') + sportEmoji(r) + ' ' + sportName(r, K)); out.push((K ? '맵: ' : 'Map: ') + N('map', r.map) + (r.time !== 'day' ? ' · ' + (K ? { night: '밤', sunset: '노을' }[r.time] : r.time) : '')); out.push(sportLv(r, K)); if (r.story) out.push('📖 ' + r.story); return out.join(' · '); }
  out.push((K ? '종류: ' : 'Kind: ') + (r.goal === 'adventure' ? (K ? '보석 모험 (보스 있음)' : 'platform adventure with a boss') : r.goal === 'wall' ? (K ? '벽 쌓고 지키기' : 'build walls and defend') : r.goal === 'trial' ? (K ? '파쿠르 타임 어택' : 'parkour time trial') : r.goal === 'soccer' ? (K ? '축구' : 'soccer') : r.goal === 'basketball' ? (K ? '농구' : 'basketball') : r.goal === 'escape' ? (K ? '미로 탈출' : 'maze escape') : N('genre', r.genre)));
  out.push((K ? '맵: ' : 'Map: ') + N('map', r.map) + (r.time !== 'day' ? ' · ' + (K ? { night: '밤', sunset: '노을' }[r.time] : r.time) : '') + (r.look !== 'normal' ? ' · ' + r.look : ''));
  if (r.genre === 'blaster' && r.goal !== 'soccer' && r.goal !== 'basketball' || r.genre === 'defense') out.push((K ? '적: ' : 'Enemies: ') + N('enemy', r.enemy) + (r.boss ? (K ? ' + 보스' : ' + boss') : ''));
  if (r.genre === 'blaster' && r.goal !== 'soccer' && r.goal !== 'basketball') out.push((K ? '무기: ' : 'Weapons: ') + (r.goal === 'escape' && !r.armed && r.weapons.join() === 'blaster' ? (K ? '없음 (도망쳐요!)' : 'none (run!)') : r.weapons.map(w => K ? ({ blaster: '블래스터', shotgun: '산탄총', laser: '레이저', rocket: '로켓', freeze: '얼음 광선', sword: '검' }[w] || w) : w).join(', ')));
  if (r.bots) out.push((K ? '팀원 ' : 'Teammates: ') + r.bots);
  if (r.goal === 'soccer' || r.goal === 'basketball' || r.genre === 'racer') out.push((K ? '상대 ' : 'Rivals: ') + r.rivals);
  out.push(r.levels ? (K ? '레벨 ' + r.levels + '개' : r.levels + ' levels') : (K ? '끝없는 모드' : 'endless'));
  if (r.extras && Object.keys(r.extras).length) out.push((K ? '놓은 것: ' : 'Extras: ') + Object.entries(r.extras).map(([k, v]) => v + ' ' + k).join(', '));
  if (r.story) out.push('📖 ' + r.story);
  return out.join(' · ');
}
function reply(text, st) {
  const t = fixTypos(String(text || '').trim()), K = isKo(t); st = st || {};
  if (!t) return null;
  if (ASK && (Date.now() - ASK.at > 15 * 60e3 || st.recipe || st.code)) ASK = null;
  if (ASK && !st._inner) {
    const newReq = GAMEW.test(t) && (genre3(t) || sport3(t) || (pick(t) || {}).kind) && !ASK_ANY.test(t) && !ASK_GO.test(t);
    if (newReq) ASK = null;
    else { const a = askStep(t, st); if (a && a.p3) { const p3 = a.p3; return { say: (p3.K ? '✅ 대답대로 만들었어요!\n' : '✅ Built from your answers!\n') + plan3(p3.recipe, p3.K) + '\n' + say3new(p3), recipe: p3.recipe, newGame: true, chips: next3(p3.recipe, p3.K), K: p3.K }; } if (a) return a; }
  }
  if (st.history && st.history.length && /what did (?:we|i) (?:change|ask|do)|what have we (?:changed|done)|(?:show|list) (?:the )?(?:changes|history)|뭐\s*바꿨|지금까지\s*(?:뭐|바꾼)|바꾼\s*(?:거|것)|기록\s*보여/i.test(t)) {
    const h = st.history.slice(-5).map((v, i) => (i + 1) + ') ' + (v.why || '?'));
    return { say: (K ? '최근에 바꾼 것:\n' : 'Recent changes:\n') + h.join('\n') + (K ? '\n"되돌려"라고 하면 마지막 것을 취소해요.' : '\nSay "undo" to take back the last one.') + (st.recipe ? '\n' + (K ? '지금 게임: ' : 'Your game now: ') + describe3(st.recipe, K) : ''), chips: st.recipe ? next3(st.recipe, K) : undefined }; }
  if (st.recipe && /^(?:what(?:'s| is) in (?:my|the|this) game|what did (?:we|you|i) (?:make|change|add)|describe (?:my|the|this) game|show (?:me )?(?:my|the) (?:game|recipe))|지금\s*게임|뭐\s*(?:넣었|바꿨|만들었)|게임\s*설명|어떤\s*게임이야/i.test(t)) {
    const n = (st.history || []).length; return { say: (K ? '지금 게임: ' : 'Your game now: ') + describe3(st.recipe, K) + (n ? (K ? ` (지금까지 ${n}번 바꿨어요.)` : ` (You've changed it ${n} times.)`) : ''), chips: next3(st.recipe, K) }; }
  if (/^(?:undo|undo (?:it|that)|go back|take (?:it|that) back|put it back|never ?mind|되돌려(?:\s*줘)?|다시\s*되돌려|취소(?:해\s*줘|해)?|아까(?:로|처럼)\s*(?:돌려|해)?(?:\s*줘)?|전으로\s*(?:돌려|가)(?:\s*줘)?)[\s!.~?]*$/i.test(t)) return { undo: true, say: '', chips: st.recipe ? next3(st.recipe, K) : undefined };
  if (/^(?:hi|hey|hello|yo|sup|안녕|하이|ㅎㅇ|헬로|엘릭스야?)[\s!.~?]*$/i.test(t)) return { say: SAY(K, '안녕하세요! 오늘은 어떤 게임을 만들어 볼까요? 😄', 'Hi! What game should we make today? 😄'), chips: chips(K), gallery: !st.code };
  if (/^(?:help|what can you do|how does this work|\?)|도와|뭐\s*할\s*수|어떻게\s*해|도움말|사용법/i.test(t)) return { say: helpText(K), chips: st.recipe ? chips3(st.recipe, K) : st.code ? editChips(K) : chips(K) };
  if (/^(?:thanks?|thank you|thx|ty|고마워|감사|땡큐)/i.test(t)) return { say: SAY(K, '천만에요! 또 바꾸고 싶은 게 있으면 말해 줘요. 🙌', 'You\'re welcome! Tell me if you want to change anything else. 🙌'), chips: st.code ? editChips(K) : chips(K) };
  // ---- creativity and coding help (request #235) ----
  if (/\b(?:give me|any|some|got|need|new)\s+(?:game\s+)?ideas?\b|\bideas?\s*(?:please|plz|for a game)?\s*[?!.]*$|what (?:game )?should i (?:make|build)|i(?:'m| am)? (?:bored|out of ideas)|inspire me|(?:다른\s*|새\s*)?아이디어\s*(?:줘|좀|있어|내\s*줘|추천)?\s*[?!.]*$|아이디어\s*(?:줘|좀|있어|내\s*줘|추천)|뭐\s*(?:만들까|만들지|만들면)|무슨\s*게임\s*(?:만들|할까)|심심해/i.test(t) && !/name|이름/i.test(t)) {
    const list = ideas(K, 3); return { say: (K ? '💡 이런 건 어때요? 마음에 드는 걸 누르면 바로 만들어요. 섞어서 말해도 돼요!\n' : '💡 How about one of these? Tap one and I\'ll make it. You can mix ideas too!\n') + list.map(x => '• ' + x).join('\n'), chips: [...list, K ? '다른 아이디어' : 'more ideas'] }; }
  if ((st.code || st.recipe) && /\b(?:explain|teach me|walk me through|how does (?:the|this|my) (?:code|game) work|what does (?:the|this) code do|read the code)\b|코드\s*(?:를|을|좀)?\s*(?:설명|알려|가르쳐|읽어)|코딩\s*(?:을|를)?\s*(?:가르쳐|알려)|이\s*코드\s*뭐|어떻게\s*작동/i.test(t) && !(st.recipe && /my-code|write|써\s*줘|만들어\s*줘/i.test(t))) {
    if (st.recipe) return { say: (K ? '🧑‍💻 3D 게임은 파일 세 개로 돼요:\n• recipe.json — 게임의 선택들(장르, 맵, 적, 레벨…). 제가 말로 바꾸는 곳이에요.\n• engine.js — 레시피를 보고 3D 게임을 움직이는 엔진이에요.\n• my-code.js — 나만의 코드를 쓰는 곳이에요. "목숨 5개 코드 써줘", "적 터뜨리면 보너스 코드"처럼 말하면 붙여 넣을 줄을 써 줄게요.\n' : '🧑‍💻 A 3D game is three files:\n• recipe.json — the game\'s choices (kind, map, enemies, levels…). That\'s what I change when you talk.\n• engine.js — the engine that reads the recipe and runs the 3D game.\n• my-code.js — your own code. Say "write code for 5 lives" or "code for bonus points" and I\'ll write lines to paste.\n') + (K ? '지금 레시피: ' : 'Your recipe now: ') + describe3(st.recipe, K), chips: [K ? '목숨 5개 코드 써줘' : 'write code for 5 lives', K ? '이기면 폭죽 코드 써줘' : 'write code for confetti when I win', K ? '적 터뜨리면 보너스 10점 코드' : 'code for 10 bonus points per pop'] };
    return { say: explainCode(st.code, K), chips: editChips2(st.code, K) }; }
  if (st.recipe && /\b(?:write|give me|show me|make)\s+(?:me\s+)?(?:the\s+|some\s+)?code\b|\bcode\s+(?:for|that|to)\b|my-code|코드\s*(?:로|를|좀)?\s*(?:써|짜|만들어|알려)|코드\s*써줘|(?:보너스|목숨|폭죽|인사|상자|이모지)[^.]*코드/i.test(t)) return { say: codeFor3(t, K), chips: [K ? '목숨 5개 코드 써줘' : 'write code for 5 lives', K ? '시작할 때 "가자!" 말하는 코드' : 'code that says "Let\'s go!" at the start', K ? '코드 설명해줘' : 'explain the code'] };
  // ---- 3D games (Zany Engine) ----
  if (st.recipe && /\b(?:name ideas?|ideas? for (?:a|the) name|suggest (?:a )?names?|what should i call it|good names?|description|describe it for|help me publish|publish)\b|이름\s*(?:추천|지어|뭐로|아이디어)|설명\s*(?:써|만들|추천)|올리고\s*싶|출시|발표/i.test(t) && !/\b(?:call it|name it)\b/i.test(t)) {
    const pb = pub3(st.recipe); return { say: (K ? '📝 이름 아이디어: ' : '📝 Name ideas: ') + pb.names.map(n => '“' + n + '”').join(', ') + '\n' + (K ? '설명: ' : 'Description: ') + pb.desc + '\n' + (K ? '마음에 드는 이름을 누르면 바꿔요. 📤 올리기를 누르면 표지 그림과 이 설명이 같이 가요.' : 'Tap a name to use it. Press 📤 Publish and the cover picture and this description go with it.'), chips: pb.names.map(n => (K ? '이름을 "' + n + '"' + (((c0 => c0 >= 0xAC00 && c0 <= 0xD7A3 && (c0 - 0xAC00) % 28 && (c0 - 0xAC00) % 28 !== 8)(n.charCodeAt(n.length - 1))) ? '으로' : '로') + ' 바꿔' : 'call it ' + n)), K }; }
  // "make my own enemy: a purple slime that jumps" → recipe.myEnemy
  const me3 = /\b(?:my own|custom|new|design (?:a|my)|make (?:a|my) (?:own )?)\s*(?:enemy|enemies|monster|monsters|bad ?guys?|baddies?|villain)\b|내\s*(?:가\s*만든\s*)?(?:적|몬스터)|(?:적|몬스터)\s*(?:을|를)?\s*(?:직접\s*)?만들/i.test(t);
  if (me3 && st.recipe) {
    const g = st.recipe.genre;
    if (!(g === 'blaster' && st.recipe.goal !== 'soccer' && st.recipe.goal !== 'basketball' || g === 'defense' || st.recipe.goal === 'adventure')) return { say: SAY(K, '내 적 만들기는 3D 블래스터, 미로 탈출, 타워 디펜스 게임에서 돼요. 이 게임에는 적이 다르게 나와요(축구는 상대 팀, 레이싱은 다른 카트).', 'Your own enemy works in 3D blaster, maze escape and tower defense games. This kind has no monsters to change (soccer has a rival team, racing has other karts).'), chips: next3(st.recipe, K) };
    const me = myEnemy3(t, st.recipe); const nr = JSON.parse(JSON.stringify(st.recipe)); nr.myEnemy = me; nr.enemy = me.base;
    const bits = []; const X = (ko, en) => bits.push(K ? ko : en);
    if (me.size > 1) X('크게', 'big'); if (me.size < 1) X('작게', 'small'); if (me.speed > 1) X('빠르게', 'fast'); if (me.speed < 1) X('느리게', 'slow'); if (me.hp > 1) X('튼튼하게', 'tough'); if (me.hp < 1) X('약하게', 'weak');
    if (me.jump) X('점프', 'jumps'); if (me.fly) X('날아다녀요', 'flies'); if (me.shoot) X('쏴요', 'shoots');
    return { say: (K ? '👾 새 적을 만들었어요: ' : '👾 Made your enemy: ') + (me.name ? '“' + me.name + '” — ' : '') + (K ? (NAMES3.enemy.ko[me.base] || me.base) : (NAMES3.enemy.en[me.base] || me.base)) + (me.color ? ' 🎨' : '') + (bits.length ? ' (' + bits.join(', ') + ')' : '') + SAY(K, '. 오른쪽에서 만나 보세요!', '. Meet it on the right!'), recipe: nr, chips: [SAY(K, '적을 더 크게', 'make the enemy bigger'), SAY(K, '보스 추가해', 'add a boss'), SAY(K, '적 더 많이', 'more enemies')], K };
  }
  // "baseball, not basketball" / "농구 말고 야구": drop the kind they don't want and build the one they do
  const ng = !st._inner && negKinds(t);
  if (ng) {
    const names = ng.neg.map(k => kindName(k, K)).join(', '), rest = ng.rest.replace(/^(?:a|an|the|it'?s|it\s+is|i\s+said|make\s+(?:a|an|it)?)\s+/i, '').trim();
    const sorry = K ? `앗, 미안해요! ${names}${josa(names) === '을' ? '을' : '를'} 원한 게 아니었군요. ` : `Oops, sorry! Not ${names}. `;
    const want = rest && (sport3(rest) || genre3(rest) || ALIKE.some(a => a[0].test(rest)) || (pick(rest) || {}).kind);
    if (want) { const r2 = reply(K ? rest + (GAMEW.test(rest) ? '' : ' 게임') + ' 만들어줘' : 'make a ' + rest + (GAMEW.test(rest) ? '' : ' game'), Object.assign({}, st, { _inner: 1 })); if (r2 && (r2.recipe || r2.code)) { r2.say = sorry + r2.say; return r2; } }
    if (st.recipe || st.code || !rest) return { say: sorry + (K ? '그럼 어떤 게임으로 할까요? 아래에서 고르거나 써 주세요.' : 'Which game should it be? Pick one below or type it.'), chips: K ? ['⚾ 야구 게임', '🎳 볼링 게임', '⛳ 미니 골프 게임', '🎾 테니스 게임', '🏹 양궁 게임', '⚽ 축구 게임'] : ['⚾ baseball game', '🎳 bowling game', '⛳ mini golf game', '🎾 tennis game', '🏹 archery game', '⚽ soccer game'] };
  }
  // a game ELIX has no block for yet: build the closest one and say so
  if (!st._alike && (MK_ASK.test(t) || /만들|\bwant\b/i.test(t) || GAMEW.test(t) && !st.code && !st.recipe) && (!st.code && !st.recipe || GAMEW.test(t)) && !sport3(t) && !(genre3(t) || {}).strong) {
    const al = ALIKE.find(a => a[0].test(t)), p2 = al && pick(t);
    if (al && !(p2 && p2.kind && SPECIFIC_2D.includes(p2.kind) && !/fight|격투/i.test(al[1]))) {
      const r2 = reply(K ? t.replace(al[0], ' ') + ' ' + al[1] + ' 만들어줘' : 'make ' + t.replace(MK_ASK, '$1').replace(al[0], ' ') + ' ' + al[1], Object.assign({}, st, { _alike: 1 }));
      if (r2 && (r2.recipe || r2.code)) { r2.say = (K ? al[2] : al[3]) + '\n' + r2.say; if (r2.recipe) r2.recipe.lang = K ? 'ko' : 'en'; return r2; }
    }
  }
  const p3 = pick3(t, !st.recipe && !st.code);
  if (p3 && !st._inner && !st._alike && shouldAsk(t, p3, st)) return askStart(t, p3, K);
  if (p3 && !(st.code && !GAMEW.test(t) && !(MK_ASK.test(t) && (genre3(t) || {}).strong))) {
    if (st.recipe) { for (const k of ['time', 'look', 'color']) if (p3.recipe[k] === defaults3(p3.recipe.genre)[k] && st.recipe[k] != null && !p3.said.length) p3.recipe[k] = st.recipe[k]; }
    if (me3 && (p3.recipe.genre === 'blaster' || p3.recipe.genre === 'defense' || p3.recipe.goal === 'adventure')) { const me = myEnemy3(t, p3.recipe); p3.recipe.myEnemy = me; p3.recipe.enemy = me.base; }
    return { say: plan3(p3.recipe, K) + '\n' + say3new(p3), recipe: p3.recipe, newGame: true, chips: next3(p3.recipe, K), K };
  }
  const new2d = st.recipe && GAMEW.test(t) && /\b(?:make|create|build|want|new)\b|만들|새\s*게임/i.test(t) && (() => { const q = pick(t); return q && !q.menu; })();
  if (st.recipe && !new2d) {
    const e = edit3(t, st.recipe);
    if (e) return { say: say3edit(e), recipe: e.same ? undefined : e.recipe, chips: next3(e.recipe, K), K };
    if (/\bsound|mute|소리|음소거/i.test(t)) return { say: SAY(K, '오른쪽 위 ⚙️ 설정에서 효과음과 음악을 켜고 끌 수 있어요.', 'Turn sound and music on or off in ⚙️ Settings at the top right.'), chips: chips3(st.recipe, K) };
    if (/\bpause|멈춤|일시\s*정지/i.test(t)) return { say: SAY(K, '⏸ 버튼이나 P 키로 멈출 수 있어요.', 'Press ⏸ or the P key to pause.'), chips: chips3(st.recipe, K) };
    const why = why3(t, st.recipe, K); if (why) return { say: why, chips: chips3(st.recipe, K), smart: /my-code|Smart ELIX|똑똑한/.test(why) };
    return { say: SAY(K, '그건 아직 혼자서는 못 바꿔요. 이런 걸 말해 보세요: 맵(도시·숲·사막·눈·달·성·해변·용암·사탕), 밤/낮/노을, 네온, 적 종류(호박·벌·닌자·설인·여러 종류도), 보스(더 크게), 검, 스토리, 더블 점프, 제트팩, 레벨 수, 팀원 봇, 무기, 더 어렵게/쉽게, 빠르게/느리게, 색, 이름. my-code.js에 직접 코드를 써도 되고, "똑똑한 엘릭스"를 켜면 더 많이 할 수 있어요.', 'I can\'t do that one on my own yet. Try: a map (city, forest, desert, snow, moon, castle, beach, lava, candy), night/day/sunset, neon, enemy type (pumpkins, bees, ninjas, yetis or a mix), a boss (or a bigger boss), a sword, a story, double jump, jetpack, number of levels, teammate bots, weapons, harder/easier, faster/slower, a color, a name. You can also write code in my-code.js, or turn on Smart ELIX.'), chips: chips3(st.recipe, K), smart: true };
  }
  let p = pick(t);
  if (p && st.code && !p.app && !GAMEW.test(t)) p = null; // "make the enemies faster" changes the open game
  if (p && p.menu && st.code) p = null;
  if (p && p.menu) return { say: SAY(K, '좋아요! 어떤 게임을 만들까요? 아래에서 고르거나 "우주 뱀 게임"처럼 주제를 섞어도 돼요.', 'Sure! Which game? Pick one below, or mix in a theme like "space snake game".'), gallery: true, smart: true };
  if (p) {
    p.speed = 1; const code = build(p);
    return { say: SAY(K, `"${p.title}"${p.app || /게임$/.test(p.title) ? '' : ' 게임'}${josa(p.app || /게임$/.test(p.title) ? p.title : '게임')} 만들었어요! 오른쪽에서 바로 해 보세요. 코드는 가운데에 있어요. 바꾸고 싶은 걸 말해 줘요.`, `I made "${p.title}"! Try it on the right. The code is in the middle. Tell me what to change.`), code, params: p, chips: editChips2(code, K) };
  }
  if (!st.code) return { say: SAY(K, '음, 어떤 게임인지 조금만 더 알려 줄래요? 예를 들면: 스포츠(야구, 볼링, 골프, 테니스, 양궁, 축구, 농구), 슈팅, 레이싱, 장애물 점프, 미로 탈출, 타워 디펜스, 우주선… 주제를 섞어도 돼요("해적 게임", "용암에서 하는 볼링"). 아래에서 골라도 돼요!', 'Hmm, tell me a little more about the game? For example: a sport (baseball, bowling, golf, tennis, archery, soccer, basketball), a shooter, a race, an obby, a maze escape, tower defense, a space shooter… You can mix in a topic too ("a pirate game", "bowling on the moon"). Or pick one below!'), gallery: true, chips: K ? ['⚾ 야구 게임', '🏴‍☠️ 해적 게임', '🎳 볼링 게임', '🧟 좀비 게임'] : ['⚾ baseball game', '🏴‍☠️ pirate game', '🎳 bowling game', '🧟 zombie game'], smart: true };
  // ---- changes to the game that's open ----
  const P = st.params, code = st.code, out = (say, c, np) => ({ say, code: c, params: np || P, chips: editChips2(c || code, K) });
  if (/(?:normal|regular|original) speed|원래\s*속도|보통\s*속도/i.test(t)) return out(SAY(K, '속도를 원래대로 돌렸어요.', 'Back to normal speed.'), tune(code, 1));
  const faster = /\bfaster\b|speed (?:it )?up|more speed|\bharder\b|too slow|빠르게|빨리|더\s*빨|빠르|어렵게|더\s*어렵|너무\s*느려/i.test(t), slower = /\bslower\b|slow (?:it )?down|\beasier\b|too fast|느리게|천천히|느리|쉽게|더\s*쉽|너무\s*빨라/i.test(t);
  if (faster || slower) {
    const sp = speedOf(code), ns = Math.max(0.3, Math.min(3, faster ? sp * 1.3 : sp / 1.3));
    if (Math.abs(ns - sp) < 0.01) return out(SAY(K, faster ? '이미 가장 빠른 속도예요!' : '이미 가장 느린 속도예요!', faster ? 'It\'s already as fast as it goes!' : 'It\'s already as slow as it goes!'), code);
    return out(SAY(K, `${faster ? '더 빠르게' : '더 느리게'} 했어요! 지금 속도는 ${Math.round(ns * 100)}%예요. 코드 맨 위의 숫자를 직접 바꿔도 돼요.`, `Made it ${faster ? 'faster' : 'slower'}! Speed is now ${Math.round(ns * 100)}%. You can also change the number at the top of the code.`), tune(code, ns), P && { ...P, speed: Math.round(ns * 100) / 100 });
  }
  const ex = readExtras(t, code, K);
  if (ex) {
    if (ex.rules && ex.rules.goal && !hasScore(code)) return out(SAY(K, '이 게임에는 점수판이 없어서 "몇 점이면 이기기"는 못 넣어요. 타이머나 효과는 돼요!', 'This game has no score board, so a winning score won\'t work here. A timer or effects will!'), code);
    return out(SAY(K, `넣었어요: ${ex.said.join(', ')}! 오른쪽에서 해 보세요. 코드 아래쪽 data-echo 스크립트의 숫자를 직접 바꿔도 돼요.`, `Done: ${ex.said.join(', ')}! Try it on the right. You can change the numbers in the data-echo script at the bottom of the code too.`), applyExtras(code, ex));
  }
  if (/\b(?:cool(?:er)?|fun(?:ner)?|more\s*fun|better|awesome|epic|exciting|crazier|surprise me|improve|upgrade)\b|재밌게|재미있게|더\s*재밌|멋지게|더\s*멋|신나게|업그레이드|화려하게|대박|깜짝/i.test(t)) {
    const sp = spice2(code, P, K); if (sp) return out(SAY(K, `제가 골라서 넣었어요: ${sp.said.join(', ')}! 마음에 안 들면 "되돌려"나 버전에서 예전 걸 고르세요.`, `I picked these: ${sp.said.join(', ')}! Don't like it? Pick an older one under Versions.`), sp.code);
    return out(SAY(K, '효과, 스타일, 도전 규칙이 벌써 다 들어 있어요! 이번엔 "바다 테마로", "더 빠르게", "보라색으로", 아니면 "아이디어 줘"로 새 게임은 어때요?', 'It already has effects, a style and a challenge! Try "ocean theme", "faster", "make it purple", or "give me ideas" for a new game.'), code);
  }
  let m = t.match(/(?:call it|name it|rename(?: it)?(?: to)?|title(?: it)?|change the (?:name|title) to)\s*[:"“']?\s*(.+?)["”']?[.!]*$/i) || t.match(/(?:이름|제목)(?:을|를|은|는)?\s*["“']?(.+?)["”']?\s*(?:으로|로|라고)\s*(?:바꿔|해|지어|정해)/);
  if (m && m[1].trim()) {
    const nt = clean(m[1].trim()).slice(0, 40), esc = mkEsc(nt);
    const c2 = code.replace(/<title>[^<]*<\/title>/i, '<title>' + esc + '</title>').replace(/<h1>[^<]*<\/h1>/i, '<h1>' + esc + '</h1>');
    return out(SAY(K, `이름을 "${nt}"(으)로 바꿨어요!`, `Renamed it to "${nt}"!`), c2, P && { ...P, title: nt });
  }
  const ncol = findColor(t);
  if (ncol && P && P.col && (/colou?r|make it|change|paint|색|바꿔|으로|로\s*해/i.test(t) || t.split(/\s+/).length <= 2)) {
    if (ncol.toLowerCase() === P.col.toLowerCase()) return out(SAY(K, '이미 그 색이에요!', 'It\'s already that color!'), code);
    const c2 = code.split(P.col).join(ncol);
    if (c2 === code) return out(SAY(K, '코드에서 원래 색을 찾지 못했어요. 직접 고친 부분이 있나 봐요. 색 코드(#로 시작)를 직접 바꿔 보세요.', 'I couldn\'t find the old color in the code (maybe you changed it). Try changing the color code that starts with # yourself.'), code);
    return out(SAY(K, '색을 바꿨어요! 🎨', 'Changed the color! 🎨'), c2, { ...P, col: ncol });
  }
  const thi = MK_THEMES.findIndex(x => x.re.test(t));
  if (thi >= 0 && P && P.kind && /theme|make it|change|turn it|instead|테마|바꿔|으로|로\s*해|버전/i.test(t)) {
    const g = (P.app ? MK_APPS : MK_GAMES)[P.kind], th = MK_THEMES[thi];
    const np = { ...P, theme: thi, title: P.app ? P.title : (K ? th.ko + ' ' + g.ko : th.en + ' ' + g.en) };
    const keep = c => { let o = c; const r0 = rulesOf(code), l0 = lookOf(code); if (Object.keys(r0).length) o = setRules(o, r0); if (Object.keys(l0).length) o = setLook(o, l0); return tune(o, speedOf(code)); };
    return { ...out(SAY(K, `${th.ko} 테마로 다시 만들었어요! ${th.e} (손으로 고친 부분은 바뀌었어요. '버전'에서 예전 것으로 돌아갈 수 있어요.)`, `Rebuilt it with the ${th.en} theme! ${th.e} (Changes you typed yourself were replaced. Use Versions to go back.)`), keep(build(np)), np) };
  }
  if (/\bscores?\b|points?|점수/i.test(t) && !/remove|빼/i.test(t)) return out(SAY(K, '이 게임은 이미 점수와 최고 기록을 보여 줘요! 맨 위를 보세요. 다른 걸 바꿔 볼까요?', 'This game already keeps a score and your best! Look at the top. Want to change something else?'), code);
  if (/\bsound|music|mute|소리|음악|음소거/i.test(t)) return out(SAY(K, '오른쪽 위 🔊 버튼으로 소리를 켜고 끌 수 있어요.', 'The 🔊 button at the top right turns the sound on and off.'), code);
  if (/\bpause|멈춤|일시\s*정지/i.test(t)) return out(SAY(K, '⏸ 버튼이나 P 키로 멈출 수 있어요.', 'Press the ⏸ button or the P key to pause.'), code);
  return { say: SAY(K, '그건 아직 혼자서는 못 바꿔요. 이런 건 할 수 있어요: 더 빠르게 · 더 느리게 · 색 · 테마 · 이름 · 60초 타이머 · "30점이면 이기게" · 눈/별/비눗방울/색종이/하트/낙엽/반딧불 효과 · 네온/레트로/파스텔 스타일 · 화면 크게 · 더 재밌게 · 코드 설명. 코드를 직접 고치거나, "똑똑한 엘릭스"를 켜면 더 많이 바꿀 수 있어요.', 'I can\'t change that on my own yet. I can do: faster · slower · color · theme · name · a 60 second timer · "win at 30 points" · snow/stars/bubbles/confetti/hearts/leaves/fireflies · neon/retro/pastel style · bigger screen · make it more fun · explain the code. You can edit the code yourself, or turn on Smart ELIX for more.'), chips: editChips(K), smart: true };
}

// ---- 3D builder helper: "add 5 trees", "remove all zombies" ----
const KO_T = { 나무: 'tree', 소나무: 'pine', 야자수: 'palm', 꽃: 'flower', 덤불: 'bush', 버섯: 'mushroom', 울타리: 'fence', 바위: 'rock', 돌: 'rock', 수정: 'crystal', 구름: 'cloud', 동전: 'coin', 코인: 'coin', 하트: 'heart', 보물: 'chest', 상자: 'crate', 좀비: 'zombie', 적: 'zombie', 파이터: 'fighter', 집: 'cottage', 가게: 'shop', 학교: 'school', 성: 'keep', 텐트: 'tent', 등대: 'lighthouse', 풍차: 'windmill', 우물: 'well', 선인장: 'cactus', 호박: 'pumpkin', 해바라기: 'sunflower', 벤치: 'bench', 가로등: 'streetlight', 분수: 'fountain', 모닥불: 'campfire', 깃발: 'flag', 자동차: 'car', 차: 'car', 트럭: 'truck', 버스: 'bus', 보트: 'boat', 배: 'boat', 비행기: 'plane', 로켓: 'rocket', 강아지: 'dog', 개: 'dog', 고양이: 'cat', 소: 'cow', 돼지: 'pig', 양: 'sheep', 말: 'horse', 닭: 'chicken', 오리: 'duck', 토끼: 'bunny', 펭귄: 'penguin', 블록: 'block', 벽: 'wall', 램프: 'lamp', 횃불: 'torch', 점프대: 'jump', 용암: 'lava', 물: 'water', 산: 'mountain', 언덕: 'hill', 체크포인트: 'check' };
const NUMS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, some: 5, few: 3, lots: 12, many: 12, 한: 1, 하나: 1, 두: 2, 둘: 2, 세: 3, 셋: 3, 네: 4, 넷: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10, 많이: 12, 몇: 4 };
function findType(t, TYPES) {
  const s = ' ' + t.toLowerCase() + ' ';
  for (const [ko, k] of Object.entries(KO_T).sort((a, b) => b[0].length - a[0].length)) if (s.includes(ko) && TYPES[k]) return k;
  let best = null, bl = 0;
  for (const [k, v] of Object.entries(TYPES)) for (const w of [k, v.name.toLowerCase()]) {
    const re = new RegExp('\\b' + w.replace(/[^a-z ]/g, '') + '(?:e?s)?\\b');
    if (w.length > bl && re.test(s)) { best = k; bl = w.length; }
  }
  return best;
}
function world(text, TYPES) {
  const t = String(text || '').trim(), K = isKo(t); if (!t) return null;
  const sky = /\bnight\b|밤/i.test(t) ? 'night' : /\bsunset\b|노을|저녁/i.test(t) ? 'sunset' : /\b(?:day|daytime|morning)\b|낮|아침/i.test(t) ? 'day' : null;
  if (sky && /\b(?:make|change|turn|set|sky)\b|바꿔|하늘|으로|로\s*해|만들어/i.test(t)) return { op: 'sky', sky, K };
  const type = findType(t, TYPES);
  if (/\b(?:remove|delete|clear|erase|get rid of)\b|지워|없애|삭제|빼/i.test(t)) {
    if (!type) return { say: SAY(K, '무엇을 지울까요? 예: "좀비 다 지워줘"', 'What should I remove? Like: "remove all zombies"') };
    return { op: 'remove', type, K };
  }
  if (type && (/\b(?:add|put|place|make|build|give|spawn|more)\b|넣어|놓아|추가|만들어|심어|더\s/i.test(t) || /\d/.test(t))) {
    let n = 1; const d = t.match(/\d+/); if (d) n = +d[0]; else for (const [w, v] of Object.entries(NUMS)) if (new RegExp('(?:^|\\s)' + w + '(?:\\s|개|마리|그루|대|채|$)', 'i').test(' ' + t + ' ')) { n = v; break; }
    return { op: 'add', type, n: Math.max(1, Math.min(30, n)), K };
  }
  if (/\b(?:how many|count)\b|몇\s*개|몇\s*마리/i.test(t) && type) return { op: 'count', type, K };
  return { say: SAY(K, '3D 게임에서는 이런 걸 도와줄 수 있어요: "나무 5그루 넣어줘", "좀비 3마리 추가해", "동전 10개 놓아줘", "바위 다 지워줘", "밤으로 바꿔". 코드로 게임을 만들고 싶으면 내 게임 → 새 게임 → 💻 코드로 만들기를 눌러요.', 'In a 3D game I can: "add 5 trees", "put 3 zombies", "add 10 coins", "remove all rocks", "make it night". To make a game with code, go to My games → New game → 💻 Code it with ELIX.') };
}

// ---- Smart ELIX: an optional AI model that runs on this computer (WebGPU). Nothing you type leaves it;
// the model file is downloaded once from the model library and kept by the browser. ----
const TIERS = {
  small: { size: '~1.2 GB', ids: ['Qwen3.5-2B-q4f16_1-MLC', 'Qwen3-1.7B-q4f16_1-MLC', 'Qwen2.5-Coder-1.5B-Instruct-q4f16_1-MLC'], re: /Qwen3\.5-2B.*q4f16|Qwen3-1\.7B.*q4f16|Qwen2\.5-Coder-1\.5B.*q4f16/ },
  coder: { size: '~1.7 GB', ids: ['Qwen2.5-Coder-3B-Instruct-q4f16_1-MLC', 'Qwen2.5-3B-Instruct-q4f16_1-MLC'], re: /Qwen2\.5-Coder-3B.*q4f16|Qwen2\.5-3B.*q4f16/ }
};
const AI = { ready: false, loading: false, engine: null, model: '', prog: 0, err: '', tier: 'small' };
let WEBLLM = null;
async function aiLib() { if (WEBLLM) return WEBLLM; WEBLLM = await import('https://esm.run/@mlc-ai/web-llm@0.2'); return WEBLLM; }
function aiPick(list, tier) { const T = TIERS[tier] || TIERS.small; for (const id of T.ids) if (list.includes(id)) return id; return list.find(x => T.re.test(x)) || T.ids[0]; }
const smart = {
  TIERS, state: AI,
  supported: () => !!(navigator.gpu || window.ECHO_MOCK),
  async start(tier, onProg) {
    if (AI.ready || AI.loading) return AI.ready; AI.tier = tier || AI.tier; AI.err = ''; AI.loading = true; AI.prog = 0;
    try {
      if (window.ECHO_MOCK) { AI.engine = window.ECHO_MOCK; AI.model = 'test model'; }
      else {
        if (!navigator.gpu) throw new Error('nogpu');
        const w = await aiLib(), list = ((w.prebuiltAppConfig && w.prebuiltAppConfig.model_list) || []).map(m => m.model_id), id = aiPick(list, AI.tier);
        AI.engine = await w.CreateMLCEngine(id, { initProgressCallback: p => { AI.prog = p.progress || 0; onProg && onProg(AI.prog, p.text || ''); } }, { context_window_size: 16384 });
        AI.model = id;
      }
      AI.ready = true;
    } catch (e) { AI.ready = false; const s = String((e && e.message) || e); AI.err = s === 'nogpu' ? 'nogpu' : /memory|device lost|GPUDevice/i.test(s) ? 'memory' : /fetch|network|import|Failed/i.test(s) ? 'net' : s.slice(0, 160); }
    AI.loading = false; return AI.ready;
  },
  stop() { try { AI.engine && AI.engine.unload && AI.engine.unload(); } catch {} AI.engine = null; AI.ready = false; },
  // ask: makes a new game, or changes the open one. onText(partial) shows progress. Returns { say, code? }.
  // opts.file ('my-code.js') + opts.context: edit one JavaScript file of a 3D engine game instead of a whole HTML game.
  async ask(text, code, onText, opts) {
    if (!AI.ready) throw new Error('not ready');
    if (opts && opts.file) return askFile(text, code || '', onText, opts);
    const K = isKo(text), edit = !!code && !pick(text);
    const sys = `You are ELIX, a friendly game-making helper inside Zany Studio, a kids' game site. You help a child make small browser games.
Rules: reply in the same language as the child (Korean → polite 해요체). Keep words short and kind. Never ask for or repeat names, ages, schools, addresses or other personal details. No scary, violent-gore, romantic or grown-up content. Never use outside files, images, libraries, fonts or network requests: everything inline in one HTML file, works offline.
${edit ? PATCH_RULES : 'Reply with ONE short sentence, then ONE complete self-contained HTML file in a single ```html block (inline CSS and JavaScript, a <canvas> game with requestAnimationFrame, keyboard AND touch/mouse controls, a score, a start screen and a restart). Then one sentence on how to play.'}`;
    const user = edit ? `Here is the game file:\n\`\`\`html\n${code.slice(0, 40000)}\n\`\`\`\nChange it like this: ${text}` : text;
    let raw = '';
    const stream = await AI.engine.chat.completions.create({ messages: [{ role: 'system', content: sys }, { role: 'user', content: user }], stream: true, temperature: 0.4, max_tokens: 6000 });
    for await (const ch of stream) { const d = ch.choices && ch.choices[0] && ch.choices[0].delta && ch.choices[0].delta.content; if (d) { raw += d; onText && onText(raw); } }
    raw = raw.replace(/<think>[\s\S]*?(<\/think>|$)/g, '');
    let out = null, say = '';
    const full = raw.match(/```html?[^\n]*\n([\s\S]*?)(?:```|$)/i);
    if (full && /<(?:script|canvas|body)/i.test(full[1])) { out = full[1].trim(); say = raw.replace(full[0], ' '); }
    else if (edit) { const r = applyPatches(code, raw); if (r.ok) { out = r.html; say = raw.replace(/<{5,8}\s*FIND[\s\S]*?>{5,8}\s*REPLACE/g, ' '); } else say = SAY(K, '바꿀 곳을 코드에서 찾지 못했어요. 다르게 말해 줄래요?', 'I couldn\'t find where to change it in the code. Can you say it another way?'); }
    else say = raw;
    say = clean(say.replace(/```[\s\S]*?(```|$)/g, ' ').replace(/\s+/g, ' ').trim()) || SAY(K, '다 했어요!', 'Done!');
    if (out && /\bfetch\s*\(|XMLHttpRequest|WebSocket|https?:\/\//.test(out)) say += SAY(K, ' (인터넷 주소가 들어 있어서 그 부분은 작동하지 않을 수 있어요.)', ' (It has a web address in it; that part won\'t work here.)');
    return { say, code: out };
  }
};
async function askFile(text, code, onText, opts) {
  const K = isKo(text);
  const sys = `You are ELIX, a friendly game-making helper inside Zany Studio, a kids' game site. The child's 3D game is made by the Zany Engine from a recipe; you edit only the file ${opts.file}, which adds the child's own code.
Rules: reply in the same language as the child (Korean → polite 해요체). Keep words short and kind. Never ask for or repeat names, ages, schools or other personal details. No scary, gory, romantic or grown-up content. No network requests, no outside files.
${opts.context || ''}
${PATCH_RULES.replace(/the file/g, 'the file ' + opts.file)}
If the file is empty or tiny, you may instead reply with the whole new file in one \`\`\`js block. Keep the function myCode(game) { … } wrapper.`;
  const user = `Here is ${opts.file}:\n\`\`\`js\n${code.slice(0, 30000)}\n\`\`\`\nChange the game like this: ${text}`;
  let raw = '';
  const stream = await AI.engine.chat.completions.create({ messages: [{ role: 'system', content: sys }, { role: 'user', content: user }], stream: true, temperature: 0.3, max_tokens: 3000 });
  for await (const ch of stream) { const d = ch.choices && ch.choices[0] && ch.choices[0].delta && ch.choices[0].delta.content; if (d) { raw += d; onText && onText(raw); } }
  raw = raw.replace(/<think>[\s\S]*?(<\/think>|$)/g, '');
  let out = null, say = '';
  const full = raw.match(/```(?:js|javascript)[^\n]*\n([\s\S]*?)(?:```|$)/i);
  if (full && /function\s+myCode/.test(full[1])) { out = full[1].trim() + '\n'; say = raw.replace(full[0], ' '); }
  else { const r = applyPatches(code, raw); if (r.ok) { out = r.html; say = raw.replace(/<{5,8}\s*FIND[\s\S]*?>{5,8}\s*REPLACE/g, ' '); } else say = SAY(K, '바꿀 곳을 코드에서 찾지 못했어요. 다르게 말해 줄래요?', 'I couldn\'t find where to change it in the code. Can you say it another way?'); }
  say = clean(say.replace(/```[\s\S]*?(```|$)/g, ' ').replace(/\s+/g, ' ').trim()) || SAY(K, '다 했어요!', 'Done!');
  if (out && /\bfetch\s*\(|XMLHttpRequest|WebSocket|https?:\/\//.test(out)) say += SAY(K, ' (인터넷 주소가 들어 있어서 그 부분은 작동하지 않을 수 있어요.)', ' (It has a web address in it; that part won\'t work here.)');
  return { say, code: out };
}
function applyPatches(html, raw) {
  const re = /<{5,8}\s*FIND\s*\n([\s\S]*?)\n\s*={5,8}\s*\n([\s\S]*?)\n\s*>{5,8}\s*REPLACE/g; let mm, ok = 0, bad = 0, out = html;
  while ((mm = re.exec(raw))) {
    const f = mm[1], r = mm[2];
    if (f && out.includes(f)) { out = out.replace(f, () => r); ok++; continue; }
    const lines = f.split('\n').map(x => x.trim()).filter(Boolean); if (!lines.length) { bad++; continue; }
    const ol = out.split('\n'); let done = false;
    for (let a = 0; a < ol.length && !done; a++) {
      if (ol[a].trim() !== lines[0]) continue; let b = a, good = true;
      for (const L of lines) { while (b < ol.length && !ol[b].trim()) b++; if (b >= ol.length || ol[b].trim() !== L) { good = false; break; } b++; }
      if (good) { ol.splice(a, b - a, ...r.split('\n')); out = ol.join('\n'); done = true; }
    }
    if (done) ok++; else bad++;
  }
  return { html: out, ok, bad };
}
const PATCH_RULES = `Edit the file with FIND/REPLACE blocks. Use exactly this format:
<<<<<<< FIND
(lines copied exactly from the file)
=======
(the new lines)
>>>>>>> REPLACE
Rules: copy the FIND text exactly from the file, a few whole lines that appear only once; use as few blocks as possible; to add new code, FIND a nearby line and REPLACE it with that same line plus the new code. Never output the whole file. After the blocks, write one short sentence saying what you changed.`;


// ===================== 3D games: ELIX writes a recipe, the Zany Engine (preview/zany-engine.js) plays it =====================
// A recipe is a small list of choices ("genre": "blaster", "map": "city", "boss": true …). ELIX changes only the recipe when a kid
// asks for something, so code they typed in my-code.js (or anywhere else) stays.
const G3 = [
  ['wall', /build(?:ing)?\s*(?:a\s*|some\s*)?walls?|walls?\s*(?:defen[cs]e|survival|builder)|base\s*defen[cs]e|defend\s*(?:the|my|a)\s*(?:base|crystal|core|fort)|protect\s*(?:the|my|a)\s*(?:crystal|core|base)|fort(?:ress)?\s*(?:game|survival|defen[cs]e)|벽\s*(?:을\s*)?(?:쌓|세우|만들)|기지\s*방어|크리스탈\s*(?:을\s*)?지키|요새\s*(?:게임|방어)/i, true],
  ['adventure', /platformer|platform(?:ing)?\s*adventure|\badventure\b|treasure\s*hunt|collect\s*(?:the\s*)?(?:gems|stars|treasure)|secret\s*stars?|어드벤처|대모험|모험\s*게임|플랫포머|보석\s*(?:모으|찾)|보물\s*찾/i, true],
  ['trial', /time\s*trial|speed\s*run|parkour\s*(?:race|time|run)|race\s*on\s*foot|running\s*race|foot\s*race|타임\s*어택|스피드\s*런|파쿠르\s*(?:레이스|경주|달리기)|달리기\s*(?:경주|시합)|기록\s*(?:경기|도전)/i, true],
  ['basketball', /basketball|\bhoops?\b|slam\s*dunk|\bdunk|\bnba\b|농구|덩크|골대\s*슛/i, true],
  ['soccer', /soccer|football|\bfutsal\b|penalt(?:y|ies)\s*(?:game|shoot)|sports?\s*(?:game|arena)|ball\s*game|kick\s*(?:the\s*)?ball|축구|풋살|공\s*차기|공차기|스포츠\s*게임|공\s*게임/i, true],
  ['escape', /\bescape\b|\bmaze\b|labyrinth|haunted\s*(?:house|castle|maze)|hide.?and.?seek|find\s*the\s*keys?|탈출|미로|숨바꼭질|유령\s*(?:의\s*)?(?:집|성)|귀신\s*(?:의\s*)?(?:집|성)|열쇠\s*(?:찾기|모으기)/i, true],
  ['defense', /tower\s*defen[cs]e|\btd\b|defen[cs]e\s*game|타워\s*디펜스|디펜스|타워\s*게임|성\s*지키기|기지\s*지키기/i, true],
  ['space', /space\s*shoot|spaceship|space\s*ship|star\s*fighter|galaga|shoot.?em.?up|shmup|jet\s*fighter|fighter\s*jet|plane\s*(?:game|shoot)|ufo\s*(?:game|shoot)|우주선|우주\s*전투|비행기\s*(?:게임|슈팅)|전투기|비행\s*슈팅/i, true],
  ['racer', /kart|racing|\brace\b|racer|car\s*game|driving|\bdrive\b|레이싱|레이스|카트|자동차|경주|드라이브|운전/i, true],
  ['obby', /obby|obstacle|parkour|platform|jump(?:ing)?\s*(?:game|course|map)|점프\s*맵|점프맵|장애물|파쿠르|오비|플랫폼|점프\s*게임|점프\s*모험/i, true],
  ['blaster', /\bswords?\s*(?:game|fight|battle)|knight\s*(?:game|battle)|검\s*(?:게임|싸움)|칼\s*(?:게임|싸움)|기사\s*게임/i, true],
  ['blaster', /\bguns?\b|shoot|shooter|blaster|\bfps\b|first.?person|third.?person|laser\s*tag|총|슈팅|사격|쏘는|레이저\s*태그/i, true],
  ['blaster', /battle|\bwar\b|zombie|survival|survive|waves?\b|horde|arena|배틀|전투|전쟁|좀비|생존|서바이벌|웨이브|아레나/i, false]
];
const SPECIFIC_2D = ['snake', 'blocks', 'ttt', 'memory', 'clicker', 'guess', 'flappy', 'breakout', 'hockey', 'fighter', 'dodge'];
const MAP3 = [['city', /\b(?:city|town|street|downtown)|도시|마을|거리|시내/i], ['forest', /\b(?:forest|jungle|woods)|숲|정글/i], ['desert', /\b(?:desert|sand|cactus)|사막|모래|선인장/i],
  ['snow', /\b(?:snow(?!\s*m[ae]n)|winter|ice\b|icy|frozen|arctic|christmas)|눈\s*(?:나라|맵|세상|덮인|오는)|눈밭|겨울|얼음|북극|크리스마스/i], ['moon', /\b(?:moon|mars|planet|space(?!\s*ship)|galaxy|alien\s*world)|달\s*(?:나라|맵|위|에서)|달나라|화성|행성|우주(?!선)/i],
  ['castle', /\b(?:castle|medieval|kingdom|knights?\b)|성(?:\s|$|에|으로|맵|안)|중세|왕국|기사/i], ['beach', /\b(?:beach|island|ocean|sea\b|tropical)|해변|섬|바다|바닷가/i],
  ['lava', /\b(?:lava|volcano|fire\s*(?:map|world|land))|용암|화산|불\s*(?:나라|맵)/i], ['candy', /\b(?:candy|sweets?\b|sugar|cake|dessert)|사탕|과자|달콤|케이크|디저트/i]];
const ENEMY3 = [['zombie', /zombie|좀비/i], ['robot', /robot|droid|로봇/i], ['alien', /alien|ufo|martian|외계인|외계/i], ['slime', /slime|blob|슬라임/i], ['ghost', /ghost|spooky|유령|귀신/i],
  ['skeleton', /skeleton|bone|해골|뼈/i], ['dino', /dino|dinosaur|t.?rex|공룡/i], ['pumpkin', /pumpkin|jack.?o.?lantern|호박/i], ['bee', /\bbees?\b|\bwasps?\b|hornets?|bumble|꿀벌|말벌|(?<![가-힣])벌(?!레)/i], ['ninja', /ninja|닌자/i], ['yeti', /yeti|bigfoot|abominable|snow\s*monster|설인|예티/i],
  ['spider', /spider|bug|insect|거미|벌레/i], ['bots', /enemy\s*bots|red\s*team|team\s*battle|soldier|팀\s*전|적\s*봇|병사|레드\s*팀/i]];
const NAMES3 = {
  map: { en: { city: 'City', forest: 'Forest', desert: 'Desert', snow: 'Snow', moon: 'Moon', castle: 'Castle', beach: 'Beach', lava: 'Lava', candy: 'Candy' }, ko: { city: '도시', forest: '숲속', desert: '사막', snow: '눈나라', moon: '달나라', castle: '성', beach: '해변', lava: '용암', candy: '사탕 나라' } },
  enemy: { en: { robot: 'Robot', zombie: 'Zombie', alien: 'Alien', slime: 'Slime', ghost: 'Ghost', skeleton: 'Skeleton', dino: 'Dino', spider: 'Spider', bots: 'Team', pumpkin: 'Pumpkin', bee: 'Bee', ninja: 'Ninja', yeti: 'Yeti', mix: 'Monster Mix' }, ko: { robot: '로봇', zombie: '좀비', alien: '외계인', slime: '슬라임', ghost: '유령', skeleton: '해골', dino: '공룡', spider: '거미', bots: '팀', pumpkin: '호박', bee: '벌', ninja: '닌자', yeti: '설인', mix: '몬스터 믹스' } },
  genre: { en: { blaster: 'Blaster', obby: 'Obby', racer: 'Kart Race', defense: 'Tower Defense', space: 'Space Shooter' }, ko: { blaster: '블래스터', obby: '장애물 점프', racer: '카트 레이싱', defense: '타워 디펜스', space: '우주선 슈팅' } }
};
const NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, 한: 1, 하나: 1, 두: 2, 둘: 2, 세: 3, 셋: 3, 네: 4, 넷: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10 };
function numNear(t, re) { // a number right before a word: "3 levels", "three levels", "레벨 3개", "세 바퀴"
  const m = t.match(new RegExp('(?:^|[^\\p{L}\\d])(\\d+|' + Object.keys(NUMW).join('|') + ')\\s*(?:more\\s*|extra\\s*|개의?\\s*|명의?\\s*|대의?\\s*)?(?:' + re + ')', 'iu')) || t.match(new RegExp('(?:' + re + ')\\s*(\\d+|' + Object.keys(NUMW).join('|') + ')(?![a-z\\d])', 'iu'));
  if (!m) return null; const v = /^\d+$/.test(m[1]) ? +m[1] : NUMW[m[1].toLowerCase()]; return v == null ? null : v;
}
function genre3(t) { if (sport3(t)) return { genre: 'sport', strong: true }; for (const [g, re, strong] of G3) if (re.test(t)) return { genre: g, strong }; return null; }
function defaults3(g) {
  const r = { v: 1, genre: g, title: '', lang: 'en', map: 'city', time: 'day', look: 'normal', color: '#3fc6d9', view: 'third', enemy: 'robot', enemyIQ: 1, enemyCount: 1, difficulty: 2, speed: 1,
    levels: 3, boss: true, bots: 0, lives: 3, doubleJump: false, jetpack: false, weapons: ['blaster'], powerups: true, music: true, armed: false, laps: 3, rivals: 5, timer: 0, gravity: 1, size: 2, goal: 'fight' };
  if (g === 'adventure') Object.assign(r, { genre: 'obby', goal: 'adventure', map: 'forest', boss: true, armed: true, enemyCount: 1, levels: 2, coins: 3 });
  if (g === 'wall') Object.assign(r, { genre: 'blaster', goal: 'wall', map: 'castle', boss: true, levels: 0, enemy: 'zombie', time: 'day' });
  if (g === 'trial') Object.assign(r, { genre: 'obby', goal: 'trial', map: 'city', boss: false, enemyCount: 0, levels: 1, coins: 0 });
  if (g === 'basketball') Object.assign(r, { genre: 'blaster', goal: 'basketball', map: 'city', boss: false, bots: 2, rivals: 3, enemyCount: 0 });
  if (g === 'soccer') Object.assign(r, { genre: 'blaster', goal: 'soccer', map: 'forest', boss: false, bots: 2, rivals: 3, enemyCount: 0 });
  if (g === 'escape') Object.assign(r, { genre: 'blaster', goal: 'escape', enemy: 'ghost', time: 'night', map: 'castle', boss: false });
  if (g === 'obby') Object.assign(r, { map: 'candy', boss: false, enemyCount: 0 });
  if (g === 'racer') Object.assign(r, { map: 'forest', boss: false });
  if (g === 'defense') Object.assign(r, { map: 'forest', enemy: 'slime', lives: 20, money: 160 });
  if (g === 'space') Object.assign(r, { map: 'moon', enemy: 'alien' });
  if (g === 'sport') Object.assign(r, { genre: 'sport', sport: 'baseball', skin: '', map: 'city', boss: false, enemyCount: 0, levels: 3 });
  return r;
}
function title3(r) {
  const K = r.lang === 'ko', N = k => NAMES3[k][K ? 'ko' : 'en'][r[k]];
  if (r.genre === 'sport') return `${N('map')} ${sportName(r, K)}`;
  if (r.genre === 'blaster' && r.goal === 'soccer') return K ? `${N('map')} 축구 대회` : `${N('map')} Soccer Cup`;
  if (r.goal === 'adventure') return K ? `${N('map')} 보석 대모험` : `${N('map')} Gem Adventure`;
  if (r.goal === 'wall') return K ? `크리스탈 요새` : `Crystal Fort`;
  if (r.goal === 'trial') return K ? `${N('map')} 파쿠르 타임 어택` : `${N('map')} Parkour Time Trial`;
  if (r.genre === 'blaster' && r.goal === 'basketball') return K ? `${N('map')} 농구 대회` : `${N('map')} Hoops`;
  if (r.genre === 'blaster' && r.goal === 'escape') return K ? `${N('map')} ${N('enemy')} 탈출` : `${N('enemy')} ${N('map')} Escape`;
  if (r.genre === 'blaster') return K ? `${N('enemy')} ${N('map')} 블래스터` : `${N('enemy')} ${N('map')} Blaster`;
  if (r.genre === 'defense') return K ? `${N('enemy')} 타워 디펜스` : `${N('enemy')} Tower Defense`;
  if (r.genre === 'space') return K ? `${N('enemy')} 우주선 슈팅` : `${N('enemy')} Space Shooter`;
  return `${N('map')} ${N('genre')}`;
}
// publishing help: 3 name ideas and a short description from the recipe (no network, just words)
function pub3(r) {
  if (r.genre === 'sport') { const K = r.lang === 'ko', nm = sportName(r, K), map = NAMES3.map[K ? 'ko' : 'en'][r.map] || '', A = K ? ['슈퍼', '챔피언', '전설의', '번개', '황금'] : ['Super', 'Champion', 'Legendary', 'Lightning', 'Golden'], B = K ? ['리그', '컵', '대회', '챌린지'] : ['League', 'Cup', 'Classic', 'Challenge'], i = (r.seed || 1) % 5;
    const names = [`${A[i]} ${nm} ${B[i % 4]}`, `${map} ${nm} ${B[(i + 1) % 4]}`, `${A[(i + 2) % 5]} ${nm} ${K ? '스타즈' : 'Stars'}`].map(x => x.slice(0, 30)).filter((x, j, a) => a.indexOf(x) === j && x !== r.title);
    return { names, desc: ((r.story ? r.story.replace(/[.!?]*$/, '!') + ' ' : '') + (K ? `${map}에서 하는 진짜 ${nm} 게임! ` : `A real ${nm.toLowerCase()} game in the ${map.toLowerCase()}! `) + SPORT_HOW[r.sport][K ? 0 : 1]).slice(0, 200) }; }
  const K = r.lang === 'ko', N = k => (NAMES3[k][K ? 'ko' : 'en'][r[k]] || r[k] || ''), G = r.goal === 'soccer' || r.goal === 'basketball' || r.goal === 'trial' || r.goal === 'adventure' || r.goal === 'wall' ? r.goal : r.goal === 'escape' ? 'escape' : r.genre;
  const en0 = N('enemy'), en = r.myEnemy && r.myEnemy.name ? r.myEnemy.name : K ? en0 : (/s$/i.test(en0) ? en0 : en0.replace(/y$/i, 'ie') + 's'), map = N('map'), EO = w => w + (/[가-힣]$/.test(w) && (w.charCodeAt(w.length - 1) - 0xac00) % 28 ? '을' : '를'), IGA = w => w + (/[가-힣]$/.test(w) && (w.charCodeAt(w.length - 1) - 0xac00) % 28 ? '이' : '가'), seed = (r.title || '').length + (r.levels || 0) + (r.difficulty || 2);
  const pickN = (a, i) => a[(seed + i) % a.length];
  const ADJ = K ? ['슈퍼', '무시무시한', '엄청난', '전설의', '신나는', '번개'] : ['Super', 'Mega', 'Wild', 'Epic', 'Turbo', 'Legendary'];
  const KIND = { blaster: K ? ['대소동', '대작전', '습격', '전쟁'] : ['Mayhem', 'Attack', 'Showdown', 'Rush'], escape: K ? ['대탈출', '미궁', '탈출 작전'] : ['Escape', 'Labyrinth', 'Breakout'], trial: K ? ['스피드 런', '타임 어택', '파쿠르 챌린지'] : ['Speed Run', 'Time Trial', 'Parkour Dash'], adventure: K ? ['대모험', '보물 사냥', '보석 왕국'] : ['Adventure', 'Gem Quest', 'Treasure Run'], wall: K ? ['요새', '최후의 성벽', '크리스탈 수비대'] : ['Fortress', 'Last Wall', 'Crystal Guard'], basketball: K ? ['농구 리그', '슬램덩크', '농구 왕'] : ['Hoops', 'Slam Dunk', 'Ballers'], soccer: K ? ['리그', '컵', '챔피언십'] : ['League', 'Cup', 'Champions'],
    obby: K ? ['점프 대모험', '파쿠르', '하늘 길'] : ['Jump Quest', 'Parkour', 'Sky Run'], racer: K ? ['그랑프리', '레이스', '질주'] : ['Grand Prix', 'Racers', 'Rally'], defense: K ? ['방어선', '수비대', '성벽'] : ['Defenders', 'Last Stand', 'Siege'], space: K ? ['스타 워리어', '은하 대전', '우주 습격'] : ['Star Raiders', 'Galaxy Strike', 'Space Blitz'] }[G] || [K ? '게임' : 'Game'];
  const who = G === 'soccer' || G === 'basketball' || G === 'trial' || G === 'adventure' || G === 'obby' || G === 'racer' ? map : (r.myEnemy && r.myEnemy.name) || en0;
  const names = [K ? `${pickN(ADJ, 0)} ${who} ${pickN(KIND, 0)}` : `${pickN(ADJ, 0)} ${who} ${pickN(KIND, 0)}`, K ? `${map}의 ${pickN(KIND, 1)}` : `${pickN(KIND, 1)} of the ${map}`, K ? `${who} ${pickN(KIND, 2)} ${r.levels > 3 ? r.levels : ''}`.trim() : `${who} ${pickN(KIND, 2)}${r.levels > 3 ? ' ' + r.levels : ''}`]
    .map(x => x.replace(/\s+/g, ' ').trim().slice(0, 30)).filter((x, i, a) => a.indexOf(x) === i && x !== r.title);
  const bits = [];
  const what = { blaster: K ? `${map}에서 ${EO(en)} 터뜨려요!` : `Pop the ${en.toLowerCase()} in the ${map.toLowerCase()}!`, escape: K ? `${map} 미로에서 열쇠를 모으고 ${EO(en)} 피해 탈출해요!` : `Grab the keys and escape the ${map.toLowerCase()} maze before the ${en.toLowerCase()} catch you!`,
    adventure: K ? `${map}에서 보석을 모으고 숨은 별을 찾아 마지막 보스를 물리쳐요!` : `Jump through the ${map.toLowerCase()}, grab gems, find secret stars and beat the boss at the end!`, wall: K ? `벽을 쌓아서 크리스탈을 ${en}에게서 지켜요!` : `Build walls and protect the crystal from the ${en.toLowerCase()}!`,
    trial: K ? `${map} 파쿠르 코스를 최대한 빨리 달려서 금메달을 따요!` : `Run the ${map.toLowerCase()} parkour course as fast as you can and go for gold!`, basketball: K ? `${map}에서 로봇 팀과 농구 시합을 해요! 멀리서 넣으면 3점!` : `Play basketball with your robot team in the ${map.toLowerCase()}! Long shots count 3.`, soccer: K ? `${map}에서 로봇 팀과 축구 시합을 해요!` : `Play soccer with your robot team in the ${map.toLowerCase()}!`, obby: K ? `${map} 장애물 코스를 끝까지 점프해요!` : `Jump all the way across the ${map.toLowerCase()} obstacle course!`,
    racer: K ? `${map} 트랙에서 카트 경주를 해요!` : `Race karts around the ${map.toLowerCase()} track!`, defense: K ? `타워를 지어서 ${IGA(en)} 집에 오지 못하게 막아요!` : `Build towers and stop the ${en.toLowerCase()} before they reach your house!`, space: K ? `우주선을 타고 ${EO(en)} 물리쳐요!` : `Fly your spaceship and blast the ${en.toLowerCase()}!` }[G];
  if (r.levels) bits.push(K ? `레벨 ${r.levels}개` : `${r.levels} levels`); if (r.boss && G !== 'soccer' && G !== 'basketball') bits.push(K ? '보스' : 'a boss'); if ((r.weapons || []).includes('sword')) bits.push(K ? '검' : 'a sword');
  if (r.myEnemy) bits.push(K ? '내가 만든 적' : 'my own monster'); if (r.bots && G !== 'soccer' && G !== 'basketball') bits.push(K ? `팀원 ${r.bots}명` : `${r.bots} teammates`); if (r.doubleJump) bits.push(K ? '더블 점프' : 'double jump');
  const desc = (r.story ? r.story.replace(/[.!?]*$/, '!') + ' ' : '') + what + (bits.length ? (K ? ' ' + bits.join(', ') + '까지 있어요!' : ' With ' + bits.join(', ').replace(/, ([^,]*)$/, ' and $1') + '.') : '');
  return { names, desc: desc.slice(0, 200) };
}
// read every choice a sentence asks for. Returns { set: {...}, said: [labels] }
function read3(t, r) {
  // a story the kid wrote is not read for other choices ("story: the moon robots..." must not pick the moon map)
  let storyTxt = null;
  { const sm = t.match(/(?:story|intro|plot|스토리|이야기|줄거리|인트로)[^:"“]*[:"“]\s*(.+?)["”]?\s*$/i) || t.match(/\b(?:story|intro|plot)\s+(?:about|where|that)\s+(.+?)[.!]*$/i);
    const sk = !sm && t.match(/^(.{6,}?(?:다는|라는|이라는|하는|간|한|된|는|던))\s*(?:스토리|이야기|줄거리)/);
    if (sm) { storyTxt = sm[1]; t = t.slice(0, sm.index) + ' story'; }
    else if (sk && /\s/.test(sk[1].trim())) { storyTxt = /(?:다는|이라는|라는)$/.test(sk[1]) ? sk[1].replace(/(?:는|이라는|라는)$/, '') : sk[1] + ' 이야기'; t = '스토리' + t.slice(sk[0].length); } }
  const K = isKo(t), set = {}, said = [], note = [], S = (ko, en) => said.push(K ? ko : en), no = /\b(?:no|without|remove|delete|get rid of|turn off|switch off|less|alone|undo|take (?:out|away|off)|drop|ditch|lose|don'?t want|do not want|no more|stop)\b|\boff\b|없애|빼|지워|끄|꺼|없이|제거|혼자/i.test(t);
  for (const [m, re] of MAP3) if (re.test(t) && !(m === 'moon' && /space\s*shoot|우주선/i.test(t))) { set.map = m; S(NAMES3.map.ko[m] + ' 맵', NAMES3.map.en[m] + ' map'); break; }
  if (/\bnight|dark\b|midnight|밤|어두|한밤/i.test(t)) { set.time = 'night'; S('밤 🌙', 'night 🌙'); }
  else if (/sunset|evening|dusk|노을|저녁|해질/i.test(t)) { set.time = 'sunset'; S('노을 🌇', 'sunset 🌇'); }
  else if (/\b(?:day|daytime|morning|sunny)\b|낮|아침|밝게|해가/i.test(t)) { set.time = 'day'; S('낮 ☀️', 'daytime ☀️'); }
  if (/neon|cyber|glow|tron|synth|네온|사이버|빛나/i.test(t)) { set.look = no ? 'normal' : 'neon'; S(no ? '보통 모습' : '네온 모습 ✨', no ? 'normal look' : 'neon look ✨'); }
  else if (/cartoon|toon|comic|만화|카툰/i.test(t)) { set.look = 'toon'; S('만화 모습', 'cartoon look'); }
  else if (/(?:normal|regular|original)\s*look|보통\s*모습|원래\s*모습/i.test(t)) { set.look = 'normal'; S('보통 모습', 'normal look'); }
  { const hits = []; for (const [e, re] of ENEMY3) { const m = t.match(re); if (m) hits.push([e, m.index]); }
    let pickE = hits.length ? hits.sort((a, b) => a[1] - b[1])[0][0] : null;
    const ins = t.search(/instead\s+of|rather\s+than|not\s+(?=\w+s?\b)/i), dae = t.search(/대신|말고/);
    if (hits.length > 1 && ins >= 0) pickE = (hits.find(h => h[1] < ins) || hits[0])[0];
    if (hits.length > 1 && dae >= 0) pickE = (hits.find(h => h[1] > dae) || hits[hits.length - 1])[0];
    const mixW = /\b(?:mix(?:ed)?|all\s*kinds|different\s*(?:kinds|types)|many\s*kinds|more\s*(?:enemy|monster)?\s*(?:types|kinds)|(?:enemy|monster)\s*types|types\s*of\s*(?:enemies|monsters)|variety)\b|여러\s*(?:종류|가지)|다양한|섞어|종류\s*(?:를|을)?\s*(?:더|많이)/i.test(t) && /enem|monster|bad\s*guys|types|kinds|적|몬스터|종류/i.test(t);
    const twoMix = hits.length > 1 && ins < 0 && dae < 0 && /\b(?:and|plus|with|mix(?:ed)?|both)\b|&|랑|하고|그리고|섞|이랑/i.test(t);
    if ((mixW || twoMix) && !no) { pickE = 'mix'; set.mixW = 1; }
    if (pickE) { set.enemy = pickE; S('적: ' + (pickE === 'mix' ? '여러 종류가 섞여서 나와요 🎃🐝🥷' : NAMES3.enemy.ko[pickE]), pickE === 'mix' ? 'enemies: all kinds mixed together 🎃🐝🥷' : 'enemies: ' + NAMES3.enemy.en[pickE] + 's'); } }
  // boss size: "make the boss bigger", "보스 더 크게"
  const bossBig = /(?:bigger|huge|giant|larger|massive|enormous)\s*boss|boss\b.{0,12}\b(?:bigger|huge|giant|larger|massive)|보스\s*(?:를|을|가)?\s*(?:더\s*|엄청\s*|아주\s*)?(?:크게|거대|커다|커져|크게)|큰\s*보스|거대한\s*보스/i.test(t),
    bossSmall = /(?:smaller|tiny|little)\s*boss|boss\b.{0,12}\b(?:smaller|tiny)|보스\s*(?:를|을|가)?\s*(?:더\s*)?(?:작게|작아)|작은\s*보스/i.test(t);
  if (bossBig || bossSmall) { set.bossSize = Math.max(1, Math.min(3, (r.bossSize || 2) + (bossBig ? 1 : -1))); set.boss = true; S(bossBig ? '더 큰 보스 👑' : '더 작은 보스', bossBig ? 'a bigger boss 👑' : 'a smaller boss'); }
  if (/boss|보스/i.test(t) && !(bossBig || bossSmall)) { set.boss = !no; S(no ? '보스 없음' : '보스 👑', no ? 'no boss' : 'a boss 👑'); }
  if (/double\s*jump|더블\s*점프|이단\s*점프|2단\s*점프|두\s*번\s*점프|점프\s*(?:를|을)?\s*두\s*번/i.test(t)) { set.doubleJump = !no; S(no ? '더블 점프 없음' : '더블 점프 ⤒⤒', no ? 'no double jump' : 'double jump ⤒⤒'); }
  if (/jet\s*pack|jetpack|제트\s*팩|제트팩|날기|날\s*수/i.test(t)) { set.jetpack = !no; S(no ? '제트팩 없음' : '제트팩 🎒', no ? 'no jetpack' : 'a jetpack 🎒'); }
  if (/first.?person|\bfps\b|1인칭|일인칭/i.test(t)) { set.view = 'first'; S('1인칭 시점', 'first-person view'); }
  else if (/third.?person|3인칭|삼인칭|tps/i.test(t)) { set.view = 'third'; S('3인칭 시점', 'third-person view'); }
  // levels
  let n = numNear(t, 'levels?|stages?|worlds?|innings?|frames?|holes?|sets?|rounds?|레벨|스테이지|단계|판|이닝|프레임|홀|세트|라운드');
  if (/endless|infinite|forever|never.?ending|끝없|무한|계속/i.test(t)) { set.levels = 0; S('끝없는 모드 ♾️', 'endless mode ♾️'); }
  else if (n != null) { const add = /\b(?:add|more|extra)\b|추가|더/i.test(t); set.levels = Math.max(1, Math.min(10, add ? (r.levels || 1) + n : n)); if (r.genre === 'sport') { said.push(sportLv({ sport: r.sport, levels: set.levels }, K)); } else S('레벨 ' + set.levels + '개', set.levels + ' levels'); }
  else if (/more\s*levels|레벨\s*(?:을|를)?\s*더|레벨\s*추가/i.test(t)) { set.levels = Math.min(10, (r.levels || 1) + 2); S('레벨 ' + set.levels + '개', set.levels + ' levels'); }
  // enemies: smarter, more, fewer
  if (/smart|clever|intelligent|genius|tricky|똑똑|영리|머리\s*좋|지능/i.test(t)) { set.enemyIQ = Math.min(3, (r.enemyIQ || 1) + (/smartest|genius|가장|제일|엄청/i.test(t) ? 2 : 1)); S('더 똑똑한 적 🧠 (' + set.enemyIQ + '/3)', 'smarter enemies 🧠 (' + set.enemyIQ + '/3)'); }
  else if (/dumb|stupid|silly|easy\s*enemies|멍청|바보/i.test(t)) { set.enemyIQ = Math.max(1, (r.enemyIQ || 1) - 1); S('덜 똑똑한 적', 'simpler enemies'); }
  if (set.mixW) delete set.mixW;
  else if (/(?:more|lots of|tons of|many)\s*(?:enemies|zombies|robots|aliens|monsters|slimes|bad\s*guys|asteroids|rocks|meteors|ships)|(?:적|운석|소행성)\s*(?:을|를)?\s*(?:더|많이)|더\s*많은\s*적|적이\s*더/i.test(t)) { set.enemyCount = Math.min(4, (r.enemyCount || 1) * 1.5); S('적 더 많이', 'more enemies'); }
  else if (/(?:fewer|less)\s*(?:enemies|zombies|robots|aliens|monsters|asteroids|rocks)|(?:적|운석)\s*(?:을|를)?\s*(?:덜|적게|줄여)/i.test(t)) { set.enemyCount = Math.max(0.3, (r.enemyCount || 1) / 1.5); S('적 더 적게', 'fewer enemies'); }
  if (r.genre === 'obby' && /enem|monster|zombie|robot|slime|적|몬스터|좀비|로봇|슬라임/i.test(t) && !no && !set.enemyCount) { set.enemyCount = Math.max(1, r.enemyCount || 0); }
  if (r.genre === 'blaster' && /\bescape\b|\bmaze\b|labyrinth|탈출|미로/i.test(t) && !no && r.goal !== 'escape') { set.goal = 'escape'; set.boss = false; S('미로 탈출 🔑🚪', 'a maze escape 🔑🚪'); }
  else if (r.genre === 'blaster' && r.goal === 'escape' && (/\b(?:waves?|fight(?:ing)?|battle|arena)\b|웨이브|전투|싸우|아레나/i.test(t) || no && /\bescape|maze|탈출|미로/i.test(t))) { set.goal = 'fight'; S('웨이브 전투 🔫', 'wave battle 🔫'); }
  if (r.genre === 'blaster' && r.goal === 'escape' && /\bguns?\b|blaster|shoot|총|쏘/i.test(t)) { set.armed = !no; S(no ? '총 없음' : '블래스터 🔫', no ? 'no blaster' : 'a blaster 🔫'); }
  if (r.genre === 'obby' && /\bguns?\b|blaster|shoot|총|쏘/i.test(t)) { set.armed = !no; S(no ? '총 없음' : '블래스터 🔫', no ? 'no blaster' : 'a blaster 🔫'); }
  // teammates / rivals
  const bn = numNear(t, 'bots?|teammates?|team\\s*mates?|friends?|allies|helpers?|buddies|(?<!로)봇|팀원|친구|동료|도우미');
  if (r.goal === 'soccer' || r.goal === 'basketball') { const rn = numNear(t, 'rivals?|opponents?|enem(?:y|ies)|상대|적');
    if (rn != null) { set.rivals = Math.max(1, Math.min(5, rn)); S('상대 ' + set.rivals + '명', set.rivals + ' rivals'); }
    if (bn != null && !/rival|opponent|상대|적/i.test(t)) { set.bots = Math.max(0, Math.min(4, bn)); S('팀원 ' + set.bots + '명', set.bots + ' teammates'); } }
  else if (r.genre === 'racer') { const rn = numNear(t.replace(/two.?players?|2.?players?|2인용/ig, ''), 'racers?|rivals?|opponents?|cars?|karts?|players?|선수|상대|자동차|카트|명');
    if (rn != null || bn != null) { set.rivals = Math.max(0, Math.min(7, rn != null ? rn : bn)); S('상대 ' + set.rivals + '명', set.rivals + ' rivals'); }
    else if (/multi.?player|more\s*(?:racers|cars|rivals)|멀티|상대\s*(?:더|많이)/i.test(t)) { set.rivals = 7; S('상대 7명', '7 rivals'); } }
  else if (bn != null && !(/enem|적/i.test(t))) { set.bots = Math.max(0, Math.min(6, no ? 0 : bn)); S(set.bots ? '팀원 봇 ' + set.bots + '명 🤖' : '팀원 없음', set.bots ? set.bots + ' teammate bots 🤖' : 'no teammates'); }
  else if (/multi.?player|teammates?|team\s*mates?|allies|squad|with\s*(?:my\s*)?friends|\bbots?\b|멀티|팀원|동료|친구들?\s*(?:랑|과|와)|(?<!로)봇/i.test(t) && !(/enem|적/i.test(t))) { set.bots = no ? 0 : Math.max(3, r.bots || 0); S(set.bots ? '팀원 봇 ' + set.bots + '명 🤖' : '팀원 없음', set.bots ? set.bots + ' teammate bots 🤖' : 'no teammates'); }
  if (/two.?players?|2.?players?|\b2p\b|play\s*with\s*(?:a\s*)?friend|on.?line|2인용|두\s*명이서|둘이서|친구\s*(?:랑|와|하고)\s*(?:같이|함께)|온라인/i.test(t) && !no) {
    note.push(K ? '진짜 친구와 함께하는 온라인 플레이는 아직 엘릭스 게임에 없어요(모두 안전하게 지키려면 서버가 필요해요). 대신 같이 뛰는 봇을 넣었어요.' : 'Playing with a real friend online isn\'t in ELIX games yet (keeping everyone safe needs a server), so I added a bot buddy instead.');
    if (r.genre === 'racer') { if (set.rivals == null) { set.rivals = 1; S('상대 1명', '1 rival'); } }
    else if (r.genre === 'blaster' || r.genre === 'obby') { if (set.bots == null || set.bots >= 3 && bn == null) { set.bots = 1; S('같이 하는 봇 1명 🤖', '1 bot buddy 🤖'); } }
  }
  // shop: towers are the shop in tower defense
  if (/\bshop|\bstore\b|\bbuy\b|upgrade\s*shop|상점|가게|구매|사고\s*싶/i.test(t) && r.genre === 'defense' && set.money == null) { set.money = Math.min(5000, (r.money || 160) + 150); S('시작 코인 ' + set.money + ' 🪙', set.money + ' starting coins 🪙'); note.push(K ? '타워 디펜스에서는 땅을 누르는 게 상점이에요: 코인으로 타워를 사고 업그레이드해요.' : 'In tower defense the shop is the ground: tap it to buy and upgrade towers with coins.'); }
  // story / intro
  if (/\b(?:story|intro|introduction|plot|backstory|lore)\b|스토리|이야기|줄거리|인트로|설명\s*글/i.test(t)) {
    if (no && !storyTxt) { set.story = ''; S('스토리 없음', 'no story'); }
    else {
      let st = storyTxt ? clean(storyTxt).trim() : '';
      if (st) st = st[0].toUpperCase() + st.slice(1) + (/[.!?。]$/.test(st) ? '' : '.');
      if (!st) {
        const en = NAMES3.enemy[K ? 'ko' : 'en'][r.enemy] || '', mp = NAMES3.map[K ? 'ko' : 'en'][set.map || r.map] || '';
        st = K ? { blaster: `${r.enemy === 'mix' ? '몬스터들' : en + ' 군단'}이 ${mp}에 쳐들어왔어요! 모두 펑 터뜨리고 ${mp}${josa(mp) === '을' ? '을' : '를'} 구해 줘요.`, obby: `${mp}의 꼭대기에 반짝이는 별이 있대요. 떨어지지 말고 끝까지 가 봐요!`, racer: `${mp} 그랑프리가 시작됐어요. 1등 트로피는 누구 차지일까요?`, defense: `${r.enemy === 'mix' ? '몬스터들' : en + '들'}이 길을 따라 몰려와요. 타워를 세워서 기지를 지켜요!`, space: `외계 함대가 몰려와요! 우주선을 타고 은하를 지켜요.` }[r.genre]
          : { blaster: `The ${r.enemy === 'mix' ? 'monsters' : en.toLowerCase() + 's'} took over the ${mp.toLowerCase()}! Pop them all and save the day.`, obby: `They say a shiny star waits at the end of the ${mp.toLowerCase()} course. Don't fall!`, racer: `The ${mp} Grand Prix is starting. Who will take the gold cup?`, defense: `The ${r.enemy === 'mix' ? 'monsters' : en.toLowerCase() + 's'} are marching down the road. Build towers and guard the base!`, space: `An alien fleet is coming! Fly your ship and guard the galaxy.` }[r.genre];
      }
      set.story = st.slice(0, 200); S('스토리 📖 "' + set.story + '"', 'a story 📖 "' + set.story + '"');
    }
  }
  // coins: obby has coins to collect
  if (r.genre === 'obby' && /coins?|gold|코인|동전|금화/i.test(t)) { set.coins = no ? 0 : Math.min(3, (r.coins == null ? 2 : r.coins) + 1); S(no ? '코인 없음' : '코인 더 많이 🪙', no ? 'no coins' : 'more coins 🪙'); }
  // weapons
  const W = [['sword', /sword|melee|blade|katana|sabre|saber|lightsaber|\bknife|검(?!은|정|사)|칼|근접|광선검/i], ['shotgun', /shot\s*gun|scatter|샷건|산탄/i], ['laser', /laser|레이저/i], ['rocket', /rocket|bazooka|missile|로켓|바주카|미사일/i], ['freeze', /freeze|ice\s*(?:gun|ray)|frost|얼음\s*(?:총|광선)|냉동/i]];
  let ws = (r.weapons || ['blaster']).slice();
  if (/(?:all|more|every)\s*(?:the\s*)?(?:weapons|guns)|무기\s*(?:를|을)?\s*(?:더|다|전부|모두)|모든\s*무기|총\s*(?:을|를)?\s*더/i.test(t)) { ws = ['blaster', 'shotgun', 'laser', 'rocket', 'freeze', 'sword']; set.weapons = ws; S('무기 6종 🔫🗡️', 'all 6 weapons 🔫🗡️'); }
  else for (const [w, re] of W) if (re.test(t) && !(w === 'rocket' && r.genre === 'space') && !(w === 'sword' && (r.genre === 'racer' || r.genre === 'space' || r.genre === 'defense'))) {
    if (no) ws = ws.filter(x => x !== w); else if (w === 'sword' && /\bonly\b|just\s*(?:a\s*)?sword|swords?\s*only|no\s*guns?|검만|칼만|총\s*없이/i.test(t)) ws = ['sword']; else if (!ws.includes(w)) ws.push(w);
    if (!ws.length) ws = ['blaster']; set.weapons = ws; if (w === 'sword' && r.genre === 'obby' && !no) set.armed = true;
    S((no ? '빼기: ' : '무기: ') + { shotgun: '산탄총', laser: '레이저', rocket: '로켓', freeze: '얼음 광선', sword: ws.length === 1 && !no ? '검만 🗡️' : '검 🗡️ (6번 키나 Q로 바꿔요)' }[w], (no ? 'removed: ' : 'weapon: ') + (w === 'sword' ? (ws.length === 1 && !no ? 'sword only 🗡️' : 'sword 🗡️ (press 6 or Q to switch)') : w)); break; }
  // numbers for racing, lives, time
  const lp = numNear(t, 'laps?|바퀴'); if (lp != null) { set.laps = Math.max(1, Math.min(9, lp)); S(set.laps + '바퀴', set.laps + ' laps'); }
  else if (r.genre === 'racer' && /(?:more|longer)\s*(?:laps|race)|바퀴\s*(?:를|을)?\s*더|더\s*길게/i.test(t)) { set.laps = Math.min(9, (r.laps || 3) + 2); S(set.laps + '바퀴', set.laps + ' laps'); }
  if (r.genre === 'racer' && set.rivals == null && no && /rivals?|racers?|opponents?|other\s*cars|alone|상대|혼자/i.test(t)) { set.rivals = 0; S('상대 없음 (혼자 달리기)', 'no rivals (race the clock)'); }
  const mo = r.genre === 'defense' ? numNear(t, 'coins?|money|gold|코인|돈|골드') : null;
  if (mo != null) { set.money = Math.max(50, Math.min(5000, mo)); S('시작 코인 ' + set.money, set.money + ' starting coins'); }
  else if (r.genre === 'defense' && /(?:more|extra|lots of)\s*(?:coins|money|gold)|(?:코인|돈|골드)\s*(?:을|를)?\s*(?:더|많이)/i.test(t)) { set.money = Math.min(5000, (r.money || 160) + 150); S('시작 코인 ' + set.money + ' 🪙', set.money + ' starting coins 🪙'); }
  const lv = numNear(t, /\b(?:add|put|place|scatter|spawn)\b|넣어|놓아|뿌려/i.test(t) ? 'lives|life|목숨|생명' : 'lives|life|hearts|목숨|생명|하트'); if (lv != null) { set.lives = Math.max(1, Math.min(99, lv)); S('목숨 ' + set.lives + '개', set.lives + ' lives'); }
  else if (/(?:more|extra)\s*lives|목숨\s*(?:을|를)?\s*더/i.test(t)) { set.lives = Math.min(99, (r.lives || 3) + 2); S('목숨 ' + set.lives + '개', set.lives + ' lives'); }
  const tm = t.match(/(\d+)\s*(?:minutes?|mins?|분)/i), ts = t.match(/(\d+)\s*(?:seconds?|secs?|초)/i);
  if (/no\s*time\s*limit|시간\s*제한\s*(?:없|빼)/i.test(t)) { set.timer = 0; S('시간 제한 없음', 'no time limit'); }
  else if ((tm || ts) && /time|limit|timer|clock|match|game|시간|제한|타이머|경기/i.test(t)) { set.timer = Math.min(3600, (tm ? +tm[1] * 60 : 0) + (ts ? +ts[1] : 0)); S('시간 제한 ' + set.timer + '초 ⏳', set.timer + 's time limit ⏳'); }
  if (/low\s*gravity|moon\s*gravity|floaty|bouncy|무중력|저중력|중력\s*(?:을|를)?\s*(?:낮|약)/i.test(t)) { set.gravity = 0.5; S('낮은 중력 🪐', 'low gravity 🪐'); }
  else if (/high\s*gravity|heavy|중력\s*(?:을|를)?\s*(?:높|세)/i.test(t)) { set.gravity = 1.6; S('높은 중력', 'high gravity'); }
  else if (/normal\s*gravity|중력\s*원래/i.test(t)) { set.gravity = 1; S('보통 중력', 'normal gravity'); }
  if (/power.?ups?|pick.?ups?|items?|아이템|파워업/i.test(t) && r.genre !== 'racer') { set.powerups = !no; S(no ? '아이템 없음' : '아이템 🎁', no ? 'no power-ups' : 'power-ups 🎁'); }
  if (/\bmusic\b|음악|노래|배경음/i.test(t)) { set.music = !no; S(no ? '음악 끔' : '음악 켬 🎵', no ? 'music off' : 'music on 🎵'); }
  // difficulty and speed (only when not about enemies being smart)
  if (/too\s*hard|너무\s*어려/i.test(t)) { set.difficulty = Math.max(1, (r.difficulty || 2) - 1); S('더 쉽게', 'easier'); }
  else if (/super\s*hard|very\s*hard|hardest|insane|impossible|extreme|엄청\s*어렵|아주\s*어렵|제일\s*어렵|가장\s*어렵|최고\s*난이도/i.test(t)) { set.difficulty = 3; set.enemyIQ = 3; S('제일 어렵게 🔥', 'hardest 🔥'); }
  else if (/\bharder\b|\bhard\b|more\s*difficult|too\s*easy|challeng|어렵게|더\s*어렵|너무\s*쉬|어려운/i.test(t)) { set.difficulty = Math.min(3, (r.difficulty || 2) + 1); S('더 어렵게 💪', 'harder 💪'); }
  else if (/\beasier\b|\beasy\b|simpler|쉽게|더\s*쉽|쉬운/i.test(t)) { set.difficulty = Math.max(1, (r.difficulty || 2) - 1); S('더 쉽게', 'easier'); }
  if (/\bfaster\b|speed\s*(?:it\s*)?up|too\s*slow|빠르게|빨리|더\s*빨|너무\s*느려/i.test(t)) { set.speed = Math.min(2.5, Math.round((r.speed || 1) * 1.25 * 100) / 100); S('더 빠르게 ⚡ (' + Math.round(set.speed * 100) + '%)', 'faster ⚡ (' + Math.round(set.speed * 100) + '%)'); }
  else if (/\bslower\b|slow\s*(?:it\s*)?down|too\s*fast|느리게|천천히|너무\s*빨라/i.test(t)) { set.speed = Math.max(0.4, Math.round((r.speed || 1) / 1.25 * 100) / 100); S('더 느리게 (' + Math.round(set.speed * 100) + '%)', 'slower (' + Math.round(set.speed * 100) + '%)'); }
  if (/\b(?:bigger|huge|giant|larger|longer)\s*(?:map|world|arena|course|track|level|maze)?|미로\s*(?:을|를)?\s*(?:더\s*)?크게|\bmake\s*it\s*(?:big|long)\b|(?:맵|세상|코스|트랙|경기장)\s*(?:을|를)?\s*(?:더\s*)?(?:크게|넓게|길게)|더\s*(?:크게|넓게)|엄청\s*크게|길게\s*해/i.test(t) && !/boss|enem|player|ship|kart|보스|적|플레이어/i.test(t) && !(r.genre === 'racer' && /laps?|race\b|바퀴/i.test(t))) { set.size = Math.min(3, (r.size || 2) + 1); S(set.size === 3 ? '아주 큰 맵 🗺️' : '보통 크기 맵', set.size === 3 ? 'a big map 🗺️' : 'a normal-size map'); }
  else if (/\b(?:smaller|tiny|shorter)\s*(?:map|world|arena|course|track|level|maze)?|미로\s*(?:을|를)?\s*(?:더\s*)?작게|\bmake\s*it\s*(?:small|short)\b|(?:맵|세상|코스|트랙|경기장)\s*(?:을|를)?\s*(?:더\s*)?(?:작게|좁게|짧게)|더\s*(?:작게|짧게)|(?:작게|짧게)\s*해/i.test(t) && !/boss|enem|player|ship|kart|time|보스|적|플레이어|시간/i.test(t)) { set.size = Math.max(1, (r.size || 2) - 1); S(set.size === 1 ? '작은 맵' : '보통 크기 맵', set.size === 1 ? 'a small map' : 'a normal-size map'); }
  // extras: "add 5 trees", "put 3 hearts", "나무 5그루 넣어줘", "바위 다 지워"
  if (r.genre === 'blaster' || r.genre === 'racer' || r.genre === 'defense' || r.genre === 'space') {
    const XW = [['tree', /\btrees?\b|(?<!소)나무/i], ['pine', /\bpines?\b|소나무/i], ['rock', /\brocks?\b|\bboulders?\b|바위|(?<![가-힣])돌(?![가-힣])/i], ['crystal', /crystals?|gems?|수정|보석/i], ['palm', /palms?|야자/i], ['cactus', /cactus|cacti|선인장/i],
      ['lamp', /lamps?|street\s*lights?|가로등/i], ['snowman', /snow\s*m[ae]n|눈사람/i], ['lollipop', /lollipops?|막대\s*사탕/i], ['gumdrop', /gumdrops?|jell(?:y|ies)|젤리/i], ['tower', /towers?|(?<![가-힣])탑/i], ['building', /buildings?|houses?|빌딩|건물|집/i],
      ['heart', /hearts?|하트/i], ['shield', /shields?|방패|보호막/i], ['fast', /speed\s*boosts?|boosts?|부스트/i], ['dbl', /double\s*damage|파워\s*업\s*2배|두\s*배\s*공격/i]];
    const KOX = { tree: '나무', pine: '소나무', rock: '바위', crystal: '수정', palm: '야자수', cactus: '선인장', lamp: '가로등', snowman: '눈사람', lollipop: '막대사탕', gumdrop: '젤리', tower: '탑', building: '건물', heart: '하트', shield: '방패', fast: '스피드 부스트', dbl: '두 배 공격' };
    const add = /\b(?:add|put|place|plant|give|spawn|more|scatter)\b|넣어|놓아|추가|심어|더\s|많이/i.test(t) || /\d/.test(t);
    for (const [k, re] of XW) {
      if (!re.test(t)) continue;
      if (r.genre === 'space' && !/^(heart|shield|fast|dbl)$/.test(k)) continue;
      if (r.genre === 'defense' && k === 'tower') continue;
      if (k === 'heart' && /lives|목숨/i.test(t)) continue;
      const ex = Object.assign({}, set.extras || r.extras || {});
      if (no) { delete ex[k]; set.extras = ex; S(KOX[k] + ' 지움', 'removed the extra ' + k + 's'); break; }
      if (!add) continue;
      const src = re.source.replace(/\(\?<![^)]*\)/g, '').replace(/\(\?![^)]*\)/g, '').replace(/\\b/g, ''), tight = new RegExp('(\\d+)\\s*(?:more\\s*|extra\\s*)?(?:' + src + ')|(?:' + src + ')\\s*(\\d+)', 'i').exec(t);
      let n = tight ? +(tight[1] || tight[2]) : numNear(t, src + '|그루|개|마리|채'); if (n == null) n = /\ba\b|\ban\b|하나|한\s/i.test(t) ? 1 : 5;
      ex[k] = Math.max(1, Math.min(30, (ex[k] || 0) + n)); set.extras = ex;
      S(KOX[k] + ' ' + n + '개 더 ✨', n + ' more ' + (k === 'fast' ? 'speed boost' : k === 'dbl' ? 'double damage' : k) + (n > 1 ? (k === 'cactus' ? '' : 's') : '') + ' ✨');
      if (/^(heart|shield|fast|dbl)$/.test(k) && r.genre !== 'blaster' && !said.some(x => /bubble|road|fly|방울|길 위|날아가/.test(x))) S({ defense: '웨이브마다 떠다니는 방울을 눌러 모아요', racer: '길 위에 놓았어요, 지나가면 받아요', space: '날아가다 보면 나와요' }[r.genre], { defense: 'a bubble floats up each wave, click it', racer: 'on the road, drive through to grab it', space: 'they float by as you fly' }[r.genre]);
      if (/\band\b|하고|랑|그리고|,/.test(t)) continue; break;
    }
  }
  if (r.genre === 'obby') { const cs = /zig\s*-?\s*zag|지그재그/i.test(t) ? 'zigzag' : /spiral|\btower\b|climb(?:ing)?\s*(?:up|course)|나선|탑\s*(?:코스|오르기)|올라가는\s*코스/i.test(t) ? 'tower' : /roof\s*tops?|buildings?\s*(?:jump|course)|지붕|옥상|빌딩\s*(?:점프|코스)/i.test(t) ? 'rooftops' : /classic|normal\s*course|basic\s*course|기본\s*코스/i.test(t) ? 'classic' : null;
    if (cs) { set.course = cs; S({ zigzag: '지그재그 코스 ↔️', tower: '나선 탑 코스 🌀', rooftops: '지붕 점프 코스 🏙️', classic: '기본 코스' }[cs], { zigzag: 'zigzag course ↔️', tower: 'spiral tower course 🌀', rooftops: 'rooftop course 🏙️', classic: 'classic course' }[cs]); } }
  const col = findColor(t); if (col && /colou?r|make\s*it|paint|player|ship|kart|car|색|으로|로\s*해|바꿔/i.test(t)) { set.color = col; S('색 🎨', 'color 🎨'); }
  return { set, said, note };
}
// a new 3D game from words, or null
function pick3(text, fresh) { // fresh: nothing open yet, so a clear kind ("kart racing in the snow") is enough, no "make" needed
  const t = String(text || '').trim(); if (!t) return null;
  const m = t.match(MK_ASK), asked = !!m || GAMEW.test(t) || /만들어|만들자|해\s*줘|하고\s*싶|\bplz\b|\bplease\b/i.test(t), threeD = /\b3d\b|3D|삼차원|쓰리디/i.test(t);
  if (/\b2d\b|2D|이차원|투디/i.test(t)) return null;
  let g = genre3(t), surprise = false;
  if (!g && (asked || threeD || fresh)) {
    if (/^(?:a\s+|an?\s+)?(?:new\s+)?(?:game|games|something(?:\s+(?:cool|fun|awesome))?|anything|surprise(?:\s+me)?|random(?:\s+game)?|(?:a\s+)?3d(?:\s+game)?(?:\s+(?:plz|pls|please))?|make\s+(?:me\s+)?(?:a\s+)?(?:3d\s+)?(?:game|something(?:\s+(?:cool|fun))?)|아무거나|아무\s*게임|게임|재밌는\s*(?:거|게임)|랜덤|아무거나\s*만들어\s*줘)[\s!.~?]*$/i.test(t)) { const ks = ['blaster', 'obby', 'racer', 'soccer', 'basketball', 'escape', 'defense', 'space', 'adventure', 'wall', 'trial', 'sport', 'sport']; g = { genre: ks[Math.floor(Math.random() * ks.length)], strong: true }; surprise = true; }
    else if ((asked || threeD) && (ENEMY3.some(([, re]) => re.test(t)) || MAP3.some(([, re]) => re.test(t)) || /\b(?:hard|easy|harder|levels?|teammates?|boss)\b|어려운|쉬운|레벨|팀원|보스/i.test(t))) g = { genre: 'blaster', strong: false };
  }
  if (!g || !(asked || threeD || fresh && g.strong)) return null;
  const p2 = g.genre === 'sport' ? null : pick(t); if (p2 && !threeD && (p2.app || SPECIFIC_2D.includes(p2.kind) && !g.strong)) return null;
  if (p2 && !threeD && SPECIFIC_2D.includes(p2.kind) && g.strong && !/\bguns?\b|shoot|blaster|총|슈팅/i.test(t)) return null;
  const K = isKo(t), r = defaults3(g.genre); r.lang = K ? 'ko' : 'en'; if (g.genre === 'sport') { const sp = sport3(t) || (x => ({ sport: x[1], skin: x[2] }))(RND(SPORT3)); r.sport = sp.sport; r.skin = sp.skin; if (sp.sport === 'bowling') r.levels = 5; } const escape = r.goal === 'escape', soccer = r.goal === 'soccer' || r.goal === 'basketball' ? r.goal : null;
  const rd = read3(t, r); Object.assign(r, rd.set); if (r.story === '') delete r.story;
  if (r.goal !== 'escape' && g.genre === 'blaster' && /survival|survive|waves?\b|horde|endless|생존|서바이벌|웨이브|끝없/i.test(t) && rd.set.levels == null) r.levels = 0;
  if (g.genre === 'blaster' && /zombie|좀비/i.test(t) && !rd.set.time) r.time = 'night';
  if (escape) r.goal = 'escape'; if (soccer) { r.goal = soccer; r.levels = rd.set.levels == null ? 3 : r.levels; }
  if (g.genre === 'blaster' && /\bswords?\s*(?:game|fight|battle)|knight\s*(?:game|battle)|검\s*(?:게임|싸움)|칼\s*(?:게임|싸움)|기사\s*게임/i.test(t) && !/\bguns?\b|shoot|blaster|총/i.test(t)) r.weapons = ['sword'];
  if (g.genre === 'blaster' && /halloween|할로윈/i.test(t)) { if (!rd.set.time) r.time = 'night'; if (!rd.set.enemy) r.enemy = 'pumpkin'; }
  const vague = !rd.said.length, picked = vary3(r, rd, t, vague);
  r.title = title3(r);
  if (vague) { const pb = pub3(r); r.title = RND([r.title].concat(pb.names)).slice(0, 40); }
  if (picked.length) rd.note.push((K ? '🎲 제가 고른 것: ' : '🎲 My picks, so it\'s one of a kind: ') + picked.join(', ') + '.');
  if (surprise) rd.note.push(K ? '🎁 깜짝 게임이에요! 다른 걸 원하면 말해 줘요.' : '🎁 A surprise pick! Tell me if you want something else.');
  return { recipe: r, said: rd.said, note: rd.note, K, surprise };
}
// "make it cooler / more fun / better": ELIX's best guess, two things that are not on yet
function spice3(t, r, K) {
  if (!/\b(?:cool(?:er)?|fun(?:ner)?|more\s*fun|better|awesome|epic|exciting|interesting|amazing|crazier|wilder|spicier|improve|upgrade\s*(?:it|the\s*game))\b|재밌게|재미있게|더\s*재밌|멋지게|더\s*멋|신나게|좋게\s*해|업그레이드|화려하게|대박/i.test(t)) return null;
  const said = [], S = (ko, en) => said.push(K ? ko : en), G = r.genre;
  const ideas = [
    () => G !== 'racer' && G !== 'obby' && !r.boss && (r.boss = true, S('보스 👑', 'a boss 👑')),
    () => G === 'blaster' && (r.weapons || []).length < 3 && (r.weapons = ['blaster', 'shotgun', 'rocket', 'sword'], S('무기 더 🔫🗡️', 'more weapons 🔫🗡️')),
    () => (G === 'blaster' || G === 'defense') && r.enemy !== 'mix' && (r.enemy = 'mix', S('여러 종류의 적 🎃🐝', 'all kinds of enemies 🎃🐝')),
    () => (G === 'blaster' || G === 'obby') && !r.doubleJump && (r.doubleJump = true, S('더블 점프 ⤒⤒', 'double jump ⤒⤒')),
    () => G === 'racer' && r.rivals < 7 && (r.rivals = 7, S('상대 7명', '7 rivals')),
    () => r.look === 'normal' && r.time !== 'night' && (r.time = 'sunset', S('노을 🌇', 'sunset 🌇')),
    () => G === 'obby' && (r.coins == null || r.coins < 3) && (r.coins = 3, S('코인 더 많이 🪙', 'more coins 🪙')),
    () => (r.levels || 0) > 0 && r.levels < 6 && (r.levels = r.levels + 2, S('레벨 ' + r.levels + '개', r.levels + ' levels')),
    () => !r.story && (r.story = (read3(K ? '스토리' : 'story', r).set.story || '').slice(0, 200)) && S('스토리 📖', 'a story 📖')
  ];
  for (const f of ideas) { if (said.length >= 2) break; f(); }
  if (!said.length) return null;
  return { said, note: K ? '제가 골라서 넣어 봤어요. 마음에 안 들면 버전에서 이전 걸 고르세요.' : 'I picked these myself. If you don\'t like them, pick an older version under Versions.' };
}
// why ELIX can't do something, in words a kid understands (null = no idea)
function why3(t, r, K) {
  const G = r.genre, X = (ko, en) => K ? ko : en;
  if (/\b(?:blood|bloody|gore|guts|gory|kill\s*(?:people|kids))\b|피\s*(?:나|튀)|잔인|피범벅/i.test(t)) return X('엘릭스 게임은 모두 즐겁게 할 수 있게 만들어요: 적은 맞으면 색종이처럼 펑 터져요. 대신 "더 어렵게"나 "보스 더 크게"는 어때요?', 'ELIX games stay friendly for everyone: enemies pop into confetti when hit. How about "make it harder" or "make the boss bigger" instead?');
  if (/on.?line|real\s*(?:friends?|people|players)|multi.?player|온라인|진짜\s*친구/i.test(t)) return X('진짜 친구와 함께하는 온라인 플레이는 아직 없어요. 모두를 안전하게 지키려면 서버가 필요하거든요. 대신 "팀원 봇 3명"처럼 봇을 넣을 수 있어요.', 'Playing with real friends online isn\'t in ELIX games yet: keeping everyone safe needs a server. You can add bots instead, like "add 3 teammate bots".');
  if (/\bshop|\bstore\b|\bbuy\b|상점|가게|구매/i.test(t)) return X('이 게임에는 아직 상점이 없어요. 대신 적이 아이템과 무기를 떨어뜨려요("무기 다 넣어줘", "하트 5개 넣어줘"). 타워 디펜스 게임에서는 코인으로 타워를 사요. 직접 상점을 만들고 싶으면 my-code.js에 쓰거나 똑똑한 엘릭스에게 부탁해요.', 'There\'s no shop in this game yet. Enemies drop power-ups and weapons instead ("add all weapons", "add 5 hearts"). In tower defense, coins buy towers. To make your own shop, write it in my-code.js or ask Smart ELIX.');
  if (/coins?|money|gold|코인|동전|돈|골드/i.test(t)) return X({ blaster: '블래스터 게임은 코인 대신 ⭐ 점수를 모아요. 적을 터뜨리면 점수가 올라가요.', racer: '카트 레이싱에는 코인 대신 ❓ 아이템 상자가 있어요. 부딪치면 부스트나 미사일을 얻어요.', space: '우주선 게임은 코인 대신 ⭐ 점수를 모아요.' }[G] || '이 게임에서는 코인을 바꿀 수 없어요.', { blaster: 'Blaster games collect ⭐ points instead of coins: pop enemies to score.', racer: 'Kart races have ❓ item boxes instead of coins: drive through them for boosts and missiles.', space: 'The space shooter collects ⭐ points instead of coins.' }[G] || 'I can\'t change coins in this game.');
  if (/\btrees?\b|rocks?|crystals?|palms?|cactus|lamps?|snow\s*m[ae]n|lollipops?|buildings?|houses?|나무|바위|수정|야자|선인장|가로등|눈사람|사탕|건물|집/i.test(t) && (G === 'obby' || G === 'space')) return X('나무·바위 같은 물건은 블래스터 경기장, 레이스 트랙 옆, 타워 디펜스 맵 둘레에 놓을 수 있어요. ' + ({ obby: '장애물 코스', space: '우주' }[G]) + '는 맵에 맞게 저절로 꾸며져요. 맵을 바꿔 보세요: "눈 맵으로", "사탕 나라로".', 'Trees, rocks and other things can go in blaster arenas, beside race tracks and around tower defense maps. The ' + ({ obby: 'obby course', space: 'space level' }[G]) + ' dresses itself to match the map, so try a new map: "make it a snow map", "candy map".');
  if (/\bswords?\b|melee|blade|katana|검|칼/i.test(t)) return X('검은 블래스터와 장애물 점프 게임에서만 써요. 이 게임은 ' + ({ racer: '카트', space: '우주선', defense: '타워' }[G] || '') + '로 싸워요.', 'Swords work in blaster and obby games. This game fights with ' + ({ racer: 'karts', space: 'a spaceship', defense: 'towers' }[G] || 'its own tools') + '.');
  if (/\b(?:cars?|vehicles?|drive|tanks?|planes?|helicopters?)\b|자동차|탈것|탱크|비행기|헬리콥터/i.test(t) && G !== 'racer') return X('탈것은 카트 레이싱과 우주선 게임에 있어요: "카트 레이싱 게임 만들어줘"라고 해 보세요.', 'Vehicles live in the kart racing and space shooter games: say "make a kart racing game".');
  if (/\bpets?\b|dogs?|cats?|애완|강아지|고양이|펫/i.test(t)) return X('펫은 아직 없어요. 대신 같이 다니는 팀원 봇을 넣을 수 있어요: "팀원 봇 1명".', 'Pets aren\'t in yet, but a teammate bot can follow you around: "add 1 teammate bot".');
  if (/\b(?:build|place\s*blocks|block\s*by\s*block|edit\s*the\s*map|map\s*editor)\b|블록\s*(?:을|를)?\s*(?:놓|쌓)|맵\s*(?:을|를)?\s*직접|건축/i.test(t)) return X('블록을 하나하나 놓아서 맵을 만들려면 스튜디오의 🧱 3D 만들기를 써 보세요. 여기서는 말로 맵과 물건을 바꿔요.', 'To build a map block by block, use the 🧱 3D builder in Studio. Here you change the map and things with words.');
  if (G === 'defense' && /towers?|타워|탑/i.test(t)) return X('타워는 게임 안에서 직접 세워요: 길 옆 땅을 누르면 고를 수 있어요. 코인이 더 필요하면 "시작 코인 500"이라고 해 보세요.', 'You build towers yourself in the game: tap the ground beside the road to pick one. Need more coins? Say "500 starting coins".');
  if (/\b(?:swim|water|underwater)\b|수영|물속|바닷속/i.test(t)) return X('물에 들어가 수영하는 건 아직 없어요. "해변 맵"이나 "용암 맵"은 어때요?', 'Swimming isn\'t in yet. How about a "beach map" or a "lava map"?');
  if (/\b(?:realistic|real\s*graphics|4k|hd|better\s*graphics)\b|그래픽|실사|현실적/i.test(t)) return X('벌써 3D예요! 모습을 바꾸려면 "네온 모습으로"나 "만화 모습으로", "노을로"라고 해 보세요.', 'It\'s already 3D! To change the look, try "make it neon", "cartoon look" or "make it sunset".');
  if (/\b(?:save|checkpoint)\b|저장|체크포인트/i.test(t)) return X('최고 점수는 저절로 저장돼요. 장애물 점프에는 깃발 체크포인트가 이미 있어요.', 'Best scores save by themselves, and obby courses already have flag checkpoints.');
  return null;
}
// change the recipe of the open game; null if the words ask for nothing ELIX knows
function edit3(text, r) {
  const t = String(text || '').trim(); if (!t || !r) return null;
  const K = isKo(t), nr = JSON.parse(JSON.stringify(r)), said = [];
  let m = t.match(/(?:call it|name it|rename(?: it)?(?: to)?|title(?: it)?|change the (?:name|title) to)\s*[:"“']?\s*(.+?)["”']?[.!]*$/i) || t.match(/(?:이름|제목)(?:을|를|은|는)?\s*["“']?(.+?)["”']?\s*(?:으로|로|라고)\s*(?:바꿔|해|지어|정해)/);
  if (m && m[1].trim()) { nr.title = clean(m[1].trim()).slice(0, 40); said.push(K ? '이름: ' + nr.title : 'name: ' + nr.title); return { recipe: nr, said, K }; }
  if (/(?:normal|regular|original)\s*speed|원래\s*속도|보통\s*속도/i.test(t)) { nr.speed = 1; said.push(K ? '원래 속도' : 'normal speed'); return { recipe: nr, said, K }; }
  const rd = read3(t, nr); Object.assign(nr, rd.set);
  if (nr.story === '') delete nr.story;
  if (!rd.said.length) { const b = spice3(t, nr, K); if (!b) return null; rd.said.push(...b.said); rd.note.push(b.note); }
  if (!r.title || r.title === title3(r)) nr.title = title3(nr); // keep a name the kid chose
  return { recipe: nr, said: rd.said, note: rd.note, K, same: JSON.stringify(nr) === JSON.stringify(r) };
}
// "I'll make: …" before building
function plan3(r, K) { return (K ? '🗺️ 계획: ' : '🗺️ I\'ll make: ') + describe3(r, K); }
// three ideas for next, skipping things the game already has
function next3(r, K) {
  if (r.genre === 'sport') { const X = (ko, en) => K ? ko : en, o = []; if (r.time === 'day') o.push(X('밤 경기로', 'make it a night game')); if ((r.levels || 3) < 5) o.push(X(SPORT_LVW[r.sport][0] + ' 5개로', 'make it 5 ' + SPORT_LVW[r.sport][1])); if (r.difficulty < 3) o.push(X('더 어렵게', 'make it harder')); if (o.length < 3) o.push(X('눈 맵으로', 'snow map')); return o.slice(0, 3); }
  const G = r.goal === 'soccer' || r.goal === 'basketball' ? 'soccer' : r.goal === 'escape' ? 'escape' : r.genre, X = (ko, en) => K ? ko : en, out = [];
  const ideas = [
    [G === 'blaster' && !r.boss, X('보스 추가해', 'add a boss')], [(G === 'blaster' || G === 'escape') && !(r.weapons || []).includes('sword'), X('검 넣어줘', 'add a sword')],
    [G === 'blaster' && r.enemy !== 'mix', X('여러 종류 적', 'mix up the enemies')], [(G === 'blaster' || G === 'obby') && !r.doubleJump, X('더블 점프 넣어줘', 'give me a double jump')],
    [G === 'blaster' && !r.bots, X('팀원 봇 3명', 'add 3 teammate bots')], [G === 'blaster' && r.boss && (r.bossSize || 2) < 3, X('보스 더 크게', 'make the boss bigger')],
    [G === 'soccer' && (r.bots || 0) < 4, X('팀원 4명', '4 teammates')], [G === 'soccer' && r.difficulty < 3, X('더 어렵게', 'make it harder')],
    [G === 'escape' && (r.size || 2) < 3, X('미로 더 크게', 'make the maze bigger')], [G === 'escape' && r.enemy === 'ghost', X('좀비로 바꿔', 'zombies instead')],
    [G === 'obby' && r.goal !== 'trial' && (r.coins == null || r.coins < 3), X('코인 더 많이', 'add more coins')], [G === 'obby' && r.goal === 'trial' && (r.size || 2) < 3, X('코스 더 길게', 'make the course longer')], [G === 'obby' && r.goal === 'trial' && (r.levels || 1) < 3, X('코스 3개로', 'make it 3 levels')], [G === 'racer' && (r.laps || 3) < 5, X('5바퀴로', 'make it 5 laps')], [G === 'racer' && !(r.extras && r.extras.tree), X('나무 10그루 넣어줘', 'add 10 trees')],
    [G === 'defense' && r.enemy !== 'mix', X('여러 종류 적', 'mix up the enemies')], [G === 'defense' && !r.boss, X('보스 추가해', 'add a boss')], [G === 'space' && r.look !== 'neon', X('네온 모습으로', 'make it neon')],
    [r.time === 'day', X('밤으로 바꿔', 'make it night')], [!r.story, X('스토리 넣어줘', 'add a story')], [(r.levels || 0) > 0 && r.levels < 5, X('레벨 5개로', 'make it 5 levels')], [true, X('더 재밌게', 'make it more fun')]];
  for (const [ok, label] of ideas) if (ok && out.length < 3) out.push(label);
  return out;
}
function chips3(r, K) {
  const has = { night: r.time === 'night', neon: r.look === 'neon', mix: r.enemy === 'mix', sword: (r.weapons || []).includes('sword'), story: !!r.story, boss: !!r.boss, dj: !!r.doubleJump, bots: (r.bots || 0) >= 3 };
  const skip = l => (has.night && /make it night|밤으로 바꿔/.test(l)) || (has.neon && /make it neon|네온 모습으로/.test(l)) || (has.mix && /mix up the enemies|여러 종류 적/.test(l)) || (has.sword && /add a sword|검 넣어줘/.test(l))
    || (has.story && /add a story|스토리 넣어줘/.test(l)) || (has.boss && /add a boss|보스 추가해/.test(l)) || (!has.boss && /boss bigger|보스 더 크게/.test(l)) || (has.dj && /double jump|더블 점프/.test(l)) || (has.bots && /teammate bots|팀원 봇/.test(l));
  const list = chips3all(r, K).filter(l => !skip(l));
  return list.length >= 3 ? list : list.concat(next3(r, K).filter(l => !list.includes(l))).slice(0, 6);
}
function chips3all(r, K) {
  const c = { blaster: K ? ['보스 더 크게', '검 넣어줘', '여러 종류 적', '밤으로 바꿔', '팀원 봇 3명', '스토리 넣어줘'] : ['make the boss bigger', 'add a sword', 'mix up the enemies', 'make it night', 'add 3 teammate bots', 'add a story'],
    obby: K ? ['더블 점프 넣어줘', '용암 맵으로', '코인 더 많이', '적 넣어줘', '낮은 중력', '더 재밌게'] : ['give me a double jump', 'make it a lava map', 'add more coins', 'add enemies', 'low gravity', 'make it more fun'],
    racer: K ? ['5바퀴로', '밤으로 바꿔', '상대 7명', '사막 맵으로', '더 빠르게', '네온 모습으로'] : ['make it 5 laps', 'make it night', '7 rivals', 'desert map', 'faster', 'make it neon'],
    defense: K ? ['보스 추가해', '여러 종류 적', '더 어렵게', '눈 맵으로', '레벨 5개로', '목숨 30개'] : ['add a boss', 'mix up the enemies', 'harder', 'snow map', 'make it 5 levels', '30 lives'],
    space: K ? ['보스 추가해', '더 어렵게', '레벨 5개로', '적 더 많이', '빨간색으로', '네온 모습으로'] : ['add a boss', 'harder', 'make it 5 levels', 'more enemies', 'make it red', 'make it neon'] };
  if (r.genre === 'sport') return K ? ['밤 경기로', SPORT_LVW[r.sport][0] + ' 5개로', '더 어렵게', '눈 맵으로', '네온 모습으로', '스토리 넣어줘'] : ['make it a night game', 'make it 5 ' + SPORT_LVW[r.sport][1], 'make it harder', 'snow map', 'make it neon', 'add a story'];
  if (r.goal === 'soccer' || r.goal === 'basketball') return K ? ['팀원 4명', '상대 5명', '더 어렵게', '경기 시간 3분', '눈 맵으로', '스토리 넣어줘'] : ['4 teammates', '5 rivals', 'make it harder', '3 minute matches', 'snow map', 'add a story'];
  if (r.goal === 'escape') return K ? ['미로 더 크게', '좀비로 바꿔', '검 넣어줘', '더 어렵게', '레벨 5개로', '스토리 넣어줘'] : ['make the maze bigger', 'zombies instead', 'add a sword', 'make it harder', 'make it 5 levels', 'add a story'];
  return c[r.genre] || c.blaster;
}
const ieyo = w => { const c = String(w).trim().slice(-1).charCodeAt(0) - 0xAC00; return c >= 0 && c < 11172 && c % 28 ? '이에요' : '예요'; };
function say3new(p) {
  const r = p.recipe, K = p.K;
  if (r.genre === 'sport') { const nm = sportName(r, K), how = SPORT_HOW[r.sport][K ? 0 : 1].trim(), extra = ' ' + how + (p.said.length ? (K ? ' 넣은 것: ' : ' With: ') + p.said.join(', ') + '.' : '') + notes3(p);
    return K ? `"${r.title}"${josa(r.title) === '을' ? '을' : '를'} 만들었어요! 진짜 ${nm} 게임이에요 ${sportEmoji(r)}.${extra} ▶ 시작을 눌러 해 보세요!` : `I made "${r.title}", a real 3D ${nm.toLowerCase()} game ${sportEmoji(r)}!${extra} Press ▶ Play to try it!`; }
  const what = r.goal === 'adventure' ? (K ? '3D 보석 대모험' : 'a 3D platform adventure') : r.goal === 'wall' ? (K ? '3D 벽 쌓기 생존 게임' : 'a 3D build-a-wall survival game') : r.goal === 'trial' ? (K ? '3D 파쿠르 타임 어택' : 'a 3D parkour time trial') : r.goal === 'basketball' ? (K ? '3D 농구 게임' : 'a 3D basketball game') : r.goal === 'soccer' ? (K ? '3D 축구 게임' : 'a 3D soccer game') : r.goal === 'escape' ? (K ? '3D 미로 탈출 게임' : 'a 3D maze escape game') : { blaster: K ? '3D 블래스터 게임' : 'a 3D blaster game', obby: K ? '3D 장애물 점프 게임' : 'a 3D obby (jump course)', racer: K ? '3D 카트 레이싱' : 'a 3D kart race', defense: K ? '3D 타워 디펜스' : 'a 3D tower defense game', space: K ? '3D 우주선 슈팅' : 'a 3D space shooter' }[r.genre];
  const how = r.goal === 'adventure' ? (K ? ' 💎 보석을 모으고, 옆에 반투명한 발판에 숨은 ⭐ 비밀 별을 찾아요. 끝에는 👑 보스가 기다려요. 쏘기는 클릭이나 F!' : ' Grab 💎 gems and look for secret ⭐ stars on the see-through side platforms. A 👑 boss waits at the end. Shoot with click or F!') : r.goal === 'wall' ? (K ? ' 가운데 💎 크리스탈을 지켜요. 웨이브 사이 쌓기 시간에 B(폰은 🧱 버튼)로 벽을 놓아요. 벽에 대고 또 누르면 나무 → 돌 → 포탑 🗼! 적은 벽을 부수려고 해요!' : ' Keep the 💎 crystal in the middle safe. In build time between waves, press B (or 🧱 on a phone) to place walls. Press B on a wall again: wood → stone → turret 🗼. Enemies chew through walls!') : r.goal === 'trial' ? (K ? ' 3, 2, 1, 출발! 떨어지면 3초가 더해져요. 목표 시간보다 빨리 들어오면 금메달!' : ' 3, 2, 1, GO! Falling adds 3 seconds. Beat the target time for gold!') : r.goal === 'basketball' ? (K ? ` 우리 팀 ${(r.bots || 0) + 1}명 대 상대 ${r.rivals}명! 공에 닿으면 드리블, 빨간 골대를 보고 클릭이나 F로 슛. 멀리서 넣으면 3점!` : ` Your team of ${(r.bots || 0) + 1} against ${r.rivals}! Run into the ball to dribble, face the red hoop and click or press F to shoot. Long shots count 3!`) : r.goal === 'soccer' ? (K ? ` 우리 팀 ${(r.bots || 0) + 1}명 대 상대 ${r.rivals}명! 공에 닿으면 몰고, 클릭이나 F로 차요. 빨간 골대에 골을 넣어요.` : ` Your team of ${(r.bots || 0) + 1} against ${r.rivals}! Run into the ball to dribble, click or F to kick. Score in the red goal.`) : r.goal === 'escape' ? (K ? ' 미로에서 🔑 열쇠를 모두 모으고 🚪 출구로 가요. 괴물에게 닿으면 다쳐요!' : ' Find every 🔑 key in the maze, then reach the 🚪 exit. Don\'t let the monsters touch you!') : '';
  const extra = how + (p.said.length ? (K ? ' 넣은 것: ' : ' With: ') + p.said.join(', ') + '.' : '') + notes3(p);
  return K ? `"${r.title}"${josa(r.title) === '을' ? '을' : '를'} 만들었어요! ${what}${ieyo(what)}.${extra} ▶ 시작을 눌러 해 보세요! 바꾸고 싶은 건 말로 하거나 아래 버튼을 눌러요.`
    : `I made "${r.title}", ${what}!${extra} Press ▶ Play to try it! Tell me what to change, or tap a button below.`;
}
const notes3 = e => e.note && e.note.length ? ' ' + e.note.join(' ') : '';
function say3edit(e) { if (e.same) return e.K ? `이미 그렇게 되어 있어요: ${e.said.join(', ')}. 다른 걸 바꿔 볼까요?` : `It's already like that: ${e.said.join(', ')}. Want to change something else?`; return e.K ? `바꿨어요: ${e.said.join(', ')}.${notes3(e)} 오른쪽에서 다시 해 보세요!` : `Changed: ${e.said.join(', ')}.${notes3(e)} Try it on the right!`; }

// Korean words for things in the 3D library (the Studio's search box understands "나무", "좀비"...)
function koTypes(q, TYPES) { q = String(q || '').trim(); if (!q || !/[가-힣]/.test(q)) return []; return [...new Set(Object.entries(KO_T).filter(([ko]) => ko.includes(q) || q.includes(ko)).map(([, k]) => k))].filter(k => !TYPES || TYPES[k]); }
return { asking: () => !!ASK, GAL, reply, pick, build, tune, speedOf, world, koTypes, smart, clean, chips, editChips, editChips2, ideas, explainCode, setRules, setLook, rulesOf, lookOf, helpText, welcome, isKo, applyPatches, pick3, edit3, chips3, defaults3, title3, say3new, say3edit, pub3 };
})();
