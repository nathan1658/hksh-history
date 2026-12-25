// The city round the valley: 14 000 surveyed buildings, what stood on their plots before them, and the landmarks.
// Every building is a run of vertices that carries its own dates. The vertex shader lets walls climb, roofs ride up on
// them and old houses sink away, in the picture and in the shadow maps alike, so any year is shown without touching
// geometry. Near buildings use the full façade shader and real relief; farther ones a light shader whose window grid is
// averaged exactly, so that distant towers neither shimmer nor turn into plain blocks.
import {T,U,PI,sat,mix,min,max,abs,floor,hypot,sin,cos,atan2,sqrt,breathe} from '../engine/util.js'
import {MAT} from '../engine/surface.js'
import {ST,STYLES,facadeMaterial} from '../engine/facade.js'
import {tone} from '../engine/kit.js'
import {inside} from './data.js'
import * as site from '../campus/site.js'
import blocks from '../blocks.json'
const NEVER=2077,round=Math.round
// Years of work for a building of height h, and years to clear it away. The shader uses the same rule, but lets both take longer when
// the years rush by: uPace is what passes in about a second, and no house goes up or down faster than the eye can follow. Back in time
// it is negative, and a house keeps its height until its own year is reached. Whatever comes next on a plot waits until the place is
// free, in both directions, and what hangs on a house or stands on its roof is there only while the house has its full height.
// Parts that stand on one another share the time and go up one by one: for them gone is NEVER + place from below + 8 x (parts - 1).
const rise=h=>.8+h*.014,fall=h=>.45+h*.006

// ---- shaders
const LIFE='in vec4 aLife;out float vNet,vAge;flat out vec2 vGo;uniform float uYear,uPace,uStep; // works begin, clearance begins (1950 + n/256) | foot, roof (n/32 m) || metres that the roof, and that the whole house, went up since the last picture || uStep: years since then\n'
const grow=(up,dn)=>`void displace(inout vec3 p,inout vec3 n){
 float a=1950.+aLife.x/256.,b=1950.+aLife.y/256.,f=aLife.z/32.,top=aLife.w/32.,h=top-f,y=p.y;vNet=-1.;vAge=uYear-a;
 float c=32767.-aLife.y,N=c<64.?floor(c/8.)+1.:1.,l=c<64.?mod(c,8.):0.,Q=abs(uPace),P=Q/N,r1=.8+h*.014,r0=.45+h*.006,R1=max(r1,P),R0=max(r0,Q*.35),back=step(uPace,-.001);
 float e=max(0.,P-.8),U=max(0.,Q-.8),D=max(0.,Q*.35-.45); // how much longer one part, a whole house and its clearance take, at most
 float up=max(0.,(uYear-a+${up})/R1),dn=clamp((uYear-b+${dn})/R0,0.,1.),k=min(up,1.);vGo=vec2(0.);
 if(up<=0.||dn>=1.){p=vec3(0.,-3000.,0.);return;}
 vUv=uv/32.;
 if(up<1.2){float r=f+h*k*(1.2-.2*k);if(up<1.){p.y=y>top-.02?y-top+r:min(y,r);vUv.y+=p.y-y;vGo.x=h*(1.2-.4*k)*uStep/R1;}vNet=up<1.||y<top+.05?r+(up-k)*75.-p.y:-999.;} // the nets of the last floors are taken off from below; what stands on the roof has none
 if(dn>0.){p.y-=(h+9.)*dn*dn;vGo.y=-(h+9.)*2.*dn*uStep/R0;}
}`
const GROW=grow('mix(-D-l*e,R1-r1+(N-1.-l)*e,back)','back*(R0-r0+U)'),HUNG=grow('(back-1.)*(U+D)','R0-r0+back*(U+D)')
const WALLS={attributes:'in vec4 aA,aA2;out vec4 vA,vA2;'+LIFE,vertex:GROW,vmain:'vA=aA/vec4(32.,32.,8000.,65535.);vA2=vec4(aA2.x,aA2.y/255.,aA2.z/255.,aA2.w);'}
// While a house grows its walls stand still, a strip under the roof is new, and the roof has gone up; one that is cleared away sinks as a whole.
export const MOVED='flat in vec2 vGo;uniform mat4 uPrevVP;\n',TRACE='if(vGo!=vec2(0.)){bool wall=vNet>.03;if(wall&&vNet<vGo.x+.03)oMove.xy=vec2(32.);else{vec4 a=uPrevVP*vec4(vP,1.),b=uPrevVP*vec4(vP-vec3(0.,vGo.y+(wall?0.:vGo.x),0.),1.);oMove.xy=clamp((a.xy/a.w-b.xy/max(b.w,.001))*.5,-2.,2.);}if(vGo.y!=0.||vNet>=0.&&vNet<15.)oMove.z=.25;}'
// Works in progress: the top floors stand behind bamboo and netting, tan mats at first, green nets from the late 1970s.
const NET=MOVED+`in float vNet,vAge;uniform float uYear;
float soot(){return .68*mix(.12,1.,smoothstep(3.,28.,vAge)*(1.-.65*step(.45,fract(vA.w*57.3))*smoothstep(27.,31.,vAge)));} // new walls are clean; half of the old ones get a new coat of paint
void netting(inout Surf s){if(vNet<0.||abs(s.ng.y)>.5)return;float k=1.-smoothstep(9.,15.,vNet),net=smoothstep(1975.,1982.,uYear);if(k>0.)scaffold(s,k,mix(vec3(.37,.305,.205),mix(vec3(.10,.19,.135),vec3(.13,.19,.265),step(.75,vA.w)),net),net);}
// Street light caught between the houses: gas and tungsten, then sodium, then white from 2017.
vec3 canyon(vec3 wall,float up){return wall*uScene.y*mix(mix(vec3(.5,.30,.13),vec3(1.,.50,.17),smoothstep(1955.,1975.,uYear)),vec3(.95,.86,.72),smoothstep(2016.,2019.,uYear))*exp(-max(up,0.)/6.5)*.055;}
`
// The shared façade shader with a sense of time: air conditioners spread from the late 1950s on, walls darken with age, works stand behind netting.
const NEAR_WALL=NET+`
void surface(inout Surf s){
 if(s.ng.y<.5&&vUv.y<0.){tableSurface(s,${MAT.concrete},vUv,vP,vec3(.27,.25,.215));return;}
 fSoot=soot()*1.4;fCool=smoothstep(1956.,1978.,uYear);facadeSurface(s);if(s.ng.y<.5&&vA2.w>0.)s.emit+=canyon(s.alb,vUv.y);netting(s);
}
`
const FAR_WALL='uniform vec4 uSt['+Object.keys(STYLES).length*4+`];uniform float uLit;uniform vec3 uGlow;in vec4 vA,vA2;
void scaffold(inout Surf s,float k,vec3 cloth,float net){vec2 q=vUv,i=floor(q/vec2(3.8,1.8)),p=pxOf(q);float pole=max(step(abs(fract(q.x*.53)-.5),.03),step(abs(fract(q.y*.56)-.5),.03))*(1.-smoothstep(.12,.5,max(p.x,p.y)));
 s.alb=mix(s.alb,mix(mix(cloth*(.74+.52*hash12(i))*(.8+.4*vnoise(q*.6)),s.alb*.8,(1.-net)*step(.36,hash12(i+9.))),vec3(.46,.37,.20),pole),k*.95);s.emit*=1.-k;s.rough=mix(s.rough,.9,k);s.f0=mix(s.f0,.03,k);s.metal*=1.-k;}
`+NET+`
// Share of a pixel of width w round x that falls on an opening from a to b repeated every p metres.
float openAt(float x,float p,float a,float b,float w){vec2 q=vec2(x-w*.5,x+w*.5)/p,i=floor(q),f=(q-i)*p,c=i*(b-a)+clamp(f-a,vec2(0.),vec2(max(b-a,0.)));return (c.y-c.x)/w;}
void surface(inout Surf s){
 vec3 tint=vTint.rgb*vTint.rgb;float seed=floor(vA.w*65535.+.5)/65535.,wet=uScene.x*.6; // rounded: the tiny error of interpolation would make windows sparkle
 if(s.ng.y>.4){vec2 q=vP.xz;s.alb=(vM==${ST.blank}?tint:mix(vec3(.26,.25,.235),vec3(.37,.35,.32),fract(seed*7.31)))*(.70+.42*vnoise(q*.21+seed*50.)+.14*vnoise(q*1.3));s.rough=mix(.93,.3,wet);s.alb*=1.-.4*wet;return;}
 if(vUv.y<0.){s.alb=vec3(.23,.215,.19);s.rough=.92;return;}
 int id=vM*4;vec4 A=uSt[id],B=uSt[id+1],C=uSt[id+2],D=uSt[id+3];float kind=D.w,L=vA.x,fh=vA.z;
 vec2 px=max(pxOf(vUv),vec2(.02));float up=vUv.y/max(vA.y,1.);
 vec3 wall=tint*(.88+.24*vnoise(vUv*.09+seed*31.));
 float st=vnoise(vec2(vUv.x*1.3+seed*70.,vUv.y*.05))*vnoise(vec2(vUv.x*.4,vUv.y*.03+seed*9.));wall*=1.-C.z*soot()*(.44*smoothstep(.18,.6,st)+.18*smoothstep(.85,1.,up));
 if(kind>5.5||A.x<=0.){s.alb=wall;s.rough=.85;s.emit=canyon(wall,vUv.y)*vA2.w;netting(s);return;}
 float n=max(1.,floor(L/A.x+.4)),bay=L/n;vec2 g2=vec2(bay,fh),cell=floor(vUv/g2);bool shop=cell.y<1.&&vA2.x>0.;
 // Flats behind a glass wall: a room is three panes wide and lights up as a whole.
 bool flats=kind>2.5&&kind<3.5&&vA2.z>0.;vec2 room=vec2(flats?3.:1.,1.),rc=floor(cell/room);
 float lap=max(px.x/(bay*room.x),px.y/fh),see=1.-smoothstep(.30,.85,lap),seeX=1.-smoothstep(.55,1.3,px.x/bay); // 1 while single windows can be told apart; stacks of them can be followed for longer
 float many=exp2(ceil(log2(max(lap*1.6,1.)))),hb=hash12(floor(vUv/(g2*room*many))+floor(seed*997.)*2.3); // beyond that, so many windows a side are taken together
 // Towers of flats are folded: between the stacks of rooms run deep dark wells with the kitchens
 float m=3.+floor(fract(seed*71.3)*3.),well=kind<1.5&&vA.y>34.01&&n>3.&&mod(cell.x+floor(m*.5),m)<1.?seeX:0.;
 float w=min(A.y*bay/A.x,bay-.12),h0=min(A.z,fh-.6),h1=min(h0+A.w,fh-.18),x0=(bay-w)*.5,x1=x0+w,s0=floor(seed*997.);
 if(shop){x0=.2;x1=bay-.2;h0=.15;h1=fh-1.;}
 float col=hash12(vec2(cell.x,s0)),h=hash12(rc+s0*3.1),h2=hash12(rc.yx+s0*1.7+5.);
 float ox=openAt(vUv.x,bay,x0,x1,px.x),oy=openAt(vUv.y,fh,h0,h1,px.y),g=ox*oy;
 if(kind<1.5&&n>2.&&!shop){g*=mix(.80,col<.16?.35:col>.93?0.:1.,seeX);wall*=mix(1.,.87+.24*fract(col*7.7),seeX);}
 wall*=1.-.42*well;g*=1.-.45*well;
 // slab lines, a shadow under each lintel, and the boxes of air conditioners
 float line=openAt(vUv.y,fh,0.,.16,px.y)*D.y;wall*=(1.-.20*line)*mix(.72,1.,smoothstep(0.,3.5,vUv.y));
 float lintel=ox*openAt(vUv.y,fh,h1-.30,h1+.02,px.y);
 if(C.w>0.&&!shop&&uYear>1957.){float has=mix(C.w,step(h2,C.w),see)*smoothstep(1957.,1975.,uYear),ac=openAt(vUv.x,bay,x0+.1,x0+.8,px.x)*openAt(vUv.y,fh,h0-.55,h0-.08,px.y)*has;wall=mix(wall,vec3(.52,.51,.47)*(.7+.5*h),ac);wall*=1.-.35*has*openAt(vUv.x,bay,x0+.25,x0+.65,px.x)*openAt(vUv.y,fh,0.,max(.05,h0-.55),px.y)*C.z;}
 float cu=mix(B.w*.55+(hb-.5)*.7/many,step(h2,B.w)*(.35+.65*h),see);vec3 glass=mix(vec3(.026,.030,.033),vec3(.27,.245,.205),cu*.55);float metal=0.,gr=.2;
 if(kind>2.5&&kind<3.5){glass=tint*(.92+.16*mix(.5,h,see));metal=.92;gr=.13;wall=mix(mix(vec3(.12,.13,.135),tint*.5,.45),tint*1.15,vA2.z);s.n=normalize(s.ng+(vec3(h,h2,col)-.5)*.022*see);}
 else if(kind>1.5&&kind<2.5){glass=mix(vec3(.05,.065,.07),glass,.5);}
 else if(kind>3.5){glass=vec3(.030,.027,.023);gr=.8;} // open verandahs
 glass*=mix(1.,.45,sat(lintel/max(g,.02))*step(kind,2.5));
 float shut=mix(1.-vA2.y,step(vA2.y,h),see);if(shop)glass=mix(vec3(.10,.09,.08)*(.5+h2),vec3(.27,.27,.26),shut);
 s.alb=mix(wall,glass,g);s.metal=metal*g;s.f0=mix(.04,max(B.z,.04),g);s.rough=mix(.86,gr,g);s.ao=mix(1.,.8,g*step(metal,.5))*(1.-.4*well);
 // lit rooms: single windows close by, their average farther off
 float q=uLit*C.x*1.5*mix(.45,1.35,fract(seed*17.31))*mix(1.,.45+1.1*vnoise(vec2(cell.x*.55,cell.y*.38)+seed*43.),.8);
 if(flats)q*=mix(.62,hash12(vec2(cell.y,s0+3.))<.42?.12:.98,see); // one flat to a floor, and many owners are out
 float av=sat((q-.04)/.92),on=mix(sat(av+(hb-.5)*3.4*sqrt(av*(1.-av))/many),step(h*.92+.04,q),see);if(shop){on=mix(1.-shut,1.,.0)*step(.02,uLit)*uScene.y;q=1.;}
 vec3 lamp=mix(vec3(1.,.60,.27),mix(vec3(1.,.80,.56),vec3(.86,.95,1.),h2*.6+.2),flats?.3:C.y);float bright=mix(.72,.25+1.4*h2*h2,see)*(flats?.8:1.); // behind drawn curtains a room gives little light
 s.emit=g*on*lamp*uGlow*(shop?1.1:.46)*bright;s.emit+=canyon(wall,vUv.y)*vA2.w*(1.-g);
 s.alb*=mix(1.,.74,wet);s.rough=mix(s.rough,.3,wet*(1.-g));netting(s);
}`

