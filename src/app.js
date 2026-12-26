import {door} from './film/door.js'
import {gallery} from './plates.js'
import {views,satellite} from './views.js'
import {periods} from './mini.js'
import {chapters,milestones,yearAt,status,pin} from './history.js'
import {MARK,STEP,stops,stopAt,yearLater,growing,pinLater} from './future.js'
import {idea} from './ideas.js'
import {$,$$,init,miniMap,openDialog,icon,mapLayers} from './ui.js'
import {clip,lerp,ss} from './geo.js'
const reduce=matchMedia('(prefers-reduced-motion: reduce)'),mobile=matchMedia('(max-width:760px)'),phone=matchMedia('(max-width:760px),(max-height:480px) and (orientation:landscape)')
const scrub=$('#scrub'),play=$('#play'),popup=$('#popup'),locator=$('#locator'),label=$('#label'),foot=$('footer'),canvas=$('#campus'),angle=$('.direction'),bubble=$('.bubble')
const pictures=Object.fromEntries([1922,1927,1931,1932,1947,1956,1993,2000,2007,2008,2022].map(k=>[k,'frames/'+k+'.webp']))
const frameYear=c=>pictures[c.year]?c.year:c.archive
const last=chapters.length-1,years=$('#points'),counter=$('.counter b')
// The time bar has two lengths: the history up to 2022, and from there, for whoever asks, the ideas up to 2100. Places on the bar that shows are
// counted in marks, 0 at its beginning; the model knows only p, which goes on after 8.
let later=false
const end=()=>later?stops.length:last,mark=(q=p)=>later?(q-last)/STEP:q,place=u=>later?last+STEP*u:u,dated=q=>q>last?yearLater(q):yearAt(q)
const pad=i=>String(i).padStart(2,'0')
let p=0,idx=-1,notch=-1,mode=0,jump=null,auto=false,tempo=1,hold=0,time=0,motion=!reduce.matches,marks=true,goal=0,fine=true
let lastRendered=-10,wasRunning=false,noGL=false,developed=0,touched=0,ready=false
const pictureBook=gallery()
// Two ways to put the description away, one in the head of each panel, and one way back above the time bar. They are made here and not in the page,
// because a page the browser has kept from before has none.
const folds=['#story','#survey'].map(q=>{
 const b=Object.assign(document.createElement('button'),{className:'fold',title:'收起說明，只看畫面 I',innerHTML:'收起<span>說明</span><i>'+icon('right')+'</i>'})
 b.setAttribute('aria-label','收起說明');b.setAttribute('aria-expanded',true);b.setAttribute('aria-controls',q.slice(1));b.onclick=()=>immerse(true);$(q+' .sectionhead').append(b);return b
})
const unfold=Object.assign(document.createElement('button'),{id:'unfold',title:'顯示說明 I',innerHTML:'<b></b><strong></strong><span>顯示說明<i>'+icon('right')+'</i></span>',onclick:()=>immerse(false)})
unfold.setAttribute('aria-expanded',false);foot.prepend(unfold)
// What the years after 2022 need: the way there and back beside the time bar, the words that go with every picture of them, one more door in the text.
const make=(tag,o,put)=>{const e=Object.assign(document.createElement(tag),o);put(e);return e}
const horizon=make('button',{id:'horizon',onclick:()=>later?homeward():foresee()},e=>$('.sliderwrap').after(e))
const stamp=make('p',{id:'stamp',textContent:MARK,hidden:true},e=>$('.views').append(e)),caveat=make('p',{id:'caveat',textContent:MARK,hidden:true},e=>$('#chapter').after(e))
const onward=make('button',{id:'onward',hidden:true,onclick:()=>later?openPop('sources'):foresee()},e=>$('#facts').after(e))
// Until the file that draws has arrived, the light somebody chooses is noted here and the film has only its door.
let view={light:'dawn'},film=door(),compare
// What needs the finished set stays out of reach until it stands; the time bar and the texts work from the first moment.
const needs=[...$$('.viewer>:is(.views,.compass,.labelLayer,.tools)'),canvas],asks=[$('#inspect'),$('[data-popup="compare"]')]
const reach=(set,pages=set)=>{for(const e of needs)e.inert=!set;for(const b of asks)b.disabled=!pages}
// A picture that is still being asked for keeps the renderer busy; otherwise it finishes the still and rests.
const invalidate=()=>{developed=0}
const announce=t=>{$('#announce').textContent=t}
function quality(){
 if(!ready)return
 fine=!fine;view.smoothMode(!fine)
 const b=$('#quality');b.textContent=fine?'精細':'流暢';b.setAttribute('aria-pressed',fine)
 b.title=fine?'目前為精細模式，按 Q 改用流暢模式':'目前為流暢模式，按 Q 改用精細模式'
 announce(fine?'精細模式':'流暢模式');invalidate()
}
function setLight(name,cut){
 $$('[data-light]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.light===name));if(!ready){view.light=name;return}
 view.setLight(name,{cut:cut||reduce.matches});announce($(`[data-light="${name}"]`).getAttribute('aria-label'));invalidate()
}
function controls(){
 const at=mark(jump?goal:p),done=mark()>=end()-1e-6
 $('#prev').disabled=at<=.00001
 $('#next').disabled=at>=end()-.00001
 let k=auto?'pause':done?'replay':'play'
 if(play.dataset.state!==k+later){play.innerHTML='<i>'+icon(k)+'</i>';play.dataset.state=k+later;play.setAttribute('aria-label',(auto?'暫停':done?'重新播放':'播放')+(later?'未來構想':done&&!auto?'':'院史'))}
}
let edition,record
function showing(p,i){
 if(p>last)return stopAt(p)||chapters[last]
 const sub=periods.find(q=>p>=q[0]&&p<q[1])
 if(!sub)return chapters[i]
 const [,,id,era,title,text,f1,f2,refs,archive,caption]=sub
 const c=chapters[id]
 return {...c,era,title,text,refs,archive:archive||c.archive,caption:caption||c.caption,fields:[f1,f2],year:yearAt(p),note:text+'此段的街景和施工時間分配為示意。'}
}
function sync(force=false){
 const n=Math.max(0,Math.min(end(),Math.floor(mark()+1e-9))),i=later?last:n
 let yr=dated(p)
 function set(name,val){const x=$(name);if(x.textContent!==val)x.textContent=val}
 const c=showing(p,i),fancy=!!c.k,stage=fancy?growing(p)?'構想中的工程':'':status(p);set('#construction',stage);$('#construction').hidden=!stage
 set('#label',(fancy?pinLater(p):pin(p,()=>null)).name)
 set('#year',yr+'');set('#unfold b',yr+'')
 foot.style.setProperty('--pct',100*mark()/end()+'%');foot.style.setProperty('--ratio',mark()/end())
 scrub.value=mark();scrub.setAttribute('aria-valuetext',yr+' 年'+(p>last?'，'+MARK:''))
 record=c
 stamp.hidden=caveat.hidden=!(p>last) // from the first day after 2022 on, whatever the picture shows
 if(n!==notch||force||edition!==c.title){
  idx=i;notch=n;edition=c.title
  set('.era',c.era);counter.textContent=later?c.k?pad(c.k):'起點':pad(i+1);counter.nextSibling.textContent=later&&!c.k?'':' \u00a0/\u00a0 '+pad(later?end():last+1)
  set('#chapter',c.title);set('#unfold strong',(fancy?'構想：':'')+c.title);set('#summary',c.text)
  $('#facts').innerHTML=c.fields.map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('')
  const photo=$('#photo'),yr=frameYear(c)
  photo.src=c.picture||pictures[yr];photo.alt=fancy?c.year+' 年構想圖，非院方規劃':yr+' 年的院舍重構'
  set('#caption',fancy?c.year+' 年構想圖，非院方規劃　·　點圖放大':yr+' 年院舍重構　·　點圖查閱院方史料');announce((fancy?MARK+'。':'')+c.year+' 年，'+c.title)
  $('.archive').setAttribute('aria-label',fancy?'放大構想圖':'院舍重構與院方史料')
  onward.hidden=!fancy&&i<last||!fancy&&later;onward.innerHTML=(fancy?'構想的依據與假設':'<b>未來構想</b><span>由 2022 年</span>看到 2100 年')+'<i>'+icon('right')+'</i>'
  years.querySelectorAll('button').forEach((b,k)=>{b.classList.toggle('current',k===n);b.classList.toggle('passed',k<=n);b.setAttribute('aria-current',k===n?'step':'false')})
  if(!reduce.matches&&!dragging&&i+n>0)$('#update').animate([{opacity:.52},{opacity:1}],{duration:210,easing:'cubic-bezier(.23,1,.32,1)'})
  if(!mobile.matches)$('#story').scrollTop=0
  document.documentElement.dataset.stage=i
  if(noGL)showStill()
 }
 controls();invalidate()
}
function setP(value){p=Math.min(place(end()),Math.max(place(0),value));sync()}
// The name of the building stands above its point. Where it would leave the picture or cover the buttons at the upper left it stands beside
// the point, on the side with room for it; a point behind the buttons has none.
let taken={}
function locate(){
 const [x,y,z]=view.project((record.k?pinLater(p):pin(p,(part,name)=>view.stage.anchor(part,name))).at),[w,h]=view.engine.css,name=label.textContent // the page itself is not asked: in the middle of a picture it would have to be laid out for the answer
 if(taken.name!==name||taken.w!==w||taken.h!==h){
  const b=$('.views');locator.hidden=false;locator.classList.remove('lateral')
  taken={name,w,h,x:b.offsetLeft+b.offsetWidth+7,y:b.offsetTop+b.offsetHeight+7,wide:label.offsetWidth,flat:label.offsetHeight/2,tall:locator.offsetHeight-6}
 }
 const show=marks&&mode<3&&site<0&&z<1&&z>-1&&x>66&&y>6&&y<h-41&&x<w-58&&!(x<taken.x&&y-taken.flat<taken.y)
 locator.hidden=!show
 if(show){
  locator.classList.toggle('lateral',y<132||y-taken.tall<taken.y&&x-taken.wide/2<taken.x)
  locator.classList.toggle('turned',x+taken.wide+46>w)
  locator.style.left=x+'px';locator.style.bottom=(h-y-5.5)+'px'
 }
}
let site=-1,prior=null
function exitSurvey(restore=false){
 if(site<0)return
 site=-1
 $('#story').hidden=false;$('#survey').hidden=$('#observing').hidden=true
 $('#inspect').setAttribute('aria-pressed','false')
 document.body.classList.remove('checking');if(view.rig)view.rig.lock=0
 if(restore&&prior){pause();axis(prior.later);setP(prior.p);setLight(prior.light);switchMode(prior.mode,prior.focus)}
 if(noGL)showStill()
}
function inspect(n){
 if(!ready&&!noGL)return
 if(site<0)prior={p,later,mode,light:view.light,focus:ready&&view.rig.free?view.rig.goal.slice():null}
 const first=site<0;site=(n+views.length)%views.length
 const spot=views[site]
 pause();axis(false);setP(last)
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
 announce('街景對照，第 '+(site+1)+' 個位置，'+spot.name)
 if(noGL){
  $('#stillFrame').src='stills/check'+(site+1)+'.jpg'
  $('#stillFrame').alt=spot.name+' 靜態模型預覽'
  $('#stillYear').textContent='2022 年院舍　·　靜態對照'
 }else{if(first)setLight('day');view.rig.lock=1;switchMode(3,spot.pose,true)} // the panoramas cover 90 degrees across
 $('#survey').scrollTop=0
 if(mobile.matches&&scrollY>100)window.scrollTo({top:0})
}
function pause(){expect('');jump=null;auto=false;hold=0;controls()}
function goto(v){ // v in marks
 const u=Math.max(0,Math.min(end(),v)),to=place(u),far=Math.abs(u-mark())
 pause();if(site>=0){exitSurvey();switchMode(0)}goal=to
 if(reduce.matches||far<.025||!ready)setP(to)
 else jump={from:p,to,dur:2.25+.49*(far-1),t:0}
 controls();invalidate()
}
function previous(){goto(Math.ceil(mark(jump?goal:p)-.000001)-1)}
function next(){goto(Math.floor(mark(jump?goal:p)+.000001)+1)}
// Changing the time bar: the history always ends, and the ideas always begin, with the campus of 2022.
function axis(on){
 if(on===later)return
 later=on;p=on?Math.max(last,p):Math.min(last,p);notch=-1;document.body.classList.toggle('later',on);bar();sync(true)
}
function bar(){
 scrub.max=end();scrub.setAttribute('aria-label',later?'未來構想時間軸，非院方規劃':'院史時間軸');$('#ticks').replaceChildren(...Array.from({length:end()*12+1},()=>document.createElement('i')))
 years.replaceChildren(...(later?[2022,...stops.map(s=>s.year)]:milestones).map((y,i)=>{
  const b=document.createElement('button'),title=(later?i?stops[i-1]:chapters[last]:chapters[i]).title;b.style.left=pointYear(i);b.textContent=y;b.title=title
  b.setAttribute('aria-label',y+' 年，'+title+(later&&i?'，構想':''));b.onclick=()=>goto(i);return b
 }))
 tellHorizon()
}
// The button beside the bar: there, on the way, back.
function tellHorizon(note){
 const busy=FORE.test(ahead);horizon.setAttribute('aria-busy',busy);horizon.title=later?'返回院史 U':'未來構想 U'
 horizon.innerHTML=note||busy?'<b>'+(note||'繪畫中')+'</b><span>'+(note?'請再試一次':'請稍候')+'</span>':later?'<b>返回院史</b><span>1922–2022</span>':'<b>未來構想</b><span>2022–2100</span>'
 horizon.setAttribute('aria-label',horizon.textContent.replace(/(\D)(\d)/,'$1，$2')+(later||note||busy?'':'，非院方規劃'))
}
// The part of the model for those years is a file of its own (LATER, see build.mjs). Until it stands the visitor stays in 2022, and whatever they do
// meanwhile counts more than having asked for it.
let grown=null,tried=0
const grow=()=>grown||=(async()=>{const from='./'+LATER+(tried++?'?'+tried:'');return view.extend(await import(from).catch(e=>{throw Object.assign(e,{absent:true})}))})().catch(e=>{grown=null;throw e})
function foresee(hash='#future'){
 const k=Math.max(1,stops.findIndex(s=>'#'+s.year===hash)+1)
 if(noGL||view.stage?.by.future){axis(true);goto(k);return}
 if(ahead===hash&&grown)return
 expect(hash);if(!ready)return
 announce('正在繪畫未來構想')
 grow().catch(grow).then(()=>{if(ahead===hash)foresee(hash)},async e=>{
  console.warn('The years after 2022 are missing.',e.message);if(ahead!==hash)return
  expect('');if(e.absent&&await globalThis.renew?.(LATER))return
  tellHorizon('未能載入');announce('未來構想未能載入，請再試一次')
 })
}
// Back to 2022 the way it came, then the bar of the history returns.
function homeward(){if(!later)return;goto(0);if(jump)jump.home=true;else axis(false)}
function toggle(){
 if(!ready){goto(mark()>=end()-1e-6?0:Math.floor(mark()+.000001)+1);return} // without moving pictures the chapters are turned one by one
 if(auto||jump){pause();return}
 if(mark()>=end()-.000001)setP(place(0))
 if(site>=0){exitSurvey();switchMode(0)}auto=true;hold=Math.abs(mark()-Math.round(mark()))<1e-6?1.6:0;controls();invalidate()
}
let dragging=false
function frame(now){
 requestAnimationFrame(frame)
 if(!ready||film.active()||popup.open||pictureBook.open()||document.hidden||view.busy)return
 let dt=Math.max(.001,Math.min(.2,(now-lastRendered)*.001)) // down to five pictures a second everything still takes its proper time
 const ride=!!(auto||jump),rested=now-lastRendered>350,busy=ride||dragging||view.k<1||now-touched<2500
 // Nobody is steering: thirty pictures a second are enough for a street, and none once a still has been developed.
 if(!busy&&(motion?now-lastRendered<30:developed>70))return
 lastRendered=now
 if(jump){
  jump.t+=dt*tempo
  let f=clip(jump.t/jump.dur)
  const {to,from,home}=jump
  if(f>=1){jump=null;setP(to);if(home)axis(false)}else setP(lerp(from,to,ss(0,1,f)))
 }else if(auto){
  if(hold>0)hold=Math.max(0,hold-dt*tempo)
  else {
   const u=mark(),next=Math.min(end(),Math.floor(u+1e-9)+1),to=Math.min(next,u+dt*tempo/(later?6.4:p<1?3.7:p>=5&&p<6?7.25:5.4))
   setP(place(to))
   if(to===next){hold=4.2;if(to===end())pause()}
  }
 }
 if(motion)time+=dt
 // The page's own ride through the years is never a jump, however fast. By hand it is one if the bar moves far at once, or after a rest.
 const reach=ride?9:rested?0:Math.max(dragging?.35:0,4*Math.min(dt,.06))
 view.governor.begin();const moving=view.render(p,time,dt,{reach,street:motion,still:!motion&&!busy||!motion&&developed>0});if(busy&&view.engine.going>1)view.governor.end(dt,s=>view.apply(s))
 developed=moving?0:developed+1
 angle.style.transform='rotate('+(-view.heading())+'rad)'
 locate()
}
// Flying and walking: the mouse turns the head while the picture holds it, and these keys, told by their place on the keyboard, come before all others.
// C goes down as well as Ctrl, because browsers on Windows close the page at Ctrl W.
const STEER=new Set(['KeyW','KeyA','KeyS','KeyD','KeyC','Space','ShiftLeft','ShiftRight','ControlLeft','ControlRight'])
const steering=()=>ready&&!!view.rig.pilot&&!popup.open&&!pictureBook.open()&&!film.active()
const holds=()=>document.pointerLockElement===canvas
const grab=()=>{try{canvas.requestPointerLock()?.catch?.(()=>{})}catch{}} // refused: dragging turns the head instead
function letGo(){view.rig?.keys.clear();if(holds())document.exitPointerLock()}
function steerHint(){
 const box=$('#steering'),fly=mode===4;box.hidden=mode<4||!ready;if(box.hidden)return
 box.innerHTML=[['W A S D','移動'],...fly?[['空白鍵','上升'],['Ctrl / C','下降'],['Shift','加速']]:[['Shift','奔跑'],['空白鍵','跳躍']],holds()?['Esc','釋放滑鼠']:['Esc','離開']].map(([k,t])=>'<span><kbd>'+k+'</kbd>'+t+'</span>').join('')+(holds()?'':'<b>點一下畫面，用滑鼠環視</b>')
}
function switchMode(k,pose=null,inspecting=false,cut=false){
 if(!inspecting)exitSurvey()
 mode=k;$$('[data-mode]').forEach(e=>{let on=+e.dataset.mode===k;e.classList.toggle('active',on);e.setAttribute('aria-pressed',on)})
 if(!ready)return
 if(k>3){view.rig.take(k===4?'fly':'walk',{cut:cut||reduce.matches});canvas.focus({preventScroll:true});grab()}
 else{view.rig.move(k,pose,{cut:cut||reduce.matches,time:inspecting?1.5:1.9});letGo()}
 steerHint();invalidate()
}
function pointYear(t){return Math.round(t/end()*10000)/100+'%'}
function hovering(e){
 const rect=scrub.getBoundingClientRect()
 const t=clip((e.clientX-rect.left-9)/(rect.width-18))*end(),q=place(t)
 bubble.classList.add('active');bubble.style.setProperty('--at',pointYear(t));bubble.textContent=dated(q)+(q>last?' 構想':'')
}
// The street can be made to stand still, with the key or, where there is no keyboard, from the help page.
function stir(on=!motion){
 motion=on;const b=$('#stir');if(b){b.textContent=motion?'暫停街景動態':'繼續街景動態';b.hidden=noGL}
 invalidate()
}
function openPop(kind){
 if(popup.open||film.active()||plain.open)return
 if(FORE.test(ahead))expect('')
 letGo()
 wasRunning=auto;auto=false
 if(kind==='compare'){if(ready)compare(view,idx,{stops,words:MARK,at:record.k||0,grow});return}
 openDialog(kind,idx,pictures[frameYear(record)],{...record,frameYear:frameYear(record)},idea(kind,record))
 const book=$('#openBook');if(book)book.onclick=()=>{popup.close();pictureBook.show(idx)}
 if(kind==='help'){stir(motion);$('#stir').onclick=()=>stir()}
}
// The room of the film and its way out are laid out by the style alone: without it there would be sound and nothing to press. So the film waits, and this box
// says why. It is the browser's own and needs no style of ours, so its looks are given here. Whatever the visitor does next puts it away, and a style
// that comes late starts nothing by itself. STYLE is the name build.mjs gave to it.
const styled=()=>getComputedStyle(document.documentElement).getPropertyValue('--room').trim()==='ready'
const plain=document.createElement('dialog'),said=document.createElement('p'),anew=document.createElement('button'),away=document.createElement('button')
plain.id='unstyled';plain.setAttribute('aria-labelledby','unstyledText');said.id='unstyledText';said.setAttribute('role','status');said.style.cssText='margin:0 0 16px;font-size:17px;line-height:1.7'
plain.style.cssText='position:fixed;inset:auto;margin:0;width:300px;max-width:none;height:fit-content;box-sizing:border-box;padding:24px 20px 18px;border:0;border-radius:12px;background:#fbf9f1;color:#103e35;font-family:sans-serif;text-align:center'
for(const b of [anew,away]){b.type='button';b.style.cssText='display:inline-block;width:auto;height:auto;min-width:116px;min-height:48px;margin:4px;padding:0 14px;border:1px solid #103e35;border-radius:24px;font:600 16px/1.2 sans-serif;cursor:pointer;'+(b===anew?'background:#103e35;color:#fbf9f1':'background:none;color:#103e35')}
away.textContent='返回院史';away.onclick=()=>plain.close();plain.append(said,anew,away);document.body.append(plain)
// Without the style the page is several times as wide as a telephone, and the middle of the page is not the middle of the screen.
function centre(){const v=visualViewport;if(plain.open){plain.style.left=v.offsetLeft+Math.max(0,(v.width-plain.offsetWidth)/2)+'px';plain.style.top=v.offsetTop+Math.max(0,(v.height-plain.offsetHeight)/2)+'px'}}
for(const on of ['resize','scroll'])visualViewport.addEventListener(on,centre)
function tellStyle(again){
 const there=styled();said.textContent=there?'畫面樣式已經載入，可以放映。':again?'畫面樣式仍未載入，請稍後再試。':'網頁的畫面樣式未能載入，影片暫時不能放映。';anew.textContent=there?'開始放映':'重新載入';anew.disabled=false;centre()
}
// Asked for past the browser's cache, which would remember a missing file as missing. If the site has other files by now the page starts afresh with those.
async function restyle(){
 if(styled()){plain.close();screen();return}
 anew.disabled=true;said.textContent='正在重新載入';const get=u=>fetch(u,{cache:'reload'}).then(r=>r.ok?r.text():'').catch(()=>'')
 if(await get(STYLE))await new Promise(k=>document.head.append(Object.assign(document.createElement('link'),{rel:'stylesheet',href:STYLE,onload:k,onerror:k})))
 else{const page=await get(location.pathname+location.search);if(page&&!page.includes(STYLE)){location.reload();return}}
 tellStyle(true)
}
anew.onclick=restyle;document.addEventListener('load',e=>{if(plain.open&&!anew.disabled&&e.target.rel==='stylesheet')tellStyle()},true)
// Only one thing lies over the page at a time: whatever is open goes before the next one comes.
function shut(){wasRunning=false;plain.close();if(popup.open)popup.close();if(pictureBook.open())$('#stillViewer').close();if(film.active())film.leave()}
function screen(){
 shut();pause();axis(false);if(alone&&document.activeElement===document.body)unfold.focus({preventScroll:true}) // the film gives the focus back, and its own button is hidden then
 if(!styled()){plain.showModal();tellStyle();return}
 film.open(0,{auto:!reduce.matches})}
// The picture alone: the description and the head of the page step aside, the picture takes the window and the time bar lies over its foot. The year,
// the camera and the light stay as they are. On a telephone the bars of the browser go as well, if it allows that; if not, the window has to do.
let alone=false,wide=false,from=null,top=0 // wide: the browser's full screen was granted to this and ends with it
function immerse(on){
 if(on===alone)return;const held=document.activeElement;if(on){from=held;top=scrollY}
 alone=on;document.body.classList.toggle('alone',on)
 if(!on){
  scrollTo({top,behavior:'instant'});if(held===unfold)(from?.offsetParent?from:folds.find(b=>b.offsetParent))?.focus({preventScroll:true})
  if(wide&&document.fullscreenElement===document.documentElement)document.exitFullscreen().catch(()=>{});wide=false
 }else{
  if(held?.closest('header,aside'))unfold.focus({preventScroll:true})
  if(phone.matches&&!document.fullscreenElement)enlarge({navigationUI:'hide'}).then(()=>{if(alone)wide=true;else document.exitFullscreen().catch(()=>{})},()=>{})
 }
 announce(on?'已收起說明，畫面佔滿視窗':'已顯示說明');invalidate()
}
const enlarge=async o=>{const e=document.documentElement;if(!e.requestFullscreen)throw Error('no full screen');await e.requestFullscreen(o)} // an iPhone has none for pages
function fullscreen(){
 if(phone.matches||!document.fullscreenEnabled)immerse(!alone)
 else if(document.fullscreenElement)document.exitFullscreen()
 else enlarge().catch(()=>immerse(true))
}
function setFull(){
 const has=document.fullscreenElement;if(!has&&wide){wide=false;immerse(false)} // the way back of the telephone, or Esc
 $('#fullscreen').innerHTML='<i>'+icon(has?'min':'max')+'</i><span>'+(has?'退出全螢幕':'全螢幕')+'</span>'
 $('#fullscreen').setAttribute('aria-label',has?'退出全螢幕':'全螢幕')
 invalidate()
}
function goNorth(){if(!ready)return;const g=view.rig.goal;switchMode(2,[g[0],g[1],Math.min(g[2],33),131.4,g[5]>4?Math.max(g[4],48):50,Math.max(g[5],230),36])}
init();miniMap()
const arrived=import('./'+SET).then(set=>{ // SET is the name build.mjs gave to src/set.js
 const wanted=film.active();film.leave();compare=set.compare;view=Object.assign(new set.View(canvas,()=>{touched=performance.now();invalidate()}),{light:view.light});view.onlost=lost
 film=set.theatre({canvas,load:f=>view.load(f),governor:view.governor,
 onOpen(){pause();exitSurvey();letGo();view.away=true;if(view.rig)view.rig.off=true},
 // Back on the page in the year the film had reached, seen from the standard place.
 onClose({p:at}){
  view.away=false;canvas.hidden=noGL;if(at!=null)setP(at);if(!view.live)return
  view.rig.off=false;view.now={...view.to};view.k=1;view.engine.state.race=0;view.engine.invalidate(true) // nothing may keep the light of the film
  if(ready){view.rig.p=p;switchMode(0,null,false,true);view.resize()}else begin()
  lastRendered=touched=performance.now();invalidate()
 }
 })
 if(wanted)screen()
})
arrived.catch(()=>{film.fail();globalThis.renew?.(SET)}) // without that file there is no film either; renew() is in the head of the page
$('#filmStart').onclick=screen
$('#quality').onclick=quality
$$('[data-light]').forEach(b=>b.onclick=()=>setLight(b.dataset.light))
for(let [i,v] of views.entries()){
 const b=document.createElement('button')
 b.textContent=pad(i+1);b.title=v.name;b.setAttribute('aria-label',v.name)
 b.onclick=()=>inspect(i);$('#places').append(b)
}
$('#inspect').onclick=()=>site===-1?inspect(0):exitSurvey(true)
$('#backStory').onclick=()=>exitSurvey(true)
$('#previousPoint').onclick=()=>inspect(site-1)
$('#nextPoint').onclick=()=>inspect(site+1)
$('#prev').onclick=previous;$('#next').onclick=next;play.onclick=toggle
$('#speed').onclick=()=>{
 tempo=tempo===1?1.5:tempo===1.5?2:tempo===2?.5:1;$('#speed').textContent=tempo+'×'
 $('#speed').setAttribute('aria-label','播放速度 '+tempo+' 倍')
}
scrub.oninput=()=>{pause();if(site>=0){exitSurvey();switchMode(0)}setP(place(+scrub.value))}
let downX=0
scrub.onpointerdown=e=>{downX=e.clientX;pause();dragging=true;hovering(e)}
scrub.onpointerup=e=>{dragging=false;bubble.classList.remove('active');const u=mark();if(Math.abs(u-Math.round(u))<(Math.abs(e.clientX-downX)<3?.118:.008))setP(place(Math.round(u)))}
scrub.onpointercancel=()=>{dragging=false;bubble.classList.remove('active')}
scrub.onpointermove=hovering;scrub.onpointerleave=()=>{if(!dragging)bubble.classList.remove('active')}
$$('[data-mode]').forEach(b=>b.onclick=()=>switchMode(+b.dataset.mode))
$('#plus').onclick=()=>view.rig?.dolly(.78);$('#minus').onclick=()=>view.rig?.dolly(1.28)
$('#reset').onclick=()=>{if(mode>3)view.rig.move(mode===4?0:3,null,{cut:true});site<0?switchMode(mode):inspect(site)}
$('#marks').onclick=()=>{marks=!marks;$('#marks').setAttribute('aria-pressed',marks);$('#marks').title=marks?'隱藏建築標註':'顯示建築標註';invalidate()}
locator.onclick=()=>{pause();switchMode(1)}
$('.compass').onclick=goNorth
$('#fullscreen').onclick=fullscreen;document.addEventListener('fullscreenchange',setFull)
$$('[data-popup]').forEach(b=>b.onclick=()=>openPop(b.dataset.popup))
$('#close').onclick=()=>popup.close()
popup.onclick=e=>{if(e.target===popup){let box=popup.getBoundingClientRect();if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)popup.close()}}
popup.onclose=()=>{if(wasRunning)auto=true;lastRendered=performance.now();invalidate();controls()}
document.addEventListener('plateDismiss',()=>{lastRendered=performance.now();invalidate()})
canvas.addEventListener('click',()=>{if(steering()&&!holds())grab()})
document.addEventListener('mousemove',e=>{if(holds()&&steering())view.rig.look(e.movementX,e.movementY)})
document.addEventListener('pointerlockchange',()=>{view.rig?.keys.clear();steerHint()})
for(const [on,what] of [[window,'blur'],[document,'visibilitychange']])on.addEventListener(what,()=>view.rig?.keys.clear())
window.addEventListener('keyup',e=>view.rig?.keys.delete(e.code))
window.addEventListener('beforeunload',e=>{if(steering()&&view.rig.keys.size)e.preventDefault()}) // Ctrl W pressed by whoever flies on and down
window.addEventListener('keydown',e=>{
 if(steering()&&STEER.has(e.code)&&!e.metaKey&&!e.altKey){view.rig.keys.add(e.code);touched=performance.now();invalidate();e.preventDefault();return}
 if(e.ctrlKey||e.metaKey||e.altKey||popup.open||pictureBook.open()||film.active()||plain.open)return
 let key=e.key.toLowerCase()
 if(key==='t')screen()
 else if(key==='q')quality()
 else if(key==='l'){const k=$$('[data-light]').map(b=>b.dataset.light);setLight(k[(k.indexOf(view.light)+1)%k.length])}
 else if(key==='v')$('#inspect').click()
 else if(key==='g'||key==='h'){if(ready)switchMode(key==='g'?4:5)}
 else if(mode>3&&key==='escape')switchMode(0)
 else if(site>=0&&key==='escape')exitSurvey(true)
 else if(site>=0&&key==='arrowright')inspect(site+1)
 else if(site>=0&&key==='arrowleft')inspect(site-1)
 else if(key==='arrowright'||key==='pagedown')next()
 else if(key==='arrowleft'||key==='pageup')previous()
 else if(key==='home')goto(0)
 else if(key==='end')goto(end())
 else if(key==='u')horizon.click()
 else if(key===' '){if(e.target.closest?.('button'))return;toggle()}
 else if(key==='r')$('#reset').click()
 else if(key==='f')fullscreen()
 else if(key==='i')immerse(!alone)
 else if(key==='c')openPop('compare')
 else if(key==='m')openPop('map')
 else if(key==='p'){letGo();pictureBook.show(idx)}
 else if(key==='s'){stir();announce(motion?'街景動態已開啟':'街景動態已暫停')}
 else if(key==='escape'&&alone)immerse(false)
 else if(key==='+'||key==='=')view.rig?.dolly(.8)
 else if(key==='-'||key==='_')view.rig?.dolly(1.25)
 else return
 e.preventDefault()
})
reduce.addEventListener('change',()=>{motion=!reduce.matches;invalidate()})
// A canvas of a new size is empty: it has to be drawn again before the browser shows it.
new ResizeObserver(()=>{if(ready&&!film.active()){view.resize();if(!view.busy)view.render(p,time,0);invalidate()}}).observe($('.viewer'))
function showStill(){
 const ph=$('#stillFrame'),{k,year,picture}=record,yr=k?year:chapters[idx].year
 ph.src=k?picture:'stills/'+idx+'.jpg'
 ph.alt=yr+(k?' 年構想圖，非院方規劃':' 年院舍模型靜態畫面')
 $('#stillYear').textContent=yr+' 年　·　'+(k?MARK:'靜態預覽')
}
function begin(){
 if(ready)return;ready=true;reach(true);view.resize();const want=view.light;view.light='dawn';if(want!=='dawn')setLight(want,true)
 view.rig.p=p;switchMode(mode,null,false,true);view.render(p,time,0);locate();$('#wait').classList.add('gone');setTimeout(()=>{$('#wait').hidden=true},900);lastRendered=performance.now();touched=lastRendered;requestAnimationFrame(frame);if(ahead)visit(ahead)
}
function lost(){
 ready=false;reach(false);if(film.active())film.leave();if(popup.open)popup.close();const w=$('#wait');w.hidden=false;w.classList.remove('gone');w.classList.add('lost');w.style.setProperty('--load','0%');$('#waitText').textContent='顯示卡中斷了三維畫面';$('#again').hidden=false;$('#again').onclick=()=>location.reload()
}
// Addresses that lead straight to one part of the page. #cinema belonged to an earlier film and leads to the present one.
const screening=hash=>hash==='#documentary'||hash==='#cinema'
let ahead='' // an address that needs the finished set, unless the visitor does something else before that
const FORE=new RegExp('^#(future|'+stops.map(s=>s.year).join('|')+')$')
function expect(hash){const was=FORE.test(ahead);ahead=hash;if(was||FORE.test(hash))tellHorizon()}
bar();sync()
function visit(hash){
 if(screening(hash)){if(!film.active())screen();return}
 if(!/^#(2022|street-[1-7])$/.test(hash)&&!FORE.test(hash)){plain.close();if(film.active())film.leave();return}
 shut();if(hash==='#2022'){if(later)homeward();else goto(last)}else if(FORE.test(hash))foresee(hash);else if(ready||noGL)inspect(+hash.at(-1)-1);else ahead=hash
}
async function start(){
 reach(false);visit(location.hash)
 try{
  await Promise.race([document.fonts.ready,new Promise(k=>setTimeout(k,4000))])
  await arrived
  // The film shows its own loading screen; the page behind it wakes up when the film is left.
  await view.load((v,name)=>{const n=Math.round(v*100);$('#wait').style.setProperty('--load',n+'%');$('.loadingline').setAttribute('aria-valuenow',n);if(name)$('#waitText').textContent=name})
  if(film.active())return
  begin()
 }catch(e){
  console.warn('3D unavailable. Using stills.',e.message)
  noGL=true;motion=false;reach(false,true)
  $('.viewer').classList.add('staticOnly')
  $('[data-popup="compare"]').hidden=true
  $('#wait').hidden=true
  canvas.hidden=!$('#reel').contains(canvas)
  showStill()
  if(ahead)visit(ahead)
 }
}
addEventListener('hashchange',()=>{expect('');visit(location.hash)})
start()
