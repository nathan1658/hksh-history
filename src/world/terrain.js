// Land, sea and the wooded hills round the valley, 1922-2022.
//  - One adaptive mesh from the kerbs of the hospital to the ridges 13 km away, so there is no seam between detail levels.
//  - What grows or is built on it is painted from four dated maps (1922, 1950, 1980, 2022) that are drawn on the graphics card at start-up.
//  - Woods beyond the planted trees are a shell over the hillside in which every pixel looks for the crown it hits.
//  - The harbour has the shoreline of the year: Praya East, Causeway Bay, Wan Chai North and Central fill up one after the other.
import {T,Pass,target,U,rng,sat,mix,smooth,min,max,hypot,breathe} from '../engine/util.js'
import {COMMON} from '../engine/glsl.js'
import {Kit} from '../engine/kit.js'
import blocks from '../blocks.json'
import {LOT,OLDLOT,DECK,MODERN,TERR22,TERR31,TRACK,FLIGHTS,PANELS,CLEARED,RING,SLIDE,lotAt,stageAt,inside,edge,follow} from '../campus/site.js'
import {sample} from './data.js'
import {grow,Low,LOWMAP,SHAPES,SWARD_M,LEAF_M,MAP as GROWN} from './scrub.js'
const {abs,floor,ceil,sqrt,log,sin,cos,atan2,PI,round}=Math
const SEA=-6.8,PLANTED=260 // real trees are planted out to this distance from the hospital
const f1=v=>Number.isInteger(v)?v+'.':''+v
// ---- Years. The page's axis runs 0-8; this is the smooth calendar behind it.
const CAL=[[0,1922],[1,1927],[1.14,1928],[1.28,1930],[1.45,1931],[2,1932],[2.45,1950],[2.62,1953],[3,1956],[3.15,1967],[3.32,1979],[3.45,1986],[3.65,1988],[3.94,1991],[4,1993],[4.71,1998],[5,2000],[5.1,2003],[5.64,2006],[6.25,2007.3],[7,2008.4],[8,2022]]
const table=(k,x)=>{let i=1;while(i<k.length-1&&x>k[i][0])i++;const [a,u]=k[i-1],[b,v]=k[i];return u+(v-u)*sat((x-a)/(b-a))}
const calendar=p=>table(CAL,p)
// How much each of four dated maps counts in a given year
function share(year,at,out){let i=0;while(i<2&&year>at[i+1])i++;const t=sat((year-at[i])/(at[i+1]-at[i]));out.set(0,0,0,0);out.setComponent(i,1-t);out.setComponent(i+1,t);return out}
const COVER=[1922,1950,1980,2022]
// The shoreline stands still between the reclamations: 1922-29 Praya East, 1951-72 Victoria Park and Wan Chai North, 1993-2012 Convention Centre and Central
function shoreShare(y,out){const k=y<1951?[0,sat((y-1922.5)/6.5)]:y<1993?[1,sat((y-1951)/21)]:[2,sat((y-1993)/19)];out.set(0,0,0,0);out.setComponent(k[0],1-k[1]);out.setComponent(k[0]+1,k[1]);return out}