// ---- small tools
const hash=(a,b=0)=>{let t=Math.imul(a+1,0x9E3779B1)^Math.imul(b+7,0x85EBCA6B);t^=t>>>15;t=Math.imul(t,0x2C1B3C6D);t^=t>>>12;t=Math.imul(t,0x297A2D39);t^=t>>>15;return (t>>>0)/4294967296}
const areaOf=r=>{let a=0;for(let i=0,n=r.length;i<n;i+=2){const j=(i+2)%n;a+=r[i]*r[j+1]-r[j]*r[i+1]}return a/2}
const rect=(cx,cy,ux,uy,w,d)=>{const a=ux*w/2,b=uy*w/2,c=-uy*d/2,e=ux*d/2;return [cx-a-c,cy-b-e,cx+a-c,cy+b-e,cx+a+c,cy+b+e,cx-a+c,cy-b+e]}
const oval=(cx,cy,ux,uy,a,b,n)=>{const r=[];for(let i=0;i<n;i++){const t=i/n*2*PI,p=a*cos(t),q=b*sin(t);r.push(cx+ux*p-uy*q,cy+uy*p+ux*q)}return r}
const about=(r,cx,cy,k)=>r.map((v,i)=>i&1?cy+(v-cy)*k:cx+(v-cx)*k)
const soft=r=>{const q=[],n=r.length;for(let i=0;i<n;i+=2){const j=(i+2)%n;q.push(r[i]*.75+r[j]*.25,r[i+1]*.75+r[j+1]*.25,r[i]*.25+r[j]*.75,r[i+1]*.25+r[j+1]*.75)}return q} // corners cut once
// A front seen from outside, from its left end a to its right end b: u runs along it, v outwards.
const front=(a,b)=>{const L=hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/L,uy=(b[1]-a[1])/L;return {a,L,ux,uy,p:(u,v=0)=>[a[0]+ux*u+uy*v,a[1]+uy*u-ux*v],q:(u,v,z)=>[a[0]+ux*u+uy*v,a[1]+uy*u-ux*v,z]}}
// The side of a footprint that looks towards a point
const towards=(r,x,y,far=8)=>{let best=.55,f=null;for(let i=0,m=r.length;i<m;i+=2){const j=(i+2)%m,L=hypot(r[j]-r[i],r[j+1]-r[i+1]);if(L<far)continue;const nx=(r[j+1]-r[i+1])/L,ny=(r[i]-r[j])/L,dx=x-r[i],dy=y-r[i+1],d=(nx*dx+ny*dy)/hypot(dx,dy);if(d>best){best=d;f=front([r[i],r[i+1]],[r[j],r[j+1]])}}return f}
const behind=(f,d)=>{const [x,y]=f.p(f.L/2,-d/2);return rect(x,y,f.ux,f.uy,f.L,d)}
// Smallest box round a footprint, long side first.
function boxOf(r){
 let best=null,m=1e18;const n=r.length
 for(let i=0;i<n;i+=2){
  const j=(i+2)%n,dx=r[j]-r[i],dy=r[j+1]-r[i+1],l=hypot(dx,dy);if(l<.8)continue;const ux=dx/l,uy=dy/l;let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9
  for(let k=0;k<n;k+=2){const a=r[k]*ux+r[k+1]*uy,b=r[k+1]*ux-r[k]*uy;if(a<a0)a0=a;if(a>a1)a1=a;if(b<b0)b0=b;if(b>b1)b1=b}
  const s=(a1-a0)*(b1-b0);if(s<m-.01){m=s;best=[ux,uy,a0,a1,b0,b1]}
 }
 if(!best)return {cx:r[0],cy:r[1],ux:1,uy:0,w:1,d:1}
 let [ux,uy,a0,a1,b0,b1]=best;const a=(a0+a1)/2,b=(b0+b1)/2,cx=a*ux-b*uy,cy=a*uy+b*ux;let w=a1-a0,d=b1-b0;if(d>w){[w,d]=[d,w];[ux,uy]=[-uy,ux]}
 return {cx,cy,ux,uy,w,d}
}
// Triangles of a flat counter-clockwise outline, written into out as corner numbers.
const LEFT=[],TRI=[]
function split(r,out){
 const n=r.length/2;out.length=0;const cr=(a,b,c)=>(r[b*2]-r[a*2])*(r[c*2+1]-r[a*2+1])-(r[b*2+1]-r[a*2+1])*(r[c*2]-r[a*2])
 LEFT.length=0;for(let i=0;i<n;i++)LEFT.push(i);let guard=0
 while(LEFT.length>3&&guard++<200){
  let cut=-1;const m=LEFT.length
  for(let i=0;i<m&&cut<0;i++){const a=LEFT[(i+m-1)%m],b=LEFT[i],c=LEFT[(i+1)%m];if(cr(a,b,c)<=1e-6)continue;let ok=true;for(let k=0;k<m&&ok;k++){const p=LEFT[k];if(p!==a&&p!==b&&p!==c&&cr(a,b,p)>=0&&cr(b,c,p)>=0&&cr(c,a,p)>=0)ok=false}if(ok)cut=i}
  if(cut<0)cut=0;out.push(LEFT[(cut+m-1)%m],LEFT[cut],LEFT[(cut+1)%m]);LEFT.splice(cut,1)
 }
 out.push(LEFT[0],LEFT[1],LEFT[2]);return out
}
// How far a point lies off a shoreline drawn with the sea on its right (negative on land).
function offshore(line,x,y){
 let m=1e18,s=1
 for(let i=1;i<line.length;i++){const [a,b]=line[i-1],[c,d]=line[i],dx=c-a,dy=d-b,t=sat(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)),q=(x-a-dx*t)**2+(y-b-dy*t)**2;if(q<m-1e-6){m=q;s=dx*(y-b)-dy*(x-a)<0?1:-1}}
 return s*sqrt(m)
}
// Cameras stay inside this outline of the valley, so distant walls that turn away from all of it are never drawn.
const EYES=[[-480,-520],[1300,-1000],[1300,-150],[420,340],[-480,560]]
const unseen=(ax,ay,bx,by)=>{const nx=by-ay,ny=ax-bx;for(const e of EYES)if((e[0]-ax)*nx+(e[1]-ay)*ny>0)return false;return true}

// ---- One chunk of walls (façade shader) or of solids (material table)
class Shell{
 constructor(walls,far){this.walls=walls;this.far=far;this.n=this.i=this.cap=this.icap=0;this.when=[];this.upto=[];this.lo=[1e9,1e9,1e9];this.hi=[-1e9,-1e9,-1e9];this.c=new Uint8Array(4);this.l=new Int16Array(4);this.a=new Uint16Array(4);this.b=new Uint8Array(4);this.room(4000,6000)}
 room(v,i){
  const grow=(K,old,s,cap,n)=>{const a=new K(cap*s);if(old)a.set(old.subarray(0,n*s));return a}
  if(this.n+v>this.cap){const c=this.cap=max(this.cap*2,this.n+v),n=this.n;this.P=grow(Float32Array,this.P,3,c,n);this.N=grow(Int8Array,this.N,4,c,n);this.V=grow(Int16Array,this.V,2,c,n);this.C=grow(Uint8Array,this.C,4,c,n);this.W=grow(Int16Array,this.W,4,c,n);if(this.walls){this.A=grow(Uint16Array,this.A,4,c,n);this.B=grow(Uint8Array,this.B,4,c,n)}}
  if(this.i+i>this.icap){const c=this.icap=max(this.icap*2,this.i+i);this.I=grow(Uint32Array,this.I,1,c,this.i)}
 }
 life(born,gone,foot,top){const l=this.l;l[0]=round((born-1950)*256);l[1]=gone>=NEVER?32767+NEVER-gone:round((gone-1950)*256);l[2]=round(foot*32);l[3]=round(top*32);this.foot=l[2]/32;this.top=l[3]/32}
 paint(t,id,k=1){const c=this.c;c[0]=min(255,t[0]*k);c[1]=min(255,t[1]*k);c[2]=min(255,t[2]*k);c[3]=id}
 size(L,H,fh,seed){const a=this.a;a[0]=min(65535,L*32);a[1]=min(65535,H*32);a[2]=min(65535,fh*8000);a[3]=seed*65535}
 v(x,y,z,nx,ny,nz,u,w){
  const i=this.n++,a=i*3,b=i*4,c=i*2,lo=this.lo,hi=this.hi;this.P[a]=x;this.P[a+1]=z;this.P[a+2]=-y;this.N[b]=nx*127;this.N[b+1]=nz*127;this.N[b+2]=-ny*127;this.V[c]=round(u*32);this.V[c+1]=round(w*32)
  this.C.set(this.c,b);this.W.set(this.l,b);if(this.walls){this.A.set(this.a,b);this.B.set(this.b,b)}
  if(x<lo[0])lo[0]=x;if(x>hi[0])hi[0]=x;if(y<lo[1])lo[1]=y;if(y>hi[1])hi[1]=y;if(z<lo[2])lo[2]=z;if(z>hi[2])hi[2]=z
 }
 four(){const I=this.I,s=this.n;let i=this.i;I[i++]=s;I[i++]=s+1;I[i++]=s+2;I[i++]=s;I[i++]=s+2;I[i++]=s+3;this.i=i}
 // Wall from a to b, left to right as seen from outside; heights measured from base for the floors.
 side(ax,ay,bx,by,z0,z1,base=z0,u=0,na,nb){
  if(this.far&&unseen(ax,ay,bx,by))return
  this.room(4,6);this.four();const dx=bx-ax,dy=by-ay,L=hypot(dx,dy)||1,nx=dy/L,ny=-dx/L,p=na||[nx,ny],q=nb||p
  this.v(ax,ay,z0,p[0],p[1],0,u,z0-base);this.v(bx,by,z0,q[0],q[1],0,u+L,z0-base);this.v(bx,by,z1,q[0],q[1],0,u+L,z1-base);this.v(ax,ay,z1,p[0],p[1],0,u,z1-base)
 }
 flat(r,z,up=1){
  const n=r.length/2,x0=r[0],y0=r[1];split(r,TRI);this.room(n,TRI.length);const s=this.n;for(let k=0;k<TRI.length;k+=3){this.I[this.i++]=s+TRI[k];this.I[this.i++]=s+TRI[k+(up>0?1:2)];this.I[this.i++]=s+TRI[k+(up>0?2:1)]}
  for(let i=0;i<n;i++)this.v(r[i*2],r[i*2+1],z,0,0,up,r[i*2]-x0,r[i*2+1]-y0)
 }
 // Any flat face, corners counter-clockwise from outside
 face(p){
  const n=p.length,[a,b]=p,c=p[n-1],ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l
  const e=hypot(ux,uy,uz)||1,tx=ux/e,ty=uy/e,tz=uz/e,bx=ny*tz-nz*ty,by=nz*tx-nx*tz,bz=nx*ty-ny*tx
  this.room(n,(n-2)*3);const s=this.n;for(let i=1;i<n-1;i++){this.I[this.i++]=s;this.I[this.i++]=s+i;this.I[this.i++]=s+i+1}
  for(const q of p){const X=q[0]-a[0],Y=q[1]-a[1],Z=q[2]-a[2];this.v(q[0],q[1],q[2],nx,ny,nz,X*tx+Y*ty+Z*tz,X*bx+Y*by+Z*bz)}
 }
 box(cx,cy,ux,uy,w,d,z0,z1,under=false){const r=rect(cx,cy,ux,uy,w,d);for(let i=0;i<8;i+=2){const j=(i+2)&7;this.side(r[i],r[i+1],r[j],r[j+1],z0,z1)}this.flat(r,z1);if(under)this.flat(r,z0,-1)}
 // The same in the frame of a front: from u0 to u1 along it, v0 to v1 outwards
 bar(f,u0,u1,v0,v1,z0,z1,under=false){const [x,y]=f.p((u0+u1)/2,(v0+v1)/2);this.box(x,y,f.ux,f.uy,u1-u0,v1-v0,z0,z1,under)}
 // Balcony: floor, underside and three sides of parapet; plain: without the inner side, for houses far off
 tray(f,u0,u1,out,z,h=1,plain=false){
  const a=f.p(u0),b=f.p(u1),A=f.p(u0,out),B=f.p(u1,out),r=[...a,...A,...B,...b];this.side(...A,...B,z-.15,z+h);this.side(...a,...A,z-.15,z+h);this.side(...B,...b,z-.15,z+h);this.flat(r,z-.15,-1);this.flat(r,z+.02);if(plain)return;const c=f.p(u0,out-.12),d=f.p(u1,out-.12);this.side(...d,...c,z,z+h);this.face([[...A,z+h],[...B,z+h],[...d,z+h],[...c,z+h]])
 }
 // Pitched roof over a rectangle; hip 0 makes gables.
 pitch(cx,cy,ux,uy,w,d,z,h,hip,over=.5){
  const W=w/2+over,D=d/2+over,R=max(.2,w/2-hip),P=(u,v,q)=>[cx+ux*u-uy*v,cy+uy*u+ux*v,q],a=P(-W,-D,z),b=P(W,-D,z),c=P(W,D,z),e=P(-W,D,z),r=P(-R-(hip?0:over),0,z+h),s=P(R+(hip?0:over),0,z+h)
  this.face([a,b,s,r]);this.face([c,e,r,s]);this.face([b,c,s]);this.face([e,a,r])
 }
 // Low wall round a roof: outside, inside and the coping, which is the dirtiest place of a house
 parapet(r,z,h,t){
  const n=r.length,q=[];for(let i=0;i<n;i+=2){const a=(i+n-2)%n,b=(i+2)%n;let ux=r[i]-r[a],uy=r[i+1]-r[a+1],vx=r[b]-r[i],vy=r[b+1]-r[i+1];const l=hypot(ux,uy)||1,m=hypot(vx,vy)||1;ux/=l;uy/=l;vx/=m;vy/=m;let x=-uy-vy,y=ux+vx;const k=hypot(x,y)||1;x/=k;y/=k;const f=t/max(.35,-x*uy+y*ux);q.push(r[i]+x*f,r[i+1]+y*f)}
  for(let i=0;i<n;i+=2){const j=(i+2)%n;if(hypot(r[j]-r[i],r[j+1]-r[i+1])<.3)continue;this.side(r[i],r[i+1],r[j],r[j+1],z,z+h);this.side(q[j],q[j+1],q[i],q[i+1],z,z+h);const c=this.c,o=c.slice(0,3);for(let k=0;k<3;k++)c[k]*=.76;this.face([[r[i],r[i+1],z+h],[r[j],r[j+1],z+h],[q[j],q[j+1],z+h],[q[i],q[i+1],z+h]]);for(let k=0;k<3;k++)c[k]=o[k]}
 }
 mark(year){this.when.push(year);this.upto.push(this.i)}
 mesh(name){
  const g=new T.BufferGeometry(),n=this.n,at=(k,a,s,norm)=>g.setAttribute(k,new T.BufferAttribute(a.slice(0,n*s),s,!!norm))
  at('position',this.P,3);at('normal',this.N,4,true);at('uv',this.V,2);at('aTint',this.C,4,true);at('aLife',this.W,4);if(this.walls){at('aA',this.A,4);at('aA2',this.B,4)}
  g.setIndex(new T.BufferAttribute(n<65536?new Uint16Array(this.I.subarray(0,this.i)):this.I.slice(0,this.i),1))
  const [a,b,c]=this.lo,[d,e,f]=this.hi;g.boundingSphere=new T.Sphere(new T.Vector3((a+d)/2,(c+f)/2,-(b+e)/2),hypot(d-a,e-b,f-c)/2+2)
  const m=new T.Mesh(g);m.name=name;this.P=this.N=this.V=this.C=this.W=this.A=this.B=this.I=null;return m
 }
}

