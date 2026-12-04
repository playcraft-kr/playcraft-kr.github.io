/* 3D 3인칭 학습 Games 13종 */
(()=>{
const I=SA.IMPL;
const acc=(r,t)=>(t?Math.round(r/t*100):0)+'%';
const hearts=(n,max=3,ch='♥')=>`<span class="hearts" aria-label="Lives ${n}">${ch.repeat(Math.max(0,n))}<span style="opacity:.3">${ch.repeat(Math.max(0,max-n))}</span></span>`;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ===== 1. Gold Rush Mine ===== */
const UP={
  mpq:{name:'Pickaxe (gold per question)',vals:[10,50,200,800,3000,12000,50000,200000],cost:[0,50,400,2000,20000,100000,500000,2000000],f:v=>v.toLocaleString('en-US')+'G'},
  str:{name:'Streak mining bonus',vals:[0,10,40,150,600,2500,10000,40000],cost:[0,100,750,3500,35000,150000,700000,3000000],f:v=>'+'+v.toLocaleString('en-US')+'G×streak'},
  mul:{name:'Ore multiplier',vals:[1,1.5,2,3,5,8,12,20],cost:[0,250,1500,7500,80000,400000,1500000,6000000],f:v=>'×'+v},
  ins:{name:'Hard hat (wrong-answer insurance)',vals:[0,25,50,75,90],cost:[0,300,2500,15000,90000],f:v=>v+'% protected'}};
const POW={fifty:{name:'50/50',desc:'Remove 2 wrong gems',k:4},dbl:{name:'Double Time',desc:'2× earnings for 30 sec',k:20},shield:{name:'Shield',desc:'No loss on your next wrong answer',k:6}};
I.gr=c=>{
  const o=c.opts.mode||'g1000000',goal=o[0]==='g'?+o.slice(1):0,limit=o[0]==='t'?+o.slice(1):0,next=c.dealer();
  const W=E3.world(c,{theme:'mine',arena:13,buttons:[{id:'shop',label:'Shop'},{id:'fifty',label:'50/50'}],keyMap:{e:'shop'},
    overlay:`<div class="w3panel hide" id="shopP"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Mine Shop</h3><button class="btn ghost sm" id="shopX">Close (E)</button></div><div class="shop" id="shop"></div></div>`});
  const S={money:0,shown:0,lv:{mpq:0,str:0,mul:0,ins:0},inv:{fifty:0,dbl:0,shield:0},streak:0,best:0,right:0,wrong:0,earned:0,dblUntil:0,shieldOn:0,t0:c.now(),wr:[],over:false};
  const val=k=>UP[k].vals[S.lv[k]],pc=k=>Math.max(50,Math.round(val('mpq')*POW[k].k));
  // 광산 식
  for(let i=0;i<4;i++){const l=new W.THREE.PointLight(0xffb347,.6,18);l.position.set(Math.cos(i*1.57)*10,3,Math.sin(i*1.57)*10);W.scene.add(l)}
  let set=null,cur=null;
  function stats(){const el=(c.now()-S.t0)/1000;c.setStats(`<span class="money" id="money">${c.fmt(S.shown)}<small>G</small></span><div class="prog"><i style="width:${goal?Math.min(100,S.money/goal*100):Math.max(0,(limit-el)/limit*100)}%"></i></div><span>${goal?`Goal <b>${c.fmt(goal)}G</b>`:`Left <b>${c.mmss(Math.max(0,limit-el))}</b>`}</span><span>Streak <b>${S.streak}</b></span>${c.now()<S.dblUntil?`<span class="dbl">2× ${Math.ceil((S.dblUntil-c.now())/1000)}s</span>`:''}`);if(limit&&el>=limit)end()}
  function ask(){cur=c.makeQ(next());W.setQ(cur.tag+'  · Run to the right gem',cur.q);set=W.choices(cur,{shape:'gem',onPick:pick});$('#w3btns [data-act=fifty]').textContent=`50/50 ×${S.inv.fifty}`}
  const $=s=>c.stage.querySelector(s);
  function pick(s,ok){if(S.over)return;
    if(ok){const bonus=val('str')*S.streak;S.streak++;S.best=Math.max(S.best,S.streak);S.right++;const g=(val('mpq')+bonus)*val('mul')*(c.now()<S.dblUntil?2:1);S.money+=g;S.earned+=g;
      s.flash(true);W.burst(s.g.position.clone().setY(1.2),0xffd76a,26);W.msg('+'+c.fmt(g)+'G','gold');c.hit(cur.card);c.fx.good(W.screen(s.g.position.clone().setY(1)));c.fx.coins(W.screen(s.g.position.clone().setY(1)),$('#money'));c.fx.combo(S.streak);W.fb('<span class="okc">Correct!</span>')}
    else{S.streak=0;S.wrong++;S.wr.push(cur.card);s.flash(false);set.list.forEach(x=>{if(x.ok)x.flash(true)});let loss=Math.round(val('mpq')*(1-val('ins')/100));if(S.shieldOn){S.shieldOn--;loss=0;W.msg('The shield blocked it!')}loss=Math.min(loss,S.money);S.money-=loss;if(loss)W.msg('−'+c.fmt(loss)+'G','bad');
      c.fx.bad();W.fb(`<span class="noc">Answer: ${esc(cur.a)}</span>`)}
    if(goal&&S.money>=goal)return setTimeout(end,500);
    setTimeout(()=>{if(S.over)return;set.remove();ask()},ok?550:1400)}
  function shopHTML(){return Object.entries(UP).map(([k,u])=>{const lv=S.lv[k],max=lv>=u.vals.length-1,cs=u.cost[lv+1];return `<div class="card up"><h3>${u.name}</h3><div class="dots">${u.vals.map((_,i)=>`<i class="${i<=lv?'on':''}"></i>`).join('')}</div><div class="vals"><span>Now ${u.f(u.vals[lv])}</span>${max?'<span>Max</span>':`<span>Next ${u.f(u.vals[lv+1])}</span>`}</div><button class="btn" data-u="${k}" ${max||S.money<cs?'disabled':''}>${max?'Done':c.fmt(cs)+'G'}</button></div>`}).join('')
    +`<div class="card powshop"><div class="pgrid">${Object.entries(POW).map(([k,p])=>`<div><b>${p.name}</b> <span class="hint">Owned ${S.inv[k]}</span><p>${p.desc}</p><button class="btn" data-b="${k}" ${S.money<pc(k)?'disabled':''}>${c.fmt(pc(k))}G</button></div>`).join('')}</div><p class="hint">Double Time and Shield activate right away. Use 50/50 with its on-screen button.</p></div>`}
  const shopP=$('#shopP');function toggleShop(v){shopP.classList.toggle('hide',v===undefined?!shopP.classList.contains('hide'):!v);if(!shopP.classList.contains('hide'))$('#shop').innerHTML=shopHTML()}
  W.on('shop',()=>toggleShop());$('#shopX').onclick=()=>toggleShop(false);
  W.on('fifty',()=>{if(!S.inv.fifty||!set)return;S.inv.fifty--;set.removeWrong(2);c.fx.sfx('buy');$('#w3btns [data-act=fifty]').textContent=`50/50 ×${S.inv.fifty}`});
  $('#shop').onclick=e=>{const b=e.target.closest('button');if(!b)return;
    if(b.dataset.u){const k=b.dataset.u,cs=UP[k].cost[S.lv[k]+1];if(cs!=null&&S.money>=cs){S.money-=cs;S.lv[k]++;c.fx.sfx('buy');c.fx.popup('Upgraded!','small')}}
    if(b.dataset.b){const k=b.dataset.b,cs=pc(k);if(S.money>=cs){S.money-=cs;c.fx.sfx('buy');if(k==='dbl')S.dblUntil=Math.max(c.now(),S.dblUntil)+30000;else if(k==='shield')S.shieldOn++;else S.inv[k]++;$('#w3btns [data-act=fifty]').textContent=`50/50 ×${S.inv.fifty}`}}
    $('#shop').innerHTML=shopHTML()};
  const mt=setInterval(()=>{S.shown+=Math.abs(S.money-S.shown)<1?S.money-S.shown:(S.money-S.shown)*.25;stats()},80);
  function end(){if(S.over)return;S.over=true;clearInterval(mt);W.stop();const el=Math.round((c.now()-S.t0)/1000),tot=S.right+S.wrong,won=goal&&S.money>=goal;
    c.finish({title:won?`Goal reached in ${Math.floor(el/60)}m ${el%60}s!`:limit?`${c.fmt(S.money)}G mined`:'Gold Rush over',stats:[['Accuracy',acc(S.right,tot)],['Correct',S.right+' / '+tot],['Best streak',S.best],['Gold mined',c.fmt(S.earned)+'G']],wrongs:S.wr,
      rec:won?{key:'gr-g',val:el}:limit?{key:'gr-t',val:S.money}:null,right:S.right,total:tot,score:won?'Goal '+c.mmss(el):c.fmt(S.money)+'G'})}
  ask();W.start();stats();
  return{stop(){S.over=true;clearInterval(mt);W.stop()},end};
};

/* ===== 2. True/False Plaza ===== */
I.ox=c=>{
  const sec=+c.opts.sec||60,next=c.dealer();
  const W=E3.world(c,{theme:'plaza',bounds:[-9,9,-6,6],cam:[0,12,12],side:`<div class="w3timer"><i id="rt"></i></div>`});
  const T=W.THREE;
  const mk=(x,color,txt)=>{const m=new T.Mesh(new T.PlaneGeometry(9,12),W.M(color,{transparent:true,opacity:.85}));m.rotation.x=-Math.PI/2;m.position.set(x,.01,0);m.receiveShadow=true;W.scene.add(m);
    const l=W.floorLabel(txt,{w:256,h:256,bg:'rgba(0,0,0,0)',fg:'#ffffff',font:220,r:0});l.scale.set(2,4,1);l.position.set(x,.03,0);W.scene.add(l)};
  mk(-4.5,0x2f74e0,'O');mk(4.5,0xe9503f,'X');
  const wall=new T.Mesh(new T.BoxGeometry(.25,.5,12),W.M(0xffffff));wall.position.set(0,.25,0);W.scene.add(wall);
  let score=0,streak=0,best=0,tot=0,wr=[],cur=null,over=false,rStart=0,rLen=4,judging=false;const t0=c.now();
  function ask(){const q=c.makeQ(next()),others=q.opts.filter(x=>x!==q.a),truth=!others.length||Math.random()<.5;cur={q,truth,shown:truth?q.a:others[c.rnd(others.length)]};
    W.setQ('If this pair matches, stand on O; if not, stand on X',`${cur.q.q}  ‖  ${cur.shown}`);rLen=Math.max(2.4,4.6-streak*.12);rStart=c.now();judging=false}
  W.onFrame(()=>{if(over)return;const left=sec-(c.now()-t0)/1000;if(left<=0)return end();
    const rl=rLen-(c.now()-rStart)/1000;const bar=c.stage.querySelector('#rt');if(bar)bar.style.width=Math.max(0,rl/rLen*100)+'%';
    c.setStats(`<span>Time left <b>${Math.ceil(left)}s</b></span><span>Correct <b>${score}</b></span><span>Streak <b>${streak}</b></span><span>Now <b>${Math.abs(W.P.pos.x)<.7?'Center':W.P.pos.x<0?'O':'X'}</b></span>`);
    if(rl<=0&&!judging){judging=true;tot++;const side=Math.abs(W.P.pos.x)<.7?null:W.P.pos.x<0;const ok=side===cur.truth;
      if(ok){score++;streak++;best=Math.max(best,streak);c.hit(cur.q.card);c.fx.good(W.screen(W.P.pos.clone().setY(1)));c.fx.combo(streak);W.burst(W.P.pos.clone().setY(1));W.fb('<span class="okc">Correct!</span>')}
      else{streak=0;wr.push(cur.q.card);c.fx.bad();W.fb(`<span class="noc">${side===null?'Not the center! ':''}The answer is ${cur.truth?'O':'X'} · ${esc(cur.q.q)} = ${esc(cur.q.a)}</span>`)}
      setTimeout(()=>{if(!over)ask()},ok?700:1600)}});
  function end(){if(over)return;over=true;W.stop();c.finish({title:`${score} correct!`,stats:[['Correct',score],['Accuracy',acc(score,tot)],['Best streak',best],['Questions answered',tot]],wrongs:wr,rec:tot?{key:'ox',val:score}:null,right:score,total:tot,coinRight:Math.max(0,score-(tot-score)),score:score+' correct'})}
  ask();W.start();
  return{stop(){over=true;W.stop()},end};
};

/* ===== 3. Rune Quest (Typing) ===== */
I.type=c=>{
  const n=+c.opts.n||15,list=c.shuf(c.cards).slice(0,Math.min(n,c.cards.length));
  const W=E3.world(c,{theme:'night',arena:13,overlay:`<form class="w3type hide" id="tf" autocomplete="off"><div class="qtag" id="tq"></div><div class="row"><input id="ti" aria-label="Answer" placeholder="Type your answer and press Enter"><button class="btn" id="tb">Check</button></div><div class="row"><button class="btn ghost sm" type="button" id="hint">First-letter hint</button><button class="btn ghost sm" type="button" id="skip">I don’t know</button><button class="btn ghost sm hide" type="button" id="override">Count it as right</button></div></form>`});
  const T=W.THREE;for(let i=0;i<30;i++){const a=Math.random()*6.28,r=14+Math.random()*4,tr=new T.Mesh(new T.ConeGeometry(1.2,4,7),W.M(0x24543f,{flatShading:true}));tr.position.set(Math.cos(a)*r,2,Math.sin(a)*r);tr.castShadow=true;W.scene.add(tr)}
  const moon=new T.PointLight(0x9fd0ff,.5,40);moon.position.set(0,10,0);W.scene.add(moon);
  const $=s=>c.stage.querySelector(s);
  let i=0,right=0,hints=0,wr=[],cur=null,stone=null,state='walk',over=false,hinted=false;
  const N=s=>String(s).toLowerCase().normalize('NFC').replace(/[\s.,!?'"·()~\-_;:]/g,'');
  const ok=(v,a)=>{const x=N(v);if(!x)return false;if(x===N(a)||(cur.alts||[]).some(z=>N(z)===x))return true;return!/\d/.test(a)&&a.split(/[,;\/]/).some(p=>N(p).length>1&&N(p)===x)};
  const stats=()=>c.setStats(`<span>Rune <b>${Math.min(i+1,list.length)}</b> / ${list.length}</span><span>Correct <b>${right}</b></span><span>Hint <b>${hints}</b></span>`);
  function spawn(){if(i>=list.length)return end();const card=list[i],d=c.dir();cur={card,q:d==='f'?card.t:card.d,a:d==='f'?card.d:card.t,alts:c.alts(card,d),d};
    const p=W.scatter(1,10,0)[0];stone=W.station(cur.q,{x:p[0],z:p[1],shape:'crystal',color:0x7bd3ff,i:0});state='walk';W.P.frozen=false;
    W.setQ('Find a glowing rune stone',`Answer the ${d==='f'?'back':'front'} to open it`);stats()}
  function openType(){state='type';W.P.frozen=true;W.P.vel.set(0,0,0);const f=$('#tf');f.classList.remove('hide');$('#tq').textContent=cur.q;const ti=$('#ti');ti.value='';ti.readOnly=false;$('#tb').textContent='Check';$('#override').classList.add('hide');$('#hint').disabled=false;$('#skip').disabled=false;hinted=false;W.fb('');setTimeout(()=>ti.focus(),30)}
  W.onFrame(()=>{if(state==='walk'&&stone&&W.nearest([stone],1.8))openType()});
  function after(good){stone.flash(good);W.burst(stone.g.position.clone().setY(1.5),good?0x7bf0ff:0xff5d4a);state='shown';$('#ti').readOnly=true;$('#tb').textContent='Next (Enter)';$('#hint').disabled=true;$('#skip').disabled=true;$('#ti').focus();stats()}
  $('#tf').onsubmit=e=>{e.preventDefault();if(over)return;if(state==='shown'){$('#tf').classList.add('hide');stone.remove();i++;return spawn()}if(state!=='type')return;
    const v=$('#ti').value;if(!v.trim())return;if(ok(v,cur.a)){right++;c.hit(cur.card);c.fx.good($('#ti'));W.fb('<span class="okc">Correct! The rune is open</span>');after(true)}
    else{wr.push(cur.card);c.fx.bad();W.fb(`<span class="noc">Answer: ${esc(cur.a)}</span>`);$('#override').classList.remove('hide');after(false)}};
  $('#hint').onclick=()=>{if(state!=='type'||hinted)return;hinted=true;hints++;W.fb(`First letter: ${esc(cur.a.trim()[0])}`);$('#ti').focus();stats()};
  $('#skip').onclick=()=>{if(state!=='type')return;wr.push(cur.card);c.fx.sfx('flip');W.fb(`<span class="noc">Answer: ${esc(cur.a)}</span>`);after(false)};
  $('#override').onclick=()=>{right++;c.hit(wr.pop());$('#override').classList.add('hide');W.fb('<span class="okc">Counted as right</span>');$('#ti').focus();stats()};
  function end(){if(over)return;over=true;W.stop();const full=i>=list.length,tot=full?list.length:(state==='shown'?i+1:i),a=tot?Math.round(right/tot*100):0;
    c.finish({title:`${right} runes opened (${a}%)`,stats:[['Accuracy',a+'%'],['Correct',right+' / '+tot],['Hint',hints],['Wrong',wr.length]],wrongs:wr,rec:full?{key:'type',val:a}:null,right,total:tot,score:a+'%'})}
  spawn();W.start();
  return{stop(){over=true;W.stop()},end};
};

/* ===== 4. Castle Defense (Monster Defense) ===== */
I.def=c=>{
  const base={13:1.1,10:1.5,7:2.1}[c.opts.lvl]||1.5,next=c.dealer();
  const W=E3.world(c,{theme:'grass',bounds:[-10,10,-11,11],cam:[0,13,11],groundSize:30});const T=W.THREE;
  const castle=new T.Group();[[-6,0],[6,0],[0,0]].forEach(([x])=>{const t=new T.Mesh(new T.BoxGeometry(x?2.4:9,x?4.5:3,2.4),W.M(0xcfc6b0));t.position.set(x,x?2.25:1.5,0);t.castShadow=true;castle.add(t)});
  const fl=new T.Mesh(new T.BoxGeometry(1.2,.7,.05),W.M(0xf2b632));fl.position.set(0,4.6,0);castle.add(fl);castle.position.z=-13.2;W.scene.add(castle);
  let hp=3,kills=0,wave=null,cur=null,over=false,tries=0,wr=[],missed=false;
  function monster(text,i,x){const g=new T.Group(),col=W.COLS[i%W.COLS.length];const b=new T.Mesh(new T.SphereGeometry(.85,20,14),W.M(col));b.position.y=.85;b.scale.y=.9;b.castShadow=true;g.add(b);
    [-.3,.3].forEach(ex=>{const e=new T.Mesh(new T.SphereGeometry(.2,10,8),W.M(0xffffff));e.position.set(ex,1.05,.7);g.add(e);const p=new T.Mesh(new T.SphereGeometry(.1,8,6),W.M(0x111111));p.position.set(ex,1.05,.88);g.add(p)});
    [-.45,.45].forEach(hx=>{const h=new T.Mesh(new T.ConeGeometry(.15,.5,8),W.M(0xfff3d6));h.position.set(hx,1.75,0);g.add(h)});
    const lb=W.label(text,{border:W.CSS[i%6],num:i+1});lb.position.y=3;g.add(lb);g.position.set(x,0,11);g.rotation.y=Math.PI;W.scene.add(g);return{g,lb,i,alive:true}}
  const stats=()=>c.setStats(`${hearts(hp)}<span>Defeated <b>${kills}</b></span><span>Speed <b>${(base+kills*.06).toFixed(1)}</b></span>`);
  function spawn(){cur=c.makeQ(next());missed=false;const n=cur.opts.length,xs=c.shuf([-7.5,-2.5,2.5,7.5].slice(0,Math.max(n,2))).slice(0,n);
    wave=cur.opts.map((t,i)=>Object.assign(monster(t,i,xs[i]+(Math.random()-.5)),{ok:t===cur.a,sp:base+kills*.06+Math.random()*.3}));
    W.setQ(cur.tag+'  · Bump the right monster',cur.q);stats()}
  function clear(){wave.forEach(m=>{if(m.alive){m.alive=false;W.scene.remove(m.g);W.disposeObj(m.g)}})}
  W.onFrame((dt)=>{if(over||!wave)return;for(const m of wave){if(!m.alive)continue;m.g.position.z-=m.sp*dt;m.g.position.y=Math.abs(Math.sin(W.T()*6+m.i))*.15;
      const d=Math.hypot(m.g.position.x-W.P.pos.x,m.g.position.z-W.P.pos.z);
      if(d<1.4&&W.P.stun<=0){tries++;if(m.ok){kills++;if(!missed)c.hit(cur.card);W.burst(m.g.position.clone().setY(1),W.COLS[m.i%5],30);c.fx.good(W.screen(m.g.position.clone().setY(1)));c.fx.sfx('boom');W.fb('<span class="okc">Defeated!</span>');clear();wave=null;stats();setTimeout(()=>{if(!over)spawn()},600);return}
        else{if(!missed){missed=true;wr.push(cur.card)}c.fx.bad();W.P.stun=.6;const dx=W.P.pos.x-m.g.position.x,dz=W.P.pos.z-m.g.position.z,k=2.2/Math.max(.1,Math.hypot(dx,dz));W.P.pos.x+=dx*k;W.P.pos.z+=dz*k;W.fb('<span class="noc">Not that monster!</span>');m.sp+=.4}}
      if(m.g.position.z<-11.4){m.alive=false;W.scene.remove(m.g);W.disposeObj(m.g);
        if(m.ok){hp--;if(!missed)wr.push(cur.card);c.fx.bad();c.fx.sfx('hit');W.fb(`<span class="noc">The castle was hit! Answer: ${esc(cur.a)}</span>`);clear();wave=null;stats();if(hp<=0)return setTimeout(end,900);setTimeout(()=>{if(!over)spawn()},1500);return}}}});
  function end(){if(over)return;over=true;W.stop();c.finish({title:`${kills} monsters defeated!`,stats:[['Defeated',kills],['Castle HP left',hp],['Bumps',tries],['Missed cards',wr.length]],wrongs:wr,rec:{key:'def',val:kills},right:kills,total:kills+wr.length,score:kills})}
  W.P.pos.z=-6;spawn();W.start();
  return{stop(){over=true;W.stop()},end};
};

/* ===== 5. Space Hunt (슈터) ===== */
I.shoot=c=>{
  const base={13:5,10:7,7:9.5}[c.opts.lvl]||7,next=c.dealer();
  const W=E3.world(c,{theme:'space',env:'far',bounds:[-9,9,4,9],cam:[0,6.5,9],look:[0,1,-8],ground:false,space:'fire',buttons:[{id:'fire',label:'Fire',cls:'fire'}]});const T=W.THREE;
  const deck=new T.Mesh(new T.CylinderGeometry(1,1.1,.3,24),W.M(0x8899cc,{metalness:.4}));deck.position.y=-.15;W.P.obj.add(deck);
  const grid=new T.GridHelper(80,40,0x3a4a9a,0x232a5c);grid.position.y=-.4;W.scene.add(grid);
  W.P.pos.set(0,0,6.5);
  let lives=3,score=0,wave=0,rocks=[],bullets=[],cur=null,over=false,right=0,tot=0,wr=[],waveMiss=false,streak=0,cd=0,busy=false;
  const stats=()=>c.setStats(`${hearts(lives,3,'◆')}<span>Score <b>${c.fmt(score)}</b></span><span>Wave <b>${wave+1}</b></span>`);
  function spawn(){cur=c.makeQ(next());waveMiss=false;busy=false;const n=cur.opts.length,xs=c.shuf([-6.5,-2.2,2.2,6.5].slice(0,Math.max(n,2))).slice(0,n);
    rocks=cur.opts.map((t,i)=>{const g=new T.Group();const r=new T.Mesh(new T.IcosahedronGeometry(1.1,0),W.M(W.COLS[i%5],{flatShading:true,emissive:W.COLS[i%5],emissiveIntensity:.2}));r.castShadow=true;g.add(r);
      const lb=W.label(t,{border:W.CSS[i%6],num:i+1});lb.position.y=2.2;g.add(lb);g.position.set(xs[i],.6,-34-Math.random()*4);W.scene.add(g);return{g,r,i,ok:t===cur.a,alive:true}});
    W.setQ(`Wave ${wave+1}  · Shoot the right asteroid (Space / Fire)`,cur.q);stats()}
  function kill(rk){rk.alive=false;W.burst(rk.g.position,W.COLS[rk.i%5],28);W.scene.remove(rk.g);W.disposeObj(rk.g)}
  W.on('fire',()=>{if(over||cd>0||busy)return;cd=.28;c.fx.sfx('laser');const b=new T.Mesh(new T.SphereGeometry(.22,10,8),new T.MeshBasicMaterial({color:0x7bf0ff}));b.position.set(W.P.pos.x,1,W.P.pos.z-1);W.scene.add(b);bullets.push(b)});
  W.onFrame(dt=>{if(over)return;cd-=dt;const sp=base+wave*.35;
    for(const rk of rocks){if(!rk.alive)continue;rk.g.position.z+=sp*dt;rk.r.rotation.x+=dt;rk.r.rotation.y+=dt*.7;
      if(rk.ok&&rk.g.position.z>W.P.pos.z+.5){rk.alive=false;lives--;streak=0;tot++;if(!waveMiss){waveMiss=true;wr.push(cur.card)}c.fx.bad();W.fb(`<span class="noc">Missed it! Answer: ${esc(cur.a)}</span>`);rocks.forEach(x=>{if(x.alive)kill(x)});W.scene.remove(rk.g);W.disposeObj(rk.g);stats();busy=true;if(lives<=0)return setTimeout(end,700);setTimeout(()=>{if(!over)spawn()},1400)}
      else if(!rk.ok&&rk.g.position.z>W.P.pos.z+3){rk.alive=false;W.scene.remove(rk.g);W.disposeObj(rk.g)}}
    for(let k=bullets.length-1;k>=0;k--){const b=bullets[k];b.position.z-=32*dt;let hit=null;for(const rk of rocks)if(rk.alive&&b.position.distanceTo(rk.g.position)<1.5){hit=rk;break}
      if(hit||b.position.z<-45){W.scene.remove(b);b.geometry.dispose();b.material.dispose();bullets.splice(k,1)}
      if(hit&&!busy){tot++;kill(hit);if(hit.ok){right++;streak++;if(!waveMiss)c.hit(cur.card);const pts=100+Math.max(0,Math.round((hit.g.position.z+34)*-4+150))+wave*10;score+=Math.max(100,pts);c.fx.good(W.screen(hit.g.position));c.fx.sfx('boom');c.fx.combo(streak);W.fb('<span class="okc">Hit!</span>');wave++;busy=true;rocks.forEach(x=>{if(x.alive)kill(x)});stats();setTimeout(()=>{if(!over)spawn()},700)}
        else{lives--;streak=0;if(!waveMiss){waveMiss=true;wr.push(cur.card)}c.fx.bad();W.fb('<span class="noc">Wrong asteroid! Shield −1</span>');stats();if(lives<=0){busy=true;setTimeout(end,600)}}}}});
  function end(){if(over)return;over=true;W.stop();c.finish({title:`${c.fmt(score)} pts!`,stats:[['Score',c.fmt(score)],['Wave',wave],['Accuracy',acc(right,tot)],['Missed cards',wr.length]],wrongs:wr,rec:{key:'shoot',val:score},right,total:Math.max(tot,right),score:c.fmt(score)+' pts'})}
  spawn();W.start();
  return{stop(){over=true;W.stop()},end};
};

/* ===== 6. Lane Runner ===== */
I.run=c=>{
  const base={13:10,10:13,7:17}[c.opts.lvl]||13,next=c.dealer();
  const W=E3.world(c,{theme:'grass',env:'far',customMove:true,cam:[0,4.6,8],look:[0,1.4,-7],groundSize:80});const T=W.THREE;
  const road=new T.Mesh(new T.PlaneGeometry(10,200),W.M(0x3a3f47));road.rotation.x=-Math.PI/2;road.position.set(0,.02,-60);road.receiveShadow=true;W.scene.add(road);
  const dashes=[];for(let i=0;i<40;i++)for(const x of [-2.5,0,2.5]){const d=new T.Mesh(new T.PlaneGeometry(.18,1.6),new T.MeshBasicMaterial({color:0xf4efe3}));d.rotation.x=-Math.PI/2;d.position.set(x,.03,-i*5);d.userData.x=x;W.scene.add(d);dashes.push(d)}
  const trees=[];for(let i=0;i<30;i++){const tr=new T.Group();const tk=new T.Mesh(new T.CylinderGeometry(.2,.25,1.2,8),W.M(0x7a5a36));tk.position.y=.6;const lf=new T.Mesh(new T.ConeGeometry(1,2.4,8),W.M(0x2f8a4e,{flatShading:true}));lf.position.y=2.2;lf.castShadow=true;tr.add(tk,lf);tr.position.set((i%2?1:-1)*(7+Math.random()*4),0,-i*7);W.scene.add(tr);trees.push(tr)}
  let lanes=4,lane=1,v=base,dist=0,hp=3,right=0,tot=0,wr=[],combo=0,over=false,row=null,cur=null,lastJx=0;
  const LX=n=>i=>(i-(n-1)/2)*2.5;
  const stats=()=>c.setStats(`${hearts(hp)}<span>Distance <b>${c.fmt(dist)}m</b></span><span>Combo <b>${combo}</b></span>`);
  function spawn(){cur=c.makeQ(next());lanes=cur.opts.length;lane=Math.min(lane,lanes-1);const lx=LX(lanes);
    row={z:-62,items:cur.opts.map((t,i)=>{const g=new T.Group(),col=W.COLS[i%5];[-1.05,1.05].forEach(px=>{const p=new T.Mesh(new T.BoxGeometry(.18,2.6,.18),W.M(col));p.position.set(px,1.3,0);p.castShadow=true;g.add(p)});
      const lb=W.label(t,{border:W.CSS[i%6],num:i+1,font:64});lb.scale.set(2.3,1.15,1);lb.position.y=3.2;g.add(lb);const bar=new T.Mesh(new T.BoxGeometry(2.3,.18,.18),W.M(col));bar.position.y=2.6;g.add(bar);
      g.position.set(lx(i),0,-62);W.scene.add(g);return{g,ok:t===cur.a}})};W.setQ(cur.tag+'  · Switch to the lane with the right gate!',cur.q);stats()}
  function setLane(d){lane=Math.max(0,Math.min(lanes-1,lane+d))}
  W.on('left',()=>setLane(-1));W.on('right',()=>setLane(1));
  const KD=e=>{if(c.paused()||over)return;const k=E3.keyOf(e);if(k==='arrowleft'||k==='a'){setLane(-1);e.preventDefault()}if(k==='arrowright'||k==='d'){setLane(1);e.preventDefault()}if(/^[1-4]$/.test(k)&&+k<=lanes)lane=+k-1};document.addEventListener('keydown',KD);
  let sx=null;W.renderer.domElement.addEventListener('pointerdown',e=>{sx=e.clientX});W.renderer.domElement.addEventListener('pointerup',e=>{if(sx==null)return;const dx=e.clientX-sx;if(Math.abs(dx)>30)setLane(dx>0?1:-1);else{const r=W.box.getBoundingClientRect();setLane(e.clientX<r.left+r.width/2?-1:1)}sx=null});
  W.onFrame(dt=>{if(over)return;const jx=W.input.jx||0;if(Math.abs(jx)>.6&&Math.abs(lastJx)<=.6)setLane(jx>0?1:-1);lastJx=jx;
    const lx=LX(lanes);W.P.pos.x+=(lx(lane)-W.P.pos.x)*Math.min(1,dt*12);W.P.vel.set(0,0,-1);W.P.yaw=Math.PI;W.P.obj.rotation.y=Math.PI;W.P.vel.z=-v*.4;
    const dz=v*dt;dist+=dz;for(const d of dashes){d.position.z+=dz;if(d.position.z>8)d.position.z-=200}for(const tr of trees){tr.position.z+=dz;if(tr.position.z>10)tr.position.z-=210}
    if(row){row.z+=dz;row.items.forEach(it=>it.g.position.z=row.z);
      if(row.z>-.2){const it=row.items[lane];tot++;const ok=it&&it.ok;if(ok){right++;combo++;c.hit(cur.card);v+=.45;c.fx.good(W.screen(W.P.pos.clone().setY(1)));c.fx.combo(combo);W.burst(W.P.pos.clone().setY(1.2));W.fb('<span class="okc">Passed!</span>')}
        else{hp--;combo=0;wr.push(cur.card);c.fx.bad();W.fb(`<span class="noc">Answer: ${esc(cur.a)}</span>`)}
        row.items.forEach(x=>{W.scene.remove(x.g);W.disposeObj(x.g)});row=null;stats();if(hp<=0)return setTimeout(end,700);setTimeout(()=>{if(!over)spawn()},ok?300:1000)}}
    if(Math.floor(dist)%5===0)stats()});
  function end(){if(over)return;over=true;document.removeEventListener('keydown',KD);W.stop();const d=Math.round(dist);c.finish({title:`${c.fmt(d)}m run!`,stats:[['Distance',c.fmt(d)+'m'],['Gates passed',right],['Accuracy',acc(right,tot)],['Missed cards',wr.length]],wrongs:wr,rec:{key:'run',val:d},right,total:tot,score:c.fmt(d)+'m'})}
  W.P.pos.set(LX(4)(1),0,0);spawn();W.start();
  return{stop(){over=true;document.removeEventListener('keydown',KD);W.stop()},end};
};

/* ===== 7. Quiz Snake ===== */
I.snake=c=>{
  const CO=20,RO=13,tick0=+c.opts.spd||165,next=c.dealer();
  const W=E3.world(c,{theme:'garden',envR:13.5,customMove:true,cam:[0,17,10],look:[0,0,.5],groundSize:40,noJoy:false});const T=W.THREE;
  W.P.obj.visible=false;W.P.pos.set(0,0,0);
  const cx=x=>x-(CO-1)/2,cz=y=>y-(RO-1)/2;
  const board=new T.Mesh(new T.PlaneGeometry(CO,RO),W.M(0x7fc46a));board.rotation.x=-Math.PI/2;board.position.y=.03;board.receiveShadow=true;W.scene.add(board);
  [[0,-RO/2-.25,CO+1,.5],[0,RO/2+.25,CO+1,.5],[-CO/2-.25,0,.5,RO],[CO/2+.25,0,.5,RO]].forEach(([x,z,w,d])=>{const f=new T.Mesh(new T.BoxGeometry(w,.6,d),W.M(0x8a6a4a));f.position.set(x,.3,z);f.castShadow=true;W.scene.add(f)});
  const col=new T.Color(c.avatarColor());const segM=W.M(col),headM=W.M(col.clone().offsetHSL(0,0,.1));const segG=new T.SphereGeometry(.46,16,12);
  let snake,dir,ndir,grow=0,foods=[],segs=[],started=false,lives=3,score=0,tot=0,wr=[],over=false,acc0=0,tick=tick0,cur=null,missed=false;
  const eyes=new T.Group();[-.18,.18].forEach(x=>{const e=new T.Mesh(new T.SphereGeometry(.12,8,6),W.M(0xffffff));e.position.set(x,.25,.3);eyes.add(e);const p=new T.Mesh(new T.SphereGeometry(.06,6,4),W.M(0x111111));p.position.set(x,.27,.4);eyes.add(p)});W.scene.add(eyes);
  const reset=()=>{snake=[{x:6,y:6},{x:5,y:6},{x:4,y:6},{x:3,y:6}];dir={x:1,y:0};ndir=dir;started=false};
  const stats=()=>c.setStats(`${hearts(lives)}<span>Right answers eaten <b>${score}</b></span><span>Length <b>${snake.length}</b></span>`);
  const occ=(x,y)=>snake.some(s=>s.x===x&&s.y===y)||foods.some(f=>f.x===x&&f.y===y);
  function place(){const h=snake[0];let x,y,t=0;do{x=c.rnd(CO);y=c.rnd(RO);t++}while((occ(x,y)||Math.abs(x-h.x)+Math.abs(y-h.y)<4)&&t<400);return{x,y}}
  function clearFoods(){foods.forEach(f=>{W.scene.remove(f.g);W.disposeObj(f.g)});foods=[]}
  function newQ(){cur=c.makeQ(next());missed=false;clearFoods();cur.opts.forEach((o,i)=>{const p=place(),g=new T.Group();const fr=new T.Mesh(new T.SphereGeometry(.42,16,12),W.M(W.COLS[i%5]));fr.position.y=.45;fr.castShadow=true;g.add(fr);const lf=new T.Mesh(new T.ConeGeometry(.12,.3,6),W.M(0x2f8a4e));lf.position.y=.95;g.add(lf);
      const lb=W.label(o,{border:W.CSS[i%6],num:i+1,font:60});lb.scale.set(2.6,1.3,1);lb.position.y=1.9;g.add(lb);g.position.set(cx(p.x),0,cz(p.y));W.scene.add(g);foods.push({...p,i,ok:o===cur.a,g})});
    W.setQ(cur.tag+'  · Eat the right fruit',cur.q)}
  function syncSegs(){while(segs.length<snake.length){const m=new T.Mesh(segG,segM);m.castShadow=true;W.scene.add(m);segs.push(m)}while(segs.length>snake.length){const m=segs.pop();W.scene.remove(m)}
    snake.forEach((s,i)=>{segs[i].material=i?segM:headM;segs[i].scale.setScalar(i?.9:1.1)})}
  let prev=[];
  function step(){prev=snake.map(s=>({...s}));if(ndir.x!==-dir.x||ndir.y!==-dir.y)dir=ndir;const h={x:snake[0].x+dir.x,y:snake[0].y+dir.y};
    if(h.x<0||h.y<0||h.x>=CO||h.y>=RO||snake.slice(0,-1).some(s=>s.x===h.x&&s.y===h.y))return crash();
    snake.unshift(h);const f=foods.find(f=>f.x===h.x&&f.y===h.y);if(f)eat(f);if(grow>0)grow--;else snake.pop();syncSegs();while(prev.length<snake.length)prev.push({...snake[snake.length-1]})}
  function eat(f){tot++;W.burst(f.g.position.clone().setY(.6),W.COLS[f.i%5]);if(f.ok){score++;grow+=2;tick=Math.max(80,tick-6);if(!missed)c.hit(cur.card);c.fx.good(W.screen(f.g.position));W.fb('<span class="okc">Yum!</span>');newQ()}
    else{lives--;c.fx.bad();W.fb(`<span class="noc">Not #${f.i+1} · Answer: ${esc(cur.a)}</span>`);W.scene.remove(f.g);W.disposeObj(f.g);foods=foods.filter(x=>x!==f);if(!missed){missed=true;wr.push(cur.card)}for(let i=0;i<2&&snake.length>3;i++)snake.pop();if(lives<=0)return end()}stats()}
  function crash(){lives--;c.fx.bad();c.fx.sfx('hit');stats();if(lives<=0)return end();reset();syncSegs();prev=snake.map(s=>({...s}));W.msg('Bonk! Starting over')}
  function setDir(x,y){if(over)return;if(started&&x===-dir.x&&y===-dir.y)return;if(!started&&x===-dir.x&&y===-dir.y)dir={x,y};ndir={x,y};started=true}
  const KD=e=>{if(c.paused()||over||(e.target.matches&&e.target.matches('input')))return;const m={arrowup:[0,-1],arrowdown:[0,1],arrowleft:[-1,0],arrowright:[1,0],w:[0,-1],s:[0,1],a:[-1,0],d:[1,0]}[E3.keyOf(e)];if(m){e.preventDefault();setDir(m[0],m[1])}};document.addEventListener('keydown',KD);
  let ts0=null;W.renderer.domElement.addEventListener('pointerdown',e=>{ts0={x:e.clientX,y:e.clientY}});W.renderer.domElement.addEventListener('pointerup',e=>{if(!ts0)return;const dx=e.clientX-ts0.x,dy=e.clientY-ts0.y;if(Math.max(Math.abs(dx),Math.abs(dy))>25){if(Math.abs(dx)>Math.abs(dy))setDir(Math.sign(dx),0);else setDir(0,Math.sign(dy))}ts0=null});
  W.onFrame(dt=>{if(over)return;const jx=W.input.jx||0,jz=W.input.jz||0;if(Math.hypot(jx,jz)>.5){if(Math.abs(jx)>Math.abs(jz))setDir(Math.sign(jx),0);else setDir(0,Math.sign(jz))}
    acc0+=dt*1000;while(acc0>=tick){acc0-=tick;if(started&&!over)step()}if(over)return;const k=started?Math.min(1,acc0/tick):1;
    snake.forEach((s,i)=>{const p=prev[i]||s;segs[i]&&segs[i].position.set(cx(p.x+(s.x-p.x)*k),.46,cz(p.y+(s.y-p.y)*k))});
    if(segs[0]){eyes.position.copy(segs[0].position);eyes.rotation.y=Math.atan2(dir.x,dir.y)}
    foods.forEach(f=>{f.g.children[0].position.y=.45+Math.sin(W.T()*3+f.i)*.08})});
  function end(){if(over)return;over=true;document.removeEventListener('keydown',KD);W.stop();c.finish({title:`${score} right fruits!`,stats:[['Right answers eaten',score],['Final length',snake.length],['Accuracy',acc(score,tot)],['Missed cards',wr.length]],wrongs:wr,rec:{key:'snake',val:score},right:score,total:Math.max(tot,score),score:score+' correct'})}
  reset();syncSegs();prev=snake.map(s=>({...s}));newQ();stats();W.msg(W.coarse?'Push the joystick or swipe to start!':'Press an arrow key to start!');W.start();
  c.stage.querySelector('#w3')._st={get snake(){return snake},get foods(){return foods},get dir(){return dir}};
  return{stop(){over=true;document.removeEventListener('keydown',KD);W.stop()},end};
};

/* ===== 8. Sky Tower Obby ===== */
I.obby=c=>{
  const goal=+(c.opts.goal==null?40:c.opts.goal),inf=!goal,LIMIT=180,next=c.dealer(),MAXE=12,t0=c.now();
  const W=E3.world(c,{theme:'sky',env:'far',envH:Math.max(60,(goal||60)*1.7),customMove:true,ground:false,cam:[0,6,10],look:[0,1,0],buttons:[{id:'jump',label:'Jump',cls:'jump'}],side:`<div class="w3energy"><span>Energy</span><div class="ebar" id="ebw"><i id="eb"></i></div><b id="en"></b></div>`});const T=W.THREE;
  const DY=1.6,N=goal||300,plats=[];const pm={n:0x6fbf5a,move:0x6f8fe0,crumb:0xd9b47a,spring:0x6fbf5a,cp:0xb8c2c0,top:0xf2b632};
  function mkPlat(x,y,z,w,d,t,fl){const g=new T.Group();const m=new T.Mesh(new T.BoxGeometry(w,.5,d),W.M(pm[t],{flatShading:true}));m.castShadow=true;m.receiveShadow=true;g.add(m);
    if(t!=='cp'&&t!=='top'){const top=new T.Mesh(new T.BoxGeometry(w,.12,d),W.M(t==='move'?0xa8bdff:t==='crumb'?0xe8d2a8:0x8fdc6a));top.position.y=.3;g.add(top)}
    if(t==='spring'){const sp=new T.Mesh(new T.CylinderGeometry(.45,.45,.25,16),W.M(0xe9503f));sp.position.y=.45;g.add(sp)}
    if(t==='cp'||t==='top'){const pole=new T.Mesh(new T.CylinderGeometry(.06,.06,2.4,8),W.M(0x5a4a32));pole.position.set(w/2-.5,1.4,-d/2+.5);g.add(pole);const fl2=new T.Mesh(new T.BoxGeometry(.9,.55,.04),W.M(t==='top'?0xe9503f:0xf4efe3));fl2.position.set(w/2-.05,2.3,-d/2+.5);g.add(fl2)}
    g.position.set(x,y,z);W.scene.add(g);const p={g,mesh:m,x,y,z,w,d,t,fl,ox:x,ph:Math.random()*6.28,st:0,gone:0,dx:0,dz:0};plats.push(p);return p}
  const ground=mkPlat(0,-.25,0,9,9,'cp',0);
  let px=0,pz=0;const quizFl=fl=>fl%5===0;
  for(let i=1;i<=N;i++){const top=goal&&i===goal,cp=quizFl(i)||top;let x,z,tries=0;const step=cp?3.4:2.8;
    do{const a=Math.random()*6.28;x=px+Math.cos(a)*step;z=pz+Math.sin(a)*step*.8;tries++}while((Math.hypot(x,z)>7||z>3)&&tries<30);
    let t=top?'top':cp?'cp':'n';if(t==='n'){const r=Math.random();if(i>4&&r<.2)t='move';else if(i>9&&r<.34)t='crumb';else if(i>2&&r<.42)t='spring'}
    const w=cp?4.6:Math.max(1.7,2.6-i*.012);mkPlat(x,i*DY-.25,z,w,cp?4.6:w,t,i);px=x;pz=z}
  for(let i=0;i<30;i++){const cl=new T.Mesh(new T.SphereGeometry(1.5+Math.random()*2,10,8),new T.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:.8}));cl.position.set((Math.random()-.5)*60,Math.random()*N*DY*.9-5,-15-Math.random()*20);cl.scale.y=.5;W.scene.add(cl)}
  const P=W.P;P.pos.set(0,0,0);P.onGround=true;let vy=0,on=ground,energy=6,best=0,cp=0,falls=0,right=0,tot=0,streak=0,wr=[],over=false,orbs=null,cur=null,lastFloorLand=0,buf=0,coy=0;
  const eui=()=>{const e=c.stage.querySelector('#en');if(!e)return;e.textContent=`${energy}/${MAXE}`;c.stage.querySelector('#eb').style.width=energy/MAXE*100+'%';c.stage.querySelector('#ebw').classList.toggle('low',energy<=1)};
  function stats(){const el=(c.now()-t0)/1000;c.setStats(`<span>Now <b>${on?on.fl:'—'}F</b></span><span>Max <b>${best}F</b>${goal?` / ${goal}`:''}</span><span>${inf?'Left':'Time'} <b>${c.mmss(inf?Math.max(0,LIMIT-el):el)}</b></span><span>Falls <b>${falls}</b></span>`);if(inf&&el>=LIMIT)end(false)}
  function spawnOrbs(p){if(orbs||over)return;cur=c.makeQ(next());const n=cur.opts.length,r=p.w*.32;
    orbs=W.choices(cur,{positions:cur.opts.map((_,i)=>{const a=i/n*6.283+.4;return[p.x+Math.cos(a)*r,p.z+Math.sin(a)*r]}),shape:'gem',r:.55,onPick:(s,ok)=>{tot++;
      if(ok){right++;streak++;const g=3+(streak%3===0?1:0),b=energy;energy=Math.min(MAXE,energy+g);c.hit(cur.card);c.fx.good(W.screen(s.g.position.clone().setY(p.y+1)));c.fx.combo(streak);W.burst(s.g.position.clone().setY(p.y+1),0x7be0a4);W.msg(`Energy +${energy-b}`,'gold');W.fb('<span class="okc">Correct!</span>')}
      else{streak=0;wr.push(cur.card);c.fx.bad();W.fb(`<span class="noc">Answer: ${esc(cur.a)}</span>`);orbs.list.forEach(x=>{if(x.ok)x.flash(true)});s.flash(false)}
      eui();const o=orbs;setTimeout(()=>{o.remove();if(orbs===o)orbs=null;if(!over&&on===p&&energy<MAXE)spawnOrbs(p)},ok?450:1300)}});
    orbs.list.forEach(s=>{s.g.position.y=p.y+.25;s.lb.scale.set(2.4,1.2,1);s.lb.position.y=2.4});W.setQ(cur.tag+'  · Eat the right gem for energy +3',cur.q)}
  function land(p){on=p;P.pos.y=p.y+.25;vy=0;P.onGround=true;P.sq=.75;
    if(p.t==='spring'&&!(p.lastT&&W.T()-p.lastT<2)){vy=15;on=null;P.onGround=false;P.sq=1.3;c.fx.sfx('combo',8);p.lastT=W.T();return}
    if(p.t==='crumb'&&!p.st)p.st=.001;
    if(p.fl>best){best=p.fl;if((p.t==='cp')&&p.fl>cp){cp=p.fl;W.msg(`Checkpoint ${p.fl}F!`,'gold');c.fx.sfx('win')}}
    if(lastFloorLand-p.fl>=3){falls++;W.msg('Don’t look down!','bad');c.fx.bad()}lastFloorLand=p.fl;
    if(p.t==='cp'||p.t==='top'){if(energy<MAXE)spawnOrbs(p)}
    if(p.t==='top')setTimeout(()=>end(true),600)}
  W.on('jump',()=>{buf=.15});
  W.onFrame(dt=>{if(over)return;const inp=W.input;
    for(const p of plats){if(p.t==='move'){const nx=p.ox+Math.sin(W.T()*1.1+p.ph)*1.6;p.dx=nx-p.x;p.x=nx;p.g.position.x=nx}
      if(p.t==='crumb'){if(p.gone>0){p.gone-=dt;if(p.gone<=0){p.st=0;p.g.visible=true}}else if(p.st>0){p.st+=dt;p.g.position.x=p.x+Math.sin(W.T()*50)*.05;if(p.st>.6){p.gone=3;p.st=0;p.g.visible=false;W.burst(new T.Vector3(p.x,p.y,p.z),0xd9b47a,10)}}}}
    // 이동
    const sp=6;P.vel.x+=(inp.x*sp-P.vel.x)*Math.min(1,dt*10);P.vel.z+=(inp.z*sp-P.vel.z)*Math.min(1,dt*10);if(on&&on.dx)P.pos.x+=on.dx;P.pos.x+=P.vel.x*dt;P.pos.z+=P.vel.z*dt;
    if(Math.hypot(P.vel.x,P.vel.z)>.3){const ty=Math.atan2(P.vel.x,P.vel.z);let d=ty-P.yaw;while(d>Math.PI)d-=6.283;while(d<-Math.PI)d+=6.283;P.yaw+=d*Math.min(1,dt*12);P.obj.rotation.y=P.yaw}
    buf-=dt;coy-=dt;
    if(buf>0&&(on||coy>0)){if(energy>0){energy--;eui();vy=9.6;on=null;P.onGround=false;coy=0;buf=0;P.sq=1.25;c.fx.sfx('jump')}else{buf=0;W.msg('Out of energy! Eat the gem at the checkpoint','bad');c.fx.sfx('bad')}}
    if(on){const p=on;if(p.gone>0||Math.abs(P.pos.x-p.x)>p.w/2+.15||Math.abs(P.pos.z-p.z)>p.d/2+.15){on=null;P.onGround=false;coy=.1}else P.pos.y=p.y+.25}
    if(!on){const prevY=P.pos.y;vy-=24*dt;vy=Math.max(vy,-20);P.pos.y+=vy*dt;
      if(vy<=0)for(const p of plats){if(p.gone>0)continue;const top=p.y+.25;if(prevY>=top-.05&&P.pos.y<=top&&Math.abs(P.pos.x-p.x)<=p.w/2+.15&&Math.abs(P.pos.z-p.z)<=p.d/2+.15){land(p);break}}
      const cpY=cp*DY;if(P.pos.y<cpY-7){const p=plats.find(q=>q.fl===cp);P.pos.set(p.x,p.y+.25,p.z);vy=0;falls++;W.msg('Back to the checkpoint!','bad');c.fx.bad();land(p)}}
    if(orbs&&on&&!orbs.list.some(s=>s.alive))orbs=null;
    stats()});
  function end(win){if(over)return;over=true;W.stop();const el=Math.round((c.now()-t0)/1000);
    c.finish({title:win?`Reached the top in ${c.mmss(el)}!`:inf?`Reached ${best}F!`:`Stopped at ${best}F`,stats:[['Best floor',best+'F'],['Time',c.mmss(el)],['Falls',falls],['Accuracy',acc(right,tot)]],wrongs:wr,
      rec:win?{key:'obby'+goal,val:el}:inf?{key:'obbyinf',val:best}:null,right,total:tot,score:win?'Top '+c.mmss(el):best+'F'})}
  c.stage.querySelector('#w3')._st={pl:P,get plats(){return plats},get on(){return on},get energy(){return energy},set energy(v){energy=v;eui()}};
  eui();land(ground);W.start();
  return{stop(){over=true;W.stop()},end:()=>end(false)};
};

/* ===== 9. Boss Raid ===== */
I.boss=c=>{
  const max=+c.opts.hp||1800,next=c.dealer(),QT=15,t0=c.now();
  const W=E3.world(c,{theme:'lava',arena:11,cam:[0,13,12],buttons:[{id:'pot',label:'Potion 0'}],keyMap:{p:'pot'},side:`<div class="w3boss"><div class="bar3"><b>Lava Golem</b><div class="hpbar"><i id="bh"></i></div></div><div class="bar3"><b>Me</b><div class="hpbar me"><i id="ph"></i></div></div><div class="w3timer"><i id="qt"></i></div></div>`});const T=W.THREE;
  const boss=new T.Group();const bm=W.M(0x6b5446,{flatShading:true});const core=new T.Mesh(new T.DodecahedronGeometry(2.2),bm);core.position.y=2.6;core.castShadow=true;boss.add(core);
  const head=new T.Mesh(new T.BoxGeometry(1.8,1.3,1.5),bm);head.position.y=5.2;head.castShadow=true;boss.add(head);
  const eyeM=new T.MeshBasicMaterial({color:0xffcf4a});[-.45,.45].forEach(x=>{const e=new T.Mesh(new T.BoxGeometry(.4,.18,.1),eyeM);e.position.set(x,5.3,.78);boss.add(e)});
  const arms=[-1,1].map(s=>{const a=new T.Mesh(new T.BoxGeometry(.9,2.6,.9),bm);a.position.set(s*2.6,2.8,0);a.castShadow=true;boss.add(a);return a});
  const glow=new T.PointLight(0xff6a2a,1.2,14);glow.position.y=3;boss.add(glow);W.scene.add(boss);

  const warn=new T.Mesh(new T.CircleGeometry(2.3,32),new T.MeshBasicMaterial({color:0xff3b2f,transparent:true,opacity:.0,depthWrite:false}));warn.rotation.x=-Math.PI/2;warn.position.y=.05;W.scene.add(warn);
  let hp=max,me=100,streak=0,best=0,right=0,tot=0,pot=0,dealt=0,wr=[],cur=null,set=null,over=false,qs=0,slamAt=c.now()+5000,warnUntil=0,shake=0,lock=false;
  W.P.pos.set(0,0,8.5);
  const $=s=>c.stage.querySelector(s);
  function bars(){$('#bh').style.width=Math.max(0,hp/max*100)+'%';$('#ph').style.width=Math.max(0,me)+'%';$('#w3btns [data-act=pot]').textContent=`Potion ${pot}`;
    c.setStats(`<span>Boss <b>${c.fmt(Math.max(0,hp))}</b></span><span>Me <b>${Math.max(0,me)}</b></span><span>Streak <b>${streak}</b></span><span>Time <b>${c.mmss((c.now()-t0)/1000)}</b></span>`)}
  function ask(){cur=c.makeQ(next());lock=false;set=W.choices(cur,{layout:'ring',radius:8,shape:'crystal',onPick});qs=c.now();W.setQ(cur.tag+'  · Step on the right crystal to attack the golem!',cur.q)}
  function beam(from){const pts=[from.clone().setY(2),new T.Vector3(0,3,0)];const g=new T.BufferGeometry().setFromPoints(pts);const l=new T.Line(g,new T.LineBasicMaterial({color:0x7bf0ff}));W.scene.add(l);setTimeout(()=>{W.scene.remove(l);g.dispose();l.material.dispose()},250)}
  function hurt(d,why){me-=d;c.fx.bad();shake=.35;W.msg(`${why} −${d}`,'bad');bars();if(me<=0)setTimeout(()=>end(false),500)}
  function onPick(s,ok){if(lock)return;lock=true;tot++;
    if(ok){right++;streak++;best=Math.max(best,streak);if(right%5===0)pot++;c.hit(cur.card);let dmg=100+25*Math.min(streak-1,8);const crit=streak>=3&&Math.random()<.25;if(crit)dmg*=2;hp-=dmg;dealt+=dmg;
      s.flash(true);beam(s.g.position);W.burst(new T.Vector3(0,3.5,0),crit?0xffd76a:0xffffff,crit?40:22);c.fx.sfx('hit');c.fx.good(W.screen(new T.Vector3(0,4,0)));c.fx.combo(streak);W.msg(`−${dmg}${crit?' Critical hit!':''}`,crit?'gold':'');W.fb('<span class="okc">Hit!</span>')}
    else{streak=0;wr.push(cur.card);s.flash(false);set.list.forEach(x=>{if(x.ok)x.flash(true)});W.fb(`<span class="noc">Answer: ${esc(cur.a)}</span>`);hurt(hp<max/2?14:10,'The golem strikes back')}
    bars();if(hp<=0){boss.visible=false;W.burst(new T.Vector3(0,3,0),0xff8a3d,60);return setTimeout(()=>end(true),700)}
    setTimeout(()=>{if(over)return;set.remove();ask()},ok?650:1500)}
  W.on('pot',()=>{if(pot&&me<100){pot--;me=Math.min(100,me+35);c.fx.sfx('buy');W.msg('+35 HP','gold');bars()}});
  W.onFrame(dt=>{if(over)return;const now=c.now();boss.rotation.y=Math.atan2(W.P.pos.x,W.P.pos.z);core.rotation.y+=dt*.4;arms.forEach((a,i)=>a.rotation.x=Math.sin(W.T()*2+i*3)*.3);
    if(shake>0){shake-=dt;W.camera.position.x+=(Math.random()-.5)*.4}
    const left=QT-(now-qs)/1000;const qt=$('#qt');if(qt)qt.style.width=Math.max(0,left/QT*100)+'%';
    if(left<=0&&!lock){lock=true;tot++;streak=0;wr.push(cur.card);set.list.forEach(x=>{if(x.ok)x.flash(true)});W.fb(`<span class="noc">Time’s up! Answer: ${esc(cur.a)}</span>`);hurt(18,'Time’s up');setTimeout(()=>{if(over)return;set.remove();ask()},1500)}
    if(!warnUntil&&now>slamAt){warn.position.set(W.P.pos.x,.05,W.P.pos.z);warnUntil=now+1150;W.msg('Get out of the red circle!','bad')}
    if(warnUntil){warn.material.opacity=.25+.35*Math.abs(Math.sin(W.T()*12));if(now>warnUntil){warnUntil=0;warn.material.opacity=0;W.burst(warn.position.clone().setY(.3),0xff6a2a,24);c.fx.sfx('boom');
      if(Math.hypot(W.P.pos.x-warn.position.x,W.P.pos.z-warn.position.z)<2.3)hurt(15,'Slam');else W.msg('Nice dodge!','gold');slamAt=now+(hp<max/2?3800:5200)}}});
  function end(win){if(over)return;over=true;W.stop();const el=Math.round((c.now()-t0)/1000);
    c.finish({title:win?`Boss defeated in ${c.mmss(el)}!`:'The golem knocked you out…',sub:win?'':'Dodge the red circles and chain right answers for critical hits.',stats:[['Damage dealt',c.fmt(dealt)],['Accuracy',acc(right,tot)],['Best streak',best],['HP left',Math.max(0,me)]],wrongs:wr,rec:win?{key:'boss',val:el}:null,right,total:tot,score:win?' defeated '+c.mmss(el):'Damage '+c.fmt(dealt)})}
  bars();ask();W.start();
  return{stop(){over=true;W.stop()},end:()=>end(false)};
};

/* ===== 10. Quiz Bingo (바닥 타 d) ===== */
I.bingo=c=>{
  const d=c.opts.dir==='b'?'b':'f',A=x=>d==='f'?x.d:x.t,Pq=x=>d==='f'?x.t:x.d;
  const sa=new Set(),sp=new Set(),pool=[];for(const x of c.shuf(c.deck.cards)){if(sa.has(A(x))||sp.has(Pq(x)))continue;sa.add(A(x));sp.add(Pq(x));pool.push(x)}
  if(pool.length<9){c.stage.innerHTML='<p class="err">Bingo needs at least 9 different answers.</p>';return{stop(){},end(){}}}
  const N=pool.length>=16?4:3,need=N===4?3:2,board=pool.slice(0,N*N),mk=Array(N*N).fill(false),t0=c.now(),SZ=3.3,half=(N-1)*SZ/2;
  const W=E3.world(c,{theme:'plaza',bounds:[-half-2,half+2,-half-2,half+3],cam:[0,13,8.5],buttons:[{id:'stomp',label:'Stomp',cls:'jump'}],space:'stomp'});const T=W.THREE;
  const tiles=board.map((x,i)=>{const r=Math.floor(i/N),col=i%N,px=col*SZ-half,pz=r*SZ-half;const base=new T.Mesh(new T.BoxGeometry(SZ-.25,.3,SZ-.25),W.M(0xf7efdb));base.position.set(px,.15,pz);base.receiveShadow=true;base.castShadow=true;W.scene.add(base);
    const l=W.floorLabel(A(x),{w:512,h:512,bg:'rgba(255,255,255,0)',font:70,r:0});l.scale.set((SZ-.4)/3,(SZ-.4)/1.5,1);l.position.set(px,.32,pz);W.scene.add(l);return{base,l,px,pz}});
  let cur=-1,right=0,strikes=0,pen=0,wr=[],missed=false,over=false,lines0=0;
  const lines=()=>{const L=[];for(let r=0;r<N;r++){L.push([...Array(N)].map((_,k)=>r*N+k));L.push([...Array(N)].map((_,k)=>k*N+r))}L.push([...Array(N)].map((_,k)=>k*N+k));L.push([...Array(N)].map((_,k)=>k*N+N-1-k));return L.filter(l=>l.every(i=>mk[i]))};
  const el=()=>(c.now()-t0)/1000+pen;
  const stats=()=>c.setStats(`<span>Time <b>${c.mmss(el())}</b></span><span>Bingo <b>${lines().length}</b> / ${need}</span><span>Mistakes <b>${strikes}</b></span>`);
  function ask(){const rest=mk.map((m,i)=>m?-1:i).filter(i=>i>=0);cur=rest[c.rnd(rest.length)];missed=false;W.setQ(`Stand on the right tile and stomp (Space) · ${need} line(s) of bingo to win`,Pq(board[cur]))}
  const under=()=>tiles.findIndex(t=>Math.abs(W.P.pos.x-t.px)<SZ/2-.1&&Math.abs(W.P.pos.z-t.pz)<SZ/2-.1);
  W.onFrame(()=>{const u=under();tiles.forEach((t,i)=>{if(!mk[i])t.base.material.color.set(i===u?0xffe7a8:0xf7efdb)});stats()});
  W.on('stomp',()=>{if(over)return;const i=under();if(i<0){W.msg('Stand on a tile and stomp');return}if(mk[i])return;W.P.sq=.7;
    if(i===cur){mk[i]=true;right++;tiles[i].base.material.color.set(0xf2b632);tiles[i].base.position.y=.05;if(!missed)c.hit(board[i]);c.fx.good(W.screen(new T.Vector3(tiles[i].px,.5,tiles[i].pz)));W.burst(new T.Vector3(tiles[i].px,.6,tiles[i].pz),0xffd76a);W.fb('<span class="okc">Found it!</span>');
      const ls=lines();if(ls.length>lines0){lines0=ls.length;c.fx.popup('Bingo!');c.fx.sfx('win')}if(ls.length>=need){ls.flat().forEach(j=>tiles[j].base.material.color.set(0x22b468));return setTimeout(()=>end(true),800)}ask()}
    else{strikes++;pen+=3;if(!missed){missed=true;wr.push(board[cur])}c.fx.bad();W.fb('<span class="noc">Nope! +3 sec</span>');tiles[i].base.material.color.set(0xff8a7a)}});
  function end(win){if(over)return;over=true;W.stop();const t=Math.round(el());
    c.finish({title:win?`Bingo in ${c.mmss(t)}!`:'Bingo stopped',stats:[['Time',c.mmss(t)],['Tiles found',right],['Mistakes',strikes],['Penalty',pen+'s']],wrongs:wr,rec:win?{key:'bingo',val:t}:null,right,total:right+wr.length,score:win?'Bingo '+c.mmss(t):'Stopped'})}
  W.P.pos.set(0,0,half+1.8);ask();W.start();
  return{stop(){over=true;W.stop()},end:()=>end(false)};
};

/* ===== 11. Memory Garden (Flashcards) ===== */
I.flash=c=>{
  const all=c.cards;let queue=c.shuf(all),seen=new Set(),first=0,views=0,missed=[],over=false,state='front',cardDir='f';
  const W=E3.world(c,{theme:'garden',arena:9,cam:[0,9,11]});const T=W.THREE;
  const ped=new T.Mesh(new T.CylinderGeometry(1,1.2,1,20),W.M(0xcfc6b0));ped.position.y=.5;ped.castShadow=true;W.scene.add(ped);
  const card=new T.Group();card.position.set(0,3.2,0);W.scene.add(card);
  const front=new T.Mesh(new T.PlaneGeometry(4.6,2.6),new T.MeshStandardMaterial({side:T.FrontSide}));const back=new T.Mesh(new T.PlaneGeometry(4.6,2.6),new T.MeshStandardMaterial({side:T.FrontSide}));back.rotation.y=Math.PI;card.add(front,back);
  const pads=[['know',-5,0x22b468,'I know it'],['again',5,0xe9503f,'Show again']].map(([id,x,col,t])=>{const s=W.station(t,{x,z:3,color:col,r:1.4});s.id=id;return s});
  let flipT=0,target=0;
  function setCard(){if(!queue.length)return end();const x=queue[0];cardDir=c.dir();[front,back].forEach(m=>{if(m.material.map)m.material.map.dispose()});
    front.material.map=E3.labelTex(cardDir==='f'?x.t:x.d,{w:768,h:432,font:84,border:'#11897c'});back.material.map=E3.labelTex(cardDir==='f'?x.d:x.t,{w:768,h:432,font:84,bg:'#f2b632',border:'#b97c06'});front.material.needsUpdate=back.material.needsUpdate=true;
    target=0;state='front';views++;W.setQ('Walk up to the card to flip it',`${cardDir==='f'?'Front':'Back'} — try to recall the answer`);
    c.setStats(`<span>Cards left <b>${queue.length}</b></span><span>Cards learned <b>${all.length-queue.length}</b> / ${all.length}</span>`)}
  W.onFrame(dt=>{flipT+=(target-flipT)*Math.min(1,dt*8);card.rotation.y=flipT*Math.PI;card.position.y=3.2+Math.sin(W.T()*1.5)*.1;
    if(state==='front'&&Math.hypot(W.P.pos.x,W.P.pos.z-1.6)<2.2){state='back';target=1;c.fx.sfx('flip');W.setQ('Green pad if you know it, red pad if you’re not sure','')}
    if(state==='back'){const s=W.nearest(pads);if(s){state='wait';ans(s.id==='know');s.flash(s.id==='know');setTimeout(()=>{pads.forEach((p,i)=>{p.pad.material.color.set(i?0xe9503f:0x22b468);p.pad.material.emissive.set(i?0xe9503f:0x22b468)})},500)}}});
  function ans(know){if(over||!queue.length)return;const x=queue.shift();c.fx.sfx(know?'good':'tick');if(know){if(!seen.has(x)){first++;c.hit(x)}}else{if(!seen.has(x))missed.push(x);queue.push(x)}seen.add(x);W.burst(new T.Vector3(0,3,0),know?0x22b468:0xffffff,14);setTimeout(()=>{if(!over)setCard()},350)}
  function end(){if(over)return;over=true;W.stop();c.finish({title:queue.length?'Flashcards stopped':'All cards cleared!',stats:[['Known from the start',first+' / '+all.length],['Flips',views],['Cards reviewed again',missed.length],['Cards left',queue.length]],wrongs:missed,right:first,total:seen.size,done:!queue.length,self:true,score:`${first}/${all.length} Knew right away`})}
  W.P.pos.set(0,0,6);setCard();W.start();
  return{stop(){over=true;W.stop()},end};
};

/* ===== 12·13. Pair Pillars & 기억 타 d ===== */
function pairs(c){const p=[],sT=new Set(),sD=new Set();for(const x of c.shuf(c.cards)){if(sT.has(x.t)||sD.has(x.d)||sT.has(x.d)||sD.has(x.t))continue;sT.add(x.t);sD.add(x.d);p.push(x);if(p.length===6)break}return p}
function pillarGame(c,hidden){
  const pk=pairs(c),items=c.shuf(pk.flatMap((x,k)=>[{k,s:'t',x:x.t},{k,s:'d',x:x.d}])),n=items.length,cols=n>8?4:3,rows=Math.ceil(n/cols),GX=4.4,GZ=4.2;
  const W=E3.world(c,{theme:hidden?'night':'garden',bounds:[-(cols-1)*GX/2-3,(cols-1)*GX/2+3,-(rows-1)*GZ/2-3,(rows-1)*GZ/2+3.5],cam:[0,12,11]});const T=W.THREE;
  let sel=null,left=pk.length,pen=0,moves=0,found=0,over=false,miss=[],lock=false;const t0=c.now();
  const ps=items.map((it,i)=>{const r=Math.floor(i/cols),col=i%cols,x=(col-(cols-1)/2)*GX,z=(r-(rows-1)/2)*GZ;const color=it.s==='t'?0xf7efdb:0xbcd6ff;
    const s=W.station(hidden?'?':it.x,{x,z,color,shape:'pillar',r:.7,labelY:2.5});s.it=it;s.base=color;s.hiddenText=it.x;return s});
  function reveal(s,v){if(hidden)s.setText(v?s.hiddenText:'?')}
  const stats=()=>c.setStats(hidden?`<span>Tries <b>${moves}</b></span><span>Pairs found <b>${found}</b> / ${pk.length}</span><span>Time <b>${c.mmss((c.now()-t0)/1000)}</b></span>`:`<span>Time <b>${((c.now()-t0)/1000+pen).toFixed(1)}s</b></span><span>Pairs left <b>${left}</b></span>${pen?`<span>Penalty <b>+${pen}s</b></span>`:''}`);
  W.setQ(hidden?'Touch a pillar to flip it · Find the front and back of the same card':'Find pairs among white pillars (front) and blue pillars (back) and touch them in turn','');
  let lastTouched=null;
  W.onFrame(()=>{stats();if(over||lock)return;const s=W.nearest(ps,1.15);if(!s){lastTouched=null;return}if(s===lastTouched||s===sel)return;lastTouched=s;
    if(!sel){sel=s;s.pad.material.emissive.set(0xf2b632);s.pad.material.emissiveIntensity=.8;reveal(s,true);c.fx.sfx('flip');return}
    const a=sel,b=s;reveal(b,true);if(hidden)moves++;
    if(a.it.k===b.it.k&&a.it.s!==b.it.s){left--;found++;c.hit(pk[a.it.k]);[a,b].forEach(x=>{x.flash(true);W.burst(x.g.position.clone().setY(1.5),0x22b468);setTimeout(()=>x.remove(),450)});c.fx.good(W.screen(b.g.position.clone().setY(1.5)));sel=null;if(!left)setTimeout(()=>end(true),600)}
    else{miss.push(pk[a.it.k]);if(!hidden)pen++;lock=true;[a,b].forEach(x=>x.flash(false));c.fx.bad();setTimeout(()=>{[a,b].forEach(x=>{if(!x.alive)return;x.pad.material.color.set(x.base);x.pad.material.emissive.set(x.base);x.pad.material.emissiveIntensity=.15;reveal(x,false)});sel=null;lock=false},hidden?1000:450)}});
  function end(done){if(over)return;over=true;W.stop();const t=Math.round(((c.now()-t0)/1000+pen)*10)/10;
    if(hidden)return c.finish({title:done?`Done in ${moves} tries!`:'Memory stopped',stats:[['Tries',moves],['Pairs found',found+' / '+pk.length],['Time',c.mmss((c.now()-t0)/1000)],['Fewest possible',pk.length]],wrongs:[],rec:done?{key:'memory',val:moves}:null,right:found,total:Math.max(moves,found),score:done?moves+' tries':'Stopped'});
    if(!done)return c.finish({title:'Matching stopped',stats:[['Pairs matched',(pk.length-left)+' / '+pk.length],['Time',t+'s']],wrongs:miss,right:pk.length-left,total:pk.length,score:'Stopped'});
    c.finish({title:`Done in ${t}s!`,stats:[['Time',t+'s'],['Pairs',pk.length],['Mistakes',pen],['Penalty',pen+'s']],wrongs:miss,rec:{key:'match',val:t},right:pk.length,total:pk.length+pen,score:t+'s'})}
  W.P.pos.set(0,0,(rows-1)*GZ/2+2.6);W.start();
  return{stop(){over=true;W.stop()},end:()=>end(false)};
}
I.match=c=>pillarGame(c,false);
I.memory=c=>pillarGame(c,true);
})();
