// The hospital's first buildings and what stood with them: the garden house of the former Happy Retreat, where it opened in
// September 1922, the tiled pavilion behind it, the second house of the garden, the four private wards of 1928 and the
// white block of after the war.
//
// Sizes come from solved photographs: about 1920, 1931 and 1932, the racecourse view of 1958 and the view from above of
// about 1960. The founders' picture of 1922 gave the brickwork, the balusters and the slender awning poles, the landslide
// picture of June 1925 the hoods over the upper arches. The late views show the garden house whole, under a flat roof, so
// it stays whole until the site was cleared. What no picture shows (rooms, hill side, backs) is a plain guess for the
// period.
//
// House frame: x 0-17.4 along the garden front, y into the house, z above the garden.
import {PI,sin,cos,min,max,hypot,mix,sat,rng} from '../engine/util.js'
import {MAT} from '../engine/surface.js'

const W=17.4,D=14,CUT=6.55,THK=.45,IN=2.6,STONE=3.03 // front, depth, seam between the two kits, arcade wall, inner wall, end of the stone return
const BAYS=[[.75,2.92],[3.61,5.86],[6.55,8.45],[9.15,11.05],[11.75,13.89],[14.58,16.7]]
const LOW={foot:2.27,floor:2.29,sill:2.6,ped:2.8,rail:3.07,neck:4.1,cap:4.38,spring:4.3,crown:5,top:6.09,key:5.5,ceil:6.16}
const UPP={foot:6.41,floor:6.54,sill:6.67,ped:6.86,rail:7.12,neck:8.2,cap:8.47,spring:8.4,crown:9.14,top:10.1,key:9.58,ceil:9.96}
const ROOFZ=10.35,PARAPET=11.02
const WALL='#dcd5c4',TRIM='#e8e2d5',ARCHI='#cfc7b5',INNER='#b4a991',DIM='#6d6657',DADO='#7f8475',MORTAR='#b3aa9a',STEP='#a8a396',ROOF='#6d5f55',RIDGE='#bdb4a4'
// Brick, tiles whose rolls are set in lime (they show as pale ribs in every photograph), and Canton paving tiles.
const BRICK=['#958578','#9d8e7f','#88776b','#a59687','#7c6d62','#978979'],BURNT='#66594e',ROOFS=['#a69b8b','#988d7d','#b1a696','#8d8273','#a0927f'],TILES=['#97796a','#8b6d5f','#a08474','#806358']
const LEAF='#70775f',SASH='#d9d2c2',PIPE='#5e5d59',POLE='#cfc8b9',IRON='#3b3c3a',BOARD='#b3aa97',CANE='#a5957b',TIMBER='#8c8880',BLIND='#979184'
// When the parts stand, on the page's phase axis. The first three are in site.js; these are this house's own changes.
const TIME={boards:[.004,.02],sign:[.014,.04],signOff:[1.24,1.3],awning:[.012,.049],gable:[.3,.42],hoods:[.35,.5],later:[1.17,1.28],
 bare:[2.66,2.71],clay:[2.7,2.8],hung:[2.71,2.79],flat:[2.8,2.95], // awning and gable off, clay roofs and timber gallery down, flat roof and concrete gallery up
 cast:[2.44,2.49],shut:[2.48,2.57],upper:[3.026,3.042],hut:[3.42,3.51]} // second house: rail off, balcony closed; storey on the white block; pavilion down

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
function bricks(k,z0,z1,free,{y=0,seed=5,L=.225,H=.075,J=.011,every=2,tints}={}){
 if(k.detail<.6)return;const r=rng(seed)
 k.fine(()=>{for(let j=0,z=z0;z<z1-.02;j++,z+=H){
  const top=min(z+H-J,z1),head=j%every===every-1,l=head?(L-J)/2:L,off=head?.03:Math.floor(j/every)%2*.059,p=l+J
  for(const [a,b] of free(z,top))for(let i=Math.floor((a-off)/p);i*p+off<b;i++){const u=max(a,i*p+off),v=min(b,i*p+off+l);if(v-u>.02)k.face([[u,y,z],[v,y,z],[v,y,top],[u,y,top]],{tint:tints?r.pick(tints):r()<.06?BURNT:r.pick(BRICK)})}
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

// ---------- the garden house, in two kits that meet at x=6.55; clay roofs, timber gallery and what came later are kits of their own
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
const DOORS=[[3.25,4.3],[6.6,7.65],[8.95,10]] // French windows onto the left gallery, where the view of about 1960 still shows them; the right one was short
const LOWS=[[3.35,4.45,3.25],[6.6,7.75,3.45],[9.1,10.2,3.25],[11.15,12.25,3.25]] // windows below it, with their sills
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
  const roofed=(x,y,z)=>(left?D-x:x)<(left?GALLERY.left:GALLERY.right)+.3&&z>6.45&&z<9.4?(left?mix(.84,.6,sat((z-6.5)/2.6)):mix(.64,.42,sat((z-6.5)/2.6))):1
  const g0=order((left?LOWS:[[3.25,4.35,3.25],[5.65,6.8,3.45],[8.3,9.4,3.25],[10.9,12,3.25]]).map(([p,q,z])=>hole(p,q,z,5.08))),g1=order([...(left?DOORS:[[3.72,4.77],[5.6,6.65]]).map(([p,q])=>hole(p,q,UPP.floor,9.05)),...(left?[[12.1,13.1]]:[[8.3,9.4],[10.9,12]]).map(([p,q])=>hole(p,q,7.4,9.1)),...(left?[]:[hole(12.72,13.6,UPP.floor,8.7)])])
  k.use('limewash',WALL,()=>{pierced(k,...span(STONE,D),LOW.foot,6.4,g0,{t:.34,back:INNER,born:x=>T.wall+.02+jit(x)});shaded(k,roofed,()=>pierced(k,...span(STONE,D),6.4,UPP.top,g1,{t:.34,back:INNER,born:x=>T.wall2+.02+jit(x)}))})
  const turned=[['shut',4],[2,24],[0,0],[0,38]];if(!left)g0.forEach((h,i)=>casement(k,h,{b:T.window+jit(i,.03),v0:LOW.floor,seed:i/9+.1,hood:true,leaves:turned[i]}))
  // the French windows of the left side went with its gallery (leftDoors); the last door on the right leads to the pavilion
  shaded(k,roofed,()=>g1.forEach((h,i)=>left&&h.z<7?0:i===4?plainDoor(k,h):h.z>7?casement(k,h,{b:T.window+jit(i,.03),v0:UPP.floor,seed:i/7+.3,hood:true,leaves:order(i===2?[0,34]:[0,0])}):french(k,h,{b:T.window,v0:UPP.floor,sw:.46,shut:i===(left?2:1)?1:0,seed:i/9+.4})))
 })
}
const leftDoors=k=>onSide(k,true,()=>{shaded(k,(x,y,z)=>mix(.84,.6,sat((z-6.5)/2.6)),()=>DOORS.forEach(([p,q],i)=>french(k,{a:D-q,b:D-p,z:UPP.floor,s:9.05,c:9.05,n:0},{b:TURN.window,v0:UPP.floor,sw:.46,shut:i===1?1:0,seed:i/9+.4})));LOWS.forEach(([p,q,z],i)=>casement(k,{a:D-q,b:D-p,z,s:5.08,c:5.08,n:0},{b:TURN.window+jit(i,.03),v0:LOW.floor,seed:i/9+.1,hood:true,leaves:[[4,'shut'],[24,2],[0,0],[38,0]][i]}))})
// Flush door of two panels.
const plainDoor=(k,h,b=TURN.window)=>k.piece({birth:b,style:'pop'},()=>k.use('paint','#66736a',()=>{const w=(h.b-h.a-.3)/2,H=(h.c-h.z)/2.6;k.box(h.a,.1,h.z,h.b,.15,h.c);for(const u of [.1,.2+w])for(const v of [.2,.3+H])k.box(h.a+u,.085,h.z+v,h.a+u+w,.1,h.z+v+H,'k')}))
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
  const door={a:X(10.3)-.55,b:X(10.3)+.55,z:LOW.floor,s:4.75,c:4.75}
  const g0=left?[hole(4.9,1,3.3,5),hole(1.9,1,3.3,5)]:[hole(15.5,1,3.3,5),hole(13,1,3.3,5),door,hole(8,.7,3.6,4.9)],g1=left?[hole(4.9,1,7.4,9.1),hole(1.9,1,7.4,9.1)]:[hole(15.5,1,7.4,9.1),hole(13,1,7.4,9.1),hole(10.3,1,7.4,9.1),hole(8,.7,7.7,9)]
  k.use('limewash',WALL,()=>{pierced(k,a,b,LOW.foot,6.4,g0,{t:.34,back:INNER,born:x=>T.wall+.04+jit(x),end:left?'l':''});pierced(k,a,b,6.4,UPP.top,g1,{t:.34,back:INNER,born:x=>T.wall2+.04+jit(x),end:left?'l':''})})
  for(const [set,v0] of [[g0,LOW.floor],[g1,UPP.floor]])set.forEach((h,i)=>{
   if(h===door){plainDoor(k,h);return}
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
 // a dark flag on the staff behind the boards, blowing to the right
 k.piece({birth:.8,style:'pop'},()=>k.use('cloth','#3a3530',()=>{const n=9,P=(i,j)=>[8.98+i*.135,.9+sin(i*1.05+j*.4)*.09*(i/n+.2),16.0+j*1.25-i*.045-(i*i)*.004];for(let i=0;i<n;i++)for(let j=0;j<1;j++)sheet(k,[P(i,j),P(i+1,j),P(i+1,j+1),P(i,j+1)],.004)}))
}
// The hospital's own name, read from right to left as it was written then, and two masts behind the parapet: the tall staff in
// the middle, which outlived the flag of the pleasure garden (picture of 1924), and the white one at the right.
function nameboard(k,signs){
 k.piece({birth:0},()=>{k.use('paint','#8d8370',()=>{k.cylinder(8.92,.9,ROOFZ,17.6,.06,.035,10);ball(k,8.92,.9,17.66,.07,8)});k.use('iron',IRON,()=>k.tube([[8.98,.9,11.3],[8.97,.9,17.4]],.006,4))})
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
// Everything added while it was a hospital: awning (its poles stand in the founders' picture of 1922), gable (1924), hoods
// over the upper arches (there by June 1925), then the fringe, clock, globes and notice of the 1931 photograph.
const POLES=[-.42,1.92,4.1,6.43,8.75,11.1,13.36,15.38,18.1],grade=y=>.05+min(0,y)*.084 // garden level y metres before the front
function awning(k){
 // canvas over light rafters, returned a little way round both corners. zt at the wall, ze at the outer edge, e: end poles
 const zt=6,ze=5.52,o=2,s=1.56,e={x:1.6,y:.92,z:5.62},r={y:3.06,z:5.7},put=(x,y,z0,b,{q=.031,top=ze-.04,g=z0}={})=>k.piece({birth:b,style:'grow'},()=>k.use('paint',POLE,()=>{k.cylinder(x,y,z0,top,q,q*.9,8);k.cylinder(x,y,g,g+.035,.062,.05,8)}))
 for(const x of POLES){const b=.004+x*.002,newel=x===4.1||x===13.36;if(newel)put(x,-2.07,1.33,b);else if(x===6.43||x===11.1)put(x,-1.9,2.15,b);else{const y=x===8.75?-2.06:-1.9;put(x,y,grade(y)-.3,b,{q:x===8.75?.045:.031,g:grade(y)})}}
 for(const x of [-e.x,W+e.x])put(x,e.y,-2.3,.04,{top:e.z-.04,g:.03})
 const lines=[[0,-s],[.05,-.42],...POLES.slice(1,8).map(x=>[x,x]),[W-.05,18.1],[W,W+s]],low=p=>[p[0],p[1],p[2]-.055]
 k.piece({birth:.04},()=>k.use('timber','#a29a8a',()=>{
  k.tube([[-e.x,e.y,e.z],[-s,-o,ze],[W+s,-o,ze],[W+e.x,e.y,e.z]].map(low),.03,6);for(const [a,b] of lines)k.tube([[a,-.02,zt],[b,-o+.02,ze]].map(low),.024,5)
  for(const d of [-1,1]){const w=d<0?-.02:W+.02,p=d<0?-e.x:W+e.x;k.tube([[w,.95,zt-.12],[p,e.y,e.z]].map(low),.024,5);k.tube([[w,r.y,r.z],[p,e.y,e.z]].map(low),.028,5)}}))
 // One panel of canvas between two rafters: a, b at the wall, c, d at the outer edge, left to right as seen from outside.
 // It is drawn out from the wall strip by strip.
 const mid=(p,q,t)=>p.map((v,i)=>v+(q[i]-v)*t),panel=(born,a,b,c,d,hem)=>{
  const n=5,m=6,P=(i,j)=>{const u=i/n,v=j/m,p=mid(mid(c,d,u),mid(a,b,u),v);p[2]-=.04*sin(PI*u)*sin(PI*(.12+v*.76));return p}
  for(let j=0;j<m;j++)k.piece({birth:born+(m-1-j)*.011,style:'show'},()=>{
   k.mat('cloth','#b9b4a6');for(let i=0;i<n;i++)k.face([P(i,j),P(i+1,j),P(i+1,j+1),P(i,j+1)])
   k.mat('cloth','#a3a298');for(let i=0;i<n;i++)k.face([P(i,j+1),P(i+1,j+1),P(i+1,j),P(i,j)].map(p=>[p[0],p[1],p[2]-.006]))
   // white hem along the garden side, never quite even
   if(hem&&!j){k.mat('cloth','#f4f0e6');const H=u=>.135+.035*sin((a[0]+(b[0]-a[0])*u)*1.1)+.012*sin(u*9+a[0]*3);for(let i=0;i<n;i++){const p=P(i,0),q=P(i+1,0);sheet(k,[[p[0],p[1],p[2]-H(i/n)],[q[0],q[1],q[2]-H((i+1)/n)],[q[0],q[1],q[2]+.012],[p[0],p[1],p[2]+.012]],0)}}})
 }
 k.use('cloth','#918d82',()=>{
  for(let i=0;i<lines.length-1;i++){const [a,c]=lines[i],[b,d]=lines[i+1];panel(.115+i*.0125,[a,-.01,zt],[b,-.01,zt],[c,-o,ze],[d,-o,ze],true)}
  panel(.105,[-.01,r.y,r.z],[-.01,0,zt],[-e.x,e.y,e.z],[-s,-o,ze]);panel(.235,[W+.01,0,zt],[W+.01,r.y,r.z],[W+s,-o,ze],[W+e.x,e.y,e.z])})
}
// Thin hoods linked from arch to arch.
function hoods(k){
 const Rh=2.11,zc=7.515,th=.08,m=BAYS.map(([a,b])=>(a+b)/2),v=[.26,3.27,6.2,8.8,11.4,14.24,17.16]
 m.forEach((x,i)=>k.piece({birth:.1+i*.12},()=>{
  const A=Math.asin((v[i]-x)/Rh),B=Math.asin((v[i+1]-x)/Rh),n=16,P=(q,t,y)=>[x+(Rh+t)*sin(q),y,zc+(Rh+t)*cos(q)],N=(q,s)=>[s*sin(q),0,s*cos(q)]
  for(let j=0;j<n;j++){const a=A+(B-A)*j/n,b=A+(B-A)*(j+1)/n
   k.use('limewash','#d9d3c5',()=>{k.face([P(a,th,-.34),P(b,th,-.34),P(b,th,0),P(a,th,0)],{normals:[N(a,1),N(b,1),N(b,1),N(a,1)]});k.face([P(a,0,-.34),P(b,0,-.34),P(b,th,-.34),P(a,th,-.34)])})
   k.use('limewash','#8f918e',()=>k.face([P(a,0,0),P(b,0,0),P(b,0,-.34),P(a,0,-.34)],{normals:[N(a,-1),N(b,-1),N(b,-1),N(a,-1)]}))}
  if(i===0||i===5)k.use('limewash','#d9d3c5',()=>{const q=i?B:A,p=[P(q,0,0),P(q,0,-.34),P(q,th,-.34),P(q,th,0)];k.face(i?[...p].reverse():p)})
  k.use('limewash',TRIM,()=>frustum(k,min(max(v[i],.36),17.04),-.1,8.88,9.05,.05,.07,.06,.13,{bottom:true}))
 }))
}
// Gable of upright boards between white raking cornices. It stood by 1924 (view over the terrace behind); the clock came later.
function gable(k){
 const gx=8.82,g0=6.04,g1=11.61,gz=PARAPET+.02,ga=12.36,y=.05,H=x=>gz+(ga-.3-gz)*(1-Math.abs(x-gx)/((g1-g0)/2-.58))
 k.piece({birth:.1},()=>k.use('paint','#d5cebd',()=>{const w=.139;for(let i=0;i<Math.floor((g1-g0-1)/w);i++){const a=g0+.5+i*w,b=a+w-.012,q=i%2*.006;if(H(a)<gz+.01&&H(b)<gz+.01)continue;const c=max(gz,H(a)),d=max(gz,H(b)),p=[[a,y-q,gz],[b,y-q,gz],[b,y-q,d]];if(a<gx&&b>gx)p.push([gx,y-q,H(gx)]);p.push([a,y-q,c]);k.face(p)}
  k.face([[g1-.1,y+.03,gz],[g0+.1,y+.03,gz],[gx,y+.03,ga-.05]]);k.mat('paint','#8f8672');for(const x of [7.2,gx,10.4]){k.box(x-.04,y+.03,gz,x+.04,y+.11,H(x));k.tube([[x,y+.08,H(x)-.15],[x,1.2,ROOFZ]],.03,4)}}))
 k.piece({birth:.6},()=>k.use('paint','#ebe6d9',()=>{const p=[[-.36,-.1],[-.36,.025],[-.22,.025],[-.2,.045],[-.17,.045],[-.15,.02],[-.14,.02],[-.14,.115],[-.02,.13],[.03,.165],[.03,-.12],[-.36,-.1]];raking(k,[g0,gz],[gx,ga],p);raking(k,[gx,ga],[g1,gz],p);k.box(g0+.05,-.05,gz-.01,g1-.05,.06,gz+.07,'')}))
}
function additions(k,signs){
 awning(k)
 // fretted fringe under the crowns of the upper arches, front and sides
 const fringe=(h,b,y=.07)=>k.piece({birth:b,style:'pop'},()=>k.use('paint','#e6dfd0',()=>{
  const g=arc(h),R=g.r-.004,n=Math.round(2*g.A*R/.115),P=(q,d)=>[g.m+(R-d)*sin(q),y,g.o+(R-d)*cos(q)],B=p=>[p[0],y+.02,p[2]]
  for(let i=0;i<n;i++){const a=-g.A+2*g.A*i/n,b=-g.A+2*g.A*(i+1)/n,w=b-a,p=[P(a,.1),P(a+w*.12,.16),P(a+w*.32,.195),P(a+w*.5,.205),P(a+w*.68,.195),P(a+w*.88,.16),P(b,.1),P(b,0),P(a,0)];k.face(p);k.face([...p].reverse().map(B));for(let j=0;j<6;j++)k.fine(()=>k.face([p[j],B(p[j]),B(p[j+1]),p[j+1]]),.9)}
 }))
 BAYS.forEach(([a,b],i)=>fringe({a,b,s:UPP.spring,c:UPP.crown},.6+i*.02));k.side(W,0,W,D,0,()=>fringe({a:.6,b:2,s:UPP.spring,c:UPP.crown},.72));k.side(0,D,0,0,0,()=>fringe({a:12,b:13.4,s:UPP.spring,c:UPP.crown},.6))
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
// The house from the early fifties to its end, after the view from above of about 1960: a flat pale roof with four long
// felt-covered strips where the clay tiles had been, and along the left side a narrow concrete gallery with a dark solid
// parapet under a tiled eave, two of its French windows walled up round small casements.
function flatRoof(k){
 const z=ROOFZ+.07,kerb='#cfc8b8',T={slab:.05,kerb:.14,strip:.2,floor:.3,fill:.36,parapet:.44,posts:.5,roof:.56,fit:.72}
 k.piece({birth:T.slab},()=>{k.use('concrete','#cdc6b7',()=>k.box(.01,1.48,ROOFZ-.06,W-.01,D-.01,z));k.use('concrete','#b3ac9e',()=>{k.box(.25,2.1,z,5.1,6.8,z+.012);k.box(6.3,12.7,z,14,D-.24,z+.014)})})
 k.piece({birth:T.kerb},()=>{k.use('limewash',kerb,()=>{k.box(0,2.1,z-.02,.2,D,z+.3);k.box(.2,D-.2,z-.02,W,D,z+.3);k.box(W-.14,2.1,z-.02,W,D-.2,z+.05)});k.use('limewash',TRIM,()=>{k.box(-.04,2.1,z+.3,.24,D+.04,z+.36,'');k.box(.24,D-.24,z+.3,W+.04,D+.04,z+.36,'')})})
 ;[[2.7,10.95,11.4,12.05,'#87837a'],[2.5,9.15,6.4,10.15,'#7f7b72'],[8.8,7.15,13.2,7.95,'#a9a498'],[6.4,5.15,12.9,5.95,'#a19c90']].forEach(([a,b,c,d,t],i)=>k.piece({birth:T.strip+i*.02},()=>{
  k.use('asphalt',t,()=>{k.box(a,b,z,c,d,z+.1);k.fine(()=>{for(let x=a+1;x<c-.3;x+=1)k.box(x-.02,b-.004,z+.1,x+.02,d+.004,z+.112)})});k.use('steel','#8d8c86',()=>k.sweep([[0,.05],[.025,.05],[.025,.115],[-.05,.115]],loop(a,b,c,d),z,{closed:true}))}))
 k.piece({birth:T.fit,style:'pop'},()=>{k.use('paint',PIPE,()=>{for(const [x,y] of [[4,8.4],[12.2,9],[15.6,4.2]])k.cylinder(x,y,z,z+.7,.05,.05,8)})
  // dark felt where the roof of the pavilion meets this one
  k.use('asphalt','#4a463f',()=>k.box(16.2,10.3,z,W-.15,D-.22,z+.03))})
 onSide(k,true,()=>{
  const V=v=>D-v,O=1.8,f=UPP.floor+.02,dark='#5b594f',edge='#d9d3c5',at=p=>[V(p[0]),p[1],p[2]],box=(v0,y0,z0,v1,y1,z1,s)=>k.box(V(v1),y0,z0,V(v0),y1,z1,s)
  k.piece({birth:T.floor},()=>{k.use('limewash',edge,()=>{box(0,-O,f-.27,13.2,-.01,f,'k');box(-.02,-O-.025,f-.27,13.22,-O,f+.16,'k');box(-.02,-O,f-.27,0,-.01,f+.16,'l')});k.use('limewash','#b9b2a3',()=>{for(const v of [.32,2.55,5,7.95,10.55,12.95]){const x=V(v);k.one(()=>{for(const s of [-1,1]){const p=[[x+s*.09,-.01,f-1],[x+s*.09,-.01,f-.27],[x+s*.09,-O+.1,f-.27],[x+s*.09,-O+.1,f-.42]];k.face(s>0?p:[...p].reverse())}k.face([[x-.09,-.01,f-1],[x+.09,-.01,f-1],[x+.09,-O+.1,f-.42],[x-.09,-O+.1,f-.42]].reverse());k.face([[x-.09,-O+.1,f-.42],[x+.09,-O+.1,f-.42],[x+.09,-O+.1,f-.27],[x-.09,-O+.1,f-.27]])})}})})
  // first and third French window walled up, the middle one now a plain door
  DOORS.forEach(([p,q],i)=>{const a=V(q),b=V(p),h=i===1?{a:V(7.56),b:V(6.68),z:UPP.floor,s:8.6,c:8.6}:i?{a:V(9.8),b:V(9.1),z:7.65,s:8.6,c:8.6}:{a:V(4.13),b:V(3.38),z:7.5,s:8.5,c:8.5}
   shaded(k,(x,y,z)=>mix(.84,.6,sat((z-6.5)/2.6)),()=>{k.use('limewash',WALL,()=>pierced(k,a-.004,b+.004,UPP.floor,9.07,[h],{y:.014,t:.2,back:INNER,born:()=>T.fill+i*.02}))
    k.piece({birth:T.fit+i*.02,style:'pop'},()=>{if(i===1)k.use('paint','#55594f',()=>{k.box(h.a,.09,h.z,h.b,.14,h.c);for(const [u,v,H] of [[.1,.2,.75],[.1,1.08,.8]])k.box(h.a+u,.075,h.z+v,h.b-u,.09,h.z+v+H,'k')});else k.use('limewash',TRIM,()=>k.window(h.a,h.z,h.b-h.a,h.c-h.z,{y:.09,cols:2,rows:2,colour:SASH,sill:.07,sillOut:.05,u0:h.a,v0:UPP.floor}))})})})
  // plain casements on the ground floor, without shutters now
  LOWS.forEach(([p,q,z],i)=>k.piece({birth:T.fit+.05+i*.01,style:'pop'},()=>k.use('limewash',TRIM,()=>k.window(V(q),z,q-p,5.08-z,{y:.12,cols:2,rows:3,colour:SASH,sill:.1,sillOut:.1,u0:V(q),v0:LOW.floor,seed:i/7+.2}))))
  // parapet: dark for most of its length, light with four small holes at the far end
  k.piece({birth:T.parapet},()=>{k.use('limewash',dark,()=>{box(.0,-O,f,10.4,-O+.12,7.38,'b');box(0,-O+.12,f,.12,-.01,7.38,'b')});k.use('limewash','#8d897d',()=>{box(-.03,-O-.03,7.38,10.4,-O+.15,7.43,'');box(-.03,-O+.15,7.38,.15,-.01,7.43,'')})})
  k.piece({birth:T.parapet+.03},()=>{const h=[12.65,12.1,11.5,10.85].map(v=>({a:V(v)-.09,b:V(v)+.09,z:7.2,s:7.38,c:7.38}));k.frame(0,-O,0,0,()=>k.use('limewash',edge,()=>pierced(k,V(13.2),V(10.4),f,7.7,h,{t:.12,end:'lr'})));k.use('limewash',edge,()=>{box(13.08,-O+.12,f,13.2,-.01,7.7,'b');box(10.38,-O-.02,7.7,13.22,-O+.14,7.75,'')})})
  // boarded closet at the far end, slim pipe posts, and the tiled eave hipped at both ends
  k.piece({birth:T.posts},()=>{k.use('paint',edge,()=>{for(const v of [11.8,12.72])box(v,-O+.02,7.75,v+.07,-O+.09,9.24,'');box(11.76,-O+.09,f,11.8,-.02,9.2,'')});k.use('timber','#4b473e',()=>{box(11.87,-O+.05,7.75,12.72,-O+.09,9.24,'');k.fine(()=>{for(let z=7.9;z<9.2;z+=.15)box(11.87,-O+.03,z,12.72,-O+.05,z+.03,'k')})});k.use('paint','#8a867a',()=>{for(const v of [2.6,5.2,7.9,10.45,13.1])k.cylinder(V(v),-O+.06,v>10.4?7.75:7.43,9.26,.028,.028,8);for(const z of [8.15,8.6])box(12.75,-O+.04,z,13.12,-O+.08,z+.04,'')})})
  k.piece({birth:T.roof},()=>{const y=-2.1,z=9.28,t=9.88,F=2.45,e0=at([13,y,z]),e1=at([F,y,z]),t0=at([12.85,-.01,t]),t1=at([3.05,-.01,t]),n0=at([F,-.01,z]),n1=at([13,-.01,z]),o={pitch:.235,r:.056,tint:'#5c5148'},d=p=>[p[0],p[1],p[2]-.05]
   tiled(k,e0,e1,t0,t1,{...o,seed:17});tiled(k,e1,n0,t1,t1,{...o,seed:18});tiled(k,n1,e0,t0,t0,{...o,seed:19})
   k.use('timber','#6f6a5f',()=>{k.face([e0,t0,t1,e1].map(d));k.face([e1,t1,n0].map(d));k.face([n1,t0,e0].map(d));for(let v=3.2;v<12.8;v+=.8)k.tube([at([v,y+.05,z-.08]),at([v,-.02,t-.1])],.03,4)});k.use('paint','#4f4b43',()=>{box(F-.02,y-.03,z-.11,13.02,y,z+.005,'');box(F-.02,y,z-.11,F,-.01,z+.005,'');box(13,y,z-.11,13.02,-.01,z+.005,'')})
   k.use('limewash',RIDGE,()=>k.tube([at([F,y,z+.035]),at([3.05,-.02,t+.03]),at([12.85,-.02,t+.03]),at([13,y,z+.035])],.05,6))})
 })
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
// House frame. Over the garden house's right shoulder the picture of 1931 shows its verandah: a floor nearly level with
// the upper storey, slender posts, a white fascia and two short tiled slopes with a gap between; the view of about 1960
// shows the same dark roof from above, with its ridge near the front. The upper storey opens onto it. What carries it is a guess.
const PAV={x0:17.42,x1:22.67,y:12.4,wall:14.04,end:21.5,back:16.95,f:6.3,e:9.18,top:10.16}
function pavilion(k){
 const {x0,x1,y,wall,end,back,f,e,top}=PAV,T={base:.02,floor:.22,wall:.3,post:.44,roof:.56,tile:.62,fit:.84},white='#cbc3b1',X1=22.95,Y0=11.8,Y1=17.3,z1=f-.25,o=(m,w,z,s,c=s)=>({a:m-w/2,b:m+w/2,z,s,c,n:0})
 // two low floors for kitchen, stores and staff, rendered and weathered; the left side leans on the house
 const under=[[o(1.5,1.1,.05,2,2.3),o(4,.95,1.1,2.35)],[o(1.5,.95,1.1,2.35),o(4,.95,1.1,2.35)],[o(1.6,.95,1.1,2.35),o(4,1,.05,2.1)],[o(1.6,.9,1.1,2.35)]],over=[[1.5,4],[1.5,4],[1.6,4],[1.6]].map(l=>l.map(m=>o(m,.95,3.75,4.95)))
 loop(x0,Y0,X1,Y1).forEach(([a,b],i,l)=>{const [c,d]=l[(i+1)%4];k.side(a,b,c,d,0,L=>{const len=i===3?Y1-D-.02:L
  k.use('stucco','#a8a195',()=>{pierced(k,0,len,-2.4,3,under[i],{t:.4,back:INNER,born:(x,over)=>T.base+jit(x,.03)+over*.05});pierced(k,0,len,3,z1,over[i],{t:.4,back:INNER,born:(x,over)=>T.base+.08+jit(x,.03)+over*.05})})
  for(const h of [...under[i],...over[i]])k.piece({birth:T.fit,style:'pop'},()=>{if(h.z<.1)k.use('paint','#5f6a61',()=>k.box(h.a,.24,h.z,h.b,.3,h.c));else k.use('granite',STEP,()=>k.window(h.a,h.z,h.b-h.a,h.c-h.z,{y:.18,sill:.09,sillOut:.06,cols:2,rows:2,colour:'#8f897b',u0:h.a,v0:h.z>3?3:0}))})})})
 const ring3=[[x0,Y1],[x0,D+.03]],front=[[x0,Y0],[X1,Y0],[X1,Y1],...ring3]
 k.piece({birth:T.base+.1},()=>k.use('stucco','#b8b1a4',()=>k.sweep([[0,0],[.05,.02],[.05,.13],[0,.16]],front,2.94)))
 k.piece({birth:T.floor},()=>{k.use('limewash',white,()=>k.sweep([[0,0],[.06,.02],[.06,.24],[0,.25]],front,z1));k.use('concrete','#9b9588',()=>k.box(x0,Y0,z1+.05,X1,Y1,f));quarry(k,x0+.02,y+.02,22.6,wall,f+.012,{seed:91});quarry(k,end+.02,wall,22.6,back,f+.012,{seed:92})})
 k.piece({birth:T.floor+.02},()=>{k.use('limewash',white,()=>{k.box(x0,Y0,f,X1,Y0+.1,f+.28);k.box(X1-.1,Y0+.1,f,X1,Y1,f+.28)});k.use('ground','#5b4c3c',()=>{k.box(x0+.01,Y0+.1,f,X1-.1,y-.02,f+.16);k.box(22.68,y-.02,f,X1-.1,Y1-.02,f+.16)})})
 const glaze=(a,b,z,c,q={})=>k.piece({birth:T.fit,style:'pop'},()=>k.use('paint',SASH,()=>k.window(a,z,b-a,c-z,{y:.06,cols:2,rows:2,sill:.06,sillOut:.05,colour:SASH,u0:a,v0:f,...q})))
 const door=(a,b,c,open)=>k.piece({birth:T.fit,style:'pop'},()=>{k.use('paint',SASH,()=>{for(const x of [a,b-.06])k.box(x,.02,f,x+.06,.14,c);k.box(a,.02,c-.06,b,.14,c,'t')});k.use('paint',LEAF,()=>k.frame(a+.06,.12,0,open,()=>{const w=b-a-.12;k.box(0,0,f+.02,w,.045,c-.07,'');for(const v of [.2,1.2])k.box(.1,-.012,f+v,w-.1,.057,f+v+.8,'')}))})
 // front room: a painted partition with a window pair, its breast panels, and a door
 shaded(k,(a,b,c)=>dusk(wall-y,f,9,1.15)(a,b-y,c),()=>k.side(x0,wall,end,wall,0,L=>{
  const pair=o(1.75,1.66,7.68,8.55),h=[pair,o(3.12,.86,f,8.5)];k.use('paintwall',white,()=>pierced(k,0,L,f,9.7,h,{t:.2,back:INNER,born:(x,over)=>T.wall+jit(x)+over*.05}))
  for(const q of [0,1])glaze(pair.a+q*.87,pair.a+q*.87+.79,7.68,8.55,{cols:1,rows:2,bar:.06});door(h[1].a,h[1].b,8.5,72)
  k.piece({birth:T.fit-.05},()=>{k.use('paint','#c3bdad',()=>{k.box(pair.a+.79,-.03,f,pair.a+.87,.2,8.6);k.box(pair.a-.04,-.025,7.19,pair.b+.04,0,7.62,'kb');for(const q of [0,1])k.box(pair.a+q*.87+.06,-.018,f+.17,pair.a+q*.87+.73,0,7.08,'k')});k.use('paint',TIMBER,()=>{k.box(0,-.03,8.64,L,0,8.73,'k');k.box(0,-.03,f,L,0,f+.13,'k')})})}))
 k.side(end,wall,end,back,0,L=>{const h=[o(1.45,1,7.1,8.5)];k.use('paintwall',white,()=>pierced(k,0,L,f,9.7,h,{t:.2,back:INNER,born:(x,over)=>T.wall+.03+jit(x)+over*.05}));glaze(h[0].a,h[0].b,7.1,8.5,{rows:3})})
 k.side(end,back,x0,back,0,L=>{const h=[o(1.2,.9,7.1,8.5),o(3,.9,7.1,8.5)];k.use('paintwall',white,()=>pierced(k,0,L,f,9.4,h,{t:.2,back:INNER,born:(x,over)=>T.wall+.05+jit(x)+over*.05}));for(const q of h)glaze(q.a,q.b,7.1,8.5,{rows:3})})
 k.side(x0,back,x0,D+.02,0,L=>{const h=[o(1.5,.9,7.1,8.5)];k.use('paintwall',white,()=>pierced(k,0,L,f,9.7,h,{t:.2,back:INNER,born:(x,over)=>T.wall+.07+jit(x)+over*.05}));glaze(h[0].a,h[0].b,7.1,8.5,{rows:3})})
 // posts, beam and boarded ceiling
 k.piece({birth:T.post},()=>k.use('paint',TRIM,()=>{for(const [x,v] of [[17.6,12.54],[18.88,12.54],[20.45,12.54],[22.5,12.54],[22.5,13.7],[22.5,15.25],[22.5,16.85]]){k.cylinder(x,v,f,8.98,.043,.036,8);k.cylinder(x,v,f,f+.05,.072,.062,8)}}))
 k.piece({birth:T.post+.05},()=>k.use('paint','#efe9dc',()=>{k.box(x0+.01,y+.02,8.88,22.62,y+.07,9.12,'');k.box(22.57,y+.07,8.88,22.62,back+.1,9.12,'')}));k.piece({birth:T.post+.07},()=>k.use('timber',BOARD,()=>k.box(x0+.01,y+.05,8.98,22.58,back+.1,9.04,'t')))
 k.piece({birth:T.fit,style:'pop'},()=>k.use('timber','#6b6256',()=>{for(const z of [.48,.88]){k.tube([[18.88,12.54,f+z],[22.5,12.54,f+z],[22.5,back,f+z]],.021,5)}}))
 // two low roofs with a gutter between them: short steep slopes to the front, a long flat one falling to the back
 const a1=18.58,b0=19.38,b1=21.9,g=13.32,Y=back+.12,skirt={pitch:.235,r:.058,tint:'#4f463f'},s0=19.28,A=[a1,g,top],B=[b1,g,top]
 k.piece({birth:T.roof},()=>{k.use('asphalt','#46423b',()=>k.box(s0,y,9.02,b0,Y,9.1,''));k.use('paint','#b9b2a3',()=>{k.box(x0+.01,Y-.06,8.9,x1,Y-.01,e-.02,'');k.box(x1-.05,back+.1,8.9,x1,Y-.06,e-.02,'')})})
 k.piece({birth:T.tile},()=>{tiled(k,[x0,y,e],[s0,y,e],[x0,g,top],A,{...skirt,seed:61});tiled(k,[s0,y,e],[s0,Y,e],A,A,{...skirt,seed:62});tiled(k,[s0,Y,e],[x0,Y,e],A,[x0,g,top],{...skirt,seed:65})})
 k.piece({birth:T.tile+.05},()=>{tiled(k,[b0,y,e],[x1,y,e],[b0,g,top],B,{...skirt,seed:63});tiled(k,[x1,y,e],[x1,Y,e],B,B,{...skirt,seed:64});tiled(k,[x1,Y,e],[b0,Y,e],B,[b0,g,top],{...skirt,seed:66})})
 k.piece({birth:T.tile+.08},()=>k.use('limewash',RIDGE,()=>{const up=p=>[p[0],p[1],p[2]+.03];for(const [p,q] of [[[s0,y,e],A],[[x1,y,e],B],[[x1,Y,e],B],[[s0,Y,e],A],[[x0+.04,g,top],A],[[b0,g,top],B]])k.tube([up(p),up(q)],.066,6)
  k.face([[b0,Y,9.05],[b0,y,9.05],[b0,y,e+.02],[b0,g,top+.02],[b0,Y,e+.02]]);k.face([[x0+.01,D+.02,9.05],[x0+.01,Y,9.05],[x0+.01,Y,e+.02],[x0+.01,D+.02,top-.16]])}))
 for(const x of [18.3,21])globe(k,x,13.3,8.98,.5,{r:.1,b:T.fit+.04})
}
// ---------- the second house of 1922
// Two storeys with a cast-iron balcony along the left side and round the front, half behind the garden house. The bay
// next to the street corner is known from a picture of 1932, window by window; the closed white house of the fifties from
// two later views. Right side and back stand close to the cutting and were not photographed.
// Frame: x along the front, y back from it, z above the ground. The origin is the front-left corner of the balcony.
const V22={l:1.15,f:.85,r:7.2,b:15.8,g:1.4,u:6.2,c:10.3,roof:10.7,top:11.85},CAST='#3b3f38',DARK='#474d42'
const VWALL='#ded8c9',VLOW=['#a89c87','#9c907c']
// go(L,X): wall of the house seen from outside; X turns a distance from the front (or from the left end) into its own x.
const vside=(k,n,go)=>{const {l,f,r,b}=V22;if(n==='front')k.side(l,f,r,f,0,L=>go(L,x=>x-l));else if(n==='left')k.side(l,b,l,f,0,L=>go(L,y=>b-y));else if(n==='right')k.side(r,f,r,b,0,L=>go(L,y=>y-f));else k.side(r,b,l,b,0,L=>go(L,x=>r-x))}
const slot=(X,p,q,z,c,s=c)=>{const a=X(p),b=X(q);return {a:min(a,b),b:max(a,b),z,s,c,n:0}}
// White flat head of a window, wider at the top, with a small keystone.
function splay(k,m,z0,z1,w0,w1,o=.05){
 const a=w0/2,b=w1/2;k.one(()=>{k.face([[m-a,-o,z0],[m+a,-o,z0],[m+b,-o,z1],[m-b,-o,z1]]);k.face([[m-a,.02,z0],[m-a,-o,z0],[m-b,-o,z1],[m-b,.02,z1]]);k.face([[m+a,-o,z0],[m+a,.02,z0],[m+b,.02,z1],[m+b,-o,z1]])
  k.face([[m-b,-o,z1],[m+b,-o,z1],[m+b,.02,z1],[m-b,.02,z1]]);k.face([[m-a,.02,z0],[m+a,.02,z0],[m+a,-o,z0],[m-a,-o,z0]])});keystone(k,m,z0-.02,z1+.03,{w0:.16,w1:.21,o0:o+.03,o1:o+.045})
}
// Square pier on a pedestal, a sunk white panel in a darker border; one face of it, from x0 to x1.
function panelled(k,x0,x1,z0,z1,o=.05){
 const m=.1,p=z0+1.1;k.use('limewash',VLOW[1],()=>{k.box(x0-.02,-o-.03,z0,x1+.02,0,p,'kb');for(const [a,b,c,d] of [[x0,p+.12,x0+m,z1],[x1-m,p+.12,x1,z1],[x0+m,p+.12,x1-m,p+.23],[x0+m,z1-.07,x1-m,z1]])k.box(a,-o,b,c,0,d,'k')})
 k.use('limewash',TRIM,()=>{k.box(x0+m,-.008,p+.23,x1-m,0,z1-.07,'kblrt');k.fine(()=>{const a=x0+m,b=x1-m,c=p+.23,d=z1-.07;for(const [q,w,e,t] of [[a,c,a+.03,d],[b-.03,c,b,d],[a+.03,c,b-.03,c+.03],[a+.03,d-.03,b-.03,d]])k.box(q,-.026,w,e,0,t,'k')})
  k.box(x0-.035,-o-.045,p,x1+.035,0,p+.04,'k');k.box(x0-.07,-o-.085,p+.04,x1+.07,0,p+.12,'k');k.box(x0-.02,-o-.03,z1,x1+.02,0,z1+.05,'k');k.box(x0-.06,-o-.08,z1+.05,x1+.06,0,z1+.12,'k')})
}
// One panel of the rail: a bar from corner to corner with a large and a small scroll on either side of it. s 1 leans right.
function scrolls(k,x0,x1,z0,z1,s){
 const w=x1-x0,h=z1-z0,P=([u,v])=>[s>0?x0+u:x1-u,0,z0+v],R=.27*h,big=[],low=[];for(let i=0;i<=13;i++){const t=i/13,a=PI/2+8.4*(1-t),r=.022+(R-.022)*t;big.push([.245*w+r*cos(a),h*.95-R+r*sin(a)])}big.push([.56*w,.93*h],[.86*w,.955*h])
 for(let i=0;i<=8;i++){const t=i/8,a=-.5+6.2*t,r=.078*(1-.78*t);low.push([.13*w+r*cos(a),.27*h+r*sin(a)])}
 k.tube([P([0,0]),P([.3*w,.25*h]),P([.7*w,.75*h]),P([w,h])],.0155,4);for(const f of [q=>q,([u,v])=>[w-u,h-v]]){k.tube(big.map(q=>P(f(q))),.0125,4);k.fine(()=>k.tube(low.map(q=>P(f(q))),.0105,4))}
}
// A run of the balcony rail, x 0-L, floor at z=0. at: how far from the street corner each scroll panel begins, plain bars
// stand between them; the corner is at x=L when s is 1. Nothing but air between the two upper rails.
const SCROLL=.82
function ironRail(k,L,s,at=[]){
 const X=t=>s>0?L-t:t,bar=(t,r)=>k.box(X(t)-r,-r,.115,X(t)+r,r,.64,'tb')
 k.use('iron',CAST,()=>{k.box(0,-.03,.985,L,.03,1.015,'');k.box(0,-.042,1.015,L,.042,1.05,'');k.box(0,-.018,.64,L,.018,.67,'');k.box(0,-.018,.09,L,.018,.115,'')
  k.fine(()=>{for(const t of at){const w=min(SCROLL,L-t-.02),a=X(t+.014),b=X(t+w-.014);bar(t,.014);bar(t+w,.014);scrolls(k,min(a,b),max(a,b),.115,.64,s)}
   for(let t=.05;t<L;t+=.15)if(!at.some(a=>t>a-.06&&t<a+SCROLL+.06))bar(t,.01)})})
}
// Slender cast column with base and spreading head; along: which ways its brackets reach.
function column(k,x,y,z0,z1,along=[]){
 k.use('iron',CAST,()=>{const H=z1-z0;k.lathe([[.085,0],[.085,.05],[.06,.09],[.05,.13],[.045,.5],[.041,H-.42],[.058,H-.39],[.058,H-.35],[.043,H-.32],[.046,H-.14],[.075,H-.06],[.085,H-.05],[.085,H]],x,y,z0,10)
  for(const [dx,dy] of along){const q=Array.from({length:7},(_,i)=>{const a=i/6*PI/2;return [x+dx*(.04+.5*(1-cos(a))),y+dy*(.04+.5*(1-cos(a))),z1-.62+.56*sin(a)]});k.tube(q,.018,5);k.fine(()=>k.tube(Array.from({length:9},(_,i)=>{const a=i/8*5.2,r=.11-.075*i/8;return [x+dx*(.17+r*cos(a)),y+dy*(.17+r*cos(a)),z1-.17+r*sin(a)*.9]}),.011,4))}})
}
const OPEN=4.62,VPOSTS=[4,7.5,10.9,14.2],VFRONT=[3.7,7.05] // how far back the posts of the left side stand; those of the front are a guess
function villa(k){
 const {l,f,r,b,g,u,c,roof,top}=V22,T={base:.01,wall:.06,floor:.2,porch:.24,balcony:.3,wall2:.38,roof:.56,parapet:.64,stack:.7,window:.8,loose:.95},H=9
 // foundation, plinth and the ground floor's lined render
 k.piece({birth:T.base},()=>k.use('granite','#8d8473',()=>k.prism(loop(l-.08,f-.08,r+.08,b+.08),-2,.05)))
 const low={left:X=>[4.95,8.2,11.6,14.3].map(m=>slot(X,m-.65,m+.65,2.1,4.05)).reverse(),right:X=>[4.6,8.4].map(m=>slot(X,m-.55,m+.55,2.3,4.05)),back:()=>[],front:X=>[slot(X,2.25,6.55,g,4.7,4.05)]}
 const upper={left:X=>[slot(X,4.3,7.9,u,H),slot(X,8.5,9.5,u,H),slot(X,13.5,14.5,u,H)].reverse(),right:X=>[3.6,6.6,9.6].map(m=>slot(X,m-.5,m+.5,7.1,8.9)),back:()=>[],front:X=>[slot(X,2.25,3.55,u,H),slot(X,4.32,6.02,u,H)]}
 for(const n of ['front','left','right','back'])vside(k,n,(L,X)=>{
  const o=low[n](X),q=upper[n](X),front=n==='front',street=front||n==='left',under=(x,y,z)=>street?mix(1,.5,sat((z-2.2)/3.6)):1,roofed=(x,y,z)=>street?mix(.88,.5,sat((z-u)/3.9)):1,A0=H-u
  k.piece({birth:T.base+.02},()=>{k.use('limewash','#9a8f7e',()=>pierced(k,0,L,-.3,1.2,front?[slot(X,3.3,5.5,.02,1.2)]:[],{y:-.05,t:.5}));k.use('granite',STEP,()=>{for(const [a,e] of front?[[0,X(3.3)],[X(5.5),L]]:[[0,L]])k.box(a,-.09,1.2,e,.02,1.29,'k')})})
  shaded(k,under,()=>{
   k.use('limewash',VLOW[0],()=>pierced(k,0,L,1.2,u,o,{t:.42,back:DIM,n:26,born:(x,over)=>T.wall+jit(x*.4)+over*.06}))
   if(n==='left')k.piece({birth:T.wall+.09},()=>k.use('limewash',VLOW[0],()=>{const e=[0,...o.flatMap(h=>[h.a-.1,h.b+.1]),L-.74];for(let i=0;i<e.length;i+=2)k.box(e[i],-.022,3.8,e[i+1],.01,3.86,'kb')}))
   // string courses under the balcony
   if(street)k.piece({birth:T.floor},()=>k.use('limewash',TRIM,()=>{for(const z of [5.27,5.42])k.sweep([[0,-.03],[.045,-.01],[.045,.03],[0,.05]],[[0,0],[L,0]],z)}))})
  if(!front)o.forEach((h,i)=>{const m=(h.a+h.b)/2,w=h.b-h.a;k.piece({birth:T.window+jit(i,.03),style:'pop'},()=>{
   k.use('limewash',TRIM,()=>{k.window(h.a,h.z,w,h.c-h.z,{y:.12,cols:2,rows:4,colour:'#e5dfd0',sill:.1,sillOut:.1,u0:h.a,v0:g,seed:i/9+.2});splay(k,m,h.c,h.c+.37,w+.05,w+.4);k.box(h.a-.1,-.03,h.z,h.a+.01,.02,h.c,'k');k.box(h.b-.01,-.03,h.z,h.b+.1,.02,h.c,'k')})
   if(n==='left')k.use('timber',DARK,()=>{for(const s of [0,1]){const x=s?h.b+.13:h.a-.13-w/2;k.louvre(x,h.z+.02,w/2,(h.c-h.z)*.47,{y:-.075,deep:.045,pitch:.066});k.louvre(x,h.z+.02+(h.c-h.z)*.47,w/2,(h.c-h.z)*.52,{y:-.075,deep:.045,pitch:.066})}})})})
  // upper floor: light plain plaster, French windows with small panes
  shaded(k,roofed,()=>{k.use('limewash',VWALL,()=>pierced(k,0,L,u,roof-.02,q,{t:.32,back:INNER,born:(x,over)=>T.wall2+jit(x*.4)+over*.05}));if(street)k.piece({birth:T.window-.05},()=>k.use('limewash',TRIM,()=>{const e=sorted([0,...q.flatMap(h=>[h.a-.11,h.b+.11]),L]);for(let i=0;i<e.length;i+=2)if(e[i+1]-e[i]>.05)k.box(e[i],-.022,u,e[i+1],0,u+.2,'kb')}))
   q.forEach((h,i)=>k.piece({birth:T.window+.03+jit(i,.03),style:'pop'},()=>{const w=h.b-h.a,A=h.c-h.z,white='#e9e4d7'
    if(!street){k.use('limewash',TRIM,()=>k.window(h.a,h.z,w,A,{y:.12,cols:2,rows:4,colour:white,u0:h.a,v0:u,seed:i/7+.1}));return}
    k.use('limewash',TRIM,()=>{k.box(h.a-.11,-.03,h.z,h.a+.01,.02,h.c+.11,'kb');k.box(h.b-.01,-.03,h.z,h.b+.11,.02,h.c+.11,'kb');k.box(h.a+.01,-.03,h.c-.01,h.b-.01,.02,h.c+.11,'klr')})
    const open=n==='left'&&i===1,shut=n==='left'&&!i
    if(open){ // the dark open door between its folded shutters
     k.use('paint',white,()=>{for(const x of [h.a,h.b-.06])k.box(x,.05,h.z,x+.06,.17,h.c);k.box(h.a+.06,.05,h.c-.07,h.b-.06,.17,h.c,'t')});const lw=(w-.12)/2,leaf=()=>{k.use('paint',white,()=>{for(const x of [0,lw-.07])k.box(x,0,h.z+.01,x+.07,.045,h.c-.08,'');for(const z of [h.z+.01,h.z+.55,h.z+1.1,h.z+1.6,h.z+2.1,h.c-.16])k.box(.07,0,z,lw-.07,.045,z+(z<h.z+.1?.16:.05),'')});k.glass(.07,h.z+.17,lw-.07,h.c-.16,{y:.022,type:'roof',tint:'#c9cfc6'})}
     k.frame(h.a+.06,.12,0,76,leaf);k.frame(h.b-.06,.12,0,-82,()=>k.frame(-lw,0,0,0,leaf))
    }else if(shut)k.use('paint','#dcd6c6',()=>{for(const s of [0,1])k.louvre(h.a+s*w/2+.005,h.z+.02,w/2-.01,A-.03,{y:.0,deep:.045,pitch:.07})})
    else{const m=n==='left'?6:2,wide=n==='front'&&i;for(let j=0;j<m;j++)k.use('paint',white,()=>k.window(h.a+j*w/m,h.z,w/m,A,{y:.08,cols:wide?2:1,rows:6,bar:.024,frame:wide?.09:.1,deep:.05,colour:white,sill:0,u0:h.a,v0:u,seed:i/7+.3+j/50}));k.use('paint',white,()=>{for(let j=2;j<m;j+=2)k.box(h.a+j*w/m-.035,.05,h.z,h.a+j*w/m+.035,.15,h.c)})}
    if(open)k.use('paint','#e2dccd',()=>{for(const x of [h.a-.13-w/2,h.b+.13])for(const [z,a] of [[h.z+.02,A*.46],[h.z+.02+A*.46,A*.5]])k.louvre(x,z,w/2,a,{y:-.07,deep:.045,pitch:.066})})
   }))
   // dark shutters folded together on the wall between the two openings
   if(front)k.piece({birth:T.window+.08,style:'pop'},()=>k.use('timber',DARK,()=>{for(const x of [X(3.7),X(3.98)])for(const [z,a] of [[u+.03,A0*.46],[u+.03+A0*.46,A0*.5]])k.louvre(x,z,.26,a,{y:-.065,deep:.04,pitch:.066})}))})
 })
 // front: panelled piers, a wide flat arch with a double ring and a keystone, light spandrels
 vside(k,'front',(L,X)=>{const h=slot(X,2.25,6.55,g,4.7,4.05),m=(h.a+h.b)/2
  k.piece({birth:T.wall+.1},()=>{panelled(k,0,.72,g-.1,4.88);panelled(k,X(6.55)+.02,L,g-.1,4.88);k.use('limewash',TRIM,()=>{for(const [a,e] of [[.72,h.a+.03],[h.b-.03,h.b+.05]])if(e>a)k.box(a,-.075,3.78,e,.3,3.9,'')})})
  k.piece({birth:T.wall+.13},()=>{k.use('limewash',TRIM,()=>archivolt(k,h,[[0,0],[0,.05],[.09,.05],[.1,.068],[.18,.068],[.22,.035],[.22,0]],{n:30}));k.use('limewash',VLOW[1],()=>archivolt(k,h,[[.31,0],[.31,.05],[.335,.05],[.345,.075],[.4,.095],[.42,.095],[.42,0]],{n:30}))
   // white spandrels under the string course, keystone and the block that carries the course over it
   k.use('limewash',TRIM,()=>{const q=arc(h),R=q.r+.4,N=12,top=5.16;for(const s of [-1,1])for(let i=0;i<N;i++){const e=t=>{const d=mix(.36,2.4,t/N);return [m+s*d,min(top-.01,q.o+Math.sqrt(max(0,R*R-d*d)))]},[a,b]=e(i),[c,d]=e(i+1);k.face((s>0?[[a,-.014,b],[c,-.014,d],[c,-.014,top],[a,-.014,top]]:[[c,-.014,d],[a,-.014,b],[a,-.014,top],[c,-.014,top]]))}
    keystone(k,m,4.63,5.02,{w0:.24,w1:.32,o0:.1,o1:.13});k.box(m-.33,-.13,5.06,m+.33,0,5.2,'k')})})
 })
 vside(k,'left',L=>k.piece({birth:T.wall+.1},()=>panelled(k,L-.86,L,g-.1,4.88)))
 // porch behind the arch: tiles, ceiling, inner wall with the front door, steps between two pedestals
 const back=3.35,M={floor:g,sill:g+.26,rail:g+.76}
 k.piece({birth:T.porch},()=>{k.use('concrete','#8d8578',()=>k.box(l+.42,f+.03,1.07,r-.42,back+.1,g-.03,''));quarry(k,l+.42,f+.02,r-.42,back+.05,g,{seed:33,size:.36,tints:['#8f8577','#a89d8b','#7d7468']})})
 shaded(k,(x,y,z)=>dusk(back-f,g,5.8)(x,y-f,z),()=>{k.piece({birth:T.floor+.02,style:'show'},()=>k.use('timber',BOARD,()=>k.face([[l+.4,back,5.84],[r-.4,back,5.84],[r-.4,f+.4,5.84],[l+.4,f+.4,5.84]])))
  k.side(l+.42,back,r-.42,back,0,L=>{const h=[[.55,1.45],[2,3.2],[3.75,4.65]].map(([a,e],i)=>({a,b:e,z:g,s:4.35,c:4.35}));k.use('limewash',INNER,()=>pierced(k,0,L,g-.02,5.9,h,{t:.3,born:(x,over)=>T.porch+.02+jit(x,.03)+over*.05}));h.forEach((q,i)=>french(k,q,{b:T.window+.01,v0:g,sw:0,open:i===1?72:0,seed:i/8+.3}))})})
 for(const [a,e] of [[2.27,3.28],[5.52,6.53]])k.frame(0,f-.02,0,0,()=>balustrade(k,a,e,M,{b:T.window+.06}))
 k.piece({birth:T.porch+.03},()=>{k.use('granite',STEP,()=>{for(let i=0;i<8;i++)k.box(3.3,f+.03-(8-i)*.3,-.3,5.5,min(f+.02,f-.27-(7-i)*.3+.35),(i+1)*.174,'bk')});k.use('limewash',TRIM,()=>{for(const x of [3.02,5.5]){k.box(x,-1.35,-.3,x+.28,f,.62);k.box(x-.03,-1.38,.62,x+.31,f,.7,'k');k.box(x,-.35,.7,x+.28,f,1.3);k.box(x-.03,-.38,1.3,x+.31,f,1.38,'k')}})})
 // balcony: boarded floor with a light edge on brackets and columns, a light flat roof over it on the same columns
 const deck=[[0,0],[r,0],[r,f],[l,f],[l,b],[0,b]],run=[[0,b],[0,0],[r,0]],bracket=(x,y,dx,dy,z,R,h)=>{const q=Array.from({length:9},(_,i)=>{const a=i/8*PI/2;return [x+dx*R*(1-cos(a)),y+dy*R*(1-cos(a)),z-h+h*sin(a)]});k.tube(q,.03,5);k.tube([[x,y,z-h-.12],[x,y,z]],.028,5);k.fine(()=>k.tube(Array.from({length:10},(_,i)=>{const a=i/9*5.6,t=.17-.12*i/9;return [x+dx*(.24+t*cos(a)),y+dy*(.24+t*cos(a)),z-.2+t*sin(a)*.85]}),.015,4));tips.push([x,y,z-h-.15])},tips=[]
 k.piece({birth:T.balcony},()=>{k.use('timber','#8f8777',()=>k.prism(deck,u-.13,u-.004,{bottom:true}));k.use('paint',TRIM,()=>k.sweep([[-.02,-.11],[.012,-.11],[.03,-.08],[.03,-.02],[.05,.0],[.05,.03],[-.02,.03]],run,u))
  k.fine(()=>k.use('timber','#7f786b',()=>{for(let y=1.4;y<b;y+=.6)k.box(.06,y,u-.26,l,y+.07,u-.13,'t');for(let x=1.6;x<r;x+=.6)k.box(x,.06,u-.26,x+.07,f,u-.13,'t')}))
  k.use('iron',CAST,()=>{for(const y of [.95,1.7,2.85,...VPOSTS,5.75,9.2,12.55,15.5])bracket(l-.02,y,-1,0,u-.14,1.02,.62);for(const x of [1.2,1.94,4.47,6.7])bracket(x,f-.02,0,-1,u-.14,.74,.6)});k.use('paint',TRIM,()=>{for(const [x,y,z] of tips)ball(k,x,y,z,.045)})})
 for(const y of VPOSTS)k.piece({birth:T.balcony-.02},()=>column(k,.1,y,-.05,u-.13,[[0,1],[0,-1]]))
 for(const [x,y,a] of [[.1,1.1,[[0,1],[0,-1]]],...VPOSTS.map(y=>[.1,y,[[0,1],[0,-1]]]),...VFRONT.map(x=>[x,.1,x>6?[[-1,0]]:[[1,0],[-1,0]]])])k.piece({birth:T.wall2+.08},()=>column(k,x,y,u,c-.02,a))
 k.piece({birth:T.roof},()=>{k.use('paint','#d5cebf',()=>{k.box(.02,.02,c-.02,.2,b,c+.22,'');k.box(.2,.02,c-.02,r,.2,c+.22,'l')});k.use('concrete','#918b7e',()=>k.prism(loop(.02,.02,r-.02,b-.02),c+.12,roof));shaded(k,()=>.62,()=>k.use('timber',BOARD,()=>{k.face([[.2,b,c+.1],[l,b,c+.1],[l,f,c+.1],[.2,f,c+.1]]);k.face([[.2,f,c+.1],[r,f,c+.1],[r,.2,c+.1],[.2,.2,c+.1]])}))
  k.use('paint',TRIM,()=>k.fine(()=>{for(let y=1.6;y<b;y+=.95)k.box(.2,y,c+.03,l,y+.06,c+.1,'t');for(let x=1.8;x<r;x+=.95)k.box(x,.2,c+.03,x+.06,f,c+.1,'t')}))})
 k.piece({birth:T.parapet},()=>k.use('limewash',VWALL,()=>{const o=loop(0,0,r,b);k.sweep([[0,-.12],[.04,-.1],[.04,0],[.1,.05],[.1,.1],[.2,.17],[.2,.25],[0,.31]],o,c+.12,{closed:true});for(const [a,e,q,w] of [[0,0,r,.2],[0,.2,.2,b-.2],[r-.2,.2,r,b-.2],[0,b-.2,r,b]])k.box(a,e,roof,q,w,top-.1,'');k.mat('limewash',TRIM);k.sweep([[-.24,0],[.05,0],[.05,.07],[0,.1],[-.2,.1],[-.24,.07],[-.24,0]],o,top-.1,{closed:true})}))
 // floors, cross walls, a chimney, rainwater pipes
 const slab=(z0,z1,t)=>k.piece({birth:t},()=>k.use('timber','#94856e',()=>k.box(l+.3,f+.4,z0,r-.3,b-.3,z1,'')));slab(1.05,1.36,T.floor-.02);slab(5.86,u-.01,T.floor+.04)
 k.use('limewash',INNER,()=>{for(const [z0,z1,t] of [[1.36,5.86,T.wall+.08],[u,c+.1,T.wall2+.06]])k.piece({birth:t},()=>{k.box(l+.33,6.45,z0,r-.33,6.65,z1);k.box(l+.33,10.7,z0,r-.33,10.9,z1);k.box(4.3,z0>3?1.2:back+.4,z0,4.45,6.45,z1);k.box(4.3,10.9,z0,4.45,b-.35,z1)})})
 k.piece({birth:T.stack},()=>{k.use('limewash','#c6bdab',()=>{k.box(5.6,9.4,roof,6.4,10,roof+2.3);k.sweep([[0,0],[.05,.03],[.05,.08],[.12,.13],[.12,.28],[0,.32]],loop(5.6,9.4,6.4,10),roof+2.1,{closed:true})});k.use('rooftile','#8b8279',()=>{for(const x of [5.82,6.18])k.lathe([[.1,0],[.085,.05],[.075,.24],[.095,.27],[.095,.31],[.05,.31]],x,9.7,roof+2.4,10)})})
 vside(k,'left',(L,X)=>{for(const [y,h] of [[1.68,1],[11.35,0]])downpipe(k,X(y),u+.05,c-.35,T.window+.05,{y:-.12,head:!!h});downpipe(k,X(6.6),.1,u-.45,T.window+.05,{y:-.12,head:false})})
 // the right end of the rail stays: this bay of the front was never closed
 k.piece({birth:T.window+.06,style:'show'},()=>{k.side(OPEN,.06,r-.03,.06,u,L=>ironRail(k,L,-1,[.55,1.4]));k.frame(r-.05,0,0,90,()=>k.frame(.1,0,u,0,()=>ironRail(k,.72,-1)))})
 // lamps: one in the porch, one on the balcony; cane chairs
 globe(k,4.4,2.2,5.84,1.1,{b:T.loose,power:.4,radius:3.6});globe(k,.58,6.1,c+.1,.9,{r:.11,b:T.loose,power:.34,radius:3.4});globe(k,4.9,.45,c+.1,.9,{r:.11,b:T.loose,power:.3,radius:3})
 chair(k,.62,5.2,u,-86,false,T.loose);chair(k,.6,8.1,u,-100,true,T.loose);chair(k,5.4,.5,u,10,false,T.loose);chair(k,2.7,2.7,g,12,false,T.loose)
}
// The rail of 1922 and the relief of the parapet, gone when the house was closed and smoothed.
function villaRail(k){
 const {u,r,b,roof,top}=V22,panels=(L,at)=>k.use('limewash',TRIM,()=>{for(const x of at)k.box(x-.17,-.035,roof+.05,x+.17,.01,top-.12,'kb');at.slice(1).forEach((e,i)=>{const a=at[i]+.33,c=e-.33,z=roof+.24,t=top-.3;if(c-a>.4)for(const [q,w,p,v] of [[a,z,a+.05,t],[c-.05,z,c,t],[a+.05,z,c-.05,z+.05],[a+.05,t-.05,c-.05,t]])k.box(q,-.03,w,p,.01,v,'k')})})
 k.piece({birth:.02,style:'show'},()=>k.side(0,b,0,0,0,L=>panels(L,[.17,1.6,4.9,8.3,11.8,14.7,L-.17])));k.piece({birth:.04,style:'show'},()=>k.side(0,0,r,0,0,L=>panels(L,[.17,3.7,L-.17])))
 k.piece({birth:.1,style:'show'},()=>k.side(.06,b-.05,.06,.06,u,L=>ironRail(k,L,1,[0,1.32,2.15,4,4.83,5.66,7.1,7.93,8.76,10.3,11.13,11.96,13.4,14.23])));k.piece({birth:.5,style:'show'},()=>k.side(.06,.06,OPEN,.06,u,L=>ironRail(k,L,-1,[.42,2.1,2.93,3.76])))
 k.piece({birth:.7,style:'show'},()=>k.frame(0,b-.07,0,0,()=>k.frame(.1,0,u,0,()=>ironRail(k,1.02,-1))))
}
// The house of about 1950: the balcony shut in behind smooth white walls with six windows as far as x OPEN on the front,
// and a flat shelter on the roof.
const VLATE=[[1.26,2.38],[4.19,5.14],[7.03,8.14],[9.86,10.89],[12.43,12.86],[14.32,14.83]]
function villaClosed(k){
 const {l,f,r,b,u,c,roof,top}=V22,white='#e4dfd2',H=c-.02,sash='#d6d0c2',build=(L,holes,t)=>{
  k.use('limewash',white,()=>{pierced(k,0,L,u-.15,u+1.1,[],{y:-.02,t:.24,back:INNER,born:()=>t});pierced(k,0,L,u+1.1,H,holes,{y:.02,t:.2,back:INNER,born:(x,over)=>t+.1+jit(x*.4)+over*.05})})
  k.piece({birth:t+.1},()=>k.use('limewash',TRIM,()=>k.box(0,-.055,u+1.05,L,.06,u+1.13,'')));k.piece({birth:t+.18},()=>k.use('limewash',TRIM,()=>k.sweep([[0,0],[.1,.02],[.1,.08],[0,.12]],[[0,.02],[L,.02]],u+1.78)))
  holes.forEach((h,i)=>k.piece({birth:.62+i*.01,style:'pop'},()=>k.use('limewash',TRIM,()=>{const w=h.b-h.a;k.window(h.a,h.z,w,h.c-h.z,{y:.1,cols:w>.7?4:2,rows:4,bar:.028,frame:.05,colour:sash,sill:.07,sillOut:.06,u0:h.a,v0:u,seed:i/8+.1})})))}
 k.side(0,b,0,0,0,L=>build(L,VLATE.map(([p,q])=>({a:b-q,b:b-p,z:8.75,s:H-.02,c:H-.02})).reverse(),.06));k.side(0,0,OPEN+.02,0,0,L=>build(L,[],.14))
 k.side(OPEN+.018,.02,OPEN+.018,f,0,L=>build(L,[],.2));k.side(l,b-.012,.02,b-.012,0,L=>build(L,[],.2))
 k.piece({birth:.3},()=>k.use('limewash',TRIM,()=>{for(const [a,e,q,w] of [[-.04,-.045,.3,0],[-.045,0,0,.3]])k.box(a,e,u+1.9,q,w,H,'b')}))
 // shelter along the left half of the roof: thin posts, a flat grey top with a light edge, dark boarding behind
 const z=13.25,y1=14.6,x0=-.25,x1=4.7,y0=-.25;k.piece({birth:.7},()=>k.use('paint','#8f8a7d',()=>{for(const x of [.1,2.4,4.55])for(const y of [.1,2.5,4.9,7.3,9.7,12.1,14.45])if(x<.2||x>4||y<.2||y>14)k.box(x-.045,y-.045,y<.2||x<.2?top:roof,x+.045,y+.045,z)}))
 k.piece({birth:.78},()=>k.use('timber','#5d574c',()=>{k.box(4.42,.24,roof,4.48,y1,z,'');k.box(.3,8.2,roof,4.42,8.26,z-.02,'');k.fine(()=>{for(let y=.4;y<y1;y+=.24)k.box(4.405,y-.01,roof+.04,4.42,y+.01,z-.03,'rtb')})}))
 k.piece({birth:.82,style:'pop'},()=>{k.use('iron','#716f66',()=>{k.box(x0,y0,z,x1,y1+.2,z+.07,'');for(let y=.3;y<y1;y+=1.25)k.box(x0+.04,y-.035,z-.12,x1-.04,y+.035,z,'t')});k.use('paint','#cfc9bb',()=>k.sweep([[0,0],[.03,0],[.03,.15],[0,.15]],loop(x0,y0,x1,y1+.2),z-.05,{closed:true}))})
 // washing on the open half
 k.piece({birth:.92,style:'pop'},()=>{k.use('bamboo',CANE,()=>{for(const y of [8.9,11.8,14.3])for(const x of [.9,5.8])k.cylinder(x,y,roof,roof+2,.024,.02,6);for(const x of [.9,5.8])k.tube([[x,8.7,roof+1.94],[x,11.8,roof+1.88],[x,14.5,roof+1.94]],.014,5)});k.use('cloth','#dedace',()=>{for(const [x,y,w,h] of [[.91,9.1,.9,1.1],[.91,10.2,.95,1.15],[.91,12,.6,.8],[.91,12.9,.9,1.1],[5.81,9.4,.9,1.35],[5.81,12.2,.95,1.4],[5.81,13.4,.5,.8]])sheet(k,[[x,y+w,roof+1.86-h],[x,y,roof+1.86-h],[x,y,roof+1.9],[x,y+w,roof+1.9]],0)})})
}
// ---------- the four private wards of 1928
// A narrow white house of two storeys at the back left corner of the garden house, seen from its end in the view of about
// 1960: two pairs of small windows under a flat pale roof, a passage with a white breast wall on the side towards the
// garden house, and a white box between the two roofs. That these were the four rooms of 1928 is a guess. House frame.
const ANX={x0:-3.7,x1:4.3,y0:14.9,y1:18.1,o:.72,f:.72,u:3.95,e:7.05,top:7.3}
function annexe(k){
 const {x0,x1,y0,y1,o:O,f,u,e,top}=ANX,T={base:.02,wall:.08,floor:.26,wall2:.32,roof:.5,link:.56,ver:.62,plaster:.7,fit:.84},white='#dedacd',o=(m,w,z,c)=>({a:m-w/2,b:m+w/2,z,s:c,c,n:0}),Y=y0-O
 k.piece({birth:T.base},()=>k.use('granite','#918878',()=>{k.prism(loop(x0-.06,y0-.05,x1+.06,y1+.06),-1.2,.12);k.box(x0-.03,y0-.03,.12,x1+.03,y1+.03,f-.02)}))
 // two rooms on each floor, doors and windows to the passage, windows behind and at the ends
 const row=z=>[o(1.1,.9,z,z+2.15),o(2.75,.85,z+.95,z+2.15),o(5.05,.9,z,z+2.15),o(6.7,.85,z+.95,z+2.15)],rear=z=>[1.2,2.9,5.2,6.9].map(m=>o(m,.85,z+.95,z+2.25)),low=[row(f),[o(1.6,.8,f+1,f+2.3)],rear(f),[o(1.12,.6,2.62,3.68),o(2.52,.6,2.62,3.68)]],upp=[row(u),[o(.55,.8,u,u+2.1),o(2.2,.8,u+1,u+2.3)],rear(u),[o(1.12,.6,5.95,7),o(2.52,.6,5.95,7)]]
 loop(x0,y0,x1,y1).forEach(([a,b],i,l)=>{const [c,d]=l[(i+1)%4],dim=(x,y,z)=>i===0?mix(.8,.5,sat((z-(z<u?f:u))/2.9)):1;k.side(a,b,c,d,0,L=>{
  shaded(k,dim,()=>k.use('limewash',white,()=>{pierced(k,0,L,f-.05,u-.05,low[i],{t:.27,back:INNER,born:(x,over)=>T.wall+jit(x*.6)+i*.012+over*.05});pierced(k,0,L,u-.05,e,upp[i],{t:.27,back:INNER,born:(x,over)=>T.wall2+jit(x*.6)+i*.012+over*.05})}))
  for(const [set,v] of [[low[i],f],[upp[i],u]])set.forEach((h,j)=>{if(h.z===v){plainDoor(k,h,T.fit+j*.01);return}
   k.piece({birth:T.fit+j*.01,style:'pop'},()=>k.use('limewash',TRIM,()=>k.window(h.a,h.z,h.b-h.a,h.c-h.z,{y:.12,cols:2,rows:h.b-h.a>.7?3:2,sill:.08,sillOut:.07,colour:SASH,u0:h.a,v0:v,seed:j/9+i/5})))})
  k.piece({birth:T.plaster},()=>k.use('limewash','#a79e8d',()=>k.sweep([[0,0],[.025,0],[.025,.42],[0,.45]],[[0,0],[L,0]],f-.02)))
 })})
 k.piece({birth:T.floor},()=>k.use('concrete','#a19a8c',()=>k.box(x0+.26,y0+.26,u-.2,x1-.26,y1-.26,u-.01,'')))
 k.use('limewash',INNER,()=>{for(const [z0,z1,b] of [[f-.02,u-.2,T.wall+.06],[u,e,T.wall2+.06]])k.piece({birth:b},()=>k.box(.2,y0+.27,z0,.36,y1-.27,z1))})
 // passage of the upper floor: slab with a white breast wall, posts to the roof, and the outside stair at the far end
 k.piece({birth:T.floor+.03},()=>{k.use('concrete','#b5aea0',()=>k.box(x0,Y,u-.18,x1,y0,u,''));k.use('limewash','#ebe6d9',()=>{k.box(x0,Y,u,x1,Y+.09,u+.62);k.box(x0,Y+.09,u,x0+.09,y0,u+.62);k.sweep([[0,0],[.03,.0],[.03,.18],[0,.2]],[[x0,y0],[x0,Y],[x1,Y]],u-.19)});k.use('limewash',TRIM,()=>{k.box(x0-.03,Y-.03,u+.62,x1,Y+.12,u+.68,'');k.box(x0-.03,Y+.12,u+.62,x0+.12,y0,u+.68,'')})})
 k.piece({birth:T.ver},()=>k.use('limewash',TRIM,()=>{for(const x of [x0+.06,-1.05,1.6,x1-.06])k.box(x-.055,Y+.01,u+.68,x+.055,Y+.11,e,'tb');for(const x of [x0+.1,.3,x1-.1])k.box(x-.08,Y+.02,.02,x+.08,Y+.18,u-.18,'tb')}))
 k.piece({birth:T.ver+.04},()=>k.use('concrete','#a39c8e',()=>{const n=19,r=(u-.03)/n,a=x1+.02,b=x1+.92,S=15.05;k.box(a,Y,u-.16,b,S,u,'');for(let i=0;i<n;i++)k.box(a,S+i*.26,u-(i+1)*r-.12,b,S+i*.26+.29,u-(i+1)*r,'');for(const x of [a+.04,b-.04])k.face([[x,S,u-.4],[x,S+n*.26,-.2],[x,S+n*.26,.1],[x,S,u-.12]].map(p=>p));for(const y of [Y+.1,S-.1])k.box(b-.12,y-.06,0,b,y+.06,u-.16)}))
 k.piece({birth:T.fit+.03,style:'pop'},()=>k.use('iron','#6b6a64',()=>{const b=x1+.88,S=15.05,L=19*.26,m=t=>u-t*(u-.05)/L;k.tube([[x1+.04,Y+.04,u+.92],[b,Y+.04,u+.92],[b,S,u+.92],[b,S+L,.98],[b,S+L,.02]],.02,6);for(const y of [Y+.04,S])k.cylinder(b,y,u,u+.92,.014,.014,5);for(let i=1;i<7;i++){const t=i*L/7;k.cylinder(b,S+t,m(t)-.1,m(t)+.94,.013,.013,5)}}))
 // flat pale roof over rooms and passage, dark below its edge
 k.piece({birth:T.roof},()=>{k.use('concrete','#cbc5b7',()=>k.box(x0-.1,Y-.1,e,x1+.1,y1+.1,e+.18,''));k.use('limewash',white,()=>{k.box(x0-.1,Y-.1,e+.18,x1+.1,Y+.03,top);k.box(x0-.1,y1-.03,e+.18,x1+.1,y1+.1,top);k.box(x0-.1,Y+.03,e+.18,x0+.03,y1-.03,top);k.box(x1-.03,Y+.03,e+.18,x1+.1,y1-.03,top)});k.use('limewash','#8b867a',()=>k.sweep([[0,-.04],[.03,-.04],[.03,.03],[0,.04]],loop(x0-.1,Y-.1,x1+.1,y1+.1),e,{closed:true}))})
 // white box between the two roofs, a stair or a store; its own roof is dark behind a white kerb
 k.piece({birth:T.link},()=>{const a=.02,b=2.4,y=D+.03,q=15.9;k.use('limewash','#e3dfd2',()=>{k.box(a,y,e+.18,b,q,9.18);k.sweep([[-.2,0],[.03,0],[.03,.12],[-.2,.12],[-.2,0]],loop(a,y,b,q),9.18,{closed:true})});k.use('asphalt','#3f3c37',()=>k.box(a+.19,y+.19,9.18,b-.19,q-.19,9.22));k.use('paint','#66736a',()=>k.box(1,q,e+.2,1.8,q+.03,e+2.1))})
 k.piece({birth:T.base+.03},()=>k.use('granite',STEP,()=>{for(const [i,z] of [[2,.24],[1,.48]])k.box(x1+.06,y0-.62,-.2,x1+.1+i*.3,y0+.0,z)})) // up to the passage on the ground
 k.piece({birth:T.base+.02},()=>k.use('concrete','#a59e91',()=>k.box(x0,Y,-.2,x1+.06,y0-.03,f-.02)))
 k.piece({birth:T.fit+.04,style:'pop'},()=>k.use('paint',PIPE,()=>{for(const [x,y] of [[x0+.7,y1+.09],[x1-.7,y1+.09]]){k.cylinder(x,y,.05,e,.045,.045,8);for(const z of [1.4,3,5])k.cylinder(x,y,z,z+.09,.06,.06,8)}}))
 for(const [x,z] of [[-1.7,u-.18],[2.2,u-.18],[-1.7,e],[2.2,e]])globe(k,x,y0-.35,z,.35,{r:.09,b:T.fit+.05,power:.26,radius:2.8})
}
// ---------- the white block of after the war
// Between the second house and the Central Block, half in the slope: ledges, a high parapet and small windows right under
// it, as the views of 1958 and about 1960 show its left side; a narrow stair tower stands before its front, a step back
// from the side. The storey on the roof came about 1958, when the parapet was raised as well. Frame of its left front corner.
const WB={w:7.4,d:12.8,s:2.4,i:.6,t:3.3,f:[.3,3.7,7.1,10.5],r:13.4,p:14.35}
function block(k,below){
 const {w,d,s,i:n,t:m1,f,r,p}=WB,T={base:.02,wall:.06,ledge:.5,roof:.62,parapet:.68,fit:.84},white='#dedacd',ring=[[0,s],[n,s],[n,0],[m1,0],[m1,s],[w,s],[w,d],[0,d]],o=(m,q,z,h)=>({a:m-q/2,b:m+q/2,z,s:z+h,c:z+h,n:0})
 // windows by side; those that would open into the slope are left out. The tower's stand at the height of its landings
 const rows=[[],[[1.25,.95]],[[1.35,1]],[],[[2.3,1]],[[2,1],[5,1],[8,1]],[[1.8,.8],[5.4,.8]],[[1.1,.8],[3.4,.8],[5.9,.8],[8.5,.8]]]
 ring.forEach(([a,b],i)=>{const [c,e]=ring[(i+1)%8];k.side(a,b,c,e,0,L=>f.forEach((z0,q)=>{
  const z1=q<3?f[q+1]:p-.1,top=q===3,b0=T.wall+q*.13,tower=i>0&&i<4,hs=rows[i].filter(([m])=>below(k.at(m,-.4,0),top?z0+1.8:z0+.9)).flatMap(([m,u])=>i===2&&q===0?[o(m,1.1,z0,2.2)]:tower?[o(m,u,[1.3,4.4,7.7,10.9][q],1.05),...(top&&i===1?[o(m,u,12.9,1.15)]:[])]:[o(m,top?u:max(u,1),top?z0+1.95:z0+.95,top?1:1.45)])
  const cols=[...new Set(hs.map(h=>h.a))].map(a=>hs.filter(h=>h.a===a)) // one above the other: the upper ones get a wall of their own
  k.use('limewash',white,()=>{const za=q?z0-.02:-2.4,cut=cols.some(c=>c.length>1)?12.4:z1-.02;pierced(k,0,L,za,cut,cols.map(c=>c[0]),{t:.3,back:INNER,born:(x,over)=>b0+jit(x*.6)+i*.006+over*.05});if(cut<z1-.1)pierced(k,0,L,cut,z1-.02,cols.map(c=>c[1]).filter(Boolean),{t:.3,back:INNER,born:(x,over)=>b0+.06+jit(x*.6)+i*.006+over*.05})})
  hs.forEach((h,j)=>{if(h.z===f[0]){plainDoor(k,h,T.fit);return}
   k.piece({birth:T.fit+q*.012+j*.004,style:'pop'},()=>k.use('limewash',TRIM,()=>k.window(h.a,h.z,h.b-h.a,h.c-h.z,{y:.12,cols:2,rows:h.c-h.z>1.2?3:2,sill:.08,sillOut:.08,colour:SASH,u0:h.a,v0:z0,seed:j/7+q/5})))})
 }))})
 // ledges at the top floor and under the parapet, coping
 const L=[[0,d],[0,s],[n,s]];k.piece({birth:T.ledge},()=>k.use('limewash','#efeadd',()=>k.sweep([[0,-.14],[.3,-.06],[.34,-.04],[.34,.08],[0,.12]],[[0,d],[0,s]],f[3]+.35)))
 k.piece({birth:T.parapet},()=>k.use('limewash','#ece8dc',()=>{k.sweep([[0,-.06],[.09,-.02],[.09,.1],[0,.14]],L,r+.1);k.sweep([[-.24,0],[.04,0],[.04,.1],[-.24,.1],[-.24,0]],ring,p-.1,{closed:true})}))
 const slab=(z,b)=>k.piece({birth:b},()=>k.use('concrete','#9b9588',()=>{k.box(.28,s+.28,z-.25,w-.28,d-.28,z,'');k.box(n+.28,.28,z-.25,m1-.28,s+.28,z,'')}));f.forEach((z,q)=>slab(z,T.wall+q*.13-.02));slab(r,T.roof)
 k.piece({birth:T.base},()=>k.use('granite','#8f8777',()=>{k.box(-.04,s-.04,-2.4,w+.04,d+.04,.18,'bt');k.box(n-.04,-.04,-2.4,m1+.04,s,.18,'bt')}))
 k.use('limewash',INNER,()=>f.forEach((z,q)=>k.piece({birth:T.wall+q*.13+.05},()=>{const t=(q<3?f[q+1]:r)-.25;k.box(.3,6,z,w-.3,6.15,t);k.box(3.4,6.15,z,3.55,d-.3,t)})))
 k.piece({birth:T.fit+.05,style:'pop'},()=>k.use('paint',PIPE,()=>{for(const [x,y,z] of [[-.09,7.7,p-.5],[n-.1,s-.12,p-.5],[m1+.6,s-.09,p-.5]]){k.cylinder(x,y,.05,z,.055,.055,8);for(let v=1.6;v<z;v+=2.9)k.cylinder(x,y,v,v+.1,.07,.07,8)}}))
 k.piece({birth:T.base+.03},()=>k.use('granite',STEP,()=>{for(const i of [0,1])k.box(n+.6,-.7+i*.35,-.3,n+2.1,.02,.15+i*.15)}))
}
// The set-back storey with its cornice and high parapet, carried on over the stair tower, and the lean-to behind it.
function topStorey(k){
 const {w,d,r,p}=WB,s=WB.s+.012,n=WB.i+.012,m1=WB.t-.012,T={low:.02,wall:.1,roof:.5,parapet:.58,fit:.8},white='#e4e0d4',e=17.4,t=18.8,y1=10.9,x1=w-.3,q0=.02,o=(a,b,z,c)=>({a:y1-b,b:y1-a,z,s:c,c,n:0})
 // the parapet below, raised by a metre and widened outwards; its rear end is the side wall of the lean-to
 k.piece({birth:T.low},()=>k.use('limewash',white,()=>{k.box(-.055,s-.05,r+.27,.2,y1,p+1,'');k.box(-.09,s-.08,p+1,.24,y1,p+1.08,'')}))
 const left=[o(9.85,10.45,r+2.1,e-.2),o(7.7,8.9,p+.3,e-.2),o(5.9,6.8,r+2,e-.12),o(3.25,4.15,r+1.55,e-.6),o(.75,1.7,r+2.3,e-.2)],win=(m,z=r+1.3)=>({a:m-.5,b:m+.5,z,s:e-.45,c:e-.45}),ring=[[n,y1],[n,q0],[m1,q0],[m1,s],[x1,s],[x1,y1]]
 ring.forEach(([a,b],i)=>{const [c,g]=ring[(i+1)%6],hs=[left,[win(1.35,r+2)],[],[win(2)],[win(2),win(4.6),win(7.2)],[]][i];k.side(a,b,c,g,0,L=>{
  k.use('limewash',white,()=>pierced(k,0,L,p-.12,e,hs,{t:.24,back:INNER,born:(x,over)=>T.wall+jit(x*.5)+i*.01+over*.05}))
  hs.forEach((h,j)=>k.piece({birth:T.fit+j*.01,style:'pop'},()=>{const v=i?-1:j,q=(h.b-h.a)/2
   if(v===0||v===1||v===4)k.use('paint','#d3cdbe',()=>{for(const u of [0,1])k.louvre(h.a+u*q+.004,h.z,q-.008,h.c-h.z,{y:.03,deep:.045,pitch:.085})})
   else if(v===2)k.use('paint',SASH,()=>{for(const x of [h.a,h.b-.05])k.box(x,.04,h.z,x+.05,.14,h.c);k.box(h.a,.04,h.c-.05,h.b,.14,h.c,'t');k.box(h.a,.04,h.z,h.b,.14,h.z+.05);k.frame(h.a+.05,.06,0,-98,()=>{for(const x of [0,.35])k.box(x,0,h.z+.05,x+.045,.04,h.c-.06,'');for(const z of [h.z+.05,(h.z+h.c)/2,h.c-.1])k.box(.045,0,z,.35,.04,z+.045,'')})})
   else k.use('limewash',TRIM,()=>k.window(h.a,h.z,h.b-h.a,h.c-h.z,{y:.1,cols:2,rows:2,bar:.06,sill:.07,colour:'#e6e1d5',u0:h.a,v0:r,seed:j/6}))}))
  k.piece({birth:T.roof+.02},()=>k.use('limewash','#efebdf',()=>k.sweep([[0,-.03],[.12,.02],[.12,.12],[0,.17]],[[0,0],[L,0]],e)))
 })})
 k.piece({birth:T.roof},()=>k.use('asphalt','#5f5b53',()=>{k.box(n+.02,s+.02,e-.02,x1-.02,y1-.02,e+.24,'');k.box(n+.02,q0+.02,e-.02,m1-.02,s+.02,e+.24,'')}))
 k.piece({birth:T.parapet},()=>k.use('limewash',white,()=>{for(const [a,b,c,g,h] of [[n,q0,n+.18,6.9,t],[n,6.9,n+.18,7.5,t-.6],[n,7.5,n+.18,y1,t],[n+.18,q0,m1,q0+.18,t],[m1-.18,q0+.18,m1,s+.18,t],[m1,s,x1,s+.18,t],[x1-.18,s+.18,x1,y1,e+.6],[n+.18,y1-.18,x1-.18,y1,e+.6]]){k.box(a,b,e+.2,c,g,h);k.box(a-.03,b-(b<1?.03:0),h,c+.03,g+(g>10?.03:0),h+.06,'')}}))
 k.piece({birth:.05},()=>k.use('limewash',white,()=>k.side(-.055,d-.02,-.055,y1,0,L=>{const h=[{a:.75,b:1.4,z:p+.48,s:p+.84,c:p+.84}];pierced(k,0,L,r+.27,p+1,h,{t:.2,back:DIM,born:()=>.06});k.piece({birth:T.fit,style:'pop'},()=>k.window(h[0].a,h[0].z,.65,.36,{y:.08,cols:1,rows:1,sill:0,colour:SASH}))})))
 k.piece({birth:.12},()=>{k.use('limewash',white,()=>{k.box(.15,d-.22,p-.12,x1,d-.02,p+1);k.box(x1-.2,y1,p-.12,x1,d-.22,p+1)});k.use('concrete','#9b9588',()=>k.box(-.09,y1+.01,p+1,x1+.06,d+.02,p+1.08,''))})
 k.piece({birth:T.parapet+.05},()=>{k.use('limewash',white,()=>{k.box(n+.5,5.05,e+.2,n+1.05,5.65,t+.42);k.box(n+.44,4.99,t+.42,n+1.11,5.71,t+.5,'')});k.use('paint','#d9d3c5',()=>k.cylinder(n+.12,.14,t,t+.95,.045,.04,8))})
}

// ---------- bamboo scaffold: standards about two metres apart, ledgers at every lift, braces and a few planks
// open: edges of the ring that stay without poles, where another building stands in the way
function scaffold(k,ring,top,{gap=1.95,lift=1.9,open=[]}={}){
 const n=ring.length,r=k.rand;k.use('bamboo','#a89a78',()=>{
  for(let i=0;i<n;i++){if(open.includes(i))continue;const a=ring[i],b=ring[(i+1)%n],L=hypot(b[0]-a[0],b[1]-a[1]),m=max(1,Math.round(L/gap)),P=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],lv=Math.ceil(top/lift)
   for(let j=0;j<m+(open.includes((i+1)%n)?1:0);j++){const p=P(j/m);for(let q=0;q<lv;q+=2){const z0=q*lift-(q?.3:.4),z1=min(top+.5+r()*.6,(q+2)*lift+.25),d=(r()-.5)*.06;k.piece({birth:.04+.86*q/lv+r()*.03,style:'grow'},()=>k.tube([[p[0]+d,p[1],z0],[p[0]-d,p[1]+d,z1]],.042,5))}}
   for(let q=1;q<=lv;q++){const z=min(top,q*lift),e=.25/L,p=P(-e),s=P(1+e);k.piece({birth:.07+.86*(q-1)/lv+r()*.03,style:'show'},()=>{k.tube([[p[0],p[1],z+(r()-.5)*.08],[s[0],s[1],z+(r()-.5)*.08]],.034,5);k.tube([[p[0],p[1],z-.95],[s[0],s[1],z-.93]],.028,5)})}
   for(let j=0;j<m-1;j+=2)for(let q=0;q<lv;q++){const p=P((j+(q%2))/m),s=P((j+1+(q%2?-1:0)+0)/m);k.piece({birth:.1+.86*q/lv,style:'show'},()=>k.fine(()=>k.tube([[p[0],p[1],q*lift],[s[0],s[1],min(top,(q+1)*lift)]],.026,4)))}
  }})
}

export function build(ctx){
 const {engine,Kit,site,signs,detail,plant,person}=ctx,{OLD,WHEN,VILLA,WHITE,span}=site
 const framed=O=>{const a=O.deg*PI/180,c=cos(a),s=sin(a);return (x,y,z=0)=>[O.x+x*c-y*s,O.y+x*s+y*c,O.z+z]},at=framed(OLD),atVilla=framed(VILLA),atWhite=framed(WHITE)
 const old=(k,fn)=>k.frame(OLD.x,OLD.y,OLD.z,OLD.deg,()=>fn(k)),second=(k,fn)=>k.frame(VILLA.x,VILLA.y,VILLA.z,VILLA.deg,()=>fn(k)),white=(k,fn)=>k.frame(WHITE.x,WHITE.y,WHITE.z,WHITE.deg,()=>fn(k))
 const kit=(name,seed,fn,o={})=>{const k=new Kit({name,seed,detail,style:'grow',...o.kit});fn(k);return k.build(engine,o.build)},plain={build:{probe:false}}
 const below=(p,z)=>site.ground(p[0],p[1],2.6)<WHITE.z+z-.2 // is the slope lower than z there?
 const west=kit('garden house, bays 1-2',101,k=>old(k,()=>{garden(k,true);chimney(k,true)}))
 const east=kit('garden house, bays 3-6',102,k=>old(k,()=>{garden(k,false);balcony(k,false);stair(k)}))
 const clay=kit('garden house, clay roofs',116,k=>old(k,()=>{roofs(k);chimney(k,false)})),hung=kit('garden house, timber gallery',117,k=>old(k,()=>{balcony(k,true);leftDoors(k)}))
 const flat=kit('garden house, flat roof and gallery',107,k=>old(k,()=>flatRoof(k)))
 const lamp=kit('verandah lamp',103,k=>old(k,lampKit),plain),flame={value:{x:1,y:1,z:1}} // its own brightness, so that it can burn alone
 lamp.group.traverse(o=>{if(o.material?.uniforms)o.material.uniforms.uEmit=flame})
 const names=kit('Happy Retreat boards',104,k=>old(k,()=>boards(k,signs)),plain)
 const plate=kit('hospital name and masts',105,k=>old(k,()=>nameboard(k,signs)),plain)
 const hood=kit('hoods over the arches',118,k=>old(k,()=>hoods(k))),peak=kit('gable',119,k=>old(k,()=>gable(k))),more=kit('awning and clock',106,k=>old(k,()=>additions(k,signs)))
 const hut=kit('pavilion behind',108,k=>old(k,()=>pavilion(k)))
 const home=kit('second house',120,k=>second(k,()=>villa(k))),cast=kit('second house, cast rail',121,k=>second(k,()=>villaRail(k))),shut=kit('second house, closed balcony',122,k=>second(k,()=>villaClosed(k)))
 const wards=kit('private wards 1928',109,k=>old(k,()=>annexe(k))),slab=kit('white block',115,k=>white(k,()=>block(k,below))),upper=kit('white block, top storey',123,k=>white(k,()=>topStorey(k)))
 const poles=[
  kit('scaffold, wards',111,k=>old(k,()=>scaffold(k,[[-4.9,14.06],[-4.9,14.05],[6.3,14.05],[6.3,20.6],[-4.9,20.6]],7.6,{open:[0,1]})),plain),
  kit('scaffold, garden house',113,k=>old(k,()=>scaffold(k,[[-2.9,-2.9],[20.2,-2.9],[20.2,11.3],[17.85,11.3],[17.85,14.46],[-2.9,14.46]],11.4,{open:[3]})),plain),
  kit('scaffold, second house',112,k=>second(k,()=>scaffold(k,[[-1.3,-2],[8.2,-2],[8.2,14],[-1.3,14]],12.4,{open:[2]})),plain),
  kit('scaffold, white block',114,k=>white(k,()=>scaffold(k,[[-.75,12.2],[-.75,-1.2],[8.3,-1.2],[8.3,2]],14.6,{open:[3]})),plain),
  kit('scaffold, top storey',124,k=>white(k,()=>k.frame(0,0,WB.p,0,()=>scaffold(k,[[-.12,12.6],[-.12,-.6],[8,-.6],[8,12.6]],4.6,{lift:1.6,open:[3]}))),plain)]
 const all=[west,east,clay,hung,flat,lamp,names,plate,hood,peak,more,hut,home,cast,shut,wards,slab,upper,...poles],bulbs={value:{x:0,y:0,z:0}} // the small lamps are out by day and while the town is dark
 for(const b of [west,east,more,hut,home,wards])b.group.traverse(o=>{if(o.material?.uniforms)o.material.uniforms.uEmit=bulbs})

 const [l0,l1]=WHEN.lodge.out,[w0,w1]=WHEN.white.out,[b0,b1]=WHEN.white.in,[e0,e1]=WHEN.house.out,lampOff=e0+.036,A=ANX,anchors={
  lamp:at(...LAMP),lampLow:at(10.1,1.45,LOW.ceil-1.35),door:at(10.1,IN,LOW.floor),hall:at(9.3,5.4,4.96),stairFoot:at(15.6,-1.12,0),stairFootLeft:at(2.05,-1.12,0),landing:at(8.8,-1.1,STAIR.top),verandah:at(10.1,1.45,UPP.floor),verandahLow:at(4.7,1.45,LOW.floor),
  roof:at(8.7,1,ROOFZ),clock:at(8.78,-.1,11.5),front:at(8.7,0,6),ward:at((A.x0+A.x1)/2,A.y0-.3,A.u),pavilion:at(20,13.2,PAV.f),block:atWhite(WB.w/2,0,WB.f[3]),villa:atVilla(.5,3,V22.u),villaFront:atVilla(4.4,0,4)}
 const lit=(b,from,to)=>b.lights.map(l=>({...l,from,to})),lights=[...lit(west,-1,e0),...lit(east,-1,e0),{...lamp.lights[0],from:-1,to:lampOff},...lit(more,TIME.later[1],TIME.bare[0]),...lit(hut,-1,TIME.hut[0]),...lit(home,-1,l0),...lit(wards,WHEN.wards.in[1],WHEN.wards.out[0])]
 dress(at,atVilla,plant,person,WHEN)

 const between=(p,a,b,c,d)=>min(span(p,[a,b]),1-span(p,[c,d])),off=(p,w)=>1-span(p,w),slow={spread:.14,lift:2.2},quick={spread:.08,lift:1.2}
 const burn=v=>{flame.value.x=flame.value.y=flame.value.z=v}
 return {name:'mansion',flame:burn,tris:all.reduce((n,b)=>n+b.tris,0),lights,anchors,builds:all,
  update(s){
   const p=s.p,T=TIME,house=site.stands(p,'house'),lodge=site.stands(p,'lodge'),bare=off(p,T.bare)
   west.set(house,slow);east.set(house,slow)
   // new roof and gallery: clay tiles and timber go behind a scaffold, the flat roof follows; at the end the roof goes first
   clay.set(min(house,off(p,T.clay)),slow);hung.set(min(house,off(p,T.hung)),slow);flat.set(between(p,T.flat[0],T.flat[1],e0-.05,e0+.05),slow)
   names.set(min(house,off(p,T.boards)),quick)
   plate.set(min(house,p<T.sign[0]?.4:.4+.6*span(p,T.sign))*off(p,T.signOff),quick)
   hood.set(between(p,T.hoods[0],T.hoods[1],e0-.03,e0+.04),quick);peak.set(span(p,T.gable)*bare,quick);more.set((.32*span(p,T.awning)+.68*span(p,T.later))*bare,quick)
   lamp.set(p>=WHEN.house.in[1]&&p<lampOff?1:0);burn((s.state?.emit??1)*(s.state?.lamps??0));bulbs.value.x=bulbs.value.y=bulbs.value.z=2.3*(s.state?.emit??1)*(s.state?.lamps??0)
   hut.set(min(house,off(p,T.hut)),slow)
   home.set(lodge,slow);cast.set(min(lodge,off(p,T.cast)),quick);shut.set(between(p,T.shut[0],T.shut[1],l0-.02,l0+.09),slow)
   const [a,b]=WHEN.wards.in,[c,d]=WHEN.wards.out,m=b-a;wards.set(between(p,a,b-.01,c,d),slow)
   slab.set(between(p,b0,b1,w0+.03,w1),slow);upper.set(between(p,T.upper[0],T.upper[1],w0,w0+.06),quick)
   poles[0].set(max(between(p,a,a+m*.4,b-m*.12,b+.01),between(p,c-.03,c,d-.03,d+.01)),quick)
   poles[1].set(max(between(p,T.bare[0]-.02,T.clay[0],T.flat[1]-.03,T.flat[1]+.03),between(p,e0-.06,e0-.005,e1-.06,e1+.02)),quick)
   poles[2].set(max(between(p,T.cast[0]-.02,T.cast[0]+.02,T.shut[1]-.01,T.shut[1]+.03),between(p,l0-.04,l0,l1-.04,l1+.015)),quick)
   poles[3].set(max(between(p,b0,b0+.04,b1-.02,b1+.02),between(p,w0-.04,w0+.01,w1-.05,w1+.015)),quick)
   poles[4].set(max(between(p,T.upper[0]-.008,T.upper[0]+.002,T.upper[1]-.004,T.upper[1]+.007),between(p,w0-.03,w0,w0+.035,w0+.06)),quick)
  }}
}
// People and pots, asked from the parts that make them. Doors, stairs and the walk to them are left free.
function dress(at,villaAt,plant,person,WHEN){
 const out=-42.5,gone=3.4,early=TIME.bare[0],pot=(x,y,z,s,from=-1,to=gone)=>plant('potted',...at(x,y,z),{s,rot:x*77%360,from,to}),who=(kind,x,y,z,face,from,to,o={})=>person(kind,...at(x,y,z),{face:out+face,from,to,...o}),seated={act:'sit',seat:.42},reading={act:'sitread',seat:.42}
 // pots along the handrails, sparse at first, thick in the 1931 picture
 for(const [a,b] of BAYS)for(const t of [.2,.5,.8]){pot(a+(b-a)*t,.21,UPP.rail+.13,.42,t===.5?.02:1.1,a<6?2.6:gone);if(a<6||a>11)pot(a+(b-a)*t,.21,LOW.rail+.13,.42,t===.5?1.1:.02,a<6?2.6:gone)}
 // on the landing and down the flights
 for(const x of [6.62,7.5,8.8,10.1,11])pot(x,-1.7,STAIR.top,.7,-1);for(const x of [6.75,8.8,10.9])pot(x,-.35,STAIR.top,.85,-1)
 for(const d of [-1,1])for(const i of [1.5,4.5,7.5,10.5]){const x=d<0?STAIR.x0-i*STAIR.run:STAIR.x1+i*STAIR.run;pot(x,-.5,STAIR.top-(Math.floor(i)+1)*STAIR.rise,.5,-1)}
 for(const d of [-1,1]){const X=q=>d<0?STAIR.x0-q:STAIR.x1+q;plant('topiary',...at(X(.3),-1.95,STAIR.top-.14),{s:.52,v:0,from:-1,to:1.4});plant('topiary',...at(X(3.6),-1.95,.42),{s:.55,v:0,from:-1,to:1.4});plant('shrub',...at(X(.95),-1.75,STAIR.top-.5),{s:.4,v:1,from:-1,to:1.4})}
 // planting on the ledge before the pavilion, which hides its foot in the 1931 picture, and creeper up its wall
 for(let i=0;i<9;i++){const x=17.8+i*.58;plant(i%4===1?'fern':'shrub',...at(x,12.13,PAV.f+.12),{s:[.52,.42,.6,.46][i%4],rot:i*83%360,from:-1,to:TIME.hut[0]-.02})}
 for(const [y,z,s] of [[12.6,0,1.3],[14.4,0,1.5],[16.3,0,1.2],[13.6,2,1.2]])plant('creeper',...at(22.97,y,z),{s,rot:137.5,from:-1,to:TIME.hut[0]-.02})
 // green along the edge of the flat roof, as the view of about 1960 shows it
 for(let i=0;i<13;i++){const y=i<4?2.5+i*.75:9.4+(i-4)*.52;plant(i%3===1?'fern':'potted',...at(.48+i%2*.12,y,ROOFZ+.07),{s:[.62,.5,.75][i%3],rot:i*71%360,from:TIME.flat[1]+.02,to:gone})}
 who('visitor1920',7.3,-.95,STAIR.top,8,-1,.02);who('visitor1920',10.7,-1.05,STAIR.top,-14,-1,.02);who('amah',2.3,.95,LOW.floor+.01,0,-1,1.1)
 who('doctor1920',9.3,-.9,STAIR.top,-10,.02,1.24);who('nurse1920',9.95,-.7,STAIR.top,24,.02,1.24);who('nurse1920',11.7,1.45,UPP.floor+.01,62,.02,1.24);who('patient',12.4,1.79,UPP.floor+.01,18,.02,2.5,seated);who('patient',2.4,.8,UPP.floor+.01,10,.02,2.5,{act:'railone'});who('porter',14.2,-2.7,0,170,.05,1.3)
 who('patient',13.35,1.79,LOW.floor+.01,-18,.02,2.5,reading);who('visitor1920',5.25,1.84,LOW.floor+.01,-22,-1,.9,reading);who('amah',19.7,13.2,PAV.f+.02,6,-1,early)
 who('nurse1930',8,-.85,STAIR.top,-6,1.26,2.5);who('nurse1930',4.9,.8,UPP.floor+.01,-8,1.26,2.5);who('doctor1920',10.4,1.5,LOW.floor+.01,20,1.26,2.5)
 // the wards of 1928
 who('nurse1930',-2.2,14.5,ANX.u+.02,-86,1.3,2.5);who('patient',3.4,14.5,ANX.f,70,1.3,2.5)
 // the second house: pots in the porch, on the steps and along the balcony floor, somebody at the rail
 const put=(x,y,z,s,from=-1,to=gone-.06)=>plant('potted',...villaAt(x,y,z),{s,rot:(x*91+y*57)%360,from,to}),V=V22,shutAt=TIME.cast[0]-.01
 for(const x of [2.5,3,5.8,6.3])put(x,1.05,V.g+.92,.42);for(const [x,y,z,s] of [[3.16,-1.1,.7,.6],[5.64,-1.1,.7,.6],[3.16,.1,1.38,.55],[5.64,.1,1.38,.55],[2.05,1.75,V.g,.9],[6.45,1.8,V.g,.85],[3.5,3.05,V.g,.6]])put(x,y,z,s)
 for(const y of [.55,2.5,6.9,9.9,12.7,14.9])put(.38,y,V.u,.55,-1,shutAt);for(const x of [1.7,3.9,6.3])put(x,.34,V.u,.52,-1,shutAt)
 const near=(kind,x,y,z,face,from,to,o={})=>person(kind,...villaAt(x,y,z),{face,from,to,...o})
 near('patient',.42,3.2,V.u+.01,-133,.02,shutAt,{act:'railone'});near('nurse1920',.7,9.2,V.u+.01,-120,.05,1.24);near('nurse1930',4.9,.45,V.u+.01,-48,1.26,shutAt);near('visitor1920',4.6,1.9,V.g+.01,-50,-1,.9);near('patient',2.7,2.63,V.g+.01,-32,.06,shutAt,seated)
 near('amah',2.1,11.3,V.roof+.01,60,TIME.shut[1]+.02,3.3,{act:'reach'})
}
