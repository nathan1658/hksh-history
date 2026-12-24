// The street front of 1988-93 along Wong Nai Chung Road: granite retaining wall, white-tiled parapet, stepped bastion,
// car-park mouth, clinic door and service bay, with the deck and the private drive behind them. The planters left of
// x -31 and everything under the tower belong to the podium.
// The plan lines were fitted to eighteen street panoramas taken between 2009 and 2026 (about 0.1 m), so every opening
// sits where it can be checked against a photograph.
import {MAT} from '../engine/surface.js'
import {tone} from '../engine/kit.js'
import {ask} from '../engine/util.js'
import {inside,street} from './site.js'
import * as WALL from './fittings.js'
import * as ROOF from './rooftop.js'
import * as DOOR from './furnish.js'
const {min,max,abs,hypot,ceil,round,floor,sin,cos,atan2,PI}=Math,DEG=180/PI
const TILE='#dfe0e0',CONC='#9c978c',DARK='#393836',WHITE='#dcdad3',DECK=7.14
// Wall tiles are laid on a module of 100 by 50 mm without bond, one course on end along every edge; 32 courses between the edges
// make the 1.80 m of every band here. The mosaic texture repeats at 50 mm.
const TU=.5,TV=1,EDGE=.1,ROW=.05,SHADE=[.34,.36,.38] // SHADE: light left on the undersides, where no bounce is calculated

// ---- plan lines, drawn left to right as seen from the street, so the street lies on the right-hand side of the path
class Line{
 constructor(p){
  this.p=p;const n=p.length,s=this.s=[0];for(let i=1;i<n;i++)s.push(s[i-1]+hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));this.len=s[n-1]
  this.n=p.map((q,i)=>{const a=p[max(0,i-1)],b=p[min(n-1,i+1)],x=b[1]-a[1],y=a[0]-b[0],l=hypot(x,y)||1;return [x/l,y/l]})
 }
 at(s){const S=this.s;let i=0;while(i<S.length-2&&s>S[i+1])i++;const t=(s-S[i])/(S[i+1]-S[i]||1),a=this.p[i],b=this.p[i+1],m=this.n[i],n=this.n[i+1];let x=m[0]+(n[0]-m[0])*t,y=m[1]+(n[1]-m[1])*t;const l=hypot(x,y)||1;return {s,x:a[0]+(b[0]-a[0])*t,y:a[1]+(b[1]-a[1])*t,nx:x/l,ny:y/l}}
 // Distance along the line where it first crosses plan position x.
 ofX(x){const p=this.p;for(let i=0;i<p.length-1;i++){const a=p[i][0],b=p[i+1][0];if(a!==b&&(a-x)*(b-x)<=0)return this.s[i]+(x-a)/(b-a)*(this.s[i+1]-this.s[i])}return x<p[0][0]?0:this.len}
 yAt(x){return this.at(this.ofX(x)).y}
 part(a,b){return [this.at(a),...this.p.map((q,i)=>({s:this.s[i],x:q[0],y:q[1],nx:this.n[i][0],ny:this.n[i][1]})).filter(q=>q.s>a+.01&&q.s<b-.01),this.at(b)]}
 shift(d){return new Line(this.p.map((q,i)=>[q[0]+this.n[i][0]*d,q[1]+this.n[i][1]*d]))}
}
// Smooth line through measured points; uneven spacing does not make it overshoot.
const bend=(P,step=.55)=>{
 const n=P.length,d=[],m=[],o=[];for(let i=0;i<n-1;i++)d.push(hypot(P[i+1][0]-P[i][0],P[i+1][1]-P[i][1]))
 const g=(i,k)=>(P[i+1][k]-P[i][k])/d[i];for(let i=0;i<n;i++)m.push([0,1].map(k=>i===0?g(0,k):i===n-1?g(n-2,k):(g(i,k)*d[i-1]+g(i-1,k)*d[i])/(d[i]+d[i-1])))
 for(let i=0;i<n-1;i++){const c=max(1,ceil(d[i]/step));for(let j=0;j<c;j++){const t=j/c,u=t*t,v=u*t;o.push([0,1].map(k=>(2*v-3*u+1)*P[i][k]+(v-2*u+t)*d[i]*m[i][k]+(3*u-2*v)*P[i+1][k]+(v-u)*d[i]*m[i+1][k]))}}
 o.push(P[n-1]);return new Line(o)
}
const lotY=x=>-47.4-(x-11.5)*.01946 // the surveyed lot line right of x 11.5
const STONE=bend([[-31.3,-36.15],[-28.2,-37.48],[-25.2,-38.77],[-22,-40.15],[-20,-40.95],[-18,-41.7],[-15.24,-42.7],[-14,-43.15],[-12,-43.83],[-10.9,-44.11],[-10,-44.32],[-9.2,-44.5],[-8.5,-44.6],[-7.4,-44.73],[-6.1,-44.9],[-3,-45.36],[0,-45.73],[1.9,-45.9],[2.34,-45.84],[2.62,-45.64],[2.73,-45.36]])
const JAMB=bend([[8.33,-45.3],[8.33,-46.6],[8.37,-46.86],[8.52,-47.05],[8.8,-47.16],[10,-47.3],[12,-47.5],[14.7,-47.69],[15.08,-47.71]])
const BAND=bend([[-24.45,-37.98],[-24.85,-38.36],[-24.95,-38.82],[-24.86,-39.24],[-24.56,-39.64],[-24,-39.97],[-22,-40.62],[-20,-41.31],[-18,-42],[-16,-42.67],[-14,-43.34],[-12,-44.02],[-10.2,-44.65],[-9.75,-44.8],[-9.5,-44.74],[-9.4,-44.5],[-9.4,-44.2]])
const TIER2=bend([[-21,-37.4],[-21.45,-38.3],[-21.55,-39.2],[-21.4,-40],[-21,-40.48],[-20.5,-40.7],[-19.95,-40.86],[-19,-41.18],[-18.2,-41.47]])
const WALL3=bend([[-18.2,-41.6],[-17.4,-41.94],[-16,-42.51],[-14,-43.22],[-12,-43.9],[-10.4,-44.45],[-9.85,-44.46],[-9.45,-44.05],[-9.15,-43],[-8.95,-42],[-8.75,-40.6],[-8.7,-40.1]])
const TIER3=bend([[-16.75,-37.35],[-18,-38.65],[-18.95,-39.6],[-19.4,-40.3],[-19.4,-40.75],[-19.05,-41.1],[-18.5,-41.33],[-17.9,-41.72],[-17,-42.19],[-16,-42.66],[-14,-43.36],[-12,-44.04],[-10.35,-44.61],[-9.75,-44.62],[-9.3,-44.2],[-9,-43.1],[-8.78,-42],[-8.58,-40.6],[-8.5,-39.95]])
const PAR=bend([[-9.2,-44.3],[-9.22,-44.65],[-9.05,-44.9],[-8.6,-45],[-8,-45.07],[-6,-45.48],[-4,-45.9],[-2,-46.32],[0,-46.73],[2,-47.13],[4,-47.43],[6,-47.56],[8,-47.63],[10,-47.72],[12,-47.84],[14,-47.9],[17,-47.94],[20,-47.98],[24,-48.03],[28,-48.09],[40,-48.31],[50,-48.51],[57.6,-48.66],[58.4,-48.69],[59.3,-48.88],[59.96,-49.34],[60.4,-50],[60.56,-50.92]],.9)
const PANEL=new Line([[60.56,-50.92],[66.98,-51.035],[73.4,-51.15]]),NAME=new Line([[-31.08,-36.4],[-25.29,-38.81]])
// The name wall in full: its left end turns round a quarter circle into the slope behind it.
const atName=(s,d)=>{const p=NAME.p[0],[x,y]=NAME.n[0];return [p[0]-y*s-x*d,p[1]+x*s-y*d]}, // s along the wall, d into the hill
 NAMEW=new Line([atName(.09,1.3),atName(.09,.6),...Array.from({length:9},(_,i)=>atName(.34-.25*cos(i*PI/16),.25-.25*sin(i*PI/16))),NAME.p[1]])
const PLASTER=new Line([[15.07,-47.75],[22,-47.77],[29.6,-47.79]]),RUBBLEW=new Line([[13.92,-47.67],[15.1,-47.79],[22,-47.82],[26.42,-47.83]]),BROWN=new Line([35.95,40,45,50,55,60.8].map(x=>[x,lotY(x)])),YARD=new Line([[60.8,-48.6],[68,-48.6],[77.5,-48.6]])
const VENT=new Line([[34.29,-47.86],[36.2,-47.88],[36.8,-47.62],[37.55,-47.56],[38.4,-47.66],[39.2,-47.74],[40.5,-47.78],...[44,48,52,56,60.57].map(x=>[x,lotY(x)+.1])])
// Private drive. The apron runs level from the lot line to the opening under the hall; from there a ramp comes up through the
// deck behind the bastion, on the surveyed centre line of the road.
const APRON=[[-55.6,-24.4],[-47.75,-28.15],[-45.6,-29.2],[-44.6,-28.6],[-41.6,-27.2],[-38.7,-27.1],[-35.5,-25.9],[-31.9,-23.6],[-36.5,-18.3],[-43.6,-10.4],[-48.2,-12.3],[-50.1,-14.1],[-51.6,-17.6],[-53.6,-21.4]]
const PAVE=[[-47.75,-28.15],[-47.6,-27],[-47.2,-25.8],[-46.4,-24],[-45.4,-22.4],[-44.4,-21.6],[-43.3,-21.5],[-42.4,-22.2],[-41.7,-23.8],[-41.3,-25.8],[-41,-27.5]]
const PAVEIN=[[-45.7,-29.1],[-46.3,-28.4],[-46.35,-27.5],[-45.9,-26.8],[-45.2,-26.45],[-44.5,-26.45],[-43.9,-26.7],[-43.3,-26.95],[-42.6,-27.2],[-41.8,-27.5],[-41,-27.6]]
const RAMP=new Line([[-31,-30],[-28.4,-31.8],[-25.2,-33.2],[-20.5,-33.6],[-16,-33.75],[-12,-33.85],[-9.4,-33.9],[-8.4,-33.9]]),RAMPZ=[4.25,4.55,4.95,5.6,6.22,6.78,7.11,DECK],RB=RAMP.shift(3.35).p,RA=RAMP.shift(-3.35).p
// Outline of the podium's paving and terrace in front of the main doors, which the deck meets.
const HALLEDGE=[[-29.2,-33.25],[-24.45,-29.15],[-14.3,-20.3],[-12.6,-21.3],[-10.6,-23],[-7.9,-24.3],[-4.6,-24.95],[-1.4,-25],[.9,-24.2],[3.4,-22.8],[5.6,-21.7],[8.2,-21.8],[11.9,-27.75],[11.85,-32.45],[13.3,-34.75]]
const OVAL=(rx,ry)=>Array.from({length:28},(_,i)=>{const t=i/14*PI,c=cos(t),q=sin(t);return [1.2+rx*Math.sign(c)*abs(c)**.8,-31.2+ry*Math.sign(q)*abs(q)**.8]}) // turning circle before the doors


// ---- drawing on a line
// Skin along a line from a section of [out,z] points, bottom to top: smooth lengthways, crisp across.
// kind of each facet: f field tiles, e tiles on end, u the same on an underside, p plain. zv fixes the level where a course starts.
function strip(k,line,a,b,prof,zv){
 const q=line.part(a,b)
 for(let j=1;j<prof.length;j++){
  const [o0,z0]=prof[j-1],[o1,z1,kind='p']=prof[j],H=hypot(o1-o0,z1-z0);if(H<1e-5)continue
  const no=(z1-z0)/H,nz=(o0-o1)/H,end=kind==='e'||kind==='u',su=end?TV:kind==='f'?TU:1,sv=end?TU:kind==='f'?TV:1,tint=kind==='u'?dim(TILE,SHADE):undefined,v0=zv===undefined?0:z0-zv
  for(let i=0;i<q.length-1;i++){const A=q[i],B=q[i+1],P=(p,o,z)=>[p.x+p.nx*o,p.y+p.ny*o,z],na=[A.nx*no,A.ny*no,nz],nb=[B.nx*no,B.ny*no,nz]
   k.face([P(A,o0,z0),P(B,o0,z0),P(B,o1,z1),P(A,o1,z1)],{normals:[na,nb,nb,na],uv:[[A.s*su,v0*sv],[B.s*su,v0*sv],[B.s*su,(v0+H)*sv],[A.s*su,(v0+H)*sv]],tint})}
 }
}
// Cut a stretch into pieces of about len metres that arrive one after another.
const lengths=(k,a,b,len,fn)=>{const n=max(1,round((b-a)/len));for(let i=0;i<n;i++)k.piece({},()=>fn(a+(b-a)*i/n,a+(b-a)*(i+1)/n,i))}
// Façade frame on the line between a and b: x runs along the wall, y goes into it, z is the site level.
const on=(k,line,a,b,fn,o=0)=>{const A=line.at(a),B=line.at(b),dx=B.x-A.x,dy=B.y-A.y,L=hypot(dx,dy)||1;k.frame(A.x+dy/L*o,A.y-dx/L*o,0,atan2(dy,dx)*DEG,()=>k.one(()=>fn(L)))}
// Kit primitives lay textures in metres; this turns the 50 mm mosaic drawn inside fn into the tile of this wall.
const tiled=(k,fn,zb=0)=>{const B=[k.solid,k.fineB],n=B.map(b=>b.n);fn();B.forEach((b,j)=>{for(let i=n[j];i<b.n;i++)if((b.tint[i*4+3]&63)===MAT.walltile){b.uv[i*2]*=TU;b.uv[i*2+1]=(b.uv[i*2+1]-zb)*TV}})}
// Section of a tiled band: soffit lip, course on end, field, course on end, top and back.
const bandTop=(z0,rows)=>z0+EDGE*2+rows*ROW
const bandProf=(z0,rows,th=.24,back=.9)=>{const z1=z0+EDGE,z2=z1+rows*ROW,z3=z2+EDGE;return [[-.1,z0],[0,z0,'u'],[0,z1,'e'],[0,z2,'f'],[0,z3,'e'],[-th,z3,'e'],[-th,z3-back,'f']]}
const band=(k,line,a,b,z0,rows,o={})=>{k.mat('walltile',TILE);lengths(k,a,b,o.len||2.7,(s,t)=>strip(k,line,s,t,bandProf(z0,rows,o.th,o.back)))}
const cap=(k,p,z0,rows,th=.24)=>{const f=bandProf(z0,rows,th,bandTop(z0,rows)-z0);k.use('walltile',TILE,()=>k.face(f.slice(1).map(([o,z])=>[p.x+p.nx*o,p.y+p.ny*o,z]).concat().reverse()))} // closes a left end
// Free rectangles of a wall stretch once the openings {a,b,z0,z1} are taken out; neighbours are joined again.
function runs(a,b,za,zb,open){
 const O=open.filter(o=>o.b>a&&o.a<b&&o.z1>za+.02&&o.z0<zb-.02),X=[a,b,...O.flatMap(o=>[o.a,o.b])].filter(v=>v>=a&&v<=b).sort((p,q)=>p-q),R=[]
 for(let i=0;i<X.length-1;i++){if(X[i+1]-X[i]<1e-3)continue;const m=(X[i]+X[i+1])/2;let F=[[za,zb]];for(const o of O)if(m>o.a&&m<o.b)F=F.flatMap(([p,q])=>[[p,min(q,o.z0)],[max(p,o.z1),q]].filter(v=>v[1]-v[0]>.03))
  for(const [p,q] of F){const l=R.find(r=>abs(r.b-X[i])<1e-3&&abs(r.za-p)<1e-3&&abs(r.zb-q)<1e-3);if(l)l.b=X[i+1];else R.push({a:X[i],b:X[i+1],za:p,zb:q})}}
 return R
}
// Plain wall sheet with holes; lean tilts it back from level zr.
const sheet=(k,line,{a=0,b=line.len,z0,z1,open=[],o=0,lean=0,zr=0,len=3,kind='p',zv})=>{for(const r of runs(a,b,z0,z1,open))lengths(k,r.a,r.b,len,(s,t)=>strip(k,line,s,t,[[o-(r.za-zr)*lean,r.za],[o-(r.zb-zr)*lean,r.zb,kind]],zv))}
// Joint-free patches of the two stone textures (metres), so every block gets clean stone of its own.
const CUT=[0,1.2].flatMap(u=>[0,.6,1.2,1.8].map(v=>[u+.035,v+.03,u+1.165,v+.57])),RUBBLE=[[8,140,208,440,460,720,745,1080],[158,292,75,378,398,612,635,935,958,1190],[308,438,142,468,485,768,790,1055],[458,592,28,260,278,540,560,872,895,1190],[612,742,215,478,498,740,760,1120],[762,890,35,395,415,628,650,938,955,1190],[912,1042,190,465,485,780,800,1082],[1062,1190,65,362,385,655,675,942]]
 .flatMap(([y0,y1,...x])=>{const o=[];for(let i=0;i<x.length;i+=2)o.push([x[i],y0,x[i+1],y1].map(v=>v*.002));return o})
// Mean of each rubble patch against the whole texture, so that the tint alone decides how light a stone is.
const RMEAN=[[1.21,1.16,1.1],[1.11,1.13,1.17],[1.31,1.26,1.2],[1.15,1.11,1.07],[1.11,1.12,1.16],[.88,.91,.97],[1.07,1.04,1.01],[1.05,1.06,1.08],[.98,.98,1],[1,1,1.02],[1.01,1,1],[1.19,1.17,1.15],[1.03,1.02,1.01],[.95,.94,.94],[.84,.88,.95],[.9,.89,.89],[1.08,1.07,1.06],[1.06,1.06,1.07],[1.14,1.1,1.05],[.99,1.02,1.07],[.94,.94,.93],[1,1,1.02],[1.07,1.08,1.11],[.85,.87,.92],[1.16,1.12,1.06],[1.19,1.15,1.13],[1.18,1.16,1.14]]
// Squared or rough stonework, one block at a time: a dressed face, four chamfers and a recessed joint.
function masonry(k,line,{a=0,b=line.len,rows,foot,w,open=[],tones,deep=.016,joint=.008,edge=.008,wild=.004,rough=.005,rock=0,lean=0,zr=0,mat='ashlar'}){
 if(k.detail<.6)rock=0 // flat stones on light-weight devices
 const R=k.rand,wave=(c,s)=>wild*(sin(s*2.1+c*4.7)+.6*sin(s*5.3+c*1.9)),mix=(p,q,t)=>p+(q-p)*t
 const put=(s,o,z)=>{const p=line.at(min(line.len,max(0,s))),q=o-(z-zr)*lean;return [p.x+p.nx*q,p.y+p.ny*q,z]}
 const T=typeof tones==='function'?tones:()=>tones;k.mat(mat,T(rows[0])[0])
 for(let c=0;c<rows.length-1;c++)for(const r of runs(a,b,rows[c],rows[c+1],open)){
  let s=r.a,lo=s,hi=s,first=true
  while(s<r.b-1e-3){
   let d=R.range(...w)*(R()<.06?.55:1);if(first){d*=.45+.55*R();first=false}const left=r.b-s;if(left<d*1.4)d=left>w[1]*1.12?left/2:left
   const e=s+d,end=e>r.b-1e-3,n0=end?r.b:e+R.range(-1.6,1.6)*wild,n1=end?r.b:e+R.range(-1.6,1.6)*wild,zf=(z,i,q)=>abs(z-rows[c+i])<1e-3?z+wave(c+i,q):z,A=line.at(s),B=line.at(e),M=line.at((s+e)/2)
   if(r.zb>foot(M)){
    // a block on a bend gets a curved face
    const m=hypot((A.x+B.x)/2-M.x,(A.y+B.y)/2-M.y)>.003?ceil(d/.11):1,g=joint,h=joint+edge,f=R()*rough,P=mat==='granite'?RUBBLE:CUT,pi=floor(R()*P.length),u=P[pi],hz=r.zb-r.za,q=max(1,d/(u[2]-u[0])*1.05,hz/(u[3]-u[1])*1.05),uw=d/q,uh=hz/q,u0=u[0]+R()*(u[2]-u[0]-uw),v0=u[1]+R()*(u[3]-u[1]-uh),ts=T(r.za,M.x),tn=ts[floor(R()*ts.length)],tint=P===RUBBLE?dim(tn,RMEAN[pi].map(v=>1/v)):tn,rim=dim(tint,.66),low=dim(tint,.56)
    const row=(j,z)=>[0,1].map(i=>{const [l,n]=j?[hi,n1]:[lo,n0],i0=l+(i?h:g),i1=n-(i?h:g),dz=(j?-1:1)*(i?h:g),o=[];for(let t=0;t<=m;t++){const x=mix(i0,i1,t/m);o.push(put(x,i?f:-deep,z(x)+dz))}return o})
    const [ob,ib]=row(0,x=>zf(r.za,0,x)),[ot,it]=row(1,x=>zf(r.zb,1,x)),N=t=>{const n=line.at(mix(s,e,t/m)),q=(t/m-.5)*.05,l=hypot(1,q,.03);return (v)=>[(n.nx-n.ny*q)/l,(n.ny+n.nx*q)/l,(v*.03+lean)/l]},U=t=>u0+uw*t/m
    // rock-faced stones bulge a little between their drafted edges
    const bulge=()=>{const C=m>1?m*2:3,H=3,G=[];for(let j=0;j<=H;j++)for(let i=0;i<=C;i++){const t=i/C*m,q=min(m-1,floor(t)),p=line.at(mix(s,e,i/C)),o=i&&j&&i<C&&j<H?rock*(.3+1.2*R()):0;G.push([p.nx*o,p.ny*o,0].map((v,n)=>v+mix(mix(ib[q][n],ib[q+1][n],t-q),mix(it[q][n],it[q+1][n],t-q),j/H)))}
     const at=(i,j)=>G[min(H,max(0,j))*(C+1)+min(C,max(0,i))],nor=(i,j)=>{const a=at(i-1,j),b=at(i+1,j),c=at(i,j-1),d=at(i,j+1),[x,y,z]=b.map((v,n)=>v-a[n]),[X,Y,Z]=d.map((v,n)=>v-c[n]),n=[y*Z-z*Y,z*X-x*Z,x*Y-y*X],l=hypot(...n)||1;return n.map(v=>v/l)}
     for(let j=0;j<H;j++)for(let i=0;i<C;i++){const q=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]];k.face(q.map(([a,b])=>at(a,b)),{uv:q.map(([a,b])=>[u0+uw*a/C,v0+uh*b/H]),normals:q.map(([a,b])=>nor(a,b)),tint})}}
    k.piece({},()=>{if(rock)bulge();for(let t=0;t<m;t++){const n=N(t),n2=N(t+1),a0=U(t),a1=U(t+1);if(!rock)k.face([ib[t],ib[t+1],it[t+1],it[t]],{uv:[[a0,v0],[a1,v0],[a1,v0+uh],[a0,v0+uh]],normals:[n(-1),n2(-1),n2(1),n(1)],tint});k.face([ob[t],ob[t+1],ib[t+1],ib[t]],{uv:[[a0,v0-.02],[a1,v0-.02],[a1,v0],[a0,v0]],tint:low});k.face([it[t],it[t+1],ot[t+1],ot[t]],{uv:[[a0,v0+uh],[a1,v0+uh],[a1,v0+uh+.02],[a0,v0+uh+.02]],tint:rim})}
     k.face([ob[0],ib[0],it[0],ot[0]],{uv:[[u0-.02,v0],[u0,v0],[u0,v0+uh],[u0-.02,v0+uh]],tint:rim});k.face([ib[m],ob[m],ot[m],it[m]],{uv:[[u0+uw,v0],[u0+uw+.02,v0],[u0+uw+.02,v0+uh],[u0+uw,v0+uh]],tint:rim})})
   }
   s=e;lo=n0;hi=n1
  }
 }
}
const courses=(z0,z1,h)=>{const o=[z1];while(o[0]>z0)o.unshift(o[0]-h);return o}
// Hole in a wall: reveals, a dark back, then whatever stands in it.
const hole=(k,line,q,depth,fn,{mat='concrete',colour='#8b867b',back='#1d1d1d'}={})=>on(k,line,q.a,q.b,L=>{k.use(mat,colour,()=>k.wall(0,q.z0,L,q.z1,[{x:0,z:q.z0,w:L,h:q.z1-q.z0,depth}]));if(back)k.use('flat',back,()=>k.face([[0,depth,q.z0],[L,depth,q.z0],[L,depth,q.z1],[0,depth,q.z1]]));if(fn)k.use(mat,colour,()=>fn(L))})
const hop=(line,x0,x1,z0,z1)=>({a:line.ofX(x0),b:line.ofX(x1),z0,z1})
// Pipe with eased corners.
const pipe=(k,pts,r,n=8,ease=r*2.2)=>{const o=[pts[0]];for(let i=1;i<pts.length-1;i++){const [p,q,s]=[pts[i-1],pts[i],pts[i+1]],to=(a,b)=>{const d=hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),t=min(.45,ease/d);return a.map((v,j)=>v+(b[j]-v)*t)},A=to(q,p),B=to(q,s);o.push(A,A.map((v,j)=>(v+B[j])*.25+q[j]*.5),B)}o.push(pts[pts.length-1]);k.tube(o,r,n)}
// Lid on the open end p of a tube that runs on to q; its corners are those of the tube's own ring (see Kit.tube).
const lid=(k,p,q,r,n)=>{const d=q.map((v,i)=>v-p[i]),l=hypot(...d),[x,y,z]=d.map(v=>v/l),up=abs(z)<.9,m=up?hypot(x,y):hypot(y,z),u=up?[-x*z/m,-y*z/m,m]:[m,-x*y/m,-x*z/m],v=[y*u[2]-z*u[1],z*u[0]-x*u[2],x*u[1]-y*u[0]]
 k.face(Array.from({length:n},(_,i)=>{const a=cos(i/n*2*PI)*r,b=-sin(i/n*2*PI)*r;return p.map((c,j)=>c+u[j]*a+v[j]*b)}))}
