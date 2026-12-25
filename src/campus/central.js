// Central Block (中院), opened on 18 May 1932: wards behind deep verandahs that follow the garden and turn at the street,
// a plain gable end, and the main entrance under the balconies on the garden side. Plan and heights were solved from
// the photographs of 1956 and 1957 together with street panoramas of 2009 and 2026, so old and new views share one geometry.
import {mix,sat,breathe} from '../engine/util.js'
import {MAT} from '../engine/surface.js'
import * as FX from './fittings.js'
import * as RT from './rooftop.js'
import * as FU from './furnish.js'
const {min,max,hypot,sin,cos,PI,abs,round,ceil,floor}=Math
// ---- plan, site metres
const G=-35.6,F=-35.85,X0=14.15,X1=17.65,X2=24.62 // gable wall, balcony front; balcony corner, ward wall, end toward the later South Wing
const P=[[5.66,-9.17],[4.55,-10.95],[6.88,-12.4],[14.3,-27.25],[X0,F],[X1,F]] // outer face of the verandah parapets, far end to street
const Q=[[6.35,-8.06],[9.8,-10.62],[X1,-26.35],[X1,G]] // ward wall behind the verandahs
const REAR=[[17.3,.4],[19,1],[20.6,3.6],[19.6,4.3],[24.3,11.6],[25.3,10.9],[26.7,13.1],[14.9,20.6],[3.2,2.4]]
const BODY=[[X1,G],[X2,G],[X2,-14.5],[21.5,-16.3],[21,-15.5],[24.3,-13.6],[23,-11.2],[19.9,-13],[17.7,-8.6],...REAR,[3.2,-5],[4.85,-4.98],Q[0],Q[1],Q[2]]
const STAIR=[[3.2,-7.6],[5.9,-9.3],[7.55,-6.68],[4.85,-4.98]] // slim tower at the garden end
const WING=[[17.72,-8.55],[40.1,-9.1],[40.3,-.2],[17.4,.36]] // right wing of the 1950s
// Outer limit of everything that projects from the 1932 building, for whoever puts scaffolding round it.
export const OUTLINE=[[13.72,-36.25],[24.7,-36.25],[24.9,-14.3],[24.6,-11],[20.2,-12.4],[18,-8.3],[17.6,.2],[21,3.6],[25.4,10.6],[27.7,14],[15.2,22],[2.8,2.5],[2.9,-7.7],[4,-11],[6.3,-13],[13.86,-27.3]]
// ---- levels
const E=[12.94,16.36,19.78,23.2] // top of the ledge under each balcony
const LEDGE=26.62,ATTIC=27.5,COPE=28.53,EAVE=30.28,TOP=30.5,REARTOP=34.8,STAIRTOP=30.55 // the rear wing and the slim tower ended at the main roof until about 1950
const FL=[7.3,10.27,13.69,17.11,20.53,23.95,27.95,31.2]
const RF=[7.3,10.1,13.5,16.9,20.3,23.7,27.1,30.5] // rear wing, whose floors lie level with the balconies
const END={x:3.05,w:1.7,h:1.3,s:.65} // the one window of each floor in its end wall
const LAND=[7,9.05,12.5,15.95,19.4,22.85,26.3,29.75,33.2,34.9] // storeys of the slim tower, whose windows light the half-landings
const landing=i=>i>0&&i<7?[{x:.8,z:LAND[i]+.9,w:1.3,h:1.45}]:[]
const HEAD=[12.85,14.6,15.75,-2.4,1.8,33.5,35.75] // stair head on the roof about 1950-85: low part x0-x1, lift room x1-x2, then y0, y1 and the two heights
const BAY=[0,3.2,6.7,9.7,13.2,16.6] // posts of the long run from its far end; the entrance has the narrow bay
const DOOR=8.49 // entrance centre on the ward wall Q1-Q2
const WHITE='#e1dfd7',CREAM='#d6d0c1',SOFFIT='#d3cec1',TRIM='#e5e3db',CEMENT='#a19a8c',IRON='#33353a',DARK='#15140f',FLOOR='#8e867a'
const PATCH='#e5e4de' // later masonry paint
// The years in which the outer walls were painted. In the photographs of 2008 and 2009 the whole front is bright again: since then it is painted together with the South Wing.
const COATS=[1932,1950,1986,2000,2007,2018]
// Parallel path, d metres to the right of travel (outwards on a counter-clockwise ring).
function shift(path,d,closed=false){
 const n=path.length,N=(u,v)=>{const l=hypot(v[0]-u[0],v[1]-u[1]);return [(v[1]-u[1])/l,-(v[0]-u[0])/l]}
 return path.map((p,i)=>{const a=closed||i?path[(i+n-1)%n]:null,b=closed||i<n-1?path[(i+1)%n]:null,u=a?N(a,p):N(p,b),v=b?N(p,b):u,x=u[0]+v[0],y=u[1]+v[1],l=hypot(x,y),q=d/max(.3,(x*u[0]+y*u[1])/l);return [p[0]+x/l*q,p[1]+y/l*q]})
}
// Tangent of half the turn at corner b of the line a-b-c: a skin d behind a wall ends d times this short of an outer corner and runs on past an inner one.
const mitre=(a,b,c)=>{const u=b[0]-a[0],v=b[1]-a[1],s=c[0]-b[0],t=c[1]-b[1];return (u*t-v*s)/(hypot(u,v)*hypot(s,t)+u*s+v*t)}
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
// The flat roof of the main wings and that of the rear wing, a hand inside their upstands; the tiles lie square to the long verandah and to the long rear wall.
const ROOF=shift([...BODY.slice(0,9),[17.3,.4],REAR[8],[3.2,-5],[4.85,-4.98],Q[0],Q[1],Q[2]],-.27,true),BACK=shift(REAR,-.27,true),TILT=[-63.4,57.3]
// Plain walls at the back and toward the later neighbour: evenly spaced casements.
const FACES=[
 {a:[X2,G],b:[X2,-14.5],n:6,top:7},{a:[X2,-14.5],b:[21.5,-16.3],n:1,top:7},{a:[21,-15.5],b:[24.3,-13.6],n:1,top:7,w:.7,h:.8,s:1.6},{a:[24.3,-13.6],b:[23,-11.2],n:1,top:7,w:.7,h:.8,s:1.6},
 {a:[23,-11.2],b:[19.9,-13],n:1,top:7,w:.7,h:.8,s:1.6},{a:[19.9,-13],b:[17.7,-8.6],n:1,top:7},{a:[17.7,-8.6],b:[17.3,.4],n:2,top:7},
 ...REAR.slice(0,-2).map((a,i)=>({a,b:REAR[i+1],F:RF,n:i===3?2:0,top:7,loggia:i===6})),
 {a:[14.9,20.6],b:[3.2,2.4],F:RF,xs:[[1.95,1.65],[6.35,1.6],[10,1.6],[14,1.5],[17.05,1.5],[19.45,1.5]],h:1.28,s:1.2,top:7,long:1},
 {a:[3.2,2.4],b:[3.2,-5],F:RF,xs:[[END.x,END.w]],h:END.h,s:END.s,top:7,stair:1},{a:[3.2,-5],b:[4.85,-4.98],n:0,top:7},{a:[21.5,-16.3],b:[21,-15.5],n:0,top:7}]
// The uphill end of the rear wing opens in verandahs, one above the other, from the fifth floor of the wing upwards.
const LOGGIA={x:4.3,w:6.8,deep:1.75}
const faceOpen=(f,L,i)=>{const F=f.F||FL,w=f.w||1.15,h=f.h||1.55,z=F[i]+(f.s||.95);if(f.stair&&(!i||i>6))return []
 if(f.loggia)return [...i>3?[{x:LOGGIA.x,z:F[i]+.03,w:LOGGIA.w,h:2.7,hall:1}]:[4.6,6.9,9.2].map(x=>({x,z,w,h})),{x:11.6,z:F[i]+1.4,w:.7,h:1.6}]
 return f.xs?f.xs.map(([x,w])=>({x,z,w,h})):Array.from({length:f.n},(_,b)=>({x:L*(b+.5)/f.n-w/2,z,w,h}))}
// A wall is drawn in panels, each with one opening: [from, to, openings].
const panels=(f,L,i)=>{const O=faceOpen(f,L,i),c=O.slice(1).map((o,n)=>(O[n].x+O[n].w+o.x)/2);return O.length<2?[[0,L,O]]:O.map((o,n)=>[n?c[n-1]:0,c[n]??L,[o]])}
const topOf=(f,i)=>i+1<f.top?(f.F||FL)[i+1]:i>6&&!f.stair?REARTOP:TOP
// Glazed doors from the wards to the verandahs, and the ground-floor openings beside the entrance.
const wards=[[Q[0],Q[1],[[2.4,1.9]]],[Q[1],Q[2],[[1.89,2.2],[5.24,2.2],[DOOR,2],[11.74,2.2],[15.19,2.2]]],[Q[2],Q[3],[[2.1,2.2],[5.7,1.9],[8,1.6]]]]
const LOW=[{1:[{x:1.6,z:12.05,w:1.1,h:1.2}],0:[{x:.75,z:9.15,w:1,h:1.35},{x:2.5,z:9.15,w:1,h:1.35}]},{},
 {1:[{x:5.6,z:12.05,w:1.95,h:1.25,open:[[-1,82],[1,100]]},{x:1.5,z:12.05,w:1.1,h:1.2}],0:[{x:2.85,z:7.35,w:.95,h:2.15,door:1},{x:4.6,z:9.2,w:1.15,h:1.35},{x:6.75,z:9.2,w:.95,h:1.35},{x:.9,z:9.2,w:1,h:1.35}]}] // by wall, then by floor
const MID=10.75 // joint between ground and first floor on the walls beside the entrance

// Daylight falls off quickly behind the parapets, but the renderer lights a wall there like one outside. Whatever a kit has drawn between
// the outer line of the balconies and the ward wall is therefore painted darker, corner by corner.
// [floor, ceiling, light left on the floor at the front and at the back, light left under the ceiling at the front and at the back]
const STOREY=[[7.1,12.5,1,.95,.92,.74],...E.map((e,j)=>[e+.4,(E[j+1]??LEDGE)-.1,.97,.78,.74,.5]),[ATTIC,29.97,.97,.8,.84,.6]]
const depth=(x,y)=>min(...P.slice(0,-1).map((a,i)=>{const b=P[i+1],u=b[0]-a[0],v=b[1]-a[1],t=sat(((x-a[0])*u+(y-a[1])*v)/(u*u+v*v));return hypot(x-a[0]-u*t,y-a[1]-v*t)}))
function dusk(k,site){
 const ring=[...P,...shift(Q,-.24).reverse()]
 for(const b of k.all)for(let v=0;v<b.n;v++){
  const c=v*4,z=b.pos[v*3+1],id=b.tint[c+3]&63;if(z<7.1||z>29.98||b!==k.glassB&&(id===MAT.glow||id===MAT.lamp))continue
  const x=b.pos[v*3],y=-b.pos[v*3+2],s=STOREY.find(s=>z>s[0]-.03&&z<s[1]+.03);if(!s||x>17.6&&y<-35.45||!site.inside(ring,x,y))continue
  const d=depth(x,y);if(d<.15)continue;const t=sat(d/3.3),q=Math.sqrt(mix(mix(s[2],s[3],t),mix(s[4],s[5],t),sat((z-s[0])/(s[1]-s[0]))));for(let i=0;i<3;i++)b.tint[c+i]*=q
 }
}

// Beam that holds a balcony, w wide with its middle at x. ARM lists [distance from the front, how far its underside hangs below z]: it grows deeper towards the wall.
const ARM=[[.18,.44],[1.7,.46],[2.7,.62],[3.42,.65]]
const arm=(k,x,w,z,P)=>k.one(()=>{const a=x-w/2,b=x+w/2,[y0,d0]=P[0];k.face([[a,y0,z-d0],[b,y0,z-d0],[b,y0,z],[a,y0,z]])
 P.slice(1).forEach(([v,e],i)=>{const [y,d]=P[i];k.face([[a,v,z-e],[a,y,z-d],[a,y,z],[a,v,z]]);k.face([[b,y,z-d],[b,v,z-e],[b,v,z],[b,y,z]]);k.face([[a,v,z-e],[b,v,z-e],[b,y,z-d],[a,y,z-d]])})})

// ================================================================ construction: concrete frame, then brick
function structure({Kit,engine,detail,site}){
 const k=new Kit({name:'central structure',seed:31,detail,style:'grow',painted:[1931]}),B=i=>.02+.095*i,r=()=>k.rand()*.025,CON='#a7a296'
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
 // stair and lift core climbs just ahead of the floors, each storey on the finished one
 k.mat('concrete',CON)
 for(let i=0;i<7;i++){const z0=i?FL[i]:7,z1=i<6?FL[i+1]:30.05,x0=12.95;k.piece({birth:.095*i},()=>{for(const [a,b,c,d] of [[x0,-2.3,15.65,-2.1],[x0,1.5,15.65,1.7],[x0,-2.1,x0+.2,1.5],[15.45,-2.1,15.65,1.5]])k.box(a,b,z0,c,d,z1,'b')})}
 const low=(rear,i)=>rear?RF[i]:i===7?30.28:FL[i]
 for(let i=0;i<7;i++){
  parts.forEach((q,n)=>{const top=low(n===4,i)-.07,r=i===1&&n<2?q.map(p=>p===I(21)?[12.4,-9.3]:p===I(22)?[20.2,-25]:p):q;k.piece({birth:B(i)+n*.012},()=>k.prism(r,top-.16,top,{bottom:true}))})
  if(i===6)for(let n=0;n<5;n++)k.piece({birth:.68+n*.02},()=>k.prism(parts[n],30.025,30.2,{bottom:true}))
  // the first floor is cut back around the hall: there one looks on the heads of the columns and beams below. The film looks down on the next two storeys before their slabs come
  col.forEach(([x,y,rear,hall],n)=>{if(i===1&&hall)return;const top=low(rear,i)-.07,zt=i===6?30.05:!i&&hall?FL[2]-.23:low(rear,i+1)-.23,s=.18-.008*i,b=B(i)+.015+r();k.piece({birth:b},()=>k.box(x-s,y-s,top,x+s,y+s,zt,i?'bt':'b'))
   // starter bars wait above each floor for the next lift of columns
   if(i<6)k.use('rust','#6b4a38',()=>k.fine(()=>k.piece({birth:b+.03},()=>{for(const [p,q] of [[-1,-1],[1,-1],[1,1],[-1,1]])k.box(x+p*.105-.011,y+q*.105-.011,zt,x+p*.105+.011,y+q*.105+.011,zt+.95,'bt')}),.6))})
  tie.forEach(([a,b])=>{const A=col[a],C=col[b],L=hypot(A[0]-C[0],A[1]-C[1]);if(!i&&(A[3]||C[3])||L>7.5||L<1)return;const zt=i===6?30.07:low(A[2]&&C[2],i+1)-.21;k.piece({birth:B(i)+.06+r()},()=>run(k,A,C,L=>k.box(.15,-.14,zt-.42,L-.15,.14,zt,i>2?'lrt':'lr')))})
 }
 // cantilevers and slabs of the verandahs follow each floor
 const pv=shift(P,-.14),fl=[...E,LEDGE+.56]
 fl.forEach((e,j)=>{
  const b=j===4?.76:B(j+2)+.064,lo=j===4?26.12:e-.5,bare=ARM.map(([y,d],i)=>[i===3?3.45:y+.02,d-.03])
  run(k,P[2],P[3],()=>BAY.forEach((x,n)=>k.piece({birth:b+(5-n)*.008},()=>arm(k,min(16.45,max(.15,x)),.28,lo+.41,bare))))
  run(k,P[3],P[4],()=>[3.2,5.9,8.3].forEach((x,n)=>k.piece({birth:b+n*.008},()=>arm(k,x,.28,lo+.41,bare))))
  const front=j===4?[[14.32,G+.14],[X1-.05,G+.14]]:[pv[4],[X1-.05,F+.1]],rg=[[pv[2],pv[3],Q[2],Q[1]],[pv[3],...front,Q[2]],[pv[0],pv[1],pv[2],Q[1],Q[0]]]
  rg.forEach((q,n)=>k.piece({birth:b+.02+n*.012},()=>k.prism(q,lo+.42,j===4?ATTIC-.03:e+.37,{bottom:true})))
 })
 // brick panels between the columns, a storey behind the frame. Courses come from the block texture at brick scale.
 // Their openings are 2 cm wider all round than the finished ones, so that no brick lies in the plane of a plastered reveal; for the same reason
 // the joints lie 3 cm below the floors. An opening that begins or ends with its panel goes on in the next one: no sill or head there.
 // c0 and c1: the mitre of outer and inner skin at a corner of the building. end: l and r, the sides that stay free: at the door, and at a corner until the next wall comes.
 const brick=(x0,z0,x1,z1,open,birth,c0=0,c1=0,end='')=>k.piece({birth},()=>{const b=k.solid,n=b.n,y=.022,d=.235,u=x0+y*c0,v=x1-y*c1,p=x0+d*c0,q=x1-d*c1
  open=open.map(o=>{const z=o.z-(o.z>z0+.001?.02:.1);return {...o,x:o.x-.02,z,w:o.w+.04,h:o.z+o.h+.02-z}}).sort((a,b)=>a.x-b.x);if(z0>7)z0-=.032;if(z1<29.9)z1-=.032
  k.use('ashlar','#80726a',()=>{k.wall(u,z0,v,z1,open,{y,reveal:false,runs:0});k.frame(q,d,0,180,()=>k.wall(0,z0,q-p,z1,open.map(o=>({...o,x:q-o.x-o.w})),{reveal:false,runs:0}));if(end.includes('l'))k.face([[p,d,z0],[u,y,z0],[u,y,z1],[p,d,z1]]);if(end.includes('r'))k.face([[v,y,z0],[q,d,z0],[q,d,z1],[v,y,z1]])
   let m=u,w=p;const top=(e,f)=>k.face([[m,y,z1],[e,y,z1],[f,d,z1],[w,d,z1]])
   for(const o of open){const a=o.x,e=a+o.w,c=max(z0,o.z),t=min(z1,o.z+o.h);k.face([[a,y,c],[a,d,c],[a,d,t],[a,y,t]]);k.face([[e,d,c],[e,y,c],[e,y,t],[e,d,t]]);if(c>z0)k.face([[a,d,c],[a,y,c],[e,y,c],[e,d,c]]);if(t<z1)k.face([[a,y,t],[a,d,t],[e,d,t],[e,y,t]]);else{top(a,a);m=w=e}}
   top(v,q)});for(let i=n;i<b.n;i++){b.uv[i*2]*=5;b.uv[i*2+1]*=7.5}})
 const lay=i=>.3+.083*i
 const ring=[[[X1,G],[X2,G]],...FACES.map(f=>[f.a,f.b]),...wards],bend=p=>{const near=(a,b)=>hypot(a[0]-b[0],a[1]-b[1])<.01,f=ring.find(w=>near(w[1],p)),g=ring.find(w=>near(w[0],p));return f&&g?mitre(f[0],p,g[1]):0}
 run(k,[X1,G],[X2,G],L=>{for(let i=0;i<7;i++)[0,1.6,3.3,4.9,L].reduce((a,b,n)=>{brick(a,GZ[i],b,GZ[i+1],GABLE.filter(o=>o.i===i&&o.x>=a&&o.x<b),lay(i)+n*.008,n>1?0:bend([X1,G]),b<L?0:bend([X2,G]),n>1?'':'l');return b})})
 FACES.forEach(f=>run(k,f.a,f.b,L=>{for(let i=0;i<f.top;i++)panels(f,L,i).forEach(([a,b,o],n,{length})=>brick(a,i?(f.F||FL)[i]:7,b,topOf(f,i)-(topOf(f,i)===TOP?.003:0),o,lay(min(6.6,i))+n*.006,n?0:bend(f.a),n<length-1?0:bend(f.b),n?'':'l'))}))
 wards.forEach(([a,b,D],w)=>run(k,a,b,L=>{const c0=bend(a),c1=bend(b);for(let i=0;i<7;i++){const side=w!==1,z0=i===1&&side?MID:i?FL[i]:7,z1=i===6?30.02:!i&&side?MID:FL[i+1],O=i>1?D.map(([x,d])=>({x:x-d/2,z:z0,w:d,h:i===6?2.05:2.6})):LOW[w][i]||[],cut=[0,...D.slice(1).map((d,n)=>(d[0]+D[n][0])/2),L];if(w===1&&i<2){const o=[-1,1].flatMap(s=>{const c=DOOR+s*3.3;return i?[{x:c-1.42,z:z0,w:2.84,h:.6},{x:c-1.32,z:11.55,w:2.64,h:.76}]:[{x:c-1.42,z:8.7,w:2.84,h:z1-8.7}]});brick(0,z0,DOOR-1.1,z1,o.slice(0,o.length/2),lay(i),c0,0,'lr');brick(DOOR+1.1,z0,L,z1,o.slice(o.length/2),lay(i),0,c1,'l');continue}if(i<2){brick(0,z0,L,z1,O,lay(i),c0,c1,'l');continue}cut.reduce((p,q)=>{brick(p,z0,q,z1,O.filter(o=>o.x>p&&o.x<q),lay(i)+p*.002,p?0:c0,q<L?0:c1,p?'':'l');return q})}}))
 // the slim tower goes up with landings of its own
 STAIR.forEach((a,s)=>run(k,a,STAIR[(s+1)%4],L=>{const c=mitre(STAIR[(s+3)%4],a,STAIR[(s+1)%4]),e=mitre(a,STAIR[(s+1)%4],STAIR[(s+2)%4]);for(let i=0;i<8;i++)brick(0,LAND[i],L,min(STAIRTOP-.05,LAND[i+1]),s?[]:landing(i),.27+.062*i+s*.006,c,e,['lr','r','r',''][s])}))
 for(let i=1;i<9;i++)k.piece({birth:.24+.062*i},()=>k.prism(shift(STAIR,-.12,true),(i<8?LAND[i]:STAIRTOP-.06)-.16,(i<8?LAND[i]:STAIRTOP-.06)-.02,{bottom:true}))
 return k.build(engine)
}

// ================================================================ joinery and small parts
// Painted timber casement of 1932. open lists the leaves that stand open as [hinge side, degrees], -1 = hinged on the left jamb. top: height of the light above.
function casement(k,x,z,w,h,{leaves=2,cols=1,rows=4,top=0,topRows=2,topCols=cols,tilt=0,y=.05,open=[],colour=TRIM,...o}={}){
 const L=open.find(a=>a[0]<0),R=open.find(a=>a[0]>0),A=Array.from({length:leaves},(_,i)=>!i&&L?L[1]:i===leaves-1&&R?R[1]:0)
 FU.casement(k,x,z,w,h,{y,leaves,cols,rows,open:A,hands:leaves>1?undefined:[R?-1:1],transom:top?1-top/h:0,topRows,topCols,top:tilt,colour,sill:0,...o})
}
// One leaf swung out about its hinge (side -1 = hinged on the left jamb). Its panes stay empty: glass here is opaque,
// and an open leaf shows the wall behind it. iron: rod bolts with their knobs on the inner face, and a stay from the sill.
function leaf(k,x,y,z,w,h,side,deg,cols,rows,colour=TRIM,iron=false){
 k.frame(x,y,0,side<0?-deg:180+deg,()=>{const t=.019,s=.05,f=.07,q=-side,o=q*t // o: inner face
  k.use('paint',colour,()=>{k.box(0,-t,z,s,t,z+h,'');k.box(w-s,-t,z,w,t,z+h,'');k.box(s,-t,z,w-s,t,z+f,'lr');k.box(s,-t,z+h-s,w-s,t,z+h,'lr')
   k.fine(()=>{const a=z+f,b=z+h-s;for(let c=1;c<cols;c++)k.box(s+(w-2*s)*c/cols-.012,-.013,a,s+(w-2*s)*c/cols+.012,.013,b,'bt');for(let j=1;j<rows;j++){const v=a+(b-a)*j/rows;k.box(s,-.0135,v-.012,w-s,.0135,v+.012,'lr')}})})
  if(iron)k.use('iron',IRON,()=>k.fine(()=>{const a=w-s/2,rod=(v0,v1)=>k.tube([[a,o+q*.017,v0],[a,o+q*.017,v1]],.0065,5),knob=(v,e=.026)=>k.box(a-.016,min(o,o+q*.03),v-e,a+.016,max(o,o+q*.03),v+e,'')
   rod(z+h*.47,z+h-.015);knob(z+h-.03);knob(z+h*.79,.02);knob(z+h*.48,.035);k.box(a-.045,min(o+q*.02,o+q*.034),z+h*.47,a+.01,max(o+q*.02,o+q*.034),z+h*.47+.016,'');rod(z+.015,z+h*.115);knob(z+.04);knob(z+h*.11,.03)
   for(const v of [z+h*.12,z+h*.88])k.cylinder(-.002,-t-.004,v-.045,v+.045,.009,.009,6)}))})
 if(iron){const c=cos(deg*PI/180),n=sin(deg*PI/180),e=-side;k.fine(()=>k.use('iron',IRON,()=>{k.tube([[x+e*.2,y-.01,z+.012],[x+e*.26*c,y-.26*n,z+.035]],.008,5);k.box(x+e*.2-.014,y-.03,z-.012,x+e*.2+.014,y+.01,z+.03,'k')}))}
}
// Moulded hood and thick sill of the 1932 windows, their ends returned to the wall. y0: how far the sill reaches into the reveal.
const hood=(k,x,z,w,o=.13)=>k.one(()=>k.sweep([[0,0],[.05,.004],[.06,.03],[.1,.045],[.14,.05],[.15,.075],[.14,.115],[.11,.135],[0,.155]],[[x-o,0],[x+w+o,0]],z))
const sill=(k,x,z,w,y0=.06)=>k.one(()=>k.sweep([[0,-.15],[.06,-.145],[.075,-.1],[.13,-.09],[.145,-.07],[.145,-.03],[.13,-.008],[-y0,.012]],[[x-.12,0],[x+w+.12,0]],z))
// Cast-iron rain pipe, standing off the wall: a socket with a ring and two ears on every length. far: a lighter one for walls that are only seen from a distance.
const castPipe=(k,x,z0,z1,{y=-.12,r=.05,step=1.62,colour='#c3beb1',from=z0+.9,far=false}={})=>k.one(()=>k.use('iron',colour,()=>{const n=far?6:8,ring=(a,b,q)=>k.cylinder(x,y,a,b,q,q,n);k.tube([[x,y,z1],[x,y,z0]],r,n);for(let z=from;z<z1-.1;z+=step){ring(z-.05,z+.06,r+.016);k.box(x-r-.075,y+.02,z-.025,x+r+.075,0,z+.045,'k')
 if(!far)k.fine(()=>{ring(z+.035,z+.07,r+.026);for(const s of [-1,1])k.box(x+s*(r+.05)-.02,y-.02,z-.015,x+s*(r+.05)+.02,y+.02,z+.035,'k')},.5)}}))
