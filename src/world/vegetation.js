// Every plant around the hospital: hillside wood, street and garden trees, palms, hedges, pots, creepers and lawn.
// A plant is a list of leaf cards and a list of wood segments kept in two data textures. The graphics card builds them
// from chunks of an instanced mesh, so all kinds share a handful of draw calls. Cards are sorted so that the first few
// already cover the whole crown: with distance the shader drops the rest and lets the survivors grow, without a step.
// Plants are modelled in three.js axes (y up, metres, foot at the origin); site x,y,z become x,z,-y when they are planted.
import {T,Pass,U,target,bitmap,rng,sat,mix,smooth,max,min,abs,floor,sin,cos,sqrt,PI,breathe} from '../engine/util.js'
import {MAT} from '../engine/surface.js'
import {TRACK,KERB_COURSE} from './lanes.js'
import {LOT,OLDLOT,RING,PANELS,CLEARED,TURN as CHANGE,SLIDE,TRACK as PATH,FLIGHTS,follow,lotAt,inside as within,edge as rim} from '../campus/site.js'
import {ways as filmWays} from '../film/shots.js'
import {matted,SPRAYED,PLASTERED,MOSS,PLOTS,SCAR} from './terrain.js'
import blocks from '../blocks.json'

const GOLD=2.399963,TAU=PI*2,hypot=(x,y,z=0)=>sqrt(x*x+y*y+z*z) // Math.hypot guards against overflow and takes ten times as long
const octant=(x,z)=>floor(Math.atan2(z,x)/PI*4+8)&7 // the eighth of the compass towards a place
// 0…n-1 in rising order of f(i), which must not be negative. Sorting plain numbers takes a fraction of the time a comparing function does.
const ranked=(n,f)=>{const K=new Float64Array(n),o=new Int32Array(n);for(let i=0;i<n;i++)K[i]=floor(f(i)*1e6)*65536+i;K.sort();for(let i=0;i<n;i++)o[i]=K[i]%65536;return o}
// Moves the entries of I between a and b so that those before k have the smaller q
const parted=(I,q,a,b,k)=>{while(b>a){const v=q[I[a+b>>1]];let i=a,j=b;while(i<=j){while(q[I[i]]<v)i++;while(q[I[j]]>v)j--;if(i<=j){const t=I[i];I[i++]=I[j];I[j--]=t}}if(k<=j)b=j;else if(k>=i)a=i;else return}}
// Phase axis to calendar year, the same knots as the page's own.
const KNOTS=[[0,1922],[1,1927],[1.14,1928],[1.28,1930],[1.45,1931],[2,1932],[2.45,1950],[2.52,1952],[2.62,1953],[3,1956],[3.32,1979],[3.45,1986],[3.94,1991],[4,1993],[5,2000],[5.1,2003],[5.24,2005],[5.64,2006],[5.94,2007],[6.92,2007],[7,2008],[8,2022]]
export const yearAt=p=>{let i=0;while(i<KNOTS.length-2&&p>KNOTS[i+1][0])i++;const [a,x]=KNOTS[i],[b,y]=KNOTS[i+1];return mix(x,y,sat((p-a)/(b-a)))}

// ---------------------------------------------------------------------------------------------------------------------
// Leaf pictures. Those of the broad-leaved plants are pressed at start-up: some hundred leaves laid as they grow, alternate along their twigs and
// the twigs over the lumps of a bough, every leaf with its own tilt, height, age and colour. So sun, gloss and shadow later fall on each leaf by
// itself. There are three sizes of each picture: the larger a card grows with distance, the smaller the leaves on it. Conifers, bamboo, ferns,
// flowers and aerial roots are painted here. All land in two array textures: colour + coverage, and tilt + height + open sky.
// name: layer, x, y, width, height inside the layer, height/width on the card, pictures side by side (four stand two by two), stand-ins further off
const CELLS={
 broad:[0,0,0,.5,.5,1,4,'broadmid','broadfar'],fine:[1,0,0,.5,.5,1,4,'finemid','finefar'],bauhinia:[2,0,0,.5,.5,1,4,'pinkmid','pinkfar'],hedge:[3,0,0,.5,.5,1,4,'finemid','finefar'],palm:[4,0,0,1,1,1],
 grass:[5,0,0,.75,.5,.5],blossom:[5,.75,0,.25,.25,1],litter:[5,.75,.25,.25,.25,1],roots:[5,0,.5,.5,.5,2],fan:[5,.5,.5,.5,.5,1],
 pine:[6,0,0,.5,.5,1,1,'pinemid','pinefar'],cypress:[6,.5,0,.5,.5,1],acacia:[6,0,.5,.5,.5,1,1,'acaciamid','acaciafar'],bamboo:[6,.5,.5,.5,.5,1,1,'finemid','finefar'],
 plumeria:[7,0,0,.5,.5,1],fern:[7,.5,0,.5,.5,1],ivy:[7,0,.5,.5,.5,1],
 red:[7,.5,.5,.25,.25,1],yellow:[7,.75,.5,.25,.25,1],white:[7,.5,.75,.25,.25,1],sprig:[7,.75,.75,.25,.25,1],flame:[7,.5,0,.5,.5,1,1,'acaciamid','acaciafar'],
 broadmid:[8,0,0,.25,.25,1,4],finemid:[8,.5,0,.25,.25,1,4],pinkmid:[8,0,.5,.25,.25,1,2],acaciamid:[8,.5,.5,.25,.25,1,4],
 broadfar:[9,0,0,.25,.25,1,4],finefar:[9,.5,0,.25,.25,1,4],pinkfar:[9,0,.5,.25,.25,1,2],acaciafar:[9,.5,.5,.25,.25,1,4],
 pinemid:[8,0,.75,.25,.25,1,2],pinefar:[9,0,.75,.25,.25,1,2]
}
const NAMES=Object.keys(CELLS),CELL=Object.fromEntries(NAMES.map((k,i)=>[k,i])),LAYERS=10,RELIEF=.6 // height of the relief in the pictures, in half widths of a card
class Sheet{
 // Two canvases drawn together: A colour, B tilt (red right, green up) and coverage (blue).
 constructor(px,fill){this.px=px;const mk=c=>{const e=document.createElement('canvas');e.width=e.height=px;const g=e.getContext('2d');g.fillStyle=c;g.fillRect(0,0,px,px);g.lineCap='round';return g};this.A=mk(fill);this.B=mk('rgb(128,128,0)')}
 cell(x,y,s,seed,fn){const {A,B,px}=this;for(const g of [A,B]){g.save();g.beginPath();g.rect(x*px,y*px,s*px,s*px);g.clip();g.translate(x*px,y*px);g.scale(s*px,s*px)};fn(this,rng(seed));for(const g of [A,B])g.restore()}
 // A leaf from its stalk at x,y: a = direction (0 up, clockwise), l long, w wide, folded along the midrib.
 leaf(x,y,a,l,w,c,{wide=.5,fold=.3,lift=0,rib=.2}={}){
  const {A,B}=this,ca=cos(a),sa=sin(a),X=(u,v)=>x+ca*u+sa*v,Y=(u,v)=>y+sa*u-ca*v
  for(const s of [-1,1]){
   const nx=ca*s*fold+sa*lift,ny=-(sa*s*fold-ca*lift);A.fillStyle=rgb(c,1+s*.07);B.fillStyle=`rgb(${128+nx*127|0},${128+ny*127|0},255)`
   for(const g of [A,B]){g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(X(s*w,l*wide),Y(s*w,l*wide),X(0,l),Y(0,l));g.closePath();g.fill()}
  }
  if(rib){A.strokeStyle=rgb(c,1+rib);A.lineWidth=max(.0022,w*.07);A.beginPath();A.moveTo(x,y);A.lineTo(X(0,l*.9),Y(0,l*.9));A.stroke()}
 }
 line(pts,w,c,tilt=0){const {A,B}=this;A.strokeStyle=rgb(c,1);B.strokeStyle=`rgb(${128+tilt*127|0},128,255)`;for(const g of [A,B]){g.lineWidth=w;g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.stroke()}}
 dot(x,y,r,c){const {A,B}=this;A.fillStyle=rgb(c,1);B.fillStyle='rgb(128,128,255)';for(const g of [A,B]){g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}}
}
const rgb=(c,k)=>`rgb(${min(255,c[0]*k)|0},${min(255,c[1]*k)|0},${min(255,c[2]*k)|0})`
const tone=(r,list,v=.16)=>{const c=r.pick(list),k=r.range(1-v,1+v)*.88,l=c[0]*.3+c[1]*.59+c[2]*.11;return [mix(l,c[0],.8)*k,mix(l,c[1],.8)*k*r.range(.97,1.03),mix(l,c[2],.8)*k]} // a shade off the pure colour: paint is always too green
const PAINT={
 pine(q,r){
  const tuft=(x,y,a)=>{for(let i=0;i<44;i++){const b=a+r.range(-1.25,1.25),l=r.range(.12,.19),c=tone(r,[[70,88,50],[82,99,57],[60,78,47],[94,103,60]]),e=r.range(-.03,.03);q.line([[x,y],[x+sin(b)*l*.55+e*.4,y-cos(b)*l*.55],[x+sin(b)*l+e,y-cos(b)*l+l*.06]],.0042,c,sin(b)*.4)}}
  const tips=[[.5,.24,0]];for(let i=0;i<7;i++){const s=i&1?1:-1,y=.8-i*.075;tips.push([.5+s*r.range(.16,.3)*(1-i*.04),y-r.range(.1,.2),s*r.range(.5,1)])}
  for(const [x,y] of tips)q.line([[.5,min(.98,y+.28)],[mix(.5,x,.6),y+.1],[x,y]],.011,[96,78,60]);q.line([[.5,1],[.5,.24]],.016,[92,74,58])
  for(const [x,y,a] of tips){tuft(x,y,a);tuft(mix(.5,x,.72),y+.075,a*.7)}
 },
 cypress(q,r){
  const spray=(x,y,a,l,d)=>{
   const n=d?9:15,c=tone(r,[[58,78,46],[68,90,50],[50,70,46],[80,98,54]]),ex=x+sin(a)*l,ey=y-cos(a)*l;q.line([[x,y],[ex,ey]],d?.013:.011,c,sin(a)*.5)
   if(d<2)for(let i=1;i<n;i++){const t=i/n,s=i&1?1:-1;spray(mix(x,ex,t),mix(y,ey,t),a+s*r.range(.5,.8),l*(d?.42:.36)*(1.1-t*.8),d+1)}
  }
  for(let i=0;i<6;i++)spray(.5+r.range(-.04,.04),.95-i*.05,(i-2.5)*.42+r.range(-.1,.1),r.range(.62,.86)*(1-abs(i-2.5)*.1),0)
 },
 bamboo(q,r){
  for(let i=0;i<30;i++){
   const x=.5+r.range(-.3,.3),y=.32+r.range(-.24,.24),a=PI+r.range(-1.3,1.3);q.line([[x,y],[x+sin(a)*.06,y-cos(a)*.06]],.004,[128,130,72])
   for(let k=0;k<6;k++)q.leaf(x+sin(a)*.05*k/5,y-cos(a)*.05*k/5,a+(k-2.5)*.27+r.range(-.12,.12),r.range(.13,.2),.03,tone(r,[[92,118,56],[106,130,62],[80,106,52],[138,142,80]]),{wide:.3,fold:.2,rib:.1,lift:r.range(-.3,.3)})
  }
 },
 plumeria(q,r){
  for(let i=0;i<17;i++){const a=i*GOLD+r.range(-.15,.15),k=i/17;q.leaf(.5+sin(a)*.03,.5-cos(a)*.03,a,mix(.47,.26,k)*r.range(.9,1.05),.19,tone(r,[[72,104,48],[84,116,54],[64,94,46],[106,126,62]]),{wide:.62,fold:.24,lift:r.range(-.25,.05),rib:.42})}
  for(let i=0;i<9;i++){const a=i*GOLD*1.7,d=.035+.09*sqrt(i/9),x=.5+sin(a)*d,y=.5-cos(a)*d;for(let k=0;k<5;k++)q.leaf(x,y,a+k*TAU/5,.055,.052,[238,232,214],{wide:.66,fold:.12,rib:0});q.dot(x,y,.014,[228,190,84])}
 },
 // Doubly feathered fronds round a centre: ferns below, flame trees above
 fern(q,r){
  for(let i=0;i<15;i++){
   const a=i*GOLD+r.range(-.12,.12),l=r.range(.36,.49),b=a+r.range(-.35,.35),c=tone(r,[[78,108,50],[90,120,56],[66,96,48]]),n=22;let x=.5,y=.5
   for(let k=1;k<=n;k++){
    const t=k/n,g=mix(a,b,t),X=x+sin(g)*l/n,Y=y-cos(g)*l/n;q.line([[x,y],[X,Y]],.005,[112,112,62]);x=X;y=Y
    if(k>2)for(const s of [-1,1])q.leaf(x,y,g+s*r.range(1.05,1.3),.105*sin(PI*min(1,.12+t*.86)),.02,c,{wide:.35,fold:.16,rib:0,lift:-.2})
   }
  }
 },
 flowers(c){return (q,r)=>{
  for(let i=0;i<44;i++){const x=.5+r.range(-.34,.34);q.leaf(x,.99,(x-.5)*1.5+r.range(-.5,.5),r.range(.24,.6),.085,tone(r,[[72,104,50],[86,116,56],[62,92,46]]),{wide:.55})}
  for(let i=0;i<20;i++){const x=.5+r.range(-.36,.36),y=.2+r()*.42+abs(x-.5)*.4,R=r.range(.045,.075),k=r.range(.86,1.08),n=9;for(let j=0;j<n;j++)q.leaf(x,y,j*TAU/n+i,R,R*.62,[c[0]*k,c[1]*k,c[2]*k],{fold:.2,rib:0});q.dot(x,y,R*.26,[196,150,58])}
 }},
 // Flowers of the Hong Kong orchid tree: five narrow petals, a paler throat
 blossom(q,r){
  for(let i=0;i<13;i++){const a=i*GOLD,d=.37*sqrt((i+.3)/13),x=.5+sin(a)*d,y=.5-cos(a)*d,R=r.range(.1,.135),k=r.range(.82,1.12),t=r()*TAU;for(let j=0;j<5;j++)q.leaf(x,y,t+j*TAU/5+r.range(-.12,.12),R,R*.52,[222*k,134*k,182*k],{wide:.62,fold:.22,lift:r.range(-.3,.1),rib:-.18});q.dot(x,y,R*.14,[240,196,214])}
 },
 fan(q,r){
  q.line([[.5,1],[.5,.55]],.02,[118,120,66])
  for(let i=0;i<46;i++){const a=mix(-2.5,2.5,i/45)+r.range(-.02,.02),l=.45*(1-.12*abs(a)/2.5)*r.range(.94,1.04),c=tone(r,[[80,104,52],[92,116,58],[72,96,50]],.1);q.leaf(.5,.55,a,l*.72,.062,c,{wide:.85,fold:.4,rib:.16})
   const x=.5+sin(a)*l*.6,y=.55-cos(a)*l*.6;for(const s of [-1,1])q.leaf(x,y,a+s*r.range(.03,.09),l*.42,.02,c,{wide:.2,fold:.2,rib:0,lift:-.4})}
 },
 roots(q,r){
  for(let i=0;i<54;i++){
   let x=r.range(.05,.95),y=-.02;const p=[[x,y]],l=r.range(.25,1)*(r()<.3?1:.8),n=9,v=r.range(-.006,.006);for(let k=0;k<n;k++){x+=v+r.range(-.007,.007);y+=l/n;p.push([x,y])}
   const c=tone(r,[[104,82,64],[90,72,58],[122,98,76],[78,64,54]],.12),w=r.range(.005,.017)*(r()<.12?1.8:1);q.line(p,w,c,r.range(-.5,.5));if(r()<.6)for(let k=0;k<5;k++)q.line([[x,y-.01],[x+r.range(-.03,.03),min(.995,y+r.range(.02,.07))]],.0035,c)
  }
 }
}
// The outline of a leaf: how far a point at x (0 midrib, 1 widest), t (0 stalk, 1 tip) lies inside it.
// 0 fig: blunt oval, 1 camphor: pointed, 2 orchid tree: two round lobes, 3 box and other small leaves, 4 sickle of the slope acacia, 5 climbing fig and ivy: heart
const OUTLINE=`float outline(int k,float x,float t){
 if(k==2){float y=t-.17*(1.-smoothstep(0.,.42,x)),w=sqrt(max(0.,1.-sq(2.*t-1.)))*1.12;return w*step(0.,.88-t+x*.35)-x*(y<0.?9.:1.);}
 if(k==5)return min(1.,pow(max(0.,sin(3.14159*pow(t,.56))),.62)*1.05)*mix(1.,.86,smoothstep(.55,.62,t)*(1.-smoothstep(.62,.8,t)))-x;
 return pow(max(0.,sin(3.14159*pow(t,k==1?.72:k==4?.95:.86))),k==0?.72:k==3?.66:k==4?.8:.95)-x;
}
`
// Colour of a blade of each shape: age 0 old, 1 young, below 0 withered
const BLADE=`const vec3 OLD[6]=vec3[6](vec3(.031,.059,.026),vec3(.040,.068,.028),vec3(.047,.080,.037),vec3(.036,.067,.026),vec3(.050,.072,.033),vec3(.036,.066,.027)),NEW[6]=vec3[6](vec3(.072,.118,.036),vec3(.092,.130,.042),vec3(.079,.126,.050),vec3(.079,.126,.036),vec3(.092,.120,.046),vec3(.084,.123,.040));
vec3 blade(int k,float age,float q){return age<-.5?mix(vec3(.22,.15,.03),vec3(.11,.065,.03),step(.25,q)):mix(OLD[k],NEW[k],age);}
`
// shape, length and width of a leaf in half widths of the card, leaves on a twig, distance of two leaves, how far they stand off the twig, how thickly they grow
const GROW={broad:[0,.235,.122,8,.36,.95,1.05],fine:[1,.2,.094,9,.34,.9,1.05],bauhinia:[2,.205,.215,7,.44,.9,1.1],hedge:[3,.165,.1,8,.36,.95,1.25],acacia:[4,.3,.044,12,.2,.7,1],sprig:[3,.2,.13,7,.36,1,1.3],pine:[4,.30,.020,15,.085,.62,.58]}
// One picture: size = that of its leaves (1 one spray, .56 a branch, .36 a bough). Returns rows of 16 numbers, lowest leaves first. The twigs grow over
// lumps of unequal size, each a little higher or lower than the one it hangs on to: that makes ragged outlines and shade between the lumps.
function grow(name,cell,pic,size,seed,out){
 const r=rng(seed),[,X,Y,w,h]=CELLS[cell],[k,l0,w0,n,gap,off,thick]=GROW[name],cx=(X+w*((pic&1)+.5))*2-1,cy=(Y+h*((pic>>1)+.5))*2-1,l=l0*size,b=w0*size
 const base=size>.9?.5:size>.5?.34:.25,lumps=[],G=20,full=new Uint8Array(G*G),cell1=v=>min(G-1,max(0,floor((v+1)*G/2)));let held=0
 for(let t=0;t<600&&held<.62*G*G;t++){
  const [x,y,R,z]=lumps.length?r.pick(lumps):[r.range(-.35,.35),r.range(-.35,.35),0,.2],q=base*r.range(.55,1.35),a=r()*TAU,d=(R+q)*(lumps.length?r.range(.62,.92):0),X=x+cos(a)*d,Y=y+sin(a)*d;if(max(abs(X),abs(Y))+q*.75>.95||hypot(X,Y)+q*.6>1.08)continue
  const news=[];for(let j=cell1(Y-q),J=cell1(Y+q);j<=J;j++)for(let i=cell1(X-q),I=cell1(X+q);i<=I;i++){const u=(i+.5)/G*2-1-X,v=(j+.5)/G*2-1-Y;if(!full[j*G+i]&&u*u+v*v<q*q)news.push(j*G+i)}
  if(news.length<max(1.4,.3*PI*q*q*G*G/4))continue // a lump that lies on others adds nothing
  for(const i of news)full[i]=1;held+=news.length;lumps.push([X,Y,q,min(.38,max(0,z+r.range(-.28,.22))),Math.exp(r.range(-.3,.26)),r()<.2?r.range(.25,.6):0])
 }
 const B=[],put=(x,y,z,a,l,b,roll,rise,droop,tone,age,gx,gy,k)=>{const ex=x+cos(a)*l,ey=y+sin(a)*l;if(max(abs(x),abs(y),abs(ex),abs(ey))<.975)B.push(cx+x*w,cy-y*w,a,w, l,b,roll,rise, droop,max(0,z),tone,age, gx,gy,k,r())}
 for(const [lx,ly,R,z0,shade,young] of lumps)for(let j=0,twigs=max(3,Math.round(thick*(size<.5?3.6:4.5)*R*R/(n*l*b)));j<twigs;j++){
  const u=sqrt((j+.4)/twigs),a0=j*GOLD+r.range(-.3,.3),q=R*.8*u,len=n*gap*l,a=a0+r.range(-.9,.9),turn=r.range(-.7,.7),tw=shade*Math.exp(r.range(-.16,.16)),up=r.range(-.11,.09)*sqrt(size)
  let x=lx+cos(a0)*q-cos(a)*len*.6,y=ly+sin(a0)*q-sin(a)*len*.6
  for(let i=0;i<n;i++){
   const f=i/(n-1),dir=a+turn*f,gx=(x-lx)/R,gy=(y-ly)/R,z=z0+up+R*.8*sqrt(max(.02,1-min(1,gx*gx+gy*gy)))-R*.3,side=i&1?1:-1,last=i===n-1,out=sat(z/RELIEF)
   if(size>.5)put(x,y,z-.02*size,dir,gap*l*1.15,.022*size,0,0,0,tw,0,gx*.5,gy*.5,9)
   const age=r()<.0025*size?-1:last||r()<.05+.3*f*out?r.range(.3,1):young+r.range(0,.22)
   put(x,y,z+r.range(-.03,.04)*size,last?dir:dir+side*r.range(off*.62,off*1.3),l*r.range(.78,1.12)*(i?1:.8),b*r.range(.85,1.12),r.range(-.8,.8),r.range(-.3,.6),r.range(.1,.8),tw*Math.exp(r.range(-.32,.32))*(.42+.66*out),age,gx*.8,gy*.8,k)
   x+=cos(dir)*gap*l;y+=sin(dir)*gap*l
  }
 }
 const m=B.length/16,order=ranked(m,i=>B[i*16+9]),A=new Float32Array(B.length);for(let i=0;i<m;i++)for(let c=0,p=order[i]*16;c<16;c++)A[i*16+c]=B[p+c];out.push(A)
}
// Creeper on a wall: leaves hang like shingles, the upper ones over the lower
function shingle(cell,seed,out){
 const r=rng(seed),[,X,Y,w,h]=CELLS[cell],cx=(X+w/2)*2-1,cy=(Y+h/2)*2-1,n=17,o=[r()*9,r()*9],B=[]
 for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
  const x=((i+(j&1)*.5+r.range(-.42,.42))/n)*2-1,y=((j+r.range(-.4,.4))/n)*2-1,a=Math.atan2(y,x),d=hypot(x,y),e=.8+.13*sin(a*5+o[0])+.09*sin(a*11+o[1]);if(d>e-r()*.2||r()<.1)continue
  const l=r.range(.13,.21),q=-PI/2+r.range(-.7,.7);if(abs(y+sin(q)*l)>.97||abs(x)>.95)continue
  B.push(cx+x*w,cy-y*w,q,w, l,l*r.range(.85,1.1),r.range(-.5,.5),r.range(.1,.7), r.range(.3,.9),.12+.2*r()+.1*(j/n),Math.exp(r.range(-.35,.35)),r()<.14?r.range(.4,1):r()<.03?-1:r.range(0,.2), 0,0,5,r())
 }
 out.push(new Float32Array(B))
}
// What lies under trees: withered leaves, here and there a green one, thinning out towards the edge
function litter(cell,seed,out){
 const r=rng(seed),[,X,Y,w,h]=CELLS[cell],cx=(X+w/2)*2-1,cy=(Y+h/2)*2-1,B=[];for(let i=0;i<74;i++){const a=r()*TAU,q=.86*Math.pow(r(),.62),l=r.range(.10,.2),d=r()*TAU,x=cos(a)*q,y=sin(a)*q;if(max(abs(x+cos(d)*l),abs(y+sin(d)*l))>.96)continue
  B.push(cx+x*w,cy-y*w,d,w, l,l*r.range(.42,.6),r.range(-.9,.9),r.range(-.2,.5), r.range(-.6,.8),.02+.12*r(),Math.exp(r.range(-.75,.35)),r()<.9?-1:r.range(0,.6), 0,0,r()<.5?1:r()<.5?0:3,r())}
 out.push(new Float32Array(B))
}
async function leafTextures(engine){
 const r=engine.r,Z=engine.tier.tex,dir=engine.base+'textures/'
 // Every level of both textures is drawn here instead of being averaged down, so that small pictures keep the light and dark of their leaves
 const mk=(size,srgb)=>{const n=Math.round(Math.log2(size))+1,rt=new T.WebGLArrayRenderTarget(size,size,LAYERS,{depthBuffer:false,generateMipmaps:false,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,wrapS:T.ClampToEdgeWrapping,wrapT:T.ClampToEdgeWrapping,colorSpace:srgb?T.SRGBColorSpace:T.NoColorSpace,anisotropy:4});rt.texture.mipmaps=Array.from({length:n},()=>({}));return rt}
 const col=mk(Z,true),nrm=mk(Z>>1,false)
 const tex=(img,srgb)=>{const t=new T.Texture(img);t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.flipY=false;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=2;t.needsUpdate=true;return t}
 const load=async(n,srgb)=>tex(await bitmap(dir+n+'.webp'),srgb),files=Promise.all([load('palm',true),load('grassblades',true)])
 // The painted cells: conifers and bamboo on one sheet, garden plants on the next, roots and fan leaf on the last
 const px=min(1024,Z),a=new Sheet(px,'rgb(78,96,54)'),b=new Sheet(px,'rgb(74,100,50)'),c=new Sheet(px,'rgb(92,88,62)')
 a.cell(0,0,.5,11,PAINT.pine);a.cell(.5,0,.5,12,PAINT.cypress);a.cell(.5,.5,.5,14,PAINT.bamboo)
 b.cell(0,0,.5,21,PAINT.plumeria);b.cell(.5,0,.5,22,PAINT.fern);b.cell(.5,.5,.25,24,PAINT.flowers([182,44,40]));b.cell(.75,.5,.25,25,PAINT.flowers([222,176,58]));b.cell(.5,.75,.25,26,PAINT.flowers([226,214,206]))
 c.cell(.75,0,.25,33,PAINT.blossom);c.cell(0,.5,.5,31,PAINT.roots);c.cell(.5,.5,.5,32,PAINT.fan)
 const sheets=[a,b,c].map(s=>[tex(s.A.canvas,true),tex(s.B.canvas,false)]),[palm,grass]=await files
 // First each layer in full, on a tray: colour times coverage, and tilt and height
 const tray=target(Z,Z,{count:2,mips:true}),auto=r.autoClear;r.autoClear=false
 const lay=new Pass('leaf-layer',`uniform sampler2D ta,tb;uniform vec4 uR;uniform float uK;void main(){vec2 u=uR.xy+vUv*uR.zw;vec4 a=texture(ta,u),b=texture(tb,u);float c=uK>.5?b.b:a.a;oColor=vec4(a.rgb*c,c);o1=vec4(uK>.5?b.rg*c:vec2(.5*c),.5*c,c);}`,{ta:U(null),tb:U(null),uR:U(new T.Vector4()),uK:U(0)},{outputs:2})
 const put=(t,k,src,dst)=>{lay.u.ta.value=t[0];lay.u.tb.value=t[1];lay.u.uR.value.set(...src);lay.u.uK.value=k;tray.viewport.set(...dst.map(v=>v*Z));lay.render(r,tray)}
 const quad=new T.PlaneGeometry(1,1),mat=new T.ShaderMaterial({name:'leaf-press',glslVersion:T.GLSL3,depthTest:false,depthWrite:false,side:T.DoubleSide,blending:T.NoBlending,toneMapped:false,
  vertexShader:`in vec4 aP,aQ,aR,aS;out vec3 vL;flat out vec4 vA,vB;flat out vec2 vD;
   void main(){float s=uv.x*2.-1.,t=uv.y,ro=aQ.z,ri=aQ.w,dr=aR.x;vec2 d=vec2(cos(aP.z),sin(aP.z)),e=vec2(-d.y,d.x),q=d*t*aQ.x/sqrt(1.+ri*ri*.6)+e*s*aQ.y*.5*cos(ro);
    vL=vec3(s,t,aR.y+aQ.x*(ri*t-dr*t*t)*.5+s*aQ.y*.5*sin(ro));vA=vec4(ro,ri,dr,aR.z);vB=vec4(aR.w,aS.xyz);vD=d;gl_Position=vec4(aP.xy+vec2(q.x,-q.y)*aP.w,0.,1.);}`,
  fragmentShader:`precision highp float;in vec3 vL;flat in vec4 vA,vB;flat in vec2 vD;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;float sq(float x){return x*x;}
   ${OUTLINE}
   ${BLADE}   void main(){
    float x=abs(vL.x),t=vL.y;int k=int(vB.w+.5);vec3 c;vec2 n=vec2(0.);
    if(k==9)c=vec3(.085,.066,.044)*vA.w;
    else{
     if(outline(k,x,t)<0.)discard;
     float rib=1.-smoothstep(.02,k==4?.3:.11,x),v=t*(k==4?0.:7.)-x*2.4,vein=smoothstep(.36,.5,abs(fract(v)-.5)),age=vB.x;
     c=blade(k,age,fract(vA.w*7.))*vA.w*(1.+.5*rib-.10*vein)*(.9+.2*(1.-x));
     n=vec2(-sign(vL.x)*(k==4?.12:.26)-tan(vA.x)*.75,-(vA.y-2.*vA.z*t)*.75);
    }
    vec3 m=normalize(vec3(vD*n.y+vec2(-vD.y,vD.x)*n.x+vB.yz,1.));o0=vec4(c,1.);o1=vec4(m.xy*.5+.5,clamp(vL.z/${RELIEF.toFixed(2)},0.,1.),1.);
   }`})
 const scene=new T.Scene(),cam=new T.Camera();scene.matrixWorldAutoUpdate=false
 const press=rows=>{const A=new Float32Array(rows.reduce((s,a)=>s+a.length,0)),n=A.length/16;let at=0;for(const a of rows){A.set(a,at);at+=a.length}const g=new T.InstancedBufferGeometry(),b=new T.InstancedInterleavedBuffer(A,16);g.index=quad.index;g.setAttribute('position',quad.attributes.position);g.setAttribute('uv',quad.attributes.uv);['aP','aQ','aR','aS'].forEach((k,i)=>g.setAttribute(k,new T.InterleavedBufferAttribute(b,4,i*4)));g.instanceCount=n
  const m=new T.Mesh(g,mat);m.frustumCulled=false;scene.clear();scene.add(m);tray.viewport.set(0,0,Z,Z);r.setRenderTarget(tray);r.render(scene,cam);g.dispose()}
 // Then its levels. A pixel stands out from its surroundings as much as a single leaf would, and as many of them stay covered as before.
 // What lies lower than the leaves around it sees less of the sky.
 const level=new Pass('leaf-level',`uniform sampler2D ta,tb;uniform vec4 uK; // level on the tray, which texture, gain, radius of the shade as a level
  void main(){float l=uK.x;vec4 a=textureLod(ta,vUv,l),m=textureLod(ta,vUv,l+2.),f=textureLod(ta,vUv,l+4.);float c=clamp(m.a+(a.a-m.a)*uK.z,0.,1.);
   vec3 F=f.rgb/max(f.a,.001),M=m.a>.02?m.rgb/m.a:F;
   if(uK.y<.5){vec3 A=a.a>.02?a.rgb/a.a:M;oColor=vec4(max(M+(A-M)*uK.z,M*.25),c);return;}
   vec4 b=textureLod(tb,vUv,l),n=textureLod(tb,vUv,l+2.),g=textureLod(tb,vUv,l+4.);vec3 G=f.a>.001?g.rgb/f.a:vec3(.5),N=m.a>.02?n.rgb/m.a:G,B=a.a>.02?b.rgb/a.a:N;B=clamp(N+(B-N)*uK.z,0.,1.);
   oColor=vec4(B.xy,B.z,B.z*c);}`,{ta:U(tray.textures[0]),tb:U(tray.textures[1]),uK:U(new T.Vector4())})
 const finish=layer=>{for(const [rt,n] of [[col,0],[nrm,1]])for(let k=0,s=rt.width;s>=1;k++,s>>=1){level.u.uK.value.set(k+n,n,1+.3*min(4,k+n),0);rt.viewport.set(0,0,s,s);level.render(r,rt,layer,k)}}
 const all=[0,0,1,1],start=()=>{r.setRenderTarget(tray);r.setClearColor(0,0);r.clear(true,false,false)}
 for(let i=0;i<LAYERS;i++){
  start();const rows=[]
  if(i<4)for(let v=0;v<4;v++)grow(NAMES[i],NAMES[i],v,1,11+i*7+v,rows)
  if(i===4)put([palm,palm],0,all,all);if(i===5){put(sheets[2],1,all,all);put([grass,grass],0,all,[0,0,.75,.5])}if(i===6)put(sheets[0],1,all,all);if(i===7)put(sheets[1],1,all,all)
  if(i===6)grow('acacia','acacia',0,1,61,rows);if(i===7){grow('sprig','sprig',0,1,71,rows);shingle('ivy',72,rows)}if(i===5)litter('litter',51,rows)
  if(i>7)['broad','fine','bauhinia','acacia','pine'].forEach((k,j)=>{for(let v=0;v<(j===2||j===4?2:4);v++)grow(k,(j===2?'pink':k)+(i===8?'mid':'far'),v,i===8?.56:.36,101+i*50+j*9+v,rows)})
  if(rows.length)press(rows);finish(i)
 }
 r.autoClear=auto;r.setRenderTarget(null);for(const t of [palm,grass,...sheets.flat()]){t.image.close?.();t.dispose()};lay.dispose();level.dispose();mat.dispose();quad.dispose();tray.dispose()
 return {tLeaf:U(col.texture),tLeafN:U(nrm.texture)}
}

