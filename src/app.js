import {theatre} from './cinema/player.js'
import {exhibit} from './plates.js'
import {views,satellite} from './views.js'
import {world} from './scene.js'
import {periods} from './mini.js'
import {compare} from './compare.js'
import {chapters,milestones,yearAt,status} from './history.js'
import {$,$$,init,miniMap,openDialog,icon,mapLayers} from './ui.js'
import {clip,lerp,ss,geo} from './geo.js'
const reduce=matchMedia('(prefers-reduced-motion: reduce)'),mobile=matchMedia('(max-width:760px)')
const scrub=$('#scrub'),play=$('#play'),popup=$('#popup'),locator=$('#locator'),label=$('#label'),foot=$('footer'),stage=$('#campus'),angle=$('.direction'),bubble=$('.bubble')
const pictures=Object.fromEntries([1922,1927,1931,1932,1947,1956,1993,2000,2007,2008,2022].map(k=>[k,'frames/'+k+'.webp']))
const frameYear=c=>pictures[c.year]?c.year:c.archive
const count=chapters.length,last=count-1,years=$('#points'),counter=$('.counter b')
const pad=i=>String(i).padStart(2,'0')
let p=0,idx=-1,mode=0,jump=null,auto=false,tempo=1,hold=0,time=0,motion=!reduce.matches,marks=true,map,dirty=true,perf=[],goal=0
let lastRendered=-10,wasRunning=false,inFocus=false,noGL=false
const art=exhibit()
let preferPhoto=true,fine=true,nowPlate=-1
const invalidate=()=>dirty=true
function refreshPlate(){
 const k=site>=0?9+site:noGL?Math.floor(p):Number.isInteger(p)?p:-1
 const visible=preferPhoto&&art.has(k)&&(site>=0||mode===0&&!inFocus)
 const which=visible?k:-1
 if(nowPlate===which)return
 nowPlate=which;art.show(which)
 $$('[data-mode]').forEach(e=>{const on=!visible&&+e.dataset.mode===mode;e.classList.toggle('active',on);e.setAttribute('aria-pressed',on)})
 invalidate()
}
function interact(){
 if(!preferPhoto)return
 preferPhoto=false;refreshPlate()
}
function flipPhoto(){
 if(art.active()){
  if(noGL){art.expand();return}
  interact();return
 }
 pause()
 if(site>=0){
  if(!art.has(9+site))return
  if(map)switchMode(3,views[site].pose,true)
 }else{
  if(!Number.isInteger(p))setP(Math.round(p))
  if(map)switchMode(0)
 }
 preferPhoto=true;refreshPlate()
}
function quality(){
 if(!map)return
 fine=!fine;map.quality(fine)
 const b=$('#quality');b.textContent=fine?'精細':'流暢';b.setAttribute('aria-pressed',fine)
 b.title=fine?'目前為精細模式，按 Q 改用流暢模式':'目前為流暢模式，按 Q 改用精細模式'
 $('#announce').textContent=fine?'精細模式':'流暢模式'
 if(art.active())interact()
 invalidate()
}

