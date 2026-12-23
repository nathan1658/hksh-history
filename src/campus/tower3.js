// Phase Three of the Li Shu Pui Block, 2005-2008: twenty steel storeys on the roof of the 1991 building, and one
// insulated-glass skin round all thirty-eight, closed by the crown ring. Joints, fins, louvres and the ring were read off
// photographs of 2008 to 2026; the outline is the survey ring (site.RING.tower) with its rounded corners restored.
import {sin,cos,tan,PI,min,max,abs,hypot,atan2,sat,smooth} from '../engine/util.js'
import {GL,glassMaterial} from '../engine/facade.js'
import {MAT} from '../engine/surface.js'
const {sign,ceil,round}=Math
const ROOF=143.6,TOP=145.9,RING0=149.45,RING1=151.2 // roof slab, parapet, underside and top of the crown ring
// Plan corners of the skin [x,y,radius], counter-clockwise; radius 0 is a crisp inside corner.
const PLAN=[[3.16,-8.2,1.9],[3.44,3.68,1.95],[-2.4,4,0],[-2.75,6.46,1.7],[-26.18,8.24,1.56],[-42.47,-5.87,2],[-41.2,-7.9,0],[-54.5,-19.43,2.7],[-45.51,-29.73,2.45],[-43,-27.6,0],[-37.09,-34.23,2.65],[-16.6,-16.4,3.4],[-3.945,-16.4,2.4],[-2.9,-7.9,0]]
// The ring rides on the rear body only, so it runs straight across behind the front face.
const CROWN=[...PLAN.slice(0,9),[-20.7,-8.1,1.8]]
// Working frame of the structure: u along the main face from its left end, v into the building.
const O=[-35.1,-32.5],DEG=41.03,CA=cos(DEG*PI/180),SA=sin(DEG*PI/180)
const toUV=([x,y])=>[(x-O[0])*CA+(y-O[1])*SA,-(x-O[0])*SA+(y-O[1])*CA],toXY=(u,v)=>[O[0]+u*CA-v*SA,O[1]+u*SA+v*CA]
// ---- When each thing goes up, on the page's phase axis
const STEEL=[5.5,6.25],FLOORS=[5.5,6.45],CURTAIN=[5.8,6.88],CROWNED=[6.3,6.95],LASTBEAM=[6.2,6.26],SCREENED=[7.45,7.6]
// How pieces arrive: the share of the time one piece takes, and how far it travels
const MOVE={steel:{spread:.045,lift:3},floors:{spread:.04,lift:2.4},glass:{spread:.035,lift:3.6},trim:{spread:.035,lift:.7},crown:{spread:.07,lift:6},beam:{spread:1,lift:11},screen:{spread:.2,lift:3}}
const turns=([a,b],spread)=>p=>sat((p-a)/(b-a))*(1+spread)
const floorOn=n=>5.6+n*.0305 // steel of floor n: 0 is 73.4 m, 20 the roof
// Glass climbs slowly over the old storeys and fast over the new; the back follows the street side by a few weeks.
const glassOn=(z,lag)=>(z<66?5.8+(z-16)*.0084:6.22+(z-66)*.00475)+lag*.235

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
function along(k,C,ss,z,prof,{caps=true,soft=.6}={}){
 const m=prof.length,q=ss.map(C.node),pn=[];for(let j=0;j<m-1;j++){const x=prof[j+1][0]-prof[j][0],y=prof[j+1][1]-prof[j][1],l=hypot(x,y)||1;pn.push([y/l,-x/l])}
 const vn=(j,e)=>{const a=pn[j],b=pn[e?j+1:j-1];if(!b||a[0]*b[0]+a[1]*b[1]<soft)return a;const x=a[0]+b[0],y=a[1]+b[1],l=hypot(x,y);return [x/l,y/l]},at=(Q,[o,h])=>[Q.x+Q.m[0]*o,Q.y+Q.m[1]*o,z+h]
 return k.one(()=>{let u=0;for(let i=0;i<q.length-1;i++){const A=q[i],B=q[i+1],L=ss[i+1]-ss[i];let v=0;for(let j=0;j<m-1;j++){const a=prof[j],b=prof[j+1],n0=vn(j,0),n1=vn(j,1),h=hypot(b[0]-a[0],b[1]-a[1]),N=(w,n)=>[w[0]*n[0],w[1]*n[0],n[1]]
   k.face([at(A,a),at(B,a),at(B,b),at(A,b)],{normals:[N(A.b,n0),N(B.a,n0),N(B.a,n1),N(A.b,n1)],uv:[[u,v],[u+L,v],[u+L,v+h],[u,v+h]]});v+=h}u+=L}
  if(caps){k.face([prof[0],...prof.slice(1).reverse()].map(p=>at(q[0],p)));k.face(prof.map(p=>at(q[q.length-1],p)))}})
}
const kit=(ctx,name,seed,style)=>new ctx.Kit({name,seed,detail:ctx.detail,style})
// Solar glass: the coating lies behind a tinted pane, so whatever it mirrors comes back pale blue, except at a glancing
// angle; the tint of the pane itself keeps the darkest reflections from going black. Balanced against nine street
// photographs taken between 2009 and 2026.
const CELL={tower:[1.47,2],spandrel:[1.47,1.2],clear:[1.2,1.4]}
const COAT=`if(vM==${GL.tower}||vM==${GL.spandrel}){float q=1.-sat(dot(N,V));c*=mix(vec3(.6,1.45,1.5),vec3(1.),q*q*q*q);c+=vec3(.005,.032,.038)*irradiance(N);}`
// Exported so that the storey of the same glass in the podium can match: coated(engine, a finished kit build).
export const coated=(engine,b,more={})=>{const {main}=glassMaterial(engine,{uniforms:b.uniforms,fmain:COAT,...more});b.group.traverse(m=>{if(m.material?.name==='glass')m.material=main});return b}
// From afar fins, transoms and mullions are thinner than a pixel and would break into dashes. There they fade out as solids
// (THIN) and the glass draws them instead, filtered to the size of a pixel (LINES). A pane tells its kind by its seed.
const FINNED=.57,TUBED=.77,FAR=`float farBar(float t){return smoothstep(.04,.085,t);}
float farFin(float t){return smoothstep(.1,.2,t);}
float footprint(vec3 v){return distance(cameraPosition,vP)*max(length(dFdx(v)),length(dFdy(v)));}
`
const THIN=FAR+`void surface(inout Surf s){
 tableSurface(s,vM,vUv,vP,vTint.rgb*vTint.rgb);
 float t=footprint(normalize(cameraPosition-vP)),k=vM==${MAT.flat}?farFin(t):farBar(t);
 if(k>0.&&fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*uScene.w,vec2(.06711056,.00583715))))<k)discard;
}`
const LINES=F=>FAR+`const float FL[17]=float[17](${F.slice(0,17).map(z=>z.toFixed(2)).join(',')});
float band(float h,float w,float a,float b){return sat((min(h+w*.5,b)-max(h-w*.5,a))/w);}
void skinLines(inout vec3 c,inout vec3 e,vec3 n,vec3 V,float t,float fz,float x,float fx){
 bool fin=vSeed>.5&&vSeed<.7,tube=vSeed>.7,nook=fract(vSeed*5.)<.5;
 // the recess sees its own walls instead of the sky: panes and bands are equally dark there, only the metal stands out (photograph of 2008)
 if(nook)c*=vM==${GL.spandrel}?vec3(.2):vec3(.45,.85,.95);
 if(!tube)c*=1.-.8*band(x,fx,-.011,.011); // open joint between two panes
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
 c=mix(c,silver,max(v,m));e*=1.-max(v,m);c=mix(c,vec3(.05,.047,.043)*low,dark);e*=1.-dark;c=mix(c,(fin?vec3(.48,.46,.42):vec3(.52,.57,.57))*lit,pale);e*=1.-pale;
}`
const lined=(engine,b,F,fine)=>{
 coated(engine,b,{varyings:'in float vSeed;'+LINES(F),fmain:COAT+`{float w=vUv.x/${CELL.tower[0]},f=fract(w);skinLines(c,s.emit,normalize(vN),V,footprint(V),max(fwidth(vP.y),1e-4),min(f,1.-f)*1.5,max(fwidth(w)*1.5,1e-4));}`})
 // the fine batch is the second of the two solid meshes of a kit
 const solids=b.group.children.filter(m=>m.material?.name==='solid');if(fine&&solids.length)solids[solids.length-1].material=engine.material({name:'solid',assembled:true,uniforms:b.uniforms,surface:THIN}).main
 return b
}
const inUV=(k,fn)=>k.frame(O[0],O[1],0,DEG,fn)

