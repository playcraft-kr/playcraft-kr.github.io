/* Scenery for the 3D games: sky, ground and themed props around the play area.
   Everything here is decoration only: nothing is placed inside the play area. */
window.E3ENV=(()=>{
const SKY={
  grass:{fog:[45,170],top:0x3f9cf5,hor:0xd4efff,sun:0xfff0d0,hemi:.9},
  mine:{fog:[16,52],top:0x0e0a14,hor:0x35283a,sun:0xffcf9a,hemi:.75},
  space:{fog:[50,240],top:0x02041a,hor:0x1b1f5a,sun:0xd8e2ff,hemi:.8},
  lava:{fog:[30,130],top:0x160403,hor:0x6e2614,sun:0xffb27a,hemi:.75},
  sky:{fog:[60,220],top:0x3d98ff,hor:0xe9f7ff,sun:0xfff4dc,hemi:.95},
  garden:{fog:[40,160],top:0x6cc0ff,hor:0xeafcf2,sun:0xfff2d8,hemi:.9},
  plaza:{fog:[40,150],top:0x5fa8f2,hor:0xffe3bf,sun:0xffe2b0,hemi:.9},
  night:{fog:[28,130],top:0x050820,hor:0x263266,sun:0xb8c8ff,hemi:.7}};
const rnd=(a,b)=>a+Math.random()*(b-a);
const hex=n=>'#'+n.toString(16).padStart(6,'0');
function shade(h,f){const c=new THREE.Color(h);c.offsetHSL(0,0,f);return c}

/* ---------- sky dome ---------- */
function skyDome(theme){const s=SKY[theme]||SKY.grass;
  const mat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
    uniforms:{top:{value:new THREE.Color(s.top)},hor:{value:new THREE.Color(s.hor)}},
    vertexShader:'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:'uniform vec3 top;uniform vec3 hor;varying vec3 vP;void main(){float h=clamp(vP.y,-0.2,1.0);float t=pow(max(h,0.0),0.55);vec3 c=mix(hor,top,t);if(h<0.0)c=mix(hor,hor*0.85,-h*5.0);gl_FragColor=vec4(c,1.0);}'});
  const m=new THREE.Mesh(new THREE.SphereGeometry(230,32,16),mat);m.renderOrder=-10;m.frustumCulled=false;return m}

/* ---------- ground textures ---------- */
function noiseBlots(g,S,n,cols,rmin,rmax,alpha){for(let i=0;i<n;i++){g.globalAlpha=alpha*rnd(.4,1);g.fillStyle=cols[i%cols.length];g.beginPath();g.arc(rnd(0,S),rnd(0,S),rnd(rmin,rmax),0,6.3);g.fill()}g.globalAlpha=1}
function groundTex(theme,base,base2){const S=512,cv=document.createElement('canvas');cv.width=cv.height=S;const g=cv.getContext('2d');let em=null;
  const b=hex(base),b2=hex(base2);g.fillStyle=b;g.fillRect(0,0,S,S);
  if(theme==='plaza'){const n=4,w=S/n;for(let y=0;y<n;y++)for(let x=0;x<n;x++){g.fillStyle=shade(base,rnd(-.04,.03)).getStyle();g.fillRect(x*w,y*w,w,w);for(let k=0;k<30;k++){g.globalAlpha=.18;g.fillStyle=Math.random()<.5?shade(base,-.07).getStyle():shade(base,.06).getStyle();g.beginPath();g.arc(x*w+rnd(6,w-6),y*w+rnd(6,w-6),rnd(2,9),0,6.3);g.fill()}g.globalAlpha=1}
    g.strokeStyle=shade(base,-.18).getStyle();g.lineWidth=6;for(let i=0;i<=n;i++){g.beginPath();g.moveTo(i*w,0);g.lineTo(i*w,S);g.stroke();g.beginPath();g.moveTo(0,i*w);g.lineTo(S,i*w);g.stroke()}}
  else if(theme==='space'){const n=4,w=S/n;for(let y=0;y<n;y++)for(let x=0;x<n;x++){g.fillStyle=shade(base,rnd(-.03,.04)).getStyle();g.fillRect(x*w+2,y*w+2,w-4,w-4);g.fillStyle=shade(base,.12).getStyle();[[10,10],[w-14,10],[10,w-14],[w-14,w-14]].forEach(([a,c])=>{g.beginPath();g.arc(x*w+a+2,y*w+c+2,3,0,6.3);g.fill()})}
    g.strokeStyle='#0a0d26';g.lineWidth=4;for(let i=0;i<=n;i++){g.beginPath();g.moveTo(i*w,0);g.lineTo(i*w,S);g.stroke();g.beginPath();g.moveTo(0,i*w);g.lineTo(S,i*w);g.stroke()}
    g.strokeStyle='rgba(120,160,255,.35)';g.lineWidth=2;for(let i=0;i<n;i++){g.beginPath();g.moveTo(i*w+w/2,0);g.lineTo(i*w+w/2,S);g.stroke()}}
  else{
    const dark=shade(base,-.07).getStyle(),light=shade(base,.06).getStyle();
    noiseBlots(g,S,90,[b2,dark,light],18,60,.35);noiseBlots(g,S,500,[dark,light,b2],2,6,.5);
    if(theme==='grass'||theme==='garden'||theme==='night'||theme==='sky'){g.lineWidth=2;for(let i=0;i<900;i++){const x=rnd(0,S),y=rnd(0,S);g.strokeStyle=Math.random()<.5?shade(base,.12).getStyle():shade(base,-.12).getStyle();g.globalAlpha=.55;g.beginPath();g.moveTo(x,y);g.lineTo(x+rnd(-3,3),y-rnd(5,10));g.stroke()}g.globalAlpha=1}
    if(theme==='mine'){for(let i=0;i<160;i++){g.fillStyle=Math.random()<.5?'#5b4330':'#9a7a58';g.beginPath();g.ellipse(rnd(0,S),rnd(0,S),rnd(2,7),rnd(2,5),rnd(0,3),0,6.3);g.fill()}
      g.strokeStyle='rgba(40,26,16,.55)';g.lineWidth=2;for(let i=0;i<14;i++){let x=rnd(0,S),y=rnd(0,S);g.beginPath();g.moveTo(x,y);for(let k=0;k<5;k++){x+=rnd(-30,30);y+=rnd(-30,30);g.lineTo(x,y)}g.stroke()}}
    if(theme==='lava'){const ec=document.createElement('canvas');ec.width=ec.height=S;const e=ec.getContext('2d');e.fillStyle='#000';e.fillRect(0,0,S,S);
      for(let i=0;i<22;i++){let x=rnd(0,S),y=rnd(0,S);const pts=[[x,y]];for(let k=0;k<6;k++){x+=rnd(-40,40);y+=rnd(-40,40);pts.push([x,y])}
        [[g,'#1d0d08',7],[e,'#ff6a1a',4],[g,'#ff7a2a',3],[e,'#ffd060',1.5]].forEach(([c,col,lw])=>{c.strokeStyle=col;c.lineWidth=lw;c.lineJoin='round';c.beginPath();pts.forEach(([a,b],j)=>j?c.lineTo(a,b):c.moveTo(a,b));c.stroke()})}
      em=new THREE.CanvasTexture(ec)}}
  const t=new THREE.CanvasTexture(cv);[t,em].forEach(x=>{if(x){x.wrapS=x.wrapT=THREE.RepeatWrapping;x.anisotropy=4}});return{map:t,em}}

/* ---------- prop builders (low-poly, flat shaded) ---------- */
function mk(geo,color,o={}){const{cast,...rest}=o;const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial(Object.assign({color,roughness:.85,flatShading:true},rest)));m.castShadow=!!cast;m.receiveShadow=true;return m}
const G={};function geo(k,f){return G[k]||(G[k]=f())}
function pine(s=1,col=0x2f8a4e){const g=new THREE.Group();const tk=mk(geo('trunk',()=>new THREE.CylinderGeometry(.18,.26,1.2,7)),0x7a5236);tk.position.y=.6;g.add(tk);
  [[1.5,1.6,1.5],[1.15,1.4,2.4],[.8,1.2,3.2]].forEach(([r,h,y],i)=>{const c=mk(geo('pc'+i,()=>new THREE.ConeGeometry(r,h,8)),shade(col,i*.03-.02));c.position.y=y;c.rotation.y=rnd(0,3);c.castShadow=true;g.add(c)});g.scale.setScalar(s);return g}
function roundTree(s=1,col=0x48a85a){const g=new THREE.Group();const tk=mk(geo('trunk2',()=>new THREE.CylinderGeometry(.2,.3,1.6,7)),0x80583a);tk.position.y=.8;g.add(tk);
  const n=3;for(let i=0;i<n;i++){const c=mk(geo('blob',()=>new THREE.IcosahedronGeometry(1,0)),shade(col,rnd(-.05,.05)));c.position.set(rnd(-.5,.5),2.1+rnd(-.2,.5),rnd(-.5,.5));c.scale.setScalar(rnd(.8,1.2));c.castShadow=true;g.add(c)}g.scale.setScalar(s);return g}
function rock(s=1,col=0x8a8f96){const m=mk(geo('rock',()=>new THREE.DodecahedronGeometry(1,0)),shade(col,rnd(-.06,.06)));m.scale.set(s*rnd(.8,1.4),s*rnd(.5,.9),s*rnd(.8,1.3));m.rotation.set(rnd(0,1),rnd(0,6),rnd(0,1));m.position.y=s*.25;m.castShadow=true;return m}
function bush(s=1,col=0x3f9a4c){const g=new THREE.Group();for(let i=0;i<3;i++){const c=mk(geo('blob',()=>new THREE.IcosahedronGeometry(1,0)),shade(col,rnd(-.05,.05)));c.position.set(rnd(-.6,.6),.45,rnd(-.4,.4));c.scale.setScalar(rnd(.5,.8));c.castShadow=true;g.add(c)}g.scale.setScalar(s);return g}
function lamp(col=0xffd27a){const g=new THREE.Group();const p=mk(geo('lpost',()=>new THREE.CylinderGeometry(.08,.12,3,8)),0x2c3038);p.position.y=1.5;g.add(p);
  const h=new THREE.Mesh(geo('lhead',()=>new THREE.SphereGeometry(.32,12,10)),new THREE.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:1}));h.position.y=3.1;g.add(h);g.userData.glow=h;return g}