// ---------------------------------------------------------------------------------------------------------------------
// Plant models
const STYLE={bark:0,fig:1,palm:2,shaft:3,culm:4,pot:5,glaze:6,soil:7,core:8,pale:9,pinebark:10,fibre:11}
const unit=(x,y,z)=>{const l=hypot(x,y,z)||1;return [x/l,y/l,z/l]}
const LOOSE=new Set(['broad','fine','bauhinia','hedge','acacia'].map(k=>CELL[k])),SPRAY=8 // clusters that are drawn leaf by leaf near the camera, in groups of this many
const SKY=(()=>{const d=new Float64Array(32);for(let i=0;i<8;i++){const y=1-(i+.5)/8*1.25,a=i*GOLD,c=sqrt(max(0,1-y*y));d.set([cos(a)*c,y,sin(a)*c,max(.25,.55+y*.6)],i*4)}return d})() // eight directions of the sky and their weights
class Model{
 constructor(seed,o={}){this.r=rng(seed);this.cards=[];this.fronds=[];this.wood=[];this.balls=[];this.tint=[1,1,1];this.flex=1;this.reach=0;this.air=.55;this.least=23.5;Object.assign(this,o)}
 // A leaf card: h = half its width, n = the way its face looks, c = the way the crown faces there, up = keeps standing
 card(cell,p,h,n,{roll=this.r()*TAU,bend=.22,up=0,c,ao=1,of}={}){this.cards.push({cell:CELL[cell],p,h,n:unit(...n),roll,bend,up,c:unit(...(c||n)),ao,of})} // of = the clump it belongs to
 // A frond from its foot along d, drooping by a total angle, folded along its rib
 frond(cell,p,l,d,{droop=1.2,fold=.5,wide=.8,ao=1}={}){d=unit(...d);const k=d[1],c=unit(-d[0]*k,1-k*k+1e-3,-d[2]*k);this.fronds.push({cell:CELL[cell],p,h:l,n:d,roll:0,bend:droop,up:fold,c,ao,wide})}
 // Wood along points [x,y,z,radius]
 run(pts,style=0){
  const n=pts.length,t=pts.map((p,i)=>{const a=pts[max(0,i-1)],b=pts[min(n-1,i+1)];return unit(b[0]-a[0],b[1]-a[1],b[2]-a[2])}),m=unit(pts[n-1][0]-pts[0][0],pts[n-1][1]-pts[0][1],pts[n-1][2]-pts[0][2]).map(abs),ref=m[0]<=m[1]&&m[0]<=m[2]?0:m[2]<=m[1]?2:1
  let v=this.r()*1.2;for(let i=1;i<n;i++){const a=pts[i-1],b=pts[i],l=hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);this.wood.push({a,b,ta:t[i-1],tb:t[i],va:v,vb:v+=l,style,ref})}
 }
 // Light that reaches each card through the leaf masses around it. In a big crown it is worked out at seven points of each clump; the cards take theirs from between.
 shade(){
  const n=this.balls.length*4,B=new Float64Array(n);this.balls.forEach((b,i)=>B.set([b[0],b[1],b[2],b[3]*b[3]],i*4))
  const open=(px,py,pz)=>{let s=0,w=0
   for(let k=0;k<32;k+=4){const dx=SKY[k],dy=SKY[k+1],dz=SKY[k+2];let l=0
    for(let i=0;i<n;i+=4){const x=B[i]-px,y=B[i+1]-py,z=B[i+2]-pz,q=x*dx+y*dy+z*dz,e=B[i+3]-(x*x+y*y+z*z-q*q);if(e>0){const h=sqrt(e);if(q+h>0)l+=q>h?2*h:q+h}}
    s+=Math.exp(-l*this.air)*SKY[k+3];w+=SKY[k+3]}
   return s/w}
  const known=this.balls.map(()=>null),near=(i,p)=>{const [x,y,z,q]=this.balls[i],R=q*.9;let k=known[i];if(!k){const o=open(x,y,z);k=known[i]=[o];for(let a=0;a<3;a++){const u=open(x+(a===0?R:0),y+(a===1?R:0),z+(a===2?R:0)),v=open(x-(a===0?R:0),y-(a===1?R:0),z-(a===2?R:0));k.push((u-v)/2,(u+v)/2-o)}}
   let s=k[0];for(let a=0;a<3;a++){const t=(p[a]-this.balls[i][a])/R;s+=k[1+a*2]*t+k[2+a*2]*t*t}return s}
  for(const c of this.cards)c.ao*=mix(.30,1,Math.pow(min(1,max(.004,c.of===undefined?open(...c.p):near(c.of,c.p))),.85))
  if(this.leaves)for(const w of this.wood)w.ao=mix(.14,1,Math.pow(open((w.a[0]+w.b[0])/2,(w.a[1]+w.b[1])/2,(w.a[2]+w.b[2])/2),.85))
 }
 finish(){
  if(this.balls.length)this.shade()
  // Order: every first part of the list covers the whole plant, lit cards first
  const L=this.cards;let R=.1,lo=1e9,hi=0;for(const c of [...L,...this.fronds.map(f=>({p:[f.p[0]+f.n[0]*f.h*.8,f.p[1],f.p[2]+f.n[2]*f.h*.8],h:f.h*.2}))]){R=max(R,hypot(c.p[0],c.p[2])+c.h);lo=min(lo,c.p[1]-c.h);hi=max(hi,c.p[1]+c.h)}
  for(const w of this.wood){hi=max(hi,w.b[1]);lo=min(lo,max(0,w.a[1]))}
  const n=L.length,X=new Float32Array(n*3),order=ranked(n,i=>9-(L[i].cell===CELL.blossom?L[i].ao*.82:L[i].ao)),left=new Int32Array(n),seen=new Int32Array(8192),out=[];let m=n,pass=0
  for(let k=0;k<n;k++){const p=L[order[k]].p;left[k]=k;X[k*3]=p[0];X[k*3+1]=p[1];X[k*3+2]=p[2]}
  for(let g=R*1.2;m;g*=.74){pass++;const q=1/g;let w=0;for(let j=0;j<m;j++){const k=left[j],h=(Math.imul(Math.round(X[k*3]*q),73856093)^Math.imul(Math.round(X[k*3+1]*q),19349663)^Math.imul(Math.round(X[k*3+2]*q),83492791))&8191;if(g>.05&&seen[h]===pass)left[w++]=k;else{seen[h]=pass;out.push(L[order[k]])}}m=w}
  this.cards=out;const W=this.wood;this.wood=Array.from(ranked(W.length,i=>9-max(W[i].a[3],W[i].b[3])),i=>W[i])
  // The loose clusters once more, sorted into groups of neighbours: only the groups near the camera are drawn leaf by leaf
  this.near=[];if(this.leaves){
   const P=[0,1,2].map(k=>Float32Array.from(out,c=>c.p[k])),I=Int32Array.from(out.map((c,i)=>i).filter(i=>!out[i].up&&LOOSE.has(out[i].cell))),go=(a,b)=>{
    let wide=-1,k=0;const m=[0,0,0];for(let j=0;j<3;j++){const q=P[j];let u=1e9,v=-1e9,s=0;for(let i=a;i<b;i++){const x=q[I[i]];if(x<u)u=x;if(x>v)v=x;s+=x}m[j]=s/(b-a);if(v-u>wide){wide=v-u;k=j}}
    if(b-a<=SPRAY){let r=0;const l=I.slice(a,b);for(const i of l)r=max(r,hypot(P[0][i]-m[0],P[1][i]-m[1],P[2][i]-m[2])+out[i].h);this.near.push({l,m,r});return}
    const h=a+Math.ceil((b-a)/2/SPRAY)*SPRAY;parted(I,P[k],a,b-1,h);go(a,h);go(h,b)}
   if(I.length)go(0,I.length)}
  this.R=R;this.mid=(lo+hi)/2;this.top=hi;this.h=L.reduce((s,c)=>s+c.h,0)/max(1,L.length)||.5;this.reach||=this.h*30
  return this
 }
}
// Crown of a leafy tree. Some boughs have grown out further than others; each carries a patch of leaf clumps of different sizes, and between the
// patches the crown is open. The clumps are joined to the stem by the shortest natural limbs. bare = share of the clumps that have lost their leaves.
function leafy(M,o){
 M.leaves=true;const r=M.r,{H,W,low,cell,cell2,h,fork=.3,style=0,tip=.045,stems=1,lean=.04,flat=.8,up=.35,sag=.45,twigs=3,inner=.18,boughs=0,rough=.2,bare=0}=o,part=boughs?2.5:1,n=Math.round(o.n*part),ball=o.ball/sqrt(part),per=o.per/part
 const cy=mix(low,H,.4),rx=W/2,top=H-cy,bot=cy-low,ph=r()*TAU,B=M.balls
 const clump=(e,a,k,q)=>{const c=sqrt(max(0,1-e*e));B.push([cos(a)*c*max(.2,rx-q*.75)*k,cy+e*(e>0?max(.2,top-q*flat*.8):max(.2,bot-q*.3))*min(1.06,k),sin(a)*c*max(.2,rx-q*.75)*k,q,a+r.range(-.9,.9),boughs?r.range(1,1.5):1,flat*(boughs?r.range(.7,1.12):1)])} // centre, radius, the way it is drawn out, how far, height against width
 if(boughs)for(let j=0,left=n;j<boughs;j++){
  const m=j===boughs-1?max(3,left):max(3,Math.round(n/boughs*r.range(.55,1.5))),e0=1-(1+sag)*(j+.35)/boughs,a0=j*GOLD+ph+r.range(-.3,.3),k0=1+r.range(-1.1,.5)*rough,wide=r.range(.9,1.2)*2.6/sqrt(boughs);left-=m
  for(let i=0;i<m;i++){const u=sqrt((i+.15)/m)*wide,b=i*GOLD+a0*3,e=max(-sag,min(.995,e0+u*cos(b)*.62));clump(e,a0+u*sin(b)*.85/max(.4,sqrt(1-e*e)),k0*(1-.10*u*u)*r.range(.8,1.08),ball*r.range(.6,1.35)*(1.1-.2*u))}
 }else for(let i=0;i<n;i++){const a=i*GOLD+ph+r.range(-.25,.25);clump(1-(1+sag)*(i+.4)/n,a,r.range(.84,1.06)*(1+(o.lob??.16)*sin(a*2+ph)+(o.lob??.16)*.6*sin(a*3-ph*2)),ball*r.range(.78,1.22))}
 // The clumps of a low bush hang together: one that lies apart moves up to its neighbour, for the twig between them is too thin to be seen and it would float in the air
 if(o.knit){const L=[...B].sort((a,b)=>hypot(a[0],a[1]-cy,a[2])-hypot(b[0],b[1]-cy,b[2]));for(let i=1;i<L.length;i++){const b=L[i];let gap=1e9,g=null;for(let j=0;j<i;j++){const a=L[j],d=hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])-a[3]-b[3];if(d<gap){gap=d;g=a}}
  if(gap>0){const t=gap/hypot(b[0]-g[0],b[1]-g[1],b[2]-g[2]);for(let k=0;k<3;k++)b[k]+=(g[k]-b[k])*t}}}
 // Wood: a tree of nodes; the load each one carries decides its thickness
 const N=[],add=(x,y,z,p)=>{const g=p<0?null:N[p],a=g?x-g.x:0,b=g?y-g.y:0,c=g?z-g.z:0,d=g?1/(hypot(a,b,c)+.01):0;return N.push({x,y,z,p,l:0,m:-1,a:a*d,b:b*d,c:c*d})-1},fy=fork*H
 for(let s=0;s<stems;s++){const a=ph+s*TAU/stems,o=stems>1?.16:0,sp=stems>1?.16*fy+.1:0,lx=r.range(-lean,lean)*H,lz=r.range(-lean,lean)*H;let p=-1;for(let k=0;k<=4;k++){const t=k/4;p=add(cos(a)*(o+sp*t)+lx*t*t+r.range(-.03,.03)*fy*t,mix(-.5,fy*r.range(.9,1.05),t),sin(a)*(o+sp*t)+lz*t*t+r.range(-.03,.03)*fy*t,p)}}
 const ends=[]
 for(const b of [...B].sort((a,b)=>hypot(a[0],a[1]-fy,a[2])-hypot(b[0],b[1]-fy,b[2]))){
  let best=0,bd=1e9;for(let j=0;j<N.length;j++){const q=N[j];if(q.y<fy*.72)continue;const x=b[0]-q.x,y=b[1]-q.y,z=b[2]-q.z,L=hypot(x,y,z)+.01,c=L*1.5-.32*(x*q.a+y*q.b+z*q.c)-.18*y;if(c<bd){bd=c;best=j}}
  const q=N[best],g=q.p<0?{x:q.x,y:q.y-1,z:q.z}:N[q.p],d=unit(q.x-g.x,q.y-g.y,q.z-g.z),e=[b[0],b[1]-b[3]*.2,b[2]],L=hypot(e[0]-q.x,e[1]-q.y,e[2]-q.z),m=max(2,Math.round(L/1.05)),on=L*.40*max(.12,((e[0]-q.x)*d[0]+(e[1]-q.y)*d[1]+(e[2]-q.z)*d[2])/L),c=[q.x+d[0]*on+(e[0]-q.x)*.1,q.y+d[1]*on+(e[1]-q.y)*.1+L*.03,q.z+d[2]*on+(e[2]-q.z)*.1];let p=best
  for(let k=1;k<=m;k++){const t=k/m,u=1-t,j=t<1?L*.035:0;p=add(q.x*u*u+2*u*t*c[0]+e[0]*t*t+r.range(-j,j),q.y*u*u+2*u*t*c[1]+e[1]*t*t+r.range(-j,j),q.z*u*u+2*u*t*c[2]+e[2]*t*t+r.range(-j,j),p)}
  N[p].l=tip*tip*(b[3]/ball)**2;ends.push([p,b])
 }
 for(let i=N.length-1;i>=0;i--){const q=N[i];if(!q.l)q.l=tip*tip*.5;if(q.p>=0){const g=N[q.p];g.l+=q.l;if(g.m<0||N[g.m].l<q.l)g.m=i}}
 const rad=q=>sqrt(q.l),dir=(a,b)=>unit(b.x-a.x,b.y-a.y,b.z-a.z),axis=i=>{const q=N[i],a=q.p<0?null:dir(N[q.p],q),b=q.m<0?null:dir(q,N[q.m]);return a&&b?unit(a[0]+b[0],a[1]+b[1],a[2]+b[2]):a||b}
 const len=[];N.forEach((q,i)=>{const g=q.p<0?null:N[q.p];len[i]=g?len[q.p]+hypot(q.x-g.x,q.y-g.y,q.z-g.z):r()*1.2;q.f=g&&g.m===i&&g.p>=-1?g.f??2:null;if(q.f==null){const d=q.m<0?g?dir(g,q):[0,1,0]:g?dir(g,N[q.m]):dir(q,N[q.m]),a=d.map(abs);q.f=g?a[0]<=a[1]&&a[0]<=a[2]?0:a[2]<=a[1]?2:1:0}})
 N.forEach((q,i)=>{if(q.p<0)return;const g=N[q.p],main=g.m===i,R=rad(q),A=main?rad(g):min(rad(g),R*1.18);M.wood.push({a:[g.x,g.y,g.z,A],b:[q.x,q.y,q.z,q.m<0?R*.3:R],ta:main?axis(q.p):dir(g,q),tb:axis(i),va:len[q.p],vb:len[i],style,ref:q.f})})
 M.nodes=N;M.rad=rad
 for(const [p,b] of ends){
  const q=N[p],dead=r()<bare,ox=b[0]/rx,oy=(b[1]-cy)/top,oz=b[2]/rx,m=dead?0:Math.round(per*(b[3]/ball)**2)
  for(let i=0,l=dead?twigs+5:boughs?Math.ceil(twigs*.6):twigs;i<l;i++){const d=unit(r.range(-1,1)+ox,r.range(-.5,1)+oy*.5,r.range(-1,1)+oz),l=b[3]*(dead?r.range(.8,1.5):r.range(.6,.9));M.run([[q.x,q.y,q.z,tip*.55],[q.x+d[0]*l*.5,q.y+d[1]*l*.5+l*.05,q.z+d[2]*l*.5,tip*.36],[q.x+d[0]*l,q.y+d[1]*l*flat,q.z+d[2]*l,tip*.15]],style)}
  const wx=cos(b[4]),wz=sin(b[4]),e1=b[5],e2=1/sqrt(b[5]),of=B.indexOf(b)
  for(let i=0;i<m;i++){
   const e=1-(boughs?1.72:2)*(i+.5)/m,a=i*GOLD+p,c=sqrt(1-e*e),d=unit(cos(a)*c+ox*.55,e+up*.7+oy*.35,sin(a)*c+oz*.55),k=r()<inner?r.range(.3,.7):r.range(.74,1.03),w=k*b[3],u=(d[0]*wx+d[2]*wz)*e1*w,v=(d[2]*wx-d[0]*wz)*e2*w
   M.card(cell2&&r()<.35?cell2:cell,[b[0]+u*wx-v*wz,b[1]+d[1]*w*b[6],b[2]+u*wz+v*wx],h*r.range(.8,1.18),[d[0]*.6+r.range(-.62,.62),d[1]*.6+r.range(-.4,.62)+up,d[2]*.6+r.range(-.62,.62)],{c:[d[0]*.75+ox*.5,d[1]*.75+oy*.4+.28,d[2]*.75+oz*.5],of})
  }
 }
}
const roots=(M,n,l,R,style=0)=>{const r=M.r,a0=r()*TAU;for(let i=0;i<n;i++){const a=a0+i*TAU/n+r.range(-.4,.4),b=a+r.range(-.5,.5),k=l*r.range(.6,1.2);M.run([[cos(a)*R*.7,R*1.3,sin(a)*R*.7,R*.42],[cos(a)*k*.5,.05,sin(a)*k*.5,R*.34],[cos(b)*k,-.08,sin(b)*k,R*.16]],style)}} // roots running out over the ground
const pot=(M,s,style)=>{const r=.17*s,h=.29*s;M.run([[0,-.02,0,r*.66],[0,h*.5,0,r*.86],[0,h*.88,0,r],[0,h,0,r*1.12],[0,h+.001,0,r*.94]],style);M.run([[0,h*.93,0,r*.96],[0,h*.931,0,.001]],STYLE.soil);return h}
const ROYAL=(M,H,n,L)=>{
 const r=M.r,lx=r.range(-.03,.03)*H,lz=r.range(-.03,.03)*H,at=t=>[lx*t*t,H*t,lz*t*t],T=[];for(let k=0;k<=9;k++){const t=k/9;T.push([...at(t).map((v,i)=>i===1&&!k?-.4:v),mix(.24,.17,t)*(1+.22*sin(PI*sat(t*1.25))**2)*(k?1:1.35)])}M.run(T,STYLE.palm)
 const [x,y,z]=at(1);M.run([[x,y,z,.17],[x*1.02,y+.35,z*1.02,.18],[x*1.03,y+.9,z*1.03,.11],[x*1.03,y+1.35,z*1.03,.05]],STYLE.shaft)
 // Fronds leave the crown shaft in a spiral: the young ones stand, the old ones hang
 for(let i=0;i<n;i++){const k=i/(n-1),a=i*GOLD+r.range(-.15,.15),e=mix(1.35,-.35,Math.pow(k,.8))+r.range(-.08,.08),d=[cos(a)*cos(e),sin(e),sin(a)*cos(e)],p=[x*1.03+d[0]*.1,y+mix(1.35,1,k),z*1.03+d[2]*.1],l=L*mix(.72,1,sin(PI*min(1,.25+k*.75)))*r.range(.92,1.06)
  M.frond('palm',p,l,d,{droop:mix(.75,1.45,k)*r.range(.85,1.15),fold:.55,wide:.72,ao:mix(1,.62,k)});M.frond('palm',p,l*.96,d,{droop:mix(.8,1.5,k),fold:-.35,wide:.66,ao:mix(.9,.5,k)})}
 M.top=y+2.4
}
const KINDS={
 banyan:[3,(M,v)=>{ // Chinese banyan: fluted stem, long level limbs, curtains of aerial roots
  M.tint=v===2?[1.24,1,.86]:[.84,.88,.86];M.air=v===2?.16:.4;M.flex=.35
  leafy(M,{H:[12,10.5,13][v],W:[17,15,15.4][v],low:[2.8,2.7,2.8][v],boughs:[15,13,13][v],rough:[.12,.15,.24][v],n:[50,44,52][v],ball:[1.7,1.6,1.36][v],per:v===2?42:78,cell:v===2?'fine':'broad',cell2:'fine',h:.35,fork:v===2?.13:.2,stems:v===2?4:1,style:v===2?0:STYLE.fig,tip:v===2?.044:.06,flat:v===2?.8:.62,sag:v===2?.42:.62,lean:.05,lob:v===2?.3:.16,twigs:v===2?5:3})
  const r=M.r,limbs=M.nodes.filter(q=>q.y>2.6&&hypot(q.x,q.z)>1.6&&M.rad(q)>.09&&M.rad(q)<.34)
  const inner=limbs.filter(q=>hypot(q.x,q.z)<3.1);for(let i=0;i<(v===2?1:3);i++){const q=r.pick(inner),R=r.range(.02,.042),a=Math.atan2(q.z,q.x)+PI+r.range(-.5,.5),b=r()*TAU,P=[[q.x,q.y,q.z,R*.75]];for(let k=1;k<=5;k++){const t=k/5,o=q.y*.05*t*(1.2-t*.5),w=.05*sin(t*9+i)*(1-t);P.push([q.x+cos(a)*o+cos(b)*w,mix(q.y,-.3,t),q.z+sin(a)*o+sin(b)*w,R*(1+t*t*.6)])}M.run(P,STYLE.fig)}
  for(let i=0;i<(v===2?8:40);i++){const q=r.pick(limbs),l=r.range(.3,.72)*q.y,R=r.range(.004,.011),o=r.range(-.35,.35),u=r.range(-.35,.35);M.run([[q.x+o,q.y,q.z+u,R],[q.x+o*1.1,q.y-l*.5,q.z+u,R*1.1],[q.x+o,q.y-l,q.z+u*1.1,R*.6]],STYLE.fig)}
  for(let i=0;i<(v===2?14:70);i++){const q=r.pick(limbs),w=r.range(.28,.62)*(hypot(q.x,q.z)<4?1.15:.9),a=r()*TAU;M.card('roots',[q.x+r.range(-.3,.3),q.y-w*1.9-M.rad(q)*.4,q.z+r.range(-.3,.3)],w,[cos(a),0,sin(a)],{roll:0,bend:0,up:1,c:[cos(a),.5,sin(a)],ao:.8})}
  for(let i=0;i<7;i++){const a=i*TAU/7+r.range(-.3,.3),l=r.range(1.1,2.1);M.run([[cos(a)*.4,.35,sin(a)*.4,.13],[cos(a)*l*.6,.1,sin(a)*l*.6,.1],[cos(a+.2)*l,-.1,sin(a+.2)*l,.05]],STYLE.fig)}
 }],
 tree:[4,(M,v)=>{ // camphor, longan and other round evergreen trees of the village and the slopes
  M.tint=[[.98,.96,.84],[.88,.94,.84],[1.02,1,.82],[.9,.92,.9]][v];M.flex=.8
  leafy(M,{H:[10,11.5,8.8,9.6][v],W:[9,7.6,9.8,8.4][v],low:[2.5,3,2.2,2.3][v],boughs:[8,7,9,7][v],rough:[.18,.14,.24,.26][v],n:[22,21,22,20][v],ball:[1.46,1.4,1.46,1.4][v],per:54,cell:v===1?'broad':'fine',cell2:v===3?'broad':0,h:.38,fork:[.26,.3,.2,.24][v],tip:.05,lob:.2,stems:v===2?2:1});if(v!==2)roots(M,5,1.1,.26)
 }],
 crown:[4,(M,v)=>{ // evergreens of the wood: a dense dome of small leaves, a tall uneven one, a low broad one, one that has lost half its leaves
  M.tint=[[.94,.96,.88],[.9,.95,.9],[.98,1,.84],[1.04,1,.84]][v];M.flex=.8;M.air=v===3?.3:.55
  leafy(M,{H:[9.6,12.4,8.2,10.6][v],W:[8.6,8.2,10.4,8.4][v],low:[3,4.4,2.6,3.4][v],boughs:[6,6,8,7][v],rough:[.1,.36,.26,.34][v],n:[15,18,20,15][v],ball:[1.78,1.42,1.5,1.34][v],per:[74,50,54,40][v],cell:['fine','broad','fine','broad'][v],cell2:v===2?'broad':0,h:[.36,.42,.38,.38][v],fork:[.34,.42,.24,.36][v],tip:.05,flat:[.86,.8,.6,.7][v],bare:v===3?.55:v===1?.06:0,sag:[.35,.4,.3,.4][v]});roots(M,5,1.2,.25)
 }],
 airy:[2,(M,v)=>{ // feathered leaves in level tiers with the sky between them
  M.tint=[[1.16,1.12,.86],[1.06,1.04,.9]][v];M.flex=1.1;M.air=.3;leafy(M,{H:[9.4,7.8][v],W:[9.6,8][v],low:[3.6,2.6][v],boughs:[7,6][v],rough:.3,n:[15,13][v],ball:[1.4,1.3][v],per:26,cell:'flame',cell2:'acacia',h:.46,fork:[.36,.26][v],tip:.046,flat:.42,up:.7,sag:.2,style:STYLE.pale,bare:v?.2:.04})
 }],
 snag:[2,(M,v)=>{ // a dead tree left standing
  M.tint=[.9,.86,.8];M.flex=.5;leafy(M,{H:[8.6,6.8][v],W:[5.6,5.2][v],low:[3.4,2.6][v],boughs:[6,5][v],rough:.3,n:[8,6][v],ball:1.1,per:22,cell:'fine',h:.34,fork:[.42,.34][v],tip:.05,bare:[1,.82][v],style:STYLE.pale})
 }],
 drape:[2,(M,v)=>{ // a tree at the edge of the wood under a cloak of climbers that hangs to the ground
  const r=M.r;M.tint=[[1.02,1.05,.82],[.92,.98,.86]][v];M.flex=.7;M.air=.7;leafy(M,{H:[7.2,5.4][v],W:[7.4,6.6][v],low:[1,.6][v],boughs:[8,7][v],rough:.24,n:[17,14][v],ball:[1.5,1.36][v],per:42,cell:'broad',cell2:'fine',h:.36,fork:.3,tip:.045,flat:.95,sag:.8,twigs:2})
  const L=M.balls.filter(b=>hypot(b[0],b[2])>1.6);for(let i=0;i<[120,90][v];i++){const b=r.pick(L),a=Math.atan2(b[2],b[0])+r.range(-.5,.5),q=hypot(b[0],b[2])+b[3]*r.range(.5,.85),y=max(.5,b[1]-b[3]*r.range(.2,1.2)-r()*1.2);M.card('ivy',[cos(a)*q,y,sin(a)*q],r.range(.34,.56),[cos(a),r.range(.05,.4),sin(a)],{roll:r.range(-.3,.3),up:1,bend:.1,c:[cos(a),.4,sin(a)],ao:r.range(.7,1)})}
 }],
 acacia:[3,(M,v)=>{M.tint=[[.98,1,.86],[.9,.95,.82],[1.08,1.05,.86]][v];M.flex=1.1;M.air=.4
  leafy(M,{H:[9,7.6,10][v],W:[7.4,7.4,6.6][v],low:[2.4,1.7,3][v],boughs:[7,8,7][v],rough:[.3,.36,.3][v],n:[16,16,17][v],ball:[1.36,1.3,1.26][v],per:46,cell:'acacia',h:.42,fork:[.2,.12,.26][v],stems:[2,3,1][v],tip:.044,flat:.66,lob:.24,sag:.35})}],
 flame:[1,M=>{M.tint=[.95,1,.85];M.air=.4;leafy(M,{H:6.6,W:10.5,low:2.6,n:24,ball:1.5,per:22,cell:'flame',h:.52,fork:.24,tip:.05,flat:.34,up:.8,sag:.1,lob:.15,style:STYLE.pale})}],
 pine:[3,(M,v)=>{ // red pine of the bare hills: open whorls, needles in pads at the ends
  const r=M.r,H=[8,6.6,9.4][v],lx=r.range(-.09,.09)*H,lz=r.range(-.09,.09)*H,at=t=>[lx*t*t+.12*sin(t*5+v)*t,H*t,lz*t*t],R=t=>mix(.16,.025,t);M.tint=[1,1,.95];M.flex=1.1;M.air=.5;M.bare=true // open enough to show its stem from far away
  const T=[];for(let k=0;k<=8;k++)T.push([...at(k/8).map((q,i)=>i===1&&!k?-.4:q),R(k/8)]);M.run(T,STYLE.pinebark)
  for(let w=0;w<9;w++){const t=mix([.36,.28,.42][v],.97,w/8),m=w>7?3:4+(w&1),L=mix(2.5,.5,Math.pow(w/8,1.3))*(v===2?.8:1);for(let i=0;i<m;i++){
   if(r()<.12)continue;const a=i*TAU/m+w*1.3+r.range(-.35,.35),l=L*r.range(.7,1.15),[x,y,z]=at(t),c=cos(a),s=sin(a),y1=y+l*r.range(-.02,.2),e=[x+c*l,y1+l*.14,z+s*l];M.run([[x,y,z,R(t)*.42],[x+c*l*.55,y1,z+s*l*.55,R(t)*.28],[...e,.012]],STYLE.pinebark)
   const pads=max(3,Math.round(l*3.6));for(let k=0;k<pads;k++){const u=1-(k/pads)*.62,h=r.range(.34,.46),o=r.range(-.4,.4)*l*.45,p=[mix(x,e[0],u)-s*o,mix(y1,e[1],u)+r.range(.02,.22),mix(z,e[2],u)+c*o];M.card('pine',p,h,[-c*.5+r.range(-.4,.4),1,-s*.5+r.range(-.4,.4)],{roll:Math.atan2(c,s)*0+r()*TAU,bend:-.25,c:[c*.5,.9,s*.5]});M.balls.push([p[0],p[1],p[2],h*.8])}
  }}
 }],
 bauhinia:[2,(M,v)=>{ // Hong Kong orchid tree: low spreading crown, pink flowers at the ends of the sprays
  const r=M.r;M.tint=[1.12,1.02,.82];M.flex=.9;M.air=.35;leafy(M,{H:[6.5,5.4][v],W:[8.4,6.6][v],low:[3.1,2][v],boughs:[8,7][v],rough:.3,n:[25,17][v],ball:1.04,per:32,cell:'bauhinia',h:.38,fork:[.36,.2][v],stems:[1,2][v],tip:.034,style:STYLE.pale,lob:.28,sag:.16,flat:.52})
  const L=M.cards.filter(c=>c.c[1]>0),n=[170,120][v];for(let i=0;i<n;i++){const c=r.pick(L),k=r.range(.1,.26),d=c.c;M.card('blossom',[c.p[0]+d[0]*k,c.p[1]+d[1]*k,c.p[2]+d[2]*k],r.range(.1,.17),[d[0]+r.range(-.5,.5),d[1]*.6+r.range(-.2,.5),d[2]+r.range(-.5,.5)],{c:d,bend:.12})}
 }], frangipani:[2,(M,v)=>{ // blunt grey forks with a rosette on every tip
  const r=M.r;M.tint=[1,1,.9];M.flex=.3;const tip=(p,d,R)=>{for(let i=0;i<3;i++)M.card('plumeria',[p[0]+d[0]*.06*i,p[1]+d[1]*.06*i,p[2]+d[2]*.06*i],.31-.03*i,[d[0]+r.range(-.3,.3)*(i?1:0),d[1]+.25,d[2]+r.range(-.3,.3)*(i?1:0)],{bend:[.32,.12,-.1][i],c:[d[0],d[1]+.5,d[2]]});M.balls.push([...p,.2])}
  const go=(p,d,l,R,g)=>{const e=[p[0]+d[0]*l,p[1]+d[1]*l,p[2]+d[2]*l],m=[mix(p[0],e[0],.5)-d[0]*l*.05,mix(p[1],e[1],.5)-l*.05,mix(p[2],e[2],.5)-d[2]*l*.05];M.run([[...p,R],[...m,R*.9],[...e,R*.82]],STYLE.pale);if(g>(v?3:4)||(g>2&&r()<.12))return tip(e,d,R)
   const n=g<1?3:r()<.3?3:2,a=r()*TAU;for(let i=0;i<n;i++){const b=a+i*TAU/n+r.range(-.3,.3),k=r.range(.62,.9);go(e,unit(d[0]+cos(b)*k,d[1]*.8+.24,d[2]+sin(b)*k),l*r.range(.72,.9),max(.022,R*.74),g+1)}}
  go([0,-.2,0],[.06,1,.03],1.15,.13,0);M.air=.9
 }],
 cypress:[2,(M,v)=>{ // clipped or natural narrow cone; a dark core keeps it from being seen through
  const r=M.r,H=[3.5,2.6][v],W=[1.15,1.2][v]/2;M.tint=[.82,.88,.88];M.flex=1.4;M.reach=9;const R=t=>W*Math.pow(1-t,.72)*min(1,.55+t*4)*(1-.12*t),P=[];for(let k=0;k<=7;k++){const t=k/7;P.push([0,.12+t*(H-.62),0,max(.008,R(t)*.6-.02*t)])}M.run(P,STYLE.core);M.run([[0,-.2,0,.06],[0,.3,0,.05]],0)
  const n=v?250:300;for(let i=0;i<n;i++){const t=1-sqrt(1-(i+.5)/n*.985),a=i*GOLD,q=R(t)*r.range(.78,1.04),c=cos(a),s=sin(a);M.card('cypress',[c*q,.1+t*(H-.24),s*q],mix(.23,.13,t)*r.range(.85,1.15),[c+r.range(-.35,.35),.12+r.range(-.2,.3),s+r.range(-.35,.35)],{roll:r.range(-.35,.35),bend:.16,up:1,c:[c,.32,s],ao:r.range(.72,1)*mix(.7,1,min(1,t*5))})}
 }],
 norfolk:[2,(M,v)=>{ // Norfolk Island pine: level whorls like the spokes of a wheel
  const r=M.r,H=[4.2,15][v],W=[1.45,4.2][v],lv=[13,24][v];M.tint=[.72,.82,.78];M.flex=.5;M.air=v?.3:.7;const T=[];for(let k=0;k<=7;k++)T.push([0,mix(-.3,H,k/7),0,mix(H*.016+.02,.01,k/7)]);M.run(T,0)
  for(let w=0;w<lv;w++){const t=(w+.4)/lv,y=mix(H*.09,H*.97,t),L=W*(v?Math.pow(1-t,.62)*min(1,.6+t*2):1-t*.93),m=5,h=[.24,.62][v]*mix(1,.62,t);for(let i=0;i<m;i++){const a=i*TAU/m+w*.63+r.range(-.08,.08),c=cos(a),s=sin(a),l=L*r.range(.9,1.06),dr=[.1,-.12][v]*l*(1-t);M.run([[0,y,0,.02*H/8+.008],[c*l*.6,y-dr*.3,s*l*.6,.014],[c*l,y-dr+l*.06,s*l,.006]],0)
   const k=max(1,Math.round(l/h/.62));for(let j=0;j<k;j++){const u=(j+.62)/k,b=Math.atan2(-c,s);for(const e of j&&v?[0,1]:[0])M.card('cypress',[c*l*u,y-dr*u*u+.03+e*.1,s*l*u],h*r.range(.85,1.1),[r.range(-.14,.14)+c*-.05,1,r.range(-.14,.14)],{roll:b+PI/2*0,bend:.3,c:[c*.6,.8,s*.6],ao:mix(.6,1,u)*mix(.75,1,t)})}}}
  M.balls=[];for(let w=0;w<6;w++){const t=(w+.3)/6;M.balls.push([0,mix(H*.1,H*.95,t),0,W*(1-t)*.62+.1])}
 }],
 palm:[2,(M,v)=>{M.tint=[.95,1,.9];M.flex=.55;ROYAL(M,[7.6,8.6][v],[15,17][v],[3,3.2][v])}],
 areca:[1,M=>{ // slender feather palm beside the old house
  M.tint=[1.02,1.04,.85];M.flex=.9;const r=M.r,T=[];for(let k=0;k<=8;k++)T.push([.1*sin(k*.4),mix(-.3,5.4,k/8),.08*k/8,mix(.085,.06,k/8)*(k?1:1.3)]);M.run(T,STYLE.palm);M.run([[.1*sin(3.2),5.4,.08,.066],[.1*sin(3.2),6,.08,.04]],STYLE.shaft)
  for(let i=0;i<11;i++){const k=i/10,a=i*GOLD,e=mix(1.3,-.2,k);M.frond('palm',[.1*sin(3.2),5.95-.2*k,.08],1.9*r.range(.9,1.1),[cos(a)*cos(e),sin(e),sin(a)*cos(e)],{droop:mix(.9,1.7,k),fold:.4,wide:.62,ao:mix(1,.65,k)})}
 }],
 fanpalm:[2,(M,v)=>{ // Chinese fan palm
  const r=M.r,H=[2.9,1.5][v];M.tint=[.95,1,.9];M.flex=.6;M.reach=17;const T=[];for(let k=0;k<=5;k++)T.push([.05*sin(k),mix(-.3,H,k/5),.04*k/5,mix(.17,.13,k/5)]);M.run(T,STYLE.fibre);M.balls.push([0,H+.3,0,.5])
  for(let i=0;i<26;i++){const k=i/25,a=i*GOLD+r.range(-.15,.15),e=mix(1.4,-.75,Math.pow(k,.85)),l=mix(.75,1.05,k)*r.range(.9,1.1),d=[cos(a)*cos(e),sin(e),sin(a)*cos(e)],p=[d[0]*l,H+.1+d[1]*l-.12*k,d[2]*l],h=r.range(.62,.76),f=unit(-d[0]*(.25+sin(e)*.8),.45+cos(e)*.75,-d[2]*(.25+sin(e)*.8));M.run([[0,H,0,.02],[p[0]*.5,H+.06+(p[1]-H)*.55,p[2]*.5,.013],[...p,.01]],STYLE.shaft)
   // The blade hangs on from the end of its stalk: keep its own up axis along the stalk
   const x=unit(f[2]*1,0,-f[0]*1),t=unit(d[0],d[1]-.35,d[2]),n=unit(f[0]-t[0]*(f[0]*t[0]+f[1]*t[1]+f[2]*t[2]),f[1]-t[1]*(f[0]*t[0]+f[1]*t[1]+f[2]*t[2]),f[2]-t[2]*(f[0]*t[0]+f[1]*t[1]+f[2]*t[2]));M.card('fan',[p[0]+t[0]*h*.12,p[1]+t[1]*h*.12,p[2]+t[2]*h*.12],h,n,{roll:rollFor(n,t),bend:.26,c:[d[0]*.7,d[1]*.4+.7,d[2]*.7],ao:mix(1,.6,k)})}
 }],
 bamboo:[2,(M,v)=>{
  const r=M.r,H=[9,6.5][v],n=[34,24][v];M.tint=[1.02,1.02,.86];M.flex=1.7;M.air=.35;M.least=84
  for(let i=0;i<n;i++){const a=i*GOLD,q=.62*sqrt((i+.5)/n)*(v?.8:1),h=H*r.range(.72,1.06),o=h*r.range(.1,.34)*(.5+q),c=cos(a),s=sin(a),P=[];for(let k=0;k<=6;k++){const t=k/6,f=t*t*t;P.push([c*(q+o*f),mix(-.2,h*(1-.1*f*(1+o*.3)),t),s*(q+o*f),mix(.036,.008,t)])}M.run(P,STYLE.culm)
   for(let k=0;k<15;k++){const t=mix(.36,1,Math.pow((k+r())/15,.8)),f=t*t*t,b=a+r.range(-1.9,1.9),d=r.range(.1,.62)*(1.25-t*.5),p=[c*(q+o*f)+cos(b)*d,h*t*(1-.1*f)+r.range(-.2,.15),s*(q+o*f)+sin(b)*d];M.card('bamboo',p,r.range(.38,.54),[cos(b)*.7,r.range(.1,.8),sin(b)*.7],{roll:r.range(-.4,.4),bend:.3,c:[cos(b)*.4+c*.5,.6,sin(b)*.4+s*.5]});if(k%5===0)M.balls.push([p[0],p[1],p[2],.5])}}
 }],
 shrub:[6,(M,v)=>{ // garden shrubs, no two alike: clumps of unequal height with long shoots standing out of them
  const r=M.r;M.tint=[[.96,1,.86],[.86,.92,.86],[1.06,1.04,.84],[.98,.96,.9],[.92,1,.84],[1.1,1.06,.86]][v];M.flex=2;M.air=1.1;M.least=10
  leafy(M,{H:[1.2,1.05,1.65,1.3,.9,1.5][v],W:[1.4,1.5,1.35,1.7,1.6,1.2][v],low:.08,boughs:[4,3,4,4,5,3][v],rough:[.4,.55,.45,.5,.45,.6][v],n:[8,7,9,9,8,7][v],ball:[.38,.38,.4,.42,.36,.38][v],per:14,cell:['hedge','broad','fine','bauhinia','hedge','fine'][v],cell2:v===0||v===5?'fine':0,h:[.22,.27,.24,.26,.2,.25][v],fork:.12,stems:4,tip:.008,twigs:2,sag:.7,flat:.85,lob:.2,knit:1})
  for(let i=0,n=[7,9,10,6,5,12][v];i<n;i++){const b=r.pick(M.balls),a=r()*TAU,l=r.range(.3,.62),d=unit(cos(a)*.55+b[0]*.5,r.range(.7,1.2),sin(a)*.55+b[2]*.5),e=[b[0]+d[0]*l,b[1]+d[1]*l,b[2]+d[2]*l];M.run([[b[0],b[1],b[2],.007],[b[0]+d[0]*l*.5+.02,b[1]+d[1]*l*.5,b[2]+d[2]*l*.5,.005],[...e,.002]]);for(let k=0;k<3;k++){const t=1-k*.3;M.card(['hedge','broad','fine','bauhinia','hedge','fine'][v],[mix(b[0],e[0],t),mix(b[1],e[1],t),mix(b[2],e[2],t)],r.range(.13,.19),[d[0]+r.range(-.7,.7),r.range(.1,.9),d[2]+r.range(-.7,.7)],{c:[d[0]*.6,.9,d[2]*.6]})}}}],
 topiary:[3,(M,v)=>{ // sheared egg, ball and low cushion
  const [H,W]=[[1.55,1.3],[1.05,1.1],[.6,.95]][v],r=M.r,cy=H*.5,n=[250,190,150][v],e=2.5;M.tint=[.88,.94,.86];M.flex=.6;M.reach=9;M.least=30;const P=[];for(let k=0;k<=8;k++){const t=k/8,u=t*2-1;P.push([0,.02+t*(H-.1),0,max(.01,W/2*.84*Math.pow(max(0,1-abs(u)**(u<0?4.5:e)),1/(u<0?4.5:e)))])}M.run(P,STYLE.core)
  for(let i=0;i<n;i++){const u=1-1.97*(i+.5)/n,a=i*GOLD,g=u<0?4.5:e,q=Math.pow(max(0,1-abs(u)**g),1/g),c=cos(a),s=sin(a),k=r.range(.88,1.03)+(r()<.07?.07:0);M.card('sprig',[c*q*W/2*k,cy+u*H/2*k,s*q*W/2*k],r.range(.135,.185),[c*q+r.range(-.4,.4),u+r.range(-.3,.45),s*q+r.range(-.4,.4)],{bend:.12,c:[c*q,u*.9+.12,s*q],ao:mix(.62,1,sat(u*.6+.7))*r.range(.8,1)})}
 }],
 hedge:[2,(M,v)=>{ // one metre of clipped hedge along x
  const r=M.r,D=.55,H=.9,area=2*H+D,n=170;M.tint=[.9,.95,.86];M.flex=.4;M.reach=9;M.least=22;for(const y of [.24,.6])M.run([[-.5,y,0,.23],[0,y,0,.24],[.5,y,0,.23]],STYLE.core)
  for(let i=0;i<n;i++){const x=(i+.5)/n-.5,s=((i*.754877)%1)*area,k=r.range(-.035,.025),side=s<2*H,z=side?(s<H?1:-1)*(D/2+k):s-2*H-D/2,y=side?s%H:H+k,e=side?smooth(H*.8,H,y):0;M.card('sprig',[x,max(.06,y-e*.02),z*(1-e*.1)],r.range(.14,.185),[r.range(-.4,.4),(side?e*.8:1)+r.range(-.2,.35),(side?Math.sign(z):0)+r.range(-.4,.4)],{bend:.12,c:[0,side?.18+e:1,side?Math.sign(z)*(1-e*.5):0],ao:(side?mix(.5,1,smooth(0,H,y)):1)*r.range(.8,1)})}
 }],
 screen:[2,(M,v)=>{ // 2.7 m of a tall trimmed hedge, man-high and more
  const r=M.r,D=1.4,H=2.6,W=2.7,area=2*H+D,n=380;M.tint=[[.88,.94,.86],[.96,.98,.84]][v];M.flex=.3;M.reach=10;M.least=40;for(const y of [.7,1.75])for(const z of [-.18,.18])M.run([[-W/2,y,z,.37],[0,y,z,.39],[W/2,y,z,.37]],STYLE.core)
  for(let i=0;i<n;i++){const x=((i+.5)/n-.5)*W,s=((i*.754877)%1)*area,k=r.range(-.07,.05),side=s<2*H,z=side?(s<H?1:-1)*(D/2+k):s-2*H-D/2,y=side?s%H:H+k,e=side?smooth(H*.85,H,y):0;M.card(i%3?'hedge':'sprig',[x,max(.1,y-e*.04),z*(1-e*.12)],r.range(.19,.26),[r.range(-.4,.4),(side?e*.8:1)+r.range(-.2,.35),(side?Math.sign(z):0)+r.range(-.4,.4)],{bend:.12,c:[0,side?.18+e:1,side?Math.sign(z)*(1-e*.5):0],ao:(side?mix(.45,1,smooth(0,H,y)):1)*r.range(.78,1)})}
 }],
 flowerbed:[4,(M,v)=>{ // 1.2 x .8 m of bedding plants
  const r=M.r,c=['red','yellow','white','sprig'][v];M.tint=[1,1,1];M.flex=3;M.reach=8;M.least=12
  for(let i=0;i<46;i++){const x=(((i*.754877)%1)-.5)*1.16,z=(((i*.569840)%1)-.5)*.78,h=r.range(.12,.17),a=r()*TAU;if(i%3===2)M.card('sprig',[x,h*.6,z],h*1.05,[r.range(-.6,.6),1,r.range(-.6,.6)],{bend:.2,c:[0,1,0],ao:.7});else M.card(r()<.86?c:'white',[x,h*.92,z],h,[cos(a),r.range(.35,.8),sin(a)],{roll:r.range(-.2,.2),bend:.1,up:1,c:[cos(a)*.25,1,sin(a)*.25],ao:r.range(.82,1)})}
 }],
 potted:[8,(M,v)=>{ // pots as they stood along the garden paths and on the forecourt wall
  const r=M.r,h=pot(M,[1,.9,1.1,1,.95,1.25,1,.9][v],v%3===1?STYLE.glaze:STYLE.pot);M.flex=3;M.reach=8;M.least=8;M.tint=[1,1,.95]
  if(v===0||v===5)for(let i=0;i<13;i++){const a=i*GOLD,e=mix(1.2,.1,i/12),d=[cos(a)*cos(e),sin(e),sin(a)*cos(e)];M.frond('palm',[0,h,0],r.range(.42,.62)*(v?1.3:1),d,{droop:r.range(.9,1.6),fold:.3,wide:.42,ao:mix(1,.7,i/12)})}
  else if(v===3)for(let i=0;i<40;i++){const t=(i+.5)/40,a=i*GOLD,q=.2*Math.pow(1-t,.7);M.card('cypress',[cos(a)*q,h+.04+t*.8,sin(a)*q],mix(.13,.09,t),[cos(a),.2,sin(a)],{roll:r.range(-.3,.3),up:1,c:[cos(a),.4,sin(a)],ao:r.range(.7,1)})}
  else if(v===6)for(let i=0;i<9;i++){const a=i*GOLD,e=mix(1.1,.2,i/8);M.card('fern',[cos(a)*.08,h+.16+.03*i%.1,sin(a)*.08],r.range(.24,.34),[cos(a)*cos(e)*.8,.7,sin(a)*cos(e)*.8],{bend:.5,c:[cos(a)*.5,.8,sin(a)*.5]})}
  else{const c=['','red','white','','yellow','','','sprig'][v],n=26;for(let i=0;i<n;i++){const u=1-1.5*(i+.5)/n,a=i*GOLD,q=sqrt(max(0,1-u*u)),k=.2*r.range(.75,1.05);M.card(i%3===2?'sprig':c,[cos(a)*q*k,h+.2+u*k*1.05,sin(a)*q*k],r.range(.1,.145),[cos(a)*q+r.range(-.3,.3),u*.7+.5,sin(a)*q+r.range(-.3,.3)],{roll:r.range(-.4,.4),bend:.15,c:[cos(a)*q,u+.35,sin(a)*q],ao:mix(.55,1,sat(u*.6+.6))})}M.run([[0,h-.02,0,.03],[0,h+.1,0,.13],[0,h+.27,0,.12],[0,h+.36,0,.01]],STYLE.core)}
 }],
 creeper:[3,(M,v)=>{ // 1.5 x 1.5 m on a wall, foot at the origin, long shoots hanging from it; at rot 0 the wall faces the street (-y)
  const r=M.r,n=24,put=(x,y,z,h)=>M.card('ivy',[x,y,z],h,[r.range(-.35,.35),r.range(-.05,.4),1],{roll:r.range(-.35,.35),bend:.05,up:1,c:[r.range(-.35,.35),.35,1],ao:r.range(.66,1)})
  M.tint=[[1.02,.88,.84],[.90,.82,.86],[1.16,.93,.80]][v];M.flex=0;M.reach=30;M.least=8;for(let i=0;i<n;i++){const a=i*GOLD,q=.72*sqrt((i+.5)/n)*(.70+.22*sin(a*3+v*2)+.12*sin(a*5+v));put(cos(a)*q,.82+sin(a)*q*1.02,.03+((i*.37)%1)*.17,r.range(.19,.42))}
  for(let k=0;k<5;k++){let x=(k-2)*.27+r.range(-.12,.12),y=.42+.16*abs(k-2);const l=r.range(.12,.27);for(let j=0;j<3;j++){x+=r.range(-.05,.05);y-=l*.8;put(x,y,.03+.02*j,mix(.2,.1,j/2)*r.range(.85,1.15))}}
 }],
 grass:[3,(M,v)=>{ // a tuft, a tall clump and a low patch
  const r=M.r,[n,w,h]=[[9,.3,.26],[16,.55,.7],[14,.36,.16]][v];M.tint=[[.9,.95,.74],[.98,.97,.62],[.92,.95,.72]][v];M.low=true;M.flex=5;M.reach=[8,15,8][v];M.least=4;for(let i=0;i<n;i++){const a=i*GOLD,q=w*.8*sqrt(i/n);M.card('grass',[cos(a)*q,h*.46,sin(a)*q],h*r.range(.85,1.15),[cos(a*3.1),.12,sin(a*3.1)],{roll:0,bend:.06,up:1,c:[0,1,0]})}
 }],
 lawn:[2,M=>{ // one square metre of mown grass, blades about 5 cm
  const r=M.r;M.flex=5;M.reach=5;M.least=1;M.tint=[1.3,1.22,1.1];for(let i=0;i<32;i++)M.card('grass',[((i*.754877)%1)-.5,.016,((i*.569840)%1)-.5],r.range(.07,.105),[cos(i*GOLD),.1,sin(i*GOLD)],{roll:0,bend:0,up:1,c:[0,1,0]})
 }],
 planter:[4,(M,v)=>{ // low plants of window boxes and troughs, .45 m: a shrub made small would have leaves like moss
  const r=M.r,n=30;M.flex=3;M.reach=8;M.least=8;M.tint=[[1,1,.86],[.9,.95,.86],[1.06,1.02,.8],[1,1,.9]][v];for(let i=0;i<n;i++){const u=1-1.15*(i+.5)/n,a=i*GOLD,q=sqrt(max(0,1-u*u)),k=r.range(.7,1.08)*(1+.18*sin(a*2+v)),c=cos(a),s=sin(a);M.card(v===3&&i%4===1?'red':v===2&&i%3===0?'fern':['hedge','sprig','fine','sprig'][v],[c*q*.25*k,max(.05,.2+u*.22*k),s*q*.25*k],r.range(.1,.15),[c*q+r.range(-.45,.45),u+.4+r.range(-.3,.4),s*q+r.range(-.45,.45)],{c:[c*q,u+.5,s*q],ao:mix(.55,1,sat(u*.6+.6))})}
 }],
 fern:[2,(M,v)=>{const r=M.r;M.tint=[1.02,1,.82];M.flex=3;M.reach=11;M.least=6;for(let i=0;i<13;i++){const a=i*GOLD,e=mix(1.2,.15,i/12),q=.24*(i/12);M.card('fern',[cos(a)*q,.2+.34*sin(e)*(v?.8:1),sin(a)*q],r.range(.34,.5),[cos(a)*cos(e)*.75,.75,sin(a)*cos(e)*.75],{bend:.45,c:[cos(a)*.5,.8,sin(a)*.5],ao:mix(1,.6,i/12)})}}],
 brush:[4,(M,v)=>{ // undergrowth of the slopes: low domes of several leaves with ferns at the foot
  const r=M.r,W=[1.5,1.25,1.7,1.4][v],H=[1.25,.95,1.5,1.1][v];M.tint=[[.96,.98,.84],[1.02,1,.82],[.88,.94,.84],[1.08,1.02,.8]][v];M.flex=1.6;M.air=.9;M.least=9;const n=52;for(let i=0;i<6;i++){const a=i*GOLD,q=W*.5*sqrt(i/6);M.balls.push([cos(a)*q,H*.42*(1-q/W*.6),sin(a)*q,W*.36])}
  for(let i=0;i<n;i++){const u=1-1.08*(i+.5)/n,a=i*GOLD+v,q=sqrt(max(0,1-u*u)),k=r.range(.62,1.06)*(1+.2*sin(a*2+v)),c=cos(a),s=sin(a);M.card(['fine','acacia','broad','hedge'][v]==='acacia'&&i%4===0?'fern':i%5===4?'fern':['fine','acacia','broad','hedge'][v],[c*q*W*k,max(.12,u*H*k),s*q*W*k],r.range(.36,.52),[c*q+r.range(-.5,.5),u+.5+r.range(-.3,.4),s*q+r.range(-.5,.5)],{c:[c*q,u+.55,s*q]})}
 }],
 sapling:[2,(M,v)=>{M.flex=1.4;M.air=.8;M.least=8;M.tint=[1.05,1.05,.82];leafy(M,{H:[3.6,2.8][v],W:[1.9,1.6][v],low:[1.5,1.2][v],n:[7,6][v],ball:.46,per:9,cell:['fine','broad'][v],h:.3,fork:.42,tip:.014,twigs:2})}],
 litter:[2,(M,v)=>{const r=M.r;M.low=true;M.flex=0;M.reach=40;M.least=4;M.tint=[[1,1,1],[.8,.78,.76]][v];for(let i=0;i<11;i++){const a=i*GOLD+v,q=1.15*sqrt(i/11);M.card('litter',[cos(a)*q,.022+.003*i,sin(a)*q],r.range(.4,.6),[0,1,0],{bend:0,up:1,ao:r.range(.7,1)})}}], // withered leaves on the ground
 // the old camphor at the drive in the photograph of 1931: a tall stem, the crown starting well above a man on the drive
 highcrown:[1,M=>{M.tint=[.94,.95,.86];M.flex=.8;leafy(M,{H:14,W:12.4,low:6,boughs:9,rough:.24,n:24,ball:1.5,per:56,cell:'fine',cell2:'broad',h:.42,fork:.45,tip:.05,lob:.24,stems:1})}]
}
// Roll that turns a card's upright axis onto t when its face looks along n (same frame as the shader's)
const rollFor=(n,t)=>{const u=abs(n[1])>.98?[1,0,0]:[0,1,0],x=unit(u[1]*n[2]-u[2]*n[1],u[2]*n[0]-u[0]*n[2],u[0]*n[1]-u[1]*n[0]),y=[n[1]*x[2]-n[2]*x[1],n[2]*x[0]-n[0]*x[2],n[0]*x[1]-n[1]*x[0]];return Math.atan2(-(x[0]*t[0]+x[1]*t[1]+x[2]*t[2]),y[0]*t[0]+y[1]*t[1]+y[2]*t[2])}

