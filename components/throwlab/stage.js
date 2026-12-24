// The front door's objects: a disc, a stopwatch, a tape measure and a phone, tied to empty boxes in the page (data-o).
// Ported from docs/ui-style/sample.html. Drawing only: every distance comes from lib/throwlab/flight.mjs.
import * as THREE from "three";
import { FT, MPH, FLIGHTS, fly } from "../../lib/throwlab/flight.mjs";

const MAXFT=210, STEP=.004, START=41.5, rad=d=>d*Math.PI/180, clamp=(v,a,b)=>Math.min(b,Math.max(a,v)), mix=(a,b,t)=>a+(b-a)*t, ease=t=>t*t*(3-2*t);
const flight=(mph,wind)=>{const f=fly({speed:mph/MPH,wind:wind/MPH,tilt:FLIGHTS.usual,path:true,dt:STEP});return {p:f.path.map(([t,x,y])=>[t,x/FT,Math.max(y,0)/FT]),t:f.time,far:f.far/FT,top:f.top/FT}};
const at=(f,t)=>{const i=clamp(t/STEP,0,f.p.length-1),a=f.p[Math.floor(i)],b=f.p[Math.min(f.p.length-1,Math.floor(i)+1)],k=i%1;return [mix(a[1],b[1],k),mix(a[2],b[2],k)]};

/** Bring the page to life. Returns a function that puts everything away. */
export function stage(root){
const shut=[]; let over=false, raf=0;
const listen=(on,name,go)=>{on.addEventListener(name,go,{passive:true});shut.push(()=>on.removeEventListener(name,go))};
const $=i=>root.querySelector('#'+i), still=matchMedia('(prefers-reduced-motion:reduce)').matches;
let path=flight(START,0), shown={far:path.far,air:path.t,top:path.top}, clock=still?path.t:0, flying=false, seen=still;
const field=$('field');
$('ticks').innerHTML=[0,50,100,150,200].map(f=>`<i style="left:${f/MAXFT*100}%"></i><span style="left:${f/MAXFT*100}%">${f}</span>`).join('');
$('today').style.left=120/MAXFT*100+'%'; $('goal').style.left=170/MAXFT*100+'%';
function dial(){
  const s=+$('mph').value,w=+$('wind').value; path=flight(s,-w); if(!flying&&seen)clock=path.t;
  $('arc').setAttribute('d','M'+path.p.filter((_,i)=>i%12===0).map(q=>q[1].toFixed(1)+' '+(-q[2]).toFixed(1)).join('L')+`L${path.far.toFixed(1)} 0`);
  $('mphOut').textContent=(s%1?s.toFixed(1):s)+' mph'; $('windOut').textContent=w?Math.abs(w)+' mph '+(w>0?'in the face':'from behind'):'calm'; write();
}
function write(){
  const f=Math.round(shown.far),g=f-120; $('far').textContent=f+' ft'; $('air').textContent=shown.air.toFixed(1)+' s'; $('top').textContent=Math.round(shown.top)+' ft';
  $('gain').textContent=Math.abs(g)<2?'where you are today':g>0?g+' ft further than today':-g+' ft short of today';
}
$('mph').oninput=$('wind').oninput=dial; $('go').onclick=()=>{seen=flying=true;clock=0}; dial();

// ---- the objects
const cv=document.createElement('canvas'); cv.className='stage'; cv.setAttribute('aria-hidden','true'); root.append(cv); shut.push(()=>cv.remove());
let R; try{ R=new THREE.WebGLRenderer({canvas:cv,alpha:true,antialias:true}) }catch{ root.classList.add('flat'); cv.remove() }
if(R){
R.toneMapping=THREE.NoToneMapping;
const S=new THREE.Scene(), cam=new THREE.PerspectiveCamera(24,1,.1,400);
{ // a photographer's studio, seen only in reflections
  const e=new THREE.Scene(),box=(w,h,x,y,z,c)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(c,c,c),side:2}));m.position.set(x,y,z);m.lookAt(0,0,0);e.add(m)};
  e.background=new THREE.Color(.42,.43,.46); box(10,6,0,9,3,2); box(3,9,-9,3,4,3); box(1.6,9,8,2,5,3.4); box(16,6,0,-7,3,.12); box(20,2.4,0,1.5,-10,.05); box(5,1,3,5,10,4);
  const g=new THREE.PMREMGenerator(R); S.environment=g.fromScene(e,.03).texture;
}
const sun=new THREE.DirectionalLight(0xffffff,1.35); sun.position.set(-5,8,6); S.add(sun);
const mat=(c,o={})=>new THREE.MeshPhysicalMaterial({color:c,roughness:.42,clearcoat:.6,clearcoatRoughness:.25,...o}), steel=mat(0xdfe2e6,{metalness:1,roughness:.24,clearcoat:0}), dark=mat(0x24272c,{roughness:.55,clearcoat:.2}), night=matchMedia('(prefers-color-scheme:dark)'), white=mat(0xf6f6f4,{roughness:.5});
const lathe=(pts,m,seg=96)=>new THREE.Mesh(new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(p[0],p[1])),seg),m);
const paint=(n,f)=>{const c=document.createElement('canvas');c.width=c.height=n;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;const go=()=>{f(c.getContext('2d'),n);t.needsUpdate=true};go();document.fonts?.load('700 40px "Throw Hanken"').then(go,()=>{});return t};
const flat=(g,r)=>{const p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,.5+p.getX(i)/r/2,.5-p.getZ(i)/r/2);return g};
const round=(w,h,r,d,b)=>{const s=new THREE.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return new THREE.ExtrudeGeometry(s,{depth:d,bevelSize:b,bevelThickness:b,bevelSegments:5,curveSegments:14}).center()};

