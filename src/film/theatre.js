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
const rest=ms=>new Promise(r=>setTimeout(r,ms))
export function theatre({canvas,load,governor,onOpen,onClose}){
 const room=$('#film'),frame=$('#frame'),reel=$('#reel'),deck=$('#deck'),slate=$('#slate'),seek=$('#filmSeek'),done=$('.railDone'),exit=$('#filmLeave'),sound=new Sound(),home=canvas.parentNode,mark=document.createComment('canvas')
 let open=false,playing=false,t=0,last=0,director=null,stage=null,line=0,raf=0,idle=0,dragging=false,view={yaw:0,pitch:0,push:0},ended=false,want=0,wasPlaying=false,sleep,dirty=true,turned=false,late=0,lit=null,litAt=0,visit=0,back=null,behind=[]
 PARTS.forEach(([at,year,name],i)=>{const b=document.createElement('button');b.style.left=at/FILM.length*100+'%';b.innerHTML='<b>'+year+'</b><span>'+name+'</span>';b.title=year+'　'+name;b.setAttribute('aria-label',year+' '+name);b.onclick=()=>go(at+.02);$('#filmParts').append(b)})
 if(!document.fullscreenEnabled)$('#filmWide').hidden=$('#slateWide').hidden=true // a telephone that knows no full screen for pages
 {const [,,,zh,en]=WORDS.find(w=>w[5]==='title');$('#titleCard b').textContent=zh;$('#titleCard span').textContent=en}
 const part=x=>{let i=PARTS.length-1;while(i>0&&x<PARTS[i][0])i--;return i}
 function fit(){
  if(!open||!innerWidth||!innerHeight)return;const w=innerWidth,h=innerHeight,tall=h>w,r=tall?max(1.05,w/(h*.52)):RATIO,W=min(w,h*r),H=W/r;frame.style.width=W+'px';frame.style.height=H+'px';frame.classList.toggle('tall',tall)
  // While the controls lie over the lower edge of the picture the captions stand above them.
  room.style.setProperty('--lift',max(0,deck.offsetHeight-12-(h-H)/2-H*(innerWidth>760?.095:.06))+'px')
  if(stage){stage.engine.resize(W,H,min(2,devicePixelRatio||1));dirty=true}
  names()
 }
 // Chapter names appear where there is room for them before the next year; a year without room steps back altogether.
 // edge: what a telephone on its side keeps for its camera.
 function names(){
  const row=[...$('#filmParts').children],box=$('#filmParts').clientWidth,edge=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--right'))||0;let end=-1;for(const b of row)b.classList.remove('bare','out')
  row.forEach((b,i)=>{const x=PARTS[i][0]/FILM.length*box,next=i+1<row.length?PARTS[i+1][0]/FILM.length*box:box+(innerWidth-box)/2+8-edge,year=b.firstChild.offsetWidth;if(x<end-4){b.classList.add('out');return}
   if(x+b.scrollWidth+14>next){b.classList.add('bare');end=x+year+10}else end=x+b.scrollWidth+10})
 }
 function words(){
  const [,zh,en]=LINES[line];let c=null,k=0,title=0,centre=null,ck=0
  for(const w of WORDS){if(t<w[0]||t>w[1])continue;if(w[5]==='title')title=presence(w[0],w[1],t,2.2,1.6);else if(w[5]){centre=w;ck=presence(w[0],w[1],t,1.6,1.2)}else{c=w;k=presence(w[0],w[1],t)}}
  const T=$('#titleCard');T.style.opacity=title;T.style.letterSpacing=(.3-.06*title)+'em';T.style.filter=title<1&&title>0?'blur('+(1-title)*5+'px)':'none'
  const e=$('#subtitle');if(c&&e.dataset.id!==''+c[0]){e.dataset.id=c[0];e.children[0].innerHTML=c[2].replace('約','<small>約</small>');e.children[1].textContent=c[3];e.children[2].textContent=c[4]}
  e.style.opacity=k;e.style.transform='translateY('+(1-smooth(0,1,k))*8+'px)';e.children[1].hidden=!zh||!c?.[3];e.children[2].hidden=!en||!c?.[4];e.children[2].ariaHidden=zh?'true':null;e.style.visibility=k>0?'':'hidden'
  const d=$('#dedication');if(centre&&d.dataset.id!==''+centre[0]){d.dataset.id=centre[0];d.children[0].textContent=centre[3];d.children[1].textContent=centre[4];d.classList.toggle('small',centre[5]==='credits')}
  d.style.opacity=ck;d.style.visibility=ck>0?'':'hidden';d.children[1].hidden=!en&&zh
 }
 function dial(){
  if(!dragging)seek.value=t;done.style.transform='scaleX('+(t/FILM.length).toFixed(4)+')';const s=clock(t),b=$('#filmStamp b'),turned=b.textContent!==s;if(turned)b.textContent=s
  const i=part(t);if(deck.dataset.part!==''+i){deck.dataset.part=i;$('#filmPart').textContent=PARTS[i][1]+'　'+PARTS[i][2];[...$('#filmParts').children].forEach((n,j)=>n.setAttribute('aria-current',i===j?'step':'false'))}
  if(turned||!seek.hasAttribute('aria-valuetext'))seek.setAttribute('aria-valuetext',s+'，'+PARTS[i][1]+' '+PARTS[i][2])
 }
 function buttons(){
  const k=playing?'pause':ended?'replay':'play',b=$('#filmPlay');if(b.dataset.k!==k){b.dataset.k=k;b.innerHTML='<i>'+icon(k)+'</i>';b.setAttribute('aria-label',playing?'暫停':ended?'重新放映':'播放')}
  const heard=sound.on&&!sound.blocked&&!sound.failed;$('#filmTone').innerHTML='<i>'+icon(heard?'sound':'silence')+'</i>';$('#filmTone').setAttribute('aria-pressed',heard);$('#filmHint').hidden=playing||!stage||ended||t<.1||t>FILM.length-12 // nothing to look at in the dark
  room.classList.toggle('running',playing)
 }
 // The controls go when nobody has moved for a while, unless somebody is using them.
 const busy=()=>{const a=document.activeElement;return (deck.contains(a)||exit===a)&&a.matches(':focus-visible')||matchMedia('(hover:hover)').matches&&(deck.matches(':hover')||exit.matches(':hover'))}
 function wake(){room.classList.remove('quiet');clearTimeout(sleep);if(playing)sleep=setTimeout(()=>{if(playing&&!busy())room.classList.add('quiet')},2600)}
 function look(){
  const c=stage.engine.camera;if(!view.yaw&&!view.pitch&&!view.push)return
  c.rotation.order='YXZ';c.rotation.y+=view.yaw;c.rotation.x=max(-1.5,min(1.5,c.rotation.x+view.pitch));if(view.push){c.translateZ(-view.push);const g=stage.roof(c.position.x,-c.position.z,stage.s.p)+.6;if(c.position.y<g)c.position.y=g}c.updateMatrixWorld()
 }
 // A cut or a jump changes the sun at once, but what walls and windows receive from their surroundings is otherwise renewed bit by bit:
 // the houses of a night would stand in the daylight of the shot before for a quarter of a second. So all of it is made anew here.
 // The first round still lacks the light thrown back and forth between the walls; that picture is painted over before anybody sees it.
 // While the film plays only cuts and the visitor's own jumps count: a machine that needs a second for a picture has enough to do.
 function relight(shot){
  const jumped=!playing&&abs(t-litAt)>.6;litAt=t;if(shot===lit&&!jumped)return;lit=shot;const e=stage.engine;e.invalidate(true);e.cut();e.frame(1/240);e.cut(true)
 }
 function tick(){
  if(!open)return;raf=requestAnimationFrame(tick);if(!director||document.hidden)return
  if(playing){
   const now=sound.time();const dt=max(1e-6,min(.25,now-last));last=now;t=now; // the score may put the clock back by a hair, and no time at all would count as a jump
   if(t>=FILM.length-.02){finish();return}
   if(view.yaw||view.pitch||view.push){const k=Math.exp(-dt*5);view.yaw*=k;view.pitch*=k;view.push*=k;if(abs(view.yaw)+abs(view.pitch)+abs(view.push)<.002)view={yaw:0,pitch:0,push:0}}
   // One long wait is a hiccup and does not count; a machine that is late with every picture gets fewer pixels.
   late=dt>.24?late+1:0;const shot=director.set(t,dt);look();relight(shot);governor.begin();stage.engine.frame(max(dt,1/240));governor.end(late>2?.2:dt,x=>{stage.engine.scale=x;fit()});sound.follow(t);words();dial();idle=0;dirty=turned=false
  }else{
   // Looking round is no jump in time: the smoothing from picture to picture goes on, or every edge would break up into steps.
   if(dirty||turned){const shot=director.set(t,dirty?0:1e-6);look();relight(shot);dirty=turned=false;idle=0;words();dial()}
   if(idle<70){stage.engine.frame(1/60,{still:idle>1});idle++}
  }
 }
 function play(){
  if(!director){want=2;return}if(playing)return;if(!slate.classList.contains('gone'))lift();ended=false;if(t>=FILM.length-.1)t=0;playing=true;last=t;sound.blocked=false;sound.play(t).then(ok=>{if(!ok)buttons()});buttons();wake()
 }
 function pause(){if(!playing)return;playing=false;sound.pause();t=sound.t;turned=true;buttons();wake()}
 function finish(){playing=false;ended=true;sound.pause();t=FILM.length-.05;buttons();wake()}
 function go(x){const on=playing;t=max(0,min(FILM.length-.05,x));ended=false;last=t;lit=null;view={yaw:0,pitch:0,push:0};sound.seek(t);if(on)sound.play(t);dirty=true;if(director&&on)director.set(t,0);dial();words();buttons();wake()}
 const step=d=>{if(d<0){const i=part(t);go(t-PARTS[i][0]>2.5||i===0?PARTS[i][0]+.02:PARTS[i-1][0]+.02)}else go((PARTS[part(t)+1]?.[0]??FILM.length-.2)+.02)}
 // The card with the title covers the room until there is a picture to show. What it hides cannot be reached with the keyboard either.
 function cover(text){slate.hidden=false;slate.classList.remove('gone');slate.inert=false;deck.inert=true;$('#slateStart').hidden=$('#slateBack').hidden=true;$('#slateBar').hidden=$('#slate small').hidden=false;$('#slateText').textContent=text}
 function lift(){slate.classList.add('gone');slate.inert=true;deck.inert=false;setTimeout(()=>{if(slate.classList.contains('gone'))slate.hidden=true},1300);if(slate.contains(document.activeElement))room.focus({preventScroll:true})}
 function offer(text,button='#slateStart'){$('#slateText').textContent=text;$('#slateBar').hidden=true;$(button).hidden=false;$(button).focus({preventScroll:true})}
 async function start(at=0,{auto=true}={}){
  if(open)return;const mine=++visit;open=true;back=document.activeElement;room.hidden=false;document.body.classList.add('screening');t=at;want=auto?1:0;ended=false;view={yaw:0,pitch:0,push:0}
  onOpen?.();home.insertBefore(mark,canvas);reel.append(canvas);canvas.hidden=false;canvas.tabIndex=-1;behind=[...document.body.children].filter(n=>n!==room&&!n.inert);for(const n of behind)n.inert=true
  // Without a click or a key press on this page the browser keeps the sound locked, and then the visitor is asked first.
  const free=auto&&navigator.userActivation?.hasBeenActive!==false?sound.open():null
  cover('正在搭建場景');dial();words();buttons();wake();room.focus({preventScroll:true});fit();raf=requestAnimationFrame(tick)
  try{
   const it=await load((v,name)=>{if(mine!==visit)return;const n=Math.round(v*100);slate.style.setProperty('--load',n+'%');$('#slateBar').setAttribute('aria-valuenow',n);if(name)$('#slateText').textContent=name})
   if(mine!==visit)return;stage=it
   if(!director){director=new Director(stage,FILM);director.ghost=new Ghost(stage);await stage.engine.r.compileAsync(stage.engine.fx,stage.engine.camera);if(mine!==visit)return}
   fit();relight(director.set(t,0));stage.engine.frame(1/60);await Promise.race([Promise.all([free,free&&sound.loaded,rest(60)]),rest(3000)])
   if(mine!==visit||slate.classList.contains('gone'))return // left, or already started by hand
   if(want===2||want&&(sound.failed||sound.ctx?.state==='running'))play();else offer(auto?'場景已經備妥':'場景已經備妥。影片的鏡頭會持續移動。')
   dirty=true;buttons()
  }catch(e){if(mine!==visit)return;console.warn('Film unavailable:',e.message);$('#slate small').hidden=true;offer('這部裝置未能即時運算影片，可以返回院史，逐年觀看圖文。','#slateBack')}
 }
 function leave(){
  if(!open)return;visit++;pause();sound.close();open=false;cancelAnimationFrame(raf);clearTimeout(sleep);fingers.clear();dragging=false;const p=director&&stage?director.phase(director.at(t),t):null;director?.rest();lit=null
  if(document.fullscreenElement===room)document.exitFullscreen().catch(()=>{});for(const n of behind)n.inert=false;behind=[];mark.replaceWith(canvas);canvas.tabIndex=0;room.hidden=true;document.body.classList.remove('screening');onClose?.({p,t})
  const to=back&&back!==document.body&&back.isConnected?back:$('#filmStart');back=null;to.focus({preventScroll:true})
 }
 const full=()=>document.fullscreenElement?document.exitFullscreen():room.requestFullscreen?.().catch(()=>{})
 sound.onstop=()=>pause();sound.onstart=()=>{if(open&&director)play();else sound.pause()}
 $('#slateStart').onclick=()=>{sound.open();play()};$('#slateBack').onclick=leave
 $('#filmPlay').onclick=()=>{sound.open();playing?pause():play()};$('#filmBack').onclick=()=>step(-1);$('#filmOn').onclick=()=>step(1);exit.onclick=leave;$('#filmWide').onclick=full
 $('#filmSubs').onclick=()=>{line=(line+1)%LINES.length;$('#filmSubs span').textContent=LINES[line][0];$('#filmSubs').setAttribute('aria-label','字幕，'+LINES[line][0]);words();wake()}
 $('#filmTone').onclick=()=>{sound.open();if(sound.blocked){sound.blocked=false;if(playing)sound.play(t)}else sound.mute(!sound.on);buttons();wake()}
 seek.oninput=()=>{if(!dragging){dragging=true;wasPlaying=playing;if(playing){playing=false;sound.pause()}}t=+seek.value;ended=false;sound.seek(t);dirty=true;dial();words()}
 // A drag that ends where it began reports no change, so letting go counts as well.
 const drop=()=>{if(!dragging)return;dragging=false;if(wasPlaying)play();wasPlaying=false;buttons()}
 seek.onchange=drop;seek.onpointerup=seek.onpointercancel=()=>setTimeout(drop)
 // While the film stands still the visitor can look round from where the camera is.
 const fingers=new Map();let span=0
 frame.onpointerdown=e=>{if(!director||e.button||e.target.closest('button'))return;frame.dataset.woke=e.pointerType==='touch'&&room.classList.contains('quiet')?'1':'';fingers.set(e.pointerId,[e.clientX,e.clientY]);frame.setPointerCapture(e.pointerId);frame.dataset.moved='';span=0}
 frame.onpointermove=e=>{
  wake();const q=fingers.get(e.pointerId);if(!q)return;const dx=e.clientX-q[0],dy=e.clientY-q[1];if(!frame.dataset.moved&&Math.hypot(dx,dy)<5)return;frame.dataset.moved='1';q[0]=e.clientX;q[1]=e.clientY;if(playing)return
  $('#filmHint').hidden=true // it has been understood
  if(fingers.size>1){const [a,b]=[...fingers.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(span)view.push=max(-30,min(120,view.push+(d-span)*.12));span=d}else{const k=stage.engine.camera.fov/57.3/frame.clientHeight;view.yaw+=dx*k;view.pitch+=dy*k}turned=true
 }
 // On a touch screen the first tap only brings the controls back; the next one stops the film.
 frame.onpointerup=frame.onpointercancel=e=>{const had=fingers.delete(e.pointerId);if(had&&e.type==='pointerup'&&!frame.dataset.moved&&slate.classList.contains('gone')){if(frame.dataset.woke)wake();else{sound.open();playing?pause():play()}}span=0}
 frame.addEventListener('wheel',e=>{if(playing||!director)return;e.preventDefault();view.push=max(-30,min(120,view.push-e.deltaY*.02));turned=true},{passive:false})
 // A click with the mouse hands the keyboard back to the film, so that the space bar goes on meaning pause.
 room.addEventListener('click',e=>{if(e.detail&&e.target.closest('button'))room.focus({preventScroll:true})})
 room.onpointermove=room.onpointerdown=wake;room.addEventListener('focusin',wake);addEventListener('resize',fit);document.addEventListener('visibilitychange',()=>{if(open&&document.hidden&&playing)pause()})
 addEventListener('keydown',e=>{
  if(!open||e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key.toLowerCase()
  if(k===' '){if(e.target.closest?.('button'))return;sound.open();playing?pause():play()}
  else if(k==='escape'){if(!document.fullscreenElement)leave()}else if(k==='arrowright')e.shiftKey||e.target===seek?go(t+4):step(1);else if(k==='arrowleft')e.shiftKey||e.target===seek?go(t-4):step(-1)
  else if(k==='m')$('#filmTone').click();else if(k==='c')$('#filmSubs').click();else if(k==='f')full();else if(k==='t')leave();else if(k==='home')go(0);else return
  e.preventDefault();e.stopImmediatePropagation()
 },true)
 return {open:start,leave,active:()=>open,at:x=>x===undefined?t:go(x),get director(){return director}}
}
