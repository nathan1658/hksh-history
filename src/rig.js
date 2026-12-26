// The visitor's camera: orbiting a point, or standing in the street and looking round. Angles in degrees.
// Whoever walks or flies steers with the keys: those moves are worked out in steer().
// bearing is where the camera stands as seen from its target: 270 = over the racecourse, 0 = temple side, 90 = up the hill.
import {S,sat,mix,smoother,damp,max,min,abs,sin,cos,exp,hypot,PI} from './engine/util.js'
import {steps} from './film/path.js'
const R=PI/180,EYES=1.66,wrap=a=>((a%360)+540)%360-180
// Standard views follow the buildings as they grow. [target x,y,z, bearing, elevation, distance, vertical field of view]
const WIDE=steps([[0,[-1,-22,12.5,300,13,78,34]],[1,[-2,-21,12.5,298,14,84,34]],[2,[2,-19,14,248,14,104,34]],[3,[26,-22,17,288,12,136,34]],[3.6,[8,-16,24,292,14,170,34]],[4,[2,-14,36,294,9,215,34]],[5,[0,-12,36,296,11,230,34]],[6,[-6,-12,66,300,6,330,32]],[8,[-6,-12,68,300,6,345,32]]])
const ABOVE=steps([[0,[-2,-14,8,292,56,120,36]],[2,[8,-10,10,290,56,140,36]],[4,[6,-6,20,290,54,200,36]],[6,[-2,-2,44,290,50,300,36]],[7,[-2,-2,49,290,50,325,36]],[8,[-2,-2,49,290,50,330,36]]])
// After 2022 these two turn, on the way to the first stop, to the side of the campus where something changes: [all round, from above]
const AHEAD=[[16,-14,46,297,12,268,34],[10,-8,40,290,50,285,36]]
const NEAR=[[-2,-20,14,312,10,34,38],[-26,-6,13,300,18,44,38],[8,-20,15,238,10,58,38],[46,-34,20,284,8,62,38],[-10,-20,40,302,7,118,36],[-40,14,36,140,24,72,44],[-24,-12,108,304,8,130,36],[-20,-14,78,306,3,170,36],[24,-16,24,262,30,120,38]]
// In the street everyone stands where the hospital of that year can be seen: before the gate, at the corner of the racecourse, on the pavement opposite. [x,y, bearing, elevation, vertical field of view]
const EYE=[[33.2,-61.2,293,-10,62],[40.6,-69.2,315,-11,62],[8,-82,258,-12,62],[10,-81.5,246,-12,62],[44,-71,305,-17,62],[44,-71,305,-17,62],[44,-71,305,-18,64],[44,-71,306,-21,66],[44,-71,306,-21,66]]
export class Rig{
 constructor(canvas,stage,changed){
  Object.assign(this,{canvas,stage,changed});this.mode=0;this.p=0;this.free=false;this.now=WIDE(0).slice();this.goal=this.now.slice();this.from=null;this.k=1;this.speed=1;this.shake=0;this.pilot=null;this.keys=new Set();this.vel=[0,0,0];this.fall=0;this.bind()
 }
 // A narrow window has to stand farther back. In the street nobody can, so there the lens is wider.
 standard(mode=this.mode,p=this.p){
  const a=this.aspect||1.6,k=max(1,.95/a);if(mode===3){const [x,y,b,e,f]=EYE[min(8,Math.round(p))];return [x,y,this.stage.ground.height(x,y)+EYES,b,e,0,k>1?min(84,2*Math.atan(Math.tan(f/2*R)*k)/R):f]}
  const v=(mode===2?ABOVE(p):mode===1?p>8&&this.stage.part('future').near?.(p)||NEAR[min(8,Math.round(p))]:WIDE(p)).slice(),t=p>8?sat((p-8)/.18):0;if(t&&mode!==1)AHEAD[mode&&1].forEach((q,i)=>{v[i]=mix(v[i],q,t)})
  v[5]*=mode===2||mode===1?k:max(1,(t?mix(.62,.86,t):p>5.2?.62:1.15)/a);return v
 }
 // A view somebody has chosen changes with the shape of the window as the standard one of its kind does (old: that one before), so it comes back with the window.
 refit(old){
  const g=this.standard();for(const v of new Set([this.now,this.goal,...this.k<1?[this.from,this.to]:[]]))if(v[5]<1)v[6]*=g[6]/old[6];else if(old[5]>1)v[5]*=g[5]/old[5]
  this.jumped=true
 }
 // Fly to a view. Without a view: the standard one for the mode, which then follows the time bar.
 move(mode,view=null,{time=1.7,cut=false}={}){
  this.pilot=null;this.mode=mode;this.free=!!view;const to=(view||this.standard(mode)).slice();if(to[2]===null)to[2]=this.stage.ground.height(to[0],to[1])+2.5 // the height of a panorama car
  to[3]=this.now[3]+wrap(to[3]-this.now[3])
  if(cut){this.now=to.slice();this.goal=to;this.from=null;this.k=1;this.jumped=true}else{this.from=this.now.slice();this.to=to;this.k=0;this.speed=1/time;this.goal=to.slice()}this.changed()
 }
 // Take the controls: 'fly' from wherever the camera is, 'walk' on the ground below it, or before the hospital if nobody can stand there.
 take(kind,o){
  const n=this.now,q=place(n),[x,y]=q,s=this.stage,walk=kind==='walk',near=walk&&n[5]<1&&max(abs(x),abs(y))<560&&s.passable(x,y,this.p)
  if(!walk)this.move(4,[...q,n[3],n[4],0,n[6]],{cut:true});else this.move(5,near?[x,y,s.roof(x,y,this.p)+EYES,n[3],n[4],0,n[6]]:this.standard(3),o)
  this.jumped=!!o?.cut;this.pilot=kind;this.free=true;this.goal[6]=(this.to||this.goal)[6]=62;this.vel=[0,0,0];this.fall=0;this.keys.clear()
 }
 // The mouse turns the head while it belongs to the picture.
 look(dx,dy){const g=this.goal;g[3]-=dx*.11;g[4]=min(86,max(-86,g[4]+dy*.11));this.changed()}
 dolly(f){const g=this.goal;if(this.pilot)return;this.free=true;if(g[5]<1){this.walk(-20*Math.log(f));return}g[5]=min(1400,max(5,g[5]*f));this.changed()}
 // In the street: on along the line of sight, up to the first wall or bush, however thin. A step climbs no more than a stair would.
 walk(m){
  const g=this.goal,s=this.stage,a=(g[3]+180)*R;this.free=true
  const open=l=>{const n=Math.ceil(abs(l)/.4);let inside=!s.passable(g[0],g[1],this.p);for(let i=1;i<=n;i++)if(s.passable(g[0]+cos(a)*l*i/n,g[1]+sin(a)*l*i/n,this.p))inside=false;else if(!inside)return false;return true} // whoever stands in a building that has risen since may walk out of it
  for(const k of [1,.5,.25]){const x=g[0]+cos(a)*m*k,y=g[1]+sin(a)*m*k,z=s.roof(x,y,this.p)+EYES;if(abs(x)<560&&abs(y)<560&&abs(z-g[2])<1.2+.4*abs(m)*k&&open(m*k)){g[0]=x;g[1]=y;g[2]=z;break}}
  this.changed()
 }
 // One moment of walking or flying. Walls are slid along, a foot climbs no more than a stair, and roofs carry whoever comes down on them.
 steer(p,dt){
  const n=this.now,g=this.goal,s=this.stage,v=this.vel,K=this.keys,fly=this.pilot==='fly',on=(...k)=>k.some(c=>K.has(c))?1:0,was=n.slice()
  for(const i of [3,4,6])n[i]=damp(n[i],g[i],i===6?5:26,dt)
  const a=(n[3]+180)*R,f=on('KeyW')-on('KeyS'),r=on('KeyD')-on('KeyA'),h=on('Space')-on('ControlLeft','ControlRight','KeyC'),fast=on('ShiftLeft','ShiftRight'),go=(fly?fast?64:17:fast?6.2:2.3)/max(1,hypot(f,r)),ease=fly?5:11
  v[0]=damp(v[0],(cos(a)*f+sin(a)*r)*go,ease,dt);v[1]=damp(v[1],(sin(a)*f-cos(a)*r)*go,ease,dt);v[2]=fly?damp(v[2],h*(fast?40:11),ease,dt):0
  const far=fly?900:560,open=(x,y)=>abs(x)<far&&abs(y)<far&&(fly?s.solid(x,y,p)+.5<n[2]:s.passable(x,y,p)&&s.roof(x,y,p)+EYES-n[2]<.55),stuck=!open(n[0],n[1]) // whoever is caught by a building that has just risen may leave it
  for(let m=Math.ceil(hypot(v[0],v[1])*dt/.3),i=0;i<m;i++){const dx=v[0]*dt/m,dy=v[1]*dt/m;for(const [x,y] of [[dx,dy],[dx,0],[0,dy]])if(open(n[0]+x,n[1]+y)||stuck&&abs(n[0]+x)<far&&abs(n[1]+y)<far){n[0]+=x;n[1]+=y;break}}
  if(fly)n[2]=min(620,max((stuck?s.roof(n[0],n[1],p):s.solid(n[0],n[1],p))+.6,n[2]+v[2]*dt))
  else{const z=s.roof(n[0],n[1],p)+EYES;if(h>0&&!this.fall&&n[2]-z<.05)this.fall=3.4
   if(this.fall||n[2]-z>.6){this.fall-=9.8*dt;n[2]+=this.fall*dt;if(n[2]<=z){n[2]=z;this.fall=0}}else n[2]=damp(n[2],z,13,dt)}
  for(const i of [0,1,2,5])g[i]=n[i]
  const moving=n.some((q,i)=>abs(q-was[i])>.0008);if(moving)this.changed();return moving
 }
 turn(dx,dy){
  const g=this.goal,eye=g[5]<1;this.free=true;this.from=null;this.k=1;const v=eye?g[6]/(this.canvas.clientHeight||600):.24
  g[3]+=eye?dx*v:-dx*v;g[4]=min(eye?70:86,max(eye?-70:-8,g[4]+(eye?-dy:dy)*v));this.changed()
 }
 slide(dx,dy){const g=this.goal;if(g[5]<1)return;this.free=true;this.from=null;this.k=1;const k=g[5]*2*Math.tan(g[6]/2*R)/(this.canvas.clientHeight||600),a=g[3]*R;g[0]+=(sin(a)*dx+cos(a)*-dy*.9)*k;g[1]+=(-cos(a)*dx+sin(a)*-dy*.9)*k;g[0]=max(-900,min(900,g[0]));g[1]=max(-900,min(900,g[1]));this.changed()}
 bind(){
  const c=this.canvas,f=new Map();let span=0,mid=null
  c.addEventListener('contextmenu',e=>e.preventDefault())
  c.addEventListener('pointerdown',e=>{if(this.off)return;f.set(e.pointerId,[e.clientX,e.clientY]);try{c.setPointerCapture(e.pointerId)}catch{}c.classList.add('dragging');span=0;mid=null})
  c.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&!e.buttons&&f.size)up(e); // let go outside the picture
   const q=f.get(e.pointerId);if(!q||this.off)return;const dx=e.clientX-q[0],dy=e.clientY-q[1];q[0]=e.clientX;q[1]=e.clientY
   if(f.size>1){const [a,b]=[...f.values()],d=hypot(a[0]-b[0],a[1]-b[1]),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];if(span)this.dolly(span/max(d,20));if(mid)this.slide(m[0]-mid[0],m[1]-mid[1]);span=d;mid=m}
   else if(e.shiftKey||e.buttons===2||e.buttons===4)this.slide(dx,dy);else this.turn(dx,dy)})
  const up=e=>{f.delete(e.pointerId);span=0;mid=null;if(!f.size)c.classList.remove('dragging')};c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up)
  c.addEventListener('wheel',e=>{if(this.off)return;e.preventDefault();if(this.pilot)return;const k=e.deltaMode===1?30:1;if(this.goal[5]<1)this.walk(-e.deltaY*k*.025);else this.dolly(exp(max(-120,min(120,e.deltaY*k))*.0016))},{passive:false})
 }
 // Advance the camera; true while it is still moving.
 update(p,dt,camera){
  if(p!==this.p){this.p=p;if(!this.free&&(this.mode===0||this.mode===2)){const g=this.standard();g[3]=this.now[3]+wrap(g[3]-this.now[3]);if(this.k<1){this.to=g.slice();this.goal=g.slice()}else{this.goal=g.slice();if(dt>.0)for(let i=0;i<7;i++)this.now[i]=mix(this.now[i],g[i],.5)}}}
  const n=this.now,g=this.goal;let moving=false
  if(this.k<1){
   this.k=min(1,this.k+dt*this.speed);const t=smoother(0,1,this.k),a=this.from,b=this.to
   if(a[5]>4&&b[5]>4){for(let i=0;i<7;i++)n[i]=mix(a[i],b[i],t);n[5]=exp(mix(Math.log(a[5]),Math.log(b[5]),t))*(1+.12*sin(PI*t));n[4]=mix(a[4],b[4],t)+5*sin(PI*t)}
   else{const A=place(a),B=place(b),h=.22*hypot(A[0]-B[0],A[1]-B[1]);for(let i=0;i<3;i++)n[i]=mix(A[i],B[i],t);n[2]+=h*sin(PI*t);n[3]=mix(a[3],b[3],t);n[4]=mix(a[4],b[4],t)+(a[5]>4?12*sin(PI*t):0);n[5]=0;n[6]=mix(a[6],b[6],t);if(this.k>=1)for(let i=0;i<7;i++)n[i]=b[i]}
   moving=true;if(this.k>=1)this.goal=b.slice()
  }else if(this.pilot)moving=dt>0&&this.steer(p,dt)
  else for(let i=0;i<7;i++){const d=abs(g[i]-n[i]);if(d>(i===5?.004:.0025)){n[i]=damp(n[i],g[i],i===5?9:12,max(dt,.001));moving=true}else n[i]=g[i]}
  const q=place(n);if(n[5]>1){const f=this.stage.roof(q[0],q[1],p)+1.6;if(q[2]<f)q[2]=f}
  camera.up.set(0,1,0);camera.position.copy(S(q[0],q[1],q[2]));const e=n[4]*R,a=(n[3]+180)*R
  if(n[5]>1)camera.lookAt(S(n[0],n[1],n[2]));else camera.lookAt(S(q[0]+cos(a)*cos(e),q[1]+sin(a)*cos(e),q[2]-sin(e)))
  const wide=this.lock?this.lock/(this.aspect||1.6):0;camera.fov=wide?2*Math.atan(wide)/R:n[6];camera.near=min(2,max(.15,n[5]*.004));camera.far=16000;camera.updateProjectionMatrix();camera.updateMatrixWorld()
  if(this.jumped){this.jumped=false;this.cut=true}
  return moving
 }
 // Compass bearing the camera looks along, for the page's north arrow, in radians.
 heading(){return (360+131.4-this.now[3])*R}
}
const place=v=>{const e=v[4]*R,a=v[3]*R;return [v[0]+v[5]*cos(a)*cos(e),v[1]+v[5]*sin(a)*cos(e),v[2]+v[5]*sin(e)]}
export {sat}
