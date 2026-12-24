// Where things move around the hospital. Track, kerbs, islands and lanes were read from 38 street panoramas that were
// first registered to each other (625 tie points, half of them within 0.11 m) and unrolled into a plan. Between x -80 and
// 100 kerbs and lines are good to about 0.2 m; farther out they follow the mapped centre lines.
// Traffic keeps left. Today Wong Nai Chung Road is one-way toward +x as far as Shan Kwong Road and two-way after it;
// before about 1980 it is treated as two-way throughout.
const {hypot,max,min,ceil}=Math
// Tram track, centre line in the direction of travel (single track on this side of the racecourse, gauge 1.067 m).
export const TRACK=[[-59,-186],[-61.5,-171],[-61.7,-157],[-59.8,-141],[-55.1,-129],[-49.9,-119.6],[-45.3,-111.5],[-39,-102],[-32.4,-94.5],[-24.2,-87.5],[-12,-79.8],[-3,-75.3],[2,-73.2],[6,-71.5],[10,-69.9],[15,-68.15],[20,-66.5],[26,-64.95],[30.5,-63.75],[35,-62.6],[40,-61.5],[44,-60.9],[50,-60.5],[60,-60.25],[75,-60],[90,-59.8],[110,-59.4],[137,-58.8],[147,-57.8],[159,-56.1],[171,-53.9],[182,-51],[207,-43],[218,-39.8],[232,-36],[250,-33],[273,-31.5],[297,-29.5],[321,-27.5],[345,-24.5],[369,-23],[401,-22.5],[417,-26],[433,-31.5],[448,-41],[466,-52],[486,-63],[507,-75],[528,-86],[548,-98],[572,-114]]
// The old siding at the terminus, on the town side of the main track.
export const SIDING=[[-63.5,-157],[-63.9,-151.2],[-65.5,-142.7],[-65.5,-139.2],[-64.6,-135.4],[-57.7,-123.4],[-53.2,-118.7],[-49.4,-115.3],[-45.3,-111.5]]
// Kerb lines (the face toward the road): hospital side of the front lane, and the racecourse side.
const FRONT=[[-30.6,-38.8],[-24.8,-41.6],[-19.9,-43.2],[-16,-44.5],[-13,-45.4],[-11,-45.95],[-7,-47],[0.1,-48.15],[3.2,-48.8],[7.3,-49.45],[10,-49.65],[15,-49.9],[23,-50.2],[34,-50.55],[44,-50.65],[54,-50.85],[64,-51.1],[74,-51.4],[79,-51.5],[84,-51.7],[86.5,-52.1],[89,-53],[91.5,-53.5],[95,-53.8],[102,-53.9]]
export const KERB_TOWN=[[-140,-31],[-122,-32.8],[-102,-36.3],[-89.8,-38.2],[-79.9,-39.4],[-70,-40.5],[-65,-41.5],[-56,-40.8],[-47,-41.6],[-36,-42.9],...FRONT.slice(3),[137,-53.6],[147,-52.2],[170,-48.5],[188,-43.3],[208,-37],[230,-30],[250,-26]]
export const KERB_COURSE=[[-54,-190],[-53,-172],[-52.1,-158.7],[-49.7,-147.9],[-47.2,-140.6],[-43.7,-132.6],[-40.3,-125.9],[-35.5,-115.3],[-31.5,-107.3],[-29.1,-103.7],[-23.3,-97.4],[-16.1,-92.1],[-7.9,-87.3],[0.4,-83],[7.4,-79.9],[13.1,-77.6],[20.3,-75.3],[24.75,-72.8],[30.6,-70.1],[34.9,-68.5],[37.2,-67.95],[40.5,-68.05],[46,-68.55],[55,-69],[64,-68.95],[75,-68.8],[84,-68.6],[102,-68.3],[137,-66.8],[156,-64],[173,-61],[189,-56],[208,-50.5],[229,-45],[250,-41]]
// Closed kerb lines of the junction, counter-clockwise pieces of one outline: hospital front with the lane down from Village
// Road, west side of Village Road into Shan Kwong Road, and Shan Kwong Road's south side round the corner to the terminus.
export const KERB_FRONT=[[-65,-19.5],[-61,-23.3],[-57,-26],[-52,-28.3],[-45,-31],[-41.2,-33.2],[-36,-36],...FRONT]
// Until about 1952 the garden wall of the hospital stood up to 6 m farther out in the road (OLDFRONT in site.js) and kerb and footway ran
// round it. The view of 1932-33 across the racecourse shows a pale strip some 2 m wide along its foot and the used road well outside it.
export const WIDENED=2.6 // the phase in which the road took over the ground before today's wall
const OLD_FRONT=[[-31,-38.85],[-28.75,-40.3],[-22.7,-44.65],[-15.55,-49.1],[-8.35,-52],[-.2,-53.7],[6.85,-54.8],[13.9,-55.5],[21.4,-56.15],[30.4,-56.2],[32.6,-56.05],[34.6,-55.6],[36.4,-54.7],[38,-53.5],[39.6,-52.3],[41.6,-51.3],[44,-50.85],[47,-50.72]]
export const KERB_FRONT_OLD=[...KERB_FRONT.slice(0,7),[-33.6,-37.25],...OLD_FRONT,...FRONT.slice(15)]
export const KERB_TOWN_OLD=[...KERB_TOWN.slice(0,10),...OLD_FRONT.slice(2),...KERB_TOWN.filter(p=>p[0]>50)]
export const KERB_VILLAGE=[[-74.5,-19.5],[-69,-24.6],[-65,-27.8],[-62.6,-30.6],[-61.5,-33.4],[-61.1,-36.4],[-61.4,-38.8],[-62.2,-40.6],[-63.6,-41.5],[-65.6,-41.4],[-70,-40.5],[-75,-40],[-79.9,-39.4]]
export const KERB_SOUTH=[[-79.9,-48.1],[-75.8,-48.5],[-65.8,-49.4],[-55.7,-50.3],[-45.8,-51.3],[-40.8,-51.9],[-35.9,-52.7],[-31,-53.3],[-26,-53.8],[-21,-54.1],[-16,-54.7],[-11,-56],[-8.8,-57],[-7.6,-58],[-6.7,-59.2],[-5.9,-60.7],[-5.2,-62.5],[-4.8,-64.5],[-4.8,-66.3],[-5.4,-68.4],[-6.7,-70.5],[-8.9,-72.2],[-12.1,-73.6],[-14.3,-74.4],[-19.8,-76.9],[-25.6,-79.8],[-32.5,-83.9],[-38,-86.8],[-41.2,-88.8],[-42.8,-91.2],[-45.2,-96.5],[-47.8,-101.6],[-48.3,-103.6],[-47.9,-106],[-47.9,-108],[-48.6,-110.2],[-49.8,-111.9],[-52.2,-114.9],[-56.4,-119.5],[-60.2,-123.8],[-66.9,-135],[-68,-139],[-68,-143.4],[-66.4,-151.5],[-66.2,-156],[-66.4,-161]]
// Traffic islands of the modern junction (raised since the one-way system of about 1980).
export const ISLANDS=[
 {name:'between the lanes',pave:1,pts:[[10.5,-55.45],[12,-55.95],[16.3,-56.9],[21.3,-58],[24,-58.55],[26,-58.85],[27.7,-58.65],[29.7,-58.15],[31.3,-57.67],[33.5,-57.05],[36,-56.8],[36.85,-56.45],[36.3,-55.95],[30.2,-55.9],[22.3,-55.67],[15,-55.33],[11.2,-55.25]]},
 {name:'beside the track',pave:2,pts:[[1.7,-72.75],[4.6,-71.35],[9.2,-69.2],[14.6,-67.25],[18.7,-65.7],[20,-65.2],[20.25,-64.75],[19.6,-64.45],[16.7,-63.55],[13,-62.6],[10,-62.05],[4.7,-60.95],[2.2,-60.7],[1.3,-61.5],[1.05,-65],[0.75,-70],[0.75,-72.3]]},
 {name:'tram nose',pave:4,pts:[[51.6,-62.55],[53,-62.95],[55.5,-63.1],[57.6,-62.75],[58.6,-62.25],[57,-61.85],[54,-61.8],[52,-62.1]]},
 {name:'Village Road',pave:4,pts:[[-51.9,-41.6],[-51.3,-41.95],[-45,-42.1],[-40,-42.5],[-36,-42.95],[-35.2,-42.5],[-37,-41.2],[-40,-39.6],[-45,-37.1],[-48.5,-35.35],[-49.3,-35.6],[-50.2,-37.4]]},
 {name:'Village Road nose',pave:4,pts:[[-58.6,-39.6],[-58.2,-40.6],[-57.4,-40.9],[-56.7,-40.2],[-56.4,-38],[-56.3,-35.6],[-56.9,-35.3],[-57.6,-37]]}
]
// Before the slip road was cut (about 1980) the south corner reached farther into the junction.
export const OLD_CORNER=[[-16,-54.7],[-11,-55.9],[-7.4,-57.5],[-4.4,-59.7],[-2.7,-62.6],[-2.3,-66],[-3,-69.4],[-5.2,-72.4],[-8.6,-74.7],[-13.5,-76.4],[-21,-78.6],[-19.8,-76.9],[-12.1,-73.6],[-8.9,-72.2],[-6.7,-70.5],[-5.4,-68.4],[-4.8,-66.3],[-4.8,-64.5],[-5.2,-62.5],[-6.7,-59.2],[-8.8,-57],[-11,-56]]
// Road surface levels from the panoramas' own altitudes, checked against the survey (a few centimetres).
export const LEVELS=[[-99.1,-59.7,4.79],[-93.5,-50.7,5.17],[-92.4,-40.1,5.5],[-86.2,-58.1,4.14],[-82.3,-41.2,5.12],[-77.4,-62.9,3.04],[-72.3,-42.2,4.77],[-68.4,-67.7,1.33],[-62.3,-43.1,4.43],[-59.5,-72.3,.03],[-54.9,-147.4,.28],[-52.2,-43.9,4.07],[-51.8,-137.7,.32],[-50.9,-78.1,-.06],[-48.2,-34.6,4.02],[-48.1,-128.4,.38],[-43.8,-119.3,.43],[-42.5,-83.5,-.11],[-42.3,-44.7,3.67],[-39.1,-110.5,.49],[-33.7,-102.3,.51],[-32.6,-45.5,3.26],[-30.4,-82.3,.14],[-27.2,-94.9,.6],[-19.5,-88.5,.65],[-19,-46.8,2.68],[-10.9,-83.1,.69],[-8.1,-49.3,2.27],[-2.2,-78.4,.69],[-2.2,-67.7,1.01],[-2.1,-61.3,1.45],[3.1,-52,1.81],[6.2,-78.6,.65],[6.8,-74.5,.75],[13.8,-53,1.41],[19.7,-69.1,.62],[20.6,-59.7,.92],[24.4,-53.5,1.06],[30.4,-61.5,.64],[34.8,-54,.82],[40.4,-63,.49],[45,-54.9,.57],[50.4,-64.2,.43],[55.3,-55.5,.47],[60.4,-64.6,.34],[65.6,-55.7,.35],[70.4,-64.4,.23],[76,-55.8,.25],[80.5,-64.1,.16],[86.2,-56,.15],[90.5,-63.9,.12],[96.5,-56,.12],[100.4,-63.7,.08]]
export function offset(line,d){
 // d metres to the right of the direction of travel, or d(x,y) where the distance changes on the way
 return line.map((p,i)=>{const a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)],x=b[0]-a[0],y=b[1]-a[1],l=hypot(x,y)||1,k=typeof d==='function'?d(p[0],p[1]):d;return [p[0]+y/l*k,p[1]-x/l*k]})
}
const upto=(l,x)=>l.filter(p=>p[0]<x),after=(l,x)=>l.filter(p=>p[0]>x),back=l=>[...l].reverse()
const EAST=[[79,-56.4],[95,-56.8],[137,-56],[147,-55],[158,-53.2],[169,-51],[187,-46],[207,-40],[229,-33],[249,-29],[273,-27],[297,-25],[321,-23],[345,-20],[369,-18],[401,-18],[417,-22],[433,-28],[448,-37],[466,-47],[486,-58],[507,-70],[528,-81],[548,-93],[580,-108]]
const WEST=[[574,-126],[560,-116],[540,-104],[520,-93],[500,-81],[479,-70],[459,-58],[439,-46],[423,-39],[405,-33],[389,-30],[358,-29],[337,-31],[315,-33],[293,-35],[271,-37],[250,-38],[228,-43],[207,-48],[188,-53],[172,-58],[155,-60.4],[137,-61.9],[116,-62.9],[95,-63.4],[75,-63.5]]
const UP=[[-8,-53.4],[-16,-51.7],[-24,-50.7],[-33,-49.8],[-42,-48.9],[-52,-48.1],[-64,-47.2],[-82,-45.3],[-102,-42.2],[-122,-38.4],[-137,-37.1],[-160,-31.1],[-182,-25.1],[-228,-13.1],[-273,-1],[-296,5],[-341,16],[-386,28],[-431,40]]
const DOWN=[[-431,46],[-386,34],[-341,22],[-296,11],[-273,5],[-228,-7],[-182,-19],[-160,-25],[-137,-31],[-122,-35],[-102,-38.9],[-82,-41.4],[-64,-43.3],[-52.2,-43.9],[-42,-44.4],[-32.6,-44.9],[-20,-46.4],[-8.1,-49],[3.1,-51.2],[13.8,-52.7],[24.4,-53.1],[35,-53.4],[45,-54.4],[55,-55.4],[66,-56]]
const SOUTH=upto(TRACK,16)
// The kerb of the two-way years, round the south corner as it was before the slip road was cut.
const OLD_KERB=[...KERB_SOUTH.slice(0,10),...OLD_CORNER.slice(0,11),...KERB_SOUTH.slice(25)]
// Keeps a lane at least d metres on the road side (left) of a kerb. In the narrow bend of the south road there is no room
// for a car between the old kerb and a tram: there the cars drove on the edge of the track.
function clear(line,kerb,d){
 const pts=[];line.forEach((p,i)=>{pts.push(p);const q=line[i+1];if(!q)return;const n=ceil(hypot(q[0]-p[0],q[1]-p[1])/3);for(let k=1;k<n;k++)pts.push([p[0]+(q[0]-p[0])*k/n,p[1]+(q[1]-p[1])*k/n])})
 return pts.map(p=>{let best=1e9,to=p;for(let i=1;i<kerb.length;i++){const [a,b]=kerb[i-1],u=kerb[i][0]-a,v=kerb[i][1]-b,t=max(0,min(1,((p[0]-a)*u+(p[1]-b)*v)/(u*u+v*v))),x=p[0]-a-u*t,y=p[1]-b-v*t,l=hypot(x,y);if(l>=best||!l)continue;best=l;const s=u*y>v*x?1:-1,end=i===1&&!t||i===kerb.length-1&&t===1;to=!end&&s*l<d?[a+u*t+x/l*s*d,b+v*t+y/l*s*d]:p}return to})
}
// Signal plan of the junction since about 1980. The state of a group at a film time in seconds: 0 red, 1 red with amber, 2 green, 3 amber.
// Group 0: south road toward +x and the slip road. 1: Wong Nai Chung Road toward Shan Kwong Road, and Shan Kwong Road downhill.
// 2: people on foot (3 = flashing green). Five cycles make six minutes. The lamps in streets.js follow the same plan.
export const CYCLE=72
const PLAN=[[3,29],[35,55],[59,66]]
export function signal(group,time){const t=((time%CYCLE)+CYCLE)%CYCLE,[a,b]=PLAN[group],go=t>=a&&t<b;return go?2:t>=b&&t<b+(group===2?4:3)?3:group<2&&t>=a-2&&t<a?1:0}
// name, points in the direction of travel, first and last phase, share of the traffic, speed in m/s, and where a signal or a merge makes cars wait
// (signal: the group in the plan above that holds cars at the stop)
export const LANES=[
 {name:'tram',kind:'tram',pts:TRACK,from:-1,to:9,share:1,speed:6.5},
 // today
 {name:'south kerb lane',kind:'car',pts:clear([...offset(SOUTH,6.9),[22.5,-72.6],[28.5,-69.9],[32,-68.2],[38.2,-64.5],[44.3,-60.9],[50,-59.2],[64,-58.7],[80,-58.6],[96,-58.2],...EAST.slice(2)],KERB_COURSE,1.5),from:3.35,to:9,share:.8,speed:9,stop:[12.4,-75.3],signal:0},
 {name:'south inner lane',kind:'car',pts:[...offset(SOUTH,3.5),[24.6,-67.9],[30.5,-65.4],[36.6,-61.5],[42.8,-57.9],[49,-56],[58,-55.7],[68,-55.9],...EAST],from:3.35,to:9,share:1,speed:9.5,stop:[11,-71.8],signal:0},
 {name:'to Shan Kwong Road',kind:'car',pts:[...WEST,[60,-63.7],[48,-63],[37,-60.9],[27,-60],[20,-59.6],[10,-57.3],[0,-54.6],...UP],from:3.35,to:9,share:.9,speed:8.5,stop:[56.6,-63.6],signal:1},
 {name:'from Shan Kwong Road',kind:'car',pts:[...DOWN,...EAST],from:3.35,to:9,share:.7,speed:7.5,stop:[25.4,-53.1],signal:1},
 {name:'south slip road',kind:'car',pts:[...offset(upto(TRACK,-24),3.6),[-20,-87],[-12,-80.4],[-6,-75.4],[-2.9,-70.6],[-2.1,-65.5],[-2.7,-60.5],[-6,-55.6],[-12,-52.7],...UP.slice(2)],from:3.35,to:9,share:.35,speed:7,stop:[-2.6,-69.8],signal:0},
 // two-way years
 {name:'old road toward +x',kind:'car',pts:clear([...offset(upto(TRACK,30),-3.4),[42,-57.5],[54,-56.6],[66,-56.2],...EAST],OLD_KERB,1.3),from:-1,to:3.35,share:1,speed:7.5},
 {name:'old road toward the south',kind:'car',pts:[...WEST,[60,-64],[45,-64.4],[30,-66.8],...back(offset(SOUTH,3.4))],from:-1,to:3.35,share:.9,speed:7.5},
 {name:'old Shan Kwong Road up',kind:'car',pts:clear([...offset(upto(TRACK,-14),-3.4),[-8,-75.9],[-1.2,-69.5],[-.4,-62],[-4,-55.6],[-11,-52.6],...UP.slice(2)],OLD_KERB,1.3),from:WIDENED,to:3.35,share:.3,speed:6},
 {name:'old Shan Kwong Road down',kind:'car',pts:[...DOWN,...EAST],from:WIDENED,to:3.35,share:.4,speed:6},
 // the same two while the old garden wall narrowed the mouth of Shan Kwong Road to one cart beside another
 {name:'old Shan Kwong Road up, before the widening',kind:'car',pts:clear([...offset(upto(TRACK,-14),-3.4),[-8,-75.9],[-1.2,-69.5],[-.8,-63.5],[-2.6,-59.3],[-6.4,-56.2],[-11,-54.8],[-16,-53.55],[-24,-52],...UP.slice(3)],OLD_KERB,1.05),from:-1,to:WIDENED,share:.3,speed:5},
 {name:'old Shan Kwong Road down, before the widening',kind:'car',pts:[...DOWN.slice(0,15),[-24.4,-46.7],[-16.1,-50.3],[-8.8,-53.2],[-.4,-54.95],[6.7,-56.05],[13.8,-56.75],[21.3,-57.4],[31,-57.6],[42,-57.2],[54,-56.6],[66,-56.2],...EAST],from:-1,to:WIDENED,share:.4,speed:5}
]
// Steps of the row houses on the south road lie on the footway, which is narrow there: along the row (1, elsewhere 0) people keep 1.6 m from the fronts.
export const ROW=(x,y)=>y<-100?max(0,min(1,(-55-x)/5)):0
// Footways, centre lines; people walk both ways.
export const WALKS=[
 {name:'hospital footway',pts:offset(after([...KERB_FRONT,...KERB_TOWN.filter(p=>p[0]>102)],-32),x=>-(x<4?.9:1.35)),from:WIDENED,to:9,share:1},
 // round the old garden wall: barely wide enough for two at the bend, two metres before the street gate
 {name:'hospital footway, before the widening',pts:offset(after(KERB_FRONT_OLD,-32),x=>-(x<-26?.76:x<-3?.8:x<8?.88:x<41?1.25:1.35)),from:-1,to:WIDENED,share:1},
 {name:'Shan Kwong Road south side',pts:[[-140,-41],[-122,-42],[-102,-46],...offset(upto(KERB_SOUTH.slice(0,14),-6),1.3)],from:-1,to:9,share:.8},
 // the same footway on round the corner and up the south road along the old kerb, first before the low garden wall of the white houses, from 1946 before the flats
 {name:'round the south corner, before 1980',pts:offset(OLD_KERB,(x,y)=>1.1-.30*ROW(x,y)),from:-1,to:3.35,share:.8},
 {name:'Shan Kwong Road north side',pts:offset(upto(KERB_TOWN,-64),-1.4),from:-1,to:9,share:.5},
 {name:'racecourse footway',pts:offset(KERB_COURSE,1.8),from:-1,to:9,share:.5},
 {name:'town side of the south road',pts:offset(back(KERB_SOUTH.slice(15)),(x,y)=>-1.5+.70*ROW(x,y)),from:-1,to:9,share:.9}
]
