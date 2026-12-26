// Draws the icons of the installed page into docs/icons/: node tools/icons/build.mjs. Needs the installed Google Chrome, or CHROME=/path/to/chrome.
// Three volumes that rise as the hospital did, over the line of the years: the page's own mark, not the emblem of the hospital, because this is no
// publication of the hospital's. A changed picture needs a new name, as every file in docs/ does.
import fs from 'node:fs'
import {chromium} from 'playwright-core'
const PINE='#103e35',DEEP='#0b2f28',GOLD='#ebce8f',IVORY='#faf8f1'
const arch=(x,y,w,h)=>`<path fill="${DEEP}" d="M${x} ${y+h}V${y+w/2}a${w/2} ${w/2} 0 0 1 ${w} 0V${y+h}Z"/>`,rows=(x,y,w,n,step)=>Array.from({length:n},(_,i)=>`<rect fill="${DEEP}" x="${x}" y="${y+i*step}" width="${w}" height="9"/>`).join('')
// room: how much of the picture the drawing takes. Android may cut a circle of 80% out of the icon that is made for it.
const drawing=room=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%"><rect width="512" height="512" fill="${PINE}"/><g transform="translate(256 256) scale(${room}) translate(-256 -256)">
<path fill="${IVORY}" d="M64 268 134 226l70 42v104H64Z"/>${[80,118,156].map(x=>arch(x,296,30,60)).join('')}
<path fill="${IVORY}" d="M214 178h104v194H214Z"/>${rows(230,200,72,5,34)}
<path fill="${GOLD}" d="M328 84h120v288H328Z"/>${rows(346,108,84,8,33)}
<path fill="${GOLD}" d="M64 402h384v10H64z"/><circle cx="388" cy="407" r="27" fill="${PINE}"/><circle cx="388" cy="407" r="18" fill="${GOLD}"/></g></svg>`
const browser=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'}),out=new URL('../../docs/icons/',import.meta.url).pathname;fs.mkdirSync(out,{recursive:true})
for(const [name,size,room] of [['app-192',192,1],['app-512',512,1],['mask-512',512,.7],['touch-180',180,.94]]){
 const p=await browser.newPage({viewport:{width:size,height:size}});await p.setContent('<style>body{margin:0}svg{display:block}</style>'+drawing(room));await p.screenshot({path:out+name+'.png'});await p.close()
}
await browser.close()