// ---- Adaptive mesh. Right triangles over one lattice of 2 m steps are halved wherever the ground bends more than the eye would forgive;
// a triangle is only halved together with its neighbour, so there are no cracks and no skirts.
const N0=16384,HALFN=8192,BAND=[256,256,1024,1024,1024] // lattice width, its middle, and how far (in steps) each fine level reaches
const reach=k=>BAND[k]??HALFN
function lattice(H){
 const grid=(st,R)=>{const n=2*R/st+1,a=new Float32Array(n*n);for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k++)a[k]=H((i*st-R)*2,(j*st-R)*2);return a}
 const A=grid(1,256),B=grid(4,1024),C=grid(32,HALFN)
 return (i,j)=>{const x=i-HALFN,y=j-HALFN,r=max(abs(x),abs(y));return r<=256?A[(y+256)*513+x+256]:r<=1024?B[((y+1024)>>2)*513+((x+1024)>>2)]:C[(j>>5)*513+(i>>5)]}
}
function refine(h,tol,leg){
 const on=[];for(let k=0;k<14;k++){const n=2*reach(k)/(1<<k)+1;on.push(new Uint8Array(n*n))}
 const at=(k,i,j)=>{const R=reach(k),o=HALFN-R;return ((j-o)>>k)*(2*R/(1<<k)+1)+((i-o)>>k)}
 for(let k=0;k<14;k++){
  const s=1<<k,R=reach(k),o=HALFN-R,n=2*R/s+1,m=on[k],up=on[k+1],test=k<2?248:k<5?980:HALFN
  // Edge midpoints first (they need both cell centres beside them), then centres (they need two edge midpoints of the next level)
  for(let pass=0;pass<2;pass++)for(let b=0;b<n;b++){
   const j=o+b*s,oy=b&1;if(pass&&!oy)continue
   for(let a=pass?1:1-oy;a<n;a+=2){
    const i=o+a*s,q=b*n+a,x=(i-HALFN)*2,y=(j-HALFN)*2
    let e=m[q],p0,p1,q0,q1
    if(pass){const w=((i-s)/(2*s))&1,v=((j-s)/(2*s))&1;p0=w?i-s:i+s;p1=w?i+s:i-s;q0=v?j-s:j+s;q1=v?j+s:j-s}
    if(!e&&max(abs(i-HALFN),abs(j-HALFN))<=test){
     const r=hypot(x,y);if(s*2>leg(r,x,y))e=1
     else{const c=h(i,j),d=pass?(h(p0,q0)+h(p1,q1))/2:oy?(h(i,j-s)+h(i,j+s))/2:(h(i-s,j)+h(i+s,j))/2;if(abs(c-d)>tol(r,x,y))e=1}
    }
    if(!e)continue;m[q]=1
    if(pass){if(up){up[at(k+1,p0,q1)]=1;up[at(k+1,p1,q0)]=1}}
    else{const c=(u,v)=>{const g=u-o>>k,l=v-o>>k;if(g>=0&&l>=0&&g<n&&l<n)m[l*n+g]=1};if(oy){c(i-s,j);c(i+s,j)}else{c(i,j-s);c(i,j+s)}}
   }
  }
 }
 return (i,j)=>{const b=i|j,k=31-Math.clz32(b&-b),R=reach(k);return max(abs(i-HALFN),abs(j-HALFN))<=R&&on[k][at(k,i,j)]}
}
function triangles(on,emit){
 const cut=(ax,ay,bx,by,cx,cy)=>{
  if(abs(bx-cx)+abs(by-cy)>1){const x=(bx+cx)/2,y=(by+cy)/2;if(Number.isInteger(x)&&Number.isInteger(y)&&on(x,y)){cut(x,y,ax,ay,bx,by);cut(x,y,cx,cy,ax,ay);return}}
  emit(ax,ay,bx,by,cx,cy)
 }
 cut(N0,0,N0,N0,0,0);cut(0,N0,0,0,N0,N0)
}
// Polygons with a hole: cut a convex piece out of a convex polygon, both counter-clockwise lists of [x,y,...]
function subtract(poly,hole,out){
 let rest=poly
 for(let i=0;i<hole.length;i++){
  const a=hole[i],b=hole[(i+1)%hole.length],side=p=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]),inn=[],outn=[]
  for(let k=0;k<rest.length;k++){
   const p=rest[k],q=rest[(k+1)%rest.length],u=side(p),v=side(q)
   if(u>=-1e-7)inn.push(p);if(u<=1e-7)outn.push(p) // a corner on the line belongs to both sides, or a sliver of ground is lost
   if(u>1e-7&&v<-1e-7||u<-1e-7&&v>1e-7){const t=u/(u-v),m=p.map((c,n)=>c+(q[n]-c)*t);inn.push(m);outn.push(m)}
  }
  if(area(outn)>1e-5)out.push(outn)
  if(area(inn)<1e-5)return
  rest=inn
 }
}
const area=p=>{let s=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];s+=a[0]*b[1]-a[1]*b[0]}return p.length<3?0:s/2}
// Ears of a simple counter-clockwise ring, so that a bent outline can be cut out piece by piece
function ears(ring){
 const r=ring.slice(),out=[]
 while(r.length>3){
  let done=false
  for(let i=0;i<r.length&&!done;i++){
   const a=r[(i+r.length-1)%r.length],b=r[i],c=r[(i+1)%r.length];if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])<=0)continue
   if(r.some(p=>p!==a&&p!==b&&p!==c&&within(a,b,c,p)))continue
   out.push([a,b,c]);r.splice(i,1);done=true
  }
  if(!done)break
 }
 out.push(r);return out
}
const within=(a,b,c,p)=>{const s=(u,v)=>(v[0]-u[0])*(p[1]-u[1])-(v[1]-u[1])*(p[0]-u[0]);return s(a,b)>=0&&s(b,c)>=0&&s(c,a)>=0}
// ---- Lines and the level of the ground
function dense(l,step){const o=[l[0]];for(let i=1;i<l.length;i++){const a=l[i-1],b=l[i],m=max(1,ceil(hypot(b[0]-a[0],b[1]-a[1])/step));for(let k=1;k<=m;k++)o.push([mix(a[0],b[0],k/m),mix(a[1],b[1],k/m)])}return o}
const side=(l,i,d)=>{const a=l[max(0,i-1)],b=l[min(l.length-1,i+1)],x=b[0]-a[0],y=b[1]-a[1],n=hypot(x,y)||1;return [l[i][0]-y/n*d,l[i][1]+x/n*d]} // d metres to the left
// Distance to the edge of the nearest carriageway (negative on it), on the same 2 m grid as the ground
function roadField(ground){
 const {nx,step,x0}=ground.grid,f=new Float32Array(nx*nx).fill(99),q=7
 for(const r of ground.lines){
  if(r.cls>4)continue;const P=r.pts,hw=r.w/2+(r.cls===4?.9:0) // footpaths sink less: they count as if their edge lay farther in
  for(let s=0;s<P.length/2-1;s++){
   const ax=P[s*2],ay=P[s*2+1],dx=P[s*2+2]-ax,dy=P[s*2+3]-ay,L=dx*dx+dy*dy||1,R=hw+q
   const i0=max(0,ceil((min(ax,ax+dx)-R-x0)/step)),i1=min(nx-1,floor((max(ax,ax+dx)+R-x0)/step)),j0=max(0,ceil((min(ay,ay+dy)-R-x0)/step)),j1=min(nx-1,floor((max(ay,ay+dy)+R-x0)/step))
   for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x=i*step+x0,y=j*step+x0,t=sat(((x-ax)*dx+(y-ay)*dy)/L),d=hypot(x-ax-dx*t,y-ay-dy*t)-(r.cls===4?r.w/2-1.6:hw),k=j*nx+i;if(d<f[k])f[k]=d}
  }
 }
 return {nx,ny:nx,x0,y0:x0,step,h:f}
}
const flatRing=r=>r.length&&r[0].length?r:Array.from({length:r.length/2},(_,i)=>[r[i*2],r[i*2+1]])
// The ground as this module draws it: the shared level, let down a little where streets and racecourse lay their own surface.
function surfaceLevel(ctx,roads){
 const {ground,city}=ctx,B=flatRing(city.course.other.find(o=>/boundary/.test(o.name)).pts),bx=[min(...B.map(p=>p[0])),max(...B.map(p=>p[0]))],by=[min(...B.map(p=>p[1])),max(...B.map(p=>p[1]))]
 const grid=ground.grid,n=grid.nx,low=new Float32Array(n*n)
 for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k++)low[k]=grid.h[k]-.24*(1-smooth(.4,2.6,roads.h[k]))
 const inCourse=(x,y)=>x>bx[0]&&x<bx[1]&&y>by[0]&&y<by[1]&&inside(B,x,y)
 return (x,y)=>{
  const r=max(abs(x),abs(y));let h=r<358?low[((y+360)/2|0)*n+((x+360)/2|0)]:ground.height(x,y)
  if(x>-60&&x<650&&y<-60&&y>-490&&inCourse(x,y)){const e=edge(B,x,y);h=mix(h,min(h-.22,city.course.z-.18),smooth(0,3,e))}
  return h
 }
}
// Which triangles of the lattice have to be small
const LEG=(r,x,y)=>r<120?8:r<360?16:r<720?32:r<1500?64:r<3200?256:1e9
function tolerance(detail){const q=1/max(.35,detail);return r=>q*(r<70?.035:r<360?.035+(r-70)*.0003:r<800?.125+(r-360)*.0009:r<1700?.52+(r-800)*.0013:1.7+(r-1700)*.0011)}
// Trees, seen from the vertex: how tall the woods stand in each of the four dated maps
function treeHeights(ctx){
 const {city}=ctx,m=city.mask,w=city.wideMask
 return (x,y,z,out)=>{
  let c=0;const r=max(abs(x),abs(y))
  if(r<1560){const i=round((x-m.x0)/m.step),j=round((y-m.y0)/m.step);for(let b=-2;b<=2;b+=2)for(let a=-2;a<=2;a+=2){const k=((j+b)*m.w+i+a)*4;if(k>=0&&k<m.data.length)c=max(c,m.data[k])}c/=255}
  else if(r<6900){const i=round((x-w.x0)/w.step),j=round((y-w.y0)/w.step);c=w.data[(j*w.w+i)*4]/255*1.15}
  const today=c<.12?0:sat((-5*log(1-min(.95,c))+2.2)/25),hill=smooth(3,11,z)
  out[0]=c>.12||hill>.2?.24*max(hill,.5*sat(c*3)):0;out[1]=out[0]?max(out[0],mix(.26,.36,sat(c))):0;out[2]=today?max(.2,today*.86):0;out[3]=today;if(hypot((x-790)/175,(y+285)/125)<1)out[0]=out[1]=.3
  return out
 }
}
// ---- The land as meshes: tiles that share one set of vertices, the hole for the hospital's lot, and a coarse twin for shadows and mirrors
const WOOD=[20,10] // centre of the planted woods; the crown shell takes over beyond them
class Verts{
 constructor(n){this.n=0;this.p=new Float32Array(n*3);this.t=new Uint8Array(n*4);this.f=new Float32Array(n)}
 room(k){if(this.n+k<=this.f.length)return;const c=(this.n+k)*1.6|0,g=(K,a,s)=>{const b=new K(c*s);b.set(a);return b};this.p=g(Float32Array,this.p,3);this.t=g(Uint8Array,this.t,4);this.f=g(Float32Array,this.f,1)}
 add(x,y,z,own=0){this.room(1);const i=this.n++;this.p[i*3]=x;this.p[i*3+1]=z;this.p[i*3+2]=-y;this.f[i]=own;return i}
}
const tileOf=(x,y)=>{const r=hypot(x,y),a=(atan2(y,x)/(2*PI)+1)%1;return r<330?floor(a*2)%2:2+floor(a*4)%4+(r<760?0:r<1700?4:8)} // few and large: the camera stands in the middle of them anyway
const TILES=14
function landMesh(h,on,H,holes,far=13010,lattice2=true){
 const v=new Verts(70000),ids=new Map(),tri=[],tiles=[],box=holes.length?[min(...holes.flat().map(p=>p[0]))-3,max(...holes.flat().map(p=>p[0]))+3,min(...holes.flat().map(p=>p[1]))-3,max(...holes.flat().map(p=>p[1]))+3]:null
 const bb=holes.map(q=>[min(...q.map(p=>p[0])),max(...q.map(p=>p[0])),min(...q.map(p=>p[1])),max(...q.map(p=>p[1]))])
 const vert=(i,j)=>{const k=j*(N0+1)+i;let q=ids.get(k);if(q===undefined){q=v.add((i-HALFN)*2,(j-HALFN)*2,h(i,j));ids.set(k,q)}return q}
 const loose=new Map(),point=(x,y,z)=>{const k=round(x*64)+','+round(y*64);let q=loose.get(k);if(q===undefined){q=v.add(x,y,z);loose.set(k,q)}return q}
 triangles(on,(a,b,c,d,e,f)=>{
  const cx=((a+c+e)/3-HALFN)*2,cy=((b+d+f)/3-HALFN)*2;if(max(abs(cx),abs(cy))>far)return
  const x0=(min(a,c,e)-HALFN)*2,x1=(max(a,c,e)-HALFN)*2,y0=(min(b,d,f)-HALFN)*2,y1=(max(b,d,f)-HALFN)*2
  if(box&&x1>box[0]&&x0<box[1]&&y1>box[2]&&y0<box[3]){
   const hit=holes.filter((q,i)=>x1>bb[i][0]&&x0<bb[i][1]&&y1>bb[i][2]&&y0<bb[i][3])
   if(hit.length){
    const P=[[(a-HALFN)*2,(b-HALFN)*2,h(a,b)],[(c-HALFN)*2,(d-HALFN)*2,h(c,d)],[(e-HALFN)*2,(f-HALFN)*2,h(e,f)]],key=new Map(P.map((p,i)=>[p[0]+','+p[1],[[a,b],[c,d],[e,f]][i]]))
    let parts=[P];for(const q of hit){const nx=[];for(const s of parts)subtract(s,q,nx);parts=nx}
    if(!(parts.length===1&&parts[0].length===3&&parts[0].every((p,i)=>p===P[i]))){
     for(const s of parts){const id=s.map(p=>{const k=key.get(p[0]+','+p[1]);return k?vert(...k):point(...p)});for(let k=1;k<id.length-1;k++){if(id[0]===id[k]||id[k]===id[k+1]||id[0]===id[k+1])continue;tri.push(id[0],id[k],id[k+1]);tiles.push(tileOf(cx,cy))}}
     return
    }
   }
  }
  tri.push(vert(a,b),vert(c,d),vert(e,f));tiles.push(tileOf(cx,cy))
 })
 return {v,tri,tiles}
}
// A strip hanging from the edge of a hole, facing into it. It hangs from the cut triangles themselves, so no slit opens above it
function skirt(m,line,down){
 const {v,tri,tiles}=m,n=tri.length,on=i=>{const x=v.p[i*3],y=-v.p[i*3+2];return abs(x)<120&&abs(y)<90&&edge(line,x,y)<.02},hang=i=>{const [x,z,y]=[v.p[i*3],v.p[i*3+1],-v.p[i*3+2]];return [v.add(x,y,z,1),v.add(x,y,z-down,1)]}
 for(let t=0;t<n;t+=3){const q=[tri[t],tri[t+1],tri[t+2]],o=q.map(on);for(let k=0;k<3;k++){const e=(k+1)%3;if(!o[k]||!o[e])continue
  const x=(v.p[q[k]*3]+v.p[q[e]*3])/2,y=-(v.p[q[k]*3+2]+v.p[q[e]*3+2])/2;if(edge(line,x,y)>.02)continue
  const [a,b]=hang(q[e]),[c,d]=hang(q[k]);tri.push(a,d,b,a,c,d);tiles.push(0,0)}}
}
function finish(m,trees){
 const {v,tri,tiles}=m,n=v.n,P=v.p,N=new Float32Array(n*3),out=[0,0,0,0]
 for(let t=0;t<tri.length;t+=3){
  const a=tri[t]*3,b=tri[t+1]*3,c=tri[t+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],wx=P[c]-P[a],wy=P[c+1]-P[a+1],wz=P[c+2]-P[a+2],nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx,l=1/(sqrt(nx*nx+ny*ny+nz*nz)||1),k=sqrt(l) // small triangles describe their corner better
  for(const q of [a,b,c]){N[q]+=nx*l*k;N[q+1]+=ny*l*k;N[q+2]+=nz*l*k}
 }
 const Q=new Int8Array(n*4);for(let i=0;i<n;i++){const x=N[i*3],y=N[i*3+1],z=N[i*3+2],l=127/(sqrt(x*x+y*y+z*z)||1);Q[i*4]=x*l;Q[i*4+1]=y*l||127;Q[i*4+2]=z*l;Q[i*4+3]=v.f[i]*127}
 if(trees)for(let i=0;i<n;i++){const x=P[i*3],y=-P[i*3+2];trees(x,y,P[i*3+1],out);for(let k=0;k<4;k++)v.t[i*4+k]=out[k]*255}
 // Sort triangles by tile so that each tile is one run of the index
 const count=new Int32Array(TILES+1);for(const t of tiles)count[t+1]++;for(let i=0;i<TILES;i++)count[i+1]+=count[i]
 const at=count.slice(),I=new Uint32Array(tri.length);for(let t=0;t<tiles.length;t++){const o=at[tiles[t]]++*3;I[o]=tri[t*3];I[o+1]=tri[t*3+1];I[o+2]=tri[t*3+2]}
 return {n,P:P.subarray(0,n*3),N:Q,trees:v.t.subarray(0,n*4),I,runs:count}
}
// ---- Shorelines, sea on the right of each line. The first two and Kowloon's are the ones the city dates its houses by.
const S_EAST=[[-1200,-3520],[-300,-3330],[108,-3197],[273,-2970],[436,-2746],[566,-2535],[560,-2272],[460,-2088],[314,-1876],[258,-1640],[300,-1450],[352,-1213],[400,-1150]],S_WEST=[[1760,300],[2050,330],[2480,430],[2964,518],[3400,650],[3900,860],[4700,1300]]
const SHORE22=[...S_EAST,[520,-1210],[690,-1190],[800,-1050],[830,-880],[930,-640],[1050,-420],[1110,-300],[1152,-93],[1229,6],[1313,99],[1388,182],[1604,228],...S_WEST]
const SHORE31=[...S_EAST,[600,-1240],[860,-1165],[966,-953],[1046,-821],[1187,-513],[1422,-225],[1695,24],[1872,130],[2060,300],...S_WEST.slice(2)]
const SHORE80=[[-1200,-3860],[-300,-3680],[200,-3390],[520,-3060],[760,-2660],[868,-2400],[880,-1900],[640,-1800],[700,-1650],[884,-1330],[900,-1185],[1010,-1130],[1060,-1240],[1170,-1290],[1195,-1010],[1290,-870],[1420,-765],[1610,-560],[1700,-430],[1830,-300],[1950,-170],[2080,-40],[2270,100],[2480,195],[2690,222],[2850,325],[3080,415],[3400,590],[3900,800],[4700,1230]]
const K_WEST=[[7357,-3212],[6449,-3274],[5060,-3024],[4315,-2647],[3683,-2008]]
const KOWLOON=[...K_WEST,[2900,-1090],[2760,-1250],[2800,-1550],[2789,-1852],[2910,-2410],[2700,-2800],[2560,-3050],[2032,-3406],[2300,-3900],[2948,-4445],[3071,-5518],[2600,-6300],[1800,-6500],[1000,-6350],[200,-6150],[-600,-6050],[-1500,-6050],[-2000,-6100],[-2500,-5800],[-3500,-5600]]
const KOWLOON80=[...K_WEST,[3230,-1460],[3050,-1130],[2950,-900],[2400,-800],[1700,-1700],[1450,-3000],[1700,-4300],[0,-4700],[-2500,-4800],[-3500,-5000]] // only the west was still missing
const KELLETT=[1125,-1205,46],CANAL=[712,-470,1008,-842,11] // Kellett Island; the Bowrington canal, open until the 1960s
// ---- What photographs and maps show of land cover, as areas in site metres
const AREAS={
 // Old woods of the 1920s: the belt over the racecourse and the cemeteries, Leighton Hill, Caroline Hill
 wood22:[[[62,-46],[180,-42],[300,-24],[430,-8],[545,-62],[640,-128],[700,-60],[640,70],[540,140],[420,130],[300,96],[150,60],[84,34],[62,4]],[[300,-640],[350,-560],[450,-540],[512,-615],[462,-722],[350,-722]],[[40,-800],[150,-905],[320,-880],[330,-780],[180,-700],[60,-720]],[[-330,-420],[-60,-480],[120,-520],[80,-590],[-300,-520]],[[690,-300],[770,-335],[880,-300],[905,-235],[830,-205],[720,-230]]],
 // Woods in the late 1950s: the whole lower slope behind the hospital and the hills round the course
 wood50:[[[-360,150],[-230,100],[-120,150],[-90,70],[-20,40],[70,20],[130,40],[260,90],[330,170],[250,300],[60,330],[-80,330],[-200,300],[-330,260]],[[62,-40],[300,-24],[430,-8],[545,-62],[640,-128],[720,-40],[640,110],[420,150],[150,66]],[[300,-640],[350,-560],[450,-540],[512,-615],[462,-722],[350,-722]],[[83,-9],[108,-11],[128,2],[132,42],[83,52]],[[0,-800],[150,-925],[330,-890],[330,-770],[180,-680],[40,-700]],[[-420,-420],[-60,-470],[150,-515],[110,-620],[-360,-560]]],
 // Slopes cut bare for building in the 1950s: the knoll below Stubbs Road, over Fung Fai Terrace, behind and beside the temple, the ridge
 bare50:[[[-240,382],[-120,382],[-112,452],[-165,484],[-246,452]],[[-94,98],[-58,104],[-66,152],[-82,152]],[[-38,60],[-33,76],[-25,79],[-19,75],[-17,60],[-24,56]],[[80,-43],[118,-43],[118,-20],[108,-12.5],[84,-9.5],[80,-9.5]],[[43,10],[84,10],[84,20],[45,21]],[[8,426],[102,430],[108,502],[28,508]],[[-206,106],[-150,104],[-150,140],[-158,180],[-175,202],[-210,186]],[[-520,-390],[-300,-360],[-280,-330],[-500,-350]]],
 // Building terraces of the early 1920s: Fung Fai Terrace, earth works along the valley's south side, bare ground beside Shan Kwong Road
 bare22:[[[-168,92],[-102,98],[-54,34],[-38,48],[-68,112],[-100,146],[-162,138]],[[-330,-10],[-240,-30],[-190,-10],[-200,40],[-300,50]],[[-45,-18],[-87,3],[-131,2],[-200,-65],[-120,-78],[-76,-53],[-55,-15]],[[-260,-250],[-120,-250],[-90,-290],[-240,-310]]],
 // Cemeteries north of the temple, on terraces: the Parsee one first, then the colonial and the catholic
 grave:[[[92,10],[104,-6],[122,-10],[128,-30],[156,-36],[262,-20],[400,-6],[470,-26],[556,-78],[632,-126],[652,-60],[600,36],[520,104],[420,112],[330,92],[240,70],[176,62],[120,62],[96,42]]],
 field:[[[-68,-74],[-180,-44],[-300,-24],[-420,-44],[-560,-84],[-640,-130],[-560,-184],[-420,-196],[-300,-206],[-180,-226],[-84,-222],[-64,-160]],[[-112,-4],[-113,58],[-134,92],[-172,88],[-214,74],[-262,46],[-256,2],[-190,14],[-150,-2]]]
}
// Streets that existed about 1922, and those that lay as fresh pale cuts on the hills
const OLD_ROADS=/Queen's Road|Johnston|Wan Chai Road|Morrison Hill Road|Leighton|Wong Nai Chung|Shan Kwong|Broadwood|Stubbs|Kennedy|Bowen|Tai Hang|Blue Pool|Percival|Yee Wo|Causeway Road|King's Road|Caroline Hill|Canal Road [EW]|Connaught Road|Des Voeux|Garden Road|Magazine Gap|Peak|Tung Lo Wan|Jardine's Baz|Village Road|Nathan|Canton Road|Chatham|Salisbury|Sports Road|Link Road|Hennessy|Wood Road|Ship Street|Spring Garden|Cross Street|Hospital Road|Caine|Robinson|Conduit|Bonham|Hollywood|Queensway|MacDonnell|Barker|Plantation|Black's Link|Middle Gap/
const CUT_ROADS=/Stubbs|Wong Nai Chung Gap|Bowen|Tai Hang|Broadwood|Peak Road|Magazine Gap|Barker|Black's|Middle Gap|Repulse|Mount/
// Bare granite faces on the side of Mount Nicholson that looks down on the course, placed from the photograph of 2008
const BLUFFS=[[-906,545,31],[-874,589,17],[-866,524,21],[-828,619,13]],BLUFF=`float bluff(vec2 w){if(abs(w.x+868.)>90.||abs(w.y+570.)>100.)return 0.;vec2 q=w+(vec2(vnoise(w/11.),vnoise(w/11.+9.))-.5)*20.;float b=0.;${BLUFFS.map(([x,y,r])=>`b=max(b,1.-length(q-vec2(${f1(x)},${f1(-y)}))/${f1(r)});`).join('')}return smoothstep(.20,.46,b+(vnoise(w/5.3+4.)*.6+vnoise(w/2.1)*.4-.5)*.8*step(.001,b));}`
// The spur behind the temple. The survey's grid smooths it down to a gentle rise, but it goes up from about 8 m to 25 m within a few steps
// and on to a terrace with graves at 34 m (two aerial views of 2014-17 that show the same corners). Its brow bends back beside the temple.
// Raised before anything else is built, so that every part of the set stands on the same hill. Level along y; then how far that lies farther up the hill.
const SPUR=[[-35,7.4],[-30.6,7.9],[-24,16.7],[-12.7,24.9],[-11,25.4],[-7.4,28],[-1.7,28.8],[1.5,30.4],[3.7,31.6],[8,33.1],[24,34.2],[44,35.6],[54,36.8],[66,40]],BEND=x=>3.8*smooth(97,109,x)+.25*max(0,x-109)
function spur(ground){
 if(ground.spur)return;ground.spur=true;const g=ground.grid,temple=RING.temple
 for(let j=0,k=0;j<g.ny;j++)for(let i=0;i<g.nx;i++,k++){
  const x=g.x0+i*g.step,y=g.y0+j*g.step;if(x<60||x>136||y<-36||y>70||inside(temple,x,y))continue
  const up=smooth(-14,-8,y),d=mix(inside(LOT,x,y)?0:edge(LOT,x,y),yards(x,y),up),w=smooth(60,86,x+max(0,16-y)*3)*mix(1,smooth(75,88,x),up)*(1-smooth(112,134,x)) // farther up it passes into the slope behind the wards
  g.h[k]+=min(2.5*max(0,min(d-.9,edge(temple,x,y)-.2)),max(0,table(SPUR,y-BEND(x))-g.h[k])*w)
 }
 // Behind the wards the hill was cut back at about 45 degrees, from the walls of the yard up to a terrace at 39 m. The photograph of 1958 shows
 // the smooth face almost as high as the roof of the South Wing, the one of about 1960 the slope beside that roof, and two aerial views of
 // 2014-17 a stair that zigzags up it to a path at 26 m. The survey's grid runs through all this at an even, gentle slope.
 for(let j=0,k=0;j<g.ny;j++)for(let i=0;i<g.nx;i++,k++){
  const x=g.x0+i*g.step,y=g.y0+j*g.step;if(x<18||x>92||y<-12||y>68||inside(temple,x,y))continue
  const z0=g.h[k],top=z0+2.3*max(0,yards(x,y)-.9)+20*smooth(25,27,x)*(1-smooth(42.2,44.5,x))*smooth(.9,1.9,y);let z=min(top,z0+max(0,cutting(x,y)-z0)*cutAt(x,y)) // beside the wing of the 1950s a wall holds it at full height
  for(const [line,drop,r0,r1] of BENCH){const [h,d]=follow(line,x,y);if(d<r1)z=min(top,mix(h-drop,z,smooth(r0,r1,d)))}
  g.h[k]=z
 }
 // Behind Phase Two the hill comes down to the edge of a yard at 21.5 m, up to 2.5 m above the survey's grid (same aerial views)
 for(let j=0,k=0;j<g.ny;j++)for(let i=0;i<g.nx;i++,k++){
  const x=g.x0+i*g.step,y=g.y0+j*g.step;if(x<-45||x>2||y<24||y>52||inside(LOT,x,y))continue
  const d=nearLine(BANK,x,y);g.h[k]=max(g.h[k],mix(21.7+.22*d,g.h[k],smooth(6,13,d)))
 }
}
const BANK=[-13,32.3,-24,27.8,-30,34.8]
export const MOSS=[[1953,56],[1958.2,56.5],[1960,66],[1963,75],[1969,92]] // year, and how far to the right the plaster of the face had turned black
const CUTTING=[[-12,8],[-9,9.7],[-5,14],[-2.5,17],[2,21.5],[6.5,25.9],[8,27.3],[10,29.1],[13,31.9],[17,35.8],[20,38.6],[24,39.1],[31,39.4],[44,39.8],[54,40.4],[66,42.2]]
const LEDGE=[[-12,8],[-10,9.5],[-3.6,20.2],[0,20.6],[2,21.5]] // where the lower flight of the stair ends, at the right
// Where the slope was levelled: a line [x, y, z], how far the ground lies below it, and between which distances it passes into the slope again. The
// corner beside the rear wing of the Central Block, the wall behind the wing of the 1950s, the small terrace, the path and both flights of the stair.
const BENCH=[[[[27.3,2.4,18.9],[29,5.6,19.9],[31,9.2,20.7],[32.6,12.4,20.9],[31.8,15.6,20.6],[28,17.6,20.1],[23.5,20.2,19.6]],0,.8,4.5],[[[31,1.9,18.7],[42.6,1.7,18.6]],0,.8,5],[[[46.6,-1.5,16],[54.4,-1.5,16]],0,.8,3],[FLIGHTS[1],1.2,1.5,3],[FLIGHTS[0],1,1.3,3.6],[TRACK,.06,1.1,2.4]]
const yards=(x,y)=>inside(DECK,x,y)||inside(MODERN,x,y)?0:min(edge(DECK,x,y),edge(MODERN,x,y)) // distance from the levelled ground of the wings
const cutting=(x,y)=>{const z=table(CUTTING,y-5.5*(1-smooth(44,58,x)));return y<2?mix(z,table(LEDGE,y),smooth(56,70,x)*(1-smooth(73,78,x))):z},cutAt=(x,y)=>{const f=max(0,y-4);return smooth(24+.5*f,34+.7*f,x)*(1-smooth(74,90,x))}
// It was sprayed with concrete in two lifts with a path between them: there in the photograph of 2008, still closed wood in the one of 1993.
// And the trees that had closed over the hillside round it by then. The plants keep to the same outlines.
export const SPRAYED=[[84.4,-30.6],[93,-30.8],[99,-30.2],[104,-28.2],[108.7,-22],[109.5,-19.4],[109.4,-15.6],[106.8,-12.6],[102.2,-10.9],[99,-12],[88.4,-12.6],[87.2,-17],[84.9,-23.4]]
// The face behind the wards was covered with lime plaster. A light drain ran along its edge, up from the Central Block's roof and then level to the
// right (photograph of about 1960, whose line falls on the brow of the slope as it is built here); a second one came down beyond the wing.
export const BROW=[[42.7,11.5],[43,15],[43.5,18],[44.9,19.8],[46.2,21],[47.8,21.9],[50.2,21.9],[52.1,21.2],[54.2,20.6],[57,20.4],[62,20.4],[68,20.4],[73.5,20.3],[78,19.4]]
export const PLASTERED=[[42.8,12],...BROW.slice(1,-1).map(([x,y])=>[x,y-.4]),[78,18.9],[84,17.6],[84,12]]
// Low terraces of vegetable plots behind the Central Block, seen in the photograph of about 1960
export const PLOTS=[[0,60],[0,73],[11,83],[42,83],[33,60],[29,45],[23,39],[6,41],[3.5,52]]
export const matted=(x,y)=>max(smooth(50,60,x),smooth(14,24,x)*smooth(24,34,y),smooth(30,36,x)*smooth(11.5,15,y))*(1-smooth(165,190,x))*smooth(-6,6,y+26*smooth(80,88,x)*(1-smooth(112,130,x)))*(1-smooth(60,85,y))
// Outline of the landslide of June 1925 between Stubbs Road and the terrace behind the house: a hollow at its head, a track below
export const SCAR=(()=>{const V=[5,12.6,19,25,30.3,45,67,90,108,122,132,143],c=y=>table(SLIDE.slice(0,8).reverse().map(q=>[q[1],q[0]]),y),h=y=>mix(SLIDE[3][2],6,sat((y-30.3)/55))+6.5*smooth(110,124,y)+.8;return [...V.map(y=>[c(y)-h(y),y]),...V.reverse().map(y=>[c(y)+h(y),y])]})()
// The estate draws the ground of the lot. Where that is still hillside, the turf runs on over the line and ends inside in a ragged edge. BACK = the
// boundary on the side of the hill, from the street at the right round to the wards at the left; hem = metres inside it, negative beyond it.
const BACK=[...LOT.slice(5),LOT[0]],HEM=7
const hem=(x,y)=>{let m=1e9;for(let i=1;i<BACK.length;i++){const [a,b]=BACK[i-1],dx=BACK[i][0]-a,dy=BACK[i][1]-b,t=sat(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy));m=min(m,hypot(x-a-dx*t,y-b-dy*t))}return inside(LOT,x,y)?m:-m}
// Its five pieces and the years in which the ground of the lot below them was wild: beside the temple until the yard of the wards was dug, above that yard
// until its face was plastered and again since it is green, behind the Central Block until Phase One came, above the old houses at all times, and where
// the concrete path of 2009 runs, until then
const PIECE=(x,y)=>x>42?y<-8.9?0:follow(TRACK,x,y)[1]<1.5?4:1:x>-22.5?2:3,WILD=[p=>p<2.54,p=>p<2.54||p>=3.7,p=>p<3.6,()=>true,p=>p<2.54||p>=3.7&&p<7.07]
const AREA=(name,ring)=>{const X=ring.map(p=>p[0]),Y=ring.map(p=>-p[1]),mid=a=>(min(...a)+max(...a))/2,half=a=>(max(...a)-min(...a))/2+4,n=ring.length // signed distance to an outline, negative inside
 return `const vec2 ${name}_P[${n}]=vec2[${n}](${ring.map(([x,y])=>`vec2(${f1(x)},${f1(-y)})`).join(',')});
float ${name}(vec2 p){if(abs(p.x-(${f1(mid(X))}))>${f1(half(X))}||abs(p.y-(${f1(mid(Y))}))>${f1(half(Y))})return 9.;float d=1e9,s=1.;for(int i=0,j=${n-1};i<${n};j=i++){vec2 e=${name}_P[j]-${name}_P[i],q=p-${name}_P[i],b=q-e*clamp(dot(q,e)/dot(e,e),0.,1.);d=min(d,dot(b,b));bvec3 c=bvec3(p.y>=${name}_P[i].y,p.y<${name}_P[j].y,e.x*q.y>e.y*q.x);if(all(c)||all(not(c)))s=-s;}return s*sqrt(d);}
`}
const SPRAY=AREA('sprayed',SPRAYED)+AREA('plots',PLOTS)+AREA('panels',PANELS)+AREA('cleared',CLEARED)+AREA('plastered',PLASTERED)
const LAND_HALF=[800,3200,13000] // three nested squares of maps; each is four times coarser than the one inside it
const BAKE=COMMON+`
uniform vec4 uL; // half size of this square, metres per texel, level, texels
vec2 here(){return (vUv*2.-1.)*uL.x;}
float ring(vec2 w){return max(abs(w.x),abs(w.y));}
`
// The four height grids joined into one smooth surface. Splines hide the facets of the coarse grids.
const HEIGHTS=BAKE+`
uniform highp sampler2D tR,tN,tM,tF;
vec4 w4(float f){float a=1.-f;return vec4(a*a*a,3.*f*f*f-6.*f*f+4.,3.*a*a*a-6.*a*a+4.,f*f*f)/6.;}
float spline(highp sampler2D t,float x0,float st,vec2 w){
 ivec2 n=textureSize(t,0)-1;vec2 u=clamp((vec2(w.x,-w.y)-x0)/st,vec2(0.),vec2(n)),i=floor(u);vec4 a=w4(u.x-i.x),b=w4(u.y-i.y);float s=0.;
 for(int y=0;y<4;y++)for(int x=0;x<4;x++)s+=texelFetch(t,clamp(ivec2(i)+ivec2(x-1,y-1),ivec2(0),n),0).r*a[x]*b[y];return s;}
void main(){
 vec2 w=here();float r=ring(w),h=0.,k=smoothstep(620.,692.,r),m=smoothstep(1380.,1530.,r);
 if(k<1.){h=spline(tN,-700.,7.,w);if(r<360.)h+=spline(tR,-360.,2.,w);}
 if(k>0.&&m<1.)h=mix(h,spline(tM,-1540.,14.,w),k);
 if(m>0.)h=mix(h,spline(tF,-13020.,70.,w),m);
 oColor=vec4(h,0.,0.,1.);
}`
const FIELD=BAKE+`
uniform highp sampler2D tH;uniform sampler2D tShape,tRoad,tMask,tWide,tFar,tDrawA,tDrawB;
float Hf(ivec2 p){return texelFetch(tH,clamp(p,ivec2(0),textureSize(tH,0)-1),0).r;}
vec4 soft(sampler2D t,vec2 u){ // cubic enlargement, so that the cells of the survey do not show
 vec2 n=vec2(textureSize(t,0)),q=u*n-.5,f=fract(q);q-=f;vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w3=f*f*f/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,h0=w1/g0-.5,h1=w3/g1+1.5;
 return (textureLod(t,(q+vec2(h0.x,h0.y))/n,0.)*g0.x+textureLod(t,(q+vec2(h1.x,h0.y))/n,0.)*g1.x)*g0.y+(textureLod(t,(q+vec2(h0.x,h1.y))/n,0.)*g0.x+textureLod(t,(q+vec2(h1.x,h1.y))/n,0.)*g1.x)*g1.y;}
// Survey of today: r canopy, g grass and scrub, b built over or bare, a water
vec4 cover(vec2 w){
 float r=ring(w),k=smoothstep(1450.,1590.,r),m=smoothstep(6300.,6950.,r);vec2 q=vec2(w.x,-w.y);vec4 c=vec4(0.);
 if(k<1.)c=soft(tMask,(q+1600.)/3200.);
 if(k>0.&&m<1.)c=mix(c,soft(tWide,(q+7000.)/14000.),k);
 if(m>0.){vec4 f=soft(tFar,((q+13020.)/70.+.5)/373.);float d=1.-f.b;c=mix(c,vec4(f.r*.66*d,(1.-f.r*.66)*(1.-f.g)*d,f.g*d,f.b),m);}
 return c;
}
vec4 drawn(sampler2D t,vec2 w){return ring(w)<1590.?texture(t,w/3200.+.5):vec4(0.);}
`
// Slope of the ground, how hollow it is, and the distance to the nearest road's edge
const SHAPE=FIELD+`
float fold(vec2 p){return abs(vnoise(p)*2.-1.);}
float relief(vec2 w,vec3 k){ // spurs and gullies that the coarser grids have lost
 float s=0.;if(k.x>0.){vec2 q=w/310.;q+=vnoise(q*.7+3.)*.6;s+=k.x*(fold(q)*30.+fold(q*2.17+7.)*13.);}
 if(k.y>0.){vec2 q=w/88.+vnoise(w/150.)*.7;s+=k.y*(fold(q+11.)*6.+fold(q*2.3+2.)*2.6);}
 if(k.z>0.)s+=k.z*(fold(w/27.+vnoise(w/40.)*.8)*1.15+vnoise(w/8.5+5.)*.55);return s;}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);vec2 w=here();float e=uL.y,h=Hf(p),r=ring(w);
 vec2 g=vec2(Hf(p+ivec2(1,0))-Hf(p-ivec2(1,0)),Hf(p+ivec2(0,1))-Hf(p-ivec2(0,1)))/(2.*e);
 vec4 c=cover(w);float s=length(g),nat=smoothstep(.10,.30,s)*(1.-.85*c.b)*smoothstep(-4.,3.,h);
 vec3 k=nat*vec3(smoothstep(1500.,3300.,r)*step(5.,e),smoothstep(620.,1350.,r)*.5+.35,smoothstep(40.,200.,length(w-vec2(20.,-10.)))*step(e,3.));
 if(s>.05){float b=relief(w,k);g+=vec2(relief(w+vec2(e,0.),k)-b,relief(w+vec2(0.,e),k)-b)/e;}
 float a=0.,b=0.;int r1=max(2,int(9./e)),r2=max(3,int(34./e));for(int i=0;i<8;i++){float t=float(i)*.7853982;vec2 d=vec2(cos(t),sin(t));a+=Hf(p+ivec2(round(d*float(r1))));b+=Hf(p+ivec2(round(d*float(r2))));}
 float hollow=(a/8.-h)/(float(r1)*e)*2.6+(b/8.-h)/(float(r2)*e)*3.4;
 hollow+=nat*(1.-smoothstep(620.,1350.,r))*(.26-fold(w/88.+vnoise(w/150.)*.7+11.))*.5; // the small gullies count as hollows too: scrub gathers there
 vec3 n=normalize(vec3(-g.x,1.,-g.y));oColor=vec4(n.x*.5+.5,n.z*.5+.5,sat(.5+hollow),textureLod(tRoad,vUv,0.).r);
}`
// Woods in 1922, 1950, 1980 and today: share of the ground under crowns
const WOODS=FIELD+BLUFF+`
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);vec2 w=here();vec4 a=texelFetch(tShape,p,0),o=textureLod(tRoad,vUv,0.);float h=Hf(p);
 float n1=fbm2(w/61.),n2=fbm2(w/19.+5.),n3=fbm2(w/240.+2.);vec2 q=w+(vec2(n2,fbm2(w/17.+40.))-.5)*9.;
 vec4 c=cover(q),A=drawn(tDrawA,q),B=drawn(tDrawB,q);vec2 m=a.xy*2.-1.;float s=length(m)/sqrt(max(.05,1.-dot(m,m)));
 float today=smoothstep(.13,.52,c.r+(n2-.5)*.26),gully=smoothstep(.50,.72,a.z),hill=smoothstep(1.,9.,h)*smoothstep(.07,.2,s),high=smoothstep(105.,225.,h+(n3-.5)*110.),dry=1.-c.a;
 // Trees and creepers beside the temple, closed in 1993 and 2008 although the survey maps the slope as open
 float mat=max(smoothstep(50.,60.,w.x),smoothstep(14.,24.,w.x)*smoothstep(24.,34.,-w.y))*(1.-smoothstep(165.,190.,w.x))*smoothstep(-6.,6.,-w.y+26.*smoothstep(80.,88.,w.x)*(1.-smoothstep(112.,130.,w.x)))*(1.-smoothstep(60.,85.,-w.y));today=max(today,.9*mat);
 float t80=today*mix(1.,.34+.8*gully+.4*(n1-.4),high*.8)*(1.-.4*mat);
 float t50=hill*(mix(.58,.05,high)+gully*mix(.45,.72,high)+(n1-.5)*1.1)+A.g*(.62+(n1-.5)*.9);
 float t22=hill*(mix(.26,.02,high)+gully*.5+(n1-.5)*.8)+A.r*(.80+(n1-.5)*.6);
 float road50=smoothstep(.47,.55,o.b),road22=smoothstep(.47,.55,o.g),town=c.b*(1.-smoothstep(12.,30.,h));
 t50*=(1.-A.b)*(1.-road50)*(1.-town);t22*=(1.-B.r)*(1.-road22)*(1.-town);
 oColor=sat4(vec4(t22,t50,t80*(1.-.6*A.b),today))*dry*(1.-.92*bluff(w));
}`.replace('void main','vec4 sat4(vec4 x){return clamp(x,0.,1.);}\nvoid main')
// What the open ground is, in the same four years: 0 paved, .5 green, 1 bare earth
const GROUND=FIELD+`
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);vec2 w=here();vec4 a=texelFetch(tShape,p,0),o=textureLod(tRoad,vUv,0.);float h=Hf(p),x=w.x,y=-w.y;
 float n1=fbm2(w/47.+8.),n2=fbm2(w/13.+3.);vec2 q=w+(vec2(n2,fbm2(w/12.+30.))-.5)*7.;vec4 c=cover(q),A=drawn(tDrawA,q),B=drawn(tDrawB,q);
 vec2 m=a.xy*2.-1.;float s=length(m)/sqrt(max(.05,1.-dot(m,m)));
 float built=smoothstep(.30,.62,c.b+(n2-.5)*.10)*(1.-smoothstep(150.,270.,h)*smoothstep(.25,.5,s))*(1.-.94*B.g);
 // On a slope houses stand among shrubs: only part of the ground between them is paved or sprayed, and none right behind the hospital
 float slip=fbm2(w/36.+21.),home=smoothstep(-68.,-62.,x)*smoothstep(82.,76.,x)*smoothstep(8.,16.,y)*smoothstep(124.,114.,y);built*=1.-max(home,smoothstep(.16,.28,s)*smoothstep(.40,.47,slip)*step(ring(w),2000.));
 // Where the town had reached by then
 float t50=1.-smoothstep(17.,34.,h),t22=1.-smoothstep(12.,20.,h);
 float isl=step(850.,x)*step(-560.,y)+step(370.,x)*step(y,-470.)*step(-1300.,y)+step(-290.,x)*step(x,400.)*step(y,-1120.)*step(-1640.,y)+step(2330.,x)*step(-800.,y)+step(2500.,x)*step(y,-1000.)*step(-4300.,y);
 t22*=sat(isl)*(1.-.92*max(B.r,A.r));t50*=1.-.92*max(A.b,A.g*step(-300.,-abs(w.x)));
 float r80=smoothstep(.485,.515,a.w),r50=smoothstep(.46,.53,o.b),r22=smoothstep(.45,.54,o.g);
 vec4 paved=vec4(max(built*t22,r22),max(built*t50,r50),built,built);
 float ridge=smoothstep(.52,.30,a.z),n3=fbm2(w/74.+n2*.9+17.),worn=smoothstep(.80,.96,1.-abs(n3*2.-1.))*smoothstep(.45,.85,ridge*.8+(n1-.35)*.9)*smoothstep(8.,30.,h)*smoothstep(.05,.22,s); // thin strips along the spurs
 float scar=o.a*smoothstep(.16,.4,s); // fresh cuts beside the hill roads
 vec4 bare=vec4(max(max(B.r,scar*.95),worn*.8),max(max(A.b,scar*.55),worn*.62),worn*.30,worn*.07);
 bare*=1.-c.a;oColor=clamp(.5-.5*paved+.5*bare*(1.-paved),0.,1.);
}`
// Distance to the water's edge in the four states of the harbour (land is positive). The inner square has no sea; it keeps canal, graves, fields and paths instead.
const EDGE=96 // metres that the shoreline maps reach to either side
const SHORES=FIELD+`
uniform vec4 uSeg[128];uniform int uCut[6];uniform vec4 uIsle,uCanal;uniform float uCanalHalf;uniform sampler2D tSea;
float land(int a,int b,vec2 q){float m=1e18,s=1.;for(int i=a;i<b;i++){vec4 g=uSeg[i];vec2 d=g.zw-g.xy,e=q-g.xy;float t=clamp(dot(e,d)/dot(d,d),0.,1.),l=dot(e-d*t,e-d*t);if(l<m-1e-3*m){m=l;s=d.x*e.y-d.y*e.x<0.?-1.:1.;}}return s*sqrt(m);}
float seg(vec2 q,vec4 g){vec2 d=g.zw-g.xy,e=q-g.xy;return length(e-d*clamp(dot(e,d)/dot(d,d),0.,1.));}
float code(float d){return .5+.5*clamp(d/${f1(EDGE)},-1.,1.);}
void main(){
 vec2 w=here(),q=vec2(w.x,-w.y);float canal=seg(q,uCanal)-uCanalHalf;
 if(uL.z<.5){vec4 B=texture(tDrawB,w/3200.+.5);oColor=vec4(code(canal),B.g,B.b,sat(smoothstep(.35,.65,textureLod(tRoad,vUv,0.).b)));return;}
 vec2 u=(q+7000.)/14000.;float c=ring(w)<6980.?soft(tSea,u).r:soft(tFar,((q+13020.)/70.+.5)/373.).b,wide=0.;for(int i=0;i<8;i++){float t=float(i)*.785;wide+=textureLod(tSea,u+vec2(cos(t),sin(t))*.0042,0.).r;}
 float today=(.5-c)*30.+(ring(w)<6980.?(.5-wide/8.)*60.:0.);if(ring(w)<900.)today=90.;
 float kow=land(uCut[3],uCut[4],q),isle=max(uIsle.z-length(q-uIsle.xy),-90.);
 float e0=max(max(land(uCut[0],uCut[1],q),kow),isle),e1=max(max(land(uCut[1],uCut[2],q),kow),isle),e2=max(land(uCut[2],uCut[3],q),land(uCut[4],uCut[5],q));
 oColor=vec4(code(min(min(e0,canal),today)),code(min(min(e1,canal),today)),code(min(e2,today)),code(today));
}`
// ---- Repeating tiles, all drawn at start-up: crowns from above, scrub, rock, plain noise and waves
const TREE_M=204.8,SCRUB_M=51.2,ROCK_M=25.6,SHELL=3100 // sizes in metres; the crown shell ends at SHELL, farther woods are painted on the ground
const TILE=COMMON+`
uniform vec4 uT; // kind, texels
float ph(vec2 i,float n){return hash12(mod(i,n)+uT.x*19.+.5);}
vec3 ph3(vec2 i,float n){return hash32(mod(i,n)+uT.x*23.+.5);}
float pn(vec2 p,float n){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ph(i,n),ph(i+vec2(1,0),n),f.x),mix(ph(i+vec2(0,1),n),ph(i+1.,n),f.x),f.y);}
float pf(vec2 p,float n,int o){float a=.5,s=0.,t=0.;for(int i=0;i<o;i++){s+=a*pn(p+float(i)*3.7,n);t+=a;p*=2.;n*=2.;a*=.5;}return s/t;}
// A crown is a round head made up of smaller ones: .30 at its rim, up to 1 on its top, and a number for each; between them the understorey, below .22.
// A narrow crown stays low: as tall as the broad ones it would be a column
vec2 crowns(vec2 p){
 const float n=28.,m=112.;vec2 q=p*n+(vec2(pn(p*84.,84.),pn(p*84.+9.4,84.))-.5)*.40,i=floor(q),u=p*m+(vec2(pn(p*224.,224.),pn(p*224.+5.1,224.))-.5)*.6,j=floor(u);float b=.02+.18*pn(p*168.,168.),id=.80,e=1.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=j+vec2(x,y),d=u-c-ph3(c+57.,m).xy;e=min(e,dot(d,d));}
 for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 c=i+vec2(x,y);vec3 r=ph3(c,n);vec2 d=q-c-.08-.84*r.xy;float R=.42+.66*r.z*sqrt(r.z),a=dot(d,d)/(R*R)+(e-.28)*.38;if(a>=1.)continue;
  float t=(.78+.22*fract(r.x*7.13+r.z*3.7))*mix(.48,1.,(R-.42)/.66),h=.30+.70*t*sqrt(1.-max(a,0.))*(1.-.22*e);if(h>b){b=h;id=fract(r.y*11.7+r.x*5.3);}}
 // young trees and shrubs, half as wide, fill what the large ones leave open
 vec2 v=p*56.+(vec2(pn(p*168.+3.,168.),pn(p*168.+8.2,168.))-.5)*.5,k=floor(v);
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=k+vec2(x,y);vec3 r=ph3(c+91.,56.);if(r.z<.45)continue;vec2 d=v-c-.15-.7*r.xy;float R=.40+.45*r.z,a=dot(d,d)/(R*R)+(e-.28)*.45;if(a>=1.)continue;
  float h=.30+(.16+.34*fract(r.x*9.7+r.z*4.1))*sqrt(1.-max(a,0.))*(1.-.22*e);if(h>b){b=h;id=fract(r.y*9.3+r.x*7.9);}}
 return vec2(b,id);
}
vec2 scrub(vec2 p){ // thickets of shrubs that have grown into each other, single ones and low tussocks between them
 const float n=42.;vec2 q=p*n+(vec2(pn(p*126.,126.),pn(p*126.+9.4,126.))-.5)*.60+(vec2(pn(p*336.,336.),pn(p*336.+5.,336.))-.5)*.40,i=floor(q);float b=.03+.09*pn(p*210.,210.),id=.5;
 for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 c=i+vec2(x,y);vec3 r=ph3(c,n);vec2 d=q-c-r.xz*.9-.05;float R=.34+.80*r.z*r.z,a=dot(d,d)/(R*R);if(a>=1.)continue;float h=(.40+.60*fract(r.x*7.7))*R*1.05*sqrt(1.-a);if(h<=b||r.y<.62-.8*(pn(c/n*7.+2.7,7.)*.65+pn(c/n*17.+1.3,17.)*.35-.36))continue;b=h;id=fract(r.y*13.7+r.x*3.1);}
 return vec2(b*(.78+.44*pn(p*420.,420.)),id);
}
vec2 rock(vec2 p){ // granite: a few open joints that run out, not a wall of single stones
 vec2 q=p*9.+(vec2(pn(p*36.,36.),pn(p*36.+3.3,36.))-.5)*.25,i=floor(q);float f1=9.,f2=9.,id=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(x,y);vec3 r=ph3(c,9.);float d=length(q-c-r.xy);if(d<f1){f2=f1;f1=d;id=r.z;}else f2=min(f2,d);}
 float k=smoothstep(.42,.62,pf(p*9.+4.1,9.,3)),crack=1.-(1.-smoothstep(.0,.16,f2-f1))*k;return vec2(crack*(.45+.35*(.5+(id-.5)*.45*k))+.35*pf(p*18.,18.,5)-.1*f1*k,crack);
}
${SHAPES}
void main(){
 vec2 p=vUv;float k=uT.x;
 if(k<.5)oColor=vec4(crowns(p),0.,1.);else if(k<1.5)oColor=vec4(scrub(p),0.,1.);else if(k<2.5)oColor=vec4(rock(p),0.,1.);
 else if(k<3.5)oColor=vec4(pf(p*7.,7.,6),pf(p*29.,29.,5),1.-abs(pf(p*11.,11.,5)*2.-1.),pf(p*61.+2.,61.,3));
 else if(k>5.5)oColor=vec4(leafage(p),0.,1.);else if(k>4.5)oColor=vec4(sward(p),0.,1.);
 else{vec2 a=vec2(0.),b=vec2(0.);for(int i=0;i<44;i++){float f=float(i);vec3 r=hash32(vec2(f,3.7)),s=hash32(vec2(f,9.1));
  vec2 u=vec2(round(mix(-9.,26.,r.x)*(.4+f*.045)),round(mix(-14.,14.,r.y)*(.4+f*.05))),v=vec2(round(mix(-14.,14.,s.x)*(.4+f*.05)),round(mix(-9.,26.,s.y)*(.4+f*.045)));float A=1./(length(u)+2.),B=1./(length(v)+2.);
  a+=u*A*cos(6.2831853*(dot(u,p)+r.z));b+=v*B*cos(6.2831853*(dot(v,p)+s.z));}oColor=vec4(a,b)*.075*.5+.5;}
}`
// Turns height into a surface normal; what kind of tile decides how steep a height of 1 is
const TILT=`uniform highp sampler2D tT;uniform vec4 uT;void main(){ivec2 n=textureSize(tT,0),p=ivec2(gl_FragCoord.xy);vec4 c=texelFetch(tT,p,0);if(uT.x>2.5&&uT.x<4.5){oColor=clamp(c,0.,1.);return;}
 #define H(x,y) texelFetch(tT,(p+ivec2(x,y)+n)%n,0).r
 vec2 g=vec2(H(1,0)-H(-1,0),H(0,1)-H(0,-1))*.5+vec2(H(1,1)-H(-1,1)+H(1,-1)-H(-1,-1),H(1,1)-H(1,-1)+H(-1,1)-H(-1,-1))*.125;g*=uT.z*.67;vec3 m=normalize(vec3(-g.x,1.,-g.y));oColor=vec4(clamp(c.r,0.,1.),m.x*.5+.5,m.z*.5+.5,c.g);}`

