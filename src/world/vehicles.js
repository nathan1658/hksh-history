// Everything on wheels and rails around the hospital, 1922-2022: trams, buses, minibuses, taxis, cars, lorries, rickshaws.
// Bodies are cut from rounded shells (plan outline that changes with height) whose normals come from the shape itself,
// so paint reflects the street in long unbroken lines. Each model has four levels of detail and is drawn instanced.
// Traffic is computed once per period with a car-following model over a loop of 288 seconds, four signal cycles; at run time every position is
// read back from that loop, so any moment of any year can be shown in any order.
import {T,U,rng,sat,mix,smooth,min,max,abs,sin,cos,sqrt,hypot,floor,PI,breathe} from '../engine/util.js'
import {tone} from '../engine/kit.js'
import {fxMaterial} from '../engine/fx.js'
import {TRACK,LANES,KERB_TOWN,KERB_TOWN_OLD,WIDENED,KERB_COURSE,CYCLE,signal,offset} from './lanes.js'
const TAU=PI*2,clamp=(x,a,b)=>x<a?a:x>b?b:x,len=a=>sqrt(a[0]*a[0]+a[1]*a[1]+a[2]*a[2])
const range=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n)
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
const unit=a=>{const l=len(a)||1;return [a[0]/l,a[1]/l,a[2]/l]},dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],blend=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]
// A smooth curve through [at, value] pairs that never overshoots; a plain number stands for a constant.
const curve=c=>{
 if(typeof c==='function')return c
 if(!Array.isArray(c))return ()=>c
 const n=c.length;if(n<2)return ()=>c[0][1]
 const x=c.map(p=>p[0]),y=c.map(p=>p[1]),d=[],m=[];for(let i=0;i<n-1;i++)d.push((y[i+1]-y[i])/(x[i+1]-x[i]||1e-6))
 for(let i=0;i<n;i++){const a=d[i-1]??d[0],b=d[i]??d[n-2];m.push(a*b<=0?0:2*a*b/(a+b))}
 return t=>{if(t<=x[0])return y[0];if(t>=x[n-1])return y[n-1];let i=0;while(t>x[i+1])i++;const h=x[i+1]-x[i],u=(t-x[i])/h,v=u*u,w=v*u;return y[i]*(2*w-3*v+1)+h*m[i]*(w-2*v+u)+y[i+1]*(3*v-2*w)+h*m[i+1]*(w-v)}
}
// What a surface is made of. The number travels in the alpha of the vertex colour; the shader at the end knows each one.
const K=Object.fromEntries('paint paint2 coat chrome alu rubber plastic iron wood canvas cloth skin leather glass lens head tail amber lamp word plate digit board taxi hull straw'.split(' ').map((k,i)=>[k,i]))
const mats=new Map(),M=(k,c='#ffffff')=>{const id=k+c;let m=mats.get(id);if(!m){const t=tone(c);mats.set(id,m=[t[0],t[1],t[2],K[k]])}return m}
const RIM=M('rubber','#1a1b1d'),BLACK=M('plastic','#17181a'),DARK=M('iron','#26282a'),TYRE=M('rubber','#1d1d1e'),CHROME=M('chrome','#c9ccce'),GLASS=M('glass','#8f9a98'),SEAL=M('rubber','#141516'),WELL=M('iron','#101011')
const OWN=(u,v)=>[2.001+.998*sat(u),v]
// Dark glass of vehicles further off carries the heights of sill and head, in centimetres and tenths of ten metres, for the look through the cabin (see K_GLASS in the shader).
const pane=(z0,z1)=>[2.5,Math.round(z0*100)+min(.99,z1/10)]
// ---- A growing mesh in model space: x forward, y to the left, z up, metres; the origin lies on the road.
// Buffers grow by doubling: positions, normals, uv, colour with material number, moving part, corner numbers.
const sheet=()=>({n:0,k:0,P:new Float32Array(6144),N:new Int8Array(8192),U:new Float32Array(4096),C:new Uint8Array(8192),W:new Float32Array(8192),I:new Uint32Array(12288)}),twice=a=>{const b=new a.constructor(a.length*2);b.set(a);return b}
class Model{
 constructor(q=0){this.q=q;this.solid=this.s=sheet();this.clear=sheet();this.m=BLACK;this.X=[1,0,0,0,0,1,0,0,0,0,1,0];this.even=true;this.part=[0,0,0,0];this.uvw=0}
 use(k,c){this.m=typeof k==='string'?M(k,c):k;return this}
 with(m,fn){const o=this.m;this.m=m;fn();this.m=o;return this}
 // Surfaces inside a cabin (uvw = 1) take the light of its lamps and no road dirt. Where a surface has coordinates of its own (faces, tyres,
 // lamps, see OWN) they start at 2, or at 4 inside a cabin.
 inside(fn){const o=this.uvw;this.uvw=1;fn();this.uvw=o;return this}
 // Glass that can be looked through goes into its own sheet, drawn after everything solid.
 pane(fn){const o=this.s;this.s=this.clear;fn();this.s=o}
 // across: direction from the middle of a thin strip to this edge, kept in u as a turn round the normal (slim() in the shader undoes it)
 vert(p,n,u=0,v=0,m=this.m,across){
  const X=this.X,s=this.s,[x,y,z]=p,a=X[0]*n[0]+X[1]*n[1]+X[2]*n[2],b=X[4]*n[0]+X[5]*n[1]+X[6]*n[2],c=X[8]*n[0]+X[9]*n[1]+X[10]*n[2],l=1/(sqrt(a*a+b*b+c*c)||1),w=this.part
  const i=s.n,j=i*3,k=i*4;if(j+3>s.P.length)for(const b of 'PNUCW')s[b]=twice(s[b])
  s.P[j]=X[0]*x+X[1]*y+X[2]*z+X[3];s.P[j+1]=X[8]*x+X[9]*y+X[10]*z+X[11];s.P[j+2]=-(X[4]*x+X[5]*y+X[6]*z+X[7]);s.N[k]=a*l*127;s.N[k+1]=c*l*127;s.N[k+2]=-b*l*127
  if(across){const [d,e,f]=across,D=[X[0]*d+X[1]*e+X[2]*f,X[8]*d+X[9]*e+X[10]*f,-(X[4]*d+X[5]*e+X[6]*f)],q=[a*l,c*l,-b*l],S=unit(cross(q,abs(q[1])<.9?[0,1,0]:[1,0,0])),t=Math.atan2(dot(D,cross(q,S)),dot(D,S))/TAU;u-=min(.999,t-floor(t))}
  s.U[i*2]=m[3]>17&&m[3]<22?u:u>1.5?u+this.uvw*2:this.uvw||u;s.U[i*2+1]=v;for(let e=0;e<4;e++){s.C[k+e]=m[e];s.W[k+e]=w[e]}return s.n++
 }
 tri(a,b,c){const s=this.s;if(s.k+3>s.I.length)s.I=twice(s.I);const I=s.I;I[s.k]=a;I[s.k+1]=this.even?b:c;I[s.k+2]=this.even?c:b;s.k+=3}
 // Quads that have shrunk to a triangle (poles, the ends of wheel arches) cost one triangle, not two.
 quad(a,b,c,d){const P=this.s.P,same=(i,j)=>abs(P[i*3]-P[j*3])+abs(P[i*3+1]-P[j*3+1])+abs(P[i*3+2]-P[j*3+2])<1e-5,ab=same(a,b),cd=same(c,d),bc=same(b,c),da=same(d,a);if(!ab&&!bc)this.tri(a,b,c);if(!cd&&!da)this.tri(a,c,d)}
 // Everything drawn inside fn is moved, turned (degrees: yaw to the left, pitch nose up, roll to the right side down) or mirrored.
 place({x=0,y=0,z=0,yaw=0,pitch=0,roll=0,k=1,flip=false},fn){
  const o=this.X,e=this.even,A=yaw*PI/180,B=-pitch*PI/180,C=roll*PI/180,ca=cos(A),sa=sin(A),cb=cos(B),sb=sin(B),cc=cos(C),sc=sin(C),f=flip?-1:1
  const R=[ca*cb,ca*sb*sc-sa*cc,ca*sb*cc+sa*sc,sa*cb,sa*sb*sc+ca*cc,sa*sb*cc-ca*sc,-sb,cb*sc,cb*cc],r=[]
  for(let i=0;i<3;i++){const a=o[i*4],b=o[i*4+1],c=o[i*4+2];r.push((a*R[0]+b*R[3]+c*R[6])*k,(a*R[1]+b*R[4]+c*R[7])*k*f,(a*R[2]+b*R[5]+c*R[8])*k,a*x+b*y+c*z+o[i*4+3])}
  this.X=r;if(flip)this.even=!e;fn();this.X=o;this.even=e;return this
 }
 both(fn){fn(1);this.place({flip:true},()=>fn(-1));return this}
 // Moving parts carry their pivot: 1 rolls, 2 rolls and steers, 3 and 4 swing like legs, 5 steers only, 10+k is there when the vehicle has option k, 30-31 passengers who may be missing.
 moves(flag,x,y,z,fn){const o=this.part,X=this.X;this.part=[X[0]*x+X[1]*y+X[2]*z+X[3],-(X[4]*x+X[5]*y+X[6]*z+X[7]),X[8]*x+X[9]*y+X[10]*z+X[11],flag];fn();this.part=o;return this}
 // Surface patch of nu by nv points. The outside is on the side of (along u) x (along v). cell(i,j) picks a material or leaves a hole.
 grid(nu,nv,at,nrm,{cell,uv,flip=false,wrap=false}={}){
  const maps=new Map(),even=this.even;let pts=null;if(flip)this.even=!even
  if(!nrm){pts=[];for(let i=0;i<nu;i++)for(let j=0;j<nv;j++)pts.push(at(i,j));const g=(i,j)=>pts[clamp(i,0,nu-1)*nv+clamp(j,0,nv-1)],w=i=>wrap?(i+nu-1)%(nu-1):i,s=flip?-1:1
   nrm=(i,j)=>{let u=sub(g(wrap&&i===nu-1?1:w(i+1),j),g(wrap&&i===0?nu-2:i-1,j)),v=sub(g(i,j+1),g(i,j-1));if(len(u)<1e-5)u=sub(g(i+1,j?j-1:1),g(i-1,j?j-1:1));if(len(v)<1e-5)v=[0,0,1];const n=cross(u,v);return [n[0]*s,n[1]*s,n[2]*s]}}
  const id=(m,i,j)=>{let a=maps.get(m);if(!a)maps.set(m,a=new Int32Array(nu*nv).fill(-1));const k=i*nv+j;if(a[k]<0){const p=pts?pts[k]:at(i,j),t=uv?uv(i,j,p):null;a[k]=this.vert(p,nrm(i,j),t?t[0]:0,t?t[1]:0,m,t?.[2])}return a[k]}
  for(let i=0;i<nu-1;i++)for(let j=0;j<nv-1;j++){const m=cell?cell(i,j):this.m;if(m)this.quad(id(m,i,j),id(m,i+1,j),id(m,i+1,j+1),id(m,i,j+1))}
  this.even=even;return this
 }
 // A flat polygon, counter-clockwise from outside.
 face(ps,n,uv){const N=n||cross(sub(ps[1],ps[0]),sub(ps[2],ps[0])),k=ps.map((p,i)=>this.vert(p,N,uv?uv[i][0]:0,uv?uv[i][1]:0));for(let i=2;i<k.length;i++)this.tri(k[0],k[i-1],k[i]);return this}
 // Box between two corners; skip lists hidden faces: b(ack) f(ront) l(eft) r(ight) d(own) u(p).
 box(x0,y0,z0,x1,y1,z1,skip=''){
  const F={f:[[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[x1,y0,z1]],b:[[x0,y1,z0],[x0,y0,z0],[x0,y0,z1],[x0,y1,z1]],l:[[x1,y1,z0],[x0,y1,z0],[x0,y1,z1],[x1,y1,z1]],r:[[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]],u:[[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],d:[[x0,y1,z0],[x1,y1,z0],[x1,y0,z0],[x0,y0,z0]]}
  for(const k in F)if(!skip.includes(k))this.face(F[k]);return this
 }
 // A cushion: box with rounded corners in plan and a rounded top edge.
 pad(x0,y0,z0,x1,y1,z1,r=.03,n=3,{under=false}={}){
  if(this.q>1||n<1)return this.box(x0,y0,z0,x1,y1,z1,under?'':'d')
  r=min(r,(x1-x0)/2-.001,(y1-y0)/2-.001,z1-z0);const ring=[];for(const [cx,cy,a] of [[x1-r,y1-r,0],[x0+r,y1-r,1],[x0+r,y0+r,2],[x1-r,y0+r,3]])for(let i=0;i<=n;i++){const t=(a+i/n)*PI/2;ring.push([cx,cy,cos(t),sin(t)])}
  ring.push(ring[0]);const rows=under?[[z0,-r*.9,-1],[z0+r*.3,-r*.3,-.7],[z0+r,0,0]]:[[z0,0,0]];rows.push([z1-r,0,0],[z1-r*.3,-r*.3,.7],[z1,-r*.9,1])
  const P=(i,j)=>{const a=ring[i],b=rows[j];return [a[0]+a[2]*(r+b[1]),a[1]+a[3]*(r+b[1]),b[0]]},N=(i,j)=>{const a=ring[i],k=rows[j][2],c=sqrt(1-k*k);return [a[2]*c,a[3]*c,k]}
  this.grid(ring.length,rows.length,P,N);const top=rows.length-1;this.face(ring.slice(0,-1).map((_,i)=>P(i,top)),[0,0,1]);if(under)this.face(ring.slice(0,-1).map((_,i)=>P(i,0)).reverse(),[0,0,-1]);return this
 }
 // Turned shape: profile [[radius, along]...] about an axis; null in the profile makes a crease.
 lathe(prof,n,{axis='z',from=0,to=TAU,uv}={}){
  const map=axis==='x'?(a,b,c)=>[c,a,b]:axis==='y'?(a,b,c)=>[a,c,-b]:(a,b,c)=>[a,b,c],runs=[[]];for(const p of prof)if(p)runs[runs.length-1].push(p);else runs.push([runs[runs.length-1].at(-1)])
  const A=range(from,to,n),C=A.map(cos),S=A.map(sin)
  for(const r of runs){const t=r.map((_,j)=>{const a=r[max(0,j-1)],b=r[min(r.length-1,j+1)];return [b[0]-a[0],b[1]-a[1]]});this.grid(n+1,r.length,(i,j)=>map(r[j][0]*C[i],r[j][0]*S[i],r[j][1]),(i,j)=>map(t[j][1]*C[i],t[j][1]*S[i],-t[j][0]),{uv})}
  return this
 }
 ball(x,y,z,rx,ry,rz,nu=10,nv=6,v0=-1,v1=1){
  const A=range(0,TAU,nu),B=range(v0*PI/2,v1*PI/2,nv);return this.grid(nu+1,nv+1,(i,j)=>[x+rx*cos(A[i])*cos(B[j]),y+ry*sin(A[i])*cos(B[j]),z+rz*sin(B[j])],(i,j)=>[cos(A[i])*cos(B[j])/rx,sin(A[i])*cos(B[j])/ry,sin(B[j])/rz])
 }
 // Round bar along points; r may be a list.
 tube(ps,r,n=6,caps=false){
  const c=ps.length,R=i=>Array.isArray(r)?r[i]:r,F=[];let u=null
  for(let i=0;i<c;i++){const t=unit(sub(ps[min(c-1,i+1)],ps[max(0,i-1)]));if(!u){u=unit(cross(t,abs(t[2])<.9?[0,0,1]:[0,1,0]))}else{const d=u[0]*t[0]+u[1]*t[1]+u[2]*t[2];u=unit([u[0]-t[0]*d,u[1]-t[1]*d,u[2]-t[2]*d])}F.push([u,cross(t,u),t])}
  const A=range(0,TAU,n),N=(i,j)=>{const [a,b]=F[j],x=cos(A[i]),y=sin(A[i]);return [a[0]*x+b[0]*y,a[1]*x+b[1]*y,a[2]*x+b[2]*y]},P=(i,j)=>add(ps[j],N(i,j),R(j));this.grid(n+1,c,P,N)
  if(caps){this.face(range(0,n-1,n-1).map(i=>P(i,c-1)),F[c-1][2]);this.face(range(0,n-1,n-1).map(i=>P(n-1-i,0)),F[0][2].map(v=>-v))}return this
 }
 // Stack of upright ellipses [x, y, z, rx, ry]: bodies, skirts, sacks.
 stack(rows,n=8,cap=true,uv=null){
  const A=range(0,TAU,n),P=(i,j)=>{const r=rows[j];return [r[0]+r[3]*cos(A[i]),r[1]+r[4]*sin(A[i]),r[2]]};this.grid(n+1,rows.length,P,null,{wrap:true,uv});const t=rows.length-1;if(cap)this.face(range(0,n-1,n-1).map(i=>P(i,t)),[0,0,1]);return this
 }
 // Lettering: a rectangle with its lower left corner at p, running along a and up along b, showing entry e of the artwork sheet.
 // on tells the shader what it is painted on: 0 the body colour, 1 the second colour, 2 black, 3 a board with its own ground, 4 a lit sign, 5 anything else.
 word(e,p,a,b,c='#ffffff',on=0){const m=this.m,k=on*2;this.m=M('word',c);this.face([p,add(p,a),add(add(p,a),b),add(p,b)],null,[[e.u0,e.v1+k],[e.u1,e.v1+k],[e.u1,e.v0+k],[e.u0,e.v0+k]]);this.m=m;return this}
 // glow: the rows of lamps under the ceilings, [[up to this height, height of the lamps, how far left and right of the middle]...]. Cabin parts do not
 // turn, so where others carry their pivot they carry the place of their lamps.
 geometry(s=this.solid){
  if(this.glow)for(let i=0;i<s.n;i++){const u=s.U[i*2],k=i*4,f=s.W[k+3];if((u>=1&&u<=1.5||u>3.5)&&(f<.5||f>9.5)){const l=this.glow.find(l=>s.P[i*3+1]<l[0]);s.W[k]=l[2];s.W[k+1]=l[1]}}
  const g=new T.BufferGeometry(),n=s.n,at=(k,a,c,o)=>g.setAttribute(k,new T.BufferAttribute(a.slice(0,n*c),c,o));at('position',s.P,3);at('normal',s.N,4,true);at('uv',s.U,2);at('aTint',s.C,4,true);at('aPart',s.W,4)
  const I=s.I.subarray(0,s.k);g.setIndex(new T.BufferAttribute(n<65536?new Uint16Array(I):new Uint32Array(I),1));return g
 }
 // A version for the far end of the street: corners that share a cell of a coarse grid become one, and whatever has no area left goes.
 coarse(cell){
  const s=this.solid,o=sheet(),seen=new Map(),to=new Int32Array(s.n).fill(-1),far=[],sum=[]
  for(let i=0;i<s.n;i++){
   const j=i*3,k=i*4,f=s.W[k+3];if(f>2&&f<6||f>16||s.U[i*2]<-.5)continue;const x=s.P[j],y=s.P[j+1],z=s.P[j+2],c=s.C,key=(((Math.round(x/cell)+32)*64+Math.round(y/cell)+8)*64+Math.round(z/cell)+32)*32+c[k+3]+((c[k]>>5)*64+(c[k+1]>>5)*8+(c[k+2]>>5))*2**25+f*2**36+(s.U[i*2]>1.5?2**42:0),d=abs(x)+abs(z)*2+abs(y-1)
   let n=seen.get(key);if(n===undefined){n=o.n++;seen.set(key,n);if(n*3+3>o.P.length)for(const b of 'PNUCW')o[b]=twice(o[b]);far.push(-1);sum.push([0,0,0])}
   to[i]=n;const q=sum[n];q[0]+=s.N[k];q[1]+=s.N[k+1];q[2]+=s.N[k+2];if(d>far[n]){far[n]=d;for(let e=0;e<3;e++)o.P[n*3+e]=s.P[j+e];o.U[n*2]=s.U[i*2];o.U[n*2+1]=s.U[i*2+1];for(let e=0;e<4;e++){o.C[n*4+e]=c[k+e];o.W[n*4+e]=s.W[k+e]}}
  }
  sum.forEach((q,n)=>{const l=127/(len(q)||1);for(let e=0;e<3;e++)o.N[n*4+e]=q[e]*l});const once=new Set()
  for(let t=0;t<s.k;t+=3){const a=to[s.I[t]],b=to[s.I[t+1]],c=to[s.I[t+2]];if(a<0||b<0||c<0||a===b||b===c||c===a)continue;const l=min(a,b,c),h=max(a,b,c),key=(l*8192+a+b+c-l-h)*8192+h;if(once.has(key))continue;once.add(key);if(o.k+3>o.I.length)o.I=twice(o.I);o.I[o.k++]=a;o.I[o.k++]=b;o.I[o.k++]=c}
  return this.geometry(o)
 }
}
// ---- A rounded plan outline that changes with height: car bodies, cabins, vans, buses and trams are all cut from one.
// Stations run from the middle of the tail (0) round the left side to the middle of the nose (5): 0-1 tail, 1-2 corner,
// 2-3 side, 3-4 corner, 4-5 nose. A side station may also be given in metres as [x] or [x at the bottom, x at the top].
const shift=(q,e)=>typeof q==='number'?q+e:q.map(x=>x+e)
class Shell{
 constructor(o){
  const d={rr:.2,rf:.2,br:.04,bf:.04};for(const k of ['xr','xf','w','rr','rf','br','bf'])this[k]=curve(o[k]??d[k])
  this.belly=o.belly||0;this.lo=o.lo??0;this.hi=o.hi??1;this.zf=o.z||null;this.roof=o.roof||null;this.push=o.push||null;this.lim=o.lim||null;this.known=new Map()
 }
 // Everything about the outline at height h: half width, both ends with bow and corner radius (never reaching past the first window
 // or wheel arch, lim), and where the sides begin. Every row of a body asks for this many times, so it is remembered.
 level(h){
  let c=this.known.get(h);if(c)return c;const w=this.w(h),wc=w*(1-this.belly),end=nose=>{
   const x=(nose?this.xf:this.xr)(h);let bow=(nose?this.bf:this.br)(h),r=(nose?this.rf:this.rr)(h),b=0;if(this.lim){const d=max(.02,abs(this.lim[nose?1:0](h)-x));bow=min(bow,d*.5);r=min(r,d-bow)}
   let ys=wc-r;if(bow)for(let i=0;i<2;i++){b=Math.atan(2*bow*ys/(wc*wc));ys=wc-r*(1-sin(b))}
   return {x,bow,r,b,ys,s:nose?-1:1,sb:sin(b),cb:cos(b),in:bow*(ys/wc)*(ys/wc),cut:bow+r}
  }
  c={w,wc,tail:end(false),nose:end(true)};c.a=c.tail.x+c.tail.in+c.tail.r*c.tail.cb;c.b=c.nose.x-c.nose.in-c.nose.r*c.nose.cb;const e=c.tail.x+c.tail.cut,f=c.nose.x-c.nose.cut;c.mid=(e+f)/2;c.half=(f-e)/2
  if(this.known.size>4000)this.known.clear();this.known.set(h,c);return c
 }
 at(q,h){
  const c=this.level(h);let m=1,x,y=-1
  if(typeof q==='number'){
   let t=q;if(t<0){t=-t;m=-1}else if(t>5){t=10-t;m=-1}
   if(t<=2||t>=3){ // a bowed face running smoothly into a round corner
    const e=t<=2?c.tail:c.nose,u=t<=2?t:5-t;if(u<=1){y=e.ys*u;const k=y/c.wc;x=e.x+e.s*e.bow*k*k}else{const a=e.b+(PI/2-e.b)*(u-1);x=e.x+e.s*(e.in+e.r*(e.cb-cos(a)));y=e.ys+e.r*(sin(a)-e.sb)}
   }else x=c.a+(c.b-c.a)*(t-2)
  }else x=q.length>1?q[0]+(q[1]-q[0])*(h-this.lo)/(this.hi-this.lo):q[0]
  if(y<0){let u=0;if(this.belly)u=clamp((x-c.mid)/c.half,-1,1);y=c.w*(1-this.belly*u*u)}
  if(this.push)y+=this.push(x,h)*sat(y/c.w*1.4-.4)
  return [x,y*m,this.zf?this.zf(x,h,abs(y)):h]
 }
 side(q,h){ // normal of the wall alone
  const e=.006,k=(this.hi-this.lo)*e,a=this.at(shift(q,-e),h),b=this.at(shift(q,e),h),c=this.at(q,max(this.lo,h-k)),d=this.at(q,min(this.hi,h+k));return unit(cross(sub(d,c),sub(b,a)))
 }
 nrm(q,h){const n=this.side(q,h);if(!this.roof||h<this.hi-1e-6)return n;return unit(add(n,this.topN(q,1,true)))}
 // The lid: from the left edge (v 1) to the middle (v 0); roof(x,y) is its height and must meet the top of the wall.
 top(q,v){const e=this.at(q,this.hi),y=e[1]*v;return [e[0],y,this.roof(e[0],y)]}
 topN(q,v,bare){
  const s=typeof q==='number',k=s?clamp(q,.12,4.88):q,e=.012,a=this.top(shift(k,-e),v),b=this.top(shift(k,e),v),c=this.top(k,min(1,v+e)),d=this.top(k,v-e);let n=unit(cross(sub(b,a),sub(c,d)));if(n[2]<0)n=n.map(x=>-x);if(v<1||bare)return n;return unit(add(n,this.side(q,this.hi)))
 }
 // The wall between stations qs and heights hs (left half). foot[i] raises the start of a column, as over a wheel: its rows move up together, or, where painted
 // bands have to run on level (cut), whatever lies lower is taken off. inn > 0 draws the inner face.
 skin(m,qs,hs,{cell,foot,inn=0,set=0,uv,cut=false}={}){
  const e=hs.at(-1),H=(i,j)=>foot&&foot[i]>hs[0]?cut?max(foot[i],hs[j]):foot[i]+(e-foot[i])*(hs[j]-hs[0])/(e-hs[0]):hs[j],s=inn?-1:1
  m.grid(qs.length,hs.length,(i,j)=>{const p=this.at(qs[i],H(i,j));return inn||set?add(p,this.side(qs[i],H(i,j)),-inn-set):p},(i,j)=>{const n=this.nrm(qs[i],H(i,j));return [n[0]*s,n[1]*s,n[2]*s]},{cell,flip:!inn,uv})
 }
 lid(m,qs,vs,{cell,inn=0,mark=0}={}){const s=inn?-1:1;m.grid(qs.length,vs.length,(i,j)=>{const p=this.top(qs[i],vs[j]);p[2]-=inn;return p},(i,j)=>{const n=this.topN(qs[i],vs[j]);return [n[0]*s,n[1]*s,n[2]*s]},{cell,flip:!inn,uv:mark?(i,j)=>[mark,vs[j]]:null})}
 // A strip that follows the surface: door gaps, rubber seals, chrome mouldings. path is [[station, height]...]; thick > 0 gives it sides.
 line(m,path,w,{off=.0025,thick=0,mat=SEAL,lid=false,slim=true}={}){
  const n=path.length,P=path.map(p=>lid?this.top(p[0],p[1]):this.at(p[0],p[1])),N=path.map(p=>lid?this.topN(p[0],p[1]):this.side(p[0],p[1]));m.with(mat,()=>strip(m,P,N,w,off+thick,thick,slim?beneath(lid?this.cover:this.band?.(path[0][1])):0))
 }
 // A patch laid on the surface: f(u,v) gives station and height for u, v in 0-1.
 patch(m,nu,nv,f,{off=.004,mat,uv,skirt=true}={}){
  const P=(i,j)=>{const [q,h]=f(i/(nu-1),j/(nv-1)),p=this.at(q,h);return add(p,this.side(q,h),off)};m.with(mat||m.m,()=>{m.grid(nu,nv,P,(i,j)=>{const [q,h]=f(i/(nu-1),j/(nv-1));return this.side(q,h)},{flip:true,uv:(i,j)=>uv?uv(i/(nu-1),j/(nv-1)):OWN(i/(nu-1),j/(nv-1))})
   if(skirt&&off>.006){const e=[];for(let i=0;i<nu;i++)e.push([i/(nu-1),0]);for(let j=1;j<nv;j++)e.push([1,j/(nv-1)]);for(let i=nu-2;i>=0;i--)e.push([i/(nu-1),1]);for(let j=nv-2;j>=0;j--)e.push([0,j/(nv-1)])
    m.grid(e.length,2,(i,k)=>{const [q,h]=f(e[i][0],e[i][1]),p=this.at(q,h);return add(p,this.side(q,h),k?off:-.004)},null,{flip:true})}})
 }
 // Find the station on the nose (or tail) that lies y metres off the middle at height z.
 find(y,z,tail=false){
  let x=tail?this.xr(.5):this.xf(.5),h=z,q=0;const s=y<0?-1:1;y=abs(y)
  for(let k=0;k<3;k++){if(this.zf){const a=this.zf(x,this.lo),b=this.zf(x,this.hi);h=clamp((z-a)/(b-a),0,1)*(this.hi-this.lo)+this.lo}
   let a=tail?0:3,b=tail?2:5;for(let i=0;i<14;i++){const c=(a+b)/2,Y=this.at(c,h)[1];if(tail?Y<y:Y>y)a=c;else b=c}q=(a+b)/2;x=this.at(q,h)[0]}
  return [s<0?(tail?-q:10-q):q,h]
 }
}
// Strip along points P with surface normals N. A thin one carries its width, its curve (0 flat, 1 slight, 2 the steep edge) and what lies under it (beneath):
// from afar it is drawn one pixel wide, flat and paler, see slim(), because a line thinner than a pixel would break into dashes.
const beneath=b=>!b||b[3]===K.paint||b[3]===K.hull?-1:b[3]===K.paint2?-2:-100-((b[0]>>4)*256+(b[1]>>4)*16+(b[2]>>4)) // first paint, second paint, or a colour of its own
function strip(m,P,N,w,off,thick=0,under=-1){
 const n=P.length,D=P.map((_,i)=>unit(cross(N[i],sub(P[min(n-1,i+1)],P[max(0,i-1)])))),at=(i,k,o)=>add(add(P[i],D[i],k*w/2),N[i],o)
 const thin=under<0&&w<=.045,A=D.map(d=>d.map(x=>-x)),shiny=m.m[3]===K.chrome||m.m[3]===K.alu?1:0;if(thick<=.004){m.grid(n,2,(i,j)=>at(i,j?1:-1,off),i=>N[i],{uv:thin?(i,j)=>[under,shiny+w,j?D[i]:A[i]]:null});return}
 // a moulding or bumper has a rounded section: its light is one broad soft line, where a square bar would show edges thinner than a pixel
 const b=1-clamp(1.4*thick/w,.3,.6),S=[-1,-b,b,1],U=[-.94,-.40,.40,.94],V=[.34,.92,.92,.34];m.grid(n,4,(i,j)=>at(i,S[j],j%3?off:off-thick-.003),(i,j)=>thin?N[i]:add(D[i].map(x=>x*U[j]),N[i],V[j]),{uv:thin?(i,j)=>[under,(j%3?1:2)+w,j>1?D[i]:A[i]]:null})
}
// Sweeps an open or closed profile [[out, up]...] along points with outward directions O; every edge of the profile stays crisp.
function sweep(m,P,O,prof,{closed=false,mat}={}){
 const run=()=>{const c=prof.length-(closed?0:1);for(let k=0;k<c;k++){const a=prof[k],b=prof[(k+1)%prof.length],du=b[0]-a[0],dv=b[1]-a[1];m.grid(P.length,2,(i,j)=>{const q=j?b:a;return [P[i][0]+O[i][0]*q[0],P[i][1]+O[i][1]*q[0],P[i][2]+q[1]]},i=>[O[i][0]*dv,O[i][1]*dv,-du],{flip:true})}};mat?m.with(mat,run):run()
}
// ---- Lettering: one canvas for number plates, route boards, fleet numbers and painted words. All advertising is invented and generic.
const FACE={serif:"'HKSH Serif','Noto Serif CJK HK','Noto Serif CJK TC','Noto Serif HK','Songti TC',serif",sans:"'HKSH Sans','Noto Sans CJK HK','Noto Sans CJK TC','Noto Sans HK','PingFang HK',sans-serif",roman:"'HKSH Roman','HKSH Serif','Noto Serif CJK HK',Georgia,serif"}
const SHEET=2048,PLATES=[0,0,256,56,8],DIGITS=[0,456,96,128,10],BOARDS=[0,720,512,128,4]
const BLINDS=['1|跑馬地(上)|HAPPY VALLEY (UPPER)','5A|跑馬地(下)|HAPPY VALLEY (LOWER)','1|中環|CENTRAL','19|北角|NORTH POINT','8X|跑馬地(下)|HAPPY VALLEY (LOWER)','10|堅尼地城|KENNEDY TOWN','30|跑馬地|HAPPY VALLEY','|不載客|NOT IN SERVICE']
let ART={}
function artwork(engine){
 const k=(engine.tier.signs||2048)>=4096?1:.5,c=document.createElement('canvas');c.width=c.height=SHEET*k;const g=c.getContext('2d');g.scale(k,k);g.textBaseline='middle';const used=engine.signs?.used||{},r=rng(1922)
 const say=(str,x,y,size,{font='sans',weight=700,colour='#fff',align='center',wide=0,outline}={})=>{for(const q of str)used[font]?.add(q);g.font=`${weight} ${size}px ${FACE[font]}`;g.textAlign=align;const w=g.measureText(str).width;g.save();g.translate(x,y);if(wide&&w>wide)g.scale(wide/w,1);if(outline){g.strokeStyle=outline;g.lineWidth=size*.12;g.strokeText(str,0,0)}g.fillStyle=colour;g.fillText(str,0,0);g.restore()}
 // Plates: 32 with two letters and four figures, 16 of the early kind with figures only, 16 of the 1950s kind
 const L='ABCDEFGHJKLMNPRSTUVWXYZ',num=n=>String(floor(r()*n)+1)
 for(let i=0;i<64;i++){const x=i%8*256,y=floor(i/8)*56,t=i<32?L[floor(r()*22)]+L[floor(r()*22)]+' '+(1000+floor(r()*8900)):i<48?num(1900):(i<56?'HK ':'XX ')+(1000+floor(r()*8900));say(t,x+128,y+30,i<32?54:52,{weight:700,wide:236})}
 for(let d=0;d<10;d++){say(String(d),d*96+48,456+68,120,{font:'sans',weight:700,wide:84});say(String(d),d*96+48,584+68,122,{font:'roman',weight:700,wide:86})}
 // Destination blinds of buses
 BLINDS.forEach((b,i)=>{const x=i%4*512,y=720+floor(i/4)*128,[n,zh,en]=b.split('|');g.fillStyle='#0b0c0d';g.fillRect(x,y,512,128);const a=n?150:0;if(n)say(n,x+78,y+68,96,{wide:130});say(zh,x+a+(512-a)/2,y+48,62,{wide:340});say(en,x+a+(512-a)/2,y+101,31,{weight:600,wide:340})})
 const list=[],put=(key,w,h,fn)=>list.push([key,w,h,fn])
 const line=(key,str,{size=80,pad=12,back,...o}={})=>{g.font=`${o.weight||700} ${size}px ${FACE[o.font||'sans']}`;const w=Math.ceil(g.measureText(str).width)+pad*2;put(key,w,Math.ceil(size*1.16),(w,h)=>{if(back){g.fillStyle=back;g.fillRect(0,0,w,h)}say(str,w/2,h*.54,size,o)})}
 line('taxi','TAXI',{size:96});line('taxiDoor','的士 TAXI',{size:72})
 line('minibus','公共小型巴士  PUBLIC LIGHT BUS',{size:64});line('seats14','14 座位 SEATS',{size:52});line('seats16','16 座位 SEATS',{size:52})
 line('ambulance','AMBULANCE',{size:96});line('ambulanceZh','救護車',{size:120});line('ambulanceOld','救傷車  AMBULANCE',{size:84,font:'serif'})
 line('hospital','養和醫院',{size:110,font:'serif',weight:900});line('hospitalEn','HONG KONG SANATORIUM & HOSPITAL',{size:48,font:'roman',weight:700})
 line('goods','利民搬運',{size:100,font:'serif'});line('cmb','中華汽車  CHINA MOTOR BUS',{size:56,font:'roman'});line('lift','請勿靠近  KEEP CLEAR',{size:44})
 // Tram boards: painted gilt letters, roller blind, then white on black
 const board=(key,zh,en,o)=>put(key,512,120,(w,h)=>{g.fillStyle=o.back;g.fillRect(0,0,w,h);if(o.rim){g.strokeStyle=o.rim;g.lineWidth=5;g.strokeRect(7,7,w-14,h-14)}if(o.first){say(en,w/2,h*.31,40,{font:o.font,colour:o.ink,wide:450});say(zh,w/2,h*.68,54,{font:o.zh||o.font,colour:o.ink,wide:420})}else{say(zh,w*.30,h*.53,72,{font:o.zh||o.font,colour:o.ink,wide:230});say(en,w*.74,h*.53,40,{font:o.font,colour:o.ink,wide:220})}})
 board('tram22','跑馬地','HAPPY VALLEY',{back:'#5b1f16',ink:'#e3bf62',rim:'#c89d3e',font:'roman',zh:'serif',first:true})
 board('tram50','跑馬地','HAPPY VALLEY',{back:'#101211',ink:'#eeeade',font:'sans'});board('tram11','跑馬地','Happy Valley',{back:'#0a0b0c',ink:'#ffffff',font:'sans'});board('tramWest','堅尼地城','Kennedy Town',{back:'#0a0b0c',ink:'#ffffff',font:'sans'})
 put('crest',160,160,(w,h)=>{g.strokeStyle='#fff';g.lineWidth=7;g.beginPath();g.ellipse(w/2,h/2,w*.40,h*.45,0,0,7);g.stroke();g.lineWidth=2.5;g.beginPath();g.ellipse(w/2,h/2,w*.34,h*.39,0,0,7);g.stroke()})
 // Hoardings carried by trams of the 1950s to 1980s: generic goods, no real names
 const ad=(key,zh,en,back,ink,mark)=>put(key,512,150,(w,h)=>{g.fillStyle=back;g.fillRect(0,0,w,h);g.fillStyle=mark;g.beginPath();g.arc(h*.52,h*.5,h*.34,0,7);g.fill();g.fillStyle=back;g.beginPath();g.arc(h*.62,h*.42,h*.2,0,7);g.fill();say(zh,w*.62,h*.40,78,{font:'serif',weight:900,colour:ink,wide:330});say(en,w*.62,h*.82,30,{font:'roman',colour:ink,wide:330})})
 ad('ad1','上等紅茶','FINE BLACK TEA','#b3261e','#f4ead2','#e8b53a');ad('ad2','名貴絲綢','SILKS & SATINS','#e9e0c6','#1f3b63','#a83226');ad('ad3','合時鐘錶','CLOCKS & WATCHES','#1d3c5e','#f0e6cd','#d9a441');ad('ad4','新鮮果汁','FRESH FRUIT JUICE','#e2a12c','#7c1f17','#2f6b3c');ad('ad5','涼茶','HERBAL TEA','#2f5a3a','#f3ead0','#d7b24a');ad('ad6','縫衣機','SEWING MACHINES','#efe9da','#23211f','#8a2a21')
 line('big1','夏日',{size:150,weight:900});line('big2','好書',{size:150,font:'serif',weight:900});line('big3','清茶',{size:150,font:'serif',weight:900});line('big4','GOOD MORNING',{size:84,weight:800});line('big5','走得更遠',{size:104,weight:900})
 line('exit','EXIT 落車',{size:44});line('police','警察 POLICE',{size:56})
 // tall entries first, in rows
 let X=0,Y=984,row=0;for(const [key,w,h,fn] of list.sort((a,b)=>b[2]-a[2])){if(X+w>SHEET){X=0;Y+=row+4;row=0}if(Y+h>SHEET){console.warn('vehicle lettering sheet is full',key);continue}g.save();g.translate(X,Y);g.beginPath();g.rect(0,0,w,h);g.clip();fn(w,h);g.restore();ART[key]={u0:X/SHEET,v0:Y/SHEET,u1:(X+w)/SHEET,v1:(Y+h)/SHEET,aspect:w/h};X+=w+4;row=max(row,h)}
 const t=new T.CanvasTexture(c);t.flipY=false;t.premultiplyAlpha=true;t.colorSpace=T.SRGBColorSpace;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=min(8,engine.r.capabilities.getMaxAnisotropy());t.onUpdate=()=>{c.width=c.height=0};return t
}
// ---- Parts shared by many vehicles
const SKIN=['#cfa78c','#bd9479','#d8b199','#c49c82'],HAIR='#2a2521',HAIRS=[HAIR,HAIR,'#322821','#1f1b18','#5d5a57']
function wheel(m,x,y,r,w,{style='steel',steer=false,hub='#a3a6a8',spin=true}={}){
 const n=[22,16,10][m.q],s=w/2,A=(k,c,p,e=n,uv)=>m.with(typeof k==='string'?M(k,c):k,()=>m.lathe(p.map(v=>v&&[v[0]*r,v[1]*s]),e,{axis:'y',uv:uv&&((i,j)=>OWN(i/e,uv[j]))})),draw=()=>m.place({x,y,z:r,flip:y<0},()=>{
  if(style==='rail'){ // steel tyre with a flange on the inner side
   A('iron','#4a4038',[[.5,-1],[1.06,-1],null,[1.06,-1],[1.06,-.55],[1.0,-.4],[1,1],null,[1,1],[.84,1],null,[.84,1],[.8,.45],[.36,.3],[.3,.9],null,[.3,.9],[0,.9]]);return}
  if(m.q){const open=style==='spokes'||style==='wire',big=style==='truck'||style==='dual';m.q>1?A(TYRE,0,[[1,-1],[1,.7],null,[1,1],[.62,1]]):A(TYRE,0,[[1,-1],[1,.62],[.94,1],[.63,.9]],n,[2,1,.93,.64]);if(m.q<2&&!open)A(M('iron','#17181a'),0,[[0,-.7],[1,-1]]) // the wheel across the car shows its back
   // further off: a white-walled disc with its chrome cap, spokes before the dark, or a pressed disc with its holes
   if(m.q<2&&style==='cap'){A('coat',hub,[[.64,.72],[.60,.3],[.38,.2]]);A(CHROME,0,[[.40,.3],[.24,.74],[0,.8]],10)}
   else if(m.q<2&&style==='alloy'){A(M('iron','#2b2c2e'),0,[[.65,.7],[.58,.1],[0,.1]]);A('alu',hub,[[.67,.84],[.585,.62]]);A('alu',hub,[[.17,.6],[0,.68]],6);m.with(M('alu',hub),()=>{for(let i=0;i<10;i++){const a=(floor(i/2)+(i&1?.17:-.17))/5*TAU,u=[sin(a),cos(a)],p=(k,o)=>[(u[0]*k+u[1]*o)*r,.66*s,(u[1]*k-u[0]*o)*r];m.face([p(.61,-.065),p(.61,.065),p(.1,.07),p(.1,-.07)],[0,1,0])}})}
   else A(open?'wood':big?'iron':'alu',open?'#3a3026':hub,m.q>1?[[.64,.8],[0,.7]]:big?[[.64,.8],[.55,.1],[.36,style==='dual'?-.2:.8],[0,style==='dual'?.3:1.1]]:[[.64,.86],[.5,.3],[0,.8]],n,m.q>1||open?null:big?[.64,.55,.36,0]:[.64,.5,0]);return}
  A(TYRE,0,[[.8,-1],[.965,-.9],[1,-.66],[1,.66],[.965,.9],[.83,1.03],[.70,.93],[.645,.70]],n,[2.8,2.1,2,1,.965,.83,.70,.645])
  if(style==='spokes'||style==='wire'){const wood=style==='spokes',c=wood?12:m.q?12:20;A(wood?'wood':'chrome',wood?'#7a4f2c':'#8d8f90',[[.66,-.5],[.6,-.42],[.6,.42],[.66,.5]],n)
   A('iron',wood?'#54524e':'#5c5a56',[[0,-.9],[.12,-.9],null,[.12,-.9],[.12,.9],null,[.12,.9],[0,.95]],9)
   for(let i=0;i<c;i++){const a=i/c*TAU,b=wood?a:a+(i&1?.5:-.5);m.with(M(wood?'wood':'chrome',wood?'#7a4f2c':'#8d8f90'),()=>m.tube([[sin(a)*r*.1,wood?0:(i&2?.5:-.5)*s,cos(a)*r*.1],[sin(b)*r*.62,0,cos(b)*r*.62]],wood?[r*.052,r*.036]:.0035,wood?5:3))}return}
  A(M('iron','#17181a'),0,[[0,-.5],[.8,-1]])
  if(style==='cap'){A('coat',hub,[[.65,.62],[.61,.3],[.5,.14],[.4,.3],[.34,.34]]);A(CHROME,0,[[.4,.3],[.36,.58],[.2,.75],[0,.8]],16);return}
  if(style==='truck'){A('iron',hub,[[.65,.62],[.6,.1],[.44,.3],[.36,.86]],n,[.65,.6,.44,.36]);A('iron',hub,[[.36,.86],[.2,1.02],[.18,1.3],null,[.18,1.3],[0,1.34]]);return}
  if(style==='dual'){A('iron',hub,[[.65,.7],[.6,-.4],[.34,-.55],[.3,.1],[.2,.3]],n,[.65,.6,.34,.3,.2]);A('iron',hub,[[.2,.3],[0,.34]]);return}
  if(style==='alloy'&&!m.q){A(M('iron','#2b2c2e'),0,[[.65,.62],[.6,.05],[0,.05]]);A('alu',hub,[[.67,.8],[.61,.7],[.59,.3]]);A('alu',hub,[[.17,.1],[.16,.6],[0,.68]],9)
   for(let i=0;i<10;i++)m.with(M('alu',hub),()=>m.place({yaw:0},()=>{const a=(floor(i/2)+(i&1?.17:-.17))/5*TAU,u=[sin(a),0,cos(a)],v=[cos(a),0,-sin(a)],p=(k,o,h)=>[u[0]*k*r+v[0]*o*r,h*s,u[2]*k*r+v[2]*o*r];m.face([p(.61,-.058,.74),p(.61,.058,.74),p(.1,.06,.62),p(.1,-.06,.62)],[0,1,0]);m.face([p(.61,.058,.74),p(.61,.058,.2),p(.1,.06,.1),p(.1,.06,.62)],[v[0],0,v[2]]);m.face([p(.61,-.058,.2),p(.61,-.058,.74),p(.1,-.06,.62),p(.1,-.06,.1)],[-v[0],0,-v[2]])}));return}
  if(style==='cover'||style==='alloy'){A('alu',hub,[[.65,.66],[.62,.62],[.3,.5],[0,.6]]);if(!m.q)for(let i=0;i<9;i++){const a=i/9*TAU;m.with(M('iron','#2a2b2c'),()=>m.place({x:sin(a)*r*.47,y:s*.585,z:cos(a)*r*.47},()=>m.ball(0,0,0,.022,.003,.022,6,2)))}return}
  A('alu',hub,[[.65,.62],[.6,.28],[.47,.06],[.33,.2],[.2,.26]],n,[.65,.6,.47,.33,.2]);A('iron','#2c2e30',[[.2,.24],[.18,.42],[0,.46]],10)
 });spin?m.moves(steer?2:1,x,y,r,draw):draw()
}
// Round lamp on the nose (dir 1) or tail (dir -1).
function roundLamp(m,x,y,z,r,{dir=1,kind='head',rim=CHROME,deep=.03}={}){
 const n=[r<.06?10:16,8,6][m.q];m.place({x,y,z,yaw:dir<0?180:0},()=>{if(m.q<1)m.with(rim,()=>m.lathe([[r,-deep],[r*1.16,-.006],[r*.96,.013]],n,{axis:'x'}));{const L=m.q?[[r,.006],[0,r*.3]]:[[r,.006],[r*.7,r*.22],[0,r*.32]];m.with(M(kind),()=>m.lathe(L,n,{axis:'x',uv:(i,j)=>OWN(.5+.5*cos(i/n*TAU)*L[j][0]/r,.5+.5*sin(i/n*TAU)*L[j][0]/r)}))}})
}
// An oval or rounded rectangular panel on the nose or tail: lamps, grilles. p 2 is an oval, 8 nearly a rectangle.
function decal(m,s,cy,cz,ry,rz,{tail=false,p=2,n=16,off=.005,dome=0,mat,lean=0,skirt=true}={}){
 if(m.q){n=m.q>1?6:p>3?8:10;const A=range(0,TAU,n).map(a=>a+(p>3?PI/n:0)),e=2/p,sg=v=>Math.sign(v)*abs(v)**e,g=v=>{const [a,b]=s.find(v[0],v[1],tail),nn=s.side(a,b);return [add(s.at(a,b),nn,off+.002),nn]},C=g([cy,cz]),R=A.map(a=>g([cy+ry*sg(cos(a)),cz+rz*sg(sin(a))]));const L=(i,j)=>j?OWN(.5,.5):OWN(.5+.5*cos(A[i]),.5+.5*sin(A[i]));m.with(mat||m.m,()=>m.grid(n+1,2,(i,j)=>j?C[0]:R[i][0],(i,j)=>j?C[1]:R[i][1],{flip:tail,uv:mat?.[3]===K.iron?null:L}));return}
 const A=range(0,TAU,n),P=[],N=[],e=2/p,sg=v=>Math.sign(v)*abs(v)**e
 for(let i=0;i<=n;i++)for(let j=0;j<2;j++){const u=ry*sg(cos(A[i])),v=rz*sg(sin(A[i])),k=j?.6:1,[a,b]=s.find(cy+u*k+v*k*lean,cz+v*k,tail),nn=s.side(a,b);P.push(add(s.at(a,b),nn,off+(j?dome*.8:0)));N.push(nn)}
 const [a,b]=s.find(cy,cz,tail),cn=s.side(a,b),cp=add(s.at(a,b),cn,off+dome)
 m.with(mat||m.m,()=>{m.grid(n+1,3,(i,j)=>j<2?P[i*2+j]:cp,(i,j)=>j<2?(dome&&!j?add(N[i*2],unit(sub(P[i*2],cp)),.5):N[i*2+j]):cn,{flip:tail,uv:mat?.[3]===K.iron?null:(i,j)=>{const k=[.5,.3,0][j];return OWN(.5+k*sg(cos(A[i])),.5+k*sg(sin(A[i])))}});if(skirt&&off>.006)m.grid(n+1,2,(i,j)=>j?P[i*2]:add(P[i*2],N[i*2],-off-.004),null,{flip:tail})})
}
const plate=(m,x,z,w=.52,h=.11,rear=false,y=0)=>m.q<2&&m.place({x,y,z,yaw:rear?180:0},()=>{m.with(BLACK,()=>m.box(-.012,-w/2-.008,-h/2-.008,0,w/2+.008,h/2+.008,'b'));const u=m.m;m.use('plate',rear?'#f0c000':'#ffffff');m.face([[.003,-w/2,-h/2],[.003,w/2,-h/2],[.003,w/2,h/2],[.003,-w/2,h/2]],[1,0,0],[[0,1],[1,1],[1,0],[0,0]]);m.m=u})
// Person, seated (z = seat) or standing (z = hips). hands: two points to reach for. lite is for passengers behind glass, bare for short sleeves.
// The head is built in rows from the chin to the crown, with one column for the nose; the shader puts brow, eyes and mouth on it. brim: 1 all of it in the shade of a wide hat, 2 only the upper half.
const FACE_AT=[[-180,-122,-78,-46,-20,0,20,46,78,122,180],[-180,-105,-55,-20,0,20,55,105,180],[-180,-95,0,95,180]],HEAD_ROWS=[[0,.060,.040,.030,0],[.026,.079,.058,.060,.002],[.052,.082,.063,.076,.006],[.078,.079,.068,.086,.021],[.118,.076,.071,.095,.004],[.165,.083,.074,.098,0],[.205,.052,.056,.074,0],[.232,-.010,.002,.014,0]]
function headAt(m,x,z,skin,brim=0){
 const C=FACE_AT[m.q>1?2:m.q||m.few?1:0],R=m.q?m.q>1?[0,2,4,5,7].map(i=>HEAD_ROWS[i]):HEAD_ROWS.filter((_,i)=>i!==2&&i!==6):m.few?HEAD_ROWS.filter((_,i)=>i!==2&&i!==6):HEAD_ROWS
 m.with(M('skin',skin),()=>m.grid(C.length,R.length,(i,j)=>{const a=C[i]*PI/180,c=cos(a),[h,f,w,b,o]=R[j];return [x+(c>0?f*c**.85:b*c)+(C[i]?0:o),sin(a)*w,z+h]},null,{wrap:true,uv:(i,j)=>OWN(C[i]/360+.5,R[j][0]+brim*2)}))
}
// Hair is a second skin over the head; its lower edge runs from the brow over the ears to the neck, or to the shoulders.
const EDGE=curve([[0,.186],[36,.181],[50,.170],[64,.128],[74,.120],[88,.130],[104,.112],[118,.050],[140,.028],[180,.018]]),EDGE_LONG=curve([[0,.184],[36,.178],[52,.120],[68,.030],[90,-.018],[180,-.040]]),HAIR_AT=[[-180,-128,-106,-86,-64,-36,0,36,64,86,106,128,180],[-180,-148,-116,-88,-50,0,50,88,116,148,180],[-180,-95,0,95,180]],HEAD_F=curve(HEAD_ROWS.map(r=>[r[0],r[1]])),HEAD_W=curve(HEAD_ROWS.map(r=>[r[0],r[2]])),HEAD_B=curve(HEAD_ROWS.map(r=>[r[0],r[3]]))
function hairOn(m,x,z,colour,long){
 const C=HAIR_AT[m.q>1?2:m.q||m.few?1:0],T=m.q?[0,1,2]:[0,.5,1,2]
 m.with(M('cloth',colour),()=>m.grid(C.length,T.length,(i,j)=>{const a=C[i]*PI/180,c=cos(a),s=sin(a),e=(long?EDGE_LONG:EDGE)(abs(C[i])),h=T[j]>1?.236:mix(e,.205,T[j]),k=T[j]>1?0:.013+(j?.005:0),q=max(h,.03);return [x+(c>0?HEAD_F(q)*c**.85:HEAD_B(q)*c)+c*k,s*(HEAD_W(q)+k),z+h+(T[j]>1?.010:.004)]},null,{wrap:true}))
}
// A shoe from heel to toe: [forward, half width, height], and the ring round it.
const SHOE=[[-.074,.010,.018],[-.066,.031,.062],[-.028,.037,.088],[.024,.037,.078],[.078,.043,.052],[.128,.042,.036],[.162,.028,.026],[.176,.008,.012]],SHOE_RING=[[1,0],[.86,.66],[0,1],[-.86,.66],[-1,0],[1,0]]
const shoe=(m,[x,y,z],k=1,h=1)=>m.grid(6,SHOE.length,(i,j)=>[x+SHOE[j][0],y+SHOE[j][1]*SHOE_RING[i][0]*k,z-.072+SHOE[j][2]*SHOE_RING[i][1]*h],null,{wrap:true})
function figure(m,{x=0,y=0,z=0,yaw=0,lean=7,skin=SKIN[0],hair=HAIR,top='#d8d5cc',legs='#33363c',hat=null,hands=null,sit=true,walk=0,lite=m.q>0,cut=false,low=false,knees=!low,fine=false,perch=false,bare=false,long=false,turn=0,reach=0,crop=false,wheel=null,floor=null}={}){
 const n=m.q>1?4:m.q?5:lite?7:9,arm=m.q?3:lite?4:6,few=m.few;m.few=lite;let along=null
 // A driver: both hands close round the rim at ten and two. wheel is [forward, left, up, radius, tilt] from the seat; the body leans, the wheel does not.
 if(wheel){const [X,Y,Z,R,T]=wheel,a=.92,ct=cos(T*PI/180),st=sin(T*PI/180),L=(m.q?0:lean)*PI/180,into=(x,y,z)=>[x*cos(L)+z*sin(L),y,z*cos(L)-x*sin(L)];hands=[1,-1].map(s=>into(X+R*cos(a)*ct,Y+s*R*sin(a),Z+R*cos(a)*st));along=[1,-1].map(s=>into(-sin(a)*ct,s*cos(a),-sin(a)*st))}
 m.place({x,y,z,yaw},()=>{
  m.place({pitch:m.q?0:lean},()=>{
   m.with(M('cloth',top),()=>{const R=m.q?[[0,0,-.03,.13,.17],[0,0,.42,.115,.192],[0,0,.54,.08,.165],[-.004,0,.60,.05,.06]]:[[.01,0,-.03,.135,.175],[.004,0,.10,.118,.158],[.014,0,.33,.125,.178],[.002,0,.46,.108,.196],[-.004,0,.535,.088,.178],[-.006,0,.578,.064,.108],[-.006,0,.602,.054,.058]].filter((_,i)=>!low||i!==1&&i!==5);m.stack(R,n,!m.q,(i,j)=>OWN(i/n,R[j][2]))})
   const brim=hat==='cone'?1:hat==='topee'||hat==='straw'?2:0;m.with(M('skin',skin),()=>m.stack([[-.010,0,.56,.058,.058],[.006,0,.67,.052,.052]],m.q?3:lite?5:7,false,()=>OWN(0,brim===1?2:0)));const head=()=>m.place({z:-.018},()=>{headAt(m,.016,.655,skin,brim)
   if(hat!=='cone'||!m.q)hairOn(m,.016,.655,hair,long)
   if(hat==='cone')m.with(M('straw','#b3a27c'),()=>{const k=m.q?n+3:lite?12:22,P=m.q?[[.27,.815],[.13,.905],[0,.98]]:[[.10,.862],[.268,.812],[.270,.818],[.20,.866],[.12,.914],[.045,.958],[0,.976]];m.lathe(P,k,{uv:(i,j)=>OWN(i/k,P[j][0])})});else if(hat==='cap'||hat==='helmet'){m.with(M(hat==='cap'?'cloth':'coat',hat==='cap'?'#2b3a34':'#e8e6df'),()=>m.ball(.010,0,.822,.116,.103,.098,n+2,m.q?2:3,-.1,1));if(hat==='cap'&&m.q<1)m.with(BLACK,()=>m.pad(.075,-.07,.812,.175,.07,.827,.03,2))}
   else if(hat)m.with(M('canvas',hat==='straw'?'#d8c48e':'#cdbf9c'),()=>m.place({x:.012,z:hat==='straw'?-.006:.004},()=>m.lathe(hat==='straw'?m.q?[[.17,.845],[.095,.86],[0,.93]]:[[.08,.848],[.175,.842],[.107,.848],[.100,.92],[0,.925]]:m.q?[[.19,.825],[.12,.87],[0,.965]]:[[.09,.842],[.19,.82],[.128,.855],[.112,.92],[.05,.958],[0,.965]],n+3)))});turn?m.place({yaw:turn},head):head()
   if(!low||hands||!m.q)for(const s of [1,-1]){const h=hands?hands[s>0?0:1]:[.27,s*.075,.09],S=[0,s*.186,.50],E=hands?[mix(S[0],h[0],.42),s*.25,mix(S[2],h[2],.62)-.1]:[.05,s*.235,.23]
    if(m.q||low&&!hands){m.with(M('cloth',top),()=>m.tube([[-.004,s*.13,.525],[0,s*.192,.485],E],[.03,.054,.040],fine&&!m.q?5:3));m.with(M(bare?'skin':'cloth',bare?skin:top),()=>m.tube([E,h],[.038,.026],fine&&!m.q?5:3));continue}
    const W=blend(E,h,bare?.02:.80);m.with(M('cloth',top),()=>m.tube([[-.004,s*.125,.53],[0,s*.190,.495],blend(S,E,.5),E,...(bare?[]:[W])],bare?[.030,.053,.052,.049]:[.030,.053,.050,.042,.036],arm));m.with(M('skin',skin),()=>{m.tube([W,blend(E,h,.86),h],bare?[.037,.026,.030]:[.024,.026,.032],arm);if(!lite&&along){const t=along[s>0?0:1],b=unit(sub(E,h)),l=[-.047,-.039,-.022,-.011,0,.011,.022,.036,.044];m.tube(l.map(k=>add(h,t,k)),[.008,.028,.034,.031,.035,.031,.034,.028,.008],8);m.tube([add(add(h,b,.030),t,-.022),add(add(h,b,.036),t,.012),add(add(h,b,.024),t,.050)],[.012,.013,.009],5)}else if(!lite){const d=unit(sub(h,E));m.pad(h[0]-.02,h[1]-.036,h[2]-.022,h[0]+.062,h[1]+.036,h[2]+.022,.02,2,{under:true});m.tube([h,[h[0]+d[0]*.05+.02,h[1]-s*.045,h[2]+.012]],[.014,.010],4)}})}
  })
  if(knees)for(const s of [1,-1]){const leg=()=>m.with(M('cloth',legs),()=>{
   if(m.q||low){m.tube(perch?[[.02,s*.09,.02],[.33,s*.12,-.15],[.31,s*.12,-.60]]:sit?[[.02,s*.09,.03],[.43,s*.11,.04],[.47,s*.11,-.42]]:walk?[[0,s*.085,.02],[.05,s*.09,-.42],[0,s*.09,-.84]]:[[0,s*.085,.02],[0,s*.09,-.84]],sit||walk||perch?[.08,.06,.045]:[.08,.05],3);return}
   const H=sit?[.02,s*.09,.03]:[0,s*.080,.0],B=perch?[.33,s*.12,-.14]:sit?[.43,s*.11,.05]:[.03,s*.09,-.42],F=perch?[.30,s*.12,-.55]:sit?floor===null?[.47+reach,s*.11,-.36]:[.43+sqrt(max(.01,.176-(floor+.025)**2)),s*.11,floor+.075]:[-.01,s*.09,-.8];if(lite){m.tube([H,blend(H,B,.6),B],[sit?.085:.078,.072,.060],arm);m.tube([B,blend(B,F,.35),F],[.058,.056,.050],arm);m.with(M('leather','#241d19'),()=>shoe(m,F));return}
   // in one piece from the hip to the hem; a coolie rolls his trousers up and goes in straw sandals
   const R=sit?[.086,.080,.069,.066,.060,.055]:[.079,.074,.064,.061,.060,.056],L=[H,blend(H,B,.5),blend(H,B,.93),blend(B,F,.09),blend(B,F,crop?.24:.55),blend(B,F,crop?.42:.97)];m.tube(L,crop?[...R.slice(0,4),.064,.072]:R,8)
   if(crop)m.with(M('skin',skin),()=>{m.tube([blend(B,F,.36),blend(B,F,.56),blend(B,F,.85),F],[.044,.047,.033,.034],7);shoe(m,F,.92,.94)});m.with(crop?M('canvas','#a98f5a'):M('leather','#241d19'),()=>crop?shoe(m,[F[0],F[1],F[2]-.006],1.10,.24):shoe(m,F))});walk?m.moves(s>0?3:4,0,s*.085,0,leg):leg()}
 });m.few=few
}
// Bench or bucket seat with a leaning back.
function seat(m,x,y,z,w,{mat=M('leather','#4a4640'),h=.56,deep=.48,lean=14,head=false,thick=.12}={}){m.with(mat,()=>{m.pad(x-.05,y-w/2,z-thick,x+deep,y+w/2,z,.045,m.q?0:2);m.place({x:x-.02,y,z:z-.04,pitch:lean},()=>{m.pad(-.11,-w/2,0,.01,w/2,h,.045,m.q?0:2);if(head&&!m.q)m.pad(-.09,-.13,h+.03,-.01,.13,h+.2,.035,2)})})}
function steering(m,x,y,z,r=.19,tilt=62){m.place({x,y,z,pitch:tilt},()=>m.with(M('plastic','#3a3c40'),()=>{const a=range(0,TAU,m.q?8:22);m.tube(a.map(t=>[r*cos(t),r*sin(t),0]),.0145,m.q?4:6);if(!m.q){for(const e of [1,-1])m.tube([[-.01,e*.05,-.014],[.004,e*r*.6,-.012],[.012,e*r,0]],[.022,.015,.012],5);m.tube([[-.05,0,-.014],[-r,0,0]],[.022,.012],5);m.lathe([[.070,-.024],[.066,-.004],[.045,.006],[0,.009]],12);m.tube([[0,0,-.02],[0,0,-.20]],.032,7)}}))}
// Bumper or rail bar round one end of a shell; draw inside both().
function bar(m,s,qs,z,hgt,out,mat,{fat=.03}={}){
 const P=[],O=[];if(m.q)qs=qs.filter((_,i)=>!(i&1)||i===qs.length-1);for(const q of qs){const x=s.at(q,.5)[0],h=s.zf?(z-s.zf(x,0))/(s.zf(x,1)-s.zf(x,0)):z,p=s.at(q,h),n=s.side(q,h),l=sqrt(n[0]*n[0]+n[1]*n[1]);P.push([p[0],p[1],z]);O.push([n[0]/l,n[1]/l,0])}
 const k=hgt/2;sweep(m,P,O,m.q>1?[[out+fat*.6,-k],[out+fat*.6,k]]:m.q?[[-.02,-k],[out+fat*.6,-k*.8],[out+fat*.6,k*.8],[-.02,k]]:[[-.02,-k],[out-fat*.2,-k],[out+fat*.6,-k*.72],[out+fat,-k*.25],[out+fat,k*.25],[out+fat*.6,k*.72],[out-fat*.2,k],[-.02,k]],{mat})
}
// ---- Motor cars from about 1950 on: one builder, one recipe per car.
// Recipe: L tail and nose, W half width, wb wheelbase, r tyre, clear ground clearance; side, tail and nose are insets by relative
// height; top is the shoulder line and crown how much bonnet and boot rise in the middle; cab describes the glasshouse.
function car(m,c){
 const q=m.q,W=c.W,[xa,xb]=c.L,top=curve(c.top),g=c.clear??.19,low=curve(c.low||[[xa,g+.1],[xa+.45,g+.015],[xa+.9,g],[xb-.85,g],[xb-.35,g+.015],[xb,g+.06]]),cr=curve(c.crown),R=c.r,ra=c.arch||R+.05,ax=[-c.wb/2,c.wb/2]
 const W0=W-c.side.at(-1)[1],wing=c.wings?(x,y)=>{const f=smooth(.55,1.05,x)*(1-.55*smooth(1.6,xb-.05,x)),b=smooth(-.75,-1.2,x)*(1-.6*smooth(-1.6,xa+.05,x)),u=y/W0;return c.wings*(f+.8*b)*sin(PI*min(1,max(0,(1-u)/.40)))-c.wings*.55*(f+b)*Math.exp(-(((u-.52)/.10)**2))}:()=>0,lidZ=(x,y)=>top(x)+(y<W0?cr(x)*(1-(y/W0)**(c.arc||2.4))+wing(x,y):0)
 const body=new Shell({xr:c.tail.map(([h,i])=>[h,xa+i]),xf:c.nose.map(([h,i])=>[h,xb-i]),w:c.side.map(([h,i])=>[h,W-i]),rr:c.corner[0],rf:c.corner[1],br:c.bow[0],bf:c.bow[1],belly:c.belly||0,push:c.push,z:(x,h,y=9)=>{const a=low(x);return a+(lidZ(x,y)-a)*h},roof:(x,y)=>lidZ(x,abs(y)),lim:[()=>ax[0]-ra-.004,()=>ax[1]+ra+.004]})
 // columns: ends, wheel arches, and fillers between them
 const F=[[0,.45,.8,1,1.3,1.65,2],[0,.8,1.4,2],[0,1,2]][q],N=[14,9,3][q],qs=[...F],lo=F.map(()=>0),put=(x,l=0)=>{qs.push([x]);lo.push(l)},foot=x=>(R+sqrt(max(0,ra*ra-(x-(x<0?ax[0]:ax[1]))**2))-low(x))/(top(x)-low(x))
 const arch=xw=>{put(xw-ra);for(let i=0;i<=N;i++){const x=xw-ra*cos(PI*i/N);put(x,foot(x))}put(xw+ra)},gap=(a,b)=>{const n=max(1,Math.round((b-a)/[.34,.8,2.5][q]));for(let i=1;i<n;i++)put(mix(a,b,i/n))}
 arch(ax[0]);gap(ax[0]+ra,ax[1]-ra);arch(ax[1]);for(const t of [...F].reverse()){qs.push(5-t);lo.push(0)}
 const hs=[[0,.13,.35,.6,.82,.94,1],[0,.3,.62,.88,1],[0,.7,1]][q],k=c.cab,skirt=c.skirt&&M('plastic',c.skirt)
 const wr=k.w.at(-1),roofZ=(x,y)=>k.roofLine(x)+(y<wr?k.crown*(1-(y/wr)**2.4):0)
 const cab=new Shell({xr:k.tail.map((x,i)=>[i/(k.tail.length-1),x]),xf:k.nose.map((x,i)=>[i/(k.nose.length-1),x]),w:k.w.map((x,i)=>[i/(k.w.length-1),min(x,W0-.01)]),rr:k.corner[0],rf:k.corner[1],br:k.bow[0],bf:k.bow[1],belly:k.belly||0,z:(x,h,y=9)=>{const a=top(x)-.03;return a+(roofZ(x,y)-a)*h},roof:(x,y)=>roofZ(x,abs(y)),lim:[h=>mix(...k.panes[0][0],h)-.02,h=>mix(...k.panes.at(-1)[1],h)+.02]})
 const vb=clamp((k.w[0]-.03)/(W-c.side.at(-1)[1]),.5,.97),vs=(c.wings?[[1,.93,vb,.76,.64,.52,.38,.2,0],[1,vb,.72,.52,.3,0],[1,.8,.52,0]]:[[1,(1+vb)/2,vb,.66,.34,0],[1,vb,.5,0],[1,0]])[q],X=qs.map(t=>body.at(t,1)[0]),inA=k.tail[0]+.16,inB=k.nose[0]-.2
 m.use('paint')
 m.both(()=>{
  body.skin(m,qs,hs,{foot:lo,cell:(i,j)=>skirt&&j===0&&q<2?skirt:m.m})
  body.lid(m,qs,vs,{cell:(i,j)=>{const x=(X[i]+X[i+1])/2;return x>inA&&x<inB&&vs[j]<=vb+1e-6?null:m.m}})
  // wheel housings: a painted lip, then darkness
  if(q<2)for(const xw of ax){const e=range(0,PI,N).map(a=>[xw+ra*cos(a),R+ra*sin(a)]);e.unshift([e[0][0],max(low(e[0][0]),R-.12)]);e.push([e.at(-1)[0],max(low(e.at(-1)[0]),R-.12)]);const P=e.map(([x,z])=>body.at([x],(z-low(x))/(top(x)-low(x))))
   m.grid(e.length,2,(i,j)=>[P[i][0],P[i][1]+(j?.002:-.045),P[i][2]]);m.with(WELL,()=>m.grid(e.length,2,(i,j)=>[P[i][0],P[i][1]-(j?.045:.44),P[i][2]]))}
 })
 m.with(BLACK,()=>{const a=ax[0]+ra,b=ax[1]-ra,y=W-c.tw-.06;for(const [x0,x1,w] of [[xa+.25,a,y],[a,b,W-.12],[b,xb-.25,y]])m.box(x0,-w,g+.03,x1,w,g+.06,'u');for(const xw of ax)m.box(xw-ra,-W+(q>1?.3:q?.47:.42),g+.05,xw+ra,W-(q>1?.3:q?.47:.42),q?R+ra:top(xw)-.12,q?'dufb':'du')}) // no light falls through from one wheel to the other
 // glasshouse
 const pn=q>1?[[k.panes[0][0],k.panes.at(-1)[1]]]:k.panes,E=[[0,.5,.85],[0,.85],[0,.85]][q].filter(t=>t<k.bq-.05),cs=[...(q>1?[0]:E),k.bq,...(q?[]:[(k.bq+2)/2]),2],kind=cs.map(t=>typeof t==='number'&&t<k.bq-1e-6?1:0)
 for(const p of pn){cs.push(p[0]);kind.push(2);if(!q&&p[1][0]-p[0][0]>.75){cs.push([(p[0][0]+p[1][0])/2,(p[0][1]+p[1][1])/2]);kind.push(2)}cs.push(p[1]);kind.push(0)}
 cs.push(3);kind.push(0);if(!q){cs.push((3+k.wq)/2);kind.push(0)}cs.push(k.wq);for(const t of q>1?[0]:[...E].reverse()){kind.push(3);cs.push(5-t)}kind.push(0)
 const [g0,g1]=k.glass,ch=[[0,g0,k.rear||(g0+g1)/2,g1,(1+g1)/2,1],k.rear?[0,g0,k.rear,g1,1]:[0,g0,g1,1],[0,g0,g1,1]][q],rw=k.rear,isG=(i,j)=>kind[i]>0&&ch[j]>=g0-1e-6&&ch[j+1]<=g1+1e-6&&(kind[i]!==1||!rw||ch[j]>=rw-1e-6),see=q===0
 const upper=k.upper||m.m,pillar=k.pillar||upper;cab.band=()=>upper // taxis wear the colour of the roof down to the window sills
 m.both(()=>{
  if(!see){const x=(k.panes[0][0][0]+k.panes.at(-1)[1][0])/2,a=top(x)-.03,z=h=>a+(k.roofLine(x)-a)*h,view=pane(z(g0),z(g1));cab.skin(m,cs,ch,{cell:(i,j)=>isG(i,j)?GLASS:null,uv:()=>view})}
  cab.skin(m,cs,ch,{cell:(i,j)=>isG(i,j)?null:kind[i]===0&&typeof cs[i]!=='number'&&typeof cs[i+1]!=='number'&&ch[j]>=g0-1e-6&&ch[j+1]<=g1+1e-6?pillar:ch[j]>=g0-1e-6?upper:m.m})
  cab.lid(m,cs,[[1,.85,.5,0],[1,.65,0],[1,0]][q],{cell:()=>k.roof||m.m})
  if(see){
   m.with(GLASS,()=>m.pane(()=>cab.skin(m,cs,ch,{cell:(i,j)=>isG(i,j)?GLASS:null})))
   m.inside(()=>{m.with(M('plastic',c.trim||'#8d8878'),()=>{cab.skin(m,cs,ch,{inn:.035,cell:(i,j)=>isG(i,j)?null:m.m});cab.lid(m,cs,[1,.6,0],{inn:.045})});m.with(M('plastic',c.lining||c.trim||'#8d8878'),()=>{body.skin(m,qs.map((t,i)=>typeof t==='number'?null:t).filter(t=>t&&t[0]>inA-.1&&t[0]<inB+.1),[.35,1],{inn:.075})})})
  }
  if(q<2){ // rubber or bright metal round the glass
   const s=k.trim?M(...k.trim):SEAL,w=k.trimW||.022,o=q?.005:.004,neat=k.pillar&&s[3]===K.chrome,L=(p,t=s,v=w)=>cab.line(m,p,v,{off:o,mat:t,slim:t[3]===K.chrome})
   // black pillars: one bright line round all side windows, and plain rubber round the big screens
   if(neat){const a=pn[0],b=pn.at(-1);for(const h of [g0,g1])L(pn.flatMap(p=>[[p[0],h],[p[1],h]]));for(const x of [a[0],b[1]])L([[x,g0],[x,(g0+g1)/2],[x,g1]])}
   else for(const p of pn){L([[p[0],g0],[p[1],g0]]);L([[p[0],g1],...(p[1][1]-p[0][1]>.7?[[[mix(p[0][0],p[1][0],.5),mix(p[0][1],p[1][1],.5)],g1]]:[]),[p[1],g1]]);L([[p[0],g0],[p[0],(g0+g1)/2],[p[0],g1]]);L([[p[1],g0],[p[1],(g0+g1)/2],[p[1],g1]])}
   const fr=[k.wq,...(q?[4,4.5,5]:[4.15,4.5,5]).filter(t=>t>k.wq+.05)],bk=[...[0,.5,.85].filter(t=>t<k.bq-.05),k.bq],t2=neat?SEAL:s,w2=neat?.022:w;for(const h of [g0,g1])L(fr.map(t=>[t,h]),t2,w2);for(const h of [rw||g0,g1])L(bk.map(t=>[t,h]),t2,w2);L([[k.wq,g0],[k.wq,.5],[k.wq,g1]],t2,w2);L([[k.bq,rw||g0],[k.bq,.6],[k.bq,g1]],t2,w2)
  }
 })
 if(q>1)m.both(()=>{for(let i=1;i<k.panes.length;i++){const a=k.panes[i-1][1],b=k.panes[i][0];cab.line(m,[[a.map((v,j)=>(v+b[j])/2),g0],[a.map((v,j)=>(v+b[j])/2),g1]],.07,{off:.012,mat:pillar})}})
 if(q<2){ // seams, handles and strips; further off the same lines with fewer bends
  const sm=(p,o={})=>body.line(m,p,q?.010:.007,{off:q?.004:.0016,mat:M('rubber','#0d0d0e'),...o}),lineX=(x,h0,h1,b=0)=>sm(range(0,1,q?3:8).map(t=>{const h=mix(h0,h1,t);return [[typeof x==='function'?x(h):x+b*sin(PI*t)],h]}))
  m.both(s=>{
   for(const d of c.doors)lineX(d,c.doorLow||.1,1)
   if(c.doors.length>1)sm(range(c.doors.at(-1),c.doors[0],q?5:14).filter(x=>x>ax[0]+ra).map(x=>[[x],c.doorLow||.1]))
   // the gaps beside bonnet and boot lid run out just before the outline of the body curves in
   const last=(v,nose)=>{let a=nose?3:0,b=nose?5:2;for(let i=0;i<12;i++){const t=(a+b)/2;if(body.at(t,1)[1]>v*W0===nose)a=t;else b=t}return body.at(a,1)[0]+(nose?-.03:.03)}
   const f=c.hood||[k.nose[0]+.1,xb-.18,.9];sm(range(f[0],min(f[1],last(f[2],true)),q?4:9).map(x=>[[x],f[2]]),{lid:true});if(c.boot)sm(range(c.boot[0],max(c.boot[1],last(c.boot[2],false)),q?2:6).map(x=>[[x],c.boot[2]]),{lid:true})
   for(const x of c.handles||[]){const h=c.handleH||.86,p=body.at([x],h),n=body.side([x],h);if(q){body.line(m,[[[x-.08],h],[[x+.08],h]],.026,{off:.016,mat:c.handle==='paint'?m.m:CHROME});continue}m.with(c.handle==='paint'?m.m:CHROME,()=>m.place({x,y:p[1]+n[1]*.012,z:p[2]},()=>{m.pad(-.09,-.012,-.012,.09,.014,.012,.01,2)}));m.with(BLACK,()=>m.place({x,y:p[1]+.001,z:p[2]},()=>m.box(-.075,-.01,-.02,.075,.003,.02,'r')))}
   for(const [h,w,a,b,mt] of c.strips||[]){const cut=ax.map(x=>{const z=mix(low(x),top(x),h)-R-w/2;return z<ra?[x-sqrt(ra*ra-z*z)-.02,x+sqrt(ra*ra-z*z)+.02]:[]}).flat(),P=[a,...cut,b];for(let i=0;i<P.length;i+=2)if(P[i+1]-P[i]>.08)body.line(m,range(P[i],P[i+1],max(2,Math.round((P[i+1]-P[i])*(q?1.5:4))+1)).map(x=>[[x],h]),w,{...(q?{off:.008}:{thick:.009}),mat:mt?M(...mt):CHROME})}
  })
  if(!q)m.inside(()=>inside(m,c,top)) // under a roof the lamps of the street hardly reach
 }
 for(const s of [1,-1])ax.forEach((x,i)=>wheel(m,x,s*(W-c.tw/2-(c.tuck??.035)),R,c.tw,{style:c.wheel||'steel',hub:c.hub,steer:i===1}))
 c.face?.(m,body,cab,c);c.extra?.(m,body,cab,c);m.shells={body,cab,panes:k.panes,arch:[ax[0]-ra,ax[1]+ra]}
 return m
}
// Seats, dashboard, wheel and driver of a right-hand-drive car.
function inside(m,c,top){
 const k=c.cab,s=c.seats||{},z=s.z??.53,xf=s.front??.12,xr=s.rear??-.78,w=c.W-.16,mt=M(...(s.mat||['leather','#4b4741'])),y=c.W*.44,xd=k.nose[0]-.12
 m.with(M('cloth','#2c2a28'),()=>m.face([[k.tail[0],-w,.3],[k.nose[0],-w,.3],[k.nose[0],w,.3],[k.tail[0],w,.3]]))
 // the wheel stands an arm's length before the driver, clear of the dashboard behind it
 const zd=top(xd)-.02,fx=xf+.06,xw=min(xd-.2,fx+.38),xq=max(xd-.42,xw+.13),zw=clamp(zd+.02,z+.32,z+.41);m.with(M('plastic',s.dash||'#2b2b2b'),()=>{m.pad(xq,-w-.03,zd-.26,xd+.12,w+.03,zd,.06,2);m.pad(xq-.05,-y-.2,zd-.1,xq+.15,-y+.2,zd+.05,.04,2)})
 if(s.bench)seat(m,xf,0,z,w*1.9,{mat:mt});else for(const e of [1,-1])seat(m,xf,e*y,z,.5,{mat:mt,head:s.head,lean:16});seat(m,xr,0,z+.02,w*1.85,{mat:mt,head:s.head&&!s.van,h:s.head?.62:.5})
 steering(m,xw,-y,zw,.185,64)
 m.moves(17,0,0,0,()=>figure(m,{x:fx,y:-y,z,lean:14,skin:SKIN[s.who||0],top:s.shirt||'#cfd2cf',hat:s.hat,wheel:[xw-fx,0,zw-z,.185,64],floor:.3-z}))
 m.moves(30,0,0,0,()=>figure(m,{x:xr+.08,y:y*.9,z:z+.02,lean:14,skin:SKIN[1],top:'#7d8791',lite:true,floor:.28-z}));m.moves(31,0,0,0,()=>figure(m,{x:xf+.05,y,z,lean:13,skin:SKIN[2],top:'#a34d42',lite:true,floor:.3-z}))
}
const roofLine=p=>curve(p)
// Rack on the roof with two suitcases and a bundle under a strap.
function rack(m,x0,x1,w,z){if(m.q>1)return;m.moves(18,0,0,0,()=>{const R=m.q?4:5;m.with(M('chrome','#a7aaab'),()=>{for(const y of [w,-w])m.tube([[x0,y,z+.07],[x1,y,z+.07]],.011,R);for(const x of m.q?[x0,x1]:range(x0,x1,4)){m.tube([[x,-w,z+.07],[x,w,z+.07]],.009,R);if(!m.q)for(const y of [w,-w])m.tube([[x,y,z+.07],[x,y*1.04,z-.03]],.008,4)}})
 const X=(x0+x1)/2;m.with(M('leather','#5b3a22'),()=>m.pad(X-.42,-.36,z+.085,X-.02,.24,z+.255,.03,2));m.with(M('leather','#2f3a3a'),()=>m.pad(X+.02,-.30,z+.085,X+.34,.34,z+.225,.03,2));m.with(M('canvas','#a99368'),()=>m.tube([[X-.36,-.30,z+.31],[X-.34,0,z+.33],[X-.36,.22,z+.31]],[.06,.075,.055],m.q?5:9,true));if(!m.q)m.with(M('leather','#1f1712'),()=>{for(const y of [-.18,.10])m.tube([[X-.44,y,z+.08],[X-.43,y,z+.27],[X-.01,y,z+.262],[X-.01,y,z+.08]],.007,4)})})}
const mirrors=(m,x,y,z,mt)=>{if(m.q<2)for(const s of [1,-1])m.place({x,y:s*y,z,flip:s<0},()=>{m.with(mt||m.m,()=>{m.pad(-.06,.03,-.02,.07,.2,.12,.045,2,{under:true});m.box(-.02,-.06,-.02,.03,.06,.01)});m.with(M('chrome','#aab4ba'),()=>m.face([[-.062,.18,0],[-.062,.05,0],[-.062,.05,.1],[-.062,.18,.1]],[-1,0,0]))})}
const wipers=(m,s,x,h)=>{if(!m.q)for(const y of [.05,-.52]){const a=s.find(y+.02,s.zf(x,.06)),b=s.find(y+.5,s.zf(x,.14)),p=t=>{const u=[mix(a[0],b[0],t),mix(.05,.12,t)];return add(s.at(...u),s.side(...u),.014)};m.with(BLACK,()=>m.tube([p(0),p(.5),p(1)],.006,4))}}
const CARS={}
// British family saloon of about 1950: full front wings, high rounded cabin, small rear window (the cars on the 1956 photograph).
CARS.sedan50={W:.785,wings:.05,L:[-2.02,2.02],wb:2.46,r:.325,tw:.155,clear:.2,arch:.365,wheel:'cap',hub:'#d9d5c8',trim:'#a89c84',
 side:[[0,.09],[.12,.035],[.35,.004],[.55,0],[.75,.022],[.9,.07],[1,.135]],tail:[[0,.12],[.15,.03],[.4,0],[.65,.03],[.85,.13],[1,.27]],nose:[[0,.1],[.15,.02],[.4,0],[.65,.02],[.85,.09],[1,.21]],
 corner:[.42,.40],bow:[.12,.1],belly:.035,arc:2.2,top:[[-2.02,.80],[-1.7,.86],[-1.2,.93],[-.5,.965],[.7,.955],[1.3,.90],[1.7,.83],[2.02,.76]],crown:[[-2.02,0],[-1.6,.05],[-1.1,.09],[.7,.12],[1.4,.13],[1.75,.09],[2.02,0]],
 cab:{tail:[-1.52,-1.36,-1.2,-1.07,-.93],nose:[.82,.70,.56,.42,.26],w:[.65,.645,.62,.575,.50],corner:[[[0,.30],[.5,.26],[1,.17]],.15],bow:[.09,.1],belly:.05,crown:.08,roofLine:roofLine([[-1.0,1.36],[-.6,1.435],[-.1,1.465],[.3,1.42]]),panes:[[[-.96,-.62],[-.83,-.55]],[[-.78,-.5],[-.09,-.07]],[[.01,.01],[.66,.26]]],glass:[.14,.8],rear:.42,bq:.72,wq:3.6,trim:['chrome','#c9ccce'],trimW:.016},
 doors:[.72,-.04,-.86],handles:[.1,-.62],handleH:.86,strips:[[.72,.016,-1.2,1.55]],boot:[-1.62,-1.95,.72],hood:[.95,1.86,.66],seats:{front:.02,rear:-.62,z:.46,bench:true,mat:['leather','#7a3f2b'],dash:'#5a4a36'},
 face(m,b){
  for(const s of [1,-1]){const p=b.at(...b.find(s*.555,.69));m.with(M('paint'),()=>m.place({x:p[0]+.02,y:s*.555,z:.69},()=>m.lathe([[.15,-.34],[.135,-.2],[.112,-.05],[.1,.0]],m.q?9:16,{axis:'x'})));roundLamp(m,p[0]+.025,s*.555,.69,.088);const u=b.at(...b.find(s*.5,.5));roundLamp(m,u[0]+.0,s*.52,.5,.035,{kind:'amber'})
   const t=b.at(...b.find(s*.6,.62,true));roundLamp(m,t[0],s*.6,.62,.045,{dir:-1,kind:'tail'})}
  decal(m,b,0,.62,.34,.13,{p:3.2,off:.012,mat:CHROME});decal(m,b,0,.62,.315,.108,{p:3.2,off:.014,mat:M('iron','#1a1b1c'),skirt:false})
  if(m.q<1)for(let i=-3;i<=3;i++){const z=.62+i*.032,w=.30*sqrt(max(.1,1-(i/4.2)**2));m.with(CHROME,()=>m.tube(range(-w,w,4).map(y=>add(b.at(...b.find(y,z)),[.024,0,0])),.0065,4))}
  m.both(()=>{bar(m,b,[2.985,3.15,3.4,3.7,4,4.5,5],.39,.1,.05,CHROME);bar(m,b,[0,.5,1,1.3,1.6,1.85,2.015],.4,.1,.05,CHROME)})
  plate(m,b.at(5,.3)[0]+.097,.385);plate(m,b.at(...b.find(0,.52,true))[0]-.022,.52,.52,.11,true);if(m.q<2){ // on the bumper in front and on the boot, wherever this body ends
  b.line(m,range(.95,1.86,6).map(x=>[[x],0]),.02,{lid:true,thick:.012,mat:CHROME});m.with(CHROME,()=>{m.place({x:.62,y:-.8,z:1.02},()=>{m.tube([[0,.04,-.12],[0,-.06,0]],.007,4);m.ball(0,-.08,.03,.02,.06,.05,8,4)})})}},
 extra(m,b,k){wipers(m,k,.8);rack(m,-.78,.10,.46,1.485)}}
// Fastback of the same years.
CARS.fast50={...CARS.sedan50,W:.8,L:[-2.1,2.12],wb:2.55,hub:'#5b5f60',trim:'#6f6a60',top:[[-2.1,.74],[-1.7,.86],[-1.2,.95],[-.5,.98],[.7,.965],[1.3,.90],[1.75,.82],[2.12,.74]],crown:[[-2.1,0],[-1.7,.1],[-1.2,.12],[.7,.13],[1.45,.13],[1.8,.09],[2.12,0]],
 cab:{...CARS.sedan50.cab,tail:[-1.95,-1.72,-1.47,-1.2,-.92],w:[.66,.655,.63,.58,.5],corner:[[[0,.4],[.5,.32],[1,.18]],.15],bow:[.16,.1],roofLine:roofLine([[-1.3,1.3],[-.8,1.42],[-.1,1.475],[.3,1.42]]),panes:[[[-1.1,-.64],[-.86,-.56]],[[-.8,-.5],[-.1,-.08]],[[.0,.0],[.66,.26]]],glass:[.16,.8],rear:.5,bq:.6},boot:null,hood:[.95,1.94,.66]}
// Large pre-war-style limousine shape kept for doctors and officials: the same bones, longer and squarer.
CARS.big50={...CARS.sedan50,W:.86,L:[-2.4,2.36],wb:2.86,r:.345,arch:.39,tw:.17,hub:'#24282a',side:[[0,.08],[.12,.03],[.35,.004],[.55,0],[.75,.015],[.9,.05],[1,.11]],corner:[.38,.36],
 top:[[-2.4,.84],[-2.0,.9],[-1.4,.95],[-.5,.985],[.8,.975],[1.5,.93],[2.0,.86],[2.36,.79]],crown:[[-2.4,0],[-1.9,.05],[-1.3,.08],[.8,.12],[1.6,.12],[2.05,.08],[2.36,0]],
 cab:{...CARS.sedan50.cab,tail:[-1.66,-1.52,-1.38,-1.26,-1.13],nose:[.95,.84,.70,.56,.42],w:[.735,.725,.695,.65,.58],corner:[[[0,.28],[.5,.24],[1,.16]],.15],roofLine:roofLine([[-1.2,1.44],[-.8,1.5],[-.1,1.52],[.45,1.47]]),panes:[[[-1.16,-.84],[-.98,-.78]],[[-.92,-.74],[-.1,-.08]],[[0,0],[.8,.4]]]},doors:[.84,-.05,-.98],handles:[.12,-.72],strips:[[.66,.018,-1.5,1.9]],boot:[-1.75,-2.3,.72],hood:[1.08,2.2,.66],seats:{front:.1,rear:-.85,z:.52,bench:true,mat:['leather','#43392f']},
 face(m,b,k,c){CARS.sedan50.face.call(c,m,b,k,c)}}
// Family saloon of the 1970s: flat sides, chrome strip bumpers, twin lamps.
CARS.sedan70={W:.81,L:[-2.16,2.1],wb:2.56,r:.305,tw:.165,clear:.19,arch:.35,wheel:'steel',hub:'#b9bcbd',trim:'#77705f',
 side:[[0,.06],[.12,.02],[.4,0],[.66,.004],[.72,.016],[.9,.035],[1,.075]],tail:[[0,.12],[.14,.03],[.4,.02],[.6,0],[.9,.04],[1,.1]],nose:[[0,.13],[.14,.05],[.4,.03],[.62,.02],[.85,0],[1,.08]],corner:[.13,.12],bow:[.05,.06],belly:.018,arc:3.2,
 top:[[-2.16,.86],[-1.5,.9],[-.9,.91],[.9,.875],[1.6,.83],[2.1,.775]],crown:[[-2.16,.0],[-1.9,.03],[1,.05],[1.8,.045],[2.1,0]],
 cab:{tail:[-1.52,-1.34,-1.16,-.99],nose:[.96,.76,.54,.32],w:[.735,.71,.67,.60],corner:[.12,.1],bow:[.08,.08],belly:.03,crown:.05,roofLine:roofLine([[-1.05,1.33],[-.5,1.375],[0,1.375],[.34,1.335]]),panes:[[[-1.2,-.98],[-1.0,-.9]],[[-.96,-.86],[-.2,-.2]],[[-.12,-.12],[.82,.24]]],glass:[.1,.85],bq:1.25,wq:3.55,roof:M('paint2'),upper:M('paint2'),trim:['chrome','#c4c7c9'],trimW:.014},
 doors:[.84,-.16,-1.0],handles:[-.02,-.88],strips:[[.6,.018,-2.0,1.95]],boot:[-1.62,-2.1,.86],hood:[1.05,2.02,.88],seats:{front:.0,rear:-.76,z:.41,bench:true,mat:['leather','#33302c']},
 face(m,b){
  m.both(()=>{bar(m,b,[2.95,3.1,3.5,4,4.5,5],.46,.1,.05,CHROME);bar(m,b,[0,.5,1,1.5,1.9,2.06],.46,.1,.05,CHROME)})
  decal(m,b,0,.66,.72,.082,{p:9,off:.008,mat:M('iron','#17191a')});for(const s of [1,-1])for(const y of [.60,.445]){const p=b.at(...b.find(s*y,.66));roundLamp(m,p[0]+.008,s*y,.66,.066)}
  if(m.q<1)for(let i=-2;i<=2;i++)m.with(CHROME,()=>m.tube(range(-.34,.34,2).map(y=>add(b.at(...b.find(y,.66+i*.028)),[.016,0,0])),.005,4))
  for(const s of [1,-1]){decal(m,b,s*.56,.68,.17,.06,{tail:true,p:8,off:.01,mat:M('tail')});if(m.q<2)decal(m,b,s*.69,.68,.04,.05,{tail:true,p:6,off:.014,mat:M('amber')});const u=b.at(...b.find(s*.55,.4));if(m.q<1)m.with(M('amber'),()=>m.pad(u[0]-.02,s*.55-.07,.36,u[0]+.02,s*.55+.07,.395,.01,1))}
  plate(m,2.115,.36);plate(m,-2.18,.62,.52,.11,true)},
 extra(m,b,k,c){wipers(m,k,.9);if(!m.q)for(const s of [1,-1])m.with(CHROME,()=>m.place({x:1.35,y:s*.74,z:.86,flip:s<0},()=>{m.tube([[0,0,0],[-.03,.02,.13]],.007,4);m.ball(-.02,.02,.17,.022,.07,.045,8,4)}));taxiSign(m,-.28,1.415,c)}}
function taxiSign(m,x,z){if(m.q>1)return;m.moves(10,0,0,0,()=>{m.with(M('taxi','#f3efe2'),()=>m.pad(x-.07,-.19,z,x+.07,.19,z+.135,.03,2));const e=ART.taxi;m.word(e,[x+.0715,-.16,z+.015],[0,.32,0],[0,0,.1],'#c0171c',4);m.word(e,[x-.0715,.16,z+.015],[0,-.32,0],[0,0,.1],'#c0171c',4)})}
// The upright three-box saloon that most taxis were from the late 1980s on.
CARS.crown={W:.8475,L:[-2.47,2.225],wb:2.785,r:.317,tw:.19,clear:.18,arch:.365,wheel:'steel',hub:'#8d9092',trim:'#6e6a62',skirt:null,
 side:[[0,.055],[.1,.02],[.3,.004],[.55,0],[.8,.01],[.93,.026],[1,.052]],tail:[[0,.15],[.1,.05],[.2,.0],[.44,.0],[.5,.05],[.9,.065],[1,.12]],nose:[[0,.13],[.1,.04],[.2,0],[.44,0],[.5,.05],[.82,.065],[1,.13]],corner:[.17,.17],bow:[.05,.07],belly:.014,arc:3.4,
 top:[[-2.47,.955],[-2.2,.985],[-1.6,.985],[-.2,.955],[.95,.93],[1.6,.875],[2.05,.79],[2.225,.755]],crown:[[-2.47,0],[-2.2,.03],[-1.7,.04],[1,.05],[1.7,.05],[2.05,.03],[2.225,0]],
 cab:{tail:[-1.72,-1.53,-1.33,-1.12],nose:[1.03,.82,.59,.34],w:[.785,.755,.71,.635],corner:[.13,.12],bow:[.08,.09],belly:.03,crown:.05,roofLine:roofLine([[-1.15,1.42],[-.6,1.465],[0,1.465],[.36,1.42]]),panes:[[[-1.34,-1.06],[-1.1,-.98]],[[-1.06,-.94],[-.17,-.17]],[[-.09,-.09],[.88,.26]]],glass:[.09,.86],bq:1.3,wq:3.5,roof:M('paint2'),upper:M('paint2')},
 doors:[.92,-.13,-1.06],handles:[.0,-.94],handle:'paint',boot:[-1.8,-2.42,.88],hood:[1.12,2.08,.9],strips:[[.5,.03,-2.2,2.0,['plastic','#26282a']]],seats:{front:.06,rear:-.86,z:.48,head:true,mat:['leather','#8b877d'],dash:'#3a3a39',who:1},
 face(m,b){
  for(const s of [1,-1]){decal(m,b,s*.60,.675,.165,.075,{p:7,off:.008,dome:.004,mat:M('head')});if(m.q<2)decal(m,b,s*.79,.675,.03,.07,{p:5,off:.01,mat:M('amber')});decal(m,b,s*.60,.76,.17,.085,{tail:true,p:7,off:.008,mat:M('tail')});if(m.q<2)decal(m,b,s*.47,.76,.045,.075,{tail:true,p:7,off:.013,mat:M('amber')})}
  decal(m,b,0,.68,.40,.066,{p:8,off:.006,mat:CHROME});decal(m,b,0,.68,.375,.05,{p:8,off:.009,mat:M('iron','#1b1c1d'),skirt:false});decal(m,b,0,.33,.52,.055,{p:8,off:.004,mat:BLACK,skirt:false})
  if(!m.q)for(let i=-7;i<=7;i++){const p=b.at(...b.find(i*.048,.68));m.with(CHROME,()=>m.box(p[0]+.004,i*.048-.005,.635,p[0]+.018,i*.048+.005,.725,'bd'))}
  m.both(()=>{if(m.q<2)for(const a of [[2.9,3.1,3.4,3.7,4,4.5,5],[0,.5,1,1.3,1.6,1.9,2.1]])b.line(m,a.map(t=>[t,.36]),.045,{thick:.012,mat:BLACK})})
  plate(m,2.235,.5);plate(m,-2.475,.62,.52,.11,true)},
 extra(m,b,k,c){wipers(m,k,.98);mirrors(m,.78,.80,.95,M('plastic','#2a2b2c'));taxiSign(m,-.05,1.505,c);if(!m.q)taxiWords(m,b,-.62)}}
// Lettering on the doors of a taxi.
function taxiWords(m,b,x){m.moves(10,0,0,0,()=>{for(const s of [1,-1]){const p=b.at([x],.7),y=p[1]+.004,e=ART.taxiDoor,w=.42,h=w/e.aspect;m.word(e,[x+(s>0?w/2:-w/2),s*y,p[2]-h/2],[s>0?-w:w,0,0],[0,0,h],'#e9e4d8')}})}
// Rounder executive saloon of the 1990s.
CARS.sedan90={...CARS.crown,W:.885,L:[-2.4,2.36],wb:2.83,r:.32,tw:.2,arch:.37,wheel:'cover',hub:'#b4b7b9',
 side:[[0,.07],[.1,.025],[.32,.004],[.55,0],[.76,.018],[.92,.055],[1,.105]],tail:[[0,.16],[.12,.04],[.3,0],[.5,.01],[.8,.05],[1,.16]],nose:[[0,.14],[.12,.03],[.3,0],[.5,.02],[.8,.10],[1,.24]],corner:[.26,.30],bow:[.1,.14],belly:.03,arc:2.6,
 top:[[-2.4,.92],[-2.1,.965],[-1.5,.97],[-.3,.935],[.9,.90],[1.6,.83],[2.05,.73],[2.36,.655]],crown:[[-2.4,0],[-2.1,.04],[-1.6,.055],[.9,.075],[1.7,.07],[2.1,.04],[2.36,0]],
 cab:{tail:[-1.72,-1.46,-1.18,-.88],nose:[1.12,.86,.58,.27],w:[.80,.765,.71,.62],corner:[.17,.15],bow:[.1,.12],belly:.045,crown:.055,roofLine:roofLine([[-1.0,1.355],[-.4,1.41],[.05,1.405],[.3,1.36]]),panes:[[[-1.2,-.88],[-.96,-.8]],[[-.92,-.76],[-.12,-.12]],[[-.04,-.04],[.96,.2]]],glass:[.09,.85],bq:1.3,wq:3.5},
 doors:[.98,-.08,-1.0],handles:[.06,-.86],boot:[-1.8,-2.34,.84],hood:[1.2,2.24,.8],strips:[],seats:{front:.05,rear:-.82,z:.44,head:true,mat:['leather','#6b655a']},
 face(m,b){
  m.both(()=>{b.patch(m,m.q?4:8,3,(u,v)=>[mix(3.35,4.5,u),mix(.68,.86-.05*u,v)],{off:.006,mat:M('head')});b.patch(m,m.q?4:7,3,(u,v)=>[mix(.5,1.75,u),mix(.66,.88,v)],{off:.006,mat:M('tail')});if(m.q<2){b.patch(m,3,2,(u,v)=>[mix(3.18,3.34,u),mix(.69,.85,v)],{off:.007,mat:M('amber'),skirt:false});for(const a of [[2.92,3.2,3.6,4,4.5,5],[0,.5,1,1.4,1.8,2.08]])b.line(m,a.map(t=>[t,.36]),.03,{thick:.006,mat:BLACK})}})
  decal(m,b,0,.60,.27,.062,{p:5,off:.008,mat:CHROME});decal(m,b,0,.60,.25,.047,{p:5,off:.011,mat:M('iron','#1b1c1d'),skirt:false});decal(m,b,0,.31,.55,.05,{p:7,off:.004,mat:BLACK,skirt:false});plate(m,2.375,.43);plate(m,-2.405,.7,.52,.11,true)},
 extra(m,b,k,c){wipers(m,k,1.06);mirrors(m,.80,.83,.93)}}
// Premium saloon of the 2010s-2020s.
// What gives the back of a modern car its parts: the gap round the boot lid, the edge of the bumper, a dark lower half with its reflectors, exhaust trims.
function rearEnd(m,b,{lid=1.02,edge=.46,dark=.22,pipes=true}={}){
 const gap=p=>b.line(m,p,m.q?.010:.007,{off:.003,mat:M('rubber','#0d0d0e')});gap([[lid,1],[lid,.8],[lid+.02,edge+.12],[lid-.12,edge+.02]]);gap([lid-.12,.6,.3,0].map(t=>[t,edge+.02]));b.line(m,[0,.5,1,1.4,1.8,2.06].map(t=>[t,edge-.06]),.012,{off:.004,mat:M('rubber','#1b1c1e')})
 b.patch(m,6,2,(u,v)=>[mix(0,1.42,u),mix(0,dark,v)],{off:.004,mat:BLACK,skirt:false});b.patch(m,4,2,(u,v)=>[mix(1.05,1.6,u),mix(dark+.03,dark+.065,v)],{off:.006,mat:M('tail'),skirt:false})
 if(pipes){const p=b.at(...b.find(.52,.27,true));m.with(CHROME,()=>m.pad(p[0]-.015,.44,.235,p[0]+.05,.60,.285,.015,1));m.with(WELL,()=>m.box(p[0]-.018,.452,.245,p[0],.588,.275,'b'))}
}
CARS.sedan10={...CARS.sedan90,W:.925,L:[-2.46,2.42],wb:2.96,r:.345,tw:.245,clear:.15,arch:.39,wheel:'alloy',hub:'#a9adb0',trim:'#8e897e',lining:'#33302d',
 side:[[0,.085],[.1,.03],[.28,.006],[.45,0],[.62,.02],[.76,.018],[.9,.05],[1,.115]],tail:[[0,.15],[.14,.03],[.32,0],[.6,.02],[.88,.05],[1,.14]],nose:[[0,.10],[.12,.025],[.3,0],[.55,.012],[.82,.045],[.93,.09],[1,.18]],corner:[.27,.30],bow:[.08,.13],belly:.035,
 push:(x,h)=>.022*(Math.exp(-(((x+1.48)/.42)**2))+Math.exp(-(((x-1.48)/.42)**2)))*Math.exp(-(((h-.62)/.3)**2)),
 top:[[-2.46,.955],[-2.2,1.005],[-1.6,1.01],[-.4,.965],[.9,.945],[1.7,.90],[2.1,.845],[2.42,.775]],crown:[[-2.46,0],[-2.15,.04],[-1.6,.05],[.9,.085],[1.75,.075],[2.15,.04],[2.42,0]],
 cab:{tail:[-1.90,-1.60,-1.28,-.93],nose:[1.24,.92,.59,.24],w:[.80,.765,.705,.61],corner:[.2,.16],bow:[.12,.13],belly:.05,crown:.05,roofLine:roofLine([[-1.1,1.385],[-.45,1.45],[.05,1.452],[.3,1.41]]),panes:[[[-1.38,-.84],[-1.14,-.74]],[[-1.08,-.63],[-.12,-.12]],[[-.04,-.04],[1.06,.18]]],glass:[.09,.86],bq:1.35,wq:3.5,pillar:M('coat','#0f1011'),trim:['chrome','#b9bdbf'],trimW:.012},
 doors:[1.04,-.08,-1.1],handles:[.05,-.92],hood:[1.32,2.28,.8],boot:[-2.0,-2.4,.82],seats:{front:.04,rear:-.86,z:.40,head:true,mat:['leather','#2f2b28']},
 face(m,b){
  m.both(()=>{b.patch(m,m.q?4:9,3,(u,v)=>[mix(3.34,4.42,u),mix(.70-.02*u,.85-.05*u,v)],{off:.005,mat:M('head')});b.patch(m,m.q?4:8,3,(u,v)=>[mix(.62,1.85,u),mix(.70,.87-.03*u,v)],{off:.006,mat:M('tail')});if(m.q<2){b.patch(m,4,2,(u,v)=>[mix(3.75,4.35,u),mix(.12,.32-.06*u,v)],{off:.003,mat:BLACK,skirt:false});rearEnd(m,b)}})
  decal(m,b,0,.60,.40,.135,{p:5,off:.01,mat:CHROME});decal(m,b,0,.60,.382,.119,{p:5,off:.013,mat:M('iron','#0c0d0e'),skirt:false})
  if(!m.q)for(let i=-3;i<=3;i++){const g=y=>add(b.at(...b.find(y,.60+i*.030)),[.017,0,0]),y=[.372,.365,.35,.31][abs(i)];m.with(CHROME,()=>m.tube([g(-y),g(-y/2),g(0),g(y/2),g(y)],.004,4))}
  decal(m,b,0,.30,.60,.062,{p:7,off:.004,mat:BLACK,skirt:false});plate(m,2.44,.42);plate(m,-2.45,.66,.52,.11,true)},
 extra(m,b,k){wipers(m,k,1.15);mirrors(m,.88,.855,.95)}}
// Electric fastback of the 2010s-2020s: closed nose, glass roof.
CARS.ev={...CARS.sedan10,L:[-2.36,2.33],W:.92,wb:2.875,clear:.15,wheel:'alloy',hub:'#6d7174',trim:'#6f6c66',lining:'#1e1d1c',
 tail:[[0,.16],[.14,.03],[.32,0],[.6,.02],[.86,.05],[1,.17]],nose:[[0,.11],[.12,.03],[.3,0],[.55,.02],[.8,.07],[1,.25]],corner:[.32,.36],bow:[.12,.17],
 top:[[-2.36,.955],[-2.15,1.0],[-1.6,1.01],[-.4,.965],[.9,.93],[1.6,.875],[2.05,.80],[2.33,.71]],crown:[[-2.36,0],[-2.1,.05],[-1.6,.06],[.9,.09],[1.6,.09],[2.05,.05],[2.33,0]],
 cab:{tail:[-2.08,-1.62,-1.12,-.58],nose:[1.42,1.02,.62,.2],w:[.79,.755,.69,.585],corner:[.24,.18],bow:[.14,.14],belly:.055,crown:.045,roofLine:roofLine([[-1.6,1.24],[-.9,1.36],[-.2,1.405],[.25,1.385]]),panes:[[[-1.42,-.40],[-1.12,-.37]],[[-1.08,-.34],[-.06,-.06]],[[.02,.02],[1.2,.14]]],glass:[.08,.88],bq:1.35,wq:3.5,pillar:M('coat','#0f1011'),roof:M('glass','#101314'),trim:['plastic','#141516'],trimW:.014},
 doors:[1.12,-.02,-1.08],handles:[.1,-.9],hood:[1.5,2.2,.8],boot:[-2.12,-2.32,.8],
 face(m,b){m.both(()=>{b.patch(m,m.q?4:9,3,(u,v)=>[mix(3.2,4.4,u),mix(.74-.04*u,.88-.1*u,v)],{off:.005,mat:M('head')});b.patch(m,m.q?4:8,3,(u,v)=>[mix(.0,1.8,u),mix(.78,.86-.02*u,v)],{off:.006,mat:M('tail')});if(m.q<2)rearEnd(m,b,{pipes:false})});decal(m,b,0,.28,.62,.055,{p:7,off:.004,mat:BLACK,skirt:false});plate(m,2.34,.42);plate(m,-2.35,.6,.52,.11,true)}}
// Tall family and hotel car.
CARS.mpv={W:.925,L:[-2.44,2.49],wb:3.0,r:.345,tw:.235,clear:.17,arch:.39,wheel:'alloy',hub:'#9da1a4',trim:'#4a443d',
 side:[[0,.07],[.1,.025],[.3,.004],[.6,0],[.85,.01],[1,.04]],tail:[[0,.14],[.12,.03],[.3,0],[.8,.03],[1,.05]],nose:[[0,.12],[.12,.03],[.3,0],[.6,.01],[.85,.05],[1,.17]],corner:[.16,.28],bow:[.06,.14],belly:.02,arc:3,
 top:[[-2.44,1.12],[-1.6,1.12],[.6,1.08],[1.5,1.05],[2.1,.98],[2.49,.90]],crown:[[-2.44,0],[1.3,.04],[1.9,.06],[2.2,.03],[2.49,0]],
 cab:{tail:[-2.38,-2.34,-2.28,-2.18],nose:[1.68,1.34,1.0,.64],w:[.88,.86,.82,.745],corner:[.13,.16],bow:[.05,.12],belly:.03,crown:.05,roofLine:roofLine([[-2.3,1.80],[-1.4,1.88],[0,1.89],[.7,1.85]]),panes:[[[-2.06,-2.0],[-1.2,-1.2]],[[-1.1,-1.1],[-.05,-.05]],[[.05,.05],[1.0,.36]],[[1.08,.42],[1.42,.52]]],glass:[.07,.86],bq:1.1,wq:3.5,pillar:M('coat','#111213'),trim:['chrome','#b2b6b8'],trimW:.014},
 doors:[1.2,.02,-1.12],handles:[.16,-.1],strips:[],hood:[1.8,2.36,.82],seats:{front:.6,rear:-.55,z:.72,head:true,mat:['leather','#a59a86']},
 face(m,b){decal(m,b,0,.66,.5,.21,{p:5,off:.008,mat:CHROME});decal(m,b,0,.66,.47,.185,{p:5,off:.011,mat:M('iron','#1a1b1c'),skirt:false});if(!m.q)for(let i=-3;i<=3;i++){const p=y=>add(b.at(...b.find(y,.66+i*.05)),[.018,0,0]);m.with(CHROME,()=>m.tube([p(-.44),p(0),p(.44)],.008,4))}
  m.both(()=>{b.patch(m,m.q?4:8,3,(u,v)=>[mix(3.2,4.25,u),mix(.72,.9-.02*u,v)],{off:.005,mat:M('head')});b.patch(m,3,4,(u,v)=>[mix(1.2,1.9,u),mix(.6,.985,v)],{off:.006,mat:M('tail')});if(m.q<2)rearEnd(m,b,{lid:1.12,edge:.40,dark:.15,pipes:false})});plate(m,2.505,.42);plate(m,-2.45,.86,.52,.11,true)},
 extra(m,b,k){wipers(m,k,1.6);mirrors(m,1.18,.86,1.1);if(m.q<2)m.both(()=>k.patch(m,4,3,(u,v)=>[mix(1.2,1.9,u),mix(.08,.6,v)],{off:.006,mat:M('tail')}))}}
// Sport utility and compact hatch in one.
CARS.suv={...CARS.mpv,L:[-2.2,2.32],W:.92,wb:2.69,r:.355,arch:.405,skirt:'#1f2021',clear:.2,
 side:[[0,.06],[.12,.015],[.3,0],[.55,.004],[.8,.012],[.93,.04],[1,.085]],corner:[.26,.3],bow:[.1,.14],top:[[-2.2,1.07],[-1.5,1.08],[-.3,1.04],[.8,1.01],[1.6,.96],[2.05,.87],[2.32,.78]],crown:[[-2.2,0],[-1.8,.02],[.8,.06],[1.6,.06],[2.05,.03],[2.32,0]],
 cab:{tail:[-2.1,-1.98,-1.82,-1.62],nose:[1.28,1.0,.71,.4],w:[.83,.80,.75,.665],corner:[.2,.16],bow:[.08,.12],belly:.04,crown:.045,roofLine:roofLine([[-1.75,1.53],[-1.0,1.61],[-.2,1.63],[.45,1.58]]),panes:[[[-1.75,-1.52],[-1.2,-1.12]],[[-1.12,-1.04],[-.16,-.16]],[[-.08,-.08],[1.04,.33]]],glass:[.09,.85],bq:1.3,wq:3.5,pillar:M('coat','#111213'),trim:['plastic','#17181a'],trimW:.016},
 doors:[1.06,-.12,-1.12],handles:[.02,-.9],handle:'paint',hood:[1.4,2.2,.82],seats:{front:.05,rear:-.8,z:.62,head:true,mat:['leather','#2e2c2a']},
 face(m,b){decal(m,b,0,.62,.36,.12,{p:4,off:.007,mat:M('iron','#17181a')});m.both(()=>{b.patch(m,m.q?4:8,3,(u,v)=>[mix(3.2,4.4,u),mix(.74,.9-.04*u,v)],{off:.005,mat:M('head')});b.patch(m,m.q?4:7,3,(u,v)=>[mix(.72,1.85,u),mix(.7,.88,v)],{off:.006,mat:M('tail')});if(m.q<2)rearEnd(m,b,{lid:1.08,edge:.42,dark:.24})});decal(m,b,0,.36,.5,.06,{p:6,off:.004,mat:BLACK,skirt:false});plate(m,2.33,.47);plate(m,-2.2,.78,.52,.11,true)},
 extra(m,b,k){wipers(m,k,1.2);mirrors(m,.9,.86,1.05)}}
// The tall hybrid taxi of the late 2010s.
CARS.taxi20={...CARS.suv,L:[-2.16,2.24],W:.8475,wb:2.75,r:.32,arch:.37,tw:.185,skirt:null,clear:.17,wheel:'cover',hub:'#8b8f92',trim:'#57544e',corner:[.2,.26],bow:[.07,.12],
 top:[[-2.16,1.06],[-1.5,1.07],[-.3,1.04],[.9,1.02],[1.55,.99],[1.95,.92],[2.24,.82]],crown:[[-2.16,0],[-1.8,.02],[.9,.05],[1.55,.05],[1.95,.03],[2.24,0]],
 cab:{tail:[-2.1,-2.04,-1.95,-1.82],nose:[1.5,1.2,.9,.58],w:[.79,.775,.735,.665],corner:[.16,.15],bow:[.06,.11],belly:.03,crown:.045,roofLine:roofLine([[-1.95,1.60],[-1.2,1.69],[-.1,1.70],[.62,1.65]]),panes:[[[-1.75,-1.66],[-1.2,-1.18]],[[-1.12,-1.1],[-.1,-.1]],[[-.02,-.02],[1.12,.5]]],glass:[.07,.86],bq:1.25,wq:3.5,roof:M('paint2'),upper:M('paint2')},
 doors:[1.16,-.06,-1.08],handles:[.08,-.02],strips:[[.4,.05,-1.0,.9,['plastic','#1f2021']]],hood:[1.62,2.12,.84],seats:{front:.32,rear:-.72,z:.66,head:true,mat:['leather','#4a4742'],who:2},
 face(m,b){decal(m,b,0,.67,.36,.05,{p:6,off:.007,mat:CHROME});decal(m,b,0,.42,.44,.11,{p:4,off:.005,mat:M('iron','#17181a'),skirt:false});m.both(()=>{b.patch(m,m.q?4:7,3,(u,v)=>[mix(3.3,4.3,u),mix(.68,.88,v)],{off:.006,mat:M('head')});b.patch(m,3,4,(u,v)=>[mix(1.16,1.84,u),mix(.58,.96,v)],{off:.007,mat:M('tail')});if(m.q<2)rearEnd(m,b,{lid:1.1,edge:.42,dark:.12,pipes:false});if(m.q<2)for(const a of [[2.92,3.2,3.6,4,4.5,5],[0,.5,1,1.4,1.8,2.08]])b.line(m,a.map(t=>[t,.2]),.1,{thick:.01,mat:BLACK})});plate(m,2.27,.5);plate(m,-2.18,.72,.52,.11,true)},
 extra(m,b,k,c){wipers(m,k,1.42);mirrors(m,1.05,.80,1.06,M('plastic','#1e1f20'));taxiSign(m,.1,1.735,c);if(!m.q)taxiWords(m,b,-.55)}}
// ---- Before 1940: separate wings, bonnet, running boards; and everything drawn or carried by hand.
// A sheet of metal bent along [x, z] points at one side of the vehicle, slightly domed across its width.
function fender(m,pts,y,w,{mat=M('paint'),lip=.05,drop=0}={}){
 const s=y<0?-1:1,n=pts.length,N=pts.map((_,i)=>{const a=pts[max(0,i-1)],b=pts[min(n-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [(b[1]-a[1])/l,-(b[0]-a[0])/l]}),sg=pts[0][0]<pts[n-1][0]?-1:1
 const across=m.q?[[-.5,-lip],[-.4,0],[.42,0],[.5,-lip]]:[[-.5,-lip*.6],[-.46,-.012],[-.3,.006],[0,.018],[.3,.006],[.46,-.014],[.5,-lip]],at=(i,j,o=0)=>[pts[i][0]+N[i][0]*sg*(across[j][1]+o),y+s*across[j][0]*w,pts[i][1]+N[i][1]*sg*(across[j][1]+o)]
 m.with(mat,()=>m.grid(n,across.length,(i,j)=>at(i,j),null,{flip:(sg>0)!==(s>0)}));if(m.q<2)m.with(BLACK,()=>m.grid(n,across.length,(i,j)=>at(i,j,-.012),null,{flip:(sg>0)===(s>0)}))
}
// Skin through a row of cross-sections, each a list of [y, z] from the left foot over the top to the right foot.
const loft=(m,xs,secs,o={})=>m.grid(xs.length,secs[0].length,(i,j)=>[xs[i],secs[i][j][0],secs[i][j][1]],null,{flip:true,...o})
const archway=(w,z0,z1,r,n=4)=>{const o=[[w,z0]];for(let i=0;i<=n;i++){const a=i/n*PI/2;o.push([w-r+r*cos(a),z1-r*.8+r*.8*sin(a)])}for(let i=n;i>=0;i--){const a=i/n*PI/2;o.push([-w+r-r*cos(a),z1-r*.8+r*.8*sin(a)])}o.push([-w,z0]);return o}
const arcs=(cx,cz,r,a,b,n)=>range(a,b,n).map(t=>[cx+r*cos(t*PI/180),cz+r*sin(t*PI/180)])
// Running gear, bonnet, wings and lamps shared by the early cars.
function chassis(m,{rear,front,r,track,wheelW,style,nose,scuttle,bonnetW,scuttleW,zb,zr,zs,metal,hub,wings,lampZ,lampR,lampX,lampY,raised=.05}){
 const n=[11,6,3][m.q],pm=M('paint'),dark=M('paint2')
 m.with(M('iron','#1f2021'),()=>{for(const s of [1,-1])m.box(rear-.42,s*.36-.03,zb-.13,nose-.02,s*.36+.03,zb-.03);if(m.q<2)for(const x of [rear,front])m.tube([[x,-track,r],[x,track,r]],.028,5)})
 for(const s of [1,-1]){for(const [x,st] of [[rear,false],[front,true]])wheel(m,x,s*track,r,wheelW,{style,steer:st,hub})
  fender(m,wings.front,s*wings.y,wings.w,{mat:dark});fender(m,wings.rear,s*wings.y,wings.w,{mat:dark})
  m.with(BLACK,()=>m.box(wings.board[0],s*wings.y-wings.w/2,wings.board[2]-.03,wings.board[1],s*wings.y+wings.w/2,wings.board[2]))
  if(m.q<2){m.with(BLACK,()=>m.face(s>0?[[wings.board[1],.44,wings.board[2]],[wings.board[0],.44,wings.board[2]],[wings.board[0],.4,zb],[wings.board[1],.4,zb]]:[[wings.board[0],-.44,wings.board[2]],[wings.board[1],-.44,wings.board[2]],[wings.board[1],-.4,zb],[wings.board[0],-.4,zb]]));roundLamp(m,lampX,s*lampY,lampZ,lampR,{rim:metal,deep:.02});m.with(metal===CHROME?metal:pm,()=>m.place({x:lampX,y:s*lampY,z:lampZ},()=>m.lathe([[0,-lampR*1.5],[lampR*.7,-lampR*1.15],[lampR*1.1,-.01]],m.q?6:12,{axis:'x'})));m.with(M('iron','#26282a'),()=>m.tube([[lampX-.04,s*lampY,lampZ-lampR],[lampX-.06,s*(lampY-.02),wings.front.at(-1)[1]>lampZ?zb:zb]],.014,4))
   roundLamp(m,rear-.52,s*(wings.y-.04),zb+.12,.035,{dir:-1,kind:'tail'})}}
 // radiator and bonnet
 const h=zr-zb,A=archway(bonnetW,zb-raised,zr,.09,[4,2,1][m.q]),B=archway(scuttleW,zb-raised,zs,.13,[4,2,1][m.q]),mid=(a,b,t)=>a.map((p,i)=>[mix(p[0],b[i][0],t),mix(p[1],b[i][1],t)])
 m.with(pm,()=>loft(m,range(nose-.07,scuttle,[3,2,1][m.q]),range(0,1,[3,2,1][m.q]).map(t=>mid(A,B,t**1.3)),{flip:false}))
 const R=archway(bonnetW+.012,zb-.07,zr+.012,.1,[4,2,1][m.q]);m.with(metal,()=>{loft(m,[nose,nose-.08],[R,R],{flip:false});m.face(R.map(p=>[nose,p[0],p[1]]),[1,0,0])})
 m.with(M('iron','#15171a'),()=>{const G=archway(bonnetW-.04,zb-.02,zr-.06,.07,[4,2,1][m.q]);m.face(G.map(p=>[nose+.004,p[0],p[1]]),[1,0,0])})
 if(m.q<1){m.with(M('alu','#777a7c'),()=>{for(const y of range(-bonnetW+.07,bonnetW-.07,10))m.box(nose+.004,y-.0035,zb,nose+.012,y+.0035,zr-.08,'b')});m.with(metal,()=>{m.place({x:nose-.04,z:zr+.01},()=>m.lathe([[.032,0],[.032,.03],[.02,.045],[0,.05]],10));m.tube([[nose-.06,0,zr+.016],[scuttle,0,zs+.004]],.006,4)})
  m.both(s=>m.with(M('iron','#101112'),()=>{for(let i=0;i<9;i++){const x=mix(scuttle+.12,nose-.2,i/8),t=((nose-.07)-x)/((nose-.07)-scuttle),w=mix(bonnetW,scuttleW,t**1.3)+.003;m.face([[x,w,zb+.1],[x-.014,w,zb+.1],[x-.014,w,zb+h*.55],[x,w,zb+h*.55]],[0,1,0])}}))}
}
const TOURER={rear:-1.24,front:1.28,r:.38,track:.72,wheelW:.095,style:'spokes',nose:1.42,scuttle:.5,bonnetW:.235,scuttleW:.40,zb:.56,zr:1.12,zs:1.17,metal:M('chrome','#b08d3e'),hub:'#7a4f2c',lampZ:.94,lampR:.105,lampX:1.5,lampY:.37,
 wings:{y:.72,w:.25,board:[-.72,.62,.33],front:[...arcs(1.28,.36,.47,18,112,8),[.95,.62],[.78,.42],[.62,.335]],rear:[[-.72,.335],[-.80,.46],...arcs(-1.24,.36,.47,48,168,8)].reverse()}}
const OLD={}
const oldPlates=(m,f,r)=>{plate(m,f[0],f[1],.36,.1);plate(m,r[0],r[1],.36,.1,true,r[2]||0)}
const hatted=(m,x,y,z,o)=>figure(m,{x,y,z,lean:9,...o})
OLD.tourer20=m=>{
 chassis(m,TOURER);const s=new Shell({lo:.5,hi:1.17,xr:[[.5,-1.62],[.8,-1.70],[1.17,-1.74]],xf:.32,w:[[.5,.55],[.8,.61],[1.17,.635]],rr:.26,rf:.02,br:.05,bf:0,belly:.02}),hs=[[.5,.62,.8,1.0,1.14,1.17],[.5,.8,1.17],[.5,1.17]][m.q],Q=[[0,.5,1,1.33,1.67,2,2.25,2.5,2.75,3],[0,1,1.5,2,3],[0,1.5,3]][m.q],lea=M('leather','#2a1d16')
 m.both(()=>{m.with(M('paint'),()=>s.skin(m,Q,hs));if(m.q<2){m.with(lea,()=>s.skin(m,Q,[.62,1.17],{inn:.035}));m.with(M('leather','#1d1613'),()=>{const P=Q.map(q=>s.at(q,1.17)),N=Q.map(q=>s.side(q,1.17));sweep(m,P,N.map(n=>[n[0],n[1],0]),[[.012,-.02],[.018,.01],[-.012,.026],[-.045,.01],[-.045,-.02]])})
   if(!m.q)for(const x of [.2,-.32,-.44,-1.0])s.line(m,[[[x],.62],[[x],.9],[[x],1.15]],.007,{off:.0015,mat:M('rubber','#0b0b0c')})}})
 // cowl between bonnet and screen
 const A=archway(.40,.5,1.17,.13,[4,2,1][m.q]),B=archway(.60,.5,1.2,.12,[4,2,1][m.q]);m.with(M('paint'),()=>loft(m,[.52,.34,.26],[A,B.map((p,i)=>[mix(A[i][0],p[0],.8),mix(A[i][1],p[1],.8)]),B],{flip:false}))
 if(m.q<2){m.with(M('wood','#6b4022'),()=>m.box(.2,-.57,.92,.24,.57,1.17));m.with(BLACK,()=>m.box(-1.6,-.56,.52,.3,.56,.58,'d'));for(const x of [-.22,-1.18])seat(m,x,0,.9,1.1,{mat:lea,h:.44,lean:16,deep:.5,thick:.2});steering(m,.04,-.28,1.14,.2,38)
  // windscreen in two panes
  const br=TOURER.metal;for(const y of [.57,-.57])m.with(br,()=>m.tube([[.28,y,1.14],[.24,y,1.86]],.013,5));for(const z of [1.2,1.52,1.86])m.with(br,()=>m.tube([[.277-(z-1.2)*.055,-.57,z],[.277-(z-1.2)*.055,.57,z]],.009,4));if(!m.q)m.with(GLASS,()=>m.pane(()=>m.face([[.27,-.56,1.2],[.27,.56,1.2],[.24,.56,1.86],[.24,-.56,1.86]],[1,0,.05])))
  // folded hood: a roll of canvas behind the rear seat
  m.moves(12,0,0,0,()=>m.with(M('canvas','#2f2c26'),()=>{m.tube([[-1.62,-.62,1.2],[-1.72,-.4,1.24],[-1.76,0,1.25],[-1.72,.4,1.24],[-1.62,.62,1.2]],[.07,.095,.1,.095,.07],m.q?5:9,true);for(const y of [.63,-.63])m.tube([[-.95,y,1.14],[-1.62,y,1.23]],.02,4)}))
  m.moves(17,0,0,0,()=>hatted(m,-.18,-.28,.9,{top:'#5d6166',hat:'cap',wheel:[.22,0,.24,.2,38]}))
  m.moves(40,0,0,0,()=>hatted(m,-1.12,.27,.9,{top:'#e4e0d3',hat:'topee',low:true}));m.moves(44,0,0,0,()=>hatted(m,-1.12,-.27,.9,{top:'#d9cdb4',hat:'straw',low:true}))
  m.place({x:-.35,y:.86,z:.68,yaw:0},()=>wheel(m,0,0,.34,.09,{style:m.q?'steel':'spokes',spin:false}))}
 // hood up
 m.moves(11,0,0,0,()=>{const top=[[.42,1.93,.60],[.1,2.0,.63],[-.5,2.04,.645],[-1.15,2.02,.645],[-1.52,1.93,.64],[-1.70,1.62,.63],[-1.76,1.22,.62]],vs=m.q>1?[1,0,-1]:[1.0,.995,.8,.4,0,-.4,-.8,-.995,-1.0],P=(i,j)=>{const [x,z,w]=top[i],v=vs[j],e=j===0||j===vs.length-1;return [x,v*w,z-.09*abs(v)**2.5-(e?(i<5?.13:0):0)]};for(const f of [false,true])m.with(M('canvas','#38342c'),()=>m.grid(top.length,vs.length,(i,j)=>{const p=P(i,j);if(f)p[2]-=.012;return p},null,{flip:f}))
  if(m.q<2)for(const y of [.62,-.62])m.with(M('wood','#4a3322'),()=>{m.tube([[-.95,y,1.16],[-.35,y,1.94]],.014,4);m.tube([[-.95,y,1.16],[-1.2,y,1.94]],.014,4);m.tube([[.3,y*.97,1.86],[.02,y,1.94]],.01,4)})})
 oldPlates(m,[1.5,.5],[-1.78,.86,.3])
}
OLD.saloon20=m=>{
 chassis(m,{...TOURER,metal:M('chrome','#a9abab')});coach(m,{L:[-1.72,.34],W:.655,z:[.5,2.02],zb:1.2,crown:.06,corner:[.2,.05],bow:[.05,.01],belly:.01,side:[[.5,.10],[.75,.03],[1.17,0],[1.9,.035],[1.98,.06],[2.02,.1]],tail:[[.5,.12],[.8,.05],[1.2,0],[1.9,.03],[2.02,.12]],nose:[[.5,0],[1.2,.02],[2.02,.08]],
  bands:[[1.16,M('paint')],[9,M('paint2')]],roof:M('canvas','#2c2b28'),ws:[4.02,1.26,1.86],rw:[.62,1.34,1.76],axles:[],panes:{both:[[-1.52,-.96,1.28,1.84],[-.9,-.34,1.28,1.84],[-.26,.16,1.28,1.84]]},trim:'#8a7f69',sealW:.02,seal:M('coat','#26221c'),
  extra(m,s){const A=archway(.40,.5,1.17,.13,[4,2,1][m.q]),B=archway(.62,.5,1.24,.12,[4,2,1][m.q]);m.with(M('paint'),()=>loft(m,[.52,.4,.32],[A,B.map((p,i)=>[mix(A[i][0],p[0],.75),mix(A[i][1],p[1],.75)]),B],{flip:false}));if(m.q<2){m.both(()=>{for(const x of [-.93,-.30,.2])s.line(m,range(.6,1.95,5).map(z=>[[x],z]),.008,{off:.0015,mat:M('rubber','#0b0b0c')});s.line(m,range(-1.6,.3,6).map(x=>[[x],1.2]),.03,{off:.006,thick:.008,mat:M('coat','#16130f')});if(!m.q)for(const x of [-.40,-.8]){const p=s.at([x],1.08);m.with(CHROME,()=>m.pad(x-.05,p[1]-.01,1.07,x+.05,p[1]+.03,1.09,.008,1))}});m.uvw=1;for(const x of [-.25,-1.2])seat(m,x,0,.9,1.1,{mat:M('leather','#5b4a37'),h:.5,lean:14,deep:.46,thick:.2});steering(m,.02,-.28,1.14,.2,40);m.moves(17,0,0,0,()=>hatted(m,-.2,-.28,.9,{top:'#4d5156',hat:'cap',low:true,wheel:[.22,0,.24,.2,40]}));m.moves(41,0,0,0,()=>hatted(m,-1.14,.26,.9,{top:'#cfc6ae',low:true}));m.uvw=0}}})
 oldPlates(m,[1.5,.5],[-1.75,.78,.3])
}
OLD.saloon30=m=>{
 const ch={rear:-1.27,front:1.34,r:.355,track:.70,wheelW:.14,style:'cap',nose:1.66,scuttle:.44,bonnetW:.25,scuttleW:.49,zb:.55,zr:1.06,zs:1.16,metal:CHROME,hub:'#3a3b3d',lampZ:.88,lampR:.105,lampX:1.72,lampY:.43,wings:{y:.70,w:.32,board:[-.70,.62,.32],front:[[1.83,.40],...arcs(1.34,.36,.46,12,112,9),[1.0,.66],[.82,.47],[.62,.335]],rear:[[-.70,.335],[-.80,.47],...arcs(-1.27,.36,.45,52,172,9),[-1.74,.36]].reverse()}}
 chassis(m,ch);coach(m,{L:[-1.92,.42],W:.72,z:[.45,1.60],zb:1.12,crown:.11,corner:[.30,.12],bow:[.08,.03],belly:.02,side:[[.45,.10],[.7,.03],[1.1,0],[1.35,.03],[1.5,.075],[1.57,.13],[1.60,.20]],tail:[[.45,-.02],[.75,0],[1.0,.06],[1.2,.17],[1.42,.38],[1.56,.62],[1.60,.78]],nose:[[.45,0],[1.12,.02],[1.5,.17],[1.6,.26]],
  bands:[[9,M('paint')]],ws:[3.6,1.18,1.50],rw:[.62,1.27,1.48],axles:[],panes:{both:[[-1.18,-.86,1.17,1.47],[-.80,-.24,1.17,1.47],[-.17,.24,1.17,1.47,-.1]]},trim:'#8b8272',sealW:.02,
  extra(m,s){const A=archway(.49,.5,1.16,.16,[4,2,1][m.q]),B=archway(.68,.5,1.18,.2,[4,2,1][m.q]);m.with(M('paint'),()=>loft(m,[.46,.36,.26],[A,B.map((p,i)=>[mix(A[i][0],p[0],.7),mix(A[i][1],p[1],.7)]),B],{flip:false}));if(m.q<2){m.both(()=>{for(const x of [-.83,-.2,.28])s.line(m,range(.55,1.5,5).map(z=>[[x],z]),.007,{off:.0015,mat:M('rubber','#0b0b0c')});s.line(m,range(-1.4,.3,6).map(x=>[[x],1.11]),.02,{off:.004,thick:.006,mat:CHROME});if(!m.q)for(const x of [-.28,-.76]){const p=s.at([x],1.02);m.with(CHROME,()=>m.pad(x-.055,p[1]-.01,1.01,x+.055,p[1]+.032,1.03,.008,1))}});m.uvw=1;for(const x of [-.2,-1.0])seat(m,x,0,.72,1.16,{mat:M('leather','#5a4433'),h:.52,lean:14,deep:.46,thick:.2});steering(m,.08,-.3,1.0,.2,48);m.moves(17,0,0,0,()=>hatted(m,-.16,-.3,.70,{top:'#c9c5b8',low:true,wheel:[.24,0,.30,.2,48]}));m.moves(41,0,0,0,()=>hatted(m,-.92,.26,.70,{top:'#8a5a4d',low:true}));m.uvw=0
    // bumpers, and the spare wheel on the back
    for(const [x,d] of [[1.92,1],[-2.02,-1]])m.with(CHROME,()=>{m.tube([[x-d*.10,-.72,.45],[x,-.5,.45],[x+d*.02,0,.45],[x,.5,.45],[x-d*.10,.72,.45]],.028,m.q?4:7,true);for(const y of [.3,-.3])m.tube([[x-d*.3,y,.47],[x,y,.45]],.016,4)});m.place({x:-1.96,z:.85,yaw:90,roll:0},()=>m.place({pitch:0},()=>{m.with(TYRE,()=>m.lathe([[.2,.07],[.3,.075],[.335,.03],[.335,-.03],[.3,-.075]],m.q?8:16,{axis:'y'}));m.with(M('paint'),()=>m.lathe([[.21,.066],[.1,.085],[0,.09]],m.q?8:16,{axis:'y'}))}))}}})
 oldPlates(m,[1.95,.6],[-2.06,.62,-.42])
}
// Person on foot pulling or carrying: hips at height z.
const bearer=(m,x,y,o)=>figure(m,{x,y,z:.86,sit:false,walk:1,lean:-11,legs:'#2c3036',skin:'#9b7c67',hat:'cone',crop:true,...o})
// A filled jute sack on its side: sewn flat at both ends with the corners pulled out, bulging between, settled on what lies below.
const sack=(m,s)=>{const nu=m.q?7:14,nv=m.q?5:11,U=j=>mix(-1,1,j/(nv-1)),p=(v,k)=>Math.sign(v)*abs(v)**k;m.grid(nu+1,nv,(i,j)=>{const a=i/nu*TAU,u=U(j),e=abs(u),c=cos(a),t=.205*sqrt(1-e**5)+.012;return [.325*u+Math.sign(u)*.030*smooth(.7,1,e)*abs(c)**3,(.200+.012*sin(u*4.1+s*2.3))*(1-.1*e*e)*p(c,.75),max(.004,mix(.100,.062,e**4)+.5*t*(1+.06*sin(u*5.3+s))*p(sin(a),.8))]},null,{wrap:true,uv:(i,j)=>OWN(i/nu,1.45+.45*U(j))})}
OLD.rickshaw=m=>{
 const red=M('coat','#8d2417'),ax=-.62;for(const s of [1,-1])wheel(m,ax,s*.44,.50,.045,{style:'spokes',hub:'#8d2417'});m.with(M('iron','#242526'),()=>m.tube([[ax,-.42,.5],[ax,.42,.5]],.018,5))
 for(const s of [1,-1])m.with(M('wood','#3b2114'),()=>m.tube([[-1.0,s*.29,.60],[-.2,s*.30,.60],[.5,s*.33,.74],[1.15,s*.33,.92],[1.62,s*.3,.98]],m.q?.02:[.022,.022,.021,.019,.017],m.q?4:7));m.with(M('wood','#3b2114'),()=>m.tube([[1.55,-.3,.975],[1.55,.3,.975]],.017,5))
 m.with(red,()=>{m.pad(-1.0,-.32,.62,-.12,.32,.74,.03,2,{under:true});m.box(-.16,-.27,.42,.34,.27,.45);m.face([[-.12,-.27,.62],[-.12,.27,.62],[-.14,.27,.45],[-.14,-.27,.45]].reverse())});m.both(()=>m.with(red,()=>{m.grid(6,2,(i,j)=>{const x=mix(-1.0,-.18,i/5);return [x,.31,j?.74+.24*cos((x+.92)*1.7):.72]},()=>[0,1,0],{flip:true});m.grid(6,2,(i,j)=>{const x=mix(-1.0,-.18,i/5);return [x,.285,j?.74+.24*cos((x+.92)*1.7):.72]},()=>[0,-1,0])}))
 seat(m,-.84,0,.90,.54,{mat:M('leather','#e6dfcd'),h:.42,deep:.42,lean:16})
 // folding hood of oiled cloth: ribs that open like a fan behind and above the passenger
 const col=M('canvas','#24392c'),n=[9,5,3][m.q],fan=f=>m.with(col,()=>m.grid(n,9,(i,j)=>{const t=i/(n-1),a=mix(32,192,t)*PI/180,y=[.34,.335,.3,.17,0,-.17,-.3,-.335,-.34][j],e=j===0||j===8,L=(mix(1.0,.60,smooth(.35,1,t))+(i&1?.012:-.012)-(f?.014:0))*(1-.05*(y/.335)**4)*(e?.62:1);return [-.86+cos(a)*L*.86,y*(f?.98:1),1.06+sin(a)*L*.96]},null,{flip:!f}))
 m.moves(11,0,0,0,()=>{fan(false);fan(true)})
 bearer(m,1.32,0,{top:'#2b3f5c',hands:[[.02,.33,.1],[.02,-.33,.1]]});m.moves(17,0,0,0,()=>figure(m,{x:-.62,z:.92,top:'#e9e6dc',legs:'#d9d6cc',lean:10,hat:'topee',turn:-24,reach:.12}))
 if(m.q<1)m.place({x:-.15,y:.375,z:.56},()=>{const b=M('chrome','#a8853a');m.with(b,()=>{m.lathe([[.042,0],[.042,.03],[.028,.036]],9);m.lathe([[.044,.100],[.034,.122],[.014,.148],[0,.152]],9);m.tube([[0,-.09,.02],[0,-.03,.02]],.008,4)});m.with(M('lamp','#ffd9a0'),()=>m.lathe([[.030,.034],[.030,.102]],9))})
}
OLD.chair=m=>{ // two bearers, one passenger under a light roof
 for(const s of [1,-1])m.with(M('wood','#7a5a35'),()=>m.tube([[-1.95,s*.27,1.02],[0,s*.31,.98],[1.95,s*.27,1.02]],.024,m.q?4:6))
 m.with(M('wood','#5d3b22'),()=>{for(const x of [-.38,.36])for(const y of [.29,-.29])m.tube([[x,y,.42],[x,y,1.72]],.016,4);m.box(-.4,-.3,.40,.62,.3,.43);m.box(-.4,-.29,.72,.16,.29,.76)});m.with(M('canvas','#c3a46a'),()=>{m.face([[-.4,.28,.76],[-.4,-.28,.76],[-.44,-.28,1.3],[-.44,.28,1.3]],[1,0,.1]);m.face([[-.41,-.28,.76],[-.41,.28,.76],[-.45,.28,1.3],[-.45,-.28,1.3]],[-1,0,0])})
 const c=M('canvas','#3f5d43');for(const f of [false,true])m.with(c,()=>m.grid(3,5,(i,j)=>[[-.52,0,.52][i],[.4,.36,0,-.36,-.4][j],1.72+[-.1,.0,.09,.0,-.1][j]+(i===1?.05:0)-(f?.01:0)],null,{flip:!f}));for(const x of [1.45,-1.45])bearer(m,x,0,{top:x>0?'#2f3a44':'#3c3a34',hands:[[.02,.27,.15],[.02,-.27,.15]]});figure(m,{x:-.16,z:.80,top:'#efece2',legs:'#e4e0d5',hat:'topee',lean:8})
}
OLD.handcart=m=>{
 for(const s of [1,-1])wheel(m,-.15,s*.52,.38,.05,{style:'spokes',hub:'#4a3322'});m.with(M('wood','#6b4c2e'),()=>{for(const s of [1,-1])m.tube([[-1.25,s*.36,.56],[.9,s*.36,.58],[1.75,s*.30,.92]],.03,m.q?4:6);if(m.q<2)for(let i=0;i<8;i++)m.box(-1.2+i*.26,-.45,.60,-1.0+i*.26,.45,.625);else m.box(-1.2,-.45,.6,.82,.45,.63)});m.with(M('iron','#2b2b2c'),()=>m.tube([[-.15,-.5,.38],[-.15,.5,.38]],.02,4))
 m.with(M('straw','#a08b66'),()=>[[-.85,.2,.63,3],[-.85,-.22,.63,-5],[-.2,.2,.63,-4],[-.2,-.2,.63,6],[.4,.05,.63,88],[-.55,0,.83,8],[.05,.05,.83,-7]].forEach(([x,y,z,a],i)=>m.place({x,y,z,yaw:a},()=>m.q>1?m.stack([[0,0,0,.27,.17],[0,0,.05,.31,.21],[0,0,.15,.31,.21],[0,0,.21,.24,.15]],5):sack(m,i))));bearer(m,1.42,0,{top:'#5b5f63',hands:[[.12,.3,.06],[.12,-.3,.06]],lean:-14})
}
// Motorcycle or scooter with rider: option 11 a full helmet with a visor, else a basin of the 1950s.
OLD.moto=m=>{
 for(const [x,st] of [[-.62,false],[.68,true]])m.moves(st?2:1,x,0,.31,()=>m.place({x,z:.31},()=>{m.with(TYRE,()=>m.lathe([[.25,.03],[.29,.045],[.31,.02],[.31,-.02],[.29,-.045],[.25,-.03]],m.q?8:18,{axis:'y'}));m.with(M('alu','#9a9da0'),()=>{m.lathe([[.25,.03],[.24,0],[.25,-.03]],m.q?8:16,{axis:'y'});if(!m.q)for(let i=0;i<14;i++){const a=i/14*TAU;m.tube([[.03*sin(a),(i&1?.03:-.03),.03*cos(a)],[.245*sin(a+.25),0,.245*cos(a+.25)]],.003,3)}m.lathe([[0,.05],[.05,.05],[.05,-.05],[0,-.05]],8,{axis:'y'})})}))
 m.with(M('iron','#1f2022'),()=>{m.tube([[-.6,.0,.31],[-.32,0,.42],[.2,0,.36],[.45,0,.78]],.026,5);for(const y of [.07,-.07]){m.tube([[-.62,y,.31],[-.4,y,.66]],.016,4);m.tube([[.68,y,.31],[.44,y,.98]],.018,5)}});m.with(M('alu','#777b7e'),()=>{m.pad(-.12,-.13,.24,.24,.13,.52,.05,2,{under:true});m.with(M('chrome','#b9bcbe'),()=>m.tube([[.2,-.13,.36],[0,-.16,.24],[-.7,-.17,.28]],.032,6,true))})
 m.with(M('paint'),()=>{m.ball(.18,0,.80,.25,.13,.12,m.q?6:12,m.q?4:7);fender(m,arcs(-.62,.31,.36,60,175,6),0,.13,{lip:.04});fender(m,arcs(.68,.31,.35,30,140,6),0,.12,{lip:.04})});m.with(M('leather','#1b1b1c'),()=>m.pad(-.62,-.13,.74,.0,.13,.83,.05,2,{under:true}));m.with(M('chrome','#b9bcbe'),()=>m.tube([[.36,.34,1.02],[.46,.18,1.05],[.46,-.18,1.05],[.36,-.34,1.02]],.013,5));roundLamp(m,.62,0,.86,.085);roundLamp(m,-.94,0,.62,.04,{dir:-1,kind:'tail'})
 figure(m,{x:-.18,z:.86,top:'#4b5a50',legs:'#3a3b3e',hat:'helmet',lean:-4,hands:[[.5,.31,.18],[.5,-.31,.18]]});m.moves(11,0,0,0,()=>m.place({x:-.18,z:.86,pitch:-4},()=>{const A=range(-180,180,m.q?8:16),B=m.q?[-.66,-.14,.36,.8,1]:[-.74,-.42,-.14,.10,.36,.62,.86,1],see=(a,h)=>abs(a)<64&&h>-.15&&h<.37;m.grid(A.length,B.length,(i,j)=>{const a=A[i]*PI/180,r=sqrt(max(0,1-B[j]**2)),k=see(A[i],B[j])?.965:1;return [.020+.152*r*cos(a)*k,.130*r*sin(a)*k,.782+.152*B[j]]},null,{wrap:true,cell:(i,j)=>see((A[i]+A[i+1])/2,(B[j]+B[j+1])/2)?M('glass','#4d5357'):M('paint')})}));plate(m,-.97,.5,.22,.14,true)
}
// ---- Box-shaped bodies: vans, minibuses, buses, lorry cabs. Heights are real metres here.
// L tail and nose, W half width, z sill and roof edge, zb top of the lower panels (above the wheel arches); side, tail and nose are insets by
// height; bands [[up to height, material]...]; panes side windows [x0,x1,z0,z1,lean of the front edge] for l(eft) and r(ight); ws and rw the
// windscreen and rear window [station, z0, z1]; axles [[x, radius, width, wheel style, steers]...].
// A window or doorway with real depth: rounded or arched corners, a reveal, a set-back sash and its bars.
// st turns the running coordinate into a station; r is [corner width, corner height] at the top and the same at the bottom.
function sash(m,s,st,[a,b,z0,z1],{rt=[0,0],rb=[0,0],mat,frame,inside,fw=.04,deep=.045,top=0,bars=[],door=false}){
 const n=[5,2,1][m.q],ring=(d)=>{const A=a+d[0],B=b-d[0],Z0=z0+d[1],Z1=z1-d[1],o=[],c=(cx,cz,rx,rz,f)=>{if(rx<1e-4){o.push([cx,cz]);return}rx=max(.002,rx-d[0]);rz=max(.002,rz-d[1]);for(let i=0;i<=n;i++){const t=(f+i/n)*PI/2;o.push([cx-(f===0||f===3?1:-1)*rx+rx*cos(t),cz-(f<2?1:-1)*rz+rz*sin(t),abs(cos(t))>.71?2:0])}};c(B,Z1,rt[0],rt[1],0);c(A,Z1,rt[0],rt[1],1);c(A,Z0,rb[0],rb[1],2);c(B,Z0,rb[0],rb[1],3);o.push(o[0]);return o}
 const P=(p,off)=>{const q=st(p[0]);return add(s.at(q,p[1]),s.side(q,p[1]),-off)},R=ring([0,0]),k=(b-a)/abs(len(sub(P([b,z1],0),P([a,z1],0)))||1)
 // filled corners
 const fill=(cx,cz,r,f,i0)=>{if(r[0]<1e-4)return;const N=s.side(st(cx),cz);for(const [mt,off,fl] of [[mat,0,0],[inside,.05,1]])if(mt)m.with(mt,()=>{const c=P([cx,cz],off),v=[];for(let i=0;i<=n;i++)v.push(P(R[i0+i],off));for(let i=0;i<n;i++)m.face(fl?[c,v[i+1],v[i]]:[c,v[i],v[i+1]],fl?N.map(x=>-x):N)})}
 let i=0;const step=r=>r[0]<1e-4?1:n+1;fill(b,z1,rt,0,i);i+=step(rt);fill(a,z1,rt,1,i);i+=step(rt);fill(a,z0,rb,2,i);i+=step(rb);fill(b,z0,rb,3,i)
 if(m.q)return
 const uv=i=>[2.5,R[i][2]||0];m.with(frame,()=>{m.grid(R.length,2,(i,j)=>P(R[i],j?deep:-.004),null,{flip:true,uv})
  if(!door){const I=ring([fw*k,fw]);m.grid(R.length,2,(i,j)=>P(j?I[i]:R[i],deep*.6),(i)=>s.side(st(R[i][0]),R[i][1]),{flip:true,uv})
   const L=(p,w)=>s.line(m,p,w,{off:-deep*.6+.002,mat:frame});if(top)L([a+fw*k,(a+b)/2,b-fw*k].map(t=>[st(t),z1-top]),.032);for(const x of bars)L([[st(x),z0+fw],[st(x),z1-fw*(rt[0]>.1?2:1)]],.03)}})
}
// Puts such windows into every hole of a coach body.
function glaze(m,s,c,ps,gaps,WS,RW,sd,band){
 const o=c.sash,X=x=>[x],at=z=>band(z);for(const p of ps){const up=p[2]>2.5,w=p[1]-p[0],r=(up?o.up:o.low)||o,rt=r.arch?[w/2,r.arch]:[r.r||0,r.r||0];sash(m,s,X,p,{rt,rb:r.arch?[0,0]:rt,mat:at(p[3]-.02),inside:M('plastic',c.trim),frame:p[5]||o.frame,top:r.top||0,fw:o.fw,bars:o.split&&w>o.split?[(p[0]+p[1])/2]:[]})}
 for(const g of gaps)sash(m,s,X,g,{rt:o.gapArch?[(g[1]-g[0])/2,o.gapArch]:[0,0],mat:at(g[3]-.02),inside:M('plastic',c.trim),frame:o.frame,door:true})
 for(const [L,tail] of [[WS,false],[RW,true]])for(const [e,z0,z1,,f] of L){const whole=f===undefined,a=tail?(whole?-e:f):e,b=tail?e:(whole?10-e:f);if(whole&&sd<0)continue;const w=(b-a)*.87,q=(z0>2.5?o.up:o.low)||o,rx=(q.er||0)/.87;sash(m,s,t=>t,[a,b,z0,z1],{rt:q.earch?[(b-a)/2,q.earch]:[rx,q.er||0],rb:q.earch?[0,0]:[rx,q.er||0],mat:at(z1-.02),inside:M('plastic',c.trim),frame:o.frame,fw:o.fw,top:0})}
}
const uniq=a=>[...new Set(a.map(v=>+v.toFixed(4)))].sort((a,b)=>a-b)
function coach(m,c){
 const q=m.q,W=c.W,[xa,xb]=c.L,[z0,z1]=c.z,zb=c.zb,up=c.crown??.06,wt=W-c.side.at(-1)[1],zk=z1-.32,rise=y=>up*(1-min(1,y/wt)**2.6),see=q<=(c.see??0)
 const X=c.axles.map(a=>a[0]),ra=c.arch||(c.axles[0]?.[1]??0)+.07,s=new Shell({lo:z0,hi:z1,xr:c.tail.map(([z,i])=>[z,xa+i]),xf:c.nose.map(([z,i])=>[z,xb-i]),w:c.side.map(([z,i])=>[z,W-i]),rr:c.corner[0],rf:c.corner[1],br:c.bow[0],bf:c.bow[1],belly:c.belly||0,
  z:(x,h,y=9)=>h<=zk?h:h+(h-zk)/(z1-zk)*rise(y),roof:(x,y)=>z1+rise(abs(y))})
 const WS=!c.ws?[]:Array.isArray(c.ws[0])?c.ws:[c.ws],RW=!c.rw?[]:Array.isArray(c.rw[0])?c.rw:[c.rw],F=[[0,.33,.67,1,1.33,1.67,2],[0,.6,1,1.5,2],[0,1,2]][q],A=uniq([...F,...RW.flatMap(w=>[w[0],w[4]??0]).filter(t=>t<2)]),B=uniq([...F.map(t=>5-t),...WS.flatMap(w=>[w[0],w[4]??5]).filter(t=>t<5)]),bends=uniq([...c.side.map(v=>v[0]),...c.bands.map(b=>b[0])]),band=z=>(c.bands.find(b=>z<b[0])||c.bands.at(-1))[1],trim=M('plastic',c.trim||'#b9b3a2');s.band=band;s.cover=c.roof||band(9)
 const holes=[...Object.values(c.gaps||{}),...(see?Object.values(c.doors||{}):[])].flat() // both halves have the rows of all doors, or they would not meet in the middle of the front
 const lean=p=>{const k=p[4]||0,h=p[3]-p[2],f=z=>p[1]+k*(z-p[2])/h;return k?[f(z0),f(z1)]:[p[1]]}
 m.both(sd=>{
  // lower panels, cut out over the wheels and, where one can look inside, at the doors
  const doors=c.doors?.[sd>0?'l':'r']||[],gaps=[...(c.gaps?.[sd>0?'l':'r']||[]),...(see?doors:[])],hole=(x,z)=>gaps.some(g=>x>g[0]&&x<g[1]&&z>g[2]&&z<g[3]),N=[18,9,4][q],cut=[];for(const [x,r] of c.axles)if(x+ra<xb-.02){cut.push([x-ra,0]);for(let i=0;i<=N;i++){const e=x-ra*cos(PI*i/N);cut.push([e,r+sqrt(max(0,ra*ra-(e-x)**2))])}cut.push([x+ra,0])}for(const x of uniq(gaps.flatMap(g=>[g[0],g[1]])))cut.push([x,0]);cut.sort((a,b)=>a[0]-b[0]);const qs=[...A,...cut.map(v=>[v[0]]),...B],ft=[...A.map(()=>0),...cut.map(v=>v[1]),...B.map(()=>0)]
  const low=uniq([z0,...c.bands.map(b=>b[0]),...c.side.map(v=>v[0]),...holes.map(g=>g[2]),zb].filter(z=>z>=z0&&z<=zb)),lo=q>1?uniq([z0,...holes.map(g=>g[2]),zb]):low,gone=(i,z)=>Array.isArray(qs[i])&&Array.isArray(qs[i+1])&&hole((qs[i][0]+qs[i+1][0])/2,z);s.skin(m,qs,lo,{foot:ft,cut:true,cell:(i,j)=>gone(i,(lo[j]+lo[j+1])/2)?null:band((lo[j]+lo[j+1])/2)})
  if(q<2)for(const [x,r] of c.axles)if(x+ra<xb-.02){const h=z0+.02,a0=h>r?Math.asin(min(1,(h-r)/ra)):0,ark=range(a0,PI-a0,N).map(a=>[x+ra*cos(a),r+ra*sin(a)]),e=a0?ark:[[x+ra,h],...ark,[x-ra,h]],P=e.map(([x,z])=>s.at([x],z))
   // a lip of black rubber, or the turned edge of the sheet where the wings are painted; behind it darkness
   if(c.lip||q)m.with(c.lip||RIM,()=>m.grid(e.length,2,(i,j)=>[P[i][0],P[i][1]+(j?.004:-.05),P[i][2]]));else m.with(RIM,()=>m.grid(e.length,3,(i,j)=>{if(j<2)return [P[i][0],P[i][1]+(j?.014:-.05),P[i][2]];const [X,Z]=e[i],l=Z>r?Math.hypot(X-x,Z-r):abs(X-x),p=s.at([X+(X-x)/l*.034],Z>r?Z+(Z-r)/l*.034:Z);return [p[0],p[1]+.002,p[2]]}))
   m.with(WELL,()=>{m.grid(e.length,2,(i,j)=>[P[i][0],P[i][1]-(j?.05:.5),P[i][2]]);m.face(e.map(([a,z],i)=>[a,P[i][1]-.5,z]).reverse(),[0,1,0])})}
  // upper panels with the windows of this side
  const ps=(c.panes?.[sd>0?'l':'r']||c.panes?.both||[]),E=[];for(const g of gaps)E.push([[g[0]],g[0]],[[g[1]],g[1]]);for(const p of ps){E.push([[p[0]],p[0]],[lean(p),p[1]]);if(!q&&p[1]-p[0]>1.6)E.push([[(p[0]+p[1])/2],(p[0]+p[1])/2])}E.sort((a,b)=>a[1]-b[1]);const xs=E.filter((e,i)=>!i||e[1]-E[i-1][1]>.004),us=[...A,...xs.map(e=>e[0]),...B],mid=i=>i<A.length-1?(us[i]+us[i+1])/2:i>=A.length+xs.length?(us[i]+us[i+1])/2:i<A.length||i===A.length+xs.length-1?null:[(xs[i-A.length][1]+xs[i-A.length+1][1])/2]
  const zs=uniq([zb,z1,...ps.flatMap(p=>[p[2],p[3]]),...holes.map(g=>g[3]),...[...WS,...RW].flatMap(w=>[w[1],w[2]]),...(q>1?[]:[...c.bands.map(b=>b[0]),...c.side.map(v=>v[0]),...c.nose.map(v=>v[0])])].filter(z=>z>=zb-1e-6&&z<=z1+1e-6))
  const isG=(i,j)=>{const u=mid(i),z=(zs[j]+zs[j+1])/2;if(u===null)return false;if(typeof u==='number')return u<2?RW.some(w=>u<w[0]&&u>(w[4]??0)&&z>w[1]&&z<w[2]):WS.some(w=>u>w[0]&&u<(w[4]??5)&&z>w[1]&&z<w[2]);return ps.some(p=>u[0]>p[0]&&u[0]<p[1]&&z>p[2]&&z<p[3])},open=(i,j)=>{const u=mid(i);return Array.isArray(u)&&hole(u[0],(zs[j]+zs[j+1])/2)}
  // the two panels have columns of their own: a narrow strip behind their joint keeps light from coming through the hair lines between them
  if(q<2){let x=s.level(zb).a;for(const [a,b] of [...gaps.filter(g=>g[2]<zb&&g[3]>zb).map(g=>[g[0],g[1]]).sort((a,b)=>a[0]-b[0]),[s.level(zb).b]]){if(a-x>.1)s.line(m,range(x,a,Math.ceil((a-x)/1.5)+1).map(x=>[[x],zb]),.05,{off:-.009,mat:band(zb-.01),slim:false});x=b}}
  const view=(u,z)=>{const l=typeof u==='number'?(u<2.5?RW:WS).map(w=>[0,0,w[1],w[2]]):ps,p=l.find(p=>z>p[2]-.01&&z<p[3]+.01)||l[0];return pane(p?p[2]:z,p?p[3]:z+.6)}
  s.skin(m,us,zs,{cell:(i,j)=>open(i,j)||isG(i,j)?null:band((zs[j]+zs[j+1])/2)});if(!see)s.skin(m,us,zs,{cell:(i,j)=>!open(i,j)&&isG(i,j)?(c.tint||GLASS):null,uv:(i,j)=>view(us[i],zs[j])});s.lid(m,us,[[1,.8,.45,0],[1,.5,0],[1,0]][q],{cell:()=>c.roof||band(z1),mark:c.sheets??(xb-xa>6?2.1:xb-xa>4?2.6:0)})
  if(see){m.with(GLASS,()=>m.pane(()=>s.skin(m,us,zs,{set:c.sash&&!q?.035:0,cell:(i,j)=>isG(i,j)?(c.tint||GLASS):null})));m.with(trim,()=>{m.inside(()=>{s.skin(m,us,zs,{inn:.05,cell:(i,j)=>isG(i,j)||open(i,j)?null:m.m});if(!c.noLid)s.lid(m,us,[1,.5,0],{inn:.06});m.with(c.trimLow||trim,()=>s.skin(m,us,uniq([c.floor??z0+.1,...gaps.map(g=>g[2]).filter(z=>z>(c.floor??z0+.1)&&z<zb),zb]),{inn:.055,cell:(i,j)=>open(i,0)||(Array.isArray(mid(i))&&hole(mid(i)[0],zb-.05))?null:m.m}))})})}
  if(c.sash&&q<2)glaze(m,s,c,ps,gaps,WS,RW,sd,band)
  else if(q<2){const S=c.seal||SEAL,w=c.sealW||.026,L=(p,t=S,v=w)=>s.line(m,p,v,{off:.004,mat:t,slim:t[3]!==K.rubber})
   for(const p of ps){const f=lean(p),a=[p[0]],e=w/2,Z=[p[2],...bends.filter(z=>z>p[2]+.03&&z<p[3]-.03),p[3]],wide=z=>[[shift(a,-e),z],[shift(f,e),z]];L(wide(p[2]));L(wide(p[3]));L(Z.map(z=>[a,z]));L(Z.map(z=>[f,z]));if(c.top&&!q&&p[3]-p[2]>.5)L([[a,p[3]-c.top],[f,p[3]-c.top]],S,.02);if(c.slide&&!q&&p[1]-p[0]>.9)L([[[(p[0]+p[1])/2],p[2]],[[(p[0]+p[1])/2],p[3]]],S,.03)}
   for(const [wq,a,b,split] of WS){const f=[wq,...B.filter(t=>t>wq+.05)];for(const z of [a,b])L(f.map(t=>[t,z]));L([[wq,a],[wq,b]]);if(split&&sd>0)L([[5,a],[5,b]],S,split)}
   for(const [rq,a,b] of RW){const f=[...A.filter(t=>t<rq-.05),rq];for(const z of [a,b])L(f.map(t=>[t,z]));L([[rq,a],[rq,b]])}}
  for(const d of doors)doorway(m,s,d,{see,bends:see?bends:uniq([...bends,...zs]),deck:c.floor??z0+.1,well:!c.sash,view:view([0],d[3]-.4)})
 })
 if(!q&&!c.sash&&WS.length){const h=WS.reduce((a,b)=>b[1]<a[1]?b:a)[1],l=.54*W,on=(y,z,o)=>{const u=s.find(y,z);return add(s.at(...u),s.side(...u),o)};m.with(BLACK,()=>{for(const y of [.10,.08-.76*W]){m.tube([on(y,h-.035,.010),on(y+.45*l,h+.04,.030)],.008,4);m.tube([on(y+.05*l,h+.042,.020),on(y+.55*l,h+.054,.024),on(y+1.05*l,h+.060,.020)],.007,4)}})} // wipers, parked
 m.with(BLACK,()=>{if(q)m.box(xa+.12,-W+.1,z0+.02,xb-.12-c.corner[1]*.9,W-.1,z0+.07,'u');else m.both(()=>{const Q=[...A,...B];m.grid(Q.length,2,(i,j)=>{const p=s.at(Q[i],z0+.02);return[p[0],j?0:p[1]-.008,z0+.03]},()=>[0,0,-1])});if(q>1)for(const [x,r] of c.axles)if(x+ra<xb-.02)m.box(x-ra,-W+.4,z0+.04,x+ra,W-.4,r+ra,'dufb')})
 for(const [x,r,w,style,steer] of c.axles)for(const e of [1,-1])wheel(m,x,e*(W-w/2-.03),r,w,{style:style||'truck',steer:!!steer,hub:c.hub||'#8f9294'})
 // Inside: a floor that keeps clear of wheels and steps, and boxes over the wheels. They stand open to the street, where the housing closes them.
 m.wells=[];m.gates=[];if(!q){const f=c.floor??z0+.1;for(const sd of [1,-1])for(const d of c.doors?.[sd>0?'l':'r']||[])m.gates.push([d[0],d[1],sd,d[3],d[2]]);for(const [x,r] of c.axles)if(r+ra>f)m.wells.push([max(xa+.1,x-ra-.015),min(xb-.16,x+ra+.015),r+ra+.015])
  if(c.axles.length){slab(m,s,f,.03,M('plastic','#54585a'),BLACK,0,5,.052,[...m.wells.map(w=>[w[0],w[1],W-.56]),...m.gates.filter(g=>f-g[4]>.1).map(g=>[g[0],g[1],W-.42,g[2]])]);m.both(()=>m.with(M('plastic','#8f918c'),()=>{for(const [x0,x1,h] of m.wells)m.box(x0,W-.57,f,x1,W-.053,h,'dl')}))}}
 m.shells={body:s,cab:s};c.extra?.(m,s,c);return s
}
// Lettering above a windscreen, w wide with its foot at height z: it follows the bowed front across and, bend by bend, upward.
function onFront(m,s,c,A,w,z,col,n=6){
 const h=w/A.aspect,at=(y,z)=>{const u=s.find(y,z);return add(s.at(...u),s.side(...u),.010)},R=[[z,0]];let l=0,q=z,a=at(0,z)
 while(l<h&&q<c.z[1]-.03){const next=min(q+.02,...c.nose.map(v=>v[0]).filter(v=>v>q+1e-4)),b=at(0,next);l+=Math.hypot(b[0]-a[0],b[2]-a[2]);a=b;q=next;if(l>=h||c.nose.some(v=>v[0]===q))R.push([q,min(1,l/h)])}
 m.with(M('word',col),()=>{for(let i=0;i<n;i++)for(let j=1;j<R.length;j++){const y=[-w/2+w*i/n,-w/2+w*(i+1)/n],u=[mix(A.u0,A.u1,i/n),mix(A.u0,A.u1,(i+1)/n)],v=[mix(A.v1,A.v0,R[j-1][1]),mix(A.v1,A.v0,R[j][1])];m.face([at(y[0],R[j-1][0]),at(y[1],R[j-1][0]),at(y[1],R[j][0]),at(y[0],R[j][0])],null,[[u[0],v[0]],[u[1],v[0]],[u[1],v[1]],[u[0],v[1]]])}})
}
// What stands on a roof: hatches in their rubber frames, ventilators. Each one is [x, y, half length, half width, height].
function topside(m,s,l,mat=m.m){for(const [x,y,a,b,h] of l){const z=s.roof(x,abs(y)+b);if(m.q<2)m.with(SEAL,()=>m.box(x-a-.03,y-b-.03,z-.03,x+a+.03,y+b+.03,z+.016,'d'));m.with(mat,()=>m.q?m.box(x-a,y-b,z-.03,x+a,y+b,z+h,'d'):m.pad(x-a,y-b,z-.03,x+a,y+b,z+h,min(.04,h*.6),2))}}
// Folding or sliding door: [x0,x1,z0,z1,leaves,frame material]. Where one can look inside, its leaves are panes in frames, set back into an opening, with a step
// and a pole to hold on to behind them; from afar it is drawn on the side. bends are the heights at which the side turns inward, deck is the floor of the cabin.
function doorway(m,s,[a,b,z0,z1,n=2,fr=M('alu','#8d9193')],{see=false,bends=[],deck=z0,well=false,view}={}){
 const q=m.q,w=(b-a)/n,Z=[z0,...bends.filter(z=>z>z0+.04&&z<z1-.04),z1],k=Z.length,rail=mix(z0,z1,.36),up=(x,v,o)=>s.line(m,Z.map(z=>[[x],z]),v,{mat:fr,slim:!see,...o}),across=(x0,x1,z,v,o)=>s.line(m,[[[x0],z],[[x1],z]],v,{mat:fr,slim:!see,...o})
 for(let i=0;i<n;i++){const x0=a+w*i,x1=x0+w
  if(!see){const G=fr[3]===K.paint?[rail,...Z.filter(z=>z>rail+.03)]:Z,g=G.length-1;s.patch(m,2,g+1,(u,v)=>[[mix(x0,x1,u)],G[Math.round(v*g)]],{off:.004,mat:M('glass','#6f7876'),skirt:false,uv:()=>view});if(q<2){for(const x of [x0+.02,x1-.02])up(x,.045,{off:.007});for(const [z,v] of [[z0+.04,.08],[rail,.04],[z1-.03,.06]])across(x0,x1,z,v,{off:.0085})}continue}
  const P=(x,z,o)=>add(s.at([x],z),s.side([x],z),-o),o=q?{off:-.028}:{off:-.040,thick:.022},leaf=(l,cell)=>m.grid(2,l.length,(u,v)=>P(u?x1-.01:x0+.01,l[v],.036),()=>[0,1,0],{flip:true,cell}),low=[...Z.filter(z=>z<rail-.03),rail],top=[rail,...Z.filter(z=>z>rail+.03)],solid=fr[3]===K.paint
  if(solid){leaf(low,(i,j)=>s.band((low[j]+low[j+1])/2));m.inside(()=>m.with(M('plastic','#8f8a7c'),()=>m.grid(2,low.length,(u,v)=>P(u?x1-.01:x0+.01,low[v],.040),()=>[0,-1,0])))}m.with(GLASS,()=>m.pane(()=>leaf(solid?top:Z))) // painted doors are of sheet metal below the rail
  for(const x of [x0+.028,x1-.028])up(x,.05,o);for(const [z,v] of [[z0+.045,.09],[rail,.04],[z1-.04,.08]])across(x0+.05,x1-.05,z,v,o)
 }
 if(!see)return;const P=(x,z,o)=>add(s.at([x],z),s.side([x],z),-o),Y=P(a,z0,.05)[1],y=Y-(well&&deck-z0>.1?.37:.03)
 if(well)m.with(BLACK,()=>{for(const [x,e] of [[a,1],[b,-1]])m.grid(k,2,(i,j)=>P(x,Z[i],j?.07:-.002),()=>[e,0,0],{flip:e<0});m.grid(2,2,(i,j)=>P(i?b:a,z1,j?.07:-.002),()=>[0,0,-1]);m.grid(2,2,(i,j)=>P(i?b:a,z0,j?.07:-.002),()=>[0,0,1],{flip:true})})
 m.inside(()=>{m.with(M('rubber','#3a3c3d'),()=>m.face([[a,y,z0+.01],[b,y,z0+.01],[b,Y,z0+.01],[a,Y,z0+.01]],[0,0,1]));m.with(M('alu','#9a9d9e'),()=>m.face([[b,y,z0],[a,y,z0],[a,y,deck+.004],[b,y,deck+.004]],[0,1,0]))
  if(!well||q)return;m.with(M('plastic','#77797a'),()=>{m.face([[a,y,z0],[a,Y,z0],[a,Y,deck],[a,y,deck]],[1,0,0]);m.face([[b,Y,z0],[b,y,z0],[b,y,deck],[b,Y,deck]],[-1,0,0])});m.with(M('coat','#d39a1c'),()=>m.tube([[(a+b)/2,Y-.40,deck],[(a+b)/2,Y-.40,z1+.02]],.017,6))})
}
// Rows of double seats either side of the aisle with some passengers. face 1 looks forward.
let PAX=0
function rows(m,xs,z,W,{mat=M('leather','#3b4a55'),h=.56,w=.84,pax=.5,seed=5,seats=[1,-1],low=true,plain=false}={}){
 const r=rng(seed),C=['#d9d5ca','#6f7d8c','#a3493f','#2f3b4b','#c7a86a','#5d7358','#8a8f96','#e4e0d6'];m.uvw=1
 for(const x of xs)for(const s of seats){const y=s*(W-.09-w/2),over=(m.wells||[]).find(o=>x+.38>o[0]&&x-.18<o[1]&&o[2]>z),foot=z;if(m.q>1||(m.gates||[]).some(g=>g[2]===s&&g[3]>z+.3&&x+.38>g[0]&&x-.18<g[1]))continue;if(over)z=max(z,over[2]-.29);if(m.q||plain)m.with(mat,()=>{m.box(x-.1,y-w/2,z+.3,x+.36,y+w/2,z+.44,'db');m.box(x-.16,y-w/2,z+.3,x-.06,y+w/2,z+.44+h,'d')});else{seat(m,x,y,z+.44,w-.03,{mat,h,deep:.4,thick:.1});m.with(M('alu','#80858a'),()=>m.tube([[x+.1,y-s*.1,z],[x+.1,y-s*.1,z+.34]],.02,5))}
  for(const e of [1,-1])if(r()<pax)m.moves(40+(PAX++)%200,0,0,0,()=>figure(m,{x:x+.06,y:y+e*w*.24,z:z+.44,lean:9,skin:SKIN[floor(r()*4)],top:C[floor(r()*8)],hair:pick(r,HAIRS),long:r()<.45,turn:r()<.55?(r()-.5)*96:0,lite:true,low}));z=foot}
 m.uvw=0
}
const bay=(a,b,n,gap=.06)=>range(0,n-1,n-1).map(i=>[mix(a,b,i/n)+gap/2,mix(a,b,(i+1)/n)-gap/2]),win=(l,z0,z1)=>l.map(p=>[p[0],p[1],z0,z1])
const rider=(m,x,y,z,o={})=>{m.uvw=1;seat(m,x,y,z,.5,{mat:M('leather','#2d2f31'),lean:10});const w=[x+.46,y,z+.34];steering(m,w[0],w[1],w[2],o.r||.21,o.tilt??32);figure(m,{x:x+.06,y,z,lean:8,top:o.top||'#d9dcd9',skin:SKIN[o.who||1],hat:o.hat,wheel:[.40,0,.34,o.r||.21,o.tilt??32]});m.uvw=0}
const lampBar=(m,x0,x1,y,z)=>(m.glow??=[[9,z-.04,abs(y)]],m).with(M('lamp','#fff1d8'),()=>m.box(x0,y-.05,z-.03,x1,y+.05,z,'u'))
const COACH={}
// ---- Vans
const VAN={L:[-2.33,2.36],W:.85,z:[.22,1.86],zb:.98,crown:.10,corner:[.13,.24],bow:[.05,.12],belly:.012,
 side:[[.22,.05],[.34,.01],[.62,0],[.98,.012],[1.5,.075],[1.74,.125],[1.82,.165],[1.86,.21]],tail:[[.22,.06],[.36,0],[.98,.01],[1.6,.06],[1.8,.12],[1.86,.17]],nose:[[.22,.10],[.34,.01],[.6,0],[.78,.03],[.92,.13],[1.02,.33],[1.5,.82],[1.76,1.10],[1.86,1.24]],
 bands:[[.36,M('plastic','#2b2c2d')],[9,M('paint')]],ws:[3.42,1.06,1.72],rw:[.88,1.08,1.66],axles:[[-1.285,.32,.19,'steel'],[1.285,.32,.19,'steel',1]],arch:.375,lip:M('paint'),trim:'#8f8b82',sealW:.02,hub:'#83878a'}
const vanFace=(m,s,c)=>{decal(m,s,0,.79,.34,.075,{p:5,off:.006,mat:M('iron','#1c1d1e')});if(m.q<2)decal(m,s,0,.585,.40,.032,{p:6,off:.005,mat:M('iron','#1c1d1e')});m.both(()=>{if(m.q<2)s.patch(m,2,2,(u,v)=>[mix(3.02,3.2,u),mix(.73,.89,v)],{off:.0045,mat:M('amber')});if(!m.q)s.line(m,[3.33,3.67,4,4.33,4.67,5].map(t=>[t,.955]),.007,{off:.0015,mat:M('rubber','#0b0b0c')});s.patch(m,m.q?4:7,3,(u,v)=>[mix(3.25,4.12,u),mix(.70,.92-.02*u,v)],{off:.005,mat:M('head')});s.patch(m,3,3,(u,v)=>[mix(1.05,1.8,u),mix(.74,1.16,v)],{off:.007,mat:M('tail')})});plate(m,c.L[1]+.012,.47);plate(m,c.L[0]-.004,.76,.52,.11,true)
 mirrors(m,c.L[1]-1.02,c.W-.05,1.12,M('plastic','#212223'));if(!m.q){m.both(sd=>{for(const x of [.42,1.02,-.62])s.line(m,range(.4,.98,4).map(z=>[[x],z]),.007,{off:.0016,mat:M('rubber','#0d0d0e')});s.line(m,range(-1.9,.42,6).map(x=>[[x],1.0]),.016,{off:.003,mat:M('rubber','#1d1e1f')});const p=s.at([.52],.86);m.with(BLACK,()=>m.pad(.46,p[1]-.01,.84,.62,p[1]+.022,.875,.01,1))});rider(m,.42,-.38,.72,{r:.19,tilt:42});m.uvw=1;seat(m,.42,.38,.72,.52,{mat:M('leather','#2d2f31')});m.with(M('plastic','#26272a'),()=>m.pad(.98,-.74,.82,1.3,.74,1.06,.08,2));m.uvw=0}}
COACH.van=m=>coach(m,{...VAN,panes:{both:[[.46,1.02,1.08,1.64,-.38],[-.56,.34,1.08,1.62],[-1.95,-.66,1.08,1.60]]},extra(m,s,c){vanFace(m,s,c);if(m.q<1){rows(m,[-.35,-1.15,-1.8],.36,.78,{pax:.35,seed:9});m.moves(12,0,0,0,()=>{for(const e of [1,-1]){const A=ART.hospital,p=s.at([-.7],.72),w=.86;m.word(A,[-.95+(e>0?w/2:-w/2),e*(p[1]+.005),.70],[e>0?-w:w,0,0],[0,0,w/A.aspect],'#164b33');const B=ART.hospitalEn,v=1.24;m.word(B,[-.95+(e>0?v/2:-v/2),e*(p[1]+.006),.58],[e>0?-v:v,0,0],[0,0,v/B.aspect],'#1d5a3e')}})}}})
// Goods van without side windows behind the door.
COACH.goods=m=>coach(m,{...VAN,rw:null,panes:{both:[[.46,1.02,1.08,1.64,-.38]]},extra(m,s,c){vanFace(m,s,c);if(!m.q){m.both(()=>{s.line(m,range(.4,1.7,5).map(z=>[[-.6],z]),.007,{off:.0016,mat:M('rubber','#0d0d0e')});s.line(m,range(.4,1.7,5).map(z=>[[.38],z]),.007,{off:.0016,mat:M('rubber','#0d0d0e')})})}}})
// Hospital ambulance of today: long high-roofed van.
COACH.ambulance=m=>coach(m,{...VAN,L:[-3.0,2.75],W:.99,z:[.26,2.5],zb:1.12,crown:.09,corner:[.12,.26],
 side:[[.26,.05],[.4,.01],[.8,0],[1.12,.008],[1.9,.075],[2.3,.12],[2.44,.17],[2.5,.24]],tail:[[.26,.05],[.4,0],[1.2,.01],[2.2,.05],[2.42,.11],[2.5,.18]],nose:[[.26,.10],[.4,.01],[.7,0],[.92,.05],[1.08,.20],[1.18,.45],[1.7,.92],[1.95,1.14],[2.25,1.42],[2.5,1.75]],
 bands:[[.40,M('plastic','#2b2c2d')],[9,M('paint')]],ws:[3.42,1.22,1.93],rw:[.8,1.35,1.95],axles:[[-1.75,.34,.21,'steel'],[1.85,.34,.21,'steel',1]],arch:.40,panes:{l:[[.72,1.36,1.24,1.86,-.40],[-1.1,-.1,1.4,1.95]],r:[[.72,1.36,1.24,1.86,-.40],[-1.1,-.1,1.4,1.95]]},tint:M('glass','#4b5557'),
 extra(m,s,c){vanFace(m,s,{...c,W:c.W});stripes(m,s,[[1.2,.09,'#1f7a4c'],[1.08,.05,'#e8b50f']],-2.86,1.7);if(m.q<2){m.with(M('plastic','#eceae4'),()=>m.pad(.35,-.62,2.56,.72,.62,2.63,.03,2));for(const e of [1,-1])m.with(M('coat','#123c9a'),()=>m.pad(.4,e*.42-.16,2.62,.67,e*.42+.16,2.72,.04,2));for(const e of [1,-1]){const A=ART.ambulance,w=1.5,p=s.at([-.9],1.02);m.word(A,[-1.75+(e>0?w/2:-w/2),e*(p[1]+.006),.76],[e>0?-w:w,0,0],[0,0,w/A.aspect],'#b3201c')}onFront(m,s,c,ART.ambulanceZh,.72,2.06,'#b3201c',4)}}})
// Painted bands that follow the side: [height, width, colour].
const stripes=(m,s,l,a,b)=>m.q<2&&m.both(()=>{for(const [z,w,c] of l)s.line(m,range(a,b,m.q?2:6).map(x=>[[x],z]),w,{off:.003,mat:M('coat',c)})})
// ---- Public light buses: the square fourteen-seater of the 1970s and the long rounded one of today.
const lightBus=(m,s,z,x,ink='#f1e7c9',on=1,w=2.7)=>{if(m.q)return;for(const e of [1,-1]){const A=ART.minibus,p=s.at([x],z);m.word(A,[x+(e>0?w/2:-w/2),e*(p[1]+.008),z-w/A.aspect/2],[e>0?-w:w,0,0],[0,0,w/A.aspect],ink,on)}}
COACH.minibus75=m=>coach(m,{L:[-2.75,2.95],W:.96,z:[.30,2.18],zb:1.05,crown:.12,corner:[.2,.24],bow:[.07,.13],belly:.01,side:[[.3,.04],[.45,0],[1.05,.004],[1.75,.05],[2.0,.09],[2.12,.15],[2.18,.23]],tail:[[.3,.05],[.45,0],[1.2,.01],[1.8,.05],[2.08,.12],[2.18,.21]],nose:[[.3,.07],[.45,.01],[.8,0],[1.05,.05],[1.85,.36],[2.05,.46],[2.18,.62]],
 bands:[[.80,M('paint')],[1.04,M('paint2')],[9,M('paint')]],ws:[3.45,1.12,1.80],rw:[.9,1.18,1.76],axles:[[-1.35,.35,.19,'truck'],[1.75,.35,.19,'truck',1]],arch:.42,lip:M('paint'),floor:.62,trim:'#b7b09a',seal:M('alu','#a6a9aa'),sealW:.03,top:.18,hub:'#c9c4b4',
 panes:{l:[[-2.42,-1.72,1.16,1.76],[-1.64,-.86,1.16,1.76],[-.78,0,1.16,1.76],[.86,1.5,1.16,1.76],[1.6,2.24,1.16,1.76,-.16]],r:[[-2.42,-1.72,1.16,1.76],[-1.64,-.86,1.16,1.76],[-.78,0,1.16,1.76],[.08,.86,1.16,1.76],[.94,1.5,1.16,1.76],[1.6,2.24,1.16,1.76,-.16]]},doors:{l:[[.08,.78,.5,1.92,2,M('paint')]]},
 extra(m,s,c){topside(m,s,[[-.5,0,.33,.29,.07],[-2.1,.0,.12,.30,.09]],M('paint'));decal(m,s,0,.78,.80,.13,{p:8,off:.022,mat:M('iron','#1d1e1f')});for(const e of [1,-1])for(const y of [.68,.47]){const p=s.at(...s.find(e*y,.78));roundLamp(m,p[0]+.030,e*y,.78,.075)}m.both(()=>{s.line(m,[2.97,3.3,3.7,4,4.5,5].map(t=>[t,.5]),.12,{thick:.05,mat:M('alu','#aeb1b2')});s.line(m,[0,.5,1,1.5,2].map(t=>[t,.5]),.12,{thick:.05,mat:M('alu','#aeb1b2')});s.patch(m,3,2,(u,v)=>[mix(1.1,1.7,u),mix(.7,.86,v)],{off:.01,mat:M('tail')})})
  plate(m,3.02,.62);plate(m,-2.8,.66,.52,.11,true);lightBus(m,s,.92,-1.28,undefined,1,2.45);mirrors(m,2.42,.96,1.4,M('plastic','#2a2b2c'));if(!m.q){rows(m,[-2.2,-1.45,-.7,.05],.50,.9,{w:.72,pax:.55,seed:21,mat:M('leather','#5b2f2a')});rider(m,1.25,-.45,.87,{tilt:28});lampBar(m,-1.8,1,0,2.24);onFront(m,s,c,ART.seats14,.6,1.89,'#a11d1a',4)}}})
COACH.minibus00=m=>coach(m,{L:[-3.62,3.38],W:1.02,z:[.32,2.40],zb:1.14,crown:.13,corner:[.2,.32],bow:[.06,.17],belly:.012,side:[[.32,.05],[.48,0],[1.14,.006],[1.9,.06],[2.2,.10],[2.33,.17],[2.4,.27]],tail:[[.32,.06],[.48,0],[1.3,.01],[2.0,.06],[2.3,.13],[2.4,.24]],nose:[[.32,.08],[.48,.01],[.85,0],[1.06,.05],[1.2,.14],[1.95,.56],[2.2,.72],[2.4,.98]],
 bands:[[.5,M('plastic','#c9c4b2')],[2.04,M('paint')],[9,M('paint2')]],roof:M('paint2'),ws:[3.4,1.2,1.96],rw:[.88,1.28,1.92],axles:[[-1.95,.36,.2,'truck'],[1.98,.36,.2,'truck',1]],arch:.43,floor:.62,trim:'#c5c0b2',sealW:.03,hub:'#9a9d9f',tint:M('glass','#5d6867'),
 panes:{l:[[-3.34,-2.46,1.24,1.92],[-2.4,-1.42,1.24,1.92],[-1.36,-.38,1.24,1.92],[-.32,.5,1.24,1.92],[1.5,2.62,1.24,1.92,-.34]],r:[[-3.34,-2.46,1.24,1.92],[-2.4,-1.42,1.24,1.92],[-1.36,-.38,1.24,1.92],[-.32,.66,1.24,1.92],[.72,1.42,1.24,1.92],[1.5,2.62,1.24,1.92,-.34]]},doors:{l:[[.62,1.4,.5,2.02,2,M('plastic','#2b2c2d')]]},slide:true,
 extra(m,s,c){topside(m,s,[[-2.0,0,.62,.60,.16],[.9,0,.30,.28,.06]],M('paint2'));m.both(()=>{s.patch(m,m.q?4:7,3,(u,v)=>[mix(3.2,4.15,u),mix(.74,.98-.03*u,v)],{off:.006,mat:M('head')});if(m.q<2)s.patch(m,2,2,(u,v)=>[mix(3.0,3.16,u),mix(.76,.95,v)],{off:.0055,mat:M('amber')});if(!m.q)s.line(m,[3.33,3.67,4,4.33,4.67,5].map(t=>[t,1.045]),.007,{off:.0015,mat:M('rubber','#0b0b0c')});s.patch(m,3,3,(u,v)=>[mix(1.1,1.75,u),mix(.72,1.02,v)],{off:.01,mat:M('tail')});if(m.q<2)for(const a of [[2.98,3.3,3.7,4,4.5,5],[0,.5,1,1.5,1.95]])s.line(m,a.map(t=>[t,.52]),.16,{thick:.03,mat:M('plastic','#c9c4b2')})});decal(m,s,0,.86,.42,.045,{p:7,off:.006,mat:M('iron','#1d1e1f')})
  plate(m,3.42,.56);plate(m,-3.66,.7,.52,.11,true);mirrors(m,2.72,1.02,1.42,M('plastic','#232425'));if(!m.q){lightBus(m,s,1.0,-.95,'#23352c',0);rows(m,[-3.05,-2.3,-1.55,-.8,-.05],.57,.96,{w:.78,pax:.5,seed:33,mat:M('leather','#4e6272')});rider(m,1.55,-.5,.90,{tilt:28});lampBar(m,-2.6,1,0,2.47);m.moves(13,0,0,0,()=>onFront(m,s,c,{...ART.seats16,v0:ART.seats16.v0+2,v1:ART.seats16.v1+2},.64,2.06,'#f0e8d0',4))}}})
// ---- Buses and lorries
const RED=M('paint'),CREAM=M('paint2')
// China Motor Bus single-decker, about 1933-62: bonnet and half cab on the right, saloon behind.
COACH.bus50=m=>{
 const q=m.q,pan=(l)=>win(l,1.36,2.16)
 coach(m,{L:[-4.25,2.95],W:1.14,z:[.42,2.86],zb:1.28,crown:.13,corner:[.34,.10],bow:[.08,.01],belly:.006,side:[[.42,.07],[.7,.02],[1.28,0],[2.2,.02],[2.6,.07],[2.78,.14],[2.86,.26]],tail:[[.42,.08],[.7,.02],[1.28,0],[2.2,.03],[2.7,.12],[2.86,.26]],nose:[[.42,0],[2.4,0],[2.86,.14]],
  bands:[[1.18,RED],[1.27,CREAM],[2.26,RED],[2.40,CREAM],[9,RED]],roof:CREAM,ws:[4.02,1.42,2.16],rw:[.7,1.42,2.12],axles:[[-2.6,.46,.36,'dual']],arch:.54,lip:RED,floor:.86,trim:'#b7a888',sealW:.03,seal:M('coat','#d9cfb2'),hub:'#7d2a20',top:.26,
  panes:{l:pan([[-3.8,-3.0],[-2.92,-2.1],[-2.02,-1.2],[-1.12,-.3],[-.22,.6],[.68,1.5]]),r:pan([[-3.8,-3.0],[-2.92,-2.1],[-2.02,-1.2],[-1.12,-.3],[-.22,.6],[.68,1.5],[1.58,2.3]])},doors:{l:[[1.7,2.62,.55,2.2,2,M('paint')]]},
  extra(m,s){topside(m,s,(q>1?[-2.6,.2]:[-3.5,-2.2,-.9,.4,1.7]).flatMap(x=>[[x,.46,.20,.075,.10],[x,-.46,.20,.075,.10]]),CREAM);if(!q){rows(m,[-3.5,-2.75,-2,-1.25,-.5,.25,1.0],.86,1.05,{w:.86,pax:.5,seed:41,mat:M('leather','#5a2a22'),plain:true,h:.5});lampBar(m,-3.4,2,0,2.86)}}})
 // cab
 m.place({y:-.68},()=>coach(m,{L:[2.7,4.12],W:.46,z:[.98,2.72],zb:1.42,crown:.05,corner:[.02,.16],bow:[.01,.02],side:[[.98,0],[2.4,.01],[2.72,.05]],tail:[[.98,0],[2.72,0]],nose:[[.98,.02],[1.45,.04],[2.4,.16],[2.72,.24]],bands:[[2.26,RED],[2.4,CREAM],[9,RED]],roof:CREAM,ws:[3.5,1.5,2.18],axles:[],floor:1.0,trim:'#8a7f69',sealW:.025,panes:{both:[[3.02,3.74,1.5,2.18,-.1]]},extra(m){if(q<2)rider(m,3.1,0,1.36,{r:.22,tilt:30,hat:'cap',top:'#b9a77c'})}}))
 // bonnet, radiator and wings
 const A=archway(.33,.80,1.42,.12,q?2:4),B=archway(.40,.80,1.52,.14,q?2:4);m.place({y:.17},()=>{m.with(RED,()=>loft(m,[4.12,2.93],[A,B],{flip:false}));const R=archway(.36,.62,1.46,.12,q?2:4);m.with(M('alu','#a7a9aa'),()=>{loft(m,[4.26,4.10],[R,R],{flip:false});m.face(R.map(p=>[4.26,p[0],p[1]]),[1,0,0])});m.with(M('iron','#16181a'),()=>m.box(4.262,-.27,.72,4.268,.27,1.34,'b'));if(!q)m.with(M('iron','#6d7072'),()=>{for(let i=0;i<9;i++)m.box(4.268,-.25+i*.0625-.006,.72,4.274,-.25+i*.0625+.006,1.34,'b')})})
 for(const s of [1,-1]){wheel(m,3.55,s*.96,.46,.24,{style:'truck',steer:true,hub:'#7d2a20'});fender(m,[...arcs(3.55,.46,.57,10,170,q?6:10)],s*.97,.36,{mat:RED,lip:.06});roundLamp(m,4.22,s*.74,1.02,.12)}
 m.with(M('iron','#202122'),()=>{m.box(2.9,-.42,.52,4.2,.42,.62);m.box(4.2,-1.0,.52,4.3,1.0,.68)})
 for(const [x,y,z,yaw,w] of [[2.965,.40,1.52,0,1.0],[-4.27,0,2.5,180,1.0]])if(q<2)m.place({x,y,z,yaw},()=>{m.with(M('board'),()=>m.face([[.012,-w/2,yaw?-.1:.84],[.012,w/2,yaw?-.1:.84],[.012,w/2,yaw?.15:1.09],[.012,-w/2,yaw?.15:1.09]],[1,0,0],[[0,1],[1,1],[1,0],[0,0]]))})
 if(!q)for(const e of [1,-1]){const A2=ART.cmb,w=3.0;m.word(A2,[-.9+(e>0?w/2:-w/2),e*1.146,.86],[e>0?-w:w,0,0],[0,0,w/A2.aspect],'#ead9a6')}
 plate(m,4.31,.6,.46,.11);plate(m,-4.28,.75,.46,.11,true);m.both(()=>roundLamp(m,-4.2,.85,.85,.05,{dir:-1,kind:'tail'}))
}
// Double-deckers: the blue and cream ones of the 1970s-90s and the longer air-conditioned ones after 1993.
const deck=(m,c)=>{const q=m.q,W=c.W,F=c.F;coach(m,{see:c.see??0,W,zb:1.42,crown:.05,bow:[.05,.09],belly:.003,floor:.5,trim:'#c9c6bb',sealW:.03,...c,extra(m,s){
  if(q<1){m.glow=[[F-.02,F-.10,.5],[9,c.z[1]-.06,.5]];slab(m,s,F,.05,M('plastic','#8d8a80'),M('plastic','#a9a69a'),0,5,.09);rows(m,range(c.L[0]+.7,c.L[1]-1.6,c.rowsUp),F,W,{w:.84,pax:.30,seed:c.seed,mat:M('leather',c.cloth),plain:true,h:.52});rows(m,range(c.L[0]+.9,c.L[1]-3.2,c.rowsLow),.55,W,{w:.84,pax:.36,seed:c.seed+9,mat:M('leather',c.cloth),plain:true,h:.52});rider(m,c.L[1]-.95,-W+.55,1.16,{r:.23,tilt:24});for(const y of [.5,-.5]){lampBar(m,c.L[0]+.5,c.L[1]-1,y,F-.06);lampBar(m,c.L[0]+.5,c.L[1]-1,y,c.z[1]-.02)}}
  topside(m,s,c.top0,c.roof);c.dress(m,s)}})}
COACH.dd70=m=>{const up=bay(-4.35,4.25,7),lo=bay(-4.35,3.2,6);deck(m,{top0:[[-2.7,0,.36,.30,.07],[1.9,0,.36,.30,.07],[-.4,.52,.24,.09,.08],[-.4,-.52,.24,.09,.08]],L:[-4.75,4.72],W:1.2,z:[.38,4.30],zb:1.34,F:2.36,corner:[.22,.26],seed:51,cloth:'#33495c',rowsUp:9,rowsLow:6,side:[[.38,.05],[.6,0],[2.3,.0],[3.7,.03],[4.05,.07],[4.22,.13],[4.30,.24]],tail:[[.38,.04],[.6,0],[3.6,.03],[4.1,.10],[4.30,.26]],nose:[[.38,.06],[.6,0],[1.3,.02],[2.3,.10],[2.8,.10],[3.7,.18],[4.1,.27],[4.30,.42]],
 bands:[[2.42,M('paint')],[9,M('paint2')]],roof:M('paint2'),ws:[[3.62,1.34,2.24,.06],[3.62,3.0,3.72,.06]],rw:[[.8,3.02,3.70]],axles:[[-2.4,.48,.4,'dual'],[2.55,.48,.26,'truck',1]],arch:.56,hub:'#7e8386',seal:M('alu','#a9adb0'),top:.24,panes:{l:[...win(up,3.0,3.72),...win(bay(-4.35,3.2,6),1.44,2.16)],r:[...win(up,3.0,3.72),...win([...lo,[3.4,4.1]],1.44,2.16)]},doors:{l:[[3.24,4.22,.46,2.2,2,M('alu','#8f9598')]]},
 dress(m,s){if(m.q<2)for(const [x,p] of [[s.at(5,2.58)[0]+.012,0],[-4.755,180]])m.place({x,z:2.58,yaw:p},()=>{m.with(BLACK,()=>m.box(-.03,-.76,-.02,.004,.76,.36,'b'));m.with(M('board'),()=>m.face([[.008,-.7,.01],[.008,.7,.01],[.008,.7,.34],[.008,-.7,.34]],[1,0,0],[[0,1],[1,1],[1,0],[0,0]]))});m.both(()=>{for(const y of [.86,.66]){const p=s.at(...s.find(y,.78));roundLamp(m,p[0]+.01,y,.78,.09)}s.patch(m,3,2,(u,v)=>[mix(1.0,1.5,u),mix(.78,1.32,v)],{off:.006,mat:M('plastic','#1b1c1e')});for(const [a,z,k] of [[.81,.96,'tail'],[.98,1.12,'amber'],[1.14,1.29,'tail']])s.patch(m,3,3,(u,v)=>[mix(1.06,1.44,u),mix(a,z,v)],{off:.012,mat:M(k)})});m.with(M('plastic','#22252a'),()=>{if(m.q<2){m.box(4.70,-1.0,.42,4.80,1.0,.62);m.box(-4.86,-1.0,.44,-4.74,1.0,.66)}});plate(m,4.81,.5);plate(m,-4.80,.98,.52,.11,true);mirrors(m,4.5,1.2,2.05,BLACK)
  if(!m.q)for(const e of [1,-1]){const A=ART.big5,w=2.6;const p=s.at([0],2.62)[1];m.with(M('coat',e>0?'#e7dfc8':'#c33a24'),()=>m.box(-2.6,e>0?p+.0:-p-.03,2.44,2.6,e>0?p+.03:-p,2.9));m.word(A,[e>0?w/2:-w/2,e*(p+.036),2.5],[e>0?-w:w,0,0],[0,0,w/A.aspect*.62],e>0?'#1c4064':'#f2ead2',e>0?1:5)}}})}
COACH.dd00=m=>{const up=bay(-5.35,5.2,8,.04),H=M('hull');deck(m,{top0:[[-3.3,0,.38,.34,.06],[2.2,0,.38,.34,.06],[-5.0,0,.42,.72,.05]],L:[-5.72,5.7],W:1.25,z:[.32,4.36],zb:1.12,F:2.42,corner:[.16,.30],seed:77,cloth:'#3c5a7a',rowsUp:11,rowsLow:8,tint:M('glass','#5b6664'),side:[[.32,.04],[.5,0],[3.8,.01],[4.12,.05],[4.28,.11],[4.36,.2]],tail:[[.32,.05],[.5,0],[3.9,.02],[4.2,.08],[4.36,.2]],nose:[[.32,.08],[.5,.01],[1.1,.0],[2.4,.08],[3.7,.17],[4.15,.28],[4.36,.5]],
 bands:[[9,H]],roof:H,ws:[[3.3,1.12,2.42],[3.3,2.95,3.95]],rw:[[.8,3.1,3.86]],axles:[[-3.35,.48,.42,'dual'],[-2.1,.48,.42,'dual'],[3.05,.48,.28,'truck',1]],arch:.56,hub:'#8d9294',seal:M('rubber','#101112'),sealW:.045,panes:{l:[...win(up,2.98,3.92),...win([[-5.0,-3.9],[-3.86,-2.7],[-2.66,-1.5],[.5,1.6],[1.64,3.1]],1.3,2.28)],r:[...win(up,2.98,3.92),...win([[-5.0,-3.9],[-3.86,-2.7],[-2.66,-1.5],[-1.46,-.3],[-.26,.9],[.94,2.1],[2.14,3.3],[3.6,4.7]],1.3,2.28)]},doors:{l:[[4.0,5.2,.42,2.34,2,BLACK],[-1.3,.1,.42,2.34,2,BLACK]]},
 dress(m,s){if(m.q<2){m.place({x:s.at(5,2.6)[0]+.004,z:2.5,pitch:3},()=>{m.with(BLACK,()=>m.box(-.05,-.98,-.03,.006,.98,.42,'b'));m.with(M('board'),()=>m.face([[.01,-.84,.0],[.01,.84,.0],[.01,.84,.4],[.01,-.84,.4]],[1,0,0],[[0,1],[1,1],[1,0],[0,0]]))});m.place({x:-5.73,z:2.66,yaw:180},()=>m.with(M('board'),()=>m.face([[.01,-.5,0],[.01,.5,0],[.01,.5,.25],[.01,-.5,.25]],[1,0,0],[[0,1],[1,1],[1,0],[0,0]])));m.both(()=>{s.patch(m,m.q?3:5,3,(u,v)=>[mix(3.55,4.3,u),mix(.66,.92,v)],{off:.008,mat:M('head')});s.patch(m,3,2,(u,v)=>[mix(1.0,1.46,u),mix(.82,1.60,v)],{off:.006,mat:M('plastic','#1b1c1e')});for(const [a,z,k] of [[.86,1.05,'tail'],[1.10,1.29,'amber'],[1.34,1.56,'tail']])s.patch(m,3,3,(u,v)=>[mix(1.05,1.41,u),mix(a,z,v)],{off:.012,mat:M(k)});s.patch(m,2,2,(u,v)=>[mix(3.28,3.5,u),mix(.70,.90,v)],{off:.006,mat:M('amber')});if(!m.q)for(const [a,z] of [[4,.60],[4.33,.98]])s.line(m,[a,4.67,5].map(t=>[t,z]),.009,{off:.0015,mat:M('rubber','#0b0b0c')})});decal(m,s,0,.80,.46,.075,{p:7,off:.006,mat:M('iron','#1b1d1e')})}plate(m,5.72,.52);plate(m,-5.75,.95,.52,.11,true);mirrors(m,5.35,1.25,2.3,BLACK)}})}
// ---- Ambulance and lorry of the 1950s share a rounded cab with a short bonnet.
const CAB50={lip:M('paint'),zb:1.16,crown:.09,corner:[.03,.36],bow:[.02,.17],belly:0,side:[[.44,.08],[.7,.02],[1.0,0],[1.18,.03],[1.7,.08],[1.88,.13],[1.96,.24]],tail:[[.44,0],[1.96,0]],nose:[[.44,.10],[.62,.02],[.9,.0],[1.10,.07],[1.22,.28],[1.28,.52],[1.7,.70],[1.86,.82],[1.96,1.0]],bands:[[9,M('paint')]],trim:'#8f8672',sealW:.025}
const face50=(m,s,c)=>{decal(m,s,0,.86,.30,.17,{p:3,off:.02,mat:M('chrome','#b9bbb8')});decal(m,s,0,.86,.26,.13,{p:3,off:.026,mat:M('iron','#17191a')});if(!m.q)for(const z of [.78,.86,.94]){const p=s.at(...s.find(0,z))[0];m.with(CHROME,()=>m.box(p+.02,-.24,z-.012,p+.045,.24,z+.012))}for(const e of [1,-1]){const p=s.at(...s.find(e*.60,.94));roundLamp(m,p[0]+.03,e*.60,.94,.095,{deep:.1})}
 m.with(M('iron','#d5d2c6'),()=>m.tube([[c.L[1]-.12,-.82,.52],[c.L[1]+.10,-.5,.52],[c.L[1]+.12,0,.52],[c.L[1]+.10,.5,.52],[c.L[1]-.12,.82,.52]],.05,m.q?4:7,true));mirrors(m,c.L[1]-1.15,c.W-.02,1.25,CHROME);plate(m,c.L[1]+.19,.52,.46,.11)}
COACH.ambulance50=m=>{const c={...CAB50,L:[-2.55,2.35],W:.93,z:[.44,2.16],corner:[.16,.36],bow:[.04,.17],side:[[.44,.08],[.7,.02],[1.0,0],[1.7,.03],[1.98,.09],[2.1,.16],[2.16,.28]],tail:[[.44,.05],[.7,0],[1.9,.05],[2.16,.2]],nose:[[.44,.10],[.62,.02],[.9,0],[1.10,.07],[1.22,.28],[1.28,.52],[1.8,.72],[2.02,.90],[2.16,1.2]],ws:[3.45,1.32,1.76,.03],rw:[.7,1.34,1.8],axles:[[-1.35,.37,.2,'cap'],[1.45,.37,.2,'cap',1]],arch:.44,floor:.6,hub:'#d9d6ca',panes:{both:[[.42,1.12,1.3,1.76,-.16],[-1.7,-.2,1.42,1.76]]},tint:M('glass','#8b9490'),
 extra(m,s){face50(m,s,c);if(m.q<2){m.both(()=>{for(const x of [.36,1.2])s.line(m,range(.6,1.9,5).map(z=>[[x],z]),.007,{off:.0015,mat:M('rubber','#0b0b0c')});roundLamp(m,-2.5,.74,.8,.045,{dir:-1,kind:'tail'});s.line(m,range(-2.3,1.2,7).map(x=>[[x],1.16]),.05,{off:.004,mat:M('coat','#a3201b')})});for(const e of [1,-1]){const p=s.at([-1],1.6),v=[-1,e*(p[1]-.02),1.02];m.with(M('coat','#b3201c'),()=>{m.box(v[0]-.17,e>0?v[1]:v[1]-.03,.90,v[0]+.17,e>0?v[1]+.03:v[1],1.0);m.box(v[0]-.05,e>0?v[1]:v[1]-.03,.78,v[0]+.05,e>0?v[1]+.03:v[1],1.12)})}
  onFront(m,s,c,ART.ambulanceOld,1.0,1.85,'#a3201b');m.place({x:.95,z:2.24},()=>m.with(M('chrome','#c9ccce'),()=>m.lathe([[.02,-.12],[.05,-.04],[.09,.03],[.02,.06],[0,.06]],m.q?6:10)))}if(!m.q){rider(m,.55,-.4,.72,{r:.2,tilt:42,hat:'cap'})}plate(m,-2.59,.62,.46,.11,true)}};coach(m,c)}
COACH.lorry50=m=>{const c={...CAB50,L:[.95,3.05],W:.96,z:[.52,2.04],side:CAB50.side.map(([z,i])=>[z+.08,i]),nose:CAB50.nose.map(([z,i])=>[z+.08,i]),tail:[[.52,0],[2.04,.02]],ws:[3.45,1.44,1.80,.03],rw:[.9,1.5,1.78],axles:[[2.12,.42,.2,'truck',1]],arch:.5,floor:.7,hub:'#5a3a2c',panes:{both:[[1.22,1.86,1.40,1.80,-.14]]},
 extra(m,s){face50(m,s,c);if(m.q<2)m.both(()=>{for(const x of [1.15,1.92])s.line(m,range(.7,1.95,5).map(z=>[[x],z]),.007,{off:.0015,mat:M('rubber','#0b0b0c')})});if(!m.q)rider(m,1.3,-.42,.86,{r:.21,tilt:40,hat:'straw',top:'#8f9a90'})}};coach(m,c)
 for(const e of [1,-1])wheel(m,-1.45,e*.72,.42,.44,{style:'dual',hub:'#5a3a2c'});flatbed(m,-3.05,.86,1.05,.92)
 // load under a sheet, or crates
 m.moves(14,0,0,0,()=>m.with(M('canvas','#5c5f4a'),()=>{const n=m.q?5:9,xs=range(-2.95,.72,n);for(const f of [false])m.grid(n+1,9,(i,j)=>{const y=[.98,1.0,.9,.5,0,-.5,-.9,-1.0,-.98][j],b=.86+.05*sin(i*1.9),k=[0,.45,.86,.99,1.04,.99,.86,.45,0][j];return [xs[i],y,1.02+k*b*(i===0||i===n?.85:1)]},null,{flip:true});for(const x of [-2.95,.72])m.face([[x,-1,1.0],[x,1,1.0],[x,.9,1.7],[x,0,1.84],[x,-.9,1.7]].slice()[x<0?'reverse':'slice'](),[Math.sign(x),0,0])}))
 m.moves(15,0,0,0,()=>{const r=rng(7),W=['#9a7a4c','#8a6b42','#a88a58'];for(let i=0;i<(m.q?4:9);i++){const x=-2.6+(i%5)*.72,y=(i&1?.42:-.44),z=1.0+(i>4?.5:0);m.with(M('wood',W[i%3]),()=>m.box(x-.3,y-.38,z,x+.3,y+.38,z+.44+.05*r()))}})
 plate(m,-3.12,.86,.46,.11,true);m.both(()=>roundLamp(m,-3.08,.78,.86,.045,{dir:-1,kind:'tail'}))
}
// Timber platform with drop sides on a steel frame.
function flatbed(m,a,b,W,z,h=.36){m.with(M('iron','#232527'),()=>{for(const e of [1,-1])m.box(a+.1,e*.38-.05,z-.28,b+.6,e*.38+.05,z-.12);if(m.q<2)for(const x of range(a+.3,b-.2,4))m.box(x-.04,-W+.05,z-.12,x+.04,W-.05,z-.03)});m.with(M('wood','#5f4a33'),()=>m.box(a,-W,z-.03,b,W,z+.03));m.both(e=>{m.with(M('paint2'),()=>{for(const k of m.q?[0]:[0,1,2])m.box(a,W-.03,z+.05+k*h/3,b,W,z+.04+(m.q?h:(k+1)*h/3)-.012)});if(m.q<2)m.with(M('iron','#2a2c2e'),()=>{for(const x of range(a+.05,b-.05,4))m.box(x-.02,W-.005,z-.05,x+.02,W+.02,z+h+.04)})});m.with(M('paint2'),()=>{m.box(a,-W,z,a+.03,W,z+h);m.box(b-.03,-W,z,b,W,z+h+.2)})}
// ---- Lorries of today: a forward cab with a box body, a cage, or a mixer drum.
const CAB00=(x,k=1)=>({L:[x-1.72*k,x],W:1.06*k,z:[.46,2.36*k],zb:1.36,crown:.09,corner:[.06,.2],bow:[.02,.10],belly:0,side:[[.46,.05],[.62,.01],[1.36*k,0],[2.0*k,.07],[2.24*k,.12],[2.36*k,.22]],tail:[[.46,0],[2.36*k,.03]],nose:[[.46,.07],[.62,.01],[1.1,0],[1.36*k,.04],[2.0*k,.30],[2.2*k,.42],[2.36*k,.62]],bands:[[.66,M('plastic','#2a2c2d')],[9,M('paint')]],ws:[3.4,1.42*k,2.08*k],rw:[.8,1.5*k,1.95*k],trim:'#8b8c88',sealW:.03,floor:.9,panes:{both:[[x-1.42*k,x-.42*k,1.42*k,2.0*k,-.16]]}})
// Its face: lamps in the corners with the grille between them, a lid with seams below the windscreen, bumper, doors with their handles, mirrors on hoops.
const face00=(m,s,x,k,z=.86)=>{const RUB=M('rubber','#0b0b0c'),DARK=M('iron','#1b1d1e'),W=1.06*k
 decal(m,s,0,z+.25,.58,.045,{p:7,off:.006,mat:DARK});m.both(()=>s.patch(m,m.q?3:6,3,(u,v)=>[mix(3.42,4.32,u),mix(z-.13,z+.08,v)],{off:.008,mat:M('head')}));plate(m,x+.075,.56);if(m.q>1)return
 decal(m,s,0,z-.025,.50*k,.09,{p:9,off:.006,mat:DARK})
 m.both(()=>{const line=p=>s.line(m,p,.008,{off:.0015,mat:RUB});s.patch(m,2,2,(u,v)=>[mix(3.03,3.36,u),mix(z-.11,z+.06,v)],{off:.007,mat:M('amber')});if(!m.q)for(const h of [z-.055,z+.005])s.line(m,[4.52,4.67,5].map(t=>[t,h]),.014,{off:.007,thick:.006,mat:M('paint')});s.line(m,[2.7,3,3.25,3.5,3.75,4,5].map(t=>[t,.57]),.17,{thick:.05,mat:M('iron','#b9bbb7')})
  for(const h of [z+.135,1.385*k])line([3.67,4,4.33,4.67,5].map(t=>[t,h]));line([z+.135,1.1,1.36*k,1.385*k].map(h=>[3.67,h]));for(const e of [x-1.5*k,x-.36*k])line(range(.7,2.1*k,5).map(h=>[[e],h]))
  // two hoops from the pillar carry a tall glass and a small round one
  const p=[x-.13*k,W+.13],hoop=(za,zb)=>m.tube([[x-.50*k,W-.05,za],[p[0]-.05,p[1]-.02,za],[p[0],p[1],za+(zb>za?.05:-.05)],[p[0],p[1],zb]],.012,m.q?3:5),mid=1.70*k;m.with(BLACK,()=>{hoop(mid+.27,mid);hoop(mid-.27,mid)})
  m.place({x:p[0],y:p[1],z:mid,yaw:6},()=>{m.with(BLACK,()=>{m.pad(-.035,-.10,-.19,.045,.10,.17,.03,m.q?0:2,{under:true});m.pad(-.03,-.075,-.36,.035,.075,-.23,.03,m.q?0:2,{under:true})});m.with(M('chrome','#aab4ba'),()=>{for(const [w,a,b] of [[.082,-.17,.15],[.06,-.345,-.245]])m.face([[-.037,w,a],[-.037,-w,a],[-.037,-w,b],[-.037,w,b]],[-1,0,0])})})
  m.with(BLACK,()=>{m.pad(x-1.44*k,W-.02,1.14*k,x-1.27*k,W+.022,1.18*k,.012,m.q?0:2)})})
 if(m.q)return
 decal(m,s,0,z+.40,.15,.018,{p:4,off:.006,mat:CHROME});m.both(()=>roundLamp(m,x+.045,.62*k,.57,.045,{deep:.01}));rider(m,x-1.05*k,-.48*k,1.2*k,{r:.21,tilt:28})}
COACH.lorry00=m=>{const c={...CAB00(3.35),axles:[[2.45,.40,.22,'truck',1]],arch:.48,hub:'#a2a5a7',extra(m,s){face00(m,s,3.35,1)}};coach(m,c);for(const e of [1,-1])wheel(m,-1.75,e*.84,.40,.42,{style:'dual',hub:'#a2a5a7'});m.with(M('iron','#242628'),()=>{for(const e of [1,-1])m.box(-3.4,e*.4-.05,.62,2.3,e*.4+.05,.80);if(m.q<2)for(const e of [1,-1])m.box(-.9,e*.95-.16,.5,.5,e*.95+.16,.78)})
 m.moves(14,0,0,0,()=>{const b=[-3.5,1.5,1.09,.84,3.18];m.with(M('paint2'),()=>m.box(b[0],-b[2],b[3],b[1],b[2],b[4]));if(m.q<2){m.with(M('alu','#9ea2a4'),()=>{for(const y of [-b[2],b[2]])for(const z of [b[3],b[4]])m.box(b[0]-.01,y-.03,z-.035,b[1]+.01,y+.03,z+.035);for(const x of [b[0],b[1]])for(const y of [-b[2],b[2]])m.box(x-.03,y-.032,b[3],x+.03,y+.032,b[4]);m.box(b[0]-.02,-.02,b[3],b[0],.02,b[4]);for(const y of [.35,-.35])m.tube([[b[0]-.03,y,b[3]+.05],[b[0]-.03,y,b[4]-.05]],.014,4)});if(!m.q)for(const e of [1,-1]){const A=ART.goods,w=2.2;m.word(A,[-1+(e>0?w/2:-w/2),e*1.096,1.75],[e>0?-w:w,0,0],[0,0,w/A.aspect],'#22456b',1)}}})
 m.moves(15,0,0,0,()=>{flatbed(m,-3.5,1.5,1.09,.90,.42);if(m.q<2){m.with(M('paint2'),()=>{m.both(()=>{for(const x of range(-3.45,1.45,m.q?4:8))m.box(x-.025,1.03,1.3,x+.025,1.08,2.8);for(const z of [1.75,2.25,2.8])m.box(-3.48,1.035,z-.03,1.48,1.075,z+.03)});for(const x of range(-3.45,1.45,4))m.box(x-.025,-1.06,2.78,x+.025,1.06,2.83)});m.with(M('canvas','#8b8468'),()=>{for(const [x,y,h] of [[-2.7,.4,.9],[-1.7,-.35,1.2],[-.6,.3,.8],[.6,-.2,1.05]])m.pad(x-.5,y-.5,.94,x+.45,y+.5,.94+h,.08,2)})}})
 plate(m,-3.54,.7,.52,.11,true);if(m.q<2)m.both(()=>m.with(M('tail'),()=>m.box(-3.53,.66,.68,-3.5,.96,.78)))}
COACH.mixer=m=>{const x=4.35,q=m.q,c={...CAB00(x,1.16),axles:[[3.1,.5,.3,'truck',1]],arch:.6,hub:'#b9bcbd',extra(m,s){face00(m,s,x,1.16,.94)}},DARK=M('iron','#2a2c2e'),GREY=M('iron','#77746c');coach(m,c);for(const e of [1,-1])for(const a of [-1.35,-2.7])wheel(m,a,e*.96,.5,.5,{style:'dual',hub:'#b9bcbd'})
 // frame, drive behind the cab, stand with the two rollers under the neck, rear crossbar, mud flaps
 m.with(DARK,()=>{for(const e of [1,-1])m.box(-3.95,e*.42-.06,.86,2.6,e*.42+.06,1.12);m.box(1.96,-.34,1.12,2.26,.34,1.66);m.box(-3.98,-.48,.84,-3.92,.48,1.12);m.box(-3.98,-1.14,.60,-3.92,1.14,.71);m.box(-2.04,-.64,1.12,-1.68,.64,1.24)})
 m.both(()=>{fender(m,[...arcs(-1.35,.5,.62,0,100,6),...arcs(-2.7,.5,.62,80,180,6)],.96,.56,{mat:M('plastic','#1c1d1e')});if(q<2){m.with(BLACK,()=>m.box(-3.40,.68,.30,-3.375,1.24,.90));m.with(DARK,()=>{m.box(-1.98,.40,1.24,-1.74,.56,1.72);m.tube([[-2.46,.46,1.10],[-2.88,.40,3.05]],.045,q?4:6)})
  m.place({x:-1.855,y:.47,z:1.79,pitch:-12.5},()=>m.with(GREY,()=>m.lathe([[0,-.13],[.11,-.13],null,[.11,.13],null,[0,.13]],q?6:10,{axis:'x'})));m.with(M('tail'),()=>m.box(-4.02,.70,.72,-3.97,1.04,.84))}})
 // drum: a closed pear, its mouth high at the back; two bands wind round it, so that one sees it turn
 m.place({x:1.95,z:1.86,pitch:-12.5},()=>{
  const n=[32,16,8][q],R=curve([[-4.55,.50],[-4.46,.55],[-3.70,.84],[-2.80,1.09],[-2.25,1.15],[-1.30,1.15],[-.72,1.06],[-.25,.78],[-.07,.40],[-.02,0]]),P=[...range(-4.55,-.25,[12,6,3][q]),...[[-.12,-.05,-.02],[-.07,-.02],[-.02]][q]].map(x=>[x,R(x)]),A=range(0,TAU,n)
  if(q<2)m.with(DARK,()=>m.lathe([[.27,-.08],[.27,.12],null,[.17,.12],[.17,.30],null,[0,.30]],q?7:12,{axis:'x'}))
  m.moves(6,0,0,0,()=>{const W=M('paint2'),B=M('paint'),last=P.length-1
   m.grid(n+1,P.length,(i,j)=>{const a=A[i]-P[j][0]*.55;return [P[j][0],P[j][1]*cos(a),P[j][1]*sin(a)]},null,{wrap:true,cell:(i,j)=>P[j][0]>-4.4&&P[j+1][0]<-.2&&i%(n/2)<n/8?B:W})
   if(q<2){m.with(M('iron','#3b3a37'),()=>m.lathe([[0,-4.2],[.40,-4.2],null,[.43,-4.55],null,[.51,-4.55]],q?10:20,{axis:'x'}));m.with(GREY,()=>m.lathe([[.80,-3.78],[.90,-3.78],null,[.90,-3.62],null,[.84,-3.62]],q?16:28,{axis:'x'}))}})})
 // hopper over the mouth, collector below it, chute, steps with a stand, water on the right and fuel on the left
 const T=[[-2.45,.52],[-3.30,.52],[-3.30,-.52],[-2.45,-.52]],U=[[-2.58,.2],[-2.86,.2],[-2.86,-.2],[-2.58,-.2]],side=k=>{const l=(k+1)%4;return [[...U[k],3.02],[...U[l],3.02],[...T[l],3.66],[...T[k],3.66]]}
 for(let k=0;k<4;k++){m.with(M('paint'),()=>m.face(side(k)));m.with(GREY,()=>m.face(side(k).map(([a,b,c])=>[a+(a>-2.8?-.02:.02),b*.96,c]).reverse()));if(!q)m.with(M('paint'),()=>m.tube([[...T[k],3.66],[...T[(k+1)%4],3.66]],.022,5))}
 if(q<2){m.place({x:-2.72},()=>m.with(GREY,()=>m.lathe([[.20,1.80],[.50,2.72],null,[.47,2.72],null,[.17,1.80]],q?6:10,{from:PI/2,to:3*PI/2})))
  m.place({x:-2.84,z:1.74,yaw:172,pitch:-24},()=>m.with(GREY,()=>{const a=range(-1.7,1.7,q?4:8),g=r=>(i,j)=>[j*1.32-.12,r*sin(a[i]),-r*cos(a[i])];m.grid(a.length,2,g(.21));m.grid(a.length,2,g(.185),null,{flip:true});if(!q)m.tube(a.map(t=>[1.18,.215*sin(t),-.215*cos(t)]),.016,4)}));m.with(DARK,()=>m.tube([[-3.0,0,1.05],[-2.98,0,1.55]],.05,q?4:7))
  m.with(M('iron','#8b8a84'),()=>{for(const y of [.70,1.02])m.tube([[-3.50,y,.78],[-3.32,y,2.46],[-3.32,y,3.28]],.018,q?3:5);if(!q)for(let i=0;i<7;i++){const t=(i+.4)/7,X=mix(-3.50,-3.32,t),z=mix(.78,2.46,t);m.tube([[X,.70,z],[X,1.02,z]],.014,4)}m.box(-3.32,.56,2.42,-2.86,1.04,2.46);m.tube([[-3.32,1.02,3.28],[-2.86,1.02,3.28],[-2.86,1.02,2.46]],.018,q?3:5)})
  m.place({y:-.84,z:.92},()=>m.with(M('paint2'),()=>m.lathe([[0,.30],[.20,.33],[.27,.40],null,[.27,1.72],null,[.20,1.79],[0,1.82]],q?8:16,{axis:'x'})));m.place({y:.62},()=>{m.with(M('iron','#9fa3a5'),()=>m.pad(.45,0,.58,1.35,.44,1.04,.07,q?0:2,{under:true}));if(!q)m.with(DARK,()=>{for(const X of [.62,1.14])m.box(X,-.01,.57,X+.05,.452,1.05)})})}
 plate(m,-3.99,.95,.52,.11,true)}
// ---- Trams. Heights are above the rail; +x is the front; doors are on the left, the town side.
const TRAM={},GOLD=M('coat','#c79a3c')
// Single truck with leaf springs, brake gear and the tray that catches whoever falls in front.
function truck(m,wb,{front=4.2,skirt=false,tray=true}={}){
 const I=M('iron','#1c1c1c');for(const x of [wb/2,-wb/2])for(const s of [1,-1])wheel(m,x,s*.535,.39,.12,{style:'rail',spin:true})
 m.with(I,()=>{for(const x of [wb/2,-wb/2]){m.tube([[x,-.6,.39],[x,.6,.39]],.05,m.q?4:7);for(const s of [1,-1]){m.box(x-.13,s*.70-.08,.27,x+.13,s*.70+.08,.52);if(!m.q){for(let k=0;k<4;k++)m.box(x-.46+k*.09,s*.70-.035,.53+k*.022,x+.46-k*.09,s*.70+.035,.548+k*.022);m.with(M('iron','#3a3835'),()=>m.place({x,y:s*.785,z:.39,flip:s<0},()=>m.lathe([[.085,-.02],[.085,.01],[.05,.03],[0,.03]],10,{axis:'y'})))}}}
  for(const s of [1,-1]){m.box(-wb/2-.5,s*.70-.03,.42,wb/2+.5,s*.70+.03,.50);if(m.q<2){m.tube([[-wb/2+.2,s*.70,.44],[-.5,s*.70,.22],[.5,s*.70,.22],[wb/2-.2,s*.70,.44]],.02,4)}}if(m.q<2){m.box(-.62,-.42,.2,.62,.42,.5);for(const e of [1,-1])m.box(e*(front-.55)-.25,-.4,.5,e*(front-.55)+.25,.4,.6)}})
 if(tray)for(const e of m.q>1?[]:[1,-1]){const x=e*(front+.02);m.with(M('iron','#26251f'),()=>{if(!m.q)for(let i=0;i<9;i++){const y=-.72+i*.18;m.tube([[x-e*.55,y,.20],[x+e*.12,y,.13],[x+e*.20,y,.17]],.011,4)}else m.box(min(x-e*.55,x+e*.2),-.74,.14,max(x-e*.55,x+e*.2),.74,.17);m.tube([[x+e*.20,-.74,.17],[x+e*.20,.74,.17]],.016,4);m.tube([[x-e*.55,-.74,.20],[x-e*.55,.74,.20]],.016,4);for(const y of [.6,-.6])m.tube([[x-e*.3,y,.16],[x-e*.18,y,.62]],.014,4)})}
}
// Pole on its sprung base, trailing toward the wire, which hangs 5.62 m over the rail.
function trolley(m,x,z,{len=4.7,wire=5.55,plank=0}={}){const dz=wire-z-.16,dx=sqrt(len*len-dz*dz),n=m.q?4:6;m.with(M('iron','#1b1b1a'),()=>{if(plank)m.box(x-plank*.5,-.19,z-.02,x+plank*.5,.19,z+.05);m.tube([[x,0,z],[x,0,z+.2]],.05,n,true);m.tube([[x+.42,0,z+.12],[x,0,z+.17],[x-dx,0,wire]],[.03,.026,.014],n);if(!m.q){m.tube([[x+.36,0,z+.1],[x+.1,.05,z+.06]],.02,5);m.tube([[x-dx,0,wire],[x-dx-.02,0,wire+.06]],.02,5);m.tube(range(0,1,5).map(t=>[mix(x-dx+.2,-4.38,t),.03,mix(wire-.05,3.4,t**.8)]),.004,3)}})}
// Floor or ceiling slab cut to the plan of the body. cuts [x0,x1,y,side] take a bay out of its edge as far in as y, on both sides unless one is named.
function slab(m,s,z,t,mat,under=mat,a=0,b=5,set=.06,cuts=[]){
 const Q=(m.q?[a,1,2,3,4,b]:[a,.5,1,1.5,2,3,3.5,4,4.5,b]).filter((v,i,l)=>v>=a&&v<=b&&l.indexOf(v)===i),L=Q.map(q=>{const p=add(s.at(q,z),s.side(q,z),-set);return [p[0],p[1],p[1]]}),e=Q.indexOf(3)
 for(const [c0,c1,y,sd=0] of [...cuts].sort((a,b)=>b[0]-a[0])){const x0=max(c0,L[e-1][0]+.01),x1=min(c1,L[e][0]-.01),E=x=>s.at([x],z)[1]-set,p=(x,y)=>[x,sd<0?E(x):y,sd>0?E(x):y];L.splice(e,0,p(x0,E(x0)),p(x0,y),p(x1,y),p(x1,E(x1)))}
 const n=L.length;m.inside(()=>{m.with(mat,()=>m.grid(n,2,(i,j)=>[L[i][0],j?-L[i][2]:L[i][1],z],()=>[0,0,1],{flip:true}));m.with(under,()=>m.grid(n,2,(i,j)=>[L[i][0],j?-L[i][2]:L[i][1],z-t],()=>[0,0,-1]))})
}
const TOPS=['#e6e1d3','#5b6f86','#efe9db','#8b8d86','#c9b48a','#7c4a40','#38445a','#d8c7b0','#a7adb2','#ece7da'],pick=(r,l)=>l[floor(r()*l.length)]
// Wooden seat with a back of slats that can be turned over.
function slatSeat(m,x,y,z,w,dir=1){const W=M('wood','#8a5a30');m.with(W,()=>{if(m.q){m.box(x-.2,y-w/2,z+.40,x+.2,y+w/2,z+.44,'d');m.box(x-dir*.2-.02,y-w/2,z+.55,x-dir*.2+.02,y+w/2,z+.86,'d');return}for(let i=0;i<5;i++)m.box(x-.2+i*.084,y-w/2,z+.415,x-.2+i*.084+.068,y+w/2,z+.44,'d');for(let i=0;i<4;i++){const h=z+.56+i*.08,o=x-dir*(.20+i*.02);m.box(o-.011,y-w/2,h,o+.011,y+w/2,h+.065)}});if(!m.q)m.with(M('iron','#24221f'),()=>{for(const e of [1,-1]){const Y=y+e*(w/2-.05);m.tube([[x,Y,z+.415],[x-dir*.2,Y,z+.5],[x-dir*.28,Y,z+.88]],.012,4);m.tube([[x+.13,Y,z],[x+.02,Y,z+.41]],.014,4);m.tube([[x-.13,Y,z],[x-.02,Y,z+.41]],.014,4)}})}
const people0=(m,list,{seed=3,hats=[null],low=false,base=40}={})=>{const r=rng(seed);let i=0;for(const [x,y,z,yaw=0,stand] of list){const o={x,y,z,yaw,skin:SKIN[floor(r()*4)],top:pick(r,TOPS),legs:pick(r,['#2c3038','#4a4238','#d8d2c2','#39424f']),hat:pick(r,hats),lite:true,fine:true,low:low&&!stand,knees:!low||!!stand||yaw!==0&&!m.q,hair:pick(r,HAIRS),lean:4+r()*8,sit:!stand,bare:r()<.45,long:r()<.42,turn:r()<.6?(r()-.5)*90:0};if(o.long&&/topee|cap|cone/.test(o.hat))o.hat=null;if(m.q>1)continue;m.moves(base+(i++*37)%150,0,0,0,()=>figure(m,o))}}
// Fleet number: n figures from p, going down or to the right; on as in Model.word.
function digits(m,p,a,b,colour,{down=false,gap=1,n=3,on=0}={}){for(let i=0;i<n;i++){const o=down?add(p,b,-i*gap):add(p,a,i*gap),k=n-1-i,v=on*2,u=[[k+.06,1+v],[k+.94,1+v],[k+.94,v],[k+.06,v]];m.with(M('digit',colour),()=>m.face([o,add(o,a),add(add(o,a),b),add(o,b)],null,u))}}
// Motorman's stand: controller, brake wheel, and the man. Behind glass he sits on a high stool, his eyes level with the window.
function cab(m,x,z,{y=0,hat='cap',top='#d9d3c0',stool=true}={}){m.with(M('iron','#22252a'),()=>{m.box(x+.42,y+.16,z,x+.68,y+.42,z+.98);m.tube([[x+.55,y-.3,z],[x+.55,y-.3,z+1.02]],.02,5);if(!m.q){const b=M('chrome','#b18c3c');m.with(b,()=>{m.tube([[x+.55,y+.29,z+.98],[x+.55,y+.29,z+1.04],[x+.42,y+.34,z+1.05]],.014,5);m.tube([[x+.55,y-.3,z+1.02],[x+.4,y-.36,z+1.06]],.014,5)})}});const h=stool?.64:.86;if(stool&&!m.q)m.with(M('leather','#3a2a20'),()=>{m.pad(x-.16,y-.17,z+h-.13,x+.16,y+.17,z+h-.07,.03,1,{under:true});m.tube([[x,y,z],[x,y,z+h-.12]],.025,5)});m.moves(17,0,0,0,()=>figure(m,{x,y,z:z+h,sit:false,perch:stool,top,legs:'#4a4436',hat,lean:stool?5:2,hands:[[.44,.34,1.04-h],[.42,-.36,1.05-h]],lite:m.q>0}))}
// ---- The car of 1922: open top deck under a canvas roof, end platforms, eight arched windows.
TRAM.tram22=m=>{
 const q=m.q,CH=M('paint'),YE=M('paint2'),WH=M('coat','#e9dfc4'),IR=M('iron','#231d18'),line=[];for(let i=0;i<8;i++)line.push([-2.86+i*.715+.045,-2.86+(i+1)*.715-.045,1.50,2.34])
 const E=5-.30/.80,F=5-.37/.80,G=4.08
 coach(m,{see:1,L:[-4.42,4.42],W:.965,z:[.56,2.62],zb:1.42,crown:.0,corner:[.12,.12],bow:[.52,.52],belly:0,floor:.86,noLid:true,trim:'#d8c28e',trimLow:M('wood','#6b4024'),side:[[.56,.10],[.72,.055],[.92,.012],[1.0,0],[2.62,0]],tail:[[.56,0],[2.62,0]],nose:[[.56,0],[2.62,0]],
  bands:[[.68,CH],[.93,YE],[1.44,CH],[2.42,WH],[2.56,YE],[9,CH]],roof:CH,ws:[[E,1.50,2.28],[G,1.50,2.28,0,F]],rw:[[5-E,1.50,2.28],[5-G,1.50,2.28,0,5-F]],axles:[],gaps:{l:[[2.92,3.62,.80,2.36],[-3.62,-2.92,.80,2.36]],r:[[2.92,3.62,.80,2.36],[-3.62,-2.92,.80,2.36]]},panes:{both:line},
  sash:{frame:WH,fw:.035,low:{arch:.13,earch:.12},gapArch:.16},extra(m,s){
   if(q<2){ // gold lining round the panels
    m.both(()=>{const box=(a,b,z0,z1,n)=>{for(const z of [z0,z1])s.line(m,range(a,b,n).map(t=>[a>4||b<1.01&&a>=0?t:[t],z]),.012,{off:.002,mat:GOLD});for(const t of [a,b])s.line(m,[[a>4||b<1.01&&a>=0?t:[t],z0],[a>4||b<1.01&&a>=0?t:[t],z1]],.012,{off:.002,mat:GOLD})};box(-2.80,2.80,1.00,1.37,1);if(!q)for(const [z0,z1] of [[1.06,1.36],[.66,.98]]){box(4.02,4.82,z0,z1,5);box(.18,.98,z0,z1,5)}s.line(m,range(-2.85,2.85,1).map(x=>[[x],.93]),.02,{off:.006,thick:.01,mat:GOLD})
     s.line(m,[2,2.5,3,3.4,3.7,4,4.3,4.6,5].map(t=>[t,2.60]),.07,{off:.03,thick:.03,mat:CH});s.line(m,[0,.4,.7,1,1.3,1.6,2].map(t=>[t,2.60]),.07,{off:.03,thick:.03,mat:CH})})
    // crest with the number at both ends and on the sides
    for(const e of [1,-1]){m.place({yaw:e>0?0:180},()=>{const x=s.at(5,1.21)[0]+.008;m.word(ART.crest,[x,-.15,1.06],[0,.3,0],[0,0,.3],'#d2a748');digits(m,[x+.002,-.055,1.155],[0,.055,0],[0,0,.115],'#e2ba58',{n:2});roundLamp(m,x-.01,0,.80,.105,{rim:M('chrome','#b58f42'),deep:.05})});const p=s.at([0],1.2)[1];m.word(ART.crest,[e*.14,e*(p+.004),1.045],[-e*.28,0,0],[0,0,.28],'#d2a748');digits(m,[e*.052,e*(p+.006),1.13],[-e*.052,0,0],[0,0,.11],'#e2ba58',{n:2})}}
   slab(m,s,.86,.05,M('wood','#6d5038'),M('iron','#2a2521'));slab(m,s,2.70,.09,M('wood','#7c6248'),M('coat','#efe4c4'),0,5,-.02)
   if(q<2){ // bulkheads, long benches, stairs, chains and handrails
    m.inside(()=>{for(const e of [1,-1])for(const y of [.62,-.62])m.with(M('wood','#7a4a29'),()=>m.box(e*2.9-.03,y-.31,.86,e*2.9+.03,y+.31,2.6));m.both(()=>m.with(M('wood','#8f5d31'),()=>{m.box(-2.7,.5,1.24,2.7,.90,1.28);m.box(-2.7,.86,1.28,2.7,.90,1.46)}));for(const y of [.0])lampBar(m,-1.6,-1.4,y,2.56),lampBar(m,1.4,1.6,y,2.56)})
    m.with(M('iron','#3a2a1c'),()=>{for(const e of [1,-1])for(let i=0;i<8;i++){const x=e*(4.12-i*.17);m.box(min(x,x-e*.2),-.86,.98+i*.215,max(x,x-e*.2),-.32,1.0+i*.215)}});m.with(M('chrome','#a98a48'),()=>m.both(()=>{for(const e of [1,-1]){m.tube([[e*2.96,.975,1.0],[e*2.96,1.0,1.1],[e*2.96,1.0,2.0],[e*2.96,.975,2.1]],.013,5);if(!q)m.tube(range(0,1,6).map(t=>[mix(e*2.96,e*3.6,t),.98,1.55-.22*sin(t*PI)]),.008,4)}}));m.with(IR,()=>m.both(()=>{for(const e of [1,-1])m.box(min(e*2.95,e*3.6),.80,.44,max(e*2.95,e*3.6),1.02,.47)}))
    cab(m,3.55,.86,{hat:'topee',top:'#c9b98c',stool:false});people0(m,[[-2.2,.62,1.28,-90],[-1.0,.62,1.28,-90],[.4,.62,1.28,-90],[1.8,.62,1.28,-90],[-1.6,-.62,1.28,90],[.2,-.62,1.28,90],[1.2,-.62,1.28,90]],{seed:12,hats:[null,'straw','topee'],low:true});m.moves(46,0,0,0,()=>figure(m,{x:-3.45,y:.35,z:1.72,yaw:100,sit:false,top:'#c9b98c',legs:'#4a4436',hat:'cap'}))}
   // top deck: board, posts, rails, seats, roof
   const up=new Shell({lo:2.7,hi:4.6,xr:-4.42,xf:4.42,w:.955,rr:.12,rf:.12,br:.52,bf:.52}),R=q>1?[0,1,2,3,4,5]:[0,.5,1,1.5,2,3,3.5,4,4.5,5]
   m.both(()=>{m.with(CH,()=>{up.skin(m,R,[2.72,3.04]);up.skin(m,R,[2.72,3.04],{inn:.02})});if(q<2)up.line(m,R.map(t=>[t,3.04]),.05,{off:.02,thick:.05,mat:M('wood','#6b3d20')})
    if(q<2){up.line(m,[[2,2.78],[3,2.78]],.012,{off:.003,mat:GOLD});up.line(m,[[2,2.98],[3,2.98]],.012,{off:.003,mat:GOLD})}
    const T=(z,r)=>m.with(IR,()=>m.tube(R.map(t=>up.at(t,z)),r,q?3:5));if(q<2){T(3.30,.013);T(3.54,.016);if(!q){T(3.78,.010)}}
    for(const x of range(-3.85,3.85,7))m.with(IR,()=>m.tube([[x,.945,2.72],[x,.945,4.50]],q>1?.02:.016,q?3:6));for(const t of [4.0,4.72,1.0,.28])if(q<2)m.with(IR,()=>{const p=up.at(t,3);m.tube([[p[0],p[1],2.72],[p[0],p[1],4.50]],.015,q?3:5)})})
   if(q<2)for(const e of [1,-1])m.place({yaw:e>0?0:180},()=>{const x=up.at(5,3.3)[0]+.03;m.with(M('wood','#4a1c12'),()=>m.box(x-.05,-.54,3.06,x,.54,3.40));m.word(ART.tram22,[x+.004,-.52,3.075],[0,1.04,0],[0,0,.31],'#ffffff',3);m.with(M('iron','#2a211a'),()=>m.box(x-.03,-.02,2.8,x-.01,.02,3.06))})
   if(q<2){for(const x of range(-3.1,3.1,7))for(const y of [.52,-.52])if(!(y<0&&abs(x)>3.0))slatSeat(m,x,y,2.70,.74);people0(m,[[-3.1,.62,3.14],[-2.2,-.38,3.14],[-2.2,-.70,3.14],[-1.3,.4,3.14],[-.4,.68,3.14],[-.4,-.5,3.14],[.45,.42,3.14],[1.3,-.66,3.14],[1.3,.66,3.14],[2.2,.5,3.14],[3.1,.66,3.14]],{seed:5,hats:[null,'straw','topee',null,'cone'],base:44})}
   // canvas on wooden hoops, its sides rolled up
   const n=q>1?3:q?7:15,X=range(-4.62,4.62,n-1),V=q>1?[1,0,-1]:[1,.8,.45,0,-.45,-.8,-1],roof=(x,v)=>[x,v*1.03,4.52+.27*(1-v*v)-.05*(abs(x)/4.6)**4+(q?0:.012*sin(x*6.8+v*2)*(1-abs(v)))];for(const f of [false,true])m.with(M('canvas',f?'#cfc3a0':'#d9cfae'),()=>m.grid(n,V.length,(i,j)=>{const p=roof(X[i],V[j]);if(f)p[2]-=.012;return p},null,{flip:!f}))
   if(q<2)m.both(()=>{m.with(M('canvas','#c9bd98'),()=>m.tube(range(-4.6,4.6,q?6:20).map((x,i)=>[x,1.035,4.47+(i&1?.012:-.012)-.05*(abs(x)/4.6)**4]),q?.05:range(-4.6,4.6,20).map((_,i)=>.045+(i&1?.012:0)),q?4:8,true));m.with(M('wood','#4b2a18'),()=>m.box(-4.5,.93,4.43,4.5,.96,4.52))});if(!q)m.with(M('wood','#6b4426'),()=>{for(const x of range(-3.85,3.85,7))m.tube([.93,.6,.3,0,-.3,-.6,-.93].map(y=>[x,y,4.49+.27*(1-(y/1.03)**2)-.03]),.018,4)})
   m.with(IR,()=>m.tube([[-.35,0,2.7],[-.35,0,4.86]],.05,q?4:8));trolley(m,-.35,4.84,{len:4.3})
  }});truck(m,1.98,{front:4.42})
}
// ---- Closed wooden car, 1925-49.
TRAM.tram25=m=>{
 const q=m.q,DK=M('paint'),WH=M('paint2'),line=[];for(let i=0;i<8;i++)line.push([-3.18+i*.80+.045,-3.18+(i+1)*.80-.045,1.71,2.50]);const up=[];for(let i=0;i<9;i++){const a=-4.06+i*.902;up.push([a+.05,a+.902-.05,3.60,4.28])}
 const E=5-.27/.83,F=5-.35/.83,G=4.06,ends=(k)=>[[k?5-E:E,1.71,2.46],[k?5-G:G,1.71,2.46,0,k?5-F:F],[k?5-E:E,3.60,4.24],[k?5-G:G,3.60,4.24,0,k?5-F:F]]
 coach(m,{see:1,sheets:2.3,L:[-4.42,4.42],W:.985,z:[.60,4.62],zb:1.60,crown:.17,corner:[.13,.13],bow:[.46,.46],belly:0,floor:.86,trim:'#e9e2cd',trimLow:M('wood','#7a4c2a'),side:[[.60,.06],[.86,.012],[1.0,0],[4.4,0],[4.52,.02],[4.62,.10]],tail:[[.6,0],[4.45,0],[4.62,.08]],nose:[[.6,0],[4.45,0],[4.62,.08]],
  bands:[[.84,DK],[1.09,WH],[1.60,DK],[2.62,WH],[3.56,DK],[4.36,WH],[9,DK]],roof:M('canvas','#8f8a78'),ws:ends(false),rw:ends(true),axles:[],gaps:{l:[[3.32,3.92,.82,2.52],[-4.12,-3.24,.82,2.52]],r:[]},panes:{l:[...line,...up],r:[...line,[3.34,3.90,1.71,2.50],[-4.08,-3.28,1.71,2.50],...up]},
  sash:{frame:WH,fw:.035,low:{arch:.12,earch:.10},up:{arch:.10,earch:.09},gapArch:.10},extra(m,s){
   if(q<2){m.both(()=>{const L=(a,b,z,w=.012,mat=M('coat','#cdbf8c'))=>s.line(m,[[[a],z],[[b],z]],w,{off:.002,mat});for(const [z0,z1,a,b] of [[1.16,1.55,-3.1,3.2],[2.80,3.50,-4.1,4.1]]){L(a,b,z0);L(a,b,z1);for(const x of [a,b])s.line(m,[[[x],z0],[[x],z1]],.012,{off:.002,mat:M('coat','#cdbf8c')})}for(const z of [2.66,4.45])for(const l of [[2,2.5,3,3.5,4,4.5,5],[0,.5,1,1.5,2]])s.line(m,l.map(t=>[t,z]),.05,{off:.022,thick:.024,mat:DK});s.line(m,[[[-3.2],1.09],[[3.3],1.09]],.022,{off:.008,thick:.01,mat:DK})})
    for(const e of [1,-1]){m.place({yaw:e>0?0:180},()=>{const x=s.at(5,1.2)[0]+.006;roundLamp(m,x,0,1.02,.10,{deep:.04});digits(m,[x+.002,-.115,1.32],[0,.11,0],[0,0,.19],'#e8dcae',{gap:1.08,n:2});const X=s.at(5,3.2)[0]+.01;m.with(BLACK,()=>m.box(X-.03,-.56,2.86,X+.05,.56,3.20,'b'));m.word(ART.tram22,[X+.055,-.53,2.875],[0,1.06,0],[0,0,.31],'#ffffff',3)});const p=s.at([0],1.35)[1];m.word(ART.crest,[e*.17,e*(p+.004),1.19],[-e*.34,0,0],[0,0,.34],'#d8c06a');digits(m,[e*.062,e*(p+.006),1.295],[-e*.062,0,0],[0,0,.13],'#e8d58a',{n:2})}}
   decks(m,s,{lamps:4,seed:31,F:2.74,hats:[null,'topee','straw',null,'cone']});if(q<2){cab(m,3.5,.86,{y:.1,top:'#b7a878'});m.with(M('chrome','#b08d3e'),()=>{m.tube([[-3.7,.93,.86],[-3.7,.93,2.6]],.018,5)});m.with(M('iron','#231f1a'),()=>{m.box(3.3,.82,.46,3.92,1.02,.49);m.box(-4.1,.82,.46,-3.26,1.02,.49)})}
   trolley(m,-.45,4.80,{plank:3.4,len:4.6})}})
 truck(m,2.59,{front:4.42})
}
// Seats, floors, stairs, lamps and people of a closed car.
function decks(m,s,{lamps=4,seed=9,hats=[null],cross=true,F=2.64,L=.86,wall=M('coat','#e9e4d2'),pal='#8d5b31',top=s.roof(0,0)-.07,bars=0}={}){
 const q=m.q;slab(m,s,L,.05,M('wood','#5f4a37'),M('iron','#26221f'));if(q>1)return;m.glow=[[F-.02,F-.17,bars],[9,top-.06,bars]];slab(m,s,F,.10,M('wood','#6f5840'),wall);m.inside(()=>{
  m.both(sd=>{m.with(M('wood',pal),()=>{m.box(-2.7,.46,L+.40,2.6,.90,L+.44);if(!q){m.box(-2.7,.86,L+.44,2.6,.90,L+.86);m.box(-2.7,.48,L,-2.64,.9,L+.4);m.box(2.54,.48,L,2.6,.9,L+.4)}})})
  for(const x of range(-3.3,3.0,cross?8:9)){slatSeat(m,x,.50,F,.78);if(x>-2.4&&x<2.6)slatSeat(m,x,-.66,F,.42)}
  for(const [x0,d] of [[3.5,-1],[-3.6,1]])m.with(M('iron','#4a4238'),()=>{for(let i=0;i<8;i++)m.box(min(x0+d*i*.17,x0+d*(i*.17+.2)),-.90,L+.12+i*.2,max(x0+d*i*.17,x0+d*(i*.17+.2)),-.42,L+.14+i*.2);if(!q)for(const y of [-.90,-.42])m.tube([[x0-d*.02,y,L],[x0+d*1.40,y,L+1.64]],.026,4)})
  if(!q){m.with(M('chrome','#c0a45c'),()=>{for(const x of range(-2.6,2.6,4)){m.tube([[x,.40,L],[x,.40,F-.1]],.014,5)}for(const y of [.32,-.32])m.tube([[-2.7,y,F-.3],[2.7,y,F-.3]],.012,4);for(const x of [-2.4,-.4,1.6])m.tube([[x,.1,F],[x,.1,top]],.013,4)});for(const x of range(-3,3,lamps)){for(const [y,z] of [[0,F-.11],[0,top]])m.with(M('lamp','#fff0cf'),()=>m.ball(x,y,z-.05,.07,.07,.055,8,5))}}
 })
 people0(m,[[-2.3,.64,L+.44,-90],[-1.6,.64,L+.44,-90],[-.5,.64,L+.44,-90],[.3,.64,L+.44,-90],[1.5,.64,L+.44,-90],[2.2,.64,L+.44,-90],[-1.9,-.64,L+.44,90],[-.9,-.64,L+.44,90],[.7,-.64,L+.44,90],[1.6,-.64,L+.44,90]],{seed,hats,low:true});people0(m,[[-3.3,.66,F+.44],[-2.5,.34,F+.44],[-1.7,.66,F+.44],[-1.7,-.66,F+.44],[-.95,.5,F+.44],[-.15,.7,F+.44],[-.15,-.66,F+.44],[.65,.34,F+.44],[1.4,.66,F+.44],[1.4,-.66,F+.44],[2.2,.5,F+.44],[3.0,.68,F+.44],[3.0,.32,F+.44]],{seed:seed+7,hats,low:true,base:41});if(!q)people0(m,[[-3.0,.05,L+.86,60,1],[-.2,.0,L+.86,-80,1],[1.0,-.05,L+.86,100,1]],{seed:seed+3,hats,base:47})
}
// ---- The post-war body of 1949: bowed ends, plain dark green.
const POST={see:1,sheets:2.3,L:[-4.445,4.445],W:.99,z:[.62,4.42],zb:1.46,crown:.10,corner:[.17,.17],bow:[.40,.40],belly:0,floor:.86,trim:'#e6e4d6',trimLow:M('coat','#3f7a5c')}
const endWins=(k,z,E,F,G)=>z.flatMap(([a,b])=>[[k?5-E:E,a,b],[k?5-G:G,a,b,0,k?5-F:F]])
TRAM.tram50=m=>{
 const q=m.q,G=M('paint'),VA=M('wood','#4b3527'),E=5-.36/.82,F=5-.44/.82,H=3.92,Z=[[1.50,2.36],[3.34,4.10]],up=[[3.55,3.98],[3.05,3.47],...bay(-3.98,2.98,8,.08)].map(p=>[p[0],p[1],3.34,4.10]),low=(l)=>l.map(p=>[p[0],p[1],1.50,2.36])
 coach(m,{...POST,side:[[.62,.03],[.8,.0],[2.5,0],[2.7,.0],[4.15,.03],[4.32,.05],[4.42,.13]],tail:[[.62,.05],[.9,.0],[4.2,.03],[4.42,.13]],nose:[[.62,.05],[.9,.0],[4.2,.03],[4.42,.13]],bands:[[9,G]],roof:M('canvas','#3c4a42'),ws:endWins(false,Z,E,F,H),rw:endWins(true,Z,E,F,H),axles:[],gaps:{l:[[3.02,3.66,.80,2.38],[-3.98,-3.14,.80,2.38]],r:[]},panes:{l:[...up,...low([[-2.98,-1.86],[-1.78,-.66],[-.58,.54],[.62,1.74],[1.82,2.9]])],r:[...up,...low([[-3.96,-3.12],[-1.86,-.74],[-.66,.46],[.54,1.66],[1.74,2.86],[3.02,3.66]])]},
  sash:{frame:VA,fw:.045,low:{r:.03,top:.26,er:.04},up:{r:.03,top:.22,er:.04},split:1.0},extra(m,s){
   if(q<2){m.both(sd=>{for(const z of [2.52,3.20])for(const l of [[2,2.5,3,3.5,4,4.5,5],[0,.5,1,1.5,2]])s.line(m,l.map(t=>[t,z]),.035,{off:.012,thick:.014,mat:G});s.line(m,[2.03,2.5,2.97].map(t=>[t,4.22]),.03,{off:.016,thick:.018,mat:G});if(q)return
     // a timber frame under sheet metal: rails along the waist and the foot, a cover strip on every joint below the window posts
     const [a,b]=sd>0?[-3.05,2.95]:[-4.05,3.72];for(const [z,w,t] of [[.985,.038,.014],[1.45,.062,.018]])s.line(m,[[[a],z],[[b],z]],w,{off:.002,thick:t,mat:G});s.line(m,[[[-4.02],3.295],[[4.0],3.295]],.034,{off:.002,thick:.013,mat:G})
     for(const x of sd>0?[-3.02,-1.82,-.62,.58,1.78,2.93]:[-3.04,-1.90,-.70,.50,1.70,2.94])s.line(m,[[[x],1.0],[[x],1.42]],.034,{off:.002,thick:.012,mat:G})})
    for(const e of [1,-1])m.place({yaw:e>0?0:180},()=>{const x=s.at(5,1.1)[0]+.006;roundLamp(m,x,0,1.02,.115,{deep:.05});
     m.with(G,()=>m.pad(4.0,-.62,2.62,4.50,.62,3.02,.05,q?0:2,{under:true}));m.word(ART.tram50,[4.504,-.54,2.68],[0,1.08,0],[0,0,.28],'#ffffff',3);
     if(!q){m.with(G,()=>m.place({x:4.44,z:2.46,pitch:-24},()=>m.box(-.05,-.84,-.012,.20,.84,.012)));m.with(M('iron','#1d1f1e'),()=>{m.tube([[4.47,-.2,1.62],[4.46,.16,2.0]],.006,3)})}
     digits(m,[s.at(5-.72/.82,3.12)[0]+.014,-.78,3.04-.0],[.0,.095,0],[0,0,.17],'#ecebe0',{gap:1.08})})
    for(const e of [1,-1]){const p=s.at([3.9],2.9)[1]+.006;digits(m,[3.88+e*.05,e*p,2.98],[-e*.105,0,0],[0,0,.18],'#ecebe0',{down:true,gap:1.12})}
    // painted boards between the decks
    for(const e of [1,-1])for(const [k,x] of [['ad1',-2.55],['ad2',-.55],['ad3',1.45],['ad4',-2.55],['ad5',-.55],['ad6',1.45]].slice(e>0?0:3,e>0?3:6)){const p=s.at([0],2.85)[1],A=ART[k],w=1.86,h=.545;m.with(M('wood','#4a3524'),()=>m.box(x-w/2-.02,e>0?p:-p-.028,2.585,x+w/2+.02,e>0?p+.028:-p,2.605+h));if(A)m.word(A,[x+e*w/2,e*(p+.031),2.595],[-e*w,0,0],[0,0,h],'#ffffff',5)}
}
   decks(m,s,{lamps:4,seed:61,hats:[null,null,'cap',null,'straw']});if(q<2){cab(m,3.62,.86,{y:-.05,top:'#b9ab80'});m.with(M('iron','#1f2220'),()=>{m.box(3.0,.84,.44,3.68,1.04,.47);m.box(-4.0,.84,.44,-3.12,1.04,.47);});m.with(M('iron','#1f2220'),()=>m.both(()=>{for(const l of [[4,4.3,4.6,5],[0,.4,.7,1]])s.line(m,l.map(t=>[t,.72]),.10,{off:.035,thick:.035,mat:M('iron','#1f2220')})}));m.with(M('chrome','#c9ccce'),()=>{m.tube([[-3.56,.95,.86],[-3.56,.95,2.4]],.018,5);for(const x of [3.0,3.68,-4.0,-3.12])if(!q)m.tube([[x,1.0,1.0],[x,1.03,1.06],[x,1.03,1.9],[x,1.0,1.96]],.012,4)})}
   trolley(m,-.35,4.55,{plank:3.6,len:4.7})}})
 truck(m,2.59,{front:4.44})
}
// ---- Rebuilt body of 1986-92: skirts, doors, printed all over.
// What keeps the long sides of the later trams from looking like a box: the rails that hold the printed panel between the decks,
// joints between the sheets, a bead below each row of windows and the number near the front. a and b are the sills of the two rows.
function sides(m,s,{a,b,top,foot,gaps=[],num}){
 const q=m.q;if(q>1)return;const AL=M('alu','#aeb3b2'),H=M('hull'),J=M('rubber','#0b1510'),round=z=>{for(const l of [[2,2.5,3,3.5,4,4.5,5],[0,.5,1,1.5,2]])s.line(m,l.map(t=>[t,z]),.028,{off:.004,thick:.012,mat:H})}
 m.both(sd=>{const free=x=>sd<0||!gaps.some(g=>x>g[0]-.06&&x<g[1]+.06)
  for(const z of [b-.80,b-.10])s.line(m,[[[-3.9],z],[[3.9],z]],.032,{off:.004,thick:.009,mat:AL});round(b-.03);round(top)
  if(q)return
  for(let x=-3.25;x<3.3;x+=1.3)s.line(m,range(b-.785,b-.115,2).map(z=>[[x],z]),.009,{off:.002,mat:J})
  for(let x=-2.6;x<2.7;x+=1.3)if(free(x))s.line(m,range(foot,a-.10,5).map(z=>[[x],z]),.009,{off:.002,mat:J}) // the wall is bowed, the joint follows it
  s.line(m,[[[-2.95],a-.07],[[2.85],a-.07]],.026,{off:.004,thick:.012,mat:H});s.line(m,[[[-2.95],foot+.03],[[2.85],foot+.03]],.03,{off:.004,thick:.014,mat:AL})})
 if(num)for(const e of [1,-1]){const p=s.at([2.6],num)[1]+.006;digits(m,[e>0?2.74:2.44,e*p,num],[-e*.1,0,0],[0,0,.165],'#f2f1ea',{gap:1.08})}
}
TRAM.tram87=m=>{
 const q=m.q,H=M('hull'),AL=M('alu','#a7abad'),E=5-.36/.82,F=5-.43/.82,K=3.94,Z=[[1.46,2.34],[3.32,4.12]],up=[[3.42,3.92],...bay(-3.95,3.34,7,.07)].map(p=>[p[0],p[1],3.32,4.10]),low=l=>l.map(p=>[p[0],p[1],1.48,2.34])
 coach(m,{...POST,z:[.42,4.40],side:[[.42,.02],[.7,0],[4.15,.02],[4.31,.05],[4.40,.13]],tail:[[.42,.03],[.8,0],[4.2,.03],[4.40,.13]],nose:[[.42,.03],[.8,0],[4.2,.03],[4.40,.13]],bands:[[.52,BLACK],[9,H]],roof:H,trimLow:M('coat','#9fb8a6'),ws:endWins(false,Z,E,F,K),rw:endWins(true,Z,E,F,K),axles:[],gaps:{l:[],r:[]},doors:{l:[[3.0,3.68,.66,2.38,2,M('alu','#3a3f42')],[-4.0,-3.2,.66,2.38,2,M('alu','#3a3f42')]]},panes:{l:[...up,...low([[-3.05,-1.75],[-1.67,-.37],[-.29,1.01],[1.09,2.39]])],r:[...up,...low([[-3.95,-3.35],[-1.67,-.37],[-.29,1.01],[1.09,2.39],[2.98,3.66]])]},
  sash:{frame:AL,fw:.04,low:{r:.07,top:.24,er:.12},up:{r:.07,top:.22,er:.12},split:1.2},extra(m,s){
   if(q<2){for(const e of [1,-1])m.place({yaw:e>0?0:180},()=>{const x=s.at(5,1.1)[0]+.006;roundLamp(m,x,0,.98,.11,{deep:.05});m.with(H,()=>m.pad(3.95,-.66,2.52,4.56,.66,2.98,.07,q?0:2,{under:true}));m.word(ART.tram50,[4.564,-.56,2.59],[0,1.12,0],[0,0,.32],'#ffffff',3);if(e>0){m.with(H,()=>m.pad(3.35,-.52,4.40,4.24,.52,4.79,.05,q?0:2));digits(m,[4.244,-.20,4.545],[0,.128,0],[0,0,.20],'#f2f1ea',{gap:1.08})}m.both(()=>{s.patch(m,2,2,(u,v)=>[mix(4.2,4.4,u),mix(.94,1.04,v)],{off:.006,mat:M('amber')});if(e<0)s.patch(m,2,2,(u,v)=>[mix(3.95,4.15,u),mix(.94,1.04,v)],{off:.006,mat:M('tail')})})});slogans(m,s,2.56,3.22)}sides(m,s,{a:1.48,b:3.32,top:4.18,foot:.54,gaps:[[3.0,3.68],[-4.0,-3.2]],num:.86})
   for(const p of [[3.0,3.68],[-4.0,-3.2]])if(q<1)m.with(M('iron','#24272a'),()=>m.box(p[0],.86,.40,p[1],1.02,.43));decks(m,s,{lamps:5,seed:81,pal:'#7c8f88'});if(q<2)cab(m,3.62,.86,{y:-.05,hat:null,top:'#e5e8ea'});trolley(m,-.35,4.52,{plank:3.6,len:4.7})}})
 truck(m,2.59,{front:4.3,tray:false})
}
// ---- Seventh generation, from 2011.
TRAM.tram11=m=>{
 const q=m.q,H=M('hull'),FR=M('plastic','#1b1d1f'),E=5-.38/.84,F=5-.44/.84,K=3.88,Z=[[1.40,2.30],[3.28,4.27]],up=[[-3.575,-3.065],[-2.925,-2.135],[-1.965,-.915],[-.705,.205],[.445,1.525],[1.745,2.695],[2.865,3.765]].map(p=>[p[0],p[1],3.28,4.22]),low=l=>l.map(p=>[p[0],p[1],1.40,2.28])
 coach(m,{...POST,z:[.35,4.42],zb:1.36,crown:.06,corner:[.20,.20],bow:[.30,.30],side:[[.35,.02],[.6,0],[4.2,.012],[4.33,.04],[4.42,.12]],tail:[[.35,.03],[.7,0],[4.2,.03],[4.42,.13]],nose:[[.35,.03],[.7,0],[4.2,.03],[4.42,.13]],trim:'#dfe0da',trimLow:M('coat','#c9cfc6'),bands:[[.62,BLACK],[9,H]],roof:H,ws:endWins(false,Z,E,F,K),rw:endWins(true,Z,E,F,K),axles:[],doors:{l:[[2.86,3.76,.56,2.40,2,M('alu','#8d9295')],[-3.95,-3.10,.56,2.40,2,M('alu','#8d9295')]]},panes:{l:[...up,...low([[-2.86,-1.86],[-1.72,-.66],[-.52,.54],[.68,1.74],[1.88,2.7]])],r:[...up,...low([[-3.495,-3.06],[-1.625,-.93],[-.80,.26],[.39,1.29],[1.42,2.08],[2.2,3.2],[3.40,3.92]])]},
  sash:{frame:FR,fw:.03,low:{r:.05,top:.26,er:.13},up:{r:.05,top:.26,er:.13}},extra(m,s){
   if(q<2){for(const e of [1,-1])m.place({yaw:e>0?0:180},()=>{const x=s.at(5,1.0)[0]+.006;roundLamp(m,x,0,.96,.115,{deep:.05});m.both(()=>{const p=s.at(...[5-.60/.84,.96]);roundLamp(m,p[0]+.006,.60,.96,.05,{kind:e>0?'amber':'tail',rim:M('chrome','#a9acae')})});m.with(BLACK,()=>m.pad(4.2,-.60,2.56,4.50,.60,2.98,.04,q?0:2,{under:true}));m.word(ART.tram11,[4.504,-.56,2.62],[0,1.12,0],[0,0,.30],'#ffffff',3);digits(m,[s.at(5-.42/.84,.5)[0]+.008,.40,.42],[0,.075,0],[0,0,.125],'#f2f1ec',{gap:1.1,on:2});digits(m,[s.at(5,3.1)[0]+.006,-.155,3.02],[0,.1,0],[0,0,.18],'#f2f1ec',{gap:1.06});if(!q)m.with(M('iron','#1a1b1c'),()=>m.tube([[4.47,-.3,1.5],[4.46,.1,1.95]],.007,3))})
    for(const e of [1,-1]){const p=s.at([3.0],.5)[1]+.006;digits(m,[e>0?2.6:2.2,e*p,.41],[-e*.085,0,0],[0,0,.14],'#f2f1ec',{gap:1.08,on:2})}
    if(!q)m.both(sd=>{if(sd<0)for(const x of [3.34,3.98,-3.55,-3.0])s.line(m,range(.6,2.36,3).map(z=>[[x],z]),.012,{off:.002,mat:FR})});slogans(m,s,2.44,3.16)}sides(m,s,{a:1.40,b:3.28,top:4.28,foot:.64,gaps:[[2.86,3.76],[-3.95,-3.10]]})
   decks(m,s,{lamps:6,seed:23,pal:'#4d6b60',bars:.3});if(q<1)m.inside(()=>{for(const y of [.3,-.3]){lampBar(m,-3.2,3.2,y,2.53);lampBar(m,-3.4,3.4,y,4.40)}});if(q<2)cab(m,3.62,.86,{y:-.05,hat:null,top:'#6f8fae'});trolley(m,-.35,4.50,{plank:3.0,len:4.7})}})
 truck(m,2.59,{front:4.2,tray:false})
}
// Words for the printed cars; which one is shown depends on the options of the car.
function slogans(m,s,z0,z1){if(m.q>1)return;[['big1','big4',14],['big2','big5',15],['big3','big4',16]].forEach(([a,b,f])=>m.moves(f,0,0,0,()=>{for(const e of [1,-1]){const p=s.at([0],2.8)[1]+.004;for(const [k,x,h] of [[a,-1.7,.60],[b,1.2,.42]]){const A=ART[k];if(!A)continue;const w=h*A.aspect,z=(z0+z1-h)/2;m.word(A,[x+e*w/2,e*p,z],[-e*w,0,0],[0,0,h],f===15?'#1f2a22':'#f6f1e3')}}}))}
// ---- Shaders
const CODES=Object.entries(K).map(([k,v])=>`#define K_${k.toUpperCase()} ${v}\n`).join(''),px=(a,n)=>(a/SHEET).toFixed(n||6)
// Thin strips swell to a pixel's width by distance and lose their curve; vUv.y keeps how much of that width the real strip would cover.
const SLIM=`uniform float uTall;
void slim(inout vec3 p,inout vec3 n){
 if(uv.x>-.5)return;float t=fract(uv.x)*6.2831853,c=floor(uv.y),w=uv.y-c;vec3 a=normalize(cross(n,abs(n.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),d=a*cos(t)-cross(n,a)*sin(t);
 float z=-(viewMatrix*(instanceMatrix*vec4(p,1.))).z,b=projectionMatrix[3][3]>.5?0.:1.8*z/(projectionMatrix[1][1]*uTall),more=max(0.,b-w)*.5; // the sun's own pictures see every strip as it is
 // on the outline of a body a strip stands proud by less than a pixel and would break into bright dots: there it sinks into the paint
 vec3 e=normalize(mat3(instanceMatrix)*n);p-=n*.009*smoothstep(.0035,.009,b)*(1.-smoothstep(.06,.26,dot(e,normalize(cameraPosition-(instanceMatrix*vec4(p,1.)).xyz))));
 p+=d*more+n*more*.6;n=normalize(n+d*(c<.5?0.:c<1.5?.44:2.6)*(1.-smoothstep(.22,.6,b/w)));vUv.y=min(1.,w/max(b,1e-4));
}
`
// Wheels turn and steer, walkers step, options and passengers come and go: all in the vertex shader, so shadows follow.
const ATTR=`in vec4 aPart,iA,iB,iC,iD,iE,iM;out vec3 vL,vLamp;flat out vec4 vA,vB,vC,vD,vE;
float seat(float f){return fract(sin(f*12.9898+iB.w*78.233)*43758.5453);}
void motion(inout vec3 p,inout vec3 n){
 float f=floor(aPart.w+.5);vL=p;vA=iA;vB=iB;vC=iC;vD=iD;vE=iE;vLamp=(f<.5||f>9.5)&&aPart.y>.5&&uv.x>.5?mat3(instanceMatrix)*vec3(0.,aPart.y-p.y,clamp(p.z,-aPart.x,aPart.x)-p.z):vec3(0.);if(f<.5)return;vec3 o=vec3(aPart.x,aPart.z,aPart.y);
 if(f<1.5||f>1.5&&f<2.5){float a=iC.x/max(aPart.z,.05),c=cos(a),s=sin(a);p-=o;p.xy=vec2(p.x*c+p.y*s,p.y*c-p.x*s);n.xy=vec2(n.x*c+n.y*s,n.y*c-n.x*s);p+=o;}
 if(f>1.5&&f<2.5||f>4.5&&f<5.5){float c=cos(iC.y),s=sin(iC.y);p-=o;p.xz=vec2(p.x*c+p.z*s,p.z*c-p.x*s);n.xz=vec2(n.x*c+n.z*s,n.z*c-n.x*s);p+=o;}
 if(f>2.5&&f<4.5){float a=sin(iC.x*3.9+iB.w*6.)*(f<3.5?.5:-.5),c=cos(a),s=sin(a);p-=o;p.xy=vec2(p.x*c-p.y*s,p.y*c+p.x*s);n.xy=vec2(n.x*c-n.y*s,n.y*c+n.x*s);p+=o;}
 if(f>5.5&&f<6.5){vec3 k=vec3(.9763,-.2164,0.);float a=iB.w*6.-iE.x,c=cos(a),s=sin(a);p-=o;p=p*c+cross(k,p)*s+k*dot(k,p)*(1.-c);n=n*c+cross(k,n)*s+k*dot(k,n)*(1.-c);p+=o;}
 if(f>9.5&&f<29.5&&mod(floor(iD.w/exp2(f-10.)),2.)<.5||f>29.5&&seat(f)>iE.y)p=vec3(0.,.3,0.);
}
`
// Head lamps by the age of the car: weak yellow bulbs until the fifties, halogen in the nineties, white light today.
const LAMPS=`vec3 beamTint(float age){return mix(mix(vec3(1.,.70,.40),vec3(1.,.86,.68),smoothstep(.72,.86,age)),vec3(.92,.96,1.),smoothstep(.88,1.,age));}float beamPower(float age){return mix(.3,1.,smoothstep(.45,.95,age));}
`
const SURFACE=CODES+`uniform sampler2D tArt;in vec3 vL,vLamp;flat in vec4 vA,vB,vC,vD,vE;
vec4 art(vec2 u){vec4 t=texture(tArt,u,uBias);t.rgb/=max(t.a,.001);return t;}
vec4 cell(vec2 o,vec2 d,float cols,float i,vec2 u){i=floor(i+.5);vec2 c=vec2(mod(i,cols),floor(i/cols));return art(o+(c+clamp(u,.01,.99))*d);}
// Lettering keeps its shape close by; far away thin strokes are dithered, which the temporal filter turns into smooth print.
void cut(float a,vec2 u){float k=sat(length(pxOf(u))*float(textureSize(tArt,0).x)-.9),h=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uScene.w*.61803399);if(a<mix(.5,.12+.76*h,min(k,1.)))discard;}
// Cabin light: yellow bulbs in the old cars, whiter tubes and diodes later.
${LAMPS}vec3 cabin(){return mix(vec3(1.,.80,.55),vec3(1.,.92,.78),sat(vE.w*2.-1.))*vE.z;}
// What a surface is folded or embossed by, as a height in metres, turned into a normal.
vec3 relief(vec3 N,vec2 h){vec3 a=dFdx(vP),b=dFdy(vP),r=cross(b,N),t=cross(N,a);float k=dot(a,r);return normalize(abs(k)*N-sign(k)*(h.x*r+h.y*t));}
vec3 relief(vec3 N,float h){return relief(N,vec2(dFdx(h),dFdy(h)));} // for what is soft: of edges finer than a few pixels it misses every second block of pixels
// For those the height is measured at the pixel and a step beside it to either side.
#define BESIDE(f,p) (vec2(f(p+STEP*dFdx(p)),f(p+STEP*dFdy(p)))-f(p))/STEP
#define STEP max(.5,exp2(uBias))
vec4 kRel; // what the height below is made of
float ribs(vec2 p){float j=abs(fract(p.x)-.5)*kRel.x+(kRel.x<.5?step(.72,p.y):0.);return .006*(1.-smoothstep(kRel.y*.7,kRel.y,j))+.004*smoothstep(.95,.97,p.y);} // sheets of a roof: distance of the ribs, their half width
float nuts(vec2 p){return smoothstep(kRel.w,kRel.w*.71,length(vec2(abs(fract(p.x*kRel.x)-.5)/kRel.x*6.283*kRel.y,p.y-kRel.z)));} // round a hub: number, radius, place on the disc, size
float tyre(vec2 p){ // five ribs cut by sipes, or (kRel.x 0) the wall with its raised rings and letters
 if(kRel.x>.5){float c=p.y-1.;return -.006*((1.-smoothstep(.10,.22,abs(fract(c*5.)-.5)))+.6*smoothstep(.36,.46,abs(fract(p.x*52.+floor(c*5.)*.37)-.5)));}
 float r=p.y>2.?p.y-2.:p.y;return .0022*smoothstep(.012,.004,abs(r-.90))+.0018*smoothstep(.010,.004,abs(r-.75))-.003*smoothstep(.014,.004,abs(r-.685))+.0009*step(.80,r)*step(r,.865)*step(.42,fract(p.x*46.))*step(.35,vnoise(vec2(floor(p.x*46.),3.)))*step(.2,fract(p.x*2.));
}
float fold(vec2 p){float n=vnoise(p);return 1.-abs(2.*n-1.);}
float edge(float d){float w=pxOf(d)*.7+1e-5;return smoothstep(-w,w,d);}
float hair(float d,float w){float k=pxOf(d)*.7+1e-5;return (1.-smoothstep(max(0.,w-k),w+k,abs(d)))*min(1.,w/k);} // a thin line, fainter where it gets thinner than a pixel
// Clear lacquer over colour. flake 0 is plain enamel, 1 is metallic.
void lacquer(inout Surf s,vec3 c,float flake,vec3 V,float gloss){
 float nv=sat(dot(V,s.ng));vec2 q=vec2(vL.x+vL.y*.7,vL.z+vL.y);vec2 e=vec2(vnoise(q*31.),vnoise(q*31.+19.))-.5;s.n=normalize(s.ng+vec3(e.x,e.y,-e.x)*.010*(2.-gloss));
 s.f0=.045;s.rough=mix(.24,.055,gloss);s.alb=mix(c,c*mix(.28,.62,nv*nv),flake);
 if(flake>0.)s.emit+=flake*c*envSpec(vP,reflect(-V,s.ng),.55)*mix(.16,.62,nv)*s.ao;
}
// Road film: heavier low down and behind the wheels, thin on top.
float asphalt(){return sat(vE.w*4.-3.);} // 0 for whatever drove on roads of earth and macadam, 1 for the cars of the 2010s: less dirt, and the grey dust of asphalt
void grime(inout Surf s,float k){
 float n=vnoise(vL.xy*vec2(5.,9.)+vB.w*40.)*.6+vnoise(vL.xz*2.3+7.)*.4,d=sat(k*((1.-smoothstep(.12,.72,vL.y))*(.35+.55*n)+.10*n*sat(s.ng.y)))*(1.-.6*uScene.x);
 float u=vL.x+vL.z,worn=clamp(1.3-vE.w,.2,.7),run=smoothstep(.50,.92,vnoise(vec2(u*15.,vL.y*1.2+vB.w*9.)))*smoothstep(.44,.82,vnoise(vec2(u*3.1+vB.w*23.,vL.y*2.3+vB.w*5.)))*1.4*(1.-abs(s.ng.y)); // a few runs of rain, each of its own length, never a row of them
 d=sat(d+k*worn*(.30*run+.34*n*n*sat(s.ng.y))*(1.-uScene.x));
 s.alb=mix(s.alb,mix(vec3(.115,.10,.082),vec3(.090,.087,.082),asphalt()),d*.62);s.rough=mix(s.rough,.72,d*.8);s.f0=mix(s.f0,.035,d);
}
// Roofs, which every window of the street looks down on. o.x: .1 sheets across a bus, .3 the same on a tram with the soot of its trolley, .6 pressed ribs along a van; o.y: 0 in the middle, 1 at the edge.
void roofing(inout Surf s,vec2 o){
 bool rib=o.x>.45;float k=rib?.21:1.14,q=(rib?vL.z:vL.x)/k+.5,j=abs(fract(q)-.5)*k,w=pxOf(q)*k,D=smoothstep(.030,.008,w),r=rib?.018:.022,old=clamp(1.42-vE.w,.30,1.),dry=1.-uScene.x;
 float n=vnoise(vL.xz*vec2(.9,1.7)+vB.w*37.),f=vnoise(vL.xz*vec2(4.7,6.1)+vB.w*11.),run=smoothstep(.50,.88,vnoise(vec2(vL.x*9.+vB.w*5.,vL.z*.7)))*smoothstep(.35,.95,o.y);
 if(rib)j+=step(.72,o.y);
 {kRel=vec4(k,r,0.,0.);vec2 p=vec2(q,o.y);s.n=relief(s.n,D*BESIDE(ribs,p));}
 float fine=rib?smoothstep(.070,.028,w):1.,d=.10+.42*smoothstep(.38,.78,n*.7+f*.3)*(1.-.55*o.y)+.30*run+.20*smoothstep(.05,.0,abs(n-.56))+(o.x>.2&&!rib?.42*exp(-sq(vL.z/.34))*(.6+.6*f):0.);
 d+=.50*fine*hair(j-r-.009,.012)+(rib?0.:.55*hair(o.y-.93,.014));
 s.alb=mix(s.alb,vec3(.098,.090,.076),sat(d*mix(.42,1.05,old)*mix(.35,1.,dry)));s.rough=mix(s.rough,.62,sat(d*mix(.6,1.3,old)));s.f0=mix(s.f0,.035,sat(d*old));
}
// What a silvered bowl behind the glass of a lamp mirrors; c runs from -1 to 1 across the glass. x: the picture in the bowl, w: how much is bowl.
vec4 bowl(Surf s,vec3 V,vec2 c,float nv,float flutes){
 vec3 e1=dFdx(vP),e2=dFdy(vP),r1=cross(e2,s.ng),r2=cross(s.ng,e1),X=r1*dFdx(c.x)+r2*dFdy(c.x),Y=r1*dFdx(c.y)+r2*dFdy(c.y);X/=length(X)+1e-12;Y/=length(Y)+1e-12;
 vec2 d=c-vec2(dot(V,X),dot(V,Y))/max(nv,.42)*.40;float q=dot(d,d),w=pxOf(c.x*flutes),f=sin(c.x*flutes)*smoothstep(1.8,.5,w);
 return vec4(envSpec(vP,reflect(-V,normalize(s.ng*.8-(X*d.x+Y*d.y)*1.2+X*f*.20)),.10)*(1.-.75*smoothstep(.05,.018,q)),smoothstep(1.35,.85,q));
}
// Printed all-over advertising of the later trams and buses: plain shapes, edges sharp at any distance.
vec3 wrap(int id,vec3 c,vec2 q){
 vec3 a,b,d;float k;
 if(id==1){a=vec3(.86,.18,.05);b=vec3(.90,.52,.05);d=vec3(.92,.86,.74);k=fract((q.x+q.y*.8)*.42);c=mix(a,b,edge(k-.34));c=mix(c,d,edge(k-.72)*edge(.93-k));}
 else if(id==2){a=vec3(.02,.22,.36);b=vec3(.05,.48,.52);d=vec3(.85,.88,.80);float w=q.y-2.3+.34*sin(q.x*1.5);c=mix(a,b,edge(w));c=mix(c,d,edge(w-.42)*edge(.62-w));c=mix(c,vec3(.93,.62,.10),edge(.62-length(q-vec2(2.4,3.2))));}
 else if(id==3){a=vec3(.80,.77,.68);b=vec3(.13,.30,.12);c=a;vec2 g=vec2(q.x*1.05,q.y*.95);vec2 i=floor(g),f=fract(g)-.5;float r=hash12(i+7.),x=r*6.28;f=mat2(cos(x),sin(x),-sin(x),cos(x))*f;float leaf=.46-length(vec2(f.x,abs(f.y)+.26));c=mix(c,mix(b,vec3(.42,.50,.10),step(.55,r)),edge(leaf)*step(.2,r));}
 else if(id==4){a=vec3(.46,.05,.16);b=vec3(.86,.44,.42);d=vec3(.92,.80,.66);c=mix(a,b,edge(.95-abs(q.y-2.2-.12*q.x)));float r=length(q-vec2(-1.8,2.6));c=mix(c,d,edge(1.05-r));c=mix(c,a,edge(.7-r));}
 else if(id==5){a=vec3(.90,.72,.07);b=vec3(.055,.055,.06);c=mix(a,b,edge(sin(q.x*2.1)*.55+sin(q.x*.7+1.)*.4+1.55-q.y));d=vec3(.82,.12,.08);c=mix(c,d,edge(.22-abs(q.y-1.75-(sin(q.x*2.1)*.55+sin(q.x*.7+1.)*.4))));}
 // the green car of today: its own paint, and between the decks a printed panel with the lines of a page at one end and a red field at the other
 else if(id==6||id==7){float y=q.y-(id==6?2.87:2.83);a=vec3(.72,.66,.51);b=vec3(.56,.070,.032);d=mix(a,c,edge(abs(y)-.258)*edge(.276-abs(y)));d=mix(d,c,edge(.016-abs(fract(y/.104)-.5)*.104)*edge(.20-abs(y))*edge(q.x+3.66)*edge(-2.62-q.x-.5*abs(y)));d=mix(d,b,edge(q.x-2.66-y*.9));c=mix(c,d,edge(.315-abs(y))*edge(3.84-abs(q.x)));}
 // buses: a yellow bus with a red and blue ribbon, and a white one with an orange and green wave
 else if(id==11){float w=q.y-1.15-.9*smoothstep(-5.6,-1.2,-q.x)*1.1;c=mix(c,vec3(.62,.03,.03),edge(w)*edge(.24-w));c=mix(c,vec3(.03,.10,.38),edge(w+.26)*edge(-.03-w));}
 else if(id==12){float w=q.y-1.0-.55*sin(q.x*.62+.6);c=mix(vec3(.90,.32,.02),c,edge(w));c=mix(c,vec3(.10,.40,.14),edge(w)*edge(.17-w));}
 return c;
}
// Coachwork of sheet steel. Every sheet is a little bent, so nothing it mirrors keeps its shape, and the lowest hand's breadths carry the dirt of the road. The picture of the
// surroundings that paint mirrors knows neither the lamps nor the windows of the street, so by night they are worked out here: the road under its lamps on both sides, lit shop fronts
// across it on the town side, and on the other the far houses round the racecourse with their lit windows.
float within(float x,float a,float b,float w){w=w*.7+1e-5;return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}
void coachwork(inout Surf s,vec3 V,float gloss){
 float d=1.-smoothstep(.42,.98,vL.y);d*=d*(.34+.46*vnoise(vec2(vL.x*2.1+vB.w*17.,vL.y*5.)));s.alb=mix(s.alb,vec3(.105,.092,.075),d);s.rough=mix(s.rough,.62,min(1.,d*1.7));if(abs(s.ng.y)>.6)return;
 vec2 g=vec2(vL.x/1.3+20.+.5*step(2.46,vL.y),vL.y/.82),f=fract(g)-.5,h=hash22(floor(g)+sign(vL.z)*7.+40.)-.5,b=h*.011+f*(h.yx+.35)*.022+(vec2(vnoise(vL.xy*2.3+vB.w*9.),vnoise(vL.xy*2.3+31.))-.5)*.013;
 vec3 T=normalize(vec3(s.ng.z,0.,-s.ng.x)),N=T*b.x+vec3(0.,b.y,0.);s.n=normalize(s.n+N);if(uScene.y<.02)return;N=normalize(s.ng+N); // broad lights follow the bend of the sheet, not the fine grain of the paint
 bool town=s.ng.z<0.;vec3 R=reflect(-V,N),L=vec3(0.),l;float F=.045+.955*pow(1.-sat(dot(V,N)),5.),t=13./max(dot(R,normalize(vec3(s.ng.x,0.,s.ng.z))),.05),y=vL.y+R.y*t,x=dot(vP+R*t,T)/4.3,a=atan(R.z,R.x)*8.,e=R.y/max(length(R.xz),1e-3),v=.10+pxOf(a),far=town?smoothstep(-.45,.35,y):smoothstep(-.05,.025,R.y);vec2 w=pxOf(vec2(x,y))+vec2(.035,.20),m=pxOf(vec2(a*9.,e*62.))+.10; // the coat is not quite a mirror: edges two hands wide
 if(far<1.){vec3 q=vP+R*min(vL.y/max(-R.y,.02),40.);L=lamps(q,vec3(0.,1.,0.))*(.026+.022*vnoise(q.xz*1.3))*(1.-far);}
 if(far>0.){
  if(town){float k=hash11(floor(x)+53.),u=fract(x),z=hash12(floor(vec2(x*2.3,(y-4.6)/3.1))+11.),o=x*3.1+.35*floor(x),i=hash11(floor(o)+29.),h=1.45+.3*i;l=mix(vec3(1.,.78,.50),vec3(.86,.94,1.),step(.6,fract(k*7.)));
   l=l*step(.28,k)*within(u,.08,.92,w.x)*within(y,.35,3.,w.y)*(.10+.34*vnoise(vec2(x*9.,y*2.6)))*mix(.4,1.,smoothstep(.9,1.7,y)) // a shop: goods below, light above, posts between the panes, somebody before it
    *(1.-.45*within(fract(u*3.),0.,.11,w.x*1.6))*(1.-.88*step(.55,i)*within(fract(o),.3,.7,w.x*1.9)*(1.-smoothstep(h-.12,h+.12,y)))
    +mix(vec3(1.,.16,.06),vec3(.12,.75,.40),step(.5,fract(k*17.)))*step(.45,fract(k*5.))*within(u,.14,.86,w.x)*within(y,3.35,3.95,w.y)*.26+l*step(.74,z)*step(4.6,y)*within(fract(x*2.3),.25,.75,w.x*2.3)*within(fract((y-4.6)/3.1),.3,.7,w.y/3.1)*.16;}
  else{float k=hash11(floor(a)+71.),h=.05+.15*hash11(floor(a)+17.),i=vnoise(vec2(a*7.8+5.,e*46.+31.)),c=hash12(floor(vec2(a*9.,e*62.))+vec2(3.,41.)); // one house beside the other, each with its own height and light, and in it single lit windows
   l=mix(vec3(1.,.74,.44),vec3(.78,.90,1.),step(.55,fract(k*9.+c*.35)))*((k<.2?.12:k)*within(fract(a),.04,.96,v)*(1.-smoothstep(h*.72,h*1.2,e))*(.12+.42*i*i)
    +1.8*(.35+.65*k)*step(.68,c)*(.35+.65*fract(c*37.))*within(fract(a*9.),.26,.74,m.x)*within(fract(e*62.),.28,.72,m.y)*within(fract(a),.04,.96,.02)*smoothstep(0.,.012,e)*(1.-smoothstep(h-.004,h+.004,e))*(1.-smoothstep(.45,1.1,max(m.x,m.y))));}
  L+=l*uEmit*uScene.y*far;}
 s.emit+=L*F*gloss*(1.-min(1.,d*1.8));
}
// Where a point lies on the print: both sides read from left to right, ends and roof carry on from one of them, so the joint falls on a corner post.
vec2 sheet(){vec3 g=cross(dFdx(vL),dFdy(vL));return vec2(vL.x*(vL.z<0.||abs(g.z)<.6*length(g)?1.:-1.),vL.y);}
// Printed film shines less than paint: how glossy the side is at this point.
float shine(int id){if(id==6||id==7)return abs(vL.y-(id==6?2.87:2.83))<.28&&abs(vL.x)<3.8?.3:1.;return id>0&&id<6?.4:1.;}
// The panel under painted words, so that letters lie in the paint without holes round them.
vec3 panel(float k){if(k>1.5)return vec3(.011,.012,.013);if(k>.5)return vB.rgb;int id=int(vE.x+.5);return id>0?wrap(id,vA.rgb,sheet()):vA.rgb;}
void surface(inout Surf s){
 int m=vM;vec3 t=vTint.rgb*vTint.rgb,V=normalize(cameraPosition-vP);float up=s.ng.y,nv=sat(dot(V,s.ng)),night=uScene.y,wet=uScene.x,room=m>=K_WORD&&m<=K_BOARD?0.:vUv.x;bool own=room>1.5;vec2 o=vec2(own?fract(vUv.x):0.,vUv.y);if(own)room=step(3.5,vUv.x);
 float part=1.;vec3 under=vec3(0.);if(room<-.5){part=vUv.y;float k=floor(-room);vec3 g=(mod(floor((k-100.)/vec3(256.,16.,1.)),16.)*16.+8.)/255.;under=k<1.5?panel(0.):k<2.5?vB.rgb:g*g;room=0.;}
 float low=smoothstep(-.05,.75,vL.y);s.ao=mix(.42,1.,low)*(up<-.35?.45:1.);s.rough=.5;
 if(m==K_PAINT)lacquer(s,vA.rgb*t,vA.w,V,vE.w);
 else if(m==K_PAINT2)lacquer(s,vB.rgb*t,0.,V,vE.w);
 else if(m==K_COAT)lacquer(s,t,0.,V,min(vE.w,.9));
 else if(m==K_HULL){int id=int(vE.x+.5);vec3 c=vA.rgb*t;if(id==0||id==6||id==7)c*=.93+.14*hash12(vec2(floor(vL.x/1.3+20.+.5*step(2.46,vL.y)),floor(vL.y/.82)+sign(vL.z)*7.));if(id>0)c=wrap(id,c,sheet());lacquer(s,c,0.,V,id>0&&id<6?.55:vE.w);coachwork(s,V,shine(id));}
 else if(m==K_CHROME){s.alb=t;s.metal=1.;s.rough=.09+.12*vnoise(vL.xy*60.);}
 else if(m==K_ALU){s.alb=t*.8;s.metal=.85;s.rough=.36;
  if(own){float w=pxOf(o.y),D=smoothstep(.05,.012,w),a=abs(fract(o.x*9.)-.5)/9.*6.283,hole=smoothstep(.052,.038,length(vec2(a*.52,(o.y-.525)*.8))),nut;kRel=vec4(5.,.29,.29,.034);nut=nuts(o);s.alb*=mix(1.,.05,hole*D);s.metal*=1.-hole*D;s.n=relief(s.n,.008*D*BESIDE(nuts,o));s.alb*=1.-.35*D*nut;s.rough=mix(.36,.55,vnoise(vL.xy*30.));}}
 else if(m==K_RUBBER){s.alb=t*(.8+.4*vnoise(vL.xy*40.));s.rough=.82;s.f0=.03;
  if(own){ // tyres: five ribs cut by sipes, a wall with raised rings, and the grey dust of the road on both
   float w=pxOf(o.y),D=smoothstep(.030,.006,w),n=vnoise(vL.xy*9.+vB.w*20.);kRel.x=float(o.y>1.&&o.y<2.);if(kRel.x>.5)s.alb*=1.+D*tyre(o)*100.;
   s.n=relief(s.n,D*BESIDE(tyre,o));s.alb=mix(s.alb,mix(vec3(.082,.078,.071),vec3(.070,.068,.065),asphalt()),mix(.14+.42*n,.12+.32*n,asphalt())*(1.-.6*wet));}
 }
 else if(m==K_PLASTIC){s.alb=t;s.rough=.55;}
 else if(m==K_IRON){s.alb=t*(.75+.5*vnoise(vL.xy*9.+vL.z*5.));s.rough=.58;
  if(own){ // the painted wheels of buses and lorries: ten nuts round the hub, eight hand holes in the disc, and what road and brakes leave on them
   float w=pxOf(o.y),D=smoothstep(.05,.012,w),a=abs(fract(o.x*8.)-.5)/8.*6.283,hole=smoothstep(.060,.046,length(vec2(a*.52,o.y-.525))),nut;kRel=vec4(10.,.40,.405,.032);nut=nuts(o);
   s.n=relief(s.n,.010*D*BESIDE(nuts,o));s.alb=mix(s.alb*(1.-.3*D*nut),vec3(.092,.080,.064),.18+.34*vnoise(vL.xy*13.+vB.w*7.))*(1.-.93*hole*D);}}
 else if(m==K_WOOD){ // the grain runs along the piece; o.y over 1 marks an upright
   bool stand=own&&o.y>1.;vec3 l=abs(cross(dFdx(vL),dFdy(vL))),q=stand?vL.yxz:l.x>max(l.y,l.z)?vL.zxy:vL;float w=pxOf(q.y)+pxOf(q.z),c=q.y+q.z*.83,g=vnoise(vec2(q.x*1.6,c*34.)),h=vnoise(vec2(c*11.,q.x*2.3)),f=vnoise(vec2(q.x*7.,c*310.))*smoothstep(.0042,.0012,w);
   s.alb=t*mix(.62,1.22,g*.6+h*.4)*(1.-.34*f*f);s.rough=.34+.2*g;s.f0=.042;s.n=normalize(s.ng+vec3(g-.5,0.,h-.5)*.05);}
 else if(m==K_CANVAS){float w=sin(vL.x*900.)*sin((vL.z+vL.y)*900.);s.alb=t*(.92+.05*w)*(.82+.36*fbm2(vL.xz*2.1+vL.y));s.rough=.92;s.trans=.35;}
 else if(m==K_CLOTH){float w=pxOf(vL.y)+pxOf(vL.x),f=.7*fold(vec2(vL.y*15.+vL.x*5.,vL.z*9.-vL.x*6.)+vA.w)+.3*fold(vec2(vL.x*21.,vL.y*11.+vL.z*17.));s.alb=t*(.72+.34*smoothstep(.05,.6,f)+.10*vnoise(vL.xy*55.+vL.z*31.));s.n=relief(s.n,.010*f*smoothstep(.022,.005,w));s.rough=.9;s.f0=.03;
  if(own){ // shirt or coat: collar, front with its buttons, a pocket, and the shade under chin and arms
   float a=o.x*6.2832,y=sin(a)*.165,z=o.y,f=step(0.,cos(a)),k=max(pxOf(y),pxOf(z)),D=smoothstep(.010,.0035,k),l=z-.532-.42*abs(abs(y)-.047);
   s.alb*=1.-f*D*(.42*hair(l,.0022)*step(.012,abs(y))*step(abs(y),.098)+.30*hair(y-.017,.0010)*step(l,0.)+.55*(1.-smoothstep(.0045-k,.0045+k,length(vec2(y,mod(z+.012,.088)-.044))))*step(l,-.01)+.22*hair(max(abs(y-.082)-.036,abs(z-.350)-.042),.0010));
   s.n=relief(s.n,.0022*f*D*smoothstep(-.001,.001,l)*step(abs(y),.098));s.ao*=(1.-.45*smoothstep(.115,.165,abs(y))*smoothstep(.52,.43,z))*(1.-.40*smoothstep(.545,.60,z));}}
 else if(m==K_SKIN){s.alb=t*(.94+.12*vnoise(vL.xy*40.+vL.z*23.));s.rough=.5;s.f0=.03;
  if(own){float hat=floor(o.y*.5+.25),y=(o.x-.5)*.49,a=abs(y),z=o.y-2.*hat,w=max(pxOf(y),pxOf(z)),D=smoothstep(.0085,.0030,w),B=smoothstep(.030,.014,w)*step(a,.075);
   // shade in the sockets, beside and under the nose, under lip, cheekbone and chin: it makes the face from as far as one can tell a head
   s.alb*=1.-B*(mix(.42,.20,D)*exp(-sq((a-.030)/.0165)-sq((z-.120)/.0115))+.24*exp(-sq((a-.0155)/.0065)-sq((z-.090)/.027))+.34*exp(-sq(a/.0155)-sq((z-.0612)/.0064))+.18*exp(-sq(a/.0185)-sq((z-.0325)/.0058))+.08*exp(-sq((a-.050)/.0150)-sq((z-.054)/.020))+.14*smoothstep(.022,.0,z));
   s.alb*=mix(vec3(1.),vec3(.66,.42,.40),B*mix(.60,.9,D)*exp(-sq(a/.021)-sq((z-.0455)/.0066)));
   s.alb=mix(s.alb,vec3(.018,.013,.011),D*.85*max(smoothstep(.0045,.0022,abs(z-.139+.10*(a-.030)*step(.03,a)))*smoothstep(.022,.014,abs(a-.031)),smoothstep(.0050,.0026,abs(z-.1195))*smoothstep(.016,.010,abs(a-.0305))));
   s.alb*=mix(vec3(1.),vec3(1.05,.93,.90),B*exp(-sq((a-.044)/.02)-sq((z-.085)/.02)));
   float e=length(vec2((a-.124-.12*(z-.096))/.016,(z-.096)/.031));s.alb*=1.-smoothstep(.026,.010,w)*(.36*smoothstep(.80,.35,e)+.40*smoothstep(.26,.0,abs(e-1.14))*step(.114,a));
   if(hat>.5){float h=hat<1.5?1.:smoothstep(.055,.085,z);s.sun*=1.-.94*h;s.ao*=1.-.12*h*smoothstep(.04,.16,z);}}}
 else if(m==K_STRAW){s.rough=.88;s.f0=.03;
  if(o.y<1.){ // hat of split bamboo: strips running down from the crown, the rings that bind them, a bound rim
   float q=o.x*46.,c=(.5-abs(fract(q)-.5))*o.y*.1366,g=(.5-abs(fract(o.y/.031)-.5))*.031;s.trans=.18;
   s.alb=t*(.76+.28*hash12(vec2(floor(q),3.)))*(.84+.26*vnoise(vec2(o.x*60.,o.y*55.)))*(1.-.38*hair(c,.0011))*(1.-.30*hair(g,.0012))*(1.-.32*smoothstep(.254,.262,o.y))*(1.-.25*smoothstep(.07,.02,o.y));}
  else{ // jute: creases that run out from the sewn ends, dust, one woven stripe
   float u=(o.y-1.45)/.45,e=abs(u),a=o.x*16.,f=smoothstep(.25,.95,e)*fold(vec2(a,u*2.1+vB.w*9.))+.45*fold(vec2(a*.45,u*2.9+3.)),w=pxOf(vL.x)+pxOf(vL.y)+pxOf(vL.z);
   s.alb=t*(.72+.34*vnoise(vL.xz*7.+vL.y*5.))*(.80+.30*f)*(1.-.42*smoothstep(.92,.97,e));s.alb=mix(s.alb,vec3(.055,.075,.13),.5*smoothstep(.022,.014,abs(o.x-.25))*(.6+.4*vnoise(vL.xz*90.)));s.n=relief(s.n,.011*f*smoothstep(.030,.008,w));}}
 else if(m==K_LEATHER){s.alb=t*(.9+.2*vnoise(vL.xz*20.));s.rough=.42;}
 else if(m==K_GLASS){ // windows of distant vehicles: a dark cabin seen through a reflection
  float in2=sat(.5-.5*dot(normalize(vec3(V.x,0.,V.z)),s.ng))*.4+.35,out2=0.,seat=0.,ceil2=0.;
  if(own){ // follow the line of sight through the cabin: past two rows of seats to the windows of the far side, or to the wall below them and the lamps above
   float z0=floor(o.y)*.01,z1=fract(o.y)*10.;vec3 e=dFdx(vP),f=dFdy(vP),l=dFdx(vL),k=dFdy(vL),n=cross(e,f),q=cross(l,k);
   float a=dot(e,e),b=dot(e,f),c=dot(f,f),D=max(a*c-b*b,1e-20),p=dot(V,e),r=dot(V,f);vec3 d=-((l*(p*c-r*b)+k*(r*a-p*b))/D+q*(dot(V,n)/max(length(n)*length(q),1e-20)));
   float side=step(.5,abs(q.z)/max(length(q),1e-12)),w=mix(z1>2.1?1.15:.66,abs(vL.z),side),g=d.z<0.?-1.:1.,z=max(abs(d.z),.04),far=min((g*w-vL.z)*g/z,5.),soft=.02+pxOf(vL.y);
   vec3 h=vL+d*far;float post=abs(fract(h.x/1.02+.35)-.5)*1.02;out2=smoothstep(z0-soft,z0+soft,h.y)*smoothstep(z1+soft,z1-soft,h.y)*smoothstep(.035,.035+soft,post);ceil2=smoothstep(z1-.02,z1+.08,h.y);
   for(int i=0;i<2;i++){float y=(i==0?-.5:.5)*g*w,u=(y-vL.z)*g/z;if(u<0.||u>5.)continue;vec3 i3=vL+d*u;float x=abs(fract(i3.x/.92+.55)-.5)*.92,j=i3.y-z0;seat=max(seat,smoothstep(.20+soft,.20-soft,x+max(0.,j-.10)*.9)*smoothstep(.25+soft,.25-soft,j));}
  }
  s.alb=vec3(.012);s.f0=.055;s.rough=.05;
  s.emit=irradiance(vec3(0.,1.,0.))*t*t*.055*in2*(.7+.6*vnoise(vL.xy*vec2(3.1,2.)+vB.w*9.))*(1.-.45*seat)+envSpec(vP,-V,.45)*sqrt(t)*.62*out2*(1.-.93*seat)
   +cabin()*(own?mix(.12,.035,out2)*(1.-.62*seat)+.30*ceil2:.085+.05*smoothstep(.35,.62,vnoise(vL.xy*vec2(3.7,2.6)+vB.w*31.)))*uEmit;}
 else if(m==K_LENS){s.alb=vec3(.55);s.rough=.08;s.f0=.3;}
 else if(m==K_HEAD){vec3 w=beamTint(vE.w)*beamPower(vE.w);vec2 c=own?o*2.-1.:vec2(0.);float modern=step(.8,vE.w),frame=smoothstep(.80,.97,max(abs(c.x),abs(c.y)))*modern;vec4 b=bowl(s,V,c,nv,mix(24.,34.,modern));s.alb=vec3(.035);s.rough=.05;s.f0=.05;s.emit=b.rgb*mix(.16,.72,b.w)*(1.-.75*frame)+w*vD.z*(6.+90.*pow(nv,3.))*uEmit;}
 else if(m==K_TAIL){vec2 c=own?o*2.-1.:vec2(0.);float led=step(.93,vE.w),w=own?max(pxOf(c.x),pxOf(c.y)*.5):1.,near=smoothstep(.30,.08,w),rim=smoothstep(.84,.97,max(abs(c.x),abs(c.y)));
  float bar=mix(.34,smoothstep(.17+w,.10,abs(c.y-.42)),near*led),cells=mix(.55,smoothstep(.30,.42,abs(fract(c.x*5.5)-.5)+.12)*smoothstep(.30+w,.20,abs(c.y+.28)),near*led),bulb=exp(-dot(c,c)*2.6);
  float clear=led*near*step(own?.5:9.,o.x*step(.5,o.x)+.0)*step(o.x,.72)*step(c.y,-.55);
  s.alb=mix(vec3(.17,.007,.006),vec3(.055,.004,.004),max(rim,led*.45))*mix(1.,.72+.5*step(.5,fract(c.x*9.))*step(.5,fract(c.y*4.)),near*(1.-led));s.alb=mix(s.alb,vec3(.30,.30,.31),clear);s.rough=.07;s.f0=.05;
  s.n=relief(s.n,.0016*sin(vL.y*230.)*smoothstep(1.6,.5,pxOf(vL.y*230.))*(1.-led));if(own)s.emit=mix(vec3(.30,.010,.008),vec3(.10,.005,.005),led)*bowl(s,V,c,nv,20.).rgb*(1.-.7*rim);
  s.emit+=vec3(1.,.030,.016)*(vD.z*.55*mix(bulb,bar*1.5,led)+vC.z*mix(2.6,1.5,night)*mix(bulb*1.15,max(bar*.9,cells),led))*(.35+.65*nv)*(1.-rim)*(1.-clear)*uEmit;}
 else if(m==K_AMBER){float side=vL.z<0.?1.:-1.;vec2 c=own?o*2.-1.:vec2(0.);s.alb=vec3(.50,.15,.012);s.rough=.10;s.f0=.05;if(own)s.emit=vec3(.55,.17,.015)*bowl(s,V,c,nv,20.).rgb;s.emit+=vec3(1.,.36,.03)*step(.5,side*vC.w)*9.*uEmit;}
 else if(m==K_LAMP){s.alb=vec3(.82,.80,.74);s.rough=.4;s.emit=cabin()*3.2*uEmit;}
 else if(m==K_TAXI){s.alb=t;s.rough=.32;s.emit=vec3(1.,.86,.55)*step(.35,vB.w)*vD.z*2.1*uEmit;}
 else if(m==K_WORD){
  float k=floor(vUv.y*.5);vec4 a=art(vec2(vUv.x,vUv.y-2.*k));
  if(k<2.5){lacquer(s,mix(panel(k),a.rgb*t,sat(a.a*1.1)),0.,V,min(vE.w,.9));if(k<.5&&vE.x>.5)coachwork(s,V,shine(int(vE.x+.5)));} // words on a printed side bend and shine with it
  else if(k<3.5){s.alb=a.rgb*t;s.rough=.4;s.emit=s.alb*max(vE.z,vD.z*.35)*.5*uEmit;}
  else if(k<4.5){s.alb=mix(vec3(.76),a.rgb*t,sat(a.a*1.1));s.rough=.32;s.emit=s.alb*vec3(1.3,1.1,.7)*step(.35,vB.w)*vD.z*2.1*uEmit;}
  else{cut(a.a,vUv);s.alb=a.rgb*t;s.rough=.4;}
 }
 else if(m==K_PLATE){float old=step(99.5,vD.x);vec4 a=cell(vec2(${px(PLATES[0])},${px(PLATES[1])}),vec2(${px(256)},${px(56)}),8.,vD.x-old*100.,vUv);vec3 b=old>.5?vec3(.012):t.b<.2?vec3(.80,.50,.012):vec3(.74);s.alb=mix(b,old>.5?vec3(.62):vec3(.015),sat(a.a*1.2));s.rough=.35;s.emit=s.alb*vD.z*.35*uEmit*step(t.b,.2);}
 else if(m==K_DIGIT){float g=floor(vUv.y*.5),k=floor(vUv.x),v=mod(vD.y,1000.),d=pow(10.,k),n=mod(floor(v/d+.001),10.);vec4 a=cell(vec2(${px(DIGITS[0])},${px(DIGITS[1])}+(t.g<t.r*.93?${px(128)}:0.)),vec2(${px(96)},${px(128)}),10.,n,vec2(fract(vUv.x),vUv.y-2.*g));vec3 b=panel(g);lacquer(s,mix(b,min(t.g,b.g)>.35?vec3(.012):t,sat(a.a*1.1)*step(d-.5,max(v,1.))),0.,V,min(vE.w,.9));}
 else if(m==K_BOARD){vec4 a=cell(vec2(${px(BOARDS[0])},${px(BOARDS[1])}),vec2(${px(512)},${px(128)}),4.,floor(vD.y/1000.),vUv);s.alb=a.rgb*.8;s.rough=.2;s.emit=a.rgb*vE.z*1.6*uEmit;}
 if(part<1.){s.alb=mix(under,s.alb,part);s.metal*=part;s.rough=mix(.25,s.rough,part);s.f0=mix(.045,s.f0,part);s.emit*=part;} // a thin strip from afar
 if(own&&room<.5&&(m==K_PAINT||m==K_PAINT2||m==K_HULL||m==K_CANVAS))roofing(s,o);
 if(m<=K_COAT||m==K_HULL||m==K_ALU||m==K_CHROME||m==K_RUBBER||m==K_PLASTIC)grime(s,(1.-room)*(m==K_HULL?.75:1.)*(vE.w<.7?1.25:mix(.9,.5,asphalt())));
 if(room>0.){s.ao*=mix(1.,mix(.62,.30,night),room);float glow=.30+.12*up,q=dot(vLamp,vLamp),old=1.-sat(vE.w*2.-1.); // lamps in a row under the ceiling: bright beside them, dim towards the floor, and whoever sits with his back to them is only a shape
  if(q>0.)glow=.10+.10*old+.05*up+(.32+.10*old)*sat(dot(s.n,vLamp)/sqrt(q)*.85+.15)/(.30+q*1.6)*(1.+.30*old*cos(vL.x*4.18879)*smoothstep(1.2,.1,q));
  s.emit+=s.alb*cabin()*room*glow*uEmit;}
 if(wet>0.&&m!=K_GLASS&&room<.5){float r=wet*sat(up*.7+.5);s.alb*=mix(1.,.72,r*(m>K_COAT&&m!=K_HULL?1.:.3));s.rough=mix(s.rough,.05,r*.8);float d=step(.62,hash12(floor(vL.xz*70.)+floor(vL.y*70.)))*uRain.x;s.n=normalize(s.n+(vec3(hash22(floor(vL.xz*70.)),.5).xzy-.5)*d*.35*sat(up));}
}`
const GLASS_VERT=`in vec4 aTint,aPart,iA,iB,iC,iD,iE;out vec3 vP,vN;out float vZ;flat out vec4 vG;void main(){vec4 w=modelMatrix*(instanceMatrix*vec4(position,1.));vP=w.xyz;vN=mat3(modelMatrix)*(mat3(instanceMatrix)*normal);vG=vec4(aTint.rgb*aTint.rgb,iE.z);vec4 v=viewMatrix*w;vZ=-v.z;gl_Position=projectionMatrix*v;}`
// Glass over the solid picture: what it reflects is added, what it swallows is taken away.
const GLASS_FRAG=`in vec3 vP,vN;in float vZ;flat in vec4 vG;
void main(){
 float a=ahead(vZ,.02);if(a<=0.||vZ<.05)discard;vec3 V=normalize(cameraPosition-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;
 vec2 q=vP.xz*1.7+vP.y;N=normalize(N+(vec3(vnoise(q),vnoise(q+9.),vnoise(q+31.))-.5)*.012);float nv=sat(dot(N,V)),F=.05+.95*pow(1.-nv,5.);vec3 R=reflect(-V,N),c=envSpec(vP,R,.04)*F;
 float g=pow(sat(dot(R,uSunDir)),2400.);if(g>.001)c+=uSunCol*g*26.*F*sunShadow1(vP);
 vec3 film=irradiance(N)*vec3(.022,.021,.019)*(.4+.9*vnoise(vP.xz*3.+vP.y*5.));float dark=clamp((1.-lum(vG.rgb))*1.0,.04,.8),al=F+(1.-F)*dark;
 oColor=vec4((c+film)*hazeLeft(vP)*a,al*a);
}`
// Light thrown on the road and the soft shade under a body, worked out on whatever surface the picture already shows there.
const POOL_VERT=`in vec4 iC,iD,iE,iSize;out vec3 vP;out float vZ;flat out mat4 vInv;flat out vec4 vD,vC,vE,vS;void main(){
 float on=iD.z;vec3 lo=vec3(-iSize.x-.5-2.2*iD.z,-1.2,-iSize.y-.55-1.2*iE.z),hi=vec3(iSize.x+.5+15.*on,1.7,iSize.y+.55+1.2*iE.z);if(on>0.){lo.z-=2.2;hi.z+=2.2;}
 vec4 w=instanceMatrix*vec4(mix(lo,hi,position*.5+.5),1.);vP=w.xyz;mat3 r=mat3(instanceMatrix);mat3 b=transpose(r);vInv=mat4(vec4(b[0],0.),vec4(b[1],0.),vec4(b[2],0.),vec4(-b*instanceMatrix[3].xyz,1.));
 vD=iD;vC=iC;vE=iE;vS=iSize;vec4 v=viewMatrix*w;vZ=-v.z;gl_Position=projectionMatrix*v;}`
const POOL_FRAG=LAMPS+`in vec3 vP;in float vZ;flat in mat4 vInv;flat in vec4 vD,vC,vE,vS;uniform vec3 uEmit;
#define AT(i,j) ((D+Dx*float(i)+Dy*float(j))*linDepth(texelFetch(tDepth,ivec2(gl_FragCoord.xy)+ivec2(i,j),0).r,uClip))
void main(){
 float z=texelFetch(tDepth,ivec2(gl_FragCoord.xy),0).r,d=linDepth(z,uClip);vec3 D=(vP-cameraPosition)/max(vZ,.01),Dx=dFdx(D),Dy=dFdy(D),W=cameraPosition+D*d;if(z>=1.)discard;vec3 q=(vInv*vec4(W,1.)).xyz;if(q.y>1.7||q.y<-1.2)discard;
 vec2 e=abs(q.xz)-vS.xy;float out2=length(max(e,0.)),in2=min(max(e.x,e.y),0.);
 // sky light is cut off under and beside the body
 float g=1.-smoothstep(.02,.42,q.y),sh=g*(.74*smoothstep(.55,-.35,out2+in2*.8));sh*=vS.z;vec3 c=vec3(0.);
 float on=vD.z;
 if(on>0.){ // dipped beams stay on the road: whatever stands upright or higher than a bumper, the side of the next car first of all, keeps its own colour.
  // Which way a surface faces is read from the nearer one of its two neighbours in the picture, along and across, so that nothing lights up along an edge.
  vec3 a=AT(1,0)-D*d,a2=D*d-AT(-1,0),h=AT(0,1)-D*d,h2=D*d-AT(0,-1),n=cross(dot(a,a)<dot(a2,a2)?a:a2,dot(h,h)<dot(h2,h2)?h:h2);
  float lie=(1.-smoothstep(.16,.52,q.y))*smoothstep(.6,.9,n.y/max(length(n),1e-7)),f=q.x-vS.x+.2,b=-q.x-vS.x;if(f>0.){vec3 col=beamTint(min(vE.w,vS.w+.4))*beamPower(vE.w);for(int i=0;i<2;i++){float y=(q.z-(i==0?1.:-1.)*vS.y*.66)/(.34+f*.19);c+=col*exp(-y*y*1.5)*smoothstep(.1,2.,f)*(1.-smoothstep(7.,14.8,f))*2.3/(1.+f*f*.07);}c*=vS.w*lie*(.66+.68*vnoise(W.xz*37.));}
  if(b>0.){vec2 u=vec2(abs(q.z)-vS.y*.6,b*1.2);c+=vec3(1.,.05,.03)*exp(-dot(u,u)*1.3)*(.16+1.3*vC.z)*lie;}
 }
 if(vE.z>0.&&vS.y>.9)c+=vec3(1.,.78,.5)*vE.z*.42*exp(-max(out2-.1,0.)*1.15)*step(0.,out2-.01)*(1.-smoothstep(.2,1.6,q.y));
 float hz=hazeLeft(W);oColor=vec4(c*.075*hz*uEmit.x,sh);if(sh<.004&&lum(c)<.002)discard;
}`
// ---- The fleet: every model in four levels of detail, one instanced mesh each, plus see-through glass for the nearest ones.
// The last level is made by the machine from the third and throws no shadow; it serves the far end of the street.
const VEC=['iA','iB','iC','iD','iE','iM'] // the last: by how much it has moved and turned since the last picture
class Kind{
 constructor(engine,look,name,def,cap){
  const [make,L,W,H,wb,near,mid]=def;Object.assign(this,{engine,name,L,W,H,wb,near,mid,far:mid*3.2,cap,n:[0,0,0,0],mesh:[],buf:[],tri:[],ball:[],box:[],clear:null})
  let low;const g=[0,1,2].map(q=>{const m=low=new Model(q);make(m);return {solid:m.geometry(),glass:m.clear.n?m.geometry(m.clear):null}});g.push({solid:low.coarse(H<2.1&&L<4?.3:L>9?.75:L>5?.6:.5),glass:null})
  g.forEach((x,q)=>{
   const buf={};for(const k of VEC){const a=buf[k]=new T.InstancedBufferAttribute(new Float32Array(cap*4),4);a.setUsage(T.DynamicDrawUsage);for(const e of [x.solid,x.glass])e?.setAttribute(k,a)}
   const mesh=new T.InstancedMesh(x.solid,look.solid.main,cap),ball=mesh.boundingSphere=new T.Sphere();mesh.name=name+' '+q;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.count=0;mesh.visible=false;let proxy
   if(q===0){proxy=new T.BufferGeometry();proxy.setIndex(g[1].solid.index);for(const k of ['position','normal','uv','aTint','aPart'])proxy.setAttribute(k,g[1].solid.attributes[k]);for(const k of VEC)proxy.setAttribute(k,buf[k])}
   engine.add(mesh,look.solid,{proxy,cast:q<3});buf.m=mesh.instanceMatrix;this.mesh.push(mesh);this.buf.push(buf);this.ball.push(ball);this.box.push(new Float64Array(6));this.tri.push((x.solid.index.count+(x.glass?x.glass.index.count:0))/3)
   if(x.glass){const c=new T.InstancedMesh(x.glass,look.glass,cap);c.instanceMatrix=mesh.instanceMatrix;c.boundingSphere=ball;c.count=0;c.visible=false;c.name=name+' glass';c.renderOrder=4;engine.fx.add(c);(this.clear||(this.clear=[]))[q]=c}
  })
 }
 reset(){this.n[0]=this.n[1]=this.n[2]=this.n[3]=0;for(const b of this.box){b[0]=b[1]=b[2]=1e9;b[3]=b[4]=b[5]=-1e9}}
 // One vehicle: v holds its looks, s its motion and pose.
 put(q,v,s){
  const i=this.n[q];if(i>=this.cap)return;this.n[q]++;const b=this.buf[q],m=b.m.array,o=i*16,k=i*4,cy=cos(s.yaw),sy=sin(s.yaw),cp=cos(s.pitch),sp=sin(s.pitch),e=this.box[q],X=s.x,Y=s.z,Z=-s.y
  m[o]=cy*cp;m[o+1]=sp;m[o+2]=-sy*cp;m[o+3]=0;m[o+4]=-cy*sp;m[o+5]=cp;m[o+6]=sy*sp;m[o+7]=0;m[o+8]=sy;m[o+9]=0;m[o+10]=cy;m[o+11]=0;m[o+12]=X;m[o+13]=Y;m[o+14]=Z;m[o+15]=1
  let a=b.iA.array;a[k]=v.a[0];a[k+1]=v.a[1];a[k+2]=v.a[2];a[k+3]=v.flake;a=b.iB.array;a[k]=v.b[0];a[k+1]=v.b[1];a[k+2]=v.b[2];a[k+3]=v.seed
  a=b.iC.array;a[k]=s.run;a[k+1]=s.steer;a[k+2]=s.brake;a[k+3]=s.turn;a=b.iD.array;a[k]=v.plate;a[k+1]=v.number;a[k+2]=s.lamps;a[k+3]=v.opt;a=b.iE.array;a[k]=v.livery;a[k+1]=v.load;a[k+2]=s.cabin;a[k+3]=v.age
  // where it stood in the last picture, if it was there
  const w=v.at||(v.at=[-9,0,0,0,0,0,0,0,0]),f=this.engine.post.frame;if(w[0]!==f){if(w[0]===f-1)for(let j=1;j<5;j++)w[j+4]=w[j];else{w[5]=X;w[6]=Y;w[7]=Z;w[8]=s.yaw}w[0]=f}
  w[1]=X;w[2]=Y;w[3]=Z;w[4]=s.yaw;let dx=X-w[5],dy=Y-w[6],dz=Z-w[7],da=s.yaw-w[8];if(da>PI)da-=TAU;if(da<-PI)da+=TAU;if(dx*dx+dy*dy+dz*dz>25||abs(da)>.6)dx=dy=dz=da=0;a=b.iM.array;a[k]=dx;a[k+1]=dy;a[k+2]=dz;a[k+3]=da
  e[0]=min(e[0],X);e[1]=min(e[1],Y);e[2]=min(e[2],Z);e[3]=max(e[3],X);e[4]=max(e[4],Y);e[5]=max(e[5],Z)
 }
 // The sphere round all vehicles of a mesh lets shadow passes and the picture skip what they cannot show.
 flush(){for(let q=0;q<4;q++){const n=this.n[q],m=this.mesh[q],c=this.clear&&this.clear[q];m.count=n;m.visible=n>0;if(c){c.count=n;c.visible=n>0}if(n){const b=this.buf[q],e=this.box[q];b.m.needsUpdate=true;for(const k of VEC)b[k].needsUpdate=true
  this.ball[q].center.set((e[0]+e[3])/2,(e[1]+e[4])/2+this.H/2,(e[2]+e[5])/2);this.ball[q].radius=sqrt((e[3]-e[0])**2+(e[4]-e[1])**2+(e[5]-e[2])**2)/2+sqrt(this.L*this.L+this.H*this.H)*.56+.4}}}
}
// Warm shade under each body and the light its lamps throw, one draw for the whole street.
class Pools{
 constructor(engine,cap){
  const g=new T.BoxGeometry(2,2,2);this.cap=cap;this.b={};for(const k of ['iC','iD','iE','iSize']){const a=this.b[k]=new T.InstancedBufferAttribute(new Float32Array(cap*4),4);a.setUsage(T.DynamicDrawUsage);g.setAttribute(k,a)}
  this.mesh=new T.InstancedMesh(g,fxMaterial(engine,{name:'vehicle pools',vertexShader:POOL_VERT,fragmentShader:POOL_FRAG,side:T.BackSide}),cap);this.mesh.frustumCulled=false;this.mesh.renderOrder=-5;this.mesh.count=0;engine.fx.add(this.mesh);this.n=0
 }
 put(kind,q){ // copy the last instance written for a kind
  const i=this.n;if(i>=this.cap)return;this.n++;const j=kind.n[q]-1,f=kind.buf[q],m=this.mesh.instanceMatrix.array;for(let k=0;k<16;k++)m[i*16+k]=f.m.array[j*16+k]
  for(const k of ['iC','iD','iE'])for(let e=0;e<4;e++)this.b[k].array[i*4+e]=f[k].array[j*4+e];const a=this.b.iSize.array;a[i*4]=kind.L/2;a[i*4+1]=kind.W/2;a[i*4+2]=kind.shade??1;a[i*4+3]=kind.beam??1
 }
 flush(){this.mesh.count=this.n;this.mesh.visible=this.n>0;if(this.n){this.mesh.instanceMatrix.needsUpdate=true;for(const k in this.b)this.b[k].needsUpdate=true}this.n=0}
}
const lin=c=>tone(c).map(v=>(v/255)**2)
// ---- Roads: every lane becomes a smooth line sampled each half metre, with ground level and a safe speed at every point.
const STEP=.5
class Path{
 constructor(pts,height,speed=8){
  // centripetal curve through the points, then equal steps, then a light smoothing of kinks
  const raw=[],n=pts.length,P=i=>i<0?[pts[0][0]*2-pts[1][0],pts[0][1]*2-pts[1][1]]:i>=n?[pts[n-1][0]*2-pts[n-2][0],pts[n-1][1]*2-pts[n-2][1]]:pts[i],gap=(a,b)=>max(.05,Math.hypot(b[0]-a[0],b[1]-a[1])**.5)
  for(let i=0;i<n-1;i++){const a=P(i-1),b=P(i),c=P(i+1),d=P(i+2),t1=gap(a,b),t2=t1+gap(b,c),t3=t2+gap(c,d),k=max(2,Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/.6)),mx=(p,q,s,e,t)=>[p[0]+(q[0]-p[0])*(t-s)/(e-s),p[1]+(q[1]-p[1])*(t-s)/(e-s)]
   for(let j=0;j<k;j++){const t=mix(t1,t2,j/k),A1=mx(a,b,0,t1,t),A2=mx(b,c,t1,t2,t),A3=mx(c,d,t2,t3,t),B1=mx(A1,A2,0,t2,t),B2=mx(A2,A3,t1,t3,t);raw.push(mx(B1,B2,t1,t2,t))}}
  raw.push(pts[n-1]);let L=0;const acc=[0];for(let i=1;i<raw.length;i++)acc.push(L+=Math.hypot(raw[i][0]-raw[i-1][0],raw[i][1]-raw[i-1][1]))
  const c=this.n=floor(L/STEP)+1,X=new Float32Array(c),Y=new Float32Array(c);for(let i=0,k=0;i<c;i++){const s=i*STEP;while(k<raw.length-2&&acc[k+1]<s)k++;const t=(s-acc[k])/(acc[k+1]-acc[k]||1);X[i]=mix(raw[k][0],raw[k+1][0],t);Y[i]=mix(raw[k][1],raw[k+1][1],t)}
  for(let r=0;r<6;r++)for(const A of [X,Y]){let q=A[0];for(let i=1;i<c-1;i++){const o=A[i];A[i]=(q+2*o+A[i+1])/4;q=o}}
  this.X=X;this.Y=Y;this.len=(c-1)*STEP;// levels are asked for every 3 m and joined by straight lines
  const Z=this.Z=new Float32Array(c),g=6;for(let i=0;i<c+g-1;i+=g){const e=min(i,c-1);Z[e]=height(X[e],Y[e]);const b=max(0,i-g);for(let k=b+1;k<e;k++)Z[k]=mix(Z[b],Z[e],(k-b)/(e-b))}for(let r=0;r<3;r++){let q=Z[0];for(let i=1;i<c-1;i++){const o=Z[i];Z[i]=(q+2*o+Z[i+1])/4;q=o}}
  // slower in bends, braking in good time
  const V=this.V=new Float32Array(c).fill(speed),w=8;for(let i=w;i<c-w;i++){const a=Math.atan2(Y[i]-Y[i-w],X[i]-X[i-w]),b=Math.atan2(Y[i+w]-Y[i],X[i+w]-X[i]);let d=abs(b-a);if(d>PI)d=TAU-d;if(d>.002)V[i]=min(speed,max(2.6,sqrt(2*w*STEP/d)))}
  for(let i=c-2;i>=0;i--)V[i]=min(V[i],sqrt(V[i+1]**2+1.1*2*STEP));for(let i=1;i<c;i++)V[i]=min(V[i],sqrt(V[i-1]**2+1.2*2*STEP))
 }
 get(A,s){const u=s/STEP,i=u<=0?0:u>=this.n-1?this.n-2:u|0;return A[i]+(A[i+1]-A[i])*(u-i)}
 near(x,y,a=0,b=this.n-1){const {X,Y}=this;let k=a,d=1e9;for(let i=a;i<=b;i+=4){const u=X[i]-x,v=Y[i]-y,e=u*u+v*v;if(e<d){d=e;k=i}}for(let i=max(0,k-4),z=min(this.n-1,k+4);i<=z;i++){const u=X[i]-x,v=Y[i]-y,e=u*u+v*v;if(e<d){d=e;k=i}}return [k*STEP,sqrt(d)]}
}
// Lengths, widths and axle distances used by traffic; near and mid are the distances of the first two levels of detail.
const size=k=>{const c=CARS[k];return [c.L[1]-c.L[0]+.12,c.W*2,1.5,c.wb,12,40]},FLEET={
 ...Object.fromEntries(Object.keys(CARS).map(k=>[k,[m=>car(m,CARS[k]),...size(k)]])),
 tourer20:[OLD.tourer20,3.6,1.72,2.05,2.52,14,40],saloon20:[OLD.saloon20,3.55,1.72,2.05,2.52,14,40],saloon30:[OLD.saloon30,4.1,1.74,1.71,2.61,13,40],
 rickshaw:[OLD.rickshaw,2.85,.98,2,.9,13,36],chair:[OLD.chair,3.95,.85,1.9,2.6,13,36],handcart:[OLD.handcart,3.15,1.12,1.8,1.3,12,34],moto:[OLD.moto,2.05,.75,1.7,1.3,11,34],
 van:[COACH.van,4.75,1.72,1.98,2.57,13,42],goods:[COACH.goods,4.75,1.72,1.98,2.57,12,42],ambulance:[COACH.ambulance,5.85,2,2.7,3.6,14,46],ambulance50:[COACH.ambulance50,5.2,1.9,2.3,2.8,14,44],
 minibus75:[COACH.minibus75,5.9,1.95,2.35,3.1,14,46],minibus00:[COACH.minibus00,7.1,2.06,2.55,3.93,15,48],bus50:[COACH.bus50,8.65,2.32,3,6.15,18,58],dd70:[COACH.dd70,9.7,2.42,4.35,4.95,18,62],dd00:[COACH.dd00,11.5,2.52,4.42,5.8,19,66],
 lorry50:[COACH.lorry50,6.4,2.06,2.3,3.57,14,46],lorry00:[COACH.lorry00,6.95,2.24,3.25,4.2,15,50],mixer:[COACH.mixer,9.3,2.52,3.75,5.1,16,54],
 tram22:[TRAM.tram22,9.0,2.0,4.8,1.98,26,85],tram25:[TRAM.tram25,9.0,2.0,4.8,2.59,26,85],tram50:[TRAM.tram50,9.0,2.02,4.5,2.59,26,85],tram87:[TRAM.tram87,9.0,2.0,4.75,2.59,26,85],tram11:[TRAM.tram11,9.0,2.0,4.5,2.59,26,85]
}
const LOOP=288 // four signal cycles
// The years seen from the road: until which phase, vehicles per lane and signal cycle at full share, and the mix.
const ERAS=[
 {to:.5,flow:.32,slow:1,mix:{tourer20:.62,saloon20:.38}},
 {to:1.5,flow:.55,slow:.8,mix:{tourer20:.36,saloon20:.64}},
 {to:2.03,flow:.9,slow:.6,mix:{saloon30:.52,saloon20:.3,tourer20:.1,lorry50:.08}},
 {to:2.4,flow:1.0,slow:.5,mix:{saloon30:.62,saloon20:.1,bus50:.16,lorry50:.12}},
 // the same traffic before and after the road was widened in front of the hospital
 ...[WIDENED,3.09].map(to=>({to,flow:2.3,slow:.12,mix:{sedan50:.27,big50:.15,fast50:.14,saloon30:.12,cab50:.10,bus50:.09,lorry50:.10,moto:.05}})),
 {to:3.255,flow:3.3,mix:{sedan70:.38,sedan50:.14,big50:.09,fast50:.04,cab70:.10,minibus75:.08,dd70:.05,lorry50:.06,goods:.03,moto:.04}},
 {to:3.35,flow:4.2,mix:{sedan70:.42,taxi70:.24,minibus75:.12,dd70:.06,lorry50:.03,lorry00:.05,goods:.06,moto:.03}},
 {to:3.92,flow:4.5,mix:{taxi:.30,sedan90:.25,sedan70:.12,minibus75:.09,dd70:.06,goods:.06,lorry00:.05,moto:.04,van:.02,mixer:.03}},
 {to:5.3,flow:4.6,mix:{taxi:.31,sedan90:.32,minibus00:.08,dd00:.07,van:.04,goods:.06,lorry00:.05,mpv:.03,moto:.03,mixer:.01}},
 {to:7.3,flow:4.7,mix:{taxi:.30,sedan10:.25,sedan90:.09,suv:.06,mpv:.08,minibus00:.07,dd00:.06,goods:.05,van:.03,lorry00:.02,moto:.02,mixer:.03}},
 {to:99,flow:4.7,mix:{taxi:.13,taxi20:.14,sedan10:.21,ev:.13,suv:.09,mpv:.12,minibus00:.06,dd00:.06,goods:.05,van:.02,lorry00:.03,moto:.03}}
]
const PAINT={
 20:['#1b1c1d','#1c2a22','#331713','#1d2530','#4a463c','#22262b'],30:['#17181a','#23292c','#3a2320','#1f2d28','#4a5055','#2a3440'],50:['#141517','#85898a','#b9b5a6','#66756c','#7b868b','#cfc7b2','#23282f','#40211f','#2c3a34','#9f9b90','#17181a'],
 70:['#dcd8c8','#c3b591','#a98544','#94452c','#8a9ba4','#5b4434','#4f6656','#a9adad','#e4e1d6','#3a4c62'],90:['#dcddda','#b4b8ba','#6d7275','#4a1620','#1b2c46','#17181a','#1f3b30','#b8a98a','#8d9aa3'],
 10:['#e4e5e2','#e4e5e2','#131416','#131416','#b3b7b9','#5d6266','#1c2c46','#7a1716','#2f4a6e','#8b8f92']
}
// Turns a word of the mix into a model and its looks. r gives random numbers, k counts the vehicles.
function dress(word,r,k,p){
 const v={a:null,b:null,flake:0,seed:r(),plate:0,number:0,opt:128,livery:0,load:.3+.7*r(),age:.8},old=p<3.39,pick2=l=>l[floor(r()*l.length)];let kind=word,ink='#ffffff',two='#d8d4c8'
 v.plate=p<2.4?132+k*5%16:old?(p<3.25?148+k*3%16:100+k*7%32):k*7%32
 if(word==='tourer20'||word==='saloon20'){ink=pick2(PAINT[20]);two='#131415';v.age=.45;v.opt|=r()<.6?2:4}
 else if(word==='saloon30'){ink=pick2(PAINT[30]);two=r()<.7?'#131415':ink;v.age=.6}
 else if(/50$/.test(word)&&word in CARS){r();ink=PAINT[50][k*4%11];v.age=.75;if(word==='sedan50'&&r()<.28)v.opt|=256}
 else if(word==='cab50'){kind=r()<.5?'sedan50':'big50';ink=pick2(['#5e2320','#2a3442','#cdbf9a','#34473e']);v.age=.7}
 else if(word==='sedan70'||word==='cab70'){kind='sedan70';r();ink=PAINT[70][k*3%10];two=word==='cab70'?pick2(['#e6e2d4','#c9c5b4']):ink;v.opt|=word==='cab70'?1:0;v.age=.72}
 else if(word==='taxi70'||word==='taxi'||word==='taxi20'){kind=word==='taxi70'?'sedan70':word==='taxi'?'crown':word;ink=word==='taxi20'?'#b01a1c':'#b3191c';two='#b7bbbe';v.opt|=1;v.load=.2+.8*r();v.age=.85}
 else if(word==='sedan90'){r();ink=PAINT[90][k*4%9];v.flake=/dcddda|17181a/.test(ink)?0:.65;v.age=.85}
 else if(/^(sedan10|suv|mpv|ev)$/.test(word)){r();ink=PAINT[10][k*7%10];if(word==='mpv')ink=pick2(['#131416','#e4e5e2','#131416','#b3b7b9']);v.flake=/e4e5e2|131416/.test(ink)?0:.7;v.age=1}
 else if(word==='moto'){ink=pick2(['#17181a','#7a1716','#2f4a6e','#9db4bd']);v.opt|=p>3.25?2:0}
 else if(word==='van'){ink='#e3e3de';v.opt|=k%3===0?4:0;v.age=.9}
 else if(word==='goods'){ink=pick2(['#e3e3de','#e3e3de','#b7bbbd','#2f4f78']);v.age=.85}
 else if(word==='ambulance'){ink='#e9e8e2';v.age=.95}else if(word==='ambulance50'){ink='#e6e0cf'}
 else if(word==='minibus75'){ink='#e0d4b2';two='#7d1d19';v.age=.75}else if(word==='minibus00'){const green=r()<.65;ink='#e6dcc0';two=green?'#1f6b45':'#a61f1c';v.opt|=8;v.age=.85}
 else if(word==='bus50'){ink='#8e1b17';two='#dccfa6';v.number=1120+1000*floor(r()*5);v.age=.7}
 else if(word==='dd70'){const blue=p>3.2;ink=blue?'#27466f':'#8e1b17';two='#e3dcc3';v.number=1000*pick2([0,1,3,2])+120;v.age=.75}
 else if(word==='dd00'){const white=p>=4.71&&r()<.6;ink=white?'#e6e5df':'#dfae12';v.livery=white?12:11;v.number=1000*pick2([0,1,3,2,4])+120;v.age=.92}
 else if(word==='lorry50'){ink=pick2(['#3c5a49','#5a2b22','#3d5266','#6f6a55']);two='#6b5a42';v.opt|=r()<.5?16:32;v.age=.55}
 else if(word==='lorry00'){ink=pick2(['#1d4f8c','#e3e3de','#2f6b4a','#c9a227']);two=pick2(['#c4c8c9','#e3e3de','#8e979c']);v.opt|=r()<.6?16:32;if(v.opt&32)two='#5b6a72';v.age=.75}
 else if(word==='mixer'){ink=pick2(['#c9531c','#1d6b4a','#c9a227']);two='#e4e3dd';v.age=.7}
 v.a=lin(ink);v.b=lin(/^taxi|^cab70|sedan70|crown/.test(word)||two!=='#d8d4c8'?two:ink);if(kind==='sedan70'&&word==='sedan70')v.b=v.a;return {kind,v}
}
// ---- Trams. One timetable for every car: arrive at the stop, stand twelve seconds, leave. Departures are 72 s apart: the car pulls out when
// people have crossed (second 66.5 of the signal cycle) and is clear of the junction before the south road gets its green.
const TRAMV=6.6,HEADWAY=CYCLE,DWELL=12,STARTS=66.5,PULL=.8,BRAKE=.85
const gone=t=>{const u=TRAMV/PULL;return t<u?.5*PULL*t*t:TRAMV*(t-u/2)},goneIn=d=>{const u=TRAMV/PULL,e=TRAMV*u/2;return d<e?sqrt(2*d/PULL):u/2+d/TRAMV},left=t=>{const u=TRAMV/BRAKE;return t<u?.5*BRAKE*t*t:TRAMV*(t-u/2)},leftIn=d=>{const u=TRAMV/BRAKE,e=TRAMV*u/2;return d<e?sqrt(2*d/BRAKE):u/2+d/TRAMV}
// Distance along the track of a car that leaves the stop at time 0.
const tramAt=(t,stop)=>t>0?stop+gone(t):t>-DWELL?stop:stop-left(-DWELL-t)
const tramV=t=>t>0?min(TRAMV,PULL*t):t>-DWELL?0:min(TRAMV,BRAKE*(-DWELL-t))
// ---- Car following. The whole street is worked out once per period: each vehicle keeps its distance to whatever is ahead of it on its own
// lane or on a lane that joins, stops at red, and lets the trams go first. The result is a list of journeys that repeats every 288 s.
// It takes a tenth of a second, so it pauses every now and then for whoever has less time than that.
function* traffic(era,p,lanes,track,seed){
 const DT=.5,list=[],modern=lanes[0]?.modern,stop=track.stops[modern?1:0],n=lanes.length,WARM=LOOP*Math.ceil(max(200,...lanes.map(l=>l.path.len/7.2+40))/LOOP),END=WARM+LOOP+WARM
 // arrivals, the same in every loop
 let count=0;const words=Object.entries(era.mix),sum=words.reduce((a,b)=>a+b[1],0),bag=words.map(w=>({w:w[0],k:w[1]/sum,c:0})),plan=lanes.map((l,li)=>{const r=rng(seed+li*97+3),m=max(era.flow<.5?1:1,Math.round(LOOP/CYCLE*era.flow*l.share)),o=[]
  for(let i=0;i<m;i++){let best=bag[0];for(const b of bag){b.c+=b.k;if(b.c>best.c)best=b}best.c-=1;const d=dress(best.w,r,count++,p),f=FLEET[d.kind];o.push({word:best.w,t:(i+.15+.7*r())*LOOP/m,kind:d.kind,look:d.v,L:f[1],W:f[2],heavy:f[1]>6.2,drive:.92+.14*r(),rank:0})}
  // never the same car in the same paint as one of the two before it in the lane, the first of the next loop included; only the paint is chosen again, so all keep their times
  const twin=(a,b)=>a&&b&&a!==b&&a.kind===b.kind&&a.look.a.join()===b.look.a.join()&&a.look.b.join()===b.look.b.join(),near=i=>[1,2,-1,-2].some(k=>twin(o[i],o[(i+k+m*2)%m]));for(let i=0;i<m;i++)if(near(i)){const again=rng(seed+li*131+i*17+7),was=o[i].look;for(let k=0;k<12&&near(i);k++){const d=dress(o[i].word,again,i,p);if(d.kind===o[i].kind)o[i].look={...d.v,plate:was.plate,number:was.number}}}
  o.forEach((q,i)=>q.rank=((i*0.61803+li*.31)%1));return o})
 const act=lanes.map(()=>[]),next=lanes.map(()=>0)
 const idm=(v,v0,A,gap,vl,s0)=>{const u=v/v0,f=1-u*u*u*u;if(gap>200)return A*f;const st=s0+max(0,v*1.25+v*(v-vl)/(2*sqrt(A*1.7))),q=st/max(gap,.35);return A*(f-q*q)}
 const eta=(d,v,v0,A)=>{if(d<=0)return 0;const u=(v0-v)/A,e=(v+v0)/2*u;return d<e?(sqrt(v*v+2*A*d)-v)/A:u+(d-e)/v0}
 const steps=Math.round(END/DT),shut=lanes.map(()=>false);for(let k=0;k<steps;k++){
  if(k%32===31)yield;const now=k*DT;for(let a=0;a<n;a++)shut[a]=lanes[a].stop!==undefined&&signal(lanes[a].signal,now)!==2
  for(let a=0;a<n;a++){const q=plan[a],l=act[a];while(q.length){const e=q[next[a]%q.length],t=floor(next[a]/q.length)*LOOP+e.t;if(t>now)break;const last=l[l.length-1];let free=!last||last.s-last.L/2>=e.L+6;for(const j of lanes[a].with)if(j.a0===0)for(const o of act[j.lane])if(o.s-o.L/2<e.L+6){free=false;break}if(!free)break;const v=l.length&&last.s<60?min(last.v,lanes[a].path.V[0]):lanes[a].path.V[0];const c={...e,s:0,v,a:0,lane:a,t0:now,rec:now>=WARM&&now<WARM+LOOP?[]:null};c.s=0;l.push(c);if(c.rec)list.push(c);next[a]++}}
  for(let a=0;a<n;a++){const L=lanes[a],path=L.path,l=act[a]
   for(let i=0;i<l.length;i++){
    const c=l[i],A=c.heavy?1.0:1.7,s=c.s,v=c.v,v0=max(.5,path.V[min(path.n-1,(s/STEP)|0)]*c.drive*(c.heavy?.9:1));let acc=A*(1-(v/v0)**4),lead=i?l[i-1]:null;c.why=''
    if(lead)acc=min(acc,idm(v,v0,A,lead.s-lead.L/2-s-c.L/2,lead.v,2.1))
    if(s>L.busy[0]&&s<L.busy[1]){
     // vehicles on lanes that run together with this one
     for(const j of L.with){if(s<j.a0||s>j.a1)continue;const m=act[j.lane],hold=lanes[j.lane].stop,red=shut[j.lane];let b=null,bs=1e9;for(let k=m.length-1;k>=0;k--){const o=m[k],e=o.s+j.d;if(e<s||e===s&&j.lane>a||o.s<j.b0||red&&j.a0>0&&o.s+o.L/2<hold+.6)continue;if(e-s<=90&&o.s-o.L/2<=j.b1){b=o;bs=e}break}if(b)acc=min(acc,idm(v,v0,A,bs-b.L/2-s-c.L/2,b.v,2.4))}
     // signals
     if(L.stop!==undefined){const d=L.stop-s-c.L/2;if(d>-.8&&d<90){const g=signal(L.signal,now);if(g!==2&&!(g===3&&v*v/5.4>d))acc=min(acc,idm(v,v0,A,max(.05,d+.35),0,.45))}}
     // nobody drives into the junction while someone from another road is still in it
     for(const j of L.over){const d=j.a0-s-c.L/2;if(d<-.5||d>60)continue;const hold=lanes[j.lane].stop,red=shut[j.lane];let busy=false;for(const o of act[j.lane])if(o.s+o.L/2>j.b0-5&&o.s-o.L/2<j.b1&&!(red&&o.s+o.L/2<hold+.6)){busy=true;break}if(busy)acc=min(acc,idm(v,v0,A,max(.05,L.stop!==undefined&&L.stop>s+c.L/2-.5?L.stop-s-c.L/2:d),0,.8))}
     // trams
     for(const z of L.tram){
      const d=z.a0-s-c.L/2;if(s-c.L/2>z.a1)continue
      if(d>-.5&&d<80){
       // seconds until the next car reaches the crossing, and until it has left it
       let wait=false;const t1=eta(d+(z.long?16:z.a1-z.a0)+c.L+1,v,v0*.95,A*.8),t0=eta(max(0,d),v,v0,A);for(let h=-2;h<4;h++){const base=(floor(now/HEADWAY)+h)*HEADWAY+STARTS-now,in0=base+z.t0,in1=base+z.t1;if(in1<0)continue;if(t1<in0-1.2||t0>in1+.4)continue;wait=true;break}
       if(!wait&&z.room){const f=i?l[i-1]:null;if(f&&f.v<3&&f.s-f.L/2<z.a1+c.L+2.5&&f.s>z.a0-4)wait=true}
       if(wait)acc=min(acc,idm(v,v0,A,max(.05,d),0,.8))
      }
      if(z.long)for(let h=-1;h<2;h++){const t=now-STARTS-(floor(now/HEADWAY)+h)*HEADWAY,ts=tramAt(t,stop);if(ts<z.b0-5||ts>z.b1+5)continue;const e=ts-z.b0+z.a0;if(e>s)acc=min(acc,idm(v,v0,A,e-4.6-s-c.L/2,tramV(t),2.6))}
     }
    }
    c.a=clamp(acc,-5.5,A)
   }}
  for(let a=0;a<n;a++){const l=act[a],len=lanes[a].path.len;for(const c of l){if(c.rec)c.rec.push(c.s,c.v);const v=max(0,c.v+c.a*DT);c.s+=(c.v+v)/2*DT;c.v=v}while(l.length&&l[0].s>len){const c=l.shift();if(c.rec)c.rec.push(c.s,c.v)}}
 }
 return {modern,stop,cars:list.map(c=>({kind:c.kind,v:c.look,L:c.L,W:c.W,lane:c.lane,rank:c.rank,t0:c.t0%LOOP,D:(c.rec.length/2-1)*DT,S:Float32Array.from(c.rec)}))}
}
// Lines up the lanes: extends them round the racecourse, finds where they run together and where they meet the track.
function network(city,road){
 const pairs=l=>{const o=[];for(let i=0;i<l.length;i+=2)o.push([l[i],l[i+1]]);return o},dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),lines=(city.tram||[]).map(pairs),first=TRACK[0],last=TRACK.at(-1)
 let pre=[],post=[];const ahead=(p,o,q)=>((p[0]-o[0])*(q[0]-o[0])+(p[1]-o[1])*(q[1]-o[1]))/dist(o,q);for(const l of lines){let k=0,j=0;l.forEach((p,i)=>{if(dist(p,first)<dist(l[k],first))k=i;if(dist(p,last)<dist(l[j],last))j=i});if(dist(l[k],first)<20&&k>pre.length)pre=l.slice(0,k+1).filter((p,i)=>i<k-8||ahead(p,first,TRACK[1])<-9);if(dist(l[j],last)<20&&l.length-j>post.length)post=l.slice(j).filter((p,i)=>i>8||ahead(p,TRACK.at(-2),last)>dist(TRACK.at(-2),last)+7)}
 const cut=pre.findIndex(p=>dist(p,[600,-598])<22);if(cut>0)pre=pre.slice(cut);const roads=(city.roads||[]).filter(r=>r.w===7.2).map(r=>pairs(r.pts)),EA=[580,-108],WE=[574,-126],on=roads.find(r=>dist(r[0],EA)<8),inn=roads.find(r=>dist(r.at(-1),WE)<8)
 const full=[...pre,...TRACK,...post.slice(0,34)],track=new Path(full,road(6),TRAMV);track.stops=[track.near(-10,-78.8)[0],track.near(5.6,-71.7)[0]];track.mark=track.near(74,-60)[0];track.end=track.len
 // Three sets of lanes: round the old garden wall, along today's kerb with traffic both ways, and the one-way system.
 const sets=[[-1,WIDENED,1.2],[WIDENED,3.35,3],[3.35,9,6]].map(([a,b,year])=>LANES.filter(l=>l.kind==='car'&&l.from<b&&l.to>a).map(l=>{
  let pts=l.pts.map(p=>[...p]);const side=q=>{const [a,b]=TRACK,x=b[0]-a[0],y=b[1]-a[1],k=Math.hypot(x,y);return ((q[0]-a[0])*y-(q[1]-a[1])*x)/k},g=[...pre,...TRACK.slice(0,2)],ext=d=>offset(g,d).slice(0,-2)
  if(dist(pts[0],first)<9)pts=[...ext(side(pts[0])),...pts];if(dist(pts.at(-1),first)<9)pts=[...pts,...ext(side(pts.at(-1))).reverse()];if(on&&dist(pts.at(-1),EA)<4)pts=[...pts,...on.slice(1)];if(inn&&dist(pts[0],WE)<4)pts=[...inn.slice(0,-1),...pts]
  const path=new Path(pts,road(year),l.speed);return {name:l.name,path,modern:l.from>3,share:l.share,signal:l.signal,stop:l.signal===undefined?undefined:path.near(...l.stop)[0],with:[],over:[],tram:[],busy:[1e9,-1e9]}}))
 for(const set of sets)set.forEach((A,ai)=>{const P=A.path,grow=(a,b)=>{A.busy[0]=min(A.busy[0],a);A.busy[1]=max(A.busy[1],b)}
  set.forEach((B,bi)=>{if(ai===bi)return;const Q=B.path,close=(s,w)=>Q.near(P.get(P.X,s),P.get(P.Y,s))[1]<w
   if(dist([P.X[P.n-1],P.Y[P.n-1]],[Q.X[Q.n-1],Q.Y[Q.n-1]])<3){let s=P.len;while(s>4&&close(s-4,2.75))s-=4;const d=P.len-Q.len,b=Q.near(P.get(P.X,s),P.get(P.Y,s))[0];A.with.push({lane:bi,a0:s-48,a1:P.len+9,b0:b-46,b1:Q.len+9,d:s-b});grow(s-48,P.len)}
   const tail=dist([P.X[P.n-1],P.Y[P.n-1]],[Q.X[Q.n-1],Q.Y[Q.n-1]])<3,head=dist([P.X[0],P.Y[0]],[Q.X[0],Q.Y[0]])<3
   if(!tail&&!head&&A.modern){let a=-1,z=0;for(let s=0;s<P.len;s+=1)if(close(s,2.5)){if(a<0)a=s;z=s}if(a>=0){const b0=Q.near(P.get(P.X,a),P.get(P.Y,a))[0],b1=Q.near(P.get(P.X,z),P.get(P.Y,z))[0];A.over.push({lane:bi,a0:a-1.5,a1:z+1.5,b0:min(b0,b1)-1.5,b1:max(b0,b1)+1.5});grow(a-65,z+3)}}
   if(head){let s=0;while(s<P.len-4&&close(s+4,2.75))s+=4;const b=Q.near(P.get(P.X,s),P.get(P.Y,s))[0];A.with.push({lane:bi,a0:0,a1:s+2,b0:0,b1:b+2,d:s-b});grow(0,s)}
  })
  if(A.stop!==undefined)grow(A.stop-95,A.stop+3)
  // stretches closer to the track than a tram allows
  let on2=false,a0=0;const near=s=>track.near(P.get(P.X,s),P.get(P.Y,s));for(let s=0;s<=P.len;s+=1){const c=near(s)[1]<2.6;if(c&&!on2){on2=true;a0=s}if(on2&&(!c||s+1>P.len)){on2=false;const b0=near(a0)[0],b1=near(s)[0],stop=track.stops[A.modern?1:0],long=s-a0>38,T=d=>d>stop?goneIn(d-stop):-DWELL-leftIn(stop-d),z={a0:a0-2.2,a1:s+1.5,b0:min(b0,b1),b1:max(b0,b1),long,room:A.stop!==undefined&&A.stop>s-6&&A.stop<s+30};z.t0=T(z.b0-6.2);z.t1=T((long?z.b0+13:z.b1)+6.2);A.tram.push(z);grow(a0-85,s+6)}}
 })
 return {track,sets}
}
// ---- Everything together
// Cars other parts ask for: one word may stand for many years, the body follows the year.
const ASKED={sedan1920:[['tourer20',-1,.9],['saloon20',.9,9]],sedan1930:[['saloon30',-1,9]],sedan1950:[['sedan50',-1,9]],sedan1970:[['sedan70',-1,3.45],['sedan90',3.45,5.3],['sedan10',5.3,9]],rickshaw:[['rickshaw',-1,9]],taxi:[['cab50',-1,3.09],['cab70',3.09,3.255],['taxi70',3.255,3.45],['taxi',3.45,7.72],['taxi20',7.72,9]],
 ambulance1950:[['ambulance50',-1,9]],ambulance:[['ambulance50',-1,3.4],['ambulance',3.4,9]],van:[['goods',-1,3.3],['van',3.3,9]],minibus:[['minibus75',-1,3.75],['minibus00',3.75,9]],lorry:[['lorry50',-1,3.3],['lorry00',3.3,9]],mixer:[['mixer',-1,9]]}
// Trams by year: which body, which colours. n is the running number of the departure.
function tramOf(n,p,out){
 const h=((n*37+11)%101+101)%101,u=h/101;let kind,a=GREENS[0],b=GREENS[3],livery=0,age=.7,num=100+h,opt=128
 if(p<.56){kind='tram22';a=TRAMP.brown;b=TRAMP.canary;num=10+h%80;age=.55}
 else if(p<2.43||p<2.64&&u<.55){kind='tram25';num=30+h%60;age=.6;if(p<.98){a=TRAMP.brown;b=TRAMP.canary}else{a=TRAMP.green;b=TRAMP.white}}
 else if(p<3.45||p<3.72&&u<.5){kind='tram50';a=p>2.93+u*.3?TRAMP.jade:GREENS[0];num=100+h%63;age=p<2.7?.85:.7}
 else if(p<7.21||u<max(.12,.9-(p-7.21)*1.5)){kind='tram87';livery=u*7.3%6|0;a=livery?GREENS[2]:TRAMP.jade;num=100+h%63;age=.8;opt|=!livery?0:livery===1||livery===4?h&1?16:64:32}
 else{kind='tram11';livery=(h*7)%6;a=livery?GREENS[2]:TRAMP.jade;num=100+h%72;age=.97;opt|=!livery?0:livery===1||livery===4?h&1?16:64:32}
 if(p>=7.643&&!livery){livery=kind==='tram87'?6:7;opt|=32}
 out.kind=kind;const v=out.v;v.a=a;v.b=b;v.livery=livery;v.age=age;v.number=num;v.opt=opt;v.seed=u;v.load=.35+.6*((h*13)%101/101);return out
}
let TRAMP,GREENS
export async function build(ctx){
 const {engine,city,height}=ctx,opts=ctx.opts||{},t0=performance.now(),tex=artwork(engine),detail=ctx.detail||1
 TRAMP={brown:lin('#4a2014'),canary:lin('#d9a92e'),green:lin('#1f4434'),white:lin('#e6e0cc'),jade:lin('#205444')};GREENS=[lin('#203f30'),0,lin('#ffffff'),lin('#e6e0cc')]
 const mover=engine.mover(),look={solid:engine.material({name:'vehicles',uniforms:{tArt:U(tex),uTall:U(800)},attributes:ATTR,vertex:SLIM+'void displace(inout vec3 p,inout vec3 n){slim(p,n);motion(p,n);}',vmain:'\n#ifdef MOVES\n{vec3 r=w.xyz-instanceMatrix[3].xyz;float c=cos(iM.w),s=sin(iM.w);movedBy=iM.xyz+r-vec3(r.x*c-r.z*s,r.y,r.x*s+r.z*c);}\n#endif\n',mover,alive:true,surface:SURFACE}),glass:fxMaterial(engine,{name:'vehicle glass',vertexShader:GLASS_VERT,fragmentShader:GLASS_FRAG})}
 // The road as the streets part has laid it; without that part, the terrain with its thin layer of asphalt.
 const road=p=>(x,y)=>ctx.level?.(x,y,p)??height(x,y)+.05
 const kinds={},pools=new Pools(engine,72),many={tram22:12,tram25:12,tram50:12,tram87:12,tram11:12,mixer:8,chair:6,handcart:6,ambulance:6,ambulance50:6}
 const kind=k=>kinds[k]||(kinds[k]=new Kind(engine,look,k,FLEET[k],many[k]||30));for(const k in FLEET){await breathe();kind(k)}
 const t1=performance.now(),net=network(city,road),{track}=net,sims=[],R=PI/180
 // ---- standing vehicles: those other parts asked for, and a few at the kerb by the hospital
 await breathe();const still=[],place=(word,x,y,z,face,from,to,k,o={})=>{const d=dress(word,rng(k*17+5),k,max(from,.1));Object.assign(d.v,o);still.push({kind:d.kind,v:d.v,from,to,x,y,z,yaw:face*R,pitch:0,L:FLEET[d.kind][1],W:FLEET[d.kind][2],seed:d.v.seed})}
 const kerb=(x,p=9)=>{const K=p<WIDENED?KERB_TOWN_OLD:KERB_TOWN;for(let i=1;i<K.length;i++){const a=K[i-1],b=K[i];if(x>=a[0]&&x<b[0])return mix(a[1],b[1],(x-a[0])/(b[0]-a[0]))}return -51}
 // Rickshaws wait in the gutter, not on the footway where people walk
 const gutter=c=>c.kind!=='rickshaw'||c.x<-138||c.x>246?[c]:[[c.from??-1,min(c.to??9,WIDENED)],[max(c.from??-1,WIDENED),c.to??9]].filter(([a,b])=>b>a).map(([from,to])=>{const y=kerb(c.x,from);return abs(c.y-y)<3.2?{...c,from,to,y:y-.85,z:road(max(from,.1))(c.x,y-.85),face:0}:{...c,from,to}})
 ;(ctx.asked?.cars||[]).flatMap(gutter).forEach((c,i)=>{for(let [word,a,b] of ASKED[c.kind]||[[FLEET[c.kind]?c.kind:'sedan90',-1,9]]){if(word==='sedan50')word=['sedan50','big50','fast50'][i%3];if(word==='sedan10'&&i%3===2)word='mpv';const f=max(a,c.from??-1),t=min(b,c.to??9);if(t>f)place(word,c.x,c.y,c.z??road(max(f,.1))(c.x,c.y),c.face??0,f,t,700+i*7,{opt:word==='van'?132:word==='rickshaw'?(i%2?130:2):/^(taxi|cab70)/.test(word)?129:0,load:0})}})
 const busy=(x,y,a,b)=>still.some(c=>c.k===undefined&&c.from<b&&c.to>a&&abs(c.y-y)<4&&abs(c.x-x)<6.5)
 if(!opts.empty)[['saloon30',1.55,2.4,[60]],['sedan50',2.4,3.09,[58.6,70.4]],['big50',2.4,3.05,[64.6]],['sedan70',3.09,3.35,[58.4,70.2]],['cab70',3.09,3.255,[64.3]],['taxi70',3.255,3.35,[64.3]],['sedan90',3.35,5.3,[58.4,70.6]],['taxi',3.35,7.6,[64.4]],['sedan10',5.3,9,[58.3,76.4]],['mpv',5.3,9,[70.3]],['taxi20',7.6,9,[64.3]]].forEach(([word,a,b,xs],j)=>xs.forEach((x,i)=>{const y=kerb(x)-.34-.88;if(busy(x,y,a,b))return;place(word,x,y,road(b-.1)(x,y),(Math.atan2(kerb(x+2)-kerb(x-2),4))/R,a,b,900+j*13+i,{load:0,opt:word==='cab70'||/^taxi/.test(word)?129:0})
  still.at(-1).k=j}))
 if(!opts.empty)for(const [x,i] of [[24.2,0],[20.6,1]]){const y=kerb(x,1)-.85,to=i?1.7:2.3;let a=-1;for(const c of still)if(c.k===undefined&&abs(c.y-y)<4&&abs(c.x-x)<6.5)a=max(a,c.to);if(a<to-.1){place('rickshaw',x,y,road(1)(x,y),0,a,to,960+i,{opt:2,load:0});still.at(-1).k=99}}
 for(const c of still){const a=[cos(c.yaw)*1.2,sin(c.yaw)*1.2],free=c.k!==undefined;if(free){const z=road(c.to-.05);c.pitch=Math.atan2(z(c.x+a[0],c.y+a[1])-z(c.x-a[0],c.y-a[1]),2.4)}}
 // Test views: only the vehicles named in the options, standing
 if(opts.cars){still.length=0;opts.cars.forEach((c,i)=>still.push({kind:c.kind,v:{a:lin(c.a||'#7f8c93'),b:lin(c.b||'#d8d4c8'),flake:c.flake||0,seed:c.seed??(.37+i*.13)%1,plate:c.plate??i*3,number:c.number??120,opt:c.opt??128,livery:c.livery||0,load:c.load??1,age:c.age??.9},from:-9,to:99,x:c.x,y:c.y,z:c.z??road(8)(c.x,c.y),yaw:(c.face||0)*R,pitch:0,L:1,W:1,seed:c.seed??(.37+i*.13)%1,lamps:1,turn:c.turn||0,brake:c.brake||0}))}
 if(ctx.asked)ctx.asked.standing=still // people keep out of them
 // ---- slow movers of the early years keep to the kerbs; each sets off only when its whole way is free
 await breathe();const town=p=>{const q=[];for(let x=-138;x<246;x+=p<WIDENED?3:4){const w=smooth(48,56,x)*(1-smooth(82,90,x));q.push([x,kerb(x,p)-1.35-1.8*w])}return new Path(q,road(p),2.2)}
 const course=new Path(offset([...KERB_COURSE].reverse().filter(q=>q[0]>-53||q[1]<-150),1.45),road(1),1.2),ways=[[town(1),course],[town(2.9),course]]
 const O={x:0,y:0,z:0,yaw:0,pitch:0,run:0,steer:0,brake:0,turn:0,lamps:0,cabin:0},pose=(P,s,wb,o)=>{const a=s-wb/2,b=s+wb/2,X=P.X,Y=P.Y,Z=P.Z,x0=P.get(X,a),y0=P.get(Y,a),z0=P.get(Z,a),x1=P.get(X,b),y1=P.get(Y,b),z1=P.get(Z,b);o.x=(x0+x1)/2;o.y=(y0+y1)/2;o.z=(z0+z1)/2;o.yaw=Math.atan2(y1-y0,x1-x0);o.pitch=Math.atan2(z1-z0,wb);let t=Math.atan2(P.get(Y,b+.8)-P.get(Y,b-.2),P.get(X,b+.8)-P.get(X,b-.2))-o.yaw;if(t>PI)t-=TAU;if(t<-PI)t+=TAU;o.steer=clamp(t*1.5,-.6,.6);o.run=s;return o}
 const along=(c,age)=>{const u=age/.5,i=min(u|0,c.S.length/2-2),f=u-i,q=f*f,w=q*f,S=c.S;return S[i*2]*(2*w-3*q+1)+S[i*2+2]*(3*q-2*w)+.5*(S[i*2+1]*(w-2*q+f)+S[i*2+3]*(w-q))}
 const boxes=(a,la,wa,b,lb,wb)=>{const dx=b.x-a.x,dy=b.y-a.y;if(dx*dx+dy*dy>((la+lb)/2+1)**2)return false;for(const h of [a.yaw,a.yaw+PI/2,b.yaw,b.yaw+PI/2]){const c=cos(h),s=sin(h),e=(L,W,q)=>abs(cos(q-h))*L/2+abs(sin(q-h))*W/2;if(e(la,wa,a.yaw)+e(lb,wb,b.yaw)<=abs(dx*c+dy*s))return false}return true}
 // Cars asked for by others: follow the slope they stand on, and keep clear of each other when two were placed too close.
 still.forEach((c,i)=>{if(c.k!==undefined||opts.cars)return
  const z=road(clamp((max(c.from,0)+min(c.to,8))/2,.05,8)),dx=cos(c.yaw)*1.2,dy=sin(c.yaw)*1.2,a=z(c.x+dx,c.y+dy),b=z(c.x-dx,c.y-dy);if(abs(z(c.x,c.y)-c.z)<.25&&abs(a-c.z)<.5&&abs(b-c.z)<.5)c.pitch=Math.atan2(a-b,2.4)
  for(let k=0;k<14;k++){const o=still.find((q,j)=>j<i&&q.from<c.to&&q.to>c.from&&abs(q.z-c.z)<1.2&&boxes(c,c.L+.15,c.W+.1,q,q.L,q.W));if(!o)break;const h=(c.x-o.x)*cos(c.yaw)+(c.y-o.y)*sin(c.yaw)<0?-.15:.15;c.x+=cos(c.yaw)*h;c.y+=sin(c.yaw)*h}})
 function* walkers(era,p,sim,lanes){
  const out=[],k=era.slow||0,A={...O},B={...O},want=[],slow=sim.ways;if(!k)return out;for(let i=0;i<Math.round(6*k);i++)want.push(['rickshaw',0,i*47]);for(const [w,t] of [['handcart',30],['chair',120],['handcart',190],['rickshaw',240]])if(k>=.6||w==='rickshaw'&&k>.3)want.push([w,1,t])
  for(const [n,[word,li,t]] of want.entries()){yield;const P=slow[li],V=li?1.15:2.2,f=FLEET[word],D=(P.len-6)/V;for(let tries=0;tries<30;tries++){const t0=(t+tries*9)%LOOP;let ok=true
   for(let a=0;a<D&&ok;a+=.75){pose(P,3+a*V,f[4],A);const now=(t0+a)%LOOP;for(const c of still)if(c.from<era.to&&c.to>p-.4&&boxes(A,f[1]+.4,f[2]+.3,c,c.L,c.W)){ok=false;break}for(const c of sim.cars){const g=((now-c.t0)%LOOP+LOOP)%LOOP;if(g>=c.D)continue;pose(lanes[c.lane].path,along(c,g),FLEET[c.kind][4],B);if(boxes(A,f[1]+.8,f[2]+.4,B,c.L,c.W)){ok=false;break}}for(const c of out)if(c.slow===li){const g=((now-c.t0)%LOOP+LOOP)%LOOP;if(g<c.D&&abs(c.V*g-a*V)<6)ok=false}}
   if(ok){const d=dress(word,rng(n*31+7),n,max(p,.1));d.v.opt=word==='rickshaw'?(n%3?130:2|(n&1)*128):128;out.push({kind:word,v:d.v,slow:li,V,t0,D,rank:n*.618%1,L:f[1],W:f[2]});break}}}
  return out
 }
 const eraOf=p=>{let i=0;while(p>=ERAS[i].to)i++;return i},LOW=[-1,...ERAS.map(e=>e.to)]
 const work=function*(i){const mid=max(.05,(LOW[i]+min(ERAS[i].to,8.6))/2),now=LOW[i]>=3.35?2:LOW[i]>=WIDENED?1:0,lanes=net.sets[now],s=yield* traffic(ERAS[i],mid,lanes,track,1000+(i<5?i:i-1)*31);s.lanes=lanes;s.ways=ways[min(now,1)];s.slow=yield* walkers(ERAS[i],mid,s,lanes);
   // where each lane signals a turn: +1 left, -1 right
   s.sign=lanes.map(l=>{const at=(x,y)=>l.path.near(x,y)[0];return l.name==='south slip road'?[at(-38,-104)-6,at(-9,-54.5),1]:l.name.startsWith('old Shan Kwong Road up')?[at(-30,-90)-10,at(-9,-54),1]:l.name.startsWith('old Shan Kwong Road down')?[at(20,-53),at(58,-56),1]:l.name==='south kerb lane'?[at(84,-58.6),at(132,-56.4),1]:null});sims[i]=s},begun=[],simulate=i=>{if(!sims[i]){const g=begun[i]||=work(i);while(!g.next().done);}return sims[i]}
 // ---- one frame: gather, sort by distance, choose the level of detail, write
 const MAX=220,item=Array.from({length:MAX},()=>({d:0,k:null,v:null,seen:false,s:{...O}})),order=[];let count=0
 const trams=Array.from({length:16},()=>({id:0,s:0,speed:0,x:0,y:0,z:0,face:0,kind:'',number:0,v:{a:null,b:null,flake:0,seed:0,plate:0,number:0,opt:0,livery:0,load:0,age:0}})),places=Array.from({length:32},()=>[-9,0,0,0,0,0,0,0,0]);let tramN=0 // places: where each departure was in the last picture, as the list above is put in a new order every time
 const cam={x:0,y:0,z:0,f:[0,0,0],r:[0,0,0],u:[0,0,0],th:1,tv:1,sx:0,sy:0,clear:0} // sx, sy: how far the middle of the picture lies beside the axis | clear: within so many metres of the eye nothing drives
 const add=(kd,v,p,far)=>{ // p is a pose
  if(count>=MAX)return;const dx=p.x-cam.x,dy=p.y-cam.y,dz=p.z+kd.H*.5-cam.z,d=sqrt(dx*dx+dy*dy+dz*dz);if(d>far)return
  if(cam.clear&&d<cam.clear+kd.L){const c=cos(p.yaw),s=sin(p.yaw);if(hypot(max(0,abs(dx*c+dy*s)-kd.L/2),max(0,abs(dy*c-dx*s)-kd.W/2))<cam.clear)return} // whoever stands in the road is not driven through
  const z=dx*cam.f[0]+dy*cam.f[1]+dz*cam.f[2],x=abs(dx*cam.r[0]+dy*cam.r[1]+dz*cam.r[2]-z*cam.sx),y=abs(dx*cam.u[0]+dy*cam.u[1]+dz*cam.u[2]-z*cam.sy),r=kd.L*.5+.6,seen=z>-r&&x<max(z,0)*cam.th+r*1.5&&y<max(z,0)*cam.tv+r*1.5;if(!seen&&d>46)return
  const e=item[count];e.k=kd;e.v=v;e.seen=seen;e.d=d;const o=e.s;o.x=p.x;o.y=p.y;o.z=p.z;o.yaw=p.yaw;o.pitch=p.pitch;o.run=p.run;o.steer=p.steer;o.brake=p.brake;o.turn=p.turn;o.lamps=p.lamps;o.cabin=p.cabin;let i=count;order[count++]=e;while(i&&order[i-1].d>d){order[i]=order[i-1];i--}order[i]=e
 }
 // A shot may ask for a tram: at s.time = time it is offset metres short of the point in front of the hospital (x 74). The clock of all
 // traffic is moved for that, so nothing else has to give way; the tram asked for is departure 0.
 let shift=0,hold=null;const setHold=(h,stop)=>{hold=h;shift=0;if(h){const d=track.mark-(h.offset||0)-stop;shift=STARTS+(d>=0?goneIn(d):-DWELL-leftIn(-d))-h.time}}
 const P0={...O},T0={...O}
 const api={name:'vehicles',tris:0,lights:[],
  anchors:{stop:[5.6,-71.7,road(8)(5.6,-71.7)],stop1922:[-10,-78.8,road(0)(-10,-78.8)]},
  // The clock of all traffic: film time, moved when a shot asks for a tram at a certain spot.
  clock:time=>time+shift,
  // Tram i at the last update: 0 is the one a shot asked for, otherwise the one nearest the hospital; then the others by distance from it.
  tram(i=0){return i<tramN?trams[i]:null},
  update(s){
   look.solid.main.uniforms.uTall.value=engine.post?.h||800
   const p=s.p,modern=p>=3.35,stop=track.stops[modern?1:0];setHold(s.tramHold||null,stop);const sim=simulate(near=eraOf(p)),clock=s.time+shift,C=s.camera,m=C.matrixWorld.elements,q=C.projectionMatrix.elements,mud=p>.655&&p<.84,thin=opts.cars||mud?0:s.traffic??1,dark=p>2.19&&p<2.41 // mud: the slide of June 1925 lies across the road and nothing gets through
   cam.clear=s.clear||0;cam.x=m[12];cam.y=-m[14];cam.z=m[13];cam.r[0]=m[0];cam.r[1]=-m[2];cam.r[2]=m[1];cam.u[0]=m[4];cam.u[1]=-m[6];cam.u[2]=m[5];cam.f[0]=-m[8];cam.f[1]=m[10];cam.f[2]=-m[9];cam.th=1/q[0];cam.tv=1/q[5];cam.sx=q[8]/q[0];cam.sy=q[9]/q[5];count=0
   const night=s.night||0,lit=seed=>dark?0:smooth(.22+seed*.2,.32+seed*.2,night),far=1500*mix(.7,1,detail),blink=((s.time*1.45)%1+1)%1<.55?1:0
   // traffic
   for(const c of sim.cars){if(c.rank>=thin)continue;for(let a=((clock-c.t0)%LOOP+LOOP)%LOOP;a<c.D;a+=LOOP){const x=along(c,a),i=min((a/.5)|0,c.S.length/2-2),dv=(c.S[i*2+3]-c.S[i*2+1])/.5,kd=kinds[c.kind],g=sim.sign[c.lane];pose(sim.lanes[c.lane].path,x,kd.wb,P0);P0.brake=dv<-.45||c.S[i*2+1]<.12?1:0;P0.turn=g&&x>g[0]&&x<g[1]?g[2]*blink:0;P0.lamps=lit(c.v.seed);P0.cabin=kd.big?P0.lamps:0;if(kd.drum)c.v.livery=-((clock*.8%TAU+TAU)%TAU);add(kd,c.v,P0,far)}}
   for(const c of sim.slow){if(c.rank>=thin)continue;const a=((clock-c.t0)%LOOP+LOOP)%LOOP;if(a<c.D){pose(sim.ways[c.slow],3+a*c.V,kinds[c.kind].wb,P0);P0.brake=P0.turn=P0.cabin=P0.steer=0;P0.lamps=lit(c.v.seed);add(kinds[c.kind],c.v,P0,far*.4)}}
   for(const c of still)if(p>=c.from&&p<c.to&&!(mud&&c.x>4&&c.x<34&&c.y<-46&&c.y>-94)){P0.x=c.x;P0.y=c.y;P0.z=c.z;P0.yaw=c.yaw;P0.pitch=c.pitch;P0.run=c.seed*3;P0.steer=0;P0.brake=c.brake||0;P0.turn=(c.turn||0)*blink;P0.lamps=c.lamps?lit(c.seed):0;P0.cabin=c.lamps?P0.lamps:0;add(kinds[c.kind],c.v,P0,far*.5)}
   // trams
   tramN=0;const n0=floor((clock-STARTS)/HEADWAY)
   if(thin>0)for(let n=n0-8;n<n0+9;n++){const t=clock-STARTS-n*HEADWAY,x=tramAt(t,stop);if(x<6||x>track.len-6)continue;const o=trams[tramN];tramOf(n,p,o);o.v.at=places[n&31];const kd=kinds[o.kind];pose(track,x,kd.wb,T0);T0.steer=0;T0.brake=t<-DWELL&&t>-DWELL-TRAMV/BRAKE||t<=0&&t>-DWELL?1:0;T0.turn=0;T0.lamps=T0.cabin=dark?0:smooth(.18,.3,night);add(kd,o.v,T0,far);o.id=n;o.s=x;o.speed=tramV(t);o.x=T0.x;o.y=T0.y;o.z=T0.z;o.face=T0.yaw/R;o.pitch=T0.pitch;o.number=o.v.number;if(++tramN>=trams.length)break}
   // the one to ride beside comes first
   const key=o=>hold&&o.id===0?-1:abs(o.s-track.mark);for(let i=1;i<tramN;i++){const o=trams[i];let j=i;while(j&&key(trams[j-1])>key(o)){trams[j]=trams[j-1];j--}trams[j]=o}
   // levels of detail, nearest first, within the triangle budget
   for(const k in kinds)kinds[k].reset();const zoom=cam.tv/.364*.58/mix(.5,1,sat((detail-.35)/.65));let left=mix(26000,90000,sat((detail-.35)/.65)),rest=0,sum=0;const half=left*.5;for(let i=0;i<count;i++)if(order[i].seen)rest+=order[i].k.tri[3]
   for(let i=0;i<count;i++){const e=order[i],K=e.k,d=e.d*zoom,t=K.tri;let l=2;if(e.seen){rest-=t[3];if(d<K.near&&left-t[0]>rest||d<K.near*1.6&&left-t[0]>rest+half)l=0;else if(d<K.mid&&left-t[1]>rest)l=1;else if(d>K.far||left-t[2]<rest)l=3;left-=t[l];sum+=t[l]}else if(e.d<14)l=1
    K.put(l,e.v,e.s);if(e.seen&&l<3)pools.put(K,l)}
   for(const k in kinds)kinds[k].flush();pools.flush();mover.now();api.tris=sum
  }}
 for(const k in kinds)kinds[k].big=/^(tram|bus|dd|minibus)/.test(k);kinds.mixer.drum=true;for(const k of ['rickshaw','chair','handcart','moto'])kinds[k].shade=.6;for(const k of ['tram22','tram25','rickshaw'])kinds[k].beam=.35
 // The first period is worked out now, the others a little at a time while the page is idle, nearest first, or at the latest when they are first shown.
 await breathe();let near=eraOf(opts.p??0);simulate(near);const idle=globalThis.requestIdleCallback||(f=>setTimeout(()=>{const t=performance.now();f({timeRemaining:()=>6-performance.now()+t})},50))
 const ahead=d=>{const [i]=ERAS.map((_,k)=>k).filter(k=>!sims[k]).sort((a,b)=>abs(a-near-.1)-abs(b-near-.1));if(i===undefined)return;const g=begun[i]||=work(i);while(!g.next().done&&d.timeRemaining()>3);idle(ahead)};idle(ahead)
 if(opts.log)console.log('[veh] models',Math.round(t1-t0),'network and traffic',Math.round(performance.now()-t1))
 return api
}
