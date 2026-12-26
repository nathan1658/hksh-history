// A small modelling kit. Buildings are written as code in site coordinates (metres; x along the street, y uphill,
// z up), so every sill, louvre and moulding can be checked against a photograph and arrives as its own piece.
//
// Façade frames: standing outside and looking at a wall, x runs right, z up and y goes INTO the building.
// The street front already faces that way (outside is -y), so it needs no rotation.
import {T,sin,cos,PI,min,max,abs,hypot,rng} from './util.js'
import {MAT} from './surface.js'
import {GL,GLASS,glassMaterial} from './facade.js'
const lin=v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)
const cache=new Map()
// What fifteen rainy seasons do to a coat of paint is most of what they ever do; a second coat never hides everything.
const worn=(years,now)=>{if(!years||now===undefined)return .8;let last=years[0];for(const y of years)if(y<=now)last=y;const f=n=>1-Math.exp(-max(0,n)/15);return min(1,.06+.86*f(now-last)+.16*f(now-years[0]))}
// Colours are given as sRGB hex and stored as the square root of linear light, which keeps 8 bits smooth in the darks.
export function tone(c){
 if(Array.isArray(c))return c
 let v=cache.get(c);if(!v){const n=parseInt(c.slice(1),16);v=[n>>16&255,n>>8&255,n&255].map(k=>Math.round(Math.sqrt(lin(k/255))*255));cache.set(c,v)}return v
}
// Wood: the grain of a member runs along its longer side, and none shows a gap between two boards of the timber texture (12 across, 125 mm each, JOINT: where one ends).
// A member longer than such a board stretches it up to three times; from four metres on one sees where the next begins.
const JOINT=[.195,1.063,.598,1.378,.403,.9,.073,1.198,.508,.793,1.453,.328]
export const WOOD=new Set([MAT.paint,MAT.varnish,MAT.timber,MAT.bamboo])
export function grain(p,ox=0,oy=0){
 const n=p.length,sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];let g=[1,0,0],l=0
 for(let i=0;i<n;i++){const d=sub(p[(i+1)%n],p[i]),q=hypot(...d);if(q>l+.002){l=q;g=d.map(v=>v/q)}}
 const c=cross(cross(sub(p[1],p[0]),sub(p[n-1],p[0])),g),e=hypot(...c)||1,on=(a,d,k)=>(a[0]*d[0]+a[1]*d[1]+a[2]*d[2])/k,S=p.map(a=>on(a,c,e)),L=p.map(a=>on(a,g,1)),s0=min(...S),l0=min(...L),W=max(...S)-s0,H=max(...L)-l0
 const h=abs(sin((p[0][0]+ox)*12.9898+(p[0][1]+oy)*37.719+p[0][2]*78.233)*43758.5453)%1,b=Math.floor(h*12),sw=min(1,.108/(W||1)),sl=min(1,max(1/3,1.4/(H||1))),du=.125*b+.008+(.108-W*sw)*(h*12%1),dv=JOINT[b]+.04+max(0,1.42-H*sl)*(h*97%1)
 return p.map((_,i)=>[du+(S[i]-s0)*sw,dv+(L[i]-l0)*sl])
}
class Batch{
 constructor(glass){this.glass=glass;this.n=0;this.i=0;this.cap=4096;this.icap=6144
  this.pos=new Float32Array(this.cap*3);this.nor=new Int8Array(this.cap*4);this.uv=new Float32Array(this.cap*2);this.tint=new Uint8Array(this.cap*4);this.piece=new Float32Array(this.cap*4);this.seed=glass?new Float32Array(this.cap):null;this.idx=new Uint32Array(this.icap)}
 grow(v,i){
  if(this.n+v>this.cap){while(this.n+v>this.cap)this.cap*=2;for(const [k,s] of [['pos',3],['nor',4],['uv',2],['tint',4],['piece',4],['seed',1]])if(this[k]){const a=new this[k].constructor(this.cap*s);a.set(this[k]);this[k]=a}}
  if(this.i+i>this.icap){while(this.i+i>this.icap)this.icap*=2;const a=new Uint32Array(this.icap);a.set(this.idx);this.idx=a}
 }
 geometry(){
  const g=new T.BufferGeometry(),n=this.n,at=(k,a,s,norm)=>g.setAttribute(k,new T.BufferAttribute(a.slice(0,n*s),s,norm))
  at('position',this.pos,3);at('normal',this.nor,4,true);at('uv',this.uv,2);at('aTint',this.tint,4,true);at('aPiece',this.piece,4);if(this.seed)at('aSeed',this.seed,1)
  g.setIndex(new T.BufferAttribute(n<65536?new Uint16Array(this.idx.subarray(0,this.i)):this.idx.slice(0,this.i),1));g.computeBoundingSphere()
  this.pos=this.nor=this.uv=this.tint=this.piece=this.seed=this.idx=null;return g // the lists it was written in are three times what is left of it now
 }
}
// uv of one face of a louvre's slat, from its lower to its upper edge, counted in slats from the foot of the louvre. The surface shader draws the shadow line
// under the next slat with it and evens it out with distance. storm: a slat with an upright lip over its lowest quarter; deep: hung close, more of it in the shade
export const slats=(kind,a,b)=>{const u=16384*{plain:1,storm:2,deep:3}[kind];return [[u,a],[u,a],[u,b],[u,b]]}
export const STYLE={grow:0,drop:1,slide:2,pop:3,show:4}
export class Kit{
 // painted: the years in which the outside was finished or painted again. From each of them on the weather leaves its marks anew.
 constructor({name='building',seed=1,detail=1,birth=null,style='drop',plain=false,painted=null}={}){
  Object.assign(this,{name,detail,style,plain,painted});this.solid=new Batch();this.fineB=new Batch();this.glassB=new Batch(true);this.signB=new Batch();this.all=[this.solid,this.fineB,this.glassB,this.signB];this.rand=rng(seed)
  this.m=[1,0,0,1,0,0,0];this.stack=[];this.mt=MAT.stucco;this.tn=[200,200,200];this.cur=null;this.isFine=false;this.soil=null;this.auto=birth||(()=>0);this.lights=[]
 }
 // ---- placement
 frame(x,y,z,deg,fn){
  const o=this.m,a=deg*PI/180,c=cos(a),s=sin(a),[ux,uy,vx,vy,ox,oy,oz]=o
  this.m=[ux*c+vx*s,uy*c+vy*s,-ux*s+vx*c,-uy*s+vy*c,ox+ux*x+vx*y,oy+uy*x+vy*y,oz+z];fn(this);this.m=o;return this
 }
 // Frame of the wall running a to b, left to right as seen from outside (counter-clockwise footprints give this order).
 side(ax,ay,bx,by,z,fn){return this.frame(ax,ay,z,Math.atan2(by-ay,bx-ax)*180/PI,()=>fn(hypot(bx-ax,by-ay),this))}
 at(x,y,z){const m=this.m;return [m[4]+m[0]*x+m[2]*y,m[5]+m[1]*x+m[3]*y,m[6]+z]}
 mat(name,colour){if(name){if(!(name in MAT))throw Error('No material '+name);this.mt=MAT[name]}if(colour)this.tn=tone(colour);return this}
 // Rain carries dirt down from ledges: every upright face drawn by fn is soiled at its upper edge (0-1) and, less, at its foot.
 // For copings, slab edges, parapets and whatever hangs under them; walls made with wall() do this below their windows by themselves.
 stained(top,fn,foot=0){const o=this.soil;this.soil=[top,foot];fn(this);this.soil=o;return this}
 // Run fn with a different material, then restore.
 use(name,colour,fn){const a=this.mt,b=this.tn;this.mat(name,colour);fn(this);this.mt=a;this.tn=b;return this}
 // Small trim that does not need to cast shadows; skipped on light-weight devices when level is above the detail setting.
 // A plain kit keeps it with the rest: for small moving things one draw call counts for more than a few shadow triangles.
 fine(fn,level=0){if(level>this.detail)return this;const o=this.isFine;this.isFine=!this.plain;fn(this);this.isFine=o;return this}
 // Everything drawn inside fn moves as one piece. pivot is local [x,y,z]; birth 0-1 is its turn in the sequence.
 piece({birth,style=this.style,pivot},fn){
  const old=this.cur;if(old&&!pivot&&birth===undefined){fn(this);return this}
  const marks=this.all.map(b=>b.n);this.cur={w:0};fn(this)
  let lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];const bs=this.all
  bs.forEach((b,i)=>{for(let k=marks[i];k<b.n;k++)for(let a=0;a<3;a++){const v=b.pos[k*3+a];if(v<lo[a])lo[a]=v;if(v>hi[a])hi[a]=v}})
  let pv;if(pivot){const q=this.at(...pivot);pv=[q[0],q[2],-q[1]]}else pv=[(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2]
  const b=birth??this.auto(pv[0],-pv[2],(lo[1]+hi[1])/2),w=STYLE[style]*2+min(.999,max(0,b))
  bs.forEach((q,i)=>{for(let k=marks[i];k<q.n;k++){q.piece[k*4]=pv[0];q.piece[k*4+1]=pv[1];q.piece[k*4+2]=pv[2];q.piece[k*4+3]=w}})
  this.cur=old;return this
 }
 one(fn){return this.cur?(fn(),this):this.piece({},fn)}
 // ---- raw faces. Points are local, counter-clockwise from the outside. uv defaults to metres on the wall.
 face(pts,{uv,batch,normals,tint,mat,seed=0,soil}={}){
  const b=batch||(this.isFine?this.fineB:this.solid),n=pts.length,m=this.m;b.grow(n,(n-2)*3)
  // Which way it looks follows from all its corners: at one that is notched inwards the two edges alone would say the opposite.
  const p=pts,o=p[0];let nx=0,ny=0,nz=0,ax=p[1][0]-o[0],ay=p[1][1]-o[1],az=p[1][2]-o[2]
  for(let i=2;i<n;i++){const q=p[i],bx=q[0]-o[0],by=q[1]-o[1],bz=q[2]-o[2];nx+=ay*bz-az*by;ny+=az*bx-ax*bz;nz+=ax*by-ay*bx;ax=bx;ay=by;az=bz}
  const {pos,nor,uv:at,tint:paint,seed:seeds,idx}=b,len=hypot(nx,ny,nz)||1;nx/=len;ny/=len;nz/=len;const X=abs(nx),Y=abs(ny),Z=abs(nz),s=b.n,t=tint?tone(tint):this.tn,id=mat??this.mt,wet=batch||Z>.6?null:soil||this.soil&&this.runs(p)
  for(let i=0;i<n;i++){
   const q=p[i],x=q[0],y=q[1],z=q[2],k=s+i;let a=nx,c=ny,d=nz;if(normals){const v=normals[i];a=v[0];c=v[1];d=v[2]}
   pos[k*3]=m[4]+m[0]*x+m[2]*y;pos[k*3+1]=m[6]+z;pos[k*3+2]=-(m[5]+m[1]*x+m[3]*y)
   nor[k*4]=Math.round((m[0]*a+m[2]*c)*127);nor[k*4+1]=Math.round(d*127);nor[k*4+2]=Math.round(-(m[1]*a+m[3]*c)*127)
   if(uv){at[k*2]=uv[i][0];at[k*2+1]=uv[i][1]}else if(Z>=X&&Z>=Y){at[k*2]=x;at[k*2+1]=y}else if(Y>=X){at[k*2]=ny<0?x:-x;at[k*2+1]=z}else{at[k*2]=nx>0?y:-y;at[k*2+1]=z}
   paint[k*4]=t[0];paint[k*4+1]=t[1];paint[k*4+2]=t[2];paint[k*4+3]=wet?id+64*Math.round(3*min(1,wet[i])):id;if(seeds)seeds[k]=Math.round(seed*4096)/4096 // rounded as in the shader, so that a room is the same from pixel to pixel
  }
  for(let i=1;i<n-1;i++){idx[b.i++]=s;idx[b.i++]=s+i;idx[b.i++]=s+i+1}
  b.n+=n;return this
 }
 runs(p){let a=1e9,b=-1e9;for(const q of p){if(q[2]<a)a=q[2];if(q[2]>b)b=q[2]}const [t,f]=this.soil;return b-a<.02?null:p.map(q=>f+(t-f)*(q[2]-a)/(b-a))}
 // ---- solids. skip: letters of faces to leave out: f front(-y) k back(+y) l left(-x) r right(+x) t top b bottom
 box(x0,y0,z0,x1,y1,z1,skip='b'){
  if(x1<x0)[x0,x1]=[x1,x0];if(y1<y0)[y0,y1]=[y1,y0];if(z1<z0)[z0,z1]=[z1,z0];const h=c=>!skip.includes(c),a=x1-x0,b=y1-y0,c=z1-z0
  const put=WOOD.has(this.mt)&&a+b+c-max(a,b,c)-min(a,b,c)<.3?p=>this.face(p,{uv:grain(p,this.m[4],this.m[5])}):p=>this.face(p) // slats, posts, rails and planks; anything wider is a wall of boards
  return this.one(()=>{
   if(h('f'))put([[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]]);if(h('k'))put([[x1,y1,z0],[x0,y1,z0],[x0,y1,z1],[x1,y1,z1]])
   if(h('l'))put([[x0,y1,z0],[x0,y0,z0],[x0,y0,z1],[x0,y1,z1]]);if(h('r'))put([[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[x1,y0,z1]])
   if(h('t'))put([[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]]);if(h('b'))put([[x0,y1,z0],[x1,y1,z0],[x1,y0,z0],[x0,y0,z0]])})
 }
 // Extruded footprint, counter-clockwise ring of [x,y]. top/bottom: material for caps, false for none.
 prism(ring,z0,z1,{top=true,bottom=false,sides=true,smooth=false}={}){
  const n=ring.length;return this.one(()=>{
   if(sides){let u=0;const nr=smooth?ring.map((p,i)=>{const a=ring[(i+n-1)%n],b=ring[(i+1)%n],x=b[1]-a[1],y=-(b[0]-a[0]),l=hypot(x,y)||1;return [x/l,y/l,0]}):null
    for(let i=0;i<n;i++){const a=ring[i],b=ring[(i+1)%n],L=hypot(b[0]-a[0],b[1]-a[1]);if(L<1e-4)continue;const j=(i+1)%n
     this.face([[a[0],a[1],z0],[b[0],b[1],z0],[b[0],b[1],z1],[a[0],a[1],z1]],{uv:[[u,z0],[u+L,z0],[u+L,z1],[u,z1]],normals:nr&&[nr[i],nr[j],nr[j],nr[i]]});u+=L}}
   const cap=(z,up,m)=>{const q=ring.map(p=>new T.Vector2(p[0],p[1])),old=this.mt;if(typeof m==='string')this.mt=MAT[m];for(const t of T.ShapeUtils.triangulateShape(q,[])){const v=t.map(i=>[ring[i][0],ring[i][1],z]);const [a,b,c]=v,cr=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);this.face((cr>0)===up?v:[a,c,b])}this.mt=old}
   if(top)cap(z1,true,top);if(bottom)cap(z0,false,bottom)})
 }
 // Moulding: profile points [out,up] drawn from bottom to top, swept along a plan path with mitred corners.
 // out is measured outwards (to the right of the path direction). Use for cornices, parapets, kerbs, copings, gutters.
 sweep(profile,path,z=0,{closed=false,ends=true}={}){
  const n=path.length,off=path.map((p,i)=>{
   const a=closed||i>0?path[(i+n-1)%n]:null,b=closed||i<n-1?path[(i+1)%n]:null;let d0=a&&[p[0]-a[0],p[1]-a[1]],d1=b&&[b[0]-p[0],b[1]-p[1]];const nm=d=>{const l=hypot(...d)||1;return [d[1]/l,-d[0]/l]}
   const u=nm(d0||d1),v=nm(d1||d0);let x=u[0]+v[0],y=u[1]+v[1];const l=hypot(x,y)||1;x/=l;y/=l;const k=1/max(.3,x*u[0]+y*u[1]);return [x*k,y*k]})
  const P=(i,[o,h])=>[path[i][0]+off[i][0]*o,path[i][1]+off[i][1]*o,z+h],q=closed?n:n-1
  return this.one(()=>{
   let u=0;for(let i=0;i<q;i++){const j=(i+1)%n,L=hypot(path[j][0]-path[i][0],path[j][1]-path[i][1]);let v=0;for(let k=0;k<profile.length-1;k++){const a=profile[k],b=profile[k+1],H=hypot(b[0]-a[0],b[1]-a[1]);if(H<1e-5)continue;this.face([P(i,a),P(j,a),P(j,b),P(i,b)],{uv:[[u,v],[u+L,v],[u+L,v+H],[u,v+H]]});v+=H}u+=L}
   if(ends&&!closed&&profile.length>2){const m=profile.length-1,e=profile[m],f=profile.slice(0,m);this.face([e,...f].map(p=>P(0,p)));this.face([e,...f.reverse()].map(p=>P(n-1,p)))}}) // both ends look outwards; drawn from the top at the wall, where a stepped profile can be seen whole
 }
 cylinder(x,y,z0,z1,r0,r1=r0,n=12,{caps=true,arc=[0,360]}={}){
  const a0=arc[0]*PI/180,a1=arc[1]*PI/180;return this.one(()=>{
   const sl=(r0-r1)/(z1-z0||1);for(let i=0;i<n;i++){const a=a0+(a1-a0)*i/n,b=a0+(a1-a0)*(i+1)/n,ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b),N=(c,s)=>{const l=hypot(1,sl);return [c/l,s/l,sl/l]}
    this.face([[x+ca*r0,y+sa*r0,z0],[x+cb*r0,y+sb*r0,z0],[x+cb*r1,y+sb*r1,z1],[x+ca*r1,y+sa*r1,z1]],{uv:[[a*r0,z0],[b*r0,z0],[b*r0,z1],[a*r0,z1]],normals:[N(ca,sa),N(cb,sb),N(cb,sb),N(ca,sa)]})
    if(caps&&r1>0)this.face([[x,y,z1],[x+ca*r1,y+sa*r1,z1],[x+cb*r1,y+sb*r1,z1]])}})
 }
 // Turned shape: profile [radius,height] from bottom to top about a vertical axis.
 lathe(profile,x,y,z=0,n=16){
  return this.one(()=>{for(let k=0;k<profile.length-1;k++){const [r0,h0]=profile[k],[r1,h1]=profile[k+1],l=hypot(h1-h0,r0-r1)||1,nr=(h1-h0)/l,nz=(r0-r1)/l
   for(let i=0;i<n;i++){const a=i/n*2*PI,b=(i+1)/n*2*PI,ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b),q=[[x+ca*r0,y+sa*r0,z+h0],[x+cb*r0,y+sb*r0,z+h0],[x+cb*r1,y+sb*r1,z+h1],[x+ca*r1,y+sa*r1,z+h1]],N=[[ca*nr,sa*nr,nz],[cb*nr,sb*nr,nz],[cb*nr,sb*nr,nz],[ca*nr,sa*nr,nz]]
    if(r0<1e-4)this.face([q[0],q[2],q[3]],{normals:[N[0],N[2],N[3]]});else if(r1<1e-4)this.face([q[0],q[1],q[2]],{normals:[N[0],N[1],N[2]]});else this.face(q,{normals:N})}}})
 }
 // Round bar through a list of points: railings, pipes, cables, bamboo.
 tube(pts,r,n=6,closed=false){
  const V=(a)=>new T.Vector3(...a),P=pts.map(V),m=P.length,F=P.map((p,i)=>{const a=P[closed?(i+m-1)%m:max(0,i-1)],b=P[closed?(i+1)%m:min(m-1,i+1)];return b.clone().sub(a).normalize()})
  let u=abs(F[0].z)<.9?new T.Vector3(0,0,1):new T.Vector3(1,0,0);const R=F.map(f=>{u=u.clone().sub(f.clone().multiplyScalar(u.dot(f))).normalize();return [u,f.clone().cross(u)]})
  const ring=(i,k)=>{const a=k/n*2*PI,[x,y]=R[i],d=x.clone().multiplyScalar(cos(a)).add(y.clone().multiplyScalar(sin(a)));return [P[i].clone().addScaledVector(d,r).toArray(),d.toArray()]}
  return this.one(()=>{let len=0;for(let i=0;i<(closed?m:m-1);i++){const j=(i+1)%m,L=P[i].distanceTo(P[j]);for(let k=0;k<n;k++){const a=ring(i,k),b=ring(i,k+1),c=ring(j,k+1),d=ring(j,k);this.face([a[0],b[0],c[0],d[0]],{uv:[[k*r,len],[k*r+r,len],[k*r+r,len+L],[k*r,len+L]],normals:[a[1],b[1],c[1],d[1]]})}len+=L}})
 }
 // ---- walls
 // A wall from (x0,z0) to (x1,z1) at depth y with real openings [{x,z,w,h,arch,depth}] (x,z = lower-left corner).
 wall(x0,z0,x1,z1,openings=[],{y=0,depth=.25,reveal=true,runs=.8,under=0}={}){
  const O=openings.filter(o=>o.x<x1&&o.x+o.w>x0),e=1e-4,uq=a=>a.sort((p,q)=>p-q).filter((v,i,l)=>!i||v-l[i-1]>e)
  // What runs off a sill marks the wall below it: a band as wide as the window that fades towards the ground. under: the same below the upper edge.
  const W=.11,wet=runs&&this.detail>.5?O.filter(o=>o.z>z0+.4&&o.w<6).map(o=>{const h=abs(sin(o.x*12.9898+o.z*78.233)*43758.5453)%1,L=min(o.z-z0,.55+1.15*h);return {a:o.x-.04,b:o.x+o.w+.04,t:o.z,f:o.z-L,k:runs*(.55+.45*((h*7.3)%1))}}):[],top=under?min(1.4,(z1-z0)*.6):0
  const at=(x,z)=>{let v=top?under*max(0,1-(z1-z)/top):0;for(const w of wet)if(z<=w.t+e&&z>=w.f-e&&x>w.a-W&&x<w.b+W)v=max(v,w.k*(z-w.f)/(w.t-w.f)*min(1,min(x-w.a+W,w.b+W-x)/W));return v}
  const X=uq([x0,x1,...O.flatMap(o=>[o.x,o.x+o.w]),...wet.flatMap(w=>[w.a-W,w.a,w.b,w.b+W])].filter(v=>v>=x0-e&&v<=x1+e)),Z=uq([z0,z1,...O.flatMap(o=>[o.z,o.z+o.h]),...wet.map(w=>w.f),...(top?[z1-top]:[])].filter(v=>v>=z0-e&&v<=z1+e))
  return this.one(()=>{
   for(let j=0;j<Z.length-1;j++)for(let i=0;i<X.length-1;i++){const cx=(X[i]+X[i+1])/2,cz=(Z[j]+Z[j+1])/2;if(O.some(o=>cx>o.x&&cx<o.x+o.w&&cz>o.z&&cz<o.z+o.h))continue;const p=[[X[i],y,Z[j]],[X[i+1],y,Z[j]],[X[i+1],y,Z[j+1]],[X[i],y,Z[j+1]]];this.face(p,wet.length||top?{soil:p.map(q=>at(q[0],q[2]))}:undefined)}
   if(reveal)for(const o of O){const d=y+(o.depth??depth),a=o.x,b=o.x+o.w,c=o.z,t=o.z+o.h
    if(o.arch){const s=o.arch===true?o.w/2:o.arch,n=10,r=(o.w*o.w/4+s*s)/(2*s),cz=t-r,A=Math.asin(min(1,o.w/2/r)),pt=[];for(let i=0;i<=n;i++){const q=-A+2*A*i/n;pt.push([o.x+o.w/2+r*sin(q),cz+r*cos(q)])}
     for(let i=0;i<n;i++){const p=pt[i],q=pt[i+1];this.face([[p[0],y,p[1]],[q[0],y,q[1]],[q[0],y,t],[p[0],y,t]]);const m=(p[0]+q[0])/2-o.x-o.w/2,mz=(p[1]+q[1])/2-cz,l=hypot(m,mz);this.face([[p[0],y,p[1]],[p[0],d,p[1]],[q[0],d,q[1]],[q[0],y,q[1]]],{normals:[0,1,2,3].map(()=>[-m/l,0,-mz/l])})}
     const sp=pt[0][1];this.face([[a,y,c],[a,d,c],[a,d,sp],[a,y,sp]]);this.face([[b,d,c],[b,y,c],[b,y,sp],[b,d,sp]])}
    else{this.face([[a,y,c],[a,d,c],[a,d,t],[a,y,t]]);this.face([[b,d,c],[b,y,c],[b,y,t],[b,d,t]]);this.face([[a,y,t],[a,d,t],[b,d,t],[b,y,t]])}
    this.face([[a,d,c],[a,y,c],[b,y,c],[b,d,c]])}})
 }
 // Pane of glass facing out of the façade. uv keeps rooms aligned with the floors: u0,v0 shift the grid.
 // behind(x,w,floor,type) gives the shift for a window of width w: one room centred behind it, standing on the floor level, so that curtains
 // hang the same on both sides. Hand it, and one seed, to all panes of a window: k.glass(…,{type,seed,...k.behind(x,w,floor,type)})
 behind(x,w,floor=0,type='ward'){const r=GLASS[type][0][0];return {u0:w<r?x+w/2-r/2:x,v0:floor}}
 glass(x0,z0,x1,z1,{y=0,type='clear',tint='#dfe9e6',seed,u0=0,v0=0,slope=0}={}){
  if(!(type in GL))throw Error('No glass '+type);const s=seed??this.rand();return this.one(()=>this.face([[x0,y,z0],[x1,y,z0],[x1,y+slope,z1],[x0,y+slope,z1]],{batch:this.glassB,mat:GL[type],tint,seed:s,uv:[[x0-u0,z0-v0],[x1-u0,z0-v0],[x1-u0,z1-v0],[x0-u0,z1-v0]]}))
 }
 // Any glass polygon, e.g. skylights and raked panes.
 pane(pts,{type='roof',tint='#d5e2df',seed}={}){return this.one(()=>this.face(pts,{batch:this.glassB,mat:GL[type],tint,seed:seed??this.rand()}))}
 // Window set in an opening: frame, bars, glass and optional sill, hood, shutters.
 window(x,z,w,h,{y=.12,cols=2,rows=2,bar=.04,frame=.07,deep=.06,mat='paint',colour='#ded9cb',type='old',tint='#dbe6e2',sill=.08,sillOut=.09,sillMat,transom=0,seed,shutters,shutterColour='#4d6b5a',v0=0,u0=0}={}){
  return this.one(()=>{
   this.glass(x,z,x+w,z+h,{y:y+deep*.5,type,tint,seed,v0,u0:w<GLASS[type][0][0]?this.behind(x,w,v0,type).u0:u0});const o=[this.mt,this.tn]
   this.mat(mat,colour);const f=(a,b,c,d,yy=y,dd=deep)=>this.box(a,yy,b,c,yy+dd,d,'kb')
   f(x,z,x+frame,z+h);f(x+w-frame,z,x+w,z+h);f(x+frame,z,x+w-frame,z+frame);f(x+frame,z+h-frame,x+w-frame,z+h)
   this.fine(()=>{for(let i=1;i<cols;i++)f(x+w*i/cols-bar/2,z+frame,x+w*i/cols+bar/2,z+h-frame);const tz=transom?z+h*transom:z+h;if(transom)f(x+frame,tz-bar*.8,x+w-frame,tz+bar*.8);for(let j=1;j<rows;j++){const q=z+(tz-z)*j/rows;f(x+frame,q-bar/2,x+w-frame,q+bar/2)}})
   this.mt=o[0];this.tn=o[1]
   if(sill){if(sillMat)this.mat(...sillMat);this.box(x-.06,-sillOut,z-sill,x+w+.06,y,z+.012,'k');this.mt=o[0];this.tn=o[1]}
   if(shutters){this.mat('paint',shutterColour);for(const s of [-1,1]){const a=s<0?x-w/2-.02:x+w+.02;this.louvre(a,z,w/2,h,{y:-.055,deep:.05})}this.mt=o[0];this.tn=o[1]}
  })
 }
 // Louvred shutter or screen.
 louvre(x,z,w,h,{y=0,deep=.05,pitch=.075,stile=.06,kind='plain'}={}){
  return this.one(()=>{this.box(x,y,z,x+stile,y+deep,z+h,'b');this.box(x+w-stile,y,z,x+w,y+deep,z+h,'b');this.box(x+stile,y,z,x+w-stile,y+deep,z+stile);this.box(x+stile,y,z+h-stile,x+w-stile,y+deep,z+h,'')
   const n=max(1,Math.round((h-2*stile)/(this.detail<.5?pitch*2.5:pitch))),p=(h-2*stile)/n;this.fine(()=>{for(let i=0;i<n;i++){const b=z+stile+i*p;this.face([[x+stile,y+.004,b],[x+w-stile,y+.004,b],[x+w-stile,y+deep-.004,b+p*.95],[x+stile,y+deep-.004,b+p*.95]],{uv:slats(kind,i,i+.95)})}})})
 }
 // Balustrade between two points: turned balusters, steel pickets or glass.
 rail(x0,x1,z,{y=0,h=1,kind='bars',pitch,t=.05}={}){
  const L=x1-x0;return this.one(()=>{
   this.box(x0,y-t/2,z+h-t,x1,y+t/2,z+h,'');if(kind==='glass'){this.box(x0,y-.02,z,x1,y+.02,z+.06);this.face([[x0,y,z+.06],[x1,y,z+.06],[x1,y,z+h-t],[x0,y,z+h-t]],{batch:this.glassB,mat:GL.clear,tint:'#c9d8d6'})}
   else if(kind==='turned'){this.box(x0,y-t,z,x1,y+t,z+.08,'');const p=pitch||.24,n=max(1,Math.round(L/p));for(let i=0;i<n;i++)this.lathe([[.045,0],[.045,.08],[.03,.12],[.075,.32],[.06,.48],[.032,.66],[.05,.72],[.05,h-.13]],x0+L*(i+.5)/n,y,z+.08,this.detail<.5?5:8)}
   else{this.box(x0,y-t/3,z+.08,x1,y+t/3,z+.11,'');const p=pitch||.12,n=max(1,Math.round(L/p));this.fine(()=>{for(let i=0;i<=n;i++){const q=x0+L*i/n;this.box(q-.0125,y-.0125,z+.1,q+.0125,y+.0125,z+h-t,'tb')}})}})
 }
 // Hipped or gabled roof over a rectangle: tiles with ridge, hips and eaves.
 roof(x0,y0,x1,y1,z,rise,{hip=true,over=.5,mat='rooftile',colour='#8a4a34',ridge=true}={}){
  x0-=over;y0-=over;x1+=over;y1+=over;const wide=x1-x0>=y1-y0,w=(wide?y1-y0:x1-x0)/2,r=hip?w:0,A=wide?[x0+r,(y0+y1)/2,z+rise]:[(x0+x1)/2,y0+r,z+rise],B=wide?[x1-r,(y0+y1)/2,z+rise]:[(x0+x1)/2,y1-r,z+rise],c=[[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]]
  return this.one(()=>this.use(mat,colour,()=>{
   const f=(pts,e0,e1)=>{const d=[e1[0]-e0[0],e1[1]-e0[1]],l=hypot(...d);d[0]/=l;d[1]/=l;this.face(pts,{uv:pts.map(p=>{const u=(p[0]-e0[0])*d[0]+(p[1]-e0[1])*d[1],q=abs((p[0]-e0[0])*d[1]-(p[1]-e0[1])*d[0]);return [u,hypot(q,p[2]-e0[2])]})})}
   if(wide){f([c[0],c[1],B,A],c[0],c[1]);f([c[2],c[3],A,B],c[2],c[3]);if(hip){f([c[1],c[2],B],c[1],c[2]);f([c[3],c[0],A],c[3],c[0])}else{this.face([c[1],c[2],B]);this.face([c[3],c[0],A])}}
   else{f([c[1],c[2],B,A],c[1],c[2]);f([c[3],c[0],A,B],c[3],c[0]);if(hip){f([c[0],c[1],A],c[0],c[1]);f([c[2],c[3],B],c[2],c[3])}else{this.face([c[0],c[1],A]);this.face([c[2],c[3],B])}}
   this.face([[x0,y1,z],[x1,y1,z],[x1,y0,z],[x0,y0,z]])
   if(ridge){this.tube([A,B],.11,6);if(hip)for(const [p,q] of wide?[[c[0],A],[c[3],A],[c[1],B],[c[2],B]]:[[c[0],A],[c[1],A],[c[2],B],[c[3],B]])this.tube([p,q],.09,5)}}))
 }
 steps(x0,x1,y0,z0,n,{rise=.16,run=.3}={}){return this.one(()=>{for(let i=0;i<n;i++)this.box(x0,y0+i*run,z0,x1,y0+n*run,z0+(i+1)*rise,'bk')})}
 // A lamp the engine can turn into real light on the ground and a glow in the haze. Site-frame position is recorded.
 lamp(x,y,z,{colour=[1,.72,.42],power=1,radius=9}={}){this.lights.push({at:this.at(x,y,z),colour,power,radius});return this}
 // A sign from the atlas (see signs.js) with its lower-left corner at x,z. depth makes raised letters; glow is 0-1 after dark.
 sign(e,x,z,w,h=w/e.aspect,{y=-.02,tint='#ffffff',glow=0,depth=0,edge='#6d6a62'}={}){
  const uv=[[e.u0,e.v1],[e.u1,e.v1],[e.u1,e.v0],[e.u0,e.v0]],n=depth?min(10,max(2,Math.ceil(depth/.012))):1
  return this.one(()=>{for(let i=0;i<n;i++){const q=y-(n>1?depth*i/(n-1):0),front=i===n-1;this.face([[x,q,z],[x+w,q,z],[x+w,q,z+h],[x,q,z+h]],{batch:this.signB,uv,tint:front?tint:edge,mat:front?Math.round(glow*255):0})}})
 }
 // The same sign laid flat, for road markings. Up on the sign points to +y.
 paint(e,x,y,w,h=w/e.aspect,{z=.012,tint='#ffffff'}={}){return this.one(()=>this.face([[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]],{batch:this.signB,uv:[[e.u0,e.v1],[e.u1,e.v1],[e.u1,e.v0],[e.u0,e.v0]],tint,mat:0}))}
 // ---- finish
 build(engine,{probe=true,assembled=true,cast=true,parent}={}){
  const g=new T.Group();g.name=this.name;const box=new T.Box3(),geo=this.all.map(b=>b.n?b.geometry():null);for(const q of geo)if(q){q.computeBoundingBox();box.union(q.boundingBox)}
  const c=box.getCenter(new T.Vector3()),own={uBuild:{value:new T.Vector4(1,.16,7,1)},uCentre:{value:new T.Vector4(c.x,c.z,0,0)}},uniforms=engine.track?.(g,own)||own,solid=engine.material({name:'solid',assembled,uniforms}),glass=glassMaterial(engine,{assembled,uniforms})
  const put=(q,m,o)=>{if(!q)return;const s=new T.Mesh(q,m.main);s.frustumCulled=true;q.boundingSphere.radius+=9;engine.add(s,m,{...o,parent:g})}
  put(geo[0],solid,{probe,cast});put(geo[1],solid,{cast:false,probe:false});put(geo[2],glass,{cast:false,probe});if(geo[3])put(geo[3],engine.signs.material({assembled,uniforms}),{cast:false,probe:false});(parent||engine.scene).add(g)
  const tris=geo.reduce((n,q)=>n+(q?q.index.count/3:0),0),coats=this.painted;let year=NaN,old;const aged=()=>engine.year===year?old:old=worn(coats,year=engine.year)
  return {name:this.name,group:g,box,tris,lights:this.lights,uniforms,
   // progress 0-1; spread is how long each piece takes, lift how far it travels (m), age how weathered it looks: 0 fresh from the painter, 1 after some decades
   set(progress,{spread=.16,lift=7,age=aged()}={}){uniforms.uBuild.value.set(progress,spread,lift,age);g.visible=progress>0}}
 }
}