// ---------------------------------------------------------------------------------------------------------------------
// Shaders
const vec=(a,n=4)=>`vec${n}(${a.map(v=>(+v).toFixed(5)).join(',')})`
const PRESSED=/^(broad|fine|pink|bauhinia|hedge|acacia|sprig|ivy|litter|pine(mid|far))/
const TABLE=`const vec4 RECT[${NAMES.length}]=vec4[${NAMES.length}](${NAMES.map(k=>vec(CELLS[k].slice(1,5))).join(',')});
const ivec4 LAY[${NAMES.length}]=ivec4[${NAMES.length}](${NAMES.map(k=>{const [l,,,,,,n=1,mid=k,far=mid]=CELLS[k];return `ivec4(${l},${PRESSED.test(k)?n:-n},${CELL[mid]},${CELL[far]})`}).join(',')}); // layer, pictures side by side (negative: flat, painted), stand-ins
const int LOOSE_A=${CELL.acacia},GRASS=${CELL.grass},BLOSSOM=${CELL.blossom},BAMBOO=${CELL.bamboo},PINE=${CELL.pine},FERN=${CELL.fern},FLAME=${CELL.flame};
const float ASP[${NAMES.length}]=float[${NAMES.length}](${NAMES.map(k=>CELLS[k][5].toFixed(2)).join(',')});`
// Shared by leaves and wood. Gusts travel along the wind; stems bend like rods held at the foot, limbs swing on their own.
const COMMON=`
uniform highp sampler2D tPlant;uniform vec4 uWind;uniform vec3 uEye;uniform float uReach,uNear,uBefore,uTwig,uBloom[6]; // uTwig: thinnest wood that is drawn, for each metre of distance; uNear: distance within which leaves are drawn one by one; uBefore: the moment of the last picture
in vec4 aI0,aI1,aI2; // first item, first of the plant, number, least share + 2 x flowers + 16 x how closely others stand around (0-7) | tint, seed | crown height, radius, reach (negative: single leaves near by), flex
float hash1(float x){return fract(sin(x*12.9898)*43758.5453);}
vec4 item(int i,int k){int a=i*4+k;return texelFetch(tPlant,ivec2(a&1023,a>>10),0);}
vec3 sway(vec3 root,vec3 q,float w,float ph,float t){
 float k=uWind.z,s=aI1.w*6.2832,h=max(q.y,0.),x=dot(root.xz,uWind.xy);vec3 D=vec3(uWind.x,0.,uWind.y),C=vec3(-D.z,0.,D.x);
 float g=.62+.38*sin(t*.41-x*.045+s*.3)*sin(t*.27+x*.017+1.7),a=k*k*g,b=k*g,f=h*h*aI2.w;
 vec3 o=D*f*(a*.0052+b*.0012*sin(t*1.25+s-x*.05))+C*f*b*.0009*sin(t*.93+s*2.);
 o+=(D*sin(t*1.9+ph-x*.08)+vec3(0.,.8,0.)*sin(t*1.57+ph*1.7)+C*.6*sin(t*1.43+ph*2.3))*w*(b*.06+a*.13);
 o.y-=dot(o.xz,o.xz)*.5/max(h,1.);return o;
}
// The sky-visibility map is drawn from straight above and takes everything for solid ground; there plants count as low bushes,
// so that daylight still reaches the ground and the stems under a canopy.
void flatten(inout vec3 p,float sc){if(viewMatrix[1][2]>.99999&&projectionMatrix[0][0]<.0032)p.y=min(p.y*.35,2.2/max(sc,.01));}
// How far a point has swayed since the last picture: with that the smoothing finds each leaf again. Further off it is less than a tenth of a pixel.
#ifdef MOVES
#define SINCE(now,then) if(abs(uTime-uBefore-.06)<.08&&distance(uEye,root)<80.)movedBy=(now)-(then);
#else
#define SINCE(now,then)
#endif
// Share of a cluster that is drawn as single leaves instead of a picture
float loose(vec3 root,mat3 M,vec3 at){return 1.-smoothstep(uNear*.72,uNear,distance(uEye,root+M*at));}
float share(vec3 root,vec3 up,float sc,out float d){d=max(1.,distance(uEye,root+up*aI2.x)-aI2.y*sc);d/=max(abs(aI2.z)*sc,.01);return clamp(pow(1.16*uReach/d,1.22),mod(aI0.w,2.),1.);}
// Deep between closely standing crowns there is little sky
float among(float y){return mix(1.,.15+.85*smoothstep(-.7,.9,(y-aI2.x)/max(aI2.y*.8,.1)),floor(aI0.w/16.)/7.);}
`
const LEAFV=TABLE+COMMON+`
uniform vec3 uSunDir;
out vec3 vCrown,vTone;out vec4 vLeaf;flat out vec3 vAxis;flat out ivec2 vCell;out vec2 vLoc;` // way the crown faces, colour | sky light, chance, share drawn as single leaves, share of the crown's way in that of a leaf | across the card | layer, pictures along a side of it (0: painted, no relief) | place on the card
const LEAFD=`
void displace(inout vec3 p,inout vec3 n){
 float fi=aI0.x+uv.x,r=(fi-aI0.y+.5)/aI0.z;int id=int(fi+.5);p=vec3(0.);vCrown=vTone=vAxis=vec3(0.);vLeaf=vec4(0.);vCell=ivec2(0);vLoc=vec2(0.);
 if(r>1.)return;
 mat3 M=mat3(instanceMatrix);float sc=length(M[0]),is=1./max(sc*sc,1e-6),d;vec3 root=instanceMatrix[3].xyz;
 float f=share(root,M[1],sc,d),vis=1.-smoothstep(f,f*1.16,r);if(vis<=0.)return;
 vec4 a=item(id,0),b=item(id,1),c=item(id,2),e=item(id,3);bool prox=position.z>0.;
 int ce=int(e.x+.5);bool stand=ce>=64;ce&=63;float h1=hash1(float(id)+aI1.w*91.),h2=hash1(float(id)*1.7+3.+aI1.w*37.),m=min(pow(f,-.40),3.2);
 #ifdef FROND
 float ln=a.w*vis,v=position.y,x=position.x,ba=e.y+.12*(h1-.5),th=ba*v;vec3 D=b.xyz,Up=c.xyz,Sd=cross(D,Up);
 vec2 arc=vec2(sin(th),1.-cos(th))/max(ba,.01);vec3 u=Up*cos(th)+D*sin(th),t=D*cos(th)-Up*sin(th);
 float wd=ln*.5*e.w,fo=e.z-.35*x*x;vec3 C=a.xyz+(D*arc.x-Up*arc.y)*ln;
 p=C+(Sd*x*cos(fo)+u*abs(x)*sin(fo))*wd;n=normalize(u-Sd*sign(x)*sin(fo)*.8);
 vUv=vec2(.5+.5*x,1.-v);vLoc=vec2(x,v*2.-1.);vCell=ivec2(LAY[ce].x,0);vAxis=M*Sd/sc;vec3 tone=vec3(.70,.56,.60);
 #define NOD(t) (sway(root,M*a.xyz,0.,0.,t)+(M[1]/sc*sin((t)*(1.7+h1)+h2*6.28)*.6+vec3(uWind.x,0.,uWind.y)*(.8+.5*sin((t)*2.3+h2*9.)))*v*v*ln*sc*(uWind.z*.035+uWind.z*uWind.z*.16))
 vec3 W=NOD(uTime);SINCE(W,NOD(uBefore))
 vec3 cn=normalize(u*.8+Up*.3+vec3(0.,.3,0.));vLeaf=vec4(c.w*mix(.6,1.,v),h1,0.,.45);
 #else
 vec3 N=b.xyz,X=normalize(cross(abs(N.y)>.98?vec3(1.,0.,0.):vec3(0.,1.,0.),N)),Y=cross(N,X),T0=X;float cr=cos(b.w),sr=sin(b.w);X=X*cr+Y*sr;Y=Y*cr-T0*sr;
 if(ce==BLOSSOM)m=sqrt(m); // flowers stay small
 float ks=0.;if(aI2.z<0.&&!prox&&!stand&&(ce<4||ce==LOOSE_A)){ks=loose(root,M,a.xyz);if(ks>.998)return;}
 float half0=a.w*m*vis*(1.+position.z);vec3 C=a.xyz-c.xyz*a.w*(m-1.)*.62,q=M*C;
 // Seen from afar the cards turn toward the eye, and in the shadow maps toward the sun, so a few cards stay a full crown
 if(!stand){vec3 fo=normalize((prox?uSunDir:normalize(uEye-root-q))*M);float k=prox?.8:smoothstep(1.3,4.5,d)*.5;if(dot(N,fo)<0.){N=-N;X=-X;}N=normalize(mix(N,fo,k));X=normalize(X-N*dot(X,N));Y=cross(N,X);}
 vec2 g=position.xy;float bd=prox?0.:e.y*(1.-smoothstep(.72,1.05,d)),as=ASP[ce];
 float w=smoothstep(.08,.9,length(a.xz)/aI2.y),ph=dot(a.xyz,vec3(.83,.61,.74));vec3 W=sway(root,q,w*step(.001,aI2.w),ph,uTime);
 float fs=3.4+1.6*h1,fp=ph*2.+h2*2.,fa=(uWind.z*.05+uWind.z*uWind.z*.09)*min(1.,aI2.w*4.)*(stand?g.y*1.1+1.1:g.y)*half0,fl=sin(uTime*fs+fp)*fa;
 SINCE(W+M*N*fl,sway(root,q,w*step(.001,aI2.w),ph,uBefore)+M*N*sin(uBefore*fs+fp)*fa)
 if(ce==GRASS)as*=mix(1.,inversesqrt(m),.75); // thinner grass spreads, it does not grow taller
 vec3 L=(X*g.x+Y*g.y*as-N*dot(g,g)*bd)*half0+N*fl;
 p=C+L;n=normalize(N+(X*g.x+Y*g.y)*bd*1.7);if(prox)p-=normalize(uSunDir*M)*(stand?.04:min(.5,aI2.y*.12)); // moved a little along the light, so that a card does not shade itself; the boughs shade one another
 // A card that has grown takes a picture with smaller leaves on it; each changes at a moment of its own
 float big=m*(.86+.28*h2);int lv=big<1.5?ce:big<2.4?LAY[ce].z:LAY[ce].w,pics=LAY[lv].y;vec4 R=RECT[lv];if(pics>1){int v=int(h1*(float(pics)-.001));R.xy+=R.zw*vec2(v&1,v>>1);}
 vUv=R.xy+vec2(g.x*.5+.5,.5-g.y*.5)*R.zw;vLoc=g;vCell=ivec2(LAY[lv].x,pics>0?int(1./R.z+.5):0);vAxis=M*X/sc;vec3 tone=pics>0?(ce==PINE?vec3(.80,.90,.92):ce==BAMBOO?vec3(1.10,1.08,.86):vec3(1.)):LAY[ce].x==7&&ce!=FLAME?ce==FERN?vec3(.56,.42,.58):vec3(.84,.70,.78):ce==BAMBOO?vec3(.60,.47,.54):vec3(.74,.60,.66); // paint is always too green
 vec3 cn=c.xyz+(X*g.x+Y*g.y)*(stand?.25:.62);vLeaf=vec4(c.w,h1,ks,!stand?.3:pics>0?.5:.85);
 #endif
 flatten(p,sc);p+=(W*M)*is;vCrown=normalize(M*cn);vLeaf.x*=among(a.y);
 int kin=int(mod(floor(aI0.w*.5),8.));vCell.y+=kin*8+int(uBloom[kin]*clamp(1.35*fract(aI1.w*7.3)-.12+.5*(h2-.5),0.,1.)*15.+.5)*64; // what flowers, and how much of it
 float hu=h1-.5;vTone=aI1.rgb*tone*(1.+vec3(.30,.08,-.10)*hu*(.35+h2*.65))*(.90+.2*h2);
 vTone*=mix(vec3(1.),vec3(.88,.93,.98),smoothstep(50.,260.,distance(uEye,root))); // crowns far off show more of their own shade
}`
// Single leaves: the frame of the cluster is the same as above, the arrangement comes with the mesh
const SPRAYV='in vec4 aL;in vec3 aB;out vec4 vL;'+LEAFV // across, along, 1 = twig, chance | foot of the leaf on its twig
const SPRAYD=`
void displace(inout vec3 p,inout vec3 n){
 float fi=uv.x;vec3 q0=p,n0=n;p=vec3(0.);vCrown=vTone=vAxis=vec3(0.);vLeaf=vec4(0.);vCell=ivec2(0);vLoc=vec2(0.);vL=aL;if(fi>aI0.z-.5)return;
 int id=int(aI0.x+fi+.5);mat3 M=mat3(instanceMatrix);float sc=length(M[0]),is=1./max(sc*sc,1e-6);vec3 root=instanceMatrix[3].xyz;
 vec4 a=item(id,0),b=item(id,1),c=item(id,2),e=item(id,3);float k=loose(root,M,a.xyz);if(k<=0.)return;
 int ce=int(e.x+.5)&63;float h1=hash1(e.z+aI1.w*91.),h2=hash1(e.z*1.7+3.+aI1.w*37.);
 vec3 N=b.xyz,X=normalize(cross(abs(N.y)>.98?vec3(1.,0.,0.):vec3(0.,1.,0.),N)),Y=cross(N,X),T0=X;float cr=cos(b.w),sr=sin(b.w);X=X*cr+Y*sr;Y=Y*cr-T0*sr;
 vec3 g=mix(aB,q0,k);
 float w=smoothstep(.08,.9,length(a.xz)/aI2.y),ph=dot(a.xyz,vec3(.83,.61,.74)),fs=2.6+3.*aL.w,fp=aL.w*41.+h2*6.;vec3 W=sway(root,M*a.xyz,w*step(.001,aI2.w),ph,uTime),fa=n0*aL.y*.16*(uWind.z*.35+uWind.z*uWind.z*.8)*min(1.,aI2.w*4.);g+=fa*sin(uTime*fs+fp);
 SINCE(W+M*(X*fa.x+Y*fa.y+N*fa.z)*a.w*sin(uTime*fs+fp),sway(root,M*a.xyz,w*step(.001,aI2.w),ph,uBefore)+M*(X*fa.x+Y*fa.y+N*fa.z)*a.w*sin(uBefore*fs+fp))
 p=a.xyz+(X*g.x+Y*g.y+N*g.z)*a.w+(W*M)*is;n=normalize(X*n0.x+Y*n0.y+N*n0.z);
 vCrown=normalize(M*(c.xyz+(X*q0.x+Y*q0.y)*.62));vLeaf=vec4(c.w*among(a.y),h1,k,.4);vCell=ivec2(ce);vLoc=q0.xy;
 float hu=h1-.5;vTone=aI1.rgb*(1.+vec3(.30,.08,-.10)*hu*(.35+h2*.65))*(.90+.2*h2);
}`
// Near by the eye finds its way into the shade of a crown: light that has gone through leaves and light from the ground show every leaf there. Far off only
// the dark is left. 1 = in the heart of a crown that is close
const HEART=`
float hearted(){
 #ifdef FROND
 return 0.;
 #else
 return (1.-vLeaf.x)*(1.-smoothstep(16.,60.,distance(cameraPosition,vP)));
 #endif
}`
const SPRAYS=HEART+`
in vec4 vL;
${OUTLINE}${BLADE}
void surface(inout Surf s){
 vec3 V=normalize(cameraPosition-vP),C=normalize(vCrown),N=normalize(vN);bool under=dot(N,V)<0.;if(under)N=-N;float heart=hearted();
 float t=vL.y,x=abs(vL.x)*1.3,q=vL.w,wet=uScene.x,sv=skyVis(vP,normalize(C+vec3(0.,.35,0.))).w*.75+.25;s.ng=normalize(C+vec3(0.,.35,0.));
 // Leaf by leaf in the sun or in the shade of others: more shade towards the heart of the spray
 float lit=smoothstep(.30,.52,fract(q*29.3)+.42*length(vLoc)-.12);s.sun*=mix(.12,1.,lit)*mix(.45,1.,smoothstep(-.4,.2,dot(C,uSunDir)));
 if(vL.z>.5){s.alb=vec3(.105,.080,.052)*(.7+.6*q);s.rough=.85;s.n=normalize(N+C*.5);s.ao=vLeaf.x*.8;s.emit=s.alb*s.ao*sv*irradiance(s.n)*.5;return;}
 int k=vCell.x==LOOSE_A?4:min(vCell.x,3);if(outline(k,x,t)<0.)discard;
 float aa=max(pxOf(x),1e-4),rib=1.-smoothstep(.02,.05+aa,x),v=t*(k==4?0.:8.)-x*2.4,fw=pxOf(v),vein=(1.-smoothstep(.06,.14+fw,abs(fract(v)-.5)))*(1.-smoothstep(.2,.7,fw)),rim=smoothstep(.75,1.,x);
 s.alb=blade(k,q>.994?-1.:q>.8?(q-.8)*4.6:q*.27,fract(q*7.))*vTone*(.62+.72*fract(q*13.7))*(1.+rib*.45-vein*.14+rim*.12)*(.93+.14*vnoise(vec2(vL.x*3.+q*50.,t*7.)));if(under)s.alb=mix(s.alb,vec3(dot(s.alb,vec3(.3,.6,.1)))*1.25,.45);
 s.n=normalize(N+C*.25);s.rough=mix(under?.8:.44,.7,rib);s.f0=under?.018:.03;s.trans=.5;s.ao=(vLeaf.x+.62*heart)*mix(.55,1.,smoothstep(0.,.6,dot(vLoc,vLoc)))*mix(.7,1.,lit);if(dot(s.n,uSunDir)<0.)s.alb*=vec3(1.3,1.3,.6);
 s.rough=mix(s.rough,.26,wet*.6);s.alb*=1.-.22*wet;
 s.emit=mix(vec3(dot(s.alb,vec3(.3,.6,.1))),s.alb,.75)*s.ao*sv*(irradiance(normalize(s.n+vec3(0.,.4,0.)))*.6+irradiance(normalize(vec3(0.,.6,0.)-s.n))*.5)*(1.+2.*heart)+s.alb*vec3(1.15,1.20,.55)*uSunCol*(max(uSunDir.y,0.)*.028*(1.+6.*heart)*sv*sqrt(max(s.ao,0.)));
}`
const LEAFF=`
const int LOOSE_A=${CELL.acacia};uniform sampler2DArray tLeaf,tLeafN;in vec3 vCrown,vTone;in vec4 vLeaf;flat in vec3 vAxis;flat in ivec2 vCell;in vec2 vLoc;`
const LEAFS=HEART+`
const vec3 BLOOM[6]=vec3[6](vec3(0.),vec3(.27,.265,.175),vec3(.105,.062,.036),vec3(.20,.165,.045),vec3(.40,.055,.02),vec3(.42,.33,.40)); // -, cream catkins, young red leaves, yellow, scarlet, lilac
void surface(inout Surf s){
 int pics=vCell.y&7,kin=vCell.y>>3&7;float full=float(vCell.y>>6)/15.;
 float L=float(vCell.x),by=uBias-.23;vec3 V=normalize(cameraPosition-vP),Nc=normalize(vN),C=normalize(vCrown);bool under=!gl_FrontFacing,stand=vLeaf.w>.8;float heart=hearted();
 vec4 c=texture(tLeaf,vec3(vUv,L),by),q=texture(tLeafN,vec3(vUv,L),by);
 float z=float(textureSize(tLeafN,0).x);vec2 ux=dFdx(vUv)*z,uy=dFdy(vUv)*z;float lod=max(0.,.5*log2(max(max(dot(ux,ux),dot(uy,uy)),1e-6))+by);
 // The outline is the same from picture to picture, so that it settles sharp. Cards seen edge-on thin out; where single leaves take over, leaf after leaf goes.
 if(c.a<1.-.5*smoothstep(.03,.2,abs(dot(Nc,V)))||vLeaf.z>0.&&vnoise(vLoc*6.+vLeaf.y*97.)<vLeaf.z)discard;
 vec3 X=normalize(vAxis-Nc*dot(vAxis,Nc)),Y=cross(Nc,X);vec2 t=q.xy*2.-1.;vec3 leaf=normalize(X*t.x+Y*t.y+Nc*sqrt(max(.06,1.-dot(t,t))));if(under)leaf=-leaf;
 // Sun and sky among the leaves of one card: what rises toward the light throws its shade on this point, what stands around it takes its sky
 float lit=.8,open=1.,gloss=.2;
 if(pics>0){
  vec3 l=vec3(dot(uSunDir,X),dot(uSunDir,Y),dot(uSunDir,Nc));float len=max(length(l.xy),.06),el=max(l.z,0.)/len,st=pics>2?.06:.11,h=q.b*RELIEF;vec2 d=l.xy/len,w=vec2(.5,-.5)/float(pics);
  float a=textureLod(tLeafN,vec3(vUv+(clamp(vLoc+d*st,-.97,.97)-vLoc)*w,L),lod).a*RELIEF-h-el*st,b=textureLod(tLeafN,vec3(vUv+(clamp(vLoc+d*st*3.,-.97,.97)-vLoc)*w,L),lod+1.).a*RELIEF-h-el*st*3.;
  lit=(1.-smoothstep(0.,.05,a))*(1.-.85*smoothstep(0.,.09,b));lit=mix(lit,.85-.6*q.b,smoothstep(.05,-.3,l.z));
  float wide=log2(z/float(pics)),m=textureLod(tLeafN,vec3(vUv,L),max(lod+1.,wide-3.4)).a*RELIEF,o=textureLod(tLeafN,vec3(vUv,L),max(lod+1.,wide-2.)).a*RELIEF;
  open=(1.-.8*smoothstep(-.05,.12,m-h))*(1.-.6*smoothstep(-.06,.16,o-h));lit*=.25+.75*open;gloss=under?.1:1.;
 }
 s.n=normalize(mix(leaf,C,vLeaf.w));s.ng=normalize(C+vec3(0.,.35,0.));
 float gr=vCell.x==5&&stand&&pics==0?mix(.38,1.,sat(vLoc.y*.5+.55)):1.;s.alb=clamp(c.rgb*vTone,vec3(.004),vec3(.8));s.ao=(vLeaf.x+.62*heart)*gr*mix(open,1.,.5*heart);
 if(full>0.&&pics>0){bool wild=kin<4;float f=smoothstep(.72-.5*full,.86-.46*full,q.b+(wild?.55*(C.y-.55):.22*(C.y-.3)));s.alb=mix(s.alb,BLOOM[kin]*clamp(.4+dot(c.rgb,vec3(5.,10.,1.7)),.5,1.4),f*(wild?.7:1.));gloss*=1.-f;}
 if(!stand||vCell.x!=5||pics>0)s.sun*=lit*mix(.45,1.,smoothstep(-.4,.2,dot(C,uSunDir)));
 // Waxy leaves that happen to lie right flash in the sun, the light that comes through a blade is yellower
 float afar=sat(lod),g=gloss*smoothstep(mix(.90,.972,afar),.998,dot(leaf,normalize(V+uSunDir)))*mix(.42,1.,afar); // close to the eye a soft sheen, not a white patch
 s.sun*=1.+.9*g;s.alb=mix(s.alb,vec3(.13,.15,.125),.6*g);if(dot(s.n,uSunDir)<0.)s.alb*=vec3(1.3,1.3,.6);
 s.trans=.5;s.rough=mix(.85,.66,gloss);s.f0=.018;float wet=uScene.x;s.rough=mix(s.rough,.3,wet*.6);s.alb*=1.-.22*wet;
 // Daylight scattered on from leaf to leaf, skylight that comes through the blade from its other side, and what is left of the sun after two or three
 // leaves: seen from below a crown is dark and greenish, never black
 float sv=skyVis(vP,s.ng).w*.75+.25;s.emit=mix(vec3(dot(s.alb,vec3(.3,.6,.1))),s.alb,.8)*s.ao*sv*(irradiance(normalize(s.n+vec3(0.,.4,0.)))*.6+irradiance(normalize(vec3(0.,.6,0.)-s.n))*.5)*(1.+2.*heart)+s.alb*vec3(1.15,1.20,.55)*uSunCol*(max(uSunDir.y,0.)*.028*(1.+6.*heart)*sv*sqrt(max(s.ao,0.)));
}`.replaceAll('RELIEF',RELIEF.toFixed(2))
const LEAFCUT='uniform sampler2DArray tLeaf;flat in ivec2 vCell;void cut(){if(texture(tLeaf,vec3(vUv,float(vCell.x))).a<.45)discard;}'
const WOODV=COMMON+'flat out ivec2 vSty;out vec4 vWood;'
const WOODD=`
void displace(inout vec3 p,inout vec3 n){
 float fi=aI0.x+uv.x,r=(fi-aI0.y+.5)/aI0.z;int id=int(fi+.5);p=vec3(0.);vSty=ivec2(0,255);vWood=vec4(0.);if(r>1.)return;
 mat3 M=mat3(instanceMatrix);float sc=length(M[0]),is=1./max(sc*sc,1e-6);vec3 root=instanceMatrix[3].xyz;float thin=mod(aI0.w,2.)>.99?0.:uTwig*(1.+.1*floor(aI0.w/16.))*distance(uEye,root+M[1]*aI2.x)/sc;
 vec4 A=item(id,0),B=item(id,1),Ta=item(id,2),Tb=item(id,3);float z=position.z;int code=int(floor(Ta.w/64.)),st=code/4,rf=code-st*4;
 vec3 way=B.xyz-A.xyz;float far=max(length(way),1e-4);way/=far;
 vec3 P=mix(A.xyz,B.xyz,z)+far*z*(1.-z)*((1.-z)*(Ta.xyz-way)-z*(Tb.xyz-way)),t=normalize(mix(Ta.xyz,Tb.xyz,z)),ref=rf==0?vec3(1.,0.,0.):rf==1?vec3(0.,1.,0.):vec3(0.,0.,1.),u=normalize(cross(t,ref)),v=cross(t,u);
 float R=mix(A.w,B.w,z),vis=thin>0.?smoothstep(thin*.75,thin*1.7,R):1.,th=uv.y*6.2831853,y=max(P.y,0.),k=0.,dk=0.;
 if(st<2||st==9||st==10){float s=aI1.w*20.,fl=.62*exp(-y/max(R*1.5,.04))*step(.05,R)*step(length(P.xz),R*2.5);k+=fl*(.75+.5*sin(th*4.+s));dk+=fl*2.*cos(th*4.+s);
  if(st==1){float w=smoothstep(.1,.32,R)*.17,q=y*.55;k+=w*(sin(th*5.+q)+.7*sin(th*8.-q*1.4+1.));dk+=w*(5.*cos(th*5.+q)+5.6*cos(th*8.-q*1.4+1.));}}
 vec3 o=u*position.x+v*position.y;p=P+o*R*(1.+k)*vis;n=normalize(o*length(B.xyz-A.xyz)+t*(A.w-B.w)-(v*position.x-u*position.y)*dk*.8*length(B.xyz-A.xyz));
 float w=smoothstep(.08,.9,length(P.xz)/aI2.y),ph=dot(P,vec3(.83,.61,.74));vec3 W=sway(root,M*P,w*step(.001,aI2.w),ph,uTime);SINCE(W,sway(root,M*P,w*step(.001,aI2.w),ph,uBefore))flatten(p,sc);p+=(W*M)*is;
 float len=6.2831853*R*sc,rep=len>.9?floor(len/1.2+.5)*1.2:.6;vUv=vec2(uv.y*rep,mix(fract(Ta.w/64.)*64.,fract(Tb.w/64.)*64.,z)*sc);
 vSty=ivec2(st,int(aI1.w*255.)+256*int(Tb.w/64.+.01));vWood=vec4(P,R*sc);
}`
const lin=h=>[1,3,5].map(i=>{const c=parseInt(h.slice(i,i+2),16)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4})
const BARK=['#6f6250','#746a5c','#a39c8d','#7f8f55','#8a9152','#9a6245','#4d5a4a','#3f3328','#3a4a28','#8d8576','#7d5b44','#6a5745']
const WOODF=`flat in ivec2 vSty;in vec4 vWood;const vec3 BARK[12]=vec3[12](${BARK.map(h=>vec(lin(h),3)).join(',')});`
const WOODS=`
void surface(inout Surf s){
 int st=vSty.x;vec3 t=BARK[st]*(.86+.28*fract(float(vSty.y&255)*.37));s.ao*=float(vSty.y>>8)/15.;
 if(st==8){float k=fbm2(vWood.xz*9.+vWood.y*5.);s.alb=t*(.35+.8*k);s.ao=.55;s.rough=.9;return;}
 if(st==4){ // Bamboo: a dark groove at each node and waxy bloom below it; old stems turn to straw, lichen grows on them
  float v=vUv.y/.36+.2*vnoise(vWood.xz*3.),f=fract(v),aa=pxOf(v),far=1.-smoothstep(.25,.9,aa),node=(1.-smoothstep(.014,.034+aa,min(f,1.-f)))*far,old=vnoise(vWood.xz*7.+vec2(float(vSty.y&255),3.));
  s.alb=mix(vec3(.066,.086,.034),vec3(.19,.155,.078),smoothstep(.56,.86,old))*(.72+.5*vnoise(vec2(vUv.x*22.,vUv.y*2.3)))*(1.+.55*smoothstep(.68,.97,f)*far)*(1.-.55*node);
  s.alb=mix(s.alb,vec3(.20,.21,.17),.5*smoothstep(.62,.8,fbm2(vec2(vUv.x*16.,vUv.y*7.))));s.rough=.5;s.ao*=mix(.5,1.,smoothstep(0.,.9,vWood.y));return;}
 if(st==2||st==3){
  // Palm stem: leaf scars as rings
  float v=vUv.y/.13+(st==2?.25*vnoise(vec2(vUv.x*6.,vUv.y*2.)):0.),g=abs(fract(v)-.5)*2.,aa=pxOf(v)*2.,ring=(1.-smoothstep(.0,.2+aa,1.-g))*(1.-smoothstep(.5,2.,aa));
  s.alb=st==2?t*(.8+.35*vnoise(vec2(vUv.x*14.,vUv.y*3.)))*(1.-.42*ring):t*(.85+.3*vnoise(vec2(vUv.x*30.,vUv.y*1.5)));s.rough=st==2?.86:.46;s.ao*=mix(.6,1.,smoothstep(0.,.4,vWood.y));return;}
 if(st==5||st==6){tableSurface(s,st==5?${MAT.stucco}:${MAT.polished},vUv,vP,t*2.);s.alb=min(s.alb,vec3(.5));return;}
 if(st==7){tableSurface(s,${MAT.ground},vP.xz,vP,t*1.6);return;}
 tableSurface(s,${MAT.bark},vUv,vP,t);
 // Lichen on the weather side, moss in the damp at the foot
 float m=smoothstep(.52,.72,fbm2(vec2(vUv.x*2.1+float(vSty.y&255),vUv.y*.8)));s.alb=mix(s.alb,st==10?s.alb*1.25:vec3(.20,.20,.165),m*(st==9?.45:.32));
 s.alb=mix(s.alb,vec3(.05,.065,.028),.5*smoothstep(.55,.8,fbm2(vP.xz*2.+vP.y*1.3))*exp(-max(vWood.y,0.)*.6)*step(.04,vWood.w));
 s.ao*=mix(.62,1.,smoothstep(0.,.5,vWood.y))*AMB;
}`