// Low bowed guard across the foot of a tall window.
const guard=(k,x,z,w)=>k.use('iron','#e6e2d6',()=>k.fine(()=>{const n=6,bow=t=>-.035-.12*sin(PI*t),pt=(t,h)=>[x+.02+(w-.04)*t,bow(t),z+h];for(const [h,up] of [[.24,0],[.36,.01],[.48,.03],[.6,.07]])k.tube(Array.from({length:n+1},(_,i)=>pt(i/n,h+up*sin(PI*i/n))),.0125,5);for(const t of [.03,.35,.65,.97])k.tube([pt(t,.2),pt(t,.6+.07*sin(PI*t))],.0125,5)
 for(const s of [0,1])for(const h of [.26,.58])k.tube([pt(s,h),[x+(s?w-.02:.02),.04,z+h]],.011,4)}))
// Pair of glazed doors from ward to verandah, two leaves on each side: panel below, small panes above, a light with bars over all of it.
// open lists leaves that stand out on the verandah: [number from the left, degrees]. The lamp of the war years hangs before one of these doors and lights
// panes of its own at a depth of .138 (src/film/shots.js): the glass has to stay just behind that, the bars just before it.
function wardDoor(k,x,z,w,h,v0,{n=4,y=.106,fan=.42,open=[],colour='#d8d2c3'}={}){
 k.one(()=>{const f=.065,d=.09,x1=x+w,zt=z+h-fan-.06,W=(w-f*2)/n,seed=k.rand(),g=k.behind(x,w,v0,'ward'),st=.055,pl=.63
  // one leaf: u from its hinge, v up; the panes lie 2 cm behind the face
  const lf=(u0,H,see)=>{const q=(a,b,c,e,o=0)=>k.face([[a,o,b],[c,o,b],[c,o,e],[a,o,e]]),a=u0+.004,b=u0+W-.004,p=a+st,r=b-st,t=see?.04:.02
   q(a,.0,p,H);q(r,0,b,H);q(p,0,r,.13);q(p,pl,r,pl+.07);q(p,H-.07,r,H);q(p,.13,r,pl,.012);k.face([[p,.012,.13],[r,.012,.13],[r,0,.13],[p,0,.13]])
   for(const [v0,v1] of [[pl+.07,H-.07]]){k.face([[p,0,v0],[p,t,v0],[p,t,v1],[p,0,v1]]);k.face([[r,t,v0],[r,0,v0],[r,0,v1],[r,t,v1]]);k.face([[p,0,v1],[p,t,v1],[r,t,v1],[r,0,v1]]);k.face([[p,t,v0],[p,0,v0],[r,0,v0],[r,t,v0]])
    for(let j=1;j<3;j++){const v=v0+(v1-v0)*j/3;q(p,v-.012,r,v+.012,.005);k.face(see?[[r,.005,v-.012],[p,.005,v-.012],[p,.005,v+.012],[r,.005,v+.012]]:[[p,.005,v+.012],[r,.005,v+.012],[r,t,v+.012],[p,t,v+.012]])}}
   if(see){const e=pl+.07;k.face([[b,.04,0],[a,.04,0],[a,.04,e],[b,.04,e]]);for(const [m,l] of [[a,p],[r,b]])k.face([[l,.04,e],[m,.04,e],[m,.04,H],[l,.04,H]]);k.face([[r,.04,H-.07],[p,.04,H-.07],[p,.04,H],[r,.04,H]]);k.face([[b,0,0],[b,.04,0],[b,.04,H],[b,0,H]]);k.face([[a,.04,0],[a,0,0],[a,0,H],[a,.04,H]])}}
  k.use('paint',colour,()=>{k.box(x,y,z,x+f,y+d,z+h,'kbt');k.box(x1-f,y,z,x1,y+d,z+h,'kbt');k.box(x+f,y,z+h-.055,x1-f,y+d,z+h,'klrt');k.box(x+f,y-.012,zt,x1-f,y+d,zt+.06,'klr')
   k.fine(()=>{const out=open.map(o=>o[0]);for(let i=0;i<n;i++)if(!out.includes(i))k.frame(x+f+W*i,y+.02,z+.01,0,()=>lf(0,zt-z-.012));for(let i=1;i<n;i++){const q=x+f+W*i;k.box(q-.012,y+.02,zt+.06,q+.012,y+.045,z+h-.055,'kbt')}k.box(x+f,y+.022,zt+.06+fan*.42,x1-f,y+.045,zt+.08+fan*.42,'klr')})
   for(const [i,deg] of open){const side=i%2?-1:1;k.frame(x+f+W*(i+(side<0?1:0)),y+.02,z+.01,side>0?-deg:deg,()=>lf(side>0?0:-W,zt-z-.012,true))}})
  k.fine(()=>k.use('chrome','#8d7a4e',()=>{for(let i=1;i<n;i+=2)if(!open.some(o=>o[0]===i))k.box(x+f+W*i+.018,y-.03,z+1,x+f+W*i+.036,y+.02,z+1.15,'k')}),.5)
  k.glass(x+f,z+pl,x1-f,z+h-.05,{y:y+.041,type:'ward',seed,...g})})
}
// Bamboo roller blind: a roll at the head, and slats when it is let down. flare pushes the foot outwards.
function blind(k,x0,x1,z1,z0,{y=.12,flare=0,seed=0}={}){
 k.one(()=>{const h=z1-z0,R=h>.8?.045:.085;k.use('bamboo','#716857',()=>{k.tube([[x0,y,z1-R],[x1,y,z1-R]],R,8);for(const s of [-1,1])k.face(Array.from({length:8},(_,i)=>[s<0?x0:x1,y+s*R*sin(PI*i/4),z1-R-R*cos(PI*i/4)]));if(h<.3)return
  const n=ceil(h/(k.detail<.5?.2:.055)),at=t=>y-flare*t*t,part=Array.from({length:flare?4:1},(_,i,m=flare?4:1)=>[i/m,(i+1)/m]);for(let i=0;i<n;i++){const a=i/n,b=(i+1)/n,q=((i*37+seed*11)%7)/7;k.use('bamboo',q<.3?'#6c6454':q<.62?'#787060':'#857c69',()=>k.face([[x0,at(b)-.004,z1-h*b],[x1,at(b)-.004,z1-h*b],[x1,at(a),z1-h*a+.004],[x0,at(a),z1-h*a+.004]]))}
  k.use('bamboo','#625a4a',()=>part.forEach(([a,b])=>k.face([[x1,at(b)+.002,z1-h*b],[x0,at(b)+.002,z1-h*b],[x0,at(a)+.002,z1-h*a],[x1,at(a)+.002,z1-h*a]]))) // the inner side and the tapes hang in the same curve
  k.tube([[x0-.05,at(1),z0],[x1+.05,at(1),z0]],.022,6)
  k.use('cloth','#8d8676',()=>k.fine(()=>{for(const q of [.12,.5,.88]){const x=x0+(x1-x0)*q;part.forEach(([a,b])=>k.face([[x-.01,at(b)-.012,z1-h*b],[x+.01,at(b)-.012,z1-h*b],[x+.01,at(a)-.012,z1-h*a],[x-.01,at(a)-.012,z1-h*a]]))}}))})})
}
// Pair of goosenecks that carry the rails: each stands in an iron shoe on the face of the parapet, leans out round the coping and comes back to the upper rail.
// From the street one of them is a picture point wide; a pale grey would sparkle there before the dark balconies.
const hooks=(k,x,z)=>{for(const q of [x-.125,x+.125]){k.use('iron','#837f76',()=>k.fine(()=>k.tube([[q,-.045,z-.25],[q,-.1,z-.1],[q,-.125,z+.05],[q,-.1,z+.18],[q,-.02,z+.285],[q,.1,z+.312]],.021,6)))
 k.use('iron','#57534b',()=>{k.box(q-.03,-.075,z-.31,q+.03,-.012,z-.19,'k');k.fine(()=>k.box(q-.045,-.012,z-.34,q+.045,0,z-.15,'k'),.5)})}}
// Blind rolled up in its canvas sleeve under the soffit: flat-sided, a little crooked, with straps, and two cords tied to the rail below.
const rolled=(k,x0,x1,z,{y=.16,h=.2,slope=.05,rail}={})=>k.one(()=>{const P=[[-.03,-1],[.03,-1],[.065,-.62],[.07,-.2],[.035,0],[-.035,0],[-.07,-.2],[-.065,-.62]],at=(x,[a,b])=>[x,y-a,z-slope*(x-x0)/(x1-x0)+b*h],n=P.length
 k.use('cloth','#85775f',()=>{for(let i=0;i<n;i++)k.face([at(x0,P[i]),at(x1,P[i]),at(x1,P[(i+1)%n]),at(x0,P[(i+1)%n])]);k.face(P.map(q=>at(x0,q)));k.face(P.map(q=>at(x1,q)).reverse())})
 k.use('cloth','#aaa28f',()=>k.fine(()=>{for(const t of [.08,.5,.92]){const u=x0+(x1-x0)*t,q=P.map(([a,b])=>[a*1.1,b*1.02+.01]);for(let i=0;i<n;i++)k.face([at(u-.018,q[i]),at(u+.018,q[i]),at(u+.018,q[(i+1)%n]),at(u-.018,q[(i+1)%n])])}}))
 if(rail)k.use('cloth','#5d574a',()=>k.fine(()=>{for(const t of [.3,.36]){const u=x0+(x1-x0)*t;k.tube([[u+(t<.33?-.13:.13),y+.02,z-slope*t-.06],[x0+(x1-x0)*.33,.1,rail]],.007,3)}}))})
// Boarded screen between two wards' stretches of verandah, a round window with bars at eye level. x along the balcony, z the floor, y0-y1 its depth.
const screen=(k,x,z,{y0=.32,y1=3.3,R=.29,yc=1.5,zc=1.6,colour='#d9d4c6'}={})=>k.one(()=>k.frame(x,0,z,0,()=>k.use('paint',colour,()=>{
 const n=k.detail<.5?8:16,H=.42,t=.016,ring=(rad,i)=>{const a=2*PI*i/n;return [yc+rad*cos(a),zc+rad*sin(a)]},sq=i=>{const a=2*PI*i/n,c=cos(a),s=sin(a),m=H/max(abs(c),abs(s));return [yc+m*c,zc+m*s]}
 for(const s of [-1,1]){const q=(o,...P)=>k.face((s<0?P.reverse():P).map(([y,v])=>[s*o,y,v])),R4=(a,b,c,e)=>q(t,[a,b],[c,b],[c,e],[a,e])
  R4(y0,.12,y1,1.02);R4(y0,1.05,yc-H,2.12);R4(yc+H,1.05,y1,2.12);R4(yc-H,1.05,yc+H,zc-H);R4(yc-H,zc+H,yc+H,2.12)
  for(let i=0;i<n;i++){q(t,ring(R,i),sq(i),sq(i+1),ring(R,i+1));q(t+.022,ring(R-.02,i),ring(R+.045,i),ring(R+.045,i+1),ring(R-.02,i+1));const [a,b]=[ring(R+.045,i),ring(R+.045,i+1)];k.face(s>0?[[t,...a],[t,...b],[t+.022,...b],[t+.022,...a]]:[[-t,...b],[-t,...a],[-t-.022,...a],[-t-.022,...b]])}}
 for(let i=0;i<n;i++){const [a,b]=[ring(R-.02,i),ring(R-.02,i+1)];k.face([[-t-.022,...a],[t+.022,...a],[t+.022,...b],[-t-.022,...b]])}
 k.box(-.014,yc-.013,zc-R,.014,yc+.013,zc+R,'bt');k.box(-.013,yc-R,zc-.013,.013,yc+R,zc+.013,'fk')
 for(const y of [y0,(y0+yc-H)/2+.1,yc+H+.02,y1-.07])k.box(-.03,y,y===y0||y===y1-.07?0:.12,.03,y+.07,2.12,'bt')
 k.box(-.034,y0,2.12,.034,y1,2.2,'');k.box(-.027,y0+.07,1,.027,y1-.07,1.07,'fk');k.box(-.027,y0+.07,.1,.027,y1-.07,.22,'fk')})))
// Glazed timber front that closes one bay of a balcony: n tall lights over a row of small ones, a black fastener at the head of each.
const winter=(k,a,b,z0,z1,n,v0)=>k.one(()=>{const w=(b-a-.08)/n,m=z0+.37,e=z1-.1
 k.use('paint',TRIM,()=>{k.box(a-.02,-.03,z0,b+.02,.13,z0+.05,'k');k.box(a,-.012,e,b,.11,z1,'k');k.box(a,-.012,m-.045,b,.1,m+.045,'klr');for(let i=0;i<=n;i++)k.box(a+w*i,0,z0+.05,a+w*i+.08,.1,e,'kbt')
  k.fine(()=>{for(let i=0;i<n;i++){const p=a+w*i+.08,q=a+w*(i+1);for(const [u,v] of [[z0+.05,m-.045],[m+.045,e]]){k.box(p,.03,u,p+.035,.075,v,'kblt');k.box(q-.035,.03,u,q,.075,v,'kbrt');k.box(p+.035,.03,v-.04,q-.035,.075,v,'klrt');k.box(p+.035,.03,u,q-.035,.075,u+.045,'klrb')}k.box(p+.035,.045,m+.62,q-.035,.07,m+.64,'klr')}})})
 k.fine(()=>k.use('iron',IRON,()=>{for(let i=0;i<n;i++){const x=a+w*(i+.5)+.04;k.box(x-.022,.008,e-.055,x+.022,.03,e-.005,'k');if(i%2)k.box(x-.05,.012,m+.05,x+.05,.03,m+.068,'k')}}),.5)
 k.glass(a+.05,z0+.03,b-.05,z1-.08,{y:.066,type:'old',v0})})
// Sheet or blanket hung over the upper rail to air: z = top of the rail, a and b how far it hangs down outside and inside.
// A long one is drawn over the coping, whose top lies .32 below the rail; band: colour of the stripes near its hem.
const airing=(k,x,w,z,a,b,c,band)=>k.one(()=>{const n=max(4,round(w/.095)),top=z-.32,X=i=>x+w*i/n+(i%n?.014*sin(i*1.7+x):0),fold=i=>abs(.6*sin(i*2.1+x*3)+.4*sin(i*1.27+x*7))
 const side=(s,l)=>{const far=l>.4,m=.1+s*.136,L=[[.1,z+.022],[.1+s*.034,z-.008],...far?[[m-s*.012,top+.014],[m,top-.045]]:[],[far?m+s*.004:.1+s*.044,z-l]],q=(i,j)=>[X(i),L[j][0]+s*(j?fold(i)*(j===1?.012:far?.03:.05):0),L[j][1]+(j===L.length-1?(far?.02:.028)*sin(i*1.9+x*5)-(far?.05:.09)*sin(x*9)*i/n:0)]
  k.use('cloth',c,()=>{for(let i=0;i<n;i++)for(let j=0;j<L.length-1;j++){const A=q(i,j+1),B=q(i+1,j+1),C=q(i+1,j),D=q(i,j);k.face(s<0?[A,B,C,D]:[B,A,D,C]);if(j===1&&s>0)k.face([B,C,D,A])}})
  if(band&&s<0)k.use('cloth',band,()=>k.fine(()=>{const j=L.length-1,at=(i,h)=>{const A=q(i,j),D=q(i,j-1),t=h/(D[2]-A[2]);return [mix(A[0],D[0],t),mix(A[1],D[1],t)-.004,mix(A[2],D[2],t)]};for(const [u,v] of [[.05,.075],[.09,.1]])for(let i=0;i<n;i++)k.face([at(i,u),at(i+1,u),at(i+1,v),at(i,v)])}))}
 side(-1,a);side(1,b)}) // through the open ends of the fold one sees the outer side of the inner flap
// Slack cable clipped to a wall between two points.
const cable=(k,a,b,sag=.12,c='#4d4943',R=.009)=>k.fine(()=>k.use('rubber',c,()=>k.tube(Array.from({length:7},(_,i)=>{const t=i/6;return a.map((v,n)=>mix(v,b[n],t)-(n===2?sag*4*t*(1-t):0))}),R,4)),.5)
// Same surface at another scale: everything drawn by fn gets its texture coordinates multiplied.
function retile(k,su,sv,fn){const L=[k.solid,k.fineB].map(b=>[b,b.n]);fn();for(const [b,n] of L)for(let i=n;i<b.n;i++){b.uv[i*2]*=su;b.uv[i*2+1]*=sv}}
// Moulding that follows a line on the wall: pts are [u,h,normal u,normal h], profile is [offset,out].
function trim(k,pts,prof){k.one(()=>{for(let i=0;i<pts.length-1;i++)for(let s=0;s<prof.length-1;s++){const q=(p,[o,y])=>[p[0]+p[2]*o,-y,p[1]+p[3]*o],a=pts[i],b=pts[i+1];k.face([q(a,prof[s]),q(b,prof[s]),q(b,prof[s+1]),q(a,prof[s+1])])}})}
// Moulding along a slope in the wall plane, cut upright at both ends. Profile is [out,up].
function rake(k,u0,h0,u1,h1,prof){
 const A=([o,v])=>[u0,-o,h0+v],B=([o,v])=>[u1,-o,h1+v];k.one(()=>{let v=0;const L=hypot(u1-u0,h1-h0);for(let i=0;i<prof.length-1;i++){const a=prof[i],b=prof[i+1],H=hypot(b[0]-a[0],b[1]-a[1]);k.face([A(a),B(a),B(b),A(b)],{uv:[[0,v],[L,v],[L,v+H],[0,v+H]]});v+=H}k.face(prof.map(A));k.face(prof.map(B).reverse())})
}
// Moulding along a path, mitred like kit.sweep, but coloured by run and by member: colour(segment,member); damp(segment,member) says how much dirt collects there, 0-1.
function runs(k,prof,path,z,colour,damp){k.one(()=>{const o=prof.map(([d])=>shift(path,d)),t=k.tn;let u=0;for(let s=0;s<path.length-1;s++){const L=hypot(path[s+1][0]-path[s][0],path[s+1][1]-path[s][1]);let v=0;for(let i=0;i<prof.length-1;i++){const h=hypot(prof[i+1][0]-prof[i][0],prof[i+1][1]-prof[i][1]),a=o[i],b=o[i+1],z0=z+prof[i][1],z1=z+prof[i+1][1];k.mat(null,colour(s,i));k.face([[...a[s],z0],[...a[s+1],z0],[...b[s+1],z1],[...b[s],z1]],{uv:[[u,v],[u+L,v],[u+L,v+h],[u,v+h]],soil:damp&&Array(4).fill(damp(s,i))});v+=h}u+=L}
 const e=path.length-1;for(const n of [0,e]){const q=prof.map(([,h],i)=>[...o[i][n],z+h]);k.mat(null,colour(n?e-1:0,0));k.face(n?[q[0],...q.slice(1).reverse()]:q)}k.tn=t})} // both ends look outwards
// Round moulding facing out of the wall. Profile runs from the centre outwards as [radius,out].
function roundel(k,u,h,prof,n=32){k.one(()=>{for(let s=0;s<prof.length-1;s++)for(let i=0;i<n;i++){const [r0,o0]=prof[s],[r1,o1]=prof[s+1],a=2*PI*i/n,b=2*PI*(i+1)/n,q=(r,o,t)=>[u+r*cos(t),-o,h+r*sin(t)];if(r0<1e-4)k.face([q(0,o0,0),q(r1,o1,a),q(r1,o1,b)]);else k.face([q(r0,o0,a),q(r1,o1,a),q(r1,o1,b),q(r0,o0,b)])}})}

