// The Hindu Temple, 1B Wong Nai Chung Road, built from February to September 1953 against the hill beside the hospital.
// Street front: levels from the 2026 panorama, widths from the 1993 photograph. Five giant pilasters 3.71 m apart carry a cornice;
// garages and a mezzanine sit between them, the prayer hall with four tall windows above, a ribbed dome at the hospital end.
// The walls are drawn in the weathered off-white render they wore until the scaffold of early 2011 (measured against the hospital in the view of 2008).
// A second set is blended in for the pink of the years after: pale below, salmon at the hall, in every street picture from 2016 to March 2022. The peach and maroon of today came only at the end of 2022.
import {T,U,sat,mix} from '../engine/util.js'
import {tone} from '../engine/kit.js'
import {RING,WHEN,span} from '../campus/site.js'
import {condenserRow,flagpole,outlet,potRow,upstand} from '../campus/rooftop.js'
import {downpipe,wires} from '../campus/fittings.js'
// role: [render until 2011, paint since]. Every first colour is used once only, the repainting finds its role by it.
const PAINT={wall:['#cbc7bf','#d8bfbf'],pier:['#d6d1c9','#dcc4c3'],high:['#c3bdb1','#d1aba2'],cream:['#cfc9bd','#d6b2a8'],trim:['#b2ada2','#c6a298'],base:['#a7a196','#cdb2b0'],soffit:['#8a8479','#ae8f87'],
 dome:['#aaa599','#c3b8aa'],rib:['#958f84','#ab9f92'],bud:['#a9a497','#9a5a48'],spout:['#b7b2a7','#bdb8ae'],flank:['#d0ccc3','#d7bbb9'],shutter:['#8d8f8e','#b99a93']}
