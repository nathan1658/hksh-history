// The set: one engine, every part of the world, and the light for any hour of any year.
// The interactive view and the documentary both draw from it.
import {solar,compass,defaults} from './engine/engine.js'
import {T,S,rng,mix,smooth,max,breathe} from './engine/util.js'
import {Kit} from './engine/kit.js'
import {Rain} from './engine/fx.js'
import * as site from './campus/site.js'
import {loadCity} from './world/data.js'
import {buildGround} from './world/ground.js'
import {steps} from './film/path.js'
import {yearOf} from './history.js'

// Everything that decides how a moment looks, in plain numbers so that two moments can be blended.
// night, lamps, lit and sky (city light on air and clouds) follow the sun and the year unless a look sets them itself.
// adapt lets the eye get used to shade (0 for the film, whose exposures are set by hand), key is the brightness it aims at, most the stops it can open for a dark view.
// veil is the fine haze of a big city (its optical thickness): it scatters blue more than red, so the sky turns pale without turning grey.
// fall is how fast mist thins with height; below zero it thickens instead, a rain cloud on the hills that begins at fogBase.
// gap keeps cloud shadows away from the hospital: 1 waits for the sun like a film crew, 0 lets them pass.
export const LOOK={
 hour:8.6,day:150,haze:1.15,rayleigh:1,veil:0,moon:0,moonAz:2.2,moonEl:.7,stars:0,
 cover:.4,cloudBase:1.3,cloudThick:1.7,cloud:1,cirrus:.35,shade:.7,gap:1,cloudSpeed:1,
 fog:.00012,fall:.012,fogBase:0,air:.000045,ambient:.3,shaft:1,forward:.72,fogTint:[1,1,1],
 night:-1,lamps:-1,lit:-1,sky:-1,glow:.55,emit:1,wet:0,rain:0,puddles:0,wind:.35,flash:0,
 ev:0,meter:0,fade:1,ao:2.4,shutter:0,late:0,
 contrast:1.2,saturation:1.13,black:0,balance:.6,temperature:0,tint:0,lift:[0,0,0],gamma:[1,1,1],colour:[1,1,1],mono:0,
 bloom:.05,spread:.62,streak:0,halation:.1,vignette:.25,flare:.6,grain:.012,sharpen:.55,adapt:0,key:-3.3,most:1.35
}
export function blend(a,b,t,out={}){
 if(t<=0)return Object.assign(out,a);if(t>=1)return Object.assign(out,b)
 for(const k in LOOK){const u=a[k],v=b[k];out[k]=u===v?u:Array.isArray(u)?u.map((x,i)=>mix(x,v[i],t)):(k==='night'||k==='lamps'||k==='lit'||k==='sky')&&(u<0||v<0)?(t<.5?u:v):mix(u,v,t)}
 return out
}
export const look=o=>({...LOOK,...o})
// How dark it is for people: lamps come on a little after sunset and go off a little before sunrise.
export const darkness=sun=>1-smooth(-.13,.035,sun.y)

// How much light the town throws into the night sky, by phase.
const CITY=steps([[0,.1],[2,.18],[2.7,.26],[3.2,.5],[4,.85],[5,1]])
// Once a finished shape is on the graphics card, the copy in ordinary memory (some 300 MB in all) is let go. Shapes that change were already changed before they were sent.
function sent(){if(this.version===0)this.array=null}
// Sizes are measured first, for the simpler shadow shapes too: they can share the numbers that are about to go.
function letGo(scene,...more){for(const s of [scene,...more])s.traverse(o=>{const g=o.geometry;if(g&&!g.isInstancedBufferGeometry&&!g.boundingSphere&&g.attributes.position)g.computeBoundingSphere()})
 scene.traverse(o=>{const g=o.geometry;if(!g||g.isInstancedBufferGeometry)return;for(const a of [g.index,...Object.values(g.attributes)])if(a?.isBufferAttribute&&!a.isInstancedBufferAttribute&&a.usage===T.StaticDrawUsage)a.onUpload(sent)})}
