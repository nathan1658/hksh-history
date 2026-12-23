// The hospital's first buildings: the garden house of the former Happy Retreat, where it opened in September 1922, what
// stood behind it and the four private wards of 1928.
//
// Sizes come from two solved photographs (about 1920 and 1931). The founders' picture of 1922 gave the brickwork, the
// balusters and the slender awning poles, the landslide picture of June 1925 the hoods over the upper arches. The view
// from the racecourse of 1958 shows the house cut back to its two left-hand bays under a flat roof shelter, with a plain
// white block where the tiled pavilion had been, so both changes are placed before that date. What no picture shows
// (rooms, hill side, most of the wards) is a plain guess for the period.
//
// House frame: x 0-17.4 along the garden front, y into the house, z above the garden.
import {PI,sin,cos,min,max,hypot,mix,sat,rng} from '../engine/util.js'
import {MAT} from '../engine/surface.js'

const W=17.4,D=14,CUT=6.55,THK=.45,IN=2.6,STONE=3.03 // front, depth, end of the part that lasted, arcade wall, inner wall, end of the stone return
const BAYS=[[.75,2.92],[3.61,5.86],[6.55,8.45],[9.15,11.05],[11.75,13.89],[14.58,16.7]]
const LOW={foot:2.27,floor:2.29,sill:2.6,ped:2.8,rail:3.07,neck:4.1,cap:4.38,spring:4.3,crown:5,top:6.09,key:5.5,ceil:6.16}
const UPP={foot:6.41,floor:6.54,sill:6.67,ped:6.86,rail:7.12,neck:8.2,cap:8.47,spring:8.4,crown:9.14,top:10.1,key:9.58,ceil:9.96}
const ROOFZ=10.35,PARAPET=11.02
const WALL='#dcd5c4',TRIM='#e8e2d5',ARCHI='#cfc7b5',INNER='#b4a991',DIM='#6d6657',DADO='#7f8475',MORTAR='#b3aa9a',STEP='#a8a396',ROOF='#6d5f55',RIDGE='#bdb4a4'
// Brick, tiles whose rolls are set in lime (they show as pale ribs in every photograph), and Canton paving tiles.
const BRICK=['#958578','#9d8e7f','#88776b','#a59687','#7c6d62','#978979'],BURNT='#66594e',ROOFS=['#a69b8b','#988d7d','#b1a696','#8d8273','#a0927f'],TILES=['#97796a','#8b6d5f','#a08474','#806358']
const LEAF='#70775f',SASH='#d9d2c2',PIPE='#5e5d59',POLE='#cfc8b9',IRON='#3b3c3a',BOARD='#b3aa97',CANE='#a5957b',TIMBER='#8c8880',BLIND='#979184'
// When the parts stand, on the page's phase axis. The first three are in site.js; these are this house's own changes.
const TIME={boards:[.004,.02],sign:[.014,.04],signOff:[1.24,1.3],awning:[.014,.046],hoods:[.35,.5],later:[1.17,1.28],cut:[2.66,2.8],pavilion:[2.26,2.31],block:[2.31,2.43]}

// ---------- shapes the kit does not have
const arc=h=>{const w=h.b-h.a,s=h.c-h.s,m=(h.a+h.b)/2;if(s<.01)return {m,flat:true};const r=(w*w/4+s*s)/(2*s);return {m,r,A:Math.asin(min(1,w/2/r)),o:h.c-r}}
const loop=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]
// Daylight fades towards the back of a verandah, but the renderer lights a wall there like one outside. What stands under
// such a roof is therefore painted darker, corner by corner: f(x,y,z) in the present frame is the light that is left.
function shaded(k,f,fn){
 const from=k.all.map(b=>b.n),[ux,uy,vx,vy,ox,oy,oz]=k.m;fn();k.all.forEach((b,i)=>{for(let v=from[i];v<b.n;v++){
  const c=v*4;if(b!==k.glassB&&(b.tint[c+3]===MAT.glow||b.tint[c+3]===MAT.lamp))continue
  const X=b.pos[v*3]-ox,Y=-b.pos[v*3+2]-oy,q=Math.sqrt(f(X*ux+Y*uy,X*vx+Y*vy,b.pos[v*3+1]-oz));for(let j=0;j<3;j++)b.tint[c+j]*=q}})
}
// Share of light in a room open at its front: deep metres to the back wall, floor at z0, ceiling at z1.
const dusk=(deep,z0,z1,k=1)=>(x,y,z)=>{const d=sat(y/deep),v=sat((z-z0)/(z1-z0));return min(1,k*mix(mix(.82,.46,d),mix(.36,.2,d),v))}
const sorted=a=>[...new Set(a)].sort((p,q)=>p-q)
// A wall with arched or square openings {a,b,z,s,c} (sides, sill, springing, crown): both faces, jambs and soffits. Every
// pier and every arch is its own piece, so the wall goes up, and comes down, the way masonry does. born(x,over) times them.
function pierced(k,x0,x1,z0,z1,holes,{y=0,t=THK,n=18,born=()=>undefined,end='',back}={}){
 const Y=y+t,rect=(a,b,c,d)=>{if(b-a<1e-3||d-c<1e-3)return;k.face([[a,y,c],[b,y,c],[b,y,d],[a,y,d]]);k.use(back&&'limewash',back,()=>k.face([[b,Y,c],[a,Y,c],[a,Y,d],[b,Y,d]]))}
 const e=[x0,...holes.flatMap(h=>[h.a,h.b]),x1]
 for(let i=0;i<=holes.length;i++){
  const a=e[2*i],b=e[2*i+1],L=holes[i-1],R=holes[i];if(b-a<1e-3)continue
  k.piece({birth:born((a+b)/2,0),style:'grow'},()=>{
   const q=sorted([z0,...[L,R].filter(Boolean).flatMap(h=>[h.z,h.s]),z1]).filter(v=>v>=z0&&v<=z1);for(let j=0;j<q.length-1;j++)rect(a,b,q[j],q[j+1])
   if(R)k.face([[b,y,R.z],[b,Y,R.z],[b,Y,R.s],[b,y,R.s]])
   if(L)k.face([[a,Y,L.z],[a,y,L.z],[a,y,L.s],[a,Y,L.s]])
   if(!R&&end.includes('r'))k.face([[b,y,z0],[b,Y,z0],[b,Y,z1],[b,y,z1]])
   if(!L&&end.includes('l'))k.face([[a,Y,z0],[a,y,z0],[a,y,z1],[a,Y,z1]])
  })
 }
 for(const h of holes){
  const g=arc(h)
  if(h.z-z0>1e-3)k.piece({birth:born(g.m,0),style:'grow'},()=>{rect(h.a,h.b,z0,h.z);const z=h.z-.006;k.face([[h.a,y,z],[h.b,y,z],[h.b,Y,z],[h.a,Y,z]])}) // just under the sill, never in its plane
  k.piece({birth:born(g.m,1),style:'grow'},()=>{
   if(g.flat){rect(h.a,h.b,h.c,z1);k.face([[h.a,Y,h.c],[h.b,Y,h.c],[h.b,y,h.c],[h.a,y,h.c]]);return}
   for(let i=0;i<n;i++){
    const q=-g.A+2*g.A*i/n,r=-g.A+2*g.A*(i+1)/n,a=[g.m+g.r*sin(q),g.o+g.r*cos(q)],b=[g.m+g.r*sin(r),g.o+g.r*cos(r)]
    k.face([[a[0],y,a[1]],[b[0],y,b[1]],[b[0],y,z1],[a[0],y,z1]]);k.use(back&&'limewash',back,()=>k.face([[b[0],Y,b[1]],[a[0],Y,a[1]],[a[0],Y,z1],[b[0],Y,z1]]))
    k.face([[a[0],y,a[1]],[a[0],Y,a[1]],[b[0],Y,b[1]],[b[0],y,b[1]]],{normals:[[-sin(q),0,-cos(q)],[-sin(q),0,-cos(q)],[-sin(r),0,-cos(r)],[-sin(r),0,-cos(r)]]})
   }
  })
 }
}
// Moulding that follows an arch. profile: [outwards from the edge of the opening, out of the wall]; its feet run straight down to drop.
function archivolt(k,h,profile,{y=0,n=22,drop}={}){
 const g=arc(h),q=Array.from({length:n+1},(_,i)=>-g.A+2*g.A*i/n),P=(a,[d,o])=>[g.m+(g.r+d)*sin(a),y-o,g.o+(g.r+d)*cos(a)],F=(a,p)=>{const v=P(a,p);v[2]=min(v[2],drop);return v}
 k.one(()=>{for(let j=0;j<profile.length-1;j++){
  const a=profile[j],b=profile[j+1],l=hypot(b[0]-a[0],b[1]-a[1]);if(l<1e-5)continue;const R=-(b[1]-a[1])/l,O=(b[0]-a[0])/l,N=a=>[R*sin(a),-O,R*cos(a)]
  for(let i=0;i<n;i++)k.face([P(q[i],a),P(q[i+1],a),P(q[i+1],b),P(q[i],b)],{normals:[N(q[i]),N(q[i+1]),N(q[i+1]),N(q[i])]})
  if(drop!==undefined){k.face([F(q[0],b),F(q[0],a),P(q[0],a),P(q[0],b)]);k.face([F(q[n],a),F(q[n],b),P(q[n],b),P(q[n],a)])}
 }})
}
function keystone(k,m,z0,z1,{w0=.21,w1=.31,o0=.085,o1=.115}={}){
 const a=w0/2,b=w1/2;k.one(()=>{
  k.face([[m-a,-o0,z0],[m+a,-o0,z0],[m+b,-o1,z1],[m-b,-o1,z1]]);k.face([[m-a,0,z0],[m-a,-o0,z0],[m-b,-o1,z1],[m-b,0,z1]]);k.face([[m+a,-o0,z0],[m+a,0,z0],[m+b,0,z1],[m+b,-o1,z1]])
  k.face([[m-a,.02,z0],[m+a,.02,z0],[m+a,-o0,z0],[m-a,-o0,z0]]);k.box(m-b-.02,-o1-.02,z1-.012,m+b+.02,0,z1+.035,'k')})
}
// Block with a different size at top and bottom.
function frustum(k,x,y,z0,z1,a0,b0,a1,b1,{top=true,bottom=false}={}){
 const p=[[-1,-1],[1,-1],[1,1],[-1,1]],A=p.map(([s,t])=>[x+s*a0,y+t*b0,z0]),B=p.map(([s,t])=>[x+s*a1,y+t*b1,z1])
 k.one(()=>{for(let i=0;i<4;i++){const j=(i+1)%4;k.face([A[i],A[j],B[j],B[i]])}if(top)k.face(B);if(bottom)k.face([...A].reverse())})
}
const ball=(k,x,y,z,r,n=10)=>k.lathe(Array.from({length:7},(_,i)=>[r*sin(PI*i/6)+(i%6?0:1e-5),z-r*cos(PI*i/6)]),x,y,0,n)
// Flat piece of any shape seen from both sides.
const sheet=(k,pts,t=0)=>k.one(()=>{k.face(pts);k.face([...pts].reverse().map(p=>[p[0],p[1]+t,p[2]]))})
// Brick by brick, because a wall filmed from four metres needs real courses: English bond, 8 mm proud of the mortar.
// free(z0,z1) gives the stretches of wall that are brick at that height.
function bricks(k,z0,z1,free,{y=0,seed=5,L=.225,H=.075,J=.011,every=2}={}){
 if(k.detail<.6)return;const r=rng(seed)
 k.fine(()=>{for(let j=0,z=z0;z<z1-.02;j++,z+=H){
  const top=min(z+H-J,z1),head=j%every===every-1,l=head?(L-J)/2:L,off=head?.03:Math.floor(j/every)%2*.059,p=l+J
  for(const [a,b] of free(z,top))for(let i=Math.floor((a-off)/p);i*p+off<b;i++){const u=max(a,i*p+off),v=min(b,i*p+off+l);if(v-u>.02)k.face([[u,y,z],[v,y,z],[v,y,top],[u,y,top]],{tint:r()<.06?BURNT:r.pick(BRICK)})}
 }})
}
// How far an opening pushes a course of bricks aside: its own half-width, then the skewback and the back of its arch.
// h.n is the number of brick rings; a square opening keeps room for its stucco surround instead.
const back=h=>arc(h).r+.006+h.n*.118
function gap(h,z){
 const w=(h.b-h.a)/2,g=arc(h);if(g.flat)return z>h.z-.1&&z<h.c+.1?w+.1:0;const R=back(h),q=z-g.o
 return z<h.z||q>R?0:z<h.s?w+.004:(q<R*cos(g.A)?q*Math.tan(g.A):Math.sqrt(R*R-q*q))+.004
}
const courses=(a,b,holes)=>(z0,z1)=>{const r=[];let x=a;for(const h of holes){const w=gap(h,(z0+z1)/2),m=(h.a+h.b)/2;if(w){r.push([x,m-w]);x=m+w}}r.push([x,b]);return r}
// Ring courses of a brick arch: headers standing on the curve.
function ringCourses(k,h,{y=0,seed=9}={}){
 const g=arc(h),r=rng(seed);k.fine(()=>{for(let i=0;i<h.n;i++){
  const a=g.r+.006+i*.118,b=a+.107,n=Math.round(2*g.A*a/.083),d=.0055/a
  for(let j=0;j<n;j++){const u=-g.A+2*g.A*j/n+d,v=-g.A+2*g.A*(j+1)/n-d,P=(q,t)=>[g.m+t*sin(q),y,g.o+t*cos(q)];k.face([P(u,a),P(v,a),P(v,b),P(u,b)],{tint:r.pick(BRICK)})}
 }})
}
// One roof slope of half-round tiles. e0,e1: the eave, left to right seen from outside; t0,t1: the top edge above it.
// lay: [first,last] turn of the rows, so that a roof can be seen being tiled.
function tiled(k,e0,e1,t0,t1,{pitch=.215,r=.052,seed=3,lay,tint=ROOF}={}){
 const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],d=sub(e1,e0),L=hypot(...d),U=d.map(v=>v/L),q=sub(t0,e0),la=dot(q,U),up=q.map((v,i)=>v-U[i]*la),h=hypot(...up),V=up.map(v=>v/h)
 const N=[U[1]*V[2]-U[2]*V[1],U[2]*V[0]-U[0]*V[2],U[0]*V[1]-U[1]*V[0]],lb=dot(sub(t1,e0),U),at=(u,v,o=0)=>[0,1,2].map(i=>e0[i]+U[i]*u+V[i]*v+N[i]*o),g=.24/pitch,R=rng(seed)
 k.use('rooftile',tint,()=>{
  const pts=lb-la<.01?[[0,0],[L,0],[la,h]]:[[0,0],[L,0],[lb,h],[la,h]]
  k.piece({birth:lay?.[0],style:lay?'show':k.style},()=>k.face(pts.map(([u,v])=>at(u,v)),{uv:pts.map(([u,v])=>[u*g,v])}))
  if(k.detail<.5)return
  const n=Math.floor(L/pitch);for(let i=0;i<n;i++){
   const u=(i+.5)*L/n,v=min(h,u<la?h*u/la:u>lb?h*(L-u)/(L-lb):h)-.03,col=R.pick(ROOFS);if(v<.08)continue
   const S=[0,1,2,3,4].map(j=>{const a=j*PI/4,c=cos(a)*r,s=sin(a)*r;return {p:at(u+c,-.03,s),q:at(u+c,v,s),n:[0,1,2].map(m=>U[m]*cos(a)+N[m]*sin(a)),w:(u+c)*g}})
   k.piece({birth:lay&&lay[0]+(lay[1]-lay[0])*(i+.3+R()*.7)/n,style:lay?'pop':k.style},()=>{for(let j=0;j<4;j++){const a=S[j],b=S[j+1];k.face([a.p,a.q,b.q,b.p],{normals:[a.n,a.n,b.n,b.n],uv:[[a.w,0],[a.w,v],[b.w,v],[b.w,0]],tint:col})}k.face(S.map(s=>s.p),{tint:col})})
  }
 })
}
// Hipped roof of four such slopes with lime-pointed ridge and hips.
function hipped(k,x0,y0,x1,y1,z,rise,o={}){
 const w=min(x1-x0,y1-y0)/2,long=x1-x0>y1-y0,mx=(x0+x1)/2,my=(y0+y1)/2,A=long?[x0+w,my,z+rise]:[mx,y0+w,z+rise],B=long?[x1-w,my,z+rise]:[mx,y1-w,z+rise],c=[[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]]
 const S=long?[[0,1,A,B],[1,2,B,B],[2,3,B,A],[3,0,A,A]]:[[0,1,A,A],[1,2,A,B],[2,3,B,B],[3,0,B,A]];S.forEach(([i,j,a,b],n)=>tiled(k,c[i],c[j],a,b,{...o,seed:n+3}))
 k.piece({birth:o.lay&&o.lay[1]+.02,style:o.lay?'show':k.style},()=>k.use('limewash',RIDGE,()=>{const up=p=>[p[0],p[1],p[2]+.03];k.tube([up(A),up(B)],.1,7);for(const [i,p] of long?[[0,A],[3,A],[1,B],[2,B]]:[[0,A],[1,A],[2,B],[3,B]])k.tube([up(c[i]),up(p)],.085,6);ball(k,...up(A),.13,8);ball(k,...up(B),.13,8)}))
}
const shutter=(k,x,z,w,h,y=-.062)=>k.use('paint',LEAF,()=>{const m=h*.46,o={y,deep:.042,pitch:.072,stile:.055};k.louvre(x,z,w,m,o);k.louvre(x,z+m,w,h-m,o)})
// Shutter hung at x, side -1 or 1 of its window, turned deg from the wall; past a few degrees its back shows too.
const leaf=(k,x,side,z,w,h,deg)=>k.frame(x,-.025,0,-side*deg,()=>{shutter(k,side<0?-w:0,z,w,h,-.045);if(deg>12)k.frame(side<0?0:w,0,0,180,()=>shutter(k,0,z,w,h,.004))})
// Quarry tiles laid square, each with its own burn.
function quarry(k,x0,y0,x1,y1,z,{size=.305,seed=4,tints=TILES}={}){
 const r=rng(seed),nx=max(1,Math.round((x1-x0)/size)),ny=max(1,Math.round((y1-y0)/size)),dx=(x1-x0)/nx,dy=(y1-y0)/ny
 k.one(()=>k.use('concrete',tints[0],()=>{for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)k.face([[x0+i*dx,y0+j*dy,z],[x0+i*dx+dx,y0+j*dy,z],[x0+i*dx+dx,y0+j*dy+dy,z],[x0+i*dx,y0+j*dy+dy,z]],{tint:r.pick(tints)})}))
}