// ================================================================ plaster, balconies, windows, roofs
const COVE=[[-.22,-.09],[-.22,-.42],[.05,-.42],[.06,-.385],[.12,-.36],[.2,-.3],[.26,-.24],[.29,-.235],[.29,-.2],[.35,-.15],[.385,-.12],[.385,-.085],[.36,-.08],[.36,-.06],[.42,-.055],[.42,-.008],[.41,0],[.1,.025],[0,.125]]
// Vent slots at the foot of the parapets: short, long, short in each bay. [start,width]
const VENTS=[[],[[.3,.42]],[[1.6,.41],[2.2,.4],[3.55,.6],[4.38,.89],[5.5,.6],[7.03,.41],[7.65,.87],[8.7,.4],[9.92,.74],[10.85,.89],[11.91,.74],[14.61,.4],[15.19,.76],[16.13,.42]],[[.37,.31],[.86,.76],[1.84,.34],[5.78,.41],[6.37,.76],[7.31,.41]],[]]
// one row of slots in the foot of the roof storey, along the garden
const SLOTS=VENTS[2].map(([x,w])=>({x,z:LEDGE+.5,w,h:.075}))
// The ledges are nearly white when new. On the garden side their undersides grew dark with damp later (see aged); the street end stayed bright.
const ledgeTone=(s,i)=>s===9||i>12?WHITE:'#dad5c9',ledgeDamp=(s,i)=>s===9?.2:i>12?.5:i>9?.9:.6
// Openings of the roof storey's parapet: a square vent with a slit beside it, over and over. [side, number, start]
const HOLES=[[2,18,1.75],[3,10,.05]],holes=s=>HOLES.filter(h=>h[0]===s).flatMap(([,n,x0])=>Array.from({length:n},(_,i)=>x0+i*.81)).flatMap(x=>[{x,z:27.86,w:.35,h:.16},{x:x+.37,z:27.89,w:.29,h:.09}])
// Casement of a plain wall; hands lists the leaves that stand open, each at an angle of its own.
const plain=(k,x,z,w,h,v0,hands,rows=3)=>casement(k,x,z,w,h,{leaves:w>.7?2:1,cols:1,rows,v0,sill:.07,sillOut:.1,simple:true,open:hands.map(q=>[q,72+k.rand()*88])})
// The casements in an opening of a plain wall; ajar: some of them stand open.
const pairs=(k,f,o,v0,ajar)=>{const u=ajar?k.rand():1;if(f.long){const w=o.w/2-.05;[o.x,o.x+o.w-w].forEach((x,n)=>plain(k,x,o.z,w,o.h,v0,u<.2||n&&u<.32?[n?1:-1]:[]))}else plain(k,o.x,o.z,o.w,o.h,v0,u<.14?[-1,1]:u<.3?[u<.22?-1:1]:[],f.w?1:3)}
// The windows toward the hill and those of the slim tower were exchanged for metal ones about 1980: they belong to the fittings, which leave when the new ones arrive.
// lent(f,i) tells which; turn(z) is their place among the fittings, together with the panes of the other walls, and swap(z) that of the new window.
const lent=(f,i)=>(f.long||f.stair)&&i>1&&i<7
const turn=z=>{const c=.658+.256*sat((31-z)/24);return c<.83?(c-.57)/1.3:.2+(c-.83)*4.7},swap=z=>max(.02,((1-turn(z))*.72-.12)/.88-.03)
// One storey of a plain wall with its windows; when = birth of wall and window for a level. The verandahs of the rear wing are cut into it.
function face(k,f,L,i,when){
 const F=f.F||FL,z0=i?F[i]:7,z1=topOf(f,i)
 panels(f,L,i).forEach(([a,b,O])=>{
  k.piece({birth:when.wall(z0)},()=>k.use('paintwall',WHITE,()=>k.wall(a,z0,b,z1,O,{depth:O[0]?.hall?.24:.14})))
  for(const o of O){if(o.hall){loggia(k,F[i],when);continue}
   if(f.long){const w=o.w/2-.05;k.piece({birth:when.wall(z0)+.01},()=>k.use('paintwall',WHITE,()=>k.box(o.x+w,.0,o.z,o.x+o.w-w,.14,o.z+o.h,'bt')))}
   if(!lent(f,i))k.piece({birth:when.glass(z0)},()=>pairs(k,f,o,F[i],f===FACES[0]))}})
 // the long side is drawn together by string courses and by thin hoods over the windows
 if((f.long||f.stair)&&i)k.piece({birth:when.wall(z0)+.02},()=>k.use('paintwall',WHITE,()=>{for(const [z,h,o] of f.long?[[z0+.33,.11,.12],[z0-.42,.11,.12],[z0+2.56,.08,.45]]:[[z0+2.56,.08,.4]])k.box(f.stair?-.4:0,-o,z,f.stair?5.3:L,0,z+h,'k')}))
}
// Verandah in the uphill end of the rear wing: a deep opening, doors at the back, and a plain parapet that swells outwards.
function loggia(k,z,when){
 const {x,w,deep:d}=LOGGIA,h=2.73,n=10,bow=(o,q=0)=>Array.from({length:n+1},(_,i)=>[x-.1+(w+.2)*i/n,-.02-o*sin(PI*i/n)-q])
 k.piece({birth:when.wall(z)},()=>{k.use('limewash','#b9b09c',()=>{k.wall(x,z,x+w,z+h,[{x:x+.7,z:z+.03,w:1.6,h:2.2},{x:x+2.9,z:z+.95,w:1,h:1.25},{x:x+4.5,z:z+.03,w:1.6,h:2.2}],{y:d,depth:.12});k.box(x-.01,.24,z,x,d,z+h,'lfkbt');k.box(x+w,.24,z,x+w+.01,d,z+h,'rfkbt')});k.use('limewash','#a39a86',()=>k.face([[x,d,z+h],[x+w,d,z+h],[x+w,.24,z+h],[x,.24,z+h]]));k.use('concrete',FLOOR,()=>k.face([[x,.0,z+.045],[x+w,.0,z+.045],[x+w,d,z+.045],[x,d,z+.045]]))
  k.use('paintwall',WHITE,()=>k.box(x+w/2-.13,.0,z+.03,x+w/2+.13,.24,z+h,'b'))})
 k.piece({birth:when.glass(z)},()=>{for(const q of [.7,4.5])casement(k,x+q,z+.05,1.6,2.17,{leaves:2,cols:2,rows:5,top:.45,topRows:1,y:d+.03,type:'ward',v0:z,colour:'#b8b19f'});casement(k,x+2.9,z+.95,1,1.25,{leaves:2,rows:3,y:d+.03,type:'ward',v0:z,colour:'#b8b19f'})})
 k.piece({birth:when.wall(z)+.03},()=>{k.use('paintwall',WHITE,()=>{k.sweep([[0,-.36],[.02,-.34],[.02,.86],[.06,.89],[.06,.98],[-.16,1],[-.16,.03]],bow(.95),z);k.prism([...bow(.95),[x+w+.1,.02],[x-.1,.02]],z-.36,z-.06,{sides:false,bottom:true,top:false})});k.use('concrete',FLOOR,()=>k.prism([...bow(.9),[x+w+.1,.03],[x-.1,.03]],z-.05,z+.03,{sides:false}))})
}
function envelope({Kit,engine,detail,site}){
 const k=new Kit({name:'central envelope',seed:32,detail,style:'show',painted:COATS}),r=()=>k.rand()*.03
 const early=z=>.02+.42*sat((z-7)/24),late=z=>.44+.38*sat((31-z)/24),glaze=z=>.56+.36*sat((31-z)/24)
 // ---- balconies
 const PB=bent(P),LP=[...PB.slice(0,-1),[18.1,F]],CP=[...PB.slice(0,-1),[17.25,F]],inP=shift(PB,-.2)
 // ledge under a storey; at the street its top reaches back to the wall, which stands behind the line of the balconies from x on
 const ledge=(e,x)=>{runs(k,COVE,LP,e,ledgeTone,ledgeDamp);k.face([[x,F,e+.125],[18.1,F,e+.125],[18.1,G,e+.125],[x,G,e+.125]])}
 const beams=(e,j)=>k.use('paintwall',j?SOFFIT:WHITE,()=>{run(k,P[2],P[3],()=>BAY.forEach(x=>{const q=min(16.4,max(.2,x));k.piece({birth:late(e)+r()},()=>arm(k,q,.32,e-.09,ARM))}));run(k,P[3],P[4],()=>[3.2,5.9,8.3].forEach(x=>k.piece({birth:late(e)+r()},()=>arm(k,x,.32,e-.09,ARM))))})
 beams(LEDGE,4)
 E.forEach((e,j)=>{
  const b=early(e)
  k.mat('paintwall',WHITE);k.piece({birth:b,style:'grow'},()=>ledge(e,X1-.02))
  stretches(P).forEach(({s,a,b:to,x0,x1,bow})=>k.piece({birth:b+.03+s*.012,style:'grow'},()=>run(k,a,to,()=>{
   const V=bow?[]:VENTS[s],O=V.flatMap(([x,w])=>(j===3?[.215]:[.205,.33]).map(z=>({x,z:e+z,w,h:.066})));k.wall(x0,e+.02,x1,e+1.335,O,{depth:.19,under:s===4?.35:.6});if(O.length)k.use('flat',DARK,()=>V.forEach(([x,w])=>k.face([[x-.02,.188,e+.17],[x+w+.02,.188,e+.17],[x+w+.02,.188,e+.43],[x-.02,.188,e+.43]])))})))
  // cement coping, cast in lengths
  k.piece({birth:b+.08,style:'grow'},()=>{k.use('concrete',CEMENT,()=>k.stained(.7,()=>k.sweep([[0,1.325],[.016,1.33],[.016,1.475],[.004,1.49],[-.196,1.49],[-.2,1.475],[-.2,1.33]],CP,e),.2))
   k.use('flat','#6f6a5f',()=>k.fine(()=>stretches(P).forEach(({s,a,b:to,x0,x1,bow})=>{if(!bow&&s>1)run(k,a,to,()=>{const n=max(1,round((x1-x0)/1.9));for(let i=1;i<n;i++){const x=x0+(x1-x0)*i/n;k.face([[x-.004,-.0185,e+1.332],[x+.004,-.0185,e+1.332],[x+.004,-.0185,e+1.474],[x-.004,-.0185,e+1.474]]);k.face([[x-.004,.0,e+1.4925],[x+.004,.0,e+1.4925],[x+.004,.19,e+1.4925],[x-.004,.19,e+1.4925]])}})}),.5))})
  k.piece({birth:b+.07,style:'grow'},()=>k.sweep([[-.2,1.33],[-.2,.38]],CP,e))
  // floor, soffit and cantilevers
  const ring=[...inP.slice(0,-1),[X1,F+.2],Q[2],Q[1],Q[0]]
  k.piece({birth:b+.05},()=>{k.use('concrete',FLOOR,()=>k.prism(ring,e+.3,e+.4,{sides:false}));k.use('paintwall',j?SOFFIT:WHITE,()=>k.prism(ring,e-.1,e,{sides:false,top:false,bottom:true}))})
  beams(e,j)
  // posts of the long run, pier at the gable, white drain spouts through the ledge
  const zt=(E[j+1]??LEDGE)-.51
  k.use('paintwall',TRIM,()=>run(k,P[2],P[3],L=>BAY.forEach((x,n)=>{const q=n===5?L-.02:n?x:.16;k.piece({birth:b+.1,style:'grow'},()=>{k.box(q-.12,.03,e+.4,q+.12,.27,zt,'bt');k.box(q-.15,0+.012,zt-.09,q+.15,.3,zt,'')})})))
  k.piece({birth:b+.1,style:'grow'},()=>{k.box(17.25,F,e+1.13,X1,G+.1,(E[j+1]??LEDGE)-.5,'b');k.box(17.25,F+.02,e+.35,X1,G+.1,e+1.13,'frbt')});k.piece({birth:b+.04},()=>k.box(X1-.02,F+.004,e+.02,X1,G+.1,e+1.14,'kbt'))
  k.use('limewash','#efe9dc',()=>k.fine(()=>{run(k,P[2],P[3],()=>[1.9,4.2,6.5,8.6,10.7,12.8,15.1].forEach(x=>k.piece({birth:late(e)},()=>k.box(x-.06,-.5,e-.05,x+.06,-.38,e+.03,'k'))));run(k,P[3],P[4],()=>[.9,2.6,4.5,6.6].forEach(x=>k.piece({birth:late(e)},()=>k.box(x-.06,-.5,e-.05,x+.06,-.38,e+.03,'k'))))}))
 })
 k.use('limewash','#efe9dc',()=>k.fine(()=>run(k,P[3],P[4],()=>[.3,2,3.2,5.9,7.7].forEach(x=>k.piece({birth:late(LEDGE)},()=>k.box(x-.06,-.5,LEDGE-.05,x+.06,-.38,LEDGE+.03,'k'))))))
 k.use('flat','#4b463d',()=>k.fine(()=>E.forEach(e=>k.piece({birth:late(e)},()=>k.box(14.62,F-.004,e+.42,14.665,F,e+.76,'kblrt')))))
 // ground pier under the street corner of the balconies
 k.mat('paintwall',WHITE);k.piece({birth:.05,style:'grow'},()=>k.box(16.7,F,7,X1,G+.35,E[0]-.5,'bt'))
 // ---- attic verandah: plain base on the ledge, parapet, slim posts, thin dark roof edge
 {const e=LEDGE,PA=bent(ATP),b=.4,far=[1,3].map(i=>-.22*mitre(...ATP.slice(i-1,i+2)));k.mat('paintwall',WHITE);k.piece({birth:b,style:'grow'},()=>ledge(e,14.16))
  // the vents of the parapet go right through; its inner skin has the same holes
  for(const {s,a,b:to,x0,x1,bow} of stretches(ATP))k.piece({birth:b+.02+s*.01,style:'grow'},()=>run(k,a,to,()=>{const O=bow?[]:holes(s),g=bow||s===2?.05:s?far[s>>1]:.05,h=bow||s===1?.05:[far[0],0,far[1],0][s],c=x1+h,S=s===2?SLOTS:[];k.wall(x0,e+.02,x1,27.7,S,{depth:.22,under:.3});k.wall(x0,27.7,x1,COPE-.02,O,{depth:.22,under:s<4?.95:.36});if(S.length)k.use('flat',DARK,()=>S.forEach(o=>k.face([[o.x-.02,.205,o.z-.03],[o.x+o.w+.02,.205,o.z-.03],[o.x+o.w+.02,.205,o.z+o.h+.03],[o.x-.02,.205,o.z+o.h+.03]])));k.frame(c,.22,0,180,()=>k.wall(0,ATTIC-.02,x1-x0+g+h,COPE-.02,O.map(o=>({...o,x:c-o.x-o.w})),{reveal:false,runs:0}))}))
  k.piece({birth:b+.05},()=>k.stained(.6,()=>k.sweep([[0,-.11],[.05,-.08],[.05,-.01],[.04,0],[-.22,0],[-.23,-.012],[-.23,-.06],[-.21,-.06]],PA,COPE),.3))
  k.piece({birth:b+.06},()=>{k.wall(X0+.02,e+.02,X1,30.2,[{x:14.8,z:COPE,w:2.2,h:1.27}],{y:G,depth:.28});k.frame(X1,G+.28,0,180,()=>k.wall(0,ATTIC,X1-14.19,30.2,[{x:X1-17,z:COPE,w:2.2,h:1.27}],{reveal:false}))})
  k.piece({birth:b+.06},()=>{k.box(14.17,G+.002,COPE,14.8,G+.48,30.2,'fbt')}) // corner pier seen from the garden
  k.piece({birth:.46},()=>{const rg=[...shift(PA,-.05),[X1,G+.05],Q[2],Q[1],Q[0]];k.use('concrete',FLOOR,()=>k.prism(rg,ATTIC-.1,ATTIC,{sides:false}));k.use('limewash',CREAM,()=>{k.prism(rg,e-.1,e,{sides:false,top:false,bottom:true});k.prism(rg,29.96,30.12,{top:false,bottom:true})})})
  k.use('paintwall',TRIM,()=>{const post=(q)=>k.piece({birth:.47,style:'grow'},()=>{k.box(q-.06,.05,COPE,q+.06,.2,29.75,'bt');k.box(q-.11,.03,29.75,q+.11,.24,29.86,'t');k.box(q-.17,.02,29.86,q+.17,.28,29.97,'t')});run(k,ATP[2],ATP[3],L=>BAY.forEach((x,n)=>post(n===5?L-.05:n?x:.14)));run(k,ATP[3],ATP[4],()=>[3.2,4.95].forEach(post))})
  k.piece({birth:.52},()=>k.use('iron','#24221f',()=>k.sweep([[-.3,-.2],[.05,-.21],[.07,-.19],[.07,-.03],[.03,0],[-.35,.01],[-.35,-.15]],PA,EAVE)))
  k.piece({birth:.54},()=>k.sweep([[0,-.26],[.31,-.21],[.36,-.17],[.38,-.16],[.38,-.02],[.36,0],[-.5,.03],[-.5,-.4]],[[14.05,G],[17.75,G]],EAVE+.06))}
 // ---- other walls
 for(const f of FACES)run(k,f.a,f.b,L=>{for(let i=0;i<f.top;i++)face(k,f,L,i,{wall:z=>late(z)+r(),glass:z=>glaze(z)+r()})})
 // ---- ward walls behind the verandahs
 wards.forEach(([a,b,D],w)=>run(k,a,b,L=>{for(let i=0;i<7;i++){
  const side=w!==1,z0=i===1&&side?MID:i?FL[i]:7,z1=i===6?30:!i&&side?MID:FL[i+1]-(i===1?.36:0),h=i===6?2.02:2.55;if(i<2){k.mat('paintwall',WHITE);if(w===1){for(const [p,q] of [[0,2.99],[13.99,L]])k.piece({birth:late(z0)},()=>k.wall(p,z0,q,z1))}else{const O=LOW[w][i]||[];k.piece({birth:late(z0)},()=>k.use('paintwall',WHITE,()=>k.wall(0,z0,L,z1,O,{depth:.16})));for(const o of O)k.piece({birth:glaze(z0)},()=>{if(o.door){
    // side door: panelled leaf with a light over it, two steps, a thin canopy on corbels
    FU.panelDoor(k,o.x,o.z,o.w,o.h,{fan:.34,colour:'#4f5d55',y:.07});const a=o.x-.22,b=o.x+o.w+.22,t=o.z+o.h+.1;k.use('concrete',CEMENT,()=>{k.box(a,-.36,7.02,b,.07,7.325,'b');k.box(a-.1,-.72,7.02,b+.1,-.36,7.215,'kb')});k.use('paintwall',WHITE,()=>k.stained(.4,()=>{k.box(a,-.66,t+.1,b,0,t+.18,'k');for(const u of [a+.1,b-.2]){k.box(u,-.46,t+.02,u+.1,0,t+.1,'kt');k.box(u,-.24,t-.1,u+.1,0,t+.02,'kt')}}))
   }else{casement(k,o.x,o.z,o.w,o.h,{leaves:2,cols:o.w>1.5?2:1,rows:4,v0:FL[i],open:o.open});sill(k,o.x,o.z,o.w);if(!i)hood(k,o.x,o.z+o.h+.01,o.w,.1)}})}
   // cement plinth, and a string that carries the entablature of the entrance on along the wall
   const parts=w===1?[[0,2.97],[14.02,L]]:w?[[0,2.6],[4.05,L]]:[[0,L]];if(!i)k.piece({birth:late(z0)+.02},()=>k.use('stucco','#9d9588',()=>k.stained(.1,()=>{for(const [p,q] of parts){k.box(p,-.035,7,q,0,7.62,'kblrt');k.face([[p,-.035,7.62],[q,-.035,7.62],[q,0,7.66],[p,0,7.66]]);if(w===2)for(const e of p?[p]:[q])k.box(e-.001,-.035,7,e+.001,0,7.64,'kbtf')}},.55)))
   else k.piece({birth:late(z0)+.02},()=>k.use('paintwall',WHITE,()=>{for(const [p,q] of w===1?parts:[[0,L]]){k.box(p,-.04,11.3,q,0,11.39,'kblr');k.box(p,-.022,11.24,q,0,11.3,'kblrt');k.face([[p,-.04,11.39],[q,-.04,11.39],[q,0,11.42],[p,0,11.42]])}}))
   continue}
  // light walls over a painted dado, a pair of glazed doors to every ward with a light over them and a step before them, louvred shutters folded back
  D.forEach(([x,d],n)=>{const p=n?(x+D[n-1][0])/2:0,q=n<D.length-1?(x+D[n+1][0])/2:L,a=x-d/2,zm=z0+.9,O=[{x:a,z:z0,w:d,h}],o=(i*3+n*5+w*2)%7;k.piece({birth:late(z0)+r()},()=>{k.use('paintwall','#dcd6c8',()=>k.wall(p,zm,q,z1-(i<6?.36:.28),O,{depth:.2,runs:0}))
    k.use('paintwall','#a6ad9d',()=>{k.wall(p,z0-.36,q,zm,O,{reveal:false,runs:0});for(const [u,v] of [[p,a],[a+d,q]])if(v-u>.04)k.box(u,-.018,zm-.018,v,0,zm+.018,'k')})})
   k.piece({birth:glaze(z0)+r()},()=>{wardDoor(k,a,z0,d,h,FL[i],{n:d>1.7?4:3,fan:i<6?.42:.3,open:o===0?[[0,96],[1,84]]:o===1?[[1,70]]:o===2&&d>1.7?[[2,100],[3,88]]:[]})
    k.use('concrete',FLOOR,()=>k.box(a-.1,-.3,z0-.36,a+d+.1,.1,z0-.17,'kb'))
    if(o>2)for(const u of [a-.6,a+d+.06])if(u>p+.02&&u+.54<q-.02)k.use('paint','#84907d',()=>k.louvre(u,z0+.03,.54,h-(i<6?.68:.36),{y:-.06,deep:.042,pitch:.11,stile:.05}))})})}}))
 // ---- slim tower at the garden end, with half-landing windows
 k.mat('paintwall',WHITE)
 STAIR.forEach((a,s)=>run(k,a,STAIR[(s+1)%4],L=>{for(let i=0;i<8;i++){const z0=LAND[i],O=s?[]:landing(i);k.piece({birth:late(z0)},()=>k.use('paintwall',WHITE,()=>k.wall(0,z0,L,min(STAIRTOP,LAND[i+1]),O,{depth:.14})));for(const o of O)k.piece({birth:late(z0)+.03},()=>{hood(k,o.x,o.z+o.h+.01,o.w,.1);sill(k,o.x,o.z,o.w)})}}))
 k.mat('paintwall',WHITE);k.piece({birth:.5},()=>{k.prism(STAIR,STAIRTOP-.2,STAIRTOP-.1);k.sweep([[0,-.16],[.08,-.12],[.08,0],[-.15,0],[-.15,-.1]],STAIR,STAIRTOP+.02,{closed:true})})
 // ---- roofs: decks with an upstand, the stair head, tank and flues
 const deck=shift(BODY.filter((_,i)=>i<9),0),rear=REAR
 k.mat('concrete','#8b857a')
 k.piece({birth:.5},()=>k.prism([...deck,[17.3,.4],[3.2,2.4],[3.2,-5],[4.85,-4.98],Q[0],Q[1],Q[2]],30.1,30.24,{sides:false}))
 k.piece({birth:.5},()=>k.prism([...shift(bent(P),-.04).slice(0,-2),[14.2,G+.3],[X1,G+.3],Q[2],Q[1],Q[0]],30.05,30.14,{sides:false}))
 k.piece({birth:.52},()=>k.prism(rear,30.1,30.24,{sides:false}))
 k.use('paintwall',WHITE,()=>{
  k.piece({birth:.54},()=>{for(const path of [[[X2,G+.05],[X2,-14.5],[21.5,-16.3],[21,-15.5],[24.3,-13.6],[23,-11.2],[19.9,-13],[17.7,-8.6],...REAR,[3.2,-5],[4.85,-4.98]]])k.sweep([[0,-.02],[.05,.02],[.05,.1],[-.2,.12],[-.2,-.55]],path,TOP)})
  // low white box over the kitchen duct
  k.piece({birth:.6},()=>{k.box(15.3,-7,30.2,16.8,-5,31.3,'b');k.box(15.22,-7.08,31.3,16.88,-4.92,31.42,'')})
 })
 dusk(k,site)
 return k.build(engine)
}

