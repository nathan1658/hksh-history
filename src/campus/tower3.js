// Phase Three of the Li Shu Pui Block, 2005-2008: twenty steel storeys on the roof of the 1991 building, and one
// insulated-glass skin round all thirty-eight, closed by the crown ring. Joints, fins, louvres and the ring were read off
// photographs of 2008 to 2026; the outline is the survey ring (site.RING.tower) with its rounded corners restored. Toward the
// hill the survey shows the foot: above 35 m both walls stand 2.5-3 m further in and meet in one rounded corner.
import {sin,cos,tan,PI,min,max,abs,hypot,atan2,floor,sat,mix,smooth} from '../engine/util.js'
import {GL,glassMaterial} from '../engine/facade.js'
import {slats} from '../engine/kit.js'
import {MAT} from '../engine/surface.js'
import {pipeRack,cableTray,duct,roundDuct,airUnit,fanBox,coolingTower,outlet,beacon,lightningTape,aerial,ladder,gooseneck,cowl,hatch} from './rooftop.js'
import {tubeLamp,switchBox} from './fittings.js'
const {sign,ceil,round}=Math
const ROOF=143.6,TOP=145.9,RING0=149.45,RING1=151.2 // roof slab, parapet, underside and top of the crown ring
// Plan corners of the skin [x,y,radius], counter-clockwise; radius 0 is a crisp inside corner.
const PLAN=[[3.16,-8.2,1.9],[3.44,3.68,1.95],[-26,5.3,2.2],[-54.5,-19.43,2.7],[-45.51,-29.73,2.45],[-43,-27.6,0],[-37.09,-34.23,2.65],[-16.6,-16.4,3.4],[-3.945,-16.4,2.4],[-2.9,-7.9,0]]
// The ring rides on the rear body only, so it runs straight across behind the front face.
const CROWN=[...PLAN.slice(0,5),[-20.7,-8.1,1.8]]
// Working frame of the structure: u along the main face from its left end, v into the building.
const O=[-35.1,-32.5],DEG=41.03,CA=cos(DEG*PI/180),SA=sin(DEG*PI/180)
const toUV=([x,y])=>[(x-O[0])*CA+(y-O[1])*SA,-(x-O[0])*SA+(y-O[1])*CA],toXY=(u,v)=>[O[0]+u*CA-v*SA,O[1]+u*SA+v*CA]
// ---- When each thing goes up, on the page's phase axis. Read off dated photographs: no new storey yet on 17 July 2006, nine to twelve
// of them on 27 December, the full height on 19 April 2007, and not one pane of glass before that.
const STEEL=[5.77,6.27],FLOORS=[5.77,6.79],WALLED=[5.85,6.44],CURTAIN=[6.25,6.95],CROWNED=[6.26,6.97],LASTBEAM=[6.248,6.262],SCREENED=[7.45,7.6]
// How pieces arrive: the share of the time one piece takes, and how far it travels
const MOVE={steel:{spread:.045,lift:.7},floors:{spread:.025,lift:2.4},walls:{spread:.04,lift:2},glass:{spread:.002,lift:.4},trim:{spread:.008,lift:.5},crown:{spread:.0045,lift:.8},beam:{spread:1,lift:11},screen:{spread:.2,lift:3}}
const turns=([a,b],spread)=>p=>sat((p-a)/(b-a))*(1+spread)
// The page comes to rest at the whole numbers of the axis, and there nothing may hang in the air: the nearer the rest, the shorter the time a
// piece needs. It sets out at its own moment all the same. x is how far the work has come (0 to 1), length the time all of it takes.
const calm={spread:0,lift:0}
export function arrive(b,x,length,{spread,lift},p){const d=min(spread/(1+spread)*length,max(1e-5,abs(p-round(p)))),s=d*(1+spread)/length;calm.spread=s;calm.lift=lift;b.set(min(1,x*(1+spread)/(1+s)),calm)}
export const floorOn=n=>n<=10?5.835+n*.0103:5.938+(n-10)*.0307 // steel of floor n: 0 is 73.4 m, 20 the roof
const pace=n=>n<10?.0103:n<18?.0307:.012,deckOn=n=>min(floorOn(n+2),6.246+.004*(n-18)) // one storey's share of the time; decks lie two storeys behind the steel
// Loading platforms at the bay that stays open for goods in the second hill wall, on 3 September 2007 and before: [storey, metres along that wall, width, loaded]
export const LANDINGS=[[[1,6.6,4.9,1],[2,8.1,3.5],[9,8.3,3.7],[10,8.3,3.7,1],[12,8.4,3.5],[18,8.4,3.6]],[[0,8.2,3.6],[4,5.6,3.5,1],[6,8.3,3.6],[7,5.1,3.4],[14,8.4,3.5,1],[16,5.4,3.5]]]
// Glass went on in four campaigns: the new storeys up to 95 m in summer 2007, the lowest old ones next, the upper new ones in October and
// November, the old wards in between last. dz (m) lets one face run behind (+) or ahead (-) of the others, as on 28 October 2007.
const RUNS=[[16.1,36.5,6.46,.0105],[36.5,72.6,6.755,.0043],[72.6,95,6.26,.0081],[95,120,6.68,.0027],[120,150,6.748,.006]]
export const glassOn=(z,dz=0,row=0)=>{const [a,b,t,k]=RUNS.find(r=>z<r[1])||RUNS[4];return t+(min(b,max(a,z+dz))-a+row)*k} // row: height of a storey already spent on the panes before this one

// ---- Plan geometry
// A closed plan line through rounded corners, measured along its length.
function curve(P){
 const n=P.length,dir=(q,r)=>{const l=hypot(r[0]-q[0],r[1]-q[1]);return [(r[0]-q[0])/l,(r[1]-q[1])/l]}
 const C=P.map((p,i)=>{const u=dir(P[(i+n-1)%n],p),v=dir(p,P[(i+1)%n]),th=atan2(u[0]*v[1]-u[1]*v[0],u[0]*v[0]+u[1]*v[1]),t=p[2]*tan(abs(th)/2);return {r:p[2],t,u,v,th,a:[p[0]-u[0]*t,p[1]-u[1]*t],b:[p[0]+v[0]*t,p[1]+v[1]*t]}})
 const parts=[];let L=0
 C.forEach((c,i)=>{c.s0=L;if(c.r){parts.push({s:L,c});L+=c.r*abs(c.th)}c.s1=L;const e=C[(i+1)%n];parts.push({s:L,p:c.b,u:c.v});L+=hypot(e.a[0]-c.b[0],e.a[1]-c.b[1]);c.s2=L})
 const at=s=>{s=(s%L+L)%L;let i=parts.length-1;while(i&&parts[i].s>s+1e-6)i--;const g=parts[i],d=s-g.s;if(g.p)return {x:g.p[0]+g.u[0]*d,y:g.p[1]+g.u[1]*d,n:[g.u[1],-g.u[0]]}
  const c=g.c,k=sign(c.th),w=k*d/c.r,x=c.u[0]*cos(w)-c.u[1]*sin(w),y=c.u[0]*sin(w)+c.u[1]*cos(w);return {x:c.a[0]+k*c.r*(y-c.u[1]),y:c.a[1]-k*c.r*(x-c.u[0]),n:[y,-x]}}
 // At a crisp corner the two sides keep their own normals and meet in a mitre.
 const node=s=>{const q=at(s),w=(s%L+L)%L,c=C.find(c=>!c.r&&(abs(w-c.s1)<1e-3||abs(w-c.s1)>L-1e-3));if(!c)return {...q,a:q.n,b:q.n,m:q.n};const a=[c.u[1],-c.u[0]],b=[c.v[1],-c.v[0]],k=1+a[0]*b[0]+a[1]*b[1];return {...q,a,b,m:[(a[0]+b[0])/k,(a[1]+b[1])/k]}}
 return {L,C,at,node}
}
const inset=(P,d)=>P.map((p,i)=>{const n=P.length,a=P[(i+n-1)%n],b=P[(i+1)%n],l=hypot(p[0]-a[0],p[1]-a[1]),m=hypot(b[0]-p[0],b[1]-p[1]),u=[(p[0]-a[0])/l,(p[1]-a[1])/l],v=[(b[0]-p[0])/m,(b[1]-p[1])/m],k=d/(1+u[0]*v[0]+u[1]*v[1]);return [p[0]-(u[1]+v[1])*k,p[1]+(u[0]+v[0])*k,p[2]?max(.05,p[2]+(u[0]*v[1]-u[1]*v[0]>0?-d:d)):0]})
const outline=(C,step=1)=>C.C.flatMap(c=>{if(!c.r)return [[c.b[0],c.b[1]]];const n=max(2,ceil((c.s1-c.s0)/step));return Array.from({length:n+1},(_,j)=>{const q=C.at(c.s0+(c.s1-c.s0)*j/n);return [q.x,q.y]})})
const clip=(P,a,b,c)=>{const o=[];P.forEach((p,i)=>{const q=P[(i+1)%P.length],d=a*p[0]+b*p[1]-c,e=a*q[0]+b*q[1]-c;if(d<=0)o.push(p);if(d<0&&e>0||d>0&&e<0){const t=d/(d-e);o.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t])}});return o}
const evens=(a,b,n)=>Array.from({length:n},(_,i)=>a+(b-a)*i/n)
// Breaks for a run along the curve: long on the straights, short round the bends.
const breaks=(C,a,b,long=3,short=.35)=>{const o=[a];for(const c of C.C)for(const [s,e,d] of [[c.s0,c.s1,short],[c.s1,c.s2,long]]){const lo=max(a,s),hi=min(b,e);if(hi-lo<1e-3)continue;const n=max(1,ceil((hi-lo)/d-.05));for(let i=1;i<=n;i++)o.push(lo+(hi-lo)*i/n)}return o}
// Extrude a profile [[out,up]...], listed from its lower root round to its upper root, between breaks on a plan line. Bends stay smooth.
// caps: closed ends, or the outline they fill where it differs from the profile.
function along(k,C,ss,z,prof,{caps=true,soft=.6}={}){
 const m=prof.length,q=ss.map(C.node),pn=[];for(let j=0;j<m-1;j++){const x=prof[j+1][0]-prof[j][0],y=prof[j+1][1]-prof[j][1],l=hypot(x,y)||1;pn.push([y/l,-x/l])}
 const vn=(j,e)=>{const a=pn[j],b=pn[e?j+1:j-1];if(!b||a[0]*b[0]+a[1]*b[1]<soft)return a;const x=a[0]+b[0],y=a[1]+b[1],l=hypot(x,y);return [x/l,y/l]},at=(Q,[o,h])=>[Q.x+Q.m[0]*o,Q.y+Q.m[1]*o,z+h]
 return k.one(()=>{let u=0;for(let i=0;i<q.length-1;i++){const A=q[i],B=q[i+1],L=ss[i+1]-ss[i];let v=0;for(let j=0;j<m-1;j++){const a=prof[j],b=prof[j+1],n0=vn(j,0),n1=vn(j,1),h=hypot(b[0]-a[0],b[1]-a[1]),N=(w,n)=>[w[0]*n[0],w[1]*n[0],n[1]]
   k.face([at(A,a),at(B,a),at(B,b),at(A,b)],{normals:[N(A.b,n0),N(B.a,n0),N(B.a,n1),N(A.b,n1)],uv:[[u,v],[u+L,v],[u+L,v+h],[u,v+h]]});v+=h}u+=L}
  if(caps){const o=caps.length?caps:prof,e=o.filter((p,i)=>!i||p[0]!==o[0][0]||p[1]!==o[0][1]);k.face(e.map(p=>at(q[0],p)));k.face([e[0],...e.slice(1).reverse()].map(p=>at(q[q.length-1],p)))}}) // both ends look outwards
}
const kit=(ctx,name,seed,style,painted)=>new ctx.Kit({name,seed,detail:ctx.detail,style,painted})
// The gondolas wash the finished skin every few years, so it never looks its age; steel and floors are as new as the site
const WASHED=[2007,2009,2012,2015,2018,2021],FRESH=[2005]
// Solar glass: the coating lies behind a tinted pane, so whatever it mirrors comes back pale blue, except at a glancing
// angle; the tint of the pane itself keeps the darkest reflections from going black. Balanced against nine street
// photographs taken between 2009 and 2026.
const CELL={tower:[1.47,2],spandrel:[1.47,1.2],clear:[1.2,1.4]}
// The shared glass mirrors as softly as a window that has seen some weather. These units are new and washed, so they read the surroundings at
// full sharpness; each stands a hair out of plane and bulges a little between its edges, and the picture in them breaks from joint to joint.
// From afar a pane is a few pixels: there the same tilt would cut the skyline into loose scraps, so the mirror picture turns calm and soft.
// By day the rooms are dim, because their light has crossed the coating twice; their lamps shine through it as before.
const MIRROR=`float afar(vec3 P){return smoothstep(70.,200.,distance(cameraPosition,P));}
vec3 mirrored(vec3 P,vec3 R){
 if(uEnvA.w<0.)return irradiance(R);
 vec3 o=P-uEnvA.xyz;float b=dot(o,R),c=dot(o,o)-520.*520.;vec3 d=c<0.?normalize(o+R*(-b+sqrt(b*b-c))):R;d=normalize(mix(R,d,.85));
 float q=afar(P);vec3 e=textureLod(tEnv,d,max(2.2*uScene.y,2.5*q)).rgb;return mix( // at night softer: sharp, the lit windows of the town would stand in the panes as a thousand specks
  mix(vec3(lum(e)),e,.4)*mix(.4,.7,q),e,smoothstep(-.02,.17,d.y)); // the valley and the houses opposite stand dark under a bright sky (photograph of 2008)
}
// Blue sky comes back as deep cyan, clouds almost white, trees and houses as dull shapes; at a glancing angle everything keeps its own colour, as do lamps at night
vec3 coating(vec3 e,float q){float b=smoothstep(.04,.3,(e.b-e.g)/max(e.b,1e-4));float n=uScene.y*(1.-b);return mix(mix(vec3(lum(e)),e,mix(.4,.8,n)),e,b)*mix(mix(mix(vec3(.7,1.48,1.68),vec3(.95,1.2,1.2),n),vec3(.46,2.,2.45),b),vec3(1.),q*q);}
`
const COAT=`if(vM==${GL.tower}||vM==${GL.spandrel}){
 vec2 g=vec2(1.47,vM==${GL.spandrel}?1.2:2.),id=floor(vUv/g),f=fract(vUv/g)-.5;vec4 h=vec4(hash22(id*1.31+5.1),hash22(id*2.17+1.7))-.5;
 vec3 T=normalize(cross(vec3(0.,1.,0.),s.ng)+vec3(1e-6,0.,0.));vec2 w=(h.xy*.0072+f*(.006+.0076*h.zw))*mix(1.,.3,afar(vP));
 vec3 soft=rw*envSpec(vP,reflect(-V,N),rough),R=reflect(-V,normalize(N+T*w.x+cross(s.ng,T)*w.y));float q=1.-sat(dot(N,V));q*=q;
 c=max(c-soft,vec3(0.))*vec3(1.,1.3,1.35)+rw*coating(mirrored(vP,R),q)*mix(vec3(1.),vec3(1.7,.86,.58),smoothstep(.03,.1,s.ng.y))+vec3(.005,.03,.036)*irradiance(N); // a sash pushed open looks up into the deep blue, which the coating would turn into a poster colour
 float lamps_=uLit*lum(uGlow),day=lum(dayAt(s.ng));s.emit*=mix(.36,1.,lamps_/(lamps_+day*.1+1e-4));}`