// ---------- parts of the garden front
const HANDRAIL=[[-.12,0],[.12,0],[.15,.028],[.15,.09],[.12,.13],[-.12,.13],[-.15,.09],[-.15,.028],[-.12,0]]
const BALUSTER=[[.06,0],[.06,.035],[.045,.06],[.056,.1],[.074,.2],[.075,.29],[.064,.42],[.045,.56],[.033,.68],[.031,.76],[.045,.785],[.045,.82],[.034,.85],[.05,.94],[.05,1]]
const STRING=[[0,-.07],[.03,-.07],[.03,0],[.07,.012],[.07,.1],[.12,.13],[.165,.2],[.165,.265],[0,.33]]
const CORNICE=[[0,-.1],[.035,-.1],[.035,.03],[.08,.07],[.08,.11],[.14,.15],[.21,.19],[.24,.19],[.24,.27],[.255,.27],[.255,.33],[0,.365]]
const BAND=[[0,-.02],[.04,0],[.04,.225],[.03,.25],[0,.275]]
const ARCHPROFILE=[[0,0],[0,.03],[.055,.03],[.065,.045],[.075,.045],[.085,.03],[.185,.03],[.2,.06],[.255,.06],[.265,0]]
function balustrade(k,x0,x1,L,{y=.21,b}){
 const w=x1-x0,n=max(3,Math.round(w/.305)),seg=k.detail>.85?12:k.detail>.55?9:6,z0=L.sill+.045,h=L.rail-.045-z0
 k.piece({birth:b,style:'pop'},()=>k.use('limewash',TRIM,()=>{
  k.box(x0,.02,L.floor,x1,.4,L.sill-.05,'blrt');k.box(x0,-.014,L.sill-.05,x1,.434,L.sill,'lr');k.sweep(HANDRAIL,[[x0,y],[x1,y]],L.rail,{ends:false})
  for(let i=0;i<n;i++){const x=x0+(i+.5)*w/n;k.box(x-.075,y-.075,L.sill,x+.075,y+.075,z0);k.box(x-.08,y-.08,L.rail-.045,x+.08,y+.08,L.rail,'t');k.lathe(BALUSTER.map(([r,t])=>[r,t*h]),x,y,z0,seg)}
 }))
}
// Pedestal, necking and moulded cap round a pier.
function pierTrim(k,x0,x1,L,{d=THK,b,strip}={}){
 const r=loop(x0,0,x1,d)
 k.piece({birth:b},()=>k.use('limewash',TRIM,()=>{
  k.sweep([[.03,0],[.03,L.ped-L.foot-.035],[0,L.ped-L.foot]],r,L.foot,{closed:true});k.sweep([[0,-.022],[.018,-.013],[.018,.013],[0,.022]],r,L.neck,{closed:true})
  k.sweep([[0,-.135],[.022,-.135],[.022,-.105],[.052,-.06],[.062,-.06],[.062,-.006],[0,.012]],r,L.cap,{closed:true})
  if(strip)k.box(x0+.13,-.024,L.ped+.03,x1-.13,0,L.neck-.05,'kb')
 }))
}
// White corner pier of the basement, leaning in as it rises.
function batter(k,right,b){
 const X=v=>right?W-v:v,o=z=>.035+.1*(1-z/2),F=pts=>k.face((right?[...pts].reverse():pts).map(p=>[X(p[0]),p[1],p[2]])),z0=-.6,z1=2,a=o(z0),c=o(z1)
 k.piece({birth:b},()=>k.use('limewash',TRIM,()=>{
  F([[-a,-a,z0],[.72,-a,z0],[.72,-c,z1],[-c,-c,z1]]);F([[-a,.72,z0],[-a,-a,z0],[-c,-c,z1],[-c,.72,z1]]);F([[.72,-a,z0],[.72,.06,z0],[.72,.06,z1],[.72,-c,z1]]);F([[.06,.72,z0],[-a,.72,z0],[-c,.72,z1],[.06,.72,z1]])
 }))
}
// Parapet with sunk panels between posts; the panel's lower edge is a ledge that catches the light.
function parapet(k,x0,x1,posts,{b,y=.02,t=.28}){
 k.piece({birth:b},()=>k.use('limewash',WALL,()=>{
  const e=[x0,...posts.filter(p=>p>x0+.3&&p<x1-.3),x1],z0=ROOFZ-.02,z1=PARAPET-.13,open=[]
  for(let i=0;i<e.length-1;i++){const a=e[i]+(posts.includes(e[i])?.35:.18),c=e[i+1]-(posts.includes(e[i+1])?.35:.18);if(c-a>.5)open.push({x:a,z:z0+.15,w:c-a,h:.4,depth:y+.09})}
  k.wall(x0,z0,x1,z1,open,{y});for(const o of open)k.face([[o.x,y+.09,o.z],[o.x+o.w,y+.09,o.z],[o.x+o.w,y+.09,o.z+o.h],[o.x,y+.09,o.z+o.h]])
  k.face([[x1,y+t,z0],[x0,y+t,z0],[x0,y+t,z1],[x1,y+t,z1]])
  k.mat('limewash',TRIM);k.sweep([[-t/2-.03,0],[t/2+.03,0],[t/2+.055,.03],[t/2+.055,.08],[0,.13],[-t/2-.055,.08],[-t/2-.055,.03],[-t/2-.03,0]],[[x0,y+t/2],[x1,y+t/2]],z1)
  k.sweep([[.03,0],[.03,.07],[0,.1]],[[x0,y],[x1,y]],z0)
  for(const p of posts)if(p>=x0&&p<=x1){const a=max(x0,p-.21),c=min(x1,p+.21);k.box(a,y-.035,z0,c,y+t+.03,z1+.012,'');k.box(a-.03,y-.075,z1+.012,c+.03,y+t+.07,PARAPET+.02,'')}
 }))
}
const urn=(k,x,y,b)=>k.piece({birth:b,style:'pop'},()=>k.use('limewash',TRIM,()=>{k.box(x-.17,y-.17,PARAPET,x+.17,y+.17,PARAPET+.1);k.lathe([[.1,0],[.075,.04],[.07,.08],[.12,.16],[.142,.25],[.125,.34],[.07,.43],[.05,.47],[.075,.49],[.05,.52],[.09,.57],[.1,.62],[.085,.68],[.03,.73],[1e-5,.76]],x,y,PARAPET+.1,14)}))
// Cast-iron rainwater pipe with a hopper head, standing clear of the mouldings on holdfasts.
function downpipe(k,x,z0,z1,b,{y=-.225,head=true}={}){
 k.piece({birth:b,style:'pop'},()=>k.use('paint',PIPE,()=>{
  k.cylinder(x,y,z0,z1,.052,.052,10,{caps:false});for(let z=z0+.5;z<z1-.2;z+=1.83){k.cylinder(x,y,z,z+.1,.07,.066,10);k.box(x-.13,y-.012,z+.03,x+.13,y+.012,z+.07,'');k.box(x-.02,y+.05,z+.03,x+.02,0,z+.07,'')}
  if(head){frustum(k,x,y+.02,z1,z1+.17,.075,.075,.175,.13);k.box(x-.19,y-.13,z1+.17,x+.19,y+.17,z1+.4,'');k.box(x-.205,y-.145,z1+.34,x+.205,y+.185,z1+.42,'')}else k.tube([[x,y,z1],[x,y+.06,z1+.12],[x,.02,z1+.2]],.052,8)
  k.tube([[x,y,z0+.02],[x,y-.03,z0-.06],[x,y-.14,z0-.1]],.052,8)
 }))
}
// ---------- windows and doors in a wall whose face is y=0
// French window: fanlight over a pair of glazed leaves, panelled below; open swings them into the room (degrees).
function french(k,h,{open=0,v0=0,b=.9,shut=0,sw=.56,seed=1}={}){
 const w=h.b-h.a,H=h.c-h.z,T=h.z+H*.77,lw=(w-.14)/2,y=.1
 k.piece({birth:b,style:'pop'},()=>{
  k.use('paint',SASH,()=>{
   k.box(h.a,y-.02,h.z,h.a+.07,y+.12,h.c);k.box(h.b-.07,y-.02,h.z,h.b,y+.12,h.c);k.box(h.a+.07,y-.02,h.c-.07,h.b-.07,y+.12,h.c,'t');k.box(h.a+.07,y-.035,T,h.b-.07,y+.12,T+.08,'')
   k.box(h.a-.12,-.032,h.z,h.a,0,h.c+.12,'kb');k.box(h.b,-.032,h.z,h.b+.12,0,h.c+.12,'kb');k.box(h.a,-.032,h.c,h.b,0,h.c+.12,'klr');k.box(h.a-.15,-.075,h.c+.12,h.b+.15,0,h.c+.18,'k')
   k.fine(()=>{for(const q of [.25,.5,.75])k.box(h.a+w*q-.014,y,T+.08,h.a+w*q+.014,y+.05,h.c-.07,'kbt')})
   k.glass(h.a+.07,T+.08,h.b-.07,h.c-.07,{y:y+.035,type:'old',u0:h.a,v0,seed})
   const leaf=()=>{ // drawn from its hinge at x=0
    k.box(0,0,h.z+.01,.075,.045,T,'');k.box(lw-.075,0,h.z+.01,lw,.045,T,'');k.box(.075,0,h.z+.01,lw-.075,.045,h.z+.16,'');k.box(.075,.012,h.z+.16,lw-.075,.033,h.z+.72,'');k.box(.075,0,h.z+.72,lw-.075,.045,h.z+.83,'');k.box(.075,0,T-.075,lw-.075,.045,T,'')
    k.fine(()=>{const g=(T-.075-h.z-.83)/3;for(const i of [1,2])k.box(.075,.008,h.z+.83+g*i-.013,lw-.075,.037,h.z+.83+g*i+.013,'lr');k.box(.12,.004,h.z+.22,lw-.12,.041,h.z+.66,'')})
    k.glass(.075,h.z+.83,lw-.075,T-.075,{y:.024,type:open?'roof':'old',tint:open?'#c9cfc6':undefined,u0:h.a,v0,seed})
   }
   k.frame(h.a+.07,y,0,open,leaf);k.frame(h.b-.07,y,0,-open*1.12,()=>k.frame(-lw,0,0,0,leaf))
  })
  if(shut)for(const s of [0,1])shutter(k,h.a+s*w/2+.005,h.z+.02,w/2-.01,T-h.z,-.05)
  else if(sw){shutter(k,h.a-.13-sw,h.z+.02,sw,H-.04);shutter(k,h.b+.13,h.z+.02,sw,H-.04)}
 })
}
// Casement in a side or rear wall with stucco surround and, where a photograph shows it, a flat cornice above a frieze.
// leaves: left and right shutter, degrees from the wall (0 folded back), 'shut' over the glass, null for none.
function casement(k,h,{b=.9,cols=2,rows=3,leaves=[0,0],hood=false,v0=0,seed=1}={}){
 const w=h.b-h.a,H=h.c-h.z;k.piece({birth:b,style:'pop'},()=>{
  k.use('limewash',TRIM,()=>{
   k.window(h.a,h.z,w,H,{y:.11,cols,rows,colour:SASH,v0,u0:h.a,seed,sill:.09,sillOut:.1});k.box(h.a-.11,-.026,h.z,h.a,0,h.c+.11,'kb');k.box(h.b,-.026,h.z,h.b+.11,0,h.c+.11,'kb');k.box(h.a,-.026,h.c,h.b,0,h.c+.11,'klr')
   if(hood){k.box(h.a-.24,-.24,h.c+.44,h.b+.24,0,h.c+.52,'k');k.box(h.a-.19,-.16,h.c+.36,h.b+.19,0,h.c+.44,'kt');k.box(h.a-.11,-.018,h.c+.11,h.b+.11,0,h.c+.36,'kbt');for(const x of [h.a-.06,h.b+.06])frustum(k,x,-.05,h.c+.13,h.c+.36,.035,.05,.045,.1,{top:false})}})
  leaves.forEach((v,i)=>{if(v===null)return;if(v==='shut')shutter(k,h.a+i*w/2+.006,h.z+.01,w/2-.012,H-.02,-.034);else leaf(k,i?h.b+.03:h.a-.03,i?1:-1,h.z,w/2,H,v)})
 })
}
// ---------- lamps and furniture
// Small bulbs of the period: each lights its own bay and little beyond, well below the one lamp in the fourth arch.
// Opal glass, dull by day; build() gives all of them one brightness that follows the street lamps.
const OPAL='#8f8068'
const globe=(k,x,y,top,drop,{r=.13,b=.97,power=.42,radius=3.4}={})=>k.piece({birth:b,style:'pop',pivot:[x,y,top]},()=>{
 const z=top-drop;k.use('iron','#7b6a48',()=>{k.lathe([[.07,-.02],[.055,0]],x,y,top-.02,8);k.cylinder(x,y,z+r+.04,top-.02,.008,.008,5,{caps:false});k.lathe([[.05,0],[.06,.02],[.02,.06]],x,y,z+r*.93,8)});k.use('glow',OPAL,()=>ball(k,x,y,z,r,12));k.lamp(x,y,z,{power,radius})})
// Cane armchair of the sort every verandah had; long adds the leg rest.
const chair=(k,x,y,z,deg,long,b=.96)=>k.frame(x,y,z,deg,()=>k.piece({birth:b,style:'pop'},()=>k.use('bamboo',CANE,()=>{
 k.box(-.29,-.3,.36,.29,.27,.41,'');sheet(k,[[-.29,.27,.39],[.29,.27,.39],[.31,.5,1.02],[-.31,.5,1.02]],.03);if(long)sheet(k,[[-.27,-.98,.3],[.27,-.98,.3],[.29,-.3,.4],[-.29,-.3,.4]],0)
 for(const s of [-1,1]){k.tube([[s*.31,.51,1.02],[s*.32,.27,.4],[s*.31,.2,0]],.018,5);k.tube([[s*.33,.42,.8],[s*.36,.2,.66],[s*.36,-.28,.62],[s*.33,-.33,.36],[s*.31,-.3,0]],.018,5);if(long)k.tube([[s*.3,-.3,.4],[s*.28,-.98,.3],[s*.27,-.94,0]],.016,5)}
 k.tube([[-.31,.51,1.02],[0,.54,1.09],[.31,.51,1.02]],.02,5);k.tube([[-.31,-.3,.13],[.31,-.3,.13]],.012,4)})))
const table=(k,x,y,z,b=.96)=>k.piece({birth:b,style:'pop'},()=>k.use('bamboo',CANE,()=>{k.cylinder(x,y,z+.6,z+.63,.3,.3,14);k.cylinder(x,y,z+.57,z+.6,.24,.3,14,{caps:false});for(const a of [.5,2.6,4.7])k.tube([[x+.24*cos(a),y+.24*sin(a),z],[x+.1*cos(a),y+.1*sin(a),z+.3],[x+.24*cos(a),y+.24*sin(a),z+.59]],.014,5)}))
const screen=(k,x,y,z,deg,b=.96)=>k.piece({birth:b,style:'pop'},()=>{for(const [i,q] of [[0,18],[1,-20],[2,16]])k.frame(x+i*.56,y,z,deg+q,()=>{k.use('varnish','#6b4c33',()=>{for(const u of [0,.53])k.box(u,-.015,.04,u+.03,.015,1.68,'');for(const v of [.16,1.62])k.box(.03,-.012,v,.53,.012,v+.03,'')});k.use('cloth','#d9d6c9',()=>sheet(k,[[.03,0,.19],[.53,0,.19],[.53,0,1.62],[.03,0,1.62]],.006))})})

