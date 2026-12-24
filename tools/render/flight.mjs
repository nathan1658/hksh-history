// Fly every shot of the documentary and measure how close the camera comes to anything standing at that moment.
//   node tools/render/flight.mjs [--shots mist,gate] [--per 14] [--reach 4] [--tier low]
//   --path 'x,y,z;x,y,z' --p 8 measures a straight line at one moment instead, to find room for a new camera; every step is listed.
//   --try cams.json measures other cameras for a shot: [{"shot":"scaffold","as":"B","fly":[rows]} or "orbit":[x,y,[rows]]], as in film.mjs.
// Prints the closest approach of each shot; exits with 1 when a camera comes nearer than its mount allows, or flies inside a building
// (it then looks at the back of the walls round it, which are not drawn, and nobody would notice in the picture).
import {writeFile,mkdtemp,rm} from 'node:fs/promises'
import {existsSync,readFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {join,resolve,dirname} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..'),arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1]}
const use=[...readFileSync(join(root,'src/parts.js'),'utf8').matchAll(/import \* as (\w+) from '\.\/(.+?)'/g)].map(m=>[m[1],join(root,'src',m[2])]).filter(([n,f])=>existsSync(f))
const tmp=await mkdtemp(join(tmpdir(),'flight-')),R=JSON.stringify(root).slice(1,-1)
await writeFile(join(tmp,'scene.js'),`
import {Stage} from '${R}/src/stage.js'
import {Director} from '${R}/src/film/director.js'
import {FILM} from '${R}/src/film/shots.js'
import {fly,orbit} from '${R}/src/film/path.js'
${use.map(([n,f])=>`import * as ${n} from '${f}'`).join('\n')}
const ALLOWED={drone:1.5,crane:.6,dolly:.35,hand:.3}
// Distance from a point to a triangle (Ericson), all as plain numbers.
function reach(px,py,pz,A,B,C){
 const abx=B[0]-A[0],aby=B[1]-A[1],abz=B[2]-A[2],acx=C[0]-A[0],acy=C[1]-A[1],acz=C[2]-A[2],apx=px-A[0],apy=py-A[1],apz=pz-A[2],d1=abx*apx+aby*apy+abz*apz,d2=acx*apx+acy*apy+acz*apz
 const at=(v,w)=>Math.hypot(A[0]+abx*v+acx*w-px,A[1]+aby*v+acy*w-py,A[2]+abz*v+acz*w-pz)
 if(d1<=0&&d2<=0)return at(0,0);const bx=px-B[0],by=py-B[1],bz=pz-B[2],d3=abx*bx+aby*by+abz*bz,d4=acx*bx+acy*by+acz*bz;if(d3>=0&&d4<=d3)return at(1,0)
 const vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0)return at(d1/(d1-d3||1),0);const cx=px-C[0],cy=py-C[1],cz=pz-C[2],d5=abx*cx+aby*cy+abz*cz,d6=acx*cx+acy*cy+acz*cz;if(d6>=0&&d5<=d6)return at(0,1)
 const vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0)return at(0,d2/(d2-d6||1));const va=d3*d6-d5*d4;if(va<=0&&d4-d3>=0&&d5-d6>=0){const w=(d4-d3)/((d4-d3)+(d5-d6)||1);return at(1-w,w)}
 const k=1/(va+vb+vc||1);return at(vb*k,vc*k)
}
// Twelve looks round, level and slightly up: how many of them meet the back of a wall first?
const ROUND=Array.from({length:12},(_,i)=>{const a=i*Math.PI/6+.13,e=i%2?.35:0;return [Math.cos(a)*Math.cos(e),Math.sin(e),Math.sin(a)*Math.cos(e)]})
function hit(px,py,pz,d,A,B,C){ // distance along d, negative when the triangle shows its back
 const ax=B[0]-A[0],ay=B[1]-A[1],az=B[2]-A[2],bx=C[0]-A[0],by=C[1]-A[1],bz=C[2]-A[2],hx=d[1]*bz-d[2]*by,hy=d[2]*bx-d[0]*bz,hz=d[0]*by-d[1]*bx,det=ax*hx+ay*hy+az*hz;if(Math.abs(det)<1e-9)return 0
 const sx=px-A[0],sy=py-A[1],sz=pz-A[2],u=(sx*hx+sy*hy+sz*hz)/det;if(u<0||u>1)return 0;const qx=sy*az-sz*ay,qy=sz*ax-sx*az,qz=sx*ay-sy*ax,v=(d[0]*qx+d[1]*qy+d[2]*qz)/det;if(v<0||u+v>1)return 0
 const t=(bx*qx+by*qy+bz*qz)/det;return t>0?(det>0?t:-t):0
}
export default async(engine,T,q)=>{
 const stage=new Stage(engine,[${use.map(([n])=>`['${n}',${n},1,'']`).join(',')}]);await stage.build();if(stage.failed.length)console.log('FAILED',JSON.stringify(stage.failed))
 const line=q.path?.split(';').map(v=>v.split(',').map(Number)),film=line?{...FILM,shots:[{name:'line',t:[0,10],p:+(q.p||8),grip:'dolly',look:{},cam:u=>{const i=Math.min(line.length-2,Math.floor(u*(line.length-1))),k=u*(line.length-1)-i,v=line[i].map((a,j)=>a+(line[i+1][j]-a)*k);return [...v,0,-20,20,30]}}]}:FILM
 const d=new Director(stage,film),only=(q.shots||'').split(',').filter(Boolean),per=+(q.per||14),RANGE=+(q.reach||4),CELL=RANGE,list=[]
 const tries=${arg('try')?readFileSync(arg('try'),'utf8'):'null'},runs=tries?tries.map(k=>[film.shots.find(s=>s.name===k.shot),k.fly?fly(k.fly):orbit(...k.orbit),k.shot+' '+(k.as||'')]):film.shots.filter(s=>!only.length||only.includes(s.name)).map(s=>[s,s.cam,s.name])
 for(const run of runs){const s=run[0];s.cam=run[1];for(let i=0;i<=per;i++){const t=s.t[0]+(s.t[1]-s.t[0]-.02)*i/per+.01,c=d.place(s,t);list.push({s:{name:run[2],grip:s.grip},own:s,cam:run[1],t,x:c.at[0],y:c.at[2],z:-c.at[1],near:[1e9,'']})}}
 // One pass over all standing geometry: keep only what lies in cells a camera passes.
 const cells=new Map(),key=(i,j,k)=>i+','+j+','+k;for(const p of list){const i=Math.floor(p.x/CELL),j=Math.floor(p.y/CELL),k=Math.floor(p.z/CELL);p.cells=[];for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(let c=-1;c<2;c++){const n=key(i+a,j+b,k+c);if(!cells.has(n))cells.set(n,[]);p.cells.push(n)}}
 const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const p of list)[p.x,p.y,p.z].forEach((v,i)=>{lo[i]=Math.min(lo[i],v-RANGE*2);hi[i]=Math.max(hi[i],v+RANGE*2)})
 const plain=[],many=[];engine.scene.updateMatrixWorld(true);engine.scene.traverse(o=>{if(o.userData.moves)return // ground that is dug and filled: its height at the moment comes from stage.roof below
  if(o.isInstancedMesh)many.push(o);else if(o.isMesh)plain.push(o)})
 let kept=0;for(const o of plain){
  const g=o.geometry,P=g.attributes.position,W=g.attributes.aPiece,I=g.index,n=(I||P).count/3,v=new T.Vector3(),tri=[[0,0,0],[0,0,0],[0,0,0]]
  for(let f=0;f<n;f++){
   for(let c=0;c<3;c++){const k=I?I.getX(f*3+c):f*3+c;v.fromBufferAttribute(P,k).applyMatrix4(o.matrixWorld);tri[c][0]=v.x;tri[c][1]=v.y;tri[c][2]=v.z}
   const a=[0,1,2].map(i=>Math.min(tri[0][i],tri[1][i],tri[2][i])),b=[0,1,2].map(i=>Math.max(tri[0][i],tri[1][i],tri[2][i]));if(a[0]>hi[0]||a[1]>hi[1]||a[2]>hi[2]||b[0]<lo[0]||b[1]<lo[1]||b[2]<lo[2])continue
   const A=a.map(x=>Math.floor(x/CELL)),B=b.map(x=>Math.floor(x/CELL));let e=null
   const put=l=>{e||=[o,tri.map(q=>q.slice()),W?W.getW(I?I.getX(f*3):f*3):-1,I?I.getX(f*3):f*3];l.push(e);kept++}
   if((B[0]-A[0]+1)*(B[1]-A[1]+1)*(B[2]-A[2]+1)<cells.size){for(let i=A[0];i<=B[0];i++)for(let j=A[1];j<=B[1];j++)for(let k=A[2];k<=B[2];k++){const l=cells.get(key(i,j,k));if(l)put(l)}}
   else for(const [n,l] of cells){const [i,j,k]=n.split(',').map(Number);if(i>=A[0]&&i<=B[0]&&j>=A[1]&&j<=B[1]&&k>=A[2]&&k<=B[2])put(l)}
  }}
 console.log(plain.length+' meshes, '+many.length+' instanced; '+kept+' triangles near the paths; '+list.length+' camera positions')
 const shown=o=>{while(o){if(!o.visible)return false;o=o.parent}return true},M=new T.Matrix4(),V=new T.Vector3()
 const dated=(g,i)=>{const A=g.attributes.aLife||g.attributes.aWin,p=stage.s.p;return !A||p>A.getX(i)&&p<A.getY(i)} // street furniture carries its own dates
 for(const p of list){
  p.own.cam=p.cam;d.set(p.t,0);const c=engine.camera.position;p.x=c.x;p.y=c.y;p.z=c.z;const say=(m,o)=>{if(m<p.near[0])p.near=[m,(o.userData.part||'?')+(o.parent?.name?'/'+o.parent.name:'')+(o.name?'/'+o.name:'')]}
  const first=ROUND.map(()=>[1e9,1,null])
  for(const n of p.cells)for(const [o,tri,w,at] of cells.get(n)){
   if(!shown(o)||o.userData.stands?.(at)===false||!dated(o.geometry,at))continue;if(w>=0){const u=o.material.uniforms?.uBuild?.value;if(u&&u.x<1){const b=w-Math.floor(w/2)*2;if((u.x*(1+u.y)-b)/Math.max(u.y,1e-4)<.35)continue}}
   const m=reach(p.x,p.y,p.z,...tri);if(m<RANGE){say(m,o);ROUND.forEach((d,i)=>{const h=hit(p.x,p.y,p.z,d,...tri),l=Math.abs(h);if(h&&l<first[i][0])first[i]=[l,h>0||o.material.side===T.DoubleSide?1:-1,o]})}}
  p.backs=first.filter(f=>f[1]<0).length;p.wall=first.find(f=>f[1]<0)?.[2]
  for(const o of many){if(!shown(o)||!o.count)continue;const g=o.geometry;if(!g.boundingSphere)g.computeBoundingSphere();const s=g.boundingSphere
   for(let i=0;i<o.count;i++){if(!dated(g,i))continue;o.getMatrixAt(i,M);M.premultiply(o.matrixWorld);const k=M.getMaxScaleOnAxis();V.copy(s.center).applyMatrix4(M);if(V.distanceTo(c)>s.radius*k+RANGE)continue
    const P=g.attributes.position,I=g.index,n=(I||P).count/3,t=[new T.Vector3(),new T.Vector3(),new T.Vector3()];for(let f=0;f<n;f++){for(let j=0;j<3;j++)t[j].fromBufferAttribute(P,I?I.getX(f*3+j):f*3+j).applyMatrix4(M);const m=reach(p.x,p.y,p.z,...t.map(q=>[q.x,q.y,q.z]));if(m<RANGE)say(m,o)}}}
  p.ground=c.y-stage.roof(c.x,-c.z,stage.s.p)
 }
 if(line)for(const p of list)console.log([p.x,-p.z,p.y].map(v=>v.toFixed(1)).join(', ').padEnd(20),p.near[0]<RANGE?p.near[0].toFixed(2)+' m '+p.near[1]:'free','| over ground',p.ground.toFixed(1))
 let bad=0;for(const n of new Set(list.map(p=>p.s.name))){const l=list.filter(p=>p.s.name===n),s=l[0].s,m=l.reduce((a,b)=>b.near[0]<a.near[0]?b:a),g=l.reduce((a,b)=>b.ground<a.ground?b:a),lim=ALLOWED[s.grip||'drone'],shut=l.filter(p=>p.backs>3),bad1=m.near[0]<lim||g.ground<.4||shut.length>0;if(bad1)bad++
  console.log((bad1?'!! ':'ok ')+s.name.padEnd(20)+(shut.length?'INSIDE '+(shut[0].wall?.userData.part||'?')+'/'+(shut[0].wall?.name||'')+' from t='+shut[0].t.toFixed(1)+' to '+shut.at(-1).t.toFixed(1)+'; ':'')+(m.near[0]<RANGE?m.near[0].toFixed(2)+' m from '+m.near[1]+' at t='+m.t.toFixed(1)+' ('+[m.x,-m.z,m.y].map(v=>v.toFixed(1)).join(', ')+')':'nothing within '+RANGE+' m')+'; lowest over ground '+g.ground.toFixed(1)+' m'+(hit?'   all: '+l.filter(p=>p.near[0]<lim||p.ground<.4).map(p=>p.t.toFixed(1)+':'+Math.min(p.near[0],p.ground).toFixed(1)).join(' '):''))}
 console.log(bad?bad+' shots too close':'every path is clear');return []
}`)
const r=spawnSync('node',[join(root,'tools/render/shoot.mjs'),join(tmp,'scene.js'),'--size','64x32','--tier',arg('tier','low'),...process.argv.slice(2)],{encoding:'utf8',maxBuffer:1<<26});process.stdout.write(r.stdout.replace(/\\[shoot\\].*\\n/g,''));process.stderr.write(r.stderr)
await rm(tmp,{recursive:true,force:true});process.exit(r.status||(/too close|FAILED/.test(r.stdout)?1:0))
