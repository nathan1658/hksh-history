// The ground of the hospital lot in every period, the pleasure garden of 1922 with its granite walls, and the street
// front of the 1950s. Plan positions were read from the photographs of 1922, 1931, 1956 and 1957 through their solved
// cameras; the road stands about 6 m below the garden, so nearly every edge here is a retaining wall.
import {T,U,sat,mix,smooth,min,max,abs,sin,cos,PI,hypot,rng} from '../engine/util.js'
import {MAT} from '../engine/surface.js'
import {tone} from '../engine/kit.js'
import {LOT,OLD,RING,garden,lawn,hillside,inside,edge,ground} from './site.js'
import {bed as frontBed,HOLLOW} from './frontage.js'
import {bed as hallBed} from './podium.js'
const {round,floor,ceil,atan2}=Math,DEG=180/PI

// ---------------------------------------------------------------- plan helpers
const CA=cos(OLD.deg*PI/180),SA=sin(OLD.deg*PI/180)
// Garden coordinates: u along the house front, v out from it.
const uOf=(x,y)=>(x-OLD.x)*CA+(y-OLD.y)*SA,vOf=(x,y)=>(x-OLD.x)*SA-(y-OLD.y)*CA
const G=l=>l.map(([u,v])=>garden(u,v))
const unit=(a,b)=>{const x=b[0]-a[0],y=b[1]-a[1],l=hypot(x,y)||1;return [x/l,y/l]}
// The same line moved d metres to its left, corners mitred.
const off=(P,d)=>P.map((p,i)=>{const n=P.length,a=unit(P[max(0,i-1)],P[max(1,i)]),b=unit(P[min(n-2,i)],P[min(n-1,i+1)]),k=d/max(.3,1+a[0]*b[0]+a[1]*b[1]);return [p[0]-(a[1]+b[1])*k,p[1]+(a[0]+b[0])*k]})
const circle=(x,y,r,n=24,r2=r,turn=0)=>Array.from({length:n},(_,i)=>{const a=i/n*2*PI,c=cos(a)*r,s=sin(a)*r2;return [x+c*cos(turn)-s*sin(turn),y+c*sin(turn)+s*cos(turn)]})
const lengths=P=>{const S=[0];for(let i=1;i<P.length;i++)S.push(S[i-1]+hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));return S}
// Point and direction at distance s along a line.
const along=(P,S,s)=>{let i=1;while(i<P.length-1&&s>S[i])i++;const a=P[i-1],b=P[i],t=(s-S[i-1])/(S[i]-S[i-1]||1),[dx,dy]=unit(a,b);return [mix(a[0],b[0],t),mix(a[1],b[1],t),dx,dy]}
// Distance from a line (positive to its left) and how far along it.
const near=(P,S,x,y)=>{let m=1e9,d=0,s=0;for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],ex=b[0]-a[0],ey=b[1]-a[1],q=ex*ex+ey*ey||1,t=sat(((x-a[0])*ex+(y-a[1])*ey)/q),px=x-a[0]-ex*t,py=y-a[1]-ey*t,h=hypot(px,py);if(h<m){m=h;d=ex*py-ey*px<0?-h:h;s=S[i-1]+(S[i]-S[i-1])*t}}return [d,s]}
const steps=(K,x)=>{if(x<=K[0][0])return K[0][1];for(let i=1;i<K.length;i++)if(x<=K[i][0])return mix(K[i-1][1],K[i][1],(x-K[i-1][0])/(K[i][0]-K[i-1][0]||1));return K.at(-1)[1]}
const h2=(x,y)=>{const s=sin(x*127.1+y*311.7)*43758.5453;return s-floor(s)}
const vn=(x,y)=>{const i=floor(x),j=floor(y),a=x-i,b=y-j,u=a*a*(3-2*a),v=b*b*(3-2*b);return mix(mix(h2(i,j),h2(i+1,j),u),mix(h2(i,j+1),h2(i+1,j+1),u),v)}

// ---------------------------------------------------------------- the lot's own lines and levels
const FLOOR=7.1                       // yard of 1932 and forecourt of 1956
const STREET=LOT.slice(0,6)           // the wall line along Village Road and Wong Nai Chung Road
const streetY=x=>steps(STREET,x)
const KERB=off(STREET,.5)             // terraces stop here; the wall in front hides the drop
const kerbAt=x=>[x,steps(KERB,x)]
const AXIS=9.2                        // u of the fountain, the path and the steps
const FOUNT=garden(AXIS,14.9),BASIN=[18.7,-33.6]
// The steps from the street: u from-to, v of the top edge, number, rise and going.
const STEPS={u0:8.75,u1:11.25,w0:8.2,w1:11.8,v:34.6,n:31,run:.245,foot:1.08}
STEPS.top=lawn(STEPS.v);STEPS.rise=(STEPS.top-STEPS.foot)/STEPS.n;STEPS.end=STEPS.v+(STEPS.n-1)*STEPS.run
// Where the lot line crosses a given u, as v.
const lotV=u=>33.33+1.1349*u
// Carriage drive: in from the Village Road corner, round a bend, then up a cutting behind the street wall.
const DN=[.4283,.9036],DD=[.9036,-.4283]
const DRIVE=(()=>{const g=[-55.3,-24.64],r=4.5,c=[g[0]+DN[0]*1.5+DD[0]*r,g[1]+DN[1]*1.5+DD[1]*r],P=[g];for(let i=0;i<=7;i++){const a=PI/14*i;P.push([c[0]-DD[0]*r*cos(a)+DN[0]*r*sin(a),c[1]-DD[1]*r*cos(a)+DN[1]*r*sin(a)])}P.push([-22.72,-33.44],[-16.58,-35.59]);return P})()
const DS=lengths(DRIVE),HALF=2.1
const driveZ=s=>{const t=sat(s/DS.at(-1)),e=.14,f=(t<e?t*t/(2*e):t>1-e?1-e-(1-t)**2/(2*e):t-e/2)/(1-e);return mix(hillside(-55.3,-24.64),8.95,f)}
const driveAt=(s,d=0)=>{const [x,y,dx,dy]=along(DRIVE,DS,s);return [x-dy*d,y+dx*d]}
const WEST=8.7                        // distance along the drive where it enters the terrace
// Terrace of the garden (with the cutting still in it), and what was made of it later.
const TERR=[kerbAt(-43.79),KERB[1],KERB[2],KERB[3],KERB[4],kerbAt(36),[36.3,-36],[33.2,-20],[28.6,-9.6],[15,-.6],[4,11.2],[-8.5,11.2],[-16.5,6.4],[-35.5,3.4],[-42.3,-6.9],[-50,-18]]
const CUTTING=[...off(DRIVE,-HALF),...off(DRIVE,HALF).reverse()]
const WELL=G([[STEPS.w0-.05,STEPS.v],[STEPS.w0-.05,60],[STEPS.w1+.05,60],[STEPS.w1+.05,STEPS.v]]) // a little wider than the walls that line it
// Yard round the Central Block, dug out in 1931. Its garden side is a court before the main entrance, as wide as the
// group photograph of 18 May 1932 needs (camera 10-13 m from the door, path level); at the rear the cut ends inside the building.
const COURT=[[3.35,-7.8],[4,-11.15],[6.7,-13.05],[6.5,-15.4],[4.6,-18],[2.95,-21.5],[4.55,-24.7],[5.6,-29.8]] // its garden wall, from the house to the drive
const YARD=[[12.5,-39.3],[31.5,-39.3],[42.5,-20],[42.51,1.2],[4.2,1.21],[4.21,-6.4],...COURT,[9,-34.5]]
const DECK=[kerbAt(12),kerbAt(77.9),[77.91,-12],[62.6,-9.6],[45,-9],[42.5,1.2],[4.2,1.21],[4.21,-6.4],...COURT,[9,-34.5],[12,-38.6]]
const MODERN=[[-59.6,-22.6],[-25,-39],[-10.7,-44],[-3.7,-45.6],[11.5,-47.4],[78.3,-48.7],[78.6,-12],[45,-9],[42.5,1.2],[4.6,1.21],[4.7,4.6],[1.5,7.2],[-5,10.8],[-25,9.4],[-42.7,-8.1]]
const SLOPE=[[5.6,-29.8],[-2.2,-31.3],[-2.21,-48],[36.6,-48],[36.61,-30]] // where the lawn falls to the yard without a wall
const FOOT=[...STREET,...KERB.slice().reverse()]
const WALLFOOT=[[-38.9,-32.13],[-31.1,-35.5],[-31.1,-36.6],[-39.3,-32.7]],zWallFoot=()=>3.14 // the strip of footway before the name wall of today
const HOUSE=G([[.15,-.15],[17.25,-.15],[17.25,-13.85],[.15,-13.85]])
// Under the buildings the ground stays a hand below their floors.
const MAIN=[[18,-35.3],[24.3,-35.3],[24.3,-14.9],[21.3,-16.6],[20.6,-15.4],[23.8,-13.5],[22.9,-11.6],[19.7,-13.3],[17.3,-8.8],[17.2,.1],[4.5,.8],[4.5,-5],[6.6,-7.8],[10.05,-10.5],[18,-26.4]]
const SOUTH56=[[24.8,-35.3],[55.4,-35.3],[55.4,-19],[43,-19],[37.3,-18.8],[24.8,-18.8]]
// The stair of the 1950s climbs inside the street wall: level by site x, and the trench it stands in.
const STAIR=[[7.6,FLOOR],[11.45,5],[17.3,5],[21.6,3.4],[26.4,3.4],[30.5,1.1],[36,1.1]]
const TOPRUN=[kerbAt(3.8),kerbAt(7.65),[7.65,streetY(7.65)+2.35],[3.8,streetY(3.8)+2.35]]
const TRENCH=[...KERB.filter(p=>p[0]>7.6&&p[0]<35.8).reduce((a,p)=>(a.push(p),a),[kerbAt(7.65)]),kerbAt(35.7),...[35.7,11.5,7.65].map(x=>[x,streetY(x)+2.35])]

// ---------------------------------------------------------------- surfaces and level, stage by stage
const S={lawn:['turf','#68713f'],dry:['turf','#80815a'],scrub:['turf','#59623a'],slope:['ground','#6b614b'],wood:['ground','#574f3b'],earth:['ground','#86694a'],bed:['ground','#5a4634'],
 chunam:['stucco','#bcb19a'],white:['limewash','#ddd7c9'],path:['limewash','#bfb6a3'],concrete:['concrete','#b3ad9f'],service:['concrete','#8d877a'],gravel:['gravel','#a39a86'],floor:['concrete','#8a8578'],pave:['concrete','#b5ae9f'],thin:['turf','#6f6c4b'],rock:['ground','#a89f8b']}
const zHill=(x,y)=>hillside(x,y),zLawn=(x,y)=>lawn(vOf(x,y))
// Level pads under the two fountains, eased into the falling lawn.
const pad=(c,z,r0,r1)=>(x,y)=>mix(z,lawn(vOf(x,y)),smooth(r0,r1,hypot(x-c[0],y-c[1])))
const Z22=7.7,Z31=lawn(vOf(...BASIN)),z22=pad(FOUNT,Z22,4.2,7),z31=pad(BASIN,Z31,4.4,7.5)
const zDrive=(x,y)=>driveZ(near(DRIVE,DS,x,y)[1])
const zCourt=(x,y)=>{const [d,s]=near(DRIVE,DS,x,y);return mix(driveZ(s),hillside(x,y),smooth(HALF,HALF+2.4,abs(d)))}
const treadZ=v=>v>STEPS.end?STEPS.foot:STEPS.foot+STEPS.rise*(1+(STEPS.end-v)/STEPS.run)
const zWell=(x,y)=>max(.7,treadZ(vOf(x,y))-.42)
// Lawn easing down to the edge of the yard; the old carriage drive gets a longer slope than the bank on the street side.
const bankTo=R=>(x,y)=>mix(FLOOR,lawn(vOf(x,y)),max(smooth(0,1,edge(R,x,y)/(2.3+5.2*sat((13.5-x)/6))),smooth(29,31.5,x)))
const zBank=bankTo(YARD),zBank56=bankTo(DECK)
const zFloor=()=>FLOOR,zPit=()=>FLOOR-.25,zCourt32=()=>FLOOR+.06,zPath32=()=>FLOOR+.085,zBankWalk=(x,y)=>zBank(x,y)+.085,zHouse=()=>8.7
const zTrench=x=>steps(STAIR,x)-.3
const zModern=(x,y)=>ground(x,y,4)-.45*smooth(0,2.5,edge(MODERN,x,y))
const ISLAND=garden(-6.3,-1)
const YARD22=G([[-16.2,.92],[-14.6,-.2],[-12.35,-.74],[-11.6,-5],[-9.6,-11],[-6.4,-13.6],[-.1,-13.9],[-.1,.05],[17.6,.05],[20.4,1.2],[21.4,3.6],[21,6.2],[19.2,8.2],[16.4,9],[6,9.3],[-2,10],[-9,8.6],[-14,4.8]])
const TENNIS=(()=>{const c=[-32,-19.3],p=(a,b)=>[c[0]+DD[0]*a+DN[0]*b,c[1]+DD[1]*a+DN[1]*b];return {p,ring:[p(-11,-5),p(11,-5),p(11,5),p(-11,5)]}})() // until the wards of 1928 were built on it
// Terrace with cane tables under the trees to the right of the lawns, from the postcard of the pleasure garden.
const TEA=G([[17.6,.05],[20.4,1.2],[25,2],[29.4,6],[30.6,12],[29,18],[24.5,20],[21,17],[18.5,11.5],[16.4,9],[18,5]])
const WARDYARD=[[-14.6,-5],[-27.6,-16.3],[-25.8,-19.2],[-18.2,-14.2],[-12,-8.5]]
// The white drive of 1931, from the scrolled balustrade past the basin to the pergola.
const ARC=[[1.6,-37.8],[.9,-37.4],[.2,-36.9],[-.5,-36.4],[-1.1,-35.9],[-1.65,-35.4],[-2.1,-34.8],[-2.45,-34.2],[-2.7,-33.6]]
const DRIVE31=[...ARC.slice().reverse(),[6,-39.2],[12,-39.9],[18,-40],[23.6,-40.4],[26.2,-37.5],[27.3,-34],[27.4,-30],[28.6,-27.6],[33.2,-25],[34.4,-21.4],[31.6,-19.6],[28.3,-21],[27.1,-21.5],[24.3,-22.7],[22.4,-23.4],[19.8,-24],[17.2,-24.6],[15,-25.4],[13.1,-26.2],[11.7,-27.6],[8,-29],[5.2,-29.6],[2.5,-30.2],[-1.2,-31.6]]
const PERG=[[23.1,-22.7],[19.6,-19.9],[14.4,-16.3],[9.2,-13]],WALK31=[...off(PERG,-1.05),...off(PERG,1.05).reverse()]
// Entrance axis of the Central Block: door on the ward wall, and the way out from it.
const DOOR=[13.59,-18.2],OUT=[-.8948,-.4465],from=(q,s)=>[DOOR[0]+OUT[0]*q-OUT[1]*s,DOOR[1]+OUT[1]*q+OUT[0]*s] // q metres out from the door, s along the wall toward the street
const PATHDOOR=[from(2,-1.63),from(11.9,-1.63),from(11.9,1.63),from(2,1.63)]
const LINE32=[[24.7,-41.9],[23.4,-38.9],[16,-38.6],[13.4,-37.5],[11.6,-34.6],[10.6,-30],[8.9,-26],[7.4,-22.6]],WALK32=[...off(LINE32,-1.1),...off(LINE32,1.1).reverse()]
const STRIP32=[from(0,-9),from(2.05,-9),from(2.05,8.2),from(3.6,9.4),[15.4,-36.3],[25.2,-36.3],[25.2,-35.7],[17.7,-35.7],[17.7,-26.4]]
const DRIVE56=[...ARC.slice().reverse(),[4.6,-41.6],[12,-43.9],[12,-40.2],[8.2,-38.9],[5.6,-36],[4.2,-32.5],[2.5,-30.2],[-1.2,-31.6]]
const inC=(c,r,x,y)=>hypot(x-c[0],y-c[1])<r
const WILD=()=>[S.scrub,S.slope,S.wood] // these three share one texture and run into each other
const wildTone=(x,y)=>{const a=smooth(.44,.66,vn(x*.13+3,y*.13)),b=smooth(.38,.6,vn(x*.3,y*.3+7)),q=[S.wood,S.slope,S.scrub].map(m=>tone(m[1]).slice(0,3).map(v=>v*v)),f=.74+.5*vn(x*.27+9,y*.27);return [...[0,1,2].map(i=>min(255,Math.sqrt(mix(mix(q[0][i],q[1][i],b),q[2][i],a)*f))),MAT.ground]}
const wild=(x,y)=>vn(x*.13+3,y*.13)>.56?S.scrub:vn(x*.3,y*.3+7)>.5?S.slope:S.wood
// Bare rock right of the South Wing as in the photograph of 1958; it runs out into the scrub without an edge.
const rockTone=(x,y)=>{const a=wildTone(x,y),q=tone(S.rock[1]),f=.8+.4*vn(x*.5+2,y*.5),k=smooth(54,59,x)*smooth(-34,-29,y)*(1-smooth(.52,.7,vn(x*.24,y*.24+3)))*smooth(.6,7,edge(LOT,x,y)+2*vn(x*.4,y*.4)-1);return [...[0,1,2].map(i=>min(255,mix(a[i],q[i]*f,k))),MAT.ground]}
// Level function and surface at a place (c = the point that decides which side of an edge we stand on).
const PLAN=[
 (x,y)=>{
  if(inside(CUTTING,x,y))return [zDrive,S.chunam]
  if(inside(WELL,x,y))return [zWell,S.earth]
  if(!inside(TERR,x,y))return x<-41&&y<-6?[zCourt,vn(x*.3,y*.3)>.45?S.scrub:S.slope]:[zHill,wild(x,y)]
  if(inside(HOUSE,x,y))return [zHouse,S.bed]
  if(inside(YARD22,x,y))return [z22,inC(ISLAND,2.35,x,y)?S.lawn:S.chunam];if(inside(TEA,x,y))return [z22,S.gravel]
  return [z22,inside(TENNIS.ring,x,y)?S.dry:S.lawn]},
 (x,y)=>{
  const a=PLAN[0](x,y);if(a[0]!==z22)return a;if(inside(DRIVE31,x,y)||inside(WARDYARD,x,y)||inside(YARD22,x,y)&&a[1]===S.chunam&&(uOf(x,y)<13.5||vOf(x,y)<3))return [z31,S.white]
  return [z31,inside(WALK31,x,y)?S.path:S.lawn]},
 (x,y)=>{
  if(inside(YARD,x,y)){if(inside(MAIN,x,y))return [zPit,S.earth];if(inside(STRIP32,x,y))return [zPath32,S.pave];if(inside(PATHDOOR,x,y)||inside(WALK32,x,y))return [zPath32,S.pave];return x<14.4?[zCourt32,S.thin]:[zFloor,y<-35.7?S.lawn:S.service]}
  const a=PLAN[1](x,y);if(a[0]!==z31)return a
  if(inside(SLOPE,x,y))return inside(WALK32,x,y)?[zBankWalk,S.pave]:[zBank,x>13||a[1]===S.path?S.lawn:a[1]]
  return [zLawn,a[1]===S.path||x>13?S.lawn:a[1]]},
 (x,y)=>{
  if(inside(TRENCH,x,y))return [zTrench,S.floor] // under the outer stair, also west of the forecourt
  if(inside(DECK,x,y)){if(inside(MAIN,x,y)||inside(SOUTH56,x,y))return [zPit,S.floor];   if(x<14.4&&y>-36.4)return inside(PATHDOOR,x,y)||inside(WALK32,x,y)||inside(STRIP32,x,y)?[zPath32,S.pave]:[zCourt32,S.lawn];return [zFloor,y>-36.15&&x<24.6?S.service:S.concrete]}
  if(inside(TOPRUN,x,y))return [zFloor,S.concrete]
  const a=PLAN[1](x,y);if(a[0]!==z31)return x>54&&y>-34?[zHill,S.rock]:x>30&&a[0]!==zHill?[zHill,S.slope]:a
  const m=inside(DRIVE56,x,y)?S.concrete:a[1]===S.path||inside(DRIVE31,x,y)?S.lawn:a[1];return [inside(SLOPE,x,y)?zBank56:zLawn,m]},
 (x,y)=>{
  if(inside(WALLFOOT,x,y))return [zWallFoot,S.earth]
  const [z,m]=inside(MODERN,x,y)&&!inside(FOOT,x,y)?[zModern,S.earth]:[zHill,wild(x,y)],b=cap(x,y);return b<z(x,y)-.03?[sunk(b),S.earth]:[z,m]}
]
// Today the ground also has to stay below the car park, the ramp, the drive and the floor of the entrance hall.
const cap=(x,y)=>min(frontBed(x,y,8)??99,hallBed(x,y,8)??99),sunk=b=>(x,y)=>{const v=cap(x,y);return abs(v-b)<1.2?v:b}
// When the ground changes from one plan to the next (phase axis).
const TURN=[[1.03,1.2],[1.405,1.48],[2.64,2.73],[3.6,3.7]]
const stageOf=p=>{let s=0;while(s<4&&p>=(TURN[s][0]+TURN[s][1])/2)s++;return s}
// Where feet, wheels and trunks stand.
export function level(x,y,p){
 if(!inside(LOT,x,y))return hillside(x,y);const s=stageOf(p),[z]=PLAN[s](x,y)
 if(z===zModern)return ground(x,y,p);if(z===zWell)return treadZ(vOf(x,y));if(z===zTrench)return x>23.4?FLOOR:steps(STAIR,x);if(z===zPit)return FLOOR;if(z===zHouse)return 8.95;return z(x,y)
}
// How rough the grass is: 1 on lawns, .5 on dry ground, 0 elsewhere. The vegetation can sow blades by it.
export function turf(x,y,p){if(!inside(LOT,x,y))return 0;const m=PLAN[stageOf(p)](x,y)[1];return m===S.lawn?1:m===S.dry||m===S.thin||m===S.scrub?.5:0}