function controls(){
 $('#prev').disabled=(jump?goal:p)<=.00001
 $('#next').disabled=(jump?goal:p)>=last-.00001
 let k=auto?'pause':p===last?'replay':'play'
 if(play.dataset.state!==k){play.innerHTML='<i>'+icon(k)+'</i>';play.dataset.state=k;play.setAttribute('aria-label',auto?'暫停院史':p===last?'重新播放':'播放院史')}
}
function setLabel(t,i){
 let extra=status(t),control=$('#construction')
 if(control.textContent!==extra)control.textContent=extra
 control.hidden=!extra
 let c=chapters[i]
 if(t>=1.34&&t<2)c=chapters[2]
 if(t>=2.55&&t<3)c=chapters[3]
 if(t>=3.45&&t<4)c=chapters[4]
 if(t>=4.3&&t<5)c=chapters[5]
 if(t>=5.27&&t<6)c=chapters[6]
 if(t>6.45&&t<7)c=chapters[7]
 if(label.textContent!==c.topic)label.textContent=c.topic
 return c
}
let active,edition,record
function showing(p,i){
 const sub=periods.find(q=>p>=q[0]&&p<q[1])
 if(!sub)return chapters[i]
 const [start,end,id,era,title,text,f1,f2,refs,archive,caption]=sub
 const c=chapters[id]
 return {...c,era,title,text,refs,archive:archive||c.archive,caption:caption||c.caption,fields:[f1,f2],year:yearAt(p),note:text+' 此段的街景和施工時間分配為示意。'}
}
function sync(force=false,yearOverride){
 let i=Math.max(0,Math.min(last,Math.floor(p+1e-9)))
 let yr=yearOverride??yearAt(p)
 function set(name,val){const x=$(name);if(x.textContent!==val)x.textContent=val}
 active=setLabel(p,i)
 set('#year',yr+'')
 foot.style.setProperty('--pct',100*p/last+'%');foot.style.setProperty('--ratio',p/last)
 scrub.value=p;scrub.setAttribute('aria-valuetext',yr+' 年')
 const c=showing(p,i)
 record=c
 if(i!==idx||force||edition!==c.title){
  idx=i;edition=c.title
  set('.era',c.era);counter.textContent=pad(i+1)
  set('#chapter',c.title);set('#summary',c.text)
  $('#facts').innerHTML=c.fields.map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('')
  const photo=$('#photo'),yr=frameYear(c)
  photo.src=pictures[yr];photo.alt=yr+' 年馬場視角的院舍重構'
  set('#caption',yr+' 年馬場定鏡重構　·　點圖查閱院方史料');set('#announce',c.year+' 年，'+c.title)
  years.querySelectorAll('button').forEach((b,k)=>{b.classList.toggle('current',k===i);b.classList.toggle('passed',k<=i);b.setAttribute('aria-current',k===i?'step':'false')})
  if(!reduce.matches&&!dragging&&i>0)$('#update').animate([{opacity:.52},{opacity:1}],{duration:210,easing:'cubic-bezier(.23,1,.32,1)'})
  if(!mobile.matches)$('#story').scrollTop=0
  document.documentElement.dataset.stage=i
  if(noGL)showStill(i)
 }
 controls();refreshPlate();invalidate()
}
function setP(value,yearOverride){p=Math.min(last,Math.max(0,value));sync(false,yearOverride)}
function locate(){
 if(!map)return
 const anchor=active.at.slice()
 if(p>=1.34&&p<2)anchor[2]=3+20.8*ss(1.5,2,p)
 if(p>=2.55&&p<3)anchor[2]=3+28.6*ss(2.62,3,p)
 if(p>=3.45&&p<4)anchor[2]=3+65*ss(3.45,3.94,p)
 if(p>=4.3&&p<5)anchor[2]=4+48*ss(4.28,5,p)
 if(p>=5.27&&p<6)anchor[2]=69+74*ss(5.3,6,p)
 const [x,y,z]=map.project(anchor),w=stage.clientWidth,h=stage.clientHeight
 const show=marks&&mode!==3&&!inFocus&&z<1&&z>-1&&x>66&&y>6&&y<h-41&&x<w-58&&!(y<114&&x<Math.min(w*.73,408)&&mode!==2)
 locator.hidden=!show
 if(show){
  locator.classList.toggle('lateral',y<132)
  locator.style.left=x+'px';locator.style.bottom=(h-y-5.5)+'px'
 }
}
let site=-1,prior=null
function exitSurvey(restore=false){
 if(site<0)return
 site=-1
 $('#story').hidden=false;$('#survey').hidden=$('#observing').hidden=true
 $('#inspect').setAttribute('aria-pressed','false')
 document.body.classList.remove('checking')
 if(restore&&prior){pause();setP(prior.p);switchMode(prior.mode,prior.focus);preferPhoto=prior.photo}
 if(noGL)showStill(idx)
 refreshPlate()
}
function inspect(n){
 if(!map&&!noGL)return
 if(site<0)prior={p,mode,focus:map?.focused(),photo:preferPhoto}
 site=(n+views.length)%views.length
 const spot=views[site]
 pause();setP(8)
 $('#story').hidden=true;$('#survey').hidden=$('#observing').hidden=false
 $('#inspect').setAttribute('aria-pressed','true')
 document.body.classList.add('checking')
 $('#landmark').textContent=$('#siteName').textContent=spot.name
 $('#clue').textContent=spot.note
 $('#siteIndex').textContent=pad(site+1)+' / 07'
 $('#heading').textContent=spot.lat.toFixed(6)+'° N　'+spot.lon.toFixed(6)+'° E　方向 '+spot.hd+'°'
 $('#sv').href=spot.url;$('#satellite').href=satellite
 $('#orientation').innerHTML=mapLayers(true)+views.map(({E,N},i)=>i===site?'':'<circle cx="'+E+'" cy="'+(-N)+'" r="2.1" fill="#967032" stroke="white" stroke-width=".8"/>').join('')+
 '<g transform="translate('+spot.E+' '+(-spot.N)+') rotate('+spot.hd+')"><path d="M0 0-35 -46 Q0 -63 35 -46Z" fill="#d47726" fill-opacity=".39"/><path d="M0 0V-52" stroke="#b04d13" stroke-width="1.5" stroke-dasharray="3 2"/><circle r="5.2" fill="#c26524" stroke="white" stroke-width="1.4"/><path d="M-2 2 0-3 2 2 0 1Z" fill="white"/></g>'
 $$('#places button').forEach((el,i)=>el.setAttribute('aria-pressed',i===site))
 $('#announce').textContent='實景核對，第 '+(site+1)+' 個位置，'+spot.name
 if(noGL){
  $('#stillFrame').src='stills/check'+(site+1)+'.jpg'
  $('#stillFrame').alt=spot.name+' 靜態模型預覽'
  $('#stillYear').textContent='2022 年院舍　·　靜態核對'
 }else switchMode(3,spot.pose,true)
 refreshPlate()
 $('#survey').scrollTop=0
 if(mobile.matches&&scrollY>100)window.scrollTo({top:0})
}
function resetFocus(){
 if(site>=0){let pref=preferPhoto;exitSurvey();mode=0;switchMode(0);preferPhoto=pref;refreshPlate();return}

 if(!inFocus)return
 map?.move(mode);inFocus=false
}
function pause(){jump=null;auto=false;hold=0;controls()}
function goto(v){
 let to=Math.max(0,Math.min(last,v))
 pause();resetFocus();goal=to
 if(reduce.matches||Math.abs(to-p)<.025||noGL)setP(to)
 else jump={from:p,to,dur:2.25+.49*(Math.abs(to-p)-1),t:0}
 controls();invalidate()
}
function previous(){goto(Math.ceil((jump?goal:p)-.000001)-1)}
function next(){goto(Math.floor((jump?goal:p)+.000001)+1)}
function toggle(){
 if(auto||jump){pause();return}
 if(p>=last-.000001)setP(0)
 resetFocus();auto=true;hold=Number.isInteger(p)?2.6:0;controls();invalidate()
}
let dragging=false
function frame(now){
 let dt=Math.max(.001,Math.min(.084,(now-lastRendered)*.001))
 requestAnimationFrame(frame)
 if(movie.active()||popup.open||art.open()||document.hidden)return
 const animating=auto||jump||dragging||dirty
 if(!animating&&(!motion||art.active()||now-lastRendered<32))return
 lastRendered=now
 if(jump){
  jump.t+=dt*tempo
  let f=clip(jump.t/jump.dur)
  const to=jump.to,from=jump.from
  if(f>=1){jump=null;setP(to)}else setP(lerp(from,to,ss(0,1,f)))
 }else if(auto){
  if(hold>0)hold=Math.max(0,hold-dt*tempo)
  else {
   let next=Math.min(last,Math.floor(p)+1)
   setP(Math.min(next,p+dt*tempo/(p<1?3.7:p>=5&&p<6?7.25:5.4)))
   if(p===next){hold=4.7;if(p===last)pause()}
  }
 }
 if(motion)time+=dt
 dirty=false
 if(map){
  let out=map.render(p,time,dt)
  angle.style.transform='rotate('+(2.41839+out.angle)+'rad)'
  locate()
  if(out.need)invalidate()
  if(!fine&&perf.length<65&&dt<.083){
   perf.push(dt)
   if(perf.length===65&&perf.slice(8).reduce((a,b)=>a+b)/57>.051)map.adjust()
  }
 }
}
function switchMode(k,point=null,inspecting=false){
 if(!inspecting){exitSurvey();preferPhoto=false}
 if(!map)return
 mode=k;inFocus=!!point;map.move(k,point)
 $$('[data-mode]').forEach(e=>{let on=!art.active()&&+e.dataset.mode===k;e.classList.toggle('active',on);e.setAttribute('aria-pressed',on)})
 refreshPlate();invalidate()
}
function pointYear(t){return Math.round(t/last*10000)/100+'%'}
function hovering(e){
 const rect=scrub.getBoundingClientRect()
 const t=clip((e.clientX-rect.left-9)/(rect.width-18))*last
 bubble.classList.add('active');bubble.style.setProperty('--at',pointYear(t));bubble.textContent=yearAt(t)
}
function openPop(kind){
 if(popup.open)return
 wasRunning=auto;auto=false
 if(kind==='compare'&&noGL)return
 if(kind==='compare'&&map){compare(map,p,time,idx);return}
 openDialog(kind==='compare'?'map':kind,idx,pictures[frameYear(record)],{...record,frameYear:frameYear(record)})
}
function fullscreen(){
 if(document.fullscreenElement)document.exitFullscreen()
 else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>{document.body.classList.toggle('fit');setFull()})
 else {document.body.classList.toggle('fit');setFull()}
}
function setFull(){
 const has=document.fullscreenElement||document.body.classList.contains('fit')
 $('#fullscreen').innerHTML='<i>'+icon(has?'min':'max')+'</i><span>'+(has?'退出全螢幕':'全螢幕')+'</span>'
 $('#fullscreen').setAttribute('aria-label',has?'退出全螢幕':'全螢幕')
 map?.resize();invalidate()
}
function goNorth(){let a=map?.position();if(!a)return;switchMode(2,[a[0],a[1],Math.min(a[2],33),-2.41839,1.485,Math.max(a[5],192)])}
init();miniMap()
const movie=theatre({
 photos:pictures,available:()=>!!map,full:fullscreen,
 release(){lastRendered=performance.now();map?.resize();invalidate()},
 inspect(shot){
  if(!map)return
  pause();exitSurvey();setP(shot.timeline,Math.floor(shot.year+.000001));time=shot.spinTime
  switchMode(0,[...shot.view,shot])
  if(mobile.matches&&scrollY>100)window.scrollTo({top:0})
 }
})
$('#photoMode').onclick=flipPhoto
$('#quality').onclick=quality
stage.addEventListener('pointerdown',interact,{capture:true})
stage.addEventListener('wheel',interact,{passive:true,capture:true})
for(const q of ['#plus','#minus'])$(q).addEventListener('click',interact)
document.addEventListener('plateDismiss',()=>{lastRendered=performance.now();invalidate()})

