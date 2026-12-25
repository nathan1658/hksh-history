// Published as site.js, the name the script had while its files carried no mark of their own. A browser may have kept a page from that time
// and still ask for it: such a page gets the present files, loses the room of the earlier film and gets the button that took its place.
// It may go once every page from before the change is out of the caches; nothing else asks for it.
{
 const add=(tag,o)=>document.head.append(Object.assign(document.createElement(tag),o)),old=document.querySelector('#slateOld')
 document.querySelector('#theatre')?.remove()
 if(old){old.id='slateBack';old.innerHTML='<i data-i="book"></i>返回院史'}
 add('link',{rel:'stylesheet',href:'__STYLE__'})
 // Gone again: the site has moved on, or back. If its site.js is another one by now, the page starts afresh with that.
 add('script',{src:'__SITE__',onerror:()=>fetch('site.js',{cache:'reload'}).then(r=>r.ok?r.text():'__SITE__').then(t=>{if(!t.includes('__SITE__'))location.reload()})})
}
