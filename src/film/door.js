// The door of the screening room. The file that draws the film arrives after the page; until then this stands in for theatre.js: the room opens at once
// with its title card, and whoever leaves before the film is there has called it off.
import {$} from '../ui.js'
export function door(){
 const room=$('#film');let asked=false,failed=false,from=null,behind=[]
 function regret(){$('#slateBar').hidden=$('#slate small').hidden=true;$('#slateText').textContent='影片未能載入，可以返回院史，逐年觀看圖文。';$('#slateBack').hidden=false;$('#slateBack').focus({preventScroll:true})}
 function open(){
  if(asked)return;asked=true;from=document.activeElement;behind=[...document.body.children].filter(n=>n!==room&&!n.inert);for(const n of behind)n.inert=true
  room.hidden=false;$('#deck').inert=true;document.body.classList.add('screening');if(failed)regret();else room.focus({preventScroll:true})
 }
 function leave(){
  if(!asked)return;asked=false;for(const n of behind)n.inert=false;room.hidden=true;document.body.classList.remove('screening');(from&&from!==document.body&&from.isConnected?from:$('#filmStart')).focus({preventScroll:true})
 }
 $('#filmLeave').onclick=$('#slateBack').onclick=leave
 addEventListener('keydown',e=>{if(asked&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&/^(escape|t)$/i.test(e.key)){leave();e.preventDefault();e.stopImmediatePropagation()}},true)
 return {open,leave,active:()=>asked,fail(){failed=true;if(asked)regret()}}
}