const collar=(k,x,y,z,r,h=.05)=>k.cylinder(x,y,z-h/2,z+h/2,r,r,10)
// Value at v on a broken line of [position, value] points.
const curve=(P,v)=>{let i=0;while(i<P.length-2&&v>P[i+1][0])i++;const [a,p]=P[i],[b,q]=P[i+1];return p+(q-p)*min(1,max(0,(v-a)/(b-a)))}
// Colour scaled in linear light, by one factor or one per channel (tones are stored as square roots).
const dim=(c,f)=>tone(c).map((v,i)=>min(255,round(v*Math.sqrt(f[i]??f))))
// Weathering: scales what fn draws by its place on the wall, so soot and lime fade out without an edge.
// soil: how much of what runs down the wall there clings to it, 0 to 1; the shader breaks it up into tracks.
const aged=(k,fn,f,soil)=>{const B=[k.solid,k.fineB],n=B.map(b=>b.n);fn();B.forEach((b,j)=>{for(let i=n[j];i<b.n;i++){const at=[b.pos[i*3],-b.pos[i*3+2],b.pos[i*3+1]],m=f(...at),t=i*4+3;for(let c=0;c<3;c++)b.tint[i*4+c]=min(255,round(b.tint[i*4+c]*Math.sqrt(m[c]??m)));if(soil)b.tint[t]=(b.tint[t]&63)+64*round(3*min(1,max(0,soil(...at))))}})}
// Weather louvres: posts, rails and sloping blades with a front lip, in front of a dark void.
// Without a colour they are the old bands along the street: a grey frame, umber blades with dust along the foot and black under the next one, no two bays alike;
// the dust has made their paint as dull as cloth, a gloss would throw the sun into the street.
function blades(k,line,a,b,zb,zt,{bay=.7,heavy=4,pitch=.1,deep=.07,back=.24,colour,post=.035,fill=.85,slope=.35}={}){
 const n=max(1,round((b-a)/bay)),P=k.detail<.6?pitch*2:pitch
 for(let i=0;i<n;i++){const s=a+(b-a)*i/n,t=a+(b-a)*(i+1)/n,z0=zb((s+t)/2),z1=zt
  k.piece({},()=>on(k,line,s,t,L=>{
   k.use('glow','#140e08',()=>k.face([[0,back,z0],[L,back,z0],[L,back,z1],[0,back,z1]]));k.mat(colour?'iron':'cloth',colour||'#575857');const w=i%heavy?post:post*2
   k.box(-w/2,-.015,z0,w/2,deep,z1,'kb');if(i===n-1)k.box(L-post,-.015,z0,L,deep,z1,'kb');k.box(0,-.006,z0,L,back,z0+.045,'k');k.box(0,-.006,z1-.04,L,deep,z1,'k')
   k.fine(()=>{const m=max(1,floor((z1-z0-.1)/P)),p=(z1-z0-.09)/m,all=()=>{for(let j=0;j<m;j++){const z=z0+.045+j*p;k.face([[.01,0,z],[L-.01,0,z],[L-.01,p*slope,z+p*fill],[.01,p*slope,z+p*fill]])}}
    if(colour)all();else{const dust=.75+.13*(i*7%5);k.mat('cloth','#4b4640');aged(k,all,(x,y,z)=>((z-z0-.045)/p+.1)%1<.5?dust:[.17,.16,.16])}})
  }))}
}
// Steel plate door leaf with a louvred panel and a handle.
const leaf=(k,x0,x1,z0,z1,y,colour,{vents=[],knob=0,mat='panel'}={})=>{k.mat(mat,colour);k.box(x0+.008,y,z0,x1-.008,y+.045,z1,'kb');k.fine(()=>{k.box(x0+.05,y-.012,z0+.05,x1-.05,y,z0+.085,'kb');k.box(x0+.05,y-.012,z1-.085,x1-.05,y,z1-.05,'kb')});for(const [a,b] of vents)k.louvre(x0+.12,a,x1-x0-.24,b-a,{y:y-.025,deep:.035,pitch:.06,stile:.03});if(knob)k.fine(()=>k.use('chrome','#b9b9b4',()=>k.box(knob-.02,y-.07,(z0+z1)/2-.12,knob+.02,y-.02,(z0+z1)/2+.12,'')))}
// Solid bar along x from a section of [y,z] points, counter-clockwise as seen from the right.
const bar=(k,sec,x0,x1)=>k.one(()=>{sec.forEach((a,i)=>{const b=sec[(i+1)%sec.length];k.face([[x0,...a],[x0,...b],[x1,...b],[x1,...a]])});k.face(sec.map(p=>[x1,...p]));k.face(sec.map(p=>[x0,...p]).reverse())})
const flatPoly=(k,ring,z)=>k.prism(ring,z-.3,z,{sides:false})
const loft=(k,A,B,seg=1)=>{for(let i=0;i<A.length-1;i++)for(let j=0;j<seg;j++){const m=(p,q,t)=>p.map((v,n)=>v+(q[n]-v)*t),t0=j/seg,t1=(j+1)/seg;k.face([m(A[i],B[i],t0),m(A[i],B[i],t1),m(A[i+1],B[i+1],t1),m(A[i+1],B[i+1],t0)])}}

// Round traffic mirror on a short arm.
const mirror=(k,x,y,z,deg,o={})=>k.piece(o,()=>k.frame(x,y,z,deg,()=>{const n=k.detail<.6?10:18,C=(i,r,y)=>[cos(i/n*2*PI)*r,y,sin(i/n*2*PI)*r];for(let i=0;i<n;i++){k.mat('chrome','#b9c0c2');k.face([C(i,0,-.1),C(i,.17,-.08),C(i+1,.17,-.08)]);k.face([C(i,.17,-.08),C(i,.3,-.03),C(i+1,.3,-.03),C(i+1,.17,-.08)]);k.mat('plastic','#c4602a');k.face([C(i,.3,-.035),C(i,.335,-.02),C(i+1,.335,-.02),C(i+1,.3,-.035)]);k.face([C(i,.335,-.02),C(i,.335,.03),C(i+1,.335,.03),C(i+1,.335,-.02)]);k.mat('plastic','#5d5f5e');k.face([C(i+1,.335,.03),C(i,.335,.03),C(i,0,.05)])}k.mat('iron','#6b6e6c');k.tube([[0,.04,0],[.06,.2,.04]],.018,5)}))

