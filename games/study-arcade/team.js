/* Study Arcade team mode (request #237): 10 team games where everyone answers the same deck together.
   Make a room (a 4-letter code), friends type the code to join online, or play alone with bots.
   The room's host runs the game and sends the shared state; everyone else only shows it and sends answers.
   Players see nicknames only, and messages are a fixed list of quick ones (no typing). */
(()=>{
'use strict';
const A=SA.api,{esc,shuf,rnd,uniq,SFX,FX}=A,PCA=A.PCA;
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const SPD=(()=>{try{return localStorage.getItem('sa-team-fast')?.15:1}catch(e){return 1}})();   // QA only: faster rounds
const ROUND_MS=12000*SPD,RES_MS=2300*SPD,MAXP=6,LW=640,LH=230;
const CODE_CH='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const BOTN=['Bot Pip','Bot Zed','Bot Mo','Bot Kiki','Bot Bop'];
const QUICK=['👍','🎉','😮','😂','💪','🙏','Nice!','Go team!','Oops!','Thanks!','Ready!','Hurry!'];
const PCOL=['#f2b632','#3fa7ff','#ff6b6b','#5ad17a','#b78cff','#ff9f43'];
const cleanNick=s=>String(s||'').replace(/[<>\u0000-\u001f\u007f]/g,'').trim().slice(0,16);
const myNick=()=>{try{const p=PCA&&PCA.signedIn&&PCA.profile;return cleanNick(p&&p.nickname)||'You'}catch(e){return'You'}};
const rid=()=>Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4);

/* ---------- drawing helpers ---------- */
const D={
  sky(g,a,b){const gr=g.createLinearGradient(0,0,0,LH);gr.addColorStop(0,a);gr.addColorStop(1,b);g.fillStyle=gr;g.fillRect(0,0,LW,LH)},
  rect(g,x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)},
  rr(g,x,y,w,h,r,c){g.fillStyle=c;g.beginPath();if(g.roundRect)g.roundRect(x,y,w,h,Math.min(r,h/2,w/2));else g.rect(x,y,w,h);g.fill()},
  circ(g,x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,Math.max(0,r),0,Math.PI*2);g.fill()},
  em(g,s,x,y,px,rot){g.save();g.translate(x,y);if(rot)g.rotate(rot);g.font=px+'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(s,0,0);g.restore()},
  txt(g,s,x,y,px,c,al){g.font='900 '+px+'px "Noto Sans KR",sans-serif';g.fillStyle=c;g.textAlign=al||'center';g.textBaseline='middle';g.fillText(s,x,y)},
  bar(g,x,y,w,h,f,c,bg){D.rr(g,x,y,w,h,h/2,bg||'rgba(0,0,0,.35)');f=Math.max(0,Math.min(1,f));if(f>0)D.rr(g,x,y,Math.max(h,w*f),h,h/2,c)},
  vbar(g,x,y,w,h,f,c,bg){D.rr(g,x,y,w,h,w/2,bg||'rgba(0,0,0,.35)');f=Math.max(0,Math.min(1,f));if(f>0)D.rr(g,x,y+h*(1-f),w,Math.max(w,h*f),w/2,c)},
  stars(g,n,seed){let s=seed||7;for(let i=0;i<n;i++){s=(s*9301+49297)%233280;const x=s/233280*LW;s=(s*9301+49297)%233280;const y=s/233280*LH*.7;D.circ(g,x,y,(i%3)*.5+.6,'rgba(255,255,255,.8)')}}
};
const lerp=(a,b,k)=>a+(b-a)*Math.max(0,Math.min(1,k));

/* ---------- the 10 team games ----------
   step(T,o) runs once a round on the host. o = {right, wrong, n (how many had to answer), ok (any right), all (everyone right)}.
   It changes the team state T and returns 'win', 'lose' or nothing. */