// ================================================================ fittings of 1932-78 that the later glazing swept away
// Verandah lamps: [side, distance along it, floor, distance of the switch]. A switch sits where the wall beside a door is free of shutters; the other lamps are lit from inside the ward.
const LAMPS=[[2,5,0,6.28],[2,11.5,0,12.76],[3,4.6,1,5.716],[2,8.2,2],[3,6.5,3,7.95],[2,14.8,3,13.58],[2,5,1,6.28],[2,11.5,1],[2,3.6,3,3.6],[3,4.6,2,5.716],[2,12.72,2,12.72],[2,8.2,3]]
// order(j,s,t): when a bay is glazed, 0 first; the same number sends its rails and blinds away in time.
const order=(j,s,x)=>sat(((4-j)*.16+(s===4?0:s===3?.06+x*.006:s===2?.12+(16.6-x)*.012:.33)))
// high picks what hung in the roof storey, which was glazed twenty years before the balconies.
function fittings({Kit,engine,detail,site},high){
 const k=new Kit({name:high?'central attic fittings':'central fittings',seed:high?40:33,detail,style:'show',painted:[1932,1950]}),gone=o=>.42+.55*(1-o),r=()=>k.rand()*.02
 const tops=[...E.map(e=>e+1.49),COPE],side=(s,j,fn)=>j===4===!!high&&run(k,...(s===5?[[0,G],[1,G]]:s===4?[P[4],P[5]]:j===4&&s===3?[P[3],[14.17,G]]:[P[s],P[s+1]]),fn)
 tops.forEach((z,j)=>{
  const attic=j===4;if(attic!==!!high)return;const p=shift(attic?[...bent(ATP).slice(0,-1),[14.17,G+.1]]:[...bent(P).slice(0,-1),[17.3,F]],-.1)
  // two pipe rails on short posts
  const pipes=(b,pts,posts)=>k.piece({birth:b},()=>k.use('steel','#7b7c78',()=>{for(const h of [.145,.3])k.tube(pts.map(q=>[...q,z+h]),.02,6);k.fine(()=>{for(const [x,y] of posts){k.cylinder(x,y,z-.02,z+.3,.016,.016,5,{caps:false});k.cylinder(x,y,z-.005,z+.012,.045,.045,6)}})}))
  ;[[0,1,0],[1,7,1],[7,8,2],[8,9,3],[9,10,4]].slice(0,attic?4:5).forEach(([a,b,s])=>{if(b-a>1)return pipes(gone(order(j,s,1))-.02,p.slice(a,b+1),[p[a],p[a+1],p[a+3],p[a+5]])
   const A=p[a],B=p[b],L=hypot(B[0]-A[0],B[1]-A[1]),at=x=>[A[0]+(B[0]-A[0])*x/L,A[1]+(B[1]-A[1])*x/L],n=max(1,round(L/3.4));for(let q=0;q<n;q++){const x0=L*q/n,x1=L*(q+1)/n,m=max(2,round((x1-x0)/1.1));pipes(gone(order(j,s,(x0+x1)/2+(s===2?ROUND:0)))-.02,[at(x0),at(x1)],Array.from({length:m+(q===n-1?1:0)},(_,i)=>at(x0+(x1-x0)*i/m)))}})
  const hk=(s,list)=>side(s,j,()=>list.forEach(x=>k.piece({birth:gone(order(j,s,x))},()=>hooks(k,x,z))))
  hk(2,[1.65,3.4,5.2,7.2,8.1,8.9,11.25,13.4,15.5]);hk(3,[1.15,2.85,3.92,6.62,8.35].slice(0,attic?4:5));if(!attic)hk(4,[1.55]);else k.piece({birth:gone(0)},()=>k.frame(0,G,0,0,()=>hooks(k,15.65,z)))
 })
 // rails inside the attic opening to the street
 if(high)k.piece({birth:.9},()=>k.use('steel','#7b7c78',()=>{for(const h of [.18,.36])k.tube([[14.8,G+.2,COPE+h],[17,G+.2,COPE+h]],.018,6);for(const x of [15.4,16.2])k.cylinder(x,G+.2,COPE,COPE+.36,.014,.014,5,{caps:false})}))
 const wing=(s,x,j)=>side(s,j,()=>k.piece({birth:gone(order(j,s,x))-.01},()=>screen(k,x,j<4?E[j]+.4:ATTIC)))
 E.forEach((e,j)=>{wing(3,3.2,j);wing(2,9.7,j);if(j!==3)wing(2,6.72,j);wing(2,13.18,j);if(j<3)wing(2,3.2,j)});wing(2,9.7,4);wing(3,3.2,4)
 // the one glazed-in bay, second run of the top balcony
 side(2,3,()=>k.piece({birth:gone(order(3,2,11))},()=>winter(k,9.5,13.06,E[3]+1.49,LEDGE-.5,7,E[3]+.4)))
 // blinds as they hang in 1956: let down, or rolled up under the edge of the slab in lengths that never hang quite level
 const under=j=>j<4?(E[j+1]??LEDGE)-.43:29.9,bl=(s,j,x0,x1,z1,z0,o)=>side(s,j,()=>k.piece({birth:gone(order(j,s,(x0+x1)/2))+.01},()=>blind(k,x0,x1,z1,z0,o)))
 const ro=(s,j,...L)=>side(s,j,()=>L.forEach(([x0,x1,dz=0,slope=.03,cord])=>k.piece({birth:gone(order(j,s,(x0+x1)/2))+.01},()=>rolled(k,x0,x1,under(j)-dz,{y:j===4?.24:.13,h:j===4?.17:.2,slope,rail:cord?tops[j]+.3:0}))))
 bl(2,2,14.4,16.35,E[3]-.53,E[2]+1.42,{y:.0,flare:.38,seed:1});bl(2,1,6.9,9.5,E[2]-.45,E[2]-.95,{seed:5});bl(2,1,1.5,3,E[2]-.45,E[1]+1.66,{seed:6});bl(2,0,10,13,E[1]-.45,E[1]-1.1,{seed:7});bl(3,1,.2,3,E[2]-.45,E[2]-1.2,{seed:8});bl(2,2,3.4,6.5,E[3]-.45,E[3]-.8,{seed:9})
 ro(2,3,[13.4,16.4,0,.05,1],[3.4,6.5,.02,-.03,1],[7.05,9.1,.01,.02]);ro(3,3,[.2,3.05,0,.03,1],[3.4,6,.03,.05,1],[6.05,8.4,0,-.02]);ro(3,2,[3.45,5.6,0,.04,1],[5.66,8.2,.06,.02]);ro(2,1,[10,13,.02,.05,1],[13.4,16.3,.01,-.04]);ro(2,2,[7,9.5,.03,.04,1],[10,12.9,0,.03]);ro(3,1,[3.5,6.1,.02,.05,1]);ro(2,0,[3.4,6.5,.01,.05,1],[13.5,16.3,.03,-.03]);ro(3,0,[.2,3,.02,.04],[3.5,6.4,0,.03,1])
 for(const j of [1,2,3])ro(4,j,[.25,2.35,.01,.06,1],[2.42,3.05,.07,.02])
 ro(2,4,[13.4,16.4,.02,.03,1],[6.9,9.5,0,.04,1],[10,11.4,.03,.02]);bl(2,4,11.5,13,29.95,29.4,{y:.2,seed:11});bl(3,4,3.35,4.8,29.95,COPE+.42,{y:.02,seed:13});bl(3,4,5.1,7.6,29.95,COPE+.62,{y:.02,seed:14});bl(2,4,1.5,3,29.95,29.2,{y:.2,seed:15})
 if(high){k.piece({birth:.95},()=>k.frame(0,G,0,0,()=>blind(k,14.82,16.98,29.78,COPE+.36,{y:.26,seed:16})));dusk(k,site);return k.build(engine)}
 // opal bowls under the soffits, the conduit that feeds each of them, and its switch beside the nearest door
 for(const [s,x,j,w] of LAMPS)side(s,j,()=>k.piece({birth:gone(order(j,s,x))-.03},()=>{const z=(E[j+1]??LEDGE)-.1,y=(s===3?3.35+.0174*x:3.408)-.022;k.use('iron','#8d877b',()=>{k.lathe([[.125,-.06],[.13,-.03],[.09,0]],x,1.7,z,12);k.fine(()=>{k.box(x-.011,1.8,z-.02,x+.011,y,z,'kt');if(!w)return k.box(x-.035,y-.03,z-.09,x+.035,y+.014,z-.01,'k');if(w!==x)k.box(min(x,w)-.011,y-.022,z-.02,max(x,w)+.011,y,z,'t');k.box(w-.011,y-.022,z-1.5,w+.011,y,z-.02,'bt');k.box(w-.03,y-.05,z-1.6,w+.05,y+.014,z-1.48,'k')},.5)});k.use('lamp','#ffe2b4',()=>k.lathe([[0,-.15],[.05,-.142],[.09,-.115],[.112,-.075],[.115,-.05]],x,1.7,z,12))}))
 // what stood on the balconies, clear of the people at the rail: cane long chairs in the sun, beds wheeled out for the air, folding screens, a tea table, a nurse's trolley
 const stand=(s,x,j,fn)=>side(s,j,()=>k.piece({birth:gone(order(j,s,x))-.035},()=>fn(E[j]+.4)))
 for(const [s,x,y,j,a] of [[3,6.85,1.5,3,18],[3,5.12,1.5,3,12],[2,15.3,2,3,8],[2,7.6,1.5,2,-12],[3,6.5,1.6,2,-8],[2,4.2,1.4,1,-8],[2,2.1,1.3,2,-14],[2,14.4,1.3,0,8]])stand(s,x,j,z=>FU.caneChair(k,x,y,z,{deg:a,long:true,cushion:j%2>0}))
 for(const [s,x,y,j] of [[2,11.4,2.3,3],[2,4.9,2.35,2],[3,1.7,2.2,1]])stand(s,x,j,z=>FU.ironBed(k,x,y,z,{deg:90,simple:true,patient:j===3}))
 for(const [s,x,y,j,a] of [[2,11.9,1.2,2,24],[3,4.6,1.4,1,-30],[2,8.1,1.3,0,16]])stand(s,x,j,z=>FU.screen(k,x,y,z,{deg:a}))
 stand(3,6,3,z=>FU.caneTable(k,6,1.55,z,{tea:true}));stand(2,2.6,1,z=>FU.trolley(k,2.6,2.5,z,{deg:80}));stand(2,16,2,z=>FU.potPlant(k,16,.62,z,{h:1.15,kind:'palm'}));stand(3,7.9,3,z=>FU.potPlant(k,7.9,.6,z,{h:.95}))
 // sheets over the rail; on the garden side of the lower three balconies short ones, which clear the creeper that grew there later
 for(const [s,x,w,j,a,b,c,d] of [[2,5.65,.85,1,.37,.5,'#d2cec2','#8a9aa0'],[2,12.05,.6,0,.36,.3,'#cbc6b8'],[3,7.2,.8,2,.68,.55,'#a9b0a4','#8a5a4c'],[2,15,.42,1,.38,.4,'#d0ccc0','#7f8f9c'],[3,.55,.7,2,.6,.42,'#d6d2c7'],[2,10.2,.8,2,.36,.4,'#ccc8bb','#a58a72'],[2,7.35,.6,3,.8,.5,'#bcae98','#6f7f8a'],[2,1.9,.42,3,.36,.36,'#cdcabf']])side(s,j,()=>k.piece({birth:gone(order(j,s,x))-.03},()=>airing(k,x,w,tops[j]+.32,a,b,c,d)))
 // ---- gable end of 1932: plaster from the top down, then its casements
 run(k,[X1,G],[X2,G],L=>{
  for(let i=0;i<7;i++)[0,1.6,3.3,4.9,L].reduce((a,b)=>{k.piece({birth:.02+.012*(6-i)+k.rand()*.006},()=>k.use('paintwall',WHITE,()=>k.wall(a,GZ[i],b,GZ[i+1],GABLE.filter(o=>o.i===i&&o.x>=a&&o.x<b),{depth:.16,under:.3})));return b})
  // the leaves stand as in the photograph of 1956: [hinge side, degrees]
  const N=o=>o.c+o.i+(o.c==='D'?GABLE.filter(q=>q.c==='D'&&q.i===o.i).indexOf(o):''),OPEN={A6:[[-1,82]],B6:[[-1,90]],A4:[[1,160]],B4:[[1,152]],A3:[[1,164]],B3:[[1,149]],A2:[[1,156]],C6:[[-1,95],[1,110]],C4:[[-1,128]],C3:[[1,122]],D10:[[1,150]],D11:[[-1,100],[1,120]],D00:[[1,152]],D02:[[1,150]],D03:[[1,157]]}
  for(const o of GABLE)k.piece({birth:.11+.008*(6-o.i)},()=>{const n=N(o),v0=FL[o.i],q={v0,open:OPEN[n],y:.05};n==='C3'?casement(k,o.x,o.z,o.w,o.h,{...q,leaves:2,cols:1,rows:1,top:.52,topRows:1,tilt:[24,0],type:'curtain'}):casement(k,o.x,o.z,o.w,o.h,o.c<'C'?{...q,leaves:1,cols:2,rows:o.i===6?3:5,top:o.i===6?.36:.62,topRows:o.i===6?1:2}:o.c==='C'?{...q,leaves:2,cols:2,rows:o.i===6?3:5,post:true}:{...q,leaves:o.w>1?2:1,cols:2,rows:4,post:true,type:n==='D00'?'curtain':'old'})})
 })
 // garden wall under the balconies: rain pipes that take up the gullies of the floors above, the enamelled lamp over the side door, a broom and a bucket left beside it
 for(const [w,x] of [[0,.22],[1,2.62],[1,14.5],[2,4.32]])run(k,...[[Q[0],Q[1]],[Q[1],Q[2]],[Q[2],Q[3]]][w],()=>k.piece({birth:.55},()=>castPipe(k,x,7.06,12.82,{y:-.11,r:.042,step:1.8,colour:'#d2cdc0'})))
 run(k,Q[2],Q[3],()=>{FX.swanLamp(k,3.32,10.5,{birth:.93});k.piece({birth:.95},()=>{FU.broom(k,4.62,-.34,7.2);FU.bucketMop(k,2.3,-.5,7.2)})})
 // casements of the slim tower and of the walls toward the hill
 run(k,STAIR[0],STAIR[1],()=>{for(let i=1;i<7;i++)for(const o of landing(i))k.piece({birth:turn(LAND[i])},()=>casement(k,o.x,o.z,o.w,o.h,{leaves:2,rows:3,top:.42,topRows:1,v0:LAND[i],open:[[],[[1,96]],[],[[-1,82],[1,118]],[],[[-1,104]],[]][i]}))})
 for(const f of FACES)if(f.long||f.stair)run(k,f.a,f.b,L=>{for(let i=2;i<7;i++)for(const o of faceOpen(f,L,i))k.piece({birth:turn(RF[i])+r()},()=>pairs(k,f,o,RF[i],true))})
 // rain pipes under hopper heads and the soil stacks of the wash rooms, on the walls that nobody was meant to look at
 {const long=FACES.find(f=>f.long),plainSide=FACES[0],pipe=(x,b)=>k.piece({birth:b},()=>{k.use('iron','#bdb8ab',()=>k.lathe([[.055,-.3],[.13,-.06],[.15,.05],[.12,.05],[0,-.04]],x,-.15,29.9,8));castPipe(k,x,7.05,29.62,{y:-.15,colour:'#bdb8ab',step:2.05,far:true})})
  run(k,long.a,long.b,()=>{pipe(4.3,.52);pipe(12.05,.53);k.piece({birth:.54},()=>FX.soilStack(k,18.3,7.1,31.4,{floors:RF.slice(1,7).map(z=>z-.35),r:.055,y:-.03}))})
  run(k,plainSide.a,plainSide.b,L=>{pipe(3.55,.52);pipe(14.05,.53);k.piece({birth:.55},()=>FX.soilStack(k,10.4,7.1,31.4,{floors:FL.slice(1,7).map(z=>z-.35),r:.055}))})}
 // low plinth at the foot of the gable
 run(k,[X1,G],[X2,G],L=>k.piece({birth:.54},()=>k.use('limewash','#d3cbba',()=>{k.box(0,-.035,7,L,0,8.8,'kblrt');k.face([[0,-.035,8.8],[L,-.035,8.8],[L,0,8.84],[0,0,8.84]])})))
 // ---- mouldings of the roof storey: they run round the attic verandah and on across the gable
 k.mat('paintwall',WHITE)
 const bead=(z,o,h)=>[[0,z-.02],[o,z+.02],[o,z+h-.02],[o*.6,z+h],[0,z+h+.02]],strips=[[27.64,.13,.12],[27.93,.11,.12],[28.27,.035,.07]]
 for(const [z,o,h] of strips)for(const [a,b] of [[0,7],[7,8],[8,9]])if(z!==27.93)k.piece({birth:.5+a*.004},()=>k.sweep(bead(z,o,h),bent(ATP).slice(a,b+1)))
 // on the garden side a row of square vents, each with a slit beside it, takes the place of the middle string: thin raised borders round the holes
 for(const [s,n,x0] of HOLES)run(k,P[s],s===3?[14.17,G]:P[3],()=>{for(let i=0;i<n;i++)k.piece({birth:.52+i*.002},()=>{const x=x0+i*.81
  k.use('limewash','#d5cebe',()=>k.fine(()=>{k.box(x-.03,-.03,28.02,x+.38,0,28.045,'k');k.box(x-.03,-.03,27.835,x+.38,0,27.86,'k');k.box(x-.03,-.03,27.86,x,0,28.02,'kbt');k.box(x+.35,-.024,27.98,x+.68,0,28,'k');k.box(x+.35,-.024,27.87,x+.68,0,27.89,'k')}))})})
 run(k,[X1,G],[X2,G],L=>{
  for(const [z,o,h] of strips)k.piece({birth:.52},()=>{for(const [a,b] of z>28?[[-3.48,.42],[1.05,L]]:[[-3.48,L]]){k.box(a,-o,z,b,0,z+h*.6,'k');k.face([[a,-o,z+h*.6],[b,-o,z+h*.6],[b,0,z+h],[a,0,z+h]])}})
  k.piece({birth:.52},()=>{for(const [a,b] of [[-3.48,.42],[1.05,L]])k.box(a,-.09,COPE-.04,b,0,COPE+.05,'k')})
  for(const o of GABLE)k.piece({birth:.54+r()},()=>{hood(k,o.x,o.z+o.h+.01,o.w,o.i===6?.07:.13);sill(k,o.x,o.z,o.w);if(o.c<'C'&&o.i<6)guard(k,o.x,o.z+.02,o.w)})
  // wrought-iron grilles before two of the ground-floor windows
  for(const n of [2,3]){const o=GABLE.filter(o=>o.i===0)[n];k.piece({birth:.59},()=>k.use('iron','#d8d3c6',()=>k.fine(()=>{const a=o.x+.06,b=o.x+o.w-.06,z0=o.z+.05,z1=o.z+o.h-.05,m=(z0+z1)/2;for(const z of [z0+.17,m-.03,m+.03,z1-.17])k.box(a,.012,z-.007,b,.028,z+.007,'');for(let i=0;i<5;i++){const x=a+(b-a)*(i+.5)/5;k.box(x-.006,.014,z0,x+.006,.026,z1,'bt')}for(let i=0;i<3;i++)for(const z of [z0+.085,z1-.085])k.tube(Array.from({length:9},(_,q)=>[a+(b-a)*(i+.5)/3+.06*cos(q*PI/4),.02,z+.06*sin(q*PI/4)]),.006,4)})))}
  // extractor in the upper light of the third window from the top
  {const o=GABLE.find(o=>o.i===3&&o.c==='C'),a=o.x+o.w/2+.05,b=o.x+o.w-.06,z0=o.z+o.h-.47,z1=o.z+o.h-.05;k.piece({birth:.57},()=>{k.use('panel','#b3afa1',()=>k.box(a,-.12,z0,b,.07,z1,'k'));k.fine(()=>k.use('panel','#77746a',()=>{for(let i=0;i<8;i++)k.box(a+.04,-.128,z0+.045+i*.045,b-.04,-.12,z0+.062+i*.045,'kb')}),.5)})}
  // rain pipes: under a hopper head beside the neighbour, and in the corner behind the balconies from below the ledge down
  k.piece({birth:.55},()=>{const q=L-.17;k.use('iron','#c3beb1',()=>{k.lathe([[.055,-.37],[.07,-.34],[.075,-.3],[.14,-.07],[.155,-.05],[.155,.03],[.165,.035],[.165,.06],[.14,.06],[.13,-.02],[0,-.05]],q,-.19,30.38,12);k.tube([[q,-.19,30.06],[q,-.13,29.82]],.05,8)});castPipe(k,q,7.05,29.84,{y:-.13})})
  k.piece({birth:.56},()=>castPipe(k,.13,7.05,26.2,{y:-.115,r:.062,step:2.05,from:8.4}))
  // slack wires from the sills across to the pipe, one drop beside the lights
  k.piece({birth:.6},()=>{const w=(o,dx,z)=>cable(k,[o.x+o.w+dx,-.02,o.z-.2],[L-.2,-.075,z],.09);for(const j of [4,3]){const o=GABLE.find(o=>o.i===j&&o.c==='B');w(o,-.5,o.z-.95)}const c=GABLE.find(o=>o.i===4&&o.c==='C');cable(k,[c.x+.02,-.03,c.z-.12],[c.x+.03,-.03,c.z-1.8],0)})
  // pair of little pedestals on the ledge
  for(const [a,b] of [[-3.32,-3.05],[-.32,.12]])k.piece({birth:.56},()=>{k.box(a,-.42,LEDGE,b,-.12,LEDGE+.45);k.box(a-.05,-.47,LEDGE+.45,b+.05,-.07,LEDGE+.55,'')})
 })
 // hipped roof of tiles over the lofts behind the verandahs: rolls of half-round tiles from the ridge to the eaves, white ridge and hips, three dark vents under the ridge
 run(k,P[2],P[3],()=>{const x0=3.7,x1=13.2,y0=.95,y1=6.5,z=30.5,h=1.95,o=.3,A=[x0-o,y0-o],B=[x1+o,y1+o],R=[6.6,12],m=(y0+y1)/2,t=z+h
  k.piece({birth:.05,style:'grow'},()=>k.use('paintwall','#d8d2c4',()=>{for(const [a,c,e,f] of [[x0,y0,x1,y0+.2],[x0,y1-.2,x1,y1],[x0,y0+.2,x0+.2,y1-.2],[x1-.2,y0+.2,x1,y1-.2]])k.box(a,c,30.2,e,f,z,'bt')}))
  k.piece({birth:.08,style:'grow'},()=>{k.use('rooftile','#85786b',()=>{k.face([[A[0],A[1],z-.05],[B[0],A[1],z-.05],[R[1],m,t],[R[0],m,t]]);k.face([[B[0],B[1],z-.05],[A[0],B[1],z-.05],[R[0],m,t],[R[1],m,t]]);k.face([[B[0],A[1],z-.05],[B[0],B[1],z-.05],[R[1],m,t]]);k.face([[A[0],B[1],z-.05],[A[0],A[1],z-.05],[R[0],m,t]])});k.use('timber','#5d5247',()=>k.face([[A[0],B[1],z-.055],[B[0],B[1],z-.055],[B[0],A[1],z-.055],[A[0],A[1],z-.055]]))
   k.use('timber','#4d443b',()=>k.sweep([[-.02,-.16],[.03,-.16],[.03,-.02],[-.05,0]],[[A[0],A[1]],[B[0],A[1]],[B[0],B[1]],[A[0],B[1]]],z,{closed:true}))})
  // rolls: from the eaves (a) up to the ridge or the hip (b)
  const roll=(a,b,c)=>{const dx=b[0]-a[0],dy=b[1]-a[1],l=hypot(dx,dy),n=[-dy/l*.045,dx/l*.045],up=.055;k.use('rooftile',c,()=>{const q=(p,s,u)=>[p[0]+n[0]*s,p[1]+n[1]*s,p[2]+u],L=[q(a,-1,0),q(b,-1,0),q(b,-.45,up),q(a,-.45,up)],M=[q(a,-.45,up),q(b,-.45,up),q(b,.45,up),q(a,.45,up)],N=[q(a,.45,up),q(b,.45,up),q(b,1,0),q(a,1,0)];for(const f of [L,M,N])k.face(f);k.use('flat','#b9b0a0',()=>k.face([q(a,1,0),q(a,.45,up),q(a,-.45,up),q(a,-1,0)].reverse()))})}
  const zAt=u=>z-.05+(h+.05)*u,tone=i=>['#8b7d6f','#7d7064','#8f8274','#847668'][(i*7)%4]
  for(const s of [-1,1])k.piece({birth:.1},()=>k.fine(()=>{const n=round((B[0]-A[0])/.29);for(let i=0;i<n;i++){const x=A[0]+(B[0]-A[0])*(i+.5)/n,u=min(1,(x-A[0])/(R[0]-A[0]),(B[0]-x)/(B[0]-R[1])),e=s<0?A[1]:B[1],a=[x,e,zAt(0)],b=[x,mix(e,m,u),zAt(u)];if(u>.06)roll(a,b,tone(i))}}))
  for(const s of [-1,1])k.piece({birth:.1},()=>k.fine(()=>{const n=round((B[1]-A[1])/.29);for(let i=0;i<n;i++){const y=A[1]+(B[1]-A[1])*(i+.5)/n,u=min((y-A[1])/(m-A[1]),(B[1]-y)/(B[1]-m)),e=s<0?A[0]:B[0];if(u>.06)roll([e,y,zAt(0)],[mix(e,s<0?R[0]:R[1],u),y,zAt(u)],tone(i+3))}}))
  k.piece({birth:.12},()=>k.use('paintwall',WHITE,()=>{k.tube([[R[0]-.1,m,t+.05],[R[1]+.1,m,t+.05]],.12,8);for(const [p,q] of [[R[0],A[0]],[R[1],B[0]]])for(const v of [A[1],B[1]])k.tube([[p,m,t+.04],[q,v,z+.01]],.092,6);k.fine(()=>{for(let i=0;i<=9;i++)k.tube([[mix(R[0],R[1],i/9)-.025,m,t+.05],[mix(R[0],R[1],i/9)+.025,m,t+.05]],.138,8);for(const x of [R[0],R[1]])k.lathe([[.13,0],[.15,.05],[.07,.12],[.1,.2],[.0,.3]],x,m,t+.12,8)},.5)}))
  k.piece({birth:.13},()=>{for(const x of [7.3,9.3,11.3]){const u=.62,y=m-(m-A[1])*u*.62,q=t-h*u*.62;k.use('timber','#4b423a',()=>k.box(x-.34,y-.3,q-.1,x+.34,y+.55,q+.36,'k'));k.use('paint','#6b6257',()=>k.louvre(x-.3,q-.06,.6,.38,{y:y-.34,deep:.035,pitch:.075,stile:.04}));k.use('rooftile','#85786b',()=>{k.face([[x-.44,y-.44,q+.36],[x+.44,y-.44,q+.36],[x+.44,y+.75,q+.46],[x-.44,y+.75,q+.46]]);k.box(x-.44,y-.44,q+.31,x+.44,y-.4,q+.36,'kt')});k.use('timber','#4b423a',()=>k.face([[x-.44,y-.44,q+.36],[x-.44,y+.75,q+.46],[x+.44,y+.75,q+.46],[x+.44,y-.44,q+.36]]))}})})
 // the laundry's drying lines
 k.piece({birth:.14},()=>{const X=[10.6,16.4],Y=[-9.6,-7.9,-6.2];k.use('paint','#8d8675',()=>{for(const x of X){for(const y of [Y[0]-.2,Y[2]+.2])k.box(x-.05,y-.05,30.24,x+.05,y+.05,32.15,'b');k.box(x-.045,Y[0]-.35,32.05,x+.045,Y[2]+.35,32.15,'')}});k.use('steel','#9a978e',()=>k.fine(()=>{for(const y of Y)k.tube([[X[0],y,32.13],[13.5,y,32.03],[X[1],y,32.13]],.006,3)}))
  k.use('cloth','#e9e6dc',()=>{for(const [y,a,b,h] of [[Y[0],10.9,12.5,1.35],[Y[0],12.6,14.2,1.35],[Y[0],14.6,15.4,.8],[Y[1],11.4,13,1.35],[Y[1],13.6,15.2,1.35],[Y[2],10.9,11.6,.75],[Y[2],11.7,12.4,.75],[Y[2],13,14.6,1.35]]){const n=5,q=(i,o)=>{const t=i/n,x=a+(b-a)*t;return [x,y+o,32.05-.03*sin(PI*t)]},w=(i,o)=>{const [x,v,z]=q(i,o);return [x,v+.05*sin(i*2.1+a),z-h]};for(let i=0;i<n;i++){k.face([w(i,0),w(i+1,0),q(i+1,0),q(i,0)]);k.face([w(i,0),q(i,0),q(i+1,0),w(i+1,0)])}}})})
 dusk(k,site)
 return k.build(engine)
}

// ================================================================ bamboo staging for work on a roof
// Two rows of poles before the walls along a path (outside on its right), from z0 up to z1. It stands on cantilevered needles with raking struts
// against the storey below, or with stand on the roof itself. Boards on every lift, a brace over each second bay.
export function staging({Kit,engine,detail},name,seed,paths,z0,z1,{stand=false,near=.62}={}){
 const far=near+.7,k=new Kit({name,seed,detail,style:'drop'}),CANE=['#a39372','#96866a','#ab9a72','#8a7b60','#9a8b69'],r=k.rand,zb=stand?z0:z0-.95,n=max(2,round((z1-zb)/1.75)),h=(z1-zb)/n
 const cane=(b,p,q,w=.036)=>k.piece({birth:b},()=>k.use('bamboo',CANE[floor(r()*5)],()=>k.tube([p,q],w,5)))
 for(const path of paths)for(let s=0;s<path.length-1;s++)run(k,path[s],path[s+1],L=>{
  const m=max(1,round(L/1.75)),X=Array.from({length:m+1},(_,i)=>L*i/m+(i&&i<m?(r()-.5)*.25:0)),end=[s?.3:.05,s<path.length-2?.3:.05]
  for(const x of X){
   if(!stand){cane(.02+.08*r(),[x,.12,zb+.03],[x,-far-.3,zb-.03],.05);cane(.04+.08*r(),[x,.03,zb-1.75],[x,-far-.1,zb-.07],.042)}
   for(const y of [-near,-far]){const H=z1+.3-zb,m=max(1,round(H/3.2)),u=x+(r()-.5)*.05;for(let q=0;q<m;q++){const a=q?zb+H*q/m-.6:zb-(stand?.03:.1);cane(q?.2+.5*(a-zb)/H:.14+.08*r(),[u+(q%2)*.066,y,a],[u+(q%2)*.066+(r()-.5)*.03,y-.02*r(),q<m-1?zb+H*(q+1)/m:z1+.3+r()*.6],.042)}}}
  for(let j=1;j<=n;j++){const z=zb+h*j-.45,t=.22+.5*j/n
   for(const y of [.075-near,.075-far])for(let u=-end[0],c=0;u<L+end[1]-.1;c++){const v=min(L+end[1],u+4.6+r()*1.6);cane(t+.03*r(),[u,y,z+(c%2)*.06],[v,y,z+(c%2)*.06+(r()-.5)*.05],.034);u=v-.55;if(v>=L+end[1]-.01)break}
   for(const x of X)cane(t+.04+.03*r(),[x+.08,.16-near,z+.075],[x+.08,-far-.2-r()*.2,z+.075],.032)
   k.piece({birth:t+.09,style:'slide'},()=>k.use('timber','#94815f',()=>{for(let q=0;q<3;q++)k.box(.04,.13-far+q*.2,z+.108,L-.04,.31-far+q*.2,z+.145,'')}))}
  for(let i=0;i<m;i+=2)cane(.76+.1*r(),[X[i],-far-.08,zb+.05],[X[min(m,i+2)],-far-.08,min(z1+.1,zb+h*2)],.034)})
 return k.build(engine,{probe:false})
}

const odd=i=>{const v=sin(i*127.1+11.7)*43758.5453;return v-Math.floor(v)},drift=x=>{const i=Math.floor(x),t=x-i,u=t*t*(3-2*t);return mix(odd(i),odd(i+1),u)} // drift: slow and even, 0 to 1
// The shaded inside of a creeper that hangs over a parapet of the garden side, and its white flowers; the leaves are planted in front (see build).
// e: ledge of the balcony, deep: how far it hangs, w: where in the time of the kit it grows
function bush(k,e,{m=52,x0=1.35,x1=16.55,deep=1,flowers=90,w=[.2,.6,.9]}={}){
 const low=x=>deep*(.7-.3*drift(x*.9+3+e)-.16*drift(x*3.1+e)),B=(i,j)=>{const x=x0+(x1-x0)*i/m,z0=1.46-low(x),z1=1.52;return [x,-.03-.1*sin(PI*min(1,(j+.35)/3.4))*(1+.35*sin(i*2.3+j)),e+z0+(z1-z0)*j/3]}
 run(k,P[2],P[3],()=>{k.use('flat','#2a351d',()=>{for(let i=0;i<m;i++)k.piece({birth:w[0]+w[1]*abs(i/m-.5)},()=>{for(let j=0;j<3;j++)k.face([B(i,j),B(i+1,j),B(i+1,j+1),B(i,j+1)]);k.face([B(i,3),B(i+1,3),[x0+(x1-x0)*(i+1)/m,.1,e+1.505],[x0+(x1-x0)*i/m,.1,e+1.505]])})})
  if(flowers)k.piece({birth:w[2]},()=>k.fine(()=>{for(let i=0;i<flowers;i++){const g=i-i%3,u=mix(x0,x1,sat((drift(g*.37)+odd(g))/2)),x=u+(i-g)*.075*(odd(i)-.35),z=e+1.42-low(u)*odd(g+40)+(i%3?.09*(odd(i+3)-.5):0),y=-.27-.06*odd(i+9),q=.024+.014*odd(i+5),t=odd(i+2)*6.3,a=.5*(odd(i+6)-.5),b=.5*(odd(i+8)-.5)
   const at=(l,h)=>{const c=l*cos(h),v=l*sin(h);return [x+c,y-.25*l+a*c+b*v,z+v]};k.use('flat',i%4?'#e9e4d6':'#e6d6cc',()=>{for(let j=0;j<5;j++){const h=t+j*2*PI/5;k.face([[x,y,z],at(q*.8,h-.42),at(q,h),at(q*.8,h+.42)])}})}}))})
}

// ================================================================ the roof as it was built in 1932
// View across the racecourse of about 1932-33: a square roof tower under a wide slab, and a thick white slab floating over the street end.
function roof32({Kit,engine,detail}){
 const k=new Kit({name:'central first roof',seed:42,detail,style:'grow',painted:[1932]})
 k.mat('paintwall',WHITE)
 k.frame(14.4,-23.3,0,-63.4,()=>{const a=1.65,z0=30.24,z1=35.85
  ;[[-a,-a,a,-a],[a,-a,a,a],[a,a,-a,a],[-a,a,-a,-a]].forEach(([x,y,u,v],n)=>k.side(x,y,u,v,0,L=>{const o=n===2?[{x:1.1,z:z0+.05,w:.95,h:2.05}]:[{x:L/2-.45,z:33.6,w:.9,h:1.1}];k.piece({birth:.05+.02*n},()=>k.wall(0,z0,L,33.2,n===2?o:[],{depth:.14}));k.piece({birth:.22+.02*n},()=>k.wall(0,33.2,L,z1,n===2?[]:o,{depth:.14}));k.piece({birth:.6},()=>{if(n===2)k.use('paint','#6b5a45',()=>k.box(1.1,.08,z0+.05,2.05,.12,z0+2.1,'k'));else casement(k,o[0].x,33.6,.9,1.1,{leaves:2,rows:3,v0:33})})}))
  k.piece({birth:.4},()=>{k.box(-2.5,-2.5,z1,2.5,2.5,z1+.3,'');k.box(-2.42,-2.42,z1+.3,2.42,2.42,z1+.42,'b')});k.piece({birth:.5},()=>k.box(-1.72,-1.72,z1-.16,1.72,1.72,z1,'t'))})
 // street end: kerb, short piers in the shadow gap, slab
 k.piece({birth:.1},()=>{k.box(X1+.06,G-.05,30.36,X2+.04,G+.24,30.62,'');k.use('limewash','#8f887a',()=>{for(const x of [19.1,21.4,23.7])for(const y of [-35.1,-32.4])k.box(x-.17,y-.17,30.2,x+.17,y+.17,31.5,'bt')})})
 k.piece({birth:.3},()=>{k.box(18.6,-36.05,31.5,24.5,-31.6,32.68,'');k.box(18.52,-36.13,32.68,24.56,-31.52,32.8,'')})
 // red tiles on the flat roofs, gullies, a glazed light over the main stair, vents of the wash rooms, a hatch and the first water tank
 const tones=['#a08c7c','#8c7365','#96806f'];RT.tileGrid(k,ROOF,30.243,{birth:.02,size:.62,deg:TILT[0],bay:3.7,patches:26,tones,lines:'#6b6257'});RT.tileGrid(k,BACK,30.243,{birth:.02,size:.62,deg:TILT[1],bay:3.7,patches:16,tones,lines:'#6b6257'})
 for(const [x,y] of [[24.1,-20.4],[16.8,-2.2],[8.1,7.7]])RT.outlet(k,x,y,30.243,{birth:.12,kind:'dome'})
 RT.skylight(k,14.3,-.3,30.24,{birth:.5,w:2.3,d:1.7});RT.hatch(k,9.6,-3.4,30.24,{birth:.5,deg:27})
 for(const [x,y,h] of [[22.2,-17.3,1.1],[22.5,-13.2,1.1],[20.6,7.6,.9]])RT.cowl(k,x,y,30.24,{birth:.55,kind:'h',h})
 for(const [x,y,a] of [[16.4,-9.2,40],[10.6,1.6,200]])RT.gooseneck(k,x,y,30.24,{birth:.55,deg:a})
 RT.waterTank(k,10.3,9.6,30.24,{birth:.6,w:2.6,d:1.5,h:1.2,stand:.7,deg:57,colour:'#8d8b82'})
 RT.duckboards(k,[[15.6,-20.2],[16.9,-16.4],[15.5,-10.6]],{birth:.65,z:30.25,w:.6})
 k.frame(14.4,-23.3,0,-63.4,()=>RT.lightningTape(k,[[-2.38,-2.38],[2.38,-2.38],[2.38,2.38],[-2.38,2.38]],36.27,{birth:.62,closed:true,rods:4.7,rod:.7,step:1.6}))
 return k.build(engine)
}

