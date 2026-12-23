// Central Block (中院), opened on 18 May 1932: wards behind deep verandahs that follow the garden and turn at the street,
// a plain gable end, and the main entrance under the balconies on the garden side. Plan and heights were solved from
// the photographs of 1956 and 1957 together with street panoramas of 2009 and 2026, so old and new views share one geometry.
import {mix,sat} from '../engine/util.js'
import {MAT} from '../engine/surface.js'
const {min,max,hypot,sin,cos,PI,abs,round,ceil}=Math
// ---- plan, site metres
const G=-35.6,F=-35.85,X0=14.15,X1=17.65,X2=24.62 // gable wall, balcony front; balcony corner, ward wall, end toward the later South Wing
const P=[[5.66,-9.17],[4.55,-10.95],[6.88,-12.4],[14.3,-27.25],[X0,F],[X1,F]] // outer face of the verandah parapets, far end to street
const Q=[[6.35,-8.06],[9.8,-10.62],[X1,-26.35],[X1,G]] // ward wall behind the verandahs
const REAR=[[17.3,.4],[19,1],[20.6,3.6],[19.6,4.3],[24.3,11.6],[25.3,10.9],[26.7,13.1],[14.9,20.6],[3.2,2.4]]
const BODY=[[X1,G],[X2,G],[X2,-14.5],[21.5,-16.3],[21,-15.5],[24.3,-13.6],[23,-11.2],[19.9,-13],[17.7,-8.6],...REAR,[3.2,-5],[4.85,-4.98],Q[0],Q[1],Q[2]]
const STAIR=[[3.2,-7.6],[5.9,-9.3],[7.55,-6.68],[4.85,-4.98]] // slim tower at the garden end
const WING=[[17.72,-8.55],[40.1,-9.1],[40.3,-.2],[17.4,.36]] // right wing of the 1950s
// Outer limit of everything that projects from the 1932 building, for whoever puts scaffolding round it.
export const OUTLINE=[[13.72,-36.25],[24.7,-36.25],[24.9,-14.3],[24.6,-11],[20.2,-12.4],[18,-8.3],[17.6,.2],[21,3.6],[25.4,10.6],[27.1,13.2],[13.6,21.9],[1.5,2.9],[2.9,-7.7],[4,-11],[6.3,-13],[13.86,-27.3]]
// ---- levels
const E=[12.94,16.36,19.78,23.2] // top of the ledge under each balcony
const LEDGE=26.62,ATTIC=27.5,COPE=28.53,EAVE=30.28,TOP=30.5,REARTOP=34.8
const FL=[7.3,10.27,13.69,17.11,20.53,23.95,27.95,31.2]
const LAND=[7,9.05,12.5,15.95,19.4,22.85,26.3,29.75,33.2,34.9] // storeys of the slim tower, whose windows light the half-landings
const landing=i=>i>0&&i<8?[{x:.8,z:LAND[i]+.9,w:1.3,h:1.45}]:[]
const HEAD=[12.85,14.6,15.75,-2.4,1.8] // stair head on the roof: low part x0-x1, lift room x1-x2, then y0 and y1
const BAY=[0,3.2,6.7,9.7,13.2,16.6] // posts of the long run from its far end; the entrance has the narrow bay
const DOOR=8.49 // entrance centre on the ward wall Q1-Q2
const WHITE='#e2dccd',CREAM='#d6cdb9',SOFFIT='#c6bda9',GREY='#d4d0c5',TRIM='#e6e0d2',CEMENT='#a19a8c',IRON='#33353a',DARK='#15140f',FLOOR='#8e867a'
const PATCH='#e5e4de' // later masonry paint
// Parallel path, d metres to the right of travel (outwards on a counter-clockwise ring).
function shift(path,d,closed=false){
 const n=path.length,N=(u,v)=>{const l=hypot(v[0]-u[0],v[1]-u[1]);return [(v[1]-u[1])/l,-(v[0]-u[0])/l]}
 return path.map((p,i)=>{const a=closed||i?path[(i+n-1)%n]:null,b=closed||i<n-1?path[(i+1)%n]:null,u=a?N(a,p):N(p,b),v=b?N(p,b):u,x=u[0]+v[0],y=u[1]+v[1],l=hypot(x,y),q=d/max(.3,(x*u[0]+y*u[1])/l);return [p[0]+x/l*q,p[1]+y/l*q]})
}
// The inner corner of the balconies is a curve. bent() puts it into an outline in place of the corner point, and
// stretches() lists the straight pieces: s = side of the building, x0..x1 = the part of the line a-b that is in use.
const ROUND=1.3,BEND=(()=>{const [a,b,c]=[P[1],P[2],P[3]],t=(p,q)=>{const l=hypot(q[0]-p[0],q[1]-p[1]);return [0,1].map(i=>p[i]+(q[i]-p[i])*ROUND/l)},u=t(b,a),v=t(b,c);return [0,.2,.4,.6,.8,1].map(q=>[0,1].map(i=>(1-q)*(1-q)*u[i]+2*q*(1-q)*b[i]+q*q*v[i]))})()
const bent=path=>[...path.slice(0,2),...BEND,...path.slice(3)]
const stretches=path=>path.slice(0,-1).flatMap((a,s)=>{const b=path[s+1],L=hypot(b[0]-a[0],b[1]-a[1]);return s===1?[{s,a,b,x0:0,x1:L-ROUND},...BEND.slice(0,-1).map((p,i)=>({s,a:p,b:BEND[i+1],x0:0,x1:hypot(BEND[i+1][0]-p[0],BEND[i+1][1]-p[1]),bow:1}))]:[{s,a,b,x0:s===2?ROUND:0,x1:L}]})
const ATP=[...P.slice(0,4),[14.17,G]] // the same line on the roof storey, where the street front stands back
const run=(k,a,b,fn)=>k.side(a[0],a[1],b[0],b[1],0,fn) // wall frame from a to b, z stays in site metres
// The point x along and y into the wall that runs a to b.
const spot=(a,b,x,y)=>{const l=hypot(b[0]-a[0],b[1]-a[1]),c=(b[0]-a[0])/l,s=(b[1]-a[1])/l;return [a[0]+c*x-s*y,a[1]+s*x+c*y]}
// ---- openings, shared by the brickwork, the plaster and the windows. x is measured from the left of each wall.
const GABLE=[
 ...E.flatMap((e,j)=>[{c:'A',i:j+2,x:.5,z:e+1.6,w:.48,h:2.32},{c:'B',i:j+2,x:3.8,z:e+1.6,w:.52,h:2.36},{c:'C',i:j+2,x:5.25,z:e+2.13,w:1.35,h:1.48}]),
 {c:'A',i:6,x:.5,z:28.62,w:.48,h:1.72},{c:'B',i:6,x:3.8,z:28.7,w:.52,h:1.7},{c:'C',i:6,x:5.3,z:29.18,w:1.25,h:.84},
 {c:'D',i:1,x:2.15,z:11.89,w:.53,h:1.18},{c:'D',i:1,x:5.57,z:11.93,w:1.22,h:1.19},
 {c:'D',i:0,x:.72,z:9.1,w:.53,h:1.32},{c:'D',i:0,x:2.2,z:9.1,w:.55,h:1.32},{c:'D',i:0,x:4.03,z:9.1,w:.56,h:1.32},{c:'D',i:0,x:5.55,z:9.1,w:.62,h:1.32}]
const GZ=[7,10.6,13.9,17.3,20.75,24.15,27.6,TOP]
// Plain walls at the back and toward the later neighbour: evenly spaced casements.
const FACES=[
 {a:[X2,G],b:[X2,-14.5],n:6,top:7},{a:[X2,-14.5],b:[21.5,-16.3],n:1,top:7},{a:[21,-15.5],b:[24.3,-13.6],n:1,top:7,w:.7,h:.8,s:1.6},{a:[24.3,-13.6],b:[23,-11.2],n:1,top:7,w:.7,h:.8,s:1.6},
 {a:[23,-11.2],b:[19.9,-13],n:1,top:7,w:.7,h:.8,s:1.6},{a:[19.9,-13],b:[17.7,-8.6],n:1,top:7},{a:[17.7,-8.6],b:[17.3,.4],n:2,top:7},
 ...REAR.slice(0,-2).map((a,i)=>({a,b:REAR[i+1],n:[0,0,0,2,0,0,4][i],top:8})),{a:[14.9,20.6],b:[3.2,2.4],n:6,top:8,gallery:1},{a:[3.2,2.4],b:[3.2,-5],n:2,top:7},{a:[3.2,-5],b:[4.85,-4.98],n:0,top:7}]
const faceOpen=(f,L,i)=>Array.from({length:f.n},(_,b)=>{const w=f.w||1.15,h=f.h||1.55;return {x:L*(b+.5)/f.n-w/2,z:FL[i]+(f.s||.95),w,h}})
const topOf=(f,i)=>i+1<f.top?FL[i+1]:f.top===8?REARTOP:TOP
// Glazed doors from the wards to the verandahs, and the ground-floor openings beside the entrance.
const wards=[[Q[0],Q[1],[[2.4,1.9]]],[Q[1],Q[2],[[1.89,2.2],[5.24,2.2],[DOOR,2],[11.74,2.2],[15.19,2.2]]],[Q[2],Q[3],[[2.1,2.2],[5.7,1.9],[8,1.6]]]]
const LOW=[{1:[{x:1.6,z:12.05,w:1.1,h:1.2}],0:[{x:.75,z:9.15,w:1,h:1.35},{x:2.5,z:9.15,w:1,h:1.35}]},{},
 {1:[{x:5.6,z:12.05,w:1.95,h:1.25,open:[[-1,82],[1,100]]},{x:1.5,z:12.05,w:1.1,h:1.2}],0:[{x:2.85,z:7.35,w:.95,h:2.15,door:1},{x:4.6,z:9.2,w:1.15,h:1.35},{x:6.75,z:9.2,w:.95,h:1.35},{x:.9,z:9.2,w:1,h:1.35}]}] // by wall, then by floor
const MID=10.75 // joint between ground and first floor on the walls beside the entrance

// Daylight falls off quickly behind the parapets, but the renderer lights a wall there like one outside. Whatever a kit has drawn between
// the outer line of the balconies and the ward wall is therefore painted darker, corner by corner.
// [floor, ceiling, light left on the floor at the front and at the back, light left under the ceiling at the front and at the back]
const STOREY=[[7.1,12.5,1,.8,.8,.5],...E.map((e,j)=>[e+.4,(E[j+1]??LEDGE)-.1,.86,.46,.42,.2]),[ATTIC,29.97,.9,.55,.55,.28]]
const depth=(x,y)=>min(...P.slice(0,-1).map((a,i)=>{const b=P[i+1],u=b[0]-a[0],v=b[1]-a[1],t=sat(((x-a[0])*u+(y-a[1])*v)/(u*u+v*v));return hypot(x-a[0]-u*t,y-a[1]-v*t)}))
function dusk(k,site){
 const ring=[...P,...shift(Q,-.24).reverse()]
 for(const b of k.all)for(let v=0;v<b.n;v++){
  const c=v*4,z=b.pos[v*3+1];if(z<7.1||z>29.98||b!==k.glassB&&(b.tint[c+3]===MAT.glow||b.tint[c+3]===MAT.lamp))continue
  const x=b.pos[v*3],y=-b.pos[v*3+2],s=STOREY.find(s=>z>s[0]-.03&&z<s[1]+.03);if(!s||x>17.6&&y<-35.45||!site.inside(ring,x,y))continue
  const d=depth(x,y);if(d<.15)continue;const t=sat(d/3.3),q=Math.sqrt(mix(mix(s[2],s[3],t),mix(s[4],s[5],t),sat((z-s[0])/(s[1]-s[0]))));for(let i=0;i<3;i++)b.tint[c+i]*=q
 }
}

// ================================================================ construction: concrete frame, then brick
function structure({Kit,engine,detail,site}){
 const k=new Kit({name:'central structure',seed:31,detail,style:'grow'}),B=i=>.02+.095*i,r=()=>k.rand()*.025,CON='#a7a296'
 const inner=shift(BODY,-.14,true),I=i=>inner[i]
 // slabs: front wing, middle wing, wash-room turret, junction, rear wing
 const parts=[[0,1,2,3,22],[22,3,4,7,8,21],[4,5,6,7],[21,8,9,17,18,19,20],[9,10,11,12,13,14,15,16,17]].map(q=>q.map(I))
 const col=[],tie=[],u=(a,b,x,y)=>spot(a,b,x,y)
 const deep=([x,y])=>site.inside(REAR,x,y)&&site.edge(REAR,x,y)>.2 // columns within the rear wing go on above the main roof
 const grid=(rows,hall)=>{const at=rows.map(R=>R.map((p,n)=>p?col.push([...p,deep(p),hall&&!n])-1:-1)),link=(a,b)=>{if(a>=0&&b>=0)tie.push([a,b])};at.forEach((R,m)=>R.forEach((c,n)=>{if(n)link(R[n-1],c);if(m)link(at[m-1][n],c)}))}
 grid([-35.35,-31.9,-28.6,-25,-21.4,-17.8].map(y=>[y<-26&&[17.9,y],[22.4,y],[24.35,y]]))
 grid([3.49,6.99,9.99,13.4,17.2].map(x=>[.25,5.3].map(y=>u(Q[2],Q[1],17.58-x,-y))),1)
 grid([.35,4.4,8.6,12.8,17,21.2].map(x=>[.25,5.8,11.2].map(y=>u([14.9,20.6],[3.2,2.4],21.64-x,y))))
 col.push([3.5,-4.8,0],[9.9,-3.4,0],[9.9,-10,0],[14,-3.6,0],[17.2,-8.3,0],[17,-3.6,0])
 // stair and lift core climbs one storey ahead of the floors
 k.mat('concrete',CON)
 for(let i=0;i<9;i++){const z0=i?FL[i]??REARTOP:7,z1=i<7?FL[i+1]:i===7?REARTOP:36.6,x0=i===8?14.7:12.95;k.piece({birth:max(.02,B(i)-.07)},()=>{for(const [a,b,c,d] of [[x0,-2.3,15.65,-2.1],[x0,1.5,15.65,1.7],[x0,-2.1,x0+.2,1.5],[15.45,-2.1,15.65,1.5]])k.box(a,b,z0,c,d,z1,i===8?'b':'bt')})}
 for(let i=0;i<9;i++){
  const top=i===8?REARTOP-.1:FL[i]-.07
  parts.forEach((q,n)=>{if(i>6&&n<4)return;const r=i===1&&n<2?q.map(p=>p===I(21)?[12.4,-9.3]:p===I(22)?[20.2,-25]:p):q;k.piece({birth:B(i)+n*.012},()=>k.prism(r,top-.16,top,{bottom:true}))})
  if(i===6)for(let n=0;n<4;n++)k.piece({birth:.68+n*.02},()=>k.prism(parts[n],30.02,30.2,{bottom:true}))
  if(i>7)break
  const z1=i===6?30.05:i===7?REARTOP-.28:FL[i+1]-.23
  col.forEach(([x,y,rear,hall],n)=>{if(i===7&&!rear||i===1&&hall)return;const zt=rear&&i===6?31:!i&&hall?FL[2]-.23:z1,s=.18-.008*i,b=B(i)+(i===7?.065:.015)+r();k.piece({birth:b},()=>k.box(x-s,y-s,top,x+s,y+s,zt,'bt'))
   // starter bars wait above each floor for the next lift of columns
   if(i<6)k.use('rust','#6b4a38',()=>k.fine(()=>k.piece({birth:b+.03},()=>{for(const [p,q] of [[-1,-1],[1,-1],[1,1],[-1,1]])k.box(x+p*.105-.011,y+q*.105-.011,zt,x+p*.105+.011,y+q*.105+.011,zt+.95,'bt')}),.6))})
  tie.forEach(([a,b])=>{const A=col[a],C=col[b],L=hypot(A[0]-C[0],A[1]-C[1]);if(i===7&&!(A[2]&&C[2])||!i&&(A[3]||C[3])||L>7.5||L<1)return;const zt=A[2]&&C[2]&&i===6?31.02:z1+.02;k.piece({birth:B(i)+.06+r()},()=>run(k,A,C,L=>k.box(.15,-.14,zt-.42,L-.15,.14,zt,'lrt')))})
 }
 // cantilevers and slabs of the verandahs follow each floor
 const pv=shift(P,-.14),fl=[...E,LEDGE+.56]
 fl.forEach((e,j)=>{
  const b=B(j+2)+.05,lo=j===4?26.12:e-.5
  run(k,P[2],P[3],()=>BAY.forEach((x,n)=>k.piece({birth:b+(5-n)*.008},()=>k.box(min(16.45,max(.15,x))-.14,.12,lo,min(16.45,max(.15,x))+.14,3.45,lo+.42,'t'))))
  run(k,P[3],P[4],()=>[3.2,5.9,8.3].forEach((x,n)=>k.piece({birth:b+n*.008},()=>k.box(x-.14,.12,lo,x+.14,3.45,lo+.42,'t'))))
  const front=j===4?[[14.32,G+.14],[X1-.05,G+.14]]:[pv[4],[X1-.05,F+.1]],rg=[[pv[2],pv[3],Q[2],Q[1]],[pv[3],...front,Q[2]],[pv[0],pv[1],pv[2],Q[1],Q[0]]]
  rg.forEach((q,n)=>k.piece({birth:b+.02+n*.012},()=>k.prism(q,lo+.42,j===4?ATTIC-.03:e+.37,{bottom:true})))
 })
 // brick panels between the columns, a storey behind the frame. Courses come from the block texture at brick scale.
 // Their openings are 2 cm wider all round than the finished ones, so that no brick lies in the plane of a plastered reveal.
 const brick=(x0,z0,x1,z1,open,birth)=>k.piece({birth},()=>{const b=k.solid,n=b.n;open=open.map(o=>({...o,x:o.x-.02,z:o.z-.02,w:o.w+.04,h:o.h+.04}));k.use('ashlar','#80726a',()=>{k.wall(x0,z0,x1,z1,open,{y:.022,depth:.23});k.frame(x1,.235,0,180,()=>k.wall(0,z0,x1-x0,z1,open.map(o=>({...o,x:x1-o.x-o.w})),{reveal:false}));k.face([[x0,.022,z1-.032],[x1,.022,z1-.032],[x1,.235,z1-.032],[x0,.235,z1-.032]])});for(let i=n;i<b.n;i++){b.uv[i*2]*=5;b.uv[i*2+1]*=7.5}})
 const lay=i=>.3+.083*i
 run(k,[X1,G],[X2,G],L=>{for(let i=0;i<7;i++)[0,1.6,3.3,4.9,L].reduce((a,b,n)=>{brick(a,GZ[i],b,GZ[i+1],GABLE.filter(o=>o.i===i&&o.x>=a&&o.x<b),lay(i)+n*.008);return b})})
 for(const f of FACES)run(k,f.a,f.b,L=>{for(let i=0;i<f.top;i++){const m=max(1,f.n),O=faceOpen(f,L,i);for(let b=0;b<m;b++)brick(L*b/m,i?FL[i]:7,L*(b+1)/m,min(topOf(f,i),REARTOP-.05),O.slice(b,b+1),lay(min(6.6,i))+b*.006)}})
 wards.forEach(([a,b,D],w)=>run(k,a,b,L=>{for(let i=0;i<7;i++){const side=w!==1,z0=i===1&&side?MID:i?FL[i]:7,z1=i===6?30.02:!i&&side?MID:FL[i+1],O=i>1?D.map(([x,d])=>({x:x-d/2,z:z0,w:d,h:i===6?2.05:2.6})):LOW[w][i]||[],cut=[0,...D.slice(1).map((d,n)=>(d[0]+D[n][0])/2),L];if(w===1&&i<2){const o=[-1,1].flatMap(s=>{const c=DOOR+s*3.3;return i?[{x:c-1.42,z:z0,w:2.84,h:.6},{x:c-1.32,z:11.55,w:2.64,h:.76}]:[{x:c-1.42,z:8.7,w:2.84,h:z1-8.7}]});brick(0,z0,DOOR-1.1,z1,o.slice(0,o.length/2),lay(i));brick(DOOR+1.1,z0,L,z1,o.slice(o.length/2),lay(i));continue}if(i<2){brick(0,z0,L,z1,O,lay(i));continue}cut.reduce((p,q)=>{brick(p,z0,q,z1,O.filter(o=>o.x>p&&o.x<q),lay(i)+p*.002);return q})}}))
 // end of the higher rear wing, seen above the main roof
 run(k,REAR[8],REAR[0],L=>{for(let b=0;b<3;b++)brick(L*b/3,30.1,L*(b+1)/3,REARTOP-.05,[],.86+b*.01)})
 // the slim tower goes up with landings of its own
 STAIR.forEach((a,s)=>run(k,a,STAIR[(s+1)%4],L=>{for(let i=0;i<9;i++)brick(0,LAND[i],L,LAND[i+1],s?[]:landing(i),.27+.062*i+s*.006)}))
 for(let i=1;i<10;i++)k.piece({birth:.24+.062*i},()=>k.prism(shift(STAIR,-.12,true),LAND[i]-.16,LAND[i]-.02,{bottom:true}))
 return k.build(engine)
}