const GAMES=[
 {k:'launch',name:'Rocket Launch',em:'🚀',color:'#3d5afe',mode:'all',short:'Every right answer pumps fuel. Fill the tank before the countdown ends!',
  init:n=>({fuel:0,need:Math.max(4,n*5),r:0,max:10}),
  step(T,o){T.fuel=Math.min(T.need,T.fuel+o.right);T.r++;if(T.fuel>=T.need)return'win';if(T.r>=T.max)return'lose'},
  stat:T=>`⛽ ${T.fuel}/${T.need} · ⏳ ${T.max-T.r} left`,
  draw(g,T,t,S,e){D.sky(g,'#0b1640','#33508f');D.stars(g,40,3);D.rect(g,0,200,LW,30,'#2b3446');
    D.rect(g,360,70,14,130,'#7b8799');for(let y=80;y<200;y+=18)D.rect(g,374,y,30,4,'#7b8799');
    const up=e>=0&&S.end==='win'?e*e*160:0,sh=S.end==='lose'&&e>=0?Math.sin(t*40)*2:0;
    if(up>0)for(let i=0;i<6;i++)D.circ(g,320+Math.sin(t*20+i)*8,198-up+40+i*12,10-i,i%2?'#ffb347':'#ff6b3d');
    D.em(g,'🚀',320+sh,150-up,72,-Math.PI/4);
    D.vbar(g,40,40,26,150,T.fuel/T.need,'#ffcf3f');D.txt(g,'FUEL',53,206,13,'#fff');
    D.txt(g,String(Math.max(0,T.max-T.r)),560,100,64,'#fff');D.txt(g,'countdown',560,145,14,'#cfe0ff')}},
 {k:'tug',name:'Team Tug',em:'🪢',color:'#e67e22',mode:'all',short:'Right answers pull the rope your way. Pull the robot team over the line!',
  init:()=>({pos:0,goal:5,r:0,max:16}),
  step(T,o){T.pos=Math.max(-T.goal,Math.min(T.goal,T.pos+o.right-(o.n-o.right)));T.r++;if(T.pos>=T.goal)return'win';if(T.pos<=-T.goal)return'lose';if(T.r>=T.max)return T.pos>0?'win':'lose'},
  stat:T=>`🪢 ${T.pos>0?'+':''}${T.pos} (win at +${T.goal}) · ${T.max-T.r} pulls left`,
  draw(g,T,t,S,e){D.sky(g,'#8fd3ff','#d7f1ff');D.rect(g,0,170,LW,60,'#5cb85c');D.rect(g,0,170,LW,6,'#4aa04a');
    const off=-T.pos*26;D.rect(g,319,150,3,70,'#fff');
    g.strokeStyle='#a0703c';g.lineWidth=6;g.beginPath();g.moveTo(60+off,150);g.lineTo(580+off,150);g.stroke();
    D.em(g,'🚩',320+off,132,26);const n=Math.max(1,(S.players||[]).length);
    for(let i=0;i<Math.min(n,6);i++)D.em(g,'🧒',90+off+i*34,152+Math.sin(t*6+i)*2,36);
    for(let i=0;i<Math.min(n,6);i++)D.em(g,'🤖',550+off-i*34,152+Math.sin(t*6+i+1)*2,36);
    D.txt(g,'YOUR TEAM',110,40,16,'#1b4d7a');D.txt(g,'ROBOTS',530,40,16,'#7a1b1b')}},
 {k:'bridge',name:'Bridge Builders',em:'🌉',color:'#16a085',mode:'all',short:'Each right answer adds a plank. Finish the bridge before the flood!',
  init:n=>({pl:0,need:Math.max(4,n*4),water:0,flood:10}),
  step(T,o){T.pl=Math.min(T.need,T.pl+o.right+(o.all&&o.n>1?1:0));T.water++;if(T.pl>=T.need)return'win';if(T.water>=T.flood)return'lose'},
  stat:T=>`🪵 ${T.pl}/${T.need} planks · 🌊 ${T.flood-T.water} rounds to the flood`,
  draw(g,T,t,S,e){D.sky(g,'#ffd8a8','#ffeedd');const wl=lerp(215,140,T.water/T.flood);
    D.rect(g,0,wl,LW,LH-wl,'#2e86de');for(let x=0;x<LW;x+=40)D.circ(g,x+(t*30)%40,wl,10,'#2e86de');
    D.rr(g,-20,120,150,140,12,'#8d6e4f');D.rr(g,510,120,150,140,12,'#8d6e4f');D.rect(g,-20,120,150,10,'#6ab04c');D.rect(g,510,120,150,10,'#6ab04c');
    const k=T.pl/T.need,cnt=Math.round(k*12);for(let i=0;i<cnt;i++)D.rr(g,130+i*31.6,118,28,12,3,'#c8915a');
    const cx=S.end==='win'&&e>=0?lerp(80,570,e/2):80;D.em(g,'🧑‍🤝‍🧑',cx,98,38)}},
 {k:'relay',name:'Relay Race',em:'🏃',color:'#c0392b',mode:'turn',short:'Take turns! Each runner answers one question. Beat the robot team to the finish.',
  init:()=>({us:0,them:0,legs:8}),
  step(T,o){if(o.ok)T.us++;T.them=Math.round((T.them+.55)*100)/100;if(T.us>=T.legs)return'win';if(T.them>=T.legs)return'lose'},
  stat:T=>`🏃 ${T.us}/${T.legs} legs · 🤖 ${Math.floor(T.them)}/${T.legs}`,
  draw(g,T,t,S,e){D.sky(g,'#9be7ff','#e0f7ff');D.rect(g,0,110,LW,120,'#d35400');D.rect(g,0,165,LW,4,'#fff');D.rect(g,0,110,LW,4,'#fff');D.rect(g,0,222,LW,4,'#fff');
    D.rect(g,590,110,8,116,'#fff');D.em(g,'🏁',600,92,30);
    const xu=lerp(80,585,T.us/T.legs),xt=lerp(80,585,T.them/T.legs);
    D.em(g,'🏃',xu,140+Math.abs(Math.sin(t*10))*-4,40);D.em(g,'🤖',xt,196,38);
    D.txt(g,'YOU',20,140,13,'#fff','left');D.txt(g,'BOTS',20,196,13,'#fff','left')}},
 {k:'shield',name:'Castle Shield',em:'🏰',color:'#8e44ad',mode:'all',short:'Monsters march in! Every right answer zaps one. Keep the wall standing for 8 waves.',
  init:()=>({hp:100,wave:0,waves:8,zap:0,miss:0}),
  step(T,o){const left=Math.max(0,o.n-o.right);T.zap=o.right;T.miss=left;T.hp=Math.max(0,T.hp-left*Math.round(36/Math.max(1,o.n)));T.wave++;if(T.hp<=0)return'lose';if(T.wave>=T.waves)return'win'},
  stat:T=>`🧱 Wall ${T.hp} · 🌊 wave ${Math.min(T.waves,T.wave+1)}/${T.waves}`,
  draw(g,T,t,S,e,prog){D.sky(g,'#2c2048','#6a4c93');D.rect(g,0,195,LW,35,'#3b2f2f');
    D.em(g,'🏰',70,140,100);D.bar(g,20,30,140,14,T.hp/100,T.hp>40?'#5ad17a':'#ff6b6b');D.txt(g,'WALL',90,58,12,'#fff');
    const n=Math.max(1,(S.players||[]).length);
    if(S.phase==='q'){for(let i=0;i<n;i++)D.em(g,'👾',lerp(600,240,prog)+i%3*36,120+i*14%60+Math.sin(t*5+i)*4,34)}
    else{for(let i=0;i<T.zap;i++)D.em(g,'💥',300+i*40,110+i%2*30,34);for(let i=0;i<T.miss;i++)D.em(g,'👾',170+i*30,150,30)}}},
 {k:'dive',name:'Treasure Dive',em:'🤿',color:'#0097a7',mode:'split',short:'The answers are split between the team! Only the one who has the right answer should tap it.',
  init:()=>({tr:0,goal:8,ox:5,oxMax:5}),
  step(T,o){if(o.ok)T.tr++;else T.ox--;if(T.tr>=T.goal)return'win';if(T.ox<=0)return'lose'},
  stat:T=>`💎 ${T.tr}/${T.goal} · 🫧 air ${T.ox}`,
  draw(g,T,t,S,e){D.sky(g,'#0a5f7f','#03203a');for(let i=0;i<14;i++)D.circ(g,(i*53)%LW,LH-((t*40+i*37)%LH),3+i%3,'rgba(255,255,255,.35)');
    D.rect(g,0,205,LW,25,'#c2a26a');D.em(g,'🪸',560,190,40);D.em(g,'🐠',(t*60)%(LW+80)-40,60,28);
    D.em(g,'🤿',300,110+Math.sin(t*2)*8,56);D.em(g,'🧰',460,196,34);
    for(let i=0;i<T.goal;i++)D.em(g,i<T.tr?'💎':'▫️',40+i*28,30,i<T.tr?22:14);
    for(let i=0;i<T.oxMax;i++)D.em(g,i<T.ox?'🫧':'•',40+i*26,64,i<T.ox?20:12)}},
 {k:'garden',name:'Team Garden',em:'🌻',color:'#27ae60',mode:'all',short:'Right answers grow flowers. Wrong answers bring weeds, so pull them first!',
  init:n=>({plots:Array(Math.max(2,n+1)).fill(0),weeds:0,r:0,max:16}),
  step(T,o){let g=o.right;while(g>0&&T.weeds>0){T.weeds--;g--}while(g>0){const i=T.plots.findIndex(v=>v<3);if(i<0)break;const lo=T.plots.indexOf(Math.min(...T.plots));T.plots[lo]++;g--}
    T.weeds=Math.min(4,T.weeds+o.wrong);T.r++;if(T.plots.every(v=>v>=3))return'win';if(T.r>=T.max)return'lose'},
  stat:T=>`🌻 ${T.plots.filter(v=>v>=3).length}/${T.plots.length} · 🌾 weeds ${T.weeds} · ☀️ ${T.max-T.r} left`,
  draw(g,T,t,S,e){D.sky(g,'#a8e6ff','#fff7d6');D.circ(g,580,40,26,'#ffd43b');D.rect(g,0,170,LW,60,'#7a5230');
    const n=T.plots.length,w=Math.min(80,560/n);
    T.plots.forEach((v,i)=>{const x=320-(n*w)/2+w*i+w/2;D.rr(g,x-w/2+4,172,w-8,30,8,'#5e3b1f');D.em(g,['🟤','🌱','🌿','🌻'][v],x,v?150-v*6:186,v?20+v*12:14)});
    for(let i=0;i<T.weeds;i++)D.em(g,'🌾',60+i*30,200,24)}},
 {k:'station',name:'Station Repair',em:'🛰️',color:'#34495e',mode:'all',short:'Fix 4 space station modules while the air runs low. Everyone right gives extra air!',
  init:n=>({fix:0,need:4*Math.max(2,n),ox:100}),
  step(T,o){T.fix=Math.min(T.need,T.fix+o.right);if(o.all&&o.n>1)T.ox=Math.min(100,T.ox+8);T.ox=Math.max(0,T.ox-7);if(T.fix>=T.need)return'win';if(T.ox<=0)return'lose'},
  stat:T=>`🔧 ${T.fix}/${T.need} fixes · 💨 air ${T.ox}%`,
  draw(g,T,t,S,e){D.sky(g,'#050b1f','#1b2550');D.stars(g,50,11);D.em(g,'🌍',570,190,90);
    const per=T.need/4;for(let m=0;m<4;m++){const x=90+m*115,f=Math.max(0,Math.min(1,(T.fix-m*per)/per));
      D.rr(g,x,90,90,60,10,f>=1?'#2ecc71':'#5d6d7e');D.bar(g,x+8,160,74,10,f,'#ffcf3f');D.em(g,f>=1?'✅':'🔧',x+45,120,26)}
    D.rect(g,90,117,435,6,'#95a5a6');D.em(g,'🧑‍🚀',60+Math.sin(t)*6,60,32);
    D.bar(g,90,30,300,14,T.ox/100,T.ox>35?'#3fa7ff':'#ff6b6b');D.txt(g,'AIR',410,37,13,'#fff','left')}},
 {k:'kitchen',name:'Pizza Kitchen',em:'🍕',color:'#d35400',mode:'all',short:'Each right answer adds a topping. Finish each pizza before the customer runs out of patience!',
  init:n=>({need:Math.max(2,Math.ceil(n*1.3)),top:0,pat:3,hearts:3,served:0,goal:5}),
  step(T,o){T.top+=o.right;if(T.top>=T.need){T.served++;T.top=0;T.pat=3}else{T.pat--;if(T.pat<=0){T.hearts--;T.top=0;T.pat=3}}if(T.served>=T.goal)return'win';if(T.hearts<=0)return'lose'},
  stat:T=>`🍕 served ${T.served}/${T.goal} · ❤️ ${T.hearts} · ⏳ ${T.pat}`,
  draw(g,T,t,S,e){D.sky(g,'#fff1e0','#ffd9b3');D.rect(g,0,170,LW,60,'#8b5a2b');for(let x=0;x<LW;x+=40)D.rect(g,x,0,20,18,x%80?'#e74c3c':'#fff');
    D.circ(g,250,150,70,'#f6c26b');D.circ(g,250,150,58,'#e8553f');const tp=['🧀','🍄','🫑','🍅','🫒','🍍'];
    for(let i=0;i<T.top;i++){const a=i/Math.max(1,T.need)*Math.PI*2;D.em(g,tp[i%tp.length],250+Math.cos(a)*32,150+Math.sin(a)*32,24)}
    D.rr(g,420,40,170,110,12,'#fff');D.txt(g,'ORDER',505,60,14,'#c0392b');D.txt(g,`${T.need} toppings`,505,88,17,'#333');
    for(let i=0;i<3;i++)D.em(g,i<T.pat?'⏳':'·',470+i*34,124,22);
    for(let i=0;i<3;i++)D.em(g,i<T.hearts?'❤️':'🤍',40+i*30,30,20);for(let i=0;i<T.served;i++)D.em(g,'🍕',40+i*30,64,20);D.em(g,'🧑‍🍳',110,170,46)}},
 {k:'climb',name:'Rope Climb',em:'🧗',color:'#6d4c41',mode:'all',short:'The team climbs when at least half get it right. All right? Climb twice! Reach the top before the storm.',
  init:()=>({h:0,top:8,r:0,storm:13}),
  step(T,o){if(o.right*2>=o.n&&o.right>0)T.h++;if(o.all&&o.n>1)T.h++;T.h=Math.min(T.top,T.h);T.r++;if(T.h>=T.top)return'win';if(T.r>=T.storm)return'lose'},
  stat:T=>`⛰️ ${T.h}/${T.top} · ⛈️ storm in ${T.storm-T.r}`,
  draw(g,T,t,S,e){const k=T.r/T.storm;D.sky(g,`rgb(${lerp(140,60,k)|0},${lerp(200,80,k)|0},${lerp(255,120,k)|0})`,'#e8f4ff');
    g.fillStyle='#7f8c8d';g.beginPath();g.moveTo(120,LH);g.lineTo(330,20);g.lineTo(540,LH);g.fill();g.fillStyle='#fff';g.beginPath();g.moveTo(290,70);g.lineTo(330,20);g.lineTo(370,70);g.fill();
    D.em(g,'🚩',338,14,24);g.strokeStyle='#e1b382';g.lineWidth=3;g.beginPath();g.moveTo(330,24);g.lineTo(330,LH);g.stroke();
    D.em(g,'🧗',345,lerp(205,40,T.h/T.top),36);D.em(g,'⛈️',lerp(620,380,k),lerp(20,40,k),48);
    for(let i=0;i<T.top;i++)D.rect(g,322,lerp(205,40,i/T.top),16,2,'#fff')}},
];
const GM=Object.fromEntries(GAMES.map(x=>[x.k,x]));
const MODE_TXT={all:'Everyone answers',turn:'Take turns',split:'Answers are split up'};

