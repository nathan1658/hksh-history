// The streets, 1922-2022, with everything that is fixed on them.
//  - Every carriageway is cut out of one field, the distance to the nearest kerb, so junctions round off by themselves and no
//    two surfaces ever lie on top of each other. Round the hospital the field comes from kerbs measured in street panoramas,
//    farther out from the mapped centre lines, and beyond 700 m roads are plain ribbons and flyovers.
//  - One shader draws all of it. It knows the year: macadam and setts, tarred roads, asphalt, today's brick footways.
//    Paint, patches and manholes redraw the road beneath them, so worn paint shows real asphalt.
//  - Lamps, poles, signals and railings are instanced and carry the years in which they stood.
import {T,U,PI,rng,sat,mix,smooth,min,max,abs,floor,hypot,sin,cos,atan2,sqrt} from '../engine/util.js'
import {MAT} from '../engine/surface.js'
import {Kit} from '../engine/kit.js'
import {LOT,OLDLOT,inside,edge} from '../campus/site.js'
import {TRACK,SIDING,KERB_FRONT,KERB_FRONT_OLD,WIDENED,KERB_TOWN,KERB_COURSE,KERB_VILLAGE,KERB_SOUTH,ISLANDS,OLD_CORNER,LEVELS,LANES,signal} from './lanes.js'
const {round,ceil}=Math

// ---- when. The page's axis p runs 0-8; most dates here are known as years.
const KNOTS=[[-1,1921],[0,1922],[1,1927],[1.26,1928],[1.39,1931],[2,1932],[2.45,1950],[2.62,1953],[3,1956],[3.15,1967],[3.32,1979],[3.45,1986],[3.65,1988],[3.94,1991],[4,1993],[4.71,1998],[5,2000],[5.1,2003],[5.64,2006],[6.25,2007.3],[7,2008.4],[8,2022],[9,2036]]
const P=year=>{let i=1;while(i<KNOTS.length-1&&year>KNOTS[i][1])i++;const [a,u]=KNOTS[i-1],[b,v]=KNOTS[i];return a+(b-a)*sat((year-u)/(v-u))}
const BEFORE=-1,ALWAYS=9,ONEWAY=P(1980.4) // the junction as it is today came with the one-way system
const byte=p=>max(0,min(250,round((p+1)*25))) // a phase in eight bits
// What a vertex of the street sheets belongs to (the shader has the same list)
const ROAD=0,FOOT=1,KERB=2,SLAB=3,RAIL=4,SIDE=5,FAR=6,PAINT=8,LETTER=9,IRON=10

// ---- lines
const dist=(a,b)=>hypot(b[0]-a[0],b[1]-a[1])
// Even points along measured ones: a curve that leaves every point in the mean direction of its neighbours, corners eased a little.
function even(pts,step=.7,ease=2,closed=false){
 const n=pts.length,at=i=>closed?pts[(i+n)%n]:pts[max(0,min(n-1,i))],unit=(a,b)=>{const l=dist(a,b)||1;return [(b[0]-a[0])/l,(b[1]-a[1])/l]}
 const dir=i=>{const a=at(i-1),p=at(i),b=at(i+1),u=a===p?unit(p,b):unit(a,p),v=b===p?u:unit(p,b),x=u[0]+v[0],y=u[1]+v[1],l=hypot(x,y)||1;return [x/l,y/l]}
 let q=[];for(let i=0;i<(closed?n:n-1);i++){const a=at(i),b=at(i+1),L=dist(a,b),u=dir(i),v=dir(closed?(i+1)%n:i+1),m=max(1,round(L/step));for(let k=0;k<m;k++){const t=k/m,t2=t*t,t3=t2*t,h0=2*t3-3*t2+1,h1=t3-2*t2+t,h2=3*t2-2*t3,h3=t3-t2;q.push([0,1].map(c=>h0*a[c]+h1*L*u[c]+h2*b[c]+h3*L*v[c]))}}
 if(!closed)q.push([...pts[n-1]])
 for(let e=0;e<ease;e++){const m=q.length;q=q.map((p,i)=>!closed&&(i===0||i===m-1)?p:[0,1].map(c=>(q[(i+m-1)%m][c]+2*p[c]+q[(i+1)%m][c])/4))}
 return q
}
// Leaves out points that lie on the line between their neighbours, but keeps steps short enough to follow the ground.
function thin(q,tol=.006,far=2.4,closed=false){
 const o=[q[0]];let a=0;for(let i=1;i<q.length-1;i++){const p=q[a],n=q[i+1],L=dist(p,n)||1;let bad=L>far;for(let k=a+1;k<=i&&!bad;k++)if(abs((n[0]-p[0])*(q[k][1]-p[1])-(n[1]-p[1])*(q[k][0]-p[0]))/L>tol)bad=true;if(bad){o.push(q[i]);a=i}}
 o.push(q[q.length-1]);return o
}
const lengths=q=>{const s=[0];for(let i=1;i<q.length;i++)s.push(s[i-1]+dist(q[i-1],q[i]));return s}
// Point, heading and normal (to the left) at s metres along a line
function along(q,S,s){let i=1;while(i<S.length-1&&S[i]<s)i++;const a=q[i-1],b=q[i],L=S[i]-S[i-1]||1,t=(s-S[i-1])/L,x=(b[0]-a[0])/L,y=(b[1]-a[1])/L;return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,x,y,-y,x]}
const near=(q,x,y)=>{let m=1e9;for(let i=1;i<q.length;i++){const a=q[i-1],b=q[i],dx=b[0]-a[0],dy=b[1]-a[1],t=sat(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1));m=min(m,(x-a[0]-dx*t)**2+(y-a[1]-dy*t)**2)}return sqrt(m)}

// ---- the measured junction
const BOX=[-100,-164,112,-20] // finest mesh: x0, y0, x1, y1
const front=even([...KERB_FRONT,...KERB_TOWN.filter(p=>p[0]>102)]),frontOld=even([...KERB_FRONT_OLD,...KERB_TOWN.filter(p=>p[0]>102)]),course=even(KERB_COURSE).filter(p=>p[1]>-162.5),south=even(KERB_SOUTH),village=even(KERB_VILLAGE)
// Before the hospital the street is drawn twice in this field: round the old garden wall, and along today's. In 1952 one takes the place of the
// other. The new paving is up before the old one goes, so that the road is never open.
const OLDEN=[-42,-68,56,-33],TAKEN=[2.56,2.64],olden=(x,y)=>x>OLDEN[0]&&x<OLDEN[2]&&y>OLDEN[1]&&y<OLDEN[3]
// The wall between road and racecourse, and the ground behind it, which is not ours
const COURSE=[[190.6,-72.4],[138.2,-71.4],[90,-72.9],[41.6,-74.5],[21.3,-78.7],[7.7,-84.1],[2.1,-86],[-4.5,-89.2],[-14.6,-96.3],[-23.3,-103.5],[-31.2,-115.1],[-36.7,-123.9],[-41.3,-133.2],[-45.1,-142],[-48.1,-150],[-49.8,-158.2],[-50.7,-165.6],[-50.3,-175.7],[-48.3,-190.3],[-43.7,-208.3],[-32.9,-231.4],[-10.7,-257.8],[-.4,-271.5],[18.5,-293],[64.4,-314.7],[429.9,-467.4],[455,-448],[500,-392],[540,-330],[570,-270],[585,-215],[578,-190],[560,-160],[541.9,-138],[487.4,-109],[435.5,-81],[384.5,-60],[329.4,-54],[209,-62]]
const PED=[[-96.5,-54],[-76.6,-64.6],[-56.7,-75.2],[-36.7,-85.7],[-32,-90.5]] // the lane for people on foot south of Shan Kwong Road
class Outline{
 constructor(front,wide){
  this.wide=wide;this.ring=[...front,...[...course].reverse(),...[...south].reverse(),...[...village].reverse()];this.x0=-112;this.y0=-184;this.c=8;this.nx=47;this.ny=24;this.cells=[];this.y=NaN;this.side=0
  ;[front,course,south,village].forEach((l,side)=>{for(let i=1;i<l.length;i++){const [ax,ay]=l[i-1],[bx,by]=l[i],e=[ax,ay,bx-ax,by-ay,side],R=11.5;for(let v=max(0,floor((min(ay,by)-R-this.y0)/8));v<=min(this.ny-1,floor((max(ay,by)+R-this.y0)/8));v++)for(let u=max(0,floor((min(ax,bx)-R-this.x0)/8));u<=min(this.nx-1,floor((max(ax,bx)+R-this.x0)/8));u++)(this.cells[v*this.nx+u]??=[]).push(e)}})
 }
 // Points are asked for row by row, so the crossings of the last row are kept.
 has(x,y){if(y!==this.y){const r=this.ring,q=this.xs=[];this.y=y;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>y)!==(b[1]>y))q.push((b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])}q.sort((a,b)=>a-b)}let n=0;for(const v of this.xs)if(v<x)n++;return !!(n&1)}
 at(x,y){
  const u=floor((x-this.x0)/8),v=floor((y-this.y0)/8);if(u<0||v<0||u>=this.nx||v>=this.ny)return 99;let m=132;const c=this.cells[v*this.nx+u]
  if(c)for(const [ax,ay,dx,dy,side] of c){const px=x-ax,py=y-ay,t=sat((px*dx+py*dy)/(dx*dx+dy*dy||1)),d=(px-dx*t)**2+(py-dy*t)**2;if(d<m){m=d;this.side=side}}
  return this.has(x,y)?-sqrt(m):sqrt(m)
 }
}

// ---- mapped roads
// Land and streets came one after the other. E and N are metres east and north of the hospital.
const curve=(k,x)=>{let i=1;while(i<k.length-1&&x>k[i][0])i++;const [a,u]=k[i-1],[b,v]=k[i];return u+(v-u)*sat((x-a)/(b-a))}
const PRAYA=[[-2713,1694],[-2467,1470],[-2212,1371],[-1995,1060],[-1718,960],[-1480,965],[-1353,905],[-1231,825],[-1092,795],[-820,828],[-688,905],[-520,1016],[-255,1080],[-2,1197],[162,1222],[307,1170],[467,1120],[611,1210],[763,1325],[901,1425],[1029,1765],[1309,2325],[1988,2475]]
const QUAY=[[-2713,1700],[-2212,1378],[-1480,1172],[-1096,1112],[-841,1124],[-589,1165],[-457,1250],[-201,1305],[-55,1385],[84,1468],[353,1240],[611,1215],[901,1430],[1309,2330],[1988,2480]]
const NAMES={'Yik Yam':1930,'Fung Fai':1923,'Po Shin':1930,'King Kwong':1930,'Wang Tak':1950,'Sing Woo':1929,'Blue Pool':1925,'Stubbs':1923,'Tung Shan':1930,'Yuk Sau':1930,'Village Terrace':1930,'Tsoi Tak':1930,'Tsap Tseung':1930,'Ventris':1927,'Yuen Yuen':1930,'Tsui Man':1930,'Hip Wo':1931,'Cheong Ming':1930,'Broadwood':1925,'Kwai Sing':1930,'Happy View':1931,'Mui Hing':1931,'Lun Hing':1931,'Tsun Yuen':1931,'Kwai Fong':1931,'Shing Ping':1931,'Shiu Fai':1950,'Link Road':1930,'Hawthorn':1931,'Holly':1931,'Green Lane':1931,'Mount Nicholson':1950,'Aberdeen Tunnel':1982,'Gap Flyover':1982,'Canal Road Flyover':1972,'Canal Road':1928,'Eastern Corridor':1984,'Cross-Harbour':1972,'Bypass':2018.5,'Harbour Road':1971,'Convention':1995,'Lung Wo':2009,'Stadium':1955,'Wong Nai Chung Road':0,'Shan Kwong':0,'Village Road':0,'Morrison Hill':0,'Wong Nai Chung Gap Road':1924,'Tai Hang Road':1925,"Queen's Road":0,'Caroline Hill':1926,'Leighton':0}
function opened(r,i){
 const n=r.name||'';if(n.includes('Village Terrace')&&r.pts[1]>156)return P(1964) // its upper loop: still wood in the photograph of 1958
 for(const k in NAMES)if(n.includes(k)&&(k.includes('lyover')||!/lyover/.test(n)))return NAMES[k]?P(NAMES[k]):BEFORE
 const m=(r.pts.length>>2)*2,x=r.pts[m],y=r.pts[m+1],N=.6615*x-.75*y,E=-.75*x-.6615*y
 if(r.level)return P(1974+(i*7)%16);if(N>2700)return BEFORE
 if(N>curve(PRAYA,E)+14){if(N<curve(QUAY,E)+24)return P(1930);return E>40?P(1957):N>1345&&E<-900?P(1996):P(1971)}
 return r.cls<2?BEFORE:r.cls===2?P([0,0,1926,1930,1931,1950,1955][(i*13)%7]||1921):P(1955+(i*11)%36)
}
const REACH=752,CELL=16,KERBWIDTH={0:1.8,1:3.4,2:2.7,3:0,4:0}
class Network{
 constructor(city,out,before){
  this.outs=[before,out];this.out=out;this.n=REACH*2/CELL;this.grid=[];const ways=this.ways=[]
  const reaches=P=>{for(let i=0;i<P.length;i+=2)if(abs(P[i])<REACH&&abs(P[i+1])<REACH)return true}
  city.roads.forEach((r,i)=>{
   if(r.level||r.cls>4||r.cls===4&&r.w<4.5||!reaches(r.pts))return;const P=r.pts,m=(P.length>>2)*2,own=/Wong Nai Chung Road|Shan Kwong|Village Road/.test(r.name||'')&&r.cls<3
   if(r.cls>2&&(inside(COURSE,P[m],P[m+1])||inside(LOT,P[m],P[m+1])||P[m]>-104&&P[m]<120&&P[m+1]>-164&&P[m+1]<-12))return
   const hw=max([3.4,3.5,3.1,2.4,2.3][r.cls],r.w/2)*(own&&r.name.includes('Wong Nai')?1.2:1),from=opened(r,i);let run=[]
   const flush=()=>{if(run.length>1)ways.push({p:run,hw,cls:r.cls,own,from,conc:r.cls===4?1:r.cls>1&&(i*37)%10<4?1:0,name:r.name||''});run=[]}
   // Only what lies outside the measured junction is taken from the map; each piece starts a little inside it.
   for(let k=0;k<P.length;k+=2){const p=[P[k],P[k+1]],hid=r.cls<3&&out.at(p[0],p[1])<98&&out.has(p[0],p[1]);if(!hid){if(!run.length&&k){const a=[P[k-2],P[k-1]];run.push(this.border(a,p,true))}run.push(p)}else if(run.length){run.push(this.border(p,run[run.length-1],true));flush()}}
   flush()
  })
  // The tram loop round the racecourse widens the road it runs in.
  for(const l of [2,3]){const p=[],q=city.tram[l];for(let i=0;i<q.length;i+=2)if(!out.has(q[i],q[i+1]))p.push([q[i],q[i+1]]);ways.push({p,hw:2.2,cls:1,own:true,from:BEFORE,conc:0,name:''})}
  this.gates(ways)
  // Ways that run on into each other count as one street; only different streets round their corners where they meet.
  const up=ways.map((_,i)=>i),root=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i},ends=new Map();let first=-1
  ways.forEach((w,i)=>{if(w.own){if(first<0)first=i;up[root(i)]=root(first)}for(const e of [0,1]){const a=e?w.p[w.p.length-1]:w.p[0],b=e?w.p[w.p.length-2]:w.p[1],l=dist(a,b)||1,k=round(a[0]*2)+','+round(a[1]*2);let q=ends.get(k);if(!q)ends.set(k,q=[]);q.push([i,(b[0]-a[0])/l,(b[1]-a[1])/l])}})
  for(const q of ends.values())for(let i=0;i<q.length;i++)for(let j=0;j<i;j++)if(q[i][1]*q[j][1]+q[i][2]*q[j][2]<-.8)up[root(q[i][0])]=root(q[j][0])
  const zero=first<0?-1:root(first);ways.forEach((w,i)=>{let s=(i*17.3)%40;const g=root(i)===zero?0:root(i)+1;for(let k=1;k<w.p.length;k++){const a=w.p[k-1],b=w.p[k],l=dist(a,b);if(l<.05)continue;this.put({ax:a[0],ay:a[1],ux:(b[0]-a[0])/l,uy:(b[1]-a[1])/l,l,wa:w.w?w.w[k-1]:w.hw,wb:w.w?w.w[k]:w.hw,g,s,way:w});s+=l}})
  this.f=99;this.s=0;this.w=0;this.from=BEFORE;this.cls=2;this.side=0;this.conc=0;this.map=true
 }
 era(k){this.out=this.outs[k];return this} // 0: with the old garden wall, 1: today
 border(a,b){let u=0,v=1;for(let i=0;i<9;i++){const m=(u+v)/2;if(this.out.has(mix(a[0],b[0],m),mix(a[1],b[1],m)))u=m;else v=m}const l=dist(a,b)||1,t=v-5/l;return [mix(a[0],b[0],t),mix(a[1],b[1],t)]}
 // Mapped lines are led into the middle of the measured mouths over the first 30 m.
 gates(ways){
  const at=[[(south[0][0]+village[village.length-1][0])/2,(south[0][1]+village[village.length-1][1])/2],[(front[0][0]+village[0][0])/2,(front[0][1]+village[0][1])/2],[(course[0][0]+south[south.length-1][0])/2,(course[0][1]+south[south.length-1][1])/2]],hw=[4.35,3.3,6.6]
  for(const w of ways){if(!w.own||w.hw<2.5)continue;for(const e of [0,1]){
   if(e)w.p.reverse();const a=w.p[0],b=w.p[1],l=dist(a,b)||1,q=[a[0]+(b[0]-a[0])/l*5,a[1]+(b[1]-a[1])/l*5]
   const k=at.findIndex(g=>dist(g,q)<7);if(k>=0){const dx=at[k][0]-q[0],dy=at[k][1]-q[1];let s=-5;const W=w.w||(w.w=w.p.map(()=>w.hw));w.p=w.p.map((p,i)=>{if(i)s+=dist(w.p[i-1],p);const f=1-smooth(0,30,s);W[i]=mix(W[i],hw[k],f);return [p[0]+dx*f,p[1]+dy*f]})}
   if(e){w.p.reverse();if(w.w)w.w.reverse()}}}
 }
 put(q){const bx=q.ax+q.ux*q.l,by=q.ay+q.uy*q.l,R=max(q.wa,q.wb)+8,g=v=>max(0,min(this.n-1,floor((v+REACH)/CELL)));for(let j=g(min(q.ay,by)-R);j<=g(max(q.ay,by)+R);j++)for(let i=g(min(q.ax,bx)-R);i<=g(max(q.ax,bx)+R);i++)(this.grid[j*this.n+i]??=[]).push(q)}
 // Distance to the nearest kerb, below zero on the carriageway. Sets what is known about the road there. Where an asphalt side street
 // or a path runs onto a concrete road, the concrete goes on.
 at(x,y){
  let d1=99,d2=99,g1=-1,b=null,bt=0,r=null,rt=0,dr=0;const c=this.grid[floor((y+REACH)/CELL)*this.n+floor((x+REACH)/CELL)]
  if(c)for(const q of c){const px=x-q.ax,py=y-q.ay,t=max(0,min(q.l,px*q.ux+py*q.uy)),d=hypot(px-q.ux*t,py-q.uy*t)-q.wa-(q.wb-q.wa)*t/q.l;if(d<0&&q.way.cls<4&&(!r||q.way.conc>r.way.conc||q.way.conc===r.way.conc&&d<dr)){dr=d;r=q;rt=t}if(d<d1){if(q.g!==g1)d2=d1;d1=d;g1=q.g;b=q;bt=t}else if(q.g!==g1&&d<d2)d2=d}
  const m=this.out.at(x,y);this.map=true
  if(m<98&&m<d1){if(g1!==0)d2=d1;d1=m;g1=0;this.map=false;this.side=this.out.side;this.from=BEFORE;this.w=[this.out.wide,11,3.6,2.8][this.side];this.s=0;this.cls=1;this.conc=0}
  else{if(g1!==0&&m<d2)d2=m;if(b){if(r&&b.way.cls===4){b=r;bt=rt}const w=b.way;this.s=b.s+bt;this.w=w.own&&w.hw<2.5?3.4:KERBWIDTH[w.cls];this.from=w.from;this.cls=w.cls;this.conc=w.conc;if(r&&r.way.conc>w.conc){this.s=r.s+rt;this.conc=r.way.conc}}else this.w=0}
  const h=max(0,5.2-abs(d2-d1));return this.f=d1-h*h/20.8
 }
}

// ---- levels
// The terrain has a bench for every street; the panoramas know the road itself better. Round the hospital the surface is the plane
// that fits the measured levels near each point best, which stays smooth between them. The road never lies under the terrain,
// and never farther from the nearest measured level than a street can climb: beside a single row of them the plane may tip.
class Levels{
 constructor(height){
  this.h=height;this.p=LEVELS.map(q=>[...q])
  // Beyond the last panorama both sides of Wong Nai Chung Road lie level with each other.
  for(const [x,y,u,v] of [[114,-62.9,114,-56.5],[130,-62.2,130,-56.2],[147,-61,147,-55],[163,-58.8,163,-52.2],[180,-55.5,180,-48.2],[198,-50.6,198,-42.8],[216,-46,216,-36.8],[236,-41,236,-31.4]]){const z=height(u,v)-.02;this.p.push([x,y,z-.02],[u,v,z])}
 }
 at(x,y){
  const h=this.h(x,y),r=max(abs(x),abs(y));if(r>360)return h+.12+.36*sat((r-360)/300)
  const low=h+.05+.07*sat((r-200)/160);if(x<-140||x>262||y<-215||y>10)return low
  let w0=0,wx=0,wy=0,xx=.02,xy=0,yy=.02,z0=0,zx=0,zy=0,m=1e9,zn=0
  for(const q of this.p){const a=q[0]-x,b=q[1]-y,d=a*a+b*b;if(d<m){m=d;zn=q[2]}if(d>900)continue;const w=Math.exp(-d/150);w0+=w;wx+=w*a;wy+=w*b;xx+=w*a*a;xy+=w*a*b;yy+=w*b*b;z0+=w*q[2];zx+=w*a*q[2];zy+=w*b*q[2]}
  if(m>676)return low
  const A=xx*yy-xy*xy,B=wx*yy-xy*wy,C=wx*xy-xx*wy,D=w0*A-wx*B+wy*C,e=.25+.15*sqrt(m),z=min(zn+e,max(zn-e,(z0*A-wx*(zx*yy-xy*zy)+wy*(zx*xy-xx*zy))/D)),k=1-smooth(11,26,sqrt(m)),d=mix(low,z,k)-low
  return low+.5*(d+sqrt(d*d+.012))-.02
 }
}