// ================================================================ joinery and small parts
// Painted timber window: outer frame, transom light, leaves with small panes. open lists leaves standing open as [hinge side, degrees].
function casement(k,x,z,w,h,{leaves=2,cols=1,rows=4,top=0,topRows=2,y=.05,type='old',v0=0,frame=.055,seed,open=[],colour=TRIM,back=.22}={}){
 const o=[k.mt,k.tn],lh=top?h-top:h,n=leaves;k.one(()=>{
  k.mat('paint',colour);const f=(a,b,c,d,s='kb')=>k.box(a,y,b,c,y+.06,d,s)
  f(x,z,x+frame,z+h);f(x+w-frame,z,x+w,z+h);f(x+frame,z,x+w-frame,z+frame,'kblr');f(x+frame,z+h-frame,x+w-frame,z+h,'klrt');if(top)f(x+frame,z+lh-.03,x+w-frame,z+lh+.035,'klr')
  const clear=open.length>=n,iw=w-frame*2
  k.fine(()=>{
   if(!clear){for(let i=1;i<n;i++)f(x+frame+iw*i/n-.028,z+frame,x+frame+iw*i/n+.028,z+lh-.02,'kbt');for(let i=0;i<n;i++)for(let c=1;c<cols;c++){const q=x+frame+iw*(i+c/cols)/n;f(q-.011,z+frame,q+.011,z+lh-.02,'kbt')}
    for(let j=1;j<rows;j++){const q=z+frame+(lh-frame)*j/rows;f(x+frame,q-.012,x+w-frame,q+.012,'kblr')}}
   if(top){const m=n*cols;for(let c=1;c<m;c++)f(x+frame+iw*c/m-.013,z+lh+.03,x+frame+iw*c/m+.013,z+h-.02,'kbt');for(let j=1;j<topRows;j++){const q=z+lh+.03+(top-.06)*j/topRows;f(x+frame,q-.012,x+w-frame,q+.012,'kblr')}}})
  k.glass(x+.02,z+.02,x+w-.02,z+lh,{y:clear?y+back:y+.035,type:clear?'ward':type,seed,v0,u0:x-.6});if(top)k.glass(x+.02,z+lh,x+w-.02,z+h-.02,{y:y+.035,type,seed,v0,u0:x-.6})
  if(clear){k.mat('flat','#4a463d');k.box(x+.005,y+.06,z,x+.02,y+back,z+lh,'fklb');k.box(x+w-.02,y+.06,z,x+w-.005,y+back,z+lh,'fkrb')}
  for(const [side,deg] of open)leaf(k,side<0?x+frame*.6:x+w-frame*.6,y-.005,z+frame*.6,iw/n+.02,lh-frame*.8,side,deg,cols,rows,colour)
 });k.mt=o[0];k.tn=o[1]
}
// One leaf swung out about its hinge (side -1 = hinged on the left jamb). Its panes stay empty: glass here is opaque,
// and an open leaf shows the wall behind it.
function leaf(k,x,y,z,w,h,side,deg,cols,rows,colour=TRIM,iron=false){
 k.frame(x,y,0,side<0?-deg:180+deg,()=>k.use('paint',colour,()=>{
  const t=.036,s=.045;k.fine(()=>{
   k.box(0,-t/2,z,s,t/2,z+h,'b');k.box(w-s,-t/2,z,w,t/2,z+h,'b');k.box(s,-t/2,z,w-s,t/2,z+s*1.3,'blr');k.box(s,-t/2,z+h-s,w-s,t/2,z+h,'lr')
   for(let c=1;c<cols;c++)k.box(w*c/cols-.01,-.012,z+s,w*c/cols+.01,.012,z+h-s,'bt');for(let j=1;j<rows;j++){const q=z+s+(h-2*s)*j/rows;k.box(s,-.012,q-.01,w-s,.012,q+.01,'lr')}})
  if(iron)k.use('iron',IRON,()=>k.fine(()=>{const a=w-.03;for(const q of [z+.1,z+h*.36,z+h*.62,z+h-.08])k.box(a-.012,-.045,q-.03,a+.018,-.018,q+.03,'k');k.box(a-.005,-.04,z+h*.62,a+.009,-.026,z+h-.08,'k')}))
 }))
}
// Moulded hood and thick sill of the 1932 windows.
const hood=(k,x,z,w,o=.15)=>{k.box(x-o,-.13,z+.05,x+w+o,0,z+.13,'kb');k.box(x-o+.03,-.09,z+.005,x+w+o-.03,0,z+.05,'k')}
const sill=(k,x,z,w)=>{k.box(x-.12,-.15,z-.075,x+w+.12,.05,z,'k');k.box(x-.09,-.1,z-.14,x+w+.09,0,z-.075,'kt')}
// Low bowed guard across the foot of a tall window.
const guard=(k,x,z,w)=>k.use('iron','#cfcabd',()=>k.fine(()=>{const bow=(t)=>-.05-.13*sin(PI*t),q=[0,.25,.5,.75,1];for(const h of [.06,.3,.5])k.tube(q.map(t=>[x+w*t,bow(t),z+h+(h>.4?.05*sin(PI*t):0)]),.011,4);for(let i=1;i<6;i++)k.box(x+w*i/6-.006,bow(i/6)-.006,z+.06,x+w*i/6+.006,bow(i/6)+.006,z+.5,'bt')},.5))
// Four-leaf glazed door from ward to verandah: kick panels, small panes, fanlight.
function wardDoor(k,x,z,w,h,v0){
 k.one(()=>{const t=.5,y=.1;k.mat('paint','#a89f8b');k.box(x,y,z,x+.07,y+.08,z+h,'kb');k.box(x+w-.07,y,z,x+w,y+.08,z+h,'kb');k.box(x+.07,y,z+h-.07,x+w-.07,y+.08,z+h,'klrt');k.box(x+.07,y,z+h-t-.04,x+w-.07,y+.08,z+h-t+.04,'klr')
  const iw=(w-.14)/4;k.fine(()=>{for(let i=0;i<4;i++){const a=x+.07+iw*i;k.box(a,y+.02,z,a+.06,y+.06,z+h-t-.04,'kbt');k.box(a+iw-.06,y+.02,z,a+iw,y+.06,z+h-t-.04,'kbt');k.box(a+.06,y+.015,z,a+iw-.06,y+.05,z+.78,'klrb');k.box(a+.1,y+.004,z+.16,a+iw-.1,y+.015,z+.66,'k')
    for(let j=1;j<4;j++){const q=z+.78+(h-t-.86)*j/4;k.box(a+.06,y+.03,q-.012,a+iw-.06,y+.05,q+.012,'kblr')}if(i)k.box(a-.012,y+.03,z+h-t+.04,a+.012,y+.05,z+h-.07,'kbt')}
   k.use('chrome','#8d7a4e',()=>{for(const i of [1,3])k.box(x+.07+iw*i-.025,y-.03,z+1,x+.07+iw*i+.005,y+.02,z+1.16,'k')})})
  k.glass(x+.07,z+.7,x+w-.07,z+h-.05,{y:y+.045,type:'ward',v0,u0:x-.8})})
}
// Bamboo roller blind: a roll at the head, and slats when it is let down. flare pushes the foot outwards.
function blind(k,x0,x1,z1,z0,{y=.12,flare=0,seed=0}={}){
 k.one(()=>{const h=z1-z0,R=h>.8?.045:.085;k.use('bamboo','#74664c',()=>{k.tube([[x0,y,z1-R],[x1,y,z1-R]],R,8);if(h<.3)return
  const n=ceil(h/(k.detail<.5?.2:.055)),at=t=>y-flare*t*t;for(let i=0;i<n;i++){const a=i/n,b=(i+1)/n,q=((i*37+seed*11)%7)/7;k.use('bamboo',q<.3?'#665840':q<.62?'#75664b':'#807054',()=>k.face([[x0,at(b)-.004,z1-h*b],[x1,at(b)-.004,z1-h*b],[x1,at(a),z1-h*a],[x0,at(a),z1-h*a]]))}
  k.use('bamboo','#665539',()=>k.face([[x1,at(1)+.012,z0],[x0,at(1)+.012,z0],[x0,y+.012,z1],[x1,y+.012,z1]]));k.tube([[x0-.05,at(1),z0],[x1+.05,at(1),z0]],.022,6)
  k.use('cloth','#746850',()=>k.fine(()=>{for(const q of [.12,.5,.88]){const x=x0+(x1-x0)*q;k.face([[x-.01,at(1)-.012,z0],[x+.01,at(1)-.012,z0],[x+.01,y-.012,z1],[x-.01,y-.012,z1]])}}))})})
}
// Long cane chair for patients taking the air.
const lounger=(k,x,y,z,a)=>k.frame(x,y,z,a,()=>k.one(()=>{const P=[[-.78,.3],[.08,.34],[.72,.88]],W=.3
 k.use('varnish','#5f4128',()=>{for(const s of [-W,W]){k.tube(P.map(([v,h])=>[s,v,h]),.02,6);for(const [v,h] of [[-.7,.3],[.26,.47]])k.tube([[s,v,h],[s,v+(v<0?-.04:.1),0]],.017,5);k.tube([[s,-.32,.32],[s,-.3,.55],[s,.42,.58]],.016,5)}for(const [v,h] of P)k.tube([[-W,v,h],[W,v,h]],.018,5)})
 k.use('bamboo','#b8a074',()=>{for(let i=0;i<2;i++){const [a,b]=[P[i],P[i+1]],q=o=>[[-W,a[0],a[1]+o],[W,a[0],a[1]+o],[W,b[0],b[1]+o],[-W,b[0],b[1]+o]];k.face(q(.012));k.face(q(-.004).reverse())}})}))
// White iron ward bed, wheeled out for the day.
const bed=(k,x,y,z,a)=>k.frame(x,y,z,a,()=>k.one(()=>{k.use('iron','#d9d5c9',()=>{for(const [v,h] of [[-.98,.78],[.98,1.02]]){for(const s of [-.42,.42])k.tube([[s,v,0],[s,v,h+.012]],.018,6);k.tube([[-.42,v,h],[.42,v,h]],.018,6);k.fine(()=>{for(let i=1;i<6;i++)k.tube([[-.42+.14*i,v,.45],[-.42+.14*i,v,h-.01]],.008,4)});k.tube([[-.42,v,.45],[.42,v,.45]],.013,5)}for(const s of [-.42,.42])k.box(s-.015,-.98,.42,s+.015,.98,.47)});k.use('cloth','#e4e0d4',()=>k.box(-.4,-.95,.47,.4,.95,.6));k.use('cloth','#a9b0a4',()=>k.box(-.43,-.9,.4,.43,.35,.615));k.use('cloth','#efece3',()=>k.box(-.29,.52,.6,.29,.9,.7))}))
// Pair of swan-neck irons that lean out over the rail.
const hooks=(k,x,z)=>k.use('iron','#75726b',()=>k.fine(()=>{for(const q of [x-.12,x+.12]){k.tube([[q,-.012,z-.24],[q,-.06,z-.19],[q,-.1,z-.05],[q,-.105,z+.1],[q,-.075,z+.22],[q,-.005,z+.31],[q,.1,z+.34]],.0165,6);k.box(q-.025,-.035,z-.29,q+.025,0,z-.15,'k')}}))
// Same surface at another scale: everything drawn by fn gets its texture coordinates multiplied.
function retile(k,su,sv,fn){const L=[k.solid,k.fineB].map(b=>[b,b.n]);fn();for(const [b,n] of L)for(let i=n;i<b.n;i++){b.uv[i*2]*=su;b.uv[i*2+1]*=sv}}
// Moulding that follows a line on the wall: pts are [u,h,normal u,normal h], profile is [offset,out].
function trim(k,pts,prof){k.one(()=>{for(let i=0;i<pts.length-1;i++)for(let s=0;s<prof.length-1;s++){const q=(p,[o,y])=>[p[0]+p[2]*o,-y,p[1]+p[3]*o],a=pts[i],b=pts[i+1];k.face([q(a,prof[s]),q(b,prof[s]),q(b,prof[s+1]),q(a,prof[s+1])])}})}
// Moulding along a slope in the wall plane, cut upright at both ends. Profile is [out,up].
function rake(k,u0,h0,u1,h1,prof){
 const A=([o,v])=>[u0,-o,h0+v],B=([o,v])=>[u1,-o,h1+v];k.one(()=>{let v=0;const L=hypot(u1-u0,h1-h0);for(let i=0;i<prof.length-1;i++){const a=prof[i],b=prof[i+1],H=hypot(b[0]-a[0],b[1]-a[1]);k.face([A(a),B(a),B(b),A(b)],{uv:[[0,v],[L,v],[L,v+H],[0,v+H]]});v+=H}k.face(prof.map(A).reverse());k.face(prof.map(B))})
}
// Moulding along a path, mitred like kit.sweep, but coloured by run and by member: colour(segment,member).
function runs(k,prof,path,z,colour){k.one(()=>{const o=prof.map(([d])=>shift(path,d)),t=k.tn;for(let s=0;s<path.length-1;s++){const L=hypot(path[s+1][0]-path[s][0],path[s+1][1]-path[s][1]);let v=0;for(let i=0;i<prof.length-1;i++){const h=hypot(prof[i+1][0]-prof[i][0],prof[i+1][1]-prof[i][1]),a=o[i],b=o[i+1],z0=z+prof[i][1],z1=z+prof[i+1][1];k.mat(null,colour(s,i));k.face([[...a[s],z0],[...a[s+1],z0],[...b[s+1],z1],[...b[s],z1]],{uv:[[0,v],[L,v],[L,v+h],[0,v+h]]});v+=h}}
 const e=path.length-1;for(const [n,r] of [[0,true],[e,false]]){const q=prof.map(([,h],i)=>[...o[i][n],z+h]);k.mat(null,colour(n?e-1:0,0));k.face(r?q.reverse():q)}k.tn=t})}