/* ---------- room state ---------- */
let N=null;   // the room: {online, host, code, ch, live}
let S=null;   // the shared state (host sends it to everyone)
let H=null;   // host-only: {deck, bag, a, alts, ai, picks, timer, next, botT}
const ME={id:rid(),jt:0,nick:'You'};
let ANSSIG='',GAIN={gid:null,n:0},EMOS={},DL=0,MYPICK=null,COUNT={gid:null,r:-1,right:0,total:0},REWARDED=null,ENDAT=0,LASTVIEW='',RAF=0,EMO_T=0,LASTR=-1,LASTPH='';

function onlineBlock(){
  if(!PCA)return'Online rooms work on Zanycade. You can still play with bots here.';
  try{
    if(!PCA.signedIn)return'Sign in to make or join a room. You can still play with bots.';
    if(PCA.limited)return'Online rooms open after a parent says yes. You can still play with bots.';
    if(PCA.profile&&PCA.profile.blocked)return'Online play is off for your account. You can still play with bots.';
    if(!PCA.realtime)return'Online rooms are not working right now. You can still play with bots.';
  }catch(e){return'Online rooms are not working right now. You can still play with bots.'}
  return'';
}
const decks=()=>A.allDecks().filter(d=>d.cards&&uniq(d.cards.map(c=>c.d)).length>=4);