// ---------------------------------------------------------------------------------------------------------------------
// Chunks: small meshes whose vertices only know their card or segment number
function cardChunk(n,grid,grow=0,step=1){
 const pos=[],uv=[],idx=[];for(let i=0;i<n;i++){const k=pos.length/3;for(let b=0;b<=grid;b++)for(let a=0;a<=grid;a++){pos.push(a/grid*2-1,b/grid*2-1,grow);uv.push(floor(i*step),0)}for(let b=0;b<grid;b++)for(let a=0;a<grid;a++){const q=k+b*(grid+1)+a;(a+b)&1?idx.push(q,q+1,q+grid+1,q+1,q+grid+2,q+grid+1):idx.push(q,q+1,q+grid+2,q,q+grid+2,q+grid+1)}}
 return geometry(pos,uv,idx)
}
function frondChunk(n,rows,grow=0){const pos=[],uv=[],idx=[];for(let i=0;i<n;i++){const k=pos.length/3;for(let b=0;b<=rows;b++)for(const x of [-1,0,1]){pos.push(x,b/rows,grow);uv.push(i,0)}for(let b=0;b<rows;b++)for(const a of [0,1]){const q=k+b*3+a;idx.push(q,q+1,q+4,q,q+4,q+3)}}return geometry(pos,uv,idx)}
// n pieces of wood, each with a ring at both ends; near by with one in the middle as well, so that a limb bends and does not kink like a pipe
function woodChunk(n,sides,spans=1){const pos=[],uv=[],idx=[],w=sides+1;for(let i=0;i<n;i++){const k=pos.length/3;for(let z=0;z<=spans;z++)for(let a=0;a<=sides;a++){pos.push(cos(a/sides*TAU),sin(a/sides*TAU),z/spans);uv.push(i,a/sides)}for(let z=0;z<spans;z++)for(let a=0;a<sides;a++){const q=k+z*w+a;idx.push(q,q+1,q+w+1,q,q+w+1,q+w)}}return geometry(pos,uv,idx)}
// n clusters of four twigs with nine leaves each. A leaf is a kite folded along its midrib and bent down at the tip; the outline is cut by the shader.
function sprayChunk(n){
 const pos=[],nor=[],uv=[],L=[],B=[],idx=[],V=(p,d,i,l,b)=>{pos.push(...p);nor.push(...unit(...d));uv.push(i,0);L.push(...l);B.push(...b);return pos.length/3-1},at=(p,...m)=>[0,1,2].map(k=>p[k]+m.reduce((s,[d,l])=>s+d[k]*l,0)),X=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
 for(let i=0;i<n;i++){
  const r=rng(401+i*7),a0=r()*TAU,leaf=(p,d,up,l,w)=>{
   d=unit(...d);const s=unit(...X(d,up)),u=X(s,d),q=r(),m=at(p,[d,l*.45],[u,l*.05]),z=at(p,[d,l*.97],[u,-l*.13]),e=[at(m,[s,-w*.68],[u,w*.16]),at(m,[s,w*.68],[u,w*.16])]
   const k=[V(p,at(u,[d,-.15]),i,[0,0,0,q],p),V(e[0],at(u,[s,.42]),i,[-1,.45,0,q],p),V(m,u,i,[0,.45,0,q],p),V(e[1],at(u,[s,-.42]),i,[1,.45,0,q],p),V(z,at(u,[d,.35]),i,[0,1,0,q],p)];idx.push(k[0],k[2],k[1],k[2],k[4],k[1],k[0],k[3],k[2],k[3],k[4],k[2])}
  for(let t=0;t<4;t++){
   const a=a0+t*TAU/4+r.range(-.35,.35),z=r.range(-.12,.34),d=unit(cos(a),sin(a),z),len=r.range(.55,.72),b=r.range(-.5,.5),o=[r.range(-.12,.12),r.range(-.12,.12),r.range(-.1,.1)],on=f=>at(o,[d,len*f],[[-sin(a),cos(a),-.25],b*len*f*f*.5]),dir=f=>unit(...at(on(min(1,f+.02)),[on(f-.02),-1]))
   for(let j=0;j<9;j++){const f=j===8?1:.14+j*.105,s=j===8?0:j&1?1:-1,D=dir(f),side=unit(-D[1],D[0],r.range(-.25,.3)),up=unit(r.range(-.42,.42),r.range(-.42,.42),1);leaf(on(f),at(D,[side,s*r.range(.85,1.35)],[[0,0,1],r.range(-.3,.12)]),up,r.range(.27,.37)*(j===8?1.05:1),r.range(.13,.17))}
   const c=[-sin(a),cos(a),0],w=.011,k=[V(at(o,[c,-w]),[0,0,1],i,[0,0,1,.3],o),V(at(o,[c,w]),[0,0,1],i,[0,0,1,.5],o),V(at(on(.5),[c,-w*.8]),[0,0,1],i,[0,.5,1,.4],on(.5)),V(at(on(.5),[c,w*.8]),[0,0,1],i,[0,.5,1,.6],on(.5)),V(on(1),[0,0,1],i,[0,1,1,.5],on(1))];idx.push(k[0],k[1],k[3],k[0],k[3],k[2],k[2],k[3],k[4])
  }
 }
 const g=geometry(pos,uv,idx);g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('aL',new T.Float32BufferAttribute(L,4));g.setAttribute('aB',new T.Float32BufferAttribute(B,3));return g
}
const geometry=(pos,uv,idx)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);return g}
class Layer{
 constructor(engine,geo,proxy,mat,cap,size,opts={}){
  this.cap=cap;this.size=size;this.n=0;this.tris=geo.index.count/3;const m=this.mesh=new T.InstancedMesh(geo,undefined,cap);m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.count=0
  this.at=[0,1,2].map(i=>{const a=new T.InstancedBufferAttribute(new Float32Array(cap*4),4).setUsage(T.DynamicDrawUsage);geo.setAttribute('aI'+i,a);proxy?.setAttribute('aI'+i,a);return a})
  m.boundingSphere=new T.Sphere(new T.Vector3(),1e4);m.frustumCulled=false;m.name='plants';engine.add(m,mat,{proxy,...opts})
 }
 // Adds the items from..n of a list that starts at `first` and holds `of`; q = the plant, g = its size now
 put(q,g,first,of,n,least=q.m.least,from=0){
  if(Layer.dry){for(let i=from;i<n&&this.n<this.cap;i+=this.size)this.n++;return}
  const M=this.mesh.instanceMatrix.array,A=this.at[0].array,B=this.at[1].array,C=this.at[2].array,P=q.m;for(let i=from;i<n;i+=this.size){
   if(this.n>=this.cap)return;const k=this.n*16,j=this.n++*4,c=q.c*g,s=q.s*g
   M[k]=c;M[k+1]=q.gx*c-q.gz*s;M[k+2]=-s;M[k+3]=0;M[k+4]=q.lx*g;M[k+5]=g*q.up;M[k+6]=q.lz*g;M[k+7]=0;M[k+8]=s;M[k+9]=q.gx*s+q.gz*c;M[k+10]=c;M[k+11]=0;M[k+12]=q.x;M[k+13]=q.y;M[k+14]=q.z;M[k+15]=1
   A[j]=first+i;A[j+1]=first;A[j+2]=of;A[j+3]=min(1,least/of)+q.kin*2+q.close*16;B[j]=q.t[0];B[j+1]=q.t[1];B[j+2]=q.t[2];B[j+3]=q.seed;C[j]=P.mid;C[j+1]=P.R;C[j+2]=q.loose?-P.reach:P.reach;C[j+3]=P.flex
  }
 }
 flush(){const m=this.mesh;m.count=this.n;m.visible=this.n>0;const up=(a,w)=>{a.clearUpdateRanges();a.addUpdateRange(0,this.n*w);a.needsUpdate=true};if(this.n){up(m.instanceMatrix,16);for(const a of this.at)up(a,4)}}
}

