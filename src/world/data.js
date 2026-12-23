// The real surroundings of the hospital: terrain, shoreline, buildings, roads and the racecourse.
// docs/data/city.bin.gz is written by tools/city/build_city.py; sources and licences are in tools/city/ATTRIBUTION.md.
//
// Site frame as everywhere: metres, +x north-west along the street, +y uphill (south-west), z = mPD - 8.1; the sea lies at
// seaZ = -6.8. Grids and masks run row by row: index = j*nx+i, x = x0+i*step, y = y0+j*step (cell centres for the masks).
// Rings and lines are flat [x,y, x,y, ...]; rings run counter-clockwise in (x,y) and do not repeat the first corner.
import {gunzipSync} from 'fflate'
import {ask} from '../engine/util.js'

export const KINDS=['residential tower','low residential','office or commercial','institution','industrial','stadium or stand','podium or other']
export const ROADS=['trunk','main','local','service','path']

export async function loadCity(url='data/city.bin.gz'){
 const r=await ask(url)
 if(!r.ok)throw Error('City data: '+r.status+' '+url)
 return decodeCity(await unpack(new Uint8Array(await r.arrayBuffer())))
}
async function unpack(b){
 if(b[0]!==0x1f||b[1]!==0x8b)return b // a server that declares gzip encoding has unpacked it already
 if(typeof DecompressionStream==='function')try{
  return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
 }catch{}
 return gunzipSync(b)
}

export function decodeCity(bytes){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 if(view.getUint32(0)!==0x48564354||view.getUint32(4,true)!==1)throw Error('City data: unknown format')
 const start=12+view.getUint32(8,true),head=JSON.parse(new TextDecoder().decode(bytes.subarray(12,start)))
 const raw=([at,n])=>bytes.subarray(start+at,start+at+n)
 // Zigzag variable-length integers, and running sums of them
 const ints=(s,n)=>{
  const b=raw(s),out=new Int32Array(n)
  for(let i=0,p=0;i<n;i++){let v=0,k=0,c;do{c=b[p++];v|=(c&127)<<k;k+=7}while(c&128);out[i]=v>>>1^-(v&1)}
  return out
 }
 const sums=(s,n)=>{const a=ints(s,n);for(let i=1;i<n;i++)a[i]+=a[i-1];return a}
 // Heights are stored as differences from the plane through the three neighbours before them
 const grid=({nx,ny,x0,y0,step,q,h})=>{
  const d=ints(h,nx*ny),out=new Float32Array(nx*ny)
  for(let j=0,k=0;j<ny;j++)for(let i=0;i<nx;i++,k++){d[k]+=(i?d[k-1]:0)+(j?d[k-nx]:0)-(i&&j?d[k-nx-1]:0);out[k]=d[k]*q}
  return {nx,ny,x0,y0,step,h:out}
 }
 const plane=(s,w,gain)=>{
  const b=raw(s),out=new Uint8Array(b.length)
  for(let k=0;k<out.length;k++)out[k]=b[k]+(k<w?0:out[k-w])
  if(gain!==1)for(let k=0;k<out.length;k++)out[k]*=gain
  return out
 }
 const rgba=({w,h,x0,y0,step,data})=>{
  const [r,g,a]=data.map(s=>plane(s,w,17)),out=new Uint8Array(w*h*4)
  for(let k=0,o=0;k<w*h;k++,o+=4){out[o]=r[k];out[o+1]=g[k];out[o+2]=255-r[k]-g[k]-a[k];out[o+3]=a[k]}
  return {w,h,x0,y0,step,data:out}
 }
 // Polylines: point counts, first points relative to the previous line, then steps
 const lines=({n,q,count,start,dx,dy})=>{
  const c=ints(count,n),s=ints(start,n*2),m=c.reduce((a,b)=>a+b,0),u=ints(dx,m-n),v=ints(dy,m-n),out=[]
  for(let i=0,k=0,x=0,y=0;i<n;i++){
   x+=s[i*2];y+=s[i*2+1]
   const p=new Float32Array(c[i]*2);let a=x,b=y;p[0]=a*q;p[1]=b*q
   for(let j=1;j<c[i];j++,k++){a+=u[k];b+=v[k];p[j*2]=a*q;p[j*2+1]=b*q}
   out.push(p)
  }
  return out
 }

 const far=grid(head.far),mid=grid(head.mid),near=grid(head.near)
 weld(mid,far);weld(near,mid)
 far.sea=plane(head.far.sea,far.nx,1);far.veg=plane(head.far.veg,far.nx,17);far.urban=plane(head.far.urban,far.nx,17)
 // Ground level anywhere: the finest grid that covers the point
 const height=(x,y)=>{const r=Math.max(Math.abs(x),Math.abs(y));return sample(r<=-near.x0?near:r<=-mid.x0?mid:far,x,y)}

 const buildings=[]
 for(const g of head.buildings){
  const {n,q}=g,x=sums(g.x,n),y=sums(g.y,n),base=sums(g.base,n),tall=ints(g.height,n),floors=raw(g.floors),kind=raw(g.kind),count=raw(g.count),first=ints(g.first,n*2)
  let m=0;for(let i=0;i<n;i++)m+=count[i]
  const dx=ints(g.dx,m-n),dy=ints(g.dy,m-n),all=new Float32Array(m*2)
  for(let i=0,k=0,o=0;i<n;i++){
   const ring=all.subarray(o,o+count[i]*2);o+=count[i]*2
   let a=x[i]+first[i*2],b=y[i]+first[i*2+1],low=1e9
   for(let j=0;j<count[i];j++){
    if(j){a+=dx[k];b+=dy[k++]}
    ring[j*2]=a*q;ring[j*2+1]=b*q;low=Math.min(low,height(a*q,b*q))
   }
   const f=kind[i],stacked=!!(f&16),z=base[i]*q
   // foot: where the walls have to start so that no corner hangs in the air; stacked parts stand on another building
   buildings.push({x:x[i]*q,y:y[i]*q,base:z,top:(base[i]+tall[i])*q,foot:stacked?z:Math.min(z,low-.3),floors:floors[i],kind:f&7,src:f>>3&1,stacked,estimated:!!(f&32),stand:false,ring})
  }
 }

 const R=head.roads,cls=raw(R.cls),wide=raw(R.w),name=sums(R.name,R.n),deck=sums(R.deck.z,R.deck.n)
 let at=0
 const roads=lines(R).map((p,i)=>{
  const level=cls[i]>>3,z=new Float32Array(p.length/2)
  for(let j=0;j<z.length;j++)z[j]=level?deck[at++]*R.deck.q:height(p[j*2],p[j*2+1])
  return {cls:cls[i]&7,name:R.names[name[i]],w:wide[i]/10,level,...dense(p,z,12,level?null:height)}
 })

 const flat=a=>new Float32Array(a.flat()),c=head.course
 const course={z:c.z,track:c.track.map(flat),trackNames:c.trackNames,pitches:c.pitches.map(flat),pitchInfo:c.pitchInfo,stands:c.stands.map(flat),standInfo:c.standInfo,other:c.other.map(o=>({...o,pts:flat(o.pts)}))}
 // Buildings that are one of the grandstands, for scenes that model the stands themselves
 for(const b of buildings)if(b.kind===5&&Math.hypot(b.x-400,b.y+110)<330)b.stand=course.stands.some(s=>inside(s,b.x,b.y)||s.some((_,i)=>!(i&1)&&inside(b.ring,s[i],s[i+1])))

 const t=head.trees,tx=sums(t.x,t.n),ty=sums(t.y,t.n),th=raw(t.h),trees=new Float32Array(t.n*3)
 for(let i=0;i<t.n;i++){trees[i*3]=tx[i]*t.q;trees[i*3+1]=ty[i]*t.q;trees[i*3+2]=th[i]/4}
 const S=head.seaMask
 return {
  far,mid,near,height,seaZ:head.seaZ,
  mask:rgba(head.mask),wideMask:rgba(head.wideMask),
  seaMask:{w:S.w,h:S.h,x0:S.x0,y0:S.y0,step:S.step,data:plane(S.data,S.w,17)},
  buildings,roads,tram:lines(head.tram),trees,course,landmarks:head.landmarks,credit:head.credit
 }
}