// Level of the ramp at a plan position, undefined beside it.
const rampZ=(x,y,w=3.35)=>{const P=RAMP.p,n=P.length-1;let b=w,z;for(let i=0;i<n;i++){const X=P[i+1][0]-P[i][0],Y=P[i+1][1]-P[i][1],t=((x-P[i][0])*X+(y-P[i][1])*Y)/(X*X+Y*Y),q=Math.min(1,Math.max(0,t));if(!i&&t<-.02||i===n-1&&t>1.02)continue;const d=Math.hypot(x-P[i][0]-X*q,y-P[i][1]-Y*q);if(d<b){b=d;z=RAMPZ[i]+(RAMPZ[i+1]-RAMPZ[i])*q}}return z}
const onApron=(x,y)=>inside(APRON,x,y),dz=(x,y)=>4-.07*min(1,max(0,((x+50)*.755+(y+26)*.656)/14))
const frontY=x=>x<-9.3?BAND.yAt(x):x<60.5?PAR.yAt(x):-51,footY=x=>x<2.7?STONE.yAt(x):x<8.4?-45.2:x<15?JAMB.yAt(x):x<29.6?-47.77:x<36?-47.9:x<60.7?lotY(x):-48.6
// Highest the natural ground may stand behind this wall: it has to stay clear of the car park, the cut and the drive.
export function bed(x,y,p){if(p<3.68)return undefined;const f=footY(x);if(x>-31.4&&x<77.6&&y>f-1.5&&y<f+(x>-12.6&&x<-6.2?3.6:1.2))return street(x,f-1)-.2;if(x>-6.6&&x<60.6&&y>f&&y<(x<10.6?-17.5:-37))return x<10.6&&y>-36?-2.6:-.8;if(x<-31)return onApron(x,y)?dz(x,y)-.15:undefined;const z=rampZ(x,y,5.4);return z!==undefined?z-.5:x<78.2&&y>f&&y<-35?DECK-.4:undefined}
// The outlines of what is hollow under the forecourt, for a ground sheet that wants to be cut along them.
export const HOLLOW=[[[-6.6,-17.5],[10.6,-17.5],[10.6,-37],[60.6,-37],[60.6,-46.4],[10.6,-46.2],[-6.6,-44]],APRON]
// The English line is cut in a book weight, which the sign lettering lacks; the site's own text face has it.
const text=async engine=>{try{const h=await ask(engine.base+'fonts/newsreader.woff2');if(h.ok){const F=new FontFace('HKSH Text',await h.arrayBuffer(),{weight:'200 800'});await F.load();document.fonts.add(F)}}catch{}}
export async function build(ctx){
 await text(ctx.engine)
 const {engine,Kit,site,signs,detail,rng,plant,person,car}=ctx,{street,span}=site
 const foot=p=>street(p.x+p.nx*.6,p.y+p.ny*.6)-.12,low=(x,y)=>street(x,y)-.45
 const along=(x,y,z)=>min(.95,max(0,.68*(x+50)/128+.24*(z-.5)/11))
 const kit=(name,seed,o={})=>new Kit({name:'frontage '+name,seed,detail,birth:along,style:'drop',painted:[1991,2007],...o}) // washed down when the drop-off was rebuilt
 // Lettering fitted to a visible width, centred at xc, zc on the current wall.
 const letters=(k,str,xc,zc,w,o={},s={})=>{const e=signs.text(str,{padX:.02,padY:.06,size:56,...o}),h=w/e.aspect;k.sign(e,xc-w/2,zc-h*.49,w,h,s)}
 const out=[]

 // ================ openings in the granite wall, by plan position
 const SQ=hop(STONE,-25,-24.85,5.07,5.22),SLIT=hop(STONE,-22.79,-22.34,3.32,5.29),VDOOR=hop(STONE,-21.5,-19.5,2.8,5.1),STEEL1=hop(STONE,-19.22,-17.27,2.4,5.42),STEEL2=hop(STONE,-15.42,-13,2.2,5.28),LONG=hop(STONE,-17.02,-12.98,5.44,6.1)
 const WINA=hop(STONE,-10.2,-9.75,4.94,5.5),WINB=hop(STONE,-8.91,-8.42,4.95,5.51),DUCT=hop(STONE,-7.8,-7.48,6.2,6.51),NICHE=hop(STONE,-10.6,-8.21,1.7,4.56),L1=hop(STONE,-6.05,-2.88,4.85,6.5),L2=hop(STONE,-1.68,1.65,4.76,6.5),GRID=hop(STONE,-.53,.1,2.34,2.96),RED=hop(STONE,.46,1.43,1.3,3.34)
 const HOLES=[SQ,SLIT,VDOOR,STEEL1,STEEL2,LONG,WINA,WINB,DUCT,NICHE,L1,L2,GRID,RED]
 const WIN1=hop(PLASTER,15.42,18.68,5.04,5.75),WIN2=hop(PLASTER,19.1,22.64,5.04,5.75),WIN3=hop(PLASTER,24.02,26.08,4.46,5.12),PIPESLOT=hop(BROWN,39.5,39.92,-.5,3.8)
 const YH=[hop(YARD,62.03,63.03,1.59,2.37),hop(YARD,63.27,65.71,-.2,2.32),hop(YARD,65.9,66.9,1.61,2.38),hop(YARD,68.4,69.5,-.2,2.3),hop(YARD,70.1,74,-.2,2.6),hop(YARD,63.85,65.55,3.9,5.05),hop(YARD,69.9,72.4,3.8,6.3),hop(YARD,61.05,69.7,5.36,6.57)]
 const cpFloor=y=>y<-45.6?1.62-.08*(y+45.6):1.62-.125*(y+45.6),cpRoof=y=>5.86-max(0,y+36)*.14

 // ================ 1 temporary works: hoarding, sheet piles with struts, bamboo scaffold
 const temporary=()=>{
  const k=kit('works',31,{style:'grow',birth:(x,y,z)=>.1+.25*(x+45)/125}),R=k.rand
  const H=new Line([[-41,-35.4],[-31,-39.4],[-20,-43.9],[-10,-47],[0,-48.6],[12,-49.6],[40,-50],[60,-50.4]])
  for(let s=0;s<H.len-2.4;s+=2.44){const x=H.at(s+1.2).x;if(x>1.5&&x<9.5)continue
   k.piece({},()=>on(k,H,s,s+2.42,L=>{const p=H.at(s+1.2),z=street(p.x,p.y)-.1;k.mat('panel',R()<.12?'#8f8b7d':'#5f7a6d');k.box(0,0,z+.12,L,.035,z+2.5,'b');k.fine(()=>{for(let i=1;i<12;i++)k.box(L*i/12-.02,-.02,z+.15,L*i/12+.02,0,z+2.45,'kb')})
    k.mat('timber','#8d7350');k.box(0,.035,z,.08,.12,z+2.55);k.box(0,.035,z+.6,L,.1,z+.7);k.box(0,.035,z+2.1,L,.1,z+2.2);k.box(.98,.035,z,1.06,.12,z+2.5);k.mat('concrete',CONC);k.box(-.24,.05,z,.32,.24,z+.42);k.box(.8,.05,z,1.24,.24,z+.42)}))} // posts set in blocks, no struts: people walk behind the boards
  // sheet piles along the back and the ends of the cut, walings and struts to the new wall; they are cut off below the slab of the deck
  const zig=(x0,y0,x1,y1,z0,head)=>{const L=hypot(x1-x0,y1-y0),n=round(L/.42),dx=(x1-x0)/L,dy=(y1-y0)/L,P=[];for(let i=0;i<=n;i++){const o=i%4<2?.13:-.13;P.push([x0+(x1-x0)*i/n+dy*o,y0+(y1-y0)*i/n-dx*o])}
   k.mat('rust','#65513f');for(let i=0;i<n;i+=6){const q=P.slice(i,i+7);if(q.length>1)k.piece({birth:.34+.2*R()},()=>{const top=head+R()*.35;k.sweep([[0,z0],[0,top]],q,0,{ends:false});k.sweep([[.02,z0],[.02,top],[0,top]],[...q].reverse(),0,{ends:false})})}}
  zig(12.6,-38.6,60,-38.6,-.4,6.4);zig(9.4,-38.6,12.6,-38.6,-.4,6.1);zig(9.4,-46.4,9.4,-38.6,-.4,6.1);zig(-6.4,-24,9.4,-24,-3,6.4)
  k.mat('steel','#7a5b45');for(const z of [2.4,5.2])for(let x=9.8;x<59;x+=8.2)k.piece({birth:.6},()=>{k.box(x,-39.06,z-.15,x+8.1,-38.76,z+.15,'')})
  for(let x=13;x<59;x+=6)for(const z of [2.4,5.2])k.piece({birth:.68,style:'drop'},()=>k.tube([[x,-39,z],[x,-47.3,z]],.16,8))
  // bamboo scaffold in front of the parapet, tied back with short poles
  const scaffold=(line,s0,s1,top)=>{const I=line.shift(.42),O=line.shift(1.25),f=s1/line.len;let n=0
   for(let s=s0;s<=s1;s+=1.55){const u=s/line.len;for(const L of [I,O]){const p=L.at(u*L.len);if(p.x>2.6&&p.x<8.6&&L===O)continue;k.piece({birth:.74+.1*R()},()=>k.use('bamboo',R()<.5?'#a88c58':'#93794a',()=>k.tube([[p.x,p.y,street(p.x,p.y)-.05],[p.x+R.range(-.05,.05),p.y,top+R.range(.1,.7)]],.045,5)))}
    const p=I.at(u*I.len),q=O.at(u*O.len);if(n++%2===0)for(let z=2.9;z<top;z+=1.75)k.piece({birth:.86},()=>k.use('bamboo','#9c8250',()=>k.tube([[p.x,p.y,z],[q.x,q.y,z]],.035,4)))}
   for(let z=2.8;z<top;z+=1.75)for(const L of [I,O]){const a=s0/line.len*L.len,b=f*L.len;for(let s=a;s<b-1;s+=4.4)k.piece({birth:.8+.1*z/11},()=>{const p=L.at(s),q=L.at(min(b,s+5));k.use('bamboo','#a0864f',()=>k.tube([[p.x,p.y,z+R.range(-.04,.04)],[q.x,q.y,z+R.range(-.04,.04)]],.04,5))})}}
  scaffold(BAND,1.4,BAND.len-.8,12.6);scaffold(PAR,1.2,PAR.ofX(57),9.1)
  // stacks of tiles, sacks, reinforcement and timber waiting on the ground behind
  for(const [x,y] of [[20,-40.6],[33,-41.2],[47,-40.4],[-4,-41]])k.piece({birth:.8+.0035*x},()=>{k.mat('timber','#8a7049');k.box(x,y,DECK,x+1.2,y+1,DECK+.14,'');k.mat('cloth','#a39a86');for(let j=0;j<4;j++)for(let i=0;i<3;i++)k.box(x+.02+i*.4,y+.05,DECK+.14+j*.13,x+.38+i*.4,y+.95-j*.05,DECK+.26+j*.13,'')
   k.mat('rust','#7b4f36');for(let i=0;i<7;i++)k.tube([[x+2,y+i*.07,DECK+.05],[x+7,y+i*.07+.05,DECK+.05]],.016,4)})
  return k.build(engine,{probe:false})
 }

 // ================ 2 concrete: retaining wall, car-park tunnel, columns, beams, deck slab, parapet and bastion cores
 const structure=()=>{
  const k=kit('structure',32,{painted:[1991],style:'grow',birth:(x,y,z)=>min(.95,.6*(x+45)/123+.34*max(0,z)/12.5)});k.mat('concrete',CONC)
  const wall=(line,a,b,z0,z1,open,lean=0)=>{sheet(k,line,{a,b,z0,z1,open,o:-.06,lean,zr:2});for(const r of runs(a,b,z0,z1,open))lengths(k,r.a,r.b,3,(s,t)=>strip(k,line,s,t,[[-.06-(r.zb-2)*lean,r.zb-.012],[-.42-(r.zb-2)*lean,r.zb-.012]]))
   const back=line.shift(-.42),flip=new Line([...back.p].reverse()),q=flip.len/line.len,over=s=>{const p=line.at(s);return flip.len-back.ofX(p.x-.42*p.nx)};sheet(k,flip,{a:flip.len-b*q,b:flip.len-a*q,z0,z1,open:open.map(o=>({...o,a:over(o.b),b:over(o.a)})),len:4})
   // raw openings, a finger's breadth behind the finished reveals
   if(!lean)for(const o of open)k.piece({},()=>on(k,line,o.a-.01,o.b+.01,L=>{const p=o.z0-.01,t=o.z1+.01;k.face([[0,.06,p],[0,.42,p],[0,.42,t],[0,.06,t]]);k.face([[L,.42,p],[L,.06,p],[L,.06,t],[L,.42,t]]);k.face([[L,.06,t],[0,.06,t],[0,.42,t],[L,.42,t]]);k.face([[0,.06,p],[L,.06,p],[L,.42,p],[0,.42,p]])}))}
  const s1=STONE.ofX(-30.5),s2=STONE.ofX(-25)
  wall(STONE,0,s1,2.4,6.34,[]);wall(STONE,s1,s2,2.4,7.2,[SQ]);wall(STONE,s2,STONE.len,1.2,6.66,HOLES);wall(JAMB,.05,JAMB.len,.7,6.62,[])
  wall(PLASTER,0,PLASTER.len,.4,6.6,[WIN1,WIN2,WIN3]);k.piece({},()=>on(k,PLASTER,PLASTER.len-.4,PLASTER.len,L=>k.face([[L,.06,.4],[L,.42,.4],[L,.42,6.6],[L,.06,6.6]])));wall(BROWN,.05,BROWN.len,-.4,5.46,[PIPESLOT],.06);wall(YARD,0,YARD.len,-.2,6.55,YH)
  // a dark back and floor behind the openings of the service bay: before doors and shutters come one would look through under the hill
  k.piece({birth:.02},()=>k.use('concrete','#3d3a35',()=>{k.face([[60.86,-47.3,-.3],[77.42,-47.3,-.3],[77.42,-47.3,6.6],[60.86,-47.3,6.6]]);k.face([[60.86,-48.6,.3],[77.42,-48.6,.3],[77.42,-47.3,.3],[60.86,-47.3,.3]])}))
  // parapet and bastion cores, a finger's breadth inside the tiles
  const core=(line,a,b,z0,z1,t=.2)=>lengths(k,a,b,3,(s,u)=>strip(k,line,s,u,[[-t,z0],[-.016,z0+.012],[-.016,z1-.012],[-t,z1-.012],[-t,z0]]))
  core(BAND,0,BAND.len,6.62,bandTop(6.62,32));core(TIER2,0,TIER2.len,8.78,bandTop(8.78,32));core(WALL3,0,WALL3.len,8,10.8);core(TIER3,0,TIER3.len,10.74,bandTop(10.74,32));core(PAR,0,PAR.ofX(15.2),6.64,bandTop(6.64,32));core(PAR,PAR.ofX(15.55),PAR.len,6.64,bandTop(6.64,32));core(PANEL,0,PANEL.len,6.58,bandTop(6.58,34))
  // bastion floors
  for(const [z,l] of [[8.24,BAND],[10.4,TIER2],[10.97,TIER3]])k.piece({},()=>k.prism([...l.shift(-.15).p,...(l===TIER3?[[-8.7,-40.05],[-16.7,-37.4]]:l===TIER2?[[-18.2,-40.4],[-16.8,-37.45]]:[[-9.6,-43.4],[-16.8,-37.5]])],z-.2,z,{bottom:true}))
  // footing, columns, beams and slab of the deck, bay by bay toward the temple
  k.mat('concrete','#8f8a80')
  for(let x=9.6;x<59;x+=8.2)k.piece({birth:.02+.4*(x-9)/50},()=>k.box(x,-47.3,.05,min(60,x+8.2),-38.8,.4))
  for(let x=13;x<76;x+=6){const b=.08+.5*(x-12)/66;for(const y of [-45,-40.2])k.piece({birth:b,style:'grow'},()=>k.box(x-.25,y-.25,.3,x+.25,y+.25,6.2));k.piece({birth:b+.1,style:'slide'},()=>k.box(x-.2,-47.4,6.18,x+.2,-37.2,6.8,''))}
  // deck slab in strips, following the back of the parapet, with a gap where the ramp comes up
  const slab=(q,b)=>k.piece({birth:b,style:'slide'},()=>k.prism(q,6.78,7.08,{bottom:true})),in0=PAR.shift(-.27),north=x=>x<-9.4?-37.3:x<5.6?-25.2:x<11.7?-22-(x-5.6)*.98:x<15.4?-34.6:-36.2
  for(let x=-8.6;x<60.8;x+=2.9){const e=min(60.8,x+2.88),y=north((x+e)/2);slab([[x,in0.yAt(x)],[(x+e)/2,in0.yAt((x+e)/2)],[e,in0.yAt(e)],[e,y],[x,y]],.24+.5*(x+9)/86)}
  for(let x=60.8;x<77.4;x+=2.9){const e=min(77.5,x+2.88),y=x<73?-50.75:-48.3;slab([[x,y],[e,y],[e,-36.2],[x,-36.2]],.7+.2*(x-60)/18)}
  const wallA=new Line(RA),north0=x=>wallA.yAt(x)+.24 // the slab ends inside the wall of the ramp
  for(let x=-24;x<-9.4;x+=2.9){const e=min(-9.42,x+2.88),f=q=>max(-29.7,min(-20.6,-29.15+(q+24.45)*.872))+.2;slab([[x,north0(x)],[e,north0(e)],[e,min(-23.8,f(e))],[x,min(-23.8,f(x))]],.3)}
  // ramp: floor slab, both walls and the beam over its mouth
  const SB=RAMP.shift(3.365).p,SA=RAMP.shift(-3.365).p // a finger behind the kerbs
  for(let i=0;i<RB.length-1;i++)k.piece({birth:.1+.06*i,style:'grow'},()=>{const [a,b,c,d]=[SB[i],SB[i+1],SA[i+1],SA[i]],z=RAMPZ[i],w=RAMPZ[i+1];k.face([[...a,z-.05],[...b,w-.05],[...c,w-.05],[...d,z-.05]]);k.face([[...b,w-.3],[...a,z-.3],[...a,7.08],[...b,7.08]]);k.face([[...a,z-.3],[...b,w-.3],[...b,7.08],[...a,7.08]]);k.face([[...d,z-.3],[...c,w-.3],[...c,7.08],[...d,7.08]])})
  // car-park tunnel: floor and side walls fall into the hill
  k.mat('concrete','#a9a498');const Y=[-47.6,-45.6,-45.1,-43,-41,-38.5,-36,-31,-26,-21.5],deep=(x,y,z)=>curve([[-46.5,1],[-44,.72],[-40,.46],[-34,.3],[-24,.2]],y)*curve([[1.5,1],[5.8,.8]],z)
  aged(k,()=>{for(let i=0;i<Y.length-1;i++){const [a,b]=[Y[i],Y[i+1]],fa=cpFloor(a),fb=cpFloor(b),x0=i<2?2.73:0,x1=i<2?8.33:8.55
   k.piece({birth:.12+.05*i,style:'show'},()=>k.use('asphalt','#55534f',()=>k.face([[x0,a,fa],[x1,a,fa],[x1,b,fb],[x0,b,fb]])))
   if(i>1)k.piece({birth:.2+.05*i},()=>{const ra=cpRoof(a),rb=cpRoof(b);k.mat('paintwall','#c6c3b8');k.face([[8.55,a,fa],[8.55,b,fb],[8.55,b,rb],[8.55,a,ra]].reverse());k.face([[0,b,fb],[0,a,fa],[0,a,ra],[0,b,rb]].reverse());k.mat('paintwall','#7d8079');k.face([[0,b,rb],[8.55,b,rb],[8.55,a,ra],[0,a,ra]]);k.mat('concrete','#a5a298');k.face([[0,a,ra+.15],[8.55,a,ra+.15],[8.55,b,rb+.15],[0,b,rb+.15]]);if(i===2)k.face([[0,a,ra],[8.55,a,ra],[8.55,a,6.8],[0,a,6.8]]) // rough top, which shows until the deck is laid, and a lintel up to the deck
    if(i>5&&i<9){k.mat('concrete','#a5a298');k.box(1.5,b-.25,fb-.3,1.95,b+.2,rb+.1);k.box(0,b-.18,rb-.32,8.55,b+.18,rb,'t');k.mat('paint','#a5861f');k.box(1.48,b-.27,fb,1.97,b+.22,fb+1)}})}
   k.piece({birth:.5},()=>{k.mat('paintwall','#b9b6ab');k.face([[0,-21.5,-1.7],[8.55,-21.5,-1.7],[8.55,-21.5,4.3],[0,-21.5,4.3]])})},deep)
  k.piece({birth:.5},()=>{k.mat('paintwall','#9a978e');k.box(0,-45.2,.8,2.73,-45,6.6,'')})
  return k.build(engine)
 }

 // ================ 3 the visible wall: stone, tile bands, bastion, planters, clinic front, service bay
 const envelope=()=>{
  const k=kit('wall',33),R=k.rand
  const lift=(l,f,q=[1])=>l.map((c,i)=>dim(c,(f.map?f:[f,f,f]).map(v=>v*q[i%q.length]))),calm=(l,q=.5)=>{const m=[0,1,2].map(i=>l.reduce((s,c)=>s+c[i],0)/l.length);return l.map(c=>c.map((v,i)=>round(v+(m[i]-v)*q)))},odd=[1.02,.96,1.06,.92,.985,1.03,.88,1.005],grey=calm(lift(['#b3ada2','#ada69b','#b9b2a7','#a59e93','#aba49b','#b7ad9f','#9b958c','#b2aca3'],[1.42,1.53,1.74],odd)),buff=calm(lift(['#b3a99a','#aba091','#b9ae9e','#a49a8c','#afa394','#b6ac9f','#9d9487','#b1a796'],[1.35,1.47,1.7],odd))
  const cool=calm(lift(['#aeaca6','#a4a29c','#b4b2ac','#9c9a94','#b0ada4','#a8a59d'],[.98,1,1.02],[1.05,.91,1.15,.8,1,.95]),.35),brown=lift(['#b5a996','#aca08e','#bdb19f','#b0a491','#b8ab96','#a89d8c','#c1b5a2','#b3a590','#ada190','#b9aa94'],[.67,.66,.68],[1.05,.92,1.1,.95,1.06,.83,1.14,.98,.88,1.08]),earth=lift(['#958b82','#8a8178','#9f9489','#948871','#857c74','#9b9085','#a39885','#908574'],[.57,.6,.64],[1.1,.85,1.2,.95,.78,1.06,1.15,.9])
  const level=(a,b)=>{const o=[b];for(let z=6.14;z>a-.415;z-=.415)o.unshift(z);return o} // courses of 0.415 m, one joint at 6.14
  // --- squared granite, left of the car park. Soot gathers under the soffit, splash along the foot, runs below a few leaking joints
  const LEAK=[[-9.1,.45,5.3,.45],[-6.35,.25,4.9,.68],[-2.3,.3,4.3,.7],[-13.75,.3,5.2,.68],[-20.5,.3,4.2,.74],[-23.5,.25,4.6,.8],[-26.9,.3,3.6,.8]],grime=(x,y,z)=>{let m=curve([[0,.7],[.45,.9],[1,1]],z-street(x,y-.6))*curve([[5.8,1],[6.5,.8]],z);for(const [c,w,e,d] of LEAK)m*=1-(1-d)*max(0,1-abs(x-c)/w)*curve([[e-.7,0],[e+.3,1]],z);return m}
  const drip=(x,y,z)=>{let q=.34*curve([[5.6,0],[6.5,1]],z);for(const [c,w,e,d] of LEAK)q=max(q,(1.45-d)*max(0,1-abs(x-c)/(w*1.9))*curve([[e-1,0],[e+.5,1]],z));return q}
  // stones laid out with a throw of their own; the common one runs on n places, so that the wall right of them keeps the pattern it was checked in
  const aside=(n,fn)=>{const r=k.rand;k.rand=rng(61);fn();k.rand=r;for(let i=0;i<n;i++)r()}
  const s1=STONE.ofX(-30.5),s2=STONE.ofX(-25),s3=STONE.ofX(2.12),hew={foot,w:[.33,.48],rock:.0075,wild:.0045,edge:.0055,joint:.0095},bed='#5f5c54';k.mat('concrete',bed)
  sheet(k,STONE,{b:s1,z0:2.4,z1:6.4,o:-.014});sheet(k,STONE,{a:s1,b:s2,z0:2.4,z1:7.33,open:[SQ],o:-.014});sheet(k,STONE,{a:s2,z0:1.2,z1:6.66,open:HOLES,o:-.014})
  aged(k,()=>{const ts=(z,x)=>x<-17?grey:buff;aside(2442,()=>{masonry(k,STONE,{...hew,b:s1,rows:level(2.4,6.4),tones:ts});masonry(k,STONE,{...hew,a:s1,b:s2,rows:[...level(2.4,6.55),6.97,7.33],open:[SQ],tones:ts})});masonry(k,STONE,{...hew,a:s2,b:s3,rows:level(1.32,6.66),open:HOLES,tones:ts});masonry(k,STONE,{a:s3,rows:level(1.32,6.66),foot,w:[.16,.24],tones:ts})},grime,drip)
  aside(388,()=>{}) // likewise for the planters and copings that follow
  // left of the name wall the stone ends lower, level with the planter beside it; right of it a pier stands as high as the wall
  k.piece({},()=>k.use('ashlar',grey[1],()=>k.prism([atName(-.3,.125),atName(.36,.125),atName(.36,1.2),atName(-.3,1.2)],6.34,6.4)));k.piece({},()=>k.use('ashlar',grey[2],()=>k.prism([atName(6.27,.09),atName(6.62,.09),atName(6.62,.5),atName(6.27,.5)],7.27,7.33)))
  // --- the piece right of the car park: even stones, rust-stained under the louvres; above the ledge it runs on to the tiled wall
  const J1=JAMB.ofX(8.9),J2=JAMB.ofX(13.92),stain=lift(['#a0977f','#978e78','#a69d87','#938b77'],[.72,.7,.68],[1,.85,1.12,.92]),jr=Array.from({length:13},(_,i)=>.912+.448*i),jt=z=>z>4.9?stain:cool;k.mat('concrete','#5f5c54');sheet(k,JAMB,{z0:.7,z1:6.62,o:-.014})
  masonry(k,JAMB,{b:J1,rows:[...jr,6.62],foot,w:[.17,.26],tones:cool});aged(k,()=>{masonry(k,JAMB,{a:J1,b:J2,rows:jr.slice(0,7),foot,w:[.36,.47],tones:cool,rock:.008,wild:.0045,edge:.0055,joint:.0095});masonry(k,JAMB,{a:J1,rows:[...jr.slice(6),6.62],foot,w:[.36,.47],tones:jt,rock:.008,wild:.0045,edge:.0055,joint:.0095})},(x,y,z)=>curve([[0,.7],[.5,.92],[1,1]],z-street(x,y-.6)),(x,y,z)=>.3+.5*max(0,1-abs(x-11.4)/.5)*curve([[2.6,0],[4.6,1]],z)+.45*max(0,1-abs(x-13.2)/.35)*curve([[1.6,0],[4,1]],z)+.4*max(0,1-abs(x-9.7)/.3)*curve([[3,0],[5,1]],z))
  k.piece({},()=>on(k,JAMB,JAMB.ofX(10.2),JAMB.ofX(10.6),()=>{k.use('flat','#30150f',()=>k.box(.15,-.004,3.82,.235,.002,3.93,'k'));k.use('stucco','#cbc6b8',()=>{k.box(.13,-.007,3.935,.27,.002,4,'k');k.box(.245,-.006,3.8,.29,.002,3.95,'k')})}))
  // --- brown rubble under the tiled wall: rough stones in wandering courses with light pointing, a stone ledge on top
  const rows=[.55];while(rows[rows.length-1]<3.05)rows.push(rows[rows.length-1]+R.range(.27,.44));rows.push(3.45)
  k.mat('concrete','#7d766a');sheet(k,RUBBLEW,{z0:.45,z1:3.45,o:-.022});masonry(k,RUBBLEW,{rows,foot,w:[.32,.78],tones:earth,mat:'granite',deep:.02,joint:.011,edge:.016,wild:.03,rough:.018,rock:.014})
  k.mat('concrete','#928979');lengths(k,RUBBLEW.ofX(14.27),RUBBLEW.len,2.6,(a,b)=>strip(k,RUBBLEW,a,b,[[-.02,3.45],[.09,3.45],[.09,3.6],[.07,3.62],[-.1,3.62]]));k.piece({},()=>on(k,RUBBLEW,RUBBLEW.ofX(14.265),RUBBLEW.ofX(14.3),()=>k.box(0,-.09,3.45,.03,.1,3.62,'tbkr')))
  // --- battered brown stone wall toward the temple
  // weep holes in three staggered rows, pale lime below some of them, soot running down from the slab, rust along the top course
  const WEEP=[[3.86,42.6],[2.29,40.75],[.95,42.3]].flatMap(([z,x0],i)=>Array.from({length:7},(_,j)=>[x0+3.1*j,z,(i*5+j*3)%4<2?1:.25])).filter(([x])=>x<60&&abs(x-39.7)>.6)
  const SOOT=[[37.3,.42,2.6,.56],[41.2,.24,3.9,.66],[43.7,.36,2.3,.46],[44.85,.4,2.9,.52],[46.4,.2,3.6,.54],[47.9,.2,3.7,.6],[50.6,.36,2.9,.58],[51.8,.34,3.4,.66],[53.6,.42,3.7,.64],[55.5,.26,3.4,.54],[57,.36,2.3,.56],[60.25,.75,-.4,.56]]
  const worn=(x,y,z)=>{const m=[1,1,1],by=(...f)=>f.forEach((v,i)=>m[i]*=v),t=curve([[5.02,0],[5.07,1]],z),g=curve([[3,0],[4.6,1]],z);by(1-.24*t,1-.28*t,1-.33*t);by(1-.12*g*(1-t),1-.08*g*(1-t),1-.04*g*(1-t));const f=curve([[0,.72],[.5,.94],[1,1]],z-street(x,y-.6));by(f,f,f)
   for(const [c,w,e,d] of SOOT){const q=1-(1-d)*min(1,1.5*max(0,1-abs(x-c-.07*sin(z*4.3+c))/(w*(.55+.45*curve([[e,0],[5,1]],z)))))*curve([[e-.6,0],[e+1,1]],z);by(q,q+.03*(1-q),q+.08*(1-q))}for(const [c,h,q] of WEEP)if(z<h&&z>h-1.5&&abs(x-c)<.24){const b=q*(1-abs(x-c)/.24)*(1-(h-z)/1.5);by(1+.5*b,1+.62*b,1+.95*b)}return m}
  k.mat('concrete','#938b7c');aged(k,()=>{for(let i=-1;i<11;i++)sheet(k,BROWN,{z0:i<0?-.4:i*.5-.04,z1:i*.5+.46,open:[PIPESLOT],o:-.009,lean:.06,zr:2,len:.45});masonry(k,BROWN,{rows:courses(-.2,5.46,.4),foot,w:[.3,.6],open:[PIPESLOT],tones:brown,mat:'granite',deep:.013,joint:.0115,edge:.011,rough:.01,rock:.016,lean:.06,zr:2,wild:.016})},worn,(x,y,z)=>{let q=.42*curve([[3.4,0],[5,1]],z);for(const [c,w,e,d] of SOOT)q=max(q,(1.5-d)*max(0,1-abs(x-c)/(w*1.7))*curve([[e-1.2,0],[e+.6,1]],z));return q})
  k.mat('concrete','#8d7f6b');lengths(k,0,BROWN.len,3,(a,b)=>strip(k,BROWN,a,b,[[-.012-.2076,5.462],[-.62,5.462]]))
  k.fine(()=>{for(const [x,z] of WEEP)on(k,BROWN,BROWN.ofX(x-.1),BROWN.ofX(x+.1),L=>{const P=[];for(let i=0;i<10;i++)P.push([L/2+cos(i*PI/5)*.037,-.03,z+sin(i*PI/5)*.037]);k.use('flat','#15120d',()=>k.face(P))},-(z-2)*.06)})

  // --- white-tiled bands
  band(k,BAND,0,BAND.len,6.62,32);band(k,PAR,0,PAR.ofX(15.2),6.64,32,{back:1.32});band(k,PAR,PAR.ofX(15.55),PAR.len,6.64,32,{back:1.32});band(k,PANEL,0,PANEL.len,6.58,34,{len:3.2})
  k.piece({},()=>{const a=PAR.ofX(15.2),b=PAR.ofX(15.55),z=bandTop(6.64,32);on(k,PAR,a,b,L=>{k.mat('concrete','#8f877a');k.wall(0,6.64,L,8.262,[{x:0,z:6.64,w:L,h:1.62,depth:.11}]);k.face([[0,.11,6.64],[L,.11,6.64],[L,.11,8.26],[0,.11,8.26]]);tiled(k,()=>{k.mat('walltile',TILE);k.box(0,0,8.26,L,.24,z,'k')})})})
  // the return at the right end hangs free, so its back goes down to the edge and it has an underside
  const right=new Line([[73.4,-51.15],[73.4,-48.6]]);k.mat('walltile',TILE);k.piece({},()=>{strip(k,right,0,right.len,bandProf(6.58,34));strip(k,right,.1,right.len,[[-.24,7.58],[-.24,6.58,'f'],[-.1,6.58,'u']])});k.piece({},()=>cap(k,PANEL.at(0),6.58,34,.3))
  // groove between bastion and parapet
  tiled(k,()=>{k.mat('walltile',TILE);k.box(-9.75,-44.42,6.62,-8.95,-44.3,8.42,'kb')},6.62)
  // soffit between the parapet and the wall below it
  const inner=x=>x<2.8?STONE.yAt(x)+.1:x<8.42?-45.2:x<15?JAMB.yAt(x)+.1:x<29.6?-47.7:x<36?-47.78:lotY(x)+.7,soff=(x0,x1,tile)=>lengths(k,x0,x1,2.6,(a,b)=>{const n=ceil((b-a)/.65),z=6.655;for(let i=0;i<n;i++){const p=a+(b-a)*i/n,q=a+(b-a)*(i+1)/n,A=[p,PAR.yAt(p)+.03,z],B=[q,PAR.yAt(q)+.03,z],C=[q,inner(q),z],D=[p,inner(p),z];k.face([D,C,B,A],{uv:tile?[D,C,B,A].map(v=>[v[0]*TU,v[1]*TV]):undefined})}})
  k.mat('walltile',dim(TILE,SHADE));soff(-9.05,8.4,1);k.mat('paint','#3b3734');soff(8.4,58.4,0);lengths(k,60.6,73.35,3.2,(a,b)=>{k.mat('walltile',dim('#bdbcb4',.4));k.face([[a,-50.67,6.595],[b,-50.67,6.595],[b,-51.1,6.595],[a,-50.88,6.595]],{uv:[[a*TU,0],[b*TU,0],[b*TU,.43*TV],[a*TU,.3*TV]]});k.mat('flat','#1d1b19');k.face([[b,-50.67,6.595],[a,-50.67,6.595],[a,-50.67,6.76],[b,-50.67,6.76]]);k.face([[a,-48.6,6.76],[b,-48.6,6.76],[b,-50.67,6.76],[a,-50.67,6.76]])})
  k.piece({},()=>{k.mat('walltile','#bdbcb4');k.face([[60.57,-49.5,6.593],[60.9,-49.5,6.593],[60.9,-50.67,6.593],[60.57,-50.67,6.593]])})
  k.mat('paint','#3a3633');k.piece({},()=>k.face([[60.6,-48.4],[60.6,-50.86],[60.45,-49.98],[60,-49.29],[59.3,-48.8],[58.3,-48.6],[58.3,-47.9]].map(p=>[...p,6.655])));k.mat('walltile',dim(TILE,SHADE));lengths(k,.6,BAND.len-.3,2.6,(a,b)=>{const q=BAND.part(a,b);for(let i=0;i<q.length-1;i++){const [A,B]=[q[i],q[i+1]],f=(p,o)=>[p.x+p.nx*o,p.y+p.ny*o,6.63];k.face([f(A,-.75),f(B,-.75),f(B,-.02),f(A,-.02)])}})

  // --- bastion, two more tiers set back above the band
  k.mat('walltile',TILE);band(k,TIER2,0,TIER2.len,8.78,32,{th:.3,len:2.2});k.mat('walltile',dim('#c9c4b8',.62));lengths(k,0,TIER2.len,2.4,(a,b)=>strip(k,TIER2,a,b,[[-.34,8.15],[-.34,8.8,'f']],8.15));k.mat('walltile',dim(TILE,SHADE));k.piece({},()=>{const q=TIER2.part(0,TIER2.len);for(let i=0;i<q.length-1;i++){const f=(p,o)=>[p.x+p.nx*o,p.y+p.ny*o,8.79];k.face([f(q[i],-.36),f(q[i+1],-.36),f(q[i+1],-.08),f(q[i],-.08)])}})
  k.mat('walltile',TILE);lengths(k,0,WALL3.ofX(-9.35),2.6,(a,b)=>strip(k,WALL3,a,b,[[0,8.1],[0,10.78,'f']],8.1));k.piece({},()=>{on(k,WALL3,0,.4,()=>tiled(k,()=>k.box(-.06,0,8.1,0,.5,10.76,'kr'),8.1))})
  band(k,TIER3,0,TIER3.len,10.74,32,{th:.38,back:1.6,len:2.4});k.mat('walltile',TILE);k.piece({},()=>{const q=TIER3.part(1,TIER3.len);for(let i=0;i<q.length-1;i++){const f=(p,o)=>[p.x+p.nx*o,p.y+p.ny*o,10.75];k.face([f(q[i],-.7),f(q[i+1],-.7),f(q[i+1],-.03),f(q[i],-.03)])}})
  // painted return wall toward the deck with its dark louvred opening, and the plain back
  const sw=WALL3.ofX(-9.35),SIDE=[{a:sw+1.5,b:sw+3.3,z0:9,z1:10.1}];k.mat('paintwall',WHITE);sheet(k,WALL3,{a:sw,z0:6.9,z1:10.78,open:SIDE,o:.004})
  for(const q of SIDE)hole(k,WALL3,q,.2,L=>{k.mat('panel','#4b4d4c');k.louvre(0,q.z0,L,q.z1-q.z0,{y:.03,deep:.07,pitch:.11})})
  k.mat('paintwall',WHITE);const REAR=new Line([[-8.7,-40.1],[-16.75,-37.4]]),REAR2=new Line([[-16.7,-37.4],[-21,-37.4]]),REAR1=new Line([[-20.9,-37.4],[-24.6,-37.75]]),D=[{a:2.2,b:3.2,z0:7.1,z1:9.2},{a:4.3,b:6.4,z0:8,z1:9.6}];sheet(k,REAR,{z0:6,z1:10.78,open:D});sheet(k,REAR2,{z0:6,z1:10.56});k.piece({},()=>{sheet(k,REAR1,{z0:5.6,z1:8.38});on(k,REAR1,0,REAR1.len,L=>k.box(0,0,7.6,L,.12,8.38,'fb'))});const INNER3=new Line([[-8.45,-39.97],[-16.77,-37.33]]);band(k,INNER3,0,8.73,10.74,32,{th:.38,back:1.6,len:2.4});k.piece({},()=>{const p=INNER3.at(0),z=bandTop(10.74,32),f=(o,h)=>[p.x+p.nx*o,p.y+p.ny*o,h];k.face([f(-.38,10.74),f(0,10.74),f(0,z),f(-.38,z)])});k.piece({},()=>{k.mat('walltile','#c9c4b8');k.face([[-21,-37.4,10.56],[-16.7,-37.4,10.56],[-16.7,-37.7,10.56],[-21,-37.7,10.56]].reverse());k.face([[-21,-37.7,10.36],[-16.9,-37.7,10.36],[-16.9,-37.7,10.56],[-21,-37.7,10.56]])});k.mat('paintwall',WHITE)
  hole(k,REAR,D[0],.14,L=>leaf(k,0,L,7.1,9.2,.05,'#7d8380',{knob:.12}));hole(k,REAR,D[1],.2,L=>k.use('panel','#8d918f',()=>k.louvre(0,8,L,1.6,{y:.03,deep:.08,pitch:.12})))
  k.mat('ground','#54452f');k.piece({},()=>k.prism([...TIER2.shift(-.28).p,[-18.2,-40],[-17.6,-38.2]],10.38,10.44,{sides:false}))
  // The top is no roof but an open frame (aerial view of about 2015): white beams run across between the copings, with sunk bays for machines
  // between them, and a cover slab with a slot along the right end.
  k.mat('asphalt','#6d6c68');k.piece({},()=>k.prism([...TIER3.shift(-.2).p,[-8.75,-40.1],[-16.7,-37.5]],10.9,11.01,{sides:false}))
  for(const [a,b,w] of [[[-15.75,-37.86],[-17,-41.96],.5],[[-13.35,-38.62],[-14.75,-42.89],.5],[[-11.2,-39.3],[-12.4,-43.7],.5],[[-9.42,-39.87],[-10.08,-44.3],.36]])k.piece({},()=>k.side(...a,...b,0,L=>tiled(k,()=>{k.mat('walltile',TILE);k.box(0,-w/2,11.98,L,w/2,12.53,'lrb');k.mat('walltile',dim(TILE,SHADE));k.face([[0,w/2,11.98],[L,w/2,11.98],[L,-w/2,11.98],[0,-w/2,11.98]])},11.98)))
  k.piece({},()=>{const W=[[-9.28,-40.15],[-9.41,-41],[-9.69,-42.9],[-9.84,-43.9]],E=[[-8.9,-40.15],[-9,-41],[-9.32,-42.9],[-9.53,-43.9]],m=(i,t,z)=>[...W[i].map((v,n)=>v+(E[i][n]-v)*t),z],quad=(i,t,u,z=12.3)=>k.face([m(i,t,z),m(i+1,t,z),m(i+1,u,z),m(i,u,z)])
   k.mat('concrete','#b5b2a9');quad(0,0,1);quad(1,0,.4);quad(1,.62,1);quad(2,0,1);k.use('flat','#17181a',()=>quad(1,0,1,12.14))})
  k.mat('ground','#5c4a38');k.piece({},()=>k.prism([...BAND.shift(-.22).p.slice(0,-3),[-10.4,-44.2],[-18.2,-41.3],[-21,-39.8],[-20.9,-37.6]],8.2,8.27,{sides:false}))
  // cement-rendered hatch on the curved end of the second tier
  k.piece({},()=>on(k,TIER2,2.05,2.98,L=>{k.mat('paintwall','#c3c1ba');k.box(0,-.11,8.24,L,.1,9.62,'k');k.fine(()=>{k.mat('paintwall','#a9a79f');for(const [a,b,c,e] of [[.06,L-.06,8.34,8.36],[.06,L-.06,9.5,9.52],[.06,.08,8.36,9.5],[L-.08,L-.06,8.36,9.5]])k.box(a,-.118,c,b,-.11,e,'k')})}))

  // movement joints in the tiles, every four to six metres, with grey sealant
  k.fine(()=>{k.mat('rubber','#7b7a73');const M=(line,z0,z1,...S)=>{for(const s of S)k.piece({},()=>strip(k,line,s-.007,s+.007,[[.008,z0],[.008,z1]]))};M(BAND,6.64,8.4,5.2,10.2,14.4);M(TIER2,8.8,10.56,2.05);M(TIER3,10.76,12.52,5,9.3,13.6)
   M(PAR,6.66,8.42,2.3,7.2,12.4,17.3,21.9,28.4,34.6,40.8,47,53.2,59.4,65.6);M(PANEL,6.6,8.46,4.3,8.6);M(NAMEW,5.55,7.31,3.2)})

  // --- name wall in front of the stone, its top planted
  {const H=bandTop(5.53,32),n=NAME.len;band(k,NAMEW,0,NAMEW.len,5.53,32,{th:.26,back:H-5.53,len:3.3});k.piece({},()=>on(k,NAME,n-.3,n,L=>tiled(k,()=>{k.mat('walltile',TILE);k.box(L-.01,0,5.53,L+.002,.26,H-.004,'kl')},5.53)))
   k.piece({},()=>k.use('concrete','#8f8b81',()=>k.prism([...NAMEW.p.slice(1),atName(n,.26),atName(.36,.6)],5.542,5.56,{top:false,bottom:true,sides:false})))}

  // --- car-park mouth: tiled reveals and lintel
  tiled(k,()=>{k.mat('walltile',TILE);k.piece({},()=>{k.box(2.5,-45.35,1.2,2.735,-45.16,5.32,'l');k.box(8.325,-45.35,1.2,8.6,-45.06,5.32,'r')});k.mat('walltile','#d2ccbf');k.piece({},()=>k.box(2.45,-45.42,5.3,8.5,-45.16,5.78,''))},5.3)

  // --- clinic wall: tiles over the stone ledge, down to the footway near the door
  const f0=.4;k.mat('walltile',TILE);sheet(k,PLASTER,{z0:3.62,z1:6.6,open:[WIN1,WIN2,WIN3],kind:'f',zv:3.62});sheet(k,PLASTER,{a:PLASTER.ofX(26.3),z0:f0,z1:3.62,kind:'f',zv:3.62});k.piece({},()=>tiled(k,()=>{k.box(26.28,-47.9,f0,26.42,-47.7,3.62,'kr');k.box(15.065,-47.752,3.62,15.1,-47.6,6.6,'kr')},3.62))
  k.fine(()=>k.use('flat','#5b5850',()=>k.box(23.795,-47.785,3.62,23.812,-47.76,5.6,'k'))) // movement joint
  // white entrance bay, a head higher than its neighbours, with the door recess
  const bay=new Line([[29.6,-47.87],[34.25,-47.87]]),door={a:1.22,b:3.82,z0:-.2,z1:3.4};sheet(k,bay,{z0:.3,z1:6.44,open:[door],kind:'f',zv:3.4,len:2.4});k.piece({},()=>tiled(k,()=>{k.box(29.58,-47.87,.3,29.62,-47.6,6.44,'kr');k.box(34.23,-47.87,.3,34.27,-47.3,6.44,'kl');k.box(29.6,-47.86,6.4,34.25,-47.4,6.45,'fkb')},3.4))
  k.piece({},()=>on(k,bay,door.a,door.b,L=>tiled(k,()=>{k.mat('walltile',TILE);k.wall(0,.3,L,3.4,[{x:0,z:.3,w:L,h:3.1,depth:.66}])},3.4)))
  k.piece({},()=>tiled(k,()=>{k.mat('walltile',TILE);k.box(34.55,-48,.3,35.95,-47.4,5.5,'k');k.box(34.25,-47.66,.3,34.56,-47.5,6.5,'k')},3.4))
  // lobby behind the glass: stairs climb to the deck
  k.piece({},()=>{const z=street(32,-48.6)+.12;k.mat('concrete','#a9a499');k.box(30.2,-47.99,z-.6,34,-47.3,z,'k');k.use('polished','#8f8a80',()=>k.box(30.2,-47.3,z-.3,34,-42.5,z,'fklr'));k.mat('paintwall','#d3cfc3');k.face([[30.2,-42.6,z],[30.2,-47.2,z],[30.2,-47.2,4.6],[30.2,-42.6,6.4]].reverse());k.face([[34,-47.2,z],[34,-42.6,z],[34,-42.6,6.4],[34,-47.2,4.6]].reverse());k.face([[30.2,-42.6,z],[34,-42.6,z],[34,-42.6,6.4],[30.2,-42.6,6.4]]);k.face([[30.2,-42.6,4.9],[34,-42.6,4.9],[34,-47.2,3.42],[30.2,-47.2,3.42]]);k.mat('polished','#8d877c');k.steps(31.7,33.4,-45.9,z,14,{rise:.17,run:.25});k.mat('paint','#7a5a3c');for(const x of [31.7,33.4])k.tube([[x,-45.9,z+.9],[x,-42.7,z+3.2]],.025,6)})

  // --- service bay beside the temple: old painted render
  aged(k,()=>{k.mat('limewash','#d9d6cd');const Z=[-.2,1.2,2.4,3.2,3.4,3.9,4.6,5.04,5.4,6.6];for(let i=0;i<Z.length-1;i++)sheet(k,YARD,{z0:Z[i],z1:Z[i+1],open:YH,o:-.02,len:.9})
   k.box(63.6,-48.592,3.33,65,-48.58,3.68,'k')},(x,y,z)=>{const m=curve([[0,.62],[.4,.86],[1.2,1]],z-street(x,-49.2))*curve([[3.2,1],[3.4,.94],[3.9,.84],[4.6,.68],[5.04,.42],[5.4,.14]],z)*(y<-48.59?1.45:1),g=.06*sin(x*3.1+z)*sin(x*1.3-z*2.1);return [m*(1+g),m*(.99+g),m*(.95+g)]})
  k.mat('limewash',dim('#d9d6cd',[.44,.43,.38]));k.piece({},()=>k.box(65.82,-48.592,2.45,67.04,-48.58,3.25,'k'))
  k.fine(()=>k.piece({},()=>{k.mat('flat','#5b564b');for(const [a,b,c,d] of [[67.12,67.41,1.51,2.11],[67.89,68.19,2.22,3.02],[67.86,68.12,3.81,4.17]])for(let i=0;i<8;i++){const x=a+(b-a)*(i%2)+R.range(-.03,.03),z=c+(d-c)*((i>>1)+.5)/4+R.range(-.04,.04),w=R.range(.02,.035);k.face([[x-w,-48.585,z-w*.6],[x,-48.585,z-w*1.2],[x+w,-48.585,z],[x+w*.2,-48.585,z+w]])}}))
  k.mat('limewash','#cbc6b9');sheet(k,YARD,{a:YARD.ofX(73.38),z0:6.6,z1:8.3,o:-.02});k.piece({},()=>k.box(60.75,-48.62,-.2,60.86,-47.6,6.6,'kr'));k.piece({},()=>{k.box(73.4,-48.58,8.3,77.55,-48.3,8.36,'');k.box(77.42,-48.6,-.2,77.55,-35.4,8.3,'k')})
  // whiter panel round the first window
  k.mat('limewash','#dedbd2');k.piece({},()=>{k.frame(60.84,-48.64,0,0,()=>k.wall(0,-.2,2.3,2.55,[{x:1.19,z:1.59,w:1,h:.78,depth:.06}]));k.box(60.84,-48.64,-.2,63.14,-48.6,2.55,'kfb')})
  return k.build(engine)
 }

 // ================ 4 deck and drive, canopy, hut
 const platform=()=>{
  const k=kit('deck',34,{birth:(x,y,z)=>min(.9,.5*(x+50)/128+.3*max(0,z-6)/6),style:'slide'}),R=k.rand,ln=PAR.shift(-.24)
  const inside=(line,x0,x1)=>line.part(line.ofX(x0),line.ofX(x1)).map(p=>[p.x,p.y])
  // paving in broad strips so it can be laid from the left
  const edgeY=x=>x>60.5&&x<73.2?-50.8:x>=73.2?-48.5:x>-8.6?ln.yAt(x):-44
  k.mat('paver','#8f8a80');k.piece({birth:.12,style:'show'},()=>flatPoly(k,[[-9.2,-40],[-9.42,-44.1],[-9.35,-44.42],[-9.22,-44.46],[-8.96,-44.66],...inside(ln,-8.8,12),...[...HALLEDGE].slice(4).reverse().filter(p=>p[0]>-9.4),[-9.4,-23.8],[-9.4,-37.24],[-10.6,-37.48]],DECK-.008))
  k.piece({birth:.1,style:'show'},()=>flatPoly(k,[[-14.75,-19.85],[-14.3,-20.45],[-13.6,-20.85],[-13.3,-20.75],[-14.2,-19.8]],DECK-.022))
  k.piece({birth:.1,style:'show'},()=>flatPoly(k,[[-24.55,-29.8],[-20.4,-30.15],[-16,-30.25],[-9.4,-30.4],[-9.4,-23.8],...[...HALLEDGE].slice(1,5).reverse(),[-24.88,-29.45]],DECK))
  k.mat('asphalt','#5a5854');for(let x=12;x<78;x+=6){const b=min(78.2,x+6),P=[];for(let q=x;q<b;q+=1)P.push([q,edgeY(q)]);if(x===54)P.push([60.4,edgeY(60.4)],[60.6,-50.8]);P.push([b,edgeY(b-.01)]);k.piece({birth:.16+.4*(x-12)/66,style:'show'},()=>flatPoly(k,[...P.filter((p,i)=>!i||p[0]>P[i-1][0]),[b,x<12.1?-34.6:-35.95],[x,x<12.1?-34.6:-35.95]],DECK))}
  // light paving along the buildings, flush with the deck, its rear edge just inside their walls
  k.mat('paver','#a79f8f');for(let x=12.6;x<77;x+=4)k.piece({birth:.3+.4*(x-12)/66,style:'show'},()=>{const b=min(77.4,x+4),y=x<23?-37.6:-37.2,r=x<15?-35.6:x<24?-35.55:-35.66;k.face([[x,y,DECK+.018],[b,y,DECK+.018],[b,r,DECK+.018],[x,r,DECK+.018]]);k.use('granite','#9f9a90',()=>k.box(x,y-.16,DECK-.05,b,y,DECK+.026,'b'))})
  // turning circle round a planted island
  k.piece({birth:.34,style:'show'},()=>{k.mat('asphalt','#4f4e4b');const a=OVAL(5.2,1.75),b=OVAL(9.6,5.75);loft(k,[...a,a[0]].map(p=>[...p,DECK+.012]),[...b,b[0]].map(p=>[...p,DECK+.012]))})
  k.piece({birth:.4},()=>{k.mat('granite','#a39f95');k.sweep([[0,-.05],[0,.15],[-.15,.17],[-.15,.1]],OVAL(5.2,1.75),DECK,{closed:true});k.mat('ground','#5c4c38');k.prism(OVAL(5.06,1.61),DECK-.1,DECK+.13,{sides:false})})
  // approach along the bastion, and the lane past the buildings
  k.mat('asphalt','#514f4c');k.piece({birth:.3,style:'show'},()=>flatPoly(k,[[-9.4,-37.1],[12,-36.9],[24,-37.6],[24,-42.6],[12,-42.4],[-8,-41.2],[-9,-39.6]],DECK+.009))
  // flat stroke of paint between two plan points; `lay` puts points of the ramp on its slope: s along its centre line, o to the south of it
  const stroke=(a,b,w=.1,z=DECK+.028)=>{const L=hypot(b[0]-a[0],b[1]-a[1]),x=(b[1]-a[1])/L*w/2,y=-(b[0]-a[0])/L*w/2;k.face([[a[0]+x,a[1]+y,z],[b[0]+x,b[1]+y,z],[b[0]-x,b[1]-y,z],[a[0]-x,a[1]-y,z]])}
  const lay=(...P)=>k.face(P.map(([s,o])=>{const p=RAMP.at(s);return [p.x+p.nx*o,p.y+p.ny*o,curve(RAMP.s.map((v,i)=>[v,RAMPZ[i]]),s)+.025]})),BAY=3.75
  // white markings: slanting bays along the parapet as in the aerial view, arrows on the lane
  k.fine(()=>{k.mat('flat','#c9c7bd');for(let i=0;i<8;i++){const x=22.3+BAY*i,y=PAR.yAt(x)+1.15;k.piece({birth:.7,style:'show'},()=>stroke([x,y],[x-3.15,y+3.75],.1,DECK+.014))}
   for(const [x,y,s] of [[26,-41,1],[40,-41,1],[62,-41,1],[4,-39.4,1],[-5,-35.6,-1]])k.piece({birth:.72,style:'show'},()=>{k.frame(x,y,DECK,s>0?0:180,()=>{k.box(-1.1,-.07,0,.42,.07,.028,'b');k.face([[.4,-.32,.028],[1.3,0,.028],[.4,.32,.028]])})})})
  // paint on the ramp: lane line, an arrow in each lane, a yellow keep-clear strip along the south wall, a hatched nose where the north wall ends
  k.fine(()=>{k.piece({birth:.72,style:'show'},()=>{k.mat('flat','#c9c7bd');for(const [a,b] of [[6.8,8.6],[9.2,11.1],[11.6,13.4],[14,15.7],[16.1,17.9],[18.3,19.7]])lay([a,.05],[b,.05],[b,-.05],[a,-.05])
    lay([12.9,1.72],[14.4,1.72],[14.4,1.58],[12.9,1.58]);lay([12.9,1.97],[12.9,1.33],[12,1.65]);lay([12.1,-1.58],[13.7,-1.58],[13.7,-1.72],[12.1,-1.72]);lay([13.7,-1.33],[14.6,-1.65],[13.7,-1.97])
    k.mat('flat','#b9922a');for(const [a,b] of [[9.7,11.3],[11.45,15.8],[15.95,18.2]]){lay([a,2.8],[b,2.8],[b,2.72],[a,2.72]);for(let s=a;s<b-.4;s+=.55)lay([s,3.3],[s+.1,3.3],[s+.42,2.82],[s+.32,2.82])}
    const A=[-8.2,-31.1],B=[-4.65,-30.55],C=[-8.2,-30];stroke(A,B);stroke(B,C);stroke(C,A);for(let i=1;i<6;i++){const t=i/6;stroke([A[0]+3.55*t,A[1]+.55*t],[A[0]+3.55*t*.8,C[1]-.55*t*.8],.09)}})})
  // wheel stops in the bays, bronze-edged movement joints across the deck, darker tracks of the tyres round the island
  k.fine(()=>{for(let i=0;i<7;i++){const x=22.3+BAY*i+1.9-.87,y=PAR.yAt(x)+2.2;k.piece({birth:.74},()=>k.frame(x,y,DECK,40,()=>{k.mat('concrete','#a6a196');k.sweep([[.07,0],[.045,.1],[-.045,.1],[-.07,0]],[[-.8,0],[.8,0]],0);k.mat('flat','#b9922a');for(const q of [-.55,.35])k.box(q,-.075,.02,q+.2,-.05,.09,'krlb')}))}
   k.mat('iron','#4a4a47');for(let x=24;x<76;x+=11.6)k.piece({birth:.7,style:'show'},()=>{k.box(x-.02,x>60&&x<73?-49.7:PAR.yAt(min(x,58))+1.1,DECK,x+.02,-38.8,DECK+.017,'b');k.box(x-.02,-38.45,DECK,x+.02,-37.4,DECK+.017,'b');k.box(x-.02,-37.36,DECK,x+.02,-36,DECK+.034,'b')})
   k.piece({birth:.72,style:'show'},()=>{k.mat('asphalt','#474643');for(const [a,b,c,e] of [[6.7,3.1,6.95,3.34],[8.3,4.6,8.55,4.84]]){const p=OVAL(a,b),q=OVAL(c,e);loft(k,[...p,p[0]].map(v=>[...v,DECK+.02]),[...q,q[0]].map(v=>[...v,DECK+.02]))}})})
  // drains with cast gratings in frames, inspection covers and gullies
  const grated=(x0,y0,x1,y1)=>k.piece({birth:.6,style:'show'},()=>{const X=x1-x0>y1-y0;k.mat('iron','#4c4e4e');k.box(x0-.03,y0-.03,DECK-.02,x1+.03,y1+.03,DECK+.019,'b');k.mat('flat','#242625');k.face([[x0,y0,DECK+.028],[x1,y0,DECK+.028],[x1,y1,DECK+.028],[x0,y1,DECK+.028]])
   k.fine(()=>{k.mat('iron','#4d5050');const L=X?x1-x0:y1-y0,n=round(L/.12);for(let i=0;i<n;i++){const a=(X?x0:y0)+L*(i+.14)/n,b=a+L*(i%5?.7:.98)/n;k.face(X?[[a,y0,DECK+.037],[b,y0,DECK+.037],[b,y1,DECK+.037],[a,y1,DECK+.037]]:[[x0,a,DECK+.037],[x1,a,DECK+.037],[x1,b,DECK+.037],[x0,b,DECK+.037]])}})})
  for(let i=0;i<5;i++)grated(12.6+6.28*i,-38.75,12.6+6.28*(i+1)-.02,-38.5);for(let i=0;i<4;i++)grated(55+5.25*i,-38.75,55+5.25*(i+1)-.02,-38.5);grated(12.1,-46.6,12.35,-44.9);grated(12.1,-40.3,12.35,-38.9)
  const cover=(x,y,w,q,deg=0)=>k.piece({birth:.62,style:'show'},()=>k.frame(x,y,DECK,deg,()=>{k.mat('iron','#5d5f5c');k.box(-w/2-.04,-q/2-.04,0,w/2+.04,q/2+.04,.022,'b');k.mat('iron','#444645');k.box(-w/2,-q/2,.02,w/2,q/2,.031,'b');k.fine(()=>k.use('flat','#161616',()=>{for(const s of [-1,1])k.box(s*w*.36-.03,-.012,.03,s*w*.36+.03,.012,.04,'bfklr')}))}))
  for(const q of [[-4.6,-38.3,.6,.6,8],[8.7,-35.6,.9,.6,20],[19.6,-40.2,.6,.6],[20.4,-40.2,.6,.6],[33.8,-39.9,1.2,.6],[47.2,-43,.6,.6],[61.4,-44.2,.9,.6],[70.6,-40.6,.6,.6],[-10.6,-29.2,.6,.6,14]])cover(...q)

  // trough planter behind the parapet
  k.mat('walltile','#cfcabd');const trough=(x0,x1)=>{const a=PAR.ofX(x0),b=PAR.ofX(x1);lengths(k,a,b,2.8,(s,t)=>{const q=PAR.part(s,t),f=(p,o,z)=>[p.x+p.nx*o,p.y+p.ny*o,z];for(let i=0;i<q.length-1;i++){const [A,B]=[q[i],q[i+1]];k.mat('walltile','#cfcabd');k.face([f(B,-1.02,DECK),f(A,-1.02,DECK),f(A,-1.02,8.02),f(B,-1.02,8.02)],{uv:[[B.s*TU,0],[A.s*TU,0],[A.s*TU,.9],[B.s*TU,.9]]});k.mat('concrete','#aba598');k.face([f(A,-.92,8.02),f(B,-.92,8.02),f(B,-1.05,8.02),f(A,-1.05,8.02)]);k.face([f(A,-.92,7.94),f(B,-.92,7.94),f(B,-.92,8.02),f(A,-.92,8.02)]);k.mat('ground','#5a4936');k.face([f(A,-.22,7.95),f(B,-.22,7.95),f(B,-.93,7.95),f(A,-.93,7.95)])}})
   for(const s of [a,b])k.piece({},()=>{const p=PAR.at(s);k.mat('concrete','#aba598');k.frame(p.x,p.y,0,atan2(p.nx,-p.ny)*DEG,()=>k.box(-.05,.23,DECK,.05,1.04,8.03))})}
  trough(-7.6,2.2);trough(16.4,58.2);trough(60.6,73.4);k.mat('concrete','#aba598')
  // drip hose on the soil, open joints between the coping stones, weep pipes at the foot
  k.fine(()=>{for(const [x0,x1] of [[-7.5,2.1],[16.5,58]]){const H=PAR.shift(-.78),a=H.ofX(x0),b=H.ofX(x1);lengths(k,a,b,5.5,(s,t)=>{const P=H.part(s,t).map((p,i)=>[p.x,p.y+(i%2?.03:-.02),7.965]);k.mat('rubber','#26282a');k.tube(P,.011,4)});lengths(k,PAR.ofX(x0)+.6,PAR.ofX(x1)-.6,1.4,s=>on(k,PAR,s,s+.05,()=>{k.use('flat','#58544b',()=>k.box(0,.915,8.02,.014,1.055,8.029,'bklr'))}))}
   for(let x=18;x<57;x+=4.6)k.piece({},()=>{const y=PAR.yAt(x)+1.05;k.mat('plastic','#b9b8ae');k.tube([[x,y-.02,7.24],[x,y+.05,7.23]],.022,6);k.use('flat','#1b1b1a',()=>k.face([[x-.016,y+.052,7.215],[x-.016,y+.052,7.245],[x+.016,y+.052,7.245],[x+.016,y+.052,7.215]]))})})
  // boxes for the two trees behind the canopy
  for(const [x,y] of [[12.3,-41.4],[15.2,-41.4]])k.piece({},()=>tiled(k,()=>{k.mat('walltile','#cfcabd');k.box(x-.85,y-.85,DECK,x+.85,y+.85,DECK+.55);k.mat('ground','#54432f');k.box(x-.72,y-.72,DECK+.4,x+.72,y+.72,DECK+.562,'fklrb')},DECK))

  // --- black barrel-vaulted canopy behind the parapet
  const vault=(x0,x1,y0,y1,ze,rise,ribs,glass,steel,solid)=>{
   const m=(y0+y1)/2,h=(y1-y0)/2,n=8,arc=i=>{const t=PI*i/n;return [m-h*cos(t),ze+rise*sin(t)]};k.mat('paint',steel)
   for(const x of [x0+.05,(x0+x1)/2,x1-.05])for(const y of [y0+.06,y1-.06])k.piece({birth:.5},()=>{k.box(x-.05,y-.05,DECK,x+.05,y+.05,ze,'tb');k.box(x-.11,y-.11,DECK,x+.11,y+.11,DECK+.02)})
   k.piece({birth:.6},()=>{for(const y of [y0,y1])k.box(x0-.06,y-.05,ze-.09,x1+.06,y+.05,ze+.09,'');for(const x of [x0+.05,(x0+x1)/2,x1-.05])k.box(x-.045,y0,ze-.08,x+.045,y1,ze+.06,'')})
   k.piece({birth:.68},()=>{for(let i=0;i<=ribs;i++){const x=x0+(x1-x0)*i/ribs;for(let j=0;j<n;j++){const a=arc(j),b=arc(j+1),w=.035;k.face([[x-w,a[0],a[1]+.02],[x+w,a[0],a[1]+.02],[x+w,b[0],b[1]+.02],[x-w,b[0],b[1]+.02]]);k.face([[x-w,a[0],a[1]-.05],[x+w,a[0],a[1]-.05],[x+w,b[0],b[1]-.05],[x-w,b[0],b[1]-.05]].reverse());for(const q of [-w,w])k.face(q<0?[[x+q,b[0],b[1]-.05],[x+q,a[0],a[1]-.05],[x+q,a[0],a[1]+.02],[x+q,b[0],b[1]+.02]]:[[x+q,a[0],a[1]-.05],[x+q,b[0],b[1]-.05],[x+q,b[0],b[1]+.02],[x+q,a[0],a[1]+.02]])}}})
   // tinted plastic sheets, seen from both sides
   k.piece({birth:.78},()=>{k.mat('plastic',solid);const N=j=>{const t=PI*j/n;return [0,-cos(t),sin(t)]};for(let j=0;j<n;j++){const a=arc(j),b=arc(j+1),p=[[x0,a[0],a[1]],[x1,a[0],a[1]],[x1,b[0],b[1]],[x0,b[0],b[1]]];k.face(p,{normals:[N(j),N(j),N(j+1),N(j+1)]});k.use('plastic',glass,()=>k.face([p[3],p[2],p[1],p[0]].map(v=>[v[0],v[1],v[2]-.012]),{normals:[N(j+1),N(j+1),N(j),N(j)].map(v=>v.map(q=>-q))}))}})
   // glazed gables with two mullions
   k.piece({birth:.84},()=>{for(const [x,s] of [[x0+.02,-1],[x1-.02,1]]){const P=[];for(let i=0;i<=n;i++)P.push([x,...arc(i)]);const Q=s>0?[...P].reverse():P;k.mat('plastic',solid);k.face(Q);k.use('plastic','#c9bd9f',()=>k.face([...Q].reverse().map(v=>[v[0]-s*.012,v[1],v[2]])));k.mat('paint',steel);for(const t of [.36,.66]){const y=y0+(y1-y0)*t,z=ze+rise*Math.sqrt(1-((y-m)/h)**2);k.box(x-.025,y-.025,ze,x+.025,y+.025,z-.02,'tb')}}})
  }
  // smoky grey from outside, cream where the light comes through (panoramas of 2009 and 2026)
  vault(9.73,15.8,-47.5,-44.7,10.2,1.2,6,'#ded9cb','#363c42','#5e605f')
  // its gutters and downpipe, sealed tube lamps below the ties, two benches with their backs to the street
  WALL.gutter(k,[[9.7,-47.55],[15.85,-47.55]],10.17,{kind:'box',r:.055,colour:'#3f464c',mat:'paint',brackets:1.5,birth:.8});WALL.gutter(k,[[15.85,-44.65],[9.7,-44.65]],10.17,{kind:'box',r:.055,colour:'#3f464c',mat:'paint',brackets:1.5,birth:.8})
  k.piece({birth:.82},()=>{k.mat('paint','#3f464c');pipe(k,[[15.72,-44.6,10.08],[15.72,-44.6,9.95],[15.72,-44.69,9.8],[15.72,-44.69,DECK+.1]],.032,7,.05);for(const z of [7.6,8.6,9.5])k.box(15.68,-44.76,z,15.76,-44.64,z+.03,'')})
  for(const x of [10.6,12.75,14.9])WALL.tubeLamp(k,x,-46.1,10.12,{l:1.2,kind:'sealed',birth:.84});for(const x of [10.95,14.35])DOOR.bench(k,x,-46.72,DECK,{deg:180,w:1.7,birth:.86})
  // lamp over the back door of the bastion
  k.side(-8.7,-40.1,-16.75,-37.4,0,()=>{WALL.bulkhead(k,2.7,9.5,{birth:.7});WALL.conduit(k,[[2.7,9.57],[2.7,10.62]],{r:.01,at:[],birth:.7})})

  // --- hut behind the North Wing (survey: z 7.4 to 10.1) and its yard
  k.mat('concrete','#8f8b82');k.piece({birth:.4,style:'show'},()=>flatPoly(k,[[60.5,-19],[78,-19],[78,-9.4],[60.5,-9.4]],DECK));const hut=site.RING.kiosk,cc=hut.reduce((s,p)=>[s[0]+p[0]/hut.length,s[1]+p[1]/hut.length],[0,0]);k.mat('paintwall','#d0cbbf')
  {const a=hut.reduce((s,p,i)=>s+p[0]*hut[(i+1)%hut.length][1]-hut[(i+1)%hut.length][0]*p[1],0),H=a>0?hut:[...hut].reverse(),big=H.map(p=>[cc[0]+(p[0]-cc[0])*1.08,cc[1]+(p[1]-cc[1])*1.06]);k.piece({birth:.6,style:'grow'},()=>k.prism(H,DECK,9.9,{top:false}));k.piece({birth:.7},()=>{k.mat('concrete','#a29d92');k.prism(big,9.88,10.1,{top:'gravel',bottom:true})})
   k.piece({birth:.8},()=>k.side(63.7,-18,66.8,-18.1,0,()=>{leaf(k,.5,1.5,DECK,9.25,-.05,'#6f7c78',{vents:[[7.4,7.9]],knob:1.4});k.mat('panel','#8b8f8c');k.louvre(1.8,8.2,1,1.1,{y:-.06,deep:.05})}))}

  // --- private drive: apron before the opening under the hall, pavers round the first column
  const zA=(x,y)=>4-.07*min(1,max(0,((x+50)*.755+(y+26)*.656)/14));k.mat('asphalt','#4a4947')
  for(let i=1;i<APRON.length-1;i++)k.piece({birth:.02+.02*i,style:'show'},()=>k.face([APRON[0],APRON[i],APRON[i+1]].map(p=>[...p,zA(...p)])))
  const pv=(l,h)=>l.map(p=>[...p,zA(...p)+h]);k.piece({birth:.2,style:'show'},()=>{k.mat('paver','#96938c');loft(k,pv(PAVE,.12),pv(PAVEIN,.13),2)})
  const kerb=(P,s,w=.15,h=.13)=>{k.mat('granite','#a7a297');for(let i=0;i<P.length-1;i++)k.piece({birth:.1+.02*i},()=>{const [a,b]=[P[i],P[i+1]],L=hypot(b[0]-a[0],b[1]-a[1]),nx=(b[1]-a[1])/L*s,ny=-(b[0]-a[0])/L*s,f=(p,o,z)=>[p[0]+nx*o,p[1]+ny*o,p[2]+z],q=(...v)=>k.face(s>0?v:v.reverse());q(f(b,0,-.1),f(a,0,-.1),f(a,0,h),f(b,0,h));q(f(b,0,h),f(a,0,h),f(a,w,h),f(b,w,h));q(f(a,w,-.2),f(b,w,-.2),f(b,w,h),f(a,w,h))})}
  kerb(pv(PAVE,0),1)
  // channel of smooth concrete between the asphalt and the foot of the planters
  k.piece({birth:.22,style:'show'},()=>{const w=[[-42.3,-27.5],[-41.15,-27.86],[-38.64,-27.45],[-35.45,-26.22],[-31.8,-23.64]],o=[[-42.15,-26.95],[-41.1,-27.32],[-38.8,-26.93],[-35.75,-25.7],[-32.15,-23.2]];k.mat('concrete','#98928a');loft(k,pv(o,.009),pv(w,.04))})
  // --- ramp up to the deck behind the bastion
  const rb=RB.map((p,i)=>[...p,RAMPZ[i]]),ra=RA.map((p,i)=>[...p,RAMPZ[i]]);k.mat('concrete','#716e67');for(let i=0;i<rb.length-1;i++)k.piece({birth:.1+.03*i,style:'show'},()=>{const n=9,m=(p,q,t,h=.009)=>p.map((v,j)=>v+(q[j]-v)*t+(j===2?h:0));for(let j=0;j<n;j++)k.face([m(rb[i],rb[i+1],j/n,0),m(rb[i],rb[i+1],(j+1)/n,0),m(ra[i],ra[i+1],(j+1)/n,0),m(ra[i],ra[i+1],j/n,0)]);if(i<rb.length-2)k.fine(()=>k.use('concrete','#5c5a54',()=>{for(let j=0;j<n;j++){const t=j/n,u=t+.35/n;k.face([m(rb[i],rb[i+1],t),m(rb[i],rb[i+1],u),m(ra[i],ra[i+1],u),m(ra[i],ra[i+1],t)])}}))})
  kerb(rb,1,.2);kerb(ra,-1,.12)
  // tiled walls on both sides, a low parapet with a rail toward the main doors, and the beam over the mouth
  const cheek=(P,i,top,flip)=>k.piece({birth:.3+.03*i},()=>{const [a,b]=flip?[P[i+1],P[i]]:[P[i],P[i+1]];k.side(a[0],a[1],b[0],b[1],0,L=>tiled(k,()=>{k.mat('walltile',TILE);k.face([[0,0,a[2]-.15],[L,0,b[2]-.15],[L,0,top],[0,0,top]]);k.box(0,0,DECK-.3,L,.2,top,'fb')},top))})
  const sh=(P,d)=>P.map((p,i)=>{const n=RAMP.n[i];return [p[0]+n[0]*d,p[1]+n[1]*d,p[2]]}),rA=sh(ra,-.13),rB=sh(rb,.21);for(let i=0;i<ra.length-2;i++){if(i>1)cheek(rA,i,8,false);else k.piece({birth:.3},()=>k.side(rA[i][0],rA[i][1],rA[i+1][0],rA[i+1][1],0,L=>tiled(k,()=>{k.mat('walltile','#b9b4a8');k.face([[0,0,rA[i][2]-.15],[L,0,rA[i+1][2]-.15],[L,0,7.1],[0,0,7.1]])},7.1)))}
  for(let i=0;i<rb.length-2;i++)if(i!==3||true)cheek(rB,i,i<2?7.32:7.42,true)
  k.piece({birth:.55},()=>{k.mat('steel','#a9acab');const P=rA.slice(2,-1).map(p=>[p[0],p[1]+.1,8.32]);k.tube(P,.025,6);for(let i=0;i<P.length-1;i++)for(let j=0;j<4;j++){const t=j/4,x=P[i][0]+(P[i+1][0]-P[i][0])*t,y=P[i][1]+(P[i+1][1]-P[i][1])*t;k.box(x-.015,y-.015,7.98,x+.015,y+.015,8.32,'tb')}})
  k.piece({birth:.5},()=>k.side(-30.35,-34.35,-24.42,-29.98,0,L=>{tiled(k,()=>{k.mat('walltile',TILE);k.box(0,-.06,6.55,L,.18,8,'')},6.55);k.mat('flat','#c39a1f');for(let x=0;x<L-.2;x+=.6)k.face([[x,-.066,6.58],[x+.3,-.066,6.58],[x+.42,-.066,6.78],[x+.12,-.066,6.78]])}))
  // The way goes on under the paving: a short covered piece with a gap in its right wall to the car park, closed by a painted wall with a striped board.
  k.piece({birth:.45},()=>k.frame(-31,-30,0,55.3,()=>{const W=3.5,V=3.58,D=3.3,f=4.25,e=4.04,t=6.71,g=y=>f+(e-f)*y/D,side=(a,b,z,T)=>k.face([[W,b,z(b)],[W,a,z(a)],[W,a,T],[W,b,T]])
   k.mat('concrete','#625f59');k.face([[-V-.02,0,f],[W+.22,0,f],[W+.22,D,e],[-V-.02,D,e]]);k.mat('paintwall','#a8a59b');k.face([[-V,-.12,f-.02],[-V,D,e],[-V,D,t],[-V,-.12,t]]);k.face([[-V,D,e],[W,D,e],[W,D,t],[-V,D,t]])
   side(-.12,.6,g,t);side(3.1,D,g,t);side(.6,3.1,()=>6.35,t);k.use('flat','#121212',()=>{k.face([[W+.2,3.1,e],[W+.2,.6,e],[W+.2,.6,6.36],[W+.2,3.1,6.36]]);k.fine(()=>k.face([[-W+.05,.12,f+.002],[W-.05,.12,f+.002],[W-.05,.36,f-.013],[-W+.05,.36,f-.013]]))})
   k.mat('paintwall','#8d8a81');k.face([[W,.6,6.35],[W+.2,.6,6.35],[W+.2,3.1,6.35],[W,3.1,6.35]].reverse());k.face([[W+.2,3.1,e],[W,3.1,e],[W,3.1,6.35],[W+.2,3.1,6.35]].reverse())
   k.fine(()=>{k.use('iron','#6d706d',()=>{for(let i=0;i<69;i++)k.box(-W+.06+i*.1,.12,f-.02,-W+.095+i*.1,.36,f+.012,'bfk');for(const y of [.09,.36])k.box(-W+.03,y,f-.02,W-.03,y+.03,f+.014,'b')})
    for(let i=0;i<9;i++){k.mat('paint',i%2?'#1f1f1f':'#c9a31f');const x=-1.7+i*.36;k.face([[x,D-.03,4.85],[x+.36,D-.03,4.85],[x+.5,D-.03,5.15],[x+.14,D-.03,5.15]])}k.use('steel','#8f9290',()=>k.box(-1.72,D-.026,4.83,1.7,D,5.17,'kb'))
    k.mat('rubber','#1f2020');k.box(W-.05,.5,g(.55),W+.012,.62,g(.55)+1.1,'rb');k.mat('paint','#c9a31f');for(let i=0;i<3;i++)k.box(W-.054,.496,g(.55)+.14+i*.34,W+.012,.62,g(.55)+.3+i*.34,'rtb')})}))
  mirror(k,-32.35,-26.5,5.55,75,{birth:.6});k.frame(-31,-30,0,55.3,()=>{WALL.tubeLamp(k,-1.2,1.5,6.7,{l:1.2,kind:'sealed',birth:.6});WALL.tubeLamp(k,1.6,1.5,6.7,{l:1.2,kind:'sealed',birth:.62});k.lamp(0,1.4,6.1,{colour:[.86,.94,1],power:.6,radius:7})})
  // planting beds behind the name wall and behind the bastion
  k.mat('ground','#5a4a36');k.piece({birth:.3,style:'show'},()=>k.prism([[-30.85,-36.2],[-28.2,-37.3],[-25.1,-38.6],[-24.6,-37.95],[-25.4,-36.95],[-28,-35.9],[-30.42,-35.2]],7,7.08,{sides:false}));k.piece({birth:.32,style:'show'},()=>{k.prism([[-16.4,-37.55],[-8.95,-40.05],[-9.4,-37.55]],7.15,7.24,{sides:false});k.prism([[-25.75,-36.72],[-24.9,-38.4],[-24.3,-38.6],[-19.8,-37.8],[-19.8,-37.3],[-23.2,-37]],6.95,7.02,{sides:false});k.prism([[-31,-34.85],[-30.9,-35.4],[-29.2,-35.75],[-28.9,-35.55],[-30.4,-34.75]],6.9,6.98,{sides:false})})
  k.lamp(12.8,-46,10.05,{colour:[1,.8,.55],power:.7,radius:7})
  for(const x of [-4,20,30,40,56])k.lamp(x,PAR.yAt(x)+1.3,7.9,{colour:[1,.8,.55],power:.35,radius:5})
  k.fine(()=>{for(const x of [20,30,40,56])k.piece({birth:.9},()=>{const y=PAR.yAt(x)+1.03;k.mat('iron','#5d5f5e');k.box(x-.16,y,7.72,x+.16,y+.07,7.9,'f');k.mat('lamp','#ffd7a0');k.box(x-.13,y+.07,7.75,x+.13,y+.085,7.87,'f')})})
  return k.build(engine)
 }

 // ================ 5 louvres, doors, pipes, signs and the plant beside the temple
 const fittings=()=>{
  const k=kit('fittings',35,{birth:(x,y,z)=>min(.92,.1+.6*(x+50)/128+.2*z/12)}),R=k.rand
  // --- left granite wall
  hole(k,STONE,SQ,.3);hole(k,STONE,SLIT,.26,L=>{k.mat('panel','#54585b');k.louvre(0,3.42,L,1.87,{y:.05,deep:.1,pitch:.12,stile:.04});k.use('concrete','#a9a69d',()=>k.box(-.03,-.012,2.98,L+.03,.06,3.42,'k'))})
  const slats=(x,z,w,h,yy,c='#8d8f82',p=.1,mid=1,fill=.55)=>{k.use('flat','#191a18',()=>k.box(x,yy-.004,z,x+w,yy,z+h,'k'));k.mat('panel',c);k.fine(()=>{const n=max(2,round(h/p));for(let i=0;i<n;i++){const b=z+h*i/n;k.face([[x,yy-.03,b],[x+w,yy-.03,b],[x+w,yy-.01,b+h/n*fill],[x,yy-.01,b+h/n*fill]])}if(mid)k.box(x+w/2-.012,yy-.036,z,x+w/2+.012,yy-.004,z+h,'k')})}
  hole(k,STONE,VDOOR,.3,L=>{for(const [a,b] of [[0,L/2],[L/2,L]]){k.mat('panel','#7e8a96');k.box(a+.01,.08,2.8,a+.05,.13,5.1);k.box(b-.05,.08,2.8,b-.01,.13,5.1);slats(a+.05,2.83,b-a-.1,2.25,.12,'#98a4b0',.08,0,.8)}})
  // stainless double doors, mirror-dull: the sky above, the dark footway below
  for(const [q,z] of [[STEEL1,2.62],[STEEL2,2.45]])hole(k,STONE,q,.3,L=>{const t=q.z1;k.mat('paintwall','#6a655b');k.box(0,.235,z,L,.3,t,'k');aged(k,()=>{for(const [a,b,n] of [[.03,L/2,L/2-.09],[L/2,L-.03,L/2+.09]])leaf(k,a,b,z,t-.03,.18,'#bcb6a9',{vents:[[t-2.38,t-1.86],[t-.95,t-.44]],knob:n})},(x,y,h)=>{const v=curve([[z,.36],[z+1.2,.5],[z+1.9,.95],[t,1.05]],h);return [v,v*.98,v*curve([[z,1.05],[t,.9]],h)]});k.use('concrete','#827d72',()=>k.box(0,.0,z-.35,L,.3,z,'kb'))})
  k.piece({},()=>on(k,STONE,STEEL1.a-.12,STEEL1.b+.2,L=>k.use('ashlar','#5a5348',()=>k.box(0,-.035,5.42,L,.02,5.54,'k'))))
  blades(k,STONE,LONG.a,LONG.b,()=>5.44,6.08,{bay:1.05,heavy:9,colour:'#8a8578',pitch:.1,back:.2,fill:.62})
  for(const q of [WINA,WINB])hole(k,STONE,q,.24,L=>{k.window(0,q.z0,L,q.z1-q.z0,{y:.15,cols:2,rows:2,bar:.025,frame:.04,deep:.04,mat:'iron',colour:'#a9b0b0',type:'ward',tint:'#9fb0ac',sill:0});k.fine(()=>{k.mat('iron','#8f9696');for(const t of [.33,.67])k.tube([[L*t,.06,q.z0],[L*t,.06,q.z1]],.011,5)})})
  hole(k,STONE,DUCT,.2,L=>k.use('panel','#54534d',()=>k.louvre(0,DUCT.z0,L,DUCT.z1-DUCT.z0,{y:.03,deep:.06,pitch:.09,stile:.03})))
  // small lobby cut into the wall on the skew: tiles and a downpipe on the left, two brown steel doors on the right
  k.piece({},()=>{const z=street(-9.4,-45.6),t=4.55,A=STONE.at(NICHE.a),E=STONE.at(NICHE.b),P=[[A.x,A.y],[-10.88,-43.76],[-9.4,-42.41],[-7.93,-44.02],[E.x,E.y]],face=(i,fn)=>k.side(...P[i],...P[i+1],0,fn),plain=L=>k.face([[0,0,z-.3],[L,0,z-.3],[L,0,t],[0,0,t]])
   k.mat('concrete','#8b867b');face(0,plain);face(3,plain);k.use('concrete','#77746b',()=>{k.face([...P].reverse().map(p=>[...p,z+.02]));k.side(...P[0],...P[4],0,L=>k.face([[0,0,z-.6],[L,0,z-.6],[L,0,z+.02],[0,0,z+.02]]))});k.use('paintwall','#a5a196',()=>k.face(P.map(p=>[...p,t-.002])))
   face(1,L=>{tiled(k,()=>{k.mat('walltile',TILE);plain(L)},t);k.use('panel','#cfcdc6',()=>k.tube([[.58,-.08,z],[.58,-.08,t]],.055,9))})
   face(2,L=>{k.use('flat','#2a2622',()=>plain(L));leaf(k,.02,1.07,z,4.5,-.06,'#9c8b77',{knob:.96});leaf(k,1.28,L-.02,z,4.5,-.06,'#4d4236',{knob:1.38});tiled(k,()=>{k.mat('walltile',TILE);k.box(1.08,-.09,z,1.27,0,t,'kb')},t)
    const w=signs.draw('frontage fire door',40,64,g=>{g.strokeStyle='#e4e0d6';g.lineWidth=3;g.beginPath();g.arc(20,18,14,0,7);g.stroke();g.fillStyle='#a8322a';for(const [y,b] of [[42,24],[50,28],[58,20]])g.fillRect(20-b/2,y,b,4)});k.sign(w,.44,3.65,.3,.48,{y:-.068})})})
  for(const q of [L1,L2])blades(k,STONE,q.a,q.b,()=>q.z0,q.z1,{bay:1.06,heavy:1,colour:'#a3a69e',pitch:.086,deep:.075,back:.3,post:.022,fill:.62,slope:.5})
  hole(k,STONE,GRID,.16,L=>k.use('iron','#494a48',()=>{for(let i=1;i<8;i++)k.box(L*i/8-.008,.05,GRID.z0,L*i/8+.008,.07,GRID.z1,'tb')}))
  hole(k,STONE,RED,.62,L=>{const z=street(1.2,-46.9);leaf(k,.24,L,z,3.29,.5,'#7d8589',{vents:[[2.13,2.4]],knob:.34});k.use('flat','#3b3833',()=>k.face([[0,0,z-.4],[.25,.6,z-.4],[.25,.6,3.34],[0,0,3.34]]));k.mat('ashlar','#b3ab9d')
   for(let c=0,b=3.34;b>z-.3;b-=.4,c++)for(const [s,t] of c%2?[[.02,.38],[.4,.99]]:[[.02,.66],[.68,.99]]){const u=CUT[(c*2+(s>.1?1:0))%CUT.length],P=(q,h)=>[.012+.25*q,.6*q-.005,h],w=.65*(t-s);k.face([P(s,b-.391),P(t,b-.391),P(t,b-.008),P(s,b-.008)],{uv:[[u[0],u[1]],[u[0]+w,u[1]],[u[0]+w,u[1]+.41],[u[0],u[1]+.41]]})}})
  // sill under the long louvre, alarm lamps, brackets along the tile band, plaque
  k.piece({},()=>on(k,STONE,LONG.a,LONG.b,L=>k.use('concrete','#b9b5a8',()=>k.box(-.03,-.06,5.33,L+.03,.06,5.43,''))))
  const spot=(x,fn,w=.4)=>on(k,STONE,STONE.ofX(x-w/2),STONE.ofX(x+w/2),L=>fn(L/2));for(const [q,z] of [[-19.93,5.4],[-11.7,5.34]])k.piece({},()=>spot(q,x=>{k.mat('paint','#8f2f2a');k.cylinder(x,-.08,z,z+.12,.1,.07,10);k.use('iron','#5b5750',()=>k.box(x-.05,-.06,z-.06,x+.05,0,z,''))}))
  k.fine(()=>{for(const q of [-16.97,-15.61,-14.39,-13.1,-11.8])k.piece({},()=>on(k,BAND,BAND.ofX(q),BAND.ofX(q+.1),()=>k.use('iron','#4b4843',()=>{k.box(0,-.06,6.67,.035,0,6.87,'k');k.box(-.01,-.1,6.65,.045,-.03,6.69,'')})))})
  k.piece({},()=>spot(-24.15,x=>{k.mat('iron','#2d2c2a');k.box(x-.32,-.03,4.42,x+.32,0,4.82,'k');k.use('iron','#4a4842',()=>{for(const [a,b,c,d] of [[-.32,.32,4.42,4.45],[-.32,.32,4.79,4.82],[-.32,-.29,4.45,4.79],[.29,.32,4.45,4.79]])k.box(x+a,-.038,c,x+b,-.03,d,'k')})},.8))
  // red fire bells and their small plates, a mottled valve cover and a faded notice
  k.piece({},()=>{for(const [x,z,r] of [[-1.39,3.81,.125],[-1,3.81,.125],[-.61,3.81,.125],[-.25,3.81,.125],[.1,3.81,.095],[.42,3.81,.095],[1.11,3.88,.115]])spot(x,q=>{k.use('paint','#a3262a',()=>{for(let i=0;i<14;i++){const a=i/14*2*PI,b=(i+1)/14*2*PI,c=(t,o,rr)=>[q+cos(t)*rr,o,z+sin(t)*rr];k.face([c(a,0,r),c(b,0,r),c(b,-.05,r*.88),c(a,-.05,r*.88)].reverse());k.face([[q,-.078,z],c(b,-.05,r*.88),c(a,-.05,r*.88)].reverse())}});k.fine(()=>k.use('panel','#d9d5c9',()=>k.box(q-.028,-.079,z-.024,q+.028,-.07,z+.03,'k')))},.3)
   for(const x of [-.96,-.57,-.21,.11])spot(x,q=>k.use('iron','#3a3b3a',()=>k.box(q-.12,-.02,3.47,q+.12,0,3.63,'k')),.3);spot(.26,q=>{k.use('paint','#a3262a',()=>k.box(q-.1,-.04,3.795,q+.1,-.01,3.825,'k'));k.use('rust','#b9bcb8',()=>k.box(q-.19,-.035,2.14,q+.16,0,2.38,'k'))},.5);k.fine(()=>{spot(1.12,q=>k.use('paint','#a5ab95',()=>k.box(q-.1,-.005,3.63,q+.1,0,3.77,'k')),.3);spot(.45,q=>k.use('cloth','#c9574f',()=>k.box(q-.05,-.005,3.61,q+.05,0,3.66,'k')),.2)})})

  // --- white fire main: out of its valve recess, up beside the car park, under the parapet, along the stone and into the riser
  const main=(pts,r=.062)=>k.use('panel','#d6d4cd',()=>pipe(k,pts,r,10)),flange=(...L)=>k.use('panel','#cfcdc5',()=>{for(const [x,y,z] of L)k.tube([[x-.03,y-.002,z],[x+.03,y+.002,z]],.1,10)});k.piece({},()=>{main([[1.98,-45.7,2.58],[2,-46.1,2.6],[2.05,-46.12,3.08],[2.05,-46.12,6.5],[2.6,-46.6,6.5],[7.46,-46.95,6.38],[7.5,-46.98,5.37],[8.7,-47.42,5.32],[10.4,-47.52,5.33],[14.74,-47.85,5.3],[14.74,-47.86,4.05],[14.98,-47.88,3.74],[15.05,-47.88,3.74]]);main([[15.05,-47.84,5.56],[15.05,-47.9,3.8],[15.05,-47.91,street(14.9,-48.4)-.1]],.068)
   k.use('panel','#cfcdc5',()=>{for(const [x,y,z,r] of [[2.05,-46.12,4.68,.1],[2.05,-46.12,3.48,.1],[7.49,-46.97,5.95,.1],[14.74,-47.855,4.86,.085],[14.74,-47.855,4.5,.085],[14.74,-47.855,5.14,.095],[15.05,-47.9,3.95,.11],[15.05,-47.9,3.6,.11]])collar(k,x,y,z,r);for(const [x,y] of [[4,-46.77],[5.6,-46.85],[7,-46.93]])k.box(x-.02,y-.02,6.34,x+.02,y+.02,6.66,'tb')})
   flange([12.05,-47.645,5.32],[12.35,-47.67,5.317],[14.3,-47.817,5.303],[14.6,-47.84,5.301])
   // bolts through the pairs of flanges, plates and clamps of the hangers
   k.fine(()=>{k.mat('iron','#8f8d85');const bolts=(x,y,z,r,up)=>{for(let i=0;i<6;i++){const a=(i+.5)*PI/3,c=cos(a)*r,s=sin(a)*r;k.tube(up?[[x+c,y+s,z-.045],[x+c,y+s,z+.045]]:[[x-.05,y+c,z+s],[x+.05,y+c,z+s]],.011,4)}};for(const [x,y,z] of [[12.05,-47.645,5.32],[12.35,-47.67,5.317],[14.3,-47.817,5.303],[14.6,-47.84,5.301]])bolts(x,y,z,.081,0);for(const [x,y,z] of [[2.05,-46.12,4.68],[2.05,-46.12,3.48],[7.49,-46.97,5.95],[15.05,-47.9,3.95],[15.05,-47.9,3.6]])bolts(x,y,z,.082,1)
    k.mat('panel','#c9c7bf');for(const [x,y,z] of [[4,-46.77,6.465],[5.6,-46.85,6.428],[7,-46.93,6.393]]){k.box(x-.09,y-.07,6.625,x+.09,y+.07,6.65,'');k.box(x-.06,y-.1,z-.025,x+.06,y+.1,z+.025,'');for(const s of [-.085,.085])k.tube([[x,y+s,z-.05],[x,y+s,6.63]],.009,4)}})
   // the test pipe beside the riser, with a red wheel
   k.piece({},()=>{k.mat('panel','#cfcdc6');pipe(k,[[2.08,-46.12,5.02],[2.46,-46.06,5.02],[2.46,-46.06,4.2],[2.08,-46.12,4.2]],.022,7,.05);k.mat('iron','#777a78');k.box(2.43,-46.1,4.55,2.49,-46.02,4.67,'');k.mat('paint','#a3262a');k.tube([[2.46,-46.1,4.61],[2.46,-46.16,4.61]],.012,5);k.tube(Array.from({length:9},(_,i)=>[2.46+cos(i*PI/4)*.055,-46.165,4.61+sin(i*PI/4)*.055]),.009,5)})
   // raking brackets, and the hand wheel of the valve
   k.use('panel','#c5c3bb',()=>{for(const x of [9.75,11.3,13.93]){const w=JAMB.yAt(x),y=-47.52-(x-10.4)*.076;k.box(x-.02,y-.05,5.24,x+.02,w,5.262,'');k.tube([[x,y-.03,5.25],[x,w-.01,4.88]],.02,4);k.box(x-.025,w-.02,4.84,x+.025,w,5.25,'k')}})
   k.use('chrome','#a58a4c',()=>k.box(14.68,-47.95,4.12,14.8,-47.8,4.3,''));k.use('panel','#d6d4cd',()=>{const P=[];for(let i=0;i<=8;i++)P.push([14.62+.012*cos(i*PI/4),-47.98+cos(i*PI/4)*.075,4.24+sin(i*PI/4)*.075]);k.tube(P,.012,5);k.tube([[14.74,-47.9,4.22],[14.6,-47.98,4.24]],.014,5)})})
  k.piece({},()=>{k.mat('paint','#a3262a');k.tube([[2.05,-46.2,4.44],[2.05,-46.42,4.44]],.05,8);k.tube([[1.93,-46.44,4.44],[2.17,-46.44,4.44]],.028,6);k.mat('iron','#2a2b2b');for(const z of [4.13,4.36])k.cylinder(2.05,-46.12,z,z+.13,.105,.105,10);k.mat('panel','#cfcdc6');pipe(k,[[2.05,-46.1,4.72],[1.6,-46.02,4.72],[1.5,-46,4.64],[-1.5,-45.68,4.64],[-3,-45.45,4.64],[-6.1,-44.99,4.64],[-8.4,-44.7,4.67],[-9.2,-44.6,4.68],[-9.85,-44.44,4.68],[-9.87,-44.4,4.95]],.028,7)})
  // valve recess and the red and white guards round the pipes
  k.piece({},()=>spot(2.005,q=>{k.use('flat','#1d1b18',()=>k.box(q-.08,-.012,2.38,q+.08,.01,2.84,'k'))},.3))
  const stripes=signs.draw('frontage stripes',44,140,(g,w,h)=>{g.fillStyle='#e8e4da';g.fillRect(0,0,w,h);g.fillStyle='#a8262b';for(let i=-1;i<9;i++){g.beginPath();g.moveTo(0,i*22+22);g.lineTo(w,i*22-26);g.lineTo(w,i*22-15);g.lineTo(0,i*22+33);g.fill()}})
  for(const [x0,x1,y,z0,z1,bars,board] of [[1.62,2.22,-46.26,2.28,3.7,[3.43,3.05,2.57],1],[14.8,15.3,-48.12,street(14.9,-48.5)-.05,2.35,[2.31,2.01,1.62],0]])k.piece({},()=>{for(const x of [x0,x1])for(let i=0,n=5;i<n;i++){k.mat('paint',i%2?'#dcd8ce':'#a8262b');const a=z0+(z1-z0)*i/n,b=z0+(z1-z0)*(i+1)/n;k.box(x-.022,y-.022,a,x+.022,y+.022,b,(i?'b':'')+(i<n-1?'t':''))}
   for(const b of bars){const m=(x0+x1)/2;k.mat('paint','#dcd8ce');k.box(x0,y-.018,b-.02,m,y+.018,b+.02,'');k.mat('paint','#a8262b');k.box(m,y-.018,b-.02,x1,y+.018,b+.02,'');k.mat('paint','#dcd8ce');for(const x of [x0,x1])k.box(x-.018,y,b-.018,x+.018,y+.34,b+.018,'')}if(board)k.sign(stripes,x0+.04,2.54,.31,1,{y:y-.03})})
  // a coil of black cable hung under the parapet, seen from its edge, and two grey conduits that run down to the riser
  k.piece({},()=>{const n=k.detail<.6?4:9;for(let i=0;i<n;i++){const u=(i-(n-1)/2)/(n-1),w=sin(i*2.3)*.012,b=5.6+.05*((i*4)%5)+.12*u*u,P=[[.3,-46.02,6.64],[.38,-46.13,6.42],[.52,-46.2,6.12],[.5,-46.17,b+.14],[.34,-46.06,b],[.3,-45.93,b+.12],[.42,-45.86,6.1],[.36,-45.88,6.4],[.3,-45.94,6.64]];k.use('rubber',i%3?'#2b2d30':'#3b3e42',()=>k.tube(P.map(([q,y,z],j)=>[3.02+u*q*1.35+w*sin(j*.9)+(j>2&&j<6?.03:0),y+w,z]),.027,6))}
   k.mat('panel','#a9a59a');k.tube([[2.34,-46.2,6.62],[2.2,-46.26,6.2],[2.06,-46.27,5.75],[2.02,-46.24,5.5]],.022,6);k.tube([[2.52,-46.18,6.62],[2.38,-46.25,6.25],[2.2,-46.27,5.95],[2.1,-46.24,5.6]],.022,6);k.mat('rubber','#1f1f20')
   k.tube([[1.7,-46.2,6.6],[1.8,-46.27,6.36],[1.94,-46.31,6.1],[1.93,-46.3,5.85],[1.87,-46.27,5.62],[1.93,-46.24,5.44],[2.05,-46.22,5.35]],.018,6)
   k.tube(Array.from({length:10},(_,i)=>{const t=i/9;return [2.9+5.1*t,-46.3+.85*min(1,t*2.4),6.52-.42*t*(1-t)*(1+.3*sin(t*9))]}),.026,6);k.tube(Array.from({length:9},(_,i)=>{const t=i/8;return [2.9+4.9*t,-46.22+.76*min(1,t*2.2),6.54-.6*t*(1-t)]}),.018,5)
   k.fine(()=>k.use('panel','#6d6f6c',()=>{for(const x of [2.72,3.02,3.28])k.box(x-.05,-46.16,6.6,x+.05,-45.92,6.625,'')}))})
  // conduits on the tiles
  k.fine(()=>{k.mat('panel','#c7c6c0');k.piece({},()=>{const y=PAR.yAt(-.9)-.025;pipe(k,[[-1.15,y+.05,8.32],[-.9,y,8.3],[-.9,y,6.62],[-.7,y+.35,6.6]],.018,6)});k.piece({},()=>pipe(k,[[-9.3,-44.5,8.1],[-9.32,-44.58,6.6],[-9.3,-44.53,6.4],[-9.25,-44.54,5.24],[-8.95,-44.59,5.22]],.016,6))})

  // --- four galvanised exhaust pipes with T-shaped caps, rising in front of the parapet
  const flue=(x,dx)=>{const y=PAR.yAt(x)-.13;k.mat('panel','#a9aaa6');const low=dx==='in'?[[x+.35,-45.25,6.4],[x+.2,-45.9,6.46]]:dx<0?[[-6.4,-44.8,6.44],[-6.2,-45.2,6.48],[x-.7,y+.42,6.48]]:[[1.9,-45.85,6.3],[1.75,-46.5,6.52],[x+.75,y+.1,6.52]]
   k.piece({},()=>{pipe(k,[...low,[x,y+.02,6.62],[x,y,7.1],[x,y,11.22]],.1,12,.3);for(const z of [7,9.1])collar(k,x,y,z,.118,.06);k.tube([[x-.27,y,11.24],[x+.27,y,11.24]],.112,12);k.use('flat','#1b1b1b',()=>{for(const s of [-1,1]){const P=[];for(let i=0;i<12;i++)P.push([x+s*.262,y+cos(i/12*2*PI)*.108*s,11.24+sin(i/12*2*PI)*.108]);k.face(P)}})
    k.fine(()=>{for(const z of [7.6,8.3])k.box(x-.13,y+.02,z,x+.13,y+.14,z+.03,'k')})})}
  flue(-3.2,-1);flue(-2.95,'in');flue(-2.25,'in');flue(-2,1)
  k.piece({},()=>{for(const [x,w] of [[-3.9,.62],[-1.85,.5]]){const y=PAR.yAt(x)+.16;k.mat('panel','#868c8d');k.face([[x,y,8.95],[x+w,y-.12,8.95],[x+w,y-.12,11],[x,y,11]]);k.face([[x,y+.02,8.95],[x,y+.02,11],[x+w,y-.1,11],[x+w,y-.1,8.95]]);k.mat('steel','#8a8f90');k.box(x-.02,y-.02,8.4,x+.02,y+.02,11.02);k.box(x+w-.02,y-.14,8.4,x+w+.02,y-.1,11.02)}})
  // floodlights on the bastion
  const flood=(x,y,z,d)=>k.piece({},()=>k.frame(x,y,z,d,()=>{k.mat('iron','#2c2d2e');k.box(-.2,-.32,-.13,.2,-.12,.16,'');k.mat('panel','#c8ccc8');k.face([[-.17,-.325,-.1],[.17,-.325,-.1],[.17,-.325,.13],[-.17,-.325,.13]]);k.mat('iron','#4a4b4b');k.box(-.03,-.14,-.3,.03,.02,-.12,'')}))
  // machines in the sunk bays of the open frame on top, on feet, each bay with its gully
  for(const [x,y,q] of [[-12.95,-41.05,0],[-10.8,-41.75,1]])ROOF.airUnit(k,x,y,11.01,{w:1.3,d:1.1+.1*q,h:1.12,deg:-17,hood:false,stub:!q,colour:q?'#aeb6ba':'#b9c0c3'})
  ROOF.hatch(k,-15.05,-39.7,11.01,{deg:-17,w:.85,d:.85});for(const [x,y] of [[-18.35,-41],[-15.95,-41.95],[-13.75,-42.7],[-11.55,-43.4]])ROOF.outlet(k,x,y,11.01,{deg:-17,s:.24})
  flood(-21.75,-39.2,10.15,-75);flood(-8.59,-42.5,11.9,70);k.lamp(-22.2,-39.4,10.1,{colour:[1,.92,.78],power:.5,radius:8})

  // --- car-park mouth and what can be seen inside
  blades(k,new Line([[2.75,-45.3],[7.85,-45.3]]),0,5.1,()=>5.79,6.62,{bay:1.02,heavy:9,colour:'#5c5850',pitch:.075,back:.12})
  k.piece({},()=>{const tube=(x,y0,y1,z)=>{k.mat('panel','#d8d6cd');k.box(x-.09,y0,z+.03,x+.05,y1,z+.09,'');k.mat('lamp','#eef4ff');k.box(x-.055,y0+.03,z-.02,x-.005,y1-.03,z+.03,'')};for(let i=0;i<7;i++){const y=-45+i*2.1;tube(8.46,y,y+1.25,4.33-.105*(y+45))}for(let i=0;i<4;i++){const y=-42.3+i*2.25;for(const z of [3.96,4.07]){k.mat('panel','#cfcdc2');k.box(.03,y,z-.045,.06,y+1.95,z+.045,'l');k.mat('lamp','#eef4ff');k.box(.06,y+.04,z-.018,.1,y+1.91,z+.018,'l')}}})
  // left wall inside: plaster below, air louvres above
  const inner=new Line([[0,-45.05],[0,-33]]);blades(k,inner.shift(.13),0,11.6,()=>4.17,5.84,{bay:1.7,heavy:9,colour:'#3a3632',pitch:.15,back:.11})
  for(const [x,y,o] of [[7.6,-44,.8],[7.6,-39,1.6],[1.2,-41.5,1.7],[4.5,-33,1],[4.5,-26,.8]])k.lamp(x,y,cpRoof(y)-o,{colour:[.86,.94,1],power:.6,radius:8})
  // round mirror, a long drain pipe with cables on the right wall, black pipes in the corner of the ceiling, what stands along the foot of the wall
  mirror(k,8.3,-40.4,3.32,-52)
  k.piece({},()=>{const F=(y,h)=>[8.47,y,cpFloor(y)+h];k.mat('rubber','#252627');k.tube([F(-44.9,.98),F(-41,1.03),F(-36,1.1),F(-30,1.1)],.05,8);k.tube([F(-44.9,1.12),F(-42.6,1.09),F(-40,1.17),F(-36,1.21),F(-30,1.2)].map(([x,y,z])=>[x+.04,y,z]),.016,5);k.tube([F(-44.9,1.16),F(-43,1.15),F(-39,1.2),F(-34,1.25)].map(([x,y,z])=>[x+.045,y,z]),.012,5)
   k.mat('iron','#85877f');for(let y=-44.2;y<-31;y+=2.2)k.box(8.41,y-.02,cpFloor(y)+.9,8.55,y+.02,cpFloor(y)+1.24,'r');k.mat('paint','#a3262a');k.tube([[8.47,-43.62,cpFloor(-43.6)+.99],[8.47,-43.4,cpFloor(-43.4)+1]],.075,8);k.tube([[8.4,-43.51,cpFloor(-43.5)+1],[8.3,-43.51,cpFloor(-43.5)+1]],.016,5)
   k.mat('rubber','#1d1e1f');for(const [x,z,r] of [[8.44,5.66,.045],[8.33,5.7,.03]])k.tube([[x,-44.95,z],[x,-36,z],[x,-30,z-.84]],r,7);k.tube([[8.44,-41.2,5.66],[8.48,-41.2,5.4],[8.5,-41.2,4.7]],.022,6)
   k.fine(()=>{k.mat('rubber','#5b6a3a');const q=[];for(let i=0;i<=30;i++){const a=i/30*3*2*PI;q.push([8.05+cos(a)*(.3-.01*i/3),-42.2+sin(a)*(.26-.008*i/3),cpFloor(-42.2)+.03+.0016*i])}k.tube([...q,[7.6,-42.6,cpFloor(-42.6)+.03],[7.3,-43.2,cpFloor(-43.2)+.03]],.016,5)
    const z=cpFloor(-42.9);k.mat('panel','#c39a1f');k.box(8.02,-43.15,z+.08,8.4,-42.7,z+.42);k.mat('iron','#3c3d3d');for(const y of [-43.08,-42.77])k.tube([[8.02,y,z+.08],[7.9,y,z+.75],[7.88,y,z+.92]],.014,5);k.mat('rubber','#1b1b1c');for(const y of [-43.17,-42.68])k.tube([[8.12,y-.02,z+.1],[8.12,y+.02,z+.1]],.1,9)
    k.mat('timber','#8c7048');for(let i=0;i<4;i++)k.tube([[8.02+.03*i,-41.5+.11*i,cpFloor(-41.4)],[8.42,-41.42+.1*i,cpFloor(-41.4)+1.5+.13*(i%3)]],.018,4)})})
  // perforated ceiling panels near the mouth
  k.fine(()=>{k.piece({},()=>{for(let i=0;i<6;i++)for(let j=0;j<6;j++){const y=-45.05+i*1.25,x=.05+j*1.42,z=5.84;k.mat('panel',dim('#9a9d95',1-.13*i));k.box(x,y,z-.02,x+1.4,y+1.23,z,'t');k.use('flat','#24231f',()=>{for(let a=0;a<4;a++)for(let b=0;b<3;b++)k.box(x+.22+a*.3,y+.24+b*.34,z-.026,x+.28+a*.3,y+.3+b*.34,z-.021,'t')})}})})
  // doors and boards on the left wall (it faces +x), signs on the right wall (it faces -x)
  k.piece({},()=>on(k,inner,0,11.6,()=>{const f=y=>cpFloor(y)-.02;leaf(k,2.05,3.1,f(-42.5)-.1,3.26,-.05,'#5e7380',{knob:2.98});k.mat('timber','#c19a6c');k.box(3.28,-.05,f(-41.2)-.05,4.22,0,3.4,'kb');k.mat('timber','#a87c50');k.box(4.23,-.05,f(-40.3)-.05,5.55,0,3.4,'kb');k.fine(()=>{k.mat('iron','#2b2b2b');k.box(3.33,-.09,2.05,3.45,-.05,2.09,'k');k.mat('panel','#8f928c');k.box(5.85,-.09,3,6.12,0,3.25,'k');k.box(6.72,-.06,2.25,6.82,0,2.42,'k');WALL.cctv(k,1.35,3.7,{deg:-38,tilt:20});k.mat('rubber','#26262a');pipe(k,[[3.4,-.03,3.4],[3.42,-.03,3.62],[5.9,-.03,3.66],[6.77,-.03,3.66],[6.77,-.03,2.42]],.016,5)})}))
  const five=signs.draw('frontage 5 km/h',72,72,(g,w)=>{g.fillStyle='#e9e6dd';g.beginPath();g.arc(36,36,35,0,7);g.fill();g.strokeStyle='#b0262b';g.lineWidth=8;g.beginPath();g.arc(36,36,30,0,7);g.stroke();g.fillStyle='#222';g.fillRect(28,18,18,6);g.fillRect(28,18,6,18);g.fillRect(28,32,16,6);g.fillRect(40,34,7,16);g.fillRect(27,47,17,6)}),nosm=signs.draw('frontage no smoking',72,72,(g)=>{g.fillStyle='#e9e6dd';g.beginPath();g.arc(36,36,35,0,7);g.fill();g.fillStyle='#222';g.fillRect(14,33,38,7);g.strokeStyle='#b0262b';g.lineWidth=7;g.beginPath();g.arc(36,36,30,0,7);g.moveTo(15,15);g.lineTo(57,57);g.stroke()})
  k.piece({},()=>k.frame(8.53,-45,0,-90,()=>{k.sign(five,-.45,3.55,.38,.38,{y:-.02});k.sign(nosm,-.94,3.55,.38,.38,{y:-.02});k.mat('panel','#1f4f8f');k.box(-1.2,-.025,2.85,-.4,0,3.42,'k');letters(k,'ATTENTION\n注意 小心駕駛',-.8,3.14,.66,{font:'sans',size:26,colour:'#ecebe4'},{y:-.03})}))
  k.piece({},()=>{const z=cpFloor(-44.5);k.mat('panel','#c39a1f');k.box(2.86,-44.9,z,3.14,-44.55,z+1.25);k.mat('flat','#222');k.box(2.9,-44.91,z+.75,3.1,-44.9,z+1.05,'k');for(let i=0;i<8;i++){k.mat('paint',i%2?'#1f1f1f':'#c9a31f');k.box(3.14+i*.32,-44.76,z+.92,3.14+(i+1)*.32,-44.7,z+1,i?'l':'')}
   k.mat('plastic','#b5431f');for(const [x,y] of [[7.7,-44.3],[7.9,-43.5],[7.2,-41]]){const q=cpFloor(y);k.lathe([[.17,0],[.17,.03],[.12,.03],[.03,.66],[0,.68]],x,y,q,10);k.use('plastic','#d8d5cb',()=>k.lathe([[.093,.26],[.06,.42]],x,y,q+.004,10))}})
  k.fine(()=>{const g=signs.draw('frontage arrow',40,80,(c)=>{c.fillStyle='#d9d6cb';c.fillRect(16,30,8,50);c.beginPath();c.moveTo(20,0);c.lineTo(38,34);c.lineTo(2,34);c.fill()});for(const y of [-43.6,-37])k.piece({style:'show'},()=>{const z=cpFloor(y)+.012,s=-.112;const uv=[[g.u0,g.v1],[g.u1,g.v1],[g.u1,g.v0],[g.u0,g.v0]];k.face([[5.2,y,z],[5.9,y,z],[5.9,y+1.6,z+1.6*s],[5.2,y+1.6,z+1.6*s]],{batch:k.signB,uv,mat:0,tint:'#ffffff'})})})

  // --- dark louvre bands left and right of the clinic door
  const a0=PAR.ofX(7.8),a1=PAR.ofX(29.55),lv=PAR.shift(-.06),q0=lv.ofX(7.8),q1=lv.ofX(29.55);blades(k,lv,q0,q1,s=>5.58-.14*(s-q0)/(q1-q0),6.63,{bay:.7,heavy:4,pitch:.095,back:.09})
  k.piece({},()=>{k.mat('cloth',DARK);k.box(7.78,-47.55,5.58,7.82,-46.9,6.63,'');k.box(29.53,-48.02,5.44,29.57,-47.72,6.63,'')});blades(k,VENT,0,VENT.len,()=>5.5,6.58,{bay:.69,heavy:4,pitch:.095});k.piece({},()=>{k.mat('cloth',DARK);k.box(34.27,-47.86,5.5,34.31,-47.2,6.6,'');k.box(34.3,-47.84,5.48,36.2,-47.3,5.51,'')})
  k.piece({},()=>{k.mat('paint','#79453f');pipe(k,[[36.4,-47.93,5.43],[59.9,-48.42,5.43],[59.98,-48.5,4.6]],.027,7);k.fine(()=>{k.mat('iron','#5d4a44');for(let x=38.6;x<59;x+=2.85){const y=-47.93-(x-36.4)*.02085;k.box(x-.015,y-.04,5.39,x+.015,y+.09,5.47,'')}});k.mat('paint','#8c2b2a');pipe(k,[[59.98,-48.5,4.62],[60.05,-48.95,4.48],[62.2,-48.85,4.5],[62.2,-48.76,2.72],[60.87,-48.8,2.7]],.048,8);k.tube([[62.05,-48.86,4.5],[62.13,-48.855,4.5]],.075,9);k.tube([[60.2,-48.945,4.482],[60.27,-48.94,4.483]],.075,9)})

  // --- clinic wall: lattice windows, signs, cabinet
  const lattice=signs.draw('frontage lattice',150,90,(g)=>{g.strokeStyle='#8d8878';g.lineWidth=2.6;const c=30;for(let i=0;i<5;i++)for(let j=0;j<3;j++){const x=15+i*c,y=15+j*c;g.beginPath();g.arc(x,y,4.2,0,7);g.stroke();for(let q=0;q<4;q++){const a=q*PI/2+PI/4;g.beginPath();g.arc(x+cos(a)*8.2,y+sin(a)*8.2,4.6,0,7);g.stroke()}g.beginPath();g.arc(x+c/2,y+c/2,5.5,0,7);g.stroke()}})
  for(const [q,n,c] of [[WIN1,3,'#b5ad98'],[WIN2,3,'#b5ad98'],[WIN3,2,'#dcd8cd']])hole(k,PLASTER,q,.26,L=>{const h=q.z1-q.z0,z=q.z0,w=L/n,b=(x,a,B,t=.045)=>k.box(x,.03,a,x+t,.075,B,'kb'),r=(v,t=.045)=>k.box(0,.025,v,L,.07,v+t,'kb');k.mat('paint',c);r(z,.03);r(q.z1-.03,.03);r(z+.1);r(q.z1-.145);b(0,z,q.z1,.03);b(L-.03,z,q.z1,.03)
   for(let i=0;i<n;i++){b(w*i+.1,z,q.z1);b(w*(i+1)-.145,z,q.z1);k.sign(lattice,w*i+.145,z+.145,w-.29,h-.29,{y:.055})}},{mat:'paintwall',colour:'#bdb6a7',back:'#0f0f0e'})
  k.piece({style:'pop'},()=>on(k,PLASTER,PLASTER.ofX(15.76),PLASTER.ofX(18.72),L=>{k.mat('panel','#d6d2c2');k.box(0,-.07,4.03,L,0,4.66,'k');k.mat('alu','#9d9d97');for(const [a,b,c,d] of [[-.02,L+.02,4.01,4.045],[-.02,L+.02,4.645,4.68],[-.02,.02,4.01,4.68],[L-.02,L+.02,4.01,4.68]])k.box(a,-.085,c,b,-.05,d,'k');letters(k,'日夜門診  假日照常',L/2,4.46,2.5,{font:'serif',weight:500,colour:'#858c89',gap:.18,size:44},{y:-.075,depth:.02,edge:'#737a77',glow:.12});letters(k,'24 HOUR  OUTPATIENT SERVICE',L/2,4.17,2.72,{font:'roman',weight:600,colour:'#7f8784',gap:.06,size:32},{y:-.075,depth:.02,edge:'#6c7370',glow:.12})}))
  k.piece({style:'pop'},()=>on(k,PLASTER,PLASTER.ofX(21.55),PLASTER.ofX(23.76),L=>{k.mat('polished','#2b2c2e');k.box(0,-.05,4.03,L,0,4.64,'k');letters(k,'李樹芬醫學基金會',L/2,4.45,1.5,{font:'serif',size:32,colour:'#4b4e50',gap:.1},{y:-.056});letters(k,'LI SHU FAN MEDICAL FOUNDATION',L/2,4.18,1.9,{font:'roman',size:24,colour:'#4b4e50'},{y:-.056})}))
  k.piece({},()=>{const z=street(24.8,-48.6);k.mat('panel','#dad8d0');k.box(23.4,-48.35,z,26.2,-47.8,2.95);k.mat('panel','#c9c7bf');k.box(23.36,-48.4,2.9,26.24,-47.78,2.99);const e=signs.draw('frontage cabinet',160,96,(g)=>{g.strokeStyle='#a8aaa6';g.lineWidth=2.4;for(let i=0;i<6;i++){g.beginPath();g.arc(38+i*17,60-(i%2)*18,15,0,7);g.stroke();g.beginPath();g.moveTo(30+i*17,92);g.quadraticCurveTo(36+i*20,60,42+i*17,34);g.stroke()}});k.sign(e,24,z+.25,1.7,1.02,{y:-48.357});k.fine(()=>k.use('flat','#8d8c86',()=>{for(const x of [24.32,25.25])k.box(x,-48.356,z+.05,x+.012,-48.35,2.86,'k')}))})

  // --- clinic entrance: crest, name, glass doors
  const crest=signs.draw('frontage crest',120,160,(g)=>{const D='#26302c',P=(c,...q)=>{g.fillStyle=c;g.beginPath();q.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()}
   g.fillStyle=D;g.beginPath();g.moveTo(24,6);g.quadraticCurveTo(42,13,60,8);g.quadraticCurveTo(78,13,96,6);g.quadraticCurveTo(90,26,95,52);g.quadraticCurveTo(100,92,86,112);g.lineTo(60,124);g.lineTo(34,112);g.quadraticCurveTo(20,92,25,52);g.quadraticCurveTo(30,26,24,6);g.fill()
   for(const m of [0,1]){const X=x=>m?120-x:x,W='#e6e3d8';P(W,[X(31),14],[X(56),16],[X(56),30],[X(48),25],[X(34),29]);P(W,[X(33),35],[X(46),31],[X(53),44],[X(42),56],[X(32),52]);P(W,[X(31),58],[X(40),62],[X(41),76],[X(31),80]);P(W,[X(32),86],[X(43),81],[X(53),94],[X(45),106],[X(37),105]);P(W,[X(57),99],[X(57),116],[X(49),110])}
   g.fillStyle='#2f8562';g.fillRect(54,48,12,42);g.fillRect(44,62,32,13)
   g.lineCap='butt';g.lineWidth=20;g.strokeStyle=D;g.beginPath();g.moveTo(6,120);g.quadraticCurveTo(60,166,114,120);g.stroke();g.lineWidth=13;g.strokeStyle='#e6e3d8';g.beginPath();g.moveTo(10,122);g.quadraticCurveTo(60,164,110,122);g.stroke();g.fillStyle='#2f6f55';for(let i=0;i<8;i++){const t=(i+1)/9,x=10+100*t,y=122+84*t*(1-t);g.fillRect(x-3.5,y-3.5,7,7)}})
  const F=(x,y,fn)=>k.piece({style:'pop'},()=>k.frame(x,y,0,0,fn));F(29.6,-47.87,()=>{k.sign(crest,2.03,4.5,.8,1.07,{y:-.012,depth:.03,edge:'#3a413d',glow:.25});letters(k,'養和醫院',2.44,3.93,2.13,{font:'serif',weight:800,colour:'#26282a',gap:.42},{y:-.012,depth:.035,edge:'#4b4d4e',glow:.15});letters(k,'HONG KONG SANATORIUM & HOSPITAL',2.4,3.62,2.8,{font:'roman',weight:700,colour:'#26282a',size:30},{y:-.012,depth:.024,edge:'#4b4d4e',glow:.15})})
  k.piece({},()=>k.frame(30.82,-47.87,0,0,()=>{const z=street(32,-48.6)+.12,y=.56;k.mat('alu','#a7aaa8');for(const x of [0,.98,2.54])k.box(x,y,z,x+.06,y+.1,3.38);k.box(0,y,2.72,2.6,y+.12,2.86,'');k.box(0,y,3.3,2.6,y+.1,3.38,'');k.box(.9,y-.12,2.84,2.6,y+.06,3.02,'');k.glass(.06,2.86,2.54,3.3,{y:y+.05,type:'lobby',tint:'#cfd8d3'});k.pane([[.06,y+.05,z+.05],[.98,y+.05,z+.05],[.98,y+.05,2.72],[.06,y+.05,2.72]],{type:'clear',tint:'#b9c4bf'});k.pane([[1.04,y+.03,z+.02],[1.42,y+.03,z+.02],[1.42,y+.03,2.72],[1.04,y+.03,2.72]],{type:'clear',tint:'#b9c4bf'});k.mat('alu','#8f9391');k.box(1.4,y+.01,z,1.45,y+.05,2.72);k.mat('rubber','#35332f');k.box(.2,-.3,z-.02,2.4,.5,z+.008,'b');k.mat('lamp','#ffe2b4');k.box(.8,.2,3.372,1.8,.32,3.392,'t');const e=signs.text('24',{font:'sans',size:34,colour:'#b0262b',back:'#e6e2d6'});k.sign(e,.24,2.05,.34,.3,{y:y+.04})
   k.fine(()=>{k.mat('alu','#8f9391');k.box(1.06,y-.03,2.66,1.98,y+.02,2.72,'k');k.mat('plastic','#232425');k.box(1.2,y-.06,2.74,1.46,y-.01,2.8,'k');k.mat('steel','#b9bcba');for(const [x,o] of [[1.36,-.07],[.9,-.03]]){k.tube([[x,y+o,z+.75],[x,y+o,z+1.5]],.014,6);for(const h of [.8,1.45])k.box(x-.008,y+o,z+h,x+.008,y+.05,z+h+.02,'k')}
    const t=signs.text('推 PUSH',{font:'sans',size:20,colour:'#2b3438',back:'#dfe3df'});k.sign(t,1.12,z+1.16,.18,.07,{y:y+.018});k.mat('cloth','#dcd9cf');k.box(.36,y+.036,z+1.08,.57,y+.044,z+1.38,'k');k.mat('cloth','#c9d6dd');k.box(.6,y+.036,z+1.12,.74,y+.044,z+1.32,'k')});WALL.cctv(k,2.3,2.98,{kind:'dome',out:.16,y})}))
  k.lamp(32.1,-47.6,3.2,{colour:[1,.86,.64],power:.42,radius:6});k.lamp(32.1,-45,3.6,{colour:[1,.9,.72],power:.5,radius:6});k.lamp(32.1,-48.9,6.1,{colour:[1,.9,.7],power:.16,radius:5})

  // --- brown wall: cast-iron stack in its slot, street plate
  k.piece({},()=>{k.mat('flat','#26211b');on(k,BROWN,PIPESLOT.a,PIPESLOT.b,L=>{k.face([[0,.3,-.4],[L,.3,-.4],[L,.3,3.8],[0,.3,3.8]]);k.use('concrete','#6f6352',()=>{k.face([[0,-.148,-.4],[0,.3,-.4],[0,.3,3.8],[0,.104,3.8]]);k.face([[L,.3,-.4],[L,-.148,-.4],[L,.104,3.8],[L,.3,3.8]]);k.face([[L,.104,3.8],[0,.104,3.8],[0,.3,3.8],[L,.3,3.8]])});k.mat('panel','#474d54');for(let i=0;i<4;i++){const z=-.4+i*1.02,y=.03+(z-2)*.06;k.cylinder(L/2,y,z,z+1.02,.13,.13,14);k.cylinder(L/2,y,z+.9,z+1.03,.165,.165,14)}})})
  F(53.5,lotY(54)-.045,()=>{k.mat('panel','#dedbd0');k.box(0,-.02,2.33,1.15,.05,2.7);const e=signs.text('Wong Nai Chung Road\n黃泥涌道',{font:'sans',weight:600,size:30,colour:'#23272a',back:'#e2dfd5',border:'#23272a'});k.sign(e,.02,2.35,1.11,.33,{y:-.024})})

  // --- service bay: doors, oil inlet, awning, pipes, ducts
  const y=-48.62,OLD='#a7a698';hole(k,YARD,YH[7],1.1,L=>{k.mat('iron','#4b4a45');for(let x=1.2;x<L;x+=2.3)k.box(x,.3,5.36,x+.08,.4,6.57,'tb');k.mat('panel','#77756a');k.box(4.6,.35,5.4,6.2,1,6.3,'');k.mat('panel','#77725f');k.louvre(2.75,5.36,1.5,1.04,{y:.02,deep:.06,pitch:.1,stile:.05});k.use('limewash','#8f8b80',()=>k.box(2.55,-.02,5.36,2.75,.3,6.57,'k'));k.use('rust','#8a6f58',()=>k.box(2.65,-.46,4.92,3.85,0,5.08,'k'));k.fine(()=>{k.mat('rust','#8f8a7a');for(let i=0;i<5;i++)k.box(2.85,-.5,5.2+i*.225,3.85,-.46,5.235+i*.225,'');k.box(3.8,-.51,5.1,3.85,-.45,6.5,'')})},{colour:'#55524b',back:'#12120f'})
  hole(k,YARD,YH[0],.2,L=>{k.mat('paint','#dcd9cf');for(const [a,b,c,d] of [[0,L,1.59,1.64],[0,L,2.32,2.37],[0,.05,1.64,2.32],[L-.05,L,1.64,2.32]])k.box(a,.02,c,b,.09,d,'k');slats(.05,1.64,L-.1,.68,.08,'#54473b',.085)},{mat:'limewash',colour:'#dedbd2'})
  hole(k,YARD,YH[1],.2,L=>{k.mat('paint','#aeb0a1');k.box(0,-.02,.1,.05,.1,2.32,'k');k.box(L-.05,-.02,.1,L,.1,2.32,'k');k.box(0,-.02,2.26,L,.1,2.32,'k');for(const [a,b,n] of [[.05,L/2-.01,L/2-.12],[L/2+.01,L-.05,L/2+.12]]){leaf(k,a,b,.14,2.26,.06,'#a4a697',{knob:n,mat:'paint'})}slats(.1,1.55,.85,.55,.058,'#5d5545',.11);slats(1.32,1.54,.8,.55,.058,'#5d5545',.11)})
  hole(k,YARD,YH[2],.12,L=>{k.use('timber','#b3b1a5',()=>k.box(0,.03,1.61,L,.1,2.38,'k'));k.mat('paint','#8d8c80');for(const [a,b,c,d] of [[0,L,1.59,1.63],[0,.04,1.63,2.38],[L-.04,L,1.63,2.38]])k.box(a,-.02,c,b,.03,d,'k')})
  hole(k,YARD,YH[3],.5,L=>{k.mat('paint','#9d998e');k.box(0,-.03,-.1,.07,.1,2.3);k.box(L-.07,-.03,-.1,L,.1,2.3);k.box(0,-.03,2.22,L,.1,2.32,'');k.mat('paint','#8b8c82');k.box(.07,.12,-.1,L-.07,.17,1.5,'kb');slats(.07,1.5,L-.14,.7,.17,'#77786d',.14)});hole(k,YARD,YH[4],.3,L=>{k.mat('panel','#85898a');const n=30;for(let i=0;i<n;i++){const a=.1+2.5*i/n,b=.1+2.5*(i+1)/n;k.face([[.05,.2,a],[L-.05,.2,a],[L-.05,.16,(a+b)/2],[.05,.16,(a+b)/2]]);k.face([[.05,.16,(a+b)/2],[L-.05,.16,(a+b)/2],[L-.05,.2,b],[.05,.2,b]])}k.mat('steel','#6d706f');k.box(0,.06,-.1,.07,.24,2.6);k.box(L-.07,.06,-.1,L,.24,2.6)})
  hole(k,YARD,YH[5],.2,L=>{k.mat('iron','#8d8670');k.louvre(0,3.9,L,1.15,{y:.02,deep:.06,pitch:.05,stile:.05});k.fine(()=>{for(let i=1;i<7;i++)k.box(L*i/7-.008,.012,3.94,L*i/7+.008,.03,5.01,'kb')})});hole(k,YARD,YH[6],.9,L=>{k.mat('iron','#5b5d5b');k.box(.9,.4,3.8,1.1,.6,6.3);k.box(0,.3,4.5,L,.38,4.56,'');k.mat('panel','#a5a59d');k.box(1.4,.5,3.9,2.3,.85,5.1,'')})
  // lintel flashing, dark slots under the plant, white pipe on the pier
  k.piece({},()=>{k.mat('rust','#a49c88');k.box(63.2,y-.1,2.38,66.95,y,2.415,'k');k.use('flat','#1a1a18',()=>{k.box(65.81,y-.012,4.88,66.86,y,5.02,'k');k.box(68.84,y-.012,4.86,69.85,y,5.01,'k')});k.mat('panel','#c5c2b6');k.tube([[67,y-.09,3.16],[69,y-.09,3.12]],.05,8);k.mat('rubber','#232322');for(const [x,z] of [[66.98,3.16],[69.02,3.12]])k.tube([[x-.07,y-.09,z],[x+.07,y-.09,z]],.068,8)})
  // oil inlet: steel cabinet with a notice, red boards with white letters
  k.piece({},()=>k.frame(60.8,y-.02,0,0,()=>{k.mat('panel','#8e908c');k.box(.02,-.24,.02,1.28,0,1.33);k.fine(()=>{k.mat('panel','#6b6d69');k.box(.02,-.246,1.3,1.28,-.24,1.33,'k');k.box(1.16,-.262,1.16,1.2,-.24,1.24,'k')});k.mat('paint','#b52b2a');k.box(.47,-.25,.7,1.08,-.24,1.3,'k');letters(k,'不准吸煙\nNO SMOKING',.775,1.02,.4,{font:'sans',size:24,colour:'#5c1514'},{y:-.254})
   for(const [str,x0,x1,z0,z1] of [['注意\n柴油\n入口',.21,.56,1.83,2.28],['請勿停泊車輛\n或擺放雜物',.21,1.02,1.54,1.82]]){k.mat('paint','#b5302e');k.box(x0,-.012,z0,x1,0,z1,'k');letters(k,str,(x0+x1)/2,(z0+z1)/2,(x1-x0)*(x1-x0>.5?.9:.62),{font:'sans',weight:700,size:26,colour:'#e8e2d8'},{y:-.016})}
   letters(k,'HKSH DIESEL OIL INLET',.61,1.435,.86,{font:'sans',weight:700,size:24,colour:'#2b2d30'},{y:-.006});k.mat('paint','#b5302e');k.face([[.72,-.006,2.11],[.83,-.006,1.99],[.94,-.006,2.11],[.83,-.006,2.23]])}))
  // awning of dark netting over the doors, with brown trays along its foot
  k.piece({},()=>{const S=[[y-.02,2.56],[y-.02,3.22],[y-.12,3.22],[y-.5,2.72],[y-.5,2.56]];k.mat('limewash','#b3ad9b');bar(k,S,63.18,63.5);bar(k,S,65.5,65.81);k.mat('net','#1c1d1a');k.face([[63.5,y-.48,2.62],[65.5,y-.48,2.62],[65.5,y-.06,3.2],[63.5,y-.06,3.2]]);k.face([[65.5,y-.47,2.61],[63.5,y-.47,2.61],[63.5,y-.05,3.19],[65.5,y-.05,3.19]]);k.mat('paint','#aea793');for(const [a,b] of [[63.95,64.1],[64.55,64.62],[65.02,65.2]])k.tube([[a,y-.09,3.2],[b,y-.5,2.64]],.018,5);k.mat('timber','#83705b');k.box(63.52,y-.54,2.47,64.49,y,2.63,'');k.box(64.58,y-.54,2.47,65.48,y,2.63,'')})
  k.piece({},()=>{for(const [x0,x1,z,r,o,c] of [[61.95,73.5,3.77,.042,.09,'#5d5b54'],[61.95,73.5,3.6,.03,.07,'#484742'],[61.95,73.5,3.44,.045,.1,'#55534c'],[62.1,73.6,3.27,.04,.09,'#3f3e3a']]){k.mat('panel',c);k.tube([[x0,y-o,z],[x1,y-o,z],[x1+.05,y-o,z+.8]],r,8);lid(k,[x0,y-o,z],[x1,y-o,z],r,8);k.fine(()=>{for(let x=x0+1;x<x1;x+=2.4)k.box(x-.015,y-o-.06,z-.07,x+.015,y,z+.07,'k')})}})
  const duct=(pts,r)=>{k.mat('panel','#827f76');pipe(k,pts,r,12,r*1.8);lid(k,...pts.slice(-2).reverse(),r,12);k.fine(()=>{k.mat('panel','#96938a');for(let z=pts[0][2]-.5;z>pts[1][2]+.4;z-=.62)k.cylinder(pts[0][0],pts[0][1],z,z+.03,r+.012,r+.012,12)})};k.piece({},()=>{duct([[60.17,-48.85,5.5],[60.17,-48.85,3.02],[61.95,-48.9,2.98]],.13);duct([[60.58,-48.82,5.5],[60.58,-48.82,3.42],[61.6,-48.86,3.38],[62.05,-48.9,2.98]],.12);k.mat('panel','#8b8677');k.tube([[60.67,-49.05,5.4],[60.72,-49.05,5.05],[62.56,-49.02,2.98]],.05,7);lid(k,[62.56,-49.02,2.98],[60.72,-49.05,5.05],.05,7);k.tube([[60.85,-49.05,5.1],[60.95,-49.05,4.9],[62.7,-49.02,2.98]],.045,7);lid(k,[62.7,-49.02,2.98],[60.95,-49.05,4.9],.045,7);k.fine(()=>{k.mat('iron','#6d6a61');for(const z of [4.6,3.7])k.box(60,-48.99,z,60.8,-48.6,z+.04,'k')})})
  k.piece({},()=>{k.mat('panel','#7e8589');for(let i=0;i<4;i++)k.box(73.7+i*.65,-48.68,2.7,74.34+i*.65,-48.62,4.4,'k')})
  // plant hung under the parapet panel: pale angle posts gone rusty, trays floored with plate, grating or corrugated sheet
  const FY=-50.45,RY=-48.66,POST='#b6b09e',post=(x,yy,z0,z1,c=POST,w=.03)=>{k.mat('rust',c);k.box(x-w,yy-w,z0,x+w,yy+w,z1,'tb')}
  const beam=(x0,y0,x1,y1,z,c='#776f61',h=.05)=>{k.mat('rust',c);k.box(min(x0,x1)-.03,min(y0,y1)-.03,z-h,max(x0,x1)+.03,max(y0,y1)+.03,z+h,'')}
  const deck={plate:(a,b,y0,y1,z)=>k.use('panel','#626c73',()=>k.box(a,y0,z,b,y1,z+.02,'')),grate:(a,b,y0,y1,z)=>k.fine(()=>{k.mat('rust','#7d7565');for(let q=y0+.03;q<y1;q+=.075)k.box(a,q,z,b,q+.016,z+.03,'')}),
   sheet:(a,b,y0,y1,z)=>k.use('rust','#5a4538',()=>{const n=max(2,round((b-a)/.04));for(let i=0;i<n;i++){const u=a+(b-a)*i/n,v=a+(b-a)*(i+1)/n,p=z+(i%2)*.022,q=z+(1-i%2)*.022;k.face([[u,y0,p],[u,y1,p],[v,y1,q],[v,y0,q]]);k.face([[u,y0,p+.004],[v,y0,q+.004],[v,y1,q+.004],[u,y1,p+.004]])}})}
  // hood or drum on the front of a unit, open and sooty underneath
  const hood=(sec,x0,x1,c)=>{k.mat('rust',c);bar(k,sec,x0,x1);const l=sec[sec.length-1],m=sec[sec.length-2];k.use('flat','#1b1a18',()=>k.face([[x0+.04,m[0],m[1]-.006],[x0+.04,l[0],l[1]-.006],[x1-.04,l[0],l[1]-.006],[x1-.04,m[0],m[1]-.006]]))}
  const rails=(x0,y0,x1,y1,zs,c,r=.014)=>{k.mat('rust',c);for(const z of zs)k.box(min(x0,x1)-r,min(y0,y1)-r,z-r,max(x0,x1)+r,max(y0,y1)+r,z+r,'')}
  k.piece({},()=>{const z=5.05,B='#8b949a',C='#bfb8a6';beam(61,FY,63.76,FY,z);beam(61,RY,63.76,RY,z);for(const x of [61,61.62,63.06,63.74])beam(x,FY,x,RY,z,'#776f61',.035)
   deck.grate(61.05,61.6,-50.4,-48.7,z-.03);deck.plate(61.66,63.03,-50.4,-49.25,z-.03);deck.grate(61.66,63.03,-49.22,-48.7,z-.03);beam(61.62,-49.24,63.06,-49.24,z,'#776f61',.03);deck.sheet(63.1,63.72,-50.4,-49.7,z-.03);deck.sheet(63.1,63.42,-49.2,-48.72,z-.03);beam(63.06,-49.2,63.74,-49.55,z-.01,'#a39b88',.012)
   post(61.14,-50.36,z,6.76,'#c2bba8',.034);post(63.72,-50.4,z,6.76,C,.032)
   // blue-grey fence on brackets at the left end
   k.mat('paint',B);for(const [x0,x1,q] of [[60.97,62.58,5.08],[60.97,61.56,5.93]])k.box(x0-.02,-50.94,q-.02,x1,-50.9,q+.02,'');for(const x of [60.97,61.21,61.42,61.56])k.box(x-.014,-50.935,5.08,x+.014,-50.905,5.93,'tb');for(const q of [5.08,5.93])k.box(60.95,-50.9,q-.02,60.99,-49.5,q+.02,'fk');for(let y=-50.6;y<-49.5;y+=.35)k.box(60.96,y,5.08,60.985,y+.025,5.93,'tb');k.box(61.6,-50.9,5.06,61.64,FY,5.1,'')
   // the unit with its sheet-metal hood
   k.mat('rust','#b5b3a4');k.box(61.64,-50.37,z+.05,63.52,-49.2,6.46,'k');k.fine(()=>{k.mat('rust','#8b8978');k.box(62.94,-50.378,z+.05,62.965,-50.37,6.46,'k');k.box(61.64,-50.39,5.66,62.94,-50.37,5.7,'k');k.mat('rust','#c1beb0');k.box(63.1,-50.385,5.55,63.32,-50.37,5.85,'k');k.mat('panel','#5a5850');k.box(61.9,-50.376,5.32,62.5,-50.37,5.6,'k')});hood([[-50.37,6.36],[-50.98,6.31],[-51.01,6.19],[-50.86,5.98],[-50.62,5.83],[-50.37,5.76]],61.84,62.86,'#86857a')
   // wire cage in front
   beam(62.84,-50.97,63.76,-50.97,5.09,'#a49a86',.035);for(const x of [62.84,63.76])beam(x,-50.97,x,FY,5.09,'#a49a86',.03);k.use('panel','#b5b3a8',()=>k.box(62.88,-50.93,5.07,63.08,FY,5.085,''));deck.sheet(63.1,63.72,-50.93,-50.48,5.07);for(const [x,t] of [[62.84,6.57],[63.32,6.2],[63.75,6.2]])post(x,-50.97,5.1,t,C,.02);rails(62.84,-50.97,63.75,-50.97,[5.68],C);rails(62.84,-50.97,63.75,-50.97,[6.2],'#a87850');rails(62.84,-50.95,62.84,FY,[5.68,6.2],C);rails(63.75,-50.95,63.75,-49.3,[5.66,6.2],C);for(const y of [-50.69,-50.14,-49.84,-49.55,-49.3])post(63.75,y,5.1,6.2,y>-50.6?'#a99f8b':C,.012)})
  k.piece({},()=>{const z=5.05,C='#b3ad9b';beam(64.97,FY,69.46,FY,z);beam(64.97,RY,69.46,RY,z);for(const x of [64.97,65.6,66.78,67.82,69.44])beam(x,FY,x,RY,z,'#776f61',.035);deck.sheet(65,65.56,-50.4,-48.7,z-.03);for(const y of [-50.1,-49.7,-49.3])beam(65,y,65.56,y,z-.045,'#8b949a',.01);deck.plate(65.64,66.74,-50.4,-48.7,z-.03);deck.grate(66.82,67.78,-50.4,-48.7,z-.03);deck.plate(67.86,69.4,-50.4,-48.7,z-.03)
   post(64.98,FY,z,6.76,'#c0b9a7',.032);post(67.8,FY,z,6.6,'#9a6a48',.022);post(69.42,FY,z,6.76,C,.03);rails(64.98,FY,65.62,FY,[5.47,5.85],C);post(64.87,-50.75,z,5.98,C,.014);rails(64.87,-50.75,64.98,FY,[5.98],C)
   k.mat('rust','#8e8c7c');k.box(65.35,-50.2,z+.05,65.7,-49.4,6.34,'k');k.mat('rust','#b3b2a5');k.box(65.72,-50.37,z+.05,67,-49.2,6.48,'k');k.mat('rust','#b4b1a1');k.box(65.6,-50.42,z+.03,65.73,-50.3,6.7,'k');k.box(66.95,-50.42,z+.03,67.13,-50.3,6.7,'k');k.box(65.73,-50.41,z+.03,66.95,-50.36,z+.12,'k')
   const drum=(yb,zc,r)=>Array.from({length:10},(_,i)=>[yb-r*1.12*sin(PI*i/9),zc+r*cos(PI*i/9)]);hood(drum(-50.37,6.01,.38),65.8,66.74,'#8b8b80');k.mat('rust','#aeafa3');k.box(68.26,-50.3,z+.05,69.38,-49.2,6.5,'k');hood(drum(-50.3,6.07,.35),68.43,69.24,'#83877e');k.fine(()=>{k.mat('panel','#55534b');k.box(65.98,-50.376,5.3,66.7,-50.37,5.62,'k');k.box(68.4,-50.306,5.35,69.1,-50.3,5.7,'k')});k.mat('panel','#4d4e49');k.box(67.2,-49.9,z+.05,67.75,-49.3,6.1,'k')})
  // condensers, ducts and pipe racks in the gap beside the temple
  k.piece({},()=>{const X0=73.75,X1=77.3,Y0=-50.95,Y1=-48.9;for(const x of [X0,75.5,X1])for(const yy of [Y0,Y1])post(x,yy,5.9,11.95,'#8a8578');k.mat('steel','#77756d');for(const z of [5.95,8.75,10.4,11.95])for(const [a,b,c,d] of [[X0,Y0,X1,Y0],[X0,Y1,X1,Y1],[X0,Y0,X0,Y1],[X1,Y0,X1,Y1]])k.box(min(a,c)-.03,min(b,d)-.03,z-.05,max(a,c)+.03,max(b,d)+.03,z+.02,'');k.tube([[X0,Y0,8.8],[75.5,Y0,10.35],[X1,Y0,8.8]],.025,5);k.box(X0,Y0,5.86,X1,Y1,5.92,'');k.fine(()=>{for(let x=X0;x<X1;x+=.24)k.box(x,Y0,11.9,x+.04,Y1,11.94,'')})
   k.mat('panel','#cfccc2');k.box(74.4,-50.95,6.75,76.1,-49.7,8.7,'');k.box(73.85,-50.4,6,74.35,-49.4,8.2,'');k.mat('flat','#303234');k.box(74.6,-50.965,7,75.9,-50.95,8.4,'k')})
  k.piece({},()=>{k.mat('panel','#8f918b');for(const [x,yy,r,z0,z1] of [[76.35,-50.55,.17,5.95,8.9],[76.78,-50.6,.15,5.7,9.4],[77.12,-50.3,.12,5.6,8.8]]){pipe(k,[[x,yy,z0],[x,yy,z1],[x,yy+1.2,z1+.35]],r,10,.3);lid(k,[x,yy,z0],[x,yy,z1],r,10)}k.mat('paint','#2f3030');for(const x of [74.15,76.2,77]){const p=[x,-49.3,5.4],q=[x,-49.3,8.7];k.tube([p,q],.07,7);lid(k,p,q,.07,7)}
   k.mat('panel','#86857d');for(let i=0;i<5;i++){const p=[73.9,-50.3+.12*(i%2),9.05+i*.3],q=[77.2,p[1],p[2]];k.tube([p,q],.11,9);lid(k,p,q,.11,9);lid(k,q,p,.11,9)}
   k.mat('panel','#d5d2c8');pipe(k,[[73.62,-51.1,8.6],[73.62,-51.1,6],[74,-50.6,5.75],[75.4,-50.2,5.75]],.1,9);lid(k,[75.4,-50.2,5.75],[74,-50.6,5.75],.1,9)})

  // --- name wall: raised letters and a slim lamp trough along the top. The hospital's name is written in clerical script: every
  // stroke was traced from a photograph of 2006, as its width at both ends and then its points, in units of 2.5 mm
  const NAMED=[[10,12,62,21,76,40],[11,10,113,20,102,40],[9,9,42,40,138,37],[9,9,42,56,135,53],[10,10,26,71,151,68],[9,9,88,38,88,69],[9,13,77,71,51,90,10,105],[8,14,101,71,131,89,170,103],[9,9,89,78,89,88],[10,10,67,90,67,145],[8,10,67,92,118,91,117,117],[7,7,69,105,115,103],[8,8,69,118,117,117],[8,9,50,149,97,141],[9,7,130,119,98,132],[8,12,96,128,123,141,149,148],[12,7,302,18,292,28,271,34],[10,10,250,61,317,57],[11,12,295,26,297,156],[9,14,291,71,273,98,247,115],[8,13,301,76,324,92],[12,13,340,74,345,60,357,57,383,57,396,61,399,73,397,97,391,106,359,106,344,100,340,74],[10,10,497,22,497,78],[8,8,497,22,554,19],[8,8,497,78,559,74],[8,6,523,28,513,40],[6,6,519,38,549,36],[7,7,510,53,552,50],[7,7,532,38,528,56,513,69],[7,9,536,58,550,69],[8,8,591,25,585,42,572,52],[7,8,591,24,614,24,615,40],[7,7,614,40,626,41],[8,7,575,52,623,41],[9,9,621,42,605,64,581,80],[8,13,589,54,614,74,644,84],[11,8,495,96,554,92,622,89],[11,11,518,115,520,106,533,103,599,102,610,106,610,139,602,144,529,145,520,140,518,115],[8,6,553,95,547,113,536,119],[8,6,577,93,579,112,594,114],[8,8,538,131,593,128],[13,13,724,21,727,151],[10,9,723,21,748,23,756,32,741,57,753,74,752,91,733,102],[9,13,812,10,812,25],[10,10,775,68,773,46,785,37,844,36,857,43,856,68],[9,9,794,59,834,58],[10,9,774,86,854,84],[10,16,804,88,794,119,765,143],[10,15,825,88,827,126,845,145,883,138]]
  const brush=signs.draw('name in clerical script',896,166,g=>{g.strokeStyle='#3b3f39';g.lineCap=g.lineJoin='round'
   for(const [a,b,...v] of NAMED){let p=[];for(let i=0;i<v.length;i+=2)p.push([v[i],v[i+1]]);if(p.length>2)for(let r=0;r<2;r++)p=[p[0],...p.slice(1).flatMap((q,i)=>{const o=p[i];return [[o[0]*.8+q[0]*.2,o[1]*.8+q[1]*.2],[o[0]*.2+q[0]*.8,o[1]*.2+q[1]*.8]]}),p[p.length-1]]
    const l=new Line(p);for(let d=0;d<l.len;d+=2){const A=l.at(d),B=l.at(min(l.len,d+2.5));g.lineWidth=a+(b-a)*(d/l.len)**1.4;g.beginPath();g.moveTo(A.x,A.y);g.lineTo(B.x,B.y);g.stroke()}}})
  // set small and drawn large: the face has sturdier hairlines at text sizes, which still show from across the road
  const LINE='HONG KONG SANATORIUM & HOSPITAL',FACE="450 14px 'HKSH Text','HKSH Roman','HKSH Serif',serif"
  const line=signs.draw('name in roman capitals',Math.round(90*4.6/.26),90,g=>{g.font=FACE;const q=90*4.545/.26/g.measureText(LINE).width,h=90*.175/.26/(g.measureText('H').actualBoundingBoxAscent||9.4);g.scale(q,h);g.fillStyle=g.strokeStyle='#3b3f39';g.lineWidth=.16;g.textBaseline='alphabetic';g.textAlign='center';g.fillText(LINE,45*4.6/.26/q,(90-90*.035/.26)/h);g.strokeText(LINE,45*4.6/.26/q,(90-90*.035/.26)/h);g.textAlign='left'})
  k.piece({style:'pop'},()=>on(k,NAME,0,NAME.len,()=>{k.sign(brush,2.285,6.453,2.24,.415,{y:-.012,depth:.03,edge:'#565a54',glow:.1});k.sign(line,3.383-line.aspect*.13,6.02,line.aspect*.26,.26,{y:-.012,depth:.025,edge:'#565a54',glow:.1})}))
  k.piece({},()=>on(k,NAME,.5,NAME.len-.3,L=>{k.mat('alu','#bdb8a6');k.box(0,-.22,7.42,L,-.1,7.5,'');for(let x=.3;x<L;x+=1.6)k.box(x-.02,-.2,7.33,x+.02,.06,7.42,'');k.mat('lamp','#ffe9c4');k.box(.03,-.2,7.405,L-.03,-.12,7.421,'t')}));for(const t of [1.2,3.1,5])k.lamp(NAME.at(t).x-.12,NAME.at(t).y-.28,7.3,{colour:[1,.86,.62],power:.45,radius:4.5})
  return k.build(engine)
 }

 // ================ 6 as finished in 1993: flowers, a second canopy, notices on the louvres
 const early=()=>{
  const k=kit('1993',36,{painted:[1993],birth:x=>.1+.6*(x+10)/80})
  // the canopy when its sheets were still dark
  k.piece({birth:.1},()=>{const y0=-47.5,y1=-44.7,n=8,m=(y0+y1)/2,h=(y1-y0)/2+.014,arc=i=>[m-h*cos(PI*i/n),10.2+1.216*sin(PI*i/n)],N=i=>[0,-cos(PI*i/n),sin(PI*i/n)];k.mat('plastic','#3c3636');for(let j=0;j<n;j++){const a=arc(j),b=arc(j+1);k.face([[9.71,...a],[15.82,...a],[15.82,...b],[9.71,...b]],{normals:[N(j),N(j),N(j+1),N(j+1)]})}
   k.mat('plastic','#2d2b2c');for(const [x,s] of [[9.73,-1],[15.8,1]]){const P=[];for(let i=0;i<=n;i++)P.push([x,...arc(i)]);k.face(s>0?P.reverse():P)}
   k.mat('paint','#6a6668');for(let i=0;i<=3;i++){const x=9.76+6.01*i/3;for(let j=0;j<n;j++){const a=arc(j),b=arc(j+1),g=q=>[(q[0]-m)*1.012+m,(q[1]-10.2)*1.012+10.2];k.face([[x-.03,...g(a)],[x+.03,...g(a)],[x+.03,...g(b)],[x-.03,...g(b)]])}}})
  // shallow awning of brown plastic sheets at the corner of the Central Block
  const x0=13.8,x1=19.3,y0=-38.15,y1=-36.75,ze=10.1,n=5,arc=i=>[y1-(y1-y0)*cos(PI/2*i/n),ze+1.5*sin(PI/2*i/n)];k.mat('paint','#3b3029');for(const x of [x0+.05,15.9,x1-.05])k.piece({birth:.2},()=>{k.box(x-.05,y0,DECK,x+.05,y0+.1,ze,'tb');k.box(x-.03,y1-.08,DECK,x+.03,y1,ze+1.5,'tb')})
  k.piece({birth:.4},()=>{k.box(x0,y0-.03,ze-.08,x1,y0+.05,ze+.06,'');k.box(x0,y1-.06,ze+1.42,x1,y1,ze+1.52,'');for(let i=0;i<=5;i++){const x=x0+(x1-x0)*i/5;for(let j=0;j<n;j++)k.tube([[x,...arc(j)],[x,...arc(j+1)]],.03,4)}
   k.mat('plastic','#74573f');for(let j=0;j<n;j++){const a=arc(j),b=arc(j+1),p=[[x0,...a],[x1,...a],[x1,...b],[x0,...b]];k.face(p);k.use('plastic','#8d6c4c',()=>k.face([p[3],p[2],p[1],p[0]].map(v=>[v[0],v[1]+.01,v[2]-.008])))}
   for(const [x,s] of [[x0,-1],[x1,1]]){const P=[[x,y1,ze]];for(let i=0;i<=n;i++)P.push([x,...arc(i)]);const Q=s>0?[...P].reverse():P;k.mat('plastic','#6a4f3a');k.face(Q);k.face([...Q].reverse().map(v=>[v[0]-s*.01,v[1],v[2]]))}})
  const note=(a,b,z0,z1,c,s,t)=>k.piece({style:'pop'},()=>on(k,VENT,VENT.ofX(a),VENT.ofX(b),L=>{k.mat('cloth',c);k.box(0,-.05,z0,L,-.02,z1,'');letters(k,s,L/2,(z0+z1)/2,L*.84,{font:'sans',weight:700,size:36,colour:t},{y:-.056})},.0))
  // big white notice on the yard wall beside the temple's door, arrows toward the clinic (photograph of the old temple door)
  k.piece({birth:.35},()=>on(k,YARD,YARD.ofX(74.05),YARD.ofX(77.25),L=>{k.mat('panel','#dbd9d0');k.box(0,-.06,3.55,L,0,5.35,'k');const T=(t,z,w,o)=>letters(k,t,L/2,z,w,{weight:600,colour:'#5a5d5e',...o},{y:-.066});T('養和醫院',5.07,1.6,{font:'serif',gap:.3,size:56});T('HONG KONG SANATORIUM & HOSPITAL',4.76,2.66,{font:'roman',size:36});T('日夜門診  假日照常',4.42,2.5,{font:'sans',gap:.1,size:48});T('24 HOURS OUTPATIENT SERVICE',4.07,2.9,{font:'roman',size:40});T('\u2190 \u2190 \u2190 \u2190 \u2190',3.8,1.6,{font:'sans',size:40})}))
  note(42,46.05,5.42,6.44,'#cf6f93','養和醫院 日夜門診\n24 HOURS CLINIC','#8e1d2c');note(46.6,49.3,5.38,6.46,'#d9b23a','泊車入口\nCAR PARK','#7d2a1d')
  // grey instrument board beside the ventilation louvres
  k.piece({},()=>on(k,STONE,STONE.ofX(-2.7),STONE.ofX(-.5),L=>{k.mat('panel','#5c5f63');k.box(0,-.06,2.45,L,0,3.05,'k')}))
  return k.build(engine,{probe:false})
 }

 // ================ 7 clinic banners of 2008-2015
 const clinics=()=>{
  const k=kit('banners',37,{painted:[2008],birth:x=>.1+.8*(x+18)/72,style:'pop'})
  const ringArt=signs.draw('frontage scanner',88,88,(g)=>{g.fillStyle='#e6e4de';g.beginPath();g.arc(44,44,43,0,7);g.fill();g.globalCompositeOperation='destination-out';g.beginPath();g.arc(44,48,17,0,7);g.fill();g.globalCompositeOperation='source-over';g.strokeStyle='#b7b8b8';g.lineWidth=3;g.beginPath();g.arc(44,46,30,0,7);g.stroke()})
  const sheetOf=(x0,x1,c,zh,en,tc,te,small,art)=>k.piece({},()=>on(k,PAR,PAR.ofX(x0),PAR.ofX(x1),L=>{const z0=6.88,z1=8.42;k.mat('cloth',c);k.box(0,-.07,z0,L,-.03,z1,'');k.fine(()=>k.use('steel','#8d8f8e',()=>{for(const x of [.1,L-.1])for(const z of [z0+.08,z1-.08])k.box(x-.03,-.08,z-.03,x+.03,0,z+.03,'k')}))
   // One height of letters for all of them: a short name takes less of the width
   const w=art?L*.62:L*.86,xc=art?L*.36:L*.5,d=small?0:-.12,to=(t,most,em)=>min(most,t.length*em);letters(k,zh,xc,8.07+d,to(zh,w*.9,.52),{font:'sans',weight:800,size:44,colour:tc,gap:.12},{y:-.078});letters(k,en,xc,7.57+d,to(en,w*.86,.165),{font:en==='Central Clinic'?'roman':'sans',weight:600,size:34,colour:te},{y:-.078});if(small)letters(k,small,xc,7.15,to(small,w*.8,.28),{font:'sans',size:24,colour:te},{y:-.078});if(art)k.sign(ringArt,L-1.5,6.93,1.4,1.4,{y:-.077})}))
  sheetOf(15.74,20.72,'#2565a8','中環診所','Central Clinic','#e8c93a','#e9e6dc','家庭醫學 專科門診');sheetOf(21.07,26.15,'#cf6236','電腦掃描','CT Scan','#ece8dd','#ece8dd','冠狀動脈 心臟檢查',1);sheetOf(26.5,31.4,'#a5c13a','呼吸系統科中心','Respiratory Medicine Centre','#33422a','#33422a');sheetOf(31.6,36.4,'#7d3a80','螺旋放射治療','TomoTherapy','#ece8dd','#ece8dd','腫瘤治療中心',1);sheetOf(36.7,41.5,'#2f77b5','外科中心','Surgery Centre','#ecebe4','#ecebe4');sheetOf(41.9,46.7,'#bfc94e','健康檢查','Health Assessment','#37462c','#37462c','預約查詢');sheetOf(46.9,51.8,'#cf8a96','婦產科中心','Obstetrics & Gynaecology','#8c3546','#8c3546')
  // tall poster on the bastion: pale field over a teal block
  k.piece({birth:.3},()=>{const a=BAND.ofX(-17.7),b=BAND.ofX(-11.6);on(k,BAND,a,b,L=>{k.mat('steel','#8b8f90');k.box(0,.0,6.64,.05,.12,12.4,'k');k.box(L-.05,0,6.64,L,.12,12.4,'k');k.mat('cloth','#c9d3d2');k.box(0,-.03,9.1,L,.02,12.5,'');k.mat('cloth','#2f8587');k.box(0,-.032,6.6,L,.018,9.1,'');k.fine(()=>{k.mat('cloth','#dfe3df');k.box(.3,-.036,9.5,L*.42,-.03,12.1,'k');k.mat('cloth','#aebfc0');k.box(L*.48,-.036,10.4,L-.35,-.03,12.1,'k')});letters(k,'養和醫院',L*.27,8.3,2.1,{font:'serif',weight:700,size:56,colour:'#1f2a2c',gap:.1},{y:-.04});letters(k,'關懷備至 精益求精\nQuality in Service\nExcellence in Care',L*.72,7.7,2.5,{font:'sans',size:30,colour:'#e6ece8',align:'left'},{y:-.04})},.16)})
  // two ducts that then climbed over the parapet, and the white pipe in the chase
  k.piece({birth:.5},()=>{k.mat('steel','#a4a7a5');pipe(k,[[59.55,-48.95,5.5],[59.5,-49.55,6.2],[59.5,-49.6,9.2],[59.4,-48.6,9.6]],.11,10,.3);pipe(k,[[60.2,-49.3,5.5],[60.3,-50.3,6.2],[60.3,-50.35,9.3],[60.2,-49.2,9.7]],.09,10,.3);k.mat('alu','#d8d6cf');const y=PAR.yAt(15.38)+.02;pipe(k,[[15.38,y,6.7],[15.38,y,8.3],[15.38,y+.4,8.5]],.05,8)})
  return k.build(engine,{probe:false})
 }

 // ================ 8 as it stands in the 2020s: metal upstand, rusted chase, illuminated drive signs
 const today=()=>{
  const k=kit('today',38,{birth:x=>min(.9,max(.05,.1+.7*(x+10)/32))})
  const up=x=>8.75+.26*max(0,1-abs(x-4)/7);k.mat('panel','#c6cbcc');lengths(k,PAR.ofX(2.9),PAR.ofX(21.2),2.2,(a,b)=>{const q=PAR.part(a,b),f=(p,o,z)=>[p.x+p.nx*o,p.y+p.ny*o,z];for(let i=0;i<q.length-1;i++){const [A,B]=[q[i],q[i+1]],za=up(A.x),zb=up(B.x);k.mat('panel','#c6cbcc');k.face([f(A,-.03,8.42),f(B,-.03,8.42),f(B,-.03,zb),f(A,-.03,za)]);k.face([f(B,-.09,8.42),f(A,-.09,8.42),f(A,-.09,za),f(B,-.09,zb)]);k.mat('panel','#35383a');k.face([f(A,-.01,za-.02),f(B,-.01,zb-.02),f(B,-.01,zb+.03),f(A,-.01,za+.03)]);k.face([f(A,-.01,za+.03),f(B,-.01,zb+.03),f(B,-.11,zb+.03),f(A,-.11,za+.03)])}
   k.fine(()=>{const p=PAR.at(a);k.use('flat','#8b9091',()=>k.frame(p.x,p.y,0,atan2(p.nx,-p.ny)*DEG,()=>k.box(-.006,.024,8.43,.006,.03,up(p.x)-.02,'k')))})})
  k.piece({},()=>on(k,PAR,PAR.ofX(21.2)-.02,PAR.ofX(21.2)+.02,L=>k.box(0,.03,8.42,L,.09,8.76,'')))
  k.piece({},()=>on(k,PAR,PAR.ofX(15.2),PAR.ofX(15.55),L=>{const R=k.rand,x=L*.45;k.mat('rust','#8a6242');for(const z of [6.8,7.12,7.42,7.95])k.cylinder(x+R.range(-.02,.02),.03,z,z+.05,.13,.12,9);k.mat('rust','#6f5a49');k.tube([[x,.04,6.66],[x+.02,.02,7.2],[x-.02,.04,7.9]],.05,7);k.mat('rubber','#2b3138');k.cylinder(x,.02,7.52,7.86,.085,.085,9);k.mat('stucco','#cfc8b6');for(let i=0;i<16;i++){const z=6.72+R()*1.35,a=R()*(L-.12);k.box(a,-.01-R()*.03,z,a+.05+R()*.1,.1,z+.03+R()*.08,'k')}}))
  // what thirty years did to the tiles: stretches relaid from another batch, single new ones, lost ones, cracks at the ends of the bays, and the holes
  // of the tall poster on the bastion
  k.fine(()=>{const q=rng(91),B=[[BAND,6.72,.6,17.2,32],[TIER2,8.88,.3,TIER2.len-.5,32],[TIER3,10.84,3,15.5,32],[PAR,6.74,1.2,67,32],[PANEL,6.68,.3,12.4,34],[WALL3,8.6,.4,8.6,40]]
   const patch=([line,z,a,b,n],s,j,w,h,o=.008)=>{const t=Math.round(s*10)/10;if(t<a||t+w*.1>b||j+h>n)return;if(line===PAR){const u=PAR.ofX(15.2);if(t<u+.45&&t+w*.1>u-.1)return}k.piece({style:'show'},()=>strip(k,line,t,t+w*.1,[[o,z+j*.05],[o,z+(j+h)*.05,'f']],z))}
   for(let i=0;i<15;i++){k.mat('walltile',['#e6e6e4','#d6d6d1','#dcdad3'][i%3]);const b=B[[0,3,3,2,3,5,3,1][i%8]];patch(b,b[2]+(b[3]-b[2])*q(),floor(q()*24),4+floor(q()*13),3+floor(q()*9))}
   for(let i=0;i<46;i++){k.mat('walltile',['#eaeae7','#cfccc1','#d8d6cd','#e4e3dc'][i%4]);const b=B[[3,0,3,5,2,3,4,3][i%8]];patch(b,b[2]+(b[3]-b[2])*q(),floor(q()*31),1+floor(q()*2.4),1+floor(q()*2.2),.0085)}
   for(let i=0;i<22;i++){k.mat('stucco',i%3?'#8d897f':'#a29d91');const b=B[[3,0,3,2,3,4][i%6]];patch(b,b[2]+(b[3]-b[2])*q(),i%4?0:floor(q()*31),1+floor(q()*1.6),1,.009)}
   k.mat('flat','#4a4843');for(const [line,s,z,h] of [[PAR,22.2,7.9,.5],[PAR,46.8,7.3,.55],[PAR,53.4,7.95,.42],[BAND,10.4,7.6,.6],[TIER3,9.1,11.4,.7]])k.piece({style:'show'},()=>{let x=s,y=z;for(let i=0;i<6;i++){const X=x+(q()-.42)*.05,Y=y+h/6;strip(k,line,min(x,X)-.003,max(x,X)+.004,[[.0095,y],[.0095,Y]]);x=X;y=Y}})
   k.mat('flat','#26241f');for(const z of [7,8.05,9.3,10.35,11.2,12.2])for(let i=0;i<5;i++){const x=-17.4+1.42*i+.12*q(),line=z<8.4?BAND:z<10.7?WALL3:TIER3,s=line.ofX(x),h=z+.1*q();k.piece({style:'show'},()=>on(k,line,s-.05,s+.05,L=>k.face(Array.from({length:6},(_,j)=>[L/2+cos(j*PI/3)*.016,-.01,h+sin(j*PI/3)*.016]))))}})
  // joints of the granite pointed again in a lighter mortar, lime below leaking ones
  k.fine(()=>{const q=rng(17),blot=(line,x,z,w,h,c)=>k.piece({style:'show'},()=>{const s=line.ofX(x);on(k,line,s-w/2,s+w/2,L=>k.use('stucco',c,()=>{const n=14,P=Array.from({length:n},(_,i)=>{const a=i/n*2*PI,r=.5+.62*q();return [L/2+cos(a)*w/2*r,-.012,z+sin(a)*h/2*r]});for(let i=0;i<n;i++)k.face([[L/2,-.012,z],P[i],P[(i+1)%n]])}))})
   for(const [x,z] of [[9.6,4.5],[10.15,4.05],[10.9,3.6],[11.7,4.5],[12.4,4.05],[13.1,3.15],[10.4,2.7]])blot(JAMB,x+.1*q(),z,.2+.22*q(),.04+.04*q(),'#b3aea1')
   k.mat('stucco','#aca799');for(let i=0;i<26;i++){const n=1+floor(q()*8),x=-29+30.5*q(),s=STONE.ofX(x),z=6.14-.415*n;if(z<street(x,STONE.yAt(x)-.6)+.2||HOLES.some(h=>h.b>s-.1&&h.a<s+1.4&&h.z1>z-.05&&h.z0<z+.05)||x<-24.9&&z>5.4)continue;k.piece({style:'show'},()=>strip(k,STONE,s,s+.4+.9*q(),[[-.005,z-.008],[-.005,z+.008]]))}})
  // blue sheet hung from the corner of the porch down to the parapet, a strip of it left along the roof edge
  k.piece({},()=>{const n=14,P=[];for(let i=0;i<=n;i++){const t=i/n,x=54.08+4.22*t,y=-44.16-3.6*t,f=(i%2?.075:-.055)*(1-.35*t);P.push([[x-.65*f*.4,y-.76*f*.4,11.76-3*t],[x-.65*f,y-.76*f,7.5+.12*(i%3)]])}k.mat('cloth','#1c4c9c');for(let i=0;i<n;i++){const q=[P[i][1],P[i+1][1],P[i+1][0],P[i][0]];k.face(q);k.face([...q].reverse().map(v=>[v[0]+.004,v[1]+.006,v[2]]))}k.mat('rubber','#c9c6bb');k.tube([[58.3,-47.76,8.76],[58.5,-48.35,8.46]],.008,4)
   for(const [a,b,h] of [[45.8,47.3,.1],[47.3,49,.05],[49.05,50.4,.07],[50.4,52.2,.045],[52.2,54.1,.12]])k.use('cloth','#1c4c9c',()=>k.box(a,-44.155,11.82-h,b,-44.125,11.83,'k'))})
  // pop-up tent on the deck in front of it
  k.piece({},()=>{const X=53.13,Y=-45.4,r=1.45,ze=9.2,zp=9.93,c=[[X-r,Y-r],[X+r,Y-r],[X+r,Y+r],[X-r,Y+r]];k.mat('alu','#c9cbca');for(const [x,y] of c)k.box(x-.02,y-.02,DECK,x+.02,y+.02,ze,'tb');k.mat('cloth','#23418f');for(let i=0;i<4;i++){const a=c[i],b=c[(i+1)%4],m=[(a[0]*.5+b[0]*.5+X)/2,(a[1]*.5+b[1]*.5+Y)/2];k.face([[...a,ze+.02],[...b,ze+.02],[X,Y,zp]]);k.face([[...b,ze],[...a,ze],[X,Y,zp-.02]]);k.face([[...a,ze-.24],[...b,ze-.24],[...b,ze+.02],[...a,ze+.02]]);k.face([[...b,ze-.24],[...a,ze-.24],[...a,ze+.01],[...b,ze+.01]].map(([x,y,z])=>[x+(X-x)*.006,y+(Y-y)*.006,z]))}
   k.mat('panel','#d8d6cc');k.box(X-.9,Y-.35,DECK+.7,X+.9,Y+.35,DECK+.74,'');for(const x of [-.8,.8])k.box(X+x-.02,Y-.3,DECK,X+x+.02,Y+.3,DECK+.7,'tb')})
  k.fine(()=>{k.mat('flat','#c9c7bd');k.piece({style:'show'},()=>{const b=(a,c,w=.12,z=4.012)=>{const L=hypot(c[0]-a[0],c[1]-a[1]),x=(c[1]-a[1])/L*w/2,y=-(c[0]-a[0])/L*w/2;k.face([[a[0]+x,a[1]+y,z],[c[0]+x,c[1]+y,z],[c[0]-x,c[1]-y,z],[a[0]-x,a[1]-y,z]])};b([-50.4,-26.3],[-47.95,-27.5],.28);b([-50.3,-26.1],[-48.9,-23.35],.12);b([-47.4,-21],[-44.2,-18.6],.12);b([-48.1,-25.6],[-47.75,-24.2],.16);k.face([[-48.6,-26.55,4.012],[-47.8,-25.75,4.012],[-48.45,-25.45,4.012]])})})
  return k.build(engine,{probe:false})
 }

 // ---- windows on the phase axis and how the pieces arrive
 const all=[[temporary(),p=>span(p,[3.66,3.8])*(1-span(p,[3.89,3.95])),{spread:.1,lift:3}],[structure(),p=>span(p,[3.7,3.84]),{spread:.12,lift:4}],[envelope(),p=>span(p,[3.78,3.93]),{spread:.07,lift:2.2}],[platform(),p=>span(p,[3.85,3.95]),{spread:.12,lift:5}],[fittings(),p=>span(p,[3.88,3.97]),{spread:.1,lift:2.5}],
  [early(),p=>span(p,[3.95,3.99])*(1-span(p,[5.4,5.5])),{spread:.15,lift:4}],[clinics(),p=>span(p,[6.94,7])*(1-span(p,[7.5,7.55])),{spread:.2,lift:4}],[today(),p=>span(p,[7.55,7.62]),{spread:.2,lift:3}]]
 const when=[null,null,null,[3.94,9],[3.96,9],[3.99,5.4],[7,7.5],[7.6,9]]
 all.forEach(([b],i)=>{if(when[i])for(const l of b.lights)out.push({...l,from:when[i][0],to:when[i][1]})})

 greenery(plant,rng(77));traffic(car,person,street,cpFloor)
 return {name:'frontage',tris:all.reduce((n,[b])=>n+b.tris,0),lights:out,
  anchors:{streetSign:[-28.2,-37.75,6.6],outpatientDoor:[32.1,-48.4,street(32.1,-48.8)],deck:[20,-42,DECK],carpark:[5.6,-47.5,street(5.6,-47.5)],drive:[-48.9,-25,4],lobbyLoop:[1,-27.3,DECK],canopy:[12.8,-46.1,DECK],tent:[53.13,-45.4,DECK]},
  // Walking level on the drive and the deck; undefined elsewhere.
  level(x,y,p){if(p<3.86)return undefined;if(x<-31)return onApron(x,y)?dz(x,y):undefined;const z=rampZ(x,y);if(z!==undefined)return z;if(x<-9.4)return x>-24&&y>-30.4&&y<min(-16+(x+9.4)*.87,-25.1-(x+9.4)*.87)?DECK:undefined;return x<78.2&&y>frontY(x)+.3&&y<(x<5.6?-24.6:x<12?-22-(x-5.6)*1.9:-35.6)?DECK:undefined},
  update(s){for(let i=0;i<all.length;i++){const a=all[i];a[0].set(a[1](s.p),a[2])}}}
}