// ---- Structure: columns [u,v] on the old building's grid, the last three over its right wing
const COLS=[[-4.9,11.5],[-4.9,19.9],[.4,1.4],[.4,9.9],[.4,15.9],[.4,21.4],[8.4,1.1],[8.4,9.9],[8.4,15.9],[8.4,21.4],[16.2,1.1],[16.2,9.9],[16.2,15.9],[16.2,23.6],[24,1.1],[24,9.9],[24,15.9],[24,23.6],[32,1.1],[32,9.9],[32,15.9],[32,23.2],[40.3,1.1],[40.3,9.9],[39.6,16],[47,8.4],[50.1,1.8],[29.7,-2.8],[34,-5.3],[44.3,-3.9]]
const MAINS=[[0,3],[1,5],[2,6],[6,10],[10,14],[14,18],[18,22],[22,26],[3,7],[7,11],[11,15],[15,19],[19,23],[23,25],[4,8],[8,12],[12,16],[16,20],[20,24],[5,9],[9,13],[13,17],[17,21],[0,1],[2,3],[3,4],[4,5],[6,7],[7,8],[8,9],[10,11],[11,12],[12,13],[14,15],[15,16],[16,17],[18,19],[19,20],[20,21],[22,23],[23,24],[25,26],[21,24],[24,25],[14,27],[27,28],[18,28],[28,22],[22,29],[29,26]]
const BAYS=[[2,6,7,3],[6,10,11,7],[10,14,15,11],[14,18,19,15],[18,22,23,19],[3,7,8,4],[7,11,12,8],[15,19,20,16],[19,23,24,20],[4,8,9,5],[8,12,13,9],[12,16,17,13],[16,20,21,17],[0,3,5,1],[22,26,25,23],[27,28,18,14]]
const BRACED=[[0,1],[11,15],[12,16],[11,12],[15,16],[25,26]]
// Floodlight poles on the old roof; the first three also cast real light
const FLOODS=[[20,2.4],[14.6,21],[44,5.6],[4.4,2.6],[28.2,20.8]]
const RED='#6f473c',RUST='#7c5545',PRIMER='#7f8885'
const hcol=(k,u,v,a,b,w,d,tf=.036,tw=.024)=>{k.box(u-w/2,v-d/2,a,u+w/2,v-d/2+tf,b);k.box(u-w/2,v+d/2-tf,a,u+w/2,v+d/2,b);k.box(u-tw/2,v-d/2+tf,a,u+tw/2,v+d/2-tf,b,'bfk')}
const reach=(k,a,b,z,fn)=>k.frame(a[0],a[1],z,atan2(b[1]-a[1],b[0]-a[0])*180/PI,()=>fn(hypot(b[0]-a[0],b[1]-a[1])))
// I-beam between two points, top flange at z, stopped short of the column faces.
const ibeam=(k,a,b,z,h,w,trim=.24,tf=.026,tw=.016,lid=1)=>reach(k,a,b,z,L=>{const e=L-trim;if(lid)k.box(trim,-w/2,-tf,e,w/2,0,'lr');k.box(trim,-tw/2,tf-h,e,tw/2,-tf,'lrtb');k.box(trim,-w/2,-h,e,w/2,tf-h,'lr')})
const bolts=(k,x0,x1,z0,z1,y,nx,nz,s=.042)=>{for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const x=x0+(x1-x0)*(nx>1?i/(nx-1):.5),z=z0+(z1-z0)*(nz>1?j/(nz-1):.5);k.box(x-s/2,y-.022,z-s/2,x+s/2,y,z+s/2,'k')}}

function steelwork(ctx,F){
 const k=kit(ctx,'tower steel',41,'drop'),T=turns(STEEL,.045),rich=ctx.detail>=.6
 const rim=outline(curve(inset(PLAN,.42)),1.35).map(toUV),mid=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
 const splice=(u,v,z,w,d,near)=>{k.mat('steel',PRIMER);k.box(u-w/2+.03,v-d/2-.026,z-.42,u+w/2-.03,v-d/2,z+.42,'k');k.box(u-w/2+.03,v+d/2,z-.42,u+w/2-.03,v+d/2+.026,z+.42,'f');if(near&&rich)k.fine(()=>k.use('steel','#a3a8a5',()=>bolts(k,u-w/2+.09,u+w/2-.09,z-.34,z+.34,v-d/2-.026,2,6)))}
 inUV(k,()=>{
  // Old roof: grout pads, base plates, anchor bolts, then deep transfer girders over the old column heads.
  COLS.forEach(([u,v],j)=>{k.piece({birth:T(5.502+j*.0009)},()=>{
   k.mat('concrete','#9b988e');k.box(u-.66,v-.66,70.2,u+.66,v+.66,70.29);k.mat('steel',RED);k.box(u-.52,v-.52,70.29,u+.52,v+.52,70.36)
   k.fine(()=>{k.mat('steel','#9aa09d');for(const a of [-.42,.42])for(const b of [-.42,0,.42]){k.box(u+a-.03,v+b-.03,70.36,u+a+.03,v+b+.03,70.48);k.box(u+a-.055,v+b-.055,70.36,u+a+.055,v+b+.055,70.4)}
    k.mat('steel',RED);for(const s of [-1,1])for(const a of [-.13,.13]){const y=v+s*.25;k.face([[u+a,y,70.36],[u+a,y+s*.24,70.36],[u+a,y,70.8]]);k.face([[u+a,y+s*.24,70.36],[u+a,y,70.36],[u+a,y,70.8]])}})})})
  MAINS.forEach(([a,b],j)=>{const A=COLS[a],B=COLS[b];k.piece({birth:T(5.532+j*.0009)},()=>{k.mat('steel',j%3?RED:RUST);ibeam(k,A,B,71.44,.94,.36,.27,.042,.024)
   if(rich)k.fine(()=>reach(k,A,B,71.44,L=>{for(let x=1.3;x<L-.9;x+=1.25)k.box(x-.009,-.17,-.9,x+.009,.17,-.042,'tb')}))})})
  // Two-storey column lifts, spliced a metre above the floor.
  const Z=[70.36,...Array.from({length:10},(_,m)=>F[17+2*m]+1.1),F[36]-.17]
  COLS.forEach(([u,v],j)=>{for(let m=0;m<11;m++){const w=.46-.011*m,d=.5-.011*m;k.piece({birth:T(floorOn(2*m)-.02+j*.00035)},()=>{k.mat('steel',RED);hcol(k,u,v,Z[m],Z[m+1],w,d);if(m)splice(u,v,Z[m],w,d,v<3)
   // seats and stiffeners where the main beams land
   k.fine(()=>{k.mat('steel',RUST);for(const n of m<10?[2*m,2*m+1]:[20])if(n<21){const z=F[16+n]-.17;for(const q of [z-.03,z-.58])k.box(u-w/2+.02,v-d/2+.036,q-.012,u-.012,v+d/2-.036,q+.012,'fkr').box(u+.012,v-d/2+.036,q-.012,u+w/2-.02,v+d/2-.036,q+.012,'fkl')}},.8)})}})
  // Every floor: main beams, secondaries, an edge member on short brackets, then bracing and stairs.
  for(let n=0;n<21;n++){
   const z=F[16+n]-.17,p=floorOn(n),z0=n?F[15+n]:71.44
   MAINS.forEach(([a,b],j)=>k.piece({birth:T(p+j*.0002)},()=>{const A=COLS[a],B=COLS[b];k.mat('steel',j%4===1?RUST:RED);ibeam(k,A,B,z,.56,.25)
    if(rich&&n<4&&A[1]<3&&B[1]<3)k.fine(()=>{k.mat('steel','#9aa09d');reach(k,A,B,z,L=>{for(const x of [.27,L-.27]){k.box(x-.01,-.13,-.5,x+.01,.13,-.06,'tb');bolts(k,x+(x<1?.06:-.12),x+(x<1?.12:-.06),-.46,-.1,-.012,2,4,.036)}})})}))
   BAYS.forEach(([a,b,c,d],j)=>{for(const t of j>12?[.5]:[1/3,2/3])k.piece({birth:T(p+.012+j*.0003)},()=>{k.mat('steel',PRIMER);ibeam(k,mid(COLS[a],COLS[b],t),mid(COLS[d],COLS[c],t),z-.002,.4,.18,.14,.02,.012,rich)})})
   COLS.forEach(([u,v],j)=>{const q=rim.reduce((o,r,i)=>{const s=rim[(i+1)%rim.length],dx=s[0]-r[0],dy=s[1]-r[1],t=sat(((u-r[0])*dx+(v-r[1])*dy)/(dx*dx+dy*dy)),x=r[0]+dx*t,y=r[1]+dy*t,D=hypot(x-u,y-v);return D<o[2]?[x,y,D]:o},[0,0,9]);if(q[2]<3.4&&q[2]>.5)k.piece({birth:T(p+.013+j*.0002)},()=>{k.mat('steel',RED);ibeam(k,[u,v],q,z,.36,.18,.2,.022,.014)})})
   for(let i=0;i<rim.length;i+=4)k.piece({birth:T(p+.016+i*.0001)},()=>{k.mat('steel',RUST);for(let j=i;j<min(i+4,rim.length);j++)reach(k,rim[j],rim[(j+1)%rim.length],z,L=>{k.box(-.02,-.05,-.3,L+.02,.05,0,'lr')})})
   BRACED.forEach(([a,b],j)=>k.piece({birth:T(p+.018+j*.0004)},()=>reach(k,COLS[a],COLS[b],0,L=>{const lo=z0+.05,hi=z-.58;k.mat('steel',RUST);k.tube([[.3,-.06,lo+.2],[L-.3,-.06,hi]],.075,4);k.tube([[L-.3,.1,lo+.2],[.3,.1,hi]],.075,4)
    k.fine(()=>{k.mat('steel',RED);for(const [x,q] of [[.2,lo],[L-.2,lo],[.2,hi+.02],[L-.2,hi+.02]]){const s=x<1?1:-1,t=q===lo?1:-1;for(const y of [-.012,.012])k.face(y*s*t<0?[[x,y,q],[x+s*.55,y,q],[x,y,q+t*.6]]:[[x+s*.55,y,q],[x,y,q],[x,y,q+t*.6]])}})})))
   if(n)k.piece({birth:T(p+.02)},()=>{ // a stair beside the lifts, two flights to a storey
    const h=(F[16+n]-F[15+n])/2,zb=F[15+n],st=10,r=h/st;k.mat('steel',PRIMER);for(const f of [0,1]){const y=f?13.3:11.9,x0=f?30.4:27.6;for(let i=0;i<st;i++){const x=x0+(f?-1:1)*i*.28,q=zb+f*h+(i+1)*r;k.box(min(x,x+(f?-.28:.28)),y,q-.045,max(x,x+(f?-.28:.28)),y+1.2,q,'lr')}
     const g=f?-2.8:2.8,q=zb+f*h;for(const e of [y-.03,y+1.23]){const S=[[x0,e,q-.1],[x0+g,e,q+h-.1],[x0+g,e,q+h+.14],[x0,e,q+.14]];k.face(S);k.face([...S].reverse().map(v=>[v[0],v[1]+.004,v[2]]))}}
    k.box(30.4,11.9,zb+h-.1,31.6,14.5,zb+h)})
  }
  // Steel waiting on the old roof, a welding set and a gas cage
  k.piece({birth:T(5.5)},()=>{k.mat('timber','#8a714f');for(const u of [10,12.4,14.6])k.box(u,4.2,70.2,u+.16,7.2,70.36);for(let i=0;i<5;i++){k.mat('steel',i%2?RED:RUST);ibeam(k,[9.4,4.5+i*.55],[15.6,4.5+i*.55],70.8,.44,.22,0)}for(let i=0;i<4;i++){k.mat('steel',i%2?RUST:RED);ibeam(k,[9.6,4.8+i*.55],[15.2,4.8+i*.55],71.25,.42,.2,0)}})
  k.piece({birth:T(5.503)},()=>{k.mat('panel','#b9a13a');k.box(26.4,4,70.2,28.2,5.1,71.3);k.mat('rubber','#26282a');k.box(26.5,3.94,70.35,27.3,4,70.95);k.mat('iron','#4b5557');k.box(29,4.1,70.2,30.4,5.1,70.3);for(let i=0;i<4;i++)k.cylinder(29.25+i*.3,4.6,70.3,71.65,.115,.115,8)})
  // Work lights on poles; the shift starts before dawn
  for(const [u,v] of FLOODS)k.piece({birth:T(5.504)},()=>{k.mat('steel','#8f9694');k.tube([[u,v,70.2],[u,v,74.6]],.05,5);k.box(u-.5,v-.04,74.5,u+.5,v+.04,74.6);for(const s of [-.34,.34]){k.mat('iron','#2d3134');k.box(u+s-.17,v-.14,74.62,u+s+.17,v+.06,74.92);k.mat('lamp','#fff1d2');k.face([[u+s+.14,v+.068,74.65],[u+s-.14,v+.068,74.65],[u+s-.14,v+.068,74.89],[u+s+.14,v+.068,74.89]]);k.face([[u+s-.14,v-.148,74.65],[u+s+.14,v-.148,74.65],[u+s+.14,v-.148,74.89],[u+s-.14,v-.148,74.89]])}})
 })
 return k.build(ctx.engine,{probe:false})
}

