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
export function street(x,y){let s=0,w=0;for(let i=0;i<ROADS.length;i++){const r=ROADS[i],d=(r[0]-x)**2+(r[1]-y)**2,k=1/(d*d+4);s+=r[2]*k;w+=k}return s/w}
// ---- 1922 garden house: its front looks 355 degrees by compass, not square to the road. Place and direction come from the view
// over the whole hospital of about 1960; the skyline behind the house in 1922 and the view over the racecourse of 1932-33 agree.
export const OLD={x:-24.9,y:-27.8,z:8.9,deg:46.6,w:17.4,d:14} // front-left corner seen from the garden; use kit.frame(x,y,z,deg)
const A=OLD.deg*PI/180
// Plan position of a point u metres along the front and v metres out into the garden.
export const garden=(u,v)=>[OLD.x+u*Math.cos(A)+v*Math.sin(A),OLD.y+u*Math.sin(A)-v*Math.cos(A)]
// Until about 1951 the garden reached up to 6 m farther into the road than today, between x -33 and 31.5. The line of its wall
// was read from the view of 1932-33; left of x -15 trees hide it and it is an estimate.
export const OLDFRONT=[[-33,-35.2],[-28,-39.3],[-22,-43.6],[-15,-48],[-8,-50.8],[0,-52.3],[7,-53.1],[14,-53.6],[21.5,-54.2],[31.5,-54.2],[31.5,-47.79]]
export const STRIP=[...OLDFRONT,[11.5,-47.4],[-3.7,-45.6],[-10.7,-44],[-25,-39]] // given up to the road when the wall was moved
export const OLDLOT=[LOT[0],...OLDFRONT,...LOT.slice(5)]
export const GATE=[27.5,-54.2] // middle of the street gate in that wall, 1922 to about 1951
// ---- The way in of 1922: from the street gate through a lower garden with palms, up a stair along the outside of the terrace wall to
// a landing between two piers with lanterns. Read from two postcards of the pleasure garden of about 1910, one looking down from the
// terrace, one up from below; that the stair still stood in 1922 is an assumption. The landslide of 1925 went over it.
export const STAIR22={top:[9.4,-30.5],along:[.395,.9187],out:[.9187,-.395],landing:2.3,width:2.1,z:9.06,n:24,rise:.193,run:.26} // landing and stair lie outside the wall line, on the side of `out`
export const LOWER22=[[13.5,-31.5],[16.5,-37],[24,-38],[32,-34.5],[34,-27],[30,-20],[23,-17.5],[17.3,-17.5],[13.6,-20.7],[12.8,-22.6],[12.3,-28.8]] // level sandy court with benches and tea tables
export const lower22=(x,y)=>4.4+.04*(y+25)
export const WALK22=[[27.5,-54.2,1.25],[27.4,-46,1.55],[26.9,-44.3,2.35],[25.8,-40.6,2.45],[24.8,-37.7,3.9],[22,-30,4.2],[17.5,-22.5,4.5]] // x, y, level; the two steep pieces are steps
// When the right side was filled up after the slide, the same gate got a straight stair through the filling, open to the sky behind
// the gatehouse. Portal and gatehouse are in the view of 1932-33, the stair itself is inferred.
export const WELL32={x0:25.7,x1:29.3,y0:-54,y1:-43.3,z0:1.2,z1:7.1,n:37,cover:-50.5} // roofed from y0 to cover
// ---- Houses beside the main house: front-left corner, direction, width, depth, floor. The second house of 1922 is in the photograph of the
// governor's visit in 1932, the narrow annexe and the white block of after the war in the view of about 1960.
export const VILLA={x:-6.7,y:-2.9,deg:46.6,w:7.2,d:16,z:9}
export const WHITE={x:.7,y:3.7,deg:53,w:7.4,d:12.8,z:9}
// ---- The landslide of 15 June 1925: x, y, half width, depth of mud. A wall at Stubbs Road gave way; the mud passed the house on its
// right, broke the street wall, crossed the road and ran out on the racecourse.
export const SLIDE=[[-9,132,6,.5],[-6.5,100,6,.5],[-4.5,67,5.4,.45],[-3.4,30.3,4.6,.4],[-.3,25,4.4,.45],[3.2,19,4.4,.55],[6.6,12.6,4.6,.7],[9,6.6,4.9,1],[10,1.6,5.1,1.1],[9.9,-3.6,5.3,1.05],[9.4,-9,5.4,.95],[9.2,-16,5.4,.85],[9.6,-23,5.4,.8],[10.6,-29,5.5,.85],[13,-36,5.6,.9],[15.6,-43,5.7,.95],[17,-49,5.8,.95],[17.8,-56,6.6,.75],[18.8,-65,8,.5],[19.8,-76,10,.35],[20,-87,12.5,.26],[19.5,-97,13.5,.18]]
// ---- South Wing 1956 and North Wing 1967 (survey 336916), solved together with the Central Block (survey 336922) from the 1956
// and 1957 photographs and nine Street View frames that show the same corners.
export const SOUTH={x0:24.55,x1:46.6,y:-39.05,wall:-35.6,floors:[7.1,10.2,13.56,16.92,20.31,23.74,27.15,30.57,34.1],tower:{x0:46.5,x1:54.3,y:-40.3,top:37.2},north:{x0:54.3,x1:75.8}}
// ---- Li Shu Pui Block: Phase One's 18 storeys, then twenty of steel from the old roof
const base=[16.1,19.7,23.2,26.5,29.9,33.2,36.5,41.5,45,48.6,52,55.5,58.9,62.4,66.2,70,73.4]
export const TOWER={soffit:16.1,floors:[...base,...Array.from({length:20},(_,i)=>+(73.4+3.51*(i+1)).toFixed(2))],louvres:[64.5,67.9],slot:[70,72.7],phase1Roof:70.2,roof:143.6,crown:151,
 // main face, fold and right-hand bay as seen from the racecourse
 face:[[-36.7,-33.1],[-16.6,-16.4]],phase1Face:[[-36.7,-33.1],[3.4,2]]}