export class Stage{
 // parts: [name, module, share of the loading bar, label]. A part that fails is reported and left out; the rest still opens.
 constructor(engine,parts,{detail=engine.tier.density||1,opts={},city}={}){
  Object.assign(this,{engine,list:parts,detail,opts,city});this.parts=[];this.by={};this.anchors={};this.failed=[];this.stats=[];this.extra={}
  this.s={p:0,year:1922,pace:0,rate:0,time:0,dt:0,real:0,night:0,wet:0,race:0,traffic:1,state:engine.state,camera:engine.camera}
  this.lampKey='';this.cloudTime=0;this.rush=0;this.now=look()
 }
 async build(progress=()=>{}){
  const {engine}=this,signs=engine.signs
  const city=this.city=await(this.city||loadCity(engine.base+'data/city.bin.gz')),ground=this.ground=buildGround(city);site.setHill(ground.height)
  const asked=this.asked={plants:[],people:[],cars:[]},put=list=>(kind,x,y,z,o={})=>{list.push({kind,x,y,z,...o})}
  const ctx=this.ctx={engine,T,S,Kit,site,city,ground,height:ground.height,detail:this.detail,rng,asked,signs,opts:this.opts,plant:put(asked.plants),person:put(asked.people),car:put(asked.cars)}
  // Feet, wheels and trunks stand on the finished floor of whichever part covers the spot; what is built later counts first.
  const floors=this.floors=[],own={...this.opts};ctx.opts=own;ctx.level=(x,y,p)=>this.level(x,y,p)
  own.level??=(x,y,p)=>this.level(x,y,p)??site.ground(x,y,p);own.turf??=(x,y,p)=>this.by.estate?.turf?.(x,y,p)??0;own.top??=(x,y,year)=>this.by.city?.top?.(x,y,year)??-99
  const total=this.list.reduce((a,p)=>a+p[2],0);let done=0;progress(0);await breathe()
  for(const [name,module,share,label] of this.list){
   progress(done/total,label);await breathe();const t=performance.now()
   try{const r=await module.build(ctx);this.parts.push(r);this.by[name]=r;this.anchors[name]=r.anchors||{};if(r.level)floors.unshift([name,r.level]);engine.scene.traverse(o=>{if(o.isMesh)o.userData.part??=name});this.stats.push([name,Math.round(performance.now()-t),r.tris||0])}
   catch(e){this.failed.push([name,e.message]);console.error('Part left out:',name,e.stack||e)}
   engine.r.getContext().flush() // hand the drawing of textures over now: too much waiting at once makes some devices drop work
   done+=share
  }
  await engine.patches.cut(new Set((this.by.city?.parts||[]).map(p=>p.m)))
  progress(1);letGo(engine.scene,engine.shadows.scene,engine.fx,engine.fall)
  this.rain=new Rain(engine,{count:Math.round(8000*mix(.5,1,this.detail))})
  return this
 }
 // One more part for the finished set, asked for later than the rest (campus/future.js). It is built out of sight, between the pictures, and seen from its own dates on.
 async extend(name,module){
  const r=await module.build({...this.ctx,stage:this,breathe}),{engine}=this;engine.scene.traverse(o=>{if(o.isMesh)o.userData.part??=name});letGo(engine.scene,engine.shadows.scene);await engine.warm()
  this.parts.push(r);this.by[name]=r;this.anchors[name]=r.anchors||{};this.lampKey='';return r
 }
 part(name){return this.by[name]||{}}
 anchor(part,name,fallback){return this.anchors[part]?.[name]||fallback}
 // Put the world at phase p. The camera has to be in place first: trees, traffic and people choose their detail by it.
 set(p,o){
  const s=this.s,{p:from,year,pace}=s,dt=o?.real??o?.dt??0;let moved=Math.abs(p-s.p)>1e-5||!this.placed;s.p=p;s.year=this.engine.year=yearOf(p);if(o)Object.assign(s,o)
  // rate: how much of the axis passes in a second. reach: how far p may move in one picture without being a jump, which has no rate; a paused picture keeps its own.
  const d=Math.abs(p-from),ride=this.placed&&dt>0&&dt<.3&&d<=(o?.reach??4*dt);s.real=dt;if(dt||d)s.rate=ride?d/dt:0
  // pace: the years that pass in about a second, negative back in time. The film names it; on the page it follows the time bar and dies away
  // when that rests. Below .8 it makes no difference: no house is built in less.
  if(o?.pace===undefined){const r=this.rush=ride?(this.rush+s.year-year)*Math.exp(-dt/.9):0;s.pace=Math.abs(r)<.8?0:r}else this.rush=0
  if(s.pace!==pace)moved=true;s.night=this.engine.state.night;s.wet=this.engine.state.wet
  for(const m of this.parts)m.update?.(s)
  if(moved){this.placed=true;this.engine.invalidate()}
  if(s.night>.01){const key=Math.round(p*250)+'/'+(s.race>0?Math.round(s.race*8):0);if(key!==this.lampKey){this.lampKey=key;this.streetlight(p)}}
 }
 streetlight(p){
  const list=[],race=this.s.race
  for(const m of this.parts)for(const l of m.lights||[])if((l.from===undefined||p>=l.from)&&(l.to===undefined||p<l.to)){const k=(l.power??1)*12*(l.race?race:1);if(k>0)list.push([l.at[0],-l.at[1],l.colour[0]*k,l.colour[1]*k,l.colour[2]*k,l.radius??9,l.at[2]])}
  this.engine.setLamps(list)
 }
 // Turn a look into sun, sky, air, lamps and film stock.
 light(l,{time=this.s.time,dt=0}={}){
  const s=this.engine.state,c=s.clouds,f=s.fog,g=s.look,sun=solar(l.hour,l.day),dark=l.night>=0?l.night:darkness(sun);this.now=l
  // What a look leaves open (-1) follows from the darkness; while one light passes into another it is mixed with what was there before.
  const own=(k,auto)=>{const e=l.ease,v=(e?e.to:l)[k];return e?mix(e.from[k],v>=0?v:auto,e.k):v>=0?v:auto}
  s.time=time;s.sun=sun;s.haze=l.haze;s.rayleigh=l.rayleigh;s.veil=l.veil;s.moon=compass(l.moonAz,l.moonEl);s.moonPower=l.moon;s.stars=l.stars*smooth(.3,1,dark);s.flash=l.flash
  this.cloudTime+=dt*l.cloudSpeed;c.time=this.cloudTime;c.cover=l.cover;c.base=l.cloudBase;c.thick=l.cloudThick;c.density=l.cloud;c.cirrus=l.cirrus;c.shadow=l.shade;c.gap=l.gap
  f.density=l.fog;f.falloff=l.fall;f.base=l.fogBase;f.air=l.air;f.ambient=l.ambient;f.sun=l.shaft;f.g=l.forward;f.tint=l.fogTint
  s.night=dark;s.city=own('sky',dark*CITY(this.s.p));s.lamps=own('lamps',smooth(.35,.8,dark));s.lit=own('lit',mix(.08,.6,smooth(.3,.9,dark)));s.glow=l.glow;s.emit=l.emit
  s.wet=l.wet;s.rain=l.rain;s.puddles=l.puddles;s.wind=l.wind;if(this.rain)this.rain.strength=l.rain
  s.gainEV=l.ev;s.exposureKey=l.meter;s.fade=l.fade;s.aoRadius=l.ao;s.shutter=l.shutter
  g.balance=l.balance;g.contrast=l.contrast;g.saturation=l.saturation;g.fade=l.black;g.temperature=l.temperature;g.tint=l.tint;g.lift=l.lift;g.gamma=l.gamma;g.colour=l.colour;g.mono=l.mono
  g.bloom=l.bloom;g.spread=l.spread;g.streak=l.streak;g.halation=l.halation;g.vignette=l.vignette;g.flare=l.flare;g.grain=l.grain;g.sharpen=l.sharpen;g.adapt=l.adapt;g.key=l.key;g.most=l.most
 }
 // Height of the finished floor, undefined where no part has one of its own
 level(x,y,p){const lot=site.inside(site.lotAt(p),x,y),strip=lot&&!site.inside(site.LOT,x,y);for(const [name,f] of this.floors){if(name==='estate'?!lot:strip)continue;const z=f(x,y,p);if(z!==undefined&&z!==null)return z}}
 // Roofs of the town, -99 where none stands
 top(x,y,p){return this.by.city?.top?.(x,y,yearOf(p))??-99}
 // Whether somebody on foot can stand there: no house of the town, no building of the hospital, no bush and no trunk
 passable(x,y,p){return this.top(x,y,p)-this.ground.height(x,y)<2.5&&!site.walled(x,y,p)&&!this.by.neighbours?.blocks?.(x,y,p)&&!this.by.vegetation?.blocks?.(x,y,p)}
 // The same with the hospital's own buildings, for whoever flies among them
 solid(x,y,p){return max(this.roof(x,y,p),site.mass(x,y,p))}
 // Highest thing under a point, so that no camera ends up inside a wall
 roof(x,y,p){return max(this.level(x,y,p)??(site.inside(site.lotAt(p),x,y)?site.ground(x,y,p):this.ground.height(x,y)),this.top(x,y,p))}
}
export {defaults}