// ================================================================ about 1950: another storey on the rear wing, the slim tower and the end wall carried up with it
function raised({Kit,engine,detail}){
 const k=new Kit({name:'central raised wing',seed:43,detail,style:'grow',painted:[1950,1979,...COATS.slice(3)]}),r=()=>k.rand()*.02,CON='#a7a296',z0=RF[7],z1=REARTOP
 const at=(x,y)=>spot([14.9,20.6],[3.2,2.4],21.64-x,y),X=[.35,4.4,8.6,12.8,17,21.2],Y=[.25,5.8,11.2],inside=(x,y)=>!(x<5&&y>11)&&!(x>20&&y>11)
 k.mat('concrete',CON);X.forEach((x,i)=>Y.forEach((y,j)=>{if(!inside(x,y))return;const [a,b]=at(x,y);k.piece({birth:.02+.012*(i+j)},()=>k.box(a-.15,b-.15,30.2,a+.15,b+.15,z1-.3,'bt'))
  for(const [u,v] of [[X[i+1],y],[x,Y[j+1]]])if(u!=null&&v!=null&&inside(u,v))k.piece({birth:.12+.012*(i+j)},()=>run(k,[a,b],at(u,v),L=>k.box(.14,-.12,z1-.62,L-.14,.12,z1-.28,'lrt')))}))
 k.piece({birth:.24},()=>k.prism(shift(REAR,-.14,true),z1-.3,z1-.12,{bottom:true}))
 const when={wall:()=>.3+.12*k.rand(),glass:()=>.6+.1*k.rand()}
 for(const f of FACES)if(f.F===RF&&!f.stair)run(k,f.a,f.b,L=>face(k,f,L,7,when))
 // the wall toward the main roof, grey render with three small louvres and a pipe
 run(k,REAR[8],REAR[0],L=>{const O=[4.6,6.1,6.75].map((x,i)=>({x,z:i?33.35:33.75,w:.34,h:.34}));k.piece({birth:.4},()=>k.use('paintwall',WHITE,()=>{k.wall(0,30.2,L,z1,O,{depth:.12});for(const o of O)k.louvre(o.x,o.z,o.w,o.h,{y:.05,pitch:.07,stile:.04})}));k.piece({birth:.66},()=>k.use('iron','#a9a396',()=>k.tube([[9.25,-.07,30.3],[9.25,-.07,33.6],[9.25,.05,33.75]],.045,7)))})
 k.use('paintwall',WHITE,()=>{
  k.piece({birth:.5},()=>{k.use('concrete','#8b857a',()=>k.prism(REAR,z1-.2,z1-.02,{sides:false}));k.sweep([[0,-.03],[.4,-.01],[.42,.01],[.42,.13],[.4,.15],[.04,.17],[.04,.5]],REAR,z1,{closed:true});k.sweep([[-.14,.5],[-.14,-.1]],REAR,z1,{closed:true})})
  k.piece({birth:.54},()=>k.use('iron','#3b3831',()=>k.sweep([[.03,.48],[.1,.5],[.1,.6],[-.18,.62],[-.18,.48]],REAR,z1,{closed:true})))
  // stair and end wall: one block to the height of the new storey
  const W=[[3.2,2.4],[3.2,-5],[4.85,-4.98],[3.2,-7.6],[5.9,-9.3],[9.56,-2.89],[10.2,1.42]]
  W.slice(0,-1).forEach((a,n)=>run(k,a,W[n+1],L=>{const o=n===0?[{...END,z:z0+END.s}]:n===3?[{x:.8,z:STAIRTOP+.07,w:1.3,h:1.45}]:n===4?[{x:4.3,z:30.3,w:.95,h:2.05,door:1}]:[],zb=n===4?30.24:n<2?TOP:STAIRTOP
   k.piece({birth:.34+.02*n},()=>k.wall(0,zb,L,33,o.filter(o=>o.z<33),{depth:.14}));k.piece({birth:.44+.02*n},()=>k.wall(0,33,L,34.9,o.filter(o=>o.z>33),{depth:.14}))
   for(const q of o)k.piece({birth:.68+.01*n},()=>{if(q.door)k.use('paint','#6b5a45',()=>k.box(q.x,.06,q.z,q.x+q.w,.11,q.z+q.h,'k'));else{casement(k,q.x,q.z,q.w,q.h,{leaves:2,rows:3,top:.42,topRows:1,v0:q.z-1});sill(k,q.x,q.z,q.w)}})}))
  run(k,W[0],W[1],()=>k.piece({birth:.7},()=>k.box(-.4,-.45,z0+2.56,5.3,0,z0+2.64,'kb')))
  k.piece({birth:.6},()=>{k.use('concrete','#8b857a',()=>k.prism(W,34.62,34.72,{sides:false}));k.sweep([[0,-.16],[.08,-.12],[.08,0],[-.15,0],[-.15,-.3]],W,34.98)})
 RT.tileGrid(k,BACK,z1-.017,{birth:.6,size:.92,deg:TILT[1],bay:4.6,patches:14,tones:['#a49b8d','#918a7e','#a2958a'],lines:'#756f65'})
 for(const [x,y] of [[23.6,11.2],[8.4,9.6]])RT.outlet(k,x,y,z1-.018,{birth:.62})
 for(const [x,y,h] of [[20.6,7.4,.95],[19.6,6,.95],[12.7,14.6,.9]])RT.cowl(k,x,y,z1-.02,{birth:.8,kind:'h',h})
 k.piece({birth:.86},()=>{
  k.cylinder(6.3,-6.9,34.7,36.4,.17,.17,14);k.lathe([[.17,0],[.3,.06],[.3,.12],[0,.24]],6.3,-6.9,36.4,14)})
 })
 return k.build(engine)
}
// What stood on the roof from about 1950 until the works of the 1980s: curved gable to the street, stair head, white pavilion over the wash rooms, boiler flue.
function crest50({Kit,engine,detail}){
 const k=new Kit({name:'central roof about 1955',seed:44,detail,style:'grow',painted:[1953]})
 k.mat('paintwall',WHITE)
 run(k,[X1,G],[X2,G],L=>{
  // ---- raised gable with its deep coping, and the low pitched roof behind
  const V=[[.1,30.82],[2.33,31.73],[4.85,30.94],[5.35,30.73],[L,30.71]],prof=[[0,-.27],[.33,-.25],[.36,-.2],[.38,-.19],[.38,-.03],[.35,0],[-.32,.03],[-.32,-.5]]
  k.piece({birth:.02},()=>{for(let i=0;i<V.length-1;i++)k.face([[V[i][0],0,TOP],[V[i+1][0],0,TOP],[V[i+1][0],0,V[i+1][1]-.2],[V[i][0],0,V[i][1]-.2]])})
  k.piece({birth:.1},()=>{for(let i=0;i<V.length-1;i++)rake(k,...V[i],...V[i+1],prof);k.face([[-.95,-.38,30.33],[.1,-.38,30.33],[.1,-.38,30.8],[-.95,-.38,30.37]]);k.face([[-.95,-.38,30.37],[.1,-.38,30.8],[.1,.3,30.8],[-.95,.3,30.37]]);k.face([[.1,.3,30.33],[-.95,.3,30.33],[-.95,.3,30.37],[.1,.3,30.8]]);k.face([[-.95,.3,30.33],[-.95,-.38,30.33],[-.95,-.38,30.37],[-.95,.3,30.37]]);k.face([[-.95,.3,30.33],[.1,.3,30.33],[.1,-.38,30.33],[-.95,-.38,30.33]])})
  k.use('concrete','#a59d8e',()=>k.piece({birth:.04},()=>{const y0=.3,y1=11.2,a=.1,b=4.85,c=2.33;k.face([[a,y1,30.62],[a,y0,30.62],[c,y0,31.52],[c,y1-2.2,31.52]]);k.face([[b,y0,30.62],[b,y1,30.62],[c,y1-2.2,31.52],[c,y0,31.52]]);k.face([[b,y1,30.62],[a,y1,30.62],[c,y1-2.2,31.52]]);k.box(a-.04,y0,30.2,a,y1,30.63,'rb');k.box(b,y0,30.2,b+.04,y1,30.63,'lb');k.box(a,y1,30.2,b,y1+.04,30.63,'fb')}))
 })
 k.mat('paintwall',WHITE)
 // stair head and the taller lift room over the core
 k.piece({birth:.2},()=>{const [x0,x1,x2,y0,y1,h0,h1]=HEAD,ring=(a,b,z0,z1,skip)=>[[a,y0,b,y0],[b,y0,b,y1],[b,y1,a,y1],[a,y1,a,y0]].forEach(([p,q,r,t],n)=>{if(n!==skip)run(k,[p,q],[r,t],L=>k.wall(0,z0,L,z1))}),S=[[0,-.12],[.09,-.09],[.09,0],[-.12,.02],[-.12,-.2]]
  ring(x0,x1,30.2,h0-.06,1);ring(x1,x2,30.2,h1-.06,3);run(k,[x1,y1],[x1,y0],L=>k.wall(0,h0-.16,L,h1-.06))
  k.prism([[x0,y0],[x1,y0],[x1,y1],[x0,y1]],h0-.26,h0-.14,{sides:false});k.prism([[x1,y0],[x2,y0],[x2,y1],[x1,y1]],h1-.26,h1-.14,{sides:false})
  k.sweep(S,[[x1,y1],[x0,y1],[x0,y0],[x1,y0]],h0);k.sweep(S,[[x1,y0],[x2,y0],[x2,y1],[x1,y1]],h1,{closed:true})})
 run(k,[HEAD[0],HEAD[4]],[HEAD[0],HEAD[3]],()=>k.piece({birth:.4},()=>{k.use('paint','#6b5a45',()=>{k.box(2.5,-.03,30.26,3.4,0,32.3,'k');k.box(2.42,-.05,30.26,2.5,0,32.38,'k');k.box(3.4,-.05,30.26,3.48,0,32.38,'k');k.box(2.5,-.05,32.3,3.4,0,32.38,'k')});k.window(1.15,31.4,.9,1.1,{y:-.05,cols:2,rows:2,colour:TRIM,v0:30.3})}))
 // pavilion: flush with the garden side of the turret below, a roof that flares out over it, and an urn on the point
 k.frame(21.55,-13.7,0,23.8,()=>{const a=1.2,b=1.36,z=30.5,h=33.7
  ;[[-a,b,-a,-b],[-a,-b,a,-b],[a,-b,a,b],[a,b,-a,b]].forEach(([x,y,u,v],n)=>k.side(x,y,u,v,0,L=>{const o=n===0?[.5,1.7].map(x=>({x,z:31.9,w:.5,h:.95})):n===3?[{x:.7,z:z-.2,w:.9,h:2.1}]:[];k.piece({birth:.24+.02*n},()=>{k.wall(0,30.2,L,h,o,{depth:.16});for(const q of o)k.use('flat',DARK,()=>k.face([[q.x,.158,q.z],[q.x+q.w,.158,q.z],[q.x+q.w,.158,q.z+q.h],[q.x,.158,q.z+q.h]]))})}))
  const e=2.3,R=[[e,33.62],[e,33.74],[1.5,34.02],[.75,34.44],[.1,35.04]]
  k.piece({birth:.46},()=>{for(let i=0;i<R.length-1;i++)for(let s=0;s<4;s++){const q=([r,h],t)=>{const [x,y]=[[-1,-1],[1,-1],[1,1],[-1,1]][t%4];return [x*r,y*r,h]};k.face([q(R[i],s),q(R[i],s+1),q(R[i+1],s+1),q(R[i+1],s)])}k.face([[-e,e,33.62],[e,e,33.62],[e,-e,33.62],[-e,-e,33.62]])})
  k.piece({birth:.5},()=>k.lathe([[.24,34.86],[.24,34.98],[.13,35.06],[.1,35.2],[.2,35.34],[.27,35.52],[.2,35.72],[.09,35.82],[.06,35.98],[0,36.06]],0,0,0,14))})
 // water tank and hatch on the raised wing: they go with this roof, before the plant of the 1980s takes their place
 RT.waterTank(k,20.4,13.6,REARTOP-.02,{birth:.9,w:2.4,d:1.5,h:1.15,stand:.5,deg:57,colour:'#9b9a90'});RT.hatch(k,14.6,9.2,REARTOP-.02,{birth:.88,deg:57,open:70})
 // terrace of the right wing: washing, a bench in the sun, a row of pots behind the parapet
 RT.washLine(k,[20.2,-5.5,20.556],[27.2,-5.7,20.556],{birth:.93,sheets:5});RT.potRow(k,[30.4,-2.3,20.556],[37.2,-2.48,20.556],6,{birth:.96});FU.bench(k,33.6,-7.6,20.556,{birth:.95})
 // ladder from the low roof of the stair head to the lift room, a pole for the wireless, vents of the wash rooms, boards to the drying lines, flower pots in the lee of the wall
 k.frame(HEAD[1],.6,0,-90,()=>RT.ladder(k,0,0,HEAD[5],HEAD[6],{birth:.52,over:.55}))
 k.piece({birth:.6},()=>{k.use('iron','#6f6c64',()=>{k.tube([[15.1,-32.6,30.2],[15.1,-32.6,33.5]],.022,6);k.fine(()=>{k.tube([[14.75,-32.6,33.25],[15.45,-32.6,33.25]],.012,4);k.tube([[15.1,-32.6,33.25],[17.9,-19.4,31.2]],.005,3);for(const [a,b] of [[-.9,-.6],[1,-.7],[.2,1.1]])k.tube([[15.1+a,-32.6+b,30.26],[15.1,-32.6,32.4]],.006,3)})})})
 for(const [x,y,a] of [[19.4,-15.6,1.05],[24.1,-15.6,1]])RT.cowl(k,x,y,30.25,{birth:.55,kind:'h',h:a});RT.gooseneck(k,16.7,-3.6,30.25,{birth:.55,deg:-60});RT.outlet(k,24.1,-22.6,30.258,{birth:.4});RT.outlet(k,16.9,-1.9,30.258,{birth:.4})
 RT.duckboards(k,[[12.4,-3.4],[12.3,-5.6]],{birth:.58,z:30.262,w:.7});RT.potRow(k,[13.2,-2.72,30.258],[15.3,-2.72,30.258],4,{birth:.6});RT.lightningTape(k,[[X1+.3,G+.1],[X1+2.33,G+.1],[X1+4.85,G+.1],[X2-.1,G+.1]],30.92,{birth:.62,rods:0})
 RT.tileGrid(k,shift([[X1+.06,-26.3],[X2,-29.6],[X2,-14.5],[21.5,-16.3],[21,-15.5],[19.9,-13],[17.7,-8.6],[17.3,.4],REAR[8],[7.55,-6.68],[7.1,-7.55],[9.75,-10.5]],-.26,true),30.26,{birth:.05,size:1.24,deg:TILT[0],bay:3.72,patches:9,tones:['#c4beb0','#b7b0a2','#cbc6b9'],lines:'#a49d90',seal:'#6d685e'})
 // the flat roof was finished in a light screed, almost as bright as the walls
 k.piece({birth:.03},()=>k.use('concrete','#cdc8bb',()=>k.prism(shift([[X1+.06,-26.3],[X2,-29.6],[X2,-14.5],[21.5,-16.3],[21,-15.5],[19.9,-13],[17.7,-8.6],[17.3,.4],REAR[8],[7.55,-6.68],[7.1,-7.55],[9.75,-10.5]],-.24,true),30.24,30.258,{sides:false})))
 return k.build(engine)
}
// Boiler flue of about 1957: from the white block behind it climbs on trestles to this roof and ends in a black stack; both views of 1958 and 1960 show it.
function flue57({Kit,engine,detail}){
 const k=new Kit({name:'central boiler flue',seed:50,detail,style:'grow',painted:[1957]}),A=[-4.6,14.9,28],B=[8.2,8.3,35.35],at=t=>A.map((a,i)=>a+(B[i]-a)*t),r=.2,BLACK='#2c2926'
 const tube=(p,q,b)=>k.piece({birth:b},()=>k.use('iron',BLACK,()=>k.tube([p,q],r,12)))
 tube([A[0],A[1],22.3],[A[0],A[1],A[2]+.05],.02)
 for(let i=0;i<5;i++){tube(at(i/5),at((i+1)/5),.2+.09*i);k.piece({birth:.24+.09*i},()=>k.use('iron','#3a3632',()=>{const p=at((i+1)/5-.02),q=at((i+1)/5+(i<4?.0:-.004));k.tube([p,q],r+.05,12)}))}
 // two trestles stand on the roof of the white block
 for(const [t,z,b] of [[.36,26.6,.1],[.65,26.6,.14]]){const [x,y,h]=at(1-t),u=[.46,.89];k.piece({birth:b},()=>k.use('iron','#4a4540',()=>{for(const s of [-1,1])k.tube([[x+u[0]*s*.75,y+u[1]*s*.75,z],[x+u[0]*s*.24,y+u[1]*s*.24,h+.05]],.05,6);k.tube([[x-u[0]*.3,y-u[1]*.3,h-r-.04],[x+u[0]*.3,y+u[1]*.3,h-r-.04]],.05,6);k.tube([[x-u[0]*.6,y-u[1]*.6,z+(h-z)*.3],[x+u[0]*.6,y+u[1]*.6,z+(h-z)*.3]],.03,5)}))}
 k.piece({birth:.7},()=>k.use('iron',BLACK,()=>{k.lathe([[.5,0],[.5,.05],[.24,.3]],B[0],B[1],REARTOP-.03,14);k.tube([[B[0],B[1],REARTOP-.02],[B[0],B[1],38]],r,14)}))
 k.piece({birth:.82},()=>{k.use('iron',BLACK,()=>{k.tube([[B[0],B[1],37.98],[B[0],B[1],40.4]],r,14);for(const z of [38,40.3])k.lathe([[r,-.04],[r+.05,-.03],[r+.05,.03],[r,.04]],B[0],B[1],z,14)});k.use('steel','#4a4844',()=>k.fine(()=>{for(const [a,b] of [[-2.1,-2.6],[2.8,-1.6],[1.4,3]])k.tube([[B[0]+a,B[1]+b,REARTOP+.02],[B[0],B[1],38.6]],.01,3)}))})
 return k.build(engine)
}
// Small room that stood on the slim tower by about 1960, half open to the garden.
function lookout({Kit,engine,detail}){
 const k=new Kit({name:'central tower room',seed:51,detail,style:'grow',painted:[1959]}),R=shift(STAIR,-.3,true)
 k.mat('paintwall',WHITE)
 R.forEach((a,n)=>run(k,a,R[(n+1)%4],L=>k.piece({birth:.05+.1*n},()=>{const o=n?[]:[{x:.2,z:34.95,w:1.35,h:1.05}];k.wall(0,34.6,L,36.12,o,{depth:.14});if(!n){k.use('flat',DARK,()=>k.face([[.2,.138,34.95],[1.55,.138,34.95],[1.55,.138,36],[.2,.138,36]]));k.use('paint','#8a8272',()=>k.louvre(.2,34.95,1.35,1.05,{y:.05,pitch:.12,stile:.05}))}})))
 k.piece({birth:.6},()=>k.prism(shift(STAIR,-.16,true),36.12,36.26,{bottom:true}))
 return k.build(engine)
}
// White shaft with a wide slab on the slim tower, in the view from the hill of about 1968; the lift tower of the 1980s took its place at the same height.
function shaft67({Kit,engine,detail}){
 const k=new Kit({name:'central white shaft',seed:52,detail,style:'grow',painted:[1966]}),R=shift(STAIR,-.34,true)
 k.mat('paintwall',WHITE)
 for(let i=0;i<2;i++)R.forEach((a,n)=>run(k,a,R[(n+1)%4],L=>k.piece({birth:.05+.3*i+.05*n},()=>{const o=i&&!(n%2)?[{x:L/2-.35,z:38.7,w:.7,h:.8}]:[];k.wall(0,36.26+2*i,L,38.26+2*i,o,{depth:.14});for(const q of o)casement(k,q.x,q.z,q.w,q.h,{leaves:1,rows:2,v0:38})})))
 k.piece({birth:.75},()=>{k.prism(shift(STAIR,.22,true),40.2,40.42,{bottom:true});k.prism(shift(STAIR,.14,true),40.42,40.5)})
 return k.build(engine)
}
// ================================================================ about 1957-60: the roof storey behind white lights, and a second bay of the balcony below
function lights57({Kit,engine,detail,site}){
 const k=new Kit({name:'central white lights',seed:45,detail,style:'show',painted:[1958]})
 // a row of n lights between x0 and x1, from the coping to the head of the posts; y is the face of the frame
 const row=(x0,x1,z0,z1,n,y,b)=>k.piece({birth:b},()=>{const w=(x1-x0)/n;k.use('paint',TRIM,()=>{k.box(x0,y,z0,x1,y+.07,z0+.06,'kb');k.box(x0,y,z1-.07,x1,y+.07,z1,'klr');k.box(x0,y,z1,x1,y+.04,29.96,'kb');for(let i=0;i<=n;i++)k.box(max(x0,x0+w*i-.035),y,z0+.06,min(x1,x0+w*i+.035),y+.07,z1-.07,'kbt');k.fine(()=>{for(let i=0;i<n;i++)k.box(x0+w*i+.035,y+.02,z0+(z1-z0)*.52-.014,x0+w*(i+1)-.035,y+.055,z0+(z1-z0)*.52+.014,'klr')})})
  k.glass(x0+.02,z0+.04,x1-.02,z1-.05,{y:y+.045,type:'old',v0:ATTIC,u0:x0-1})})
 const z0=COPE+.012,z1=29.72
 for(const {s,a,b,x0,x1,bow} of stretches(ATP)){const L=x1-x0,cut=s===2?BAY.map((q,n)=>n===5?L+x0-.05:n?q:x0):s===3?[0,3.2,4.95,L]:[x0,x1];run(k,a,b,()=>{for(let i=0;i<cut.length-1;i++){const p=cut[i]+(s===2&&i?.07:bow?0:.05),q=cut[i+1]-(bow?0:.07);if(q-p<.2)continue;const t=.04+.14*s+.03*i,m=bow?0:min(.36,(q-p)*.17);row(p+m,q-m,z0,z1,bow?1:s===3?[3,1,4][i]:s===2?4:max(2,round(L/.9)),.07,t);if(m)k.piece({birth:t},()=>k.use('paintwall',WHITE,()=>{k.box(p,.055,z0,p+m,.15,29.96,'bt');k.box(q-m,.055,z0,q,.15,29.96,'bt')}))}})}
 k.frame(0,G,0,0,()=>row(14.82,16.98,z0,29.78,4,.12,.7))
 // the bay next but one had been closed in the same way
 run(k,P[2],P[3],()=>k.piece({birth:.9},()=>winter(k,3.35,6.55,E[3]+1.49,LEDGE-.5,6,E[3]+.4)))
 // creepers had closed over the parapets of the two balconies below by about 1960
 bush(k,E[1],{m:40,x0:1.6,deep:.9,flowers:40,w:[.1,.5,.8]});bush(k,E[0],{m:40,x0:1.5,x1:16.2,deep:1.05,flowers:0,w:[.1,.5,.8]})
 dusk(k,site)
 return k.build(engine)
}
// ================================================================ the slim tower and the end wall painted nearly black from the 1940s to about 1980, with white round the windows; the side to the hill grey
function dark({Kit,engine,detail},up){
 const k=new Kit({name:up?'central dark wall above':'central dark wall',seed:46,detail,style:'show',painted:[up?1953:1944]}),INK='#4a453f',cut=up?[STAIRTOP+.02,32.4,33.9,34.8]:[7.02,10.4,13.8,17.2,20.6,24,27.4,30.42]
 const W=[[[3.2,2.4],[3.2,-5],RF.slice(1,7).map(z=>({...END,z:z+END.s}))],[[3.2,-5],[4.85,-4.98],[]],[[4.85,-4.98],[3.2,-7.6],[]],[[3.2,-7.6],[5.9,-9.3],[1,2,3,4,5,6].flatMap(landing)],[[5.9,-9.3],[7.55,-6.68],[]],[[14.9,20.6],[3.2,2.4]]]
 W.forEach(([a,b,O],n)=>run(k,a,b,L=>{
  if(n===5){const f=FACES.find(f=>f.long);for(let i=up?7:0;i<(up?8:7);i++)panels(f,L,i).forEach(([a,b,o],j)=>k.piece({birth:.03+.11*(up?1:i)+.01*j},()=>k.use('limewash','#77726a',()=>k.wall(a,i?RF[i]+(i===7?.02:0):7.02,b,i===7?RF[7]+2.57:topOf(f,i),o,{y:-.03,depth:.03}))));return}
  const o=up?n===0?[{...END,z:RF[7]+END.s}]:n===3?[{x:.8,z:STAIRTOP+.07,w:1.3,h:1.45}]:[]:O,t=.2
  for(let i=0;i<cut.length-1;i++){const [z0,z1]=[cut[i],cut[i+1]],hit=o.filter(q=>q.z<z1&&q.z+q.h>z0).map(q=>({...q,z:max(z0,q.z),h:min(z1,q.z+q.h)-max(z0,q.z)}));k.piece({birth:.02+.8*i/(cut.length-1)+.02*n},()=>k.use('limewash',up&&n<2&&i===2?'#b9b5a9':INK,()=>k.wall(n===3?.16:n?0:1.25,z0,L,z1,hit,{y:-.03,depth:.03})))}
  k.use('limewash','#dedbd2',()=>{for(const q of o)k.piece({birth:.86},()=>{k.box(q.x-t,-.05,q.z,q.x+.012,0,q.z+q.h,'kbt');k.box(q.x+q.w-.012,-.05,q.z,q.x+q.w+t,0,q.z+q.h,'kbt');k.box(q.x-t,-.05,q.z+q.h-.005,q.x+q.w+t,0,q.z+q.h+t,'k')})
   if(n===3)k.piece({birth:.84},()=>k.box(0,-.032,cut[0],.16,0,cut.at(-1),'kbt'))})}))
 return k.build(engine)
}

