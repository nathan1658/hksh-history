// The still pictures of the page: nine views of the time bar and seven street positions for browsers without WebGL 2,
// the plates of the photo pages, one for each year, and the five ideas for the years after 2022, which carry their label in the picture.
//   node tools/render/stills.mjs [--only stills/0,frames/1956] [--out docs] [--tier high] [--frames 24]
import {writeFile,mkdtemp,rm} from 'node:fs/promises'
import {spawnSync} from 'node:child_process'
import {join,resolve,dirname} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..'),R=JSON.stringify(root).slice(1,-1),arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1]}
const tmp=await mkdtemp(join(tmpdir(),'stills-'))
await writeFile(join(tmp,'scene.js'),`
import {Stage} from '${R}/src/stage.js'
import {Rig} from '${R}/src/rig.js'
import {LIGHTS,lightAt} from '${R}/src/view.js'
import {PARTS} from '${R}/src/parts.js'
import {views} from '${R}/src/views.js'
import {MARK,stops} from '${R}/src/future.js'
import * as future from '${R}/src/campus/future.js'
export default async(engine,T,q)=>{
 const stage=new Stage(engine,PARTS);await stage.build();console.log('[stills]',stage.stats.map(s=>s[0]+' '+Math.round(s[2]/1000)+'k').join(', '),stage.failed.length?'FAILED '+JSON.stringify(stage.failed):'')
 if(!q.only||stops.some(s=>q.only.includes(s.year)))await stage.extend('future',future)
 const rig=new Rig(engine.r.domElement,stage,()=>{})
 const shot=(name,p,light,size,type,quality,view)=>({name,size,type,quality,frames:+(q.frames||24),setup(){
  engine.state.points.length=0;engine.state.dissolve=0;rig.aspect=size[0]/size[1];rig.lock=view?.lock||0;rig.p=p
  rig.move(view?view.mode:0,view?view.pose:null,{cut:true});rig.update(p,0,engine.camera) // first the camera, then the world: the level of detail goes by the distance from it
  stage.light(lightAt(LIGHTS[light][1],p),{time:12});stage.set(Math.max(p,.05),{time:12,dt:0,race:0,traffic:1,film:null,tramHold:null,clear:view?7:0});engine.state.dof.amount=0;engine.invalidate(true)}})
 const HOME=[1129,760],PLATE=[1088,612]
 // The hour of the day differs from plate to plate, so that the years do not all look like one afternoon.
 const YEARS=[[1922,0,'dawn'],[1927,1,'dawn'],[1931,1.34,'day'],[1932,2,'day'],[1947,2.36,'dawn'],[1956,3,'day'],[1993,4,'day'],[2000,5,'dusk'],[2007,6,'day'],[2008,7,'dusk'],[2022,8,'dawn']]
 return [...Array.from({length:9},(_,i)=>shot('stills/'+i,i,'dawn',HOME,'jpeg',.84)),
  ...views.map((v,i)=>shot('stills/check'+(i+1),8,'day',[1280,800],'jpeg',.84,{mode:3,pose:v.pose,lock:1})),
  ...YEARS.map(([y,p,l])=>shot('frames/'+y,p,l,PLATE,'webp',.86)),
  ...stops.map(s=>({...shot('stills/'+s.year,s.p,'day',HOME,'jpeg',.84,{mode:0,pose:[14,-14,40,294,15,232,34]}),stamp:s.year+' 年　'+MARK}))]
}`)
const r=spawnSync('node',[join(root,'tools/render/shoot.mjs'),join(tmp,'scene.js'),...process.argv.slice(2),'--out',join(root,'docs'),'--timeout','3000'],{stdio:'inherit'})
await rm(tmp,{recursive:true,force:true});process.exit(r.status??1)