// ---- The shore has moved. Sea on the right of each line; site metres.
const EAST=[[-1200,-3520],[-300,-3330],[108,-3197],[273,-2970],[436,-2746],[566,-2535],[560,-2272],[460,-2088],[314,-1876],[258,-1640],[300,-1450],[352,-1213],[400,-1150]],WEST=[[1760,300],[2050,330],[2480,430],[2964,518],[3400,650],[3900,860],[4700,1300]]
const SHORE22=[...EAST,[520,-1210],[690,-1190],[800,-1050],[830,-880],[930,-640],[1050,-420],[1110,-300],[1152,-93],[1229,6],[1313,99],[1388,182],[1604,228],...WEST]
const SHORE31=[...EAST,[600,-1240],[860,-1165],[966,-953],[1046,-821],[1187,-513],[1422,-225],[1695,24],[1872,130],[2060,300],...WEST.slice(2)]
const KOWLOON=[[7357,-3212],[6449,-3274],[5060,-3024],[4315,-2647],[3683,-2008],[2900,-1090],[2760,-1250],[2800,-1550],[2789,-1852],[2910,-2410],[2700,-2800],[2560,-3050],[2032,-3406],[2300,-3900],[2948,-4445],[3071,-5518],[2600,-6300]]
// ---- When the surveyed buildings went up: up to so many floors, first year, last year
const HOMES=[[3,1936,1972],[6,1948,1966],[10,1956,1973],[14,1958,1978],[22,1968,1991],[30,1980,2005],[40,1988,2011],[999,1998,2016]]
const ERAS=[HOMES,HOMES,[[7,1955,1981],[15,1962,1989],[25,1975,1999],[35,1982,2009],[999,1989,2015]],[[8,1950,1984],[999,1968,1998]],[[999,1959,1984]],[[999,1962,1996]],[[3,1966,2005],[999,1972,2008]]]
const eraOf=(kind,fl,h)=>{for(const [n,a,b] of ERAS[kind])if(fl<=n)return a+(b-a)*h;return 1980}
// ---- Colours as they look in daylight: mostly greys, off-whites and pale stone, dulled by soot and rain; strong colours are rare
const tones=l=>l.map(tone),pale=l=>l.map(c=>{const t=tone(c),g=t[0]*.3+t[1]*.59+t[2]*.11;return t.map(v=>min(250,round((v+(g-v)*.35)*1.03)))}),pick=(l,h)=>l[floor(h*l.length*.9999)]
const OLD=tones(['#cfc9bd','#c5beae','#bcb4a3','#b9bbb2','#c3c3be','#cdc9c0','#ada79b','#c9c3b5','#b6ab99','#a29084','#c3bdb0','#d3d0c6']),TILE=tones(['#544a44','#5c5049','#524a47','#625045','#4c4844']),
 // Beside the turf and the woods of the photographs of 1993 and 2008 the flats are paler and greyer than single walls seem close by
 FIFTIES=pale(['#d0cdc4','#c8c4ba','#bfbbb0','#babcb5','#c6bfb3','#c0c4c0','#c9c4b5','#b4ada0','#c1b6ab','#b0b5b1','#d2cfc6','#cbc8c1','#c2c4be','#d5d1ca','#aeb4a7','#b39c92']),
 SEVENTIES=pale(['#c7c5bc','#b9b6ad','#c1baae','#b6aea4','#ada79d','#c2c3bf','#d1cec6','#aea9a0','#a5a8a4','#c6bfb4','#d3d1c9','#ada39b','#c7c5c1','#bfbab9','#9b8379','#d9d6cf']),
 NINETIES=pale(['#d2cec5','#c2b8ae','#b6a79e','#d8d5ce','#c3bfb8','#c5beb5','#b3b5b2','#ccc7be','#b6ada4','#dad7d0','#beb2ab','#cec9c0','#b8b3b2','#a7948e','#a0a7a6','#dcd9d2']),
 LATE=tones(['#838785','#aeada7','#676c6d','#999287','#c5c2ba','#8d8883']),OFFICE=tones(['#b2b0a8','#9d988e','#c1bfb7','#8d908d','#797773','#a8a39a','#c6c4bd']),
 GLASS=tones(['#6f8c9e','#5d7f80','#8d9aa3','#8d806b','#587086','#9db2bd','#6c8a92','#5f7885','#83918e']),WHITE=tone('#cfccc3'),PLANT=tone('#8c908c'),CONCRETE=tone('#918d83'),RUST=tones(['#6d5a4a','#7c7a74','#59636a','#6b6f5f']),
 AWNING=tones(['#4e6a5b','#7a4a3c','#4c5f78','#8a7f63','#6c7a72','#93877a'])
// ---- Buildings whose date or look is known, by position: [x, y, half width of the group, year finished, {st,tint}].
const KNOWN=[
 [696,-720,14,1993.6,{st:'ribbon',tint:'#b0a69d'}],[731,-655,14,1993.6,{st:'ribbon',tint:'#b0a69d'}],[702,-930,14,2012.5,{st:'curtain',tint:'#8fb0b4'}],[542,-874,14,1997.7,{st:'curtain',tint:'#6b8b90'}],
 [1499,-250,14,1992.5,{st:'curtain',tint:'#b2a58f'}],[1271,-505,14,1981.3,{st:'curtain',tint:'#657a88'}],[1362,-380,14,1983.2,{st:'curtain',tint:'#8b7565'}],[1562,-342,14,1990.4,{st:'ribbon',tint:'#b9b3a7'}],[1798,-489,14,1997.5,{st:'curtain',tint:'#9aa6a8'}],
 [1713,382,14,2004.6,{st:'curtain',tint:'#8fa3a6'}],[2008,608,14,1991.2,{st:'curtain',tint:'#8c9aa0'}],[2262,493,14,1988.1,{st:'curtain',tint:'#5a707c'}],[2478,679,14,1999.4,{st:'curtain',tint:'#7a919e'}],[2841,486,14,1973.3,{st:'slab',tint:'#c3c1ba'}],
 [3166,461,14,1998.9,{st:'curtain',tint:'#a3b2ba'}],[3000,287,14,2003.8,{st:'curtain',tint:'#a9b8c0'}],[3301,654,14,1998.4,{st:'curtain',tint:'#5d7381'}],[2403,518,14,2024,{st:'curtain',tint:'#8ea7b2'}],[2394,767,14,1992.4,{st:'curtain',tint:'#6d7f8a'}],
 [4252,-1279,14,2010.9,{st:'curtain',tint:'#9bafb9'}],[4357,-1522,14,2008.6,{st:'curtain',tint:'#8aa0ad'}],[2774,-1725,14,2009.6,{st:'curtain',tint:'#7d8f98'}],[2431,-1633,14,2017.7,{st:'curtain',tint:'#93a7ab'}],[4745,-3126,14,2004.7,{st:'curtain',tint:'#7f959c'}],
 [-1122,-3470,14,2008.3,{st:'curtain',tint:'#8aa3ac'}],[-966,-3548,14,2018.5,{st:'curtain',tint:'#93a9b2'}],[1371,395,14,2025,{st:'curtain',tint:'#8ea3a8'}],[1270,329,14,1980.6,{st:'ribbon',tint:'#cbc7bb'}],
 // Leighton Hill; the football club, the infield and the Jockey Club beside the course; what the 1993 and 2008 views leave out
 [391,-620,14,2001.5,{st:'podium',tint:'#b9ab9b'}],[498,-452,14,1995.6,{st:'ribbon',tint:'#c9c7c0'}],[585,-479,14,1995.6,{st:'ribbon',tint:'#c9c7c0'}],[475,-345,45,1995.7,{}],[326,-272,50,2016.4,{}],[145,-457,14,1995.4,{st:'ribbon',tint:'#bdb9b0'}],[740,-210,14,1980.6,{st:'blank',tint:'#b7aea0'}],
 // the hut at the tram terminus; keepers' houses and a chapel in the old cemeteries beside the temple
 [-69,-153,4,1962.6,{st:'tonglau',tint:'#c4c1b6'}],[157,32,6,1908,{st:'villa',tint:'#c9c2b0',roof:'hip',top:24}],[167,42,6,1909,{st:'villa',tint:'#c4bba6',roof:'hip',top:26}],[178,-22,6,1896,{st:'villa',tint:'#c0b8a4',roof:'hip',top:7}],[159,-28,4,1898,{st:'villa',tint:'#c9c2b0',roof:'hip',top:7}],[173,-39,5,1902,{st:'villa',tint:'#c2b9a5',roof:'hip',top:5.6}],[193,-33,5,1899,{st:'villa',tint:'#bdb39c',roof:'hip',top:5.4}],
 // thirteen storeys on the hillside behind the hospital, not yet there in the photographs of the fifties
 [116,173,14,1966,{st:'slab'}],
 [411,-521,12,1997.6,{}],[-202,182,14,1999.4,{st:'luxury',tint:'#c6bfb4'}],[-75,266,14,2010.4,{st:'luxury',tint:'#b9b4aa'}],
 // Tung Shan Terrace in the 2008 panorama: a blue-grey block, a pink row with rounded balconies, a white terrace behind
 [-36,206,14,1996.2,{st:'luxury',tint:'#93a1ab',top:112}],[10,227,8,1979.4,{st:'luxury',tint:'#d8ccc7'}],[42,199,16,1971.6,{st:'slab',tint:'#d6cac4'}],[-47,434,5,1984.6,{st:'luxury',tint:'#aeb8b3'}],[-205,665,115,2015.4,{st:'luxury',tint:'#b5aea2'}],[-187,484,30,2012.6,{}],
 // Stubbs Road: Evergreen Villas, the towers on the site of the priory, the school
 [-222,343,14,1974.6,{st:'slab',tint:'#c6c7c2',how:villas}],[-195,354,14,1974.7,{st:'slab',tint:'#c6c7c2',how:villas}],[-170,366,14,1974.8,{st:'slab',tint:'#c6c7c2',how:villas}],[-145,375,14,1974.9,{st:'slab',tint:'#c6c7c2',how:villas}],[-42,449,14,1974.2,{st:'slab',tint:'#a98d80'}],
 [-355,380,3,1977.4,{st:'podium',tint:'#b9b5aa'}],[-356,390,52,1977.7,{st:'slab',tint:'#d0d0ca'}],[-531,426,14,1966.4,{}],[-390,488,14,1960.6,{}],[-349,518,14,1965.4,{}],[-14,368,26,1963.5,{st:'luxury',tint:'#d0d3cf'}],[-231,386,12,1974.9,{st:'slab',tint:'#c6c7c2'}],
 // The white pair of towers under Mount Nicholson, the Bank of China, and a tower off Shan Kwong Road that the photograph of 2008 does not show yet
 [-761,320,26,1984.5,{st:'tower',tint:'#d9d7cf'}],[2381,631,18,1989.4,{st:'curtain',tint:'#6a8798'}],[-286,59,8,2010.4,{st:'luxury',tint:'#bdb8ae'}]
]
const byPlace=(x,y)=>{for(const k of KNOWN)if(abs(k[0]-x)<k[2]&&abs(k[1]-y)<k[2])return k;return null}

// The field of view of the late 1950s photograph from the far side of the racecourse
const photographed=(x,y)=>{const a=atan2(y+308,x-46);return a>1.46&&a<2.18&&hypot(x-46,y+308)<1500}

// ---- What the evidence shows on plots that have changed since: [front from, front to, depth, storeys, storey height,
// style, colour, works begin, clearance begins, base or null for the ground, {how: function that adds what a plain wall lacks}].
// Fronts run left to right seen from outside. Positions were solved from the late 1950s photograph of the whole valley
// side. The houses next to the hospital belong to the module of its neighbours.
const STOOD=[
 // low white house between the road and the track; the view of about 1933 shows open turf there
 [-46.7,-167.2,-36.4,-160.9,7.8,2,3.75,'villa','#cfccc2',1936,1961,null,{roof:'hip',split:[[2.5,'villa'],[2.5,'villa'],[2.5,'villa'],[2.2,'villa'],[2.7,'villa']]}],
 // two-storey restaurant painted pink on the course side of the tram terminus, in colour pictures of about 1980; its years are an estimate
 [-37.7,-124.5,-45.7,-142.5,6.5,2,3.75,'ribbon','#c7abab',1973.9,1984.6,null,{how:eatery}],
 // white blocks along the slope behind Village Road
 [-231,75.3,-209.5,89.6,11.7,5,3.3,'slab','#cfcdc4',1954,1979.5,37.4],
 [-192,120,-160,136,12,10,3.2,'slab','#cfcdc5',1954.4,1978.4,null,{how:flats}],[-143.1,116.4,-128.2,122.7,11,5,3.5,'slab','#d1cfc8',1953.4,1982.2,null,{how:flats}],[-129.3,125.5,-113.6,131.5,11,5,3.3,'slab','#cfcdc6',1953.6,1982.2,36,{how:flats}],
 // Stubbs Road above the hospital, a white cluster stepping up the ridge, and two blocks on Mount Nicholson
 [-63.4,307,-44,309.8,11,4,3.2,'ribbon','#d0cec7',1949.2,1976,null],[-44,309.8,-24.3,312.6,12,4,3.3,'tonglau','#cfccc3',1950.2,1976,null],[-36.5,379,-7.3,382,13,7,3.2,'slab','#cfcdc6',1952.8,1976,null,{how:flats}],[-23.7,303,1.2,305,12,7,3.3,'slab','#d2d0c9',1952.2,1976,null,{how:flats}],[-.6,330,25,331,13,10,3.4,'composite','#d0cdc5',1953.3,1976,107,{how:flats}],
 [-73,533,-35,538,13,11,3.3,'ribbon','#cfcdc6',1954.4,1976,null],[-19,539,14,540.5,13,10,3.4,'slab','#cdcac2',1951.7,1976,null,{how:flats}],[14,540.5,48.5,541.6,14,9,3.4,'tonglau','#d2d0c9',1952.6,1976,null,{how:flats}],[42.4,491.6,69.8,491.2,11,5,3.6,'villa','#cfcbc0',1938,1976,null],[74.3,496,109.6,494,11,6,3.5,'slab','#d0cec6',1950.6,1976,null,{how:flats}],
 [-197,485,-161,495,12,3,3.4,'slab','#d0cec7',1949.6,2009.8,206],[-175,579,-138.4,588,12,6,3.2,'slab','#d0cec7',1951.8,2010.4,214],
 // St Albert's Priory on Rosary Hill, 1935
 [-366,312,-306,348,14,3,4.6,'villa','#d3d1ca',1933,1974.4,155,{how:priory}],
 // government quarters on Leighton Hill, cleared for the towers of 2002
 [318,-634,354,-633,11,8,3.2,'slab','#c4b592',1951.4,1997.4,null],[370,-631,408,-630,11,8,3.2,'slab','#c4b592',1951.6,1997.6,null],[318,-600,354,-599,11,8,3.2,'slab','#c2b391',1952,1997.5,null],[370,-597,408,-596,11,8,3.2,'slab','#c2b391',1952.2,1997.7,null]
]
// Wong Nai Chung village, cleared between 1923 and 1930, and the vegetable plots round it: [x, y, angle, rows, beds, year they go]
const VILLAGE=[-265,-60,-130,-95,-108,-60,-118,10,-190,25,-260,0]
const PLOTS=[[-228,-196,-14,3,15,1929],[-262,-168,-14,2,12,1926.5],[-300,-206,-14,3,12,1928],[-345,-176,-14,3,11,1930],[-196,-128,-14,2,13,1925.6],[-150,-118,-14,2,9,1927.2],[-388,-150,-14,3,10,1931],[-300,-128,-14,2,12,1927.6]]