// ---- the shader of everything that lies in the street
const LIN=c=>{const n=parseInt(c.slice(1),16);return [n>>16&255,n>>8&255,n&255].map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4})}
const C=c=>'vec3('+LIN(c).map(v=>v.toFixed(4)).join(',')+')'
// Footways: direction of the courses in degrees, bond today (0 grey blocks, 1 yellow-brown bricks with dark clusters, 2 beige, 3 herringbone, 4 plain concrete, 5 red), and when it was laid
const WAYS=[[0,0,5.3],[-1.6,1,4.72],[-14,2,4.72],[1,3,4.42],[0,4,3.3],[8,5,5.1],[-5.2,0,5.12],[-26,1,4.72],[57,3,4.42],[57,0,5.12]]
// Tactile paving behind the dropped kerbs of the crossings: x, y, direction of the kerb in degrees, half length
const BLIND=[[30.4,-49.72,-1,2],[30.4,-56.5,0,1.9],[15.9,-56.18,-13,1.7],[15.2,-63.75,-13,1.6],[-5.55,-65.3,90,1.7],[1.8,-65.3,90,1.7],[15,-66.3,20,2],[17.35,-77.05,18,2.4],[-84,-38.15,-8,2],[-84,-48.6,-5,2]]
const F0=v=>(+v).toFixed(4)
const GLSL=`
uniform float uP,uS0;uniform sampler2D tMap,tSign;uniform vec4 uMapA;flat in vec4 vK;in vec4 vL;
const vec4 WAYS[${WAYS.length}]=vec4[${WAYS.length}](${WAYS.map(([d,b,p])=>`vec4(${F0(cos(d*PI/180))},${F0(sin(d*PI/180))},${F0(b)},${F0(p)})`).join(',')});
const vec4 BLIND[${BLIND.length}]=vec4[${BLIND.length}](${BLIND.map(([x,y,d,l])=>`vec4(${F0(x)},${F0(y)},${F0(d*PI/180)},${F0(l)})`).join(',')});
// Which paving lies where on the measured footways; sides: 0 hospital, 1 racecourse, 2 south, 3 Village Road
int paved(int side,vec2 q){return side==0?(q.x<-15.?7:1):side==1?(q.y<-79.&&q.x>9.&&q.x<21.?5:q.x>2.?3:8):side==3||q.x<-14.&&q.y>-58.||q.x>-16.&&q.y>-75.?6:9;}
// Line of width w at distance d. It fades out instead of breaking up when it gets thinner than a pixel (f metres).
float seam(float d,float w,float f){return sat((w*.5-abs(d))/f+.5)*min(1.,w/f);}
float every(float x,float p){return (fract(x/p+.5)-.5)*p;}
// Works move along the street: 0 before, 1 after.
float swept(float p0,float d,vec2 q){return sat((uP-p0)/d*720.-360.-(mod(q.x+360.,720.)-360.)+.5);}
// A texture of the table as a factor round its own mean; sets relief and roughness.
vec3 grain(inout Surf s,int id,vec2 uv,float con,float nk){
 vec4 a=uMatA[id],c=uMatC[id];int l=int(a.x);vec2 t=uv*a.y;vec3 n=texN(l,t);s.n=bump(tangentFrame(s.ng,vP,uv),n.xy,nk);s.rough=clamp(n.z,.04,1.);
 return mix(vec3(1.),texA(l,t)/max(c.rgb,vec3(.02)),con);
}
// Rain: darker, smoother, and standing water in the hollows and along the kerb.
void rain(inout Surf s,float F){
 float wet=uScene.x;if(wet<=0.)return;s.alb*=mix(1.,.56,wet);s.rough=mix(s.rough,.24,wet*.85);
 float low=exp(-sq((F+.28)/.22))*.16,pd=smoothstep(.52,.62,fbm2(vP.xz*.33)+low+uRain.y*.22-.08)*uRain.y;s.rough=mix(s.rough,.045,pd);s.n=normalize(mix(s.n,s.ng,pd*.95));s.alb*=mix(1.,.72,pd);s.f0=mix(s.f0,.022,pd);
}
// Carriageway at site position q. F: distance to the kerb, S: metres along the street, conc: share of concrete, px: metres in a pixel.
void road(inout Surf s,vec2 q,float F,float S,float conc,float px){
 vec2 u=(q-uMapA.xy)*uMapA.zw;float on=step(max(abs(u.x-.5),abs(u.y-.5)),.5);vec3 m=texture(tMap,u,uBias).rgb*on,c=vec3(0.),g;
 float lane=fract((-F-.2)/3.3),w=(smoothstep(.16,.04,abs(lane-.26))+smoothstep(.16,.04,abs(lane-.76)))*step(F,-.2)*(1.-on),n=fbm2(q*.13),n2=vnoise(q*1.1),n3=vnoise(q*5.3);
 if(q.y<-61.)conc*=swept(4.05,.14,q); // the road past the tram terminus was still asphalt in 1980
 float early=on>.5&&q.x>40.&&q.x<93.?0.:conc,tar=swept(1.24,.16,q),asp=swept(3.1,.14,q),neu=swept(7.33,.14,q),old=max(m.g,w),now=max(m.r,w),near=1.-smoothstep(.02,.12,px);
 // Water-bound macadam: iron tyres leave pale smooth strips, the middle is loose and darker.
 if(tar<1.){
  g=grain(s,${MAT.asphalt},q*.8,.62,1.);c=${C('#857b6c')}*g*(.78+.36*n+.12*n2);c=mix(c,${C('#a89d8b')}*(.88+.2*n3),.72*old);s.rough=mix(.97,.86,old);
  c=mix(c,${C('#6b6152')},.45*smoothstep(.5,.75,fbm2(q*.31+7.)));
  // a channel of two courses of granite along the kerb
  float ch=sat((F+.42)/px+.5);if(ch>0.&&F<.2){vec3 h=grain(s,${MAT.asphalt},vec2(S,F)*.8,.4,.8);float j=max(seam(every(S,.82),.014,px),max(seam(F+.42,.02,px),seam(F+.21,.012,px)));c=mix(c,${C('#8a857a')}*h*(.82+.3*hash12(vec2(floor(S/.82+.5),floor(F/.21))))*(1.-.6*j),ch*(1.-.55*smoothstep(.45,.7,n2)));}
 }
 if(tar>0.&&asp<1.){
  // Tarred road of the thirties to the sixties, concrete on the hills: pale, oiled in the middle of the lanes
  g=early>.5?grain(s,${MAT.concrete},vec2(S,F)*.42,.7,.6):grain(s,${MAT.asphalt},q,.75,.9);vec3 t=mix(${C('#75706a')},${C('#918a7f')},step(.5,early))*g*(.86+.26*n);
  t*=1.-.20*old-.10*smoothstep(.5,.8,n2)*old;t=mix(t,t*.72,smoothstep(.6,.7,fbm2(q*.075+31.))*.6);if(early>.5)t*=1.-.55*max(seam(every(S,5.714),.03,px),seam(every(F+2.2,4.4),.025,px));
  c=mix(c,t,tar);s.rough=mix(s.rough,.8,.5*old);
 }
 if(asp>0.){
  vec3 t;float r;
  if(conc<1.){
   g=grain(s,${MAT.asphalt},q,1.,1.);t=mix(${C('#6b6966')},${C('#66676a')},neu)*g*(.84+.30*n);r=s.rough;
   // sun-bleached stretches, tyre-polished strips, trenches filled at another time
   t=mix(t,t*vec3(1.2,1.17,1.12),smoothstep(.48,.72,fbm2(q*.045+3.))*(1.-.6*neu));t*=1.-.17*now*(.7+.5*n2);r-=.10*now;
   t=mix(t,t*(m.b>.5?.68:1.12),smoothstep(.12,.32,abs(m.b-.5))*step(.02,m.b)*on);
   // hairline cracks
   if(near>0.){float k=abs(vnoise(q*.9+n3*.12)-.5),v=abs(vnoise(q*vec2(1.7,2.3)+17.+n3*.2)-.5);t*=1.-.5*near*(1.-neu*.7)*smoothstep(.62,.72,fbm2(q*.07+90.))*(seam(k*.7,.014,px)+.7*seam(v*.45,.010,px));}
  }
  if(conc>0.){
   vec3 h=grain(s,${MAT.concrete},vec2(S,F)*.42,.75,.7);float slab=hash12(floor(vec2(S/5.714+.5,(F+2.2)/4.4+.5))+7.);h*=${C('#948e84')}*(.80+.28*n)*(.90+.2*slab);h*=1.-.16*now-.12*smoothstep(.45,.8,n2)*now;
   h=mix(h,${C('#5a5955')}*(.9+.2*n3),step(.93,slab)*.9);h*=1.-.62*max(seam(every(S,5.714),.022,px),seam(every(F+2.2,4.4),.02,px));
   float k=sat((conc-.5)/max(pxOf(conc),1e-4)+.5);t=conc<1.?mix(t,h,k):h;s.rough=conc<1.?mix(r,s.rough,k):s.rough;
  }else s.rough=r;
  c=mix(c,t,asp);
 }
 // dust and grit collect in the channel
 float d=smoothstep(-.75,-.03,F)*step(F,.3);c=mix(c,${C('#62594c')}*(.8+.4*n3),d*(.22+.38*n2));s.rough=mix(s.rough,.95,d*.5);
 s.alb=c;rain(s,F);
}
// Bricks of 200 x 100 mm in running bond: joint cover in x, course and number in yz.
vec3 bond(vec2 u,float px){float r=floor(u.y*10.);vec2 b=vec2(u.x*5.+.5*mod(r,2.),u.y*10.),e=(.5-abs(fract(b)-.5))*vec2(.2,.1);return vec3(sat((.0035-min(e.x,e.y))/px+.5)*min(1.,.007/px),floor(b));}
// (Rolled gravel is drawn with the grain of asphalt: the gravel sheet is a roof with bald patches, which would repeat as pale dashes.)
void foot(inout Surf s,vec2 q,float F,int way,float px,bool fine){
 vec4 W=WAYS[way];vec2 u=way==0?vec2(vUv.y,F):vec2(W.x*q.x+W.y*q.y,W.x*q.y-W.y*q.x);float n=fbm2(q*.22),n2=vnoise(q*1.7),n3=vnoise(q*7.),flag=swept(1.28,.2,q),laid=swept(W.w,.1,q),near=1.-smoothstep(.02,.07,px);vec3 c=vec3(0.),g;
 if(flag<1.){g=grain(s,${MAT.asphalt},q*.9,.5,.8);s.rough=.95;c=${C('#8f8471')}*g*(.82+.34*n);c=mix(c,${C('#6d6a45')},.5*smoothstep(.6,.72,fbm2(q*.4+3.))*smoothstep(1.2,2.6,F));}
 if(flag>0.&&laid<1.){g=grain(s,${MAT.concrete},u,.8,.8);vec3 t=${C('#8f897e')}*g*(.74+.40*n);float h=hash12(floor(u/2.4+.5));t*=.92+.15*h;t=mix(t,t*vec3(.78,.75,.70),smoothstep(.55,.75,fbm2(q*.5+11.)));t*=1.-.35*max(seam(every(u.x,1.2),.014,px),seam(every(u.y,1.2),.014,px));c=mix(c,t,flag);}
 if(laid>0.){
  int b=int(W.z+.5);vec3 t;
  if(b==3){g=grain(s,${MAT.paver},u,1.05,1.);t=${C('#8a8071')}*mix(vec3(dot(g,vec3(.34))),g,.35);}
  else if(b==4){g=grain(s,${MAT.concrete},u,.8,.8);t=${C('#918c82')}*g;}
  else{
   vec3 a=bond(u,px);float h=hash12(a.yz),dark=0.;g=grain(s,${MAT.asphalt},u*1.7,.35,.5);
   t=b==1?${C('#a59587')}:b==2?${C('#a99b87')}:b==5?${C('#7f5a50')}:${C('#8b877e')};t*=mix(vec3(1.),mix(vec3(.80,.78,.76),vec3(1.16,1.13,1.08),h),near);
   if(b==1){vec2 m=vec2((a.y+.5-.5*mod(a.z,2.))*.2,(a.z+.5)*.1),v=vec2(every(m.x+.55*floor(m.y/2.2+.5),2.2),every(m.y,2.2));dark=step(abs(v.x)*.8+abs(v.y),.27);dark=max(dark,sat((.42-F)/px+.5)*step(.0,F));}
   if(b==0)dark=step(.86,h)*near*.5;
   t=mix(t,${C('#635047')}*(.8+.4*h),dark*.85);t*=g*(1.-.55*a.x);s.rough=mix(.92,.74,h);
  }
  t*=.84+.26*n;t*=1.-.10*step(.82,n3)*near;c=mix(c,t,laid);
  // yellow tiles with blisters where people cross
  float blind=fine?swept(5.2,.1,q):0.;if(blind>0.)for(int i=0;i<${BLIND.length};i++){vec4 B=BLIND[i];vec2 d=q-B.xy,e=vec2(cos(B.z),sin(B.z));d=vec2(dot(d,e),e.x*d.y-e.y*d.x);if(abs(d.x)<B.w&&abs(d.y)<.4){
   vec2 b=vec2(every(d.x,.0625),every(d.y,.0625));float r=length(b),f=1.-smoothstep(.006,.02,px);vec3 y=${C('#ad976a')}*(.80+.30*n2)*(.9+.2*hash12(floor(d/.4+.5)))*(1.-.45*max(seam(every(d.x+.2,.4),.006,px),seam(every(d.y+.2,.4),.006,px)));
   y*=1.+f*(.16*(1.-smoothstep(.012,.016,r))-.22*smoothstep(.012,.016,r)*(1.-smoothstep(.016,.022,r)));c=mix(c,y,blind);s.rough=.8;}}
 }
 c*=1.-.18*smoothstep(.5,.8,n2);s.alb=c;rain(s,3.);
}
void kerbstone(inout Surf s,vec2 q,float S,float v,int st,float px){
 float L=st==1?.6:.915,id=floor(S/L+.5),h=hash12(vec2(id,3.)),f=pxOf(S)+1e-4;vec3 g=grain(s,${MAT.asphalt},vec2(S,v)*1.3,.42,.7),c=mix(mix(${C('#8f897d')},${C('#a09788')},h),${C('#949088')},st==1?1.:swept(4.3,.3,q)*.8);
 c*=g*(.84+.22*vnoise(vec2(S*3.,v*20.)))*(1.-.10*step(.5,h));c*=1.-.6*seam(every(S+.5*L,L),.012,f);
 if(v<.115)c*=mix(.70,.92,smoothstep(.0,.1,v))*(1.-.3*smoothstep(.55,.8,vnoise(vec2(S*.7,1.)))); // splash and tyre marks on the face
 s.alb=c;rain(s,3.);
}
// Tram track: granite setts laid across the rails until the fifties, concrete since. Rails are drawn in where they are not modelled.
void track(inout Surf s,vec2 q,float d,float S,int st,float px){
 float con=swept(2.44,.12,q),n=vnoise(q*1.3),n3=vnoise(q*6.),r=abs(d)-.5615,near=1.-smoothstep(.015,.06,px);vec3 c=vec3(0.);
 if(con<1.){float row=floor(S/.118);vec2 b=vec2(d/.215+.5*mod(row,2.),S/.118),i=floor(b),f=fract(b)-.5,e=(.5-abs(f))*vec2(.215,.118);float h=hash12(i),j=sat((.007-min(e.x,e.y))/px+.5)*min(1.,.014/px);
  vec3 g=grain(s,${MAT.asphalt},q*1.6,.4,.6);c=mix(${C('#6f6a61')},${C('#8b8477')},h)*g*(.8+.3*n)*(1.-.55*j);s.n=normalize(s.n+tangentFrame(s.ng,vP,vec2(d,S))*vec3(f*f*f*vec2(5.,5.)*near,0.));s.rough=mix(.62,.85,n3);}
 if(con>0.){vec3 g=grain(s,${MAT.concrete},vec2(S,d+1.2)*.8,.7,.7),t=mix(${C('#a0958a')},${C('#8f8a84')},hash12(vec2(floor(S/6.1),2.)))*g*(.84+.24*fbm2(q*.4));t*=1.-.6*seam(every(S,6.1),.02,px);t*=1.-.30*exp(-d*d*11.)*(.4+.8*n);c=mix(c,t,con);}
 c=mix(c,${C('#5b4638')},.55*exp(-sq(r/.10))*(.55+.6*n3));c*=1.-.35*seam(abs(d)-1.12,.03,px);
 if(st==1){float h=seam(r,.056,px),v=seam(abs(d)-.515,.036,px);c=mix(c,vec3(.012),v);c=mix(c,vec3(.42,.42,.43),h);s.metal=.8*h;s.rough=mix(s.rough,.3,h);}
 s.alb=c;rain(s,-3.);
}
void iron(inout Surf s,vec2 u,int st,float px){
 vec3 g=grain(s,${MAT.rust},u*2.,.5,.5);s.alb=${C('#5a554e')}*g;s.metal=.0;s.rough=.85;float R=max(abs(u.x),abs(u.y));
 if(st==1){float b=step(.0,every(u.x,.05))*step(R,.2);s.alb=mix(s.alb,vec3(.007),b*(1.-smoothstep(.02,.05,px))+.45*step(R,.2)*smoothstep(.02,.05,px));}
 else{if(st==2)R=length(u);s.alb*=1.-.6*seam(R-.27,.014,px);s.alb*=1.+.35*(step(0.,sin(u.x*140.)*sin(u.y*140.))-.5)*(1.-smoothstep(.006,.02,px));s.alb=mix(s.alb,${C('#77736b')},step(.285,R));}
 rain(s,-3.);
}
vec3 lampColour(){return mix(mix(vec3(1.,.62,.28)*.35,vec3(1.,.50,.14),smoothstep(3.1,3.2,uP)),vec3(1.,.93,.84),smoothstep(7.6,7.72,uP));}
void surface(inout Surf s){
 vec2 q=vec2(vP.x,-vP.z);int k=int(vK.x+.5),st=int(vK.y+.5);vec2 dx=dFdx(q),dy=dFdy(q);float px=max(sqrt(length(dx)*length(dy))*exp2(uBias),.0015)*1.2;
 if(k==${ROAD})road(s,q,vUv.x,vUv.y,vL.z,px);
 else if(k==${FOOT}){int z=st%10;if(vUv.x<.2&&st<10)kerbstone(s,q,vUv.y,.2+vUv.x,0,px);else foot(s,q,vUv.x,st>19?z:z==0?0:paved(z-1,q),px,st>9);}
 else if(k==${KERB})kerbstone(s,q,vUv.x,vUv.y,st,px);
 else if(k==${SLAB})track(s,q,vUv.x,vUv.y,st,px);
 else if(k==${RAIL}){vec3 g=grain(s,${MAT.steel},vUv*vec2(4.,.7),.6,.3);s.alb=st==0?vec3(.45,.44,.43)*g:st==1?vec3(.018,.015,.012):vec3(.20,.17,.15)*g;s.metal=st==1?0.:.85;s.rough=st==0?.24+.12*vnoise(vUv*vec2(60.,1.)):.8;rain(s,-3.);}
 else if(k==${SIDE}){s.alb=${C('#8b857a')}*grain(s,${MAT.concrete},vUv,.8,.8)*(.8+.3*fbm2(vUv*.4));rain(s,3.);}
 else if(k==${FAR}){float e=abs(vUv.x),n=vnoise(q*.02);vec3 a=mix(mix(${C('#8a7b66')},${C('#75706a')},smoothstep(1.25,1.4,uP)),${C('#5a5a59')},smoothstep(3.1,3.24,uP))*(.85+.3*n);s.alb=mix(a,${C('#8e8a81')},smoothstep(.72,.80,e));s.rough=.85;rain(s,3.);s.emit+=s.alb*lampColour()*uScene.y*vL.x*exp(-sq(every(vUv.y,34.)/11.))*(uP<3.?mix(.05,.25,uP/3.):mix(.25,1.,sat((uP-3.)*2.5)));}
 else if(k==${IRON})iron(s,vUv,st,px);
 else{
  // Paint: white, yellow, bitumen, new asphalt, red. Worn where tyres run; the road shows through.
  int c=st%8;float wear=float(st/8)/31.,a=1.,d=9.,S=vUv.y;
  if(k==${LETTER}){a=texture(tSign,vUv,uBias).a;c=0;S=q.x+uS0;}else d=vUv.x;
  if(vL.w>0.)d=(vL.w-.5)*6.;if(abs(abs(d)-.5345)<.058)discard; // no paint on the rails
  if(abs(d)<1.1)track(s,q,d,S,0,px);else road(s,q,-3.,S,vL.z,px);
  vec3 p=c==0?${C('#d6d4cc')}:c==1?${C('#d3b061')}:c==2?vec3(.018):c==3?${C('#444547')}:${C('#8e4438')};
  float n=vnoise(q*23.)*.42+vnoise(q*7.)*.34+fbm2(q*1.3)*.24,hold=smoothstep(wear-.13,wear+.13,n+.10)*(1.-smoothstep(.02,.08,px))+(1.-wear*.75)*smoothstep(.02,.08,px);
  a*=c==2?.85:hold;p*=.86+.2*vnoise(q*3.);s.alb=mix(s.alb,p*mix(1.,.62,uScene.x*.6),a);s.rough=mix(s.rough,mix(.62,.2,uScene.x),a*.8);s.n=normalize(mix(s.n,s.ng,a*.5));
 }
 if(vL.x>0.&&k!=${FAR}&&uScene.y>0.)s.emit+=s.alb*lampColour()*mix(vL.y,vL.x,smoothstep(3.1,3.2,uP))*uScene.y*1.6;
}
`
// Parts that do not exist in the year uP wait under the ground. Lines lie on the road: they are moved a little toward the eye, along the line of sight.
const VERTEX={attributes:'in vec4 aK,aL;flat out vec4 vK;out vec4 vL;uniform float uP;',
 vertex:`void displace(inout vec3 p,inout vec3 n){float a=aK.z/25.-1.,b=aK.w/25.-1.,k=smoothstep(a-.002,a+.035,uP)*(1.-smoothstep(b-.035,b,uP));if(b>8.9)k=smoothstep(a-.002,a+.035,uP);p.y-=(1.-k)*1.4+step(k,0.)*60.;vK=aK;vL=aL;}`,
 vmain:`{float r=max(abs(w.x),abs(w.z)),b=(aK.x>7.5?.0011:0.)+.0028*smoothstep(230.,460.,r);w.xyz+=(cameraPosition-w.xyz)*b;}`}

