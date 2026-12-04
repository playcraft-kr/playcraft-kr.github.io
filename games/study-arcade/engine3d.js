/* 3D 엔진 — 모든 3인칭 학습 Games이 함께 쓰는 부m (Three.js r128) */
window.E3=(()=>{
const keyOf=e=>{const c=e.code||'';if(/^Key[A-Z]$/.test(c))return c[3].toLowerCase();if(/^Digit\d$/.test(c))return c[5];return(e.key||'').toLowerCase()};
const THEMES={
  grass:{sky:0x9fd8ff,ground:0x62b04e,ground2:0x58a246,hemiG:0x557a3a},
  mine:{sky:0x2b2233,ground:0x7a5a3e,ground2:0x6c4f36,hemiG:0x3a2a20,fog:[18,55]},
  space:{sky:0x0b0f2e,ground:0x232a5c,ground2:0x1d2350,hemiG:0x10142f,fog:[25,80],stars:true},
  lava:{sky:0x2a0f0b,ground:0x4a2f28,ground2:0x3f2722,hemiG:0x2a1210,fog:[20,60]},
  sky:{sky:0x8fd0ff,ground:0x6fbf5a,ground2:0x63b04f,hemiG:0x557a3a,fog:[40,120]},
  garden:{sky:0xbfe8d8,ground:0x7cc070,ground2:0x70b466,hemiG:0x5e8a4e},
  plaza:{sky:0xffe2b8,ground:0xd9c5a0,ground2:0xcdb894,hemiG:0x9a8a6a},
  night:{sky:0x1b2244,ground:0x3a4a6a,ground2:0x34425f,hemiG:0x1a2236,fog:[22,70],stars:true}};
let _glow=null;function glowTex(){if(_glow)return _glow;const cv=document.createElement('canvas');cv.width=cv.height=64;const c=cv.getContext('2d');const gr=c.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,.9)');gr.addColorStop(.4,'rgba(255,255,255,.35)');gr.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=gr;c.fillRect(0,0,64,64);_glow=new THREE.CanvasTexture(cv);return _glow}
function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}
function wrap(g,text,maxW){const out=[];let line='';for(const tok of String(text).split(/(\s+)/)){if(!tok)continue;const parts=g.measureText(tok).width>maxW?[...tok]:[tok];for(const p of parts){const nx=line+p;if(g.measureText(nx).width>maxW&&line.trim()){out.push(line.trim());line=p.trimStart()}else line=nx}}if(line.trim())out.push(line.trim());return out}
function labelTex(text,o={}){const W=o.w||512,H=o.h||256,cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
  g.fillStyle=o.bg||'#ffffff';rr(g,8,8,W-16,H-16,o.r==null?44:o.r);g.fill();if(o.border){g.lineWidth=14;g.strokeStyle=o.border;g.stroke()}
  if(o.num!=null){g.fillStyle=o.border||'#1b2a25';g.beginPath();g.arc(52,52,34,0,6.3);g.fill();g.fillStyle='#fff';g.font='900 40px "Nunito","Noto Sans KR",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(o.num,52,54)}
  let size=o.font||72,lines=[];const pad=o.num!=null?96:48;
  for(;size>=24;size-=4){g.font=`900 ${size}px "Nunito","Noto Sans KR",sans-serif`;lines=wrap(g,text,W-pad*2+ (o.num!=null?40:0));if(lines.length*size*1.18<=H-44)break}
  if(lines.length*size*1.18>H-44){const max=Math.max(1,Math.floor((H-44)/(size*1.18)));lines=lines.slice(0,max);let l=lines[max-1];while(l.length>1&&g.measureText(l+'…').width>W-pad*2)l=l.slice(0,-1);lines[max-1]=l+'…'}
  g.fillStyle=o.fg||'#1b2a25';g.textAlign='center';g.textBaseline='middle';const lh=size*1.18,top=H/2-(lines.length-1)*lh/2+(o.num!=null?6:0);lines.forEach((l,i)=>g.fillText(l,W/2+(o.num!=null?18:0),top+i*lh));
  const t=new THREE.CanvasTexture(cv);t.anisotropy=4;t.minFilter=THREE.LinearFilter;t.generateMipmaps=false;return t}
const COLS=[0xe9503f,0x2f74e0,0xd99a12,0x11897c,0x8b5cf6,0xff8fb1];
const CSS=['#e9503f','#2f74e0','#d99a12','#11897c','#8b5cf6','#ff8fb1'];

function world(c,cfg={}){
  const narrow=matchMedia('(max-width:860px)').matches,coarse=matchMedia('(pointer:coarse)').matches;
  const th=THEMES[cfg.theme||'grass'];
  c.stage.innerHTML=`<div class="w3" id="w3"><div class="w3hud"><div class="w3q" id="w3q"><div class="qtag" id="qtag"></div><p class="q" id="q"></p><div class="fb" id="fb" aria-live="polite"></div></div>${cfg.side||''}</div><div class="w3msg" id="w3msg"></div>${(coarse||narrow)&&!cfg.noJoy?'<div class="joy" id="joy"><i></i></div>':''}<div class="w3btns" id="w3btns">${(cfg.buttons||[]).map(b=>`<button data-act="${b.id}" class="${b.cls||''}">${b.label}</button>`).join('')}</div>${cfg.overlay||''}</div>${cfg.below||''}`;
  const box=c.stage.querySelector('#w3');
  const renderer=new THREE.WebGLRenderer({antialias:!narrow,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,narrow?1.5:2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  box.prepend(renderer.domElement);renderer.domElement.className='w3cv';
  const scene=new THREE.Scene();scene.background=new THREE.Color(th.sky);const SK=(window.E3ENV&&E3ENV.SKY[cfg.theme||'grass'])||{},fg=SK.fog||th.fog||[30,75];scene.fog=new THREE.Fog(SK.hor||th.sky,fg[0],fg[1]);
  const camera=new THREE.PerspectiveCamera(cfg.fov||55,1,.1,300);
  scene.add(new THREE.HemisphereLight(SK.top?new THREE.Color(SK.hor).lerp(new THREE.Color(0xffffff),.5):0xffffff,th.hemiG,(SK.hemi||.85)*.7));
  const sun=new THREE.DirectionalLight(SK.sun||0xffffff,1);sun.position.set(10,22,12);sun.castShadow=true;sun.shadow.mapSize.set(narrow?1024:2048,narrow?1024:2048);
  const S=cfg.shadowSize||26;Object.assign(sun.shadow.camera,{left:-S,right:S,top:S,bottom:-S,near:1,far:80});scene.add(sun);scene.add(sun.target);
  if(th.stars){const g=new THREE.BufferGeometry(),n=600,p=new Float32Array(n*3);for(let i=0;i<n;i++){const r=90+Math.random()*60,a=Math.random()*6.28,b=Math.random()*1.2+.1;p[i*3]=Math.cos(a)*Math.cos(b)*r;p[i*3+1]=Math.sin(b)*r;p[i*3+2]=Math.sin(a)*Math.cos(b)*r}g.setAttribute('position',new THREE.BufferAttribute(p,3));scene.add(new THREE.Points(g,new THREE.PointsMaterial({fog:false,color:0xffffff,size:.6,fog:false})))}
  if(cfg.ground!==false){const R=cfg.groundSize||(cfg.arena||16)*2.6;let gt;
    if(window.E3ENV){gt=E3ENV.groundTex(cfg.theme||'grass',new THREE.Color(th.ground).multiplyScalar(.86).getHex(),new THREE.Color(th.ground2).multiplyScalar(.86).getHex())}else{const cv=document.createElement('canvas');cv.width=cv.height=64;const gg=cv.getContext('2d');gg.fillStyle='#'+th.ground.toString(16).padStart(6,'0');gg.fillRect(0,0,64,64);gt={map:new THREE.CanvasTexture(cv)};gt.map.wrapS=gt.map.wrapT=THREE.RepeatWrapping}
    const rep=cfg.theme==='plaza'||cfg.theme==='space'?R/5:R/7;gt.map.repeat.set(rep,rep);const gmat=new THREE.MeshStandardMaterial({map:gt.map,roughness:.95});if(gt.em){gt.em.repeat.set(rep,rep);gmat.emissiveMap=gt.em;gmat.emissive=new THREE.Color(0xff6a1a);gmat.emissiveIntensity=1}
    const big=cfg.theme==='lava'?null:Math.max(R*2,110);
    const gm=new THREE.Mesh(big?new THREE.PlaneGeometry(big,big):new THREE.CircleGeometry((cfg.arena||16)+2,48),gmat);gm.rotation.x=-Math.PI/2;gm.receiveShadow=true;scene.add(gm);if(big){gt.map.repeat.set(big/14,big/14);if(cfg.theme==='plaza'||cfg.theme==='space')gt.map.repeat.set(big/10,big/10)}}
  /* 캐릭터 */
  const col=new THREE.Color(cfg.color||c.avatarColor()),dk=col.clone().multiplyScalar(.72);
  const M=(color,o={})=>new THREE.MeshStandardMaterial(Object.assign({color,roughness:.55},o));
  const player=new THREE.Group(),body=new THREE.Group();player.add(body);
  const add=(geo,mat,x,y,z,parent=body)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m};
  add(new THREE.ConeGeometry(.58,1.15,20),M(col),0,.58,0);add(new THREE.SphereGeometry(.44,24,16),M(col),0,1.25,0);
  const beak=add(new THREE.ConeGeometry(.13,.32,10),M(0xf2b632),0,1.18,.44);beak.rotation.x=Math.PI/2;
  add(new THREE.SphereGeometry(.075,10,8),M(0x1b1b1b),-.16,1.32,.37);add(new THREE.SphereGeometry(.075,10,8),M(0x1b1b1b),.16,1.32,.37);
  const wl=add(new THREE.ConeGeometry(.22,.6,3),M(dk),-.6,.62,0),wr=add(new THREE.ConeGeometry(.22,.6,3),M(dk),.6,.62,0);wl.rotation.z=1.1;wr.rotation.z=-1.1;
  const star=add(new THREE.CircleGeometry(.14,5),M(0xffffff),0,.62,.37);star.rotation.x=-.45;
  const shadowBlob=new THREE.Mesh(new THREE.CircleGeometry(.55,20),new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:.22,depthWrite:false}));shadowBlob.rotation.x=-Math.PI/2;shadowBlob.position.y=.02;player.add(shadowBlob);
  scene.add(player);
  const P={obj:player,pos:player.position,vel:new THREE.Vector3(),yaw:0,speed:cfg.speed||7,onGround:true,stun:0,sq:1,frozen:false};
  /* 입력 */
  const keys={},input={x:0,z:0,acts:{}};const isMove=k=>['arrowleft','arrowright','arrowup','arrowdown','a','d','w','s'].includes(k);
  const KD=e=>{if(c.paused()||(e.target.matches&&e.target.matches('input,textarea,select')))return;const k=keyOf(e);if(isMove(k)){keys[k]=1;e.preventDefault()}
    if(k===' '){e.preventDefault();if(!e.repeat)act(cfg.space||'jump')}if(cfg.keyMap&&cfg.keyMap[k]){e.preventDefault();act(cfg.keyMap[k])}};
  const KU=e=>{keys[keyOf(e)]=0;keys[e.key.toLowerCase()]=0};const BL=()=>{for(const q in keys)keys[q]=0};window.addEventListener('blur',BL);
  document.addEventListener('keydown',KD);document.addEventListener('keyup',KU);
  const actH={};function act(a){if(actH[a])actH[a]()}
  const btns=box.querySelector('#w3btns');btns.addEventListener('pointerdown',e=>{const b=e.target.closest('[data-act]');if(!b)return;e.preventDefault();act(b.dataset.act)});
  const joy=box.querySelector('#joy');let jid=null,jc=null;
  if(joy){const knob=joy.querySelector('i');const mv=e=>{if(e.pointerId!==jid)return;const r=joy.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let dx=e.clientX-cx,dy=e.clientY-cy;const m=Math.hypot(dx,dy),R=r.width/2;if(m>R){dx*=R/m;dy*=R/m}knob.style.transform=`translate(${dx}px,${dy}px)`;input.jx=dx/R;input.jz=dy/R};
    joy.addEventListener('pointerdown',e=>{e.preventDefault();jid=e.pointerId;joy.setPointerCapture(jid);mv(e)});joy.addEventListener('pointermove',mv);
    const up=e=>{if(e.pointerId!==jid)return;jid=null;knob.style.transform='';input.jx=0;input.jz=0};joy.addEventListener('pointerup',up);joy.addEventListener('pointercancel',up)}
  function readInput(){let x=(keys.arrowright||keys.d?1:0)-(keys.arrowleft||keys.a?1:0),z=(keys.arrowdown||keys.s?1:0)-(keys.arrowup||keys.w?1:0);if(input.jx||input.jz){x=input.jx||0;z=input.jz||0}const m=Math.hypot(x,z);if(m>1){x/=m;z/=m}input.x=x;input.z=z}
  /* 효과 */
  const parts=[];const pg=new THREE.BoxGeometry(.16,.16,.16);
  function burst(p,color,n=18){for(let i=0;i<n;i++){const m=new THREE.Mesh(pg,new THREE.MeshBasicMaterial({color:color==null?COLS[i%5]:color}));m.position.copy(p);const a=Math.random()*6.28,s=3+Math.random()*4;parts.push({m,v:new THREE.Vector3(Math.cos(a)*s,4+Math.random()*4,Math.sin(a)*s),life:.8});scene.add(m)}}
  /* 표지 rounds·소 */
  function label(text,o={}){const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:labelTex(text,o),transparent:true,depthWrite:false}));const s=o.scale||1;sp.scale.set(3.4*s,1.7*s,1);sp.renderOrder=5;return sp}
  function floorLabel(text,o={}){const m=new THREE.Mesh(new THREE.PlaneGeometry(3,1.5),new THREE.MeshStandardMaterial({map:labelTex(text,o),transparent:true,roughness:.8}));m.rotation.x=-Math.PI/2;m.receiveShadow=true;return m}
  const stations=new Set();
  function station(text,o={}){const g=new THREE.Group();const color=o.color==null?COLS[(o.i||0)%COLS.length]:o.color;
    const pr=o.r||1.15;const base=new THREE.Mesh(new THREE.CylinderGeometry(pr*1.12,pr*1.2,.16,32),M(new THREE.Color(color).multiplyScalar(.45),{roughness:.7}));base.position.y=.08;base.receiveShadow=true;g.add(base);
    const pad=new THREE.Mesh(new THREE.CylinderGeometry(pr,pr*1.03,.14,32),M(color,{emissive:color,emissiveIntensity:.18,roughness:.4,metalness:.1}));pad.position.y=.2;pad.receiveShadow=true;pad.castShadow=true;g.add(pad);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(pr*.82,.05,8,40),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.75}));ring.rotation.x=-Math.PI/2;ring.position.y=.29;g.add(ring);
    const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex(),color,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.55}));glow.scale.set(pr*3.2,pr*3.2,1);glow.position.y=.9;g.add(glow);
    let deco=null;if(o.shape==='gem'){deco=new THREE.Mesh(new THREE.OctahedronGeometry(.55,0),M(color,{emissive:color,emissiveIntensity:.45,metalness:.35,roughness:.15,flatShading:true}));deco.scale.set(1,1.35,1);deco.position.y=1.1;deco.castShadow=true;g.add(deco)}
    else if(o.shape==='crystal'){deco=new THREE.Group();const cm=M(color,{emissive:color,emissiveIntensity:.5,roughness:.15,metalness:.2,flatShading:true});[[0,0,0,1],[.35,-.35,.2,.55],[-.32,-.4,-.15,.5]].forEach(([x,y,z,s])=>{const k=new THREE.Mesh(new THREE.ConeGeometry(.42,1.8,6),cm);k.position.set(x,y*1.8,z);k.scale.setScalar(s);k.rotation.z=x*.9;k.castShadow=true;deco.add(k)});deco.position.y=1.1;deco.castShadow=true;g.add(deco)}
    else if(o.shape==='pillar'){deco=new THREE.Group();const pm=M(color,{roughness:.5});const sh=new THREE.Mesh(new THREE.CylinderGeometry(.34,.38,1.3,14),pm);sh.position.y=.75;sh.castShadow=true;deco.add(sh);const cap=new THREE.Mesh(new THREE.BoxGeometry(.95,.18,.95),M(new THREE.Color(color).lerp(new THREE.Color(0xffffff),.35)));cap.position.y=1.48;cap.castShadow=true;deco.add(cap);const ft=new THREE.Mesh(new THREE.BoxGeometry(.9,.16,.9),M(new THREE.Color(color).multiplyScalar(.7)));ft.position.y=.15;deco.add(ft);deco.position.y=.2;deco.userData.static=true;deco.castShadow=true;g.add(deco)}
    const lb=label(text,{border:'#'+new THREE.Color(color).getHexString(),num:o.num,font:o.font});lb.position.y=o.labelY||(deco?2.7:2);g.add(lb);
    g.position.set(o.x||0,o.y||0,o.z||0);scene.add(g);
    const st={g,pad,deco,lb,ring,glow,text,r:(o.r||1.15)+.25,data:o.data,alive:true,t:Math.random()*6,
      flash(ok){pad.material.color.set(ok?0x22b468:0x5c2a26);pad.material.emissive.set(ok?0x22b468:0x000000)},
      setText(t){lb.material.map.dispose();lb.material.map=labelTex(t,{border:'#'+new THREE.Color(color).getHexString(),num:o.num});st.text=t},
      remove(){if(!st.alive)return;st.alive=false;stations.delete(st);scene.remove(g);disposeObj(g)}};
    stations.add(st);return st}
  function disposeObj(o){o.traverse(x=>{if(x.geometry&&x.geometry!==pg)x.geometry.dispose();if(x.material){const ms=Array.isArray(x.material)?x.material:[x.material];ms.forEach(m=>{if(m.map)m.map.dispose();m.dispose()})}})}
  /* 질문·메시지 */
  function setQ(tag,q){$q('#qtag').textContent=tag||'';const e=$q('#q');e.textContent=q||'';e.classList.remove('qin');void e.offsetWidth;e.classList.add('qin');$q('#fb').textContent=''}
  function fb(html){$q('#fb').innerHTML=html}
  let mt=0;function msg(t,cls){const m=$q('#w3msg');m.textContent=t;m.className='w3msg on '+(cls||'');clearTimeout(mt);mt=setTimeout(()=>m.className='w3msg',1300)}
  function $q(s){return box.querySelector(s)||c.stage.querySelector(s)}
  /* 화면 크기 */
  function fit(){const w=box.clientWidth,h=box.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);const a=w/h,bf=cfg.fov||55;camera.aspect=a;if(a<1){camera.fov=Math.min(84,2*Math.atan(Math.tan(bf*Math.PI/360)*1.25/a)*180/Math.PI);camK=1+(1-a)*.45}else{camera.fov=bf;camK=1}if(camOff&&camBase)camOff.copy(camBase).multiplyScalar(camK);camera.updateProjectionMatrix()}
  let camK=1;
  /* 카메라 */
  const camBase=new THREE.Vector3(...(cfg.cam||[0,10,11])),camOff=camBase.clone().multiplyScalar(camK),camLook=new THREE.Vector3(...(cfg.look||[0,1,0])),camPos=new THREE.Vector3();
  const ro=new ResizeObserver(fit);ro.observe(box);fit();
  const tmp=new THREE.Vector3();
  function updCam(dt,snap){tmp.copy(P.pos).add(camOff);if(snap)camPos.copy(tmp);else camPos.lerp(tmp,Math.min(1,dt*6));camera.position.copy(camPos);camera.lookAt(tmp.copy(P.pos).add(camLook));sun.position.set(P.pos.x+10,P.pos.y+22,P.pos.z+12);sun.target.position.copy(P.pos)}
  /* 이동 */
  const arena=cfg.arena||16;
  function move(dt){readInput();if(P.frozen)return;const sp=P.stun>0?0:P.speed;P.stun=Math.max(0,P.stun-dt);
    const tx=input.x*sp,tz=input.z*sp;P.vel.x+=(tx-P.vel.x)*Math.min(1,dt*12);P.vel.z+=(tz-P.vel.z)*Math.min(1,dt*12);
    P.pos.x+=P.vel.x*dt;P.pos.z+=P.vel.z*dt;
    if(cfg.bounds){const b=cfg.bounds;P.pos.x=Math.max(b[0],Math.min(b[1],P.pos.x));P.pos.z=Math.max(b[2],Math.min(b[3],P.pos.z))}
    else{const m=Math.hypot(P.pos.x,P.pos.z);if(m>arena){P.pos.x*=arena/m;P.pos.z*=arena/m}}
    if(Math.hypot(P.vel.x,P.vel.z)>.3){const ty=Math.atan2(P.vel.x,P.vel.z);let d=ty-P.yaw;while(d>Math.PI)d-=6.283;while(d<-Math.PI)d+=6.283;P.yaw+=d*Math.min(1,dt*12)}
    player.rotation.y=P.yaw}
  let T=0,raf=0,last=performance.now(),over=false;const frames=[];
  function loop(t){if(over)return;raf=requestAnimationFrame(loop);const dt=Math.min(.05,(t-last)/1000||0);last=t;if(c.paused())return;T+=dt;
    if(!cfg.customMove)move(dt);else readInput();
    const sp=Math.hypot(P.vel.x,P.vel.z);body.position.y=P.onGround?Math.abs(Math.sin(T*14))*Math.min(.12,sp*.02):0;body.rotation.z=P.onGround?Math.sin(T*14)*Math.min(.12,sp*.015):0;
    wl.rotation.x=wr.rotation.x=P.onGround?0:Math.sin(T*30)*.6;P.sq+=(1-P.sq)*Math.min(1,dt*10);body.scale.set(1/Math.sqrt(P.sq),P.sq,1/Math.sqrt(P.sq));
    for(const st of stations){st.t+=dt;if(st.deco&&!st.deco.userData.static){st.deco.rotation.y+=dt*1.5;st.deco.position.y=1.2+Math.sin(st.t*2)*.12}if(st.ring){const k=1+Math.sin(st.t*3)*.06;st.ring.scale.set(k,k,k);st.ring.material.opacity=.45+Math.sin(st.t*3)*.3}if(st.glow)st.glow.material.opacity=.4+Math.sin(st.t*2.2)*.15}
    for(let i=parts.length-1;i>=0;i--){const p=parts[i];p.v.y-=14*dt;p.m.position.addScaledVector(p.v,dt);p.life-=dt;p.m.scale.setScalar(Math.max(.01,p.life/.8));if(p.life<=0){scene.remove(p.m);p.m.material.dispose();parts.splice(i,1)}}
    for(const f of frames)f(dt,T);
    updCam(dt);renderer.render(scene,camera)}
  function nearest(list,r){let best=null,bd=1e9;for(const s of list){if(!s.alive)continue;if(Math.abs(s.g.position.y-P.pos.y)>1.8)continue;const d=Math.hypot(s.g.position.x-P.pos.x,s.g.position.z-P.pos.z);if(d<(r||s.r)&&d<bd){bd=d;best=s}}return best}
  function ringPositions(n,rad,minFromPlayer=4){const out=[],a0=Math.random()*6.28;for(let i=0;i<n;i++){const a=a0+i*6.283/n;out.push([Math.cos(a)*rad,Math.sin(a)*rad])}return out}
  function scatter(n,rad,minGap=5,avoid=[]){const out=[];let tries=0;while(out.length<n&&tries<600){tries++;const a=Math.random()*6.28,r=Math.sqrt(Math.random())*rad,x=Math.cos(a)*r,z=Math.sin(a)*r;
      if(Math.hypot(x-P.pos.x,z-P.pos.z)<4.5)continue;if(out.some(p=>Math.hypot(p[0]-x,p[1]-z)<minGap))continue;if(avoid.some(p=>Math.hypot(p[0]-x,p[1]-z)<p[2]))continue;out.push([x,z])}
    while(out.length<n){const a=out.length*6.283/n;out.push([Math.cos(a)*rad*.8,Math.sin(a)*rad*.8])}return out}
  /* 문제 소 세트: 보기마다 소 하Me, 캐릭터 밟으면 선택 */
  function choices(q,o={}){const n=q.opts.length,pos=o.positions||(o.layout==='ring'?ringPositions(n,o.radius||7):scatter(n,o.radius||arena*.8,o.gap||5.5));
    const list=q.opts.map((t,i)=>station(t,{x:pos[i][0],z:pos[i][1],i,num:i+1,shape:o.shape,color:o.color,r:o.r}));list.forEach((s,i)=>{s.i=i;s.ok=q.opts[i]===q.a});
    let locked=false;const set={list,remove(){list.forEach(s=>s.remove());frames.splice(frames.indexOf(fr),1)},lock(v){locked=v},
      removeWrong(k){list.filter(s=>!s.ok&&s.alive).slice(0,k).forEach(s=>s.remove())}};
    const fr=()=>{if(locked)return;const s=nearest(list);if(s){locked=true;o.onPick&&o.onPick(s,s.ok)}};frames.push(fr);return set}
  if(window.E3ENV&&cfg.env!==false){try{const bb=cfg.bounds,r0=cfg.envR||(bb?Math.max(...bb.map(Math.abs))+2.5:(cfg.arena||16)+2.5);const ev=E3ENV.build(scene,cfg.theme||'grass',{r0,mode:cfg.env,ground:cfg.ground,h:cfg.envH});ev.frames.forEach(f=>frames.push((dt,T)=>f(dt,T,P.pos)))}catch(err){console.warn('env',err)}}
  const api={THREE,scene,camera,renderer,P,input,box,narrow,coarse,COLS,CSS,M,add,
    onFrame(f){frames.push(f);return()=>{const i=frames.indexOf(f);if(i>=0)frames.splice(i,1)}},
    on(a,f){actH[a]=f},label,floorLabel,labelTex,station,choices,burst,setQ,fb,msg,nearest,scatter,ringPositions,disposeObj,
    T:()=>T,snapCam(){updCam(0,true)},
    screen(v){const p=v.clone().project(camera),r=box.getBoundingClientRect();return{x:r.left+(p.x+1)/2*r.width,y:r.top+(1-p.y)/2*r.height}},
    start(){updCam(0,true);last=performance.now();raf=requestAnimationFrame(loop)},
    stop(){if(over)return;over=true;cancelAnimationFrame(raf);ro.disconnect();document.removeEventListener('keydown',KD);document.removeEventListener('keyup',KU);window.removeEventListener('blur',BL);clearTimeout(mt);
      try{scene.traverse(x=>{if(x.geometry)x.geometry.dispose();if(x.material){const ms=Array.isArray(x.material)?x.material:[x.material];ms.forEach(m=>{if(m.map)m.map.dispose();m.dispose()})}});renderer.dispose();renderer.forceContextLoss()}catch(e){}}};
  box._w=api;return api;
}
return{world,labelTex,COLS,CSS,keyOf};
})();
