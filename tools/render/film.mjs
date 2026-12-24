// Stills of the documentary without opening the site:
//   node tools/render/film.mjs --t 14,24.5,86 [--size 956x400] [--tier high] [--frames 10] [--out dir] [--parts terrain,streets] [--move 1]
// --move 1 lets the film run on while the picture gathers (default: it holds still);  --looks '[{},{"ev":0.5}]' compares variants of the light;  --parts loads only some parts of the world (default: every part whose file exists); --p 3.2 replaces the year of the shot.
// --try cams.json draws every moment once per entry of [{"shot":"scaffold","as":"B","fly":[[0,x,y,z, x,y,z, mm],[1,…]]} or "orbit":[x,y,[[0,bearing,distance,z, x,y,z, mm],…]]] with that camera; flight.mjs measures the same file.
import {writeFile,mkdtemp,rm} from 'node:fs/promises'
import {existsSync,readFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {join,resolve,dirname} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..'),arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1]}
const rows=[...readFileSync(join(root,'src/parts.js'),'utf8').matchAll(/import \* as (\w+) from '\.\/(.+?)'/g)].map(m=>[m[1],join(root,'src',m[2])]),want=arg('parts','').split(',').filter(Boolean)
const use=rows.filter(([n,f])=>existsSync(f)&&(!want.length||want.includes(n))),missing=rows.filter(([n,f])=>!existsSync(f)&&(!want.length||want.includes(n)));if(missing.length)console.log('not written yet:',missing.map(m=>m[0]).join(' '))
const tmp=await mkdtemp(join(tmpdir(),'film-')),R=JSON.stringify(root).slice(1,-1)
await writeFile(join(tmp,'scene.js'),`
import {Stage} from '${R}/src/stage.js'
import {Director} from '${R}/src/film/director.js'
import {FILM} from '${R}/src/film/shots.js'
import {fly,orbit} from '${R}/src/film/path.js'
import {Ghost} from '${R}/src/film/ghost.js'
${use.map(([n,f])=>`import * as ${n} from '${f}'`).join('\n')}
export default async(engine,T,q)=>{
 const stage=new Stage(engine,[${use.map(([n])=>`['${n}',${n},1,'']`).join(',')}],{detail:q.detail?+q.detail:undefined});await stage.build();console.log('[film] parts',stage.stats.map(s=>s[0]+' '+s[1]+' ms '+Math.round(s[2]/1000)+'k').join(', ')||'none',stage.failed.length?'FAILED '+JSON.stringify(stage.failed):'')
 const d=new Director(stage,FILM);d.ghost=new Ghost(stage);if(q.p){for(const s of FILM.shots)s.p=+q.p}
 // --looks '[{},{"ev":0.5}]' draws every moment once per entry, with these numbers laid over the light of the shot.
 const looks=q.looks?JSON.parse(q.looks):[null],base=new Map(FILM.shots.map(s=>[s,[{...s.look0},{...s.look1},s.grade]]))
 const lay=(s,k)=>{const [a,b,g]=base.get(s);Object.assign(s.look0,a,k);Object.assign(s.look1,b,k);if(k)s.grade=(L,...r)=>{g?.(L,...r);Object.assign(L,k)}}
 const tries=${arg('try')?readFileSync(arg('try'),'utf8'):'null'}
 if(tries)return q.t.split(',').map(Number).flatMap(t=>tries.filter(k=>k.shot===d.at(t).name).map(k=>{const s=d.at(t),own=s.own||=s.cam,cam=k.fly?fly(k.fly):k.orbit?orbit(...k.orbit):own;return {name:'t'+t.toFixed(1).padStart(5,'0')+'_'+(k.as||'x'),frames:+(q.frames||10),setup(){s.cam=cam;d.set(t,0);console.log('[film]',t,s.name,k.as||'','camera',d.c.at.map(v=>v.toFixed(1)).join(','))},tick(){}}}))
 return q.t.split(',').map(Number).flatMap(t=>looks.map((k,j)=>({name:'t'+t.toFixed(1).padStart(5,'0')+(k?'_'+j:''),frames:+(q.frames||10),still:!q.move,setup(){lay(d.at(t),k);const s=d.set(t,0);console.log('[film]',t,s.name,'p',stage.s.p.toFixed(3),'camera',d.c.at.map(v=>v.toFixed(1)).join(','),'exposure',engine.state.exposure.toFixed(3),'plants',stage.by.vegetation?.stats.chunks?.join('/')||'')},tick(_,i){if(q.move)d.set(t+i/24,i?1/24:0)}})))
}`)
const r=spawnSync('node',[join(root,'tools/render/shoot.mjs'),join(tmp,'scene.js'),'--size',arg('size','956x400'),...process.argv.slice(2)],{stdio:'inherit'})
await rm(tmp,{recursive:true,force:true});process.exit(r.status??1)
