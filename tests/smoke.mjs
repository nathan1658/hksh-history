import assert from 'node:assert/strict'
import {once} from 'node:events'
import {chromium} from 'playwright-core'
import {server} from '../serve.mjs'
const hosted=process.env.SITE_URL
const site=hosted?null:server()
if(site){site.listen(0,'127.0.0.1');await once(site,'listening')}
const base=hosted||'http://127.0.0.1:'+site.address().port+'/hksh-history/'
const problems=[]
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
try{
 for(const mobile of [false,true]){
  const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900}})
  p.setDefaultTimeout(45000)
  const requests=[]
  p.on('pageerror',e=>problems.push(String(e)))
  p.on('console',m=>{if(m.type()==='warning')console.log('warning',m.text().slice(0,90))})
  p.on('response',r=>{if(r.status()>=400)problems.push([r.status(),r.url()])})
  p.on('request',r=>requests.push(r.url()))
  const url=base+(mobile?'#cinema':'')
  const page=await p.goto(url,{waitUntil:'domcontentloaded'})
  assert.equal(page.status(),200)
  const click=q=>p.locator(q).click()
  const wait=fn=>p.waitForFunction(fn)
  if(!mobile){
   await wait(()=>document.querySelector('#wait').hidden)
   assert(!(await p.locator('.viewer').evaluate(el=>el.classList.contains('staticOnly'))),'WebGL did not initialise')
   assert(!requests.some(url=>url.endsWith('.mp4')),'Film loaded before requested')
   await p.locator('#photo').evaluate(e=>e.decode())
   await p.locator('#interpretation img').first().evaluate(e=>e.decode())
   console.log('Desktop ready. Initial page requests',requests.length)
   if(process.env.CAPTURE)await p.screenshot({path:process.env.CAPTURE+'-home.jpg'})
   await click('.archive')
   assert.match(await p.locator('#content a').first().getAttribute('href'),/^https:\/\/www.hksh.com\/A100\//)
   await p.keyboard.press('Escape')
   await click('[data-mode="0"]')
   await click('#points button:last-child')
   await wait(()=>document.querySelector('#year').textContent==='2022')
   await click('[data-popup="map"]')
   await p.keyboard.press('Escape')
   await click('#cinemaStart')
  }
  await wait(()=>document.querySelector('#projection').currentTime>.18)
  await p.keyboard.press('Space')
  const v=p.locator('#projection')
  await v.evaluate(media=>media.pause())
  await p.locator('#filmTime').evaluate(el=>{el.value='83';el.dispatchEvent(new Event('input'))})
  await wait(()=>{const el=document.querySelector('#projection');return !el.seeking&&Math.abs(el.currentTime-83)<.07&&el.readyState>=2})
  assert.deepEqual(await v.evaluate(el=>[el.videoWidth,el.videoHeight,el.duration]),[1920,1080,120])
  assert.equal(await p.locator('#filmChapters button').count(),8)
  if(process.env.CAPTURE)await p.screenshot({path:process.env.CAPTURE+(mobile?'-mobile.jpg':'-cinema.jpg')})
  await click('#filmNotes')
  await click('.filmPair button:last-child')
  await p.locator('.filmStill img').evaluate(el=>el.decode())
  assert.match(await p.locator('.filmOriginal').getAttribute('href'),/2008a-tc.jpg$/)
  await click('#fileClose')
  await wait(()=>document.querySelector('#wait').hidden)
  if(!mobile){
   await click('#filmTo3d')
   assert.equal(await p.locator('#year').textContent(),'2006')
  }else await click('#filmExit')
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  assert(requests.every(r=>r.startsWith(base)||r.startsWith('data:')||r.startsWith('blob:')),'Unrequested network destination')
  assert.deepEqual(problems,[])
  console.log('OK',url,'seek to 83 s, sources and controls')
  await p.close()
 }
}finally{
 if(problems.length)console.log(problems)
 await browser.close()
 site?.closeAllConnections()
 site?.close()
}
