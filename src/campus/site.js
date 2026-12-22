// Measured facts that every building on the lot shares. Site metres: x along the street toward the temple, y uphill,
// z above 8.1 m Principal Datum. Footprints and roof levels come from the Lands Department survey; floor lines and
// vanished buildings were solved from dated photographs by matching the camera to surveyed corners.
import blocks from '../blocks.json'
import {sat,mix,smooth,min,max,hypot,PI} from '../engine/util.js'
const B=blocks.blocks
export const ring=id=>B[id][4]
export const RING={tower:ring(301504),phase2:ring(301506),central:ring(336922),south:ring(336916),podium:ring(301501),bastion:ring(243532),hut:ring(338584),
 kiosk:ring(119619),canopy:ring(69168),ramp:ring(69291),stairhouse:ring(226112),bridge:ring(229145),temple:ring(301502)}
export const LOT=[[-59.6,-22.6],[-25,-39],[-10.7,-44],[-3.7,-45.6],[11.5,-47.4],[78.3,-48.7],[79.1,14.6],[28.9,14.9],[2.2,29.2],[-11.2,33],[-24,27.8],[-39.1,45.4],[-67.6,20.8],[-42.7,-8.1]]
// Road levels from panorama positions (accurate to a few centimetres).
export const ROADS=[[8,-74,.7],[-8,-49,2.3],[3,-52,1.8],[14,-53,1.4],[24,-53.5,1.1],[45,-55,.6],[65,-56,.35],[96,-56,.1],[130,-56,0],[-33,-45.5,3.3],[-52,-44,4.1],[-48,-35,4],[-72,-42,4.8],[-102,-39,5.8],[-122,-35,6.7],
 [-140,-12,8.3],[-146,-4,8.8],[-161,-25,8.6],[-82,-41,5.1],[-77,-63,3],[-113,-86,4],[-59,-72,0],[-51,-138,.3],[24,-65,.6],[-39,-108,.2],[-59,-186,.5]]
export function street(x,y){let s=0,w=0;for(const [a,b,z] of ROADS){const d=(a-x)**2+(b-y)**2,k=1/(d*d+4);s+=z*k;w+=k}return s/w}
// ---- 1922 garden house: its front looks 354 degrees by compass, not square to the road.
export const OLD={x:-7,y:-25,z:8.9,deg:47.5,w:17.4,d:14} // front-left corner seen from the garden; use kit.frame(x,y,z,deg)
const A=OLD.deg*PI/180
// Plan position of a point u metres along the front and v metres out into the garden.
export const garden=(u,v)=>[OLD.x+u*Math.cos(A)+v*Math.sin(A),OLD.y+u*Math.sin(A)-v*Math.cos(A)]
export const FOUNTAIN=garden(8.7,14.9),GATE=garden(8.7,41.3)
// ---- Central Block 1932 (survey 336922), South Wing 1956 and North Wing 1967 (survey 336916). Solved together from the 1956
// and 1957 photographs and nine Street View frames that show the same corners. The survey line at y -35.5 is the wall; balconies stand 3.4 m before it.
export const CENTRAL={base:7.1,top:30.3,gable:[15.5,25,-35.7]}
export const SOUTH={x0:24.55,x1:46.6,y:-39.05,wall:-35.6,floors:[7.1,10.2,13.56,16.92,20.31,23.74,27.15,30.57,34.1],tower:{x0:47.9,x1:55.7,y:-39.3,top:37.2},north:{x0:55.7,x1:75.8}}
// ---- Li Shu Pui Block: Phase One's 18 storeys, then twenty of steel from the old roof
const base=[16.1,19.7,23.2,26.5,29.9,33.2,36.5,41.5,45,48.6,52,55.5,58.9,62.4,66.2,70,73.4]
export const TOWER={soffit:16.1,floors:[...base,...Array.from({length:20},(_,i)=>+(73.4+3.51*(i+1)).toFixed(2))],louvres:[64.5,67.9],slot:[70,72.7],phase1Roof:70.2,roof:143.6,crown:151,
 // main face, fold and right-hand bay as seen from the racecourse
 face:[[-36.7,-33.1],[-16.6,-16.4]],phase1Face:[[-36.7,-33.1],[3.4,2]]}