export async function build(ctx){
 const {engine,city,height,detail=1,signs}=ctx,B=city.buildings,uYear=U(1922),uPace=U(0),uStep=U(0),W=site.LOT
 // ---- roads as a map of 2.5 m cells: 1 street, 2 service road, 4 path
 const CELL=2.5,NC=1600,ORG=-2000,map=new Uint8Array(NC*NC),road=(x,y)=>{const i=floor((x-ORG)/CELL),j=floor((y-ORG)/CELL);return i<0||j<0||i>=NC||j>=NC?0:map[j*NC+i]}
 for(const r of city.roads){
  if(r.level)continue;const p=r.pts,h=r.w/2+.4,bit=r.cls<3?1:r.cls===3?2:4
  for(let k=2;k<p.length;k+=2){
   const ax=p[k-2],ay=p[k-1],dx=p[k]-ax,dy=p[k+1]-ay,q=dx*dx+dy*dy||1,i0=max(0,floor((min(ax,ax+dx)-h-ORG)/CELL)),i1=min(NC-1,floor((max(ax,ax+dx)+h-ORG)/CELL)),j0=max(0,floor((min(ay,ay+dy)-h-ORG)/CELL)),j1=min(NC-1,floor((max(ay,ay+dy)+h-ORG)/CELL))
   for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x=ORG+(i+.5)*CELL-ax,y=ORG+(j+.5)*CELL-ay,t=sat((x*dx+y*dy)/q);if((x-dx*t)**2+(y-dy*t)**2<h*h)map[j*NC+i]|=bit}
  }
 }
 const facing=(ax,ay,bx,by)=>{const L=hypot(bx-ax,by-ay)||1,nx=(by-ay)/L,ny=(ax-bx)/L,x=(ax+bx)/2,y=(ay+by)/2;return ((road(x+nx*4,y+ny*4)|road(x+nx*7.5,y+ny*7.5)|road(x+nx*11,y+ny*11)|road(x+nx*15,y+ny*15))&1)>0}
 const clear=(r,bits=3)=>{for(let i=0;i<r.length;i+=2){const j=(i+2)%r.length;if(road(r[i],r[i+1])&bits||road((r[i]+r[j])/2,(r[i+1]+r[j+1])/2)&bits||site.inside(W,r[i],r[i+1]))return false}return true}
 const low=r=>{let z=1e9;for(let i=0;i<r.length;i+=2)z=min(z,height(r[i],r[i+1]));return z}
 const track=city.course.track[0],course=(x,y)=>inside(track,x,y)
 const meets=(a,b)=>{for(let k=0;k<a.length;k+=2){const j=(k+2)%a.length;if(inside(b,a[k],a[k+1])||inside(b,(a[k]+a[j])/2,(a[k+1]+a[j+1])/2))return true}for(let k=0;k<b.length;k+=2)if(inside(a,b[k],b[k+1]))return true;return false}

 // ---- zones. The film and the visitor move along this line; detail falls off with the distance from it.
 const LINE=[[0,0],[330,-200],[700,-270]],reach=(x,y)=>{let m=1e9;for(let i=0;i<2;i++){const [a,b]=LINE[i],[c,d]=LINE[i+1],dx=c-a,dy=d-b,t=sat(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy));m=min(m,hypot(x-a-dx*t,y-b-dy*t))}return m}
 const NEAR=mix(300,430,detail),zoneOf=(x,y)=>{const r=reach(x,y);return r<NEAR?0:r<1250?1:hypot(x,y)<3200?2:3}
 const chunks=new Map(),shellFor=(old,zone,x,y)=>{const n=old?[2,3,2,1][zone]:[4,5,5,3][zone],s=floor((atan2(y+60,x-40)/(2*PI)+.5)*n*.99999),key=old+'/'+zone+'/'+s;let c=chunks.get(key);if(!c)chunks.set(key,c={old,zone,walls:new Shell(true,zone>1),solid:new Shell(false)});return c}
 const list=[[],[]] // finished city | what was there before
 const add=(old,b)=>{b.H=b.top-b.base;b.box=b.box||boxOf(b.ring);b.zone=b.zone??zoneOf(b.box.cx,b.box.cy);if(b.gone-b.born<rise(b.top-b.foot)*.6)return null;list[old].push(b);return b}

 // ---- which tower stands on which podium
 const G=80,grid=new Map(),spread=(b,to)=>{const r=b.ring;let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(let k=0;k<r.length;k+=2){x0=min(x0,r[k]);x1=max(x1,r[k]);y0=min(y0,r[k+1]);y1=max(y1,r[k+1])}for(let u=floor(x0/G);u<=floor(x1/G);u++)for(let v=floor(y0/G);v<=floor(y1/G);v++){const c=u*4096+v;to.has(c)?to.get(c).push(b):to.set(c,[b])}},cellOf=(x,y)=>floor(x/G)*4096+floor(y/G)
 await breathe();B.forEach((b,i)=>spread({ring:b.ring,i},grid))
 const host=new Int32Array(B.length).fill(-1),tall=new Float32Array(B.length)
 B.forEach((b,i)=>{tall[i]=max(b.floors||round((b.top-b.base)/3.2),round((b.top-b.base)/4.4),1);if(!b.stacked)return;let best=1e9;for(const {i:j} of grid.get(cellOf(b.x,b.y))||[]){const h=B[j];if(j===i||h.top>b.base+3||h.base>=b.base-.5)continue;const d=b.base-h.top;if(d<best&&inside(h.ring,b.x,b.y)){best=d;host[i]=j}}})
 const rootOf=i=>{let g=0;while(host[i]>=0&&g++<8)i=host[i];return i}
 B.forEach((b,i)=>{const r=rootOf(i);if(r!==i)tall[r]=max(tall[r],(b.top-B[r].base)/3.3)})

 // ---- dates for the surveyed buildings
 const done=new Float32Array(B.length);await breathe();
 const dateOf=i=>{
  if(done[i])return done[i];const b=B[i],k=byPlace(b.x,b.y),r=rootOf(i);if(r!==i&&host[i]>=0&&!(k&&k[2]===14&&k[4].st!=='podium'))return done[i]=dateOf(r)+.35;if(k)return done[i]=k[3]
  const h=hash(i,1),kow=offshore(KOWLOON,b.x,b.y);let kind=b.kind;if(kind===6&&tall[i]>9)kind=2
  let y=eraOf(kind,tall[i],h)
  if(kow<0){if(b.top>74)y=max(y,1998+hash(i,2)*17)} // no tall buildings under the flight path before the airport moved in 1998
  else if(b.x>-1500&&b.y<4000){const o=offshore(SHORE31,b.x,b.y);if(o>0){if(kow<260&&b.x>2300)y=max(y,kow<120?1977+h*14:1986+h*16);else y=max(y,o>330?1987+h*14:1968+h*18)}}
  if(kow>0&&b.x>3300&&b.y<200)y=max(y,1998+h*14) // West Kowloon was sea until the 1990s
  const high=b.top-b.base;if(high>85)y=max(y,high>150?1980+h*9:1968+h*6) // nobody built so high before
  if(y<1959&&b.base>28&&photographed(b.x,b.y))y=1960+hash(i,8)*15 // not in the picture of the late 1950s, so not there yet
  if(course(b.x,b.y))y=max(y,1995.4+hash(i,9)*1.4) // the infield was laid out anew with the course
  return done[i]=y
 }
 // ---- look of a surveyed building
 const lookOf=(b,i,y,area)=>{
  const h=hash(i,3),q=hash(i,4),f=b.floors,H=b.top-b.base,ridge=b.base>58&&b.kind<2;let st,t
  if(b.kind===2){if(y<1971){st=h<.55?'composite':'ribbon';t=pick(FIFTIES,q)}else if(y<1989||h<.28){st='ribbon';t=pick(OFFICE,q)}else{st='curtain';t=pick(GLASS,q)}if(f<8&&y>1985&&h<.5){st='ribbon';t=pick(OFFICE,q)}}
  else if(b.kind===3){st=h<.6?'slab':'ribbon';t=pick(y<1975?FIFTIES:SEVENTIES,q)}
  else if(b.kind===4){st='slab';t=pick(SEVENTIES,q)}
  else if(b.kind===5){st=H>9?'ribbon':'blank';t=WHITE}
  else if(b.kind===6){st=H>7?'podium':'blank';t=pick(y<1985?SEVENTIES:NINETIES,q)}
  else if(f<=3){st=b.base>30?'villa':y<1962?'tonglau':'slab';t=pick(b.base>30?OLD:FIFTIES,q)}
  else if(y<1973){st=f<8&&h<.5?'tonglau':h<.62?'composite':h<.80?'ribbon':'slab';t=pick(FIFTIES,q)}
  else if(y<1990){st=ridge?h<.5?'luxury':'slab':area>520&&f>24?'estate':h<.25?'composite':h<.42?'ribbon':'tower';t=pick(SEVENTIES,q)}
  else{st=ridge||f>38||area>620&&h<.4?'luxury':area>560&&f>28&&h<.75?'estate':'tower';t=pick(y>2008?LATE:NINETIES,q)}
  return [ST[st],t]
 }
 const FLOOR=[3.3,3.7,3.05,3.05,2.85,3.05,3.35,3.8,3.95,3.9,4.6,3.6],floorsOf=(H,st)=>H/max(1,round(H/FLOOR[st]))

 // ---- the finished city
 // Drawn by hand further down, or (3630 to 3636) outlines on the top of Mount Nicholson where the photograph of 2008 shows woods
 const skip=new Set([2214,2215,2216,5435,5173,5170,5174,5176,4716,3630,3631,3632,3633,3634,3635,3636]),plots=[],recs=[]
 B.forEach((b,i)=>{
  if(b.stand||site.inside(W,b.x,b.y))return
  const y=dateOf(i),k=byPlace(b.x,b.y),root=rootOf(i)===i,area=areaOf(b.ring),top=k&&k[4].top||b.top,H=top-b.base;let [st,tint]=lookOf(b,i,y,area);if(k){if(k[4].st&&!(host[i]>=0&&k[4].st==='podium'))st=ST[k[4].st];if(k[4].tint&&!(host[i]>=0&&k[4].st==='podium'))tint=tone(k[4].tint)}
  else if(host[i]>=0&&H<14&&b.kind!==6)st=ST.blank
  const zone=zoneOf(b.x,b.y),box=boxOf(b.ring);let ring=b.ring,foot=b.foot;if((!b.stacked||host[i]<0&&foot-low(ring)<6)&&zone<2)foot=min(foot,low(ring)-.4)
  if(zone===3&&ring.length>8&&box.w*box.d*.66<area){const q=sqrt(area/(box.w*box.d));ring=rect(box.cx,box.cy,box.ux,box.uy,box.w*q,box.d*q)}
  const born=y-rise(top-foot)-(k?0:hash(i,5)*.4),rec={i,ring,box,foot,base:b.base,top,st,tint,fh:floorsOf(H,st),seed:hash(i,6),born,gone:NEVER,zone,kind:b.kind,floors:b.floors,area,stacked:b.stacked,year:y,look:k&&k[4].st,how:k&&k[4].how,roof:k&&k[4].roof,street:!b.stacked&&b.base<34&&(b.kind<3||b.kind===6)&&!(k&&k[4].st==='villa')}
  if(!skip.has(i)){add(0,rec);recs[i]=rec}
  if(root&&!b.stacked)plots.push(rec)
 })
 // A part starts on the finished roof of the one below it. The tallest keeps its date: the podium was there before, the rooms on the roof come
 // after. crowned: one more part is drawn on top by hand
 await breathe();const crowned=new Set([5172,6072,6073,6074,6076,6189]),chain=i=>{const c=[i];while(recs[host[i]]&&c.length<7)c.push(i=host[i]);return c},piled=[]
 recs.forEach((q,i)=>{const c=chain(i),r=c.at(-1),l=c.map(j=>recs[j]),m=l.reduce((m,q,k)=>q.top-q.foot>l[m].top-l[m].foot?k:m,0),fit=(k,d)=>{const late=l[k+1].born+rise(l[k+1].top-l[k+1].foot)-l[k].born-.1,q=d>0?l[k]:l[k+1];if(late>0){q.born+=late*d;q.year+=late*d}}
  for(let k=m;k<l.length-1;k++)fit(k,-1);for(let k=m-1;k>=0;k--)fit(k,1);piled[r]=max(piled[r]||0,c.length+(crowned.has(i)?1:0))})
 recs.forEach((q,i)=>{const c=chain(i);q.gone=NEVER+c.length-1+8*(piled[c.at(-1)]-1)})
 const crown=i=>{const c=chain(i);return {born:recs[i].year-.1,gone:NEVER+c.length+8*(piled[c.at(-1)]-1)}}

 // ---- what stood on the same plot before: [share of plots built over, first year, last year, storeys, kind]
 const town=(x,y,z,o22,o31,kow)=>{
  const d=hypot(x,y)
  if(kow<0){ // Kowloon: the tip and Yau Ma Tei first, the rest as the town spread north
   if(y>-2100&&x<3700)return [.72,1892,1934,3,'row'];if(y>-2950&&x>3300)return [.92,1888,1920,3,'row'];if(x>4200&&y>-3900)return [.9,1914,1936,3,'row'];if(y>-3700)return [.55,1902,1932,3,'row'];return d<5400?[.6,1922,1955,3,'row']:null
  }
  if(o22>0){if(o31>0)return null;return [.93,1929.6,1938.5,4,'row']} // land won from the harbour between 1921 and 1931
  const shore=-o22
  if(x>850&&x<1960&&shore<330&&z<16)return [.95,1886,1918,3,'row']
  if(x>370&&x<=1010&&y<-470&&y>-1270&&z<14)return [.78,1892,1928,3,'mixed']
  if(x>-290&&x<=370&&y<-1120&&y>-1640&&z<22)return [.74,1902,1936,3,'row']
  if(x>2330&&shore<620&&z<70)return [.96,1868,1912,4,'row']
  if(z<19&&x>-720&&x<60&&y>-340&&y<150)return [.88,1924.5,1935,3,'row'] // Happy Valley after the village was cleared
  if(z<15&&x>-60&&x<420&&y<=-300&&y>-520)return [.62,1910,1931,3,'row'] // the road along the east side of the course
  if(x>-1400&&x<660&&y<-1620&&z<26)return [.82,1930,1956,4,'row']
  if(z>16&&z<230&&d<1700)return [.34,1902,1939,2,'villa']
  if(z>16&&x>1500&&z<200)return [.42,1896,1936,2,'villa']
  return null
 }
 // Old lots on a plot that is one large building today: rows of houses with a lane behind them
 const lots=(b,fn)=>{
  const o=b.box;if(b.area<520||o.d<19){fn(b.ring,0);return}
  const rows=max(1,floor((o.d+3.5)/17)),D=(o.d-(rows-1)*3.5)/rows,cols=max(1,round(o.w/22)),w=o.w/cols;let n=0
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const u=(c+.5)*w-o.w/2,v=r*(D+3.5)+D/2-o.d/2,x=o.cx+o.ux*u-o.uy*v,y=o.cy+o.uy*u+o.ux*v,t=rect(x,y,o.ux,o.uy,w*.8,D*.8);let ok=true;for(let k=0;k<8;k+=2)if(!inside(b.ring,t[k],t[k+1]))ok=false;if(ok)fn(rect(x,y,o.ux,o.uy,w,D),++n)}
  if(!n&&b.area<2200)fn(b.ring,0)
 }
 const before=(p,id,final)=>{ // p: plot, final: year works begin on the building that stands there now
  const {cx:x,cy:y}=p.box,z=p.base,far=hypot(x,y),kow=offshore(KOWLOON,x,y),o22=offshore(SHORE22,x,y),o31=offshore(SHORE31,x,y),simple=far>1700,h=k=>hash(id,k)
  if(far>5400||x>-470&&x<150&&y>100&&y<780||x>300&&x<520&&y>-665&&y<-565||course(x,y)||p.kind>4&&far<900)return // the slope behind the hospital and Leighton Hill are placed by hand; the course belongs to the horses
  let end=final;const t=town(x,y,z,o22,o31,kow),reclaimed=kow>0&&o31>0
  // post-war blocks of five to ten storeys, where the present building came late
  if(final>1979&&!reclaimed&&(h(11)<(kow<0?.8:t?.62:.3))&&z<90){
   const s=1955+h(12)*13+(z>14&&photographed(x,y)?4.5:0),fl=kow<0?6+floor(h(13)*7):t&&t[4]==='villa'?3+floor(h(13)*4):5+floor(h(13)*5),r=simple&&p.ring.length>8?rect(p.box.cx,p.box.cy,p.box.ux,p.box.uy,p.box.w*.92,p.box.d*.92):p.ring,st=ST[fl<7?'tonglau':h(14)<.5?'composite':h(14)<.7?'ribbon':'slab'],fh=3.1,top=z+fl*fh+.4
   const go=end-fall(top-p.foot)-.1;if(go-s>9&&!(p.area>5200)){add(1,{ring:r,foot:p.foot,base:z,top,st,tint:pick(FIFTIES,h(15)),fh,seed:h(16),born:s-rise(top-p.foot),gone:go,zone:p.zone,kind:1,floors:fl,area:p.area,street:z<34,year:s,roof:'flat'});end=s-rise(top-p.foot)}
  }
  if(!t||h(21)>t[0]||z>14&&photographed(x,y))return
  const s0=t[1]+(t[2]-t[1])*h(22);if(end-s0<9)return
  if(t[4]==='villa'){
   const w=12+h(23)*6,d=9.5+h(24)*3,a=h(25)<.7?0:.6,ux=p.box.ux*cos(a)-p.box.uy*sin(a),uy=p.box.uy*cos(a)+p.box.ux*sin(a),r=rect(x,y,ux,uy,w,d);if(far<1900&&!clear(r))return
   let hi=-1e9;for(let k=0;k<8;k+=2)hi=max(hi,height(r[k],r[k+1]));if(hi-low(r)>4.2)return;const ft=min(p.foot,low(r)-.4),fl=h(26)<.25?3:2,fh=3.9,top=hi+.5+fl*fh
   add(1,{ring:r,foot:ft,base:hi+.5,top,st:ST.villa,tint:pick(OLD,h(27)),fh,seed:h(28)*.8,born:s0-rise(top-ft),gone:end-fall(top-ft)-.1,zone:p.zone,kind:1,floors:fl,area:w*d,year:s0,roof:'hip'});return
  }
  const one=(ring,n)=>{
   const k=n*31,g=hash(id,30+k),box=n?null:p.box,dep=n?0:p.box.d,godown=t[4]==='mixed'&&n&&g<.4&&s0<1915,fl=godown?1:max(2,t[3]+(hash(id,31+k)<.22?1:0)-(hash(id,32+k)<.12?1:0)),fh=godown?7:3.7+hash(id,33+k)*.4,r=simple&&!n&&ring.length>8?rect(p.box.cx,p.box.cy,p.box.ux,p.box.uy,p.box.w*.94,p.box.d*.94):ring
   const zb=n&&far<1700?max(z,low(r)):z,ft=min(p.foot,far<360?low(r)-.4:p.foot),top=zb+fl*fh+.3
   add(1,{ring:r,box:box||undefined,foot:ft,base:zb,top,st:ST[godown?'blank':s0>1945?'tonglau':hash(id,34+k)<.62?'verandah':'tonglau'],tint:pick(OLD,hash(id,35+(k>>1))),fh,seed:hash(id,36+k)*.85,born:s0-rise(top-ft)+hash(id,37+k)*1.4,gone:end-fall(top-ft)-.1-hash(id,38+k)*.5,zone:p.zone,kind:1,floors:fl,area:p.area/(n?3:1),street:!godown,year:s0,roof:godown?'gable':s0<1925&&dep<17&&r.length<11&&hash(id,39+k)<.85?'gable':'flat'})
  }
  if(simple)one(p.ring,0);else lots(p,one)
 }
 // ---- buildings placed by hand from the photographs; whatever stands on their ground today came after them
 const stood=STOOD.map((s,i)=>{
  const [a,b,c,d,dep,fl,fh,st,col,y0,y1,z,o={}]=s,f=front([a,b],[c,d]),whole=behind(f,dep),lo=low(whole),base=z??max(height(a,b),height(c,d))+.15,top=base+fl*fh+.2,ring=whole
  return {ring,whole,foot:min(lo,base)-.5,base,top,st:ST[st],tint:tone(col),fh,seed:hash(9000+i,1)*.5,born:y0,gone:y1,zone:min(1,zoneOf((a+c)/2,(b+d)/2)),kind:1,floors:fl,area:areaOf(ring),street:base<9&&st!=='villa',year:y0,roof:o.roof||'flat',how:o.how,split:o.split,f,dep}
 }),taken=new Set()
 for(const s of stood){
  const c=fall(s.top-s.foot)+.15,on=list[0].filter(b=>b.zone<2&&abs(b.box.cx-s.f.a[0])<130&&abs(b.box.cy-s.f.a[1])<130&&meets(s.whole,b.ring))
  for(const b of on){taken.add(b.i);if(b.born>1959.5)s.gone=min(s.gone,b.born-c)}
  for(const b of on)if(b.born<s.gone+c)b.born=s.gone+c
 }
 stood.forEach(s=>add(1,s))
 for(const p of plots)if(!taken.has(p.i)){await breathe();before(p,p.i,p.born)}
 await breathe();village(list[1],{add,clear,low,height,road,detail,course,yards:Object.values(blocks.blocks).map(b=>b[4].flat()).filter(r=>hypot(r[0]+150,r[1]+30)<170)})

 // ---- landmarks that the survey shows as plain blocks
 const special=(old,b,draw)=>{b.draw=draw;b.box=b.box||{cx:b.x,cy:b.y,ux:1,uy:0,w:10,d:10};b.H=b.top-b.base;b.zone=max(1,b.zone??zoneOf(b.box.cx,b.box.cy));list[old].push(b);return b}
 await breathe();landmarks({B,height,special,blocks:blocks.blocks,recs,crown})

 // ---- write everything, in the order the draw range needs: the finished city by the year works begin, the old town by the year it goes
 list[0].sort((a,b)=>a.born-b.born);list[1].sort((a,b)=>b.gone+fall(b.top-b.foot)-a.gone-fall(a.top-a.foot))
 const boards=new Boards(signs,detail),dress=new Dress({detail,boards})
 for(const old of [0,1])for(const b of list[old]){await breathe();
  const c=shellFor(old,b.zone,b.box.cx,b.box.cy),w=c.walls,s=c.solid
  if(b.draw)b.draw(w,b,s);else{walls(w,b,facing);dress.do(w,s,b,old);boards.dress(b,old)}
  const key=old?b.gone+fall(b.top-b.foot):b.born;w.mark(key);s.mark(key)
 }
 // ---- meshes
 // Fewer windows are lit in a town than on a ward: some four in ten in the early evening, and fewer still before the war.
 const uLit=U(0),near=facadeMaterial(engine,{name:'city near',over:NEAR_WALL,...WALLS,trace:TRACE,uniforms:{uYear,uPace,uStep,uLit}}),far=engine.material({name:'city far',...WALLS,surface:FAR_WALL,trace:TRACE,uniforms:{uYear,uPace,uStep,uLit}})
 const solid=engine.material({name:'city relief',attributes:LIFE,vertex:GROW,varyings:MOVED+'in float vNet,vAge;',surface:'void surface(inout Surf s){gAge=.08+.92*smoothstep(0.,36.,vAge);tableSurface(s,vM,vUv,vP,vTint.rgb*vTint.rgb);}',trace:TRACE,uniforms:{uYear,uPace,uStep}})
 const parts=[];let tris=0
 const put=(sh,mat,c,o)=>{if(!sh.i)return;const when=Float64Array.from(sh.when),upto=Uint32Array.from(sh.upto),m=sh.mesh(`city ${c.old?'old':'new'} ${c.zone}`);m.renderOrder=c.zone>1?2:c.zone;m.matrixAutoUpdate=false;engine.add(m,mat,o);parts.push({m,when,upto,old:c.old,n:-1});tris+=m.geometry.index.count/3}
 for(const c of chunks.values()){await breathe();const cast=c.zone<2;put(c.walls,c.zone?far:near,c,{cast,probe:c.zone<3});put(c.solid,solid,c,{cast,probe:false})}
 await breathe();const board=boards.build(engine,{uYear,uPace,uStep}),lampset=beacons(engine,{uYear,uPace,uStep},list[0]);if(board)tris+=board.tris;tris+=lampset.tris
 // How much of a chunk is needed in a given year (both lists are sorted for this)
 const need=(p,y)=>{const a=p.when;let lo=0,hi=a.length;while(lo<hi){const m=(lo+hi)>>1;if(p.old?a[m]>y:a[m]<y)lo=m+1;else hi=m}return lo?p.upto[lo-1]:0}
 const count=y=>{let n=0;for(const p of parts)n+=need(p,y)/3;return round(n)}
 // Highest roof over a point in a given year, for cameras and for anyone who must not stand inside a house.
 await breathe();const roofs=new Map();for(const old of [0,1])for(const b of list[old])if(!b.draw&&b.zone<2)spread(b,roofs)
 // The arcaded building on the later temple plot, the white corner houses and the upper row of Fung Fai Terrace are drawn by other parts: trees have to keep clear of them too.
 // Of that terrace the whole platform is closed to plants (roof 0), but only the houses on it stand in anybody's way: its street stays open to whoever walks there.
 for(const [ring,born,gone,top] of [[[78,-50,112.7,-50.3,113,-44,78.3,-43.6],1929.7,1952.7,10.6],[[-43.7,-85.7,-36.4,-72,-50,-64.4,-58,-79.5],1880,1945.9,14],[[-64.1,25.1,-38.4,47.2,-97,112.5,-122.1,90.8],1926,NEVER,0],[[-60.1,27.6,-44,41.8,-100.1,109.6,-117.2,95],1926,NEVER,32.4]])spread({ring,born,gone,top,foot:top},roofs)
 const top=(x,y,year)=>{let z=-99;for(const b of roofs.get(cellOf(x,y))||[])if(year>b.born&&year<b.gone+fall(b.top-b.foot)&&b.top>z&&inside(b.ring,x,y))z=b.top;return z}
 let drawn=null;engine.hooks.push(()=>{const y=uYear.value;uStep.value=drawn===null?0:y-drawn;drawn=y}) // for every picture anew: a paused film draws many of one moment, and in those nothing moves
 return {name:'city',tris:round(tris),lights:[],anchors:{},top,count,parts,uYear,buildings:list[0].length,before:list[1].length,
  update(s){const y=s.year,late=uPace.value=s.pace||0;uYear.value=y;uLit.value=engine.state.lit*mix(.5,.74,sat((y-1945)/25));for(const p of parts){const n=need(p,p.old?y-max(0,late)*.35:y-min(0,late));if(n!==p.n){p.n=n;p.m.visible=n>0;p.m.geometry.setDrawRange(0,n)}}
   board?.update(y,s);lampset.update(y,s)}}
}

