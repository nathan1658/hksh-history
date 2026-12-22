// Walks through the page on a desktop and on a phone, and fails on any script error, missing file or outside request.
//   npm test                      starts its own local server
//   SITE_URL=https://… npm test   checks a published copy
//   CHROME=/path/to/chrome        uses that browser instead of the installed Google Chrome
//   CAPTURE=/path/prefix          saves a picture at every station
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {chromium} from 'playwright-core'
import {server} from '../serve.mjs'
const hosted=process.env.SITE_URL,site=hosted?null:server();if(site){site.listen(0,'127.0.0.1');await once(site,'listening')}
const base=hosted||'http://127.0.0.1:'+site.address().port+'/hksh-history/',CHROME=process.env.CHROME
const browser=await chromium.launch({...(CHROME?{executablePath:CHROME}:{channel:'chrome'}),headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
const t0=Date.now(),say=(...a)=>console.log(((Date.now()-t0)/1000).toFixed(0).padStart(4)+' s ',...a),only=process.argv.slice(2)
// One visit. Every visit gets its own page and its own list of faults, so the visits can run side by side.
async function visit(name,{size,mobile=false,hash=''},walk){
 const p=await browser.newPage({viewport:{width:size[0],height:size[1]},isMobile:mobile,hasTouch:mobile}),faults=[],asked=[];p.setDefaultTimeout(150000)
 p.on('pageerror',e=>faults.push('script error: '+(e.stack||e)));p.on('response',r=>{if(r.status()>=400)faults.push(r.status()+' '+r.url())});p.on('request',r=>asked.push(r.url()))
 p.on('console',m=>{const t=m.text();if(m.type()==='error'&&!/^Failed to load resource/.test(t))faults.push('console: '+t.slice(0,400));else if(/left out|3D unavailable|Film unavailable|atlas is|sheet is full/.test(t))faults.push(t.slice(0,300))})
 const kit={p,asked,say:(...a)=>say(name+':',...a),click:q=>p.locator(q).click(),key:k=>p.keyboard.press(k),text:q=>p.locator(q).textContent(),until:(f,a)=>p.waitForFunction(f,a),
  picture:async n=>{if(process.env.CAPTURE)await p.screenshot({path:process.env.CAPTURE+'-'+name+'-'+n+'.jpg',type:'jpeg',quality:88})},
  // The canvas must hold a real picture: many tones, not one flat colour.
  drawn:async()=>{const n=await p.evaluate(()=>new Promise(done=>{let tries=0;const look=()=>{const c=document.querySelector('#campus'),k=document.createElement('canvas');k.width=96;k.height=48;const g=k.getContext('2d');g.drawImage(c,0,0,96,48);const d=g.getImageData(0,0,96,48).data,set=new Set();for(let i=0;i<d.length;i+=4)set.add((d[i]>>3)+','+(d[i+1]>>3)+','+(d[i+2]>>3));if(set.size>60||++tries>90)done(set.size);else requestAnimationFrame(look)};requestAnimationFrame(look)}));assert(n>60,name+': the canvas shows only '+n+' tones')}}
 try{
  assert.equal((await p.goto(base+hash,{waitUntil:'domcontentloaded'})).status(),200);await walk(kit)
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+': the page scrolls sideways')
  assert.deepEqual(asked.filter(u=>!u.startsWith(base)&&!/^(data|blob):/.test(u)),[],name+': asked another host');assert.deepEqual(faults,[]);say(name+': passed')
 }catch(e){if(faults.length)console.log(name,faults);await kit.picture('failed').catch(()=>{});throw e}finally{await p.close()}
}
const opened=k=>k.until(()=>document.querySelector('#wait').hidden),leftFilm=k=>k.until(()=>document.querySelector('#film').hidden)
const visits={
 async desktop(){await visit('desktop',{size:[1280,800]},async k=>{
  const {p,click,key,text,until,asked,picture}=k;await opened(k);assert(!(await p.locator('.viewer').evaluate(e=>e.classList.contains('staticOnly'))),'WebGL did not start');await k.drawn();await picture('1922')
  assert(!asked.some(u=>/\.(mp4|webm|m4a)$/.test(u)),'film or sound was fetched before it was asked for');k.say('open, '+asked.length+' files')
  await click('#points button:last-child');await until(()=>document.querySelector('#year').textContent==='2022'&&document.querySelector('#points button:last-child').getAttribute('aria-current')==='step');await k.drawn();await picture('2022')
  for(const m of [1,3,2,0]){await click(`[data-mode="${m}"]`);assert.equal(await p.locator(`[data-mode="${m}"]`).getAttribute('aria-pressed'),'true')}
  await click('[data-light="night"]');assert.equal(await p.locator('[data-light="night"]').getAttribute('aria-pressed'),'true');await p.waitForTimeout(3000);await k.drawn();await picture('night')
  k.say('timeline, views and light')
  await click('.archive');assert.match(await p.locator('#content a').first().getAttribute('href'),/^https:\/\//);await key('Escape')
  await click('[data-popup="sources"]');const links=await p.locator('#content a').evaluateAll(l=>l.map(a=>a.href));assert(links.length>3&&links.every(u=>u.startsWith('https://')),'sources need https links');await key('Escape')
  await click('[data-popup="map"]');await key('Escape');await click('[data-popup="help"]');await key('Escape');k.say('dialogs')
 })},
 async street(){await visit('street',{size:[1280,800],hash:'#street-1'},async k=>{
  const {p,click,key,text,until,picture}=k;await opened(k);await until(()=>!document.querySelector('#survey').hidden);assert.match(await p.locator('#sv').getAttribute('href'),/^https:\/\/www\.google\./);await p.waitForTimeout(2500);await k.drawn();await picture('street')
  const first=await text('#siteName');await click('#nextPoint');assert.notEqual(await text('#siteName'),first);await key('Escape');await until(()=>document.querySelector('#survey').hidden);k.say('street comparison')
  await click('[data-popup="compare"]');await until(()=>document.querySelector('#content canvas')&&!document.querySelector('#content .developing, #content .busy'));await picture('compare');await key('Escape');await until(()=>!document.querySelector('#popup').open);await k.drawn();k.say('then and now')
 })},
 async film(){await visit('film',{size:[1280,720]},async k=>{
  const {p,click,key,text,until,asked,picture}=k;await opened(k);await click('#filmStart');await until(()=>document.querySelector('#slate').classList.contains('gone')||!document.querySelector('#slateStart').hidden)
  if(!await p.locator('#slate').evaluate(e=>e.classList.contains('gone')))await click('#slateStart');await until(()=>document.querySelector('#film').classList.contains('running')&&+document.querySelector('#filmSeek').value>.5);k.say('film runs')
  await key('Space');await until(()=>!document.querySelector('#film').classList.contains('running'));assert.equal(await p.locator('#filmParts button').count(),10)
  for(const [t,re] of [[25,/療養院/],[98,/中院啟用/],[208,/平頂/],[231,/一百年後/]]){await p.locator('#filmSeek').evaluate((e,t)=>{e.value=t;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'))},t);await until(s=>new RegExp(s).test(document.querySelector('#subtitle').textContent),re.source);await p.waitForTimeout(400);await k.drawn();await picture('at'+t)}
  await key('c');await key('m');await key('m');assert(asked.some(u=>/audio\/score\./.test(u)),'the score was not fetched');await key('Escape');await leftFilm(k);assert.equal(await text('#year'),'2022');await k.drawn();k.say('chapters, captions, way back')
 })},
 async phone(){await visit('phone',{size:[390,844],mobile:true},async k=>{
  const {p,click,text,until,picture}=k;await opened(k);await k.drawn();await picture('home');assert(await p.locator('#filmStart').isVisible());await click('#next');await until(()=>document.querySelector('#year').textContent==='1927');await k.drawn()
  await click('#filmStart');await until(()=>document.querySelector('#slate').classList.contains('gone')||!document.querySelector('#slateStart').hidden);if(!await p.locator('#slate').evaluate(e=>e.classList.contains('gone')))await click('#slateStart');await until(()=>+document.querySelector('#filmSeek').value>.3);await k.drawn();await picture('film')
  await p.locator('#frame').tap();await click('#filmLeave');await leftFilm(k);await k.drawn();k.say('page and film')
 })},
 // Without WebGL the page must still tell the story with pictures.
 async stills(){await visit('stills',{size:[1280,800],hash:'?tier=none'},async k=>{const {p,click,until,text}=k;await until(()=>document.querySelector('.viewer').classList.contains('staticOnly'));await p.locator('#stillFrame').evaluate(e=>e.decode());await click('#next');await until(()=>/stills\/1\.jpg$/.test(document.querySelector('#stillFrame').src));assert.equal(await text('#year'),'1927')})}
}
let failed=0
try{
 const run=Object.entries(visits).filter(([n])=>!only.length||only.includes(n)),queue=[...run]
 // Two visits at a time: enough to be quick, few enough for a small machine.
 await Promise.all([0,1].map(async()=>{while(queue.length){const [n,f]=queue.shift();try{await f()}catch(e){failed++;console.log('FAILED',n,e.message)}}}))
}finally{await browser.close();site?.closeAllConnections();site?.close()}
console.log(failed?failed+' visits failed':'All visits passed');process.exit(failed?1:0)