const WHITE='#d9d3c5'
const A=[77.5,-48.5],B=[100.1,-49.7],BACK=[78.5,-32],EAST=[100.7,-38.5],LONG=22.63
const PILASTER=[3.86,7.57,11.28,14.99,18.7],BAY=[[.88,3.45],[4.27,7.16],[7.98,10.87],[11.69,14.58],[15.4,18.29],[19.11,21.95]],TALL=[5.71,9.42,13.13,16.84]
const DOME={x:80,y:-44.6,shape:[[3.2,14.9],[3.22,15.5],[3.18,16.15],[3.08,16.7],[2.9,17.22],[2.62,17.72],[2.25,18.15],[1.8,18.55],[1.35,18.87],[.95,19.05],[.7,19.12]]}
const DARK='#2f2b29'
// The building line moved inwards: a list of distances per side, one for all when there is a single number.
function inset(ring,d){
 const n=ring.length,L=ring.map((a,i)=>{const b=ring[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/l,(b[1]-a[1])/l],e=Array.isArray(d)?d[i]??d[d.length-1]:d;return {p:[a[0]-u[1]*e,a[1]+u[0]*e],u}})
 return L.map((c,i)=>{const o=L[(i+n-1)%n],k=o.u[0]*c.u[1]-o.u[1]*c.u[0];if(Math.abs(k)<.02)return c.p;const t=((c.p[0]-o.p[0])*c.u[1]-(c.p[1]-o.p[1])*c.u[0])/k;return [o.p[0]+o.u[0]*t,o.p[1]+o.u[1]*t]})
}
const FLOOR=inset(RING.temple,[.2,.66,.36,.2])
const paint=(k,role,fn)=>k.use('stucco',PAINT[role][0],fn)
// ---- 1. what stood here before: an open slope behind a low rubble wall
function slope(k){
 for(let x=78.8,i=0;x<113.8;i++){const w=2.2+k.rand()*1.4,b=Math.min(113.8,x+w),h=1.02+k.rand()*.2,y=-49.35-.15*Math.sin(i)*.4;k.use('granite',i%3?'#8c8678':'#7e796c',()=>k.box(x,y,-.6,b,y+.42,h));k.use('granite','#9b9587',()=>k.box(x-.03,y-.05,h,b,y+.47,h+.1));x=b}
 k.use('timber','#6d5d47',()=>{for(const x of [95.2,97.9])k.box(x,-49.5,-.4,x+.14,-49.2,1.7);k.fine(()=>{for(let i=0;i<9;i++)k.box(95.4+i*.28,-49.42,.3,95.5+i*.28,-49.36,1.45)});k.box(95.3,-49.45,.55,97.9,-49.4,.65);k.box(95.3,-49.45,1.2,97.9,-49.4,1.3)})
}
// From about 1930 until the temple a white building stood on the slope (view from the hill of about 1933). Its use is not known: tall arched bays
// between slim piers under a flat roof that reaches out to the west, a stair climbing behind them, and a blank block with a little roof tower beside it.
function arcade(k){
 const P=[3.28,7.19,11.15,15.1],TOP=9.3,FLOOR=.34,LAND=4.95
 k.side(79,-48.7,97.4,-49.3,0,L=>{
  k.mat('granite','#8f897d');k.piece({},()=>k.box(.1,-.28,-.6,L,4.9,.18,'b'));k.mat('concrete','#a59e90');k.piece({},()=>k.box(0,-.2,.18,L,4.9,FLOOR,'b'))
  k.mat('stucco',WHITE)
  // back wall with the doors of both floors, end wall under the overhang, floor of the upper landing; every bay has its window upstairs
  k.wall(0,FLOOR,L,TOP,[{x:.8,z:FLOOR,w:1.5,h:2.7},{x:.85,z:4.9,w:1.4,h:2.1},{x:4.5,z:4.9,w:1.4,h:2.1},{x:8.5,z:4.9,w:1.4,h:2.1},{x:12.4,z:LAND,w:1.4,h:2.7},{x:15.8,z:FLOOR,w:1.4,h:2.6}],{y:4.6,depth:.22,under:.5})
  k.use('varnish','#4c3a2c',()=>{for(const [x,z,w,h] of [[.8,FLOOR,1.5,2.7],[12.4,LAND,1.4,2.7],[15.8,FLOOR,1.4,2.6]])k.box(x,4.76,z,x+w,4.82,z+h,'k')});for(const x of [.85,4.5,8.5])k.window(x,4.9,1.4,2.1,{y:4.72,cols:3,rows:3,colour:'#6d6252',sill:0})
  // the open end toward the hospital: a plinth and a band at the height of the landing, the hood of the door, sills, and the pipe that drains this half of the roof
  k.use('stucco','#aaa395',()=>{k.piece({},()=>{k.box(0,4.565,FLOOR,.8,4.6,.72,'kb');k.box(2.3,4.565,FLOOR,3.1,4.6,.72,'kb');k.box(-.035,4.565,FLOOR,0,4.95,.72,'rkb')})})
  k.piece({},()=>k.stained(.5,()=>{k.box(0,4.54,LAND-.62,3.1,4.6,LAND-.36,'k');k.box(-.06,4.54,LAND-.62,0,4.95,LAND-.36,'rk');k.box(.62,4.3,3.1,2.48,4.6,3.2,'k');for(const x of [.85,4.5,8.5])k.box(x-.08,4.5,4.8,x+1.48,4.6,4.9,'k')}))
  k.frame(0,4.6,0,0,()=>downpipe(k,.34,FLOOR,TOP-.06,{colour:'#8f8b80'}))
  k.piece({},()=>k.box(3.1,.4,FLOOR,3.42,4.6,8.2,'b'));k.piece({},()=>k.box(11.15,.5,LAND-.24,L,4.6,LAND,''))
  // piers from the ground to the roof, the outer one stands back under the overhang
  k.piece({},()=>{k.stained(.5,()=>k.box(.06,1.5,.62,.5,1.94,TOP-.34,'tb'),.34);k.box(-.01,1.43,FLOOR,.57,2.01,.62,'b');k.box(0,1.44,TOP-.34,.56,2,TOP-.1,'');k.box(.06,1.5,TOP-.1,.5,1.94,TOP,'tb')});for(const x of P)k.piece({},()=>{k.box(x-.27,-.14,-.3,x+.27,.44,TOP,'tb');k.box(x-.34,-.21,-.3,x+.34,.44,.62,'b');k.box(x-.33,-.2,TOP-.34,x+.33,.44,TOP-.1,'')})
  // three high arches; the wall stops short of the roof and leaves a dark gap for the air
  const bays=[[P[0]+.27,P[1]-.27],[P[1]+.27,P[2]-.27],[P[2]+.27,P[3]-.27]]
  for(const [a,b] of bays){const c=(a+b)/2;k.piece({},()=>{k.wall(a,FLOOR,b,8.2,[{x:c-1.22,z:FLOOR+.001,w:2.44,h:6.24,arch:true}],{y:.06,depth:.3});k.box(a,.06,8.2,b,.4,8.28,'b');k.fine(()=>{const p=[];for(let i=0;i<=14;i++){const t=Math.PI*(1-i/14);p.push([c+Math.cos(t)*1.3,.04,FLOOR+5.02+Math.sin(t)*1.3])}k.tube(p,.05,4);for(const x of [c-1.34,c+1.1])k.box(x,-.01,FLOOR+4.9,x+.24,.1,FLOOR+5.04,'')})})}
  // narrow fourth bay in two storeys: a low arch, a band at the landing, a tall window with two mullions
  k.piece({},()=>{const a=P[3]+.27,c=(a+L)/2;k.wall(a,FLOOR,L,8.2,[{x:c-.8,z:FLOOR+.001,w:1.6,h:3.7,arch:true},{x:a+.3,z:LAND+.75,w:L-a-.6,h:2.35}],{y:.06,depth:.3});k.box(a,-.03,LAND-.3,L,.06,LAND+.12,'k');k.box(a,.06,8.2,L,.4,8.28,'b');for(const t of [.33,.66]){const x=a+.3+(L-a-.6)*t;k.box(x-.07,.1,LAND+.75,x+.07,.24,LAND+3.1,'tb')}})
  // stair with a solid balustrade, climbing from the left end to the landing
  const n=30,x0=3.9,x1=11.15,rise=(LAND-FLOOR)/n,run=(x1-x0)/n;k.mat('concrete','#9d9688');k.piece({},()=>{const low=i=>FLOOR+Math.max(0,i-3)*rise;for(let i=0;i<n;i++){const a=x0+i*run,b=a+run,z=low(i),t=i<n-1?low(i+1):LAND-.24;k.box(a,1.2,z,b,2.9,FLOOR+(i+1)*rise,'r');if(t>z)k.face([[b,1.2,z],[b,2.9,z],[b,2.9,t],[b,1.2,t]])}})
  k.mat('stucco',WHITE);k.piece({},()=>{const f=(x,h)=>FLOOR+(x-x0)/(x1-x0)*(LAND-FLOOR)+h,q=[[x0,f(x0,-.3)],[x1,f(x1,-.3)],[x1,f(x1,1.02)],[x0,f(x0,1.02)]];k.face(q.map(([x,z])=>[x,1.06,z]));k.face([...q].reverse().map(([x,z])=>[x,1.22,z]));k.face([[x0,1.04,q[3][1]],[x1,1.04,q[2][1]],[x1,1.24,q[2][1]],[x0,1.24,q[3][1]]]);k.face([[x0,1.22,q[0][1]],[x0,1.06,q[0][1]],[x0,1.06,q[3][1]],[x0,1.22,q[3][1]]]);k.box(x1,1.06,LAND-.24,P[3]+.2,1.22,LAND+1.02,'b')})
  // the rear towards the hill, which no picture shows: plain render, small high windows and two downpipes
  k.mat('stucco',WHITE);k.piece({},()=>k.box(0,4.6,FLOOR,.2,4.95,TOP,'ftbrk'))
  k.side(L,4.95,0,4.95,0,R=>{
   const W=[3.1,6.9,10.7,14.5].flatMap(x=>[1.7,6.1].map(z=>({x,z,w:.86,h:1.15})));k.wall(0,-.6,R,TOP,W,{depth:.14,under:.4})
   for(const o of W)k.window(o.x,o.z,o.w,o.h,{y:.07,cols:2,rows:2,colour:'#6d6252'});for(const x of [4.3,12.2])downpipe(k,x,-.2,TOP-.1,{colour:'#8f8b80'})
  })
  // roof slab with a deep white edge
  k.piece({},()=>{const R=[[-.8,-1.2],[L-.02,-1.2],[L-.02,4.95],[-.8,4.95]];k.prism(R,TOP,TOP+.34,{sides:false,bottom:true});k.sweep([[0,TOP],[0,TOP+.86],[.07,TOP+.9],[.07,TOP+1.02],[-.26,TOP+1.02],[-.26,TOP+.34]],R,0,{closed:true})})
 })
 // the blank block, a plinth and a coping its only lines
 k.side(97.4,-49.3,112.6,-50.2,0,L=>{
  k.mat('stucco',WHITE);k.piece({},()=>k.box(0,0,-.4,L,6.2,9.36,'b'));k.piece({},()=>k.sweep([[0,9.3],[.08,9.36],[.08,9.72],[-.24,9.72],[-.24,9.3]],[[0,0],[L,0],[L,6.2],[0,6.2]],0,{closed:true}));k.mat('stucco','#b9b2a3');k.piece({},()=>k.box(-.03,-.05,-.4,L+.05,.02,.95,'k'))
  k.mat('iron','#6f6a60');k.fine(()=>k.piece({},()=>{k.tube([[L-.5,-.08,9.3],[L-.5,-.08,.2]],.05,6);for(let z=1.2;z<9;z+=1.9)k.box(L-.58,-.12,z,L-.42,.02,z+.05,'')}))
  k.mat('stucco','#c9c2b3');k.piece({},()=>k.box(4.6,2,9.36,8.2,5.6,10.7,'b'));k.mat('stucco','#a39c8e');k.piece({},()=>k.roof(4.6,2,8.2,5.6,10.7,3.6,{hip:true,over:.28,mat:'concrete',colour:'#a49d90',ridge:false}))
 })
}
// ---- 2. reinforced concrete frame and floors
function frame(k){
 k.mat('concrete','#9b958a');const xs=[.5,...PILASTER,22.1],ys=[.85,5.7,10.6],lv=[-.6,3,5.7,8.9,14.1]
 k.side(...A,...B,0,()=>{
  for(let f=1;f<lv.length;f++){const z=lv[f],lo=lv[f-1],gap=f===4
   for(const x of xs)for(const y of ys){if(gap&&y===5.7)continue;k.box(x-.2,y-.2,lo,x+.2,y+.2,z-.5,'tb')}
   for(const y of ys)if(!(gap&&y===5.7))k.box(.3,y-.16,z-.52,22.3,y+.16,z-.16,'t')
   for(const x of xs)k.box(x-.15,.69,z-.62,x+.15,10.76,z-.17,'t')}
 })
 for(const [x,y] of [[79.3,-32.8],[83.3,-33.1],[92.5,-35.9],[96.7,-35.8],[101.4,-38.1],[108.7,-38.3],[109.1,-31],[104.5,-30.6]])for(let f=1;f<lv.length;f++)k.box(x-.18,y-.18,lv[f-1],x+.18,y+.18,lv[f]-.16,'tb')
 for(const z of lv.slice(1,4))k.prism(FLOOR,z-.17,z,{bottom:'concrete'});k.prism(FLOOR,13.93,14.1,{bottom:'concrete',top:'gravel'})
 // timber centring for the dome
 k.use('timber','#92764f',()=>{for(let i=0;i<8;i++){const a=i*Math.PI/8,c=Math.cos(a),s=Math.sin(a),P=DOME.shape.map(([r,z])=>[DOME.x+c*(r-.16),DOME.y+s*(r-.16),z-.12]),Q=DOME.shape.map(([r,z])=>[DOME.x-c*(r-.16),DOME.y-s*(r-.16),z-.12]).reverse();k.piece({birth:.93+i*.006},()=>k.tube([...P,...Q],.05,4))}})
}
function scaffold(k){
 k.mat('bamboo','#a88d58');k.side(...A,...B,0,()=>{
  const n=k.detail>.6?18:12,at=i=>-.7+(LONG+1.4)*i/n
  for(const y of [-.55,-1.55]){for(let i=0;i<=n;i++)for(let j=0;j<3;j++){const z=.2+j*5.3;k.tube([[at(i)+.03*(j%2),y,z-.25*(j>0)],[at(i)-.02*(j%2),y,z+5.4]],.045,4)}
   for(let j=0;j<9;j++)k.tube([[-1.1,y-.06,1.9+j*1.75],[LONG+1.1,y-.06,1.86+j*1.75]],.035,4)}
  for(let j=0;j<9;j++)for(let i=0;i<=n;i+=2)k.tube([[at(i),-.4,1.85+j*1.75],[at(i),-1.75,1.85+j*1.75]],.03,4)
  for(let i=0;i<n;i+=4)for(let j=0;j<3;j++)k.tube([[at(i),-1.66,.4+j*5.2],[at(Math.min(n,i+4)),-1.66,5.4+j*5.2]],.03,4)
  k.use('timber','#8d7852',()=>{for(let j=1;j<9;j+=2)for(let i=0;i<n;i+=3)k.box(at(i),-1.4,1.9+j*1.75,at(Math.min(n,i+3))-.05,-.7,1.94+j*1.75,'')})
 })
}
// ---- 3. walls, windows, cornices, dome
const steel=(k,x,z,w,h,o)=>k.window(x,z,w,h,{mat:'paint',colour:DARK,type:'old',sill:0,frame:.055,bar:.045,deep:.05,u0:x,v0:z-.9,tint:'#cfd8d6',...o})
function shutter(k,x0,x1,top){
 k.use('panel',PAINT.shutter[0],()=>{k.box(x0,.26,top,x1,.62,top+.62,'k');k.box(x0,.5,-.1,x0+.07,.64,top,'kt');k.box(x1-.07,.5,-.1,x1,.64,top,'kt')
  k.one(()=>{const n=k.detail<.6?12:22,p=(top+.1)/n;for(let i=0;i<n;i++){const z=-.1+i*p;k.face([[x0+.07,.6,z],[x1-.07,.6,z],[x1-.07,.565,z+p*.5],[x0+.07,.565,z+p*.5]]);k.face([[x0+.07,.565,z+p*.5],[x1-.07,.565,z+p*.5],[x1-.07,.6,z+p],[x0+.07,.6,z+p]])}})
  k.box((x0+x1)/2-.09,.53,.36,(x0+x1)/2+.09,.6,.42,'k')})
}
function streetStoreys(k){
 const o=i=>{const [a,b]=BAY[i],c=(a+b)/2,w=i?2.6:2.36,l=[{x:c-w/2,z:6.05,w,h:1.57}];if(i===1||i===2)l.push({x:c-1.3,z:3.4,w:2.6,h:1.45});if(i===3||i===4)l.push({x:a+.21,z:-.6,w:b-a-.42,h:3.64});if(i===5)l.push({x:20,z:-.6,w:1.35,h:3.1});return l}
 paint(k,'wall',()=>BAY.forEach(([a,b],i)=>k.wall(a,i?-.6:5,b,7.87,o(i),{y:.45,depth:.13,under:.45})))
 BAY.forEach(([a,b],i)=>o(i).forEach((q,j)=>{if(q.z>0)steel(k,q.x,q.z,q.w,q.h,{y:.56,cols:4,rows:1,transom:j?.24:.3,seed:.11+i*.13+j*.4})}))
 shutter(k,11.9,14.37,2.42);shutter(k,15.61,18.08,2.42)
 k.use('concrete','#8f897d',()=>{k.box(11.85,.05,-.5,18.13,.62,.2);k.box(19.9,.1,-.5,21.45,.62,.24)})
 k.use('paint','#4a4d4c',()=>{k.box(20,.56,.24,21.35,.62,2.5,'k');for(const x of [20.08,20.72])k.box(x,.53,.36,x+.55,.56,1.2,'k');k.fine(()=>k.louvre(20.06,1.9,1.23,.55,{y:.51,deep:.05}))})
 paint(k,'pier',()=>{
  PILASTER.forEach((c,i)=>{k.box(c-.41,0,i?3:5,c+.41,.45,7.87,'ktb');if(!i)return;k.box(c-.62,-.1,1.13,c+.62,.45,3,'kb');k.stained(1,()=>k.box(c-.65,-.13,2.95,c+.65,.02,3.03,'k'))})
  k.box(0,0,5,.88,.45,7.87,'kltb');k.box(21.95,0,3,LONG,.45,7.87,'krtb');k.box(21.72,-.1,1.13,LONG+.08,.45,3,'kb')
  k.stained(.8,()=>k.box(0,0,7.87,LONG,.45,8.55,'klrt'),.2)
  for(const i of [1,2,5])k.box(BAY[i][0]+.2,.38,2.96,BAY[i][1]-.2,.45,3.04,'k');for(const z of [4.08,4.64])k.box(15.5,.38,z,18.2,.45,z+.06,'k')
 })
 paint(k,'base',()=>{for(const c of PILASTER.slice(1))k.box(c-.66,-.14,-.6,c+.66,.45,1.13,'kb');k.box(21.68,-.14,-.6,LONG+.12,.45,1.13,'kb')})
 // behind the portal a stair climbs with the hill to the hall
 paint(k,'wall',()=>{k.wall(0,3.2,4.27,5,[],{y:.46});k.face([[1,.46,0],[1,4.4,0],[1,4.4,3.2],[1,.46,3.2]]);k.face([[4.36,4.4,0],[4.36,.46,0],[4.36,.46,3.2],[4.36,4.4,3.2]]);k.face([[1,.46,3.2],[1,4.4,3.2],[4.36,4.4,3.2],[4.36,.46,3.2]]);k.wall(1,0,4.36,3.2,[],{y:4.4})})
 k.use('polished','#6f675a',()=>{k.face([[1,-.2,.27],[4.36,-.2,.27],[4.36,.62,.27],[1,.62,.27]]);k.piece({},()=>{for(let i=0;i<14;i++)k.box(1,.62+i*.27,0,4.36,4.4,.27+(i+1)*.17,'klrb')})})
 // downpipes in two corners, with their brackets, and the little pipe ends under the cornice
 paint(k,'spout',()=>{for(const [x,top] of [[7.92,[[7.92,.3,8.4]]],[19.36,[[18.95,-.12,8.6],[18.95,-.1,8.4],[19.36,-.08,8.06],[19.36,-.08,7.8]]]]){k.tube([...top,[x,.34,7.5],[x,.34,.2]],.055,6);k.fine(()=>{for(let z=1;z<8;z+=1.7)k.box(x-.08,.26,z,x+.08,.46,z+.05,'')})}
  for(const x of [1.02,10.7]){k.box(x-.1,-.18,8.38,x+.1,.02,8.62,'');k.tube([[x,-.08,8.4],[x,-.08,8.1],[x+.06,.12,7.8],[x+.06,.3,7.45]],.05,6)}})
 k.fine(()=>{k.use('iron','#5b5e5d',()=>{k.box(19.6,.36,1.5,20,.45,2.1,'k');k.tube([[19.8,.4,2.1],[19.8,.4,5.4],[19.52,.4,5.6]],.02,4);k.box(8.4,.4,.42,9.25,.45,1.05,'k')})})
}
function hall(k){
 const wins=[{x:1.2,z:10.3,w:1.4,h:2.94},...TALL.map(c=>({x:c-1.3,z:10.214,w:2.6,h:3.046})),{x:20.68,z:11.2,w:.75,h:1.6}]
 paint(k,'high',()=>k.wall(.45,10.18,22.18,13.42,wins,{y:.28,depth:.13,under:.6}))
 TALL.forEach((c,i)=>{steel(k,c-1.3,10.2,2.6,3.06,{y:.38,cols:4,rows:2,transom:.77,seed:.21+i*.19,v0:8.9});k.use('paint',DARK,()=>k.box(c-.05,.345,10.25,c+.05,.42,13.2,'k'))})
 steel(k,1.2,10.3,1.4,2.94,{y:.38,cols:2,rows:3,seed:.77,v0:8.9});steel(k,20.68,11.2,.75,1.6,{y:.38,cols:2,rows:2,seed:.4,v0:8.9})
 k.fine(()=>k.use('paint',DARK,()=>{for(let i=-2;i<5;i++)for(const s of [1,-1]){const f=z=>{const x=s>0?1.2+(z-10.3)*.72-i*.0+(i*.5-1):2.6-(z-10.3)*.72-(i*.5-1);return x},p=[];for(let j=0;j<=8;j++){const z=10.36+j*.35,x=f(z);if(x>1.25&&x<2.55)p.push([x,.35,z])}if(p.length>1)k.tube([p[0],p[p.length-1]],.012,3)}}),.6)
 paint(k,'cream',()=>{
  k.box(0,0,10.18,.45,.28,13.4,'lkb');k.box(22.18,0,10.18,LONG,.28,13.4,'rkb')
  const cap=[[0,12.86],[.05,12.88],[.05,12.95],[.02,12.98],[.02,13.05],[.09,13.13],[.09,13.22],[.12,13.24],[.12,13.31]],foot=[[.09,10.19],[.09,10.36],[.05,10.4],[.05,10.48],[0,10.54]]
  for(const c of [.96,2.84,...TALL.flatMap(c=>[c-1.5,c+1.5]),19.9]){const a=c-.17,b=c+.17,path=[[a,.29],[a,.05],[b,.05],[b,.29]];k.piece({},()=>{k.box(a,.05,10.18,b,.29,13.3,'ktb');k.sweep(cap,path,0,{ends:false});k.sweep(foot,path,0,{ends:false});k.fine(()=>{for(const q of [-.07,.07])k.box(c+q-.025,.032,10.75,c+q+.025,.05,12.7,'k')},.7)})
   k.box(c-.2,-.12,9.93,c+.2,.02,10.06,'k')}
 })
 // recessed panels between the columns, each with a rainwater head and a short spout
 paint(k,'spout',()=>{for(const x of [3.52,7.565,11.275,14.985]){k.box(x-.1,-.02,13.02,x+.1,.2,13.3,'');k.tube([[x,.08,13.05],[x,.08,12.75],[x+.03,.17,12.5],[x+.03,.17,11.85]],.05,6);k.fine(()=>k.box(x-.05,.1,12.1,x+.11,.28,12.15,''))}
  // the last pipe runs from cornice to cornice in front of the ledges and takes up the water of the corner through a long branch (Street View 2016)
  k.tube([[18.95,-.2,13.62],[18.95,-.2,9.06]],.055,6);k.tube([[18.95,-.2,9.58],[22.42,-.2,9.68],[22.5,-.2,9.78],[22.5,-.2,9.9]],.05,6);k.box(22.35,-.33,9.88,22.66,-.07,10.12,'');k.tube([[22.5,-.2,10.1],[22.5,-.2,10.38],[22.76,-.12,10.52],[22.8,.3,10.56]],.05,6)
  k.fine(()=>{for(const z of [12.7,11.3,10.5])k.box(18.88,-.26,z,19.02,.28,z+.05,'');for(const x of [19.6,20.9,22.1])k.box(x,-.26,9.53,x+.05,.01,9.7,'')})})
}
function cornices(k){
 // cut closes the end at the hill corner, which is seen from above, wherever the strips of one colour alone leave it open
 const path=[BACK,A,B,EAST],sw=(role,prof,ends=true,cut)=>paint(k,role,()=>k.stained(role==='trim'?.9:.6,()=>k.piece({},()=>{k.sweep(prof,path,0,{ends});if(cut)k.side(...BACK,...A,0,()=>k.face(cut.map(([o,z])=>[0,-o,z])))}),.15))
 // only the gutter and the moulding under it are red, the bed below them has the colour of the piers
 sw('cream',[[-.2,8.5],[0,8.5],[.06,8.53],[.06,8.62],[.16,8.68]],true,[[0,8.68],[0,8.6],[.16,8.68]]);sw('trim',[[.16,8.68],[.2,8.78],[.3,8.86],[.34,8.9],[.34,9],[.3,9.06],[-.2,9.1]],true,[[0,8.867],[0,8.68],[.16,8.68]])
 sw('cream',[[.012,9.08],[.012,9.62],[-.03,9.65],[-.03,9.72],[.012,9.75],[.012,10.04],[.1,10.06],[.15,10.1],[.15,10.18],[.1,10.2],[-.45,10.2]],false,[[0,10.2],[0,10.04],[.012,10.04],[.1,10.06],[.15,10.1],[.15,10.18],[.1,10.2]])
 sw('cream',[[-.32,13.29],[.02,13.29],[.05,13.33],[.05,13.45],[.1,13.5],[.1,13.6]],false,[[0,13.6],[0,13.29],[.02,13.29],[.05,13.33],[.05,13.45],[.1,13.5],[.1,13.6]]);sw('soffit',[[.1,13.6],[.56,13.64]],false,[[0,13.64],[0,13.6],[.1,13.6],[.56,13.64]])
 sw('trim',[[.56,13.64],[.56,13.73],[.6,13.77],[.66,13.9],[.69,13.98],[.69,14.05]],false,[[0,14.05],[0,13.64],[.56,13.64],[.56,13.73],[.6,13.77],[.66,13.9],[.69,13.98],[.69,14.05]]);sw('cream',[[.69,14.05],[0,14.17]],false,[[0,14.17],[0,14.05],[.69,14.05]])
 // parapet round the whole roof, with a coping
 paint(k,'cream',()=>k.stained(.8,()=>k.sweep([[0,14.05],[0,14.42],[.03,14.44],[.03,14.5],[0,14.52],[0,14.9]],RING.temple,0,{closed:true}),.25));paint(k,'flank',()=>k.stained(.9,()=>k.sweep([[-.2,14.9],[-.2,14.1]],RING.temple,0,{closed:true}),.5))
 paint(k,'trim',()=>k.stained(.7,()=>k.sweep([[0,14.9],[.09,14.93],[.09,15.04],[.04,15.09],[-.26,15.09],[-.26,14.94],[-.2,14.9]],RING.temple,0,{closed:true})))
 k.side(...A,...B,0,()=>{for(const x of [.98,4.2,7.56,11.27,14.98,18.72,21.7]){paint(k,'cream',()=>k.stained(.8,()=>k.box(x-.17,-.05,14.1,x+.17,.02,14.92,'k'),.3));paint(k,'trim',()=>{k.box(x-.12,-.13,14.9,x+.12,.02,15.14,'k');k.box(x-.14,-.74,13.7,x+.14,-.6,14.1,'')})}})
 k.fine(()=>paint(k,'soffit',()=>k.side(...A,...B,0,L=>k.one(()=>{const n=k.detail<.6?56:112;for(let i=0;i<n;i++){const x=.1+(L-.2)*i/n;k.box(x,-.44,13.52,x+.1,-.1,13.62,'kt')}}))))
 k.fine(()=>paint(k,'soffit',()=>k.side(...BACK,...A,0,L=>k.one(()=>{for(let i=0;i<40;i++){const x=L-.1-i*.21;k.box(x-.1,-.44,13.52,x,-.1,13.62,'kt')}}))),.6)
}
function dome(k){
 const R=DOME.shape.map(q=>q[0]),Z=DOME.shape.map(q=>q[1]),n=R.length,m=k.detail<.6?3:5,around=10*m,turn=29*Math.PI/180,A=j=>turn+j/around*2*Math.PI
 // each of the ten fields swells a little between its ribs
 const at=(i,j)=>{const w=1+.016*Math.abs(Math.sin(j/m*Math.PI))*sat((19-Z[i])/1.2);return [DOME.x+Math.cos(A(j))*R[i]*w,DOME.y+Math.sin(A(j))*R[i]*w,Z[i]]}
 const slope=R.map((r,i)=>{const a=Math.max(0,i-1),b=Math.min(n-1,i+1),d=Math.hypot(R[b]-R[a],Z[b]-Z[a]);return [(Z[b]-Z[a])/d,(R[a]-R[b])/d]})
 const nor=(i,j,side)=>{const t=(j/m)%1,a=A(j)+(t<.001?side*-.15:-.15*Math.cos(t*Math.PI));return [Math.cos(a)*slope[i][0],Math.sin(a)*slope[i][0],slope[i][1]]}
 const wet=(i,j)=>sat(.95-(Z[i]-14.9)/2.6)*(j%m?.75:1) // more of it along the ribs
 // the foot of the drum stands out over the cornice and is seen from the street, so it has an underside
 k.piece({},()=>{paint(k,'cream',()=>k.stained(.9,()=>k.lathe([[3.42,14.1],[3.42,14.62],[3.34,14.72],[3.34,14.86],[3.2,14.92]],DOME.x,DOME.y,0,40),.5));paint(k,'soffit',()=>k.lathe([[0,14.1],[3.42,14.1]],DOME.x,DOME.y,0,40))})
 paint(k,'dome',()=>{
  k.piece({},()=>{for(let i=0;i<n-1;i++)for(let j=0;j<around;j++)k.face([at(i,j),at(i,j+1),at(i+1,j+1),at(i+1,j)],{normals:[nor(i,j,1),nor(i,j+1,-1),nor(i+1,j+1,-1),nor(i+1,j,1)],soil:[wet(i,j),wet(i,j+1),wet(i+1,j+1),wet(i+1,j)]})})
  // a lotus of sixteen petals, then the bud
  k.piece({},()=>{for(let i=0;i<16;i++){const p=(t,r,z)=>{const a=(i+t)/16*2*Math.PI;return [DOME.x+Math.cos(a)*r,DOME.y+Math.sin(a)*r,z]},P=[[p(0,.7,18.98),p(.5,.72,18.94),p(1,.7,18.98)],[p(0,1.14,19),p(.5,1.26,18.93),p(1,1.14,19)],[p(0,1.2,19.09),p(.5,1.38,19.08),p(1,1.2,19.09)],[p(0,.37,19.3),p(.5,.37,19.33),p(1,.37,19.3)]];for(let e=0;e<3;e++){const u=P[e],v=P[e+1];k.face([u[0],u[1],v[1],v[0]]);k.face([u[1],u[2],v[2],v[1]])}}})
  k.lathe([[.36,19.2],[.4,19.42]],DOME.x,DOME.y,0,16)})
 paint(k,'bud',()=>k.lathe([[.4,19.42],[.38,19.75],[.32,20.05],[.24,20.34],[.13,20.54],[.03,20.64]],DOME.x,DOME.y,0,16))
 paint(k,'rib',()=>k.piece({},()=>{for(let i=0;i<10;i++){const a=A(i*m),c=Math.cos(a),s=Math.sin(a);k.tube(DOME.shape.map(([r,z])=>[DOME.x+c*(r+.01),DOME.y+s*(r+.01),z]),.07,6);k.box(DOME.x+c*3.27-.12,DOME.y+s*3.27-.12,14.86,DOME.x+c*3.27+.12,DOME.y+s*3.27+.12,15.02,'')}k.tube([...Array(33)].map((_,i)=>{const a=i/16*Math.PI;return [DOME.x+Math.cos(a)*1.21,DOME.y+Math.sin(a)*1.21,19.13]}),.03,4)}))
 k.use('iron','#66594c',()=>k.lathe([[.05,20.55],[.04,21.1],[.09,21.18],[.09,21.26],[.03,21.34],[.02,22.15],[0,22.2]],DOME.x,DOME.y,0,8))
}
function flanks(k){
 const plain=(a,b,z0,list=[],o={})=>k.side(...a,...b,0,L=>{paint(k,'flank',()=>k.wall(0,z0,L,o.top||14.06,list,{y:0,depth:.18,under:.7}));list.forEach((q,i)=>{if(q.open)return;steel(k,q.x,q.z,q.w,q.h,{y:.1,cols:q.w>1.2?3:2,rows:2,seed:.13+i*.21+L*.03,sill:.06,sillOut:.06})})})
 const R=RING.temple
 plain(BACK,A,-.4,[{x:2.2,z:10.3,w:1.2,h:1.7},{x:5.4,z:10.3,w:1.2,h:1.7}],{top:13.6})
 // prayer hall porch above the covered way
 k.side(...B,...EAST,0,L=>{
  paint(k,'flank',()=>{k.wall(0,-.5,L,13.6,[{x:4.55,z:8.95,w:2.45,h:4.5},{x:8.25,z:8.95,w:2.55,h:4.35}],{y:0,depth:.32});for(const [x,s] of [[4.55,1],[7,-1],[8.25,1],[10.8,-1]])k.face(s>0?[[x,.02,12.7],[x+.55,.02,13.42],[x,.02,13.42]]:[[x,.02,12.7],[x,.02,13.42],[x-.55,.02,13.42]])
   k.wall(4.2,8.92,L,13.7,[{x:5.1,z:8.95,w:1.5,h:2.5},{x:8.8,z:8.95,w:1.5,h:2.5}],{y:2.9,depth:.15});k.face([[4.2,.32,8.92],[4.2,2.9,8.92],[4.2,2.9,13.7],[4.2,.32,13.7]]);k.face([[L,2.9,8.92],[L,.32,8.92],[L,.32,13.7],[L,2.9,13.7]]);k.face([[4.2,.32,13.6],[4.2,2.9,13.6],[L,2.9,13.6],[L,.32,13.6]])})
  k.use('varnish','#5a3d28',()=>{for(const x of [5.1,8.8]){k.box(x,3,8.95,x+.74,3.06,11.4,'k');k.box(x+.76,3,8.95,x+1.5,3.06,11.4,'k')}})
  k.use('iron','#3f4443',()=>{k.rail(4.55,7,8.95,{y:.16,h:1,pitch:.14});k.rail(8.25,9.1,8.95,{y:.16,h:1,pitch:.14})})})
 // rear wing: small high windows, a thin tiled canopy half-way up
 plain(R[4-1],R[4],-.4,[{x:.6,z:12.85,w:.85,h:1.15},{x:3,z:12.85,w:1.8,h:1.15},{x:6.3,z:12.85,w:.95,h:1.15},{x:.7,z:8.95,w:.95,h:2.1,open:1},{x:2.7,z:9.9,w:.9,h:1.1},{x:4.6,z:9.9,w:.9,h:1.1},{x:6.6,z:9.9,w:1.2,h:1.1}])
 plain(R[4],R[5],-.4,[{x:1.3,z:12.85,w:1.5,h:1.15},{x:4.9,z:12.85,w:.6,h:1.15},{x:1.4,z:9.7,w:1.1,h:1.2},{x:5,z:9.7,w:1.1,h:1.2},{x:6.9,z:6.2,w:.9,h:1.1}])
 plain(R[5],R[6],.5,[{x:1.2,z:10,w:1.1,h:1.3},{x:3.4,z:10,w:1.1,h:1.3},{x:1.2,z:12.8,w:1.1,h:1.1}]);plain(R[6],R[7],.5);plain(R[7],R[8],.5,[{x:.8,z:10.3,w:1.2,h:1.6},{x:3.6,z:10.3,w:1.2,h:1.6}]);plain(R[8],R[9],.5)
 plain(R[9],R[10],.5,[{x:.9,z:10.3,w:1.2,h:1.6},{x:3.2,z:10.3,w:1.2,h:1.6},{x:.9,z:6.3,w:1.1,h:1.2}]);plain(R[10],R[11],.5);plain(R[11],R[12],.5,[{x:1.1,z:10.3,w:1.3,h:1.8},{x:4.6,z:10.3,w:1.3,h:1.8},{x:2.8,z:6.3,w:1.1,h:1.2}])
 plain(R[12],R[13],.5,[{x:1.6,z:10.3,w:1.2,h:1.6}]);plain(R[13],R[0],.5,[{x:1,z:10.3,w:1.2,h:1.6},{x:3.2,z:6.3,w:1.1,h:1.2}])
 k.use('varnish','#4d3527',()=>k.side(...R[3],...R[4],0,()=>k.box(.7,.1,8.95,1.65,.15,11.05,'k')))
 paint(k,'cream',()=>{for(const z of [14.18,14.62])k.sweep([[0,z],[.09,z+.03],[.09,z+.12],[0,z+.15]],[R[3],R[4],R[5]])});k.use('rooftile','#8b5b45',()=>k.sweep([[0,11.92],[.86,11.84],[.9,11.9],[.9,11.98],[0,12.16]],[R[3],R[4],R[5]]))
 paint(k,'spout',()=>k.side(...R[3],...R[4],0,L=>{k.tube([[L-.12,-.08,14],[L-.12,-.08,.3]],.05,6);k.tube([[2.2,-.08,14],[2.2,-.08,9]],.04,5)}))
}
// Covered way beside the road: a blank white wall with a stepped top, a ramp behind it under corrugated sheets, and the yard before the hall porch.
function covered(k){
 const W=[100.12,-49.72],E=[113.6,-49.3],top=[[0,7.45],[2.1,7.45],[3.9,8.4],[6.1,8.4],[7.1,9],[13.486,9]]
 paint(k,'flank',()=>k.side(...W,...E,0,L=>{
  k.piece({},()=>{k.face([[0,0,-.6],[L,0,-.6],[L,0,6.4],[0,0,6.4]]);k.stained(.8,()=>k.face([[0,0,6.4],[L,0,6.4],[L,0,9],[7.1,0,9],[6.1,0,8.4],[3.9,0,8.4],[2.1,0,7.45],[0,0,7.45]]));k.face([[L,.32,-.6],[0,.32,-.6],[0,.32,7.45],[2.1,.32,7.45],[3.9,.32,8.4],[6.1,.32,8.4],[7.1,.32,9],[L,.32,9]].map(p=>p));k.face([[L,0,-.6],[L,.32,-.6],[L,.32,9],[L,0,9]]);k.face([[0,.32,-.6],[0,0,-.6],[0,0,7.45],[0,.32,7.45]])})
  k.piece({},()=>{for(let i=0;i<5;i++){const [a,z]=top[i],[b,q]=top[i+1];k.face([[a,-.06,z+.1],[b,-.06,q+.1],[b,.38,q+.1],[a,.38,z+.1]]);k.face([[a,-.06,z-.03],[b,-.06,q-.03],[b,-.06,q+.1],[a,-.06,z+.1]]);k.face([[b,.38,q-.03],[a,.38,z-.03],[a,.38,z+.1],[b,.38,q+.1]]);k.face([[a,.38,z-.03],[b,.38,q-.03],[b,-.06,q-.03],[a,-.06,z-.03]])}})
  for(const x of [7.6,10.2])k.box(x,-.05,-.5,x+.4,.02,8.9,'k')
  // ramp, its inner wall and the yard edge
  k.piece({},()=>k.face([[0,.32,6.3],[L,.32,8.2],[L,3.6,8.2],[0,3.6,6.3]]));k.wall(0,-.4,L,8.9,[],{y:3.6});k.box(L-1.5,3.3,8.2,L-.3,3.6,8.55,'b')}))
 const yard=[[100.72,-46.05],[113.6,-45.7],[113.83,-38.8],[109.4,-38.98],[100.72,-38.5]];k.use('paver','#8d8779',()=>k.prism(yard,8.6,8.9));paint(k,'flank',()=>{k.side(113.6,-49.3,113.95,-38.7,0,L=>{k.wall(0,-.6,L,9.6,[],{y:0});k.face([[L,.25,-.6],[0,.25,-.6],[0,.25,9.6],[L,.25,9.6]]);k.face([[0,.25,-.6],[0,0,-.6],[0,0,9.6],[0,.25,9.6]]);k.box(-.02,-.05,9.6,L,.3,9.72,'')});k.side(113.95,-38.7,109.42,-38.88,0,L=>{k.wall(0,-.6,L,9.6,[],{y:0});k.box(0,-.05,9.6,L,.2,9.72)})})
 k.use('iron','#4a5150',()=>k.side(100.72,-46.05,113.72,-45.7,0,L=>k.rail(.1,L-2.2,8.9,{y:.06,h:1.02,pitch:.15})))
 // posts and corrugated roof
 k.side(...W,...E,0,L=>{
  k.use('steel','#6d6a62',()=>{for(let i=0;i<7;i++){const x=.45+i*1.72,z=mix(7.45,9,sat((x-1)/6.5));k.box(x-.04,.12,z,x+.04,.2,10.5,'tb');k.box(x-.04,3.2,8.9-.6,x+.04,3.28,11,'tb');k.tube([[x,.1,10.45],[x,3.6,11.02]],.03,4)}k.tube([[.2,.16,10.45],[L-1.2,.16,10.45]],.035,4);k.tube([[.2,3.24,10.96],[L-1.2,3.24,10.96]],.035,4)
   for(const [x,y] of [[13.4,2.4],[13.7,5.6],[13.75,8.9],[11.2,5.7],[11.1,8.9]]){k.box(x-.04,y-.04,8.2,x+.04,y+.04,11.15,'tb')}})
  const sheet=(P,Q,n)=>k.piece({},()=>{for(let i=0;i<n;i++)for(const s of [1,-1]){const f=(t,h)=>[0,1].map(e=>{const a=e?Q[0]:P[0],b=e?Q[1]:P[1];return [mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)+h]}),[p0,p1]=f(i/n,.0),[q0,q1]=f((i+.5)/n,.05),[r0,r1]=f((i+1)/n,0),pts=[[p0,q0,q1,p1],[q0,r0,r1,q1]];for(const g of pts)k.face(s>0?g:[...g].reverse().map(v=>[v[0],v[1],v[2]-.004]))}})
  k.use('rust','#8b8276',()=>{const c=k.detail<.6?.5:1;for(let i=0;i<4;i++)sheet([[.02+i*2.9,-.35,10.42+(i%2)*.05],[2.95+i*2.9,-.35,10.44+(i%2)*.05]],[[.02+i*2.9,3.75,11.02+(i%2)*.05],[2.95+i*2.9,3.75,11.05+(i%2)*.05]],Math.round(14*c));sheet([[11.6,-.35,10.5],[14.1,2.2,10.95]],[[11.5,3.7,11.1],[11.6,3.9,11.12]],Math.round(16*c));sheet([[14.15,2.2,10.95],[14.35,9.8,11.4]],[[10.8,3.9,11.2],[10.7,9.9,11.6]],Math.round(34*c))})
 })
}
function roof(k){
 // cement tiles with a tarred skirting, mended with bitumen where the rain came through; the pipes lie on it as they came
 // they reach the parapet on every side, while the floors below end behind the windows
 const edge=inset(RING.temple,.2);k.use('paver','#a0988a',()=>k.prism(edge,14.1,14.135,{sides:false}));upstand(k,edge,14.135,{h:.2,closed:true,colour:'#5f5d58'})
 k.side(...A,...B,0,()=>{
  k.fine(()=>k.piece({birth:.9},()=>{for(const [x,y,w,d,c] of [[7.6,1.2,2.4,1.5,'#4f4d49'],[12.9,6.6,1.6,2.3,'#5a5751'],[19.2,5.6,2.1,1.1,'#8f897c'],[6.4,8.2,1.3,1.7,'#8a8376'],[15.8,9,2.6,1.2,'#514f4a']])k.use(c<'#7'?'asphalt':'concrete',c,()=>k.face([[x,y,14.142],[x+w,y,14.142],[x+w,y+d,14.142],[x,y+d,14.142]]))}))
  for(const [x,y] of [[7.2,.6],[16.4,.6],[22,10.4]])outlet(k,x,y,14.137,{birth:.9})
  k.use('iron','#777a74',()=>k.piece({birth:.92},()=>{k.tube([[17,3.4,14.24],[14.6,3.4,14.24],[14.6,9.8,14.24],[8.2,9.8,14.24]],.035,4);k.tube([[17,3.6,14.23],[14.8,3.6,14.23],[14.8,9.6,14.23]],.024,4)}));k.use('concrete','#99948a',()=>k.piece({birth:.92},()=>{for(let y=4.4;y<9.6;y+=1.7)k.box(14.5,y,14.135,14.92,y+.14,14.2,'b');for(let x=9;x<14.4;x+=1.8)k.box(x,9.72,14.135,x+.14,9.9,14.2,'b')}))
  paint(k,'cream',()=>{k.wall(17.1,14.08,22.4,16.7,[{x:20.9,z:15.2,w:.7,h:1}],{y:.3,depth:.12,under:.8});k.stained(.8,()=>k.box(17.1,.3,15.4,22.4,3.9,16.7,'fbt'));k.box(17.1,.3,14.08,22.4,3.9,15.4,'fbt');k.stained(1,()=>k.box(16.85,.02,16.7,22.6,4.15,16.86,''))})
  steel(k,20.9,15.2,.7,1,{y:.4,cols:2,rows:2,seed:.5});k.use('paint','#5d6663',()=>k.box(17.02,1.6,14.1,17.12,2.5,16.1,'r'))
  k.use('panel','#d8d8d2',()=>{k.lathe([[1.22,16.86],[1.25,16.9],[1.25,17.16],[1.28,17.18],[1.28,17.23],[1.25,17.25],[1.25,17.6],[1.2,17.66],[.3,17.78],[0,17.8]],18.8,2,0,20)});k.use('iron','#77766f',()=>k.tube([[20.1,2,16.95],[20.6,2,17],[20.6,4,17],[20.6,4,14.2]],.03,5))
 })
 paint(k,'flank',()=>{k.box(105.2,-33.3,14.1,106.8,-31.9,16.5)});k.use('concrete','#8c877c',()=>k.box(105.1,-33.4,16.5,106.9,-31.8,16.62,''))
 k.use('iron','#6f7371',()=>{for(const [x,y] of [[88,-39.5],[95.5,-37]])k.lathe([[.12,14.1],[.12,14.9],[.24,14.92],[.24,15.1],[0,15.2]],x,y,0,10);k.tube([[84.5,-38.2,14.25],[99.8,-39.1,14.25],[99.9,-45.4,14.25]],.04,5)})
}
// ---- 4. lettering. The two lines in Indian scripts are drawn stroke by stroke, so no extra font has to be loaded.
const LINE={
 hindi:[[[0,1],[6.05,1]],[[7,1],[12.3,1]],
  [[.25,1],[.25,0]],[[.25,1],[.3,1.35],[.75,1.42],[1.25,1.08]],[[1.05,1],[1.05,.84],[.72,.76],[.66,.6],[.88,.52],[1.12,.6],[1.18,.46],[1.02,.34],[.76,.28],[.76,.12],[1,.05],[1.2,-.12]],
  [[2.05,.46],[2.2,.36],[2.32,.48],[2.2,.6],[2.05,.5],[2.7,.46]],[[3.15,1],[3.15,.84],[2.85,.74],[2.78,.5],[3,.36],[3.2,.44],[3.12,.6]],[[3,.36],[3.25,.18],[3.42,-.02]],[[2.95,-.12],[3.3,-.12],[3.38,-.3],[3.1,-.42],[2.85,-.34]],[[3.38,-.3],[3.7,-.5]],
  [[4.3,.4],[4.3,.4]],
  [[7.4,1],[7.4,.3],[7.28,.18],[7.16,.28],[7.28,.38],[7.4,.34],[8.05,.34]],[[8.05,1],[8.05,0]],[[7.75,1.32],[7.77,1.33]],
  [[8.75,1],[8.75,0]],[[8.75,1],[8.8,1.36],[9.3,1.42],[9.8,1.08]],[[9.75,1],[9.75,.84],[9.4,.74],[9.32,.5],[9.55,.36],[9.78,.44],[9.68,.6]],[[9.55,.36],[9.85,.18],[10.05,-.02]],
  [[10.9,1],[11.2,.9],[11.24,.66],[11,.54],[10.86,.6],[11.35,.02]]],
 urdu:[[[11.2,.1],[10.9,.35],[10.6,.15],[10.85,-.05],[11.2,.1],[10.2,.05],[9.9,.3],[9.7,.05],[9,.05]],[[9.75,.68],[9.77,.69]],[[8.3,.55],[8.55,.2],[8.4,0],[7.9,.02]],[[7.2,.3],[6.95,.42],[6.85,.2],[7.15,.14],[7.2,.3],[7,-.2],[6.4,-.32]],
  [[4.6,.1],[4.4,.3],[4.15,.12],[4.4,-.02],[4.7,.05]],[[4.2,.08],[3.5,.05],[3.3,.3],[3.1,.05],[2.5,.05]],[[3.2,.68],[3.22,.69]],[[2.1,.55],[2.35,.2],[2.2,0],[1.7,.02]],[[1.2,.3],[1.15,0],[.8,-.28],[.3,-.36]]]}