// ---------------------------------------------------------------- one skin of ground
// Every vertex carries its level, normal, colour and material in all five plans, so a yard is dug or filled as one
// closed surface: there is never a gap between two periods, and a change costs a single uniform.
const TWIN=`in vec4 aH,aOrd,aT1,aT2,aT3,aT4;in vec3 aN1,aN2,aN3,aN4;uniform vec4 uGo;vec4 firstTint(){return aTint;}vec4 pickTint;
#define aTint pickTint
`
const MOVE=`void displace(inout vec3 p,inout vec3 n){
 vec4 t=clamp((uGo*1.3-aOrd)/.3,0.,1.);t=t*t*(3.-2.*t);float y0=p.y;
 p.y=mix(mix(mix(mix(p.y,aH.x,t.x),aH.y,t.y),aH.z,t.z),aH.w,t.w);
 n=normalize(mix(mix(mix(mix(n,aN1,t.x),aN2,t.y),aN3,t.z),aN4,t.w));
 pickTint=t.w>.5?aT4:t.z>.5?aT3:t.y>.5?aT2:t.x>.5?aT1:firstTint();
 vec4 d=abs(vec4(aH.x-y0,aH.y-aH.x,aH.z-aH.y,aH.w-aH.z)),m=step(vec4(.12),d)*step(vec4(.03),t)*step(t,vec4(.97));
 if(m.x+m.y+m.z+m.w>0.)pickTint=vec4(EARTH);
}`
function skin({engine,detail}){
 const xs=[],ys=[],fine=detail>.6;for(let x=-68;x<=80;x+=fine&&x>=-18&&x<36?1:2)xs.push(x);for(let y=-50;y<=46;y+=fine&&y>=-48&&y<-10?1:2)ys.push(y)
 const nx=xs.length-1,ny=ys.length-1,rings=[LOT,FOOT,WALLFOOT,...HOLLOW,TERR,CUTTING,WELL,YARD,DECK,TRENCH,TOPRUN,MODERN,SLOPE,HOUSE,MAIN,SOUTH56,YARD22,TEA,WARDYARD,TENNIS.ring,DRIVE31,WALK31,PATHDOOR,WALK32,STRIP32,DRIVE56,
  circle(...ISLAND,2.35,20),circle(...FOUNT,4.25,28),circle(...FOUNT,5.6,20),circle(...BASIN,4.4,28),[[13.4,-41.6],[31.5,-41.6],[31.5,-39.3]],[[29,-41.6],[29,-39.3],[29.01,-39.3]],[[14.4,-39.3],[14.4,-24],[14.41,-24]],[[14.4,-36.4],[5,-36.4],[5,-36.41]],[[14.4,-35.7],[42.4,-35.7],[42.4,-35.71]],[[24.6,-36.15],[14.4,-36.15],[24.6,-36.16]],[[24.6,-36.15],[24.6,1.2],[24.61,1.2]],G([[13.5,3],[13.5,10],[13.51,10]]),G([[13.5,3],[23,3],[23,3.01]])]
 // Which ring edges cross which cell.
 const cell=new Map(),low=(a,v)=>{let i=0,j=a.length-2;while(i<j){const m=i+j+1>>1;a[m]<=v?i=m:j=m-1}return i}
 for(const R of rings)for(let i=0;i<R.length;i++){const a=R[i],b=R[(i+1)%R.length];if(hypot(a[0]-b[0],a[1]-b[1])<1e-6)continue
  const e=1e-4,i0=low(xs,min(a[0],b[0])-e),i1=low(xs,max(a[0],b[0])+e),j0=low(ys,min(a[1],b[1])-e),j1=low(ys,max(a[1],b[1])+e)
  for(let q=j0;q<=j1;q++)for(let p=i0;p<=i1;p++){let t0=0,t1=1;const d=[b[0]-a[0],b[1]-a[1]],B=[[xs[p]-e,xs[p+1]+e],[ys[q]-e,ys[q+1]+e]]
   for(let k=0;k<2;k++){if(abs(d[k])<1e-9){if(a[k]<B[k][0]||a[k]>B[k][1])t1=-1}else{const u=(B[k][0]-a[k])/d[k],v=(B[k][1]-a[k])/d[k];t0=max(t0,min(u,v));t1=min(t1,max(u,v))}}
   if(t0<=t1){const c=q*nx+p;cell.has(c)?cell.get(c).push([a,b]):cell.set(c,[[a,b]])}}}
 const area=P=>{let s=0;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];s+=a[0]*b[1]-a[1]*b[0]}return s/2},snap=v=>round(v*1e4)/1e4
 const split=(P,a,b)=>{const nx=b[1]-a[1],ny=a[0]-b[0],l=hypot(nx,ny),d=P.map(p=>((p[0]-a[0])*nx+(p[1]-a[1])*ny)/l),e=2e-4;if(d.every(v=>v>-e)||d.every(v=>v<e))return [P]
  const A=[],B=[];P.forEach((p,i)=>{const j=(i+1)%P.length,q=P[j],u=d[i],v=d[j];if(u>=-e)A.push(p);if(u<=e)B.push(p);if(u>e&&v<-e||u<-e&&v>e){const t=u/(u-v),m=[snap(p[0]+(q[0]-p[0])*t),snap(p[1]+(q[1]-p[1])*t)];A.push(m);B.push(m)}});return [A,B].filter(Q=>Q.length>2&&area(Q)>2e-4)}
 const polys=new Map()
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const c=j*nx+i,cut=cell.get(c),x0=xs[i],x1=xs[i+1],y0=ys[j],y1=ys[j+1];if(!cut&&!inside(LOT,(x0+x1)/2,(y0+y1)/2))continue
  let P=[[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]];if(cut){for(const [a,b] of cut)P=P.flatMap(p=>split(p,a,b));P=P.filter(p=>{const m=mid(p);return inside(LOT,...m)})}if(P.length)polys.set(c,P)}
 // Points a hair apart become one, then vertices that lie on a neighbour's edge are added there too: the surface stays watertight.
 const grid=new Map(),weld=v=>{const i=round(v[0]*250),j=round(v[1]*250);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const q=grid.get((i+a)*1e5+j+b);if(q&&hypot(q[0]-v[0],q[1]-v[1])<.003)return q}grid.set(i*1e5+j,v);return v}
 for(const c of cell.keys()){const P=polys.get(c);if(P)polys.set(c,P.map(p=>p.map(weld).filter((v,i,a)=>v!==a[(i+1)%a.length])).filter(p=>p.length>2))}
 const loose=new Map();for(const c of cell.keys()){const P=polys.get(c);if(P){const m=new Map();for(const p of P)for(const v of p)m.set(v[0]+','+v[1],v);loose.set(c,[...m.values()])}}
 const vert=[],put={pos:[],uv:[],n:[[],[],[],[],[]],t:[[],[],[],[],[]],h:[],o:[],idx:[]},edges=new Map()
 const tn=(m,f)=>{const t=tone(m[1]),q=Math.sqrt(f);return [min(255,t[0]*q),min(255,t[1]*q),min(255,t[2]*q),MAT[m[0]]]}
 const orders=(x,y)=>[vn(x*.09,y*.09)*.95,sat((y+47)/68)*.75+vn(x*.3,y*.3)*.24,sat((80-x)/72)*.7+vn(x*.3,y*.3)*.28,vn(x*.07+5,y*.07)*.6+sat((x+60)/140)*.35]
 let count=0
 const add=(x,y,H,N,C,uv)=>{put.pos.push(x,H[0],-y);put.uv.push(...(uv||[x,y]));put.h.push(H[1],H[2],H[3],H[4]);put.o.push(...orders(x,y));for(let s=0;s<5;s++){put.n[s].push(N[s][0]*127,N[s][2]*127,-N[s][1]*127,0);put.t[s].push(...C[s])}return count++}
 const e=.35,slope=(z,x,y)=>{const a=(z(x-e,y)-z(x+e,y))/(2*e),b=(z(x,y-e)-z(x,y+e))/(2*e),l=hypot(a,b,1);return [a/l,b/l,1/l]}
 for(const [c,P] of polys){
  const near=[c,c-1,c+1,c-nx,c+nx].filter(q=>loose.has(q)),busy=near.length>0,pts=near.flatMap(q=>loose.get(q))
  for(let p of P){
   const [cx,cy]=mid(p),plans=PLAN.map(f=>f(cx,cy))
   if(busy){const q=[];p.forEach((a,i)=>{const b=p[(i+1)%p.length],dx=b[0]-a[0],dy=b[1]-a[1],l=hypot(dx,dy);q.push(a);const on=[];for(const v of pts){const t=((v[0]-a[0])*dx+(v[1]-a[1])*dy)/(l*l);if(t>1e-3&&t<1-1e-3&&abs((v[0]-a[0])*dy-(v[1]-a[1])*dx)/l<4e-4)on.push([t,v])}on.sort((m,n)=>m[0]-n[0]);let last=-1;for(const [t,v] of on)if(t-last>1e-3){q.push(v);last=t}});p=q}
   const at=(x,y)=>{const H=[],N=[],C=[];for(let s=0;s<5;s++){const [z,m]=plans[s];if(s&&z===plans[s-1][0]){H.push(H[s-1]);N.push(N[s-1])}else{H.push(z(x,y));N.push(z===zFloor||z===zPit||z===zHouse?[0,0,1]:slope(z,x,y))}
     C.push(m===S.rock?rockTone(x,y):WILD().includes(m)?wildTone(x,y):tn(m,m[0]==='turf'?.8+.42*vn(x*.42,y*.42):m[0]==='ground'?.74+.5*vn(x*.27+9,y*.27):.93+.14*vn(x*.2,y*.2+4)))}return [x,y,H,N,C]}
   const ids=p.map(([x,y])=>add(...at(x,y))),n=ids.length
   if(n<=4&&!busy)for(let i=1;i<n-1;i++)put.idx.push(ids[0],ids[i],ids[i+1]);else{const m=add(...at(cx,cy));for(let i=0;i<n;i++)put.idx.push(m,ids[i],ids[(i+1)%n])}
   if(!busy)continue
   for(let i=0;i<n;i++){const a=p[i],b=p[(i+1)%n],ka=a[0]+','+a[1],kb=b[0]+','+b[1],key=ka<kb?ka+'|'+kb:kb+'|'+ka,o=edges.get(key);o?o.push([a,b,plans]):edges.set(key,[[a,b,plans]])}
  }}
 // Earth faces wherever two neighbours differ in level in any period, and a skirt under the lot line; a low step keeps the colour
 // of the surface that ends there.
 const brown=S.earth
 for(const [,E] of edges){const [a,b,P]=E[0],Q=E[1]?.[2];let k=0,za,zb,ya,yb
  if(Q){za=P.map(q=>q[0](...a));zb=P.map(q=>q[0](...b));ya=Q.map(q=>q[0](...a));yb=Q.map(q=>q[0](...b));k=max(...za.map((v,i)=>max(abs(v-ya[i]),abs(zb[i]-yb[i]))))}
  else if(edge(LOT,(a[0]+b[0])/2,(a[1]+b[1])/2)<.004){za=P.map(q=>q[0](...a));zb=P.map(q=>q[0](...b));ya=za.map(v=>v-1.2);yb=zb.map(v=>v-1.2);k=1}
  if(k<.006)continue;const d=unit(a,b),l=hypot(b[0]-a[0],b[1]-a[1]),N=za.map((v,i)=>v+zb[i]>=ya[i]+yb[i]?[d[1],-d[0],0]:[-d[1],d[0],0]),C=za.map((v,i)=>{const h=(v+zb[i]-ya[i]-yb[i])/2,m=Q&&abs(h)<.16?(h>0?P:Q)[i][1]:brown;return tn(m,m===brown?.85+.2*vn(a[0],a[1]):.85)}),u=a[0]*d[0]+a[1]*d[1]
  const q=[add(...a,ya,N,C,[u,ya[0]]),add(...b,yb,N,C,[u+l,yb[0]]),add(...b,zb,N,C,[u+l,zb[0]]),add(...a,za,N,C,[u,za[0]])];put.idx.push(q[0],q[1],q[2],q[0],q[2],q[3])}
 const g=new T.BufferGeometry(),set=(k,A,n,norm)=>g.setAttribute(k,new T.BufferAttribute(A,n,norm)),i8=a=>Int8Array.from(a,v=>round(v)),u8=a=>Uint8Array.from(a,v=>round(v))
 set('position',new Float32Array(put.pos),3);set('uv',new Float32Array(put.uv),2);set('aH',new Float32Array(put.h),4);set('aOrd',u8(put.o.map(v=>sat(v)*255)),4,true)
 ;['normal','aN1','aN2','aN3','aN4'].forEach((k,s)=>set(k,i8(put.n[s]),4,true));['aTint','aT1','aT2','aT3','aT4'].forEach((k,s)=>set(k,u8(put.t[s]),4,true))
 g.setIndex(new T.BufferAttribute(new Uint32Array(put.idx),1));g.boundingSphere=new T.Sphere(new T.Vector3(5,9,2),96);g.boundingBox=new T.Box3(new T.Vector3(-70,-2,-48),new T.Vector3(82,28,52))
 const go=new T.Vector4(),raw=tn(S.earth,1).map(v=>(v/255).toFixed(4)),m=engine.material({name:'lot ground',attributes:TWIN,vertex:MOVE.replace('EARTH',raw.join(',')),uniforms:{uGo:U(go)}})
 const mesh=new T.Mesh(g,m.main);mesh.name='estate ground';engine.add(mesh,m,{cast:true,probe:true})
 const f=(p,i)=>sat((p-TURN[i][0])/(TURN[i][1]-TURN[i][0]))
 return {tris:put.idx.length/3,set(p){go.set(f(p,0),f(p,1),f(p,2),f(p,3))}}
}
const mid=P=>{let x=0,y=0;for(const p of P){x+=p[0];y+=p[1]}return [x/P.length,y/P.length]}

