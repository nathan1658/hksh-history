// The live view on the page: opens the set once, keeps the picture moving, and answers the page's questions about it.
import {Engine,TIERS} from './engine/engine.js'
import {T,S,mix,smooth,smoother,min,max,PI} from './engine/util.js'
import {Governor,measure,pick} from './engine/governor.js'
import {Stage,look,blend} from './stage.js'
import {Rig} from './rig.js'
import {loadCity} from './world/data.js'
import {PARTS} from './parts.js'
// The five kinds of light on the page's switch. Shadows in daylight stay cool, as the open sky leaves them.
const FRESH={halation:.03,lift:[-.006,.006,.03],gamma:[1.035,1,.955],key:-2.7}
export const LIGHTS={
 dawn:['清晨',look({hour:6.75,day:172,cover:.34,cirrus:.7,haze:1.45,fog:.0009,fall:.03,shaft:1.25,temperature:.12,contrast:1.2,saturation:1,ev:.5,wind:.2,adapt:.8,late:1,...FRESH})],
 day:['日間',look({hour:9.4,day:150,cover:.42,haze:1.15,veil:.145,fog:.00007,fall:.02,air:.0001,fogTint:[.6,.94,1.38],adapt:.8,halation:.03,key:-2,ev:.3,contrast:1.27,saturation:.97,lift:[-.001,.001,.010],gamma:[1.004,1,.988],colour:[1.07,1.075,1.092]})], // white walls are white in the sun, the sky is pale blue and the hills fade into blue, as in the hospital's own colour photographs of 2008 and 2012
 dusk:['黃昏',look({hour:18.55,day:172,cover:.42,cirrus:.95,haze:1.35,fog:.0002,fall:.02,shaft:1,temperature:.13,ev:.5,streak:.03,adapt:1.6,key:-3.05,most:2.05,contrast:1.35,saturation:1.02,lit:.7,lamps:1,lift:[-.004,.002,.018]})],
 night:['入夜',look({hour:20,day:300,cover:.36,cirrus:.4,haze:1.6,fog:.0005,fall:.02,moon:.8,moonAz:.1,moonEl:.6,sky:.4,glow:1.3,stars:.4,ev:-.3,bloom:.07,streak:.04,wind:.2,adapt:.8,key:-3.7})],
 rain:['雨天',look({hour:10.6,day:166,cover:1,shade:1,cloudBase:.75,cloudThick:2.3,cirrus:0,haze:2.7,fog:.00026,fogBase:45,fall:-.022,air:.0002,ambient:.8,shaft:0,wet:1,rain:.8,puddles:.8,wind:1,saturation:1.1,temperature:-.5,ev:.05,contrast:1.48,lit:.7,lamps:.7,adapt:1.6,key:-2.45,most:2.3,colour:[.965,1,1.05],lift:[-.004,.002,.014]})]
}
// As the town across the racecourse grows taller the morning begins later, so that the sun still reaches the hospital.
export const lightAt=(l,p,out={})=>{Object.assign(out,l);out.ease=l.ease;out.hour+=l.late*(.55*smooth(3.1,4,p)+.35*smooth(5,6.5,p));return out}
// On the page 1922 begins when the nursing home has put up its own name; the change of signboards belongs to the film.
const since=p=>max(p,.05)
export class View{
 constructor(canvas,changed){this.canvas=canvas;this.changed=changed;this.governor=new Governor({floor:.6,goal:1/40});this.light='dawn';this.from=this.to=LIGHTS.dawn[1];this.now={...this.to};this.k=1;this.race=0;this.listeners=new Set();this.camera=new T.PerspectiveCamera()
  // A phone may take the graphics card away. Everything on it is gone then, so the page has to start again.
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(this.live){this.live=false;(this.ready=Promise.reject(Error('the graphics card is gone'))).catch(()=>{});this.onlost?.()}})}
 // Opens the set once; whoever asks later hears the same progress.
 load(progress){
  if(progress){this.listeners.add(progress);if(this.told)progress(...this.told)}
  return this.ready||(this.ready=this.open((v,name)=>{this.told=[v,name||this.told?.[1]||''];for(const f of this.listeners)f(...this.told)}).finally(()=>this.listeners.clear()))
 }
 async open(tell){
  tell(0,'準備光線與物料');const q=new URLSearchParams(location.search).get('tier'),ms=measure(),phone=matchMedia('(pointer:coarse)').matches&&min(screen.width,screen.height)<820,tier=q||pick(ms,{mobile:phone,memory:navigator.deviceMemory||8})
  if(!TIERS[tier])throw Error('WebGL 2 unavailable');this.level=tier;this.speed=ms
  // The town is asked for together with the first files of the engine. The photographs of the surfaces go on arriving while the set is built.
  const city=loadCity('data/city.bin.gz');city.catch(()=>{})
  const e=this.engine=new Engine(this.canvas,{tier:phone?{...TIERS[tier],tex:512}:tier});await e.load(v=>tell(v*.1));e.resize(this.canvas.clientWidth||800,this.canvas.clientHeight||500,this.ratio())
  const s=this.stage=new Stage(e,PARTS,{city});await s.build((v,name)=>tell(.1+v*.78,name));await e.painted;this.rig=new Rig(this.canvas,s,this.changed);this.rig.aspect=e.camera.aspect;this.rig.move(0,null,{cut:true})
  tell(.88,'調校光線');s.light(this.now,{time:0});await e.warm(v=>tell(.88+v*.12));e.signs.close()
  if(e.r.getContext()?.isContextLost())throw Error('the graphics card gave up while the set was built')
  tell(1);this.live=true;return s
 }
 // The years after 2022, for whoever asks: made between two pictures, never while the film or a comparison has the set. One that fails may be asked for again.
 extend(module){return this.more||=(async()=>{while(this.busy||this.away)await new Promise(k=>setTimeout(k,200));return this.stage.extend('future',module)})().catch(e=>{this.more=null;throw e})}
 ratio(){return min(2,devicePixelRatio||1)}
 resize(w=this.canvas.clientWidth,h=this.canvas.clientHeight){if(!this.live||this.away||this.busy||!w||!h)return;this.engine.resize(w,h,this.ratio());
  // Only a window of another shape needs another place to stand; a mere change of fineness must not jolt the camera.
  // A standard view that is still on its way there goes on to the new place.
  const r=this.rig,shape=w/h,turned=Math.abs(shape-r.aspect)>.002,old=turned&&r.standard();r.aspect=shape;if(turned)r.free?r.refit(old):r.move(r.mode,null,{cut:r.k>=1})}
 // Change the light by letting the hours run, always forward unless that would take most of a day.
 setLight(name,{cut=false}={}){
  if(!LIGHTS[name])return;this.light=name;this.from={...this.now};this.to={...LIGHTS[name][1]};let d=this.to.hour-(this.from.hour%24);if(d<0&&d<-10||d<0&&d+24<14)d+=24
  this.from.hour%=24;this.to.hour=this.from.hour+d;this.k=cut||!this.engine?1:0;this.time=1.6+min(2.4,Math.abs(d)*.2);if(this.engine){const s=this.engine.state;this.was={sky:s.city,lamps:s.lamps,lit:s.lit}}if(this.k===1){this.now={...this.to};this.engine?.invalidate(true)}this.changed() // light that jumps has to be renewed everywhere at once
 }
 // One picture for the page. Returns true while something other than the street is still moving.
 // The street may stand still; the camera, the light and the eye go on at their own pace all the same.
 render(p,time,dt,{still=false,street=true,reach}={}){
  const e=this.engine,s=this.stage,r=this.rig,flow=street?dt:0;let moving=r.update(p,dt,e.camera)
  if(r.cut){r.cut=false;e.cut()}
  if(this.k<1){this.k=min(1,this.k+max(dt,.001)/this.time);const t=smoother(0,1,this.k);blend(this.from,this.to,t,this.now);const a=this.from,b=this.to;if(b.hour-a.hour>5&&a.rain===0&&b.rain===0)this.now.hour=mix(a.hour,b.hour,smooth(0,1,this.k));this.now.night=-1;this.now.ease=this.k<1?{from:this.was,to:b,k:t}:null;moving=true}
  s.light(lightAt(this.now,p,this.lit||={}),{time,dt:flow});e.state.dof.amount=0;e.state.points.length=0;e.state.dissolve=0
  s.set(since(p),{time,dt:flow,real:dt,reach,race:this.now.hour>18.6||this.now.hour<5?1:0,traffic:1,film:null,tramHold:null,clear:r.lock?7:r.now[5]<1?1.5:0});moving||=s.s.pace!==0;e.frame(max(dt,1/240),{still:still&&!moving});return moving
 }
 // Where a site point falls on the page: [x px, y px, depth -1 to 1].
 project([x,y,z]){const v=S(x,y,z).project(this.engine.camera);return [(v.x*.5+.5)*this.canvas.clientWidth,(.5-v.y*.5)*this.canvas.clientHeight,v.z]}
 heading(){return this.rig.heading()}
 smoothMode(on){const g=this.governor;g.auto=true;g.floor=on?.5:.6;g.goal=on?1/55:1/40;g.start(on?.75:1);this.engine.scale=g.scale;this.resize()}
 apply(scale){this.engine.scale=scale;this.resize()}
 // Develop finished stills at phase p from one viewpoint and hand them to 2D canvases (for comparisons and saved pictures).
 // A weak machine gets them a little smaller: they fill the same frame, only less finely.
 async develop(shots,{frames=this.engine.tier.name==='low'?12:26,width,height,light=this.now,alive=()=>true}={}){
  const e=this.engine,s=this.stage,cam=e.camera,keep=[this.rig.off,e.scale,e.tier.pixels],k=min(1,Math.sqrt(e.tier.pixels*1.6/(width*height)));width=Math.round(width*k);height=Math.round(height*k)
  this.busy=true;this.rig.off=true;e.scale=1;e.tier.pixels=max(e.tier.pixels,width*height);e.resize(width,height,1);e.cut()
  try{for(const {p,pose,canvas,cut} of shots){
   const r=Object.create(this.rig);r.now=pose.slice();r.goal=pose.slice();r.k=1;r.free=true;r.lock=0;r.aspect=width/height;r.update(p,0,cam);s.light(lightAt(light,p),{time:12});e.state.dof.amount=0;s.set(since(p),{time:12,dt:0,race:0,traffic:1,film:null,tramHold:null,clear:pose[5]<1?1.5:0});e.invalidate(true);if(cut!==false)e.cut()
   for(let i=0;i<frames;i++){if(!alive())return false;e.frame(1/60,{still:i>1});if(i%3===2)await new Promise(k=>requestAnimationFrame(k))}
   canvas.width=width;canvas.height=height;e.frame(1/60,{still:true});canvas.getContext('2d').drawImage(e.r.domElement,0,0,width,height)
  }return true}finally{this.busy=false;[this.rig.off,e.scale,e.tier.pixels]=keep;if(this.away)this.rig.off=true;this.resize();e.cut();e.invalidate(true);this.changed()} // the film may have been opened meanwhile
 }
}
export {PI}