export function sample({nx,ny,x0,y0,step,h},x,y){
 const u=Math.min(nx-1.001,Math.max(0,(x-x0)/step)),v=Math.min(ny-1.001,Math.max(0,(y-y0)/step)),i=u|0,j=v|0,k=j*nx+i,s=u-i,t=v-j
 return (h[k]*(1-s)+h[k+1]*s)*(1-t)+(h[k+nx]*(1-s)+h[k+nx+1]*s)*t
}
// Puts the border of a grid exactly on the surface of the coarser one around it, so that the two meshes meet without cracks
function weld(g,outer){
 for(let i=0;i<g.nx;i++)for(const [a,b] of [[i,0],[i,g.ny-1],[0,i],[g.nx-1,i]])g.h[b*g.nx+a]=sample(outer,g.x0+a*g.step,g.y0+b*g.step)
}
export function inside(ring,x,y){
 let odd=false
 for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2)if(ring[i+1]>y!==ring[j+1]>y&&x<(ring[j]-ring[i])*(y-ring[i+1])/(ring[j+1]-ring[i+1])+ring[i])odd=!odd
 return odd
}
// Adds points so that no step is longer than max; on the ground they take the ground's level
function dense(p,z,max,ground){
 const pts=[],up=[]
 for(let i=0;i<z.length;i++){
  if(i){
   const a=i*2-2,x=p[a],y=p[a+1],dx=p[a+2]-x,dy=p[a+3]-y,n=Math.ceil(Math.hypot(dx,dy)/max)
   for(let k=1;k<n;k++){const t=k/n;pts.push(x+dx*t,y+dy*t);up.push(ground?ground(x+dx*t,y+dy*t):z[i-1]+(z[i]-z[i-1])*t)}
  }
  pts.push(p[i*2],p[i*2+1]);up.push(z[i])
 }
 return {pts:new Float32Array(pts),z:new Float32Array(up)}
}
// Only for a scene that still draws map.json's own heights inside +-700 m: bends the middle grid so that it meets them.
// (city.near covers the same 201 x 201 points and is the better ground: see the notes in ATTRIBUTION.md.)
export function matchBorder(city,heights,band=210){
 const {mid}=city,n=heights.length,E=(n-1)*3.5,old={nx:n,ny:n,x0:-E,y0:-E,step:7,h:Float32Array.from(heights.flat())},h=mid.h.slice()
 for(let j=0,k=0;j<mid.ny;j++)for(let i=0;i<mid.nx;i++,k++){
  const x=mid.x0+i*mid.step,y=mid.y0+j*mid.step,a=Math.max(-E,Math.min(E,x)),b=Math.max(-E,Math.min(E,y)),t=Math.max(0,1-Math.hypot(x-a,y-b)/band)
  if(t)h[k]+=(sample(old,a,b)-sample(mid,a,b))*t*t*(3-2*t)
 }
 return {...mid,h}
}