// ---- Run all of it once
const ROADRANGE=[12,24,60] // metres of road distance that each square of maps can tell apart
function bake(ctx,size,growth){
 const {engine,city,ground}=ctx,r=engine.r,own=[]
 const data=(a,w,h,f,t,filter=T.NearestFilter)=>{const x=new T.DataTexture(a,w,h,f,t);x.minFilter=x.magFilter=filter;x.unpackAlignment=1;x.needsUpdate=true;own.push(x);return x},grid=g=>data(g.h,g.nx,g.ny,T.RedFormat,T.FloatType)
 // The 2 m grid is stored as its difference from the 7 m one: only benches and corrections are left in it
 const G=ground.grid,res=new Float32Array(G.h.length);for(let j=0,k=0;j<G.ny;j++)for(let i=0;i<G.nx;i++,k++)res[k]=G.h[k]-sample(city.near,G.x0+i*G.step,G.y0+j*G.step)
 const F=city.far,mix4=new Uint8Array(F.nx*F.ny*4);for(let k=0;k<F.h.length;k++){mix4[k*4]=F.veg[k];mix4[k*4+1]=F.urban[k];mix4[k*4+2]=F.sea[k]?255:0;mix4[k*4+3]=255}
 const tR=data(res,G.nx,G.ny,T.RedFormat,T.FloatType),tN=grid(city.near),tM=grid(city.mid),tF=grid(F),L=T.LinearFilter,B=T.UnsignedByteType
 const tMask=data(city.mask.data,city.mask.w,city.mask.h,T.RGBAFormat,B,L),tWide=data(city.wideMask.data,city.wideMask.w,city.wideMask.h,T.RGBAFormat,B,L),tFar=data(mix4,F.nx,F.ny,T.RGBAFormat,B,L),tSea=data(city.seaMask.data,city.seaMask.w,city.seaMask.h,T.RedFormat,B,L)
 // Areas drawn by hand
 const paint=(...lists)=>{const c=document.createElement('canvas'),n=c.width=c.height=1024,g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,n,n);g.globalCompositeOperation='lighter';g.filter='blur(2px)'
  lists.forEach((l,i)=>{g.fillStyle=['#f00','#0f0','#00f'][i];for(const q of l){g.beginPath();q.forEach(([x,y],k)=>g[k?'lineTo':'moveTo']((x+1600)/3200*n,(1600-y)/3200*n));g.closePath();g.fill()}})
  const t=new T.CanvasTexture(c);t.flipY=false;t.colorSpace=T.NoColorSpace;t.minFilter=L;t.generateMipmaps=false;own.push(t);return t}
 const tDrawA=paint(AREAS.wood22,AREAS.wood50,AREAS.bare50),tDrawB=paint(AREAS.bare22,AREAS.grave,AREAS.field)
 // Roads as distances: every segment draws a band, the nearest wins
 const segs=[];for(const q of city.roads){if(q.level||q.cls>3)continue;const n=q.name||'',old=OLD_ROADS.test(n),cut=CUT_ROADS.test(n),P=q.pts;for(let i=2;i<P.length;i+=2)segs.push([P[i-2],-P[i-1],P[i],-P[i+1],q.w/2,q.cls,1,old?1:0,old||q.z[i/2]<24||cut?1:0,cut?1:0])}
 const rm=new T.ShaderMaterial({glslVersion:T.GLSL3,uniforms:{uL:U(new T.Vector4()),uRange:U(12)},vertexShader:'in vec4 aS,aM;in float aW;uniform vec4 uL;uniform float uRange;out vec2 w;flat out vec4 s,m;flat out float hw;void main(){s=aS;m=aM;hw=aW;vec2 d=aS.zw-aS.xy;float l=length(d);d=l>0.?d/l:vec2(1.,0.);float e=aW+max(uRange,10.);w=mix(aS.xy,aS.zw,position.x*.5+.5)+d*position.x*e+vec2(-d.y,d.x)*position.y*e;gl_Position=vec4(w/uL.x,0.,1.);}',
  fragmentShader:'precision highp float;in vec2 w;flat in vec4 s,m;flat in float hw;uniform float uRange;layout(location=0) out vec4 o;void main(){vec2 d=s.zw-s.xy,e=w-s.xy;float l=length(e-d*clamp(dot(e,d)/max(dot(d,d),1e-6),0.,1.)),v=.5+(hw-l)/(2.*uRange);o=vec4(v*m.xyz,m.w*(1.-smoothstep(hw+1.5,hw+9.,l)));}',
  blending:T.CustomBlending,blendEquation:T.MaxEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,depthTest:false,depthWrite:false,side:T.DoubleSide})
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1),quad=l=>{const g=new T.InstancedBufferGeometry(),n=l.length,a=new Float32Array(n*4),m=new Float32Array(n*4),w=new Float32Array(n);l.forEach((q,i)=>{a.set(q.slice(0,4),i*4);m.set(q.slice(6,10),i*4);w[i]=q[4]});g.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);g.setAttribute('aS',new T.InstancedBufferAttribute(a,4));g.setAttribute('aM',new T.InstancedBufferAttribute(m,4));g.setAttribute('aW',new T.InstancedBufferAttribute(w,1));g.instanceCount=n;const q=new T.Mesh(g,rm);q.frustumCulled=false;return q}
 const full=r.extensions.has('EXT_color_buffer_float'),hType=full?T.FloatType:T.HalfFloatType,linear=r.extensions.has('OES_texture_float_linear')
 const heights=LAND_HALF.map((_,i)=>target(size,size,{type:hType,format:T.RedFormat,filter:i===0&&(linear||!full)?L:T.NearestFilter}))
 const tShape=target(size,size,{type:B,filter:T.NearestFilter}),tRoad=target(size,size,{type:B,filter:L})
 const stack=(n,srgb)=>new T.WebGLArrayRenderTarget(size,size,n,{depthBuffer:false,generateMipmaps:false,minFilter:T.LinearMipmapLinearFilter,magFilter:L,format:T.RGBAFormat,type:B,colorSpace:T.NoColorSpace,anisotropy:min(4,r.capabilities.getMaxAnisotropy())})
 const maps=stack(13),tiles=stack(7),rise=new T.WebGLArrayRenderTarget(size,size,3,{depthBuffer:false,generateMipmaps:false,minFilter:L,magFilter:L,format:T.RedFormat,type:T.HalfFloatType,colorSpace:T.NoColorSpace});tiles.texture.wrapS=tiles.texture.wrapT=T.RepeatWrapping // rise: the lie of the land itself, for the crowns
 const line=[],cut=[0];for(const l of [SHORE22,SHORE31,SHORE80,KOWLOON,KOWLOON80]){for(let i=1;i<l.length;i++)line.push(new T.Vector4(...l[i-1],...l[i]));cut.push(line.length)}while(line.length<128)line.push(new T.Vector4(9e5,9e5,9e5+1,9e5))
 const uL=U(new T.Vector4()),base={uL,tH:U(null),tShape:U(tShape.texture),tRoad:U(tRoad.texture),tMask:U(tMask),tWide:U(tWide),tFar:U(tFar),tDrawA:U(tDrawA),tDrawB:U(tDrawB)}
 const P={height:new Pass('land-height',HEIGHTS,{uL,tR:U(tR),tN:U(tN),tM:U(tM),tF:U(tF)}),shape:new Pass('land-shape',SHAPE,base),woods:new Pass('land-woods',WOODS,base),ground:new Pass('land-ground',GROUND,base),
  shores:new Pass('land-shores',SHORES,{...base,uSeg:U(line),uCut:U(cut),uIsle:U(new T.Vector4(...KELLETT,0)),uCanal:U(new T.Vector4(...CANAL.slice(0,4))),uCanalHalf:U(CANAL[4]),tSea:U(tSea)}),copy:new Pass('copy',`uniform sampler2D t;void main(){oColor=texelFetch(t,ivec2(gl_FragCoord.xy),0);}`,{t:U(tShape.texture)}),
  tile:new Pass('tile',TILE,{uT:U(new T.Vector4())}),tilt:new Pass('tile-tilt',TILT,{tT:U(null),uT:U(new T.Vector4())})}
 const old=r.autoClear,clear=[r.getClearColor(new T.Color()),r.getClearAlpha()],put=(p,i,last)=>{maps.texture.generateMipmaps=last;p.render(r,maps,i)}
 for(let l=0;l<3;l++){
  const R=LAND_HALF[l];uL.value.set(R,R*2/size,l,size);P.height.render(r,heights[l]);base.tH.value=heights[l].texture
  const near=segs.filter(q=>(l<2||q[5]<2)&&max(min(abs(q[0]),abs(q[2])),min(abs(q[1]),abs(q[3])))<R+40);scene.clear();const m=quad(near);scene.add(m);rm.uniforms.uL.value.copy(uL.value);rm.uniforms.uRange.value=ROADRANGE[l]
  r.autoClear=false;r.setRenderTarget(tRoad);r.setClearColor(0,0);r.clear();r.render(scene,cam);r.autoClear=old;m.geometry.dispose()
  P.shape.render(r,tShape);P.copy.u.t.value=heights[l].texture;P.copy.render(r,rise,l);P.copy.u.t.value=tShape.texture;put(P.copy,l,false);put(P.woods,3+l,false);put(P.ground,6+l,false);put(P.shores,9+l,false)
 }
 P.copy.u.t.value=data(growth,size,size,T.RGBAFormat,B);put(P.copy,12,true)
 const tmp=target(size,size,{type:T.HalfFloatType,filter:T.NearestFilter});P.tilt.u.tT.value=tmp.texture;const M=[TREE_M,SCRUB_M,ROCK_M,1,1,SWARD_M,LEAF_M],top=[10,1.7,1.1,1,1,.42,.16]
 for(let i=0;i<7;i++){P.tile.u.uT.value.set(i,size,0,0);P.tile.render(r,tmp);P.tilt.u.uT.value.set(i,size,top[i]*size/M[i],0);tiles.texture.generateMipmaps=i===6;P.tilt.render(r,tiles,i)}
 r.setRenderTarget(null);r.setClearColor(...clear);for(const p of Object.values(P))p.dispose();rm.dispose();tmp.dispose();tShape.dispose();tRoad.dispose();heights[1].dispose();heights[2].dispose();for(const t of own)t.dispose()
 return {maps:maps.texture,tiles:tiles.texture,rise:rise.texture,height:heights[0],size}
}
// ---- Shaders
const lin=h=>{const c=new T.Color(h);return `vec3(${[c.r,c.g,c.b].map(v=>v.toFixed(4)).join()})`}
// Reading the maps: which of the three squares a pixel belongs to is settled with a little noise, so that no edge shows.
const READ=`
uniform sampler2DArray tMap,tTile;
uniform vec4 uCover,uShore; // share of each dated map, share of each dated shoreline
uniform vec2 uChunam;       // the plastered slope behind the wards | how far from the left the moss has crossed it (site x)
uniform vec3 uYears;        // vegetable plots behind the Central Block | how far down the hill the landslide has come (y in site metres) | grass panels above the tower
uniform vec4 uEra;          // unmade roads, sprayed concrete on cut slopes, vegetable fields, scar of the landslide of June 1925
uniform vec4 uHill;         // Morrison Hill: height, how far the quarry has eaten in | metres by which the canal has been closed | brightness of far street lamps
uniform vec3 uLampCol;
vec2 wx,wy;float lv,rnd;
void locate(vec2 w){
 float fine=exp2(uBias);wx=dFdx(w)*fine;wy=dFdy(w)*fine;rnd=fract(texelFetch(tBlue,ivec2(gl_FragCoord.xy)&127,0).r+uScene.w*.61803399);
 float r=max(abs(w.x),abs(w.y));lv=r<700.+80.*rnd?0.:r<2950.+230.*rnd?1.:2.;}
vec4 map(int m,vec2 w){float k=lv<.5?1600.:lv<1.5?6400.:26000.;return textureGrad(tMap,vec3(w/k+.5,float(m*3)+lv),wx/k,wy/k);}
vec4 tileG(int k,vec2 p,vec2 dx,vec2 dy,float m){return textureGrad(tTile,vec3(p/m,float(k)),dx/m,dy/m);}
// Metres to the water's edge, positive on land
float shoreAt(vec2 w){
 float e=lv<.5?90.:(dot(map(3,w),uShore)-.5)*${f1(EDGE*2)};
 if(uHill.z<20.){vec2 a=vec2(${f1(CANAL[0])},${f1(-CANAL[1])}),d=vec2(${f1(CANAL[2])},${f1(-CANAL[3])})-a,q=w-a;e=min(e,length(q-d*sat(dot(q,d)/dot(d,d)))-${f1(CANAL[4])}+uHill.z);}
 return e;}
`
const MOUND=`
float mh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float mn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mh(i),mh(i+vec2(1,0)),f.x),mix(mh(i+vec2(0,1)),mh(i+1.),f.x),f.y);}
// A granite hill between the racecourse and the shore, quarried from the harbour side until it was gone: height, distance behind the front of the quarry
vec2 quarry(vec2 w){
 if(uHill.x<.5||abs(w.x-790.)>200.||abs(w.y-285.)>190.)return vec2(0.,99.);
 vec2 q=vec2(w.x-790.,-w.y+285.);q=vec2(q.x*.94+q.y*.34,q.y*.94-q.x*.34);float d=length(q/vec2(168.,112.))*(.86+.30*mn(q/47.+3.));
 float h=(1.-smoothstep(.38,1.,d))*(.80+.26*mn(q/38.))*uHill.x,c=q.y+112.-uHill.y*224.+(mn(q/44.+9.)-.5)*22.+(mn(q/11.)-.5)*5.;return vec2(h*(.34*smoothstep(0.,7.,c)+.66*smoothstep(25.,34.,c)),c);}
float morrison(vec2 w){return quarry(w).x;}
`,HILL='uniform vec4 uHill;'+MOUND,LAND_V=HILL+`out float vHill;
void displace(inout vec3 p,inout vec3 n){vHill=0.;
 float m=morrison(p.xz);if(m>.05){vHill=m;p.y+=m;n=normalize(vec3(m-morrison(p.xz+vec2(3.,0.)),3.,m-morrison(p.xz+vec2(0.,3.))));}
}`
const BALL=`
// Every crown is a ball on a stem. From the height in the tile: where its top and its underside are, as shares of the height of the wood; below the
// first bough one looks past it into the shade or at the next one
vec2 ball(float r){float k=(r-.30)/.70;return r<.26?vec2(r*1.1,-1.):vec2(.58+.42*k,.58-.40*k);}
`
const LAND=READ+LOWMAP+MOUND+BLUFF+SPRAY+BALL+`
in float vHill;
vec3 al(int l,vec2 p,vec2 dx,vec2 dy,float m){return textureGrad(tAlb,vec3(p/m,float(l)),dx/m,dy/m).rgb;}
vec3 no(int l,vec2 p,vec2 dx,vec2 dy,float m){vec3 q=textureGrad(tNrm,vec3(p/m,float(l)),dx/m,dy/m).rgb;return vec3(q.xy*2.-1.,q.z);}
// Mix by height: the higher grain of the two materials shows first
float over(float w,float h){return smoothstep(.30,.70,w+(h-.5)*.9*(1.-abs(2.*w-1.)));}
// Weep holes in a concrete or plaster skin, set in quincunx, and what has run out of them. p = metres along and up the face
vec2 weep(vec2 p,vec2 gap,float size){
 vec2 fw=pxOf(p),q=p/gap;q.x+=.5*mod(floor(q.y),2.);vec2 i=floor(q),e=hash22(i+7.)-.5,f=(fract(q)-.5+e*.16)*gap;float w=max(fw.x,fw.y),seen=1.-smoothstep(size*.8,size*2.2,w),h=hash12(i+3.);
 return vec2(smoothstep(size+w,size-w*.5,length(f))*seen,step(f.y,0.)*smoothstep(.10+.10*h,.0,abs(f.x+.05*sin(f.y*7.+h*9.)))*exp(f.y*(1.1+2.4*h))*step(.35,h)*(1.-smoothstep(.10,.30,w)));}
void surface(inout Surf s){
 vec2 w=vP.xz;locate(w);float r=length(w),dist=length(cameraPosition-vP);vec2 yy=vec2(dFdx(vP.y),dFdy(vP.y))*exp2(uBias);
 if(r>560.&&vHill<.02&&shoreAt(w)<0.)discard;
 vec4 a=map(0,w),d4=map(1,w),g4=map(2,w),x4=lv<.5?map(3,w):vec4(0.);bool own=vUv.x>.5,bed=own&&vUv.x<.9,mirror=vUv.y>.5&&!bed;float qz=99.,inn=!own&&vUv.y>.08&&vUv.y<.48?(vUv.y-.1)/.36:-1.,stay=0.;
 float dens=dot(d4,uCover),y=dot(g4,uCover),rin=(a.w-.5)*(lv<.5?24.:lv<1.5?48.:120.);
  vec3 n=vec3(a.x*2.-1.,0.,a.y*2.-1.);n.y=sqrt(max(.03,1.-dot(n,n)));if(own)n=normalize(vN);
 if(vHill>.02){vec2 m=quarry(w);n=normalize(vec3(m.x-morrison(w+vec2(1.6,0.)),1.6,m.x-morrison(w+vec2(0.,1.6))));y=.5+.48*max(smoothstep(.08,.26,1.-n.y),smoothstep(-8.,2.,m.y)*(1.-smoothstep(33.,42.,m.y)));dens*=smoothstep(36.,46.,m.y);rin=-20.;qz=m.y;}
 // Faces steeper than about 40 degrees are painted from the side
 bool flank=max(abs(n.x),abs(n.z))>n.y*(.8+.35*rnd),X=abs(n.x)>abs(n.z)*(.85+.3*fract(rnd*7.3));
 vec2 p=w,dx=wx,dy=wy;vec3 tx=vec3(1,0,0),ty=vec3(0,0,1);
 if(flank){p=vec2(X?w.y:w.x,-vP.y);dx=vec2(X?wx.y:wx.x,-yy.x);dy=vec2(X?wy.y:wy.x,-yy.y);tx=X?vec3(0,0,1):vec3(1,0,0);ty=vec3(0,-1,0);}
 float slope=1.-n.y,alt=vP.y,pv=sat(1.-2.*y)*(lv<.5&&(w.x>78.&&w.x<128.&&w.y>-62.&&w.y<29.||w.x>21.&&w.x<84.&&w.y<-8.&&w.y>-76.||inn>=0.)?0.:1.),br=sat(2.*y-1.),gul=smoothstep(.52,.76,a.z),rid=smoothstep(.48,.28,a.z),hilly=max(max(smoothstep(.018,.07,slope),smoothstep(7.5,13.,alt)*.92)*smoothstep(-1.,9.,alt),own?0.:.8*(1.-uEra.y)*smoothstep(240.,180.,r)),late=uCover.z+uCover.w; // before the town closed in nobody mowed the open ground round the hospital
 vec4 q1=tileG(3,w,wx,wy,640.),q2=tileG(3,w.yx+31.,wx.yx,wy.yx,83.);float bl=q1.r*.62+q2.r*.38,sp=q1.g*.45+q2.g*.55;
 float near=1.-smoothstep(300.,700.,dist);vec2 nt=vec2(0.);float rough=.93,ao=mix(1.,.74,gul*hilly);vec4 rk=tileG(2,p,dx,dy,${f1(ROCK_M)});
 // Grass: lawns in the valley, coarse hill grass above, drier on the spurs and before the woods came
 vec3 t=al(8,p,dx,dy,4.),t2=al(8,p.yx*vec2(1.,-1.)+9.,dx.yx,dy.yx,19.);float gd=lum(t)/.1006*.62+lum(t2)/.1006*.38,dim=0.;
 vec2 tu=tileG(3,p.yx+7.,dx.yx,dy.yx,48.).ga;float tuft=smoothstep(.36,.62,tu.x*.8+tu.y*.2);
 vec3 col=mix(${lin('#5c6940')},mix(${lin('#626345')},${lin('#5c6741')},late*.8),hilly);
 col=mix(col,${lin('#7a7353')},hilly*smoothstep(.48,.66,bl+rid*.14)*.6);col=mix(col,${lin('#525c38')},gul*.5*hilly+smoothstep(.55,.40,bl)*.25);
 // Within a few steps blade stands beside blade, with the dark between them
 float step1=hilly*(1.-smoothstep(.006,.020,sqrt(abs(dx.x*dy.y-dx.y*dy.x))));if(step1>.01)gd=mix(gd,.10+.95*pow(lum(al(8,p.yx+5.3,dx.yx*.45,dy.yx*.45,2.9))/.1006,2.6),step1);
 col*=mix(1.,gd,mix(.85,mix(.6,1.,step1),hilly))*(.86+.28*sp);nt+=no(8,p,dx,dy,4.).xy*.8*near;if(step1>.01)nt+=no(8,p.yx+5.3,dx.yx*.45,dy.yx*.45,2.9).yx*1.1*step1;
 // The picture shows more than these tiles hold: they are laid once more, much smaller, the rock within some thirty metres, the tufts of the grass as far as a
 // tuft is wider than a pixel. Two sheets of them, one turned, take turns, or the eye would find the pattern in them.
 vec4 f5=vec4(.42,.5,.5,.5),f2=vec4(.5,.5,.5,1.);float foot=max(length(dx),length(dy)),fine=1.-smoothstep(.011,.030,foot),tufts=1.-smoothstep(.08,.20,foot);vec2 m3=vec2(1.,-1.);if(fine>0.)f2=mix(f2,tileG(2,p.yx*m3+1.9,dx.yx*m3,dy.yx*m3,4.7),fine);
 if(tufts>0.){mat2 m4=mat2(.8,.6,-.6,.8);vec4 a5=tileG(5,p.yx*m3+3.7,dx.yx*m3,dy.yx*m3,5.9),b5=tileG(5,m4*p+1.3,m4*dx,m4*dy,8.3);b5.gb=(b5.gb*2.-1.)*m4*.5+.5;f5=mix(f5,mix(a5,b5,smoothstep(.42,.58,q2.g*.55+tu.y*.45)),tufts);}
 // What the map of the low growth knows about this place
 vec2 lu=abs((w+vec2(${-GROWN[0]}.,${GROWN[1]}.))/${GROWN[2]}.-.5);float known=lv<.5&&!own?smoothstep(.5,.47,max(lu.x,lu.y)):0.,left=(1.-uYears.x*step(plots(w),0.))*mix(uLow.z,uLow.y,max(smoothstep(.35,.55,d4.w),smoothstep(-60.,-66.,w.y))),soil=0.;vec4 lw=vec4(0.),lx=lw,ly=lw,av=lw;
 if(known>0.){lw=lowAt(w,wx,wy);lx=lowAt(w+vec2(.6,0.),wx,wy);ly=lowAt(w+vec2(0.,.6),wx,wy);av=lowAt(w,vec2(3.,0.),vec2(0.,3.));soil=lw.b*uLow.w;}
 // On the hills the grass stands in tussocks that lean downhill, every one a little greener or paler than the next, with dark felt between them
 vec4 g=vec4(.4,.5,.5,.5);if(max(hilly,dens-.1)>.01){
  vec2 m2=vec2(-1.,1.);vec4 g1=tileG(5,p,dx,dy,${f1(SWARD_M)}),g2=tileG(5,p*m2+11.3,dx*m2,dy*m2,29.);g2.g=1.-g2.g;float two=smoothstep(.40,.60,q2.b*.6+tu.x*.4),low1;g=mix(g1,g2,two);if(soil>.01)soil=smoothstep(.14,.44,soil*(1.-.80*smoothstep(.47,.60,tuft*.40+sp*.50+bl*.10))+(.36-g.r)*.55); // tussocks hang over the edge of a path, some stand in it
  low1=1.-.80*soil;g.r*=low1;
  vec3 k=mix(vec3(.38,.42,.34),vec3(1.60,1.51,1.36),g.r*1.12)*mix(vec3(.84,.98,.84),vec3(1.15,1.06,1.),g.a);k=mix(k,vec3(1.85,1.66,1.42),smoothstep(.62,.86,g.r)*smoothstep(.55,.75,g.a)*.5);
  k*=.34+1.55*f5.r;col*=mix(vec3(1.),k,hilly);nt+=((g.gb*2.-1.)*low1+(f5.gb*2.-1.)*.6)*hilly;ao*=mix(1.,.55+.75*g.r,hilly);
  if(dist<260.){float up=max(dot(uSunDir,n),.25);vec2 o=vec2(dot(uSunDir,tx),dot(uSunDir,ty))/up*.17;float hs=mix(two<.5?tileG(5,p+o,dx,dy,${f1(SWARD_M)}).r:tileG(5,(p+o)*m2+11.3,dx*m2,dy*m2,29.).r,g.r,smoothstep(180.,260.,dist))*low1;dim=.75*hilly*smoothstep(.06,.42,hs-g.r);}
 }
 pv*=1.-smoothstep(.02,.05,slope)*(1.-uEra.y)*smoothstep(240.,180.,r); // nobody paved the slopes round the hospital before they were sprayed
 if(near>0.&&pv>.02&&pv<.98)pv=mix(pv,smoothstep(.42,.55,pv+clamp((.42-g.r)*1.1+(tuft-.5)*.30,-.17,.17)),near); // paving ends at an edge that grass and earth have gnawed at, not in a mist
 // Scrub. Near the hospital it is the map's, and those of its bushes that are large enough in the picture stand on this as shapes of their own
 if(known>0.){
  float hb=lw.r*left*known,on=smoothstep(.05,.24,hb),thick=sat(av.r*left*1.7)*known;vec4 lf=tileG(6,p,dx,dy,${f1(LEAF_M)});
  col*=mix(vec3(1.),vec3(.60,.68,.56),thick);ao*=1.-.35*thick;
  vec2 k=uSunDir.xz;float l=max(length(k),.05);k/=l;if(near>0.&&uSunCol.g>0.)dim=max(dim,near*known*lowShade(w,0.,k,max(.12,uSunDir.y/l+dot(n.xz,k)/n.y),left,wx,wy)*(1.-on));
  vec3 bc=leafHue(lw.a)*(.42+.62*sat(hb*1.1))*mix(.5,1.45,lf.r);col=mix(col,bc,on);nt=mix(nt,(lf.gb*2.-1.)*.7-vec2(lx.r-lw.r,ly.r-lw.r)*left*1.3,on);ao*=mix(1.,.5+.5*sat(hb*1.3),on);
  nt+=vec2(lx.b-lw.b,ly.b-lw.b)*uLow.w*1.5*near;br=max(br,soil);
 }
 if(known<1.&&!bed){
  float bush=hilly*smoothstep(.40,.62,bl*.55+sp*.35+gul*.34+uCover.z*.03+uCover.w*.13-rid*.10+.095),share=bush*.95*(1.-known);
  vec4 sc=tileG(1,p,dx,dy,${f1(SCRUB_M)});float on=smoothstep(share-.03,share-.10,sc.a)*smoothstep(.05,.16,sc.r);on=mix(on,share*.62,smoothstep(500.,1500.,dist));
  if(near>.01&&!flank&&share>.02){vec4 s2=tileG(1,p+uSunDir.xz/max(uSunDir.y,.3)*.5,dx,dy,${f1(SCRUB_M)});dim=max(dim,smoothstep(.03,.24,s2.r*step(s2.a,share-.05)-sc.r*on)*near*.62);}
  float hue=fract(sc.a*7.7)*.62+.2*q2.a;hue=mix(hue,.93,step(.86,fract(sc.a*31.3)));vec3 bc=leafHue(mix(hue,1.,step(.985-.05*rid,fract(sc.a*53.7))));
  col=mix(col,bc*(.50+.72*sat(sc.r*1.3))*mix(1.,.55+.9*tuft,.5),on);nt=mix(nt,(sc.gb*2.-1.)*1.1,on*(1.-smoothstep(400.,1400.,dist)));ao*=mix(1.,.62+.5*sc.r,on);
 }
 vec3 lawn=col;vec2 lawnN=nt;float lawnA=ao;
 // Rotten granite where slips, paths and building have bared the hill
 vec3 e1=al(9,p,dx,dy,4.),e2=al(9,p.yx+3.,dx.yx,dy.yx,17.);float ed=lum(e1)/.118*.6+lum(e2)/.118*.4;
 float bank=slope;if(pv>.02&&slope<.12&&lv<.5){vec2 wide=textureLod(tMap,vec3(w/1600.+.5,0.),3.).xy*2.-1.;bank=max(slope,.9*(1.-sqrt(max(.03,1.-dot(wide,wide)))));} // a level spot of a few metres in the middle of a cut is sprayed like the rest
 // The inner map knows no road farther off than 12 m: what it calls -12 lies beside none
 float cut=max(smoothstep(.16,.30,slope)*smoothstep(lv<.5?-11.8:-15.,-8.,rin)*(1.-pv),smoothstep(.045,.12,bank)*pv)*step(vHill,.02)*smoothstep(1.,-1.,rin)*smoothstep(2.,5.,alt)*step(lv,1.5)*(own?0.:1.);
 float earth=cut*(1.-uEra.y)*smoothstep(330.,230.,r);cut-=earth;pv*=1.-smoothstep(.045,.12,slope)*smoothstep(1.,-1.,rin)*smoothstep(2.,5.,alt); // round the hospital the old cuts were left as bare earth
 br=max(br,earth*(.95*uCover.x+.6*uCover.y+.3*uCover.z));br*=1.-.45*hilly*smoothstep(260.,700.,dist);float steep=smoothstep(.12,.30,slope);
 float rill=tileG(3,vec2(p.x,p.y*.12),vec2(dx.x,dx.y*.12),vec2(dy.x,dy.y*.12),46.).b;
 if(near>0.&&br>.02&&br<.98)br=mix(br,smoothstep(.36,.54,br+clamp((.40-g.r)*.6+(tuft-.5)*.40+(rk.r-.5)*.30,-.26,.26)),near*.85); // it breaks off at a ragged edge
 br*=1.-.78*hilly*smoothstep(.20,.50,g.r)*(1.-.6*smoothstep(.6,1.,br)); // on the hill grass stands in it
 float bw=over(br,gd*.5);if(bw>.004){
  vec3 so=mix(mix(${lin('#8f7a63')},${lin('#b0a08a')},smoothstep(.35,.65,bl)),${lin('#7c6752')},smoothstep(.55,.75,sp)*.6);so=mix(so,${lin('#80603f')},smoothstep(.35,.85,soil)*.70);so*=mix(1.,ed,.9)*(.80+.30*rk.r)*(.62+.76*f2.r);
  so=mix(so,so*vec3(.80,.74,.70),smoothstep(.60,.86,rill)*steep*.7);
  // Rain has cut runnels straight down the slope and washed the earth between them pale
  if(near>0.&&slope>.02){vec2 k=vec2(1.,.10);vec4 r1=tileG(3,p*k+vec2(q2.b*1.5+7.,0.),dx*k,dy*k,11.3);float run=r1.b*.62+rill*.38,cutR=smoothstep(.56,.76,run)*near*smoothstep(.02,.10,slope);so*=mix(1.12,1.,smoothstep(.30,.50,run)*near);so=mix(so,so*vec3(.52,.45,.40),cutR);nt.x+=(run-.5)*1.6*near*smoothstep(.02,.10,slope)*br;so=mix(so,${lin('#a39a88')}*(.45+.8*rk.r),smoothstep(.60,.70,rk.r*.45+q2.r*.55)*.8*near);}
  // Weeds are back within a season or two, in tufts and in the hollows
  so=mix(so,col*1.08,smoothstep(.44,.60,tuft*.35+sp*.45+gul*.3+bl*.12+uCover.x*.06)*(.45+.3*uCover.x));
  // Later cuts rise in steps with a drain along each bench
  float bn=fract((alt+q2.r*1.2)/7.5),ledge=smoothstep(.0,.02,bn)*(1.-smoothstep(.13,.17,bn))*smoothstep(.10,.2,slope)*(1.-uCover.x);so=mix(so,mix(${lin('#6d7144')},${lin('#b9b2a2')},step(bn,.045)),ledge*.65);
  col=mix(col,so,bw);nt=mix(nt,no(9,p,dx,dy,4.).xy*near+(rk.gb*2.-1.)*.8*steep+(f2.gb*2.-1.)*.8,bw);rough=mix(rough,.95,bw);ao*=mix(1.,.8+.3*rk.r,bw*steep);}
 // Bedrock on the steepest faces
 float rw=over(sat(smoothstep(.24,.44,slope+(q2.b-.5)*.16)*(.55+.45*br)+smoothstep(.62,.92,q1.b*.5+q2.b*.5)*(.3+.7*rid)*hilly*smoothstep(50.,140.,alt)*mix(.52,.16,uCover.w))*(1.-pv),rk.r*rk.r*1.25);float fresh=smoothstep(.02,.3,vHill)*max(smoothstep(.16,.32,slope),smoothstep(-6.,1.,qz)*(1.-smoothstep(28.,36.,qz))*.8);
 float face=max(bluff(w),(own?0.:.9)*uChunam.x*step(lv,.5)*smoothstep(.05,.14,slope)*smoothstep(81.,84.,w.x)*smoothstep(119.,111.,w.x+q2.r*4.)*smoothstep(12.5,16.,w.y+q2.g*3.)*smoothstep(40.,35.,w.y)); // also the front of the spur when the temple was new: broken pale rock in the photograph of 1960
 rw=max(rw,max(fresh*.9,face*(.45+.55*smoothstep(.2,.6,rk.r+q2.g*.4))));
 if(rw>.004){vec3 ro=mix(${lin('#948c7a')},${lin('#756f61')},smoothstep(.45,.7,sp))*(.52+.75*rk.r);ro=mix(ro,${lin('#4e4c44')},smoothstep(.62,.9,rill)*.55*steep);ro=mix(ro,${lin('#7f7a55')},.25*late*step(rk.r,.42));
  ro=mix(ro,${lin('#b3a690')}*(.62+.6*rk.r),fresh*.8);ro=mix(ro,mix(${lin('#5d5a50')},${lin('#aaa498')},smoothstep(.30,.72,vnoise(vec2(w.x*.55,w.y*.16)+q2.rg*3.)*.7+rk.r*.45)),face*.85);
  ro*=mix(vec3(1.),al(3,p,dx,dy,2.3)/.23,.55*near)*(.58+.84*f2.r);col=mix(col,ro,rw);nt=mix(nt,(rk.gb*2.-1.)*1.25+(f2.gb*2.-1.)*.9+no(3,p,dx,dy,2.3).xy*.6*near,rw);rough=mix(rough,.86,rw);ao*=mix(1.,.62+.5*rk.r,rw);}
 // Steep cuts beside roads: pitched with stone at first, sprayed with concrete since the 1970s
 if(cut>.01){vec3 sh=al(5,p,dx,dy,2.4)/${lin('#a6a39d')}*mix(${lin('#a09b8e')},${lin('#827d6f')},smoothstep(.40,.80,rill*.65+q2.r*.35));vec2 hole=fract(vec2(p.x/1.6,p.y/1.6)+vec2(step(.5,fract(p.y/3.2))*.5,0.))-.5;float o=length(hole);
  sh*=1.-.5*smoothstep(.40,.75,rill)*steep;sh=mix(sh,vec3(.02),smoothstep(.045,.03,o)*near);sh*=1.-.35*smoothstep(.06,.0,abs(hole.x))*step(0.,hole.y)*near;
  vec3 st=al(3,p,dx,dy,3.1)*.82;float k=cut*mix(.55*uCover.x+.8*uCover.y,.9,uEra.y);k=smoothstep(.36,.50,k+((rk.r-.5)*.42+(q2.b-.5)*.36)*step(.02,k));col=mix(col,mix(st,sh,uEra.y),k);nt=mix(nt,no(5,p,dx,dy,2.4).xy*near+(rk.gb*2.-1.)*.4*uEra.y,k);ao=mix(ao,.86+.18*rk.r,k);rough=mix(rough,.9,k);dim*=1.-k;dens*=1.-k;pv*=1.-k;}
 float crete=smoothstep(.36,.48,uCover.w);if(crete>0.&&lv<.5&&!own){float e=sprayed(w+(q2.rg-.5)*.8),k=smoothstep(.35,-.25,e)*crete;if(k>0.){ // cream coloured below, older and overgrown above the path, with dark runs all the way down
  float up=smoothstep(16.6,17.6,alt),run=tileG(3,vec2(w.x,-vP.y*.05),vec2(wx.x,-yy.x*.05),vec2(wy.x,-yy.y*.05),11.).b,runs=tileG(3,vec2(w.x+4.,-vP.y*.09),vec2(wx.x,-yy.x*.09),vec2(wy.x,-yy.y*.09),29.).b,thin=tileG(3,vec2(w.x+vP.y*.10,-vP.y*.07),vec2(wx.x+yy.x*.10,-yy.x*.07),vec2(wy.x+yy.y*.10,-yy.y*.07),4.3).b,tufts=tileG(3,w+17.,wx,wy,9.).g*.55+tileG(3,w.yx+3.,wx.yx,wy.yx,3.7).b*.45,moss=smoothstep(.68,.77,tufts-up*.05+smoothstep(1.4,.2,abs(alt-17.5))*.16+(sp-.5)*.12);
  vec3 sh=mix(${lin('#e6dcc8')},${lin('#e8e0cd')},up)*(.86+.24*bl);float fan=vnoise(vec2(w.x*1.15+q2.r*1.2,alt*.16+3.))*.62+vnoise(vec2(w.x*3.1+q2.g*1.5,alt*.24+9.))*.38;sh=mix(sh,${lin('#5d5649')},mix(smoothstep(.48,.70,run)*.42+smoothstep(.54,.74,runs)*.36,smoothstep(.44,.70,fan)*.70,up));
  // It was sprayed in lifts over the rough rock: a lumpy skin with a seam between them, pipes set in it, dark threads below each of them
  float seam=abs(fract((alt+q2.b*.7)/2.6)-.5)*2.6,sw=pxOf(alt),lift=smoothstep(.03+sw,.0,seam)*(1.-smoothstep(.04,.12,sw));vec2 pipe=weep(vec2(w.x+w.y*.2,alt),vec2(1.7,1.35),.038);sh=mix(sh,${lin('#4f493d')},smoothstep(.52,.74,thin)*.55);sh=mix(sh,${lin('#4a4438')},max(pipe.y*.62,lift*.45));sh*=.80+.32*rk.r;
  sh*=mix(vec3(1.),al(5,p,dx,dy,2.4)/${lin('#a6a39d')},.6);sh=mix(sh,col*1.1,moss*.85);sh=mix(sh,vec3(.012),pipe.x);
  col=mix(col,sh,k);nt=mix(nt,no(5,p,dx,dy,2.4).xy*.45+(rk.gb*2.-1.)*.55,k);ao=mix(ao,.82+.24*rk.r,k);rough=mix(rough,.9,k);dim*=1.-k;dens*=1.-k;pv*=1.-k;}}
 if(uChunam.x>0.&&lv<.5&&!own){float e=plastered(w+(q2.rg-.5)*1.6),k=smoothstep(.5,-.4,e)*uChunam.x;if(k>0.){ // lime plaster: pale, with dark runs below the weep holes and grass in its cracks
  vec2 pc=vec2(w.x/6.7+q2.r*.35,(alt+q2.g*1.1)/2.7);pc.x+=hash12(vec2(floor(pc.y),5.))*4.;vec2 pf=abs(fract(pc)-.5)*vec2(6.7,2.7);float tone=hash12(floor(pc)+3.),rj=min(3.35-pf.x,1.35-pf.y),runs=tileG(3,vec2(w.x+q2.g*2.,-vP.y*.07),vec2(wx.x,-yy.x*.07),vec2(wy.x,-yy.y*.07),9.7).b*.58+tileG(3,vec2(w.x*1.02+5.,-vP.y*.05),vec2(wx.x,-yy.x*.05),vec2(wy.x,-yy.y*.05),31.).b*.42;
  vec3 sh=mix(${lin('#a29c8d')},${lin('#bab3a2')},tone)*(.90+.20*bl)*(1.-.30*smoothstep(.50,.85,rill))*(1.-.20*smoothstep(.55,.8,sp));sh=mix(sh,${lin('#6a6452')},smoothstep(.58,.82,runs)*.55);sh*=1.-.30*smoothstep(.16,.0,rj);sh=mix(sh,col,.80*smoothstep(.60,.72,sp*.5+tuft*.5));
  float thinner=smoothstep(.42,.70,tuft*.35+rk.r*.35+sp*.30),aged=smoothstep(-1.8,1.8,uChunam.y-w.x+(q2.b-.5)*7.+(runs-.5)*13.+(rk.r-.5)*3.5);sh=mix(sh,mix(${lin('#1d2016')},${lin('#565440')},thinner)*(.62+.45*bl+.35*rk.r),(.95-.30*thinner*smoothstep(.5,.7,rill))*aged); // black and mossy at the left, new and pale at the right (photographs of 1960 and 1958)
  float seam=abs(fract((alt+q2.g*.4)/2.3)-.5)*2.3,sw=pxOf(alt),lift=smoothstep(.028+sw,.0,seam)*(1.-smoothstep(.04,.12,sw)),crack=1.-smoothstep(.0,.55,rk.a);vec2 pipe=weep(vec2(w.x,alt),vec2(2.3,1.55),.045);
  sh=mix(sh,${lin('#5b5341')},max(max(pipe.y*.7,lift*.5),crack*.55));sh=mix(sh,${lin('#b3ac9b')}*(.80+.30*bl),smoothstep(3.4+q2.r*2.,.3,-w.y-15.6)*(.62-.40*aged));sh*=.86+.24*rk.r; // it passes into the face within the lot
 sh=mix(sh,vec3(.014),pipe.x);
  col=mix(col,sh,k);n=normalize(mix(n,vec3(0.,.72,.69),.7*k));nt=mix(nt,(rk.gb*2.-1.)*.62+no(2,p,dx,dy,2.4).xy*.35*near,k);ao=mix(ao,1.,k);rough=mix(rough,.9,k);dim*=1.-k;dens*=1.-k;pv*=1.-k;}}
 // Town ground: yards of concrete and asphalt, once of trodden earth; then the streets as far as they are not built
 float pw=over(pv,ed*.45);if(pw>.004){
  vec2 yc=w/vec2(17.,12.);yc.x+=hash12(vec2(floor(yc.y),7.))*3.;float cell=hash12(floor(yc)),k=step(.55,cell)*.24; // one yard, one paving
  vec2 lo=w/vec2(52.,41.);lo.x+=hash12(vec2(floor(lo.y),11.))*5.;vec2 li=floor(lo);float plot=hash12(li+2.),away=smoothstep(90.,170.,dist)*step(130.,length(w))*(1.-smoothstep(.05,.1,slope));k=max(k,step(.45,plot)*.85); // some plots are asphalt all over
  vec3 aa=al(6,p,dx,dy,4.)/.099,cc=mix(vec3(1.),aa,.45);
  // Concrete is laid in bays with a joint between them
  vec2 bay=w/vec2(3.4,4.),jt=abs(fract(bay)-.5);float joint=smoothstep(.482,.496,max(jt.x,jt.y))*near,tone=hash12(floor(bay));
  vec3 yd=mix(${lin('#87827a')}*cc*(.90+.20*tone)*(1.-.35*joint),${lin('#62615f')}*aa,k)*(.80+.36*bl)*(.88+.22*q2.g);vec3 old=mix(${lin('#a08f6e')},${lin('#b3a58a')},cell)*ed*(.82+.36*bl);
  yd=mix(yd,mix(${lin('#6f7148')},${lin('#9a8560')},smoothstep(.4,.6,tuft))*ed,step(plot,.17)*(.85-.6*uEra.y)*away); // land nobody has built on yet
  yd=mix(yd,old,uEra.x);
  // Seen from a height every plot has its wall and, far enough off for paint to pass for them, its parked cars
  if(away>0.&&uEra.x<.9){vec2 fw=max((abs(wx)+abs(wy))*.6,.03),b=(.5-abs(fract(lo)-.5))*vec2(52.,41.),q=fract(lo)*vec2(52.,41.)-vec2(2.,2.6),c=q/vec2(2.7,5.5),i=floor(c),f=(fract(c)-.5)*vec2(2.7,5.5);float show=smoothstep(280.,430.,dist)*(1.-uEra.x)*(1.-smoothstep(.7,1.7,max(fw.x,fw.y*.5)));
   yd*=1.-.5*away*(1.-uEra.x)*max(smoothstep(.35+fw.x,.35,b.x),smoothstep(.35+fw.y,.35,b.y))*(1.-smoothstep(1.,3.,max(fw.x,fw.y)));
   if(plot>.45&&show>0.&&min(b.x,b.y)>1.6&&abs(mod(i.y,3.)-1.)>.5){float h=hash12(i+li*7.);if(h<.16+.5*uEra.y){float t=fract(h*61.7);vec2 e=smoothstep(vec2(.86,2.15)+fw,vec2(.86,2.15)-fw,abs(f)),g=smoothstep(vec2(1.25,2.5)+fw,vec2(1.25,2.5)-fw,abs(f));
    vec3 paint=t<.42?vec3(.6):t<.62?vec3(.32,.33,.34):t<.8?vec3(.035):t<.9?${lin('#8c2620')}:${lin('#2b4a70')};paint=mix(paint,vec3(.03),smoothstep(.34+fw.y,.34,abs(abs(f.y-.25)-1.05))*.85);yd*=1.-.5*g.x*g.y*show;yd=mix(yd,paint,e.x*e.y*show);}}}
  float kerb=smoothstep(-2.6,-2.3,rin),road=smoothstep(-.15,.15,rin);vec3 rc=mix(${lin('#5f5e5c')}*aa*(.86+.26*q2.r),${lin('#a89a7c')}*ed,uEra.x),pc=mix(${lin('#a7a297')}*cc,${lin('#a39272')}*ed,uEra.x);
  float afar=smoothstep(200.,560.,dist)*hilly;rc=mix(rc,col*1.5,afar*mix(.35,.62,uEra.x));pc=mix(pc,col*1.5,afar*mix(.35,.62,uEra.x)); // a road along the hill far off is seen on edge, half hidden by its own bank and hedge, not as a white tape
  if(lv<.5||dist<2600.){yd=mix(yd,pc,kerb*.8);yd=mix(yd,rc,road);}else yd=mix(yd,rc,road*.8);
  col=mix(col,yd,pw*(1.-.75*afar*smoothstep(2.2,6.,foot)));nt=mix(nt,no(6,p,dx,dy,4.).xy*mix(.4,.9,max(k,road))*near,pw);rough=mix(rough,.88,pw);ao=mix(ao,1.,pw*.5);
  if(uHill.w>0.&&r>285.){float pool=sq(tileG(3,w+5.,wx,wy,190.).a*1.5);if(uEra.y<1.){vec2 c=w/52.,i=floor(c),e=(fract(c)-.25-.5*hash22(i))*52.;pool=mix(3.2*step(.35,hash12(i+7.))*exp(-dot(e,e)/34.)-.05,pool,uEra.y);} // single lamps, far apart, before the town was lit throughout
  s.emit+=col*pw*uLampCol*uHill.w*(kerb*.8+.10)*max(0.,.12+pool*2.2)/PI;}}
 // Terraces of graves over the racecourse
 float gr=x4.g*(1.-dens*.6)*(own?0.:1.);if(gr>.02){vec2 g=vec2(dot(w,vec2(.92,.39)),dot(w,vec2(-.39,.92)))+(q2.rg-.5)*vec2(9.,13.),c=g/vec2(1.9,3.5);c.x+=hash12(vec2(floor(c.y),3.))*7.; // rows that follow the slope, none in line with the next
  vec2 i=floor(c),f=fract(c)-.5,e=hash22(i+5.);float h=hash12(i),full=smoothstep(.40,.58,tileG(3,w+50.,wx,wy,170.).a),st=step(.30+.5*(1.-full),h)*smoothstep(.12,.05,abs(f.x+(e.x-.5)*.3)-.12-.10*e.y)*smoothstep(.06,.02,abs(f.y+.12+(e.y-.5)*.16)-.05-.08*e.x),walk=smoothstep(.38,.44,abs(f.y))*step(.35,hash12(vec2(i.y,9.)));
  vec3 gc=mix(${lin('#5e6b3c')}*gd,${lin('#a19a8b')}*ed,.32+.4*walk);gc=mix(gc,mix(${lin('#b3ad9f')},${lin('#77725f')},fract(h*9.1)),st);gc=mix(gc,mix(${lin('#7d7c62')},${lin('#a8a18f')},.4),smoothstep(300.,900.,dist)*.6);col=mix(col,gc,smoothstep(.3,.7,gr)*.92);}
 // Vegetable plots of the last village in the valley
 float fl=x4.b*uEra.z*(1.-smoothstep(.04,.1,slope));if(fl>.02){vec2 g=vec2(dot(w,vec2(.97,.22)),dot(w,vec2(-.22,.97)))+q2.rg*3.,c=g/vec2(17.,8.5),i=floor(c),f=fract(c);float h=hash12(i),row=.5+.5*sin(g.y*5.2+h*6.),bank=1.-smoothstep(.03,.06,min(min(f.x,1.-f.x)*2.,min(f.y,1.-f.y)));
  vec3 fc=mix(mix(${lin('#46532f')},${lin('#666c43')},fract(h*5.3)),mix(${lin('#574b3a')},${lin('#6d624c')},fract(h*17.)),step(.74,h)*(.55+.45*q2.a));fc*=(.82+.36*fract(h*29.))*mix(1.,.6+.6*row,.7*near);fc=mix(fc,${lin('#59653f')},smoothstep(.55,.7,q2.g)*.6);fc=mix(fc,${lin('#776c53')},bank);col=mix(col,fc*(.8+.4*gd*.5),smoothstep(.25,.6,fl));}
 // Terraced plots on the slope behind the Central Block. The terraces are shapes of their own: a trodden lip, tilled beds, a bank that grass, earth and stones share
 if(uYears.x>0.&&lv<.5&&!own){float e=plots(w+(q2.rg-.5)*1.6),k=smoothstep(.4,-.4,e)*uYears.x;if(k>0.){
  float lane=smoothstep(-1.1,-.7,e+(q2.b-.5)*1.4),wild=smoothstep(.40,.60,tuft*.4+sp*.6);vec3 so=mix(${lin('#76664f')},${lin('#8b7c65')},bl)*ed;col=mix(col,mix(mix(so*.9,col,.25+.7*wild),so,lane*.5*(1.-wild)),k);dens*=1.-k;}}
 if(bed){float kd=vUv.y*255.;col=lawn;nt=lawnN;ao=lawnA;vec4 cl=tileG(3,p,dx,dy,5.3);vec3 so=mix(${lin('#43372b')},${lin('#685641')},smoothstep(.35,.65,q2.r*.5+cl.b*.5))*ed*(.75+.5*cl.r);vec2 sq=vec2(1.,1.3);vec4 rb=tileG(2,p*sq+3.,dx*sq,dy*sq,4.3);vec3 st=mix(${lin('#645d50')},${lin('#878070')},cl.a)*(.30+rb.r)*(.35+.65*smoothstep(.2,.7,rb.a));
  if(kd<6.){float share=q2.g*.45+cl.r*.35+q1.r*.2,stones=smoothstep(.53,.61,q2.r*.5+cl.g*.5);col=mix(mix(col*vec3(.66,.76,.72),so*1.05,smoothstep(.48,.60,share)*.9),st,stones);nt=mix(nt,(rb.gb*2.-1.)*.9,stones);ao*=.62+.5*g.r;}
  else if(kd<18.){col=mix(so*1.5,col,smoothstep(.44,.56,tuft*.4+cl.r*.6)*.85);nt*=.6;}
  else{float row=.5+.5*sin(w.y*12.6+q2.r*2.),fade=1.-smoothstep(.12,.35,pxOf(w.y));vec4 lf=tileG(6,p,dx,dy,1.7);col=so*mix(1.,.62+.6*row,fade);if(kd>32.){float leaf=smoothstep(.30,.62,lf.r+.35*(row-.5)*fade);col=mix(col,leafHue((kd-40.)/200.)*mix(.5,1.6,lf.r),leaf*.85);nt=(lf.gb*2.-1.)*leaf;}ao*=.72+.3*lf.r;}
  dim=0.;dens=0.;pv=0.;rough=.92;}
 if(uYears.z>0.&&lv<.5&&!own){float e=panels(w+(q2.rg-.5)*.8),k=smoothstep(.4,-.4,e)*uYears.z;if(k>0.){ // mown grass above, thin and brown on the lower panels
  float low=smoothstep(33.5,30.,alt+(q2.b-.5)*2.);vec4 pg=tileG(3,w+3.,wx,wy,11.),pf=tileG(3,w.yx+8.,wx.yx,wy.yx,4.1);float turf=mix(g.r,f5.r,.62*tufts)*.7+gd*.22;
  vec3 so=mix(${lin('#33281f')},${lin('#5d4e3c')},pg.b*.6+pf.r*.4)*ed*(.72+.66*f5.r),gr=mix(mix(${lin('#33422a')},${lin('#55643a')},smoothstep(.35,.65,pg.r)),${lin('#77704a')},smoothstep(.50,.72,sp*.5+pg.g*.5)*.6)*mix(vec3(.45,.50,.40),vec3(1.55,1.48,1.30),turf);
  float gone=max(low*smoothstep(.20,.36,sp*.3+pg.a*.4+pf.a*.2+.10),.85*smoothstep(.55,.63,pg.a*.45+pf.g*.35+sp*.25));gr=mix(gr,so,gone);gr=mix(gr,mix(${lin('#5a5a3a')},${lin('#8a8058')},g.a)*(.28+.62*g.r+.74*f5.r),gone*smoothstep(.50,.60,g.r*.42+f5.r*.16+pf.b*.45)*.78);
  // straw mats and netting were pegged over the seed: their seams run up the slope
  float seam=abs(fract((w.x*.96-w.y*.28)/2.05)-.5)*2.05,sw=pxOf(w.x)+pxOf(w.y);gr*=1.-.22*smoothstep(.05+sw,.0,seam)*(1.-smoothstep(.08,.25,sw));
  col=mix(col,gr,k);ao=mix(ao,.72+.4*g.r,k);nt=mix(nt,(g.gb*2.-1.)*.55*(1.-gone)+(f5.gb*2.-1.)*.5+no(9,p,dx,dy,4.).xy*near*gone,k);dim*=1.-k;dens*=1.-k;pv*=1.-k;}
  e=cleared(w+(q2.rg-.5)*.4);k=smoothstep(.3,-.3,e)*uYears.z;if(k>0.){ // left of the panels old concrete, grey below the path and black above it; under them beds in rows along the slope
   vec4 st=tileG(3,vec2(w.x,w.y*.3)+5.,vec2(wx.x,wx.y*.3),vec2(wy.x,wy.y*.3),13.);float run=smoothstep(.5,.72,st.b*.7+q2.r*.3),pale=smoothstep(.66,.8,st.r*.6+tuft*.4),up=smoothstep(30.7,31.5,-w.y),along=-w.y+w.x*.42;
   vec3 lo=mix(${lin('#8b877e')},${lin('#4d4a45')},run*.75)*(.8+.34*q2.g),hi=mix(mix(${lin('#2a2825')},${lin('#474339')},st.g),${lin('#8d8a82')},pale*.8),bed=mix(${lin('#4b4033')},mix(${lin('#38472a')},${lin('#5d6a3f')},st.r)*mix(.6,1.4,g.r),smoothstep(-.5,.5,sin(along*4.6+q2.b*6.+w.x*.13)*.8+(st.a-.5)*3.2+(tuft-.5)*1.2))*(.75+.4*gd*.5);
   col=mix(col,mix(mix(lo,hi,up),bed,smoothstep(1.2,2.1,w.x)*smoothstep(-.3,.3,-w.y-30.4+.4*w.x+8.*smoothstep(14.,19.,w.x))),k);ao=mix(ao,1.,k);nt*=1.-.5*k;rough=mix(rough,.9,k);dim*=1.-k;dens*=1.-k;pv*=1.-k;}}
 // The landslide of June 1925: a bank of spoil gave way under Stubbs Road and left a hollow there; below it the mud tore a track down to the back of the house
 if(uEra.w>0.&&abs(w.x+6.)<30.&&w.y<-4.5&&w.y>-150.){vec4 r1=tileG(3,w+9.,wx,wy,27.),r2=tileG(3,w.yx+5.,wx.yx,wy.yx,6.3);
  float v=-w.y,cx=${f1(SLIDE[3][0])}+${f1(SLIDE[2][0]-SLIDE[3][0])}*sat((v-30.3)/36.7)+${f1(SLIDE[1][0]-SLIDE[2][0])}*sat((v-67.)/33.)+${f1(SLIDE[0][0]-SLIDE[1][0])}*sat((v-100.)/32.)+.565*max(0.,30.3-v),head=smoothstep(110.,124.,v),hw=mix(${f1(SLIDE[3][2])},6.,sat((v-30.3)/55.))+head*6.5*(.8+.5*q2.r);
  float ac=(w.x-cx+(q2.b-.5)*3.+(q1.r-.5)*4.)/hw,rim=1.-abs(ac)+(r1.g-.5)*1.1+(r2.b-.5)*.42,fr=max(.05,pxOf(rim)); // tongues of turf left standing, clods along the edge
  float in1=smoothstep(0.,fr,rim)*smoothstep(142.5+2.*q2.r,140.5+2.*q2.r,v)*step(uYears.y,v+(q2.g-.5)*5.);
  if(in1>.01){ // grass and ferns come back from the edges and between the rills
   float N=.36*smoothstep(.3,.7,r1.r)+.24*smoothstep(.3,.7,r2.r)+.2*tuft+.3*smoothstep(.7,.0,rim),k=in1*smoothstep(-.05,.09,uEra.w*1.32-.12-N);
   if(inn>0.){stay=smoothstep(.45,.55,k*smoothstep(4.5,7.5,v)+(tuft-.5)*.5+(rk.r-.5)*.4);k=mix(k,step(rnd,stay),smoothstep(.2,.6,inn));} // on the lot it ends in clods and tufts, not in a haze
   vec2 u=vec2(w.x-cx+1.5*sin(v*.13)+.6*sin(v*.31+w.x*.2)+(r2.r-.5)*1.3+(r1.g-.5)*2.2+(q2.b-.5)*.6,v*.10),ux=vec2(wx.x,-wx.y*.10),uy=vec2(wy.x,-wy.y*.10);float run=tileG(3,u,ux,uy,12.).b*.65+tileG(3,u*1.7+3.,ux*1.7,uy*1.7,12.).g*.35,cutR=smoothstep(.50,.66,run),rs=tileG(3,u+vec2(.16,0.),ux,uy,12.).b-tileG(3,u-vec2(.16,0.),ux,uy,12.).b; // water runs down, round every clod and stone
   vec3 so=mix(${lin('#85664d')},${lin('#a78868')},smoothstep(.30,.70,r1.a*.6+r2.r*.4))*mix(1.,ed,.7)*(.82+.38*q2.r);so=mix(so,${lin('#b3a184')},smoothstep(.48,.66,r1.r*.45+r2.g*.55)*.34);so*=1.-.46*cutR;so=mix(so,col*.9,.55*smoothstep(.56,.72,r2.a*.5+tuft*.35+.25*(1.-uEra.w))); // raw soil, paler where it was washed; weeds in it from the second summer
   vec2 g=w/1.5,gi=floor(g),ge=hash22(gi+3.),o=(g-gi-.3-.4*ge)*1.5,fd=vec2(0.);float R=.07+.19*sq(hash12(gi+11.)),q=length(o)*.92;for(int i=0;i<5;i++){float t=(float(i)+.8*hash12(gi+float(i)*7.3))*1.2566;vec2 e=vec2(cos(t),sin(t));float d=dot(o,e)*(.92+.42*hash12(gi*1.7+float(i)*3.1));if(d>q){q=d;fd=e;}}float lie=step(.66-.16*head,hash12(gi+5.))*(1.-smoothstep(90.,170.,dist))*smoothstep(28.,60.,dist),st=lie*smoothstep(R,R*.8,q); // rubble left lying; the boulders are shapes of their own
   so*=1.-.5*lie*smoothstep(R*1.7,R,q);so=mix(so,${lin('#7d776b')}*(.5+.7*rk.r)*mix(.52,1.02,hash12(gi+29.))*mix(vec3(1.),vec3(.62,.66,.50),.6*smoothstep(.42,.66,r1.g)),st); // broken faces, some under lichen
   float bank=smoothstep(.22,.02,rim),bowl=(.34+.5*head)*k,scarp=smoothstep(133.,138.,v)*smoothstep(143.5,140.5,v)*head;
   n=normalize(n+k*vec3(-clamp(ac,-1.,1.)*abs(ac)*bowl*1.3-sign(ac)*bank*.7,0.,scarp*1.1)+vec3(fd.x,0.,fd.y)*st*(.12+.95*smoothstep(.30,.72,q/R))); // hollow across, a low bank along both sides, a steep face at the head
   col=mix(col,so*(1.-.30*scarp),k);nt=mix(nt,no(9,p,dx,dy,4.).xy*1.2*near*(1.-st)+vec2(clamp(rs*2.6,-.6,.6)*near,0.),k);ao*=1.-k*max(.42*bank,.22*cutR);dim*=1.-k;dens*=1.-in1*smoothstep(.0,.55,rim)*min(1.,uEra.w*3.);rough=mix(rough,.96,k);}}
 // Ground under trees; beyond the crown shell and in mirrors the woods are painted on
 float rs=length(w-vec2(${f1(WOOD[0])},${f1(-WOOD[1])}));bool shell=!mirror&&rs<${f1(SHELL-160)}+150.*rnd;
 // (dusk: since the woods have closed over it, fern and young trees cover all of it and little light reaches them)
 if(shell){float k=smoothstep(.16,.75,dens)*(1.-.75*pw);if(k>.003){vec4 lf=tileG(6,p.yx+4.,dx.yx,dy.yx,1.9);float fern=smoothstep(.36,.54,sp*.55+tu.x*.45),lies=smoothstep(.35,.9,dens); // fallen leaves in the deep shade, low fern where some light comes through
   vec3 lit=mix(${lin('#2c261d')},${lin('#5f5340')},lf.a)*mix(.45,1.4,lf.r)*(.6+.5*ed),un=mix(${lin('#2a3520')},${lin('#525f39')},g.a)*mix(.40,1.55,lf.r*.55+g.r*.45);float dusk=late*lies;un*=1.-.34*dusk;col=mix(col,mix(un,lit,(1.-fern)*(.25+.75*lies)*(1.-.5*dusk)),k*mix(.86,.95,dusk));}ao*=mix(1.,rs>${f1(PLANTED)}?.42:.8,k);nt*=1.-k*.25;}
 else if(dens>.02){vec4 cr=tileG(0,w,wx,wy,${f1(TREE_M)});float id=fract(cr.a*7.7),k=mix(smoothstep(-.06,.06,dens-cr.a),dens,smoothstep(1500.,4200.,dist));
  vec3 cc=mix(${lin('#303f27')},${lin('#505f35')},id*.7+(bl-.4)*.6)*mix(.40,1.05,sat(cr.r*1.35));col=mix(col,cc,k);nt=mix(nt,(cr.gb*2.-1.)*.75,k);ao=mix(ao,.35+.65*cr.r,k);rough=mix(rough,.82,k);s.trans=.25*k;}
 // Beyond the planted woods the crowns are painted in a shell: here is the shade they throw beside themselves
 float thrown=0.;if(shell&&rs>${f1(PLANTED-8)}&&dist<1700.&&uSunDir.y>.05){vec2 l2=uSunDir.xz/max(uSunDir.y,.22);if(max(dens,dot(map(1,w+l2*4.2),uCover))>.015)for(int i=0;i<3;i++){float e=i==0?1.7:i==1?4.2:7.4,q=e/9.5;vec2 to=w+l2*e;vec4 cr=tileG(0,to,wx,wy,${f1(TREE_M)});vec2 tb=ball(cr.r);thrown=max(thrown,smoothstep(-.02,.06,dot(map(1,to),uCover)-cr.a)*smoothstep(0.,.10,min(tb.x-q,q-tb.y)));}thrown*=smoothstep(1700.,1200.,dist);}
 // The turf that reaches into the lot ends in tongues and single tussocks, not on a line
 if(inn>0.&&stay<=rnd&&inn>min(.94,.58+(q2.r-.5)*1.5+(tu.x-.5)*.9+(g.r-.42)*.5+(rnd-.5)*.09))discard;
 // From far off a hillside has neither the shine nor the glow of single leaves against the light: it goes dark
 float off=smoothstep(450.,1400.,dist);s.f0*=1.-off*(1.-pw);rough=mix(rough,1.,off*(1.-pw));
 // Rain
 float wet=uScene.x;if(wet>0.){float k=wet*mix(.7,1.,n.y);col*=mix(1.,.54,k*mix(.6,1.,max(pw,bw)));rough=mix(rough,mix(.62,.26,pw),k*.85);
  if(n.y>.985&&pw>.3){float pd=smoothstep(.52,.62,fbm2(w*.33)+uRain.y*.22-.08)*uRain.y*pw;rough=mix(rough,.05,pd);nt*=1.-pd*.95;col*=mix(1.,.72,pd);s.f0=mix(s.f0,.022,pd);}}
 s.sun=(1.-.8*dim*(1.-pw)*(1.-rw)*(1.-.7*bw))*(1.-.86*thrown);s.ng=own||r<420.?normalize(vN):n;s.n=normalize(n+tx*nt.x*.7+ty*nt.y*.7);s.alb=clamp(col,vec3(.01),vec3(.85));s.rough=rough;s.ao=ao;if(!shell||dens<.3)s.trans=max(s.trans,.12*(1.-pw)*(1.-bw)*(1.-rw))*(1.-.8*off);
}`
// Woods from a distance. The mesh is lifted to the height of the tree tops; each pixel then follows its line of sight down into a relief of crowns.

