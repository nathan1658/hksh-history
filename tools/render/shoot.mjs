// Render pictures from the engine without opening the site: node tools/render/shoot.mjs scene.js [--out dir] [--size 960x400] [--tier high] [--only a,b] [--base docs] [--limits 1] [--gl metal]
// --limits lists the shaders that come close to what every WebGL 2 device guarantees: 16 textures, 16 attributes, 15 values handed from vertex to pixel.
// --gl metal draws on the graphics card of a Mac, with the installed Google Chrome, instead of in software.
// --set '{"tex":512}' overrides single values of the quality tier.
// A scene file exports default async (engine, T, args) => [{name, frames?, still?, size?: [w, h], type?: 'jpeg' | 'webp', quality?, stamp?, setup?(engine), tick?(engine, i)}]. stamp: words written into the picture, at the middle of its foot.
import {build} from 'esbuild'
import {createServer} from 'node:http'
import {createRequire} from 'node:module'
import {readFile,mkdir,writeFile,mkdtemp,rm} from 'node:fs/promises'
import {join,resolve,extname,dirname} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {execSync} from 'node:child_process'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..'),arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1]}
const scene=resolve(process.argv[2]),out=resolve(arg('out','shots')),[W,H]=arg('size','960x400').split('x').map(Number),tier=arg('tier','high'),only=arg('only','').split(',').filter(Boolean),base=resolve(root,arg('base','docs')),limit=Number(arg('timeout','300'))*1000
let playwright;try{playwright=await import('playwright')}catch{playwright=createRequire(join(execSync('npm root -g').toString().trim(),'x.js'))('playwright')}
const {chromium}=playwright.default||playwright,tmp=await mkdtemp(join(tmpdir(),'shoot-'))
await mkdir(out,{recursive:true})
await writeFile(join(tmp,'entry.js'),`
import * as T from 'three'
import {Engine} from ${JSON.stringify(join(root,'src/engine/engine.js'))}
import scene from ${JSON.stringify(scene)}
const q=new URLSearchParams(location.search),only=(q.get('only')||'').split(',').filter(Boolean),W=+q.get('w'),H=+q.get('h')
const canvas=document.querySelector('canvas');canvas.width=W;canvas.height=H
const log=(...a)=>console.log('[shoot]',...a)
async function stamped(url,s){
 const face=await new FontFace('Stamp','url(/base/fonts/song.woff2)').load(),img=new Image();document.fonts.add(face);img.src=url;await img.decode()
 const c=Object.assign(document.createElement('canvas'),{width:img.width,height:img.height}),g=c.getContext('2d'),h=Math.round(img.height*.036);g.drawImage(img,0,0);g.font=h+'px Stamp';g.textAlign='center';g.textBaseline='middle'
 const w=g.measureText(s.stamp).width+h*1.6,x=img.width/2,y=img.height-h*2.7;g.fillStyle='#fff3d3';g.strokeStyle='#b9812f';g.lineWidth=2;g.setLineDash([9,6]);g.beginPath();g.roundRect(x-w/2,y-h*.95,w,h*1.9,h*.35);g.fill();g.stroke();g.fillStyle='#69400d';g.fillText(s.stamp,x,y+h*.04)
 return c.toDataURL('image/'+(s.type||'png'),s.quality)
}
try{
 const t0=performance.now(),engine=new Engine(canvas,{tier:q.get('tier'),base:'/base/',preserve:true});engine.tier.pixels=engine.tier.out=1e9;Object.assign(engine.tier,JSON.parse(q.get('set')||'{}'))
 await engine.load();await engine.painted;engine.resize(W,H,1);window.engine=engine;log('engine ready',Math.round(performance.now()-t0)+' ms')
 const shots=await scene(engine,T,Object.fromEntries(q));log('scene ready',Math.round(performance.now()-t0)+' ms')
 for(const s of shots){if(only.length&&!only.includes(s.name))continue
  const t1=performance.now();if(s.size)engine.resize(...s.size,1);await s.setup?.(engine);engine.dirty=2;engine.cut();const n=+(q.get('frames')||s.frames||12)
  for(let i=0;i<n;i++){s.tick?.(engine,i);engine.frame(s.dt??1/24,{still:s.still!==false&&i>1});if(i%4===3)await new Promise(r=>setTimeout(r))}
  const gl=engine.r.getContext(),e=gl.getError();if(e)log('GL error',e)
  await window.__save(s.name+'.'+(s.type==='jpeg'?'jpg':s.type||'png'),s.stamp?await stamped(engine.pixels(),s):engine.pixels(s.type,s.quality),JSON.stringify({ms:Math.round(performance.now()-t1),frames:n,tris:engine.r.info.render.triangles,calls:engine.r.info.render.calls}))
 }
 if(q.get('limits')){
  const G=engine.r.getContext(),rows=[],kinds=Object.entries({SAMPLER_2D:1,SAMPLER_3D:1,SAMPLER_CUBE:1,SAMPLER_2D_ARRAY:1,SAMPLER_2D_SHADOW:1,SAMPLER_2D_ARRAY_SHADOW:1,SAMPLER_CUBE_SHADOW:1,INT_SAMPLER_2D:1,INT_SAMPLER_2D_ARRAY:1,UNSIGNED_INT_SAMPLER_2D:1,UNSIGNED_INT_SAMPLER_2D_ARRAY:1}).map(([k])=>G[k])
  engine.r.compile(engine.scene,engine.camera)
  for(const p of engine.r.info.programs){
   const h=p.program;const src=[p.fragmentShader,p.vertexShader].map(s=>G.getShaderSource(s)),vec=[0,0];let tex=0 // each of the two halves has its own room for uniforms
   for(let i=0,n=G.getProgramParameter(h,G.ACTIVE_UNIFORMS);i<n;i++){const u=G.getActiveUniform(h,i),name=u.name.split('[')[0];if(kinds.includes(u.type))tex+=u.size;else src.forEach((s,k)=>{if(s.split(name).length>2)vec[k]+=u.size*(u.type===G.FLOAT_MAT4?4:u.type===G.FLOAT_MAT3?3:1)})}
   const att=G.getProgramParameter(h,G.ACTIVE_ATTRIBUTES),v=G.getShaderSource(p.vertexShader).replace(/\\/\\/.*/g,'');let vary=0;for(const m of v.matchAll(/(?:^|[;{}\\n])\\s*(?:flat\\s+)?out\\s+(?:(?:high|medium|low)p\\s+)?(\\w+)\\s+([^;]+);/g))vary+=m[2].split(',').length*(m[1]==='mat3'?3:m[1]==='mat4'?4:1)
   rows.push([p.name||'?',tex,att,vary,...vec])}
  rows.sort((a,b)=>b[1]-a[1]);const over=rows.filter(r=>r[1]>16||r[2]>16||r[3]>15||r[4]>224||r[5]>256);log('limits of this browser: textures',G.getParameter(G.MAX_TEXTURE_IMAGE_UNITS),'attributes',G.getParameter(G.MAX_VERTEX_ATTRIBS),'varyings',G.getParameter(G.MAX_VARYING_VECTORS))
  log('programs',rows.length,'| most textures',rows.slice(0,6).map(r=>r[0]+' '+r[1]).join(', '),'| most attributes',[...rows].sort((a,b)=>b[2]-a[2]).slice(0,4).map(r=>r[0]+' '+r[2]).join(', '),'| most varyings',[...rows].sort((a,b)=>b[3]-a[3]).slice(0,4).map(r=>r[0]+' '+r[3]).join(', '),'| most uniform vectors',[...rows].sort((a,b)=>b[4]-a[4]).slice(0,3).map(r=>r[0]+' '+r[4]+'+'+r[5]).join(', '))
  if(over.length)console.error('OVER THE GUARANTEED LIMITS (name, textures, attributes, varyings, vectors of the fragment and the vertex half): '+over.map(r=>r.join(' ')).join(' | '))
 }
 await window.__done('ok')
}catch(e){console.error(e.stack||e);await window.__done('failed')}
`)
const b=await build({entryPoints:[join(tmp,'entry.js')],bundle:true,format:'esm',write:false,sourcemap:'inline',logLevel:'error',nodePaths:[join(root,'node_modules')],loader:{'.json':'json'},target:'es2022'})
const code=b.outputFiles[0].contents,mime={'.js':'text/javascript','.json':'application/json','.webp':'image/webp','.png':'image/png','.html':'text/html','.jpg':'image/jpeg','.m4a':'audio/mp4','.webm':'audio/webm'}
const server=createServer(async(q,s)=>{const u=decodeURIComponent(q.url.split('?')[0]);try{
 if(u==='/')return s.writeHead(200,{'content-type':'text/html'}).end('<!doctype html><meta charset=utf-8><style>body{margin:0;background:#000}</style><canvas></canvas><script type=module src=/entry.js></script>')
 if(u==='/entry.js')return s.writeHead(200,{'content-type':'text/javascript'}).end(code)
 if(u.startsWith('/base/')&&!u.includes('..')){const f=join(base,u.slice(6)),d=await readFile(f);return s.writeHead(200,{'content-type':mime[extname(f)]||'application/octet-stream'}).end(d)}
 s.writeHead(404).end()}catch{s.writeHead(404).end()}}).listen(0,'127.0.0.1')