// Exported so that the storey of the same glass in the podium can match: coated(engine, a finished kit build).
export const coated=(engine,b,more={})=>{const {main}=glassMaterial(engine,{uniforms:b.uniforms,varyings:'in float vSeed;'+MIRROR,fmain:COAT,...more});b.group.traverse(m=>{if(m.material?.name==='glass')m.material=main});return b}
// From afar fins, transoms and mullions are thinner than a pixel and would break into dashes. There they fade out as solids
// (THIN) and the glass draws them instead, filtered to the size of a pixel (LINES). A pane tells its kind by its seed.
const FINNED=.57,TUBED=.77,FAR=`float farBar(float t){return smoothstep(.04,.085,t);}
float farFin(float t){return smoothstep(.1,.2,t);}
float footprint(vec3 v){return distance(cameraPosition,vP)*max(length(dFdx(v)),length(dFdy(v)))*exp2(uBias);}
`
const THIN=FAR+`void surface(inout Surf s){
 tableSurface(s,vM,vUv,vP,vTint.rgb*vTint.rgb);
 float t=footprint(normalize(cameraPosition-vP)),k=vM==${MAT.flat}?farFin(t):vM==${MAT.paint}?smoothstep(.014,.032,t):farBar(t); // the frames of the small sashes are the thinnest and go first, without a line in their place
 if(k>0.&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uScene.w*.61803399)<k)discard;
}`
const LINES=F=>FAR+`const float FL[17]=float[17](${F.slice(0,17).map(z=>z.toFixed(2)).join(',')});
float band(float h,float w,float a,float b){return sat((min(h+w*.5,b)-max(h-w*.5,a))/w);}
void skinLines(inout vec3 c,inout vec3 e,vec3 n,vec3 V,float t,float fz,float x,float fx){
 bool fin=vSeed>.5&&vSeed<.7,tube=vSeed>.7,nook=fract(vSeed*5.)<.5;
 // the recess sees its own walls instead of the sky: panes and bands are equally dark there, only the metal stands out (photograph of 2008)
 if(nook)c=mix(vec3(lum(c)),c,.16)*(vM==${GL.spandrel}?vec3(.16,.48,.5):vec3(.15,.42,.45));
 if(!tube)c*=1.-.88*band(x,fx,-.013,.013); // open joint between two panes
 float bar=farBar(t);if(bar<=0.)return;
 float z=vP.y,zl,zm;if(z>73.4-1.7){float i=min(floor((z-73.4)/3.51+.5),20.);zl=73.4+3.51*i;zm=73.4+3.51*floor((z-73.4)/3.51)+1.28;}
 else{int i=int(clamp((z-16.1)/3.58,0.,15.));zl=FL[i];zm=999.;for(int j=-1;j<3;j++){float q=FL[clamp(i+j,0,16)];if(abs(z-q)<abs(z-zl))zl=q;if(q>z)zm=min(zm,q);}zm-=1.7;}
 float nz=max(dot(V,n),.08),s=clamp(V.y/nz,-4.,4.),dn=max(-s,0.),vx=sqrt(max(0.,1.-nz*nz-V.y*V.y))/nz;
 vec3 up=normalize(n+vec3(0.,clamp(.3+.8*s,0.,1.5),0.)),lit=irradiance(up)+uSunCol*max(0.,dot(up,uSunDir))*.27,flat_=irradiance(n)+uSunCol*max(0.,dot(n,uSunDir))*.27,low=irradiance(vec3(0.,-1.,0.));
 float thick=nook?.07:.04;
 // seen from below a fin shows its flat dark underside and above it the pale nose, seen from above only nose and top
 float w=fin?farFin(t):bar,dark=fin?band(z-zl,fz,-.11-.45*max(s,0.),-.45*s-.03)*w:0.,pale=(fin?band(z-zl,fz,-.45*s-.03,.115+.45*dn):band(z-zl,fz,-thick-.07*max(s,0.),thick+.07*dn))*w;
 float half_=.058+.12*min(vx,4.),v=tube?band(x,fx,-half_,half_)*bar:0.,m=band(z-zm,fz,-thick-.07*max(s,0.),thick+.07*dn)*bar;
 vec3 silver=vec3(.52,.57,.57)*flat_;
 c=mix(c,silver,max(v,m));e*=1.-max(v,m);c=mix(c,vec3(.148,.157,.148)*low,dark);e*=1.-dark;c=mix(c,(fin?vec3(.74,.77,.76):vec3(.52,.57,.57))*lit,pale);e*=1.-pale;
}`
const lined=(engine,b,F,fine)=>{
 coated(engine,b,{varyings:'in float vSeed;'+MIRROR+LINES(F),fmain:COAT+`{float w=vUv.x/${CELL.tower[0]},f=fract(w);skinLines(c,s.emit,normalize(vN),V,footprint(V),max(pxOf(vP.y),1e-4),min(f,1.-f)*1.5,max(pxOf(w)*1.5,1e-4));}`})
 // the fine batch is the second of the two solid meshes of a kit
 const solids=b.group.children.filter(m=>m.material?.name==='solid');if(fine&&solids.length)solids[solids.length-1].material=engine.material({name:'solid',assembled:true,uniforms:b.uniforms,surface:THIN}).main
 return b
}
const inUV=(k,fn)=>k.frame(O[0],O[1],0,DEG,fn)
// Both cranes climb inside the building: every deck keeps an opening round the mast and is closed once the crane is gone. [u, v, date]
const SHAFTS=[[12.3,11.7,6.213],[35.7,11.9,6.746]],GAP=1.35
const around=(P,[u,v])=>{const m=clip(clip(P,0,-1,GAP-v),0,1,v+GAP);return [clip(P,0,1,v-GAP),clip(m,1,0,u-GAP),clip(m,-1,0,-u-GAP),clip(P,0,-1,-v-GAP)].filter(q=>q.length>2)}
const plug=([u,v])=>[[u-GAP,v-GAP],[u+GAP,v-GAP],[u+GAP,v+GAP],[u-GAP,v+GAP]]

// ---- Structure: columns [u,v] on the old building's grid, the last three over its right wing
const COLS=[[-4.9,11.5],[-4.9,19.9],[.4,1.4],[.4,9.9],[.4,15.9],[.4,21.4],[8.4,1.1],[8.4,9.9],[8.4,15.9],[8.4,21.4],[16.2,1.1],[16.2,9.9],[16.2,15.9],[16.2,21.4],[24,1.1],[24,9.9],[24,15.9],[24,21.4],[32,1.1],[32,9.9],[32,15.9],[31,21.1],[40.3,1.1],[40.3,9.9],[38.3,14.3],[45.7,7.1],[50.1,1.8],[29.7,-2.8],[34,-5.3],[44.3,-3.9]]
const MAINS=[[0,3],[1,5],[2,6],[6,10],[10,14],[14,18],[18,22],[22,26],[3,7],[7,11],[11,15],[15,19],[19,23],[23,25],[4,8],[8,12],[12,16],[16,20],[20,24],[5,9],[9,13],[13,17],[17,21],[0,1],[2,3],[3,4],[4,5],[6,7],[7,8],[8,9],[10,11],[11,12],[12,13],[14,15],[15,16],[16,17],[18,19],[19,20],[20,21],[22,23],[23,24],[25,26],[21,24],[24,25],[14,27],[27,28],[18,28],[28,22],[22,29],[29,26]]
const BAYS=[[2,6,7,3],[6,10,11,7],[10,14,15,11],[14,18,19,15],[18,22,23,19],[3,7,8,4],[7,11,12,8],[15,19,20,16],[19,23,24,20],[4,8,9,5],[8,12,13,9],[12,16,17,13],[16,20,21,17],[0,3,5,1],[22,26,25,23],[27,28,18,14]]
const BRACED=[[0,1],[11,15],[12,16],[11,12],[15,16],[25,26]]
// Floodlight poles on the old roof; the first three also cast real light
const FLOODS=[[20,2.4],[14.6,21],[44,5.6],[4.4,2.6],[28.2,20.8]]
const RED='#6f473c',RUST='#7c5545',PRIMER='#7f8885'
const hcol=(k,u,v,a,b,w,d,tf=.036,tw=.024)=>{k.box(u-w/2,v-d/2,a,u+w/2,v-d/2+tf,b);k.box(u-w/2,v+d/2-tf,a,u+w/2,v+d/2,b);k.box(u-tw/2,v-d/2+tf,a,u+tw/2,v+d/2-tf,b,'bfk')}
const reach=(k,a,b,z,fn)=>k.frame(a[0],a[1],z,atan2(b[1]-a[1],b[0]-a[0])*180/PI,()=>fn(hypot(b[0]-a[0],b[1]-a[1])))
// I-beam between two points, top flange at z, stopped short of the column faces. One that lies free (no trim) shows its ends.
const ibeam=(k,a,b,z,h,w,trim=.24,tf=.026,tw=.016,lid=1,ends=!trim)=>reach(k,a,b,z,L=>{const e=L-trim,o=ends?'':'lr';if(lid)k.box(trim,-w/2,-tf,e,w/2,0,o);k.box(trim,-tw/2,tf-h,e,tw/2,-tf,o+'tb');k.box(trim,-w/2,-h,e,w/2,tf-h,o)})
const bolts=(k,x0,x1,z0,z1,y,nx,nz,s=.042)=>{for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const x=x0+(x1-x0)*(nx>1?i/(nx-1):.5),z=z0+(z1-z0)*(nz>1?j/(nz-1):.5);k.box(x-s/2,y-.022,z-s/2,x+s/2,y,z+s/2,'k')}}

// Fire protection sprayed on some five storeys behind the raising gang turns the red primer grey, up to the height uSpray.
const SPRAY=`uniform float uSpray;void surface(inout Surf s){
 tableSurface(s,vM,vUv,vP,vTint.rgb*vTint.rgb);
 if(vM==${MAT.steel}){float k=smoothstep(-.5,.5,uSpray-vP.y+2.6*(vnoise(vP.xz*.45)-.5)+1.2*(vnoise(vP.xy*1.7)-.5));
  s.alb=mix(s.alb,vec3(.31,.3,.275)*(.8+.4*vnoise(vP.xz*3.+vP.y)),k);s.rough=mix(s.rough,.95,k);s.metal*=1.-k;s.f0=mix(s.f0,.035,k);}
}`,sprayed=p=>p<5.86?0:73.4+3.51*((p<5.938?(p-5.835)/.0103:10+(p-5.938)/.0307)-5.2)

function steelwork(ctx,F){
 const k=kit(ctx,'tower steel',41,'drop',FRESH),T=turns(STEEL,.045),rich=ctx.detail>=.6
 const rim=outline(curve(inset(PLAN,.42)),1.35).map(toUV),mid=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
 const splice=(u,v,z,w,d,near)=>{k.mat('steel',PRIMER);k.box(u-w/2+.03,v-d/2-.026,z-.42,u+w/2-.03,v-d/2,z+.42,'k');k.box(u-w/2+.03,v+d/2,z-.42,u+w/2-.03,v+d/2+.026,z+.42,'f');if(near&&rich)k.fine(()=>k.use('steel','#a3a8a5',()=>bolts(k,u-w/2+.09,u+w/2-.09,z-.34,z+.34,v-d/2-.026,2,6)))}
 inUV(k,()=>{
  // Old roof: grout pads, base plates, anchor bolts, then deep transfer girders over the old column heads.
  COLS.forEach(([u,v],j)=>{k.piece({birth:T(5.783+j*.0006)},()=>{
   k.mat('concrete','#9b988e');k.box(u-.66,v-.66,70.2,u+.66,v+.66,70.29);k.mat('steel',RED);k.box(u-.52,v-.52,70.29,u+.52,v+.52,70.36)
   k.fine(()=>{k.mat('steel','#9aa09d');for(const a of [-.42,.42])for(const b of [-.42,0,.42]){k.box(u+a-.03,v+b-.03,70.36,u+a+.03,v+b+.03,70.48);k.box(u+a-.055,v+b-.055,70.36,u+a+.055,v+b+.055,70.4)}
    k.mat('steel',RED);for(const s of [-1,1])for(const a of [-.13,.13]){const y=v+s*.25;k.face([[u+a,y,70.36],[u+a,y+s*.24,70.36],[u+a,y,70.8]]);k.face([[u+a,y+s*.24,70.36],[u+a,y,70.36],[u+a,y,70.8]])}})})})
  MAINS.forEach(([a,b],j)=>{const A=COLS[a],B=COLS[b];k.piece({birth:T(5.801+j*.0006)},()=>{k.mat('steel',j%3?RED:RUST);ibeam(k,A,B,71.44,.94,.36,.27,.042,.024,1,true)
   if(rich)k.fine(()=>reach(k,A,B,71.44,L=>{for(let x=1.3;x<L-.9;x+=1.25)k.box(x-.009,-.17,-.9,x+.009,.17,-.042,'tb')}))})})
  // Two-storey column lifts, spliced a metre above the floor.
  const Z=[70.36,...Array.from({length:10},(_,m)=>F[17+2*m]+1.1),F[36]-.17]
  // They land one after the other, the last just ahead of the beams they are to carry, and never before the length below them.
 COLS.forEach(([u,v],j)=>{for(let m=0;m<11;m++){const w=.46-.011*m,d=.5-.011*m;k.piece({birth:T(floorOn(2*m)-min(pace(2*m),pace(2*m-1))*(1.256-.026*j))},()=>{k.mat('steel',RED);hcol(k,u,v,Z[m],Z[m+1],w,d);if(m)splice(u,v,Z[m],w,d,v<3)
   // lifting lugs on top of each length, and on every fifth a ladder for the bolting gang
   k.fine(()=>{k.mat('steel',RUST);const t=Z[m+1];if(m<10)for(const s of [-1,1])k.box(u-.07,v+s*(d/2-.018)-.002,t-.02,u+.07,v+s*(d/2-.018)+.002,t+.19,'lrtb');if((j+m*2)%7===0&&m<10){k.mat('steel','#9aa09d');for(const s of [-.16,.16])k.box(u+s-.017,v-d/2-.15,Z[m]+.6,u+s+.017,v-d/2-.115,t+.1,'tb');for(let q=Z[m]+.8;q<t;q+=.38)k.box(u-.145,v-d/2-.142,q,u+.145,v-d/2-.124,q+.024,'lrbk');for(const q of [Z[m]+1.4,t-.9])k.box(u-.18,v-d/2-.13,q,u+.18,v-d/2,q+.05,'bk')}})
   // seats and stiffeners where the main beams land
   k.fine(()=>{k.mat('steel',RUST);for(const n of m<10?[2*m,2*m+1]:[20])if(n<21){const z=F[16+n]-.17;for(const q of [z-.03,z-.58])k.box(u-w/2+.02,v-d/2+.036,q-.012,u-.012,v+d/2-.036,q+.012,'fkr').box(u+.012,v-d/2+.036,q-.012,u+w/2-.02,v+d/2-.036,q+.012,'fkl')}},.8)})}})
  // Every floor: main beams, secondaries, an edge member on short brackets, then bracing and stairs.
  for(let n=0;n<21;n++){
   const z=F[16+n]-.17,p=floorOn(n),w=pace(n),z0=n?F[15+n]:71.44
   MAINS.forEach(([a,b],j)=>k.piece({birth:T(p+w*.006*j)},()=>{const A=COLS[a],B=COLS[b];k.mat('steel',j%4===1?RUST:RED);ibeam(k,A,B,z,.56,.25)
    // studs that will tie the concrete to the steel stand in a row along the first floors and the roof, where the film looks across them
    if(rich&&(n<2||n===20))k.fine(()=>{k.mat('steel','#8b8f8b');reach(k,A,B,z,L=>{const m=round((L-.9)/.55);for(let i=0;i<=m;i++){const x=.45+(L-.9)*i/m,y=i%2?.055:-.055;k.box(x-.015,y-.008,0,x+.015,y+.008,.105,'tblr')}})},.8)
    if(rich&&n<4&&A[1]<3&&B[1]<3)k.fine(()=>{k.mat('steel','#9aa09d');reach(k,A,B,z,L=>{for(const x of [.27,L-.27]){k.box(x-.01,-.13,-.5,x+.01,.13,-.06,'tb');bolts(k,x+(x<1?.06:-.12),x+(x<1?.12:-.06),-.46,-.1,-.012,2,4,.036)}})})}))
   BAYS.forEach(([a,b,c,d],j)=>{for(const t of j>12?[.5]:[1/3,2/3])k.piece({birth:T(p+w*(.3+.012*j))},()=>{k.mat('steel',PRIMER);ibeam(k,mid(COLS[a],COLS[b],t),mid(COLS[d],COLS[c],t),z-.002,.4,.18,.14,.02,.012,rich)})})
   COLS.forEach(([u,v],j)=>{const q=rim.reduce((o,r,i)=>{const s=rim[(i+1)%rim.length],dx=s[0]-r[0],dy=s[1]-r[1],t=sat(((u-r[0])*dx+(v-r[1])*dy)/(dx*dx+dy*dy)),x=r[0]+dx*t,y=r[1]+dy*t,D=hypot(x-u,y-v);return D<o[2]?[x,y,D]:o},[0,0,9]);if(q[2]<3.4&&q[2]>.5)k.piece({birth:T(p+w*(.33+.006*j))},()=>{k.mat('steel',RED);ibeam(k,[u,v],q,z,.36,.18,.2,.022,.014)})})
   for(let i=0;i<rim.length;i+=4)k.piece({birth:T(p+w*(.45+.002*i))},()=>{k.mat('steel',RUST);for(let j=i;j<min(i+4,rim.length);j++)reach(k,rim[j],rim[(j+1)%rim.length],z,L=>{k.box(-.02,-.05,-.3,L+.02,.05,0,'lr')})})
   BRACED.forEach(([a,b],j)=>k.piece({birth:T(p+w*(.55+.01*j))},()=>reach(k,COLS[a],COLS[b],0,L=>{const lo=z0+.05,hi=z-.58;k.mat('steel',RUST);k.tube([[.3,-.06,lo+.2],[L-.3,-.06,hi]],.075,4);k.tube([[L-.3,.1,lo+.2],[.3,.1,hi]],.075,4)
    k.fine(()=>{k.mat('steel',RED);for(const [x,q] of [[.2,lo],[L-.2,lo],[.2,hi+.02],[L-.2,hi+.02]]){const s=x<1?1:-1,t=q===lo?1:-1;for(const y of [-.012,.012])k.face(y*s*t<0?[[x,y,q],[x+s*.55,y,q],[x,y,q+t*.6]]:[[x+s*.55,y,q],[x,y,q],[x,y,q+t*.6]])}})})))
   if(n)k.piece({birth:T(p+w*.6)},()=>{ // a stair beside the lifts, two flights to a storey
    const h=(F[16+n]-F[15+n])/2,zb=F[15+n],st=10,r=h/st;k.mat('steel',PRIMER);for(const f of [0,1]){const y=f?13.3:11.9,x0=f?30.4:27.6;for(let i=0;i<st;i++){const x=x0+(f?-1:1)*i*.28,q=zb+f*h+(i+1)*r;k.box(min(x,x+(f?-.28:.28)),y,q-.045,max(x,x+(f?-.28:.28)),y+1.2,q,'fk')}
     const g=f?-2.8:2.8,q=zb+f*h;for(const e of [y-.03,y+1.23]){const S=[[x0,e,q-.1],[x0+g,e,q+h-.1],[x0+g,e,q+h+.14],[x0,e,q+.14]];k.face(S);k.face([...S].reverse().map(v=>[v[0],v[1]+.004,v[2]]))}}
    k.box(30.4,11.9,zb+h-.1,31.6,14.5,zb+h,'')})
  }
  // Steel waiting on the old roof, a welding set and a gas cage
  k.piece({birth:T(5.775)},()=>{k.mat('timber','#8a714f');for(const u of [10,12.4,14.6])k.box(u,4.2,70.2,u+.16,7.2,70.36);for(let i=0;i<5;i++){k.mat('steel',i%2?RED:RUST);ibeam(k,[9.4,4.5+i*.55],[15.6,4.5+i*.55],70.8,.44,.22,0)}for(let i=0;i<4;i++){k.mat('steel',i%2?RUST:RED);ibeam(k,[9.6,4.8+i*.55],[15.2,4.8+i*.55],71.25,.42,.2,0)}})
  k.piece({birth:T(5.777)},()=>{k.mat('panel','#b9a13a');k.box(26.4,4,70.2,28.2,5.1,71.3);k.mat('rubber','#26282a');k.box(26.5,3.94,70.35,27.3,4,70.95);k.mat('iron','#4b5557');k.box(29,4.1,70.2,30.4,5.1,70.3);for(let i=0;i<4;i++)k.cylinder(29.25+i*.3,4.6,70.3,71.65,.115,.115,8)})
  // Work lights on poles; the shift starts before dawn
  for(const [u,v] of FLOODS)k.piece({birth:T(5.779)},()=>{const h=72.15;k.mat('steel','#8f9694');k.tube([[u,v,70.2],[u,v,h]],.05,5);k.box(u-.5,v-.04,h-.1,u+.5,v+.04,h);for(const s of [-.34,.34]){k.mat('iron','#2d3134');k.box(u+s-.17,v-.14,h+.02,u+s+.17,v+.06,h+.32);k.mat('lamp','#fff1d2');k.face([[u+s+.14,v+.068,h+.05],[u+s-.14,v+.068,h+.05],[u+s-.14,v+.068,h+.29],[u+s+.14,v+.068,h+.29]]);k.face([[u+s-.14,v-.148,h+.05],[u+s+.14,v-.148,h+.05],[u+s+.14,v-.148,h+.29],[u+s-.14,v-.148,h+.29]])}})
 })
 const b=k.build(ctx.engine,{probe:false}),spray={value:0},m=ctx.engine.material({name:'solid',assembled:true,uniforms:{...b.uniforms,uSpray:spray},surface:SPRAY}).main
 b.group.traverse(o=>{if(o.material?.name==='solid')o.material=m});b.spray=spray;return b
}