// The village on the valley floor: rows of low tiled houses, with vegetable beds between them and the racecourse
// yards: plots beside the hospital, built over from 1928; a villa and a row on two of them came sooner.
function village(old,{add,clear,low,height,road,course,detail,yards}){
 const taken=(r,x,y)=>hypot(x+113.5,y+25)<13?1900:yards.some(q=>inside(q,x,y)||[0,2,4,6].some(i=>inside(q,r[i],r[i+1])))?x>-122&&y<-20?1923.8:1928.2:NEVER
 const later=old.filter(b=>b.zone===0&&b.gone>1923&&b.born>1905).map(b=>({y:b.born,b,r:about(b.ring,b.box.cx,b.box.cy,1.2)})),due=(x,y,d)=>{let t=NEVER;for(const o of later)if(abs(o.b.box.cx-x)<40&&abs(o.b.box.cy-y)<40&&(inside(o.r,x,y)||inside(o.r,x+d,y)||inside(o.r,x-d,y)||inside(o.r,x,y+d)||inside(o.r,x,y-d)))t=min(t,o.y);return t}
 const ux=.9685,uy=-.249;let n=0
 for(let j=-9;j<10;j++)for(let i=-20;i<21;i++){
  const u=i*4.7+floor((i+30)/6)*3,v=j*14.2,x=-190+ux*u-uy*v,y=-32+uy*u+ux*v,r=rect(x,y,ux,uy,4.7,9.2);if(!inside(VILLAGE,x,y)||!inside(VILLAGE,r[0],r[1])||!inside(VILLAGE,r[4],r[5])||!clear(r,3)||hash(700+j,i)<.07)continue
  const k=n++,y1=min(due(x,y,5)-.7,taken(r,x,y),k%5===2&&k<185?1923.62:1924.5+hash(k,701)*5.5),lo=low(r),z=max(height(r[0],r[1]),height(r[4],r[5]))+.15,top=z+3.1+hash(k,702)*.5;if(y1<1922.4)continue
  add(1,{ring:r,box:{cx:x,cy:y,ux,uy,w:4.7,d:9.2},foot:lo-.4,base:z,top,st:ST.blank,tint:pick(HUT,hash(k,703)),fh:3.2,seed:hash(k,704)*.8,born:1880,gone:y1,zone:0,kind:1,floors:1,area:43,year:1880,roof:'gable',hut:true})
 }
 for(const [x0,y0,deg,rows,beds,y1] of PLOTS){
  const a=deg*PI/180,cx=cos(a),cy=sin(a),W=beds*1.9,D=rows*12.4,z=height(x0,y0)
  old.push({ring:rect(x0,y0,cx,cy,W,D),box:{cx:x0,cy:y0,ux:cx,uy:cy,w:W,d:D},foot:z-6,base:z,top:z+9,born:1880,gone:y1,zone:0,draw(w,b,s){
   s.life(b.born,b.gone,b.foot,b.top)
   for(let j=0;j<rows;j++)for(let i=0;i<beds;i+=detail<.5?2:1){
    const u=(i+.5)*1.9-W/2,v=(j+.5)*12.4-D/2,x=x0+cx*u-cy*v,y=y0+cy*u+cx*v,h=hash(j*40+i,round(x0));if(road(x,y)&3||road(x-cy*5,y+cx*5)&3||road(x+cy*5,y-cx*5)&3||course(x,y)||due(x,y,4)<y1)continue
    const g=height(x,y),soil=h<.22;s.paint(pick(soil?SOIL:GREENS,hash(i,j+round(y0))),soil?MAT.ground:MAT.turf);s.box(x,y,cx,cy,detail<.5?2.6:1.35,11.2,g-.35,g+(soil?.12:.2+h*.18))
   }
  }})
 }
}
const HUT=tones(['#a9a496','#b8b2a2','#99958a','#c4bfb0','#a39a88']),GREENS=tones(['#4f5c33','#5b6a3b','#46542f','#66703f']),SOIL=tones(['#6d5d47','#7a6950'])

// Walls and roof of one plain building
function walls(m,b,facing){
 const r=b.ring,n=r.length,H=b.top-b.base,street=b.street?1:0;m.life(b.born,b.gone,b.foot,b.top);m.b[1]=round((.35+.6*hash(round(b.box.cx*3),round(b.box.cy*3)))*255);m.b[2]=0;b.front=[]
 for(let i=0;i<n;i+=2){
  const j=(i+2)%n,L=hypot(r[j]-r[i],r[j+1]-r[i+1]);if(L<.15)continue;m.b[3]=street
  if(b.split&&!i){const f=front([r[0],r[1]],[r[2],r[3]]);let t=0;m.b[0]=0;for(const [l,st] of b.split){const e=min(L,t+l);if(e<=t)break;m.paint(b.tint,ST[st]);m.size(e-t,H,b.fh,b.seed);m.side(...f.p(t),...f.p(e),m.foot,m.top,b.base);t=e}continue}
  const shop=street&&L>2.4&&b.zone<3&&facing(r[i],r[i+1],r[j],r[j+1]);if(shop)b.front.push(i)
  m.paint(b.tint,L<1.8&&b.st!==ST.curtain?ST.blank:b.st);m.size(L,H,b.fh,b.seed);m.b[0]=shop?b.st===ST.podium||b.kind===2&&b.area>700?2:1:0
  m.side(r[i],r[i+1],r[j],r[j+1],m.foot,m.top,b.base)
 }
 if(b.roof==='gable'||b.roof==='hip')return
 m.paint(b.tint,b.st);m.size(1,H,b.fh,b.seed);m.b[0]=0;m.b[3]=0;m.flat(r,m.top)
}