// ---- When things stand, on the page's phase axis (0-8; see yearAt in history.js)
export const WHEN={
 house:{in:[-2,-1],out:[3.5,3.64]},lodge:{in:[-2,-1],out:[3.36,3.5]},wards:{in:[1.03,1.26],out:[3.4,3.52]},garden:{in:[-2,-1],out:[3.54,3.68]},
 central:{in:[1.42,1.97]},centralGlazed:{in:[3.3,3.6]},rightWing:{in:[2.5,2.62]},
 south:{in:[2.7,2.98]},north:{in:[3.08,3.17]},southGlazed:{in:[3.2,3.5]},front1950:{in:[2.68,2.97],out:[3.64,3.76]},
 phase1:{in:[3.64,3.94]},phase1Skin:{in:[3.74,3.94],out:[5.46,6.1]},frontage:{in:[3.7,3.97]},
 lungTsim:{in:[.9,1.3],out:[4.6,4.72]},phase2:{in:[4.72,5]},
 steel:{in:[5.5,6.25]},curtain:{in:[5.8,6.88]},crown:{in:[6.3,6.95]},temple:{in:[2.6,2.65]}
}
export const span=(p,[a,b])=>b<=a?(p>=a?1:0):sat((p-a)/(b-a))
// How much of something stands at phase p: rises through its first window, comes down through the second.
export const stands=(p,w)=>{const k=typeof w==='string'?WHEN[w]:w;return span(p,k.in)*(k.out?1-span(p,k.out):1)}
export function inside(r,x,y){let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
export function edge(r,x,y){let m=1e9;for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],dx=b[0]-a[0],dy=b[1]-a[1],t=sat(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1));m=min(m,hypot(x-a[0]-dx*t,y-a[1]-dy*t))}return m}
// ---- Ground inside the lot. The natural hillside is handed over by the terrain; terraces are cut into it stage by stage.
let hill=(x,y)=>mix(.8,30,sat((y+48)/95));export const setHill=f=>{hill=f}
export const hillside=(x,y)=>hill(x,y)
const GARDEN=[[-44,-29.6],[-25,-39],[-10.7,-44],[-3.7,-45.6],[11.5,-47.3],[36,-47.6],[34,-36],[24,-16],[12,-2],[-3,8],[-16,6],[-32,-6],[-42.7,-8.1],[-50,-18]]
const YARD=[[13,-46],[27.5,-46.5],[42.5,-20],[42.5,3],[27,16],[14,23],[1,4],[1,-7],[6,-12],[13,-26]]
const DECK=[[12,-47.3],[78.3,-48.6],[78.6,-12],[62.6,-9.6],[45,-9],[42,-14],[12,-34]]
const MODERN=[[-59.6,-22.6],[-25,-39],[-10.7,-44],[-3.7,-45.6],[11.5,-47.4],[78.3,-48.6],[78.6,-12],[45,-9],[42.5,3],[27,16],[14,23],[-25,9],[-42.7,-8.1]]
// The 1922 garden fell gently from the house to the gate: level v metres out from the front, read from the 1922 photograph.
export function lawn(v){const k=[[0,8.95],[14.9,7.7],[19,7.55],[34,6.7],[41.3,6.2]];if(v<=0)return 8.95;let i=0;while(i<3&&v>k[i+1][0])i++;return mix(k[i][1],k[i+1][1],sat((v-k[i][0])/(k[i+1][0]-k[i][0])))}
const cut=(r,x,y,soft=1)=>inside(r,x,y)?1:1-smooth(0,soft,edge(r,x,y))
export function ground(x,y,p){
 let z=hill(x,y)
 if(p<3.7){const v=(x-OLD.x)*Math.sin(A)-(y-OLD.y)*Math.cos(A);z=mix(z,lawn(v),cut(GARDEN,x,y,2.5))}
 if(p>1.4)z=mix(z,7.1,cut(YARD,x,y))
 if(p>2.66)z=mix(z,7.1,cut(DECK,x,y))
 if(p>3.66)z=mix(z,7.1,cut(MODERN,x,y)*smooth(-58,-14,x+Math.max(0,y+20)*.4)*(p>3.66?1:0))
 return z
}