// ---------------------------------------------------------------- masonry
const GRAN=['#8d867a','#7f786d','#958d80','#857d70','#9a9282','#777166','#8a8376'],CEMENT='#c4bcaa',PALE='#d6d0c1',IRON='#2f3533'
// Parts of the granite texture that lie clear of its joints: u from-to and row, in units of its courses.
const CHIP=[[1.4,2.9,0],[3.05,4.75,0],[4.98,7.15,0],[.55,2.45,1],[2.7,4.03,1],[4.25,6.2,1],[6.4,7.9,1],[1,3.05,2],[3.3,5.05,2],[5.3,7,2],[.22,1.7,3],[1.9,3.55,3],[3.8,5.78,3],[6,8.05,3],[1.5,3.15,4],[5.1,7.42,4],[.25,2.55,5],[2.8,4.13,5],[4.35,6.18,5],[6.43,8.05,5],[1.32,3.07,6],[5.4,7.15,6],[.48,2.37,7],[2.6,4.32,7],[6.47,8.25,7]].map(([a,b,r])=>[a*.3,b*.3,(r+.08)*.3,(r+.9)*.3])
const shade=(c,f)=>{const t=tone(c),q=Math.sqrt(f);return [min(255,t[0]*q),min(255,t[1]*q),min(255,t[2]*q)]}
// Texture coordinates inside one stone of the granite picture for a face w by h metres.
const chip=(r,w,h)=>{const c=CHIP[floor(r()*CHIP.length)],W=c[1]-c[0],H=c[3]-c[2],k=min(1,W/w,H/h),kw=max(k,min(1,W/w)*.55),u=c[0]+(W-w*kw)*r(),v=c[2]+max(0,H-h*k)*r();return (x,z)=>[u+x*kw,v+min(H,z*k)]}
// One stone of a wall in the wall's own frame: q holds its corners [x,z] from the lower left round; worn edges, slightly out of true.
function stone(k,q,r,{rough=.03,tones=GRAN,y=0,gap=.01}={}){
 const b=.02+r()*.014,d=.012+r()*rough,j=e=>(r()-.5)*e,x0=q[0][0],z0=q[0][1],f=chip(r,max(q[1][0],q[2][0])-x0,max(q[2][1],q[3][1])-z0),tint=shade(tones[floor(r()*tones.length)],.86+r()*.26),uv=p=>f(max(0,p[0]-x0),max(0,p[2]-z0)),S=[[1,1],[-1,1],[-1,-1],[1,-1]]
 const o=q.map(([x,z],i)=>[x+S[i][0]*gap,y,z+S[i][1]*gap]),n=o.map(([x,,z],i)=>[x+S[i][0]*b+j(.016),y-d+j(.012),z+S[i][1]*b+j(.014)])
 k.face(n,{uv:n.map(uv),tint});const edge=shade(tint,.74);for(let i=0;i<4;i++){const e=(i+1)%4,P=[o[i],o[e],n[e],n[i]];k.face(P,{uv:P.map(uv),tint:edge})} // worn edges hold the dirt
}
// Squared rubble in courses between two lines, foot(x) to top(x), over a cement backing; wild makes the joints wander.
// born(x,z) gives each stone its turn (z is the stone's foot); cut(x) divides the backing where a later wall takes the upper part away.
function masonry(k,L,foot,top,{h=[.36,.5],w=[.5,1.15],seed=1,rough=.03,wild=.3,joint='#5f5849',tones=GRAN,born=()=>undefined,cut,back=.03,y=0}={}){
 const r=rng(seed);let lo=1e9,hi=-1e9;for(let i=0;i<=12;i++){lo=min(lo,foot(L*i/12));hi=max(hi,top(L*i/12))}lo-=.45
 if(k.detail<.6){h=h.map(v=>v*1.5);w=w.map(v=>v*1.6)}
 backing(k,L,foot,top,lo,{joint,born,cut,back,y})
 k.use('granite',GRAN[0],()=>{let c=0;const bed=(z,n)=>x=>z+(vn(x*.9+seed*3.1,n*5.3)-.5)*wild*h[0]*(n?1.5:0);for(let z=lo;z<hi-.05;c++){const H=r.range(...h),J=bed(z,c),K=bed(z+H,c+1);let x=-r()*w[1],lean=0;while(x<L){const l=r.range(...w),a=max(0,x),e=L-(x+l)<w[0]*.4?L:min(L,x+l),s0=x<=0?0:lean,s1=e>=L?0:(r()-.5)*wild*.42;lean=s1;x=e>=L?L:x+l;if(e-a<.09)continue
  const a1=a+s0,b1=e+s1,za=J(a),zb=J(e),ta=min(K(a1),top(a1)),tb=min(K(b1),top(b1));if(min(ta-za,tb-zb)<.06||z+H<min(foot(a),foot(e))-.4)continue
  k.piece({birth:born((a+e)/2,z),style:'grow'},()=>stone(k,[[a,za],[e,zb],[b1,tb],[a1,ta]],r,{rough,tones,y}))}z+=H}})
}
// Cement behind the stones; cut(x) divides it where a later wall takes the upper part away.
function backing(k,L,foot,top,lo,{joint,born,cut,back,y=0}){
 k.use('stucco',joint,()=>{const n=max(1,ceil(L/1.3)),low=x=>max(lo,foot(x)-.45),parts=cut?[[low,x=>min(top(x),max(low(x),cut(x)))],[x=>min(top(x),max(low(x),cut(x))),top]]:[[low,top]]
  for(let i=0;i<n;i++){const a=L*i/n,b=L*(i+1)/n;for(const [A,B] of parts){const H=max(B(a)-A(a),B(b)-A(b)),m=max(1,ceil(H/1.4));if(H<.02)continue;for(let q=0;q<m;q++){const p=x=>mix(A(x),B(x),q/m),s=x=>mix(A(x),B(x),(q+1)/m)
   k.piece({birth:born((a+b)/2,(p(a)+p(b))/2),style:'grow'},()=>k.face([[a,y+back,p(a)],[b,y+back,p(b)],[b,y+back,s(b)],[a,y+back,s(a)]]))}}}})
}
// Rough rubble of the old street wall below the garden, after the photograph of 1957: small, roughly squared stones with
// blunt corners in wandering courses, dark with age. tone(x,z) darkens or bleaches a stone.
const RUBBLE=['#6e685c','#635d52','#766f62','#5c574d','#7c7466','#696358','#565148']
function rubble(k,L,foot,top,{seed=1,born=()=>undefined,cut,tone=()=>1}={}){
 const r=rng(seed),big=k.detail<.6?1.5:1;let lo=1e9,hi=-1e9;for(let i=0;i<=12;i++){lo=min(lo,foot(L*i/12));hi=max(hi,top(L*i/12))}lo-=.3
 backing(k,L,foot,top,lo,{joint:'#544d42',born,cut,back:.03})
 k.use('granite',RUBBLE[0],()=>{let c=0;const bed=(z,n)=>x=>z+(vn(x*1.7+seed*3.1,n*5.3)-.5)*.17,j=q=>(r()-.5)*q
  for(let z=lo;z<hi-.04;c++){const H=r.range(.28,.42)*big,J=bed(z,c),K=bed(z+H,c+1);let x=-r()*.5
   while(x<L){const l=r.range(.3,.7)*big,a=max(0,x),e=L-(x+l)<.17?L:min(L,x+l);x=e>=L?L:x+l;if(e-a<.08||z+H<min(foot(a),foot(e))-.35)continue
    const g=.011,q=[[a+(a>0?g+r()*.014:0),J(a)+g+j(.03)],[e-(e<L?g+r()*.014:0),J(e)+g+j(.03)],[e-(e<L?g+r()*.014:0)+(e<L?j(.05):0),min(K(e)-g+j(.03),top(e))],[a+(a>0?g+r()*.014:0)+(a>0?j(.05):0),min(K(a)-g+j(.03),top(a))]]
    if(min(q[3][1]-q[0][1],q[2][1]-q[1][1])<.07)continue
    // blunt corners
    const P=[];q.forEach((p,i)=>{const u=q[(i+3)%4],v=q[(i+1)%4];if(r()<.3){P.push(p);return}const f=(w,m)=>{const d=hypot(w[0]-p[0],w[1]-p[1])||1,t=min(.3,m/d);return [mix(p[0],w[0],t),mix(p[1],w[1],t)]};P.push(f(u,r.range(.04,.11)),f(v,r.range(.04,.12)))})
    const cx=(a+e)/2,cz=(q[0][1]+q[2][1])/2,tint=shade(RUBBLE[floor(r()*RUBBLE.length)],(.86+r()*.3)*tone(cx,cz)),edge=shade(tint,.76),d=.016+r()*.03,b=.024+r()*.014,f=chip(r,e-a,H),uv=p=>f(max(0,p[0]-a),max(0,p[2]-J(a)))
    const o=P.map(([u,v])=>[u,0,v]),n=P.map(([u,v])=>{const h=hypot(cx-u,cz-v)||1,m=min(.4,b*1.5/h);return [mix(u,cx,m)+j(.01),-d+j(.008),mix(v,cz,m)+j(.01)]})
    k.piece({birth:born(cx,q[0][1]),style:'grow'},()=>{k.face(n,{uv:n.map(uv),tint});for(let i=0;i<n.length;i++){const t=(i+1)%n.length,Q=[o[i],o[t],n[t],n[i]];k.face(Q,{uv:Q.map(uv),tint:edge})}})}
   z+=H}})
}
// The same wall along a plan path, seen from its right-hand side; foot, top, born and cut are given places on the site.
function wallAlong(k,P,foot,top,o={}){
 for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],L=hypot(b[0]-a[0],b[1]-a[1]);if(L<.05)continue;const at=f=>f&&((x,...q)=>f(mix(a[0],b[0],x/L),mix(a[1],b[1],x/L),...q))
  k.side(...a,...b,0,()=>masonry(k,L,at(foot),at(top),{...o,born:at(o.born),cut:at(o.cut),seed:(o.seed||1)*31+i}))}
}
// Clay weep pipe with a stain-dark mouth.
const weep=(k,x,z,y=0)=>k.use('rooftile','#7d5844',()=>{k.tube([[x,y+.02,z],[x,y-.075,z]],.05,8);k.use('flat','#15130f',()=>k.face(Array.from({length:8},(_,i)=>{const a=i/8*2*PI;return [x+cos(a)*.05,y-.074,z+sin(a)*.05]})))})
// Moulding [out,up] that follows a climbing line of [x,y,z]; out is to the right of the line.
function ribbon(k,P,prof,{ends=true,uz=0}={}){
 const n=P.length,o=P.map((p,i)=>{const a=unit(P[max(0,i-1)],P[max(1,i)]),b=unit(P[min(n-2,i)],P[min(n-1,i+1)]),q=1/max(.3,1+a[0]*b[0]+a[1]*b[1]);return [(a[1]+b[1])*q,-(a[0]+b[0])*q]}),at=(i,[r,h])=>[P[i][0]+o[i][0]*r,P[i][1]+o[i][1]*r,P[i][2]+h]
 k.one(()=>{let u=0;for(let i=0;i<n-1;i++){const L=hypot(P[i+1][0]-P[i][0],P[i+1][1]-P[i][1],P[i+1][2]-P[i][2]);let v=uz;for(let j=0;j<prof.length-1;j++){const a=prof[j],b=prof[j+1],H=hypot(b[0]-a[0],b[1]-a[1]);if(H<1e-5)continue;k.face([at(i,a),at(i+1,a),at(i+1,b),at(i,b)],{uv:[[u,v],[u+L,v],[u+L,v+H],[u,v+H]]});v+=H}u+=L}
  if(ends){k.face(prof.map(p=>at(0,p)));k.face(prof.map(p=>at(n-1,p)).reverse())}})
}
// Cement coping over a wall t thick whose outer face is the line itself.
const COPE=t=>[[-t-.05,-.0],[.05,0],[.065,.05],[.05,.1],[.0,.125],[-t,.125],[-t-.05,.1],[-t-.065,.05],[-t-.05,0]]
const LEDGE=t=>[[.03,-.1],[.07,-.05],[.08,.04],[.06,.07],[-t-.03,.07],[-t-.05,.04],[-t-.05,-.3]]
// Turned copy of a stone box: dressed granite for steps, kerbs and landings.
function dressed(k,x0,y0,z0,x1,y1,z1,r,{skip='b',tones=GRAN}={}){
 const t=shade(tones[floor(r()*tones.length)],.95+r()*.2),h=c=>!skip.includes(c);k.one(()=>k.use('granite',GRAN[0],()=>{
  const q=(P,u,v)=>{const f=chip(r,u,v);k.face(P,{uv:[f(0,0),f(u,0),f(u,v),f(0,v)],tint:t})},X=x1-x0,Y=y1-y0,Z=z1-z0
  if(h('t'))q([[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],X,Y);if(h('f'))q([[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]],X,Z);if(h('k'))q([[x1,y1,z0],[x0,y1,z0],[x0,y1,z1],[x1,y1,z1]],X,Z)
  if(h('l'))q([[x0,y1,z0],[x0,y0,z0],[x0,y0,z1],[x0,y1,z1]],Y,Z);if(h('r'))q([[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[x1,y0,z1]],Y,Z);if(h('b'))q([[x0,y1,z0],[x1,y1,z0],[x1,y0,z0],[x0,y0,z0]],X,Y)}))
}
// ---------------------------------------------------------------- garden cement work
// Square pier with plinth, sunk panel and moulded cap.
function pier(k,x,y,z,h,w=.36,{cap=.05,base=.14}={}){
 const a=w/2;k.one(()=>{k.box(x-a-.035,y-a-.035,z-.25,x+a+.035,y+a+.035,z+base);k.box(x-a,y-a,z+base,x+a,y+a,z+h-.13,'bt')
  for(const [e,t] of [[.02,0],[cap+.02,.045],[cap,.1]])k.box(x-a-e,y-a-e,z+h-.13+t,x+a+e,y+a+e,z+h-.13+t+(t?.055:.045),'')})
}
// Parapet with a row of small arched openings, as round the garden terraces; outer face at y 0, t thick.
function pierced(k,x0,x1,z,{h=.62,t=.15,w=.16,pitch=.27,foot=.1,top=.12}={}){
 const n=max(1,round((x1-x0)/(k.detail<.6?pitch*1.8:pitch))),q=(x1-x0)/n;if(k.detail<.6)w*=1.6;const r=w/2,a=z+foot,H=z+h,sp=H-top-r,m=k.detail<.6?3:4
 k.one(()=>{for(const [y,s] of [[0,1],[t,-1]]){const F=p=>{const v=p.map(([x,z])=>[x,y,z]);k.face(s>0?v:v.reverse())};F([[x0,z],[x1,z],[x1,a],[x0,a]])
   for(let i=0;i<=n;i++){const L=i?x0+q*(i-.5)+r:x0,R=i<n?x0+q*(i+.5)-r:x1;F([[L,a],[R,a],[R,H],[L,H]])} // webs between the openings
   for(let i=0;i<n;i++){const c=x0+q*(i+.5);for(let j=0;j<m;j++){const p=PI-PI*j/m,g=PI-PI*(j+1)/m;F([[c+r*cos(p),sp+r*sin(p)],[c+r*cos(g),sp+r*sin(g)],[c+r*cos(g),H],[c+r*cos(p),H]])}}}
  for(let i=0;i<n;i++){const c=x0+q*(i+.5);k.face([[c-r,t,a],[c-r,0,a],[c+r,0,a],[c+r,t,a]]);k.face([[c-r,0,a],[c-r,t,a],[c-r,t,sp],[c-r,0,sp]]);k.face([[c+r,t,a],[c+r,0,a],[c+r,0,sp],[c+r,t,sp]])
   for(let j=0;j<m;j++){const p=PI-PI*j/m,g=PI-PI*(j+1)/m,P=[cos(p),sin(p)],Q=[cos(g),sin(g)],o=([a,b])=>[-a,0,-b];k.face([[c+r*P[0],0,sp+r*P[1]],[c+r*P[0],t,sp+r*P[1]],[c+r*Q[0],t,sp+r*Q[1]],[c+r*Q[0],0,sp+r*Q[1]]],{normals:[o(P),o(P),o(Q),o(Q)]})}}})
 k.box(x0,-.05,H,x1,t+.05,H+.045,'');k.box(x0,-.03,H+.045,x1,t+.03,H+.085,'b')
}
const URN=[[.17,0],[.17,.05],[.075,.1],[.055,.17],[.1,.21],[.215,.3],[.27,.41],[.262,.49],[.305,.54],[.305,.58],[.255,.58],[.235,.52],[0,.5]]
const urn=(k,x,y,z,s=1,n=14)=>k.lathe(URN.map(([r,h])=>[r*s,h*s]),x,y,z,k.detail<.6?9:n)
const POT=[[.105,0],[.15,.2],[.155,.21],[.172,.21],[.172,.265],[.15,.265],[.145,.235],[0,.23]]
// Flower pots: plain red clay, glazed green and glazed brown, as the garden photographs show in every row.
const CLAY=['#8c5c46','#7f5341','#956650','#4c6253','#62483a']
function pot(k,x,y,z,s=1,c=0){k.one(()=>k.use('rooftile',CLAY[c%5],()=>{const n=k.detail<.6?7:11,q=POT.slice(0,-1).map(([r,h])=>[r*s*1.1,h*s*1.15]);k.lathe(q,x,y,z,n);k.use('ground','#46372a',()=>k.lathe([[.16*s,.25*s],[0,.262*s]],x,y,z,n))}))}
// Moulded coping stones on pots' plinths, benches and beds
function bench(k,x,y,z,deg,{L=1.7,wood='#7b6a50',iron=IRON}={}){
 k.piece({pivot:[x,y,z]},()=>k.frame(x,y,z,deg,()=>{k.use('iron',iron,()=>{for(const a of [-L/2+.12,0,L/2-.12]){k.tube([[a,.0,0],[a,.05,.2],[a,.02,.42]],.017,5);k.tube([[a,.44,0],[a,.38,.2],[a,.42,.4],[a,.5,.62],[a,.56,.86]],.017,5);k.tube([[a,.02,.41],[a,.42,.4]],.014,4);k.tube([[a,.05,.2],[a,.22,.27],[a,.38,.2]],.011,4)}})
  k.use('timber',wood,()=>{for(let i=0;i<5;i++)k.box(-L/2,-.02+i*.092,.425,L/2,.055+i*.092,.455,'');for(let i=0;i<3;i++)k.box(-L/2,.455+i*.03,.55+i*.12,L/2,.478+i*.03,.63+i*.12,'')})}))
}
// Gas lantern on a cast-iron post: pedestal, ladder bar, tapered four-sided lantern. Returns the flame's place.
function gasLamp(k,x,y,z,{h=2.35,foot=.55,birth}={}){
 const t=z+foot+h;k.piece({birth,pivot:[x,y,z]},()=>{if(foot){k.use('stucco','#aba290',()=>{k.box(x-.17,y-.17,z-.2,x+.17,y+.17,z+foot-.06);k.box(x-.2,y-.2,z+foot-.06,x+.2,y+.2,z+foot,'')})}
  k.use('iron',IRON,()=>{k.lathe([[.1,0],[.1,.05],[.065,.12],[.055,.5],[.07,.53],[.05,.6],[.038,h-.3],[.05,h-.26],[.032,h-.2],[.028,h]],x,y,z+foot,9);k.tube([[x-.27,y,t-.36],[x+.27,y,t-.36]],.013,5);k.tube([[x-.27,y,t-.36],[x-.27,y,t-.35]],.024,5);k.tube([[x+.27,y,t-.36],[x+.27,y,t-.35]],.024,5);lantern(k,x,y,t)})
 });return k.at(x,y,t+.2)
}
// The lantern itself, standing on z.
function lantern(k,x,y,z,s=1){
 const b=.115*s,a=.205*s,h=.44*s;k.use('iron',IRON,()=>{k.box(x-b-.02,y-b-.02,z-.02,x+b+.02,y+b+.02,z+.02,'');for(const [p,q] of [[-1,-1],[1,-1],[1,1],[-1,1]])k.tube([[x+p*b,y+q*b,z],[x+p*a,y+q*a,z+h]],.011*s,4)
  k.box(x-a-.045,y-a-.045,z+h,x+a+.045,y+a+.045,z+h+.03*s,'');const w=a+.045,R=[[x-w,y-w],[x+w,y-w],[x+w,y+w],[x-w,y+w]],c=.07*s,Q=[[x-c,y-c],[x+c,y-c],[x+c,y+c],[x-c,y+c]];for(let i=0;i<4;i++){const j=(i+1)%4;k.face([[...R[i],z+h+.03*s],[...R[j],z+h+.03*s],[...Q[j],z+h+.2*s],[...Q[i],z+h+.2*s]])}
  k.lathe([[.075*s,.0],[.075*s,.07*s],[.105*s,.08*s],[.03*s,.15*s],[.018*s,.19*s],[.03*s,.22*s],[0,.25*s]],x,y,z+h+.19*s,8)})
 const e=.006;for(const [p,q,u,v] of [[-1,-1,1,-1],[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1]])k.pane([[x+p*(b-e),y+q*(b-e),z+.02],[x+u*(b-e),y+v*(b-e),z+.02],[x+u*(a-e),y+v*(a-e),z+h],[x+p*(a-e),y+q*(a-e),z+h]],{type:'roof',tint:'#c9cfc4',seed:.3})
}
// Rounded earth bed with an edging of half-round tiles; outline in the current frame, level(x,y) is the lawn.
function bed(k,P,lv,{h=.16,edging='tile',colour='#a86a4c',soil='#4a392b',seed=3}={}){
 if(P.reduce((s,a,i)=>{const b=P[(i+1)%P.length];return s+a[0]*b[1]-a[1]*b[0]},0)<0)P=P.slice().reverse()
 const n=P.length,c=mid(P),r=rng(seed);k.one(()=>k.use('ground',soil,()=>{const R=[[1,.03],[.86,h*.7],[.5,h]].map(([f,z])=>P.map(p=>{const x=mix(c[0],p[0],f),y=mix(c[1],p[1],f);return [x,y,lv(x,y)+z+(r()-.5)*.03]}));for(let q=0;q<2;q++)for(let i=0;i<n;i++){const j=(i+1)%n;k.face([R[q][i],R[q][j],R[q+1][j],R[q+1][i]])}for(let i=0;i<n;i++)k.face([[c[0],c[1],lv(...c)+h*1.1],R[2][i],R[2][(i+1)%n]])}))
 if(edging)edgeTiles(k,[...P,P[0]],lv,{colour,seed})
}
// Edging along a line: half-round tiles, or bricks set on end like teeth.
function edgeTiles(k,P,lv,{colour='#a86a4c',seed=5,pitch=.17,w=.155,h=.13,t=.03,kind='tile',mat='rooftile'}={}){
 const Q=lengths(P),L=Q.at(-1),r=rng(seed),n=max(1,round(L/(k.detail<.6?pitch*2:pitch)));if(k.detail<.6)w*=2
 for(let i=0;i<n;i++){const [x,y,dx,dy]=along(P,Q,L*(i+.5)/n),z=lv(x,y),a=w/2,j=(r()-.5)*.02,tint=shade(colour,.8+r()*.4);k.piece({},()=>k.frame(x,y,z,atan2(dy,dx)*DEG+(r()-.5)*5,()=>k.use(mat,colour,()=>{
  if(kind==='tile'){const H=h+j,A=[[-a,-.06],[a,-.06],[a,H*.62],[a*.6,H*.92],[0,H],[-a*.6,H*.92],[-a,H*.62]];k.face(A.map(([x,z])=>[x,-t/2,z]),{tint});k.face(A.map(([x,z])=>[x,t/2,z]).reverse(),{tint});for(let q=1;q<A.length;q++){const b=A[q],c=A[(q+1)%A.length];k.face([[b[0],-t/2,b[1]],[b[0],t/2,b[1]],[c[0],t/2,c[1]],[c[0],-t/2,c[1]]],{tint})}}
  else{k.tn=tint;k.box(-a,-t/2,-.06,a,t/2,h+j)}})))}
}
// Broken rock: a ball cut by random planes, which leaves the flat faces and blunt edges of split granite. mud: how far up it is stained.
function rock(k,x,y,z,rx,ry,rz,seed,level=1,mud=-2){
 const r=rng(seed),V=[[0,0,1],[1,0,0],[0,1,0],[-1,0,0],[0,-1,0],[0,0,-1]],F=[[0,1,2],[0,2,3],[0,3,4],[0,4,1],[5,2,1],[5,3,2],[5,4,3],[5,1,4]];let tri=F;const key=new Map(),m=(a,b)=>{const q=min(a,b)*9999+max(a,b);if(!key.has(q)){const p=V[a],s=V[b],v=[0,1,2].map(i=>(p[i]+s[i])/2),l=hypot(...v);V.push(v.map(c=>c/l));key.set(q,V.length-1)}return key.get(q)}
 for(let q=0;q<level;q++)tri=tri.flatMap(([a,b,c])=>{const d=m(a,b),e=m(b,c),f=m(c,a);return [[a,d,f],[d,b,e],[f,e,c],[d,e,f]]})
 const t=r()*6.3,u=.6+r()*.9,ct=cos(t),st=sin(t),cu=cos(u),su=sin(u),cuts=Array.from({length:11},(_,i)=>{const c=1-2*(i+.5)/11,s=Math.sqrt(1-c*c),a=i*2.4+r()*1.3;return [s*cos(a),s*sin(a),c,r.range(.6,.92)]})
 const P=V.map(([a,b,c])=>{const X=a*ct-b*st,Y0=a*st+b*ct,Y=Y0*cu-c*su,Z=Y0*su+c*cu;let f=1.04;for(const [i,j,l,d] of cuts){const w=X*i+Y*j+Z*l;if(w*f>d)f=d/w}f*=.985+r()*.03;return [x+X*rx*f,y+Y*ry*f,z+Z*rz*f]}),q=chip(r,1,.25)
 k.one(()=>{for(const t of tri){const p=t.map(i=>P[i]),c=[0,1,2].map(a=>(p[0][a]+p[1][a]+p[2][a])/3),h=(c[2]-z)/rz,g=.82+.36*vn(c[0]*2.3+seed,c[1]*2.3+c[2]*1.9);k.face(p,{uv:p.map(a=>q((a[0]*.9+a[1]*.4+9)%1,(a[2]*.6+a[1]*.3+9)%.25)),tint:shade(h+.5*(vn(c[0]*3.1,c[1]*3.1+seed)-.5)<mud?'#6b4c2e':'#8f8677',g)})}})
}

// Blocks at the foot of the slope that was cut for the South Wing, as they lie in the photograph of 1958. The North Wing took their place.
function boulders(k){
 const r=rng(1958);for(let i=0;i<46;i++){const x=r.range(56,77),y=mix(-20,24,Math.pow(r(),.8)),q=r()<.3?r.range(.9,1.9):r.range(.3,.8);k.piece({birth:.1+.8*r()},()=>rock(k,x,y,hillside(x,y)+q*.12,q*r.range(1,1.5),q*r.range(.9,1.2),q*r.range(.55,.85),1958+i,q>.8&&k.detail>.6?2:1))}
}
// ---------------------------------------------------------------- the old boundary walls, gate and steps from the street
// Everything drawn in fn takes its turn between a and b, ordered by key (0-1).
const turn=(k,[a,b],key,fn)=>{const o=k.auto;k.auto=(x,y,z)=>mix(a,b,sat(key(x,y,z)));fn();k.auto=o}
const upward=(x,y,z)=>(z-.5)/10
// The walls share one kit: LEFT stayed until the 1980s, STREETSIDE until the new front of the 1950s, RIGHT until the yard of 1931.
const LEFT=[.01,.32],STREETSIDE=[.42,.63],RIGHT=[.72,.9]
const TOPLINE=[[-44.6,9.9],[-19,9.9],[-10.7,9.1],[-3.7,8.6],[11.5,7.95],[28.7,7.3],[36.4,7.15]],copeAt=x=>steps(TOPLINE,x)
const meet=(a,b,c,d)=>{const r=[b[0]-a[0],b[1]-a[1]],s=[d[0]-c[0],d[1]-c[1]],q=r[0]*s[1]-r[1]*s[0],t=((c[0]-a[0])*s[1]-(c[1]-a[1])*s[0])/q;return [a[0]+r[0]*t,a[1]+r[1]*t]}
// Lower edge of the white stair parapet of the 1950s; the stones under it were left standing.
const STAIRBAND=[[3.8,6.9],[7.68,6.87],[11.55,4.93],[17.3,4.75],[21.6,3.4],[24.4,3.32]],keeps=(x,z)=>x<3.8||x<24.4&&z<steps(STAIRBAND,x)-.02
const pave=(x,y)=>hillside(x,y-.35)
// Where the steps come out: the jambs are the corners between the street wall and the side walls of the flight.
const GATEX=[STEPS.w0,STEPS.w1].map(u=>garden(u,lotV(u))[0])
// Left-hand return beside the side road, up to where the slope is as high as the garden.
const WRET=(()=>{const P=off([[-29,4.43],[-35.5,3.4],[-42.3,-6.9],[-50,-18],kerbAt(-43.79)],-.12),n=P.length;P[n-1]=meet(P[n-2],P[n-1],STREET[0],STREET[1]);return P})()
const CORNER=WRET.at(-1)
const REAR=off([[-26,4.9],[-16.5,6.4],[-8.5,11.2],[4,11.2],[6.7,8.3],[15,-.6],[22.6,-5.64]],-.12) // cut into the hill behind the house
const RRET=(()=>{const P=off([kerbAt(36),[36.3,-36],[33.2,-20],[29.4,-11.4]],-.12);P[0]=meet(P[0],P[1],STREET[4],STREET[5]);P.splice(2,0,meet(P[1],P[2],[31.5,-39.3],[42.5,-20]));return P})()
// Runs fn in the wall frame of every straight stretch of the street line between two x; X turns local x into site x.
const onStreet=(k,x0,x1,fn)=>{const xs=[x0,...STREET.map(p=>p[0]).filter(x=>x>x0+.05&&x<x1-.05),x1];for(let i=0;i<xs.length-1;i++){const a=xs[i],b=xs[i+1];k.side(a,streetY(a),b,streetY(b),0,L=>fn(L,x=>a+(b-a)*x/L,a,b))}}
// Cement coping in lengths along a line of [x,y,z].
const cope=(k,P,prof,len=2.4)=>{for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],n=max(1,round(hypot(b[0]-a[0],b[1]-a[1])/len)),m=t=>a.map((v,q)=>mix(v,b[q],t));for(let j=0;j<n;j++)k.piece({},()=>ribbon(k,[m(j/n+(j?.0015:0)),m((j+1)/n)],prof))}}
// Terrace parapet of pierced cement between moulded piers, on a plinth whose back closes the wall top. Frame: outer face y 0.
// xs are the pier places, z(x) the coping line, inner(x) the level of the garden behind.
function terraceParapet(k,xs,z,inner,{deep=.53,urns=1,skip=[],low=.3,pitch=.27}={}){
 for(let i=0;i<xs.length-1;i++){const a=xs[i],b=xs[i+1],t=min(z(a),z(b))-.085-.62
  k.piece({},()=>{k.use('stucco','#b9b0a0',()=>k.box(a,-.08,min(inner(a),inner(b))-low,b,deep,t,''))});k.piece({},()=>k.use('limewash',PALE,()=>pierced(k,a+.17,b-.17,t,{t:.16,pitch})))}
 xs.forEach((x,i)=>{if(skip.includes(i))return;const q=min(z(x),...[xs[i-1],xs[i+1]].filter(v=>v!==undefined).map(v=>min(z(v),z(x)))),h=.62+.085+.13+(z(x)-q);k.piece({},()=>{k.use('limewash',PALE,()=>pier(k,x,.09,q-.705,h,.34));if(i%urns===0)k.use('limewash','#cfc8b8',()=>urn(k,x,.09,q-.705+h-.005,.72))})})
}
// Buttress of dressed stone leaning on the wall, w wide, d deep at the foot.
function buttress(k,x,z0,z1,seed,{w=.95,d=.5}={}){
 const r=rng(seed);k.use('granite',GRAN[1],()=>{for(let z=z0-.4;z<z1-.05;){const h=min(z1-z,r.range(.34,.46)),e=t=>-mix(d,.1,sat((t-z0)/(z1-z0))),split=r()<.5?r.range(.38,.6)*w:0,q=[0,...split?[split]:[],w]
  k.piece({style:'grow'},()=>{for(let i=0;i<q.length-1;i++){const a=x-w/2+q[i]+.006,b=x-w/2+q[i+1]-.006,f=chip(r,b-a,h),t=shade(GRAN[floor(r()*7)],.9+r()*.25),y0=e(z)-r()*.02,y1=e(z+h)-r()*.02,uv=[[0,0],[b-a,0],[b-a,h],[0,h]].map(p=>f(...p));k.face([[a,y0,z+.006],[b,y0,z+.006],[b,y1,z+h-.006],[a,y1,z+h-.006]],{uv,tint:t})
    if(i===0)k.face([[a,.02,z],[a,y0,z],[a,y1,z+h],[a,.02,z+h]],{tint:t,uv:[f(0,0),f(.5,0),f(.5,h),f(0,h)]});if(i===q.length-2)k.face([[b,y0,z],[b,.02,z],[b,.02,z+h],[b,y1,z+h]],{tint:t,uv:[f(0,0),f(.5,0),f(.5,h),f(0,h)]})}});z+=h}
  k.piece({},()=>dressed(k,x-w/2-.04,-.2,z1-.01,x+w/2+.04,.02,z1+.11,r,{skip:'k'}))})
}
function oldWalls(k,signs){
 const lift=z=>sat((z-.5)/10),tier=(x,z)=>mix(...(keeps(x,z)?LEFT:STREETSIDE),lift(z))
 // ---- street wall: rough squared granite, its parapet of stone near the house and of pierced cement along the garden
 const stoneTop=x=>x<-3.7?copeAt(x)-.02:copeAt(x)-.8
 let n=0;onStreet(k,CORNER[0],-3.7,(L,X)=>masonry(k,L,x=>pave(X(x),streetY(X(x))),x=>stoneTop(X(x)),{seed:101+n++,h:[.36,.54],w:[.5,1.2],rough:.036,wild:.5,born:(x,z)=>tier(X(x),z)}))
 // damp below the coping and at the foot; the drain at x 12 has left a dark streak with lime beside it
 const weather=(x,z)=>{const t=stoneTop(x)-z,f=z-pave(x,streetY(x)),d=x-12.02;return (1-.22*sat(1-t/1.5)*(.4+.9*vn(x*1.3,z*.35)))*(1-.16*sat(1-f/.7))*(.86+.3*vn(x*.55+7,z*.8))*(abs(d)<.2?.5:d<0&&d>-.65?1.5:d>0&&d<.45?1.2:1)}
 for(const [x0,x1] of [[-3.7,GATEX[0]],[GATEX[1],RRET[0][0]]])onStreet(k,x0,x1,(L,X)=>rubble(k,L,x=>pave(X(x),streetY(X(x))),x=>stoneTop(X(x)),{seed:131+n++,born:(x,z)=>tier(X(x),z),cut:x=>X(x)<24.4?steps(STAIRBAND,X(x)):0,tone:(x,z)=>weather(X(x),z)}))
 const lawnAt=x=>lawn(vOf(x,streetY(x)+.5)),line=(a,b,z,o=0)=>{const xs=[a,...STREET.map(p=>p[0]).filter(x=>x>a&&x<b),b];return xs.map(x=>[x,streetY(x)+o,z(x)])}
 turn(k,LEFT,upward,()=>{
  // back of the stone parapet, as the garden sees it
  const Q=line(CORNER[0]+.3,-3.7,()=>0,.525).reverse();for(let i=0;i<Q.length-1;i++){const a=Q[i],b=Q[i+1];k.side(a[0],a[1],b[0],b[1],0,L=>{const X=x=>mix(a[0],b[0],x/L);masonry(k,L,x=>lawnAt(X(x))+.15,x=>copeAt(X(x))-.02,{seed:140+i,h:[.3,.42],w:[.45,1],rough:.02})})}
  const TL=TOPLINE.filter(p=>p[0]>CORNER[0]&&p[0]<-3.7).map(p=>p[0]),xs=[CORNER[0],...new Set([...TL,...STREET.map(p=>p[0]).filter(x=>x>CORNER[0]&&x<-3.7)]),-3.7].sort((a,b)=>a-b)
  k.use('stucco','#aaa292',()=>cope(k,xs.map(x=>[x,streetY(x),copeAt(x)]),COPE(.53)))
  onStreet(k,-3.7,11.5,(L,X)=>terraceParapet(k,[0,1,2,3,4,5].map(i=>L*i/5).slice(0,3),x=>copeAt(X(x)),x=>lawnAt(X(x))))
  for(const [x,top] of [[-36,8.2],[-24.9,8.3],[-10.6,7.3],[-.6,6.6]])k.frame(x,streetY(x),0,atan2(streetY(x+.5)-streetY(x-.5),1)*DEG,()=>buttress(k,0,pave(x,streetY(x)),top,floor(x*7+400)))
 })
 turn(k,STREETSIDE,upward,()=>{
  onStreet(k,-3.7,11.5,(L,X)=>terraceParapet(k,[2,3,4,5].map(i=>L*i/5),x=>copeAt(X(x)),x=>lawnAt(X(x)),{skip:[0]}))
  onStreet(k,11.5,GATEX[0]-.58,(L,X)=>terraceParapet(k,[0,1,2,3,4,5,6].map(i=>L*i/6),x=>copeAt(X(x)),x=>lawnAt(X(x)),{skip:[0,6]}))
  k.frame(19.5,streetY(19.5),0,-1.1,()=>buttress(k,0,1.5,5.4,77))
 })
 // weep pipes in two rows and iron downpipes
 k.fine(()=>onStreet(k,CORNER[0],28,(L,X)=>{for(let x=.9;x<L-.5;x+=2.35)for(const [q,dz] of [[0,1.25],[1.1,3.3]]){const X0=X(x+q),z=pave(X0,streetY(X0))+dz;if(x+q<L-.3&&z<stoneTop(X0)-1.2)k.piece({birth:tier(X0,z)+.004},()=>weep(k,x+q,z))}}))
 for(const x of [-29.5,-15.2,-5.4,11.95,23.6])onStreet(k,x-.4,x+.4,()=>{const z0=pave(x,streetY(x)),z1=x>11&&x<12?4.75:stoneTop(x)-.35;k.piece({birth:mix(...(x<12?LEFT:STREETSIDE),.9)},()=>k.use('iron','#4b463f',()=>{k.tube([[.4,.05,z1],[.4,-.07,z1],[.4,-.1,z1-.12],[.4,-.1,z0+.25],[.4,-.2,z0+.1]],.048,7);for(let z=z0+.7;z<z1;z+=1.5){k.cylinder(.4,-.1,z,z+.05,.062,.062,8);k.box(.33,-.1,z+.01,.47,.02,z+.04,'k')}}))})
 // ---- return along the side road, wall cut into the hill behind the house, return on the right
 const garden=(x,y)=>lawn(vOf(x,y)),born=B=>(x,y,z)=>mix(...B,lift(z)),cross=near(DRIVE,DS,-46.3,-24.9)[1]
 const nearGate=meet(WRET[3],WRET[4],driveAt(WEST-.4),driveAt(WEST+.4)),wd=unit(WRET[3],WRET[4]),gap=2.55,g0=[nearGate[0]-wd[0]*gap,nearGate[1]-wd[1]*gap],g1=[nearGate[0]+wd[0]*gap,nearGate[1]+wd[1]*gap]
 for(const [P,s] of [[[...WRET.slice(0,4),g0],150],[[g1,CORNER],160]]){
  wallAlong(k,P,hillside,()=>9.85,{seed:s,born:born(LEFT),h:[.4,.56],w:[.6,1.3]});const B=off(P,.52).reverse();turn(k,LEFT,upward,()=>{wallAlong(k,B,()=>9.1,()=>9.85,{seed:s+5,h:[.32,.42],w:[.5,1.1],rough:.02});k.use('stucco','#aaa292',()=>cope(k,P.map(p=>[...p,9.87]),COPE(.52)))})
 }
 // the wall is cut at a slant by the drive: its inner face shows beside the lower pier
 {const h=HALF-.12;let s=WEST;while(s<WEST+4&&!inside(TERR,...driveAt(s,-HALF-.05)))s+=.05;const a=driveAt(s+.05,-h).slice(0,2),b=[g1[0]-wd[1]*.5,g1[1]+wd[0]*.5];wallAlong(k,[a,b],(x,y)=>zDrive(x,y)+.05,()=>9.12,{seed:167,born:born(LEFT),h:[.4,.56],w:[.5,1.1]})}
 // gateway where the drive passes through: two tall piers with ball tops
 turn(k,LEFT,upward,()=>{for(const g of [g0,g1])k.frame(g[0],g[1],0,atan2(wd[1],wd[0])*DEG,()=>gatePier(k,0,.26,3.8,10.55,.78,211+g[0]))})
 wallAlong(k,REAR.slice(0,5),()=>8.9,(x,y)=>max(9.15,hillside(x,y+.6)+.12),{seed:170,born:born(LEFT),h:[.42,.6],w:[.6,1.4]});wallAlong(k,REAR.slice(4),()=>8.6,(x,y)=>max(9.1,hillside(x+.4,y+.6)+.12),{seed:175,born:born(RIGHT),h:[.42,.6],w:[.6,1.4]})
 for(const [P,B] of [[REAR.slice(0,5),LEFT],[REAR.slice(4),RIGHT]])turn(k,B,upward,()=>k.use('stucco','#a39b8b',()=>{const S=lengths(P);for(let s=0;s<S.at(-1)-.4;s+=2.2){const a=along(P,S,s),b=along(P,S,min(S.at(-1),s+2.2)),z=q=>max(9.17,hillside(q[0],q[1]+.6)+.14);k.piece({},()=>ribbon(k,[[a[0],a[1],z(a)],[b[0],b[1],z(b)]],COPE(.4)))}}))
 // low rubble wall between the cut and the parapet on the right, where the lawn meets the slope
 {const P=even([REAR.at(-1),RRET.at(-1)],2.3),up=(x,y)=>max(garden(x,y),hillside(x+.5,y+.6))+.16;wallAlong(k,P,(x,y)=>garden(x,y)-.25,up,{seed:178,born:born(RIGHT),h:[.26,.38],w:[.4,.95],rough:.04});turn(k,RIGHT,upward,()=>k.use('stucco','#a39b8b',()=>cope(k,P.map(p=>[...p,up(...p)]),COPE(.36),2.3)))}
 for(const [P,B,s] of [[RRET.slice(0,3),STREETSIDE,180],[RRET.slice(2),RIGHT,185]])wallAlong(k,P,(x,y)=>hillside(x+.3,y),(x,y)=>garden(x,y)+.22,{seed:s,born:born(B)}) // the far part went when the yard was dug
 for(let i=0;i<RRET.length-1;i++)turn(k,i<2?STREETSIDE:RIGHT,upward,()=>{{const a=RRET[i],b=RRET[i+1];k.side(...a,...b,0,L=>{const m=max(2,round(L/3)),X=x=>garden(mix(a[0],b[0],x/L),mix(a[1],b[1],x/L));terraceParapet(k,Array.from({length:m+1},(_,j)=>L*j/m),x=>X(x)+.95,X,{deep:.42,skip:i?[0]:[],urns:2,pitch:.36})})}})
 // ---- low field wall in front of the wooded slope on the right
 onStreet(k,RRET[0][0]+.25,78.25,(L,X)=>{masonry(k,L,x=>pave(X(x),streetY(X(x))),x=>pave(X(x),streetY(X(x)))+1.02+.05*sin(X(x)*.7),{seed:190,h:[.26,.38],w:[.35,.9],rough:.05,born:(x,z)=>mix(...STREETSIDE,.3*sat(z/3)+.1*X(x)/80)});k.side(L,.42,0,.42,0,()=>masonry(k,L,x=>pave(X(L-x),-48),x=>pave(X(L-x),-48)+1.02+.05*sin(X(L-x)*.7),{seed:191,h:[.5,.56],w:[.8,1.7],rough:.05,born:()=>mix(...STREETSIDE,.3)}))
  const r=rng(9);for(let x=0;x<L-.2;){const l=min(L-x,r.range(.5,1));const z=pave(X(x+l/2),-48)+1.02+.05*sin(X(x+l/2)*.7);k.piece({birth:mix(...STREETSIDE,.45)},()=>dressed(k,x+.01,-.04,z-.03,x+l-.01,.46,z+.09+r()*.04,r,{skip:''}));x+=l}})
 turn(k,STREETSIDE,upward,()=>gateway(k,signs));cutting(k)
}
// Square pier of dressed granite with a moulded cap; ball or bare top.
function gatePier(k,x,y,z0,z1,w,seed,{ball=true}={}){
 const r=rng(seed),a=w/2;for(let z=z0-.3;z<z1-.42;){const h=min(z1-.4-z,r.range(.36,.44));k.piece({style:'grow'},()=>dressed(k,x-a-.012*r(),y-a-.012*r(),z+.004,x+a+.012*r(),y+a+.012*r(),z+h-.004,r,{skip:'bt'}));z+=h}
 k.piece({},()=>k.use('granite','#a69d8d',()=>{for(const [e,b,t] of [[.02,-.4,-.32],[.09,-.32,-.2],[.05,-.2,-.12],[-.08,-.12,-.05]])k.box(x-a-e,y-a-e,z1+b,x+a+e,y+a+e,z1+t,'');if(ball)k.lathe([[.1,-.05],[.1,0],[.07,.03],[.13,.09],[.19,.2],[.2,.28],[.17,.38],[.1,.45],[0,.475]],x,y,z1,12)}))
}
// Name boards, iron gates, piers with gas lanterns, and the flight of granite steps up to the garden.
function gateway(k,signs){
 const front=fn=>k.frame(GATEX[0],streetY(GATEX[0]),0,-1.115,fn),wide=GATEX[1]-GATEX[0],P=[[-.06,.66],[wide-.66,wide+.06]]
 front(()=>{
  P.forEach(([a,b],i)=>{gatePier(k,(a+b)/2,.24,1,4.22,b-a,300+i,{ball:false});k.piece({birth:mix(...STREETSIDE,.8)},()=>lantern(k,(a+b)/2,.24,4.24,1.25));lampAt(k,k.at((a+b)/2,.24,4.55),.8,9,2.66)})
  // leaves folded back against the street wall
  for(const s of [-1,1]){const x=s<0?.03:wide-.03;k.piece({birth:mix(...STREETSIDE,.9)},()=>k.frame(x,-.17,1.32,0,()=>ironLeaf(k,s,s<0?1.95:.72,2.3)))}
  // boards: gold characters on black lacquer, read from the top, and an enamelled plate
  const cn=signs.text('香江養和園',{font:'serif',weight:700,size:150,colour:'#d8b25a',vertical:true,gap:.12,padX:.12,padY:.08}),en=signs.text('YEUNG WO\nNURSING HOME',{font:'roman',size:90,weight:700,colour:'#20303a',back:'#d9d3c2',border:.02,padX:.16,padY:.3,align:'center'})
  k.piece({birth:mix(...STREETSIDE,.95)},()=>{const h=2.05,w=h*cn.aspect,x=.38-w/2;k.use('varnish','#1c1815',()=>k.box(x-.04,-.175,1.78,x+w+.04,-.13,1.86+h,''));k.sign(cn,x,1.82,w,h,{y:-.182,depth:.014,edge:'#8b6a26'})})
  k.piece({birth:mix(...STREETSIDE,.95)},()=>{const w=.58,h=w/en.aspect,x=wide-.38-w/2;k.use('paint','#2c3b42',()=>k.box(x-.02,-.158,2.78,x+w+.02,-.13,2.82+h,''));k.sign(en,x,2.8,w,h,{y:-.164})})
 })
 // ---- the well of the steps, in garden coordinates (x = u, y = -v)
 k.frame(OLD.x,OLD.y,0,OLD.deg,()=>{
  const {u0,u1,w0,w1,v,n,run,rise,top,foot}=STEPS,r=rng(61),born=(x,z)=>mix(...STREETSIDE,sat(z/9)),low=x=>max(.6,treadZ(x)-.5)
  // side walls with their pierced parapets
  const vl=lotV(w0),vr=lotV(w1);k.side(w0,-vl,w0,-v,0,L=>masonry(k,L,x=>low(vl-x),x=>lawn(vl-x)-.05,{seed:311,born}));k.side(w1,-v,w1,-vr,0,L=>masonry(k,L,x=>low(v+x),x=>lawn(v+x)-.05,{seed:312,born}))
  // pierced parapets along the deep part, a low coping round the head so that the garden lies open
  const V=[39.3,40.5];k.side(w0,-vl,w0,-V[0],0,L=>terraceParapet(k,[.7,(L+.6)/2,L-.17],x=>lawn(vl-x)+.95,x=>lawn(vl-x),{deep:.42,low:.12,skip:[0]}));k.side(w1,-V[1],w1,-vr,0,L=>terraceParapet(k,[.17,L*.34,L*.67,L-.2],x=>lawn(V[1]+x)+.95,x=>lawn(V[1]+x),{deep:.42,low:.12}))
  k.use('stucco','#b9b0a0',()=>{for(const [a,b] of [[[w0,-V[0]-.02],[w0,-v-.05]],[[w1,-v-.05],[w1,-V[1]+.02]]])cope(k,[a,b].map(p=>[...p,lawn(-p[1])-.075]),COPE(.34),1.7)})
  // steps of split granite, each of two or three stones
  for(let i=0;i<n;i++){const z=top-i*rise+(i?0:.034),a=i?v+(i-1)*run:v-.42,b=v+i*run,q=[u0,u0+(u1-u0)*r.range(.34,.62),u1];if(i&&r()<.4)q.splice(2,0,q[1]+(u1-q[1])*.55)
   k.piece({birth:born(0,z)+.02,style:'grow'},()=>{for(let j=0;j<q.length-1;j++)dressed(k,q[j]+.003,-b-.012,z-rise-.06,q[j+1]-.003,-a+.03,z-r()*.006,r,{skip:'bk'})})}
  // stepped cheeks with flower pots, and a handrail of iron pipe on each side
  for(const [a,b,s] of [[w0+.015,u0,1],[u1,w1-.015,-1]]){for(let i=0;i<6;i++){const m=[0,5,10,15,20,25,30][i+1],V0=v+(m-5)*run,V1=v+m*run,z=top-(m-5)*rise+(i?.12:.02);k.piece({birth:born(0,z)+.03,style:'grow'},()=>{k.use('stucco','#b3aa99',()=>k.box(a,-V1,z-5*rise-.5,b,-V0,z-.07,'bk'));k.use('limewash','#c9c1b0',()=>k.box(a-(s<0?.03:0),-V1-.03,z-.07,b+(s>0?.03:0),-V0,z,'b'))})}
   const x=s>0?u0-.05:u1+.05,Z=q=>treadZ(q)+.98;k.piece({birth:born(0,8)},()=>k.use('iron',IRON,()=>{k.tube([[x,-v-1.62,Z(v+1.7)-.12],[x,-v-1.7,Z(v+1.7)],[x,-(v+7.1),Z(v+7.1)],[x,-(v+7.25),Z(v+7.1)-.1]],.024,7);for(let q=v+1.8;q<v+7.2;q+=1.3)k.tube([[x,-q,Z(q)-.9],[x,-q,Z(q)]],.017,5)}))}
  // landing at the street: granite setts running out to the pavement
  k.piece({birth:mix(...STREETSIDE,.05)},()=>k.use('granite',GRAN[2],()=>{const z=(u,v)=>{const [x,y]=garden(u,v);return max(foot,pave(x,y+.3)+.012)},q=[[w0,lotV(w0)],[w1,lotV(w1)],[w1,STEPS.end-.02],[w0,STEPS.end-.02]];k.face(q.map(([u,v],i)=>[u,-v,i<2?z(u,v):foot]));k.face([[w0,-lotV(w0),.76],[w1,-lotV(w1),.76],[w1,-lotV(w1),z(w1,lotV(w1))],[w0,-lotV(w0),z(w0,lotV(w0))]])}))
 })
 // the parapet round the garden ends in two taller piers with gas lanterns, one at each side of the well
 for(const [x,y,q] of [[GATEX[0]-.55,streetY(GATEX[0])+.22,-23],[GATEX[1]+.4,streetY(GATEX[1])+.31,0]]){const z=6.2;k.piece({birth:mix(...STREETSIDE,.75)},()=>k.frame(x,y,0,q,()=>{k.use('limewash',PALE,()=>{k.box(-.27,-.27,6.2,.27,.27,z+.25,'');pier(k,0,0,z+.25,1.15,.42)});lantern(k,0,0,z+1.41,1.15)}));lampAt(k,k.at(x,y,z+1.72),.75,9,2.66)}
}
const GASLIGHT=[1,.76,.42],BULB=[1,.84,.6]
// A lamp that burned gas until about 1936 and electricity afterwards; end is the phase in which it is taken down.
// One mantle lights the ground round its own post and no more, so that the house stays the brightest thing in the garden.
const lampAt=(k,at,power,radius,end)=>{power*=.24;radius*=.8;k.lights.push({at,colour:GASLIGHT,power,radius,from:-1,to:min(end,2.15)});if(end>2.15)k.lights.push({at,colour:BULB,power:power*1.2,radius,from:2.15,to:end})}
// One leaf of the iron gate, w wide and h high, hinged at x 0 and folded towards s.
function ironLeaf(k,s,w,h){
 const X=x=>s*x,bar=(x0,x1,z0,z1,t=.02)=>k.box(X(x0),-t,z0,X(x1),t,z1,'');k.use('iron','#26302c',()=>{
  bar(0,.05,-.02,h,.025);bar(w-.045,w,0,h,.022);for(const z of [.05,.78,h-.42,h-.12])bar(.05,w-.045,z,z+.04)
  k.fine(()=>{const n=15;for(let i=1;i<n;i++){const x=w*i/n,t=h-.12+.16*(1-abs(i/n-.5)*1.4);k.box(X(x)-.0085,-.0085,.8,X(x)+.0085,.0085,t,'b');k.lathe([[.0085,0],[.026,.035],[.012,.08],[0,.13]],X(x),0,t,5);if(i<n-1){const c=X(x+w/n/2),a=[];for(let j=0;j<=8;j++){const q=j/8*2*PI;a.push([c+cos(q)*w/n*.4,0,h-.25+sin(q)*w/n*.55])}k.tube(a,.007,4)}}
   // dog bars and scrolls in the lower panel
   for(let i=0;i<4;i++){const c=.05+(w-.095)*(i+.5)/4;for(const m of [-1,1]){const a=[];for(let j=0;j<=14;j++){const q=j/14*2.6*PI,g=.19*(1-j/19);a.push([X(c)+m*(cos(q)*g*.9),0,.43+sin(q)*g*1.35])}k.tube(a,.0085,4)}k.box(X(c)-.01,-.01,.09,X(c)+.01,.01,.78,'tb')}})
  for(const z of [.35,1.7])k.box(X(-.09),-.03,z,X(.06),.03,z+.07,'')})
}
// The carriage drive climbs through a cutting: rough walls on both sides, a panelled parapet towards the garden, a kerb.
function cutting(k){
 const end=DS.at(-1),start=d=>{let s=WEST-3;while(s<WEST+4&&!inside(TERR,...driveAt(s,d*(HALF+.05))))s+=.05;return s+.05},sides=[[1,range(start(1),end+.1,.9)],[-1,range(start(-1),end+.1,.9).reverse()]],born=(x,y,z)=>mix(...LEFT,sat((z-3)/7))
 for(const [s,list] of sides){const P=list.map(q=>driveAt(q,s*(HALF-.12))).map(p=>p.slice(0,2)),z=(x,y)=>zDrive(x,y)
  // straight stretches are laid as one wall so that the courses run through
  const keep=P.filter((p,i)=>{if(!i||i===P.length-1)return true;const a=unit(P[i-1],p),b=unit(p,P[i+1]);return abs(a[0]*b[1]-a[1]*b[0])>.01})
  wallAlong(k,keep,(x,y)=>z(x,y)+.1,(x,y)=>max(8.86,z(x,y)+.12),{seed:s>0?220:240,born,h:[.34,.48],w:[.5,1.1]})
  turn(k,LEFT,(x,y,z)=>(z-3)/7+.1,()=>k.use('stucco','#aea594',()=>{const S=lengths(keep);for(let q=0;q<S.at(-1)-.3;q+=2.05){const a=along(keep,S,q),b=along(keep,S,min(S.at(-1),q+2.05)),A=max(8.86,z(...a)+.12),B=max(8.86,z(...b)+.12);if(s>0){const L=hypot(b[0]-a[0],b[1]-a[1]);if(L<.3)continue;k.side(a[0],a[1],b[0],b[1],0,()=>k.piece({},()=>parapetPanel(k,L,A,B)))}else k.piece({},()=>ribbon(k,[[a[0],a[1],A],[b[0],b[1],B]],COPE(.36)))}}))
 }
 // granite channel along both edges of the drive
 k.fine(()=>{const r=rng(12);for(const s of [-1,1])for(let q=.4;q<end-.3;q+=1.02){const a=driveAt(q,s*(HALF-.2)),b=driveAt(min(end,q+1.0),s*(HALF-.2)),d=unit(a,b);if(abs(q-WEST)<.4)continue;k.piece({birth:mix(...LEFT,.1)},()=>k.frame(a[0],a[1],0,atan2(d[1],d[0])*DEG,()=>{const z=zDrive(...a),z2=zDrive(...b);k.one(()=>k.use('granite',GRAN[4],()=>{const w=.1,e=s>0?-w:w,side=[[0,e,z-.05],[1,e,z2-.05],[1,e,z2+.03],[0,e,z+.03]];k.face([[0,-w,z+.03],[1,-w,z2+.03],[1,w,z2+.03],[0,w,z+.03]],{tint:shade(GRAN[floor(r()*7)],1.05)});k.face(s>0?side:side.reverse())}))}))}})
}
const range=(a,b,d)=>{const n=max(1,ceil((b-a)/d));return Array.from({length:n+1},(_,i)=>a+(b-a)*i/n)}
// Solid cement parapet L long with a sunk panel, dado and coping; z at its two ends.
function parapetPanel(k,L,z0,z1){
 const h=.74,t=.2,Z=(x,q)=>mix(z0,z1,x/L)+q,F=(x0,x1,a,b,y)=>k.face(y>t/2?[[x1,y,Z(x1,a)],[x0,y,Z(x0,a)],[x0,y,Z(x0,b)],[x1,y,Z(x1,b)]]:[[x0,y,Z(x0,a)],[x1,y,Z(x1,a)],[x1,y,Z(x1,b)],[x0,y,Z(x0,b)]])
 for(const [y,q] of [[0,.025],[t,t-.025]]){const f=(a,b,c,d,w=y)=>F(a,b,c,d,w);f(0,L,-.1,.12);f(0,.14,.12,h);f(L-.14,L,.12,h);f(.14,L-.14,h-.1,h);f(.14,L-.14,.12,h-.1,q)}
 ribbon(k,[[0,0,Z(0,h)],[L,0,Z(L,h)]],[[-t-.04,0],[.04,0],[.055,.03],[.045,.07],[0,.085],[-t,.085],[-t-.045,.07],[-t-.055,.03],[-t-.04,0]])
}
// ---------------------------------------------------------------- the pleasure garden as it was in 1922
// The garden kits are staged in three bands: STAY is left until the garden is built over, YARDSIDE goes when the yard is dug
// in 1931, FIRST belongs to 1922 only.
const STAY=[.01,.32],YARDSIDE=[.42,.63],FIRST=[.72,.9]
const blend=(a,b,t)=>{const p=tone(a),q=tone(b);return [0,1,2].map(i=>mix(p[i],q[i],sat(t)))}
// Gives the corners of the face made last their own colours, for stains that fade out.
const stain=(k,T)=>{const b=k.isFine?k.fineB:k.solid,s=b.n-T.length;T.forEach((t,i)=>{for(let q=0;q<3;q++)b.tint[(s+i)*4+q]=t[q]})}
const old22=(k,fn)=>k.frame(OLD.x,OLD.y,0,OLD.deg,fn) // garden coordinates: x = u, y = -v
const lv22=(u,v)=>z22(...garden(u,-v)),lv31=(u,v)=>z31(...garden(u,-v)) // level under a point of that frame
// Turned body with smooth mouldings and a colour for every point, col(angle,height).
function turned(k,prof,x,y,z,n,col){
 const m=prof.length-1,seg=[],V=[0];for(let j=0;j<m;j++){const [r0,h0]=prof[j],[r1,h1]=prof[j+1],l=hypot(h1-h0,r0-r1)||1;seg.push([(h1-h0)/l,(r0-r1)/l]);V.push(V[j]+l)}
 const join=(a,b)=>{if(!b||a[0]*b[0]+a[1]*b[1]<.72)return a;const p=a[0]+b[0],q=a[1]+b[1],l=hypot(p,q);return [p/l,q/l]},R=max(...prof.map(p=>p[0]))
 k.one(()=>{for(let s=0;s<m;s++){const n0=join(seg[s],seg[s-1]),n1=join(seg[s],seg[s+1]);for(let i=0;i<n;i++){const a=i/n*2*PI,b=(i+1)/n*2*PI,p=(q,j)=>[x+cos(q)*prof[j][0],y+sin(q)*prof[j][0],z+prof[j][1]],N=(q,v)=>[cos(q)*v[0],sin(q)*v[0],v[1]]
  k.face([p(a,s),p(b,s),p(b,s+1),p(a,s+1)],{normals:[N(a,n0),N(b,n0),N(b,n1),N(a,n1)],uv:[[a*R,V[s]],[b*R,V[s]],[b*R,V[s+1]],[a*R,V[s+1]]]});if(col)stain(k,[col(a,prof[s][1],s),col(b,prof[s][1],s),col(b,prof[s+1][1],s+1),col(a,prof[s+1][1],s+1)])}}})
}
// A band of cross-sections along a line of points; offs run from right to left, z(i,j,x,y) is the height.
function strip(k,P,offs,z,{tint,len=0}={}){
 const n=P.length,O=offs.map(o=>off(P,o)),at=(i,j)=>{const [x,y]=O[j][i];return [x,y,z(i,j,x,y)]}
 for(let i=0;i<n-1;i++)k.piece({},()=>{for(let j=0;j<offs.length-1;j++){k.face([at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1)]);if(tint)stain(k,[tint(i,j),tint(i+1,j),tint(i+1,j+1),tint(i,j+1)])}})
}
// Points every d metres along a line.
const even=(P,d)=>{const Q=lengths(P),n=max(1,round(Q.at(-1)/d));return Array.from({length:n+1},(_,i)=>along(P,Q,Q.at(-1)*i/n).slice(0,2))}
// Low rounded cement kerb along a line; level is the ground beside it.
const kerb=(k,P,lv,{w=.14,h=.09,colour='#b7ae9c',mat='stucco',d=1.6}={})=>k.use(mat,colour,()=>{const Q=even(P,d);for(let i=0;i<Q.length-1;i++){const a=Q[i],b=Q[i+1],q=t=>mix(a[0],b[0],t),r=t=>mix(a[1],b[1],t);k.piece({},()=>ribbon(k,[[q(.004),r(.004),lv(...a)],[b[0],b[1],lv(...b)]],[[w/2,-.08],[w/2,h*.7],[w*.28,h],[-w*.28,h],[-w/2,h*.7],[-w/2,-.08]]))}})
const lens=(a,b,w,n=16,e=.75)=>{const d=unit(a,b),L=hypot(b[0]-a[0],b[1]-a[1]),P=[];for(const s of [-1,1])for(let i=0;i<n/2;i++){const t=(s<0?i:n/2-i)/(n/2),o=s*w/2*Math.pow(sin(PI*t),e);P.push([a[0]+d[0]*L*t-d[1]*o,a[1]+d[1]*L*t+d[0]*o])}return P}
// Shallow clay pan, .7 m across, as they stand all round the rim.
const PAN=[[.2,0],[.215,.025],[.325,.15],[.35,.155],[.365,.17],[.365,.2],[.335,.205],[.315,.175],[0,.18]]
function pan(k,x,y,z,s,c){k.one(()=>{const P=PAN.map(([r,h])=>[r*s,h*s]);k.use('rooftile',CLAY[c%5],()=>k.lathe(P.slice(0,8),x,y,z,14));k.use('ground','#3f3226',()=>k.lathe([[.318*s,.174*s],[.17*s,.19*s],[0,.195*s]],x,y,z,10))})}