// ================================================================ what the years did to the garden side, as the photograph of 1956 shows it
async function aged({Kit,engine,detail}){
 const k=new Kit({name:'central weathering',seed:39,detail,style:'grow'})
 // Damp has settled on the undersides of the ledges: a thin uneven skin along the garden side, thickest under the roof storey, where the lip is black as well.
 // rows: [out, up, how dark], from below upwards
 const GP=bent(P).slice(0,-1),UNDER=[[.0585,-.4285,.62],[.0685,-.3935,.6],[.1265,-.3685,.55],[.2065,-.3075,.5],[.265,-.249,.56],[.299,-.244,.52],[.299,-.2035,.45],[.3565,-.1565,.4],[.394,-.1245,.34],[.394,-.081,.42]],LIP=[[.429,-.06,.5],[.429,-.005,.72],[.412,.0095,.75],[.1,.0345,.5],[.0065,.1335,.3]]
 const damp=(z,rows,b,k0)=>{const o=rows.map(([d])=>shift(GP,d));let u=0;for(let s=0;s<GP.length-1;s++){const L=hypot(GP[s+1][0]-GP[s][0],GP[s+1][1]-GP[s][1]),n=max(1,round(L/1.05)),f=(x,j)=>1-min(.9,rows[j][2]*k0*(.45+1.1*drift(x*1.3+j*.21+z)*(.55+.45*drift(x*4.1+z*3))))
  for(let i=0;i<n;i++)k.piece({birth:b+.03*i/n+.02*s,style:'show'},()=>{const q=(j,t)=>[0,1].map(e=>mix(o[j][s][e],o[j][s+1][e],t)),t0=i/n,t1=(i+1)/n;for(let j=0;j<rows.length-1;j++){const b=k.solid,v=b.n,x0=u+L*t0,x1=u+L*t1;k.use('limewash','#dad5c9',()=>k.face([[...q(j,t0),z+rows[j][1]],[...q(j,t1),z+rows[j][1]],[...q(j+1,t1),z+rows[j+1][1]],[...q(j+1,t0),z+rows[j+1][1]]],{uv:[[x0,j*.06],[x1,j*.06],[x1,j*.06+.06],[x0,j*.06+.06]]}))
   ;[f(x0,j),f(x1,j),f(x1,j+1),f(x0,j+1)].forEach((g,m)=>{for(let e=0;e<3;e++)b.tint[(v+m)*4+e]*=Math.sqrt(g)})}});u+=L}}
 for(const [j,e] of [...E,LEDGE].entries()){await breathe();damp(e,UNDER,.05+.06*j,j===4?1.15:.85);damp(e,LIP,.08+.06*j,j===4?1.1:.5)}
 // rain has drawn runs down the foot of the roof storey: grey under the string course, uneven streaks from there to the ledge, growth along its edge
 for(const [n,[a,b,x0,x1]] of [[P[1],P[2],0,1.4],[P[2],P[3],ROUND+.02,16.61],[P[3],P[4],-.01,8.34]].entries())run(k,a,b,()=>{const S=n===1?SLOTS:[],X=[x0,x1,...S.flatMap(o=>[o.x,o.x+o.w])],Z=[26.7,26.88,SLOTS[0].z,SLOTS[0].z+SLOTS[0].h,27.36,27.5,27.63]
  for(let x=x0+.2,i=0;x<x1-.1;x+=.13+.4*odd(i*1.7+n*31),i++)if(!X.some(q=>abs(q-x)<.05))X.push(x);X.sort((p,q)=>p-q)
  const D=X.map((x,i)=>[drift(x*.8+n*9),odd(i*2.9+n*17),.25+.75*odd(i*5.3+n*7)]),f=(i,z)=>{const v=(z-26.7)/.93,[c,d,l]=D[i];return 1-min(.75,.4*v**2.2*(.55+.45*c)+.36*d*max(0,1-(1-v)/l)+.4*(1-v)**5*(.3+.7*c))}
  for(let i=0;i<X.length-1;i++)k.piece({birth:.3+.3*i/X.length,style:'show'},()=>{for(let j=0;j<Z.length-1;j++){const x=(X[i]+X[i+1])/2;if(j===2&&S.some(o=>x>o.x&&x<o.x+o.w))continue
   const q=k.solid,v=q.n;k.use('limewash','#dcd9cf',()=>k.face([[X[i],-.008,Z[j]],[X[i+1],-.008,Z[j]],[X[i+1],-.008,Z[j+1]],[X[i],-.008,Z[j+1]]]));[f(i,Z[j]),f(i+1,Z[j]),f(i+1,Z[j+1]),f(i,Z[j+1])].forEach((g,m)=>{for(let e=0;e<3;e++)q.tint[(v+m)*4+e]*=Math.sqrt(g)})}})})
 // dry stems cling to that wall, forked and never quite upright
 run(k,P[2],P[3],()=>k.piece({birth:.7},()=>k.fine(()=>k.use('flat','#8b8475',()=>{for(let i=0;i<64;i++){let x=1.5+i*.235+.2*odd(i+9),z=27.62,w=.005+.004*odd(i+37);const n=2+Math.floor(4*odd(i+2)),d=.16*(odd(i+77)-.5);for(let j=0;j<n;j++){const u=x+d+.12*(odd(i*7+j)-.5),v=z-.1-.1*odd(i*3+j);if(v<26.86)break;k.face([[u-w*.8,-.02,v],[u+w*.8,-.02,v],[x+w,-.02,z],[x-w,-.02,z]]);x=u;z=v;w*=.85}}}),.5)))
 await breathe();bush(k,E[2]);await breathe();
 return k.build(engine,{probe:false})
}

// ================================================================ the entrance of 1932
function crest(signs){
 for(const c of 'YEUNGWO')signs.used?.roman?.add(c)
 return signs.draw('central crest 1932',560,560,(g,w)=>{
  const c=w/2,R=w/2-3,ln=(col,t,fn)=>{g.strokeStyle=col;g.lineWidth=t;g.beginPath();fn();g.stroke()}
  const sh=(m)=>{const a=R*.4-m,t=c-R*.36+m,b=c+R*.4-m;g.moveTo(c-a,t);g.lineTo(c+a,t);g.lineTo(c+a,b-R*.22);g.quadraticCurveTo(c+a,b,c+R*.12,b-R*.02);g.lineTo(c,b+R*.05);g.lineTo(c-R*.12,b-R*.02);g.quadraticCurveTo(c-a,b,c-a,b-R*.22);g.closePath()}
  g.fillStyle='#1f201e';g.beginPath();sh(0);g.fill();g.fillStyle='#2a2b28';g.beginPath();g.moveTo(c-R*.4,c-R*.36);g.lineTo(c-R*.4,c-R*.44);g.lineTo(c-R*.3,c-R*.54);g.lineTo(c+R*.28,c-R*.54);g.lineTo(c+R*.4,c-R*.44);g.lineTo(c+R*.4,c-R*.36);g.fill()
  ln('#8d8e84',2.5,()=>{for(const [sx,sy] of [[-1,-1],[1,-1],[-1,1],[1,1]])for(let i=0;i<7;i++){const q=R*(.08+.03*i),v=R*(.05+.028*(6-i));g.moveTo(c+sx*q,c+sy*v);g.lineTo(c+sx*(q+R*.12),c+sy*(v+R*.12))}})
  ln('#f2efe4',9,()=>sh(0));ln('#f2efe4',7,()=>{g.moveTo(c-R*.4,c-R*.44);g.lineTo(c-R*.3,c-R*.54);g.lineTo(c+R*.24,c-R*.54);g.lineTo(c+R*.28,c-R*.58);g.lineTo(c+R*.42,c-R*.46);g.moveTo(c-R*.4,c-R*.44);g.lineTo(c-R*.4,c-R*.3);g.moveTo(c+R*.4,c-R*.46);g.lineTo(c+R*.4,c-R*.3)})
  g.fillStyle='#f6f3e9';g.font=`700 ${R*.17}px 'HKSH Roman','HKSH Serif',serif`;g.textAlign='center';g.textBaseline='middle';[...'YEUNGWO'].forEach((t,i)=>{const a=PI/2-(i-3)*.29-(i>4?.03:0);g.save();g.translate(c+cos(a)*R*.63,c+sin(a)*R*.6);g.rotate(a-PI/2);g.fillText(t,0,0);g.restore()})
 })
}
// The folding lattice gate of the door, drawn shut as in the photograph of the opening day: two leaves of eight uprights, tiers of two crossed rows with a
// plain stretch between them, a white rail at the head, a track above it and one in the threshold.
function lattice({Kit,engine,detail}){
 const k=new Kit({name:'central gate',seed:35,detail,style:'show',painted:COATS})
 run(k,Q[1],Q[2],()=>k.frame(DOOR,0,7.22,0,()=>k.piece({birth:.62},()=>{const y=.03,pitch=.1175,X=i=>i<8?-.87+i*pitch:.87-(15-i)*pitch,H=.353
  k.use('paint','#eeeae0',()=>{k.box(-.965,y-.026,3.262,.965,y+.026,3.306,'lr');for(let i=0;i<16;i++)k.box(X(i)-.011,y-.007,.045,X(i)+.011,y+.007,3.262,'bt')
   k.fine(()=>{const lath=(a,h,b,q,d)=>{ // front and back meet at the lower edge
    const L=hypot(b-a,q-h),c=(q-h)/L*.011,s=(b-a)/L*.011;for(const m of [0,1]){const f=d+(m?.005:0),P=[[a+c,d,h-s],[b+c,d,q-s],[b-c,f,q+s],[a-c,f,h+s]];k.face(m?P.reverse():P)}k.face([[a-c,d,h+s],[b-c,d,q+s],[b-c,d+.005,q+s],[a-c,d+.005,h+s]])}
    for(let t=3.11;t>.4;t-=.885)for(let i=0;i<15;i++)if(i!==7)for(let j=0;j<2;j++){const u=X(i),v=X(i+1),z=t-H*j;lath(u,z,v,z-H,y-.0125);lath(u,z-H,v,z,y+.0085)}})
   k.fine(()=>{for(let t=3.11;t>.4;t-=.885)for(let i=0;i<16;i++)for(let j=0;j<3;j++){const a=X(i),z=t-H*j,e=.009;k.face([[a-e,y-.0195,z-e],[a+e,y-.0195,z-e],[a+e,y-.0195,z+e],[a-e,y-.0195,z+e]])}},.8)})
  k.use('iron','#35332f',()=>{k.box(-.965,y-.05,3.306,.965,y+.05,3.34,'klr');k.fine(()=>{for(let i=0;i<16;i+=1)k.box(X(i)-.014,y-.034,3.27,X(i)+.014,y-.026,3.34,'k')},.8);k.box(-.03,y-.045,.98,.075,y-.008,1.16,'k')})
  k.fine(()=>k.use('satin','#a08246',()=>{k.box(.008,y-.062,1.05,.04,y-.045,1.11,'k');k.box(-.95,y-.02,.046,.95,y-.013,.052,'k');k.box(-.95,y+.013,.046,.95,y+.02,.052,'k')}),.5)})))
 return k.build(engine)
}
function entrance({Kit,engine,detail,signs,site}){
 const k=new Kit({name:'central entrance',seed:34,detail,style:'show',painted:COATS}),GRAN='#989184',PANEL='#7d776d',PLINTH='#625d55',JOIN='#efebe1',Z=7.22,top=5.56,side=[-1,1]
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
   roundel(k,0,h,[[.4,.012],[.4,.08],[.425,.095],[.455,.09],[.475,.06],[.48,0]],detail<.5?20:44)})
  // round light: dark glass with a white cross of bars, before it an iron grille with a ring of twelve small circles, the shield on its middle
  k.piece({birth:.46},()=>{k.use('flat','#23241f',()=>roundel(k,0,h,[[0,.012],[.4,.012]],20));k.fine(()=>k.use('paint','#8f8e84',()=>{for(const u of [-.215,.215])k.box(u-.013,-.026,h-.33,u+.013,-.013,h+.33,'k');for(const v of [-.165,.08])k.box(-.36,-.028,h+v-.013,.36,-.013,h+v+.013,'k')}))
   k.use('iron','#1c1b19',()=>{const c=(R,r,o,n,m)=>k.tube(Array.from({length:n},(_,i)=>[R[0]+R[2]*cos(2*PI*i/n),-o,h+R[1]+R[2]*sin(2*PI*i/n)]),r,m,true),n=detail<.5?18:36;c([0,0,.386],.0125,.045,n,6);k.fine(()=>{c([0,0,.282],.0085,.045,n,5);for(let i=0;i<12;i++){const a=PI/6*i,u=.327*cos(a),v=.327*sin(a);c([u,v,.042],.0075,.045,10,4);const b=a+PI/12;k.tube([[.288*cos(b),-.045,h+.288*sin(b)],[.38*cos(b),-.045,h+.38*sin(b)]],.006,4)}
     for(let i=0;i<8;i++){const a=PI/4*i;k.box(.4*cos(a)-.014,-.06,h+.4*sin(a)-.014,.4*cos(a)+.014,-.02,h+.4*sin(a)+.014,'k')}})})
   k.fine(()=>k.use('satin','#8b8a80',()=>{for(let i=0;i<12;i++){const a=PI/6*i;roundel(k,.327*cos(a),h+.327*sin(a),[[0,.04],[.038,.04]],10)}}),.5)
   k.sign(crest(signs),-.372,h-.372,.744,.744,{y:-.062})})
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
  for(const s of side)k.piece({birth:.66},()=>{const u=s*1.44,[x,y,z]=FX.globeLamp(k,u,2.852,{r:.133,out:.2,y:-.13,colour:'#1f1f1e'});k.lamp(x,y-.04,z,{colour:[1,.8,.55],power:.42,radius:5.5})})
  // worn granite threshold, a coir mat, the brass plate of the hospital and a bell push beside the door
  grain(.52,'#a49d90',()=>{k.prism([[-.96,.12],[-1.13,.0],[-1.13,-.3],[1.13,-.3],[1.13,.0],[.96,.12]],-.1,.036);k.box(-1.1,-.33,-.1,1.1,-.3,.012,'k')})
  k.piece({birth:.7},()=>{k.use('cloth','#5d4a33',()=>k.box(-.62,-1.13,-.005,.62,-.43,.018));k.use('cloth','#7f6847',()=>k.fine(()=>k.box(-.55,-1.06,.018,.55,-.5,.024),.5))})
  k.piece({birth:.68},()=>{FX.plaque(k,1.0,1.42,.19,.27,{colour:'#a5813f',ink:'#4b3a1d',lines:4});k.use('satin','#a5813f',()=>roundel(k,1.095,1.28,[[0,.026],[.012,.024],[.014,.012],[.034,.01],[.036,0]],12))})
 }
 // Inside of a room seen through open windows: back, sides, floor and ceiling.
 const room=(x0,x1,y0,y1,z0,z1,wall,ceil)=>{k.use('limewash',wall,()=>{k.face([[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]]);k.face([[x0,y0,z0],[x0,y1,z0],[x0,y1,z1],[x0,y0,z1]]);k.face([[x1,y1,z0],[x1,y0,z0],[x1,y0,z1],[x1,y1,z1]]);k.face([[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0]])});k.use('limewash',ceil,()=>k.face([[x0,y0,z1],[x0,y1,z1],[x1,y1,z1],[x1,y0,z1]]))}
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
  k.piece({birth:.44},()=>{room(c-1.85,c+1.85,.21,3,.9,3.42,'#3d3930','#4a4539');k.use('varnish','#4a2f1f',()=>{k.box(c-s*.9-.45,2.94,.9,c-s*.9+.45,3,2.8,'kb')});k.use('lamp','#ffd9a0',()=>k.lathe([[0,-.09],[.065,-.065],[.09,0],[.065,.065],[0,.09]],c,1.5,3,10));k.use('iron','#3b3631',()=>k.box(c-.01,1.49,3.08,c+.01,1.51,3.42,'bt'))})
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
// Rim of a metal light with its reveal, s wide; lean: how far its foot stands out.
const rim=(k,x0,z0,x1,z1,y,s,d=.02,lean=0)=>{const a=x0+s,b=x1-s,c=z0+s,e=z1-s,Y=z=>y-lean*(z1-z)/(z1-z0),p=(x,z,q=0)=>[x,Y(z)+q,z]
 for(const q of [[p(x0,z0),p(x1,z0),p(b,c),p(a,c)],[p(x1,z0),p(x1,z1),p(b,e),p(b,c)],[p(x1,z1),p(x0,z1),p(a,e),p(b,e)],[p(x0,z1),p(x0,z0),p(a,c),p(a,e)],[p(a,c),p(a,c,d),p(a,e,d),p(a,e)],[p(b,c,d),p(b,c),p(b,e),p(b,e,d)],[p(a,e),p(a,e,d),p(b,e,d),p(b,e)],[p(a,c,d),p(a,c),p(b,c),p(b,c,d)]])k.face(q)}
// Lengths of a strip of glazing, each cut into m sliding panes; the coolers hang in the same panes.
const spans=({x0,x1})=>{const n=max(1,round((x1-x0)/3.3));return Array.from({length:n},(_,q)=>{const a=x0+(x1-x0)*q/n,b=x0+(x1-x0)*(q+1)/n;return {a,b,m:max(1,round((b-a)/1.12))}})}
const SKIN=.1 // how far the new spandrels stand before the old parapets
function glazing({Kit,engine,detail}){
 const k=new Kit({name:'central glazing',seed:35,detail,style:'show',painted:COATS.slice(2)}),FR='#2b2826'
 // Dark sliding windows between white spandrels, set just outside the old posts and coping. y = face of the glass. No two lengths are alike: some panes stand open,
 // some have their curtains drawn, a few were filled with painted board for a duct or a fan that is long gone.
 const strip=(j,g,z0,z1,face,{lights=0,y=-.02}={})=>run(k,g.a,g.b,()=>{const s=g.s,o=face.out
  spans(g).forEach(({a:x0,b:x1,m},q)=>{
   const bt=order(j,s,(x0+x1)/2)*.62,f=y-.03,w=(x1-x0)/m,zt=lights?z1-lights:z1-.045,X=i=>x0+w*i
   k.piece({birth:bt},()=>{k.use('paintwall',PATCH,()=>{k.stained(.3+.5*k.rand(),()=>k.box(x0,-o,face.foot,x1,.02,z0,'kblr'),.12);k.box(x0,-o,z1,x1,.12,face.head,'klr')});if(!g.bow&&q)k.use('flat','#b4b1a7',()=>k.fine(()=>k.face([[x0-.005,-o-.0085,face.foot+.1],[x0+.005,-o-.0085,face.foot+.1],[x0+.005,-o-.0085,z0-.02],[x0-.005,-o-.0085,z0-.02]]),.5))})
   const U=Array.from({length:m},()=>k.rand()),teal=s===2&&k.rand()<.4,seed=k.rand()
   k.piece({birth:bt+.03},()=>{
    k.use('alu',FR,()=>{k.box(x0,-o-.035,z0-.012,x1,.03,z0+.03,'klr');k.box(x0,f,z1-.045,x1,.03,z1,'klrt');if(lights)k.box(x0,f,zt-.026,x1,.03,zt+.026,'klr');for(const x of [x0,x1])if(x===x1||!q)k.box(max(g.x0,x-.03),f-.012,z0+.03,min(g.x1,x+.03),.03,z1-.045,'kbt')
     for(let i=0;i<m;i++){const u=U[i],back=i%2?.034:0,open=!g.bow&&m>1&&u<.13,d=open?(i<m-1?1:-1)*w*(.35+2*u):0,a=max(x0,X(i)-.02+d),b=min(x1,X(i+1)+.02+d),p=y-.016+back
      if(u>.96&&!g.bow&&s<4){k.use('panel',u>.98?'#dfddd4':'#c3c5bf',()=>{k.box(X(i)+.02,y-.012,z0+.03,X(i+1)-.02,.03,zt,'kbt');if(u<.98)k.fine(()=>{for(let n=0;n<5;n++)k.box(X(i)+w*.3,y-.022,zt-.36+n*.055,X(i)+w*.7,y-.012,zt-.335+n*.055,'k')})});continue}
      rim(k,a,z0+.03,b,zt,p,.032);k.glass(a+.03,z0+.06,b-.03,zt-.03,{y:p+.013,type:u>.72&&u<.84?'curtain':'ward',tint:teal&&u>.3?'#7fb3a9':'#a9b6b8',seed,v0:z0-.95,u0:x0})
      if(open)k.glass(X(i),z0+.03,X(i+1),zt,{y:y+.075,type:'ward',tint:'#8b9494',seed,v0:z0-.95,u0:x0})}})
    if(lights){const n=lights>.4?m:m*2;for(let i=0;i<n;i++){const a=x0+(x1-x0)*i/n,b=x0+(x1-x0)*(i+1)/n;k.use('panel',teal?'#a8bdb6':U[i%m]<.2?'#b9c4c4':'#d3dad8',()=>k.face([[a+.02,y,zt],[b-.02,y,zt],[b-.02,y,z1-.045],[a+.02,y,z1-.045]]));if(i)k.use('alu',FR,()=>k.box(a-.02,f+.008,zt+.02,a+.02,.03,z1-.045,'kbt'))}}})
  })})
 // closes the notch that two slabs of thickness out leave at an outer corner b
 const quoin=(a,b,c,out,z0,z1)=>k.prism([b,shift([a,b],out)[1],shift([a,b,c],out)[1],shift([b,c],out)[0]],z0,z1,{bottom:true})
 const fresh=COVE.map(([d,h])=>[d+.012,h<-.05?h-.012:h+.01])
 E.forEach((e,j)=>{const z0=e+1.5,z1=e+2.92,f={out:SKIN,foot:e+.045,head:e+3.02};for(const g of stretches([...P.slice(0,5),[17.4,F]]))strip(j,g,z0,z1,f)
  k.piece({birth:order(j,4,0)*.62},()=>k.use('paintwall',PATCH,()=>k.box(17.4,F-SKIN,e+.045,X1+.02,G+.02,e+3.02,'kb')))
  for(const [q,s] of [[[P[3],P[4],P[5]],4],[[P[0],P[1],P[2]],1]])k.piece({birth:order(j,s,0)*.62+.01},()=>{k.use('paintwall',PATCH,()=>{quoin(...q,SKIN,e+.045,z0);quoin(...q,SKIN,z1,e+3.02)});k.use('alu',FR,()=>quoin(...q,.05,z0,z1))})
  k.mat('paintwall',PATCH);k.piece({birth:order(j,2,8)*.62+.04},()=>runs(k,fresh,[...bent(P).slice(0,-1),[18.1,F]],e,(s,i)=>i>9?PATCH:'#c9c6bd',(s,i)=>i>9?.7:.3))
  // a cable clipped under the sill, with a box where it drops to the floor below
  k.piece({birth:order(j,2,8)*.62+.05},()=>k.fine(()=>run(k,P[2],P[3],()=>{const y=-SKIN-.014,z=e+1.4;k.use('rubber','#4a4a48',()=>{k.tube([[1.4,y,z],[6,y,z-.012],[11.2,y,z],[16.5,y,z-.02]],.009,3);if(j)k.tube([[12.6+j*.9,y,z-.01],[12.6+j*.9,y,e+.2]],.009,3)});k.use('plastic','#cfcdc4',()=>k.box(12.5+j*.9,y-.045,z-.07,12.7+j*.9,-SKIN,z+.05,'k'))}),.5))})
 {const f={out:.13,foot:LEDGE+.045,head:30.1};for(const g of stretches([...ATP,[17.5,G]]))strip(4,g,28.4,30.05,f,{lights:g.s===2?.3:.46,y:-.1});k.mat('paintwall',PATCH);k.piece({birth:.1},()=>runs(k,fresh,[...bent(P).slice(0,-1),[18.1,F]],LEDGE,(s,i)=>i>9?PATCH:'#c9c6bd',(s,i)=>i>9?.8:.3));k.piece({birth:.02},()=>k.use('paintwall',PATCH,()=>k.box(17.5,G-.13,LEDGE+.045,17.9,G+.02,30.1,'kb')))
  for(const q of [[ATP[3],ATP[4],[17.5,G]],[P[0],P[1],P[2]]])k.piece({birth:.02},()=>{k.use('paintwall',PATCH,()=>{quoin(...q,.13,LEDGE+.045,28.4);quoin(...q,.13,30.05,30.1)});k.use('alu',FR,()=>quoin(...q,.13,28.4,30.05))})
  // white fascia over the old roof edge
  k.piece({birth:.14},()=>k.stained(.55,()=>k.sweep([[-.32,-.24],[.075,-.24],[.09,-.225],[.09,.06],[.07,.075],[-.36,.075]],bent(ATP),EAVE),.2))}
 // ---- gable: a new smooth skin with fewer, smaller openings and brown metal lights
 const NEW=[{x:.72,z:9.1,w:.53,h:1.32},{x:2.2,z:9.1,w:.55,h:1.32},{x:4.03,z:9.1,w:.56,h:1.32},{x:5.55,z:9.1,w:.62,h:1.32},{x:1.9,z:11.75,w:.52,h:1.2},{x:5.41,z:11.93,w:.92,h:1.24},{x:.58,z:14.78,w:.5,h:1.48},
  ...[[14.78,16.32],[18.4,19.9],[21.75,23.2],[25.2,26.65],[28.78,30.3]].map(([z,t])=>({x:3.75,z,w:.55,h:t-z})),...[[14.83,16.35],[19.25,19.8],[22.72,23.24],[26.06,26.62],[29.55,30.36]].map(([z,t])=>({x:5.27,z,w:.98,h:t-z}))]
 run(k,[X1,G],[X2,G],L=>{
  k.mat('paintwall',PATCH)
  for(let i=0;i<7;i++)[0,1.6,3.3,4.9,L].reduce((a,b,n)=>{const O=NEW.filter(o=>o.z>=GZ[i]&&o.z<GZ[i+1]&&o.x>=a&&o.x<b),t=.27+.03*(6-i)+n*.006;k.piece({birth:t},()=>k.use('paintwall','#e4e2db',()=>k.wall(a,GZ[i],b,GZ[i+1],O,{y:-.012,depth:.13,runs:.95,under:i>3?.62:.25})));for(const o of O)k.piece({birth:t+.02},()=>{brown(k,o.x,o.z,o.w,o.h,undefined,{tilt:o.x===3.75&&(i===3||i===5)?22:0,slide:o.w>.8&&i===4?.5:0});k.box(o.x-.05,-.05,o.z-.035,o.x+o.w+.05,.03,o.z,'kb')});return b})
  // where the old windows were walled up the new plaster still shows: patches that do not quite match, with a seam round them
  for(const [x,z,w,h,c,t] of [[5.17,18.42,1.5,1.62,'#dbd9d1',.36],[5.17,21.84,1.5,1.62,'#e8e7e0',.33],[5.2,25.26,1.44,1.62,'#d8d6cd',.3],[.42,21.32,.64,2.46,'#dddbd3',.34],[3.68,17.9,.7,.44,'#d9d7ce',.36],[.44,28.56,.6,1.82,'#e7e6df',.3]])k.piece({birth:t+.06},()=>{const q=NEW.filter(o=>o.x>=x&&o.x<x+w&&o.z>=z&&o.z<z+h).map(o=>({x:o.x-.06,z:o.z-.04,w:o.w+.12,h:o.h+.05}));k.use('paintwall',c,()=>k.wall(x,z,x+w,z+h,q,{y:-.0205,reveal:false,runs:0,under:.25}));k.use('flat','#a9a69b',()=>k.fine(()=>{for(const [a,b,u,v] of [[x,z,x+w,z+.009],[x,z+h-.009,x+w,z+h],[x,z,x+.009,z+h],[x+w-.009,z,x+w,z+h]])k.face([[a,-.029,b],[u,-.029,b],[u,-.029,v],[a,-.029,v]])}))})
  // flat coping where the curved gable stood, with a light handrail; thin drip lines at the floors
  k.piece({birth:.8},()=>k.stained(.6,()=>k.sweep([[.012,-.14],[.2,-.12],[.22,-.1],[.22,.04],[-.3,.06],[-.3,-.4]],[[-3.6,0],[L,0]],TOP-.1),.2))
  k.piece({birth:.76},()=>k.fine(()=>{for(const z of [27.42,23.6,20.2,16.87,14.58,11.5])k.box(0,-.035,z,L,0,z+.045,'k');k.use('flat','#1d1d1c',()=>{for(const x of [.4,2.7])k.box(x,-.016,30.1,x+.34,-.002,30.22,'k');k.box(2.85,-.016,12.9,3,-.002,13.05,'k')})}))
  // four white downpipes beside the South Wing, and one at the joint of balcony and wall
  k.piece({birth:.86},()=>k.use('plastic','#dcdad2',()=>{for(const [i,r] of [[0,.055],[1,.05],[2,.055],[3,.04]]){const x=L-.12-i*.17;k.tube([[x,-.09,30.8],[x,-.09,7]],r,7);k.fine(()=>{for(let z=8;z<30.6;z+=1.7)k.box(x-.075,-.12,z,x+.075,0,z+.05,'k')})}k.tube([[.14,-.07,30.3],[.14,-.07,8]],.04,6)}))
  // conduit from the corner to a lamp over the way in
  k.piece({birth:.88},()=>{k.fine(()=>k.use('plastic','#c9c7be',()=>{k.tube([[3.35,-.03,30.05],[3.35,-.03,13.55],[1.2,-.03,13.5]],.012,4);for(let z=14;z<30;z+=1.9)k.box(3.32,-.045,z,3.38,0,z+.03,'k');k.box(3.27,-.07,13.42,3.43,0,13.6,'k')}),.5);FX.floodlight(k,1.2,13.35,{})})
 })
 // ---- roof: handrail, a stride inside the parapet, and the gutter that runs along it between two kerbs
 const RP=[[5.5,-8.75],[7.55,-10.7],[15.65,-25.8],[15.6,-31.3],[24.45,-31.15]];RT.gutterChannel(k,shift(RP.slice(0,4),.6).map(([x,y],i)=>i?[x,i<3?y:-34.9]:[x+.3,y+.55]),{z:30.142,w:.5,h:.05,birth:.81,colour:'#b9b6ac',bed:'#4b4842'});k.use('steel','#dcddd8',()=>{for(let s=0;s<4;s++)k.piece({birth:.82+s*.01},()=>run(k,RP[s],RP[s+1],L=>{for(const [h,q] of [[.5,.018],[.92,.03]])k.tube([[0,0,30.24+h],[L,0,30.24+h]],q,6);k.fine(()=>{const n=max(1,round(L/2));for(let i=0;i<=n;i++){k.cylinder(L*i/n,0,30.13,31.16,.02,.02,5,{caps:false});k.box(L*i/n-.06,-.06,s<3?30.13:30.24,L*i/n+.06,.06,s<3?30.175:30.285,'b')}})}))})
 // plain dark lights in the tower, set before the old casements
 run(k,STAIR[0],STAIR[1],()=>{for(let i=1;i<8;i++)for(const o of landing(i))k.piece({birth:swap(LAND[i])},()=>k.frame(0,-.03,0,0,()=>brown(k,o.x,o.z,o.w,o.h,undefined,{slide:i===2||i===5?.6:0})));k.piece({birth:.7},()=>k.frame(0,-.03,0,0,()=>brown(k,.8,STAIRTOP+.07,1.3,1.45)))})
 // rear wing: metal windows with here and there a pane tinted green
 for(const f of FACES)if(f.long||f.stair)run(k,f.a,f.b,L=>{for(let i=2;i<8;i++)for(const o of i<7||f.long?faceOpen(f,L,i):[{...END,z:RF[7]+END.s}])k.piece({birth:(i<7?swap(RF[i]):.66)+.004*o.x},()=>k.frame(0,-.03,0,0,()=>{if(f.long){const w=o.w/2-.05,u=k.rand();[o.x,o.x+o.w-w].forEach((x,n)=>brown(k,x,o.z,w,o.h,k.rand()<.45?'#6f9c90':undefined,{tilt:u<.24&&n===(u<.12?0:1)?14+90*u:0,slide:0}))}else brown(k,o.x,o.z,o.w,o.h)}))
  // big pipes from the plant on the roof down the wall, held by brackets of angle iron
  if(f.long)k.piece({birth:.86},()=>{k.use('satin','#b9bcb6',()=>{for(const [x,r] of [[21.1,.11],[20.78,.08]]){k.tube([[x,.3,35.2],[x,-.2,35.2],[x,-.2,7.4]],r,9);for(let z=10;z<34;z+=3.4)k.box(x-r-.02,-.2,z,x+r+.02,0,z+.05,'k')}})})})
 run(k,WING[0],WING[1],L=>{for(let i=0;i<4;i++)for(let q=0;q<6;q++)k.piece({birth:.6+.05*i+.012*q},()=>k.frame(0,-.036,0,0,()=>brown(k,L*(q+.5)/6-.95,[7.2,10.5,13.8,17.1][i]+.95,1.9,1.5,undefined,{slide:(q*5+i*3)%7===0?.5:0})))})
 return k.build(engine)
}
// Dark metal window: frame, two lights with rims of their own. A tall one has a top-hung light over a fixed pane (tilt: degrees it stands out), a wide one two sliding panes (slide: how far one is pushed over the other).
const brown=(k,x,z,w,h,tint='#8b9294',{tilt=0,slide=0}={})=>k.one(()=>{const BR='#3a332d',seed=k.rand(),g=(a,c,b,e,y,o)=>{k.use('alu',BR,()=>rim(k,a,c,b,e,y,.03,.02,o?.slope||0));k.glass(a+.028,c+.028,b-.028,e-.028,{y:y+.012-(o?.slope||0),type:'ward',tint,seed,v0:z-1.4,u0:x-.4,...o})},s=.034,A=x+s,B=x+w-s,C=z+s,D=z+h-s
 k.use('alu',BR,()=>rim(k,x,z,x+w,z+h,.03,s,.06))
 if(h>w*1.3){const m=z+h*.42;k.use('alu',BR,()=>k.box(A,.032,m,B,.09,m+.035,'klr'));g(A,C,B,m,.046);const lean=(D-m-.035)*sin(tilt*PI/180);g(A,m+.035,B,D,.046,lean?{slope:lean}:undefined);if(lean)k.glass(A,m+.035,B,D,{y:.088,type:'ward',tint:'#727a7b',seed,v0:z-1.4,u0:x-.4})}
 else if(w>.7){const m=(A+B)/2,d=slide*(m-A);g(A,C,m+.016,D,.074);g(m-.016-d,C,B-d,D,.044);if(d)k.glass(m,C,B,D,{y:.092,type:'ward',tint:'#727a7b',seed,v0:z-1.4,u0:x-.4})}
 else g(A,C,B,D,.046)})