// Round moulding facing out of the wall. Profile runs from the centre outwards as [radius,out].
function roundel(k,u,h,prof,n=32){k.one(()=>{for(let s=0;s<prof.length-1;s++)for(let i=0;i<n;i++){const [r0,o0]=prof[s],[r1,o1]=prof[s+1],a=2*PI*i/n,b=2*PI*(i+1)/n,q=(r,o,t)=>[u+r*cos(t),-o,h+r*sin(t)];if(r0<1e-4)k.face([q(0,o0,0),q(r1,o1,a),q(r1,o1,b)]);else k.face([q(r0,o0,a),q(r1,o1,a),q(r1,o1,b),q(r0,o0,b)])}})}

// ================================================================ plaster, balconies, windows, roofs
const COVE=[[-.22,-.42],[.05,-.42],[.06,-.385],[.12,-.36],[.2,-.3],[.26,-.24],[.29,-.235],[.29,-.2],[.35,-.15],[.385,-.12],[.385,-.085],[.36,-.08],[.36,-.06],[.42,-.055],[.42,-.008],[.41,0],[.1,.025],[0,.125]]
// Vent slots at the foot of the parapets: short, long, short in each bay. [start,width]
const VENTS=[[],[[.3,.42]],[[1.6,.41],[2.2,.4],[3.55,.6],[4.38,.89],[5.5,.6],[7.03,.41],[7.65,.87],[8.7,.4],[9.92,.74],[10.85,.89],[11.91,.74],[14.61,.4],[15.19,.76],[16.13,.42]],[[.37,.31],[.86,.76],[1.84,.34],[5.78,.41],[6.37,.76],[7.31,.41]],[]]
// Below the white lip the garden side of the ledges was dark with damp; the street end stayed bright.
const ledgeTone=(s,i)=>s===9||i>11?WHITE:i>8?'#b0a797':'#9b9283'
function envelope({Kit,engine,detail,site}){
 const k=new Kit({name:'central envelope',seed:32,detail,style:'show'}),r=()=>k.rand()*.03
 const early=z=>.02+.42*sat((z-7)/24),late=z=>.44+.38*sat((31-z)/24),glaze=z=>.56+.36*sat((31-z)/24)
 // ---- balconies
 const PB=bent(P),LP=[...PB.slice(0,-1),[18.1,F]],CP=[...PB.slice(0,-1),[17.25,F]],inP=shift(PB,-.2)
 E.forEach((e,j)=>{
  const b=early(e)
  k.mat('limewash',WHITE);k.piece({birth:b,style:'grow'},()=>runs(k,COVE,LP,e,ledgeTone))
  stretches(P).forEach(({s,a,b:to,x0,x1,bow})=>k.piece({birth:b+.03+s*.012,style:'grow'},()=>run(k,a,to,()=>{
   const V=bow?[]:VENTS[s],O=V.flatMap(([x,w])=>(j===3?[.215]:[.205,.33]).map(z=>({x,z:e+z,w,h:.066})));k.use('limewash',s===4?WHITE:GREY,()=>k.wall(x0,e+.02,x1,e+1.335,O,{depth:.1}));if(O.length)k.use('flat',DARK,()=>V.forEach(([x,w])=>k.face([[x-.02,.098,e+.17],[x+w+.02,.098,e+.17],[x+w+.02,.098,e+.43],[x-.02,.098,e+.43]])))})))
  k.piece({birth:b+.08,style:'grow'},()=>k.use('concrete',CEMENT,()=>k.sweep([[0,1.325],[.016,1.33],[.016,1.475],[.004,1.49],[-.196,1.49],[-.2,1.475],[-.2,1.33]],CP,e)))
  k.piece({birth:b+.07,style:'grow'},()=>k.sweep([[-.2,1.335],[-.2,.38]],CP,e))
  // floor, soffit and cantilevers
  const ring=[...inP.slice(0,-1),[X1,F+.2],Q[2],Q[1],Q[0]]
  k.piece({birth:b+.05},()=>{k.use('concrete',FLOOR,()=>k.prism(ring,e+.3,e+.4,{sides:false}));k.use('limewash',j?SOFFIT:WHITE,()=>k.prism(ring,e-.1,e,{sides:false,top:false,bottom:true}))})
  k.use('limewash',j?SOFFIT:WHITE,()=>{run(k,P[2],P[3],()=>BAY.forEach(x=>{const q=min(16.4,max(.2,x));k.piece({birth:late(e)+r()},()=>k.box(q-.16,.18,e-.52,q+.16,3.42,e-.09,'kt'))}));run(k,P[3],P[4],()=>[3.2,5.9,8.4].forEach(x=>k.piece({birth:late(e)+r()},()=>k.box(x-.16,.18,e-.52,x+.16,3.42,e-.09,'kt'))))})
  // posts of the long run, pier at the gable, white drain spouts through the ledge
  const zt=(E[j+1]??LEDGE)-.51
  k.use('limewash',TRIM,()=>run(k,P[2],P[3],L=>BAY.forEach((x,n)=>{const q=n===5?L-.02:n?x:.16;k.piece({birth:b+.1,style:'grow'},()=>{k.box(q-.12,.03,e+.4,q+.12,.27,zt,'bt');k.box(q-.15,0+.012,zt-.09,q+.15,.3,zt,'t')})})))
  k.piece({birth:b+.1,style:'grow'},()=>k.box(17.25,F,e+1.13,X1,G+.1,(E[j+1]??LEDGE)-.5,'bt'));k.piece({birth:b+.04},()=>k.box(X1-.02,F+.004,e+.02,X1,G+.1,e+1.14,'lkbt'))
  k.use('limewash','#efe9dc',()=>k.fine(()=>{run(k,P[2],P[3],()=>[1.9,4.2,6.5,8.6,10.7,12.8,15.1].forEach(x=>k.piece({birth:late(e)},()=>k.box(x-.06,-.5,e-.05,x+.06,-.38,e+.03,'k'))));run(k,P[3],P[4],()=>[.9,2.6,4.5,6.6].forEach(x=>k.piece({birth:late(e)},()=>k.box(x-.06,-.5,e-.05,x+.06,-.38,e+.03,'k'))))}))
 })
 k.use('flat','#4b463d',()=>k.fine(()=>E.forEach(e=>k.piece({birth:late(e)},()=>k.box(14.62,F-.004,e+.42,14.665,F,e+.76,'kblrt')))))
 // ground pier under the street corner of the balconies
 k.mat('limewash',WHITE);k.piece({birth:.05,style:'grow'},()=>k.box(16.7,F,7,X1,G+.35,E[0]-.5,'bt'))
 // ---- attic verandah: plain base on the ledge, parapet, slim posts, thin dark roof edge
 {const e=LEDGE,PA=bent(ATP),b=.4;k.mat('limewash',WHITE);k.piece({birth:b,style:'grow'},()=>runs(k,COVE,LP,e,ledgeTone))
  for(const {s,a,b:to,x0,x1} of stretches(ATP))k.piece({birth:b+.02+s*.01,style:'grow'},()=>run(k,a,to,()=>k.wall(x0,e+.02,x1,COPE-.1)))
  k.piece({birth:b+.05},()=>k.sweep([[0,-.11],[.05,-.08],[.05,-.01],[.04,0],[-.22,0],[-.22,-1.05]],PA,COPE))
  k.piece({birth:b+.06},()=>{k.wall(X0+.02,e+.02,X1,30.2,[{x:14.8,z:COPE,w:2.2,h:1.27}],{y:G,depth:.28});k.frame(X1,G+.28,0,180,()=>k.wall(0,ATTIC,X1-14.17,30.2,[{x:X1-17,z:COPE,w:2.2,h:1.27}],{reveal:false}))})
  k.piece({birth:b+.06},()=>{k.box(14.18,G+.02,COPE,14.8,G+.48,30.2,'fbt')}) // corner pier seen from the garden
  k.piece({birth:.46},()=>{const rg=[...shift(PA,-.05),[X1,G+.05],Q[2],Q[1],Q[0]];k.use('concrete',FLOOR,()=>k.prism(rg,ATTIC-.1,ATTIC,{sides:false}));k.use('limewash',CREAM,()=>{k.prism(rg,e-.1,e,{sides:false,top:false,bottom:true});k.prism(rg,29.96,30,{sides:false,top:false,bottom:true})})})
  k.use('limewash',TRIM,()=>{const post=(q)=>k.piece({birth:.47,style:'grow'},()=>{k.box(q-.06,.05,COPE,q+.06,.2,29.75,'bt');k.box(q-.11,.03,29.75,q+.11,.24,29.86,'t');k.box(q-.17,.02,29.86,q+.17,.28,29.97,'t')});run(k,ATP[2],ATP[3],L=>BAY.forEach((x,n)=>post(n===5?L-.05:n?x:.14)));run(k,ATP[3],ATP[4],()=>[3.2,4.95].forEach(post))})
  k.piece({birth:.52},()=>k.use('iron','#24221f',()=>k.sweep([[-.3,-.2],[.05,-.21],[.07,-.19],[.07,-.03],[.03,0],[-.35,.01]],PA,EAVE)))
  k.piece({birth:.54},()=>k.sweep([[0,-.26],[.31,-.21],[.36,-.17],[.38,-.16],[.38,-.02],[.36,0],[-.5,.03],[-.5,-.4]],[[14.05,G],[17.75,G]],EAVE+.06))}
 // ---- other walls
 for(const f of FACES)run(k,f.a,f.b,L=>{for(let i=0;i<f.top;i++){
  const m=max(1,f.n),z0=i?FL[i]:7,O=faceOpen(f,L,i);for(let b=0;b<m;b++)k.piece({birth:late(z0)+r()},()=>k.use('limewash',WHITE,()=>k.wall(L*b/m,z0,L*(b+1)/m,topOf(f,i),O.slice(b,b+1),{depth:.14})))
  for(const o of O)k.piece({birth:glaze(z0)+r()},()=>k.window(o.x,o.z,o.w,o.h,{y:.06,cols:2,rows:f.w?1:3,bar:.03,frame:.055,deep:.05,colour:TRIM,sill:.07,sillOut:.1,v0:FL[i],u0:o.x-1}))}})
 // ---- ward walls behind the verandahs
 wards.forEach(([a,b,D],w)=>run(k,a,b,L=>{for(let i=0;i<7;i++){
  const side=w!==1,z0=i===1&&side?MID:i?FL[i]:7,z1=i===6?30:!i&&side?MID:FL[i+1],h=i===6?2.02:2.55;if(i<2){if(w===1){for(const [p,q] of [[0,2.99],[13.99,L]])k.piece({birth:late(z0)},()=>k.wall(p,z0,q,z1))}else{const O=LOW[w][i]||[];k.piece({birth:late(z0)},()=>k.wall(0,z0,L,z1,O,{depth:.16}));for(const o of O)k.piece({birth:glaze(z0)},()=>{if(o.door){k.use('paint','#4f5d55',()=>{k.box(o.x,.1,o.z,o.x+o.w,.16,o.z+o.h,'kb');k.fine(()=>{for(const [q,s] of [[.2,.75],[1.1,.85]])k.box(o.x+.13,.08,o.z+q,o.x+o.w-.13,.1,o.z+q+s,'k')})})}else{casement(k,o.x,o.z,o.w,o.h,{leaves:2,cols:o.w>1.5?2:1,rows:4,v0:FL[i],open:o.open});sill(k,o.x,o.z,o.w)}})}continue}
  D.forEach(([x,d],n)=>{const p=n?(x+D[n-1][0])/2:0,q=n<D.length-1?(x+D[n+1][0])/2:L;k.piece({birth:late(z0)+r()},()=>k.use('limewash','#c4baa4',()=>{k.wall(p,z0-.36,q,z1-.28,[{x:x-d/2,z:z0,w:d,h}],{depth:.2})}));k.piece({birth:glaze(z0)+r()},()=>{wardDoor(k,x-d/2,z0,d,h,FL[i]);k.use('concrete',FLOOR,()=>k.box(x-d/2-.1,-.3,z0-.36,x+d/2+.1,.1,z0-.17,'kb'))})})}}))
 // ---- slim tower at the garden end, with half-landing windows
 STAIR.forEach((a,s)=>run(k,a,STAIR[(s+1)%4],L=>{for(let i=0;i<9;i++){const z0=LAND[i],O=s?[]:landing(i);k.piece({birth:late(z0)},()=>k.wall(0,z0,L,LAND[i+1],O,{depth:.14}));for(const o of O)k.piece({birth:glaze(z0)},()=>{casement(k,o.x,o.z,o.w,o.h,{leaves:2,rows:3,top:.42,topRows:1,v0:z0});sill(k,o.x,o.z,o.w)})}}))
 k.piece({birth:.5},()=>{k.prism(STAIR,34.8,34.9);k.sweep([[0,-.16],[.08,-.12],[.08,0],[-.15,0],[-.15,-.1]],STAIR,34.98,{closed:true});
  // ventilating cowl: a square shaft under a wide, shallow cap
  k.frame(6.05,-7,0,-32.2,()=>{k.wall(-.5,34.9,.5,36.35,[{x:-.3,z:35.75,w:.6,h:.42}],{y:-.5,depth:.1});k.box(-.5,-.4,34.9,.5,.5,36.35,'fbt');k.box(-.5,-.5,34.9,-.49,-.4,36.35,'fkbtr');k.box(.49,-.5,34.9,.5,-.4,36.35,'fkbtl');k.use('flat',DARK,()=>k.face([[-.32,-.402,35.7],[.32,-.402,35.7],[.32,-.402,36.2],[-.32,-.402,36.2]]))
   const c=1.12,q=[[-c,-c],[c,-c],[c,c],[-c,c]];k.box(-c,-c,36.35,c,c,36.5,'t');q.forEach((a,i)=>{const b=q[(i+1)%4];k.face([[...a,36.5],[...b,36.5],[0,0,36.82]])})})})
 // ---- roofs: decks with an upstand, the stair head, tank and flues
 const deck=shift(BODY.filter((_,i)=>i<9),0),rear=REAR
 k.mat('concrete','#8b857a')
 k.piece({birth:.5},()=>k.prism([...deck,[17.3,.4],[3.2,2.4],[3.2,-5],[4.85,-4.98],Q[0],Q[1],Q[2]],30.1,30.24,{sides:false}))
 k.piece({birth:.5},()=>k.prism([...shift(bent(P),-.04).slice(0,-2),[14.2,G+.3],[X1,G+.3],Q[2],Q[1],Q[0]],30.05,30.14,{sides:false}))
 k.piece({birth:.52},()=>k.prism(rear,REARTOP-.2,REARTOP-.02,{sides:false}))
 k.use('limewash',WHITE,()=>{
  k.piece({birth:.54},()=>{k.sweep([[0,-.02],[.05,.02],[.05,.1],[-.2,.12],[-.2,-.55]],[[X2,G+.05],[X2,-14.5],[21.5,-16.3],[21,-15.5],[24.3,-13.6],[23,-11.2],[19.9,-13],[17.7,-8.6],[17.3,.4]],TOP);k.sweep([[0,-.02],[.05,.02],[.05,.1],[-.2,.12],[-.2,-.55]],[[3.2,2.4],[3.2,-5],[4.85,-4.98]],TOP)})
  k.piece({birth:.56},()=>{k.sweep([[0,-.03],[.4,-.01],[.42,.01],[.42,.13],[.4,.15],[.04,.17],[.04,.5]],rear,REARTOP,{closed:true});k.sweep([[-.14,.5],[-.14,-.1]],rear,REARTOP,{closed:true});k.use('iron','#3b3831',()=>k.sweep([[.03,.48],[.1,.5],[.1,.6],[-.18,.62],[-.18,.48]],rear,REARTOP,{closed:true}))})
  run(k,REAR[8],REAR[0],L=>{const O=[4.6,6.1,6.75].map((x,i)=>({x,z:i?33.35:33.75,w:.34,h:.34}));k.piece({birth:.55},()=>{k.wall(0,30.1,L,REARTOP,O,{depth:.12});for(const o of O)k.louvre(o.x,o.z,o.w,o.h,{y:.05,pitch:.07,stile:.04})});k.piece({birth:.62},()=>k.use('iron','#a9a396',()=>k.tube([[5.25,-.07,30.3],[5.25,-.07,33.6],[5.25,.05,33.75]],.045,7)))})
  // stair head and the taller lift room over the core
  k.piece({birth:.57},()=>{const [x0,x1,x2,y0,y1]=HEAD,ring=(a,b,z0,z1,skip)=>[[a,y0,b,y0],[b,y0,b,y1],[b,y1,a,y1],[a,y1,a,y0]].forEach(([p,q,r,t],n)=>{if(n!==skip)run(k,[p,q],[r,t],L=>k.wall(0,z0,L,z1))})
   ring(x0,x1,30.2,35.3,1);ring(x1,x2,30.2,36.7,3);run(k,[x1,y1],[x1,y0],L=>k.wall(0,35.2,L,36.7))
   k.prism([[x0,y0],[x1,y0],[x1,y1],[x0,y1]],35.1,35.22,{sides:false});k.prism([[x1,y0],[x2,y0],[x2,y1],[x1,y1]],36.5,36.62,{sides:false})
   k.sweep([[0,-.12],[.09,-.09],[.09,0],[-.12,.02],[-.12,-.2]],[[x1,y1],[x0,y1],[x0,y0],[x1,y0]],35.36);k.sweep([[0,-.12],[.09,-.09],[.09,0],[-.12,.02],[-.12,-.2]],[[x1,y0],[x2,y0],[x2,y1],[x1,y1]],36.76,{closed:true})})
  run(k,[HEAD[0],HEAD[4]],[HEAD[0],HEAD[3]],()=>k.piece({birth:.6},()=>{k.use('paint','#6b5a45',()=>{k.box(2.5,-.03,30.26,3.4,0,32.3,'k');k.box(2.42,-.05,30.26,2.5,0,32.38,'k');k.box(3.4,-.05,30.26,3.48,0,32.38,'k');k.box(2.5,-.05,32.3,3.4,0,32.38,'k')});k.window(.7,31.6,.9,1.1,{y:-.05,cols:2,rows:2,colour:TRIM,v0:30.3})}))
  // two flues of the kitchen and boiler
  for(const [x,y] of [[16.2,-6.4],[16.2,-5.2]])k.piece({birth:.6},()=>{k.box(x-.35,y-.35,30.2,x+.35,y+.35,32.6);k.box(x-.42,y-.42,32.6,x+.42,y+.42,32.75,'');k.use('rooftile','#a5654a',()=>k.cylinder(x,y,32.75,33.35,.17,.14,10))})
 })
 // galleries along the back wing, above the cut bank
 {const g=shift([[14.9,20.6],[3.2,2.4]],1.45);k.mat('limewash',WHITE);[[17.11,2],[20.53,3],[23.95,4],[27.95,5]].forEach(([z],j)=>{const zt=[20.53,23.95,27.95,31.15][j]
  k.piece({birth:early(z),style:'grow'},()=>k.sweep([[-.15,-.4],[0,-.4],[.12,-.3],[.12,-.2],[0,-.16],[0,.95],[.03,.96],[.03,1.03],[-.15,1.04],[-.15,0]],g,z));k.piece({birth:early(z)},()=>{const q=[g[0],g[1],[3.2,2.4],[14.9,20.6]];k.use('concrete',FLOOR,()=>k.prism(q,z-.1,z,{sides:false}));k.use('limewash',CREAM,()=>k.prism(q,z-.22,z-.1,{sides:false,top:false,bottom:true}))})
  run(k,g[0],g[1],L=>{for(let n=0;n<=6;n++)k.piece({birth:early(z)+.05,style:'grow'},()=>k.box(max(0,L*n/6-.12),.0+.02,z+1,min(L,L*n/6+.12),.17,zt-(j<3?.38:0),'bt'))})
  for(const [a,b] of [[g[0],[14.9,20.6]],[[3.2,2.4],g[1]]])k.piece({birth:early(z)},()=>run(k,a,b,L=>{k.wall(0,z-.4,L,z+1.03);k.frame(L,.12,0,180,()=>k.wall(0,z,L,z+1.03));k.box(0,.0,z+1.03,L,.12,z+1.04)}))})
  k.piece({birth:.5},()=>{const q=[...shift(g,.12),[3.2,2.4],[14.9,20.6]];k.prism(q,31.12,31.32,{bottom:true})})}
 dusk(k,site)
 return k.build(engine)
}

