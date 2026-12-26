// Walks through the page on a desktop and on a phone, and fails on any script error, missing file or outside request.
//   npm test                      starts its own local server
//   npm test -- phone stills      only these visits
//   SITE_URL=https://… npm test   checks a published copy
//   CHROME=/path/to/chrome        uses that browser instead of the installed Google Chrome
//   CAPTURE=/path/prefix          saves a picture at every station
// A machine without a graphics card needs a minute or two to put the set up and about a second for a picture. So the set is built
// only twice, in two browsers side by side and in small windows; whatever needs no renderer is tried on the page without WebGL.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {chromium} from 'playwright-core'
import {server} from '../serve.mjs'
const hosted=process.env.SITE_URL,site=hosted?null:server();if(site){site.listen(0,'127.0.0.1');await once(site,'listening')}
const base=hosted||'http://127.0.0.1:'+site.address().port+'/hksh-history/',CHROME=process.env.CHROME
const launch=()=>chromium.launch({...(CHROME?{executablePath:CHROME}:{channel:'chrome'}),headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
const t0=Date.now(),say=(...a)=>console.log(((Date.now()-t0)/1000).toFixed(0).padStart(4)+' s ',...a),only=process.argv.slice(2)
// One visit. Every visit gets its own browser and its own list of faults, so the visits can run side by side.
async function visit(name,{size,mobile=false,hash='',allow=/^$/,lost=/^$/,script=true,before},walk){
 const browser=await launch(),p=await browser.newPage({viewport:{width:size[0],height:size[1]},isMobile:mobile,hasTouch:mobile,javaScriptEnabled:script}),faults=[],asked=[];p.setDefaultTimeout(400000)
 p.on('pageerror',e=>faults.push('script error: '+(e.stack||e)));p.on('response',r=>{if(r.status()>=400&&!lost.test(r.url()))faults.push(r.status()+' '+r.url())});p.on('request',r=>asked.push(r.url()))
 p.on('console',m=>{const t=m.text();if(allow.test(t))return;if(m.type()==='error'&&!/^Failed to load resource/.test(t))faults.push('console: '+t.slice(0,400));else if(/left out|3D unavailable|Film unavailable|Comparison failed|atlas is|sheet is full/.test(t))faults.push(t.slice(0,300))})
 const kit={p,asked,say:(...a)=>say(name+':',...a),click:q=>p.locator(q).click(),key:k=>p.keyboard.press(k),text:q=>p.locator(q).textContent(),until:(f,a)=>p.waitForFunction(f,a),focus:()=>p.evaluate(()=>document.activeElement.id),
  seen:q=>p.locator(q).isVisible(),picture:async n=>{if(process.env.CAPTURE)await p.screenshot({path:process.env.CAPTURE+'-'+name+'-'+n+'.jpg',type:'jpeg',quality:88})},
  // The canvas must hold a real picture: many tones, not one flat colour. Returns how bright it is, 0 to 255.
  drawn:async()=>{const [n,level]=await p.evaluate(()=>new Promise(done=>{let tries=0;const look=()=>{const c=document.querySelector('#campus'),k=document.createElement('canvas');k.width=96;k.height=48;const g=k.getContext('2d');g.drawImage(c,0,0,96,48);const d=g.getImageData(0,0,96,48).data,set=new Set();let sum=0;for(let i=0;i<d.length;i+=4){set.add((d[i]>>3)+','+(d[i+1]>>3)+','+(d[i+2]>>3));sum+=d[i]*.21+d[i+1]*.72+d[i+2]*.07}if(set.size>60||++tries>90)done([set.size,sum*4/d.length]);else requestAnimationFrame(look)};requestAnimationFrame(look)}));assert(n>60,name+': the canvas shows only '+n+' tones');return level},
  // Every control has to lie inside the window, or nobody can press it.
  within:async q=>{const out=await p.locator(q).evaluateAll(l=>l.filter(e=>e.checkVisibility()).map(e=>[e.id||e.textContent,e.getBoundingClientRect()]).filter(([,r])=>r.left<-1||r.top<-1||r.right>innerWidth+1||r.bottom>innerHeight+1).map(([n])=>n));assert.deepEqual(out,[],name+': outside the window')}}
 try{
  await before?.(p)
  assert.equal((await p.goto(base+hash,{waitUntil:'domcontentloaded'})).status(),200);await walk(kit)
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+': the page scrolls sideways')
  assert.deepEqual(asked.filter(u=>!u.startsWith(base)&&!/^(data|blob):/.test(u)),[],name+': asked another host');assert.deepEqual(asked.filter(u=>/\.mp4$/.test(u)),[],name+': asked for the earlier film');
  assert.deepEqual(asked.filter(u=>/\/later\.|\/stills\/\d{4}/.test(u)),[],name+': asked for years after 2022');assert.equal(await p.locator('#horizon,#stamp,#caveat,#onward').count(),0,name+': something is left of the years after 2022');assert.deepEqual(faults,[]);say(name+': passed')
 }catch(e){if(faults.length)console.log(name,faults);await kit.picture('failed').catch(()=>{});throw e}finally{await browser.close()}
}
const YEARS=['1922','1927','1932','1956','1993','2000','2007','2008','2022'],opened=k=>k.until(()=>document.querySelector('#wait').hidden),leftFilm=k=>k.until(()=>document.querySelector('#film').hidden)
// The film starts by itself after a click; a browser that keeps the sound locked shows a button first.
async function runFilm(k){
 await k.click('#filmStart');await k.until(()=>document.querySelector('#slate').classList.contains('gone')||!document.querySelector('#slateStart').hidden)
 if(!await k.p.locator('#slate').evaluate(e=>e.classList.contains('gone')))await k.click('#slateStart');await k.until(()=>document.querySelector('#film').classList.contains('running')&&+document.querySelector('#filmSeek').value>.3)
}
// Turns the page into one from before its files carried a mark in their names
const former=p=>p.route(u=>u.pathname.endsWith('/hksh-history/'),async r=>{const a=await r.fetch();await r.fulfill({response:a,body:(await a.text()).replace(/<script>[^]*?<\/script>/,'').replace(/ onerror="[^"]*"/g,'').replace(/site\.[0-9a-f]{8}\./g,'site.').replace(/<link rel="(manifest|apple-touch-icon)"[^>]*>|<meta name="(apple-)?mobile-web-app[^>]*>/g,'').replaceAll('slateBack','slateOld').replace('<script type="text/plain"','<dialog id="theatre"></dialog>$&')})})
const visits={
 async desktop(){await visit('desktop',{size:[1000,640]},async k=>{
  const {p,click,key,text,until,asked,picture}=k;await opened(k);assert(!(await p.locator('.viewer').evaluate(e=>e.classList.contains('staticOnly'))),'WebGL did not start');await k.drawn();await k.within('header button,footer button');await picture('1922')
  assert(!asked.some(u=>/\.(mp4|webm|m4a)$/.test(u)),'film or sound was fetched before it was asked for');k.say('open, '+asked.length+' files')
  await click('#points button:last-child');await until(()=>document.querySelector('#year').textContent==='2022'&&document.querySelector('#points button:last-child').getAttribute('aria-current')==='step');await k.drawn();await picture('2022')
  for(const m of [1,3,2,0]){await click(`[data-mode="${m}"]`);assert.equal(await p.locator(`[data-mode="${m}"]`).getAttribute('aria-pressed'),'true')}
  // Flying and walking take the space bar for themselves: neither the year nor the player may notice.
  await k.within('.modes button');const pressed=m=>p.locator(`[data-mode="${m}"]`).getAttribute('aria-pressed'),playing=()=>p.locator('#play').getAttribute('aria-label'),before=[await text('#year'),await playing()]
  await click('[data-mode="4"]');assert.equal(await pressed(4),'true');assert(await k.seen('#steering'),'no word about the keys');assert.equal(await k.focus(),'campus')
  for(const c of ['Space','ControlLeft','KeyW','KeyC']){await p.keyboard.down(c);await p.waitForTimeout(400);await p.keyboard.up(c)}
  await k.drawn();await picture('fly');await key('h');assert.equal(await pressed(5),'true');await p.keyboard.down('KeyW');await p.waitForTimeout(400);await p.keyboard.up('KeyW');await k.drawn();await picture('walk')
  assert.deepEqual([await text('#year'),await playing()],before,'steering moved the time bar');await key('Escape');if(await pressed(0)!=='true')await key('Escape');assert.equal(await pressed(0),'true');assert(!await k.seen('#steering'));k.say('flying and walking')
  await click('[data-light="night"]');assert.equal(await p.locator('[data-light="night"]').getAttribute('aria-pressed'),'true');await p.waitForTimeout(3000);await k.drawn();await picture('night');k.say('timeline, views and light')
  await click('.archive');assert.match(await p.locator('#content a').first().getAttribute('href'),/^https:\/\//);await key('Escape')
  await click('[data-popup="sources"]');const links=await p.locator('#content a').evaluateAll(l=>l.map(a=>a.href));assert(links.length>3&&links.every(u=>u.startsWith('https://')||u.startsWith(base)),'sources need https links')
  for(const who of ['OpenStreetMap','Overture','Shi','ESA WorldCover','Mapzen','Meta','Poly Haven','Holm','Brosowsky','Collins','Versilian','Wen'])assert((await text('#content')).includes(who),'no credit for '+who)
  await key('Escape');await click('[data-popup="map"]');await key('Escape');await click('[data-popup="help"]')
  // The street can be made to stand still; the camera has to go where it is sent all the same.
  await click('#stir');await key('Escape');const needle=await p.locator('.direction').evaluate(e=>e.style.transform);await click('[data-mode="1"]')
  await until(was=>document.querySelector('.direction').style.transform!==was,needle);await key('s');await click('[data-mode="0"]');k.say('dialogs, still street')
  await click('#inspect');await until(()=>!document.querySelector('#survey').hidden);assert.match(await p.locator('#sv').getAttribute('href'),/^https:\/\/www\.google\./);await p.waitForTimeout(2500);await k.drawn();await picture('street')
  const first=await text('#siteName');await click('#nextPoint');assert.notEqual(await text('#siteName'),first);await key('Escape');await until(()=>document.querySelector('#survey').hidden);k.say('street comparison')
  await click('[data-popup="compare"]');await until(()=>{const w=document.querySelector('#content .wipe');return w&&!w.classList.contains('busy')});await p.waitForTimeout(700);for(const q of ['#leftYear','#rightYear'])assert.deepEqual(await p.locator(q+' option').evaluateAll(l=>l.map(o=>o.textContent.slice(0,4))),YEARS);assert.equal(await p.locator('#content optgroup').count(),0);await picture('compare');await key('Escape');await until(()=>!document.querySelector('#popup').open);await k.drawn();k.say('then and now')
  await runFilm(k);assert(await p.locator('header').evaluate(e=>e.inert),'the page behind the film can still be reached');k.say('film runs')
  await key('Space');await until(()=>!document.querySelector('#film').classList.contains('running'));assert.equal(await p.locator('#filmParts button').count(),10);await k.within('#film button')
  for(const [t,re] of [[25,/療養院/],[98,/中院啟用/],[202,/平頂/],[208,/淡藍色的玻璃/],[231,/一百年後/]]){await p.locator('#filmSeek').evaluate((e,t)=>{e.value=t;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'))},t);await until(s=>new RegExp(s).test(document.querySelector('#subtitle').textContent),re.source).catch(async e=>{throw Error('second '+t+' should say '+re+' but says: '+await text('#subtitle'),{cause:e})});await p.waitForTimeout(400);const level=await k.drawn();await picture('at'+t)
   // The jump leads from a bright morning into an evening: nothing may keep the light of the shot before.
   if(t===231)assert(level<110,'the evening of 2022 is as bright as day: '+level.toFixed(0))}
  await key('c');await key('m');await key('m');assert(asked.some(u=>/audio\/score\./.test(u)),'the score was not fetched');await key('Escape');await leftFilm(k);assert.equal(await text('#year'),'2022');assert.equal(await k.focus(),'filmStart');await k.drawn();k.say('chapters, captions, way back')
  await p.evaluate(()=>{location.hash='#cinema'});await until(()=>document.querySelector('#film').classList.contains('running'));await click('#filmLeave');await leftFilm(k);k.say('the earlier address opens the film')
  await p.evaluate(()=>{location.hash='#2065'});await until(()=>document.querySelector('#year').textContent==='2022'&&document.querySelector('#points .current').textContent==='2022');assert.equal(await p.evaluate(()=>location.hash),'#2022');await k.drawn();await picture('2065');k.say('the address of 2065 leads to 2022')
  // Played on from 2008 the history comes to rest in 2022.
  await click('#prev');await until(()=>document.querySelector('#points .current').textContent==='2008'&&+document.querySelector('#scrub').value===7);await click('#speed');await click('#speed');await click('#play');await until(()=>document.querySelector('#play').dataset.state==='replay');assert.deepEqual([await text('#year'),await p.locator('#scrub').inputValue(),await playing()],['2022','8','重新播放']);k.say('played to the end')
 })},
 async phone(){await visit('phone',{size:[390,700],mobile:true},async k=>{
  const {p,click,text,until,picture}=k
  // Opened and left again while the set is still being built: the page has to come to life all the same.
  await click('#filmStart');await k.within('#filmLeave');await click('#filmLeave');await leftFilm(k);assert.equal(await k.focus(),'filmStart');await opened(k);await k.drawn();await picture('home');k.say('film left while loading, page opened')
  assert(await k.seen('#filmStart'));await click('#next');await until(()=>document.querySelector('#year').textContent==='1927');await k.drawn();k.say('next chapter')
  // The picture alone: it takes the whole window in its true proportions, can be turned everywhere, and gives way again to the same year and place.
  const size=()=>p.evaluate(async()=>{await new Promise(k=>requestAnimationFrame(()=>requestAnimationFrame(k)));const c=document.querySelector('#campus'),r=c.getBoundingClientRect();return {css:[r.left,r.top,r.width,r.height],stretch:c.width/c.height/(r.width/r.height)}}),usual=await size()
  await p.locator('#story .fold').tap();await until(()=>document.querySelector('#campus').clientHeight===innerHeight&&document.querySelector('#campus').clientWidth===innerWidth);const full=await size();assert.deepEqual(full.css.slice(0,2),[0,0]);assert(Math.abs(full.stretch-1)<.01,'the picture is stretched')
  assert(!await k.seen('header')&&!await k.seen('#story'));await k.within('.viewer button,footer button');await k.drawn();await picture('alone');const north=await p.locator('.direction').evaluate(e=>e.style.transform);const y=await p.evaluate(()=>[300,360,420,240].find(y=>document.elementFromPoint(120,y).id==='campus'));await p.mouse.move(120,y);await p.mouse.down();await p.mouse.move(220,y+20,{steps:4});await p.mouse.up();await until(was=>document.querySelector('.direction').style.transform!==was,north)
  await p.locator('#unfold').tap();await until(()=>!document.body.classList.contains('alone'));assert.deepEqual((await size()).css,usual.css);assert.equal(await text('#year'),'1927');assert(await k.seen('#story'));await k.drawn()
  // Put away once more in the very moment in which the browser ends its full screen: it stays put away.
  const alone=()=>p.evaluate(()=>document.body.classList.contains('alone'));await p.locator('#story .fold').tap();await until(()=>document.fullscreenElement);await p.evaluate(()=>{const end=()=>{if(document.fullscreenElement)return;window.removeEventListener('fullscreenchange',end,true);document.querySelector('#story .fold').click()};window.addEventListener('fullscreenchange',end,true)})
  await p.locator('#unfold').tap();await p.waitForTimeout(900);assert(await alone(),'undone by the end of the full screen before');await p.locator('#unfold').tap();await until(()=>!document.fullscreenElement);assert(!await alone());k.say('the picture alone and back')
  await runFilm(k);await k.drawn();k.say('film runs');await k.within('#film button');await picture('film')
  // On its side a telephone keeps the edge with the camera for itself: the last chapter stays clear of it.
  {const c=await p.context().newCDPSession(p),edge=(top,right,bottom,left)=>c.send('Emulation.setSafeAreaInsetsOverride',{insets:{top,right,bottom,left}});await edge(0,47,21,47);await p.setViewportSize({width:844,height:390});await p.waitForTimeout(300);const [right,text]=await p.evaluate(()=>{const b=document.querySelector('#filmParts').lastChild;return [Math.max(...[...b.children].filter(e=>e.checkVisibility()).map(e=>e.getBoundingClientRect().right)),b.innerText]});assert(/^終/.test(text)&&right<=797,'the last chapter reaches to '+right);await edge(0,0,0,0);await p.setViewportSize({width:390,height:700})}
  // Chrome's sound may say it runs while its clock stands: the picture has to go on, and the sound to be started afresh.
  await p.evaluate(()=>{const d=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'currentTime'),s=AudioContext.prototype.suspend;let held=true,at;Object.defineProperty(HTMLMediaElement.prototype,'currentTime',{configurable:true,get(){return held?at??=d.get.call(this):d.get.call(this)},set(v){if(held)at=v;d.set.call(this,v)}});AudioContext.prototype.suspend=function(){held=false;return s.call(this)}})
  await p.waitForFunction(t=>+document.querySelector('#filmSeek').value>t+1.5,await p.evaluate(()=>+document.querySelector('#filmSeek').value),{timeout:30000});k.say('film goes on although its sound had stopped');await p.locator('#frame').tap();await click('#filmLeave');await leftFilm(k);await k.drawn();k.say('way back')
  // On its side, with the picture: a finger finds the years, and every button is on the screen.
  await p.setViewportSize({width:844,height:390});for(const y of ['1922','1956','2022']){await p.locator('#points button',{hasText:y}).tap();await until(y=>document.querySelector('#points .current').textContent===y&&document.querySelector('#year').textContent===y,y)}await k.within('.viewer button,footer button,header button');await k.drawn();await picture('side');await p.setViewportSize({width:375,height:300});await k.within('.views button,footer button');await picture('375x300');await p.setViewportSize({width:390,height:700});k.say('on its side')
  // The graphics card is taken away in the moment the picture changes its size: no error, a word about it, and the way to begin again.
  await p.locator('#story .fold').tap();await p.evaluate(()=>{document.querySelector('#campus').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()});await until(()=>document.querySelector('#again').checkVisibility());await p.waitForTimeout(900);await k.within('#again');k.say('graphics card lost')
 })},
 // Years after 2022, which this page once made up. Their addresses lead to 2022, whether typed in, followed on the page or met on the way back and forward,
 // and nothing speaks of those years any more.
 async bygone(){await visit('bygone',{size:[390,844],mobile:true,hash:'?tier=none#2065',allow:/^(3D|Film) unavailable/},async k=>{
  const {p,until,text,key}=k,OLD=['future','2035','2050','2065','2080','2100'],go=h=>p.evaluate(h=>{location.hash=h},h),length=()=>p.evaluate(()=>history.length)
  const settled=async()=>{await until(()=>document.querySelector('#year').textContent==='2022'&&/\/stills\/8\.jpg$/.test(document.querySelector('#stillFrame').src)&&location.hash==='#2022');assert.deepEqual([await text('#story .counter'),await text('#chapter'),await text('#points .current'),await p.locator('#scrub').inputValue(),await p.evaluate(()=>location.search)],['09 \u00a0/\u00a0 09','百年院舍，同一山坡','2022','8','?tier=none'])}
  const start=async()=>{await key('Home');await until(()=>document.querySelector('#year').textContent==='1922')}
  await settled();await k.picture('2065');for(const h of OLD){await p.goto('about:blank');await p.goto(base+'?tier=none#'+h);await settled()}
  for(const h of OLD){await start();const n=await length();await go(h);await settled();assert.equal(await length(),n+1)}
  for(const way of ['goBack','goBack','goForward','goBack','goForward','goForward']){await start();await p[way]();await settled()}
  // The time bar ends there, and the key of those years has no meaning.
  assert.equal(await p.locator('#scrub').getAttribute('max'),'8');assert(await p.locator('#next').isDisabled());for(const q of ['ArrowRight','End','u'])await key(q);await p.locator('#scrub').evaluate(e=>{e.value=99;e.dispatchEvent(new Event('input'))});await settled();assert.deepEqual(await p.locator('#points button').allTextContents(),YEARS)
  const silent=async where=>assert(!/構想|未來|非院方規劃/.test(await p.evaluate(()=>document.documentElement.innerHTML)),where+' speaks of the years after 2022');await silent('the page')
  for(const q of ['sources','help','map','archive']){await p.locator('[data-popup="'+q+'"]').first().tap();await silent(q);await p.locator('#close').tap()}
  await p.locator('#story .fold').tap();await k.within('footer button,#unfold');assert(await p.evaluate(()=>document.querySelector('.mapcopy').getBoundingClientRect().bottom<=document.querySelector('footer').getBoundingClientRect().top),'the map credit lies on the time bar');await k.picture('alone');await p.locator('#unfold').tap()
  await go('street-7');await until(()=>!document.querySelector('#survey').hidden);assert.equal(await text('#siteIndex'),'07 / 07');await go('2100');await settled();assert(await k.seen('#story'))
  await p.goto('about:blank');await p.goto(base+'?tier=none');await until(()=>document.querySelector('.viewer').classList.contains('staticOnly'));assert.equal(await text('#year'),'1922')
 })},
 // Windows so small that the years need a row of their own, and telephones on their side: a finger on the middle of a year finds that year.
 async small(){await visit('small',{size:[320,256],mobile:true,hash:'?tier=none',allow:/^3D unavailable/},async k=>{
  const {p,until,text}=k,years=async()=>{for(const b of await p.locator('#points button').all()){const [year,x,y]=await b.evaluate(e=>{const g=document.createRange();g.selectNodeContents(e);const r=g.getBoundingClientRect();return [e.textContent,r.x+r.width/2,r.y+r.height/2]});await p.touchscreen.tap(x,y);await p.waitForTimeout(40);assert.deepEqual([await text('#year'),await text('#points .current')],[year,year])}}
  await until(()=>document.querySelector('.viewer').classList.contains('staticOnly'))
  for(const [width,height] of [[320,256],[375,300],[390,320],[430,320],[568,320],[640,360],[740,360],[844,390]]){await p.setViewportSize({width,height});for(const q of ['#story .fold','#unfold']){await years();await k.within('footer button');if(q==='#unfold')await k.picture(width+'x'+height);await p.locator(q).evaluate(e=>e.scrollIntoView());await p.locator(q).tap()}}
 })},
 // The style of the page cannot be had. The film, whose way out it lays out, waits behind a box of the browser's own, and nothing starts by itself later on.
 async bare(){let none=true;await visit('bare',{size:[390,844],mobile:true,hash:'?tier=none#cinema',allow:/^(3D|Film) unavailable/,lost:/\/site\.[0-9a-f]{8}\.css$/,before:p=>p.route(/\/site\.[0-9a-f]{8}\.css$/,r=>none?r.fulfill({status:404}):r.continue())},async k=>{
  const {p,until,text,asked}=k,box=()=>p.evaluate(()=>document.querySelector('#unstyled').open),film=()=>k.seen('#film'),press=async name=>{const b=p.locator('#unstyled button',{hasText:name}),r=await b.boundingBox(),v=await p.evaluate(()=>[visualViewport.width,visualViewport.height]);assert(r.x>=0&&r.y>=0&&r.x+r.width<=v[0]&&r.y+r.height<=v[1]&&r.height>=44,name+' is not on the screen');await b.tap()}
  await until(()=>document.querySelector('#unstyled')?.open);assert(await p.locator('#film').evaluate(e=>e.hidden));await k.picture('asked');await press('返回院史');assert(!await box())
  await p.evaluate(()=>document.querySelector('#filmStart').click());assert(await box());await k.key('Escape');assert(!await box());await p.evaluate(()=>{location.hash='#main'});await p.evaluate(()=>{location.hash='#documentary'});await until(()=>document.querySelector('#unstyled').open);await p.evaluate(()=>history.back());await until(()=>!document.querySelector('#unstyled').open)
  await k.key('t');await press('重新載入');await until(()=>/仍未/.test(document.querySelector('#unstyledText').textContent));none=false;await press('重新載入');await until(()=>/已經/.test(document.querySelector('#unstyledText').textContent));await p.waitForTimeout(300);assert(await p.locator('#film').evaluate(e=>e.hidden),'the film started by itself');assert(!asked.some(u=>/audio/.test(u)))
  await press('開始放映');assert(!await box()&&await film());await k.within('#filmLeave');await p.locator('#filmLeave').tap();assert(!await film());await p.locator('[data-popup="help"]').tap();assert(await k.seen('#popup'));await p.locator('#close').tap()
 })},
 // Without WebGL the page must still tell the story with pictures, and the film has to lead back to them.
 async stills(){await visit('stills',{size:[1280,800],hash:'?tier=none',allow:/^(3D|Film) unavailable/},async k=>{
  const {p,click,until,text}=k;await until(()=>document.querySelector('.viewer').classList.contains('staticOnly'));await p.locator('#stillFrame').evaluate(e=>e.decode());await click('#next');await until(()=>/stills\/1\.jpg$/.test(document.querySelector('#stillFrame').src));assert.equal(await text('#year'),'1927')
  await click('#filmStart');await until(()=>!document.querySelector('#slateBack').hidden);await click('#slateBack');await leftFilm(k);assert(await k.seen('#stillFrame'));assert.equal(await text('#year'),'1927')
 })},
 // #cinema was the address of an earlier film. It leads to the present one, or back to the pictures where that cannot be drawn.
 async legacy(){await visit('legacy',{size:[1280,800],hash:'?tier=none#cinema',allow:/^(3D|Film) unavailable/},async k=>{
  const {p,click,until}=k,refused=()=>until(()=>!document.querySelector('#film').hidden&&!document.querySelector('#slateBack').hidden);await refused();await click('#slateBack');await leftFilm(k);assert(await k.seen('#stillFrame'));assert(await k.seen('#story'))
  await p.waitForTimeout(500);assert(!await k.seen('#film'),'the film opened again by itself')
  await p.evaluate(()=>{location.hash='#documentary'});await refused();await click('#filmLeave');await leftFilm(k);await p.evaluate(()=>{location.hash='#cinema'});await refused();await click('#slateBack');await leftFilm(k)
 })},
 // A page the browser has kept from before the files carried a mark in their names: it still has the button of the earlier film and asks for site.js.
 async kept(){await visit('kept',{size:[390,700],mobile:true,hash:'?tier=none#cinema',allow:/^(3D|Film) unavailable/,
  before:former},async k=>{
  const {p,click,until,text}=k;assert.equal(await p.locator('script[src="site.js"]').count(),1,'the page is not one from before');await until(()=>document.querySelector('#slateBack')?.checkVisibility());await k.within('#film button');await click('#slateBack');await leftFilm(k)
  await click('#next');await until(()=>document.querySelector('#year').textContent==='1927');assert.equal(await p.locator('#theatre').count(),0);assert.match(await text('#chapter'),/./)
 })},
 // The same page while the files behind site.js cannot be had: it says so, a try in vain changes nothing, and once they are back one tap is enough.
 async cut(){let none=true;await visit('cut',{size:[390,844],mobile:true,hash:'?tier=none',allow:/^3D unavailable/,lost:/\/site\.[0-9a-f]{8}\.js$/,
  before:async p=>{await former(p);await p.route(/\/site\.[0-9a-f]{8}\.js$/,r=>none?r.fulfill({status:404}):r.continue())}},async k=>{
  const {p,click,until}=k,offered=()=>until(()=>document.querySelector('#again').checkVisibility()&&!document.querySelector('#again').disabled);await offered();await k.within('#again');await k.picture('offered');await click('#again');await p.waitForTimeout(300);await offered()
  none=false;await p.locator('#again').dblclick();await until(()=>document.querySelector('.viewer').classList.contains('staticOnly'));assert(!await k.seen('#wait'));assert.equal(await p.locator('#points button').count(),9,'the page was set up twice');await click('#next');await until(()=>document.querySelector('#year').textContent==='1927')
 })},
 // The text font is late. The film's address opens its room all the same, at once and alone; whoever leaves it, or goes back, has called the film off.
 async late(){let free;const gate=new Promise(k=>free=k);await visit('late',{size:[390,844],mobile:true,hash:'?tier=none#cinema',allow:/^(3D|Film) unavailable/,before:p=>p.route(/\/fonts\/song\.woff2$/,async r=>{await gate;await r.continue()})},async k=>{
  const {p,until}=k,film=()=>k.seen('#film'),leave=()=>p.locator('#filmLeave').tap(),shown=on=>until(on=>document.querySelector('#film').hidden!==on,on);await shown(true);assert(await p.locator('header').evaluate(e=>e.inert));await leave();assert(!await film())
  await p.evaluate(()=>{location.hash='#main'});await p.evaluate(()=>{location.hash='#documentary'});await shown(true);await p.evaluate(()=>history.back());await shown(false)
  await p.locator('[data-popup="help"]').tap();assert(await k.seen('#popup'));free();await until(()=>document.querySelector('.viewer').classList.contains('staticOnly'));await p.waitForTimeout(400);assert(!await film(),'the film came by itself');await p.locator('#close').tap();assert(!await k.seen('#popup'))
 })},
 // The site has moved on and the files a kept page names are gone: it is fetched anew by itself. If a file is missing altogether the page says so, and stops there.
 async gone(){let pages=0,none=false;const mine=u=>u.pathname.endsWith('/hksh-history/')
  await visit('gone',{size:[1280,800],hash:'?tier=none',allow:/^3D unavailable/,lost:/\/site\.[0-9a-f]{8}\.js$/,before:async p=>{
   await p.route(mine,async r=>{const a=await r.fetch();pages++;await r.fulfill({response:a,body:(await a.text()).replace(/site\.[0-9a-f]{8}\.js/g,pages>1?'$&':'site.00000000.js')})})
   await p.route(/\/site\.[0-9a-f]{8}\.js$/,r=>none?r.fulfill({status:404}):r.continue())}},async k=>{
   const {p,click,until}=k,works=async()=>{await until(()=>document.querySelector('.viewer').classList.contains('staticOnly'));await click('#next');await until(()=>document.querySelector('#year').textContent==='1927')}
   await works();none=true;pages=1;await p.goto('about:blank');await p.goto(base+'?tier=none');await until(()=>document.querySelector('#again').checkVisibility());await p.waitForTimeout(1200);assert(pages<=3,'the page went round in circles: '+pages);await k.picture('missing');none=false;await click('#again');await works()
  })},
 // The film asked for before the file that draws has arrived: its room opens at once and alone, and whoever leaves it has called the film off.
 async early(){let free,none=false,pages=0;const held=()=>new Promise(k=>free=k);let gate=held()
  await visit('early',{size:[390,844],mobile:true,hash:'?tier=none',allow:/^(3D|Film) unavailable/,lost:/\/set\.[0-9a-f]{8}\.js$/,before:async p=>{p.on('request',r=>{if(r.isNavigationRequest())pages++});await p.route(/\/set\.[0-9a-f]{8}\.js$/,async r=>{await gate;await(none?r.fulfill({status:404}):r.continue())})}},async k=>{
   const {p,click,until,asked}=k,film=()=>k.seen('#film'),stills=()=>until(()=>document.querySelector('.viewer').classList.contains('staticOnly'))
   await click('#filmStart');assert(await film(),'the room does not open at once');assert(await p.locator('header').evaluate(e=>e.inert));await k.within('#filmLeave');await k.picture('door');await p.locator('#filmLeave').tap();assert(!await film());assert.equal(await k.focus(),'filmStart')
   await p.evaluate(()=>{location.hash='#cinema'});await until(()=>!document.querySelector('#film').hidden);await p.goBack();await until(()=>document.querySelector('#film').hidden)
   await click('[data-popup="help"]');free();await stills();await p.waitForTimeout(300);assert(!await film(),'the film came back by itself');assert(await k.seen('#popup'));await p.locator('#close').tap();assert(!await k.seen('#popup'))
   // An address that comes while a dialog is open closes it first.
   await click('[data-popup="help"]');await p.evaluate(()=>{location.hash='#documentary'});await until(()=>document.querySelector('#slateBack').checkVisibility());assert(!await k.seen('#popup'));await click('#slateBack');await leftFilm(k)
   // Without that file the room says so and leads back, and the page is not fetched again for it.
   asked.length=0;gate=held();none=true;pages=0;await p.goto('about:blank');await p.goto(base);await click('#filmStart');free();await until(()=>document.querySelector('#slateBack').checkVisibility());await click('#slateBack');await leftFilm(k);await stills();assert.equal(await k.focus(),'filmStart');assert(!asked.some(u=>/audio/.test(u)));assert.equal(pages,1,'the page was fetched again')
  })},
 // The description put away and brought back: by touch, by key, where full screen is refused, over a page from before, and with nothing hidden in reach.
 async alone(){await visit('alone',{size:[390,844],mobile:true,hash:'?tier=none',allow:/^(3D|Film) unavailable/,before:async p=>{await former(p);await p.addInitScript(()=>{Element.prototype.requestFullscreen=()=>Promise.reject(TypeError('refused'))})}},async k=>{
  const {p,key,text,until,focus}=k,on=()=>p.evaluate(()=>document.body.classList.contains('alone')),reached=()=>p.evaluate(()=>[...document.querySelectorAll('button,a,input,canvas')].filter(e=>!e.checkVisibility()).filter(e=>{e.focus();return document.activeElement===e}).length)
  await until(()=>document.querySelector('.viewer').classList.contains('staticOnly'));await p.locator('#next').tap();await p.locator('#story .fold').tap();assert(await on());assert.equal(await focus(),'unfold');assert(!await k.seen('header')&&!await k.seen('#story'));assert.equal(await text('#unfold b'),'1927');await k.within('footer button');await k.picture('stills')
  assert.equal(await reached(),0,'something hidden takes the focus');await p.locator('#next').tap();assert.equal(await text('#year'),'1932');await p.locator('#unfold').tap();assert(!await on());assert.equal(await text('#chapter'),await text('#unfold strong'));assert(await k.seen('#story'))
  await p.locator('#fullscreen').tap();assert(await on(),'without full screen the button does nothing');await p.waitForTimeout(200);assert(await on());await key('Escape');assert(!await on());await key('i');assert(await on());await key('i');assert(!await on())
  await p.locator('#story .fold').tap();await p.evaluate(()=>{document.activeElement.blur();location.hash='#cinema'});await until(()=>document.querySelector('#slateBack').checkVisibility());await p.locator('#slateBack').tap();await leftFilm(k);assert(await on());assert.equal(await focus(),'unfold');await p.locator('#unfold').tap();assert(!await on())
  // The page can be installed: every file of the manifest is there, and all of it stays within this address.
  const read=u=>p.evaluate(async u=>{const r=await fetch(u);return {ok:r.ok,type:r.headers.get('content-type'),text:/json/.test(r.headers.get('content-type'))?await r.json():0}},u),m=(await read('manifest.webmanifest')).text;assert.equal(new URL(m.start_url,base).href,base);assert.equal(new URL(m.scope,base).href,base);assert.equal(m.id,'/hksh-history/')
  for(const i of [...m.icons.map(i=>i.src),'icons/touch-180.png'])assert((await read(i)).type==='image/png','no icon '+i)
 })},
 // Without JavaScript the nine years stand there as pictures and words.
 async plain(){await visit('plain',{size:[390,700],mobile:true,script:false,hash:'#cinema'},async k=>{
  const {p}=k;assert.equal(await p.locator('.plain h2').count(),9);assert(await k.seen('.plain'));assert(!await k.seen('#wait'))
  for(const i of await p.locator('.plain img').all()){await i.scrollIntoViewIfNeeded();const b=await i.boundingBox();assert(b.width>200&&b.height>100)}
 })},
 // Addresses that lead straight into the page.
 async address(){await visit('address',{size:[844,390],hash:'?tier=none#street-3',allow:/^3D unavailable/},async k=>{const {p,text,until}=k;await until(()=>!document.querySelector('#survey').hidden);assert.equal(await text('#siteIndex'),'03 / 07');await k.within('header button,footer button,#observing button,#backStory');await p.locator('#stillFrame').evaluate(e=>e.decode())})}
}
let failed=0
try{
 const unknown=only.filter(n=>!visits[n]);if(unknown.length)throw Error('No visit called '+unknown.join(', ')+'. There are: '+Object.keys(visits).join(', '))
 const queue=Object.entries(visits).filter(([n])=>!only.length||only.includes(n))
 // Two visits at a time: enough to be quick, few enough for a small machine.
 await Promise.all([0,1].map(async()=>{while(queue.length){const [n,f]=queue.shift();try{await f()}catch(e){failed++;console.log('FAILED',n,e.message.split('Browser logs')[0].slice(0,900))}}}))
}finally{site?.closeAllConnections();site?.close()}
console.log(failed?failed+' visits failed':'All visits passed');process.exit(failed?1:0)
