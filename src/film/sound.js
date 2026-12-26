// Score, ambience and a few single sounds, kept in step with the film clock.
import {steps} from './path.js'
const EXT=()=>{const a=document.createElement('audio');return a.canPlayType('audio/webm; codecs="opus"')?'.webm':'.m4a'}
// How loud each bed of ambience is through the film.
const BEDS={
 dawn:[[0,0],[3,.85],[17,.7],[24,.6],[44,.5],[51.4,.12],[52,0],[65.5,0],[69,.6],[72,.18],[75,0],[91,0],[95,.35],[100,0]],
 rain:[[51.8,0],[52.4,.95],[63.8,1],[64.1,0]],
 street:[[115.6,0],[117,.5],[143,.45],[146,.6],[158,.4],[172,.45],[184,.12],[224,.1],[226,.5],[250,.32],[262,.12],[272,0]],
 site:[[72,0],[74.5,.36],[91,.32],[93.5,0],[124,0],[126,.3],[135,.22],[137,0],[152,.1],[154,.42],[167,.4],[169,0],[173,.2],[183,.16],[185.5,.42],[203,.5],[206,.3],[219,0]],
 night:[[99,0],[102,.34],[114,.2],[116,0],[184,.3],[192,0],[224,.22],[238,.55],[262,.6],[273,.3],[279,0]]
}
// The two rushes of air swell for 1.65 seconds, so they start early and break on the cut.
const HITS=[[55,'sfx_thunder1',.9],[60,'sfx_thunder2',1],[93,'shutter',.42],[117.6,'sfx_tram_bell',.42],[142.35,'sfx_whoosh_low',1.5],[190.35,'sfx_whoosh_low',1.6],[204,'sfx_impact_soft',.85],[226.2,'sfx_tram_bell',.28]]
// The shutter of a plate camera: the blades open, the spring runs for a fifth of a second, the blades close. Too small a sound for a file of its own.
function shutter(c){
 const r=c.sampleRate,n=Math.ceil(r*.45),b=c.createBuffer(1,n,r),d=b.getChannelData(0),TAU=2*Math.PI;let s=7;const noise=()=>(s=s*16807%2147483647)/1073741823.5-1
 for(let i=0;i<.2*r;i++)d[i]=noise()*.02*(.6+.4*Math.sin(TAU*46*i/r))
 for(const [at,k,...tones] of [[0,.7,1900,3150,4700],[.2,1,1650,2800,5200],[.228,.3,2300,3900,6100]])for(let i=0,a=Math.round(at*r);i<.12*r;i++){const x=i/r;d[a+i]+=k*(.4*noise()*Math.exp(-x*420)+.2*Math.sin(TAU*170*x)*Math.exp(-x*55)+tones.reduce((v,f,j)=>v+.2/(j+1)*Math.sin(TAU*f*x)*Math.exp(-x*(150+j*90)),0))}
 return b
}
export class Sound{
 constructor(base='audio/'){
  this.base=base;this.on=true;this.level=.78; // the loudest moments of score and storm together stay below full scale
  this.playing=false;this.ready=false;this.failed=false;this.t=0;this.mark=0;this.tries=0;this.length=280
  this.beds=Object.fromEntries(Object.entries(BEDS).map(([k,v])=>[k,{f:steps(v,false),node:null,gain:null}]));this.shots={}
 }
 // Has to be called from a click or key press; browsers keep sound locked until then.
 open(){
  this.wanted=true;if(this.ctx)return this.ctx.resume().catch(()=>{})
  const C=window.AudioContext||window.webkitAudioContext;if(!C){this.failed=true;return}
  const c=this.ctx=new C(),x=EXT();this.master=c.createGain();this.master.gain.value=this.on?this.level:0;this.master.connect(c.destination)
  // Opened and closed in quick succession while the page is busy, Chrome loses the last suspend: its sound says it runs, though its clock stands.
  c.onstatechange=()=>{if(c.state==='running'&&!this.wanted)c.suspend().catch(()=>{})}
  const s=this.score=new Audio(this.base+'score'+x);s.preload='auto';s.onwaiting=()=>{this.ready=false}
  // Enough of the score has arrived to start with it, or it never will.
  this.loaded=new Promise(k=>{s.oncanplaythrough=k;s.onerror=()=>{this.failed=true;k()}})
  // After a gap in the connection the picture is ahead: the score skips to it, so that the film never jumps back.
  s.onplaying=()=>{const lag=this.t+(performance.now()-this.mark)/1000-s.currentTime;this.ready=true;if(this.playing&&lag>.5&&lag<30)s.currentTime=Math.min(this.length-.05,s.currentTime+lag);else this.sync()}
  // A media key or a call on the phone stops and starts the score behind our back; the picture goes with it.
  s.onpause=()=>{if(this.playing&&s.paused&&!s.ended)this.onstop?.()};s.onplay=()=>{if(!this.playing&&!s.paused)this.onstart?.()}
  if(navigator.mediaSession&&window.MediaMetadata)navigator.mediaSession.metadata=new MediaMetadata({title:'山村道二號',artist:'養和醫院建築史'})
  s.play().catch(()=>{});s.pause() // started once inside the click, or Safari would keep it locked by the time the set is built
  const m=c.createMediaElementSource(s);this.music=c.createGain();m.connect(this.music).connect(this.master)
  const get=async n=>{const r=await fetch(this.base+n+x);if(!r.ok)throw Error(n);return c.decodeAudioData(await r.arrayBuffer())}
  for(const [k,b] of Object.entries(this.beds))get('amb_'+k).then(buf=>{b.buffer=buf;b.gain=c.createGain();b.gain.gain.value=0;b.gain.connect(this.master);if(this.playing)this.bed(b)}).catch(()=>{})
  this.shots.shutter=shutter(c)
  for(const n of new Set(HITS.map(h=>h[1])))if(n!=='shutter')get(n).then(buf=>{this.shots[n]=buf}).catch(()=>{})
  return c.resume().catch(()=>{})
 }
 bed(b){if(b.node||!b.buffer)return;const n=b.node=this.ctx.createBufferSource();n.buffer=b.buffer;n.loop=true;n.connect(b.gain);n.start()}
 // The film's clock. While the score plays it leads; otherwise ordinary time does. Small differences are eased away.
 sync(){this.t=this.score?.currentTime||this.t;this.mark=performance.now()}
 time(){
  if(!this.playing)return this.t
  const now=performance.now();let t=this.t+(now-this.mark)/1000;const s=this.score
  if(s&&this.ready&&!s.paused&&!this.failed){const at=s.currentTime,d=at-t;if(at!==this.seen){this.seen=at;this.moved=now}
   if(now-this.moved>800)this.revive();else if(Math.abs(d)>.12)t=at;else t+=d*.04}
  this.t=Math.min(this.length,t);this.mark=now;return this.t
 }
 // Resumed before the last suspend was through, Chrome's sound may say it runs while its clock stands, and the picture with it. The picture then goes on by
 // ordinary time, and the sound is started afresh and skips to it. Twice at most for one opening; after that the film goes on in silence.
 revive(){
  const c=this.ctx;this.ready=false;if(++this.tries>2)return
  c.suspend().then(()=>this.playing?c.resume():0).then(()=>{const t=this.time();if(this.playing)this.score.currentTime=Math.min(this.length-.05,t);this.moved=performance.now();this.ready=true}).catch(()=>{})
 }
 play(t=this.t){
  this.t=t;this.last=t;this.mark=this.moved=performance.now();this.playing=true;const s=this.score;if(!s||this.failed)return Promise.resolve(false)
  for(const b of Object.values(this.beds))this.bed(b)
  if(Math.abs(s.currentTime-t)>.03)s.currentTime=t
  // Only a locked browser counts as blocked; a start that is called off by the next pause does not.
  return s.play().then(()=>true).catch(e=>{if(e?.name==='NotAllowedError')this.blocked=true;return false})
 }
 pause(){this.time();this.playing=false;this.score?.pause();this.hush(.25);for(const n of this.live||[])try{n.stop(this.ctx.currentTime+.3)}catch{}this.live=[]}
 seek(t){this.t=t;this.last=t;this.mark=performance.now();if(this.score&&!this.failed)this.score.currentTime=Math.min(t,this.length-.05)}
 hush(s){if(!this.ctx)return;for(const b of Object.values(this.beds))b.gain?.gain.setTargetAtTime(0,this.ctx.currentTime,s)}
 mute(on){this.on=on;this.master?.gain.setTargetAtTime(on?this.level:0,this.ctx.currentTime,.06)}
 // Called for every picture: levels follow the film, single sounds fire as their moment passes.
 follow(t){
  if(!this.ctx||!this.playing)return;const now=this.ctx.currentTime
  for(const b of Object.values(this.beds)){this.bed(b);b.gain?.gain.setTargetAtTime(b.f(t)*.55,now,.12)}
  if(t>this.last&&t-this.last<.6)for(const [at,n,k] of HITS)if(at>this.last&&at<=t&&this.shots[n]){const s=this.ctx.createBufferSource(),g=this.ctx.createGain();g.gain.value=k;s.buffer=this.shots[n];s.connect(g).connect(this.master);s.start();(this.live||(this.live=[])).push(s)}
  this.last=t
 }
 close(){this.wanted=false;this.pause();this.tries=0;for(const b of Object.values(this.beds)){try{b.node?.stop()}catch{}b.node=null}this.ctx?.suspend().catch(()=>{})}
}
