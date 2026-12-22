// The screening room: a black surround, the picture in its film ratio, titles, and controls that keep out of the way.
import {$,icon} from '../ui.js'
import {smooth,max,min,abs} from '../engine/util.js'
import {FILM,WORDS,PARTS} from './shots.js'
import {Director} from './director.js'
import {Sound} from './sound.js'
import {Ghost} from './ghost.js'
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'),RATIO=2.39
const LINES=[['中英',1,1],['中文',1,0],['Eng',0,1],['無字幕',0,0]]
// Text shows itself out of soft focus and leaves a little faster than it came.
const presence=(a,b,t,i=1.1,o=.8)=>smooth(a,a+i,t)*(1-smooth(b-o,b,t))
export function theatre({canvas,load,governor,onOpen,onClose}){
 const room=$('#film'),frame=$('#frame'),reel=$('#reel'),deck=$('#deck'),slate=$('#slate'),seek=$('#filmSeek'),sound=new Sound(),home=canvas.parentNode,mark=document.createComment('canvas')
 let open=false,playing=false,t=0,last=0,director=null,stage=null,line=0,raf=0,idle=0,dragging=false,view={yaw:0,pitch:0,push:0},ended=false,want=0,wasPlaying=false,sleep,dirty=true
 PARTS.forEach(([at,year,name],i)=>{const b=document.createElement('button');b.style.left=at/FILM.length*100+'%';b.innerHTML='<b>'+year+'</b><span>'+name+'</span>';b.title=year+'　'+name;b.onclick=()=>go(at+.02);$('#filmParts').append(b)})
 {const [,,,zh,en]=WORDS.find(w=>w[5]==='title');$('#titleCard b').textContent=zh;$('#titleCard span').textContent=en}
 const part=x=>{let i=PARTS.length-1;while(i>0&&x<PARTS[i][0])i--;return i}
 function fit(){
  if(!open)return;const w=innerWidth,h=innerHeight,tall=h>w,r=tall?max(1.05,w/(h*.52)):RATIO,W=min(w,h*r),H=W/r;frame.style.width=W+'px';frame.style.height=H+'px';frame.classList.toggle('tall',tall)
  if(stage){stage.engine.resize(W,H,min(2,devicePixelRatio||1));dirty=true}
  names()
 }
 // Chapter names appear where there is room for them before the next year; a year without room steps back altogether.
 function names(){
  const row=[...$('#filmParts').children],box=$('#filmParts').clientWidth;let end=-1;for(const b of row)b.classList.remove('bare','out')
  row.forEach((b,i)=>{const x=PARTS[i][0]/FILM.length*box,next=i+1<row.length?PARTS[i+1][0]/FILM.length*box:box+40,year=b.firstChild.offsetWidth;if(x<end){b.classList.add('out');return}
   if(x+b.scrollWidth+14>next){b.classList.add('bare');end=x+year+10}else end=x+b.scrollWidth+10})
 }
 function words(){
  const [,zh,en]=LINES[line];let c=null,k=0,title=0,centre=null,ck=0
  for(const w of WORDS){if(t<w[0]||t>w[1])continue;if(w[5]==='title')title=presence(w[0],w[1],t,2.2,1.6);else if(w[5]){centre=w;ck=presence(w[0],w[1],t,1.6,1.2)}else{c=w;k=presence(w[0],w[1],t)}}
  const T=$('#titleCard');T.style.opacity=title;T.style.letterSpacing=(.3-.06*title)+'em';T.style.filter=title<1&&title>0?'blur('+(1-title)*5+'px)':'none'
  const e=$('#subtitle');if(c&&e.dataset.id!==''+c[0]){e.dataset.id=c[0];e.children[0].textContent=c[2];e.children[1].textContent=c[3];e.children[2].textContent=c[4]}
  e.style.opacity=k;e.style.transform='translateY('+(1-smooth(0,1,k))*8+'px)';e.children[1].hidden=!zh||!c?.[3];e.children[2].hidden=!en||!c?.[4]
  const d=$('#dedication');if(centre&&d.dataset.id!==''+centre[0]){d.dataset.id=centre[0];d.children[0].textContent=centre[3];d.children[1].textContent=centre[4];d.classList.toggle('small',centre[5]==='credits')}
  d.style.opacity=ck;d.children[1].hidden=!en&&zh
 }
 function dial(){
  if(!dragging)seek.value=t;room.style.setProperty('--done',t/FILM.length*100+'%');const s=clock(t),b=$('#filmStamp b');if(b.textContent!==s)b.textContent=s
  const i=part(t);if(deck.dataset.part!==''+i){deck.dataset.part=i;$('#filmPart').textContent=PARTS[i][1]+'　'+PARTS[i][2];[...$('#filmParts').children].forEach((n,j)=>n.setAttribute('aria-current',i===j?'step':'false'))}
  seek.setAttribute('aria-valuetext',s+'，'+PARTS[i][1]+' '+PARTS[i][2])
 }
 function buttons(){
  const k=playing?'pause':ended?'replay':'play',b=$('#filmPlay');if(b.dataset.k!==k){b.dataset.k=k;b.innerHTML='<i>'+icon(k)+'</i>';b.setAttribute('aria-label',playing?'暫停':ended?'重新放映':'播放')}
  $('#filmTone').innerHTML='<i>'+icon(sound.on&&!sound.blocked?'sound':'silence')+'</i>';$('#filmTone').setAttribute('aria-pressed',sound.on);$('#filmHint').hidden=playing||!stage||ended||t<.1
  room.classList.toggle('running',playing)
 }
 function wake(){room.classList.remove('quiet');clearTimeout(sleep);if(playing)sleep=setTimeout(()=>{if(playing&&!deck.matches(':hover')&&!deck.matches(':focus-within'))room.classList.add('quiet')},2600)}
 function look(){
  const c=stage.engine.camera;if(!view.yaw&&!view.pitch&&!view.push)return
  c.rotation.order='YXZ';c.rotation.y+=view.yaw;c.rotation.x=max(-1.5,min(1.5,c.rotation.x+view.pitch));if(view.push){c.translateZ(-view.push);const g=stage.roof(c.position.x,-c.position.z,stage.s.p)+.6;if(c.position.y<g)c.position.y=g}c.updateMatrixWorld()
 }
 function tick(){
  if(!open)return;raf=requestAnimationFrame(tick);if(!director||document.hidden)return
  if(playing){
   const now=sound.time();const dt=max(0,min(.25,now-last));last=now;t=now;if(t>=FILM.length-.02){finish();return}
   if(view.yaw||view.pitch||view.push){const k=Math.exp(-dt*5);view.yaw*=k;view.pitch*=k;view.push*=k;if(abs(view.yaw)+abs(view.pitch)+abs(view.push)<.002)view={yaw:0,pitch:0,push:0}}
   director.set(t,dt);look();governor.begin();stage.engine.frame(max(dt,1/240));governor.end(dt,x=>{stage.engine.scale=x;fit()});sound.follow(t);words();dial();idle=0
  }else{
   if(dirty){dirty=false;idle=0;director.set(t,0);look();words();dial()}
   if(idle<70){stage.engine.frame(1/60,{still:idle>1});idle++}
  }
 }
 function play(){
  if(!director){want=1;return}ended=false;if(t>=FILM.length-.1)t=0;playing=true;last=t;sound.blocked=false;sound.play(t).then(ok=>{if(!ok&&sound.blocked){buttons()}});buttons();wake()
 }
 function pause(){if(!playing)return;playing=false;sound.pause();t=sound.t;dirty=true;buttons();wake()}
 function finish(){playing=false;ended=true;sound.pause();t=FILM.length-.05;buttons();wake()}
 function go(x){const on=playing;t=max(0,min(FILM.length-.05,x));ended=false;last=t;view={yaw:0,pitch:0,push:0};sound.seek(t);if(on)sound.play(t);dirty=true;if(director&&on)director.set(t,0);dial();words();buttons();wake()}
 const step=d=>{if(d<0){const i=part(t);go(t-PARTS[i][0]>2.5||i===0?PARTS[i][0]+.02:PARTS[i-1][0]+.02)}else go((PARTS[part(t)+1]?.[0]??FILM.length-.2)+.02)}
 async function start(at=0,{auto=true}={}){
  if(open)return;open=true;room.hidden=false;document.body.classList.add('screening');t=at;want=auto?1:0;ended=false
  onOpen?.();home.insertBefore(mark,canvas);reel.append(canvas);canvas.hidden=false;if(auto)sound.open();dial();words();buttons();room.focus?.()
  slate.hidden=false;slate.classList.remove('gone');$('#slateStart').hidden=true;raf=requestAnimationFrame(tick)
  try{
   stage=await load((v,name)=>{slate.style.setProperty('--load',v*100+'%');if(name)$('#slateText').textContent=name})
   if(!director){director=new Director(stage,FILM);director.ghost=new Ghost(stage)}
   if(!open)return
   fit();director.set(t,0);stage.engine.frame(1/60);await new Promise(r=>setTimeout(r,60))
   if(want&&sound.ctx?.state==='running'||want===2){slate.classList.add('gone');play()}else if(want){$('#slateText').textContent='場景已經備妥';$('#slateStart').hidden=false;$('#slateStart').focus()}else slate.classList.add('gone')
   dirty=true;buttons()
  }catch(e){console.warn('Film unavailable:',e.message);$('#slateText').textContent='這部裝置未能即時運算影片，請使用支援 WebGL 2 的瀏覽器。'}
 }
 function leave(){
  if(!open)return;pause();sound.close();open=false;cancelAnimationFrame(raf);const p=director&&stage?director.phase(director.at(t),t):null;stage?.engine.post.release()
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});mark.replaceWith(canvas);room.hidden=true;document.body.classList.remove('screening');onClose?.({p,t})
 }
 const full=()=>document.fullscreenElement?document.exitFullscreen():room.requestFullscreen?.().catch(()=>{})
 $('#slateStart').onclick=()=>{sound.open();slate.classList.add('gone');play()}
 $('#filmPlay').onclick=()=>{sound.open();playing?pause():play()};$('#filmBack').onclick=()=>step(-1);$('#filmOn').onclick=()=>step(1);$('#filmLeave').onclick=leave;$('#filmWide').onclick=full
 $('#filmSubs').onclick=()=>{line=(line+1)%LINES.length;$('#filmSubs span').textContent=LINES[line][0];words();wake()}
 $('#filmTone').onclick=()=>{sound.open();if(sound.blocked){sound.blocked=false;if(playing)sound.play(t)}else sound.mute(!sound.on);buttons();wake()}
 seek.oninput=()=>{if(!dragging){dragging=true;wasPlaying=playing;if(playing){playing=false;sound.pause()}}t=+seek.value;ended=false;sound.seek(t);dirty=true;dial();words()}
 seek.onchange=()=>{dragging=false;if(wasPlaying)play();wasPlaying=false;buttons()}
 // While the film stands still the visitor can look round from where the camera is.
 const fingers=new Map();let span=0
 frame.onpointerdown=e=>{if(!director||e.target.closest('button'))return;fingers.set(e.pointerId,[e.clientX,e.clientY]);frame.setPointerCapture(e.pointerId);frame.dataset.moved='';span=0}
 frame.onpointermove=e=>{
  wake();const q=fingers.get(e.pointerId);if(!q)return;const dx=e.clientX-q[0],dy=e.clientY-q[1];if(!frame.dataset.moved&&Math.hypot(dx,dy)<5)return;frame.dataset.moved='1';q[0]=e.clientX;q[1]=e.clientY;if(playing)return
  if(fingers.size>1){const [a,b]=[...fingers.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(span)view.push=max(-30,min(120,view.push+(d-span)*.12));span=d}else{const k=stage.engine.camera.fov/57.3/frame.clientHeight;view.yaw+=dx*k;view.pitch+=dy*k}dirty=true
 }
 frame.onpointerup=frame.onpointercancel=e=>{const had=fingers.delete(e.pointerId);if(had&&e.type==='pointerup'&&!frame.dataset.moved&&slate.classList.contains('gone')){sound.open();playing?pause():play()}span=0}
 frame.addEventListener('wheel',e=>{if(playing||!director)return;e.preventDefault();view.push=max(-30,min(120,view.push-e.deltaY*.02));dirty=true},{passive:false})
 // A click with the mouse hands the keyboard back to the film, so that the space bar goes on meaning pause.
 room.addEventListener('click',e=>{if(e.detail&&e.target.closest('button'))room.focus({preventScroll:true})})
 room.onpointermove=wake;addEventListener('resize',fit);document.addEventListener('visibilitychange',()=>{if(open&&document.hidden&&playing)pause()})
 addEventListener('keydown',e=>{
  if(!open||e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key.toLowerCase()
  if(k===' '){if(e.target.closest?.('button'))return;sound.open();if(!$('#slateStart').hidden&&!slate.classList.contains('gone'))$('#slateStart').click();else playing?pause():play()}
  else if(k==='escape'){if(!document.fullscreenElement)leave()}else if(k==='arrowright')e.shiftKey?go(t+4):step(1);else if(k==='arrowleft')e.shiftKey?go(t-4):step(-1)
  else if(k==='m')$('#filmTone').click();else if(k==='c')$('#filmSubs').click();else if(k==='f')full();else if(k==='t')leave();else if(k==='home')go(0);else return
  e.preventDefault();e.stopImmediatePropagation()
 },true)
 return {open:start,leave,active:()=>open,at:x=>x===undefined?t:go(x),get director(){return director}}
}
