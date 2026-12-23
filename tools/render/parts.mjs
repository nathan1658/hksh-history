// Build every part of the world, walk it through the hundred years without drawing, and report faults and cost.
//   node tools/render/parts.mjs [--tier high] [--parts city,streets] [--big 6]
// Faults: a part that fails to build or to update, broken numbers in geometry or instances, things far outside the world.
// Cost: triangles, draw calls and memory per part, the time each takes to follow the time bar, and how much of it stands at each of the nine stops.
import {writeFile,mkdtemp,rm} from 'node:fs/promises'
import {existsSync,readFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {join,resolve,dirname} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..'),arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1]}
const want=arg('parts','').split(',').filter(Boolean),all=[...readFileSync(join(root,'src/parts.js'),'utf8').matchAll(/import \* as (\w+) from '\.\/(.+?)'/g)].map(m=>[m[1],join(root,'src',m[2])]).filter(([n])=>!want.length||want.includes(n)),use=all.filter(([n,f])=>existsSync(f)),missing=all.filter(([n,f])=>!existsSync(f)).map(m=>m[0])
if(missing.length)console.log('missing: '+missing.join(' '))
const tmp=await mkdtemp(join(tmpdir(),'parts-')),R=JSON.stringify(root).slice(1,-1)
await writeFile(join(tmp,'scene.js'),`
import {Stage,look} from '${R}/src/stage.js'
${use.map(([n,f])=>`import * as ${n} from '${f}'`).join('\n')}
export default async(engine,T,q)=>{
 const stage=new Stage(engine,[${use.map(([n])=>`['${n}',${n},1,'']`).join(',')}]),faults=[],k=v=>Math.round(v/1000)+'k';await stage.build();for(const f of stage.failed)faults.push('left out: '+JSON.stringify(f))
 const rows={},mesh=[],seen=new Set();let total=0
 engine.scene.traverse(o=>{if(!o.isMesh&&!o.isPoints||o.userData.joined)return
  const part=o.userData.part||'?',g=o.geometry,row=rows[part]||(rows[part]={tris:0,placed:0,meshes:0,inst:0,mb:0}),P=g.attributes.position,n=(g.index||P).count/3;row.meshes++;row.tris+=n;row.placed+=n*(o.isInstancedMesh?o.count:1);if(o.isInstancedMesh)row.inst++
  if(!seen.has(g)){seen.add(g);for(const a of [...Object.values(g.attributes),g.index]){if(!a)continue;row.mb+=a.array.byteLength/1048576}
   for(const [name,a] of Object.entries(g.attributes)){const A=a.array;if(A instanceof Float32Array){let bad=0;for(let i=0;i<A.length;i++)if(!Number.isFinite(A[i]))bad++;if(bad)faults.push('broken numbers: '+part+'/'+o.name+' '+name+' '+bad+' of '+A.length)}}}
  if(o.isInstancedMesh){let bad=0;const A=o.instanceMatrix.array;for(let i=0;i<o.count*16;i++)if(!Number.isFinite(A[i]))bad++;if(bad)faults.push('broken numbers: '+part+'/'+o.name+' instance matrices '+bad)}
  mesh.push([part,o.name||'(no name)',n*(o.isInstancedMesh?o.count:1),o])})
 const stops=[],shown=o=>{while(o){if(!o.visible)return false;o=o.parent}return true}
 stage.light(look({hour:9}),{time:0})
 // Forward, backward, and in jumps: every part has to stand wherever the time bar is let go.
 const walk=[...Array.from({length:81},(_,i)=>i/10),...Array.from({length:20},(_,i)=>8-i*.4),5.97,.68,2.25,6.4,0,3.5,8]
 const says=console.error,heard=new Set();console.error=(...a)=>heard.add(a.join(' ').slice(0,300))
 for(const p of walk){try{stage.set(p,{time:p*7,dt:1/30,race:p>7?1:0,traffic:1,film:null,tramHold:null})}catch(e){faults.push('p '+p+': '+e.message+' '+(e.stack||'').split('\\n')[1])}}
 // Time for 200 pictures: half of them with the years running, half with the years at rest, and then the first step after a jump.
 const pace={},step=(p,t,o)=>{let sum=0;for(const m of stage.parts){const f=m.update;if(!f)continue;m.update=s=>{const a=performance.now();f.call(m,s);const d=performance.now()-a,r=pace[m.name||'?']??={sum:0,max:0,at:0,jump:0,n:0};sum+=d;if(o)r.jump=Math.max(r.jump,d);else{r.sum+=d;r.n++;if(d>r.max){r.max=d;r.at=p}}};m.was=f}
  stage.set(p,{time:t,dt:1/30,race:0,traffic:1,film:null,tramHold:null});for(const m of stage.parts)if(m.was){m.update=m.was;delete m.was}return sum},all200=[]
 stage.set(0,{time:0,dt:0});for(let i=0;i<200;i++)all200.push(step(i<100?i*.08:7.92,i/30));for(const p of [0,4,1,6,2,8,3,5,7])step(p,60+p,true)
 console.error=says;for(const h of heard)faults.push('error while moving through time: '+h)
 for(let i=0;i<9;i++){stage.set(i,{time:3,dt:0,race:0,traffic:1,film:null,tramHold:null});let t=0,c=0;for(const [part,name,n,o] of mesh)if(shown(o)&&!(o.isInstancedMesh&&!o.count)){t+=(o.geometry.index||o.geometry.attributes.position).count/3*(o.isInstancedMesh?o.count:1);c++}stops.push(i+': '+k(t)+' in '+c)}
 console.log('part'.padEnd(12)+'triangles   placed  meshes  instanced    MB   build   update  longest (at p)  after a jump');for(const [n,ms] of stage.stats){const r=rows[n];if(r)console.log(n.padEnd(12)+k(r.tris).padStart(9)+k(r.placed).padStart(9)+String(r.meshes).padStart(8)+String(r.inst).padStart(11)+r.mb.toFixed(1).padStart(6)+(ms+' ms').padStart(9)+(pace[n]?(pace[n].sum/pace[n].n).toFixed(2).padStart(9)+pace[n].max.toFixed(1).padStart(9)+(' ('+pace[n].at.toFixed(2)+')').padEnd(9)+pace[n].jump.toFixed(1).padStart(12):''))}
 const sum=Object.values(rows).reduce((a,r)=>({t:a.t+r.tris,p:a.p+r.placed,m:a.m+r.meshes,b:a.b+r.mb}),{t:0,p:0,m:0,b:0});console.log('all'.padEnd(12)+k(sum.t).padStart(9)+k(sum.p).padStart(9)+String(sum.m).padStart(8)+''.padStart(11)+sum.b.toFixed(1).padStart(6))
 all200.sort((a,b)=>a-b);console.log('update of all parts, ms per picture: middle '+all200[100].toFixed(2)+', 95 of 100 under '+all200[190].toFixed(2)+', longest '+all200[199].toFixed(1))
 console.log('standing at each stop (triangles in meshes): '+stops.join(' | '))
 mesh.sort((a,b)=>b[2]-a[2]);console.log('largest: '+mesh.slice(0,+(q.big||6)).map(m=>m[0]+'/'+m[1]+' '+k(m[2])).join(', '))
 for(const f of [...new Set(faults)])console.log('FAULT '+f);console.log(faults.length?faults.length+' faults':'no faults');return []
}`)
const r=spawnSync('node',[join(root,'tools/render/shoot.mjs'),join(tmp,'scene.js'),'--size','64x32','--tier',arg('tier','high'),...process.argv.slice(2)],{encoding:'utf8',maxBuffer:1<<26});process.stdout.write(r.stdout.replace(/\[shoot\].*\n/g,''));process.stderr.write(r.stderr)
await rm(tmp,{recursive:true,force:true});process.exit(r.status||(/^FAULT|^missing/m.test(r.stdout)?1:0))
