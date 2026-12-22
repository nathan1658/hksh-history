import {$,$$,icon} from './ui.js'
import {chapters} from './history.js'
import {views} from './views.js'
// The earlier AI pictures, kept as a labelled picture book apart from the measured model.
export function gallery(){
 const shots=Array.from({length:16},(_,i)=>'images/'+(i<9?i:'v'+(i-8))+'.webp')
 let display=-1
 const title=i=>i<9?chapters[i].year+' 年　'+chapters[i].topic:'2022 年　'+views[i-9].name
 const viewer=$('#stillViewer'),img=$('#inspectImage'),panel=$('#imagePan')
 const number=$('#plateTitle')
 function setDisplay(i){
  display=i
  img.src=shots[i];img.alt=title(i)+'，AI 重構圖'
  number.textContent=title(i)
  zoom=1;draw()
 }
 let zoom=1,ax=0,ay=0,grab=null
 const limit=(n,x)=>Math.max(-x,Math.min(x,n))
 function draw(){
  if(zoom===1)ax=ay=0
  ax=limit(ax,Math.max(0,(img.clientWidth*zoom-panel.clientWidth)*.5))
  ay=limit(ay,Math.max(0,(img.clientHeight*zoom-panel.clientHeight)*.5))
  img.style.transform=`translate(${ax}px,${ay}px) scale(${zoom})`
  $('#rate').textContent=Math.round(zoom*100)+'%'
  $('#inPhoto').disabled=zoom>=4;$('#outPhoto').disabled=zoom<=1
  panel.style.cursor=zoom===1?'zoom-in':grab?'grabbing':'grab'
 }
 function magnify(f,u=0,v=0){
  let old=zoom
  zoom=Math.max(1,Math.min(4,f*old))
  ax=(ax-u)*(zoom/old)+u;ay=(ay-v)*(zoom/old)+v
  draw()
 }
 viewer.addEventListener('close',()=>{touches.clear();pinch=null;grab=null;document.dispatchEvent(new Event('plateDismiss'))})
 $('#dismissPlate').onclick=()=>viewer.close()
 $('#inPhoto').onclick=()=>magnify(1.5);$('#outPhoto').onclick=()=>magnify(1/1.5)
 $('#rate').onclick=()=>magnify(1/zoom)
 function step(by){
  const start=display>=9?9:0,size=start?7:9
  setDisplay((size+display-start+by)%size+start)
 }
 $('#lastPlate').onclick=()=>step(-1);$('#nextPlate').onclick=()=>step(1)
 viewer.onkeydown=e=>{
  if(e.key==='ArrowLeft')step(-1)
  else if(e.key==='ArrowRight')step(1)
  else if(e.key==='+'||e.key==='=')magnify(1.5)
  else if(e.key==='-')magnify(1/1.5)
  else if(e.key==='0')magnify(1/zoom)
  else return
  e.preventDefault()
 }
 viewer.addEventListener('click',e=>{if(e.target===viewer)viewer.close()})
 function focal(e){
  let r=panel.getBoundingClientRect()
  return [e.clientX-r.left-r.width*.5,e.clientY-r.top-r.height*.5]
 }
 panel.onwheel=e=>{e.preventDefault();magnify(Math.exp(-.0017*e.deltaY),...focal(e))}
 const touches=new Map()
 let pinch=null
 function span(){
  const [a,b]=[...touches.values()]
  return {x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,d:Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]))}
 }
 panel.onpointerdown=e=>{
  panel.setPointerCapture(e.pointerId)
  touches.set(e.pointerId,focal(e))
  if(touches.size>=2){pinch=span();grab=null;return}
  grab={x:e.clientX,y:e.clientY,u:ax,v:ay,p:e.pointerId}
 }
 panel.onpointermove=e=>{
  if(!touches.has(e.pointerId))return
  touches.set(e.pointerId,focal(e))
  if(pinch&&touches.size>1){
   const m=span()
   ax+=m.x-pinch.x;ay+=m.y-pinch.y
   magnify(m.d/pinch.d,m.x,m.y)
   pinch=m;return
  }
  if(grab&&grab.p===e.pointerId&&zoom>1){ax=grab.u+e.clientX-grab.x;ay=grab.v+e.clientY-grab.y;draw()}
 }
 panel.onpointerup=panel.onpointercancel=e=>{
  touches.delete(e.pointerId)
  if(touches.size<2)pinch=null
  if(e.type==='pointerup'&&grab&&grab.p===e.pointerId&&Math.hypot(e.clientX-grab.x,e.clientY-grab.y)<6){
   magnify(zoom===1?2.2:1/zoom,...focal(e))
  }
  grab=null;draw()
 }
 new ResizeObserver(draw).observe(panel)
 return {show(i){viewer.showModal();setDisplay(Math.max(0,Math.min(shots.length-1,i)))},open:()=>viewer.open}
}