await new Promise(r=>server.once('listening',r))
const browser=await chromium.launch({...(arg('gl')?{channel:'chrome'}:{}),args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-angle='+arg('gl','swiftshader')]})
let code2=0
try{
 const page=await browser.newPage({viewport:{width:Math.max(W,300),height:Math.max(H,200)}});let finish;const ended=new Promise(r=>finish=r)
 page.on('console',m=>{const t=m.text();if(/GPU stall|404/.test(t))return;console.log(m.type()==='error'||m.type()==='warning'?'! '+t.slice(0,6000):t)});page.on('pageerror',e=>{console.log('! page error',e.message);finish('failed')})
 await page.exposeFunction('__save',async(n,d,i)=>{const f=join(out,n);await mkdir(dirname(f),{recursive:true});await writeFile(f,Buffer.from(d.split(',')[1],'base64'));console.log('saved',f,i)})
 await page.exposeFunction('__done',r=>finish(r))
 const extra=process.argv.slice(3).flatMap((a,i,l)=>a.startsWith('--')?[[a.slice(2),l[i+1]]]:[])
 await page.goto(`http://127.0.0.1:${server.address().port}/?${new URLSearchParams({...Object.fromEntries(extra),w:W,h:H,tier,only:only.join(',')})}`)
 const r=await Promise.race([ended,new Promise(r=>setTimeout(()=>r('timed out'),limit))]);if(r!=='ok'){console.log(r);code2=1}
}finally{await browser.close();server.close();await rm(tmp,{recursive:true,force:true})}
process.exit(code2)
