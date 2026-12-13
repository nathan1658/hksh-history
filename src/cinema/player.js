import {$,icon} from '../ui.js'
import {references} from '../history.js'
import {length,chapterAt,chapters,captions,frameAt,two,clock} from './timeline.js'
const miniNames=['創院','中院','南翼','第一期','第二期','垂直加建','幕牆','百周年']
export function theatre({photos,release,inspect,full,available}){
 const dlg=$('#theatre'),v=$('#projection'),board=$('#filmBoard'),rail=$('#filmRail'),seek=$('#filmTime'),toolbar=$('#filmChapters'),file=$('#filmFile'),dimmer=$('#cinemaResume'),button=$('#filmRun'),badge=$('#filmTool')
 const launch=$('#cinemaStart')
 let current=-1,caption=null,waiting=false,mouse=false,resume=false,rate=1,after=null,hideTimer,started=false,token=0
 const at=()=>Math.min(length,Math.max(0,v.currentTime||0))
 const redraw=()=>{
  if(!dlg.open)return
  const t=at(),slug=chapterAt(t),whole=clock(t)
  const cue=captions.findLast(c=>c[0]<=t)
  if(cue!==caption){
   caption=cue
   $('#cueText span').textContent=cue[2]
   $('#cueText strong').textContent=cue[3]
   $('#cueText p').textContent=cue[4]
   $('#filmLine').textContent=cue[4]
  }
  if(!mouse)seek.value=t
  if($('#filmClock b').textContent!==whole)$('#filmClock b').textContent=whole
  rail.style.setProperty('--elapsed',(t*100/length)+'%')
  seek.setAttribute('aria-valuetext',whole+'，'+Math.floor(frameAt(t).year+.000001)+' 年，'+chapters[slug].name)
  if(slug!==current){
   current=slug
   const record=chapters[current]
   $('#filmCurrent').textContent=two(slug+1)+'　'+record.name
   toolbar.querySelectorAll('button').forEach((el,i)=>{el.setAttribute('aria-current',slug===i?'step':'false');el.classList.toggle('seen',i<slug)})
   $('#filmNext').disabled=current===chapters.length-1
   if(!file.hidden)notes()
  }
 }
 function loop(){
  redraw()
  if(!v.paused&&!v.ended&&dlg.open)token=requestAnimationFrame(loop)
 }
 function chrome(){
  const status=v.ended||at()>=length-.009?'replay':v.paused?'play':'pause'
  const label=status==='play'?'播放影片':status==='replay'?'重新播放':'暫停影片'
  button.setAttribute('aria-label',label)
  if(status!==button.dataset.act){
   button.innerHTML=dimmer.innerHTML='<i>'+icon(status)+'</i>';button.dataset.act=status
   dimmer.setAttribute('aria-label',label)
  }
  dimmer.hidden=!v.paused||mouse||!file.hidden||v.readyState<2||(!v.ended&&at()>.1)
  if(v.paused)wake()
 }
 function wake(){
  dlg.classList.remove('tucked')
  clearTimeout(hideTimer)
  if(!v.paused&&file.hidden&&!mouse)hideTimer=setTimeout(()=>{if(!v.paused&&file.hidden&&!mouse&&!matchMedia('(max-aspect-ratio:4/5)').matches&&!$('#rigFoot').matches(':hover')&&!$('#rigTop').matches(':hover'))dlg.classList.add('tucked')},2750)
 }
 function toggle(){
  if(!file.hidden)showFile(false,false)
  if(v.paused){if(v.ended||at()>length-.01)v.currentTime=0;play()}else v.pause()
 }
 function play(){
  v.playbackRate=rate
  v.play().catch(()=>{chrome();wake()})
 }
 function go(t){
  const target=Math.max(0,Math.min(length,t))
  if(!file.hidden)showFile(false,false)
  if(v.readyState>=1)v.currentTime=target
  else after=target
  redraw();chrome();wake()
 }
 function jump(i){
  const next=chapters[Math.min(chapters.length-1,Math.max(0,i))]
  // Find a fully exposed, readable frame when the presenter has paused.
  go(next.t+(v.paused ? .92 : .045))
 }
 function subtitle(){
  const line=$('#filmLine'),cc=$('#filmCC')
  line.hidden=!line.hidden
  cc.setAttribute('aria-pressed',String(!line.hidden))
  wake()
 }
 function sound(){
  v.muted=!v.muted
  const b=$('#filmSound'),label=v.muted?'開啟配樂':'關閉配樂'
  b.setAttribute('aria-pressed',String(!v.muted));b.title=label+' M';b.setAttribute('aria-label',label)
  b.querySelector('i').innerHTML=icon(v.muted?'silence':'sound')
  wake()
 }
 function notes(){
  const rec=chapters[chapterAt(at())],t=at()
  const source=rec.refs.map(n=>{
   const [title,desc,url]=references[n]
   const entry='<b>'+title+'</b><span>'+desc+([3,5,17].includes(n)?'　·　原網址已失效':'')+'</span>'
   return [3,5,17].includes(n)?'<div>'+entry+'</div>':'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+entry+'<i>'+icon('arrowUp')+'</i></a>'
  }).join('')
  const cue=captions.findLast(c=>c[0]<=t)
  $('#filmRecord').innerHTML=`<small>${rec.range}　／　${clock(t)}</small><h2>${rec.name}</h2>
    <div class="filmStill"><img src="${photos[rec.photo]}" alt="${rec.photo} 年馬場定鏡重構"></div>
    <div class="sourceTitle">${rec.photo} 年馬場定鏡重構</div>
    <a class="filmOriginal" target="_blank" rel="noopener noreferrer" href="https://www.hksh.com/A100/timelines/images/${rec.photo}a-tc.jpg">院方原圖　${rec.legend} ↗</a>
    <h3>鏡頭中　／　${cue[2]}</h3><p>${cue[3]}。${cue[4]}</p>
    <h3>院史與工程紀錄</h3><p>${rec.fact}</p>
    <h3>重構範圍</h3><p>${rec.estimate}</p>
    <h3>參考資料</h3><div class="movieRefs">${source}</div><p class="filmDisclaimer">影片以 Blender 重構馬場一側的固定視角，外牆及環境使用 AI 生成材質。實際工期不能按片長推算。院方原圖在養和官方網站開啟，版權屬養和及原權利人。</p>`
  if(rec.photo===1993||rec.photo===2008){
   const bar=document.createElement('div')
   bar.className='filmPair'
   bar.setAttribute('role','group');bar.setAttribute('aria-label','切換加建前後的院方照片')
   const holder=file.querySelector('.filmStill'),img=holder.querySelector('img'),legend=file.querySelector('.sourceTitle')
   holder.before(bar)
   const pair=[[1993,'1993　加建前','第一期開幕時的白色主樓，1993 年'],[2008,'2008　加建後','第三期開幕時的玻璃外牆，2008 年']]
   for(const [year,label,text] of pair){
    const b=document.createElement('button')
    b.textContent=label;b.setAttribute('aria-pressed',String(year===rec.photo))
    b.onclick=()=>{
     for(const btn of bar.children)btn.setAttribute('aria-pressed',String(btn===b))
     img.src=photos[year];img.alt=year+' 年馬場定鏡重構'
     legend.textContent=img.alt
     const ref=file.querySelector('.filmOriginal')
     ref.href='https://www.hksh.com/A100/timelines/images/'+year+'a-tc.jpg'
     ref.textContent='院方原圖　'+text+' ↗'
    }
    bar.appendChild(b)
   }
  }
  file.scrollTop=0
 }
 function showFile(open,restore=true){
  if(open===!file.hidden)return
  file.hidden=!open;dlg.classList.toggle('proofing',open);$('#filmNotes').setAttribute('aria-expanded',String(open))
  if(open){
   resume=!v.paused;v.pause();notes()
   board.inert=true;$('#fileClose').focus({preventScroll:true})
  }else{
   board.inert=false;$('#filmNotes').focus({preventScroll:true});if(resume&&restore)play();resume=false
  }
  wake();chrome()
 }
 function cleanup(){
  v.pause();cancelAnimationFrame(token);clearTimeout(hideTimer)
  if(!file.hidden)showFile(false,false)
  document.body.classList.remove('watching')
  release()
 }
 function close(){if(!dlg.open)return;dlg.close();cleanup()}
 dlg.addEventListener('close',()=>{if(!dlg.open&&document.body.classList.contains('watching'))cleanup()})
 function toSite(){
  const t=at(),s=frameAt(t)
  // The interactive model has its own time scale. Carry over the exact displayed year.
  s.timeline=t>=10&&t<12.1?1.394:s.phase
  close();inspect(s)
 }
 function open(time=null,auto=true){
  if(dlg.open)return
  const start=time??(started&&at()<length-.05?at():0)
  dlg.showModal();document.body.classList.add('watching')
  $('#filmTo3d').hidden=!available()
  if(!v.src){v.preload='auto';v.src='video/timelapse.mp4';v.load()}
  started=true
  go(start)
  if(auto)play()
  wake();button.focus({preventScroll:true});syncFull()
 }
 function syncFull(){
  const f=!!document.fullscreenElement||document.body.classList.contains('fit')
  $('#filmFull').innerHTML='<i>'+icon(f?'min':'max')+'</i>'
  $('#filmFull').setAttribute('aria-label',f?'退出全螢幕':'全螢幕')
 }
 function visibility(){if(document.hidden&&dlg.open)v.pause()}
 for(const [j,c]of chapters.entries()){
  const b=document.createElement('button')
  b.title=clock(c.t)+'　'+c.name;b.setAttribute('aria-label',c.range+' '+c.name)
  b.innerHTML='<span>'+c.range+'</span><b>'+miniNames[j]+'</b>'
  b.onclick=()=>jump(j);toolbar.appendChild(b)
  if(j){const marker=document.createElement('span');marker.style.left=c.t*100/length+'%';$('#filmCutMarks').append(marker)}
 }
 v.addEventListener('play',()=>{cancelAnimationFrame(token);chrome();wake();loop()})
 v.addEventListener('playing',()=>{$('#buffer').hidden=true;chrome()})
 v.addEventListener('pause',()=>{redraw();chrome()})
 v.addEventListener('loadeddata',()=>{$('#buffer').hidden=true;chrome()})
 v.addEventListener('loadedmetadata',()=>{if(after!=null){let dest=after;after=null;go(dest)}})
 v.addEventListener('seeked',()=>{redraw();chrome()})
 v.addEventListener('error',()=>{const msg=$('#buffer');msg.hidden=false;msg.textContent='影片未能載入，請檢查連線，或用 Chrome 或 Safari 開啟網頁。'})
 v.addEventListener('ended',()=>{redraw();chrome();wake()})
 document.addEventListener('visibilitychange',visibility)
 document.addEventListener('fullscreenchange',syncFull)
 dlg.addEventListener('cancel',e=>{e.preventDefault();if(!file.hidden)showFile(false);else close()})
 dlg.addEventListener('click',e=>{if(e.target===dlg&&!file.hidden)showFile(false)})
 dlg.addEventListener('pointermove',wake,{passive:true})
 dlg.addEventListener('pointerdown',wake,{passive:true})
 dlg.addEventListener('focusin',wake)
 window.addEventListener('resize',()=>{if(dlg.open)wake()})
 dlg.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return
  const k=e.key.toLowerCase()
  if(k==='escape'){if(!file.hidden)showFile(false);else close()}
  else if(!file.hidden&&k===' '&&e.target.tagName==='BUTTON'){e.target.click()}
  else if(k==='i')showFile(file.hidden)
  else if(!file.hidden)return
  else if(k===' ')toggle()
  else if(k===','||k==='.'){
   v.pause()
   const frame=Math.floor(at()*24+.0001)+(k==='.'?1:-1)
   go(Math.max(0,Math.min(length*24-1,frame))/24+.001)
  }
  else if(k==='m')sound()
  else if(k==='c')subtitle()
  else if(k==='t')close()
  else if(k==='f')full()
  else if(k==='arrowright')e.shiftKey?jump(current+1):go(at()+5)
  else if(k==='arrowleft')e.shiftKey?jump(current-1):go(at()-5)
  else if(k==='home')go(v.paused ? .92 : 0)
  else if(k==='end')go(v.paused?length-2:length-.05)
  else if(/^[1-8]$/.test(k))jump(+k-1)
  else return
  e.stopPropagation();e.preventDefault();wake()
 })
 seek.addEventListener('pointerdown',e=>{waiting=!v.paused;mouse=true;v.pause();seek.setPointerCapture(e.pointerId);chrome()})
 const endDrag=()=>{if(!mouse)return;mouse=false;if(waiting)play();waiting=false;badge.hidden=true;chrome();wake()}
 for(let evt of ['pointerup','pointercancel','lostpointercapture'])seek.addEventListener(evt,endDrag)
 seek.oninput=()=>go(+seek.value)
 seek.onpointermove=e=>{
  const rect=rail.getBoundingClientRect(),pct=Math.min(1,Math.max(0,(e.clientX-rect.left)/rect.width)),t=pct*length
  badge.hidden=false;badge.style.left=Math.max(86,Math.min(rect.width-86,rect.width*pct))+'px'
  badge.textContent=Math.floor(frameAt(t).year+.000001)+' 年　'+chapters[chapterAt(t)].name
 }
 seek.onpointerleave=()=>{badge.hidden=true}
 $('#filmPrevious').onclick=()=>jump(current-1);$('#filmNext').onclick=()=>jump(current+1)
 $('#filmRate').onclick=()=>{
  rate=rate===1?1.5:rate===1.5?2:rate===2?.5:1
  v.playbackRate=rate;$('#filmRate').textContent=rate+'×'
  $('#filmRate').setAttribute('aria-label','播放速度 '+rate+' 倍')
 }
 button.onclick=toggle
 $('#filmWindow').onclick=()=>{if(dlg.classList.contains('tucked')&&matchMedia('(pointer:coarse)').matches){wake();return}toggle()}
 $('#filmSound').onclick=sound;$('#filmCC').onclick=subtitle
 $('#filmExit').onclick=close;$('#filmTo3d').onclick=toSite
 $('#filmNotes').onclick=()=>showFile(file.hidden);$('#fileClose').onclick=()=>showFile(false)
 $('#filmFull').onclick=()=>{full();syncFull()}
 launch.onclick=()=>open()
 return {open,active:()=>dlg.open}
}