// ---- a growing mesh in site metres
const wider=(a,n)=>{const b=new a.constructor(n);b.set(a);return b}
class Sheet{
 constructor(n=16384){this.n=0;this.m=0;this.c=n;this.p=new Float32Array(n*3);this.o=new Int8Array(n*4);this.u=new Float32Array(n*2);this.k=new Uint8Array(n*4);this.l=new Uint8Array(n*4);this.e=new Float32Array(n);this.i=new Uint32Array(n*3)}
 more(){this.c*=2;const c=this.c;this.p=wider(this.p,c*3);this.o=wider(this.o,c*4);this.u=wider(this.u,c*2);this.k=wider(this.k,c*4);this.l=wider(this.l,c*4);this.e=wider(this.e,c)}
 // position, normal, uv, [kind, style, from, to], light of modern and old lamps, concrete, value to clip by
 v(x,y,z,a,b,c,u,v,kind,style,from=0,to=250,l0=0,l1=0,conc=0,e=0){
  if(this.n===this.c)this.more();const n=this.n++,p=n*3,q=n*4;this.p[p]=x;this.p[p+1]=z;this.p[p+2]=-y;this.o[q]=a*127;this.o[q+1]=c*127;this.o[q+2]=-b*127;this.u[n*2]=u;this.u[n*2+1]=v
  this.k[q]=kind;this.k[q+1]=style;this.k[q+2]=from;this.k[q+3]=to;this.l[q]=l0;this.l[q+1]=l1;this.l[q+2]=conc;this.e[n]=e;return n
 }
 // New vertex between two others; the same pair always gives the same point, whichever cell asks.
 mid(a,b,t){
  if(a>b){const c=a;a=b;b=c;t=1-t}if(this.n===this.c)this.more();const n=this.n++,f=(A,s,q)=>{for(let k=0;k<s;k++)A[n*s+k]=A[a*s+k]+(A[b*s+k]-A[a*s+k])*t};f(this.p,3);f(this.o,4);f(this.u,2);f(this.l,4);f(this.e,1);for(let k=0;k<4;k++)this.k[n*4+k]=this.k[(t<.5?a:b)*4+k];return n
 }
 t(a,b,c){if(this.m+3>this.i.length)this.i=wider(this.i,this.i.length*2);this.i[this.m++]=a;this.i[this.m++]=b;this.i[this.m++]=c}
 q(a,b,c,d){this.t(a,b,c);this.t(a,c,d)}
 fan(r){for(let i=2;i<r.length;i++)this.t(r[0],r[i-1],r[i])}
 // Keeps the part of a convex ring of vertices where value(vertex) is above zero. Cut points get exactly zero.
 cut(r,A,s,o,sign,level,out){
  out.length=0;const n=r.length;for(let i=0;i<n;i++){const a=r[i],b=r[(i+1)%n],u=(A[a*s+o]-level)*sign,v=(A[b*s+o]-level)*sign;if(u>=0)out.push(a);if(u>0&&v<0||u<0&&v>0)out.push(this.cross(a,b,u/(u-v),o,s,level))}return out
 }
 cross(a,b,t,o,s,level){const key=a<b?a*4194304+b:b*4194304+a;const C=this.seen||(this.seen=new Map()),k=key*4+s;let n=C.get(k);if(n===undefined){n=this.mid(a,b,t);if(s===2)this.u[n*2+o]=level;else this.e[n]=level;C.set(k,n)}return n}
 mesh(name,mat,engine){
  if(!this.m)return null;const g=new T.BufferGeometry(),n=this.n,at=(k,a,s,q)=>g.setAttribute(k,new T.BufferAttribute(a.slice(0,n*s),s,q))
  at('position',this.p,3);at('normal',this.o,4,true);at('uv',this.u,2);at('aK',this.k,4,false);at('aL',this.l,4,true);g.setIndex(new T.BufferAttribute(n<65536?new Uint16Array(this.i.subarray(0,this.m)):this.i.slice(0,this.m),1));g.computeBoundingSphere()
  const m=new T.Mesh(g,mat.main);m.name=name;m.matrixAutoUpdate=false;engine.add(m,mat,{cast:false});this.seen=this.e=null;return m
 }
}

// ---- the ground plan of the near streets: what lies where
const TR=thin(even(TRACK,1.2,2),.004,3),SI=thin(even(SIDING,1.2,1),.004,3)
const NEARTRACK=TR.filter(p=>p[0]<118&&p[1]>-172)
const onTrack=(x,y)=>min(near(NEARTRACK,x,y),x<-40&&y<-105?near(SI,x,y):99)
// Metres inside concrete paving: Shan Kwong Road, the road past the tram terminus and the bus bay (below zero: asphalt)
const concrete=(x,y)=>max(y>-61?-14.5-x:-99,y<-61||x<-60?-((x+32.4)*.72+(y+94.5)*.69):-99,min(y+53.4+.025*(x-44),x-44,(91.5-x)*.7+(y+53)*.5))
// Metres along the street, for joints. Straight on Shan Kwong Road, along the rails elsewhere.
const TS=lengths(TR)
function station(x,y){if(y>-60&&x<-8)return x*.9959-y*.0906;let m=1e9,s=0;for(let i=1;i<TR.length;i++){const a=TR[i-1],b=TR[i],dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy||1,t=sat(((x-a[0])*dx+(y-a[1])*dy)/L),d=(x-a[0]-dx*t)**2+(y-a[1]-dy*t)**2;if(d<m){m=d;s=TS[i-1]+sqrt(L)*t}}return s}
// Kerbs lie flush where people or cars cross them: x, y, half length
const DROPS=[[30.4,-50.45,2.1],[35.2,-68.4,1.5],[-5,-65.3,1.9],[17.1,-76.35,2.8],[-84,-38.9,2.2],[-84,-47.8,2.2],[-36,-86.2,2.4],[-60.9,-35.5,1.3],[-50,-29.4,1.4],[16,-57,1.8],[15.5,-63.2,1.8],[2.2,-65.3,1.6],[15.6,-66.87,2]],DRIVE=[5.9,-49.35,4.6]
const lowered=(x,y)=>{let k=0;for(const [a,b,r] of DROPS){const d=hypot(x-a,y-b);if(d<r+1.1)k=max(k,1-sat((d-r)/1.1))}const d=hypot(x-DRIVE[0],y-DRIVE[1]);return max(k,1-sat((d-DRIVE[2])/.9))}
const RISE=.125

// Cuts the streets out of a grid of cells. low: how far this patch lies under its finer neighbour at the seam.
class Mesher{
 constructor(net,levels,lamps){Object.assign(this,{net,levels,lamps})}
 // part: a piece of the finest mesh that is drawn once more for other years, with its own garden line and dates
 patch(sh,{x0,y0,step,nx,ny,skip,fine=false,low=null,flat=false,part=null}){
  const {net,levels,lamps}=this,{lot=LOT,to=250,flush=lowered}=part||{},w=nx+1,N=w*(ny+1),F=new Float32Array(N),K=new Float32Array(N),Z=new Float32Array(N),A=new Float32Array(N),Q=new Float32Array(N),Y=new Uint8Array(N),D=new Uint8Array(N),B=new Uint8Array(N),L=new Uint8Array(N*2),idR=new Int32Array(N).fill(-1),idF=new Int32Array(N).fill(-1),st=sh.k
  const live=new Uint8Array(N)
  for(let j=0,k=0;j<=ny;j++)for(let i=0;i<w;i++,k++){
   const x=x0+i*step,y=y0+j*step,f=net.at(x,y);F[k]=f;if(f>14){K[k]=-9;continue}
   let keep=net.w-f;if(net.w>0){if(x>-66&&x<84&&y>-60&&y<50&&f>0){const d=edge(lot,x,y);keep=min(keep,(inside(lot,x,y)?-d:d)+.4)}if(f>0&&y<-40&&x>-60&&x<620){let d=99;if(inside(COURSE,x,y))d=-min(9,edge(COURSE,x,y));else if(f>1.5)d=edge(COURSE,x,y);keep=min(keep,d+.12)}}
   if(fine&&x<-24&&y<-50&&f>0)keep=max(keep,3.1-near2(x,y))
   K[k]=keep;live[k]=1;A[k]=fine?(f<1.2?station(x,y):0):net.s;B[k]=part?part.from:byte(net.from);D[k]=round(255*sat(.5+(net.map?(net.conc?.5:-.5):concrete(x,y)*.22)))
   Y[k]=net.map?0:net.side+(fine?11:1);if(fine&&f<1.6)Q[k]=onTrack(x,y)-1.06;else Q[k]=9
   if(lamps){const l=lamps(x,y);L[k*2]=l[0];L[k*2+1]=l[1]}
  }
  for(let j=0,k=0;j<=ny;j++)for(let i=0;i<w;i++,k++)if(live[k]||fine)Z[k]=levels.at(x0+i*step,y0+j*step)-(low?low(x0+i*step,y0+j*step):0)
  if(fine&&!part){this.z={x0,y0,nx,ny,w,Z,F,step}
   // The rim meets the coarser cells outside: every second level is the mean of its neighbours.
   for(let i=1;i<nx;i+=2)for(const j of [0,ny]){const k=j*w+i;Z[k]=(Z[k-1]+Z[k+1])/2}for(let j=1;j<ny;j+=2)for(const i of [0,nx]){const k=j*w+i;Z[k]=(Z[k-w]+Z[k+w])/2}}
  const nor=k=>{const i=k%w,j=(k/w)|0,x=x0+i*step,y=y0+j*step,lo=low?low(x,y):0,at=(u,v)=>levels.at(x+u*step,y+v*step)-lo,gx=((i<nx?Z[k+1]:at(1,0))-(i?Z[k-1]:at(-1,0)))/(2*step),gy=((j<ny?Z[k+w]:at(0,1))-(j?Z[k-w]:at(0,-1)))/(2*step),l=1/hypot(gx,gy,1);return [-gx*l,-gy*l,l]}
  const vR=k=>{if(idR[k]>=0)return idR[k];const n=nor(k);return idR[k]=sh.v(x0+k%w*step,y0+((k/w)|0)*step,Z[k],n[0],n[1],n[2],F[k],A[k],ROAD,0,B[k],to,L[k*2],L[k*2+1],D[k],Q[k])}
  const vF=k=>{if(idF[k]>=0)return idF[k];const n=nor(k),x=x0+k%w*step,y=y0+((k/w)|0)*step,h=fine?RISE-.006-(F[k]<2.4?(RISE-.026)*flush(x,y)*(1-smooth(.2,2,F[k])):0):RISE;return idF[k]=sh.v(x,y,Z[k]+h,n[0],n[1],n[2],F[k],A[k],FOOT,Y[k],B[k],to,L[k*2],L[k*2+1],0,K[k])}
  const e1=fine?.06:0,e2=fine?.1:0,r=[],o=[],o2=[],c=[0,0,0,0]
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   const k=j*w+i;c[0]=k;c[1]=k+1;c[2]=k+w+1;c[3]=k+w;const f0=F[c[0]],f1=F[c[1]],f2=F[c[2]],f3=F[c[3]],lo=min(f0,f1,f2,f3),hi=max(f0,f1,f2,f3)
   if(lo>12)continue;if(skip&&skip(x0+(i+.5)*step,y0+(j+.5)*step))continue
   if(!(live[c[0]]&&live[c[1]]&&live[c[2]]&&live[c[3]]))continue
   if(lo<e1){
    const q=min(Q[c[0]],Q[c[1]],Q[c[2]],Q[c[3]]);if(hi<e1&&q>=0)sh.q(vR(c[0]),vR(c[1]),vR(c[2]),vR(c[3]))
    else if(max(Q[c[0]],Q[c[1]],Q[c[2]],Q[c[3]])>0){r.length=0;for(const n of c)r.push(vR(n));let g=r;if(hi>=e1)g=sh.cut(g,sh.u,2,0,-1,e1,o);if(q<0&&g.length>2)g=sh.cut(g,sh.e,1,0,1,0,o2);sh.fan(g)}
   }
   if(hi>e2){
    const k0=min(K[c[0]],K[c[1]],K[c[2]],K[c[3]]),k1=max(K[c[0]],K[c[1]],K[c[2]],K[c[3]]);if(k1<=0)continue
    if(lo>=e2&&k0>=0)sh.q(vF(c[0]),vF(c[1]),vF(c[2]),vF(c[3]))
    else{
     r.length=0;for(const n of c)r.push(vF(n));let g=r;if(lo<e2)g=sh.cut(g,sh.u,2,0,1,e2,o);if(k0<0&&g.length>2)g=sh.cut(g,sh.e,1,0,1,0,o2);if(g.length<3)continue;sh.fan(g)
     // faces: the kerb toward the road where it is not modelled, and the outer rim of the paving
     for(let i=0;i<g.length;i++){const a=g[i],b=g[(i+1)%g.length],E=sh.e,X=sh.u;if(!fine&&!flat&&X[a*2]===0&&X[b*2]===0)this.face(sh,a,b,RISE+.02,KERB);else if(E[a]===0&&E[b]===0&&step<4)this.face(sh,a,b,1.25,SIDE)}
     if(flat)for(const a of g)if(sh.u[a*2]===0&&!sh.l[a*4+3]){sh.p[a*3+1]-=RISE;sh.l[a*4+3]=1}
    }
   }
  }
 }
 // Upright face under the edge a-b, looking to the right of it
 face(sh,a,b,h,kind){
  const p=sh.p,ax=p[a*3],az=p[a*3+1],ay=-p[a*3+2],bx=p[b*3],bz=p[b*3+1],by=-p[b*3+2],l=hypot(bx-ax,by-ay);if(l<.01)return;const nx=(by-ay)/l,ny=-(bx-ax)/l,s=sh.u[a*2+1],f=sh.k[a*4+2],t=sh.k[a*4+3],q=abs(sh.u[b*2+1]-s)<9?sh.u[b*2+1]:s+l,L=sh.l
  const v=(x,y,z,u,w,i)=>kind===KERB?sh.v(x,y,z,nx,ny,0,u,w,KERB,0,f,t,L[i*4],L[i*4+1]):sh.v(x,y,z,nx,ny,0,u,w,SIDE,0,f,t,L[i*4],L[i*4+1])
  sh.q(v(ax,ay,az-h,s,0,a),v(bx,by,bz-h,q,0,b),v(bx,by,bz,q,.1,b),v(ax,ay,az,s,.1,a))
 }
 // Level of the finest surface, exactly as its triangles lie; falls back to the field outside it.
 at(x,y){
  const g=this.z,u=(x-g.x0)/g.step,v=(y-g.y0)/g.step;if(!(u>=0&&v>=0&&u<g.nx&&v<g.ny))return this.levels.at(x,y)
  const i=u|0,j=v|0,s=u-i,t=v-j,k=j*g.w+i,a=g.Z[k],b=g.Z[k+1],c=g.Z[k+g.w+1],d=g.Z[k+g.w];return s>=t?a+(b-a)*s+(c-b)*t:a+(c-d)*s+(d-a)*t
 }
}
const near2=(x,y)=>x>-104&&x<-24?near(PED,x,y):99

// ---- kerbs, islands, rails
// Kerb stones along a line whose footway lies on the left (hand 1) or the right (-1).
function kerbs(sh,z,line,{hand=1,closed=false,from=()=>BEFORE,to=()=>ALWAYS,style=0,flush=lowered}){
 const q=closed?[...line,line[0]]:line,S=lengths(q),n=q.length,PR=[[0,-.06],[.014,.098],[.036,RISE],[.215,RISE-.002]],V=[-.02,.098,.13,.33]
 const nrm=q.map((p,i)=>{const a=q[i?i-1:closed?n-2:0],b=q[i<n-1?i+1:closed?1:n-1],x=b[0]-a[0],y=b[1]-a[1],l=hypot(x,y)||1;return [-y/l*hand,x/l*hand]})
 // One row of vertices across the stone; every stretch between two points carries one pair of dates, so nothing is torn when a part of the line goes.
 const row=(i,f,t)=>{const [x,y]=q[i],[a,b]=nrm[i],zz=z(x,y),k=1-(1-.02/RISE)*flush(x,y),r=[]
  for(let j=0;j<3;j++){const [o0,h0]=PR[j],[o1,h1]=PR[j+1],c=j===0?[-a*.99,-b*.99,.12]:j===1?[-a*.75,-b*.75,.66]:[0,0,1];for(const [o,h,v] of [[o0,h0,V[j]],[o1,h1,V[j+1]]])r.push(sh.v(x+a*o,y+b*o,zz+(h>0?h*k:h),c[0],c[1],c[2],S[i],v,KERB,style,f,t))}return r}
 let old=null,F=-1,E=-1;for(let i=1;i<n;i++){
  const f=byte(max(from(...q[i-1]),from(...q[i]))),t=byte(min(to(...q[i-1]),to(...q[i])));if(f>=t){old=null;continue}
  if(!old||f!==F||t!==E)old=row(i-1,f,t);F=f;E=t;const r=row(i,f,t);for(let j=0;j<6;j+=2)hand>0?sh.q(old[j],r[j],r[j+1],old[j+1]):sh.q(r[j],old[j],old[j+1],r[j+1]);old=r
 }
}
// A polygon laid on the ground: long edges are halved until it follows the surface (bad: this edge does not yet).
function lay(ring,longest,emit,bad){
 const go=(a,b,c)=>{const p=dist(a,b),q=dist(b,c),r=dist(c,a),m=max(p,q,r);if(m<=longest&&(m<.4||!bad||!bad(a,b)&&!bad(b,c)&&!bad(c,a))){emit(a,b,c);return}const h=(u,v)=>[(u[0]+v[0])/2,(u[1]+v[1])/2];if(m===p){const k=h(a,b);go(a,k,c);go(k,b,c)}else if(m===q){const k=h(b,c);go(a,b,k);go(a,k,c)}else{const k=h(c,a);go(a,b,k);go(k,b,c)}}
 for(const [i,j,k] of T.ShapeUtils.triangulateShape(ring.map(p=>new T.Vector2(p[0],p[1])),[])){const a=ring[i],b=ring[j],c=ring[k];(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])>0?go(a,b,c):go(a,c,b)}
}
const turn=r=>{let s=0;for(let i=0,j=r.length-1;i<r.length;j=i++)s+=r[j][0]*r[i][1]-r[i][0]*r[j][1];return s}
function island(sh,z,pts,{pave,from,to=ALWAYS}){
 let r=thin(even(pts,.6,1,true),.008,2,true);if(turn(r)<0)r.reverse();const f=byte(from),t=byte(to),style=20+[0,2,2,3,4][pave]
 kerbs(sh,z,r,{hand:1,closed:true,style:1,from:()=>from,to:()=>to});const seen=new Map(),v=p=>{const k=round(p[0]*500)+','+round(p[1]*500);let n=seen.get(k);if(n===undefined)seen.set(k,n=sh.v(p[0],p[1],z(p[0],p[1])+RISE-(RISE-.02)*lowered(p[0],p[1])-.003,0,0,1,2,0,FOOT,style,f,t));return n}
 lay(r,1.5,(a,b,c)=>sh.t(v(a),v(b),v(c)))
}
// Tram track: a slab with grooved rails, 1.067 m between them. fine draws the rails as steel, otherwise the shader does.
const SECTION=[[-1.125,0,-.5895,0,SLAB,0],[-.5895,.003,-.5335,.003,RAIL,0],[-.5335,-.030,-.4975,-.030,RAIL,1],[-.4975,.002,-.4795,.002,RAIL,2],[-.4795,0,.4795,0,SLAB,0],[.4795,.002,.4975,.002,RAIL,2],[.4975,-.030,.5335,-.030,RAIL,1],[.5335,.003,.5895,.003,RAIL,0],[.5895,0,1.125,0,SLAB,0]]
const CHEEKS=[[-.5335,.003,-.030,1],[-.4975,.002,-.030,-1],[.4975,.002,-.030,1],[.5335,.003,-.030,-1]]
function track(sh,z,line,{fine,lift=.004,from=BEFORE,to=ALWAYS}){
 const S=lengths(line),n=line.length,f=byte(from),t=byte(to),rows=[]
 for(let i=0;i<n;i++){
  const a=line[max(0,i-1)],b=line[min(n-1,i+1)],[x,y]=line[i],l=dist(a,b)||1,nx=-(b[1]-a[1])/l,ny=(b[0]-a[0])/l,z0=z(x-nx*1.1,y-ny*1.1),z1=z(x+nx*1.1,y+ny*1.1),h=o=>mix(z0,z1,(o+1.1)/2.2)+lift,sl=(z1-z0)/2.2,row=[]
  const put=(o,d,kind,st,N,u=o)=>row.push(sh.v(x+nx*o,y+ny*o,h(o)+d,...N,u,S[i],kind,st,f,t)),up=[-nx*sl,-ny*sl,1]
  if(fine){for(const [o0,d0,o1,d1,kind,st] of SECTION){put(o0,d0,kind,st,up);put(o1,d1,kind,st,up)}for(const [o,d0,d1,s] of CHEEKS){put(o,s>0?d0:d1,RAIL,1,[nx*s,ny*s,0]);put(o,s>0?d1:d0,RAIL,1,[nx*s,ny*s,0])}}
  else{put(-1.125,0,SLAB,1,up);put(1.125,0,SLAB,1,up)}
  rows.push(row)
 }
 for(let i=1;i<n;i++){const a=rows[i-1],b=rows[i];for(let j=0;j<a.length;j+=2)sh.q(a[j],b[j],b[j+1],a[j+1])}
}