// ---- When things stand, on the page's phase axis (0-8; see yearAt in history.js)
export const WHEN={
 house:{in:[-2,-1],out:[3.49,3.595]},lodge:{in:[-2,-1],out:[3.36,3.5]},wards:{in:[1.03,1.26],out:[3.4,3.52]},white:{in:[2.31,2.43],out:[3.42,3.56]},garden:{in:[-2,-1],out:[3.54,3.68]},
 oldFront:{in:[-2,-1],out:[2.52,2.62]}, // the old street wall: moved back with the ground works after the land purchase of 1952, an estimate
 central:{in:[1.4,1.97]},centralGlazed:{in:[3.3,3.6]},rightWing:{in:[2.5,2.62]},
 south:{in:[2.7,2.98]},north:{in:[3.08,3.17]},southGlazed:{in:[3.2,3.5]},front1950:{in:[2.68,2.97],out:[3.64,3.76]},
 phase1:{in:[3.64,3.94]},phase1Skin:{in:[3.74,3.94],out:[6.45,6.9]},frontage:{in:[3.7,3.97]},
 lungTsim:{in:[1.02,1.36],out:[4.6,4.72]},phase2:{in:[4.72,5]},
 steel:{in:[5.83,6.25]},curtain:{in:[6.26,6.92]},crown:{in:[6.78,6.95]},temple:{in:[2.6,2.65]}
}
export const span=(p,[a,b])=>b<=a?(p>=a?1:0):sat((p-a)/(b-a))
// How much of something stands at phase p: rises through its first window, comes down through the second.
export const stands=(p,w)=>{const k=typeof w==='string'?WHEN[w]:w;return span(p,k.in)*(k.out?1-span(p,k.out):1)}
// The ground has five plans: 1922, about 1930, 1932, 1956 and today. It changes from one to the next within these windows.
export const TURN=[[1.03,1.2],[1.36,1.43],[2.54,2.63],[3.6,3.655]]
export const stageAt=p=>{let s=0;while(s<4&&p>=(TURN[s][0]+TURN[s][1])/2)s++;return s}
// The buildings one cannot walk through: when they stand, by the names above or with years of their own, and their outlines. What was built
// in stages closes with its ground floor; the tower of the first phase never came down again, the later one was put on top of it.
// The last number is how high they stand, as nearly as somebody flying past has to know.
const outline=({x,y,deg},u0,v0,u1,v1)=>{const a=deg*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return [[u0,v0],[u1,v0],[u1,v1],[u0,v1]].map(([u,v])=>[x+u*c-v*s,y+u*s+v*c])}
const WALLS=[['central',RING.central,34.4],['south',RING.south,38.5],['temple',RING.temple,14],['lodge',outline(VILLA,0,0,VILLA.w,VILLA.d),20],['white',outline(WHITE,0,0,WHITE.w,WHITE.d),22],['wards',outline(OLD,-3.7,14.9,4.3,18.1),14],
 [{in:[3.68,3.75]},RING.tower,TOWER.phase1Roof],['steel',RING.tower,TOWER.roof],[{in:[3.76,3.84]},RING.podium,14.2],[{in:[4.72,4.8]},RING.phase2,51.9],[{in:[3.76,3.84]},RING.bastion,12.6],[{in:[4.84,4.9]},RING.hut,24.8],[{in:[3.86,3.9]},RING.stairhouse,12.6]]