// ---------- the garden house, in two kits that meet at x=6.55
// Turn of each trade in the sequence; taking down runs the same list backwards.
const TURN={base:.01,brick:.05,floor:.12,stair:.14,wall:.18,floor2:.36,wall2:.42,ceil:.58,cornice:.62,parapet:.66,roof:.7,stack:.8,window:.86,rail:.91,loose:.96}
const jit=(x,s=.05)=>s*((x*.618)%1+x/30)
function garden(k,left){
 const T=TURN,bays=left?BAYS.slice(0,2):BAYS.slice(2),x0=left?0:CUT,x1=left?CUT:W,ends=[bays[0][0],bays.at(-1)[1]]
 const piers=left?[[0,.75,.6],[2.92,3.61],[5.86,CUT]]:[[8.45,9.15],[11.05,11.75],[13.89,14.58],[16.7,W,.6]]
 const along=(z,p,v,b)=>k.piece({birth:b},()=>k.use('limewash',TRIM,()=>k.sweep(p,left?[[0,v],[0,0],[CUT,0]]:[[CUT,0],[W,0],[W,v]],z)))
 // foundations carried well below the garden, because the drive beside the house was cut down later
 k.piece({birth:T.base},()=>k.use('granite','#8d8473',()=>{const o=.03;k.prism(left?loop(-o,-o,CUT,D+o):loop(CUT,-o,W+o,D+o),-2.2,.02,{top:false})}))
 // basement: brick with one arched opening at the outer bay
 const cellar=left?{a:1.27,b:2.45,z:.42,s:1.5,c:1.68,n:3}:{a:15.03,b:16.15,z:.42,s:1.5,c:1.68,n:3},cut=courses(left?.72:CUT,left?CUT:W-.72,[cellar])
 k.piece({birth:T.brick},()=>{
  k.use('limewash',k.detail<.6?BRICK[0]:MORTAR,()=>pierced(k,left?.5:CUT,left?CUT:W-.5,0,2.02,[cellar],{y:.03,t:.5}));bricks(k,.012,2,cut,{y:.021,seed:11+left});ringCourses(k,cellar,{y:.019})
  k.use('granite',STEP,()=>k.box(cellar.a-.08,-.03,cellar.z-.12,cellar.b+.08,.5,cellar.z))
 })
 k.piece({birth:T.window,style:'pop'},()=>{k.use('varnish','#4a4138',()=>k.box(cellar.a,.34,cellar.z,cellar.b,.4,1.7));k.use('iron',IRON,()=>{for(let i=1;i<9;i++)k.cylinder(cellar.a+(cellar.b-cellar.a)*i/9,.16,cellar.z,1.66,.011,.011,5,{caps:false});for(const z of [.75,1.2])k.box(cellar.a,.15,z,cellar.b,.17,z+.03,'')})})
 batter(k,!left,T.brick)
 k.piece({birth:T.wall},()=>k.use('limewash',TRIM,()=>k.sweep(BAND,left?[[0,D],[0,0],[CUT,0]]:[[CUT,0],[W,0],[W,D]],2)))
 // the two arcades
 for(const L of [LOW,UPP]){
  const up=L===UPP,w=up?T.wall2:T.wall,holes=bays.map(([a,b])=>({a,b,z:L.floor,s:L.spring,c:L.crown})),born=(x,over)=>w+jit(x)+over*.07
  k.use('limewash',WALL,()=>pierced(k,x0,x1,L.foot,L.top,holes,{born,end:left?'r':'',back:DIM}))
  for(const h of holes){
   k.piece({birth:born(h.a,1)+.02},()=>{k.use('limewash',ARCHI,()=>archivolt(k,h,ARCHPROFILE,{drop:L.cap}));k.use('limewash',TRIM,()=>keystone(k,(h.a+h.b)/2,L.crown-.03,L.key))})
   if(up||h.a<6||h.a>11.5)balustrade(k,h.a,h.b,L,{b:T.rail+jit(h.a,.02)})
  }
  for(const [a,b,d] of piers)pierTrim(k,a,b,L,{d,b:born(a,0)+.02,strip:up&&b-a<.72&&a!==2.92&&a!==13.89})
  shaded(k,dusk(IN,L.floor,L.ceil),()=>verandah(k,L,bays,left))
 }
 along(6.09,STRING,STONE,T.floor2);along(10,CORNICE,D,T.cornice)
 parapet(k,x0,x1,left?[.21,3.25,6.3]:[8.7,11.25,14.2,17.19],{b:T.parapet});urn(k,left?.3:17.1,.17,T.parapet+.02)
 downpipe(k,left?3.27:14.23,.12,9.75,T.window+.02)
 rooms(k,left);flank(k,left);rear(k,left)
 // both side galleries and chimneys belong to the part that went first
 if(!left)for(const s of [true,false]){balcony(k,s);chimney(k,s)}
 // lanterns on the corners, with the tie bar that shows on the face of each pier
 k.piece({birth:T.loose,style:'pop'},()=>{const s=left?-1:1,x=left?-.4:W+.4,y=.35
  k.use('iron',IRON,()=>{k.tube([[left?0:W,y,3.72],[x,y,3.72]],.016,6);k.tube([[left?0:W,y,3.4],[x-s*.12,y,3.69]],.012,5);k.box(x-.09,y-.09,3.72,x+.09,y+.09,3.75,'');for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]])k.tube([[x+a*.075,y+b*.075,3.75],[x+a*.125,y+b*.125,4.03]],.008,4);const m=left?.08:W-.36;k.box(m,-.045,3.53,m+.28,-.02,3.56,'');k.box(m-.02,-.05,3.49,m,-.012,3.6,'');k.box(m+.28,-.05,3.49,m+.3,-.012,3.6,'')})
  k.use('glow',OPAL,()=>frustum(k,x,y,3.76,4.02,.066,.066,.113,.113));k.use('iron','#c9c4b6',()=>{frustum(k,x,y,4.03,4.13,.165,.165,.05,.05,{bottom:true});ball(k,x,y,4.15,.03,6)});k.lamp(x,y,3.9,{power:.2,radius:4.5})})
}
// Floor, ceiling, back wall and life of one storey of the verandah.
function verandah(k,L,bays,left){
 const T=TURN,up=L===UPP,x0=left?THK:CUT,x1=left?CUT:W-THK,b=up?T.floor2+.04:T.floor+.04,hall=h=>!up&&h>6&&h<11.2
 k.piece({birth:b},()=>quarry(k,x0,.02,x1,IN+.1,L.floor+.008,{seed:up?14:4}))
 if(!left&&!up)k.piece({birth:b},()=>k.use('granite',STEP,()=>k.box(6.4,-.07,2.13,11.2,.44,L.floor+.02)))
 k.piece({birth:up?T.ceil:T.floor2,style:'show'},()=>{
  k.use('timber',BOARD,()=>k.face([[x0,IN,L.ceil],[x1,IN,L.ceil],[x1,THK,L.ceil],[x0,THK,L.ceil]]))
  k.use('paint',SASH,()=>{for(const x of left?[3.27,6.2]:[8.8,11.4,14.24])k.box(x-.1,THK,L.ceil-.24,x+.1,IN,L.ceil,'t');for(const x of left?[1.5,4.7]:[7.5,10.1,12.8,15.6])k.box(x-.05,THK,L.ceil-.1,x+.05,IN,L.ceil,'t');k.sweep([[0,-.16],[.03,-.16],[.09,-.04],[.09,0]],[[x0,IN],[x1,IN]],L.ceil,{ends:false});k.box(x0,THK,L.ceil-.12,x1,THK+.06,L.ceil,'tf')})
 })
 // the wall behind, with a French window or door in every bay
 const holes=bays.map(([a,c])=>{const m=(a+c)/2,w=hall(a)?.78:.62;return {a:m-w,b:m+w,z:L.floor,s:L.floor+3.02,c:L.floor+3.02}}),w=up?T.wall2:T.wall
 k.frame(0,IN,0,0,()=>{
  k.use('limewash',INNER,()=>pierced(k,left?.3:CUT,left?CUT:W-.3,L.floor-.02,L.ceil+.16,holes,{t:.4,born:x=>w+.03+jit(x)}))
  k.piece({birth:T.window},()=>k.use('paint',DADO,()=>{const e=[x0,...holes.flatMap(h=>[h.a-.12,h.b+.12]),x1];for(let i=0;i<e.length;i+=2){k.box(e[i],-.012,L.floor,e[i+1],0,L.floor+.86,'kb');k.box(e[i],-.034,L.floor+.86,e[i+1],0,L.floor+.91,'k');k.box(e[i],-.03,L.floor,e[i+1],0,L.floor+.16,'k')}}))
  holes.forEach((h,i)=>{const m=(h.a+h.b)/2,j=i+(left?0:2);french(k,h,{b:T.window+jit(m,.03),v0:L.floor,sw:hall(m)?0:.55,open:!up&&j===3?78:up&&j===3?64:0,shut:up&&j===5?1:0,seed:(j*7+(up?3:1))/50})})
 })
 const z=L.ceil,f=L.floor+.01
 if(left){globe(k,1.84,1.45,z,1.35);globe(k,4.74,1.45,z,1.35)
  if(up){chair(k,1.4,1.65,f,14);chair(k,2.4,1.75,f,-20);table(k,1.9,1.5,f);chair(k,4.5,1.75,f,-7,true)}else{chair(k,4.2,1.8,f,16);chair(k,5.25,1.8,f,-22);table(k,4.75,1.65,f);k.piece({birth:.96,style:'pop'},()=>k.use('varnish','#76573b',()=>{k.box(1.1,1.9,f+.42,2.6,2.3,f+.47,'');for(const x of [1.15,2.5])for(const y of [1.93,2.23])k.box(x,y,f,x+.05,y+.05,f+.42,'tb');k.box(1.1,2.3,f+.6,2.6,2.33,f+.9,'')}))}
 }else{globe(k,7.5,1.45,z,1.35);globe(k,12.82,1.45,z,1.35);if(up)globe(k,15.64,1.45,z,1.35);else{globe(k,10.1,1.45,z,1.35);globe(k,15.64,1.45,z,1.35)}
  if(up){chair(k,7.2,1.8,f,8,true);chair(k,12.4,1.75,f,18);chair(k,13.4,1.7,f,-24);table(k,12.9,1.6,f);screen(k,15.7,2.15,f,4);chair(k,15.2,1.7,f,-5,true)}else{chair(k,12.3,1.8,f,22);chair(k,13.35,1.75,f,-18);table(k,12.85,1.65,f);screen(k,14.7,2.15,f,0);chair(k,16,1.75,f,9,true)}
 }
}
// Floors, cross walls and the entrance hall, so that the house is never an empty shell.
function rooms(k,left){
 const T=TURN,x0=left?.32:CUT,x1=left?CUT-.012:W-.32,slab=(z0,z1,b,m='timber',c='#94856e')=>k.piece({birth:b},()=>k.use(m,c,()=>k.box(x0,.34,z0,x1,D-.32,z1,'')))
 slab(2,2.28,T.floor);slab(6.26,6.52,T.floor2);slab(10.06,10.3,T.ceil)
 k.piece({birth:T.ceil+.02},()=>k.use('concrete','#8f897c',()=>k.box(x0-.04,.28,10.3,x1+(left?.012:.04),1.5,ROOFZ)))
 k.use('limewash',INNER,()=>{
  for(const [z0,z1,b] of [[2.28,6.26,T.wall+.05],[6.52,10.06,T.wall2+.05]]){
   if(left){k.piece({birth:b},()=>k.box(CUT-.34,STONE,z0,CUT-.02,D-.34,z1));k.piece({birth:b+.01},()=>{k.box(.33,8.3,z0,2.4,8.5,z1);k.box(3.6,8.3,z0,CUT-.35,8.5,z1)})}
   else{k.piece({birth:b},()=>k.box(11.25,STONE,z0,11.5,D-.34,z1));k.piece({birth:b+.01},()=>{k.box(CUT,8.3,z0,8.3,8.5,z1);k.box(9.6,8.3,z0,11.25,8.5,z1);k.box(8.3,8.3,z0+2.4,9.6,8.5,z1);k.box(11.5,8.3,z0,W-.33,8.5,z1)})}
  }})
 if(left)return
 // what the open front door shows: hall table, bench, clock, two pictures, a lamp
 k.piece({birth:T.loose,style:'pop'},()=>{const f=2.29
  quarry(k,CUT+.01,3.02,11.24,8.29,f+.006,{seed:24,size:.4,tints:['#8f8a7c','#bdb5a2','#a7a08f']})
  k.use('varnish','#6a4a32',()=>{k.box(9.95,6.3,f+.74,11.1,7.7,f+.8,'');k.box(10,6.35,f,11.05,7.65,f+.74,'t');k.box(9.95,6.3,f+.8,10.02,7.7,f+1.06,'');k.box(8.3,8.34,f,9.6,8.4,f+2.4);k.box(6.62,4,f+.4,7.05,6.2,f+.46,'');for(const y of [4.05,6.08])k.box(6.65,y,f,7,y+.06,f+.4,'tb')})
  k.use('paint','#e2dccb',()=>{k.box(8.5,8.28,f+1.9,9.4,8.3,f+2.3,'k')});k.use('varnish','#49382a',()=>{for(const y of [3.9,5.9])k.box(6.56,y,f+1.45,6.6,y+.8,f+2.05,'l')});k.use('cloth','#a7a38e',()=>{for(const y of [3.96,5.96])k.box(6.6,y,f+1.51,6.606,y+.68,f+1.99,'l')})
 })
 globe(k,9.3,5.4,6.26,1.3,{r:.17,power:.6,radius:4.6})
}
// Side elevation: stone return with one arch, then plain wall with shuttered windows below and French windows above.
// v runs back from the garden front; the right-hand side is the one the 1931 picture shows, the left repeats it.
const sideOf=left=>{
 const V=v=>left?D-v:v,span=(p,q)=>left?[D-q,D-p]:[p,q];return {V,span,order:a=>left?[...a].reverse():a,
  hole:(p,q,z,s,c=s,n=0)=>{const [a,b]=span(p,q);return {a,b,z,s,c,n}},box:(k,p,y0,z0,q,y1,z1,skip='b')=>k.box(V(p),y0,z0,V(q),y1,z1,left?skip.replace(/[lr]/g,c=>c==='l'?'r':'l'):skip)}
}
const onSide=(k,left,go)=>left?k.side(0,D,0,0,0,go):k.side(W,0,W,D,0,go)
const DOORS=[[3.68,4.73],[6.28,7.33],[8.88,9.93]] // French windows onto the left gallery; the right one was short
function flank(k,left){
 const T=TURN,{V,span,hole,order}=sideOf(left)
 onSide(k,left,()=>{
  // brick basement: a barred cellar light behind the corner pier, then two windows
  const low=order([hole(1,1.9,.42,1,1.3,2),hole(6.55,7.6,.8,1.85),hole(10.2,11.2,.8,1.85)]),light=low[left?2:0]
  k.piece({birth:T.brick},()=>{
   k.use('limewash',k.detail<.6?BRICK[0]:MORTAR,()=>pierced(k,...span(.5,D),0,2.02,low,{y:.03,t:.4}));bricks(k,.012,2,courses(...span(.72,D),low),{y:.021,seed:31+left});ringCourses(k,light,{y:.019,seed:33})
   k.use('granite',STEP,()=>k.box(light.a-.06,-.03,light.z-.1,light.b+.06,.4,light.z))
   k.use('limewash',TRIM,()=>{for(const h of low)if(h!==light){k.box(h.a-.1,-.005,h.z-.1,h.a+.006,.1,h.c+.1,'kb');k.box(h.b-.006,-.005,h.z-.1,h.b+.1,.1,h.c+.1,'kb');k.box(h.a,-.005,h.c-.006,h.b,.1,h.c+.1,'klr');k.box(h.a,-.03,h.z-.1,h.b,.1,h.z,'k')}})})
  for(const h of low)k.piece({birth:T.window,style:'pop'},()=>{
   if(h!==light){k.window(h.a,h.z,h.b-h.a,h.c-h.z,{y:.14,cols:2,rows:2,sill:0,colour:SASH,u0:h.a,v0:-.4});return}
   k.use('varnish','#4a4138',()=>k.box(h.a,.3,h.z,h.b,.36,h.c));k.use('iron',IRON,()=>{for(let i=1;i<7;i++)k.cylinder(h.a+(h.b-h.a)*i/7,.14,h.z,h.c-.02,.011,.011,5,{caps:false})})})
  // stone return: one arch on each floor
  for(const L of [LOW,UPP]){
   const w=L===UPP?T.wall2:T.wall,h=hole(.6,2,L.floor,L.spring,L.crown),born=(x,over)=>w+.02+over*.07,[a,e]=span(2,STONE)
   k.use('limewash',WALL,()=>pierced(k,...span(0,STONE),L.foot,L.top,[h],{born,back:DIM,end:L===UPP?(left?'l':'r'):''}))
   k.piece({birth:w+.11},()=>{k.use('limewash',ARCHI,()=>archivolt(k,h,ARCHPROFILE,{drop:L.cap,n:24}));k.use('limewash',TRIM,()=>keystone(k,(h.a+h.b)/2,L.crown-.03,L.key))})
   balustrade(k,h.a,h.b,L,{b:T.rail});pierTrim(k,a,e,L,{b:w+.04})
  }
  parapet(k,...span(0,2.1),[V(2.1)+(left?.21:-.21)],{b:T.parapet})
  const pipe=V(2.68);downpipe(k,pipe,.12,9.05,T.window+.02);k.piece({birth:T.window+.03,style:'pop'},()=>k.use('paint',PIPE,()=>k.tube([[pipe,-.16,9.98],[pipe,-.3,9.86],[pipe,-.21,9.36]],.045,8)))
  // plain wall behind, the upper one partly under the roof of the gallery
  const roofed=(x,y,z)=>(left?D-x:x)<(left?GALLERY.left:GALLERY.right)+.3&&z>6.45&&z<9.4?mix(.64,.42,sat((z-6.5)/2.6)):1
  const g0=order([hole(3.25,4.35,3.25,5.08),hole(5.65,6.8,3.45,5.08),hole(8.3,9.4,3.25,5.08),hole(10.9,12,3.25,5.08)]),g1=order([...(left?DOORS:[[3.72,4.77],[5.6,6.65]]).map(([p,q])=>hole(p,q,UPP.floor,9.05)),...(left?[[12.1,13.1]]:[[8.3,9.4],[10.9,12]]).map(([p,q])=>hole(p,q,7.4,9.1))])
  k.use('limewash',WALL,()=>{pierced(k,...span(STONE,D),LOW.foot,6.4,g0,{t:.34,back:INNER,born:x=>T.wall+.02+jit(x)});shaded(k,roofed,()=>pierced(k,...span(STONE,D),6.4,UPP.top,g1,{t:.34,back:INNER,born:x=>T.wall2+.02+jit(x)}))})
  const turned=order([['shut',4],[2,24],[0,0],[0,38]]);g0.forEach((h,i)=>casement(k,h,{b:T.window+jit(i,.03),v0:LOW.floor,seed:i/9+.1,hood:true,leaves:order(turned[i])}))
  shaded(k,roofed,()=>g1.forEach((h,i)=>h.z>7?casement(k,h,{b:T.window+jit(i,.03),v0:UPP.floor,seed:i/7+.3,hood:true,leaves:order(i===2?[0,34]:[0,0])}):french(k,h,{b:T.window,v0:UPP.floor,sw:.46,shut:i===(left?2:1)?1:0,seed:i/9+.4})))
 })
}
// Timber gallery hung on the side of the upper floor on curved brackets, under a low tiled roof hipped round at the front.
// A postcard from before 1922 gives the roof line and the boarded room at the far end; the 1931 picture gives the
// projection and shows that the right-hand gallery was by then short. The left one keeps the room.
const GALLERY={o:2.3,front:3.06,right:6.9,left:11.55,room:8.42,eave:9.1,top:9.84}
function balcony(k,left){
 const T=TURN,G=GALLERY,O=G.o,P=G.front,E=left?G.left:G.right,{V,span,box}=sideOf(left),posts=left?[3.13,5,6.72,8.42,10,11.48]:[3.13,5,6.83],white='#c4bdad',[pa,pb]=span(P,E),open=left?3:2
 const at=p=>[V(p[0]),p[1],p[2]],cross=(v,fn)=>k.frame(V(v),0,0,90,fn) // cross: a wall or rail square to the house, x running in towards it
 onSide(k,left,()=>{
  // the 1931 picture shows the right corner propped from the ground; round 1920 the left one hung on its brackets alone
  const props=left?[]:[3.13,6.83];if(!left)k.piece({birth:T.floor2+.04},()=>k.use('paint',TIMBER,()=>{for(const v of props)box(k,v-.07,-O+.02,-2.3,v+.07,-O+.16,6.26,'bt')}))
  k.piece({birth:T.floor2+.05},()=>{
   k.use('paint',white,()=>{k.box(pa,-O,6.24,pb,-O+.1,6.5,'');for(const v of [P,E-.1])box(k,v,-O+.1,6.24,v+.1,0,6.5,'')})
   k.use('timber',TIMBER,()=>{k.box(pa,-O-.03,6.5,pb,0,6.54,'k');for(let v=P+.5;v<E-.2;v+=.52)box(k,v,-O+.1,6.32,v+.06,0,6.5,'tfk')})
   k.use('paint',TIMBER,()=>{for(const v of posts){const x=V(v),q=(f,n=6)=>Array.from({length:n+1},(_,i)=>f(1-cos(i*PI/2/n),sin(i*PI/2/n)))
    k.tube(q((a,b)=>[x,-.05-1.8*a,5.66+.56*b],8),.052,6);k.tube([[x,-.05,5.58],[x,-.05,6.3]],.055,6);if(props.includes(v))for(const s of [-1,1])if(v+s>P&&v+s<E)k.tube(q((a,b)=>[x+(left?-s:s)*.66*a,-O+.09,5.52+.7*b]),.034,5)}})})
  // slim posts, plate and a slatted frieze over a rail
  k.piece({birth:T.wall2+.08},()=>k.use('paint',white,()=>{
   for(const v of posts)box(k,v-.052,-O+.035,6.54,v+.052,-O+.14,8.95,'bt');box(k,P+.018,-1.75,6.54,P+.122,-1.65,8.95,'bt')
   for(const [a,b] of [[8.6,8.67],[8.95,9.07]]){k.box(pa,-O+.045,a,pb,-O+.13,b,'');box(k,P+.025,-O+.13,a,P+.115,0,b,'k');if(!left)box(k,E-.115,-O+.13,a,E-.025,0,b,'k')}
   k.fine(()=>{const n=Math.round((posts[open]-P)/.17);for(let i=1;i<n;i++)box(k,P+(posts[open]-P)*i/n-.012,-O+.075,8.67,P+(posts[open]-P)*i/n+.012,-O+.1,8.95,'tb');for(let i=1;i<13;i++)for(const v of left?[P+.07]:[P+.07,E-.07])box(k,v-.012,-O+.14+i*.166,8.67,v+.012,-O+.165+i*.166,8.95,'tb')})
   for(const v of posts.slice(0,open+1))for(const s of [-1,1])if(v+s>P&&v+s<posts[open])k.tube([[V(v+s*.045),-O+.087,8.26],[V(v+s*.12),-O+.087,8.47],[V(v+s*.36),-O+.087,8.61]],.022,5)}))
  k.piece({birth:T.roof-.02},()=>{
   const y=-O-.26,v0=P-.16,v1=4.3,e=E+.26,z=G.eave,t=G.top,turn=(a,b)=>left?[b,a]:[a,b],[e0,e1]=turn([v0,y,z],[e,y,z]).map(at),[t0,t1]=turn([v1,-.01,t],[e,-.01,t]).map(at),[h0,h1]=turn([v0,-.01,z],[v0,y,z]).map(at),h=at([v1,-.01,t]),d=p=>[p[0],p[1],p[2]-.05],o={pitch:.235,r:.056}
   tiled(k,e0,e1,t0,t1,{...o,seed:7+left});tiled(k,h0,h1,h,h,{...o,seed:9})
   k.use('timber','#8a8478',()=>{k.face([e0,t0,t1,e1].map(d));k.face([h0,h,h1].map(d));for(let v=v1;v<e;v+=.62)k.tube([at([v,y+.05,z-.08]),at([v,-.02,t-.09])],.032,4)})
   k.use('paint',white,()=>{k.box(V(v0-.02),y-.03,z-.12,V(e+.01),y,z+.005,'');box(k,v0-.02,y,z-.12,v0+.01,-.01,z+.005,'');sheet(k,[[e,y,z-.12],[e,-.01,t-.12],[e,-.01,t+.05],[e,y,z+.05]].map(at),.004)
    for(const v of left?[E-.03]:[E-.09])for(const s of [0,.02])sheet(k,[[v+s,-O+.1,9.05],[v+s,0,9.05],[v+s,0,t-.12]].map(at))})
   k.use('limewash',RIDGE,()=>{k.tube([at([v0,y,z+.035]),at([v1,-.02,t+.03])],.062,6);k.tube([at([v0,-.02,z+.03]),at([v1,-.02,t+.03]),at([e,-.02,t+.03])],.045,5)})})
  k.piece({birth:T.rail,style:'pop'},()=>k.use('paint',white,()=>{const r={h:.95,pitch:.13,t:.055}
   for(let i=0;i<open;i++){const [a,b]=span(posts[i]+.052,posts[i+1]-.052);k.rail(a,b,6.54,{...r,y:-O+.087})}
   cross(P+.07,()=>{k.rail(-O+.14,-1.75,6.54,r);k.rail(-1.65,-.01,6.54,r)});if(!left)cross(E-.07,()=>k.rail(-O+.14,-.01,6.54,r))}))
  // split-bamboo blinds let down to different heights
  k.piece({birth:T.loose,style:'pop'},()=>k.use('bamboo',BLIND,()=>[.85,.2,.6].slice(0,open).forEach((h,i)=>{const [a,b]=span(posts[i]+.08,posts[i+1]-.08),y=-O+.17;if(h>.3)k.box(a,y,8.6-h,b,y+.012,8.6,'');k.tube([[a,y,8.6-h],[b,y,8.6-h]],h>.3?.028:.06,7)})))
  chair(k,V(4.6),-1.15,6.55,left?160:-10,true)
  if(!left)return
  // the boarded room: painted breast, white panels, one shuttered window
  const [a,b]=span(G.room,E),[p,q]=span(9.3,10.2),w=[{a:p,b:q,z:7.3,s:8.88,c:8.88}]
  k.frame(0,-O+.03,0,0,()=>{
   k.piece({birth:T.wall2+.1},()=>{k.use('paint',BOARD,()=>k.box(a,0,6.54,b,.07,7.2,''));k.use('paint',TRIM,()=>{pierced(k,a,b,7.2,8.95,w,{t:.07});k.box(a-.03,-.05,7.17,b+.03,.02,7.23,'')});k.use('paint',BOARD,()=>k.fine(()=>{for(let x=a+.3;x<b;x+=.31)k.box(x-.012,-.012,6.56,x+.012,0,7.16,'ktb')}))})
   k.piece({birth:T.window,style:'pop'},()=>{for(const i of [0,1])shutter(k,p+i*(q-p)/2+.006,7.31,(q-p)/2-.012,1.56,.012)})})
  k.piece({birth:T.wall2+.1},()=>{
   const door=[{a:-1.5,b:-.65,z:6.54,s:8.55,c:8.55}],side=[{a:-1.55,b:-.75,z:7.4,s:8.7,c:8.7}]
   k.use('paint',TRIM,()=>{cross(G.room+.04,()=>pierced(k,-O+.1,0,6.54,9.05,door,{t:.07}));cross(E-.01,()=>pierced(k,-O+.1,0,6.54,9.05,side,{t:.07}));sheet(k,[[G.room,-O+.1,9.05],[G.room,0,9.05],[G.room,0,G.top-.12]].map(at))})
   k.use('paint',LEAF,()=>{cross(G.room+.02,()=>k.box(-1.5,.005,6.55,-.65,.05,8.55,''));cross(E+.03,()=>k.frame(-.75,0,0,180,()=>k.louvre(0,7.4,.8,1.3,{y:0})))})})
 })
}
// Chimney rising from the side wall, with a heavy cap and two pots.
const chimney=(k,left)=>onSide(k,left,()=>k.piece({birth:TURN.stack},()=>{
 const [a,e]=sideOf(left).span(5.12,5.82),m=(a+e)/2;k.use('limewash','#c6bdab',()=>{k.box(a,.25,10.3,e,.95,11.72);k.sweep([[0,0],[.05,.03],[.05,.08],[.13,.13],[.13,.3],[0,.34]],loop(a,.25,e,.95),11.66,{closed:true});k.box(a-.02,.23,11.9,e+.02,.97,11.99,'b')})
 k.use('rooftile','#8b8279',()=>{for(const q of [-.17,.17])k.lathe([[.1,0],[.105,.04],[.085,.06],[.075,.24],[.095,.26],[.095,.31],[.06,.31],[.055,.16]],m+q,.6,11.98,10)})}))