// ================================================================ fittings of 1932-78 that the later glazing swept away
// Verandah lamps: [side, distance along it, floor].
const LAMPS=[[2,5,0],[2,11.5,0],[3,4.6,1],[2,8.2,2],[3,6.5,3],[2,14.8,3],[2,5,1],[2,11.5,1],[2,3.6,3],[3,4.6,2],[2,13.4,2],[2,8.2,3]]
// order(j,s,t): when a bay is glazed, 0 first; the same number sends its rails and blinds away in time.
const order=(j,s,x)=>sat(((4-j)*.16+(s===4?0:s===3?.06+x*.006:s===2?.12+(16.6-x)*.012:.33)))
function fittings({Kit,engine,detail,site}){
 const k=new Kit({name:'central fittings',seed:33,detail,style:'show'}),gone=o=>.42+.55*(1-o),r=()=>k.rand()*.02
 const tops=[...E.map(e=>e+1.49),COPE]
 tops.forEach((z,j)=>{
  const attic=j===4,p=shift(attic?[...bent(ATP).slice(0,-1),[14.17,G+.1]]:[...bent(P).slice(0,-1),[17.3,F]],-.1)
  // two pipe rails on short posts
  const pipes=(b,pts,posts)=>k.piece({birth:b},()=>k.use('steel','#7b7c78',()=>{for(const h of [.145,.3])k.tube(pts.map(q=>[...q,z+h]),.02,6);k.fine(()=>{for(const [x,y] of posts)k.cylinder(x,y,z-.02,z+.3,.016,.016,5,{caps:false})})}))
  ;[[0,1,0],[1,7,1],[7,8,2],[8,9,3],[9,10,4]].slice(0,attic?4:5).forEach(([a,b,s])=>{if(b-a>1)return pipes(gone(order(j,s,1))-.02,p.slice(a,b+1),[p[a],p[a+1],p[a+3],p[a+5]])
   const A=p[a],B=p[b],L=hypot(B[0]-A[0],B[1]-A[1]),at=x=>[A[0]+(B[0]-A[0])*x/L,A[1]+(B[1]-A[1])*x/L],n=max(1,round(L/3.4));for(let q=0;q<n;q++){const x0=L*q/n,x1=L*(q+1)/n,m=max(2,round((x1-x0)/1.1));pipes(gone(order(j,s,(x0+x1)/2+(s===2?ROUND:0)))-.02,[at(x0),at(x1)],Array.from({length:m+(q===n-1?1:0)},(_,i)=>at(x0+(x1-x0)*i/m)))}})
  const hk=(s,list)=>run(k,...(attic&&s===3?[P[3],[14.17,G]]:[P[s],P[s+1]]),()=>list.forEach(x=>k.piece({birth:gone(order(j,s,x))},()=>hooks(k,x,z))))
  hk(2,[1.65,3.4,5.2,7.2,8.1,8.9,11.25,13.4,15.5]);hk(3,[1.15,2.85,3.92,6.62,8.35].slice(0,attic?4:5));if(!attic)hk(4,[1.55]);else k.piece({birth:gone(0)},()=>k.frame(0,G,0,0,()=>hooks(k,15.65,z)))
 })
 // rails inside the attic opening to the street
 k.piece({birth:.9},()=>k.use('steel','#7b7c78',()=>{for(const h of [.18,.36])k.tube([[14.8,G+.2,COPE+h],[17,G+.2,COPE+h]],.018,6);for(const x of [15.4,16.2])k.cylinder(x,G+.2,COPE,COPE+.36,.014,.014,5,{caps:false})}))
 // boarded screens between the wards' stretches of verandah, each with a round light
 const screen=(s,x,j)=>run(k,P[s],P[s+1],()=>k.piece({birth:gone(order(j,s,x))-.01},()=>k.use('paint','#c2baa8',()=>{const z=j<4?E[j]+.4:ATTIC;k.box(x-.022,.32,z+.12,x+.022,3.3,z+2.15,'');k.fine(()=>{for(let y=.75;y<3.2;y+=.42)for(const e of [-1,1])k.box(x+e*.022,y-.02,z+.12,x+e*.034,y+.02,z+2.15,e<0?'rb':'lb')})
  for(const d of [-90,90])k.frame(x+(d<0?-.034:.034),1.75,0,d,()=>{k.use('flat','#3c4644',()=>roundel(k,0,z+1.62,[[0,.004],[.19,.004]],14));roundel(k,0,z+1.62,[[.17,.004],[.17,.022],[.215,.022],[.215,0]],14)})})))
 E.forEach((e,j)=>{screen(3,3.2,j);screen(2,9.7,j);if(j!==3)screen(2,6.72,j);screen(2,13.2-.02,j===0?0:j);if(j<3)screen(2,3.2,j)});screen(2,9.7,4);screen(3,3.2,4)
 // the one glazed-in bay, second run of the top balcony
 run(k,P[2],P[3],()=>k.piece({birth:gone(order(3,2,11))},()=>k.use('paint',TRIM,()=>{const z0=E[3]+1.49,z1=LEDGE-.5,a=9.5,b=13.06,n=7;k.box(a,.02,z0,b,.1,z0+.07);k.box(a,.02,z1-.12,b,.1,z1);k.box(a,.02,z0+.33,b,.1,z0+.42);for(let i=0;i<=n;i++){const x=a+(b-a-.08)*i/n;k.box(x,.02,z0+.07,x+(i%n?.055:.08),.1,z1-.12,'bt')}k.glass(a+.05,z0+.05,b-.05,z1-.1,{y:.075,type:'old',v0:E[3]+.4});for(let i=0;i<n;i++)k.box(a+.08+(b-a-.08)*i/n+.09,.03,z0+.46,a+.08+(b-a-.08)*i/n+.115,.08,z1-.14,'bt')})))
 // roller blinds as they hang in 1956
 const bl=(s,j,x0,x1,z1,z0,o)=>run(k,...(j===4&&s===3?[P[3],[14.17,G]]:[P[s],P[s+1]]),()=>k.piece({birth:gone(order(j,s,(x0+x1)/2))+.01},()=>blind(k,x0,x1,z1,z0,o)))
 bl(2,2,14.4,16.35,E[3]-.53,E[2]+1.42,{y:.0,flare:.38,seed:1});bl(2,3,13.4,16.4,LEDGE-.53,LEDGE-.72,{seed:2});bl(3,3,.2,3,LEDGE-.53,LEDGE-.7,{seed:3});bl(3,2,3.5,8,E[3]-.53,E[3]-.7,{seed:4})
 bl(2,1,6.9,9.5,E[2]-.53,E[2]-.95,{seed:5});bl(2,1,1.5,3,E[2]-.53,E[1]+1.66,{seed:6});bl(2,0,10,13,E[1]-.53,E[1]-1.1,{seed:7});bl(3,1,.2,3,E[2]-.53,E[2]-1.2,{seed:8});bl(2,2,3.4,6.5,E[3]-.53,E[3]-.75,{seed:9})
 bl(2,4,13.4,16.4,29.95,29.62,{seed:10});bl(2,4,9.9,13,29.95,29.5,{seed:11});bl(2,4,6.9,9.5,29.95,29.62,{seed:12});bl(3,4,3.35,4.8,29.95,COPE+.42,{y:.02,seed:13});bl(3,4,5.1,7.6,29.95,COPE+.62,{y:.02,seed:14});bl(2,4,1.5,3,29.95,29.2,{seed:15})
 k.piece({birth:.95},()=>k.frame(0,G,0,0,()=>blind(k,14.82,16.98,29.78,COPE+.36,{y:.26,seed:16})));k.piece({birth:.95},()=>k.frame(0,F,0,0,()=>{blind(k,14.4,17.2,LEDGE-.53,LEDGE-.74,{y:.16,seed:17});blind(k,14.4,17.2,E[3]-.53,E[3]-.72,{y:.16,seed:18})}))
 // lamps under the soffits; cane chairs, a table and beds on the ward side
 for(const [s,x,j] of LAMPS)run(k,P[s],P[s+1],()=>k.piece({birth:gone(order(j,s,x))-.03},()=>{const z=(E[j+1]??LEDGE)-.1;k.use('iron','#8d877b',()=>k.lathe([[.125,-.06],[.13,-.03],[.09,0]],x,1.7,z,12));k.use('lamp','#ffe2b4',()=>k.lathe([[0,-.15],[.05,-.142],[.09,-.115],[.112,-.075],[.115,-.05]],x,1.7,z,12))}))
 for(const [kind,s,x,y,j,a] of [['l',3,6.6,1.5,3,24],['l',3,5.4,1.5,3,16],['l',2,15.3,2.1,3,8],['b',2,11.4,2.55,3,90],['l',2,8.4,1.5,2,12],['b',2,4.9,2.55,2,90],['l',3,6.9,1.7,2,20],['l',2,5,1.4,1,10]])run(k,P[s],P[s+1],()=>k.piece({birth:gone(order(j,s,x))-.035},()=>(kind==='l'?lounger:bed)(k,x,y,E[j]+.4,a)))
 run(k,P[3],P[4],()=>k.piece({birth:gone(order(3,3,6))-.035},()=>k.use('varnish','#5f4128',()=>{const z=E[3]+.4;k.lathe([[.16,0],[.03,.05],[.025,.56],[.24,.6],[.26,.62],[.26,.64],[0,.64]],6,1.55,z,14)})))
 // ---- gable end of 1932: plaster from the top down, then its casements
 run(k,[X1,G],[X2,G],L=>{
  for(let i=0;i<7;i++)[0,1.6,3.3,4.9,L].reduce((a,b)=>{k.piece({birth:.02+.012*(6-i)+k.rand()*.006},()=>k.use('limewash',WHITE,()=>k.wall(a,GZ[i],b,GZ[i+1],GABLE.filter(o=>o.i===i&&o.x>=a&&o.x<b),{depth:.16})));return b})
  for(const o of GABLE)k.piece({birth:.11+.008*(6-o.i)},()=>casement(k,o.x,o.z,o.w,o.h,o.c==='C'?{leaves:2,cols:2,rows:o.i===6?3:5,v0:FL[o.i],frame:.06}:o.c==='D'?{leaves:2,rows:4,v0:FL[o.i]}:{leaves:2,rows:4,top:o.i===6?.36:.62,v0:FL[o.i],topRows:o.i===6?1:2}))
 })
 // low plinth at the foot of the gable
 run(k,[X1,G],[X2,G],L=>k.piece({birth:.54},()=>k.use('limewash','#d3cbba',()=>{k.box(0,-.035,7,L,0,8.8,'kblrt');k.face([[0,-.035,8.8],[L,-.035,8.8],[L,0,8.84],[0,0,8.84]])})))
 // ---- mouldings of the roof storey: they run round the attic verandah and on across the gable
 k.mat('limewash',WHITE)
 const bead=(z,o,h)=>[[0,z-.02],[o,z+.02],[o,z+h-.02],[o*.6,z+h],[0,z+h+.02]],strips=[[27.64,.13,.12],[27.93,.11,.12],[28.27,.035,.07]]
 for(const [z,o,h] of strips)for(const [a,b] of [[0,7],[7,8],[8,9]])if(z!==27.93)k.piece({birth:.5+a*.004},()=>k.sweep(bead(z,o,h),bent(ATP).slice(a,b+1)))
 // on the garden side a row of square vents, each with a slit beside it, takes the place of the middle string
 for(const [s,n,x0] of [[2,18,1.75],[3,10,.05]])run(k,s===3?P[3]:P[2],s===3?[14.17,G]:P[3],()=>{for(let i=0;i<n;i++)k.piece({birth:.52+i*.002},()=>{const x=x0+i*.81;k.use('flat','#191713',()=>k.face([[x,-.007,27.86],[x+.35,-.007,27.86],[x+.35,-.007,28.02],[x,-.007,28.02]]));k.use('flat','#4a463e',()=>k.face([[x+.37,-.007,27.89],[x+.66,-.007,27.89],[x+.66,-.007,27.98],[x+.37,-.007,27.98]]))
  k.use('limewash','#d5cebe',()=>k.fine(()=>{k.box(x-.03,-.03,28.02,x+.38,0,28.045,'k');k.box(x-.03,-.03,27.835,x+.38,0,27.86,'k');k.box(x-.03,-.03,27.86,x,0,28.02,'kbt');k.box(x+.35,-.024,27.98,x+.68,0,28,'k');k.box(x+.35,-.024,27.87,x+.68,0,27.89,'k')}))})})
 run(k,[X1,G],[X2,G],L=>{
  for(const [z,o,h] of strips)k.piece({birth:.52},()=>{for(const [a,b] of z>28?[[-3.48,.42],[1.05,L]]:[[-3.48,L]]){k.box(a,-o,z,b,0,z+h*.6,'k');k.face([[a,-o,z+h*.6],[b,-o,z+h*.6],[b,0,z+h],[a,0,z+h]])}})
  k.piece({birth:.52},()=>{for(const [a,b] of [[-3.48,.42],[1.05,L]])k.box(a,-.09,COPE-.04,b,0,COPE+.05,'k')})
  for(const o of GABLE)k.piece({birth:.54+r()},()=>{hood(k,o.x,o.z+o.h,o.w,o.i===6?.06:.15);sill(k,o.x,o.z,o.w);if(o.c<'C')guard(k,o.x,o.z+.02,o.w)})
  // leaves standing open in the photographs
  const op=(i,c,list)=>{const o=GABLE.find(o=>o.i===i&&o.c===c);k.piece({birth:.58+r()},()=>{for(const [x,z,w,h,sd,dg,cl,rw] of list(o))leaf(k,x,.02,z,w,h,sd,dg,cl,rw)})}
  const two=(d0,d1,top=.62)=>o=>[[o.x+.03,o.z+.03,o.w/2-.02,o.h-top-.05,-1,d0,1,4],[o.x+o.w-.03,o.z+.03,o.w/2-.02,o.h-top-.05,1,d1,1,4]]
  op(4,'A',two(80,96));op(4,'B',two(84,98));op(3,'A',two(100,92));op(3,'B',two(88,104));op(6,'A',two(70,95,.36));op(6,'B',two(60,100,.36))
  op(4,'C',o=>[[o.x+.04,o.z+.04,o.w/2-.04,o.h-.08,-1,105,2,5]]);op(6,'C',o=>[[o.x+.04,o.z+.04,o.w/2-.04,o.h-.08,-1,75,2,3],[o.x+o.w-.04,o.z+.04,o.w/2-.04,o.h-.08,1,60,2,3]])
  const low=(i,n)=>GABLE.filter(o=>o.i===i)[n],gap=(o,a,b)=>k.piece({birth:.57},()=>k.glass(a,o.z+.05,b,o.z+o.h-.05,{y:.044,type:'ward',v0:FL[o.i],u0:o.x-.6}))
  const D=(i,n,deg)=>{const o=low(i,n);k.piece({birth:.58+r()},()=>leaf(k,o.x+o.w-.03,.02,o.z+.03,o.w-.03,o.h-.05,1,deg,2,4));gap(o,o.x+.05,o.x+o.w-.05);return o}
  D(1,0,158);D(0,0,162)
  {const o=low(1,1),m=o.x+o.w/2;k.piece({birth:.58+r()},()=>{leaf(k,o.x+.03,.02,o.z+.03,.48,o.h-.05,-1,96,2,4);leaf(k,o.x+o.w-.03,.02,o.z+.03,.48,o.h-.05,1,112,2,4)});gap(o,o.x+.05,m-.03);gap(o,m+.03,o.x+o.w-.05)}
  // wrought-iron grilles before two of the ground-floor windows, their leaves folded back outside
  for(const n of [2,3]){const o=D(0,n,164);k.piece({birth:.59},()=>k.use('iron','#d8d3c6',()=>k.fine(()=>{const a=o.x+.06,b=o.x+o.w-.06,z0=o.z+.05,z1=o.z+o.h-.05,m=(z0+z1)/2;for(const z of [z0+.17,m-.03,m+.03,z1-.17])k.box(a,.012,z-.007,b,.028,z+.007,'');for(let i=0;i<5;i++){const x=a+(b-a)*(i+.5)/5;k.box(x-.006,.014,z0,x+.006,.026,z1,'bt')}for(let i=0;i<3;i++)for(const z of [z0+.085,z1-.085])k.tube(Array.from({length:9},(_,q)=>[a+(b-a)*(i+.5)/3+.06*cos(q*PI/4),.02,z+.06*sin(q*PI/4)]),.006,4)})))}
  // a dark room shows where a window stands open
  for(const [i,c,h] of [[4,'A',1.7],[4,'B',1.7],[3,'A',1.7],[3,'B',1.7]]){const o=GABLE.find(o=>o.i===i&&o.c===c);k.piece({birth:.57},()=>k.glass(o.x+.05,o.z+.05,o.x+o.w-.05,o.z+h,{y:.044,type:'ward',v0:FL[i],u0:o.x-.6}))}
  // ---- raised gable with its deep coping, and the low pitched roof behind
  const V=[[.1,30.82],[2.33,31.73],[4.85,30.94],[5.35,30.73],[L,30.71]],prof=[[0,-.27],[.33,-.25],[.36,-.2],[.38,-.19],[.38,-.03],[.35,0],[-.32,.03],[-.32,-.5]]
  k.piece({birth:.15},()=>{for(let i=0;i<V.length-1;i++)k.face([[V[i][0],0,TOP],[V[i+1][0],0,TOP],[V[i+1][0],0,V[i+1][1]-.2],[V[i][0],0,V[i][1]-.2]])})
  k.piece({birth:.17},()=>{for(let i=0;i<V.length-1;i++)rake(k,...V[i],...V[i+1],prof);k.face([[-.95,-.38,30.33],[.1,-.38,30.33],[.1,-.38,30.8],[-.95,-.38,30.37]]);k.face([[-.95,-.38,30.37],[.1,-.38,30.8],[.1,.3,30.8],[-.95,.3,30.37]]);k.face([[.1,.3,30.33],[-.95,.3,30.33],[-.95,.3,30.37],[.1,.3,30.8]])})
  k.use('concrete','#a59d8e',()=>k.piece({birth:.06},()=>{const y0=.3,y1=11.2,a=.1,b=4.85,c=2.33;k.face([[a,y1,30.62],[a,y0,30.62],[c,y0,31.52],[c,y1-2.2,31.52]]);k.face([[b,y0,30.62],[b,y1,30.62],[c,y1-2.2,31.52],[c,y0,31.52]]);k.face([[b,y1,30.62],[a,y1,30.62],[c,y1-2.2,31.52]]);k.box(a-.04,y0,30.2,a,y1,30.63,'rb');k.box(b,y0,30.2,b+.04,y1,30.63,'lb');k.box(a,y1,30.2,b,y1+.04,30.63,'fb')}))
  // hopper head and cast-iron pipe in the corner
  k.piece({birth:.55},()=>k.use('iron','#b9b3a5',()=>{const q=L-.17;k.lathe([[.06,-.35],[.07,-.3],[.14,-.05],[.155,0],[.155,.05]],q,-.2,30.38,10);k.tube([[q,-.2,30.06],[q,-.14,29.8],[q,-.14,7.2]],.05,8);k.fine(()=>{for(let z=8.6;z<30;z+=1.62){k.box(q-.09,-.2,z,q+.09,0,z+.07,'k');k.cylinder(q,-.14,z-.02,z+.1,.066,.066,8)}})}))
  // pair of little pedestals on the ledge
  for(const [a,b] of [[-3.32,-3.05],[-.32,.12]])k.piece({birth:.56},()=>{k.box(a,-.42,LEDGE,b,-.12,LEDGE+.45);k.box(a-.05,-.47,LEDGE+.45,b+.05,-.07,LEDGE+.55,'')})
 })
 // tall steel flue of the boilers behind, stayed with wires
 k.piece({birth:.11},()=>{const x=9.4,y=4.5;k.use('iron','#2c2926',()=>{k.tube([[x,y,REARTOP-.1],[x,y,40.8]],.26,14);for(const z of [36.6,38.6,40.7])k.lathe([[.26,-.04],[.3,-.03],[.3,.03],[.26,.04]],x,y,z,14);k.lathe([[.55,0],[.55,.05],[.28,.3]],x,y,REARTOP-.03,14)});k.use('steel','#4a4844',()=>k.fine(()=>{for(const [a,b] of [[-3.1,-1.2],[2.8,-1.6],[.6,3.4]])k.tube([[x+a,y+b,REARTOP+.05],[x,y,38.6]],.008,3)}))})
 // iron water tank on brick piers, and the laundry's drying lines
 k.piece({birth:.13},()=>{const x=20.6,y=-20.2;k.use('ashlar','#80685a',()=>{for(const a of [-1.05,1.05])for(const b of [-.75,.75])k.box(x+a-.2,y+b-.2,30.24,x+a+.2,y+b+.2,30.85,'b')});k.use('iron','#6f6a60',()=>{k.box(x-1.35,y-1,30.85,x+1.35,y+1,32.35,'');k.box(x-1.4,y-1.05,32.3,x+1.4,y+1.05,32.36,'');k.fine(()=>{for(const a of [-1.35,-.45,.45,1.35])for(const [p,q] of [[y-1.03,y-1],[y+1,y+1.03]])k.box(x+a-.03,p,30.87,x+a+.03,q,32.3,'bt')});k.tube([[x+1.2,y+.6,30.85],[x+1.2,y+.6,30.4],[x+1.2,y+4.4,30.4]],.04,6)})})
 k.piece({birth:.14},()=>{const X=[10.6,16.4],Y=[-9.6,-7.9,-6.2];k.use('paint','#8d8675',()=>{for(const x of X){for(const y of [Y[0]-.2,Y[2]+.2])k.box(x-.05,y-.05,30.24,x+.05,y+.05,32.15,'b');k.box(x-.045,Y[0]-.35,32.05,x+.045,Y[2]+.35,32.15,'')}});k.use('steel','#9a978e',()=>k.fine(()=>{for(const y of Y)k.tube([[X[0],y,32.13],[13.5,y,32.03],[X[1],y,32.13]],.006,3)}))
  k.use('cloth','#e9e6dc',()=>{for(const [y,a,b,h] of [[Y[0],10.9,12.5,1.35],[Y[0],12.6,14.2,1.35],[Y[0],14.6,15.4,.8],[Y[1],11.4,13,1.35],[Y[1],13.6,15.2,1.35],[Y[2],10.9,11.6,.75],[Y[2],11.7,12.4,.75],[Y[2],13,14.6,1.35]]){const n=5,q=(i,o)=>{const t=i/n,x=a+(b-a)*t;return [x,y+o,32.05-.03*sin(PI*t)]},w=(i,o)=>{const [x,v,z]=q(i,o);return [x,v+.05*sin(i*2.1+a),z-h]};for(let i=0;i<n;i++){k.face([w(i,-.006),w(i+1,-.006),q(i+1,-.006),q(i,-.006)]);k.face([w(i+1,.006),w(i,.006),q(i,.006),q(i+1,.006)])}}})})
 // low ventilated chamber on the roof with its pot
 run(k,Q[1],Q[2],()=>{k.piece({birth:.1},()=>k.use('limewash','#cfc6b3',()=>{k.wall(11.9,30.2,14.8,32.1,[0,1,2,3,4,5].map(i=>({x:12.3+i*.4,z:31.6,w:.16,h:.14})),{y:.1,depth:.12});k.box(11.9,.1,30.2,14.8,2.6,32.1,'f');k.box(11.8,0,32.1,14.9,2.7,32.22,'');k.use('flat',DARK,()=>k.face([[12.2,.2,31.55],[14.5,.2,31.55],[14.5,.2,31.8],[12.2,.2,31.8]]))}))
  k.piece({birth:.12},()=>k.use('limewash','#b8ae9b',()=>k.lathe([[.2,0],[.2,.12],[.13,.2],[.13,.42],[.24,.62],[.24,.7],[0,.7]],14.3,.8,32.22,12)))})
 dusk(k,site)
 return k.build(engine)
}