// ---------------------------------------------------------------------------------------------------------------------
// Where plants may stand: one-metre maps of the distance to the nearest wall and to the nearest carriageway
class Clear{
 constructor(R){this.R=R;const n=this.n=R*2+1;this.wall=new Float32Array(n*n).fill(99);this.road=new Float32Array(n*n).fill(99)}
 fill(map,ring){const {R,n}=this,m=ring.length;let lo=1e9,hi=-1e9;for(const p of ring){lo=min(lo,p[1]);hi=max(hi,p[1])}
  for(let j=max(0,Math.ceil(lo+R));j<=min(n-1,floor(hi+R));j++){const y=j-R,c=[];for(let i=0;i<m;i++){const a=ring[i],b=ring[(i+1)%m];if((a[1]>y)!==(b[1]>y))c.push(a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]))}c.sort((a,b)=>a-b);for(let i=0;i+1<c.length;i+=2)for(let x=max(0,Math.ceil(c[i]+R));x<=min(n-1,floor(c[i+1]+R));x++)map[j*n+x]=0}
  for(let i=0;i<m;i++)this.line(map,ring[i],ring[(i+1)%m],.6)}
 line(map,a,b,w){const {R,n}=this,dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy||1;for(let j=max(0,Math.ceil(min(a[1],b[1])-w+R));j<=min(n-1,floor(max(a[1],b[1])+w+R));j++)for(let i=max(0,Math.ceil(min(a[0],b[0])-w+R));i<=min(n-1,floor(max(a[0],b[0])+w+R));i++){const x=i-R-a[0],y=j-R-a[1],t=sat((x*dx+y*dy)/L);if(hypot(x-dx*t,y-dy*t)<=w)map[j*n+i]=0}}
 grow(map){const n=this.n,q=1.414;for(let j=1;j<n;j++)for(let i=1;i<n-1;i++){const k=j*n+i;map[k]=min(map[k],map[k-1]+1,map[k-n]+1,map[k-n-1]+q,map[k-n+1]+q)}for(let j=n-2;j>=0;j--)for(let i=n-2;i>0;i--){const k=j*n+i;map[k]=min(map[k],map[k+1]+1,map[k+n]+1,map[k+n+1]+q,map[k+n-1]+q)}}
 at(map,x,y){const {R,n}=this,i=Math.round(x+R),j=Math.round(y+R);return i<0||j<0||i>=n||j>=n?99:map[j*n+i]}
}
const pairs=f=>{const o=[];for(let i=0;i<f.length;i+=2)o.push([f[i],f[i+1]]);return o}
function survey(city,extra=[]){
 const C=new Clear(300),near=(x,y,m=60)=>abs(x)<300+m&&abs(y)<300+m
 for(const id in blocks.blocks){const r=blocks.blocks[id][4];if(near(r[0][0],r[0][1]))C.fill(C.wall,r)}
 for(const k in RING)C.fill(C.wall,RING[k]);for(const b of city.buildings)if(near(b.x,b.y))C.fill(C.wall,pairs(b.ring))
 for(const s of city.course.stands)C.fill(C.wall,pairs(s));C.fill(C.wall,pairs(city.course.track[0]));for(const r of extra)C.fill(C.wall,r)
 for(const r of city.roads){if(r.level>0||r.cls>4)continue;const p=pairs(r.pts);for(let i=1;i<p.length;i++)if(near(p[i][0],p[i][1]))C.line(C.road,p[i-1],p[i],r.cls===4?r.w/2+.4:r.w/2+.6)}
 for(const [l,w] of [[TRACK,2.2],[KERB_COURSE,.6]])for(let i=1;i<l.length;i++)if(near(l[i][0],l[i][1]))C.line(C.road,l[i-1],l[i],w)
 {const west=l=>l.filter(p=>p[0]<100);C.fill(C.road,[...west(KERB_COURSE),...west(TRACK).reverse()])} // the measured carriageway between the tram track and the racecourse
 C.grow(C.wall);C.grow(C.road);return C
}