const face=paint(1024,(g,n)=>{const c=n/2;g.fillStyle='#ff5229';g.fillRect(0,0,n,n);g.strokeStyle='#fff';g.lineWidth=7;for(const r of [.84,.5]){g.beginPath();g.arc(c,c,c*r,0,7);g.stroke()}
  g.fillStyle='#fff';g.font='700 92px "Throw Hanken",sans-serif';g.textAlign='center';g.textBaseline='middle';for(const [w,a0] of [['1.6 KG',0],['DISCUS',Math.PI]])[...w].forEach((ch,i)=>{g.save();g.translate(c,c);g.rotate(a0+(i-(w.length-1)/2)*.19);g.translate(0,-c*.67);g.fillText(ch,0,0);g.restore()});
  g.lineWidth=16;for(const a of [0,Math.PI]){g.beginPath();g.arc(c,c,c*.67,a-.5,a+.5);g.stroke()}});
function disc(seg=128,simple){
  const o=new THREE.Group(),plate=mat(0xffffff,{map:face,roughness:.34}),rim=[[.86,.088],[.9,.082],[.95,.07],[.985,.045],[1,0],[.985,-.045],[.95,-.07],[.9,-.082],[.86,-.088]];
  o.add(lathe(rim,steel,seg)); const top=[[.24,.2],[.27,.202],[.6,.142],[.86,.09]]; const a=lathe(top.slice().reverse(),plate,seg); flat(a.geometry,1); a.material.side=2; o.add(a); const b=a.clone(); b.rotation.x=Math.PI; o.add(b);
  if(!simple)for(const s of [1,-1]){const h=lathe([[.245,.2],[.235,.214],[.21,.218],[.12,.218],[.11,.212],[.04,.212],[0,.214]].reverse(),steel,seg);h.material.side=2;h.scale.y=s;o.add(h)}
  return o;
}
function watch(){
  const o=new THREE.Group(),c=new THREE.Group(); c.rotation.x=Math.PI/2; o.add(c);
  c.add(lathe([[0,-.2],[.7,-.2],[.82,-.17],[.88,-.1],[.9,0],[.88,.1],[.84,.16],[.78,.18],[.755,.13]],steel));
  const dial=paint(512,(g,n)=>{const c=n/2;g.fillStyle='#fdfdfb';g.fillRect(0,0,n,n);g.save();g.translate(c,c);for(let i=0;i<60;i++){g.fillStyle=i%5?'#9a9ea4':'#1b1c1e';g.fillRect(i%5?-1.5:-4,-c*.96,i%5?3:8,i%5?16:30);g.rotate(Math.PI/30)}g.restore();g.fillStyle='#1b1c1e';g.font='600 54px "Throw Hanken",sans-serif';g.textAlign='center';g.textBaseline='middle';for(let i=1;i<=4;i++){const a=i*Math.PI/2;g.fillText(i*15,c+Math.sin(a)*c*.66,c-Math.cos(a)*c*.66+4)}});
  const f=new THREE.Mesh(flat(new THREE.CircleGeometry(.77,72).rotateX(-Math.PI/2),.77),mat(0xffffff,{map:dial,roughness:.6,emissive:0xffffff,emissiveMap:dial,emissiveIntensity:.28})); f.position.y=.12; c.add(f);
  const hand=new THREE.Group(); const h=new THREE.Mesh(new THREE.BoxGeometry(.03,.012,.74),mat(0xff5229)); h.position.z=-.25; hand.add(h,new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,.04,24),mat(0xff5229))); hand.position.y=.15; c.add(hand);
  const k=new THREE.Mesh(new THREE.CylinderGeometry(.13,.13,.17,32),steel); k.position.y=1.02; const n=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,.14,20),steel); n.position.y=.92; const l=new THREE.Mesh(new THREE.TorusGeometry(.2,.03,12,48),steel); l.position.y=1.2;
  for(const s of [1,-1]){const b=new THREE.Mesh(new THREE.CylinderGeometry(.075,.075,.2,24),mat(0xff5229));b.position.set(s*.66,.72,0);b.rotation.z=-s*.75;o.add(b)}
  o.add(k,n,l); o.scale.setScalar(.92); o.tick=t=>hand.rotation.y=-t*.105*6; return o;
}
function tape(){
  const o=new THREE.Group(),c=new THREE.Group(),y=mat(0xffc21a); c.rotation.x=Math.PI/2; o.add(c);
  c.add(lathe([[.82,-.17],[.93,-.17],[.98,-.12],[1,0],[.98,.12],[.93,.17],[.82,.17],[.8,.12],[.8,-.12],[.82,-.17]],y)); c.add(lathe([[0,-.1],[.7,-.1],[.7,.1],[.18,.1]],white)); c.add(lathe([[0,.16],[.2,.16],[.24,.12],[.24,-.12],[0,-.12]],dark));
  const rings=lathe(Array.from({length:23},(_,i)=>[.26+i*.02,.102+(i%2)*.006]),mat(0xe9e6da,{roughness:.8,clearcoat:0,side:2})); c.add(rings);
  for(let i=0;i<3;i++){const b=new THREE.Mesh(round(.15,.7,.05,.05,.02),y);b.position.set(Math.sin(i*2.094)*.5,Math.cos(i*2.094)*.5,.15);b.rotation.z=-i*2.094;o.add(b)}
  const g=new THREE.Mesh(new THREE.CapsuleGeometry(.15,.42,10,24),dark); g.position.y=-1.32; const n=new THREE.Mesh(round(.2,.3,.05,.14,.03),y); n.position.y=-1.02;
  const crank=new THREE.Mesh(round(.12,.52,.05,.04,.02),steel); crank.position.set(.12,.16,.24); crank.rotation.z=-.65; const knob=new THREE.Mesh(new THREE.CapsuleGeometry(.075,.12,8,20),dark); knob.rotation.x=Math.PI/2; knob.position.set(.27,.36,.36);
  o.add(g,n,crank,knob); o.scale.setScalar(.8); o.children.forEach(m=>m.position.y+=.22); return o;
}
function cone(){
  const o=new THREE.Group(),or=mat(0xff5a1f,{roughness:.5,clearcoat:.25}),r=y=>mix(.6,.12,(y+.7)/1.6);
  const band=(a,b,m)=>o.add(lathe([[r(a),a],[r((a+b)/2),(a+b)/2],[r(b),b]],m)); or.side=2; band(-.7,-.28,or); band(-.28,.08,mat(0xffffff,{roughness:.5})); band(.08,.42,or); band(.42,.62,mat(0xffffff,{roughness:.5})); band(.62,.86,or);
  o.add(lathe([[r(.86),.86],[.125,.895],[.1,.905],[.075,.89],[.07,.7]],or)); const b=new THREE.Mesh(round(1.5,1.5,.22,.07,.035),or); b.rotation.x=Math.PI/2; b.position.y=-.75; o.add(b); return o;
}
function phone(){
  const o=new THREE.Group(),p=new THREE.Group(),shot=paint(1024,(g,n)=>{g.fillStyle='#cfe6f5';g.fillRect(0,0,n,n);g.fillStyle='#2f8446';g.fillRect(0,n*.66,n,n);g.fillStyle='#c9ccd0';g.beginPath();g.ellipse(n*.2,n*.8,n*.17,n*.05,0,0,7);g.fill();
    g.strokeStyle='#ffffffd0';g.lineWidth=10;g.setLineDash([4,30]);g.lineCap='round';g.beginPath();g.moveTo(n*.24,n*.55);g.quadraticCurveTo(n*.55,n*.02,n*.94,n*.4);g.stroke();g.setLineDash([]);
    g.fillStyle='#ff5229';g.save();g.translate(n*.6,n*.235);g.rotate(-.45);g.beginPath();g.ellipse(0,0,52,17,0,0,7);g.fill();g.restore();
    g.strokeStyle='#1b1c1e';g.lineWidth=26;g.lineJoin='round';g.beginPath();g.moveTo(n*.14,n*.8);g.lineTo(n*.18,n*.68);g.lineTo(n*.2,n*.57);g.lineTo(n*.24,n*.68);g.lineTo(n*.27,n*.79);g.moveTo(n*.2,n*.57);g.lineTo(n*.205,n*.44);g.moveTo(n*.12,n*.52);g.lineTo(n*.205,n*.46);g.lineTo(n*.29,n*.4);g.stroke();g.fillStyle='#1b1c1e';g.beginPath();g.arc(n*.215,n*.375,30,0,7);g.fill();
    g.fillStyle='#ffffffb0';g.fillRect(n*.08,n*.92,n*.84,10);g.fillStyle='#fff';g.fillRect(n*.08,n*.92,n*.4,10);g.beginPath();g.arc(n*.48,n*.925,18,0,7);g.fill()});
  p.add(new THREE.Mesh(round(1.72,.84,.13,.07,.03),dark)); const s=new THREE.Mesh(new THREE.PlaneGeometry(1.64,.78),new THREE.MeshBasicMaterial({map:shot,toneMapped:false})); s.position.z=.07; p.add(s); p.position.y=.5; o.add(p);
  const j=new THREE.Mesh(new THREE.CylinderGeometry(.09,.12,.2,24),steel); j.position.y=-.08; o.add(j);
  for(let i=0;i<3;i++){const a=i*2.094+.5,l=new THREE.Mesh(new THREE.CylinderGeometry(.045,.03,1.05,16),dark);l.position.set(Math.sin(a)*.25,-.62,Math.cos(a)*.25);l.rotation.set(-Math.cos(a)*.42,0,Math.sin(a)*.42);o.add(l)}
  return o;
}
const soft=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(20,24,30,.34)');r.addColorStop(.5,'rgba(20,24,30,.12)');r.addColorStop(1,'rgba(20,24,30,0)');g.fillStyle=r;g.fillRect(0,0,128,128);return new THREE.CanvasTexture(c)})();
const dim=()=>{dark.color.set(night.matches?0x6b727b:0x24272c)}; dim(); night.addEventListener('change',dim); shut.push(()=>night.removeEventListener('change',dim)); // black rubber would vanish on a dark page
const shadow=()=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:soft,transparent:true,depthWrite:false,toneMapped:false}));m.renderOrder=-1;S.add(m);return m};