// ================================================================ the roof since the 1980s, from the air views of today
// White boxes and condensers that stood about the roof until the link was built.
function boxes({Kit,engine,detail}){
 const k=new Kit({name:'central roof boxes',seed:47,detail,style:'drop',painted:[1987]})
 k.piece({birth:.1,style:'drop'},()=>{k.use('paintwall','#dfe0dc',()=>{k.box(18.6,-31.6,30.24,22.2,-28.4,32.5);k.box(18.5,-31.7,32.5,22.3,-28.3,32.62,'');k.box(18.9,-24.6,30.6,21.5,-22.1,32.3,'');k.box(12.2,-15.6,30.24,15.6,-12.8,32.4);k.box(12.1,-15.7,32.4,15.7,-12.7,32.5,'')});k.use('concrete','#8f8a80',()=>{for(const [x,y] of [[19.1,-24.3],[21.3,-24.3],[19.1,-22.4],[21.3,-22.4]])k.box(x-.12,y-.12,30.2,x+.12,y+.12,30.6)})})
 // doors and louvres of the two plant rooms, a hatch on the tank
 for(const [x,y0,y1,z] of [[18.6,-28.4,-31.6,30.3],[12.2,-12.8,-15.6,30.3]])k.side(x,y0,x,y1,0,L=>{k.piece({birth:.16,style:'show'},()=>{k.use('paint','#6d7672',()=>k.box(.35,-.035,z,1.25,0,z+1.9,'k'));k.use('paint','#565e5b',()=>k.fine(()=>{k.box(.29,-.05,z,.35,0,z+1.96,'kb');k.box(1.25,-.05,z,1.31,0,z+1.96,'kb');k.box(.35,-.05,z+1.9,1.25,0,z+1.96,'k')}))});FX.louvrePanel(k,L-1.4,z+.8,1.1,.75,{birth:.17,style:'show'})})
 RT.hatch(k,20.2,-23.3,32.3,{birth:.2,w:.8,d:.7,h:.12,style:'show'})
 RT.condenserRow(k,20.6,-19.4,30.262,3,{birth:.5,deg:27,h:1.3})
 k.piece({birth:.5,style:'drop'},()=>{
  k.use('steel','#aeb2b2',()=>{k.tube([[20.2,-28.4,30.6],[20.2,-24.6,30.6]],.09,8);k.tube([[17.9,-26,30.45],[17.9,-17,30.45],[13.9,-12.8,30.45]],.06,7);k.tube([[22.9,-34,30.42],[22.9,-18,30.42]],.08,8)})})
 return k.build(engine)
}
// Lift tower over the end wall (it stands in the view of 1993), pent-house where the stair head had been, plant on the rear wing.
function roof80({Kit,engine,detail}){
 const k=new Kit({name:'central lift tower',seed:48,detail,style:'grow',painted:[1984,...COATS.slice(3)]})
 const block=(R,z0,z1,b,c,O={})=>{R.forEach((a,n)=>run(k,a,R[(n+1)%R.length],L=>{for(let i=0,m=z1-z0>4?2:1;i<m;i++)k.piece({birth:b+.05*i+.01*n},()=>{const p=z0+(z1-z0)*i/m,q=z0+(z1-z0)*(i+1)/m,o=(O[n]||[]).filter(o=>o.z>=p&&o.z<q);k.use('paintwall',c,()=>k.wall(0,p,L,q,o,{depth:.14}));for(const e of o)if(e.door)k.use('paint','#4b5054',()=>k.box(e.x,.08,e.z,e.x+e.w,.13,e.z+e.h,'k'));else brown(k,e.x,e.z,e.w,e.h)})}))
  k.piece({birth:b+.14},()=>{k.use('concrete','#8f897d',()=>k.prism(shift(R,-.1,true),z1-.3,z1-.18,{bottom:true}));k.use('paintwall',c,()=>k.sweep([[0,-.06],[.05,-.03],[.05,.06],[-.18,.08],[-.18,-.3]],R,z1-.06,{closed:true}))})}
 block([[3.24,2.36],[3.24,-4.96],[4.9,-4.94],[7.7,-.55],[7.05,1.8]],34.7,40.2,.02,'#dfddd6',{3:[{x:1.2,z:34.85,w:.95,h:2.05,door:1}]})
 block([[13.42,-3.1],[16.75,2.4],[13.4,4.45],[10.15,-.95]],30.24,37.1,.3,'#d5d3cb',{0:[{x:1.5,z:30.4,w:1,h:2.1,door:1},{x:4.2,z:32.6,w:1.3,h:1.2}],1:[{x:.6,z:34.95,w:1,h:2,door:1}],2:[{x:1.2,z:35.3,w:1.4,h:1}]})
 k.piece({birth:.5},()=>k.use('paintwall','#dfddd6',()=>k.frame(0,0,0,0,()=>{k.box(5.9,-7.2,34.72,7.2,-5.9,36.5,'b');k.box(5.75,-7.35,36.5,7.35,-5.75,36.62,'')})))
 // lift tower: louvres of the machine room, a seam at half height, ladder and whip aerials
 run(k,[3.24,2.36],[3.24,-4.96],L=>{FX.louvrePanel(k,2.1,38.35,1.3,.75,{birth:.2,pitch:.09,style:'show'});k.piece({birth:.17,style:'show'},()=>k.fine(()=>k.box(0,-.012,37.43,L,0,37.46,'klr')));k.piece({birth:.22,style:'show'},()=>k.use('plastic','#d5d3ca',()=>k.tube([[6.6,-.06,39.9],[6.6,-.06,34.9]],.045,6)))})
 run(k,[4.9,-4.94],[7.7,-.55],()=>FX.catLadder(k,1.1,34.74,40.2,{birth:.24,cage:false,style:'show'}));RT.aerial(k,4.3,-3.8,40.02,{birth:.26,kind:'rod',style:'show'})
 // pent-house: condensers on brackets, down pipe, louvre, vents on its roof
 run(k,[13.42,-3.1],[16.75,2.4],()=>{for(const [x,z] of [[3.3,31.15],[3.3,32.35]])FX.acSplit(k,x,z,{birth:.46,pipes:z<32?'up':false,run:.4,style:'show'});k.piece({birth:.45,style:'show'},()=>k.use('plastic','#d5d3ca',()=>k.tube([[6.1,-.06,36.8],[6.1,-.06,30.3]],.045,6)))})
 run(k,[10.15,-.95],[13.42,-3.1],()=>{FX.louvrePanel(k,1.9,35.35,1.4,.9,{birth:.46,pitch:.09,style:'show'});FX.bulkhead(k,1.9,33.2,{birth:.46,style:'show'})})
 RT.hatch(k,12.6,.2,36.92,{birth:.47,deg:57,h:.2,style:'show'});RT.cowl(k,14.6,2.2,36.92,{birth:.47,kind:'mushroom',style:'show'})
 // the terrace of the right wing was laid with small grey tiles, much mended since (air views of today)
 {const T=[[17.9,-8.34],[39.9,-8.89],[40.07,-1.95],[27.8,-1.65],[27.8,-.1],[17.62,.15]];k.piece({birth:.5,style:'show'},()=>k.use('concrete','#8f8a7e',()=>k.prism(T,20.4,20.566,{sides:false})));RT.tileGrid(k,T,20.567,{birth:.51,size:.62,deg:-1.4,bay:4.34,patches:70,tones:['#a39d90','#7d786d','#96907f'],lines:'#66625a'});for(const [x,y] of [[22.4,-8.05],[34.2,-8.35]])RT.outlet(k,x,y,20.572,{birth:.51})}
 // the roof of the wing: new covering in broad sheets, a white cap over the old dark coping, a gutter along the parapet
 {const R=shift(REAR,-.15,true),z=REARTOP+.013
  k.piece({birth:.52,style:'show'},()=>k.use('asphalt','#8b867c',()=>k.prism(R,z-.1,z,{sides:false})));RT.feltLaps(k,shift(REAR,-.2,true),z+.002,{birth:.53,w:1.9,deg:TILT[1],patches:7,colour:'#7c776d',bead:'#4c4a45'})
  k.piece({birth:.54,style:'show'},()=>k.use('panel','#dddbd2',()=>k.stained(.4,()=>k.sweep([[.02,.462],[.115,.462],[.127,.49],[.127,.612],[-.198,.638],[-.198,.462]],REAR,REARTOP,{closed:true}))))
  // plant, placed along the long side of the wing: distance from its uphill corner, depth
  run(k,[14.9,20.6],[3.2,2.4],()=>{
   RT.gutterChannel(k,[[.6,.42],[20.6,.42]],{z,w:.26,birth:.55,colour:'#c4c1b7',bed:'#5d5a53'})
   RT.airUnit(k,3.28,5.95,z,{birth:.56,deg:90,w:3.1,d:1.85,h:1.5,stub:false,colour:'#e2e4e0',style:'drop'});RT.airUnit(k,5.72,8.9,z,{birth:.6,deg:90,w:2.6,d:1.9,h:1.6,hood:false,colour:'#b6b9b7',style:'drop'});RT.condenserRow(k,9,6.8,z,3,{birth:.64,deg:90,h:1.35,style:'drop'})
   // two yellow plastic tanks with ribbed sides, strapped down on blocks
   for(const [x0,y0,x1,y1,h,b] of [[5.95,4.8,7.05,7,.95,.68],[10.3,5.1,12.05,6.25,1,.72]])k.piece({birth:b,style:'drop'},()=>{k.use('concrete','#a19c90',()=>{for(const t of [.12,.5,.88])x1-x0>y1-y0?k.box(mix(x0,x1,t)-.09,y0+.05,z,mix(x0,x1,t)+.09,y1-.05,z+.16):k.box(x0+.05,mix(y0,y1,t)-.09,z,x1-.05,mix(y0,y1,t)+.09,z+.16)});k.use('plastic','#dccf83',()=>{k.box(x0,y0,z+.16,x1,y1,z+h,'');k.box(x0+.12,y0+.12,z+h,x1-.12,y1-.12,z+h+.07,'b');k.cylinder((x0+x1)/2,(y0+y1)/2,z+h+.07,z+h+.15,.24,.24,12);k.fine(()=>{const X=x1-x0>y1-y0,n=5;for(let i=0;i<=n;i++){const t=i/n;X?k.box(mix(x0,x1,t)-.025,y0-.022,z+.2,mix(x0,x1,t)+.025,y1+.022,z+h-.03,''):k.box(x0-.022,mix(y0,y1,t)-.025,z+.2,x1+.022,mix(y0,y1,t)+.025,z+h-.03,'')}})})})
   RT.cableTray(k,[[1.2,3.85],[19.6,3.85]],{z,w:.42,n:4,step:3,birth:.76})
   k.piece({birth:.77,style:'show'},()=>{k.use('steel','#dcddd8',()=>{k.tube([[1.2,4.3,z+.2],[19.2,4.3,z+.2],[19.2,4.3,z-.02]],.05,6);for(const [x,a,b] of [[12.6,.5,3.6],[12.6,4.45,11],[8.1,.5,3.6],[3.3,7.7,11.1]])k.tube([[x,a,z+.1],[x,b,z+.1]],.05,6)});k.use('concrete','#a19c90',()=>k.fine(()=>{for(let x=2;x<19;x+=2.4)k.box(x-.1,4.18,z,x+.1,4.42,z+.15);for(const [x,a,b] of [[12.6,.5,3.6],[12.6,4.45,11],[8.1,.5,3.6]])for(let y=a+.4;y<b;y+=1.7)k.box(x-.12,y-.08,z,x+.12,y+.08,z+.05)}))})
   k.piece({birth:.8},()=>{k.use('paintwall','#e6e5df',()=>k.box(11.5,-.05,z+.1,12.4,.75,z+1.1,'b'));FX.louvrePanel(k,11.95,z+.35,.6,.5,{y:-.05})});RT.cowl(k,15.6,6.2,z,{birth:.78,kind:'mushroom',style:'show'});RT.outlet(k,14.6,.42,z+.004,{birth:.78})})}
 return k.build(engine)
}
// Link from the roof storey of the South Wing across this roof to the lift tower: a long metal corridor under a cream lean-to roof. The turret over
// the wash rooms was raised and given a low salmon-coloured roof, and bundles of pipes run between the two.
function link({Kit,engine,detail}){
 const k=new Kit({name:'central roof link',seed:49,detail,style:'grow',painted:[2007]}),V=(s,t)=>spot(P[2],P[3],s,t)
 const s0=-6.3,s1=22.4,t0=7.1,t1=9.55,h0=33.45,h1=34.75,n=13
 for(let i=0;i<n;i++){const a=s0+(s1-s0)*i/n,b=s0+(s1-s0)*(i+1)/n,e=i<n-1?b:b+.2,cut=s=>min(s,20.5) // e: the low corner of the roof reaches over the slanting end wall
  k.piece({birth:.03+.03*i},()=>{k.use('steel','#8f9492',()=>run(k,P[2],P[3],()=>{const q=a+(i?0:.05);for(const t of [t0+.06,t1-.16])if(t<9||a<20.4)k.box(q,t,30.24,q+.1,t+.1,t<8?h0:h1-.05,'bt')}));k.use('panel','#b9c1c3',()=>{run(k,V(a,t0),V(b,t0),L=>{const m=2;for(let j=0;j<m;j++)k.box(L*j/m+.012,0,30.3,L*(j+1)/m-.012,.04,h0,'k')});if(a<20.4)run(k,V(cut(b),t1),V(a,t1),L=>k.box(0,0,30.3,L,.04,h1,'k'))})
   if(i%4===2)run(k,V(a,t0),V(b,t0),()=>{k.use('panel','#d8d9d3',()=>k.box(.5,-.32,31.9,1.25,0,32.4,'k'));k.use('iron','#5d6262',()=>k.fine(()=>{for(let q=0;q<6;q++)k.box(.55,-.328,31.97+q*.065,1.2,-.32,32+q*.065,'k')}))})})
  k.piece({birth:.34+.03*i},()=>k.use('panel','#e4dbba',()=>{const q=(s,t,h)=>[...V(s,t),h],T0=t0-.28,T1=t1+.12,Z0=h0-.1,Z1=h1+.06,c=(s,t)=>t>8?min(s,20.7):s,A=q(a,T0,Z0),B=q(e,T0,Z0),C=q(c(b,9),T1,Z1),D=q(c(a,9),T1,Z1),u=v=>[v[0],v[1],v[2]+.12];k.face([u(A),u(B),u(C),u(D)]);k.face([D,C,B,A]);k.face([A,B,u(B),u(A)]);if(a<20.4)k.face([C,D,u(D),u(C)]);if(i===n-1)k.face([B,C,u(C),u(B)]);if(!i)k.face([D,A,u(A),u(D)]);for(let m=0;m<4;m++){const w=a+(b-a)*(m+.5)/4,W=c(w,9),e=.016,g=.036,p=(d,far,u)=>{const v=far?q(W+d,T1,Z1):q(w+d,T0,Z0);return [v[0],v[1],v[2]+.12+u]};k.fine(()=>{k.face([p(-e,0,g),p(e,0,g),p(e,1,g),p(-e,1,g)]);k.face([p(-e,1,0),p(-e,0,0),p(-e,0,g),p(-e,1,g)]);k.face([p(e,0,0),p(e,1,0),p(e,1,g),p(e,0,g)])})}}))
  // gutter under the low eave, a pipe from it every third length
  k.piece({birth:.4+.03*i},()=>run(k,P[2],P[3],()=>k.use('panel','#cbc4aa',()=>{const y=t0-.28;k.box(a,y-.13,h0-.17,e,y+.005,h0-.05,i?i<n-1?'lrt':'lt':'rt');k.use('flat','#55524a',()=>k.face([[a,y-.13,h0-.06],[e,y-.13,h0-.06],[e,y+.005,h0-.06],[a,y+.005,h0-.06]]));if(i%3===1)k.tube([[a+.4,y-.06,h0-.16],[a+.4,y-.06,h0-.36],[a+.4,t0-.07,h0-.62],[a+.4,t0-.07,30.3]],.04,6)})))}
 // the ends follow the slope of the roof
 k.piece({birth:.44},()=>k.use('panel','#b9c1c3',()=>{const end=(L,p,q)=>k.face([[0,0,30.3],[L,0,30.3],[L,0,q],[0,0,p]]);run(k,V(s1,t0),V(20.5,t1),L=>end(L,h0+.05,h1));run(k,V(s0,t1),V(s0,t0),L=>end(L,h1,h0+.05))}))
 // the old roof under it was sealed with a dark sheet that has weathered since
 k.piece({birth:.02},()=>k.use('concrete','#57534c',()=>k.prism(shift([[X0+.4,-31.2],[X1,-31.2],[X1,G+.6],[X2,G+.6],[X2,-14.5],[21.5,-16.3],[21,-15.5],[19.9,-13],[17.7,-8.6],[17.3,.4],REAR[8],[7.55,-6.68],[6.9,-8.1],[8.2,-10.6],[X0+1.35,-25.9]],-.3,true),30.24,30.266,{sides:false})))
 RT.tileGrid(k,shift([[X0+.4,-31.2],[X1,-31.2],[X1,G+.6],[X2,G+.6],[X2,-14.5],[21.5,-16.3],[21,-15.5],[19.9,-13],[17.7,-8.6],[17.3,.4],REAR[8],[7.55,-6.68],[6.9,-8.1],[8.2,-10.6],[X0+1.35,-25.9]],-.4,true),30.268,{birth:.04,size:.9,deg:TILT[0],bay:5.4,patches:46,tones:['#645f56','#4a4640','#6e685d'],lines:'#46423c',seal:'#33302c'})
 for(const [x,y] of [[14.6,-20.6],[23.2,-34.2]])RT.outlet(k,x,y,30.272,{birth:.05})
 // the raised turret: plain white walls and a low hipped slab
 {const T=[[21,-15.5],[24.3,-13.6],[23,-11.2],[19.9,-13]],R=[[20.85,-15.95],[25.3,-13.75],[23.3,-10.5],[18.85,-12.9]],c=[22.05,-13.3,34.5]
  T.forEach((a,n)=>k.piece({birth:.5+.02*n},()=>run(k,a,T[(n+1)%4],L=>{const o=n===3?[{x:.9,z:31.6,w:.8,h:1.1}]:[];k.use('paintwall','#dcd9d0',()=>k.wall(0,30.5,L,34,o,{depth:.14}));for(const e of o)brown(k,e.x,e.z,e.w,e.h)})))
  k.piece({birth:.62},()=>{k.use('paintwall','#a3897c',()=>k.prism(R,33.84,34.06,{bottom:true,top:false}));k.use('paintwall','#dba994',()=>k.one(()=>R.forEach((a,n)=>k.face([[...a,34.06],[...R[(n+1)%4],34.06],c]))));k.use('paintwall','#c99a86',()=>{for(const a of R)k.tube([[...a,34.05],c],.035,5)})})}
 // pipes on trestles beside the corridor, a duct behind them
 k.frame(...P[2],0,TILT[0],()=>{RT.pipeRack(k,[[-1.5,10.35],[13.6,10.35]],{birth:.74,z:30.266,h:.42,n:4,r:.075,lag:1,valves:1,step:3.2});RT.duct(k,[[-1.2,11.65],[5.4,11.65]],{birth:.8,z:30.266,w:.8,h:.6,leg:.3,ends:['down','mouth']})})
 return k.build(engine)
}

