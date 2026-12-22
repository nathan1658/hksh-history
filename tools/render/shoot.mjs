// Render pictures from the engine without opening the site: node tools/render/shoot.mjs scene.js [--out dir] [--size 960x400] [--tier high] [--only a,b] [--base docs]
// A scene file exports default async (engine, T, args) => [{name, frames?, still?, size?: [w, h], type?: 'jpeg' | 'webp', quality?, setup?(engine), tick?(engine, i)}].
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
try{
 const t0=performance.now(),engine=new Engine(canvas,{tier:q.get('tier'),base:'/base/',preserve:true});engine.tier.pixels=1e9
 await engine.load();engine.resize(W,H,1);window.engine=engine;log('engine ready',Math.round(performance.now()-t0)+' ms')
 const shots=await scene(engine,T,Object.fromEntries(q));log('scene ready',Math.round(performance.now()-t0)+' ms')
 for(const s of shots){if(only.length&&!only.includes(s.name))continue
  const t1=performance.now();if(s.size)engine.resize(...s.size,1);await s.setup?.(engine);engine.dirty=2;engine.cut();const n=+(q.get('frames')||s.frames||12)
  for(let i=0;i<n;i++){s.tick?.(engine,i);engine.frame(s.dt??1/24,{still:s.still!==false&&i>1});if(i%4===3)await new Promise(r=>setTimeout(r))}
  const gl=engine.r.getContext(),e=gl.getError();if(e)log('GL error',e)
  await window.__save(s.name+'.'+(s.type==='jpeg'?'jpg':s.type||'png'),engine.pixels(s.type,s.quality),JSON.stringify({ms:Math.round(performance.now()-t1),frames:n,tris:engine.r.info.render.triangles,calls:engine.r.info.render.calls}))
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
const browser=await chromium.launch({args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-angle=swiftshader']})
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