// ---- hedges, flowers and trees asked from the planting part
function greenery(plant,R){
 const row=(kind,x0,y0,x1,y1,z,step,s,from,to)=>{const n=max(1,round(hypot(x1-x0,y1-y0)/step)),rot=atan2(y1-y0,x1-x0)*DEG;for(let i=0;i<n;i++){const t=(i+.5)/n;plant(kind,x0+(x1-x0)*t,y0+(y1-y0)*t,z,{s:s*R.range(.88,1.12),rot,from,to})}}
 const on=(kind,x0,x1,o,z,step,s,from,to)=>{for(let x=x0+step/2;x<x1;x+=step)plant(kind,x,PAR.yAt(x)+o,z,{s:s*R.range(.85,1.12),rot:R.range(-3,3),from,to})}
 on('flowerbed',16.6,58,.6,7.95,1.15,.62,3.96,5.45);on('flowerbed',61,73,.7,7.95,1.15,.62,3.96,5.45);on('hedge',17,57.8,.62,7.95,1.6,.42,5.45,9);on('hedge',-7.4,2,.6,7.95,1.5,.45,3.95,9)
 row('hedge',-30.6,-36,-25.9,-38,7.1,1.25,.62,3.95,9);row('shrub',-30.1,-35.2,-26,-37,7.08,1,.5,3.95,9);row('creeper',-24.6,-38.9,-22.4,-39.9,8.27,.9,.6,3.95,9)
 for(const [a,d,q] of [[-.12,.7,.55],[-.18,1.15,.7],[-.6,1,.5]]){const [x,y]=atName(a,d);plant('shrub',x,y,6.36,{s:q,rot:d*200,from:3.95,to:9})} // green behind the low stones at its left end
 // leaves over the right half of the name wall; red and pink bedding on the planter left of it (panorama of 2026)
 for(let i=0;i<7;i++)plant(i%3===1?'fern':'shrub',-28+i*.42,-37.12-i*.175,7.2+.05*(i%2),{s:i%3===1?.62:R.range(.42,.54),rot:i*77,from:3.95,to:9})
 for(let i=0;i<4;i++)plant('flowerbed',-31.4-i*.6,-35.86+i*.287,6.42,{v:i===2?2:0,s:R.range(.95,1.15),rot:-26,from:5.45,to:9});row('hedge',-33.9,-34.45,-36.6,-32.85,6.2,.8,.5,5.45,9)
 for(const [x,y] of [[-14.6,-37.75],[-12.8,-37.9],[-12.4,-38.5],[-10.9,-38],[-10.8,-39],[-9.8,-38.4],[-9.6,-39.4]])plant('shrub',x,y,7.24,{s:R.range(.55,.75),rot:R.range(0,360),from:3.95,to:7.6}) // gone in the panoramas of 2024-26
 for(const [x,y] of [[12.3,-41.4],[15.2,-41.4]]){plant('tree',x,y,7.68,{s:.62,rot:40*x,from:3.95,to:5.45});plant('tree',x,y,7.68,{s:.9,rot:40*x,from:5.45,to:7.5})}
 for(const [x,y,s] of [[-2,-31.2,.9],[1.2,-31.2,1],[4.4,-31.2,.8]])plant('palm',x,y,7.27,{s:.55*s,rot:70*x,from:3.95,to:9})
 for(let i=0;i<11;i++)plant(i%3?'shrub':'flowerbed',R.range(-3,5.4),R.range(-32.1,-30.3),7.27,{s:R.range(.5,.7),rot:R.range(0,360),from:3.95,to:9})
 // small ferns that have taken root in damp joints and weep holes of the walls, and one in the open chase
 for(const [l,x,z,s] of [[STONE,-9.06,6.14,.2],[STONE,-20.55,5.31,.15],[STONE,-13.75,5.31,.13],[STONE,-6.3,5.73,.16],[JAMB,13.35,5.39,.2],[JAMB,9.3,4.94,.13],[RUBBLEW,19.2,3.62,.17],[RUBBLEW,23.1,3.62,.13]])plant('fern',x,l.yAt(x)-.03,z,{s,rot:x*50,from:5.4,to:9})
 for(const [x,z,s] of [[45.7,3.84,.2],[55,3.84,.15],[46.95,2.27,.13],[41.1,4.92,.16]])plant('fern',x,lotY(x)+(z-2)*.06-.03,z,{s,rot:x*70,from:5.4,to:9})
 plant('fern',15.36,PAR.yAt(15.36)-.02,8.02,{s:.26,rot:20,from:7.6,to:9})
}
// ---- vehicles on the deck and people about the doors. Every stop of the timeline has its own: a bay stands empty for a moment, then another car comes
function traffic(car,person,street,cpFloor){
 const BAY=[[22.2,-44.55,-50],[25.9,-44.6,-50],[29.6,-44.5,-50],[33.4,-44.75,-50],[37.2,-44.8,-50],[41,-44.85,-50],[44.7,-44.75,-50],[-5.7,-41.75,-79],[-2.6,-42.5,-82],[.5,-42.75,-82],[3.7,-44.2,-85],[6.9,-44.7,-88]] // seven along the parapet, five west of them since the forecourt was planted anew
 const PORCH=[49.8,-41.3,0],RING=[-1.5,-27.2,0],DOOR=[4,-27.1,0]
 for(const [a,b,...cars] of [
  [3.98,4.6,['ambulance',16.5,-43.2,0],['van',-1.8,-42.8,8],['van',3.2,-43.6,4],['minibus',4.8,-39.6,180],['taxi',...RING],['sedan90',1],['sedan90',4],['taxi',66,-46.2,0]],
  [4.6,5.5,['mpv',0],['sedan90',2],['sedan90',3],['van',6],['ambulance',...PORCH],['sedan90',-1.8,-42.8,8],['goods',3.2,-43.6,4],['taxi',...DOOR],['sedan90',66,-46.2,0]],
  [5.5,6.6,['sedan90',0],['mpv',2],['taxi',3],['sedan90',5],['sedan90',6],['sedan90',7],['van',9],['mpv',10],['ambulance',...PORCH],['taxi',...RING]],
  [6.6,7.5,['sedan90',0],['sedan10',1],['van',2],['sedan90',3],['mpv',4],['taxi',5],['van',6],['van',7],['sedan10',8],['van',10],['sedan90',11],['taxi',...PORCH],['taxi',...DOOR]],
  [7.5,9,['suv',0],['ev',1],['mpv',3],['sedan10',4],['suv',6],['mpv',7],['ev',8],['suv',10],['van',11],['ambulance',...PORCH],['taxi',...RING]]
 ])cars.forEach(([kind,...at],i)=>{const [x,y,face]=at.length>1?at:BAY[at[0]],u=.01+i%5*.02;car(kind,x,y,DECK,{face,from:a<4?a:a+u,to:b>8?b:b-u})})
 car('van',6.6,-31.5,cpFloor(-31.5),{face:90,from:3.98,to:9});car('taxi',3.6,-27,cpFloor(-27),{face:-90,from:3.98,to:9});car('taxi',-47,-20.6,3.98,{face:42,from:5.5,to:6.6});car('mpv',-47,-20.6,3.98,{face:42,from:6.65,to:7.5});car('taxi',-47,-20.6,3.98,{face:42,from:7.55,to:9})
 const s=(x,y)=>street(x,y)
 for(const [from,to,deck,walk] of [
  [3.98,4.6,[['doctor2000',14.2,-45.6,200],['nurse2000',13.4,-45.4,20],['visitor2000',35,-36.9,180],['patient',49,-39.8,-90],['nurse2000',50,-39.9,-120],['doctor2000',-6,-36.4,20]],[['visitor2000',31.4,-49.3,75],['patient',32.9,-49.1,100],['visitor2000',43.7,-49.7,180],['porter',7.6,-48.5,-90],['visitor2000',-26.5,-39.5,-25]]],
  [4.6,5.5,[['visitor2000',11.1,-46,-60],['visitor2000',28.6,-36.8,200],['porter',49.3,-39.7,-90],['porter',58,-40.3,0],['visitor2000',19.2,-37.1,30]],[['nurse2000',32,-47,-80],['visitor2000',28.3,-49.6,10],['visitor2000',41.2,-49.6,170],['visitor2000',52.4,-49.9,0],['porter',10.4,-48.8,-90]]],
  [5.5,6.6,[['nurse2000',14.2,-45.6,200],['patient',13.4,-45.4,20],['visitor2000',22,-37.2,0],['nurse2000',50,-39.9,-120],['doctor2000',35,-36.9,180],['visitor2000',63.2,-40.3,20]],[['visitor2000',31.4,-49.3,75],['visitor2000',24.4,-49.4,0],['visitor2000',43.7,-49.7,180],['porter',7.6,-48.5,-90],['visitor2000',-20.2,-42,155]]],
  [6.6,7.5,[['visitor2000',11.1,-46,-60],['doctor2000',28.6,-36.8,200],['patient',49,-39.8,-90],['porter',50,-39.9,-120],['visitor2000',58,-40.3,0],['doctor2000',-6,-36.4,20]],[['patient',32.9,-49.1,100],['nurse2000',32,-47,-80],['visitor2000',28.3,-49.6,10],['visitor2000',52.4,-49.9,180],['visitor2000',-26.5,-39.5,-25]]],
  [7.5,9,[['visitor2000',14.2,-45.6,200],['nurse2000',13.4,-45.4,20],['visitor2000',22,-37.2,0],['nurse2000',50,-39.9,-120],['visitor2000',35,-36.9,180],['porter',63.2,-40.3,0]],[['visitor2000',31.4,-49.3,75],['patient',32.9,-49.1,100],['visitor2000',41.2,-49.6,0],['porter',10.4,-48.8,-90],['visitor2000',24.4,-49.4,180],['visitor2000',-20.2,-42,155]]]
 ]){for(const [k,x,y,face] of deck)person(k,x,y,DECK,{face,from,to});for(const [k,x,y,face] of walk)person(k,x,y,x>30&&y>-47.4?1.15:s(x,y),{face,from,to})} // the recess of the lower door lies at 1.15
 for(const [x,y,z,f] of [[-22,-44.8,0,60],[-4,-48.2,0,80],[10.6,-49.8,0,100],[27,-50.6,0,90],[44,-50.9,0,70],[18,-41.5,DECK,0],[31,-42,DECK,120],[48,-41,DECK,200],[-2,-40,DECK,30]])person('worker2000',x,y,z||s(x,y),{face:f,from:z?3.8:3.68,to:3.95})
}
