// Two years from exactly the same place: both pictures are developed as finished stills and wiped against each other.
import {$,icon} from './ui.js'
import {chapters} from './history.js'
import {max} from './engine/util.js'
// later: the stops after 2022, the words that go with them, the one that shows (0 for none), and how to get the part of the model they need. They follow the nine chapters in the lists.
export function compare(view,idx,later){
 const pop=$('#popup'),body=$('#content')
 const last=chapters.length-1,all=[...chapters,...later.stops],phase=i=>all[i].p??i
 let a=later.at?last:idx===0?8:idx===6||idx===7?4:Math.max(0,idx-1),b=later.at?last+later.at:idx===0?0:idx,turn=0,shown=''
 const option=(v,i,ch)=>'<option value="'+i+'" '+(i===ch?'selected':'')+'>'+v.year+'　'+v.era+'</option>'
 const menu=ch=>chapters.map((v,i)=>option(v,i,ch)).join('')+'<optgroup label="'+later.words+'">'+later.stops.map((v,i)=>option(v,last+1+i,ch)).join('')+'</optgroup>'
 pop.className='compare';$('.kicker').textContent='今昔對照　/　同一機位'
 pop.setAttribute('aria-label','今昔對照')
 body.innerHTML='<div class="selectors"><select id="leftYear" aria-label="左側年代">'+menu(a)+'</select><button id="swap" title="交換左右年代" aria-label="交換左右年代"><i>'+icon('compare')+'</i></button><select id="rightYear" aria-label="右側年代">'+menu(b)+'</select></div><div class="wipe"><canvas id="before"></canvas><canvas id="after"></canvas><div id="scissors" aria-hidden="true"><span>‹ ›</span></div><input aria-label="左右拖動比較院舍" id="compareBar" type="range" min="0" max="100" value="50" step=".1"><b class="leftStamp"></b><b class="rightStamp"></b><div class="developing" role="status">正在沖曬兩個年代</div></div><p class="compareNote"></p>'
 pop.showModal();pop.scrollTop=0
 const wipe=$('.wipe'),bar=$('#compareBar'),cy=$('#leftYear'),dy=$('#rightYear')
 function update(){
  wipe.style.setProperty('--cut',bar.value+'%')
  bar.setAttribute('aria-valuetext','左側佔 '+Math.round(+bar.value)+'%')
 }
 // Two still-changing pictures must never share the renderer: a new request ends the one before it.
 let queue=Promise.resolve()
 function draw(){
  if(!pop.open||pop.className!=='compare')return
  a=+cy.value;b=+dy.value
  const c=all[a],d=all[b],q=max(a,b),ideas=q>last,lo=Math.min(a,b),w=wipe.clientWidth,h=wipe.clientHeight,k=Math.min(2,devicePixelRatio||1)
  for(const [e,v] of [['.leftStamp',c],['.rightStamp',d]])$(e).innerHTML=v.year+(v.k?'<small>'+later.words+'</small>':'')
  $('.compareNote').textContent=a===b?'選擇另一個年份，即可對照同一位置的院舍。':ideas?c.topic+'　／　'+d.topic+'。2022 年以後的畫面是本頁的構想，並非院方規劃。':(q>=7&&lo===4?'第一期的十八層白色大樓上方加建二十層，原有立面也換上藍色玻璃幕牆。':q>=7&&lo===0?'留意馬場旁的院舍高度、庭園範圍和附近住宅密度。':c.topic+'　／　'+d.topic+'。')+'左右拖動分隔線，兩幅畫面取自同一視角。'
  const key=[a,b,w,h]+'';if(key===shown)return;shown=key
  // [x, y, z, bearing, elevation, distance, field of view]. The tower stands in the middle, so that the line first cuts through it and the old house lies whole beside it.
  const far=max(1,(q>=6?.72:1.2)/(w/h)),pose=ideas?[12,-14,40,294,14,max(1,1.05/(w/h))*250,34]:q>=6?[-22,-22,62,301,8,350*far,32]:q>=4?[4,-14,34,296,10,218*far,34]:q===3?[24,-20,17,290,12,140*far,34]:q===2?[2,-19,14,248,14,104*far,34]:[4,-18,13,297,13,98*far,34]
  const mine=++turn;wipe.classList.add('busy')
  queue=queue.then(async()=>{
   if(mine!==turn||!pop.open)return
   if(ideas){await later.grow();if(mine!==turn||!pop.open)return}
   const ok=await view.develop([{p:phase(a),pose,canvas:$('#before')},{p:phase(b),pose,canvas:$('#after')}],{width:Math.round(w*k),height:Math.round(h*k),alive:()=>mine===turn&&pop.open&&pop.className==='compare'})
   if(ok&&mine===turn)wipe.classList.remove('busy')
  }).catch(e=>{console.warn('Comparison failed',e.message);if(mine===turn)$('.developing').textContent='這部裝置未能完成對照，請稍後再試。'})
  update()
 }
 bar.addEventListener('input',update)
 for(let e of [cy,dy])e.onchange=draw
 $('#swap').onclick=()=>{let k=cy.value;cy.value=dy.value;dy.value=k;draw()}
 let timer
 function resize(){clearTimeout(timer);timer=setTimeout(draw,180)}
 window.addEventListener('resize',resize)
 pop.addEventListener('close',()=>{turn++;clearTimeout(timer);window.removeEventListener('resize',resize);body.replaceChildren()},{once:true})
 draw();update()
}