function script(signs,name,w,h,colour){
 return signs.draw('temple-'+name,w,h,(g,W,H)=>{
  const L=LINE[name],xs=L.flat().map(p=>p[0]),a=Math.min(...xs)-.25,b=Math.max(...xs)+.25,s=W/(b-a),y=H*.66;g.strokeStyle=colour;g.lineCap=g.lineJoin='round';g.lineWidth=s*.155
  for(const l of L){g.beginPath();g.moveTo((l[0][0]-a)*s,y-l[0][1]*s*.92);if(l.length<3)for(const p of l.slice(1))g.lineTo((p[0]-a)*s,y-p[1]*s*.92);else{for(let i=1;i<l.length-1;i++){const p=l[i],q=l[i+1],e=i===l.length-2?q:[(p[0]+q[0])/2,(p[1]+q[1])/2];g.quadraticCurveTo((p[0]-a)*s,y-p[1]*s*.92,(e[0]-a)*s,y-e[1]*s*.92)}}g.stroke()}})
}
// ---- 5. the portal of the 1970s photograph: marble slabs, gates like a rising sun
function marblePortal(k,signs){
 k.side(...A,...B,0,()=>{
  k.use('stonepanel','#c2bbad',()=>{k.wall(-.08,-.4,4.75,4.86,[{x:1.06,z:-.4,w:3.24,h:3.45}],{y:-.12,depth:.58});k.box(4.75-.001,-.12,-.4,4.75,.45,4.86,'fklb');k.box(-.08,-.12,-.4,-.079,.45,4.86,'fkrb');k.face([[-.08,-.12,4.86],[4.75,-.12,4.86],[4.75,.45,4.86],[-.08,.45,4.86]])
   for(const [z,o] of [[4.62,.1],[4.86,.2]])k.box(-.08-o*.5,-.12-o,z,4.75+o*.5,.45,z+.12,'k')})
  k.use('flat','#8d8677',()=>k.fine(()=>{for(const z of [1.02,2.06,3.08,4.1])for(const [a,b] of [[-.08,1.06],[4.3,4.75]])if(z<3.05||1)k.face([[a,-.124,z],[z>3.05?4.75:b,-.124,z],[z>3.05?4.75:b,-.124,z+.012],[a,-.124,z+.012]]);k.face([[.5,-.124,.2],[.512,-.124,.2],[.512,-.124,4.6],[.5,-.124,4.6]])}))
  k.use('stonepanel','#a8a193',()=>{k.box(1.06,-.16,-.4,4.3,.3,.7)})
  k.use('stonepanel','#ddd6c7',()=>k.box(1.42,-.17,3.33,3.94,-.12,4.6,'k'))
  k.sign(signs.text('HINDU TEMPLE',{font:'sans',weight:900,size:64,colour:'#5a5142',padX:.05,padY:.04}),1.62,4.02,2.12,.36,{y:-.176});k.sign(script(signs,'hindi',420,96,'#5a5142'),2.08,3.72,1.2,.27,{y:-.176});k.sign(script(signs,'urdu',420,96,'#5a5142'),2.08,3.44,1.2,.27,{y:-.176})
  k.use('gold','#8f7544',()=>k.box(.02,-.15,1.98,.92,-.12,2.94,'k'));k.sign(signs.text('印度廟',{font:'serif',weight:900,size:72,colour:'#2c2418',padX:.05,padY:.03}),.1,2.42,.74,.27,{y:-.156});k.sign(signs.text('HINDU TEMPLE',{font:'roman',weight:700,size:40,colour:'#2c2418',padX:.05,padY:.03}),.12,2.74,.7,.12,{y:-.156});k.sign(signs.text('黃泥涌道 1B',{font:'serif',weight:700,size:44,colour:'#2c2418',padX:.05,padY:.03}),.14,2.1,.66,.17,{y:-.156})
  // gates: the left leaf is folded back, the right one shut
  const leaf=(x0,x1,cx,r0=.24)=>{k.box(x0,.12,.7,x0+.05,.16,3);k.box(x1-.05,.12,.7,x1,.16,3);k.box(x0,.12,.7,x1,.16,.76);k.box(x0,.12,2.94,x1,.16,3);const cz=1.83,n=k.detail<.6?16:34;k.one(()=>{for(let i=0;i<n;i++){const a=i/n*2*Math.PI,c=Math.cos(a),s=Math.sin(a),r=Math.min(c>1e-3?(x1-.04-cx)/c:c<-1e-3?(x0+.04-cx)/c:9,s>1e-3?(2.96-cz)/s:s<-1e-3?(.74-cz)/s:9);if(r>r0+.08)k.tube([[cx+c*r0,.14,cz+s*r0],[cx+c*r,.14,cz+s*r]],.013,3)}});if(cx>x0+.2)k.lathe([[0,0]],0,0)}
  // the passage behind the gates is dark (photograph of the gate)
  k.use('flat','#1b1816',()=>{k.face([[1,2.1,.6],[4.36,2.1,.6],[4.36,2.1,3.2],[1,2.1,3.2]]);k.face([[1.04,.4,.6],[1.04,2.1,.6],[1.04,2.1,3.2],[1.04,.4,3.2]]);k.face([[4.32,2.1,.6],[4.32,.4,.6],[4.32,.4,3.2],[4.32,2.1,3.2]]);k.face([[1,2.1,3.1],[4.36,2.1,3.1],[4.36,.4,3.1],[1,.4,3.1]])});k.use('stonepanel','#77705f',()=>k.face([[1,.28,.69],[4.36,.28,.69],[4.36,2.1,.69],[1,2.1,.69]]))
  k.use('steel','#a29a86',()=>{k.piece({},()=>{leaf(2.63,4.28,2.67,.4);k.box(3.6,.11,.7,3.65,.17,3)});k.piece({},()=>leaf(1.08,1.7,1.72))
   k.piece({},()=>{const P=[];for(let i=0;i<=16;i++){const a=(i/16-.5)*Math.PI;P.push([2.67+Math.cos(a)*.42,1.83+Math.sin(a)*.42])}for(let i=0;i<16;i++){const p=P[i],q=P[i+1];k.face([[2.67,.07,1.83],[p[0],.1,p[1]],[q[0],.1,q[1]]]);k.face([[p[0],.1,p[1]],[p[0],.15,p[1]],[q[0],.15,q[1]],[q[0],.1,q[1]]])}})})
  k.use('iron','#3d4040',()=>{for(const x of [2.1,3.1]){k.tube([[x,-.3,4.98],[x,-.62,5.12],[x,-.78,5.02]],.018,5);k.piece({},()=>k.frame(x,-.78,4.96,0,()=>k.lathe([[0,-.08],[.1,-.08],[.1,-.06],[.03,.1]],0,0,0,10)));k.use('lamp','#ffe2b0',()=>k.box(x-.05,-.83,4.87,x+.05,-.73,4.875,'tfklr'))}})
  k.lamp(2.6,-1,4.6,{colour:[1,.78,.5],power:.7,radius:6})
 })
}
// window air conditioners of the 1970s to 2000s, the pierced wall that screened the roof, plant on it, cables along the front, weeds in the gutters
function yearsOfUse(k){
 k.side(...A,...B,0,()=>{
  condenserRow(k,17.6,8.7,14.137,3,{birth:.57});potRow(k,[8,.62,14.137],[13.4,.62,14.137],7,{birth:.5});k.piece({birth:.58},()=>k.use('plastic','#d0cdc2',()=>{k.tube([[17.6,8.9,14.3],[16.9,8.9,14.3],[16.9,4.1,14.3],[17.1,4,14.6]],.05,4)}))
  wires(k,[.6,-.06,8.44],[7.9,-.06,8.4],{n:2,sag:.1,birth:.3});wires(k,[7.9,-.06,8.4],[18.8,-.06,8.42],{n:2,sag:.16,birth:.3});wires(k,[11.3,-.12,9.86],[21.6,-.12,9.88],{n:1,sag:.12,birth:.32})
  // ferns that live on the leaking pipes (Street View of 2016)
  const R=k.rand;for(const [x,y,z] of [[19.1,-.3,9.72],[22.3,-.34,9.86],[7.8,-.26,9.1],[10.8,-.2,8.72],[3.5,-.05,13.1]])k.piece({birth:.6},()=>k.use('cloth','#59683a',()=>{for(let i=0;i<6;i++){const a=Math.PI*(1.05+.9*R()),l=.16+R()*.26,h=.06+R()*.24,c=Math.cos(a),e=Math.sin(a),w=.035,q=[[x,y,z],[x+c*l*.55-e*w,y+e*l*.55+c*w,z+h],[x+c*l,y+e*l,z+h*.45],[x+c*l*.55+e*w,y+e*l*.55-c*w,z+h]],n=[c*.5,e*.5,.7],N=[n,n,n,n];k.face(q,{normals:N});k.face([...q].reverse(),{normals:N})}}))
  paint(k,'cream',()=>k.piece({birth:.85},()=>{const sq=[8.15,9.48,10.75,12.05].map(x=>({x,z:15.38,w:.5,h:.52}));k.wall(6.7,14.1,17.1,16.35,sq,{y:2.2,depth:.2});k.frame(0,2.4,0,180,()=>{k.wall(-17.1,14.1,-6.7,16.35,sq.map(q=>({...q,x:-q.x-q.w})),{y:0,reveal:false});});k.box(6.65,2.15,16.35,17.15,2.45,16.44,'')}))
  for(const [x,z,b] of [[1.35,6.08,.45],[4.75,6.02,.49],[8.45,6.02,.52],[12.2,6.1,.55]])k.piece({birth:b},()=>{k.use('panel','#b9b6aa',()=>k.box(x,.02,z,x+.68,.62,z+.44,''));k.use('plastic','#4d4f4d',()=>k.fine(()=>{for(let i=0;i<7;i++)k.box(x+.06,.008,z+.06+i*.05,x+.62,.02,z+.085+i*.05,'k')}));k.use('iron','#6c5f50',()=>{k.box(x+.04,.02,z-.05,x+.08,.5,z,'');k.box(x+.6,.02,z-.05,x+.64,.5,z,'');k.tube([[x+.62,.05,z-.04],[x+.62,.45,z-.38]],.012,3)})})
 })
}
// ---- 6. on the roof: from about 2000 stub posts where the pierced wall had been and a green shelter (both gone after the works of 2011), a pennant on the dome.
// The white door unit of today was put in with the peach paint at the end of 2022, after this story ends.
function roofYears(k){
 // the pennant comes first, so it can stay when the rest is taken away
  k.side(...A,...B,0,()=>flagpole(k,16.2,1.1,14.137,6.4,{flag:'#b9682e',size:1.3,birth:.02}))
 k.piece({birth:.04},()=>{k.use('iron','#8a8880',()=>k.tube([[DOME.x+.03,DOME.y,20.6],[DOME.x+.03,DOME.y,22.75]],.018,5));k.use('cloth','#b8402c',()=>{const n=5,f=(i,h)=>{const t=i/n;return [DOME.x+.04+t*.62,DOME.y+Math.sin(t*5)*.06*t,22.7-h*(1-t)*.42-t*.2]};for(let i=0;i<n;i++)for(const s of [0,1]){const q=[f(i,1),f(i+1,1),f(i+1,0),f(i,0)];k.face(s?q:[...q].reverse())}})})
 k.side(...A,...B,0,()=>{
  for(let i=0;i<8;i++)k.piece({birth:.24+i*.03},()=>paint(k,'cream',()=>k.box(8+i*1.16,2.1,14.1,8.36+i*1.16,2.46,15.85)))
  k.use('steel','#6f7673',()=>{for(const x of [9.2,11.8,14.4,16.6])for(const y of [2.9,6.9])k.piece({birth:.56},()=>k.box(x-.04,y-.04,14.1,x+.04,y+.04,17.5,'b'))})
  k.piece({birth:.76},()=>k.use('net','#4a7568',()=>{const a=8.9,b=16.9,n=8,arc=i=>{const t=i/n*Math.PI;return [4.9-Math.cos(t)*2.35,17.3+Math.sin(t)*1.25]};for(let i=0;i<n;i++){const [y0,z0]=arc(i),[y1,z1]=arc(i+1);k.face([[a,y0,z0],[b,y0,z0],[b,y1,z1],[a,y1,z1]]);k.face([[a,y1,z1-.02],[b,y1,z1-.02],[b,y0,z0-.02],[a,y0,z0-.02]])}for(const x of [a,b]){const P=[...Array(n+1)].map((_,i)=>[x,...arc(i)]);k.face(x===a?P:[...P].reverse());k.face(x===a?[...P].reverse().map(p=>[p[0]+.02,p[1],p[2]]):P.map(p=>[p[0]-.02,p[1],p[2]]))}k.box(a,2.55,16.4,b,2.58,17.3,'');k.box(a,7.22,16,b,7.25,17.3,'')}))
 })
}
// Blend a finished kit from its first colours to its second: from the top down, as painters work.
function repaint(engine,built,amount){
 const map=new Map(Object.values(PAINT).map(([a,b])=>{const t=tone(a);return [t[0]<<16|t[1]<<8|t[2],tone(b)]}))
 for(const m of built.group.children){if(m.material.name!=='solid')continue
  const a=m.geometry.attributes.aTint.array,n=new Uint8Array(a);for(let i=0;i<n.length;i+=4){const q=map.get(a[i]<<16|a[i+1]<<8|a[i+2]);if(q){n[i]=q[0];n[i+1]=q[1];n[i+2]=q[2]}}
  m.geometry.setAttribute('aNew',new T.BufferAttribute(n,4,true))
  m.material=engine.material({name:'repainted',assembled:true,uniforms:{...built.uniforms,uPaint:amount},attributes:'in vec4 aNew;out vec3 vNew;',vmain:'vNew=aNew.rgb;',varyings:'in vec3 vNew;uniform float uPaint;',
   surface:'void surface(inout Surf s){vec3 t=mix(vTint.rgb,vNew,smoothstep(0.,.06,uPaint*1.08-sat(1.-vP.y/21.)));tableSurface(s,vM,vUv,vP,t*t);}'}).main}
}
export function build(ctx){
 const {engine,Kit,signs,detail,height,plant,person}=ctx,by=(lo,hi)=>(x,y,z)=>sat((z-lo)/(hi-lo))*.96
 const kit=(name,seed,birth,style,fn,o={})=>{const k=new Kit({name,seed,detail,birth,style,painted:o.painted});fn(k);return k.build(engine,o)} // painted: when it was finished and painted again
 const before=kit('slope before the temple',3,(x)=>sat((x-78)/40)*.9,'grow',slope,{probe:false})
 const white=kit('arcaded building',4,by(-.6,15),'grow',arcade,{painted:[1930]})
 const bones=kit('temple frame',5,by(-.6,17),'grow',frame,{probe:false}),poles=kit('temple scaffold',7,by(0,17),'grow',scaffold,{probe:false})
 const shell=kit('temple',9,by(-.6,23.5),'grow',k=>{
  k.side(...A,...B,0,()=>{streetStoreys(k);hall(k)});flanks(k);covered(k);cornices(k);roof(k);dome(k)},{painted:[1953.7,1975,2011.5]})
 const old=kit('temple portal 1953',11,by(-3,12),'slide',k=>{k.piece({birth:.1,style:'grow'},()=>marblePortal(k,signs));yearsOfUse(k)},{probe:false,painted:[1953.7]})
 const late=kit('temple roof',13,()=>.5,'grow',roofYears,{probe:false,painted:[2000]})
 const coat=U(0);repaint(engine,shell,coat);repaint(engine,old,coat);repaint(engine,late,coat)
 // greenery beside the covered way and on the slope before building began
 const g=(kind,x,y,o)=>plant(kind,x,y,height(x,y),o)
 g('tree',117.4,-45.5,{s:1.05,from:2.2});g('banyan',123.5,-43.5,{s:.9,from:2.7});g('shrub',116.2,-48.3,{s:1.2,from:2.7});g('shrub',119.4,-48.4,{s:1.1,from:2.7});g('bamboo',116.8,-39,{s:1,from:2.7});g('cypress',113.2,-35.6,{s:1.7,from:3.2,to:7.7})
 for(const [x,y,s] of [[82,-45,1],[87.5,-41.5,1.2],[93,-46,.9],[98.4,-42,1.1],[104,-45.5,1],[109,-41,1.2]])g('shrub',x,y,{s,to:1.32});g('tree',90,-37,{s:.9,to:2.57});g('tree',105,-34.5,{s:1,to:2.57})
 for(const [x,y,s] of [[77.7,-47.6,1.2],[78,-44.6,1.5],[77.8,-49,.8],[101.5,-50.5,.5],[105.2,-50.7,.6],[109.6,-50.9,.5]])g('shrub',x,y,{s,from:1.42,to:2.55})
 const z=.3;for(const [kind,x,y,face,from,to] of [['visitor1950',81.2,-50.9,250,2.66,3.35],['visitor1950',82.3,-50.6,190,2.66,3.35],['amah',89.4,-51,180,2.66,3.4],['visitor2000',80.9,-50.8,80,4.2,9],['visitor2000',83.4,-51.1,185,5,9],['visitor2000',84.6,-51.2,170,5,9],['worker2000',94.6,-50.9,95,4.5,6.9]])person(kind,x,y,z,{face,from,to})
 for(const [kind,x,f,to] of [['worker1950',84,2.6,2.645],['worker1950',91.5,2.602,2.64],['coolie',96.8,2.6,2.63]])person(kind,x,-51.2,z,{face:90,from:f,to})
 const lights=[...old.lights.map(l=>({...l,from:2.66,to:9})),{at:[102.5,-48.2,10.2],colour:[.95,.9,.8],power:.4,radius:7,from:2.66}]
 const A1={spread:.1,lift:4},A2={spread:.14,lift:5},A3={spread:.18,lift:3}
 return {name:'temple',tris:[before,white,bones,poles,shell,old,late].reduce((n,b)=>n+b.tris,0),lights,
  anchors:{door:[79.8,-49.4,1.6],street:[80,-52.5,1.7],hall:[88.8,-49.6,11.6],dome:[DOME.x,DOME.y,17.5],porch:[101.5,-43,10.4]},
  update(s){
   const p=s.p,t=span(p,WHEN.temple.in)
   before.set(1-span(p,[1.305,1.33]),A1);white.set(span(p,[1.335,1.385])*(1-span(p,[2.54,2.585])),A2)
   // bamboo stands against the front twice: for the building, and for the works of 2011 with the new coat
   bones.set(span(t,[0,.5]),A1);poles.set(p<5?Math.min(span(t,[.05,.46]),1-span(t,[.84,1])):Math.min(span(p,[7.15,7.2]),1-span(p,[7.29,7.33])),A1);shell.set(span(t,[.3,.97]),A2)
   // the portal in 1953, air conditioners in the 1970s, the pierced roof wall a little later (gone by 2000)
   old.set(p<3.2?span(t,[.7,1])*.35:p<3.36?mix(.35,.68,span(p,[3.24,3.34])):p<4.5?mix(.68,1,span(p,[3.37,3.42])):mix(1,.68,span(p,[4.9,5.05])),A3)
   late.set(span(p,[5,5.2])*mix(1,.14,span(p,[7.17,7.21])),A3);coat.value=span(p,[7.21,7.29])
  }}
}