// ---- Relief: what a flat wall cannot give
class Dress{
 constructor(o){Object.assign(this,o)}
 do(w,s,b,old){
  if(b.zone>2||b.zone===2&&b.roof!=='gable'&&b.roof!=='hip'&&(old||b.H<60||b.stacked&&b.H<30))return
  const id=round(b.box.cx*7+b.box.cy*13),h=k=>hash(id,k)
  if(b.zone===2&&!b.roof){this.cap(w,b,h);return}
  s.life(b.born,b.gone,b.foot,b.top)
  if(b.roof==='hip'||b.roof==='gable'){this.pitched(s,b,h);return}
  if(b.how)b.how(w,s,b,this)
  if(b.zone===1&&!b.how){this.cap(w,b,h);return}
  if(b.zone>1)return
  this.roof(s,b,h,old);if(b.front.length)this.street(s,b,h)
  if(b.kind===0&&!old&&!b.how)b.st===ST.tower||b.st===ST.estate?this.bays(w,b,h):b.st===ST.luxury||b.look?this.balconies(s,b,h):0
 }
 // Place a box on the roof by its position along the long and the short side; false if it would overhang
 on(s,b,u,v,w,d,z0,z1){
  const o=b.box,x=o.cx+o.ux*o.w*u-o.uy*o.d*v,y=o.cy+o.uy*o.w*u+o.ux*o.d*v,r=rect(x,y,o.ux,o.uy,w+.6,d+.6);for(let k=0;k<8;k+=2)if(!inside(b.ring,r[k],r[k+1]))return false
  s.box(x,y,o.ux,o.uy,w,d,z0,z1);return true
 }
 // One plain head for buildings in the middle distance, drawn with the walls
 cap(w,b,h){
  if(b.area<70||b.st===ST.blank)return;const o=b.box,big=b.H>40;w.life(b.born,b.gone,b.foot,b.top);w.paint(b.tint,ST.blank,.94);w.size(1,3,3,b.seed);w.b[0]=w.b[3]=0
  const W=min(o.w*.45,big?11:3.6),D=min(o.d*.5,big?8:3.4),k=big?3+h(41)*3.5:2.4;if(this.on(w,b,(h(42)-.5)*.3,(h(43)-.5)*.2,W,D,w.top,w.top+k)&&big&&h(44)<.6)this.on(w,b,(h(42)-.5)*.3,(h(43)-.5)*.2,W*.5,D*.55,w.top+k,w.top+k+2.4)
 }
 pitched(s,b,h){
  const o=b.box,hip=b.roof==='hip',rise=min(o.d*(b.hut?.2:.26),3.4);s.paint(pick(TILE,h(45)),MAT.rooftile);s.pitch(o.cx,o.cy,o.ux,o.uy,o.w,o.d,s.top,rise,hip?min(o.d/2,o.w/2-.6):0,b.hut?.3:.55)
  if(b.zone<1){s.paint(pick(TILE,h(45)),MAT.stucco,1.35);s.box(o.cx,o.cy,o.ux,o.uy,hip?max(.4,o.w-min(o.d,o.w-1.2)):o.w+1,.3,s.top+rise-.12,s.top+rise+.13)} // mortared ridge
  if(!hip){s.paint(b.tint,MAT.limewash,.96);const g=(q)=>{const x=o.cx+o.ux*o.w/2*q,y=o.cy+o.uy*o.w/2*q,a=[x-o.uy*o.d/2*-q,y+o.ux*o.d/2*-q,s.top],c=[x-o.uy*o.d/2*q,y+o.ux*o.d/2*q,s.top];s.face([a,c,[x,y,s.top+rise]])};g(1);g(-1)} // gable ends
  if(b.hut){const f=front([b.ring[0],b.ring[1]],[b.ring[2],b.ring[3]]);s.paint(tone('#3a322b'),MAT.timber);s.face([f.q(1.7,.03,b.base),f.q(2.8,.03,b.base),f.q(2.8,.03,b.base+2),f.q(1.7,.03,b.base+2)]);return}
  if(hip&&b.zone<2){s.paint(b.tint,MAT.stucco,.9);for(const u of h(46)<.5?[-.22,.22]:[.2])this.on(s,b,u,.02,1.1,.8,s.top+1,s.top+rise+1.2)}
 }
 roof(s,b,h,old){
  const o=b.box,z=s.top,glass=b.st===ST.curtain,young=b.year>1972,early=b.year<1946,wall=glass?PLANT:b.tint,plain=glass?MAT.panel:early?MAT.limewash:MAT.paintwall
  if(b.area>24){s.paint(wall,plain,1.02);s.parapet(b.ring,z,glass?1.6:young?1.15:.95,.2)}
  if(b.area<45)return;const near=hypot(o.cx,o.cy)<330;if(near&&this.detail>.5&&!glass)this.clutter(s,b,h,z,old)
  const put=(u,v,w,d,a,c,t,m)=>{s.paint(t,m);const ok=this.on(s,b,u,v,w,d,z+a,z+c);if(ok&&near&&w>1.9&&m!==MAT.panel){s.paint(t,m,1.06);const x=o.cx+o.ux*o.w*u-o.uy*o.d*v,y=o.cy+o.uy*o.w*u+o.ux*o.d*v;s.box(x,y,o.ux,o.uy,w+.44,d+.44,z+c,z+c+.15,true)}return ok}
  if(b.kind===2&&b.H>40||glass){const w=o.w*(.42+h(51)*.2),d=o.d*(.4+h(52)*.2),k=3.4+h(53)*3;put(0,0,w,d,0,k,PLANT,MAT.panel);put(.1-h(54)*.2,0,w*.4,d*.5,k,k+2.6,CONCRETE,MAT.concrete);for(let i=0;i<4;i++)put(-.36+i*.24,.38,2.2,2.2,.3,2.6,PLANT,MAT.steel);return}
  if(b.H>38){ // lift tower, tank room and the plant beside them
   const w=min(9,o.w*.42),d=min(7.5,o.d*.45),k=3.6+h(51)*1.6;if(put(0,0,w,d,0,k,b.tint,plain)){put(-.02,0,w*.52,d*.62,k,k+2.7,b.tint,plain);put(.0,.0,1.6,1.6,k+2.7,k+4.1,PLANT,MAT.paintwall)}
   put(-.32,.1,2.6,3.4,0,2.5,CONCRETE,MAT.paintwall);put(.33,-.1,2.6,3.2,0,2.5,CONCRETE,MAT.paintwall);this.mast(s,b,h,z+k);return
  }
  if(b.area>1400&&!old){for(let i=0;i<9;i++){const u=(i%3-1)*.3+(h(110+i)-.5)*.12,v=(floor(i/3)-1)*.28+(h(120+i)-.5)*.1,k=h(130+i);if(k<.72)put(u,v,3+h(140+i)*7,2+h(150+i)*3.4,0,1.2+k*2.4,k<.3?CONCRETE:PLANT,k<.3?MAT.concrete:MAT.panel)}return}
  // stair heads at regular steps, tanks on them, and the sheds that grew on old roofs
  const n=max(1,min(5,round(o.w/(old?10:14))))
  for(let i=0;i<n;i++){const u=(i+.5)/n-.5,v=.12+h(60+i)*.1;if(put(u,v,early?2.1:2.7,min(early?2.8:4.4,o.d*.45),0,early?2.2:2.5,b.tint,plain)&&!early&&h(65+i)<.75)put(u,v+.02,1.5,1.5,2.5,3.7,PLANT,MAT.concrete)}
  if(b.year>1938&&b.year<1974&&this.detail>.5&&!b.how)for(let i=0;i<4;i++)if(h(70+i)<.5)(near?(u,v,w,d,a,c,t)=>this.shed(s,b,u,v,w,d,z,h(94+i)<.5?t:pick(AWNING,h(100+i)),pick(RUST,h(104+i))):put)(-.4+i*.27,-.22+h(74+i)*.12,2.4+h(78+i)*2.4,2.6+h(82+i),0,2.1+h(86+i)*.5,pick(RUST,h(90+i)),h(94+i)<.5?MAT.steel:MAT.paint)
  if(b.year>1955)this.mast(s,b,h,z)
 }
 // What the visitor sees from above on the nearer roofs: slabs over the stair heads, rows of air conditioners, cable ducts, vents, sheds under sloping sheets
 clutter(s,b,h,z,old){
  const o=b.box,R=k=>h(160+k),put=(u,v,w,d,a,c,t,m,k)=>{s.paint(t,m,k);return this.on(s,b,u,v,w,d,z+a,z+c)},late=b.year>1964,n=late?2+floor(R(0)*3)+(b.area>420?3:0):0,u0=(R(1)-.5)*.5,v0=(R(2)<.5?-1:1)*(.2+R(3)*.14)
  for(let i=0;i<n;i++)put(u0+(i-n/2)*1.3/o.w,v0,.98,.76,.1,R(4)<.5?1.25:.85,WHITE,MAT.panel,.92+.12*R(10+i));if(n>2)put(u0,v0+1/o.d,n*1.3,.34,.12,.26,PLANT,MAT.steel,.9)
  for(let i=0;i<2+floor(R(5)*2.6);i++)put(R(20+i)*.84-.42,R(25+i)*.8-.4,.42,.42,0,.7+R(30+i)*.5,CONCRETE,MAT.concrete,.85+R(33+i)*.25)
  if(b.year>1938&&(old||b.year<1982)&&R(6)<.7){this.shed(s,b,R(40)*.7-.35,-.3+R(41)*.12,2.6+R(7)*2.6,2.2+R(8),z,pick(AWNING,R(43)),pick(RUST,R(42)))}
 }
 // Kitchen or store on a flat roof: thin walls with a door and a window under a sheet of iron that slopes to the front
 shed(s,b,u,v,w,d,z,wall,iron){
  const o=b.box,x=o.cx+o.ux*o.w*u-o.uy*o.d*v,y=o.cy+o.uy*o.w*u+o.ux*o.d*v,P=(a,e,q)=>[x+o.ux*a-o.uy*e,y+o.uy*a+o.ux*e,z+q],A=w/2,D=d/2,hole=(a,e,l,h)=>s.face([P(a,-D-.02,l),P(e,-D-.02,l),P(e,-D-.02,h),P(a,-D-.02,h)])
  s.paint(wall,MAT.paint);if(!this.on(s,b,u,v,w,d,z,z+2.05))return;s.face([P(-A,D,2.02),P(-A,-D,2.02),P(-A,D,2.42)]);s.face([P(A,-D,2.02),P(A,D,2.02),P(A,D,2.42)]);s.face([P(A,D,2.02),P(-A,D,2.02),P(-A,D,2.42),P(A,D,2.42)])
  s.paint(tone('#2c2a27'),MAT.paint);hole(-A+.3,-A+1.05,.04,1.88);if(w>2.8)hole(A-1.5,A-.4,.95,1.6)
  s.paint(iron,MAT.iron,1.2);const q=[P(-A-.25,-D-.35,2.0),P(A+.25,-D-.35,2.0),P(A+.25,D+.25,2.5),P(-A-.25,D+.25,2.5)];s.face(q);s.face([q[3],q[2],q[1],q[0]].map(p=>[p[0],p[1],p[2]-.03]))
 }
 mast(s,b,h,z){if(this.detail<.5||h(97)<.45)return;s.paint(PLANT,MAT.steel);const o=b.box,u=(h(98)-.5)*.6,x=o.cx+o.ux*o.w*u,y=o.cy+o.uy*o.w*u;if(inside(b.ring,x,y))s.box(x,y,1,0,.09,.09,z,z+3.5+h(99)*3)}
 // Projecting windows of the towers built from the late 1970s on, one stack per flat, where the outline of the house shows them
 bays(w,b,h){
  if(this.detail<.55||b.H<26||b.year<1977||hypot(b.box.cx,b.box.cy)>330)return;const r=b.ring,n=r.length;w.life(b.born,b.gone,b.foot,b.top);const z0=b.base+(b.stacked?0:b.fh)+.35,z1=b.top-.5
  for(let i=0;i<n;i+=2){
   const j=(i+2)%n,L=hypot(r[j]-r[i],r[j+1]-r[i+1]);if(L<4.4)continue;const f=front([r[i],r[i+1]],[r[j],r[j+1]]),A=STYLES[Object.keys(STYLES)[b.st]][0][0],k=max(1,floor(L/A+.4)),bay=L/k,wd=min(2.25,bay-.55),out=.55
   for(let q=0;q<k;q++){if(hash(i+q*7,round(b.seed*999))<.34)continue;const c=(q+.5)*bay,a=f.p(c-wd/2),e=f.p(c+wd/2),A=f.p(c-wd/2,out),E=f.p(c+wd/2,out),t=[...a,...A,...E,...e]
    w.b[0]=0;w.b[3]=0;w.paint(b.tint,b.st);w.size(wd,b.H,b.fh,b.seed);w.side(...A,...E,z0,z1,b.base);w.paint(b.tint,ST.blank);w.size(out,b.H,b.fh,b.seed);w.side(...a,...A,z0,z1,b.base);w.side(...E,...e,z0,z1,b.base);w.flat(t,z1);w.flat(t,z0,-1)}
  }
 }
 // Balconies floor by floor on the sides that look over the valley
 balconies(s,b,h){
  if(this.detail<.6||hypot(b.box.cx,b.box.cy)>620)return;const r=b.ring,n=r.length,fl=round(b.H/b.fh),away=hypot(b.box.cx,b.box.cy)>330;s.paint(b.tint,MAT.paintwall,1.06)
  for(let i=0;i<n;i+=2){
   const j=(i+2)%n,L=hypot(r[j]-r[i],r[j+1]-r[i+1]);if(L<6)continue;const f=front([r[i],r[i+1]],[r[j],r[j+1]]),m=f.p(L/2);if(f.uy*(40-m[0])-f.ux*(-160-m[1])<0)continue
   const k=max(1,round(L/7.4)),bay=L/k;for(let q=0;q<k;q++)for(let e=1;e<fl;e++)s.tray(f,(q+.13)*bay,(q+.87)*bay,1.25,b.base+e*b.fh,1,away)
  }
 }
 // Street level: canopies and awnings over the pavement
 street(s,b,h){
  const r=b.ring,n=r.length
  for(const i of b.front){
   const j=(i+2)%n,L=hypot(r[j]-r[i],r[j+1]-r[i+1]);if(L<4)continue;const f=front([r[i],r[i+1]],[r[j],r[j+1]]),z=b.base+b.fh
   if(b.year>1948){s.paint(CONCRETE,MAT.concrete,1.05);s.bar(f,.15,L-.15,0,b.st===ST.podium||b.kind===2?2.1:1.1,z-.5,z-.28,true)}
   if(b.kind!==2&&b.year>1935&&this.detail>.5)for(let q=0;q*4.2+3.4<L;q++)if(hash(q+i,round(b.seed*777))<.5){
    const c=q*4.2+2.1,o=1.7,e=.05,a=c-1.6,d=c+1.6;s.paint(pick(AWNING,hash(q,round(b.seed*555))),MAT.cloth)
    s.face([f.q(a,o,z-1.25),f.q(d,o,z-1.25),f.q(d,e,z-.6),f.q(a,e,z-.6)]);s.face([f.q(a,o,z-1.55),f.q(d,o,z-1.55),f.q(d,o,z-1.25),f.q(a,o,z-1.25)]);s.face([f.q(d,e,z-.62),f.q(d,o,z-1.27),f.q(a,o,z-1.27),f.q(a,e,z-.62)])
   }
  }
 }
}

// ---- What the photographs show of single buildings
function flats(w,s,b){ // flats of the 1950s on the hillside: stacks of balconies and a thin flat roof
 const f=b.f,n=max(1,round(f.L/8.5)),W=f.L/n;s.paint(b.tint,MAT.paintwall,1.05);for(let i=0;i<n;i++)for(let k=1;k<b.floors;k++)s.tray(f,i*W+(i&1?.6:W-4.2),i*W+(i&1?4.2:W-.6),1.3,b.base+k*b.fh,.95)
 s.bar(f,-.2,f.L+.2,-b.dep-.2,.45,s.top-.1,s.top+.12,true)
}
function eatery(w,s,b){ // canopy over the footway, a dark board above it, a stair house and tanks on the roof
 const f=b.f,L=f.L,z=b.base;s.paint(tone('#d6cdc3'),MAT.paintwall);s.bar(f,-.1,L+.1,0,1.25,z+3.02,z+3.2,true);s.bar(f,-.12,L+.12,-b.dep-.12,.12,s.top-.12,s.top+.06,true);s.paint(tone('#6a3a37'),MAT.panel);s.bar(f,L*.14,L*.86,0,.3,z+3.45,z+4.35);s.paint(b.tint,MAT.paintwall,1.04);s.bar(f,L*.62,L*.8,-5.4,-2.4,s.top,s.top+2.5)
 s.paint(tone('#8f9392'),MAT.panel);for(const u of [.18,.3,.42])s.bar(f,L*u,L*u+1.5,-4.6,-3.4,s.top+.3,s.top+1.4)
}
function priory(w,s,b){ // projecting centre under a stepped gable, bell turret with a cross
 const f=b.f,m=f.L/2;w.life(b.born,b.gone,b.foot,b.top);w.paint(b.tint,b.st);w.b[0]=w.b[3]=0;const g=front(f.p(m-5.5,1.6),f.p(m+5.5,1.6));w.size(11,b.H,b.fh,.3);w.side(...g.p(0),...g.p(11),b.foot,s.top,b.base);s.paint(b.tint,MAT.limewash);s.bar(f,m-5.5,m-5.4,0,1.6,b.foot,s.top);s.bar(f,m+5.4,m+5.5,0,1.6,b.foot,s.top)
 s.bar(f,m-5.5,m+5.5,-3,1.6,s.top,s.top+1.6);s.bar(f,m-3.4,m+3.4,-2.4,1.6,s.top+1.6,s.top+3.2);s.bar(f,m-1.6,m+1.6,-1.6,1.6,s.top+3.2,s.top+6.4);const [x,y]=f.p(m,0);s.pitch(x,y,f.ux,f.uy,3.2,3.2,s.top+6.4,1.6,1.4,.2);s.bar(f,m-.08,m+.08,-.08,.08,s.top+8,s.top+9.8);s.bar(f,m-.55,m+.55,-.06,.06,s.top+9.1,s.top+9.25)
 for(const e of [0,1])s.bar(f,e?f.L-9:0,e?f.L:9,0,1,b.foot,s.top+.9)
}
// A stack of rooms standing out from a wall, u0 to u1 along it
function stack(w,b,f,u0,u1,out,z0,z1,st,tint){
 const a=f.p(u0),e=f.p(u1),A=f.p(u0,out),E=f.p(u1,out),t=[...a,...A,...E,...e];w.b[0]=w.b[3]=0;w.paint(tint,st);w.size(u1-u0,b.H,b.fh,b.seed);w.side(...A,...E,z0,z1,b.base);w.paint(tint,ST.blank);w.size(out,b.H,b.fh,b.seed);w.side(...a,...A,z0,z1,b.base);w.side(...E,...e,z0,z1,b.base);w.flat(t,z1);w.flat(t,z0,-1)
}
function villas(w,s,b){ // slabs of 1974: balconies in the middle, columns of blue-grey windows to either side
 const f=towards(b.ring,40,-160);if(!f)return;const L=f.L,fl=round(b.H/b.fh),z1=b.top-.4;w.life(b.born,b.gone,b.foot,b.top)
 for(const [a,e] of [[.02,.25],[.71,.98]])stack(w,b,f,L*a,L*e,.9,b.foot,z1,ST.ribbon,tone('#a3b0bb'))
 s.paint(b.tint,MAT.paintwall,1.08);for(let k=1;k<fl;k++)for(const [a,e] of [[.26,.475],[.485,.7]])s.tray(f,L*a,L*e,1.7,b.base+k*b.fh,.95)
 for(const u of [.255,.48,.705])s.bar(f,L*u-.12,L*u+.12,0,1.75,b.foot,z1)
}