export async function build(ctx){
 const {engine,height,detail=1,asked={plants:[]}}=ctx,opts={}
 // What other parts know about the place: top(x,y,year) roofs of the town, turf(x,y,p) and level(x,y,p) of the lot, keepOut rings
 for(const k of ['top','turf','level','keepOut'])opts[k]=ctx.opts?.[k]||ctx[k]
 // ---- models
 const models=[],kind={};let seed=101
 for(const k in KINDS){kind[k]=[];for(let v=0;v<KINDS[k][0];v++){await breathe();const M=new Model(seed+=37);M.name=k;KINDS[k][1](M,v);M.finish();kind[k].push(models.push(M)-1)}}
 const items=models.reduce((s,m)=>s+m.cards.length+m.fronds.length+m.wood.length+m.near.reduce((n,b)=>n+b.l.length,0),0),rows=Math.ceil(items*4/1024),data=new Float32Array(rows*4096);let at=0
 await breathe();const store=(c,w,e,f,g,h)=>{const k=at++*16,{p,n,c:u}=c;for(let i=0;i<3;i++){data[k+i]=p[i];data[k+4+i]=n[i];data[k+8+i]=u[i]}data[k+3]=c.h;data[k+7]=w;data[k+11]=c.ao;data[k+12]=e;data[k+13]=f;data[k+14]=g;data[k+15]=h}
 for(const m of models){
  m.c0=at;for(const c of m.cards)store(c,c.roll,c.cell+(c.up?64:0),c.bend,0,0)
  m.f0=at;for(const c of m.fronds)store(c,0,c.cell,c.bend,c.up,c.wide)
  m.w0=at;for(const w of m.wood){const k=at++*16,{a,b,ta,tb}=w,v=w.va%32;for(let i=0;i<4;i++){data[k+i]=a[i];data[k+4+i]=b[i];data[k+8+i]=ta[i];data[k+12+i]=tb[i]}data[k+11]=v+(w.style*4+w.ref)*64;data[k+15]=v+w.vb-w.va+64*Math.round(15*(w.ao??1))}
  for(const b of m.near){b.at=at;b.n=b.l.length;for(const i of b.l){const c=m.cards[i];store(c,c.roll,c.cell,c.bend,m.c0+i,0)}}
  m.nc=m.cards.length;m.nf=m.fronds.length;m.nw=m.wood.length;m.girth=Float32Array.from(m.wood,w=>max(w.a[3],w.b[3]));m.stem=m.nw?max(m.wood[0].a[3],m.wood[0].b[3]):0;m.thick=min(m.nw,Math.ceil(m.wood.filter(w=>max(w.a[3],w.b[3])>max(.03,m.stem*.16)).length/8)*8) // stem and main limbs, drawn rounder than the twigs
 }
 const plantTex=new T.DataTexture(data,1024,rows,T.RGBAFormat,T.FloatType);plantTex.needsUpdate=true
 // ---- plants: natural growth, mapped trees, and what the other parts asked for
 const plants=[],R=rng(77)
 const add=(name,x,y,o={})=>{
  const set=kind[name]||kind.shrub,r=rng((x*131+y*977+plants.length*7)|0),m=models[set[o.v===undefined?r.int(0,set.length-1):o.v%set.length]],a=o.rot===undefined?r()*TAU:o.rot*PI/180,b=r.range(.9,1.12),h=r.range(-.05,.05)
  const lean=o.lean??(o.rot===undefined&&m.R>1.5?.05:0),z=o.z??height(x,y)-.05,size=o.s??1,q={m,x,y:z,z:-y,size,c:cos(a),s:sin(a),lx:r.range(-lean,lean),lz:r.range(-lean,lean),seed:r(),t:m.tint.map((v,i)=>v*(o.light??b)*(1+(o.hue??h)*[1,0,-1][i])),kin:o.kin||0,close:0,ring:0,y0:o.y0??-1e4,y1:o.y1??1e4,tau:o.tau||0,span:o.span||.04,from:o.from??-9,to:o.to??99,far:o.far??(m.R*size<1.2?150:m.R*size<2.2?340:6000),gx:o.gx||0,gz:o.gz||0,up:o.tall||1,loose:false,name}
  plants.push(q);return q
 }
 await breathe();wild({...ctx,opts},add,R,detail);await breathe()
 // The photograph of about 1930 looks over the garden from here: trees that would stand before the lens had gone by then, all but the big
 // one at its left edge. They come back smaller once the garden is behind us.
 const EYE=[29.8,-28],BIG=[16.4,-34.6],woody=a=>!(a.from>1.2)&&a.to>1.2,at31=a=>hypot(a.x-BIG[0],a.y-BIG[1])
 const before31=a=>{const x=EYE[0]-a.x,y=abs(a.y-EYE[1]);return /^(tree|acacia|pine|bamboo|banyan|sapling)$/.test(a.kind)&&!(a.from>1)&&woody(a)&&x>-3&&x<27&&y<x*.75+5&&at31(a)>3}
 const frame31=a=>/^(tree|acacia)$/.test(a.kind)&&woody(a)&&at31(a)<=3 // that big one: its leaves fill the upper left of the picture, drive and pond show beneath them
 for(const a of asked.plants||[]){let k=a.kind,s=a.s??1
  if(k==='areca'&&a.from>1.4&&a.from<1.6&&opts.level){const [x,y,g,deep]=a.x>1.2?[2.2,-43.5,1.45,5.7]:[-4,-42,1,0];add(k,x,y,{z:opts.level(x,y,2.8)-deep,s:g,from:a.from,to:a.to});continue} // measured in the photographs of 1956 to 1958; the first is short in the stem and long in the frond
  if(frame31(a)){add('highcrown',a.x,a.y,{z:a.z,rot:a.rot,from:a.from,to:a.to});continue}if(before31(a)){add(k,a.x,a.y,{z:a.z,s,rot:a.rot,from:a.from,to:1.1,v:a.v});if(a.to>1.6)add(k,a.x,a.y,{z:a.z,s:s*.7,rot:a.rot,from:1.5,to:a.to,v:a.v});continue}if(k==='shrub'&&s<.5){k='planter';s*=2.8}else if(k==='hedge'&&s>1.7){k='screen';s/=2.7}
  const up=k==='hedge'&&a.from>1.1&&a.from<1.2&&a.z-(opts.level||ctx.site.ground)(a.x,a.y,1.3)>1.2?.3:0 // the leaves on the pergolas of 1931 have to stand clear of the green body that carries them
  // Rows of equal shrubs were never planted: each one differs in kind, size, height and place, some are in flower
  const u=rng((a.x*517+a.y*389)|0),bush=(k==='shrub'||!kind[k])&&a.v===undefined
  const vine=k==='creeper',high=a.from>2.2&&a.z-height(a.x,a.y)>4&&/^(shrub|hedge|screen|fern|brush)$/.test(k) // what hangs from a house or stands on its roof is part of its picture across the whole valley
  add(kind[k]?k:'shrub',a.x+(bush?u.range(-.14,.14)*s:0),a.y+(bush?u.range(-.14,.14)*s:0),{z:(a.z??height(a.x,a.y))+up,s:bush?s*u.range(.72,1.24):vine?s*u.range(.82,1.16):s,rot:a.rot===undefined?a.rot:a.rot+(bush?u.range(-60,60):0),from:a.from,to:a.to,v:a.v,span:a.span,far:a.far??(vine||high?900:undefined),tall:bush?u.range(.8,1.3):vine?u.range(.75,1.3):1,light:bush||vine?u.range(.78,1.2):undefined,hue:bush||vine?u.range(-.08,.12):undefined,kin:bush&&u()<.22?u()<.5?4:5:0})}
 await breathe();rough(opts,height,ctx.low,plants,detail);await breathe();
 const blades=lawns(opts,height,detail),blade={m:null,x:0,y:0,z:0,c:1,s:0,lx:0,lz:0,gx:0,gz:0,up:1,t:[1,1,1],seed:0,loose:false,kin:0,close:0}
 // ---- meshes
 await breathe();const mover=engine.mover(),bloom=new Float32Array(6),uniforms={...await leafTextures(engine),tPlant:U(plantTex),uEye:U(new T.Vector3()),uReach:U(1),uNear:U(0),uBefore:U(0),uTwig:U(0),uBloom:U(bloom)},side=T.DoubleSide
 const leaf=o=>engine.material({name:'leaves',mover,tinted:false,side,uniforms,attributes:LEAFV,vertex:LEAFD,varyings:LEAFF,surface:LEAFS,fmain:'amb*=.4;',cut:LEAFCUT,...o}),card=leaf({}),fr=leaf({name:'fronds',defines:{FROND:''}}),wood=engine.material({name:'wood',mover,tinted:false,uniforms,defines:{AMB:'1.5'},attributes:WOODV,vertex:WOODD,varyings:WOODF,surface:WOODS,fmain:'amb*=.6;'})
 const FEW=12,TWIG=.00096,near=new Layer(engine,cardChunk(32,2),cardChunk(14,1,.5,32/14),card,1800,32),far=new Layer(engine,cardChunk(28,1),cardChunk(12,1,.55,28/12),card,10000,28,{probe:true}),small=new Layer(engine,cardChunk(FEW,1),cardChunk(5,1,.55,FEW/5),card,7000,FEW) // small plants and tufts far off need no more than a few cards
 const fronds=new Layer(engine,frondChunk(12,6),frondChunk(12,3,.001),fr,600,12),limb=new Layer(engine,woodChunk(8,11,2),woodChunk(8,5,2),wood,900,8),stick=new Layer(engine,woodChunk(8,5),woodChunk(8,3),wood,3000,8),twig=new Layer(engine,woodChunk(8,3),undefined,wood,5000,8,{cast:false})
 const LOOSE_CAP=Math.round(100*detail),spray=detail<.5?null:new Layer(engine,sprayChunk(SPRAY),undefined,engine.material({name:'single leaves',mover,tinted:false,side,uniforms,attributes:SPRAYV,vertex:SPRAYD,varyings:LEAFF,surface:SPRAYS,fmain:'amb*=.4;'}),LOOSE_CAP,SPRAY,{cast:false}),all=[near,far,fronds,limb,stick,small,twig,...(spray?[spray]:[])]
 // ---- choosing what to draw
 const thicker=(a,t)=>{let i=0,j=a.length;while(i<j){const k=i+j>>1;a[k]>t?i=k+1:j=k}return i}
 const eye=new T.Vector3(1e9,0,0),dir=new T.Vector3(),last={p:-9,pace:0,x:1e9,y:0,z:0,d:new T.Vector3(),fov:0},stats={}
 const weak=detail<.5,K=.55+.45*detail,BUDGET=detail<.6?270000*(.3+.7*detail):310000+1.1e6*(detail-.6)
 // Who stands in the picture, the nearest first. How finely they are drawn is tried several times, this only once.
 let count=0,row=null,cone=0
 function gather(p,year,cam){
  cone=Math.atan(Math.tan(cam.fov*PI/360)*hypot(1,cam.aspect))+.2;const ex=eye.x,ey=eye.y,ez=eye.z;since(p,year)
  count=0;for(let i=0;i<plants.length;i++){
   const q=plants[i],m=q.m,dx=q.x-ex,dz=q.z-ez,flat=hypot(dx,dz);if(flat>q.far)continue
   let g=sized[i];if(g<0)g=sized[i]=size(q,p,year);if(g<=.02)continue
   if(flat>q.far*.8)g*=1-smooth(q.far*.8,q.far,flat)
   const dy=q.y+m.mid*g-ey,D=hypot(flat,dy),Rg=max(m.R,m.top*.5)*g
   if(D>(Rg>1.4?58:14)+Rg&&dx*dir.x+dy*dir.y+dz*dir.z<cos(min(3,cone+(Rg+3)/D))*D)continue // big plants near by stay: their shadows may reach the picture
   // Wood is drawn as far as it can be seen: stem and main limbs round when near, the thin part three-sided and without a shadow of its own.
   // A palm is one stem: were its thin end left out, the crown would hang in the air. Of a tree that stands alone the trunk stays as long as it is two points
   // wide. A weak device draws fewer leaves, so there one also sees the bare trunk of every tree in a loose group and of
   // those that have no other between themselves and the eye.
   q.stick=(m.leaves||m.bare)&&m.stem*g<=D*.0016&&D>=60&&(!q.close||weak&&(q.close<4||!(q.ring>>octant(ex-q.x,ez-q.z)&1)))?1:m.nw&&(m.stem*g>D*.0016||D<60||m.nf)?2:0
   q.g=g;q.D=D;key[count]=floor(D*64)*65536+count;order[count++]=q
  }
  row=key.subarray(0,count).sort() // the nearest first: what stands behind it is thrown out before it is shaded
 }
 // dry: only count. While the budget is exceeded the choice is made by counting, and written down once.
 let tight=false
 function pick(p,year,reach,full,dry=false){
  Layer.dry=dry
  for(const l of all)l.n=0
  uniforms.uNear.value=0;if(spray)leaves(p,year,floor(LOOSE_CAP*max(.2,Math.pow(reach/full,1.5))))
  const slack=step(eye.y)+.2,ex=eye.x,ey=eye.y,ez=eye.z
  for(let i=0;i<count;i++){
   const q=order[row[i]%65536],m=q.m,g=q.g,D=q.D,d=max(1,D-m.R*g-slack)/max(.01,m.reach*g)
   const f=min(1,Math.pow(1.16*reach/d,1.22)*1.17)
   if(m.nc){const n=min(m.nc,max(m.least*1.17,m.nc*f));(n<=FEW&&(m.low||d>1.05)?small:d<1.05?near:far).put(q,g,m.c0,m.nc,n)}
   if(m.nf)fronds.put(q,g,m.f0,m.nf,min(m.nf,max(m.least*1.17,m.nf*f)))
   if(q.stick===1){if(q.close?m.stem*g*reach/K>D*.00075:m.stem*g*full/K>D*.0006)twig.put(q,g,m.w0,m.nw,thicker(m.girth,m.stem*(q.close?.8:.45)),m.nw)}
   else if(q.stick){const few=m.nw<=24,thin=TWIG/reach*(1+.1*q.close)*max(1,D-slack)/g,n=few?m.nw:thicker(m.girth,.75*thin),t=D<9+m.stem*g*45?min(m.thick,n):0,b=few?n:max(t,min(n,Math.ceil(thicker(m.girth,2.4*thin)/8)*8)),l=few?m.nw:0;if(t)limb.put(q,g,m.w0,m.nw,t,l);if(b>t)stick.put(q,g,m.w0,m.nw,b,l,t);if(n>b)twig.put(q,g,m.w0,m.nw,n,l,b)}
  }
  if(blades&&ey<60)grass(p,reach,cone,ex,ey,ez)
  let t=0;for(const l of all)t+=l.n*l.tris;return t
 }
 // The lawns, square metre by square metre
 function grass(p,reach,cone,ex,ey,ez){
  const {A,tiles,far:F}=blades,set=kind.lawn.map(i=>models[i]),q=blade
  for(const t of tiles){
   if(hypot(t.x-ex,t.z-ez)>F+6)continue
   for(let i=t.a,k=t.a*11;i<t.b;i++,k+=11){
    const dx=A[k]-ex,dy=A[k+1]-ey,dz=A[k+2]-ez,flat=hypot(dx,dz);if(flat>F||p<A[k+6]||p>A[k+7])continue
    const D=hypot(flat,dy);if(D>3&&dx*dir.x+dy*dir.y+dz*dir.z<cos(min(3,cone+1.5/D))*D)continue
    const g=A[k+3],m=q.m=set[i&1],w=A[k+10],d=max(1,D-m.R*g-2.6)/(m.reach*g);q.x=A[k];q.y=A[k+1];q.z=A[k+2];q.gx=A[k+4];q.gz=A[k+5];q.c=A[k+8];q.s=A[k+9];q.seed=w
    for(let j=0;j<3;j++)q.t[j]=m.tint[j]*(.97+.06*w);q.up=max(.02,1-smooth(F*.8,F,flat))
    const n=min(m.nc,max(1,m.nc*min(1,Math.pow(1.16*reach/d,1.22)*1.17)));(n<=FEW?small:far).put(q,g*(A[k+6]>0?smooth(A[k+6],A[k+6]+.04,p):1)*(A[k+7]<9?1-smooth(A[k+7]-.04,A[k+7],p):1),m.c0,m.nc,n)
   }
  }
 }
 // Groups of clusters close enough to be drawn leaf by leaf. If they are too many the circle is drawn closer.
 const list=[],close=[],order=[];let key=null,sized=null
 function leaves(p,year,cap){
  let R0=7,n=0,c=0;const ex=eye.x,ey=eye.y,ez=eye.z
  for(let i=0;i<plants.length;i++){const q=plants[i],m=q.m;q.loose=false;if(!m.near.length)continue;const dx=ex-q.x,dy=ey-q.y,dz=ez-q.z,W=m.R*q.size+9.6;if(dx*dx+dz*dz<W*W&&dy<m.top*q.size+9.6)close[c++]=q}
  for(let turn=0;turn<4;turn++){
   n=0;const far=R0+2.6
   for(let i=0;i<c;i++){
    const q=close[i],g=size(q,p,year);if(g<=.02)continue;const dx=ex-q.x,dy=ey-q.y,dz=ez-q.z,c=q.c*g,s=q.s*g
    for(const b of q.m.near){const [x,y,z]=b.m,X=c*x+q.lx*g*y+s*z-dx,Y=g*y-dy,Z=-s*x+q.lz*g*y+c*z-dz,D=hypot(X,Y,Z);if(D-b.r*g>far||X*dir.x+Y*dir.y+Z*dir.z<-b.r*g-1.4)continue;const e=list[n]||(list[n]={});e.q=q;e.g=g;e.b=b;n++}
   }
   if(n<=cap)break;R0*=max(.55,Math.cbrt(cap/n)*.97);if(turn===3)n=cap
  }
  uniforms.uNear.value=R0;for(let i=0;i<n;i++){const {q,g,b}=list[i];q.loose=true;spray.put(q,g,b.at,b.n,b.n)}
 }
 // How far the camera may move before the choice is made again: more when it flies high
 const step=y=>2.4+.04*max(0,y-25)
 // When the years rush by, nothing shoots up or is gone from one picture to the next: coming takes at least rush years, going fall. Back in
 // time the same widths count from the other end, as for the houses in city.js.
 let rush=0,fall=.7,back=false,late=0
 const hurry=pace=>{rush=abs(pace)*.8;fall=max(.7,abs(pace)*.35);back=pace<0;late=back?fall-.7:0}
 const size=(q,p,year)=>{
  let g=q.size;const a=year-q.y0,r=q.tau?1.2:0,b=max(r,rush),e=back?b-r:0;if(a+e<0)return 0;if(q.tau)g*=mix(.14,1,1-Math.exp(-max(0,a)/q.tau));if(b)g*=sat((a+e)/b);if(year>q.y1-late)g*=1-sat((year-q.y1+late)/fall)
  if(q.from>0)g*=smooth(q.from,q.from+q.span,p);if(q.to<9)g*=1-smooth(q.to-.04,q.to,p);return g
 }
 // While only the camera moves every plant keeps its size: -1 stands for one not yet worked out
 const moment=[];function since(p,year){const now=[p,year,rush,fall,back,late];if(now.some((v,i)=>v!==moment[i])){now.forEach((v,i)=>moment[i]=v);sized.fill(-1)}}
 // What is in flower follows from how far north the sun stands (sine of its declination: .4 in June, -.4 in December)
 const POLE=[.6618*cos(.38867),sin(.38867),.74968*cos(.38867)],season=d=>{const k=d?d.x*POLE[0]+d.y*POLE[1]+d.z*POLE[2]:0,at=(a,b)=>smooth(a-.06,a,k)*(1-smooth(b,b+.06,k));bloom[1]=max(.1,.75*at(.16,.38));bloom[2]=max(.35,at(-.2,.2));bloom[3]=at(.12,.34);bloom[4]=max(.1,at(.3,.5));bloom[5]=max(.2,at(-.5,-.02))}
 // The ways of the film camera, as far as they run low enough to meet a tree
 const ways=filmWays().map(({p,pts})=>{const low=pts.filter(q=>q[2]<45).map(([x,y,z])=>[x,z,-y]),X=low.map(q=>q[0]),Z=low.map(q=>q[2]);return low.length&&{at:p.map(k=>[k,yearAt(k)]),pts:low,x0:min(...X)-.8,x1:max(...X)+.8,z0:min(...Z)-.8,z1:max(...Z)+.8}}).filter(Boolean)
 const touches=q=>{ // does a leaf of this plant come within .7 m of the film camera?
  const m=q.m,R=m.R*q.size;for(const w of ways){if(q.x<w.x0-R||q.x>w.x1+R||q.z<w.z0-R||q.z>w.z1+R)continue;const g=max(...w.at.map(([k,y])=>size(q,k,y)));if(g<.05)continue
   for(const c of w.pts){const x=c[0]-q.x,y=c[1]-q.y,z=c[2]-q.z;if(hypot(x,z)>m.R*g+.8||y>m.top*g+.8||y<-1)continue
    for(const l of [m.cards,m.fronds])for(const c of l)if(hypot(g*(q.c*c.p[0]+q.lx*c.p[1]+q.s*c.p[2])-x,g*c.p[1]-y,g*(-q.s*c.p[0]+q.lz*c.p[1]+q.c*c.p[2])-z)<.7+c.h*g*.6)return true}}
  return false}
 {let n=0;for(const q of plants){await breathe();if(!touches(q))plants[n++]=q}plants.length=n;key=new Float64Array(n);sized=new Float64Array(n).fill(-1)}
 // How closely others stand around each tree, for the shade between the crowns
 {const cells=new Map(),at=(a,b)=>a*4096+b,tall=q=>q.m.top*q.size*q.up,big=plants.filter(q=>q.m.leaves&&tall(q)>4.5);for(const q of big){const k=at(floor(q.x/8),floor(q.z/8)),l=cells.get(k);l?l.push(q):cells.set(k,[q])}
  for(const q of big){await breathe();let n=0,ring=0;const i=floor(q.x/8),j=floor(q.z/8);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const o of cells.get(at(i+a,j+b))||[])if(o!==q&&hypot(o.x-q.x,o.z-q.z)<7.6&&o.y+tall(o)>q.y+tall(q)*.7&&min(o.y1,q.y1)>max(o.y0,q.y0)&&min(o.to,q.to)>max(o.from,q.from)){n++;ring|=1<<octant(o.x-q.x,o.z-q.z)}q.close=min(7,Math.round(n*1.5));q.ring=ring}}
 // The stretches of time in which something planted by the other parts comes up or goes: there the choice is made anew in every picture
 const busy=[];for(const q of plants){if(q.from>0)busy.push([q.from,q.from+q.span]);if(q.to<9)busy.push([q.to-.04,q.to])}busy.sort((a,b)=>a[0]-b[0]);{let n=0;for(const b of busy)if(n&&b[0]<=busy[n-1][1]+.004)busy[n-1][1]=max(busy[n-1][1],b[1]);else busy[n++]=b;busy.length=n}
 const astir=(p,q)=>busy.some(([a,b])=>max(p,q)>a&&min(p,q)<b)
 // Trunk positions the other parts may want: the big street trees
 const anchors={banyan:[-41,-132.5,height(-41,-132.5)],junctionTree:[50,-71.8,height(50,-71.8)]}
 const part={name:'vegetation',tris:0,anchors,plants,stats,kinds:Object.keys(KINDS),update(s){
  const c=s.camera||engine.camera,p=s.p,e=c.getWorldPosition(eye);c.getWorldDirection(dir);uniforms.uEye.value.copy(e);uniforms.uBefore.value=engine.shared.uTime.value;mover.now();season(engine.state.sun)
  const turn=dir.dot(last.d),moved=hypot(e.x-last.x,e.y-last.y,e.z-last.z);if(moved<step(e.y)&&turn>.9925&&abs(p-last.p)<(astir(p,last.p)?.0004:.004)&&abs((s.pace||0)-last.pace)<.1&&abs(c.fov/last.fov-1)<.03)return
  const pace=s.pace||0;hurry(pace);Object.assign(last,{p,pace,x:e.x,y:e.y,z:e.z,fov:c.fov});last.d.copy(dir);const year=yearAt(p);const full=K*min(2.6,max(1,.42/Math.tan(c.fov*PI/360)));gather(p,year,c);let k=full,t=pick(p,year,k,full,tight),i=0;for(;i<4&&t>BUDGET;i++){k*=max(.45,Math.pow(BUDGET/t,1.25)*.97);t=pick(p,year,k,full,true)}if(i||tight)pick(p,year,k,full);tight=i>0 // a long lens brings the trees nearer: they keep more of their leaves
  uniforms.uReach.value=k;uniforms.uTwig.value=TWIG/k;for(const l of all)l.flush();part.tris=stats.tris=t;stats.chunks=all.map(l=>l.n)
 }}
 // Planting that joins later, for the years after 2022. Nothing that grows already is chosen or shaded anew for it.
 part.grow=list=>{for(const {kind:k,x,y,...o} of list)add(kind[k]?k:'shrub',x,y,o);key=new Float64Array(plants.length);sized=new Float64Array(plants.length).fill(-1)}
 // Does a plant stand in the way of somebody on foot? A crown that begins above the eyes lets them pass, its trunk does not.
 part.blocks=(x,y,p)=>{
  const year=yearAt(p),eye=height(x,y)+1.66
  return plants.some(q=>{const m=q.m,dx=q.x-x,dz=q.z+y,far=m.R*q.size+.6;if(abs(dx)>far||abs(dz)>far)return false;const g=size(q,p,year);if(g<.05)return false
   if(m.skirt===undefined){const h=[...m.cards,...m.fronds].map(c=>c.p[1]-c.h*.5).sort((a,b)=>a-b);m.skirt=h[floor(h.length*.05)]??m.top} // where its leaves begin
   const d=hypot(dx,dz),e=eye-q.y;return e<m.top*g+.1&&(e>m.skirt*g-.2&&d<m.R*g*.85+.2||m.nw>0&&d<m.stem*g+.4)})
 }
 return part
}