// Floors follow two storeys behind the steel: profiled deck, concrete, fire casings, lift shaft, edge protection, stores.
function floorwork(ctx,F){const rich=ctx.detail>=.6
 const k=kit(ctx,'tower floors',43,'drop',FRESH),T=turns(FLOORS,.025),r=k.rand,full=outline(curve(inset(PLAN,.3)),1.1).map(toUV),guard=outline(curve(inset(PLAN,.55)),2.2).map(toUV),skirt=outline(curve(inset(PLAN,.27)),1.4).map(toUV),inner=skirt.map((q,i)=>{const a=skirt[(i+skirt.length-1)%skirt.length],b=skirt[(i+1)%skirt.length],l=hypot(b[0]-a[0],b[1]-a[1]);return [q[0]-(b[1]-a[1])/l*.62,q[1]+(b[0]-a[0])/l*.62]})
 const U=[-9,.4,8.4,16.2,24,32,40.3,54],strips=U.slice(1).map((b,i)=>clip(clip(full,1,0,b),-1,0,-U[i])),span2=(P,u)=>{const v=[];P.forEach((p,i)=>{const q=P[(i+1)%P.length];if((p[0]<=u)!==(q[0]<=u))v.push(p[1]+(q[1]-p[1])*(u-p[0])/(q[0]-p[0]))});return v.sort((a,b)=>a-b)}
 const deck=(ring,z,p,w)=>{k.piece({birth:T(p),style:'drop'},()=>{k.mat('panel','#9aa19f');k.prism(ring,z-.165,z-.1,{top:true,bottom:true})
   k.fine(()=>{const us=ring.map(q=>q[0]),a=min(...us)+.3,b=max(...us)-.2;for(let u=a;u<b;u+=.61){const v=span2(ring,u-.11),w=span2(ring,u+.11);if(v.length<2||w.length<2)continue;const v0=max(v[0],w[0])+.06,v1=min(v[1]-.06,w[1]-.06,v0+10.5),q=z-.222;k.face([[u-.07,v1,q],[u+.07,v1,q],[u+.07,v0,q],[u-.07,v0,q]]);k.face([[u-.11,v1,z-.166],[u-.07,v1,q],[u-.07,v0,q],[u-.11,v0,z-.166]]);k.face([[u+.07,v1,q],[u+.11,v1,z-.166],[u+.11,v0,z-.166],[u+.07,v0,q]])}},.8)})
  k.piece({birth:T(p+w*.9),style:'grow'},()=>{k.mat('concrete','#a8a59b');k.prism(ring,z-.1,z,{top:true})})}
 // the yellow rail is left open where a loading platform hangs: the parts of a run a-b that remain
 const G0=toUV(PLAN[2]),G1=toUV(PLAN[3]),gl=hypot(G1[0]-G0[0],G1[1]-G0[1]),gu=(G1[0]-G0[0])/gl,gv=(G1[1]-G0[1])/gl
 const railed=(n,a,b)=>{const along=q=>(q[0]-G0[0])*gu+(q[1]-G0[1])*gv,off=q=>abs((q[1]-G0[1])*gu-(q[0]-G0[0])*gv),s=along(a),e=along(b);if(off(a)>1.5||off(b)>1.5||e-s<.01)return [[a,b]]
  return LANDINGS.flat().filter(l=>l[0]===n).reduce((l,[,d,w])=>l.flatMap(([s,e])=>[[s,min(e,d-.1)],[max(s,d+w+.1),e]].filter(([s,e])=>e-s>.15)),[[s,e]]).map(l=>l.map(q=>[mix(a[0],b[0],(q-s)/(e-s)),mix(a[1],b[1],(q-s)/(e-s))]))}
 inUV(k,()=>{
  for(let n=0;n<21;n++){
   const z=F[16+n],p=deckOn(n),w=pace(n)
   strips.forEach((ring,j)=>{const s=SHAFTS.find(q=>q[0]>U[j]&&q[0]<U[j+1]);for(const q of s?around(ring,s):[ring])deck(q,z,p+w*.07*j,w)})
   for(const s of SHAFTS)deck(plug(s),z,max(p+w,s[2])+n*.0008,.006)
   for(let i=0;i<guard.length;i+=5)k.piece({birth:T(p+w*(.2+.008*i)),style:'grow'},()=>{for(let j=i;j<min(i+5,guard.length);j++)for(const [a,b] of railed(n,guard[j],guard[(j+1)%guard.length])){reach(k,a,b,z,L=>{const m=max(1,round(L/2.6));k.mat('paint','#c9a437');for(let e=0;e<=m;e++)k.box(L*e/m-.025,-.025,0,L*e/m+.025,.025,1.12,'tb')
     k.fine(()=>{for(const h of [.58,1.1])k.tube([[0,0,h],[L,0,h]],.026,3);k.mat('timber','#9a8058');k.box(0,-.04,.002,L,-.022,.17,'lrb')});if(r()<.5){const t0=.62+r()*.4,t1=.62+r()*.4;k.mat('net',r()<.8?'#486352':'#8a5a3a');k.face([[0,-.05,.17],[L,-.05,.17],[L,-.05,t1],[0,-.05,t0]]);k.face([[L,-.05,.17],[0,-.05,.17],[0,-.05,t0],[L,-.05,t1]])}})}})
   // the edge beams get a light casing against fire, three storeys behind: from then on every floor shows as a pale line (28 October 2007)
   // a double lip along the slab, the beam under it set back and ribbed with stiffeners (telephoto of 3 September 2007)
   if(n)for(let i=0;i<skirt.length;i+=6)k.piece({birth:T(p+w*(3.1+.008*i)),style:'grow'},()=>k.one(()=>{const lip=n%3?'#b9b6ab':'#b0ada2',web=n%3?'#96938a':'#8f8c83',q=(e,z,f=e,t=0)=>[mix(e[0],f[0],t),mix(e[1],f[1],t),z],T0=.13;for(let j=i;j<min(i+6,skirt.length);j++){const g=(j+1)%skirt.length,a=skirt[j],b=skirt[g],c=inner[j],d=inner[g]
     k.mat('stucco',lip);k.face([q(a,z-.1),q(b,z-.1),q(b,z+.012),q(a,z+.012)]);k.face([q(a,z-.125,c,.03),q(b,z-.125,d,.03),q(b,z-.1),q(a,z-.1)]);k.face([q(a,z-.24),q(b,z-.24),q(b,z-.125),q(a,z-.125)]);k.face([q(a,z-.24,c,T0),q(b,z-.24,d,T0),q(b,z-.24),q(a,z-.24)])
     k.mat('stucco',web);k.face([q(a,z-.66,c,T0),q(b,z-.66,d,T0),q(b,z-.24,d,T0),q(a,z-.24,c,T0)]);k.face([q(c,z-.66),q(d,z-.66),q(b,z-.66,d,T0),q(a,z-.66,c,T0)]);k.face([q(d,z-.66),q(c,z-.66),q(c,z-.17),q(d,z-.17)])
     if(rich&&skirt[j][1]<15)k.fine(()=>{k.mat('stucco',lip);const L=hypot(b[0]-a[0],b[1]-a[1]),m=round(L/.7),o=(e,s)=>{const x=(e+s)/L;return [q(q(a,0,b,x),0,q(c,0,d,x),T0-.075)]};for(let e=0;e<m;e++){const x=L*(e+.5)/m,[A]=o(x,-.022),[B]=o(x,.022);k.face([[A[0],A[1],z-.655],[B[0],B[1],z-.655],[B[0],B[1],z-.24],[A[0],A[1],z-.24]])}},.6)}}))
   if(n<20){const h=F[17+n]
    // casings of the columns: square inside, round where they stand at the edge toward the hill
    COLS.forEach(([u,v],j)=>k.piece({birth:T(p+w*(2.4+.02*j)),style:'grow'},()=>{const c=['#a9a89f','#a29f95','#aeaca2'][(j*5+n)%3];k.mat('stucco',c);if(v>19||j===1||j===24||j===25)k.cylinder(u,v,z,h-.72,.4,.4,rich?12:8,{caps:false});else k.box(u-.33,v-.35,z,u+.33,v+.35,h-.72,'tb');if(v<12)k.fine(()=>{k.mat('flat','#77746b');k.box(u-.335,v-.355,z+1.18+(j%3)*.12,u+.335,v+.355,z+1.2+(j%3)*.12,'tbfl')},.9)}))
    // first fix under the slab above: a duct and pipes run the length of the front rooms, a bay behind the glass
    k.piece({birth:T(p+w*2.8),style:'drop'},()=>{const a=1.6+(n%3)*1.1,b=n%4===1?27:44;k.mat('satin','#a3a8a5');k.box(a,5.2,h-1.18,b,5.95,h-.78,'');k.fine(()=>{k.mat('satin','#7f8583');for(let x=a+1.5;x<b;x+=4.2)k.box(x-.025,5.17,h-1.21,x+.025,5.98,h-.75,'tf')});k.mat('iron',n%2?'#8a4a3a':'#6f7a78');k.tube([[a-.6,4.4,h-.95],[b+2,4.4,h-.95]],.07,6);k.tube([[a,4.15,h-.92],[b-1,4.15,h-.92]],.045,5)})
    k.piece({birth:T(p+w*3),style:'grow'},()=>{k.mat('concrete','#98968d');k.box(16.62,10.35,z,23.58,15.45,h-.18,'tb');k.fine(()=>{k.mat('iron','#3d4446');for(const u of [17.6,19.9,22.2])k.box(u-.55,10.3,z+.02,u+.55,10.36,z+2.15,'kb')})})
    // stores and bundles near the edge, a string of site lamps under the floor above
    for(let i=0;i<4;i++){const q=[4.6,12,20,28,36,44][floorPick(n,i)],v=q>40?3.4+r()*2:3+r()*4.6;k.piece({birth:T(p+w*(1+.13*i)),style:'drop'},()=>store(k,q+r()*2-1,v,z,(n*3+i)%5,r))}
    k.piece({birth:T(p+w*1.5),style:'show'},()=>{k.mat('rubber','#25282a');k.fine(()=>k.box(1,2.55,h-.86,48,2.575,h-.84,'lr'));for(let u=2.5;u<48;u+=6.5){k.mat('lamp','#ffe2b0');k.box(u-.05,2.51,h-1.06,u+.05,2.61,h-.9,'')}})}
  }
 })
 return k.build(ctx.engine,{probe:false})
}
const floorPick=(n,i)=>[(n*2+1)%6,(n*2+3)%6,(n*5+4)%6,(n*3)%6][i]
// What a floor is stocked with: blocks in courses on a pallet, glass units, pipes, goods under foil or tarpaulin, a welding set with its bottles.
function store(k,u,v,z,kind,r){
 if(kind===1)return rack(k,u-1.3,v,z,0,{L:2.6,n:4,m:2})
 if(kind===3)return wrapped(k,u,v,z,(r()-.5)*20,1.5+r()*.6,1.2,.8+r()*.5,['#5d7f93','#c3c7c1','#4f7360'][floor(r()*3)],r()<.5?'cloth':'plastic')
 k.mat('timber','#94784f');for(const d of [-.7,0,.7])k.box(u-1.2,v+d-.05,z,u+1.2,v+d+.05,z+.1)
 if(kind===0){const h=2+floor(r()*3);for(let j=0;j<h;j++){const o=r()*.05;k.mat('stucco',['#c9c4b6','#beb9aa','#cfcabd'][floor(r()*3)]);k.box(u-1.2+o,v-.62+r()*.03,z+.1+j*.2,u+1.16+o,v+.59+r()*.03,z+.294+j*.2)}k.mat('iron','#4a4f50');for(const q of [-.55,.6])k.box(u+q-.015,v-.63,z+.1,u+q+.015,v+.635,z+.112+h*.2)}
 else if(kind===2){k.mat('iron','#7d4c3c');for(let i=0;i<4;i++)k.tube([[u-1.9+r()*.2,v-.42+i*.28,z+.23],[u+1.9,v-.42+i*.28,z+.23]],.12,6);for(let i=0;i<3;i++)k.tube([[u-1.9,v-.28+i*.28,z+.45],[u+1.9-r()*.2,v-.28+i*.28,z+.45]],.12,6)}
 else{k.mat('panel','#c7a53b');k.box(u-.6,v-.4,z+.1,u+.6,v+.4,z+.95);k.mat('iron','#2f3436');k.box(u-.5,v-.415,z+.4,u-.05,v-.4,z+.85,'kb');for(let i=0;i<3;i++){k.mat('iron',i===1?'#2f5d86':'#a5562f');k.cylinder(u+.85+i*.27,v,z,z+1.3,.11,.11,7);k.cylinder(u+.85+i*.27,v,z+1.3,z+1.46,.045,.04,5)}}
}
// A louvre with its blades hung close: enough of each lies in the shade for it to read as slats from the hill or the road, not as a white board.
const grille=(k,x,z,w,h,o)=>k.louvre(x,z,w,h,{...o,kind:'deep'})
// Glass units on a steel trestle, leaning on both sides with their edges showing: n in front, m behind. The outermost is the largest and hides the others.
export function rack(k,x,y,z,deg,{L=3,h=1.95,n=4,m=3}={}){const R=k.rand;k.frame(x,y,z,deg,()=>k.one(()=>{
 k.use('paint','#a8502f',()=>{for(const q of [.22,L-.22]){k.box(q-.05,-.78,.08,q+.05,.78,.17,'');for(const s of [-1,1])k.tube([[q,s*.6,.17],[q,s*.03,h+.12]],.032,4)}k.box(.12,-.045,h+.08,L-.12,.045,h+.16,'')});k.use('timber','#8a7450',()=>{for(const s of [-1,1])k.box(0,s*.62-.08,.17,L,s*.62+.08,.23,'b')})
 for(const s of [-1,1]){const c=s<0?n:m;for(let i=0;i<c;i++){const t=i<c-1?1:0,o=.1+i*.062,a=R()*.12*t,b=L-R()*.12*t,H=h-R()*.1*t,P=(x,e,q)=>[x,s*(o+(1-q)*.46+e),.23+(H-.23)*q],f=l=>k.face(s<0?l:l.reverse());
  k.use('alu','#a9b3b2',()=>{f([P(a,.04,1),P(b,.04,1),P(b,0,1),P(a,0,1)]);f([P(a,0,0),P(a,.04,0),P(a,.04,1),P(a,0,1)]);f([P(b,.04,0),P(b,0,0),P(b,0,1),P(b,.04,1)])});if(!t){k.use('panel','#4d8388',()=>{f([P(a,.04,0),P(b,.04,0),P(b,.04,1),P(a,.04,1)]);f([P(b,0,0),P(a,0,0),P(a,0,1),P(b,0,1)])});k.use('alu','#a9b3b2',()=>{const q=.62;f([P(a,.047,q),P(b,.047,q),P(b,.047,q+.035),P(a,.047,q+.035)])})}}}
 k.use('cloth','#c2a035',()=>{for(const q of [L*.3,L*.7])k.box(q-.025,-.1-n*.062,h-.02,q+.025,.1+m*.062,h+.02,'')})}))}
// Goods on a pallet under foil or tarpaulin, tied round.
export function wrapped(k,x,y,z,deg,w,d,h,c,m='plastic'){const R=k.rand;k.frame(x,y,z,deg,()=>k.one(()=>{k.use('timber','#8d7853',()=>{for(const q of [-.42,0,.42])k.box(-w/2,q*d-.05,0,w/2,q*d+.05,.12,'b')});const N=8,r=[...Array(N)].map((_,i)=>{const a=(i+.5)/N*2*PI,s=1/Math.pow(Math.pow(abs(cos(a)),6)+Math.pow(abs(sin(a)),6),1/6);return [cos(a)*s*w/2,sin(a)*s*d/2,.93+R()*.09]});
 k.use(m,c,()=>{for(let i=0;i<N;i++){const j=(i+1)%N,a=r[i],b=r[j],q=(p,t,o)=>[p[0]*o,p[1]*o,t];k.face([q(a,.12,1),q(b,.12,1),q(b,h*b[2]*.55,.96),q(a,h*a[2]*.55,.96)]);k.face([q(a,h*a[2]*.55,.96),q(b,h*b[2]*.55,.96),q(b,h*b[2],.94),q(a,h*a[2],.94)]);k.face([q(a,h*a[2],.94),q(b,h*b[2],.94),[0,0,h*1.02]])}});k.use('rubber','#3b3a36',()=>k.box(-w/2-.005,-.02,h*.5,w/2+.005,.02,h*.53,'b'))}))}

