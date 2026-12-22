// Where things move around the hospital. Track, kerbs and lanes were read from street panoramas unrolled into a plan
// (errors about 0.3 m between x -50 and 100); farther out they follow the mapped centre lines.
// Traffic keeps left. Today Wong Nai Chung Road is one-way toward +x as far as Shan Kwong Road and two-way after it;
// before about 1980 it is treated as two-way throughout.
const {hypot}=Math
// Tram track, centre line in the direction of travel (single track on this side of the racecourse, gauge 1.067 m).
export const TRACK=[[-59,-186],[-61.5,-171],[-61.6,-157],[-59.6,-141],[-55,-129],[-50,-119.5],[-45.6,-111.3],[-39.4,-101.6],[-32.8,-94],[-24.5,-87.1],[-12.2,-79.3],[-3.3,-74.6],[8.7,-69.4],[23.6,-65.2],[37,-62.6],[45,-61.6],[60,-60.9],[75,-60.7],[90,-60.4],[137,-59.2],[147,-58.1],[159,-56.3],[171,-54],[182,-51],[207,-43],[218,-39.8],[232,-36],[250,-33],[273,-31.5],[297,-29.5],[321,-27.5],[345,-24.5],[369,-23],[401,-22.5],[417,-26],[433,-31.5],[448,-41],[466,-52],[486,-63],[507,-75],[528,-86],[548,-98],[572,-114]]
// Kerb lines: hospital side of the front lane, and the racecourse side.
export const KERB_TOWN=[[-140,-31],[-122,-32.8],[-102,-36.3],[-82,-38.8],[-64,-40.4],[-56,-41],[-44,-41.8],[-32,-43.2],[-20,-45],[-8,-47],[3,-49.5],[14,-50.6],[26,-51],[45,-51.2],[60,-51.6],[78,-52],[87,-52.9],[95.5,-55.3],[137,-53.6],[147,-52.2],[170,-48.5],[188,-43.3],[208,-37],[230,-30],[250,-26]]
export const KERB_COURSE=[[-52,-190],[-52,-171],[-51,-155],[-47,-139],[-41,-124],[-34,-111],[-24.5,-100],[-13,-90.5],[4,-81],[18,-74.8],[30,-71.2],[50,-69.4],[70,-68.3],[85,-67.8],[137,-66.8],[156,-64],[173,-61],[189,-56],[208,-50.5],[229,-45],[250,-41]]
export function offset(line,d){
 // d metres to the right of the direction of travel
 return line.map((p,i)=>{const a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)],x=b[0]-a[0],y=b[1]-a[1],l=hypot(x,y)||1;return [p[0]+y/l*d,p[1]-x/l*d]})
}
const upto=(l,x)=>l.filter(p=>p[0]<x),after=(l,x)=>l.filter(p=>p[0]>x),back=l=>[...l].reverse()
const EAST=[[79,-56.6],[95,-57],[137,-56],[147,-55],[158,-53.2],[169,-51],[187,-46],[207,-40],[229,-33],[249,-29],[273,-27],[297,-25],[321,-23],[345,-20],[369,-18],[401,-18],[417,-22],[433,-28],[448,-37],[466,-47],[486,-58],[507,-70],[528,-81],[548,-93],[580,-108]]
const WEST=[[574,-126],[560,-116],[540,-104],[520,-93],[500,-81],[479,-70],[459,-58],[439,-46],[423,-39],[405,-33],[389,-30],[358,-29],[337,-31],[315,-33],[293,-35],[271,-37],[250,-38],[228,-43],[207,-48],[188,-53],[172,-58],[155,-60.4],[137,-61.9],[116,-62.8],[95,-63.3],[75,-63.7]]
const UP=[[-8,-53],[-16,-51.6],[-24,-50.2],[-32.6,-48.9],[-42,-48.2],[-52.2,-47.3],[-64,-46.6],[-82,-44.5],[-102,-42.2],[-122,-38.4],[-137,-37.1],[-160,-31.1],[-182,-25.1],[-228,-13.1],[-273,-1],[-296,5],[-341,16],[-386,28],[-431,40]]
const DOWN=[[-431,46],[-386,34],[-341,22],[-296,11],[-273,5],[-228,-7],[-182,-19],[-160,-25],[-137,-31],[-122,-35],[-102,-38.9],[-82,-41.2],[-64,-43.2],[-52.2,-43.9],[-42,-44.7],[-32.6,-45.5],[-20,-47.6],[-8.1,-49.3],[3.1,-52],[13.8,-53],[24.4,-53.5],[35,-54.3],[45,-54.9],[55,-55.6],[65.6,-56.2]]
const SOUTH=upto(TRACK,16)
// name, points in the direction of travel, first and last phase, share of the traffic, speed in m/s, and where a signal or a merge makes cars wait
export const LANES=[
 {name:'tram',kind:'tram',pts:TRACK,from:-1,to:9,share:1,speed:6.5},
 // today
 {name:'south kerb lane',kind:'car',pts:[...offset(SOUTH,6.7),[18,-72.4],[30,-68.4],[42,-63.4],[54,-60],[66,-58],...EAST],from:3.35,to:9,share:.8,speed:9,stop:[14,-74]},
 {name:'south inner lane',kind:'car',pts:[...offset(SOUTH,3.6),[17,-70.5],[29,-66],[41,-60.8],[52,-57.6],[64,-56.9],...EAST],from:3.35,to:9,share:1,speed:9.5,stop:[13,-71]},
 {name:'to Shan Kwong Road',kind:'car',pts:[...WEST,[60,-64],[45,-63],[33,-61.6],[20,-60],[8,-58],[0,-55.6],...UP],from:3.35,to:9,share:.9,speed:8.5,stop:[42,-62.8]},
 {name:'from Shan Kwong Road',kind:'car',pts:[...DOWN,...EAST],from:3.35,to:9,share:.7,speed:7.5,stop:[-10,-49]},
 {name:'south slip road',kind:'car',pts:[...offset(upto(TRACK,-14),3.6),[-10,-81.5],[-4.4,-76.5],[-3,-70],[-3.2,-63.5],[-5.6,-57],[-12,-53.4],...UP.slice(2)],from:3.35,to:9,share:.35,speed:7},
 // two-way years
 {name:'old road toward +x',kind:'car',pts:[...offset(upto(TRACK,30),-3.4),[42,-58.4],[54,-57.4],[66,-57],...EAST],from:-1,to:3.35,share:1,speed:7.5},
 {name:'old road toward the south',kind:'car',pts:[...WEST,[60,-64.4],[45,-65.2],[30,-67.2],...back(offset(SOUTH,3.4))],from:-1,to:3.35,share:.9,speed:7.5},
 {name:'old Shan Kwong Road up',kind:'car',pts:[...offset(upto(TRACK,-14),-3.4),[-14,-73.5],[-10,-66],[-10,-58],[-15,-52.4],...UP.slice(2)],from:-1,to:3.35,share:.3,speed:6},
 {name:'old Shan Kwong Road down',kind:'car',pts:[...DOWN,...EAST],from:-1,to:3.35,share:.4,speed:6}
]
// Footways, centre lines; people walk both ways.
export const WALKS=[
 {name:'hospital footway',pts:offset(after(KERB_TOWN,-60),-1.5),from:-1,to:9,share:1},
 {name:'Shan Kwong Road south side',pts:[[-140,-41],[-122,-42],[-102,-46],[-82,-48.4],[-64,-50.4],[-52,-51],[-42,-52],[-30,-53],[-20,-55]],from:-1,to:9,share:.8},
 {name:'Shan Kwong Road north side',pts:offset(upto(KERB_TOWN,-60),-1.4),from:-1,to:9,share:.5},
 {name:'racecourse footway',pts:offset(KERB_COURSE,1.7),from:-1,to:9,share:.5},
 {name:'town side of the south road',pts:offset(upto(TRACK,-12),-6.2),from:-1,to:9,share:.9}
]