for(let [i,v] of views.entries()){
 const b=document.createElement('button')
 b.textContent=pad(i+1);b.title=v.name;b.setAttribute('aria-label',v.name)
 b.onclick=()=>inspect(i);$('#places').append(b)
}
$('#inspect').onclick=()=>site===-1?inspect(0):exitSurvey(true)
$('#backStory').onclick=()=>exitSurvey(true)
$('#previousPoint').onclick=()=>inspect(site-1)
$('#nextPoint').onclick=()=>inspect(site+1)
for(let i=0;i<=last*12;i++)$('#ticks').append(document.createElement('i'))
milestones.forEach((y,i)=>{
 let b=document.createElement('button');b.style.left=pointYear(i);b.textContent=y;b.title=chapters[i].title
 b.setAttribute('aria-label',y+' 年，'+chapters[i].title);b.onclick=()=>goto(i);years.appendChild(b)
})
$('#prev').onclick=previous;$('#next').onclick=next;play.onclick=toggle
$('#speed').onclick=()=>{
 tempo=tempo===1?1.5:tempo===1.5?2:tempo===2?.5:1;$('#speed').textContent=tempo+'×'
 $('#speed').setAttribute('aria-label','播放速度 '+tempo+' 倍')
}
scrub.oninput=()=>{pause();resetFocus();setP(+scrub.value)}
let downX=0
scrub.onpointerdown=e=>{downX=e.clientX;pause();dragging=true;hovering(e)}
scrub.onpointerup=e=>{dragging=false;bubble.classList.remove('active');if(Math.abs(p-Math.round(p))<(Math.abs(e.clientX-downX)<3?.118:.008))setP(Math.round(p))}
scrub.onpointercancel=()=>{dragging=false;bubble.classList.remove('active')}
scrub.onpointermove=hovering;scrub.onpointerleave=()=>{if(!dragging)bubble.classList.remove('active')}
$$('[data-mode]').forEach(b=>b.onclick=()=>{
 if(+b.dataset.mode===3&&p>=7){
  inspect(site<0?0:site);interact()
 }else switchMode(+b.dataset.mode)
})
$('#plus').onclick=()=>map?.dolly(.78);$('#minus').onclick=()=>map?.dolly(1.28)
$('#reset').onclick=()=>site<0?switchMode(0):inspect(site)
$('#marks').onclick=()=>{marks=!marks;$('#marks').setAttribute('aria-pressed',marks);$('#marks').title=marks?'隱藏建築標註':'顯示建築標註';invalidate()}
locator.onclick=()=>{pause();switchMode(idx===8?2:1,active.focus)}
$('.compass').onclick=goNorth
$('#fullscreen').onclick=fullscreen;document.addEventListener('fullscreenchange',setFull)
$$('[data-popup]').forEach(b=>b.onclick=()=>openPop(b.dataset.popup))
$('#close').onclick=()=>popup.close()
popup.onclick=e=>{if(e.target===popup){let box=popup.getBoundingClientRect();if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)popup.close()}}
popup.onclose=()=>{map?.resize();if(wasRunning)auto=true;invalidate();controls()}
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey||popup.open||art.open()||movie.active())return
 let key=e.key.toLowerCase()
 if(key==='t'&&!$('#cinemaStart').disabled)movie.open()
 else if(key==='p')flipPhoto()
 else if(key==='e'&&art.active())art.expand()
 else if(key==='q')quality()
 else if(key==='v')$('#inspect').click()
 else if(site>=0&&key==='escape')exitSurvey(true)
 else if(site>=0&&key==='arrowright')inspect(site+1)
 else if(site>=0&&key==='arrowleft')inspect(site-1)
 else if(key==='arrowright'||key==='pagedown')next()
 else if(key==='arrowleft'||key==='pageup')previous()
 else if(key==='home')goto(0)
 else if(key==='end')goto(last)
 else if(key===' ')toggle()
 else if(key==='r')$('#reset').click()
 else if(key==='f')fullscreen()
 else if(key==='c')openPop('compare')
 else if(key==='m')openPop('map')
 else if(key==='s'){motion=!motion;invalidate();$('#announce').textContent=motion?'街景動態已開啟':'街景動態已暫停'}
 else if(key==='escape'&&document.body.classList.contains('fit')){document.body.classList.remove('fit');setFull()}
 else if(key==='+'||key==='='){interact();map?.dolly(.8)}
 else if(key==='-'||key==='_'){interact();map?.dolly(1.25)}
 else return
 e.preventDefault()
})
reduce.addEventListener('change',()=>{motion=!reduce.matches;invalidate()})
sync()
function showStill(i){
 const ph=$('#stillFrame')
 ph.src='stills/'+i+'.jpg'
 ph.alt=chapters[i].year+' 年院舍模型靜態畫面'
 $('#stillYear').textContent=chapters[i].year+' 年　·　靜態預覽'
}
async function start(){
 try{
  $('#cinemaStart').disabled=false
  if(location.hash==='#cinema')movie.open(0,!reduce.matches)
  await document.fonts.ready
  map=await world(stage,'model/campus.glb.gz',invalidate)
  if(location.hash==='#3d')interact()
  $('#filmTo3d').hidden=false
  if(/^#street-[1-7]$/.test(location.hash))inspect(+location.hash.at(-1)-1)
  if(location.hash==='#2022')setP(8)
  refreshPlate();await art.frame(Math.max(0,nowPlate))?.decode();map.render(p,time,2);locate();$('#wait').hidden=true
 }catch(e){
  console.warn('3D unavailable. Using stills.',e.message)
  noGL=true;motion=false;map=null
  $('.viewer').classList.add('staticOnly')
  $('[data-popup="compare"]').hidden=true
  $('#wait').hidden=true
  stage.hidden=true
  showStill(idx);refreshPlate()
  if(/^#street-[1-7]$/.test(location.hash))inspect(+location.hash.at(-1)-1)
  if(location.hash==='#2022')setP(8)
 }
 requestAnimationFrame(frame)
}
start()