function cloud(s=1,o=.95){const g=new THREE.Group();const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,flatShading:true,transparent:o<1,opacity:o});
  for(let i=0;i<5;i++){const c=new THREE.Mesh(geo('cl',()=>new THREE.IcosahedronGeometry(1,1)),m);c.position.set((i-2)*1.1+rnd(-.3,.3),rnd(-.2,.4)+(i===2?.5:0),rnd(-.5,.5));c.scale.setScalar(i===2?1.5:rnd(.8,1.2));g.add(c)}g.scale.setScalar(s);return g}
function crystal(col,s=1){const g=new THREE.Group();const m=new THREE.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:.7,roughness:.25,flatShading:true});
  for(let i=0;i<4;i++){const c=new THREE.Mesh(geo('cry',()=>new THREE.ConeGeometry(.3,1.6,6)),m);c.position.set(rnd(-.4,.4),.6,rnd(-.4,.4));c.rotation.set(rnd(-.5,.5),0,rnd(-.5,.5));c.scale.setScalar(rnd(.6,1.2));g.add(c)}g.scale.setScalar(s);return g}
function mountain(s,col,snow){const g=new THREE.Group();const m=mk(geo('mt',()=>new THREE.ConeGeometry(1,1,7)),col,{fog:true});m.scale.set(s,s*rnd(.6,.9),s);m.position.y=m.scale.y/2;g.add(m);
  if(snow){const c=mk(geo('mtc',()=>new THREE.ConeGeometry(1,1,7)),0xf4f7fb);c.scale.set(s*.36,m.scale.y*.36,s*.36);c.position.y=m.scale.y-c.scale.y/2+.02;g.add(c)}return g}