// ---- Boards over the streets and on the roofs: painted by day, neon after dark, screens in the later years.
// The lettering atlas holds only shapes (letters in red, border tubes in green); the shader picks the colours.
const TALL=['酒樓','茶餐廳','大押','藥房','金行','夜總會','酒店','理髮','海鮮','麻雀','眼鏡','冰室','洋服','皮鞋','火鍋','書局'],WIDE=['大酒店','夜總會','電器','汽水','手錶','啤酒','電視','相機','百貨','HOTEL','RADIO','CAMERA','NIGHT CLUB']
const SHAPES=[
 (g,two)=>{for(let i=0;i<13;i++){const a=PI+i/12*PI;g.beginPath();g.moveTo(75+34*cos(a),88+34*sin(a));g.lineTo(75+62*cos(a),88+(i&1?62:52)*sin(a));g.stroke()}two(1);g.beginPath();g.arc(75,88,24,PI,2*PI);g.stroke();g.beginPath();g.moveTo(10,96);g.lineTo(140,96);g.stroke()}, // rising sun
 (g,two)=>{const p=k=>[75+(k&1?19:46)*sin(k*PI/5),55-(k&1?19:46)*cos(k*PI/5)];g.beginPath();for(let k=0;k<11;k++)g[k?'lineTo':'moveTo'](...p(k));g.stroke();two(1);for(const x of [16,134]){g.beginPath();g.arc(x,55,9,0,2*PI);g.stroke()}}, // star
 (g,two)=>{g.beginPath();g.moveTo(20,86);g.lineTo(14,30);g.lineTo(48,58);g.lineTo(75,16);g.lineTo(102,58);g.lineTo(136,30);g.lineTo(130,86);g.closePath();g.stroke();two(1);g.beginPath();g.moveTo(22,98);g.lineTo(128,98);g.stroke()}, // crown
 (g,two)=>{g.beginPath();g.ellipse(66,55,44,25,0,0,2*PI);g.moveTo(110,55);g.lineTo(140,30);g.lineTo(140,80);g.closePath();g.stroke();two(1);g.beginPath();g.arc(44,48,5,0,2*PI);g.stroke();for(let i=0;i<3;i++){g.beginPath();g.arc(56+i*15,55,12,-1,1);g.stroke()}}, // fish
 (g,two)=>{g.beginPath();g.moveTo(36,18);g.lineTo(114,18);g.lineTo(75,58);g.closePath();g.moveTo(75,58);g.lineTo(75,94);g.moveTo(50,96);g.lineTo(100,96);g.stroke();two(1);g.beginPath();g.arc(86,30,7,0,2*PI);g.stroke()}, // glass
 (g,two)=>{for(let r=0;r<3;r++){two(r&1);g.beginPath();for(let x=8;x<=142;x+=4)g[x>8?'lineTo':'moveTo'](x,30+r*24+9*sin(x*.09+r));g.stroke()}} // waves
]
const SIGNS=`uniform sampler2D tSign;
const vec3 BOARD[8]=vec3[8](vec3(.36,.03,.02),vec3(.02,.14,.075),vec3(.58,.56,.50),vec3(.03,.06,.22),vec3(.56,.38,.05),vec3(.045,.04,.045),vec3(.26,.02,.04),vec3(.50,.48,.42));
const vec3 LETTER[8]=vec3[8](vec3(.80,.62,.14),vec3(.76,.76,.70),vec3(.48,.03,.02),vec3(.80,.79,.75),vec3(.42,.03,.02),vec3(.80,.76,.66),vec3(.80,.78,.70),vec3(.03,.09,.28));
const vec3 TUBE[6]=vec3[6](vec3(1.,.13,.04),vec3(1.,.10,.32),vec3(.12,1.,.34),vec3(.10,.46,1.),vec3(1.,.55,.16),vec3(.95,.80,.62));
vec3 screen(vec2 q,float k){float h=hash11(k*3.7+.3),e=hash11(k*9.1+2.);vec3 a=.5+.5*cos(6.28*(h+vec3(0.,.33,.67))),b=.5+.5*cos(6.28*(e+vec3(.1,.4,.75)));float d=length((q-vec2(.3+.4*h,.5))*vec2(1.7,1.)),m=e<.4?smoothstep(.31,.27,d):e<.7?smoothstep(.45,.55,abs(fract(q.x*2.+q.y*h-uTime*.05)-.5)*2.):smoothstep(.2,.8,q.y+.16*sin(q.x*6.+uTime*.6));return mix(a*.22+.03,b,m);}
void surface(inout Surf s){
 float dark=uScene.y;s.rough=.5;s.f0=.04;
 if(vM>239){float t=uTime*.13+vTint.r*37.,k=floor(t);vec3 c=mix(screen(vUv,k),screen(vUv,k+1.),smoothstep(.85,1.,fract(t)));vec2 g=vUv*vec2(120.,68.);c*=mix(.8+.3*step(.3,fract(g.x))*step(.3,fract(g.y)),1.,smoothstep(.2,.6,pxOf(g.x)));s.alb=vec3(.02);s.emit=c*c*mix(1.1,1.7,dark)*uEmit;return;}
 vec4 x=texture(tSign,vUv,uBias);vec3 m=x.rgb/max(x.a,.02);int c=vM&7,n=int(vTint.g*5.99),o=int(vTint.b*5.99);float dirt=.72+.36*vnoise(vP.xz*.9+vP.y*.7);
 s.alb=mix(mix(BOARD[c],LETTER[c],m.r),LETTER[c]*.6,m.g)*dirt;
 if((vM&8)>0)s.emit=(BOARD[c]*.9+LETTER[c]*m.r*.6)*dark*.85*uEmit; // plastic boxes lit from behind
 else{float chase=vTint.r>.8?.35+.65*step(.35,fract(vUv.y*90.+vUv.x*60.-uTime*.8)):1.;s.emit=(TUBE[n]*m.r*2.6+TUBE[o]*m.g*2.*chase+BOARD[c]*.10)*dark*uEmit*1.15;}
}`
class Boards{
 constructor(signs,detail){Object.assign(this,{signs,detail,P:[],N:[],V:[],C:[],W:[],I:[],n:0,roofs:0,screens:0})}
 letters(){
  const t=(s,o)=>this.signs.text(s,{font:'sans',weight:700,size:56,colour:'#ff0000',back:'#000000',border:'#00ff00',padX:.24,padY:.2,...o})
  this.tall=TALL.map(s=>t(s,{vertical:true}));this.wide=[...WIDE.map(s=>t(s,{size:68,gap:.06})),...SHAPES.map((fn,i)=>this.signs.draw('city shape '+i,150,110,g=>{g.fillStyle='#000';g.fillRect(0,0,150,110);g.lineWidth=6;g.lineCap=g.lineJoin='round';g.strokeStyle='#ff0000';fn(g,k=>{g.strokeStyle=k?'#00ff00':'#ff0000'})}))]
 }
 // Upright board from a to b, left to right as read
 quad(a,b,z0,z1,art,c,id,s,e,plain){
  const L=hypot(b[0]-a[0],b[1]-a[1])||1,nx=(b[1]-a[1])/L,ny=(a[0]-b[0])/L,n=this.n,w=[round((s-1950)*256),e>=NEVER?32767:round((e-1950)*256),round((z0-.2)*32),round((z1+.2)*32)],q=plain?.012:0
  for(const [p,z,u,v] of [[a,z0,0,1],[b,z0,1,1],[b,z1,1,0],[a,z1,0,0]]){this.P.push(p[0],z,-p[1]);this.N.push(nx,0,-ny);this.V.push(plain?art.u0+q*art.aspect*.1+.001:mix(art.u0,art.u1,u),plain?art.v0+.001:mix(art.v0,art.v1,v));this.C.push(c[0]*255,c[1]*255,c[2]*255,id);this.W.push(...w)}
  this.I.push(n,n+1,n+2,n,n+2,n+3);this.n+=4
 }
 dress(b,old){
  if(b.zone>1||!b.street||b.year>2014||b.top-b.base<6||b.gone<1956)return;if(!this.tall)this.letters()
  const id=round(b.box.cx*11+b.box.cy*17),h=k=>hash(id,k+400),x=b.box.cx,y=b.box.cy,town=x>330&&y<-440||x>830,share=(town?.62:.34)*mix(.5,1,this.detail),r=b.ring,m=r.length,col=k=>[h(k),h(k+1),h(k+2)],kind=(k,s)=>(floor(h(k)*8)&7)|(s>1986&&h(k+1)<.6||h(k+1)<.15?8:0)
  for(const i of b.front){
   const j=(i+2)%m,L=hypot(r[j]-r[i],r[j+1]-r[i+1]);if(L<4.5)continue;const f=front([r[i],r[i+1]],[r[j],r[j+1]])
   for(let q=0;q<min(5,floor(L/7.5));q++){
    const k=i*9+q*31;if(h(k)>share)continue;const art=this.tall[floor(h(k+1)*this.tall.length)],H=2.3+h(k+2)*2.6,W=H*art.aspect,z0=b.base+b.fh+.7+h(k+3)*max(0,min(9,b.H-b.fh-H-2)),s=max(b.year+.6,1952+h(k+4)*26),e=min(b.gone-.3,1994+h(k+5)*36);if(z0+H>b.top-.2||e<s+3)continue
    const u=(q+.5)*L/floor(L/7.5),c=col(k+6),t=kind(k+9,s);this.quad(f.p(u-.08,.5),f.p(u-.08,.5+W),z0,z0+H,art,c,t,s,e);this.quad(f.p(u+.08,.5+W),f.p(u+.08,.5),z0,z0+H,art,c,t,s,e)
   }
   if(L>6&&h(i+300)<share){const art=this.wide[floor(h(i+301)*9)],H=.85,W=H*art.aspect,u=L*(.2+.5*h(i+302)),s=max(b.year+.4,1950+h(i+303)*20),e=min(b.gone-.3,2004+h(i+304)*60);if(u+W<L-.3&&e>s+3)this.quad(f.p(u,.16),f.p(u+W,.16),b.base+b.fh-.75,b.base+b.fh+.1,art,col(i+305),kind(i+308,s),s,e)}
  }
  // roof signs and screens turn to the racecourse, the open side of the district
  if(!town||b.H<15)return;const f=towards(r,260,-300);if(!f)return
  if(b.H<95&&b.year<1990&&h(1)<.2&&this.roofs<46){
   const art=this.wide[floor(h(2)*this.wide.length)],H=min(6.5,(6+h(3)*10)/art.aspect,f.L*.86/art.aspect),W=H*art.aspect,u=(f.L-W)/2,z=b.top+1.7,s=max(b.year+1,1957+h(4)*24),e=min(b.gone-.3,1993+h(5)*24);if(e<s+4)return;this.roofs++
   const c=col(6),t=floor(h(9)*8)&7;this.quad(f.p(u,-.5),f.p(u+W,-.5),z,z+H,art,c,t,s,e);this.quad(f.p(u+W,-.62),f.p(u,-.62),z,z+H,art,c,5,s,e,true);for(const g of [.08,.5,.92])for(const d of [0,1])this.quad(f.p(u+W*g+(d?.12:-.12),-.56),f.p(u+W*g+(d?-.12:.12),-.56),b.top,z,art,c,5,s,e,true)
  }else if(b.kind===2&&b.H>24&&h(11)<.3&&this.screens<16&&!old){const W=min(f.L*.72,15),H=W*.56,z=b.base+min(b.H-H-2,12+h(12)*18),u=(f.L-W)/2;this.screens++;this.quad(f.p(u,.35),f.p(u+W,.35),z,z+H,{u0:0,v0:1,u1:1,v1:0,aspect:1.78},col(13),240+floor(h(16)*15),max(b.year+.5,2005+h(17)*11),NEVER)}
 }

 build(engine,time){
  if(!this.n)return null;const g=new T.BufferGeometry(),at=(k,A,a,s,norm)=>g.setAttribute(k,new T.BufferAttribute(new A(a),s,!!norm));at('position',Float32Array,this.P,3);at('normal',Float32Array,this.N,3);at('uv',Float32Array,this.V,2);at('aTint',Uint8Array,this.C,4,true);at('aLife',Int16Array,this.W,4);g.setIndex(this.I)
  const m=new T.Mesh(g),mat=engine.material({name:'city signs',attributes:LIFE,vertex:HUNG,vmain:'vUv=uv;',surface:SIGNS,uniforms:{...time,tSign:U(this.signs.tex)}});m.name='city signs';m.renderOrder=1;g.computeBoundingSphere();engine.add(m,mat,{cast:false})
  return {tris:this.n/2,signs:this.n/4,update(y){m.visible=y>1950}}
 }
}

// ---- Red lights on everything that rises into the sky
function beacons(engine,time,list){
 const P=[],V=[],L=[],I=[];let n=0
 for(const b of list){
  const h=b.top-b.foot;if(b.top<128||h<70||b.stacked&&h<40||b.zone>2&&b.top<190)continue;const o=b.box,l=[round((b.born+rise(h)-1950)*256),32767,round((b.top-2)*32),round(b.top*32)]
  for(const u of b.top>210?[-.42,.42]:[0]){const x=o.cx+o.ux*o.w*u,y=o.cy+o.uy*o.w*u;for(const [a,c] of [[-32,-32],[32,-32],[32,32],[-32,32]]){P.push(x,b.top+2.2,-y);V.push(a,c);L.push(...l)}I.push(n,n+1,n+2,n,n+2,n+3);n+=4}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(P),3));g.setAttribute('normal',new T.BufferAttribute(new Float32Array(n*3),3));g.setAttribute('uv',new T.BufferAttribute(new Int16Array(V),2));g.setAttribute('aLife',new T.BufferAttribute(new Int16Array(L),4));g.setIndex(I)
 const mat=engine.material({name:'city beacons',tinted:false,uniforms:{...time},attributes:LIFE+'uniform vec4 uScene;',vertex:HUNG,
  vmain:'{vec2 q=uv/32.;float d=distance(w.xyz,cameraPosition),k=fract(aLife.w*.137+aLife.x*.071),on=uScene.y<.25?0.:.55+.45*step(.5,fract(uTime*.66+k));vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),t=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);w.xyz+=(r*q.x+t*q.y)*max(.55,d*.0011)*on;vUv=q;}',
  surface:'void surface(inout Surf s){float r=dot(vUv,vUv);if(r>1.)discard;s.alb=vec3(.02);s.emit=vec3(2.6,.16,.07)*(1.-r)*uEmit*uScene.y;}'})
 const m=new T.Mesh(g);m.name='city beacons';m.frustumCulled=false;m.renderOrder=3;engine.add(m,mat,{cast:false})
 return {tris:n/2,update(y,s){m.visible=s.night>.25&&y>1965}}
}