// ================================================================ what the years did to the garden side, as the photograph of 1956 shows it
function aged({Kit,engine,detail}){
 const k=new Kit({name:'central weathering',seed:39,detail,style:'grow'}),odd=i=>{const v=sin(i*127.1+11.7)*43758.5453;return v-Math.floor(v)}
 const drift=x=>{const i=Math.floor(x),t=x-i,u=t*t*(3-2*t);return mix(odd(i),odd(i+1),u)} // slow and even, 0 to 1
 // A thin second skin on parapet and ledge: rain has drawn dark runs down from every moulding, and the lip is black with mould.
 const coat=(a,b,x0,x1,n,thick)=>run(k,a,b,()=>{
  const rows=[[-.012,27.6,.45],[-.012,27.47,.62],[-.012,27.2,.86],[-.012,26.95,.72],[-.012,26.78,.42],[-.112,26.652,.26],[-.424,26.625,.2],[-.432,26.565,.26],[-.372,26.55,.3]]
  const f=(x,j)=>{const w=drift(x*6.3+j*.17)*(.45+.55*odd(Math.floor(x*9))),p=rows[j][2];return mix(1,min(1,p*(.18+1.5*w)),min(1,.62+.38*drift(x*1.3+7))*thick*sat((x1-x)/1.6))},X=i=>x0+(x1-x0)*i/n
  for(let i=0;i<n;i+=8)k.piece({birth:.1+.4*i/n,style:'show'},()=>{for(let c=i;c<min(n,i+8);c++)for(let j=0;j<rows.length-1;j++){const [y0,z0]=rows[j],[y1,z1]=rows[j+1],b=k.solid,v=b.n;k.use('limewash',WHITE,()=>k.face([[min(X(c),16.59),y1,z1],[min(X(c+1),16.6),y1,z1],[min(X(c+1),16.6),y0,z0],[min(X(c),16.59),y0,z0]]))
   for(let q=v;q<b.n;q++){const m=q-v,g=Math.sqrt(f(X(c+(m===1||m===2?1:0)),j+(m<2?1:0)));for(let e=0;e<3;e++)b.tint[q*4+e]*=g}}})
 })
 coat(P[2],P[3],ROUND+.05,18.2,132,1);coat(P[3],P[4],.02,7.4,56,.62)
 // the shaded inside of the creeper that hangs over the second balcony, and its white flowers; the leaves are planted in front
 const m=52,x0=1.35,x1=16.55,low=x=>.7-.3*drift(x*.9+3)-.16*drift(x*3.1),B=(i,j)=>{const x=x0+(x1-x0)*i/m,z0=1.46-low(x),z1=1.52;return [x,-.03-.1*sin(PI*min(1,(j+.35)/3.4))*(1+.35*sin(i*2.3+j)),E[2]+z0+(z1-z0)*j/3]}
 run(k,P[2],P[3],()=>{k.use('flat','#1a2212',()=>{for(let i=0;i<m;i++)k.piece({birth:.2+.6*abs(i/m-.5)},()=>{for(let j=0;j<3;j++)k.face([B(i,j),B(i+1,j),B(i+1,j+1),B(i,j+1)]);k.face([B(i,3),B(i+1,3),[x0+(x1-x0)*(i+1)/m,.1,E[2]+1.505],[x0+(x1-x0)*i/m,.1,E[2]+1.505]])})})
  k.use('flat','#e9e4d6',()=>k.piece({birth:.9},()=>k.fine(()=>{for(let i=0;i<90;i++){const x=mix(x0,x1,sat((drift(i*.37)+odd(i))/2)),z=E[2]+1.42-low(x)*odd(i+40),y=-.27-.06*odd(i+9),q=.028+.02*odd(i+5);k.face([[x-q,y,z],[x,y-.01,z-q],[x+q,y,z],[x,y-.01,z+q]])}})))})
 return k.build(engine,{probe:false})
}