const CROWN_V=HILL+`uniform vec4 uTree;in vec4 aTree;out float vH;out vec2 vZ;
void displace(inout vec3 p,inout vec3 n){float r=length(p.xz-vec2(${f1(WOOD[0])},${f1(-WOOD[1])}));vH=dot(aTree,uTree)*25.*smoothstep(248.,268.,r)*(1.-smoothstep(${f1(SHELL-150)},${f1(SHELL)},r));p.y+=vH+morrison(p.xz);vZ=vec2(projectionMatrix[2][2],projectionMatrix[3][2]);}`
const CROWN=READ+BALL+`
in float vH;in vec2 vZ;uniform float uTex;uniform sampler2DArray tRise;
float rise(vec2 w){return textureLod(tRise,vec3(w/(lv<.5?1600.:lv<1.5?6400.:26000.)+.5,lv),0.).r;}
vec4 crown(vec2 w,float lod){return textureLod(tTile,vec3(w/${f1(TREE_M)},0.),lod);}
// The ray in hand: from where and which way; how it comes down toward the ground; how closed the wood is along it; height of the wood, length, blur
vec2 aW,aC;vec3 aD,aK;float aG,aH,aT,aLod,aSoft,aFar,aRnd,aDens;bool aCrest;
// The relief is a map seen from above. Bent sideways by an amount that changes with height and place, its heads end at different heights and do not run down the crowns
vec2 bent(vec2 p,float y){return p+(vec2(sin(y*1.31+p.y*1.13+p.x*.29),sin(y*1.07+p.x*1.27-p.y*.21+1.7))*.95+vec2(sin(y*2.9+p.x*2.3),sin(y*2.5-p.y*2.6))*.34)*(1.-smoothstep(1.5,4.5,aLod));}
bool inside(float t,out vec4 c,out float q){
 vec2 at=aW+aD.xz*t;if(aCrest){q=1.+(aD.y*t-rise(at)+aG)/aH;aDens=dot(map(1,at),uCover);}else{q=1.+t*(aC.x+t*aC.y);float e=t/aT*2.;aDens=e<1.?mix(aK.x,aK.y,e):mix(aK.y,aK.z,min(e-1.,1.));}
 c=crown(bent(at,q*aH),aLod);vec2 b=ball(c.r);return b.x*smoothstep(-aSoft,aSoft,aDens-mix(c.a,aRnd,aFar))>=max(q,.02)&&(q>=b.y||aCrest&&c.r>.12)||aCrest&&q<.32&&aDens>.12;}
void surface(inout Surf s){
 vec2 w=vP.xz;locate(w);if(vH<.6)discard;
 vec3 o=vP-cameraPosition;float dist=length(o);vec3 d=o/dist;float px=max(length(dFdx(d)),length(dFdy(d)))*exp2(uBias)*dist;
 float lod=max(0.,log2(px*uTex/${f1(TREE_M)})),far=smoothstep(3.6,5.6,lod),r2=fract(rnd*13.7+.31);
 vec3 nn=normalize(vN);vec2 g=-nn.xz/max(nn.y,.35);float sink=dot(g,d.xz)-d.y; // the hillside comes up to meet the ray by this much per metre
 // How far the ray has come down toward the ground half way along and at its end. Over a crest the ground falls away again: there the ray goes
 // on to the woods behind, and reads the ground at every step. Otherwise their tops would hang above the ridge with sky below them. For the same
 // reason a tree on the crest is leafy down to its foot: nothing stands behind it that could close the gap. Where the wood begins just behind
 // the crest the mesh is still low: tips of dwarf trees would hang there over a strip of sky, so none are drawn.
 float H=vH,G=rise(w),far0=46.+dist*.03,T=min(H/max(sink,1e-3),far0),b=d.y*T-rise(w+d.xz*T)+G;bool crest=b>-.8*H;if(crest){if(H<4.5)discard;T=far0*2.6;for(int i=1;i<9;i++){float e=T*float(i)/8.,f=d.y*e-rise(w+d.xz*e)+G;if(f>.15*H||f<-1.45*H){T=e;break;}}} // the steps are kept for the stretch inside the wood
 float a=d.y*T*.5-rise(w+d.xz*T*.5)+G,q1=(4.*a-b)/(T*H),q2=(2.*b-4.*a)/(T*T*H);
 // The woods thin out and end while the ray is still under way, so their density is read at three places along it
 vec3 D=vec3(dot(map(1,w),uCover),dot(map(1,w+d.xz*T*.5),uCover),dot(map(1,w+d.xz*T),uCover));if(!crest&&max(D.x,max(D.y,D.z))<.015)discard;
 int N=dist<700.?STEPS_N:dist<1500.?STEPS_M:STEPS_F;if(crest)N*=2;float t=0.,tp=0.,q=1.,wd=.02+.10*sat(lod*.25);bool hit=false;vec4 c;
 aW=w;aD=d;aC=vec2(q1,q2);aK=D;aG=G;aH=H;aT=T;aLod=lod;aSoft=wd;aFar=far;aRnd=r2;aCrest=crest;
 for(int i=0;i<=N;i++){float s1=(float(i)+r2*.8)/float(N);t=T*s1*(crest?1.:sqrt(sqrt(s1)));if(inside(t,c,q)){hit=true;break;}if(q<(crest?-.45:0.)||q>1.2)break;tp=t;} // most rays end in the upper half
 if(crest&&q<0.&&aDens>.04)hit=true; // far off the mesh of the ground lies up to a few metres lower than the map says: over a ridge the ray may dip into the map's ground, and the wood goes down to meet the mesh
 if(!hit)discard;
 for(int i=0;i<REFINE;i++){float e=(tp+t)*.5;if(inside(e,c,q))t=e;else tp=e;}inside(t,c,q);q=max(q,crest?.6:.03);vec2 h=w+d.xz*t;float dens=aDens; // where exactly it went in
 vec3 P=vP+d*t;float z=(viewMatrix*vec4(P,1.)).z;gl_FragDepth=clamp((vZ.x*z+vZ.y)/-z*.5+.5,0.,1.);
 // Crowns: domes standing upright on the slope
 vec3 m=vec3(c.g*2.-1.,0.,c.b*2.-1.);m.y=sqrt(max(.06,1.-dot(m,m)));vec2 dome=m.xz/m.y*(H*.056),hd=m.xz/(length(m.xz)+.05);float yy=clamp((q-.58)/.38,-.75,1.),rr=sqrt(1.-yy*yy);
 float gk=mix(.45,.9,far);vec3 n=normalize(mix(vec3(hd.x*rr,yy+.12,hd.y*rr),normalize(vec3(dome.x-g.x*gk,1.,dome.y-g.y*gk)),mix(.42,1.,far)));
 // Boughs and clumps of leaves, laid round the crown so that they do not run down its sides
 vec2 lay=h-hd*q*H*1.15+c.a*37.;vec4 f1=textureLod(tTile,vec3(lay/8.7,6.),max(0.,log2(px*uTex/8.7))),f2=textureLod(tTile,vec3(lay.yx/23.,6.),max(0.,log2(px*uTex/23.)));vec4 bough=textureLod(tTile,vec3(lay/57.,0.),max(0.,log2(px*uTex/57.)));float leaf=mix(smoothstep(.18,.60,f1.r*.60+f2.r*.40),.5,smoothstep(.8,2.8,px))*mix(mix(.42,1.16,smoothstep(.10,.62,bough.r)),1.,smoothstep(1.4,4.,px)); // a crown is a heap of rounded heads
 n=normalize(n+vec3(bough.g*2.-1.,0.,bough.b*2.-1.)*.62*(1.-far));
 n=normalize(n+vec3(f1.g+f2.g-1.,0.,f1.b+f2.b-1.)*(1.-smoothstep(.4,1.8,px)));
 // Shade of one crown on the next
 float sun=1.;vec3 L=uSunDir;if(L.y>.015&&far<1.){float rise=(L.y-dot(g,L.xz))/H;for(int i=1;i<=SHADE;i++){float e=(float(i)-.5+r2*.6);e=e*e*.75+.3;vec4 k=crown(h+L.xz*e,lod);float on=smoothstep(-wd,wd,dens-k.a);vec2 tb=ball(k.r);sun=min(sun,1.-smoothstep(.0,.10,min(tb.x*on-(q+rise*e),q+rise*e-tb.y)));}}
 s.sun=mix(sun,.62,far);
 float deep=mix(smoothstep(.14,.86,q),.72,far),under=smoothstep(.40,.12,q)*(1.-far);if(aCrest){deep=max(deep,.45);under*=.4;}s.ao=mix(mix(1.,.30,sat(dens*1.3)),1.,deep)*mix(1.,.86,far);
 float a1=fract(c.a*7.77+.13),a2=fract(c.a*23.1+.37),a3=fract(c.a*61.7+.11),late=uCover.z+uCover.w;vec4 b1=textureLod(tTile,vec3(w/640.,3.),max(0.,log2(px*uTex/640.)));
 vec3 col=mix(${lin('#212d1c')},${lin('#435230')},sat(.16+a1*.34+(b1.r-.45)*1.0));col=mix(col,${lin('#566240')},smoothstep(.70,.94,a2)*.30);col=mix(col,${lin('#5a4932')},smoothstep(.965,.985,a2)*.28);
 col=mix(col,${lin('#8d8764')},smoothstep(.94,.96,a3)*.26*late);col=mix(col,${lin('#4e5945')},smoothstep(.50,.52,a3)*step(a3,.63)*.34); // some in pale blossom, some grey and feathery
 col=mix(col,${lin('#303e2d')},uCover.x*.55);                               // pines of the early plantations
 col*=(.80+.18*a2)*mix(.42,1.58,leaf)*(1.+.9*smoothstep(.50,.78,f1.r)*(1.-smoothstep(.25,.8,px)))*mix(.34,1.12,deep)*(1.-.62*under);col=mix(col,${lin('#2d3a25')},far*.6);
 if(uScene.x>0.)col*=mix(1.,.78,uScene.x);
 s.alb=clamp(col,vec3(.008),vec3(.6));s.n=n;s.ng=normalize(mix(nn,vec3(0.,1.,0.),.3));float off=smoothstep(400.,1300.,dist);s.rough=mix(mix(.78,1.,off),.6,uScene.x);s.trans=mix(.20,.03,off);s.f0=.035*(1.-off); // a mass of crowns far off has neither the shine nor the glow of single leaves
}`
// The harbour. Water keeps its own mirror: the sky and its clouds, blurred by the waves that are too small to draw. Where the line of sight
// passes the shoreline before it reaches the water, the quay wall is drawn instead, so the wall moves with the shoreline of the year.
const SEA_F=READ+`
uniform sampler2D tSky,tDome;uniform vec4 uNightSky,uWind;
vec3 skyAt(vec3 d){
 d=normalize(vec3(d.x,max(abs(d.y),.012),d.z));vec3 c=textureLod(tSky,skyUv(d),0.).rgb;float h=exp(-d.y*5.);
 c+=uNightSky.z*vec3(.0045,.0058,.0095)+uNightSky.y*(vec3(.0034,.0040,.0058)+vec3(.030,.0195,.0125)*h*h);
 vec4 k=textureLod(tDome,vec2(fract(atan(d.z,d.x)/(2.*PI)+1.),sqrt(asin(d.y)/(PI*.5))),0.);return c*k.a+k.rgb;}
void surface(inout Surf s){
 vec2 w=vP.xz;locate(w);vec3 V=normalize(cameraPosition-vP);float e=shoreAt(w);
 if(e>0.){
  vec2 k=V.xz;float l=max(length(k),1e-3),t=0.,q=e;for(int i=0;i<7;i++){t+=max(q,.04)/l;q=shoreAt(w+k*t);if(q<.06)break;}
  if(q>1.)discard;vec2 h=w+k*t,g=normalize(vec2(shoreAt(h+vec2(2.5,0.))-shoreAt(h-vec2(2.5,0.)),shoreAt(h+vec2(0.,2.5))-shoreAt(h-vec2(0.,2.5)))+1e-5);
  float up=V.y*t;vec2 uv=vec2(dot(h,vec2(-g.y,g.x)),up);vec2 dx=vec2(dot(wx,vec2(-g.y,g.x)),length(wx)*V.y),dy=vec2(dot(wy,vec2(-g.y,g.x)),length(wy)*V.y);
  vec3 st=textureGrad(tAlb,vec3(uv/2.4,3.),dx/2.4,dy/2.4).rgb,co=textureGrad(tAlb,vec3(uv/2.4,5.),dx/2.4,dy/2.4).rgb;
  vec3 c=mix(st*.86,co*.80,uCover.z+uCover.w);float tide=smoothstep(1.7,.9,up+.3*textureGrad(tTile,vec3(uv/23.,3.),dx/23.,dy/23.).r);c=mix(c,c*vec3(.30,.33,.24),tide);
  s.alb=c;s.n=s.ng=vec3(-g.x,0.,-g.y);s.rough=mix(.9,.5,tide);s.ao=.8;return;}
 // Waves on three scales, driven by the wind; what a pixel cannot resolve becomes roughness
 float fp=max(length(wx),length(wy)),gust=textureLod(tTile,vec3((w-uWind.xy*uTime*2.4)/760.,3.),1.).r*.8+textureLod(tTile,vec3((w.yx-uWind.xy*uTime*1.3)/210.,3.),1.).r*.5-.15;
 float wind=(.40+.95*uWind.z)*(.55+.9*gust);vec2 d=uWind.xy*uTime;
 vec2 a=(tileG(4,w-d*2.6,wx,wy,97.).rg*2.-1.)*.36,b=(tileG(4,w-d*1.5+13.,wx,wy,31.).ba*2.-1.)*.42,c=(tileG(4,w-d*.8+5.,wx,wy,8.7).rg*2.-1.)*.40;
 vec2 sl=(a+b+c)*wind;vec3 fq=fp*vec3(.32,1.,3.4),lost=vec3(.0075,.0102,.0092)*(1.-1./(1.+fq*fq));float var=(lost.x+lost.y+lost.z)*wind*wind,sg=sqrt(var);
 vec3 N=normalize(vec3(-sl.x,1.,-sl.y));N=normalize(N+vec3(V.x,0.,V.z)*sg*1.3*smoothstep(.45,.02,V.y));float nv=max(dot(N,V),.02);
 vec3 R=reflect(-V,N);R.y=abs(R.y);vec3 sky=(skyAt(R)+skyAt(R+vec3(0.,sg*1.5,0.)))*.5;
 float F=.02+.98*pow(1.-nv,5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5));vec3 col=sky*F;
 vec3 L=uSunDir;float nl=dot(N,L);if(L.y>-.01&&nl>0.){vec3 H=normalize(L+V);float al=sqrt(2.*var+.0009);
  col+=uSunCol*cloudShade(vP,L)*nl*(.02+.98*pow(1.-sat(dot(L,H)),5.))*min(ggx(sat(dot(N,H)),al)*smithV(nv,nl,al),700.);}
 float shelf=exp(-max(-e,0.)/45.);vec3 body=mix(${lin('#354540')},${lin('#5a6650')},shelf*.7);
 // Foam where it breaks: at the wall, and as white horses when it blows
 float n=tileG(3,w-d*.7,wx,wy,37.).g,fo=smoothstep(1.6,.2,-e+n*1.6-.4)*.35+smoothstep(.72,.95,uWind.z)*smoothstep(.62,.74,n*.7+gust*.45);
 body=mix(body,vec3(.55,.58,.57),sat(fo));
 col=mix(col,vec3(0.),sat(fo)*.8)+body*irradiance(vec3(0.,1.,0.))*(1.-F);
 s.alb=body;s.n=N;s.ng=vec3(0.,1.,0.);s.rough=1.;s.ao=0.;s.f0=0.;s.emit=col;
}`
// ---- Built edges: retaining walls, boats
// Where the hill was cut for a road a wall holds it back. Heights come from the ground on either side of the bench.
function wallRuns(ctx,houses){
 const {ground,height:H}=ctx,runs=[],busy=(x,y,own)=>houses(x,y)||inside(OLDLOT,x,y)||edge(OLDLOT,x,y)<2||ground.lines.some(l=>l!==own&&l.cls<4&&hypot(l.pts[0]-x,l.pts[1]-y)<400&&nearLine(l.pts,x,y)<l.w/2+1.6)
 for(const l of ground.lines){
  if(l.cls>3)continue;const P=[];for(let i=0;i<l.pts.length;i+=2)P.push([l.pts[i],l.pts[i+1]]);const c=dense(P,3)
  for(const s of [1,-1])for(const up of [1,-1]){let run=[]
   const close=()=>{if(run.length>3)runs.push({pts:run,up,s,w:l.w,name:l.name||''});run=[]}
   for(let i=0;i<c.length;i++){
    if(hypot(...c[i])>252){close();continue}
    const d=l.w/2+2.5,p=side(c,i,s*d),q=side(c,i,s*(d+5.3)),z0=H(...side(c,i,s*(d-.5))),z1=H(...q),dz=(z1-z0)*up
    if(dz>1.35&&!busy(p[0],p[1],l)&&!busy(q[0],q[1],l))run.push({p,q,z0,z1,o:side(c,i,s*(d+.4)),dz});else close()
   }
   close()}
 }
 return runs
}
const nearLine=(P,x,y)=>{let m=1e9;for(let i=0;i+3<P.length;i+=2){const ax=P[i],ay=P[i+1],dx=P[i+2]-ax,dy=P[i+3]-ay,t=sat(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1));m=min(m,hypot(x-ax-dx*t,y-ay-dy*t))}return m}
function walls(ctx,runs){
 const kits={},kit=k=>kits[k]||(kits[k]=new Kit({name:'walls '+k})),strips=[],rand=rng(77)
 for(const r of runs){
  const turned=rand()<.5,old=OLD_ROADS.test(r.name)||/Fung Fai/.test(r.name),n=r.pts.length,flip=(r.s>0)!==(r.up>0) // seen from the road, or from below for walls that carry it
  // Even out the top and let it run down into the ground at both ends
  const top=r.pts.map((q,i)=>{let a=0,w=0;for(let k=-2;k<=2;k++){const e=r.pts[i+k];if(e){a+=(r.up>0?e.z1:e.z0);w++}}const z=a/w+(r.up>0?.15:.55),k=min(1,min(i,n-1-i)/1.5+.02),base=r.up>0?q.z0:q.z1;return mix(base+.1,min(z,base+8.5),k)})
  const foot=r.pts.map(q=>r.up>0?q.z0-.35:q.z1-.35),at=(i,o,z)=>{const q=r.pts[i],f=r.up>0?q.p:q.q,b=r.up>0?q.q:q.p,l=hypot(b[0]-f[0],b[1]-f[1])||1;return [f[0]+(b[0]-f[0])/l*o,f[1]+(b[1]-f[1])/l*o,z]}
  const from=old?'old':/Village Terrace/.test(r.name)&&r.pts[0].p[1]>156?'new upper':'new',set=turned?[[kit(from+' until'),0],[kit('late'),1]]:[[kit(from),old&&rand()<.8?0:1]]
  for(const [k,concrete] of set){let u=0
   for(let i=0;i<n-1;i++){
    const j=i+1,L=hypot(r.pts[j].p[0]-r.pts[i].p[0],r.pts[j].p[1]-r.pts[i].p[1]),[a,b]=flip?[j,i]:[i,j],[ua,ub]=flip?[-u-L,-u]:[u,u+L],h=max(top[i]-foot[i],top[j]-foot[j]),lean=.07
    k.mat(concrete?'concrete':'ashlar',concrete?'#a29c8f':'#8f897c').face([at(a,0,foot[a]),at(b,0,foot[b]),at(b,(top[b]-foot[b])*lean,top[b]),at(a,(top[a]-foot[a])*lean,top[a])],{uv:[[ua,foot[a]],[ub,foot[b]],[ub,top[b]],[ua,top[a]]]})
    if(h>.7){const ta=(top[a]-foot[a])*lean,tb=(top[b]-foot[b])*lean;k.mat(concrete?'concrete':'granite',concrete?'#aca698':'#9b9485').face([at(a,ta,top[a]),at(b,tb,top[b]),at(b,tb+.45,top[b]),at(a,ta+.45,top[a])])
     if(r.up<=0)k.face([at(b,tb+.45,foot[b]),at(a,ta+.45,foot[a]),at(a,ta+.45,top[a]),at(b,tb+.45,top[b])]) // the side towards the road it carries; the ground there is not always as high as the road
     // Drain holes; piers on the tall ones
     if(concrete&&h>1.6)k.mat('flat','#191816').fine(()=>{for(let z=foot[a]+.95;z<min(top[a],top[b])-.35;z+=1.5){const m=at(a,(z-foot[a])*lean-.012,z),e=at(b,(z-foot[b])*lean-.012,z),x=mix(m[0],e[0],.5),y=mix(m[1],e[1],.5),dx=(e[0]-m[0])/L*.045,dy=(e[1]-m[1])/L*.045;k.face([[x-dx,y-dy,z],[x+dx,y+dy,z],[x+dx,y+dy,z+.09],[x-dx,y-dy,z+.09]])}})
     if(h>3.6&&i%3===1){const w=concrete?.35:.55,o=concrete?.28:.75,m=at(a,0,foot[a]),e=at(b,0,foot[b]),q=v=>{const dx=(e[0]-m[0])/L,dy=(e[1]-m[1])/L,x=mix(m[0],e[0],.5)+dx*v,y=mix(m[1],e[1],.5)+dy*v;return [x,y]},zt=min(top[a],top[b])-.25,in_=at(a,1,0),ox=in_[0]-m[0],oy=in_[1]-m[1],P=(v,out,z)=>{const [x,y]=q(v);return [x-ox*out,y-oy*out,z]},hb=(zt-foot[a])*lean
      k.mat(concrete?'concrete':'ashlar',concrete?'#a8a295':'#8a8477');k.face([P(-w,o,foot[a]),P(w,o,foot[a]),P(w,-hb+.05,zt),P(-w,-hb+.05,zt)]);k.face([P(-w,0,foot[a]),P(-w,o,foot[a]),P(-w,-hb+.05,zt)]);k.face([P(w,o,foot[a]),P(w,0,foot[a]),P(w,-hb+.05,zt)])}
    }
    u+=L
   }
  }
  // Earth between the wall and the hillside
  if(r.up>0)for(let i=0;i<n-1;i++){const j=i+1,la=(top[i]-foot[i])*.07+.4,lb=(top[j]-foot[j])*.07+.4,q=[at(i,la,top[i]-.06),at(j,lb,top[j]-.06),at(j,6,r.pts[j].z1+.05),at(i,6,r.pts[i].z1+.05)];strips.push(r.s>0?q:q.reverse())}
 }
 return {kits,strips}
}
// ---- On the sprayed slope behind the temple: the path between the two lifts with its drain, stairs with ochre handrails up the right side and
// along the top edge, and the way on through the wood to a clearing with old graves (aerial views of 2014-17)
function slopeWorks({height:H}){
 let k=new Kit({name:'slope behind the temple',seed:95});const k0=k,r=rng(95),grey='#b3ab9b',pale='#c2b9a6',ochre='#a9742f'
 const normals=P=>P.map((p,i)=>{const a=P[max(0,i-1)],b=P[min(P.length-1,i+1)],l=hypot(b[0]-a[0],b[1]-a[1])||1;return [-(b[1]-a[1])/l,(b[0]-a[0])/l]})
 // A band along a line: between two distances to its left, its surface dz above the line, sides reaching down
 const band=(P,a,b,dz,deep)=>{const N=normals(P),q=(i,o,z)=>[P[i][0]+N[i][0]*o,P[i][1]+N[i][1]*o,P[i][2]+dz-z];for(let i=0;i+1<P.length;i++){const j=i+1;k.face([q(i,a,0),q(j,a,0),q(j,b,0),q(i,b,0)]);k.face([q(i,a,deep),q(j,a,deep),q(j,a,0),q(i,a,0)]);k.face([q(j,b,deep),q(i,b,deep),q(i,b,0),q(j,b,0)])}
  const n=P.length-1;k.face([q(0,b,deep),q(0,a,deep),q(0,a,0),q(0,b,0)]);k.face([q(n,a,deep),q(n,b,deep),q(n,b,0),q(n,a,0)])}
 const rails=(P,o,gap=1.5)=>{const N=normals(P),L=P.map((p,i)=>[p[0]+N[i][0]*o,p[1]+N[i][1]*o,p[2]]);k.use('paint',ochre,()=>{for(const h of [1.02,.56])k.tube(L.map(p=>[p[0],p[1],p[2]+h]),h>.8?.032:.022,h>.8?5:4)
  for(let i=0;i+1<L.length;i++){const a=L[i],b=L[i+1],n=max(1,round(hypot(b[0]-a[0],b[1]-a[1])/gap));for(let t=i?1:0;t<=n;t++)k.cylinder(mix(a[0],b[0],t/n),mix(a[1],b[1],t/n),mix(a[2],b[2],t/n)-.12,mix(a[2],b[2],t/n)+1.03,.028,.028,5,{caps:false})}})}
 // A flight of steps from a to b, solid underneath
 const flight=(a,b,w,deep=.5)=>{const L=hypot(b[0]-a[0],b[1]-a[1]),n=max(2,round((b[2]-a[2])/.17)),h=(b[2]-a[2])/n,d=L/n;k.frame(a[0],a[1],a[2],atan2(b[1]-a[1],b[0]-a[0])*180/PI,()=>{for(let i=0;i<n;i++)k.box(i*d,-w/2,(i-1)*h-deep,(i+1)*d+.015,w/2,(i+1)*h)})}
 const line=(P,step)=>dense(P,step).map(([x,y])=>[x,y,H(x,y)]),ease=P=>P.map((p,i)=>{let z=0,n=0;for(let q=-2;q<=2;q++)if(P[i+q]){z+=P[i+q][2];n++}return [p[0],p[1],max(z/n,p[2]-.05)+.16]})
 const turn=[111,-20.5,17.02],s3=[118.4,-21.9,H(118.4,-21.9)+.3],down=ease(line([[118.4,-21.9],[119.6,-24.5],[118.8,-30],[117.2,-34.5],[116.4,-38.2]],1.6)),berm=[];for(let x=85.2;x<=109.4;x+=1.1)berm.push([x,-23.95+BEND(x),17.02]);const end=berm.at(-1),bend=[110.3,-15.4,20.9],brow=[107.6,-12.2,23.3],corner=[102.7,-10.3,25.55],top=[[88.2,-12,25.3],[94,-12,25.3],[98.6,-11.7,25.4],[corner[0]-.6,corner[1]-.4,25.5]]
 k.piece({},()=>k.use('concrete',pale,()=>{flight(s3,turn,1.15,1.7);band([[109.2,-20.75,17.02],[111.2,-20.45,17.02]],-.9,.9,0,1.2);band(down,-.6,.6,0,.5)}))
 k.piece({},()=>k.use('concrete',grey,()=>{band(berm,-.62,.36,0,1.1);band(berm,.36,.46,.16,.5);band(berm,.46,.86,-.14,.4);band(berm,.86,.98,.3,.6)}))
 k.piece({},()=>k.use('concrete',pale,()=>{flight([110.2,-19.9,17.02],bend,1.15);flight(bend,brow,1.15,.7);flight(brow,corner,1.15,.9)}))
 k.piece({},()=>k.use('concrete',grey,()=>{band(top,-.6,.6,0,.6)}))
 const s1=[102.3,-9.9,25.55],s2=[100.3,-7,28.35],way=ease(line([[100.2,-6.7],[99.2,-4],[98.6,-1.7],[97.9,1.5],[97,3.7],[96.7,8],[97.4,11.5]],1.6));k.piece({},()=>k.use('concrete',pale,()=>{flight(s1,s2,1.25,.7);band(way,-.6,.6,0,.5)}))
 k.piece({},()=>{for(const o of [-.52,.52]){rails([...down.slice().reverse(),s3,turn],o);rails([[110.2,-19.9,17.02],bend,brow,corner],o);rails([s1,s2,...way],o)}rails([corner,...top.slice().reverse()],.5)})
 // weep holes and drain pipes in the concrete
 k.piece({},()=>k.use('flat','#2a2722',()=>{for(let i=0;i<70;i++){const x=r.range(86,108),low=r()<.5,y=(low?r.range(-29.5,-25):r.range(-21.5,-14))+BEND(x);k.box(x-.035,y-.1,H(x,y)+.02,x+.035,y+.08,H(x,y)+.09)}}))
 // two cat ladders for those who look after it
 k.piece({},()=>k.use('iron','#8d918c',()=>{for(const [a,b] of [[[96.6,-29.4],[97.3,-24.9]],[[90.2,-22.2],[90.7,-13]]]){const L=hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/L,uy=(b[1]-a[1])/L,P=[];for(let t=0;t<=L;t+=.12)P.push([a[0]+ux*t,a[1]+uy*t,H(a[0]+ux*t,a[1]+uy*t)+.17]);for(const o of [-.2,.2])k.tube(P.filter((_,i)=>i%6===0||i===P.length-1).map(p=>[p[0]-uy*o,p[1]+ux*o,p[2]]),.021,4)
  let z=P[0][2]+.2;for(let i=1;i<P.length;i++)while(P[i][2]>z){const q=(z-P[i-1][2])/(P[i][2]-P[i-1][2]),x=mix(P[i-1][0],P[i][0],q),y=mix(P[i-1][1],P[i][1],q);k.tube([[x+uy*.2,y-ux*.2,z],[x-uy*.2,y+ux*.2,z]],.013,3);z+=.3}}}))
 // The clearing: a white pillar on two steps, and flat stones in the grass
 const old=new Kit({name:'graves above the temple',seed:96}),q=[89.6,10.6],z=H(...q);old.mat('stucco','#d9d6cb');old.frame(q[0],q[1],z,-14,()=>{old.box(-1.2,-1.2,-.5,1.2,1.2,.22);old.box(-.85,-.85,.22,.85,.85,.5);old.box(-.42,-.42,.5,.42,.42,2.7);old.prism([[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]],2.7,2.86)})
 for(let i=0;i<13;i++){const x=r.range(84.5,98),y=r.range(7,17);if(hypot(x-q[0],y-q[1])<2.4||hypot(x-97,y-8)<1.6)continue;old.mat('granite',r()<.5?'#c9c5b8':'#a5a092').frame(x,y,H(x,y),r.range(-30,10),()=>{old.box(-.42,-.95,-.4,.42,.95,.16);if(r()<.6)old.box(-.36,.8,.1,.36,.95,.85)})}
 // Channels that frame the panels above the tower: each a trough between two low kerbs, stepped where it runs straight down
 const back=new Kit({name:'slope above the tower',seed:97}),lay=(k0,P,w=.2)=>k0.piece({},()=>{const L=ease(line(P,1.9));k=k0;k0.use('concrete','#bdb6a7',()=>{band(L,-w-.1,-w,.16,.8);band(L,-w,w,.02,.7);band(L,w,w+.1,.16,.8)});k0.use('ground','#56432c',()=>{for(let i=0;i+2<L.length;i+=2+floor(r()*4))if(r()<.7)band(L.slice(i,i+2+floor(r()*2)),-w*r.range(.2,.8),w*r.range(.3,.9),.045,.05)})}) // and leaves lie in it
 const own=k;for(const [a,b] of [[[20.2,78.4],[49.1,72.9]],[[15.6,63.4],[41.4,56.7]],[[-1,53.2],[37,43]],[[1.7,41],[33.6,31.2]]])lay(back,[a,b]);lay(back,PANELS.slice(0,4),.13);lay(back,PANELS.slice(4,12),.3);lay(back,PANELS.slice(12,15),.17);lay(back,[[1.9,29.8],[1.7,41],[-1,53.2]],.24);lay(back,[[-11.7,39],[-11.3,32.9]],.24)
 // a tan path between the two lifts of the old concrete, another along its foot that goes on as a narrow pale one below the beds, and stairs
 const on=(P,a,b,c)=>back.piece({},()=>{k=back;back.use('concrete',c,()=>band(ease(line(P,1.6)),a,b,-.02,.7))}),climb=(a,b,w)=>back.piece({},()=>{k=back;back.use('concrete','#a8a294',()=>flight([...a,H(...a)+.12],[...b,H(...b)+.12],w,.6))})
 on([[-21,36.6],[-12,38.9],[-2.8,40.9]],-.55,.55,'#9b907f');on([[-14.4,29.7],[-9,30.9],[-3,31.5],[1.3,31.3]],-.5,.5,'#a09584');on([[2.3,29.6],[9.8,26.9],[15.6,24.4]],-.28,.28,'#c0b7a4')
 climb([-1,33.2],[-.2,39.4],1.15);climb([6.3,40.4],[9.7,49.3],.95);climb([10,51.2],[10.6,59.6],.95);k=own
 // The drains of the plastered face behind the wards
 const rim=new Kit({name:'drains of the plastered face',seed:98});lay(rim,BROW,.16);lay(rim,[[67.6,20.2],[69.6,15.7],[71.9,13.9],[74.4,11.4],[76.8,8.4]],.13)
 // Behind the wings today: a wide stair of boards and bamboo in two flights from a small terrace at 16 m up to a path at 27 m that comes along the slope
 // from the corner beside the Central Block, with a light fence and a sheet-metal drain on its outer side (measured in the aerial views of 2014-17)
 const up=new Kit({name:'stair behind the wings',seed:99}),wood='#8d7d66',cane='#a08f70',zink='#9db4b6';k=up
 const post=(x,y,z)=>k.cylinder(x,y,min(H(x,y),z-.1)-.3,z+1.12,.04,.036,5,{caps:false})
 const boards=([a,b],w)=>{const L=hypot(b[0]-a[0],b[1]-a[1]),n=round((b[2]-a[2])/.19),h=(b[2]-a[2])/n,d=L/n,m=max(2,round(L/2.1)),at=(t,o)=>[mix(a[0],b[0],t)-(b[1]-a[1])/L*o,mix(a[1],b[1],t)+(b[0]-a[0])/L*o,mix(a[2],b[2],t)]
  k.use('timber',wood,()=>k.frame(a[0],a[1],a[2],atan2(b[1]-a[1],b[0]-a[0])*180/PI,()=>{for(let i=0;i<n;i++){const e=r()*.16,q=r()*.16;k.box(i*d,-w/2-e,(i+1)*h-.05,(i+.82)*d,w/2+q,(i+1)*h,'')}}))
  k.use('timber',cane,()=>{for(const o of [-w/2-.05,0,w/2+.05]){for(const z of o?[-.12,.55,1.05]:[-.12])k.tube([at(0,o),at(1,o)].map(p=>[p[0],p[1],p[2]+z]),z<0?.05:.035,5);if(o)for(let i=0;i<=m;i++)post(...at(i/m,o))}})}
 k.piece({},()=>boards(FLIGHTS[0],2.9));k.piece({},()=>boards(FLIGHTS[1],2.7))
 k.piece({},()=>k.use('timber',wood,()=>{for(let x=66.2;x<70.75;x+=.19)k.box(x,x<67.4?-.93:-4.3,20.94,x+.155,x<68.6?1.62:.45,20.99,'')}))
 k.piece({},()=>k.use('timber',cane,()=>{const Q=[[67.45,-4.36],[70.85,-4.36],[70.85,.5],[68.75,.5],[68.75,1.68],[66.9,1.68]];for(const z of [.55,1.05])k.tube(Q.map(p=>[...p,20.99+z]),.035,5);for(const [x,y] of [...Q,[70.85,-1.9],[69.2,-4.36]])post(x,y,20.99);for(const y of [-4.2,-1.9,.35])k.tube([[67.4,y,20.88],[70.8,y,20.88]],.05,5)}))
 // the terrace it starts from, with a low white wall round a bed of shrubs, and planks laid along the foot of the slope behind it
 k.piece({},()=>k.use('concrete',pale,()=>{k.box(46.6,-5.6,11,54.4,-1.9,16);k.box(46.6,-5.75,15.6,54.4,-5.5,16.5);k.box(46.45,-5.75,15.6,46.7,-1.9,16.5)}))
 k.piece({},()=>k.use('timber','#9c9484',()=>{const A=[46.4,1.2],B=[53.8,-1.1],L=hypot(B[0]-A[0],B[1]-A[1]),c=(B[0]-A[0])/L,s=(B[1]-A[1])/L;for(let i=0;i<6;i++)for(let j=0;j<3;j++){const o=i*.29-.84,t=(j+r()*.12)*L/3,u=(j+.94)*L/3,p=q=>{const x=A[0]+c*q-s*o,y=A[1]+s*q+c*o;return [x,y,H(x,y)]},a=p(t),b=p(u);k.face([[a[0],a[1],a[2]+.16],[b[0],b[1],b[2]+.16],[b[0]-s*.25,b[1]+c*.25,b[2]+.16],[a[0]-s*.25,a[1]+c*.25,a[2]+.16]])}}))
 // the path, its drain and fence, and the troughs that carry the water down
 const P=[];TRACK.forEach((q,i)=>{const b=TRACK[i+1];if(!b)return P.push(q);const n=round(hypot(b[0]-q[0],b[1]-q[1])/1.2);for(let t=0;t<n;t++)P.push(q.map((v,j)=>mix(v,b[j],t/n)))})
 for(let i=1;i+1<P.length;i++)P[i]=[...P[i].slice(0,2),(P[i-1][2]+2*P[i][2]+P[i+1][2])/4]
 k.piece({},()=>{k.use('concrete','#77715f',()=>band(P,-.78,.6,.05,1.6));k.use('panel',zink,()=>band(P,-1.02,-.78,.09,1.6))})
 k.piece({},()=>k.use('paint',zink,()=>{const N=normals(P),L=P.map((p,i)=>[p[0]-N[i][0]*1.02,p[1]-N[i][1]*1.02,p[2]+.08]);for(const z of [.12,1.05])k.tube(L.map(p=>[p[0],p[1],p[2]+z]),.022,4);for(let i=0;i<L.length;i++)k.cylinder(L[i][0],L[i][1],L[i][2]-.2,L[i][2]+1.07,.025,.025,5,{caps:false});for(let i=0;i+1<L.length;i++)for(let t=.14;t<1;t+=.14){const q=L[i].map((v,j)=>mix(v,L[i+1][j],t));k.tube([[q[0],q[1],q[2]+.12],[q[0],q[1],q[2]+1.05]],.007,3)}}))
 for(const [Q,w] of [[[[37.7,6.2],[37.4,2.6]],.16],[[[48.6,11.9],[48.5,15.4]],.2],[[[69.2,-4.7],[73,-7.7]],.16]])lay(up,Q,w)
 return [k0,old,back,rim,up]
}
// ---- Vegetable gardens behind the Central Block, 1946 to about 1965: narrow terraces along the slope, each held by a bank of earth that grass and a few
// stones keep together, with rows of greens, jars for water and flat stones to climb by. The air photograph of 1947 shows the steps; what grew on them is a guess.
const CROPS=[[.33,.36,.52,.58,5],[.27,.64,.30,.50,5],[.40,.34,.62,.72,5],[.30,1.35,.40,.42,0],[.32,.46,.68,.56,5],[.34,1.05,.24,.50,0]] // radius, height, leaf colour, distance in the row, kind of plant
function gardens(H){
 const k=new Kit({name:'vegetable gardens',seed:47}),r=rng(47),plants=[],quads=[],dx=1.2,Z0=24.4,RISE=.94,x0=.6,nc=35,nk=27,Y=[],quad=(kind,hue,...q)=>{q.kind=[191,hue||kind];quads.push(q)}
 const even=(x,y)=>(H(x-2.6,y)+2*H(x,y)+H(x+2.6,y))/4;for(let c=0;c<nc;c++){const x=x0+c*dx,l=new Array(nk+1).fill(NaN);let was=even(x,38);for(let y=38;y<84;y+=.25){const z=even(x,y+.25);for(let q=0;q<=nk;q++){const t=Z0+q*RISE;if(was<t&&z>=t&&!(l[q]>0))l[q]=y+.25*(t-was)/(z-was)}was=z}Y.push(l.map(v=>v+r.range(-.17,.17)))}
 const ok=(c,q)=>{const x=x0+c*dx,a=Y[c]?.[q],b=Y[c]?.[q+1];return b-a>.95&&b-a<5&&inside(PLOTS,x,a)&&inside(PLOTS,x,b)&&edge(PLOTS,x,a)>.8}
 for(let q=0;q<nk;q++)for(let c=0;c<nc;c++){
  if(!ok(c,q))continue;let e=c;while(ok(e+1,q)&&!(e-c>7&&r()<.10))e++;if(e-c<2){c=e;continue}
  const zt=Z0+(q+1)*RISE-.03,n=e-c+1,sag=Array.from({length:n},()=>r.range(-.05,.10)),X=i=>x0+(c+i)*dx,F=i=>Y[c+i][q]+.12,B=i=>Y[c+i][q+1]+.34,low=i=>H(X(i),F(i)-.4)-.35,crop=new Array(n).fill(0)
  // Beds: a few metres of one thing, then of another, some lying open
  const from=X(0)+.3,to=X(n-1)-.3,at=(L,x)=>{const u=(x-X(0))/dx,i=min(n-2,floor(u));return mix(L(i),L(i+1),u-i)};for(let x=from;x<to;){const w=r.range(3,8.5),[R,h,hue,gap,kind]=CROPS[r.int(0,5)],open=r()<.16,born=1945.6+r()*1.6,gone=1963.8+r()*1.8;if(!open){for(let i=0;i<n;i++)if(X(i)>x-.6&&X(i)<x+w-.6)crop[i]=round(40+hue*200)
    for(let o=.52;o<4;o+=max(.5,R*(kind?1.75:2.6)))for(let u=x;u<min(to,x+w-.35);u+=gap){const d=at(B,u)-at(F,u);if(o>d-.44)break;const s=r();if(s<.05)continue
     plants.push({x:u+r.range(-.07,.07),y:at(F,u)+o+r.range(-.05,.05),z:zt+.02,R:R*(.72+.5*s),h:h*(.72+.5*s),kind,hue:sat(hue+r.range(-.07,.07)),y0:born,y1:gone,tau:.8,gx:0,gy:0,s:r(),house:false})}}
   x+=w}
  for(let i=0;i<n-1;i++){const j=i+1,a=X(i),b=X(j),ya=F(i),yb=F(j),za=zt+sag[i],zb=zt+sag[j]
   quad(0,0,[a,ya-.44,low(i)],[b,yb-.44,low(j)],[b,yb,zb],[a,ya,za]);quad(12,0,[a,ya,za],[b,yb,zb],[b,yb+.34,zt-.02],[a,ya+.34,zt-.02]);const m=t=>[[a,mix(ya+.34,B(i),t),zt+(t?-.04:-.02)],[b,mix(yb+.34,B(j),t),zt+(t?-.04:-.02)]],[u,v]=m(0),[s,w]=m(1);quad(24,crop[i],u,v,w,s)}
  for(const [i,s] of [[0,1],[n-1,-1]]){const x=X(i),f=[[x-s*.35,F(i)-.2,low(i)],[x,F(i),zt+sag[i]],[x,B(i),zt-.04],[x-s*.35,B(i),zt-1.0]];quad(0,0,...(s>0?f:f.reverse()))}
  if(r()<.42)k.piece({},()=>{const x=X(n-1)-.35,y=at(F,x)+.62;k.use('varnish',r()<.6?'#4c3023':'#7a5a3e',()=>k.lathe([[.15,0],[.29,.22],[.30,.42],[.19,.6],[.23,.66],[.18,.65],[.15,.52]],x,y,zt-.03,9))})
  c=e+(r()<.5?0:1)}
 // Steps of flat stones beside the beds
 for(const L of [[[-1.2,40],[-1,52],[-1.6,63],[.5,74],[9,84]],[[29.5,43],[34.5,57],[43.5,79]]])k.piece({},()=>dense(L,.66).forEach(([x,y],i,l)=>{if(r()<.13)return;const b=l[min(l.length-1,i+1)],a=l[max(0,i-1)],w=r.range(.20,.36),d=r.range(.13,.21);k.use('granite',['#726c60','#7f796b','#676255'][r.int(0,2)],()=>k.frame(x+r.range(-.16,.16),y+r.range(-.08,.08),H(x,y),atan2(b[1]-a[1],b[0]-a[0])*180/PI-90+r.range(-24,24),()=>k.box(-w,-d,-.3,w*r.range(.8,1.15),d,r.range(.01,.09))))}))
 return {kit:k,plants,quads}
}
// What has seeded itself in the seams of concrete and plaster
const THICKET=[[-40,46],[-24,28.3],[-11.2,33.4],[2.4,29.6],[29,15.3],[80,15],[80,58],[34,80],[-28,82],[-50,68],[-50,60]],SPURWOOD=[[79.4,-31],[88,-34.5],[99,-34],[110,-29],[115,-18],[113,-4],[107,9],[93,15],[79.4,15]]
// laid open again in the 1990s: the stair beside the sprayed slope and the clearing with graves above it (vegetation.js keeps the trees off the same places)
const CLIMB=[[9.2,50.4],[11.2,50.4],[11.8,60.4],[9.8,60.4]] // the concrete stair behind the Central Block
const REOPENED=[SPRAYED,[[108.9,-22],[111.2,-21.9],[118.6,-23.1],[118.9,-20.8],[111.6,-19.3],[111.6,-15],[108.4,-11.2],[102.9,-9.2],[102.3,-11.3],[107,-13],[109,-15.8]],[[100.6,-10.8],[104,-9.6],[101.8,-5.6],[100.5,-1.4],[99.6,2],[98.6,4.2],[95.2,3.6],[96.2,1],[96.9,-2],[97.6,-4.6],[99,-7.4]],[[84,6],[97,3],[99,8],[98,18],[85,18]]]
function seedlings(H){
 const r=rng(52),flat22=(x,y)=>[TERR22,TERR31].some(q=>inside(q,x,y)||edge(q,x,y)<1),o=[],add=(ring,n,y0,wait,y1,near,big=1)=>{const X=ring.map(p=>p[0]),Y=ring.map(p=>p[1]);for(let i=0,g=0;i<n&&g<n*9;g++){const x=r.range(min(...X),max(...X)),y=r.range(min(...Y),max(...Y));if(!inside(ring,x,y)||r()>near(x,y))continue;const f=r()<(big>4?.34:.55),R=r.range(.13,.30)*(big<4?r()<.2?1.6:1:f?.70:.45+1.05*r())*big;i++
  o.push({x,y,z:H(x,y),R,h:R*(f?.6:1.1),kind:f?2:0,hue:f?r.range(.55,.78):r.range(.1,.45),y0:y0+r()*wait,y1,tau:3,gx:(H(x+1,y)-H(x-1,y))/2,gy:(H(x,y+1)-H(x,y-1))/2,s:r(),house:false})}}
 // the slope behind the wards and the spur beside the temple had closed to a thicket by the 1970s; the panels of 2006 and the sprayed slope took parts of it
 const from=o.length;const free=(x,y)=>!(inside(LOT,x,y)||inside(OLDLOT,x,y)||edge(LOT,x,y)<.5||Object.values(RING).some(q=>inside(q,x,y)||edge(q,x,y)<1.6));add(THICKET,2080,1964,13,1e4,(x,y)=>free(x,y)?1:0,5);add(SPURWOOD,330,1962,16,1e4,(x,y)=>free(x,y)?1:0,5);for(let i=from;i<o.length;i++){const q=o[i];if(q.kind===0)q.h*=r.range(.9,1.6);if(inside(CLIMB,q.x,q.y)||edge(CLIMB,q.x,q.y)<.8||inside(PANELS,q.x,q.y)||inside(CLEARED,q.x,q.y)||edge(PANELS,q.x,q.y)<1||edge(CLEARED,q.x,q.y)<1)q.y1=2005.4;if(REOPENED.some(R=>inside(R,q.x,q.y)||edge(R,q.x,q.y)<1.2))q.y1=1994}
 add(SPRAYED,80,1998,16,1e4,(x,y)=>max(.16,1-abs(y+23-BEND(x))/1.7,1-edge(SPRAYED,x,y)/.9));add(PLASTERED,120,1955.5,8,1970,(x,y)=>max(.3,1-(y-12)/5),1.5);add(PLASTERED,260,1966,12,1e4,()=>1,2.4);add(CLEARED,60,2008,9,1e4,(x,y)=>max(.12,1-edge(CLEARED,x,y)/1.2))
 // stones that the slide of 1925 left on its way; the grass has closed round them since
 const rocks=o.length;add(SCAR,64,1925.6,.1,1e4,(x,y)=>(y<60?1:.4)*(flat22(x,y)?0:1));for(let i=rocks;i<o.length;i++){const q=o[i],b=r();q.kind=4;q.hue=1;q.tau=0;q.R=.12+.42*b*b;q.h=q.R*r.range(.55,.95);if(inside(LOT,q.x,q.y))q.y1=1951.4}
 return o
}
// ---- Boats: small models in a few sizes, moored or under way along the fairway
const FAIRWAY=[[700,-4600],[1050,-3300],[1250,-2400],[1600,-1500],[2150,-850],[2800,-480],[3700,-200],[4800,250],[6200,800]]
function boatModels(){
 const M=(name,fn)=>{const k=new Kit({name});fn(k);return k.solid.geometry()}
 // stations from stern to bow: [x, half beam at the rail, rail height, half beam at the water]
 const hull=(k,s,drop=.5)=>{const w0=-.5,[x,b,z,w]=s[0];k.face([[x,w,w0],[x,-w,w0],[x,-b,z],[x,b,z]])
  for(let i=0;i+1<s.length;i++){const [x,b,z,w]=s[i],[X,B,Z,W]=s[i+1];k.face([[X,W,w0],[x,w,w0],[x,b,z],[X,B,Z]]);k.face([[x,-w,w0],[X,-W,w0],[X,-B,Z],[x,-b,z]]);k.face([[x,-b,z-drop],[X,-B,Z-drop],[X,B,Z-drop],[x,b,z-drop]])}}
 const both=(k,p)=>{k.face(p);k.face(p.slice().reverse())}
 // Fore and aft sail with battens: mast foot x, height, length, lean
 const sail=(k,x,h,l,z0,c)=>{const n=6;for(let i=0;i<n;i++){const a=i/n,b=(i+1)/n,L=t=>-l*(.62+.10*sin(t*3)),F=t=>l*(.30-.12*t),Y=t=>.5*sin(t*2.6);k.mat('cloth',i%2?c:'#8a7350');both(k,[[x+L(a),Y(a)+.3,z0+h*a+a*1.2],[x+F(a),Y(a),z0+h*a],[x+F(b),Y(b),z0+h*b],[x+L(b),Y(b)+.3,z0+h*b+b*1.2]])}k.mat('timber','#5a4632').box(x-.12,-.12,z0-1.6,x+.12,.12,z0+h+1)}
 return {
  junk:M('junk',k=>{k.mat('timber','#59422e');hull(k,[[-9,1.9,3.6,1.3],[-6,2.5,2.7,2.1],[-1,2.8,1.7,2.5],[4,2.4,1.6,1.9],[8,1.2,2.5,.5],[9.4,.7,3,.1]]);k.mat('timber','#6f5a40').box(-8.6,-1.7,2.6,-4,1.7,4.3);sail(k,.6,12.5,7.6,2.4,'#9b8259');sail(k,-5.4,8.5,4.8,4.6,'#927a55');sail(k,6,6.6,3.8,2.4,'#a08a63')}),
  sampan:M('sampan',k=>{k.mat('timber','#6a5038');hull(k,[[-3.6,.7,.95,.5],[-1.5,1,.6,.8],[1.5,1,.6,.8],[3.8,.45,1.05,.15]],.25);k.mat('bamboo','#8c7a58');for(let i=0;i<4;i++){const a=i/4*PI,b=(i+1)/4*PI;k.face([[-2.2,cos(b)*.95,.5+sin(b)*1.15],[-2.2,cos(a)*.95,.5+sin(a)*1.15],[1,cos(a)*.95,.5+sin(a)*1.15],[1,cos(b)*.95,.5+sin(b)*1.15]].reverse())}}),
  ferry:M('ferry',k=>{const g='#2f5343',w='#d8d4c4';k.mat('paint',g);hull(k,[[-17,.6,1.9,.3],[-14,3.1,1.7,2.2],[-8,4.3,1.6,3.8],[8,4.3,1.6,3.8],[14,3.1,1.7,2.2],[17,.6,1.9,.3]],.1);k.mat('paint',g).box(-13,-4,1.5,13,4,2.5);k.mat('glow','#4d4632').box(-12.6,-3.9,2.5,12.6,3.9,3.7);k.mat('paint',w).box(-13.4,-4.2,3.7,13.4,4.2,4.8);k.mat('glow','#5c5238').box(-11.6,-3.8,4.8,11.6,3.8,5.9);k.mat('paint',w).box(-12.8,-4.2,5.9,12.8,4.2,6.2);for(const x of [-9.5,8])k.box(x,-1.2,6.2,x+1.6,1.2,8);k.mat('paint','#d8d4c4').cylinder(0,0,6.2,10.4,.95,.85,8);k.mat('paint','#26282a').cylinder(0,0,10.4,11.3,.9,.9,8)
   for(let x=-12;x<=12;x+=3)for(const y of [-4,4])k.mat('paint',w).box(x-.12,y-.1,2.5,x+.12,y+.1,5.9)}),
  steamer:M('steamer',k=>{k.mat('paint','#1f2124');hull(k,[[-46,1.5,6.6,.6],[-40,5.6,5.8,4.2],[-24,7,5,6.6],[22,7,5,6.6],[38,4.8,6.2,3],[47,.5,7.6,.1]],.9);k.mat('paint','#7d3a2c');for(const s of [-1,1])k.box(-40,s*4.2,-.4,36,s*5,.5);k.mat('paint','#d5d0bf').box(-9,-5.4,4.4,11,5.4,7.4);k.box(-5,-4.6,7.4,9,4.6,9.8);k.box(3,-5.6,9.8,8,5.6,12.2);k.mat('glow','#3c3830').box(3.4,-4.9,10.6,8.06,4.9,11.5);k.mat('paint','#b58a4a').cylinder(-1,0,9.8,17,1.7,1.5,10);k.mat('paint','#1f2124').cylinder(-1,0,17,18.6,1.6,1.6,10);k.mat('timber','#8a6f4d');for(const x of [-27,25]){k.cylinder(x,0,4,23,.4,.22,6);for(const y of [-5,5])k.tube([[x,0,8],[x+(x<0?9:-9),y,15]],.18,4)}k.mat('timber','#6b5a44');for(const x of [-35,-18,16,32])k.box(x-4,-3,4.1,x+4,3,5.3)}),
  launch:M('launch',k=>{k.mat('paint','#d9d6cb');hull(k,[[-6.5,1.6,1.1,1.3],[-2,1.9,1,1.6],[3,1.6,1.25,1.1],[7,.2,1.8,.05]],.3);k.mat('varnish','#6b4a2c').box(-4.5,-1.3,.9,2.6,1.3,2.3);k.mat('paint','#e2dfd3').box(-5,-1.5,2.3,3,1.5,2.45)}),
  yacht:M('yacht',k=>{k.mat('paint','#e6e5df');hull(k,[[-8,2,1.7,1.7],[-3,2.3,1.6,2],[4,1.8,2,1.2],[9.5,.15,2.7,.05]],.2);k.box(-6,-1.7,1.6,3.6,1.7,3.1);k.mat('polished','#23282c').box(-5.6,-1.74,2.1,3.2,1.74,2.75);k.mat('paint','#e6e5df').box(-5.2,-1.6,3.1,1,1.6,3.3);k.box(-2.8,-1.2,3.3,.4,1.2,4.6);k.box(-3.6,-1.4,4.6,.8,1.4,4.75)}),
  barge:M('barge',k=>{k.mat('rust','#4b4038');hull(k,[[-22,6.5,2.6,6],[18,6.5,2.6,6],[23,5.6,3.2,4]],.7);k.mat('paint','#8a8c84').box(-21,-4,2,-13,4,7.5);k.mat('steel','#7a5a2e').box(-11.4,-1.2,2,-9.6,1.2,14);k.tube([[-10,0,13],[13,0,24]],.42,4);k.tube([[-10,0,14],[-16,0,20],[13,0,24]],.12,3);k.mat('ground','#80725a').box(-6,-4.6,2,15,4.6,3.6)}),
  fast:M('fast',k=>{k.mat('paint','#d9dadb');hull(k,[[-15,4,3,3.4],[8,4,3,3],[15,1,3.6,.5]],.1);k.mat('paint','#a5272b').box(-14.6,-4.04,1.6,8,4.04,2.2);k.mat('paint','#dcdddd').box(-13,-3.5,3,9,3.5,5.7);k.mat('polished','#1e2327').box(-12.6,-3.55,3.9,9.1,3.55,5);k.mat('paint','#dcdddd').box(-1,-2.8,5.7,5,2.8,7.7);k.mat('polished','#1e2327').box(-.8,-2.85,6.4,5.1,2.85,7.2)})
 }
}
function boats(engine,group){
 const rand=rng(311),list=[],F=FAIRWAY,len=[0];for(let i=1;i<F.length;i++)len.push(len[i-1]+hypot(F[i][0]-F[i-1][0],F[i][1]-F[i-1][1]));const total=len[len.length-1]
 const lie=(kind,ring,n,from,to)=>{const x=ring.map(p=>p[0]),y=ring.map(p=>p[1]);for(let i=0,g=0;i<n&&g<900;g++){const a=rand.range(min(...x),max(...x)),b=rand.range(min(...y),max(...y));if(!inside(ring,a,b)||list.some(o=>o.lie&&hypot(o.x-a,o.y-b)<17&&o.from<to&&o.to>from))continue;list.push({kind,lie:1,x:a,y:b,turn:.9+rand.range(-.35,.35),from:from+(to-from)*.12*rand(),to:to-(to-from)*.12*rand(),ph:rand()*9});i++}}
 const sail=(kind,n,from,to,v,wide=230)=>{for(let i=0;i<n;i++)list.push({kind,s:(i+rand())/n*total,v:v*(rand()<.5?-1:1)*rand.range(.75,1.2),off:rand.range(-wide,wide),from:from+rand()*3,to:to-rand()*(to-from)*.4,ph:rand()*9})}
 const OLD=[[425,-1270],[610,-1320],[690,-1540],[480,-1760],[345,-1600]],NEW=[[735,-1735],[905,-1325],[950,-1185],[1020,-1250],[1115,-1375],[960,-1690]],ROADS=[[1150,-3000],[1330,-2100],[1750,-1330],[2350,-820],[2350,-640],[1500,-1300],[1050,-2100],[950,-2900]]
 lie('junk',OLD,11,1900,1953);lie('sampan',OLD,16,1900,1953);lie('junk',NEW,8,1953,1992);lie('sampan',NEW,14,1953,2002);lie('launch',NEW,7,1948,2060);lie('yacht',NEW,26,1962,2060);lie('steamer',ROADS,8,1900,1978);lie('barge',ROADS,3,1968,2060)
 sail('junk',14,1900,1962,1.5);sail('junk',4,1955,1995,2.2);sail('sampan',6,1900,1975,.9,300);sail('launch',7,1925,2060,3.6);sail('barge',3,1960,2060,2.2);sail('fast',5,1991,2060,13)
 for(let i=0;i<4;i++)list.push({kind:'ferry',pier:1,ph:i/4,from:1900,to:2060})
 const mat=engine.material({name:'boats'}),models=boatModels(),mesh={};let tris=0
 for(const k in models){const n=list.filter(b=>b.kind===k).length,m=new T.InstancedMesh(models[k],mat.main,n);m.name=k;m.frustumCulled=false;m.count=0;engine.add(m,mat,{cast:false,parent:group});mesh[k]=m;tris+=models[k].index.count/3*n}
 const M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(0,0,0,'YXZ'),P=new T.Vector3(),ONE=new T.Vector3(1,1,1)
 return {tris,update(year,time,wind){
  for(const k in mesh)mesh[k].count=0
  for(const b of list){
   if(year<b.from||year>b.to)continue;let x,y,a
   if(b.lie){x=b.x+sin(time*.021+b.ph)*1.5;y=b.y+cos(time*.017+b.ph)*1.5;a=b.turn+sin(time*.013+b.ph)*.12}
   else if(b.pier){const py=mix(mix(400,165,smooth(1953,1957,year)),15,smooth(2005,2006.9,year)),u=((time/560+b.ph)%1+1)%1,t=u<.5?u*2:2-u*2,k=sat((t-.08)/.84),q=k*k*(3-2*k);x=mix(2885,2610,q);y=mix(-985,py,q);a=atan2(py+985,-275)}
   else{let s=((b.s+b.v*time)%total+total)%total,i=1;while(i<F.length-1&&s>len[i])i++;const t=(s-len[i-1])/(len[i]-len[i-1]),d=atan2(F[i][1]-F[i-1][1],F[i][0]-F[i-1][0]),e=i<F.length-1?atan2(F[i+1][1]-F[i][1],F[i+1][0]-F[i][0]):d,c=d+(e-d)*smooth(.5,1,t)*.5;x=mix(F[i-1][0],F[i][0],t)-sin(d)*b.off;y=mix(F[i-1][1],F[i][1],t)+cos(d)*b.off;a=b.v<0?c+PI:c}
   const r=.012+.05*wind*wind,m=mesh[b.kind];E.set(sin(time*.9+b.ph)*r,a,sin(time*.7+b.ph*2)*r*.5);Q.setFromEuler(E);P.set(x,SEA+sin(time*.8+b.ph)*.12*wind,-y);m.setMatrixAt(m.count++,M.compose(P,Q,ONE))
  }
  for(const k in mesh){mesh[k].visible=mesh[k].count>0;mesh[k].instanceMatrix.needsUpdate=true}
 }}
}
// ---- Put together
function seaMesh(){
 const R=[560,760,1000,1350,1800,2500,3600,5200,7600,11000,15900],n=56,p=[],ix=[];for(const r of R)for(let i=0;i<n;i++){const a=i/n*2*PI;p.push(cos(a)*r,SEA,sin(a)*r)}
 for(let k=0;k<R.length-1;k++)for(let i=0;i<n;i++){const j=(i+1)%n,a=k*n+i,b=k*n+j,c=a+n,d=b+n;ix.push(a,b,c,b,d,c)}
 const g=new T.BufferGeometry(),q=new Float32Array(p);g.setAttribute('position',new T.BufferAttribute(q,3));const N=new Int8Array(q.length/3*4);for(let i=1;i<N.length;i+=4)N[i]=127;g.setAttribute('normal',new T.BufferAttribute(N,4,true));g.setIndex(ix);return g
}
// Ground level for splash dirt and puddles on everybody's walls: 2 m steps over 1.6 km. Inside the lot it follows the building stages, and so
// does the strip in front of it, which was garden until 1952 and street since.
function heightMap(ctx){
 const {engine,site,height}=ctx,n=801,a=new Float32Array(n*n);for(let j=1,k;j<n-1;j++){k=j*n+1;for(let i=1;i<n-1;i++,k++)a[k]=height(i*2-800,800-j*2)}
 for(let i=0;i<n;i++)a[i]=a[(n-1)*n+i]=a[i*n]=a[i*n+n-1]=-60 // beyond the map nothing counts as close to the ground
 const lot=[];for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=i*2-800,y=800-j*2;if(abs(x)<90&&abs(y)<60&&(inside(LOT,x,y)||inside(OLDLOT,x,y)))lot.push([j*n+i,x,y])}
 const float=engine.r.extensions.has('OES_texture_float_linear'),half=float?null:new Uint16Array(n*n),t=new T.DataTexture(half||a,n,n,T.RedFormat,half?T.HalfFloatType:T.FloatType);t.minFilter=t.magFilter=T.LinearFilter;t.unpackAlignment=1
 engine.setHeight(t,-801,-801,1602);let was=-1
 return p=>{const k=stageAt(p);if(k===was)return;was=k;const now=lotAt(p);for(const [i,x,y] of lot)a[i]=inside(now,x,y)?site.ground(x,y,p):height(x,y);if(half)for(let i=0;i<a.length;i++)half[i]=T.DataUtils.toHalfFloat(a[i]);t.needsUpdate=true}
}
// Triangles laid over the ground in its own material: lids and the earth behind walls
function patches(quads,down=0){
 const n=quads.length,P=new Float32Array(n*12),N=new Int8Array(n*16),O=new Uint8Array(n*16),I=[]
 quads.forEach((q,k)=>{const [a,b,,d]=q,u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[d[0]-a[0],d[1]-a[1],d[2]-a[2]],m=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=127/(hypot(...m)||1)
  q.forEach((p,i)=>{P.set([p[0],p[2]-down,-p[1]],(k*4+i)*3);N.set([m[0]*l,m[2]*l,-m[1]*l],(k*4+i)*4);if(q.kind)O.set(q.kind,(k*4+i)*4);else O[(k*4+i)*4]=255});I.push(k*4,k*4+1,k*4+2,k*4,k*4+2,k*4+3)})
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(N,4,true));g.setAttribute('uv',new T.BufferAttribute(O,4,true));g.setIndex(I);g.computeBoundingSphere();return g
}
// The hem of turf over the line of the lot: squares of half a mesh of the height grid, which follow its every crease, a hand above the ground of the estate.
// Behind the old house it goes down as far as the track of the landslide does.
function hemMeshes({height}){
 const c=1,L=SLIDE.slice(3,8).map(q=>[q[1],q[0]]).reverse(),P=[],N=[],O=[],I=[[],[],[],[],[]],at=new Map(),flat=(R,x,y,d)=>inside(R,x,y)||edge(R,x,y)<d
 const put=(i,j)=>{const key=i*4096+j;let n=at.get(key);if(n===undefined){const x=i*c,y=j*c,d=hem(x,y),u=(height(x+.6,y)-height(x-.6,y))/1.2,v=(height(x,y+.6)-height(x,y-.6))/1.2,l=127/hypot(u,v,1);at.set(key,n=P.length/3)
  P.push(x,height(x,y)+mix(-.06,.12,smooth(-.9,.3,d))-.04*smooth(3.5,6.5,d),-y);N.push(-u*l,l,v*l,0);O.push(0,round((.1+.36*sat(d/HEM))*255),0,0)}return n}
 for(let j=-48;j<49;j++)for(let i=-71;i<83;i++){const x=(i+.5)*c,y=(j+.5)*c,d=hem(x,y),k=PIECE(x,y);if(d<-.8||x<-42&&y<2||k>1&&(flat(TERR22,x,y,.8)||flat(TERR31,x,y,.8))||k===3&&flat(MODERN,x,y,1)||d>HEM+.4&&!(y>4&&y<30&&abs(x-table(L,y))<6.8))continue
  const a=put(i,j),b=put(i+1,j),e=put(i+1,j+1);I[k].push(a,b,e,a,e,put(i,j+1))}
 // All five over the same corners: the engine then draws them with one call (engine/patches.js)
 const A={position:new T.BufferAttribute(new Float32Array(P),3),normal:new T.BufferAttribute(new Int8Array(N),4,true),uv:new T.BufferAttribute(new Uint8Array(O),4,true)}
 return I.map(q=>{const g=new T.BufferGeometry();for(const k in A)g.setAttribute(k,A[k]);g.setIndex(q);g.computeBoundingSphere();return g})
}
// Far street lamps against today's: a few dim gas lamps first, full strength from the 1980s
const lampShare=y=>table([[1922,.04],[1932,.10],[1956,.25],[1985,1]],y)
export async function build(ctx){
 const t0=performance.now(),{engine,city,ground,detail=1}=ctx,tier=engine.tier,times={},lap=k=>{times[k]=round(performance.now()-t0)}
 spur(ground);const roads=roadField(ground),H=surfaceLevel(ctx,roads),h=lattice(H);lap('lattice');await breathe()
 // The hospital's lot is a hole in the ground: the estate draws what lies inside. The hole has the size of the old garden, which reached
 // farther into the street; since 1952 the paving covers that strip.
 const holes=ears(OLDLOT),small=(r,x,y)=>r<110&&edge(OLDLOT,x,y)<4?2.9:x>610&&x<970&&y>-420&&y<-150?10:LEG(r)
 const on=refine(h,tolerance(detail),small);lap('refine');await breathe()
 const mesh=landMesh(h,on,H,holes);skirt(mesh,OLDLOT,2.4);const land=finish(mesh,treeHeights(ctx));lap('mesh');await breathe()
 // what grows below the trees, and where
 const tex=tier.tex>=1024?1024:512,flat=[...Object.values(blocks.blocks).map(b=>b[4]),...city.buildings.filter(b=>abs(b.ring[0]-20)<360&&abs(b.ring[1]-100)<360).map(b=>flatRing(b.ring)),...Object.values(RING)].filter(Boolean),strip=(L,w)=>{const a=L[0],b=L.at(-1),l=hypot(b[0]-a[0],b[1]-a[1])||1,x=(b[0]-a[0])/l*w,y=(b[1]-a[1])/l*w;return [[a[0]-x+y,a[1]-y-x],[b[0]+x+y,b[1]+y-x],[b[0]+x-y,b[1]+y+x],[a[0]-x-y,a[1]-y+x]]}
 let beds;await breathe();const grown=grow({city,ground,roads,rings:flat,inside,edge,size:tex,detail,planted:H=>[...(beds=gardens(H)).plants,...seedlings(H)],kept:(x,y)=>abs(x)<90&&abs(y)<60&&(inside(LOT,x,y)||inside(OLDLOT,x,y)||edge(LOT,x,y)<(x>78&&y>-44&&y<9?.3:1.5)),
  out:[[1945,1967,PLOTS],[2005,9999,PANELS],[2005,9999,CLEARED],[1994,9999,SPRAYED],[1953.5,1971,PLASTERED],[1925.45,1931,SCAR],...FLIGHTS.map(l=>[2009,9999,strip(l,1.9)]),...TRACK.slice(1).map((q,i)=>[2009,9999,strip([TRACK[i],q],1.4)])]});lap('growth')
 const maps=bake(ctx,tex,grown.map);lap('bake');await breathe()
 // ---- materials
 const u={tMap:U(maps.maps),tTile:U(maps.tiles),tRise:U(maps.rise),uCover:U(new T.Vector4(0,0,0,1)),uShore:U(new T.Vector4(0,0,0,1)),uEra:U(new T.Vector4()),uChunam:U(new T.Vector2()),uYears:U(new T.Vector3()),uHill:U(new T.Vector4()),uLampCol:U(new T.Vector3(1,.7,.4)),uTree:U(new T.Vector4(0,0,0,1)),uTex:U(maps.size),uLow:U(new T.Vector4()),
  tSky:U(engine.atmo.skyRT.texture),tDome:U(engine.clouds.domeRT.texture),uNightSky:engine.probe.night}
 const fine=tier.taps>5,landMat=engine.material({name:'land',tinted:false,uniforms:u,vertex:LAND_V,surface:LAND}),seaMat=engine.material({name:'sea',tinted:false,uniforms:u,surface:SEA_F})
 const crownMat=engine.material({name:'crowns',tinted:false,uniforms:u,vertex:CROWN_V,surface:CROWN,defines:{STEPS_N:fine?18:13,STEPS_M:fine?12:9,STEPS_F:fine?7:5,REFINE:fine?3:2,SHADE:fine?4:3}})
 // ---- meshes: one set of vertices, one index per tile
 const at=(a,s,n)=>new T.BufferAttribute(a,s,n),flag=(n,f)=>{const o=new Uint8Array(n*4);for(let i=0;i<n;i++)f(o,i*4,i);return at(o,4,true)},group=new T.Group();group.name='land';engine.scene.add(group)
 const A={position:at(land.P,3),normal:at(land.N,4,true),aTree:at(land.trees,4,true),uv:flag(land.n,(o,k,i)=>{o[k]=land.N[i*4+3]?255:0})}
 const part=(I,mat,name,order,lift=0)=>{
  const g=new T.BufferGeometry();for(const k in A)g.setAttribute(k,A[k]);g.setIndex(at(I,1));const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const i of I)for(let k=0;k<3;k++){const v=land.P[i*3+k];if(v<lo[k])lo[k]=v;if(v>hi[k])hi[k]=v}
  g.boundingSphere=new T.Sphere(new T.Vector3((lo[0]+hi[0])/2,(lo[1]+hi[1])/2+lift/2,(lo[2]+hi[2])/2),hypot(hi[0]-lo[0],hi[1]-lo[1]+lift,hi[2]-lo[2])/2+lift)
  const m=new T.Mesh(g,mat.main);m.name=name;m.renderOrder=order;engine.add(m,mat,{cast:false,parent:group});return m}
 let tris=0
 for(let k=0;k<TILES;k++){await breathe();
  const I=land.I.subarray(land.runs[k]*3,land.runs[k+1]*3);if(!I.length)continue;part(I,landMat,'land '+k,3,50);tris+=I.length/3
  const w=[];for(let t=0;t<I.length;t+=3){let tall=0,near=1e9,out=0;for(let e=0;e<3;e++){const i=I[t+e];tall=max(tall,land.trees[i*4],land.trees[i*4+1],land.trees[i*4+2],land.trees[i*4+3]);const d=hypot(land.P[i*3]-WOOD[0],land.P[i*3+2]+WOOD[1]);near=min(near,d);out=max(out,d)}if(tall&&near<SHELL&&out>248)w.push(I[t],I[t+1],I[t+2])}
  if(w.length){part(new Uint32Array(w),crownMat,'crowns '+k,2,26);tris+=w.length/3}
 }
 const sea=new T.Mesh(seaMesh(),seaMat.main);sea.name='sea';sea.renderOrder=4;sea.frustumCulled=false;engine.add(sea,seaMat,{cast:false,parent:group});tris+=sea.geometry.index.count/3
 lap('parts');await breathe()
 // ---- a coarse twin a little below the ground: it throws the hills' shadows and stands in for the land in mirrors.
 // It must nowhere come above the ground, or dark patches lie on the grass that nothing explains
 const drop=(x,y)=>{const r=hypot(x,y);return r<360?1.25:r<1700?1.25+(r-360)*.0034:5.8},far=(i,j)=>h(i,j)-drop((i-HALFN)*2,(j-HALFN)*2)
 const rough=finish(landMesh(far,refine(h,r=>r<360?.9:r<1700?.9+(r-360)*.0042:6.5+(r-1700)*.004,r=>r<360?32:r<1500?128:1e9),H,holes,4600)),cg=new T.BufferGeometry()
 await breathe();cg.setAttribute('position',at(rough.P,3));cg.setAttribute('normal',at(rough.N,4,true));cg.setAttribute('uv',flag(rough.n,(o,k)=>{o[k+1]=255}));cg.setIndex(at(rough.I,1));cg.computeBoundingSphere()
 // Hills behind the shadow camera are flattened onto its near plane, or they would throw no shadow at sunrise and sunset
 const caster=engine.material({name:'land-shadow',tinted:false,surface:'void surface(inout Surf s){}',vmain:'float zv=(viewMatrix*w).z;if(zv>-1.)w.xyz-=vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z)*(zv+1.);'})
 const shade=new T.Mesh(cg,caster.main);shade.name='land shadow';shade.frustumCulled=false;engine.add(shade,caster,{parent:group});shade.visible=false;shade.userData.proxyOnly=true
 const mirror=new T.Mesh(cg,landMat.main);mirror.name='land in mirrors';engine.add(mirror,landMat,{cast:false,probe:true,parent:group});mirror.layers.set(1)
 const sea2=new T.Mesh(sea.geometry,seaMat.main);sea2.name='sea in mirrors';engine.add(sea2,seaMat,{cast:false,probe:true,parent:group});sea2.layers.set(1);times.coarse=rough.I.length/3;lap('caster');await breathe()
 // ---- walls
 const near=[...Object.values(blocks.blocks).map(b=>b[4]),...city.buildings.map(b=>b.ring)].filter(r=>r&&hypot(r[0][0],r[0][1])<330).map(r=>({r,x0:min(...r.map(p=>p[0])),x1:max(...r.map(p=>p[0])),y0:min(...r.map(p=>p[1])),y1:max(...r.map(p=>p[1]))}))
 const runs=wallRuns(ctx,(x,y)=>near.some(b=>x>b.x0&&x<b.x1&&y>b.y0&&y<b.y1&&inside(b.r,x,y))),W=walls(ctx,runs),built=[];for(const k in W.kits){const b=W.kits[k].build(engine,{assembled:false,probe:false,parent:group}),late=k==='late';tris+=b.tris;built.push([b.group,late?1977:k.startsWith('new upper')?1964:k.startsWith('new')?1950:0,k.endsWith('until')?1977:3000])}
 if(W.strips.length){const m=new T.Mesh(patches(W.strips),landMat.main);engine.add(m,landMat,{cast:false,parent:group});tris+=W.strips.length*2}
 const seam=hemMeshes(ctx).map(g=>{const m=new T.Mesh(g,landMat.main);m.name='turf over the lot line';engine.add(m,landMat,{cast:false,parent:group});tris+=g.index.count/3;return m})
 await breathe();const [works,graves,channels,rim,zigzag]=slopeWorks(ctx).map((k,i)=>k.build(engine,{probe:false,assembled:i!==1,parent:group}));tris+=works.tris+graves.tris+channels.tris+rim.tris+zigzag.tris
 lap('walls');await breathe()
 const garden=beds.kit.build(engine,{probe:false,cast:false,parent:group}),steps=new T.Mesh(patches(beds.quads),landMat.main),lowly=new Low(ctx,grown,u,group);steps.name='garden terraces';engine.add(steps,landMat,{cast:false,parent:group});tris+=garden.tris+beds.quads.length*2;lap('low growth')
 const fleet=boats(engine,group),level=heightMap(ctx);tris+=fleet.tris;lap('boats');await breathe()
 // The landslide follows the phase; the film may take it over until the phase moves on (as in the part that builds the mud itself)
 const FLOW=SLIDE.slice(1).reduce((n,q,i)=>n+hypot(q[0]-SLIDE[i][0],q[1]-SLIDE[i][1]),9);let slip=null,was=NaN
 function update(s){
  if(s.p!==was){was=s.p;slip=null}
  const p=s.p,y=calendar(p);share(y,COVER,u.uCover.value);shoreShare(y,u.uShore.value);u.uTree.value.copy(u.uCover.value)
  u.uEra.value.set(1-smooth(1926,1938,y),smooth(1966,1984,y),1-smooth(1925,1929,y),p<.655?0:1-Math.pow(sat((y-1925.46)/7.9),.62));u.uYears.value.set(smooth(1945,1947,y)*(1-smooth(1964,1967,y)),SLIDE[0][1]+1-(slip??smooth(.655,.675,p))*FLOW,smooth(2005.6,2006.6,y))
  u.uHill.value.set(y<1965?mix(45,20,smooth(1924,1937,y)):0,mix(.20,.46,smooth(1922,1936,y)),60*smooth(1965,1972,y),(s.state?.lamps??s.night)*lampShare(y))
  u.uChunam.value.set(smooth(1953.6,1954.8,y)*(1-smooth(1964,1971,y)),table(MOSS,y))
  const w=smooth(2012,2021,y);u.uLampCol.value.set(1,mix(.62,.86,w),mix(.28,.66,w)).multiplyScalar(1.1)
  for(const [g,a,b] of built)g.visible=y>=a&&y<b
  seam.forEach((m,i)=>{m.visible=WILD[i](p)})
  works.set(sat((y-1995)/2.4),{spread:.3,lift:1.5});channels.set(sat((y-2005.4)/1.4),{spread:.3,lift:1.5});rim.set(sat((y-1953.6)/1.1),{spread:.3,lift:1.5});zigzag.set(sat((y-2009)/1),{spread:.3,lift:1.5});{const g=y<1955?sat((y-1945.2)/1.6):1-sat((y-1964.2)/1.8);garden.set(g,{spread:.4,lift:1});steps.visible=g>0;if(steps.position.y!==1.5*(g-1)){steps.position.y=1.5*(g-1);steps.updateMatrixWorld()}} // the terraces come up out of the slope and sink back into it
  const v=(y-1922)/28;u.uLow.value.set(v*254/255,1-smooth(1951,1966,y),1-.45*smooth(1962,1986,y),1-.85*smooth(1952,1968,y));lowly.update(s,y)
  fleet.update(y,s.time||0,s.state?.wind??.35);level(p)
 }
 update({p:8,night:0,time:0});lap('done')
 return {name:'terrain',tris,update,slide(k){slip=sat(k);u.uYears.value.y=SLIDE[0][1]+1-slip*FLOW},lights:[],times,group,walls:runs.length,low:lowly}
}
