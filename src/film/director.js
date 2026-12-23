// Plays the documentary: for any second of film time it sets the year, the light, the lens and the camera.
import {T,S,sat,mix,smooth,max,min,abs,PI} from '../engine/util.js'
import {look,blend,LOOK} from '../stage.js'
import {yearOf} from '../history.js'
import {drift,weight} from './path.js'
const HALF=18 // half the width of a full-frame negative, mm
export class Director{
 constructor(stage,script){
  Object.assign(this,{stage,script,engine:stage.engine,shots:script.shots,length:script.length});this.t=-1;this.shot=null;this.look={};this.a=new T.Vector3();this.b=new T.Vector3();this.f=new T.Vector3();this.q=new T.Quaternion()
  // Clocks for the world and the clouds run on from shot to shot, faster while years pass.
  let world=40,sky=0;for(const s of this.shots){s.world=s.world??world;s.sky=sky;const d=s.t[1]-s.t[0];world=s.world+d*(s.speed||1)+7;sky+=d*(s.clouds||s.speed||1)+60;s.look0=look({...script.base,...s.look});s.look1=s.to?look({...script.base,...s.look,...s.to}):s.look0}
 }
 at(t){const l=this.shots;let i=l.length-1;while(i>0&&t<l[i].t[0])i--;return l[i]}
 phase(s,t){const u=(t-s.t[0])/(s.t[1]-s.t[0]);return typeof s.p==='function'?s.p(sat(u),t,s.t[1]-s.t[0]):s.p}
 // Years that pass in nine tenths of a second, beat and rest taken together.
 pace(s,x){if(typeof s.p!=='function')return 0;const d=s.t[1]-s.t[0],a=max(0,x-.5),b=min(d,x+.5),y=x=>yearOf(this.phase(s,s.t[0]+x));return abs(y(b)-y(a))/(b-a)*.9}
 // Camera for time t: position, aim, millimetres. Moving mounts add their own weight, banking and small unrest.
 place(s,t,out={}){
  const d=s.t[1]-s.t[0],ease=s.ease||(s.ease=weight(...(s.soft||[0,0]))),row=(x)=>s.cam(ease(x/d),x,this),x=t-s.t[0]
  const v=row(x),P=this.a.set(v[0],v[1],v[2]),A=this.b.set(v[3],v[4],v[5]),mm=v[6]||35;out.mm=mm;out.near=s.near;out.at=[P.x,P.y,P.z];out.aim=[A.x,A.y,A.z]
  let roll=s.roll?s.roll(x/d):0;const g=s.grip||'drone'
  if(g==='drone'&&d>.8){ // bank into the turn like an aircraft
   const h=.35,c=min(d-h,max(h,x)),p0=[...row(c-h)],p2=[...row(c+h)],p1=row(c),k=1/(h*h),ax=(p0[0]+p2[0]-2*p1[0])*k,ay=(p0[1]+p2[1]-2*p1[1])*k,dx=A.x-P.x,dy=A.y-P.y,l=Math.hypot(dx,dy)||1
   roll+=max(-.14,min(.14,(ax*dy-ay*dx)/l/9.81*(s.lean??.55)))
  }
  const k=g==='hand'?.0022:g==='drone'?.0011:g==='crane'?.00045:0,len=Math.hypot(A.x-P.x,A.y-P.y,A.z-P.z)
  if(k){const w=s.unrest??1;out.aim[0]+=drift(t,1.3)*k*w*len;out.aim[1]+=drift(t,1.7)*k*w*len;out.aim[2]+=drift(t,2.1)*k*w*len;roll+=drift(t,.9)*k*.8*w;if(g!=='crane'){const m=g==='hand'?.012:.05;out.at[2]+=drift(t,.8)*m*w}}
  out.roll=roll;return out
 }
 lens(c){
  const cam=this.engine.camera;cam.up.set(0,1,0);cam.position.copy(S(...c.at));cam.lookAt(S(...c.aim));if(c.roll)cam.rotateZ(-c.roll)
  cam.fov=2*Math.atan(HALF/c.mm/max(.2,cam.aspect))*180/PI;cam.near=c.near||.4; // each shot says how close its lens may cut (half its clearance in tools/render/flight.mjs): the farther, the finer the depth at the hospital
  cam.far=16000;cam.updateProjectionMatrix();cam.updateMatrixWorld()
 }
 // Prepare everything for film time t. dt is the film time since the last picture, 0 after a jump.
 set(t,dt=0){
  t=min(this.length-.001,max(0,t));const s=this.at(t),e=this.engine,st=e.state,x=t-s.t[0],d=s.t[1]-s.t[0],u=sat(x/d),jump=!dt||abs(t-this.t-dt)>.25
  if(s!==this.shot||jump){
   if(s!==this.shot&&!jump&&s.dissolve)e.post.hold();else e.post.release()
   e.cut();this.shot?.leave?.(this.stage,this);this.shot=s;s.enter?.(this.stage,this)
  }
  this.t=t;const p=this.phase(s,t),L=blend(s.look0,s.look1,s.turn?s.turn(u):smooth(0,1,u),this.look);if(s.grade)s.grade(L,u,x,this)
  L.fade*=this.script.fade?this.script.fade(t):1
  const speed=s.speed||1,time=s.world+x*speed;this.stage.light(L,{time});st.clouds.time=s.sky+x*(s.clouds||speed)
  st.points.length=0;st.forge=st.key=null;const c=this.place(s,t,this.c||(this.c={}));this.lens(c)
  const len=Math.hypot(c.aim[0]-c.at[0],c.aim[1]-c.at[1],c.aim[2]-c.at[2]),F=s.focus?s.focus(u,x,this):len,N=s.stop?(typeof s.stop==='function'?s.stop(u):s.stop):8,f=c.mm/1000*1.35
  st.dof.focus=F;st.dof.amount=N>20?0:f*f/(N*max(.2,F-f)*.036/e.camera.aspect*1.35)
  st.shutter=L.shutter||.5;st.dissolve=s.dissolve&&!jump?1-smooth(0,s.dissolve,x):0
  const w=this.world||(this.world={});w.time=time;w.dt=dt*speed;w.real=dt;w.pace=this.pace(s,x);w.race=s.race?(typeof s.race==='function'?s.race(u):s.race):0;w.traffic=s.traffic??1;w.film=s.name;w.clear=0;w.cue=x*speed;w.people=s.people??(speed>2?.3:1) // while years pass nobody hurries along the footways like an ant
  w.tramHold=s.tram?{time:s.world+(s.tram.time-s.t[0])*speed,offset:s.tram.offset}:null
  this.stage.set(p,w);this.ghost?.set(0,0);s.fx?.(this.stage,u,x,this)
  return s
 }
 // The film is over or closed: nothing it added may stay in the world.
 rest(){Object.assign(this.stage.s,{pace:0,cue:undefined,people:1,film:null,tramHold:null});this.shot?.leave?.(this.stage,this);this.shot=null;this.ghost?.set(0,0);const st=this.engine.state;st.points.length=0;st.forge=st.key=null;st.dissolve=0;st.fade=1;st.dof.amount=0;this.engine.post.release()}
 frame(dt,o){this.engine.frame(dt||1/60,o)}
}
export {LOOK}