// ================================================================ the entrance of 1932
function crest(signs){
 for(const c of 'YEUNGWO')signs.used?.roman?.add(c)
 return signs.draw('central crest 1932',560,560,(g,w)=>{
  const c=w/2,R=w/2-3,ln=(col,t,fn)=>{g.strokeStyle=col;g.lineWidth=t;g.beginPath();fn();g.stroke()}
  g.fillStyle='#8a8c85';g.beginPath();g.arc(c,c,R,0,7);g.fill();g.fillStyle='#2c2d2b';g.beginPath();g.arc(c,c,R*.76,0,7);g.fill()
  for(let i=0;i<14;i++){const a=-PI/2+i*PI/7,x=c+cos(a)*R*.86,y=c+sin(a)*R*.86;g.fillStyle=i>3&&i<11?'#b9b9ae':'#9a9c95';g.beginPath();g.arc(x,y,R*.125,0,7);g.fill();ln('#141412',6,()=>g.arc(x,y,R*.125,0,7));const b=a+PI/14;ln('#141412',5,()=>{g.moveTo(c+cos(b)*R*.76,c+sin(b)*R*.76);g.lineTo(c+cos(b)*R*.97,c+sin(b)*R*.97)})}
  ln('#141412',9,()=>g.arc(c,c,R-5,0,7));ln('#141412',6,()=>g.arc(c,c,R*.74,0,7))
  for(const s of [-1,1]){ln('#6d6d66',7,()=>{g.moveTo(c+s*R*.5,c-R*.5);g.lineTo(c+s*R*.5,c+R*.5)})}
  const sh=(m)=>{const a=R*.4-m,t=c-R*.36+m,b=c+R*.4-m;g.moveTo(c-a,t);g.lineTo(c+a,t);g.lineTo(c+a,b-R*.22);g.quadraticCurveTo(c+a,b,c+R*.12,b-R*.02);g.lineTo(c,b+R*.05);g.lineTo(c-R*.12,b-R*.02);g.quadraticCurveTo(c-a,b,c-a,b-R*.22);g.closePath()}
  g.fillStyle='#1f201e';g.beginPath();sh(0);g.fill();ln('#77786f',2.5,()=>{for(const [sx,sy] of [[-1,-1],[1,-1],[-1,1],[1,1]])for(let i=0;i<7;i++){const q=R*(.1+.035*i);g.moveTo(c+sx*q,c+sy*R*.08);g.lineTo(c+sx*(q+R*.1),c+sy*(R*.3-i*4))}})
  ln('#f2efe4',9,()=>sh(0));ln('#f2efe4',7,()=>{g.moveTo(c-R*.4,c-R*.44);g.lineTo(c-R*.3,c-R*.54);g.lineTo(c+R*.24,c-R*.54);g.lineTo(c+R*.28,c-R*.58);g.lineTo(c+R*.42,c-R*.46);g.moveTo(c-R*.4,c-R*.44);g.lineTo(c-R*.4,c-R*.3);g.moveTo(c+R*.4,c-R*.46);g.lineTo(c+R*.4,c-R*.3)})
  g.fillStyle='#f6f3e9';g.font=`700 ${R*.2}px 'HKSH Roman','HKSH Serif',serif`;g.textAlign='center';g.textBaseline='middle';[...'YEUNGWO'].forEach((t,i)=>{const a=PI/2-(i-3)*.255;g.save();g.translate(c+cos(a)*R*.6,c+sin(a)*R*.57);g.rotate(a-PI/2);g.fillText(t,0,0);g.restore()})
 })
}
// The lattice gate of the door: fifteen uprights with crossed laths between them, drawn shut or folded to both sides.
function lattice({Kit,engine,detail},open){
 const k=new Kit({name:open?'central gate open':'central gate',seed:35,detail,style:'show'})
 run(k,Q[1],Q[2],()=>k.frame(DOOR,0,7.22,0,()=>k.piece({birth:.62},()=>k.use('paint','#e9e5da',()=>k.fine(()=>{
  const n=15,w=1.74,x=i=>open?i<7?-.87+.027*i:.87-.027*(n-1-i):-.87+w*i/(n-1),y=.02;k.box(-.88,y-.02,3.27,.88,y+.03,3.31,'k');k.box(-.88,y-.02,.0,.88,y+.03,.03,'k');for(let i=0;i<n;i++){const t=i===7?.017:.008;k.box(x(i)-t,y-.006,.03,x(i)+t,y+.012,3.27,'kbt')}
  const bar=(a,h,b,q)=>{const L=hypot(b-a,q-h),c=(q-h)/L*.0065,s=(b-a)/L*.0065;k.face([[a+c,y-.012,h-s],[b+c,y-.012,q-s],[b-c,y-.012,q+s],[a-c,y-.012,h+s]]);k.face([[b+c,y+.016,q-s],[a+c,y+.016,h-s],[a-c,y+.016,h+s],[b-c,y+.016,q+s]])}
  for(let r=0;r<5;r++)for(let i=0;i<n-1;i++){if(open&&i===6)continue;const h=.14+r*.62,e=open?.03:0;bar(x(i),h-e,x(i+1),h+.27+e);bar(x(i),h+.27+e,x(i+1),h-e);bar(x(i),h+.27-e,x(i+1),h+.54+e);bar(x(i),h+.54+e,x(i+1),h+.27-e)}})))))
 return k.build(engine)
}
function entrance({Kit,engine,detail,signs,site}){
 const k=new Kit({name:'central entrance',seed:34,detail,style:'show'}),GRAN='#989184',PANEL='#7d776d',PLINTH='#625d55',JOIN='#efebe1',Z=7.22,top=5.56,side=[-1,1]
 // Granolithic render, stone chippings rubbed smooth in cement: the finest grain at hand, tinted.
 const grain=(birth,c,fn,style='show')=>k.piece({birth,style},()=>retile(k,2.3,2.3,()=>k.use('asphalt',c,fn)))
 const front=()=>{
  const O=[{x:-.965,z:.5,w:1.93,h:2.95,depth:.42},...side.flatMap(s=>[{x:s*3.25-1.27,z:4.36,w:2.54,h:.7,depth:.16},{x:s*3.3-1.34,z:1.5,w:2.68,h:2.1,depth:.2}])]
  ;[[-5.5,-1.7],[-1.7,1.7],[1.7,5.5]].forEach(([a,b],n)=>{grain(.05+n*.03,PANEL,()=>k.wall(a,.5,b,top,O.filter(o=>o.x>=a&&o.x<b)),'grow');grain(.03,PLINTH,()=>{for(const [p,q] of n===1?[[-1.7,-.965],[.965,1.7]]:[[a,b]]){k.box(p,-.05,-.12,q,n===1?.42:0,.5,'kb');k.box(p,-.035,.5,q,0,.53,'kb')}},'grow')})
  // entablature along the front, stepping forward over the pilasters
  const band=(a,b,o)=>k.sweep([[0,4.03],[.05+o,4.03],[.05+o,4.17],[.09+o,4.19],[.09+o,4.22],[.13+o,4.27],[.16+o,4.29],[.16+o,4.35],[0,4.37]],[[a,0],[b,0]],0)
  grain(.3,GRAN,()=>{for(const [a,b] of [[-5.5,-5.42],[-4.9,-1.9],[1.9,4.9],[5.42,5.5]])band(a,b,0);for(const s of side){band(s*1.46-.43,s*1.46+.43,.14);band(s*5.16-.3,s*5.16+.3,.1)}})
  const pilaster=(u,w,d)=>grain(.2,GRAN,()=>{const b=(h0,h1,e,o,s='kb')=>k.box(u-w/2-e,-d-o,h0,u+w/2+e,0,h1,s);b(-.12,.5,.08,.07);b(.5,.56,.06,.055);b(.56,.64,.045,.04);b(.64,.7,.02,.018);b(.7,3.52,0,0);b(3.52,3.555,.018,.018,'k');b(3.555,3.62,0,0);b(3.62,3.67,.03,.03,'k');b(3.67,3.74,.055,.055,'k');b(3.74,3.79,.08,.08,'k');b(3.79,3.87,.11,.11,'k');b(3.87,4.03,0,0)},'grow')
  for(const s of side){pilaster(s*1.44,.43,.13);pilaster(s*5.16,.43,.1)}
 }
 const pediment=()=>{
  const slope=.452,peak=5.06,at=u=>peak-abs(u)*slope,cor=[[0,0],[.12,0],[.13,.06],[.17,.09],[.17,.15],[.24,.2],[.26,.28],[.33,.33],[.34,.43],[.3,.46],[0,.47]],h=4.27,n=detail<.5?14:26
  grain(.42,GRAN,()=>{rake(k,-2.1,at(2.1),0,peak,cor);rake(k,0,peak,2.1,at(2.1),cor)})
  grain(.34,'#6d675e',()=>{k.face([[-1.55,-.02,4.37],[1.55,-.02,4.37],[0,-.02,5.07]]);k.box(-1.03,-.02,4.03,1.03,0,4.37,'kb')})
  // horseshoe moulding on two scrolled brackets
  const arc=[[-.6,3.98,-1,0],...Array.from({length:n+1},(_,i)=>{const a=PI-PI*i/n;return [.6*cos(a),4.4+.6*sin(a),cos(a),sin(a)]}),[.6,3.98,1,0]]
  grain(.45,GRAN,()=>{trim(k,arc,[[-.085,0],[-.085,.07],[-.07,.11],[-.04,.125],[-.012,.11],[-.004,.075],[.004,.075],[.012,.11],[.04,.135],[.07,.12],[.085,.085],[.085,0]])
   for(const s of side){const u=s*.555;k.box(u-.075,-.15,4.02,u+.075,0,4.1,'k');k.box(u-.045,-.165,4.1,u+.045,-.1,4.42,'k');k.box(u-.022,-.175,4.12,u+.022,-.165,4.4,'k');roundel(k,u,3.95,[[0,.2],[.03,.195],[.06,.17],[.08,.13],[.09,.08],[.09,0]],16);k.lathe([[.0,-.07],[.03,-.05],[.045,0]],u,-.09,3.87,8)}
   roundel(k,0,h,[[.4,.02],[.4,.08],[.425,.095],[.455,.09],[.475,.06],[.48,0]],detail<.5?20:44)})
  k.piece({birth:.46},()=>{k.use('iron','#23221f',()=>roundel(k,0,h,[[.365,.03],[.365,.055],[.402,.055],[.402,.02]],detail<.5?20:40));k.sign(crest(signs),-.372,h-.372,.744,.744,{y:-.035})})
 }
 const lintel=()=>{
  grain(.5,'#8a8479',()=>{for(const [a,b] of [[-.735,.735],[-.95,-.81],[.81,.95]]){k.box(a-.025,-.014,3.535,b+.025,0,3.555,'k');k.box(a-.025,-.014,3.725,b+.025,0,3.745,'k');k.box(a-.025,-.014,3.555,a,0,3.725,'kbt');k.box(b,-.014,3.555,b+.025,0,3.725,'kbt')}})
  k.piece({birth:.52},()=>k.sign(signs.text('ENTRANCE',{font:'serif',weight:700,size:120,gap:.08,colour:'#f6f2e8',padX:.02,padY:0,lead:.92}),-.475,3.553,.95,.17,{y:-.004,depth:.022,edge:'#bdb7a8'}))
 }
 const door=()=>{
  k.piece({birth:.55},()=>k.use('iron','#262523',()=>{k.box(-.965,.05,0,-.87,.2,3.45,'kb');k.box(.87,.05,0,.965,.2,3.45,'kb');k.box(-.87,.05,3.33,.87,.2,3.45,'kt');k.box(-.87,.1,-.02,.87,.2,.025,'b')}))
  // hall: tiled floor, panelled sides, glazed inner doors under a hanging globe
  k.piece({birth:.55},()=>{const D=3.1,w=1.25;k.use('mosaic','#6f695c',()=>k.face([[-w,.2,.004],[w,.2,.004],[w,D,.004],[-w,D,.004]]))
   k.use('limewash','#4b463b',()=>{k.face([[-w,.2,3.6],[-w,D,3.6],[w,D,3.6],[w,.2,3.6]]);k.face([[-w,.2,0],[-w,D,0],[-w,D,3.6],[-w,.2,3.6]]);k.face([[w,D,0],[w,.2,0],[w,.2,3.6],[w,D,3.6]]);k.wall(-w,0,w,3.6,[{x:-1.05,z:0,w:2.1,h:2.7}],{y:D,depth:.1})})
   k.use('varnish','#4a2f1f',()=>k.fine(()=>{for(const s of side){k.box(s*w-(s>0?.03:0),.42,0,s*w+(s<0?.03:0),D,.95,s<0?'fkbl':'fkbr');k.box(s*w-(s>0?.05:0),.42,.95,s*w+(s<0?.05:0),D,1,s<0?'fkl':'fkr');for(let i=0;i<4;i++)k.box(s*w-(s>0?.045:0),.5+i*.65,.12,s*w+(s<0?.045:0),.56+i*.65,.95,s<0?'lbt':'rbt')}}))
   casement(k,-1.05,.02,2.1,2.68,{leaves:4,cols:1,rows:4,top:.5,topRows:1,y:D+.02,type:'lobby',colour:'#5d3c28'});k.use('lamp','#ffd9a0',()=>k.lathe([[0,-.11],[.08,-.08],[.11,0],[.08,.08],[0,.11]],0,1.6,3.05,10));k.use('iron','#3b3631',()=>k.box(-.01,1.59,3.14,.01,1.61,3.6,'bt'))})
  // globes on black iron brackets, one on each pilaster
  for(const s of side)k.piece({birth:.66},()=>{const u=s*1.44;k.use('iron','#1f1f1e',()=>{k.box(u-.075,-.17,2.58,u+.075,-.13,2.9,'k');k.box(u-.03,-.3,2.62,u+.03,-.17,2.7,'k');k.lathe([[0,-.05],[.035,-.03],[.03,0],[.07,.02],[.08,.05],[.06,.07],[.075,.1],[.085,.3],[.095,.32],[.095,.345],[.06,.36],[.06,.4]],u,-.29,2.57,14)});k.use('lamp','#fff0d6',()=>k.lathe([[.02,-.133],[.06,-.119],[.099,-.089],[.124,-.049],[.133,0],[.124,.049],[.099,.089],[.06,.119],[0,.133]],u,-.29,3.08,18));k.lamp(u,-.33,3.08,{colour:[1,.8,.55],power:.42,radius:5.5})})
 }
 // Inside of a room seen through open windows: back, sides and ceiling only.
 const room=(x0,x1,y0,y1,z0,z1,wall,ceil)=>{k.use('limewash',wall,()=>{k.face([[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]]);k.face([[x0,y0,z0],[x0,y1,z0],[x0,y1,z1],[x0,y0,z1]]);k.face([[x1,y1,z0],[x1,y0,z0],[x1,y0,z1],[x1,y1,z1]])});k.use('limewash',ceil,()=>k.face([[x0,y0,z1],[x0,y1,z1],[x1,y1,z1],[x1,y0,z1]]))}
 // Strip of three lights above each bay, their hopper sashes tipped inwards.
 const strips=()=>{for(const s of side)k.piece({birth:.6},()=>{const a=s*3.25-1.27,w=2.54,h=.7,z=4.36,y=.04,H=.6;room(a-.2,a+w+.2,.2,1.1,z-.2,z+h+.25,'#3a362e','#4a453b')
  k.use('paint','#b3ad9e',()=>{k.box(a,y,z,a+.06,y+.08,z+h,'kb');k.box(a+w-.06,y,z,a+w,y+.08,z+h,'kb');k.box(a,y,z+h-.05,a+w,y+.08,z+h,'klrt');k.box(a,y,z,a+w,y+.08,z+.045,'klrb');for(const q of [1,2])k.box(a+w*q/3-.03,y,z+.045,a+w*q/3+.03,y+.08,z+h-.05,'kbt')
   for(let q=0;q<3;q++){const x=a+w*q/3+.06,v=w/3-.12,p=(e,t)=>[x+v*e,y+.09+.819*H*t,z+.06+.574*H*t];k.pane([p(0,0),p(1,0),p(1,1),p(0,1)],{type:'spandrel',tint:'#59625f'});k.fine(()=>{for(const e of [0,.25,.5,.75,1])k.tube([p(e,0),p(e,1)],e%1?.011:.02,4);for(const t of [0,.5,1])k.tube([p(0,t),p(1,t)],t%1?.011:.02,4)})}})})}
 // White canted bay: dark plinth, plain apron, moulded sill and cornice; casements stand open as on the opening day.
 const bay=s=>{
  const c=s*3.3,A=1.42,B=.82,D=.62,ring=e=>[[c-A-e*1.05,0],[c-B-e*.42,-D-e],[c+B+e*.42,-D-e],[c+A+e*1.05,0]],pth=ring(0),z=1.62,h=1.78
  grain(.24,PLINTH,()=>{k.prism(ring(.03),-.12,.47,{top:false});k.sweep([[.03,.47],[.0,.5]],pth,0,{})},'grow')
  k.mat('paintwall','#e6e1d4');k.piece({birth:.4,style:'grow'},()=>{k.prism(ring(0),.5,1.5,{top:false});k.sweep([[0,1.36],[.035,1.38],[.035,1.43],[.075,1.47],[.075,1.5],[.1,1.53],[.1,1.6],[.0,1.63]],pth,0,{});k.prism(ring(0),1.5,1.62,{sides:false})})
  k.piece({birth:.46,style:'grow'},()=>{k.prism(ring(0),3.4,3.72,{bottom:true,top:false});k.sweep([[0,3.62],[.03,3.63],[.03,3.66],[.07,3.69],[.12,3.76],[.14,3.79],[.14,3.82],[.17,3.84],[.17,3.89],[0,3.93]],pth,0,{});k.prism(ring(0),3.8,3.925,{sides:false})})
  k.piece({birth:.44},()=>{room(c-1.85,c+1.85,.21,3,.9,3.42,'#3d3930','#4a4539');k.use('varnish','#4a2f1f',()=>{k.box(c-s*.9-.45,2.94,.9,c-s*.9+.45,3,2.95,'kb')});k.use('lamp','#ffd9a0',()=>k.lathe([[0,-.09],[.065,-.065],[.09,0],[.065,.065],[0,.09]],c,1.5,3,10));k.use('iron','#3b3631',()=>k.box(c-.01,1.49,3.08,c+.01,1.51,3.42,'bt'))})
  ;[0,1,2].forEach(f=>{const a=pth[f],b=pth[f+1],mid=f===1;k.side(a[0],a[1],b[0],b[1],0,L=>{
   const w=mid?1.2:.58,x=(L-w)/2+(mid?0:f?-.04:.04);k.piece({birth:.48,style:'grow'},()=>{k.wall(0,z,L,3.42,[{x,z,w,h}],{depth:.14});k.frame(L,.14,0,180,()=>k.wall(.1,z,L-.1,3.42,[{x:L-x-w,z,w,h}],{reveal:false}))})
   k.piece({birth:.7},()=>{k.use('paint',JOIN,()=>{k.box(x-.02,.03,z,x+.05,.1,z+h,'b');k.box(x+w-.05,.03,z,x+w+.02,.1,z+h,'b');k.box(x,.03,z+h-.05,x+w,.1,z+h,'lrt');k.box(x,.0,z,x+w,.1,z+.045,'lrb');if(mid){k.box(x+w/2-.05,.02,z,x+w/2+.05,.1,z+h,'b');k.box(x-.05,-.045,z+h+.06,x+w+.05,0,z+h+.1,'k');k.box(x-.03,-.025,z+h+.03,x+w+.03,0,z+h+.06,'kt')}})
    const hang=(sd,lw,deg)=>leaf(k,sd<0?x+.03:x+w-.03,.02,z+.03,lw,h-.05,sd,deg,2,5,JOIN,true);if(mid){hang(-1,.54,s<0?158:100);hang(1,.54,s<0?100:132)}else{const outer=(f===0)===(s<0);hang((f===0)===outer?-1:1,.5,outer?134:47)}})})})
 }
 run(k,Q[1],Q[2],()=>k.frame(DOOR,0,Z,0,()=>{ // u across from the door centre, z above the paving
  front();pediment();lintel();door();strips();bay(-1);bay(1)
  // paving at the foot of the wall and the light path across the lawn
  k.piece({birth:.02,style:'grow'},()=>k.use('concrete','#b5ae9f',()=>{k.box(-5.6,-2.05,-.2,5.6,0,0,'kb');k.box(-1.63,-4.6,-.2,1.63,-2.05,-.015,'kb')}))
 }))
 dusk(k,site)
 return k.build(engine)
}