// Hill side of the house: nobody photographed it, so windows, a back door and pipes as such houses had them.
function rear(k,left){
 const T=TURN,X=x=>W-x,hole=(x,w,z,c)=>({a:X(x)-w/2,b:X(x)+w/2,z,s:c,c,n:0})
 k.side(W,D,0,D,0,()=>{
  const [a,b]=left?[X(CUT),X(0)]:[X(W),X(CUT)],low=left?[hole(4.4,.8,.8,1.8),hole(1.7,.8,.8,1.8)]:[hole(15.4,.8,.8,1.8),hole(13,.8,.8,1.8)]
  k.piece({birth:T.brick},()=>{k.use('limewash',k.detail<.6?BRICK[0]:MORTAR,()=>pierced(k,a,b,0,2.02,low,{y:.03,t:.4}));bricks(k,.012,2,courses(a,b,low),{y:.021,seed:51,every:4});k.use('limewash',TRIM,()=>{for(const h of low){k.box(h.a-.1,-.005,h.z-.1,h.a+.006,.1,h.c+.1,'kb');k.box(h.b-.006,-.005,h.z-.1,h.b+.1,.1,h.c+.1,'kb');k.box(h.a,-.005,h.c-.006,h.b,.1,h.c+.1,'klr');k.box(h.a,-.03,h.z-.1,h.b,.1,h.z,'k')}})})
  for(const h of low)k.piece({birth:T.window,style:'pop'},()=>k.window(h.a,h.z,h.b-h.a,h.c-h.z,{y:.14,cols:2,rows:2,sill:0,colour:SASH,u0:h.a,v0:-.4}))
  // back door on the ground floor; the door above it leads over a plank bridge to the pavilion
  const bridge=hole(15.5,.96,UPP.floor,8.72),door={a:X(10.3)-.55,b:X(10.3)+.55,z:LOW.floor,s:4.75,c:4.75}
  const g0=left?[hole(4.9,1,3.3,5),hole(1.9,1,3.3,5)]:[hole(15.5,1,3.3,5),hole(13,1,3.3,5),door,hole(8,.7,3.6,4.9)],g1=left?[hole(4.9,1,7.4,9.1),hole(1.9,1,7.4,9.1)]:[bridge,hole(13,1,7.4,9.1),hole(10.3,1,7.4,9.1),hole(8,.7,7.7,9)]
  k.use('limewash',WALL,()=>{pierced(k,a,b,LOW.foot,6.4,g0,{t:.34,back:INNER,born:x=>T.wall+.04+jit(x),end:left?'l':''});pierced(k,a,b,6.4,UPP.top,g1,{t:.34,back:INNER,born:x=>T.wall2+.04+jit(x),end:left?'l':''})})
  for(const [set,v0] of [[g0,LOW.floor],[g1,UPP.floor]])set.forEach((h,i)=>{
   if(h===door||h===bridge){k.piece({birth:T.window,style:'pop'},()=>k.use('paint','#66736a',()=>{const w=(h.b-h.a-.3)/2,H=(h.c-h.z)/2.6;k.box(h.a,.1,h.z,h.b,.15,h.c);for(const u of [.1,.2+w])for(const v of [.2,.3+H])k.box(h.a+u,.085,h.z+v,h.a+u+w,.1,h.z+v+H,'k')}));return}
   const wide=h.b-h.a>.8;casement(k,h,{b:T.window+jit(i,.03),v0,seed:i/7+.2,leaves:wide?(i===1?[0,55]:[0,0]):[null,null],rows:wide?3:2})})
  k.piece({birth:T.cornice},()=>k.use('limewash',TRIM,()=>k.sweep(CORNICE,[[a,0],[b,0]],10)));downpipe(k,left?X(3.4):X(11.7),.12,9.72,T.window+.02)
  if(left)return
  k.piece({birth:T.stair},()=>k.use('granite',STEP,()=>{const m=X(10.3);k.box(m-.8,-1.3,-.4,m+.8,0,2.14);for(let i=0;i<13;i++)k.box(m+.8+i*.28,-1.2,-.4,m+1.08+i*.28,-.12,2.14-(i+1)*.153)}))
  k.piece({birth:T.rail,style:'pop'},()=>k.use('iron',IRON,()=>{const m=X(10.3),y=-1.24,p=[[m-.76,-.06,3.05],[m-.76,y,3.05],[m+.8,y,3.05],[m+4.4,y,1.08]];k.tube(p,.02,6);k.tube(p.map(q=>[q[0],q[1],q[2]-.45]),.014,5);for(const [x,yy,z] of [[m-.76,y,2.14],[m+.8,y,2.14],[m+2.6,y,1.16],[m+4.36,y,.17]])k.cylinder(x,yy,z,z+.92,.018,.018,6)}))
 })
}
// Brick-faced landing before the two middle bays with a flight to either side. The garden falls away from the house, so
// the brickwork is carried four courses below the floor line.
const STAIR={x0:6.3,x1:11.35,y:-1.95,top:2.15,n:14,rise:2.15/15,run:.283,in:-.3},FOOT=.012-4*.075
function stair(k){
 const S=STAIR,T=TURN,f=S.y+.02,at=(d,i)=>d>0?S.x1+i*S.run:S.x0-i*S.run,mortar=k.detail<.6?BRICK[0]:MORTAR
 k.piece({birth:T.stair},()=>{
  k.use('limewash',mortar,()=>k.box(S.x0+.03,f+.009,-.6,S.x1-.03,0,2.01,'bk'));bricks(k,FOOT,2,()=>[[S.x0+.02,S.x1-.02]],{y:f,seed:71})
  k.use('granite',STEP,()=>{k.box(S.x0-.02,S.y-.05,2,S.x1+.02,.02,S.top-.012,'');quarry(k,S.x0-.02,S.y-.05,S.x1+.02,-.07,S.top,{seed:73,size:.42,tints:['#a5a093','#9b9688','#b0ab9e','#a29c8c']})})
 })
 for(const d of [-1,1]){
  const X=i=>at(d,i),lo=(a,b)=>[min(a,b),max(a,b)],z=i=>S.top-(i+1)*S.rise // z(i): tread of step i, counted down from the landing
  k.piece({birth:T.stair+.03},()=>{
   k.use('granite',STEP,()=>{for(let i=0;i<S.n;i++){const [a,b]=lo(X(i),X(i+1)+d*.03);k.box(a,S.y-.045,z(i)-.055,b,S.in+.03,z(i),'')}const [a,b]=lo(X(S.n)-d*.05,X(S.n)+d*.62);k.box(a,S.y-.12,-.4,b,S.in+.1,.02)})
   k.use('limewash',mortar,()=>{for(let i=0;i<S.n;i++){const [a,b]=lo(X(i),X(i+1)),t=z(i)-.055,p=f+.009,q=S.in
    k.face([[a,p,-.6],[b,p,-.6],[b,p,t],[a,p,t]]);k.face([[b,q,-.6],[a,q,-.6],[a,q,t],[b,q,t]])
    const e=X(i+1),u=i===S.n-1?-.6:z(i+1);k.face(d>0?[[e,p,u],[e,q,u],[e,q,t],[e,p,t]]:[[e,q,u],[e,p,u],[e,p,t],[e,q,t]])}})
   bricks(k,FOOT,2,(z0,z1)=>{let i=0;while(i<S.n&&z(i)-.06>z1)i++;return i?[lo(X(0),X(i)-d*.004)]:[]},{y:f,seed:74+d})
   // brick newel with a stone cap; an awning pole stands on it
   const m=d<0?4.1:13.36;k.use('limewash',MORTAR,()=>k.box(m-.17,S.y-.25,-.6,m+.17,S.y+.03,1.2));bricks(k,FOOT,1.2,()=>[[m-.16,m+.16]],{y:S.y-.258,seed:80+d});k.frame(m+.17,S.y-.25,0,90,()=>bricks(k,FOOT,1.2,()=>[[0,.2]],{y:-.008,seed:82+d}));k.frame(m-.17,S.y,0,-90,()=>bricks(k,FOOT,1.2,()=>[[.05,.25]],{y:-.008,seed:84+d}))
   k.use('limewash',TRIM,()=>{k.box(m-.21,S.y-.29,1.2,m+.21,S.y+.05,1.29,'');frustum(k,m,S.y-.12,1.29,1.34,.19,.15,.1,.08)})
  })
 }
 // pipe rails, painted a pale colour
 k.piece({birth:T.rail,style:'pop'},()=>k.use('iron','#c7c1b2',()=>{
  const o=S.y+.09,i=S.in-.07,h=.88,m=.44,foot=d=>d<0?2.12:15.53,corner=d=>d<0?6.42:11.23,zf=.7
  for(const u of [h,m]){k.tube([[foot(-1),o,zf-h+u],[corner(-1),o,S.top+u],[corner(1),o,S.top+u],[foot(1),o,zf-h+u]],u===h?.024:.018,8);for(const d of [-1,1])k.tube([[foot(d),i,zf-h+u],[corner(d),i,S.top+u],[corner(d),-.03,S.top+u]],u===h?.024:.018,8)}
  for(const x of [corner(-1),8.8,corner(1)]){k.cylinder(x,o,S.top,S.top+h,.02,.02,8);k.cylinder(x,o,S.top,S.top+.03,.05,.05,8)}
  for(const d of [-1,1]){const c=corner(d),g=foot(d);k.cylinder(c,i,S.top,S.top+h,.02,.02,8);for(const y of [o,i])for(const t of [.5,1]){const x=c+(g-c)*t,top=S.top+h+(zf-S.top-h)*t,n=Math.abs(x-at(d,0))/S.run,s=t===1?-.1:S.top-(Math.floor(n)+1)*S.rise;k.cylinder(x,y,s,top,.02,.02,8)}}
 }))
}
// Clay-tile roofs over the rooms: two hipped spans side by side with a valley between them, set back behind the parapet.
function roofs(k){
 const T=TURN;k.piece({birth:T.roof-.01},()=>k.use('steel','#7e7f7c',()=>k.box(W/2-.2,1.45,ROOFZ-.02,W/2+.2,D+.1,ROOFZ+.02)))
 for(const [a,b] of [[-.1,W/2],[W/2,W+.1]])k.piece({birth:T.roof+(a>0?.02:0)},()=>hipped(k,a,1.4,b,D+.12,ROOFZ,2.12))
 k.piece({birth:T.roof},()=>k.use('limewash',TRIM,()=>k.box(.3,1.3,ROOFZ-.03,W-.3,1.4,ROOFZ+.07)))
}
// ---------- things that came and went
// Name boards of the pleasure garden with their ogee finial, and the flag over them.
function boards(k,signs){
 const board=(s,x0,x1,z0,z1,b)=>k.piece({birth:b,style:'pop'},()=>{
  k.use('paint','#d8d0bb',()=>k.box(x0,-.16,z0+.006,x1,-.11,z1-.006,''));k.use('paint','#4b3d31',()=>{for(const z of [z0,z1-.05])k.box(x0-.02,-.18,z,x1+.02,-.1,z+.05,'');for(const x of [x0-.02,x1-.03])k.box(x,-.18,z0,x+.05,-.1,z1,'')})
  const e=signs.text(s,{font:'grotesk',weight:700,size:150,colour:'#3d3029',gap:.09,padX:.05,padY:0,lead:1}),h=(z1-z0)*.86;let w=h*e.aspect;const m=(x1-x0)*.95,q=min(1,m/w);w*=q;k.sign(e,(x0+x1)/2-w/2,(z0+z1)/2-h*q/2,w,h*q,{y:-.163})
 })
 board('REFRESHMENT BAR',6.02,11.58,10.48,11.2,.1);board('HAPPY RETREAT',6.37,11.31,11.27,12.1,.4)
 k.piece({birth:.3},()=>k.use('paint','#6b5b49',()=>{for(const x of [6.6,8.8,11.1]){k.box(x-.05,-.1,10.4,x+.05,-.02,12.05);k.tube([[x,.02,11.9],[x,1.1,ROOFZ]],.035,4)}}))
 k.piece({birth:.6,style:'pop'},()=>k.use('limewash',TRIM,()=>{const p=[[.52,0],[.5,.05],[.36,.1],[.24,.2],[.16,.34],[.115,.5],[.095,.62]];for(let i=0;i<p.length-1;i++)k.face([[8.88-p[i][0],-.17,12.12+p[i][1]],[8.88+p[i][0],-.17,12.12+p[i][1]],[8.88+p[i+1][0],-.17,12.12+p[i+1][1]],[8.88-p[i+1][0],-.17,12.12+p[i+1][1]]]);for(let i=0;i<p.length-1;i++)for(const s of [-1,1]){const a=p[i],b=p[i+1],q=[[8.88+s*a[0],-.17,12.12+a[1]],[8.88+s*a[0],-.1,12.12+a[1]],[8.88+s*b[0],-.1,12.12+b[1]],[8.88+s*b[0],-.17,12.12+b[1]]];k.face(s>0?q:q.reverse())}k.face([...p.map(q=>[8.88+q[0],-.1,12.12+q[1]]).reverse(),...p.map(q=>[8.88-q[0],-.1,12.12+q[1]])]);k.lathe([[.1,0],[.13,.04],[.1,.08],[.06,.12]],8.88,-.135,12.72,12);ball(k,8.88,-.135,12.98,.155,14);k.lathe([[.03,0],[1e-5,.12]],8.88,-.135,13.12,6)}))
 // flagstaff behind the boards with a dark flag blowing to the right
 k.piece({birth:.5},()=>{k.use('paint','#8d8370',()=>{k.cylinder(8.92,.9,ROOFZ,17.6,.06,.035,10);ball(k,8.92,.9,17.66,.07,8)});k.use('iron',IRON,()=>k.tube([[8.98,.9,11.3],[8.97,.9,17.4]],.006,4))})
 k.piece({birth:.8,style:'pop'},()=>k.use('cloth','#3a3530',()=>{const n=9,P=(i,j)=>[8.98+i*.135,.9+sin(i*1.05+j*.4)*.09*(i/n+.2),16.0+j*1.25-i*.045-(i*i)*.004];for(let i=0;i<n;i++)for(let j=0;j<1;j++)sheet(k,[P(i,j),P(i+1,j),P(i+1,j+1),P(i,j+1)],.004)}))
}
// The hospital's own name, read from right to left as it was written then, and the white mast behind the parapet.
function nameboard(k,signs){
 k.piece({birth:0},()=>k.use('paint',TRIM,()=>{k.cylinder(16.84,.9,ROOFZ,15.6,.055,.03,10);ball(k,16.84,.9,15.65,.06,8);k.box(16.72,.78,ROOFZ,16.96,1.02,ROOFZ+.35);k.tube([[16.9,.9,11.2],[16.89,.9,15.4]],.005,4)}))
 k.piece({birth:.6,style:'pop'},()=>{const x0=6.98,x1=10.42,z0=5.4,z1=5.84 // clear of the canvas that comes above it
  k.use('varnish','#2c332d',()=>k.box(x0,-.2,z0+.006,x1,-.156,z1-.006,''));k.use('paint','#a98f55',()=>{for(const z of [z0,z1-.03])k.box(x0-.01,-.215,z,x1+.01,-.15,z+.03,'');for(const x of [x0-.01,x1-.02])k.box(x,-.215,z0,x+.03,-.15,z1,'')});k.use('iron',IRON,()=>{for(const x of [x0+.4,x1-.4])k.tube([[x,-.17,z1],[x,-.01,z1+.05]],.012,4)})
  const e=signs.text('園和養江香',{font:'serif',weight:700,size:150,colour:'#e2cf9a',gap:.42,padX:.05,padY:0,lead:1.02}),h=.345,w=h*e.aspect;k.sign(e,(x0+x1)/2-w/2,(z0+z1)/2-h/2-.005,w,h,{y:-.203,depth:.012,edge:'#8a7443'})})
}
// Moulding that climbs a gable from a to b, left to right, cut plumb at both ends. profile: [above the line, out of the wall].
function raking(k,a,b,profile,y=0){
 const c=(b[0]-a[0])/hypot(b[0]-a[0],b[1]-a[1]),P=(q,[u,o])=>[q[0],y-o,q[1]+u/c]
 k.one(()=>{for(let i=0;i<profile.length-1;i++)k.face([P(a,profile[i]),P(b,profile[i]),P(b,profile[i+1]),P(a,profile[i+1])]);k.face(profile.map(p=>P(a,p)).reverse());k.face(profile.map(p=>P(b,p)))})
}
// Everything added while it was a hospital: awning (its poles stand in the founders' picture of 1922), hoods over the
// upper arches (there by June 1925), then the fringe, clock gable, globes and notice of the 1931 photograph.
const POLES=[-.42,1.92,4.1,6.43,8.75,11.1,13.36,15.38,18.1],grade=y=>.05+min(0,y)*.084 // garden level y metres before the front
function awning(k){
 // canvas over light rafters, returned a little way round both corners. zt at the wall, ze at the outer edge, e: end poles
 const zt=6,ze=5.52,o=2,s=1.56,e={x:1.6,y:.92,z:5.62},r={y:3.06,z:5.7},put=(x,y,z0,b,{q=.031,top=ze-.04,g=z0}={})=>k.piece({birth:b,style:'grow'},()=>k.use('paint',POLE,()=>{k.cylinder(x,y,z0,top,q,q*.9,8);k.cylinder(x,y,g,g+.035,.062,.05,8)}))
 for(const x of POLES){const b=.02+x*.004,newel=x===4.1||x===13.36;if(newel)put(x,-2.07,1.33,b);else if(x===6.43||x===11.1)put(x,-1.9,2.15,b);else{const y=x===8.75?-2.06:-1.9;put(x,y,grade(y)-.3,b,{q:x===8.75?.045:.031,g:grade(y)})}}
 for(const x of [-e.x,W+e.x])put(x,e.y,-2.3,.07,{top:e.z-.04,g:.03})
 const lines=[[0,-s],[.05,-.42],...POLES.slice(1,8).map(x=>[x,x]),[W-.05,18.1],[W,W+s]],low=p=>[p[0],p[1],p[2]-.055]
 k.piece({birth:.1},()=>k.use('timber','#a29a8a',()=>{
  k.tube([[-e.x,e.y,e.z],[-s,-o,ze],[W+s,-o,ze],[W+e.x,e.y,e.z]].map(low),.03,6);for(const [a,b] of lines)k.tube([[a,-.02,zt],[b,-o+.02,ze]].map(low),.024,5)
  for(const d of [-1,1]){const w=d<0?-.02:W+.02,p=d<0?-e.x:W+e.x;k.tube([[w,.95,zt-.12],[p,e.y,e.z]].map(low),.024,5);k.tube([[w,r.y,r.z],[p,e.y,e.z]].map(low),.028,5)}}))
 // one panel of canvas between two rafters: a, b at the wall, c, d at the outer edge, left to right as seen from outside
 const mid=(p,q,t)=>p.map((v,i)=>v+(q[i]-v)*t),panel=(a,b,c,d,hem)=>{
  const n=5,m=4,P=(i,j)=>{const u=i/n,v=j/m,p=mid(mid(c,d,u),mid(a,b,u),v);p[2]-=.04*sin(PI*u)*sin(PI*(.12+v*.76));return p}
  k.mat('cloth','#b9b4a6');for(let i=0;i<n;i++)for(let j=0;j<m;j++)k.face([P(i,j),P(i+1,j),P(i+1,j+1),P(i,j+1)])
  k.mat('cloth','#a3a298');for(let i=0;i<n;i++)for(let j=0;j<m;j++)k.face([P(i,j+1),P(i+1,j+1),P(i+1,j),P(i,j)].map(p=>[p[0],p[1],p[2]-.006]))
  // white hem along the garden side, never quite even
  if(hem){k.mat('cloth','#f4f0e6');const H=u=>.135+.035*sin((a[0]+(b[0]-a[0])*u)*1.1)+.012*sin(u*9+a[0]*3);for(let i=0;i<n;i++){const p=P(i,0),q=P(i+1,0);sheet(k,[[p[0],p[1],p[2]-H(i/n)],[q[0],q[1],q[2]-H((i+1)/n)],[q[0],q[1],q[2]+.012],[p[0],p[1],p[2]+.012]],0)}}
 }
 k.use('cloth','#918d82',()=>{
  for(let i=0;i<lines.length-1;i++){const [a,c]=lines[i],[b,d]=lines[i+1];k.piece({birth:.14+i*.006,style:'show'},()=>panel([a,-.01,zt],[b,-.01,zt],[c,-o,ze],[d,-o,ze],true))}
  k.piece({birth:.2,style:'show'},()=>{panel([W+.01,0,zt],[W+.01,r.y,r.z],[W+s,-o,ze],[W+e.x,e.y,e.z]);panel([-.01,r.y,r.z],[-.01,0,zt],[-e.x,e.y,e.z],[-s,-o,ze])})})
}
function additions(k,signs){
 awning(k)
 // thin hoods linked from arch to arch
 const Rh=2.11,zc=7.515,th=.08,m=BAYS.map(([a,b])=>(a+b)/2),v=[.26,3.27,6.2,8.8,11.4,14.24,17.16]
 m.forEach((x,i)=>k.piece({birth:.36+i*.012},()=>{
  const A=Math.asin((v[i]-x)/Rh),B=Math.asin((v[i+1]-x)/Rh),n=16,P=(q,t,y)=>[x+(Rh+t)*sin(q),y,zc+(Rh+t)*cos(q)],N=(q,s)=>[s*sin(q),0,s*cos(q)]
  for(let j=0;j<n;j++){const a=A+(B-A)*j/n,b=A+(B-A)*(j+1)/n
   k.use('limewash','#d9d3c5',()=>{k.face([P(a,th,-.34),P(b,th,-.34),P(b,th,0),P(a,th,0)],{normals:[N(a,1),N(b,1),N(b,1),N(a,1)]});k.face([P(a,0,-.34),P(b,0,-.34),P(b,th,-.34),P(a,th,-.34)])})
   k.use('limewash','#8f918e',()=>k.face([P(a,0,0),P(b,0,0),P(b,0,-.34),P(a,0,-.34)],{normals:[N(a,-1),N(b,-1),N(b,-1),N(a,-1)]}))}
  if(i===0||i===5)k.use('limewash','#d9d3c5',()=>{const q=i?B:A,p=[P(q,0,0),P(q,0,-.34),P(q,th,-.34),P(q,th,0)];k.face(i?[...p].reverse():p)})
  k.use('limewash',TRIM,()=>frustum(k,min(max(v[i],.36),17.04),-.1,8.88,9.05,.05,.07,.06,.13,{bottom:true}))
 }))
 // fretted fringe under the crowns of the upper arches, front and sides
 const fringe=(h,b,y=.07)=>k.piece({birth:b,style:'pop'},()=>k.use('paint','#e6dfd0',()=>{
  const g=arc(h),R=g.r-.004,n=Math.round(2*g.A*R/.115),P=(q,d)=>[g.m+(R-d)*sin(q),y,g.o+(R-d)*cos(q)],B=p=>[p[0],y+.02,p[2]]
  for(let i=0;i<n;i++){const a=-g.A+2*g.A*i/n,b=-g.A+2*g.A*(i+1)/n,w=b-a,p=[P(a,.1),P(a+w*.12,.16),P(a+w*.32,.195),P(a+w*.5,.205),P(a+w*.68,.195),P(a+w*.88,.16),P(b,.1),P(b,0),P(a,0)];k.face(p);k.face([...p].reverse().map(B));for(let j=0;j<6;j++)k.fine(()=>k.face([p[j],B(p[j]),B(p[j+1]),p[j+1]]),.9)}
 }))
 BAYS.forEach(([a,b],i)=>fringe({a,b,s:UPP.spring,c:UPP.crown},.6+i*.02));k.side(W,0,W,D,0,()=>fringe({a:.6,b:2,s:UPP.spring,c:UPP.crown},.72));k.side(0,D,0,0,0,()=>fringe({a:12,b:13.4,s:UPP.spring,c:UPP.crown},.6))
 // clock gable: upright boards between white raking cornices
 const gx=8.82,g0=6.04,g1=11.61,gz=PARAPET+.02,ga=12.36,y=.05,H=x=>gz+(ga-.3-gz)*(1-Math.abs(x-gx)/((g1-g0)/2-.58))
 k.piece({birth:.7},()=>k.use('paint','#d5cebd',()=>{const w=.139;for(let i=0;i<Math.floor((g1-g0-1)/w);i++){const a=g0+.5+i*w,b=a+w-.012,q=i%2*.006;if(H(a)<gz+.01&&H(b)<gz+.01)continue;const c=max(gz,H(a)),d=max(gz,H(b)),p=[[a,y-q,gz],[b,y-q,gz],[b,y-q,d]];if(a<gx&&b>gx)p.push([gx,y-q,H(gx)]);p.push([a,y-q,c]);k.face(p)}
  k.face([[g1-.1,y+.03,gz],[g0+.1,y+.03,gz],[gx,y+.03,ga-.05]]);k.mat('paint','#8f8672');for(const x of [7.2,gx,10.4]){k.box(x-.04,y+.03,gz,x+.04,y+.11,H(x));k.tube([[x,y+.08,H(x)-.15],[x,1.2,ROOFZ]],.03,4)}}))
 k.piece({birth:.74},()=>k.use('paint','#ebe6d9',()=>{const p=[[-.36,-.1],[-.36,.025],[-.22,.025],[-.2,.045],[-.17,.045],[-.15,.02],[-.14,.02],[-.14,.115],[-.02,.13],[.03,.165],[.03,-.12],[-.36,-.1]];raking(k,[g0,gz],[gx,ga],p);raking(k,[gx,ga],[g1,gz],p);k.box(g0+.05,-.05,gz-.01,g1-.05,.06,gz+.07,'')}))
 const cx=8.78,cz=11.5,cr=.315,face=signs.draw('garden house clock 1931',300,300,g=>{
  g.translate(150,150);g.fillStyle='#ece7da';g.beginPath();g.arc(0,0,148,0,7);g.fill();g.strokeStyle='#33302b';g.lineWidth=5;g.beginPath();g.arc(0,0,136,0,7);g.stroke();g.fillStyle='#2a2825';g.textAlign='center';g.textBaseline='middle';g.font="700 34px 'HKSH Roman',Georgia,serif"
  ;['XII','I','II','III','IIII','V','VI','VII','VIII','IX','X','XI'].forEach((s,i)=>{g.save();g.rotate(i*PI/6);g.translate(0,-108);g.fillText(s,0,0);g.restore()});for(let i=0;i<60;i++){g.save();g.rotate(i*PI/30);g.fillRect(-1.2,-135,2.4,i%5?7:12);g.restore()}
  const hand=(a,l,w)=>{g.save();g.rotate(a);g.beginPath();g.moveTo(-w,18);g.lineTo(-w*.8,-l*.7);g.lineTo(0,-l);g.lineTo(w*.8,-l*.7);g.lineTo(w,18);g.fill();g.restore()};hand((11+32/60)*PI/6,66,6);hand(32*PI/30,104,4)})
 k.piece({birth:.8,style:'pop'},()=>{
  const n=28,ring=(r0,y0,r1,y1)=>{for(let i=0;i<n;i++){const a=i/n*2*PI,b=(i+1)/n*2*PI,P=(q,r,y)=>[cx+cos(q)*r,y,cz+sin(q)*r];k.face([P(a,r0,y0),P(b,r0,y0),P(b,r1,y1),P(a,r1,y1)])}}
  k.use('paint','#77726a',()=>{ring(cr+.022,.05,cr+.022,-.055);ring(cr+.022,-.055,cr-.012,-.07);ring(cr-.012,-.07,cr-.012,-.045)});k.sign(face,cx-cr,cz-cr,cr*2,cr*2,{y:-.05})})
 // round vent beside the clock, three opal globes on the middle post, a framed notice on the pier between the doors
 k.piece({birth:.8},()=>{const o=Array.from({length:12},(_,i)=>[9.27+.07*cos(i*PI/6),.02,11.15+.07*sin(i*PI/6)]);k.use('iron',IRON,()=>k.face(o));k.use('paint',TRIM,()=>k.tube(o,.017,5,true))})
 k.piece({birth:.88,style:'pop'},()=>{k.use('iron',IRON,()=>{k.tube([[8.55,-.1,10.62],[8.7,-.06,10.5],[8.85,-.1,10.62]],.012,5);k.tube([[8.7,-.02,10.5],[8.7,-.13,10.38]],.012,5)});k.use('glow',OPAL,()=>{for(const [x,z] of [[8.55,10.72],[8.85,10.72],[8.7,10.32]])ball(k,x,-.13,z,.095,12)});k.lamp(8.7,-.4,10.6,{power:.2,radius:5})})
 k.piece({birth:.9,style:'pop'},()=>{const x=8.8,e=signs.draw('hospital notice 1930',220,340,(g,w,h)=>{g.fillStyle='#e9e4d4';g.fillRect(0,0,w,h);g.fillStyle='#2b2823';g.textAlign='center';g.textBaseline='middle';g.font="700 44px 'HKSH Serif',serif";g.fillText('院醫和養',w/2,48);g.font="500 26px 'HKSH Serif',serif";g.fillText('間時症診',w/2,100);g.globalAlpha=.75;for(let i=0;i<8;i++){const l=[128,142,96,150,120,138,90,60][i];g.fillRect(w/2-l/2,138+i*23,l,5)}})
  k.use('varnish','#2f2a25',()=>{k.box(x-.23,-.06,3.12,x+.23,-.012,3.8,'k')});k.sign(e,x-.195,3.16,.39,.6,{y:-.064})})
}
// The house as the racecourse view of 1958 shows it: two bays, their upper arches walled up round casements, the clay roof
// replaced by a terrace under a flat shelter, the side balcony gone. The second window stands open for the lamp.
const LATE=[2.06,4.25]
function cutDown(k){
 const L=UPP,fill=(a,b,h,t)=>k.piece({birth:t},()=>k.frame(0,.07,0,0,()=>{k.use('limewash',WALL,()=>pierced(k,a-.02,b+.02,L.floor,L.crown+.02,[h],{t:.12,back:INNER,born:()=>t}));k.use('limewash',TRIM,()=>k.box(h.a-.06,-.09,h.z-.08,h.b+.06,.05,h.z,'k'))}))
 const win=(m,w)=>({a:m-w/2,b:m+w/2,z:7.6,s:9.12,c:9.12})
 LATE.forEach((m,i)=>{const h=win(m,1.24);fill(...BAYS[i],h,.3+i*.05);k.piece({birth:.7+i*.05,style:'pop'},()=>{
  if(!i){k.window(h.a,h.z,1.24,1.52,{y:.1,cols:4,rows:3,bar:.035,sill:0,colour:SASH,v0:L.floor});return}
  k.use('paint',SASH,()=>{for(const x of [h.a,h.b-.06])k.box(x,.09,h.z,x+.06,.17,h.c);k.box(h.a,.09,h.c-.06,h.b,.17,h.c,'t');k.box(h.a,.09,h.z,h.b,.17,h.z+.05)
   const sash=()=>{for(const x of [0,.5])k.box(x,0,h.z+.05,x+.05,.04,h.c-.06,'');for(const z of [h.z+.05,h.z+.5,h.z+.96,h.c-.11])k.box(.05,0,z,.5,.04,z+.045,'');k.glass(.05,h.z+.09,.5,h.c-.1,{y:.02,type:'roof',tint:'#c9cfc6'})};k.frame(h.a+.05,.09,0,-104,sash);k.frame(h.b-.05,.09,0,104,()=>k.frame(-.55,0,0,0,sash))})})})
 // left side: the arch closed in the same way, breast walls under the French windows, a hood over the middle one
 onSide(k,true,()=>{const {span}=sideOf(true),[a,b]=span(.6,2),h=win((a+b)/2,.96);fill(a,b,h,.4);k.piece({birth:.78,style:'pop'},()=>k.window(h.a,h.z,.96,1.52,{y:.1,cols:3,rows:3,bar:.035,sill:0,colour:SASH,v0:L.floor}))
  DOORS.forEach((d,i)=>{const [p,q]=span(...d);k.piece({birth:.44+i*.03},()=>{k.use('limewash',WALL,()=>k.box(p,0,L.floor-.02,q,.075,7.42,'k'));k.use('limewash',TRIM,()=>k.box(p-.14,-.11,7.42,q+.14,.07,7.5,'k'))})})
  const [p,q]=span(...DOORS[1]);k.piece({birth:.6},()=>k.use('limewash',ARCHI,()=>archivolt(k,{a:p-.14,b:q+.14,s:9.24,c:9.52},ARCHPROFILE,{drop:9.16})))})
 // end wall where the rest was taken away
 k.frame(CUT+.012,0,0,0,()=>k.side(0,0,0,D,0,()=>{
  const row=(z,c)=>[4.6,7.4,10.6].map(v=>({a:v-.5,b:v+.5,z,s:c,c})),g=[{a:3.4,b:4.4,z:.05,s:2.15,c:2.15},...row(3.3,5).slice(1)],u=row(7.4,9.1)
  k.use('limewash','#d3ccbb',()=>{pierced(k,-.01,D,-2.2,6.4,g,{t:.012,back:INNER,born:x=>.12+jit(x)});pierced(k,-.01,D,6.4,ROOFZ,u,{t:.012,back:INNER,born:x=>.2+jit(x)})})
  for(const h of [...g.slice(1),...u])k.piece({birth:.7,style:'pop'},()=>{k.use('limewash',TRIM,()=>k.window(h.a,h.z,1,h.c-h.z,{y:-.05,cols:2,rows:3,colour:SASH,sill:.08,sillOut:.12,u0:h.a,v0:h.z>6?UPP.floor:LOW.floor}))})
  k.piece({birth:.72,style:'pop'},()=>k.use('paint','#66736a',()=>{const h=g[0];k.box(h.a-.08,-.05,h.z,h.b+.08,0,h.c+.08,'k');k.box(h.a,-.075,h.z,h.b,-.05,h.c,'k')}))
 }))
 // roof terrace with parapet to the new end and the rear, and the shelter over it
 k.piece({birth:.25},()=>{k.use('concrete','#8b8579',()=>k.box(.28,.28,ROOFZ-.05,CUT,D,ROOFZ+.03));k.use('limewash',WALL,()=>{k.box(CUT-.16,.02,ROOFZ,CUT+.02,D,PARAPET);k.box(-.02,D-.16,ROOFZ,CUT,D+.02,PARAPET);k.box(-.02,2.1,ROOFZ,.16,D,PARAPET)})})
 k.piece({birth:.45},()=>k.use('paint','#cfc9bb',()=>{for(const x of [.3,2.4,4.4,CUT-.12])for(const y of [.18,3.6,7.2,10.8,D-.2])if(x<.4||x>6||y<.3||y>13)k.box(x-.045,y-.045,ROOFZ,x+.045,y+.045,12.14)}))
 // boarded laundry under its back half and a wind screen beside it; in the photograph the space below the shelter is dark
 k.piece({birth:.5},()=>{k.use('timber','#6d665b',()=>{k.box(.34,5.2,ROOFZ+.03,CUT-.2,D-.2,12.04,'');k.box(CUT-.12,.35,PARAPET-.02,CUT-.07,5.2,12.04,'');for(const y of [1.5,2.75,4])k.box(CUT-.17,y-.04,ROOFZ+.03,CUT-.12,y+.04,12.04,'');k.fine(()=>{for(let x=.6;x<CUT-.3;x+=.3)k.box(x-.012,5.18,ROOFZ+.05,x+.012,5.2,12.02,'ktb')})});k.use('paint',LEAF,()=>{for(const x of [1.1,4.2])k.box(x,5.15,ROOFZ+.05,x+.85,5.2,11.95,'k')});k.use('paint',SASH,()=>k.window(2.5,11,1.2,.8,{y:5.1,cols:3,rows:1,sill:0,colour:SASH,v0:UPP.top}))})
 k.piece({birth:.55,style:'pop'},()=>{k.use('iron','#6b6a64',()=>{k.box(-.25,-.3,12.14,CUT+.3,D+.25,12.2,'');for(let y=.2;y<D;y+=1.7)k.box(-.2,y-.04,12.02,CUT+.25,y+.04,12.14,'t')});k.use('paint','#d8d3c6',()=>k.sweep([[0,0],[.03,0],[.03,.14],[0,.14]],loop(-.25,-.3,CUT+.3,D+.25),12.1,{closed:true}))})
}
// The lamp that stays lit: an opal bowl on a chain, just inside the fourth upper arch.
const LAMP=[10.1,.95,8.2]
function lampKit(k){
 const [x,y,z]=LAMP;k.piece({style:'show'},()=>{
  k.use('gold','#8a6b39',()=>{k.lathe([[.085,-.05],[.085,-.02],[.05,0]],x,y,UPP.ceil,14);k.cylinder(x,y,z+.3,UPP.ceil-.03,.007,.007,6,{caps:false});k.lathe([[.012,.3],[.03,.27],[.035,.24],[.02,.21],[.06,.185],[.105,.17],[.11,.15],[.095,.14]],x,y,z,14);for(let i=0;i<3;i++){const a=i*2*PI/3;k.tube([[x+.1*cos(a),y+.1*sin(a),z+.16],[x+.07*cos(a),y+.07*sin(a),z+.24],[x+.01*cos(a),y+.01*sin(a),z+.3]],.005,4)}k.lathe([[.012,0],[.02,.02],[.008,.05]],x,y,z-.205,8)})
  k.use('lamp','#ffd08c',()=>k.lathe([[1e-5,-.17],[.06,-.162],[.115,-.13],[.155,-.075],[.17,-.01],[.16,.05],[.13,.105],[.095,.145]],x,y,z,20))
 });k.lamp(x,y,z,{colour:[1,.7,.38],power:1.5,radius:6.5})
}

