// Low growth of the hillside: bushes, fern and granite boulders as shapes of their own, and one map of where they stand and of the foot paths and
// gullies between them. The land reads the same map, so what is too small or too far away to be built is painted in its place.
import {T,U,rng,sat,mix,smooth,min,max} from '../engine/util.js'
const {abs,floor,ceil,sqrt,sin,cos,tan,PI,round}=Math,norm=(a,b,c=0)=>sqrt(a*a+b*b+c*c)
export const MAP=[-236,358,512] // left edge, upper edge and size of the square that the map covers, in site metres
export const SWARD_M=19.2,LEAF_M=2.4 // sizes of the two tiles below
// ---- Noise, the same for every visitor
const hs=(i,j,k)=>{let h=Math.imul(i,374761393)+Math.imul(j,668265263)+Math.imul(k,1442695041)|0;h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967296}
const vn=(x,y,k)=>{const i=floor(x),j=floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return mix(mix(hs(i,j,k),hs(i+1,j,k),u),mix(hs(i,j+1,k),hs(i+1,j+1,k),u),v)}
const fb=(x,y,k)=>vn(x,y,k)*.52+vn(x*2.03+7,y*2.03,k+1)*.29+vn(x*4.1,y*4.1+3,k+2)*.19
// No bush is a ball: its stems lean apart and reach further on some sides than on others. (c,d) = direction from its foot, x to the east and z to the south; s = which bush
const lobe=(c,d,s)=>.88+.26*(2*c*d*cos(s*97)+(c*c-d*d)*sin(s*97))+.14*(d*(3*c*c-d*d)*cos(s*53)+c*(c*c-3*d*d)*sin(s*53))
// ---- Foot paths trodden into the slope before the woods closed: from the back of the garden up to Stubbs Road, along the hill to the graves
// behind the temple, and between the plots. That there were such paths the photographs of 1924 and 1947 show; where they ran is a guess.
const PATHS=[
 [.42,[-14,36],[-19,45],[-25,53],[-17,62],[-12,69],[-22,77],[-27,86],[-15,94],[-9,103],[-19,111],[-14,121],[-4,131],[0,142]],
 [.36,[-54,60],[-42,56],[-31,57],[-22,60],[-6,56],[10,53],[24,55],[38,51],[52,47],[66,43],[80,34],[92,26],[104,24],[118,28],[136,38]],
 [.34,[97,12],[104,25],[99,38],[92,49],[100,60],[109,70],[102,82],[94,93],[99,106],[92,118],[90,128]],
 [.32,[-104,120],[-86,109],[-66,103],[-46,98],[-27,96],[-8,97],[14,94],[36,95],[58,92],[82,88],[102,84],[126,86],[150,94]],
 [.30,[38,51],[43,62],[37,74],[45,85],[52,97],[48,110],[57,120],[60,130]]
]
// Everything that grows or lies on the slope, sorted into cells, and the map of it. h, road = the 2 m grids of the ground and of the distance to the
// nearest carriageway; out = [from, to, outline] of ground laid bare or built on for some years; kept(x,y) = ground that belongs to somebody else
export function grow({city,ground,roads,out,kept,rings,inside,edge,size,detail,planted}){
 const M=city.mask,N=size,cell=MAP[2]/N,map=new Uint8Array(N*N*4),G=ground.grid,n=257,Z=new Float32Array(n*n),D=new Float32Array(n*n),wild=new Uint8Array(256*256)
 for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k++){const q=((MAP[1]-j*2-G.y0)/2)*G.nx+(MAP[0]+i*2-G.x0)/2;D[k]=roads.h[q];Z[k]=G.h[q]-.24*(1-smooth(.4,2.6,D[k]))}
 const grid=A=>(x,y)=>{const u=min(255.999,max(0,(x-MAP[0])/2)),v=min(255.999,max(0,(MAP[1]-y)/2)),i=u|0,j=v|0,f=u-i,g=v-j,k=j*n+i;return mix(mix(A[k],A[k+1],f),mix(A[k+n],A[k+n+1],f),g)},H=grid(Z),road=grid(D)
 const green=(x,y)=>{const k=(round((y-M.y0)/M.step)*M.w+round((x-M.x0)/M.step))*4;return (M.data[k]+M.data[k+1])/255}
 // Two-metre picture of the wild ground: 0 = none, 1 = a house will stand there one day, 2 = open; and how hollow the slope lies
 const W=(x,y)=>{const i=floor((x-MAP[0])/2),j=floor((MAP[1]-y)/2);return i<0||j<0||i>255||j>255?0:wild[j*256+i]}
 for(let j=0,k=0;j<256;j++)for(let i=0;i<256;i++,k++){
  const q=j*n+i,a=Z[q],b=Z[q+1],c=Z[q+n],d=Z[q+n+1];if((a+b+c+d)/4<7||(D[q]+D[q+1]+D[q+n]+D[q+n+1])/4<1.1)continue
  const x=MAP[0]+i*2+1,y=MAP[1]-j*2-1;if(norm(b+d-a-c,a+b-c-d)/4<.13&&green(x,y)<.45||kept(x,y))continue
  wild[k]=2
 }
 for(const r of rings){let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const p of r){x0=min(x0,p[0]);x1=max(x1,p[0]);y0=min(y0,p[1]);y1=max(y1,p[1])}
  const i0=max(0,floor((x0-1.5-MAP[0])/2)),i1=min(255,floor((x1+1.5-MAP[0])/2)),j0=max(0,floor((MAP[1]-y1-1.5)/2)),j1=min(255,floor((MAP[1]-y0+1.5)/2));for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const k=j*256+i;if(wild[k]<2)continue;const x=MAP[0]+i*2+1,y=MAP[1]-j*2-1;if(inside(r,x,y)||edge(r,x,y)<1.4)wild[k]=1}}
 const ROUND=[[1,0],[0,1],[-1,0],[0,-1]],low=new Float32Array(65*65),at=(i,j)=>Z[min(256,max(0,j))*n+min(256,max(0,i))];for(let j=0;j<65;j++)for(let i=0;i<65;i++){const a=i*4,b=j*4,h=at(a,b);let u=0,v=0;for(const [p,q] of ROUND){u+=at(a+p*4,b+q*4);v+=at(a+p*12-q*8,b+q*12+p*8)}low[j*65+i]=(u/4-h)/8*2.6+(v/4-h)/29*3.4}
 const hollow=(x,y)=>{const u=min(63.99,max(0,(x-MAP[0])/8)),v=min(63.99,max(0,(MAP[1]-y)/8)),i=u|0,j=v|0,f=u-i,g=v-j,k=j*65+i;return mix(mix(low[k],low[k+1],f),mix(low[k+65],low[k+66],f),g)}
 const bare=out.map(([u,v,r])=>[u,v,r,min(...r.map(p=>p[0])),max(...r.map(p=>p[0])),min(...r.map(p=>p[1])),max(...r.map(p=>p[1]))]),lies=(o,x,y)=>x>o[3]&&x<o[4]&&y>o[5]&&y<o[6]&&inside(o[2],x,y)
 // Red = height of what stands there, green = the year it came, blue = bare earth, alpha = which of the leaf colours, 255 for stone
 new Uint32Array(map.buffer).fill(150*2**24)
 const put=(x,y,R,f)=>{const i0=max(0,ceil((x-R-MAP[0])/cell-.5)),i1=min(N-1,floor((x+R-MAP[0])/cell-.5)),j0=max(0,ceil((MAP[1]-y-R)/cell-.5)),j1=min(N-1,floor((MAP[1]-y+R)/cell-.5));for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const u=((i+.5)*cell+MAP[0]-x)/R,v=(MAP[1]-(j+.5)*cell-y)/R,d=u*u+v*v;if(d<1)f((j*N+i)*4,d,u,v)}}
 const earth=(x,y,R,soil)=>put(x,y,R,(k,d)=>{const b=255*soil*min(1,(1-d)*1.5);if(b>map[k+2])map[k+2]=b})
 for(const [w,...P] of PATHS){let u=0;for(let i=1;i<P.length;i++){
  const a=P[i-1],b=P[i],o=P[i-2]||a,e=P[i+1]||b,n=ceil(norm(b[0]-a[0],b[1]-a[1])/.4),on=(t,k)=>.5*(2*a[k]+(b[k]-o[k])*t+(2*o[k]-5*a[k]+4*b[k]-e[k])*t*t+(3*a[k]-o[k]-3*b[k]+e[k])*t*t*t) // a bend, not a corner
  for(let j=0;j<n;j++,u+=.4){const t=j/n,x=on(t,0)+(vn(u/7,w*90,31)-.5)*2.6+(vn(u/2.3,w*70,35)-.5)*.7,y=on(t,1)+(vn(u/6,w*60,36)-.5)*2.6+(vn(u/2.1,w*40,37)-.5)*.7;if(W(x,y))earth(x,y,(w+.26)*(.7+.75*vn(u/3.1,w*50,32)),.34+.50*smooth(.22,.62,vn(u/8,w*70,33)))}}}
 // Gullies: rain runs straight down, tears the turf open at a steep head and carries the red earth away
 const r=rng(1925);let made=0;for(let g=0;g<900&&made<30;g++){
  let x=r.range(-150,190),y=r.range(40,205);if(W(x,y)<2||hollow(x,y)>.12||bare.some(o=>lies(o,x,y)))continue
  const len=r.range(9,34)*(r()<.25?1.5:1),wide=r.range(.55,1.25),turn=r()*50,P=[];for(let u=0;u<len;u+=.5){const gx=(H(x+1.5,y)-H(x-1.5,y))/3,gy=(H(x,y+1.5)-H(x,y-1.5))/3,l=norm(gx,gy);if(l<.16||W(x,y)<2)break;const a=(vn(u/4,turn,41)-.5)*1.5;x-=(gx*cos(a)-gy*sin(a))/l*.5;y-=(gy*cos(a)+gx*sin(a))/l*.5;P.push([x,y,u])}
  if(P.length<14)continue;made++;const L=P.length*.5;for(const [a,b,u] of P){const t=u/L,w=wide*(.55+.9*smooth(0,.12,t)*(1-smooth(.12,.42,t))+.35*vn(u/2.3,turn,42)),k=smooth(0,.05,t)*(1-smooth(.62,1,t));earth(a,b,w*1.25,.35+.65*k)}
  if(r()<.7)for(let k=0;k<7;k++){const [a,b]=P[floor(r()*P.length*.3)];earth(a+r.range(-2.2,2.2),b+r.range(-1.5,1.8),r.range(.5,1.7),r.range(.4,.8))}
 }
 // ---- Plants and stones. kind: 0 dark shrub, 1 fine grey one, 2 fern, 3 half dry, 4 stone, 5 greens of the gardens; hue: which of the leaf colours
 const list=[],add=(x,y,R,h,kind,hue,y0,y1,tau)=>{
  const w=W(x,y);if(!w||road(x,y)<R*.6+.7)return false
  let since=y0;for(const o of bare)if(y0<o[1]&&y1>o[0]&&lies(o,x,y)){const [u,v]=o;if(y0<u){if(v<2100&&y1>v){const z=v+hs(floor(x*9),floor(y*9),3)*7;if(u<1930)since=z;add(x+.3,y+.2,R*.9,h,kind,hue,z,y1,5)}y1=u}else since=y0=v+hs(floor(x*9),floor(y*9),4)*7}
  if(y1-y0<1)return false
  const gx=(H(x+1.2,y)-H(x-1.2,y))/2.4,gy=(H(x,y+1.2)-H(x,y-1.2))/2.4;list.push({x,y,z:H(x,y),R,h,kind,hue,y0,y1,tau,gx:max(-.9,min(.9,gx)),gy:max(-.9,min(.9,gy)),s:hs(floor(x*31),floor(y*31),7),house:w<2});return w>1&&max(1,since)}
 // The slow waves of both noises are read from a coarse grid
 const wave=(e,f)=>{const m=round(MAP[2]/e)+1,A=new Float32Array(m*m);for(let j=0,k=0;j<m;j++)for(let i=0;i<m;i++,k++)A[k]=f(MAP[0]+i*e,MAP[1]-j*e);return (x,y)=>{const u=(x-MAP[0])/e,v=(MAP[1]-y)/e,i=u|0,j=v|0,f=u-i,g=v-j,k=j*m+i;return mix(mix(A[k],A[k+1],f),mix(A[k+m],A[k+m+1],f),g)}}
 const thick=wave(4,(x,y)=>y<-40?0:fb(x/33,y/33,1)*.60+fb(x/9.3,y/9.3,5)*.40),tint=wave(8,(x,y)=>y<-48?0:fb(x/15,y/15,9)-.5)
 const step=2.05/sqrt(.45+.55*detail),R0=rng(61);let row=0
 for(let gy=-34;gy<330;gy+=step*.866,row++)for(let gx=-222;gx<262;gx+=step){
  const x=gx+(row&1)*step/2+R0.range(-.48,.48)*step,y=gy+R0.range(-.48,.48)*step,u=R0(),v=R0(),q=R0(),w=R0(),k=R0();if(!W(x,y))continue
  const hol=hollow(x,y),th=smooth(.46,.62,thick(x,y)+hol*.10),tn=tint(x,y),soil=map[(floor((MAP[1]-y)/cell)*N+floor((x-MAP[0])/cell))*4+2]/255
  if(soil>.35&&u>.12)continue
  // Heath of the open years: singles in loose groups on the grass, thickets in the hollows; fern spreads low between them, long grass keeps to the dry places
  if(u<.11*(.2+1.7*smooth(-.14,.18,tn))+.84*th){
   const fern=w<.20+.25*sat(hol*2)&&th>.2,dry=w>.94-.40*smooth(0,.16,tn),R=fern?mix(.42,1.05,v):dry?.30+.42*v:.26+.38*v+.95*v*v*v*(.35+.65*th)+.16*th,kind=fern?(q<.72?1:2):dry?3:w<.62?0:1,h=R*(fern?.46+.22*k:kind===3?1.45+.6*k:.72+.6*k),early=k<.66
   const hue=sat((fern?.44+.22*k:kind===3?.86+.1*q:kind?.36+.26*q:.02+.34*q)+tn*.3)*.97
   const since=add(x,y,R,h,kind,hue,early?1e3:1922+q*26,green(x,y)>.5||y>60?1951+q*15:v<.55?1e4:1962+q*24,early?0:5);if(since&&since<1948){ // The year reaches a little beyond the leaves: read between two points of the map it would else be earlier at the rim, and leave a ring
   const c=since<1922.1?0:max(1,round((since-1919.5)/28*254)),w=R*(kind<2?1.28:1)+cell*1.5,e=(w/R)**2,s=list.at(-1).s;put(x,y,w,(j,d,u,v)=>{d*=e;if(kind<2){const l=norm(u,v)+1e-6;d/=lobe(u/l,-v/l,s)**2}if(d<1){const t=h*(kind===3?.42:1)*sqrt(1-d)*100;if(t>map[j]){map[j]=t;map[j+1]=c;map[j+3]=hue*255}}else if(!map[j]&&c>map[j+1])map[j+1]=c})}
  }
  // and the undergrowth of the woods that closed over it: fern and young trees in the half shade
  else if(u>.62-.12*th&&v<.40){const n=list.length;add(x,y,.42+.55*q,(.42+.55*q)*(w<.5?.55:1.05),w<.5?2:0,w<.5?.55+.2*k:.05+.3*k,1949+k*13,1e4,5);if(list.length>n)list.at(-1).under=true}
 }
 // Boulders: corestones that the rain has washed out, in strings along the spurs and down the gullies
 const R1=rng(83);for(let c=0;c<76;c++){const cx=R1.range(-210,250),cy=R1.range(-20,300),n=R1.int(2,9),b=R1.range(.3,.95);if(hollow(cx,cy)>.25&&R1()<.5)continue
  for(let i=0;i<n;i++){const x=cx+(R1()+R1()-1)*7,y=cy+(R1()+R1()-1)*9,s=b*(.45+1.1*R1()*R1())*(i?1:1.35),f=R1.range(.62,1);if(W(x,y)<2)continue;if(add(x,y,s,s*f,4,1,1e3,1e4,0))put(x,y,s,(j,d)=>{const t=s*f*.75*sqrt(1-d)*100;if(t>map[j]){map[j]=t;map[j+1]=0;map[j+3]=255}})}}
 if(planted)for(const p of planted(H)){p.sown=true;list.push(p)} // what was planted by hand, in rows, and what came up in cracks
 return {map,N,W,H,...sorted(list)}
}
// ---- Cells of 16 m, the large things of each first, so that a cell far off draws only the beginning of its list
// What grows under the closed wood, seldom seen, is left out much sooner than the heath: it has cells of its own
function sorted(list,first=0){
 const C=16,nc=MAP[2]/C,K=new Float64Array(list.length),cells=[],all=[];let n0=0;list.forEach((p,i)=>{const a=floor((p.x-MAP[0])/C),b=floor((MAP[1]-p.y)/C);if(a>=0&&b>=0&&a<nc&&b<nc)K[n0++]=((b*nc+a)*2+(p.under?1:0))*1e9+round((9-p.R)*1e3)*1e5+i})
 const order=K.subarray(0,n0).sort();for(let i=0;i<n0;){const k2=floor(order[i]/1e9),k=k2>>1,from=i;let lo=1e9,hi=-1e9;for(;i<n0&&floor(order[i]/1e9)===k2;i++){const p=list[order[i]%1e5];all.push(p);lo=min(lo,p.z);hi=max(hi,p.z+2)}
  cells.push({from:first+from,n:i-from,x:MAP[0]+(k%nc+.5)*C,y:(lo+hi)/2,z:(floor(k/nc)+.5)*C-MAP[1],r:norm(C*.71+1.5,(hi-lo)/2),worth:k2&1?.4:1})}
 return {cells,list:all}
}
// ---- Two repeating tiles, drawn with the land's others. The sward seen from above: tussocks large and small whose blades fall downhill, felt between them
export const SHAPES=`
void tussocks(vec2 p,float n,float big,inout float b,inout float id){
 vec2 q=p*n+(vec2(pn(p*n*3.,n*3.),pn(p*n*3.+9.4,n*3.))-.5)*.22,i=floor(q);
 for(int y=-2;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(x,y);vec3 r=ph3(c,n);if(r.z<.16)continue;vec2 d=q-c-.12-.76*r.xy;d.x+=d.y*(r.y-.5)*.7;
  float R=.40+.58*r.z*r.z,a=length(d*vec2(1.,d.y>0.?.58:1.5))/R;if(a>=1.)continue;
  float an=atan(d.x,d.y+.05),k=an*(10.+9.*r.y),f=fract(k),e=floor(k),w=hash12(vec2(e,r.x*91.)),s=mix(w,hash12(vec2(e+1.,r.x*91.)),f*f*(3.-2.*f)),t=big*(.52+.48*fract(r.x*7.13+r.y*3.1)),reach=.62+.38*s;if(a>reach)continue;
  float h=t*(1.-.80*a*a)*(1.-.70*(1.-s)*smoothstep(.05,.5,a))+.10*s*big;if(h>b){b=h;id=fract(r.y*11.7+r.x*5.3)*.75+.25*w;}}
}
vec2 sward(vec2 p){float b=.04+.15*pn(p*256.,256.),id=.35+.3*pn(p*48.,48.);tussocks(p,53.,.62,b,id);tussocks(p,27.,1.,b,id);return vec2(sat(b*(.86+.28*pn(p*380.,380.))),id);}
// Leaves of a bush: small sprigs that stand like shingles over dark gaps
vec2 leafage(vec2 p){
 float b=0.,id=.5;const float n=15.,m=62.;vec2 q=p*n+(vec2(pn(p*30.,30.),pn(p*30.+3.7,30.))-.5)*.7,i=floor(q);
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(x,y);vec3 r=ph3(c,n);vec2 d=q-c-.1-.8*r.xy;float R=.50+.42*r.z,a=dot(d,d)/(R*R);if(a>=1.)continue;float h=(.5+.5*fract(r.x*7.7+r.z))*(1.-a);if(h>b){b=h;id=fract(r.y*13.7+r.x*3.1);}}
 float g=0.,l=.5;vec2 u=p*m,j=floor(u);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=j+vec2(x,y);vec3 r=ph3(c+31.,m);float a=r.z*6.2832;vec2 d=u-c-r.xy;d=vec2(d.x*cos(a)+d.y*sin(a),d.y*cos(a)-d.x*sin(a));d.y*=2.1;float e=dot(d,d)/.62;if(e>=1.)continue;float h=(.35+.65*fract(r.x*5.3+r.y*2.9))*(1.-.45*e);if(h>g){g=h;l=fract(r.x*17.3);}}
 return vec2(sat(b*.62+g*.42-.04),id*.55+l*.45);
}`
// ---- What the land and the bushes both read
const lin=h=>{const c=new T.Color(h);return `vec3(${[c.r,c.g,c.b].map(v=>v.toFixed(4)).join()})`}
export const LOWMAP=`
uniform vec4 uLow; // the year as the map counts it | how much of the heath is left where woods closed over it, and elsewhere | bare paths and gullies
vec4 lowAt(vec2 w,vec2 dx,vec2 dy){vec2 u=(w+vec2(${-MAP[0]}.,${MAP[1]}.))/${MAP[2]}.,e=abs(u-.5);float k=max(e.x,e.y);if(k>.5)return vec4(0.);vec4 g=textureGrad(tMap,vec3(u,12.),dx/${MAP[2]}.,dy/${MAP[2]}.);g.b*=smoothstep(.5,.47,k);g.r*=2.55*smoothstep(uLow.x+.006,uLow.x-.006,g.g)*smoothstep(.5,.47,k);return g;}
// Shadow thrown by the low growth: the map is its relief. z = height of the point above the ground, up = how much a ray to the sun gains on the ground
float lowShade(vec2 w,float z,vec2 k,float up,float left,vec2 dx,vec2 dy){float s=0.,d=.42;for(int i=0;i<3;i++){float h=lowAt(w+k*d,dx,dy).r*left;s=max(s,smoothstep(.02,.40,h-z-up*d));d*=2.3;}return s;}
// Leaf colours from dark shrub through grey green and fern to dry, then stone
vec3 leafHue(float c){vec3 a=mix(${lin('#2d381f')},${lin('#434f2a')},smoothstep(0.,.36,c));a=mix(a,${lin('#535b39')},smoothstep(.34,.62,c));a=mix(a,${lin('#62683f')},smoothstep(.62,.80,c));a=mix(a,${lin('#76694a')},smoothstep(.82,.95,c));return mix(a,${lin('#8f8a7c')},smoothstep(.972,.992,c));}
`
// ---- The shapes. A plant is a handful of sprays, each on a card of its own: they stand all over the outside of a bush, arch out from the root as
// fronds, or rise as blades. A stone is a dome cut flat by a few planes. Which plant it is comes from a table with one row for each.
function dome(rings,n){ // rings: height of each above the ground as an angle, the first below it
 const P=[],I=[];rings.forEach((e,k)=>{const y=sin(e),r=cos(e);for(let i=0;i<n;i++){const a=(i+(k&1)*.5)/n*2*PI;P.push(cos(a)*r,y,sin(a)*r)}});P.push(0,1,0)
 for(let k=0;k+1<rings.length;k++)for(let i=0;i<n;i++){const j=(i+1)%n,a=k*n+i,b=k*n+j,c=a+n,d=b+n;if(k&1)I.push(a,c,d,a,d,b);else I.push(a,c,b,b,c,d)}
 const l=(rings.length-1)*n;for(let i=0;i<n;i++)I.push(l+i,rings.length*n,l+(i+1)%n)
 return {P,Q:P,I}
}
function sprays(n,rows){ // position = number of the card, across it, along it; normal = how many cards the plant has
 const P=[],Q=[],I=[];for(let j=0;j<n;j++){for(let i=0;i<=rows;i++)for(const a of [-1,1]){P.push(j,a,i/rows);Q.push(n,0,0)}for(let i=0;i<rows;i++){const k=(j*(rows+1)+i)*2;I.push(k,k+1,k+3,k,k+3,k+2)}}
 return {P,Q,I}
}
const STONE=`
vec3 h3(float n){vec3 q=fract(vec3(n)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
// Granite breaks along flat joints and weathers round at the edges: the way out through eight planes, and which way the skin faces there
vec4 stone(vec3 d,float s){vec4 o=vec4(0.);for(int i=0;i<8;i++){vec3 r=h3(s*977.+float(i)*5.7),q=vec3(r.x*2.-1.,r.y*1.5-.35,r.z*2.-1.);q=normalize(i==0?vec3(q.x*.35,1.,q.z*.35):q);float c=dot(d,q)/(.70+.30*fract(r.x*7.1+r.z));if(c<=0.)continue;float p=c*c;p*=p*p;o+=vec4(q*p,p*c);}
 return vec4(normalize(o.xyz+1e-5),min(1.25,pow(max(o.w,1e-4),-1./7.)));}
`
const VERTEX=`
float lobe(vec2 c,float s){vec2 a=vec2(cos(s*97.),sin(s*97.)),b=vec2(cos(s*53.),sin(s*53.));return .88+.26*(2.*c.x*c.y*a.x+(c.x*c.x-c.y*c.y)*a.y)+.14*(c.y*(3.*c.x*c.x-c.y*c.y)*b.x+c.x*(c.x*c.x-3.*c.y*c.y)*b.y);}
uniform highp sampler2D tLow;uniform sampler2DArray tMap;uniform vec4 uSee,uCover; // uSee: width of a pixel at one metre, smallest plant worth drawing in pixels, year
in float aId;flat out float vSeed;out vec4 vLow,vAt,vLeaf;out vec3 vBush;${STONE} // vBush: the way the plant as a whole faces here, whichever side of a spray is seen
void displace(inout vec3 p,inout vec3 n){
 int i=int(aId+.5);ivec2 at=ivec2((i&127)*3,i>>7);vec4 A=texelFetch(tLow,at,0),B=texelFetch(tLow,at+ivec2(1,0),0),C=texelFetch(tLow,at+ivec2(2,0),0);
 float kind=floor(B.y),s=fract(B.y),y=uSee.z,sown=step(7.5,kind);kind-=8.*sown;float g=C.z>0.?smoothstep(0.,1.,(y-B.z)/C.z):step(B.z,y);g*=smoothstep(0.,1.,(B.w-y)/mix(4.,.6,sown)); // cleared by hand, or slowly overgrown
 g*=max(sown,smoothstep(.30,.44,dot(textureLod(tMap,vec3(A.xz/1600.+.5,6.),0.),uCover))); // nothing wild on ground that is paved by then
 float px=A.w*2./(distance(A.xyz,cameraPosition)*uSee.x);g*=smoothstep(uSee.y,uSee.y*1.5,px);
 vSeed=s;vLow=vec4(kind,s,0.,C.w);vAt=vec4(A.xz,1.,1.);vLeaf=vec4(0.);vBush=vec3(0.,1.,0.);if(g<.01){p=vec3(0.,-1e4,0.);return;}
 float a=s*61.,R=A.w*g,h=B.x*g;vec2 cs=vec2(cos(a),sin(a));vec3 k;
 if(n.x<1.5&&n.x>-1.5){vec3 S=vec3(R*(1.+.22*cs.x),h,R*(1.-.22*cs.x));vec4 q=stone(normalize(p),s);k=p*q.w*S-vec3(0.,.18*h,0.);n=normalize(q.xyz/S);vLeaf=vec4(p,0.);vUv=k.xz+k.y*vec2(.7,1.1)+s*vec2(19.,37.);}
 else{
  float N=n.x,j=p.x,x=p.y,t=p.z,few=N<10.?1.:0.;vec3 r=h3(j*7.31+s*811.);float f=j*2.39996+a+r.x*.8;vec2 c=vec2(cos(f),sin(f));
  if(kind<1.5){ // twigs of a bush: every spray at its own depth and height and turned a little its own way, the lower ones hanging; the crown leans to one side
   float e=mix(.04,1.,pow((j+.15+.7*r.y)/N,.85)),q=sqrt(max(0.,1.-e*e)),deep=.62+.38*r.z,w=mix(R,h,.4)*mix(.34,.62,few)*(.62+.66*r.x);vec3 d=vec3(c.x*q,e*(.80+.36*r.x)*(1.+.28*q*sin(f+s*31.)),c.y*q);d.xz=d.xz*lobe(c,s)+.28*e*vec2(cos(s*173.),sin(s*173.));d.xz/=max(1.,length(d.xz)/1.16);
   vec3 o=normalize(vec3(d.x/R,d.y/h+.12,d.z/R));n=normalize(o+(r.yzx-.5)*.85);vec3 u=normalize(cross(vec3(r.x-.5,1.3,r.y-.5),n)),v=cross(n,u);vBush=o+(u*x+v*(t*2.-1.))*.38;v=normalize(v+n*(r.z*1.1-.75)); // the tilt is for the shape, the light is that of a round bush
   k=vec3(d.x*R,d.y*h,d.z*R)*deep+u*x*w+v*(t*2.-1.)*w*.86+n*w*(few>0.?.0:.34*(1.-(t*2.-1.)*(t*2.-1.)));vUv=vec2(x,t*2.-1.)*w+r.xz*7.;vLeaf=vec4(x,t*2.-1.,j+s,deep);
  }else if(kind<2.5){ // fronds: up from the root, out and over
   float L=R*(.45+.75*r.y);k=vec3(c.x*L*t,h*(1.5-.8*r.y)*t*(2.3-1.6*t),c.y*L*t)+vec3(-c.y,0.,c.x)*x*L*mix(.17,.30,few);n=normalize(vec3(c.x*t*.8,1.,c.y*t*.8));vUv=vec2(x*L*.2,t*L)+r.xz*7.;vLeaf=vec4(x,t,j+s,1.);
  }else if(kind>4.5){ // greens in a bed: broad leaves on stalks, the young ones upright in the middle
   float o=mix(.30,1.,fract(j*.618+r.x*.2));k=vec3(c.x,0.,c.y)*R*1.1*o*t+vec3(0.,h*mix(1.15,.60,o)*t*(1.9-.9*t)*(.8+.4*r.z),0.)+vec3(-c.y,0.,c.x)*x*R*mix(.36,.50,few);n=normalize(vec3(c.x*(t-.3)*.9,1.,c.y*(t-.3)*.9));vUv=vec2(x*.4,t)*R+r.xz*7.;vLeaf=vec4(x,t,j+s,1.);
  }else{ // long grass: a sheaf that opens toward the top
   float L=R*(.25+.70*r.y);k=vec3(c.x,0.,c.y)*(R*.22*r.x+L*t*t)+vec3(0.,h*(.72+.45*r.z)*t*(1.12-.12*t),0.)+vec3(-c.y,0.,c.x)*x*R*mix(.30,.46,few)*(.7+.5*t);n=normalize(vec3(c.x*.7,.9,c.y*.7));vUv=vec2(x,t)*R+r.xz*7.;vLeaf=vec4(x,t,j+s,1.);
  }
  if(kind>1.5)vBush=n;
 }
 p=A.xyz+k;p.y+=C.x*k.x-C.y*k.z;vLow.z=clamp(k.y,0.,4.);vAt=vec4(A.xz,h,R);
}`
const PAINT=`
flat in float vSeed;in vec4 vLow,vAt,vLeaf;in vec3 vBush;uniform sampler2DArray tMap,tTile;uniform vec4 uCover;
${LOWMAP}${STONE}
void surface(inout Surf s){
 float kind=vLow.x,seed=vSeed,z=vLow.z,top=max(vAt.z,.05),up=sat(z/top);bool rock=kind>3.5&&kind<4.5;vec3 G=rock?normalize(vN):normalize(vBush),N=kind<1.5?normalize(G*.72+normalize(vN)*.28):G,alb;float ao,rough;
 vec3 X=normalize(vec3(1.,0.,0.)-N*N.x+1e-4),Z=normalize(vec3(0.,0.,1.)-N*N.z+1e-4);
 vec2 dx=dFdx(vP.xz)*exp2(uBias),dy=dFdy(vP.xz)*exp2(uBias),k=uSunDir.xz;float l=max(length(k),.05),shade=lowShade(vP.xz,z+(kind>3.5?.12:.18+top*.30),k/l,uSunDir.y/l,1.,dx,dy);
 if(rock){
  // Granite: a dark skin of lichen on top, pale where it has flaked, stained toward the ground
  vec4 q=stone(normalize(vLeaf.xyz),seed);N=normalize(q.xyz/vec3(vAt.w*(1.+.22*cos(seed*61.)),vAt.z,vAt.w*(1.-.22*cos(seed*61.))));vec2 u=vUv;vec3 g=texture(tAlb,vec3(u/2.2,3.),uBias).rgb,j=texture(tNrm,vec3(u/2.2,3.),uBias).rgb;
  vec4 c=texture(tTile,vec3(u.yx/5.1,3.),uBias),r=texture(tTile,vec3(u/7.3,2.),uBias);float skin=smoothstep(.40,.60,c.g*.6+c.a*.4+.12*N.y);
  alb=mix(${lin('#a29a88')},${lin('#8b8272')},c.r)*(.55+.9*lum(g)/.23*.5);alb=mix(alb,${lin('#4d4b41')},skin*.66);alb=mix(alb,${lin('#6d6747')},smoothstep(.55,.72,c.a)*N.y*.4);alb*=mix(.62,1.,smoothstep(0.,.35,z))*(.66+.5*r.r);
  N=normalize(N+X*(j.x*2.-1.+(r.g*2.-1.)*.9)*.5+Z*(j.y*2.-1.+(r.b*2.-1.)*.9)*.5);ao=mix(.45,1.,smoothstep(0.,.4,z));rough=.88;s.trans=0.;
 }else{
  vec4 a=texture(tTile,vec3(vUv/${LEAF_M},6.),uBias);float r1=fract(vLeaf.z*.618),r2=fract(vLeaf.z*7.31),leaf=a.r;
  if(kind<1.5){ // the outline is leaves, not a line
   vec4 b=texture(tTile,vec3(vUv.yx/4.3+seed,6.),uBias);leaf=a.r*.64+b.r*.42;
   // Five shoots to a spray: they still show from where the single leaves have become too small to be seen
   float th=atan(vLeaf.y,vLeaf.x+1e-4),out2=dot(vLeaf.xy,vLeaf.xy),shoot=.5+.5*cos(th*5.+r2*6.28+.9*sin(th*2.+r1*6.28));
    // Close by single leaves take the place of the painted ones: two layers, every leaf with its own lie, colour and midrib
    float close=1.-smoothstep(.005,.014,max(length(dFdx(vUv)),length(dFdy(vUv)))),own=.05,rib=0.;vec2 lie=vec2(0.);
    if(close>0.)for(int i=0;i<2;i++){
     vec2 g=vUv/.095+vec2(.5,.37)*float(i)+seed*9.,c=floor(g);vec3 r=hash32(c+float(i)*61.7);vec2 d=normalize(vLeaf.xy*1.3+r.xy*2.-1.+1e-3),f=g-c-.5-(r.yz-.5)*.14;float m=dot(f,d)/.47,e=(f.x*d.y-f.y*d.x)/(mix(.15,.24,r.z)*sqrt(max(1.-m*m,0.))*(1.-.35*m)+1e-4);
     if(abs(m)<1.&&abs(e)<1.){own=.36+.48*r.y;rib=1.-smoothstep(.04,.18,abs(e));lie=vec2(d.y,-d.x)*sign(e)*.32+(r.xz-.5)*.9;}
    }
    leaf=mix(leaf,own,close);if(leaf<mix(.33,.82,smoothstep(.20,1.05,out2*mix(1.75,.85,shoot))))discard;
   ao=mix(.48,1.,smoothstep(0.,.75,up))*mix(.60,1.,smoothstep(.62,.94,vLeaf.w))*mix(.60,1.,smoothstep(.10,.50,leaf))*mix(.78,1.,shoot);alb=leafHue(vLow.w)*(.42+.44*fract(seed*7.3)+.34*r1*r1)*mix(1.,mix(.56,1.30,shoot),smoothstep(.04,.45,out2));
   alb*=mix(vec3(1.),vec3(1.42,1.02,.82),step(.88,fract(seed*41.3)))*mix(vec3(.88,1.,.84),vec3(1.16,1.06,.94),a.a)*mix(.50,1.45,smoothstep(.12,.70,leaf))*(1.+.35*rib*close);N=normalize(N+((X*(a.g*2.-1.)+Z*(a.b*2.-1.))*.8+(X*(b.g*2.-1.)+Z*(b.b*2.-1.))*.6)*(1.-.75*close)+(X*lie.x+Z*lie.y)*close);rough=mix(.66,.52,close);s.trans=.30; // the side away from the sun lives on light that comes through
  }else if(kind<2.5){ // pinnae on both sides of a rib, shorter toward the tip; the oldest fronds are brown
   float t=vLeaf.y,x=abs(vLeaf.x),q=t*13.-x*2.2,w=pxOf(q),wide=(1.02-t)*smoothstep(-.02,.16,t),cut=smoothstep(.50,.28,abs(fract(q)-.5));if(x>wide*mix(mix(.14,1.,min(cut,1.)),.62,smoothstep(.25,.6,w)))discard;
   ao=mix(.32,1.,smoothstep(.05,.8,up));alb=mix(leafHue(vLow.w),${lin('#5f5038')},step(.90,r2)*.55)*(.58+.42*r1)*mix(1.15,.72,smoothstep(.0,.5,x)*(1.-w*.6))*mix(vec3(.62,.62,.52),vec3(1.05),smoothstep(.05,.6,t));N=normalize(N+X*vLeaf.x*.35);rough=.74;s.trans=.20;
  }else if(kind>4.5){ // a crinkled blade with a pale rib, its stalk bare
   float t=vLeaf.y,x=abs(vLeaf.x),blade=smoothstep(.12,.44,t)*sqrt(max(0.,1.-pow(abs(t-.58)/.42,2.4)))*(.88+.07*sin(t*23.+r1*40.));if(x>max(blade,.11*step(t,.5)))discard;
   ao=mix(.42,1.,smoothstep(0.,.7,up));alb=leafHue(vLow.w)*vec3(.92,1.10,.86)*(.66+.44*r1)*mix(.74,1.22,leaf)*mix(.8,1.08,t);alb=mix(alb,${lin('#87906a')},(1.-smoothstep(.02,.09,x))*(.60-.45*t));N=normalize(N+X*vLeaf.x*.5+(X*(a.g*2.-1.)+Z*(a.b*2.-1.))*.6);rough=.55;s.trans=.22;
  }else{ // blades of different length, dry at the tips, pale plumes on some
   float t=vLeaf.y,q=vLeaf.x*7.5+r1*3.,w=pxOf(q),id=floor(q),b=hash12(vec2(id,floor(vLeaf.z*37.))),H=.50+.50*b,f=abs(fract(q)-.5),tip=sat(t/H);if(t>H||f>mix(.5*(1.-tip*tip),.5,smoothstep(.4,.9,w)))discard;
   float plume=step(.66,b)*smoothstep(.74,.82,tip);ao=mix(.46,1.,smoothstep(0.,.7,t));alb=mix(${lin('#484f2f')},${lin('#6b6643')},smoothstep(.25,1.,t*.7+b*.45+.25*(r2-.5)));alb=mix(alb,${lin('#85785d')},plume*.6)*(.58+.42*r1);N=normalize(N+X*(fract(q)-.5)*.8);rough=.78;s.trans=.18;
  }
 }
 if(uScene.x>0.){alb*=mix(1.,.76,uScene.x);rough=mix(rough,.5,uScene.x);}
 float off=smoothstep(200.,900.,length(cameraPosition-vP));s.f0=.035*(1.-off);s.sun=1.-.85*shade;s.alb=clamp(alb,vec3(.008),vec3(.8));s.n=N;s.ng=normalize(mix(G,vec3(0.,1.,0.),.35));s.rough=mix(rough,1.,off);s.ao=ao*(1.-.25*shade)*(rock?1.:1.25);
}`
const LOOKS=[1922,1928,1935,1945,1950,1955,1960,1965,1970,1976,1982,1988,1995,2002,2010,2022,2026] // years in which a plant looks round for houses
// grown: what grow() found; u: the land's own uniforms, of which tMap, tTile and uCover are read
export class Low{
 constructor(ctx,grown,u,parent){
  const {engine,detail=1}=ctx,{list,cells}=grown;Object.assign(this,{engine,ctx,list,cells,ready:false,cap:round(5600*(.35+.65*detail)),stats:{}});ctx.low=this
  this.u={tMap:u.tMap,tTile:u.tTile,uCover:u.uCover,uLow:u.uLow,tLow:U(null),uSee:U(new T.Vector4(.0005,4,1922,0))};this.table()
  const mat=engine.material({name:'low growth',tinted:false,side:T.DoubleSide,uniforms:this.u,vertex:VERTEX,surface:PAINT,fmain:'if(vLow.x<3.5||vLow.x>4.5)amb*=.4;'}) // among leaves the shade of the finished picture would count the same gaps a second time
  // Near ones have more than three times the sprays, and smaller ones
  this.sheets=[[sprays(28,2),900],[sprays(8,1),this.cap],[dome([-.35,.2,.62,1.08],9),260]].map(([q,cap],i)=>{
   const g=new T.InstancedBufferGeometry(),id=new T.InstancedBufferAttribute(new Float32Array(cap),1).setUsage(T.DynamicDrawUsage);g.setAttribute('position',new T.BufferAttribute(new Float32Array(q.P),3));g.setAttribute('normal',new T.BufferAttribute(new Float32Array(q.Q),3));g.setAttribute('uv',new T.BufferAttribute(new Float32Array(q.P.length/3*2),2));g.setAttribute('aId',id);g.setIndex(q.I);g.instanceCount=0;g.boundingSphere=new T.Sphere(new T.Vector3(),1e4)
   const m=new T.Mesh(g,mat.main);m.name='low growth '+i;m.frustumCulled=false;m.renderOrder=2;engine.add(m,mat,{cast:false,parent});m.visible=false;return {m,g,id,cap,n:0,tris:q.I.length/3}})
  this.F=new T.Frustum();this.M=new T.Matrix4();this.S=new T.Sphere();this.was=new Float64Array(20);this.year=-1
 }
 // The table that the graphics card reads, and one mark for each cell
 table(){const W=128,n=this.list.length,rows=max(1,ceil(n/W));this.D=new Float32Array(W*3*rows*4);this.list.forEach((p,i)=>this.write(p,i));this.t?.dispose();const t=this.t=this.u.tLow.value=new T.DataTexture(this.D,W*3,rows,T.RGBAFormat,T.FloatType);t.minFilter=t.magFilter=T.NearestFilter;t.unpackAlignment=1;t.needsUpdate=true;this.shown=new Uint8Array(this.cells.length)}
 // More of the same from a part that is built later. Its places were free by its own rules: no house or paving is looked for there
 sow(more){for(const p of more)p.sown=true;const {list,cells}=sorted(more,this.list.length);this.list=[...this.list,...list];this.cells=[...this.cells,...cells];this.table();this.year=-1}
 write(p,i){const D=this.D,k=i*12;D[k]=p.x;D[k+1]=p.z;D[k+2]=-p.y;D[k+3]=p.R;D[k+4]=p.h;D[k+5]=p.kind+min(.999,p.s)+(p.sown?8:0);D[k+6]=p.y0;D[k+7]=p.y1;D[k+8]=p.gx;D[k+9]=p.gy;D[k+10]=p.tau;D[k+11]=p.hue}
 // Where a house stands one day nothing grows from then on. The town knows its years only when all of it is built
 settle(){const top=this.ctx.opts?.top;this.ready=true;if(!top)return;let any=false;for(let i=0;i<this.list.length;i++){const p=this.list[i];if(!p.house)continue;let from=0,best=0,b0=0,b1=0;for(const y of LOOKS){const free=y<2024&&top(p.x,p.y,y)<-90;if(free){if(!from)from=y;if(y-from>=best){best=y-from;b0=from;b1=y}}else from=0}
   const a=b0>1923?b0+2:p.y0,c=b1<2020?b1-1:p.y1;p.y0=max(p.y0,a);p.y1=min(p.y1,c);this.write(p,i);any=true}
  if(any)this.t.needsUpdate=true}
 update(s,year){
  if(!this.ready&&s.year!==undefined)this.settle()
  const cam=this.engine.camera,e=cam.matrixWorld.elements,pe=cam.projectionMatrix.elements,see=this.u.uSee.value,w=this.was,pix=2*tan(abs(cam.fov)*PI/360)/(cam.userData.lines||1000);see.z=year;see.x=pix
  const moved=norm(e[12]-w[0],e[13]-w[1],e[14]-w[2]);let same=moved<1.5&&abs(year-this.year)<.3;for(let i=0;same&&i<3;i++)if(abs(e[4+i]-w[3+i])>.02||abs(e[8+i]-w[6+i])>.02)same=false;for(let i=0;same&&i<16;i+=5)if(abs(pe[i]-w[9+i/5])>.004*abs(pe[i]))same=false;if(same&&abs(pe[8]-w[13])<.01&&abs(pe[9]-w[14])<.01)return
  w[0]=e[12];w[1]=e[13];w[2]=e[14];for(let i=0;i<3;i++){w[3+i]=e[4+i];w[6+i]=e[8+i]}for(let i=0;i<16;i+=5)w[9+i/5]=pe[i];w[13]=pe[8];w[14]=pe[9];this.year=year
  const {cells,D,shown,F,M,S}=this,[near,far,rock]=this.sheets;M.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);F.setFromProjectionMatrix(M)
  for(let c=0;c<cells.length;c++){const q=cells[c],d=norm(q.x-e[12],q.y-e[13],q.z-e[14]);S.center.set(q.x,q.y,q.z);S.radius=q.r+1.5+.02*d;q.d=max(.5,d-q.r);shown[c]=F.intersectsSphere(S)?1:0}
  // How small a bush may get before it is left to the paint: more at once than the budget allows raises that for all
  let least=3.2;for(let t=0;t<6;t++){let n=0;for(let c=0;c<cells.length;c++)if(shown[c]){const q=cells[c],R=least*q.d*pix*.5/q.worth;let a=0,b=q.n;while(a<b){const m=(a+b)>>1;if(D[(q.from+m)*12+3]>=R)a=m+1;else b=m}q.k=a;n+=a}if(n<=this.cap)break;least*=max(1.06,sqrt(n/this.cap)*1.01)}
  see.y=least;near.n=far.n=rock.n=0
  for(let c=0;c<cells.length;c++)if(shown[c]){const q=cells[c];for(let i=q.from,b=q.from+q.k;i<b;i++){const k=i*12;if(year<D[k+6]||year>D[k+7])continue;const x=D[k]-e[12],y=D[k+1]-e[13],z=D[k+2]-e[14],R=D[k+3],o=(D[k+5]%8|0)===4?rock:R*2/(sqrt(x*x+y*y+z*z)*pix)>27&&near.n<near.cap?near:far;if(o.n<o.cap)o.id.array[o.n++]=i}}
  let tris=0;for(const o of this.sheets){o.m.visible=o.n>0;o.g.instanceCount=o.n;if(o.n){o.id.clearUpdateRanges();o.id.addUpdateRange(0,o.n);o.id.needsUpdate=true}tris+=o.n*o.tris}
  this.stats={near:near.n,far:far.n,rock:rock.n,tris,least:+least.toFixed(2)}
 }
}