/* ---------- networking ---------- */
function members(){if(!N||!N.online){return[{id:ME.id,nick:ME.nick,jt:ME.jt}]}let st={};try{st=N.ch.presenceState()||{}}catch(e){}
  return Object.keys(st).map(k=>{const m=(st[k]&&st[k][0])||{};return{id:k,nick:cleanNick(m.nick)||'Player',jt:+m.jt||0}}).filter(m=>m.jt).sort((a,b)=>a.jt-b.jt||(a.id<b.id?-1:1))}
function send(ev,p){if(!N||!N.online||!N.ch)return;try{const r=N.ch.send({type:'broadcast',event:ev,payload:p});if(r&&r.catch)r.catch(()=>{})}catch(e){}}
function connect(code,asHost){
  const R=PCA.realtime;if(!R){err(onlineBlock()||'Could not connect.');return}
  ME.nick=myNick();ME.jt=Date.now();
  const room={online:true,host:asHost,code,ch:null,live:false,seenHost:false};
  const ch=R.channel('study-room-'+code,{config:{broadcast:{self:false,ack:false},presence:{key:ME.id}}});room.ch=ch;N=room;
  const ok=()=>N===room;
  ch.on('broadcast',{event:'st'},m=>{if(ok()&&!room.host)gotState((m&&m.payload)||{})});
  ch.on('broadcast',{event:'ans'},m=>{if(ok()&&room.host){const p=(m&&m.payload)||{};if(members().some(x=>x.id===p.id))hostAnswer(String(p.id),p.r|0,p.i|0)}});
  ch.on('broadcast',{event:'hi'},()=>{if(ok()&&room.host)bcast()});
  ch.on('broadcast',{event:'emo'},m=>{if(ok()){const p=(m&&m.payload)||{};showEmo(String(p.id),p.m|0)}});
  ch.on('presence',{event:'sync'},()=>{if(ok())onPresence()});
  const to=setTimeout(()=>{if(ok()&&!room.live){leave();err('Could not connect to the room. Check your internet and try again.')}},10000);
  ch.subscribe(st=>{if(!ok())return;
    if(st==='SUBSCRIBED'){room.live=true;clearTimeout(to);try{const r=ch.track({nick:ME.nick,jt:ME.jt});if(r&&r.catch)r.catch(()=>{})}catch(e){}
      if(asHost){hostLobby();show()}else{send('hi',{});setTimeout(()=>{if(ok()&&!S){const others=members().filter(x=>x.id!==ME.id);if(!others.length){leave();err(`No room with the code ${code}. Check the code and try again.`)}}},4000);
        setTimeout(()=>{if(ok()&&!S){leave();err('That room did not answer. Ask your friend for the code again.')}},9000)}}
    else if((st==='CHANNEL_ERROR'||st==='TIMED_OUT')&&!room.live){clearTimeout(to);leave();err('Could not connect to the room. Check your internet and try again.')}});
  show();
}
function onPresence(){const ms=members();
  if(N.host){syncPlayers();if(S.phase==='q'&&S.mode==='all'&&H&&Object.keys(H.picks).length>=S.players.length&&S.players.length)resolveRound();else bcast();return}
  const idx=ms.findIndex(m=>m.id===ME.id);if(idx>=MAXP){leave();err('That room is full (6 players).');return}
  if(S&&S.host){if(ms.some(m=>m.id===S.host))N.seenHost=true;else if(N.seenHost){leave();err('The host left, so the room closed.');}}
}

