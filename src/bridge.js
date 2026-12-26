// Published as site.js, the name the script had while its files carried no mark of their own. A browser may have kept a page from that time
// and still ask for it: such a page gets the present files, loses the room of the earlier film and gets the button that took its place.
// It may go once every page from before the change is out of the caches; nothing else asks for it.
{
 const $=q=>document.querySelector(q),add=(tag,o)=>document.head.append(Object.assign(document.createElement(tag),o)),old=$('#slateOld'),word=$('#waitText'),again=$('#again'),first=word.textContent
 $('#theatre')?.remove()
 if(old){old.id='slateBack';old.innerHTML='<i data-i="book"></i>返回院史'}
 const tell=on=>{$('#wait').classList.toggle('lost',on);word.textContent=on?'網頁未能載入':first;again.hidden=!on;again.disabled=false}
 let tried=false
 // The script opens the film only when the style is there, so it comes after it, whether that has arrived or not; both are asked for at once.
 const load=()=>{
  let begun=false;const go=()=>{if(begun)return;begun=true;add('script',{src:'__SITE__',onerror:()=>{if(tried)tell(true);else{tried=true;retry()}}})}
  add('link',{rel:'preload',as:'script',href:'__SITE__'});add('link',{rel:'stylesheet',href:'__STYLE__',onload:go,onerror:go});setTimeout(go,4000)
 }
 // Asked for past the browser's cache, which would remember a missing file as missing. '' when it cannot be had.
 const get=f=>fetch(f,{cache:'reload'}).then(r=>r.ok?r.text():'').catch(()=>'')
 // Once by itself, then for whoever presses the button. A script that could not be had has not run, so the page is set up only once.
 async function retry(){
  again.disabled=true;const now=await get('site.js')
  if(now&&!now.includes('__SITE__'))return location.reload() // the site has moved on, or back: the page starts afresh with that
  const [site]=await Promise.all([get('__SITE__'),get('__STYLE__')]);tell(!site);if(site)load()
 }
 again.onclick=retry
 load()
}