// Floors follow two storeys behind the steel: profiled deck, concrete, fire casings, lift shaft, edge protection, stores.
function floorwork(ctx,F){
 const k=kit(ctx,'tower floors',43,'drop'),T=turns(FLOORS,.04),r=k.rand,full=outline(curve(inset(PLAN,.3)),1.1).map(toUV),guard=outline(curve(inset(PLAN,.55)),2.2).map(toUV)
 const U=[-9,.4,8.4,16.2,24,32,40.3,54],strips=U.slice(1).map((b,i)=>clip(clip(full,1,0,b),-1,0,-U[i])),span2=(P,u)=>{const v=[];P.forEach((p,i)=>{const q=P[(i+1)%P.length];if((p[0]<=u)!==(q[0]<=u))v.push(p[1]+(q[1]-p[1])*(u-p[0])/(q[0]-p[0]))});return v.sort((a,b)=>a-b)}
 const deck=(ring,z,p)=>{k.piece({birth:T(p),style:'drop'},()=>{k.mat('panel','#9aa19f');k.prism(ring,z-.165,z-.1,{top:true,bottom:true})
   k.fine(()=>{const us=ring.map(q=>q[0]),a=min(...us)+.3,b=max(...us)-.2;for(let u=a;u<b;u+=.61){const v=span2(ring,u);if(v.length<2)continue;const v0=v[0]+.06,v1=min(v[1]-.06,v0+10.5),q=z-.222;k.face([[u-.07,v1,q],[u+.07,v1,q],[u+.07,v0,q],[u-.07,v0,q]]);k.face([[u-.11,v1,z-.166],[u-.07,v1,q],[u-.07,v0,q],[u-.11,v0,z-.166]]);k.face([[u+.07,v1,q],[u+.11,v1,z-.166],[u+.11,v0,z-.166],[u+.07,v0,q]])}},.8)})
  k.piece({birth:T(p+.026),style:'grow'},()=>{k.mat('concrete','#a8a59b');k.prism(ring,z-.1,z,{top:true})})}
 inUV(k,()=>{
  for(let n=0;n<21;n++){
   const z=F[16+n],p=floorOn(n)+.07
   strips.forEach((ring,j)=>deck(ring,z,p+j*.002))
   for(let i=0;i<guard.length;i+=5)k.piece({birth:T(p+.006+i*.0002),style:'grow'},()=>{for(let j=i;j<min(i+5,guard.length);j++){const a=guard[j],b=guard[(j+1)%guard.length];reach(k,a,b,z,L=>{const m=max(1,round(L/2.6));k.mat('paint','#c9a437');for(let e=0;e<m;e++)k.box(L*e/m-.025,-.025,0,L*e/m+.025,.025,1.12,'tb')
     k.fine(()=>{for(const h of [.56,1.08])k.box(0,-.02,h,L,.02,h+.042,'lrb');k.mat('timber','#9a8058');k.box(0,-.04,.002,L,-.022,.17,'lrb')});if(r()<.5){const t0=.62+r()*.4,t1=.62+r()*.4;k.mat('net',r()<.8?'#486352':'#8a5a3a');k.face([[0,-.05,.17],[L,-.05,.17],[L,-.05,t1],[0,-.05,t0]]);k.face([[L,-.046,.17],[0,-.046,.17],[0,-.046,t0],[L,-.046,t1]])}})}})
   if(n<20){const h=F[17+n]
    COLS.forEach(([u,v],j)=>k.piece({birth:T(p+.075+j*.0006),style:'grow'},()=>{k.mat('stucco','#a9a89f');k.box(u-.33,v-.35,z,u+.33,v+.35,h-.72,'tb')}))
    k.piece({birth:T(p+.09),style:'grow'},()=>{k.mat('concrete','#98968d');k.box(16.62,10.35,z,23.58,15.45,h-.18,'tb');k.fine(()=>{k.mat('iron','#3d4446');for(const u of [17.6,19.9,22.2])k.box(u-.55,10.3,z+.02,u+.55,10.36,z+2.15,'kb')})})
    // stores and bundles near the edge, a string of site lamps under the floor above
    for(let i=0;i<4;i++){const q=[4.6,12,20,28,36,44][floorPick(n,i)],v=q>40?3.4+r()*2:3+r()*4.6;k.piece({birth:T(p+.05+i*.004),style:'drop'},()=>store(k,q+r()*2-1,v,z,(n*3+i)%5,r))}
    k.piece({birth:T(p+.045),style:'show'},()=>{k.mat('rubber','#25282a');k.fine(()=>k.box(1,2.55,h-.86,48,2.575,h-.84,'lr'));for(let u=2.5;u<48;u+=6.5){k.mat('lamp','#ffe2b0');k.box(u-.05,2.51,h-1.06,u+.05,2.61,h-.9,'')}})}
  }
 })
 return k.build(ctx.engine,{probe:false})
}
const floorPick=(n,i)=>[(n*2+1)%6,(n*2+3)%6,(n*5+4)%6,(n*3)%6][i]
function store(k,u,v,z,kind,r){
 k.mat('timber','#94784f');for(const d of [-.7,0,.7])k.box(u-1.2,v+d-.05,z,u+1.2,v+d+.05,z+.1)
 if(kind===0){k.mat('stucco','#c9c4b6');k.box(u-1.2,v-.62,z+.1,u+1.2,v+.62,z+.55+r()*.5)}
 else if(kind===1){k.mat('steel','#aab2b1');for(let i=0;i<3;i++)k.box(u-1.3+i*.86,v-.55,z+.1,u-.52+i*.86,v+.55,z+.72+(i%2)*.5)}
 else if(kind===2){k.mat('iron','#7d4c3c');for(let i=0;i<4;i++)k.tube([[u-1.9,v-.42+i*.28,z+.23],[u+1.9,v-.42+i*.28,z+.23]],.12,6);for(let i=0;i<3;i++)k.tube([[u-1.9,v-.28+i*.28,z+.45],[u+1.9,v-.28+i*.28,z+.45]],.12,6)}
 else if(kind===3){k.mat('cloth','#5d7f93');k.box(u-1.1,v-.7,z+.1,u+1.1,v+.7,z+1.15)}
 else{k.mat('panel','#c7a53b');k.box(u-.6,v-.4,z+.1,u+.6,v+.4,z+.95);k.mat('iron','#a5562f');for(let i=0;i<3;i++)k.cylinder(u+.85+i*.27,v,z,z+1.4,.11,.11,7)}
}