// ---------- the pavilion behind
// House frame. Over the garden house's right shoulder the 1931 picture shows its verandah: a floor nearly level with the
// upper storey, slender posts, a white fascia and two short tiled slopes with a gap between. What carries it and what lies
// behind the front rooms is a guess. It has gone by 1958.
const PAV={x0:12.9,x1:21.67,y:15.95,wall:17.7,end:20.62,back:21.3,f:6.35,e:9.5,top:10.23}
function pavilion(k){
 const {x0,x1,y,wall,end,back,f,e,top}=PAV,T={base:.02,floor:.22,wall:.3,post:.44,roof:.56,tile:.62,fit:.84},white='#cbc3b1',X0=12.6,X1=22.3,Y0=15.3,Y1=24.2,z1=f-.25,o=(m,w,z,s,c=s)=>({a:m-w/2,b:m+w/2,z,s,c,n:0})
 // two low floors for kitchen, stores and staff, rendered and weathered
 const under=[[o(1.5,1.1,.05,2,2.3),o(4.1,.95,1.1,2.35),o(6.7,.95,1.1,2.35)],[o(1.7,1.1,.05,2,2.3),o(4.4,.95,1.1,2.35),o(7.1,.95,1.1,2.35)],[],[o(2.4,.95,1.1,2.35),o(6.2,.95,1.1,2.35)]],over=[[1.5,4.1,6.7],[1.7,4.4,7.1],[2,4.9,7.8],[2.4,6.2]].map(l=>l.map(m=>o(m,.95,3.75,4.95)))
 loop(X0,Y0,X1,Y1).forEach(([a,b],i,l)=>{const [c,d]=l[(i+1)%4];k.side(a,b,c,d,0,L=>{
  k.use('stucco','#a8a195',()=>{pierced(k,0,L,-2.4,3,under[i],{t:.45,born:x=>T.base+jit(x,.03)});pierced(k,0,L,3,z1,over[i],{t:.45,born:x=>T.base+.08+jit(x,.03)})})
  for(const h of [...under[i],...over[i]])k.piece({birth:T.fit,style:'pop'},()=>{if(h.c>h.s)k.use('paint','#5f6a61',()=>k.box(h.a,.24,h.z,h.b,.3,h.c));else k.use('granite',STEP,()=>k.window(h.a,h.z,h.b-h.a,h.c-h.z,{y:.18,sill:.09,sillOut:.06,cols:2,rows:2,colour:'#8f897b',u0:h.a,v0:h.z>3?3:0}))})})})
 k.piece({birth:T.base+.1},()=>k.use('stucco','#b8b1a4',()=>k.sweep([[0,0],[.05,.02],[.05,.13],[0,.16]],loop(X0,Y0,X1,Y1),2.94,{closed:true})))
 k.piece({birth:T.floor},()=>{k.use('limewash',white,()=>k.sweep([[0,0],[.06,.02],[.06,.24],[0,.25]],loop(X0,Y0,X1,Y1),z1,{closed:true}));k.use('concrete','#9b9588',()=>k.box(X0,Y0,z1+.05,X1,Y1,f));quarry(k,x0-.25,y+.02,21.62,wall,f+.012,{seed:91});quarry(k,end+.02,wall,21.62,back,f+.012,{seed:92})})
 k.piece({birth:T.floor+.02},()=>{k.use('limewash',white,()=>{k.box(16.35,Y0,f,X1,Y0+.1,f+.28);k.box(X1-.1,Y0+.1,f,X1,Y1-.2,f+.28);k.box(16.35,Y0+.1,f,16.45,y-.02,f+.28)});k.use('ground','#5b4c3c',()=>{k.box(16.45,Y0+.1,f,X1-.1,y-.02,f+.16);k.box(21.7,y-.02,f,X1-.1,back,f+.16)})})
 // front range: a painted partition with a window pair, its breast panels, and two doors
 const glaze=(a,b,z,c,q={})=>k.piece({birth:T.fit,style:'pop'},()=>k.use('paint',SASH,()=>k.window(a,z,b-a,c-z,{y:.06,cols:2,rows:2,sill:.06,sillOut:.05,colour:SASH,u0:a,v0:f,...q})))
 const door=(a,b,c,open)=>k.piece({birth:T.fit,style:'pop'},()=>{k.use('paint',SASH,()=>{for(const x of [a,b-.06])k.box(x,.02,f,x+.06,.14,c);k.box(a,.02,c-.06,b,.14,c,'t')});k.use('paint',LEAF,()=>k.frame(a+.06,.12,0,open,()=>{const w=b-a-.12;k.box(0,0,f+.02,w,.045,c-.07,'');for(const v of [.2,1.25])k.box(.1,-.012,f+v,w-.1,.057,f+v+.85,'')}))})
 shaded(k,(a,b,c)=>dusk(wall-y,f,9.3,1.15)(a,b-y,c),()=>k.side(x0,wall,end,wall,0,L=>{
  const pair=o(5.02,1.78,7.82,8.75),h=[o(1.55,1,f,8.6),o(3.05,1.2,7.29,8.75),pair,o(6.47,.9,f,8.7)];k.use('paintwall',white,()=>pierced(k,0,L,f,10,h,{t:.22,back:INNER,born:x=>T.wall+jit(x)}))
  door(h[0].a,h[0].b,8.6,0);glaze(h[1].a,h[1].b,h[1].z,h[1].c,{rows:3});for(const q of [0,1])glaze(pair.a+q*.93,pair.a+q*.93+.85,7.82,8.75,{cols:1,rows:2,bar:.06});door(h[3].a,h[3].b,8.7,72)
  k.piece({birth:T.fit-.05},()=>{k.use('paint','#c3bdad',()=>{k.box(pair.a+.85,-.03,f,pair.a+.93,.2,8.8);k.box(pair.a-.04,-.025,7.29,pair.b+.04,0,7.76,'kb');for(const q of [0,1])k.box(pair.a+q*.93+.06,-.018,f+.18,pair.a+q*.93+.79,0,7.18,'k');k.box(7.23,-.05,f,7.64,0,8.66,'kb')});k.use('paint',TIMBER,()=>{k.box(0,-.03,8.84,L,0,8.94,'k');k.box(0,-.03,f,L,0,f+.14,'k')})})}))
 k.side(end,wall,end,back,0,L=>{const h=[o(1.25,.9,f,8.6),o(2.7,1,7.25,8.7)];k.use('paintwall',white,()=>pierced(k,0,L,f,10,h,{t:.22,back:INNER,born:x=>T.wall+.03+jit(x)}));door(h[0].a,h[0].b,8.6,0);glaze(h[1].a,h[1].b,7.25,8.7,{rows:3})})
 k.side(end,back,x0,back,0,L=>{const h=[o(1.7,1,7.25,8.7),o(3.9,.9,f,8.6),o(6.1,1,7.25,8.7)];k.use('paintwall',white,()=>pierced(k,0,L,f,9.4,h,{t:.22,back:INNER,born:x=>T.wall+.05+jit(x)}));glaze(h[0].a,h[0].b,7.25,8.7,{rows:3});door(h[1].a,h[1].b,8.6,0);glaze(h[2].a,h[2].b,7.25,8.7,{rows:3})})
 k.side(x0,back,x0,wall,0,L=>{const h=[o(1.8,1.1,7.25,8.7)];k.use('paintwall',white,()=>pierced(k,0,L,f,10,h,{t:.22,back:INNER,born:x=>T.wall+.07+jit(x)}));glaze(h[0].a,h[0].b,7.25,8.7,{rows:3})})
 k.piece({birth:T.wall+.08},()=>k.use('limewash',INNER,()=>k.box(16.5,wall+.2,f,16.7,back-.2,9.3)))
 // posts, beam and boarded ceiling
 k.piece({birth:T.post},()=>k.use('paint',TRIM,()=>{for(const [x,v] of [[12.98,16.1],[14.5,16.1],[16.05,16.1],[17.62,16.1],[19.3,16.1],[21.5,16.1],[21.5,17.25],[21.5,18.9],[21.5,20.6]]){k.cylinder(x,v,f,9.24,.045,.038,8);k.cylinder(x,v,f,f+.05,.075,.065,8)}}))
 k.piece({birth:T.post+.05},()=>k.use('paint','#efe9dc',()=>{k.box(X0-.05,y+.02,9.22,21.62,y+.07,9.47,'');k.box(21.57,y+.02,9.22,21.62,back+.12,9.47,'')}));k.piece({birth:T.post+.07},()=>k.use('timber',BOARD,()=>k.box(X0,y+.05,9.3,21.58,back+.12,9.36,'t')))
 k.piece({birth:T.fit,style:'pop'},()=>k.use('timber','#6b6256',()=>{for(const z of [.5,.92]){k.tube([[12.98,16.1,f+z],[14.9,16.1,f+z]],.022,5);k.tube([[16.1,16.1,f+z],[21.5,16.1,f+z],[21.5,back,f+z]],.022,5)}}))
 // flat lime-concrete roofs edged by the two tiled skirts
 const a1=17.3,b0=18.12,b1=20.84,g=16.97,Y=back+.12,skirt={pitch:.245,r:.062,tint:'#4f463f'}
 k.piece({birth:T.roof},()=>{k.use('limewash','#a79f8f',()=>{k.box(X0,g,9.36,a1,Y,10.12);k.box(b0,g,9.36,b1,Y,10.12);k.box(a1,g,9.36,b0,Y,9.44)});k.use('limewash',RIDGE,()=>{for(const [p,q] of [[X0,a1],[b0,b1]])k.sweep([[-.09,0],[.03,0],[.03,.1],[-.09,.1],[-.09,0]],loop(p,g,q,Y),10.14,{closed:true})})})
 k.piece({birth:T.tile},()=>{tiled(k,[X0,y,e],[18.04,y,e],[X0,g,top],[a1,g,top],{...skirt,seed:61});tiled(k,[18.04,y,e],[18.04,Y,e],[a1,g,top],[a1,Y,top],{...skirt,seed:62})})
 k.piece({birth:T.tile+.05},()=>{tiled(k,[18.14,y,e],[x1,y,e],[18.14,g,top],[b1,g,top],{...skirt,seed:63});tiled(k,[x1,y,e],[x1,Y,e],[b1,g,top],[b1,Y,top],{...skirt,seed:64})})
 k.piece({birth:T.tile+.08},()=>k.use('limewash',RIDGE,()=>{k.tube([[18.04,y,e+.03],[a1,g,top+.03]],.07,6);k.tube([[x1,y,e+.03],[b1,g,top+.03]],.07,6);k.face([[18.12,g,9.4],[18.12,y,9.4],[18.12,y,e+.02],[18.12,g,top+.02]]);k.face([[X0,g,9.4],[X0,y,9.4],[X0,y,e+.02],[X0,g,top+.02]]);k.box(18.04,y+.02,9.4,18.14,g,9.5);for(const [p,q] of [[18.04,a1],[x1,b1]])k.face([[p,Y,9.4],[q,Y,9.4],[q,Y,top+.02],[p,Y,e+.02]])}))
 for(const x of [14.8,19.9])globe(k,x,16.9,9.3,.5,{r:.1,b:T.fit+.04})
 // plank bridge from the upper storey of the garden house
 k.piece({birth:T.floor+.04},()=>k.use('timber','#8d8069',()=>{for(let i=0;i<10;i++)k.box(14.98,14.06+i*.192,6.46,16.02,14.24+i*.192,6.5,'');for(const x of [15.08,15.84])k.box(x,14,6.28,x+.08,15.98,6.46,'t')}))
 k.piece({birth:T.fit+.02,style:'pop'},()=>k.use('timber','#7a705f',()=>{for(const x of [15,16]){k.tube([[x,14.1,7.45],[x,15.95,7.45]],.028,6);k.tube([[x,14.1,7],[x,15.95,7]],.018,5);for(const v of [14.16,15.1,15.93])k.box(x-.03,v-.03,6.4,x+.03,v+.03,7.45)}}))
 // drying yard behind, with a breast wall, the kitchen flue and the day's sheets
 k.piece({birth:T.wall+.1},()=>k.use('limewash',white,()=>{k.box(X0,Y1-.16,f,X1,Y1,f+.95,'b');k.box(X0,back+.3,f,X0+.16,Y1-.16,f+.95,'bk');k.box(X1-.16,back+.3,f,X1,Y1-.16,f+.95,'bk');k.box(12.95,23.2,f,13.55,23.8,10.7);k.sweep([[0,0],[.06,.03],[.06,.12],[0,.15]],loop(12.95,23.2,13.55,23.8),10.55,{closed:true})}))
 k.piece({birth:T.fit+.05,style:'pop'},()=>{k.use('bamboo',CANE,()=>{for(const x of [14.6,17.6,20.6])k.cylinder(x,22.8,f,f+1.95,.024,.02,6);k.tube([[14.4,22.8,f+1.88],[17.6,22.8,f+1.82],[20.8,22.8,f+1.88]],.014,5)});k.use('cloth','#dcd8cc',()=>{for(const [x,w,h] of [[14.9,.8,1.3],[15.9,.85,1.35],[16.9,.5,.8],[18,.9,1.4],[19.1,.85,1.3]])sheet(k,[[x,22.81,f+1.85-h],[x+w,22.81,f+1.85-h],[x+w,22.81,f+1.86],[x,22.81,f+1.86]],.004)})})
}
// ---------- the plain white block that took its place after the war
// Site frame. The racecourse view of 1958 gives its front line, width, height, ledge and the three small windows on top.
const BLOCK={x:-7.3,y:0,w:7.37,d:13.4}
function block(k){
 const {w,d}=BLOCK,F=.3,M=4.8,Z=9.35,R=12.5,T={base:.02,wall:.08,floor:.22,wall1:.26,ledge:.42,wall2:.48,roof:.7,fit:.84},white='#dcd6c8',o=(m,q,z,c)=>({a:m-q/2,b:m+q/2,z,s:c,c,n:0})
 const low=[[o(1.4,1.1,F,2.5),o(3.7,1.1,1.2,2.9),o(5.9,1.1,1.2,2.9)],[o(1.9,1.1,1.2,2.9),o(4.8,1.1,1.2,2.9)],[],[o(8.6,1.1,1.2,2.9),o(11.5,1.1,1.2,2.9)]]
 const mid=[[1.5,3.7,5.9],[1.9,4.8,7.9,11],[1.4,3.7,6],[2.4,5.5,8.6,11.5]].map(l=>l.map(m=>o(m,1.1,5.8,7.6))),high=[[2.365,4.335,6.285].map(m=>o(m,.86,10.92,11.76)),...[[1.9,4.8,7.9,11],[1.4,3.7,6],[2.4,5.5,8.6,11.5]].map(l=>l.map(m=>o(m,1,10.4,11.76)))]
 loop(0,0,w,d).forEach(([a,b],i,l)=>{const [c,e]=l[(i+1)%4];k.side(a,b,c,e,0,L=>{
  k.use('limewash',white,()=>{pierced(k,0,L,-2.4,M,low[i],{t:.3,back:INNER,born:x=>T.wall+jit(x)});pierced(k,0,L,M,Z,mid[i],{t:.3,back:INNER,born:x=>T.wall1+jit(x)});pierced(k,0,L,Z,13,high[i],{t:.26,back:INNER,born:x=>T.wall2+jit(x)})})
  for(const [set,v] of [[low[i],F],[mid[i],M],[high[i],Z]])set.forEach((h,j)=>k.piece({birth:T.fit+j*.01,style:'pop'},()=>{
   if(h.z===F)k.use('paint','#66736a',()=>{k.box(h.a,.1,h.z,h.b,.15,h.c);for(const u of [.1,.6])for(const q of [.2,1.2])k.box(h.a+u,.085,h.z+q,h.a+u+.4,.1,h.z+q+.8,'k')})
   else k.use('limewash',TRIM,()=>k.window(h.a,h.z,h.b-h.a,h.c-h.z,{y:.12,cols:h.b-h.a<.9?1:2,rows:h.c-h.z<1?1:3,sill:.08,colour:SASH,u0:h.a,v0:v}))}))
  k.piece({birth:T.ledge},()=>k.use('limewash','#efeadd',()=>k.sweep([[0,-.06],[.1,-.03],[.2,0],[.2,.2],[0,.24]],[[0,0],[L,0]],Z)))
  k.piece({birth:T.roof+.02},()=>k.use('limewash',TRIM,()=>{k.sweep([[0,-.05],[.07,-.02],[.12,0],[.12,.08],[0,.11]],[[0,0],[L,0]],12.26);k.sweep([[-.2,0],[.04,0],[.04,.1],[-.2,.1]],[[0,.02],[L,.02]],13)}))
 })})
 const slab=(z,b)=>k.piece({birth:b},()=>k.use('concrete','#9b9588',()=>k.box(.28,.28,z-.25,w-.28,d-.28,z,'')));slab(F,T.base+.03);slab(M,T.floor);slab(Z,T.ledge);slab(R,T.roof)
 k.piece({birth:T.base},()=>k.use('granite','#8f8777',()=>k.prism(loop(-.04,-.04,w+.04,d+.04),-2.4,.2,{top:false})))
 k.use('limewash',INNER,()=>{for(const [z0,z1,b] of [[F,M-.25,T.wall],[M,Z-.25,T.wall1],[Z,R-.25,T.wall2]])k.piece({birth:b+.05},()=>{k.box(.3,5.2,z0,w-.3,5.35,z1);k.box(3.3,5.35,z0,3.45,d-.3,z1)})})
 // low tank and hatch at the back of the roof, washing poles, pipes, two steps
 k.piece({birth:T.fit+.03,style:'pop'},()=>{k.use('concrete','#a39d90',()=>{k.box(4.4,10.2,R,6.8,12.6,R+.95);k.box(.9,9.8,R,2.2,11.6,R+.8)});k.use('paint',PIPE,()=>{for(const [x,y] of [[-.1,6.9],[w+.1,6.4]]){k.cylinder(x,y,0,12.2,.05,.05,8);for(const z of [2,5,8,11])k.cylinder(x,y,z,z+.1,.065,.065,8)}});k.use('bamboo',CANE,()=>{for(const x of [1.6,5.6])k.cylinder(x,7,R,R+1.75,.022,.02,6);k.tube([[1.5,7,R+1.7],[5.7,7,R+1.7]],.014,5)})})
 k.piece({birth:T.floor},()=>k.use('granite',STEP,()=>{for(const i of [0,1])k.box(.7,-.7+i*.35,-.4,2.1,0,.15+i*.15)}))
}