/* ---------- host ---------- */
function hostLobby(){const ds=decks();const pick=(S&&S.deck)||{id:(ds[0]||{}).id,title:(ds[0]||{}).title};
  S={host:ME.id,code:N.code,online:N.online,phase:'lobby',k:(S&&S.k)||'launch',deck:pick,players:(S&&S.players)||[],r:0,T:null,gid:null};
  H={picks:{},botT:[]};syncPlayers();bcast()}
function syncPlayers(){const hum=members().slice(0,MAXP);if(N&&N.host&&!hum.some(m=>m.id===ME.id))hum.unshift({id:ME.id,nick:ME.nick,jt:ME.jt});if(hum.length>MAXP)hum.length=MAXP;const old=Object.fromEntries((S.players||[]).map(p=>[p.id,p]));
  let bots=(S.players||[]).filter(p=>p.bot);while(hum.length+bots.length>MAXP)bots.pop();
  S.players=[...hum.map(m=>({id:m.id,nick:m.nick,bot:false,sc:old[m.id]?old[m.id].sc:0})),...bots]}
function addBot(d){if(!S||S.phase!=='lobby')return;if(d>0){if(S.players.length>=MAXP)return;const used=S.players.map(p=>p.nick),nm=BOTN.find(b=>!used.includes(b))||'Bot';S.players.push({id:'bot-'+rid(),nick:nm,bot:true,sc:0})}
  else{const i=S.players.map(p=>p.bot).lastIndexOf(true);if(i>=0)S.players.splice(i,1)}bcast()}
function bcast(){if(!S||!N)return;S.left=H&&H.dl&&S.phase==='q'?Math.max(0,H.dl-Date.now()):0;const p=JSON.parse(JSON.stringify(S));send('st',p);gotState(p)}
function clearHost(){if(!H)return;clearTimeout(H.timer);clearTimeout(H.next);(H.botT||[]).forEach(clearTimeout);H.botT=[]}
function mkQ(deck,card){const q=card.t,a=card.d,alts=uniq(deck.cards.filter(c=>c.t===q).map(c=>c.d));let w=(card.w||[]).filter(x=>!alts.includes(x));
  const pool=shuf(uniq(deck.cards.map(c=>c.d)).filter(x=>!alts.includes(x)&&!w.includes(x)));w=uniq(w).slice(0,3).concat(pool).slice(0,3);return{q,a,alts,opts:shuf([a,...w])}}
function deal(){if(!H.bag||!H.bag.length)H.bag=shuf(H.deck.cards.slice());let c=H.bag.shift();if(c===H.lastC&&H.bag.length){H.bag.push(c);c=H.bag.shift()}H.lastC=c;return c}
const isRight=i=>{const o=S.q.opts[i];return o===H.a||H.alts.includes(o)};
function hostStart(){if(!S||!N||!N.host)return;const deck=A.findDeck(S.deck.id)||decks()[0];if(!deck){err('Pick a deck with at least 4 different answers.');return}
  if(!S.players.length)syncPlayers();clearHost();H.deck=deck;H.bag=null;S.deck={id:deck.id,title:deck.title};S.gid=rid();S.r=0;S.end=null;S.win=null;S.players.forEach(p=>p.sc=0);
  S.T=GM[S.k].init(S.players.length);hostRound()}
function hostRound(){if(!S||!H)return;clearHost();if(N.online)syncPlayers();const g=GM[S.k];S.r++;S.mode=g.mode;
  const Q=mkQ(H.deck,deal());H.a=Q.a;H.alts=Q.alts;H.picks={};S.q={q:Q.q,opts:Q.opts};S.ai=null;S.ans={};S.owner=null;S.split=null;S.last=null;S.end=null;
  const pl=S.players;if(g.mode==='turn')S.owner=pl[(S.r-1)%pl.length].id;
  if(g.mode==='split'){const sp={};pl.forEach(p=>sp[p.id]=[]);shuf([0,1,2,3].slice(0,Q.opts.length)).forEach((ix,j)=>sp[pl[j%pl.length].id].push(ix));S.split=sp}
  H.ai=Q.opts.indexOf(Q.a);H.dl=Date.now()+ROUND_MS;S.phase='q';bcast();
  for(const p of pl){if(!p.bot)continue;const at=(2000+rnd(4000))*SPD;let pick=null;
    if(g.mode==='all'||(g.mode==='turn'&&S.owner===p.id))pick=Math.random()<.7?H.ai:shuf([0,1,2,3].filter(i=>i!==H.ai&&i<Q.opts.length))[0];
    else if(g.mode==='split'){const mine=S.split[p.id]||[];if(mine.includes(H.ai)){if(Math.random()<.78)pick=H.ai}else if(mine.length&&Math.random()<.07)pick=mine[rnd(mine.length)]}
    if(pick!=null)H.botT.push(setTimeout(()=>hostAnswer(p.id,S.r,pick),g.mode==='split'?at+1500*SPD:at))}
  H.timer=setTimeout(resolveRound,ROUND_MS)}