// The great planter basin on the axis: apron of light and dark slabs, turned cement body on scroll brackets, wide rim.
const FPROF=[[3.13,-.12],[3.13,.09],[3.08,.125],[3.0,.13],[3.0,.2],[2.96,.225],[2.9,.24],[2.87,.275],[2.88,.31],[2.83,.35],[2.76,.41],[2.71,.49],[2.7,.57],[2.73,.64],[2.79,.7],[2.85,.725],[2.86,.745],[2.93,.75],[2.985,.775],[3.01,.82],[3.005,.87],[2.975,.91],[2.92,.935],[2.86,.94],[2.4,.945],[2.36,.93],[2.34,.9],[2.34,.55]]
const PANS=[-162,-138,-116,-95,-74,-52,-9,14,38,61,84,106,128,151] // degrees round the rim from the path; the side towards the house stays open
function fountain22(k){
 const r=rng(22);k.frame(FOUNT[0],FOUNT[1],Z22,OLD.deg,()=>{
  // apron: two rings of slabs, light and dark by turns
  const n=k.detail<.6?20:40,RR=[3.1,3.58,4.05];for(let q=0;q<2;q++)for(let i=0;i<n;i++){const a=i/n*2*PI+.0016,b=(i+1)/n*2*PI-.0016,A=RR[q]+.004,B=RR[q+1]-.004,m=(a+b)/2,z=.055+r()*.004,P=[[A,a],[B,a],[B,m],[B,b],[A,b],[A,m]].map(([q,t])=>[cos(t)*q,sin(t)*q,z]),lt=(i+q)%2
   k.piece({},()=>k.use(lt?'limewash':'stucco',lt?'#cfc7b4':'#6f695b',()=>k.face(P,{tint:shade(lt?'#cfc7b4':'#6f695b',.88+r()*.24)})))}
  k.piece({},()=>k.use('stucco','#a9a08d',()=>k.lathe([[4.17,-.12],[4.17,.05],[4.14,.075],[4.05,.075],[4.045,.0]],0,0,0,40)))
  k.use('stucco','#57524a',()=>k.piece({},()=>k.lathe([[4.06,.045],[3.0,.045]],0,0,0,40)))
  // body: pale lime with moss where the rim runs over
  const wet=a=>{let m=0;for(const [c,w,g] of [[-90,.15,.72],[-141,.09,.9],[-38,.07,.5],[10,.2,.6],[100,.14,.7],[172,.16,.6],[60,.08,.5]]){const d=Math.atan2(sin(a-c/DEG),cos(a-c/DEG));m=max(m,g*Math.exp(-d*d/(w*w)))}return m}
  const col=(a,h)=>{const c=blend('#d2c9b6','#8f8875',.75*vn(a*4+3,h*5)*sat(1.15-h)+.25*vn(a*13,h*9)),g=wet(a)*(.45+.75*vn(a*17,h*3))*(h<.94&&h>.2?1:.55),f=sat(1-h/.22)*.45;return blend(blend(c,'#3d3e2f',g),'#6e6d55',f)}
  k.piece({style:'grow'},()=>k.use('limewash','#d2c9b6',()=>turned(k,FPROF,0,0,0,k.detail<.6?32:80,k.detail<.6?null:col)))
  // eight scroll brackets under the rim
  for(let i=0;i<8;i++)k.piece({},()=>k.frame(0,0,0,i*45+3,()=>k.use('limewash',i%3?'#c6bda9':'#8b8673',()=>{const C=[[2.99,.13],[3.02,.17],[3.01,.23],[2.95,.29],[2.87,.36],[2.835,.46],[2.85,.56],[2.92,.64],[2.965,.69],[2.965,.745]],w=.105
   for(let j=0;j<C.length-1;j++){const [a,z]=C[j],[b,t]=C[j+1];k.face([[a,-w,z],[a,w,z],[b,w,t],[b,-w,t]]);k.face([[2.68,-w,z],[a,-w,z],[b,-w,t],[2.68,-w,t]]);k.face([[a,w,z],[2.68,w,z],[2.68,w,t],[b,w,t]])}
   for(const [x,z,q] of [[2.93,.655,.075],[2.965,.215,.062]]){k.tube([[x,-w-.018,z],[x,w+.018,z]],q,9);for(const s of [-1,1])k.face(Array.from({length:9},(_,i)=>{const a=s*i/9*2*PI;return [x+cos(a)*q,s*(w+.018),z-sin(a)*q]}))}})))
  // water, and in the middle a rockery with its iron jet
  k.piece({},()=>{for(let i=0;i<12;i++){const a=i/12*2*PI,b=(i+1)/12*2*PI;k.pane([[0,0,.62],[cos(a)*2.36,sin(a)*2.36,.62],[cos(b)*2.36,sin(b)*2.36,.62]],{type:'spandrel',tint:'#2a3428',seed:.4})}})
  k.piece({},()=>k.use('stucco','#4e5042',()=>k.lathe([[2.34,.5],[2.3,.45],[0,.45]],0,0,0,24)))
  for(let i=0;i<13;i++){const a=i*2.4,q=i<8?.95+.12*r():.45*r();k.piece({},()=>rock(k,cos(a)*q,sin(a)*q,.55+(i<8?0:.18),.3+r()*.12,.27+r()*.1,.24+r()*.14,40+i,1))}
  k.piece({},()=>k.use('ground','#43362a',()=>k.lathe([[.95,.6],[.6,.82],[0,.93]],0,0,0,12)));k.piece({},()=>k.use('iron','#3b403b',()=>{k.lathe([[.05,.85],[.03,.95],[.022,1.32],[.045,1.35],[.02,1.4],[.012,1.46],[0,1.46]],.12,.05,0,7)}))
  for(const d of PANS){const a=(d-90)/DEG;k.piece({},()=>pan(k,cos(a)*2.65,sin(a)*2.65,.94,.96+r()*.14,floor(r()*5)))}
  // the watering bucket left on the rim
  k.piece({},()=>k.frame(cos(-63/DEG)*2.72,sin(-63/DEG)*2.72,.945,20,()=>k.use('steel','#8d8f8a',()=>{k.lathe([[.125,0],[.165,.44],[.18,.445],[.18,.465],[.16,.465],[.13,.1],[0,.1]],0,0,0,16);k.lathe([[.158,.3],[.162,.3],[.166,.325],[.16,.325]],0,0,0,16);k.tube([[-.17,0,.44],[-.16,.02,.56],[-.1,.04,.66],[0,.05,.7],[.1,.04,.66],[.16,.02,.56],[.17,0,.44]],.007,5)})))
 })
}
// Straight cement path from the steps to the basin, between toothed stone edgings.
const PATH22=[[9.42,19.02],[9.54,20.6],[9.77,25.7],[10.0,34.3]].map(([u,v])=>[u,-v])
function path22(k){old22(k,()=>{
 const P=even(PATH22,k.detail<.6?1.6:.62),X=[-.5,-.3,0,.3,.5],Z=[.022,.045,.06,.045,.022],r=rng(5),lv=lv22
 k.use('stucco','#b3a994',()=>strip(k,P,X,(i,j,x,y)=>lv(x,y)+Z[j],{tint:(i,j)=>{const m=vn(i*.45,j*1.3)*.6+vn(i*1.7+3,j*2)*.4,e=abs(j-2)/2,c=i<2||i>P.length-3?.0:.25;return blend('#aca28d','#5a5646',sat((1-e*.6)*m*1.5+.04+c*(1-e)))}}))
 for(const s of [-1,1]){const E=off(P,s*.55),Q=lengths(E);k.fine(()=>{for(let q=.02;q<Q.at(-1)-.1;){const l=r.range(.11,.24),[x,y,dx,dy]=along(E,Q,q+l/2),w=r.range(.028,.05),z=lv(x,y);k.piece({},()=>k.frame(x,y,z,atan2(dy,dx)*DEG+(r()-.5)*4,()=>dressed(k,-l/2+.0015,s>0?-.03:-w,-.08,l/2-.0015,s>0?w:.03,.024+r()*.016,r,{tones:['#b1a793','#a59b87','#b9ae9a','#9d937f']})));q+=l}},.5)}
 // the pale joint that crosses the path
 k.use('limewash','#d8d1bf',()=>{const at=(x,y)=>[x,y,lv(x,y)];k.piece({},()=>strip(k,[[9.3,-26.72],[9.55,-26.86],[9.82,-26.9],[10.1,-26.87],[10.34,-26.74]],[-.035,.035],(i,j,x,y)=>at(x,y)[2]+[.03,.052,.068,.052,.03][i]))})
})}
const LENSES=[[[-1.2,-21.6],[7.35,-22.2],3.3],[[20.8,-20.9],[12.6,-21.6],2.9],[[-1,-28.2],[7.95,-28.9],2.7],[[20.5,-28],[12.65,-28.7],1.9]]
const HOUSEBEDS=[[[12.8,-9.4],[15.5,-9.5],[15.4,-11.5],[12.9,-11.2]],[[.5,-5.2],[4.6,-5.4],[4.4,-7.6],[.4,-7.3]]]
// Garden chair and table of cane, as on the tea terrace of the postcard.
function caneChair(k,x,y,z,deg){k.piece({pivot:[x,y,z]},()=>k.frame(x,y,z,deg,()=>k.use('bamboo','#a98d60',()=>{
 k.cylinder(0,0,0,.4,.23,.27,10,{caps:true});const n=9,q=i=>{const a=(-20+i/n*220)/DEG,t=1-abs(i/n-.5)*2;return [cos(a),sin(a),.62+.36*smooth(.15,.8,t)]};for(let i=0;i<n;i++){const a=q(i),b=q(i+1),R=.29,S=.34;k.face([[a[0]*R,a[1]*R,.36],[a[0]*S,a[1]*S,a[2]],[b[0]*S,b[1]*S,b[2]],[b[0]*R,b[1]*R,.36]]);k.face([[b[0]*(R+.02),b[1]*(R+.02),.3],[b[0]*(S+.025),b[1]*(S+.025),b[2]],[a[0]*(S+.025),a[1]*(S+.025),a[2]],[a[0]*(R+.02),a[1]*(R+.02),.3]])}
 k.tube(Array.from({length:n+1},(_,i)=>{const a=q(i);return [a[0]*.355,a[1]*.355,a[2]]}),.02,5)})))}