// ================================================================ ribbon glazing and repairs of about 1978-88
function glazing({Kit,engine,detail}){
 const k=new Kit({name:'central glazing',seed:35,detail,style:'show'}),FR='#26282a'
 // Black sliding windows between white spandrels, set just outside the old posts and coping. y = face of the glass.
 const strip=(j,{s,a,b,x0:from,x1:to},z0,z1,face,{lights=false,y=-.02}={})=>run(k,a,b,()=>{
  const L=to-from,n=max(1,round(L/3.3));for(let q=0;q<n;q++){
   const x0=from+L*q/n,x1=from+L*(q+1)/n,m=max(1,round((x1-x0)/1.12)),bt=order(j,s,(x0+x1)/2)*.62,f=y-.028
   k.piece({birth:bt},()=>k.use('paintwall',PATCH,()=>{k.box(x0,-face.out,face.foot,x1,.02,z0,'kblr');k.box(x0,y-.03,z1,x1,.12,face.head,'klr')}))
   k.piece({birth:bt+.03},()=>{k.use('alu',FR,()=>{k.box(x0,f,z0,x1,.03,z0+.045,'kblr');k.box(x0,f,z1-.045,x1,.03,z1,'klrt');const zt=lights?z1-.46:z1;if(lights)k.box(x0,f,zt-.03,x1,.03,zt+.03,'klr');for(let i=0;i<=m;i++){const x=x0+(x1-x0)*i/m,t=i%m?.022:.03;k.box(max(from,x-t),f-(i%2?0:.01),z0+.045,min(to,x+t),.03,z1-.045,'kbt')}})
    for(let i=0;i<m;i++){const p=x0+(x1-x0)*i/m,w=x0+(x1-x0)*(i+1)/m,teal=s===2&&k.rand()<.22;k.glass(p,z0+.04,w,lights?z1-.46:z1-.04,{y:y+(i%2)*.014,type:'ward',tint:teal?'#7fb3a9':'#a9b6b8',v0:z0-.95,u0:x0});if(lights)k.use('panel','#ccd5d6',()=>k.face([[p,y,z1-.46],[w,y,z1-.46],[w,y,z1-.04],[p,y,z1-.04]]))}})
  }})
 // closes the notch that two slabs of thickness out leave at an outer corner b
 const quoin=(a,b,c,out,z0,z1)=>k.prism([b,shift([a,b],out)[1],shift([a,b,c],out)[1],shift([b,c],out)[0]],z0,z1,{bottom:true})
 const fresh=COVE.map(([d,h])=>[d+.012,h<-.05?h-.012:h+.01])
 E.forEach((e,j)=>{const z0=e+1.5,z1=e+2.92,f={out:.05,foot:e+.045,head:e+3.02};for(const r of stretches([...P.slice(0,5),[17.4,F]]))strip(j,r,z0,z1,f)
  k.piece({birth:order(j,4,0)*.62},()=>k.use('paintwall',PATCH,()=>k.box(17.4,F-.05,e+.045,X1+.02,G+.02,e+3.02,'kb')))
  for(const [q,s] of [[[P[3],P[4],P[5]],4],[[P[0],P[1],P[2]],1]])k.piece({birth:order(j,s,0)*.62+.01},()=>{k.use('paintwall',PATCH,()=>{quoin(...q,.05,e+.045,z0);quoin(...q,.05,z1,e+3.02)});k.use('alu',FR,()=>quoin(...q,.05,z0,z1))})
  k.mat('paintwall',PATCH);k.piece({birth:order(j,2,8)*.62+.04},()=>runs(k,fresh,[...bent(P).slice(0,-1),[18.1,F]],e,(s,i)=>i>9?PATCH:'#c9c6bd'))})
 {const f={out:.13,foot:LEDGE+.045,head:30.1};for(const r of stretches([...ATP,[17.5,G]]))strip(4,r,28.4,30.05,f,{lights:r.s!==2,y:-.1});k.mat('paintwall',PATCH);k.piece({birth:.1},()=>runs(k,fresh,[...bent(P).slice(0,-1),[18.1,F]],LEDGE,(s,i)=>i>9?PATCH:'#c9c6bd'));k.piece({birth:.02},()=>k.use('paintwall',PATCH,()=>k.box(17.5,G-.13,LEDGE+.045,17.9,G+.02,30.1,'kb')))
  for(const q of [[ATP[3],ATP[4],[17.5,G]],[P[0],P[1],P[2]]])k.piece({birth:.02},()=>{k.use('paintwall',PATCH,()=>{quoin(...q,.13,LEDGE+.045,28.4);quoin(...q,.13,30.05,30.1)});k.use('alu',FR,()=>quoin(...q,.13,28.4,30.05))})}
 // ---- gable: a new smooth skin with fewer, smaller openings and brown metal lights
 const NEW=[{x:.72,z:9.1,w:.53,h:1.32},{x:2.2,z:9.1,w:.55,h:1.32},{x:4.03,z:9.1,w:.56,h:1.32},{x:5.55,z:9.1,w:.62,h:1.32},{x:1.9,z:11.75,w:.52,h:1.2},{x:5.41,z:11.93,w:.92,h:1.24},{x:.58,z:14.78,w:.5,h:1.48},
  ...[[14.78,16.32],[18.4,19.9],[21.75,23.2],[25.2,26.65],[28.78,30.3]].map(([z,t])=>({x:3.75,z,w:.55,h:t-z})),...[[14.83,16.35],[19.25,19.8],[22.72,23.24],[26.06,26.62],[29.55,30.36]].map(([z,t])=>({x:5.27,z,w:.98,h:t-z}))]
 run(k,[X1,G],[X2,G],L=>{
  k.mat('paintwall',PATCH)
  for(let i=0;i<7;i++)[0,1.6,3.3,4.9,L].reduce((a,b,n)=>{const O=NEW.filter(o=>o.z>=GZ[i]&&o.z<GZ[i+1]&&o.x>=a&&o.x<b),t=.27+.03*(6-i)+n*.006;k.piece({birth:t},()=>k.use('limewash','#e4e2db',()=>k.wall(a,GZ[i],b,GZ[i+1],O,{y:-.012,depth:.13})));for(const o of O)k.piece({birth:t+.02},()=>brown(k,o.x,o.z,o.w,o.h));return b})
  // flat coping where the curved gable stood, with a light handrail; thin drip lines at the floors
  k.piece({birth:.8},()=>k.sweep([[.012,-.14],[.2,-.12],[.22,-.1],[.22,.04],[-.3,.06],[-.3,-.4]],[[-3.6,0],[L,0]],TOP-.1))
  k.piece({birth:.76},()=>k.fine(()=>{for(const z of [27.42,23.6,20.2,16.87,14.58,11.5])k.box(0,-.035,z,L,0,z+.045,'k');k.use('flat','#1d1d1c',()=>{for(const x of [.4,2.7])k.box(x,-.016,30.1,x+.34,-.002,30.22,'k');k.box(2.85,-.016,12.9,3,-.002,13.05,'k')})}))
  // four white downpipes beside the South Wing, and one at the joint of balcony and wall
  k.piece({birth:.86},()=>k.use('plastic','#dcdad2',()=>{for(const [i,r] of [[0,.055],[1,.05],[2,.055],[3,.04]]){const x=L-.12-i*.17;k.tube([[x,-.09,30.8],[x,-.09,7]],r,7);k.fine(()=>{for(let z=8;z<30.6;z+=1.7)k.box(x-.075,-.12,z,x+.075,0,z+.05,'k')})}k.tube([[.14,-.07,30.3],[.14,-.07,8]],.04,6)}))
 })
 // ---- roof: handrail, tanks, plant and the white boxes
 const RP=shift([...P.slice(0,4),[14.3,G+.12],[X2-.1,G+.12]],-.12);k.use('steel','#c9cac6',()=>{for(let s=0;s<5;s++)k.piece({birth:.82+s*.01},()=>run(k,RP[s],RP[s+1],L=>{for(const h of [.55,1.05])k.tube([[0,0,30.3+h],[L,0,30.3+h]],.016,5);k.fine(()=>{const n=max(1,round(L/2));for(let i=0;i<=n;i++)k.cylinder(L*i/n,0,30.28,31.35,.016,.016,5,{caps:false})})}))})
 k.piece({birth:.88,style:'drop'},()=>{k.use('paintwall','#dfe0dc',()=>{k.box(18.6,-31.6,30.24,22.2,-28.4,32.5);k.box(18.5,-31.7,32.5,22.3,-28.3,32.62,'');k.box(18.9,-24.6,30.6,21.5,-22.1,32.3,'');k.box(12.2,-15.6,30.24,15.6,-12.8,32.4);k.box(12.1,-15.7,32.4,15.7,-12.7,32.5,'')});k.use('concrete','#8f8a80',()=>{for(const [x,y] of [[19.1,-24.3],[21.3,-24.3],[19.1,-22.4],[21.3,-22.4]])k.box(x-.12,y-.12,30.2,x+.12,y+.12,30.6)})})
 k.piece({birth:.92,style:'drop'},()=>{k.use('panel','#b9bdbd',()=>{for(const [x,y] of [[19.4,-20],[21.6,-20],[19.4,-18]]){k.box(x-.75,y-.45,30.5,x+.75,y+.45,31.75,'');k.use('iron','#3b3e40',()=>k.fine(()=>{k.cylinder(x-.36,y,31.75,31.8,.3,.3,14);k.cylinder(x+.36,y,31.75,31.8,.3,.3,14);for(let i=0;i<9;i++)k.box(x-.68,y-.465,30.62+i*.12,x+.68,y-.45,30.66+i*.12,'k')}));k.box(x-.6,y-.4,30.24,x-.5,y+.4,30.5);k.box(x+.5,y-.4,30.24,x+.6,y+.4,30.5)}})
  k.use('steel','#aeb2b2',()=>{k.tube([[20.2,-28.4,30.6],[20.2,-24.6,30.6]],.09,8);k.tube([[17.9,-26,30.45],[17.9,-17,30.45],[13.9,-12.8,30.45]],.06,7);k.tube([[22.9,-34,30.42],[22.9,-18,30.42]],.08,8)})})
 // plain dark lights in the tower, set before the old casements
 run(k,STAIR[0],STAIR[1],()=>{for(let i=1;i<8;i++)for(const o of landing(i))k.piece({birth:.7-.05*i},()=>k.frame(0,-.03,0,0,()=>brown(k,o.x,o.z,o.w,o.h)))})
 // ribbon windows along the back galleries
 {const g=shift([[14.9,20.6],[3.2,2.4]],1.45);[[17.11,20.53],[20.53,23.95],[23.95,27.95],[27.95,31.5]].forEach(([z,t],j)=>run(k,g[0],g[1],L=>{for(let q=0;q<6;q++){const a=L*q/6,b=L*(q+1)/6;k.piece({birth:.3+.05*j+.02*q},()=>{k.use('paintwall',PATCH,()=>k.box(a,-.05,z-.1,b,.02,z+1.12,'kblr'));k.use('alu',FR,()=>{for(let i=0;i<=3;i++){const x=a+(b-a)*i/3;k.box(max(.012,x-.025),.05,z+1.12,min(L-.012,x+.025),.12,t-.4,'kbt')}k.box(a,.05,z+1.12,b,.12,z+1.17,'klrb')});k.glass(a,z+1.12,b,t-.4,{y:.09,type:'ward',tint:'#a9b6b8',v0:z,u0:a})})}}))}
 return k.build(engine)
}
const brown=(k,x,z,w,h)=>k.one(()=>{k.use('alu','#3a332d',()=>{k.box(x,.03,z,x+.04,.08,z+h,'kb');k.box(x+w-.04,.03,z,x+w,.08,z+h,'kb');k.box(x,.03,z,x+w,.08,z+.04,'klrb');k.box(x,.03,z+h-.04,x+w,.08,z+h,'klrt');if(h>w*1.3)k.box(x,.03,z+h*.42,x+w,.08,z+h*.42+.035,'klr');else if(w>.7)k.box(x+w/2-.018,.03,z,x+w/2+.018,.08,z+h,'kbt')});k.glass(x+.02,z+.02,x+w-.02,z+h-.02,{y:.06,type:'ward',tint:'#8b9294',v0:z-1.4})})