// ---- The skin
// Joints round the building. Faces are named so that openings and sashes can be placed where the photographs show them.
function joints(C){
 const c=C.C,J=[],put=(face,ref,list,book)=>list.forEach((q,i)=>J.push({s:ref+q,face,q,i,book:!!book})),arc=(i,n,f)=>put(f,c[i].s0,evens(0,c[i].s1-c[i].s0,n)),run=(i,n,f)=>put(f,c[i].s1,evens(0,c[i].s2-c[i].s1,n))
 arc(0,4,'turn');run(0,6,'side');arc(1,4,'turn');run(1,3,'rear');run(2,1,'turn');arc(3,3,'turn');run(3,15,'rear');arc(4,2,'turn');run(4,13,'back');arc(5,3,'turn');run(5,1,'turn');put('back',c[6].s1,[0,1.52,3.03,4.55,6.02,7.49,8.96,10.43,11.9,13.37]) // the left volume keeps the mullion lines of the storey below it in podium.js
 const w=c[7].s1+.03,m=c[10].s1+.02,f=c[11].s1-c[11].t,e=c[13].s1-f // f: where the bay would meet the main face without the bend
 put('wing',w,[-4.52,-3.56,-2.68,-1.8,-.97,-.1,1.4,2.9,4.35,5.8,7.35,8.49,9.45,10.09,10.97,11.7,12.48])
 put('end',c[9].s1,[0,1,2.45,3.95,5.45,6.2,7,7.7,8.4,9.1],1);put('main',m,[-.6,...evens(.52,23.02,15)],1)
 put('fold',m+23.02,evens(0,f+1.8-m-23.02,5),1);put('bay',f,[1.8,3.3,4.8,6.3,7.8,9.3,10.05,10.8,11.55,12.3,13.05],1);put('recess',f,[13.8,...evens(15.13,e,4)],1);run(13,3,'slab')
 const L=C.L,home=m;return J.map((j,n)=>{const d=abs(((j.s-home+L*1.5)%L)-L/2),{face,q}=j
  return {...j,n,key:face+j.i,lag:Math.pow(min(1,d/(L/2)),1.5),low:face==='end'&&q>3.9||face==='main'&&q<0||face==='bay'&&q>9.2,
   plant:face==='fold'||(face==='main'?q>9.4:face==='bay'?q<6.2:face==='recess'?q>15&&q<19:face==='side'?q>2.5&&q<5:face==='wing'?q>1&&q<7:face==='end'?q>.9&&q<3.9:false),
   grille:face==='rear'&&j.i>3&&j.i<11||face==='back'&&j.i>3&&j.i<9&&q>5}})
}
const PIERS=['fold1','fold2','fold3'],SASH={main:[1,4,7,10,13],end:[4],wing:[7,9],bay:[0,2],side:[1,4],rear:[1,4,7,10,13],back:[1,4,7,10]}
// By the 2020s some sashes had given way to small grey vents: face and module, then the storeys that have one.
const VENTS={end3:[2,3,6,8,9,10,11,12],end4:[9],end5:[5],end6:[2],wing6:[0],wing7:[0,5],wing8:[3],wing9:[5],recess2:[1,2,3],slab1:[2,3],back7:[3,7,11],rear9:[2,8]}
// How storey i is divided in one module: heights and a letter for each pane.
// g glass, s spandrel, l grey louvre, w pale louvre, p white louvre, c casing, o open; the sash sits in the last glass pane.
const HEAD=72.6 // the opening of the plant floor ends well below the next floor, plain glass closes the rest (photograph of 2008)
function storey(F,i,c){
 const {face,q,low}=c,step=low&&face!=='bay'?.8:0,a=F[i]-(i===15?step:0),b=F[i+1]-(i===14?step:0),cut=i===13?64.2-(low?.55:0):F[i+1]-(low&&i!==14?2.2:1.7);let z,t
 if(i===35)[z,t]=face==='main'&&q>6.4||face==='fold'&&c.i<2?[[a,140.9,145.1,TOP],'sws']:face==='fold'||face==='bay'&&q<6.2?[[a,140.9,145.1,TOP],'sps']:[[a,a+1.28,144.3,TOP],'sgs']
 else if(i>15)[z,t]=[[a,a+1.28,b],'sg']
 else if(i===15)[z,t]=c.plant?PIERS.includes(c.key)?[[a,b],'c']:[[a,HEAD,b],'os']:c.grille?[[a,b],'l']:[[a,b],'g']
 else if((c.plant||c.grille)&&i>12)[z,t]=[[a,cut,b],i===13?'gl':'lg']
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
const SILVER='#c6cfcf',DARK='#393a38',PALE='#b9b5ae',INNER='#a8adaa',GASKET='#15191b'
const TINT={front:['#6aa6b4','#5f9dab','#75aeba'],rear:['#70a8ad','#659ea4','#7bb2b5'],shade:['#46696e','#3f6167','#4e7278'],band:'#6cc3d6',bandRear:'#76c2cc',bandShade:'#3f717c',wall:'#d8e0de'}
const BACK={l:'#84888b',w:'#8b8f9a',p:'#b9bcbb'} // what shows between the blades of each louvre

function skin(ctx,F){
 const {engine}=ctx,C=curve(PLAN),J=joints(C),N=J.length,T=turns(CURTAIN,.035),rich=ctx.detail>=.6
 const front=kit(ctx,'tower glass front',31,'slide'),rear=kit(ctx,'tower glass rear',32,'slide'),trim=kit(ctx,'tower fins and openings',33,'slide')
 // One pane. Its uv stays inside a single cell of the glass shader, so a pane tilts as a whole and rooms run across three modules.
 const pane=(k,x0,x1,a,b,c,i,v,type,tint,y=0,top=y)=>{const g=CELL[type][0],u=c.n*g;k.face([[x0,y,a],[x1,y,a],[x1,top,b],[x0,top,b]],{batch:k.glassB,mat:GL[type],tint,seed:(c.fin?FINNED:c.book?.37:TUBED)+(c.face==='recess'?.06:0),uv:[[u+.01,v[0]],[u+g-.01,v[0]],[u+g-.01,v[1]],[u+.01,v[1]]]})}
 const louvre=(k,x0,x1,a,b,colour,p=.11,split)=>{const n=max(1,round((b-a)/(rich?p:p*2.6))),h=(b-a)/n;k.use(split?'iron':'panel',colour,()=>{for(const x of split?[x0,x1-.05,(x0+x1)/2-.025]:[x0,x1-.05])k.box(x,-.05,a,x+.05,.03,b,'ktb');k.box(x0+.05,-.05,a,x1-.05,.03,a+.05,'klrb');k.box(x0+.05,-.05,b-.05,x1-.05,.03,b,'klrt')
  k.fine(()=>{for(let j=0;j<n;j++)k.face([[x0+.05,-.04,a+j*h],[x1-.05,-.04,a+j*h],[x1-.05,.024,a+(j+1.02)*h],[x0+.05,.024,a+(j+1.02)*h]])})})}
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
  const vent=c.face in SASH&&SASH[c.face].includes(c.i)&&(i<13&&i!==6||i>15&&i<35)&&t[n-1]==='g',zs=i<13?hi-1.25:mid+.35,open=vent&&r()<(c.face==='wing'?.62:c.face==='end'?.75:c.book?.14:.05)&&!VENTS[c.key]?.includes(i)
  for(let m=0;m<n;m++){
   const a=z[m],b=z[m+1],q=t[m]
   if(q==='g'){const last=m===n-1&&vent;if(!last)lite(0,w,a,b,m)
    else{lite(0,w,a,zs,m);const out=open?.16+r()*.16:0;lite(E+.03,w-E-.03,zs+.03,b-.03,m,-out-.004,-.004)
     k.fine(()=>k.use('panel',c.book?'#7f8988':SILVER,()=>{if(open){k.box(E,-out-.03,zs-.005,w-E,-out+.02,zs+.04,'');for(const x of [E,w-E-.035])for(const y of [0,.03]){const f=[[x,-out-.012+y,zs+.03],[x+.035,-out-.012+y,zs+.03],[x+.035,-.012+y,b-.02],[x,-.012+y,b-.02]];k.face(y?f.reverse():f)}k.use('panel',INNER,()=>k.face([[w-E-.03,-out+.012,zs+.03],[E+.03,-out+.012,zs+.03],[E+.03,.012,b-.03],[w-E-.03,.012,b-.03]]))}
      else if(rich){k.box(E,-.016,zs-.012,w-E,.012,zs+.03,'klr');for(const x of [E,w-E-.03])k.box(x,-.014,zs+.03,x+.03,.012,b-.03,'ktb')}}))}}
   else if(q==='s')pane(k,0,w,a,b,c,i,[(i*3+m)*1.2+.01,(i*3+m)*1.2+1.19],'spandrel',shade?TINT.bandShade:c.book?TINT.band:TINT.bandRear)
   else if(q==='l')louvre(k,E,w-E,a+.03,b-.02,i>12?'#7f8285':'#7c8382',.11,i>12)
   else if(q==='w')louvre(k,E,w-E,a+.03,b-.03,'#9599a6',.13)
   else if(q==='c')k.use('panel','#cfd1ce',()=>k.box(E,-.02,a+.03,w-E,.03,b-.03,'k'))
   else if(q==='p')louvre(k,E,w-E,a+.03,b-.03,'#c6c8c9',.13)
  }
  // Transoms; the fin takes the place of the one at the floor line
  const finned=c.fin&&i&&i<35&&!(i===14&&c.plant);k.fine(()=>k.use('panel',SILVER,()=>{for(let m=0;m<n;m++)if(m||slot||!finned&&!(i===14&&c.plant))c.book?k.box(0,-.065,z[m]-.04,w,.03,z[m]+.04,rich?'klr':'klrt'):k.box(.04,-.075,z[m]-.035,w-.04,.03,z[m]+.035,rich?'klr':'klrt');}));if(i===14&&c.plant)k.use('panel',SILVER,()=>k.box(0,-.07,lo-.07,w,.03,lo+.07,'klr')) // the bar between the two louvre bands shows from the racecourse
  if(!c.book)mullion(k,lo,hi,!i)
  if(!i)k.use('flat',GASKET,()=>k.face([[0,.15,lo],[w,.15,lo],[w,.03,lo],[0,.03,lo]]))
 }
 for(const c of J)c.fin=c.face==='main'&&c.q>6.4||c.face==='fold'||c.face==='bay'||c.face==='recess'&&c.q<15
 J.forEach((c,n)=>{const a=C.at(c.s),b=C.at(J[(n+1)%N].s),k=c.book?front:rear;k.side(a.x,a.y,b.x,b.y,0,w=>{for(let i=0;i<36;i++)k.piece({birth:T(glassOn(F[i],c.lag)+k.rand()*.006)},()=>panel(k,w,i,c))})})
 trims(ctx,F,trim,C,J,T)
 return [front,rear,trim].map(k=>{const b=lined(engine,k.build(engine,{probe:false}),F,k.fineB.n>0);b.uniforms.uCentre.value.set(-22,9,0,0);return b})
}