// ================================================================ window air conditioners, 1970s-90s
// They sit in the panes of the new strips, each in a board cut to the pane, and on brackets at the gable. What drips from them marks the wall below.
function coolers({Kit,engine,detail}){
 const k=new Kit({name:'central coolers',seed:36,detail,style:'pop',painted:[1980]}),TONE=['#c9c3b2','#b9b6ac','#d2cdbf']
 const wet=(x,z,h,y)=>k.use('paintwall','#e2e0d8',()=>k.wall(x-.2,z-h,x+.24,z,[],{y,runs:0,under:1}))
 E.forEach((e,j)=>{for(const g of stretches([...P.slice(0,5),[17.4,F]]))if(!g.bow&&g.s>1)run(k,g.a,g.b,()=>spans(g).forEach(({a,b,m},n)=>{const u=k.rand();if(u>.78&&g.s<4)return
  const w=(b-a)/m,i=floor(u*1.27*m)%m,x=a+w*(i+.5),up=u>.3,z=up?e+2.38:e+1.55,c=w/2-.33-.03;k.piece({birth:.9*order(j,g.s,x)},()=>{FX.acWindow(k,x,z,{colour:TONE[(n+j)%3],rusty:u<.12,stand:!up,inset:-.07,board:[c,c,up?.06:.012,up?.055:.08]});wet(x,e+1.47,.5+.7*u,-SKIN-.0095)})}))})
 run(k,[X1,G],[X2,G],()=>{for(const [x,z] of [[4.79,18.75],[4.79,25.45],[4.79,22.15],[4.79,15.15],[2.7,19.1]]){const u=k.rand();k.piece({birth:.7+u*.25},()=>{k.frame(0,-.014,0,0,()=>FX.acWindow(k,x,z,{colour:TONE[floor(u*3)],rusty:u>.6,hood:u<.5}));wet(x,z-.06,1.1+u,-.0205)})}})
 // and under the metal windows of the right wing
 run(k,WING[0],WING[1],L=>{for(const [q,i,dx] of [[1,1,-.45],[2,3,.45],[3,0,-.45],[4,2,.45],[5,3,-.45]]){const x=L*(q+.5)/6+dx,z=[7.2,10.5,13.8,17.1][i]+.42;k.piece({birth:.6+.05*q},()=>{FX.acWindow(k,x,z,{colour:TONE[q%3],hood:q%2>0,rusty:q===4});wet(x,z-.08,min(.9,z-7.2),-.0205)})}})
 return k.build(engine)
}

// ================================================================ right wing of the 1950s
// Four storeys under a paved roof terrace. On the uphill side its top storey stands back behind a covered walk that runs on to the slope.
function rightWing({Kit,engine,detail}){
 const k=new Kit({name:'central right wing',seed:37,detail,style:'grow',painted:[1955,1979,...COATS.slice(3)]}),Z=[7.2,10.5,13.8,17.1,20.5],xs=[18.1,22.5,26.9,31.3,35.7,39.8],CON='#a7a296',RENDER='#dcd6c8',H=21.36
 const y0=x=>-8.55-(x-17.72)*.0246,y1=x=>.36-(x-17.4)*.0245,inn=shift(WING,-.12,true),TER=[WING[0],WING[1],[40.27,-1.75],[28,-1.45],[28,.1],WING[3]],WALK=[[28,-1.45],[40.27,-1.75],[42.4,-1.8],[42.4,.95],[28,1.25]]
 k.mat('concrete',CON);Z.forEach((z,i)=>{const b=.02+.1*i;k.piece({birth:b},()=>k.prism(i===4?shift(TER,-.12,true):inn,z-.17,z,{bottom:true}));if(i===4)return;for(const x of xs)for(const f of [.03,.55,.97]){const y=i===3&&f>.9&&x>27?-1.75:y0(x)+(y1(x)-y0(x))*f;k.piece({birth:b+.02+k.rand()*.02},()=>k.box(x-.17,y-.17,z,x+.17,y+.17,Z[i+1]-.17,'bt'))}
  for(const f of [.03,.55,.97])if(i<3||f<.9)k.piece({birth:b+.06},()=>run(k,[xs[0],y0(xs[0])+(y1(xs[0])-y0(xs[0]))*f],[xs[5],y0(xs[5])+(y1(xs[5])-y0(xs[5]))*f],L=>k.box(0,-.13,Z[i+1]-.6,L,.13,Z[i+1]-.16,'lrt')))})
 const side=(a,c,n,w,i,b)=>run(k,a,c,L=>{const z=Z[i],O=Array.from({length:n},(_,q)=>({x:L*(q+.5)/n-w/2,z:z+.95,w,h:1.5}));for(let q=0;q<n;q++){k.piece({birth:b+q*.006},()=>k.use('stucco',RENDER,()=>k.wall(L*q/n,i?z:7,L*(q+1)/n,Z[i+1],O.slice(q,q+1),{depth:.14})));k.piece({birth:b+.26+q*.006,style:'show'},()=>k.window(O[q].x,O[q].z,O[q].w,O[q].h,{y:.06,cols:w<1.5?2:4,rows:3,bar:.028,frame:.05,mat:'paint',colour:'#8c9a90',type:'ward',v0:z,u0:O[q].x-1,sill:.07,sillOut:.1,transom:.72}))}
  k.piece({birth:b+.2},()=>k.use('stucco',TRIM,()=>k.box(0,-.09,Z[i+1]-.12,L,0,Z[i+1]+.02,'k')))})
 for(let i=0;i<4;i++){const b=.42+.06*i;side(WING[0],WING[1],6,1.9,i,b);side(WING[1],i<3?WING[2]:[40.27,-1.75],2,1.4,i,b);if(i<3)side(WING[2],WING[3],6,1.9,i,b);else{side([40.27,-1.75],[28,-1.45],3,1.9,i,b);side([28,-1.45],[28,.1],0,1,i,b);k.piece({birth:b},()=>run(k,[28,-1.45],[28,.1],L=>k.use('stucco',RENDER,()=>k.wall(0,Z[3],L,Z[4]))));side([28,.1],WING[3],3,1.9,i,b)}}
 // rain pipes and a soil stack down the street side, vents under some of the windows
 run(k,WING[0],WING[1],L=>{for(const [q,b] of [[1,.83],[4,.84]])k.piece({birth:b,style:'show'},()=>{castPipe(k,L*q/6+.02,7.05,20.36,{y:-.15,colour:'#cbc6b9',step:2.05,far:true});k.use('iron','#cbc6b9',()=>k.lathe([[.055,-.28],[.12,-.05],[.14,.05],[.11,.05]],L*q/6+.02,-.15,20.6,8))})
  k.piece({birth:.85,style:'show'},()=>FX.soilStack(k,L*2.5/6+1.45,7.1,22.3,{floors:Z.slice(1,4).map(z=>z-.3),r:.055,colour:'#cbc6b9'}))
  k.piece({birth:.86,style:'show'},()=>k.fine(()=>{for(let i=0;i<4;i++)for(const q of [0,2,3,5])FX.airBrick(k,L*(q+.5)/6+(i+q)%3*.5-.5,Z[i]+.42,{w:.3,h:.16,kind:'slots'})}))})
 // roof terrace: grey paving laid in squares, a plain white parapet all round
 k.piece({birth:.86},()=>{k.use('stucco',RENDER,()=>k.sweep([[0,0],[0,.8],[.05,.83],[.05,.93],[-.18,.95],[-.18,-.05]],TER,20.5,{closed:true}));k.use('concrete','#a8a194',()=>k.prism(shift(TER,-.1,true),20.4,20.54,{sides:false}))})
 k.piece({birth:.9},()=>k.fine(()=>{const n=[24,9],q=(i,j)=>{const x=18.1+21.8*i/n[0],lo=y0(x)+.3,hi=(x>27.6?-1.75:.1)-.02;return [x,lo+(hi-lo)*j/n[1],20.556]};for(let i=0;i<n[0];i++)for(let j=0;j<n[1];j++){const t=k.rand();if(t<.5)continue;k.use('concrete',t<.72?'#aea79a':t<.86?'#9f988b':'#b5aea2',()=>{const e=.02,A=q(i,j),B=q(i+1,j),C=q(i+1,j+1),D=q(i,j+1);k.face([[A[0]+e,A[1]+e,A[2]],[B[0]-e,B[1]+e,B[2]],[C[0]-e,C[1]-e,C[2]],[D[0]+e,D[1]-e,D[2]]])})}},.6))
 // covered walk
 const post=x=>1.02-(x-28)*.0208
 k.use('concrete','#b5afa2',()=>{for(const [i,x] of [28.2,31,33.8,36.6,39.4,42.2].entries())k.piece({birth:.5+.02*i},()=>{k.box(x-.13,post(x)-.13,x>39?12:7,x+.13,post(x)+.13,Z[3]-.17,'bt');k.use('stucco',RENDER,()=>k.box(x-.13,post(x)-.13,Z[3],x+.13,post(x)+.13,H-.16,'bt'))})})
 k.piece({birth:.62},()=>{k.use('concrete','#a29c90',()=>k.prism(shift(WALK,-.03,true),Z[3]-.19,Z[3]-.02,{bottom:true}));k.use('stucco',RENDER,()=>{for(const [a,c] of [[WALK[2],WALK[3]],[WALK[3],WALK[4]],[WALK[4],[28,.1]]])run(k,a,c,L=>k.box(0,0,Z[3]-.3,L,.12,Z[3]+1,'b'))})})
 k.piece({birth:.8},()=>{k.use('stucco','#e4e1d8',()=>{k.prism([[27.9,-1.27],[40.4,-1.57],[42.6,-1.62],[42.6,1.2],[27.9,1.5]],H-.16,H,{bottom:true});k.sweep([[0,0],[0,.14],[-.14,.14],[-.14,0]],[[42.6,-1.62],[42.6,1.2],[27.9,1.5]],H)})})
 k.piece({birth:.84},()=>k.use('iron','#cfcdc4',()=>{for(const o of [0,.16])k.tube([[42.3,.75+o,H+.12],[28.2,1.05+o,H+.12]],.045,6)}))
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
 run(k,[X1,G],[X2,G],()=>k.use('cloth','#d3c9ae',()=>{for(const o of GABLE.filter(o=>o.i===5||o.i===2&&o.c!=='A'||o.i===0&&o.x===2.2))k.piece({birth:.6+k.rand()*.3},()=>{const n=o.c==='C'||o.w>1?2:1,rows=o.h>2?2:1;for(let c=0;c<n;c++)for(let q=0;q<rows;q++){const x0=o.x+.06+(o.w-.12)*c/n,x1=o.x+.06+(o.w-.12)*(c+1)/n,z0=o.z+.06+(o.h-.12)*q/rows,z1=o.z+.06+(o.h-.12)*(q+1)/rows;tape(k,x0,z0,x1,z1,.074);tape(k,x0,z1,x1,z0,.072)}})}))
 return k.build(engine,{probe:false})
}
const tape=(k,x0,z0,x1,z1,y)=>{const L=hypot(x1-x0,z1-z0),c=(z1-z0)/L*.018,s=(x1-x0)/L*.018,q=[[x0+c,y,z0-s],[x1+c,y,z1-s],[x1-c,y,z1+s],[x0-c,y,z0+s]];k.face(q)}

// ================================================================
export async function build(ctx){
 const {site,plant,person}=ctx,W=site.WHEN,bones=structure(ctx),shell=(await breathe(),envelope(ctx)),fit=(await breathe(),fittings(ctx)),porch=(await breathe(),entrance(ctx)),gate=(await breathe(),lattice(ctx)),glass=(await breathe(),glazing(ctx)),cool=(await breathe(),coolers(ctx)),wing=(await breathe(),rightWing(ctx)),war=(await breathe(),wartime(ctx)),age=await aged(ctx),
  loft=(await breathe(),fittings(ctx,true)),first=(await breathe(),roof32(ctx)),added=(await breathe(),raised(ctx)),crest=(await breathe(),crest50(ctx)),white=(await breathe(),lights57(ctx)),ink=(await breathe(),dark(ctx)),ink2=(await breathe(),dark(ctx,true)),stack=(await breathe(),flue57(ctx)),nook=(await breathe(),lookout(ctx)),shaft=(await breathe(),shaft67(ctx)),huts=(await breathe(),boxes(ctx)),tower=(await breathe(),roof80(ctx)),bridge=(await breathe(),link(ctx)),
  poles=[staging(ctx,'central staging 1950',61,[[REAR[6],[14.9,20.6],[3.2,2.4],[3.2,-5]],[STAIR[0],[4.75,-8.58]]],30.2,35.3),staging(ctx,'central staging 1987',62,[[[3.2,1.9],[3.2,-5]],[STAIR[0],[4.75,-8.58]]],34.4,40.4),staging(ctx,'central staging 2007',63,[[spot(P[2],P[3],-6.3,7.1),spot(P[2],P[3],22.4,7.1)]],30.24,34.4,{stand:true})],all=[bones,shell,fit,porch,gate,glass,cool,wing,war,age,loft,first,added,crest,white,ink,ink2,stack,nook,shaft,huts,tower,bridge,...poles]
 const [c0,c1]=W.central.in,[g0,g1]=W.centralGlazed.in,cs=c1-c0,gs=g1-g0,w=(a,b)=>[c0+cs*a,c0+cs*b],gw=(a,b)=>[g0+gs*a,g0+gs*b],bulbs={value:{x:0,y:0,z:0}},globe={value:{x:0,y:0,z:0}} // the lamps are out by day and while the town is dark
 for(const [b,u] of [[fit,bulbs],[loft,bulbs],[porch,globe]])b.group.traverse(o=>{if(o.material?.uniforms)o.material.uniforms.uEmit=u})
 const T={bones:w(0,.68),shell:w(.26,.97),skin:w(.57,.83),fit:w(.83,1),porch:w(.72,1),off:gw(0,.72),glass:gw(.12,1),cool:gw(.45,1.1),coolOut:[4.6,5.2],warIn:[2.18,2.21],warOut:[2.35,2.38],ageIn:[2.35,2.5],
  // what came and went on the roof and on the dark end: [begun, up, taking down, gone]
  first:[...w(.86,1),2.42,2.47],added:[2.46,2.58],crest:[2.52,2.63,3.3,3.42],white:[3.024,3.034,3.3,3.36],ink:[2.3,2.36,3.36,3.45],ink2:[2.62,2.64,3.34,3.37],stack:[3.026,3.034,3.225,3.24],nook:[3.036,3.046,3.405,3.415],shaft:[3.1,3.14,3.39,3.405],huts:[3.54,3.6,6.5,6.56],tower:[3.42,3.58],bridge:[6.6,6.85],
  poles:[[2.445,2.465,2.578,2.6],[3.4,3.425,3.58,3.6],[6.585,6.6,6.85,6.865]]},span=site.span,B={spread:.1,lift:3},BW={spread:.2,lift:1}
 // people and planting
 const at=(a,b,x,y,z)=>[...spot(a,b,x,y),z],face=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0])*180/PI-90
 const V1=face(P[2],P[3]),V2=face(P[3],P[4])
 for(const [kind,s,x,j,from,to] of [['nurse1930',2,15.9,3,1.98,2.45],['patient',2,8.2,2,1.98,2.45],['nurse1930',3,7.4,2,1.98,2.45],['patient',3,1.6,1,1.98,2.45],['nurse1950',2,16.1,3,2.45,3.3],['nurse1950',3,7.6,2,2.45,3.3],['patient',2,5,1,2.45,3.3]])person(kind,...at(P[s],P[s+1],x,.55,E[j]+.4),{face:s===2?V1:V2,from,to})
 for(const [u,v,kind,turn] of [[-.35,-2.6,'doctor1920',0],[2.1,-2.2,'nurse1930',40],[-2.4,-3.2,'visitor1920',150]])person(kind,...at(Q[1],Q[2],DOOR+u,v,7.2),{face:V1+turn,from:1.97,to:2.17})
 for(const [a,b,x,z,turn,from,to] of [[REAR[6],[14.9,20.6],4.2,32.98,0,2.475,2.57],[REAR[6],[14.9,20.6],9.6,30.96,180,2.47,2.55],[[3.2,2.4],[3.2,-5],2.6,32.98,0,2.48,2.575],[[14.9,20.6],[3.2,2.4],12,32.98,20,2.485,2.565]])person('worker1950',...at(a,b,x,-.98,z),{face:face(a,b)+180+turn,from,to})
 for(const [x,z,from,to] of [[1.9,38.36,3.44,3.56],[5.6,36.62,3.44,3.5]])person('worker1950',...at([3.2,1.9],[3.2,-5],x,-.98,z),{face:face([3.2,1.9],[3.2,-5])+180,from,to})
 // flowering creeper over the second balcony, growth on the attic and down the street corner by the 1950s
 // (photograph of 1956: a dense hedge of it along the whole garden side of the second balcony from the top, thin trails on the ledge under the attic)
 const flat=V1+90,vine=(x,y,z,o)=>plant('creeper',x,y,z,{far:900,...o}) // hangings as wide as the building count from the racecourse too
 for(let i=0;i<60;i++){const u=odd(i+17);vine(...at(P[2],P[3],1.5+i*.257+.2*(odd(i+3)-.5),-.1,E[2]+1.14-.46*u*u-.12*odd(i+29)),{s:.26+.22*odd(i+11),rot:flat,v:i%6===4?0:1,from:2.35,to:3.34})}
 vine(...at(P[3],P[4],.25,-.06,E[2]+1.05),{s:.34,rot:V2+90,v:1,from:2.35,to:3.34})
 // by about 1960 it had closed over the two balconies below as well (press view from above)
 for(const [j,n] of [[1,42],[0,40]])for(let i=0;i<n;i++){const q=i+97*j,u=odd(q+17);vine(...at(P[2],P[3],1.75+i*14.7/n+.25*(odd(q+3)-.5),-.1,E[j]+1.1-.5*u*u-.14*odd(q+29)),{s:.32+.24*odd(q+11),rot:flat,v:i%5===2?0:1,from:3.012,to:3.34,span:.026})}
 // on the roof storey it creeps along the two string courses, thick at the far end and thin toward the street, hangs from them here and there and roots in the ledge
 const twig=(x,y,z,s,i)=>vine(...at(P[2],P[3],x,y,z-.78*s),{s,rot:flat,v:i%3,from:2.4,to:3.34}),thick=(x,n)=>drift(x*1.1+n)*1.5-.12-.045*x
 for(let i=0;i<120;i++){const x=1.5+i*.122+.1*odd(i+61);if(odd(i+401)<thick(x,3))twig(x,-.07,28.2+.15*(odd(i+7)-.6),.15+.15*odd(i+33),i);if(odd(i+503)<thick(x,40)-.1)twig(x,-.16,27.63+.12*(odd(i+81)-.6),.13+.13*odd(i+57),i+1);if(odd(i+607)<.24-.008*x)twig(x,-.4,LEDGE+.06,.07+.07*odd(i+19),i)}
 for(let j=0;j<11;j++){const x=1.8+j*1.05+.7*odd(j+23),n=2+Math.floor(4*odd(j+71)*(1-j/14));for(let i=0;i<n;i++)twig(x+.1*i*(odd(j+5)-.5)+.06*odd(i+j),-.05,27.5-.17*i,.16-.018*i,i+j)}
 for(let i=0;i<5;i++)vine(...at(P[3],P[4],.15+i*i*.16,-.05,28.05+.08*odd(i+3)),{s:.2-.02*i,rot:V2+90,v:i%3,from:2.4,to:3.34})
 // The street corner: thick over the first balcony and over the end of the second, both in 1956 and 1957. The pier was still bare
 // at its foot and beside the second opening in 1956; a year later the leaves reached from the ground to the third balcony.
 const leaves=(x,z,s,from=2.35,v=1,y=F-.06)=>vine(x,y,z,{s,v,rot:0,from,to:3.36,span:from>3?.009:.04})
 for(let z=7.3,i=0;z<18.9;z+=.46,i++){const from=z>12&&z<16.4?2.35:3.003;leaves(17.28+.1*sin(z*3),z,.56+.08*sin(z*5),from,i%3);leaves(17.93+.1*sin(z*2.3),z+.2,.42+.07*sin(z*4),from,(i+1)%3,G-.06)}
 for(let i=0;i<9;i++){leaves(14.4+i*.37,12.3+.22*sin(i*2),.7);leaves(14.45+i*.37,13.2+.15*sin(i*1.3),.74);leaves(14.35+i*.4,12.36+.1*sin(i*1.7),.52,2.35,i%3,F-.47);leaves(14.4+i*.39,19.3+.12*sin(i*2.6),.27+.06*sin(i*3.3),3.003,i%3,F-.03)}
 for(let i=0;i<5;i++){leaves(15.8+i*.38,15.75+.3*sin(i*2.2),.62);leaves(15.9+i*.38,16.5+.12*sin(i*2),.72)}
 for(let i=0;i<7;i++)vine(...at(P[3],P[4],5+i*.52,-.06,E[0]+.3+.15*sin(i*2)),{s:.8,rot:V2+90,v:1,from:2.35,to:3.36})
 // climbers on the dark tower: each keeps to the strip beside the windows, w metres wide, with bare stretches between, thinner toward the top
 const climb=(a,b,x,w,z0,z1,n)=>{for(let z=z0,i=0;z<z1;z+=.36,i++){const t=(z-z0)/(z1-z0);if(drift(z*.42+n)<.12+.4*t)continue;vine(...at(a,b,x+w*(drift(z*.3+n+50)-.5+.5*(odd(i+n)-.5)),-.05,z),{s:(.34+.34*odd(i+n+5))*(1-.4*t),rot:face(a,b)+90,v:i%3,from:z>29?2.7:2.4+.05*t,to:3.42})}}
 climb([3.2,2.4],[3.2,-5],1.9,1.1,7.2,27,11);climb([3.2,2.4],[3.2,-5],6.1,1.3,7.3,31.5,29);climb(STAIR[0],STAIR[1],.4,.45,7.2,33.4,47)
 for(let i=0;i<9;i++)vine(...at(STAIR[0],STAIR[1],.4+i*.3,-.05,33.4+.35*odd(i+15)),{s:.45+.3*odd(i+91),rot:face(STAIR[0],STAIR[1])+90,v:i%3,from:2.7,to:3.42})
 for(const [s,x,j] of [[2,2.4,3],[2,6,3],[3,2.2,3],[3,5.2,2],[2,12.2,2]])plant('potted',...at(P[s],P[s+1],x,.45,E[j]+.4),{s:.8,from:1.98,to:3.36})
 for(const [x,s] of [[14.9,.12],[15.5,.2],[15.9,.15],[16.5,.24],[16.8,.2],[17.1,.13]])plant('shrub',x,-36.02,LEDGE+.04,{s,from:2.4,to:3.45})
 // ---- lamps: the two globes, a few verandah lamps, and warm light in the hall
 const lights=porch.lights.map(l=>({...l,from:1.97,to:3.7})),globes=porch.lights.map(l=>l.at) // the globes go dark when the forecourt building closes in the porch
 for(const [s,x,j] of LAMPS.slice(0,6))lights.push({at:at(P[s],P[s+1],x,1.7,E[j]+2.7),colour:[1,.74,.45],power:.34,radius:4,from:1.97,to:3.35})
 const door=at(Q[1],Q[2],DOOR,0,7.22)
 // Height of the paving before the entrance, null anywhere else.
 const dl=hypot(Q[2][0]-Q[1][0],Q[2][1]-Q[1][1]),dx=(Q[2][0]-Q[1][0])/dl,dy=(Q[2][1]-Q[1][1])/dl
 const level=(x,y,p)=>{if(p<1.9)return null;const a=x-door[0],b=y-door[1],u=a*dx+b*dy,v=a*dy-b*dx;return v>-3&&v<2.05&&abs(u)<(v<0?1.2:5.6)?7.22:v>=2.05&&v<4.6&&abs(u)<1.63?7.205:null}
 return {name:'central',tris:all.reduce((n,b)=>n+b.tris,0),lights,
  anchors:{entrance:door,entranceOut:at(Q[1],Q[2],DOOR,-6,8.8),entranceLampL:globes[0],entranceLampR:globes[1],balcony:at(P[3],P[4],7.7,.9,E[3]+2),balconyLook:[24,-140,14],roof:[20.3,-28,30.3],gable:[21,G,20],corner:[X0,F,24.5]},
  level,
  update(s){
   const p=s.p,e=2.1*(s.state?.emit??1)*(s.state?.lamps??0);bulbs.value.x=bulbs.value.y=bulbs.value.z=e;globe.value.x=globe.value.y=globe.value.z=p<3.7?e:0
   bones.set(span(p,T.bones),B);shell.set(span(p,T.shell),B)
   // the first fifth of the fittings is the plaster of the gable, which keeps pace with the other walls
   fit.set(p<g0-.02?.2*span(p,T.skin)+.8*span(p,T.fit):1-span(p,T.off),B);loft.set(span(p,T.fit)*(1-span(p,[3.021,3.026])),B)
   for(const [b,n] of [[first,'first'],[added,'added'],[crest,'crest'],[white,'white'],[ink,'ink'],[ink2,'ink2'],[stack,'stack'],[nook,'nook'],[shaft,'shaft'],[huts,'huts'],[tower,'tower'],[bridge,'bridge']]){const t=T[n];b.set(span(p,t)*(t[2]?1-span(p,[t[2],t[3]]):1),B)}
   poles.forEach((b,i)=>{const t=T.poles[i];b.set(span(p,[t[0],t[1]])*(1-span(p,[t[2],t[3]])),B)})
   porch.set(span(p,T.porch),B)
   gate.set(span(p,T.porch),B)
   glass.set(span(p,T.glass),B);cool.set(span(p,T.cool)*(1-span(p,T.coolOut)),B)
   wing.set(span(p,W.rightWing.in),B);war.set(span(p,T.warIn)*(1-span(p,T.warOut)),BW);age.set(span(p,T.ageIn)*(1-span(p,gw(0,.3))),B)
  }}
}