function caneTable(k,x,y,z){k.piece({pivot:[x,y,z]},()=>{k.use('timber','#8c7550',()=>{k.lathe([[.47,.68],[.47,.71],[0,.715]],x,y,z,14);for(let i=0;i<4;i++){const a=(i*90+45)/DEG;k.tube([[x+cos(a)*.34,y+sin(a)*.34,z],[x+cos(a)*.3,y+sin(a)*.3,z+.69]],.022,5)}});k.use('bamboo','#9a7f55',()=>k.lathe([[.3,.24],[.3,.26],[0,.26]],x,y,z,10))})}
function garden22(k,signs){
 turn(k,FIRST,(x,y)=>sat(vOf(x,y)/42),()=>{fountain22(k);path22(k)
  old22(k,()=>{for(const [a,b,w] of LENSES)bed(k,lens(a,b,w),lv22,{h:.2,edging:null,seed:floor(w*40)});for(const P of HOUSEBEDS)bed(k,P,lv22,{h:.18,seed:8})
   // tea terrace
   for(const [u,v,t] of TEASETS){caneTable(k,u,-v,lv22(u,-v));for(let i=0;i<4;i++){if((i+t)%5===4)continue;const a=(i*90+t*31)/DEG,q=.86+.12*((i*t)%3);caneChair(k,u+cos(a)*q,-v+sin(a)*q,lv22(u,-v),(a*DEG)-90)}}
   // croquet: six hoops, the winning peg and a few balls on the short grass
   const lv=lv22,H=[[19.6,-24.4,0],[22.4,-24.2,10],[25.4,-24.6,0],[19.8,-28.4,0],[22.6,-28.2,-8],[25.2,-28.5,0]];for(const [x,y,q] of H)k.piece({},()=>k.frame(x,y,lv(x,y),q,()=>k.use('iron','#e2ded2',()=>k.tube([[-.14,0,-.05],[-.14,0,.25],[-.1,0,.31],[.1,0,.31],[.14,0,.25],[.14,0,-.05]],.009,5))))
   k.piece({},()=>{const x=22.5,y=-26.3,z=lv(x,y);k.use('paint','#e6e1d3',()=>k.cylinder(x,y,z-.05,z+.5,.02,.02,7));['#2f5f8f','#a8362c','#26251f','#c9a23a'].forEach((c,i)=>k.use('paint',c,()=>k.cylinder(x,y,z+.36-i*.06,z+.405-i*.06,.0225,.0225,7)))})
   for(const [x,y,c] of [[21.2,-25.2,'#a8362c'],[23.9,-27.3,'#2f5f8f'],[20.4,-27.5,'#c9a23a']])k.piece({},()=>k.use('paint',c,()=>k.lathe([[.012,.001],[.033,.013],[.046,.046],[.033,.079],[0,.092]],x,y,lv(x,y)+.01,9)))
   k.piece({},()=>k.frame(23.7,-26.9,lv(23.7,-26.9)+.05,35,()=>k.use('varnish','#8b6a42',()=>{k.tube([[0,0,0],[.86,0,.02]],.013,6);k.tube([[-.0,-.115,0],[-.0,.115,0]],.042,8)})))
   // notice at the head of the steps
   const b=signs.text('請勿攀折花木\nPlease do not pick the flowers',{font:'serif',size:64,weight:600,colour:'#ece4cf',back:'#24443a',border:.02,padX:.3,padY:.3,align:'center'}),w=1.02,h=w/b.aspect
   k.piece({},()=>k.frame(6.6,-38.9,lv(6.6,-38.9),62,()=>{k.use('timber','#5d5040',()=>{for(const x of [-w/2-.03,w/2+.03])k.box(x-.035,-.035,-.3,x+.035,.035,1.42+h,'b');k.box(-w/2-.1,-.06,1.42+h,w/2+.1,.06,1.46+h,'')});k.use('paint','#24443a',()=>k.box(-w/2,-.02,1.02,w/2,.02,1.06+h,''));k.sign(b,-w/2,1.04,w,h,{y:-.027})}))
   k.use('stucco','#bab19d',()=>kerb(k,TEAEDGE,lv22))
  })
  // lines and net of the tennis lawn
  const T=TENNIS.p,z=8.95,L=(a,b)=>k.piece({},()=>k.frame(a[0],a[1],z+.014,atan2(b[1]-a[1],b[0]-a[0])*DEG,()=>k.face([[0,-.025,0],[hypot(b[0]-a[0],b[1]-a[1]),-.025,0],[hypot(b[0]-a[0],b[1]-a[1]),.025,0],[0,.025,0]])))
  k.use('limewash','#e3dfd2',()=>{const a=10,b=4.1,c=5.6;for(const [p,q] of [[[-a,-b],[a,-b]],[[-a,b],[a,b]],[[-a,-b],[-a,b]],[[a,-b],[a,b]],[[-c,-b],[-c,b]],[[c,-b],[c,b]],[[-c,0],[c,0]]])L(T(...p),T(...q))})
  k.piece({},()=>{const p=T(0,-4.7),q=T(0,4.7);k.use('timber','#6d6048',()=>{for(const m of [p,q])k.cylinder(m[0],m[1],z-.2,z+1.1,.045,.04,8)});k.side(p[0],p[1],q[0],q[1],z,L=>{const sag=x=>1.02-.13*4*(x/L)*(1-x/L);k.use('net','#4b4d43',()=>{for(let i=0;i<=46;i++){const x=.08+(L-.16)*i/46;k.box(x-.004,-.004,.04,x+.004,.004,sag(x),'tb')}for(let j=0;j<7;j++)k.tube(range(.06,L-.06,1.6).map(x=>[x,0,.05+(sag(x)-.08)*j/7]),.004,3)});k.use('cloth','#e4dfd0',()=>k.tube(range(.05,L-.05,1.2).map(x=>[x,0,sag(x)]),.024,5))})})
 })
 // ---- the carriage yard, its lamps and seats
 const flame=(k,x,y,z,end)=>lampAt(k,gasLamp(k,x,y,z),.9,10,end)
 turn(k,STAY,(x,y)=>sat((x+50)/60),()=>{
  old22(k,()=>{k.use('stucco','#bab19d',()=>{kerb(k,[[-14.3,-4.4],[-9,-8.6],[-2,-10],[3.6,-9.6]],lv22);kerb(k,circle(-6.3,1,2.4,25).concat([[-3.9,1]]),lv22,{d:.8,h:.12})});bed(k,circle(-6.3,1,1.25,14),lv22,{h:.14,seed:12})
   flame(k,-9.2,-9.3,lv22(-9.2,-9.3),3.5);bench(k,-5.6,-11.4,lv22(-5.6,-11.4),180);bench(k,-12.6,-7.6,lv22(-12.6,-7.6),214)})
  for(const [x,y,r] of [[-10.6,-39.6,1.35],[-14.6,-39.0,1.1],[-6.8,-41.6,1.1]])bed(k,circle(x,y,r,14),zLawn,{h:.2,seed:floor(r*20-x)})
  flame(k,-22.4,-27.4,8.95,3.5);bench(k,-27.6,-26.4,8.95,-25.4);bench(k,-33,-23.8,8.95,-25.4);flame(k,-44.6,-20.6,8.95,3.5)
  // low rubble wall round the west court, gate piers at the road
  const lo=(x,y)=>hillside(x,y)-.25,top=z=>(x,y)=>hillside(x,y)+z,g=DRIVE[0],q=[-DD[0],-DD[1]],A=[g[0]+q[0]*2.75,g[1]+q[1]*2.75],B=[g[0]-q[0]*2.75,g[1]-q[1]*2.75],born=(x,y,z)=>mix(...STAY,.2+.05*sat((z-3)/4))
  const LOW=[[[-59.1,-22.35],[-57.76,-23.47]],[[-52.84,-25.8],[CORNER[0]-.05,CORNER[1]+.02]],[[-50.6,-17.2],[-55.6,-14.6],[-58.6,-20.9],[-59.1,-22.35]]]
  LOW.forEach((P,i)=>{const o={seed:400+i,h:[.24,.36],w:[.35,.8],rough:.045,born};wallAlong(k,P,lo,top(1.5),o);wallAlong(k,off(P,.4).reverse(),lo,top(1.5),{...o,seed:420+i});k.use('stucco','#a9a08f',()=>cope(k,even(P,2.2).map(p=>[...p,hillside(...p)+1.5]),COPE(.4),9))})
  for(const p of [A,B])k.frame(p[0],p[1],0,atan2(DD[1],DD[0])*DEG,()=>{const z=hillside(...p);gatePier(k,0,0,z,z+2.7,.62,410+floor(p[0]));k.piece({},()=>lantern(k,0,0,z+2.72,1.1));lampAt(k,k.at(0,0,z+3),.8,9,3.5)})
 })
 turn(k,YARDSIDE,(x,y)=>sat((x-5)/25),()=>old22(k,()=>{k.use('stucco','#bab19d',()=>kerb(k,[[3.7,-9.6],[6,-9.3],[16.4,-9]],lv22));flame(k,19.4,-9.4,lv22(19.4,-9.4),1.42);bench(k,17.6,-12.4,lv22(17.6,-12.4),118);bench(k,23.6,-1.5,lv22(23.6,-1.5),-160)}))
}
const TEASETS=[[21.4,6.2,1],[24.6,4.6,2],[27.4,8.4,3],[23.6,10.2,4],[27.2,13.2,5],[24.4,15.8,6]],TEAEDGE=[[16.5,-9.1],[18.5,-11.5],[21,-17],[24.5,-20],[29,-18]]
// ---------------------------------------------------------------- the garden as rearranged by 1931
// Everything here is placed in site metres, read from the photograph taken from the first floor of the wards on the right.
const Lz=(x,y)=>z31(x,y)
const BPROF=[[3.86,-.12],[3.86,.07],[3.8,.1],[3.76,.1],[3.76,.17],[3.71,.2],[3.66,.3],[3.66,.36],[3.7,.43],[3.76,.47],[3.76,.5],[3.86,.505],[3.92,.53],[3.92,.585],[3.89,.61],[3.36,.615],[3.33,.59],[3.33,.05]]
const RIMPOTS=[43,75,106,137,161,176,200,228,256,284,312,340,14]
// The later planter basin: broad white rim on a low moulded body, pots on the rim, rocks and an iron spire in the water.
function basin31(k){
 k.frame(...BASIN,Z31,0,()=>{const r=rng(31),n=k.detail<.6?30:64
  const col=(a,h)=>h>.5?blend('#dcd6c8','#a29c8a',.55*vn(a*9,h*20)):blend('#bdb5a3','#6b6857',.7*vn(a*7,h*9)+.35*sat(.3-h))
  k.piece({style:'grow'},()=>k.use('limewash','#cfc8b8',()=>turned(k,BPROF,0,0,0,n,k.detail<.6?null:col)))
  k.piece({},()=>{for(let i=0;i<16;i++){const a=i/16*2*PI,b=(i+1)/16*2*PI;k.pane([[0,0,.33],[cos(a)*3.35,sin(a)*3.35,.33],[cos(b)*3.35,sin(b)*3.35,.33]],{type:'spandrel',tint:'#27322a',seed:.4})}});k.piece({},()=>k.use('stucco','#4e5042',()=>k.lathe([[3.33,.1],[0,.1]],0,0,0,24)))
  // iron spire on an openwork foot, with two rings of low rock beds planted round it
  k.piece({},()=>k.use('iron','#2c322e',()=>{for(let i=0;i<4;i++){const a=(i*90+45)/DEG;k.tube([[cos(a)*.3,sin(a)*.3,.1],[cos(a)*.17,sin(a)*.17,.6],[cos(a)*.1,sin(a)*.1,1.0]],.022,5);for(const [z,q] of [[.35,.235],[.62,.165],[.85,.125]])k.tube([[cos(a)*q,sin(a)*q,z],[cos(a+PI/2)*q,sin(a+PI/2)*q,z]],.013,4)}k.lathe([[.13,.98],[.15,1.02],[.08,1.08],[.05,1.2],[.062,1.24],[.035,1.3],[.012,2.5],[0,2.62]],0,0,0,8)}))
  for(const [x,y,s] of [[1.1,.9,1],[-1.2,.7,.9],[.2,-1.4,1.05]]){for(let i=0;i<6;i++){const a=i*1.05+x,q=.55*s;k.piece({},()=>rock(k,x+cos(a)*q,y+sin(a)*q,.3,.24+r()*.1,.2+r()*.09,.2+r()*.09,60+i+floor(x*9),1))}k.piece({},()=>k.use('ground','#43362a',()=>k.lathe([[.52*s,.36],[.3*s,.46],[0,.5]],x,y,0,9)))}
  RIMPOTS.forEach((d,i)=>{const a=d/DEG;k.piece({},()=>pot(k,cos(a)*3.62,sin(a)*3.62,.612,1.42,i))})
 })
}
// Curved cement parapet by the drive with a frieze of scrolls in relief.
function scrolls31(k){
 const P=even(ARC,.44),W=.2,Q=lengths(ARC),L=Q.at(-1),z=(x,y)=>lawn(vOf(x,y)),H=.66
 k.use('stucco','#a9a08e',()=>{for(let i=0;i<P.length-1;i++){const f=p=>[...p,z(...p)],a=f(P[i]),b=f(P[i+1]);k.piece({style:'grow'},()=>{ribbon(k,[a,b],[[W/2+.03,-.25],[W/2+.03,.1],[W/2,.13],[W/2-.02,.13],[W/2-.02,H-.09],[W/2,H-.09],[W/2,H],[-W/2,H],[-W/2,-.25]],{ends:i===0||i===P.length-2});k.use('limewash','#cfc8b6',()=>ribbon(k,[a,b],[[-W/2-.04,H],[W/2+.05,H],[W/2+.06,H+.035],[W/2+.03,H+.075],[-W/2-.03,H+.075],[-W/2-.05,H+.035],[-W/2-.04,H]],{ends:i===0||i===P.length-2}))})}})
 // S-scrolls, each with a leaf in its hollow
 k.fine(()=>{const n=round(L/.62);for(let i=0;i<n;i++){const s=(i+.5)*L/n,[x,y,dx,dy]=along(ARC,Q,s),m=i%2?-1:1;k.piece({},()=>k.frame(x,y,z(x,y)+.36,atan2(dy,dx)*DEG,()=>k.use('stucco','#c2baa8',()=>{const Y=-W/2+.012,p=[];for(let j=0;j<=13;j++){const t=j/13*2-1,a=t*PI*1.18,q=.105*(1.25-abs(t)*.55);p.push([t<0?-.13+cos(a+PI)*q*.95:.13+cos(a)*q*.95,Y,m*(t<0?-1:1)*(.02+sin(abs(a))*q*1.25)])}k.tube(p,.021,5);k.tube([[-.05,Y,-m*.12],[0,Y,-m*.03],[.05,Y,-m*.13]],.024,4)})))}})
 for(const s of [.12,L-.12]){const [x,y,dx,dy]=along(ARC,Q,s);k.piece({},()=>k.frame(x,y,z(x,y),atan2(dy,dx)*DEG,()=>k.use('limewash','#cfc8b6',()=>pier(k,0,0,0,.92,.32))))}
 for(let s=.62;s<L-.4;s+=.57){const [x,y]=along(ARC,Q,s);k.piece({},()=>pot(k,x,y,z(x,y)+H+.076,1.05,floor(s*7)))}
}
// Openwork post of a pergola: four thin bars tied by rungs, arched at the top.
function latticePost(k,x,y,z,h,w=.24,colour='#cfccbf'){k.piece({pivot:[x,y,z]},()=>k.use('iron',colour,()=>{const a=w/2;for(const [p,q] of [[-1,-1],[1,-1],[1,1],[-1,1]])k.box(x+p*a-.013,y+q*a-.013,z-.1,x+p*a+.013,y+q*a+.013,z+h,'tb');for(let t=z+.12;t<z+h;t+=.42)for(const [p,q,u,v] of [[-1,-1,1,-1],[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1]])k.box(x+min(p,u)*a-.008,y+min(q,v)*a-.008,t,x+max(p,u)*a+.008,y+max(q,v)*a+.008,t+.022,'')}))}
// Clipped roof of creeper on a pergola: a lumpy green body that the leaves of the planting stand on.
function canopy(k,P,w,z0,h,seed){
 const Q=even(P,.75),n=Q.length,S=[[-.5,.12],[-.52,.5],[-.44,.84],[-.2,1],[.2,1],[.44,.84],[.52,.5],[.5,.12],[.2,0],[-.2,0]],m=S.length,O=S.map(s=>off(Q,s[0]*w))
 const pt=(i,j)=>{const [x,y]=O[j][i],q=vn(x*2.1+seed,y*2.1+j*.6)-.5;return [x+q*.14,y-q*.12,z0(x,y)+S[j][1]*h+q*.16]}
 k.use('turf','#2f3b20',()=>{for(let i=0;i<n-1;i++)k.piece({},()=>{for(let j=0;j<m;j++){const q=(j+1)%m;k.face([pt(i,j),pt(i+1,j),pt(i+1,q),pt(i,q)],{tint:shade('#33401f',.6+.7*vn(i*.9+seed,j*1.3))})}})
  for(const i of [0,n-1]){const c=mid(Q),R=S.map((_,j)=>pt(i,j)),e=[0,1,2].map(q=>R.reduce((s,p)=>s+p[q],0)/m);k.piece({},()=>{for(let j=0;j<m;j++){const a=R[j],b=R[(j+1)%m];k.face(i?[e,b,a]:[e,a,b],{tint:shade('#33401f',.8)})}})}})
}
const FRONTPERG=[[26.5,-26.6],[29,-27.75],[32.4,-29.35]],EDGE31=off(PERG,-1.12),BORDER=[[13.1,-26.2],[17.2,-24.6],[19.8,-24],[22.4,-23.4],[24.3,-22.7],[27.1,-21.5],[28.3,-21]]
const DOTS=[[22.5,-20.7],[25.6,-20],[28.6,-18.9],[31.2,-17.2]],STAR=[[21.3,-14.7],[20.5,-13.5],[20.8,-12.2],[23.2,-12.1],[25.9,-12.4],[23.6,-13.8],[21.3,-14.7]]
// Pots along the walk, read from the photograph; the large one holds a clipped conifer.
const WALKPOTS=[[23.2,-22.35,1.5],[22.4,-21.85,2.3],[21.3,-21.0,1.5],[20.05,-20.25,1.5],[18.85,-19.55,1.5],[17.9,-18.75,1.4],[17,-18.05,1.4],[16.2,-17.5,1.4],[14.9,-16.75,1.4],[13.6,-15.9,1.4],[12.3,-15.05,1.4]]
function garden31(k){
 turn(k,STAY,(x,y)=>sat((x+4)/14),()=>{scrolls31(k)
  // tall iron standard that carried the bell wire and a lamp by the drive
  k.piece({},()=>k.use('iron','#3a3f3b',()=>{const x=-.75,y=-36.75,z=Lz(x,y);k.lathe([[.07,-.1],[.07,.12],[.045,.2],[.03,2.2],[.022,4.6],[.035,4.62],[0,4.7]],x,y,z,8);k.tube([[x,y,z+4.2],[x+.16,y+.12,z+4.42],[x+.42,y+.3,z+4.36]],.014,5);k.lathe([[.14,0],[.05,.09],[.02,.12]],x+.42,y+.3,z+4.24,9)}))
  k.use('stucco','#b7ae9b',()=>kerb(k,[[-2.7,-33.4],[-1.4,-31.7],[2.4,-30.3]],Lz))
 })
 turn(k,YARDSIDE,(x,y)=>sat((x-2)/32),()=>{basin31(k)
  // raised border along the drive: rough low wall, soil, planting on top
  const Z=(x,y)=>Lz(x,y),r=rng(77),B=even(BORDER,1.05);for(let i=0;i<B.length-1;i++)k.side(...B[i],...B[i+1],0,L=>masonry(k,L,()=>Z(...B[i])-.05,()=>Z(...B[i])+.36+.05*sin(i*2.1),{seed:500+i,h:[.15,.24],w:[.22,.5],rough:.05,back:.05}))
  k.use('ground','#4a3b2c',()=>strip(k,B,[-.02,.35,1.25,1.42],(i,j,x,y)=>Z(x,y)+[.33,.42,.3,.02][j]))
  // pergola over the walk
  const M=even(PERG,3.05),up=2.18,C=(x,y)=>Z(x,y)+up;for(const s of [-1.02,1.02])off(M,s).forEach(([x,y])=>latticePost(k,x,y,Z(x,y)+.04,up+.12))
  k.use('iron','#c9c6b9',()=>{for(const s of [-1.02,1.02])for(let i=0,R=off(M,s);i<R.length-1;i++)k.piece({},()=>{for(const h of [.95,up+.04])k.tube([R[i],R[i+1]].map(p=>[...p,C(...p)-up+h]),.016,5)})})
  canopy(k,PERG,2.55,C,.85,3)
  const F=even(FRONTPERG,3.1),D=(x,y)=>Z(x,y)+2.05;for(const s of [-1.05,1.05])off(F,s).forEach(([x,y])=>latticePost(k,x,y,Z(x,y),2.2));canopy(k,FRONTPERG,2.75,D,.8,9)
  // walk of cement slabs, its joints, stone edge on the bed side and tile edge on the lawn side
  k.use('limewash','#c9c1ae',()=>{const Q=even(PERG,1.02),R=[off(Q,-1.0),off(Q,0),off(Q,1.0)];for(let i=0;i<Q.length-1;i++)for(const s of [0,1])k.piece({},()=>{const m=t=>(a,b)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)],e=(p,q)=>[mix(p[0],q[0],.012),mix(p[1],q[1],.012)],A=R[s][i],B=R[s][i+1],c=R[s+1][i+1],d=R[s+1][i],o=[[A,c],[B,d],[c,A],[d,B]].map(([p,q])=>{const v=e(p,q);return [...v,Z(...v)+.035]});k.face(o,{tint:shade('#c9c1ae',.82+r()*.3)})})})
  k.use('stucco','#9d9584',()=>cope(k,off(PERG,1.12).map(p=>[...p,Z(...p)-.04]),[[-.09,-.1],[.09,-.1],[.09,.14],[.06,.17],[-.06,.17],[-.09,.14],[-.09,-.1]],1.5))
  k.use('stucco','#a79f8d',()=>cope(k,EDGE31.map(p=>[...p,Z(...p)]),[[-.09,-.05],[.09,-.05],[.08,.035],[-.08,.035],[-.09,-.05]],1.5));for(const [L,s] of [[EDGE31,41],[DOTS,42],[STAR,43]])edgeTiles(k,L,Z,{seed:s,pitch:.29,w:.13,h:.12,colour:'#5d4b3f'})
  WALKPOTS.forEach(([x,y,s],i)=>k.piece({},()=>pot(k,x,y,Z(x,y)+(i<2?.03:.02),s,i===1?4:i)))
  // bed beside the pergola
  bed(k,[[21.3,-24.0],[18.4,-22.3],[13.4,-18.8],[9.4,-16.3],[8.9,-17.2],[13,-20.1],[17.8,-23.3],[20.6,-24.7]].map(p=>[p[0]-.05,p[1]+.35]),Z,{h:.16,edging:null,seed:14})
  // iron arch over the garden way, creeper grown over it
  k.use('iron','#33403a',()=>{const a=[4.2,-23.1],b=[4.7,-20.5];k.side(b[0],b[1],a[0],a[1],Z(...a),L=>{const A=(y,s)=>Array.from({length:15},(_,i)=>{const t=i/14,h=1.25;return t<.25?[L/2-(L/2-.03)*s,y,h*t/.25]:t>.75?[L/2+(L/2-.03)*s,y,h*(1-t)/.25]:(()=>{const q=PI-(t-.25)/.5*PI;return [L/2+cos(q)*(L/2-.03)*s,y,h+sin(q)*.98*s]})()});for(const y of [-.32,.32])for(const s of [1,.86])k.piece({},()=>k.tube(A(y,s),.013,5));const p=A(-.32,1),q=A(.32,1),p2=A(-.32,.86);for(let i=0;i<15;i++){k.piece({},()=>k.tube([p[i],q[i]],.009,4));k.piece({},()=>k.tube([p[i],p2[i]],.008,4))}})})
  bench(k,11.5,-8,Z(11.5,-8),30,{L:1.8,wood:'#d9d5c9',iron:'#d4d1c6'})
 })
}
// ---------------------------------------------------------------- the landslide of June 1925
// The debris came off the slope behind, over the back wall of the garden, down the right side of the house and out across the
// forecourt: [x, y, half width, depth of mud].
const FLOW=[[-3.4,30.3,3.2,.22],[-.3,25,3.0,.3],[3.2,19,3.2,.4],[6.6,12.6,3.5,.6],[9,6.6,3.9,1.0],[10,1.6,4.3,1.15],[9.9,-3.6,4.7,1.1],[9.3,-8.8,4.9,.98],[8.8,-13,4.9,.85],[8.3,-16.8,4.7,.68],[7.4,-20.4,4.1,.5],[6.1,-23.7,3.1,.34],[4.8,-26.2,1.9,.2]]
const FLOWP=FLOW.map(f=>[f[0],f[1]]),FLOWS=lengths(FLOWP),FLOWL=FLOWS.at(-1)
const flowAt=s=>{let i=1;while(i<FLOW.length-1&&s>FLOWS[i])i++;const f=sat((s-FLOWS[i-1])/(FLOWS[i]-FLOWS[i-1]));return [mix(FLOW[i-1][2],FLOW[i][2],f),mix(FLOW[i-1][3],FLOW[i][3],f)]}
// Ground under the mud: along the back wall it lies as a ramp over the step.
const under=(x,y)=>{const f=(a,b)=>{const [z]=PLAN[0](a,b);return z===zHouse?8.95:z(a,b)},z=f(x,y);let m=0;for(const d of [-2.2,-1.1,0,1.1,2.2])m+=f(x-d*.2,y+d);return max(z,m/5)}
const mudAt=(x,y)=>{const [d,s]=near(FLOWP,FLOWS,x,y),[w0,h]=flowAt(s),w=w0*(1+.4*(vn(s*.35,d<0?8:3)-.5)),e=abs(d)/w;return e>1.1?-.25:h*Math.sqrt(max(0,1-e*e*.83))*(.74+.52*vn(x*.9,y*.9))-.62*h*smooth(.72,1.1,e)-.2*smooth(.8,1.1,e)}
const RUN=`in vec4 aC,aM;uniform vec4 uRun; // x: how far the front has come, y: share cleared away
`,RUNV=`void displace(inout vec3 p,inout vec3 n){
 float f=uRun.x-aC.w;
 if(aM.w<.5){ // mud: swells as the front passes, with a steep lobed snout
  float g=smoothstep(-.5,2.2,f),g2=smoothstep(-.5,2.2,f-.4),lip=1.+(1.15+.35*sin(aC.w*2.1+aM.y*5.)*sin(uRun.x*1.7))*smoothstep(8.,1.,f)*smoothstep(0.,5.,uRun.z-uRun.x);
  p.y=aC.y+aM.z*lip*g*(1.-uRun.y)-.3*(1.-g)-.3*uRun.y;
  n=normalize(n+vec3(aM.x,0.,aM.y)*(g-g2)*aM.z*lip*3.4);
 }else{ // stones and trunks: carried along, turning over, then left lying
  float t=clamp((f+.6)/7.,0.,1.),e=1.-t*(2.-t),a=e*aM.w;vec2 d=normalize(aM.xz+1e-5);vec3 k=vec3(-d.y,0.,d.x),q=p-aC.xyz;float c=cos(a),s=sin(a);
  q=q*c+cross(k,q)*s+k*dot(k,q)*(1.-c);n=n*c+cross(k,n)*s+k*dot(k,n)*(1.-c);
  float gone=smoothstep(0.,.35,uRun.y*1.35-fract(aC.w*7.3));
  p=aC.xyz+q*smoothstep(0.,.05,t)*(1.-gone)-aM.xyz*e+vec3(0.,.25*sin(t*9.)*e,0.);
 }
}`
// Mud, boulders, broken trees and stones of the garden wall are one mesh with its own motion; run(k) moves it.
function slide25({engine,Kit,detail}){
 const k=new Kit({name:'landslide',seed:25,detail}),r=rng(25),Q=even(FLOWP,detail<.6?1.5:.8),n=Q.length,m=detail<.6?9:17,C=[],M=[]
 const tag=(c,v)=>{while(C.length<k.solid.n*4){C.push(...c);M.push(...v)}}
 const O=Array.from({length:m},(_,j)=>Q.map(([a,b],i)=>{const d=unit(Q[max(0,i-1)],Q[min(n-1,i+1)]),w=flowAt(i/(n-1)*FLOWL)[0]*(j/(m-1)*2-1)*1.28;return [a-d[1]*w,b+d[0]*w]}))
 const Z=O.map(R=>R.map(([x,y])=>[under(x,y),mudAt(x,y)])),P=(i,j)=>[...O[j][i],Z[j][i][0]+Z[j][i][1]],N=(i,j)=>{const a=P(max(0,i-1),j),b=P(min(n-1,i+1),j),c=P(i,max(0,j-1)),d=P(i,min(m-1,j+1)),u=[0,1,2].map(q=>b[q]-a[q]),v=[0,1,2].map(q=>d[q]-c[q]),o=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=hypot(...o)||1;return o.map(q=>q/l)}
 const mud=(i,j)=>shade(vn(i*.5,j*.7)>.55?'#6e4e2d':'#7d5833',.6+.62*vn(i*1.1+4,j*1.3))
 k.use('ground','#7a5835',()=>{for(let i=0;i<n-1;i++)for(let j=0;j<m-1;j++){const V=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]];k.face(V.map(q=>P(...q)),{normals:V.map(q=>N(...q))});stain(k,V.map(q=>mud(...q)));for(const [a,b] of V){const s=a/(n-1)*FLOWL,d=unit(Q[max(0,a-1)],Q[min(n-1,a+1)]);C.push(0,Z[b][a][0],0,s);M.push(d[0],-d[1],Z[b][a][1],0)}}})
 // loose things: where they come to rest, how far they were carried and how often they turned over
 const put=(s,o,far,fn)=>{const [x,y,dx,dy]=along(FLOWP,FLOWS,s),w=flowAt(s)[0]*o,a=x-dy*w,b=y+dx*w,z=under(a,b)+max(0,mudAt(a,b)),[p,q]=along(FLOWP,FLOWS,max(0,s-far)),t=s/FLOWL;fn(a,b,z);tag([a,z,-b,s],[a-p+dy*w*.5,(z-under(p,q))*.9,-(b-q)-dx*w*.5,1.5+r()*7*(1-t*.3)])}
 for(let i=0;i<60;i++){const q=r()<.2?r.range(.42,.8):r.range(.12,.36);put(FLOWL*(.14+.84*Math.pow(r(),.75)),(r()*2-1)*.9,r.range(4,9),(x,y,z)=>rock(k,x,y,z+q*.1,q*r.range(.9,1.3),q,q*r.range(.65,.9),700+i,q>.4?(detail<.6?2:3):detail>.6?2:1,.3))}
 for(let i=0;i<40;i++)put(FLOWL*r.range(.45,.86),(r()*2-1)*.95,r.range(3,7),(x,y,z)=>k.frame(x,y,z+.03,r()*360,()=>{const l=r.range(.4,.95),h=r.range(.25,.42),t=r.range(-.4,.4);k.use(i%5?'granite':'stucco',i%5?GRAN[i%7]:'#aaa292',()=>{const q=[[-l/2,-h/2],[l/2,-h/2],[l/2,h/2],[-l/2,h/2]],a=h*.36,A=q.map(([u,v])=>[u,v,a+u*t+v*.2]),B=q.map(([u,v])=>[u,v,-a+u*t+v*.2]);k.face(A);for(let j=0;j<4;j++){const e=(j+1)%4;k.face([B[j],B[e],A[e],A[j]])}})}))
 for(const [f,o,len,deg,tilt] of [[.3,.2,5.5,-60,.12],[.46,-.45,4.6,-20,.1],[.58,.35,6.2,-95,.1],[.7,-.3,3.8,12,.16],[.8,.25,4.6,-50,.07],[.88,-.2,3.4,-120,.1],[.2,-.3,4.8,-80,.16]])put(f*FLOWL,o,7,(x,y,z)=>k.frame(x,y,z+.12,deg,()=>{const p=t=>[t*len-len*.4,.12*sin(t*5+f*9),t*len*tilt]
  k.use('bark','#5a4632',()=>{for(let j=0;j<5;j++)k.tube([p(j/5),p((j+1)/5)],.16-.022*j,7);for(let j=0;j<7;j++){const a=j/7*2*PI,b=p(0);k.tube([[b[0]+.1,b[1],b[2]],[b[0]-.35,b[1]+cos(a)*.38,b[2]+sin(a)*.34],[b[0]-.62,b[1]+cos(a+.3)*.62,b[2]+sin(a+.3)*.5]],.042,5)}
   for(let j=0;j<7;j++){const t=.4+j*.09,b=p(t),a=j*2.1;k.tube([b,[b[0]+.5,b[1]+cos(a)*.7,b[2]+abs(sin(a))*.55],[b[0]+.95,b[1]+cos(a)*1.25,b[2]+abs(sin(a))*.9]],.034,5)}});k.use('ground','#6b4a2c',()=>k.lathe([[.34,-.1],[.3,.16],[0,.24]],-len*.4,.12*sin(f*9),-.05,8))}))
 const g=k.solid.geometry(),set=(q,A)=>g.setAttribute(q,new T.BufferAttribute(new Float32Array(A),4));set('aC',C);set('aM',M);g.computeBoundingSphere();g.boundingSphere.radius+=8
 const uRun=new T.Vector4(),mat=engine.material({name:'landslide',attributes:RUN,vertex:RUNV,uniforms:{uRun:U(uRun)}}),mesh=new T.Mesh(g,mat.main);mesh.name='landslide 1925';engine.add(mesh,mat,{cast:true,probe:false});mesh.visible=false
 return {tris:g.index.count/3,mesh,run(k,clear=0){mesh.visible=k>0&&clear<1;uRun.set(-1+k*(FLOWL+8),clear,FLOWL+7,0)}}
}
// ---------------------------------------------------------------- the yard of the Central Block, dug out in 1931
// Retaining walls and finish are staged alike: KEEP stays until the 1980s, PASS goes when the forecourt of the 1950s is made.
const KEEP=[.01,.36],PASS=[.52,.9]
const CWALL=off([[-1.9,-31.25],[5.6,-29.8],[4.55,-24.7],[4.2,-23.99],[3.3,-22.21],...COURT.slice(0,6).reverse()],-.12) // [3]-[4] is the gap for the steps
const RWALL=off([[29,-39.3],[31.5,-39.3],[42.5,-20],[42.5,-18.6]],-.12),BWALL=off([[19.2,1.2],[42.5,1.2]],-.12)
const COURTSTEPS={at:[3.75,-23.1],w:2.0,n:8} // up from the court to the garden
// Strip of render on the garden side of a low wall, from below the ground up to its coping.
const backOf=(k,P,hi,t,low=.5)=>k.use('stucco','#a39b8b',()=>{const Q=even(P,1.9),R=off(Q,t),z=Q.map(p=>hi(...p));for(let i=0;i<Q.length-1;i++)k.piece({style:'grow'},()=>k.face([[...R[i+1],z[i+1]-low],[...R[i],z[i]-low],[...R[i],z[i]+.02],[...R[i+1],z[i+1]+.02]]))})
function yardWalls(k){
 const rise=(z,b=6.6)=>sat((z-b)/7),born=B=>(x,y,z)=>mix(...B,rise(z)),lv2=(x,y)=>{const [z]=PLAN[2](x,y);return z===zPit?FLOOR:z(x,y)},big={h:[.4,.56],w:[.55,1.3],wild:.16,rough:.026}
 // garden wall of the court; it runs out where the lawn falls to the yard as a bank
 const side=(P,f)=>{for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],[dx,dy]=unit(a,b),L=hypot(b[0]-a[0],b[1]-a[1]),e=min(.45,L/2),lv=s=>(x,y)=>{const t=(x-a[0])*dx+(y-a[1])*dy,q=min(max(t,e),L-e)-t;return lv2(x+dx*q+s*dy*.3,y+dy*q-s*dx*.3)};f([a,b],lv(1),lv(-1),i)}} // read a little before the corners, where the levels change over
 side(CWALL,(P,out,ins,i)=>{const gap=i===3,hi=(x,y)=>ins(x,y)+(gap?-.06:.16);wallAlong(k,P,out,hi,{...big,seed:600+i,born:born(KEEP)})
  if(!gap)turn(k,KEEP,()=>.9,()=>{const A=even(P,1.9).map(p=>[...p,hi(...p)]);backOf(k,P,hi,.36);k.use('stucco','#b7ae9c',()=>cope(k,A.map(p=>[p[0],p[1],p[2]+i%2*.006]),COPE(.38),1.9));
   if(i>0)k.use('iron','#39413d',()=>{const o=off(P,.17),q=even(o,1.55);k.piece({},()=>{for(const h of [.42,.8])k.tube(o.map(p=>[...p,hi(...p)+.12+h]),.016,5)});for(const p of q)k.piece({},()=>k.cylinder(p[0],p[1],hi(...p)+.1,hi(...p)+.95,.018,.018,6))})})})
 // rear of the yard: the slope is held where it is higher than the yard, beside and behind the ward block
 side(BWALL,(Q,out,ins)=>{const up=(x,y)=>max(FLOOR+.1,ins(x,y))+.15;wallAlong(k,even(Q,7.8),()=>FLOOR,up,{...big,h:[.44,.62],w:[.6,1.5],seed:620,born:born(KEEP)});turn(k,KEEP,()=>.92,()=>backOf(k,Q,up,.4));turn(k,KEEP,()=>.92,()=>k.use('stucco','#aaa190',()=>cope(k,even(Q,2.4).map(p=>[...p,up(...p)]),COPE(.42),9)))})
 // the right side: above the wooded slope as far as the hill lies lower than the yard, then below the hill
 const R2=[[42.38,-8.9],[42.38,-18.6]]
 side(RWALL,(Q,out,ins,i)=>{wallAlong(k,Q,(x,y)=>min(out(x,y),FLOOR),()=>FLOOR-.06,{...big,seed:640+i,born:(x,y,z)=>mix(...PASS,sat((z-1.5)/6))});turn(k,PASS,()=>.9,()=>{k.use('stucco','#b7ae9c',()=>cope(k,even(Q,2.4).map(p=>[...p,FLOOR-.06-i%2*.006]),COPE(.42),9));k.use('iron','#39413d',()=>{const o=off(Q,.2);for(const h of [.45,.92])k.piece({},()=>k.tube(o.map(p=>[...p,FLOOR+.05+h]),.018,5));for(const p of even(o,1.8))k.piece({},()=>k.cylinder(p[0],p[1],FLOOR,FLOOR+1.0,.02,.02,6))})})})
 wallAlong(k,R2,()=>FLOOR,(x,y)=>max(FLOOR+.1,hillside(x+.5,y)+.15),{...big,h:[.44,.62],seed:650,born:born(PASS)});turn(k,PASS,()=>.92,()=>backOf(k,R2,(x,y)=>max(FLOOR+.1,hillside(x+.5,y)+.15),.4));turn(k,PASS,()=>.92,()=>k.use('stucco','#aaa190',()=>cope(k,even(R2,2.4).map(p=>[...p,max(FLOOR+.1,hillside(p[0]+.5,p[1])+.15)]),COPE(.42),9)))
 // steps between garden and court, with cheeks
 turn(k,KEEP,()=>.95,()=>{const {at,w,n}=COURTSTEPS,d=unit(COURT[5],COURT[6]),top=zLawn(at[0]-.4,at[1])+.03,z0=zCourt32(),h=(top-z0)/n,r=rng(8);k.frame(at[0],at[1],0,atan2(-d[1],-d[0])*DEG,()=>{ // x along the wall toward the house, -y out into the court
   for(let i=0;i<n;i++){const z=top-i*h,y=-.12-i*.3;k.piece({style:'grow'},()=>k.use('concrete','#aea697',()=>{k.box(-w/2,y-.3-.025,z-.05,w/2,y+.05,z,'k');k.box(-w/2,y-.3,z-h-.02,w/2,y,z-.05,'kt')}))}
   k.piece({},()=>k.use('concrete','#aea697',()=>k.box(-w/2,-.065,top-.3,w/2,.55,top,'')))
   const run=n*.3,L=[[-w/2-.26,-w/2],[w/2,w/2+.26]];for(const [p,q] of L)k.piece({style:'grow'},()=>k.use('stucco','#b7ae9c',()=>{const Y=-.12-run-.12,t=z=>z+.2;for(const [x,s] of [[p,-1],[q,1]]){const f=[[x,.1,z0-.4],[x,Y,z0-.4],[x,Y,t(z0+.02)],[x,-.3,t(top)],[x,.1,t(top)]];k.face(s<0?f:f.reverse())}k.face([[p,Y,z0-.4],[q,Y,z0-.4],[q,Y,t(z0+.02)],[p,Y,t(z0+.02)]]);k.face([[p,Y,t(z0+.02)],[q,Y,t(z0+.02)],[q,-.3,t(top)],[p,-.3,t(top)]]);k.face([[p,-.3,t(top)],[q,-.3,t(top)],[q,.1,t(top)],[p,.1,t(top)]])}))
   for(const x of [-w/2-.13,w/2+.13])k.piece({},()=>{k.use('stucco','#b7ae9c',()=>k.box(x-.17,-.12-run-.4,z0-.3,x+.17,-.12-run-.06,z0+.42));pot(k,x,-.12-run-.23,z0+.42,1.25,x>0?1:0)})
  })})
}
// Paths, kerbs, lamps and seats in the yard.
function yardFinish(k){
 const Z=zCourt32,half=(P,a,b)=>P.slice(a,b),W=off(LINE32,-1.17),V=off(LINE32,1.17),kb={w:.12,h:.1,colour:'#b9b0a0'}
 turn(k,KEEP,(x,y)=>sat((y+40)/30),()=>{
  kerb(k,[[W[3][0],W[3][1]],...half(W,4,6),[9.85,-25.35]],()=>FLOOR+.05,kb);kerb(k,[[V[3][0],V[3][1]],...half(V,4,6)],()=>FLOOR+.05,kb)
  kerb(k,[from(4.7,1.7),from(6.4,1.7)],()=>FLOOR+.06,kb);kerb(k,[from(4.7,-1.7),from(11.6,-1.7)],()=>FLOOR+.06,kb)
  // two pots on plinths at the entrance, a seat under the garden wall
  for(const s of [-1.95,1.95]){const [x,y]=from(4.55,s);k.piece({},()=>k.frame(x,y,FLOOR,63,()=>{k.use('limewash',PALE,()=>pier(k,0,0,0,.62,.44));pot(k,0,0,.62,1.7,s>0?3:4)}))}
  bench(k,5.6,-19.6,FLOOR+.06,128);bench(k,6.6,-27.6,FLOOR+.06,96);lampAt(k,gasLamp(k,8.6,-31.2,FLOOR,{foot:.3}),.95,10,3.5)
 })
 turn(k,PASS,(x)=>sat((x-10)/16),()=>{
  kerb(k,[[24.4,-40.8],[22.9,-37.8],[16.2,-37.45],[14.3,-36.6]],()=>FLOOR+.05,kb);kerb(k,[[25.6,-42.6],[24,-39.95],[16.2,-39.75],[12.6,-38.4]],()=>FLOOR+.03,kb)
  bed(k,circle(20,-37.0,.62,12,.42),()=>FLOOR,{seed:51});lampAt(k,gasLamp(k,14.6,-40.7,zBank(14.6,-40.7),{foot:.35}),.95,10,2.66);lampAt(k,gasLamp(k,26.6,-40.3,zBank(26.6,-40.3),{foot:.35}),.95,10,2.66)
  // service gate and fence that close the working yard beside the block
  k.side(25.1,-36.0,33.2,-36.0,FLOOR,L=>{k.use('timber','#59664f',()=>{for(let i=0;i<=5;i++)k.piece({},()=>k.box(L*i/5-.05,-.05,-.3,L*i/5+.05,.05,1.75));for(const h of [.35,1.5])k.piece({},()=>k.box(0,-.01,h,L,.045,h+.08,''));const n=round(L/.13);for(let i=0;i<n;i++)k.piece({},()=>k.box(L*i/n+.008,-.035,.08,L*(i+1)/n-.008,-.012,1.66+.03*(i%2),''))})})
 })
}
// ---------------------------------------------------------------- walls that hold the hill behind the forecourt (1950s) and behind the tower (1990s)
function hillWalls(k){
 const DB=off([[42.5,-9],[45,-9],[62.6,-9.6],[77.9,-12]],-.14),DS2=off([[77.9,-12.1],[77.9,-47.6]],-.14),AL=off([[-42.6,-8.0],[-25.4,9.2],[-5,10.8],[1.5,7.2],[4.7,4.6]],-.14),lev=()=>FLOOR,up=(d)=>(x,y)=>max(FLOOR+.12,hillside(x,y+d)+.2)
 for(const [P,B,s,o] of [[DB,[.01,.45],700,{}],[DS2,[.01,.45],720,{}],[AL,[.52,.93],740,{h:[.62,.82],w:[1,2.1]}]]){
  const T=(x,y)=>s===720?max(FLOOR+.12,hillside(x+.4,y)+.2):up(.5)(x,y),low=(x,y)=>s===740?ground(x,y,4)-.3:FLOOR
  wallAlong(k,even(P,6),low,T,{h:[.42,.6],w:[.6,1.5],wild:.1,rough:.022,joint:'#8f887a',tones:['#938b7d','#8a8274','#9c9486','#857d6f'],...o,seed:s,born:(x,y,z)=>mix(...B,sat((z-7)/8))})
  turn(k,B,()=>.92,()=>{backOf(k,P,T,.38);k.use('stucco','#a9a192',()=>cope(k,even(P,2.4).map(p=>[...p,T(...p)]),COPE(.4),9));k.use('steel','#8b8f8c',()=>{const o=off(even(P,2.4),.2);for(let i=0;i<o.length-1;i++)k.piece({},()=>{for(const h of [.5,1.0])k.tube([o[i],o[i+1]].map(p=>[...p,T(...p)+h]),.02,5);k.cylinder(o[i][0],o[i][1],T(...o[i]),T(...o[i])+1.02,.022,.022,6)})})})
 }
 // outer face of the forecourt towards the temple, down to the slope
 {const O=[[78.06,-48.68],[78.02,-17.2]],B=[.01,.45];wallAlong(k,even(O,6),(x,y)=>hillside(x+.3,y),()=>FLOOR-.03,{h:[.44,.62],w:[.6,1.5],wild:.1,rough:.03,seed:760,born:(x,y,z)=>mix(...B,sat((z-1)/8))});turn(k,B,()=>.92,()=>k.use('stucco','#a9a192',()=>cope(k,even(O,2.4).map(p=>[...p,FLOOR-.03]),COPE(.36),9)))}
 k.fine(()=>{for(const [P,B] of [[DB,[.01,.45]],[AL,[.52,.93]]]){const S=lengths(P);for(let s=2;s<S.at(-1)-1;s+=3.1){const [x,y,dx,dy]=along(P,S,s);k.piece({birth:mix(...B,.5)},()=>k.frame(x,y,0,atan2(dy,dx)*DEG,()=>weep(k,0,FLOOR+.7)))}}})
}
// ---------------------------------------------------------------- the street front of the 1950s
// Read from the photograph of 1957. Frame: x is the site's x, y 0 the lot line, the street on the negative side.
const front56=(k,fn)=>k.frame(0,-47.176,0,-1.115,fn),WHITE='#dcd8cd'
// Coping and foot of the stair parapet; holes by stretch: first, spacing, number.
const COPING=[[3.8,7.93],[7.5,7.93],[11.42,5.99],[17.3,5.98],[21.6,4.43],[27.4,4.33]],BAND=[[3.8,6.9],[7.68,6.87],[11.55,4.93],[17.3,4.75],[21.6,3.4],[27.4,3.27]]
const HOLES=[[4.19,.55,6],[8.37,.462,7],[12.13,.572,9],[17.6,.535,8],[22.2,.57,4]],PT=.2 // thickness
// West of x 11.5 the wall line bends towards the temple road; what stands there is turned with it.
const bend=(k,x,fn)=>x<11.53?k.frame(11.5,0,0,-5.64,()=>k.frame(-11.5,0,0,0,fn)):fn(),proud=(k,x,fn)=>bend(k,x,()=>k.frame(0,-.052,0,0,fn)) // the parapet stands a little in front of the old stones
const copeZ=x=>steps(COPING,x),bandZ=x=>steps(BAND,x)
// Upright of the parapet between x0 and x1 with a round hole at c (or none), its raised ring and string line.
function holed(k,x0,x1,c){
 const b=x=>bandZ(x)+.3,t=x=>copeZ(x)-.14,r=.14,zc=c===undefined?0:copeZ(c)-.46,n=k.detail<.6?8:14,side=[[x0,b(x0)],[x1,b(x1)],[x1,t(x1)],[x0,t(x0)]]
 if(c===undefined){for(const [y,s] of [[0,1],[PT,-1]]){const q=side.map(([x,z])=>[x,y,z]);k.face(s>0?q:q.reverse())}return}
 const A=[...Array.from({length:n},(_,i)=>i/n*2*PI),...side.map(([x,z])=>(atan2(z-zc,x-c)+2*PI)%(2*PI))].sort((p,q)=>p-q).filter((v,i,a)=>!i||v-a[i-1]>1e-4),out=a=>{const dx=cos(a),dz=sin(a);let m=1e9;for(let i=0;i<4;i++){const [px,pz]=side[i],[qx,qz]=side[(i+1)%4],ex=qx-px,ez=qz-pz,D=dx*ez-dz*ex;if(abs(D)<1e-9)continue;const u=((px-c)*ez-(pz-zc)*ex)/D,v=((px-c)*dz-(pz-zc)*dx)/D;if(u>0&&v>-1e-6&&v<1+1e-6)m=min(m,u)}return [c+dx*m,zc+dz*m]}
 for(let i=0;i<A.length;i++){const a=A[i],e=A[(i+1)%A.length],h=q=>[c+cos(q)*r,zc+sin(q)*r],H=h(a),K=h(e),P=out(a),Q=out(e);for(const [y,s] of [[0,1],[PT,-1]]){const f=[[H[0],y,H[1]],[P[0],y,P[1]],[Q[0],y,Q[1]],[K[0],y,K[1]]];k.face(s>0?f:f.reverse())}
  k.face([[H[0],0,H[1]],[K[0],0,K[1]],[K[0],PT,K[1]],[H[0],PT,H[1]]],{normals:[a,e,e,a].map(q=>[-cos(q),0,-sin(q)])})}
 k.fine(()=>{const R=[[r,-.006],[r+.012,-.026],[r+.075,-.026],[r+.09,0]];for(let i=0;i<n;i++){const a=i/n*2*PI,e=(i+1)/n*2*PI,p=(q,[s,y])=>[c+cos(q)*s,y,zc+sin(q)*s];for(let j=0;j<3;j++)k.face([p(a,R[j]),p(a,R[j+1]),p(e,R[j+1]),p(e,R[j])])}
  const l=[[x0,c-r-.09],[c+r+.09,x1]];for(const [u,v] of l){const z=x=>copeZ(x)-.46;k.face([[u,-.014,z(u)-.012],[v,-.014,z(v)-.012],[v,-.014,z(v)+.012],[u,-.014,z(u)+.012]]);k.face([[u,-.014,z(u)+.012],[v,-.014,z(v)+.012],[v,0,z(v)+.02],[u,0,z(u)+.02]])}},.5)
}
// Length of moulding between two x following a level line; prof is [y,z] counter-clockwise seen from the right.
const along56=(k,x0,x1,z,prof,xs=[])=>{const X=[x0,...xs.filter(x=>x>x0+.01&&x<x1-.01),x1];for(let i=0;i<X.length-1;i++){const a=X[i],b=X[i+1];prof.forEach((p,j)=>{const q=prof[(j+1)%prof.length];k.face([[a,p[0],z(a)+p[1]],[b,p[0],z(b)+p[1]],[b,q[0],z(b)+q[1]],[a,q[0],z(a)+q[1]]].reverse())})}k.face(prof.map(([y,h])=>[x1,y,z(x1)+h]));k.face(prof.map(([y,h])=>[x0,y,z(x0)+h]).reverse())}
const BLOCKTONES=['#8d867a','#7f786c','#979084','#867f73','#a09a8d','#777065']
function frontStructure(k){
 const by=(x,z)=>.04+.72*sat(z/8.4)+.08*sat((x-3)/75)
 front56(k,()=>{
  const v=x=>pave(x,-47.2-x*.0195)
  // wall of small squared blocks to the right of the entrance, its slit window, and rendered masonry under the foot of the stair
  const wallB=(x0,x1,z0,z1,s)=>k.side(x0,0,x1,0,0,L=>masonry(k,L,x=>z0??v(x0+x),()=>z1,{seed:s,h:[.29,.33],w:[.32,.47],wild:.03,rough:.012,joint:'#5f5a50',tones:BLOCKTONES,born:(x,z)=>by(x0+x,z)}))
  wallB(36.3,39.4,null,6.98,800);wallB(40.02,59.8,null,6.98,801);wallB(39.4,40.02,null,2.1,802);wallB(39.4,40.02,4.76,6.98,803)
  k.piece({birth:.6},()=>{k.use('timber','#33302a',()=>{k.box(39.42,.1,2.1,39.5,.2,4.32,'k');k.box(39.92,.1,2.1,40.0,.2,4.32,'k');for(let i=0;i<14;i++)k.face([[39.5,.12,2.14+i*.155],[39.92,.12,2.14+i*.155],[39.92,.19,2.28+i*.155],[39.5,.19,2.28+i*.155]])});k.use('stucco','#8a8477',()=>{k.box(39.38,0,4.3,40.04,.4,4.78,'kb')})})
  // its first strips lie behind the last old stones; rain has drawn dark runs over the rest, as in 1957
  k.use('stucco','#a8a191',()=>{const n=k.detail<.6?16:44,m=5,X=i=>mix(23.9,27.43,i/n),f=(x,z)=>{const w=vn(x*5.3+z*.12,z*.33+3)*.6+vn(x*13.7,z*.5+9)*.42;return (1-.6*sat((w-.44)*1.7)*(.4+.6*sat((z-v(x))/2.4)))*(.74+.26*sat((z-v(x))/.5))*(.88+.2*vn(x*1.1,z*1.3))}
   for(let i=0;i<n;i++){const a=X(i),b=X(i+1),y=b<24.45?.016:-.012,z0=v(a)-.4,z1=bandZ(b)+.05,B=k.solid,q0=B.n;k.piece({birth:by(24.4+(i>>3)*.61,1.5),style:'grow'},()=>{for(let j=0;j<m;j++){const p=mix(z0,z1,j/m),q=mix(z0,z1,(j+1)/m);k.face([[a,y,p],[b,y,p],[b,y,q],[a,y,q]])}});for(let q=q0;q<B.n;q++){const g=Math.sqrt(f(B.pos[q*3],B.pos[q*3+1]));for(let e=0;e<3;e++)B.tint[q*4+e]*=g}}})
  // stair: treads from the forecourt down to the street door
  const F=[[7.6,11.45,13,7.1,5],[17.3,21.6,10,5,3.4],[26.4,30.5,15,3.4,1.1]];k.use('concrete','#a59f92',()=>{for(const [a,b,n,z0,z1] of F)for(let i=0;i<n;i++){const x=a+(b-a)*i/n,q=(b-a)/n,h=(z0-z1)/n,z=z0-(i+1)*h;bend(k,x,()=>k.piece({birth:.12+.5*sat(z/7),style:'grow'},()=>{k.box(x-.02,PT,z-.3,x+q,2.08,z,'kf');if(!i&&a<8)k.face([[x,2.08,z],[x,PT,z],[x,PT,z+h],[x,2.08,z+h]].reverse())}))}
   for(const [a,b,z] of [[11.45,17.3,5],[21.6,26.4,3.4],[30.5,35.68,1.1]])k.piece({birth:.12+.5*sat(z/7),style:'grow'},()=>k.box(a,PT,z-.3,b,2.08,z,'kf'))})
  // back wall of the stair, holding the forecourt
  const BW=[...range(3.75,11.5,1.55),...range(11.5,35.7,1.73).slice(1)],low=x=>steps(STAIR,x)-.45,behind=x=>x<12?zBank56(x,streetY(x)+2.7):FLOOR,hi=x=>x<12?max(FLOOR,behind(x))+.12:FLOOR-.02;for(let i=0;i<BW.length-1;i++)bend(k,BW[i],()=>{const a=BW[i],b=BW[i+1],z0=min(low(a),low(b)),m=2;k.use('stucco',a>22.6?'#57534a':'#625d52',()=>{for(let j=0;j<m;j++){const q=x=>mix(z0,hi(x),j/m),s=x=>mix(z0,hi(x),(j+1)/m);k.piece({birth:by(a,(q(a)+s(a))/2),style:'grow'},()=>{k.face([[a,2.1,q(a)],[b,2.1,q(b)],[b,2.1,s(b)],[a,2.1,s(a)]]);if(j){k.face([[a,2.1,s(a)],[b,2.1,s(b)],[b,2.4,s(b)],[a,2.4,s(a)]]);k.face([[b,2.4,hi(b)-1.3],[a,2.4,hi(a)-1.3],[a,2.4,hi(a)],[b,2.4,hi(b)]])}})}})})
  k.use('stucco','#b8b2a3',()=>{
   k.piece({birth:.3},()=>k.box(35.68,PT,.5,35.98,2.4,6.4,'k'));bend(k,3.8,()=>k.piece({birth:.5},()=>k.box(3.66,-.05,6.7,3.84,2.4,7.9,'b')))
   k.piece({birth:.3},()=>k.face([[30.7,1.5,.9],[35.6,1.5,.9],[35.6,1.5,3.9],[30.7,1.5,3.9]],{tint:'#26231f'}))})
  // slab that carries the forecourt over the foot of the stair, with its beam towards the street
  k.piece({birth:.8,style:'drop'},()=>k.use('concrete','#a39d90',()=>{k.box(23.4,.02,6.45,36.0,2.38,7.108,'');for(const x of [26.2,29.2,32.6])k.box(x,.2,6.2,x+.25,2.1,6.45,'t')}))
  // white front: column, frame of the wide opening, panel that takes the portal
  k.use('paintwall',WHITE,()=>{const y=-.06,B=(b,...q)=>k.piece({birth:b,style:'grow'},()=>k.box(...q));B(.62,24.4,y,4.3,24.9,.42,6.3,'bt');B(.66,24.4,y,6.3,29.2,.42,7.0,'t')
   k.piece({birth:.64,style:'grow'},()=>{k.box(29.2,y,4.3,29.86,.42,7.0,'btl');k.face([[29.2,y,4.3],[29.2,y,6.3],[29.07,.42,6.3],[29.07,.42,4.3]])})
   // panel in courses with sunk joints; the door stands in the gap
   const Z=[v(30)-.35,1.56,2.28,2.98,3.69,4.3],g=.012;for(let i=0;i<5;i++){k.piece({birth:.2+i*.09,style:'grow'},()=>{const z0=Z[i]+g,z1=Z[i+1]-g;k.box(27.4,y,z0,30.93,.3,z1,'k');if(Z[i]<3.6)k.box(35.3,y,z0,36.3,.3,z1,'k');k.box(27.4,y+.03,z0-2*g,30.93,.3,z0,'btk');k.box(35.3,y+.03,z0-2*g,36.3,.3,z0,'btk')})}
   k.piece({birth:.58,style:'grow'},()=>k.box(30.93,y,3.6,35.3,.3,4.3,'kt'));k.piece({birth:.66,style:'grow'},()=>{k.box(29.86,y-.03,4.3,36.14,.3,6.62,'kt');k.box(29.86,y-.03,6.62,36.3,.3,7.0,'kt')})
   k.piece({birth:.7,style:'grow'},()=>k.box(36.14,y,4.3,36.3,.3,6.62,'kt'))})
  // parapet of the stair with round openings
  k.use('paintwall',WHITE,()=>{for(const [x0,s,n] of HOLES)for(let i=0;i<n;i++)proud(k,x0,()=>k.piece({birth:.7+.14*sat((27-x0-i*s)/24),style:'grow'},()=>{const c=x0+i*s;holed(k,c-s/2,c+s/2,c)}))
   const ends=[3.8,...HOLES.flatMap(([a,s,n])=>[a-s/2,a+(n-.5)*s]),24.4];for(let i=0;i<ends.length;i+=2)if(ends[i+1]-ends[i]>.03){const a=ends[i],b=ends[i+1],m=[a,...[...COPING,...BAND,[11.5]].map(p=>p[0]).filter(x=>x>a+.02&&x<b-.02),b].sort((p,q)=>p-q);for(let j=0;j<m.length-1;j++)if(m[j+1]-m[j]>.004)proud(k,m[j],()=>k.piece({birth:.74,style:'grow'},()=>holed(k,m[j],m[j+1])))}
   k.piece({birth:.7,style:'grow'},()=>k.box(24.4,-.052,3.6,27.4,PT,4.3,'b'))
   const kn=COPING.map(p=>p[0]);for(const [a,b] of [[3.8,7.68],[7.68,11.5],[11.5,11.55],[11.55,17.3],[17.3,21.6],[21.6,27.4]])proud(k,a,()=>k.piece({birth:.68,style:'grow'},()=>along56(k,a,b,bandZ,[[-.05,0],[.24,0],[.24,.3],[0,.3],[-.05,.265]])))
   k.piece({birth:.7},()=>k.face([[27.4,-.05,3.27],[27.4,.2,3.27],[27.4,.2,4.3],[27.4,-.05,4.3]]))})
 })
 // rough rock face left standing at the temple end until the North Wing: broken ledges, dark in the clefts
 k.use('concrete','#81796a',()=>{const n=k.detail<.6?24:56,m=k.detail<.6?8:19,bump=(x,z)=>{const u=x/1.9+.45*sin(z*1.3)+.3*sin(x*.8),t=z/1.25+.4*sin(x*.9+1),i=floor(u),j=floor(t),e=q=>sat((q-.86)/.14),a=mix(h2(i,j),h2(i+1,j),e(u-i)),b=mix(h2(i,j+1),h2(i+1,j+1),e(t-j));return .5*mix(a,b,e(t-j))+.26*vn(x*1.1+4,z*1.3)+.12*vn(x*3.7,z*4.1+9)}
  const P=(i,j)=>{const x=59.75+18.4*i/n,z0=pave(x,-48.5)-.4,q=j/m,e=j===0||j===m?0:1,z=mix(z0,FLOOR-.04,q);return [x+(vn(i*1.3,j*1.7)-.5)*.2*(i&&i<n?1:0),streetY(x)+.12+q*.34-bump(x,z)*.8*e,z+(vn(i*.8,j+7)-.5)*.22*e]},B=k.solid,N=(i,j)=>{const a=P(max(0,i-1),j),b=P(min(n,i+1),j),c=P(i,max(0,j-1)),d=P(i,min(m,j+1)),u=b.map((v,q)=>v-a[q]),w=d.map((v,q)=>v-c[q]),x=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=hypot(...x)||1;return x.map(v=>v/l)}
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){const q=[P(i,j),P(i+1,j),P(i+1,j+1),P(i,j+1)],h=[N(i,j),N(i+1,j),N(i+1,j+1),N(i,j+1)],s=B.n,tri=(...t)=>k.face(t.map(g=>q[g]),{normals:t.map(g=>h[g])});k.piece({birth:.92+.04*j/m,style:'grow'},()=>{if((i+j)%2){tri(0,1,2);tri(0,2,3)}else{tri(0,1,3);tri(1,2,3)}
    for(const [e,s] of [[0,1],[n-1,-1]])if(i===e){const a=P(s>0?0:n,j),b=P(s>0?0:n,j+1),w=q=>[q[0],streetY(q[0])+.1,q[2]],f=[w(a),a,b,w(b)];k.face(s>0?f:f.reverse())}})
   for(let q=s;q<B.n;q++){const x=B.pos[q*3],z=B.pos[q*3+1],d=streetY(x)+.12+.34*sat(z/7)+B.pos[q*3+2],g=Math.sqrt((.5+.75*sat(d/.62))*(.8+.35*vn(x*.7,z*.5))*(1-.35*sat(vn(x*2.3,z*.22)*2.2-1.2)));for(let e=0;e<3;e++)B.tint[q*4+e]*=g}}})
  k.use('concrete','#a59f92',()=>onStreet(k,59.8,77.9,L=>k.piece({birth:.6},()=>k.box(0,.02,FLOOR-.12,L,.62,FLOOR+.1,'b'))))
}
// Pagoda-like entrance on the street, copings, forecourt parapet, lettering and lamps.
function frontFinish(k,signs){
 front56(k,()=>{
  // two-step coping of the stair parapet; behind it stepped blocks for flower pots
  k.use('paintwall','#e2ded3',()=>{for(const [a,b] of [[3.8,7.5],[7.5,11.42],[11.42,11.5],[11.5,17.3],[17.3,21.6],[21.6,24.4]])proud(k,a,()=>k.piece({birth:.1+.2*sat((24-a)/20)},()=>{along56(k,a,b,copeZ,[[-.035,-.14],[PT+.03,-.14],[PT+.03,-.07],[-.035,-.07]]);along56(k,a,b,copeZ,[[-.07,-.07],[PT+.06,-.07],[PT+.06,-.01],[PT+.04,0],[-.05,0],[-.07,-.015]])}))
   for(const [a,b] of [[11.53,11.98],[16.86,17.38]])proud(k,a,()=>k.piece({birth:.34},()=>k.box(a,-.09,copeZ(a)-.02,b,PT+.08,copeZ(a)+.085,'b')))
   const S=[[7.77,.605,6],[17.4,.7,6]];for(const [x0,s,n] of S)for(let i=0;i<n;i++){const a=x0+i*s,z=copeZ(a)+(x0<9?.08:.0);bend(k,a,()=>k.piece({birth:.2+.01*i},()=>k.box(a,PT-.045,copeZ(a+s)-.29,a+s-.012,PT+.4,z,'')))} // cantilevered, clear of the round openings
   k.piece({birth:.25},()=>k.box(12.05,PT-.045,5.7,16.8,PT+.36,5.76,''));k.piece({birth:.25},()=>k.box(21.75,PT-.045,4.12,24.38,PT+.34,4.18,''));k.piece({birth:.22},()=>k.box(24.36,-.1,4.27,29.24,.44,4.35,'k'))
   k.use('timber','#8a8474',()=>{for(const [a,b,z] of [[12.05,16.9,6.3],[17.6,21.4,5.6]])k.piece({birth:.44},()=>{k.box(a,1.72,z-.05,b,2.09,z,'k');for(let x=a+.3;x<b;x+=1.4)k.box(x,1.98,z-.4,x+.06,2.09,z-.05,'kt')})}) // a second row of pots stands on boards along the back wall
   for(const x of [11.75,17.12])k.piece({birth:.3},()=>k.face([[x-.17,-.012,bandZ(x)+.3],[x+.17,-.012,bandZ(x)+.3],[x+.17,-.012,copeZ(x)-.14],[x-.17,-.012,copeZ(x)-.14]]))})
  // dark body of the creeper that covers the back wall of the stair; from afar the leaves alone would let the wall show
  k.use('flat','#1c2413',()=>{const n=48,x0=11.9,x1=23.36,low=x=>steps(STAIR,x)+.12+.3*vn(x*1.9,2),hi=x=>FLOOR-.02-.42*vn(x*1.3,5)*sat((x-13)/3+.4),B=(i,j)=>{const x=mix(x0,x1,i/n);return [x,2.085-.04*sin(PI*min(1,(j+.4)/3.3)),mix(low(x),hi(x),j/3)]},N=[0,1,2,3].map(()=>[0,-.95,.3]);for(let i=0;i<n;i++)k.piece({birth:.9+.06*vn(i*.3,1)},()=>{for(let j=0;j<3;j++)k.face([B(i,j),B(i+1,j),B(i+1,j+1),B(i,j+1)],{normals:N,tint:shade('#1c2413',.6+.9*vn(i*.9,j*1.7+3))})})})
  // posts and wires for the creeper over the stair
  k.use('iron','#59605c',()=>{const X=[12.7,14.6,16.5,18.6,20.7,22.8],top=x=>7.35;for(const x of X)k.piece({birth:.42},()=>k.cylinder(x,PT+.17,copeZ(x)-.4,top(x),.022,.022,6));k.piece({birth:.44},()=>{k.tube([[12.6,PT+.17,7.33],[23.3,PT+.17,7.33]],.018,5);k.tube([[12.6,1.2,7.38],[23.3,1.2,7.38]],.014,5);for(const x of X)k.tube([[x,PT+.17,7.35],[x,2.2,7.4]],.014,5)})
   k.piece({birth:.46},()=>{const X=range(7.8,14.6,1.36),h=x=>x<12?max(FLOOR,zBank56(x,streetY(x)+2.7))+.12:FLOOR;for(const x of X)k.cylinder(x,2.25,h(x)-.05,h(x)+.98,.018,.018,6);for(const q of [.5,.96])k.tube([7.8,10,12,14.6].map(x=>[x,2.25,h(x)+q]),.018,6);k.tube([[7.8,2.25,h(7.8)+.96],[7.8,.3,8.3]],.018,6)})
   k.piece({birth:.4},()=>{for(const [a,b] of [[7.65,11.4],[11.55,17.3],[17.3,21.6],[21.6,26.2]])bend(k,a,()=>k.tube([[a,2.03,steps(STAIR,a)+.95],[b,2.03,steps(STAIR,b)+.95]],.02,6))})})
  // forecourt parapet: ledge, solid band, stub posts, coping; it turns back along the stair
  const run=(L,b,dz=0)=>{const at=(x0,x1,...q)=>k.piece({birth:b},()=>k.box(x0,q[0],q[1]-dz,x1,q[2],q[3]-dz,q[4]));k.use('paintwall',WHITE,()=>{const n=max(1,round(L/2.6));for(let i=0;i<n;i++){const x0=L*i/n,x1=L*(i+1)/n-.004;at(x0,x1,-.1,6.98,.2,7.1,'');at(x0,x1,0,7.1,.18,7.7,'bt');at(x0,x1,-.02,7.7,.2,7.73,'');at(x0,x1,-.07,7.94,.25,8.06,'')}const m=max(2,round(L/.62));for(let i=0;i<m;i++)at(L*(i+.5)/m-.11,L*(i+.5)/m+.11,.0,7.73,.18,7.94,'tb')})}
  k.side(24.46,0,59.8,0,0,L=>run(L,.5));k.side(24.45,2.15,24.45,0,0,L=>run(L-.02,.52,.005));k.side(14.6,2.15,24.45,2.15,0,L=>run(L-.02,.54))
  k.use('stucco','#a9a294',()=>{k.piece({birth:.56},()=>k.box(24.7,.36,7.1,59.7,.68,7.66,'b'))}) // shelf for the pots
  // ---- portal: dark stepped frame, name panel, tiled canopy, recessed doors
  const D='#3c3d36',dark=(x0,z0,x1,z1,y)=>k.piece({birth:.6},()=>{for(const s of [0,1]){const a=s?66.3-x1:x0,b=s?66.3-x0:x1;k.box(a,-y,z0,b,-.08,z1,'k')}})
  k.use('polished',D,()=>{dark(30.9,4.15,31.58,4.92,.2);dark(30.97,4.94,31.56,5.32,.17);dark(30.93,5.34,31.6,5.5,.2);k.piece({birth:.64},()=>{const T=[[30.84,5.5],[35.46,5.5],[35.46,5.62],[33.15,5.83],[30.84,5.62]],y=-.24;k.face(T.map(([x,z])=>[x,y,z]));for(let i=0;i<5;i++){const a=T[i],b=T[(i+1)%5];k.face([[a[0],-.08,a[1]],[b[0],-.08,b[1]],[b[0],y,b[1]],[a[0],y,a[1]]])}})})
  const cn=signs.text('院醫和養',{font:'serif',weight:700,size:150,colour:'#23211d',gap:.75,padX:.05,padY:.02});k.piece({birth:.66},()=>{k.use('limewash','#cfcabd',()=>k.box(31.56,-.12,4.6,34.74,-.08,5.5,'kb'));const h=.46;k.sign(cn,33.15-h*cn.aspect/2,4.88,h*cn.aspect,h,{y:-.127,depth:.02,edge:'#1b1a17'})})
  const e1=signs.text('HONG KONG SANATORIUM',{font:'roman',weight:700,size:120,colour:'#3a3934',padX:.02,padY:.02}),e2=signs.text('& HOSPITAL',{font:'roman',weight:700,size:120,colour:'#3a3934',padX:.02,padY:.02});for(const [e,x,z,w] of [[e1,30.44,6.36,5.2],[e2,31.9,5.98,2.36]])k.piece({birth:.7},()=>k.sign(e,x,z,w,w/e.aspect,{y:-.1,depth:.035,edge:'#46443d'}))
  canopy56(k)
  // recess: side walls, soffit, lattice panels, a pair of glazed doors, step
  k.piece({birth:.5},()=>{k.use('polished','#45463f',()=>{k.face([[30.945,1.3,.6],[30.945,-.06,.6],[30.945,-.06,3.6],[30.945,1.3,3.6]].reverse());k.face([[35.285,-.06,.6],[35.285,1.3,.6],[35.285,1.3,3.6],[35.285,-.06,3.6]].reverse());for(const [a,b] of [[30.915,31.25],[34.98,35.315]])k.box(a,-.09,.6,b,.02,3.62,'b')});k.use('stucco','#6b675d',()=>k.face([[30.93,1.3,3.588],[35.3,1.3,3.588],[35.3,.02,3.588],[30.93,.02,3.588]]));k.use('granite','#8f897c',()=>{k.box(30.93,-.1,.5,35.3,1.3,1.08,'b')})})
  k.piece({birth:.75},()=>{const y=1.16;k.use('varnish','#3a2c20',()=>{k.box(31.0,y,1.05,35.24,y+.12,1.24,'b');k.box(31.0,y,3.36,35.24,y+.12,3.6,'t');for(const x of [31.0,32.0,33.09,34.16,35.12])k.box(x,y,1.1,x+.12,y+.12,3.4,'tb');k.box(31.12,y+.02,1.1,32.0,y+.1,1.75,'');k.box(34.28,y+.02,1.1,35.12,y+.1,1.75,'')
    for(const [a,b,z] of [[31.12,32.0,1.75],[32.12,33.09,1.12],[33.21,34.16,1.12],[34.28,35.12,1.75]]){for(let i=1;i<3;i++)k.box(a+(b-a)*i/3-.016,y+.03,z,a+(b-a)*i/3+.016,y+.08,3.38,'tb');for(let q=z+.5;q<3.3;q+=.48)k.box(a,y+.035,q,b,y+.075,q+.032,'lr')}});for(const [a,b,z] of [[31.12,32.0,1.75],[32.12,33.09,1.12],[33.21,34.16,1.12],[34.28,35.12,1.75]])k.glass(a,z,b,3.38,{y:y+.055,type:'old',tint:'#c6cfc6'});k.use('gold','#a98a4a',()=>{for(const x of [33.0,33.27])k.box(x,y-.05,1.95,x+.03,y,2.35)})})
  k.lamp(33.1,.5,3.3,{power:.4,radius:5,colour:BULB})
  // small sign on the left: the way in for cars
  const m=signs.text('MOTOR ENTRANCE\n◄━━━\n門  車  汽',{font:'grotesk',weight:700,size:60,colour:'#2b2a26',align:'center',lead:1.25,padX:.02,padY:.04})
  k.piece({birth:.8},()=>k.sign(m,28.15,1.75,1.05,1.05/m.aspect,{y:-.068}))
 })
 // small arched service door in the old wall, with an iron lattice
 front56(k,()=>bend(k,8.4,()=>k.piece({birth:.9},()=>{const x0=8.1,x1=8.86,z0=pave(8.4,-47.1)-.05,zs=2.86,c=(x0+x1)/2,r=(x1-x0)/2,A=Array.from({length:7},(_,i)=>{const a=PI*i/6;return [c+cos(a)*r,zs+sin(a)*r*.62]}),R=[[x0,z0],[x1,z0],...A];k.use('paint','#1b1b19',()=>k.face(R.map(([x,z])=>[x,-.062,z])));k.use('iron','#3d423e',()=>{for(let i=1;i<5;i++){const x=x0+(x1-x0)*i/5;k.box(x-.011,-.085,z0,x+.011,-.064,zs+.18,'kb')}for(let z=z0+.3;z<zs;z+=.38)k.box(x0,-.08,z,x1,-.064,z+.03,'k')});k.use('stucco','#8f8979',()=>{for(const s of [0,1]){const a=s?x1:x0-.1;k.box(a,-.09,z0,a+.1,-.0,zs,'kb')}for(let i=0;i<6;i++){const a=A[i],b=A[i+1],o=([x,z])=>[c+(x-c)*1.25,zs+(z-zs)*1.42];const p=o(a),q=o(b);k.face([[a[0],-.09,a[1]],[p[0],-.09,p[1]],[q[0],-.09,q[1]],[b[0],-.09,b[1]]]);k.face([[p[0],-.09,p[1]],[p[0],.0,p[1]],[q[0],.0,q[1]],[q[0],-.09,q[1]]])}})})))
 // ---- forecourt: expansion joints, planter below the gable, lamp standards, dividing wall with pots
 k.use('asphalt','#4a4842',()=>{const z=FLOOR+.011,j=(a,b)=>k.piece({birth:.3},()=>k.side(...a,...b,z,L=>k.face([[0,-.011,0],[L,-.011,0],[L,.011,0],[0,.011,0]])));for(let x=17;x<77;x+=4.05)j([x,x<24.6?-44.2:-46.6],[x,x<24.6?-36.6:-39.2]);for(const y of [-41.3,-44.0])j([14,y],[77.4,y]);j([25,-39.2],[46,-39.2])})
 const brick=(x0,x1,y0,y1,z)=>{k.piece({birth:.45},()=>{k.use('paver','#c2bbac',()=>k.box(x0,y0,FLOOR-.1,x1,y1,z,'bkt'));k.use('stucco','#cdc6b6',()=>{k.box(x0-.03,y0-.03,z,x1+.03,y0+.17,z+.06,'b');for(const x of [x0-.03,x1-.14])k.box(x,y0+.17,z,x+.17,y1,z+.06,'bkf')});k.use('ground','#56463a',()=>k.face([[x0,y0+.1,z+.01],[x1,y0+.1,z+.01],[x1,y1,z+.01],[x0,y1,z+.01]]))})}
 brick(17.75,24.45,-36.4,-35.74,7.5)
 // darker path along the plant beds of the wing, dark paving where the cars stop under the porch
 k.use('paver','#6f6b62',()=>{for(let i=0;i<8;i++)k.piece({birth:.34+.01*i},()=>{const a=24.9+i*2.5,b=a+2.5;k.face([[a,-37.45,FLOOR+.012],[b,-37.45,FLOOR+.012],[b,-36.37,FLOOR+.012],[a,-36.37,FLOOR+.012]])});k.piece({birth:.42},()=>k.face([[54.5,-43.1],[55.1,-40.6],[54.3,-38.8],[46.6,-36.38],[44.9,-36.38],[44.9,-37.45],[45.9,-38.2],[46.5,-39.6],[46.7,-43.1],[47.5,-43.95],[53.5,-43.95]].map(([x,y])=>[x,y,FLOOR+.019])))})
 // wall that parted the car yard from the sitting-out place
 k.piece({birth:.5},()=>k.side(66.5,-31.6,66.1,-46.6,FLOOR,L=>{k.use('paintwall',WHITE,()=>{k.box(0,0,-.1,L,.22,.78,'bt');k.box(-.03,-.04,.78,L+.03,.26,.86,'')});for(let x=1.2;x<L;x+=3.1)k.use('paintwall',WHITE,()=>k.box(x,-.06,-.1,x+.24,0,.78,'kb'))}))
 {const x=11.02,y=-44.1,z=zBank56(x,y);k.piece({birth:.7},()=>k.use('limewash',PALE,()=>{pier(k,x,y,z,1.02,.42);urn(k,x,y,z+1.01,.86)}))} // cement urn on the bank above the stair
 standard(k,64.2,-46.4)
}
// Hipped canopy over the street door: ribbed tiles, round tile ends, deep cornice.
function canopy56(k){
 const c=33.15,R=1.75,E=3.17,zr=4.62,ze=3.98,ye=-1.23,yw=-.1,GREEN='#4f5b49',B=.66
 k.piece({birth:.68},()=>{k.use('rooftile',GREEN,()=>{k.face([[c-E,ye,ze],[c+E,ye,ze],[c+R,yw,zr],[c-R,yw,zr]]);k.face([[c-E,yw,ze],[c-E,ye,ze],[c-R,yw,zr]]);k.face([[c+E,ye,ze],[c+E,yw,ze],[c+R,yw,zr]])})
  k.use('polished','#3a3b34',()=>{const P=[[0,0],[.0,-.07],[-.05,-.09],[-.05,-.15],[-.14,-.2],[-.14,-.28],[-.22,-.33]];for(let i=0;i<P.length-1;i++){const [a,za]=P[i],[b,zb]=P[i+1],e=t=>E+t,y=t=>ye-t;k.face([[c-e(b),y(b),ze+zb],[c+e(b),y(b),ze+zb],[c+e(a),y(a),ze+za],[c-e(a),y(a),ze+za]]);k.face([[c-e(b),yw,ze+zb],[c-e(b),y(b),ze+zb],[c-e(a),y(a),ze+za],[c-e(a),yw,ze+za]]);k.face([[c+e(b),y(b),ze+zb],[c+e(b),yw,ze+zb],[c+e(a),yw,ze+za],[c+e(a),y(a),ze+za]])}
   const e=E-.22,y=ye+.22;k.face([[c-e,.04,ze-.33],[c+e,.04,ze-.33],[c+e,y,ze-.33],[c-e,y,ze-.33]])})})
 k.fine(()=>{const n=k.detail<.6?14:30,m=5,rib=(a,b)=>k.piece({birth:.72},()=>{k.use('rooftile','#56634f',()=>k.tube([a,b],.042,6));k.use('rooftile','#66735d',()=>{const y=a[1],s=b[1]-a[1]>.02?0:1;k.face(Array.from({length:8},(_,i)=>{const t=i/8*2*PI;return s?[a[0]+(a[0]<c?-.02:.02),y-cos(t)*.05*(a[0]<c?1:-1),a[2]+sin(t)*.05]:[a[0]+cos(t)*.05,y-.02,a[2]+sin(t)*.05]}))})})
  for(let i=0;i<=n;i++){const x=c-E+.06+(2*E-.12)*i/n,d=abs(x-c),t=d<=R?1:1-(d-R)/(E-R);if(t<.06)continue;rib([x,ye,ze+.03],[x,mix(ye,yw,t),mix(ze,zr,t)+.03])}
  for(const s of [-1,1])for(let i=1;i<m;i++){const y=mix(ye,yw,i/m),t=i/m;rib([c+s*E,y,ze+.03],[c+s*mix(E,R,t),y,mix(ze,zr,t)+.03])}
  k.piece({birth:.74},()=>k.use('rooftile','#66735d',()=>{k.tube([[c-R-.04,yw-.02,zr+.03],[c+R+.04,yw-.02,zr+.03]],.075,7);for(const s of [-1,1]){k.tube([[c+s*R,yw-.02,zr+.04],[c+s*(E+.02),ye-.03,ze+.06]],.062,7);k.tube([[c+s*(E+.02),ye-.03,ze+.06],[c+s*(E+.13),ye-.12,ze+.16]],.05,6)}}))},.4)
}
// Concrete lamp standard of the fifties with a swan neck and an opal globe.
function standard(k,x,y,z=FLOOR){k.piece({birth:.85,pivot:[x,y,z]},()=>{k.use('concrete','#a8a296',()=>k.lathe([[.15,-.2],[.15,.3],[.1,.36],[.07,3.4],[.085,3.42],[0,3.46]],x,y,z,8));k.use('iron','#4c5450',()=>{k.tube([[x,y,z+3.4],[x,y+.1,z+3.75],[x,y+.45,z+3.95],[x,y+.75,z+3.82]],.022,6);k.lathe([[.17,0],[.13,.09],[.03,.13]],x,y+.75,z+3.68,10)});k.use('glow','#efe6cf',()=>k.lathe([[.001,-.16],[.09,-.12],[.125,-.02],[.11,.04]],x,y+.75,z+3.66,10))});k.lamp(x,y+.75,z+3.5,{power:.42,radius:7.5,colour:BULB})}
// ---------------------------------------------------------------- 1957 to 1991: small additions to the front
const RAIL=[.02,.2],WING=[.32,.6],SIGNS=[.72,.94]
function later(k,signs){
 // pipe rail on the forecourt parapet
 turn(k,RAIL,(x)=>sat((x-20)/60),()=>front56(k,()=>k.use('steel','#a3a7a3',()=>{const X=range(24.7,59.6,2.5);for(let i=0;i<X.length;i++){k.piece({},()=>k.cylinder(X[i],.09,8.04,8.56,.019,.019,6));if(i)for(const z of [8.3,8.56])k.piece({},()=>k.tube([[X[i-1],.09,z],[X[i],.09,z]],.021,6))}for(const z of [8.3,8.56])k.piece({},()=>k.tube([[24.7,.09,z],[24.54,2.1,z],[14.8,2.29,z]],.021,6))})))
 // plain rendered wall below the North Wing, its parapet, parking bays
 turn(k,WING,(x,y,z)=>sat(z/9),()=>{front56(k,()=>{k.use('paintwall','#d3cec1',()=>{const X=range(59.8,78.05,3.04);for(let i=0;i<X.length-1;i++){const a=X[i],b=X[i+1],v=pave((a+b)/2,-48.4)-.4;for(const [z0,z1] of [[v,2.6],[2.62,4.8],[4.82,7.0]])k.piece({style:'grow'},()=>k.box(a,-.06,z0,b,.3,z1,'kbt'));k.piece({style:'grow'},()=>k.box(a-.16,-.14,v,a+.16,-.06,7.0,'kb'));k.piece({},()=>{k.box(a,-.12,7.0,b-.004,.2,7.12,'');k.box(a,0,7.12,b-.004,.18,7.94,'b');k.box(a,-.06,7.94,b-.004,.25,8.06,'')})}})
   k.use('steel','#a3a7a3',()=>{const X=range(60,77.8,2.5);X.forEach((x,i)=>{k.piece({},()=>k.cylinder(x,.09,8.04,8.56,.019,.019,6));if(i)k.piece({},()=>k.tube([[X[i-1],.09,8.56],[x,.09,8.56]],.021,6))})})})
  k.use('paint','#dcd8cc',()=>{const z=FLOOR+.022,L=(x0,y0,x1,y1)=>k.piece({birth:.55},()=>k.side(x0,y0,x1,y1,z,l=>k.face([[0,-.05,0],[l,-.05,0],[l,.05,0],[0,.05,0]])));for(let x=26.6;x<46;x+=2.55)L(x,-46.6,x-1.5,-42.3);for(let x=57.6;x<77;x+=2.6)L(x,-47,x,-42.6);L(18.5,-41.9,23.4,-41.9);L(18.5,-41.9,19.4,-41.45);L(18.5,-41.9,19.4,-42.35)
   // the forecourt of the old house became a car park
   const g=k.at;for(let u=-3.2;u<5.4;u+=2.55){const [a,b]=garden(u,3.2),[c,d]=garden(u,7.9),q=max(zLawn(a,b),zLawn(c,d))+.02;k.piece({birth:.97},()=>k.side(a,b,c,d,0,l=>k.face([[0,-.05,zLawn(a,b)+.022],[l,-.05,zLawn(c,d)+.022],[l,.05,zLawn(c,d)+.022],[0,.05,zLawn(a,b)+.022]])))}})})
 for(const [x,y] of [[43.2,-46.7],[25.6,-44.6]])turn(k,WING,()=>.9,()=>standard(k,x,y))
 // wall sign of the out-patient department near the temple
 turn(k,SIGNS,()=>.5,()=>front56(k,()=>{const w=6.4,x=66.2,T=[['養和醫院',{font:'serif',weight:700,size:190,colour:'#e9e4d6',gap:.35},1.12,4.0],['HONG KONG SANATORIUM & HOSPITAL',{font:'roman',weight:700,size:90,colour:'#e9e4d6'},.34,5.4],['日夜門診　假日照常',{font:'grotesk',weight:700,size:110,colour:'#f0d77a',gap:.1},.52,4.4],['24 HOURS OUTPATIENT SERVICE   ◄ ◄ ◄',{font:'grotesk',weight:700,size:80,colour:'#e9e4d6'},.3,5.2]]
  k.piece({},()=>{k.use('paint','#1f5a4c',()=>k.box(x,-.2,2.5,x+w,-.06,5.7,'k'));k.use('alu','#a9adab',()=>{for(const [a,b,c,d] of [[x-.05,2.45,x+w+.05,2.5],[x-.05,5.7,x+w+.05,5.75],[x-.05,2.5,x,5.7],[x+w,2.5,x+w+.05,5.7]])k.box(a,-.22,b,c,-.06,d,'k')})});let z=5.5;for(const [s,o,h,m] of T){const e=signs.text(s,{...o,padX:.03,padY:.05});let W=h*e.aspect,H=h;if(W>m){H*=m/W;W=m}z-=h;k.piece({},()=>k.sign(e,x+(w-W)/2,z+(h-H)/2,W,H,{y:-.207}));z-=.16}
 }))
}
// ---------------------------------------------------------------- planting, people and cars; the vegetation part draws what is asked for here
const WHEN5=[[-2,1.1],[1.1,1.42],[1.42,2.68],[2.68,3.64],[3.64,9]] // when each plan of the ground holds
function planting({plant,person,car}){
 const mid5=[0,1.3,2,3,5],zAt=(x,y,a,b)=>level(x,y,mid5[WHEN5.findIndex(w=>(max(a,-1)+min(b,8))/2<w[1])]),r=rng(1922)
 const P=(kind,x,y,from,to,o={})=>plant(kind,x,y,o.z??zAt(x,y,from,to)+(o.dz||0),{s:1,rot:floor(r()*360),...o,from,to})
 const Q=(kind,u,v,from,to,o)=>P(kind,...garden(u,v),from,to,o)
 // ---- wood on the natural slope inside the lot
 const homes=[[RING.central,2.2,2,5],[[[16.5,-9.6],[41,-9.6],[41,.6],[16.5,.6]],1.5,2,4]],later=['tower','phase2','podium','bastion','hut','stairhouse','kiosk','ramp','bridge'].map(k=>RING[k]).filter(Boolean)
 const clear=(x,y,s,d)=>{for(const [a,b] of [[0,0],[d,0],[-d,0],[0,d],[0,-d]])if(!inside(LOT,x+a,y+b)||PLAN[s](x+a,y+b)[0]!==zHill)return false;for(const [R,m,a,b] of homes)if(s>=a&&s<b&&(inside(R,x,y)||edge(R,x,y)<m))return false;if(s===4)for(const R of later)if(inside(R,x,y)||edge(R,x,y)<2.6)return false;return true}
 const windows=(x,y,d,fn)=>{let a=-1;for(let s=0;s<=5;s++){const ok=s<5&&clear(x,y,s,d);if(ok&&a<0)a=s;if(!ok&&a>=0){fn(a?WHEN5[a][0]:-2,WHEN5[s-1][1]);a=-1}}}
 // Right of the South Wing the slope was cut to the bare rock while it was built (photograph of 1958)
 const wood=(x,y,d,kind,o)=>windows(x,y,d,(a,b)=>{
  const [e]=near(FLOWP,FLOWS,x,y),hit=abs(e)<4.6&&y>-6,z=hillside(x,y)-.05,cut=x>54&&y>-34,put=(u,v,q)=>{if(cut&&u<3.3&&v>2.64){if(u<2.64)P(kind,x,y,u,2.64,q);if(v>3.3)P(kind,x,y,3.3,v,q)}else P(kind,x,y,u,v,q)}
  if(hit&&a<.66){put(a,min(b,.675),{...o,z});if(b>1.42)put(1,b,{...o,s:o.s*.55,z})}else put(a,b,{...o,z})})
 let row=0;for(let y=-46;y<45;y+=3.9,row++)for(let x=-66;x<79;x+=4.7){const a=x+(row&1)*2.35+r.range(-1.3,1.3),b=y+r.range(-1.2,1.2),u=r(),v=r();if(u<.2)continue;const east=a>35;wood(a,b,1.7,v<.44?'tree':v<.66?'acacia':v<.76?'pine':v<.84?'bamboo':v<.9?'banyan':'sapling',{s:r.range(.62,.98)*(v>=.84&&v<.9?.62:1)*(east&&b<-34?.8:1),v:floor(r()*4)})}
 for(let y=-46;y<45;y+=2.9)for(let x=-66;x<79;x+=3.2){const a=x+r.range(-1.3,1.3),b=y+r.range(-1.2,1.2),v=r();if(v>.8)continue;wood(a,b,.7,v<.3?'brush':v<.5?'grass':v<.65?'fern':'shrub',{s:v<.3?r.range(.5,.9):v<.65?r.range(.8,1.4):r.range(.5,.95),v:floor(r()*4)})}
 // ---- walls: ferns in the joints, creeper from the terrace
 for(let i=0;i<58;i++){const x=r.range(CORNER[0]+1,27.5),y=streetY(x),zt=copeAt(x)-1.1,z0=pave(x,y),z=mix(z0+.6,zt,Math.pow(r(),.8)),keep=keeps(x,z);P('fern',x,y-.05,-2,keep?3.62:2.66,{z,s:r.range(.22,.5)})}
 for(const [x,z,s,b] of [[-40.5,5.2,1.7,3.62],[-38.6,6.4,1.3,3.62],[-31.5,4.4,1.5,3.62],[-22,5,1.4,3.62],[-20.6,3.7,1.6,3.62],[-13,4.6,1.3,3.62],[-2.2,3.6,1.2,3.62],[6,2.4,1.5,3.62],[14.7,3,1.2,2.66],[25.4,3.2,1.4,2.66]]){const y=streetY(x);P('creeper',x,y-.04,-2,b,{z,s,rot:atan2(streetY(x+.5)-streetY(x-.5),1)*DEG})}
 // ---- 1922: trees and beds of the pleasure garden
 const F=-2,O=1.05,Y=1.42,H=3.56 // from the start; to the first change, to the digging of the yard, to the end of the garden
 P('flame',-11.8,-29.2,.36,.7,{s:.36});P('flame',-11.8,-29.2,.68,1.12,{s:.7});P('flame',-11.8,-29.2,1.1,H,{s:.98}) // the photograph of about 1920 looks through here, that of 1931 shows it grown
 Q('tree',19.8,10.6,F,O,{s:.84,v:2});Q('tree',22.6,20.6,F,Y,{s:.9,v:0});Q('acacia',29.6,3.6,F,Y,{s:.9});Q('tree',17.2,23.8,F,O,{s:.62,v:3});Q('palm',20.6,2.4,F,O,{s:.98});Q('palm',25.2,17.6,F,O,{s:.86});Q('areca',18.9,4.2,F,Y,{s:.92});Q('areca',19.9,-3.2,F,Y,{s:.85})
 Q('tree',-3.4,17.4,F,O,{s:.66,v:1});Q('tree',-1.6,25.6,F,O,{s:.6,v:3});Q('bauhinia',-9.4,14.6,F,H,{s:.95});Q('acacia',-14.6,12.0,F,H,{s:.62})
 P('banyan',-39.4,-21.6,F,H,{s:.66,v:1});P('tree',-46.2,-22.8,F,H,{s:.72,v:0});P('tree',-26,-1.6,F,1.0,{s:.8,v:2});P('tree',-35.6,-2.4,F,1.0,{s:.85,v:0});P('bamboo',-41.2,-9.6,.36,H,{s:.8});P('bauhinia',-55.6,-18.2,F,H,{s:.8});P('sapling',-50.4,-24,F,H,{s:.9})
 const fill=(poly,n,from,to,kinds,lv)=>{const X=poly.map(p=>p[0]),V=poly.map(p=>p[1]);let i=0;for(let g=0;g<n*30&&i<n;g++){const u=r.range(min(...X),max(...X)),v=r.range(min(...V),max(...V));if(!inside(poly,u,v)||edge(poly,u,v)<.16)continue;const [k,s,o]=kinds[i%kinds.length];Q(k,u,-v,from,to,{...o,s:s*r.range(.85,1.15),dz:.1});i++}}
 LENSES.forEach(([a,b,w],i)=>fill(lens(a,b,w),i<2?20:15,F,O,[['shrub',.62],['shrub',.55],['flowerbed',.8,{v:3}],['shrub',.5],['fern',.7],['shrub',.5,{v:3}]]))
 HOUSEBEDS.forEach((p,i)=>fill(p,11,F,O,[['shrub',.6],['flowerbed',.85,{v:i?0:2}],['fern',.8],['shrub',.5]]))
 Q('flowerbed',7.75,33.3,F,Y,{s:.5,v:2,rot:40})
 for(const [u,v] of [[6.3,36.6],[13.7,37.6]])Q('cypress',u,v,F,Y,{s:.9,v:1})
 PANS.forEach((d,i)=>{const a=(d-90)/DEG,c=[AXIS+cos(a)*2.65,14.9-sin(a)*2.65];for(const [q,h,z] of [[0,.49,1.13],[1,.42,1.33],[-1,.38,1.26]])Q('shrub',c[0]-sin(a)*.17*q,c[1]-cos(a)*.17*q,F,O,{z:Z22+z,s:h-.03*(i%3),v:(i*3+q)%11===4?3:[1,0,2][(i+q+3)%3]});if(i%3)Q('fern',...c,F,O,{z:Z22+1.3,s:.7,v:1})})
 for(const [u,v,k,s] of [[-.2,-.1,'grass',1.05],[.55,.35,'grass',.9],[-.6,.45,'fern',.9],[.2,-.65,'fern',.8],[-.75,-.45,'shrub',.4]])Q(k,AXIS+u,14.9+v,F,.66,{z:Z22+.86,s,v:1});for(let i=0;i<6;i++)Q('fern',AXIS+cos(i)*.6,14.9+sin(i)*.6,.7,O,{z:Z22+.82,s:.34})
 for(let i=0;i<9;i++){const t=i/8,a=along(TEAEDGE,lengths(TEAEDGE),t*lengths(TEAEDGE).at(-1));Q('potted',a[0]+.35,-a[1],F,O,{v:[1,7,2,6][i%4],s:.85})}
 for(const [x,y,n] of [[-10.6,-39.6,9],[-14.6,-39,6],[-6.8,-41.6,6]]){for(let i=0;i<n;i++){const a=i*2.4,q=.95*Math.sqrt((i+.5)/n);P('flowerbed',x+cos(a)*q,y+sin(a)*q,F,H,{s:.55,v:i%3,dz:.12})}P('topiary',x,y,F,H,{s:.8,v:1,dz:.1})}
 for(let i=0;i<13;i++){const [x,y]=driveAt(15+i*1.9,-HALF-.75);P('hedge',x,y,F,H,{z:9.0,s:1.15,rot:-23+90*0})}
 for(let i=0;i<9;i++){const [x,y]=TENNIS.p(-10.6+i*1.1,-5.7);P('hedge',x,y,F,H,{s:1.1,rot:-25.4})}
 // ---- 1931: clipped bushes, pergola, pots and palms at their measured places
 const A=1.12;P('tree',34.4,-31.2,F,Y,{s:.98,v:0});P('topiary',11.5,-27.1,A,Y,{s:1.24,v:0});P('topiary',10.5,-25.4,A,Y,{s:1.2,v:1});P('shrub',5.2,-30,A,Y,{s:.6});P('flame',1.6,-30.7,A,Y,{s:1.04});P('acacia',17.6,-28.3,A,Y,{s:.29});P('shrub',4,-28.5,A,Y,{s:.5})
 P('cypress',21.9,-19.3,A,Y,{s:1.55,v:1});P('norfolk',22.9,-12.2,A,Y,{s:1,v:0});P('tree',17.9,-9.3,A,Y,{s:.62,v:3});P('frangipani',14.6,-7.6,A,Y,{s:1.3});for(const [x,y,s] of [[7.6,-9.6,1.02],[8.6,-8.2,.9],[6.4,-7.2,1.08]])P('areca',x,y,A,Y,{s})
 for(const [x,y] of [[6.6,-22.2],[7.1,-20.4],[7.7,-18.7]])P('fanpalm',x,y,A,Y,{s:.62,v:1});P('fern',7.4,-21.6,A,Y,{s:1.4})
 const top=(L,w,up,n)=>{const S=lengths(L),m=round(S.at(-1)/.92);for(let i=0;i<m;i++){const [x,y,dx,dy]=along(L,S,(i+.5)*S.at(-1)/m),rot=atan2(dy,dx)*DEG;for(let j=0;j<n;j++){const o=((j+.5)/n-.5)*w;P('hedge',x-dy*o,y+dx*o,A,Y,{z:zAt(x,y,A,Y)+up-(abs(j-(n-1)/2)>1?.12:0),s:1.08,rot})}}}
 top(PERG,2.5,1.92,5);top(FRONTPERG,2.7,1.78,5) // the creepers hang through the beams
 for(const L of [PERG,FRONTPERG])for(const s of [-1.12,1.12]){const o=even(off(L,s),1.55),d=unit(L[0],L.at(-1));o.forEach(([x,y],i)=>{const rot=atan2(d[1],d[0])*DEG+(s>0?180:0);P('creeper',x,y,A,Y,{s:.5+.12*sin(i*2.1),dz:1.52,rot});if(i===(s<0?0:1))P('creeper',x,y,A,Y,{s:1.05,dz:.1,rot})})} // a fringe under the leaves, and one post at each front end grown over
 {const B=even(off(BORDER,.7),.62);B.forEach(([x,y],i)=>P(i%4===3?'flowerbed':'shrub',x,y,A,Y,{s:i%4===3?.8:.42+.1*sin(i*1.7),v:i%4,dz:.34}));const E=even(off(PERG,1.7),.8);E.forEach(([x,y],i)=>P(i%3?'shrub':'flowerbed',x,y,A,Y,{s:i%3?.42:.8,v:i%3,dz:.1}))}
 for(let i=0;i<13;i++){const t=PI*i/12,[a,b]=[[4.7,-20.5],[4.2,-23.1]],q=.5-.5*cos(t);P('shrub',mix(a[0],b[0],q),mix(a[1],b[1],q),A,Y,{dz:i<2||i>10?.2+min(i,12-i)*.75:1.05+.98*sin(t),s:.36})}
 RIMPOTS.forEach((d,i)=>{const a=d/DEG;P(i%5===4?'fern':'shrub',BASIN[0]+cos(a)*3.62,BASIN[1]+sin(a)*3.62,A,Y,{z:Z31+.97,s:i%5===4?.55:.42,v:i%4})});for(const [x,y] of [[1.1,.9],[-1.2,.7],[.2,-1.4]])for(let i=0;i<3;i++)P(i?'fern':'shrub',BASIN[0]+x+.3*cos(i*2),BASIN[1]+y+.3*sin(i*2),A,Y,{z:Z31+.45,s:i?.5:.36})
 WALKPOTS.forEach(([x,y,s],i)=>i===1?P('cypress',x,y,A,Y,{s:.62,v:1,dz:.5}):P('shrub',x,y,A,Y,{s:.3*s,dz:.27*s,v:i%4}))
 {const S=lengths(ARC),L=S.at(-1);for(let s=.62,i=0;s<L-.4;s+=.57,i++){const [x,y]=along(ARC,S,s);P('shrub',x,y,A,H,{dz:.96,s:.34,v:i%4})}}
 for(let i=0;i<17;i++){const [x,y]=along(DOTS,lengths(DOTS),i*.6);P('grass',x,y,A,Y,{s:.3,v:0})}
 // ---- 1932 to the 1950s: yard and court
 const C=1.97,M=2.68;for(const [x,y,s,v] of [[5.0,-20.4,.8,1],[4.4,-22,.7,7],[5.8,-26.2,.8,2],[6.4,-28.4,.8,6],[7.4,-16.6,.85,0],[7.2,-14.6,.8,3]])P('potted',x,y,C,H,{s,v});for(const s of [-1.95,1.95]){const [x,y]=from(4.55,s);P('topiary',x,y,C,H,{s:.6,v:1,dz:.98})}
 for(const [i,a] of [[3.2,1],[5.2,1.1],[7.4,1],[10,1.2]].entries()){const S=lengths(CWALL),[x,y,dx,dy]=along(CWALL,S,S.at(-1)*(.25+i*.2));P('creeper',x+dy*.03,y-dx*.03,C,H,{s:a[1],z:FLOOR+.06,rot:atan2(dy,dx)*DEG})}
 {const K=even([[24,-37.4],[16.4,-37.05],[14.6,-36.55]],.95);K.forEach(([x,y])=>P('hedge',x,y+.25,C,M,{s:.8,rot:2}));for(const [x,y,s] of [[18.4,-40.9,.7],[22,-42.6,.8],[14,-43.4,.75],[28.4,-41,.8]])P('shrub',x,y,C,M,{s});for(let i=0;i<4;i++)P('flowerbed',19.6+i*.28,-37.05,C,M,{s:.45,v:i%3,dz:.12})}
 P('acacia',9.1,-41.6,1.5,H,{s:1.48,v:1,rot:30}); // three photographs of 1956-58 put it here, 11.5 m high
 P('areca',3.3,-42.4,1.5,H,{s:.84});P('areca',1.6,-41.7,1.5,H,{s:.7});P('frangipani',29.6,-37.6,C,M,{s:1.1})
 // Read from the photographs of 1931 and 1958: a tall palm beside the house, trees before the wards, two palms higher up, bushes over the street wall
 Q('palm',19.3,-.3,F,Y,{s:1.15,v:0});for(let i=0;i<5;i++)P('tree',-35.5+i*4.9,-20.5+i*.83,1.6,3.36,{s:.72+.06*(i*2%3),v:i%4});P('tree',-43,-17.5,1.6,H,{s:.78,v:2})
 for(const [x,y,v] of [[-48.3,1,0],[-45.4,-2.6,1]])P('palm',x,y,2.3,3.6,{s:(24-zAt(x,y,2.3,3.6))/8.8,v});for(const [x,y,s] of [[-7.8,-43.7,1.05],[-5.4,-44.3,.9],[-3,-44.8,1.1],[-.6,-45.1,.95],[1.8,-45.4,1.1],[4,-45.6,.85]])P('shrub',x,y,1.5,3.3,{s,v:round(x)&3})
 // ---- the forecourt and stair of 1956
 const N=2.95,E=3.62;for(let x=25.1,i=0;x<59.4;x+=.7,i++)P('potted',x,-47.176+.52-x*.01946,N,E,{z:7.66,s:.78,v:[1,7,3,2,7,1,6][i%7]})
 const st=(x,y,z,i,s=.82)=>P('potted',x,-47.176+y-x*.01946,N,E,{z,s,v:[2,1,7,2,4][i%5]});const up=x=>max(0,11.5-x)*.0988;for(let i=0;i<6;i++){st(8.07+i*.605,.42+up(8.07+i*.605),copeZ(7.77+i*.605)+.08,i);st(17.72+i*.7,.42,copeZ(17.4+i*.7),i+2)}for(let i=0;i<7;i++)st(12.4+i*.7,.42,5.76,i+1);for(let i=0;i<3;i++)st(22.1+i*.75,.4,4.18,i+3);for(let i=0;i<7;i++)st(12.35+i*.7,1.9,6.3,i*3+1,.7);for(let i=0;i<5;i++)st(17.9+i*.75,1.9,5.6,i*2,.7)
 for(const [x,z,s] of [[9.2,5.6,1.05],[10.6,5.2,1.1],[18.6,4.4,1.5],[20.6,3.6,1.8],[22.3,3.4,1.9]])P('creeper',x,-47.176+2.02-x*.01946+max(0,11.5-x)*.0988,N,E,{z,s,rot:-1})
 for(let i=0;i<30;i++){const x=12.2+i*.372;P('creeper',x,-47.176+1.93-x*.01946,N,E,{z:min(FLOOR-1.8,steps(STAIR,x)+.25+1.2*((i*.618)%1)),s:.78+.2*((i*.37)%1),rot:-1,v:i%3?1:0})}
 for(let i=0;i<12;i++)P('shrub',18.1+i*.53,-36.05,2.9,E,{z:7.5,s:.36,v:i%4});for(let i=0;i<9;i++)P('potted',66.35-.02*i,-33.2-i*1.55,N,i<4?3.06:3.12,{z:7.96,s:.7,v:[1,2,7][i%3]})
 P('tree',68.9,-40.9,2.76,3.06,{s:1.05,v:1});for(const [x,y,s] of [[74.6,-33,.9],[76.4,-26,.8],[76.2,-44,.7]])P('shrub',x,y,2.8,3.06,{s})
 // ---- people
 const W=(kind,x,y,from,to,face,o={})=>person(kind,x,y,o.z??zAt(x,y,from,to),{face,from,to,...o}),V=(kind,u,v,from,to,face,o)=>W(kind,...garden(u,v),from,to,face,o)
 V('visitor1920',9.9,24.6,-1,1.03,135);V('visitor1920',10.5,25.1,-1,1.03,140);V('visitor1920',-1.4,6.2,-1,1.03,-40);V('gardener',13.2,18.2,-1,.64,20);V('visitor1920',22.4,6.8,-1,.64,200);V('amah',24,9.4,-1,.64,60);V('visitor1920',26.6,14,-1,1.03,-120);V('nurse1920',13.9,4.6,-1,1.38,-60);V('patient',17.5,12.3,-1,1.03,-50);V('visitor1920',10.2,37.4,-1,1.03,140,{z:treadZ(37.4)});V('coolie',9.6,40.6,-1,1.03,135,{z:treadZ(40.6)});W('porter',28.2,-46.9,-1,1.4,-90,{z:pave(28.2,-48)})
 W('gardener',-20.6,-26.4,-1,3.4,40);W('visitor1920',-27.4,-26,-1,1.03,70);for(const [u,v,f] of [[12.6,6.6,30],[15.4,4.6,-70],[17.6,2.4,160],[10.6,8.6,-20],[19.2,.6,100]])V('coolie',u,v,.76,.93,f)
 W('gardener',24.6,-18.4,1.12,1.4,110);W('amah',19.4,-19.2,1.12,1.4,150);W('nurse1930',12.6,-15.4,1.12,1.4,-140);W('visitor1920',3.6,-34.6,1.12,1.4,30);W('worker1930',8.2,-24.4,1.44,1.8,60);W('worker1930',20.6,-37.6,1.44,1.94,-20);W('worker1930',27.6,-38,1.44,1.94,80)
 W('nurse1930',8.8,-24.6,1.99,2.6,-150);W('visitor1920',14.2,-38.2,1.99,2.6,120);W('visitor1920',20.4,-38.7,1.99,2.6,-10);W('nurse1950',27.4,-39.6,2.95,3.6,-160);W('visitor1950',33.4,-38.8,2.95,3.6,-90);W('visitor1950',30.2,-41.2,2.95,3.6,40);W('visitor1950',14.4,-46.3,2.95,3.6,170,{z:5});W('visitor1950',56.4,-41.4,2.95,3.6,150);W('worker1950',9.6,-41.6,2.95,3.5,-10);W('visitor1950',33.2,-46.9,2.95,3.6,90,{z:1.1});W('worker1950',47,-43.4,2.75,2.9,30);W('worker1950',24,-43.6,2.72,2.92,-60);W('worker1950',38,-45.6,2.72,2.92,190)
 // ---- cars
 const R=(kind,x,y,from,to,face,o={})=>car(kind,x,y,o.z??zAt(x,y,from,to),{face,from,to})
 R('sedan1920',...garden(3.2,6.1),-1,.64,-42);R('sedan1920',...garden(-3.6,4.4),.95,1.12,-42);R('rickshaw',26.4,-48.75,-1,1.4,4,{z:pave(26.4,-48.9)});R('rickshaw',24.2,-48.7,-1,1.4,8,{z:pave(24.2,-48.9)})
 R('sedan1930',2.35,-31.5,1.14,1.41,-35);R('sedan1930',-6.4,-31.4,1.98,2.5,140);R('ambulance1950',3.4,-34.4,2.5,2.66,-60)
 R('sedan1950',33.4,-43.9,2.97,3.2,-46);R('sedan1950',53.5,-42.4,2.97,3.2,133);R('sedan1950',60.6,-41.4,2.97,3.2,133);R('taxi',29.3,-45.0,2.97,3.2,-46);R('sedan1950',-1.6,-29.6,2.8,3.3,48)
 for(const [i,x] of [27.3,29.9,35,40.1,42.6].entries())R(i===2?'taxi':'sedan1970',x-1.55,-44.5,3.24,3.62,109);for(const [i,x] of [58.9,61.5,69.3,71.9].entries())R(i===1?'ambulance':'sedan1970',x,-44.9,3.24,3.62,90);for(const u of [-1.9,.7,3.3])R('sedan1970',...garden(u,5.6),3.3,3.46,-42)
}
// ---------------------------------------------------------------- assembly
const SPREAD={spread:.06}
// Progress of a build that rises and is taken down in stages: [phase, value] pairs, straight between them.
const RAMPS={
 walls:[[-1,1],[1.405,1],[1.46,.66],[2.655,.66],[2.73,.377],[3.57,.377],[3.65,0]],
 garden22:[[-1,1],[1.02,1],[1.1,.66],[1.405,.66],[1.45,.377],[3.5,.377],[3.6,0]],
 garden31:[[1.06,0],[1.26,1],[1.405,1],[1.45,.377],[3.5,.377],[3.6,0]],
 yard:[[1.41,0],[1.52,1],[2.64,1],[2.72,.44],[3.54,.44],[3.61,0]],
 yardFinish:[[1.86,0],[1.98,1],[2.655,1],[2.7,.44],[3.5,.44],[3.6,0]],
 front:[[2.66,0],[2.9,1],[3.08,1],[3.12,.867],[3.62,.867],[3.72,0]],
 finish:[[2.84,0],[2.98,1],[3.6,1],[3.7,0]],
 later:[[3.0,0],[3.03,.27],[3.1,.27],[3.2,.65],[3.22,.65],[3.29,1],[3.6,1],[3.64,.2],[3.646,0]],
 hill:[[2.66,0],[2.76,.485],[3.64,.485],[3.74,1]],
 boulders:[[2.66,0],[2.78,1],[3.17,1],[3.25,0]]
}
export function build(ctx){
 const {engine,Kit,signs,detail}=ctx,skinned=skin({engine,detail}),mud=slide25({engine,Kit,detail})
 const mk=(name,seed,fn)=>{const k=new Kit({name,seed,detail,birth:()=>.5});fn(k,signs);return k.build(engine,SPREAD)}
 const B={walls:mk('old walls',11,oldWalls),garden22:mk('garden 1922',12,garden22),garden31:mk('garden 1931',13,garden31),yard:mk('yard 1932',14,yardWalls),yardFinish:mk('yard paths',15,yardFinish),
  front:mk('front 1956',16,frontStructure),finish:mk('front finish',17,frontFinish),later:mk('front later',18,later),hill:mk('hill walls',19,hillWalls),boulders:mk('boulders',20,boulders)},names=Object.keys(B)
 planting(ctx)
 // The globes of the forecourt are out by day and while the town is dark.
 const bulbs={value:{x:0,y:0,z:0}};for(const n of ['front','finish','later'])B[n].group.traverse(o=>{if(o.material?.uniforms)o.material.uniforms.uEmit=bulbs})
 // The landslide follows the phase; the film may take it over until the phase moves on.
 let last=NaN,held=null,shown=''
 const storm=(k,c)=>{const q=k.toFixed(4)+c.toFixed(4);if(q!==shown){shown=q;mud.run(k,c)}},slide=k=>{held=sat(k);storm(held,0)}
 const update=s=>{const p=s.p;bulbs.value.x=bulbs.value.y=bulbs.value.z=2.1*(s.state?.emit??1)*(s.state?.lamps??0);if(p===last)return;last=p;held=null;skinned.set(p);for(const n of names)B[n].set(steps(RAMPS[n],p),SPREAD);storm(p<.92?smooth(.655,.675,p):0,smooth(.78,.92,p))}
 update({p:0})
 const at=(x,y,z)=>[x,y,z],mid=(GATEX[0]+GATEX[1])/2,PATHTOP=garden(AXIS+.8,STEPS.v-.4)
 return {name:'estate',tris:round(skinned.tris+mud.tris+names.reduce((n,k)=>n+B[k].tris,0)),parts:{ground:skinned.tris,slide:mud.tris,...Object.fromEntries(names.map(k=>[k,B[k].tris]))},lights:names.flatMap(k=>(B[k].lights||[]).map(l=>l.from===undefined?{...l,from:2.97,to:3.6}:l)),
  anchors:{gate:at(mid,streetY(mid)-.3,1.15),fountain:at(...FOUNT,Z22),pathStart:at(...PATHTOP,STEPS.top),terraceEdge:at(3.6,streetY(3.6)+.4,copeAt(3.6)),forecourt:at(36,-42,FLOOR),portal:at(33.1,-48.1,.9),basin:at(...BASIN,Z31),steps:at(...garden(AXIS+.8,STEPS.end),STEPS.foot)},
  update,slide,level,turf,builds:names.map(k=>B[k])}
}