// The road surface where a track is not there yet, or not any more: the carriageway is cut out along it in all years
function closed(sh,z,line,from,to){
 const S=lengths(line),n=line.length,f=byte(from),t=byte(to),rows=line.map(([x,y],i)=>{const a=line[max(0,i-1)],b=line[min(n-1,i+1)],l=dist(a,b)||1,nx=-(b[1]-a[1])/l,ny=(b[0]-a[0])/l;return [-1.125,1.125].map(o=>sh.v(x+nx*o,y+ny*o,z(x+nx*o,y+ny*o),0,0,1,-3,S[i],ROAD,0,f,t,0,0,round(255*sat(.5+concrete(x,y)*.22))))})
 for(let i=1;i<n;i++)sh.q(rows[i-1][0],rows[i][0],rows[i][1],rows[i-1][1])
}

// ---- paint on the road
const WHITE=0,YELLOW=1,TAR=2,PATCH=3,RED=4
class Marks{
 constructor(sh,z){this.sh=sh;this.z=z;this.from=BEFORE;this.to=ALWAYS;this.wear=.25;this.rail=false;this.lift=.010}
 // Everything drawn in fn exists between two phases.
 when(from,to,fn){const a=this.from,b=this.to;this.from=from;this.to=to;fn();this.from=a;this.to=b;return this}
 v(x,y,u,w,c,kind=PAINT){const s=this.sh,own=kind===PAINT,n=s.v(x,y,this.z(x,y)+this.lift+(this.rail?.004:0),0,0,1,own?(this.rail?this.side(x,y):9):u,own?station(x,y):w,kind,c+8*round(sat(this.wear)*31),byte(this.from),byte(this.to),0,0,round(255*sat(.5+(x>-100&&x<112&&y>-164&&y<-20?concrete(x,y):-9)*.22)));if(this.rail)s.l[n*4+3]=round((.5+max(-2.95,min(2.95,this.side(x,y)))/6)*255);return n}
 side(x,y){let m=1e9,o=9;for(let i=1;i<NEARTRACK.length;i++){const a=NEARTRACK[i-1],b=NEARTRACK[i],dx=b[0]-a[0],dy=b[1]-a[1],L=hypot(dx,dy)||1,t=sat(((x-a[0])*dx+(y-a[1])*dy)/(L*L)),d=(x-a[0]-dx*t)**2+(y-a[1]-dy*t)**2;if(d<m){m=d;o=((y-a[1])*dx-(x-a[0])*dy)/L}}return o}
 // How many pieces a stretch needs so that the road never comes through the paint
 pieces(f,a,b){let n=max(1,ceil((b-a)/1.6));for(;n<8;n*=2){let m=0;for(let i=0;i<n;i++)for(const o of [0,1])m=max(m,f(mix(a,b,(i+.5)/n),o)-(f(mix(a,b,i/n),o)+f(mix(a,b,(i+1)/n),o))/2);if(m<.004)break}return n}
 // Painted line, optionally broken [mark, gap, start]. off shifts it to the left of its direction.
 line(pts,w=.1,c=WHITE,{dash,off=0,smooth:sm=false}={}){
  const q=sm?thin(even(pts,.8,1),.01,2):pts,S=lengths(q),L=S[S.length-1],put=(a,b)=>{let old=null;const cuts=[a];for(const s of S)if(s>a+.05&&s<b-.05)cuts.push(s);cuts.push(b)
   for(let i=0;i<cuts.length;i++){const n=i?this.pieces((s,o)=>{const [x,y,,,nx,ny]=along(q,S,s),d=off+(o-.5)*w;return this.z(x+nx*d,y+ny*d)},cuts[i-1],cuts[i]):1;for(let k=i?1:0;k<=(i?n:0);k++){const s=i?mix(cuts[i-1],cuts[i],k/n):a,[x,y,,,nx,ny]=along(q,S,s),r=this.v(x+nx*(off-w/2),y+ny*(off-w/2),-w/2,s,c),l=this.v(x+nx*(off+w/2),y+ny*(off+w/2),w/2,s,c);if(old)this.sh.q(old[0],r,l,old[1]);old=[r,l]}}}
  if(!dash){put(0,L);return this}for(let s=dash[2]||0;s<L-.2;s+=dash[0]+dash[1])put(max(0,s),min(L,s+dash[0]));return this
 }
 pair(pts,gap=.3,w=.13,c=WHITE,o={}){return this.line(pts,w,c,{...o,off:gap/2}).line(pts,w,c,{...o,off:-gap/2})}
 poly(ring,c=WHITE){const seen=new Map();lay(ring,1.6,(a,b,d)=>{const f=p=>{const k=round(p[0]*300)+','+round(p[1]*300);let n=seen.get(k);if(n===undefined)seen.set(k,n=this.v(p[0],p[1],0,0,c));return n};this.sh.t(f(a),f(b),f(d))},(a,b)=>this.z((a[0]+b[0])/2,(a[1]+b[1])/2)-(this.z(a[0],a[1])+this.z(b[0],b[1]))/2>.004);return this}
 // Arrow from tail to head: s straight on, l and r turn, sl and sr both ways.
 arrow(x0,y0,x1,y1,k='s',W=1){
  const L=hypot(x1-x0,y1-y0)||1,ux=(x1-x0)/L,uy=(y1-y0)/L,g=k.includes('r')?-1:1,draw=r=>this.poly(r.map(([u,v])=>[x0+ux*u-uy*v*W,y0+uy*u+ux*v*W])),h=min(1.5,L*.36),e=k[0]==='s'?L*.42:L-.6
  const bend=[[e+.14,.5*g],[e+.56,.5*g],[e+.02,1.2*g],[e-.52,.5*g],[e-.1,.5*g]]
  if(k[0]==='s')draw([[0,-.09],[L-h,-.09],[L-h,-.33],[L,0],[L-h,.33],[L-h,.09],[0,.09]]);if(k==='sl'||k==='sr')draw([[e+.14,.09*g],...bend,[e-.1,.09*g]])
  if(k==='l'||k==='r')draw([[0,-.09*g],[e+.14,-.09*g],...bend,[e-.1,.09*g],[0,.09*g]]);return this
 }
 // Lettering: centre, width across and length along the road, and the direction its top points to in degrees.
 text(e,x,y,w,h,deg){
  const a=(deg-90)*PI/180,c=cos(a),s=sin(a),n=4,id=[];for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const u=(i/n-.5)*w,v=(j/n-.5)*h;id.push(this.v(x+u*c-v*s,y+u*s+v*c,mix(e.u0,e.u1,i/n),mix(e.v1,e.v0,j/n),WHITE,LETTER))}
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=j*(n+1)+i;this.sh.q(id[k],id[k+1],id[k+n+2],id[k+n+1])}return this
 }
 // Something of cast iron let into the road: 0 square cover, 1 gully grating, 2 round cover
 // (up: how high above the road, for covers in a footway)
 iron(x,y,st,deg=0,r=st===1?.24:.31,up=0){const a=deg*PI/180,c=cos(a)*r,s=sin(a)*r,h=(u,v)=>{const X=x+u*c-v*s,Y=y+u*s+v*c,n=this.sh.v(X,Y,this.z(X,Y)+.007+up,0,0,1,u*r,v*r,IRON,st,byte(this.from),byte(this.to));return n};if(st===2){const q=Array.from({length:12},(_,i)=>h(cos(i*PI/6),sin(i*PI/6)));this.sh.fan(q)}else this.sh.q(h(-1,-1),h(1,-1),h(1,1),h(-1,1));return this}
}

// The junction as it is painted today, read from the unrolled panoramas (good to about 0.2 m).
const SKR=[[-79,-43.7],[-65.4,-44.9],[-60,-45.5],[-55,-45.75],[-50,-45.6],[-45,-45.85],[-40,-46.3],[-35,-46.5],[-25.4,-47.4],[-19.5,-48.1],[-16,-48.45],[-12,-49.25],[-10,-49.85],[-6,-50.9],[-2.8,-51.7],[-.2,-52.2],[2.3,-52.95],[6.5,-54.1],[9.8,-55.2]]
const JUNCTION=[[21.4,-64.6],[26.6,-59.15],[28.5,-59.35],[31,-59.6],[35.8,-60.35],[39.3,-60.85],[43.5,-61.3],[46,-61.8],[51.2,-62.8],[46,-64.2],[43.5,-65.3],[40.3,-66.3],[36.8,-67.3],[35.2,-67.55],[31.8,-66.85],[28,-65.95],[25.3,-65.5],[23.5,-64.95]]
const HATCH=[[25.8,-60.55,28.4,-59.5],[22,-64.3,34.3,-60.35],[26.9,-65.5,41,-61.1],[35.4,-64.5,43.2,-61.6],[31.9,-66.85,35.2,-65.65],[36.3,-67.1,44.9,-63.85],[23,-63.6,23.5,-64.8],[24.7,-61.2,26.3,-65.5],[26.6,-59.5,29.7,-66.2],[30.1,-59.8,32.8,-67],[33.6,-60.3,35.8,-67.4],[35.5,-60.5,37.6,-66.9],[38.5,-61,40.2,-66.3],[41.2,-61.2,43,-65.4],[43.6,-61.6,44.9,-63.9]]
const TERMINUS=[[-51.2,-120.2],[-49.8,-116.2],[-48.1,-111.4],[-45.7,-106.9],[-42.1,-101.9],[-37.4,-96.5],[-33.8,-92.8],[-31,-89.7],[-29,-87.4],[-27.4,-86],[-24.7,-84.6],[-22,-83],[-19.4,-81.2],[-21.2,-85.2],[-22.5,-88],[-27.7,-92.1],[-31.1,-95.6],[-34.4,-99.1],[-37.4,-102.9],[-39.9,-107],[-42.3,-111.3],[-44.9,-116.5],[-47.4,-121.8]]
const ON=[1,1.1],GUIDE=[1,5]
// Parallel lines at an angle, kept inside a polygon
function hatch(m,ring,deg,pitch,w,c){
 const a=deg*PI/180,ux=cos(a),uy=sin(a),P=ring.map(([x,y])=>[x*ux+y*uy,-x*uy+y*ux]),V=P.map(p=>p[1]),lo=min(...V),hi=max(...V)
 for(let v=lo+pitch*.5;v<hi;v+=pitch){const xs=[];for(let i=0,j=P.length-1;i<P.length;j=i++)if((P[i][1]>v)!==(P[j][1]>v))xs.push(P[i][0]+(v-P[i][1])*(P[j][0]-P[i][0])/(P[j][1]-P[i][1]));xs.sort((p,q)=>p-q);for(let i=0;i+1<xs.length;i+=2)if(xs[i+1]-xs[i]>.5)m.line([[xs[i]*ux-v*uy,xs[i]*uy+v*ux],[xs[i+1]*ux-v*uy,xs[i+1]*uy+v*ux]],w,c)}
}
const seg=(m,l,w,c,o)=>l.forEach(([a,b,x,y])=>m.line([[a,b],[x,y]],w,c,o))
function today(m,signs){
 const big=(s,font='grotesk')=>signs.text(s,{font,weight:700,size:120,colour:'#ffffff',padX:.02,padY:0,lead:.86})
 // Shan Kwong Road
 m.wear=.24;m.pair(SKR,.31,.14,WHITE,{smooth:true})
 m.pair([[34,-51.02],[15,-50.32],[11.6,-50.1]],.24,.1,YELLOW).pair(south.filter(p=>p[0]>-79&&p[1]>-57).map(p=>[p[0]+(p[0]>-9?.35:.04),p[1]+.5]),.24,.1,YELLOW).pair(village.filter(p=>p[0]<-66&&p[1]<-39).map(p=>[p[0],p[1]-.5]),.24,.1,YELLOW)
 for(let i=0;i<8;i++)m.line([[-86,-39.6-i],[-82,-39.95-i]],.42,YELLOW)
 m.line([[-88.5,-39],[-88.3,-43]],.2).line([[-79.4,-43.6],[-79.7,-47.6]],.2)
 const box=[[-59.2,-42],[-50.2,-42.4],[-50.4,-49.9],[-59.4,-49.3]];m.wear=.34;m.line([...box,box[0]],.2,YELLOW);hatch(m,box,40,2.6,.14,YELLOW);hatch(m,box,-50,2.6,.14,YELLOW)
 const up=[[-61.7,-30.5],[-55.4,-26.4],[-49.5,-33.7],[-57.2,-37.6]];m.wear=.45;m.line([...up,up[0]],.18,YELLOW);hatch(m,up,0,2.6,.13,YELLOW);hatch(m,up,90,2.6,.13,YELLOW)
 m.wear=.3;m.line([[-56.9,-41],[-52,-41.35]],.15,WHITE,{dash:[.6,.3]}).line([[-56.9,-41.35],[-52,-41.7]],.15,WHITE,{dash:[.6,.3]}).poly([[-58.9,-34.2],[-58.1,-34.2],[-58.5,-36]])
 m.arrow(-65,-47.3,-69,-47).arrow(-36.3,-49.3,-39.7,-49.1).arrow(-15,-51.5,-20,-51.1).arrow(-31,-40.4,-27.6,-42.3,'r').arrow(-17.3,-46.2,-13.3,-46.8)
 m.line([[-29,-43.4],[-17.5,-44.2]],.1,WHITE,{dash:ON})
 // crossings: yellow stripes, studs and stop lines
 m.wear=.3;for(const y of [-51.2,-52.15,-53.15,-54.1,-55.15])m.line([[28.5,y],[32.3,y-.1]],.32,YELLOW)
 seg(m,[[14.5,-57.1,18.2,-58],[14.3,-57.95,17.75,-58.9],[14.2,-58.9,17.3,-59.8],[14.1,-60.1,17.2,-60.8],[13.8,-61,16.9,-61.8],[13.5,-62,16.7,-62.75],[-3.7,-63.6,-3.75,-67],[-3.1,-63.6,-3.1,-67],[-2.2,-63.6,-2.2,-67],[-1.2,-63.6,-1.2,-67],[-.3,-63.6,-.3,-67],[.4,-63.6,.4,-67]],.32,YELLOW)
 m.rail=true;for(let i=0;i<9;i++)m.line([[12.4+i*.325,-68.7-i*.95],[17.75+i*.35,-67.05-i*.93]],.33,YELLOW);m.rail=false
 m.wear=.24;for(let y=-50.7;y>-55.7;y-=.55)m.line([[28.05,y],[28.35,y]],.1).line([[32.45,y],[32.75,y]],.1)
 m.line([[26.3,-50.6],[26.35,-55.7]],.3).line([[-4.85,-69.35],[.6,-69.15]],.3).line([[55.7,-63.1],[55.7,-68.9]],.3);m.rail=true;m.line([[11,-68.75],[11.2,-70.4],[13.5,-77.4]],.3);m.rail=false
 // up lane and slip road
 seg(m,[[2.1,-56.8,6,-57.75],[7.9,-58.15,12,-58.97],[19.2,-60.8,23.4,-61.9]],.12);m.arrow(22.5,-63.35,18.4,-61.9).arrow(10,-60.6,5.9,-59.3).arrow(-1.4,-61.2,-3.2,-57.4,'l',.9)
 m.line([[-8,-75.9],[-4.2,-74.1],[-2.2,-72.9],[.55,-70.6]],.14).line([[-4.1,-74.3],[.2,-72.5],[.75,-72.2]],.14).line([[-2.2,-72.9],[-2.3,-73.3],[-1.8,-73.35]],.14).line([[-.2,-71.3],[-.55,-72.2],[.2,-72.5]],.14).arrow(-7.4,-73.7,-4.4,-71.3)
 // yellow box over the tram track
 m.rail=true;m.wear=.36;m.line([...JUNCTION,JUNCTION[0]],.22,YELLOW);seg(m,HATCH,.15,YELLOW);m.wear=.5;m.line([...TERMINUS,TERMINUS[0]],.18,YELLOW);hatch(m,TERMINUS,8,3.3,.14,YELLOW);hatch(m,TERMINUS,-82,3.3,.14,YELLOW);m.rail=false
 // Wong Nai Chung Road: guide lines, merge, bay, lane lines
 m.wear=.28;m.rail=true;seg(m,[[36.2,-63.65,38.6,-62.35],[41.3,-60.7,43.6,-59.4]],.12);m.rail=false;seg(m,[[45.5,-58.85,49,-57.6],[51,-57.5,54.7,-57.45],[56.7,-57.4,60.7,-57.4]],.12);m.line([[63.9,-57.45],[90,-57.4]],.12,WHITE,{dash:GUIDE})
 seg(m,[[21.3,-70.9,25.3,-69.35],[27,-68.6,31.2,-67.15],[37.05,-56.75,38,-56.55],[38.85,-56.3,39.8,-56.05],[40.6,-55.8,41.6,-55.55],[42.65,-55.4,43.7,-55.15]],.12)
 m.line([[45.4,-54.8],[49,-54],[56,-53.45],[69,-53.6],[79,-53.85],[92.4,-54.05]],.14,WHITE,{dash:ON,smooth:true}).arrow(49.3,-51.7,53.5,-52.35)
 m.line([[56.7,-62.45],[74,-61.6],[82,-61.35],[112,-60.95]],.13).line([[56.7,-63],[74,-61.95],[82,-61.7],[112,-61.3]],.13);for(let x=57.5;x<79;x+=1.9){const w=(79-x)*.027;m.line([[x,-62.42+(x-56.7)*.05-w*.02],[x+.55,-62.95+(x-56.7)*.055+.02]],.12)}
 m.line([[56,-65.93],[79,-65.3],[90,-65.1],[112,-64.6]],.12,WHITE,{dash:[4,2]}).arrow(74.6,-63.9,70.9,-63.75,'r').arrow(74.9,-67.4,71.1,-67.2,'r')
 m.wear=.2;for(const y of [-63.35,-66.95]){m.text(big('SHAN'),77.45,y,2.2,1.9,180).text(big('KWONG'),80,y,2.55,2,180).text(big('ROAD'),82.55,y,2.2,1.9,180).text(big('山光道','sans'),85.7,y,2.5,2.5,180)}
 m.wear=.5;m.text(big('BUS'),83.05,-52.55,1.5,1.3,0).text(big('STOP'),81,-52.55,1.75,1.9,0).text(big('巴士','sans'),78,-52.5,1.7,2.4,0).text(big('站','sans'),74.35,-52.45,1.7,2.6,0)
 // south road
 m.wear=.32;m.pair([[-18.1,-80.5],[-15.9,-79.5],[-13.1,-78.2],[-10.4,-76.9],[-7.6,-75.6],[-4,-73.9]],.28,.12).pair([[-10,-80.7],[-7,-79.1],[-2.6,-76.9],[1.9,-74.7],[6.3,-72.7],[10.8,-70.7]],.28,.12)
 m.line([[-17.1,-88.8],[12,-74.3]],.12);seg(m,[[-22.8,-92.9,-17.6,-89.2],[-27.3,-96.9,-23.9,-93.8],[-31.5,-101.6,-28.5,-98.2],[-35,-106.3,-32.7,-102.9],[-38.1,-112,-36.1,-108.3],[-40.9,-117.6,-39,-113.8],[-52.2,-132.4,-51.7,-131.2],[-49.9,-127.2,-49.3,-126.1]],.12);m.line([[-58.7,-158.4],[-57.6,-148.7],[-56,-142.2],[-54.2,-137.1]],.12)
 m.arrow(-1.2,-77.9,2.4,-76.4).arrow(2.25,-80.25,4.9,-79.2).arrow(-39.5,-111.5,-37.4,-107.7,'sl').arrow(-36.6,-113,-34.5,-109.2).arrow(-25.7,-94.6,-22.2,-91.6,'sl')
 // the reserved tram lane: lettering in the slab and hatching before it
 m.rail=true;m.wear=.42;for(let i=0;i<7;i++){const x=-22+i*1.85,y=-86.2+i*1.27;m.line([[x+.5,y-.95],[x+.35,y+1.05]],.14)}const B=(s,x,y,l,f)=>m.text(big(s,f),x,y,.86,l,25);B('TRAM',-10.8,-79.15,1.5);B('LANE',-8.8,-78.2,1.5);B('電車',-6.7,-77.15,1.6,'sans');B('綫',-4.9,-76.3,1,'sans');m.rail=false
 // sealed joints and the newer asphalt of the crossings
 m.wear=0;m.lift=.007;m.line([[33,-53.4],[27.6,-53.2],[14,-52.9],[4,-51.6]],.05,TAR).line([[96,-55.9],[70,-55.8],[50,-55.7],[41,-56.6]],.05,TAR).line([[96,-64.5],[80,-64.7],[58,-65.2],[47,-66.6]],.05,TAR).line([[-13,-82.3],[2,-75.7],[14,-71]],.05,TAR);m.lift=.010
}
function earlier(m){
 // Tarred roads got their first lines in the fifties: a broken line in the middle of Shan Kwong Road, a stop line at its foot
 m.when(P(1953),P(1974),()=>{m.wear=.45;m.line(SKR.slice(0,14),.1,WHITE,{dash:[1.8,3.6],smooth:true}).line([[-1.6,-51.8],[-3,-56.4]],.22)})
 m.when(P(1974),ONEWAY,()=>{m.wear=.3;m.line(SKR.slice(0,14),.12,WHITE,{smooth:true}).line([[-1.6,-51.8],[-3,-56.4]],.3).line([[46,-56.9],[112,-56.4]],.1,WHITE,{dash:[1.8,3.6]}).line([[46,-65.6],[112,-64.6]],.1,WHITE,{dash:[1.8,3.6]});m.pair([[96,-54.25],[79,-51.95],[34,-51],[15,-50.35],[4,-49.4]],.24,.1,YELLOW)})
}
function ironwork(m){
 for(const [x,y] of [[17.3,-63.3],[19.2,-63.8],[-58.4,-40.95],[62,-51.5],[88,-53.2],[46,-68.15],[70,-68.45],[95,-67.95],[28,-70.7],[8,-79.4],[-12.4,-54.95],[-34.4,-52.35],[-70,-48.6],[-52,-114],[-9,-87.4],[-27,-100.4],[-38,-119.5],[-50,-148]])m.iron(x,y,1,x<-40&&y<-90?62:x<8&&y<-78?28:0)
 for(const [x,y,r] of [[45.5,-56.95],[40.1,-58.8],[-13.4,-52.4],[3.1,-55.3],[62.6,-66.4],[-41,-47.6],[-66,-45.9],[-30.5,-105],[74.6,-55]])m.iron(x,y,r||(x*7&1?2:0),x<-20?-6:0)
 // in the channel before the hospital, at the kerb of the time
 m.when(TAKEN[0],ALWAYS,()=>{for(const [x,y] of [[11.3,-50.05],[-6.6,-47.5],[-29.5,-39.9]])m.iron(x,y,1,0);m.iron(22.2,-53.1,0,0)})
 m.when(BEFORE,TAKEN[1],()=>{for(const [x,y,d] of [[11.3,-55.58],[-6.75,-52.72,-12],[-29.72,-40.12,-33]])m.iron(x,y,1,d||0);m.iron(22.2,-59.4,0,0)})
 m.when(P(1996),ALWAYS,()=>{m.iron(32.7,-65.9,0,20,.4);m.iron(10.5,-54.2,0,10)})
 // four covers in the paving of the tram island (panorama of 2009)
 m.when(ONEWAY-.02,ALWAYS,()=>{for(const [x,y,q] of [[11.65,-67.75,.4],[12.35,-67.2,.33],[13.1,-67.05,.29],[13.8,-66.75,.29]])m.iron(x,y,0,20,q,RISE)})
}