// ---------- the private wards of 1928
// Four rooms on two floors, each with its own piece of verandah, on the back edge of the terrace. Timber frame first,
// brick between, then plaster, tiles and joinery.
const WARD={x:-27.44,y:-14.58,z:8.9,deg:36.87,w:15,d:8.6,v:2.1,f:.55,u:4.15,e:7.75}
const WX=[.15,3.1,6.05,8.95,11.9,14.85]
function wardOpenings(){
 const o=(m,q,z,c)=>({a:m-q/2,b:m+q/2,z,s:c,c}),mid=WX.slice(0,5).map((x,i)=>(x+WX[i+1])/2),{f,u}=WARD
 return [f,u].map(z=>({front:mid.map((m,i)=>o(m,i===2?1.3:1.24,z,z+2.75)),right:[o(1.7,1.1,z+.9,z+2.6),o(4.7,1.1,z+.9,z+2.6)],back:mid.map((m,i)=>i===2&&z===f?o(m,1.1,z,z+2.2):o(m,i%2?.7:1.1,z+(i%2?1.3:.9),z+2.6)).reverse().map(h=>({...h,a:WARD.w-h.b,b:WARD.w-h.a})).sort((p,q)=>p.a-q.a),left:[o(1.8,1.1,z+.9,z+2.6),o(4.8,1.1,z+.9,z+2.6)]}))
}
const wardSides=(k,fn)=>{const {w,d,v}=WARD;[['front',0,v,w,v],['right',w,v,w,d],['back',w,d,0,d],['left',0,d,0,v]].forEach(([n,a,b,c,e])=>k.side(a,b,c,e,0,L=>fn(n,L)))}
function wardFrame(k){
 const {w,d,v,f,u,e}=WARD,O=wardOpenings(),post=(x,y,z0,z1,b,s=.09)=>k.piece({birth:b},()=>k.box(x-s,y-s,z0,x+s,y+s,z1))
 // granite footings and sleeper walls
 k.use('granite','#918878',()=>{for(const [a,b,c,g,t] of [[-.12,v-.1,w+.12,v+.35,0],[-.12,d-.35,w+.12,d+.12,.02],[-.12,v,.35,d,.03],[w-.35,v,w+.12,d,.03],[5.8,v,6.2,d,.05],[8.8,v,9.2,d,.05],[-.12,-.12,w+.12,.24,.01]])k.piece({birth:.01+t},()=>k.box(a,b,-1.6,c,g,f-.14))})
 k.use('timber','#a1927a',()=>{
  const floor=(z,b)=>{for(let x=.4;x<w;x+=.9)k.piece({birth:b+x*.002},()=>k.box(x-.035,.1,z-.235,x+.035,d-.1,z-.05,'t'));k.piece({birth:b+.05,style:'show'},()=>k.box(.02,-.06,z-.05,w-.02,d-.05,z-.014,''))}
  floor(f,.1);floor(u,.36)
  for(const [z0,z1,b] of [[f,u-.24,.18],[u,e-.02,.46]]){
   for(const x of WX){post(x,.12,z0,z1,b+x*.003);post(x,v+.13,z0,z1,b+.03+x*.003,.07);post(x,d-.13,z0,z1,b+.05+x*.003,.07)}
   for(const y of [.12,v+.13,d-.13])k.piece({birth:b+.11},()=>k.box(.02,y-.08,z1-.2,w-.02,y+.08,z1,''));for(const x of WX)k.piece({birth:b+.12},()=>k.box(x-.06,.12,z1-.18,x+.06,d-.13,z1-.01,''))
   k.fine(()=>{for(const x of WX)for(const s of [-1,1])if(x+s*.5>0&&x+s*.5<w)k.piece({birth:b+.13},()=>k.tube([[x+s*.07,.12,z1-.62],[x+s*.46,.12,z1-.19]],.035,4))})
  }
  // king-post trusses, purlins, ridge and rafters
  const my=d/2-.2,rz=e+2.5,y0=-.45,y1=d+.4;WX.slice(1,5).forEach((x,i)=>k.piece({birth:.62+i*.02,style:'drop'},()=>{k.box(x-.06,y0+.3,e,x+.06,y1-.3,e+.16,'');k.box(x-.05,my-.06,e+.16,x+.05,my+.06,rz,'');for(const q of [y0+.2,y1-.2])k.tube([[x,q,e+.1],[x,my,rz-.05]],.075,4);for(const s of [-1,1])k.tube([[x,my,e+.4],[x,my+s*2,e+1.35]],.05,4)}))
  k.piece({birth:.72},()=>{const r=4.3;k.box(r-.4,my-.04,rz-.1,w-r+.4,my+.04,rz+.08,'');for(const q of [-1,1])for(const t of [.33,.66])k.tube([[r*t+.0,my+q*(d/2+.2)*(1-t),e+.1+2.3*t],[w-r*t,my+q*(d/2+.2)*(1-t),e+.1+2.3*t]],.05,4)})
 })
 // brick panels, raised in lifts
 wardSides(k,(n,L)=>O.forEach((o,s)=>{
  const z0=s?u:f,z1=s?e:u-.04,hs=o[n]
  for(let z=z0,i=0;z<z1-.01;z+=.45,i++){const t=min(z1,z+.45),m=(z+t)/2,b=(s?.56:.24)+.24*(z-z0)/(z1-z0)+(n==='back'?.03:n==='front'?0:.02),e=sorted([.02,...hs.flatMap(h=>[h.a,h.b]),L-.02])
   for(let j=0;j<e.length-1;j++){const c=(e[j]+e[j+1])/2,h=hs.find(h=>c>h.a&&c<h.b);if(h&&m>h.z-.1&&m<h.c)continue;const p=e[j]+.008,q=e[j+1]-.008,lo=h&&m>=h.c?max(z,h.c+.02):z,hi=h&&m<h.z?min(t,h.z-.02):t;k.piece({birth:b+j*.006,style:'grow'},()=>{k.use('limewash',MORTAR,()=>k.box(p+.006,.035,lo,q-.006,.188,hi));bricks(k,lo,hi,()=>[[p,q]],{y:.028,seed:i*7+j,L:.46,H:.15,J:.016})})}}
 }))
 k.use('limewash',BRICK[2],()=>{for(const [z0,z1,b] of [[f,u-.05,.3],[u,e-.02,.62]])for(const x of [6.05,8.95])k.piece({birth:b},()=>k.box(x-.1,v+.2,z0,x+.1,d-.2,z1))})
}
function wardShell(k){
 const {w,d,v,f,u,e}=WARD,O=wardOpenings(),wall='#d9d2c1'
 wardSides(k,(n,L)=>{
  O.forEach((o,s)=>(n==='front'?shaded:(k,f,fn)=>fn())(k,(x,y,z)=>dusk(1,s?u:f,s?e:u-.25,1.2)(x,1,z),()=>{
   const z0=s?u-.04:f-.16,z1=s?e+.05:u-.04
   k.use('limewash',wall,()=>pierced(k,0,L,z0,z1,o[n],{t:.27,back:INNER,born:x=>(s?.12:.3)+jit(x,.08)}))
   o[n].forEach((h,i)=>{const b=.56+i*.02+s*.04;if(n==='front')french(k,{...h},{b,v0:s?u:f,sw:.56,open:i===3&&!s?70:0,shut:i===4&&s?1:0,seed:i/6+s/3});else if(h.c-h.z===2.2)k.piece({birth:b,style:'pop'},()=>k.use('paint','#66736a',()=>{k.box(h.a,.1,h.z,h.b,.15,h.c);for(const q of [.1,.6])for(const p of [.2,1.15])k.box(h.a+q,.085,h.z+p,h.a+q+.4,.1,h.z+p+.8,'k')}));else{const wide=h.b-h.a>.8;casement(k,h,{b,rows:wide?3:2,leaves:wide?(i===1&&s?[0,60]:[0,0]):[null,null],v0:s?u:f,seed:i/5+.2})}})
  }))
  if(n!=='front')k.piece({birth:.4},()=>k.use('limewash',TRIM,()=>k.sweep([[0,0],[.05,.02],[.05,.14],[0,.17]],[[0,0],[L,0]],u-.12)))
  k.piece({birth:.34},()=>k.use('limewash','#a49a88',()=>k.sweep([[.03,0],[.03,.5],[0,.53]],[[0,0],[L,0]],.0)))
 })
 // roof goes on early to keep the rain out
 hipped(k,-.55,-.55,w+.55,d+.5,e+.1,2.5,{lay:[.02,.24]})
 k.piece({birth:.26},()=>k.use('paint',SASH,()=>{k.sweep([[-.06,0],[0,0],[0,.16],[-.06,.16]],loop(-.55,-.55,w+.55,d+.5),e-.03,{closed:true});k.face([[-.5,d+.45,e-.012],[w+.5,d+.45,e-.012],[w+.5,-.5,e-.012],[-.5,-.5,e-.012]])}));k.piece({birth:.6,style:'pop'},()=>k.use('paint',PIPE,()=>{k.sweep([[0,0],[.1,0],[.13,.1],[.1,.1],[.08,.03],[0,.03]],loop(-.55,-.55,w+.55,d+.5),e+.03,{closed:true});for(const [x,y] of [[-.1,d+.1],[w+.1,d+.1],[.15,-.08],[14.85,-.08]]){k.cylinder(x,y,-.1,e-.15,.045,.045,8);k.tube([[x,y,e-.15],[x,y+(y>1?.35:-.4),e+.02]],.045,6)}}))
 // verandah: floors, painted posts with caps, rails, ceiling
 for(const [z,c,b] of [[f,u-.25,.5],[u,e-.02,.48]]){
  shaded(k,dusk(v,z,c,1.2),()=>{k.piece({birth:b},()=>quarry(k,.0,-.05,w,v,z+.004,{seed:z*9}));k.piece({birth:b-.04,style:'show'},()=>k.use('timber',BOARD,()=>k.face([[0,v,c],[w,v,c],[w,.05,c],[0,.05,c]])))})
  k.piece({birth:.7},()=>k.use('paint',SASH,()=>{for(const x of WX){k.box(x-.105,.015,z+.004,x+.105,.225,c-.2);k.box(x-.14,-.02,z+.004,x+.14,.26,z+.2);k.box(x-.13,-.01,c-.42,x+.13,.25,c-.34,'')}k.box(-.02,.0,c-.22,w+.02,.24,c+.02,'');for(const x of [.02,w-.02])k.box(x-.05,.1,c-.2,x+.05,v,c+.02,'')}))
  k.piece({birth:.78,style:'pop'},()=>k.use('paint',SASH,()=>{for(let i=0;i<5;i++)if(z===u||i!==2)k.rail(WX[i]+.1,WX[i+1]-.1,z,{y:.12,h:.98,pitch:.135,t:.06});for(const x of [.12,w-.12])k.frame(x,0,0,90,()=>k.rail(.24,v,z,{h:.98,pitch:.135,t:.06}))}))
  for(const x of [3.1,11.9])globe(k,x,1.1,c,.75,{r:.11,b:.95});for(const [x,q,l] of [[1.5,-8,1],[4.6,14,0],[10.4,-18,0],[13.6,6,1]])chair(k,x,l?1.45:1.3,z+.01,q,l,.93+x*.002)
 }
 k.piece({birth:.44},()=>k.use('granite',STEP,()=>{for(let i=0;i<3;i++)k.box(6.25,-.42-(2-i)*.3,-.3,8.75,-.1,(i+1)*.175)}))
 k.piece({birth:.46},()=>k.use('granite',STEP,()=>{for(let i=0;i<3;i++)k.box(6.7,d+.1,-.3,8.3,d+.4+(2-i)*.3,(i+1)*.17)}))
 k.piece({birth:.3},()=>{k.use('limewash','#c9c0ae',()=>{k.box(2.6,6.1,e+.5,3.25,6.75,e+2.7);k.sweep([[0,0],[.07,.04],[.07,.14],[0,.17]],loop(2.6,6.1,3.25,6.75),e+2.55,{closed:true})});k.use('rooftile','#8b8279',()=>k.lathe([[.1,0],[.085,.05],[.075,.3],[.095,.34],[.06,.34]],2.92,6.42,e+2.71,10))})
 for(const [z0,z1] of [[f,u-.3],[u,e]])k.piece({birth:.5},()=>k.use('limewash',INNER,()=>{for(const x of [6.05,8.95])k.box(x-.125,v+.26,z0,x+.125,d-.26,z1);k.box(3,6.3,z0,3.12,d-.26,z1);k.box(11.88,6.3,z0,12,d-.26,z1)}))
}