function house(){const g=new THREE.Group();const w=rnd(3,5),h=rnd(3,6),d=rnd(3,5);const cols=[0xf3d9b1,0xe8b4a0,0xcfe0f0,0xf6eac2,0xd7c8e8];
  const b=mk(new THREE.BoxGeometry(w,h,d),cols[Math.floor(rnd(0,5))]);b.position.y=h/2;g.add(b);
  const r=mk(new THREE.ConeGeometry(Math.max(w,d)*.78,rnd(1.6,2.6),4),[0xc4573f,0x8a4b3a,0x4a6a8a][Math.floor(rnd(0,3))]);r.rotation.y=Math.PI/4;r.position.y=h+r.geometry.parameters.height/2;g.add(r);
  const wm=new THREE.MeshStandardMaterial({color:0x4a6a8a,emissive:0xffd890,emissiveIntensity:.15});for(let i=0;i<Math.floor(h/1.6);i++)for(let k=-1;k<=1;k+=2){const wi=new THREE.Mesh(geo('win',()=>new THREE.PlaneGeometry(.6,.8)),wm);wi.position.set(k*w*.25,1.2+i*1.6,d/2+.01);g.add(wi)}return g}

/* ---------- place props in a ring around the play area ---------- */
function ring(n,r0,r1,fn,scene,list){for(let i=0;i<n;i++){const a=(i+rnd(-.35,.35))/n*6.283,r=rnd(r0,r1);const o=fn(r,a);if(!o)continue;o.position.x=Math.cos(a)*r;o.position.z=Math.sin(a)*r;o.rotation.y=o.rotation.y||rnd(0,6.28);scene.add(o);list&&list.push(o)}}