// ================================================================ window air conditioners, 1970s-90s
function coolers({Kit,engine,detail}){
 const k=new Kit({name:'central coolers',seed:36,detail,style:'pop'})
 const unit=(x,z,y=0)=>{k.use('panel',['#c9c3b2','#b9b6ac','#d2cdbf'][ceil(k.rand()*3)-1],()=>{k.box(x-.33,y-.42,z,x+.33,y+.05,z+.42,'k');k.use('iron','#54524c',()=>k.fine(()=>{for(let i=0;i<7;i++)k.box(x-.29,y-.428,z+.05+i*.05,x+.29,y-.42,z+.07+i*.05,'k')}))});k.use('iron','#5d584f',()=>{k.box(x-.3,y-.4,z-.05,x-.26,y,z,'k');k.box(x+.26,y-.4,z-.05,x+.3,y,z,'k')});k.use('plastic','#a9a698',()=>k.fine(()=>k.tube([[x+.2,y-.3,z-.02],[x+.2,y-.06,z-.25],[x+.2,y-.03,z-1]],.012,4)))}
 E.forEach((e,j)=>{for(const [s,list] of [[2,[1.7,5.3,8.8,11.4,14.6]],[3,[1.6,4.7,7.2]],[4,[1.4]]])run(k,P[s],P[s+1],()=>list.forEach(x=>{if(k.rand()<.62)k.piece({birth:.9*order(j,s,x)},()=>unit(x+k.rand()*.5,e+2.3,.08))}))})
 run(k,[X1,G],[X2,G],()=>{for(const [x,z] of [[4.05,20.05],[4.05,26.75],[5.8,23.4],[5.8,16.5]])k.piece({birth:.7+k.rand()*.25},()=>unit(x,z))})
 return k.build(engine)
}

// ================================================================ right wing of the 1950s
function rightWing({Kit,engine,detail}){
 const k=new Kit({name:'central right wing',seed:37,detail,style:'grow'}),Z=[7.2,10.5,13.8,17.1,20.5,23.9,27.3],xs=[18.1,22.5,26.9,31.3,35.7,39.8],CON='#a7a296'
 const y0=x=>-8.55-(x-17.72)*.0246,y1=x=>.36-(x-17.4)*.0245,inn=shift(WING,-.12,true)
 k.mat('concrete',CON);Z.forEach((z,i)=>{const b=.02+.075*i;k.piece({birth:b},()=>k.prism(inn,z-.17,z,{bottom:true}));if(i===6)return;for(const x of xs)for(const f of [.03,.55,.97]){const y=y0(x)+(y1(x)-y0(x))*f;k.piece({birth:b+.02+k.rand()*.02},()=>k.box(x-.17,y-.17,z,x+.17,y+.17,Z[i+1]-.17,'bt'))}
  for(const f of [.03,.55,.97])k.piece({birth:b+.055},()=>run(k,[xs[0],y0(xs[0])+(y1(xs[0])-y0(xs[0]))*f],[xs[5],y0(xs[5])+(y1(xs[5])-y0(xs[5]))*f],L=>k.box(0,-.13,Z[i+1]-.6,L,.13,Z[i+1]-.16,'lrt')))})
 WING.forEach((a,s)=>{const c=WING[(s+1)%4];if(s===3)return;run(k,a,c,L=>{const n=s===1?2:6;Z.slice(0,6).forEach((z,i)=>{const O=Array.from({length:n},(_,b)=>({x:L*(b+.5)/n-(s===1?.7:.95),z:z+.95,w:s===1?1.4:1.9,h:1.5}));for(let b=0;b<n;b++){k.piece({birth:.42+.05*i+b*.006},()=>k.use('stucco','#dcd6c8',()=>k.wall(L*b/n,i?z:7,L*(b+1)/n,Z[i+1],O.slice(b,b+1),{depth:.14})));k.piece({birth:.7+.03*i+b*.006,style:'show'},()=>k.window(O[b].x,O[b].z,O[b].w,O[b].h,{y:.06,cols:s===1?2:4,rows:3,bar:.028,frame:.05,mat:'paint',colour:'#8c9a90',type:'ward',v0:z,u0:O[b].x-1,sill:.07,sillOut:.1,transom:.72}))}
   k.piece({birth:.62+.04*i},()=>k.use('stucco',TRIM,()=>k.box(0,-.09,Z[i+1]-.12,L,0,Z[i+1]+.02,'k')))})})})
 k.piece({birth:.86},()=>{k.use('stucco','#dcd6c8',()=>k.sweep([[0,0],[0,.78],[.06,.8],[.06,.9],[-.2,.92],[-.2,-.05]],WING,27.3,{closed:true}));k.use('concrete','#8b857a',()=>k.prism(shift(WING,-.1,true),27.2,27.34,{sides:false}))})
 k.piece({birth:.92},()=>k.use('stucco','#d8d2c4',()=>{k.box(33.5,-5.6,27.3,37.4,-2.4,30);k.box(33.4,-5.7,30,37.5,-2.3,30.14,'')}))
 return k.build(engine)
}

// ================================================================ the entrance and windows made ready for war, 1941-45
function wartime({Kit,engine,detail}){
 const k=new Kit({name:'central wartime',seed:38,detail,style:'pop'})
 const bag=(x,y,z,a)=>k.frame(x,y,z,a,()=>k.use('cloth',['#a39474','#ad9f80','#988b6e'][ceil(k.rand()*3)-1],()=>k.one(()=>{
  const X=[-.3,-.27,-.14,.14,.27,.3],R=[[.075,.04],[.13,.07],[.158,.087],[.158,.087],[.13,.07],[.075,.04]],n=8,q=(i,t)=>{const u=2*PI*t/n;return [X[i],R[i][0]*cos(u),.085+R[i][1]*sin(u)]},N=(i,t)=>{const u=2*PI*t/n,e=i===0?-.8:i===5?.8:i===1?-.4:i===4?.4:0,l=hypot(1,e);return [e/l,cos(u)/l,sin(u)/l]}
  for(let i=0;i<5;i++)for(let t=0;t<n;t++)k.face([q(i,t+1),q(i+1,t+1),q(i+1,t),q(i,t)],{normals:[N(i,t+1),N(i+1,t+1),N(i+1,t),N(i,t)]});k.face([...Array(n).keys()].map(t=>q(5,t)));k.face([...Array(n).keys()].map(t=>q(0,t)).reverse())})))
 run(k,Q[1],Q[2],()=>k.frame(DOOR,0,7.22,0,()=>{
  // breast-high walls either side of the door, a blast wall a stride in front, low rows under the bays
  const row=(x0,y0,x1,y1,n,h)=>{const a=Math.atan2(y1-y0,x1-x0)*180/PI;for(let c=0;c<h;c++){const m=n-(c%2);for(let i=0;i<m;i++){const t=(i+.5+(c%2)*.5)/n;k.piece({birth:.05+.6*c/h+k.rand()*.2},()=>bag(x0+(x1-x0)*t,y0+(y1-y0)*t,c*.155,a+k.rand()*8-4))}}}
  row(-1.05,-.45,-1.05,-1.7,2,8);row(1.05,-.45,1.05,-1.7,2,8);row(-1.35,-2.75,1.35,-2.75,5,9);row(-1.35,-2.45,1.35,-2.45,5,8);for(const s of [-1,1])row(s*3.3-.85,-.95,s*3.3+.85,-.95,3,5)
 }))
 run(k,[X1,G],[X2,G],()=>k.use('cloth','#d3c9ae',()=>{for(const o of GABLE.filter(o=>[5,2].includes(o.i)||o.i===3&&o.c==='C'||o.i===0&&o.x===2.2))k.piece({birth:.6+k.rand()*.3},()=>{const n=o.c==='C'||o.w>1?2:1,rows=o.h>2?2:1;for(let c=0;c<n;c++)for(let q=0;q<rows;q++){const x0=o.x+.06+(o.w-.12)*c/n,x1=o.x+.06+(o.w-.12)*(c+1)/n,z0=o.z+.06+(o.h-.12)*q/rows,z1=o.z+.06+(o.h-.12)*(q+1)/rows;tape(k,x0,z0,x1,z1,.074);tape(k,x0,z1,x1,z0,.072)}})}))
 return k.build(engine,{probe:false})
}
const tape=(k,x0,z0,x1,z1,y)=>{const L=hypot(x1-x0,z1-z0),c=(z1-z0)/L*.018,s=(x1-x0)/L*.018,q=[[x0+c,y,z0-s],[x1+c,y,z1-s],[x1-c,y,z1+s],[x0-c,y,z0+s]];k.face(q)}

// ================================================================
export function build(ctx){
 const {site,plant,person}=ctx,W=site.WHEN,bones=structure(ctx),shell=envelope(ctx),fit=fittings(ctx),porch=entrance(ctx),gate=[lattice(ctx),lattice(ctx,true)],glass=glazing(ctx),cool=coolers(ctx),wing=rightWing(ctx),war=wartime(ctx),age=aged(ctx),all=[bones,shell,fit,porch,...gate,glass,cool,wing,war,age]
 const [c0,c1]=W.central.in,[g0,g1]=W.centralGlazed.in,cs=c1-c0,gs=g1-g0,w=(a,b)=>[c0+cs*a,c0+cs*b],gw=(a,b)=>[g0+gs*a,g0+gs*b],bulbs={value:{x:0,y:0,z:0}} // the lamps are out by day and while the town is dark
 for(const b of [fit,porch])b.group.traverse(o=>{if(o.material?.uniforms)o.material.uniforms.uEmit=bulbs})
 const T={bones:w(0,.68),shell:w(.26,.97),skin:w(.57,.83),fit:w(.83,1),porch:w(.72,1),off:gw(0,.72),glass:gw(.12,1),cool:gw(.45,1.1),coolOut:[4.6,5.2],warIn:[2.18,2.21],warOut:[2.35,2.38],ageIn:[2.35,2.5]},span=site.span,B={spread:.1,lift:3},BW={spread:.2,lift:1}
 // people and planting
 const at=(a,b,x,y,z)=>[...spot(a,b,x,y),z],face=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0])*180/PI-90
 const V1=face(P[2],P[3]),V2=face(P[3],P[4])
 for(const [kind,s,x,j,from,to] of [['nurse1930',2,15.9,3,1.98,2.45],['patient',2,8.2,2,1.98,2.45],['nurse1930',3,7.4,2,1.98,2.45],['patient',3,1.6,1,1.98,2.45],['nurse1950',2,16.1,3,2.45,3.3],['nurse1950',3,7.6,2,2.45,3.3],['patient',2,5,1,2.45,3.3]])person(kind,...at(P[s],P[s+1],x,.55,E[j]+.4),{face:s===2?V1:V2,from,to})
 for(const [u,v,kind,turn] of [[-.35,-2.6,'doctor1920',0],[2.1,-2.2,'nurse1930',40],[-2.4,-3.2,'visitor1920',150]])person(kind,...at(Q[1],Q[2],DOOR+u,v,7.2),{face:V1+turn,from:1.97,to:2.17})
 // flowering creeper over the second balcony, growth on the attic and down the street corner by the 1950s
 // (photograph of 1956: a dense hedge of it along the whole garden side of the second balcony from the top, thin trails on the ledge under the attic)
 const flat=V1+90
 for(let i=0;i<60;i++)plant('creeper',...at(P[2],P[3],1.5+i*.257,-.1,E[2]+.94+.17*sin(i*2.3)),{s:.36+.05*sin(i*1.7),rot:flat,v:i%6===4?0:1,from:2.35,to:3.34})
 plant('creeper',...at(P[3],P[4],.25,-.06,E[2]+1.05),{s:.34,rot:V2+90,v:1,from:2.35,to:3.34})
 for(let i=0;i<84;i++){const x=1.6+15*(i/84)**1.25+(i%7===3?.9:.2)*sin(i*3.1);plant('creeper',...at(P[2],P[3],x,-.03,LEDGE+(i%7===3?.1:1.3+.32*sin(i*2.1))),{s:(i%7===3?.15:.2)+.06*sin(i*2.7),rot:flat,v:i%4===1?2:1,from:2.4,to:3.34})}
 for(let i=0;i<7;i++)plant('creeper',...at(P[3],P[4],.3+i*.6,-.04,LEDGE+1.4+.2*sin(i*2)),{s:.17,rot:V2+90,v:1,from:2.4,to:3.34})
 // The street corner: thick over the first balcony and over the end of the second, both in 1956 and 1957. The pier was still bare
 // at its foot and beside the second opening in 1956; a year later the leaves reached from the ground to the third balcony.
 const leaves=(x,z,s,from=2.35)=>plant('creeper',x,F-.06,z,{s,v:1,rot:0,from,to:3.36})
 for(let z=7.25;z<18.5;z+=.72)leaves(17.3+.12*sin(z*3),z,.62+.1*sin(z*5),z>12&&z<16.4?2.35:3.003)
 for(let i=0;i<9;i++){leaves(14.4+i*.37,12.3+.22*sin(i*2),.7);leaves(14.45+i*.37,13.2+.15*sin(i*1.3),.74)}
 for(let i=0;i<5;i++){leaves(15.8+i*.38,15.75+.3*sin(i*2.2),.62);leaves(15.9+i*.38,16.5+.12*sin(i*2),.72)}
 for(let i=0;i<7;i++)plant('creeper',...at(P[3],P[4],5+i*.52,-.06,E[0]+.3+.15*sin(i*2)),{s:.8,rot:V2+90,v:1,from:2.35,to:3.36})
 for(const [x,z,s] of [[.3,12,1.2],[.3,15.5,1.2],[.3,19,1.2],[.35,22.6,1.2],[.35,26.2,1.2],[.4,29.8,1.2],[.6,33,1.3],[1.6,33.5,1.3],[2.6,33.4,1.3]])plant('creeper',...at(STAIR[0],STAIR[1],x,-.05,z),{s,rot:face(STAIR[0],STAIR[1])+90,from:2.4,to:3.45})
 for(const [s,x,j] of [[2,2.4,3],[2,6,3],[3,2.2,3],[3,5.2,2],[2,12.2,2]])plant('potted',...at(P[s],P[s+1],x,.45,E[j]+.4),{s:.8,from:1.98,to:3.36})
 for(const [x,s] of [[14.9,.12],[15.5,.2],[15.9,.15],[16.5,.24],[16.8,.2],[17.1,.13]])plant('shrub',x,-36.02,LEDGE+.04,{s,from:2.4,to:3.45})
 // ---- lamps: the two globes, a few verandah lamps, and warm light in the hall
 const lights=porch.lights.map(l=>({...l,from:1.97,to:9})),globes=porch.lights.map(l=>l.at)
 for(const [s,x,j] of LAMPS.slice(0,6))lights.push({at:at(P[s],P[s+1],x,1.7,E[j]+2.7),colour:[1,.74,.45],power:.34,radius:4,from:1.97,to:3.35})
 const door=at(Q[1],Q[2],DOOR,0,7.22)
 // Height of the paving before the entrance, null anywhere else.
 const dl=hypot(Q[2][0]-Q[1][0],Q[2][1]-Q[1][1]),dx=(Q[2][0]-Q[1][0])/dl,dy=(Q[2][1]-Q[1][1])/dl
 const level=(x,y,p)=>{if(p<1.9)return null;const a=x-door[0],b=y-door[1],u=a*dx+b*dy,v=a*dy-b*dx;return v>-3&&v<2.05&&abs(u)<(v<0?1.2:5.6)?7.22:v>=2.05&&v<4.6&&abs(u)<1.63?7.205:null}
 return {name:'central',tris:all.reduce((n,b)=>n+b.tris,0),lights,
  anchors:{entrance:door,entranceOut:at(Q[1],Q[2],DOOR,-6,8.8),entranceLampL:globes[0],entranceLampR:globes[1],balcony:at(P[3],P[4],7.7,.9,E[3]+2),balconyLook:[24,-140,14],roof:[20.3,-28,30.3],gable:[21,G,20],corner:[X0,F,24.5]},
  level,
  update(s){
   const p=s.p;bulbs.value.x=bulbs.value.y=bulbs.value.z=2.1*(s.state?.emit??1)*(s.state?.lamps??0)
   bones.set(span(p,T.bones),B);shell.set(span(p,T.shell),B)
   // the first fifth of the fittings is the plaster of the gable, which keeps pace with the other walls
   fit.set(p<g0-.02?.2*span(p,T.skin)+.8*span(p,T.fit):1-span(p,T.off),B)
   porch.set(span(p,T.porch),B)
   const day=p>1.974&&p<2.095;gate[day?1:0].set(span(p,T.porch),B);gate[day?0:1].set(0,B) // folded back on the opening day
   glass.set(span(p,T.glass),B);cool.set(span(p,T.cool)*(1-span(p,T.coolOut)),B)
   wing.set(span(p,W.rightWing.in),B);war.set(span(p,T.warIn)*(1-span(p,T.warOut)),BW);age.set(span(p,T.ageIn)*(1-span(p,gw(0,.3))),B)
  }}
}