// After 2022 the part with the ideas for later years says how high it stands where it has changed something, and nothing elsewhere.
let beyond=null;export const setBeyond=f=>{beyond=f}
// Top of the building of the hospital that covers a point, -99 where none does
export function mass(x,y,p){
 const later=p>8?beyond?.(x,y,p):undefined;if(later!==undefined)return later
 const [u,v]=house(x,y);let z=stands(p,'house')>.02&&u>0&&u<OLD.w&&v<0&&v>-OLD.d?21:-99
 for(const [w,r,top] of WALLS)if(top>z&&stands(p,w)>.02&&inside(r,x,y))z=top
 return z
}
export const walled=(x,y,p)=>mass(x,y,p)>-99
// The lot as it was at phase p.
export const lotAt=p=>stageAt(p)<3?OLDLOT:LOT
// Most places asked about lie well away from most outlines, so each keeps the box round it. An outline is never changed once it is in use.
const BOX=new WeakMap()
function off(r,x,y,d=0){let q=BOX.get(r);if(!q){q=[1e9,1e9,-1e9,-1e9];for(const [u,v] of r){if(u<q[0])q[0]=u;if(v<q[1])q[1]=v;if(u>q[2])q[2]=u;if(v>q[3])q[3]=v}BOX.set(r,q)}return x<q[0]-d||y<q[1]-d||x>q[2]+d||y>q[3]+d}
export function inside(r,x,y){if(off(r,x,y))return false;let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
// Squares tell which side is near; only for those is the root taken, for hypot is slow.
export function edge(r,x,y){let m=1e9,near=1e18;for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],dx=b[0]-a[0],dy=b[1]-a[1],t=sat(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1)),u=x-a[0]-dx*t,v=y-a[1]-dy*t,q=u*u+v*v;if(q<near*1.000001){m=min(m,hypot(u,v));near=min(near,q)}}return m}
// ---- Ground inside the lot. The natural hillside is handed over by the terrain; terraces are cut into it stage by stage.
let hill=(x,y)=>mix(.8,30,sat((y+48)/95));export const setHill=f=>{hill=f}
export const hillside=(x,y)=>hill(x,y)
// The garden terrace of 1922 with its high right-hand edge, the same terrace after the slide, filled up to the right (the photograph
// of about 1930 shows lawns there), the yard round the Central Block, the forecourt of 1956 and the plateau of Phase One.
export const TERR22=[[-43.8,-29.55],[-32.8,-34.75],[-27.7,-38.9],[-21.7,-43.2],[-14.8,-47.5],[-7.9,-50.3],[0,-51.8],[7,-52.6],[14,-53.1],[21.2,-53.65],[11.5,-31.5],[9.4,-30.5],[10.4,-28.4],[18.8,-8.9],[22,-2.5],[12,1.5],[-.3,3.9],[-12.3,15],[-20.8,9.4],[-27,5.2],[-36.5,3.2],[-42.3,-7.4],[-50,-17.6]]
export const TERR31=[...TERR22.slice(0,10),[31,-53.65],[31,-47.3],[41,-47.5],[41.3,-27],[37,-17.5],[30,-12.6],[21,-9.6],[16,-5.5],...TERR22.slice(15)]
export const YARD=[[12.5,-39.3],[31.5,-39.3],[41.5,-36],[42.5,-20],[42.51,1.2],[4.2,1.21],[-1,-4],[1.2,-12],[4.3,-20],[8.5,-28]]
export const DECK=[[12,-46.95],[77.9,-48.2],[77.91,-12],[62.6,-9.6],[45,-9],[42.5,1.2],[4.2,1.21],[-1,-4],[1.2,-12],[4.3,-20],[8.5,-28],[12,-38.6]]
export const MODERN=[[-59.6,-22.6],[-25,-39],[-10.7,-44],[-3.7,-45.6],[11.5,-47.4],[78.3,-48.6],[78.6,-12],[45,-9],[42.5,1.7],[26.7,2.1],[28.7,5.8],[30.7,9.6],[31.2,13.5],[27,16],[14,23],[-25,9],[-42.7,-8.1]]
// The slope behind the tower was laid bare and made safe while the tower grew: panels of thin grass between concrete channels, and beside and below
// them old concrete, a path and a strip of beds (corners measured in four aerial views of 2014-17)
export const PANELS=[[1.9,31.5],[14.4,28.3],[21,25.6],[28.9,23.7],[33,25.9],[33.6,31.2],[37.4,34.8],[38.3,39.8],[37,43],[41.4,56.7],[46.2,66.5],[49.1,72.9],[20.2,78.4],[15.6,63.4],[11.6,50],[-1,53.2],[1.7,41]]
export const CLEARED=[[-22.5,33.5],[-14,29.5],[-12,24.5],[9,23.5],[14.9,20.7],[33.5,14.9],[35,18.6],[33.3,25.3],[28.9,23.7],[14.4,28.3],[1.9,31.5],[1.7,41],[0,49],[-4,49.5],[-20,44]]
// The path that crosses the slope behind the wards today, from a small hut to the head of a stair [x, y, z] (measured in two aerial views of 2014-17).
export const TRACK=[[32.4,7.3,21],[35.3,7.4,21.2],[38.2,8.3,22.5],[41.9,9.6,24.3],[45.3,10.6,26.4],[49,10.5,26.9],[52.2,9.6,27],[55.1,8.4,26.8],[57.6,7.7,26.6],[60.8,7.2,26.6],[64,7.1,26.6]]
// and the two flights of the stair that zigzags up to it from a small terrace
export const FLIGHTS=[[[54.6,-2.4,16.1],[67.4,-2.4,21]],[[66.3,.3,21],[50.2,6.6,26.4]]]
const line=(k,v)=>{let i=0;while(i<k.length-2&&v>k[i+1][0])i++;return mix(k[i][1],k[i+1][1],sat((v-k[i][0])/(k[i+1][0]-k[i][0])))}
// Level of the lawn v metres out from the front: in 1922 it fell to the street wall (read from the photograph of 1922), later it
// was filled up to the level of the yard.
const LAWN22=[[0,8.95],[14.9,7.7],[19,7.55],[34,6.7],[41.3,6.2]],LAWN31=[[0,8.95],[14.9,7.7],[19,7.5],[28,7.1]]
export const lawn=(v,p=0)=>line(stageAt(p)?LAWN31:LAWN22,v)
// u along the front of the house and v out from it, for a place on the site
export const house=(x,y)=>{const a=x-OLD.x,b=y-OLD.y,c=Math.cos(A),s=Math.sin(A);return [a*c+b*s,a*s-b*c]}
// The tables of the pleasure garden stood on a level about as high as the house, right of the falling lawn.
export function terrace(x,y,p){const [u,v]=house(x,y),z=lawn(v,p);return stageAt(p)?z:mix(z,max(z,9.1),smooth(16,23,u)*(1-smooth(27,36,v)))}
const cut=(r,x,y,soft=1)=>off(r,x,y,soft)?0:inside(r,x,y)?1:1-smooth(0,soft,edge(r,x,y))
// Level of a line of points [x, y, z] at the place nearest to x, y, and how far away that is.
export const follow=(L,x,y)=>{let m=1e9,z=0;for(let i=1;i<L.length;i++){const a=L[i-1],b=L[i],ex=b[0]-a[0],ey=b[1]-a[1],t=sat(((x-a[0])*ex+(y-a[1])*ey)/(ex*ex+ey*ey||1)),d=hypot(x-a[0]-ex*t,y-a[1]-ey*t);if(d<m){m=d;z=mix(a[2],b[2],t)}}return [z,m]}
export function ground(x,y,p){
 let z=hill(x,y);const s=stageAt(p)
 if(s===0){z=mix(z,lower22(x,y),cut(LOWER22,x,y,3));const [w,d]=follow(WALK22,x,y);z=mix(w,z,smooth(1.1,2.2,d))}
 if(s<4)z=mix(z,terrace(x,y,p),cut(s?TERR31:TERR22,x,y,s?2.5:.4)*(inside(lotAt(p),x,y)?1:0))
 if(s>1)z=mix(z,7.1,cut(YARD,x,y))
 if(s>2)z=mix(z,7.1,cut(DECK,x,y))
 if(s>3)z=mix(z,7.1,cut(MODERN,x,y)*smooth(-58,-14,x+Math.max(0,y+20)*.4))
 return z
}