function hostAnswer(id,r,i){if(!H||!S||S.phase!=='q'||r!==S.r||!S.q)return;const p=S.players.find(x=>x.id===id);if(!p||id in H.picks)return;
  if(!(i>=0&&i<S.q.opts.length))return;if(S.mode==='turn'&&id!==S.owner)return;if(S.mode==='split'&&!((S.split||{})[id]||[]).includes(i))return;
  H.picks[id]=i;S.ans[id]=1;
  if(S.mode!=='all'||Object.keys(H.picks).length>=S.players.length)return resolveRound();bcast()}
function resolveRound(){if(!S||S.phase!=='q')return;clearHost();let right=0,wrong=0;const ans={};
  for(const id in H.picks){const ok=isRight(H.picks[id]);ans[id]={i:H.picks[id],ok};const p=S.players.find(x=>x.id===id);if(ok){right++;if(p)p.sc++}else wrong++}
  const n=S.mode==='all'?Math.max(1,S.players.length):1,o={right,wrong,n,ok:right>0,all:right>=n};
  S.ans=ans;S.ai=H.ai;S.last={right,n};const end=GM[S.k].step(S.T,o)||null;S.end=end;S.phase='res';bcast();
  H.next=setTimeout(()=>{if(!S)return;if(end){S.phase='end';S.win=end==='win';bcast()}else hostRound()},RES_MS)}

/* ---------- everyone: show the state ---------- */
function gotState(p){if(!p||!p.phase||!N)return;if(!N.host){if(!GM[p.k]||!Array.isArray(p.players))return;
    p.players=p.players.slice(0,MAXP).map(x=>({id:String(x.id),nick:cleanNick(x.nick)||'Player',bot:!!x.bot,sc:x.sc|0}))}
  const prev=S;S=p;if(N.online&&!N.host&&S.host&&members().some(m=>m.id===S.host))N.seenHost=true;
  if(S.phase==='q'&&(LASTR!==S.r||LASTPH!=='q'||!prev||prev.gid!==S.gid)){DL=Date.now()+(S.left||ROUND_MS);MYPICK=null;if(LASTPH!=='q'||LASTR!==S.r)SFX.play('tick')}
  if(S.phase==='res'&&LASTPH!=='res'){countMine();const a=S.ans&&S.ans[ME.id];if(a)SFX.play(a.ok?'good':'bad');else SFX.play(S.last&&S.last.right?'good':'flip');
    if(S.end)ENDAT=performance.now()}
  if(S.phase==='end'&&LASTPH!=='end')finishMine();
  LASTR=S.r;LASTPH=S.phase;show();paint()}
function countMine(){if(COUNT.gid!==S.gid)COUNT={gid:S.gid,r:-1,right:0,total:0};if(COUNT.r===S.r)return;COUNT.r=S.r;const a=S.ans&&S.ans[ME.id];
  const asked=S.mode==='all'||(S.mode==='turn'&&S.owner===ME.id);if(a){COUNT.total++;if(a.ok)COUNT.right++}else if(asked)COUNT.total++}
function finishMine(){if(REWARDED===S.gid)return;REWARDED=S.gid;const g=GM[S.k];let gain=0;
  try{gain=A.teamReward({name:g.name,deckId:S.deck&&S.deck.id,deckTitle:S.deck&&S.deck.title,right:COUNT.gid===S.gid?COUNT.right:0,total:COUNT.gid===S.gid?COUNT.total:0,win:!!S.win,score:(S.win?'Team won':'Team tried')+' · '+g.stat(S.T)})}catch(e){console.error(e)}
  GAIN={gid:S.gid,n:gain};setTimeout(()=>{SFX.play(S&&S.win?'win':'lose');if(S&&S.win)FX.confetti()},200);
  if(gain)setTimeout(()=>{const el=$('#tgGain');if(el)A.flyCoins(el,gain)},700)}

/* ---------- views ---------- */
function view(){if(!N||!S)return N?'vRoom':'vTeam';return S.phase==='lobby'?'vRoom':'vTGame'}
function show(){const v=view();if(location.hash.slice(1)!=='team')return;if(v!==LASTVIEW||$('#'+v).classList.contains('hide')){LASTVIEW=v;A.show(v,'team')}if(v==='vTGame')loop();render()}
function err(m){const e=$('#tmErr');if(e)e.textContent=m||'';if(m){N=null;S=null;LASTVIEW='';if(location.hash.slice(1)==='team')A.show('vTeam','team');renderMenu()}}
function render(){const v=view();if(v==='vTeam')renderMenu();else if(v==='vRoom')renderRoom();else paint()}
const gcard=(g,on,dis)=>`<button class="tmcard${on?' on':''}" data-tg="${g.k}" style="--c:${g.color}"${dis?' disabled':''}><span class="tmart" aria-hidden="true">${g.em}</span><span class="tmtx"><b>${esc(g.name)}</b><span class="tmmode">${MODE_TXT[g.mode]}</span><span class="gd">${esc(g.short)}</span></span></button>`;
function renderMenu(){const why=onlineBlock();$('#tmNote').textContent=why;$('#tmNote').classList.toggle('hide',!why);
  $('#tmMake').disabled=!!why;$('#tmJoin').disabled=!!why;$('#tmCode').disabled=!!why;
  const box=$('#tmGames');if(!box.dataset.done){box.innerHTML=GAMES.map(g=>gcard(g,false,false)).join('');box.dataset.done=1}}