// ---- The skin
// When module c gets its glass in storey i. A strip two modules wide in the main face and one in the flank of the bay stayed open for landing goods
// until November, from the third new storey up; the left strip and the outer half of the temple side ran one storey behind (28 October 2007).
// The head of the main face was closed last of all (30 December 2007). Toward the hill only two storeys had glass on 3 September.
// A gang sets its row pane after pane and comes back along the next, so that mostly one to five of its panes, eleven at the very most, are on
// their way and none waits in the air.
const GANG={turn:0,side:0,nook:0,rear:0,back:1,wing:1,end:2,main:3,fold:3,bay:4,recess:4,slab:4}
const turnOf=(z,i,c)=>{
 if(i===35&&c.face==='main'&&c.i)return 6.914+c.i*.0009
 const slow=c.face==='back'||c.face==='wing',dz=c.face==='end'||c.face==='main'&&c.i<3||c.face==='side'&&c.i>2||c.face==='nook'||c.face==='rear'?3.5:c.face==='side'?-1.5:0,row=3.1*(i%2?1-c.turn:c.turn),on=i===15&&c.plant?6.262+row*.006:glassOn(i===15?70:z,slow?3.5:dz,row)
 if(slow&&i>15)return z<94?6.536+(z-72.4+row)*.0102:max(on,6.757+(z-94+row)*.0016)
 return i>17&&(c.face==='main'&&(c.i===4||c.i===5)||c.face==='recess'&&c.i<4&&(c.i>1||z>95))?max(on,6.772+(z-73.4)*.0006+c.i%2*.001):on
}
// Joints round the building. Faces are named so that openings and sashes can be placed where the photographs show them.
// The two walls toward the hill, measured from the point where their lines would cross at the outer corners: a wall of 29.5 m, glazed for its
// first 5.9 m, then one of 37.7 m that turns to glass 25.1 m on.
function hill(C){const c=C.C,r0=c[1].s1-c[1].t,q0=c[2].s1-c[2].t,L1=hypot(PLAN[2][0]-PLAN[1][0],PLAN[2][1]-PLAN[1][1]);return {r0,q0,L1,g1:5.9,b0:q0+25.13}}
function joints(C){
 const c=C.C,J=[],put=(face,ref,list,book)=>list.forEach((q,i)=>J.push({s:ref+q,face,q,i,book:!!book})),arc=(i,n,f)=>put(f,c[i].s0,evens(0,c[i].s1-c[i].s0,n)),run=(i,n,f)=>put(f,c[i].s1,evens(0,c[i].s2-c[i].s1,n))
 const {r0,g1,b0}=hill(C)
 arc(0,4,'turn');run(0,6,'side');arc(1,4,'nook');put('rear',c[1].s1,evens(0,r0+g1-c[1].s1,3));put('stone',r0+g1,[0]) // the grey walls have a kit of their own
 put('back',b0,[0,1.02,2.49,3.96,5.43,6.9,8.37]) // the left volume keeps the mullion lines of the storey below it in podium.js
 const w=c[3].s1+.03,m=c[6].s1+.02,f=c[7].s1-c[7].t,e=c[9].s1-f // f: where the bay would meet the main face without the bend
 put('wing',w,[-4.52,-3.56,-2.68,-1.8,-.97,-.1,1.4,2.9,4.35,5.8,7.35,8.49,9.45,10.09,10.97,11.7,12.48])
 put('end',c[5].s1,[0,1,2.45,3.95,5.45,6.2,7,7.7,8.4,9.1],1);put('main',m,[-.6,...evens(.52,23.02,15)],1)
 put('fold',m+23.02,evens(0,f+1.8-m-23.02,5),1);put('bay',f,[1.8,3.3,4.8,6.3,7.8,9.3,10.05,10.8,11.55,12.3,13.05],1);put('recess',f,[13.8,...evens(15.13,e,4)],1);run(9,3,'slab')
 const L=C.L,home=m,rows=[[],[],[],[],[]];for(const j of J)rows[GANG[j.face]]?.push(j)
 return J.map((j,n)=>{const d=abs(((j.s-home+L*1.5)%L)-L/2),{face,q}=j,row=rows[GANG[face]]
  return {...j,n,key:face+j.i,turn:row?row.indexOf(j)/row.length:0,lag:Math.pow(min(1,d/(L/2)),1.5),low:face==='end'&&q>3.9||face==='main'&&q<0||face==='bay'&&q>9.2,
   plant:face==='fold'||(face==='main'?q>9.4:face==='bay'?q<6.2:face==='recess'?q>15&&q<19:face==='side'?q>2.5&&q<5:face==='wing'?q>1&&q<7:face==='end'?q>.9&&q<3.9:false)}})
}
const PIERS=['fold1','fold2','fold3'],SASH={main:[1,4,7,10,13],end:[4],wing:[7,9],bay:[0,2],side:[1,4],rear:[1],back:[2,5]}
// By the 2020s some sashes had given way to small grey vents: face and module, then the storeys that have one.
const VENTS={end3:[2,3,6,8,9,10,11,12],end4:[9],end5:[5],end6:[2],wing6:[0],wing7:[0,5],wing8:[3],wing9:[5],recess2:[1,2,3],slab1:[2,3]}
// How storey i is divided in one module: heights and a letter for each pane.
// g glass, s spandrel, l grey louvre, w pale louvre, p white louvre, c casing, o open; the sash sits in the last glass pane.
const HEAD=72.6 // the opening of the plant floor ends well below the next floor, plain glass closes the rest (photograph of 2008)
function storey(F,i,c){
 const {face,q,low}=c,step=low&&face!=='bay'?.8:0,a=F[i]-(i===15?step:0),b=F[i+1]-(i===14?step:0),cut=i===13?64.2-(low?.55:0):F[i+1]-(low&&i!==14?2.2:1.7);let z,t
 if(i===35)[z,t]=face==='main'&&q>6.4||face==='fold'&&c.i<2?[[a,140.9,145.1,TOP],'sws']:face==='fold'||face==='bay'&&q<6.2?[[a,140.9,145.1,TOP],'sps']:[[a,a+1.28,144.3,TOP],'sgs']
 else if(i>15)[z,t]=[[a,a+1.28,b],'sg']
 else if(i===15)[z,t]=c.plant?PIERS.includes(c.key)?[[a,b],'c']:[[a,HEAD,b],'os']:[[a,b],'g']
 else if(c.plant&&i>12){const l=face==='fold'||face==='bay'?'p':'l';[z,t]=[[a,cut,b],i===13?'g'+l:l+'g']} // white on the flank of the bay, grey elsewhere (2008)
 else [z,t]=[[a,cut,b],'gg']
 return {z,t,mid:z[t.length-1]}
}
// Curved pale nose, flat dark underside: the horizontal fin of the front face. The street sees the dark side, the racecourse
// a pale line above a dark one (photograph of 2008).
const FIN=[[-.02,-.11],[.3,-.11],[.4,-.085],[.452,-.03],[.45,.03],[.4,.078],[.3,.105],[-.02,.115]]
// Rear mullions are round tubes held off the glass by a web: half outlines [across,out] with their normals.
const TUBE=[[-.028,.03],[-.058,-.2],[-.036,-.247],[.036,-.247],[.058,-.2],[.028,.03]],ROUND=[[-1,-.05],[-.96,-.28],[-.5,-.87],[.5,-.87],[.96,-.28],[1,-.05]]
// On light-weight devices the round front is one flat face between two sides.
const mullion=(k,a,b,foot)=>k.fine(()=>k.use('panel',SILVER,()=>k.one(()=>{for(const [j,e] of k.detail<.6?[[0,2],[2,3],[3,5]]:[[0,1],[1,2],[2,3],[3,4],[4,5]]){const p=TUBE[j],q=TUBE[e],m=ROUND[j],n=ROUND[e];k.face([[p[0],p[1],a],[q[0],q[1],a],[q[0],q[1],b],[p[0],p[1],b]],{normals:[[...m,0],[...n,0],[...n,0],[...m,0]]})}if(foot)k.face(TUBE.map(p=>[p[0],p[1],a]).reverse())})))
const SILVER='#c6cfcf',DARK='#626562',PALE='#dfe3e2',INNER='#a8adaa',GASKET='#15191b'
const TINT={front:['#6aa6b4','#5f9dab','#75aeba'],rear:['#70a8ad','#659ea4','#7bb2b5'],shade:['#46696e','#3f6167','#4e7278'],band:'#6cc3d6',bandRear:'#76c2cc',bandShade:'#3f717c',wall:'#d8e0de'}
const BACK={l:'#3a3e40',w:'#4a4d55',p:'#6d7070'} // what shows between the blades of each louvre

function skin(ctx,F){
 const {engine}=ctx,C=curve(PLAN),J=joints(C),N=J.length,T=turns(CURTAIN,MOVE.glass.spread),rich=ctx.detail>=.6
 const front=kit(ctx,'tower glass front',31,'slide',WASHED),rear=kit(ctx,'tower glass rear',32,'slide',WASHED),trim=kit(ctx,'tower fins and openings',33,'slide',WASHED)
 // One pane. Its uv stays inside a single cell of the glass shader, so a pane tilts as a whole and rooms run across three modules.
 const pane=(k,x0,x1,a,b,c,i,v,type,tint,y=0,top=y)=>{const g=CELL[type][0],u=c.n*g;k.face([[x0,y,a],[x1,y,a],[x1,top,b],[x0,top,b]],{batch:k.glassB,mat:GL[type],tint,seed:(c.fin?FINNED:c.book?.37:TUBED)+(c.face==='recess'?.06:0),uv:[[u+.01,v[0]],[u+g-.01,v[0]],[u+g-.01,v[1]],[u+.01,v[1]]]})}
 // Storm louvres: every blade has a lip that throws a shadow on the one below, so the bands read as metal slats and not as a grey sheet.
 // Blades are no fine trim: that fades with distance, and only the dark box behind them would be left.
 const louvre=(k,x0,x1,a,b,colour,p=.15,split)=>{const n=max(1,round((b-a-.1)/(rich?p:p*2.2))),h=(b-a-.1)/n;k.use('panel',colour,()=>{for(const x of split?[x0,x1-.05,(x0+x1)/2-.025]:[x0,x1-.05])k.box(x,-.06,a,x+.05,.08,b,'ktb');k.box(x0+.05,-.06,a,x1-.05,.05,a+.05,'klrb');k.box(x0+.05,-.06,b-.05,x1-.05,.05,b,'klrt')
  const X0=x0+.05,X1=x1-.05,out=[0,-1,0],s=(y0,z0,y1,z1,a,b,o)=>k.face([[X0,y0,z0],[X1,y0,z0],[X1,y1,z1],[X0,y1,z1]],{uv:slats('storm',a,b),...o})
  // lip, blade and, dark as the line it stands for, the underside of the next lip
  for(let j=0;j<n;j++){const z=a+.05+j*h;s(-.046,z,-.046,z+h*.26,j,j+.26);s(-.046,z+h*.26,.055,z+h,j+.26,j+1);if(rich&&j<n-1)s(.055,z+h,-.046,z+h,j+.81,j+.99,{normals:[out,out,out,out]})}})}
 const panel=(k,w,i,c)=>{
  let {z,t,mid}=storey(F,i,c);const slot=t[0]==='o';if(slot){if(!c.book&&!J[(c.n+N-1)%N].plant)mullion(k,z[0],z[1]);z=z.slice(1);t=t.slice(1)}
  const n=t.length
  const E=c.book?.011:.039,lo=z[0],hi=z[n],r=k.rand,shade=c.face==='recess',tone=shade?TINT.shade:c.book?TINT.front:TINT.rear,tint=tone[(r()*3)|0],see=shade?'clear':'tower',blank=c.key==='end0'
  const V=q=>shade?i*3.6+(q<mid-1e-3?1.38*(q-z[0])/(mid-z[0])+.01:1.41+1.38*(q-mid)/(hi-mid)):i*4+(q<mid-1e-3?1.98*(q-z[0])/(mid-z[0])+.01:2.01+1.98*(q-mid)/(hi-mid))
  // Tray of the unit: pale inside, black edges and joint bottoms; the glass stands well clear of it
  k.use('flat',GASKET,()=>{k.box(.004,.03,lo,w-.004,.15,hi,'fkb');for(let m=0,a=lo;m<n;m++){const last=m===n-1,b=z[m+1],own=BACK[t[m]];if(!last&&BACK[t[m+1]]===own)continue;k.mat('flat',own||GASKET);k.face([[0,.13,a],[w,.13,a],[w,.13,b],[0,.13,b]]);a=b}});k.use('panel',INNER,()=>k.face([[w-.004,.15,lo],[.004,.15,lo],[.004,.15,hi],[w-.004,.15,hi]]))
  // Up to the old roof the wall of 1991 stands close behind the new glass: only its window band is a room, sill and beam stay dark at night
  const sill=i===15?hi:i<15?z[0]+.95:-1,head=i<15?hi-.52:999
  const lite=(x0,x1,a,b,row,y=0,top=y)=>{const cut=[a,...[sill,head].filter(q=>q>a+.06&&q<b-.06),b];for(let j=0;j<cut.length-1;j++){const p=cut[j],q=cut[j+1],m=(p+q)/2,at=e=>y+(top-y)*(e-a)/(b-a),wall=m<sill||m>head,v=(i*2+row)*1.2+.01;pane(k,x0,x1,p,q,c,i,wall?[v+(p-a)*.4,v+(q-a)*.4]:[V(p),V(q-.002)],wall?'spandrel':see,wall?shade?TINT.bandShade:TINT.wall:tint,at(p),at(q))}}
  if(blank){k.use('panel','#23282b',()=>k.box(.01,-.01,lo,w-.01,.03,hi,'kb'));return}
  const vent=c.face in SASH&&SASH[c.face].includes(c.i)&&(i<13&&i!==6||i>15&&i<35)&&t[n-1]==='g',zs=i<13?hi-1.25:mid+.35,open=vent&&r()<(c.face==='wing'?.62:c.face==='end'?.75:c.face==='main'&&i<12?(c.i<5?.62:c.i<8?.5:.2):c.book?.1:.05)&&!VENTS[c.key]?.includes(i)
  for(let m=0;m<n;m++){
   const a=z[m],b=z[m+1],q=t[m]
   if(q==='g'){const last=m===n-1&&vent;if(!last)lite(0,w,a,b,m)
    else{lite(0,w,a,zs,m);const out=open?.16+r()*.16:0;open?lite(E+.004,w-E-.004,zs+.004,b-.01,m,-out-.004,-.004):lite(0,w,zs,b,m)
     k.fine(()=>k.use('paint',c.book?'#7f8988':SILVER,()=>{if(open){k.box(E,-out-.03,zs-.005,w-E,-out+.02,zs+.04,'');for(const x of [E,w-E-.035])for(const y of [0,.03]){const f=[[x,-out-.012+y,zs+.03],[x+.035,-out-.012+y,zs+.03],[x+.035,-.012+y,b-.02],[x,-.012+y,b-.02]];k.face(y?f.reverse():f)}for(const [x,q] of [[E,0],[w-E,1]]){const f=[[x,-out-.012,zs+.03],[x,-out+.018,zs+.03],[x,.018,b-.02],[x,-.012,b-.02]];k.face(q?f:f.reverse())}k.use('panel',INNER,()=>k.face([[w-E-.03,-out+.012,zs+.03],[E+.03,-out+.012,zs+.03],[E+.03,.012,b-.03],[w-E-.03,.012,b-.03]]))}
      else if(rich){k.box(E,-.016,zs-.012,w-E,.012,zs+.03,'klr');for(const x of [E,w-E-.03])k.box(x,-.014,zs+.03,x+.03,.012,b-.03,'ktb')}}))}}
   else if(q==='s')pane(k,0,w,a,b,c,i,[(i*3+m)*1.2+.01,(i*3+m)*1.2+1.19],'spandrel',shade?TINT.bandShade:c.book?TINT.band:TINT.bandRear)
   else if(q==='l')louvre(k,E,w-E,a+.03,b-.02,'#506671',.15,1)
   else if(q==='w')louvre(k,E,w-E,a+.03,b-.03,'#a6b4c6',.175,1)
   else if(q==='c')k.use('panel','#cfd1ce',()=>k.box(E,-.02,a+.03,w-E,.03,b-.03,'k'))
   else if(q==='p')louvre(k,E,w-E,a+.03,b-.03,'#aaafb2',.175,1)
  }
  // Transoms; the fin takes the place of the one at the floor line
  const finned=c.fin&&i&&i<35&&!(i===14&&c.plant);k.fine(()=>k.use('panel',SILVER,()=>{for(let m=0;m<n;m++)if(m||slot||!finned&&!(i===14&&c.plant))c.book?k.box(0,-.065,z[m]-.04,w,.03,z[m]+.04,rich?'klr':'klrt'):k.box(.04,-.075,z[m]-.035,w-.04,.03,z[m]+.035,rich?'klr':'klrt');}));if(i===14&&c.plant)k.use('panel',SILVER,()=>k.box(0,-.07,lo-.07,w,.03,lo+.07,'klr')) // the bar between the two louvre bands shows from the racecourse
  if(!c.book)mullion(k,lo,hi,!i)
  if(!i)k.use('flat',GASKET,()=>k.face([[0,.15,lo],[w,.15,lo],[w,.03,lo],[0,.03,lo]]))
 }
 for(const c of J)c.fin=c.face==='main'&&c.q>6.4||c.face==='fold'||c.face==='bay'||c.face==='recess'&&c.q<15
 J.forEach((c,n)=>{if(c.face==='stone')return;const a=C.at(c.s),b=C.at(J[(n+1)%N].s),k=c.book?front:rear,low=c.face==='rear'||c.face==='nook'?7:0;k.side(a.x,a.y,b.x,b.y,0,w=>{for(let i=low;i<36;i++)k.piece({birth:T(turnOf(F[i],i,c)+k.rand()*.0002)},()=>panel(k,w,i,c))})})
 trims(ctx,F,trim,C,J,turns(CURTAIN,MOVE.trim.spread))
 return [front,rear,trim].map(k=>{const b=lined(engine,k.build(engine,{probe:false}),F,k.fineB.n>0);b.uniforms.uCentre.value.set(-22,9,0,0);return b})
}