// ---- Landmarks
function landmarks({B,height,special,blocks,recs,crown}){
 const flat=id=>blocks[id][4].flat(),curve=(m,b,ring,z0,z1,base)=>{ // a wall with a continuous curve: normals run on from facet to facet
  const n=ring.length,N=[];for(let i=0;i<n;i+=2){const a=(i+n-2)%n,c=(i+2)%n,x=ring[c+1]-ring[a+1],y=ring[a]-ring[c],l=hypot(x,y)||1;N.push([x/l,y/l])}
  for(let i=0;i<n;i+=2){const j=(i+2)%n,L=hypot(ring[j]-ring[i],ring[j+1]-ring[i+1]);m.size(L,z1-base,b.fh,b.seed);m.side(ring[i],ring[i+1],ring[j],ring[j+1],z0,z1,base,0,N[i/2],N[j/2])}
 }
 const start=(m,b,st=b.st,tint=b.tint)=>{m.life(b.born,b.gone,b.foot,b.top);m.paint(tint,st);m.size(1,b.top-b.base,b.fh,b.seed);m.b[0]=0;m.b[1]=200;m.b[2]=b.pale||0;m.b[3]=0}
 // Highcliff, 2003: a slim lens of sky-blue glass, fine bands, two reddish refuge floors, the crown raked up to one side
 {const r=soft(flat('176830')),o=boxOf(r),s=o.ux>0?1:-1,z0=blocks['176830'][1]-8.1,top=blocks['176830'][2]-8.1,pod=flat('175933'),p0=blocks['175933'][1]-8.1,body=top-18,n=r.length
  special(0,{x:o.cx,y:o.cy,foot:z0,base:z0,top:body,born:1999.6,gone:NEVER+9,st:ST.curtain,tint:tone('#93b9cc'),fh:3.35,seed:.31,box:o,pale:120},(m,b)=>{
   start(m,b);curve(m,b,r,z0+6.5,body,z0);m.paint(tone('#4b565c'),ST.blank);curve(m,b,about(r,o.cx,o.cy,.94),z0,z0+6.5,z0)
   // balconies one above the other up its left end
   {const Q=about(r,o.cx,o.cy,1.045),l=[],left=i=>((Q[i]-o.cx)*o.ux+(Q[i+1]-o.cy)*o.uy)*s<-.27*o.w;let i=0;while(left(i))i=(i+2)%n;while(!left(i))i=(i+2)%n;for(;left(i);i=(i+2)%n)l.push([Q[i],Q[i+1]])
    const f=l.flat(),up=(a,b,q=1)=>{for(let j=0;j+1<l.length;j++){const c=v=>[mix(o.cx,v[0],q),mix(o.cy,v[1],q)];m.side(...c(l[j]),...c(l[j+1]),a,b,a)}};m.paint(tone('#39444a'),ST.blank);up(z0+6.5,body,.961)
    m.paint(tone('#c4c8c9'),ST.blank);for(let z=z0+6.5;z<body-1.2;z+=3.35){up(z-.28,z+.85);m.flat(f,z-.28,-1);m.flat(f,z)}}
   const rake=i=>{const t=sat((((r[i]-o.cx)*o.ux+(r[i+1]-o.cy)*o.uy)/(o.w/2)*s+.96)/1.9);return 18*sqrt(max(0,1-(1-t)*(1-t)))*(1-.08*sat((t-.85)/.15))},at=(i,k)=>[r[i],r[i+1],body+rake(i)*k]
   for(let i=0;i<n;i+=2){const j=(i+2)%n;if(rake(i)+rake(j)<.05)continue;m.size(hypot(r[j]-r[i],r[j+1]-r[i+1]),18,b.fh,b.seed);m.paint(b.tint,ST.curtain);m.face([at(i,0),at(j,0),at(j,.5),at(i,.5)]);m.paint(tone('#a2a9b4'),ST.ribbon);m.size(hypot(r[j]-r[i],r[j+1]-r[i+1]),18,1.5,b.seed);m.face([at(i,.5),at(j,.5),at(j,1),at(i,1)]);m.paint(tone('#7e8b94'),ST.blank);m.face([at(j,0),at(i,0),at(i,1),at(j,1)])}
   m.paint(tone('#8d979c'),ST.blank);m.flat(r,body);m.box(o.cx-o.ux*o.w*.3*s,o.cy-o.uy*o.w*.3*s,o.ux,o.uy,5,4,body,body+5);m.paint(tone('#7d6a68'),ST.blank);for(const f of [.384,.73])curve(m,b,about(r,o.cx,o.cy,1.008),z0+(top-z0)*f,z0+(top-z0)*f+2.6,z0)
  })
  special(0,{x:o.cx,y:o.cy,foot:p0-14,base:p0,top:z0,born:1998.1,gone:NEVER+8,st:ST.ribbon,tint:tone('#b9bebe'),fh:4.2,seed:.4046,box:boxOf(pod)},(m,b)=>{start(m,b);curve(m,b,pod,b.foot,b.top,b.base);m.paint(b.tint,ST.blank);m.flat(pod,b.top)})
 }
 // The Summit, 2001: flats of two storeys. Dark glass behind a pale wavy slab at every second floor, balconies with solid fronts on every floor
 // round both ends, two pairs of pale piers beside a strip of green glass up the middle, a louvred crown over a green glass band.
 {const q=flat('176825'),o=boxOf(q),z0=blocks['176825'][1]-8.1,top=blocks['176825'][2]-8.1,turn=o.cx*o.uy-o.cy*o.ux>0?-1:1,ux=o.ux*turn,uy=o.uy*turn // u to the right as seen from the course, v into the hill
  const U=(x,y)=>(x-o.cx)*ux+(y-o.cy)*uy,V=(x,y)=>(y-o.cy)*ux-(x-o.cx)*uy,P=(u,v)=>[o.cx+ux*u-uy*v,o.cy+uy*u+ux*v],r=[]
  for(let i=0;i<q.length;i+=2){const j=(i+2)%q.length,a=U(q[i],q[i+1]),b=U(q[j],q[j+1]);r.push(q[i],q[i+1]);for(const c of a<b?[-9.9,9.9]:[9.9,-9.9])if((a-c)*(b-c)<-.01){const t=(c-a)/(b-a);r.push(q[i]+(q[j]-q[i])*t,q[i+1]+(q[j+1]-q[i+1])*t)}}
  const n=r.length/2,at=i=>[r[i%n*2],r[i%n*2+1]],end=s=>{let k=0;while(U(...at(k))*s>9.8)k++;while(U(...at(k))*s<9.8)k++;const l=[];while(U(...at(k))*s>9.8)l.push(at(k++));return l},ENDS=[end(-1),end(1)]
  const lip=u=>{let v=0;for(let i=0;i<n;i++){const [a,b]=at(i),[c,d]=at(i+1),p=U(a,b),t=U(c,d);if(V(a,b)<-4&&p<=u&&t>=u&&t>p)v=mix(V(a,b),V(c,d),(u-p)/(t-p))}return v} // where the front stands
  special(0,{x:o.cx,y:o.cy,foot:z0,base:z0,top:top-11,born:1997.6,gone:NEVER+9,st:ST.curtain,tint:tone('#3d5054'),fh:3.1,seed:.57,box:o,pale:0},(m,b)=>{
   const PALE=tone('#bdbab3'),line=l=>{for(let i=0;i+1<l.length;i++)m.side(...l[i],...l[i+1],line.a,line.b)}
   start(m,b);curve(m,b,about(r,o.cx,o.cy,.93),z0,b.top,z0)
   {const l=[-2.5,-1.4,-.4,.7,1.7].map(u=>P(u,lip(u)-.12));m.paint(tone('#57a39c'),ST.ribbon);for(let i=0;i<4;i++)m.side(...l[i],...l[i+1],z0,b.top,z0,i*1.05);m.paint(tone('#5f8f8b'),ST.blank);m.side(...P(-2.5,lip(-2.5)+1.4),...l[0],z0,b.top);m.side(...l[4],...P(1.7,lip(1.7)+1.4),z0,b.top)}
   m.paint(PALE,ST.blank);for(const u of [-5.7,-3.5,2.7,4.9]){const [x,y]=P(u,lip(u)+.45);m.box(x,y,ux,uy,.95,1.5,z0,b.top)}
   for(let z=z0+3.1,k=1;z<b.top-2;z+=3.1,k++){if(k%2<1){curve(m,b,r,z-.35,z+.35,z);m.flat(r,z+.35);m.flat(r,z-.35,-1)}for(const l of ENDS){line.a=z-.25;line.b=z+.95;line(l);const f=l.flat();m.flat(f,z-.25,-1);m.flat(f,z)}}
   m.paint(tone('#4fa39a'),ST.curtain);curve(m,b,about(r,o.cx,o.cy,.985),b.top,b.top+3.4,b.top);m.paint(tone('#a4a4ae'),ST.ribbon);const fh=b.fh;b.fh=.85;curve(m,b,about(r,o.cx,o.cy,.985),b.top+3.4,b.top+11,b.top+3.4);b.fh=fh
   m.paint(PALE,ST.blank);for(const h of [3.4,5.9,8.4,10.7]){curve(m,b,r,b.top+h,b.top+h+.4,b.top+h);m.flat(r,b.top+h+.4);m.flat(r,b.top+h,-1)}m.box(o.cx,o.cy,o.ux,o.uy,8,6,b.top+11,b.top+14)
  })
  for(const id of ['176385','103409']){const q=flat(id),z=blocks[id][1]-8.1,t=blocks[id][2]-8.1;special(0,{x:o.cx,y:o.cy,foot:z-(id==='176385'?16:0),base:z,top:t,born:1996.1,gone:NEVER+8,st:ST.ribbon,tint:tone('#aeb0a8'),fh:4,seed:.5203,box:boxOf(q)},(m,b)=>{start(m,b);curve(m,b,q,b.foot,b.top,b.base);m.paint(b.tint,ST.blank);m.flat(q,b.top)})}
 }
 // Hopewell Centre, 1980: a round tower with a ring of windows on every floor and the wide drum on top
 {const b=B[5435],o=boxOf(b.ring),R=(o.w+o.d)/4,ring=oval(o.cx,o.cy,1,0,R,R,32);special(0,{x:o.cx,y:o.cy,foot:b.base,base:b.base,top:b.top-14,born:1977.6,gone:NEVER,st:ST.slab,tint:tone('#cbc7bc'),fh:3.3,seed:.2,box:o},(m,b)=>{start(m,b);curve(m,b,ring,b.foot,b.top,b.base);const g=about(ring,o.cx,o.cy,1.06);m.paint(tone('#8f918c'),ST.ribbon);curve(m,b,g,b.top,b.top+5,b.top);m.paint(b.tint,ST.blank);curve(m,b,g,b.top+5,b.top+8,b.top);m.flat(g,b.top+8);m.flat(g,b.top,-1);const e=about(ring,o.cx,o.cy,.5);curve(m,b,e,b.top+8,b.top+14,b.top);m.flat(e,b.top+14)})}
 // Central Plaza, 1992: stepped golden crown and glass pyramid under the mast
 {const b=B[5172],o=boxOf(b.ring),cx=1499,cy=-250,g=b.ring;special(0,{x:cx,y:cy,foot:b.top-2,base:b.top-2,top:b.top,...crown(5172),st:ST.curtain,tint:tone('#b2a58f'),fh:3.6,seed:.3,box:o,zone:2},(m,b)=>{start(m,b);let z=b.top;for(const [k,h] of [[.9,9],[.74,9],[.56,8]]){const r=about(g,cx,cy,k);for(let i=0;i<r.length;i+=2){const j=(i+2)%r.length;m.size(hypot(r[j]-r[i],r[j+1]-r[i+1]),h,3.6,.3);m.side(r[i],r[i+1],r[j],r[j+1],z,z+h)}m.flat(r,z+h);z+=h}
  const r=about(g,cx,cy,.42);for(let i=0;i<r.length;i+=2){const j=(i+2)%r.length;m.face([[r[i],r[i+1],z],[r[j],r[j+1],z],[cx,cy,z+24]])}})}
 // Bank of China, 1990: each quarter ends in a sloping face; pale lines of the frame cross the glass
 {const cx=2381,cy=631
  for(const i of [6073,6074,6072,6076]){const b=B[i],{born,gone,foot}=recs[i],ring=[...b.ring],o=boxOf(ring),z=b.top,h=17,P=[];for(let i=0;i<ring.length;i+=2)P.push([ring[i],ring[i+1]]);const c=P.reduce((q,p,i)=>hypot(p[0]-cx,p[1]-cy)<hypot(P[q][0]-cx,P[q][1]-cy)?i:q,0),a=P[c],e=P[(c+1)%3],f=P[(c+2)%3];special(0,{x:cx,y:cy,foot:b.top-1,base:b.top-1,top:b.top,...crown(i),st:ST.curtain,tint:tone('#6a8798'),fh:3.7,seed:.3,box:o,zone:2},(m,b)=>{start(m,b);m.face([[...e,z],[...f,z],[...a,z+h]]);m.face([[...a,z],[...e,z],[...a,z+h]]);m.face([[...f,z],[...a,z],[...a,z+h]])})
   // the frame on the outer face, one cross to every storey-high square; it climbs with the glass
   special(0,{x:cx,y:cy,foot,base:foot,top:z,born,gone,st:ST.blank,tint:tone('#d6d9d8'),fh:3.7,seed:.3,box:o,zone:2},(m,b)=>{start(m,b);const g=front(e,f),L=g.L,bar=(u0,z0,u1,z1,w)=>{const l=hypot(u1-u0,z1-z0),du=(z1-z0)/l*w,dz=(u1-u0)/l*w;m.face([g.q(u0+du,.25,z0-dz),g.q(u1+du,.25,z1-dz),g.q(u1-du,.25,z1+dz),g.q(u0-du,.25,z0+dz)])}
   for(let q=12.5;q<z-4;q+=L){const t=min(z,q+L),k=(t-q)/L;bar(0,q,L*k,t,.8);bar(L,q,L*(1-k),t,.8);bar(0,q,L,q,.7)}bar(.6,-3,.6,z,.7);bar(L-.6,-3,L-.6,z,.7)})}}
 // Two IFC, 2003: the crown of upright fins
 {const b=B[6189],o=boxOf(b.ring),r=b.ring;special(0,{x:o.cx,y:o.cy,foot:b.top-1,base:b.top-1,top:b.top,...crown(6189),st:ST.blank,tint:tone('#c3cbcf'),fh:4,seed:.3,box:o,zone:2},(m,b)=>{start(m,b);for(let i=0;i<r.length;i+=2){const j=(i+2)%r.length,L=hypot(r[j]-r[i],r[j+1]-r[i+1]),n=max(1,round(L/5));for(let k=0;k<n;k++){const t=(k+.5)/n;m.box(r[i]+(r[j]-r[i])*t,r[i+1]+(r[j+1]-r[i+1])*t,(r[j]-r[i])/L,(r[j+1]-r[i+1])/L,1.6,1,b.top,b.top+6+4*sin(t*PI))}}})}
 // Hong Kong Stadium: an open bowl from 1955, rebuilt in 1994 under two great arched roofs
 {const cx=-178,cy=-684,ax=-.667,ay=.746,bx=.746,by=.667,z0=max(6.5,height(cx,cy)-.5),P=(u,v,z)=>[cx+ax*u+bx*v,cy+ay*u+by*v,z],n=40,E=(k,a,b)=>{const t=k/n*2*PI;return [a*cos(t),b*sin(t)]}
  const bowl=(m,b,A,D,h,seat)=>{start(m,b,ST.blank,tone(seat));for(let k=0;k<n;k++){const [u0,v0]=E(k,71,36),[u1,v1]=E(k+1,71,36),[U0,V0]=E(k,A,D),[U1,V1]=E(k+1,A,D),hh=z0+h*(.55+.45*abs(V0)/D),h1=z0+h*(.55+.45*abs(V1)/D),a=P(U0,V0,0),c=P(U1,V1,0);m.paint(tone(k%5?seat:'#8f8d86'),ST.blank);m.face([P(u1,v1,z0+1),P(u0,v0,z0+1),P(U0,V0,hh),P(U1,V1,h1)]);m.paint(tone('#b1ada2'),ST.blank);m.size(8,h,4,.5);m.face([[c[0],c[1],b.foot],[a[0],a[1],b.foot],[a[0],a[1],hh],[c[0],c[1],h1]])}
   m.paint(tone('#57693a'),ST.blank);const g=[];for(let k=0;k<n;k+=2){const [u,v]=E(k,73,38),p=P(u,v,0);g.push(p[0],p[1])}m.flat(areaOf(g)>0?g:flip(g),z0+.7)}
  special(1,{x:cx,y:cy,foot:z0-8,base:z0,top:z0+1,born:1953.6,gone:1992.2,st:ST.blank,tint:WHITE,fh:4,seed:.5,box:{cx,cy,ux:ax,uy:ay,w:200,d:160},zone:1},(m,b)=>bowl(m,b,98,64,13,'#8d8a80'))
  special(0,{x:cx,y:cy,foot:z0-8,base:z0,top:z0+1,born:1992.8,gone:NEVER,st:ST.blank,tint:WHITE,fh:4,seed:.5,box:{cx,cy,ux:ax,uy:ay,w:240,d:200},zone:1},(m,b)=>{
   bowl(m,b,108,84,20,'#6d7f92');m.life(1993.4,NEVER,z0-8,z0+1)
   for(const s of [-1,1]){const N=16,K=5,at=(i,k)=>{const u=i/N*2-1,c=sqrt(max(0,1-u*u)),t=k/K,v=30+8*u*u+t*60*c**.8;return P(u*122,s*v,z0+3+(33+9*sin(t*PI)*c-14*t*t)*c**.72)};m.paint(tone('#d9dbd8'),ST.blank);for(let i=0;i<N;i++)for(let k=0;k<K;k++){const a=at(i,k),c=at(i+1,k),d=at(i+1,k+1),e=at(i,k+1);m.face([a,c,d,e]);m.face([e,d,c,a])}}
  })}
}
const flip=r=>{const q=[];for(let i=r.length-2;i>=0;i-=2)q.push(r[i],r[i+1]);return q}
