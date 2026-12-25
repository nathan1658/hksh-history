// Phase One of the Li Shu Pui Block: a white slab on round columns, built 1988-91 and opened on 9 March 1993.
// Its concrete frame was never taken down. Twenty storeys of steel were set on the old roof in 2006-07, and only then did the
// white skin come off, storey by storey just ahead of the new glass; so frame, skin and roof boxes are separate kits here.
// Everything finished below the main soffit (z 16.1) belongs to podium.js: this file only brings the bare structure down.
//
// Heights and widths were read from the 1993 racecourse photograph (bands, louvres, roof boxes), the plan is the survey,
// the tile comes from a 2006 street photograph.
import {GL,glassMaterial} from '../engine/facade.js'
import {T,breathe} from '../engine/util.js'
import {acSplit,bulkhead,catLadder,conduit,extractFan,louvrePanel,pipeRun,ventCap} from './fittings.js'
import {aerial,airUnit,beacon,cableTray,coolingTower,cowl,duct,gondola,gooseneck,hatch,lightningTape,outlet,pipeRack,upstand,waterTank} from './rooftop.js'
import {steelDoor} from './furnish.js'
const {sin,cos,tan,acos,atan2,hypot,PI,min,max,round,ceil,floor,abs}=Math
const lerp=(a,b,t)=>a+(b-a)*t,sat=x=>x<0?0:x>1?1:x,ease=t=>{t=sat(t);return t*t*(3-2*t)}
// ---- plan. The racecourse front stands 41 degrees to the street: s runs along it, t goes into the building.
const O=[-35.1,-32.5],Q=41*PI/180
const at=(s,t)=>[O[0]+cos(Q)*s-sin(Q)*t,O[1]+sin(Q)*s+cos(Q)*t]
const grid=(k,z,fn)=>k.frame(O[0],O[1],z,41,fn)
// Surveyed outline with its real corner radii [x,y,r], anticlockwise from the inner corner behind the left end.
// Toward the hill the building is 2.5-3 m deeper at its foot: four storeys all along, a fifth one on the long side only.
const FRONT=[[...at(-2.72,8.87),0],[...at(-2.66,0),2.7],[-16.6,-16.4,0],[-3.95,-16.4,2.4],[-2.9,-7.9,0],[3.16,-8.2,1.7],[3.44,3.68,1.9]],LEFT=[[...at(-6.07,22.6),2.7],[...at(-6.05,8.87),2.4]],
 BACK=[[-2.4,4,0],[-2.75,6.46,1.6],[-26.18,8.24,1.5]],PLAN=[...FRONT,[-26,5.3,2.2],...LEFT],WIDE=[...FRONT,...BACK,[...at(11.6,24.93),1.9],[...at(11.54,22.57),0],...LEFT],STEPPED=[...FRONT,...BACK,[-28.6,6.145,0],[-27.06,4.37,0],...LEFT]
const planOf=i=>i<4?WIDE:i<5?STEPPED:PLAN // outline of storey i
const FACE=.08,EDGE=.5            // white wall and slab edge, measured in from today's glass line
// The shared floor lines are the fins of today's glass. Measured against them the windows of 1993 hang .2 m below, so the slabs lie .5 m above.
const UP=.5,HEAD=.7,SILL=2.3,LOW=2.84,DROP=1.2 // below the slab above: window head, sill, deeper sill of the end bays; transom under the head
const PITCH=.761                  // one window light, 2.5 feet: twelve of them make a structural bay
const PLATE=[16.15,17],PLANT=66.7,ROOF=70.2,TOP=72.72,LOUVRE=[65.07,68.03],HEM=15.72
const WHITE='#e0e1de',DARK='#4b3f38',CONC='#a9a59b',CONC2='#9d998f',RED='#cc7160',TINT='#c4d1db',DRIP='#cfcdc5',JOINT='#141311',SEAL='#8b8982'
const LIFT={s0:10,s1:16.4,t0:13.3,t1:20.6} // lift core between four columns
// Columns stand on a 9.14 m (30 ft) grid, with a freer layout in the right wing.
const COLS=[];for(let i=0;i<4;i++)for(let j=0;j<3;j++)COLS.push(at(-.5+9.144*i,3.35+9.144*j))
COLS.push([-10.85,-15.11],[-3.55,-6.91],[.88,-6.36],[-14.2,-3.3],[-16.5,3.55],[-7.6,3.15],[-5.97,-14.18])
// Under the plate they stand where Street View shows them, and behind the walls of the entrance hall; the last one ends on the plate.
const FOOT=[[0,0],[0,9.1],[0,18.2],[8.95,0],[9.6,10.35],[9.6,18.2],[17.9,0],[17.9,9.6],[18.3,18.3],[26.85,0],[26.85,9.6],[27.4,18.3]].map(([u,v])=>[-37.69+cos(Q)*u-sin(Q)*v,-30.31+sin(Q)*u+cos(Q)*v]).concat(COLS.slice(12,18))
// A line on plan with rounded corners. Outside is to the right of travel; d moves the whole line inwards.
class Line{
 constructor(C,d=0,{closed=true,step=.3}={}){
  const n=C.length,q=closed?n:n-1,e=[];for(let i=0;i<q;i++){const a=C[i],b=C[(i+1)%n],l=hypot(b[0]-a[0],b[1]-a[1]),x=(b[0]-a[0])/l,y=(b[1]-a[1])/l;e.push([x,y,y,-x])}
  this.p=[];this.c=[];let s=0,w=null
  const put=(x,y,m,a,b)=>{if(w)s+=hypot(x-w.x,y-w.y);w={x,y,s,m,a,b};this.p.push(w)}
  for(let i=0;i<=(closed?n:n-1);i++){
   const [cx,cy,r0=0]=C[i%n],u=closed||i>0?e[(i+q-1)%q]:e[0],v=closed||i<n-1?e[i%q]:e[q-1],dt=min(1,u[2]*v[2]+u[3]*v[3]),cr=u[0]*v[1]-u[1]*v[0],f=1/(1+dt)
   const m=[(u[2]+v[2])*f,(u[3]+v[3])*f],px=cx-m[0]*d,py=cy-m[1]*d,r=r0?cr>0?r0-d:r0+d:0
   if(r<.03||abs(cr)<1e-6){put(px,py,m,[u[2],u[3]],[v[2],v[3]]);this.c.push([s,s,s]);continue}
   const g=cr>0?-1:1,th=acos(dt),t=r*tan(th/2),ox=px-u[0]*t+u[2]*r*g,oy=py-u[1]*t+u[3]*r*g,N=max(3,ceil(th*r/step));let s0=0
   for(let j=0;j<=N;j++){const a=-g*th*j/N,x=u[2]*cos(a)-u[3]*sin(a),y=u[2]*sin(a)+u[3]*cos(a),nn=[x,y];put(ox-x*r*g,oy-y*r*g,nn,nn,nn);if(!j)s0=s}
   this.c.push([s0,(s0+s)/2,s])
  }
  this.len=s
 }
 get(s){
  const P=this.p;let a=0,b=P.length-1;if(s<=P[0].s)return P[0];if(s>=P[b].s)return P[b];while(b-a>1){const m=a+b>>1;P[m].s<=s?a=m:b=m}
  const p=P[a],q=P[b];if(s-p.s<3e-4)return p;if(q.s-s<3e-4)return q
  const t=(s-p.s)/(q.s-p.s),x=lerp(p.b[0],q.a[0],t),y=lerp(p.b[1],q.a[1],t),l=hypot(x,y),n=[x/l,y/l];return {x:lerp(p.x,q.x,t),y:lerp(p.y,q.y,t),s,m:n,a:n,b:n}
 }
 cut(s0,s1){return [this.get(s0),...this.p.filter(p=>p.s>s0+3e-4&&p.s<s1-3e-4),this.get(s1)]}
 even(s0,s1,n){const b=[];for(let j=0;j<=n;j++)b.push(this.get(s0+(s1-s0)*j/n));return b}
 near(x,y){let m=1e9,s=0;for(let i=0;i<this.p.length-1;i++){const p=this.p[i],q=this.p[i+1],dx=q.x-p.x,dy=q.y-p.y,l=dx*dx+dy*dy;if(l<1e-9)continue;const t=sat(((x-p.x)*dx+(y-p.y)*dy)/l),d=hypot(x-p.x-dx*t,y-p.y-dy*t);if(d<m){m=d;s=lerp(p.s,q.s,t)}}return s}
 ring(){const r=[];for(const p of this.p)if(!r.length||hypot(p.x-r[r.length-1][0],p.y-r[r.length-1][1])>.01)r.push([p.x,p.y]);if(hypot(r[0][0]-r[r.length-1][0],r[0][1]-r[r.length-1][1])<.01)r.pop();return r}
}
// Wall or moulding along points of a Line. The profile lists [out,z] from bottom to top; curved runs are shaded smooth.
// dv: height at which the first course of tiles begins.
function strip(k,b,prof,dv=0){
 return k.one(()=>{
  for(let i=0;i<b.length-1;i++){const p=b[i],q=b[i+1];if(q.s-p.s<1e-3&&hypot(q.x-p.x,q.y-p.y)<1e-3)continue;let run=0
   for(let j=0;j<prof.length-1;j++){
    const [o0,h0]=prof[j],[o1,h1]=prof[j+1],dz=h1-h0,dn=o1-o0,l=hypot(dz,dn);if(l<1e-5)continue
    const nh=dz/l,nz=-dn/l,A=[p.b[0]*nh,p.b[1]*nh,nz],B=[q.a[0]*nh,q.a[1]*nh,nz],up=abs(dz)>=abs(dn),v0=up?h0-dv:run,v1=up?h1-dv:run+l;run+=l
    k.face([[p.x+p.m[0]*o0,p.y+p.m[1]*o0,h0],[q.x+q.m[0]*o0,q.y+q.m[1]*o0,h0],[q.x+q.m[0]*o1,q.y+q.m[1]*o1,h1],[p.x+p.m[0]*o1,p.y+p.m[1]*o1,h1]],{normals:[A,B,B,A],uv:[[p.s,v0],[q.s,v0],[q.s,v1],[p.s,v1]]})
   }}})
}
const spot=(p,o,z)=>[p.x+p.m[0]*o,p.y+p.m[1]*o,z]
// Local frame at a point of the line: x along the wall, y into the building.
const post=(k,p,fn)=>{const l=hypot(...p.m);return k.frame(p.x,p.y,0,atan2(p.m[0]/l,-p.m[1]/l)*180/PI,fn)}
// Return of an opening at a point of the line; way 1 looks along the wall, -1 looks back.
const jamb=(k,p,a,b,way,deep)=>{const q=[spot(p,0,a),spot(p,-deep,a),spot(p,-deep,b),spot(p,0,b)];k.face(way>0?q:q.reverse(),{uv:way>0?[[0,a],[deep,a],[deep,b],[0,b]]:[[0,b],[deep,b],[deep,a],[0,a]]})}
// The cladding was 100 by 50 mm glazed tile in straight stacks with dark joints, and the lower rim of every band a course of upright tiles
// (street photograph of 2006). The shader counts in squares of 50 mm, so the texture is halved along the wall, or in height for the upright course.
const tiled=(k,fn,c=WHITE,upright=false)=>{const m=[k.solid,k.fineB].map(b=>[b,b.n]),a=upright?1:0;k.use('walltile',c,fn);for(const [b,n] of m)for(let i=n;i<b.n;i++)b.uv[i*2+a]*=.5}
// A box drawn through a mapping, for things that lean.
function leaning(k,M,x0,y0,z0,x1,y1,z1){
 const c=(a,b,d)=>M(a?x1:x0,b?y1:y0,d?z1:z0),f=(...i)=>k.face(i.map(v=>c(v&1,v>>1&1,v>>2&1)));return k.one(()=>{f(0,1,5,4);f(3,2,6,7);f(2,0,4,6);f(1,3,7,5);f(4,5,7,6);f(2,3,1,0)})
}
// Cloth given as a function of two parameters 0-1, drawn from both sides with soft normals.
function drape(k,n,m,at){
 const P=Array.from({length:m+1},(_,j)=>Array.from({length:n+1},(_,i)=>at(i/n,j/m))),N=P.map((row,j)=>row.map((_,i)=>{const a=P[j][max(0,i-1)],b=P[j][min(n,i+1)],c=P[max(0,j-1)][i],d=P[min(m,j+1)][i],u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[d[0]-c[0],d[1]-c[1],d[2]-c[2]],w=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=hypot(...w)||1;return w.map(q=>q/l)}))
 k.one(()=>{for(let j=0;j<m;j++)for(let i=0;i<n;i++){const q=[[j,i],[j,i+1],[j+1,i+1],[j+1,i]],uv=q.map(([a,b])=>[b/n*6,P[a][b][2]]);k.face(q.map(([a,b])=>P[a][b]),{normals:q.map(([a,b])=>N[a][b]),uv})
  const o=[0,3,2,1];k.face(o.map(i=>P[q[i][0]][q[i][1]]),{normals:o.map(i=>N[q[i][0]][q[i][1]].map(t=>-t)),uv:o.map(i=>uv[i])})}}) // the same diagonal on both sides
}
// ---- what hangs behind the glass. The shader takes the dressing of a window from its seed. The same sum is done here, so that every window can be given the one
// it should have: the photograph of 1993 shows pale, blue-grey and reddish cloth behind almost every light and hardly a black pane.
const frac=x=>x-floor(x),hash=(p,e=0)=>{const a=frac(p*.1031),b=frac(p*.1030),c=frac(p*.0973),d=a*(b+33.33)+b*(c+33.33)+c*(a+33.33)+e;return [frac((a+b+2*d)*(c+d)),frac((a+c+2*d)*(b+d))]}
const LOOKS={} // look -> [[turn at which its lamp goes on, seed]]; seeds near a limit are left out, for graphics cards round differently
for(let i=0;i<4096;i++){
 const s=i/4096,[x,y]=hash(floor(s*97)),l=[-5e-6,0,5e-6].map(e=>{const [z,w]=hash(11.3+s*31,e),u=frac(w*41.3+x*7.7),v=frac(w*97+y*5.3),o=.88*(z*.95+.05)
  return w>.87?'bare':w>.85?'':u<.52?(v<.4?'cream':v<.62?'blue':v<.8?'red':'green')+(o<.26?0:o<.56?1:2):u<.74?'slats':u<.88?'roller':'net'})
 if(l[0]&&l[0]===l[1]&&l[1]===l[2])(LOOKS[l[0]]??=[]).push([x,s])}