// Fins, the plant floor behind its openings, the crest, coping and the soffit edge.
function trims(ctx,F,k,C,J,T){
 const c=C.C,M=c[6].s1+.02,B=c[7].s1-c[7].t,find=key=>J.find(j=>j.key===key),modAt=s=>{let o=J[0];for(const j of J)if(j.s<=s+1e-3)o=j;return o}
 const fin=(z,a,b)=>{const cuts=[a];for(let s=a+3;s<b-1.2;s+=3)if(s<c[8].s0||s>c[8].s1)cuts.push(s);cuts.push(b);for(let i=0;i<cuts.length-1;i++){const s0=cuts[i],s1=cuts[i+1];k.piece({birth:T(max(...[s0+.05,(s0+s1)/2,s1-.05].map(q=>turnOf(z,F.indexOf(z),modAt(q))))+.01)},()=>k.fine(()=>{const run=breaks(C,s0+(i?.005:0),s1-(i<cuts.length-2?.005:0),3.2,.36);k.mat('flat',DARK);along(k,C,run,z,FIN.slice(0,4));k.mat('flat',PALE);along(k,C,run,z,FIN.slice(3),{caps:i&&i<cuts.length-2||[FIN[0],...FIN.slice(3)]})}))}} // the last ends are closed to the root
 const s0=M+6.52,s1=c[8].s1+2
 for(let i=1;i<35;i++)if(i===14){fin(F[14],s0,M+9.52);fin(F[14],B+6.3,s1)}else fin(F[i],s0,s1)
 // Open plant floor: a real room behind each run of openings
 const run=(a,b,o)=>{const p=C.at(find(a).s),q=C.at(J[find(b).n+1].s),lag=find(a).lag;k.side(p.x,p.y,q.x,q.y,0,L=>k.piece({birth:T(6.87+lag*.02),style:'show'},()=>plantRoom(k,L,o)))}
 run('main7','fold0',{deep:3.6,pier:[6.79,8.29],struts:[.64,4.74,9.54]});run('fold4','bay2',{deep:3});run('recess1','recess3',{deep:2.6,cold:1});run('side2','side3',{deep:2.6,cold:1});run('wing6','wing9',{deep:3,pier:[-.62,0]});run('end1','end2',{deep:2.4,cold:1})
 // Where the skin ends at 16.1: a stepped metal band with a soffit return. The left volume has none, its glass runs on below.
 const w0=hill(C).b0,w1=c[5].s0
 for(let i=0;i<J.length;i+=2)for(const [a,b] of [[J[i].s,min(w0,i+2<J.length?J[i+2].s:C.L)],[max(w1,J[i].s),i+2<J.length?J[i+2].s:C.L]])if(b-a>.02)k.piece({birth:T(6.452+J[i].lag*.03)},()=>{k.mat('panel','#8f9694');along(k,C,breaks(C,a,b,3.2,.6),16.1,[[-1.25,-.07],[.05,-.07],[.05,.045],[.02,.055],[.02,.16],[.05,.17],[.05,.275],[.02,.285],[.02,.36],[-.02,.37]],{caps:b===w0||a===w1})})
 // Coping over glass and roof upstand
 const caps=round(C.L/3);for(let i=0;i<caps;i++){const a=C.L*i/caps,b=C.L*(i+1)/caps,j=modAt((a+b)/2);k.piece({birth:T(j.face==='main'?6.93:glassOn(TOP)+j.lag*.02+.008),style:'drop'},()=>{k.mat('alu','#8b9392');along(k,C,breaks(C,a,b,3.2,.6),TOP,[[-.03,-.09],[.035,-.09],[.035,.05],[.01,.065],[-.42,.05],[-.42,-.12],[-.16,-.12]],{caps:false})})}
 // The crest, on the glass at the head of the main face
 const e=crest(ctx.signs),p=C.at(M),q=C.at(M+20);k.side(p.x,p.y,q.x,q.y,0,()=>k.piece({birth:T(6.931),style:'slide'},()=>{k.sign(e,1.13,140.55,4.7,undefined,{y:-.2,depth:.09,edge:'#e9ebe8',glow:.24});k.mat('steel','#8b9190');for(const [x,z] of [[1.9,144.9],[3.5,144.9],[5.1,144.9],[1.95,143],[5.05,143],[1.8,141.5],[3.5,141],[5.2,141.5]]){k.box(x-.05,-.112,z-.05,x+.05,.02,z+.05,'fk');k.box(x-.11,-.012,z-.11,x+.11,.02,z+.11,'k')}}))
}
function plantRoom(k,L,{deep=3,struts=[],pier,cold=0}){
 const a=70.24,b=73.2
 k.mat('concrete','#8a877c');k.box(0,.3,a-.2,L,deep,a,'k');k.mat('panel','#d0d3d0');k.box(0,-.07,a-.3,L,.3,a-.06,'k')
 k.mat('paintwall',cold?'#5a5a52':'#605d53');k.face([[0,deep,a],[L,deep,a],[L,deep,b],[0,deep,b]]);k.face([[0,0,a],[0,deep,a],[0,deep,b],[0,0,b]]);k.face([[L,deep,a],[L,0,a],[L,0,b],[L,deep,b]])
 k.face([[0,deep,a],[0,0,a],[0,0,b],[0,deep,b]]);k.face([[L,0,a],[L,deep,a],[L,deep,b],[L,0,b]]) // the end walls from outside, until the glass beside them is in
 k.mat('concrete','#57534a');k.face([[0,deep,b],[L,deep,b],[L,.12,b],[0,.12,b]]);k.mat('panel','#4e4c47');k.box(0,.03,HEAD-.07,L,.3,HEAD+.02,'kbr')
 // under the slab: a flanged duct on hangers, two lagged pipes with bands, a cable tray; beams cross at every column line
 k.mat('satin','#9da4a1');k.box(.4,deep-1,b-.78,L-.4,deep-.25,b-.28,'');k.fine(()=>{k.mat('satin','#7a817e');for(let x=1.3;x<L-.6;x+=1.35)k.box(x-.018,deep-1.03,b-.81,x+.018,deep-.22,b-.25,'k');k.mat('iron','#5b615f');for(let x=.9;x<L-.5;x+=2.7)for(const y of [deep-1.05,deep-.22])k.box(x-.012,y-.012,b-.85,x+.012,y+.012,b,'tb')})
 k.mat('satin','#a9afa9');for(const [y,r,c] of [[deep-1.35,.09,'#a9afa9'],[deep-1.62,.09,'#7d9a8c'],[deep-1.86,.055,'#a5584a']]){k.use('satin',c,()=>k.tube([[.1,y,b-.4],[L-.1,y,b-.4]],r,8));if(r>.06)k.fine(()=>k.use('iron','#6b7270',()=>{for(let x=.7;x<L-.3;x+=1.1)k.cylinder(x,y,b-.41-r,b-.02,.012,.012,4,{caps:false})}))}
 k.mat('concrete','#6a665c');for(let x=2.4;x<L-1;x+=4.7)k.box(x-.16,.3,b-.34,x+.16,deep,b,'fkt')
 // machines on plinths: sound-proofed boxes with seams and louvres, and between them pumps with their headers
 let i=0;for(let x=1.2;x<L-1.3;x+=2.2,i++){k.use('concrete','#9b978b',()=>k.box(x-.1,deep-1.25,a,x+1.5,deep-.15,a+.12));if(i%3===2){k.use('paint','#2c6d54',()=>{for(const e of [.35,.95]){k.tube([[x+e,deep-.95,a+.42],[x+e,deep-.45,a+.42]],.15,9);k.tube([[x+e,deep-1.05,a+.42],[x+e,deep-1.05,b-.45]],.06,7);k.box(x+e-.11,deep-.98,a+.12,x+e+.11,deep-.5,a+.3,'b')}})}
  else k.use('panel',i%2?'#7f8a88':'#8c9391',()=>{k.box(x,deep-1.1,a+.12,x+1.4,deep-.2,a+1.4);k.fine(()=>k.use('flat','#2b3032',()=>{for(let j=0;j<5;j++)k.box(x+.1,deep-1.108,a+.75+j*.09,x+.62,deep-1.1,a+.8+j*.09,'k');k.box(x+.7,deep-1.108,a+.16,x+.712,deep-1.1,a+1.36,'k')}));k.fine(()=>k.use('iron','#c9b25a',()=>k.box(x+1.02,deep-1.125,a+1.05,x+1.2,deep-1.1,a+1.2,'k')))})}
 // a rail along the open edge, with bird wire on a light frame behind it
 k.fine(()=>{k.mat('satin','#a4aaa7');for(const h of [.55,1.05])k.box(.03,.36,a+h-.02,L-.03,.4,a+h+.02,'lr');for(let x=.05;x<L;x+=1.5)k.box(x-.02,.36,a,x+.02,.4,a+1.05,'tb')})
 // Raking struts carry the new frame onto the old columns
 k.mat('stucco','#a29e92');for(const x of struts){const w=.62,d=1.05,q=(y,e)=>[[x+d+e,y,a],[x+e,y,b]],[p0,p1]=q(1,0),[r0,r1]=q(1,w),[s0,s1]=q(1.45,0),[t0,t1]=q(1.45,w);k.face([p0,r0,r1,p1]);k.face([s0,p0,p1,s1]);k.face([r0,t0,t1,r1])}
 if(pier){const [x0,x1]=pier.map(x=>x+(pier[0]<0?L:0));k.mat('panel','#cdd0ce');k.box(x0,-.01,a-.1,x1,.45,HEAD,'tb')}
 // a few battens under the slab
 k.mat('lamp',cold?'#6a6656':'#bda680');for(let x=1;x<L-.6;x+=cold?2.6:3.3)k.box(x-.6,1.55,b-.1,x+.6,1.67,b-.03,'t')
 k.mat('glow',cold?'#1f1e19':'#36322a');k.face([[.05,deep-.008,b-.95],[L-.05,deep-.008,b-.95],[L-.05,deep-.008,b-.02],[.05,deep-.008,b-.02]])
}
// The hospital's arms as they hang on the tower: white fields, a cross and outlines that look almost black in 2008, HKSH on a ribbon.
function crest(signs){
 for(const c of '養和')signs.used.serif.add(c);for(const c of 'HKS')signs.used.roman.add(c)
 return signs.draw('tower3 crest',755,823,(g,w,h)=>{
  const ink='#122420',green='#16352f',white='#eceeea',shape=(d,fill,lw)=>{const p=new Path2D(d);if(fill){g.fillStyle=fill;g.fill(p)}if(lw){g.strokeStyle=ink;g.lineWidth=lw;g.stroke(p)}}
  g.lineJoin='round';g.lineCap='round'
  shape('M122 172 C126 300 122 400 128 500 C140 620 262 672 378 742 C494 672 616 620 628 500 C634 400 630 300 634 172 Z',white,22)
  for(const [a,b,c,d] of [[150,205,320,345],[606,205,436,345],[170,585,320,450],[586,585,436,450]]){g.strokeStyle=ink;g.lineWidth=46;g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke();g.strokeStyle=white;g.lineWidth=20;g.stroke()}
  g.fillStyle=ink;g.fillRect(308,256,140,280);g.fillRect(238,326,280,140);g.fillStyle=green;g.fillRect(320,268,116,256);g.fillRect(250,338,256,116)
  shape('M84 14 C108 66 118 120 104 184 L652 184 C638 120 648 66 672 14 C560 34 196 34 84 14 Z',white,22)
  g.fillStyle=green;g.textAlign='center';g.textBaseline='middle';g.font="700 122px 'HKSH Serif',serif";g.fillText('養',264,120);g.fillText('和',492,120)
  for(const s of [-1,1]){g.save();g.translate(378,0);g.scale(s,1);shape('M262 612 L352 548 L372 640 L300 700 Z',green,16);g.restore()}
  shape('M34 560 C120 700 260 742 378 742 C496 742 636 700 722 560 L742 668 C650 780 510 812 378 812 C246 812 106 780 14 668 Z',white,22)
  g.fillStyle=green;g.font="700 74px 'HKSH Roman',serif";[...'HKSH'].forEach((s,i)=>{const t=(i-1.5)*.235;g.save();g.translate(378+430*sin(t),778-430*(1-cos(t))*1.05);g.rotate(-t);g.fillText(s,0,0);g.restore()})})
}