// Rough growth on the wild ground of the lot, which the hillside's own leaves out: long grass, fern and low brush, one to about three square metres, few of
// them where a crown stands above, more on the line where the lot's ground meets the hill's. They are drawn with the scrub of the hill (scrub.js), so that
// both read as one slope. How low and open it was the views of 1922 to 1931 show; which plant stood where is a guess.
function rough({level,turf},height,low,plants,detail){
 if(!low||!level||!turf)return
 const AT=[.2,.5,1.3,2,3,5],when=[1922.9,...CHANGE.map(([a,b])=>yearAt((a+b)/2))],r=rng(1923),out=[],step=1.72/sqrt(.4+.6*detail)
 const crowns=plants.filter(q=>q.m.leaves&&q.m.top*q.size>2.6&&q.x>-74&&q.x<86&&-q.z>-60&&-q.z<52)
 // Open ground on its natural level. While the South Wing was built and after it, the slope on the right was cut to bare rock and plastered; today creepers cover the rest of it.
 const free=(x,y,i)=>{const p=AT[i],lot=within(lotAt(p),x,y);if(!lot&&(y<8||rim(LOT,x,y)>1.5)||i===4&&x>42&&y<15.6||i===5&&lot&&turf(x,y,p)<.4)return false
  for(const [a,b] of [[0,0],[.8,.5],[-.8,.5],[0,-.9]])if(abs(level(x+a,y+b,p)-height(x+a,y+b))>.04)return false;return true}
 const slid=(x,y)=>SLIDE.some(([a,b,w],i)=>{const o=SLIDE[i+1];if(!o||y<-4)return false;const ex=o[0]-a,ey=o[1]-b,t=sat(((x-a)*ex+(y-b)*ey)/(ex*ex+ey*ey));return hypot(x-a-ex*t,y-b-ey*t)<w+.4})
 const covered=(x,y,i)=>{const p=AT[i],Y=yearAt(p);let n=0;for(const q of crowns)if(q.from<=p&&q.to>=p&&q.y0<=Y&&q.y1>=Y&&hypot(q.x-x,q.z+y)<q.m.R*q.size*.86)n++;return n}
 const put=(x,y)=>{const u=r(),v=r(),w=r(),k=r(),q=r();for(let i=0,a=-1;i<7;i++){const ok=i<6&&free(x,y,i);if(ok&&a<0)a=i;if(ok||a<0)continue
  const roof=covered(x,y,a),dry=turf(x,y,AT[a])>.4||!within(lotAt(AT[a]),x,y);if(!roof||w<.34){
   const kind=roof?u<.55?2:0:u<(dry?.34:.20)?3:u<.56?2:u<.84?1:0,R=kind===3?.50+.52*v:kind===2?.62+.80*v:.42+.52*v+.80*v*v*v,h=R*(kind===3?.80+.50*k:kind===2?.38+.22*k:.62+.50*k),e=(b,c)=>(height(x+b,y+c)-height(x-b,y-c))/(2*(b+c))
   const o={x,y,z:height(x,y)-.05,R,h,kind,hue:kind===3?.85+.11*q:kind===2?.44+.24*k:kind?.34+.28*q:.02+.32*q,tau:0,gx:max(-.9,min(.9,e(1.2,0))),gy:max(-.9,min(.9,e(0,1.2))),s:r(),under:roof>0},y0=a?when[a-1]+q:-1e4,y1=min(i<6?when[i-1]:1e4,within(CLEARED,x,y)||within(PANELS,x,y)?2005.6:follow(PATH,x,y)[1]<.75+.7*R||FLIGHTS.some(f=>follow(f,x,y)[1]<1.4+.7*R)?2009:1e4)
   if(!a&&slid(x,y)){out.push({...o,y0,y1:min(y1,1925.8)});if(y1>1931)out.push({...o,y0:1927+q*2,y1,tau:4})}else out.push({...o,y0,y1,tau:a?2.5:0})}
  a=-1}}
 let row=0;for(let y=-52;y<46;y+=step*.866,row++)for(let x=-67;x<80;x+=step)put(x+(row&1)*step/2+r.range(-.46,.46)*step,y+r.range(-.46,.46)*step)
 for(const L of [LOT,OLDLOT])for(let i=0;i<L.length;i++){const a=L[i],b=L[(i+1)%L.length],n=hypot(b[0]-a[0],b[1]-a[1])*sqrt(.4+.6*detail);for(let s=r()*.8;s<n;s+=.55+r()*.7){const t=s/n,x=mix(a[0],b[0],t)+r.range(-1,1),y=mix(a[1],b[1],t)+r.range(-1,1);if(y>12)put(x,y)}}
 low.sow(out)
}
// Grass blades on the lot's lawns. opts.turf(x,y,p) says how rough the grass is, opts.level(x,y,p) how high it lies; both come from
// the ground of the lot, whose plan changes at the phases of site.js. One patch per square metre: place, size, tilt, phases, turn, chance.
function lawns({turf,level},height,detail){
 if(!turf||!level)return null
 const TURN=[[-9,-9],...CHANGE,[99,99]],AT=[.5,1.3,2,3,5],step=1/sqrt(.35+.65*detail),run=[],k=.45*step,r=rng(5)
 for(let y=-55;y<46;y+=step)for(let x=-67.5;x<79;x+=step){
  if(!within(LOT,x,y)&&!within(OLDLOT,x,y))continue;let open=null // the lot of today, and the strip that was garden until 1952
  for(let i=0;i<5;i++){
   const t=within(lotAt(AT[i]),x,y)?turf(x,y,AT[i]):0,z=t>.3?level(x,y,AT[i]):0;if(open&&t>.3&&abs(open.z-z)<.02&&open.t===t){open.to=TURN[i+1][0];continue}
   open=t>.3&&(t>.9||abs(z-height(x,y))>.03)?{t,z,i,from:i===2?1.95:TURN[i][1],to:TURN[i+1][0]}:null;if(open)run.push(Object.assign(open,{x,y,tile:floor((x+80)/8)*100+floor((y+60)/8)})) // rough grass on the natural slope is planted as tufts
  }
 }
 run.sort((a,b)=>a.tile-b.tile);const A=new Float32Array(run.length*11),tiles=[];let n=0,T=null
 for(const {x,y,z,t,i,from,to,tile} of run){
  const f=(a,b)=>level(x+a,y+b,AT[i]),gx=(f(k,0)-f(-k,0))/(2*k),gy=(f(0,k)-f(0,-k))/(2*k),a=r()*TAU;if(max(abs(gx),abs(gy))>.8)continue
  if(T?.tile!==tile)tiles.push(T={tile,a:n,b:n,x:floor((x+80)/8)*8-76,z:56-floor((y+60)/8)*8})
  A.set([x,z+.004,-y,step*(t<1?1.05:1),gx,-gy,from,to,cos(a),sin(a),r()],n++*11);T.b=n
 }
 return {A,tiles,n,far:34}
}