for(const l of Object.values(LOOKS))l.sort((a,b)=>a[0]-b[0])
const seedOf=(look,t,r)=>{const l=LOOKS[look];let i=l.findIndex(q=>q[0]>t);if(i<0)i=l.length-1;return l[min(l.length-1,max(0,i+floor(r()*7)-3))][1]}
// A room has cloth of one colour, in lengths of two, three or more lights that are drawn more or less. post: the last light has a column behind it.
function dress(k,n,{post=false,look}={}){
 const r=k.rand,t=r(),q=r(),c=(v=>v<.32?'cream':v<.64?'blue':v<.9?'red':'green')(r()),m=n-(post?1:0),out=[]
 for(let j=0;j<m;){let w=min(m-j,[2,2,2,3,3,4][floor(r()*6)]);if(m-j-w===1)w++;const v=r(),seed=seedOf(look||(q<.82?c+(v<.42?0:v<.9?1:2):q<.92?'slats':q<.96?'roller':'net'),t,r)
  for(let i=0;i<w;i++)out.push([seed,.05+3.4*i/w,.05+3.4*(i+1)/w]);j+=w}
 if(post)out.push([seedOf('cream0',t,r),.2,.9]);return out
}
// ---- windows
// Points that a moulding along b really needs: on a straight run the two ends are enough.
const spare=b=>{const n=b[0].b,l=b.length-1;return b.every((p,i)=>(i===l||abs(p.b[0]-n[0])+abs(p.b[1]-n[1])<2e-3)&&(!i||abs(p.a[0]-n[0])+abs(p.a[1]-n[1])<2e-3))?[b[0],b[l]]:b}
// A run of n lights in one opening, after the street photograph of 2006: bronze frames two lights apart, a black joint between the two panes, a thin level bar below,
// channels at sill and head, and top-hung sashes of which a few stand open.
function lights(k,L,s0,s1,n,za,zb,{floorZ=za-1.2,drop=DROP,sash=3,first=1,type='ward',out=-.1,tint=TINT,cloth=dress(k,n)}={}){
 const b=L.even(s0,s1,n),e=spare(b),g=out-.045,tz=zb-drop,pair=n%2?1:2
 for(let j=0;j<n;j++){const p=b[j],q=b[j+1],a=za+.03,c=zb-.03,[seed,u0,u1]=cloth[j];k.face([spot(p,g,a),spot(q,g,a),spot(q,g,c),spot(p,g,c)],{batch:k.glassB,mat:GL[type],tint,seed,uv:[[u0,a-floorZ],[u1,a-floorZ],[u1,c-floorZ],[u0,c-floorZ]]})}
 k.use('panel',DARK,()=>{
  strip(k,e,[[out-.01,za],[out+.014,za+.012],[out+.014,za+.04],[out-.05,za+.056]]);strip(k,e,[[out-.05,zb-.062],[out,zb-.062],[out,zb]])
  b.forEach((p,j)=>{if(j===n||!(j%pair))post(k,p,()=>k.box(-.03,-out-.012,za+.03,.03,-out+.05,zb,'kbt'))})})
 if(drop)k.use('panel','#6d6056',()=>strip(k,e,[[out-.05,tz-.02],[out-.02,tz-.02],[out-.02,tz+.014],[out-.05,tz+.02]]))
 k.use('flat',JOINT,()=>{strip(k,e,[[out-.07,zb-.01],[out-.07,zb+.036]]);k.fine(()=>b.forEach((p,j)=>{if(j<n&&j%pair)post(k,p,()=>k.face([[-.009,-g-.009,za+.05],[.009,-g-.009,za+.05],[.009,-g-.009,zb-.06],[-.009,-g-.009,zb-.06]]))}))})
 if(sash)for(let j=first;j<n;j+=sash){
  const p=b[j],q=b[j+1],w=hypot(q.x-p.x,q.y-p.y)-.06,z0=(drop?tz+.026:za+.06),z1=zb-.064,open=k.rand()<.12?.07+.3*k.rand():0
  k.fine(()=>k.use('panel',DARK,()=>k.frame(p.x+p.m[0]*out,p.y+p.m[1]*out,0,atan2(q.y+q.m[1]*out-p.y-p.m[1]*out,q.x+q.m[0]*out-p.x-p.m[0]*out)*180/PI,()=>{
   const x0=.032,x1=x0+w,h=z1-z0,f=.042
   if(!open){k.box(x0,-.022,z0,x0+f,.004,z1,'kbt');k.box(x1-f,-.022,z0,x1,.004,z1,'kbt');k.box(x0+f,-.022,z0,x1-f,.004,z0+f,'klr');k.box(x0+f,-.022,z1-f,x1-f,.004,z1,'klrt');k.fine(()=>k.box((x0+x1)/2-.05,-.036,z0+.012,(x0+x1)/2+.05,-.022,z0+.03,'k'),.8);return}
   // hung from the head and pushed out at the foot, held by a stay on either side
   const c=cos(open),s=sin(open),M=(x,y,z)=>[x,-.03-z*s+y*c,z1-z*c-y*s],bar=(a,b0,c0,d)=>leaning(k,(x,y,z)=>M(x,y,h-z),a,0,h-d,c0,.035,h-b0)
   bar(x0,0,x0+f,h);bar(x1-f,0,x1,h);bar(x0+f,0,x1-f,f);bar(x0+f,h-f,x1-f,h)
   k.fine(()=>k.use('steel','#8d9090',()=>{for(const x of [x0+.02,x1-.02])k.tube([M(x,.03,h*.72),[x,.02,z1-h*.45]],.006,3)}),.8)
   const [seed,u0,u1]=cloth[j];k.face([M(x0+f,.02,h-f),M(x1-f,.02,h-f),M(x1-f,.02,f),M(x0+f,.02,f)],{batch:k.glassB,mat:GL[type],tint,seed,uv:[[u0,z0-floorZ],[u1,z0-floorZ],[u1,z1-floorZ],[u0,z1-floorZ]]})
  })),.5)
 }
}
// Weather louvres: sloping blades in front of a dark void, set in a frame and stiffened by uprights. door: distance of an access leaf from the end of the run.
function blades(k,L,s0,s1,za,zb,{out=-.1,pitch=.31,deep=.15,colour=RED,n=round((s1-s0)/PITCH),door}={}){
 const b=L.even(s0,s1,max(1,n)),e=spare(b),m=max(1,round((zb-za)/pitch)),h=(zb-za-.05)/m
 k.use('flat','#1b1a19',()=>strip(k,e,[[out-deep-.02,za],[out-deep-.02,zb]]))
 k.use('panel',colour,()=>{strip(k,e,[[out+.012,za-.01],[out+.012,za+.06],[out-deep*.5,za+.06]]);strip(k,e,[[out-deep*.5,zb-.07],[out+.012,zb-.07],[out+.012,zb]])
  for(let i=0;i<m;i++){const z=za+.03+i*h;strip(k,e,[[out-deep*.34,z+.02],[out-.008,z+.004],[out,z+.012+h*.15],[out-deep,z+h*.86]])}
  b.forEach((p,j)=>{const end=!j||j===b.length-1,w=j%4&&!end?.016:.036;post(k,p,()=>k.box(-w,-out-(w>.02?.02:.006),za,w,-out+(end?deep+.015:.04),zb,'kbt'))}) // the end posts are as deep as the blades and close them off
  if(door)for(const s of [s1-door,s1-door-.9])post(k,L.get(s),()=>k.box(-.03,-out-.03,za+.06,.03,-out,zb-.07,'kbt'))})
 // joints between the lengths of blade
 if(pitch>.2)k.fine(()=>k.use('flat','#5a2c22',()=>{for(let j=0;j<b.length-1;j++)post(k,L.get((b[j].s+b[j+1].s)/2),()=>k.face([[-.006,-out-.009,za+.07],[.006,-out-.009,za+.07],[.006,-out-.009,zb-.08],[-.006,-out-.009,zb-.08]]))}),.5)
}
// ---- one storey of white wall
const minus=([a,b],o)=>o?[[a,min(b,o[0])],[max(a,o[1]),b]].filter(([p,q])=>q-p>.02):[[a,b]]
// cells: [{s0,s1,open:[sill,head],fill}]. An opening may reach the top, where the lip of the next storey closes it.
// A band ends below in a stepped drip over a shadow gap; the rest stands on the wall below with a sealed joint at every floor.
function storey(k,L,z0,z1,cells,turn,{lip=true,deep=.2}={}){
 cells.forEach((c,i)=>{
  const b=L.cut(c.s0,c.s1),o=c.open,edge=c.lip??lip,zf=z0+(edge?.124:0),top=o?o[0]:z1,wet=min(1.1,(top-zf)*.62)
  k.piece({birth:turn(z0,c.s0)},()=>{
   if(edge){k.use('paint',DRIP,()=>strip(k,b,[[-deep,z0+.036],[-.135,z0+.036],[-.135,z0+.018],[-.07,z0+.018],[-.07,z0],[.008,z0],[.008,z0+.024],[0,z0+.024]]));tiled(k,()=>strip(k,b,[[0,z0+.024],[0,zf]],z0+.024),WHITE,true)}
   tiled(k,()=>{
    if(!edge)strip(k,b,[[-deep,z0],[0,z0]])
    if(!o){strip(k,b,[[0,zf],[0,z1]],zf);return}
    strip(k,b,[[0,zf],[0,top-wet]],zf);k.stained(.7,()=>strip(k,b,[[0,top-wet],[0,top]],zf));strip(k,b,[[0,top],[-deep-.02,top+.02]]);if(o[1]<z1-.02)strip(k,b,[[-deep,o[1]],[0,o[1]],[0,z1]],zf)
    for(const [p,q] of minus(o,cells[i-1]?.s1>c.s0-.01?cells[i-1].open:null))jamb(k,b[0],p,q,1,deep);for(const [p,q] of minus(o,cells[i+1]?.s0<c.s1+.01?cells[i+1].open:null))jamb(k,b[b.length-1],p,q,-1,deep)
   })
   k.fine(()=>{
    // sealed joints between the panels and at each floor, slots that drain the bed behind the tiles, and a flashing with a drip over the sill
    k.use('flat','#cbcac4',()=>{if(!c.join||edge)post(k,b[0],()=>k.face([[0,-.008,zf],[.028,-.008,zf],[.028,-.008,top],[0,-.008,top]]));if(!edge)strip(k,b,[[.008,z0+.002],[.008,z0+.03]])})
    k.fine(()=>k.use('flat','#77756f',()=>{for(let s=c.s0+.76;s<c.s1-.2;s+=1.522)post(k,L.get(s),()=>k.face([[-.007,-.008,zf+.052],[.007,-.008,zf+.052],[.007,-.008,zf+.098],[-.007,-.008,zf+.098]]))}),.8)
    if(o)k.use('panel','#5d5048',()=>strip(k,spare(b),[[.004,top-.026],[.026,top-.032],[.026,top+.004],[-deep,top+.036]]))},.4)
  })
  if(o&&c.fill){const m=L.get((c.s0+c.s1)/2);k.piece({birth:turn(z0,c.s0)+.014,pivot:[m.x,m.y,z0-1]},()=>c.fill(k,L,c,o))} // low pivot: when the wall is stripped the windows leave first
 })
}
// Split a blank stretch into panels, or a run of lights into six-light windows.
const blank=(s0,s1,o={})=>{const n=max(1,round((s1-s0)/4.6));return Array.from({length:n},(_,i)=>({s0:lerp(s0,s1,i/n),s1:lerp(s0,s1,(i+1)/n),...o}))}
function band(s0,s1,open,fill){
 const n=max(1,round((s1-s0)/PITCH)),m=max(1,round(n/6)),r=[];let a=0;for(let i=0;i<m;i++){const e=round(n*(i+1)/m);r.push({s0:lerp(s0,s1,a/n),s1:lerp(s0,s1,e/n),n:e-a,open,fill,join:i>0});a=e}return r
}
// Wall from s0 to s1 with windows set in it: [offset, width, sill, head, fill]
function punched(s0,s1,list){
 const r=[];let s=s0;for(const [o,w,a,b,fill,n] of list){if(s0+o+w>s1-.2)break;if(s0+o-s>.05)r.push(...blank(s,s0+o));r.push({s0:s0+o,s1:s0+o+w,open:[a,b],fill,n:n||max(1,round(w/PITCH)),join:true});s=s0+o+w}if(s1-s>.05)r.push(...blank(s,s1));return r
}
// ---- the white skin of 1993
function skin(ctx,F){
 const {Kit,detail}=ctx,k=new Kit({name:'phase one skin',seed:91,detail,style:'slide',painted:[1991]}),lines=[WIDE,STEPPED,PLAN].map(P=>new Line(P,FACE,{step:detail<.6?.7:.32})),L=lines[2],c=L.c
 // where the ribbon starts and stops, read off the photograph; up to the corner by the temple all outlines are the same
 const a0=L.near(...at(-2.46,4.7)),a1=L.near(...at(.72,.2)),a2=c[2][0],a3=L.near(-8.3,-16.2),a4=L.near(-3.66,-12.4),n0=c[4][0],n1=L.near(-.05,-7.8),r0=L.near(3,-5),r1=L.near(3,.55)
 const turn=(z,s)=>.02+.93*sat((z-14)/58.5)+.02*(s/L.len),ward=(k,L,q,o)=>lights(k,L,q.s0,q.s1,q.n,o[0],o[1],{floorZ:o[1]-2.8,cloth:dress(k,q.n,q)})
 const small=(k,L,q,o)=>{const fan=k.rand()<.16;lights(k,L,q.s0,q.s1,q.n,o[0],o[1],{drop:0,sash:2,first:fan?9:0,floorZ:o[1]-2.6,cloth:dress(k,q.n,{look:k.rand()<.5?'net':'roller'})});if(fan)post(k,L.get(q.s0+.38),()=>extractFan(k,0,(o[0]+o[1])/2,{r:.15,y:.1,cowl:false,shutter:k.rand()<.5}))}
 const exit=(k,L,q,o)=>post(k,L.get((q.s0+q.s1)/2),()=>{steelDoor(k,-.5,o[0],1,o[1]-o[0],{y:.08,louvre:true,colour:'#77827e'});bulkhead(k,0,o[1]+.24)}),stair=(k,L,q,o)=>lights(k,L,q.s0,q.s1,q.n,o[0],o[1],{drop:.9,sash:0,floorZ:o[1]-3,cloth:dress(k,q.n,{look:'bare'}),type:'clear'}),vent=(k,L,q,o)=>blades(k,L,q.s0,q.s1,o[0],o[1],{pitch:.1,deep:.09,colour:'#8f9190'})
 // The hill side was never photographed. Its upper windows are set where those of today are, the lower ones are a guess.
 const rear=(i,H0,H1,L)=>{
  const w=[H1-1.6,H1],t=[H1-1.05,H1-.25],st=[H0+1.15,H0+2.95],c=L.c,u=(x,y,d,a)=>L.near(x+d*a[0],y+d*a[1]),A=d=>u(3.44,3.68,d,[-.9985,.0549])-c[6][2],m=c.length-3 // m: the corner by Shan Kwong Road
  const end=[...blank(c[m][0],c[m][2]),...punched(c[m][2],c[m+1][0],[[1.2,1.52,...w,ward],[5.4,.76,...t,small]]),...blank(c[m+1][0],L.len)],long=()=>[...blank(c[7][2],c[8][2]),
   ...punched(c[8][2],c[9][0],[[1.1,2.28,...w,ward],[4.6,2.28,...w,ward],[8.1,2.28,...w,ward],[11.7,1.52,...st,stair],[14.3,.76,...t,small],[15.8,.76,...t,small],[17.5,1.52,H0+1.5,H0+2.3,vent]]),...blank(c[9][0],c[9][2])],nook=[[1,.76,...t,small],[2.4,.76,...t,small]]
  // second wall: small windows, the long band of the ward corridor, more single ones; q is where the rounded corner would have its point
  const door=[1,H0+.83,H0+2.95,exit,1],wall=(s,B)=>punched(s,c[m][0],[[B+1.55,1.52,...t,small],[B+4.7,4.8,...w,ward],[B+9.5,4.8,...w,ward],...(i===4?[[B+15.6,...door]]:[]),[B+18.85,1.52,...t,small],[B+22,1.52,...st,stair],[B+26,2.28,...w,ward],[B+31,2.28,...w,ward]].filter(q=>q[0]>.3))
  return (i<4?[...punched(c[6][2],c[7][0],nook),...long(),...punched(c[9][2],c[10][0],[[1,2.28,...w,ward],[4.5,2.28,...w,ward],[8,2.28,...w,ward],[15,.76,...t,small],[16.5,.76,...t,small]]),...blank(c[10][0],c[11][0]),
   ...punched(c[11][2],c[12][0],[[1.2,.76,...t,small],[2.7,.76,...t,small],[5.2,2.28,H0+1.4,H0+2.4,vent],[9.4,1.52,...st,stair],[12.4,.76,...t,small]])]
   :i<5?[...punched(c[6][2],c[7][0],nook),...long(),...blank(c[9][2],c[10][0]),...blank(c[10][0],c[11][0]),...wall(c[11][2],-1.4)]
   :[...punched(c[6][2],c[7][0],[[A(6.9),2.02,...w,ward],[A(15.5),2.02,...w,ward],...(i===5?[[19.2,...door]]:[]),[A(24.04),2.02,...w,ward]]),...blank(c[7][0],c[7][2]),...wall(c[7][2],-.9)]).concat(end).map(q=>({...q,lip:false}))
 }
 for(let i=0;i<13;i++){
  const H0=i?F[i]-HEAD:HEM,H1=F[i+1]-HEAD,mid=[F[i+1]-SILL,H1],low=[F[i+1]-LOW,H1],L=lines[i<4?0:i<5?1:2]
  storey(k,L,H0,H1,[...blank(0,a0),...band(a0,a1,low,ward),...band(a1,a2,mid,ward),...band(a2,a3,mid,ward),...band(a3,a4,low,ward).map((q,j,l)=>({...q,post:j===l.length-1})),...blank(a4,n0),
   ...band(n0+.12,n1,mid,ward),...blank(n1,r0,{lip:false}),...band(r0,r1,mid,ward),...blank(r1,c[6][2],{lip:false}),...rear(i,H0,H1,L)],turn)
  // the lower edge toward the hill hangs below the slab: its inner side is seen from the racecourse until the ground floor is closed
  if(!i)for(const q of blank(L.c[6][0],L.len))k.piece({birth:turn(H0,q.s0)},()=>k.use('concrete','#a29d91',()=>strip(k,L.cut(q.s0,q.s1),[[-.03,H0+1.1],[-.03,H0]])))
  tiled(k,()=>k.piece({birth:turn(H0,n0)},()=>strip(k,L.cut(n0,n0+.12),[[0,H0],[0,H1]])))
  // stainless sockets for the window-cleaning cradle, one to every four lights
  k.use('panel','#aeb1b1',()=>k.fine(()=>{for(let s=a1+PITCH*2;s<a3;s+=PITCH*4)k.piece({birth:turn(H0,s)+.02},()=>post(k,L.get(s),()=>{k.box(-.03,-.016,H0+.62,.03,0,H0+.68,'k');k.box(-.01,-.026,H0+.64,.01,-.016,H0+.66,'k')}))},.8))
 }
 // parapets round the roofs of the deeper foot; the lower one begins right at the tiled corner of the wall above it.
 // The slab ends .2 m short of them: a gutter of screed reaches over its edge, just below the frames of the gullies
 for(const [L,s0,s1,z,hi] of [[lines[0],lines[0].near(-28.6,6.145)-FACE,lines[0].c[11][0],F[4],32.3],[lines[1],lines[1].c[7][0],lines[1].c[11][0],F[5],35.2]])for(const q of blank(s0,s1))k.piece({birth:turn(z,q.s0)},()=>{const b=L.cut(q.s0,q.s1);tiled(k,()=>{strip(k,b,[[0,z-HEAD],[0,hi]]);strip(k,b,[[-.24,hi],[-.24,z]])});k.use('concrete','#a29d91',()=>strip(k,b,[[-.24,z+.005],[-.8,z+.005]]));k.use('stonepanel','#c9c6bc',()=>strip(k,b,[[0,hi],[.035,hi],[.035,hi+.06],[-.275,hi+.085],[-.275,hi],[-.24,hi]]))})
 crownOf(k,L,F,turn,{a0,a4,n0,n1,r0,r1})
 hillSide(k,lines,F,turn)
 // cover strip over the joint with the fascia of the storey below
 for(const q of blank(0,L.c[4][0]+.1))k.piece({birth:turn(HEM,q.s0)},()=>k.use('stonepanel','#d3d0c5',()=>strip(k,L.cut(q.s0,q.s1),[[-.01,16.068],[.1,16.068],[.1,16.094],[-.01,16.112]])))
 return k
}
// Plant storey with its red louvres in a deep splayed recess, then plain wall up to the parapet.
function crownOf(k,L,F,turn,{a0,a4,n0,n1,r0,r1}){
 const z0=F[13]-HEAD,[za,zb]=LOUVRE,c=L.c,holes=[[a0,a4,.55,.12],[n0+.12,n1,.03,.03],[r0,r1,.03,.03]],D=.6 // no deeper: the columns of the bay stand right behind
 const runs=[];let s=0,was=TOP;for(const [p,q,l,r] of holes){runs.push([s,p,null],[p,q,[l,r]]);s=q}runs.push([s,L.len,null])
 // Toward the hill the louvres are plain dark ones, and a row of small square vents runs above them (photograph of 3 September 2007).
 const tail=runs.pop(),turnAt=L.near(-2.4,4),w1=c[7][0]+.9,w2=c[7][2]-.9,back=[[w1-23.6,w1-21.6],[w1-13.7,w1-11.7],[w2+4.6,w2+13.7],[w2+17.7,w2+19.7],[w2+24.6,w2+32.4]];runs.push([tail[0],c[6][0],null]);s=c[6][0];for(const [p,q] of back){runs.push([s,p,null],[p,q,null,1]);s=q}runs.push([s,L.len,null])
 const zc=67.5,hatch=(k,L,q,o)=>{k.use('flat','#1d1c1b',()=>strip(k,L.cut(q.s0,q.s1),[[-.17,o[0]],[-.17,o[1]]]));k.use('panel','#77756f',()=>post(k,L.get((q.s0+q.s1)/2),()=>{for(const z of [.17,.34,.5])k.box(-.32,.05,o[0]+z,.32,.14,o[0]+z+.02,'')}))}
 const squares=(p,q)=>{const o=[];for(let i=0;i<23;i++)o.push(w2+.88+i*1.605);for(let i=1;i<12;i++)o.push(w1-2.2-i*2.4);return punched(p,q,o.filter(e=>e>max(p,c[6][2])+.12&&(e>c[7][2]+.1||e<c[7][0]-.8)).sort((a,b)=>a-b).map(e=>[e-p,.65,68.22,68.87,hatch,1]))}
 for(const [p,q,splay,flat] of runs){
  const rear=p>=c[6][0]-.01,head=rear?zc:zb,parts=blank(p,q);for(const w of parts)k.piece({birth:turn(z0,w.s0)},()=>tiled(k,()=>strip(k,L.cut(w.s0,w.s1),[[-.2,z0],[.045,z0],[.045,z0+.08],[0,z0+.1],[0,za],...(splay?[[-D,za+.05]]:flat?[[-.2,za+.02]]:[])])))
  if(!splay&&!flat)for(const w of parts)k.piece({birth:turn(za,w.s0)},()=>tiled(k,()=>strip(k,L.cut(w.s0,w.s1),[[0,za],[0,head]])))
  else if(flat)k.piece({birth:turn(za,p)+.012},()=>{tiled(k,()=>{jamb(k,L.get(p),za,head,1,.2);jamb(k,L.get(q),za,head,-1,.2)});blades(k,L,p,q,za,head,{colour:'#4d4a45'})})
  else k.piece({birth:turn(za,p)+.012},()=>{
   const [l,r]=splay,A=L.get(p),B=L.get(p+l),C=L.get(q-r),E=L.get(q)
   tiled(k,()=>{k.face([spot(A,0,za),spot(B,-D,za),spot(B,-D,zb),spot(A,0,zb)]);k.face([spot(C,-D,za),spot(E,0,za),spot(E,0,zb),spot(C,-D,zb)])})
   blades(k,L,p+l,q-r,za+.05,zb,{out:-D+.16,door:2.4})
  })
  const up=q>c[4][0]+.5&&p<turnAt?.4:0 // the right-hand block carries a slightly higher parapet
  for(const w of blank(p,q)){
   const b=L.cut(w.s0,w.s1),hi=TOP+(w.s0>=c[4][0]-.01&&w.s1<=turnAt+.01?up:0)
   if(!rear)k.piece({birth:turn(zb,w.s0)},()=>tiled(k,()=>strip(k,b,[...(splay?[[-D,zb]]:[]),[0,zb],[0,ROOF-.2],[-.42,ROOF-.2]])))
   // The pivot tells which part of the parapet left before the first steel: the front and the goods opening. Toward the hill the rest stayed until the grey panels came.
   k.piece({birth:turn(ROOF,w.s0),pivot:[b[0].x,b[0].y,ROOF-(rear&&!(flat&&abs(p-w2-4.6)<.1)?.5:.2)]},()=>{
    tiled(k,()=>{strip(k,b,[[0,ROOF-.2],[0,hi]]);strip(k,b,[[-.24,hi],[-.24,ROOF-.2]])})
    // the ends of the higher part
    if(hi!==was){const t=max(hi,was),f=P=>k.face((hi>was?P:P.reverse()).map(([y,z])=>[0,y,z]));post(k,b[0],()=>{tiled(k,()=>f([[.24,TOP],[0,TOP],[0,t],[.24,t]]));k.use('stonepanel','#c9c6bc',()=>f([[.275,t],[-.035,t],[-.035,t+.06],[.275,t+.085]]))});was=hi}
    k.use('stonepanel','#c9c6bc',()=>strip(k,b,[[0,hi],[.035,hi],[.035,hi+.06],[-.275,hi+.085],[-.275,hi],[-.24,hi]]))
    k.fine(()=>k.use('flat','#6f6f6b',()=>{strip(k,b,[[.008,ROOF-.206],[.008,ROOF-.192]]);post(k,b[0],()=>k.face([[0,-.008,zb+.04],[.014,-.008,zb+.04],[.014,-.008,hi],[0,-.008,hi]]))}),.4)
   })
  }
  if(rear){if(flat)for(const w of parts)k.piece({birth:turn(zc,w.s0)},()=>tiled(k,()=>strip(k,L.cut(w.s0,w.s1),[[-.2,zc],[0,zc],[0,zc+.06]])));storey(k,L,flat?zc+.06:zc,ROOF-.2,squares(p,q),turn,{lip:false,deep:.17})}
 }
}
// The hill side: soil stacks with a branch to every bathroom and a vent above the parapet, rain pipes with their hoppers, cowls and fans beside the small windows,
// and what stands on the two low roofs over the deeper foot.
function hillSide(k,lines,F,turn){
 const [W,E,U]=lines,c=W.c,e=U.c,WH='#d0cdc3',GR='#b9b6ab',step=(z,s)=>({birth:min(.985,turn(z,s)+.018)})
 // [place, radius, colour, side of the branches (0: a rain pipe)]; they keep clear of the windows and of the louvres above
 const low=[[c[8][2]+13.6,.075,WH,1],[c[8][2]+16.95,.055,WH,0],[c[9][2]+14.3,.075,WH,1],[c[9][2]+14.62,.055,GR,0],[c[11][2]+.7,.075,WH,1],[c[11][2]+4.3,.055,GR,0],[c[11][2]+12,.09,WH,0],[c[6][2]+3.6,.055,WH,-1]],
  high=[[e[7][0]-16.76,.075,WH,1],[e[7][0]-16.4,.055,GR,0],[e[7][0]-9.4,.075,WH,-1],[e[7][2]+15.3,.075,WH,1],[e[7][2]+15.66,.055,GR,0],[e[7][2]+33.2,.085,WH,0]]
 for(const [L,run,i0,i1] of [[W,low.slice(0,2),0,5],[W,low.slice(2,7),0,4],[W,low.slice(7),0,5],[U,high,5,14]])for(const [s,r,col,side] of run){const p=L.get(s),y=-r-.05;for(let i=i0;i<i1;i++){const z0=i===5?F[5]:i?F[i]-HEAD:HEM-.25,z1=F[i+1]-HEAD,j=z0+.3+.25*((i*7+s*3)%1)
  k.piece(step(z0,s),()=>post(k,p,()=>{
   k.use('plastic',col,()=>{k.cylinder(0,y,z0,z1,r,r,8,{caps:false});k.cylinder(0,y,j,j+.14,r+.013,r+.013,8);if(!side&&i%2)k.cylinder(0,y,j+1.75,j+1.87,r+.011,r+.011,8)
    if(side){const q=side*(i%2?1:-1),h=z1-.62;k.tube([[0,y,h-.3],[q*.13,y,h-.12],[q*.36,y,h],[q*.42,0,h]],r*.66,6);k.fine(()=>k.box(-.05,y-r-.02,j+.9,.05,y-r+.03,j+1.06,'k'),.8)}})
   k.fine(()=>k.use('steel','#8c8f90',()=>{for(const z of [z0+1.1,z0+2.5])if(z<z1)k.box(-r-.03,-r*2-.06,z,r+.03,0,z+.04)}),.5)}))}
  // where the runs end: into the wall under a low roof, or at a hopper or a vent beside the parapet
  const top=F[i1]-HEAD;k.piece({birth:min(.99,turn(top,s)+.03)},()=>post(k,p,()=>k.use('plastic',col,()=>{
   if(i1<14){k.tube([[0,y,top],[0,y,top+.12],[0,.02,top+.26]],r,8);return}
   if(side){const h=TOP+.42;k.cylinder(0,y,top,h,r,r,8,{caps:false});k.lathe([[r+.03,-.06],[r+.055,.02],[r+.02,.1],[.001,.15]],0,y,h,8);for(const z of [66.8,69.3,72.1])k.box(-r-.03,-r*2-.06,z,r+.03,0,z+.04)}
   else{const h=ROOF-.35;k.cylinder(0,y,top,h,r,r,8,{caps:false});for(const z of [66.8,68.9])k.box(-r-.03,-r*2-.06,z,r+.03,0,z+.04);k.box(-.13,y-.1,h,.13,0,h+.3,'t');k.box(-.16,y-.13,h+.26,.16,0,h+.32,'')}})))}
 // cowls and round caps of the bathroom ducts
 for(const [L,run,i0,i1] of [[W,[c[6][2]+1.98,c[8][2]+15.32,c[9][2]+16,c[11][2]+2.22,c[12][2]+6.5],0,4],[U,[e[7][2]+2.9,e[7][2]+20.2,e[8][2]+6.5],5,13]])for(const s of run)for(let i=i0;i<i1;i++){const z=F[i+1]-HEAD-.75
  k.piece({birth:turn(z,s)+.016},()=>post(k,L.get(s),()=>{if(k.rand()<.35){ventCap(k,0,z+.2,{r:.085,colour:'#b4b6b0'});return}k.use('panel','#a9aba6',()=>{k.box(-.13,-.15,z+.06,.13,0,z+.3,'b');k.box(-.16,-.17,z+.3,.16,0,z+.33,'')});k.use('flat','#1b1c1c',()=>k.box(-.11,-.13,z+.07,.11,0,z+.09,'flrt'))}))}
 // low roofs: gullies, a kerb of felt, the first outdoor units of room coolers beside the doors
 const units=(L,z,list)=>{for(const [s,w] of list)k.piece({...step(z,s),pivot:[L.get(s).x,L.get(s).y,z-.4]},()=>post(k,L.get(s),()=>{k.use('concrete','#a5a095',()=>{for(const x of [-.3,.3])k.box(x-.09,-.62,z,x+.09,-.12,z+.14)});acSplit(k,0,z+.14,{stand:false,gap:.2,w,pipes:'up',run:.9})}))}
 units(U,F[5]+.01,[[e[6][2]+17,.8],[e[6][2]+18.05,.8],[e[6][2]+12.2,.86]]);units(E,F[4]+.01,[[E.c[11][2]+13.2,.8],[E.c[11][2]+16.3,.86]])
 const near=(L,s,d,z)=>{const p=L.get(s);outlet(k,...spot(p,d,0).slice(0,2),z,step(z,s))};near(U,e[6][2]+8,2,F[5]);near(U,e[6][2]+23,2,F[5]);near(E,E.c[11][2]+6,1.7,F[4])
}
// Roof of 1993: three white tank rooms behind the parapet (photograph), lift head and stair head, and the machines, all kept below the sight line from the racecourse.
function roofWorks(ctx){
 const {Kit,detail}=ctx,k=new Kit({name:'phase one roof',seed:47,detail,style:'drop',painted:[1991]}),R=ROOF,Z=R+.05,b=(v,fn)=>k.piece({birth:.05+v*.95},fn),turn=v=>({birth:.05+v*.95}),ring=new Line(PLAN,FACE+.24,{step:.6}).ring()
 // screed laid in bays with sealed joints, dressed up the parapets as soon as they stand all round, with gullies at their foot
 k.piece({birth:.62,style:'show'},()=>{k.use('concrete','#a29d91',()=>k.prism(ring,R+.01,Z,{sides:false}));k.fine(()=>k.use('flat','#4e4c48',()=>grid(k,0,()=>{const loc=ring.map(([x,y])=>{const a=x-O[0],b=y-O[1];return [a*cos(Q)+b*sin(Q),b*cos(Q)-a*sin(Q)]})
  for(let q=-4.6;q<48;q+=3.05)for(const [u,v] of chords(loc,q,0))k.face([[q-.012,u,R+.059],[q+.012,u,R+.059],[q+.012,v,R+.059],[q-.012,v,R+.059]]);for(let q=.9;q<26;q+=3.05)for(const [u,v] of chords(loc,q,1))k.face([[u,q-.012,R+.059],[v,q-.012,R+.059],[v,q+.012,R+.059],[u,q+.012,R+.059]])})),.4)})
 upstand(k,ring,Z,{closed:true,h:.2,colour:'#8c8980',birth:.62,style:'show'})
 {const E=new Line(PLAN,FACE+.12,{step:.9}),c=E.c,e0=c[4][0],e1=E.near(-2.4,4),run=(a,b)=>E.cut(a,b).map(p=>[p.x,p.y]);lightningTape(k,run(e0+.1,e1-.1),TOP+.485,{rods:9,step:1.5,...turn(.92)});lightningTape(k,run(e1+.1,E.len),TOP+.085,{rods:9,step:1.5,...turn(.9)});lightningTape(k,run(0,e0-.1),TOP+.085,{rods:9,step:1.5,...turn(.9)})}
 grid(k,0,()=>{for(const [x,y] of [[-1.6,.95],[8.1,.95],[17.4,.95],[-5.2,20.8],[8.2,21.6],[29.8,21.4]])outlet(k,x,y,Z,turn(.1))})
 // a white box with a tiled skin, joints, stone lid; doors, louvres and ladders are hung on it afterwards
 const box=(x0,y0,x1,y1,z1,open={})=>{
  [[x0,y0,x1,y0,'f'],[x1,y0,x1,y1,'r'],[x1,y1,x0,y1,'k'],[x0,y1,x0,y0,'l']].forEach(([a,c,d,e,q])=>k.side(a,c,d,e,0,L=>{const o=open[q]||[];tiled(k,()=>k.wall(0,R,L,z1,o,{depth:.14,runs:.6}))
   k.fine(()=>k.use('flat',SEAL,()=>{if(z1>R+3)k.face([[0,-.008,R+2.58],[L,-.008,R+2.58],[L,-.008,R+2.594],[0,-.008,R+2.594]]);if(!o.length)k.face([[L/2,-.008,R+.1],[L/2+.013,-.008,R+.1],[L/2+.013,-.008,z1],[L/2,-.008,z1]])}),.5)}))
  k.stained(.3,()=>k.use('stonepanel','#d5d2c8',()=>k.sweep([[0,0],[.05,0],[.05,.085],[-.2,.1],[-.2,.05]],[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],z1,{closed:true})));k.use('concrete','#a5a095',()=>k.face([[x0+.19,y0+.19,z1+.06],[x1-.19,y0+.19,z1+.06],[x1-.19,y1-.19,z1+.06],[x0+.19,y1-.19,z1+.06]]))}
 grid(k,0,()=>{
  for(const [i,s] of [3.7,12.75,21.85].entries()){const x0=s-2.575,x1=s+2.575,y0=1.5,y1=6.3,z1=75.3,v=i*.12
   b(v,()=>{
    box(x0,y0,x1,y1,z1,{r:[{x:1.6,z:R+1.4,w:1.6,h:1.2}],k:[{x:2,z:R+.12,w:1,h:2.1}]})
    k.frame(x1,y0,0,90,()=>{louvrePanel(k,1.6,R+1.4,1.6,1.2,{y:.05,pitch:.1,colour:'#8f9190'});conduit(k,[[4.5,Z],[4.5,R+2.4],[3.6,R+2.4]],{box:'square'})})
    k.frame(x1,y1,0,180,()=>{steelDoor(k,2,R+.12,1,2.1,{y:.06,colour:'#6c7470',louvre:i===1});k.use('concrete','#a29d91',()=>k.box(1.8,-.5,Z,3.2,0,R+.12));bulkhead(k,2.5,R+2.5);k.use('steel','#8f9293',()=>k.fine(()=>k.box(1.9,-.05,R+2.32,3.1,0,R+2.36,'k'),.5))})
    k.frame(x0,y1,0,-90,()=>{catLadder(k,1.4,Z,z1+.1,{cage:true,over:false,off:.18,colour:'#9da2a0',mat:'satin'});pipeRun(k,[[2.7,Z],[2.7,R+3.4],[2.7,.1,R+3.4]],{r:.05,colour:'#5f7f74'});pipeRun(k,[[3.05,Z],[3.05,R+4.5],[3.05,.1,R+4.5]],{r:.032,colour:'#a9ada8'})})})
   for(const [q,x] of [x0+1.1,x1-1.1].entries())hatch(k,x,y1-1.15,z1+.06,{w:.8,d:.8,h:.16,colour:'#8a908c',kerb:'#c9c5ba',...turn(v+.1+q*.01)});gooseneck(k,s,y1-.8,z1+.06,{r:.045,h:.4,...turn(v+.12)})
   if(i!==1)beacon(k,s,y1-.45,z1+.06,{h:.55,...turn(.95)})
  }
  // lift head over the core, closed only when the crane's mast has left the shaft
  {const {s0,s1,t0,t1}=LIFT,x0=s0-.2,x1=s1+.2,y0=t0-.2,y1=t1+.2,z1=R+2.45
   b(.97,()=>{box(x0,y0,x1,y1,z1,{f:[{x:.7,z:R+1.1,w:1.5,h:1},{x:4.6,z:R+1.1,w:1.5,h:1},{x:2.75,z:R+.12,w:1.3,h:2.05}]})
    k.frame(x0,y0,0,0,()=>{for(const x of [.7,4.6])louvrePanel(k,x,R+1.1,1.5,1,{y:.04,pitch:.1,colour:'#8f9190'});steelDoor(k,2.75,R+.12,1.3,2.05,{colour:'#6c7470'});k.use('concrete','#a29d91',()=>k.box(2.5,-.6,Z,4.3,0,R+.12));bulkhead(k,3.4,R+2.32)})
    k.frame(x1,y0,0,90,()=>{for(const x of [1.6,4.6])extractFan(k,x,R+1.9,{r:.24,colour:'#a9ada8'});catLadder(k,6.9,Z,z1+.1,{cage:false,over:false,mat:'satin',colour:'#9da2a0'})})})
   beacon(k,x1-.7,y1-.7,z1+.06,{n:2,h:.8,...turn(.98)});cowl(k,x0+1.6,y1-1.5,z1+.06,{kind:'hood',r:.3,h:.5,...turn(.98)});cowl(k,x0+3.4,y1-1.5,z1+.06,{kind:'hood',r:.3,h:.5,...turn(.98)})}
  // cooling towers in a row by the rear parapet with their pipes, air handling, tanks
  for(let i=0;i<3;i++)coolingTower(k,20.6+i*3.3,17.2,Z,{kind:'square',w:2.6,h:2.55,...turn(.5+i*.05)})
  pipeRack(k,[[28.9,19.9],[17.7,19.9]],{n:4,r:.09,z:Z,h:.4,colours:['#6f8b7a','#6f8b7a','#8d9a94','#a9ada8'],lag:0,valves:2,down:[true,true],...turn(.66)})
  waterTank(k,-3.1,14.6,Z,{kind:'concrete',w:4.4,d:3.2,h:1.7,lift:.35,deg:90,colour:'#cdcac0',...turn(.7)});waterTank(k,4.2,19.3,Z,{kind:'grp',w:5,d:3,h:1.9,stand:.4,...turn(.72)})
  airUnit(k,20.4,11.8,Z,{w:3.6,d:1.5,h:1.55,...turn(.78)});duct(k,[[22.9,11.8],[26.4,11.8],[26.4,8.2]],{w:.7,h:.5,z:Z,leg:.35,ends:['open','down'],...turn(.8)})
  cableTray(k,[[13.3,12.7],[13.3,9.9],[22.6,9.9]],{w:.3,z:Z,up:.18,...turn(.82)})
  for(const [i,[s,t,e]] of [[8.2,11.6,0],[8.2,9,1],[17.7,7.6,0],[1.2,9.6,1],[1.2,12.4,0],[29.6,12.4,1]].entries())e?gooseneck(k,s,t,Z,{r:.07,h:.75,...turn(.8+.01*i)}):cowl(k,s,t,Z,{kind:'mushroom',r:.17,h:.7,...turn(.8+.01*i)})
  // machine for cleaning the windows, parked on its rails in the open part; a cradle waits beside it, sockets for davits run along the front
  gondola(k,29.4,5.6,Z,{reach:3.4,up:2.25,hang:-.12,rail:9,colour:'#c2beb0',...turn(.84)})
  k.piece(turn(.86),()=>k.use('steel','#8f9293',()=>{for(let x=1.2;x<27;x+=3.05){k.box(x-.07,.62,Z,x+.07,.76,R+.55);k.box(x-.12,.57,Z,x+.12,.81,Z+.02)}}))
  // slabs to walk on, from door to door
  k.piece({...turn(.12),style:'show'},()=>k.fine(()=>k.use('concrete','#b7b2a6',()=>{const walk=(a,c,d,e)=>{const n=round(hypot(d-a,e-c)/.62);for(let i=0;i<n;i++){const x=lerp(a,d,i/n)+.02*sin(i*5.1),y=lerp(c,e,i/n)+.02*sin(i*3.7+a);k.box(x-.25,y-.25,Z,x+.25,y+.25,Z+.045)}};walk(13.2,12.3,13.2,7.6);walk(5,7.2,30,7.2);walk(30.4,7.6,30.4,14.6)}),.5))
 })
 // right wing, square to the street: stair head, dish, vents and the outdoor units of the first room coolers
 b(.6,()=>{const x0=-2.5,x1=2.55,y0=-.8,y1=3.2,z1=R+2.5;box(x0,y0,x1,y1,z1,{l:[{x:2.6,z:R+.12,w:1,h:2.1}]})
  k.frame(x0,y1,0,-90,()=>{steelDoor(k,2.6,R+.12,1,2.1,{colour:'#6c7470'});k.use('concrete','#a29d91',()=>k.box(2.4,-.6,Z,3.8,0,R+.12));bulkhead(k,2.2,R+2.05);conduit(k,[[2.2,R+1.9],[2.2,Z]],{box:'square',at:[0]})})
  k.frame(x0,y0,0,0,()=>{louvrePanel(k,3.2,R+1.5,1,.6,{colour:'#8f9190'});for(const x of [.75,2])acSplit(k,x,R+.5,{pipes:'up',run:.6})})})
 cowl(k,-1,1.2,R+2.56,{kind:'hood',r:.28,h:.45,...turn(.64)});aerial(k,-7.4,1.6,Z,{kind:'dish',h:1.1,size:1.5,aim:-28,...turn(.76)})
 waterTank(k,-10.6,-9.4,Z,{kind:'grp',w:4,d:2,h:1.5,stand:.4,...turn(.68)});airUnit(k,-10.8,-3.4,Z,{w:3.4,d:1.5,h:1.5,...turn(.74)});duct(k,[[-8.4,-3.4],[-5.4,-3.4],[-5.4,-7]],{w:.6,h:.45,z:Z,leg:.35,ends:['open','down'],...turn(.76)})
 for(const [i,[x,y,e]] of [[-13.6,-11,0],[-13.6,-7,1],[-4.6,-11.6,1],[-4.6,-13.2,0],[-3.4,-1.6,1],[-13.4,4.4,0]].entries())e?gooseneck(k,x,y,Z,{r:.07,h:.75,...turn(.8+.01*i)}):cowl(k,x,y,Z,{kind:'mushroom',r:.17,h:.7,...turn(.8+.01*i)})
 for(const [x,y] of [[-14.6,-14.9],[-6.2,-14.9],[1.6,-6.3]])outlet(k,x,y,Z,turn(.1))
 // cat ladder that climbs over the right-hand parapet: its two hoops show against the hill in the photograph
 b(.9,()=>k.use('steel','#c9cbca',()=>k.frame(3.2,-3.9,0,90,()=>{const h=TOP+.4;for(const x of [0,.75])k.tube([[x,.95,Z],[x,.95,h+.55],[x,.8,h+.84],[x,.55,h+.93],[x,.12,h+.93],[x,-.12,h+.8],[x,-.18,h+.5],[x,-.18,h-1.4]],.028,6);for(let z=R+.3;z<h+.5;z+=.3)k.tube([[0,.95,z],[.75,.95,z]],.014,5);for(let z=h-1.3;z<h+.5;z+=.3)k.tube([[0,-.18,z],[.75,-.18,z]],.014,5)})))
 // two overflow pipes of the tanks on the front, red with primer
 for(const s of [6.35,15.5])b(.93,()=>k.use('iron','#9a5a4c',()=>grid(k,0,()=>{const y=FACE-.07;k.tube([[s,y+.3,R+1.02],[s,y,R+.98],[s,y,R-.35]],.035,6);for(const z of [R-.2,R+.2,R+.7])k.box(s-.06,y-.02,z,s+.06,y+.08,z+.05)})))
 return k
}
// ---- the concrete frame
function within(r,x,y,m=0){let c=false,d=1e9;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c;const dx=b[0]-a[0],dy=b[1]-a[1],t=sat(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1));d=min(d,hypot(x-a[0]-dx*t,y-a[1]-dy*t))}return c&&d>=m}
// Parts of a straight line that lie inside a ring: axis 0 is x = v, axis 1 is y = v.
function chords(r,v,axis){
 const a=axis,o=1-axis,x=[];for(let i=0;i<r.length;i++){const p=r[i],q=r[(i+1)%r.length];if((p[a]>v)!==(q[a]>v))x.push(p[o]+(q[o]-p[o])*(v-p[a])/(q[a]-p[a]))}
 x.sort((p,q)=>p-q);const out=[];for(let i=0;i+1<x.length;i+=2)if(x[i+1]-x[i]>.1)out.push([x[i],x[i+1]]);return out
}
// Keep the part of a ring where nx*x+ny*y < d.
function clip(r,nx,ny,d){const o=[];for(let i=0;i<r.length;i++){const p=r[i],q=r[(i+1)%r.length],a=nx*p[0]+ny*p[1]-d,b=nx*q[0]+ny*q[1]-d;if(a<=0)o.push(p);if((a<0&&b>0)||(a>0&&b<0)){const t=a/(a-b);o.push([lerp(p[0],q[0],t),lerp(p[1],q[1],t)])}}return o}
// Three pours to a floor, cut square to the front.
const pours=r=>{const c=cos(Q),s=sin(Q),o=O[0]*c+O[1]*s,a=8.7+o,b=20.6+o;return [clip(r,c,s,a),clip(clip(r,-c,-s,-a),c,s,b),clip(r,-c,-s,-b)]}
// Wall along x with door openings [x,w]: piers and lintels, solid on both faces.
function piers(k,x0,x1,y0,y1,z0,z1,doors=[],h=2.2){let x=x0;for(const [d,w] of doors){k.box(x,y0,z0,d,y1,z1,'bt');k.box(d,y0,z0+h,d+w,y1,z1,'lrt');x=d+w}k.box(x,y0,z0,x1,y1,z1,'bt')}
// What the forms leave on bare concrete: a seam at every board and the plugged holes of their ties.
const formed=(k,L,z0,z1,ties=true)=>k.fine(()=>k.use('flat','#857f74',()=>{for(let x=1.22;x<L-.2;x+=1.22)k.face([[x-.006,-.008,z0],[x+.006,-.008,z0],[x+.006,-.008,z1],[x-.006,-.008,z1]])
 if(ties)for(let x=.61;x<L-.2;x+=1.22)for(let z=z0+.45;z<z1-.2;z+=1.15)k.face(Array.from({length:6},(_,i)=>[x+cos(i*PI/3)*.026,-.008,z+sin(i*PI/3)*.026]),{tint:'#6d685f'})}),.5)