/* ---------- floating particles (dust, embers, fireflies...) ---------- */
function particles(scene,o){const n=o.n||140,g=new THREE.BufferGeometry(),p=new Float32Array(n*3),sp=[];for(let i=0;i<n;i++){p[i*3]=rnd(-o.r,o.r);p[i*3+1]=rnd(o.y0,o.y1);p[i*3+2]=rnd(-o.r,o.r);sp.push(rnd(.5,1.5))}
  g.setAttribute('position',new THREE.BufferAttribute(p,3));
  const cv=document.createElement('canvas');cv.width=cv.height=64;const c=cv.getContext('2d');const gr=c.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.35,'rgba(255,255,255,.6)');gr.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=gr;c.fillRect(0,0,64,64);
  const pts=new THREE.Points(g,new THREE.PointsMaterial({color:o.color,size:o.size||.25,map:new THREE.CanvasTexture(cv),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:o.opacity||.9}));pts.frustumCulled=false;scene.add(pts);
  return(dt,T,P)=>{const a=g.attributes.position.array;for(let i=0;i<n;i++){const k=i*3;a[k+1]+=o.vy*sp[i]*dt;a[k]+=Math.sin(T*.7+i)*o.wob*dt;a[k+2]+=Math.cos(T*.6+i*1.3)*o.wob*dt;
      if(a[k+1]>o.y1)a[k+1]=o.y0;if(a[k+1]<o.y0)a[k+1]=o.y1}pts.position.set(P.x,o.followY?P.y:0,P.z);if(o.blink)pts.material.opacity=.55+Math.sin(T*3)*.35}}