// ---- Toward the hill: light-grey panels with one dark glass bay, one band of ribbon windows and single windows over the old roof line. Rows and
// columns were read off Street View of 2009-2024 and a telephoto of September 2009, the lower part off the city's 3D survey.
const NIB='#303940'
// foot and head of the windows, storey by storey; the two top storeys are higher than the others
const hillRows=F=>[[34.7,36.1],[39.7,41.15],[43.1,44.55],[46.5,47.95],[49.9,51.35],[53.25,54.7],[56.65,58.1],[60.05,61.5],...Array.from({length:20},(_,n)=>n===19?[141.42,144]:n===18?[137.05,139.9]:[F[16+n]+.48,F[17+n]-.77])]
const OPEN=[4.7,14.3] // the bay of the second wall that stayed open for goods until the end, later its ribbon windows
// While the building goes up: dark rendered walls with one small window to a storey, and the pale upstand that closes the head of the frame.
function bareWalls(ctx,F){
 const k=kit(ctx,'tower bare walls',57,'slide'),T=turns(WALLED,.04),C=curve(PLAN),{r0,q0,L1,g1,b0}=hill(C),r=k.rand
 const wall=(s0,s1,z0,z1,colour,p,mat='concrete')=>k.piece({birth:T(p),style:'drop'},()=>{k.mat(mat,colour);along(k,C,breaks(C,s0,s1,4,.5),z0,[[-.3,0],[-.16,0],[-.16,z1-z0],[-.3,z1-z0],[-.3,0]],{soft:.9})}) // closed: its inner side is seen through the open storeys
 const sash=(s,e,a,b,p)=>{const A=C.at(s),B=C.at(e);k.piece({birth:T(p)},()=>k.side(A.x,A.y,B.x,B.y,0,L=>{k.mat('panel','#4d5353');k.box(0,.19,a,L,.25,a+.07,'lrb');k.box(0,.19,b-.07,L,.25,b,'lrt');for(const [x,q] of [[0,'l'],[L/2-.03,''],[L-.06,'r']])k.box(x,.19,a+.07,x+.06,.25,b-.07,'bt'+q);k.glass(.06,a+.07,L-.06,b-.07,{y:.22,type:'old',tint:'#5d7f78'})}))}
 const tone=()=>['#7b7a75','#84827c','#71706c','#7f7e79'][(r()*4)|0]
 // [from, to] along the walls and where each has its windows
 const runs=[[r0+g1,q0+OPEN[0],[r0+L1-21.6,r0+L1-13,r0+L1-4.4,q0+2.35]],[q0+OPEN[1],b0,[q0+19.65]]]
 for(let n=-1;n<21;n++){const z0=n<0?70.32:F[16+n]+.01,z1=n<20?F[17+n]-.01:TOP-.2,p=floorOn(max(0,n)+5)-(n<0?.012:n>18?.05:0),w=n>9?.02:.009
  runs.forEach(([a,b,holes],q)=>{const cuts=[a];for(const h of holes)cuts.push(h-.4,h+.4);cuts.push(b)
   for(let i=0;i<cuts.length-1;i++){const s=cuts[i],e=cuts[i+1],t=p+w*(s-r0)/68
    if(i%2&&n<20){wall(s,e,z0,z0+1.05,tone(),t);wall(s,e,z0+2.45,z1,tone(),t+w*.1);sash(s,e,z0+1.05,z0+2.45,t+w*.3)}
    else{const m=max(1,round((e-s)/3.1));for(let j=0;j<m;j++)wall(s+(e-s)*j/m,s+(e-s)*(j+1)/m,z0,z1,tone(),t+w*.12*j)}}
   // the corner by the temple: a round pier, then wide windows between breast walls where the glass will turn into the hill side
   if(n>=0){const t=p+w*.8;wall(C.C[1].s0-.2,r0+1.3,z0,z1,tone(),t);wall(r0+1.3,r0+5.5,z0,z0+.95,tone(),t+w*.05);if(n<20){wall(r0+1.3,r0+5.5,z0+2.95,z1,tone(),t+w*.1);for(const j of [0,1])sash(r0+1.3+2.1*j,r0+3.4+2.1*j,z0+.95,z0+2.95,t+w*.3)};wall(r0+5.5,r0+g1,z0,z1,tone(),t+w*.1)}
   // a shadow line where one storey's render stops, and the grout runs under it
   if(n>=0)k.piece({birth:T(p+w),style:'show'},()=>k.fine(()=>{k.mat('flat','#33332f');along(k,C,breaks(C,a,b,6,.6),z0-.02,[[-.158,0],[-.158,.03]],{caps:false})},.4))})}
 // pale upstand round the open sides of the top storey (October 2007); the plan line starts at the temple corner, so it comes in two runs
 for(const [a,b,p] of [[C.C[3].s0+.4,C.L-.02,6.262],[.02,r0+g1,6.283]]){const m=round((b-a)/3);for(let i=0;i<m;i++)wall(a+(b-a)*i/m,a+(b-a)*(i+1)/m-.012,F[35]+.02,TOP-.13,['#b9b7ae','#b1afa6','#bfbdb5'][i%3],p+.021*i/m,'stucco')}
 return k.build(ctx.engine,{probe:false})
}
function hillSide(ctx,F){
 const {engine}=ctx,k=kit(ctx,'tower hill side',59,'slide',WASHED),T=turns(CURTAIN,MOVE.glass.spread),C=curve(PLAN),{r0,q0,L1,g1,b0}=hill(C),rich=ctx.detail>=.6,R=hillRows(F),r=k.rand,top=TOP-.1,J0=.009
 // the panels follow the white wall as it leaves; above the old roof they came from September to December. Each row is laid from the temple side (s) on
 const late=(z,s=r0)=>{const t=2.6*sat((s-r0)/(b0-r0));return z<36.5?6.458+(z-16+t)*.0105:z<72.4?6.752+(z-36.5+t)*.0043:6.64+(z-72.4+t)*.0029}
 const at=(s,fn)=>{const q=C.at(s);k.frame(q.x,q.y,0,atan2(q.n[0],-q.n[1])*180/PI,fn)}
 const shade=()=>['#a9b0b5','#a6adb2','#acb3b7','#a9afb6'][(r()*4)|0]
 // one panel; its edges lie in a narrow slot: grey rather than black, the photographs from the hill show an almost seamless wall
 const SLOT='#525a5e'
 const tile=(s0,s1,z0,z1,lag=0)=>{if(z1-z0<.04)return;k.piece({birth:T(late(z0,s0)+lag+r()*.0006)},()=>{const q=breaks(C,s0+J0,s1-J0,9,.45),h=z1-z0-J0*2,edge=(...P)=>along(k,C,q,z0+J0,P,{caps:false});k.mat('panel',shade());edge([0,0],[0,h]);k.mat('flat',SLOT);edge([-.06,0],[0,0]);edge([0,h],[-.06,h])})}
 // joint lines of the plain walls: two panels to a storey, meeting at the foot and the head of its window band
 const LOWER=[16.1,19.6,23.1,26.6,30.2,32.6,...R.slice(0,8).flat().flatMap((z,i)=>i===1?[z,37.9]:[z]),63.35,65.45,67.55,69.45,72.3],UPPER=[72.3,...R.slice(8).flat(),top]
 // dark felt behind the open joints, seen for a moment before the panels close over it
 for(const [a,b,z0,z1] of [[C.C[1].s0,r0+g1,16.1,41.3],[r0+g1,b0,16.1,72.3],[r0+g1,b0,72.3,top]]){const m=ceil((b-a)/6.2),n=round((z1-z0)/3.5);for(let j=0;j<n;j++)for(let i=0;i<m;i++){const p=z0+(z1-z0)*j/n,h=(z1-z0)/n;k.piece({birth:T(late(p,a)+.01),style:'show'},()=>{k.mat('flat',SLOT);along(k,C,breaks(C,a+(b-a)*i/m,a+(b-a)*(i+1)/m,7,.5),p,[[-.07,0],[-.07,h]],{caps:false})})}}
 k.piece({birth:T(6.87),style:'show'},()=>{k.mat('panel',INNER);const q=breaks(C,r0+g1,b0,12,.5);k.one(()=>{for(let i=0;i<q.length-1;i++){const A=C.node(q[i]),B=C.node(q[i+1]),f=(N,z)=>[N.x-N.m[0]*.15,N.y-N.m[1]*.15,z];k.face([f(B,ROOF),f(A,ROOF),f(A,top),f(B,top)])}})})
 const rows=(Z,s0,s1,o={})=>{for(let i=0;i<Z.length-1;i++)if(!o.skip?.(Z[i],Z[i+1]))tile(s0,s1,Z[i],Z[i+1],o.lag)}
 // grey corner below the glass on the temple side
 {const E=[24.5,...LOWER.filter(z=>z>24.5&&z<41),41.4],a=C.C[1].s0,b=r0+g1;for(let i=0;i<5;i++)rows(E,a+(b-a)*i/5,a+(b-a)*(i+1)/5)
  // plain cream render under it, down to the yard
  for(const [c,d,z0,z1] of [[0,.5,16.1,20.3],[.5,1,16.1,20.3],[0,.5,20.3,24.48],[.5,1,20.3,24.48]])k.piece({birth:T(late(z0)+.02*c)},()=>{k.mat('stucco','#cdc6b2');along(k,C,breaks(C,mix(a,b,c),mix(a,b,d),9,.45),z0,[[-.07,0],[-.025,0],[-.025,z1-z0],[-.07,z1-z0]],{soft:.9})})}
 // First wall. Its windows sit in three columns under the bay, with two louvred panels over each.
 const X=[g1,6.9,8.9,10.55,12.2,13.85,15.5,17.5,19.13,20.77,22.4,24.04,26.04].map(d=>r0+d),mid=[1,6,11],cornerOn=(Z,a,n)=>{const b=q0+1.55;for(let i=0;i<n;i++)rows(Z,a+(b-a)*i/n,a+(b-a)*(i+1)/n)}
 for(let i=0;i<X.length-1;i++){const w=mid.indexOf(i);rows(LOWER,X[i],X[i+1],w<0?{}:{skip:(a,b)=>a>63&&b<68||R.slice(w===1?0:1,8).some(q=>abs(q[0]-a)<.01)})
  if(w>=0){for(const [a,b] of R.slice(w===1?0:1,8))opening(k,C,X[i],X[i+1],a,b,2,T(late(a,X[i])+.003),r)
   for(const [a,b] of [[63.35,65.45],[65.45,67.55]])at(X[i],()=>k.piece({birth:T(late(a,X[i])+.003)},()=>{k.mat('panel','#c6c8c6');grille(k,.03,a+.03,1.94,b-a-.06,{y:-.03,deep:.08,pitch:.12,stile:.05})}))}}
 cornerOn(LOWER,X[12],6);for(const [a,b] of [[g1,7.25],[7.25,8.6]])rows(UPPER,r0+a,r0+b);cornerOn(UPPER,r0+26.6,5)
 // Second wall: plain columns, two columns of small louvred squares between fins, and the ribbon
 const SQ=[[1.55,3.16],[18.8,20.5]],PL=[[3.16,OPEN[0]],[OPEN[1],15.76],[15.76,17.23],[17.23,18.8],[20.5,22.2],[22.2,23.56],[23.56,25.13]]
 for(const [a,b] of PL)for(const Z of [LOWER,UPPER])rows(Z,q0+a,q0+b)
 const small=[...R.slice(1,8).map(q=>q),[65.9,67.45],[70.3,71.85],...R.slice(8,27).map(([,b],n)=>[b-(n===18?2.1:1.55),b])]
 for(const [a,b] of SQ){let z=36.1;rows([16.1,19.6,23.1,26.6,30.2,33.1,36.1],q0+a,q0+b);for(const [c,d] of small){tile(q0+a,q0+b,z,c);z=d;at(q0+a,()=>k.piece({birth:T(late(c,q0+a)+.003)},()=>{const w=b-a;k.mat('panel','#a39d92');k.box(.06,-.012,c+.02,w-.06,.05,d-.02,'k');k.fine(()=>{k.mat('panel','#8f897e');for(let q=c+.1;q<d-.08;q+=.12)k.box(.1,-.026,q,w-.1,-.012,q+.045,'klr')},.5)}))}tile(q0+a,q0+b,z,144);tile(q0+a,q0+b,144,top)}
 const N=6,W=(OPEN[1]-OPEN[0])/N;for(let i=0;i<N;i++){const a=q0+OPEN[0]+W*i,b=a+W;rows([16.1,19.6,23.1,26.6,30.2,32.6,34.7,36.1],a,b);let z=36.1
  for(const [c,d] of [...R.slice(1,8),[63.4,67.7],[69.4,72.3],...R.slice(8)]){if(c-z>.05)tile(a,b,z,c,c>72.4||c<63?.02:0);z=d
   if(c>62&&d<72.4)at(a,()=>k.piece({birth:T(late(c,a)+.003)},()=>{k.mat('panel',c>69?'#b9bcbc':'#cbcecd');grille(k,.03,c+.03,W-.06,d-c-.06,{y:-.02,deep:.08,pitch:c>69?.14:.3,stile:.04})}))
   else opening(k,C,a,b,c,d,1,T(c<72?late(c,a)+.012:max(late(c,a)+.004,6.712+(c-73)*.0021+.0009*i)),r,c>62&&(i===1||i===4))}
  tile(a,b,144,top)}
 // thin dark fins run up the whole wall on both sides of the squares and between the windows
 for(const [d,z0,z1] of [...[1.55,3.16,...Array.from({length:N+1},(_,i)=>OPEN[0]+W*i),18.8,20.5].map(d=>[d,36.1,top-.05]),[22.2,72.3,143.98]])for(let a=z0,n=ceil((z1-z0)/10.5),i=0;i<n;i++){const b=z0+(z1-z0)*(i+1)/n;const lo=a;a=b;at(q0+d,()=>k.piece({birth:T(late(lo,q0+d)+.03)},()=>{k.mat('panel',NIB);k.box(-.035,-.17,lo+.004,.035,-.001,b-.004,'k')}))}
 // The dark bay, begun before the panels round it (glass up to 94 m on 3 September 2007): glass in front of a closed wall with bent ends, a pale fin twice to a storey on its flat part, a sloping tray underneath
 {const A=C.at(r0+8.6),B=C.at(r0+26.6),z0=72.1,z1=top-.12,n=42,h=(z1-z0)/n,out=.82;k.side(A.x,A.y,B.x,B.y,0,L=>{const e=1.3,V=[[0,0],[.42,-.56],[e,-out],...Array.from({length:10},(_,i)=>[e+(L-2*e)*(i+1)/10,-out]),[L-.42,-.56],[L,0]],m=V.length-1
  for(let i=0;i<m;i++){const [a,b]=[V[i],V[i+1]],d=i===0||i===m-1?.03:.07,f=(p,o,z)=>[p[0],min(-.012,p[1]-(p[1]<0?o:0)),z];k.piece({birth:T(6.49+.0008*i)},()=>{k.mat('panel','#a3a8ab');k.face([[a[0],-.012,69.5],[b[0],-.012,69.5],f(b,d,z0-.17),f(a,d,z0-.17)]);k.face([f(a,d,z0-.17),f(b,d,z0-.17),f(b,d,z0),f(a,d,z0)]);k.face([f(a,d,z0),f(b,d,z0),[b[0],0,z0],[a[0],0,z0]])})}
  for(let j=0;j<n;j++){const a=z0+h*j,b=a+h,p=a<94?6.51+(a-z0)*.0043:late(a,r0+17)+.012;for(const [q,list] of [[0,[0,1]],[1,[2,3,4]],[2,[5,6,7,8]],[3,[9,10,11]],[4,[12,13]]])k.piece({birth:T(p+.0012*q)},()=>{
    for(const i of list){if(!V[i+1])continue;const u=i*1.47,v=j*1.2;k.side(V[i][0],V[i][1],V[i+1][0],V[i+1][1],0,w=>{k.face([[.01,0,a+.01],[w-.01,0,a+.01],[w-.01,0,b-.01],[.01,0,b-.01]],{batch:k.glassB,mat:GL.spandrel,tint:q%4?['#4b8580','#467d79','#518c86'][(r()*3)|0]:'#5c9a96',seed:.37,uv:[[u+.01,v+.01],[u+1.46,v+.01],[u+1.46,v+1.19],[u+.01,v+1.19]]});k.mat('flat',GASKET);k.face([[0,.05,a],[w,.05,a],[w,.05,b],[0,.05,b]])
      if(q%4){k.mat('panel','#ced3d2');k.box(0,-.19,a-.055,w,.01,a+.055,'k')}else k.fine(()=>{k.mat('panel',SILVER);k.box(0,-.02,a-.025,w,.02,a+.025,'klr')})
      if(i===2||i===0||i===12)k.use('panel',SILVER,()=>k.box(-.025,-.03,a,.025,.03,b,'kbt'))})}})}
  k.piece({birth:T(6.9)},()=>{k.mat('panel','#a7acac');k.prism([...V.map(([x,y])=>[x,y&&y-.05]),[L,.02],[0,.02]],z1,z1+.08)})})}
 // The rounded bay on the glass of the left volume and the white louvres over it
 {const P=[[23.42,.02],[23.5,-.55],[23.85,-1],[24.4,-1.28],[25.15,-1.36],[26.15,-1.36],[27.15,-1.36],[27.9,-1.28],[28.45,-1],[28.8,-.55],[28.88,.02]],z0=31.5,z1=64.5,n=19,h=(z1-z0)/n;at(q0+2,()=>{const V=P.map(([d,y])=>[d-2,y])
  for(let j=0;j<n;j++)for(let i=0;i<V.length-1;i++){const [a,b]=[V[i],V[i+1]],z=z0+h*j;k.side(a[0],a[1],b[0],b[1],0,w=>k.piece({birth:T(late(z,q0+23)+.014+.0004*i)},()=>{const u=(i+j*3%7)*1.47,v=j*2;k.face([[.012,0,z+.03],[w-.012,0,z+.03],[w-.012,0,z+h],[.012,0,z+h]],{batch:k.glassB,mat:GL.tower,tint:TINT.rear[(i+j)%3],seed:.37,uv:[[u+.01,v+.01],[u+1.46,v+.01],[u+1.46,v+1.98],[u+.01,v+1.98]]})
    k.fine(()=>{k.mat('panel',SILVER);k.box(-.01,-.06,z-.03,w+.01,.02,z+.03,'klr');k.box(-.022,-.05,z+.03,.022,.02,z+h-.03,'kbt')});k.mat('flat',GASKET);k.face([[0,.12,z],[w,.12,z],[w,.12,z+h],[0,.12,z+h]])}))}
  k.piece({birth:T(6.892)},()=>{k.mat('panel','#aeb2b2');k.prism(V.map(([x,y])=>[x,min(.02,y-.05)]),z1-.03,z1+.12,{top:true,bottom:true})});k.piece({birth:T(6.628)},()=>{k.mat('panel','#9fa3a4');k.prism(V.map(([x,y])=>[x,min(.02,y-.05)]),z0-.18,z0+.02,{top:true,bottom:true})})
  for(let i=0;i<4;i++)k.piece({birth:T(6.9+.002*i)},()=>{k.mat('panel','#dcdedb');k.box(22.5+i*1.45+.02,-.3,z1+.02-.9*(i===3),23.95+i*1.45-.02,-.27,67.6,'k');grille(k,22.5+i*1.45+.02,z1+.02,1.41,3.05,{y:-.34,deep:.06,pitch:.17,stile:.05})})})}
 // The hospital's arms a second time, over the ribbon windows
 at(q0+9.6,()=>k.piece({birth:T(6.93)},()=>{const e=crest(ctx.signs),w=4.85,x=-w/2,z=140.1,h=5,q=([a,b])=>[x+a*w/755,z+(823-b)*h/823],P=[[84,14],[672,14],[646,184],[628,500],[720,565],[742,668],[600,775],[378,812],[156,775],[14,668],[36,565],[128,500],[110,184]].map(q).reverse();k.mat('panel','#dfe0dc');k.box(-1.2,-.26,z+1.6,-1.1,0,z+3.6,'k');k.box(1.1,-.26,z+1.6,1.2,0,z+3.6,'k')
  const c=P.reduce((o,p)=>[o[0]+p[0]/P.length,o[1]+p[1]/P.length],[0,0]);P.forEach((p,i)=>{const n=P[(i+1)%P.length];k.face([[c[0],-.33,c[1]],[p[0],-.33,p[1]],[n[0],-.33,n[1]]]);k.face([[p[0],-.33,p[1]],[p[0],-.24,p[1]],[n[0],-.24,n[1]],[n[0],-.33,n[1]]])})
  k.sign(e,x,z,w,h,{y:-.335,depth:.05,edge:'#d9dad6',glow:.22})}))
 const b=coated(engine,k.build(engine,{probe:false}));b.uniforms.uCentre.value.set(-22,9,0,0);return b
}
// A window between two plan positions: n lights with a slim frame, the glass well back between the panels.
function opening(k,C,s0,s1,z0,z1,n,birth,r,sash=n>1){
 const A=C.at(s0),B=C.at(s1);k.side(A.x,A.y,B.x,B.y,0,L=>k.piece({birth},()=>{const w=L/n,i0=(s0*7.3+z0*3.1)|0
  for(let i=0;i<n;i++){const u=(i0+i)*1.47,v=((z0/3.51)|0)*4,t=TINT.rear[(r()*3)|0],m=z0+(z1-z0)*(n>1?.5:.42),out=sash&&z1-z0<1.6&&(i0*7+i*5)%9===2?.2+.1*(i0%2):0,x0=w*i+.03,x1=w*i+w-.03,zg=out?m:z0+.03
   const lite=(y0,a,y1,b)=>{const e=q=>v+.01+1.97*(q-z0)/(z1-z0);k.face([[x0,y0,a],[x1,y0,a],[x1,y1,b],[x0,y1,b]],{batch:k.glassB,mat:GL.tower,tint:t,seed:.37,uv:[[u+.01,e(a)],[u+1.46,e(a)],[u+1.46,e(b)],[u+.01,e(b)]]})};lite(.035,zg,.035,z1-.03)
   // a leaf pushed out at its foot, the dark room behind it
   if(out){k.use('flat','#1b2022',()=>k.face([[x0,.05,z0+.03],[x1,.05,z0+.03],[x1,.05,m],[x0,.05,m]]));lite(-out,z0+.09,-.012,m-.03);k.use('panel','#8b9293',()=>{k.box(x0,-out-.02,z0+.05,x1,-out+.03,z0+.1,'');for(const x of [x0,x1-.035])for(const d of [0,.03]){const f=[[x,-out-.008+d,z0+.08],[x+.035,-out-.008+d,z0+.08],[x+.035,-.016+d,m-.02],[x,-.016+d,m-.02]];k.face(d?f.reverse():f)}k.use('panel',INNER,()=>k.face([[x1,-out+.012,z0+.09],[x0,-out+.012,z0+.09],[x0,.0,m-.03],[x1,.0,m-.03]]))})}
   k.fine(()=>{k.mat('panel','#8b9293');const x=w*i,f=.035;k.box(x+.012,.0,z0+.012,x+w-.012,.05,z0+f+.012,'k');k.box(x+.012,.0,z1-f-.012,x+w-.012,.05,z1-.012,'k');k.box(x+.012,.0,z0+f,x+.012+f,.05,z1-f,'kbt');k.box(x+w-.012-f,.0,z0+f,x+w-.012,.05,z1-f,'kbt')
    if(sash&&!out){const q=m;k.box(x+.05,-.004,q-.022,x+w-.05,.05,q+.022,'k');k.box(x+.05,.004,z0+.06,x+.085,.05,q,'kbt');k.box(x+w-.085,.004,z0+.06,x+w-.05,.05,q,'kbt')}})}}))
}