const make={disc,watch,tape,cone,phone}, wobble={disc:1,watch:1.5,tape:1.3,cone:1.7,phone:1.1};
const things=Object.keys(make).map((k,i)=>{const g=make[k](),hold=new THREE.Group();hold.rotation.order='ZXY';hold.add(g);S.add(hold);return {k,g,hold,sh:shadow(),i,x:0,y:0,s:.01,vx:0,vy:0,vs:0,r:[0,0,0],born:false,stops:[]}}), hero=things[0];
const ghosts=Array.from({length:22},()=>{const g=disc(48,true),h=new THREE.Group();h.rotation.order='ZXY';h.add(g);h.visible=false;S.add(h);return {h,g,x:0,y:0,s:0}});

let W=0,H=0;
function measure(){
  W=document.documentElement.clientWidth;H=innerHeight;R.setPixelRatio(Math.min(devicePixelRatio||1,W<700?2:1.75));R.setSize(W,H,false);cam.aspect=W/H;cam.position.z=H/100/2/Math.tan(rad(12));cam.updateProjectionMatrix();
  for(const o of things)o.stops=[...root.querySelectorAll(`[data-o=${o.k}]`)].map(e=>{const b=e.getBoundingClientRect(),y=b.top+scrollY;return e===field?{field:1,y:y+b.height/2,b:y+b.height,x0:b.left,k:b.width/MAXFT}:{x:b.left+b.width/2,y:y+b.height/2,s:Math.min(b.width,b.height*(o.k==='disc'?1.1:1)),r:e.dataset.r.split(',').map(v=>rad(+v))}});
}
const small=()=>W<700?34:clamp(W*.045,46,68);
function pose(st){ if(!st.field)return st; const [fx,fy]=at(path,clock); return {x:st.x0+fx*st.k,y:st.b-fy*st.k-small()*.12,s:small(),r:[rad(16),0,rad(28)]} }
function goal(o){
  const c=scrollY+H/2,s=o.stops; let i=0; while(i<s.length-1&&c>s[i+1].y)i++;
  const a=pose(s[i]); if(i===s.length-1||c<=s[i].y)return {...a,f:s[i].field?1:0};
  const b=pose(s[i+1]);
  if(s[i].field){ // it leaves with the field, then rolls in from the side for the last page
    const u=(c-(b.y-H*.8))/(H*.6); if(u<0)return {...a,f:1}; const t=ease(clamp(u,0,1)); return {...b,x:mix(W+b.s*.7,b.x,t),r:[b.r[0],0,b.r[2]-(1-t)*2.4],f:0,late:1};
  }
  const u=clamp((c-s[i].y)/((s[i+1].field?s[i+1].y:s[i+1].y-H*.42)-s[i].y),0,1),t=s[i+1].field?ease(clamp(u/.72,0,1)):ease(u);
  return {x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),s:mix(a.s,b.s,t),r:a.r.map((v,j)=>mix(v,b.r[j],t)),f:s[i+1].field?t:0};
}
let mx=0,my=0,tx=0,ty=0,spin=0,sv=.5,last=0,lean=0,oldY=scrollY,drag=null;
listen(window,'pointermove',e=>{if(e.pointerType==='mouse'){tx=e.clientX/W-.5;ty=e.clientY/H-.5}});
const grip=root.querySelector('.hero .disc');
grip.onpointerdown=e=>{drag=e.clientX;grip.setPointerCapture(e.pointerId)}; grip.onpointermove=e=>{if(drag!==null){sv+=(e.clientX-drag)*.035;drag=e.clientX}}; grip.onpointerup=grip.onpointercancel=()=>drag=null;