/* ---------- build the scenery for a theme ---------- */
function build(scene,theme,o){const s=SKY[theme]||SKY.grass,R0=o.r0,frames=[],far=o.mode==='far';
  scene.add(skyDome(theme));scene.background=new THREE.Color(s.hor);if(scene.fog)scene.fog.color.set(s.hor);
  const R1=R0+16;
  if(theme==='grass'){
    ring(9,90,130,()=>mountain(rnd(24,40),0x6f8fa8,true),scene);ring(10,60,80,()=>mountain(rnd(12,20),0x5f9a6a,false),scene);
    if(!far){ring(26,R0+1,R1,r=>Math.random()<.55?pine(rnd(.9,1.5)):roundTree(rnd(.9,1.3)),scene);ring(18,R0,R1,()=>rock(rnd(.5,1.2)),scene);ring(22,R0-.5,R1,()=>bush(rnd(.6,1)),scene)}
    ring(8,50,70,()=>{const c=cloud(rnd(2.5,4));c.position.y=rnd(18,28);return c},scene);
    frames.push(particles(scene,{color:0xfff6c8,r:18,y0:.3,y1:5,vy:.25,wob:.4,size:.18,opacity:.7}))}
  if(theme==='garden'){
    ring(8,55,75,()=>{const c=cloud(rnd(2.5,4));c.position.y=rnd(16,26);return c},scene);ring(10,70,95,()=>mountain(rnd(14,22),0x6fae86,false),scene);
    ring(20,R0+1,R1,()=>roundTree(rnd(.9,1.3),[0x4fb267,0x6cc070,0xe88fb0][Math.floor(rnd(0,3))]),scene);ring(26,R0,R0+8,()=>bush(rnd(.6,1),[0x3f9a4c,0x58b058][Math.floor(rnd(0,2))]),scene);
    const fl=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.16,0),new THREE.MeshStandardMaterial({roughness:.6,flatShading:true}),160),mt=new THREE.Matrix4(),fc=[0xff7aa8,0xffd34a,0xffffff,0xb38cff,0xff8a4a];
    for(let i=0;i<160;i++){const a=rnd(0,6.28),r=rnd(R0,R0+9);mt.makeTranslation(Math.cos(a)*r,.15,Math.sin(a)*r);fl.setMatrixAt(i,mt);fl.setColorAt(i,new THREE.Color(fc[i%5]))}scene.add(fl);
    frames.push(particles(scene,{color:0xffd6ec,r:16,y0:.4,y1:6,vy:-.2,wob:.8,size:.22,opacity:.8}))}
  if(theme==='plaza'){
    ring(14,34,52,()=>house(),scene);ring(10,60,80,()=>{const c=cloud(rnd(3,5));c.position.y=rnd(20,30);return c},scene);
    if(!far){const lamps=[];ring(10,R0+1.5,R0+2.5,()=>lamp(),scene,lamps);ring(12,R0+4,R0+9,()=>{const g=new THREE.Group();const pl=mk(geo('planter',()=>new THREE.CylinderGeometry(.9,.8,.7,10)),0xb08a64);pl.position.y=.35;g.add(pl);const t=roundTree(rnd(.7,.9));t.position.y=.6;g.add(t);return g},scene);
      ring(8,R0+3,R0+5,()=>{const g=new THREE.Group();const seat=mk(geo('bench',()=>new THREE.BoxGeometry(2,.15,.6)),0x9a6a40);seat.position.y=.5;g.add(seat);[-.8,.8].forEach(x=>{const l=mk(geo('bleg',()=>new THREE.BoxGeometry(.12,.5,.5)),0x2c3038);l.position.set(x,.25,0);g.add(l)});return g},scene);
      const bunt=[0xe9503f,0x2f74e0,0xf2b632,0x11897c];lamps.forEach((l,i)=>{const n=lamps[(i+1)%lamps.length];for(let k=1;k<8;k++){const f=new THREE.Mesh(geo('flag',()=>new THREE.ConeGeometry(.18,.4,3)),new THREE.MeshStandardMaterial({color:bunt[k%4],side:THREE.DoubleSide}));const t=k/8;f.position.set(l.position.x+(n.position.x-l.position.x)*t,2.9-Math.sin(t*Math.PI)*.5,l.position.z+(n.position.z-l.position.z)*t);f.rotation.x=Math.PI;scene.add(f)}})}
    frames.push(particles(scene,{color:0xffe8b0,r:16,y0:.3,y1:5,vy:.15,wob:.3,size:.15,opacity:.5}))}
  if(theme==='mine'){
    ring(34,R0+1.5,R0+5,()=>{const r=rock(rnd(1.6,3),0x6a5240);r.position.y=rnd(.4,1.2);return r},scene);ring(30,R0+5,R0+14,()=>{const r=rock(rnd(3,6),0x4a382c);r.position.y=rnd(1,3);return r},scene);
    const sup=[];ring(6,R0+.6,R0+1.2,(r,a)=>{const g=new THREE.Group();const wm=0x8a5a32;[-1.3,1.3].forEach(x=>{const p=mk(geo('beam',()=>new THREE.BoxGeometry(.32,3.4,.32)),wm,{cast:true});p.position.set(x,1.7,0);g.add(p)});const top=mk(geo('lint',()=>new THREE.BoxGeometry(3.2,.34,.4)),wm);top.position.y=3.4;g.add(top);
      const lt=new THREE.Mesh(geo('lant',()=>new THREE.SphereGeometry(.22,10,8)),new THREE.MeshStandardMaterial({color:0xffc070,emissive:0xffa040,emissiveIntensity:1.3}));lt.position.set(0,2.95,.15);g.add(lt);g.rotation.y=-a+Math.PI/2;return g},scene,sup);
    const cc=[0x6fe0ff,0xc07aff,0x7affb0,0xffd36a];ring(14,R0+.5,R0+4,()=>crystal(cc[Math.floor(rnd(0,4))],rnd(.7,1.3)),scene);
    const rail=new THREE.Group();for(let i=-6;i<=6;i++){const t=mk(geo('tie',()=>new THREE.BoxGeometry(1.6,.1,.3)),0x6a4a30);t.position.set(0,.05,i*.8);rail.add(t)}[-.55,.55].forEach(x=>{const r=mk(geo('rail',()=>new THREE.BoxGeometry(.08,.08,10.5)),0x9aa0a8,{metalness:.6,roughness:.4,flatShading:false});r.position.set(x,.14,0);rail.add(r)});
    const cart=new THREE.Group();const cb=mk(new THREE.BoxGeometry(1.4,.8,1.8),0x5a5f66,{metalness:.5});cb.position.y=.65;cart.add(cb);const ore=mk(geo('blob',()=>new THREE.IcosahedronGeometry(1,0)),0xf2b632,{emissive:0x8a5a00,emissiveIntensity:.4,metalness:.4});ore.scale.set(.6,.35,.8);ore.position.y=1.1;cart.add(ore);cart.position.z=2;rail.add(cart);
    rail.position.set(R0+3,0,0);rail.rotation.y=.4;scene.add(rail);
    frames.push(particles(scene,{color:0xffcf8a,r:16,y0:.2,y1:5,vy:.12,wob:.3,size:.12,opacity:.6}))}
  if(theme==='lava'){
    const lc=document.createElement('canvas');lc.width=lc.height=256;const lg=lc.getContext('2d');lg.fillStyle='#ff5a14';lg.fillRect(0,0,256,256);noiseBlots(lg,256,60,['#ffb43a','#ff8a20','#d8400c'],8,30,.55);
    for(let i=0;i<26;i++){lg.fillStyle='rgba(50,18,10,.85)';lg.beginPath();const x=rnd(0,256),y=rnd(0,256),r=rnd(8,22);for(let k=0;k<7;k++){const a=k/7*6.28;lg.lineTo(x+Math.cos(a)*r*rnd(.6,1.2),y+Math.sin(a)*r*rnd(.6,1.2))}lg.fill()}
    const ltex=new THREE.CanvasTexture(lc);ltex.wrapS=ltex.wrapT=THREE.RepeatWrapping;ltex.repeat.set(40,40);const lm=new THREE.MeshBasicMaterial({map:ltex});
    const lake=new THREE.Mesh(new THREE.PlaneGeometry(400,400),lm);lake.rotation.x=-Math.PI/2;lake.position.y=-.6;scene.add(lake);frames.push((dt,T)=>{ltex.offset.x=T*.02;ltex.offset.y=T*.012;const k=.9+Math.sin(T*1.6)*.1;lm.color.setRGB(k,k,k)});
    const rim=mk(new THREE.CylinderGeometry(R0+1.2,R0+2.2,1.4,28),0x2a1a16);rim.position.y=-.72;scene.add(rim);
    ring(16,R0+4,R0+18,()=>{const g=new THREE.Group();const n=Math.floor(rnd(2,5));for(let i=0;i<n;i++){const h=rnd(2,7);const c=mk(geo('hexp',()=>new THREE.CylinderGeometry(.8,.9,1,6)),shade(0x2e2220,rnd(-.03,.03)));c.scale.set(1,h,1);c.position.set(rnd(-1,1),h/2-.6,rnd(-1,1));g.add(c)}return g},scene);
    ring(6,80,120,()=>{const g=mountain(rnd(26,40),0x2a1612,false);const top=new THREE.Mesh(geo('vtop',()=>new THREE.CylinderGeometry(1,1,1,7)),new THREE.MeshBasicMaterial({color:0xff7a20}));const m=g.children[0];top.scale.set(m.scale.x*.18,.6,m.scale.z*.18);top.position.y=m.scale.y*.86;g.add(top);return g},scene);
    frames.push(particles(scene,{color:0xff8a3a,r:18,y0:-.4,y1:9,vy:1.1,wob:.6,size:.2,opacity:.9}))}
  if(theme==='space'){
    const pl=(r,col,y,x,z,ringC)=>{const g=new THREE.Group();const m=new THREE.Mesh(new THREE.SphereGeometry(r,32,20),new THREE.MeshStandardMaterial({color:col,roughness:.9,emissive:col,emissiveIntensity:.12,fog:false}));g.add(m);
      if(ringC){const rg=new THREE.Mesh(new THREE.RingGeometry(r*1.4,r*2.1,48),new THREE.MeshBasicMaterial({color:ringC,side:THREE.DoubleSide,transparent:true,opacity:.7,fog:false}));rg.rotation.x=1.2;g.add(rg)}g.position.set(x,y,z);scene.add(g);return g};
    const p1=pl(14,0xd98a5a,30,-60,-150,0xf2d0a0),p2=pl(6,0x6fa8ff,48,70,-160),p3=pl(3,0xc58aff,20,40,-120);frames.push((dt)=>{p1.rotation.y+=dt*.02;p2.rotation.y+=dt*.05});
    const neb=(col,x,y,z,s)=>{const cv=document.createElement('canvas');cv.width=cv.height=128;const c=cv.getContext('2d');const gr=c.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,col);gr.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=gr;c.fillRect(0,0,128,128);
      const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,opacity:.5}));sp.position.set(x,y,z);sp.scale.set(s,s,1);scene.add(sp)};
    neb('rgba(140,80,255,.8)',-40,40,-170,160);neb('rgba(40,160,255,.7)',60,25,-180,140);neb('rgba(255,90,160,.5)',0,70,-200,180);
    const ast=[];ring(22,40,90,()=>{const r=rock(rnd(1,3.5),0x6a6470);r.position.y=rnd(-8,25);r.material.fog=false;return r},scene,ast);frames.push(dt=>ast.forEach((a,i)=>{a.rotation.x+=dt*.1*(i%3+1);a.rotation.y+=dt*.07}));
    if(o.ground!==false){ring(10,R0+1,R0+6,()=>{const g=new THREE.Group();const b=mk(new THREE.BoxGeometry(1.2,rnd(1,2.5),1.2),0x3a427a,{metalness:.4});b.position.y=b.geometry.parameters.height/2;g.add(b);const l=new THREE.Mesh(geo('blink',()=>new THREE.SphereGeometry(.12,8,6)),new THREE.MeshBasicMaterial({color:0x7ad7ff}));l.position.y=b.position.y*2+.15;g.add(l);return g},scene)}
    frames.push(particles(scene,{color:0xaad4ff,r:20,y0:-2,y1:12,vy:-.6,wob:.2,size:.14,opacity:.6}))}
  if(theme==='sky'){
    for(let i=0;i<26;i++){const c=cloud(rnd(2,3.5),.9);const a=rnd(0,6.28),r=rnd(38,85);c.position.set(Math.cos(a)*r,rnd(-14,o.h||90),Math.sin(a)*r);c.rotation.y=rnd(0,6);scene.add(c)}
    ring(7,45,70,(r,a)=>{const g=new THREE.Group();const top=mk(new THREE.CylinderGeometry(4,4.2,1,9),0x6fbf5a);g.add(top);const bot=mk(new THREE.ConeGeometry(4.1,6,9),0x8a6a4a);bot.rotation.x=Math.PI;bot.position.y=-3.5;g.add(bot);const t=pine(1.2);t.position.y=.5;g.add(t);g.position.y=rnd(0,o.h||60);return g},scene);
    const sea=mk(new THREE.PlaneGeometry(600,600),0x9ad4ff,{fog:true,roughness:1});sea.rotation.x=-Math.PI/2;sea.position.y=-40;scene.add(sea);
    frames.push(particles(scene,{color:0xffffff,r:16,y0:-3,y1:8,vy:.3,wob:.5,size:.18,opacity:.6,followY:true}))}
  if(theme==='night'){
    const moon=new THREE.Mesh(new THREE.SphereGeometry(8,24,16),new THREE.MeshBasicMaterial({color:0xfff6d8,fog:false}));moon.position.set(-60,70,-160);scene.add(moon);
    const halo=document.createElement('canvas');halo.width=halo.height=128;const hc=halo.getContext('2d');const gr=hc.createRadialGradient(64,64,10,64,64,64);gr.addColorStop(0,'rgba(255,246,216,.6)');gr.addColorStop(1,'rgba(255,246,216,0)');hc.fillStyle=gr;hc.fillRect(0,0,128,128);
    const hs=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(halo),transparent:true,depthWrite:false,fog:false}));hs.position.copy(moon.position);hs.scale.set(60,60,1);scene.add(hs);
    ring(10,70,100,()=>mountain(rnd(18,30),0x1c2446,false),scene);
    if(!far){ring(30,R0+1,R1,()=>pine(rnd(1,1.7),0x1f5a48),scene);ring(14,R0,R0+6,()=>rock(rnd(.6,1.2),0x4a5470),scene);
      ring(16,R0-.5,R0+5,()=>{const g=new THREE.Group();const st=mk(geo('mst',()=>new THREE.CylinderGeometry(.08,.1,.4,6)),0xe8e0d0);st.position.y=.2;g.add(st);const cap=new THREE.Mesh(geo('mcap',()=>new THREE.SphereGeometry(.28,10,6,0,6.3,0,1.6)),new THREE.MeshStandardMaterial({color:0x6ad7ff,emissive:0x3ab8ff,emissiveIntensity:.9}));cap.position.y=.38;g.add(cap);g.scale.setScalar(rnd(.8,1.6));return g},scene)}
    frames.push(particles(scene,{color:0xd8ff7a,r:16,y0:.4,y1:4,vy:.1,wob:1,size:.3,opacity:.9,blink:true}))}
  return{frames,sky:s}}
return{build,groundTex,SKY};
})();