const chip=(p,i,extra)=>`<span class="tmp${p.id===ME.id?' me':''}" data-pid="${esc(p.id)}" style="--pc:${PCOL[i%PCOL.length]}"><i>${p.bot?'🤖':p.id===(S&&S.host)?'👑':'🙂'}</i><b>${esc(p.nick)}${p.id===ME.id?' (you)':''}</b>${extra||''}${(e=>e&&Date.now()-e.at<2600?`<em class="tbub on">${esc(QUICK[e.m])}</em>`:'<em class="tbub"></em>')(EMOS[p.id])}</span>`;
function renderRoom(){if(!N)return;const host=N.host;
  $('#rmCode').textContent=N.online?N.code:'🤖';$('#rmCodeLab').textContent=N.online?'Room code':'Playing with bots';
  $('#rmHint').textContent=!N.online?'Pick a game and a deck, then press Start.':!S?'Connecting…':host?'Tell your friends this code. They open Team in Study Arcade and type it.':'You are in! The host picks the game and the deck.';
  if(!S){$('#rmPl').innerHTML='';return}
  $('#rmPl').innerHTML=S.players.map((p,i)=>chip(p,i)).join('')+(S.players.length<MAXP&&N.online?`<span class="tmp empty"><i>➕</i><b>${MAXP-S.players.length} more can join</b></span>`:'');
  const gb=$('#rmGames');gb.innerHTML=GAMES.map(g=>gcard(g,g.k===S.k,!host)).join('');
  const sel=$('#rmDeck');if(host){const ds=decks(),cur=S.deck&&S.deck.id;if(sel.dataset.sig!==ds.map(d=>d.id).join()){sel.innerHTML=ds.map(d=>`<option value="${esc(d.id)}">${esc(d.title)} (${d.cards.length})</option>`).join('');sel.dataset.sig=ds.map(d=>d.id).join()}if(cur)sel.value=cur}
  sel.classList.toggle('hide',!host);$('#rmDeckTxt').classList.toggle('hide',host);$('#rmDeckTxt').textContent=S.deck&&S.deck.title?S.deck.title:'';
  $('#rmBots').classList.toggle('hide',!host);$('#rmBot').disabled=S.players.length>=MAXP;$('#rmBotX').disabled=!S.players.some(p=>p.bot);
  $('#rmStart').classList.toggle('hide',!host);$('#rmWait').classList.toggle('hide',host);
  const g=GM[S.k];$('#rmInfo').textContent=`${g.em} ${g.name}: ${g.short}`;
  emoRow('#rmEmo')}
function emoRow(sel){const el=$(sel);if(el.dataset.done)return;el.innerHTML=QUICK.map((q,i)=>`<button class="emob" data-emo="${i}">${esc(q)}</button>`).join('');el.dataset.done=1}
function paint(){if(!S||S.phase==='lobby'||view()!=='vTGame')return;const g=GM[S.k];
  $('#tgTitle').textContent=`${g.em} ${g.name}`;$('#tgStat').textContent=S.T?g.stat(S.T):'';
  $('#tgPl').innerHTML=S.players.map((p,i)=>{let st='';if(S.phase==='q'){if(S.mode==='turn'&&p.id===S.owner)st='<s class="tst turn">turn</s>';else if(S.ans&&S.ans[p.id])st='<s class="tst ok">✓</s>';else if(S.mode==='all')st='<s class="tst">…</s>'}
    else if(S.ans&&S.ans[p.id])st=`<s class="tst ${S.ans[p.id].ok?'ok':'no'}">${S.ans[p.id].ok?'✓':'✗'}</s>`;return chip(p,i,`<u>${p.sc}</u>${st}`)}).join('');
  emoRow('#tgEmo');
  const q=S.q||{q:'',opts:[]},mine=S.mode==='split'?((S.split||{})[ME.id]||[]):null,owner=S.players.find(p=>p.id===S.owner);
  $('#tgTag').textContent=MODE_TXT[S.mode]+` · round ${S.r}`;$('#tgQ').textContent=q.q;
  let msg='';if(S.phase==='q'){if(S.mode==='turn')msg=S.owner===ME.id?'Your turn! Answer for the team.':`${owner?owner.nick:'A teammate'}'s turn. Cheer them on!`;
    else if(S.mode==='split')msg=mine.length?'You hold some answers. Tap one only if it is right!':'You have no answers this round. Help with quick messages!';
    else msg=MYPICK?'Waiting for the team…':'Everyone answers. Pick the right one!'}
  else if(S.phase==='res'){const L=S.last||{right:0,n:1};msg=S.mode==='all'?`${L.right} of ${L.n} got it right!`:L.right?'Right! Great teamwork!':'Not this time.';if(S.end)msg+=S.end==='win'?' You did it!':' Out of time…'}
  $('#tgMsg').textContent=msg;
  const canAns=S.phase==='q'&&!MYPICK&&!(S.ans&&S.ans[ME.id])&&(S.mode==='all'||(S.mode==='turn'&&S.owner===ME.id)||S.mode==='split');
  const sig=[S.gid,S.r,S.phase,canAns,MYPICK&&MYPICK.i,(mine||[]).join()].join('|');if(sig!==ANSSIG){ANSSIG=sig;$('#tgAns').innerHTML=q.opts.map((o,i)=>{const hidden=mine&&!mine.includes(i)&&S.phase==='q';let cls='c'+i;
    if(S.phase!=='q'){if(i===S.ai)cls+=' right';else if(MYPICK&&MYPICK.i===i)cls+=' bad';else cls+=' gone'}else if(MYPICK&&MYPICK.i===i)cls+=' picked';
    const dis=!canAns||hidden;return`<button class="${cls}${hidden?' held':''}" data-ans="${i}"${dis?' disabled':''}><kbd>${i+1}</kbd><span>${hidden?'🤝 A teammate has this answer':esc(o)}</span></button>`}).join('');}
  $('#tgAns').classList.toggle('lock',!canAns);
  const end=$('#tgEnd');if(S.phase==='end'){const sc=S.players.slice().sort((a,b)=>b.sc-a.sc);end.classList.remove('hide');
    end.innerHTML=`<div class="card tgec"><div class="tgbig">${S.win?'🏆':'💪'}</div><h2>${S.win?'Team win!':'So close!'}</h2><p class="hint">${esc(g.name)} · ${esc(S.deck&&S.deck.title||'')}<br>${esc(g.stat(S.T))}</p>
      <ol class="tgsc">${sc.map(p=>`<li><b>${esc(p.nick)}${p.id===ME.id?' (you)':''}</b><span>${p.sc} right</span></li>`).join('')}</ol>
      <div class="tggain" id="tgGain"><i class="cico"></i> +${GAIN.gid===S.gid?GAIN.n:0} coins</div>
      <div class="row center">${N&&N.host?'<button class="btn" id="tgAgain">Play again</button><button class="btn ghost" id="tgRoom">Pick another game</button>':'<p class="hint">Waiting for the host to start the next game…</p>'}<button class="btn ghost" id="tgOut">Leave</button></div></div>`}
  else end.classList.add('hide')}