function frame(now){
  if(over)return; raf=requestAnimationFrame(frame); if(document.hidden)return; const dt=Math.min(.034,(now-last)/1000||.016),t=now/1000; last=now;
  if(flying){clock+=dt*1.15;if(clock>=path.t){clock=path.t;flying=false}}
  const live=flying?at(path,clock):null, want={far:live?live[0]:path.far,air:live?clock:path.t,top:path.top}; let moved=false;
  for(const k in want){const d=want[k]-shown[k];if(Math.abs(d)>.02){shown[k]+=still||live?d:d*Math.min(1,dt*13);moved=true}} if(moved)write();
  mx+=(tx-mx)*Math.min(1,dt*4);my+=(ty-my)*Math.min(1,dt*4);
  const sy=scrollY,v=clamp((sy-oldY)/Math.max(dt,.008)/1000,-3,3);oldY=sy;lean+=(v-lean)*Math.min(1,dt*6);
  sv=clamp(sv,-16,16);sv+=(((flying?14:.5)-sv))*Math.min(1,dt*(flying?6:.9));if(!still||drag!==null)spin+=sv*dt;
  const fr=field.getBoundingClientRect(),fm=((fr.top+fr.bottom)/2-H*.5)/H,away=ease(clamp(fm>0?1.35-fm/.62:1.3+fm/.36,0,1));
  for(const o of things){
    const g=goal(o),gy=g.y-sy; o.f=g.f; if(o.i)g.x+=(o.i===1||o.i===4?-1:1)*W*.75*away;
    if(!!g.late!==!!o.late){o.late=g.late;o.x=g.x;o.y=gy;o.s=g.s;o.vx=o.vy=o.vs=0}
    if(!o.born||still||g.f>.98){o.x=g.x;o.y=gy;o.s=o.born||still?g.s:g.s*.55;o.vx=o.vy=0;o.born=true}
    if(!still&&g.f<=.98){const n=2,h=dt/n,k=120-o.i*14,c=2*Math.sqrt(k)*.72;for(let j=0;j<n;j++){o.vx+=((g.x-o.x)*k-o.vx*c)*h;o.x+=o.vx*h;o.vy+=((gy-o.y)*k-o.vy*c)*h;o.y+=o.vy*h;o.vs+=((g.s-o.s)*90-o.vs*14)*h;o.s+=o.vs*h}}
    const a=1-g.f,id=still?0:a,w=wobble[o.k],near=(o.i+2)*9*a, bob=Math.sin(t*.9*w+o.i*1.9)*o.s*.03*id;
    o.hold.position.set((o.x-W/2-mx*near)/100,(H/2-o.y+bob+my*near)/100,o.i?.4*o.i%1:0); o.hold.scale.setScalar(Math.max(o.s,1)/200);
    o.hold.rotation.set(g.r[0]+(my*.5+lean*.12)*a,o.k==='disc'?spin:g.r[1]+mx*.7*a+Math.sin(t*.5*w+o.i)*.14*id,g.r[2]-mx*.16*a+Math.sin(t*.6+o.i*2)*.045*id);
    o.g.tick?.(t); const vis=o.y>-o.s&&o.y<H+o.s; o.hold.visible=vis; o.sh.visible=vis&&g.f<.6;
    const z=o.s/190,far=1+z/cam.position.z; o.sh.position.set((o.x-W/2-mx*near*.5)/100*far,(H/2-o.y-o.s*(o.k==='disc'?.46:.6))/100*far,-z); o.sh.scale.set(o.s*1.2/100,o.s*.2/100,1); o.sh.material.opacity=(1-g.f)*(1-bob/o.s*6);
  }
  const st=hero.stops[1],on=hero.f,step=path.t/(W<700?9:14);
  ghosts.forEach((q,i)=>{const ti=i*step,[fx,fy]=at(path,ti),show=ti<clock-step*.35&&ti<path.t-step*.4&&on>.9; const s=show?small()*(W<700?.62:.72):0; q.s+=(s-q.s)*(still?1:Math.min(1,dt*(show?16:11))); q.h.visible=q.s>.8&&on>.4; if(!q.h.visible)return;
    q.h.position.set((st.x0+fx*st.k-W/2)/100,(H/2-(st.b-fy*st.k-small()*.12-sy))/100,-.6);q.h.scale.setScalar(q.s/200);q.h.rotation.set(rad(16),i*.8+spin*.2,rad(28))});
  if(!seen&&on>.97){seen=true;if(!still){flying=true;clock=0}}
  R.render(S,cam);
}
const watcher=new ResizeObserver(measure); watcher.observe(root); listen(window,'resize',measure); document.fonts?.ready.then(()=>!over&&measure()); measure(); raf=requestAnimationFrame(frame);
shut.push(()=>{watcher.disconnect();S.traverse(o=>{o.geometry?.dispose?.();for(const m of [o.material].flat())if(m){m.map?.dispose();m.dispose()}});S.environment?.dispose();R.dispose();R.forceContextLoss()});
}
return ()=>{over=true;cancelAnimationFrame(raf);for(const f of shut)f()};
}