// ---------- bamboo scaffold: standards about two metres apart, ledgers at every lift, braces and a few planks
function scaffold(k,ring,top,{gap=1.95,lift=1.9}={}){
 const n=ring.length,r=k.rand;k.use('bamboo','#a89a78',()=>{
  for(let i=0;i<n;i++){const a=ring[i],b=ring[(i+1)%n],L=hypot(b[0]-a[0],b[1]-a[1]),m=max(1,Math.round(L/gap)),P=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],lv=Math.ceil(top/lift)
   for(let j=0;j<m;j++){const p=P(j/m);for(let q=0;q<lv;q+=2){const z0=q*lift-(q?.3:.4),z1=min(top+.5+r()*.6,(q+2)*lift+.25),d=(r()-.5)*.06;k.piece({birth:.04+.86*q/lv+r()*.03,style:'grow'},()=>k.tube([[p[0]+d,p[1],z0],[p[0]-d,p[1]+d,z1]],.042,5))}}
   for(let q=1;q<=lv;q++){const z=min(top,q*lift),p=P(-.02),s=P(1.02);k.piece({birth:.07+.86*(q-1)/lv+r()*.03,style:'show'},()=>{k.tube([[p[0],p[1],z+(r()-.5)*.08],[s[0],s[1],z+(r()-.5)*.08]],.034,5);k.tube([[p[0],p[1],z-.95],[s[0],s[1],z-.93]],.028,5)})}
   for(let j=0;j<m-1;j+=2)for(let q=0;q<lv;q++){const p=P((j+(q%2))/m),s=P((j+1+(q%2?-1:0)+0)/m);k.piece({birth:.1+.86*q/lv,style:'show'},()=>k.fine(()=>k.tube([[p[0],p[1],q*lift],[s[0],s[1],min(top,(q+1)*lift)]],.026,4)))}
  }})
}