// ---- things that stand in the street
const GREY='#989c9d',STEEL='#a2acb1',BLACK='#26292a',IRONWORK='#2f3533'
// Models face -y: arms and signal heads point that way. Heights in metres above the paving. Those far from the hospital are drawn coarser (c).
const MODELS={
 gas(k,c){
  if(c){const q=(r,z)=>[[-r,-r,z],[r,-r,z],[r,r,z],[-r,r,z]],a=q(.10,2.9),b=q(.2,3.33),d=q(.05,3.56);k.mat('iron',IRONWORK).lathe([[.14,0],[.10,.8],[.055,.92],[.045,2.9]],0,0,0,5);for(let i=0;i<4;i++){const j=(i+1)%4;k.mat('glow','#ffd9a0').face([a[i],a[j],b[j],b[i]]);k.mat('iron',IRONWORK).face([b[i],b[j],d[j],d[i]])}return}
  k.mat('iron',IRONWORK).lathe([[.17,0],[.17,.14],[.12,.22],[.10,.8],[.065,.92],[.045,2.72],[.075,2.78],[.03,2.9]],0,0,0,8);k.tube([[-.33,0,2.52],[.33,0,2.52]],.013,5)
  const q=(r,z)=>[[-r,-r,z],[r,-r,z],[r,r,z],[-r,r,z]],a=q(.10,2.92),b=q(.185,3.32),e=q(.225,3.34),d=q(.07,3.52);for(let i=0;i<4;i++){const j=(i+1)%4;k.mat('glow','#ffd9a0').face([a[i],a[j],b[j],b[i]]);k.mat('iron',IRONWORK).face([e[i],e[j],d[j],d[i]]).tube([a[i],b[i]],.012,4)}
  k.face([e[3],e[2],e[1],e[0]]).lathe([[.075,0],[.085,.07],[.05,.12],[.02,.2],[0,.27]],0,0,3.5,8)
 },
 swan(k,c){
  if(c){k.mat('iron','#555b58').lathe([[.10,0],[.06,1.05],[.042,5.3]],0,0,0,5);k.tube([[0,0,5.2],[0,-.3,5.86],[0,-.8,5.88],[0,-1.12,5.5]],.024,3);k.mat('paint','#4c5a50').lathe([[.235,0],[.06,.15],[0,.24]],0,-1.12,5.28,7);k.mat('glow','#ffd6a0').lathe([[0,-.07],[.2,.035]],0,-1.12,5.27,7);return}
  k.mat('iron','#555b58').lathe([[.10,0],[.10,1],[.06,1.08],[.042,5.3]],0,0,0,8);k.tube([[0,0,5.2],[0,-.05,5.6],[0,-.3,5.86],[0,-.7,5.9],[0,-1.02,5.76],[0,-1.12,5.5]],.022,6)
  k.mat('paint','#4c5a50').lathe([[.235,0],[.16,.09],[.06,.15],[.05,.24]],0,-1.12,5.28,12);k.mat('glow','#ffd6a0').lathe([[0,-.09],[.055,-.05],[.05,.03],[.2,.035]],0,-1.12,5.27,10)
 },
 // Slim steel column with a goose-neck, from the street photograph of 1957
 fifties(k,c){
  if(c){k.mat('iron','#a9a99f').lathe([[.115,0],[.098,1.6],[.058,9.3]],0,0,0,5);k.tube([[0,0,9.2],[0,-.1,10.0],[0,-.7,10.25],[0,-2.2,10.06]],.036,3);k.mat('iron','#7f827c').lathe([[.31,0],[.17,.15],[0,.3]],0,-2.32,9.84,7);k.mat('glow','#fff0cf').lathe([[0,-.17],[.2,-.1],[.29,0]],0,-2.32,9.84,7);return}
  k.mat('iron','#a9a99f').lathe([[.13,0],[.13,.1],[.105,.14],[.098,1.6],[.082,1.66],[.058,9.3]],0,0,0,8);k.tube([[0,0,9.2],[0,0,9.75],[0,-.1,10.05],[0,-.33,10.22],[0,-.7,10.25],[0,-1.5,10.16],[0,-2.2,10.06]],.036,6)
  k.mat('iron','#7f827c').lathe([[.31,0],[.29,.07],[.17,.15],[.07,.2],[.05,.3],[0,.33]],0,-2.32,9.84,12);k.mat('glow','#fff0cf').lathe([[0,-.17],[.13,-.14],[.24,-.06],[.29,.0]],0,-2.32,9.84,12)
 },
 column(k,c){if(c){k.mat('panel','#868c8e').lathe([[.13,0],[.112,2.15],[.046,9.2]],0,0,0,5);k.tube([[0,0,9.05],[0,-.5,9.6],[0,-1.75,9.8]],.034,3);return}k.mat('panel','#868c8e').lathe([[.18,0],[.18,.03],[.102,.05],[.097,2.15],[.071,2.27],[.044,9.2]],0,0,0,10);k.tube([[0,0,9.05],[0,-.35,9.5],[0,-1.0,9.72],[0,-1.75,9.8]],.03,6);k.mat('panel','#8b9092').box(-.07,-.115,.45,.07,-.09,1.05,'k')},
 sodium(k){k.mat('panel','#a3a7a6').prism([[-.09,-1.62],[-.15,-2.0],[-.13,-2.42],[.13,-2.42],[.15,-2.0],[.09,-1.62]],9.78,9.9,{bottom:true});k.mat('glow','#ffb45e').prism([[-.12,-2.38],[.12,-2.38],[.13,-1.95],[-.13,-1.95]],9.68,9.78,{bottom:true,top:false})},
 led(k){k.mat('panel','#7f8587').box(-.16,-2.35,9.8,.16,-1.65,9.87,'');k.mat('glow','#f4f6ff').face([[-.13,-1.72,9.795],[.13,-1.72,9.795],[.13,-2.3,9.795],[-.13,-2.3,9.795]])},
 // Column with an arm to either side, on the racecourse footway
 twin(k){k.mat('panel','#7f898f').lathe([[.2,0],[.2,.03],[.118,.05],[.112,2.15],[.082,2.27],[.05,9.8],[0,9.85]],0,0,0,10);k.tube([[0,-1.7,9.9],[0,0,9.76],[0,1.7,9.9]],.03,6);k.mat('panel','#7f8587').box(-.15,-2.3,9.86,.15,-1.6,9.94,'').box(-.15,1.6,9.86,.15,2.3,9.94,'');k.mat('glow','#f4f6ff');for(const y of [-1.95,1.95])k.face([[-.12,y+.3,9.855],[.12,y+.3,9.855],[.12,y-.3,9.855],[-.12,y-.3,9.855]])},
 // Tall white mast with traffic cameras
 // (.6 m thick at the foot and .36 m under the crown, a caged dish with housings hanging from it: panoramas of 2009 and 2026)
 mast(k){
  k.mat('panel','#e2e4e0').lathe([[.42,0],[.42,.03],[.31,.05],[.29,2.82],[.298,2.85],[.272,2.92],[.235,8.5],[.18,14.9],[0,14.95]],0,0,0,16);k.mat('panel','#5a6163').lathe([[.2,14.55],[.34,14.7],[.6,15.0],[.62,15.12],[.5,15.3],[.2,15.42],[0,15.44]],0,0,0,12)
  const ring=(R,z)=>k.tube(Array.from({length:13},(_,i)=>[R*cos(i*PI/6),R*sin(i*PI/6),z]),.018,4);ring(.72,14.62);ring(.74,15.05);for(let i=0;i<8;i++){const a=i*PI/4;k.tube([[.17*cos(a),.17*sin(a),14.5],[.72*cos(a),.72*sin(a),14.62],[.74*cos(a),.74*sin(a),15.05],[.5*cos(a),.5*sin(a),15.3]],.014,3)}
  for(const [a,z,c] of [[200,14.1,'#c9ccc8'],[285,14.12,'#b9bdba'],[20,14.02,'#3c4244'],[110,14.1,'#3c4244']])k.frame(.66*cos(a*PI/180),.66*sin(a*PI/180),z,a,()=>{k.mat('panel',c).box(-.26,-.1,0,.24,.1,.24,'').box(-.03,-.03,.24,.03,.03,.52,'')});k.frame(.3,-.95,15.3,-70,()=>k.mat('panel','#4b5254').box(-.16,-.14,0,.16,.14,.26,'').box(-.7,-.02,.02,-.16,.02,.06,''))
 },
 // far away a lamp is a stick and a head
 lampfar(k){k.mat('panel',GREY).lathe([[.10,0],[.055,9.7]],0,0,0,3);k.face([[0,0,9.6],[0,-1.9,9.74],[0,-1.9,9.84],[0,0,9.72]]).face([[0,0,9.72],[0,-1.9,9.84],[0,-1.9,9.74],[0,0,9.6]]);k.mat('panel','#8f9496').box(-.16,-2.4,9.78,.16,-1.7,9.9,'bk');k.mat('glow','#fff3e2').face([[-.2,-1.6,9.775],[.2,-1.6,9.775],[.2,-2.5,9.775],[-.2,-2.5,9.775]])},
 tramold(k,c){if(c){k.mat('iron',BLACK).lathe([[.17,0],[.15,1.05]],0,0,0,6);k.mat('iron','#b4b2a6').lathe([[.12,1.05],[.095,3.96],[.08,6.6],[.09,6.8],[0,7.2]],0,0,0,6);return}k.mat('iron',BLACK).lathe([[.19,0],[.19,.1],[.155,.2],[.15,1.05],[.12,1.12]],0,0,0,10);k.mat('iron','#b4b2a6').lathe([[.12,1.12],[.112,3.9],[.095,3.96],[.08,6.55],[.115,6.62],[.05,6.7],[.085,6.8],[.03,6.9],[0,7.2]],0,0,0,10)},
 tramnew(k,c){if(c){k.mat('panel',STEEL).lathe([[.13,0],[.095,6.95],[0,7.05]],0,0,0,6);return}k.mat('panel',STEEL).lathe([[.2,0],[.2,.03],[.115,.05],[.095,6.95],[.1,7.0],[0,7.05]],0,0,0,10);k.box(-.1,-.03,6.2,.1,.13,6.3,'')},
 telegraph(k){k.mat('timber','#6b5f50').lathe([[.15,0],[.10,8.6],[0,8.7]],0,0,0,7);for(const z of [7.7,8.25]){k.box(-.85,-.16,z-.05,.85,-.07,z+.05,'');k.mat('stonepanel','#d9d6cc');for(const x of [-.75,-.4,.4,.75])k.lathe([[.03,0],[.045,.05],[.03,.1],[0,.13]],x,-.115,z+.05,5);k.mat('timber','#6b5f50')}},
 sigpost(k){k.mat('panel','#a4a9aa').lathe([[.13,0],[.13,.02],[.057,.03],[.057,3.42],[.03,3.46],[0,3.46]],0,0,0,8);k.mat('panel','#3a3e40').box(-.09,-.075,1.02,.09,.075,1.34,'')},
 // Three lamps of 200 mm under long hoods
 signal(k){
  k.mat('panel','#1d2021');for(const z of [2.3,2.92])k.box(-.02,-.19,z-.02,.02,0,z+.02,'k');k.box(-.15,-.4,2.13,.15,-.19,3.07,'');for(let i=0;i<3;i++)lens(k,0,-.402,2.91-i*.31,.1,i,['#ff2a12','#ffab1a','#1fe08a'][i])
 },
 // Red man over green man
 walk(k){k.mat('panel','#1d2021');k.box(-.02,-.17,2.5,.02,0,2.54,'k').box(-.15,-.36,2.17,.15,-.17,2.83,'');lens(k,0,-.362,2.66,.1,0,'#ff3016',true);lens(k,0,-.362,2.34,.1,2,'#22e58c',true)},
 // Three rails through square posts, with a rounded end where the fence stops; along the hospital plain bent tubes
 hoop(k){k.mat('panel','#92989a').box(-1.09,-.035,0,-1.02,.035,1.06,'b');for(const [z,r] of [[1.02,.026],[.66,.02],[.3,.02]])k.tube([[-1.055,0,z],[1.055,0,z]],r,5)},
 hoopend(k){k.mat('panel','#92989a').box(-.035,-.035,0,.035,.035,1.06,'b');const q=[[0,0,1.02]];for(let i=0;i<=4;i++){const a=PI/2-PI/2*i/4;q.push([.24+.16*cos(a),0,.86+.16*sin(a)])}for(let i=0;i<=4;i++){const a=-PI/2*i/4;q.push([.24+.16*cos(a),0,.46+.16*sin(a)])}q.push([0,0,.3]);k.tube(q,.024,5);k.tube([[0,0,.66],[.4,0,.66]],.02,5)},
 bow(k){k.mat('panel','#a2a7a9');bow(k,.88,.97,.17,.03)},
 railing(k,c){const n=c||k.detail<.6?7:13,w=c?.011:.009;k.mat('panel',GREY).box(-1.03,-.03,0,-.97,.03,1.12).box(-.97,-.02,1.02,.97,.02,1.07,'').box(-.97,-.015,.12,.97,.015,.16,'');for(let i=1;i<=n;i++){const x=-1+2*i/(n+1),a=[x-w,-w],b=[x+w,-w],d=[x,w];for(const [u,v] of [[a,b],[b,d],[d,a]])k.face([[...u,.16],[...v,.16],[...v,1.02],[...u,1.02]])}},
 railold(k){k.mat('iron','#dcdccf').cylinder(-1,0,0,1.05,.035,.035,6);k.tube([[-1,0,1],[1,0,1]],.024,5);k.tube([[-1,0,.55],[1,0,.55]],.02,5)},
 // Bendable black bollard with a round top and one reflecting band, faded to cream on the tram island
 post(k){bollard(k,'#c9c2a6')},postvillage(k){bollard(k,'#cf8f34')},
 // Bendable orange post with a small blue disc: keep left
 delineator(k){k.mat('rubber','#26262a').cylinder(0,0,0,.05,.17,.15,10);k.mat('plastic','#c4893f').lathe([[.13,.05],[.10,.3],[.085,.8],[.06,.98],[0,1]],0,0,0,10);k.mat('plastic','#e4e2da').cylinder(0,0,.56,.68,.095,.092,10,{caps:false});k.mat('plastic','#1d4a8f').face(Array.from({length:12},(_,i)=>[.1*cos(i*PI/6),-.105,.84+.1*sin(i*PI/6)]))},
 cone(k){k.mat('rubber','#1f1f20').box(-.18,-.18,0,.18,.18,.035,'b');k.mat('plastic','#b0432f').lathe([[.13,.03],[.03,.72],[0,.73]],0,0,0,10);k.mat('plastic','#e6e4dc').lathe([[.094,.3],[.069,.46]],0,0,0,10)},
 // Shield behind the signals that drivers meet first: black with a pale edge
 shield(k){const q=(w,h,y)=>{const o=[];for(let i=0;i<=8;i++){const a=PI*i/8;o.push([w*cos(a),y,2.6+h-w+w*sin(a)])}for(let i=0;i<=8;i++){const a=PI+PI*i/8;o.push([w*cos(a),y,2.6-h+w+w*sin(a)])}return o};k.mat('paintwall','#d6d7d1').face(q(.36,.67,-.235));k.mat('panel','#17191a').face(q(.325,.635,-.245)).face(q(.36,.67,-.22).reverse())},
 // White lantern on a yellow foot
 keepleft(k){k.mat('plastic','#d3a32e').lathe([[.2,0],[.19,.05],[.175,.6],[.17,.62]],0,0,0,12);k.mat('glow','#fff1d0').lathe([[.17,.62],[.18,.66],[.18,1.08],[.14,1.15],[0,1.17]],0,0,0,12)},
 bin(k){k.mat('plastic','#94633f').prism([[-.24,-.21],[.24,-.21],[.24,.21],[-.24,.21]],.06,.92);k.mat('plastic','#3a3d3e').box(-.25,-.22,0,.25,.22,.06).box(-.26,-.23,.92,.26,.23,.99,'').box(-.16,-.222,.68,.16,-.21,.8,'k')},
 litter(k){k.mat('concrete','#a39e92').box(-.42,-.25,0,.42,.25,.82);k.mat('timber','#3e4a41').box(-.45,-.28,.82,.45,.28,.9,'').box(-.25,-.26,.5,.25,-.25,.7,'k')},
 hydrant(k){k.mat('iron','#a5342a').lathe([[.17,0],[.17,.05],[.105,.08],[.10,.62],[.13,.66],[.13,.72],[.09,.8],[.04,.88],[0,.9]],0,0,0,10);k.mat('iron','#c9c5b8');for(const s of [-1,1])k.box(s*.09,-.05,.42,s*.2,.05,.52,'')},
 // the dark one behind the signal of the racecourse side, in the view of 2009
 kiosk(k){k.mat('panel','#535b61').box(-.42,-.25,.08,.42,.25,1.7).box(-.45,-.28,1.7,.45,.28,1.76,'');k.mat('concrete','#8f8a80').box(-.45,-.28,0,.45,.28,.08);k.mat('panel','#383e43').box(-.003,-.254,.15,.003,-.25,1.62,'k')},
 cabinet(k){k.mat('panel','#8d9490').box(-.5,-.22,.08,.5,.22,1.28).box(-.52,-.24,1.28,.52,.24,1.33,'');k.mat('concrete','#8f8a80').box(-.52,-.24,0,.52,.24,.08);k.mat('panel','#5c6360').box(-.003,-.224,.15,.003,-.22,1.22,'k')},
 // Control cabinet of the junction, plain pale steel
 control(k){k.mat('panel','#b9c4c9').box(-.4,-.22,.07,.4,.22,1.4).box(-.42,-.24,1.4,.42,.24,1.45,'');k.mat('concrete','#8f8a80').box(-.42,-.24,0,.42,.24,.07);k.mat('panel','#75838a').box(-.003,-.224,.12,.003,-.22,1.36,'k').box(.3,-.23,.8,.33,-.22,.88,'k')},
 meter(k){k.mat('panel','#7e8688').cylinder(0,0,0,1.05,.032,.032,6);k.mat('panel','#5d6a72').box(-.09,-.07,1.05,.09,.07,1.32,'');k.mat('flat','#20282a').box(-.05,-.073,1.17,.05,-.07,1.26,'k')}
}
const bollard=(k,band)=>{k.mat('plastic','#1d1e20').lathe([[.09,0],[.088,.03],[.072,.05],[.07,.8],[.062,.87],[.035,.92],[0,.93]],0,0,0,10);k.mat('plastic',band).cylinder(0,0,.42,.6,.0742,.0738,10,{caps:false})}
const bow=(k,w,h,R,r)=>{const q=[[-w,0,0]];for(let i=0;i<=5;i++){const a=PI-PI/2*i/5;q.push([-w+R+R*cos(a),0,h-R+R*sin(a)])}for(let i=0;i<=5;i++){const a=PI/2-PI/2*i/5;q.push([w-R+R*cos(a),0,h-R+R*sin(a)])}q.push([w,0,0]);k.tube(q,r,6)}
// Lens of a signal. uv.x: two for each slot of the plan it follows (red, amber, green) plus the place across; uv.y from 2 on: a walking figure
function lens(k,x,y,z,r,slot,tint,man){const n=12,q=Array.from({length:n},(_,i)=>[cos(i/n*2*PI),sin(i/n*2*PI)]);k.face(q.map(([a,b])=>[x+r*a,y,z+r*b]),{mat:MAT.sign,tint,uv:q.map(([a,b])=>[slot*2+.5+a*.49,.5+b*.49+(man?2:0)])});k.mat('panel','#1a1c1d');for(let i=0;i<8;i++){const a=PI*(i*1.24-.12)/8,b=PI*(i*1.24+1.12)/8,R=r+.014,p=(t,d)=>[x+R*cos(t),y-d,z+R*sin(t)],D=t=>.06+.15*max(0,sin(t));k.face([p(a,0),p(b,0),p(b,D(b)),p(a,D(a))]);k.face([p(a,D(a)),p(b,D(b)),p(b,0),p(a,0)])}}
const LIFE='in vec4 aLife;out vec4 vG;uniform float uP;uniform vec3 uSig[3];\n'
const LIVE=`void displace(inout vec3 p,inout vec3 n){float a=aLife.x,b=aLife.y,k=smoothstep(a,a+.03,uP)*(b>8.9?1.:1.-smoothstep(b-.03,b,uP));int m=int(aTint.a*255.+.5);
 vG=vec4(0.,aLife.zw,0.);if(m==${MAT.sign}){vec3 g=uSig[int(aLife.z+.5)];vG.x=uv.x<1.5?g.x:uv.x<3.5?g.y:g.z;}GROW}`
