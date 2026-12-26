// Large still shapes are cut into patches, so that each pass over the set draws only what it can show: the sides of a house
// that face the camera, the corner of a street that lies in the picture, and in a shadow map nothing finer than its texels.
// The triangles are put in order once: wide ones first, then by the way they face, then by place. A pass draws runs of that
// order, all runs of a shape with one call where the browser can.
import {T,max,min,abs,floor,sqrt,breathe} from './util.js'
const WIDE=[1.5,.5,.25,.12,.05],LEAST=150,CELL=800,DENSE=.06 // widths in metres that part the classes; triangles worth cutting; triangles for one place; share of a surface
const ONE=new T.Matrix4(),NONE=new T.Sphere(new T.Vector3(),-1e9)
// Shapes that move in their shader: how far they may go down and up from where they are stored, whether their walls keep facing the same
// way, and how far they are carried sideways, like the rubble of the slide of 1925. Of all others only the place is known: a wire, for
// instance, is never drawn thinner than a pixel.
const MOVES=[[/^landslide/,0,76,0,10],[/^terrace edge/,6,6,0,12],[/^(land|crowns)/,0,76],[/^city/,2,2,1],[/^neighbours/,0,6.5,1],[/./,6,6]]
let key=new Uint32Array(0),nor=new Float32Array(0),wid=new Float32Array(0),big=new Float32Array(0),way=new Uint32Array(0),tri=new Uint32Array(0),out=new Uint32Array(0),came=new Uint32Array(0)
const tally=new Uint32Array(1<<18) // triangles by the way they look, in steps of two degrees
const round=g=>{if(!g.boundingSphere)g.computeBoundingSphere();return g.boundingSphere}
const shown=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true}
// The width of what a triangle belongs to: its own, or that of the round body whose skin it is part of
const span=(w,N,s,a,b,c)=>{const u=N[a*s],v=N[a*s+1],q=N[a*s+2],x=N[b*s],y=N[b*s+1],z=N[b*s+2],i=N[c*s],j=N[c*s+1],k=N[c*s+2],A=u*u+v*v+q*q;if(A>0&&u===x&&u===i&&v===y&&v===j&&q===z&&q===k)return w;const B=x*x+y*y+z*z,C=i*i+j*j+k*k,d=min((u*x+v*y+q*z)/sqrt(A*B||1),(x*i+y*j+z*k)/sqrt(B*C||1),(u*i+v*j+q*k)/sqrt(A*C||1));return d<.9995?max(w,2*w/Math.acos(max(d,-1))):w}
// The loops over all triangles stand by themselves, each over lists of one kind of number: Safari's compiler makes them three times as fast as inside the class.
// They run from triangle o to e of all sources together, whose corners stand in tri.
function bounds(P,o,e){
 let x0=1e9,y0=1e9,z0=1e9,x1=-1e9,y1=-1e9,z1=-1e9;for(let i=o*3;i<e*3;i++){const p=tri[i]*3,x=P[p],y=P[p+1],z=P[p+2];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z}return [[x0,y0,z0],[x1,y1,z1]]
}
function measure(P,N,S,o,e,met){
 for(;o<e;o++){
  const i=o*3,A=tri[i],B=tri[i+1],C=tri[i+2],a=A*3,b=B*3,c=C*3,ax=P[a],ay=P[a+1],az=P[a+2],ux=P[b]-ax,uy=P[b+1]-ay,uz=P[b+2]-az,vx=P[c]-ax,vy=P[c+1]-ay,vz=P[c+2]-az
  let x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;const l=sqrt(x*x+y*y+z*z);big[o]=l/2;const wx=vx-ux,wy=vy-uy,wz=vz-uz,w=l/sqrt(max(ux*ux+uy*uy+uz*uz,vx*vx+vy*vy+vz*vz,wx*wx+wy*wy+wz*wz,1e-12))
  if(l>0){x/=l;y/=l;z/=l;const k=way[o]=(x*31+31.5|0)<<12|(y*31+31.5|0)<<6|(z*31+31.5|0);if(!tally[k]++)met.push(k)}else way[o]=0;nor[i]=x;nor[i+1]=y;nor[i+2]=z;wid[o]=N?span(w,N,S,A,B,C):w
 }
}
function sortOut(P,s,D,cells,count){
 const {first,n,sets,at,c0}=s,[l0,l1,l2]=s.lo||[0,0,0],[k0,k1,k2]=s.k||[1,1,1],[f0,f1,f2]=s.f||[0,0,0],grid=s.grid||0,blocks=s.blocks||0,W=WIDE.length
 for(let t=0,o=first;t<n;t++,o++){
  const i=o*3,a=tri[i]*3,b=tri[i+1]*3,c=tri[i+2]*3,x=nor[i],y=nor[i+1],z=nor[i+2],w=wid[o],own=tally[way[o]]
  const Y=abs(y),side=abs(x)+Y+abs(z)<.5?14:own?14+own:Y>.7?y>0?12:13:(Math.atan2(z,x)/Math.PI+1)*5.9999|0;let cls=0;while(cls<W&&w<WIDE[cls])cls++
  const cell=c0+(sets?at.get(sets[tri[i]]):floor(t/n*blocks)*grid+min(k0-1,floor(((P[a]+P[b]+P[c])/3-l0)*f0))+k0*(min(k1-1,floor(((P[a+1]+P[b+1]+P[c+1])/3-l1)*f1))+k1*min(k2-1,floor(((P[a+2]+P[b+2]+P[c+2])/3-l2)*f2))))
  count[key[o]=(cls*D+side)*cells+cell]++
 }
}
function deal(P,n,cells,slot,at,A,B){
 for(let o=0;o<n;o++){const k=key[o],i=slot[k]*3,to=at[k]++,q=to*3,j=o*3,b=(k%cells)*6;came[to]=o;A[i]+=nor[j];A[i+1]+=nor[j+1];A[i+2]+=nor[j+2]
  for(let v=0;v<3;v++){const c=out[q+v]=tri[j+v],x=P[c*3],y=P[c*3+1],z=P[c*3+2];if(x<B[b])B[b]=x;if(x>B[b+3])B[b+3]=x;if(y<B[b+1])B[b+1]=y;if(y>B[b+4])B[b+4]=y;if(z<B[b+2])B[b+2]=z;if(z>B[b+5])B[b+5]=z}}
}
// The mean direction of a patch, how far its triangles turn away from it, and its lowest point along it.
// Narrow things that stand close together, such as louvres, count as wide in the picture: from afar they are a surface. As casters of
// shadows they need not, for there is nearly always a wall behind them that throws the same shadow.
function face(P,s){
 const {m,axis:A,start,end,cls,look,near,cos,sin}=s
 for(let i=0;i<m;i++){
  const j=i*3,l=sqrt(A[j]*A[j]+A[j+1]*A[j+1]+A[j+2]*A[j+2])||1,x=A[j]/=l,y=A[j+1]/=l,z=A[j+2]/=l,a=start[i],b=end[i];let c=1,d=1e9,area=0,x0=1e9,y0=1e9,z0=1e9,x1=-1e9,y1=-1e9,z1=-1e9
  for(let t=a/3;t<b/3;t++){const q=came[t],o=q*3,e=nor[o]*x+nor[o+1]*y+nor[o+2]*z;if(e<c)c=e;area+=big[q]}for(let v=a;v<b;v++){const p=out[v]*3,X=P[p],Y=P[p+1],Z=P[p+2],e=X*x+Y*y+Z*z;if(e<d)d=e;if(X<x0)x0=X;if(X>x1)x1=X;if(Y<y0)y0=Y;if(Y>y1)y1=Y;if(Z<z0)z0=Z;if(Z>z1)z1=Z}
  if(cls[i]>0){const u=max(3,x1-x0),v=max(3,y1-y0),w=max(3,z1-z0);if(area>DENSE*(u*v*abs(z)+v*w*abs(x)+u*w*abs(y)))look[i]=0}
  if(c>.99995){near[i]=d-.002}else{near[i]=d;cos[i]=c;sin[i]=c>0?sqrt(1-c*c):9}
 }
}
// sources: index lists over the same corners. alive() tells whether a list is drawn now; grown: the owner draws only the beginning of it
class Shape{
 constructor(g,sources,bytes){
  const P=g.attributes.position.array,N=g.attributes.normal?.array,S=g.attributes.normal?.itemSize;let n=0,cells=0;for(const s of sources){s.n=floor(s.I.length/3);s.first=n;n+=s.n}
  if(key.length<n){key=new Uint32Array(n);nor=new Float32Array(n*3);wid=new Float32Array(n);big=new Float32Array(n);way=new Uint32Array(n);tri=new Uint32Array(n*3);out=new Uint32Array(n*3);came=new Uint32Array(n)}
  const met=[];for(const s of sources){
   const {I,n:t,first}=s;tri.set(t*3<I.length?I.subarray(0,t*3):I,first*3);s.c0=cells;measure(P,N,S,first,first+t,met)
   if(s.sets){const at=new Map(),rules=[];for(let i=0;i<I.length;i+=3){const id=s.sets[I[i]];if(!at.has(id)){at.set(id,at.size);rules.push(I[i])}}s.at=at;s.rules=rules;cells+=at.size;continue}
   const [lo,hi]=bounds(P,first,first+t);s.lo=lo
   const e=[0,1,2].map(k=>max(hi[k]-lo[k],1e-3)),k=[1,1,1];s.blocks=s.grown?4:1;while(k[0]*k[1]*k[2]*s.blocks<t/CELL){const a=[0,1,2].reduce((a,b)=>e[b]/k[b]>e[a]/k[a]?b:a);if(e[a]/k[a]<5)break;k[a]++}
   s.k=k;s.f=k.map((v,i)=>v/e[i]);s.grid=k[0]*k[1]*k[2];cells+=s.grid*s.blocks
  }
  // Most faces of a building look in a few directions: each of those gets a group of its own. All others go by the hour of the clock they look to, or up, or down
  const main=met.filter(k=>tally[k]>n*.02).sort((a,b)=>tally[b]-tally[a]).slice(0,12),D=main.length+15;for(const k of met)tally[k]=0;main.forEach((k,i)=>tally[k]=i+1);const K=(WIDE.length+1)*D*cells,count=new Uint32Array(K)
  for(const s of sources)sortOut(P,s,D,cells,count)
  for(const k of main)tally[k]=0
  // Counting sort: what stood first in the shape stays first among its like
  const at=new Uint32Array(K),slot=new Int32Array(K);let m=0,sum=0;for(let k=0;k<K;k++)if(count[k]){at[k]=sum;sum+=count[k];slot[k]=m++}
  Object.assign(this,{n,m,cells,bytes,folds:!!(g.attributes.aLife||g.attributes.aSet),type:bytes===2?5123:5125,start:new Uint32Array(m),end:new Uint32Array(m),cls:new Uint8Array(m),look:new Uint8Array(m),cell:new Uint16Array(m),axis:new Float32Array(m*3),near:new Float32Array(m).fill(1e9),cos:new Float32Array(m).fill(1),sin:new Float32Array(m),box:new Float32Array(cells*6),vis:new Uint8Array(cells),alive:new Uint8Array(cells).fill(1),rules:[]})
  for(let i=0;i<cells;i++)this.box.set([1e9,1e9,1e9,-1e9,-1e9,-1e9],i*6)
  for(let k=0;k<K;k++)if(count[k]){const i=slot[k];this.start[i]=at[k]*3;this.end[i]=(at[k]+count[k])*3;this.look[i]=this.cls[i]=floor(k/cells/D);this.cell[i]=k%cells}
  deal(P,n,cells,slot,at,this.axis,this.box);face(P,this)
  for(const s of sources){
   if(s.sets)s.rules.forEach((v,i)=>this.rules.push([s.c0+i,s.c0+i+1,()=>s.stands(v)]))
   else if(s.grown)for(let b=0;b<s.blocks;b++){const from=Math.ceil(b/s.blocks*s.n)*3;this.rules.push([s.c0+b*s.grid,s.c0+(b+1)*s.grid,()=>from<s.grown.drawRange.count])}
   else if(s.alive)this.rules.push([s.c0,s.c0+s.grid,s.alive])
  }
  const w=this.whole=[1e9,1e9,1e9,-1e9,-1e9,-1e9],B=this.box;for(let i=0;i<cells*6;i+=6)for(let a=0;a<3;a++){w[a]=min(w[a],B[i+a]);w[a+3]=max(w[a+3],B[i+a+3])}
  this.index=bytes===2?new Uint16Array(out.subarray(0,n*3)):out.slice(0,n*3)
 }
 ask(){for(const [a,b,f] of this.rules){const v=f()?1:0;if(this.alive[a]!==v)this.alive.fill(v,a,b)}}
}
const SIDE=[0,0,0,0,0,0],F=new T.Frustum(),M=new T.Matrix4(),W=new T.Matrix4(),E=new T.Vector3(),L=new T.Vector3()
// One mesh, or its shadow twin, with the runs of its shape that the next pass draws
class Sheet{
 constructor(mesh,shape,main,dark){
  const k=main.material.userData.moves&&MOVES.find(m=>m[0].test(main.name)),s=this;Object.assign(this,{mesh,shape,dark,runs:0,tris:0,from:new Int32Array(shape.m),many:new Int32Array(shape.m),build:main.material.uniforms?.uBuild?.value,both:main.material.side===T.DoubleSide,down:k?k[1]:0,rise:k?k[2]:0,turns:k?k[3]?1:2:0,wide:k?.[4]||0,open:!!main.userData.proxyOnly})
  const g=mesh.geometry;let a=0,b=Infinity
  mesh.onBeforeRender=()=>{a=g.drawRange.start;b=g.drawRange.count;g.setDrawRange(s.from[0]/shape.bytes,s.many[0])}
  mesh.onAfterRender=r=>{g.setDrawRange(a,b);if(s.runs<2)return;const G=r.getContext(),x=s.ext??=G.getExtension('WEBGL_multi_draw')||0;if(x)x.multiDrawElementsWEBGL(4,s.many,1,shape.type,s.from,1,s.runs-1);else for(let i=1;i<s.runs;i++)G.drawElements(4,s.many[i],shape.type,s.from[i]);r.info.update((s.tris-s.many[0]/3)*3,4,1)}
 }
 // fine: smallest width in metres worth drawing, or for a lens the width at one metre
 sift(cam,fine,lens,gap){
  const {shape:s,build:b,dark}=this,{vis,alive,box,cells}=s,e=this.mesh.matrixWorld,own=!e.equals(ONE);M.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);E.setFromMatrixPosition(cam.matrixWorld);L.setFromMatrixColumn(cam.matrixWorld,2)
  if(own){M.multiply(e);W.copy(e).invert();E.applyMatrix4(W);L.transformDirection(W)}F.setFromProjectionMatrix(M)
  const busy=b&&b.x<1,far=(busy?abs(b.z)*1.15+.5:0)+this.wide,lo=far+this.down,hi=far+this.rise,Q=F.planes,b0=s.whole;let any=0,sides=0
  for(let i=0;i<(this.open?4:6);i++){const {normal:{x,y,z},constant:d}=Q[i]
   if((x>0?b0[3]+far:b0[0]-far)*x+(y>0?b0[4]+hi:b0[1]-lo)*y+(z>0?b0[5]+far:b0[2]-far)*z+d<-.001){this.runs=this.tris=0;return 0}
   if((x>0?b0[0]-far:b0[3]+far)*x+(y>0?b0[1]-lo:b0[4]+hi)*y+(z>0?b0[2]-far:b0[5]+far)*z+d<.001)SIDE[sides++]=i}
  s.ask()
  for(let c=0,k=0;c<cells;c++,k+=6){
   vis[c]=0;if(!alive[c])continue;let ok=1
   for(let i=0;i<sides;i++){const {normal:N,constant:d}=Q[SIDE[i]];if((N.x>0?box[k+3]+far:box[k]-far)*N.x+(N.y>0?box[k+4]+hi:box[k+1]-lo)*N.y+(N.z>0?box[k+5]+far:box[k+2]-far)*N.z+d<0){ok=0;break}}
   if(!ok)continue;let f=fine;if(lens){const x=max(box[k]-E.x,E.x-box[k+3],0),y=max(box[k+1]-E.y,E.y-box[k+4],0),z=max(box[k+2]-E.z,E.z-box[k+5],0);f*=sqrt(x*x+y*y+z*z)}
   let v=1;while(v<=WIDE.length&&f<=WIDE[v-1])v++;vis[c]=v;any=1
  }
  let n=0,to=-1,from=0,sum=0,shut=false;if(any){
   const {start,end,cell,axis,near,cos,sin,m,bytes}=s,cls=dark||cam.userData.coarse?s.cls:s.look,all=this.both,turns=this.turns,{x:ex,y:ey,z:ez}=E,{x:lx,y:ly,z:lz}=L
   for(let i=0;i<m;i++){
    const c=cell[i];if(cls[i]>=vis[c]){if(!alive[c]&&!s.folds)shut=true;continue}
    if(!all&&sin[i]<2&&turns<2){const a=i*3,ax=axis[a],ay=axis[a+1],az=axis[a+2]
     // The sun is stopped by the bright side of a bar already; wide sheets may be open at that side and are always drawn
     if(dark){if(cls[i]>1&&ax*lx+ay*ly+az*lz<-sin[i]-.01)continue}
     else if(!turns||abs(ay)<.3){const d=ax*ex+ay*ey+az*ez-near[i]
      if(sin[i]===0){if(d<=-far)continue}
      else if(!busy&&d<0){const k=c*6,x=max(abs(box[k]-ex),abs(box[k+3]-ex)),y=max(abs(box[k+1]-ey),abs(box[k+4]-ey)),z=max(abs(box[k+2]-ez),abs(box[k+5]-ez));if(cos[i]*d+sin[i]*sqrt(x*x+y*y+z*z)<=0)continue}}}
    // A short stretch between two runs is drawn along, unless something hidden lies in it. Houses that do not stand now fold themselves away in their shader
    if(to>=0&&!shut&&start[i]-to<=gap){to=end[i];continue}
    if(to>=0){this.from[n]=from*bytes;this.many[n++]=to-from;sum+=to-from}from=start[i];to=end[i];shut=false
   }
   if(to>=0){this.from[n]=from*bytes;this.many[n++]=to-from;sum+=to-from}
  }
  this.runs=n;this.tris=sum/3;return n
 }
}
// Things that stand many times share one shape: its triangles are sorted by width only, and a pass draws the beginning
class Herd{
 constructor(mesh,main,ends,dark){Object.assign(this,{mesh,main,ends,dark,cull:mesh.frustumCulled,n:Infinity});const s=this,g=mesh.geometry;let a=Infinity;if(!ends)return
  mesh.onBeforeRender=()=>{a=g.drawRange.count;if(s.n<a)g.setDrawRange(0,s.n)};mesh.onAfterRender=()=>g.setDrawRange(0,a)}
 pick(fine,least){const {ends:e,mesh:m,main}=this,size=main.userData.size??(e?e.size:Infinity);let v=1;while(v<=WIDE.length&&fine<=WIDE[v-1])v++;this.n=e?e[v]:Infinity
  const none=this.n===0||size<least;if(this.dark){m.frustumCulled=none||this.cull;m.boundingSphere=none?NONE:main.boundingSphere}return none}
}
function byWidth(g){
 const I=g.index.array,n=I.length/3,P=g.attributes.position.array,N=g.attributes.normal?.array,S=g.attributes.normal?.itemSize,J=I.slice(),c=new Uint8Array(n),ends=new Uint32Array(WIDE.length+2),l=(u,v)=>{const x=P[u*3]-P[v*3],y=P[u*3+1]-P[v*3+1],z=P[u*3+2]-P[v*3+2];return sqrt(x*x+y*y+z*z)};let x=0
 for(let t=0;t<n;t++){const a=I[t*3],b=I[t*3+1],d=I[t*3+2],e=l(a,b),f=l(b,d),h=l(d,a),q=(e+f+h)/2,w=2*sqrt(max(0,q*(q-e)*(q-f)*(q-h)))/max(e,f,h,1e-6),W=N?span(w,N,S,a,b,d):w;let k=0;while(k<WIDE.length&&W<WIDE[k])k++;c[t]=k;ends[k+1]+=3}
 for(let k=0;k<=WIDE.length;k++)ends[k+1]+=ends[k];const at=ends.slice();for(let t=0;t<n;t++){const q=at[c[t]];at[c[t]]+=3;I[q]=J[t*3];I[q+1]=J[t*3+1];I[q+2]=J[t*3+2]}
 for(let i=0;i<P.length;i+=3)x=max(x,Math.hypot(P[i],P[i+1],P[i+2]));return Object.assign(Array.from(ends),{size:x*1.6})
}
export class Patches{
 constructor(engine){this.engine=engine;this.plain=[];this.dark=[];this.herds=[];this.shades=[];const s=this,x=engine.r.getContext().getExtension('WEBGL_multi_draw');this.gap=(x?100:500)*3;this.coarse={low:1.1,medium:.4}[engine.tier.name]||.2;this.grain={low:2.2,medium:1.5}[engine.tier.name]||1.3 // smallest widths worth drawing: in pixels for a thing by itself, in texels of a shadow map
  engine.scene.onBeforeRender=(r,sc,cam)=>s.view(cam);engine.shadows.scene.onBeforeRender=(r,sc,cam)=>s.shade(cam)}
 // Everything still that stands in the scene now. grown: meshes of which only the beginning is drawn in some years
 // It takes a phone several seconds, so whoever touches the page meanwhile is let in between.
 async cut(grown=new Set()){
  const {engine:e}=this,twin=new Map(e.shadows.pairs),of=new Map(),groups=new Map(),id=new Map(),name=o=>id.get(o)??(id.set(o,id.size),id.size-1)
  e.scene.traverse(o=>{
   if(!o.isMesh||o.isInstancedMesh||o.userData.cut||o.frustumCulled===false&&!o.userData.proxyOnly)return;const g=o.geometry;if(!g.index?.array||g.isInstancedBufferGeometry||!g.attributes.position?.array||g.groups.length)return
   // Meshes over the same corners in the same colours are drawn as one, each part of it while its own mesh would be seen
   const k=grown.has(o)||o.userData.stands?'own'+name(o):[name(o.material),name(o.parent),o.renderOrder,o.layers.mask,...Object.values(g.attributes).map(name)].join();if(groups.has(k))groups.get(k).push(o);else groups.set(k,[o])})
  // Lamps, rails and cars; plants and people have shapes that only their own shaders can read
  await breathe();const order=new Map(),wide=g=>{let q=order.get(g);if(q===undefined){q=g.index?.array&&g.attributes.aTint&&g.attributes.position?.array?byWidth(g):null;order.set(g,q)}return q}
  e.scene.traverse(o=>{if(!o.isInstancedMesh&&!o.userData.size||o.userData.cut)return;o.userData.cut=true;const t=twin.get(o),q=wide(o.geometry);if(q&&o.frustumCulled)this.herds.push(new Herd(o,o,q,false));if(t)this.shades.push(new Herd(t,o,t.geometry===o.geometry?q:wide(t.geometry),true))})
  const shape=(g,set)=>{let q=of.get(g);if(q===undefined){q=g.index.count/3>=LEAST?new Shape(g,[{I:g.index.array,...set}],g.index.array.BYTES_PER_ELEMENT):null;if(q){g.index.array.set(q.index);q.index=null}of.set(g,q)}return q}
  for(const l of groups.values()){await breathe()
   let o=l[0],g=o.geometry,q,t=twin.get(o);const n=l.reduce((a,m)=>a+m.geometry.index.count/3,0);if(n<LEAST&&l.length<2)continue
   if(l.length>1||o.userData.stands){
    if(l.length>1&&new Set(l.map(m=>m.geometry)).size<l.length)continue
    const stands=o.userData.stands,h=new T.BufferGeometry(),big=l.some(m=>m.geometry.index.array.BYTES_PER_ELEMENT>2);for(const k in g.attributes)h.setAttribute(k,g.attributes[k])
    q=new Shape(g,l.map(m=>({I:m.userData.all||m.geometry.index.array,...(stands?{sets:g.attributes.aSet.array,stands}:{alive:()=>shown(m)})})),big?4:2);h.setIndex(new T.BufferAttribute(q.index,1));q.index=null;h.boundingSphere=round(g).clone();for(const m of l)h.boundingSphere.union(round(m.geometry))
    if(stands){if(t&&t.geometry===g)t.geometry=h;o.geometry=h;o.userData.all=null} // all: the whole index list, of which its own holds only what stands today
    else{const j=new T.Mesh(h,o.material);j.name=o.name;j.renderOrder=o.renderOrder;j.layers.mask=o.layers.mask;j.matrixAutoUpdate=false;Object.assign(j.userData,{part:o.userData.part,cut:true,joined:l});o.parent.add(j);if(t){const d=e.shadows.add(j,t.material,h);for(const m of l){const w=twin.get(m);if(w)w.layers.disableAll()}t=d}for(const m of l){m.layers.disableAll();m.userData.cut=true}o=j}
   }else q=shape(g,grown.has(o)?{grown:g}:null)
   o.userData.cut=true;if(q){this.plain.push(new Sheet(o,q,o,false));q.sphere=round(o.geometry)}
   if(t){const h=t.geometry===o.geometry?q:t.geometry.index?.array&&t.geometry.attributes.position.array?shape(t.geometry):null;if(h){this.dark.push(new Sheet(t,h,o,true));h.sphere=round(t.geometry)}}
  }
  key=way=tri=out=came=new Uint32Array(0);nor=wid=big=new Float32Array(0)
 }
 view(cam){
  const fine=cam.isPerspectiveCamera?2*Math.tan(abs(cam.fov)*Math.PI/360)/(cam.userData.lines||1000)*(cam.userData.coarse||this.coarse):0
  for(const s of this.plain){const m=s.mesh;if(m.layers.test(cam.layers)&&shown(m))m.boundingSphere=s.sift(cam,s.turns>1?0:fine,true,this.gap)?s.shape.sphere:NONE}
  E.setFromMatrixPosition(cam.matrixWorld);for(const h of this.herds){const b=h.mesh.boundingSphere;h.pick(b&&h.mesh.visible?fine*max(0,b.center.distanceTo(E)-b.radius):0,0)}
 }
 shade(cam){
  const texel=(cam.right-cam.left)/(cam.userData.lines||2048),fine=texel*this.grain
  for(const s of this.dark){const m=s.mesh;if(m.visible)m.boundingSphere=s.sift(cam,fine,false,this.gap)?s.shape.sphere:NONE}
  for(const h of this.shades)if(h.mesh.visible)h.pick(fine,texel*this.grain*1.7)
 }
}