export function build(ctx){
 const {engine,Kit,site,signs,detail,plant,person,opts={}}=ctx,{OLD,WHEN,span}=site,whole=!!opts.wholeHouse
 const old=(k,fn)=>k.frame(OLD.x,OLD.y,OLD.z,OLD.deg,()=>fn(k)),q=OLD.deg*PI/180,at=(x,y,z)=>[OLD.x+x*cos(q)-y*sin(q),OLD.y+x*sin(q)+y*cos(q),OLD.z+z]
 const kit=(name,seed,fn,o={})=>{const k=new Kit({name,seed,detail,style:'grow',...o.kit});fn(k);return k.build(engine,o.build)},plain={build:{probe:false}}
 const west=kit('garden house, bays 1-2',101,k=>old(k,()=>garden(k,true)))
 const east=kit('garden house, bays 3-6 and roof',102,k=>old(k,()=>{garden(k,false);stair(k);roofs(k)}))
 const lamp=kit('verandah lamp',103,k=>old(k,lampKit),plain),flame={value:{x:1,y:1,z:1}} // its own brightness, so that it can burn alone
 lamp.group.traverse(o=>{if(o.material?.uniforms)o.material.uniforms.uEmit=flame})
 const names=kit('Happy Retreat boards',104,k=>old(k,()=>boards(k,signs)),plain)
 const plate=kit('hospital name and mast',105,k=>old(k,()=>nameboard(k,signs)),plain)
 const more=kit('awning, hoods and clock gable',106,k=>old(k,()=>additions(k,signs)))
 const late=whole?null:kit('house cut down',107,k=>old(k,()=>cutDown(k)))
 const hut=kit('pavilion behind',108,k=>old(k,()=>pavilion(k))),slab=kit('white block behind',115,k=>k.frame(BLOCK.x,BLOCK.y,OLD.z,0,()=>block(k)))
 const inWard=(k,fn)=>k.frame(WARD.x,WARD.y,WARD.z,WARD.deg,()=>fn(k))
 const frame=kit('wards 1928, frame and brick',109,k=>inWard(k,wardFrame)),shell=kit('wards 1928, finish',110,k=>inWard(k,wardShell))
 const poles=[
  kit('scaffold, wards',111,k=>inWard(k,()=>scaffold(k,loop(-1.3,-1.5,16.3,9.9),8)),plain),kit('scaffold, bays 3-6',112,k=>old(k,()=>scaffold(k,[[5.4,-2.9],[20.2,-2.9],[20.2,15.2],[5.4,15.2]],11.4)),plain),
  kit('scaffold, bays 1-2',113,k=>old(k,()=>scaffold(k,whole?loop(-2.9,-2.9,20.2,15.2):loop(-1.4,-1.3,7.9,15.2),11.4)),plain),kit('scaffold, white block',114,k=>k.frame(BLOCK.x,BLOCK.y,OLD.z,0,()=>scaffold(k,loop(-1.4,-1.4,BLOCK.w+1.4,BLOCK.d+1.4),12.8)),plain)]
 const all=[west,east,lamp,names,plate,more,late,hut,slab,frame,shell,...poles].filter(Boolean),bulbs={value:{x:0,y:0,z:0}} // the small lamps are out by day and while the town is dark
 for(const b of [west,east,more,hut,shell])b.group.traverse(o=>{if(o.material?.uniforms)o.material.uniforms.uEmit=bulbs})

 // the lamp moves to the bay that outlasted the others; once the house is gone its place is the fourth bay again
 const shift=whole?0:LATE[1]-LAMP[0],lampAt=at(...LAMP),a=WARD.deg*PI/180,anchors={
  lamp:[...lampAt],lampLow:at(10.1,1.45,LOW.ceil-1.35),door:at(10.1,IN,LOW.floor),hall:at(9.3,5.4,4.96),stairFoot:at(15.6,-1.12,0),stairFootLeft:at(2.05,-1.12,0),landing:at(8.8,-1.1,STAIR.top),verandah:at(10.1,1.45,UPP.floor),verandahLow:at(4.7,1.45,LOW.floor),
  roof:at(8.7,1,ROOFZ),clock:at(8.78,-.1,11.5),front:at(8.7,0,6),ward:[WARD.x+7.5*cos(a),WARD.y+7.5*sin(a),WARD.z+WARD.u],pavilion:at(19.3,16.6,PAV.f),block:[BLOCK.x+BLOCK.w/2,BLOCK.y,OLD.z+11]}
 const cut=whole?[9,9]:TIME.cut,end=WHEN.house.out[0],lampOff=end+.036,later=whole?[3.4,3.48]:[2.56,2.66],[b0,b1]=TIME.block,[l0,l1]=WHEN.lodge.out
 const lit=(b,from,to)=>b.lights.map(l=>({...l,from,to})),lights=[...lit(west,-1,end),...lit(east,-1,whole?end:cut[0]),{...lamp.lights[0],from:-1,to:whole?lampOff:cut[0]},...lit(more,TIME.later[1],later[0]),...lit(hut,-1,TIME.pavilion[0]),...lit(shell,WHEN.wards.in[1],WHEN.wards.out[0])]
 if(!whole)lights.push({...lamp.lights[0],at:at(LAMP[0]+shift,LAMP[1],LAMP[2]),from:cut[0],to:lampOff})
 dress(at,plant,person,whole,cut)

 const between=(p,a,b,c,d)=>min(span(p,[a,b]),1-span(p,[c,d])),slow={spread:.14,lift:2.2},quick={spread:.08,lift:1.2},lay={spread:.1,lift:4}
 let moved=null
 const burn=v=>{flame.value.x=flame.value.y=flame.value.z=v}
 return {name:'mansion',flame:burn,tris:all.reduce((n,b)=>n+b.tris,0),lights,anchors,builds:all,
  update(s){
   const p=s.p,house=site.stands(p,'house'),gone=p>=cut[0]&&p<WHEN.house.out[1]
   west.set(house,slow);east.set(whole?house:min(house,1-span(p,cut)),slow)
   names.set(min(house,1-span(p,TIME.boards)),quick)
   plate.set(min(house,p<TIME.sign[0]?.4:.4+.6*span(p,TIME.sign))*(1-span(p,TIME.signOff)),quick)
   more.set((.3*span(p,TIME.awning)+.2*span(p,TIME.hoods)+.5*span(p,TIME.later))*(1-span(p,later)),quick)
   if(late)late.set(min(span(p,[cut[0]+.06,cut[1]+.08]),1-span(p,[end-.07,end+.02])),slow)
   lamp.set(p>=WHEN.house.in[1]&&p<lampOff?1:0);burn((s.state?.emit??1)*(s.state?.lamps??0));bulbs.value.x=bulbs.value.y=bulbs.value.z=2.3*(s.state?.emit??1)*(s.state?.lamps??0)
   if(gone!==moved){moved=gone;const d=gone?shift:0;lamp.group.position.set(d*cos(q),0,-d*sin(q));anchors.lamp[0]=lampAt[0]+d*cos(q);anchors.lamp[1]=lampAt[1]+d*sin(q)}
   hut.set(min(site.stands(p,'lodge'),1-span(p,TIME.pavilion)),slow);slab.set(between(p,b0,b1,l0,l1),slow)
   const [a,b]=WHEN.wards.in,[c,d]=WHEN.wards.out,m=b-a;frame.set(between(p,a,a+m*.62,c+(d-c)*.4,d),lay);shell.set(between(p,a+m*.4,b,c,c+(d-c)*.66),lay)
   poles[0].set(max(between(p,a+m*.2,a+m*.5,b-m*.12,b+.02),between(p,c-.05,c,c+(d-c)*.7,d+.01)),quick)
   poles[1].set(whole?0:between(p,cut[0]-.05,cut[0],cut[1]-.05,cut[1]+.03),quick)
   poles[2].set(between(p,end-.07,end,WHEN.house.out[1]-.06,WHEN.house.out[1]+.02),quick)
   poles[3].set(max(between(p,b0,b0+.03,b1-.03,b1+.01),between(p,l0-.06,l0,l1-.05,l1+.015)),quick)
  }}
}
// People and pots, asked from the parts that make them. Doors, stairs and the walk to them are left free.
function dress(at,plant,person,whole,cut){
 const out=-42.5,gone=whole?3.4:cut[0]-.02,early=TIME.pavilion[0],pot=(x,y,z,s,from=-1,to=gone)=>plant('potted',...at(x,y,z),{s,rot:x*77%360,from,to}),who=(kind,x,y,z,face,from,to,o={})=>person(kind,...at(x,y,z),{face:out+face,from,to,...o}),seated={act:'sit',seat:.42},reading={act:'sitread',seat:.42}
 // pots along the handrails, sparse at first, thick in the 1931 picture
 for(const [a,b] of BAYS)for(const t of [.2,.5,.8]){pot(a+(b-a)*t,.21,UPP.rail+.13,.42,t===.5?.02:1.1,a<6?2.6:gone);if(a<6||a>11)pot(a+(b-a)*t,.21,LOW.rail+.13,.42,t===.5?1.1:.02,a<6?2.6:gone)}
 // on the landing and down the flights
 for(const x of [6.62,7.5,8.8,10.1,11])pot(x,-1.7,STAIR.top,.7,-1);for(const x of [6.75,8.8,10.9])pot(x,-.35,STAIR.top,.85,-1)
 for(const d of [-1,1])for(const i of [1.5,4.5,7.5,10.5]){const x=d<0?STAIR.x0-i*STAIR.run:STAIR.x1+i*STAIR.run;pot(x,-.5,STAIR.top-(Math.floor(i)+1)*STAIR.rise,.5,-1)}
 for(const d of [-1,1]){const X=q=>d<0?STAIR.x0-q:STAIR.x1+q;plant('topiary',...at(X(.3),-1.95,STAIR.top-.14),{s:.52,v:0,from:-1,to:1.4});plant('topiary',...at(X(3.6),-1.95,.42),{s:.55,v:0,from:-1,to:1.4});plant('shrub',...at(X(.95),-1.75,STAIR.top-.5),{s:.4,v:1,from:-1,to:1.4})}
 // planting on the ledge before the pavilion, which hides its foot in the 1931 picture, and creeper up the wall
 for(let i=0;i<9;i++){const x=16.75+i*.62;plant(i%4===1?'fern':'shrub',...at(x,15.66,PAV.f+.12),{s:[.62,.5,.72,.55][i%4],rot:i*83%360,from:-1,to:early})}
 for(const [y,z,s] of [[16.3,0,1.3],[18.2,0,1.6],[20.6,0,1.2],[17.4,2,1.2]])plant('creeper',...at(22.32,y,z),{s,rot:137.5,from:-1,to:early})
 who('visitor1920',7.3,-.95,STAIR.top,8,-1,.02);who('visitor1920',10.7,-1.05,STAIR.top,-14,-1,.02);who('amah',2.3,.95,LOW.floor+.01,0,-1,1.1)
 who('doctor1920',9.3,-.9,STAIR.top,-10,.02,1.24);who('nurse1920',9.95,-.7,STAIR.top,24,.02,1.24);who('nurse1920',11.7,1.45,UPP.floor+.01,62,.02,1.24);who('patient',12.4,1.79,UPP.floor+.01,18,.02,2.5,seated);who('patient',2.4,.8,UPP.floor+.01,10,.02,2.5,{act:'railone'});who('porter',14.2,-2.7,0,170,.05,1.3)
 who('patient',13.35,1.79,LOW.floor+.01,-18,.02,2.5,reading);who('visitor1920',5.25,1.84,LOW.floor+.01,-22,-1,.9,reading);who('amah',18.4,22.2,PAV.f+.01,180,-1,early,{act:'reach'})
 who('nurse1930',8,-.85,STAIR.top,-6,1.26,2.5);who('nurse1930',4.9,.8,UPP.floor+.01,-8,1.26,2.5);who('doctor1920',10.4,1.5,LOW.floor+.01,20,1.26,2.5)
}