const LOOK=`in vec4 vG;uniform float uP;
void surface(inout Surf s){
 vec3 t=vTint.rgb*vTint.rgb;float night=uScene.y;
 if(vM==${MAT.glow}){float d=length(dFdx(vP)+dFdy(vP))*exp2(uBias);s.alb=t*.55;s.rough=.3;if(vG.y<2.5)t*=vec3(1.,.74,.46);if(vG.y>5.5)t=uP<3.2?vec3(1.,.72,.42):uP<7.66?vec3(1.,.48,.13):vec3(.92,.93,1.);s.emit=t*night*(5.+min(d*60.,9.))*uEmit;return;}
 if(vM==${MAT.sign}){vec2 u=vec2(fract(vUv.x*.5)*2.-.5,mod(vUv.y,2.)-.5);float d=length(u),m=1.-.55*smoothstep(.1,.5,d),f=max(length(pxOf(u)),.02);
  if(vUv.y>1.5){vec2 q=vec2(abs(u.x),u.y);float a=length(u-vec2(0.,.31))-.075,b=max(abs(u.x)-.085,abs(u.y-.08)-.14),l=max(abs(q.x-.045-.10*sat(-u.y*2.2)*step(3.,vUv.x))-.04,abs(u.y+.21)-.17);m=1.15*smoothstep(f,-f,min(a,min(b,l)));}
  s.alb=t*.055+.006;s.rough=.25;s.emit=t*vG.x*m*mix(6.,1.6,night);return;}
 if(vG.z>.5&&uP<3.96)t=mix(${C('#2f6b4c')},${C('#d9d8cc')},step(1.5,vG.z)); // green and white panels in turn, as in the seventies
 tableSurface(s,vM,vUv,vP,t);
}`
class Things{
 constructor(engine,detail,uniforms){this.engine=engine;this.detail=detail;this.list={};const o={uniforms,attributes:LIFE,surface:LOOK};this.mat=engine.material({...o,name:'street things',vertex:LIVE.replace('GROW','if(k<=0.)p=vec3(0.,-90.,0.);else p.y*=k;')});this.single=engine.material({...o,name:'street signs and shelters',vertex:LIVE.replace('GROW','if(k<=0.)p.y=-90.;else p.y-=(1.-k)*4.;')});this.meshes=[]}
 // Stand a model at x,y,z; dir is the way it faces (degrees, 0 = +x, 90 = uphill)
 put(name,x,y,z,dir,from=BEFORE,to=ALWAYS,{s=1,a=0,b=0,sx=1}={}){if(from<to)(this.list[name]??=[]).push([x,y,z,(dir+90)*PI/180,from,to,a,b,s,sx]);return this}
 build(pieces){
  let tris=0;const M=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0),e=new T.Vector3(),v=new T.Vector3()
  for(const name in this.list){
   // What stands only a few times is built in place, in one batch with the signs
   const every=this.list[name];if(every.length<=20){for(const [x,y,z,r,f,t,a,b] of every)pieces.stage(f,t,k=>k.frame(x,y,z,r*180/PI,()=>MODELS[name](k)),a,b);continue}
   for(const c of [false,true]){
    const all=every.filter(q=>hypot(q[0]-30,q[1]+60)>125===c);if(!all.length)continue;const k=new Kit({name,detail:this.detail,seed:3});MODELS[name](k,c)
    const g=k.solid.geometry(),n=all.length,m=new T.InstancedMesh(g,this.mat.main,n),life=new Float32Array(n*4),each=g.index.count/3;g.deleteAttribute('aPiece')
    all.forEach(([x,y,z,r,f,t,a,b,s,sx],i)=>{M.compose(e.set(x,z,-y),q.setFromAxisAngle(up,r),v.set(s*sx,s,s));m.setMatrixAt(i,M);life.set([f,t,a,b],i*4)});g.setAttribute('aLife',new T.InstancedBufferAttribute(life,4));m.name=name;m.computeBoundingSphere();m.boundingSphere.radius+=2
    this.engine.add(m,this.mat,{cast:name!=='lampfar'&&name!=='led'});this.meshes.push({m,from:min(...all.map(v=>v[4])),to:max(...all.map(v=>v[5]))});tris+=each*n
   }
  }
  return tris
 }
}
// One-off pieces with lettering, built in place. stage() notes when its part of the model exists.
class Pieces{
 constructor(ctx){this.k=new Kit({name:'street pieces',detail:ctx.detail,seed:9});this.runs=[[],[]]}
 stage(from,to,fn,g=0,h=0){const k=this.k,a=k.solid.n,b=k.signB.n;fn(k);this.runs[0].push([a,k.solid.n,from,to,g,h]);this.runs[1].push([b,k.signB.n,from,to,0,0]);return this}
 build(engine,things,uniforms,signs){
  let tris=0;[this.k.solid,this.k.signB].forEach((b,i)=>{if(!b.n)return;const g=b.geometry(),L=new Float32Array(b.n*4);g.deleteAttribute('aPiece');for(const [a,e,...v] of this.runs[i])for(let j=a;j<e;j++)L.set(v,j*4);g.setAttribute('aLife',new T.BufferAttribute(L,4))
   const mat=i?engine.material({name:'street lettering',uniforms:{...uniforms,tSign:U(signs.tex)},attributes:LIFE,vertex:LIVE.replace('GROW','if(k<=0.)p.y=-90.;else p.y-=(1.-k)*4.;'),cut:'uniform sampler2D tSign;void cut(){if(texture(tSign,vUv).a<.5)discard;}',
    surface:`uniform sampler2D tSign;in vec4 vG;void surface(inout Surf s){vec4 t=texture(tSign,vUv,uBias);if(t.a<.5)discard;t.rgb/=t.a;s.alb=clamp(t.rgb*vTint.rgb*vTint.rgb,vec3(.01),vec3(.85));s.rough=.42;s.f0=.045;s.emit=s.alb*uScene.y*float(vM)/255.*2.;}`}):things.single
   // One mesh for what is gone today, one for what stays, one for what came later: the hidden ones cost nothing
   const X=g.index.array,eras=i?[X]:[[],[],[]];if(!i)for(let j=0;j<X.length;j+=3){const v=X[j]*4;eras[L[v+1]<4?0:L[v]<3?1:2].push(X[j],X[j+1],X[j+2])}
   for(const x of eras){if(!x.length)continue;let h=g,from=99,to=-99;for(const v of x){from=min(from,L[v*4]);to=max(to,L[v*4+1])}if(!i){h=new T.BufferGeometry();for(const a in g.attributes)h.setAttribute(a,g.attributes[a]);h.setIndex(x);h.boundingSphere=g.boundingSphere;h.boundingBox=g.boundingBox}
    const m=new T.Mesh(h,mat.main);m.name=i?'street lettering':'street pieces';m.matrixAutoUpdate=false;engine.add(m,mat,{cast:!i});things.meshes.push({m,from,to});tris+=x.length/3}});return tris
 }
}
// Overhead wires: three-sided threads, never drawn thinner than a pixel (uPix: size of a pixel at one metre).
class Wires{
 constructor(){this.p=[];this.n=[];this.u=[];this.l=[];this.i=[]}
 add(pts,r,from,to){
  const m=pts.length,b=this.p.length/3;pts.forEach((p,i)=>{const a=pts[max(0,i-1)],c=pts[min(m-1,i+1)],x=c[0]-a[0],y=c[1]-a[1],z=c[2]-a[2],l=hypot(x,y)||1e-3,L=hypot(l,z);const s=[-y/l,x/l,0],t=[-x*z/(l*L),-y*z/(l*L),l/L]
   for(let k=0;k<3;k++){const w=k/3*2*PI,cs=cos(w),sn=sin(w);this.p.push(p[0],p[2],-p[1]);this.n.push(s[0]*cs+t[0]*sn,s[2]*cs+t[2]*sn,-(s[1]*cs+t[1]*sn));this.u.push(r,0);this.l.push(from,to)}})
  for(let i=0;i<m-1;i++)for(let k=0;k<3;k++){const a=b+i*3+k,c=b+i*3+(k+1)%3;this.i.push(a,a+3,c+3,a,c+3,c)}
 }
 // A wire that hangs: sag in metres at its middle
 hang(a,b,sag,r,from,to,n=6){const q=[];for(let i=0;i<=n;i++){const t=i/n;q.push([mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)-sag*4*t*(1-t)])}this.add(q,r,from,to)}
 // Near by a wire is never thinner than a pixel, farther off it may be: eight wires side by side would otherwise close up to a rope
 build(engine,uniforms){
  const g=new T.BufferGeometry(),f=(k,a,s)=>g.setAttribute(k,new T.BufferAttribute(new Float32Array(a),s));f('position',this.p,3);f('normal',this.n,3);f('uv',this.u,2);f('aLife',this.l,2);g.setIndex(this.i);g.computeBoundingSphere()
  const mat=engine.material({name:'overhead wires',tinted:false,uniforms,side:T.DoubleSide,attributes:'in vec2 aLife;uniform float uP,uPix;',vertex:'void displace(inout vec3 p,inout vec3 n){if(uP<aLife.x||uP>=aLife.y){p=vec3(0.,-90.,0.);return;}float d=distance(p,cameraPosition);p+=n*max(uv.x,d*uPix*.5)*(1.-smoothstep(300.,460.,d));}',surface:'uniform float uPix;void surface(inout Surf s){float c=vUv.x/max(distance(vP,cameraPosition)*uPix*.5,1e-4);if(c<1.&&fract(texelFetch(tBlue,ivec2(gl_FragCoord.xy)&127,0).r+uScene.w*.61803399)>max(c*1.6,.22))discard;s.alb=vec3(.045,.043,.04);s.rough=.55;s.metal=.3;}'}) // a wire thinner than a pixel covers only its share of it
  const m=new T.Mesh(g,mat.main);m.name='overhead wires';m.matrixAutoUpdate=false;engine.add(m,mat,{cast:false});return this.i.length/3
 }
}

// ---- today's and yesterday's tyre marks, painted once from the traffic lanes: r today, g two-way years, b patches
function wearMap(ppm){
 const [x0,y0,x1,y1]=BOX,w=round((x1-x0)*ppm),h=round((y1-y0)*ppm),c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),R=rng(77);g.fillStyle='#000';g.fillRect(0,0,w,h);g.globalCompositeOperation='lighter';g.lineJoin='round';g.lineCap='round'
 const X=x=>(x-x0)*ppm,Y=y=>(y-y0)*ppm,path=(l,off)=>{const q=even(l,1.5,1);g.beginPath();let on=false;q.forEach((p,i)=>{const a=q[max(0,i-1)],b=q[min(q.length-1,i+1)],d=dist(a,b)||1,x=p[0]-(b[1]-a[1])/d*off,y=p[1]+(b[0]-a[0])/d*off;if(on)g.lineTo(X(x),Y(y));else g.moveTo(X(x),Y(y));on=true})}
 for(const l of LANES){if(l.kind!=='car')continue;const col=l.from>3?'255,0,0':'0,255,0',a=.05+.085*l.share,P=l.pts.filter(p=>p[0]>x0-30&&p[0]<x1+30&&p[1]>y0-30&&p[1]<y1+30);if(P.length<3)continue
  for(const o of [-.76,.76])for(const k of [.95,.75,.55,.38,.22]){path(P,o);g.lineWidth=k*ppm;g.strokeStyle=`rgba(${col},${a})`;g.stroke()}
  // oil dripped in the middle of the lane, most of it where cars wait
  for(const k of [.8,.45]){path(P,0);g.lineWidth=k*ppm;g.strokeStyle=`rgba(${col},${a*.45})`;g.stroke()}
  if(l.stop)for(let i=0;i<26;i++){const t=R()*R()*16,q=even(P,1,1);let m=0,bd=1e9;q.forEach((p,j)=>{const d=dist(p,l.stop);if(d<bd){bd=d;m=j}});const p=q[max(0,m-round(t))];g.fillStyle=`rgba(${col},${.08+.14*R()})`;g.beginPath();g.ellipse(X(p[0]+R.range(-.5,.5)),Y(p[1]+R.range(-.5,.5)),(.1+.3*R())*ppm,(.08+.2*R())*ppm,R()*3,0,7);g.fill()}
 }
 // trenches and squares that were opened and filled: dark is new asphalt, light an old one
 const patch=(x,y,l,b,deg,v)=>{g.save();g.translate(X(x),Y(y));g.rotate(deg*PI/180);g.fillStyle=`rgb(0,0,${v})`;g.fillRect(-l/2*ppm,-b/2*ppm,l*ppm,b*ppm);g.restore()}
 for(const [x,y,l,b,d,v] of [[30.4,-53.2,4.6,5.2,0,235],[16,-60,4.4,6.4,-14,225],[-1.6,-65.3,4.6,4,0,215],[16.4,-71.6,6.4,8.6,19,230],[62,-52.6,9,1.1,0,60],[71,-56.6,14,.9,0,205],[88,-66.4,7,1.6,2,215],[49,-66.9,5,2.4,8,60],[8,-53.2,6,1.2,-12,205],[-6,-55,3.2,2.2,-20,60],[4,-79.6,8,1.2,24,210],[-13,-86.6,6,1.8,31,60],[-27,-48.8,5,1.1,-5,220],[-57,-47.6,4,2.6,-6,205],[-69,-46.2,7,1,-6,220],[-40,-108.4,4,2.2,60,215],[-49,-133,9,1.1,68,205],[99,-56.2,8,2.3,0,215]])patch(x,y,l,b,d,v)
 const t=new T.CanvasTexture(c);t.flipY=false;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=4;t.colorSpace=T.NoColorSpace;return t
}

// ---- roads beyond the meshed square, and everything that runs on piers
const simple=(p,tol)=>{const keep=[0],go=(a,b)=>{let m=0,k=-1;for(let i=a+1;i<b;i++){const dx=p[b][0]-p[a][0],dy=p[b][1]-p[a][1],l=hypot(dx,dy)||1,d=max(abs((p[i][0]-p[a][0])*dy-(p[i][1]-p[a][1])*dx)/l,abs(p[i][2]-mix(p[a][2],p[b][2],(i-a)/(b-a)))*2.2);if(d>m){m=d;k=i}}if(m>tol){go(a,k);keep.push(k);go(k,b)}};go(0,p.length-1);keep.push(p.length-1);return keep.map(i=>p[i])}
function ribbon(sh,q,hw,z,kind,from,glow){
 const S=lengths(q),f=byte(from);let old=null;for(let i=0;i<q.length;i++){const a=q[max(0,i-1)],b=q[min(q.length-1,i+1)],l=dist(a,b)||1,nx=-(b[1]-a[1])/l,ny=(b[0]-a[0])/l,e=[-1,1].map(s=>sh.v(q[i][0]+nx*hw*s,q[i][1]+ny*hw*s,z(q[i],nx*hw*s,ny*hw*s),0,0,1,s,S[i],kind,0,f,250,glow));if(old)sh.q(old[0],e[0],e[1],old[1]);old=e}
}
function farRoads(sh,city,range){
 const E=REACH-56;for(const [i,r] of city.roads.entries()){
  if(r.level||r.cls>2)continue;const P=r.pts,from=opened(r,i),run=[];const flush=()=>{if(run.length>1){const away=hypot(run[0][0],run[0][1])>1700,q=simple(run,away?4:1.6),o=[q[0]];for(let k=1;k<q.length;k++){const a=q[k-1],b=q[k],n=min(8,ceil(dist(a,b)/(away?75:40)));for(let t=1;t<=n;t++)o.push([mix(a[0],b[0],t/n),mix(a[1],b[1],t/n),mix(a[2],b[2],t/n)])}
    ribbon(sh,o,r.w/2+(r.cls<2?2.2:1.7),(p,dx,dy)=>max(city.height(p[0],p[1]),city.height(p[0]+dx,p[1]+dy))+.55,FAR,from,r.cls<2?255:190)}run.length=0}
  for(let k=0;k<P.length;k+=2){const d=max(abs(P[k]),abs(P[k+1]));if(d>E&&d<range)run.push([P[k],P[k+1],r.z[k/2]]);else{if(run.length&&d<=E)run.push([P[k],P[k+1],r.z[k/2]]);flush()}}flush()
 }
}
function decks(sh,city,levels){
 let piers=0;for(const [i,r] of city.roads.entries()){
  if(!r.level||r.cls>3)continue;const P=[];for(let k=0;k<r.z.length;k++)P.push([r.pts[k*2],r.pts[k*2+1],r.z[k]]);const q=simple(P,hypot(P[0][0],P[0][1])>1200?1.2:.35),S=lengths(q),hw=r.w/2+.5,from=opened(r,i),f=byte(from),low=(x,y)=>max(abs(x),abs(y))<REACH-60?levels.at(x,y):city.height(x,y)+.2,rows=[]
  q.forEach((p,j)=>{const a=q[max(0,j-1)],b=q[min(q.length-1,j+1)],l=dist(a,b)||1,nx=-(b[1]-a[1])/l,ny=(b[0]-a[0])/l,z=max(p[2],low(p[0],p[1])+.1),up=z-low(p[0],p[1]),d=min(1.15,max(.25,up)),row=[],put=(o,h,N,u,k)=>row.push(sh.v(p[0]+nx*o,p[1]+ny*o,z+h,N[0],N[1],N[2],u,S[j],k,0,f,250,k===FAR?230:0)),R=[-nx,-ny,0],L=[nx,ny,0],U1=[0,0,1]
   // carriageway, parapets, sides, soffit, listed from right to left as pairs of edges
   put(-hw,-d,R,0,SIDE);put(-hw,.85,R,1,SIDE);put(-hw,.85,U1,0,SIDE);put(-hw+.3,.85,U1,.3,SIDE);put(-hw+.3,.85,L,0,SIDE);put(-hw+.3,0,L,1,SIDE);put(-hw+.3,0,U1,-.68,FAR);put(hw-.3,0,U1,.68,FAR);put(hw-.3,0,R,1,SIDE);put(hw-.3,.85,R,0,SIDE);put(hw-.3,.85,U1,.3,SIDE);put(hw,.85,U1,0,SIDE);put(hw,.85,L,1,SIDE);put(hw,-d,L,0,SIDE);put(hw,-d,[0,0,-1],hw,SIDE);put(-hw,-d,[0,0,-1],-hw,SIDE);rows.push(row)})
  for(let j=1;j<rows.length;j++){const a=rows[j-1],b=rows[j];for(let k=0;k<a.length;k+=2)sh.q(a[k],b[k],b[k+1],a[k+1])}
  if(r.cls<3)for(let s=14;s<S[S.length-1]-6;s+=29){const [x,y,ux,uy]=along(q,S,s),z=curve(q.map((p,j)=>[S[j],p[2]]),s)-1,g=low(x,y);if(z-g<2.6)continue;piers++;const c=[[-.8,-.55],[.8,-.55],[.8,.55],[-.8,.55]].map(([u,v])=>[x+ux*u-uy*v*2,y+uy*u+ux*v*2]);for(let k=0;k<4;k++){const a=c[k],b=c[(k+1)%4],l=dist(a,b),n=[(b[1]-a[1])/l,-(b[0]-a[0])/l,0];sh.q(sh.v(a[0],a[1],g-1,...n,0,0,SIDE,0,f),sh.v(b[0],b[1],g-1,...n,l,0,SIDE,0,f),sh.v(b[0],b[1],z,...n,l,z-g,SIDE,0,f),sh.v(a[0],a[1],z,...n,0,z-g,SIDE,0,f))}}
 }
 return piers
}