function loop(){if(RAF)return;const cv=$('#tgCv'),g=cv.getContext('2d');
  const f=()=>{RAF=0;if(!S||view()!=='vTGame'||$('#vTGame').classList.contains('hide'))return;RAF=requestAnimationFrame(f);
    const w=cv.clientWidth||LW,dpr=Math.min(2,window.devicePixelRatio||1),W=Math.round(w*dpr),Hh=Math.round(w*LH/LW*dpr);if(cv.width!==W||cv.height!==Hh){cv.width=W;cv.height=Hh}
    g.setTransform(W/LW,0,0,Hh/LH,0,0);const t=performance.now()/1000,left=S.phase==='q'?Math.max(0,DL-Date.now()):0,prog=1-left/ROUND_MS,e=S.end&&ENDAT?(performance.now()-ENDAT)/1000:-1;
    try{if(S.T)GM[S.k].draw(g,S.T,t,S,e,prog)}catch(x){}
    const tm=$('#tgTime');const sec=Math.ceil(left/1000);tm.textContent=S.phase==='q'?'⏱ '+sec:'';tm.classList.toggle('low',S.phase==='q'&&sec<=3)};
  RAF=requestAnimationFrame(f)}
function showEmo(id,m){if(!S||!(m>=0&&m<QUICK.length))return;if(!S.players.some(p=>p.id===id))return;
  EMOS[id]={m,at:Date.now()};$$(`[data-pid="${CSS.escape(id)}"] .tbub`).forEach(b=>{b.textContent=QUICK[m];b.classList.remove('on');void b.offsetWidth;b.classList.add('on')});
  setTimeout(()=>{const b=$$(`[data-pid="${CSS.escape(id)}"] .tbub`);if(EMOS[id]&&Date.now()-EMOS[id].at>=2500)b.forEach(x=>x.classList.remove('on'))},2700)}

/* ---------- actions ---------- */
function leave(){clearHost();if(N&&N.ch){const ch=N.ch;try{ch.untrack&&ch.untrack()}catch(e){}try{PCA.realtime.removeChannel(ch)}catch(e){}}N=null;S=null;H=null;LASTVIEW='';LASTPH='';LASTR=-1;MYPICK=null}
function makeRoom(){const why=onlineBlock();if(why){err(why);return}$('#tmErr').textContent='';let c='';for(let i=0;i<4;i++)c+=CODE_CH[rnd(CODE_CH.length)];connect(c,true)}
function joinRoom(){const why=onlineBlock();if(why){err(why);return}const c=($('#tmCode').value||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  if(c.length!==4||[...c].some(ch=>!CODE_CH.includes(ch))){$('#tmErr').textContent='Room codes have 4 letters and numbers, like K7PM.';return}$('#tmErr').textContent='';connect(c,false)}
function playBots(){leave();$('#tmErr').textContent='';ME.nick=myNick();ME.jt=Date.now();N={online:false,host:true,code:null};S=null;hostLobby();addBot(1);addBot(1);show()}
function answer(i){if(!S||S.phase!=='q'||MYPICK)return;const btn=$(`#tgAns [data-ans="${i}"]`);if(!btn||btn.disabled)return;MYPICK={r:S.r,i};SFX.play('flip');
  if(N.host)hostAnswer(ME.id,S.r,i);else{send('ans',{id:ME.id,r:S.r,i});paint()}}
function emo(m){const now=Date.now();if(now-EMO_T<1200)return;EMO_T=now;send('emo',{id:ME.id,m});showEmo(ME.id,m)}
function toRoom(){if(!N||!N.host||!S)return;clearHost();S.phase='lobby';S.T=null;bcast()}

document.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;
  if(t.id==='tmMake')makeRoom();else if(t.id==='tmJoin')joinRoom();else if(t.id==='tmBots')playBots();
  else if(t.id==='rmLeave'||t.id==='tgLeave'||t.id==='tgOut'){leave();A.show('vTeam','team');renderMenu()}
  else if(t.id==='rmBot')addBot(1);else if(t.id==='rmBotX')addBot(-1);else if(t.id==='rmStart'){SFX.init();hostStart()}
  else if(t.id==='tgAgain')hostStart();else if(t.id==='tgRoom')toRoom();
  else if(t.dataset.tg){const k=t.dataset.tg;if(view()==='vTeam'){if(!N){playBots();if(S){S.k=k;bcast()}}}else if(N&&N.host&&S&&S.phase==='lobby'){S.k=k;bcast()}}
  else if(t.dataset.ans!=null&&t.closest('#tgAns'))answer(+t.dataset.ans);
  else if(t.dataset.emo!=null)emo(+t.dataset.emo)});
document.addEventListener('change',e=>{if(e.target.id==='rmDeck'&&N&&N.host&&S){const d=A.findDeck(e.target.value);if(d){S.deck={id:d.id,title:d.title};bcast()}}});
document.addEventListener('keydown',e=>{if(e.target.id==='tmCode'&&e.key==='Enter'){joinRoom();return}if(view()!=='vTGame'||/INPUT|SELECT|TEXTAREA/.test((e.target.tagName||'')))return;if(/^[1-4]$/.test(e.key))answer(+e.key-1)});
window.addEventListener('pagehide',()=>{if(N)leave()});

A.setTeam({render,leave,view,_dbg:()=>({N,S,ME,COUNT})});
SA.team={GAMES,leave,_dbg:()=>({N:N&&{online:N.online,host:N.host,code:N.code},S,me:ME.id,count:COUNT})};
})();