// ---- Roof and crown
function crown(ctx,F){
 const k=kit(ctx,'tower crown',37,'drop',WASHED),T=turns(CROWNED,MOVE.crown.spread),Z=ROOF,C=curve(CROWN),rich=ctx.detail>=.6
 const slab=outline(curve(inset(PLAN,.2)),.9)
 inUV(k,()=>{const S=SHAFTS[1],P=plug(S)
  k.piece({birth:T(6.31),style:'show'},()=>{k.mat('concrete','#8c8b84');for(const q of around(slab.map(toUV),S))k.prism(q,Z,Z+.12,{top:true,bottom:true})})
  k.piece({birth:T(S[2]+.026),style:'grow'},()=>{k.mat('concrete','#8c8b84');k.prism(P,Z,Z+.12,{top:true})})})
 k.piece({birth:T(6.33),style:'grow'},()=>{const D=curve(inset(PLAN,.2));k.mat('concrete','#97958c');along(k,D,breaks(D,0,D.L,4,.8),Z+.12,[[0,0],[0,.42],[-.28,.42],[-.28,0]],{caps:false})})
 const z=Z+.12,put=(p,fn,style='drop')=>k.piece({birth:T(p),style},fn)
 // Along the street front runs the track of the cleaning cradles: an inner rail on posts, tied to the parapet every 1.85 m over a strip of sand-coloured tiles (survey pictures of about 2015)
 {const E=curve(inset(PLAN,.46)),D=curve(inset(PLAN,2.35)),R=[];for(const i of [5,6,7,8]){const e=E.C[i],d=D.C[i],n=round((e.s2-e.s1)/1.85),both=(t,a,b)=>[mix(e[a],e[b],t),mix(d[a],d[b],t)];if(e.r)R.push(both(.2,'s0','s1'),both(.8,'s0','s1'));for(let j=0;j<n;j++)R.push(both((j+.5)/n,'s1','s2'))}
  const a=E.C[5].s1+.3,b=E.C[9].s0-.3,d0=D.C[5].s1+.3,d1=D.C[9].s0-.3,m=8,top=TOP-.32;for(let i=0;i<m;i++)put(6.74+.001*i,()=>{const f=(s,e)=>[mix(s,e,i/m),mix(s,e,(i+1)/m)],[a0,a1]=f(a,b),[e0,e1]=f(d0,d1);k.mat('concrete','#b0a487');along(k,D,breaks(D,e0,e1,6,.5),z,[[1.88,.03],[0,.03],[-.02,.0]],{caps:false})
   k.mat('steel','#a9aca6');along(k,D,breaks(D,e0,e1,6,.45),top,[[-.06,-.16],[.06,-.16],[.06,0],[-.06,0],[-.06,-.16]],{caps:false})},'show')
  R.forEach(([s,e],i)=>put(6.748+.0004*i,()=>{const A=E.at(s),B=D.at(e);k.mat('steel','#b4b6af');reach(k,[A.x,A.y],[B.x,B.y],top,L=>{k.box(-.06,-.05,-.13,L-.06,.05,-.01,'');k.box(L-.05,-.05,z-top,L+.05,.05,-.16,'tb');k.fine(()=>k.box(L-.16,-.13,z-top,L+.16,.13,z-top+.064))})}))
  for(const i of [3,9,16,22,27]){const [s,e]=R[min(i,R.length-1)],A=E.at(s),B=D.at(e);outlet(k,mix(A.x,B.x,.45),mix(A.y,B.y,.45),z+.03,{birth:T(6.76)})}}
 // clad plant room with panel joints, louvres, a door and a real roof edge
 const block=(p,u0,v0,u1,v1,h,colour,o={})=>put(p,()=>{
  k.mat('panel',colour);k.box(u0,v0,z,u1,v1,z+h,'bt');k.mat('alu','#8f9796');for(const q of [.34,.68])k.box(u0-.012,v0-.012,z+h*q-.012,u1+.012,v1+.012,z+h*q+.012,'tb')
  k.mat('panel',o.roof||'#9da3a0');k.box(u0-.12,v0-.12,z+h-.02,u1+.12,v1+.12,z+h+.22);k.mat('gravel',o.top||'#83817a');k.face([[u0+.1,v0+.1,z+h+.228],[u1-.1,v0+.1,z+h+.228],[u1-.1,v1-.1,z+h+.228],[u0+.1,v1-.1,z+h+.228]])
  k.mat('alu','#70797a');if(!o.blind)for(let u=u0+1;u<u1-2;u+=2.7){k.louvre(u,z+h*.4,1.9,h*.45,{y:v0-.055,pitch:.13});k.frame(u+1.9,v1,0,180,()=>k.louvre(0,z+h*.4,1.9,h*.45,{y:-.055,pitch:.13}))}
  if(o.door)k.use('paint','#5f6b6a',()=>{k.box(u1+.0,v0+1,z,u1+.05,v0+2,z+2.1,'lb');k.box(u1+.05,v0+1.82,z+1,u1+.1,v0+1.88,z+1.12)})})
 inUV(k,()=>{
  // walkways of pavers between the plant
  put(6.745,()=>{k.mat('paver','#a19c90');for(const [a,b,c,d] of [[1,2.4,24,3.3],[-3.6,10,30,11],[27.4,3,28.4,21]])k.box(a,b,z,c,d,z+.05)},'show')
  block(6.775,8.4,12.4,17.8,18.2,3.3,'#b7bab4',{door:1});block(6.78,-.4,13.6,5.4,20.4,2.8,'#b7bab4',{door:1});block(6.765,21.4,12.6,27.3,18.6,4.3,'#dad8ce',{top:'#d6d1c0',blind:1})
  // three cooling towers side by side in the open strip behind the street front, their louvres toward the road, joined by two lagged mains
  for(let i=0;i<3;i++)coolingTower(k,[14.3,8.6,2.9][i],[5.95,6.18,6.5][i],z,{kind:'square',w:5.1,d:5.1,h:3.5,deg:90,colour:['#d3d5cf','#cfd2cc','#d5d6ce'][i],birth:T(6.785+i*.009)})
  pipeRack(k,[[18.1,3.1],[18.1,9.45],[1,9.75]],{z,n:2,r:.17,h:.55,step:2.9,colours:['#6e8a86','#8d9a94'],lag:1,valves:2,down:[true,true],birth:T(6.812)})
  cableTray(k,[[18.6,9.7],[-3.2,10.1],[-3.2,13.2]],{z,w:.45,up:.32,n:6,step:2.4,birth:T(6.814)})
  // low shed with a grey roof beside them
  put(6.77,()=>{const [u0,v0,u1,v1]=[18.6,3.6,24.1,8.2];k.mat('panel','#c4c7c4');k.box(u0,v0,z,u1,v1,z+2.7,'bt');k.mat('panel','#a4abb4');k.face([[u0-.25,v0-.25,z+2.68],[u1+.25,v0-.25,z+2.68],[u1+.25,v1+.25,z+3.25],[u0-.25,v1+.25,z+3.25]]);k.mat('panel','#8f979e');k.box(u0-.25,v0-.27,z+2.5,u1+.25,v0-.21,z+2.72);k.face([[u0,v1,z+2.7],[u0,v0,z+2.7],[u0,v1,z+3.2]]);k.face([[u1,v0,z+2.7],[u1,v1,z+2.7],[u1,v1,z+3.2]]);k.face([[u1,v1,z+2.7],[u0,v1,z+2.7],[u0,v1,z+3.2],[u1,v1,z+3.2]]);k.mat('alu','#70797a');for(let u=u0+.4;u<u1-1.4;u+=1.7)k.louvre(u,z+.7,1.4,1.3,{y:v0-.055,pitch:.12})})
  // air handling units with their ducts, exhaust fans, cowls and pipes over the roof of the left wing
  airUnit(k,-1.1,12.35,z,{w:4.4,d:1.7,h:1.85,birth:T(6.79)});airUnit(k,11.9,20.35,z,{w:4.4,d:1.7,h:1.8,deg:180,birth:T(6.791)});airUnit(k,20.3,20.4,z,{w:5,d:1.7,h:1.9,birth:T(6.792)})
  for(const [u,v,o] of [[6.7,19.3,'up'],[6.7,16.9,'side']])fanBox(k,u,v,z,{r:.52,out:o,deg:o==='up'?0:90,birth:T(6.793)})
  duct(k,[[2,11.3],[7,11.3],[7,14.6]],{z,w:.75,h:.5,leg:.4,ends:['cap','down'],birth:T(6.794)});roundDuct(k,[[18.7,13.6],[18.7,18.9],[23.6,18.9]],{z,r:.24,leg:.45,down:[true,true],birth:T(6.795)})
  duct(k,[[8.6,18.9],[17.6,18.9]],{z,w:.6,h:.42,leg:1.1,ends:['down','down'],birth:T(6.796)})
  for(const [u,v,q] of [[19.7,15.4,'mushroom'],[19.7,16.6,'hood'],[28.4,13.4,'mushroom'],[28.4,15.2,'hood'],[-3.4,15.8,'mushroom'],[-3.4,17.4,'mushroom']])cowl(k,u,v,z,{kind:q,r:q==='hood'?.3:.2,h:.8,birth:T(6.797)})
  for(const [u,v,f] of [[6.2,12.9,0],[27.9,17.6,90],[13.4,19.2,180]])gooseneck(k,u,v,z,{r:.06,h:.75,deg:f,birth:T(6.798)})
  pipeRack(k,[[-3.8,21.1],[7.4,21.1],[8,20.2]],{z,n:3,r:.07,h:.3,step:2.6,down:[true,true],birth:T(6.799)})
  // lattice mast and a pair of white vents with bent heads, seen from the hill in 2009
  put(6.8,()=>{k.mat('steel','#7f8688');const u=11.6,v=20.6,h=RING0-z-.1;for(const x of [-.6,.6])for(const y of [-.6,.6])k.box(u+x-.05,v+y-.05,z,u+x+.05,v+y+.05,z+h,'tb');for(let i=0;i<4;i++){const a=z+h*i/4,b=z+h*(i+1)/4,P=[[-.6,-.6],[.6,-.6],[.6,.6],[-.6,.6]];P.forEach((p,q)=>{const e=P[(q+1)%4];k.tube([[u+p[0],v+p[1],a],[u+e[0],v+e[1],b]],.028,4);k.tube([[u+e[0],v+e[1],a],[u+p[0],v+p[1],b]],.028,4)})}
   k.mat('panel','#d9dad5');for(const x of [0,.62])k.tube([[1+x,20.9,z],[1+x,20.9,z+4],[1+x+(x?.35:-.35),20.9,z+4.35],[1+x+(x?.62:-.62),20.9,z+4.1]],.2,10)})
 })
 // Lift house of pale concrete up to the ring, sand-coloured sectional tanks beside it, a white shed and the green pumps in the open corner
 put(6.76,()=>{const [x0,y0,x1,y1]=[-23.8,-3.4,-17.4,2.4],h=150.1-z;k.mat('concrete','#c9c6ba');k.box(x0,y0,z,x1,y1,z+h);k.mat('concrete','#bdbab0');k.box(x0-.1,y0-.1,z+h-.32,x1+.1,y1+.1,z+h+.02);k.mat('gravel','#cbc6b6');k.face([[x0+.1,y0+.1,z+h+.03],[x1-.1,y0+.1,z+h+.03],[x1-.1,y1-.1,z+h+.03],[x0+.1,y1-.1,z+h+.03]]);k.mat('alu','#8b9190');k.frame(x1,y1,0,180,()=>{k.louvre(.8,z+3.6,1.7,1.5,{y:-.055,pitch:.12});k.use('paint','#5f6b6a',()=>k.box(3.4,-.04,z,4.4,0,z+2.1,'kb'));k.louvre(4.9,z+.9,1,1.1,{y:-.055,pitch:.12})})
  k.mat('alu','#a9afad');k.tube([[x0+1.2,y1-1.3,z+h],[x0+1.2,y1-1.3,z+h+4.6]],.035,5);k.tube([[x0+1.2,y1-1.3,z+h+3.3],[x0+1.9,y1-1.3,z+h+3.3]],.02,4);k.tube([[x0+1.2,y1-1.3,z+h+3.9],[x0+.6,y1-1.3,z+h+3.9]],.02,4);k.tube([[x1-1.4,y1-.8,z+h],[x1-1.4,y1-.8,z+h+1.2]],.07,6)})
 {const h=150.1;ladder(k,-21.9,2.4,z,h,{off:.24,over:1,hoops:true,deg:180,birth:T(6.764)});aerial(k,-20.6,-1.2,h+.03,{kind:'rod',h:4.4,n:3,birth:T(6.772)});hatch(k,-18.6,1.1,h+.03,{w:1,d:.8,birth:T(6.771)});k.frame(-17.4,2.4,0,180,()=>{tubeLamp(k,3.9,-.05,z+2.4,{l:.7,birth:T(6.768)});switchBox(k,2.9,z+1.1,{birth:T(6.768)})})}
 // Sectional water tanks: panels of 1.22 m pressed to a shallow point, bolted flange to flange, on steel bearers
 const pressed=(L,H,n,m,d=.055)=>{const w=L/n,h=H/m;for(let i=0;i<n;i++)for(let j=0;j<m;j++){const g=.035,P=[[w*i+g,0,h*j+g],[w*(i+1)-g,0,h*j+g],[w*(i+1)-g,0,h*(j+1)-g],[w*i+g,0,h*(j+1)-g]],c=[w*(i+.5),-d,h*(j+.5)];P.forEach((p,q)=>k.face([p,P[(q+1)%4],c]))}}
 for(let i=0;i<6;i++)put(6.77+i*.003,()=>{const x=-16.7+i*2.72,w=2.5,y0=-3.3,y1=1.5,h=3.66,b=z+.5;k.mat('steel','#7e8583');for(const y of [y0+.2,y0+2.3,y1-.4])k.box(x-.05,y,z,x+w+.05,y+.2,b);k.mat('panel',i%3?'#c4bba3':'#bfb59b');k.box(x+.01,y0+.01,b,x+w-.01,y1-.01,b+h-.01)
  k.fine(()=>{k.frame(x,y0,b,0,()=>pressed(w,h,2,3));k.frame(x+w,y1,b,180,()=>pressed(w,h,2,3));for(const [q,o,f] of [[x+w,y0,90],[x,y1,-90]])if(q===x?i===0:i===5)k.frame(q,o,b,f,()=>pressed(y1-y0,h,4,3));k.use('panel','#cdc5b0',()=>{for(let e=0;e<2;e++)for(let j=0;j<4;j++){const X=x+e*w/2+.03,Y=y0+j*1.2+.03,W=w/2-.06,c=[X+W/2,Y+.57,b+h+.05],P=[[X,Y,b+h],[X+W,Y,b+h],[X+W,Y+1.14,b+h],[X,Y+1.14,b+h]];P.forEach((p,q)=>k.face([p,P[(q+1)%4],c]))}})
   k.mat('panel','#aea58d');for(const q of [0,1.22,2.44,3.66])k.box(x-.045,y0-.045,b+q-.02,x+w+.045,y1+.045,b+q+.02,q>3?'b':'');for(const y of [y0,y0+1.2,y0+2.4,y0+3.6,y1])k.box(x-.045,y-.02,b,x+w+.045,y+.02,b+h+.04,'b');k.box(x+w/2-.02,y0-.045,b,x+w/2+.02,y1+.045,b+h+.04,'b')})
  k.mat('panel','#aea58d');k.cylinder(x+w/2,y1-1,b+h,b+h+.14,.35,.35,12);k.mat('iron','#5e6664');k.tube([[x+w/2,y1,b+.35],[x+w/2,y1+.5,b+.35],[x+w/2,y1+.5,z+.12]],.06,7)
  if(i<5)k.tube([[x+w*.8,y0-.18,b+.3],[x+w*.8+2.72,y0-.18,b+.3]],.05,6);k.tube([[x+w*.3,y1-.6,b+h],[x+w*.3,y1-.6,b+h+.35],[x+w*.3+.22,y1-.6,b+h+.35],[x+w*.3+.22,y1-.6,b+h+.2]],.04,6)})
 ladder(k,-15.45,1.5,z,z+4.16,{off:.2,over:1,deg:180,birth:T(6.79)});pipeRack(k,[[-16.4,2.6],[-1.6,2.6]],{z,n:3,r:.08,h:.32,step:2.7,colours:['#9aa09d','#5f8a72','#a8aca6'],down:[true,true],birth:T(6.792)})
 block(6.782,-14.3,-13.5,-8.3,-9.6,2.7,'#d9dad6',{roof:'#c9cbc8',top:'#d2d2cc'})
 put(6.788,()=>{k.mat('paint','#23875a');for(let i=0;i<4;i++){const y=-12.6+i*.95;k.tube([[-20.4+i*.55,y+.4,z+.75],[-15.2,y+.4,z+.75],[-14.95,y+.4,z+.55],[-14.9,y+.4,z]],.17,8);k.tube([[-20.4+i*.55,y+.4,z+.75],[-20.6+i*.55,y+.4,z+.55],[-20.65+i*.55,y+.4,z]],.17,8)}for(const x of [-18.6,-16.6]){k.tube([[x,-12.6,z+1.35],[x,-8.9,z+1.35]],.2,8);for(let i=0;i<4;i++){k.tube([[x,-12.2+i*.95,z+.75],[x,-12.2+i*.95,z+1.35]],.13,7);k.lathe([[.001,.85],[.24,.87],[.24,1],[.001,1.02]],x+.6,-12.2+i*.95,z-.02,10)}}
  for(let i=0;i<3;i++){k.mat('concrete','#9a968c');k.box(-19.9+i*2,-9.4,z,-18.6+i*2,-8.6,z+.18);k.mat('paint','#1f7d52');k.tube([[-19.7+i*2,-9,z+.55],[-19+i*2,-9,z+.55]],.26,10);k.mat('iron','#3f5a4d');k.cylinder(-18.85+i*2,-9,z+.3,z+.95,.2,.2,10)}})
 // Slim posts carry the ring behind the street front, thick dark round ones on the hill side and at the end toward Shan Kwong Road
 const c=C.C,{r0,q0}=hill(C),P=(s,o,z)=>{const q=C.at(s);return [q.x+q.n[0]*o,q.y+q.n[1]*o,z]},z0=Z+.1,post=(s,o=-.5,r=.085)=>k.piece({birth:T(6.795+abs(s-c[4].s1)/C.L*.02),style:'grow'},()=>{k.mat('paint','#2f3638');if(r<.2)k.tube([P(s,o,z0),P(s,o,RING0+.02)],r,7);else{const [x,y]=P(s,o,0);k.cylinder(x,y,z0,RING0+.3,r,r,16,{caps:false})}k.box(...(q=>[q[0]-r-.12,q[1]-r-.12,z0,q[0]+r+.12,q[1]+r+.12,z0+.06])(P(s,o,0)))})
 for(const s of [2.6,8.4,13.8,21.6,27.9])post(c[4].s1+s) // read from the 2008 photograph
 for(const d of [2.6,7])post(c[5].s1+d)
 for(const d of [5.2,11.6,18,24.4,30.8,35.4])post(q0+d,-.72,.3);for(const d of [2.7,9.1,15.5,21.9])post(r0+d,-.72,.3);for(const d of [2.6,7.6])post(c[3].s1+d,-.72,.3)
 // Over the whole length of the ring lies an open grid of beams: two run along, others across every 2.85 m (survey picture of about 2015)
 const bar=(a,b,h=.34,w=.22,top=RING0+.62)=>reach(k,a,b,top,L=>{const t=.028;k.box(-w/4,-w/2,-t,L+w/4,w/2,0,'');k.box(-w/4,-w/2,-h,L+w/4,w/2,t-h,'');k.box(-w/4,-.011,t-h,L+w/4,.011,-t,'tb')
  if(rich)k.fine(()=>{for(const x of [.16,L-.16])k.box(x-.01,-w/2+.012,t-h,x+.01,w/2-.012,-t,'tb')},.8)}),Q=CROWN.map(p=>p.slice(0,2)),mid=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],lay=(p,a,b,...o)=>k.piece({birth:T(p)},()=>{k.mat('paint','#b9bebe');bar(a,b,...o)})
 const cut=(a,b,d)=>{const L=hypot(b[0]-a[0],b[1]-a[1]);return [mid(a,b,d/L),mid(a,b,1-d/L)]}
 for(const [i,t] of [1/3,2/3].entries()){const e=mid(Q[4],Q[3],t),m=mid(Q[5],Q[2],t),f=mid(Q[0],Q[1],t);for(const [a,b,p] of [[e,m,6.83],[f,m,6.812]]){const q=[mid(a,b,.35/hypot(b[0]-a[0],b[1]-a[1])),b];for(let j=0;j<3;j++)lay(p+.002*j+.001*i,mid(...q,j/3),mid(...q,(j+1)/3),.36,.24)}}
 lay(6.826,...cut(Q[5],Q[2],.4),.36,.26,RING0+.596)
 for(let i=0;i<9;i++){const x=.45-2.85*i,y1=3.68+(3.44-x)*.055-.35,y0=x<-20.7?-8.1+(x+20.7)/-5.3*13.4:-7.8;lay(6.814+.0014*i,[x,y0],[x,y1],.34,.22,RING0+.608)}
 for(let i=0;i<13;i++){const u=29.3-2.85*i,v0=u>26.88?8.96+(u-26.88)*2.82:9.3;lay(6.828+.0014*i,toXY(u,v0),toXY(u,22.25),.34,.22,RING0+.608)}
 for(const [a,b] of [[[-3.9,-7.6],[-8.1,-4.4]],[[2.6,-7.6],[-2.6,-4.4]],[[3,-4.1],[-2.4,-.4]]])lay(6.83,a,b,.2,.16,RING0+.5)
 for(const [x,y] of [[-10.95,-4.3],[-5.25,-4.3],[-5.25,2.6]])k.piece({birth:T(6.806),style:'grow'},()=>{k.mat('paint','#b9beb9');k.cylinder(x,y,z0,RING0+.3,.13,.13,10,{caps:false});k.box(x-.24,y-.24,z0,x+.24,y+.24,z0+.05)})
 // A pale plant enclosure with a rounded corner stands under it
 const E=curve([[-7.2,-7.1,0],[2.35,-7.1,2.5],[2.35,-3.95,0],[-7.2,-3.95,0]])
 k.piece({birth:T(6.775)},()=>{const h=3.2;k.mat('panel','#c3c5ca');along(k,E,breaks(E,0,E.L,2.7,.45),z,[[0,0],[0,h],[.06,h],[.06,h+.13],[-.2,h+.13]],{caps:false});k.mat('gravel','#83817a');k.prism(outline(E,.6),z,z+h+.08,{sides:false,top:true})
  k.mat('alu','#8f9796');for(const q of [.34,.68])along(k,E,breaks(E,0,E.L,5,.6),z+h*q,[[.0,-.012],[.012,-.012],[.012,.012],[0,.012]],{caps:false})
  k.mat('alu','#70797a');for(const x of [-6.4,-3.7])k.louvre(x,z+1.2,2,1.5,{y:-7.155,pitch:.13})})
 // The ring: a glazed band between metal lips over a deep soffit, one panel after another round the roof, first over the temple side. No more than
 // four or five are on their way at a time, so that no row of them waits in the air
 const cuts=[0];for(const q of c){for(const [a,b,d] of [[q.s0,q.s1,.8],[q.s1,q.s2,1.5]]){if(b-a<.05)continue;const n=max(1,round((b-a)/d));for(let i=1;i<=n;i++)cuts.push(a+(b-a)*i/n)}}
 for(let i=0;i<cuts.length-1;i++){const a=cuts[i],b=cuts[i+1],go=(a-c[5].s0+C.L*2)%C.L/C.L;k.piece({birth:T(6.863+go*.077),style:'drop'},()=>{
  k.mat('panel','#bab5aa');along(k,C,[a,b],RING0,[[-1.05,.16],[-1.05,0],[.03,0],[.03,.1],[-.02,.11]],{caps:false});k.mat('panel','#cdd0ce');along(k,C,[a,b],RING1,[[-.02,-.12],[.03,-.11],[.03,0],[-1.05,-.1],[-1.05,-.35]],{caps:false})
  k.mat('panel','#b4b8b5');along(k,C,[a,b],RING0,[[-1.03,1.45],[-1.03,.12]],{caps:false})
  const A=C.node(a),B=C.node(b),w=b-a,pt=(N,s,z,o)=>[N.x+(s)*(B.x-A.x)/w+N.m[0]*o,N.y+(s)*(B.y-A.y)/w+N.m[1]*o,z],g=.012
  k.face([pt(A,g,RING0+.09,0),pt(B,-g,RING0+.09,0),pt(B,-g,RING1-.1,0),pt(A,g,RING1-.1,0)],{batch:k.glassB,mat:GL.spandrel,tint:TINT.band,seed:.37,uv:[[i*1.47+.01,.01],[i*1.47+1.46,.01],[i*1.47+1.46,1.19],[i*1.47+.01,1.19]]})
  k.mat('flat',GASKET);k.face([pt(A,0,RING0+.09,-.16),pt(B,0,RING0+.09,-.16),pt(B,0,RING1-.1,-.16),pt(A,0,RING1-.1,-.16)])
  if(rich&&i%2===0)k.fine(()=>k.use('paint','#4d5557',()=>{const q=C.at(a);k.frame(q.x,q.y,RING0,atan2(q.n[1],q.n[0])*180/PI,()=>k.box(-1.03,-.03,-.09,.0,.03,0,'t'))}))})}
 // Trusses carry the overhanging ring from the roof of the enclosure and from the lift house, dark against its white soffit (photograph of 2008)
 {const zig=(A,B,n,out)=>{const V=[];for(let i=0;i<=n;i++){const t=i/n,x=mix(A[0],B[0],t),y=mix(A[1],B[1],t);V.push(i%2?[x+out[0],y+out[1],RING0+.02]:[x,y,z+3.28])}for(let i=0;i<n;i++)k.piece({birth:T(6.808+.0006*i),style:'grow'},()=>{k.mat('paint','#2f3638');k.tube([V[i],V[i+1]],.06,6);if(i%2)k.box(V[i][0]-.13,V[i][1]-.13,RING0-.03,V[i][0]+.13,V[i][1]+.13,RING0+.04,'t')})}
  zig([-7.1,-7,0],[.2,-7,0],8,[0,-.75]);zig([2.25,-5.4,0],[2.25,-4.1,0],2,[.45,0])}
 // Copper tape and short air rods run round the top of the ring; a joint in the capping at every second panel
 lightningTape(k,outline(curve(inset(CROWN,.55)),1.1),RING1-.05,{step:3,rods:7.5,rod:.7,closed:true,birth:T(6.945)})
 k.piece({birth:T(6.944),style:'show'},()=>k.fine(()=>k.use('flat','#5d6262',()=>{for(let i=0;i<cuts.length-1;i+=2){const q=C.at(cuts[i]);k.frame(q.x,q.y,RING1,atan2(q.n[1],q.n[0])*180/PI,()=>k.face([[-1.05,-.012,-.092],[.03,-.012,.006],[.03,.012,.006],[-1.05,.012,-.092]]))}})))
 // Aviation lights at the corners of the ring
 const red=[c[0].s0+1.5,c[2].s0+.8,c[3].s0+2.1,c[4].s0+1.9].map(s=>{const p=P(s,-.4,RING1);beacon(k,p[0],p[1],RING1-.06,{h:.42,led:true,birth:T(6.94),style:'pop'});return {at:[p[0],p[1],RING1+.34],colour:[1,.1,.05],power:0,radius:3,from:6.95}}) // no power: the lamp map lies at street level and would redden the pavement below
 return {built:coated(ctx.engine,k.build(ctx.engine,{probe:false})),red}
}
// The last beam, white with green ends and the hospital's flag, lowered onto the front of the roof steel.
function lastBeam(ctx,F){
 const k=kit(ctx,'topping-out beam',47,'drop',FRESH)
 inUV(k,()=>k.piece({birth:.02},()=>{const z=F[36]+.62;k.mat('paint','#dcdad0');ibeam(k,[8.7,1.1],[15.9,1.1],z,.5,.3,0);k.mat('paint','#1f7a56');for(const u of [8.7,15.1])k.box(u,.94,z-.505,u+.8,1.26,z+.004,'');k.mat('timber','#8a714f');for(const u of [9.6,15])k.box(u-.1,.7,F[36]-.17,u+.1,1.5,z-.5)
  k.mat('alu','#c3c7c4');k.tube([[12.3,1.1,z],[12.3,1.1,z+3.3]],.03,6);k.lathe([[0,0],[.06,.05],[0,.11]],12.3,1.1,z+3.3,8)
  const n=9,w=2.1,h=1.3,y=t=>1.1+.13*sin(t*7)*t,zt=t=>z+3.2-.2*t*t,q=(a,b,lo,hi,m)=>{k.mat('cloth',m);const f=[[12.33+a*w,y(a),zt(a)-h*(1-lo)],[12.33+b*w,y(b),zt(b)-h*(1-lo)],[12.33+b*w,y(b),zt(b)-h*(1-hi)],[12.33+a*w,y(a),zt(a)-h*(1-hi)]];k.face(f);k.face([f[1],f[0],f[3],f[2]].map(p=>[p[0],p[1]+.004,p[2]]))}
  for(let i=0;i<n;i++){const a=i/n,b=(i+1)/n,v=i===4,c=i>2&&i<6;q(a,b,0,.18,'#e0dfd7');q(a,b,.18,.4,v?'#1f7a56':'#e0dfd7');q(a,b,.4,.6,c?'#1f7a56':'#e0dfd7');q(a,b,.6,.82,v?'#1f7a56':'#e0dfd7');q(a,b,.82,1,'#e0dfd7')}}))
 return k.build(ctx.engine,{probe:false})
}
// By the 2020s the open plant floor is closed with louvres, and vents have replaced some sashes.
function screens(ctx,F,C,J){
 const k=kit(ctx,'plant floor screens',53,'slide',WASHED),find=key=>J.find(j=>j.key===key)
 for(const [f,a,b] of [['main',7,15],['fold',0,4],['bay',0,2],['recess',1,3],['side',2,3],['wing',6,9],['end',1,2]])for(let i=a;i<=b;i++){const c=find(f+i),p=C.at(c.s),q=C.at(J[c.n+1].s);k.side(p.x,p.y,q.x,q.y,0,w=>k.piece({birth:(i-a)/(b-a+1)*.8},()=>{k.mat('iron','#66686a');k.louvre(.012,70.12,w-.024,HEAD-70.12,{y:-.13,deep:.07,pitch:.1});k.box(.012,-.036,70.12,w-.012,-.03,HEAD,'')}))}
 for(const key in VENTS){const c=find(key),p=C.at(c.s),q=C.at(J[c.n+1].s);k.side(p.x,p.y,q.x,q.y,0,w=>{for(const i of VENTS[key])k.piece({birth:.1+i*.05},()=>{const b=F[i+1];k.mat('iron','#777a7b');k.louvre(.03,b-1.24,w-.06,1.2,{y:-.1,deep:.07,pitch:.1});k.box(.03,-.028,b-1.24,w-.03,-.02,b-.04,'')})})}
 const b=k.build(ctx.engine,{probe:false});b.uniforms.uCentre.value.set(-22,9,0,0);return b
}