// ---- where everything stands round the hospital
// (the fifth number: metres from the kerb, where the footway round the old garden wall is narrow)
const GASLIT=[[15,-55.2,-90,1,.36],[53,-49.9,-90],[90,-52,-90],[-33.3,-36.9,-65,-1,.36],[-45.5,-30.2,-60],[-43,-52.6,85],[-76,-49.1,85],[-3.3,-62,-10,-1],[-31,-82.2,-40],[-45.6,-95.6,-25],[-55.2,-117.2,-40],[-68.6,-138,-5]]
const BRACKET=[[40.8,-50.4,-90],[76,-51,-90],[106,-53.3,-90],[-29.5,-54.1,95],[-62,-50.4,85],[-41,-32.6,-60],[-3.3,-66,-5],[-34.5,-84.2,-35],[-49.9,-111.4,-35],[-68.6,-143,0]]
// Read from the panoramas of 2009 and 2026: those at x 25.9, 3.6, 7.7 and -37.6 from two to four of them. The ones on islands came with
// the islands; until then (CORNER) lamps stood at the kerbs of the old corner
const COLUMNS=[[59,-50.6,-90,.95],[93.8,-53,-90],[25.85,-57.85,-90,1.04],[3.6,-61.7,68,.92],[7.7,-69.1,-75],[-31,-53.9,95],[-65.5,-50,85],[-37.6,-33.9,-75],[-65.9,-27.6,-40],[-40,-131.8,155],[-47.8,-149.4,165],[-43.4,-90.8,-30],[-49.7,-111,-46],[-6.5,-87.3,115]]
const CORNER=[[4.5,-48.3,-80],[24,-49.6,-90],[-3.3,-66,-5]]
// The tram pole 469A on the island and the point above the track it holds: at another place in 2026 than in 2009
const POLE469=[[10.7,-67.15,11.5,-69.5,ONEWAY,P(2016)],[9.3,-67.85,10.1,-69.9,P(2016)-.02,ALWAYS]]
function furnish(ctx,things,pieces,wires,net,z,lights){
 const {signs}=ctx,top=(x,y)=>z(x,y)+(net.at(x,y)>0||ISLANDS.some(i=>inside(i.pts,x,y))?RISE:0),on=(name,x,y,dir=-90,from=BEFORE,to=ALWAYS,o)=>things.put(name,x,y,top(x,y)-.02,dir,from,to,o)
 const glow=(x,y,dir,out,h,from,to,colour,power,radius)=>{const a=dir*PI/180,X=x+cos(a)*out,Y=y+sin(a)*out;lights.push({at:[X,Y,z(X,Y)+h],colour,power,radius,from,to})}
 // What was only estimated stands d metres from the kerb, not where people walk
 const kerbside=(x,y,d=.55)=>{if(inside(OLD_CORNER,x,y))return [x,y];for(let i=0;i<5;i++){const f=net.at(x,y),u=net.at(x+.15,y)-net.at(x-.15,y),v=net.at(x,y+.15)-net.at(x,y-.15),l=hypot(u,v);if(l<.05||f>6)break;x-=u/l*(f-d);y-=v/l*(f-d)}return [x,y]}
 // Power and radius: a lamp h metres high lights the road evenly over about 2.7 h
 const G0=BEFORE,G1=P(1931.6),E0=P(1929.5),E1=P(1952.6),F1=P(1967),N1=P(2017.6)
 net.era(0);GASLIT.forEach(([x0,y0,d,s=1,b=.5],i)=>{const [x,y]=kerbside(x0,y0,b),e=abs(sin(d*PI/180))>.7,[X,Y]=kerbside(x+(e?2.4*s:0),y+(e?0:2.4*s),b===.5?.55:b);on('gas',x,y,d,G0,G1+(i%3)*.03,{a:1});glow(x,y,d,0,3.1,G0,G1,[1,.62,.27],.2,8.5);on('swan',X,Y,d,E0+(i%4)*.03,E1,{a:2});glow(X,Y,d,1.1,5.2,E0,E1,[1,.70,.38],.26,14)});net.era(1)
 BRACKET.forEach(([x,y,d])=>{on('fifties',x,y,d,E1-.03,F1,{a:3});glow(x,y,d,2.3,9.8,E1-.03,F1,[1,.78,.50],.3,25)})
 // at the foot of the hospital's stairs a swan neck still stood in 1957
 on('swan',4.5,-48.3,-80,P(1956.9),F1,{a:2});glow(4.5,-48.3,-80,1.1,5.2,P(1956.9),F1,[1,.70,.38],.26,14)
 COLUMNS.forEach(([x,y,d,s=1])=>{const from=ISLANDS.some(i=>inside(i.pts,x,y))?ONEWAY:F1-.03;if(from<ONEWAY&&net.at(x,y)>1.4)[x,y]=kerbside(x,y,.7);on('column',x,y,d,from,ALWAYS,{s});on('sodium',x,y,d,from,N1,{a:4,s});on('led',x,y,d,N1-.03,ALWAYS,{a:5,s});glow(x,y,d,2*s,9.6*s,from,N1,[1,.50,.15],.42,26);glow(x,y,d,2*s,9.6*s,N1-.03,9.5,[1,.94,.85],.42,26)})
 for(const [x,y,d] of CORNER){on('column',x,y,d,F1-.03,ONEWAY);on('sodium',x,y,d,F1-.03,ONEWAY,{a:4});glow(x,y,d,2,9.6,F1-.03,ONEWAY,[1,.50,.15],.42,26)}
 on('twin',60.4,-69.55,90,F1-.03,ALWAYS,{a:6});for(const y of [-67.5,-71.6]){glow(60.4,y,0,0,9.8,F1-.03,N1,[1,.5,.15],.2,26);glow(60.4,y,0,0,9.8,N1-.03,9.5,[1,.94,.85],.19,26)}on('mast',6.35,-62,90,P(2002))
 // Poles and wires of the tram: in pairs across the road, or by themselves with a bracket
 const S=TS,L=S[S.length-1],reachOut=(x,y,nx,ny,far)=>{for(let d=1.5;d<far;d+=.25)if(net.at(x+nx*d,y+ny*d)>.5)return d;return 0}
 const pairs=(list,model,h,from,to)=>{for(const [a,b,stands] of list){ // stands: the second pole of the pair is there already
  for(const p of [a,b])if(p&&!(stands&&p===b))on(model,p[0],p[1],-90,from,to);if(!a||!b)continue
  // the span wire dips to the contact wire where it crosses the track
  let c=[(a[0]+b[0])/2,(a[1]+b[1])/2],m=1e9;for(let i=1;i<20;i++){const x=mix(a[0],b[0],i/20),y=mix(a[1],b[1],i/20),d=near(NEARTRACK,x,y);if(d<m){m=d;c=[x,y]}}const C=[c[0],c[1],z(c[0],c[1])+5.7]
  wires.hang([a[0],a[1],top(a[0],a[1])+h],C,.03,.006,from,to,2);wires.hang(C,[b[0],b[1],top(b[0],b[1])+h],.03,.006,from,to,2)}}
 const pairAt=(s,far=20)=>{const [x,y,,,nx,ny]=along(TR,S,s),l=reachOut(x,y,nx,ny,far),r=reachOut(x,y,-nx,-ny,far);return [l?[x+nx*l,y+ny*l]:null,r?[x-nx*r,y-ny*r]:null]}
 const at=(x)=>{let i=0;while(i<TR.length-1&&!(TR[i][0]>x&&TR[i][1]>-80))i++;return S[i]}
 const O1=ONEWAY,old=[],now=[[[39,-50.25],[37.9,-69]],[[57.7,-50.6],[58.9,-69.9]],[[-38.5,-86.1],[-30.8,-111.3]],[[-48.9,-102.7],[-39.5,-126.4]],[[-65.6,-131.4],kerbside(-44.2,-139,.7)],[kerbside(-68.4,-149,.7),kerbside(-47.7,-152.6,.7)]]
 for(let s=12;s<at(-18);s+=24)old.push(pairAt(s));const over=pairAt(at(17))[1];old.push([[-3.4,-69.4],pairAt(at(-2))[1]],[[38.4,-50.2],pairAt(at(39))[1]],[[57.7,-50.6],pairAt(at(58))[1]],[[88,-52.3],pairAt(at(88))[1]])
 const later=[];for(let s=at(112);s<L-10;s+=27)later.push(pairAt(s,15));pairs(old,'tramold',6.35,BEFORE,O1);
 // the pole before the hospital's street gate moves back with the kerb; its partner across the road stays
 on('tramold',...over,-90,BEFORE,O1);pairs([[[21.6,-49.8],over,1]],'tramold',6.35,WIDENED-.02,O1);net.era(0);pairs([[[21.6,-55.8],over,1]],'tramold',6.35,BEFORE,WIDENED+.02);net.era(1);pairs(now,'tramnew',6.35,O1-.04,ALWAYS);pairs(later,'tramold',6.35,BEFORE,O1);pairs(later,'tramnew',6.35,O1-.04,ALWAYS)
 for(const [x,y,u,v,from,to] of POLE469){on('tramnew',x,y,-90,from,to);wires.add([[x,y,top(x,y)+6.3],[u,v,z(u,v)+6.1]],.03,from,to);wires.hang([x,y,top(x,y)+6.8],[15,-78.4,top(15,-78.4)+6.4],.35,.006,from,to)}on('tramnew',15,-78.4,-90,O1)
 for(let i=0;i<TR.length;i+=1){const a=TR[i],b=TR[min(TR.length-1,i+1)];if(a===b)continue;wires.add([[a[0],a[1],z(a[0],a[1])+5.62],[b[0],b[1],z(b[0],b[1])+5.62]],.0075,BEFORE,ALWAYS)}
 // A span wire from the temple wall holds the contact wire where the kerb leaves no room for a pole
 on('tramnew',92.1,-69.1,-90,O1);{const C=[92.4,-59.76,z(92.4,-59.76)+5.7];wires.hang([93,-49.75,7],C,.03,.006,O1,ALWAYS,2);wires.hang(C,[92.1,-69.1,top(92.1,-69.1)+6.8],.03,.006,O1,ALWAYS,2)}
 // Telegraph line on the racecourse side
 const T1=P(1953.5),poles=[];{const C=lengths(course);for(let s=40;s<C[C.length-1];s+=41){const [x,y,,,nx,ny]=along(course,C,s);if(x<150)poles.push([x-nx*1.1,y-ny*1.1,(atan2(-ny,-nx)*180/PI)])}}
 poles.forEach(([x,y,d],i)=>{on('telegraph',x,y,d+90,BEFORE,T1);if(i){const a=poles[i-1],A=a[2]*PI/180,B=d*PI/180;for(const h of [7.9,8.45])for(const o of [-.75,-.4,.4,.75])wires.hang([a[0]+cos(A)*o,a[1]+sin(A)*o,top(a[0],a[1])+h],[x+cos(B)*o,y+sin(B)*o,top(x,y)+h],.55,.0035,BEFORE,T1,8)}})
 // Signals: where the posts stand, which way their lamps look and which group of the plan they show, and the ways the red and green men look
 for(const [x,y,heads,men] of [[26.3,-49.7,[[180,1]],[]],[33.1,-49.75,[],[-90]],[27.6,-56.35,[[180,1]],[90]],[34.3,-56.2,[[2,1]],[90]],[19.4,-57,[[4,1]],[-100]],[18.3,-64.4,[[8,1],[200,0]],[80]],[11.6,-66.5,[[215,0]],[300]],[17.9,-65.5,[],[-70]],[1.75,-62.2,[[-90,0]],[180]],[1.5,-68.35,[[-90,0]],[180]],[-5.75,-67.9,[[-90,0]],[0]],[-5.75,-62.7,[],[0]],[13.6,-78.55,[[205,0]],[110]],[20.6,-76.1,[],[110]],[30.2,-71,[[200,0]],[]],[55.6,-69.5,[[0,1]],[]],[-50.3,-39.3,[[161,1]],[]],[54.9,-62.45,[[0,1]],[]],[-87.8,-37.8,[[180,1]],[-90]],[-80.8,-48.7,[[0,1]],[90]]]){
  on('sigpost',x,y,-90,ONEWAY);if(x>54&&x<56||x===1.75||x===30.2)on('shield',x,y,heads[0][0],P(1996));for(const [d,g] of heads)on('signal',x,y,d,ONEWAY,ALWAYS,{a:g});for(const d of men)on('walk',x,y,d,ONEWAY,ALWAYS,{a:2})}
 // Railings: hoops round the islands and corners, upright bars along the racecourse
 const run=(q,name,off,from,to,step,test,o)=>{
  const C=lengths(q),L=C[C.length-1];let old=null,turned=0;const end=(p,s)=>{if(name!=='hoop'||!p)return;const u=p[0]+p[2]*s*1.5,v=p[1]+p[3]*s*1.5;if(net.at(u,v)>.1||ISLANDS.some(i=>inside(i.pts,u,v)))on('hoopend',p[0]+p[2]*s*1.055,p[1]+p[3]*s*1.055,p[6]+(s>0?0:180),from,to)}
  for(let s=step/2+.2;s<L+step;s+=step){let ok=s<L-step/2,X=0,Y=0,p=null;if(ok){const [x,y,ux,uy,nx,ny]=along(q,C,s);X=x+nx*off;Y=y+ny*off;p=[X,Y,ux,uy,nx,ny,atan2(-ux,uy)*180/PI];ok=!DROPS.some(([a,b,r])=>hypot(X-a,Y-b)<r+1.15)&&hypot(X-DRIVE[0],Y-DRIVE[1])>=DRIVE[2]+1&&(!test||test(X,Y));if(ok){const f=net.at(X,Y);ok=f<=net.w&&(f>=.12||ISLANDS.some(i=>inside(i.pts,X,Y))||to<=ONEWAY)}}
   if(ok){on(name,X,Y,p[6],from,to,o?.b?{...o,b:1+(turned++&1)}:o);if(!old)end(p,-1)}else if(old)end(old,1);old=ok?p:null}
 }
 run(course.filter(p=>p[1]>-150),'railing',-.42,P(1973),ALWAYS,2,(x,y)=>x>-46&&!(x>-3&&x<8&&y<-83),{b:1})
 for(const i of [0,1]){const r=even(ISLANDS[i].pts,.6,1,true);if(turn(r)<0)r.reverse();run([...r,r[0]],'hoop',.42,P(1992),ALWAYS,2.12)}
 run(south.filter(p=>p[0]>-72&&p[1]>-58&&p[0]<-9),'hoop',-.42,P(1992),ALWAYS,2.12);run(south.filter(p=>p[1]<-58&&p[1]>-75),'hoop',-.42,P(1992),ALWAYS,2.12);run(south.filter(p=>p[1]<-93&&p[1]>-119),'hoop',-.42,P(1992),ALWAYS,2.12)
 run(front.filter(p=>p[0]>-31&&p[0]<0),'railing',.42,P(1975),P(1992),2,null,{b:1});run(front.filter(p=>p[0]>-31&&p[0]<0),'bow',.42,P(1992),ALWAYS,2.5);run(village.filter(p=>p[1]<-34&&p[0]>-72),'railing',-.42,P(1975),ALWAYS,2,null,{b:1})
 const oldEdge=OLD_CORNER.slice(1,11);run(even(oldEdge,.7,1),'railold',-.45,P(1931),ONEWAY,2)
 for(const [x,y] of [[7.2,-61.8],[5.5,-61.45],[4.7,-61.3],[13.4,-63],[1.6,-70.4]])on('post',x,y,-90,P(1996));for(const [x,y] of [[-57.1,-36.7],[-57.7,-38.8],[-48.9,-35.8]])on('postvillage',x,y,-90,P(1996))
 for(const [x,y] of [[12.4,-55.78],[31.1,-57.25],[19.35,-64.85],[1.25,-72],[57.9,-62.35],[-36,-42.6]]){on('keepleft',x,y,x>50||x<-30?0:x>30?0:180,ONEWAY,P(2013),{a:5});on('delineator',x,y,x>50||x<-30?0:x>30?0:180,P(2013)-.02)}
 for(const [x,y] of [[70.3,-69.35],[50.4,-69.5]])on('cone',x,y,20,P(2019))
 // Small things
 const Y=P(1998);const beside=(name,x,y,d,...q)=>on(name,...kerbside(x,y,.6),d,...q);on('bin',-7.3,-59.4,30,Y);on('bin',-50.6,-106,-20,Y);on('litter',28.7,-49.7,-90,P(1953.2),P(1974))
 on('hydrant',-6.75,-60.3,0,ONEWAY);on('hydrant',-4.2,-60.6,0,P(1932),ONEWAY);on('hydrant',95.7,-52.9,-90,P(1932));beside('hydrant',-62.3,-36,20,P(1932));beside('hydrant',-48.5,-100.4,-30,P(1932));on('control',8.3,-62.1,-100,ONEWAY);on('cabinet',-63.4,-37.4,20,P(1985));on('kiosk',31.8,-70.8,90,P(1996))
 for(let i=0;i<5;i++)on('meter',...kerbside(-70-i*4.2,-50.1+i*.36,.45),85,P(1974),P(2021.2))
 lettering(ctx,pieces,top)
}