// Fins, the plant floor behind its openings, the crest, coping and the soffit edge.
function trims(ctx,F,k,C,J,T){
 const c=C.C,M=c[10].s1+.02,B=c[11].s1-c[11].t,find=key=>J.find(j=>j.key===key),lagAt=s=>{let o=J[0];for(const j of J)if(j.s<=s+1e-3)o=j;return o.lag}
 const fin=(z,a,b)=>{const cuts=[a];for(let s=a+3;s<b-1.2;s+=3)if(s<c[12].s0||s>c[12].s1)cuts.push(s);cuts.push(b);for(let i=0;i<cuts.length-1;i++){const s0=cuts[i],s1=cuts[i+1];k.piece({birth:T(glassOn(z,lagAt(s0))+.016)},()=>k.fine(()=>{const run=breaks(C,s0+(i?.004:0),s1-(i<cuts.length-2?.004:0),3.2,.36);k.mat('flat',DARK);along(k,C,run,z,FIN.slice(0,4));k.mat('flat',PALE);along(k,C,run,z,FIN.slice(3))}))}}
 const s0=M+6.52,s1=c[12].s1+2
 for(let i=1;i<35;i++)if(i===14){fin(F[14],s0,M+9.52);fin(F[14],B+6.3,s1)}else fin(F[i],s0,s1)
 // Open plant floor: a real room behind each run of openings
 const run=(a,b,o)=>{const p=C.at(find(a).s),q=C.at(J[find(b).n+1].s),lag=find(a).lag;k.side(p.x,p.y,q.x,q.y,0,L=>k.piece({birth:T(glassOn(70,lag)-.01),style:'show'},()=>plantRoom(k,L,o)))}
 run('main7','fold0',{deep:3.6,pier:[6.79,8.29],struts:[.64,4.74,9.54]});run('fold4','bay2',{deep:3});run('recess1','recess3',{deep:2.6,cold:1});run('side2','side3',{deep:2.6,cold:1});run('wing6','wing9',{deep:3,pier:[-.62,0]});run('end1','end2',{deep:2.4,cold:1})
 // Where the skin ends at 16.1: a stepped metal band with a soffit return. The left volume has none, its glass runs on below.
 const w0=c[6].s1+3.66,w1=c[9].s0
 for(let i=0;i<J.length;i+=2)for(const [a,b] of [[J[i].s,min(w0,i+2<J.length?J[i+2].s:C.L)],[max(w1,J[i].s),i+2<J.length?J[i+2].s:C.L]])if(b-a>.02)k.piece({birth:T(5.8+J[i].lag*.1)},()=>{k.mat('panel','#8f9694');along(k,C,breaks(C,a,b,3.2,.6),16.1,[[-1.25,-.07],[.05,-.07],[.05,.045],[.02,.055],[.02,.16],[.05,.17],[.05,.275],[.02,.285],[.02,.36],[-.02,.37]],{caps:b===w0||a===w1})})
 // Coping over glass and roof upstand
 for(let i=0;i<J.length;i+=2){const a=J[i].s,b=i+2<J.length?J[i+2].s:C.L;k.piece({birth:T(glassOn(TOP,J[i].lag)+.012),style:'drop'},()=>{k.mat('alu','#8b9392');along(k,C,breaks(C,a,b,3.2,.6),TOP,[[-.03,-.09],[.035,-.09],[.035,.05],[.01,.065],[-.42,.05],[-.42,-.12],[-.16,-.12]],{caps:false})})}
 // The crest, on the glass at the head of the main face
 const e=crest(ctx.signs),p=C.at(M),q=C.at(M+20);k.side(p.x,p.y,q.x,q.y,0,()=>k.piece({birth:T(6.588),style:'slide'},()=>k.sign(e,1.13,140.55,4.7,undefined,{y:-.055,depth:.085,edge:'#ffffff',glow:.22})))
}
function plantRoom(k,L,{deep=3,struts=[],pier,cold=0}){
 const a=70.24,b=73.2
 k.mat('concrete','#8a877c');k.box(0,.3,a-.2,L,deep,a,'k');k.mat('panel','#d0d3d0');k.box(0,-.07,a-.3,L,.3,a-.06,'k')
 k.mat('paintwall',cold?'#5a5a52':'#605d53');k.face([[0,deep,a],[L,deep,a],[L,deep,b],[0,deep,b]]);k.face([[0,0,a],[0,deep,a],[0,deep,b],[0,0,b]]);k.face([[L,deep,a],[L,0,a],[L,0,b],[L,deep,b]])
 k.mat('concrete','#57534a');k.face([[0,deep,b],[L,deep,b],[L,.12,b],[0,.12,b]]);k.mat('panel','#4e4c47');k.box(0,.03,HEAD-.07,L,.3,HEAD+.02,'kbr')
 k.mat('steel','#9da4a1');k.box(.4,deep-1,b-.78,L-.4,deep-.25,b-.28,'');for(const y of [deep-1.35,deep-1.62])k.tube([[.1,y,b-.4],[L-.1,y,b-.4]],.09,6)
 k.mat('panel','#7f8a88');for(let x=1.2;x<L-1.6;x+=2.9)k.box(x,deep-1.1,a,x+1.5,deep-.2,a+1.25)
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

// ---- Roof and crown
function crown(ctx,F){
 const k=kit(ctx,'tower crown',37,'drop'),T=turns(CROWNED,.07),Z=ROOF,C=curve(CROWN),rich=ctx.detail>=.6
 const slab=outline(curve(inset(PLAN,.17)),.9)
 k.piece({birth:T(6.3),style:'show'},()=>{k.mat('concrete','#8c8b84');k.prism(slab,Z,Z+.12,{top:true,bottom:true})})
 k.piece({birth:T(6.36),style:'grow'},()=>{const D=curve(inset(PLAN,.17));k.mat('concrete','#97958c');along(k,D,breaks(D,0,D.L,4,.8),Z+.12,[[0,0],[0,.42],[-.28,.42],[-.28,0]],{caps:false})})
 inUV(k,()=>{
  const z=Z+.12,put=(p,fn,style='drop')=>k.piece({birth:T(p),style},fn)
  // walkways of pavers between the plant
  put(6.4,()=>{k.mat('paver','#a19c90');for(const [a,b,c,d] of [[1,5.6,44,6.6],[14,6.6,15,22],[26.6,6.6,27.6,22],[-3.6,12,14,13]])k.box(a,b,z,c,d,z+.05)},'show')
  const block=(p,u0,v0,u1,v1,h,colour,o={})=>put(p,()=>{ // clad plant room with panel joints, louvres, a door and a real roof edge
   k.mat('panel',colour);k.box(u0,v0,z,u1,v1,z+h,'bt');k.mat('alu','#8f9796');for(const q of [.34,.68])k.box(u0-.012,v0-.012,z+h*q-.012,u1+.012,v1+.012,z+h*q+.012,'tb')
   k.mat('panel','#9da3a0');k.box(u0-.12,v0-.12,z+h-.02,u1+.12,v1+.12,z+h+.22);k.mat('gravel','#83817a');k.face([[u0+.1,v0+.1,z+h+.228],[u1-.1,v0+.1,z+h+.228],[u1-.1,v1-.1,z+h+.228],[u0+.1,v1-.1,z+h+.228]])
   k.mat('alu','#70797a');for(let u=u0+1;u<u1-2;u+=2.7){k.louvre(u,z+h*.4,1.9,h*.45,{y:v0-.055,pitch:.13});k.frame(u+1.9,v1,0,180,()=>k.louvre(0,z+h*.4,1.9,h*.45,{y:-.055,pitch:.13}))}
   if(o.door)k.use('paint','#5f6b6a',()=>{k.box(u1+.0,v0+1,z,u1+.05,v0+2,z+2.1,'lb');k.box(u1+.05,v0+1.82,z+1,u1+.1,v0+1.88,z+1.12)})})
  block(6.42,15.4,9,25,16.6,4.1,'#b7bab4',{door:1});block(6.47,.2,14.4,5.8,20.2,2.8,'#b7bab4',{door:1})
  // cooling towers: basins on steel, louvred sides, fan stacks with blades
  for(let i=0;i<4;i++)put(6.5+i*.012,()=>{const u=17.4+i*3.9,v=18.6;k.mat('steel','#878e8c');for(const a of [0,3])for(const b of [0,2.9])k.box(u+a,v+b,z,u+a+.2,v+b+.2,z+.62,'tb');k.box(u-.1,v-.1,z+.5,u+3.3,v+3.2,z+.64);k.mat('panel','#c3c5ba');k.box(u,v,z+.64,u+3.2,v+3.1,z+1.1);k.box(u,v,z+2.35,u+3.2,v+3.1,z+2.9);k.mat('flat','#23292a');k.box(u+.12,v+.12,z+1.1,u+3.08,v+2.98,z+2.35,'tb')
    k.mat('panel','#aeb3a9');for(let j=0;j<7;j++){const q=z+1.14+j*.175;k.box(u+.02,v+.02,q,u+3.18,v+.1,q+.05,'k');k.box(u+.02,v+3,q,u+3.18,v+3.08,q+.05,'f');k.box(u+.02,v+.1,q,u+.1,v+3,q+.05,'fk');k.box(u+3.1,v+.1,q,u+3.18,v+3,q+.05,'fk')}
    k.lathe([[1.3,0],[1.22,.3],[1.28,.55],[1.2,.55],[1.14,.3],[1.2,.02]],u+1.6,v+1.55,z+2.9,18);k.mat('flat','#1d2223');k.cylinder(u+1.6,v+1.55,z+2.9,z+2.93,1.2,1.2,16);k.mat('alu','#9aa19e');k.cylinder(u+1.6,v+1.55,z+3.2,z+3.34,.2,.2,8);for(let j=0;j<4;j++)k.frame(u+1.6,v+1.55,z+3.24,j*90+i*20,()=>k.box(.15,-.12,0,1.1,.12,.03,''))})
  // header pipes with a cat walk from tower to tower
  put(6.56,()=>{k.mat('steel','#6e8a86');for(const [y,q,r] of [[17.9,.95,.2],[17.4,.95,.2],[17.65,1.5,.11]]){k.tube([[14.8,y,z+q],[33,y,z+q],[33.3,y,z+q-.12],[33.42,y,z+q-.42]],r,8);k.tube([[33.42,y,z+q-.4],[33.42,y,z]],r,8)};k.mat('steel','#8d9492');for(let u=16;u<33;u+=2.8)k.box(u,17.15,z,u+.1,18.15,z+.75,'b');for(let i=0;i<4;i++)k.tube([[19+i*3.9,17.9,z+.95],[19+i*3.9,18.7,z+.95]],.13,7)})
  // air handling units, duct runs and exhaust fans
  put(6.52,()=>{for(const [u,v,l] of [[6.6,15,4.6],[8.6,8.2,4.4],[28.6,8.6,5]]){k.mat('steel','#8d9492');k.box(u,v,z,u+l,v+.12,z+.3);k.box(u,v+1.8,z,u+l,v+1.92,z+.3);k.mat('panel','#bcbfb8');k.box(u-.1,v-.05,z+.3,u+l+.1,v+2,z+2.2);k.mat('alu','#8e9594');for(let x=u+1.1;x<u+l;x+=1.15)k.box(x-.012,v-.062,z+.34,x+.012,v+2.012,z+2.212,'b');k.mat('steel','#a7aeac');k.box(u+l+.1,v+.4,z+.8,u+l+1.3,v+1.4,z+1.7);k.box(u+l+.5,v+.5,z,u+l+1.2,v+1.3,z+.8)}})
  put(6.54,()=>{for(const [u,v] of [[34.6,6.6],[36,6.6],[37.4,6.6],[36,9.2],[10.4,18.6],[8.9,18.6]]){k.mat('concrete','#97958c');k.box(u-.5,v-.5,z,u+.5,v+.5,z+.35);k.mat('alu','#a3aaa8');k.cylinder(u,v,z+.35,z+.8,.34,.34,12);k.cylinder(u,v,z+.86,z+1.02,.52,.3,12)}})
  // water tanks beside the lift house
  put(6.5,()=>{k.mat('concrete','#a29f94');k.box(29,12.4,z,35.4,16.2,z+2.3);k.mat('steel','#8d9492');k.box(29.4,12.8,z+2.3,30.2,13.6,z+2.42);k.box(33.6,12.8,z+2.3,34.4,13.6,z+2.42);for(const d of [0,.42])k.tube([[31.8+d,12.32,z],[31.8+d,12.32,z+3.1]],.025,5);for(let j=1;j<9;j++)k.box(31.8,12.3,z+j*.32,32.22,12.34,z+j*.32+.03,'')})
  put(6.58,()=>{k.mat('alu','#9ba2a0');for(const [a,b] of [[[27,8],[27,16.6]],[[13.6,8],[13.6,16.6]]])reach(k,a,b,z,L=>k.rail(0,L,0,{h:1.05,pitch:1.4}));k.tube([[18,12.6,z+4.3],[18,12.6,z+5.3]],.03,5);k.tube([[23.6,15.6,z+4.3],[23.6,15.6,z+5.2]],.025,5)})
  // Window-cleaning crane on its rails, parked with the jib along the front
  put(6.86,()=>{k.mat('steel','#7d8583');for(const v of [2.5,4.3]){k.box(1,v-.07,z+.16,38,v+.07,z+.3,'');for(let u=1.2;u<38;u+=2.4)k.box(u-.12,v-.14,z,u+.12,v+.14,z+.16)}})
  put(6.89,()=>{k.mat('panel','#c8b04a');k.box(27.4,2.3,z+.62,30.4,4.5,z+1.9);k.mat('iron','#3a4143');for(const u of [27.7,30.1])for(const v of [2.5,4.3])k.cylinder(u,v-.05,z+.3,z+.62,.16,.16,8);k.mat('panel','#b9bcb6');k.cylinder(28.2,3.4,z+1.9,z+2.35,.5,.42,12);k.box(27.8,3.05,z+2.2,28.6,3.75,z+2.75);k.mat('steel','#b3b6ae');k.box(18.4,3.2,z+2.32,28,3.6,z+2.66,'');k.box(18.2,2.8,z+2.24,18.5,4,z+2.5,'');k.mat('panel','#a7aca7');k.box(16.4,2.55,z+.16,19.6,3.35,z+1.05,'t');k.box(16.45,2.6,z+.2,19.55,3.3,z+.22,'')})
 })
 // Posts of the ring stand on the roof edge; at the slab corner they become a trussed outrigger
 const c=C.C,P=(s,o,z)=>{const q=C.at(s);return [q.x+q.n[0]*o,q.y+q.n[1]*o,z]},z0=Z+.1,post=(s,o=-.5,r=.085,lean=0)=>k.piece({birth:T(6.62+abs(s-c[8].s1)/C.L*.05),style:'grow'},()=>{k.mat('paint','#2f3638');k.tube([P(s,o,z0),P(s+lean,o,RING0+.02)],r,7);k.box(...(q=>[q[0]-.2,q[1]-.2,z0,q[0]+.2,q[1]+.2,z0+.06])(P(s,o,0)))})
 for(const s of [2.6,8.4,13.8,21.6,27.9])post(c[8].s1+s) // read from the 2008 photograph
 for(const s of [c[7].s1+1.4,c[7].s1+5.9])post(s,-.5,.085,s<c[7].s1+3?.5:0)
 for(const [i,n] of [[1,1],[3,4],[4,3],[6,3]])for(let j=0;j<n;j++)post(c[i].s1+(c[i].s2-c[i].s1)*(j+.5)/n)
 // Over the right-hand slab the ring rides on an open grid of dark beams, braced in plan (read from the photographs of 2008 and 2012)
 const X=[-10.5,-3.9,2.05],Y=[-7.3,-1.9,3.3],zf=RING0-.03,bar=(a,b,h=.34,w=.24,d=0)=>reach(k,a,b,zf-d,L=>k.box(-w/2,-w/2,-h,L+w/2,w/2,0,''))
 const grid=[[[X[0],Y[0]],[X[2],Y[0]]],[[X[2],Y[0]],[X[2],Y[2]]],[[X[0],Y[1]],[X[2],Y[1]]],[[X[2],Y[2]],[X[1],Y[2]]],[[X[0],Y[0]],[X[0],Y[1]]],[[X[1],Y[0]],[X[1],Y[2]]]],ties=[[[X[1],Y[0]],[-8.1,Y[1]]],[[X[2],Y[0]],[-2.9,Y[1]]],[[X[2],Y[1]],[-2.8,Y[2]]]]
 grid.forEach(([a,b],i)=>k.piece({birth:T(6.655+i*.004)},()=>{k.mat('paint','#23292b');bar(a,b,.34,.24,i%2*.012)}))
 ties.forEach(([a,b],i)=>k.piece({birth:T(6.68+i*.004)},()=>{k.mat('paint','#23292b');bar(a,b,.2,.18,.06)}))
 for(const [x,y] of [[X[0],Y[1]],[X[1],Y[1]],[X[1],Y[2]],[X[0],Y[0]]])k.piece({birth:T(6.645),style:'grow'},()=>{k.mat('paint','#b9beb9');k.cylinder(x,y,z0,zf-.3,.13,.13,10,{caps:false});k.box(x-.24,y-.24,z0,x+.24,y+.24,z0+.05)})
 for(const d of [2.6,7])post(c[9].s1+d)
 // A pale plant enclosure with a rounded corner stands under it
 const E=curve([[-7.2,-6.7,0],[2.35,-6.7,2.7],[2.35,-1.4,0],[-7.2,-1.4,0]])
 k.piece({birth:T(6.45)},()=>{const h=3.2,z=Z+.12;k.mat('panel','#c3c5ca');along(k,E,breaks(E,0,E.L,2.7,.45),z,[[0,0],[0,h],[.06,h],[.06,h+.13],[-.2,h+.13]],{caps:false});k.mat('gravel','#83817a');k.prism(outline(E,.6),z,z+h+.08,{sides:false,top:true})
  k.mat('alu','#8f9796');for(const q of [.34,.68])along(k,E,breaks(E,0,E.L,5,.6),z+h*q,[[.0,-.012],[.012,-.012],[.012,.012],[0,.012]],{caps:false})
  k.mat('alu','#70797a');for(const x of [-6.4,-3.7])k.louvre(x,z+1.2,2,1.5,{y:-6.755,pitch:.13});k.frame(-7.2,-1.4,0,-90,()=>{k.use('paint','#5f6b6a',()=>k.box(1,-.05,z,2,0,z+2.1,'kb'));k.louvre(2.8,z+1.2,1.8,1.5,{y:-.055,pitch:.13})})})
 // The ring: a glazed band between metal lips over a deep soffit, one panel after another round the roof
 const cuts=[0];for(const q of c){for(const [a,b,d] of [[q.s0,q.s1,.8],[q.s1,q.s2,1.5]]){if(b-a<.05)continue;const n=max(1,round((b-a)/d));for(let i=1;i<=n;i++)cuts.push(a+(b-a)*i/n)}}
 for(let i=0;i<cuts.length-1;i++){const a=cuts[i],b=cuts[i+1],go=(a-c[8].s0+C.L*2)%C.L/C.L;k.piece({birth:T(6.7+go*.15),style:'drop'},()=>{
  k.mat('panel','#c3c8c6');along(k,C,[a,b],RING0,[[-1.05,.16],[-1.05,0],[.03,0],[.03,.1],[-.02,.11]],{caps:false});along(k,C,[a,b],RING1,[[-.02,-.12],[.03,-.11],[.03,0],[-1.05,-.1],[-1.05,-.35]],{caps:false})
  k.mat('panel','#b4bab8');along(k,C,[a,b],RING0,[[-1.03,1.45],[-1.03,.12]],{caps:false})
  const A=C.node(a),B=C.node(b),w=b-a,pt=(N,s,z,o)=>[N.x+(s)*(B.x-A.x)/w+N.m[0]*o,N.y+(s)*(B.y-A.y)/w+N.m[1]*o,z],g=.012
  k.face([pt(A,g,RING0+.09,0),pt(B,-g,RING0+.09,0),pt(B,-g,RING1-.1,0),pt(A,g,RING1-.1,0)],{batch:k.glassB,mat:GL.spandrel,tint:TINT.band,seed:.37,uv:[[i*1.47+.01,.01],[i*1.47+1.46,.01],[i*1.47+1.46,1.19],[i*1.47+.01,1.19]]})
  k.mat('flat',GASKET);k.face([pt(A,0,RING0+.09,-.16),pt(B,0,RING0+.09,-.16),pt(B,0,RING1-.1,-.16),pt(A,0,RING1-.1,-.16)])
  if(rich&&i%2===0)k.fine(()=>k.use('paint','#4d5557',()=>{const q=C.at(a);k.frame(q.x,q.y,RING0,atan2(q.n[1],q.n[0])*180/PI,()=>k.box(-1.03,-.03,-.09,.0,.03,0,'t'))}))})}
 // Aviation lights at the corners of the ring
 const red=[c[0].s0+1.5,c[4].s0+.6,c[7].s0+2.1,c[8].s0+1.9].map(s=>{const p=P(s,-.4,RING1);k.piece({birth:T(6.92),style:'pop'},()=>{k.mat('iron','#3a4143');k.cylinder(p[0],p[1],RING1-.05,RING1+.22,.07,.07,8);k.mat('lamp','#ff2a17');k.cylinder(p[0],p[1],RING1+.22,RING1+.46,.1,.08,10)});return {at:[p[0],p[1],RING1+.34],colour:[1,.1,.05],power:0,radius:3,from:6.95}}) // no power: the lamp map lies at street level and would redden the pavement below
 return {built:coated(ctx.engine,k.build(ctx.engine,{probe:false})),red}
}
// The last beam, white with green ends and the hospital's flag, lowered onto the front of the roof steel.
function lastBeam(ctx,F){
 const k=kit(ctx,'topping-out beam',47,'drop')
 inUV(k,()=>k.piece({birth:.02},()=>{const z=F[36]+.62;k.mat('paint','#dcdad0');ibeam(k,[8.7,1.1],[15.9,1.1],z,.5,.3,0);k.mat('paint','#1f7a56');for(const u of [8.7,15.1])k.box(u,.94,z-.505,u+.8,1.26,z+.004,'');k.mat('timber','#8a714f');for(const u of [9.6,15])k.box(u-.1,.7,F[36]-.17,u+.1,1.5,z-.5)
  k.mat('alu','#c3c7c4');k.tube([[12.3,1.1,z],[12.3,1.1,z+3.3]],.03,6);k.lathe([[0,0],[.06,.05],[0,.11]],12.3,1.1,z+3.3,8)
  const n=9,w=2.1,h=1.3,y=t=>1.1+.13*sin(t*7)*t,zt=t=>z+3.2-.2*t*t,q=(a,b,lo,hi,m)=>{k.mat('cloth',m);const f=[[12.33+a*w,y(a),zt(a)-h*(1-lo)],[12.33+b*w,y(b),zt(b)-h*(1-lo)],[12.33+b*w,y(b),zt(b)-h*(1-hi)],[12.33+a*w,y(a),zt(a)-h*(1-hi)]];k.face(f);k.face([f[1],f[0],f[3],f[2]].map(p=>[p[0],p[1]+.004,p[2]]))}
  for(let i=0;i<n;i++){const a=i/n,b=(i+1)/n,v=i===4,c=i>2&&i<6;q(a,b,0,.18,'#e0dfd7');q(a,b,.18,.4,v?'#1f7a56':'#e0dfd7');q(a,b,.4,.6,c?'#1f7a56':'#e0dfd7');q(a,b,.6,.82,v?'#1f7a56':'#e0dfd7');q(a,b,.82,1,'#e0dfd7')}}))
 return k.build(ctx.engine,{probe:false})
}
// By the 2020s the open plant floor is closed with louvres, and vents have replaced some sashes.
function screens(ctx,F,C,J){
 const k=kit(ctx,'plant floor screens',53,'slide'),find=key=>J.find(j=>j.key===key)
 for(const [f,a,b] of [['main',7,15],['fold',0,4],['bay',0,2],['recess',1,3],['side',2,3],['wing',6,9],['end',1,2]])for(let i=a;i<=b;i++){const c=find(f+i),p=C.at(c.s),q=C.at(J[c.n+1].s);k.side(p.x,p.y,q.x,q.y,0,w=>k.piece({birth:(i-a)/(b-a+1)*.8},()=>{k.mat('iron','#66686a');k.louvre(.012,70.12,w-.024,HEAD-70.12,{y:-.13,deep:.07,pitch:.1});k.box(.012,-.036,70.12,w-.012,-.03,HEAD,'')}))}
 for(const key in VENTS){const c=find(key),p=C.at(c.s),q=C.at(J[c.n+1].s);k.side(p.x,p.y,q.x,q.y,0,w=>{for(const i of VENTS[key])k.piece({birth:.1+i*.05},()=>{const b=F[i+1];k.mat('iron','#777a7b');k.louvre(.03,b-1.24,w-.06,1.2,{y:-.1,deep:.07,pitch:.1});k.box(.03,-.028,b-1.24,w-.03,-.02,b-.04,'')})})}
 const b=k.build(ctx.engine,{probe:false});b.uniforms.uCentre.value.set(-22,9,0,0);return b
}

export function build(ctx){
 const {site,person}=ctx,{span,TOWER}=site,F=TOWER.floors,C=curve(PLAN),J=joints(C)
 const steel=steelwork(ctx,F),floors=floorwork(ctx,F),glazing=skin(ctx,F),top=crown(ctx,F),beam=lastBeam(ctx,F),screen=screens(ctx,F,C,J),all=[steel,floors,...glazing,top.built,beam,screen]
 // The gang: on the old roof first, then two floors behind the steel
 const ask=(u,v,z,face,from,to)=>{const [x,y]=toXY(u,v);person?.('worker2000',x,y,z,{face:face+DEG,from,to})}
 for(const [u,v,f] of [[6,4,-80],[13,8.6,20],[19.6,3.4,-60],[27.2,6.2,90],[35,4,-120],[21,18,140]])ask(u,v,70.2,f,5.5,5.66)
 for(let n=0;n<21;n+=2){const p=floorOn(n)+.1;for(const [u,v,f] of [[6.5+n%3*4,3.4,-90],[21+n%5*2,4.6,-60],[37-n%4*3,13,40]])ask(u,v,F[16+n],f,p,p+.13)}
 for(const [u,v,f] of [[9.6,2.4,-100],[13.4,2.6,-70],[17.4,3,-110],[7.2,3.2,-60]])ask(u,v,F[36],f,6.21,6.4)
 let over=null
 // Four lights is all the engine has, so three at most are taken and one is left for the film
 const flood=FLOODS.slice(0,3).map(([u,v])=>{const [x,y]=toXY(u,v);return {at:{x,y:74.5,z:-y},radius:24,color:[0,0,0],haze:.9}})
 const fold=[-16.6,-16.4,100],[sx,sy]=toXY(3.45,-.1)
 return {name:'tower3',tris:all.reduce((n,b)=>n+b.tris,0),lights:[...all.flatMap(b=>b.lights),...top.red],builds:all.map(b=>[b.name,b.tris]),
  anchors:{fold,crown:[1.6,-7,150.3],roof:[-20,-6,ROOF+.12],craneBase:[...toXY(12.3,18.6),70.2],sign:[sx,sy,143],slot:[-23,-22,71.4]},
  // For the film: glass(k) drives the whole skin from 0 to 1 whatever the date; glass(null) hands it back to the calendar.
  glass(k){over=k??null},
  update(s){
   const p=s.p,g=over??span(p,CURTAIN),bare=g<1
   steel.set(bare?span(p,STEEL):0,MOVE.steel);floors.set(bare?span(p,FLOORS):0,MOVE.floors)
   for(let i=0;i<glazing.length;i++)glazing[i].set(g,i<2?MOVE.glass:MOVE.trim)
   top.built.set(span(p,CROWNED),MOVE.crown);beam.set(p<6.5?span(p,LASTBEAM):0,MOVE.beam);screen.set(span(p,SCREENED),MOVE.screen)
   const list=s.state?.points,on=bare&&p>5.505&&p<6?smooth(.2,.75,s.night)*(1-smooth(5.9,6,p)):0
   if(list)for(let i=0;i<flood.length;i++){const q=flood[i],j=list.indexOf(q);if(on>.01){q.color[0]=60*on;q.color[1]=52*on;q.color[2]=39*on;if(j<0&&list.length<3)list.push(q)}else if(j>=0)list.splice(j,1)}
  }}
}
