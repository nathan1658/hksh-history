import {$,icon} from './ui.js'
import {chapters} from './history.js'
export function compare(map,p,t,idx){
 const pop=$('#popup'),body=$('#content')
 let a=idx===0?8:idx===6||idx===7?4:Math.max(0,idx-1),b=idx===0?0:idx
 const menu=ch=>chapters.map((v,i)=>'<option value="'+i+'" '+(i===ch?'selected':'')+'>'+v.year+'　'+v.era+'</option>').join('')
 pop.className='compare';$('.kicker').textContent='今昔對照　/　同一機位'
 pop.setAttribute('aria-label','今昔對照')
 body.innerHTML='<div class="selectors"><select id="leftYear" aria-label="左側年代">'+menu(a)+'</select><button id="swap" title="交換左右年代" aria-label="交換左右年代"><i>'+icon('compare')+'</i></button><select id="rightYear" aria-label="右側年代">'+menu(b)+'</select></div><div class="wipe"><canvas id="before"></canvas><canvas id="after"></canvas><div id="scissors"><span>‹　›</span></div><input aria-label="左右拖動比較院舍" id="compareBar" type="range" min="0" max="100" value="50" step=".1"><b class="leftStamp"></b><b class="rightStamp"></b></div><p class="compareNote"></p>'
 pop.showModal();pop.scrollTop=0
 const wipe=$('.wipe'),bar=$('#compareBar'),cy=$('#leftYear'),dy=$('#rightYear')
 function update(){
  wipe.style.setProperty('--cut',bar.value+'%')
  bar.setAttribute('aria-valuetext','左側佔 '+Math.round(+bar.value)+'%')
 }
 function draw(){
  if(!pop.open||pop.className!=='compare')return
  a=+cy.value;b=+dy.value
  const c=chapters[a],d=chapters[b]
  $('.leftStamp').textContent=c.year;$('.rightStamp').textContent=d.year
  const q=Math.max(a,b),lo=Math.min(a,b)
  let angle=q>=6?.41:q>=4?.32:.47
  const cam=q>=6?[lo>=4?-24:0,-10,69,angle,.221,lo===6||q===6?320:286]:q>=4?[lo>=4?-25:0,-13,31,angle,.32,187]:q===3?[27,-16,15,angle,.38,150]:[20,-10,10,angle,.34,96]
  cam[5]*=Math.max(1,(q>=6?.63:1.12)/(wipe.clientWidth/wipe.clientHeight))
  map.paired(a,b,$('#before'),$('#after'),cam,p,t)
  $('.compareNote').textContent=a===b?'選擇另一個年份，即可對照同一位置的院舍。':(q>=7&&lo===4?'第一期的十八層白色大樓上方加建二十層，原有立面也換上藍色玻璃幕牆。':q>=7&&lo===0?'留意馬場旁的院舍高度、庭園範圍和附近住宅密度。':c.topic+'　／　'+d.topic+'。')+' 左右拖動分隔線，兩幅畫面共用相同視角。'
  update()
 }
 bar.addEventListener('input',update)
 for(let e of [cy,dy])e.onchange=draw
 $('#swap').onclick=()=>{let k=cy.value;cy.value=dy.value;dy.value=k;draw()}
 let timer
 function resize(){clearTimeout(timer);timer=setTimeout(draw,180)}
 window.addEventListener('resize',resize)
 pop.addEventListener('close',()=>{clearTimeout(timer);window.removeEventListener('resize',resize);body.replaceChildren()},{once:true})
 draw()
}
