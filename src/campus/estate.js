// The ground of the hospital lot in every period, the pleasure garden of 1922 and what was made of it, the walls on today's street
// line, and the street front of the 1950s. Plan positions were read from the photographs of about 1910, 1920, 1930, 1932, 1956, 1957 and
// 1960 through their solved cameras; the road stands about 6 m below the garden, so nearly every edge here is a retaining wall.
import {T,U,sat,mix,smooth,min,max,abs,sin,cos,PI,hypot,rng,breathe} from '../engine/util.js'
import {MAT} from '../engine/surface.js'
import {tone} from '../engine/kit.js'
import {LOT,OLDLOT,STRIP,OLD,RING,SLIDE,GATE,TERR22,TERR31,YARD,DECK,MODERN,TRACK,FLIGHTS,PANELS,CLEARED,LOWER22,lower22,WALK22,WELL32,VILLA,WHITE as WHITE46,STAIR22,TURN,stageAt,lotAt,garden,lawn,terrace,follow,hillside,inside,edge,ground} from './site.js'
import {bed as frontBed,HOLLOW} from './frontage.js'
import {bed as hallBed,HOLLOW as HALLOW} from './podium.js'
import {outlet,gutterChannel,condenserRow,washLine} from './rooftop.js'
import {tap} from './fittings.js'
import {broom,bucketMop} from './furnish.js'
const {round,floor,ceil,atan2}=Math,DEG=180/PI

// ---------------------------------------------------------------- plan helpers
const CA=cos(OLD.deg*PI/180),SA=sin(OLD.deg*PI/180)
// Garden coordinates: u along the house front, v out from it.
const uOf=(x,y)=>(x-OLD.x)*CA+(y-OLD.y)*SA,vOf=(x,y)=>(x-OLD.x)*SA-(y-OLD.y)*CA
const G=l=>l.map(([u,v])=>garden(u,v))
export const unit=(a,b)=>{const x=b[0]-a[0],y=b[1]-a[1],l=hypot(x,y)||1;return [x/l,y/l]}
// The same line moved d metres to its left, corners mitred.
export const off=(P,d)=>P.map((p,i)=>{const n=P.length,a=unit(P[max(0,i-1)],P[max(1,i)]),b=unit(P[min(n-2,i)],P[min(n-1,i+1)]),k=d/max(.3,1+a[0]*b[0]+a[1]*b[1]);return [p[0]-(a[1]+b[1])*k,p[1]+(a[0]+b[0])*k]})
export const circle=(x,y,r,n=24,r2=r,turn=0)=>Array.from({length:n},(_,i)=>{const a=i/n*2*PI,c=cos(a)*r,s=sin(a)*r2;return [x+c*cos(turn)-s*sin(turn),y+c*sin(turn)+s*cos(turn)]})
export const lengths=P=>{const S=[0];for(let i=1;i<P.length;i++)S.push(S[i-1]+hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));return S}
// Point and direction at distance s along a line.
export const along=(P,S,s)=>{let i=1;while(i<P.length-1&&s>S[i])i++;const a=P[i-1],b=P[i],t=(s-S[i-1])/(S[i]-S[i-1]||1),[dx,dy]=unit(a,b);return [mix(a[0],b[0],t),mix(a[1],b[1],t),dx,dy]}
// Distance from a line (positive to its left) and how far along it.
export const near=(P,S,x,y)=>{let m=1e9,d=0,s=0;for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],ex=b[0]-a[0],ey=b[1]-a[1],q=ex*ex+ey*ey||1,t=sat(((x-a[0])*ex+(y-a[1])*ey)/q),px=x-a[0]-ex*t,py=y-a[1]-ey*t,h=hypot(px,py);if(h<m){m=h;d=ex*py-ey*px<0?-h:h;s=S[i-1]+(S[i]-S[i-1])*t}}return [d,s]}
export const steps=(K,x)=>{if(x<=K[0][0])return K[0][1];for(let i=1;i<K.length;i++)if(x<=K[i][0])return mix(K[i-1][1],K[i][1],(x-K[i-1][0])/(K[i][0]-K[i-1][0]||1));return K.at(-1)[1]}
// A curve through the same points, n pieces to each stretch; an outline whose corners are cut round from r metres before each, but for those that keep() names.
const flow=(P,n=4)=>{const Q=[],m=P.length-1;for(let i=0;i<m;i++){const [a,b,c,d]=[P[max(0,i-1)],P[i],P[i+1],P[min(m,i+2)]],L=hypot(c[0]-b[0],c[1]-b[1]),s=unit(a,c),e=unit(b,d);for(let j=0;j<n;j++){const u=j/n,v=u*u,w=v*u;Q.push([0,1].map(k=>(2*w-3*v+1)*b[k]+(w-2*v+u)*L*s[k]+(3*v-2*w)*c[k]+(w-v)*L*e[k]))}}Q.push(P[m]);return Q}
const soft=(P,r=.8,keep=()=>false)=>P.flatMap((b,i)=>{const n=P.length,a=P[(i+n-1)%n],c=P[(i+1)%n],u=unit(b,a),v=unit(b,c);if(u[0]*v[0]+u[1]*v[1]<-.98||keep(b,i))return [b];const l=min(r,.45*hypot(a[0]-b[0],a[1]-b[1]),.45*hypot(c[0]-b[0],c[1]-b[1]));return [0,.3,.7,1].map(q=>[0,1].map(k=>(1-q)**2*(b[k]+u[k]*l)+2*q*(1-q)*b[k]+q*q*(b[k]+v[k]*l)))})
export const h2=(x,y)=>{const s=sin(x*127.1+y*311.7)*43758.5453;return s-floor(s)}
export const vn=(x,y)=>{const i=floor(x),j=floor(y),a=x-i,b=y-j,u=a*a*(3-2*a),v=b*b*(3-2*b);return mix(mix(h2(i,j),h2(i+1,j),u),mix(h2(i,j+1),h2(i+1,j+1),u),v)}

// ---------------------------------------------------------------- the lot's own lines and levels
const FLOOR=7.1                       // yard of 1932 and forecourt of 1956
const STREET=LOT.slice(0,6)           // the wall line along Village Road and Wong Nai Chung Road as it is today
const streetY=x=>steps(STREET,x)
const KERB=off(STREET,.5)             // terraces stop here; the wall in front hides the drop
const AXIS=9.2                        // u of the fountain and of the path that leads up to it
const FOUNT=garden(AXIS,14.9),POOL=G([[12.15,23.05],[12.5,27.4]]),BASIN=garden(12.35,25.2) // the planter basin of 1922; middle line of the long pool of about 1930, farther out
// Carriage drive: in from the Village Road corner, round a bend, then up a cutting to the yard before the house.
const DN=[.4283,.9036],DD=[.9036,-.4283]
const DRIVE=(()=>{const g=[-55.3,-24.64],r=4.5,c=[g[0]+DN[0]*1.5+DD[0]*r,g[1]+DN[1]*1.5+DD[1]*r],P=[g];for(let i=0;i<=7;i++){const a=PI/14*i;P.push([c[0]-DD[0]*r*cos(a)+DN[0]*r*sin(a),c[1]-DD[1]*r*cos(a)+DN[1]*r*sin(a)])}P.push([-29.3,-30.32],[-23.9,-32.88]);return P})()
const DS=lengths(DRIVE),HALF=2.1
const driveZ=s=>{const t=sat(s/DS.at(-1)),e=.14,f=(t<e?t*t/(2*e):t>1-e?1-e-(1-t)**2/(2*e):t-e/2)/(1-e);return mix(hillside(-55.3,-24.64),lawn(4.2),f)}
const driveAt=(s,d=0)=>{const [x,y,dx,dy]=along(DRIVE,DS,s);return [x-dy*d,y+dx*d]}
const WEST=8.7                        // distance along the drive where it enters the terrace
const CUTTING=[...off(DRIVE,-HALF),...off(DRIVE,HALF).reverse()]
const FOOT=[...STREET,...KERB.slice().reverse()]
const WALLFOOT=[[-38.9,-32.13],[-31.1,-35.5],[-31.1,-36.6],[-39.3,-32.7]],zWallFoot=()=>3.14 // the strip of footway before the name wall of today
// Footprint of a house, e metres inside its walls. Under the buildings the ground stays a hand below their floors.
const print=(o,e)=>{const a=o.deg*PI/180,c=cos(a),s=sin(a);return [[e,-e],[o.w-e,-e],[o.w-e,e-o.d],[e,e-o.d]].map(([u,v])=>[o.x+u*c+v*s,o.y+u*s-v*c])}
const HOUSE=G([[.15,-.15],[17.25,-.15],[17.25,-13.85],[.15,-13.85]]),HOUSE2=print(VILLA,.15),BLOCK46=print(WHITE46,.2)
const MAIN=[[18,-35.3],[24.3,-35.3],[24.3,-14.9],[21.3,-16.6],[20.6,-15.4],[23.8,-13.5],[22.9,-11.6],[19.7,-13.3],[17.3,-8.8],[17.2,.1],[4.5,.8],[4.5,-5],[6.6,-7.8],[10.05,-10.5],[18,-26.4]]
const SOUTH56=[[24.8,-35.3],[55.4,-35.3],[55.4,-19],[43,-19],[37.3,-18.8],[24.8,-18.8]]
// The stair of the 1950s climbs inside the street wall: level by site x, and the trench it stands in.
const STAIR=[[7.6,FLOOR],[11.45,5],[17.3,5],[21.6,3.4],[26.4,3.4],[30.5,1.1],[36,1.1]]
// Both reach a hair beyond the street line, so that no ground is left standing behind the parapet.
const atWall=x=>[x,streetY(x)-.04],TOPRUN=[atWall(3.8),atWall(7.65),[7.65,streetY(7.65)+2.35],[3.8,streetY(3.8)+2.35]]
const TRENCH=[...[7.65,11.5,35.7].map(atWall),...[35.7,11.5,7.65].map(x=>[x,streetY(x)+2.35])]

// ---------------------------------------------------------------- surfaces and level, stage by stage
export const S={lawn:['turf','#656a45'],dry:['turf','#7d7c5a'],scrub:['turf','#59623a'],slope:['ground','#6b614b'],wood:['ground','#574f3b'],earth:['ground','#86694a'],bed:['ground','#54463a'],
 chunam:['stucco','#bcb19a'],white:['limewash','#cac3b4'],path:['limewash','#b5ac99'],concrete:['concrete','#bfbaad'],service:['concrete','#8d877a'],gravel:['gravel','#b4a994'],sand:['gravel','#b1a083'],bare:['ground','#a3937a'],trod:['ground','#6b5a48'],pale:['concrete','#bdb8ab'],rear:['concrete','#c4beb0'],slab:['concrete','#d2cbbc'],
 plaster:['stucco','#c9c1ad'],floor:['concrete','#8a8578'],pave:['concrete','#b5ae9f'],thin:['turf','#6f6c4b'],rock:['ground','#a89f8b'],sprayed:['concrete','#8f8b80']}
const zHill=(x,y)=>hillside(x,y),zLawn=(x,y)=>lawn(vOf(x,y),1.3)
// Level pads under the two basins, eased into the falling lawn; paths lie a hand below the grass.
const pad=(c,z,r0,r1,p)=>(x,y)=>mix(z,terrace(x,y,p),smooth(r0,r1,hypot(x-c[0],y-c[1])))
const Z22=7.7,Z31=lawn(25.2,1.3),POOLS=lengths(POOL),z22=pad(FOUNT,Z22,4.2,7,0),z31=(x,y)=>mix(Z31,terrace(x,y,1.3),smooth(3,6,abs(near(POOL,POOLS,x,y)[0]))),zPath22=(x,y)=>z22(x,y)-.055,zPath31=(x,y)=>z31(x,y)-.02
const zDrive=(x,y)=>driveZ(near(DRIVE,DS,x,y)[1])
const zCourt=(x,y)=>{const [d,s]=near(DRIVE,DS,x,y);return mix(driveZ(s),hillside(x,y),smooth(HALF,HALF+2.4,abs(d)))}
// ---- the lower garden of 1922: a level sandy court, the walk up from the gate, and the slope round them. Where the walk is stepped the ground lies under the treads.
const WLINE=WALK22.map(p=>p.slice(0,2)),WLEN=lengths(WLINE),WALKBED=[...off(WLINE,-1.15),...off(WLINE,1.15).reverse()]
const stepped=(x,y)=>{const s=near(WLINE,WLEN,x,y)[1],f=i=>smooth(WLEN[i]-.12,WLEN[i]+.05,s)*(1-smooth(WLEN[i+1]-.05,WLEN[i+1]+.12,s));return f(1)+f(3)}
const zWalk=(x,y)=>follow(WALK22,x,y)[0],zWalkBed=(x,y)=>zWalk(x,y)-.24*stepped(x,y)
const zLow=(x,y)=>{const z=mix(hillside(x,y),lower22(x,y),inside(LOWER22,x,y)?1:1-smooth(0,3,edge(LOWER22,x,y))),[w,d]=follow(WALK22,x,y);return mix(w,z,smooth(1.15,2.6,d))}
// ---- the stair well of about 1927 that led up through the filling
const WELL=[[WELL32.x0-.06,-54.15],[WELL32.x1+.06,-54.15],[WELL32.x1+.06,WELL32.y1],[WELL32.x0-.06,WELL32.y1]],wellT=y=>sat((y-WELL32.y0)/(WELL32.y1-WELL32.y0))
const zWell=(x,y)=>mix(WELL32.z0,WELL32.z1,wellT(y))-.42,wellTread=y=>WELL32.z0+(WELL32.z1-WELL32.z0)*ceil(wellT(y)*WELL32.n)/WELL32.n
const zFloor=()=>FLOOR,zPit=()=>FLOOR-.25,zCourt32=()=>FLOOR+.03,zPath32=()=>FLOOR+.055,zHouse=()=>8.7,zStrip=(x,y)=>hillside(x,y)-1.7
const zTrench=x=>steps(STAIR,x)-.3
const zModern=(x,y)=>ground(x,y,4)-.45*smooth(0,2.5,edge(MODERN,x,y))
// Outline d metres from the pool's middle line, with round ends, counter-clockwise from the middle of one long side.
const poolRing=(d,m)=>{const [a,b]=POOL,t=unit(a,b),n=[t[1],-t[0]],c=[(a[0]+b[0])/2+n[0]*d,(a[1]+b[1])/2+n[1]*d],P=[c];for(const [q,s] of [[b,1],[a,-1]])for(let i=0;i<=m;i++){const f=i/m*PI,e=cos(f)*d*s,g=sin(f)*d*s;P.push([q[0]+n[0]*e+t[0]*g,q[1]+n[1]*e+t[1]*g])}P.push(c);return P}
// ---- garden of 1922, in garden coordinates. The postcard of about 1910 gives the path with the flower pots, the short path to the basin,
// the way to the landing and the terrace with the cane tables; the photograph of about 1920 the straight path on the axis.
const YARD22=G(soft([[-5,4.87],[-4.7,6.5],[-3.3,7.5],[-1.5,7.3],[-.2,6],[.5,4.7],[3,4.3],[9,4.3],[14.5,3.9],[19.4,3.4],[24.5,2.3],[30.2,.9],[37.5,.5],[37.5,-3.8],[30.3,-3.8],[24,-1.7],[17.6,-.05],[-.05,-.05],[-.6,2.4],[-1,3.57]],.9,p=>p[1]<1))
const POTLINE=[[9.3,4.2],[11.25,5.58],[12.17,6.16],[13.7,6.8],[15.71,7.55],[17.21,8.29],[18.37,9.04],[19.4,9.9],[20.6,11.05],[21.55,11.95],[22.55,12.85],[23.43,14],[24.15,15.5],[24.65,17.4],[24.6,19.6],[23.8,21.7],[22.3,23.4]]
const PATHA=G([...POTLINE,...off(POTLINE,-1.35).reverse()])
const PATHB=G(soft([[12.9,6.35],[12.44,7.12],[12.14,8],[11.77,9.49],[11.65,11.2],[11,11.3],[10.32,11.12],[10.42,10.69],[10.78,9.31],[11.37,7.95],[11.73,7.12],[11.9,5.9]],.5))
const LINEC=flow([[13,15.7],[15.2,16.8],[17.4,18.3],[18.5,20.3],[18.9,22.3],[20.3,23.9],[22,25.4]],3),PATHC=G([...off(LINEC,-.72),...off(LINEC,.72).reverse()])
const TEA=G(soft([[30.3,.9],[30.4,5.8],[31,9.4],[27.6,11.1],[25.6,11.7],[25.9,13],[28.6,15.2],[28.9,19.4],[26.6,22.6],[24,23.4],[21.6,23.4],[20.4,25.2],[21,29.4],[25,31],[46,21],[54,17],[50,3],[41,-7],[37.6,-4.4],[37.5,.5]],.7,p=>p[0]>31||p[1]<1))
const EDGE22=TERR22.slice(4,11),PROM=[...off(EDGE22,1.05),...off(EDGE22,2.35).reverse()] // walk along the parapets
const WEST22=[...off(DRIVE,HALF+.6).slice(8),...G([[-.4,2.8],[-.3,-14.4],[17.8,-14.4],[23,-9],[29.4,-9.5],[30,-34],[-12,-60],[-60,-30]])] // bare ground beside and behind the house
// ---- about 1930, measured in the photograph taken from the first floor of the wards behind: white drive from the scrolled parapet
// past the basin to the pergola, white yard before the houses, walk under the pergola
const ARC=G([[-3.63,14.99],[-3.81,14.2],[-3.91,13.35],[-4.01,12.49],[-4.05,11.71],[-4.05,10.97],[-3.92,10.23],[-3.71,9.57],[-3.44,8.98]])
const DRIVE31=[...ARC.slice().reverse(),...G(soft([[-1.69,19.18],[1.85,24.08],[5.83,28.57],[9.32,32.97],[13.21,32.92],[16.54,31.37],[19.55,28.74],[22.13,28],[27.16,29.64],[30.62,28.09],[30.06,24.81],[26.8,23.32],[25.62,22.78],[22.84,21.52],[21.04,20.6],[18.84,19.08],[16.64,17.57],[14.57,16.49],[12.69,15.63],[10.72,15.54],[7.18,13.76],[4.85,12.1],[2.58,10.52],[-.95,8.74]],.9,(p,i)=>!i||i===26))]
const YARD31=G([[-5,4.87],[-4.6,7.6],[-3.44,8.98],[-.95,8.74],[2,9.9],[6,9.3],[13.5,9.1],[13.5,3.4],[19.4,3.2],[24.5,2.3],[30.2,.9],[37.5,.5],[37.5,-3.8],[30.3,-3.8],[24,-1.7],[17.6,-.05],[-.05,-.05],[-.6,2.4],[-1,3.57]])
const WARDYARD=G([[-.3,-13.95],[-.3,-5],[-3.2,-1],[-4.6,-1.2],[-7,-9],[-8.6,-15],[-8.4,-23.5],[-4.1,-23.5],[-4.1,-13.95]]) // way from the drive to the wards of 1928
const PERG=G([[22.03,20.64],[21.73,16.17],[20.87,9.9],[19.79,3.84]]),WALK31=[...off(PERG,-1.05),...off(PERG,1.05).reverse()]
const HEADLINE=flow([[27.5,-43.35],[27.2,-41.2],[24.2,-37],[19,-31.2],[15.4,-27.4]],3),HEAD31=[...off(HEADLINE,-.9),...off(HEADLINE,.9).reverse()] // from the head of the stair well to the drive
// ---- Entrance axis of the Central Block: door on the ward wall, and the way out from it. The white drive of 1932-33 runs from there to the old house.
const DOOR=[13.59,-18.2],OUT=[-.8948,-.4465],from=(q,s)=>[DOOR[0]+OUT[0]*q-OUT[1]*s,DOOR[1]+OUT[1]*q+OUT[0]*s] // q metres out from the door, s along the wall toward the street
const PATHDOOR=[from(2,-1.63),from(9.6,-1.63),from(9.6,1.63),from(2,1.63)] // runs on under the head of the white drive
const LINE33=flow([from(8.38,0),[2.4,-24],[-3.8,-27.5],[-8.6,-29.6]],4),WIDE=LINE33.map((p,i)=>steps([[0,1.63],[4,1.9],[8,2.2],[12,2.6]],i)),DRIVE33=[...LINE33.map((p,i)=>off(LINE33,-WIDE[i])[i]),...LINE33.map((p,i)=>off(LINE33,WIDE[i])[i]).reverse()]
const FRONT33=G(soft([[-5,4.87],[-4.6,7.6],[-3.44,8.98],[-4.02,11],[-3.7,14.7],[-1,15.4],[4,15.7],[6.6,15.35],[8.88,15.47],[10.91,10.69],[9.4,9.5],[8.2,7.7],[6.6,5.2],[3,4.4],[-.4,3.6],[-1,3.57]],.9,p=>p[1]<4.9))
const LINE32=flow([[27.5,-43.35],[27.2,-41.2],[24.6,-38.9],[16,-38.6],[13.4,-37.5],[11.6,-34.6],[10.6,-30],[8.9,-26],[7.6,-23]],3),WALK32=[...off(LINE32,-1.1),...off(LINE32,1.1).reverse()]
const STRIP32=[from(0,-9),from(2.05,-9),from(2.05,8.2),from(3.6,9.4),[15.4,-36.3],[25.2,-36.3],[25.2,-35.7],[17.7,-35.7],[17.7,-26.4]]
// Car park before the old house and the road to it from the forecourt, from the view over the whole hospital of about 1960.
const COURT60=soft([[-14.4,-29.7],[-11.9,-26.1],[-8.6,-24.4],[-3.6,-23.7],[.8,-22.1],[4.5,-26.1],[7.4,-30],[8.7,-33.4],[11.5,-36.2],[12.1,-36.7],[12.1,-43.9],[8,-43.8],[4.4,-42.2],[3.1,-39.6],[2,-35.2],[-.4,-32.8],[-2.7,-30.5],[-7.6,-36.5],[-9.8,-36.5],[-10.4,-32.5],[-11.7,-29.6]],1.3,p=>p[0]>12)
// From 1931 the lawn fell from the house to the level of the new yard: how far out it reaches it, by u, and that level, by x.
const REACH=[[-2,7],[3.5,7.5],[8,7.4],[11.8,8.8],[16.1,12],[20.6,14.5],[27.4,16],[32.6,17.3],[60,21]],base32=x=>mix(7.6,FLOOR,smooth(-6,1.5,x))
const zFall=(x,y)=>{const u=uOf(x,y),v=vOf(x,y),k=sat(v/steps(REACH,u));return mix(lawn(v,1.3),mix(8.95,base32(x),mix(k,k*k*(3-2*k),.6)),smooth(-2,6,u))}
const inC=(c,r,x,y)=>hypot(x-c[0],y-c[1])<r
const WILD=()=>[S.scrub,S.slope,S.wood] // these three share one texture and run into each other
// How green such a place is and what lies between the tussocks. Plan by plan: about 1930 the track of the landslide of 1925 still shows above the garden, as it does on
// the hill beyond the lot line; today the slope behind the wards is green with creepers, which thin out over a few metres.
const ink=c=>tone(c).slice(0,3).map(v=>v*v),WILDS=['#574f3b','#6b614b','#59623a'].map(ink),SCAR=['#86644a','#ad8b66'].map(ink),CREEP=ink('#555e42')
const wildTone=(x,y,s=0)=>{const a=smooth(.44,.66,vn(x*.13+3,y*.13)),b=smooth(.38,.6,vn(x*.3,y*.3+7)),f=.74+.5*vn(x*.27+9,y*.27);let c=[0,1,2].map(i=>mix(mix(WILDS[0][i],WILDS[1][i],b),WILDS[2][i],a)*f)
 if(s===1&&x>-14&&x<20&&y>4){const [z,d]=follow(SLIDE,x,y),k=.85*smooth(1.2,.55,d/z+(vn(x*.55+4,y*.55)-.5)*.9),q=smooth(.35,.65,vn(x*.5,y*.21+8));c=c.map((v,i)=>mix(v,mix(SCAR[0][i],SCAR[1][i],q)*(.8+.3*vn(x*.9,y*.3)),k))}
 if(s===4&&x>22&&x<77&&y>-12&&y<18){const k=smooth(-2.2,2,(inside(GREEN4,x,y)?1:-1)*edge(GREEN4,x,y)+(vn(x*.42+7,y*.42)-.5)*4.2);c=c.map((v,i)=>mix(v,CREEP[i]*(.8+.4*vn(x*.33,y*.33+2)),k))}
 return [...c.map(v=>min(255,Math.sqrt(v))),MAT.ground]}
const wild=(x,y)=>vn(x*.13+3,y*.13)>.56?S.scrub:vn(x*.3,y*.3+7)>.5?S.slope:S.wood
// Bare rock right of the South Wing as in the photograph of 1958; the hillside beyond the lot line was cut as bare, so it runs on there without an edge.
const rockTone=(x,y,s)=>{const a=wildTone(x,y,s),q=tone(S.rock[1]),f=.8+.4*vn(x*.5+2,y*.5),k=smooth(54,59,x)*smooth(-34,-29,y)*(1-smooth(.52,.7,vn(x*.24,y*.24+3)));return [...[0,1,2].map(i=>min(255,mix(a[i],q[i]*f,k))),MAT.ground]}
// Behind the tower of today: a level concrete yard between its back wall, the wing of the Central Block and the cut slope, with the floor of a demolished building in it.
const REAR4=[[-25.4,8.5],[-4.5,6.8],[-3.4,6.5],[-2.45,5.5],[-2.25,4.15],[1.3,3.95],[3.3,2.6],[14.9,20.7],[11.4,24],[-16,24],[-25.4,12.6]],SLAB4=[[-9.5,12],[1.2,12.6],[.7,20.2],[-10,19.6]],BANK4=[[-25.4,12.6],[-16,24],[11.4,24],[14.9,20.7],[17.5,19.2],[20,23],[10,31],[-12,36],[-27,22]],zRear=()=>14.2
// The slope behind the wards was cut back and plastered with lime when the South Wing was built; below it, at the right, broken rock was left (photograph of 1958).
const FACE58=[[43.2,3.4],[46,.2],[50,-2.4],[56,-1.2],[60,1.5],[64,.6],[69,2.1],[73,1.2],[79.3,2.4],[79.3,15.6],[43.1,15.6],[42.7,11.5],[42.9,7]]
// Today the same slope is green with creepers and low growth round the stair that zigzags up it (aerial views of 2014-17).
const GREEN4=[[26.8,2.2],[42.7,1.8],[43.4,-1],[47,-5],[56,-7],[66,-7],[71.5,-4.5],[72.6,3],[71.5,8.2],[64,8.4],[57.6,8.8],[52.2,11],[49,12.2],[45.3,12.6],[41.9,11.6],[38.2,10.3],[35.3,9.4],[31.2,9.3],[28.8,5.7]]
const TRAIL=[[27,7.3],...TRACK.map(q=>q.slice(0,2)),[72,7.4]],below=(x,y)=>x>27&&x<72&&y>-9.5&&y<steps(TRAIL,x)+1.6,trodden=(x,y)=>follow(TRACK,x,y)[1]<1.3||FLIGHTS.some(f=>follow(f,x,y)[1]<1.7)||x>66&&x<71&&y>-4.5&&y<1.8 // below that path no trees stand; its own ground and the stair's are clear
const BLACK=[[2.6,56],[3.03,56.5],[3.055,66],[3.1,75],[3.18,92]] // phase, and how far to the right the plaster has turned black with moss (the terrain does the same beyond the lot)
// Level function and surface at a place (c = the point that decides which side of an edge we stand on).
const PLAN=[
 (x,y)=>{
  if(inside(CUTTING,x,y))return [zDrive,S.chunam]
  if(!inside(TERR22,x,y))return x<-41&&y<-6?[zCourt,vn(x*.3,y*.3)>.45?S.scrub:S.slope]:inside(LOWER22,x,y)?[zLow,S.sand]:inside(WALKBED,x,y)?[zWalkBed,S.sand]:[inC([22,-28],19,x,y)?zLow:zHill,wild(x,y)]
  if(inside(HOUSE,x,y)||inside(HOUSE2,x,y))return [zHouse,S.bed]
  if(inside(YARD22,x,y))return [z22,S.chunam];if(inside(TEA,x,y))return [z22,S.gravel]
  if(inside(PATHA,x,y)||inside(PATHB,x,y)||inside(PATHC,x,y))return [zPath22,S.path];if(inside(PROM,x,y))return [zPath22,S.gravel]
  return [z22,inside(WEST22,x,y)?S.bare:S.lawn]},
 (x,y)=>{
  if(inside(CUTTING,x,y))return [zDrive,S.chunam];if(inside(WELL,x,y))return [zWell,S.earth]
  if(!inside(TERR31,x,y))return x<-41&&y<-6?[zCourt,vn(x*.3,y*.3)>.45?S.scrub:S.slope]:[zHill,wild(x,y)]
  if(inside(HOUSE,x,y)||inside(HOUSE2,x,y))return [zHouse,S.bed]
  if(inside(DRIVE31,x,y)||inside(YARD31,x,y)||inside(WARDYARD,x,y))return [z31,S.white]
  if(inside(WALK31,x,y)||inside(HEAD31,x,y))return [zPath31,S.path]
  return [z31,inside(WEST22,x,y)?S.bare:S.lawn]},
 (x,y)=>{
  if(inside(YARD,x,y)){if(inside(MAIN,x,y))return [zPit,S.earth];if(inside(STRIP32,x,y)||inside(PATHDOOR,x,y)||inside(WALK32,x,y))return [zPath32,S.pave];return x<14.4&&y>-36.4?[zCourt32,y>-29?S.trod:S.thin]:[zFloor,y<-35.7?S.lawn:S.service]}
  const a=PLAN[1](x,y);if(a[0]!==z31&&a[0]!==zPath31)return a
  if(inside(DRIVE33,x,y)||inside(FRONT33,x,y))return [zFall,S.white];if(inside(WALK32,x,y))return [zFall,S.pave]
  return [zFall,inside(DRIVE31,x,y)||inside(WALK31,x,y)||inside(HEAD31,x,y)||inside(YARD31,x,y)&&vOf(x,y)>3.4?S.lawn:a[1]]},
 (x,y)=>{
  if(inside(STRIP,x,y))return [zStrip,S.earth]
  if(inside(TRENCH,x,y))return [zTrench,S.floor] // under the outer stair, also west of the forecourt
  if(inside(DECK,x,y)){if(inside(MAIN,x,y)||inside(SOUTH56,x,y))return [zPit,S.floor];if(x<14.4&&y>-36.4)return inside(PATHDOOR,x,y)||inside(WALK32,x,y)||inside(STRIP32,x,y)?[zPath32,S.pave]:[zCourt32,S.lawn];return [zFloor,y>-36.15&&x<24.6?S.service:S.concrete]}
  if(inside(TOPRUN,x,y))return [zFloor,S.concrete]
  const a=PLAN[1](x,y);if(a[0]!==z31&&a[0]!==zPath31&&a[0]!==zWell)return inside(FACE58,x,y)?[zHill,S.plaster]:x>54&&y>-34?[zHill,S.rock]:x>30&&a[0]!==zHill?[zHill,S.slope]:a
  if(inside(BLOCK46,x,y))return [zHouse,S.bed]
  return [zFall,inside(COURT60,x,y)?S.pale:inside(FRONT33,x,y)&&vOf(x,y)>7.4||inside(YARD31,x,y)&&vOf(x,y)<3.4||inside(WARDYARD,x,y)?S.concrete:a[1]===S.bare||inside(FRONT33,x,y)?S.bare:S.lawn]},
 (x,y)=>{
  if(inside(STRIP,x,y))return [zStrip,S.earth]
  if(inside(WALLFOOT,x,y))return [zWallFoot,S.earth]
  if(inside(REAR4,x,y))return [zRear,inside(SLAB4,x,y)?S.slab:S.rear] // pale, worn concrete
  const [z,m]=inside(MODERN,x,y)&&!inside(FOOT,x,y)?[zModern,S.earth]:[zHill,inside(BANK4,x,y)?S.sprayed:wild(x,y)],b=cap(x,y);return b<z(x,y)-.03?[sunk(b,x,y),S.earth]:[z,m]}
]
// Today the ground also has to stay below the car park, the ramp, the drive and the floor of the entrance hall.
// The cut for the ramp is flat a hand beside its walls and rises as a bank on the garden side; towards the street nothing is left between it and the trench for the front
// wall, which ends on a line of its own.
const RAMPWAY=[[-31,-30,4.25],[-28.4,-31.8,4.55],[-25.2,-33.2,4.95],[-20.5,-33.6,5.6],[-16,-33.75,6.22],[-12,-33.85,6.78],[-9.4,-33.9,7.11],[-8.4,-33.9,7.1]],RISE=2,RAMPLINE=RAMPWAY.map(p=>p.slice(0,2))
const RAMPCUT=[4.1,0].map(d=>[-1,1].map(s=>RAMPWAY.map((p,i)=>off(RAMPLINE,s*(d||4.1+(7.05-p[2])/RISE))[i]))).map(([a,b])=>[...a,...b.reverse()])
const TRENCHLINE=(()=>{const P=[];for(let x=-31.3;x<-6.6;x+=.75){let a=streetY(x)-.6,b=a+7;const low=(frontBed(x,a,8)??2.3)+.3;for(let i=0;i<14;i++){const m=(a+b)/2;(frontBed(x,m,8)??99)<low?a=m:b=m}if(b-streetY(x)<6)P.push([x,b])}return [...P,...P.slice().reverse()]})()
const frontCap=(x,y)=>{const f=frontBed(x,y,8);if(x<-31||x>-8.4||f<2.6)return f??99;const [z,d]=follow(RAMPWAY,x,y),up=y>steps(RAMPLINE,x);return up&&d>6.6?f??99:min(z-.5+(up?max(0,d-4.1)*RISE:0),f===undefined||abs(f-z+.5)<.02?99:f)}
const cap=(x,y)=>{const a=frontCap(x,y),b=hallBed(x,y,8)??99;return x>-31.4&&x<-16&&y<-23?min(a,b,3.5+1.25*edge(HALLOW[0],x,y)):min(a,b)}, // no ridge is left between the ramp and the basement
 sunk=(b,cx,cy)=>(x,y)=>{const v=cap(x+(cx-x)*.002,y+(cy-y)*.002);return abs(v-b)<1.7?v:b} // read a hair inside the piece of ground in question: on the edge itself both sides would answer
// Where feet, wheels and trunks stand.
export function level(x,y,p){
 if(!inside(lotAt(p),x,y))return hillside(x,y);const s=stageAt(p),[z]=PLAN[s](x,y)
 if(z===zModern)return ground(x,y,p);if(z===zWell)return wellTread(y);if(z===zWalkBed)return zWalk(x,y);if(z===zTrench)return x>23.4?FLOOR:steps(STAIR,x);if(z===zPit)return FLOOR;if(z===zHouse)return 8.95;if(z===zStrip)return hillside(x,y);return s===4&&p<BORED[1]?max(z(x,y),min(platform(x,y,p),PLAN[3](x,y)[0](x,y))):z(x,y)
}
// How rough the grass is: 1 on lawns, .5 on dry ground, 0 elsewhere. The vegetation can sow blades by it.
export function turf(x,y,p){if(!inside(lotAt(p),x,y))return 0;const m=PLAN[stageAt(p)](x,y)[1];return m===S.lawn?1:m===S.dry||m===S.thin||m===S.scrub?.5:0}

// ---------------------------------------------------------------- what the ground looks like from near by
// The shader is told by two small pictures of each plan, four texels to the metre: how far it is to the edge of the grass and of the paving, how worn
// the place is and how many leaves lie on it | how far to the next joint along and across the bays, the foot of walls, oil above the middle and water below it.
const CHART={x:-62,z:-26,w:568,h:328,d:.25},REACHED=1.28,PAVED=new Set(['stucco','limewash','concrete','gravel'])
const KIND=new Map([[S.dry,1],[S.thin,1],[S.scrub,2],[S.bed,1],[S.trod,2],[S.bare,3],[S.pale,1],[S.concrete,1],[S.rear,2],[S.slab,2],[S.sprayed,3],[S.white,1],[S.plaster,1],[S.sand,1]]) // tells surfaces of the same material apart
// The pit of 1988 is dug from the street up through the lot: a bank as steep as this soil will stand goes ahead, its edge bitten out by the bucket.
// digs: how many metres the work has to go until it reaches a place; STEEP: the rise of its bank; WAY: all the metres there are.
const WAY=84,digs=(x,y)=>50+y+1.5*sin(x*.19+1.3)+.8*sin(x*.53+y*.17+.6)+.35*sin(x*1.31-y*.9)
// The piles of the tower are bored from a platform of rolled earth at the level of the yard to come. The basement below it is dug, again from the street upwards, when the
// rig has left and the columns stand; until then no ground falls below platform().
const BORED=[3.686,3.7],SHELF=7.07,platform=(x,y,p)=>{const X=x+25.98,Y=y+14.1,u=.7547*X+.6561*Y,v=.7547*Y-.6561*X,out=(a,b,c,d)=>hypot(max(0,abs(u-a)-c),max(0,abs(v-b)-d))
 return SHELF-1.45*min(out(0,0,12.9,9.5),out(9.7,-4.1,10.8,8.1))-2.3*max(0,sat((p-BORED[0])/(BORED[1]-BORED[0]))*28-v-12.2-.7*sin(u*.62+1)-.35*sin(u*1.7))}
const DIG=`const float STEEP=2.3,WAY=${WAY}.;
float digs(vec2 w){return 50.-w.y+1.5*sin(w.x*.19+1.3)+.8*sin(w.x*.53-w.y*.17+.6)+.35*sin(w.x*1.31+w.y*.9);}
`
const GROUND=`uniform sampler2DArray tPlan;uniform vec4 uPlanA,uGo;uniform float uBlack;flat in int vPlan,vOldM;in float vTop;in vec3 vOld;
${DIG}int gPlan;vec3 gU=vec3(1.,0.,0.),gV=vec3(0.,0.,1.); // the plan in question, and which way the two axes of the pattern run
void relief(inout Surf s,vec2 g){s.n=normalize(s.ng-gU*g.x-gV*g.y);}
vec3 noised(vec2 p){vec2 i=floor(p),f=p-i,u=f*f*(3.-2.*f),v=6.*f*(1.-f);float a=hash12(i),b=hash12(i+vec2(1,0)),c=hash12(i+vec2(0,1)),d=hash12(i+1.),k=a-b-c+d;return vec3(a+(b-a)*u.x+(c-a)*u.y+k*u.x*u.y,v*(vec2(b-a,c-a)+k*u.yx));}
const mat2 TURNED=mat2(.8,.6,-.6,.8);
float fade(float px,float a){return 1.-smoothstep(.3,1.,px/a);}                     // a pattern is drawn while the picture can show it
float lineAt(float d,float w,float px){return clamp((max(w,px)*.5-d)/px+.5,0.,1.)*min(1.,w/px);}
// Things strewn one to a cell: leaves, pebbles, crumbs, flower heads. x: share of the pixel, y: a number of its own, z: 0 at its middle, 1 at its rim
vec3 fleck(vec2 q,float cell,float many,float r,float slim,float px){
 vec2 u=q/cell,i=floor(u);vec3 h=hash32(i+cell*971.);if(h.z>=many)return vec3(0.,0.,1.);
 float id=h.z/many,a=id*41.,R=r*(.6+.8*fract(id*17.3)),m=min(.5,R/cell);vec2 o=(u-i-mix(vec2(m),vec2(1.-m),h.xy))*cell;o=vec2(o.x*cos(a)+o.y*sin(a),(o.y*cos(a)-o.x*sin(a))*slim);
 float d=length(o);return vec3(clamp((R-d)/max(px,.12*R)+.5,0.,1.)*min(1.,R*R*3.1/(slim*px*px)),fract(id*7.9),min(1.,d/R));
}
vec3 LEAF(float i){return i<.3?vec3(.21,.125,.06):i<.55?vec3(.30,.21,.085):i<.75?vec3(.135,.085,.05):i<.9?vec3(.12,.14,.055):vec3(.38,.27,.10);}
// Mown grass: tufts with dark between them, fresh, tired and bare places, clover and daisies, leaves under the trees
void grassy(inout Surf s,vec2 q,float px,vec4 a,vec4 b,vec3 tint,int kind){
 vec2 r=TURNED*q;float big=vnoise(q*.17+3.),mid=vnoise(r*.62+11.),low=vnoise(q*2.3),fa=fade(px,.16),fb=fade(px,.07),fc=fade(px,.03),k=kind==0?1.:1.5;
 vec3 A=noised(q*6.7),B=noised(r*15.),C=noised(q*37.);A.x=mix(A.x,smoothstep(.08,.70,A.x),.6);B.x=mix(B.x,smoothstep(.10,.66,B.x),.7);float h=.42+(A.x-.5)*.6*fa+(B.x-.5)*.55*fb+(C.x-.5)*.4*fc;
 float tired=smoothstep(.28,.74,big*.5+mid*.5+(low-.5)*.22);vec3 T=texA(int(uMatA[${MAT.turf}].x),q*.25)/uMatC[${MAT.turf}].rgb;
 vec3 col=tint*mix(vec3(.80,.90,.80),vec3(1.2,1.06,1.08),tired)*mix(vec3(1.),T,.8);
 float worn=clamp(a.z*(.55+.95*low),0.,1.),cl=smoothstep(.55,.70,vnoise(q*.37+57.)*.8+low*.2)*(1.-worn)*step(float(kind),.5);col=mix(col,tint*vec3(.70,.90,.92),cl*.55);
 float dry=smoothstep(.56,.80,mid*.45+low*.3+big*.25+worn*.6+(kind==1?.12:0.));col=mix(col,vec3(.235,.20,.112)*(.75+.5*low),dry*.62);
 col*=mix(.66,1.34,h);vec2 g=(A.yz*.15*fa+(B.yz*TURNED)*.17*fb+C.yz*.12*fc)*k;
 float soil=smoothstep(.50,.82,worn*.95+a.w*.24+(low-.5)*.5+(A.x-.5)*.4+(kind==1?.22:kind==2?.12:0.));
 vec3 earth=mix(vec3(.155,.118,.078),vec3(.118,.09,.06),mid)*(.75+.5*B.x);col=mix(col,earth,soil*.8);g*=1.-.55*soil;
 vec3 t=fleck(q,.052,.62,.017,3.2,px),u=fleck(r+2.,.075,.42,.021,1.7,px);col*=1.+(.42*t.x*(.4+t.y)-.38*u.x)*(1.-soil);   // tufts that catch the light, holes between them
 vec3 w=fleck(q,.17,cl*.4,.011,1.,px),d=fleck(r+5.,.23,smoothstep(.60,.78,vnoise(r*.31+91.))*smoothstep(.40,.66,vnoise(q*1.27+17.))*.8*(1.-worn),.010,1.,px);if(kind!=0)w.x=d.x=0.;
 col=mix(col,vec3(.50,.48,.40),w.x*.9);col=mix(col,mix(vec3(.80,.62,.12),vec3(.74,.73,.68),step(.34,d.z)),d.x);
 col*=1.-.2*a.w;for(int i=0;i<2;i++){vec3 l=fleck((i<1?q:r)+float(i)*7.,i<1?.13:.19,min(.85,a.w*(i<1?.62:.5)+.012),i<1?.030:.042,2.1,px);col=mix(col,LEAF(l.y)*(1.15-.5*l.z),l.x*.92);}
 col*=mix(.55,1.,smoothstep(0.,.07,a.x+(B.x-.5)*.05))*(1.-.3*b.y);                 // longer and darker where the mower does not reach
 s.alb=col;s.rough=.94;s.f0=.03;s.trans=.22*(1.-soil);s.ao=mix(.62,1.,h)*(1.-.25*b.y);relief(s,g);
}
// Slopes nobody tends: tussocks one by one, each a little greener or paler than the next, dead blades on the tall ones, earth and rotten granite between them with
// a few stones. How green the tint is says how closely they stand.
void wildly(inout Surf s,vec2 q,float px,vec4 a,vec4 b,vec3 tint){
 vec2 r=TURNED*q;vec3 A=noised(q*.83+3.),B=noised(r*2.1+7.),C=noised(q*5.3+1.),D=noised(r*14.),E=noised(q*39.);float fa=fade(px,1.2),fb=fade(px,.48),fc=fade(px,.19),fd=fade(px,.07),fe=fade(px,.026);
 float a1=mix(.5,A.x,fa),b1=mix(.5,B.x,fb),c1=mix(.5,C.x,fc),d1=mix(.5,D.x,fd),e1=mix(.5,E.x,fe),wide=vnoise(q*.29+17.),green=smoothstep(-.030,.022,tint.g-tint.r+(wide-.5)*.026),light=clamp(lum(tint)/.095,.6,1.5);
 float h=a1*.28+b1*.36+c1*.24+d1*.12,rim=mix(.645,.35,green),on=smoothstep(rim-.045,rim+.045,h+(e1-.5)*.05),tall=smoothstep(rim-.02,rim+.20,h);
 float hue=vnoise(r*1.05+5.)*.6+wide*.4,dry=smoothstep(.50,.74,vnoise(q*.23+41.)*.5+b1*.3+d1*.2);
 vec3 grass=mix(vec3(.026,.036,.014),vec3(.122,.140,.054),clamp(.12+.55*tall+.55*(c1-.5)+.55*(d1-.5)+.4*(e1-.5),0.,1.))*mix(vec3(.76,.98,.84),vec3(1.16,1.04,.92),hue);grass=mix(grass,vec3(.250,.205,.098)*(.45+1.1*d1),dry*(.25+.55*tall));
 vec3 soil=mix(vec3(.070,.050,.032),vec3(.182,.136,.088),clamp(.45*a1+.55*c1+.3*(d1-.5),0.,1.))*(.72+.56*e1);soil=mix(soil,vec3(.245,.205,.150)*(.7+.6*d1),smoothstep(.56,.74,vnoise(q*.47+71.)*.65+c1*.35)*.6);soil=mix(soil,tint*1.15*(.7+.6*c1),.35);
 vec2 g=A.yz*.83*.30*fa+(B.yz*TURNED)*2.1*.15*fb+C.yz*5.3*.048*fc+(D.yz*TURNED)*14.*.010*fd;g*=mix(.45,1.,on);
 vec3 t=fleck(q,.55,.34,.075,1.3,px),u=fleck(r+3.,1.9,.26,.26,1.35,px);float bare=1.-on;soil=mix(soil,mix(vec3(.13,.115,.09),vec3(.36,.33,.275),t.y)*(1.15-.6*t.z*t.z),t.x);
 vec3 col=mix(soil,grass,on)*mix(1.,light,.55);col=mix(col,vec3(.30,.275,.23)*(.55+.5*c1+.3*e1)*(1.2-.75*u.z*u.z),u.x*mix(1.,.35,on));
 vec3 l=fleck(q+7.,.17,min(.5,.06+a.w*.4),.036,2.1,px);col=mix(col,LEAF(l.y)*(1.15-.5*l.z),l.x*.85);
 s.alb=col;s.rough=.95;s.f0=.03;s.trans=.16*on;s.ao=mix(.55,1.,smoothstep(.26,.60,h))*(1.-.25*b.y);relief(s,g);
}
// Earth: 0 cuts and strips, 1 dug beds, 2 the yard of 1932 as in its photograph (fine, dark, crumbs and pebbles in drifts, straw, heel marks), 3 trodden hard, 4 the pit of 1988
void earthy(inout Surf s,vec2 q,float px,vec4 a,vec4 b,vec3 tint,int kind){
 vec2 r=TURNED*q;float big=vnoise(q*.23+9.),mid=vnoise(r*.95),low=vnoise(q*3.9),fa=fade(px,.2),fb=fade(px,.075),fc=fade(px,.032);
 vec3 A=noised(q*4.9),B=noised(r*13.),C=noised(q*31.),T=texA(int(uMatA[${MAT.asphalt}].x),r*.37)/uMatC[${MAT.asphalt}].rgb;
 float drift=smoothstep(.40,.72,mid*.55+low*.45),many=kind==1?.75:kind==2?.32+.6*drift:.25+.45*drift;
 vec3 col=tint*(.70+.34*big+.26*mid)*mix(vec3(1.),T,kind==1?.35:.6);vec2 g=vec2(0.);float ao=1.,wetness=0.;
 if(kind==1){float h=(A.x-.5)*fa+(B.x-.5)*.8*fb+(C.x-.5)*.5*fc;col*=.92+.75*h;g=A.yz*.34*fa+(B.yz*TURNED)*.36*fb+C.yz*.22*fc;ao=.8+.4*h;}
 else if(kind==4){float h=.40*(vnoise(q*1.7+3.)-.5)+.34*(A.x-.5)*fa+.26*(B.x-.5)*fb,pale=smoothstep(.50,.72,vnoise(q*.31+23.)*.6+vnoise(r*1.35+9.)*.28+low*.12),damp=smoothstep(.52,.76,vnoise(r*.21+61.)*.66+mid*.34); // clods, weathered granite and the darker soil from the top, as they were tipped and driven over
  col=tint*(.62+.30*big+.22*mid)*(1.+1.25*h);col=mix(col,vec3(.375,.305,.215)*(.72+.4*low+.5*h),pale*.62);col=mix(col,vec3(.110,.074,.048)*(.8+.6*A.x),damp*.55);vec3 N=noised(q*1.7+3.);col=mix(vec3(dot(col,vec3(.3,.59,.11))),col,.74)*1.12;g=N.yz*.24+A.yz*.34*fa+(B.yz*TURNED)*.20*fb+C.yz*.12*fc;ao=.86+.5*h;many=.6;}
 else{col*=.86+.28*B.x*fb+.22*(C.x-.5)*fc;g=A.yz*.07*fa+(B.yz*TURNED)*.09*fb+C.yz*.10*fc;col=mix(col,tint*vec3(1.55,1.5,1.42),smoothstep(.60,.78,big*.4+low*.6)*(kind==3?.5:.28));}
 if(kind==2){ // the rake went over it, feet have half wiped it out
  float t=(q.x*.93+q.y*.37+(vnoise(q*.9)-.5)*.5)*2.*PI/.052,m=smoothstep(.45,.75,vnoise(q*.55+21.))*fade(px,.018)*(1.-.8*a.z)*smoothstep(.2,.7,low);col*=1.+.08*cos(t)*m;g+=vec2(.93,.37)*sin(t)*.13*m;
  for(int i=0;i<2;i++){vec3 e=fleck((i<1?q:r)+3.,.62,.45*(1.-.5*mid),.052,.42,px);float ring=smoothstep(.55,.85,e.z)*e.x;col*=1.-.22*e.x+.3*ring;}} // heels and soles
 vec3 pale=min(tint*2.7,vec3(.44,.42,.38)),f=fleck(q,.034,many,.0062,1.2,px),p=fleck(r+3.,.085,many*.42,.0125,1.25,px),z=fleck(q+9.,.31,many*.35,.026,1.2,px);
 col=mix(col,mix(tint*.62,pale,step(.42,f.y)*(.5+.5*f.y)),f.x*.85*fade(px,.02));col=mix(col,mix(tint*.7,pale,p.y)*(1.1-.5*p.z*p.z),p.x*.9);col=mix(col,vec3(.30,.27,.22)*(.5+.9*z.y)*(1.15-.6*z.z*z.z),z.x*(kind==1?.5:.95));
 if(kind==4||kind==2&&gPlan==3){ // a building site: lorries and chains have pressed the ground flat and pushed it up beside their tracks, water stands where it is low
  if(kind==2)col=mix(col,vec3(.300,.250,.188)*(.70+.36*low+.30*(B.x-.5)),.70); // dry, with the dust of cement on it
  vec2 e=vec2(.24,0.);float L=float(gPlan*2),here=a.z,tx=texture(tPlan,vec3((q+e.xy-uPlanA.xy)*uPlanA.zw,L)).z-texture(tPlan,vec3((q-e.xy-uPlanA.xy)*uPlanA.zw,L)).z,ty=texture(tPlan,vec3((q+e.yx-uPlanA.xy)*uPlanA.zw,L)).z-texture(tPlan,vec3((q-e.yx-uPlanA.xy)*uPlanA.zw,L)).z,rut=smoothstep(.22,.62,here+(low-.5)*.3),G=length(vec2(tx,ty));
  vec2 way=vec2(-ty,tx)/max(G,.02);float lug=cos(dot(q,way)*2.*PI/.27)*smoothstep(.05,.2,G)*fade(px,.13);col*=1.-.36*rut-.10*rut*lug;col*=1.+.20*smoothstep(.02,.14,here)*(1.-smoothstep(.14,.36,here));g=g*(1.-.6*rut)-vec2(tx,ty)*.62;ao*=1.-.18*rut;
  float pool=kind==4?max(0.,-b.z)+((vnoise(q*1.3+8.)-.5)*.8+(vnoise(r*4.3)-.5)*.3)*step(.02,-b.z):0.;
  if(kind==2){vec2 o=abs(q-vec2(40.1,27.05))-vec2(15.3,8.25);float box=length(max(o,0.))+min(max(o.x,o.y),0.),belt=smoothstep(3.6,.9,box+(mid-.5)*2.4+(low-.5)*.8); // along the scaffold everybody walks; sand, lime and chippings lie about where they are mixed; puddles
   col*=.80+.42*vnoise(q*.19+31.)+.16*(mid-.5);col*=1.-.34*belt;g+=noised(q*.9+5.).yz*.11;float sand=smoothstep(4.2,1.1,length((q-vec2(28.6,43.0))*vec2(.8,1.15))+(low-.5)*2.6+(mid-.5)*1.4),lime=smoothstep(3.6,.8,length((q-vec2(33.6,42.6))*vec2(.75,1.2))+(low-.5)*2.4),chips=smoothstep(3.4,1.,length((q-vec2(38.,42.7))*vec2(.8,1.2))+(low-.5)*2.2+(mid-.5));
   col=mix(col,vec3(.395,.310,.185)*(.75+.5*B.x),sand*.85);col=mix(col,vec3(.52,.50,.45)*(.8+.35*B.x),lime*.7);col=mix(col,vec3(.27,.265,.25)*(.55+.9*B.x),chips*.7);
   const vec3 P[6]=vec3[6](vec3(44.6,40.6,1.7),vec3(19.6,41.4,1.2),vec3(60.4,39.2,2.),vec3(66.8,43.4,1.3),vec3(52.2,43.2,1.),vec3(63.8,30.5,1.5));for(int i=0;i<6;i++)pool=max(pool,1.2-.72*length((q-P[i].xy)*vec2(.8,1.25))/P[i].z+(low-.5)*.5+(mid-.5)*.5);}
  float damp=smoothstep(.22,.55,pool),wet=smoothstep(.66,.73,pool);col*=mix(1.,.52,damp);col=mix(col,vec3(.060,.048,.036),wet*.8);g*=1.-wet;many*=1.-wet;s.f0=mix(.03,.022,wet);wetness=wet;}
 if(kind!=1&&wetness<.5){vec3 l=fleck(r+1.,.23,kind==4?.09:.16,.035,13.,px);col=mix(col,vec3(.42,.35,.21),l.x*.8);}       // straw and splinters
 if(kind==0||kind==3||kind!=4&&a.w>.02){for(int i=0;i<2;i++){vec3 l=fleck((i<1?q:r)+float(i)*7.,i<1?.12:.17,min(.9,a.w*.7+(kind==0?.1:.02)),i<1?.030:.042,2.1,px);col=mix(col,LEAF(l.y)*(1.15-.5*l.z),l.x*.92);}
  float weed=smoothstep(.66,.8,mid*.4+low*.35+A.x*.25+.12*b.y+(kind==0?.03:-.05))*(1.-a.z);col=mix(col,vec3(.085,.115,.042)*(.6+.8*B.x),weed*.75);}
 float lap=(low*.6+B.x*.4-.30)*.13;if(kind==2&&gPlan!=3&&a.y>-.3){float over=clamp((lap+a.y)/px+.5,0.,1.);col=mix(col,vec3(.40,.38,.33)*(.8+.3*B.x),over);g*=1.-over;} // cement ran out over the edge of the path; in the plan of 1956 the whole site counts as paved already
 col*=mix(.62,1.,gPlan==3&&kind==2?1.:smoothstep(0.,.09,-a.y))*(1.-.3*b.y);s.alb=col;s.rough=mix(.95,.05,wetness);if(wetness<=0.)s.f0=.03;s.ao=ao*(1.-.2*b.y);relief(s,g);
}
// Lime, cement, concrete and rolled gravel: clouds, joints, hairline cracks, earth washed over the edges, grass hanging in, oil, tyres and puddles
void paved(inout Surf s,vec2 q,float px,vec4 a,vec4 b,vec3 tint,int id,int kind){
 vec2 r=TURNED*q;vec4 m=uMatA[id];int L=int(m.x);bool gravel=id==${MAT.gravel},poured=id==${MAT.concrete};
 float big=vnoise(q*.15+5.),mid=vnoise(r*.77),low=vnoise(q*3.3),fb=fade(px,.07);vec3 B=noised(r*14.),C=noised(q*38.),T=texA(L,q*m.y)/uMatC[id].rgb,n=texN(L,q*m.y);vec2 g=n.xy*.8;
 if(gravel){vec2 u=r*m.y*1.13+.4;vec3 T2=texA(L,u)/uMatC[id].rgb,n2=texN(L,u);if(lum(T2)>lum(T)){T=T2;g=n2.xy*.8;}}
 vec3 col=tint*mix(vec3(1.),T,gravel?.9:poured?.55:.75)*(1.+(big-.5)*.20+(mid-.5)*.15+(low-.5)*.07);
 if(gravel)col=mix(col,tint*vec3(1.16,1.1,1.02)*(.85+.3*B.x),a.z*.7);else col*=mix(vec3(1.),vec3(.84,.82,.78),a.z*(.5+.8*low));
 col*=1.+.03*clamp(b.x*30.,-1.,1.)+.025*clamp(b.w*30.,-1.,1.);                           // no two bays were mixed alike
 // earth and dead leaves collect along the edges
 float near=max(0.,a.y),wash=exp(-near/.07)*(.35+.9*low)+exp(-near/.38)*.30*smoothstep(.3,.8,mid*.5+low*.5);col=mix(col,vec3(.17,.135,.088)*(.7+.6*B.x),clamp(wash*(poured?.55:.7),0.,.8));
 float moss=b.y*smoothstep(.35,.75,mid*.5+low*.5)+a.w*.25;col=mix(col,vec3(.115,.12,.07),clamp(moss*(kind==2||kind==3?.75:.45),0.,.7));
 // hairline cracks: short jagged pieces in some places, none in the fresh cement of 1932
 vec3 e=noised(r*.31+(vec2(vnoise(q*2.3),vnoise(r*2.3+4.))-.5)*.16+(vec2(vnoise(q*11.),vnoise(r*11.+4.))-.5)*.022);float torn=abs(e.x-.5)/max(length(e.yz)*.31,.05),some=smoothstep(.55,.70,vnoise(q*.29+33.)+(kind==2?.05:0.))*smoothstep(.44,.60,vnoise(r*.83+61.));if(gPlan==2)some*=id==${MAT.limewash}?.35:0.;
 if(!gravel){col*=1.-.42*lineAt(torn,.0045+.004*low,px)*some;float j=min(abs(b.x),abs(b.w));col*=1.-.5*lineAt(j,.011,px)-.12*exp(-j/.05);}
 // stains
 float stain=smoothstep(.42,.86,max(0.,b.z)*1.2+((vnoise(q*3.1+5.)-.5)*.8+(vnoise(r*9.7)-.5)*.5)*step(.03,b.z));col*=mix(1.,.34,stain*.85);
 vec3 l=fleck(q,.21,min(.7,a.w*.45+.012),.033,2.1,px),p=fleck(r,.12,gravel?.5:.05+.35*exp(-near/.25),gravel?.012:.007,1.2,px);col=mix(col,tint*(.45+.9*p.y)*(1.1-.4*p.z),p.x*.8);col=mix(col,LEAF(l.y)*(1.15-.5*l.z),l.x*.92);
 float rough=clamp(n.z*m.z,.3,1.);rough=mix(rough,.5,stain*.5);
 // what grows or crumbles over the edge
 bool turf=a.x>-a.y-.04;if(turf){vec3 D=noised(r*91.);float lap=(B.x*.4+C.x*.35+D.x*.5-.42)*.105,over=clamp((lap-a.y)/px+.5,0.,1.)*fade(px,.10);col=mix(col,mix(vec3(.05,.052,.024),vec3(.135,.145,.066),D.x*.6+C.x*.4),over*.9);rough=mix(rough,.95,over);}
 else if(poured&&gPlan==2){float bite=(low*.6+B.x*.4-.44)*.17,over=clamp((bite-a.y)/px+.5,0.,1.);col=mix(col,vec3(.10,.072,.046)*(.7+.7*B.x),over);rough=mix(rough,.95,over);}
 float pool=max(0.,-b.z)+((vnoise(q*1.6+8.)-.5)*.9+(vnoise(r*5.3)-.5)*.35)*step(.02,-b.z),damp=smoothstep(.28,.52,pool),wet=smoothstep(.66,.74,pool);col*=mix(1.,.55,damp);rough=mix(mix(rough,.42,damp),.05,wet);g*=1.-wet;s.f0=mix(.04,.022,wet);
 s.alb=col;s.rough=rough;s.ao=1.-.25*b.y;relief(s,g*(1.-wet)*.7);
}
// The cut slope behind the wards, a skin of lime plaster on a lumpy face: laid in lifts, weep holes and what ran out of them, broad and fine streaks
// of rain, patches in another mix, tufts in the cracks, and dark growth that creeps in from the left
void limed(inout Surf s,vec2 q,float px,vec4 b,vec3 tint){
 vec2 r=TURNED*q;float x=q.x,up=vP.y,mid=vnoise(r*.77),low=vnoise(q*3.3);vec3 A=noised(q*.55+4.),B=noised(r*1.9),C=noised(q*7.3),D=noised(r*31.),T=texA(int(uMatA[${MAT.stucco}].x),q*.4)/uMatC[${MAT.stucco}].rgb;
 vec2 g=A.yz*.15+(B.yz*TURNED)*.085+C.yz*.055*fade(px,.14)+D.yz*.06*fade(px,.032);
 float lift=(up+(vnoise(vec2(x*.21,3.))-.5)*.7)/2.3,k=floor(lift+.5),jd=abs(lift-k)*2.3,bay=(x+hash11(floor(lift)+3.)*5.)/6.7,vd=abs(fract(bay+.5)-.5)*6.7,tone=hash12(vec2(floor(bay),floor(lift))+3.);
 vec3 col=mix(tint,vec3(dot(tint,vec3(.33,.45,.22))),.22)*vec3(.97,.965,.90)*mix(vec3(1.),T,.7)*(.63+.17*tone+.16*(mid-.5)+.12*(low-.5)+.10*(C.x-.5));
 float wide=vnoise(vec2(x*.47+(vnoise(q*.31)-.5)*1.1+3.,up*.085)),band=vnoise(vec2(x*1.55+(vnoise(q*.6)-.5)*.9,up*.15+7.)),fine=vnoise(vec2(x*7.1+(vnoise(q*1.7)-.5)*.6,up*.36+2.));
 col=mix(col,vec3(.185,.168,.135),smoothstep(.44,.80,wide*.5+band*.5)*.62);col=mix(col,vec3(.105,.095,.074),smoothstep(.56,.84,fine)*smoothstep(.28,.72,band)*.55*fade(px,.22));
 col=mix(col,vec3(.60,.57,.50),smoothstep(.70,.90,vnoise(vec2(x*2.6+40.,up*.13)))*.34);                                            // lime washed out of the joints
 float rep=vnoise(q*.23+vec2(13.,5.))*.72+vnoise(q*.95)*.28,patchy=smoothstep(.650,.672,rep+(C.x-.5)*.022);col=mix(col,vec3(.335,.312,.270)*(.80+.4*C.x)*(.8+.4*band),patchy*.62);col*=1.-.26*exp(-abs(rep+(C.x-.5)*.022-.661)*150.);
 col*=1.-.50*lineAt(jd,.035,px)-.13*exp(-jd/.09)-.34*lineAt(vd,.022,px);g.y+=.5*sign(lift-k)*exp(-jd*jd*900.)*fade(px,.06);
 vec2 w=vec2(2.3,1.55),c=vec2(x,up)/w;c.x+=.5*mod(floor(c.y),2.);vec2 i=floor(c),d=(fract(c)-.5+(hash22(i+7.)-.5)*.16)*w;float h=hash12(i+3.);
 col=mix(col,mix(vec3(.10,.088,.065),vec3(.20,.115,.058),step(.82,h)),step(d.y,0.)*exp(d.y*(.9+2.2*h))*smoothstep(.15+.12*h,.0,abs(d.x+.05*sin(d.y*7.+h*9.)))*step(.28,h)*.72);col=mix(col,vec3(.012),smoothstep(.052+px,.052-px*.5,length(d))*(1.-smoothstep(.05,.14,px)));
 vec3 e=noised(r*.31+(vec2(vnoise(q*2.3),vnoise(r*2.3+4.))-.5)*.16+(vec2(vnoise(q*11.),vnoise(r*11.+4.))-.5)*.022);float torn=abs(e.x-.5)/max(length(e.yz)*.31,.05),some=smoothstep(.42,.62,vnoise(q*.29+33.));col*=1.-.62*lineAt(torn,.02,px)*some;
 float grown=smoothstep(-2.4,2.4,uBlack-x+(vnoise(vec2(x*.47,up*.21)+5.)-.5)*8.+(low-.5)*3.+(band-.5)*5.),edge=max(b.y,.9*smoothstep(.35,.05,min(torn,jd*1.6))*some),m=smoothstep(.24,1.02,grown*1.08+(band-.5)*.34+(fine-.5)*.22+(low-.5)*.30+(C.x-.5)*.30+(D.x-.5)*.16+edge*.14);
 col=mix(col,mix(vec3(.030,.033,.020),vec3(.095,.098,.055),clamp(C.x*.7+low*.5-.1,0.,1.))*(.75+.5*D.x),m*.93);g*=1.+.8*m;
 for(int n=0;n<2;n++){vec3 t=fleck((n<1?q:r)+float(n)*5.,n<1?.62:1.35,clamp(.05+.42*edge+.55*m,0.,.8),n<1?.13:.27,1.5,px);float leaf=smoothstep(.95,.35,t.z+.9*(C.x-.5)+.8*(D.x-.5));col=mix(col,mix(vec3(.046,.056,.024),vec3(.115,.120,.052),t.y)*(1.15-.5*t.z)*(.55+.9*D.x),min(1.,t.x*3.)*leaf*.92);g*=1.-.4*t.x;}
 s.alb=col;s.rough=.93;s.f0=.03;s.ao=(1.-.25*b.y)*(.82+.30*A.x);s.n=normalize(s.ng-vec3(g.x,0.,g.y));
}
// Earth cut upright, as on every building site of these slopes: a hand of dark topsoil hung with roots, red-brown soil, then granite weathered to buff and pink
// sand with pale clay, its old joints and a few grey stones still in it. Rain has cut gullies, picks have left short slanting marks.
void cutEarth(inout Surf s,vec2 q,float px,float depth){
 float big=vnoise(q*vec2(.27,.46)+5.),mid=vnoise(q*vec2(1.1,1.7)+7.),low=vnoise(q*vec2(4.3,5.9)+3.),fine=mix(.5,vnoise(q*19.),fade(px,.07)),top=max(0.,depth+(vnoise(vec2(q.x*.7,2.))-.5)*.5+(mid-.5)*.2);vec2 g=vec2(0.);
 float deep=smoothstep(.7,3.1,top+(big-.5)*3.4+(low-.5)*.5),clay=smoothstep(.57,.76,vnoise(q*vec2(.8,1.25)+31.)*.72+low*.28)*deep,rust=smoothstep(.56,.82,vnoise(q*vec2(1.5,.8)+57.)*.62+low*.38)*(1.-clay);
 vec3 col=mix(vec3(.200,.134,.088),vec3(.325,.250,.175),deep);col=mix(col,vec3(.47,.41,.33),clay*.72);col=mix(col,vec3(.215,.128,.080),rust*.28);col*=.62+.34*mid+.26*low+.2*fine;
 float w=(vnoise(q*vec2(.6,.5)+19.)-.5)*.7,j=min(abs(fract(dot(q,vec2(.62,.21))+w)-.5)/.65,abs(fract(dot(q,vec2(-.17,.71))+w+.3)-.5)/.73);col*=1.-.42*lineAt(j,.022,px)*deep*smoothstep(.35,.6,mid);
 float x=q.x+(vnoise(vec2(q.x*.8,q.y*.6))-.5)*1.5+(low-.5)*.25,k=smoothstep(.15,1.9,top);vec3 a=noised(vec2(x*1.25,q.y*.36)),b=noised(vec2(x*4.1+9.,q.y*.62+4.)); // gullies, broad and narrow
 float ga=smoothstep(.40,.10,a.x)*k,gb=smoothstep(.38,.12,b.x)*k*fade(px,.2);col*=1.-.30*ga-.22*gb;col=mix(col,vec3(.40,.32,.23),smoothstep(.62,.9,a.x)*k*.3);g.x+=(a.y*1.25*.13+b.y*4.1*.04*fade(px,.2))*k;
 vec3 e=noised(q*vec2(1.9,2.4)+13.),f=noised(q*vec2(7.,9.)+5.);g+=e.yz*vec2(1.9,2.4)*.075+f.yz*vec2(7.,9.)*.016*fade(px,.14);vec3 swell=noised(q*vec2(.37,.55)+27.);g+=swell.yz*.17;col*=.88+.24*swell.x;
 if(gPlan==4){vec2 c=vec2(1.35,2.3),i=floor(q/c+vec2(.5*mod(floor(q.y/c.y),2.),0.));vec3 h=hash32(i+3.);float t=(q.x+(h.x-.5)*.5*q.y)*2.*PI/.165,m=fade(px,.15)*smoothstep(.25,.6,h.y)*smoothstep(.3,.7,vnoise(q*.8+9.));g.x+=cos(t)*.34*m;col*=1.+.10*sin(t)*m;} // the teeth of the bucket
 for(int n=0;n<2;n++){float lean=n<1?.42:-.34;vec2 u=vec2(q.x+q.y*lean,q.y)+float(n)*vec2(.31,.17),c=vec2(.27,.52);u.x+=.5*c.x*mod(floor(u.y/c.y),2.);vec2 i=floor(u/c),d=u-(i+.5)*c;vec3 h=hash32(i+float(n)*37.);d+=(h.xy-.5)*vec2(.15,.26); // pick marks: lit on one side, dark on the other
  float m=smoothstep(.07+.09*h.x,.02,abs(d.y))*step(.52,h.z)*smoothstep(.52,.64,n<1?vnoise(q*.61+71.):1.-vnoise(q*.61+71.))*(1.-.7*ga)*fade(px,.10)*smoothstep(.3,.6,top),r=d.x/(.026+.03*h.y);col*=1.+.22*m*(exp(-(r-.7)*(r-.7)*2.)-exp(-(r+.6)*(r+.6)*2.)*1.3);g+=vec2(1.,lean)*m*.42*r*exp(-r*r);}
 {vec2 c=vec2(2.9,2.1),i=floor(q/c);vec3 h=hash32(i+11.),h2=hash32(i+43.);float has=step(h.z,.36)*smoothstep(1.,1.6,depth),R=.12+.34*h2.x*h2.x;vec2 d=q-(i+.5+(h.xy-.5)*.5)*c;d=mat2(.95,.31,-.31,.95)*d;d.y*=1.3+.7*h2.y; // grey stones the weather has left, half in the earth and stained by it
  float l=length(d)+R*((vnoise(d*4.6/R*.35+h2.xy*9.)-.5)*.75+(vnoise(d*11./R*.35+h2.yz*9.)-.5)*.28),in_=clamp((R-l)/max(px,.03)+.5,0.,1.)*has,dome=sqrt(max(1.-l*l/(R*R),0.));
  col*=1.-.5*has*exp(-abs(l-R)*18.)*smoothstep(.10,-.12,d.y);col=mix(col,mix(col,vec3(.235,.218,.185)*(.55+.55*low+.35*fine),.45+.45*dome),in_);g=mix(g,g*.5-d/R*(1.05-.75*dome),in_);}
 for(int n=0;n<2;n++){vec3 t=fleck(q+float(n)*3.7,n<1?.16:.37,.5,n<1?.020:.045,1.35,px);col=mix(col,mix(vec3(.17,.12,.08),vec3(.46,.40,.32),t.y)*(1.15-.6*t.z*t.z),t.x*.8*smoothstep(.3,.7,top));}
 col=mix(vec3(dot(col,vec3(.3,.59,.11))),col,.68);float T=1.-smoothstep(.20,.42,top+(low-.5)*.16);col=mix(col,vec3(.062,.044,.028)*(.65+.8*low*fine+.3*mid),T*.94);
 for(int n=0;n<2;n++){float u=(q.x+(vnoise(vec2(q.x*2.6,q.y*2.1+float(n)*7.))-.5)*.22)*(n<1?7.:13.)+float(n)*5.,i=floor(u),h=fract(sin(i*12.9898+float(n))*43758.5453),z=.12+1.25*h*h*h;col=mix(col,vec3(.105,.078,.05),lineAt(abs(fract(u)-.5)/(n<1?7.:13.),.011,px)*smoothstep(z,z*.7,depth)*.8);} // roots
 float over=.02+(.16+.62*smoothstep(.55,.85,vnoise(vec2(q.x*.83,3.))))*vnoise(vec2(q.x*2.1,9.))*(.35+.65*vnoise(vec2(q.x*31.,q.y*2.)))*(.5+.9*vnoise(vec2(q.x*9.,4.)));col=mix(col,mix(vec3(.075,.088,.034),vec3(.20,.185,.085),vnoise(vec2(q.x*47.,q.y*3.))),clamp((over-depth)/max(px,.012)+.5,0.,1.)*.92); // grass hangs over the edge
 float wet=uScene.x;s.alb=clamp(col*mix(1.,.5,wet),vec3(.008),vec3(.9));s.rough=mix(.95,.5,wet*.8);s.f0=.03;s.metal=0.;s.ao=1.-.35*ga-.18*gb;
 vec3 t=normalize(vec3(-s.ng.z,0.,s.ng.x)+1e-5);t*=dot(t,dFdx(vP)*dFdx(q.x)+dFdy(vP)*dFdy(q.x))<0.?-1.:1.;s.n=normalize(s.ng-t*g.x-vec3(0.,1.,0.)*g.y);
}
// Rock laid bare by the cut for the South Wing (photograph of 1958): pale granite in jointed faces, between them granite weathered to buff sand, with rills,
// rusty patches and drifts of chips. One sees it from the front, so its pattern runs along the slope (w: along its foot, and up it) and not over the plan.
void broken(inout Surf s,vec2 w,float px,float k){
 vec2 r=TURNED*w,g=vec2(0.);float big=vnoise(w*.21+5.),mid=vnoise(r*.87+2.),low=vnoise(w*3.1),sm=vnoise(r*7.7+3.),fine=mix(.5,vnoise(r*19.),fade(px,.06));
 vec3 a=noised(vec2((w.x+(mid-.5)*.9+(low-.5)*.12)*1.3,w.y*.17)),b=noised(vec2(w.x*4.1+mid*1.4+9.,w.y*.36+4.)),e=noised(w*2.3+13.),f=noised(r*8.5+5.);float ga=smoothstep(.42,.12,a.x),gb=smoothstep(.36,.10,b.x)*fade(px,.2);
 vec3 col=mix(vec3(.285,.222,.155),vec3(.425,.370,.285),smoothstep(.30,.68,big*.5+low*.3+sm*.2));col=mix(col,vec3(.285,.170,.105),smoothstep(.47,.64,vnoise(w*vec2(.55,.8)+41.)*.58+low*.24+sm*.18)*.5);
 col*=.52+.32*mid+.28*low+.24*sm+.22*fine;col*=1.-.34*ga-.20*gb;g.x+=a.y*1.3*.22+b.y*4.1*.04*fade(px,.2);g+=e.yz*2.3*.06+(f.yz*TURNED)*8.5*.012*fade(px,.12);
 float many=smoothstep(.40,.72,vnoise(w*.62+23.)*.7+ga*.35);                                                                                      // chips lie in the rills and under the faces
 for(int n=0;n<3;n++){float c=n<1?.07:n<2?.16:.34;vec3 t=fleck((n==1?r:w)+float(n)*3.7,c,(n<1?.55:n<2?.45:.26)*(.25+.75*many),c*.17,1.3,px);col=mix(col,mix(vec3(.20,.165,.125),vec3(.55,.51,.44),t.y)*(.75+.35*low)*(1.18-.72*t.z*t.z),t.x*.85);}
 // solid faces: the rock has split along uneven lines, and each side of them leans its own way
 float solid=smoothstep(.485,.555,vnoise(w*vec2(.29,.25)+11.)*.60+mid*.24+low*.10+sm*.06);
 if(solid>0.){vec2 m=vec2(.47,.71),j=vec2(low,vnoise(w*3.1+70.))-.5+(vec2(sm,vnoise(w*7.3+40.))-.5)*.55;vec3 c=noised(w*m+j*.15+30.),d=noised(r*vec2(1.9,1.15)+j*.34+50.),h=noised(w*vec2(.9,2.9)+j*.42+90.);float C=abs(c.x-.5)/max(length(c.yz*m),.05),D=abs(d.x-.5)/max(length(d.yz)*1.5,.1);
  vec2 lean=(smoothstep(.49,.51,c.x)-.5)*vec2(.42,.60)+(smoothstep(.485,.515,d.x)-.5)*vec2(-.46,.34)+(smoothstep(.48,.52,h.x)-.5)*vec2(.10,.30);
  float run=smoothstep(.50,.78,vnoise(vec2(w.x*2.9+(low-.5)*.5,w.y*.24+7.))*.8+sm*.2),rust=smoothstep(.55,.72,vnoise(w*vec2(1.7,.7)+57.)*.7+sm*.3);
  vec3 q=mix(vec3(.275,.250,.212),vec3(.455,.425,.37),smoothstep(.25,.75,mid*.45+low*.35+sm*.2))*(.80+.22*fine+.16*(sm-.5));q=mix(q,vec3(.130,.114,.090),run*.50);q=mix(q,vec3(.315,.200,.118),rust*.42);
  q*=1.-.62*lineAt(C,.032,px)*smoothstep(.30,.48,mid+.2*sm)-.42*lineAt(D,.016,px)*smoothstep(.32,.55,low+.2*mid)-.14*exp(-C/.09);g=mix(g,lean+e.yz*2.3*.05+(f.yz*TURNED)*8.5*.010*fade(px,.12),solid);col=mix(col*(1.-1.6*solid*(1.-solid)),q,solid);}
 float weed=vnoise(w*.83+61.)*.62+low*.38+.12*ga-.16*solid,tuft=smoothstep(-.03,.05,weed-.66+(sm-.5)*.34+(fine-.5)*.22),blade=mix(.5,vnoise(w*vec2(41.,13.)),fade(px,.05));
 col=mix(col,mix(vec3(.062,.074,.030),vec3(.185,.185,.080),blade*.6+sm*.4),tuft*.9);g*=1.-.5*tuft;
 s.alb=mix(s.alb,col,k);s.rough=mix(s.rough,.93,k);s.ao=mix(s.ao,1.-.25*ga,k);s.n=normalize(mix(s.n,normalize(s.ng-vec3(g.x,g.y*.72,-g.y*.69)),k));
}
void surface(inout Surf s){
 vec3 tint=vTint.rgb*vTint.rgb;vec2 bank=vec2(vP.x,vP.y*.72-vP.z*.69),bx=dFdx(bank),by=dFdy(bank);int M=vM,kind=int(vTint.a*3.+.5);gPlan=vPlan;
 if(uGo.w>0.&&uGo.w<1.&&uGo.w*WAY-digs(vP.xz)+(vnoise(vP.xz*1.1)-.5)*.9+(vnoise(vP.xz*4.7)-.5)*.45<0.){M=vOldM&63;kind=vOldM>>6;tint=vOld*vOld;gPlan=3;} // ahead of the bank everything is as it was
 if(abs(s.ng.y)<.3){
  if(vM==${MAT.ground}){cutEarth(s,vUv,max(length(dFdx(vUv)),length(dFdy(vUv)))*exp2(uBias)+2e-4,vTop);return;}
  tableSurface(s,vM,vUv,vP,tint);
  if(vM==${MAT.turf}){vec2 q=vUv*vec2(46.,30.);float n=vnoise(q),h=vnoise(q*vec2(2.1,.7)+5.);s.alb=mix(vec3(.052,.038,.024),vec3(.10,.105,.047),smoothstep(.35,.75,n*.6+h*.4))*(.7+.6*h);s.rough=.95;s.n=s.ng;}
  return;}
 vec2 q=vP.xz,ex=dFdx(q),ey=dFdy(q),u=(q-uPlanA.xy)*uPlanA.zw;
 float px=max(sqrt(abs(ex.x*ey.y-ex.y*ey.x)),.4*max(length(ex),length(ey)))*exp2(uBias)+2e-4;
 // on a steep bank the pattern runs along it and up it, or it would be drawn out into streaks
 if(M!=${MAT.stucco}&&s.ng.y+(vnoise(q*1.7)-.5)*.14<.71){vec3 d=s.ng;bool front=abs(d.z)>=abs(d.x);q=vec2(front?vP.x:vP.z,vP.y*1.1);px=.55*(length(dFdx(vP))+length(dFdy(vP)))*exp2(uBias)+2e-4;gU=normalize(vec3(d.z,0.,-d.x)+1e-5);if((front?gU.x:gU.z)<0.)gU=-gU;gV=normalize(vec3(-d.x*d.y,1.-d.y*d.y,-d.z*d.y)+1e-5);}
 vec4 a=texture(tPlan,vec3(u,float(gPlan*2)),uBias),b=texture(tPlan,vec3(u,float(gPlan*2+1)),uBias);a.xy=(a.xy*255.-128.)*${(REACHED/127).toFixed(6)};b.xw=(b.xw*255.-128.)*${(REACHED/254).toFixed(6)};b.z=(b.z*255.-128.)/127.;
 if(M==${MAT.turf})grassy(s,q,px,a,b,tint,kind);else if(M==${MAT.ground}){
  float dug=kind==0?smoothstep(2.6,3.,tint.r/max(tint.b,.004)):0.,k=kind==0?smoothstep(.17,.29,tint.r)*(1.-dug)+dug*smoothstep(.93,.86,s.ng.y)*.7:0.; // earth is redder than all that has weathered; rills run where it slopes
  if(dug>.5&&s.ng.y<.66){cutEarth(s,q,px,vTop);return;}
  if(kind==0&&dug<.5)wildly(s,q,px,a,b,tint);else earthy(s,q,px,a,b,tint,kind==0&&gPlan==4?4:kind);if(k>0.)broken(s,bank,max(sqrt(abs(bx.x*by.y-bx.y*by.x)),.4*max(length(bx),length(by)))*exp2(uBias)+2e-4,k);}else if(M==${MAT.stucco}&&kind==1){limed(s,q,px,b,tint);float e=max(sqrt(abs(bx.x*by.y-bx.y*by.x)),.4*max(length(bx),length(by)))*exp2(uBias)+2e-4,l=a.y+.16-.62*vnoise(bank*1.15+3.)-.26*vnoise(bank*4.3+8.)-.07*vnoise(bank*17.);s.alb*=1.-.55*exp(-max(l,0.)*16.);if(l<e)broken(s,bank,e,clamp(.5-l/e,0.,1.));} // its lower edge has broken away
 else paved(s,q,px,a,b,tint,M,kind);
 // rain, as on every other surface
 float w=uScene.x*uMatB[M].w;if(w>0.){s.alb*=mix(1.,.47,w);s.rough=mix(s.rough,.24,w*.85);if(s.ng.y>.92){float pd=smoothstep(.52,.62,fbm2(q*.33)+uRain.y*.22-(M==${MAT.turf}?.28:M==${MAT.ground}?.22:.13))*uRain.y*uMatB[M].w;s.rough=mix(s.rough,.045,pd);s.n=normalize(mix(s.n,s.ng,pd*.95));s.alb*=mix(1.,.72,pd);s.f0=mix(s.f0,.022,pd);}}
 s.alb=clamp(s.alb,vec3(.008),vec3(.92));
}`
// Paints those pictures. The edges come from the skin itself: [a,b,plans to the left of it],[…,plans to the right]; the rest from the lists below.
function chart(edges,{trees,cars,detail}){
 const f=detail>.6?1:2,d=CHART.d*f,W=CHART.w/f,H=CHART.h/f,N=W*H,out=new Uint8Array(N*40),X=i=>CHART.x+(i+.5)*d,Y=j=>-(CHART.z+(j+.5)*d)
 const box=(P,r)=>{const x=P.map(p=>p[0]),y=P.map(p=>p[1]);return [max(0,floor((min(...x)-r-CHART.x)/d)),min(W-1,ceil((max(...x)+r-CHART.x)/d)),max(0,floor((-max(...y)-r-CHART.z)/d)),min(H-1,ceil((-min(...y)+r-CHART.z)/d))]}
 const spot=(s,c,i,j)=>((s*2+(c>>2))*N+j*W+i)*4+(c&3),most=(s,c,i,j,v)=>{const k=spot(s,c,i,j),q=sat(v)*255;if(q>out[k])out[k]=q}
 const over=(P,r,fn)=>{const [i0,i1,j0,j1]=box(P,r);for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)fn(i,j,X(i),Y(j))}
 // signed distance to the edges between grass and all else (0), between paving and all else (1); far from any edge only the sign counts
 const far=new Float32Array(N),val=new Float32Array(N),R=REACHED,lines=[];for(const [,E] of edges)if(E[1])lines.push([E[0][0],E[0][1],E[0][2],E[1][2]])
 for(let s=0;s<5;s++)for(let c=0;c<2;c++){far.fill(9);val.fill(0);const is=m=>c?PAVED.has(m[0]):m[0]==='turf'
  for(const [a,b,P,Q] of lines){const p=is(P[s][1]);if(p===is(Q[s][1]))continue;const dx=b[0]-a[0],dy=b[1]-a[1],q=dx*dx+dy*dy,l=Math.sqrt(q),[i0,i1,j0,j1]=box([a,b],R)
   for(let j=j0;j<=j1;j++){const v=Y(j)-a[1];for(let i=i0;i<=i1;i++){const u=X(i)-a[0],t=min(1,max(0,(u*dx+v*dy)/q)),ex=u-dx*t,ey=v-dy*t,h=ex*ex+ey*ey;if(h>R*R)continue;const o=(dx*v-dy*u)/l,m=Math.sqrt(h),k=j*W+i,z=m-abs(o)*1e-3;if(z<far[k]){far[k]=z;val[k]=o>0===p?m:-m}}}}
  const pass=(n,m,at)=>{for(let j=0;j<m;j++){let last=0;for(let i=0;i<n;i++){const k=at(i,j);if(val[k])last=val[k]>0?R:-R;else if(last)val[k]=last}}}
  for(let q=0;q<2;q++){pass(W,H,(i,j)=>j*W+i);pass(W,H,(i,j)=>j*W+W-1-i);pass(H,W,(j,i)=>j*W+i);pass(H,W,(j,i)=>(H-1-j)*W+i)}
  for(let k=0,o=(s*2*N)*4+c;k<N;k++,o+=4)out[o]=round(128+val[k]/R*127)}
 for(let s=0;s<5;s++)for(let k=0,o=((s*2+1)*N)*4;k<N;k++,o+=4){out[o]=out[o+3]=255;out[o+2]=128}
 // foot of walls: wherever the level jumps, and round the houses
 const wall=(s,a,b)=>over([a,b],1.4,(i,j,x,y)=>{const dx=b[0]-a[0],dy=b[1]-a[1],t=sat(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1));most(s,5,i,j,Math.exp(-hypot(x-a[0]-dx*t,y-a[1]-dy*t)/.38))})
 for(const [a,b,P,Q] of lines){const m=[(a[0]+b[0])/2,(a[1]+b[1])/2];for(let s=0;s<5;s++)if(P[s][0]!==Q[s][0]&&abs(P[s][0](...m)-Q[s][0](...m))>.2)wall(s,a,b)}
 const ring=(s,P)=>P.forEach((a,i)=>wall(s,a,P[(i+1)%P.length]));for(const s of [0,1,2,3])for(const P of [HOUSE,HOUSE2])ring(s,P);ring(2,MAIN);ring(3,MAIN);ring(3,SOUTH56);ring(3,BLOCK46)
 // strokes and spots, strongest in the middle; joints of paving laid in bays: the sign changes from bay to bay, so that the joint itself stays sharp
 const stroke=(s,c,P,w,v)=>{const S=lengths(P);over(P,w,(i,j,x,y)=>most(s,c,i,j,v*(1-smooth(.25,1,abs(near(P,S,x,y)[0])/w))))},dot=(s,c,x0,y0,r,v,hard=.3)=>over([[x0,y0]],r,(i,j,x,y)=>most(s,c,i,j,v*(1-smooth(hard,1,hypot(x-x0,y-y0)/r))))
 const spill=(s,x0,y0,r,v,hard=.3)=>over([[x0,y0]],r,(i,j,x,y)=>{const k=spot(s,6,i,j),q=round(128+v*127*(1-smooth(hard,1,hypot(x-x0,y-y0)/r)));if(v>0?q>out[k]:q<out[k])out[k]=q}) // oil if v is above 0, water below
 const joint=(s,c,i,j,[f,odd],d)=>{out[spot(s,c,i,j)]=round(128+(odd?-1:1)*min(1,f*d/(R/2))*127)},frac=t=>{const n=floor(t),f=t-n;return [min(f,1-f),n&1]}
 const bays=(s,o,deg,du,dv,poly)=>{const c=cos(deg/DEG),q=sin(deg/DEG);over(poly,.3,(i,j,x,y)=>{if(!inside(poly,x,y)&&edge(poly,x,y)>.36)return;const u=(x-o[0])*c+(y-o[1])*q,v=(y-o[1])*c-(x-o[0])*q;joint(s,4,i,j,frac(u/du),du);joint(s,7,i,j,frac(v/dv),dv)})}
 const run=(s,P,w,len)=>{const S=lengths(P);over(P,w+.3,(i,j,x,y)=>{const [e,t]=near(P,S,x,y);if(abs(e)>w+.3)return;joint(s,4,i,j,frac(t/len),len)})}
 // leaves under the crowns that stand in the time of each plan
 const CROWN={tree:3.5,banyan:5.2,acacia:3.8,flame:4.4,bauhinia:3,pine:2.4,sapling:1.6,palm:1.5,frangipani:1.7,norfolk:2,bamboo:2.6}
 for(const [kind,x,y,,o={}] of trees){const r=CROWN[kind];if(!r)continue;for(let s=0;s<5;s++){const [a,b]=WHEN5[s],t=min(b,o.to??9)-max(max(a,-.5),o.from??-9);if(t>.25*(min(b,8)-max(a,0)))dot(s,3,x+.3,y-.2,r*(o.s||1)*1.12,.9,.35)}}
 // oil where cars were left standing
 for(const [,x,y,,o={}] of cars)for(let s=0;s<5;s++){const [a,b]=WHEN5[s];if(min(b,o.to??9)-max(a,o.from??-9)<.05)continue;const f=(o.face||0)/DEG,v=s<3?.3:.75;spill(s,x+cos(f)*1.15,y+sin(f)*1.15,.45,v,.1);spill(s,x+cos(f)*.45+.1,y+sin(f)*.45,.32,v*.7,.1)}
 marks({stroke,dot,spill,bays,run})
 const t=new T.DataArrayTexture(out,W,H,10);Object.assign(t,{format:T.RGBAFormat,type:T.UnsignedByteType,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true,anisotropy:4,needsUpdate:true});return t
}
// Where people and wheels wear the ground, bays of cement, water. Plan by plan; places are read off the paths, seats and doors of each time.
const WORN=2
function marks({stroke,dot,spill,bays,run}){
 const L=(s,P,w,v)=>stroke(s,WORN,P,w,v)
 // 1922: across the corner of the lawn to the basin, along the path to the landing, before the seats
 L(0,G([[12.9,13],[14.6,14.6],[16.4,16.2]]),1,.78);L(0,G([[18.1,9.4],[17.3,12.2],[16,14.8],[14.2,15.4]]),.85,.66);L(0,G([[9.6,19.2],[10.6,21.6],[12.8,24.6],[17.4,25.8]]),.95,.66)
 // wet places: below the taps, beside the basins, where the falls lead to a gully
 for(const [s,x,y,r] of [[0,...garden(AXIS-3.3,16.4),.5],[1,...garden(4.9,28.9),.5],[1,...garden(15.3,25.3),.45],[2,...from(.65,5.3),.5],[3,30.4,-46.8,.7],[3,52.6,-47.1,.55],[3,-6.2,-27.4,.7],[4,-3.6,21.4,1.1],[4,3.9,15.3,.9],[4,-19.6,16.2,.8]])spill(s,x,y,r,-.8,.2)
 // 1932: wheels on the white drive and before the old house
 for(const e of [-.7,.7])L(2,off([...G([[-2.6,12.6],[1.5,12.4],[5.4,12.2]]),...LINE33.slice(0,-1).reverse()],e),.42,.8)
 // 1956: from the drive over the car park to the forecourt and along it
 const WAY=[[-23.9,-32.9],[-14,-31.2],[-6,-29.5],[1,-31],[6.5,-37],[12,-40.4],[24,-41.6],[44,-41.4],[58,-41.8],[74,-41.6]];for(const e of [-.75,.75])L(3,off(WAY,e),.42,.8)
 bays(3,[24.6,-36.4],-1,4.05,3.4,[[12,-47.4],[79,-48.4],[79,-30],[66.5,-30],[66.5,-36],[12,-36]]);bays(3,[-8.6,-24.4],-32,3.6,3.6,COURT60)
 bays(4,[-9.5,12],3.2,2.7,2.7,SLAB4);bays(4,[-25.4,8.5],-4,3.4,3.1,REAR4)
 // the pit of 1988-89: lorries come in over the ramp and turn on its floor, chains have gone up and down along the cut
 for(const e of [-1,1])for(const P of [[[-32.6,-30.6],[-27,-31.8],[-21,-30.6],[-15.4,-26.6],[-12,-20.4],[-10.6,-12],[-13.6,-3.6],[-21.6,-.4],[-30,1.6]],[[-15.4,-26.6],[-11.4,-29.6],[-9.4,-35.6]],[[-10.8,-14],[-6.8,-13.2],[.6,-12.8],[7,-9.6],[11.6,-1.6],[12.4,8]]])L(4,off(flow(P,6),e),.5,.95)
 for(const [P,e] of [[[[-34,-1],[-26.6,3.4],[-15.6,4.4]],1.2],[[[-9.6,1.6],[-4.6,-4.4],[-3.8,-11]],1.2],[[[-19.6,-27.2],[-23.4,-29.8]],1.15]])for(const s of [-e,e])L(4,off(flow(P,5),s),.55,.9)
 for(const [x,y,q] of [[-12.6,-24.4,1.5],[-8.6,-8.6,1.8],[-17.6,1.2,1.3],[-25,-31.6,1.1],[-9.8,-33,1],[8.8,-4.6,1.4],[-23.4,-13.6,1.9],[-28.6,-8,1.4],[4.2,-25,2.1],[-2.4,-21,1.3]])spill(4,x,y,q,-.95,.3)
 run(2,LINE32,1.1,1.55);run(2,[[13.2,-27],[18.2,-36.4]],1.3,1.6)
 // the working yard of 1932: bays of cement, the way of the handcart from its gate to the coal, water before the trough and at the end of the drain
 bays(2,[42.3,1.1],0,3.66,3.66,[[24.7,-35.6],[41.35,-35.6],[42.38,-20],[42.38,1.1],[17.3,1.1],[17.3,-8.8],[24.4,-14.9]]);for(const e of [-.42,.42])L(2,off(flow([[29.2,-36.2],[29,-31],[30,-20],[33.6,-9],[37.4,-3.4]],5),e),.3,.8);L(2,flow([[29.6,-30],[27,-20],[25.4,-9],[24.4,-2]],5),.9,.6)
 for(const [x,y,r,v] of [[23.6,-1.4,.9,-.75],[25.6,-1.9,.7,-.6],[40.9,-34.6,.8,-.7],[41.3,-9.5,.5,-.4],[38.6,-3.6,1.3,.45],[31.4,-.7,.6,.4]])spill(2,x,y,r,v,.15)
}

// ---------------------------------------------------------------- one skin of ground
// Every vertex carries its level, normal, colour and material in all five plans, so a yard is dug or filled as one
// closed surface: there is never a gap between two periods, and a change costs a single uniform.
// The fourth numbers of the normals say how far a place is trodden to earth while a block goes up, for the plans of 1932 and of the 1950s;
// on the upright faces they say how far a corner lies below the upper edge, as a share of sixteen metres.
const TWIN=`in vec4 aH,aOrd,aT1,aT2,aT3,aT4,aN1,aN2,aN3,aN4;uniform vec4 uGo,uRaw;flat out int vPlan,vOldM;out float vTop;out vec3 vOld;vec4 firstTint(){return aTint;}vec4 pickTint;
#define aTint pickTint
`
// Three times the lot was filled and levelled bit by bit, every place in its own time. The fourth time a bank travels across it (see DIG): below it the pit is as deep as
// it will be, above it nothing has been touched. While the front wall of 1956 is built the earth behind it stands open, with a broken edge and slumps at its foot. The earth
// ends 2.35 m behind the line of the wall along the trench of the outer stair (up to x 35.7) and .48 m behind it further right. What stands in the yard stands behind
// that edge (see CUT).
// CUT: the same edge for what hangs over it, place and height at x, d behind the edge.
const CUT=(x,d)=>[-47.2-.0195*x+(x<35.7?2.35:.48)+d,7.08-smooth(.8,0,d)*(.34+.24*sin(x*1.02+.7)+.17*sin(x*2.17+2)+.62*max(smooth(1.9,.2,abs(x-44.6)),smooth(2.6,.4,abs(x-57))))]
const MOVE=DIG+`float broken(vec3 p){float x=p.x,e=47.2+.0195*x-p.z,d=e-(x<35.7?2.35:.48);if(x<7.65)return 0.;
 float slump=max(smoothstep(1.9,.2,abs(x-44.6)),smoothstep(2.6,.4,abs(x-57.)));
 return p.y>6.2?-smoothstep(-.6,0.,d)*smoothstep(.8,0.,d)*(.34+.24*sin(x*1.02+.7)+.17*sin(x*2.17+2.)+.62*slump):p.y<5.6&&x>35.7?smoothstep(-1.5,-.1,e)*smoothstep(4.,2.4,e)*(.18+.16*sin(x*.83+3.)+1.25*slump):0.;}
float platform(vec2 w){vec2 q=vec2(w.x+25.98,14.1-w.y);q=vec2(.7547*q.x+.6561*q.y,.7547*q.y-.6561*q.x);
 return ${SHELF}-1.45*min(length(max(abs(q)-vec2(12.9,9.5),0.)),length(max(abs(q-vec2(9.7,-4.1))-vec2(10.8,8.1),0.)))-STEEP*max(0.,uRaw.w*28.-q.y-12.2-.7*sin(q.x*.62+1.)-.35*sin(q.x*1.7));}
void displace(inout vec3 p,inout vec3 n){
 vec4 t=clamp((uGo*1.3-aOrd)/.3,0.,1.);t=t*t*(3.-2.*t);float y0=p.y,D=aH.w+(aOrd.w*255.-128.)/64.*uRaw.z-aH.z,G=uGo.w>0.?uGo.w*WAY-digs(p.xz):-99.;t.w=clamp(G*STEEP/max(abs(D),.25),0.,1.);bool dug=G>-3.6;
 bool cut=abs(n.y)<.01;p.y=mix(mix(mix(p.y,aH.x,t.x),aH.y,t.y),aH.z,t.z);if(t.w>0.)p.y=aH.z+D*t.w;vTop=uGo.w>0.&&D<0.?aH.z-p.y:2.5;if(cut){vUv.y=p.y;vTop=16.*mix(mix(mix(mix(0.,aN1.w,t.x),aN2.w,t.y),aN3.w,t.z),aN4.w,t.w);} // earth faces: the texture stays upright while they grow
 n=normalize(mix(mix(mix(mix(n,aN1.xyz,t.x),aN2.xyz,t.y),aN3.xyz,t.z),aN4.xyz,t.w));
 if(!cut&&t.w>0.&&t.w<1.&&abs(D)>.3){vec3 c=cos(vec3(p.x*.19+1.3,p.x*.53-p.z*.17+.6,p.x*1.31+p.z*.9));float s=D<0.?-STEEP:STEEP;n=normalize(vec3(s*(.285*c.x+.424*c.y+.459*c.z),1.,s*(-1.-.136*c.y+.315*c.z)));} // the bank itself
 if(uGo.w>0.&&uRaw.w<1.){float L=platform(p.xz),M=min(L,aH.z),k=clamp((aH.z-p.y)*1.5,.01,1.1),h=clamp(.5+.5*(M-p.y)/k,0.,1.);p.y=mix(p.y,M,h)+k*h*(1.-h);if(L<=aH.z&&!cut)n=normalize(mix(n,normalize(vec3(L-platform(p.xz+vec2(.2,0.)),.2,L-platform(p.xz+vec2(0.,.2)))),h));} // its foot runs out softly
 int id=int(aT4.a*255.+.5);pickTint=dug?(uRaw.z>.2+.6*aOrd.x&&id==REAR?vec4(EARTH):aT4):t.z>.5?aT3:t.y>.5?aT2:t.x>.5?aT1:firstTint();vPlan=dug?4:t.z>.5?3:t.y>.5?2:t.x>.5?1:0;vOld=aT3.rgb;vOldM=int(aT3.a*255.+.5);
 vec4 d=abs(vec4(aH.x-y0,aH.y-aH.x,aH.z-aH.y,D)),m=step(vec4(.12),d)*step(vec4(.03),t)*step(t,vec4(.97));m.w=dug&&d.w>.12&&t.w<.97?1.:0.;
 if(uRaw.y>0.&&t.z>.5&&!dug)p.y+=broken(p)*uRaw.y*t.z;
 if(!cut&&t.y>.5&&!dug){bool late=t.z>.5;vec2 w=(late?vec2(aN3.w,aN4.w):vec2(aN1.w,aN2.w))-1.3*(1.-(late?uRaw.y:uRaw.x));pickTint.rgb=mix(pickTint.rgb,vec3(MUD)*(.86+.26*aOrd.x),smoothstep(.12,.7,w.x));if(w.y>.5)pickTint.a=float(SOIL);}
 if(m.x+m.y+m.z+m.w>0.)pickTint=vec4(EARTH);
}`
// How far, 0 to 1: a belt round the new block, the way for barrows, the yard for sand and stone, and all that is paved or turfed only at the end.
const LS33=lengths(LINE33),fresh=(plans,x,y)=>{const [a,b,c]=[plans[1][1],plans[2][1],plans[3][1]];return [b===S.pave||b===S.trod||b===S.white&&(a!==S.white||inside(DRIVE33,x,y)&&!inside(FRONT33,x,y))||b===S.lawn&&(a===S.white||a===S.path),c===S.concrete&&inside(DECK,x,y)]}
const wear=(s,m,x,y)=>{const n=(vn(x*.45+3,y*.45)-.5)*.7;if(s===2&&m===S.white)return sat(smooth(4.5,8,vOf(x,y))+n*.5);if(m[0]!=='turf')return 0;return s===2?sat(max(1-smooth(2.5,9.5,edge(MAIN,x,y)),1-smooth(1.8,5.5,abs(near(LINE33,LS33,x,y)[0])),.95-smooth(5,11,hypot(x-22,y+41)))+n):sat(1-smooth(2.5,10,edge(SOUTH56,x,y))+n)}
const MUDLINE=u=>6.35+.3*sin(u*.62+.4)+.09*sin(u*1.55+1.) // seen from low down a livelier line looks like the teeth of a saw
async function skin({engine,detail,trees,cars}){
 const xs=[],ys=[],fine=detail>.6;for(let x=-68;x<=80;x+=fine&&x>=-36&&x<36?1:2)xs.push(x);for(let y=-56;y<=46;y+=fine&&y>=-54&&y<0?1:2)ys.push(y)
 const nx=xs.length-1,ny=ys.length-1,rings=[OLDLOT,STRIP,REAR4,SLAB4,BANK4,FACE58,FOOT,WALLFOOT,...RAMPCUT,TRENCHLINE,G((L=>[...L,...L.slice().reverse()])(Array.from({length:37},(_,i)=>[-6+i*.5,MUDLINE(-6+i*.5)]))),...HOLLOW,...HALLOW,TERR22,TERR31,LOWER22,WALKBED,CUTTING,WELL,YARD,DECK,TRENCH,TOPRUN,MODERN,HOUSE,HOUSE2,BLOCK46,MAIN,SOUTH56,YARD22,TEA,PATHA,PATHB,PATHC,PROM,WEST22,DRIVE31,YARD31,WARDYARD,WALK31,HEAD31,PATHDOOR,DRIVE33,FRONT33,WALK32,STRIP32,COURT60,
  circle(22,-28,19,24),circle(...FOUNT,4.25,28),circle(...FOUNT,5.6,20),poolRing(3,7),[[14.4,-39.3],[14.4,-24],[14.41,-24]],[[14.4,-36.4],[5,-36.4],[5,-36.41]],[[14.4,-29],[5,-29],[5,-29.01]],[[14.4,-35.7],[42.4,-35.7],[42.4,-35.71]],[[24.6,-36.15],[14.4,-36.15],[24.6,-36.16]],[[24.6,-36.15],[24.6,1.2],[24.61,1.2]],G([[-8,3.4],[40,3.4],[40,3.41]]),G([[-6,7.4],[12,7.4],[12,7.41]]),G([[-2,0],[-2,40],[-1.99,40]]),G([[6,0],[6,40],[6.01,40]])]
 // Which ring edges cross which cell.
 const cell=new Map(),low=(a,v)=>{let i=0,j=a.length-2;while(i<j){const m=i+j+1>>1;a[m]<=v?i=m:j=m-1}return i}
 for(const R of rings)for(let i=0;i<R.length;i++){await breathe();const a=R[i],b=R[(i+1)%R.length];if(hypot(a[0]-b[0],a[1]-b[1])<1e-6)continue
  const e=1e-4,i0=low(xs,min(a[0],b[0])-e),i1=low(xs,max(a[0],b[0])+e),j0=low(ys,min(a[1],b[1])-e),j1=low(ys,max(a[1],b[1])+e)
  for(let q=j0;q<=j1;q++)for(let p=i0;p<=i1;p++){let t0=0,t1=1;const d=[b[0]-a[0],b[1]-a[1]],B=[[xs[p]-e,xs[p+1]+e],[ys[q]-e,ys[q+1]+e]]
   for(let k=0;k<2;k++){if(abs(d[k])<1e-9){if(a[k]<B[k][0]||a[k]>B[k][1])t1=-1}else{const u=(B[k][0]-a[k])/d[k],v=(B[k][1]-a[k])/d[k];t0=max(t0,min(u,v));t1=min(t1,max(u,v))}}
   if(t0<=t1){const c=q*nx+p;cell.has(c)?cell.get(c).push([a,b]):cell.set(c,[[a,b]])}}}
 const area=P=>{let s=0;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];s+=a[0]*b[1]-a[1]*b[0]}return s/2},snap=v=>round(v*1e4)/1e4
 const split=(P,a,b)=>{const nx=b[1]-a[1],ny=a[0]-b[0],l=hypot(nx,ny),d=P.map(p=>((p[0]-a[0])*nx+(p[1]-a[1])*ny)/l),e=2e-4;if(d.every(v=>v>-e)||d.every(v=>v<e))return [P]
  const A=[],B=[];P.forEach((p,i)=>{const j=(i+1)%P.length,q=P[j],u=d[i],v=d[j];if(u>=-e)A.push(p);if(u<=e)B.push(p);if(u>e&&v<-e||u<-e&&v>e){const t=u/(u-v),m=[snap(p[0]+(q[0]-p[0])*t),snap(p[1]+(q[1]-p[1])*t)];A.push(m);B.push(m)}});return [A,B].filter(Q=>Q.length>2&&area(Q)>2e-4)}
 const polys=new Map()
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){if(!i)await breathe();const c=j*nx+i,cut=cell.get(c),x0=xs[i],x1=xs[i+1],y0=ys[j],y1=ys[j+1];if(!cut&&!inside(OLDLOT,(x0+x1)/2,(y0+y1)/2))continue
  let P=[[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]];if(cut){for(const [a,b] of cut)P=P.flatMap(p=>split(p,a,b));P=P.filter(p=>{const m=mid(p);return inside(OLDLOT,...m)})}if(P.length)polys.set(c,P)}
 // Points a hair apart become one, then vertices that lie on a neighbour's edge are added there too: the surface stays watertight.
 const grid=new Map(),weld=v=>{const i=round(v[0]*125),j=round(v[1]*125);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const q=grid.get((i+a)*1e5+j+b);if(q&&hypot(q[0]-v[0],q[1]-v[1])<.007)return q}grid.set(i*1e5+j,v);return v}
 for(const c of cell.keys())for(const [i,j] of [[0,0],[1,0],[1,1],[0,1]])weld([xs[c%nx+i],ys[floor(c/nx)+j]]) // corners of the net come first: the uncut squares beside hold on to them
 for(const c of cell.keys()){await breathe();const P=polys.get(c);if(P)polys.set(c,P.map(p=>p.map(weld).filter((v,i,a)=>v!==a[(i+1)%a.length])).filter(p=>p.length>2))}
 const loose=new Map();for(const c of cell.keys()){const P=polys.get(c);if(P){const m=new Map();for(const p of P)for(const v of p)m.set(v[0]+','+v[1],v);loose.set(c,[...m.values()])}}
 const put={pos:[],uv:[],n:[[],[],[],[],[]],t:[[],[],[],[],[]],h:[],o:[],idx:[]},edges=new Map()
 const tn=(m,f)=>{const t=tone(m[1]),q=Math.sqrt(f);return [min(255,t[0]*q),min(255,t[1]*q),min(255,t[2]*q),MAT[m[0]]|(KIND.get(m)||0)<<6]}
 const orders=(x,y)=>[vn(x*.09,y*.09)*.95,sat((y+47)/68)*.75+vn(x*.3,y*.3)*.24,sat((80-x)/72)*.7+vn(x*.3,y*.3)*.28,128/255]
 // Uncut squares only need their edges where the next square belongs to another place in some period.
 const known=new Map(),planOf=c=>{let q=known.get(c);if(!q){const i=c%nx,j=floor(c/nx);known.set(c,q=PLAN.map(f=>f((xs[i]+xs[i+1])/2,(ys[j]+ys[j+1])/2)))}return q},turns=(c,plans)=>[c-1,c+1,c-nx,c+nx].some(n=>polys.has(n)&&planOf(n).some((q,i)=>q[0]!==plans[i][0]||q[1]!==plans[i][1]))
 let count=0
 const add=(x,y,H,N,C,uv,W)=>{put.pos.push(x,H[0],-y);put.uv.push(...(uv||[x,y]));put.h.push(H[1],H[2],H[3],H[4]);put.o.push(...orders(x,y));for(let s=0;s<5;s++){put.n[s].push(N[s][0]*127,N[s][2]*127,-N[s][1]*127,W&&s?W[s-1]*127:0);put.t[s].push(...C[s])}return count++}
 const e=.35,slope=(z,x,y)=>{const a=(z(x-e,y)-z(x+e,y))/(2*e),b=(z(x,y-e)-z(x,y+e))/(2*e),l=hypot(a,b,1);return [a/l,b/l,1/l]}
 for(const [c,P] of polys){await breathe();
  const near=[c,c-1,c+1,c-nx,c+nx].filter(q=>loose.has(q)),busy=near.length>0,pts=near.flatMap(q=>loose.get(q))
  for(let p of P){
   const [cx,cy]=mid(p),plans=PLAN.map(f=>f(cx,cy)),laid=fresh(plans,cx,cy),bare=(i,x,y)=>laid[i]?1:wear(i+2,plans[i+2][1],x,y),bareMid=[!laid[0]&&plans[2][1]===S.white?+(vOf(cx,cy)>MUDLINE(uOf(cx,cy))):bare(0,cx,cy),bare(1,cx,cy)]
   if(busy){const q=[];p.forEach((a,i)=>{const b=p[(i+1)%p.length],dx=b[0]-a[0],dy=b[1]-a[1],l=hypot(dx,dy);q.push(a);const on=[];for(const v of pts){const t=((v[0]-a[0])*dx+(v[1]-a[1])*dy)/(l*l);if(t>1e-3&&t<1-1e-3&&abs((v[0]-a[0])*dy-(v[1]-a[1])*dx)/l<.0045)on.push([t,v])}on.sort((m,n)=>m[0]-n[0]);let last=-1;for(const [t,v] of on)if(t-last>1e-3){q.push(v);last=t}});p=q;if(area(p)<5e-4*max(...p.map((a,i)=>hypot(a[0]-p[(i+1)%p.length][0],a[1]-p[(i+1)%p.length][1]))))continue} // folded flat by the welding
   const at=(x,y)=>{const H=[],N=[],C=[];for(let s=0;s<5;s++){const [z,m]=plans[s];if(s&&z===plans[s-1][0]){H.push(H[s-1]);N.push(N[s-1])}else{H.push(z(x,y));N.push(z===zFloor||z===zPit||z===zHouse?[0,0,1]:slope(z,x,y))}
     C.push(m===S.rock?rockTone(x,y,s):WILD().includes(m)?wildTone(x,y,s):m===S.plaster?tn(m,.8+.3*vn(x*.8+3,y*.14)):tn(m,m[0]==='turf'?.8+.42*vn(x*.42,y*.42):m[0]==='ground'?.74+.5*vn(x*.27+9,y*.27):.93+.14*vn(x*.2,y*.2+4)))}return [x,y,H,N,C,undefined,[bare(0,x,y),bareMid[0],bare(1,x,y),bareMid[1]]]}
   const ids=p.map(([x,y])=>add(...at(x,y))),n=ids.length
   if(n<=4&&!busy)for(let i=1;i<n-1;i++)put.idx.push(ids[0],ids[i],ids[i+1]);else{const m=add(...at(cx,cy));for(let i=0;i<n;i++)put.idx.push(m,ids[i],ids[(i+1)%n])}
   if(!busy&&!turns(c,plans))continue
   for(let i=0;i<n;i++){const a=p[i],b=p[(i+1)%n],ka=a[0]+','+a[1],kb=b[0]+','+b[1],key=ka<kb?ka+'|'+kb:kb+'|'+ka,o=edges.get(key);o?o.push([a,b,plans]):edges.set(key,[[a,b,plans]])}
  }}
 // Where the pit of today's plan has a step, its upper edge has crumbled and lies in a heap at the foot: the same for the skin and for the faces between.
 await breathe();const crumb=(i,d)=>put.o[i*4+3]=(128+64*max(-1.9,min(1.9,d)))/255,stood=new Map(),post=(x,y)=>round(x*200)+','+round(y*200);for(let i=0;i<count;i++){const x=put.pos[i*3],y=-put.pos[i*3+2],q=post(x,y),z=put.h[i*4+3],soil=(put.t[4][i*4+3]&63)===MAT.ground;let e=stood.get(q);if(!e)stood.set(q,e=[z,z,soil,soil]);if(z<e[0]){e[0]=z;e[2]=soil}if(z>e[1]){e[1]=z;e[3]=soil}}
 const worn4=(x,y,z)=>{const e=stood.get(post(x,y));if(!e)return 0;const h=e[1]-e[0],k=smooth(.5,1.7,h);return k<=0?0:z>e[1]-.2?(e[3]?-k*(.04+.62*vn(x*.46,y*.46)+.2*vn(x*1.7,y*1.7)):0):z<e[0]+.2&&e[2]?k*min(.36*h,.10+1.15*vn(x*.31+5,y*.31)**1.5+.12*vn(x*1.9,y*1.9)):0}
 for(let i=0;i<count;i++){if(!(i&255))await breathe();crumb(i,worn4(put.pos[i*3],-put.pos[i*3+2],put.h[i*4+3]))}
 // Earth faces wherever two neighbours differ in level in any period, and a skirt under the lot line; a low step keeps the colour
 // of the surface that ends there.
 const brown=S.earth,close=(a,b)=>hypot(a[0]-b[0],a[1]-b[1])<.02,open=[...edges.values()].filter(([e,f])=>!f&&edge(OLDLOT,(e[0][0]+e[1][0])/2,(e[0][1]+e[1][1])/2)>=.004)
 // Edges left alone by a sliver that was dropped find their partner here.
 for(let i=0;i<open.length;i++)if(open[i].length===1)for(let j=i+1;j<open.length;j++){const [a,b]=open[i][0],[c,d]=open[j][0];if(open[j].length===1&&close(a,d)&&close(b,c)){open[i].push([d,c,open[j][0][2]]);open[j].push(null);break}}
 for(const [,E] of edges){await breathe();if(E[1]===null)continue
  if(E.length>2){let far=-1,two;E.forEach((e,i)=>E.slice(0,i).forEach(f=>{const g=max(...PLAN.map((_,s)=>abs(e[2][s][0](...e[0])-f[2][s][0](...f[0]))));if(g>far){far=g;two=[f,e]}}));E.splice(0,2,...two)} // slivers folded onto an edge: the step lies between the two that differ most
  const [a,b,P]=E[0],Q=E[1]?.[2],[a2,b2]=E[1]?.[0]===b||!E[1]?[a,b]:close(E[1][0],a)?E[1]:[a,b];let k=0,own=0,za,zb,ya,yb
  if(Q){za=P.map(q=>q[0](...a));zb=P.map(q=>q[0](...b));ya=Q.map(q=>q[0](...a2));yb=Q.map(q=>q[0](...b2));k=max(...za.map((v,i)=>max(abs(v-ya[i]),abs(zb[i]-yb[i]))),a2===a?0:1)}
  else if(edge(OLDLOT,(a[0]+b[0])/2,(a[1]+b[1])/2)<.004){za=P.map(q=>q[0](...a));zb=P.map(q=>q[0](...b));const out=p=>hillside(p[0],p[1]),up=za.map((v,i)=>out(a)+out(b)>v+zb[i]+.3);ya=za.map((v,i)=>up[i]?max(v,out(a)):v-1.2);yb=zb.map((v,i)=>up[i]?max(v,out(b)):v-1.2);k=1} // dug deeper than the hill beyond the line: the cut rises to it
  else{za=P.map(q=>q[0](...a));zb=P.map(q=>q[0](...b));ya=za.map(v=>v-.3);yb=zb.map(v=>v-.3);k=own=1} // no neighbour was found: a short skirt, or the sky would shine through the hole
  if(k<.0008)continue;const d=unit(a,b),l=hypot(b[0]-a[0],b[1]-a[1]),N=za.map((v,i)=>v+zb[i]>=ya[i]+yb[i]?[d[1],-d[0],0]:[-d[1],d[0],0]),C=(x,y)=>za.map((v,i)=>{const h=(v+zb[i]-ya[i]-yb[i])/2,m=Q&&abs(h)<.16?(h>0?P:Q)[i][1]:own?P[i][1]:!Q&&i===4&&h<0&&h>-3?S.concrete:brown,c=tn(m,m===brown?.85+.2*vn(x,y):.85);c[3]&=63;return c}),u=a[0]*d[0]+a[1]*d[1]
  const Ca=C(...a),Cb=C(...b),o=k>.5?.013:.004,lap=(p,w)=>[p[0]+d[0]*w,p[1]+d[1]*w],under=(p,q)=>[1,2,3,4].map(s=>min(1,max(0,q[s]-p[s])/16)),q=[add(...lap(a2,-o),ya,N,Ca,[u,ya[0]],under(ya,za)),add(...lap(b2,o),yb,N,Cb,[u+l,yb[0]],under(yb,zb)),add(...lap(b,o),zb,N,Cb,[u+l,zb[0]],under(zb,yb)),add(...lap(a,-o),za,N,Ca,[u,za[0]],under(za,ya))]; // neighbours overlap a little, so no light comes through their joints
  [[a2,ya],[b2,yb],[b,zb],[a,za]].forEach(([p,v],i)=>crumb(q[i],worn4(...p,v[4])))
  put.idx.push(q[0],q[1],q[2],q[0],q[2],q[3])}
 await breathe();const g=new T.BufferGeometry(),set=(k,A,n,norm)=>g.setAttribute(k,new T.BufferAttribute(A,n,norm)),bytes=(K,a)=>{const b=new K(a.length);for(let i=0;i<b.length;i++)b[i]=round(a[i]);return b},i8=a=>bytes(Int8Array,a),u8=a=>bytes(Uint8Array,a)
 set('position',new Float32Array(put.pos),3);set('uv',new Float32Array(put.uv),2);set('aH',new Float32Array(put.h),4);set('aOrd',u8(put.o.map(v=>sat(v)*255)),4,true)
 ;['normal','aN1','aN2','aN3','aN4'].forEach((k,s)=>set(k,i8(put.n[s]),4,true));['aTint','aT1','aT2','aT3','aT4'].forEach((k,s)=>set(k,u8(put.t[s]),4,true))
 g.setIndex(new T.BufferAttribute(new Uint32Array(put.idx),1));g.boundingSphere=new T.Sphere(new T.Vector3(5,9,2),96);g.boundingBox=new T.Box3(new T.Vector3(-70,-2,-48),new T.Vector3(82,28,56))
 const go=new T.Vector4(),raw=new T.Vector4(1,1,1,0),black=U(56),glsl=m=>tn(m,1).map(v=>(v/255).toFixed(4)),mud=glsl(S.trod),m=engine.material({name:'lot ground',attributes:TWIN,vertex:MOVE.replace(/EARTH/g,glsl(S.earth).join(',')).replace('MUD',mud.slice(0,3).join(',')).replace('SOIL',mud[3]).replace('REAR',tn(S.rear,1)[3]),uniforms:{uGo:U(go),uRaw:U(raw),uBlack:black,tPlan:U(chart(edges,{trees,cars,detail})),uPlanA:U(new T.Vector4(CHART.x,CHART.z,1/(CHART.w*CHART.d),1/(CHART.h*CHART.d)))},surface:GROUND})
 const mesh=new T.Mesh(g,m.main);mesh.name='estate ground';mesh.userData.moves=true;engine.add(mesh,m,{cast:true,probe:true})
 const f=(p,i)=>sat((p-TURN[i][0])/(TURN[i][1]-TURN[i][0]))
 return {tris:put.idx.length/3,set(p){go.set(f(p,0),f(p,1),f(p,2),f(p,3));raw.set(1-sat((p-1.88)/.095),1-sat((p-2.87)/.09),1-sat((p-3.8)/.07),sat((p-BORED[0])/(BORED[1]-BORED[0])));black.value=steps(BLACK,p)}}
}
const mid=P=>{let x=0,y=0;for(const p of P){x+=p[0];y+=p[1]}return [x/P.length,y/P.length]}

// ---------------------------------------------------------------- masonry
export const GRAN=['#8d867a','#7f786d','#958d80','#857d70','#9a9282','#777166','#8a8376'],CEMENT='#c4bcaa',PALE='#d6d0c1',IRON='#2f3533'
// Parts of the granite texture that lie clear of its joints: u from-to and row, in units of its courses.
const CHIP=[[1.4,2.9,0],[3.05,4.75,0],[4.98,7.15,0],[.55,2.45,1],[2.7,4.03,1],[4.25,6.2,1],[6.4,7.9,1],[1,3.05,2],[3.3,5.05,2],[5.3,7,2],[.22,1.7,3],[1.9,3.55,3],[3.8,5.78,3],[6,8.05,3],[1.5,3.15,4],[5.1,7.42,4],[.25,2.55,5],[2.8,4.13,5],[4.35,6.18,5],[6.43,8.05,5],[1.32,3.07,6],[5.4,7.15,6],[.48,2.37,7],[2.6,4.32,7],[6.47,8.25,7]].map(([a,b,r])=>[a*.3,b*.3,(r+.08)*.3,(r+.9)*.3])
export const shade=(c,f)=>{const t=tone(c),q=Math.sqrt(f);return [min(255,t[0]*q),min(255,t[1]*q),min(255,t[2]*q)]}
// Texture coordinates inside one stone of the granite picture for a face w by h metres.
export const chip=(r,w,h)=>{const c=CHIP[floor(r()*CHIP.length)],W=c[1]-c[0],H=c[3]-c[2],k=min(1,W/w,H/h),kw=max(k,min(1,W/w)*.55),u=c[0]+(W-w*kw)*r(),v=c[2]+max(0,H-h*k)*r();return (x,z)=>[u+x*kw,v+min(H,z*k)]}
// One stone of a wall in the wall's own frame: q holds its corners [x,z] from the lower left round; worn edges, slightly out of true.
function stone(k,q,r,{rough=.03,tones=GRAN,y=0,gap=.01,vary=.26,worn=.74,soil}={}){
 const b=.02+r()*.014,d=.012+r()*rough,j=e=>(r()-.5)*e,x0=q[0][0],z0=q[0][1],f=chip(r,max(q[1][0],q[2][0])-x0,max(q[2][1],q[3][1])-z0),tint=shade(tones[floor(r()*tones.length)],.99+(r()-.5)*vary),uv=p=>f(max(0,p[0]-x0),max(0,p[2]-z0)),S=[[1,1],[-1,1],[-1,-1],[1,-1]]
 const o=q.map(([x,z],i)=>[x+S[i][0]*gap,y,z+S[i][1]*gap]),n=o.map(([x,,z],i)=>[x+S[i][0]*b+j(.016),y-d+j(.012),z+S[i][1]*b+j(.014)])
 const wet=soil?.(q,r);k.face(n,{uv:n.map(uv),tint,...(wet&&{soil:wet})});const edge=shade(tint,worn);for(let i=0;i<4;i++){const e=(i+1)%4,P=[o[i],o[e],n[e],n[i]];k.face(P,{uv:P.map(uv),tint:edge})} // worn edges hold the dirt
}
// Squared rubble in courses between two lines, foot(x) to top(x), over a cement backing; wild makes the joints wander.
// born(x,z) gives each stone its turn (z is the stone's foot); cut(x) divides the backing where a later wall takes the upper part away.
export function masonry(k,L,foot,top,{h=[.36,.5],w=[.5,1.15],seed=1,rough=.03,wild=.3,joint='#5f5849',tones=GRAN,born=()=>undefined,cut,back=.03,y=0,vary,worn,soil}={}){
 const r=rng(seed);let lo=1e9,hi=-1e9;for(let i=0;i<=12;i++){lo=min(lo,foot(L*i/12));hi=max(hi,top(L*i/12))}lo-=.45
 if(k.detail<.6){h=h.map(v=>v*1.5);w=w.map(v=>v*1.6)}
 backing(k,L,foot,top,lo,{joint,born,cut,back,y})
 k.use('granite',GRAN[0],()=>{let c=0;const bed=(z,n)=>x=>z+(vn(x*.9+seed*3.1,n*5.3)-.5)*wild*h[0]*(n?1.5:0);for(let z=lo;z<hi-.05;c++){const H=r.range(...h),J=bed(z,c),K=bed(z+H,c+1);let x=-r()*w[1],lean=0;while(x<L){const l=r.range(...w),a=max(0,x),e=L-(x+l)<w[0]*.4?L:min(L,x+l),s0=x<=0?0:lean,s1=e>=L?0:(r()-.5)*wild*.42;lean=s1;x=e>=L?L:x+l;if(e-a<.09)continue
  const a1=a+s0,b1=e+s1,za=J(a),zb=J(e),ta=min(K(a1),top(a1)),tb=min(K(b1),top(b1));if(min(ta-za,tb-zb)<.06||z+H<min(foot(a),foot(e))-.4)continue
  k.piece({birth:born((a+e)/2,z),style:'grow'},()=>stone(k,[[a,za],[e,zb],[b1,tb],[a1,ta]],r,{rough,tones,y,vary,worn,soil}))}z+=H}})
}
// Cement behind the stones; cut(x) divides it where a later wall takes the upper part away.
export function backing(k,L,foot,top,lo,{joint,born,cut,back,y=0}){
 k.use('stucco',joint,()=>{const n=max(1,ceil(L/1.3)),low=x=>max(lo,foot(x)-.45),parts=cut?[[low,x=>min(top(x),max(low(x),cut(x)))],[x=>min(top(x),max(low(x),cut(x))),top]]:[[low,top]]
  for(let i=0;i<n;i++){const a=L*i/n,b=L*(i+1)/n;for(const [A,B] of parts){const H=max(B(a)-A(a),B(b)-A(b)),m=max(1,ceil(H/1.4));if(H<.02)continue;for(let q=0;q<m;q++){const p=x=>mix(A(x),B(x),q/m),s=x=>mix(A(x),B(x),(q+1)/m)
   k.piece({birth:born((a+b)/2,(p(a)+p(b))/2),style:'grow'},()=>k.face([[a,y+back,p(a)],[b,y+back,p(b)],[b,y+back,s(b)],[a,y+back,s(a)]]))}}}})
}
// Rough rubble of the old street wall below the garden, after the photograph of 1957: small, roughly squared stones with
// flat faces in wandering courses, fitted closely, so that the joints are thin dark lines. tone(x,z) darkens or bleaches a stone.
const RUBBLE=['#98938a','#8f8a80','#9d978b','#88837a','#a29c90','#938d82','#857f76']
export function rubble(k,L,foot,top,{seed=1,born=()=>undefined,cut,tone=()=>1}={}){
 const r=rng(seed),big=k.detail<.6?1.5:1;let lo=1e9,hi=-1e9;for(let i=0;i<=12;i++){lo=min(lo,foot(L*i/12));hi=max(hi,top(L*i/12))}lo-=.3
 backing(k,L,foot,top,lo,{joint:'#4d483f',born,cut,back:.022})
 k.use('granite',RUBBLE[0],()=>{let c=0;const bed=(z,n)=>x=>z+(vn(x*1.7+seed*3.1,n*5.3)-.5)*.17,j=q=>(r()-.5)*q
  for(let z=lo;z<hi-.04;c++){const H=r.range(.28,.42)*big,J=bed(z,c),K=bed(z+H,c+1);let x=-r()*.5
   while(x<L){const l=r.range(.3,.7)*big,a=max(0,x),e=L-(x+l)<.17?L:min(L,x+l);x=e>=L?L:x+l;if(e-a<.08||z+H<min(foot(a),foot(e))-.35)continue
    const g=.004,q=[[a+(a>0?g+r()*.009:0),J(a)+g+j(.018)],[e-(e<L?g+r()*.009:0),J(e)+g+j(.018)],[e-(e<L?g+r()*.009:0)+(e<L?j(.12):0),min(K(e)-g+j(.018),top(e))],[a+(a>0?g+r()*.009:0)+(a>0?j(.12):0),min(K(a)-g+j(.018),top(a))]]
    if(min(q[3][1]-q[0][1],q[2][1]-q[1][1])<.07)continue
    // blunt corners
    const P=[];q.forEach((p,i)=>{const u=q[(i+3)%4],v=q[(i+1)%4];if(r()<.3){P.push(p);return}const f=(w,m)=>{const d=hypot(w[0]-p[0],w[1]-p[1])||1,t=min(.3,m/d);return [mix(p[0],w[0],t),mix(p[1],w[1],t)]};P.push(f(u,r.range(.015,.06)),f(v,r.range(.015,.07)))})
    const cx=(a+e)/2,cz=(q[0][1]+q[2][1])/2,tint=shade(RUBBLE[floor(r()*RUBBLE.length)],(.9+r()*.2)*tone(cx,cz)),edge=shade(tint,.7),d=.008+r()*.016,b=.012+r()*.01,f=chip(r,e-a,H),uv=p=>f(max(0,p[0]-a),max(0,p[2]-J(a)))
    const o=P.map(([u,v])=>[u,0,v]),n=P.map(([u,v])=>{const h=hypot(cx-u,cz-v)||1,m=min(.4,b*1.5/h);return [mix(u,cx,m)+j(.01),-d+j(.008),mix(v,cz,m)+j(.01)]})
    k.piece({birth:born(cx,q[0][1]),style:'grow'},()=>{k.face(n,{uv:n.map(uv),tint});for(let i=0;i<n.length;i++){const t=(i+1)%n.length,Q=[o[i],o[t],n[t],n[i]];k.face(Q,{uv:Q.map(uv),tint:edge})}})}
   z+=H}})
}
// The same wall along a plan path, seen from its right-hand side; foot, top, born and cut are given places on the site.
export function wallAlong(k,P,foot,top,o={}){
 for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],L=hypot(b[0]-a[0],b[1]-a[1]);if(L<.05)continue;const at=f=>f&&((x,...q)=>f(mix(a[0],b[0],x/L),mix(a[1],b[1],x/L),...q))
  k.side(...a,...b,0,()=>masonry(k,L,at(foot),at(top),{...o,born:at(o.born),cut:at(o.cut),seed:(o.seed||1)*31+i}))}
}
// Clay weep pipe with a stain-dark mouth.
export const weep=(k,x,z,y=0)=>k.use('rooftile','#7d5844',()=>{k.tube([[x,y+.02,z],[x,y-.075,z]],.05,8);k.use('flat','#15130f',()=>k.face(Array.from({length:8},(_,i)=>{const a=i/8*2*PI;return [x+cos(a)*.05,y-.074,z+sin(a)*.05]})))})
// Moulding [out,up] that follows a climbing line of [x,y,z]; out is to the right of the line.
export function ribbon(k,P,prof,{ends=true,uz=0}={}){
 const n=P.length,o=P.map((p,i)=>{const a=unit(P[max(0,i-1)],P[max(1,i)]),b=unit(P[min(n-2,i)],P[min(n-1,i+1)]),q=1/max(.3,1+a[0]*b[0]+a[1]*b[1]);return [(a[1]+b[1])*q,-(a[0]+b[0])*q]}),at=(i,[r,h])=>[P[i][0]+o[i][0]*r,P[i][1]+o[i][1]*r,P[i][2]+h]
 k.one(()=>{let u=0;for(let i=0;i<n-1;i++){const L=hypot(P[i+1][0]-P[i][0],P[i+1][1]-P[i][1],P[i+1][2]-P[i][2]);let v=uz;for(let j=0;j<prof.length-1;j++){const a=prof[j],b=prof[j+1],H=hypot(b[0]-a[0],b[1]-a[1]);if(H<1e-5)continue;k.face([at(i,a),at(i+1,a),at(i+1,b),at(i,b)],{uv:[[u,v],[u+L,v],[u+L,v+H],[u,v+H]]});v+=H}u+=L}
  if(ends){k.face(prof.map(p=>at(0,p)));k.face(prof.map(p=>at(n-1,p)).reverse())}})
}
// Cement coping over a wall t thick whose outer face is the line itself.
export const COPE=t=>[[-t-.05,-.0],[.05,0],[.065,.05],[.05,.1],[.0,.125],[-t,.125],[-t-.05,.1],[-t-.065,.05],[-t-.05,0]]
export const LEDGE=t=>[[.03,-.1],[.07,-.05],[.08,.04],[.06,.07],[-t-.03,.07],[-t-.05,.04],[-t-.05,-.3]]
// Turned copy of a stone box: dressed granite for steps, kerbs and landings.
export function dressed(k,x0,y0,z0,x1,y1,z1,r,{skip='b',tones=GRAN}={}){
 const t=shade(tones[floor(r()*tones.length)],.95+r()*.2),h=c=>!skip.includes(c);k.one(()=>k.use('granite',GRAN[0],()=>{
  const q=(P,u,v)=>{const f=chip(r,u,v);k.face(P,{uv:[f(0,0),f(u,0),f(u,v),f(0,v)],tint:t})},X=x1-x0,Y=y1-y0,Z=z1-z0
  if(h('t'))q([[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],X,Y);if(h('f'))q([[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]],X,Z);if(h('k'))q([[x1,y1,z0],[x0,y1,z0],[x0,y1,z1],[x1,y1,z1]],X,Z)
  if(h('l'))q([[x0,y1,z0],[x0,y0,z0],[x0,y0,z1],[x0,y1,z1]],Y,Z);if(h('r'))q([[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[x1,y0,z1]],Y,Z);if(h('b'))q([[x0,y1,z0],[x1,y1,z0],[x1,y0,z0],[x0,y0,z0]],X,Y)}))
}
// Tread of a cement step from its front edge y0 to y1, t thick: many feet have rounded the edge and hollowed the middle.
const tread=(k,x0,x1,y0,y1,z,t,w=.012)=>k.one(()=>{const n=k.detail<.6?2:7,c=(x0+x1)/2,q=(x1-x0)*.27,W=x=>w*Math.exp(-(((x-c)/q)**2)),X=i=>mix(x0,x1,i/n),e=.018;for(let i=0;i<n;i++){const a=X(i),b=X(i+1),p=z-W(a),r=z-W(b);k.face([[a,y0+e,p],[b,y0+e,r],[b,y1,z],[a,y1,z]]);k.face([[a,y0,p-e],[b,y0,r-e],[b,y0+e,r],[a,y0+e,p]]);k.face([[a,y0,z-t],[b,y0,z-t],[b,y0,r-e],[a,y0,p-e]])}})
// ---------------------------------------------------------------- garden cement work
// Square pier with plinth, sunk panel and moulded cap.
export function pier(k,x,y,z,h,w=.36,{cap=.05,base=.14}={}){
 const a=w/2;k.one(()=>{k.box(x-a-.035,y-a-.035,z-.25,x+a+.035,y+a+.035,z+base);k.box(x-a,y-a,z+base,x+a,y+a,z+h-.13,'bt')
  for(const [e,t] of [[.02,0],[cap+.02,.045],[cap,.1]])k.box(x-a-e,y-a-e,z+h-.13+t,x+a+e,y+a+e,z+h-.13+t+(t?.055:.045),'')})
}
// Parapet with a row of small arched openings, as round the garden terraces; outer face at y 0, t thick.
export function pierced(k,x0,x1,z,{h=.62,t=.15,w=.16,pitch=.27,foot=.1,top=.12}={}){
 const n=max(1,round((x1-x0)/(k.detail<.6?pitch*1.8:pitch))),q=(x1-x0)/n;if(k.detail<.6)w*=1.6;const r=w/2,a=z+foot,H=z+h,sp=H-top-r,m=k.detail<.6?3:4
 k.one(()=>{for(const [y,s] of [[0,1],[t,-1]]){const F=p=>{const v=p.map(([x,z])=>[x,y,z]);k.face(s>0?v:v.reverse())};F([[x0,z],[x1,z],[x1,a],[x0,a]])
   for(let i=0;i<=n;i++){const L=i?x0+q*(i-.5)+r:x0,R=i<n?x0+q*(i+.5)-r:x1;F([[L,a],[R,a],[R,H],[L,H]])} // webs between the openings
   for(let i=0;i<n;i++){const c=x0+q*(i+.5);for(let j=0;j<m;j++){const p=PI-PI*j/m,g=PI-PI*(j+1)/m;F([[c+r*cos(p),sp+r*sin(p)],[c+r*cos(g),sp+r*sin(g)],[c+r*cos(g),H],[c+r*cos(p),H]])}}}
  for(let i=0;i<n;i++){const c=x0+q*(i+.5);k.face([[c-r,t,a],[c-r,0,a],[c+r,0,a],[c+r,t,a]]);k.face([[c-r,0,a],[c-r,t,a],[c-r,t,sp],[c-r,0,sp]]);k.face([[c+r,t,a],[c+r,0,a],[c+r,0,sp],[c+r,t,sp]])
   for(let j=0;j<m;j++){const p=PI-PI*j/m,g=PI-PI*(j+1)/m,P=[cos(p),sin(p)],Q=[cos(g),sin(g)],o=([a,b])=>[-a,0,-b];k.face([[c+r*P[0],0,sp+r*P[1]],[c+r*P[0],t,sp+r*P[1]],[c+r*Q[0],t,sp+r*Q[1]],[c+r*Q[0],0,sp+r*Q[1]]],{normals:[o(P),o(P),o(Q),o(Q)]})}}})
 k.box(x0,-.05,H,x1,t+.05,H+.045,'');k.box(x0,-.03,H+.045,x1,t+.03,H+.085,'b')
}
export const URN=[[.17,0],[.17,.05],[.075,.1],[.055,.17],[.1,.21],[.215,.3],[.27,.41],[.262,.49],[.305,.54],[.305,.58],[.255,.58],[.235,.52],[0,.5]]
export const urn=(k,x,y,z,s=1,n=14)=>k.lathe(URN.map(([r,h])=>[r*s,h*s]),x,y,z,k.detail<.6?9:n)
const POT=[[.105,0],[.15,.2],[.155,.21],[.172,.21],[.172,.265],[.15,.265],[.145,.235],[0,.23]]
// Flower pots: plain red clay, glazed green and glazed brown, as the garden photographs show in every row.
const CLAY=['#7f5d4c','#705246','#88674f','#4f6052','#5b483d']
export function pot(k,x,y,z,s=1,c=0){k.one(()=>k.use('rooftile',CLAY[c%5],()=>{const n=k.detail<.6?7:11,q=POT.slice(0,-1).map(([r,h])=>[r*s*1.1,h*s*1.15]);k.lathe(q,x,y,z,n);k.use('ground','#46372a',()=>k.lathe([[.16*s,.272*s],[0,.284*s]],x,y,z,n))}))}
// Moulded coping stones on pots' plinths, benches and beds
export function bench(k,x,y,z,deg,{L=1.7,wood='#7b6a50',iron=IRON}={}){
 k.piece({pivot:[x,y,z]},()=>k.frame(x,y,z,deg,()=>{k.use('iron',iron,()=>{for(const a of [-L/2+.12,0,L/2-.12]){k.tube([[a,.0,0],[a,.05,.2],[a,.02,.42]],.017,5);k.tube([[a,.44,0],[a,.38,.2],[a,.42,.4],[a,.5,.62],[a,.56,.86]],.017,5);k.tube([[a,.02,.41],[a,.42,.4]],.014,4);k.tube([[a,.05,.2],[a,.22,.27],[a,.38,.2]],.011,4)}
   k.fine(()=>{for(const a of [-L/2+.12,L/2-.12]){const ring=(y,z,q,n=8)=>k.tube(Array.from({length:n},(_,i)=>[a,y+cos(i/n*2*PI)*q,z+sin(i/n*2*PI)*q]),.009,4,true);ring(.02,.6,.05);ring(.21,.13,.062);k.tube([[a,.02,.42],[a,.0,.52],[a,.03,.65],[a,.2,.665],[a,.47,.66]],.013,4);for(const y of [0,.44])k.box(a-.025,y-.05,0,a+.025,y+.05,.012)}},.5)})
  k.use('timber',wood,()=>{for(let i=0;i<5;i++)k.box(-L/2,-.02+i*.092,.425,L/2,.055+i*.092,.455,'');for(let i=0;i<3;i++)k.box(-L/2,.455+i*.03,.55+i*.12,L/2,.478+i*.03,.63+i*.12,'')})}))
}
// Gas lantern on a cast-iron post: pedestal, ladder bar, tapered four-sided lantern. Returns the flame's place.
export function gasLamp(k,x,y,z,{h=2.35,foot=.55,birth}={}){
 const t=z+foot+h;k.piece({birth,pivot:[x,y,z]},()=>{if(foot){k.use('stucco','#aba290',()=>{k.box(x-.17,y-.17,z-.2,x+.17,y+.17,z+foot-.06);k.box(x-.2,y-.2,z+foot-.06,x+.2,y+.2,z+foot,'')});k.fine(()=>{k.use('stucco','#9b9280',()=>k.box(x-.19,y-.19,z-.02,x+.19,y+.19,z+.05,'b'));k.use('iron','#4b5049',()=>{k.box(x-.065,y-.18,z+.12,x+.065,y-.17,z+.4,'k');k.box(x+.03,y-.19,z+.25,x+.045,y-.18,z+.28,'k')})})}
  k.use('iron',IRON,()=>{k.lathe([[.1,0],[.1,.05],[.065,.12],[.055,.5],[.07,.53],[.05,.6],[.038,h-.3],[.05,h-.26],[.032,h-.2],[.028,h]],x,y,z+foot,9);k.tube([[x-.27,y,t-.36],[x+.27,y,t-.36]],.013,5);k.tube([[x-.27,y,t-.36],[x-.27,y,t-.35]],.024,5);k.tube([[x+.27,y,t-.36],[x+.27,y,t-.35]],.024,5);lantern(k,x,y,t)})
 });return k.at(x,y,t+.2)
}
// The lantern itself, standing on z.
export function lantern(k,x,y,z,s=1){
 const b=.115*s,a=.205*s,h=.44*s;k.use('iron',IRON,()=>{k.box(x-b-.02,y-b-.02,z-.02,x+b+.02,y+b+.02,z+.02,'');for(const [p,q] of [[-1,-1],[1,-1],[1,1],[-1,1]])k.tube([[x+p*b,y+q*b,z],[x+p*a,y+q*a,z+h]],.011*s,4)
  k.box(x-a-.045,y-a-.045,z+h,x+a+.045,y+a+.045,z+h+.03*s,'');const w=a+.045,R=[[x-w,y-w],[x+w,y-w],[x+w,y+w],[x-w,y+w]],c=.07*s,Q=[[x-c,y-c],[x+c,y-c],[x+c,y+c],[x-c,y+c]];for(let i=0;i<4;i++){const j=(i+1)%4;k.face([[...R[i],z+h+.03*s],[...R[j],z+h+.03*s],[...Q[j],z+h+.2*s],[...Q[i],z+h+.2*s]])}
  k.lathe([[.075*s,.0],[.075*s,.07*s],[.105*s,.08*s],[.03*s,.15*s],[.018*s,.19*s],[.03*s,.22*s],[0,.25*s]],x,y,z+h+.19*s,8)})
 const e=.006;k.use('lamp','#d6d4cb',()=>{for(const [p,q,u,v] of [[-1,-1,1,-1],[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1]])k.face([[x+p*(b-e),y+q*(b-e),z+.02],[x+u*(b-e),y+v*(b-e),z+.02],[x+u*(a-e),y+v*(a-e),z+h],[x+p*(a-e),y+q*(a-e),z+h]])})
}
// Smooth skin over rows of points. Seen from outside a row runs to the right and the next row lies above it; loop: every row closes on itself.
export const hide=(k,R,{loop=false,tint,uv}={})=>{const n=R.length,m=R[0].length,N=R.map((r,i)=>r.map((_,j)=>{const a=R[max(0,i-1)][j],b=R[min(n-1,i+1)][j],c=r[loop?(j+m-1)%m:max(0,j-1)],d=r[loop?(j+1)%m:min(m-1,j+1)],u=d.map((v,q)=>v-c[q]),w=b.map((v,q)=>v-a[q]),x=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=hypot(...x)||1;return x.map(v=>v/l)}))
 for(let i=0;i<n-1;i++)for(let j=0;j<(loop?m:m-1);j++){const q=(j+1)%m;k.face([R[i][j],R[i][q],R[i+1][q],R[i+1][j]],{normals:[N[i][j],N[i][q],N[i+1][q],N[i+1][j]],tint:tint?.(i,j),uv:uv?.(i,j)})}}
// Trunk, root, branch or spout through the points P, r[i] thick at point i; not for upright ones. Its far end is closed (tint: colour of the cut), with both the near one too.
export const limb=(k,P,r,n=5,tint,both=false)=>{const m=P.length-1;let u=[0,0,1];const R=P.map((p,i)=>{const a=P[max(0,i-1)],b=P[min(m,i+1)],l=hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),f=p.map((_,q)=>(b[q]-a[q])/l),h=u[0]*f[0]+u[1]*f[1]+u[2]*f[2],e=u.map((v,q)=>v-f[q]*h),g=hypot(...e);u=e.map(v=>v/g);const w=[f[1]*u[2]-f[2]*u[1],f[2]*u[0]-f[0]*u[2],f[0]*u[1]-f[1]*u[0]]
  return Array.from({length:n},(_,j)=>{const t=j/n*2*PI;return p.map((v,q)=>v+(u[q]*cos(t)+w[q]*sin(t))*r[i])})})
 const s=[0];for(let i=1;i<=m;i++)s.push(s[i-1]+hypot(...P[i].map((v,q)=>v-P[i-1][q])));const at=(i,j)=>[(j-n/2)*r[i],s[i]] // the grain of the bark runs along it, as on a tube
 hide(k,R,{loop:true,uv:(i,j)=>[at(i,j),at(i,j+1),at(i+1,j+1),at(i+1,j)]});k.face(R[m],{tint});if(both)k.face(R[0].slice().reverse(),{tint})}
// Clods or pebbles: low lumps of four faces, n of them where place(i) puts them.
const crumbs=(k,n,place,seed,size=[.025,.06],birth)=>{const r=rng(seed);for(let i=0;i<n;i++){const q=place(r);if(!q)continue;const [x,y,z]=q,s=r.range(...size),a=r()*6.3,e=[0,1,2,3].map(j=>[x+cos(a+j*1.57)*s*(.7+.5*r()),y+sin(a+j*1.57)*s*(.7+.5*r()),z-.012]),t=[x+(r()-.5)*s,y+(r()-.5)*s,z+s*(.5+.5*r())];k.piece({birth},()=>{for(let j=0;j<4;j++)k.face([e[j],e[(j+1)%4],t])})}}
// Raked earth bed, a hand higher than the lawn, with an edging of half-round tiles; outline in the current frame, level(x,y) is the lawn.
export function bed(k,P,lv,{h=.16,edging='tile',colour='#a86a4c',soil='#54483c',seed=3}={}){
 if(P.reduce((s,a,i)=>{const b=P[(i+1)%P.length];return s+a[0]*b[1]-a[1]*b[0]},0)<0)P=P.slice().reverse()
 const c=mid(P),r=rng(seed),Q=even([...P,P[0]],k.detail<.6?.8:.34).slice(0,-1),at=(f,z,e)=>Q.map(p=>{const x=mix(c[0],p[0],f),y=mix(c[1],p[1],f);return [x,y,lv(x,y)+z*h+(vn(x*3.1+seed,y*3.1)-.5)*e+(r()-.5)*e*.8]}),R=[at(1.02,-.3,0),at(1,.12,.012),at(.95,.6,.03),at(.84,.95,.045),at(.62,1,.05),at(.38,1.05,.05),at(.14,1.05,.03)],top=[...c,lv(...c)+h*1.05]
 k.one(()=>k.use('ground',soil,()=>{hide(k,R,{loop:true});R.at(-1).forEach((p,i,A)=>k.face([p,A[(i+1)%A.length],top],{normals:[[0,0,1],[0,0,1],[0,0,1]]}))}))
 if(edging!=='bare')k.fine(()=>k.use('ground',soil,()=>crumbs(k,round(Q.length*.5),q=>{const p=Q[floor(q()*Q.length)],f=.3+.66*Math.sqrt(q()),x=mix(c[0],p[0],f),y=mix(c[1],p[1],f);return [x,y,lv(x,y)+h*smooth(1,.86,f)+.004]},seed+7)),.5)
 if(edging&&edging!=='bare')edgeTiles(k,[...P,P[0]],lv,{colour,seed})
}
// Edging along a line: half-round tiles, or bricks set on end like teeth.
export function edgeTiles(k,P,lv,{colour='#a86a4c',seed=5,pitch=.17,w=.155,h=.13,t=.03,kind='tile',mat='rooftile'}={}){
 const Q=lengths(P),L=Q.at(-1),r=rng(seed),n=max(1,round(L/(k.detail<.6?pitch*2:pitch)));if(k.detail<.6)w*=2
 for(let i=0;i<n;i++){const [x,y,dx,dy]=along(P,Q,L*(i+.5)/n),z=lv(x,y),a=w/2,j=(r()-.5)*.02,tint=shade(colour,.8+r()*.4);k.piece({},()=>k.frame(x,y,z,atan2(dy,dx)*DEG+(r()-.5)*5,()=>k.use(mat,colour,()=>{
  if(kind==='tile'){const H=h+j,A=[[-a,-.06],[a,-.06],[a,H*.62],[a*.6,H*.92],[0,H],[-a*.6,H*.92],[-a,H*.62]];k.face(A.map(([x,z])=>[x,-t/2,z]),{tint});k.face(A.map(([x,z])=>[x,t/2,z]).reverse(),{tint});for(let q=1;q<A.length;q++){const b=A[q],c=A[(q+1)%A.length];k.face([[b[0],-t/2,b[1]],[b[0],t/2,b[1]],[c[0],t/2,c[1]],[c[0],-t/2,c[1]]],{tint})}}
  else{k.tn=tint;k.box(-a,-t/2,-.06,a,t/2,h+j)}})))}
}
// Directions spread evenly over a ball, its eight sides split `level` times, and the triangles between them.
const globes=[],globe=level=>globes[level]??=(()=>{const V=[[0,0,1],[1,0,0],[0,1,0],[-1,0,0],[0,-1,0],[0,0,-1]],key=new Map(),m=(a,b)=>{const q=min(a,b)*9999+max(a,b);if(!key.has(q)){const v=V[a].map((c,i)=>c+V[b][i]),l=hypot(...v);V.push(v.map(c=>c/l));key.set(q,V.length-1)}return key.get(q)}
 let tri=[[0,1,2],[0,2,3],[0,3,4],[0,4,1],[5,2,1],[5,3,2],[5,4,3],[5,1,4]];for(let q=0;q<level;q++)tri=tri.flatMap(([a,b,c])=>{const d=m(a,b),e=m(b,c),f=m(c,a);return [[a,d,f],[d,b,e],[f,e,c],[d,e,f]]});return {V,tri}})()
// Broken rock: a ball cut by random planes, which leaves the flat faces and blunt edges of split granite. mud: how far up it is stained.
export function rock(k,x,y,z,rx,ry,rz,seed,level=1,mud=-2,low='#6b4c2e'){
 const r=rng(seed),{V,tri}=globe(level),t=r()*6.3,u=.6+r()*.9,ct=cos(t),st=sin(t),cu=cos(u),su=sin(u),cuts=Array.from({length:11},(_,i)=>{const c=1-2*(i+.5)/11,s=Math.sqrt(1-c*c),a=i*2.4+r()*1.3;return [s*cos(a),s*sin(a),c,r.range(.6,.92)]})
 const P=V.map(([a,b,c])=>{const X=a*ct-b*st,Y0=a*st+b*ct,Y=Y0*cu-c*su,Z=Y0*su+c*cu;let f=1.04;for(const [i,j,l,d] of cuts){const w=X*i+Y*j+Z*l;if(w*f>d)f=d/w}f*=.985+r()*.03;return [x+X*rx*f,y+Y*ry*f,z+Z*rz*f]}),q=chip(r,1,.25)
 k.one(()=>{for(const t of tri){const p=t.map(i=>P[i]),c=[0,1,2].map(a=>(p[0][a]+p[1][a]+p[2][a])/3),h=(c[2]-z)/rz,g=.82+.36*vn(c[0]*2.3+seed,c[1]*2.3+c[2]*1.9);k.face(p,{uv:p.map(a=>q((a[0]*.9+a[1]*.4+9)%1,(a[2]*.6+a[1]*.3+9)%.25)),tint:shade(h+.5*(vn(c[0]*3.1,c[1]*3.1+seed)-.5)<mud?low:'#8f8677',g)})}})
}
// Block of granite between its joints as the weather leaves it: a box with blunt edges and corners knocked off, pale where it broke, grey with lichen on
// top, brown below from the earth it stands in. c: its middle, A: its three directions, h: half its size along each.
function block(k,c,A,h,seed,level){
 const r=rng(seed),{V,tri}=globe(level),cuts=Array.from({length:9},(_,i)=>{const z=1-2*(i+.5)/9,s=Math.sqrt(1-z*z),a=i*2.4+r()*1.9;return [s*cos(a),s*sin(a),z,r.range(.94,1.32)]}),N=V.map(()=>[0,0,0])
 const P=V.map(([a,b,e])=>{let f=min(1/max(abs(a),abs(b),abs(e)),1.36);for(const [i,j,l,d] of cuts){const w=a*i+b*j+e*l;if(w*f>d)f=d/w}const x=a*f*h[0],y=b*f*h[1],z=e*f*h[2],g=1+.13*(vn(x*1.3+seed,y*1.3+z)-.5)+.08*(vn(x*3.7+seed,y*3.1-z*3.5)-.5)+.04*(vn(x*9+z*7+seed,y*9)-.5);return c.map((v,n)=>v+(A[0][n]*x+A[1][n]*y+A[2][n]*z)*g)})
 const flat=tri.map(t=>{const [a,b,c]=t.map(i=>P[i]),u=b.map((v,i)=>v-a[i]),w=c.map((v,i)=>v-a[i]),n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];for(const i of t)n.forEach((v,j)=>N[i][j]+=v);const l=hypot(...n)||1;return n.map(v=>v/l)});for(const n of N){const l=hypot(...n)||1;n.forEach((v,j)=>n[j]=v/l)}
 k.one(()=>k.use('asphalt','#a59c8b',()=>tri.forEach((t,j)=>{const p=t.map(i=>P[i]),o=[0,1,2].map(a=>(p[0][a]+p[1][a]+p[2][a])/3),H=(o[2]-c[2])/h[2],up=flat[j][2],n1=vn(o[0]*1.9+seed,o[1]*1.9+o[2]*1.3),n2=vn(o[0]*4.1+seed,o[2]*4.1),n3=vn(o[0]*1.1+o[1]+9,o[2]*2.7+seed)
  const lichen=smooth(.50,.85,.5+.32*up+.55*(n1-.5)),fresh=smooth(.55,.8,n2)*smooth(.5,-.2,up),rust=smooth(.56,.8,n3),earth=smooth(-.05,-.85,H+.8*(n1-.5)),col=tone('#aba190').map((v,i)=>mix(mix(mix(mix(v,[194,186,170][i],fresh*.6),[112,109,97][i],lichen*.62),[151,121,88][i],rust*.42),[121,98,71][i],earth*.75)*(.90+.2*vn(o[0]*6.3+seed,o[2]*6.3)))
  k.face(p,{uv:p.map(a=>[a[0]*.9+a[1]*.45,a[2]*.9+a[1]*.35]),tint:col,normals:t.map(i=>{const n=N[i].map((v,q)=>mix(flat[j][q],v,.5)),l=hypot(...n);return n.map(v=>v/l)})})})))
}
// The bank beside the South Wing as in the photograph of 1958: outcrops of jointed granite with dark gaps below them, and at their feet and along the foot
// of the bank what broke off. The North Wing took their place.
function boulders(k){
 const r=rng(1958),low=k.detail<.6
 const uphill=(x,y,e=1)=>{const a=(hillside(x+e,y)-hillside(x-e,y))/(2*e),b=(hillside(x,y+e)-hillside(x,y-e))/(2*e),l=hypot(a,b)||1;return [a/l,b/l,l]}
 // three directions: along the slope, into it, up; turned by yaw, then tilted by dip and roll, in degrees
 const axes=([gx,gy],yaw,dip,roll)=>{const [a,d,q]=[yaw/DEG,dip/DEG,roll/DEG],c=cos(a),s=sin(a),u=[gy*c+gx*s,-gx*c+gy*s,0],v=[gx*c-gy*s,gy*c+gx*s,0],w=[0,0,1],V=v.map((n,i)=>n*cos(d)+w[i]*sin(d)),W=w.map((n,i)=>n*cos(d)-v[i]*sin(d));return [u.map((n,i)=>n*cos(q)+W[i]*sin(q)),V,W.map((n,i)=>n*cos(q)-u[i]*sin(q))]}
 // place, how its joints lie, and its blocks: how far along, half its length, depth and height, and how far it stands higher and further in than the ground asks
 for(const [x,y,yaw,dip,B] of [[60.4,-6.7,8,-5,[[-2.45,1.2,1.3,1.0],[0,1.32,1.6,1.4],[2.3,.96,1.2,.86],[.5,.95,.9,.62,1.75,1.5]]],[67.3,-6.3,-11,6,[[-1.0,1.5,1.45,1.2],[1.62,1.05,1.25,.86],[-.5,1.0,.9,.5,1.5,1.35]]],[73.3,-7.5,14,-4,[[-.9,1.05,1.05,.85],[.95,.78,.95,.62]]],
  [57.4,-3.9,-6,4,[[0,.95,.85,.6]]],[63.8,-4.1,9,-7,[[-.6,1.15,1.0,.72],[1.05,.55,.7,.42]]],[70.3,-4.2,-14,5,[[0,1.05,.95,.62],[1.45,.45,.6,.36]]],[76.4,-4.7,5,-3,[[0,1.05,.9,.75]]],[64.7,-8.7,-8,3,[[0,1.15,.95,.62]]],[57.0,-8.1,12,-6,[[0,.9,.85,.62]]],[70.5,-9.0,6,8,[[0,.78,.7,.48]]]]){
  const g=uphill(x,y,1.5),A=axes(g,yaw,dip,(r()-.5)*7),b=.1+.7*r();for(const [s,a,d,h,lift=0,deep=0] of B){const X=x+A[0][0]*s,Y=y+A[0][1]*s,t=d*.5+deep;k.piece({birth:b},()=>block(k,[X+g[0]*t,Y+g[1]*t,hillside(X,Y)-h*.14+lift],axes(g,yaw+(r()-.5)*6,dip+(r()-.5)*6,(r()-.5)*7),[a,d,h],1958+floor(r()*999),low?2:h>.6?4:3))}}
 const loose=(n,at,size,level)=>{for(let i=0;i<n;i++){const [x,y]=at(),q=size(),g=uphill(x,y,.5),s=q*r.range(-.05,.4),b=.1+.8*r(),A=axes(g,r()*360,(r()-.5)*50,(r()-.5)*50);k.piece({birth:b},()=>block(k,[x,y,hillside(x,y)+s],A,[q*r.range(.9,1.5),q*r.range(.75,1.15),q*r.range(.5,.9)],3000+floor(r()*9999),level))}}
 const foot=()=>[r.range(55.6,78.6),-9.5+1.5*r()*r()],edge=()=>[r.range(55.6,78.6),mix(-4.4,-1.6,r())],strewn=()=>[r.range(55.6,78.6),mix(-9.2,-4,Math.pow(r(),1.4))]
 loose(20,foot,()=>r.range(.2,.55),low?1:2);loose(12,edge,()=>r.range(.18,.45),low?1:2);loose(9,strewn,()=>r.range(.15,.34),low?1:2);if(!low){loose(120,foot,()=>.045+.13*r()*r(),1);loose(45,edge,()=>.04+.1*r()*r(),1);loose(60,strewn,()=>.04+.09*r()*r(),1)}
}
// ---------------------------------------------------------------- what stands about in gardens and yards
// Board of thickness t behind the corners q, which run counter-clockwise as seen from its front.
export const plate=(k,q,t=.02)=>{const u=q[1].map((v,i)=>v-q[0][i]),w=q.at(-1).map((v,i)=>v-q[0][i]),x=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=hypot(...x)||1,b=q.map(p=>p.map((v,i)=>v-x[i]/l*t)),n=q.length;k.face(q);k.face(b.slice().reverse());for(let i=0;i<n;i++){const j=(i+1)%n;k.face([b[i],b[j],q[j],q[i]])}}
const wheel=(x,y,z,r,n=12)=>Array.from({length:n},(_,i)=>[x+cos(i/n*2*PI)*r,y,z+sin(i/n*2*PI)*r]),disc=(k,x,y,z,r,n=12)=>k.face(circle(x,y,r,n).map(p=>[...p,z]))
// Watering can of sheet zinc, its rose to the front.
export function can(k,x,y,z,deg){k.piece({pivot:[x,y,z]},()=>k.frame(x,y,z,deg,()=>{const n=k.detail<.6?7:11;k.use('satin','#868d8a',()=>{k.lathe([[.098,0],[.102,.012],[.098,.25],[.103,.257],[.09,.259],[.04,.264],[.038,.2]],0,0,0,n);k.tube([[.09,0,.045],[.19,0,.13],[.34,0,.33]],.014,5);limb(k,[[.325,0,.3127],[.36,0,.35]],[.015,.036],8,'#747b78');k.fine(()=>k.tube([[-.095,0,.05],[-.17,0,.12],[-.15,0,.27],[-.02,0,.345],[.07,0,.27]],.0085,4))})}))}
// Wooden wheelbarrow, heaped with earth or with cut grass and leaves (load: colour of the heap).
export function barrow(k,x,y,z,deg,{load='#54483c',wood='#77694f'}={}){k.piece({pivot:[x,y,z]},()=>k.frame(x,y,z,deg,()=>{
 const F=[[.42,-.16,.3],[.42,.16,.3],[-.25,.24,.43],[-.25,-.24,.43]],T=[[.6,-.24,.56],[.6,.24,.56],[-.32,.34,.67],[-.32,-.34,.67]],c=[0,1,2].map(q=>T.reduce((s,p)=>s+p[q],0)/4),ring=(f,h)=>T.flatMap((p,i)=>[p,p.map((v,q)=>(v+T[(i+1)%4][q])/2)]).map((p,i)=>[mix(c[0],p[0],f),mix(c[1],p[1],f),mix(c[2],p[2],f)+h+.02*sin(i*2.3)])
 k.use('timber',wood,()=>{plate(k,F,.018);for(let i=0;i<4;i++){const j=(i+1)%4;plate(k,[F[i],F[j],T[j],T[i]],.018)}for(const s of [-1,1]){k.tube([[.74,s*.07,.2],[.4,s*.15,.28],[-.3,s*.25,.42],[-.82,s*.3,.53]],.02,5);k.tube([[-.18,s*.25,.42],[-.27,s*.29,0]],.02,4)}})
 k.use('ground',load,()=>{const R=[ring(.95,-.05),ring(.72,.07),ring(.32,.13)];hide(k,R,{loop:true});k.face(R[2])})
 k.use('iron','#4a4038',()=>{k.tube(wheel(.74,0,.2,.182),.02,5,true);k.tube([[.74,-.09,.2],[.74,.09,.2]],.016,5);for(let i=0;i<3;i++){const a=i*1.05+.3;k.tube([[.74-cos(a)*.18,0,.2-sin(a)*.18],[.74+cos(a)*.18,0,.2+sin(a)*.18]],.012,4)}})}))}
// Spade (or fork) that sticks in the ground, leaning tilt degrees over.
export function spade(k,x,y,z,deg,{tilt=14,fork=false}={}){k.piece({pivot:[x,y,z]},()=>k.frame(x,y,z,deg,()=>{const a=tilt/DEG,q=(h,s,d=0)=>[h*sin(a)+d*cos(a),s,h*cos(a)-d*sin(a)];k.use('timber','#8a7452',()=>{k.tube([q(.22,0),q(.98,0)],.017,6);k.tube([q(.98,-.055),q(.98,.055)],.016,5)});k.use('iron','#6b6a66',()=>{if(fork)for(const s of [-.075,-.025,.025,.075])k.tube([q(.22,s*.3),q(.16,s),q(-.1,s)],.007,4);else plate(k,[q(-.08,-.08),q(-.08,.08),q(.2,.085),q(.2,-.085)],.006);k.tube([q(.16,0,.012),q(.34,0)],.022,5)})}))}
// Rake lying in the grass, head at the origin; deg is the way its handle points.
export function rake(k,x,y,z,deg,{w=.38,L=1.55}={}){k.piece({pivot:[x,y,z]},()=>k.frame(x,y,z,deg,()=>{k.use('timber','#8a7452',()=>{k.tube([[0,0,.075],[L,0,.022]],.014,5);k.box(-.018,-w/2,.055,.018,w/2,.085,'')});k.fine(()=>k.use('iron','#5d5a54',()=>{const n=9;for(let i=0;i<n;i++){const s=-w/2+w*(i+.5)/n;k.box(-.005,s-.004,0,.005,s+.004,.056,'tb')}}))}))}
// Garden roller for lawn and gravel: an iron drum in a frame, its handle on the ground.
export function roller(k,x,y,z,deg,{r=.26,w=.62}={}){k.piece({pivot:[x,y,z]},()=>k.frame(x,y,z,deg,()=>{const n=k.detail<.6?11:18;k.use('iron','#4f4a43',()=>{k.tube([[0,-w/2,r],[0,w/2,r]],r,n);for(const s of [-1,1]){const P=wheel(0,s*w/2,r,r,n);k.face(s<0?P:P.reverse(),{tint:'#3a3732'})}});k.use('iron','#3b4640',()=>{for(const s of [-1,1])k.tube([[0,s*(w/2+.05),r],[.35,s*(w/2+.05),r+.04],[.62,s*.05,r+.06],[1.5,s*.04,.03]],.014,5);k.tube([[0,-w/2-.06,r],[0,w/2+.06,r]],.018,5)});k.use('timber','#7d6a4c',()=>k.tube([[1.5,-.2,.035],[1.5,.2,.035]],.02,6))}))}
// Stepped stand of boards for flower pots along x, its lowest step towards -y; shelf gives the places and sizes of its pots.
const shelf=({L=2.4,rows=3,n=5,s=1}={})=>range(0,rows*n-1,1).filter(q=>((q/n|0)*5+q%n*3)%7!==6).map(q=>{const i=q/n|0,j=q%n;return [-L/2+.16+(L-.32)*(j+.12*sin(i*3+j*5))/(n-1),i*.27,.22+i*.24,s*(.62+.06*((i*5+j*3)%4)),i*2+j]})
export function staging(k,x,y,z,deg,{L=2.4,rows=3,n=5,colour='#8c8a7a',s=1}={}){k.frame(x,y,z,deg,()=>{k.piece({},()=>k.use('timber',colour,()=>{for(let i=0;i<rows;i++){const h=.22+i*.24,Y=i*.27;k.box(-L/2,Y-.12,h-.028,L/2,Y+.12,h,'');k.box(-L/2+.02,Y-.105,h-.09,L/2-.02,Y-.085,h-.028,'t')}
  for(const X of [-L/2+.1,0,L/2-.1]){for(let i=0;i<rows;i++)k.box(X-.025,i*.27-.03,0,X+.025,i*.27+.03,.192+i*.24,'tb');plate(k,[[X+.045,-.1,.06],[X+.045,rows*.27-.17,.06+(rows-1)*.24],[X+.045,rows*.27-.17,.12+(rows-1)*.24],[X+.045,-.1,.12]],.02)}}))
  for(const [X,Y,h,q,c] of shelf({L,rows,n,s}))pot(k,X,Y,h,q,c)})}
// Small labels on sticks and canes with a tie, where the gardener wants to know his plants again.
const tagsAt=(k,P,lv)=>k.fine(()=>P.forEach(([x,y],i)=>k.piece({},()=>k.frame(x,y,lv(x,y),i*37,()=>{k.use('timber','#7d7362',()=>k.box(-.006,-.003,-.05,.006,.003,.17));k.use('paint','#d9d5c8',()=>plate(k,[[-.032,-.012,.13],[.032,-.012,.13],[.032,.004,.185],[-.032,.004,.185]],.003))}))),.5)
const canes=(k,P,lv,h=.9)=>P.forEach(([x,y],i)=>k.piece({},()=>{const z=lv(x,y),l=h*(.85+.3*((i*.618)%1)),a=i*2.1;k.use('bamboo','#9a8a63',()=>k.tube([[x,y,z-.05],[x+cos(a)*.03,y+sin(a)*.03,z+l]],.0085,4));k.fine(()=>k.use('cloth','#b0a37f',()=>k.tube(circle(x+.02,y,.03,5).map(p=>[...p,z+l*.62]),.004,3,true)),.8)}))
// Pegs with a line stretched between them.
const pegs=(k,P,lv,{h=.16}={})=>{P.forEach(([x,y],i)=>k.piece({},()=>k.use('timber','#9b8a69',()=>{const z=lv(x,y);k.box(x-.014,y-.014,z-.08,x+.014,y+.014,z+h+.05)})));k.fine(()=>k.use('cloth','#cfc7ae',()=>{for(let i=0;i<P.length-1;i++){const [a,b]=[P[i],P[i+1]];k.piece({},()=>k.tube([0,.5,1].map(t=>{const x=mix(a[0],b[0],t),y=mix(a[1],b[1],t);return [x,y,lv(x,y)+h-(t===.5?.02:0)]}),.0035,3))}}),.5)}
// Heap of loose earth, r metres round.
const heap=(k,x,y,lv,r,h,seed,soil='#54483c',birth)=>k.piece({birth},()=>k.use('ground',soil,()=>{const n=k.detail<.6?9:16,R=[[1,-.03],[.86,.2],[.6,.62],[.3,.93]].map(([f,z],i)=>circle(x,y,r*f,n,r*f*.86,seed).map(([a,b],j)=>{const e=(vn(a*3+seed,b*3)-.5)*.3*r*f;return [a+e,b+e*.6,lv(a,b)+z*h+(i?(vn(a*5,b*5+seed)-.5)*.09:0)]}));hide(k,R,{loop:true});const c=[x,y,lv(x,y)+h];R[3].forEach((p,i,A)=>k.face([p,A[(i+1)%n],c],{normals:[[0,0,1],[0,0,1],[0,0,1]]}))}))
// Cast-iron cover in a cement collar, level with the paving.
export function cover(k,x,y,z,deg=0,{r=.29,square=0,collar='#9b9588',iron='#55534d'}={}){k.piece({},()=>k.frame(x,y,z,deg,()=>{if(square){const a=square/2,q=(e,h)=>[[-e,-e,h],[e,-e,h],[e,e,h],[-e,e,h]];k.use('concrete',collar,()=>k.face(q(a+.13,.009)));k.use('iron',iron,()=>{k.face(q(a+.035,.018));k.face(q(a,.027))});k.fine(()=>k.use('iron','#6a6761',()=>{const n=max(3,round(square/.09));for(let i=0;i<n;i++)for(let j=0;j<n;j++)if((i+j)%2){const u=-a+square*(i+.5)/n,v=-a+square*(j+.5)/n;k.box(u-.022,v-.022,.027,u+.022,v+.022,.032)}}),.5);return}
 k.use('concrete',collar,()=>disc(k,0,0,.009,r+.13,18));k.use('iron',iron,()=>{k.lathe([[r+.045,.004],[r+.045,.02],[r+.012,.02],[r+.008,.012],[r,.012],[r-.004,.024],[0,.024]],0,0,0,k.detail<.6?12:20)});k.fine(()=>k.use('iron','#6a6761',()=>{for(let i=0;i<8;i++)k.frame(0,0,0,i*45,()=>{k.box(.05,-.009,.024,r-.05,.009,.03);k.box(r*.62,-.05,.024,r*.62+.018,.05,.03)})}),.5)}))}
// Iron standpipe with a brass tap over a small basin of cement.
const standpipe=(k,x,y,z,deg)=>k.frame(x,y,z,deg,()=>{k.piece({},()=>{k.use('stucco','#a9a190',()=>{k.box(-.24,-.52,-.1,.24,-.46,.12);k.box(-.24,-.06,-.1,.24,0,.12);k.box(-.24,-.46,-.1,-.18,-.06,.12);k.box(.18,-.46,-.1,.24,-.06,.12);k.box(-.18,-.46,-.1,.18,-.06,.015)});k.use('timber','#6d6353',()=>k.box(-.04,-.03,-.2,.04,.045,.86))});k.frame(0,-.03,0,0,()=>tap(k,0,.74))})
// A length of hose thrown down: from a over the points P, with a coil at its end.
const hose=(k,P,lv,{r=.0125,colour='#4e5a48',coil=2}={})=>k.piece({},()=>k.use('rubber',colour,()=>{const Q=flow(P,4).map(([x,y])=>[x,y,lv(x,y)+r+.003]),[x,y]=P.at(-1),n=k.detail<.6?9:15,C=Array.from({length:round(n*coil)},(_,i)=>{const a=i/n*2*PI,R=.27+.03*sin(i*.9);return [x+.27-R*cos(a),y+R*sin(a),lv(x,y)+r+.006+.022*floor(i/n)]});k.tube([...Q.slice(0,-1),...C],r,5)}))
// ---------------------------------------------------------------- the boundary walls that belong to the garden side
// Everything drawn in fn takes its turn between a and b, ordered by key (0-1).
export const turn=(k,[a,b],key,fn)=>{const o=k.auto;k.auto=(x,y,z)=>mix(a,b,sat(key(x,y,z)));fn();k.auto=o}
const upward=(x,y,z)=>(z-.5)/10
// Three bands: LEFT stays until the house goes, STREETSIDE until the forecourt of the 1950s, FIRST22 until the right side was filled up about 1927.
const LEFT=[.01,.32],STREETSIDE=[.42,.63],FIRST22=[.72,.9]
const TOPLINE=[[-44.6,9.9],[-25,9.9],[-19,9.55],[-10.7,8.7],[3.8,7.93]],copeAt=x=>steps(TOPLINE,x),STONES=-10.7 // left of it the parapet is of stone
const meet=(a,b,c,d)=>{const r=[b[0]-a[0],b[1]-a[1]],s=[d[0]-c[0],d[1]-c[1]],q=r[0]*s[1]-r[1]*s[0],t=((c[0]-a[0])*s[1]-(c[1]-a[1])*s[0])/q;return [a[0]+r[0]*t,a[1]+r[1]*t]}
// Lower edge of the white stair parapet of the 1950s, and the coping of the low boundary wall on the right as long as the slope lay behind it.
const STAIRBAND=[[3.8,6.9],[7.68,6.87],[11.55,4.93],[17.3,4.75],[21.6,3.4],[24.4,3.32]],lowTop=x=>3.86-.0055*(x-31.5)+.03*sin(x*.7)
const pave=(x,y)=>hillside(x,y-.35)
// Left-hand return beside the side road, up to where the slope is as high as the garden; the wall cut into the hill behind the houses.
const WRET=(()=>{const P=off([...TERR22.slice(19),TERR22[0]],-.12),n=P.length;P[n-1]=meet(P[n-2],P[n-1],STREET[0],STREET[1]);return P})()
const CORNER=WRET.at(-1)
const REAR=off([TERR22[19],TERR22[18],TERR22[17],TERR22[16],TERR22[15],TERR22[14]],-.12)
// The filling of about 1927 and its right-hand wall: from the street line round to the hill.
const FILL=off([[41,-47.5],[41.17,-36],[41.3,-27],[37,-17.5],[30,-12.6]],-.12),BACK31=off([[12.3,.9],[16,-5.5],[21,-9.6],[30,-12.6]],-.12) // it holds the filling as far as the slope, then the slope
// Runs fn in the wall frame of every straight stretch of the street line between two x; X turns local x into site x.
const onStreet=(k,x0,x1,fn)=>{const xs=[x0,...STREET.map(p=>p[0]).filter(x=>x>x0+.05&&x<x1-.05),x1];for(let i=0;i<xs.length-1;i++){const a=xs[i],b=xs[i+1];k.side(a,streetY(a),b,streetY(b),0,L=>fn(L,x=>a+(b-a)*x/L,a,b))}}
// Cement coping in lengths along a line of [x,y,z].
export const cope=(k,P,prof,len=2.4)=>{for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],n=max(1,round(hypot(b[0]-a[0],b[1]-a[1])/len)),m=t=>a.map((v,q)=>mix(v,b[q],t));for(let j=0;j<n;j++)k.piece({},()=>ribbon(k,[m(j/n+(j?.0015:0)),m((j+1)/n)],prof))}}
// Terrace parapet of pierced cement between moulded piers, on a plinth whose back closes the wall top. Frame: outer face y 0.
// xs are the pier places, z(x) the coping line, inner(x) the level of the garden behind.
export function terraceParapet(k,xs,z,inner,{deep=.53,urns=1,skip=[],low=.3,pitch=.27}={}){
 for(let i=0;i<xs.length-1;i++){const a=xs[i],b=xs[i+1],t=min(z(a),z(b))-.085-.62
  k.piece({},()=>{k.use('stucco','#b9b0a0',()=>k.box(a,-.08,min(inner(a),inner(b))-low,b,deep,t,''))});k.piece({},()=>k.use('limewash',PALE,()=>pierced(k,a+.17,b-.17,t,{t:.16,pitch})))}
 xs.forEach((x,i)=>{if(skip.includes(i))return;const q=min(z(x),...[xs[i-1],xs[i+1]].filter(v=>v!==undefined).map(v=>min(z(v),z(x)))),h=.62+.085+.13+(z(x)-q);k.piece({},()=>{k.use('limewash',PALE,()=>pier(k,x,.09,q-.705,h,.34));if(i%urns===0)k.use('limewash','#cfc8b8',()=>urn(k,x,.09,q-.705+h-.005,.72))})})
}
// Buttress of dressed stone leaning on the wall, w wide, d deep at the foot.
export function buttress(k,x,z0,z1,seed,{w=.95,d=.5}={}){
 const r=rng(seed);k.use('granite',GRAN[1],()=>{for(let z=z0-.4;z<z1-.05;){const h=min(z1-z,r.range(.34,.46)),e=t=>-mix(d,.1,sat((t-z0)/(z1-z0))),split=r()<.5?r.range(.38,.6)*w:0,q=[0,...split?[split]:[],w]
  k.piece({style:'grow'},()=>{for(let i=0;i<q.length-1;i++){const a=x-w/2+q[i]+.006,b=x-w/2+q[i+1]-.006,f=chip(r,b-a,h),t=shade(GRAN[floor(r()*7)],.9+r()*.25),y0=e(z)-r()*.02,y1=e(z+h)-r()*.02,uv=[[0,0],[b-a,0],[b-a,h],[0,h]].map(p=>f(...p));k.face([[a,y0,z+.006],[b,y0,z+.006],[b,y1,z+h-.006],[a,y1,z+h-.006]],{uv,tint:t})
    if(i===0)k.face([[a,.02,z],[a,y0,z],[a,y1,z+h],[a,.02,z+h]],{tint:t,uv:[f(0,0),f(.5,0),f(.5,h),f(0,h)]});if(i===q.length-2)k.face([[b,y0,z],[b,.02,z],[b,.02,z+h],[b,y1,z+h]],{tint:t,uv:[f(0,0),f(.5,0),f(.5,h),f(0,h)]})}});z+=h}
  k.piece({},()=>dressed(k,x-w/2-.04,-.2,z1-.01,x+w/2+.04,.02,z1+.11,r,{skip:'k'}))})
}
const lift=z=>sat((z-.5)/10),born=B=>(x,y,z)=>mix(...B,lift(z)),streetLine=(a,b,z,o=0)=>{const xs=[a,...STREET.map(p=>p[0]).filter(x=>x>a+.01&&x<b-.01),b];return xs.map(x=>[x,streetY(x)+o,z(x)])}
// Street wall of squared granite with a parapet of stone between two x of today's line: face, back of the parapet as the garden sees it, coping.
// The stones reach a little way into the coping, so that no light comes through under it.
function stoneFront(k,x0,x1,B,seed,behind){
 let n=0;onStreet(k,x0,x1,(L,X)=>masonry(k,L,x=>pave(X(x),streetY(X(x))),x=>copeAt(X(x))+.02,{seed:seed+n++,h:[.36,.54],w:[.5,1.2],rough:.036,wild:.5,born:(x,z)=>mix(...B,lift(z))}))
 turn(k,B,upward,()=>{const Q=streetLine(x0,x1,()=>0,.525).reverse();for(let i=0;i<Q.length-1;i++){const a=Q[i],b=Q[i+1];k.side(a[0],a[1],b[0],b[1],0,L=>{const X=x=>mix(a[0],b[0],x/L);masonry(k,L,x=>behind(X(x))-.2,x=>copeAt(X(x))+.02,{seed:seed+40+i,h:[.3,.42],w:[.45,1],rough:.02})})}
  const xs=[x0,...new Set([...TOPLINE,...STREET].map(p=>p[0]).filter(x=>x>x0+.05&&x<x1-.05)),x1].sort((a,b)=>a-b);k.use('stucco','#aaa292',()=>cope(k,xs.map(x=>[x,streetY(x),copeAt(x)]),COPE(.53)))})
}
// Weep pipes in two rows along the foot of a street wall.
const weeps=(k,x0,x1,B,top)=>k.fine(()=>onStreet(k,x0,x1,(L,X)=>{for(let x=.9;x<L-.5;x+=2.35)for(const [q,dz] of [[0,1.25],[1.1,3.3]]){const X0=X(x+q),z=pave(X0,streetY(X0))+dz;if(x+q<L-.3&&z<top(X0)-1.2)k.piece({birth:mix(...B,lift(z+.45))+.004},()=>weep(k,x+q,z))}}))
const downpipe=(k,x,B,z1)=>onStreet(k,x-.4,x+.4,()=>{const z0=pave(x,streetY(x));k.piece({birth:mix(...B,.9)},()=>k.use('iron','#4b463f',()=>{k.tube([[.4,.05,z1],[.4,-.07,z1],[.4,-.1,z1-.12],[.4,-.1,z0+.25],[.4,-.2,z0+.1]],.048,7);for(let z=z0+.7;z<z1;z+=1.5){k.cylinder(.4,-.1,z,z+.05,.062,.062,8);k.box(.33,-.1,z+.01,.47,.02,z+.04,'k')}}))})
function oldWalls(k){
 // ---- street wall left of the old front, up to the corner of the side road
 stoneFront(k,CORNER[0],-33,LEFT,101,x=>lawn(vOf(x,streetY(x)+.5)))
 turn(k,LEFT,upward,()=>k.frame(-37.6,streetY(-37.6),0,atan2(STREET[1][1]-STREET[0][1],STREET[1][0]-STREET[0][0])*DEG,()=>buttress(k,0,pave(-37.6,streetY(-37.6)),8.2,41)))
 weeps(k,CORNER[0],-33,LEFT,x=>copeAt(x));downpipe(k,-34.2,LEFT,9.5)
 // ---- return along the side road
 const a4=WRET.at(-2),nearGate=meet(a4,CORNER,driveAt(WEST-.4),driveAt(WEST+.4)),wd=unit(a4,CORNER),gap=2.55,g0=[nearGate[0]-wd[0]*gap,nearGate[1]-wd[1]*gap],g1=[nearGate[0]+wd[0]*gap,nearGate[1]+wd[1]*gap]
 for(const [P,s] of [[[...WRET.slice(0,-1),g0],150],[[g1,CORNER],160]]){
  wallAlong(k,P,hillside,()=>9.89,{seed:s,born:born(LEFT),h:[.4,.56],w:[.6,1.3]});const B=off(P,.52).reverse();turn(k,LEFT,upward,()=>{wallAlong(k,B,()=>8.9,()=>9.89,{seed:s+5,h:[.32,.42],w:[.5,1.1],rough:.02});k.use('stucco','#aaa292',()=>cope(k,P.map(p=>[...p,9.87]),COPE(.52)))})
 }
 turn(k,LEFT,upward,()=>wallAlong(k,[off(WRET,.52)[0],WRET[0]],()=>8.9,()=>9.89,{seed:169,h:[.32,.42],w:[.5,1.1],rough:.02})) // its upper end, which the garden sees
 // the wall is cut at a slant by the drive: its inner face shows beside the lower pier
 {const h=HALF-.12;let s=WEST;while(s<WEST+4&&!inside(TERR22,...driveAt(s,-HALF-.05)))s+=.05;const a=driveAt(s+.05,-h).slice(0,2),b=[g1[0]-wd[1]*.5,g1[1]+wd[0]*.5];wallAlong(k,[a,b,g1],(x,y)=>zDrive(x,y)+.05,()=>9.12,{seed:167,born:born(LEFT),h:[.4,.56],w:[.5,1.1]})}
 {const a=[g0[0]-wd[1]*.5,g0[1]+wd[0]*.5];wallAlong(k,[g0,a,[a[0]-wd[0]*1.3,a[1]-wd[1]*1.3]],(x,y)=>min(hillside(x,y),zDrive(x,y))-.1,()=>9.12,{seed:168,born:born(LEFT),h:[.4,.56],w:[.5,1.1]})} // and beside the upper one
 // gateway where the drive passes through: two tall piers with ball tops
 turn(k,LEFT,upward,()=>{for(const g of [g0,g1])k.frame(g[0],g[1],0,atan2(wd[1],wd[0])*DEG,()=>gatePier(k,0,.26,3.8,10.55,.78,211+g[0]))})
 // ---- wall cut into the hill behind the houses; its last stretch on the right made way for the filling
 for(const [P,B,s] of [[REAR.slice(0,5),LEFT,170],[REAR.slice(4),FIRST22,175]]){const top=(x,y)=>max(9.15,hillside(x+.2,y+.6)+.12);wallAlong(k,P,()=>8.6,(x,y)=>top(x,y)+.04,{seed:s,born:born(B),h:[.42,.6],w:[.6,1.4]})
  // its coping turns with the corners, or the wall would lie open there (the left part reaches a finger round the last one); below it the plain back and the ends that show from the hill
  turn(k,B,upward,()=>k.use('stucco','#a39b8b',()=>{const C=B===LEFT?[...P,REAR[4].map((v,q)=>mix(v,REAR[5][q],.001))]:P,S=lengths(C),L=S.at(-1),n=round(L/2.2);for(let i=0;i<n;i++){const s=L*i/n,e=L*(i+1)/n,Q=[s,...S.filter(q=>q>s+.004&&q<e-.004),e].map(q=>along(C,S,q).slice(0,2)),R=off(Q,.4),z=Q.map(q=>top(...q)+.02),m=Q.length-1,leaf=(a,u,b,v)=>k.face([[...a,u-1.2],[...b,v-1.2],[...b,v],[...a,u]])
   k.piece({},()=>{ribbon(k,Q.map((q,j)=>[...q,z[j]]),COPE(.4));for(let j=1;j<=m;j++)leaf(R[j],z[j],R[j-1],z[j-1]);if(!i)leaf(R[0],z[0],Q[0],z[0]);if(i===n-1)leaf(Q[m],z[m],R[m],z[m])})}}))}
 // ---- boundary wall in front of the wooded slope on the right: rough granite with rough stones laid on top
 onStreet(k,31.52,78.25,(L,X)=>{const o={h:[.3,.44],w:[.4,1.05],rough:.045,wild:.5};masonry(k,L,x=>pave(X(x),streetY(X(x))),x=>lowTop(X(x)),{...o,seed:190,born:(x,z)=>mix(...STREETSIDE,.5*sat(z/4)+.1*X(x)/80)});k.side(L,.46,0,.46,0,()=>masonry(k,L,x=>hillside(X(L-x),streetY(X(L-x))+.6)-.1,x=>lowTop(X(L-x)),{...o,h:[.5,.56],w:[.8,1.7],seed:191,born:()=>mix(...STREETSIDE,.5)}))
  const r=rng(9);for(let x=0;x<L-.2;){const l=min(L-x,r.range(.5,1)),z=lowTop(X(x+l/2));k.piece({birth:mix(...STREETSIDE,.7)},()=>dressed(k,x+.01,-.04,z-.03,x+l-.01,.5,z+.09+r()*.04,r,{skip:''}));x+=l}})
 {const y=streetY(31.52);wallAlong(k,[[31.52,y+.46],[31.52,y]],(x,y)=>pave(x,y),x=>lowTop(x),{seed:193,born:()=>STREETSIDE[0]+.02,h:[.3,.44],w:[.3,.46]})} // the end of this wall, which the garden sees
 weeps(k,31.52,78,STREETSIDE,x=>lowTop(x)+.6)
 cutting(k)
}
// About 1927: the right side is filled up level with the garden. The street wall is raised there, a new wall goes round the filling.
// STAY27 stands until the forecourt of the 1950s, DUG27 until the yard of the Central Block was dug.
const STAY27=[.02,.4],DUG27=[.56,.92]
function fillWalls(k){
 const in31=(x,y)=>lawn(vOf(x,y),1.3),up=(x,y,z)=>(z-2)/6,rise=B=>(x,y,z)=>mix(...B,sat(up(x,y,z))),coping=(P,top,w)=>k.use('stucco','#a39b8b',()=>{const Q=even(P,2.3);cope(k,Q.map(p=>[...p,top(...p)]),COPE(w),9)})
 onStreet(k,31.05,41.12,(L,X)=>{masonry(k,L,x=>X(x)<31.5?.9:lowTop(X(x))-.02,()=>7.08,{seed:260,h:[.34,.5],w:[.5,1.15],rough:.034,wild:.45,born:(x,z)=>mix(...STAY27,sat((z-2)/6))})
  turn(k,STAY27,up,()=>terraceParapet(k,[.2,L*.34,L*.67,L-.2],()=>8.05,()=>7.1,{urns:3}))})
 // right-hand wall: along the first stretch the pierced parapet goes on, behind it the wall ends a hand above the grass
 wallAlong(k,even(FILL.slice(0,2),5),(x,y)=>min(hillside(x+.3,y),6.8),()=>7.08,{seed:262,born:rise(STAY27),h:[.36,.54],w:[.5,1.2],wild:.35,rough:.034})
 turn(k,STAY27,up,()=>k.side(...FILL[0],...FILL[1],0,L=>{const m=round(L/3.2);terraceParapet(k,Array.from({length:m+1},(_,i)=>L*i/m),()=>8.05,()=>7.1,{skip:[0],urns:3,low:.2})}))
 {const top=(x,y)=>max(in31(x,y),hillside(x,y))+.16;wallAlong(k,even(FILL.slice(1),5),(x,y)=>min(hillside(x+.3,y),in31(x,y)-.3),top,{seed:266,born:rise(DUG27),h:[.36,.54],w:[.5,1.2],wild:.35,rough:.034});turn(k,DUG27,up,()=>coping(FILL.slice(1),top,.42))}
 // the last stretch is cut into the slope and looks at the garden
 {const top=(x,y)=>max(in31(x,y)+.3,hillside(x+.2,y+.6)+.12);wallAlong(k,even(BACK31,5),(x,y)=>in31(x,y)-.4,top,{seed:271,born:rise(DUG27),h:[.36,.54],w:[.5,1.2],wild:.35,rough:.034});turn(k,DUG27,up,()=>coping(BACK31,top,.4))}
}
// ---- the wall on today's line, built behind the old one after the purchase of land of 1952. Its lower part is of old, dark stones, as in the
// photograph of 1957; over the level stretch and down the stair runs a white parapet with round, ringed openings.
function newWall(k){
 const B=[.02,.94],tier=(x,z)=>mix(...B,lift(z)),behind=x=>zFall(x,streetY(x)+.6)
 stoneFront(k,-33,STONES,B,280,behind)
 // damp below the parapet and at the foot; the drain at x 12 has left a dark streak with lime beside it
 const top=x=>x<3.8?copeAt(x)-1.03:steps(STAIRBAND,x),weather=(x,z)=>{const t=top(x)-z,f=z-pave(x,streetY(x)),d=x-12.02;return (1-.22*sat(1-t/1.5)*(.4+.9*vn(x*1.3,z*.35)))*(1-.16*sat(1-f/.7))*(.86+.3*vn(x*.55+7,z*.8))*(abs(d)<.2?.5:d<0&&d>-.65?1.5:d>0&&d<.45?1.2:1)}
 let n=0;onStreet(k,STONES,24.4,(L,X)=>rubble(k,L,x=>pave(X(x),streetY(X(x))),x=>top(X(x)),{seed:131+n++,born:(x,z)=>tier(X(x),z),tone:(x,z)=>weather(X(x),z)}))
 turn(k,B,upward,()=>{for(const x of [-24.9,-12.4,-1.6])k.frame(x,streetY(x),0,atan2(streetY(x+.5)-streetY(x-.5),1)*DEG,()=>buttress(k,0,pave(x,streetY(x)),top(x)-.9,floor(x*7+400)))})
 weeps(k,-33,24.2,B,top);for(const x of [-29.5,-15.2,-5.4,11.95])downpipe(k,x,B,top(x)-.35)
 // white parapet of the level stretch
 k.use('paintwall',WHITE,()=>onStreet(k,STONES,3.8,(L,X,a,b)=>{const zt=x=>copeAt(X(x)),zb=x=>copeAt(X(x))-1.03,m=round((L-.5)/.6),q=(L-.5)/m;k.frame(0,-.052,0,0,()=>{for(let i=0;i<m;i++)k.piece({birth:.9,style:'grow'},()=>holed(k,.25+q*i,.25+q*(i+1),.25+q*(i+.5),zt,zb));for(const [u,v] of [[0,.25],[L-.25,L]])k.piece({birth:.9,style:'grow'},()=>holed(k,u,v,undefined,zt,zb));if(b>3.7)k.piece({birth:.9,style:'grow'},()=>k.face([[L,0,zb(L)],[L,PT,zb(L)],[L,PT,zt(L)],[L,0,zt(L)]]))
  const e=Math.ceil(L/2.4);for(let i=0;i<e;i++)k.piece({birth:.86,style:'grow'},()=>along56(k,L*i/e,L*(i+1)/e-.003,zb,[[-.05,0],[.24,0],[.24,.3],[0,.3],[-.05,.265]]))
  k.use('paintwall','#e2ded3',()=>{for(let i=0;i<e;i++)k.piece({birth:.94},()=>{const p=L*i/e,s=L*(i+1)/e-.003;along56(k,p,s,zt,[[-.035,-.14],[PT+.03,-.14],[PT+.03,-.07],[-.035,-.07]]);along56(k,p,s,zt,[[-.07,-.07],[PT+.06,-.07],[PT+.06,-.01],[PT+.04,0],[-.05,0],[-.07,-.015]])})})})}))
 // the garden sees its back rise from a low kerb of cement
 turn(k,B,()=>.97,()=>k.use('stucco','#a9a192',()=>onStreet(k,STONES,3.8,(L,X)=>{const e=Math.ceil(L/2.4);for(let i=0;i<e;i++)k.piece({style:'grow'},()=>{const p=L*i/e,s=L*(i+1)/e,z=x=>copeAt(X(x))-.72;k.face([[s,.36,z(s)-.9],[p,.36,z(p)-.9],[p,.36,z(p)],[s,.36,z(s)]]);k.face([[p,.14,z(p)],[s,.14,z(s)],[s,.36,z(s)],[p,.36,z(p)]])})})))
}
// Square pier of dressed granite with a moulded cap; ball or bare top.
export function gatePier(k,x,y,z0,z1,w,seed,{ball=true}={}){
 const r=rng(seed),a=w/2;for(let z=z0-.3;z<z1-.42;){const h=min(z1-.4-z,r.range(.36,.44));k.piece({style:'grow'},()=>dressed(k,x-a-.012*r(),y-a-.012*r(),z+.004,x+a+.012*r(),y+a+.012*r(),z+h-.004,r,{skip:'bt'}));z+=h}
 k.piece({},()=>k.use('granite','#a69d8d',()=>{for(const [e,b,t] of [[.02,-.4,-.32],[.09,-.32,-.2],[.05,-.2,-.12],[-.08,-.12,-.05]])k.box(x-a-e,y-a-e,z1+b,x+a+e,y+a+e,z1+t,'');if(ball)k.lathe([[.1,-.05],[.1,0],[.07,.03],[.13,.09],[.19,.2],[.2,.28],[.17,.38],[.1,.45],[0,.475]],x,y,z1,12)}))
}
const GASLIGHT=[1,.76,.42],BULB=[1,.84,.6]
// A lamp that burned gas until about 1936 and electricity afterwards; end is the phase in which it is taken down.
// One mantle lights the ground round its own post and no more, so that the house stays the brightest thing in the garden.
export const lampAt=(k,at,power,radius,end)=>{power*=.24;radius*=.8;k.lights.push({at,colour:GASLIGHT,power,radius,from:-1,to:min(end,2.15)});if(end>2.15)k.lights.push({at,colour:BULB,power:power*1.2,radius,from:2.15,to:end})}
// One leaf of the iron gate, w wide and h high, hinged at x 0 and folded towards s.
export function ironLeaf(k,s,w,h){
 const X=x=>s*x,bar=(x0,x1,z0,z1,t=.02)=>k.box(X(x0),-t,z0,X(x1),t,z1,'');k.use('iron','#26302c',()=>{
  bar(0,.05,-.02,h,.025);bar(w-.045,w,0,h,.022);for(const z of [.05,.78,h-.42,h-.12])bar(.05,w-.045,z,z+.04)
  k.fine(()=>{const n=15;for(let i=1;i<n;i++){const x=w*i/n,t=h-.12+.16*(1-abs(i/n-.5)*1.4);k.box(X(x)-.0085,-.0085,.8,X(x)+.0085,.0085,t,'b');k.lathe([[.0085,0],[.026,.035],[.012,.08],[0,.13]],X(x),0,t,5);if(i<n-1){const c=X(x+w/n/2),a=[];for(let j=0;j<=8;j++){const q=j/8*2*PI;a.push([c+cos(q)*w/n*.4,0,h-.25+sin(q)*w/n*.55])}k.tube(a,.007,4)}}
   // dog bars and scrolls in the lower panel
   for(let i=0;i<4;i++){const c=.05+(w-.095)*(i+.5)/4;for(const m of [-1,1]){const a=[];for(let j=0;j<=14;j++){const q=j/14*2.6*PI,g=.19*(1-j/19);a.push([X(c)+m*(cos(q)*g*.9),0,.43+sin(q)*g*1.35])}k.tube(a,.0085,4)}k.box(X(c)-.01,-.01,.09,X(c)+.01,.01,.78,'tb')}})
  for(const z of [.35,1.7])k.box(X(-.09),-.03,z,X(.06),.03,z+.07,'')})
}
// The carriage drive climbs through a cutting: rough walls on both sides, a panelled parapet towards the garden, a kerb.
function cutting(k){
 const end=DS.at(-1),start=d=>{let s=WEST-3;while(s<WEST+4&&!inside(TERR22,...driveAt(s,d*(HALF+.05))))s+=.05;return s+.05},sides=[[1,range(start(1),end+.1,.9)],[-1,range(start(-1),end+.1,.9).reverse()]],born=(x,y,z)=>mix(...LEFT,sat((z-3)/7))
 for(const [s,list] of sides){const P=list.map(q=>driveAt(q,s*(HALF-.12))).map(p=>p.slice(0,2)),z=(x,y)=>zDrive(x,y)
  // straight stretches are laid as one wall so that the courses run through
  const keep=P.filter((p,i)=>{if(!i||i===P.length-1)return true;const a=unit(P[i-1],p),b=unit(p,P[i+1]);return abs(a[0]*b[1]-a[1]*b[0])>.01})
  wallAlong(k,keep,(x,y)=>z(x,y)+.1,(x,y)=>max(8.86,z(x,y)+.12),{seed:s>0?220:240,born,h:[.34,.48],w:[.5,1.1]})
  {const e=s>0?keep.at(-1):keep[0],d=s>0?unit(keep.at(-2),e):unit(e,keep[1]),w=s>0?.2:.36,g=[e[0]-d[1]*w,e[1]+d[0]*w];wallAlong(k,s>0?[e,g]:[g,e],(x,y)=>z(x,y)+.1,(x,y)=>max(8.86,z(x,y)+.12),{seed:230+s,born,h:[.34,.48]})} // where the wall ends at the forecourt its thickness shows
  turn(k,LEFT,(x,y,z)=>(z-3)/7+.1,()=>k.use('stucco','#aea594',()=>{const S=lengths(keep);for(let q=0;q<S.at(-1)-.3;q+=2.05){const a=along(keep,S,q),b=along(keep,S,min(S.at(-1),q+2.05)),A=max(8.86,z(...a)+.12),B=max(8.86,z(...b)+.12);if(s>0){const L=hypot(b[0]-a[0],b[1]-a[1]);if(L<.3)continue;k.side(a[0],a[1],b[0],b[1],0,()=>k.piece({},()=>parapetPanel(k,L,A,B)))}else k.piece({},()=>{ribbon(k,[[a[0],a[1],A],[b[0],b[1],B]],COPE(.36));const [dx,dy]=unit(a,b),u=[a[0]-dy*.34,a[1]+dx*.34],v=[b[0]-dy*.34,b[1]+dx*.34];k.face([[...v,B-.6],[...u,A-.6],[...u,A+.02],[...v,B+.02]])})}})) // its back rises a little out of the lawn
 }
 // granite channel along both edges of the drive
 k.fine(()=>{const r=rng(12);for(const s of [-1,1])for(let q=.4;q<end-.3;q+=1.02){const a=driveAt(q,s*(HALF-.2)),b=driveAt(min(end,q+1.0),s*(HALF-.2)),d=unit(a,b);if(abs(q-WEST)<.4)continue;k.piece({birth:mix(...LEFT,.1)},()=>k.frame(a[0],a[1],0,atan2(d[1],d[0])*DEG,()=>{const z=zDrive(...a),z2=zDrive(...b);k.one(()=>k.use('granite',GRAN[4],()=>{const w=.1,e=s>0?-w:w,side=[[0,e,z-.05],[1,e,z2-.05],[1,e,z2+.03],[0,e,z+.03]];k.face([[0,-w,z+.03],[1,-w,z2+.03],[1,w,z2+.03],[0,w,z+.03]],{tint:shade(GRAN[floor(r()*7)],1.05)});k.face(s>0?side:side.reverse())}))}))}})
}
export const range=(a,b,d)=>{const n=max(1,ceil((b-a)/d));return Array.from({length:n+1},(_,i)=>a+(b-a)*i/n)}
// Solid cement parapet L long with a sunk panel, dado and coping; z at its two ends.
export function parapetPanel(k,L,z0,z1){
 const h=.74,t=.2,Z=(x,q)=>mix(z0,z1,x/L)+q,F=(x0,x1,a,b,y)=>k.face(y>t/2?[[x1,y,Z(x1,a)],[x0,y,Z(x0,a)],[x0,y,Z(x0,b)],[x1,y,Z(x1,b)]]:[[x0,y,Z(x0,a)],[x1,y,Z(x1,a)],[x1,y,Z(x1,b)],[x0,y,Z(x0,b)]])
 // both ends, and the garden side carried down into the grass
 for(const [x,p] of [[0,[t,0]],[L,[0,t]]])k.face([[x,p[0],Z(x,-.1)],[x,p[1],Z(x,-.1)],[x,p[1],Z(x,h)],[x,p[0],Z(x,h)]])
 for(const [y,q] of [[0,.025],[t,t-.025]]){const f=(a,b,c,d,w=y)=>F(a,b,c,d,w);f(0,L,y?-.7:-.1,.12);f(0,.14,.12,h);f(L-.14,L,.12,h);f(.14,L-.14,h-.1,h);f(.14,L-.14,.12,h-.1,q)}
 ribbon(k,[[0,0,Z(0,h)],[L,0,Z(L,h)]],[[-t-.04,0],[.04,0],[.055,.03],[.045,.07],[0,.085],[-t,.085],[-t-.045,.07],[-t-.055,.03],[-t-.04,0]])
}
// ---------------------------------------------------------------- the pleasure garden as it was in 1922
// The garden kits are staged in three bands: STAY is left until the garden is built over, YARDSIDE goes when the yard is dug
// in 1931, FIRST belongs to 1922 only.
const STAY=[.01,.32],YARDSIDE=[.42,.63],FIRST=[.72,.9]
export const blend=(a,b,t)=>{const p=tone(a),q=tone(b);return [0,1,2].map(i=>mix(p[i],q[i],sat(t)))}
// Gives the corners of the face made last their own colours, for stains that fade out.
export const stain=(k,T)=>{const b=k.isFine?k.fineB:k.solid,s=b.n-T.length;T.forEach((t,i)=>{for(let q=0;q<3;q++)b.tint[(s+i)*4+q]=t[q]})}
const old22=(k,fn)=>k.frame(OLD.x,OLD.y,0,OLD.deg,fn) // garden coordinates: x = u, y = -v
const lv22=(u,v)=>z22(...garden(u,-v)) // level under a point of that frame
// Turned body with smooth mouldings and a colour for every point, col(angle,height).
export function turned(k,prof,x,y,z,n,col){
 const m=prof.length-1,seg=[],V=[0];for(let j=0;j<m;j++){const [r0,h0]=prof[j],[r1,h1]=prof[j+1],l=hypot(h1-h0,r0-r1)||1;seg.push([(h1-h0)/l,(r0-r1)/l]);V.push(V[j]+l)}
 const join=(a,b)=>{if(!b||a[0]*b[0]+a[1]*b[1]<.72)return a;const p=a[0]+b[0],q=a[1]+b[1],l=hypot(p,q);return [p/l,q/l]},R=max(...prof.map(p=>p[0]))
 k.one(()=>{for(let s=0;s<m;s++){const n0=join(seg[s],seg[s-1]),n1=join(seg[s],seg[s+1]);for(let i=0;i<n;i++){const a=i/n*2*PI,b=(i+1)/n*2*PI,p=(q,j)=>[x+cos(q)*prof[j][0],y+sin(q)*prof[j][0],z+prof[j][1]],N=(q,v)=>[cos(q)*v[0],sin(q)*v[0],v[1]]
  k.face([p(a,s),p(b,s),p(b,s+1),p(a,s+1)],{normals:[N(a,n0),N(b,n0),N(b,n1),N(a,n1)],uv:[[a*R,V[s]],[b*R,V[s]],[b*R,V[s+1]],[a*R,V[s+1]]]});if(col)stain(k,[col(a,prof[s][1],s),col(b,prof[s][1],s),col(b,prof[s+1][1],s+1),col(a,prof[s+1][1],s+1)])}}})
}
// A band of cross-sections along a line of points; offs run from right to left, z(i,j,x,y) is the height.
export function strip(k,P,offs,z,{tint,len=0}={}){
 const n=P.length,O=offs.map(o=>off(P,o)),at=(i,j)=>{const [x,y]=O[j][i];return [x,y,z(i,j,x,y)]}
 for(let i=0;i<n-1;i++)k.piece({},()=>{for(let j=0;j<offs.length-1;j++){k.face([at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1)]);if(tint)stain(k,[tint(i,j),tint(i+1,j),tint(i+1,j+1),tint(i,j+1)])}})
}
// Points every d metres along a line.
export const even=(P,d)=>{const Q=lengths(P),n=max(1,round(Q.at(-1)/d));return Array.from({length:n+1},(_,i)=>along(P,Q,Q.at(-1)*i/n).slice(0,2))}
// Low rounded cement kerb along a line; level is the ground beside it.
export const kerb=(k,P,lv,{w=.14,h=.09,colour='#b7ae9c',mat='stucco',d=1.6,nose=''}={})=>k.use(mat,colour,()=>{for(const [c,a,b] of [['a',P[0],P[1]],['b',P.at(-1),P.at(-2)]])if(nose.includes(c))k.piece({},()=>k.frame(a[0],a[1],lv(...a),atan2(a[1]-b[1],a[0]-b[0])*DEG,()=>{const e=w/2,L=w*2.6,q=(x,y,z)=>[x,y,z];k.face([q(0,-e,h*.86),q(L,-e*.7,.004),q(L,e*.7,.004),q(0,e,h*.86)]);k.face([q(0,-e,-.05),q(L,-e*.7,-.05),q(L,-e*.7,.004),q(0,-e,h*.86)]);k.face([q(L,e*.7,-.05),q(0,e,-.05),q(0,e,h*.86),q(L,e*.7,.004)])}));const Q=even(P,d);for(let i=0;i<Q.length-1;i++){const a=Q[i],b=Q[i+1],q=t=>mix(a[0],b[0],t),r=t=>mix(a[1],b[1],t);k.piece({},()=>ribbon(k,[[q(.004),r(.004),lv(...a)],[b[0],b[1],lv(...b)]],[[w/2,-.08],[w/2,h*.7],[w*.28,h],[-w*.28,h],[-w/2,h*.7],[-w/2,-.08]]))}})
export const lens=(a,b,w,n=16,e=.75)=>{const d=unit(a,b),L=hypot(b[0]-a[0],b[1]-a[1]),P=[];for(const s of [-1,1])for(let i=0;i<n/2;i++){const t=(s<0?i:n/2-i)/(n/2),o=s*w/2*Math.pow(sin(PI*t),e);P.push([a[0]+d[0]*L*t-d[1]*o,a[1]+d[1]*L*t+d[0]*o])}return P}
// Shallow clay pan, .7 m across, as they stand all round the rim.
const PAN=[[.2,0],[.215,.025],[.325,.15],[.35,.155],[.365,.17],[.365,.2],[.335,.205],[.315,.165],[0,.18]]
export function pan(k,x,y,z,s,c){k.one(()=>{const P=PAN.map(([r,h])=>[r*s,h*s]);k.use('rooftile',CLAY[c%5],()=>k.lathe(P.slice(0,8),x,y,z,14));k.use('ground','#3f3226',()=>k.lathe([[.318*s,.174*s],[.17*s,.19*s],[0,.195*s]],x,y,z,14))})}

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
  for(let i=0;i<8;i++)k.piece({},()=>k.frame(0,0,0,i*45+3,()=>k.use('limewash',i%3?'#c6bda9':'#8b8673',()=>{const C=[[2.99,.13],[3.02,.17],[3.01,.23],[2.95,.29],[2.87,.36],[2.835,.46],[2.85,.56],[2.92,.64],[2.965,.69],[2.965,.77]],w=.105
   for(let j=0;j<C.length-1;j++){const [a,z]=C[j],[b,t]=C[j+1];k.face([[a,-w,z],[a,w,z],[b,w,t],[b,-w,t]]);k.face([[2.68,-w,z],[a,-w,z],[b,-w,t],[2.68,-w,t]]);k.face([[a,w,z],[2.68,w,z],[2.68,w,t],[b,w,t]])}
   for(const [x,z,q] of [[2.93,.655,.075],[2.965,.215,.062]]){k.tube([[x,-w-.018,z],[x,w+.018,z]],q,9);for(const s of [-1,1])k.face(Array.from({length:9},(_,i)=>{const a=s*i/9*2*PI;return [x+cos(a)*q,s*(w+.018),z-sin(a)*q]}))}})))
  // water, and in the middle a rockery with its iron jet
  k.piece({},()=>{for(let i=0;i<12;i++){const a=i/12*2*PI,b=(i+1)/12*2*PI;k.pane([[0,0,.62],[cos(a)*2.36,sin(a)*2.36,.62],[cos(b)*2.36,sin(b)*2.36,.62]],{type:'spandrel',tint:'#e9e6a8',seed:.4})}})
  k.piece({},()=>k.use('stucco','#4e5042',()=>k.lathe([[2.34,.5],[2.3,.45],[0,.45]],0,0,0,24)))
  for(let i=0;i<13;i++){const a=i*2.4,q=i<8?.95+.12*r():.45*r();k.piece({},()=>rock(k,cos(a)*q,sin(a)*q,.55+(i<8?0:.18),.3+r()*.12,.27+r()*.1,.24+r()*.14,40+i,k.detail<.6?1:2,.2,'#4b4e38'))}
  k.piece({},()=>k.use('ground','#43362a',()=>k.lathe([[.95,.6],[.6,.82],[0,.93]],0,0,0,12)));k.piece({},()=>k.use('iron','#3b403b',()=>{k.lathe([[.05,.85],[.03,.95],[.022,1.32],[.045,1.35],[.02,1.4],[.012,1.46],[0,1.46]],.12,.05,0,7)}))
  for(const d of PANS){const a=(d-90)/DEG;k.piece({},()=>pan(k,cos(a)*2.65,sin(a)*2.65,.94,.96+r()*.14,floor(r()*5)))}
  // the watering bucket left on the rim
  k.piece({},()=>k.frame(cos(-63/DEG)*2.72,sin(-63/DEG)*2.72,.945,20,()=>k.use('steel','#8d8f8a',()=>{k.lathe([[.125,0],[.165,.44],[.18,.445],[.18,.465],[.16,.465],[.13,.1],[0,.1]],0,0,0,16);k.lathe([[.158,.3],[.162,.3],[.166,.325],[.16,.325]],0,0,0,16);k.tube([[-.17,0,.44],[-.16,.02,.56],[-.1,.04,.66],[0,.05,.7],[.1,.04,.66],[.16,.02,.56],[.17,0,.44]],.007,5)})))
 })
}
// Straight cement path from the walk along the street parapet to the basin, between toothed stone edgings.
const PATH22=[[9.42,19.02],[9.54,20.6],[9.77,25.7],[10.0,34.3],[10.35,45]].map(([u,v])=>[u,-v])
function path22(k){old22(k,()=>{
 const P=even(PATH22,k.detail<.6?1.6:.62),X=[-.5,-.3,0,.3,.5],Z=[.022,.045,.06,.045,.022],r=rng(5),lv=lv22
 k.use('concrete','#b3a994',()=>strip(k,P,X,(i,j,x,y)=>lv(x,y)+Z[j],{tint:(i,j)=>{const m=vn(i*.45,j*1.3)*.6+vn(i*1.7+3,j*2)*.4,e=abs(j-2)/2,c=i<2||i>P.length-3?.0:.25;return blend('#aca28d','#5a5646',sat((1-e*.6)*m*1.25+.04+c*(1-e)))}}))
 for(const s of [-1,1]){const E=off(P,s*.55),Q=lengths(E);k.fine(()=>{for(let q=.02;q<Q.at(-1)-.1;){const l=r.range(.11,.24),[x,y,dx,dy]=along(E,Q,q+l/2),w=r.range(.028,.05),z=lv(x,y);k.piece({},()=>k.frame(x,y,z,atan2(dy,dx)*DEG+(r()-.5)*4,()=>dressed(k,-l/2+.0015,s>0?-.03:-w,-.08,l/2-.0015,s>0?w:.03,.024+r()*.016,r,{tones:['#b1a793','#a59b87','#b9ae9a','#9d937f']})));q+=l}},.5)}
 // the pale joint that crosses the path
 k.use('limewash','#d8d1bf',()=>{const at=(x,y)=>[x,y,lv(x,y)];k.piece({},()=>strip(k,[[9.3,-26.72],[9.55,-26.86],[9.82,-26.9],[10.1,-26.87],[10.34,-26.74]],[-.035,.035],(i,j,x,y)=>at(x,y)[2]+[.03,.052,.068,.052,.03][i]))})
})}
const LENSES=[[[-1.2,-21.6],[7.35,-22.2],3.3],[[17.3,-20.2],[12.6,-21.6],2.4],[[-1,-28.2],[7.95,-28.9],2.7],[[19,-28.1],[12.65,-28.7],1.9],[[21.4,-17.4],[21.9,-22],1.7]]
const HOUSEBEDS=[[[12.8,-9.4],[15.5,-9.5],[15.4,-11.5],[12.9,-11.2]],[[.5,-5.2],[4.6,-5.4],[4.4,-7.6],[.4,-7.3]]]
const BORDER22=soft([[26.1,-13.5],[28.2,-15.4],[28.5,-19.3],[26.3,-22.2],[25.5,-21.4],[26.1,-19.4],[26,-17]],.8),LOWBED=soft([[18.4,-13.2],[19.7,-13.8],[20,-16.2],[19,-17],[18.2,-15.4]],.5) // border before the tea terrace, low bed on the middle lawn
// Garden chair of cane with a high round back, and tables of cane and board, as on the terrace of the postcard.
// Tub chair of split cane: upright canes with gaps down to the ground, round seat, and a back that rises from the arms to a bent hoop.
export function caneChair(k,x,y,z,deg){k.piece({pivot:[x,y,z]},()=>k.frame(x,y,z,deg,()=>{
 const low=k.detail<.6,at=(a,r,h)=>[cos(a)*r,sin(a)*r,h],q=t=>[(-20+t*220)/DEG,.62+.36*smooth(.15,.8,1-abs(t-.5)*2)],strip=(a,w,r0,z0,r1,z1,both)=>{const f=[at(a-w,r0,z0),at(a+w,r0,z0),at(a+w,r1,z1),at(a-w,r1,z1)];k.face(f);if(both)k.face(f.reverse())}
 k.use('bamboo','#463d30',()=>k.cylinder(0,0,0,.41,.247,.261,low?8:17,{caps:false}))
 k.use('bamboo',['#8f8169','#83765f','#998a70','#8a7a5f'][floor(h2(x*3,y*3)*4)],()=>{const m=low?8:17,n=low?7:14,s=low?6:11
  for(let i=0;i<m;i++)strip(i/m*2*PI,low?.12:.058,.25,0,.264,.42);const R=Array.from({length:low?7:11},(_,i,A)=>at(i/(low?7:11)*2*PI,.262,.425));k.face(R);k.tube(R,.015,3,true)
  for(let i=0;i<=n;i++){const [a,h]=q(i/n);strip(a,low?.09:.045,.262,.42,.345,h,true)}
  if(!low)for(let i=0;i<n;i+=2){const [a,h]=q(i/n),[b,g]=q((i+2)/n),W=(a,h,t)=>at(a,mix(.262,.345,t)+.006,mix(.42,h,t)),f=[W(a,h,.46),W(b,g,.46),W(b,g,.56),W(a,h,.56)];k.face(f);k.face([...f].reverse())}
  k.tube(Array.from({length:s+1},(_,i)=>{const [a,h]=q(i/s);return at(a,.35,h)}),.021,4)})}))}
// Brown teapot and two cups on a table top at z.
function teaSet(k,x,y,z,deg){k.fine(()=>k.piece({pivot:[x,y,z]},()=>k.frame(x,y,z,deg,()=>{k.use('skin','#6d4a38',()=>{k.lathe([[.045,0],[.074,.028],[.078,.058],[.05,.093],[.02,.098],[.022,.112],[0,.12]],0,0,0,9);k.tube([[.062,0,.045],[.105,0,.07],[.13,0,.1]],.011,4);k.tube([[-.062,0,.075],[-.108,0,.082],[-.112,0,.05],[-.068,0,.03]],.007,4)});k.use('skin','#dedacd',()=>{for(const [X,Y] of [[.17,.09],[.05,-.19]]){k.lathe([[.018,0],[.036,.046],[.032,.046],[.014,.01],[0,.01]],X,Y,0,7)}})})),.5)}
export function caneTable(k,x,y,z,{L=0,deg=0}={}){k.piece({pivot:[x,y,z]},()=>k.frame(x,y,z,deg,()=>{const a=L/2;k.use('timber','#b5aa94',()=>{if(L)k.box(-a,-.36,.69,a,.36,.72,'');else k.lathe([[0,.68],[.47,.68],[.47,.71],[0,.715]],0,0,0,14);for(let i=0;i<4;i++){const q=(i*90+45)/DEG,X=L?(i&1?-1:1)*(a-.12)*(i>1?-1:1):cos(q)*.34,Y=L?(i>1?-1:1)*.28:sin(q)*.34;k.tube([[X,Y,0],[X*.94,Y*.9,.69]],.022,5)}});if(!L)k.use('bamboo','#9a7f55',()=>k.lathe([[0,.24],[.3,.24],[.3,.26],[0,.26]],0,0,0,10))}))}
// Wide glazed bowl for the plants along a path.
const BOWL=[[.12,0],[.145,.02],[.195,.15],[.222,.155],[.222,.195],[.195,.2],[.18,.162],[0,.18]] // its lip dips into the earth
function bowl(k,x,y,z,s,c){k.one(()=>{const P=BOWL.map(([r,h])=>[r*s,h*s]),n=k.detail<.6?8:13;k.use('rooftile',CLAY[c%5],()=>k.lathe(P.slice(0,7),x,y,z,n));k.use('ground','#3f3226',()=>k.lathe([[.183*s,.17*s],[0,.19*s]],x,y,z,n))})}
// Pots on the lawn side of the curved path: u, v, size, read from the postcard; the first two stood in the mouths of two walks there and continue the row at its far
// end instead.
const PATHPOTS=[[23.95,21.2,1],[22.9,22.7,1],[13.7,6.84,1],[15.71,7.6,1],[17.21,8.34,1.1],[18.35,9.12,.85],[19.1,9.86,1.3],[19.78,10.56,.95],[20.65,11.3,1],[21.4,12.02,.95],[22.45,12.95,1],[23.3,14.1,1],[24,15.6,1],[24.5,17.4,1],[24.45,19.3,1]]
const STAGE22={x:6.6,v:4.85,L:2.6,rows:3,n:5,s:1}
// Notice where one comes up from the landing; the slide of 1925 carries it away.
function notice22(k,signs){old22(k,()=>{
  const b=signs.text('請勿攀折花木\nPlease do not pick the flowers',{font:'serif',size:64,weight:600,colour:'#ece4cf',back:'#24443a',border:.02,padX:.3,padY:.3,align:'center'}),w=1.02,h=w/b.aspect
  k.piece({},()=>k.frame(20.2,-26.9,lv22(20.2,-26.9),78,()=>{k.use('timber','#5d5040',()=>{for(const x of [-w/2-.03,w/2+.03])k.box(x-.035,-.035,-.3,x+.035,.035,1.42+h,'b');k.box(-w/2-.1,-.06,1.42+h,w/2+.1,.06,1.46+h,'')});k.use('paint','#24443a',()=>k.box(-w/2,-.02,1.02,w/2,.02,1.06+h,''));k.sign(b,-w/2,1.04,w,h,{y:-.027})}))
})}
function garden22(k,signs){
 turn(k,FIRST,(x,y)=>sat(vOf(x,y)/42),()=>{fountain22(k);path22(k);teaTerrace(k)
  old22(k,()=>{LENSES.forEach(([a,b,w])=>bed(k,lens(a,b,w),lv22,{h:.2,edging:null,seed:floor(w*40)}));for(const P of HOUSEBEDS)bed(k,P,lv22,{h:.18,seed:8,colour:'#94836b'});bed(k,BORDER22,lv22,{h:.14,edging:null,seed:21});bed(k,LOWBED,lv22,{h:.08,edging:null,seed:22})
   PATHPOTS.forEach(([u,v,s],i)=>k.piece({},()=>bowl(k,u,-v,lv22(u,-v)-.015,s*1.06,i*3+1)))
   k.use('stucco','#c4bba7',()=>{kerb(k,TEAEDGE,lv22,{w:.13,h:.07});kerb(k,[[-4.7,-6.5],[-3.3,-7.5],[-1.5,-7.3],[-.2,-6],[.5,-4.7],[3,-4.3],[8.9,-4.3]],lv22);kerb(k,[[11.8,-4.2],[14.5,-3.9],[19.4,-3.4],[24.5,-2.3]],lv22)})
   // the gardeners' things: labels and canes in the borders, a stand of pots before the house, a barrow with cut grass, a roller, cans
   const on=h=>(x,y)=>lv22(x,y)+h;tagsAt(k,[[13.3,-10],[14.7,-10.2],[1.2,-6],[3,-6.2],[26.9,-16.3],[27.4,-18.4],[26.9,-20.5],[18.9,-14.3],[19.2,-15.7]],on(.12));canes(k,[[.9,-6.9],[1.7,-6.95],[2.5,-7],[3.3,-7.05],[13.3,-10.9],[14.1,-10.95],[14.9,-11],[27.2,-15.5],[27.7,-17.3]],on(.05))
   staging(k,STAGE22.x,-STAGE22.v,lv22(STAGE22.x,-STAGE22.v),180,STAGE22);barrow(k,12.2,-19.2,lv22(12.2,-19.2),200,{load:'#5a5b3b'});rake(k,14.5,-18.1,lv22(14.5,-18.1),-58);heap(k,13,-17.5,lv22,.5,.2,5,'#5d5638');roller(k,9,-24.7,lv22(9,-24.7),152)
   for(const [u,v,q] of [[AXIS-3.7,16.5,40],[12.75,9.3,200],[8.5,5.3,100]])can(k,u,-v,lv22(u,-v),q);broom(k,16.4,-.4,lv22(16.4,-.4),{deg:180,period:1932})
   for(const [u,v] of [[10.6,3.85],[21.8,2.45]])outlet(k,u,-v,lv22(u,-v)+.004,{s:.3,patch:null})
   // croquet: six hoops, the winning peg and a few balls on the short grass
   const lv=lv22,H=[[-.4,-24.4,0],[2.4,-24.2,10],[5.4,-24.5,0],[-.2,-26.5,0],[2.6,-26.4,-8],[5.2,-26.6,0]];for(const [x,y,q] of H)k.piece({},()=>k.frame(x,y,lv(x,y),q,()=>k.use('iron','#e2ded2',()=>k.tube([[-.14,0,-.05],[-.14,0,.25],[-.1,0,.31],[.1,0,.31],[.14,0,.25],[.14,0,-.05]],.009,5))))
   k.piece({},()=>{const x=2.5,y=-25.3,z=lv(x,y);k.use('paint','#e6e1d3',()=>k.cylinder(x,y,z-.05,z+.5,.02,.02,7));['#2f5f8f','#a8362c','#26251f','#c9a23a'].forEach((c,i)=>k.use('paint',c,()=>k.cylinder(x,y,z+.36-i*.06,z+.405-i*.06,.0225,.0225,7)))})
   for(const [x,y,c] of [[1.2,-25.2,'#a8362c'],[3.9,-25.7,'#2f5f8f'],[.4,-25.9,'#c9a23a']])k.piece({},()=>k.use('paint',c,()=>k.lathe([[.012,.001],[.033,.013],[.046,.046],[.033,.079],[0,.092]],x,y,lv(x,y)+.01,9)))
   k.piece({},()=>k.frame(3.7,-25.3,lv(3.7,-25.3)+.05,35,()=>k.use('varnish','#8b6a42',()=>{k.tube([[0,0,0],[.86,0,.02]],.013,6);k.tube([[-.0,-.115,0],[-.0,.115,0]],.042,8)})))
  })
  // benches along the parapet walk, looking out over the racecourse
  const E=off(EDGE22,2.85),D=lengths(E);for(const s of [9,15.5,22,28.5]){const [x,y,dx,dy]=along(E,D,s);bench(k,x,y,z22(x,y),atan2(dy,dx)*DEG)}
 })
 // ---- the yard before the house, its lamps and seats
 const flame=(k,x,y,z,end)=>lampAt(k,gasLamp(k,x,y,z),.9,10,end),at=(u,v)=>{const p=garden(u,v);return [...p,z22(...p)]}
 turn(k,YARDSIDE,()=>0,()=>old22(k,()=>bed(k,circle(-5.2,-16.6,1.25,14),lv22,{h:.16,seed:12})))
 turn(k,STAY,(x,y)=>sat((x+50)/60),()=>{
  flame(k,...at(-6.2,6.9),3.5);flame(k,...at(-10.6,-9),3.5);bench(k,...at(-11,-5.9),46.6+96);bench(k,...at(-12.2,-10.1),46.6+84)
  // low rubble wall round the west court, gate piers at the road
  const lo=(x,y)=>hillside(x,y)-.25,top=z=>(x,y)=>hillside(x,y)+z,g=DRIVE[0],q=[-DD[0],-DD[1]],A=[g[0]+q[0]*2.75,g[1]+q[1]*2.75],B=[g[0]-q[0]*2.75,g[1]-q[1]*2.75],born=(x,y,z)=>mix(...STAY,.2+.05*sat((z-3)/4))
  const LOW=[[[-59.1,-22.35],[-57.76,-23.47]],[[-52.84,-25.8],[CORNER[0]-.05,CORNER[1]+.02]],[[-50.6,-17.2],[-55.6,-14.6],[-58.6,-20.9],[-59.1,-22.35]]]
  LOW.forEach((P,i)=>{const o={seed:400+i,h:[.24,.36],w:[.35,.8],rough:.045,born};wallAlong(k,P,lo,top(1.5),o);wallAlong(k,off(P,.4).reverse(),lo,top(1.5),{...o,seed:420+i});k.use('stucco','#a9a08f',()=>cope(k,even(P,2.2).map(p=>[...p,hillside(...p)+1.5]),COPE(.4),9))})
  for(const p of [A,B])k.frame(p[0],p[1],0,atan2(DD[1],DD[0])*DEG,()=>{const z=hillside(...p);gatePier(k,0,0,z,z+2.7,.62,410+floor(p[0]));k.piece({},()=>lantern(k,0,0,z+2.72,1.1));lampAt(k,k.at(0,0,z+3),.8,9,3.5)})
 })
 // stone channel and gullies on the hill side of the drive; washing and water jars in the court behind the house
 turn(k,STAY,x=>sat((x+60)/40),()=>{const C=[];for(let s=5;s<DS.at(-1)-1;s+=1.5){const q=driveAt(s,HALF-.15);C.push([...q,level(...q,0)])}k.use('stucco','#a59d8d',()=>cope(k,C,[[-.17,-.04],[.17,-.04],[.17,.012],[.1,.022],[0,.009],[-.1,.022],[-.17,.012],[-.17,-.04]],1.5));for(const i of [4,11,18])if(C[i])outlet(k,C[i][0],C[i][1],C[i][2]+.012,{s:.26,patch:null})
  washLine(k,[-35.07,-13.37,8.95],[-30.26,-8.28,8.95],{sheets:6});for(const [u,v,s] of [[14.7,-14.5,1],[15.55,-14.45,.9],[16.3,-14.6,1.05]])k.piece({},()=>{const [x,y]=garden(u,v),n=k.detail<.6?9:15;k.use('rooftile','#5a4838',()=>k.lathe([[.2,0],[.34,.2],[.36,.4],[.27,.6],[.3,.64],[.3,.69],[.25,.69],[.235,.6]].map(p=>p.map(q=>q*s)),x,y,8.95,n));k.use('flat','#23292a',()=>disc(k,x,y,8.95+.61*s,.24*s,n))})})
 turn(k,YARDSIDE,(x,y)=>sat((x-5)/25),()=>{flame(k,...at(25.6,3.6),1.42);bench(k,...at(20.4,1.4),46.6+180);bench(k,...at(23.4,9.6),46.6-32)})
}
const TEAEDGE=soft([[30.4,-1.4],[30.4,-5.8],[31,-9.4],[27.6,-11.1],[25.75,-11.7],[26,-13.1],[28.6,-15.2],[28.9,-19.4],[26.6,-22.6],[24,-23.4]],.7,(p,i)=>!i||i===9)
// Tables of the terrace: u, v, turn, length (none: round). The slide of 1925 went over them.
const TEASETS=[[32.6,3.2,1,1.5],[35.4,2.2,2],[33.4,6.8,3],[36.4,6,4,1.7],[34.6,10.4,5],[38.2,9.4,1],[31.4,12.8,2,1.6],[35.2,14,3],[31.6,16.8,4],[34.8,17.8,5,1.5],[31,20.4,1],[39.6,13.6,2],[38.6,17,3],[41.4,4,4],[42.8,10.6,5,1.5]]
function teaTerrace(k){
 old22(k,()=>{for(const [u,v,t,L] of TEASETS){const deg=t*37,z=lv22(u,-v);caneTable(k,u,-v,z,{L,deg});if(t===2||t===5)teaSet(k,u+.05,-v-.04,z+(L?.72:.713),deg*3);for(let i=0;i<4;i++){if((i+t)%5===4)continue;const a=(i*90+(L?0:t*31))/DEG,q=(L?i&1?.72:L/2+.42:.86)+.1*((i*t)%3),c=cos(deg/DEG),s=sin(deg/DEG),X=cos(a)*q,Y=sin(a)*q,dx=L?X*c-Y*s:X,dy=L?X*s+Y*c:Y;caneChair(k,u+dx,-v+dy,z,atan2(dy,dx)*DEG-90+((i*7+t*5)%9-4)*4)}}})
}
// ---------------------------------------------------------------- the garden as rearranged by 1931
// Everything here is placed in garden coordinates, read from the photograph of about 1930 through its camera.
const Lz=(x,y)=>z31(x,y)
// Pots on the rim, read from the photograph as far as leaves leave it free, and the rock beds in the water.
const RIM31=(()=>{const R=poolRing(2.21,16),S=lengths(R);return G([[14.5,23.3],[14.7,25.1],[14.75,26.9],[14.2,28.9],[12.5,29.7],[10.6,28.8],[10.2,26.9],[10.1,25.1],[10.1,23.3],[10.4,21.7],[11.6,20.8],[13.2,21.2]]).map(p=>along(R,S,near(R,S,...p)[1]).slice(0,2))})(),ROCKS31=G([[12.3,22.6],[13,26.3],[11.5,25.3]])
function basin31(k){
 const r=rng(31),m=k.detail<.6?5:9,R=poolRing(2.45,m),at=h=>R.map(p=>[...p,Z31+h])
 // low wall of small squared stones under a broad white rim
 wallAlong(k,R,()=>Z31-.15,()=>Z31+.53,{seed:81,h:[.15,.22],w:[.28,.62],rough:.022,tone:(x,z)=>.82+.3*vn(x*.9+4,z*2)})
 k.piece({style:'grow'},()=>{k.use('limewash','#d8d1c2',()=>ribbon(k,at(.53),[[-.48,-.04],[.02,-.04],[.06,-.01],[.06,.05],[.03,.08],[-.44,.085],[-.48,.065],[-.48,-.04]],{ends:false}));k.use('stucco','#7b776a',()=>ribbon(k,at(.5),[[-.44,0],[-.44,-.5]],{ends:false}))})
 const W=poolRing(2.02,m*2),fan=(z,fn)=>{for(let i=0;i<W.length-1;i++)fn([[...BASIN,z],[...W[i],z],[...W[i+1],z]])}
 k.piece({},()=>fan(Z31+.36,t=>k.pane(t,{type:'spandrel',tint:'#ece6a2',seed:.4})));k.piece({},()=>k.use('stucco','#4e5042',()=>fan(Z31+.12,t=>k.face(t))))
 // iron spire on an openwork foot, and three beds of low rocks
 k.piece({},()=>k.frame(...garden(12.6,24.15),Z31,0,()=>k.use('iron','#2c322e',()=>{for(let i=0;i<4;i++){const a=(i*90+45)/DEG;k.tube([[cos(a)*.27,sin(a)*.27,.1],[cos(a)*.15,sin(a)*.15,.5],[cos(a)*.09,sin(a)*.09,.82]],.021,5);for(const [z,q] of [[.32,.215],[.54,.142],[.71,.11]])k.tube([[cos(a)*q,sin(a)*q,z],[cos(a+PI/2)*q,sin(a+PI/2)*q,z]],.012,4)}k.lathe([[.12,.8],[.14,.84],[.075,.9],[.045,1.0],[.056,1.04],[.032,1.1],[.012,2.02],[0,2.12]],0,0,0,8)})))
 ROCKS31.forEach(([x,y],q)=>{for(let i=0;i<6;i++){const a=i*1.05+q,e=.5;k.piece({},()=>rock(k,x+cos(a)*e,y+sin(a)*e,Z31+.32,.24+r()*.1,.2+r()*.09,.2+r()*.09,60+i+q*9,k.detail<.6?1:2,.45,'#4b4e38'))}k.piece({},()=>k.use('ground','#43362a',()=>k.lathe([[.5,.36],[.3,.46],[0,.5]],x,y,Z31,9)))})
 RIM31.forEach(([x,y],i)=>k.piece({},()=>pot(k,x,y,Z31+.612,1.36,i)))
 // water lilies in loose groups, some goldfish that stand under the surface, the pipe that takes the overflow to a gully
 const l=rng(1931),z=Z31+.369;G([[11.1,23.2],[10.95,24.6],[13.7,23.3],[13.85,24.8],[11.9,27.7],[13.3,27.9],[11,26.7]]).forEach(([x,y],q)=>{for(let i=0;i<5;i++){const a=l()*6.3,e=.08+.3*l(),s=l.range(.07,.15),c=x+cos(a)*e,d=y+sin(a)*e,u=l()*6.3;k.piece({},()=>k.use('cloth',['#54663c','#5f6f42','#4a5a37','#6d6b40'][i%4],()=>{const m=8,P=j=>{const b=u+.35+j/m*5.6;return [c+cos(b)*s,d+sin(b)*s,z+.004*i+.006*sin(b*2+q)]};for(let j=0;j<m;j++)k.face([[c,d,z+.004*i],P(j),P(j+1)])}))}
  if(q%2)k.piece({},()=>k.use('cloth',q%3?'#ddd0cd':'#d9b3b3',()=>{k.lathe([[.015,0],[.05,.03],[.062,.062]],x+.1,y,z+.012,7);k.lathe([[.03,.02],[.04,.07],[.03,.075],[0,.045]],x+.1,y,z+.012,6)}))})
 G([[12.1,24.1],[11.4,24],[12.4,26.9],[12.8,25.3],[13.4,26.1],[11.6,28.3]]).forEach(([x,y],i)=>k.piece({},()=>k.frame(x,y,z-.002,i*77+20,()=>k.use('cloth',['#b8653a','#c07a4a','#a9543a'][i%3],()=>{k.face([[-.07,0,0],[-.02,-.024,0],[.045,-.02,0],[.075,0,0],[.045,.02,0],[-.02,.024,0]]);k.face([[-.07,0,0],[-.115,.028,0],[-.1,0,0],[-.115,-.028,0]])}))))
 const [ox,oy]=garden(14.72,25.35),[px,py]=garden(15.2,25.35);k.piece({},()=>k.use('iron','#54524c',()=>k.tube([[ox,oy,Z31+.33],[mix(ox,px,.7),mix(oy,py,.7),Z31+.31],[mix(ox,px,.8),mix(oy,py,.8),Z31+.2]],.03,7)));outlet(k,px,py,z31(px,py)-.012,{s:.32,patch:null})
}
// Curved cement parapet by the drive with a frieze of scrolls in relief.
function scrolls31(k){
 const P=even(ARC,.44),W=.2,Q=lengths(ARC),L=Q.at(-1),z=zLawn,H=.66
 k.stained(.4,()=>k.use('stucco','#a9a08e',()=>{for(let i=0;i<P.length-1;i++){const f=p=>[...p,z(...p)],a=f(P[i]),b=f(P[i+1]);k.piece({style:'grow'},()=>{ribbon(k,[a,b],[[W/2+.03,-.25],[W/2+.03,.1],[W/2,.13],[W/2-.02,.13],[W/2-.02,H-.09],[W/2,H-.09],[W/2,H],[-W/2,H],[-W/2,-.25]],{ends:i===0||i===P.length-2});k.use('limewash','#cfc8b6',()=>ribbon(k,[a,b],[[-W/2-.04,H],[W/2+.05,H],[W/2+.06,H+.035],[W/2+.03,H+.075],[-W/2-.03,H+.075],[-W/2-.05,H+.035],[-W/2-.04,H]],{ends:i===0||i===P.length-2}))})}}),.3)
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
const FRONTPERG=G([[21.45,25.78],[22.29,28.4],[23.41,31.99]]),EDGE31=off(PERG,-1.12),BORDER=G([[12.69,15.63],[16.64,17.57],[18.84,19.08],[21.04,20.6],[22.84,21.52],[25.62,22.78],[26.8,23.32]])
const DOTS=G([[23.1,18.85],[25.71,20.66],[28.55,22.13],[31.56,22.9]]),STAR=G([[26.71,13.91],[27.06,12.51],[28.22,11.85],[29.91,13.55],[31.52,15.74],[28.93,14.99],[26.71,13.91]])
// Pots along the walk, read from the photograph (u, v, size); the large one holds a clipped conifer.
const WALKPOTS=[[22.36,20.48,1.5],[22.19,19.55,2.3],[22.07,18.16,1.5],[21.78,16.73,1.5],[21.48,15.38,1.5],[21.43,14.14,1.4],[21.34,13,1.4],[21.2,12.04,1.4],[20.88,10.57,1.4],[20.63,9.04,1.4],[20.38,7.51,1.4]].map(([u,v,s])=>[...garden(u,v),s])
const ARCH=G([[8.97,6.97],[11.22,5.59]]) // feet of the iron arch over the way to the house
function garden31(k){
 turn(k,STAY,(x,y)=>sat((x+22)/14),()=>{scrolls31(k)
  // tall iron standard that carried the bell wire and a lamp by the drive
  k.piece({},()=>k.use('iron','#3a3f3b',()=>{const [x,y]=garden(-4.44,12.55),z=Lz(x,y);k.lathe([[.07,-.1],[.07,.12],[.045,.2],[.03,2.2],[.022,4.6],[.035,4.62],[0,4.7]],x,y,z,8);k.tube([[x,y,z+4.2],[x+.16,y+.12,z+4.42],[x+.42,y+.3,z+4.36]],.014,5);k.lathe([[.14,0],[.05,.09],[.02,.12]],x+.42,y+.3,z+4.24,9)}))
 })
 turn(k,YARDSIDE,(x,y)=>sat((x+16)/34),()=>{basin31(k);kerb(k,G([[-3.29,8.85],[-1.16,8.66],[2.44,10.51]]),Lz,{colour:'#b7ae9b'})
  // raised border along the drive: rough low wall, soil, planting on top
  const Z=(x,y)=>Lz(x,y),r=rng(77),B=even(BORDER,1.05);for(let i=0;i<B.length-1;i++)k.side(...B[i],...B[i+1],0,L=>masonry(k,L,()=>Z(...B[i])-.05,()=>Z(...B[i])+.36+.05*sin(i*2.1),{seed:500+i,h:[.15,.24],w:[.22,.5],rough:.05,back:.05}))
  k.use('ground','#4a3b2c',()=>strip(k,B,[-.02,.35,1.25,1.42],(i,j,x,y)=>Z(x,y)+[.33,.42,.3,.02][j]))
  // pergola over the walk
  const M=even(PERG,3.05),up=2.18,C=(x,y)=>Z(x,y)+up;for(const s of [-1.02,1.02])off(M,s).forEach(([x,y])=>latticePost(k,x,y,Z(x,y)+.04,up+.12))
  k.use('bark','#5f5240',()=>{for(const s of [-1.02,1.02])off(M,s).forEach(([x,y],i)=>{if((i+(s>0))%3===2)return;const z=Z(x,y),a=i*1.7+s,n=k.detail<.6?6:10;k.piece({},()=>{k.tube(Array.from({length:n+1},(_,j)=>{const t=j/n,b=a+t*(5.2+i%3),q=.17+.05*sin(t*9+i)+.08*(1-t)**6;return [x+cos(b)*q,y+sin(b)*q,z-.05+t*(up+.05)]}),.017+.006*(i%2),5);if(i%2)k.tube(Array.from({length:n+1},(_,j)=>{const t=j/n,b=a+2.6-t*4.4,q=.165+.04*sin(t*7);return [x+cos(b)*q,y+sin(b)*q,z-.05+t*up]}),.011,4)})})})
  k.use('iron','#c9c6b9',()=>{for(const s of [-1.02,1.02])for(let i=0,R=off(M,s);i<R.length-1;i++)k.piece({},()=>{for(const h of [.95,up+.04])k.tube([R[i],R[i+1]].map(p=>[...p,C(...p)-up+h]),.016,5)})})
  turn(k,FIRST,()=>.9,()=>canopy(k,PERG,2.55,C,.85,3)) // the green roofs go together with their leaves, or they would stand there bald
  const F=even(FRONTPERG,3.1),D=(x,y)=>Z(x,y)+1.82;for(const s of [-1.05,1.05])off(F,s).forEach(([x,y])=>latticePost(k,x,y,Z(x,y),1.96));turn(k,FIRST,()=>.9,()=>canopy(k,FRONTPERG,2.3,D,.66,9))
  // walk of cement slabs, its joints, stone edge on the bed side and tile edge on the lawn side
  k.use('limewash','#c9c1ae',()=>{const Q=even(PERG,1.02),R=[off(Q,-1.0),off(Q,0),off(Q,1.0)];for(let i=0;i<Q.length-1;i++)for(const s of [0,1])k.piece({},()=>{const m=t=>(a,b)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)],e=(p,q)=>[mix(p[0],q[0],.012),mix(p[1],q[1],.012)],A=R[s][i],B=R[s][i+1],c=R[s+1][i+1],d=R[s+1][i],o=[[A,c],[B,d],[c,A],[d,B]].map(([p,q])=>{const v=e(p,q);return [...v,Z(...v)+.035]});k.face(o,{tint:shade('#c9c1ae',.82+r()*.3)})})})
  k.use('stucco','#9d9584',()=>cope(k,off(PERG,1.12).map(p=>[...p,Z(...p)-.04]),[[-.09,-.1],[.09,-.1],[.09,.14],[.06,.17],[-.06,.17],[-.09,.14],[-.09,-.1]],1.5))
  k.use('stucco','#a79f8d',()=>cope(k,EDGE31.map(p=>[...p,Z(...p)]),[[-.09,-.05],[.09,-.05],[.08,.035],[-.08,.035],[-.09,-.05]],1.5));for(const [L,s] of [[EDGE31,41],[DOTS,42],[STAR,43]])edgeTiles(k,L,Z,{seed:s,pitch:.29,w:.13,h:.12,colour:'#5d4b3f'})
  WALKPOTS.forEach(([x,y,s],i)=>k.piece({},()=>pot(k,x,y,Z(x,y)+(i<2?.03:.02),s,i===1?4:i)))
  // bed beside the pergola
  bed(k,G([[20.08,19.92],[19.38,16.63],[18.58,10.58],[17.72,5.94],[16.72,6.18],[17.35,11.16],[18.23,16.86],[19.09,19.87]]),Z,{h:.16,edging:null,seed:14})
  // iron arch over the garden way, creeper grown over it
  k.use('iron','#33403a',()=>{const [a,b]=ARCH;k.side(b[0],b[1],a[0],a[1],Z(...a),L=>{const A=(y,s)=>Array.from({length:15},(_,i)=>{const t=i/14,h=1.25;return t<.25?[L/2-(L/2-.03)*s,y,h*t/.25]:t>.75?[L/2+(L/2-.03)*s,y,h*(1-t)/.25]:(()=>{const q=PI-(t-.25)/.5*PI;return [L/2+cos(q)*(L/2-.03)*s,y,h+sin(q)*.98*s]})()});for(const y of [-.32,.32])for(const s of [1,.86])k.piece({},()=>k.tube(A(y,s),.013,5));const p=A(-.32,1),q=A(.32,1),p2=A(-.32,.86);for(let i=0;i<15;i++){k.piece({},()=>k.tube([p[i],q[i]],.009,4));k.piece({},()=>k.tube([p[i],p2[i]],.008,4))}})})
  // water for the beds, what the gardener has with him, labels
  {const at=(u,v)=>[...garden(u,v),Z(...garden(u,v))];standpipe(k,...at(4.75,29.2),200);hose(k,G([[4.9,28.7],[5.4,27.9],[6.7,27.6],[7.3,26.4]]),Z);can(k,...at(5.5,29.5),30);can(k,...at(15.6,24.2),210);barrow(k,...at(24.5,20.1),70,{load:'#5a5b3b'});rake(k,...at(26.9,19.6),120);tagsAt(k,G([[28.1,12.6],[29.7,14.4],[30.3,15],[18.9,11.2],[18.5,8.4],[19.5,17.6]]),(x,y)=>Z(x,y)+.03);tagsAt(k,off(BORDER,.55).slice(1,-1),(x,y)=>Z(x,y)+.36);staging(k,...at(11.2,2.55),46.6+0,{L:2.2,rows:2,n:5,s:1.1})}
  bench(k,...garden(25.03,2.15),Z(...garden(25.03,2.15)),29,{L:1.8,wood:'#d9d5c9',iron:'#d4d1c6'})
 })
}
// ---------------------------------------------------------------- the yard of the Central Block, dug out in 1931
// Retaining walls and finish are staged alike: KEEP stays until the 1980s, PASS goes when the forecourt of the 1950s is made.
const KEEP=[.01,.36],PASS=[.52,.9]
// Wall between the yard and the old garden: from where the white drive leaves the yard round to the corner behind the ward block.
const CWALL=off([[4.1,-19.4],[2.2,-14.55],[1.2,-12],[.15,-8.2],[-.45,-6],[-1,-4],[4.2,1.21]],-.12) // [3]-[4] is the gap for the steps
const RWALL=off([[41.4,-36.02],[42.5,-20],[42.5,-18.6]],-.12),BWALL=off([[19.2,1.2],[42.5,1.2]],-.12)
const COURTSTEPS={at:[-.15,-7.1],w:2.0,n:9} // from the yard up to the second house
// Long beds with a pale edge between the white drive and the street wall, as in the view across the racecourse of 1932-33.
const AXES33=[[[-10.5,-38.4],[3.4,-33.4],3.7,22],[[-3.4,-44.6],[8.4,-37.4],3.1,20],[[-16.4,-43.2],[-6.6,-45.2],2.3,16]],BEDS33=AXES33.map(a=>lens(...a))
// Places in rows along the beds: [x, y, row from the middle, number in the row]
const rows33=(i,d,step)=>{const [a,b,w]=AXES33[i],[ux,uy]=unit(a,b),L=hypot(b[0]-a[0],b[1]-a[1]),O=[];for(let q=-floor(w/2/d);q<=floor(w/2/d);q++)for(let s=step*(q&1?.5:.9),n=0;s<L;s+=step,n++){const x=a[0]+ux*s-uy*q*d,y=a[1]+uy*s+ux*q*d;if(inside(BEDS33[i],x,y)&&edge(BEDS33[i],x,y)>.26)O.push([x,y,q,n])}return O}
// Strip of render on the garden side of a low wall, from below the ground up to its coping.
// Top of a wall that follows the ground: straight from joint to joint of its coping, len apart, so that no gap opens between the two.
const ridge=(P,len,T)=>{const Q=even(P,len).map(p=>[...p,T(...p)]);return (x,y)=>{let m=1e9,z=0;for(let i=1;i<Q.length;i++){const [a,b,c]=Q[i-1],[d,e,f]=Q[i],u=d-a,v=e-b,t=sat(((x-a)*u+(y-b)*v)/(u*u+v*v)),w=hypot(a+u*t-x,b+v*t-y);if(w<m){m=w;z=mix(c,f,t)}}return z}}
const backOf=(k,P,hi,t,low=.5)=>k.use('stucco','#a39b8b',()=>{const Q=even(P,1.9),R=off(Q,t),z=Q.map(p=>hi(...p));for(let i=0;i<Q.length-1;i++)k.piece({style:'grow'},()=>k.face([[...R[i+1],z[i+1]-low],[...R[i],z[i]-low],[...R[i],z[i]+.02],[...R[i+1],z[i+1]+.02]]))})
function yardWalls(k){
 const rise=(z,b=6.6)=>sat((z-b)/7),born=B=>(x,y,z)=>mix(...B,rise(z)),lv2=(x,y)=>{const [z]=PLAN[2](x,y);return z===zPit?FLOOR:z(x,y)},big={h:[.4,.56],w:[.55,1.3],wild:.16,rough:.026}
 // garden wall of the court; it runs out where the lawn falls to the yard as a bank
 const side=(P,f)=>{for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],[dx,dy]=unit(a,b),L=hypot(b[0]-a[0],b[1]-a[1]),e=min(.45,L/2),lv=s=>(x,y)=>{const t=(x-a[0])*dx+(y-a[1])*dy,q=min(max(t,e),L-e)-t;return lv2(x+dx*q+s*dy*.3,y+dy*q-s*dx*.3)};f([a,b],lv(1),lv(-1),i)}} // read a little before the corners, where the levels change over
 side(CWALL,(P,out,ins,i)=>{const gap=i===3,hi=ridge(P,1.9,(x,y)=>ins(x,y)+(gap?-.06:.16));wallAlong(k,P,out,gap?hi:(x,y)=>hi(x,y)+.05,{...big,seed:600+i,born:born(KEEP)})
  if(!i||i===2||i===4)turn(k,KEEP,()=>.9,()=>k.piece({},()=>k.use('stucco','#a39b8b',()=>{const e=P[i===2?1:0],[dx,dy]=unit(...P),f=[e[0]-dy*.36,e[1]+dx*.36],[a,b]=i===2?[e,f]:[f,e],z=hi(...e);k.face([[...a,z-.8],[...b,z-.8],[...b,z+.02],[...a,z+.02]])}))) // its open ends, at the lawn and beside the steps
  if(!gap)turn(k,KEEP,()=>.93,()=>k.fine(()=>k.side(...P[0],...P[1],0,L=>{for(let x=.9;x<L-.5;x+=2.2)if(hi(mix(P[0][0],P[1][0],x/L),mix(P[0][1],P[1][1],x/L))>FLOOR+.8)k.piece({},()=>weep(k,x,FLOOR+.42))})));
  if(!gap)turn(k,KEEP,()=>.9,()=>{const A=even(P,1.9).map(p=>[...p,hi(...p)]);backOf(k,P,hi,.36);
   A.slice(1).forEach((b,j)=>{const a=A[j],u=out(a[0],a[1]),v=out(b[0],b[1]),[dx,dy]=unit(a,b);if(min(a[2]-u,b[2]-v)<.6)k.piece({},()=>k.use('stucco','#a39b8b',()=>k.face([[a[0]-dy*.04,a[1]+dx*.04,u-.4],[b[0]-dy*.04,b[1]+dx*.04,v-.4],[b[0]-dy*.04,b[1]+dx*.04,b[2]+.02],[a[0]-dy*.04,a[1]+dx*.04,a[2]+.02]])))}) // where it is too low for stones
   k.use('stucco','#b7ae9c',()=>cope(k,A.map(p=>[p[0],p[1],p[2]+i%2*.006]),COPE(.38),1.9));
   if(i>0)k.use('iron','#39413d',()=>{const o=off(P,.17),q=even(o,1.55);k.piece({},()=>{for(const h of [.42,.8])k.tube(o.map(p=>[...p,hi(...p)+.12+h]),.016,5)});for(const p of q)k.piece({},()=>k.cylinder(p[0],p[1],hi(...p)+.1,hi(...p)+.95,.018,.018,6))})})})
 // rear of the yard: the slope is held where it is higher than the yard, beside and behind the ward block
 side(BWALL,(Q,out,ins)=>{const up=ridge(Q,2.4,(x,y)=>max(FLOOR+.1,ins(x,y))+.15);wallAlong(k,even(Q,7.8),()=>FLOOR,(x,y)=>up(x,y)+.05,{...big,h:[.44,.62],w:[.6,1.5],seed:620,born:born(KEEP)});turn(k,KEEP,()=>.92,()=>backOf(k,Q,up,.4));turn(k,KEEP,()=>.92,()=>k.use('stucco','#aaa190',()=>cope(k,even(Q,2.4).map(p=>[...p,up(...p)]),COPE(.42),9)))})
 // the right side: above the wooded slope as far as the hill lies lower than the yard, then below the hill
 const R2=[[42.38,-8.9],[42.38,-18.6]],up2=ridge(R2,2.4,(x,y)=>max(FLOOR+.1,hillside(x+.5,y)+.15))
 side(RWALL,(Q,out,ins,i)=>{wallAlong(k,Q,(x,y)=>min(out(x,y),FLOOR),()=>FLOOR-.06,{...big,seed:640+i,born:(x,y,z)=>mix(...PASS,sat((z-1.5)/6))});turn(k,PASS,()=>.9,()=>{k.use('stucco','#b7ae9c',()=>cope(k,even(Q,2.4).map(p=>[...p,FLOOR-.06-i%2*.006]),COPE(.42),9));k.use('iron','#39413d',()=>{const o=off(Q,.2);for(const h of [.45,.92])k.piece({},()=>k.tube(o.map(p=>[...p,FLOOR+.05+h]),.018,5));for(const p of even(o,1.8))k.piece({},()=>k.cylinder(p[0],p[1],FLOOR,FLOOR+1.0,.02,.02,6))})})})
 wallAlong(k,R2,()=>FLOOR,(x,y)=>up2(x,y)+.05,{...big,h:[.44,.62],seed:650,born:born(PASS)});turn(k,PASS,()=>.92,()=>backOf(k,R2,up2,.4));turn(k,PASS,()=>.92,()=>k.use('stucco','#aaa190',()=>cope(k,even(R2,2.4).map(p=>[...p,up2(...p)]),COPE(.42),9)))
 // steps between garden and court, with cheeks
 turn(k,KEEP,()=>.95,()=>{const {at,w,n}=COURTSTEPS,d=unit([-1,-4],[1.2,-12]),top=zFall(at[0]-.4,at[1])+.03,z0=zCourt32(),h=(top-z0)/n,r=rng(8);k.frame(at[0],at[1],0,atan2(-d[1],-d[0])*DEG,()=>{ // x along the wall toward the house, -y out into the court
   for(let i=0;i<n;i++){const z=top-i*h,y=-.12-i*.3;k.piece({style:'grow'},()=>k.use('concrete','#aea697',()=>{tread(k,-w/2,w/2,y-.325,y+.05,z,.05,.007+.009*r());k.box(-w/2,y-.3,z-h-.02,w/2,y,z-.045,'kt')}))}
   k.piece({},()=>k.use('concrete','#aea697',()=>k.box(-w/2,-.065,top-.3,w/2,.55,top,'')))
   const run=n*.3,L=[[-w/2-.26,-w/2],[w/2,w/2+.26]];for(const [p,q] of L)k.piece({style:'grow'},()=>k.use('stucco','#b7ae9c',()=>{const Y=-.12-run-.12,t=z=>z+.2;for(const [x,s] of [[p,-1],[q,1]]){const f=[[x,.1,z0-.4],[x,Y,z0-.4],[x,Y,t(z0+.02)],[x,-.3,t(top)],[x,.1,t(top)]];k.face(s<0?f:f.reverse())}k.face([[p,Y,z0-.4],[q,Y,z0-.4],[q,Y,t(z0+.02)],[p,Y,t(z0+.02)]]);k.face([[p,Y,t(z0+.02)],[q,Y,t(z0+.02)],[q,-.3,t(top)],[p,-.3,t(top)]]);k.face([[p,-.3,t(top)],[q,-.3,t(top)],[q,.1,t(top)],[p,.1,t(top)]])}))
   for(const x of [-w/2-.13,w/2+.13])k.piece({},()=>{k.use('stucco','#b7ae9c',()=>k.box(x-.17,-.12-run-.4,z0-.3,x+.17,-.12-run-.06,z0+.42));pot(k,x,-.12-run-.23,z0+.42,1.25,x>0?1:0)})
  })})
}
// Paths, kerbs, lamps and seats in the yard.
function yardFinish(k){
 const Z=zCourt32,half=(P,a,b)=>P.slice(a,b),W=off(LINE32,-1.17),V=off(LINE32,1.17),kb={w:.12,h:.1,colour:'#b9b0a0'}
 turn(k,KEEP,(x,y)=>sat((y+40)/30),()=>{const o=k.auto,sod=(x,y)=>PLAN[3](x,y)[1]===S.lawn,idle=(x,y)=>{let n=0;for(let i=0;i<8;i++)n+=sod(x+.3*cos(i*PI/4),y+.3*sin(i*PI/4));return n%8===0} // an edge with grass, or with none, on both sides in the fifties has lost its use
  const edged=k.auto=(x,y,z)=>inside(COURT60,x,y)||edge(COURT60,x,y)<.35||idle(x,y)?mix(...PASS,.4):o(x,y,z)
  kerb(k,[...half(W,12,19),[9.85,-25.35]],()=>FLOOR+.03,{...kb,nose:'ab'});kerb(k,half(V,12,19),()=>FLOOR+.03,{...kb,nose:'ab'})
  // pale edges of the white drive
  const we={w:.13,h:.1,colour:'#d9d3c5',mat:'limewash'},side=s=>LINE33.map((p,i)=>off(LINE33,s*(WIDE[i]+.05))[i]);kerb(k,[from(4.7,1.7),...side(1)],zFall,{...we,nose:'a'});kerb(k,[from(4.7,-1.7),...side(-1),...G([[9.36,9.55],[8.15,7.75],[6.6,5.25]])],zFall,{...we,nose:'ab'});k.auto=o
  // two pots on plinths at the entrance, not yet there in the photograph of the opening day; a seat under the garden wall
  for(const s of [-1.95,1.95]){const [x,y]=from(4.55,s);k.piece({birth:.995},()=>k.frame(x,y,FLOOR,63,()=>{k.use('limewash',PALE,()=>pier(k,0,0,0,.62,.44));pot(k,0,0,.62,1.7,s>0?3:4)}))}
  standpipe(k,...from(.1,5.3),FLOOR+.02,-63.5);hose(k,[from(.75,5.3),from(1.3,5.9),from(2.3,6.1),from(2.7,7.2)],()=>FLOOR+.03);can(k,...from(.95,4.6),FLOOR+.03,150)
  {const a=off(LINE32,1.4),b=off(LINE32,-1.4);k.auto=edged;for(const [x,y] of [a[13],b[17],a[20]])outlet(k,x,y,FLOOR+.03,{s:.3,patch:null});k.auto=o;cover(k,...LINE32[18],FLOOR+.058,20);cover(k,...LINE32[11],FLOOR+.058,0,{square:.5})}
  bench(k,2.75,-13.9,FLOOR+.03,-69+180);bench(k,7.1,-29.4,FLOOR+.03,96);lampAt(k,gasLamp(k,8.6,-31.2,FLOOR,{foot:.3}),.95,10,3.5)
 })
 turn(k,PASS,(x,y)=>.15+.8*sat((y+36)/38),()=>workYard(k))
 turn(k,PASS,(x)=>sat((x-10)/16),()=>{
  kerb(k,[[25.6,-37.95],[16.2,-37.45],[14.3,-36.6]],()=>FLOOR+.03,kb);kerb(k,[[26.1,-41.5],[24.2,-40.05],[16.2,-39.75],[12.6,-38.4]],()=>FLOOR+.01,kb)
  for(const P of BEDS33){kerb(k,[...P,P[0]],zFall,{w:.13,h:.1,colour:'#d2ccbd',mat:'limewash',d:.75});bed(k,P,zFall,{h:.13,edging:null,seed:33})}
  AXES33.forEach((a,i)=>{const R=rows33(i,.62,.66).filter(q=>!q[2]);canes(k,R.filter((_,n)=>n%2),(x,y)=>zFall(x,y)+.1,.85);tagsAt(k,R.filter((_,n)=>n%5===2).map(([x,y])=>[x+.2,y-.3]),(x,y)=>zFall(x,y)+.12)})
  bed(k,circle(20,-37.0,.62,12,.42),()=>FLOOR,{seed:51});lampAt(k,gasLamp(k,14.6,-40.7,zFall(14.6,-40.7),{foot:.35}),.95,10,2.55);lampAt(k,gasLamp(k,29.2,-41.9,zFall(29.2,-41.9),{foot:.35}),.95,10,2.55)
  // service gate and fence that close the working yard beside the block
  k.side(25.1,-36.0,33.2,-36.0,FLOOR,L=>{k.use('timber','#59664f',()=>{for(let i=0;i<=5;i++)k.piece({},()=>k.box(L*i/5-.05,-.05,-.3,L*i/5+.05,.05,1.75));for(const h of [.35,1.5])k.piece({},()=>k.box(0,-.01,h,L,.045,h+.08,''));const n=round(L/.13);for(let i=0;i<n;i++)k.piece({},()=>k.box(L*i/n+.008,-.035,.08,L*(i+1)/n-.008,-.012,1.66+.03*(i%2),''))})})
 })
}
// The working yard behind the fence, 1932 until the South Wing took its place. No photograph shows it; what stands here is what such a yard was for:
// a drain along the walls, a trough to do the washing, lines to air blankets, coal for the kitchen, ash bins, a handcart, and what the builders left.
function workYard(k){
 const lv=()=>FLOOR,Z=FLOOR+.004,r=rng(1933),low=k.detail<.6,N=low?9:16,on=(x,y,deg,fn,z=Z)=>k.piece({pivot:[x,y,z]},()=>k.frame(x,y,z,deg,fn))
 gutterChannel(k,[[18.2,.62],[41.72,.62],[41.72,-18.8],[40.72,-35.1]],{z:Z,w:.26,h:.05,colour:'#948e82',bed:'#4d4b45'});outlet(k,41.72,.62,FLOOR+.05,{s:.34,patch:null});outlet(k,40.72,-35.1,FLOOR+.05,{s:.34,patch:null})
 // trough with two taps on the wall, basins, a basket of washing, big glazed jars
 on(24.4,.18,0,()=>{k.use('concrete','#a59f92',()=>{const a=1.7,b=.36;k.box(-a,-b,0,a,-b+.09,.72);k.box(-a,b-.09,0,a,b,.72);for(const x of [-a,-.04,a-.09])k.box(x,-b+.09,0,x+.09,b-.09,.72);k.face([[-a+.09,-b+.09,.3],[a-.09,-b+.09,.3],[a-.09,b-.09,.3],[-a+.09,b-.09,.3]])});k.use('skin','#59635f',()=>k.face([[-1.61,-.27,.5],[-.04,-.27,.5],[-.04,.27,.5],[-1.61,.27,.5]]))})
 k.piece({},()=>k.frame(24.4,1.06,FLOOR,0,()=>{for(const x of [-.85,.8])tap(k,x,1.08);k.use('iron','#77776f',()=>{k.tube([[-.85,-.03,1.1],[-.85,-.03,1.34],[.8,-.03,1.34],[.8,-.03,1.1]],.013,5);k.tube([[.8,-.03,1.34],[2.5,-.03,1.34],[2.5,-.03,0]],.013,5)})}))
 for(const [x,y,q,c] of [[22.9,-.72,.31,'#d8d5cb'],[25.7,-.8,.27,'#c9ccc8'],[23.6,-1.1,.24,'#d2cdc0']])on(x,y,r()*360,()=>k.use('skin',c,()=>k.lathe([[q*.76,0],[q*1.03,.13],[q,.14],[q*.97,.13],[q*.72,.012],[0,.012]],0,0,0,N)))
 on(26.5,-.35,18,()=>{k.use('bamboo','#a58d5e',()=>k.lathe([[.27,0],[.35,.28],[.36,.3],[.335,.3],[.25,.03],[0,.03]],0,0,0,N));k.use('cloth','#dcd8cd',()=>k.lathe([[.335,.27],[.3,.36],[.17,.43],[0,.45]],.01,.02,0,N))})
 for(const [x,y,q] of [[20.1,.02,1],[20.95,.06,.9],[21.7,-.02,1.05]])on(x,y,0,()=>{k.use('skin','#5d4632',()=>k.lathe([[.2*q,0],[.33*q,.22*q],[.37*q,.45*q],[.3*q,.66*q],[.31*q,.7*q],[.27*q,.7*q],[.26*q,.6*q]],0,0,0,N));if(q!==.9)k.use('timber','#8c7c62',()=>k.lathe([[.34*q,.7*q],[.34*q,.73*q],[0,.73*q]],0,0,0,N))})
 // lines with blankets and drawsheets, in the part the sun reaches before noon
 for(const [i,n] of [5,6,4].entries())washLine(k,[30.7+i*.2,-20.9-i*2.6,Z],[38.6+i*.12,-20.6-i*2.6,Z],{sheets:n,h:2.02,post:'#6d6454',colours:i===1?['#7f3d35','#7c4a3c','#8a8478','#6c7276']:['#d9d6cb','#cfcabd','#d6cfbd','#7f3d35'],arm:.62})
 on(30.1,-23.1,70,()=>{k.use('bamboo','#a58d5e',()=>k.lathe([[.27,0],[.36,.28],[.37,.3],[.345,.3],[.25,.03],[0,.03]],0,0,0,N));k.use('cloth','#7f3d35',()=>k.lathe([[.34,.26],[.28,.34],[.12,.38],[0,.38]],0,0,0,N))})
 // coal store: three low walls, a lean-to of old iron sheets on two posts, the heap, a shovel, sacks
 {const x0=36.9,x1=41.2,y0=-2.5,y1=.2,wall=(a,b,c,d,h)=>k.piece({},()=>{k.use('stucco','#a39a89',()=>k.box(a,b,FLOOR-.05,c,d,FLOOR+h));k.use('stucco','#8f8778',()=>k.box(a-.03,b-.03,FLOOR+h,c+.03,d+.03,FLOOR+h+.05))});wall(x0,y1-.22,x1,y1,1.62);wall(x0,y0,x0+.22,y1-.22,1.05);wall(x1-.22,y0,x1,y1-.22,1.05);wall(x0+2.3,y0+.7,x0+2.46,y1-.22,1.05)
  heap(k,x0+1.22,y0+1.42,lv,1.12,.78,31,'#1b1a19');heap(k,x0+3.3,y0+1.5,lv,.9,.46,37,'#1d1b1a');k.fine(()=>k.use('ground','#1e1d1c',()=>crumbs(k,110,q=>{const a=q()*6.3,e=q()*q()*1.9;return [x0+1.5+cos(a)*(.7+e),y0+.35+sin(a)*(.4+e*.8),FLOOR+.012]},61,[.02,.075])),.4)
  k.use('timber','#6f6453',()=>{for(const x of [x0+.3,x0+2.38,x1-.3])k.piece({},()=>k.box(x-.045,y0+.72,FLOOR,x+.045,y0+.81,FLOOR+1.93));k.piece({},()=>k.box(x0-.05,y0+.7,FLOOR+1.9,x1+.05,y0+.82,FLOOR+1.99))})
  for(let i=0;i<6;i++)k.piece({},()=>{const a=x0-.12+i*.745,b=a+.79,h=i%2*.012,t=['#77695b','#84705d','#6e655b','#8b7a66','#75685e','#80705f'][i],y=y0+.4,n=low?4:9;k.use('rust',t,()=>{for(let j=0;j<n;j++){const u=mix(a,b,j/n),v=mix(a,b,(j+1)/n),q=j%2*.022,w=(j+1)%2*.022,z0=FLOOR+1.93+h,z1=FLOOR+2.22+h;k.face([[u,y,z0+q],[v,y,z0+w],[v,y1+.1,z1+w],[u,y1+.1,z1+q]]);k.face([[v,y,z0+w-.006],[u,y,z0+q-.006],[u,y1+.1,z1+q-.006],[v,y1+.1,z1+w-.006]])}})})
  spade(k,x0+2.02,y0+.62,FLOOR+.24,250,{tilt:21});for(const [x,y,a] of [[x0-.55,y0+1.9,12],[x0-.62,y0+1.3,-24]])on(x,y,a,()=>k.use('cloth','#8d7d60',()=>k.lathe([[.0,.0],[.25,.02],[.29,.22],[.24,.5],[.1,.6],[.14,.68],[0,.66]],0,0,0,low?7:11)))}
 // ash bins of zinc along the wall, one with its lid beside it
 for(const [i,x] of [30.5,31.2,31.95].entries())on(x,.04+i%2*.05,i*70,()=>k.use('satin','#8d918d',()=>{k.lathe([[.22,0],[.245,.6],[.262,.605],[.262,.63],[.24,.63],[.215,.05],[0,.05]],0,0,0,N);for(const h of [.14,.42])k.lathe([[.226+h*.034,h],[.24+h*.034,h+.012],[.23+h*.034,h+.024]],0,0,0,N);for(const e of [-1,1])k.tube([[e*.24,-.06,.5],[e*.29,-.05,.46],[e*.29,.05,.46],[e*.24,.06,.5]],.007,4);const Lid=()=>{k.lathe([[.272,-.03],[.274,0],[.2,.035],[0,.05]],0,0,0,N);k.tube([[-.06,0,.04],[-.05,0,.085],[.05,0,.085],[.06,0,.04]],.007,4)};if(i===1)k.frame(.52,-.2,.03,0,Lid);else k.frame(0,0,.63,0,Lid)}))
 // handcart: a deck of boards between two shafts on spoked wheels, resting on them
 on(27.3,-31.4,63,()=>k.frame(0,0,0,0,()=>{const wood='#7d6c54',R=.43;k.use('timber',wood,()=>{for(let i=0;i<6;i++)k.box(-.95,-.45+i*.15,.505,.85,-.45+i*.15+.137,.535,'');for(const e of [-.45,.39])k.box(-1,e,.44,2.05,e+.06,.505,'');for(const x of [-.9,-.1,.75])k.box(x,-.45,.4,x+.07,.45,.44,'');k.box(1.98,-.45,.45,2.04,.45,.5,'')
   for(const e of [-.56,.56]){k.tube(Array.from({length:N+1},(_,i)=>{const a=i/N*2*PI;return [cos(a)*R*.93-.05,e,sin(a)*R*.93+R]}),.032,5);for(let i=0;i<8;i++){const a=i*PI/4+.2;k.tube([[-.05,e,R],[cos(a)*R*.92-.05,e,sin(a)*R*.92+R]],.015,4)}k.frame(-.05,e,R,0,()=>k.box(-.06,-.05,-.06,.06,.05,.06,''))}});k.use('iron','#4f4c47',()=>{k.tube([[-.05,-.62,R],[-.05,.62,R]],.02,6);for(const e of [-.56,.56])k.tube(Array.from({length:N+1},(_,i)=>{const a=i/N*2*PI;return [cos(a)*R*1.005-.05,e,sin(a)*R*1.005+R]}),.013,4)});k.use('timber','#6d5e49',()=>k.box(1.7,-.03,0,1.76,.03,.45,''));k.use('cloth','#8d7d60',()=>k.lathe([[0,.0],[.27,.02],[.3,.16],[.2,.27],[0,.29]],-.35,.06,.535,low?7:11))}))
 // left by the builders: sand, a stack of bricks, boards, a bamboo ladder against the wall
 heap(k,38.4,-31.6,lv,1.25,.46,43,'#a3916f');k.piece({},()=>k.frame(36.2,-34.2,Z,4,()=>k.use('rooftile','#8d5f49',()=>{for(let j=0;j<7;j++)for(let i=0;i<9-(j>4?j-3:0);i++)k.one(()=>k.box(i*.118+(j%2)*.012,-.24+.01*((i*7+j)%3),j*.075,i*.118+.106,.24,j*.075+.069,''))})))
 for(let i=0;i<5;i++)on(33.9+.02*i,.36-(i%2)*.02,1-i*.4,()=>k.use('timber',['#8f8069','#857660','#998b73'][i%3],()=>k.box(-1.6+.13*i,-.12,0,1.6-.08*i,.11,.036,'')),Z+.06+i*.04);for(const x of [32.8,35])k.piece({},()=>k.use('timber','#7b6d57',()=>k.box(x-.04,.2,FLOOR,x+.04,.52,FLOOR+.064)))
 k.piece({},()=>k.use('bamboo','#a48c5a',()=>{const p=(s,t)=>[28.1+s*(.2-.03*t),mix(-.12,.99,t),FLOOR+3.1*t];for(const s of [-1,1])k.tube([p(s,0),p(s,.5),p(s,1.02)],.026,6);for(let i=1;i<9;i++)k.tube([p(-1.18,i/9),p(1.18,i/9)],.016,5)}))
}
// The yard just before and at the opening in 1932: the earth is raked, but its last heaps, the planks and the gardener's lines are still there.
function works32(k){
 const Z=()=>FLOOR+.03,r=rng(320),lies=(x,y,z,deg,L)=>k.piece({},()=>k.frame(x,y,z,deg,()=>k.use('timber',['#8f8069','#857660','#998b73'][floor(r()*3)],()=>k.box(-L/2,-.115,0,L/2,.115,.034,''))))
 const L=(x,y)=>level(x,y,2);heap(k,1.2,-31.4,L,1.5,.46,3);heap(k,2.6,-30.5,L,.75,.26,8);spade(k,1.9,-31.1,L(1.9,-31.1)+.3,200,{tilt:17});barrow(k,3.9,-30.2,L(3.9,-30.2),115);rake(k,3.3,-28.3,L(3.3,-28.3),35)
 for(let i=0;i<7;i++)lies(13.2+(i%3)*.12-.01*i,-31.15+(i%3)*.24+.03*sin(i*2),FLOOR+.1+floor(i/3)*.036,63.5+90+(r()-.5)*3,2.5-.25*(i%2));for(const s of [-1,1])k.piece({},()=>k.frame(13.3+s*.74,-30.93-s*.37,FLOOR,63.5,()=>k.use('timber','#7b6d57',()=>k.box(-.05,-.45,0,.05,.45,.1))))
 for(const [x,y,q,w] of [[6.2,-26.4,63,3],[5.1,-28.6,66,2.6]])lies(x,y,L(x,y)+.01,q,w)
 pegs(k,[from(3.6,-7.6),from(3.6,-2.4)],Z);pegs(k,[from(3.6,2.5),from(3.6,8.4),[14.9,-35.2]],Z);pegs(k,[[2.4,-22.8],[5.1,-28],[8.4,-34.4],[11.4,-37]],Z)
 k.fine(()=>{k.use('ground','#5b4d3f',()=>crumbs(k,90,q=>{const a=q()*6.3,e=1.2+1.3*q()*q(),x=1.7+cos(a)*e*1.25,y=-31.1+sin(a)*e;return [x,y,L(x,y)]},12,[.02,.06]));k.use('concrete','#8f897c',()=>crumbs(k,60,q=>{const s=-8.5+17*q();return abs(s)<2?null:[...from(2.2+1.3*q(),s),FLOOR+.028]},13,[.015,.045]))},.5)
 // flats of seedlings waiting beside the heap to be set out
 for(const [x,y,q] of [[2.9,-32.7,28],[3.55,-32.35,20],[.1,-29.7,31]])k.piece({},()=>k.frame(x,y,L(x,y)+.01,q,()=>{k.use('timber','#94866c',()=>{for(const [a,b,c,d] of [[-.3,-.2,.3,-.185],[-.3,.185,.3,.2],[-.3,-.185,-.285,.185],[.285,-.185,.3,.185]])k.box(a,b,0,c,d,.09)});k.use('ground','#4b4035',()=>k.face([[-.285,-.185,.07],[.285,-.185,.07],[.285,.185,.07],[-.285,.185,.07]]));k.fine(()=>k.use('cloth','#5f7340',()=>{for(let i=0;i<24;i++){const a=-.24+.096*(i%6),b=-.14+.093*floor(i/6),h=.05+.03*r(),c=r()*3;for(const e of [0,1.6])k.face([[a-.02*cos(c+e),b-.02*sin(c+e),.07+h],[a,b,.07],[a+.02*cos(c+e),b+.02*sin(c+e),.07+h]]),k.face([[a+.02*cos(c+e),b+.02*sin(c+e),.07+h],[a,b,.07],[a-.02*cos(c+e),b-.02*sin(c+e),.07+h]])}}),.5)}))
}
// ---------------------------------------------------------------- walls that hold the hill behind the forecourt (1950s) and behind the tower (1990s)
function hillWalls(k){
 rearYard(k);rearCorner(k)
 const DB=off([[42.5,-9],[45,-9],[62.6,-9.6],[77.9,-12]],-.14),DS2=off([[77.9,-12.1],[77.9,-47.6]],-.14),AL=off([[-42.6,-8.0],[-25.5,9.1]],-.14),lev=()=>FLOOR,up=(d)=>(x,y)=>max(FLOOR+.12,hillside(x,y+d)+.2)
 for(const [P,B,s,o] of [[DB,[.01,.45],700,{}],[DS2,[.01,.45],720,{}],[AL,[.52,.93],740,{h:[.62,.82],w:[1,2.1]}]]){
  const T=ridge(P,2.4,(x,y)=>s===720?max(FLOOR+.12,hillside(x+.4,y)+.2):up(.5)(x,y)),low=(x,y)=>s===740?ground(x,y,4)-.3:FLOOR
  wallAlong(k,even(P,6),low,(x,y)=>T(x,y)+.05,{h:[.42,.6],w:[.6,1.5],wild:.1,rough:.022,joint:'#8f887a',tones:['#938b7d','#8a8274','#9c9486','#857d6f'],...o,seed:s,born:(x,y,z)=>mix(...B,sat((z-7)/8))})
  turn(k,B,()=>.92,()=>{backOf(k,P,T,.38);k.use('stucco','#a9a192',()=>cope(k,even(P,2.4).map(p=>[...p,T(...p)]),COPE(.4),9));k.use('steel','#8b8f8c',()=>{const o=off(even(P,2.4),.2);for(let i=0;i<o.length-1;i++)k.piece({},()=>{for(const h of [.5,1.0])k.tube([o[i],o[i+1]].map(p=>[...p,T(...p)+h]),.02,5);for(const q of i<o.length-2?[o[i]]:[o[i],o[i+1]])k.cylinder(q[0],q[1],T(...q),T(...q)+1.02,.022,.022,6)})})})
 }
 // outer face of the forecourt towards the temple, down to the slope
 {const O=[[78.06,-48.68],[78.02,-17.2]],B=[.01,.45];for(const [P,seed] of [[even(O,6),760],[[[77.7,-48.3],[77.7,-48.68],O[0]],770]])wallAlong(k,P,(x,y)=>hillside(x+.3,y),()=>FLOOR-.03,{h:[.44,.62],w:[.6,1.5],wild:.1,rough:.03,seed,born:(x,y,z)=>mix(...B,sat((z-1)/8))});turn(k,B,()=>.92,()=>k.use('stucco','#a9a192',()=>cope(k,even(O,2.4).map(p=>[...p,FLOOR-.03]),COPE(.36),9)))}
 k.fine(()=>{for(const [P,B] of [[DB,[.01,.45]],[AL,[.52,.93]]]){const S=lengths(P);for(let s=2;s<S.at(-1)-1;s+=3.1){const [x,y,dx,dy]=along(P,S,s);k.piece({birth:mix(...B,.5)},()=>k.frame(x,y,0,atan2(dy,dx)*DEG,()=>weep(k,0,FLOOR+.7)))}}})
}
// Yard behind the tower of today: cut slope held by sprayed concrete with drain pipes, a channel along its top, a roofed steel stair up the bank.
function rearYard(k){
 const B=[.55,.95],P=off([[-25.4,12.6],[-16,24],[11.4,24],[14.9,20.7]],-.1),foot=14.2,top=(x,y)=>max(foot+.4,hillside(x,y+.7)+.22),COL='#a39e92'
 turn(k,B,(x,y,z)=>.8*sat((z-14)/6)+.2*sat((x+26)/42),()=>{
  for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],L=hypot(b[0]-a[0],b[1]-a[1]),n=max(1,round(L/2.9));k.side(...a,...b,0,()=>{const T=x=>top(mix(a[0],b[0],x/L),mix(a[1],b[1],x/L)),lean=t=>-.46*(1-t)
   for(let j=0;j<n;j++)k.piece({style:'grow'},()=>k.use('concrete',COL,()=>{const N=4,M=5,g=(u,v)=>{const x=mix(L*j/n+(j?.008:0),L*(j+1)/n,u/N),t=v/M,z=mix(foot-.1,T(x),t);return [x,lean(t)-(v&&v<M?.09*vn(x*1.7+i*9,z*2.1):0),z]};for(let u=0;u<N;u++)for(let v=0;v<M;v++){const q=[g(u,v),g(u+1,v),g(u+1,v+1),g(u,v+1)];k.face(q);stain(k,q.map(p=>shade(COL,(.74+.4*vn(p[0]*.8+i*5,p[2]*.35))*(1-.25*sat(1-(p[2]-foot)/.7)))))}}))
   k.fine(()=>{for(let x=1.2;x<L-.6;x+=2.4)for(const [d,h] of [[0,.7],[1.1,2.2],[0,3.7]]){const X=min(L-.4,x+d),t=h/(T(X)-foot);if(t<.92)k.piece({birth:.95},()=>weep(k,X,foot+h,lean(t)-.06))}})})}
  backOf(k,P,(x,y)=>top(x,y)+.04,.46,1.6);k.use('concrete','#bcb6a9',()=>cope(k,even(P,2.4).map(p=>[...p,top(...p)]),COPE(.5),9));k.use('concrete','#b9b3a6',()=>kerb(k,[[-18.6,25.4],[-12,27.2],[-2,27.6],[7,27],[15.4,23]],hillside,{w:.55,h:.12,colour:'#b9b3a6',mat:'concrete'}))
  k.use('steel','#9aa09f',()=>{const o=off(even(P,2.4),.25),field=i=>i<o.length-1&&(o[i][1]<23||abs((o[i][0]+o[i+1][0])/2+8.6)>1.3);for(let i=0;i<o.length-1;i++)if(field(i))k.piece({},()=>{for(const h of [.55,1.05])k.tube([o[i],o[i+1]].map(p=>[...p,top(...p)+h]),.02,5);for(const q of field(i+1)?[o[i]]:[o[i],o[i+1]])k.cylinder(q[0],q[1],top(...q),top(...q)+1.07,.022,.022,6)})})
 })
 // channel along the foot of the slope, pipes that bring the water down from the channel above it, a ladder to the top
 turn(k,[.8,1],(x,y,z)=>sat((x+25)/42),()=>{gutterChannel(k,off(P,-.86),{z:foot,w:.22,h:.045,colour:'#a8a498',bed:'#6a675f'})
  const a=P[1],b=P[2],L=hypot(b[0]-a[0],b[1]-a[1]),lean=t=>-.46*(1-t);k.side(...a,...b,0,()=>{const T=x=>top(mix(a[0],b[0],x/L),mix(a[1],b[1],x/L)),at=(x,z,d)=>[x,lean((z-foot)/(T(x)-foot))-d,z]
   for(const x of [12.2,19.4,26.1])k.piece({},()=>{const h=T(x);k.use('plastic','#a9aca7',()=>k.tube([[x,.5,h+.1],[x,-.1,h+.1],at(x,h-.12,.1),at(x,foot+.32,.1),[x,-.72,foot+.12],[x,-.8,foot+.1]],.055,8));k.use('steel','#7f8583',()=>{for(let z=foot+.7;z<h-.3;z+=1.1){const q=at(x,z,.1);k.box(x-.075,q[1]-.065,z,x+.075,q[1]+.12,z+.03,'')}})})
   const x=23.1,h=T(x);k.use('steel','#8e9391',()=>{k.piece({},()=>{for(const s of [-.21,.21])k.tube([at(x+s,foot+.05,.16),at(x+s,h,.16),[x+s,-.14,h+1],[x+s,.3,h+1]],.02,6)});k.piece({},()=>{for(let z=foot+.35;z<h+.05;z+=.3)k.tube([at(x-.21,z,.16),at(x+.21,z,.16)],.011,5)})})})
  cover(k,-13.4,14.9,foot+.004,0,{square:.6,collar:'#8d897f'});cover(k,3.2,16.2,foot+.004,8,{square:.6,collar:'#8d897f'});outlet(k,-3.6,21.9,foot+.006,{s:.36,patch:null})
  // what the kitchens and wards put out here: bins, cages for linen, gas bottles behind bars, coolers on a plinth
  const bin=(x,y,deg,c)=>k.piece({pivot:[x,y,foot]},()=>k.frame(x,y,foot,deg,()=>{const A=[[-.22,-.24],[.22,-.24],[.22,.2],[-.22,.2]],B=[[-.29,-.35],[.29,-.35],[.29,.3],[-.29,.3]];k.use('plastic',c,()=>{for(let i=0;i<4;i++){const j=(i+1)%4;k.face([[...A[i],.07],[...A[j],.07],[...B[j],.96],[...B[i],.96]])}const l=[[-.31,-.38,.97],[.31,-.38,.97],[.31,.32,1.04],[-.31,.32,1.04]];plate(k,l,.045);k.tube([[-.24,.38,1],[.24,.38,1]],.018,5)});k.use('rubber','#2b2c2b',()=>{for(const s of [-1,1]){const W=circle(.24,.1,.1,10);k.tube([[s*.2,.24,.1],[s*.27,.24,.1]],.1,10);const f=W.map(([p,q])=>[s*.27,p,q]);k.face(s>0?f:f.reverse())}})}))
  ;[[-21.6,16.05,36,'#43584a'],[-20.95,16.65,40,'#43584a'],[-20.2,17.2,33,'#43584a'],[-19.35,17.85,44,'#7d4a35']].forEach(q=>bin(...q))
  k.frame(4.2,22.55,foot,0,()=>{k.piece({},()=>k.use('concrete','#a5a095',()=>k.box(-1.15,-.42,0,1.15,.42,.1)));for(let i=0;i<7;i++)k.piece({},()=>{const x=-.93+.31*i,c=i<4?'#2c2f30':'#5c6a63';k.use('paint',c,()=>k.lathe([[.112,.1],[.115,.12],[.115,1.3]],x,.12,0,10));k.use('paint',i<4?'#d2cfc6':c,()=>k.lathe([[.115,1.3],[.1,1.4],[.045,1.47],[.03,1.56],[0,1.57]],x,.12,0,10))})
   k.use('steel','#8b908e',()=>{for(const x of [-1.12,0,1.12])k.piece({},()=>k.box(x-.02,-.4,.1,x+.02,-.36,1.95));for(const z of [.18,1.02,1.93])k.piece({},()=>k.box(-1.12,-.395,z,1.12,-.365,z+.035,''));k.fine(()=>{for(let i=1;i<20;i++)k.piece({},()=>k.box(-1.12+2.24*i/20-.006,-.386,.2,-1.12+2.24*i/20+.006,-.374,1.94,'tb'))},.5)});k.piece({},()=>k.use('panel','#a7aca8',()=>plate(k,[[-1.2,-.5,1.98],[1.2,-.5,1.98],[1.2,.46,2.1],[-1.2,.46,2.1]],.03)))})
  const cage=(x,y,deg,sacks)=>{const W=.36,D=.42,H=1.7,C=[[-W,-D],[W,-D],[W,D],[-W,D]],rail=h=>[[-W,-D,h],[-W,D,h],[W,D,h],[W,-D,h]]
   k.piece({pivot:[x,y,foot]},()=>k.frame(x,y,foot,deg,()=>{k.use('steel','#969b9b',()=>{k.box(-W,-D,.15,W,D,.185,'');for(const [a,b] of C)k.tube([[a,b,.12],[a,b,H]],.014,5);k.tube(rail(H),.014,5);for(const h of [.62,1.16])k.tube(rail(h),.009,4)});k.use('rubber','#2b2c2b',()=>{for(const [a,b] of C)k.lathe([[0,0],[.055,.02],[.055,.1],[0,.12]],a*.86,b*.86,0,7)})
    k.use('cloth','#d3d2c8',()=>sacks.forEach(([a,b,h,c],i)=>k.use('cloth',c,()=>k.lathe([[.19,0],[.275,.045],[.3,.13],[.28,.22],[.2,.3],[.1,.345],[.062,.365],[.085,.4],[.03,.41]].map(([r,z])=>[r*(1+.07*sin(i*3)),z]),a,b,.185+h,9))))}))
   k.fine(()=>k.piece({pivot:[x,y,foot]},()=>k.frame(x,y,foot,deg,()=>k.use('steel','#969b9b',()=>{for(let i=1;i<7;i++){const t=i/7;for(const s of [-W,W])k.tube([[s,mix(-D,D,t),.18],[s,mix(-D,D,t),H]],.0045,3);k.tube([[mix(-W,W,t),D,.18],[mix(-W,W,t),D,H]],.0045,3)}}))),.5)}
  cage(1.25,22.45,3,[[-.06,-.12,0,'#d3d2c8'],[.07,.12,.04,'#d3d2c8'],[0,-.02,.34,'#7f929c']]);cage(.38,22.42,-4,[[.05,-.1,0,'#7f929c'],[-.05,.13,.02,'#d3d2c8']]);cage(-1.35,21.6,62,[]);bucketMop(k,2.3,22.6,foot,{deg:30});condenserRow(k,9,22.6,foot+.02,3,{})})
 // The steel stair up to the slope (read from the view from above, about 2015): a flight out of the corner of the yard, a long landing, then a
 // second one that turns up the hill over the wall; all on tall posts under blue-grey ribbed sheets.
 turn(k,[.8,1],(x,y,z)=>sat((z-14)/8),()=>{const W=1.3,A=21.7,XA=-16.4,XB=-11.8,XC=-6.9,END=[-10.5,27.3],zt=hillside(...END)+.06,zm=min(18.1,zt-1),HI=2.5,RIB=['#87999f','#7f929c','#8ba0a8']
  const bar=(x0,z0,x1,z1,y0,y1,lo,hi)=>{const [l,a,r,b]=x0<x1?[x0,z0,x1,z1]:[x1,z1,x0,z0],q=(x,y,z)=>[x,y,z];k.face([q(l,y0,a+lo),q(r,y0,b+lo),q(r,y0,b+hi),q(l,y0,a+hi)]);k.face([q(r,y1,b+lo),q(l,y1,a+lo),q(l,y1,a+hi),q(r,y1,b+hi)]);k.face([q(l,y0,a+hi),q(r,y0,b+hi),q(r,y1,b+hi),q(l,y1,a+hi)]);k.face([q(l,y1,a+lo),q(r,y1,b+lo),q(r,y0,b+lo),q(l,y0,a+lo)])}
  // steps from z0 to z1, or a deck where they are equal; low(x,y) is what the posts stand on
  const walk=(x0,z0,x1,z1,y0,low,posts)=>{const n=round((z1-z0)/.178),Z=x=>mix(z0,z1,(x-x0)/(x1-x0)),D=x1-x0,m=max(3,round(abs(D)/.6))
   k.use('steel','#7b8488',()=>{for(const y of [y0-.05,y0+W])k.piece({},()=>bar(x0,z0,x1,z1,y,y+.05,-.12,.14));if(!n)k.piece({},()=>k.box(x0,y0,z0-.04,x1,y0+W,z0,''));for(let i=1;i<=n;i++){const a=x0+D*(i-1)/n,b=x0+D*i/n;k.piece({},()=>k.box(min(a,b)-.02,y0,z0+(z1-z0)*i/n-.035,max(a,b)+.02,y0+W,z0+(z1-z0)*i/n,''))}
    for(const x of posts)for(const y of [y0-.12,y0+W+.12])k.piece({},()=>k.box(x-.05,y-.05,low(x,y),x+.05,y+.05,Z(x)+HI,'b'));for(const y of [y0-.1,y0+W+.1])k.piece({},()=>{for(const h of [.55,1.02])k.tube([[x0,y,z0+h],[x1,y,z1+h]],.02,5)})})
   for(let i=0;i<m;i++)k.piece({},()=>k.use('panel',RIB[i%3],()=>{const a=mix(x0,x1,i/m),b=mix(x0,x1,(i+1)/m),c=mix(a,b,.16);bar(a,Z(a)+HI,b,Z(b)+HI,y0-.45,y0+W+.45,0,.05);bar(a,Z(a)+HI,c,Z(c)+HI,y0-.45,y0+W+.45,.05,.09)}))}
  const yard=()=>foot,S=[XC-W/2,A+W+.05],L=hypot(END[0]-S[0],END[1]-S[1]),c=(END[0]-S[0])/L,s=(END[1]-S[1])/L
  walk(XA,foot,XB,zm,A,yard,[XA+.3,XB-1.6,XB]);walk(XB,zm,XC,zm,A,yard,[-9.4,XC-.05])
  k.frame(...S,0,atan2(s,c)*180/PI,()=>walk(0,zm,L,zt,-W/2,(x,y)=>{const X=S[0]+x*c-y*s,Y=S[1]+x*s+y*c;return Y<24?foot:hillside(X,Y)-.15},[.5,L-.3]))
  k.use('steel','#7b8488',()=>{for(const y of [A-.12,A+W+.12])for(const [a,b,h] of [[XB,-9.4,0],[-9.4,XC,1]])k.piece({},()=>k.tube([[a,y,h?foot+.3:zm-.2],[b,y,h?zm-.2:foot+.3]],.028,5))}) // braces under the landing
 })
}
// The corner between the rear wing of the Central Block and the wing of the 1950s as the aerial views of 2014-17 show it: a long white parapet on the
// wall that holds the hill, a narrow lane behind it, a covered stair from there up to a walled landing, lean-to roofs of rusty sheets over the
// yard, a cooling unit and a small hut where the path along the slope begins. Heights from two views; what stands under the roofs is not known.
function rearCorner(k){
 const r=rng(417),LANE=18.1,LAND=21,TOP=[[31.9,13.3,22],[28.8,15.1,21.95],[23.4,18.35,21.8],[18,21.9,21.5],[15.3,23.6,21.35]],WHITE='#dcdad2'
 const slab=(P,z0,z1,c)=>k.piece({},()=>k.use('concrete',c,()=>k.prism(P,z0,z1,{bottom:true})))
 // a plate of sheet metal over four points [x,y,z], and a wall between two points with a top that may climb
 const sheet=(q,mat,c)=>k.piece({},()=>k.use(mat,c,()=>{k.face(q);k.face(q.map(p=>[p[0],p[1],p[2]-.03]).reverse())})),wall=(a,b,z0,z1,z2,t=.26)=>k.piece({},()=>k.use('stucco',WHITE,()=>ribbon(k,[[...a,z1],[...b,z2]],[[-t,z0-z1],[0,z0-z1],[0,0],[-t,0],[-t,z0-z1]])))
 turn(k,[.8,1],x=>sat((x-15)/21),()=>{
  cope(k,TOP,[[-.46,-3.4],[0,-3.4],[0,-.1],[-.46,-.1],[-.46,-3.4]],3.1);k.use('stucco',WHITE,()=>cope(k,TOP,[[-.51,-.1],[.05,-.1],[.05,0],[-.51,0],[-.51,-.1]],3.1))
  for(let i=0;i<TOP.length-1;i++){const a=TOP[i],b=TOP[i+1],n=max(1,round(hypot(b[0]-a[0],b[1]-a[1])/2.1));for(let j=0;j<n;j++){const q=t=>a.map((v,e)=>mix(v,b[e],t)),brick=(i===1||i===2)&&r()<.75;k.piece({},()=>k.use('stucco',brick?'#a08070':['#b0a48c','#a59c87','#b8ae98'][floor(r()*3)],()=>ribbon(k,[q(j/n),q((j+1)/n)],[[.012,-3.4],[.012,brick?-.6:-.34]],{ends:false})))}}
  slab([[26.75,13.15],[26.2,12.2],[28.2,10.9],[30.9,11.2],[31.1,13.5],[28.6,14.95],[15.05,23.4],[14.95,20.7]],LANE-.22,LANE,'#99948a')
  for(const [x,y,w,h] of [[27.9,14.2,1.05,.95],[25.2,15.4,1.25,.8],[22.9,16.9,.95,1.15],[19.4,19.2,1.3,.85],[16.6,21.2,1.1,1]])k.piece({},()=>k.frame(x,y,LANE,-32.4,()=>{k.use('panel','#d5d7d3',()=>k.box(-w/2,-.4,.08,w/2,.4,h));k.use('flat','#22252a',()=>k.face(circle(0,0,.27,14).map(([a,b])=>[a,b,h+.004])))}))
  // the covered stair
  const A=[28.35,13.4],B=[31.45,12],L=hypot(B[0]-A[0],B[1]-A[1]),n=16,RIB=['#9fbfca','#93b5c2','#a8c6cf'];k.frame(...A,LANE,atan2(B[1]-A[1],B[0]-A[0])*180/PI,()=>{const H=LAND-LANE,z=x=>H*x/L
   for(let i=0;i<n;i++)k.piece({},()=>k.use('concrete','#a9a498',()=>k.box(i*L/n,-.62,max(-.1,(i-2)*H/n),(i+1)*L/n,.62,(i+1)*H/n,'')))
   for(const x of [.25,L-.2])for(const y of [-.68,.68])k.piece({},()=>k.use('steel','#8d999c',()=>k.box(x-.035,y-.035,z(x)-.2,x+.035,y+.035,z(x)+2.2,'')))
   for(let i=0;i<9;i++)k.piece({},()=>k.use('panel',RIB[i%3],()=>{const a=-.3+(L+.6)*i/9,b=-.3+(L+.6)*(i+1)/9,c=mix(a,b,.2);for(const [p,q,d] of [[a,b,0],[a,c,.045]]){const f=(x,y,e)=>[x,y,z(x)+2.2+e];k.face([f(p,-.85,d+.03),f(q,-.85,d+.03),f(q,.85,d+.03),f(p,.85,d+.03)]);k.face([f(p,.85,d),f(q,.85,d),f(q,-.85,d),f(p,-.85,d)]);k.face([f(p,-.85,d),f(q,-.85,d),f(q,-.85,d+.03),f(p,-.85,d+.03)]);k.face([f(q,.85,d),f(p,.85,d),f(p,.85,d+.03),f(q,.85,d+.03)])}}))})
  // the landing between white walls, and steps from it into the wood
  slab([[31.2,11.2],[32.6,11.4],[34.45,12.9],[34.7,14.5],[32.2,14.6],[31.2,13.5]],LAND-.5,LAND,'#a49f93');wall([34.55,12.62],[32.15,12.82],20,25,25);wall([36,17],[34.6,12.7],20.5,25.6,25);wall([32.15,14.3],[33.7,17.4],20,22.1,25)
  k.piece({},()=>k.frame(33.35,14.3,LAND,58,()=>k.use('concrete','#a49f93',()=>{for(let i=0;i<16;i++)k.box(i*.24,-.75,i*.19-.4,(i+1)*.24+.01,.75,(i+1)*.19)})))
  // the hut
  k.frame(33.9,10.2,0,-4,()=>{k.piece({},()=>k.use('panel','#65747b',()=>k.box(-.98,-1.42,20,.98,1.42,23.95)));k.piece({},()=>k.use('panel','#8ea5ae',()=>k.box(-1.08,-1.52,23.95,1.08,1.52,24.06,'')));k.piece({},()=>k.use('paint','#c3ced1',()=>{for(let i=0;i<=4;i++)k.box(-1.1+i*.53,-1.54,24.06,-1.04+i*.53,1.54,24.11);for(let i=0;i<=4;i++)k.box(-1.1,-1.54+i*.755,24.06,1.08,-1.48+i*.755,24.11)}))})
  // roofs of old sheets between the wing and the edge of the slope, on beams that reach from the wall to short posts on the bank
  const zr=(x,y)=>20.575+.093*(x-25.5)+.059*(y-7.55),up=([x,y],d=0)=>[x,y,zr(x,y)+d],Q=[[[20.5,5.7],[24.9,1.6]],[[24.4,11.55],[28.9,7.85]],[[26.2,12.15],[30.1,9.7]]],POSTS=[[27.2,2.4],[29.2,5.9],[31.1,9.7]]
  for(let i=0;i<2;i++){const m=i?1:4;for(let u=0;u<m;u++)for(let v=0;v<5;v++){const p=(a,b)=>up([0,1].map(e=>mix(mix(Q[i][0][e],Q[i+1][0][e],a),mix(Q[i][1][e],Q[i+1][1][e],a),b)),.012*((u+v)%2)),V=[0,.2,.4,.59,.78,1],dark=v===4||v===3&&r()<.5;sheet([p(u/m,V[v]),p(u/m,V[v+1]),p((u+1)/m,V[v+1]),p((u+1)/m,V[v])],dark?'rust':'panel',dark?['#6d3d32','#5f352c','#75463a'][floor(r()*3)]:['#a89c90','#94857a','#b0a69a','#8a6f62'][floor(r()*4)])}}
  sheet([[26.5,12.35,20.42],[28.15,11.3,20.5],[29.15,12.85,20.62],[27.5,13.95,20.54]],'panel','#a7aba8');sheet([[27.3,12.5,20.53],[27.9,12.1,20.55],[28.3,12.8,20.6],[27.75,13.2,20.58]],'rust','#7d4b38')
  k.piece({},()=>k.use('rust','#6a5a50',()=>{const E=[[20.5,5.7],[24.4,11.55],[25.6,11]];POSTS.forEach((p,i)=>{k.tube([up(E[i],-.09),up(p,-.09)],.05,5);k.cylinder(...p,hillside(...p)-.4,zr(...p)-.05,.05,.05,6)});k.tube(POSTS.map(p=>up(p,-.16)),.05,5)}))
  // cooling unit on a low frame, and a crate
  k.frame(29.75,5.3,0,-28,()=>{const z=hillside(29.75,5.3);k.piece({},()=>k.use('steel','#7d8588',()=>{for(const x of [-.65,.65])for(const y of [-.4,.4])k.box(x-.04,y-.04,z-.4,x+.04,y+.04,z+.35)}));k.piece({},()=>{k.use('panel','#d3dde0',()=>k.box(-.78,-.5,z+.35,.78,.5,z+1.6,''));k.use('flat','#1b2126',()=>k.face(circle(-.1,0,.36,18).map(([a,b])=>[a,b,z+1.605])))})})
  k.piece({},()=>k.frame(27.75,2.9,0,20,()=>k.use('timber','#94704e',()=>{const z=hillside(27.75,2.9);k.box(-.45,-.45,z-.3,.45,.45,z+.95)})))
 })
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
function holed(k,x0,x1,c,upper=copeZ,lower=bandZ){
 const b=x=>lower(x)+.3,t=x=>upper(x)-.14,r=.14,zc=c===undefined?0:upper(c)-.46,n=k.detail<.6?8:14,side=[[x0,b(x0)],[x1,b(x1)],[x1,t(x1)],[x0,t(x0)]]
 if(c===undefined){for(const [y,s] of [[0,1],[PT,-1]]){const q=side.map(([x,z])=>[x,y,z]);k.face(s>0?q:q.reverse())}return}
 const A=[...Array.from({length:n},(_,i)=>i/n*2*PI),...side.map(([x,z])=>(atan2(z-zc,x-c)+2*PI)%(2*PI))].sort((p,q)=>p-q).filter((v,i,a)=>!i||v-a[i-1]>1e-4),out=a=>{const dx=cos(a),dz=sin(a);let m=1e9;for(let i=0;i<4;i++){const [px,pz]=side[i],[qx,qz]=side[(i+1)%4],ex=qx-px,ez=qz-pz,D=dx*ez-dz*ex;if(abs(D)<1e-9)continue;const u=((px-c)*ez-(pz-zc)*ex)/D,v=((px-c)*dz-(pz-zc)*dx)/D;if(u>0&&v>-1e-6&&v<1+1e-6)m=min(m,u)}return [c+dx*m,zc+dz*m]}
 for(let i=0;i<A.length;i++){const a=A[i],e=A[(i+1)%A.length],h=q=>[c+cos(q)*r,zc+sin(q)*r],H=h(a),K=h(e),P=out(a),Q=out(e);for(const [y,s] of [[0,1],[PT,-1]]){const f=[[H[0],y,H[1]],[P[0],y,P[1]],[Q[0],y,Q[1]],[K[0],y,K[1]]];k.face(s>0?f:f.reverse())}
  k.face([[H[0],0,H[1]],[K[0],0,K[1]],[K[0],PT,K[1]],[H[0],PT,H[1]]],{normals:[a,e,e,a].map(q=>[-cos(q),0,-sin(q)])})}
 k.fine(()=>{const R=[[r,-.006],[r+.012,-.026],[r+.075,-.026],[r+.09,0]];for(let i=0;i<n;i++){const a=i/n*2*PI,e=(i+1)/n*2*PI,p=(q,[s,y])=>[c+cos(q)*s,y,zc+sin(q)*s];for(let j=0;j<3;j++)k.face([p(a,R[j]),p(a,R[j+1]),p(e,R[j+1]),p(e,R[j])])}
  const l=[[x0,c-r-.09],[c+r+.09,x1]];for(const [u,v] of l){const z=x=>upper(x)-.46;k.face([[u,-.014,z(u)-.012],[v,-.014,z(v)-.012],[v,-.014,z(v)+.012],[u,-.014,z(u)+.012]]);k.face([[u,-.014,z(u)+.012],[v,-.014,z(v)+.012],[v,0,z(v)+.02],[u,0,z(u)+.02]])}},.5)
}
// Length of moulding between two x following a level line; prof is [y,z] counter-clockwise seen from the right.
const along56=(k,x0,x1,z,prof,xs=[])=>{const X=[x0,...xs.filter(x=>x>x0+.01&&x<x1-.01),x1];for(let i=0;i<X.length-1;i++){const a=X[i],b=X[i+1];prof.forEach((p,j)=>{const q=prof[(j+1)%prof.length];k.face([[a,p[0],z(a)+p[1]],[b,p[0],z(b)+p[1]],[b,q[0],z(b)+q[1]],[a,q[0],z(a)+q[1]]].reverse())})}k.face(prof.map(([y,h])=>[x1,y,z(x1)+h]));k.face(prof.map(([y,h])=>[x0,y,z(x0)+h]).reverse())}
const BLOCKTONES=['#9a9286','#90897c','#a29b8e','#968e81','#a8a294','#8b8378'] // close to each other, as in the photograph of 1957
// Water from the drain holes (see weep) has drawn dark tracks down the stones.
const tracks=x0=>(q,r)=>{let any=0;const w=q.map(([x,z])=>{let s=0;for(let i=0;i<8;i++){if(i===1)continue;const X=37.4+i*2.7,Z=2.3+(i%2)*2.4,d=abs(x0+x-X);if(z<Z+.1&&d<.4)s=max(s,(1-d/.4)*(1.15-.16*(Z-z)))}any=max(any,s);return sat(s)});return any>.05?w:null}
// Granite left standing by the street at the temple end from the cutting of the 1950s until the North Wing came. It is jointed as such rock is: long joints that dip a little
// to the right and steep ones across, the later ones ending at the earlier. rocks58 gives the outline P of each block in x and z, its middle c and how far a place on its
// face stands out from the plane they all lie on, rockY; ROCK58: from x to x.
const ROCK58=[59.75,78.15],rockY=(x,z)=>streetY(x)+.12+.34*sat((z-1)/6)
const rocks58=(()=>{let all;return ()=>{if(all)return all;all=[]
 const [x0,x1]=ROCK58,foot=x=>pave(x,-48.5)-.4,top=7.03,r=rng(1958)
 const clip=(P,nx,nz,c)=>{const Q=[];P.forEach((p,i)=>{const q=P[(i+1)%P.length],a=p[0]*nx+p[1]*nz-c,b=q[0]*nx+q[1]*nz-c;if(a<=0)Q.push(p);if(a<0&&b>0||a>0&&b<0){const t=a/(a-b);Q.push([mix(p[0],q[0],t),mix(p[1],q[1],t)])}});return Q}
 const area=P=>P.reduce((s,a,i)=>{const b=P[(i+1)%P.length];return s+a[0]*b[1]-a[1]*b[0]},0)/2
 const put=(P,h)=>{P=P.filter((p,i)=>hypot(p[0]-P[(i+1)%P.length][0],p[1]-P[(i+1)%P.length][1])>.04);if(P.length<3||area(P)<.03)return;const c=mid(P),q=r(),out=q<.045,d=out?.04+.2*h:.08+.36*h,sx=(r()-.5)*.34,sz=(r()-.88)*.36
  all.push({P,c,q:r(),n:[sx,sz],D:(x,z)=>max(0,(d+(x-c[0])*sx+(z-c[1])*sz)*(1-.5*smooth(6.4,7,z))+.11*(vn(x*1.3+c[0]*9,z*1.6)-.5)+.05*(vn(x*4.3,z*4.7+c[1]*9)-.5))})}
 const split=(P,h,n)=>{const A=area(P),X=P.map(p=>p[0]),Z=P.map(p=>p[1]),w=max(...X)-min(...X),t=max(...Z)-min(...Z);if(n>2&&A<r.range(.3,2.2)+(r()<.25?1.8:0)||w<.45||t<.32)return put(P,h)
  const steep=w>t*r.range(1.1,2.1),e=steep?r.range(1.22,1.78):r.range(-.24,.04)+(r()<.15?.3:0),nx=sin(e),nz=-cos(e),f=r.range(.3,.7),o=(min(...X)+w*f)*nx+(min(...Z)+t*f)*nz,g=mix(.014,.003,min(1,n/5))*r.range(.5,1.4),k=.95/(1+n*.45)
  for(const [Q,j] of [[clip(P,nx,nz,o-g),1],[clip(P,-nx,-nz,-o-g),-1]])if(Q.length>2)split(Q,sat(h+(r()-.5)*k),n+1)}
 split([[x0,foot(x0)],[x1,foot(x1)],[x1,top],[x0,top]],.5,0);return all}})()
function frontStructure(k){
 const by=(x,z)=>.04+.72*sat(z/8.4)+.08*sat((x-3)/75)
 front56(k,()=>{
  const v=x=>pave(x,-47.2-x*.0195)
  // wall of small squared blocks to the right of the entrance, its slit window, and rendered masonry under the foot of the stair
  const wallB=(x0,x1,z0,z1,s)=>k.side(x0,0,x1,0,0,L=>masonry(k,L,x=>z0??v(x0+x),()=>z1,{seed:s,h:[.29,.33],w:[.32,.47],wild:.03,rough:.012,joint:'#7f796d',tones:BLOCKTONES,vary:.17,worn:.85,soil:tracks(x0),born:(x,z)=>by(x0+x,z)}))
  wallB(36.3,39.4,null,6.98,800);wallB(40.02,59.8,null,6.98,801);wallB(39.4,40.02,null,2.1,802);wallB(39.4,40.02,4.76,6.98,803)
  k.piece({birth:.6},()=>{k.use('timber','#33302a',()=>{k.box(39.42,.1,2.1,39.5,.2,4.32,'k');k.box(39.92,.1,2.1,40.0,.2,4.32,'k');for(let i=0;i<14;i++)k.face([[39.5,.12,2.14+i*.155],[39.92,.12,2.14+i*.155],[39.92,.19,2.28+i*.155],[39.5,.19,2.28+i*.155]])});k.use('stucco','#8a8477',()=>{k.box(39.38,0,4.3,40.04,.4,4.78,'kb')})})
  // its first strips lie behind the last old stones; rain has drawn dark runs over the rest, as in 1957
  k.use('stucco','#a8a191',()=>{const n=k.detail<.6?16:44,m=5,X=i=>mix(23.9,27.43,i/n),f=(x,z)=>{const w=vn(x*5.3+z*.12,z*.33+3)*.6+vn(x*13.7,z*.5+9)*.42;return (1-.6*sat((w-.44)*1.7)*(.4+.6*sat((z-v(x))/2.4)))*(.74+.26*sat((z-v(x))/.5))*(.88+.2*vn(x*1.1,z*1.3))}
   for(let i=0;i<n;i++){const a=X(i),b=X(i+1),y=b<24.45?.016:-.012,z0=v(a)-.4,z1=bandZ(b)+.05,B=k.solid,q0=B.n;k.piece({birth:by(24.4+(i>>3)*.61,1.5),style:'grow'},()=>{for(let j=0;j<m;j++){const p=mix(z0,z1,j/m),q=mix(z0,z1,(j+1)/m);k.face([[a,y,p],[b,y,p],[b,y,q],[a,y,q]])}});for(let q=q0;q<B.n;q++){const g=Math.sqrt(f(B.pos[q*3],B.pos[q*3+1]));for(let e=0;e<3;e++)B.tint[q*4+e]*=g}}})
  // stair: treads from the forecourt down to the street door
  const F=[[7.6,11.45,13,7.1,5],[17.3,21.6,10,5,3.4],[26.4,30.5,15,3.4,1.1]];k.use('concrete','#a59f92',()=>{for(const [a,b,n,z0,z1] of F)for(let i=0;i<n;i++){const x=a+(b-a)*i/n,q=(b-a)/n,h=(z0-z1)/n,z=z0-(i+1)*h;bend(k,x,()=>k.piece({birth:.12+.5*sat(z/7),style:'grow'},()=>{k.box(x-.02,PT,z-.3,x+q,2.08,z,'kf');if(!i&&a<8)k.face([[x,2.08,z],[x,PT,z],[x,PT,z+h],[x,2.08,z+h]].reverse());k.fine(()=>k.use('asphalt','#5c5850',()=>k.box(x+q-.075,PT+.06,z,x+q-.03,2.02,z+.009,'b')),.5)}))}
   for(const [a,b,z] of [[11.45,17.3,5],[21.6,26.4,3.4],[30.5,35.68,1.1]])k.piece({birth:.12+.5*sat(z/7),style:'grow'},()=>k.box(a,PT,z-.3,b,2.08,z,'kf'))})
  // back wall of the stair, holding the forecourt
  const BW=[...range(3.75,11.5,1.55),...range(11.5,35.7,1.73).slice(1)],low=x=>steps(STAIR,x)-.45,behind=x=>x<12?zFall(x,streetY(x)+2.7):FLOOR,hi=x=>x<12?max(FLOOR,behind(x))+.12:FLOOR-.02;for(let i=0;i<BW.length-1;i++)bend(k,BW[i],()=>{const a=BW[i],b=BW[i+1],z0=min(low(a),low(b)),m=2;k.use('stucco',a>22.6?'#837e71':'#726d61',()=>{for(let j=0;j<m;j++){const q=x=>mix(z0,hi(x),j/m),s=x=>mix(z0,hi(x),(j+1)/m);k.piece({birth:by(a,(q(a)+s(a))/2),style:'grow'},()=>{k.face([[a,2.1,q(a)],[b,2.1,q(b)],[b,2.1,s(b)],[a,2.1,s(a)]]);if(j){k.face([[a,2.1,s(a)],[b,2.1,s(b)],[b,2.4,s(b)],[a,2.4,s(a)]]);k.face([[b,2.4,hi(b)-1.3],[a,2.4,hi(a)-1.3],[a,2.4,hi(a)],[b,2.4,hi(b)]])}})}})})
  k.use('stucco','#b8b2a3',()=>{
   k.piece({birth:.3},()=>k.box(35.68,PT,.5,35.98,2.4,6.4,'k'));bend(k,3.8,()=>k.piece({birth:.5},()=>k.box(3.66,-.05,6.7,3.84,2.412,7.9,'b')))
   k.piece({birth:.3},()=>k.face([[30.7,1.5,.9],[35.6,1.5,.9],[35.6,1.5,3.9],[30.7,1.5,3.9]],{tint:'#26231f'}))})
  // slab that carries the forecourt over the foot of the stair, with its beam towards the street
  k.piece({birth:.8,style:'drop'},()=>{k.use('concrete','#a39d90',()=>{k.box(23.4,.02,6.45,36.0,2.38,7.09,'t');for(const x of [26.2,29.2,32.6])k.box(x,.2,6.2,x+.25,2.1,6.45,'t')});k.use('concrete','#c4bfb2',()=>{for(const [a,b] of [[23.4,27.55],[27.565,31.7],[31.715,36]])k.box(a,.02,7.09,b,2.38,7.108)})})
  // two plain glass globes under it light the way up from the street after dark
  for(const x of [24.95,28.1]){k.piece({birth:.86},()=>{k.use('iron','#4c5450',()=>k.lathe([[.05,-.07],[.085,-.05],[.085,.004]],x,1.2,6.45,10));k.use('glow','#efe6cf',()=>k.lathe([[.001,-.27],[.08,-.235],[.115,-.16],[.1,-.09],[.05,-.06]],x,1.2,6.45,10))});k.lamp(x,1.2,6.12,{power:.42,radius:7,colour:BULB})}
  // white front: column, frame of the wide opening, panel that takes the portal
  k.use('paintwall',WHITE,()=>{const y=-.06,B=(b,...q)=>k.piece({birth:b,style:'grow'},()=>k.box(...q));B(.62,24.4,y,4.3,24.9,.42,6.3,'bt');B(.66,24.4,y,6.3,29.2,.42,7.0,'t')
   k.piece({birth:.64,style:'grow'},()=>{k.box(29.2,y,4.3,29.86,.42,7.0,'btl');k.face([[29.2,y,4.3],[29.2,y,6.3],[29.07,.42,6.3],[29.07,.42,4.3]])})
   // panel in courses with sunk joints; the door stands in the gap
   const Z=[v(30)-.35,1.56,2.28,2.98,3.69,4.3],g=.012;for(let i=0;i<5;i++){k.piece({birth:.2+i*.09,style:'grow'},()=>{const z0=Z[i]+g,z1=Z[i+1]-g;k.box(27.4,y,z0,30.93,.3,z1,'k');if(Z[i]<3.6)k.box(35.3,y,z0,36.3,.3,z1,'k');k.box(27.4,y+.03,z0-2*g,30.93,.3,z0,'btk');k.box(35.3,y+.03,z0-2*g,36.3,.3,z0,'btk')})}
   k.piece({birth:.58,style:'grow'},()=>k.box(30.93,y,3.6,35.3,.3,4.3,'kt'));k.piece({birth:.66,style:'grow'},()=>{k.box(29.86,y-.03,4.3,36.14,.3,6.62,'kt');k.box(29.86,y-.03,6.62,36.3,.3,7.0,'kt')})
   k.piece({birth:.7,style:'grow'},()=>k.box(36.14,y,4.3,36.3,.3,6.62,'kt'))})
  // parapet of the stair with round openings
  k.stained(.5,()=>k.use('paintwall',WHITE,()=>{for(const [x0,s,n] of HOLES)for(let i=0;i<n;i++)proud(k,x0,()=>k.piece({birth:.7+.14*sat((27-x0-i*s)/24),style:'grow'},()=>{const c=x0+i*s;holed(k,c-s/2,c+s/2,c)}))
   const ends=[3.8,...HOLES.flatMap(([a,s,n])=>[a-s/2,a+(n-.5)*s]),24.4];for(let i=0;i<ends.length;i+=2)if(ends[i+1]-ends[i]>.03){const a=ends[i],b=ends[i+1],m=[a,...[...COPING,...BAND,[11.5]].map(p=>p[0]).filter(x=>x>a+.02&&x<b-.02),b].sort((p,q)=>p-q);for(let j=0;j<m.length-1;j++)if(m[j+1]-m[j]>.004)proud(k,m[j],()=>k.piece({birth:.74,style:'grow'},()=>holed(k,m[j],m[j+1])))}
   k.piece({birth:.7,style:'grow'},()=>k.box(24.4,-.052,3.6,27.4,PT,4.3,'b'))
   for(const [a,b] of [[3.8,7.68],[7.68,11.5],[11.5,11.55],[11.55,17.3],[17.3,21.6],[21.6,27.4]])proud(k,a,()=>k.piece({birth:.68,style:'grow'},()=>along56(k,a,b,bandZ,[[-.05,0],[.24,0],[.24,.3],[0,.3],[-.05,.265]])))
   k.piece({birth:.7},()=>k.face([[27.4,-.05,3.27],[27.4,.2,3.27],[27.4,.2,4.3],[27.4,-.05,4.3]]))}),.15) // rain runs down from its coping and out of the round openings
 })
 // low wall between the forecourt and the sitting-out place, and its seats looking over the racecourse; the North Wing takes their ground
 k.piece({birth:.9},()=>k.side(66.5,-31.6,66.1,-46.6,FLOOR,L=>{k.use('paintwall',WHITE,()=>{k.box(0,0,-.1,L,.22,.78,'bt');k.box(-.03,-.04,.78,L+.03,.26,.86,'')});for(let x=1.2;x<L;x+=3.1)k.use('paintwall',WHITE,()=>k.box(x,-.06,-.1,x+.24,0,.78,'kb'))}))
 turn(k,[.9,.98],x=>sat((x-68)/9),()=>{for(const [x,q] of [[69.6,-2],[72.5,1],[75.3,-4]])bench(k,x,-45.3,FLOOR,q-1,{wood:'#80745a',iron:'#434944'})})
 // rough rock face left standing at the temple end until the North Wing: every block with its own face, its own turn of the grain and a chipped edge, open joints
 // between them, dark, with soil and moss in them, and black tracks where water comes down
 {const low=k.detail<.6;turn(k,[.92,.96],(x,y,z)=>z/7,()=>{k.use('ground','#332c20',()=>{const [x0,x1]=ROCK58,n=12;for(let i=0;i<n;i++)for(let j=0;j<2;j++)k.piece({},()=>k.face([[i,j],[i+1,j],[i+1,j+1],[i,j+1]].map(([a,b])=>{const x=mix(x0,x1,a/n),z=mix(pave(x,-48.5)-.4,FLOOR-.04,b/2);return [x,rockY(x,z)+.02,z]}),{uv:[[i,j],[i+1,j],[i+1,j+1],[i,j+1]].map(q=>q.map(v=>v*1.5))}))})
  const water=(x,z)=>sat(smooth(.52,.74,vn(x*1.35+(vn(x*.7,z*.4)-.5)*.5,z*.09+2))*smooth(-1,3.2,z)+.35*smooth(.9,0,FLOOR-z))
  k.use('asphalt','#a59c8b',()=>{for(const {P,c,D,q,n:[lx,lz]} of rocks58()){const e=low?.8:.3,R=P.flatMap((p,i)=>{const t=P[(i+1)%P.length],m=max(1,round(hypot(t[0]-p[0],t[1]-p[1])/e));return Array.from({length:m},(_,j)=>[mix(p[0],t[0],j/m),mix(p[1],t[1],j/m)])}),n=R.length
   const at=(p,d)=>[p[0],rockY(...p)-d,p[1]],to=(p,f,s)=>{const l=hypot(p[0]-c[0],p[1]-c[1])||1,t=f+s/l;return [mix(p[0],c[0],min(.9,t)),mix(p[1],c[1],min(.9,t))]},chip=i=>h2(floor(q*91)+i*7,i*3+floor(q*57))
   const rings=[R.map(p=>at(p,-.08)),R.map((p,i)=>{const s=to(p,0,.004+.022*chip(i)**2);return at(s,D(...s)-.018-.05*chip(i+40)**2)}),R.map((p,i)=>{const s=to(p,.02,.045+.05*chip(i+9));return at(s,D(...s))}),...(low?[]:[R.map((p,i)=>{const s=to(p,.52+.14*(chip(i+23)-.5),0);return at(s,D(...s))})])],a=q*6.3,ca=cos(a),sa=sin(a),o=[q*7.3,q*3.1]
   const facet=(p,own)=>{const e=p[1].map((v,i)=>v-p[0][i]),f=p[2].map((v,i)=>v-p[0][i]),m=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]],l=hypot(...m)||1,b=[-lx,-1,.05-lz],w=hypot(...b);return m.map((v,i)=>v/l*own+b[i]/w*(1-own))}
   const base=shade(['#a89f8f','#9c9384','#b0a797','#a3988a','#968e80','#ab9f8d'][floor(q*5.99)],.90+.2*h2(floor(q*99),7)),one=(p,tint,own=1)=>k.face(p,{tint,...(own<1&&{normals:Array(p.length).fill(facet(p,own))}),uv:p.map(v=>[v[0]*ca-v[2]*sa+o[0],v[0]*sa+v[2]*ca+v[1]*.6+o[1]]),soil:p.map(v=>water(v[0],v[2]))})
   k.piece({},()=>{for(let i=0;i<n;i++){const j=(i+1)%n,x=R[i][0],z=R[i][1],wet=vn(x*1.2+3,z*1.4),up=smooth(.2,.8,(R[i][1]+R[j][1])/2-c[1]);one([rings[0][i],rings[0][j],rings[1][j],rings[1][i]],shade(base,.5));one([rings[1][i],rings[1][j],rings[2][j],rings[2][i]],wet>.56&&up>0?shade('#5d6140',.8+.5*chip(i)):shade(base,.84+.2*chip(i+3)))
    if(!low){const f=chip(i+5)>.5?[[2,i,2,j,3,j],[2,i,3,j,3,i]]:[[2,i,2,j,3,i],[2,j,3,j,3,i]];for(const t of f)one([rings[t[0]][t[1]],rings[t[2]][t[3]],rings[t[4]][t[5]]],shade(base,.95+.1*chip(i+t[0]*11+t[3])),.6)}}
    const I=rings.at(-1),v=i=>I[i%n];let u=floor(q*n),w=u+n-1;while(w-u>1){one([v(u),v(u+1),v(w)],shade(base,.95+.1*chip(u+61)),.6);u++;if(w-u>1){one([v(u),v(w-1),v(w)],shade(base,.95+.1*chip(w+31)),.6);w--}}})}})})}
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
   k.piece({birth:.46},()=>{const X=range(7.8,14.6,1.36),h=x=>x<12?max(FLOOR,zFall(x,streetY(x)+2.7))+.12:FLOOR;for(const x of X)k.cylinder(x,2.25,h(x)-.05,h(x)+.98,.018,.018,6);for(const q of [.5,.96])k.tube([7.8,10,12,14.6].map(x=>[x,2.25,h(x)+q]),.018,6);k.tube([[7.8,2.25,h(7.8)+.96],[7.8,.3,8.3]],.018,6)})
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
  k.piece({birth:.82},()=>k.use('cloth','#4d4237',()=>k.box(32.35,.12,1.08,33.85,.95,1.115)));k.lamp(33.1,.5,3.3,{power:.4,radius:5,colour:BULB})
  // small sign on the left: the way in for cars
  const m=signs.text('MOTOR ENTRANCE\n◄━━━\n門  車  汽',{font:'grotesk',weight:700,size:60,colour:'#2b2a26',align:'center',lead:1.25,padX:.02,padY:.04})
  k.piece({birth:.8},()=>k.sign(m,28.15,1.75,1.05,1.05/m.aspect,{y:-.068}))
 })
 // small arched service door in the old wall, with an iron lattice
 front56(k,()=>bend(k,8.4,()=>k.piece({birth:.9},()=>{const x0=8.1,x1=8.86,z0=pave(8.4,-47.1)-.05,zs=2.86,c=(x0+x1)/2,r=(x1-x0)/2,A=Array.from({length:7},(_,i)=>{const a=PI*i/6;return [c+cos(a)*r,zs+sin(a)*r*.62]}),R=[[x0,z0],[x1,z0],...A];k.use('paint','#1b1b19',()=>k.face(R.map(([x,z])=>[x,-.062,z])));k.use('iron','#3d423e',()=>{for(let i=1;i<5;i++){const x=x0+(x1-x0)*i/5;k.box(x-.011,-.085,z0,x+.011,-.064,zs+.18,'kb')}for(let z=z0+.3;z<zs;z+=.38)k.box(x0,-.08,z,x1,-.064,z+.03,'k')});k.use('stucco','#8f8979',()=>{for(const s of [0,1]){const a=s?x1:x0-.1;k.box(a,-.09,z0,a+.1,-.0,zs,'kb')}for(let i=0;i<6;i++){const a=A[i],b=A[i+1],o=([x,z])=>[c+(x-c)*1.25,zs+(z-zs)*1.42];const p=o(a),q=o(b);k.face([[a[0],-.09,a[1]],[p[0],-.09,p[1]],[q[0],-.09,q[1]],[b[0],-.09,b[1]]]);k.face([[p[0],-.09,p[1]],[p[0],.0,p[1]],[q[0],.0,q[1]],[q[0],-.09,q[1]]])}})})))
 // ---- forecourt: expansion joints, planter below the gable, lamp standards, dividing wall with pots
 // planter below the gable: squared blocks in four courses under a cement coping, as in the photograph of 1956
 const trough=(x0,x1,y0,y1,z)=>{const o={h:[.13,.15],w:[.24,.46],wild:.02,rough:.012,joint:'#8d877a',tones:['#b3ac9d','#a59c8d','#bdb6a7','#9b9384','#aaa292'],born:()=>.45};k.side(x0,y0,x1,y0,0,L=>masonry(k,L,()=>FLOOR-.04,()=>z,{...o,seed:561}));k.side(x1,y0,x1,y1,0,L=>masonry(k,L,()=>FLOOR-.04,()=>z,{...o,seed:562}));k.side(x0,y1,x0,y0,0,L=>masonry(k,L,()=>FLOOR-.04,()=>z,{...o,seed:563}))
  k.stained(.5,()=>k.use('stucco','#cdc6b6',()=>{for(let i=0,n=round((x1-x0)/1.35);i<n;i++)k.piece({birth:.46},()=>k.box(x0-.04+(x1-x0+.08)*i/n,y0-.045,z,x0-.04+(x1-x0+.08)*(i+1)/n-.005,y0+.17,z+.065,''));k.piece({birth:.46},()=>{for(const x of [x0-.04,x1-.13])k.box(x,y0+.172,z,x+.17,y1,z+.065,'bkf')})}))
  k.piece({birth:.5},()=>k.use('ground','#54483c',()=>{const n=18;hide(k,[0,1,2,3].map(i=>Array.from({length:n+1},(_,j)=>{const x=mix(x0+.13,x1-.13,j/n);return [x,mix(y0+.17,y1,i/3),z+.005+.05*vn(x*2.7,i*1.3)]})))}))}
 trough(17.75,24.45,-36.4,-35.74,7.46)
 // raised walk of dark cement along the wing with a light kerb; dark floor where the cars stop under the porch
 for(let i=0,X=range(24.9,44.8,1.85);i<X.length-1;i++)k.piece({birth:.3+.01*i},()=>k.use('concrete',['#77736b','#726e66','#7b776f'][i*7%3],()=>k.box(X[i]+.004,-37.33,FLOOR-.05,X[i+1]-.004,-36.37,FLOOR+.1-(i%3)*.0012,'bk')))
 kerb(k,[[24.9,-37.41],[44.8,-37.41]],()=>FLOOR,{w:.17,h:.113,colour:'#c4bfb2',mat:'concrete',d:1.85});for(const x of [24.82,44.86])kerb(k,[[x,-37.33],[x,-36.37]],()=>FLOOR,{w:.16,h:.111,colour:'#c4bfb2',mat:'concrete'});k.piece({birth:.4},()=>{k.use('concrete','#77736b',()=>k.box(32.3,-36.366,FLOOR-.05,35.96,-35.71,FLOOR+.092,'bk'))}) // and up to the door
 k.piece({birth:.42},()=>k.use('concrete','#827d73',()=>k.face([[54.5,-43.1],[55.1,-40.6],[54.3,-38.8],[46.6,-36.38],[44.98,-36.38],[44.98,-37.45],[45.9,-38.2],[46.5,-39.6],[46.7,-43.1],[47.5,-43.95],[53.5,-43.95]].map(([x,y])=>[x,y,FLOOR+.028]))))
 // rain runs to a shallow channel behind the parapet and to gullies; covers of the drains and of the water main
 front56(k,()=>{gutterChannel(k,[[25.3,.98],[59.4,.98]],{z:FLOOR,w:.15,h:.016,colour:'#aaa598',bed:'#7a766c'});for(const x of [30.5,41.2,52.4])outlet(k,x,.98,FLOOR+.012,{s:.24,patch:null})
  // damp has drawn the filling's rain through the wall of small blocks: pipes of clay in its joints
  k.fine(()=>{for(let i=0,x=37.4;x<59;x+=2.7,i++)if(abs(x-39.7)>.8)k.piece({birth:.8},()=>weep(k,x,2.3+(i%2)*2.4))})})
 cover(k,27.6,-41.6,FLOOR+.004,12);cover(k,41.4,-40.1,FLOOR+.004,0,{square:.55});cover(k,57.6,-44.9,FLOOR+.004,30)
 {const x=11.02,y=-44.1,z=zFall(x,y);k.piece({birth:.7},()=>k.use('limewash',PALE,()=>{pier(k,x,y,z,1.02,.42);urn(k,x,y,z+1.01,.86)}))} // cement urn on the bank above the stair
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
   for(let i=0;i<4;i++){const a=-7.2+1.72*i,b=-35.9+1.88*i,c=a-3.4,d=b+3.1;k.piece({birth:.97},()=>k.side(a,b,c,d,0,l=>k.face([[0,-.05,zFall(a,b)+.022],[l,-.05,zFall(c,d)+.022],[l,.05,zFall(c,d)+.022],[0,.05,zFall(a,b)+.022]])))}})})
 for(const [x,y] of [[43.2,-46.7],[25.6,-44.6]])turn(k,WING,()=>.9,()=>standard(k,x,y))
 turn(k,WING,x=>sat((x-20)/60),()=>{const stop=(x,y,z,deg,i)=>k.piece({},()=>k.frame(x,y,z,deg,()=>{k.use('concrete',i%4===2?'#a79f8d':'#b9b4a8',()=>{const L=.82,q=(X,Y,h)=>[X,Y,h];k.face([q(-L,-.075,0),q(L,-.075,0),q(L-.03,-.05,.1),q(-L+.03,-.05,.1)]);k.face([q(L,.075,0),q(-L,.075,0),q(-L+.03,.05,.1),q(L-.03,.05,.1)]);k.face([q(-L+.03,-.05,.1),q(L-.03,-.05,.1),q(L-.03,.05,.1),q(-L+.03,.05,.1)]);k.face([q(L,-.075,0),q(L,.075,0),q(L-.03,.05,.1),q(L-.03,-.05,.1)]);k.face([q(-L,.075,0),q(-L,-.075,0),q(-L+.03,-.05,.1),q(-L+.03,.05,.1)])})}))
  for(let i=0;i<7;i++)stop(27.75+2.55*i,-46.12,FLOOR+.004,-1.1+(i%3-1)*.8,i);for(const i of [0,1,3,4,5,6])stop(58.9+2.6*i,-46.72,FLOOR+.004,-1.1+(i%3-1)*.7,i+3)})
 turn(k,SIGNS,()=>.3,()=>k.fine(()=>front56(k,()=>{const r=rng(1968),mend=(x,z,w,h,c)=>{const n=9,P=Array.from({length:n},(_,i)=>{const a=i/n*2*PI,q=.72+.28*r();return [x+cos(a)*w*q,-.0085,z+sin(a)*h*q]});k.piece({},()=>k.face(P,{tint:c}))}
  k.use('paintwall',WHITE,()=>{for(const [x,z,w,h,i] of [[27.6,7.2,.34,.07,0],[31.9,7.52,.2,.13,1],[38.4,7.3,.5,.1,2],[44.7,7.56,.16,.09,0],[49.3,7.22,.28,.08,1],[55.2,7.42,.42,.16,2]])mend(x,z,w,h,['#a9a498','#e3dfd5','#c9c4b7'][i]);for(const [x,w,h,i] of [[5.1,.07,.05,0],[9.05,.1,.05,0],[13,.13,.07,1],[15.9,.08,.05,0],[19.2,.12,.06,2],[23.1,.07,.05,0]])proud(k,x,()=>mend(x,bandZ(x)+.38,w,h,['#a39d90','#e3dfd5','#c4beb0'][i]))})})))
 // wall sign of the out-patient department near the temple
 turn(k,SIGNS,()=>.5,()=>front56(k,()=>{const w=6.4,x=66.2,T=[['養和醫院',{font:'serif',weight:700,size:190,colour:'#e9e4d6',gap:.35},1.12,4.0],['HONG KONG SANATORIUM & HOSPITAL',{font:'roman',weight:700,size:90,colour:'#e9e4d6'},.34,5.4],['日夜門診　假日照常',{font:'grotesk',weight:700,size:110,colour:'#f0d77a',gap:.1},.52,4.4],['24 HOURS OUTPATIENT SERVICE   ◄ ◄ ◄',{font:'grotesk',weight:700,size:80,colour:'#e9e4d6'},.3,5.2]]
  k.piece({},()=>{k.use('paint','#1f5a4c',()=>k.box(x,-.2,2.5,x+w,-.06,5.7,'k'));k.use('alu','#a9adab',()=>{for(const [a,b,c,d] of [[x-.05,2.45,x+w+.05,2.5],[x-.05,5.7,x+w+.05,5.75],[x-.05,2.5,x,5.7],[x+w,2.5,x+w+.05,5.7]])k.box(a,-.22,b,c,-.06,d,'k')})});let z=5.5;for(const [s,o,h,m] of T){const e=signs.text(s,{...o,padX:.03,padY:.05});let W=h*e.aspect,H=h;if(W>m){H*=m/W;W=m}z-=h;k.piece({},()=>k.sign(e,x+(w-W)/2,z+(h-H)/2,W,H,{y:-.207}));z-=.16}
 }))
}
// ---------------------------------------------------------------- planting, people and cars; the vegetation part draws what is asked for here
const FLOWP=SLIDE.map(f=>[f[0],f[1]]),FLOWS=lengths(FLOWP) // the way of the landslide of 1925: it took the trees along
const WHEN5=[[-2,1.1],[1.1,1.39],[1.39,2.58],[2.58,3.64],[3.64,9]] // when each plan of the ground holds
function planting({plant,person,car}){
 const mid5=[0,1.3,2,3,5],zAt=(x,y,a,b)=>level(x,y,mid5[WHEN5.findIndex(w=>(max(a,-1)+min(b,8))/2<w[1])]),r=rng(1922)
 const P=(kind,x,y,from,to,o={})=>plant(kind,x,y,o.z??zAt(x,y,from,to)+(o.dz||0),{s:1,rot:floor(r()*360),...o,from,to})
 const Q=(kind,u,v,from,to,o)=>P(kind,...garden(u,v),from,to,o)
 // ---- wood on the natural slope inside the lot
 const homes=[[RING.central,2.2,2,5],[[[16.5,-9.6],[41,-9.6],[41,.6],[16.5,.6]],1.5,2,4],[BLOCK46,1.6,2,4]],later=['tower','phase2','podium','bastion','hut','stairhouse','kiosk','ramp','bridge'].map(k=>RING[k]).filter(Boolean)
 const wild=(s,x,y)=>{if(!inside(s<3?OLDLOT:LOT,x,y))return false;const [z,m]=PLAN[s](x,y);return z===zHill&&m!==S.sprayed||z===zLow&&m!==S.sand},ST=STAIR22,STAIRLINE=[ST.top,[ST.top[0]+ST.along[0]*11,ST.top[1]+ST.along[1]*11]].map(p=>[p[0]+ST.out[0],p[1]+ST.out[1]])
 const VIEW=[[35.5,-61.5],[29.5,-53.5],[19,-43.5],[10,-36]] // kept open between the trees: the view up from the gate to the house
 const clear=(x,y,s,d)=>{for(const [a,b] of [[0,0],[d,0],[-d,0],[0,d],[0,-d]])if(!wild(s,x+a,y+b))return false;if(!s&&(abs(near(STAIRLINE,lengths(STAIRLINE),x,y)[0])<1.5+d||d>1&&abs(near(VIEW,lengths(VIEW),x,y)[0])<5))return false;for(const [R,m,a,b] of homes)if(s>=a&&s<b&&(inside(R,x,y)||edge(R,x,y)<m))return false;if(s===4)for(const R of later)if(inside(R,x,y)||edge(R,x,y)<2.6)return false;return true}
 const windows=(x,y,d,fn)=>{let a=-1;for(let s=0;s<=5;s++){const ok=s<5&&clear(x,y,s,d);if(ok&&a<0)a=s;if(!ok&&a>=0){fn(a?WHEN5[a][0]:-2,WHEN5[s-1][1]);a=-1}}}
 // Right of the South Wing the slope was cut to the bare rock while it was built (photograph of 1958). The slide of 1925 took the trees in its way.
 const swept=(x,y,m=5.2)=>abs(near(FLOWP,FLOWS,x,y)[0])<m
 const DECKLANE=[[-47.1,-2.7],[-40.2,3.3],[-60.3,26.4],[-67.2,20.4]] // the lane with the parked cars stands over the slope on the left since the tower was built: no crown grows through its deck
 const comes=(x,y)=>TURN[3][0]+(TURN[3][1]-TURN[3][0])*sat((digs(x,y)-2)/WAY) // when the pit of 1988 reaches a place
 const wood=(x,y,d,kind,o)=>windows(x,y,d,(a,b)=>{
  const z=(a<1?level(x,y,0):hillside(x,y))-.05,cut=x>54&&y>-34||x>43&&y>-8;if(d>1&&below(x,y)||trodden(x,y))b=min(b,7.05);if(inside(CLEARED,x,y)||inside(PANELS,x,y))b=min(b,5.4);if(b===3.64)b=min(b,comes(x,y));if(d>1&&inside(DECKLANE,x,y)){if(a>=3.6){r();return}b=min(b,3.64)}if(b<=a)return
  // Low and thin on the right-hand slope in the views up to 1931. What follows comes up slowly around it while the Central Block is built.
  const put=(u,v,q)=>{let w=q;if(x>36&&y>-34&&u<1.42){P(kind,x,y,u,min(v,1.62),{...q,s:q.s*(d>1?.46:.8)});if(v<=1.42)return;u=1.42;w={...q,span:.3}}if(cut&&u<3.3&&v>2.6){if(u<2.6)P(kind,x,y,u,2.6,w);if(v>3.3)P(kind,x,y,3.3,v,q)}else P(kind,x,y,u,v,w)}
  if(swept(x,y)&&a<.66){put(a,min(b,.675),{...o,z});if(b>1.42)put(1,b,{...o,s:o.s*.55,z})}else put(a,b,{...o,z})})
 // Since the stair and the path were laid: ferns, weeds and low bushes on the slope between them, cut back now and then
 {const g=rng(2014);for(let i=0;i<700;i++){const x=24+g()*50,y=-10+g()*25,q=g(),s=g(),e=(inside(GREEN4,x,y)?1:-1)*edge(GREEN4,x,y);if(e>-2.4+2.6*g()&&PLAN[4](x,y)[0]===zHill&&inside(LOT,x,y)&&!inside(BANK4,x,y)&&!trodden(x,y))plant(q<.42?'fern':q<.74?'brush':q<.9?'grass':'shrub',x,y,hillside(x,y)-.06,{from:7.06+g()*.12,to:9,s:q<.42?.6+.7*s:q<.74?.32+.34*s:q<.9?.7+.6*s:.4+.35*s,rot:floor(g()*360),v:floor(g()*4)})}}
 for(let i=0;i<205;i++)r() // the trees below keep their places
 let row=0;for(let y=-52;y<45;y+=3.9,row++)for(let x=-66;x<79;x+=4.7){const a=x+(row&1)*2.35+r.range(-1.3,1.3),b=y+r.range(-1.2,1.2),u=r(),v=r();if(u<.2)continue;const east=a>43;wood(a,b,1.7,v<.44?'tree':v<.66?'acacia':v<.76?'pine':v<.84?'bamboo':v<.9?'banyan':'sapling',{s:r.range(.62,.98)*(v>=.84&&v<.9?.62:1)*(east&&b<-34?.8:1),v:floor(r()*4)})}
 for(let y=-52;y<45;y+=2.9)for(let x=-66;x<79;x+=3.2){const a=x+r.range(-1.3,1.3),b=y+r.range(-1.2,1.2),v=r();if(v>.8)continue;wood(a,b,.7,v<.3?'brush':v<.5?'grass':v<.65?'fern':'shrub',{s:v<.3?r.range(.5,.9):v<.65?r.range(.8,1.4):r.range(.5,.95),v:floor(r()*4)})}
 const F=-2,O=1.05,Y=1.39,H=3.56,W=2.5,D=.665,A0=1.12 // from the start; to the first change, to the digging of the yard, to the end of the garden; to the new street wall; to the slide
 // ---- walls: ferns in the joints, creeper from the terrace
 const inWall=(kind,x,z,from,to,s)=>P(kind,x,streetY(x)-(kind==='fern'?.05:.04),from,to,{z,s,...(kind==='creeper'?{rot:atan2(streetY(x+.5)-streetY(x-.5),1)*DEG}:{})})
 for(let i=0;i<14;i++){const x=r.range(CORNER[0]+1,-33.5);inWall('fern',x,mix(pave(x,streetY(x))+.6,8.8,Math.pow(r(),.8)),F,3.6,r.range(.22,.5))}
 for(const [x,z,s] of [[-40.5,5.2,1.7],[-38.6,6.4,1.3],[-34.6,4.8,1.4]])inWall('creeper',x,z,F,3.6,s)
 for(let i=0;i<40;i++){const x=r.range(-32,24),z=mix(pave(x,streetY(x))+.5,x<3.8?copeAt(x)-1.3:steps(STAIRBAND,x)-.3,Math.pow(r(),.8));inWall('fern',x,z,2.75,3.6,r.range(.2,.44))}
 for(const [x,z,s] of [[-31.5,4.4,1.5],[-22,5,1.4],[-20.6,3.7,1.6],[-13,4.6,1.3],[-2.2,3.6,1.2],[6,2.4,1.5]])inWall('creeper',x,z,2.9,3.6,s)
 for(const [x,z,s] of [[37,2.2,1.1],[46,2,1],[58,1.7,1.2],[69,1.6,1]])inWall('creeper',x,z,F,W,s)
 // ---- 1922: a closed belt of dark trees along the street and down the right side, as in the views of 1923 to 1927; those before the white drive are gone in the view of 1932-33
 for(const [x,y,s,v,k,to] of [[-38.4,-30.2,.72,0,'tree',H],[-28.3,-35.4,.86,3,'tree',H],[-24,-38.1,.98,0,'tree',1.38],[-19.4,-41.5,.9,1,'tree',1.38],[-14.6,-44.7,1,2,'tree',1.38],[-9.7,-47,.92,0,'tree',1.38],[-4.6,-48.5,.86,3,'tree',Y],[.8,-49.5,.8,1,'tree',Y],[17.9,-50.7,.84,0,'tree',W],[15.9,-51.9,.74,2,'tree',W],[-17.4,-39.4,.62,1,'banyan',Y]])P(k,x,y,F,to,{s,v})
 for(const [x,y,s,v,k] of [[16.6,-14.3,.8,0,'tree'],[21.8,-13.7,.72,1,'tree'],[27,-15.3,1.1,0,'tree'],[32.4,-17.2,.95,3,'tree'],[36.8,-22.6,.74,0,'banyan'],[37.4,-29.6,1.12,1,'tree'],[35.4,-35,.94,2,'tree'],[38.8,-42.4,.9,0,'tree'],[33.6,-41.2,.6,3,'tree'],[23.6,-9.4,.54,2,'banyan'],[18.9,-41.6,.42,2,'tree'],[29.3,-19.2,.6,1,'acacia'],[26.2,-1.4,1,3,'tree'],[21,2.6,1.05,0,'tree'],[3.6,8.2,.96,2,'tree'],[-4.2,12,.9,1,'tree']])P(k,x,y,F,swept(x,y,6)?D:O,{s,v})
 for(let i=0;i<17;i++){const E=off(EDGE22,.62),L=lengths(E),[x,y]=along(E,L,2+i*1.95);if(y<-46||i<5)P('shrub',x,y,F,i<4?Y:O,{s:r.range(.5,.85),v:i%4})} // clipped growth over the parapets
 P('flame',-34.2,-32.2,.36,.7,{s:.36});P('flame',-34.2,-32.2,.68,1.12,{s:.7});P('flame',-34.2,-32.2,1.1,H,{s:.98}) // the photograph of about 1920 looks through here, that of about 1930 shows it grown
 // two tall palms with bushes at their feet and a dense dark tree before the tables, more palms and trees between them
 Q('palm',20.45,4.35,F,O,{s:.5,v:0});Q('palm',25.84,6.35,F,O,{s:.87,v:1});Q('tree',22.1,7.4,F,O,{s:.4,v:2});Q('tree',25.2,8.9,F,O,{s:.95,v:0});Q('areca',29.3,3,F,O,{s:1});Q('areca',19.9,-3.2,F,Y,{s:.85});Q('palm',19.4,-1.7,F,Y,{s:1.15,v:0});Q('tree',28.6,-5.6,F,Y,{s:.66,v:3})
 for(const [u,v,s,k] of [[20.3,5.2,.52],[21.6,5.5,.46],[19.6,5,.34],[23.2,6.2,.42],[26.6,6.9,.5],[24.6,7.2,.4]])Q('shrub',u,v,F,O,{s,v:floor(u*3)&3})
 for(const [u,v,s,kind,x] of [[39.4,7,.74,'tree',0],[44.6,14.6,.8,'tree',3],[33.2,21.2,.66,'acacia',1],[37,-.6,.5,'bauhinia',0]])Q(kind,u,v,F,D,{s,v:x})
 P('bauhinia',-21,-41.2,F,W,{s:.82});P('acacia',-17,-43.6,F,W,{s:.7})
 P('banyan',-47.2,-13.8,F,H,{s:.6,v:1});P('tree',-33,.4,F,1,{s:.8,v:2});P('tree',-24.5,3.4,F,H,{s:.75,v:0});P('bamboo',-41.6,-7.2,.36,H,{s:.8});P('bauhinia',-55.6,-18.2,F,H,{s:.8});P('sapling',-50.4,-24,F,H,{s:.9})
 const fill=(poly,n,from,to,kinds,up=.1)=>{const X=poly.map(p=>p[0]),V=poly.map(p=>p[1]);let i=0;for(let g=0;g<n*30&&i<n;g++){const u=r.range(min(...X),max(...X)),v=r.range(min(...V),max(...V));if(!inside(poly,u,v)||edge(poly,u,v)<.16)continue;const [k,s,o]=kinds[i%kinds.length];Q(k,u,-v,from,to,{...o,s:s*r.range(.85,1.15),dz:up});i++}}
 LENSES.forEach(([a,b,w],i)=>{const P=lens(a,b,w);if(i===2||i===3)fill(P,[24,15][i-2],F,O,[['flowerbed',.85,{v:3}],['planter',.75,{v:1}],['fern',.4],['planter',.6,{v:0}]]);else{fill(P,[44,26,0,0,15][i],F,O,[['brush',.46,{v:0}],['shrub',.42,{v:2}],['brush',.42,{v:3}],['shrub',.4,{v:0}]]);fill(P,[17,11,0,0,5][i],F,O,[['flowerbed',.7,{v:2}]],.4)}})
 HOUSEBEDS.forEach((p,i)=>fill(p,11,F,O,[['shrub',.6],['flowerbed',.85,{v:i?0:2}],['fern',.8],['shrub',.5]]))
 fill(BORDER22,30,F,O,[['shrub',.34],['flowerbed',.8,{v:3}],['planter',1],['fern',.6],['flowerbed',.7,{v:2}]]);fill(LOWBED,9,F,O,[['flowerbed',.7,{v:1}],['fern',.5],['flowerbed',.6,{v:3}]])
 shelf(STAGE22).forEach(([X,Y,h,s,c],i)=>Q(['planter','fern','planter','shrub'][i%4],STAGE22.x-X,STAGE22.v+Y,F,O,{s:s*[1,.8,1,.42][i%4],v:c%4,dz:h+.2*s}))
 // long grass where the mower does not reach, along the paths and round the posts
 {const g=rng(77),edge=(L,a,b,d=1)=>{const S=lengths(L);for(let s=d*g();s<S.at(-1);s+=d*(.45+1.1*g())){const [x,y,dx,dy]=along(L,S,s),o=(g()-.5)*.1;P('grass',x-dy*o,y+dx*o,a,b,{s:.2+.16*g(),v:0,rot:floor(g()*360)})}};for(const L of [off(POTLINE,.08),off(POTLINE,-1.43),off(LINEC,.8),off(LINEC,-.8)])edge(G(L),F,O);edge(off(DRIVE.slice(8),HALF+.12),F,H,1.3);edge(G([[-.95,8.74],[2.58,10.52],[4.85,12.1],[7.18,13.76]]),A0,Y,.9);edge(off(PERG,1.28),A0,Y,1.1);for(const s of [-1.24,1.24])edge(off(LINE32,s).slice(12,19),1.96,H,.9)}
 // the pots of the curved path, a row of low plants on the middle lawn, bushes where the ways meet above the landing
 PATHPOTS.forEach(([u,v,s],i)=>{const k=[['planter',.85],['planter',.95],['planter',1],['planter',.85],['fern',1.05],['planter',.8],['planter',1.25,{v:1}],['planter',.9],['planter',1],['flowerbed',.42]][i%10];Q(k[0],u,v,F,O,{s:k[1]*s,v:i%4,...k[2],dz:.16*s})})
 for(let i=0;i<9;i++)Q('shrub',16.86-.05*i+.12*sin(i*2),9.75+i*.45,F,O,{s:.25,v:3});for(let i=0;i<6;i++)Q('fern',17.8+.16*(i%2),10+i*.62,F,O,{s:.42})
 for(const [u,v,s] of [[22.7,21.4,.55],[21.6,21.9,.46],[23.4,22.4,.5],[19.3,26.4,.5],[19.7,28.6,.55]])Q('shrub',u,v,F,O,{s,v:3})
 PANS.forEach((d,i)=>{const a=(d-90)/DEG,c=[AXIS+cos(a)*2.65,14.9-sin(a)*2.65];for(const [q,h,z] of [[0,.49,1.13],[1,.42,1.33],[-1,.38,1.26]])Q('shrub',c[0]-sin(a)*.17*q,c[1]-cos(a)*.17*q,F,O,{z:Z22+z,s:h-.03*(i%3),v:(i*3+q)%11===4?3:[1,0,2][(i+q+3)%3]});if(i%3)Q('fern',...c,F,O,{z:Z22+1.3,s:.7,v:1})})
 for(const [u,v,q] of [[-.7,-.6,.95],[.55,-.8,.9],[.9,.4,1],[-.5,.8,.92],[-1.2,.2,.85],[1.4,-.3,.86]])Q('shrub',AXIS+u,14.9+v,F,O,{z:Z22+.7,s:q,v:round(q*50)%4})
 for(const [u,v,k,s] of [[-.2,-.1,'grass',1.05],[.55,.35,'grass',.9],[-.6,.45,'fern',.9],[.2,-.65,'fern',.8],[-.75,-.45,'shrub',.4]])Q(k,AXIS+u,14.9+v,F,.66,{z:Z22+.86,s,v:1});for(let i=0;i<6;i++)Q('fern',AXIS+cos(i)*.6,14.9+sin(i)*.6,.7,O,{z:Z22+.82,s:.34})
 for(let i=0;i<6;i++){const L=TEAEDGE.slice(6),t=i/5,a=along(L,lengths(L),t*lengths(L).at(-1));Q('potted',a[0]+.4,-a[1],F,D,{v:[1,7,2,6][i%4],s:.85})}
 for(let i=0;i<9;i++){const a=i*2.4,q=.95*Math.sqrt((i+.5)/9);Q('flowerbed',-5.2+cos(a)*q,16.6+sin(a)*q,F,Y,{s:.55,v:i%3,dz:.12})}Q('topiary',-5.2,16.6,F,Y,{s:.8,v:1,dz:.1})
 for(let i=0;i<11;i++){const [x,y]=driveAt(15+i*1.9,-HALF-.75);P('hedge',x,y,F,H,{z:lawn(vOf(x,y)),s:1.15,rot:-25})}
 // ---- about 1930: clipped bushes, pergola, pots and palms at their measured places
 const A=1.12;Q('tree',23.4,34.7,A,1.38,{s:.98,v:0});Q('topiary',10.95,15.06,A,Y,{s:1.24,v:0});Q('topiary',11.53,13.17,A,Y,{s:1.2,v:1});Q('shrub',4.56,12.37,A,Y,{s:.6});Q('flame',1.61,10.19,A,Y,{s:1.04});Q('acacia',14.19,20.37,A,Y,{s:.29});Q('shrub',4.85,10.47,A,Y,{s:.5})
 Q('cypress',23.73,17.46,A,Y,{s:1.55,v:1});Q('norfolk',29.64,13.4,A,Y,{s:1,v:0});Q('tree',28.4,7.75,A,Y,{s:.62,v:3});Q('frangipani',27.42,4.17,A,Y,{s:1.3});for(const [u,v,s] of [[21.22,.36,1.02],[22.93,.15,.9],[22.18,-2.15,1.08]])Q('areca',u,v,A,Y,{s})
 for(const [u,v] of [[11.25,8.14],[12.92,7.29],[14.58,6.58]])Q('fanpalm',u,v,A,Y,{s:.62,v:1});Q('fern',12.24,8.32,A,Y,{s:1.4})
 const top=(L,w,up,n,down=.12)=>{const S=lengths(L),m=round(S.at(-1)/.92);for(let i=0;i<m;i++){const [x,y,dx,dy]=along(L,S,(i+.5)*S.at(-1)/m),rot=atan2(dy,dx)*DEG;for(let j=0;j<n;j++){const o=((j+.5)/n-.5)*w;P('hedge',x-dy*o,y+dx*o,A,Y,{z:zAt(x,y,A,Y)+up-(abs(j-(n-1)/2)>1?down:0),s:1.08,rot})}}}
 top(PERG,2.5,1.92,5);top(FRONTPERG,2.6,1.5,5,.34) // the creepers hang through the beams
 for(const L of [PERG,FRONTPERG])for(const s of [-1.12,1.12]){const o=even(off(L,s),1.55),d=unit(L[0],L.at(-1));o.forEach(([x,y],i)=>{const rot=atan2(d[1],d[0])*DEG+(s>0?180:0);P('creeper',x,y,A,Y,{s:.5+.12*sin(i*2.1),dz:1.52,rot});if(i===(s<0?0:1))P('creeper',x,y,A,Y,{s:1.05,dz:.1,rot})})} // a fringe under the leaves, and one post at each front end grown over
 {const B=even(off(BORDER,.7),.62);B.forEach(([x,y],i)=>P(i%4===3?'flowerbed':'shrub',x,y,A,Y,{s:i%4===3?.8:.42+.1*sin(i*1.7),v:i%4,dz:.34}));const E=even(off(PERG,1.7),.8);E.forEach(([x,y],i)=>P(i%3?'shrub':'flowerbed',x,y,A,Y,{s:i%3?.42:.8,v:i%3,dz:.1}))}
 for(let i=0;i<13;i++){const t=PI*i/12,[b,a]=ARCH,q=.5-.5*cos(t);P('shrub',mix(a[0],b[0],q),mix(a[1],b[1],q),A,Y,{dz:i<2||i>10?.2+min(i,12-i)*.75:1.05+.98*sin(t),s:.36})}
 RIM31.forEach(([x,y],i)=>P(i%5===4?'fern':'planter',x,y,A,Y,{z:Z31+.92,s:i%5===4?.55:1.12,v:i%4}));ROCKS31.forEach(([x,y],q)=>{for(let i=0;i<5;i++)P(['planter','fern','shrub','grass','planter'][i],x+.3*cos(i*2.2+q),y+.3*sin(i*2.2+q),A,Y,{z:Z31+.42,s:[1.1,.6,.42,.9,.9][i],v:(i+q)%4})})
 WALKPOTS.forEach(([x,y,s],i)=>i===1?P('cypress',x,y,A,Y,{s:.62,v:1,dz:.5}):P('shrub',x,y,A,Y,{s:.3*s,dz:.27*s,v:i%4}))
 {const S=lengths(ARC),L=S.at(-1);for(let s=.62,i=0;s<L-.4;s+=.57,i++){const [x,y]=along(ARC,S,s);P('shrub',x,y,A,H,{dz:.96,s:.34,v:i%4})}}
 for(let i=0;i<17;i++){const [x,y]=along(DOTS,lengths(DOTS),i*.6);P('grass',x,y,A,Y,{s:.3,v:0})}
 // young trees on the filling, grown up by the time of the view of 1932-33: the dark group beside the gatehouse
 for(const [x,y,s,v,k] of [[22.6,-50.6,.8,0,'tree'],[21.4,-45.2,.86,1,'tree'],[31.8,-44.6,.7,3,'tree'],[36.6,-45.2,.72,0,'tree'],[34.6,-41.4,.66,2,'tree'],[23.4,-47.6,.7,1,'acacia'],[39.2,-42.2,.6,0,'bauhinia'],[19.6,-51,.82,3,'tree'],[23.6,-51.6,.66,1,'tree'],[30.9,-50.8,.7,0,'tree'],[31.4,-46.9,.84,2,'tree'],[19.8,-41.9,.8,0,'tree'],[34.6,-44.4,.8,3,'tree'],[38.9,-45,.7,1,'tree'],[33.6,-38.6,.74,1,'acacia']]){P(k,x,y,1.2,Y,{s:s*.55,v});P(k,x,y,Y,W,{s,v})}
 // ---- 1932 to the 1950s: yard, white drive and beds
 const C=1.96,M=2.56;for(const [x,y,s,v] of [[3.3,-16.2,.8,1],[2.7,-14.7,.7,7],[2,-12.7,.8,2],[1.5,-10.2,.8,6],[7.1,-27.4,.85,0],[7.7,-30.9,.8,3]])P('potted',x,y,C,H,{s,v});for(const s of [-1.95,1.95]){const [x,y]=from(4.55,s);P('topiary',x,y,2.15,2.53,{s:.6,v:1,dz:.98})}
 for(const [i,s] of [1,1.1,1,1.2].entries()){const S=lengths(CWALL),[x,y,dx,dy]=along(CWALL,S,S.at(-1)*(.3+i*.17));P('creeper',x+dy*.03,y-dx*.03,C,H,{s,z:FLOOR+.06,rot:atan2(dy,dx)*DEG})}
 // bedding set out in rows for the opening, taller things in the middle, low flowers along the edge
 AXES33.forEach((a,i)=>rows33(i,.62,.66).forEach(([x,y,q,n])=>{const m=abs(q),e=(n*5+q*3+i)%9;if(e===8)return;const k=m>1?['flowerbed',.42]:m?['planter',.62]:e%3?['shrub',.34]:['fern',.62];P(k[0],x+.05*sin(n*3+q),y+.05*cos(n*2+q),1.9,M,{s:k[1]*(.85+.04*e),v:m>1?(i+(n>>2))%4:(n+i)%4,dz:.12,span:.07})}))
 {const K=even([[24.6,-37.4],[16.4,-37.05],[14.6,-36.55]],.95);K.forEach(([x,y])=>P('hedge',x,y+.25,C,M,{s:.8,rot:2}));for(const [x,y,s] of [[18.4,-40.9,.7],[22,-42.6,.8],[14,-43.4,.75],[30.6,-40.4,.8]])P('shrub',x,y,C,M,{s});for(let i=0;i<4;i++)P('flowerbed',19.6+i*.28,-37.05,C,M,{s:.45,v:i%3,dz:.12})}
 for(let i=0;i<34;i++){const s=-8.4+i*.5;if(abs(s)<2.2||s>4.6&&s<6)continue;for(const q of [.75,1.5]){const [x,y]=from(q+.08*sin(i*2.1),s);P(i%3?'planter':'flowerbed',x,y,2.02,M,{s:(i%3?.62:.4)*(q>1?.8:1),v:(i+round(q))%4,dz:.02})}} // low plants along the wards, set out in the year of the opening
 P('acacia',7.3,-43.9,1.36,H,{s:1.36,v:1,rot:30}) // the views of 1956 to 1960 put it here, 10.5 m high; it stands before the building of the Central Block begins
 P('tree',9.38,-35.46,1.97,W,{s:.72,v:3}) // the dark tree before the entrance front in the view of 1932-33, on its line of sight and clear of the walk
 P('areca',2,-43.4,1.5,H,{s:.84});P('areca',.4,-42.2,1.5,H,{s:.7});P('frangipani',29.6,-37.6,C,M,{s:1.1})
 // trees round the car park, from the view of about 1960, and bushes over the street wall
 for(const [x,y,s,v,k] of [[-17.4,-27.3,.5,2,'tree'],[-13.2,-26.6,.42,1,'tree'],[-5,-20.6,.66,0,'tree'],[-.8,-19.7,.7,3,'tree'],[2.6,-22.8,.52,2,'tree'],[-15,-40.6,.8,0,'tree'],[-21,-38.6,.86,1,'tree'],[-26.4,-36.8,.7,3,'tree'],[-13.4,-42.6,.5,1,'acacia']]){P(k,x,y,2.05,2.6,{s:s*.7,v});P(k,x,y,2.6,H,{s,v})}
 // By then tall trees hid the garden front of the old house, and others stood before the ward block; they were cut before the house came down.
 for(const [x,y,s,v,k] of [[...garden(2.6,5.8),1,0,'tree'],[...garden(6.9,6.8),1.02,3,'tree'],[...garden(11.6,6.4),.98,1,'tree'],[...garden(15.4,7.4),.84,0,'tree'],[-5.1,-11,.84,3,'tree'],[12.1,-22.6,.6,2,'tree'],[11,-27.3,.8,1,'acacia'],[14.2,-30.6,.56,3,'tree']]){P(k,x,y,2.06,2.6,{s:s*.62,v});P(k,x,y,2.6,3.49,{s,v})}
 for(const [x,y,s] of [[1.6,-21.1,.9],[2.9,-22.7,1.1],[4.4,-24.2,1],[5.6,-25.4,1.15],[6.7,-27,.9],[7.8,-28.4,1.1],[8.9,-30.2,1],[9.6,-31.7,.9],[10,-33.3,1.1]])P('shrub',x,y,2.8,3.56,{s,v:round(x*3)&3})
 P('tree',-46.6,-11.6,1.6,H,{s:.78,v:2});for(const [x,y,v] of [[-48.3,1,0],[-45.4,-2.6,1]])P('palm',x,y,2.3,v?3.3:3.6,{s:(24-zAt(x,y,2.3,3.6))/8.8,v});for(const [x,y,s] of [[-9.6,-43.2,1],[-7.8,-43.7,1.05],[-5.4,-44.3,.9],[-3,-44.8,1.1],[-.6,-45.1,.95],[1.8,-45.4,1.1],[-17.4,-40.6,1],[-19.8,-39.7,.9]])P('shrub',x,y,2.6,3.3,{s,v:round(x)&3})
 // ---- the forecourt and stair of 1956
 const N=2.95,E=3.6;for(let x=25.1,i=0;x<59.4;x+=.7,i++)P('potted',x,-47.176+.52-x*.01946,N,E,{z:7.66,s:.78,v:[1,7,3,2,7,1,6][i%7]})
 const st=(x,y,z,i,s=.82)=>P('potted',x,-47.176+y-x*.01946,N,E,{z,s,v:[2,1,7,2,4][i%5]});const up=x=>max(0,11.5-x)*.0988;for(let i=0;i<6;i++){st(8.07+i*.605,.42+up(8.07+i*.605),copeZ(7.77+i*.605)+.08,i);st(17.72+i*.7,.42,copeZ(17.4+i*.7),i+2)}for(let i=0;i<7;i++)st(12.4+i*.7,.42,5.76,i+1);for(let i=0;i<3;i++)st(22.1+i*.75,.4,4.18,i+3);for(let i=0;i<7;i++)st(12.35+i*.7,1.9,6.3,i*3+1,.7);for(let i=0;i<5;i++)st(17.9+i*.75,1.9,5.6,i*2,.7)
 for(const [x,z,s] of [[9.2,5.6,1.05],[10.6,5.2,1.1],[18.6,4.4,1.5],[20.6,3.6,1.8],[22.3,3.4,1.9]])P('creeper',x,-47.176+2.02-x*.01946+max(0,11.5-x)*.0988,N,E,{z,s,rot:-1})
 for(let i=0;i<30;i++){const x=12.2+i*.372;P('creeper',x,-47.176+1.93-x*.01946,N,E,{z:min(FLOOR-1.8,steps(STAIR,x)+.25+1.2*((i*.618)%1)),s:.78+.2*((i*.37)%1),rot:-1,v:i%3?1:0})}
 for(let i=0;i<12;i++)P('shrub',18.1+i*.53,-36.05,2.9,E,{z:7.5,s:.36,v:i%4});for(let i=0;i<9;i++)P('potted',66.35-.02*i,-33.2-i*1.55,N,i<4?3.09:3.12,{z:7.96,s:.7,v:[1,2,7][i%3]})
 for(const [x,y,s] of [[74.6,-33,.9],[76.4,-26,.8],[76.2,-44,.7]])P('shrub',x,y,2.8,3.09,{s})
 // the open cut behind the new front wall: grass and weeds hang over its broken edge
 {const g=rng(1952);for(let i=0;i<64;i++){const x=12.6+66*g(),d=.02+.45*g(),q=g(),s=g();plant(q<.6?'grass':q<.8?'fern':'brush',x,...CUT(x,d),{from:2.6+.02*g(),to:2.72+.12*g(),s:q<.6?.45+.5*s:q<.8?.3+.3*s:.2+.2*s,v:floor(g()*4),rot:floor(g()*360)})}}
 // ferns and creepers in the clefts of the rock at that end
 {const g=rng(1958);for(const {P:B,c,D} of rocks58()){const t=B.reduce((a,b)=>b[1]>a[1]?b:a),x=mix(t[0],c[0],.12*g()),z=t[1]-.03,q=g(),s=g(),v=floor(g()*4),turned=floor(g()*360);if(q>.62||z>6.7||z<2.1)continue // rooted in the soil of the joints, each another plant
  plant(q<.2?'grass':q<.34?'fern':q<.46?'brush':q<.55?'creeper':'shrub',x,rockY(x,z)-D(x,z)*.7,z-.02,{from:2.87+.1*s,to:3.09,s:q<.2?.32+.4*s:q<.34?.22+.3*s:q<.46?.16+.16*s:q<.55?.34+.3*s:.14+.16*s,v,rot:q>=.46&&q<.55?-1:turned})}}
 for(let i=0;i<11;i++)r()
 // ---- people
 const Z=(kind,x,y,from,to,face,o={})=>person(kind,x,y,o.z??zAt(x,y,from,to),{face,from,to,...o}),V=(kind,u,v,from,to,face,o)=>Z(kind,...garden(u,v),from,to,face,o)
 V('visitor1920',9.9,24.6,-1,1.03,135);V('visitor1920',10.5,25.1,-1,1.03,140);V('visitor1920',-1.4,6.2,-1,1.03,-40);V('gardener',13.6,18.6,-1,1.03,20);V('visitor1920',18.6,7.6,-1,1.03,200);V('amah',22.3,11.3,-1,1.03,60);V('visitor1920',30.6,9.2,-1,.64,-120);V('visitor1920',36.8,14.8,-1,.64,30);V('nurse1920',13.9,3.2,-1,1.38,-60);V('patient',17.5,12.3,-1,1.03,-50);V('visitor1920',10.6,38.4,-1,1.03,140);V('coolie',18.2,22.9,-1,1.03,205)
 Z('porter',28.2,-52.6,-1,1.02,-90);Z('coolie',26.9,-47.4,-1,1.03,95);Z('visitor1920',21.2,-26.4,-1,.64,120);Z('visitor1920',22.1,-25.8,-1,.64,215);Z('nurse1920',25.4,-31.6,-1,1.03,150)
 Z('gardener',-17.63,-27.88,-1,1.36,40);V('visitor1920',-3.2,.8,-1,1.03,70);for(const [u,v,f] of [[31,12,30],[34.4,15,-70],[27.4,18.8,160],[25.2,24.4,-20],[21.4,31,100]])V('coolie',u,v,.76,.93,f)
 V('gardener',26.2,18.8,1.12,1.38,110);V('amah',22.1,15.5,1.12,1.38,150);V('nurse1930',20.3,8,1.12,1.38,-140);V('visitor1920',.1,14.3,1.12,1.38,30);Z('worker1930',8.2,-24.4,1.44,1.8,60);Z('worker1930',20.6,-37.6,1.44,1.94,-20);Z('worker1930',27.6,-39,1.44,1.94,80)
 Z('nurse1930',8.8,-24.6,1.99,2.6,-150);Z('visitor1920',14.2,-38.2,1.99,2.6,120);Z('visitor1920',20.4,-38.7,1.99,2.6,-10);Z('nurse1950',27.4,-39.6,2.99,3.6,-160);Z('visitor1950',33.4,-38.8,2.95,3.6,-90);Z('visitor1950',30.2,-41.2,2.95,3.6,40);Z('visitor1950',14.4,-46.3,2.95,3.6,170,{z:5});Z('visitor1950',56.4,-41.4,2.95,3.6,150);Z('worker1950',9.6,-40.6,2.95,3.5,-10);Z('visitor1950',33.2,-46.9,2.95,3.6,90,{z:1.1});Z('worker1950',47,-43.4,2.75,2.9,30);Z('worker1950',24,-43.6,2.72,2.92,-60);Z('worker1950',38,-46.1,2.72,2.92,190)
 // ---- cars
 const R=(kind,x,y,from,to,face,o={})=>car(kind,x,y,o.z??zAt(x,y,from,to),{face,from,to})
 R('sedan1920',...garden(-2.6,5.2),-1,.64,-42);R('sedan1920',...garden(-2.6,5.2),.95,1.12,-42);R('rickshaw',25.1,-55.5,-1,1.4,4,{z:hillside(25.1,-55.5)});R('rickshaw',37.2,-55.8,-1,1.4,10,{z:hillside(37.2,-55.8)})
 R('sedan1930',...garden(1.52,11.29),1.14,1.38,-36);R('sedan1930',...garden(4.4,9.6),1.98,2.5,140);R('ambulance1950',-.4,-25.4,2.3,2.53,28)
 R('sedan1950',33.4,-43.9,2.97,3.2,-46);R('sedan1950',58.4,-45.4,2.97,3.05,133);R('sedan1950',60.6,-41.4,2.97,3.05,133);R('taxi',29.4,-44.8,2.97,3.2,-46)
 for(const [i,[x,y,f]] of [[-1.4,-29.2,40],[.1,-33.5,34],[2.7,-31.9,40],[-7.7,-36.9,128],[-5.4,-40.6,40],[-2.8,-38.6,38]].entries())R(i===2?'taxi':'sedan1950',x,y,2.8,3.3,f) // where they stood about 1960
 for(const [i,x] of [28.9,31.45,35,40.1,42.6].entries())R(i===2?'taxi':'sedan1970',x-1.55,-44.5,3.24,3.6,109);for(const [i,x] of [58.9,61.5,69.3,71.9].entries())R(i===1?'ambulance':'sedan1970',x,-44.9,3.24,3.6,90);for(let i=0;i<3;i++)R('sedan1970',-8+1.72*i,-33.4+1.88*i,3.3,3.46,138)
}
// ---------------------------------------------------------------- assembly
const SPREAD={spread:.06}
// ---------------------------------------------------------------- the pit of 1988 and 1989
// No picture shows its walls. The deep part before the Central Block is held by sheet piles with two walings, tubes from side to side and across the corners, as pits in
// this soil were; the piles are driven before anything is dug, so the ground hides them until the bank has passed. The entrance path of the Central Block runs out over
// the edge and stands on trestles, its paving on a wall of blocks. A digger works on the floor behind until the piling starts.
const PIT={x0:-6.6,x1:10.6,y0:-37,y1:-17.5,low:-2.75},ENTRY={a:[9.26,-14.12],b:[14.26,-24.14],under:7.03}
function pit88(k){
 const RUST=['#6b4a3a','#775241','#5e4437','#81604c','#6f4d3b'],r=k.rand,low=k.detail<.6
 // x along the edge, the pit on the side of negative y: the frame of every run turns its back to the earth
 const pile=(x0,y0,x1,y1,b)=>k.side(x0,y0,x1,y1,0,L=>{const n=round(L/(low?1.1:.55)),w=L/n;for(let i=0;i<n;i++)k.piece({birth:b},()=>{const x=i*w,t=6.62+.09*r(),c=pickOf(RUST,r),P=[[0,-.03],[.16,-.03],[.34,-.27],[.66,-.27],[.84,-.03],[1,-.03]].map(([u,v])=>[x+u*w,v]);k.use('rust',c,()=>{for(let j=0;j<5;j++){const [a,d]=P[j],[e,f]=P[j+1];k.face([[a,d,PIT.low],[e,f,PIT.low],[e,f,t],[a,d,t]]);k.face([[e,f+.012,5.9],[a,d+.012,5.9],[a,d+.012,t],[e,f+.012,t]]);k.face([[a,d,t],[e,f,t],[e,f+.012,t],[a,d+.012,t]])}})})})
 const beam=(a,b,h=.17,w=.15)=>{const L=hypot(b[0]-a[0],b[1]-a[1]);k.frame(a[0],a[1],a[2],atan2(b[1]-a[1],b[0]-a[0])*DEG,()=>{k.box(0,-w,h-.02,L,w,h,'');k.box(0,-w,-h,L,w,-h+.02,'');k.box(0,-.012,-h+.02,L,.012,h-.02,'tb')})}
 const {x0,x1,y0,y1}=PIT
 pile(x0,-41.2,x0,y1,.12);pile(x0,y1,x1,y1,.12);pile(x1,y1,x1,y0-.1,.12) // west, back and east; towards the street lies the shallow trench
 for(const [z,b] of [[4.75,.6],[1.35,.56]])k.piece({birth:b},()=>k.use('rust','#744f3d',()=>{const d=.46;for(const [p,q] of [[[x0+d,y0],[x0+d,-32.4]],[[x0+d,-29.1],[x0+d,y1-.3]],[[x0+.3,y1-d],[x1-.3,y1-d]],[[x1-d,y1-.3],[x1-d,y0]]])beam([...p,z],[...q,z])}))
 for(const [z,b] of [[4.75,.8],[1.35,.76]])k.piece({birth:b},()=>k.use('paint','#8a6a35',()=>{const d=.62,n=low?7:12;for(const [p,q] of [[[x0+d,-26],[x1-d,-26]],[[x0+d,-21.6],[x0+4.7,y1-d]],[[x1-d,-21.6],[x1-4.7,y1-d]]]){k.tube([[...p,z],[...q,z]],.17,n);const u=unit(p,q);for(const [e,s] of [[p,1],[q,-1]])k.tube([[e[0]-u[0]*.05*s,e[1]-u[1]*.05*s,z],[e[0]+u[0]*.04*s,e[1]+u[1]*.04*s,z]],.29,n)}}))
 k.piece({birth:.7},()=>k.use('rust','#6b4a3a',()=>{k.box(1.87,-26.13,PIT.low,2.13,-25.87,5.05,'b');for(const z of [1.1,4.5])k.box(1.72,-26.3,z,2.28,-25.7,z+.08,'')})) // the post that carries the long tubes at their middle
 // ---- under the paving before the doors
 const {a,b,under}=ENTRY,d=unit(a,b),out=[d[1],-d[0]],at=(s,o,z)=>[a[0]+d[0]*s+out[0]*o,a[1]+d[1]*s+out[1]*o,z],L=hypot(b[0]-a[0],b[1]-a[1]),m=L/2
 k.piece({birth:.2},()=>k.use('ashlar','#a09a8d',()=>{for(const [s0,s1,o] of [[.02,m-1.62,-.05],[m+1.62,L-.02,-.05]]){const p=at(s0,o,0),q=at(s1,o,0);k.side(q[0],q[1],p[0],p[1],0,W=>k.box(0,0,6,W,.24,under,'b'))}const p=at(L-.05,-.05,0),q=at(L-.05,-2.03,0);k.side(p[0],p[1],q[0],q[1],0,W=>k.box(0,-.2,6,W,.02,under,'b'));for(const s of [m-1.6,m+1.6]){const p=at(s,-.05,0),q=at(s,.62,0);k.frame(p[0],p[1],0,atan2(q[1]-p[1],q[0]-p[0])*DEG,()=>k.box(0,-.12,6,.67,.12,under,'b'))}}))
 k.piece({birth:.3},()=>{const S=[m-1.42,m,m+1.42],O=[.95,2.38];k.use('rust','#75503e',()=>{for(const o of O)for(const s of S){const p=at(s,o,0),foot=p[0]<x1?PIT.low:6.2;k.frame(p[0],p[1],0,atan2(d[1],d[0])*DEG,()=>{for(const e of [-.09,.09])k.box(-.09,e-.008,foot,.09,e+.008,under-.24,'b');k.box(-.008,-.09,foot,.008,.09,under-.24,'b')})}
  for(const o of O)beam(at(m-1.62,o,under-.12),at(m+1.62,o,under-.12),.11,.09);for(const o of O)for(const i of [0,1]){const [p,q]=[S[i],S[i+1]];k.tube([at(p,o+.1,i?6.3:1.2),at(q,o+.1,i?1.2:6.3)],.035,5);k.tube([at(p,o+.1,i?-2.4:1.2),at(q,o+.1,i?1.2:-2.4)],.035,5)}})})
 k.piece({birth:.16},()=>k.frame(-22.53,-26.84,0,41,()=>k.use('concrete','#8a857a',()=>k.box(-2.45,-1.45,3.3,2.45,1.15,6.41,'b')))) // the slab of the tower's hoist lies half over the ramp: a block of mass concrete carries it
 // the outer walls of the Central Block stand on their footing, the porch and the corners of the South Wing's stair tower on piers until the new deck takes them up
 for(const [p,q] of [[[3.2,2.4],[3.2,-5]],[[3.2,-5],[4.85,-4.98]],[[4.85,-4.98],[3.2,-7.6]],[[3.2,-7.6],[5.9,-9.3]],[[5.9,-9.3],[6.66,-8.1]],[[6.35,-8.06],[9.8,-10.62]],[[9.8,-10.62],[11.13,-13.29]]])k.piece({birth:.02,style:'show'},()=>k.use('ashlar','#a09a8d',()=>k.side(...p,...q,0,L=>k.box(0,0,6,L,.24,7.02,'b'))))
 for(const [x,y] of [[46.45,-43.65],[53.15,-43.65],[46.7,-40.05],[54.1,-40.05]])k.piece({birth:.02,style:'show'},()=>k.use('concrete','#8a857a',()=>k.box(x-.38,y-.38,-.9,x+.38,y+.38,7.02,'b')))
 // ---- the digger: tracks, turntable, cab on the left, cover over the engine, arm in three parts with its rams, and what it has heaped up
 k.piece({birth:.97},()=>k.frame(5.4,-10.6,6.42,152,()=>{const Y='#b8912f',D='#393b3a'
  k.use('iron',D,()=>{for(const s of [-1,1]){const P=[];for(const [c,q] of [[1.45,-PI/2],[-1.45,PI/2]])for(let i=0;i<=5;i++)P.push([c+.42*cos(q+PI*i/5),.42+.42*sin(q+PI*i/5)]);const y0=s*1.2-.27,y1=s*1.2+.27;k.face(P.map(([x,z])=>[x,y0,z]));k.face(P.map(([x,z])=>[x,y1,z]).reverse());P.forEach((p,i)=>{const q=P[(i+1)%P.length];k.face([[p[0],y0,p[1]],[p[0],y1,p[1]],[q[0],y1,q[1]],[q[0],y0,q[1]]])})}k.box(-.8,-.95,.3,.8,.95,.8,'');k.cylinder(0,0,.8,1.0,.62,.62,16)})
  k.fine(()=>k.use('iron','#2c2e2d',()=>{for(const s of [-1,1])for(let x=-1.7;x<1.75;x+=.19)k.box(x-.03,s*1.2-.28,.835,x+.03,s*1.2+.28,.875,'b')}),.5)
  k.use('paint',Y,()=>{k.box(-2.15,-1.2,1.0,1.05,1.2,1.32,'');k.box(-2.0,-1.17,1.32,-.55,1.17,2.12,'b');k.box(-.55,-1.17,1.32,1.0,-.35,1.7,'b');k.box(.1,.3,1.32,1.55,1.16,1.55,'b');k.box(.1,.3,2.55,1.4,1.16,2.72,'')
   for(const [x,y] of [[.14,.34],[.14,1.12],[1.36,.34],[1.36,1.12]])k.box(x-.045,y-.045,1.55,x+.045,y+.045,2.55,'tb')})
  k.use('iron','#55524a',()=>k.box(-2.55,-1.15,1.05,-2.15,1.15,1.95,''));k.glass(.18,1.6,1.32,2.52,{y:.31,type:'clear'});k.frame(1.4,.34,0,90,()=>k.glass(.02,1.6,.76,2.52,{y:0,type:'clear'}));k.frame(1.32,1.15,0,180,()=>k.glass(0,1.6,1.14,2.52,{y:0,type:'clear'}));k.use('flat','#2a2b2a',()=>k.box(.35,.5,1.55,.85,.98,2.1,'b'))
  k.fine(()=>k.use('iron','#2c2e2d',()=>{for(let i=0;i<7;i++)k.box(-1.85+i*.17,-1.185,1.5,-1.77+i*.17,-1.17,2.0,'k');k.cylinder(-1.6,-.6,2.12,2.6,.05,.05,8)}),.5)
  const arm=(P,h,w,c=Y)=>k.use('paint',c,()=>{for(let i=0;i<P.length-1;i++){const [a,b]=[P[i],P[i+1]],l=hypot(b[0]-a[0],b[1]-a[1]),n=[-(b[1]-a[1])/l,(b[0]-a[0])/l],q=(p,s)=>[p[0]+n[0]*s,p[1]+n[1]*s],A=[q(a,-h[i]),q(b,-h[i+1]),q(b,h[i+1]),q(a,h[i])];k.face(A.map(([x,z])=>[x,-w,z]));k.face(A.map(([x,z])=>[x,w,z]).reverse());A.forEach((p,j)=>{const e=A[(j+1)%4];k.face([[p[0],-w,p[1]],[p[0],w,p[1]],[e[0],w,e[1]],[e[0],-w,e[1]]])})}})
  k.frame(0,-.02,0,0,()=>{arm([[.75,1.75],[2.75,4.15],[5.15,4.45]],[.17,.27,.13],.17);arm([[4.75,5.05],[5.2,4.4],[5.75,1.75]],[.1,.17,.09],.13);k.use('steel','#8f9496',()=>{for(const y of [-.24,.24])k.tube([[1.05,y,1.45],[2.5,y,3.55]],.05,6);k.tube([[2.9,0,4.5],[4.75,0,5.0]],.05,6);k.tube([[5.1,0,3.9],[5.95,0,2.2]],.045,6)})
   k.use('iron','#4b4740',()=>{const P=[[5.72,1.78],[6.02,2.02],[6.2,1.5],[5.95,.92],[5.35,.72],[5.05,.98],[5.3,1.35]];k.face(P.map(([x,z])=>[x,-.42,z]).reverse());k.face(P.map(([x,z])=>[x,.42,z]));for(const i of [0,1,2,3,4]){const p=P[i],q=P[i+1];k.face([[p[0],-.42,p[1]],[p[0],.42,p[1]],[q[0],.42,q[1]],[q[0],-.42,q[1]]]);k.face([[p[0],-.42,p[1]],[q[0],-.42,q[1]],[q[0],.42,q[1]],[p[0],.42,p[1]]])}for(let i=0;i<5;i++)k.box(4.9,-.4+i*.17,.93,5.1,-.33+i*.17,1.0,'')})})}))
 const lv=(x,y)=>level(x,y,8),SOIL='#7c6146',HEAPS=[[.6,-12.6,2.5,1.75,4],[-2.2,-11.2,1.7,1.0,9]]
 for(const [x,y,R,h,s] of HEAPS)heap(k,x,y,lv,R,h,s,SOIL,.96)
 k.fine(()=>k.use('ground',SOIL,()=>crumbs(k,47,q=>{const [x,y,R]=HEAPS[floor(q()*2)],a=q()*6.3,d=R*(.85+.6*q()*q());return [x+cos(a)*d,y+sin(a)*d*.86,lv(x,y)+.01]},88,[.06,.17],.96)),.5)
}
const pickOf=(L,r)=>L[floor(r()*L.length)]
// Progress of a build that rises and is taken down in stages: [phase, value] pairs, straight between them.
const RAMPS={
 pit:[[3.6,0],[3.602,.88],[3.626,.88],[3.6275,1],[3.664,1],[3.678,.88],[3.722,.88],[3.86,0]], // underground at first; the digger and its heaps come with the bank and go when the piling starts
 walls:[[-1,1],[1.03,1],[1.12,.66],[2.53,.66],[2.61,.377],[3.56,.377],[3.604,0]],
 fill:[[1.0,0],[1.14,1],[1.36,1],[1.43,.44],[2.54,.44],[2.62,0]],
 newWall:[[2.42,0],[2.52,1],[3.585,1],[3.62,0]],
 garden22:[[-1,1],[1.02,1],[1.1,.66],[1.33,.66],[1.39,.377],[3.5,.377],[3.6,0]],
 notice:[[-1,1],[.6654,1],[.6664,0],[.93,0],[.95,1],[1.02,1],[1.07,0]],
 garden31:[[1.06,0],[1.26,1],[1.33,1],[1.39,.377],[3.5,.377],[3.6,0]],
 yard:[[1.38,0],[1.5,1],[2.53,1],[2.62,.44],[3.54,.44],[3.6,0]],
 yardFinish:[[1.86,0],[1.98,.935],[2.1,.935],[2.16,1],[2.53,1],[2.6,.44],[3.5,.44],[3.6,0]],
 works32:[[1.9,0],[1.97,1],[2.05,1],[2.12,0]],
 front:[[2.54,0],[2.9,1],[3.08,1],[3.12,.867],[3.6,.867],[3.66,0]],
 finish:[[2.84,0],[2.98,1],[3.56,1],[3.61,0]],
 later:[[3.0,0],[3.03,.27],[3.1,.27],[3.2,.65],[3.22,.65],[3.29,1],[3.53,1],[3.575,.2],[3.585,0]],
 hill:[[2.54,0],[2.66,.485],[3.64,.485],[3.74,1]],
 boulders:[[2.6,0],[2.78,1],[3.17,1],[3.25,0]]
}
export async function build(ctx){
 const {engine,Kit,signs,detail}=ctx,trees=[],cars=[];planting({...ctx,plant:(...a)=>{trees.push(a);ctx.plant(...a)},car:(...a)=>{cars.push(a);ctx.car(...a)}})
 const skinned=await skin({engine,detail,trees,cars})
 const mk=async(name,seed,fn,painted=null)=>{await breathe();const k=new Kit({name,seed,detail,birth:()=>.5,painted});fn(k,signs);await breathe();return k.build(engine,SPREAD)}
 const B={walls:await mk('old walls',11,oldWalls),fill:await mk('walls of the filling',21,fillWalls,[1927]),newWall:await mk('wall of 1950',22,newWall,[1952.5,1972]),garden22:await mk('garden 1922',12,garden22,[1919,1933,1951]),notice:await mk('notice 1922',22,notice22),garden31:await mk('garden 1931',13,garden31,[1929,1951]),yard:await mk('yard 1932',14,yardWalls,[1931.8,1955]),yardFinish:await mk('yard paths',15,yardFinish,[1932,1951]),works32:await mk('yard 1932 earth',32,works32,[1932]),
  front:await mk('front 1956',16,frontStructure,[1956,1966,1977]),finish:await mk('front finish',17,frontFinish,[1956,1966,1977]),later:await mk('front later',18,later,[1967,1977]),hill:await mk('hill walls',19,hillWalls,[1956,1994]),boulders:await mk('boulders',20,boulders),pit:await mk('pit of 1988',88,pit88)},names=Object.keys(B)
 // The globes of the forecourt and the older lanterns are out by day and while the town is dark. The lanterns have pale glass and a warm flame.
 const bulbs={value:{x:0,y:0,z:0}},gas={value:{x:0,y:0,z:0}};for(const n of names)B[n].group.traverse(o=>{if(o.material?.uniforms)o.material.uniforms.uEmit=n==='garden22'||n==='yardFinish'?gas:bulbs})
 let last=NaN
 const update=s=>{const p=s.p;const burn=(s.state?.emit??1)*(s.state?.lamps??0);bulbs.value.x=bulbs.value.y=bulbs.value.z=2.1*burn;gas.value.x=1.83*burn;gas.value.y=1.43*burn;gas.value.z=.97*burn;if(p===last)return;last=p;skinned.set(p);for(const n of names)B[n].set(steps(RAMPS[n],p),SPREAD)}
 update({p:0})
 const at=(x,y,z)=>[x,y,z]
 return {name:'estate',tris:round(skinned.tris+names.reduce((n,k)=>n+B[k].tris,0)),parts:{ground:skinned.tris,...Object.fromEntries(names.map(k=>[k,B[k].tris]))},lights:names.flatMap(k=>(B[k].lights||[]).map(l=>l.from===undefined?{...l,from:2.97,to:3.6}:l)),
  anchors:{gate:at(GATE[0],GATE[1]-.3,1.25),fountain:at(...FOUNT,Z22),pathStart:at(...STAIR22.top,STAIR22.z),terraceEdge:at(...TERR22[12],STAIR22.z),forecourt:at(36,-42,FLOOR),portal:at(33.1,-48.1,.9),basin:at(...BASIN,Z31),steps:at(13.6,-20.7,4.4)},
  update,level,turf,builds:names.map(k=>B[k])}
}