// Hillside, street and mapped trees with the years in which they stood. The wood behind the hospital was thin pine and
// scrub in the 1920s with an old grove round the garden house; most was felled in the war and planted again after 1946.
function wild(ctx,sow,R,detail){
 const {city}=ctx,C=survey(city,ctx.opts?.keepOut),M=city.mask,wood=(x,y,k)=>{const i=floor((x-M.x0)/M.step),j=floor((y-M.y0)/M.step);return i<0||j<0||i>=M.w||j>=M.h?0:M.data[(j*M.w+i)*4+k]/255},lot=(x,y)=>within(LOT,x,y)||within(OLDLOT,x,y)
 const front=(x,y)=>x>-44&&x<52&&y>-70&&y<-30&&!lot(x,y) // street before the garden wall: nothing grows here by itself, and until 1952 the road ran closer to the wall of that time
 // Ground laid bare for building or by the landslide of June 1925 (same outlines as the land's own colours), and the houses of each
 // time when the town hands over opts.top(x,y,year): a plant keeps the longest stretch of years in which its place was free.
 // A last entry narrows an outline: of the spur behind the temple only the front was bare rock, its top is dark with young wood in 1957 and 1960.
 const GRAVES=[[84,6],[97,3],[99,8],[98,18],[85,18]]
 const BARE=[[1900,1926.6,[[-168,92],[-102,98],[-54,34],[-38,48],[-68,112],[-100,146],[-162,138]]],[1925.46,1933,SCAR],[1945,1965.6,PLOTS],[1945,1965.6,[[3,34],[6,42],[23,40],[29,46],[33,40],[29,21],[8,28]]],[1949,1966,[[-39,59],[-33,77],[-25,80],[-18,76],[-16,60],[-24,55]]],[2005.4,1e5,PANELS],[2005.4,1e5,CLEARED],
  [1946,1961,[[-94,98],[-58,104],[-66,152],[-82,152]]],[1946,1964,[[80,-43],[136,-43],[146,24],[106,56],[80,42]],0,(x,y)=>y<-10],[1946,1968,[[-206,106],[-150,104],[-150,140],[-158,180],[-175,202],[-210,186]]],[1953.8,1965,PLASTERED,1],
  [1995.3,1e5,[[80,-31.5],...SPRAYED.slice(1,4),[111,-22],[112,-15],[108,-11],[102,-8.6],[87,-10.5]]],[1995.3,1e5,[[100.6,-10.8],[104,-9.6],[101.8,-5.6],[100.5,-1.4],[99.6,2],[98.6,4.2],[95.2,3.6],[96.2,1],[96.9,-2],[97.6,-4.6],[99,-7.4]]],[-1e5,1950,GRAVES,1],[1995.3,1e5,GRAVES]] // the sprayed slope behind the temple, open to the view from the course in 2008; the stairs up beside it; the clearing with graves above it
 // Behind the white house of 1930 (temple.js) stand only trees that keep their boughs out of its arcades: too near a wall they fell for it, the others stay smaller
 const spared=(k,x,y,s)=>{const d=hypot(max(0,79-x,x-97.4),max(0,-49.4-y,y+43.9)),R={pine:2.7,bamboo:2.4,snag:2}[k]??4.9;return s*R<d-.6?s:d<2.6?0:(d-.6)/R}
 const stood=[],roof=ctx.opts?.top,YEARS=[1922.1,1924,1927,1929.8,1931.5,1938,1946,1950,1954,1958,1962,1967,1973,1980,1988,1996,2004,2012,2022]
 const add=(k,x,y,o)=>{
  if(within(GRAVES,x,y))R() // one throw more for what stands there, so that no tree anywhere else changes its place
  let a=o.y0??-1e4,b=o.y1??1e4;for(const [u,v,ring,back,only] of BARE)if(a<v&&b>u&&within(ring,x,y)){
   if(back){if(a<u)add(k,x,y,{...o,y0:a,y1:u});if(b<=v)return;a=v+(x*7.3+y*3.1-floor(x*7.3+y*3.1))*7;continue} // the wood comes back
   if(a>=u||b>v&&a<1900){const q=R();if(!only||only(x,y))a=v+q*7}else if(!only||only(x,y))b=u}
  if(roof){
   const d=/^(grass|brush|fern|shrub)$/.test(k)?0:1.7,blocked=Y=>roof(x,y,Y)>-90||d&&(roof(x-d,y+d*.6,Y)>-90||roof(x+d,y-d*.6,Y)>-90);let best=0,from=0,to=0,u=null
   const L=YEARS.filter(Y=>Y>a&&Y<b);for(let i=0;i<=L.length;i++){if(i<L.length&&!blocked(L[i])){if(u===null)u=i;continue}if(u!==null){const w=L[i-1]-L[u]+1;if(w>best){best=w;from=u;to=i}u=null}}
   if(!best)return;if(from>0)a=L[from];if(to<L.length)b=L[to]-.4
  }
  if(b-a<1)return;const w=o.wild?look(k,x,y):{};let s=(o.s??1)*(w.grown??1);if(a<1930&&b>1931&&x>72&&x<104&&y>-56&&y<-36&&!/^(grass|brush|fern|shrub)$/.test(k)){const t=spared(k,x,y,s);if(t)s=t;else b=1930.3}
  sow(k,x,y,{...o,...w,s,y0:a,y1:b});if(/^(tree|crown|banyan|airy|acacia|drape|pine|bamboo)$/.test(k))stood.push([k,x,y,k==='pine'||k==='bamboo'?s*.55:s,a,b])
 }
 // The look of a tree of the wood: share, lightness from and to, hue (red against blue) from and to, flowers. The same looks stand in groups.
 const LOOKS=[[.30,.76,1,-.06,.01,0],[.22,.98,1.2,-.02,.07,0],[.15,1.2,1.5,.03,.11,0],[.12,.56,.74,-.09,-.02,0],[.12,.95,1.2,0,.07,1],[.09,.9,1.15,.05,.13,2]],group=(x,y)=>.5+.5*sin(x*.083+2.1*sin(y*.051+1))*cos(y*.077+1.7*sin(x*.043))
 // Where the camera of the film flies past, no tree has grown larger than its neighbours
 const flown=filmWays(3).flatMap(w=>w.pts),passed=(x,y)=>{const z=ctx.height(x,y)+30;return flown.some(q=>abs(q[0]-x)<24&&abs(q[1]-y)<24&&q[2]<z)}
 const look=(k,x,y)=>{const r=rng((x*313+y*733)|0),most=passed(x,y)?1:9,tall=min(most,r.range(.84,1.24)),room=C.at(C.wall,x,y)>5&&!lot(x,y-7)&&!lot(x-7,y),g=r(),grown=min(most,g<.24?r.range(.62,.82):g<.9||!room?r.range(.86,room?1.18:1.04):r.range(1.25,1.5)),v=k==='crown'?[0,0,0,1,1,2,2,3][r.int(0,7)]:undefined;if(k==='acacia')return {light:r.range(.78,1.2),hue:r.range(-.02,.1),kin:r()<.2?3:0,tall,grown};if(/banyan|pine|bamboo|snag/.test(k))return {light:r.range(.75,1.1),hue:r.range(-.08,.05),tall}
  let u=(group(x,y)*1.9+r()*.45)%1;for(const [w,a,b,c,d,kin] of LOOKS)if((u-=w)<=0)return {light:r.range(a,b),hue:r.range(c,d),kin,tall,grown,v};return {tall,grown,v}}
 // Round evergreens are of several kinds; where the wood ends, climbers hang over it
 const species=(k,x,y)=>{if(k!=='tree')return k;const r=rng((x*197+y*569)|0),u=(group(y*.8+40,x*.8)*1.7+r()*.6)%1,rim=lot(x,y-8)||lot(x-8,y)||lot(x+8,y)||C.at(C.wall,x,y)<5||C.at(C.road,x,y)<5;return rim&&r()<.34?'drape':r()<.03?'snag':u<.42?'crown':u<.84?'tree':'airy'}
 const taken=[],free=(x,y,d)=>{for(const t of taken)if(hypot(t[0]-x,t[1]-y)<max(d,t[2]))return false;return true}
 // Trees fixed by photographs: kind, x, y, size, from year, to year, growth in years
 const one=(k,x,y,s,y0,y1,tau,o={})=>{add(k,x,y,{s,y0,y1,tau,...o});taken.push([x,y,o.gap??4.5])}
 one('banyan',50,-71.8,.88,1960,1e4,15,{v:2,gap:9,tall:1.26});one('banyan',38,-87,.98,1961,1e4,15,{v:1,gap:7}) // the first stands at the kerb: slim and pruned high enough for the buses
 one('bauhinia',68.4,-72,1.06,1996,1e4,9,{v:0});one('sapling',71.8,-74.6,.9,2016,1e4,5,{v:0,gap:2});one('sapling',60,-74.4,1,2012,1e4,6,{v:1,gap:2})
 one('palm',139.5,-49.5,1.85,1965,1e4,14,{v:1,lean:.02});one('palm',131,-46.5,1.15,1978,1e4,14,{v:0,lean:.02});one('norfolk',153.4,-20.7,2.05,1938,1e4,30,{v:1,lean:0})
 one('banyan',-36.6,-131.4,1.36,1958,1e4,16,{v:0,gap:9,rot:110});one('banyan',-31.5,-126,1.05,1961,1e4,15,{v:1,gap:7})
 one('banyan',-12,-62,1.25,-1e4,1929,0,{v:2,gap:8})
 one('tree',-55,-82,1.08,1930,1968,0,{v:0}) // seen from the racecourse in 1958, over the corner of Shan Kwong Road
 one('tree',6,-48.7,.44,1953.4,1966,5,{v:2,gap:2}) // at the foot of the street wall in the photograph of 1957
 // Behind the temple the wood stands close up to the stairs beside the sprayed slope; weeds root in the drain along its path
 for(const [x,y,k,v] of [[113.6,-18.6,1,0],[112.4,-13.6,.8,2],[108.9,-8.6,.9,1],[104.8,-5.2,.85,3],[103.4,-.6,1,0],[117,-16.4,1.05,3],[84.6,-9.4,.62,2]])one('tree',x,y,k,1968,1e4,12,{v,gap:2.6})
 {const r=rng(44);for(let x=86;x<109;x+=.7+r()*1.5)sow(r()<.55?'fern':r()<.6?'grass':'shrub',x,-23.32+3.8*smooth(97,109,x)+r()*.16,{z:16.92,s:.3+r()*.4,y0:1998.5+r()*5})}
 // The plastered face behind the wards did not stay bare: by 1960 low bushes covered it as far as the middle of the South Wing, and they went on to
 // the right until the wood closed over it (photographs of 1958 and 1960)
 {const r=rng(58),when=x=>{let i=1;while(i<MOSS.length-1&&x>MOSS[i][1])i++;const a=MOSS[i-1],b=MOSS[i];return mix(a[0],b[0],sat((x-a[1])/(b[1]-a[1])))},face=[[43.4,4.5],...PLASTERED.slice(0,-1),[84,5]]
  for(let i=0;i<1150;i++){const x=42.8+r()*41,y=4.5+r()*17.4,q=r(),y0=max(when(x)-.4,1955.5)+r()*2.2,s=r();if(within(face,x,y))sow(q<.62?'brush':q<.88?'shrub':'fern',x,y,{s:.55+.6*s,y0,y1:1972+q*9,tau:2.4,far:420})}}
 // Beds, weeds and grass on the strip below the panels behind the tower, and tufts of dry grass on the panels themselves
 {const r=rng(81);for(let i=0;i<420;i++){const x=2.4+r()*31.4,y=14.8+r()*16.4,q=r(),s=r();if(y>30.9-.4*x-8*smooth(14,19,x)&&(x<14||y>32.5-.62*x)&&within(CLEARED,x,y))sow(q<.45?'grass':q<.8?'fern':'shrub',x,y,{s:q<.8?.5+.5*s:.3+.3*s,y0:2007.6+r()*3,tau:2,far:300})}
  for(let i=0;i<260;i++){const x=2+r()*36,y=24+r()*28;if(within(PANELS,x,y)&&y<52-.25*x)sow('grass',x,y,{s:.6+r()*.6,y0:2007+r()*4,tau:2,far:260})}}
 // Single trees of the survey, thinned where the same crown was mapped several times
 const t=[];for(let i=0;i<city.trees.length;i+=3){const x=city.trees[i],y=city.trees[i+1];if(hypot(x-20,y-10)<285)t.push([x,y,city.trees[i+2]])}
 for(const [x,y,h] of t.sort((a,b)=>b[2]-a[2])){
  if(lot(x,y)||C.at(C.wall,x,y)<1.6||C.at(C.road,x,y)<.5||!free(x,y,h>9?6.5:4.4))continue
  const u=R(),course=y<-60,from=front(x,y)?1953.4:-1e4,k=h>10&&course?'banyan':h<4.6&&u<.4?'bauhinia':h<3.4?'sapling':u<.12?'palm':u<.3?'acacia':'tree',H={banyan:12,tree:10,acacia:9,bauhinia:6.2,palm:10,sapling:3.5}[k],old=h>11&&u<.6
  one(k,x,y,sat(h/H/1.5)*1.5*R.range(.92,1.06),max(from,course?1959.5+R()*(old?6:28):old?1925+R()*15:1946+R()*34),1e4,old?22:14,{gap:h>9?5.5:3.6})
 }
 // Woods on a jittered grid. The first generation is what the photographs of about 1920, 1924 and 1931 show: a dense belt from the house
 // along the racecourse road, closed wood below Stubbs Road, rough grass with a few pines between. The second closed over the whole slope
 // by the late 1950s (photograph from the racecourse), and where houses and yards lie today it went when they came.
 const W50=[[-360,150],[-230,100],[-120,150],[-90,70],[-66,48],[-30,40],[-24,30],[-11,35.5],[2.5,31.5],[29,17.5],[79,17.5],[130,40],[260,90],[330,170],[250,300],[60,330],[-80,330],[-200,300],[-330,260]]
 const step=5.3/sqrt(.55+.45*detail),far=268,wave=(x,y)=>11*sin(x*.047)+7*sin(x*.13+1)+5*sin(x*.31+y*.08),grove=(x,y)=>smooth(38,52,x)*(1-smooth(250,300,x))*smooth(-47,-42,y)*(1-smooth(14,46,y+wave(x,y))),upper=(x,y)=>smooth(112,150,y-x*.1+wave(x,y))*(1-smooth(60,140,x+wave(y,x)))
 // The belt began on the hospital's own ground, right beside the old house. Left to the lot's own planting if that asks for trees there.
 const LEVEL=ctx.opts?.level||ctx.site?.ground,beside=(x,y)=>x>44&&x<77.5&&y>-45.4&&y<14,own=(ctx.asked?.plants||[]).filter(a=>/^(tree|banyan|acacia|pine)$/.test(a.kind)&&beside(a.x,a.y)&&!(a.from>.5)).length>5
 const belt=(x,y,u,v,w,q)=>{if(own||!LEVEL||!beside(x,y)||u>.9||!free(x,y,3.9))return;const south=y<-11;add(w<.64?'tree':w<.8?'acacia':w<.94?'pine':'bamboo',x,y,{z:LEVEL(x,y,.5)-.05,s:.85+.35*v,y1:south?1952.2+q*.4:x>54?1953.4+q*.4:1984+q*2})}
 // A house that came after the photograph within seven metres
 const built=(x,y)=>{let t=1e4;if(roof)for(const [a,b] of [[-7,0],[7,0],[0,-7],[0,7]])if(roof(x+a,y+b,1957)<-90)for(let i=8;i<YEARS.length&&YEARS[i]<t;i++)if(roof(x+a,y+b,YEARS[i])>-90)t=YEARS[i-1]+1;return t}
 // The spur behind the temple: empty on the map, full of trees in the photograph of 2008
 const terrace=(x,y)=>smooth(80,84,x)*(1-smooth(126,132,x))*smooth(-32,-27,y)*(1-smooth(20,30,y))
 let row=0;for(let gy=-250;gy<far+10;gy+=step*.866,row++)for(let gx=-far;gx<far+40;gx+=step){
  const x=gx+(row&1)*step/2+R.range(-.33,.33)*step,y=gy+R.range(-.33,.33)*step,u=R(),v=R(),w=R(),q=R(),d=hypot(x-20,y-10);if(d>far)continue;if(lot(x,y)){belt(x,y,u,v,w,q);continue}if(C.at(C.road,x,y)<1.4||front(x,y))continue
  const open=C.at(C.wall,x,y)>=2.8,F=open?wood(x,y,0):0,G=open?wood(x,y,1):0,edge=1-smooth(far-30,far,d)*.5,old=grove(x,y),top=upper(x,y),slope=within(W50,x+7*sin(y*.11),y+6*sin(x*.09)),garden=C.at(C.wall,x,y)>2.2?terrace(x,y):0,low=lot(x,y-3.4)||lot(x-3.4,y)?0:max(matted(x,y),garden);if(F<.12&&G<.2&&old<.3&&top<.3&&!slope&&low<.5)continue
  if(!free(x,y,3.9))continue
  // First generation: dense grove NW of the house, scattered pine and scrub trees elsewhere
  const hill=y>25||x<-45?.3:.16,first=max(old*.93,top*.8,hill*(F+G*.55),slope&&y>55?.13:0),stay=v<.24&&F>.4
  if(u<first){const k=old>.5?w<.62?'tree':w<.74?'acacia':w<.86?'pine':w<.92?'bamboo':'banyan':top>.5?w<.58?'tree':w<.8?'acacia':'pine':w<.6?'pine':w<.86?'tree':'acacia',s=(old>.5?R.range(.85,1.2):top>.5?R.range(.95,1.35):R.range(.5,.85))*(k==='banyan'?.72:1),on=stay&&k!=='pine';add(old>.5&&w<.3||w>.6?k:species(k,x,y),x,y,{s,wild:1,y1:on?1e4:1942+q*3.4});if(on)continue}
  // The slope beside the temple had closed over by 1993, and a screen of trees stands before the flats on Tung Shan Terrace (photographs of 1993 and 2008)
  const screen=x>-30&&x<88&&y>156&&y<182&&F<.4,lasts=u*.98<max(F*.97+G*(y>4&&x>58?.85:.2),low*.92,screen?.85:0)*edge
  if(!lasts&&!(slope&&u<.94))continue
  const late=lasts&&F<.3&&v>.4,k=w<.52?'tree':w<.8?'acacia':w<.84?'bamboo':w<.865?'banyan':w<.92?'pine':'tree',tall=lasts&&F>.3&&y>40?1.12+.42*q+.12*smooth(80,200,y):.82+.36*q+.18*smooth(80,200,y)
  add(species(k,x,y),x,y,{wild:1,s:tall*(k==='banyan'?.68:1)*(garden>.5?.80:low>.5?.96:screen?1.3:lasts&&F<.4&&!slope?.7:1+.34*smooth(112,146,y)*(x>-75&&x<135&&y<222)),y0:screen?1972+q*5:garden>.5&&x>84?1947+q*6:y<-60?1960+q*12:late&&!slope?1952+q*22:1943.6+q*4.4,y1:k==='pine'?1979+q*5:lasts?1e4:open?min(1968+q*14,built(x,y)):1960.5+q*1.5,tau:late&&!slope?12:garden>.5&&x>84?10:lasts&&y>40?13:6.5})
 }
 // To the right of the South Wing the wood had closed without a hole by 1993 (photograph from the racecourse): where the crowns so far leave one, another tree stands
 {const r=rng(1993),own=(ctx.asked?.plants||[]).filter(a=>/^(tree|acacia|banyan|pine|bamboo)$/.test(a.kind)&&!(a.from>4)&&!(a.to<4)),roofed=(x,y)=>stood.some(q=>q[4]<1976&&q[5]>1994&&hypot(q[1]-x,q[2]-y)<3.3*q[3]+.9)||own.some(a=>hypot(a.x-x,a.y-y)<3.3*(a.s??1)+.9)
  for(let y=-30,n=0;y<37;y+=4.4,n++)for(let x=45+(n&1)*2.6;x<114;x+=5.2){const X=x+r.range(-1.3,1.3),Y=y+r.range(-1.2,1.2),u=r(),v=r(),q=r();const w=C.at(C.wall,X,Y);if(lot(X,Y)||C.at(C.road,X,Y)<1.4||w<3||roofed(X,Y))continue
   add(species(u<.62?'tree':'acacia',X,Y),X,Y,{wild:1,s:min(.72+.5*v,(w+.4)/4.4),y0:1964+q*8,tau:8})}}
 // Scrub on the open hillside of the old days, in clumps, until the woods took its place (photographs of 1924 and 1931)
 const s1=6.4/sqrt(.4+.6*detail);row=0;for(let gy=18;gy<235;gy+=s1*.866,row++)for(let gx=-190;gx<190;gx+=s1){
  const x=gx+(row&1)*s1/2+R.range(-.45,.45)*s1,y=gy+R.range(-.45,.45)*s1,u=R(),w=R(),q=R(),clump=.5+.5*sin(x*.071+2.1*sin(y*.043))*sin(y*.083+1.7*sin(x*.037));if(u>.16+.62*clump||lot(x,y)||C.at(C.road,x,y)<1.2||grove(x,y)>.5||upper(x,y)>.6)continue
  add(w<.75?'brush':'shrub',x,y,{s:(w<.75?1:1.25)*R.range(.75,1.2+.75*clump),y1:1944+q*11,far:460})
 }
 // Fallen leaves under the trees outside the garden
 if(detail>.5){const r=rng(91);for(const [k,x,y,s,y0,y1] of stood){if(x<-150||x>215||y<-140||y>150||k==='pine'||k==='bamboo')continue;for(let i=0;i<3;i++){const a=i*2.1+r()*2,q=(.6+1.7*r())*s,X=x+cos(a)*q,Y=y+sin(a)*q;if(lot(X,Y)||C.at(C.road,X,Y)<1.6||C.at(C.wall,X,Y)<1.4)continue;const z=ctx.height(X,Y),gx=(ctx.height(X+.8,Y)-ctx.height(X-.8,Y))/1.6,gy=(ctx.height(X,Y+.8)-ctx.height(X,Y-.8))/1.6;if(max(abs(gx),abs(gy))<.75)sow('litter',X,Y,{z,gx,gz:-gy,s:r.range(.8,1.25),y0:y0+6,y1,far:36})}}}
 // Undergrowth between the trees, only drawn near the camera; where the wood has a gap one looks down on it from afar as well
 const cells=new Map(),cell=(x,y)=>floor(x/9)*4096+floor(y/9);for(const q of stood){const k=cell(q[1],q[2]),l=cells.get(k);l?l.push(q):cells.set(k,[q])}
 const gap=(x,y,a,b)=>{const t=min(b-1,max(a+8,1985));for(let i=-9;i<10;i+=9)for(let j=-9;j<10;j+=9)for(const q of cells.get(cell(x+i,y+j))||[])if(q[4]<t&&q[5]>t&&hypot(q[1]-x,q[2]-y)<4.2*q[3])return false;return true}
 const s2=3.1/sqrt(.4+.6*detail);row=0;for(let gy=-120;gy<175;gy+=s2*.866,row++)for(let gx=-150;gx<215;gx+=s2){
  const x=gx+(row&1)*s2/2+R.range(-.36,.36)*s2,y=gy+R.range(-.36,.36)*s2,u=R(),v=R(),w=R(),F=wood(x,y,0),G=wood(x,y,1);if(lot(x,y)||front(x,y)||F+G<.35||u>.35+.65*(F+G)||C.at(C.wall,x,y)<1.5||C.at(C.road,x,y)<.8)continue
  if(y<-50){if(C.at(C.road,x,y)<4.8||hypot(x+18.5,y+100.5)<8)continue;if(v<.7)add('grass',x,y,{v:w<.5?0:2,s:R.range(.6,1.1),far:70});if(F>.5&&w>.7)add(w<.8?'fern':'shrub',x,y,{s:R.range(.7,1.1),y0:1966+v*10,tau:4,far:90});continue} // kept short beside the racecourse, and clear of the place where the photographer of 1957 stood
  // Rough grass and scrub first, a closed shrub layer once the wood had grown
  if(v<.62){const y1=F>.4?1948+v*20:1e4,s=w<.72?R.range(.7,1.3):R.range(.5,.85);add(w<.72?'grass':'brush',x,y,{v:w<.72?1:undefined,s,y1,far:w>=.72&&gap(x,y,1900,y1)?440:85})}
  if(F>.4||w>.45){const y0=F>.4?1946+v*12:1944+v*8,s=w<.24?R.range(1,1.7):R.range(.75,1.35),open=gap(x,y,y0,1e4);add(open?'brush':w<.24?'fern':w<.36?'shrub':'brush',x,y,{s:open?min(1.8,s*1.5):s,y0,tau:5,far:open?440:95})}
 }
}