// Lift shaft and two stairs. The stair of the left wing stops above the driveway, so it is drawn by itself.
const wingStair=(k,z0,z1)=>grid(k,0,()=>{k.box(-5.2,11,z0,-2.6,11.25,z1,'bt');k.box(-5.2,17.4,z0,-2.6,17.65,z1,'bt');k.box(-5.2,11.25,z0,-4.95,17.4,z1,'bt');k.frame(-2.6,11.25,0,90,()=>piers(k,0,6.15,0,.25,z0,z1,[[.4,1]]))})
const cores=(k,z0,z1)=>{
 const {s0,s1,t0,t1}=LIFT,w=.3
 grid(k,0,()=>{piers(k,s0,s1,t0,t0+w,z0,z1,[[s0+.75,1.1],[s0+2.65,1.1],[s0+4.55,1.1]]);piers(k,s0,s1,t1-w,t1,z0,z1,[[s0+2.6,1.1]]);k.box(s0,t0+w,z0,s0+w,t1-w,z1,'bt');k.box(s1-w,t0+w,z0,s1,t1-w,z1,'bt');k.box(s0+w,t0+2.6,z0,s1-w,t0+2.8,z1,'bt')})
 for(const [a,b] of [[[2.5,-.6],[2.5,3]],[[2.5,3],[-2.3,3]]])k.side(...a,...b,0,L=>formed(k,L,z0,z1))
 k.box(-2.3,2.75,z0,2.5,3,z1,'bt');k.box(2.25,-.6,z0,2.5,2.75,z1,'bt');k.box(-2.3,-.6,z0,-2.05,2.75,z1,'bt');piers(k,-2.05,2.25,-.6,-.35,z0,z1,[[-1.6,1]])
}
// Birth of each storey on the frame's own clock: ground works, columns, plate, then fifteen equal cycles.
const LEVELS=F=>[PLATE[1],...F.slice(1,14),PLANT,ROOF],CYCLE=(.86-.22)/15,cyc=j=>.22+CYCLE*(j-1)
function frame(ctx,F){
 // the wards above the plate are a build of their own: once the new glass is closed nobody can see them
 const {Kit,detail,site}=ctx,k=new Kit({name:'phase one frame',seed:17,detail,style:'grow'}),wards=new Kit({name:'phase one wards',seed:18,detail,style:'grow'}),whole=k,V=LEVELS(F),n=detail<.6?10:16
 const lineOf=new Map([WIDE,STEPPED,PLAN].map(P=>[P,new Line(P,EDGE,{step:.55})])),ring=lineOf.get(WIDE).ring(),back=new Line(PLAN,1.95,{step:.6}).ring(),g=(x,y)=>site.ground(x,y,3.9)
 // square drop panels round the columns, cut short where the slab ends; on the plant floor they keep clear of the louvres
 const dropIn=ring=>COLS.map(([x,y],i)=>{const a=i<12?Q:0,c=cos(a),e=sin(a),q=[.4,.4,.4,.4],ok=()=>[[-q[0],-q[1]],[q[2],-q[1]],[q[2],q[3]],[-q[0],q[3]]].every(([u,v])=>within(ring,x+c*u-e*v,y+e*u+c*v))
  for(let n=0;n<9;n++)for(let d=0;d<4;d++){q[d]+=.1;if(!ok())q[d]-=.1}return q}),drops=dropIn(lineOf.get(PLAN).ring()),shy=dropIn(new Line(PLAN,.95,{step:.6}).ring())
 // bored piles: a steel casing with its cage at every foot, later swallowed by the column itself; the lot is levelled at .07
 FOOT.forEach(([x,y],i)=>{const z=g(x,y),b=.07+.055*i/FOOT.length
  k.piece({birth:b,style:'drop'},()=>k.use('rust','#7d5a43',()=>{k.cylinder(x,y,z-1,z+.9,.6,.6,16,{caps:false});k.lathe([[.6,.9],[.585,.12]],x,y,z,16);k.use('flat','#241f1b',()=>k.face(Array.from({length:16},(_,i)=>[x+.585*cos(i*PI/8),y+.585*sin(i*PI/8),z+.12])))})) // an open pipe with its inner side and the ground in it
  k.piece({birth:b+.012,style:'drop'},()=>k.use('rust','#8d5b3d',()=>{for(let q=0;q<8;q++){const a=q/8*2*PI;k.tube([[x+.5*cos(a),y+.5*sin(a),z],[x+.5*cos(a),y+.5*sin(a),z+3.4]],.018,4)}for(let h=.5;h<3.3;h+=.55)k.tube(Array.from({length:9},(_,q)=>[x+.51*cos(q/8*2*PI),y+.51*sin(q/8*2*PI),z+h]),.01,3)}))
  // pile caps show where no road or hall floor comes later
  if([5,8,11,13,14,15,16,17].includes(i))k.piece({birth:.128+.014*i/FOOT.length},()=>k.use('concrete',CONC2,()=>k.box(x-1.6,y-1.6,z-1.2,x+1.6,y+1.6,z+.2)))
 })
 k.use('concrete',CONC,()=>{
  FOOT.forEach(([x,y],i)=>{const z=g(x,y),low=i<12&&i%3<2?3.2:z-1;k.piece({birth:.14+.032*i/FOOT.length,pivot:[x,y,z-.3]},()=>k.cylinder(x,y,low,PLATE[0],.66,.66,n+4,{caps:false}))})
  k.piece({birth:.15,pivot:[...at(13,17),7]},()=>cores(k,6.9,13));k.piece({birth:.168},()=>cores(k,13,PLATE[1]))
  k.piece({birth:.56},()=>wingStair(k,12.98,PLATE[0])) // waits for the slab of the storey below the plate
  // transfer plate
  for(const [i,r] of pours(ring).entries())k.piece({birth:.185+i*.01},()=>k.prism(r,PLATE[0],PLATE[1],{bottom:true}))
  })
 for(let j=1;j<V.length;j++){const k=j<14?wards:whole;k.use('concrete',CONC,()=>{
   const z0=V[j-1],z1=V[j],b=cyc(j),r0=j<6?.56:j<11?.5:.44,E=lineOf.get(planOf(j-1)),set=j===14?back:E.ring(),t=.28
   k.piece({birth:b+CYCLE*.02},()=>{cores(k,z0,z1);wingStair(k,z0,z1)})
   COLS.forEach(([x,y],i)=>k.piece({birth:b+CYCLE*(.1+.3*((x+y+75)/80)),pivot:[x,y,z0]},()=>{k.cylinder(x,y,z0,z1-t,r0,r0,n,{caps:false})
    // two half shells stood round each column: their seams, the joint between two lifts
    if(i>11||i%3===0)k.fine(()=>k.use('flat','#87827a',()=>{for(const a of [-.35,PI-.35]){const c=cos(a),s=sin(a),q=r0+.008,P=(w,z)=>[x+c*q-s*w,y+s*q+c*w,z];k.face([P(-.007,z0),P(.007,z0),P(.007,z1-t),P(-.007,z1-t)])}k.lathe([[r0+.007,0],[r0+.007,.013]],x,y,z0+1.93,n)}),.5)
    k.frame(x,y,0,i<12?41:0,()=>{const q=(j===14?shy:drops)[i];k.box(-q[0],-q[1],z1-t-.16,q[2],q[3],z1-t,'t')})}))
   for(const [i,r] of pours(set).entries())k.piece({birth:b+CYCLE*(.62+.1*i)},()=>k.prism(r,z1-t,z1,{bottom:true}))
   if(j!==14){const n=14,wait=s=>{const p=E.get(s),u=(p.x-O[0])*cos(Q)+(p.y-O[1])*sin(Q);return u<8.7?0:u<20.6?1:2};for(let i=0;i<n;i++)k.piece({birth:b+CYCLE*(.6+.1*wait(E.len*(i+.5)/n))},()=>{strip(k,E.cut(E.len*i/n,E.len*(i+1)/n),[[-.35,z1-t],[-.35,z1-HEAD],[.012,z1-HEAD],[.012,z1-t]].map(([o,h],q)=>[q>1?.012:o,h]))
     k.fine(()=>k.use('flat','#857f74',()=>{for(const p of E.even(E.len*i/n,E.len*(i+1)/n,4).slice(0,4))post(k,p,()=>k.face([[-.006,-.02,z1-HEAD],[.006,-.02,z1-HEAD],[.006,-.02,z1-.01],[-.006,-.02,z1-.01]]))}),.5)})}
  })}
 // the one column that stands free in the entrance hall is plastered
 {const [x,y]=FOOT[12];k.piece({birth:.97},()=>k.use('paintwall','#d5d1c5',()=>k.cylinder(x,y,7.1,12.5,.7,.7,28,{caps:false})))}
 interiors(wards,F)
 return [k,wards]
}
// What you see inside while the façade is open: block walls of the wards, the corridor behind them, ceilings.
function interiors(k,F){
 for(let i=0;i<13;i++){
  const z0=i?F[i]:PLATE[1],z1=F[i+1]-.28,b=min(.965,cyc(i+1)+CYCLE*3.6),c=z0+2.95<z1?z0+2.95:z1-.05,wall=(x0,y0,x1,y1)=>k.box(x0,y0,z0,x1,y1,z1,'bt')
  const bays=(n,x0,w,y0,y1)=>{ // rooms along a front: party walls, corridor wall with doors, ceiling
   for(let j=0;j<=n;j++)k.piece({birth:b+.004*j},()=>k.use('concrete','#b8b3a7',()=>wall(x0+w*j-.07,y0,x0+w*j+.07,y1)))
   k.piece({birth:b+.02},()=>k.use('stucco','#d6d0c0',()=>piers(k,x0,x0+n*w,y1,y1+.14,z0,z1,Array.from({length:n},(_,j)=>[x0+w*j+(j%2?.35:w-1.6),1.25]),2.15)))
   k.piece({birth:min(.98,b+.05),style:'pop'},()=>k.use('stucco','#d9d6cb',()=>{for(let j=0;j<n;j++)k.box(x0+w*j+.1,y0+.25,c,x0+w*(j+1)-.1,y1-.02,c+.04,'')}))
  }
  grid(k,0,()=>bays(5,.4,4.572,1.1,6));k.frame(-16,-16.4,0,0,()=>bays(2,1.2,4.572,1.1,6.2))
 }
}
// ---- the piling of 1988: a crawler crane with a hammer grab over a casing, its oscillator, spoil, casings and cages in stock
// The upper body of the crane, x forward: a machine house with doors, louvres, band and fleet number, the winches in front, the driver's cab on the
// left, counterweights cast with round corners, a ladder and a rail on the roof; mud on all that is low down.
function craneBody(k,Y){
 const R=k.rand,MUD='#80674c',IRON='#3f3f3b',CREAM='#cdc4aa',bar=(P,r,n=4)=>k.tube(P,r,n),side=(s,x0,x1,y,fn)=>k.frame(s>0?x1:x0,s*y,0,s>0?180:0,()=>fn((a,b=a)=>s>0?[x1-b,x1-a]:[a-x0,b-x0],x1-x0)) // the long sides, each seen from outside; the inner function turns lengths into places on it
 const splash=(L,z,h,y)=>k.use('ground',MUD,()=>{const n=ceil(L/.16),H=Array.from({length:n+1},(_,i)=>.08+h*(.5+.24*sin(i*.55+L)+.12*sin(i*1.7)+.14*R()));for(let i=0;i<n;i++)k.face([[L*i/n,-y-.022,z],[L*(i+1)/n,-y-.022,z],[L*(i+1)/n,-y-.002,z+H[i+1]],[L*i/n,-y-.002,z+H[i]]])})
 k.use('paint',Y,()=>k.frame(0,0,0,90,()=>{const P=[[-1.5,1.36],[1.5,1.36],[1.5,3.1],[1.45,3.22],[1.32,3.28],[-1.32,3.28],[-1.45,3.22],[-1.5,3.1]];k.face(P.map(([y,z])=>[y,-.85,z]));k.face(P.map(([y,z])=>[y,3.4,z]).reverse());P.forEach((p,i)=>{const q=P[(i+1)%P.length];k.face([[p[0],-.85,p[1]],[p[0],3.4,p[1]],[q[0],3.4,q[1]],[q[0],-.85,q[1]]])})}))
 for(const s of [-1,1])side(s,-3.4,.85,1.5,(at,L)=>{
  k.use('flat','#241a12',()=>{const [a,b]=at(-3.34,.34);k.face([[a,-.008,1.46],[b,-.008,1.46],[b,-.008,3.08],[a,-.008,3.08]])})
  for(const [i,[a,b]] of [[-3.32,-2.32],[-2.28,-1.4],[-1.36,-.48],[-.44,.32]].entries()){const [u,v]=at(a,b);k.use('paint',['#8d5229','#96582b','#925429','#89502a'][i],()=>k.box(u,-.034,1.48,v,-.008,3.06,'k'))
   if(i===1||i===2)k.use('panel','#64401f',()=>k.louvre(u+.1,1.86,v-u-.2,.86,{y:-.078,deep:.04,pitch:.095,stile:.03}))
   if(i)k.fine(()=>k.use('iron',IRON,()=>{k.box(u+.06,-.07,1.98,u+.1,-.034,2.2,'k');for(const z of [1.62,2.84])k.box(v-.05,-.056,z,v-.01,-.034,z+.12,'k')}))}
  const [n]=at(-3.32,-2.32);k.use('paint',CREAM,()=>{const [a,b]=at(-3.34,.34);k.box(a,-.044,2.78,b,-.034,2.9,'k');for(const [x0,z0,x1,z1] of [[.12,0,.19,.42],[.33,0,.4,.42],[.19,.175,.33,.245],[.5,0,.57,.42],[.66,.12,.73,.42],[.73,.12,.83,.19],[.83,0,.9,.42]])k.box(n+x0,-.044,2.14+z0,n+x1,-.034,2.14+z1,'k')}) // H 14
  splash(L,1.36,.55,.034);const [p,q]=at(.4,.8);k.use('iron',IRON,()=>{for(const x of [p,q-.05])k.box(x,-.16,1.2,x+.05,-.11,4.2,'');for(let z=1.42;z<3.4;z+=.29)k.box(p+.05,-.155,z,q-.05,-.12,z+.035,'');for(const z of [1.6,3.05])for(const x of [p,q-.05])k.box(x+.01,-.11,z,x+.04,.02,z+.03,'k')})})
 // roof: rail, exhaust, hatch and lifting eyes
 k.use('paint','#b39a3c',()=>{for(const s of [-1.36,1.36]){for(const x of [-3.3,-2.4,-1.5,-.6,.3])bar([[x,s,3.24],[x,s,4.2]],.02);for(const z of [3.74,4.2])bar([[-3.3,s,z],[.3,s,z]],.02)}for(const z of [3.74,4.2])bar([[-3.3,-1.36,z],[-3.3,1.36,z]],.02)})
 k.use('rust','#6a5342',()=>{bar([[-2.7,-.7,3.46],[-1.5,-.7,3.46]],.13,9);bar([[-2.72,-.7,3.46],[-2.95,-.7,3.5],[-3,-.7,3.7],[-3,-.7,4.35],[-3.12,-.7,4.5]],.055,7)});k.use('paint','#7d4825',()=>{k.box(-.9,-.45,3.28,.1,.45,3.36);k.box(-2.2,.3,3.28,-1.4,1,3.4);for(const x of [-2.5,-1.75])k.box(x,-.82,3.28,x+.08,-.58,3.37)})
 // winches in the open front beside the cab
 k.use('flat','#1b1917',()=>k.frame(.85,0,0,90,()=>k.face([[-1.4,-.008,1.46],[.44,-.008,1.46],[.44,-.008,3.02],[-1.4,-.008,3.02]])));k.use('steel','#6b6a64',()=>{for(const z of [1.95,2.6]){const disc=(r,s)=>Array.from({length:14},(_,i)=>[1.06+r*cos(i*PI/7)*s,z+r*sin(i*PI/7)]);bar([[1.06,-1.43,z],[1.06,.4,z]],.17,12);for(const y of [-1.34,-.5,.3]){bar([[1.06,y-.02,z],[1.06,y+.02,z]],.2,14);k.face(disc(.2,1).map(([x,h])=>[x,y-.02,h]));k.face(disc(.2,-1).map(([x,h])=>[x,y+.02,h]))}}});k.use('paint',Y,()=>{for(const y of [-1.5,.4])k.box(.85,y,1.36,1.36,y+.07,2.95,'l')})
 // cab: panels below, glass between slim posts, a man's seat and levers inside
 k.use('paint',Y,()=>{k.box(.86,.56,1.36,2,.6,2.05);k.box(.86,1.46,1.36,2,1.5,2.05);k.box(1.96,.6,1.36,2,1.46,1.9);k.box(.86,.6,1.36,.9,1.46,3);k.box(.9,.6,1.36,1.96,1.46,1.44,'');for(const [x,y] of [[1.94,.56],[1.94,1.44],[1.36,1.45],[.86,1.44],[.86,.56]])k.box(x,y,2.05,x+.06,y+.05,3,'');k.box(1.95,.6,1.9,2,1.46,1.95,'b');k.prism([[.8,.5],[2.02,.5],[2.1,.6],[2.1,1.46],[2.02,1.56],[.8,1.56]],3,3.09,{bottom:true})})
 k.use('cloth','#2a2927',()=>{k.box(1.02,.8,1.6,1.48,1.26,1.74,'');k.box(.98,.8,1.74,1.1,1.26,2.36,'')});k.use('iron',IRON,()=>{k.box(1.05,.85,1.44,1.42,1.2,1.6,'');for(const y of [.8,.95,1.1])bar([[1.72,y,1.5],[1.62,y,2.12]],.014);for(let i=0;i<5;i++)k.box(.95+i*.24,.62,3.09,.98+i*.24,1.44,3.15,'b')})
 k.frame(2,.56,0,90,()=>k.glass(.05,1.95,.89,2.98,{y:.03,type:'clear'}));k.frame(2,1.5,0,180,()=>{k.glass(.06,2.05,.58,2.98,{y:.03,type:'clear'});k.glass(.64,2.05,1.09,2.98,{y:.03,type:'clear'});k.use('iron',IRON,()=>k.box(1.0,-.04,1.86,1.06,0,1.98,'k'));splash(1.14,1.36,.32,0)});k.frame(.86,.56,0,0,()=>k.glass(.05,2.05,1.08,2.98,{y:.02,type:'clear'}))
 k.use('panel','#d3d0c4',()=>{for(const y of [.72,1.34])k.box(1.98,y-.09,3.09,2.08,y+.09,3.25)})
 // three counterweights, one on the other
 const w=[[-3.42,1.42],...[90,120,150,180].map(a=>[-3.86+.3*cos(a*PI/180),1.12+.3*sin(a*PI/180)]),...[180,210,240,270].map(a=>[-3.86+.3*cos(a*PI/180),-1.12+.3*sin(a*PI/180)]),[-3.42,-1.42]];for(const [i,z] of [1.42,1.9,2.38].entries())k.use('paint',['#4b4a45','#53514b','#4e4d48'][i],()=>k.prism(w,z,z+.45,{bottom:true}))
 k.use('iron','#8d7a34',()=>{for(const y of [-.8,.8])bar([[-3.8,y-.1,2.82],[-3.8,y-.08,2.96],[-3.8,y+.08,2.96],[-3.8,y+.1,2.82]],.025)});for(const s of [-1,1])side(s,-3.86,-3.42,1.42,(at,L)=>splash(L,1.42,.3,0))
}
function piling(ctx){
 const {Kit,detail}=ctx,k=new Kit({name:'piling rig',seed:53,detail,style:'drop'}),Y='#93552a',MUDDY='#4d453a',X=7.9
 const plate=(P,y0,y1)=>k.one(()=>{k.face(P.map(([x,z])=>[x,y0,z]));k.face(P.map(([x,z])=>[x,y1,z]).reverse());P.forEach((p,i)=>{const q=P[(i+1)%P.length];k.face([[p[0],y0,p[1]],[p[0],y1,p[1]],[q[0],y1,q[1]],[q[0],y0,q[1]]])})})
 const [fx,fy]=FOOT[9];k.frame(fx+X*cos(PI/9),fy+X*sin(PI/9),7.1,200,()=>{
  const track=[];for(const [c,a] of [[2.3,-PI/2],[-2.3,PI/2]])for(let i=0;i<=6;i++)track.push([c+.5*cos(a+PI*i/6),.5+.5*sin(a+PI*i/6)])
  k.piece({birth:.02},()=>{k.use('iron',MUDDY,()=>{plate(track,-2.1,-1.35);plate(track,1.35,2.1);k.box(-1.3,-1.35,.45,1.3,1.35,1.1,'');k.cylinder(0,0,1.1,1.36,.95,.95,18)})
   // shoes round the crawlers, their frames, rollers and wheels
   k.fine(()=>k.use('iron','#39332b',()=>{for(const y of [-1.72,1.72]){for(let x=-2.3;x<2.4;x+=.23)k.box(x-.05,y-.42,.99,x+.05,y+.42,1.03);for(const s of [-1,1])for(let i=1;i<6;i++){const a=(i/6-.5)*PI,c=cos(a)*s,d=sin(a),q=(o,e)=>[s*2.3+c*o-d*s*e,.5+d*o+cos(a)*e];plate((s>0?[[.49,-.05],[.54,-.05],[.54,.05],[.49,.05]]:[[.49,.05],[.54,.05],[.54,-.05],[.49,-.05]]).map(w=>q(...w)),y-.42,y+.42)}}}))
   for(const s of [-1,1]){k.use('paint','#6b452b',()=>k.box(-1.85,s*2.1,.4,1.85,s*2.15,.66,''));k.use('iron','#5a4e40',()=>{const wheel=(x,z,r,n,a,b)=>plate(Array.from({length:n},(_,i)=>[x+r*cos(2*PI*i/n),z+r*sin(2*PI*i/n)]),min(s*a,s*b),max(s*a,s*b));for(const x of [-1.5,-.9,-.3,.3,.9,1.5])wheel(x,.24,.13,9,2.08,2.17);for(const x of [-2.3,2.3]){wheel(x,.5,.37,14,2.08,2.14);wheel(x,.5,.12,9,2.1,2.19)}})}
   craneBody(k,Y)
   // hoses from the crane to the machine that turns the casing
   k.use('rubber','#1d1e1e',()=>{for(let i=0;i<4;i++)k.tube([[1.25,.5+i*.16,1.12],[1.6,.55+i*.17,.62],[2.3,.62+i*.19,.1+.02*(i%2)],[3.3,.8+i*.17+.1*sin(i*2),.05],[4.05,.72+i*.2,.12],[4.36,.7+i*.2,.52]],.028,5)})
   k.use('paint','#4b4d4c',()=>{for(const y of [-1,1]){k.tube([[-1.2,y,3.3],[-2.5,y*.5,5.5]],.06,5);k.tube([[-3.2,y,3.3],[-2.5,y*.5,5.5]],.05,5)}k.tube([[-2.5,-.5,5.5],[-2.5,.5,5.5]],.07,6)})})
  // lattice boom, tapered at both ends
  const c=cos(74*PI/180),d=sin(74*PI/180),L=23,B=(t,y,q)=>{const f=.3+.7*min(1,t/.13,(1-t)/.13);return [1.1+c*L*t-d*q*f*.42,y*f*.45,1.7+d*L*t+c*q*f*.42]},tip=[X,0,1.7+d*L+.1]
  k.piece({birth:.3},()=>k.use('paint',Y,()=>{const n=16,C=[[-1,-1],[1,-1],[1,1],[-1,1]];for(const [y,q] of C)k.tube([0,.13,.87,1].map(t=>B(t,y,q)),.05,5);for(let i=0;i<n;i++)for(let e=0;e<4;e++){const a=C[e],b=C[(e+1)%4];k.tube([B(i/n,...(i%2?a:b)),B((i+1)/n,...(i%2?b:a))],.02,4)}k.frame(0,0,0,0,()=>k.cylinder(tip[0]-.35,0,tip[2]-.35,tip[2]+.2,.12,.12,8))}))
  k.piece({birth:.42},()=>k.use('steel','#565b5c',()=>{for(const y of [-.45,.45])k.tube([[-2.5,y,5.5],[tip[0]-.35,y*.4,tip[2]]],.018,4);k.tube([[-1,0,3.3],[tip[0]-.3,0,tip[2]+.2]],.012,4);for(const y of [-.08,.08])k.tube([[X,y,tip[2]],[X,y,6.6]],.012,4)}))
  // grab, casing, oscillator
  k.piece({birth:.55},()=>k.use('iron','#4c4640',()=>{k.cylinder(X,0,4.95,6.05,.46,.46,14);k.box(X-.3,-.16,6.05,X+.3,.16,6.5,'');for(const e of [-1,1]){const P=[[X,4.95],[X+e*.44,4.95],[X+e*.4,4.45],[X+e*.12,4.02],[X,4.1]];plate(e>0?P.reverse():P,-.4,.4)}}))
  k.piece({birth:.12},()=>{k.use('rust','#7d5a43',()=>{k.cylinder(X,0,-.4,2.5,.68,.68,20,{caps:false});k.cylinder(X,0,-.4,2.5,.63,.63,20,{caps:false})});k.use('flat','#1d1916',()=>k.cylinder(X,0,2.2,2.22,.64,.64,20))
   k.use('paint','#c9942c',()=>{k.lathe([[.71,.35],[1.08,.35],[1.08,.85],[.71,.85]],X,0,0,20);for(const y of [-1.2,1.2]){k.tube([[X,y,.6],[5.9,y,.6]],.1,8);k.tube([[5.9,y,.6],[4.6,y,.6]],.055,8)}k.box(4.35,-1.5,.1,4.6,1.5,.9,'')})})
  // what lies about: spoil, a skip, casings, a finished cage on trestles
  k.piece({birth:.4},()=>k.use('ground','#7b6247',()=>{k.lathe([[2.6,-.1],[1.9,.45],[1.1,.95],[.0001,1.25]],10.6,4.2,0,16);k.lathe([[1.7,-.1],[1.1,.4],[.0001,.7]],8.9,5.6,0,12)}))
  k.piece({birth:.35},()=>{k.use('paint','#5d7d8a',()=>{k.box(5.2,2.7,.05,7.2,2.76,1.1,'');k.box(5.2,4.04,.05,7.2,4.1,1.1,'');k.box(5.2,2.76,.05,5.26,4.04,1.1,'');k.box(7.14,2.76,.05,7.2,4.04,1.1,'')});k.use('ground','#7b6247',()=>k.box(5.26,2.76,.1,7.14,4.04,.92))})
  k.piece({birth:.05},()=>k.use('rust','#7d5a43',()=>{for(const [y,z] of [[-5.2,.62],[-6.5,.62],[-5.85,1.72]]){k.tube([[1,y,z],[4.4,y,z]],.62,14);k.tube([[.9,y,z],[1.02,y,z]],.64,14)}}))
  k.piece({birth:.08},()=>{k.use('timber','#9a8058',()=>{for(const x of [7,10,13])k.box(x-.06,-6.6,0,x+.06,-4.9,.45,'')});k.use('rust','#8d5b3d',()=>{for(const y of [-5.2,-6.3]){for(let q=0;q<8;q++){const a=q/8*2*PI;k.tube([[6.2,y+.48*cos(a),.95+.48*sin(a)],[14,y+.48*cos(a),.95+.48*sin(a)]],.016,4)}for(let x=6.3;x<14;x+=.55)k.tube(Array.from({length:9},(_,q)=>[x,y+.5*cos(q/8*2*PI),.95+.5*sin(q/8*2*PI)]),.01,3)}})})
 })
 return k
}
// ---- temporary works. One set of falsework is reused: it is assembled under each new floor, struck and moved up.
function falsework(ctx,P=PLAN,name='falsework'){
 const {Kit,detail}=ctx,k=new Kit({name,seed:23,detail,style:'drop'}),D=new Line(P,.3,{step:.7}),deck=D.ring(),loc=deck.map(([x,y])=>{const dx=x-O[0],dy=y-O[1];return [dx*cos(Q)+dy*sin(Q),-dx*sin(Q)+dy*cos(Q)]}),H=3.5
 const inCore=(s,t)=>s>LIFT.s0-.3&&s<LIFT.s1+.3&&t>LIFT.t0-.3&&t<LIFT.t1+.3
 // props and bearers, laid out on the grid of the front
 grid(k,0,()=>{
  for(let s=-5.2;s<48;s+=2.4){const b=.02+.3*(s+6)/55
   k.piece({birth:b+.12},()=>k.use('timber','#ab9a7c',()=>{for(const [u,v] of chords(loc,s,0))k.box(s-.05,u+.05,-.57,s+.05,v-.05,-.42,'')}))
   for(let t=.9;t<25;t+=2.4){const [x,y]=at(s,t);if(inCore(s,t)||!within(deck,x,y,.35))continue
    k.piece({birth:b+.004*t,style:'grow',pivot:[s,t,-H]},()=>k.use('paint',(s+t*3|0)%3?'#a8563a':'#8c8f90',()=>{k.cylinder(s,t,-H,-1.7,.032,.032,5,{caps:false});k.cylinder(s,t,-1.75,-.6,.024,.024,5,{caps:false});k.box(s-.07,t-.07,-.6,s+.07,t+.07,-.57,'');k.box(s-.07,t-.07,-H,s+.07,t+.07,-H+.012);k.fine(()=>k.box(s-.05,t-.05,-1.78,s+.05,t+.05,-1.7,''),.6)}))
    // the floor below stays propped until the concrete is strong
    if((s/2.4+t/2.4|0)%2)k.piece({birth:.002,style:'grow',pivot:[s,t,-2*H+.3]},()=>k.use('paint','#8c8f90',()=>k.cylinder(s,t,-2*H+.02,-H-.3,.03,.03,5,{caps:false})))}}
  for(let t=.4;t<25;t+=1.05)for(const [u,v] of chords(loc,t,1))k.piece({birth:.34+.012*t},()=>k.use('timber','#b6a586',()=>k.box(u+.03,t-.035,-.42,v-.03,t+.035,-.32,'')))
 })
 pours(deck).forEach((r,i)=>k.piece({birth:.58+i*.05},()=>k.use('timber','#b19c79',()=>k.prism(r,-.32,-.295,{bottom:true}))))
 // edge boards, guard rail and toe board, bars for the next columns
 const E=new Line(P,.18,{step:.7});for(const q of blank(0,E.len)){const b=E.cut(q.s0,q.s1);k.piece({birth:.72+.1*(q.s0/E.len)},()=>{k.use('timber','#a08d6e',()=>strip(k,b,[[0,-.6],[0,.02],[-.1,.02],[-.1,-.3]]))
  // battens and two walings hold the edge boards against the wet concrete
  k.fine(()=>{const m=max(1,round((q.s1-q.s0)/1.5));k.use('timber','#97825f',()=>{for(let i=0;i<m;i++)post(k,E.get(lerp(q.s0,q.s1,(i+.5)/m)),()=>k.box(-.035,-.055,-.62,.035,0,-.01,'k'))});k.use('timber','#8d7a5b',()=>{for(const z of [-.52,-.17])strip(k,spare(b),[[.055,z],[.105,z],[.105,z+.09],[.055,z+.09]])})},.5)
  k.use('steel','#8f9496',()=>{for(const h of [.55,1.08])k.tube(b.map(p=>spot(p,-.05,h)),.022,4);for(const p of E.even(q.s0,q.s1,2).slice(0,2))post(k,p,()=>k.box(-.024,.03,-.5,.024,.078,1.12))})
  if((q.s0*7|0)%3!==1)k.use('net','#7a9684',()=>{strip(k,b,[[-.03,.06],[-.03,1.02]]);strip(k,b,[[-.045,1.02],[-.045,.06]])})})} // seen from both sides
 COLS.forEach(([x,y],i)=>k.piece({birth:.84+.006*i,style:'grow',pivot:[x,y,-.3]},()=>k.use('rust','#8a5638',()=>{for(let q=0;q<8;q++){const a=q/8*2*PI+.2,w=.05*sin(i*7+q*3);k.tube([[x+.4*cos(a),y+.4*sin(a),-.3],[x+(.4+w)*cos(a),y+(.4+w)*sin(a),1+.18*sin(q*2.3+i)]],.017,3)}for(const h of [.2,.55])k.tube(Array.from({length:7},(_,q)=>[x+.42*cos(q/6*2*PI),y+.42*sin(q/6*2*PI),h]),.009,3)})))
 // mat of bars, stacks of material and a skip on the deck
 grid(k,0,()=>{for(let s=-4;s<46;s+=1.5)for(const [u,v] of chords(loc,s,0))k.piece({birth:.9},()=>k.fine(()=>k.use('rust','#7c4f36',()=>k.box(s-.012,u+.3,-.25,s+.012,v-.3,-.226)),.5));for(let t=1;t<24;t+=1.5)for(const [u,v] of chords(loc,t,1))k.piece({birth:.92},()=>k.fine(()=>k.use('rust','#7c4f36',()=>k.box(u+.3,t-.012,-.226,v-.3,t+.012,-.202)),.5))
  for(const [s,t,n,c] of [[4,9.5,5,'#b19c79'],[21,7.5,4,'#b19c79'],[6,18,3,'#8a5638'],[27,16,4,'#ab9a7c']])k.piece({birth:.95},()=>k.use(c==='#8a5638'?'rust':'timber',c,()=>{for(let i=0;i<n;i++)k.box(s+.04*i,t+.05*(i%2),-.2+.13*i,s+2.4,t+1.15,-.08+.13*i)}))})
 return k
}
// Climbing form on the lift core with the crane's mast standing in the shaft. Its foot is the newest core wall.
const HUB=at((LIFT.s0+LIFT.s1)/2+1.4,(LIFT.t0+LIFT.t1)/2+1.4),MAST=17
function lattice(k,w,z0,z1,step,r){
 for(const [x,y] of [[-w,-w],[w,-w],[w,w],[-w,w]])k.box(x-r,y-r,z0,x+r,y+r,z1,'bt')
 const c=[[-w,-w],[w,-w],[w,w],[-w,w]];for(let z=z0,i=0;z<z1-.1;z+=step,i++)for(let q=0;q<4;q++){const a=c[q],b=c[(q+1)%4],e=min(z1,z+step);k.tube([[...a,z],[...b,z]],r*.55,4);k.tube(i%2?[[...a,z],[...b,e]]:[[...b,z],[...a,e]],r*.5,4)}
}
function climber(ctx){
 const {Kit,detail}=ctx,k=new Kit({name:'climbing form',seed:29,detail,style:'drop'}),{s0,s1,t0,t1}=LIFT
 k.piece({birth:.02},()=>k.use('paint','#c9942c',()=>k.frame(HUB[0],HUB[1],0,41,()=>{lattice(k,.8,-9,MAST,1.9,.075)})))
 grid(k,0,()=>{
  const x0=s0-.12,x1=s1+.12,y0=t0-.12,y1=t1+.12
  k.piece({birth:.55},()=>k.use('paint','#7a6950',()=>{k.box(x0-.06,y0-.06,-.4,x1+.06,y0,3.9,'');k.box(x0-.06,y1,-.4,x1+.06,y1+.06,3.9,'');k.box(x0-.06,y0,-.4,x0,y1,3.9,'');k.box(x1,y0,-.4,x1+.06,y1,3.9,'')}))
  k.piece({birth:.6},()=>k.use('iron','#3f6f8c',()=>{for(let x=x0+.3;x<x1;x+=.9){k.box(x-.05,y0-.2,-.4,x+.05,y0-.06,3.9);k.box(x-.05,y1+.06,-.4,x+.05,y1+.2,3.9)}for(let y=y0+.3;y<y1;y+=.9){k.box(x0-.2,y-.05,-.4,x0-.06,y+.05,3.9);k.box(x1+.06,y-.05,-.4,x1+.2,y+.05,3.9)}for(const z of [.2,1.7,3.2]){k.box(x0-.3,y0-.3,z,x1+.3,y0-.2,z+.12,'');k.box(x0-.3,y1+.2,z,x1+.3,y1+.3,z+.12,'');k.box(x0-.3,y0-.2,z,x0-.2,y1+.2,z+.12,'');k.box(x1+.2,y0-.2,z,x1+.3,y1+.2,z+.12,'')}}))
  for(const [i,z] of [-1.6,2.1].entries())k.piece({birth:.68+i*.06},()=>{
   k.use('timber','#a19174',()=>{k.box(x0-1.3,y0-1.3,z,x1+1.3,y0-.3,z+.05,'');k.box(x0-1.3,y1+.3,z,x1+1.3,y1+1.3,z+.05,'');k.box(x0-1.3,y0-.3,z,x0-.3,y1+.3,z+.05,'');k.box(x1+.3,y0-.3,z,x1+1.3,y1+.3,z+.05,'')})
   k.use('steel','#9aa0a2',()=>{const r=[[x0-1.25,y0-1.25],[x1+1.25,y0-1.25],[x1+1.25,y1+1.25],[x0-1.25,y1+1.25]];for(const h of [.55,1.05])k.tube(r.map(([x,y])=>[x,y,z+h]),.022,4,true);for(let q=0;q<4;q++){const a=r[q],b=r[(q+1)%4],m=5;for(let j=0;j<m;j++)k.box(lerp(a[0],b[0],j/m)-.022,lerp(a[1],b[1],j/m)-.022,z,lerp(a[0],b[0],j/m)+.022,lerp(a[1],b[1],j/m)+.022,z+1.08)}})
   k.use('net','#7a9684',()=>{k.box(x0-1.28,y0-1.29,z+.05,x1+1.28,y0-1.27,z+1.02);k.box(x0-1.29,y0-1.28,z+.05,x0-1.27,y1+1.28,z+1.02)})})
  k.piece({birth:.9,style:'grow',pivot:[s0,t0,3.7]},()=>k.use('rust','#8a5638',()=>{for(let x=s0+.2;x<s1;x+=.45)for(const y of [t0+.15,t1-.15])k.box(x-.013,y-.013,3.5,x+.013,y+.013,4.9+.25*sin(x*9),'b');for(let y=t0+.4;y<t1;y+=.45)for(const x of [s0+.15,s1-.15])k.box(x-.013,y-.013,3.5,x+.013,y+.013,4.9+.25*sin(y*9),'b')}))
 })
 return k
}
// Saddle-jib crane of about 1990, drawn round its own slewing axis with the jib along +x.
function crane(ctx){
 const {Kit,detail}=ctx,k=new Kit({name:'tower crane',seed:31,detail,style:'drop'}),Y='#c9942c'
 const truss=(x0,x1,step,w,h)=>{ // three chords and their lacing
  const c=[[-w,0],[w,0],[0,h]];for(const [y,z] of c)k.tube([[x0,y,z],[x1,y,z]],.055,5);let i=0
  for(let x=x0;x<x1-.1;x+=step,i++){const e=min(x1,x+step),m=(x+e)/2;for(const s of [-w,w]){k.tube([[x,s,0],[m,0,h],[e,s,0]],.026,4)}k.tube(i%2?[[x,-w,0],[e,w,0]]:[[x,w,0],[e,-w,0]],.022,4);k.tube([[x,-w,0],[x,w,0]],.024,4)}}
 k.piece({birth:.02},()=>k.use('paint',Y,()=>{k.cylinder(0,0,0,.5,1.05,1.05,18);k.face(Array.from({length:18},(_,i)=>[1.05*cos(i*PI/9),-1.05*sin(i*PI/9),0]));k.cylinder(0,0,.5,.8,.85,.85,18);k.frame(0,0,0,0,()=>lattice(k,.7,.8,3.2,1.2,.07))}))
 k.piece({birth:.2},()=>{k.use('panel','#d8d5ca',()=>{k.box(.15,-2.25,1.15,1.85,-.95,3.1,'');k.box(.05,-2.35,3.1,1.95,-.85,3.16,'')});k.use('steel','#8b8f90',()=>{k.box(-.8,-2.35,1.05,2,-.7,1.15,'');k.tube([[-.75,-2.3,1.15],[-.75,-2.3,2.15],[.1,-2.3,2.15]],.02,4)});k.glass(.3,1.75,1.75,2.85,{y:-2.27,type:'clear'});k.frame(1.87,-2.2,0,90,()=>k.glass(.05,1.35,1.2,2.95,{y:0,type:'clear'}))})
 k.piece({birth:.3},()=>k.use('paint',Y,()=>{for(const [x,y] of [[-.7,-.7],[-.7,.7],[.7,-.7],[.7,.7]])k.tube([[x,y,3.2],[0,y*.12,8.6]],.06,5);k.tube([[-.45,-.45,5],[.45,-.45,5],[.45,.45,5],[-.45,.45,5]],.03,4,true)}))
 k.piece({birth:.45},()=>k.use('paint',Y,()=>k.frame(0,0,3.2,0,()=>truss(.7,38.2,1.5,.62,1.05))))
 k.piece({birth:.5},()=>{k.use('paint',Y,()=>k.frame(0,0,3.2,0,()=>{for(const y of [-.62,.62])k.box(-12.6,y-.06,0,-.7,y+.06,.22,'');for(let x=-12;x<-1;x+=1.8)k.box(x-.05,-.62,.02,x+.05,.62,.12,'');k.tube([[-12.6,-.62,1.1],[-.7,-.62,1.1]],.022,4);k.tube([[-12.6,.62,1.1],[-.7,.62,1.1]],.022,4)}))
  k.use('concrete','#9b978d',()=>{for(let i=0;i<4;i++)k.box(-12.4+i*.62,-.95,1.5,-11.84+i*.62,.95,4,'')});k.use('iron','#59605f',()=>{k.box(-9,-.5,3.45,-7.2,.5,4.3,'');k.cylinder(-6.4,0,3.5,4.1,.35,.35,10)})})
 k.piece({birth:.7},()=>k.use('steel','#6e7375',()=>{k.tube([[0,0,8.55],[13,0,4.3]],.028,4);k.tube([[0,0,8.55],[27,0,4.3]],.028,4);k.tube([[0,.05,8.55],[-12,.5,3.45]],.028,4);k.tube([[0,-.05,8.55],[-12,-.5,3.45]],.028,4)}))
 k.piece({birth:.85},()=>{const x=21;k.use('iron','#59605f',()=>{k.box(x-.7,-.7,2.95,x+.7,.7,3.12,'');k.tube([[x-.3,0,3],[x-.3,0,-19]],.012,4);k.tube([[x+.3,0,3],[x+.3,0,-19]],.012,4);k.box(x-.4,-.12,-19.7,x+.4,.12,-19,'')})
  k.use('steel','#8b8f90',()=>{k.lathe([[.28,-22.6],[.75,-21.5],[.75,-20.6]],x,0,0,12);k.tube([[x-.7,0,-20.6],[x,0,-19.7],[x+.7,0,-20.6]],.02,4)})})
 k.piece({birth:.95},()=>k.use('lamp','#a01a10',()=>{k.cylinder(0,0,8.65,8.85,.08,.08,8);k.cylinder(38,0,4.35,4.5,.07,.07,8)}))
 return k
}
// Builders' hoist at the end wall by Shan Kwong Road: a mast with its rack tied to every second floor, one cage of sheet and mesh, a ramp and a gate at every landing.
const HOIST=[3.7,3.9]
function hoist(ctx,F){
 const {Kit,detail,site}=ctx,k=new Kit({name:'builders hoist',seed:43,detail,style:'drop'}),V=LEVELS(F),L=new Line(PLAN,FACE,{step:1}),p=L.get(L.c[L.c.length-3][2]+4.06),Y='#b3562e',foot=site.ground(p.x+p.m[0]*1.6,p.y+p.m[1]*1.6,3.8)
 // a landing comes when the floor behind it is poured, the mast stands one length ahead of it
 const born=j=>.985*sat((3.643+.3*(cyc(j)+CYCLE)/1.022-HOIST[0])/(HOIST[1]-HOIST[0])),sec=2.5,top=ROOF+3.6,mx=1.72,my=-1.38,w=.325
 post(k,p,()=>{
  k.piece({birth:.005},()=>{k.use('concrete',CONC2,()=>k.box(-1.7,-2.4,foot-.3,2.3,-.35,foot+.12));k.use('steel','#8d9294',()=>{for(const [x,y] of [[-1.65,-2.35],[.3,-2.35],[2.25,-2.35],[2.25,-.4],[-1.65,-.4]])k.box(x-.03,y-.03,foot+.1,x+.03,y+.03,foot+2.3,'b');for(const h of [.2,1.2,2.26])k.tube([[-1.65,-.4,foot+h],[-1.65,-2.35,foot+h],[2.25,-2.35,foot+h],[2.25,-.4,foot+h]],.02,4)
    k.fine(()=>{for(let x=-1.5;x<2.2;x+=.16)k.box(x-.006,-2.356,foot+.2,x+.006,-2.344,foot+2.25,'bt')},.5)})})
  for(let z=foot+.12,i=0;z<top;z+=sec,i++){const e=min(top,z+sec);let j=0;while(j<V.length-1&&V[j]<z-3)j++
   k.piece({birth:max(.01+.004*i,born(j)-.02)},()=>k.use('paint',Y,()=>k.frame(mx,my,0,0,()=>{const c=[[-w,-w],[w,-w],[w,w],[-w,w]];for(const [x,y] of c)k.box(x-.036,y-.036,z,x+.036,y+.036,e,'bt')
    for(let q=0;q<4;q++){const a=c[q],b=c[(q+1)%4];if(i%2)k.tube([[...a,z+.04],[...b,z+.04]],.022,4);k.tube(i%2?[[...a,z],[...b,e]]:[[...b,z],[...a,e]],.017,4)}k.box(-w-.09,-.03,z,-w-.036,.03,e,'bt')})))}
  for(let j=1;j<V.length;j++){const z=V[j],b=born(j);if(j%2)k.piece({birth:b},()=>k.use('steel','#8d9294',()=>{for(const [x,q] of [[mx-w,.4],[mx+w,2.3],[mx+w,.6]])k.tube([[x,my+w,z-.5],[q,.5,z-.35]],.035,5)}))
   k.piece({birth:b+.004},()=>{k.use('timber','#9c8a68',()=>{k.box(-1.42,-.56,z-.02,1.12,.5,z+.03,'');for(const x of [-1.2,.9])k.box(x-.05,-.54,z-.16,x+.05,.5,z-.02,'')})
    k.use('steel','#9aa0a2',()=>{for(const x of [-1.4,1.1]){k.box(x-.025,-.55,z,x+.025,-.5,z+2.05,'b');for(const h of [.55,1.05])k.tube([[x,-.5,z+h],[x,.05,z+h]],.02,4)}})
    // two leaves of mesh in a tube frame, shut while the cage is elsewhere
    k.use('paint','#a8652f',()=>{for(const x of [-1.34,-.13]){for(const [a,c,d,e] of [[x,.12,x+1.17,.17],[x,1.05,x+1.17,1.09],[x,1.86,x+1.17,1.91],[x,.12,x+.045,1.91],[x+1.125,.12,x+1.17,1.91]])k.box(a,-.545,z+c,d,-.51,z+e,d-a>1?'lr':'');k.fine(()=>{for(let q=.21;q<1.1;q+=.19)k.box(x+q-.007,-.534,z+.15,x+q+.007,-.52,z+1.88,'kbt')},.5)}})})}
  // the cage waits at the sixth floor
  const z=V[5]+.02;k.piece({birth:born(5)+.03},()=>{const x0=-1.55,x1=1.24,y0=-2.02,y1=-.62
   k.use('paint',Y,()=>{for(const [x,y] of [[x0,y0],[x1,y0],[x1,y1],[x0,y1]])k.box(x-.04,y-.04,z-.1,x+.04,y+.04,z+2.5,'');for(const h of [-.1,2.42]){k.box(x0,y0-.03,z+h,x1,y0+.03,z+h+.1,'');k.box(x0,y1-.03,z+h,x1,y1+.03,z+h+.1,'')}k.box(x1+.04,-1.7,z+.3,x1+.16,-1.06,z+2.2,'')})
   k.use('panel','#c3b27a',()=>{k.box(x0+.04,y0-.012,z,x1-.04,y0+.012,z+1.15,'');k.box(x0-.012,y0+.04,z,x0+.012,y1-.04,z+1.15,'');k.box(x1-.012,y0+.04,z,x1+.012,y1-.04,z+1.15,'')});k.use('steel','#7f8586',()=>{k.box(x0,y0,z-.06,x1,y1,z,'');k.box(x0-.05,y0-.05,z+2.5,x1+.05,y1+.05,z+2.55,'')
    k.fine(()=>{for(let x=x0+.22;x<x1;x+=.22)k.box(x-.006,y0-.006,z+1.15,x+.006,y0+.006,z+2.42,'bt');for(const x of [x0,x1])for(let y=y0+.22;y<y1;y+=.22)k.box(x-.006,y-.006,z+1.15,x+.006,y+.006,z+2.42,'bt')},.5)
    for(const h of [.5,1])k.tube([[x0,y0,z+2.55+h],[x1,y0,z+2.55+h],[x1,y1,z+2.55+h],[x0,y1,z+2.55+h]],.018,4,true);for(const [x,y] of [[x0,y0],[x1,y0],[x1,y1],[x0,y1]])k.box(x-.018,y-.018,z+2.5,x+.018,y+.018,z+3.56,'b')})
   k.use('iron','#4d5456',()=>{k.box(x1-.75,-1.72,z+2.55,x1-.1,-1.1,z+2.95,'');k.cylinder(x1-.42,-1.4,z+2.95,z+3.2,.16,.16,10)})})
 })
 return k
}
// Where a scaffold on this tower can begin: over the roofs of the podium and of the Central Block, elsewhere just under the soffit.
export const footing=(x,y)=>x>3.4?(y<-4.8||y>1.5?35.1:30.22):x>-3.7||y<-16.9&&x>-17.4?17.8:x>-29.2&&y<-16?16.75:15.1
// Bamboo scaffold on steel brackets, tied to the front and lashed at every crossing, with patches of green net.
function scaffold(ctx,F){
 const {Kit,detail,rng}=ctx,k=new Kit({name:'bamboo scaffold',seed:37,detail,style:'grow'}),r=rng(371),L=new Line(PLAN,FACE,{step:.6}),s0=L.near(...at(-2.46,7.5)),s1=L.c[6][0],zb=15.1,zt=TOP+.9,out=[.62,1.4] // the inner row also clears the fins of the glass that climbs behind it in 2005
 const birth=z=>.02+.9*(z-zb)/(zt-zb),pole='#b8a985',N=round((s1-s0)/1.52),b=L.even(s0,s1,N),rows=round((zt-zb)/1.75),dz=(zt-zb)/rows,low=b.map(p=>footing(...spot(p,1,0))),on=(j,n,z)=>b.slice(j,min(N,j+n)+1).filter((_,i)=>z>low[j+i]+.1)
 k.use('steel','#7d8183',()=>b.forEach((p,j)=>k.piece({birth:birth(low[j])-.012,style:'drop'},()=>post(k,p,()=>{const z=low[j];if(z>30)k.box(-.14,-1.55,z-.05,.14,-.45,z,'');else k.box(-.05,-1.55,z-(z<16?.12:.2),.05,.2,z,'');if(z<16)k.tube([[0,0,z-1.3],[0,-1.5,z-.1]],.03,4)}))))
 // standards in overlapping lengths: each begins on its bracket, the first ones are cut so that no two neighbours are joined at one height
 b.forEach((p,j)=>{for(const [i,o] of out.entries()){for(let z=low[j]-.02,q=0,l=6.9-1.6*((j*2+i)%3);z<zt-.5;z+=l-.6,l=6.9,q++){const e=min(zt+.25*r(),z+l),w=.03+.012*r(),dx=.03*(q%2?1:-1),y0=-o+.04*(r()-.5);if(i&&detail<.5)continue;k.piece({birth:birth(z)},()=>k.use('bamboo',r()<.3?'#9c8d6c':pole,()=>post(k,p,()=>k.tube([[dx,y0,z],[dx+.03*(r()-.5),y0+.03*(r()-.5),e]],w,5))))}}})
 // ledgers, ties and braces
 for(let i=0;i<=rows;i++){const z=zb+.35+i*dz;if(z>zt)break
  for(let j=0;j<N;j+=4)k.piece({birth:birth(z)+.01},()=>k.use('bamboo',r()<.3?'#a39470':pole,()=>{for(const o of i%2?out:[out[1]]){const q=on(j,4,z);if(q.length>1)k.tube(q.map(p=>spot(p,o+.06,z+.05*(r()-.5))),.032,4)}}))
  // nylon lashings where poles and ledgers cross
  if(detail>.45)for(let j=0;j<=N;j+=4)k.piece({birth:birth(z)+.014},()=>k.fine(()=>k.use('flat','#26282a',()=>{for(const p of on(j,3,z))post(k,p,()=>k.box(-.05,-out[1]-.095,z-.045,.05,-out[1]+.04,z+.05,'btlr'))}),.45))
  for(let j=i%2;j<=N;j+=2)if(z>low[j])k.piece({birth:birth(z)+.012},()=>k.use('bamboo','#ab9c78',()=>post(k,b[j],()=>k.tube([[.05,-1.57,z+.06],[.05,j%4?-.5:-.02,z+.08]],.026,4))))
  if(i%3===0)for(let j=(i/3%2)*3;j<N-3;j+=6)if(z>max(low[j],low[j+3]))k.piece({birth:birth(z)+.02},()=>k.use('bamboo','#ab9c78',()=>k.tube([spot(b[j],out[1]+.1,z),spot(b[j+3],out[1]+.1,min(zt,z+dz*3))],.028,4)))}
 for(let i=0;i<rows-2;i+=2)for(let j=0;j<N;j+=4)if(r()<.17){const z=zb+.35+i*dz,q=on(j,4,z);if(q.length>2)k.piece({birth:birth(z)+.03},()=>k.use('net',r()<.5?'#86a08e':'#93a59a',()=>{
   // tied at every pole and every lift, it bellies out between them and hangs unevenly at the foot
   const m=q.length-1,f=r()*9,h=2*dz,g=.18+.25*r();drape(k,m*3,detail<.6?4:6,(u,v)=>{const e=min(m-1,u*m|0),t=u*m-e,a=q[e],c=q[e+1],w=sin(PI*t),y=abs(sin(2*PI*v)),o=out[1]+.12+.13*w*(.35+.65*y)+.03*sin(u*23+v*7+f),d=v<.01?-g*(.6+.4*sin(u*11+f))*(.5+.5*w):v>.99?-.1*w:0;return [lerp(a.x,c.x,t)+lerp(a.m[0],c.m[0],t)*o,lerp(a.y,c.y,t)+lerp(a.m[1],c.m[1],t)*o,z+h*v+d]})
  }))}
 // working platforms of planks
 for(let i=1;i<rows;i+=4)for(let j=0;j<N;j+=4){const q=on(j,4,zb+.3+i*dz);if(q.length>2)k.piece({birth:birth(zb+i*dz)+.015},()=>k.use('timber','#a0927c',()=>strip(k,q,[[out[0]+.05,zb+.46+i*dz],[out[1]-.05,zb+.46+i*dz],[out[1]-.05,zb+.5+i*dz],[out[0]+.05,zb+.5+i*dz]])))}
 return k
}
// ---- 2007: the white wall leaves from below, the lowest wards in summer, the others in autumn, a storey or so ahead of the new glass.
// Boards and rails close the open floors behind it, so that the hospital inside could go on working.
const stripAt=z=>z<36.6?6.432+(z-16)*.0105:6.735+(z-36.5)*.0043,stripped=p=>p<6.432?0:p<6.735?min(36.6,16+(p-6.432)/.0105):36.5+(p-6.735)/.0043,BOARDS=[6.42,6.93]
const PEEL=`uniform vec4 uPeel; // height reached, depth of the zone at work, how far a panel is swung out, share of the parapet that has gone
void displace(inout vec3 p,inout vec3 n){
#ifdef ASSEMBLED
 float r=fract(sin(dot(aPiece.xz,vec2(12.9898,78.233)))*43758.5453),k=aPiece.y>${(ROOF-.3).toFixed(2)}?clamp(uPeel.w*1.5-r*.5,0.,1.):clamp((uPeel.x-aPiece.y-r*.8)/uPeel.y,0.,1.);
 if(k<=0.)return;if(k>=1.){p=aPiece.xyz;return;}
 vec2 o=aPiece.xz-uCentre.xy;o/=max(length(o),.01);p=aPiece.xyz+(p-aPiece.xyz)*(1.-smoothstep(.7,1.,k))+vec3(o.x,-.3,o.y)*k*k*uPeel.z;
#endif
}`
function peeling(engine,k){
 const b=k.build(engine,{probe:false,cast:false}),peel={value:new T.Vector4(0,2.2,1.6,0)},o={uniforms:{...b.uniforms,uPeel:peel},vertex:PEEL},solid=engine.material({name:'solid',assembled:true,...o}),glass=glassMaterial(engine,o)
 let first=true;b.group.traverse(m=>{if(m.material?.name==='solid'){m.material=solid.main;if(first)engine.shadows.add(m,solid.depth,m.geometry);first=false}else if(m.material?.name==='glass')m.material=glass.main})
 b.peel=peel.value;return b
}
function boards(ctx,F){
 const {Kit,detail,rng}=ctx,k=new Kit({name:'recladding boards',seed:41,detail,style:'pop'}),r=rng(77),V=LEVELS(F),when=z=>1.05*(stripAt(z)+.012-BOARDS[0])/(BOARDS[1]-BOARDS[0])
 for(let j=0;j<V.length-1;j++){const L=new Line(planOf(j),1.5,{step:.9}),E=new Line(planOf(j),.62,{step:.9}),z0=V[j]+.01,z1=min(V[j+1]-.29,z0+3.3),b=min(.985,when(z0))
  for(const q of blank(0,L.len)){const w=L.cut(q.s0,q.s1);k.piece({birth:b+.012*r()},()=>{k.use('panel',r()<.25?'#b4ae9b':r()<.4?'#c6c6bf':'#d0cdc3',()=>strip(k,w,[[0,z0],[0,z1]]));k.fine(()=>k.use('timber','#a29277',()=>{for(const p of L.even(q.s0,q.s1,4).slice(1,4))post(k,p,()=>k.box(-.03,-.05,z0,.03,0,z1,'kbt'))}),.3)})}
  for(const q of blank(0,E.len)){const w=E.cut(q.s0,q.s1);k.piece({birth:b+.012*r()},()=>k.use('steel','#a3a7a8',()=>{for(const h of [.5,1.05])k.tube(w.map(p=>spot(p,0,z0+h)),.021,3);for(const p of E.even(q.s0,q.s1,2).slice(0,2))post(k,p,()=>k.box(-.022,-.022,z0,.022,.022,z0+1.08))}))}
 }
 return k
}
// ---- together
export async function build(ctx){
 const {engine,S,site,detail,person}=ctx,F=site.TOWER.floors.map((z,i)=>i?z+UP:z),V=LEVELS(F),stands=site.stands
 const kits=[...frame(ctx,F),(await breathe(),skin(ctx,F)),(await breathe(),roofWorks(ctx)),piling(ctx),falsework(ctx),climber(ctx),crane(ctx),(await breathe(),scaffold(ctx,F)),boards(ctx,F),falsework(ctx,WIDE,'falsework, foot'),hoist(ctx,F)]
 const built=[];for(const k of kits){await breathe();built.push(k.name==='phase one skin'?peeling(engine,k):k.build(engine,{probe:false}))}
 const [body,wards,white,top,rig,deck,climb,jib,cane,open,deck0,lift]=built
 const hub=S(HUB[0],HUB[1],0);jib.group.position.copy(hub)
 // gang at the piling rig, then workers on every third floor while it is the top one, and on the roof at the end
 const when=j=>3.64+.3*cyc(j)
 for(let j=2;j<16;j+=2)[[4,3.5,20],[11,8,140],[21,4,300],[15,11,80]].forEach(([s,t,f],i)=>{if((i+j)%2)return;const [x,y]=at(s+(j%3),t);person?.('worker2000',x,y,V[j]+.02,{face:f+j*20,from:when(j)+.3*CYCLE*.95,to:when(j+1)+.3*CYCLE*.5})})
 for(const [x,y,f] of [[-19.2,-11.2,-40],[-18.6,-14.6,60],[-15.2,-13.9,150],[-13.6,-17.4,100],[-23.4,-15.2,-20]])person?.('worker2000',x,y,7.1,{face:f,from:3.662,to:3.681})
 for(const [s,t,f] of [[9,10.5,30],[23,9,200],[7,4,120]]){const [x,y]=at(s,t);person?.('worker2000',x,y,ROOF+.05,{face:f,from:3.9,to:3.96});person?.('worker2000',x,y,ROOF+.05,{face:f+90,from:5.645,to:5.76})}
 const spread={spread:.022,lift:4},panels={spread:.05,lift:1},strip2={spread:.05,lift:5},quick={spread:.12,lift:2.5},slow={spread:.06,lift:6}
 return {name:'tower1',tris:built.reduce((n,b)=>n+b.tris,0),lights:[],builds:kits.map((k,i)=>[k.name,built[i].tris]),parts:{body,white,top,rig,deck,climb,jib,cane,open},
  anchors:{phase1Roof:[...at(12.9,9),ROOF],wardFloor:[...at(11,-.1),F[7]+1.6],roofEdge:[...at(12,.2),TOP],pilotis:[...at(2.3,4.4),8],soffit:[...at(2.3,4.4),16.1],crane:[...HUB,ROOF+MAST],columns:COLS.map(c=>[...c]),feet:FOOT.map(c=>[...c]),core:[at(LIFT.s0,LIFT.t0),at(LIFT.s1,LIFT.t0),at(LIFT.s1,LIFT.t1),at(LIFT.s0,LIFT.t1)]},
  update({p,time}){
   const a=stands(p,'phase1'),q=a*(1+spread.spread);body.set(a,spread);wards.set(p<7?a:0,spread);white.set(p<4.6?stands(p,'phase1Skin'):p<6.9?1:0,panels);white.peel.x=stripped(p);white.peel.w=site.span(p,[5.787,5.815])
   // the floor being made: assembled, poured, struck, then everything jumps to the next level
   const n=V.length-1,j=min(n,floor((q-.22)/CYCLE)+1),f=(q-cyc(j))/CYCLE,up=p<4&&q>.2&&q<cyc(n)+CYCLE
   for(const [d,use] of [[deck,j>5],[deck0,j<6]])if(up&&j>=1&&use){const h=V[j]-V[j-1];d.set(f<.55?sat(f/.52):f<.9?1:1-sat((f-.9)/.1),quick);d.group.position.y=V[j];d.group.scale.y=h/3.5}else d.set(0)
   rig.set(p<4?site.span(p,[3.654,3.665])*(1-site.span(p,[3.676,3.687])):0,{spread:.8,lift:2})
   // core form and crane climb a storey ahead of the slabs
   if(p<4&&q>.1){const i=max(1,min(n,j)),z=q<.22?lerp(8,V[0],ease((q-.1)/.1)):lerp(V[i-1],V[i],ease(f/.4)),gone=1-sat((p-3.925)/.02),y=min(z,V[n]);climb.set((q>cyc(n)+CYCLE*.9?.42:1)*sat((q-.1)/.05)*gone,quick);climb.group.position.y=y
    jib.set(sat((q-.13)/.06)*(1-sat((p-3.915)/.02)),slow);jib.group.position.y=y+MAST;jib.group.rotation.y=.55+.9*sin(p*61)+.35*sin((time||0)*.09)}
   else{climb.set(0);jib.set(0)}
   lift.set(p<4?site.span(p,HOIST)*(1-site.span(p,[3.905,3.93])):0,{spread:.03,lift:2.5})
   // bamboo twice: for the tiling, and again from June 2006 to May 2007 to carry the nets below the new storeys
   cane.set(p<4?site.span(p,[3.76,3.905])*(1-site.span(p,[3.915,3.972])):site.span(p,[5.745,5.795])*(1-site.span(p,[6.325,6.42])),quick)
   // the roof was cleared before the first steel was landed on it
   top.set(p<4.6?site.span(p,[3.9,3.965]):1-site.span(p,[5.52,5.595]),quick)
   open.set(p<6.98?site.span(p,BOARDS):0,strip2)
  }}
}