// ---- signs, stops and shelters
// Traffic signs drawn with simple shapes: blue discs command, red rings forbid.
function emblem(signs,kind){
 return signs.draw('street '+kind,128,128,g=>{
  const ring=(r,c)=>{g.fillStyle=c;g.beginPath();g.arc(64,64,r,0,7);g.fill()},path=(c,...p)=>{g.fillStyle=c;g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()},R='#a92a22',W='#e6e4dc',B='#1d4a8f',K='#1c1d1f'
  const arrow=(c,a)=>{g.save();g.translate(64,64);g.rotate(a*PI/180);path(c,[-8,40],[-8,-8],[-30,-8],[0,-44],[30,-8],[8,-8],[8,40]);g.restore()}
  if(kind==='no entry'){ring(62,W);ring(59,R);g.fillStyle=W;g.fillRect(20,53,88,22)}
  if(kind==='no right'||kind==='no left'){g.save();if(kind==='no left'){g.translate(128,0);g.scale(-1,1)}ring(62,R);ring(48,W);path(K,[44,98],[44,56],[50,48],[70,48],[70,34],[96,54],[70,74],[70,62],[58,62],[58,98]);g.strokeStyle=R;g.lineWidth=11;g.beginPath();const q=kind==='no left'?100:28;g.moveTo(q,28);g.lineTo(128-q,100);g.stroke();g.restore()}
  if(kind==='ahead'){ring(62,W);ring(59,B);arrow(W,0)}
  if(kind==='keep left'){ring(62,W);ring(59,B);arrow(W,-135)}
  if(kind==='to the right'){ring(62,W);ring(59,B);arrow(W,90)}
  if(kind==='to the left'){ring(62,W);ring(59,B);arrow(W,-90)}
  if(kind==='walkers'){path(R,[64,4],[126,118],[2,118]);path(W,[64,30],[104,106],[24,106]);g.fillStyle=K;g.beginPath();g.arc(66,48,6,0,7);g.fill();path(K,[60,56],[70,56],[72,78],[82,102],[74,102],[66,84],[56,102],[48,102],[59,78])}
  if(kind==='give way'){path(R,[64,124],[2,10],[126,10]);path(W,[64,98],[24,22],[104,22]);g.fillStyle=K;g.fillRect(44,34,40,6);g.fillRect(52,46,24,6)}
  if(kind==='narrows'){path(R,[64,4],[126,118],[2,118]);path(W,[64,30],[104,106],[24,106]);path(K,[50,100],[50,80],[56,64],[56,54],[61,54],[61,66],[56,82],[56,100]);path(K,[70,100],[70,54],[75,54],[75,100])}
  if(kind==='no stopping'){g.fillStyle='#d9a52c';g.fillRect(0,0,128,128);ring(50,R);ring(41,B);g.strokeStyle=R;g.lineWidth=10;for(const s of [-1,1]){g.beginPath();g.moveTo(64-30*s,34);g.lineTo(64+30*s,94);g.stroke()}}
  if(kind==='stop 1950'){ring(63,'#23262b');ring(55,'#d9d5c6');ring(48,'#23262b');g.fillStyle='#d9d5c6';g.fillRect(18,55,92,18)}
 })
}
function lettering(ctx,pieces,top){
 const {signs}=ctx,G='#9aa0a2',BACK='#8f9496'
 const at=(k,x,y,dir,fn)=>k.frame(x,y,top(x,y)-.02,dir+90,()=>fn(k)),post=(k,h,o=0,c=G,r=.038)=>{k.mat('panel',c).cylinder(o,.045,0,h,r,r,8)}
 const board=(k,e,x,z,w,h,o={})=>{k.mat('panel',o.back||BACK).box(x,-.004,z,x+w,.008,z+h,'');k.sign(e,x,z,w,h,{y:-.009,glow:o.glow||0})}
 const disc=(k,e,z,r=.3,c=BACK)=>{const q=[],n=18;for(let i=0;i<n;i++){const a=i/n*2*PI;q.push([r*1.01*cos(a),.006,z+r*1.01*sin(a)])}k.mat('panel',c).face(q.slice().reverse());k.face(q);k.sign(e,-r,z-r,2*r,2*r,{y:-.004})}
 const name=(en,zh)=>signs.text(en+'\n'+zh,{font:'sans',weight:600,size:44,colour:'#1f2226',back:'#dedcd3',border:'#1f2226',padX:.4,padY:.12,lead:1.05})
 // Plates of the fifties on the hospital's street wall, read from the photograph of 1957
 pieces.stage(P(1953.4),3.66,k=>{const y=-47.55-.012,dx=signs.text('VILLAGE ROAD',{font:'grotesk',weight:700,size:40,colour:'#1b1c1e',back:'#d8d4c6',padX:.2,padY:.02}),c=signs.text('山村道',{font:'sans',weight:700,size:40,colour:'#1b1c1e',back:'#d8d4c6',padX:.14,padY:.02});k.frame(12.78,y,0,-7,()=>{board(k,dx,-.48,2.965,.96,.205,{back:'#c9c5b8'});board(k,c,-.23,2.785,.46,.17,{back:'#c9c5b8'})})})
 // Stop of the fifties before the hospital's street door
 pieces.stage(P(1953.4),P(1970),k=>at(k,33.75,-50.15,-90,()=>{for(let i=0;i<6;i++)k.mat('paint',i&1?'#d8d5c9':'#222325').cylinder(0,.03,i*.31,i*.31+.31,.028,.028,8,{caps:false});disc(k,emblem(signs,'stop 1950'),2.1,.22,'#33363a')}))
 // Name plates and signs of today
 pieces.stage(P(1984),ALWAYS,k=>{
  at(k,-12.4,-58,-50,()=>{post(k,2.62,-.45);post(k,2.62,.45);board(k,name('Shan Kwong Road','山光道'),-.62,2.2,1.24,.4)});at(k,-63.3,-36.4,-25,()=>{post(k,2.62,-.4);post(k,2.62,.4);board(k,name('Village Road','山村道'),-.55,2.2,1.1,.4)})
  at(k,45.6,-69.6,90,()=>{post(k,2.62,-.5);post(k,2.62,.5);board(k,name('Wong Nai Chung Road','黃泥涌道'),-.75,2.2,1.5,.4)});at(k,-88,-49,80,()=>{post(k,2.62,-.45);post(k,2.62,.45);board(k,name('Shan Kwong Road','山光道'),-.62,2.2,1.24,.4)})
  // Direction board for drivers who turn up the hill
  at(k,26.9,-57.4,-24,()=>{post(k,3.75,-.72,G,.05);post(k,3.75,.72,G,.05);board(k,signs.text('Shan Kwong Road\n山光道   \u2191',{font:'sans',weight:600,size:64,colour:'#17191c',back:'#d9d8cf',border:'#17191c',padX:.5,padY:.35,lead:1.2}),-.95,2.15,1.9,1);board(k,signs.text('Happy Valley  跑馬地',{font:'sans',weight:600,size:56,colour:'#e8e8e2',back:'#1d4a8f',border:'#e8e8e2',padX:.5,padY:.3}),-.95,3.22,1.9,.42)})
  at(k,20.3,-57.35,15,()=>{post(k,2.7);disc(k,emblem(signs,'no right'),2.3)});for(const [x,y,d] of [[34.3,-56.2,2],[1.5,-68.35,-90]])at(k,x,y,d,()=>k.frame(0,-.07,0,0,()=>disc(k,emblem(signs,'ahead'),1.72,.2)))
  // on the racecourse side: a blue disc before the signal, no entry on its back, an arrow to the right on the lamp column
  at(k,28.2,-72.1,195,()=>{post(k,3.1);disc(k,emblem(signs,'ahead'),2.8)});at(k,30.2,-71,5,()=>k.frame(0,-.07,0,0,()=>disc(k,emblem(signs,'no entry'),2.6,.36)));at(k,60.4,-69.55,0,()=>k.frame(0,-.14,0,0,()=>disc(k,emblem(signs,'to the right'),2.8)))
  // hospital footway: people crossing, straight on
  at(k,20.5,-49.6,205,()=>{post(k,2.95);const e=emblem(signs,'walkers');k.sign(e,-.3,2.3,.6,.56,{y:-.004});k.mat('panel',BACK).face([[0,.006,2.86],[-.3,.006,2.3],[.3,.006,2.3]]).face([[-.3,.007,2.3],[0,.007,2.86],[.3,.007,2.3]]);disc(k,emblem(signs,'ahead'),1.95,.25)})
  // island of Village Road: no entry one way, give way and a blue disc the other way
  at(k,-51.2,-40.8,255,()=>{post(k,3.05);disc(k,emblem(signs,'no entry'),2.6)});at(k,-51.2,-40.8,75,()=>k.frame(0,-.1,0,0,()=>{k.sign(emblem(signs,'give way'),-.42,2.2,.84,.8,{y:-.004});k.mat('panel','#c4c7c3').face([[-.41,.006,2.93],[0,.006,2.21],[.41,.006,2.93]].reverse()).face([[-.41,.003,2.93],[0,.003,2.21],[.41,.003,2.93]]);disc(k,emblem(signs,'to the left'),1.85)}))
  at(k,17.4,-64.2,25,()=>{post(k,2.9);disc(k,emblem(signs,'no entry'),2.55,.35)});for(const [x,y,d] of [[-62.4,-33.4,75],[-56.8,-36.1,75]])at(k,x,y,d,()=>{post(k,2.95);disc(k,emblem(signs,'no entry'),2.6);board(k,signs.text('Except Ambulances\n救護車例外',{font:'sans',weight:600,size:30,colour:'#1b1c1e',back:'#dedcd3',border:'#1b1c1e',padX:.3,padY:.15}),-.3,1.95,.6,.26)})
  // for the lane down from Village Road, and for traffic downhill in front of it (seen from Shan Kwong Road)
  at(k,-49.2,-36.15,188,()=>{post(k,3.85);k.sign(emblem(signs,'give way'),-.38,3.12,.76,.72,{y:-.004});k.mat('panel',BACK).face([[-.37,.006,3.78],[0,.006,3.13],[.37,.006,3.78]].reverse());disc(k,emblem(signs,'ahead'),2.76)})
  at(k,-67,-40.3,182,()=>{post(k,2.72);disc(k,emblem(signs,'no left'),2.3,.375)})
  at(k,-43.45,-31.45,150,()=>{post(k,3.05);k.sign(emblem(signs,'narrows'),-.53,2.05,1.06,.98,{y:-.004});k.mat('panel',BACK).face([[0,.006,3.02],[-.53,.006,2.05],[.53,.006,2.05]]).face([[-.53,.007,2.05],[0,.007,3.02],[.53,.007,2.05]])});at(k,-46.5,-29.95,150,()=>post(k,3))
  at(k,-26.45,-40.35,200,()=>{post(k,2.55,0,'#a5281f',.032);board(k,emblem(signs,'no stopping'),-.15,2.2,.3,.3);board(k,signs.text('End\n終止',{font:'sans',weight:600,size:40,colour:'#1b1c1e',back:'#dedcd3',padX:.3,padY:.1}),-.15,1.86,.3,.32)})
  for(const [x,y,d] of [[54,-50.45,0],[72.4,-50.95,180]])at(k,x,y,d,()=>{post(k,2.7);board(k,emblem(signs,'no stopping'),-.15,2.35,.3,.3)})
  // The way to the hospital, high above the side street
  at(k,-129.7,-17.7,206,()=>{post(k,1.95,-.5);post(k,1.95,.5);board(k,signs.text('\u2190 Hospital\n醫院',{font:'sans',weight:600,size:70,colour:'#1b1c1e',back:'#deddd6',border:'#1b1c1e',padX:.35,padY:.1,lead:1.05}),-.64,1.2,1.28,.66)})
  at(k,-127.4,-17.7,222,()=>{post(k,1.6,-.36);post(k,1.6,.36);board(k,signs.text('Po Shin Street\n普善街',{font:'sans',weight:600,size:44,colour:'#2a2c2f',back:'#b9b9b3',border:'#2a2c2f',padX:.4,padY:.12,lead:1.05}),-.5,1.2,1,.35)})
  // Number of the tram pole on the island
 })
 for(const [x,y,,,from,to] of POLE469)pieces.stage(from,to,k=>k.frame(x,y,top(x,y),0,()=>k.sign(signs.text('469A',{font:'grotesk',weight:600,size:40,colour:'#24282b',vertical:true,padX:0,padY:0}),-.055,2.35,.11,undefined,{y:-.112})))
 // Bus stop beside the bay
 pieces.stage(P(1994),ALWAYS,k=>{
  // the pole with its flag, a fare panel and a slim timetable box; a loose pole on a rubber foot beside it
  at(k,84.2,-51.35,8,()=>{post(k,3.15,-.02,'#8f979b',.036);const e=signs.text('巴士站\nBus Stop\n跑馬地',{font:'sans',weight:600,size:46,colour:'#f0eef2',back:'#4a2d7c',padX:.4,padY:.7,lead:1.25});board(k,e,.03,2.3,.52,.78,{back:'#4a2d7c',glow:.08});k.sign(e,.55,2.3,-.52,.78,{y:.012});k.mat('panel','#c9743a').box(.05,-.01,2.02,.5,.01,2.24,'')
   k.mat('panel','#a5281f').box(-.15,-.045,.95,.13,.035,1.9,'');k.sign(signs.draw('timetable',90,280,g=>{g.fillStyle='#dfe0da';g.fillRect(0,0,90,280);g.fillStyle='#4a2d7c';g.fillRect(6,8,78,24);const r=rng(5);for(let i=0;i<28;i++){g.fillStyle=i%6?'#5b6063':'#8f2f2a';g.fillRect(8,42+i*8,16+r()*58,3.2)}}),-.125,.99,.23,.87,{y:-.05})})
  at(k,82.9,-51.3,10,()=>{k.mat('rubber','#222325').lathe([[.2,0],[.2,.1],[.12,.16],[.03,.18]],0,0,0,12);k.mat('panel','#33383a').cylinder(0,0,.1,2.2,.022,.022,6);board(k,signs.text('Temporary\nBus Stop\n臨時站',{font:'sans',weight:600,size:36,colour:'#1b1c1e',back:'#dedcd3',border:'#1b1c1e',padX:.3,padY:.2}),-.14,1.9,.28,.36)})
 })
 // Tram shelter on the racecourse footway: four turned posts, a tiled hipped roof and a bench
 pieces.stage(BEFORE,P(1964),k=>k.frame(66,-72.6,top(66,-72.6)-.02,0,()=>{
  k.mat('timber','#4a5f50');for(const x of [-2,-.67,.67,2])for(const y of [-.75,.75]){k.box(x-.06,y-.06,0,x+.06,y+.06,2.42);k.tube([[x,y,1.95],[x+(x<0?.4:-.4),y,2.36]],.028,5)}
  k.box(-2.08,-.83,2.4,2.08,-.69,2.54,'').box(-2.08,.69,2.4,2.08,.83,2.54,'').box(-2.08,-.69,2.4,-1.94,.69,2.54,'').box(1.94,-.69,2.4,2.08,.69,2.54,'');k.roof(-2.05,-.8,2.05,.8,2.54,.78,{over:.42,colour:'#7d4533'})
  k.mat('timber','#6d5a45');for(let i=0;i<4;i++)k.box(-1.85,-.66+i*.115,.44,1.85,-.57+i*.115,.475,'');k.mat('iron','#2d3331');for(const x of [-1.6,0,1.6])k.box(x-.03,-.64,0,x+.03,-.24,.44);k.mat('timber','#59705f');for(let i=0;i<22;i++)k.box(-1.92+i*.176,-.77,.3,-1.79+i*.176,-.745,1.25,'')
  k.sign(signs.text('TRAMS STOP HERE\n電車站',{font:'grotesk',weight:700,size:40,colour:'#e8e4d4',back:'#33483d',border:'#e8e4d4',padX:.4,padY:.15}),1.4,2.02,-2.8,.36,{y:.85})
 }))
 // Stop signs of the trams at the terminus
 pieces.stage(P(1950),ALWAYS,k=>{for(const [x,y,d] of [[-49.9,-151.25,175],[-47.2,-142.2,160]])at(k,x,y,d,()=>{post(k,2.9,0,'#1f5a43',.04);const e=signs.text('電車站\nTram Stop',{font:'sans',weight:700,size:50,colour:'#ecebe2',back:'#1f5a43',border:'#ecebe2',padX:.3,padY:.2});board(k,e,.05,2.2,.66,.5,{back:'#1f5a43'})})})
}

// ---- lamps beyond the measured streets: one every 34 m, by turns on either side
function lampline(net,z,things,lights,thin){
 const spots=[],put=(x,y,nx,ny,w,from,i,n)=>{if(max(abs(x),abs(y))>REACH-20||x>-104&&x<116&&y>-168&&y<-14||inside(COURSE,x,y)||inside(LOT,x,y))return;const f=net.at(x,y);if(f<.25||f>3||thin&&i%2&&hypot(x,y)>420)return;const d=atan2(-ny,-nx)*180/PI,r=hypot(x,y),X=x-nx*(w+.2),Y=y-ny*(w+.2);spots.push([x-nx*2.6,y-ny*2.6,from,n%3===0]);lamp(x,y,d,r,from,i,n)}
 const E0=P(1930),E1=P(1952.6),F1=P(1967),N1=P(2017.6),on=(name,x,y,d,a,b,o)=>things.put(name,x,y,z(x,y)+RISE-.03,d,a,b,o)
 const glow=(x,y,d,out,h,a,b,colour,power,radius)=>{if(max(abs(x),abs(y))<298&&a<b)lights.push({at:[x+cos(d*PI/180)*out,y+sin(d*PI/180)*out,z(x,y)+h],colour,power,radius,from:a,to:b})}
 // Until the fifties only every third lamp of the outer roads stands: the hill roads were nearly dark.
 const lamp=(x,y,d,r,from,i,n)=>{
  if(from<E0&&i%2===0){on('gas',x,y,d,from,E0+.05,{a:1});glow(x,y,d,0,3.1,from,E0+.05,[1,.62,.27],.2,8.5)}
  const a=max(E0,from),b=max(E1,from);if(a<E1&&(r<240||n%3===0)){on(r<240?'swan':'lampfar',x,y,d,a,E1,{a:2,s:r<240?1:.6});glow(x,y,d,1.1,5.2,a,E1,[1,.7,.38],.26,14)}
  if(r<240){const c=max(F1,from);if(b<F1){on('fifties',x,y,d,b,F1,{a:3});glow(x,y,d,2.2,9.6,b,F1,[1,.78,.5],.3,25)}on('column',x,y,d,c,ALWAYS);on('sodium',x,y,d,c,N1,{a:4});on('led',x,y,d,N1-.03,ALWAYS,{a:5})}else on('lampfar',x,y,d,b,ALWAYS,{a:6})
  const c=max(F1,from);glow(x,y,d,2,9.6,c,N1,[1,.5,.15],.42,26);glow(x,y,d,2,9.6,max(N1,from),9.5,[1,.94,.85],.42,26)
 }
 net.ways.forEach((w,j)=>{if(w.cls>2||w.hw<2.5)return;const S=lengths(w.p),L=S[S.length-1];let i=j;for(let s=9+(j*13)%16;s<L-4;s+=34,i++){const [x,y,,,nx,ny]=along(w.p,S,s),e=i&1?1:-1,h=(w.w?w.w[0]:w.hw)+.75;put(x+nx*e*h,y+ny*e*h,nx*e,ny*e,1.8,w.from,i>>1,i)}})
 // light on the ground at a point, for the parts of town the engine's own lamp map does not reach
 const cells=new Map(),key=(u,v)=>u*4096+v;for(const q of spots){const k=key(floor(q[0]/24)+99,floor(q[1]/24)+99);let c=cells.get(k);if(!c)cells.set(k,c=[]);c.push(q)}
 const o=[0,0];return (x,y)=>{o[0]=o[1]=0;const r=max(abs(x),abs(y));if(r<286)return o;const u=floor(x/24)+99,v=floor(y/24)+99;let m=0,b=0;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const c=cells.get(key(u+i,v+j));if(c)for(const q of c){const d=((q[0]-x)**2+(q[1]-y)**2)/576;if(d<1){const e=(.13/(d+.13))**1.5*(1-d)*(1-d);m+=e;if(q[3])b+=e}}}const k=sat((r-286)/12);m*=k;b*=k;o[0]=round(min(1,m)*255);o[1]=round(min(1,b*.45)*255);return o}
}

export function build(ctx){
 const t0=performance.now(),{engine,city,height,detail=1,signs}=ctx,times={},lap=k=>{times[k]=round(performance.now()-t0)}
 const net=new Network(city,new Outline(front,4.4),new Outline(frontOld,9)),levels=new Levels(height);lap('network')
 const uP=U(8),sig=[0,1,2].map(()=>new T.Vector3()),[X0,Y0,X1,Y1]=BOX,uPix=U(.0009),uniforms={uP,uPix,uSig:U(sig),tMap:U(null),tSign:U(signs.tex),uMapA:U(new T.Vector4(X0,Y0,1/(X1-X0),1/(Y1-Y0))),uS0:U(station(80,-54)-80)}
 const mat=engine.material({name:'streets',tinted:false,uniforms,...VERTEX,surface:GLSL}),things=new Things(engine,detail,uniforms),pieces=new Pieces(ctx),wires=new Wires(),lights=[],group=[]
 uniforms.tMap.value=wearMap(engine.tier.tex>600?8:5);lap('map')
 const mesher=new Mesher(net,levels,null),near=new Sheet(65536),z=(x,y)=>mesher.at(x,y)
 // 1. The measured streets on a grid of one metre, with real kerbs, rails, islands and paint
 mesher.patch(near,{x0:X0,y0:Y0,step:1,nx:X1-X0,ny:Y1-Y0,fine:true,skip:olden})
 const piece=part=>mesher.patch(near,{x0:OLDEN[0],y0:OLDEN[1],step:1,nx:OLDEN[2]-OLDEN[0],ny:OLDEN[3]-OLDEN[1],fine:true,part}),even0=()=>0
 net.era(0);piece({lot:OLDLOT,from:byte(BEFORE),to:byte(TAKEN[1]),flush:even0});net.era(1);piece({from:byte(TAKEN[0])});lap('near')
 const modern=(x,y)=>x>-20&&y<-54.6&&y>-77.3?ONEWAY:BEFORE,cut=(q,test)=>q.filter(p=>test(p[0],p[1])),box=(x,y)=>x>=X0-.5&&x<=X1+.5&&y>=Y0-.5&&y<=Y1+.5
 kerbs(near,z,thin(cut(front,box),.006,1.6),{hand:1,from:(x,y)=>olden(x,y)?TAKEN[0]:BEFORE});kerbs(near,z,thin(frontOld.filter((p,i)=>[-1,0,1].some(k=>olden(...(frontOld[i+k]||p)))),.006,1.6),{hand:1,to:()=>TAKEN[1],flush:even0})
 kerbs(near,z,thin(cut(course,box),.006,1.6),{hand:-1});kerbs(near,z,thin(cut(south,box),.006,1.6),{hand:-1,from:modern});kerbs(near,z,thin(cut(village,box),.006,1.6),{hand:-1})
 for(const q of ISLANDS)island(near,z,q.pts,{pave:q.pave,from:ONEWAY-.02})
 // Before that the corner of Shan Kwong Road reached farther out
 {const out=thin(even(OLD_CORNER.slice(0,11),.6,1),.006,1.6),inn=OLD_CORNER.slice(11).map(([x,y])=>{let m=1e9,b;for(let i=1;i<south.length;i++){const d=dist(south[i],[x,y]);if(d<m){m=d;b=i}}const a=south[b-1],c=south[b],l=dist(a,c)||1;return [x+(c[1]-a[1])/l*.3,y-(c[0]-a[0])/l*.3]}),t=byte(ONEWAY),seen=new Map()
  kerbs(near,z,out,{hand:-1,to:()=>ONEWAY,flush:()=>0});const v=p=>{const k=round(p[0]*500)+','+round(p[1]*500);let n=seen.get(k);if(n===undefined)seen.set(k,n=near.v(p[0],p[1],z(p[0],p[1])+RISE-.003,0,0,1,2,0,FOOT,26,0,t));return n};lay([...out,...inn],1.5,(a,b,c)=>near.t(v(a),v(b),v(c)))}
 track(near,z,thin(even(TR.filter(p=>p[0]<=X1+.01&&p[1]>=Y0-1.2),1.5,0),.004,1.6),{fine:true,lift:.006});track(near,z,SI,{fine:true,lift:.001,from:P(1981),to:P(1998)});closed(near,z,SI,BEFORE,P(1981)+.08);closed(near,z,SI,P(1998)-.08,ALWAYS)
 const marks=new Marks(near,z);marks.when(ONEWAY-.02,ALWAYS,()=>today(marks,signs));earlier(marks);ironwork(marks);lap('marks')
 // 2. Farther out on coarser grids; each reaches one cell under the finer one and lies a little lower there
 const inBox=(x,y)=>x>X0+2&&x<X1-2&&y>Y0+2&&y<Y1-2,under=(b,d)=>(x,y)=>x>b[0]+.1&&x<b[2]-.1&&y>b[1]+.1&&y<b[3]-.1?d:0,mids=[],R=detail<.5?480:750
 for(const [x0,y0] of [[-200,-200],[0,-200],[-200,0],[0,0]]){const s=new Sheet(16384);mesher.patch(s,{x0,y0,step:2,nx:100,ny:100,skip:inBox,low:under(BOX,.05)});mids.push(['streets to 200 m',s])}lap('mid')
 mesher.lamps=lampline(net,z,things,lights,detail<.7)
 // The ring of cells just inside the finer square belongs to the tiles beside it; corner tiles leave it alone.
 const e=[-R,-200,0,200,R];for(let j=0;j<4;j++)for(let i=0;i<4;i++){
  const ci=i===1||i===2,cj=j===1||j===2;if(ci&&cj)continue;const gx=ci||!cj?0:5,gy=cj||!ci?0:5,x0=e[i]-(i===3?gx:0),y0=e[j]-(j===3?gy:0),s=new Sheet(16384)
  mesher.patch(s,{x0,y0,step:5,nx:(e[i+1]-e[i]+gx)/5,ny:(e[j+1]-e[j]+gy)/5,skip:ci?(x,y)=>abs(y)<200&&abs(x)>195:null,low:under([-200,-200,200,200],.06),flat:true});mids.push(['streets to 750 m',s])
 }lap('far')
 // 3. The rest of the tram loop, roads to the horizon and everything on piers
 const loop=[...city.tram[2]].reduce((a,v,i)=>(i&1?a[a.length-1].push(v):a.push([v]),a),[]),rest=[...city.tram[3]].reduce((a,v,i)=>(i&1?a[a.length-1].push(v):a.push([v]),a),[]),clip=q=>q.filter(p=>max(abs(p[0]),abs(p[1]))<REACH-12)
 const before=clip(loop).filter(p=>p[1]<-190),after=clip(rest).filter(p=>p[0]>575),far=new Sheet(16384),flatz=(x,y)=>z(x,y)+.03
 track(far,flatz,thin(even([...before,...TR.filter(p=>p[1]<=Y0)],3,1),.03,9),{fine:false,lift:0});track(far,flatz,thin(even([...TR.filter(p=>p[0]>=X1),...after],3,1),.03,9),{fine:false,lift:0})
 farRoads(far,city,detail<.5?1900:3100);const piers=decks(far,city,levels);lap('horizon')
 furnish(ctx,things,pieces,wires,net,z,lights);lap('things')
 let tris=0;for(const [n,s] of [['streets at the hospital',near],...mids,['far roads',far]]){const m=s.mesh(n,mat,engine);if(m){tris+=m.geometry.index.count/3;group.push(m)}}
 tris+=things.build(pieces)+pieces.build(engine,things,uniforms,signs)+wires.build(engine,uniforms);lap('meshes')
 const lens=(v,g,t)=>{const s=signal(g,t);if(g===2)v.set(s===0?1:0,0,s===2||s===3&&(t*2%1)<.5?1:0);else v.set(s<2?1:0,s===1||s===3?1:0,s===2?1:0)}
 const onIsland=(x,y)=>ISLANDS.some(q=>inside(q.pts,x,y))
 return {name:'streets',tris,times,piers,lights,anchors:{tramStop:[66,-70.5,z(66,-70.5)+.1],busStop:[86,-51.2,z(86,-51.2)+.12],crossing:[30.4,-53.2,z(30.4,-53.2)],rail:[60,-60.25,z(60,-60.25)]},
  // Level of the finished surface at a phase; undefined where there is no street
  level(x,y,p){if(max(abs(x),abs(y))>REACH-8)return undefined;const was=p<WIDENED&&olden(x,y);if(was)net.era(0);const f=net.at(x,y),w=net.w,h=z(x,y);if(was)net.era(1);if(was&&f>0)return f<w&&!inside(OLDLOT,x,y)?h+RISE*sat(f/.03):undefined;const k=RISE-.02;if(f<=0)return h+((p===undefined||p>=ONEWAY)&&onIsland(x,y)?RISE-k*lowered(x,y):p<ONEWAY&&inside(OLD_CORNER,x,y)?RISE:0);return f<w+.4?h+(RISE-k*lowered(x,y)*(1-smooth(.2,2,f)))*sat(f/.03):undefined},
  update(s){uP.value=s.p;if(s.camera)uPix.value=2*Math.tan(s.camera.fov*PI/360)/(engine.r?.domElement.height||900);for(let i=0;i<3;i++)lens(sig[i],i,s.time);for(const m of things.meshes)m.m.visible=s.p>=m.from-.01&&(s.p<m.to+.01||m.to>8.9)}}
}