export function build(ctx){
 const {site,person}=ctx,{span,TOWER}=site,F=TOWER.floors,C=curve(PLAN),J=joints(C)
 const steel=steelwork(ctx,F),floors=floorwork(ctx,F),bare=bareWalls(ctx,F),glazing=skin(ctx,F),back=hillSide(ctx,F),top=crown(ctx,F),beam=lastBeam(ctx,F),screen=screens(ctx,F,C,J),all=[steel,floors,bare,...glazing,back,top.built,beam,screen]
 // The gang: on the old roof first, then two floors behind the steel
 const ask=(u,v,z,face,from,to)=>{const [x,y]=toXY(u,v);person?.('worker2000',x,y,z,{face:face+DEG,from,to})}
 for(const [u,v,f] of [[6,4,-80],[12.3,8.55,20],[19.6,3.4,-60],[27.2,6.2,90],[35,4,-120],[21,18,140]])ask(u,v,70.2,f,5.78,5.85)
 for(let n=0;n<18;n+=n<8?3:2){const p=deckOn(n)+pace(n)*1.2,o=p+max(.045,pace(n)*4);for(const [u,v,f] of [[6.5+n%3*4,3.4,-90],[21+n%5*2,4.6,-60],[n?37-n%4*3:37.75,n%4===3?13.9:n?13:12.3,40]])ask(u,v,F[16+n],f,p,o)}
 for(const [u,v,f] of [[9.6,2.4,-100],[13.4,2.6,-70],[17.4,3,-110],[7.2,3.2,-60],[21,3.1,-90],[24.6,4.2,-130]])ask(u,v,F[36],f,6.272,6.31)
 let over=null;const frame=[[steel,STEEL,MOVE.steel],[floors,FLOORS,MOVE.floors],[bare,WALLED,MOVE.walls]]
 // Four lights is all the engine has, so three at most are taken and one is left for the film
 const flood=FLOODS.slice(0,3).map(([u,v])=>{const [x,y]=toXY(u,v);return {at:{x,y:72.3,z:-y},radius:24,color:[0,0,0],haze:.9}})
 const fold=[-16.6,-16.4,100],[sx,sy]=toXY(3.45,-.1)
 return {name:'tower3',tris:all.reduce((n,b)=>n+b.tris,0),lights:[...all.flatMap(b=>b.lights),...top.red],builds:all.map(b=>[b.name,b.tris]),
  anchors:{fold,crown:[1.6,-7,150.3],roof:[-20,-6,ROOF+.12],craneBase:[...toXY(12.3,11.7),70.2],sign:[sx,sy,143],slot:[-23,-22,71.4]},
  // For the film: glass(k) drives the whole skin from 0 to 1 whatever the date; glass(null) hands it back to the calendar.
  glass(k){over=k??null},
  update(s){
   const p=s.p,g=over??span(p,CURTAIN),shut=g>=1,flag=min(span(p,LASTBEAM),1-span(p,[6.3,6.312]))
   for(const [b,t,m] of frame)arrive(b,shut?0:span(p,t),t[1]-t[0],m,p);steel.spray.value=sprayed(p)
   for(let i=0;i<glazing.length;i++)glazing[i].set(g,i<2?MOVE.glass:MOVE.trim);back.set(g,MOVE.glass)
   top.built.set(span(p,CROWNED),MOVE.crown);beam.set(flag,MOVE.beam);screen.set(span(p,SCREENED),MOVE.screen)
   const list=s.state?.points,on=p>5.779&&p<5.93?smooth(.2,.75,s.night)*(1-smooth(5.9,5.93,p)):0
   if(list)for(let i=0;i<flood.length;i++){const q=flood[i],j=list.indexOf(q);if(on>.01){q.color[0]=60*on;q.color[1]=52*on;q.color[2]=39*on;if(j<0&&list.length<3)list.push(q)}else if(j>=0)list.splice(j,1)}
  }}
}
