// Everything that stands only while something is being built: bamboo, cranes, hoists, nets, heaps, huts, and the people at work.
// Windows are on the phase axis (see history.js). A scaffold rises with its walls, never more than two storeys ahead, and is
// struck from the top down once the plaster, tile or glass behind it is finished.
import {T,PI,sin,cos,abs,min,max,hypot,atan2,floor,sat,mix,smooth,smoother} from '../engine/util.js'
import {MAT} from '../engine/surface.js'
import {garden} from './site.js'
import {OUTLINE} from './central.js'
import {footing} from './tower1.js'
import {floorOn,glassOn,LANDINGS} from './tower3.js'
const {round,ceil}=Math,DEG=180/PI
const HONEY=['#a39372','#b0a07c','#96866a','#8a7b60','#a89a7c','#847760','#ab9a72','#9c9274'],AGED=['#9a8867','#a5936e','#8c7b5d','#ab9a76','#837454','#94856a'],PALE=['#c0aa76','#b39c6a','#a89468','#bba981','#9d8c69']
const FIR=['#a08a64','#93805e','#ab9670','#88775a'],pick=(k,l)=>l[floor(k.rand()*l.length)]
const RED='#7d3d30',YEL='#c39a2c',GREY='#8b9092'
// ---- plan geometry
const dist=(a,b)=>hypot(b[0]-a[0],b[1]-a[1]),unit=(a,b)=>{const l=dist(a,b)||1;return [(b[0]-a[0])/l,(b[1]-a[1])/l]},at2=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)]
// Parallel path, d metres to the right of travel (outwards on a counter-clockwise ring), corners mitred.
function offset(path,d,closed){const n=path.length;return path.map((p,i)=>{const a=closed||i?path[(i+n-1)%n]:null,b=closed||i<n-1?path[(i+1)%n]:null,u=a?unit(a,p):unit(p,b),v=b?unit(p,b):u;let x=u[1]+v[1],y=-u[0]-v[0];const l=hypot(x,y)||1;x/=l;y/=l;const q=d/max(.45,x*u[1]-y*u[0]);return [p[0]+x*q,p[1]+y*q]})}
// Corners cut by a radius, so that nets and fans can go round.
function eased(path,r,closed){const n=path.length,out=[];path.forEach((p,i)=>{const a=closed||i?path[(i+n-1)%n]:null,b=closed||i<n-1?path[(i+1)%n]:null;if(!a||!b||!r){out.push(p);return}const A=unit(p,a),B=unit(p,b),q=min(r,dist(p,a)*.45,dist(p,b)*.45);for(const t of [0,.33,.67,1]){const u=(1-t)*(1-t),v=2*t*(1-t),w=t*t;out.push([(p[0]+A[0]*q)*u+p[0]*v+(p[0]+B[0]*q)*w,(p[1]+A[1]*q)*u+p[1]*v+(p[1]+B[1]*q)*w])}});return out}
const FRONT=[-35.1,-32.5],CA=cos(41*PI/180),SA=sin(41*PI/180),toXY=(u,v)=>[FRONT[0]+u*CA-v*SA,FRONT[1]+u*SA+v*CA] // the tower's own grid: u along its front, v into it

// ---- surfaces
// Bamboo gets its nodes, joints of differing tone and fibres here, so they cost no triangles. Mats of split bamboo are woven here too.
const SKIN=`void surface(inout Surf s){
 tableSurface(s,vM,vUv,vP,vTint.rgb*vTint.rgb);
 if(vM==${MAT.bamboo}){
  float v=vUv.y*2.45,w=fwidth(v),i=floor(v),q=v-i,f=1.-smoothstep(.15,.62,w),h=hash12(vec2(i,vTint.g*91.7)),r=max(0.,1.-abs(q-.5)/max(.036,w));
  s.alb*=mix(1.,.80+.40*h,.35+.5*f);
  s.alb*=1.+.24*f*smoothstep(.52,.55,q)*(1.-smoothstep(.55,.82,q)); // pale bloom on one side of each node
  s.alb=mix(s.alb,s.alb*vec3(.44,.37,.29),r*.8*f);
  s.alb*=1.+.26*(vnoise(vec2(vUv.x*230.,vUv.y*2.6))-.5)*(1.-smoothstep(.002,.014,fwidth(vUv.x)));
  mat3 F=tangentFrame(s.ng,vP,vUv);s.n=normalize(s.n+F[1]*(step(.5,q)*2.-1.)*r*.6*f);s.rough=.46+.16*h;s.f0=.045;
 }else if(vM==${MAT.net}){
  vec2 c=vUv/.062,i=floor(c),f=fract(c);float e=1.-smoothstep(.25,1.1,fwidth(c.x)+fwidth(c.y)),k=mod(i.x+i.y,2.),a=k<.5?f.x:f.y;
  s.alb*=mix(.90,.60+.50*sin(a*PI)+.30*(hash12(i)-.5),e);s.alb*=(.74+.5*vnoise(vec2(vUv.x*26.,vUv.y*1.7)))*(.80+.4*vnoise(vUv*vec2(1.1,.8)));
 }
}`
// Safety netting: threads stop part of the view, more of it at a slant. Lower and upper limits let it be taken away as the glass climbs.
const NETCUT='uniform vec4 uNet;void cut(){vec2 p=floor(gl_FragCoord.xy);if(vUv.y<uNet.x||vUv.y>uNet.y||fract(p.x*.5+p.y*.25)>=.5+uNet.w)discard;}'
const NETSKIN=`uniform vec4 uNet;void surface(inout Surf s){
 if(vUv.y<uNet.x||vUv.y>uNet.y)discard;
 float nv=max(abs(dot(normalize(cameraPosition-vP),s.ng)),.14),a=1.-pow(uNet.z,1./nv);
 float sx=abs(fract(vUv.x/1.8+.5)-.5)*1.8,sz=abs(fract(vUv.y/3.5+.5)-.5)*3.5,seam=max(1.-smoothstep(.02,.05,sx),.8*(1.-smoothstep(.02,.05,sz)));
 a=clamp(max(a,seam*.9),0.,.97);
 if(fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*uScene.w,vec2(.06711056,.00583715))))>a)discard;
 float g=vnoise(vec2(vUv.x*5.,vUv.y*.55)),d=vnoise(vUv*vec2(.7,.16)+7.);
 s.alb=vTint.rgb*vTint.rgb*(.72+.4*g)*(.8+.4*d);s.rough=.8;s.f0=.03;s.trans=.5;
}`

// ---- small parts
// One culm or round timber from a to b: tapered, a little bent, both ends closed. A random start of v moves its nodes.
function pole(k,a,b,r,{n=5,seg=1,bend=.006,taper=.2,cap=true}={}){
 const R=k.rand,dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],L=hypot(dx,dy,dz);if(L<.03)return
 const fx=dx/L,fy=dy/L,fz=dz/L;let ux,uy,uz;if(abs(fz)<.9){const l=hypot(fx,fy);ux=-fy/l;uy=fx/l;uz=0}else{const l=hypot(fx,fz);ux=fz/l;uy=0;uz=-fx/l}
 const vx=fy*uz-fz*uy,vy=fz*ux-fx*uz,vz=fx*uy-fy*ux,B=bend*L*(R()-.5)*2,C=bend*L*(R()-.5)*2,v0=R()*40,rings=[],nor=[]
 for(let i=0;i<=seg;i++){const t=i/seg,q=r*(1+taper*(.5-t)),w=4*t*(1-t),cx=a[0]+dx*t+(ux*B+vx*C)*w,cy=a[1]+dy*t+(uy*B+vy*C)*w,cz=a[2]+dz*t+(uz*B+vz*C)*w,g=[]
  for(let j=0;j<n;j++){const h=j/n*2*PI,c=cos(h),s=sin(h);g.push([cx+(ux*c+vx*s)*q,cy+(uy*c+vy*s)*q,cz+(uz*c+vz*s)*q]);if(!i)nor.push([ux*c+vx*s,uy*c+vy*s,uz*c+vz*s])}rings.push(g)}
 k.one(()=>{for(let i=0;i<seg;i++)for(let j=0;j<n;j++){const e=(j+1)%n,p=rings[i],q=rings[i+1],w=2*PI*r/n;k.face([p[j],p[e],q[e],q[j]],{uv:[[j*w,v0+L*i/seg],[j*w+w,v0+L*i/seg],[j*w+w,v0+L*(i+1)/seg],[j*w,v0+L*(i+1)/seg]],normals:[nor[j],nor[e],nor[e],nor[j]]})}
  if(cap){k.face([...rings[0]].reverse());k.face(rings[seg])}})
}
const cane=(k,pal,a,b,r,o)=>k.use('bamboo',pick(k,pal),()=>pole(k,a,b,r,o))
// Strips of split bamboo (later black nylon) tied across a joint: standard on the axis, ledger in front of it.
function knot(k,rs,rl,both,s0=1){const yb=rs+.006,yf=-(rs+2*rl)-.006,w=.015,h=.064,c=.7071
 for(const s of both?[1,-1]:[s0]){const p=(a,b,y)=>[c*a*h-s*c*b*w,y,s*c*a*h+c*b*w];k.face([p(-1,-1,yf),p(1,-1,yf),p(1,1,yf),p(-1,1,yf)]);k.face([p(-1,1,yf),p(1,1,yf),p(1,1,yb),p(-1,1,yb)]);k.face([p(-1,-1,yb),p(1,-1,yb),p(1,-1,yf),p(-1,-1,yf)])}}
// Sawn timber: the grain and the joints of the surface run along the longest side, and one board shows no joint.
function log(k,x0,y0,z0,x1,y1,z1,skip=''){
 const lo=[x0,y0,z0],hi=[x1,y1,z1],d=[x1-x0,y1-y0,z1-z0],m=d[0]>=d[1]&&d[0]>=d[2]?0:d[1]>=d[2]?1:2,n=(m+1)%3,q=(m+2)%3,o=k.rand()*9,c=floor(k.rand()*12)*.125+.006,A=min(.113,d[n]),B=min(.113,d[q]),down=skip==='b'
 const P=(i,j,l)=>{const v=[0,0,0];v[m]=i?hi[m]:lo[m];v[n]=j?hi[n]:lo[n];v[q]=l?hi[q]:lo[q];return v},cw=[[0,1],[1,1],[1,0],[0,0]],cc=[[0,0],[1,0],[1,1],[0,1]],back=[[1,0],[0,0],[0,1],[1,1]]
 k.one(()=>{for(const s of [1,0]){if(s||q!==2||!down)k.face((s?cc:cw).map(e=>P(e[0],e[1],s)),{uv:(s?cc:cw).map(e=>[c+e[1]*A,o+e[0]*d[m]])});if(s||n!==2||!down)k.face((s?back:cc).map(e=>P(e[0],s,e[1])),{uv:(s?back:cc).map(e=>[c+e[1]*B,o+e[0]*d[m]])});k.face((s?cc:back).map(e=>P(s,e[0],e[1])),{uv:(s?cc:back).map(e=>[c+e[0]*.02,o+e[1]*.02])})}})
}
const plank=(k,x,y,z,deg,L,w,t=.045)=>k.frame(x,y,z,deg,()=>log(k,0,-w/2,0,L,w/2,t))
function ladder(k,a,b,{w=.36,pal=HONEY,r=.026}={}){const d=unit(a,b),n=[d[1],-d[0]],L=hypot(dist(a,b),b[2]-a[2]),m=floor(L/.31);k.one(()=>{for(const s of [-1,1])cane(k,pal,[a[0]+n[0]*s*w/2,a[1]+n[1]*s*w/2,a[2]],[b[0]+n[0]*s*w/2,b[1]+n[1]*s*w/2,b[2]],r);k.fine(()=>{for(let i=1;i<m;i++){const t=i/m,x=mix(a[0],b[0],t),y=mix(a[1],b[1],t),z=mix(a[2],b[2],t);cane(k,pal,[x-n[0]*(w/2+.05),y-n[1]*(w/2+.05),z],[x+n[0]*(w/2+.05),y+n[1]*(w/2+.05),z],.016,{n:4,bend:0,taper:0})}})})}

// ---- bamboo scaffold along a plan path. rows: distances of the rows of standards from the path. Every pole is a piece of its own.
// above(x,y) gives the top of a roof or deck that already stands in its way: poles begin there and everything lower is left out.
function scaffold(k,path,o){
 const R=k.rand,{rows=[.35,1.05],bay=1,lift=1.7,z0=7.1,top=31,foot,pal=HONEY,r=.039,n=5,seg=1,knots=1,deck=()=>0,closed=false,sides,brace=5,over=.35,strip='#6d5d43',boards='timber',putlog=1,spread=.9,rl=r*.72,len=6.4,ahead=3.2}=o
 const N=path.length,q=closed?N:N-1,rp=rows.map(d=>offset(path,d,closed)),last=rows.length-1,levels=floor((top-z0)/lift+.3),zl=j=>z0+lift*(j+1),uses=s=>!sides||sides.includes(s)
 const roof=o.above||(()=>-99),free=p=>p[2]>roof(p[0],p[1])+.06
 // the longest part of a pole that hangs clear of those roofs
 const rod=(birth,a,b,q,opt)=>{if(o.above){const n=max(12,ceil(hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])/.3)),at=t=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];let s=-1,m=[0,-1];for(let i=0;i<=n+1;i++){const y=i<=n&&free(at(i/n));if(y&&s<0)s=i;if(!y&&s>=0){if(i-1-s>m[1]-m[0])m=[s,i-1];s=-1}}if(m[1]-m[0]<n*.2)return;const e=at(m[1]/n);a=at(m[0]/n);b=e}k.piece({birth},()=>cane(k,pal,a,b,q,opt))}
 const born=o.born||(z=>.015+spread*sat((z-z0-ahead)/(top-z0-ahead+1))),bend=i=>{const a=path[(i+N-1)%N],b=path[i],c=path[(i+1)%N];return (b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0])}
 for(let s=0;s<q;s++){if(!uses(s))continue
  const e=(s+1)%N,A=rp.map(l=>l[s]),B=rp.map(l=>l[e]),d=unit(A[last],B[last]),nx=d[1],ny=-d[0],deg=atan2(d[1],d[0])*DEG,L=dist(A[last],B[last]),m=max(1,round(L/bay)),ends=(!closed&&s===q-1)||!uses(closed?e:s+1)
  const o0=closed||s>0?(bend(s)>0?over:-.02):over,o1=closed||s<q-1?(bend(e)>0?over:-.02):over
  const P=(row,u,out=0,z=0)=>{const t=sat(u/L),x=u<0?u:u>L?u-L:0;return [mix(A[row][0],B[row][0],t)+d[0]*x+nx*out,mix(A[row][1],B[row][1],t)+d[1]*x+ny*out,z]}
  const uu=[...Array(m+1)].map((_,i)=>i===0||i===m?L*i/m:L*(i+(R()-.5)*.22)/m)
  // standards in lapped lengths, a joint never twice at the same height
  for(let row=0;row<=last;row++)for(let i=0;i<=m-(ends&&!o.open?0:1);i++){let z=(foot?foot(...P(row,uu[i])):z0)-.2,c=0,ln=len*(.42+.55*((i*.37+row*.5)%1));z=max(z,roof(...P(row,uu[i]))-.02);while(z<top-.5){const z1=min(top+.15+R()*.95,z+ln),w=(c%2?1:-1)*r*.95,g=r*(.9+R()*.3),a=P(row,uu[i]+w,(R()-.5)*.03,z),b=P(row,uu[i]+w+(R()-.5)*.05,(R()-.5)*.05,z1);k.piece({birth:born(z1)+R()*.008},()=>cane(k,pal,a,b,g,{n,seg}));if(z1>=top)break;z=z1-1-R()*.6;c++;ln=len*(.95+R()*.15)}}
  for(let j=0;j<levels;j++){const z=zl(j),b0=born(z+1.4)+.012;if(foot&&z<foot(...P(last,L/2))+.6)continue
   // ledgers outside the standards; their ends run past the corner by different amounts
   for(let row=0;row<=last;row++){if(row<last&&knots<1&&j%2)continue;let u=-o0*(.5+R()),c=0;const zz=z+(R()-.5)*.07,E=L+o1*(.5+R());while(u<E-.2){const v=E-u<len*1.15?E:u+len*(.8+R()*.25),y=r+rl+.004;rod(b0+R()*.006,P(row,u,y,zz+(c%2)*rl*1.7),P(row,v,y+(R()-.5)*.02,zz+(c%2)*rl*1.7+(R()-.5)*.06),rl*(.9+R()*.25),{n,seg});if(v>=E-.01)break;u=v-.6-R()*.4;c++}}
   // short poles across, one end near the wall
   if(last&&putlog)for(let i=(putlog>1?j%2:0);i<=m-(ends?0:1);i+=putlog){const a=P(0,uu[i]+r*2.3,-rows[0]+.05+R()*.08,z+r+.02),b=P(last,uu[i]+r*2.3,.2+R()*.4,z+r+.02);if(free(P(last,uu[i],0,z)))rod(b0+.008,a,b,rl*.86,{n:4,seg:1})}
   if(knots)k.piece({birth:b0+.012,style:'show'},()=>k.fine(()=>k.use('timber',strip,()=>{for(let i=0;i<=m-(ends?0:1);i++)for(let row=knots>1?0:last;row<=last;row++){const p=P(row,uu[i],0,z);if(free(p))k.frame(p[0],p[1],z+(R()-.5)*.03,deg,()=>knot(k,r,rl,row===last&&knots>1,(i+j)%2?1:-1))}}),.45))
   // working level: boards on the cross poles, or five canes side by side
   const D=deck(j,s);if(o.feet&&last)for(const [c,t,q] of o.feet)if(c===s&&q===j){const l=2.6,u=min(L-l-.02,max(.02,t*L-l/2)),gap=rows[last]-rows[0]-r*2,w=boards==='timber'?.225:.1,c2=max(1,floor((gap+.02)/(w+.012)));k.piece({birth:b0+.02,style:'slide'},()=>{for(let i=0;i<c2;i++){const a=P(0,u,r+(i+.5)*gap/c2,z+r+rl*1.8+.014);if(boards==='timber')k.use('timber',pick(k,FIR),()=>plank(k,a[0],a[1],a[2]+.002*i,deg,l+R()*.2,w));else cane(k,pal,[a[0],a[1],a[2]+.03],[a[0]+d[0]*l,a[1]+d[1]*l,a[2]+.03],.034,{n:4,bend:.002})}})}
   if(D&&last)for(let u=.02;u<L-.4;){const ok=free(P(0,u,0,z))&&free(P(0,min(L,u+3.6),0,z)),v=min(L-.02,u+3.1+R()*1.1),gap=rows[last]-rows[0]-r*2,w=boards==='timber'?.225:.1,c=max(1,floor((gap+.02)/(w+.012)));if(R()<D&&ok&&!(o.feet&&o.feet.some(([c,t,q])=>c===s&&q===j&&t*L>u-1.45&&t*L<v+1.45)))k.piece({birth:b0+.018+R()*.01,style:'slide'},()=>{for(let i=0;i<c;i++){const f=r+(i+.5)*gap/c,a=P(0,u-(i%2)*.12,f,z+r+rl*1.8+.012),l=v-u+.16+R()*.1;if(boards==='timber'){if(R()<.93)k.use('timber',pick(k,FIR),()=>plank(k,a[0],a[1],a[2]+(i%2)*.004,deg+(R()-.5)*.5,l,w*(.92+R()*.12)))}else cane(k,pal,[a[0],a[1],a[2]+.03],[a[0]+d[0]*l,a[1]+d[1]*l,a[2]+.03],.034,{n:4,bend:.002})}});u=v}
   // a rail at hip height on the outer row of each working level when the lifts are high
   if(D&&lift>1.3)rod(b0+.02,P(last,-.1,r+rl,z+1.02),P(last,min(L+.1,len),r+rl,z+1+R()*.08),rl*.9,{n,seg})}
  // ladders from one working level to the next, lashed to the outer row; tubs, baskets and coils of strips lie about on the boards
  if(o.climb)for(const [c,u,j,f=1] of o.climb)if(c===s&&free(P(last,u,0,zl(j)))){const z=zl(j)+r+rl*1.8+.05;k.piece({birth:born(z+5)+.03},()=>ladder(k,P(last,u,.17,z-.1),P(last,u+f*.85,.14,z+lift*2+.95),{pal}))}
  if(o.things)for(let j=1;j<levels-1;j+=2)for(let u=.8+R()*1.6;u<L-.8;u+=1.7+R()*2.6){const q=P(0,u,.2+R()*.3),z=zl(j)+r+rl*1.8+.062,c=R();if(free([q[0],q[1],z-.3]))k.piece({birth:born(z+3)+.05,style:'show'},()=>k.frame(q[0],q[1],z,R()*360,()=>{
   if(c<.32){k.use('timber',pick(k,FIR),()=>k.lathe([[.13,0],[.17,.26],[.155,.26],[.15,.2]],0,0,0,10));k.use('concrete','#b5b1a6',()=>k.lathe([[.152,.19],[0,.215]],0,0,0,8));k.use('rubber','#6a5d49',()=>k.tube([[-.16,0,.25],[-.08,0,.42],[.08,0,.42],[.16,0,.25]],.009,4))}
   else if(c<.6)basket(k,0,0,0,.2+R()*.05,R()<.5?'#b5b1a6':'#b9a47b');else if(c<.74)k.use('stucco','#80574a',()=>{for(let i=0;i<7;i++)k.box(-.24+(i%3)*.12,-.12+(i>4?.05:0),floor(i/3)*.075,-.13+(i%3)*.12,.11,floor(i/3)*.075+.07,'')});
   else if(c<.88)k.use('timber',pick(k,FIR),()=>{log(k,-.3,-.24,0,.3,.24,.03,'');k.use('concrete','#b9b5aa',()=>k.lathe([[.19,.03],[.1,.1],[0,.12]],0,0,0,8))});else k.use('timber','#a08f68',()=>{for(let i=0;i<4;i++)k.lathe([[.15+i*.012,.012*i],[.17+i*.012,.03+.012*i],[.15+i*.012,.045+.012*i]],0,0,0,10)})}))}
  // braces run across the face in both directions
  if(brace)for(let z=(foot?foot(...P(last,L/2)):z0)+.25,c=0;z<top-2.5;z+=brace*.86,c++)for(let u=(c%2)*brace*.5-.1;u<L-1.2;u+=brace*1.55){const h=min(brace*1.12,top-z-.3),w=min(L-u+.15,h*.8);if(w<1)continue;const f=(c+round(u))%2?1:0,y=r+rl*2.6;rod(born(z+h)+.02,P(last,u+(f?w:0),y,z),P(last,u+(f?0:w),y+.03,z+h),r*.92,{n,seg:max(1,seg)})}
 }
}
// Woven mats hung from the ledgers: strips a little under a metre wide, overlapping, bellied between their battens and uneven at the foot.
function matting(k,x,y,z,deg,w,h,colour){const R=k.rand,n=max(2,round(w/.92)),pal=[].concat(colour);k.frame(x,y,z,deg,()=>{for(let s=0;s<n;s++){const a=w*s/n-.05,b=w*(s+1)/n+.05,lo=-R()*.3,hi=h+R()*.1,o=-(s%2)*.016,skew=(R()-.5)*.09,f=R()*6,u0=R()*9,P=(i,j)=>{const u=i/2,v=j/5;return [mix(a,b,u)+skew*v,o-.075*abs(sin(PI*v*2.5+f*.1))*(.6+.4*u)-(j?0:.05*R()),mix(lo,hi,v)+(j?0:(R()-.5)*.1)]},G=[0,1,2].map(i=>[0,1,2,3,4,5].map(j=>P(i,j)));k.use('net',pick(k,pal),()=>k.one(()=>{for(let i=0;i<2;i++)for(let j=0;j<5;j++){const q=[G[i][j],G[i+1][j],G[i+1][j+1],G[i][j+1]],uv=q.map(p=>[p[0]-a+u0,p[2]]),m=v=>[v[0],v[1]+.01,v[2]];k.face(q,{uv});k.face([m(q[1]),m(q[0]),m(q[3]),m(q[2])],{uv:[uv[1],uv[0],uv[3],uv[2]]})}}))}
 for(const v of [.06,.5,.94])k.fine(()=>cane(k,AGED,[-.12,-.105,h*v+(R()-.5)*.08],[w+.12,-.105,h*v+(R()-.5)*.08],.015,{n:4,taper:0}))})}

// ---- stores
// Loose material tipped in a cone: rounded top, slumped foot, smooth shading so that the texture carries the grain.
function heap(k,x,y,z,r,h,mat,colour,{n=20,m=6,sx=1.12}={}){const R=k.rand,A=[...Array(5)].map(()=>[R()*2*PI,(R()-.5)*.16]),lump=a=>1+A.reduce((q,[f,g],i)=>q+g*sin(a*(i+1)+f),0),P=(i,j)=>{const a=i/n*2*PI,t=j/m,q=t<1?r*lump(a)*Math.pow(1-t,.86):0,e=h*(1-Math.pow(1-t,1.35))*(.94+.06*lump(a+1.3));return [x+cos(a)*q*sx,y+sin(a)*q,z-.1+e]},N=(i,j)=>{const a=P(i+1,j),b=P(i-1,j),c=P(i,min(m,j+1)),d=P(i,max(0,j-1)),u=[a[0]-b[0],a[1]-b[1],a[2]-b[2]],v=[c[0]-d[0],c[1]-d[1],c[2]-d[2]],w=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=hypot(...w);return l<1e-6||j===m?[0,0,1]:w.map(e=>e/l)};k.use(mat,colour,()=>k.one(()=>{for(let j=0;j<m;j++)for(let i=0;i<n;i++){const q=j<m-1?[[i,j],[i+1,j],[i+1,j+1],[i,j+1]]:[[i,j],[i+1,j],[i,m]],p=q.map(e=>P(...e));k.face(p,{normals:q.map(e=>N(...e)),uv:p.map(e=>[e[0],e[1]])})}}))}
// Sawn timber or anything else long and square, in layers with bearers under it.
function pile(k,x,y,z,deg,{L=4,w=.2,t=.06,n=5,m=6,mat='timber',pal=FIR,gap=.012,bearers=2}={}){const R=k.rand;k.frame(x,y,z,deg,()=>{for(let i=0;i<bearers;i++)k.use('timber','#7c6a4e',()=>log(k,L*(i+.5)/bearers-.05,-.05,0,L*(i+.5)/bearers+.05,n*(w+gap)+.05,.1,''));for(let j=0;j<m;j++)for(let i=0;i<n;i++){if(j===m-1&&R()<.3)continue;const a=R()*.18-.09;k.use(mat,pick(k,pal),()=>log(k,a,i*(w+gap),.1+j*(t+.006),L+a+R()*.1,i*(w+gap)+w,.1+j*(t+.006)+t,j?'b':''))}})}
function canes(k,x,y,z,deg,{L=6.5,n=9,m=4,r=.043,pal=HONEY}={}){const R=k.rand;k.frame(x,y,z,deg,()=>{for(let j=0;j<m;j++)for(let i=0;i<n-j;i++){const w=(i+j/2)*r*2.05,q=R()*.5-.25;cane(k,pal,[q,w,r+j*r*1.76],[L+q+R()*.4-.2,w+(R()-.5)*.05,r+j*r*1.76],r*(.85+R()*.25),{n:5,bend:.002})}for(const q of [.12,.86])for(const s of [-1,1])k.use('timber','#7c6a4e',()=>pole(k,[L*q,s<0?-.06:n*r*2.05+.02,-.3],[L*q,s<0?-.1:n*r*2.05+.05,m*r*2+.2],.03,{n:5}))})}
function bricks(k,x,y,z,deg,{n=6,d=2,m=9,colour=['#835849','#8c6252','#785044','#946c5c']}={}){const R=k.rand,a=.23,b=.11,h=.071;k.frame(x,y,z,deg,()=>{for(let j=0;j<m;j++)for(let e=0;e<d;e++){if(j===m-1&&R()<.35)continue;for(let i=0;i<n;i++)if(j<m-1||R()<.75)k.use('stucco',pick(k,colour),()=>{const q=(j%2?b*.5:0)+i*(b+.006),y0=e*(a+.012)+(R()-.5)*.012;k.box(q,y0,j*(h+.004),q+b,y0+a,j*(h+.004)+h,j===m-1||j===m-2?'b':'bt')})}})}
function sacks(k,x,y,z,deg,{n=4,d=2,m=4,colour=['#b9ad93','#aea288','#c2b79f']}={}){const R=k.rand;k.frame(x,y,z,deg,()=>{for(let j=0;j<m;j++)for(let e=0;e<d;e++)for(let i=0;i<n-(j>2?1:0);i++){const X=i*.47+(j%2)*.2+(R()-.5)*.04,Y=e*.72+(R()-.5)*.05,z0=j*.145;k.use('cloth',pick(k,colour),()=>k.one(()=>{const c=[[0,.05],[.05,0],[.38,0],[.43,.05],[.43,.62],[.38,.67],[.05,.67],[0,.62]].map(p=>[X+p[0],Y+p[1]]),i0=c.map(p=>[mix(p[0],X+.215,.22),mix(p[1],Y+.335,.12)]);for(let q=0;q<8;q++){const e2=(q+1)%8;k.face([[...i0[q],z0],[...i0[e2],z0],[...c[e2],z0+.07],[...c[q],z0+.07]]);k.face([[...c[q],z0+.07],[...c[e2],z0+.07],[...i0[e2],z0+.145],[...i0[q],z0+.145]])}k.face(i0.map(p=>[...p,z0+.147]))}))}})}
const drum=(k,x,y,z,colour='#7a5a41',h=.86,r=.29)=>k.use('rust',colour,()=>k.lathe([[r,0],[r,h*.32],[r+.012,h*.34],[r,h*.36],[r,h*.64],[r+.012,h*.66],[r,h*.68],[r,h],[r-.02,h],[r-.03,h-.05],[0,h-.05]],x,y,z,12))
function basket(k,x,y,z,r=.26,full='#8f8164'){k.use('net','#a58c5c',()=>k.lathe([[r*.62,0],[r*.9,.14],[r,.24],[r*.95,.25]],x,y,z,10));k.use('ground',full,()=>k.lathe([[r*.93,.2],[r*.5,.29],[0,.32]],x,y,z,10))}
function rods(k,x,y,z,deg,{L=9,n=5,m=2,colour='#6c5446'}={}){const R=k.rand;k.frame(x,y,z,deg,()=>{for(const q of [.18,.5,.82])k.use('timber','#7c6a4e',()=>log(k,L*q-.06,-.1,0,L*q+.06,n*.24+.05,.1,''));for(let j=0;j<m;j++)for(let i=0;i<n-j;i++){const c=[(i+j/2)*.24+.08,.18+j*.17],q=R()*.4;k.use('rust',colour,()=>{for(const [a,b] of [[-.05,-.03],[.05,-.03],[0,.05]])pole(k,[q+R()*.2,c[0]+a,c[1]+b],[q+L+R()*.35,c[0]+a,c[1]+b],.048,{n:5,seg:2,bend:.002,taper:0})})}})}
// ---- huts. A lean-to of bamboo and mats for the thirties and fifties, a steel cabin later.
function matShed(k,x,y,z,deg,w,d,h){k.frame(x,y,z,deg,()=>{for(const [a,b,e] of [[0,0,h],[w/2,0,h],[w,0,h],[0,d,h-.55],[w/2,d,h-.55],[w,d,h-.55]])cane(k,HONEY,[a,b,-.3],[a,b,e+.12],.045);for(const [b,e] of [[0,h],[d,h-.55]])cane(k,HONEY,[-.4,b,e],[w+.4,b,e],.04);for(let i=0;i<=5;i++)cane(k,HONEY,[w*i/5,-.5,h+.19],[w*i/5,d+.5,h-.66],.03);k.use('net','#8d7c58',()=>{const a=[-.5,-.6,h+.22],b=[w+.5,-.6,h+.22],c=[w+.5,d+.6,h-.7],e=[-.5,d+.6,h-.7];k.face([a,b,c,e]);k.face([e,c,b,a].map(p=>[p[0],p[1],p[2]-.03]));for(const [p,q] of [[a,b],[e,c]])k.face([[p[0],p[1],p[2]-.12],[q[0],q[1],q[2]-.12],q,p])});matting(k,0,d+.04,.05,0,w,h-.7,'#96845f');matting(k,-.05,d,.05,-90,d,h-.75,'#8c7a57')})}
function cabin(k,x,y,z,deg,{L=6,colour='#5f7f94',door=1}={}){k.frame(x,y,z,deg,()=>{const w=2.44,h=2.6,n=round(L/.3);k.use('panel',colour,()=>{k.box(0,0,.12,L,w,h,'');k.fine(()=>{for(let i=0;i<n;i++){const a=L*(i+.2)/n,b=L*(i+.75)/n;k.box(a,-.028,.2,b,0,h-.08,'kb');k.box(a,w,.2,b,w+.028,h-.08,'fb')}for(let i=0;i<8;i++)for(const [q,e] of [[-.028,0],[L,L+.028]])k.box(q,w*(i+.2)/8,.2,e,w*(i+.75)/8,h-.08,q<0?'rb':'lb')})})
 k.use('iron','#3c4448',()=>{for(const q of [-.03,w-.06])k.box(-.02,q,0,L+.02,q+.09,.16,'');for(const q of [-.03,L-.07])for(const e of [-.035,w-.06])k.box(q,e,.1,q+.1,e+.095,h+.01,'')})
 for(const a of door?[L*.62]:[L*.18,L*.62]){k.use('alu','#b9bcbb',()=>k.box(a,-.05,1.05,a+1.3,0,2.05,'k'));k.glass(a+.05,1.1,a+1.25,2,{y:-.056,type:'clear'})}
 if(door)k.use('panel','#8d9599',()=>k.box(L*.2,-.05,.2,L*.2+.85,0,2.2,'k'));k.use('panel','#c9c8c0',()=>k.box(L-.95,-.34,1.75,L-.25,0,2.2,'k'))})}
// Painted plywood panels on posts, struts behind.
function hoarding(k,path,z,h,colour,{panel=1.22,base}={}){const R=k.rand;for(let s=0;s<path.length-1;s++){const a=path[s],b=path[s+1],L=dist(a,b),n=max(1,round(L/panel)),deg=atan2(b[1]-a[1],b[0]-a[0])*DEG;for(let i=0;i<n;i++){const p=at2(a,b,i/n),g=base?base(...p):z;k.piece({birth:.1+.8*((i*.37+s*.21)%1)},()=>k.frame(p[0],p[1],g,deg,()=>{const w=L/n;k.use('paint',colour,()=>k.box(.008,0,.06,w-.008,.03,h+(R()-.5)*.02,''));k.use('timber','#8b7857',()=>{k.box(-.04,.03,-.2,.05,.12,h-.05,'f');k.box(0,.03,.4,w,.09,.48,'f');k.box(0,.03,h-.5,w,.09,h-.42,'f')});if(i%2)k.use('timber','#8b7857',()=>pole(k,[0,.1,h*.72],[0,1.3,0],.045,{n:4}))}))}}}
// ---- steelwork of cranes and hoists
const bar=(k,a,b,r)=>k.tube([a,b],r,4)
// Square lattice column: angle chords, a brace and a strut per panel on each face, a ladder inside.
function column(k,w,z0,z1,{step=1.45,r=.075,steps=true,faces=4}={}){const c=[[-w,-w],[w,-w],[w,w],[-w,w]];k.one(()=>{for(const [x,y] of c)k.box(x-r,y-r,z0,x+r,y+r,z1,'');const n=max(1,round((z1-z0)/step));for(let i=0;i<n;i++){const a=mix(z0,z1,i/n),b=mix(z0,z1,(i+1)/n);for(let q=0;q<faces;q++){const p=c[q],e=c[(q+1)%4];bar(k,[...p,a+.02],[...e,a+.02],r*.5);bar(k,(i+q)%2?[...p,a]:[...e,a],(i+q)%2?[...e,b]:[...p,b],r*.45)}}
  if(steps)k.fine(()=>{for(const x of [-.2,.2])k.box(x-.015,w*.55,z0,x+.015,w*.55+.03,z1,'tb');for(let z=z0+.15;z<z1;z+=.3)k.box(-.2,w*.55+.005,z,.2,w*.55+.025,z+.022,'lr')},.45)})}
// Lattice beam along x between square or three-cornered frames; section(t) gives half width, lower and upper height.
function beam(k,x0,x1,n,section,{r=.055,tri=false}={}){const C=t=>{const [w,a,b]=section(t),x=mix(x0,x1,t);return tri?[[x,-w,a],[x,w,a],[x,0,b]]:[[x,-w,a],[x,w,a],[x,w,b],[x,-w,b]]},m=tri?3:4;k.one(()=>{for(let i=0;i<n;i++){const A=C(i/n),B=C((i+1)/n);for(let q=0;q<m;q++){const e=(q+1)%m;bar(k,A[q],B[q],r);bar(k,A[q],A[e],r*.5);bar(k,i%2?A[q]:A[e],i%2?B[e]:B[q],r*.45)}}const E=C(1);for(let q=0;q<m;q++)bar(k,E[q],E[(q+1)%m],r*.6)})}
const railing=(k,pts,h=1.05,c=GREY)=>k.use('steel',c,()=>k.fine(()=>{for(const q of [h*.52,h])k.tube(pts.map(p=>[p[0],p[1],p[2]+q]),.02,4);for(const p of pts)k.box(p[0]-.02,p[1]-.02,p[2],p[0]+.02,p[1]+.02,p[2]+h,'b')}))
function cab(k,x,y,z,colour='#d9d7cd'){k.use('panel',colour,()=>{k.box(x,y,z,x+1.75,y+1.25,z+.75,'');k.box(x,y,z+2.05,x+1.8,y+1.25,z+2.17,'');for(const [a,b] of [[0,0],[1.67,0],[0,1.17],[1.67,1.17]])k.box(x+a,y+b,z+.75,x+a+.08,y+b+.08,z+2.05,'tb');k.box(x,y,z+.75,x+.5,y+.03,z+2.05,'k')});k.glass(x+.5,z+.78,x+1.68,z+2.03,{y:y+.03,type:'clear'});k.frame(x+1.74,y,0,90,()=>k.glass(.06,z+.4,1.19,z+2.03,{type:'clear'}));k.frame(x+1.7,y+1.23,0,180,()=>k.glass(.02,z+.78,1.6,z+2.03,{type:'clear'}));k.use('rubber','#2a2d2f',()=>k.box(x+.5,y+.35,z+.4,x+1,y+.85,z+1.45,''))}
const beacon=(k,x,y,z)=>{k.use('iron','#33393b',()=>k.cylinder(x,y,z,z+.12,.07,.07,6));k.use('lamp','#8c1008',()=>k.cylinder(x,y,z+.12,z+.34,.085,.06,8))}
// Turntable shared by both kinds: slewing ring with its bolts, drum and platform.
function turntable(k,c){k.use('steel','#7b8182',()=>{k.cylinder(0,0,-.35,0,1.22,1.22,20);k.cylinder(0,0,0,.18,1.05,1.05,20)});k.use('paint',c,()=>k.cylinder(0,0,.18,.62,1.14,1.06,20));k.fine(()=>k.use('iron','#4a5052',()=>{for(let i=0;i<20;i++){const a=i/20*2*PI;k.box(cos(a)*1.14-.03,sin(a)*1.14-.03,0,cos(a)*1.14+.03,sin(a)*1.14+.03,.07)}}))}
// Flat-topped crane of 2006, drawn about its slewing axis with the jib along +x: no tower head and no ties. The large one has lengths of
// two colours in its jib; the counterweight hangs at the very end of the counter-jib (photographs of June and December 2006).
const SADDLE=2.6,PLAIN='#d6d5cf'
function flatTop(k,c,{jib,back,white}){
 const n=round(jib/7.5),w=(jib-1)/n
 k.piece({birth:.02},()=>{turntable(k,c);k.use('paint',c,()=>{column(k,.86,.6,2.45,{step:.92,r:.09,steps:false});k.box(-1.05,-.98,2.4,1.05,.98,2.64,'')})})
 k.piece({birth:.14},()=>{cab(k,.6,-2.55,.25,'#dcd9cf');k.use('steel','#868c8d',()=>k.box(-1.5,-2.7,.11,2.5,-.9,.23,''));railing(k,[[-1.45,-2.65,.23],[.4,-2.65,.23]])})
 k.piece({birth:.2},()=>{k.use('paint',c,()=>k.frame(0,0,SADDLE,0,()=>beam(k,-back,1,ceil(back/1.7),()=>[.66,.02,.98],{r:.06})));k.use('steel','#868c8d',()=>k.box(-back,-1.15,SADDLE-.06,-1.2,1.15,SADDLE-.02,''));for(const s of [-1.1,1.1])railing(k,[-back,-back*.66,-back*.33,-1.2].map(x=>[x,s,SADDLE-.02]))})
 k.piece({birth:.26},()=>{k.use('iron','#4e5658',()=>{k.box(3.2-back,-.5,SADDLE+1,4.8-back,.5,SADDLE+1.75,'');k.tube([[5.6-back,-.5,SADDLE+1.4],[5.6-back,.5,SADDLE+1.4]],.36,12)});k.use('panel','#c9c6ba',()=>k.box(-3.6,-.45,SADDLE+1,-2.2,.45,SADDLE+2.3,''))})
 for(let i=0;i<n;i++)k.piece({birth:.3+.36*i/n},()=>k.use('paint',white&&i%2?PLAIN:c,()=>k.frame(0,0,SADDLE,0,()=>beam(k,1+i*w,1+(i+1)*w,5,t=>[.62,0,mix(1.95,.8,(i+t)/n)],{r:.064-.02*i/n,tri:true}))))
 for(let i=0;i<4;i++)k.piece({birth:.7+i*.03},()=>k.use('concrete',i%2?'#96938a':'#a29e94',()=>k.box(.1-back+i*.5,-1.02,SADDLE-2.45,.54-back+i*.5,1.02,SADDLE-.08,'')))
 k.piece({birth:.86},()=>{beacon(k,0,0,SADDLE+2);beacon(k,jib-.4,0,SADDLE+.82);beacon(k,.1-back,0,SADDLE+1);k.use('steel','#7f8587',()=>k.tube([[jib-.2,-.4,SADDLE+.1],[jib-.2,.4,SADDLE+.1]],.2,10))})
}
// Light derrick on the finished roof: a turning post with struts, a thin jib set nearly upright, one rope over its tip.
function derrickJib(k,L,lean,c){
 k.piece({birth:.02},()=>{k.use('steel','#6d5a48',()=>{k.box(-1.9,-.14,.02,1.9,.14,.3,'');k.box(-.14,-1.9,.02,.14,1.9,.3,'')});k.use('concrete','#97938a',()=>{for(const [x,y] of [[-1.6,0],[0,-1.6],[0,1.6]])k.box(x-.45,y-.45,.3,x+.45,y+.45,1,'')})})
 k.piece({birth:.2},()=>k.use('paint',c,()=>{column(k,.3,.3,3.6,{step:.8,r:.05,steps:false});for(const y of [-.5,.5])bar(k,[-1.5,y*2,.34],[-.2,y*.4,3.6],.05)}))
 const d=[sin(lean),0,cos(lean)],q=[cos(lean),0,-sin(lean)],C=(t,e,f)=>{const w=.24*min(1,t*9+.25,(1-t)*9+.3);return [.35+d[0]*L*t+q[0]*w*e,w*f,1.1+d[2]*L*t+q[2]*w*e]},n=round(L/1.1)
 for(let i=0;i<4;i++)k.piece({birth:.35+.12*i},()=>k.use('paint',c,()=>k.one(()=>{const a=round(n*i/4),b=round(n*(i+1)/4),F=[[-1,-1],[1,-1],[1,1],[-1,1]];for(let j=a;j<b;j++)for(let e=0;e<4;e++){const p=F[e],r=F[(e+1)%4];bar(k,C(j/n,...p),C((j+1)/n,...p),.034);bar(k,C(j/n,...(j%2?p:r)),C((j+1)/n,...(j%2?r:p)),.017)}})))
 k.piece({birth:.88},()=>{const t=C(1,0,0);k.use('steel','#5a6163',()=>{bar(k,[-.2,0,3.6],[t[0]-.1,0,t[2]-.2],.014);k.tube([[t[0],-.12,t[2]],[t[0],.12,t[2]]],.16,8);for(const y of [-.05,.05])bar(k,[t[0]+.12,y,t[2]],[t[0]+.12,y,2.6],.011)});k.use('iron','#454c4e',()=>k.box(t[0]-.02,-.1,2.05,t[0]+.26,.1,2.6,''));beacon(k,t[0]-.05,0,t[2]+.1)})
}
// Hook block hanging from the end of its ropes at the origin.
function hookBlock(k,c=YEL,s=1){k.piece({birth:.1},()=>{k.use('paint',c,()=>{k.box(-.32*s,-.24*s,-.9*s,.32*s,-.17*s,-.05,'');k.box(-.32*s,.17*s,-.9*s,.32*s,.24*s,-.05,'')});k.use('iron','#454c4e',()=>{k.tube([[0,-.17*s,-.42*s],[0,.17*s,-.42*s]],.3*s,10);k.box(-.09*s,-.09*s,-1.25*s,.09*s,.09*s,-.86*s,'')});k.use('steel','#5a6163',()=>{const p=[];for(let i=0;i<=9;i++){const a=(-.45+i/9*1.35)*PI;p.push([cos(a)*.17*s+.02,0,-1.45*s+sin(a)*-.17*s])}k.tube(p,.045*s,5)})})}
// ---- things on the hook, hung from the origin by slings
function beamLoad(k){k.piece({birth:.1},()=>{k.use('steel',RED,()=>{k.box(-4.4,-.14,-4.02,4.4,.14,-3.99,'');k.box(-4.4,-.012,-4.5,4.4,.012,-4.02,'');k.box(-4.4,-.14,-4.53,4.4,.14,-4.5,'')});k.use('steel','#54595b',()=>{for(const s of [-1,1])bar(k,[0,0,-1.6],[s*2.6,0,-3.98],.014)});k.use('cloth','#b9932f',()=>{for(const s of [-2.6,2.6])k.box(s-.05,-.16,-4.55,s+.05,.16,-3.97,'')});k.use('cloth','#c7c2b2',()=>bar(k,[4.3,0,-4.5],[4.6,.1,-9.5],.01))})}
function glassLoad(k){k.piece({birth:.1},()=>{k.use('iron','#54606a',()=>{k.box(-.75,-.07,-3.1,.75,.07,-2.95,'');for(const s of [-.7,.62])k.box(s,-.05,-6.65,s+.08,.02,-2.95,'')});k.use('steel','#54595b',()=>{for(const s of [-.7,.7])bar(k,[0,0,-1.6],[s,0,-2.95],.012)});k.use('alu','#aab4b2',()=>{for(const q of [-6.6,-4.9,-3.16])k.box(-.68,-.1,q,.68,-.04,q+.06,'');for(const q of [-.68,.62])k.box(q,-.1,-6.6,q+.06,-.04,-3.1,'')});k.glass(-.62,-6.54,.62,-4.9,{y:-.075,type:'curtain'});k.glass(-.62,-4.84,.62,-3.16,{y:-.075,type:'curtain'})})}
function skipLoad(k){k.piece({birth:.1},()=>{k.use('paint','#a08a4c',()=>{k.lathe([[.2,-4.3],[.22,-4.1],[.8,-3.1],[.8,-2.3],[.76,-2.3]],0,0,0,12);k.lathe([[.76,-2.32],[0,-2.6]],0,0,0,12)});k.use('iron','#565e60',()=>{for(let i=0;i<4;i++){const a=(i+.5)*PI/2;k.tube([[cos(a)*.82,sin(a)*.82,-2.3],[cos(a)*.6,sin(a)*.6,-4.45]],.03,4)}for(const s of [-.75,.75])bar(k,[s,0,-2.3],[0,0,-1.5],.02)})})}
// ---- 1928: stores for the private wards, laid out on the wards' own grid (the poles round them belong to that building)
const WARDS=(u,v)=>garden(v,-u) // u metres back along the left side of the main house, v from that side: the yard lies between it and the wall of the drive
function wardYard(k,G){
 const at=(u,v)=>{const [x,y]=WARDS(u,v);return [x,y,G(x,y)]},put=(b,u,v,fn)=>k.piece({birth:b},()=>fn(...at(u,v))),q=136.6,wall=q+17.6 // back along the house, back along the wall
 put(.05,4,-1.83,(x,y,z)=>pile(k,x,y,z,wall,{L:4.4,w:.16,t:.12,n:5,m:4}));put(.12,8.6,-3.3,(x,y,z)=>pile(k,x,y,z,wall,{L:3.6,w:.21,t:.035,n:4,m:8}))
 for(const [i,[u,v,n,d,m]] of [[19.8,-7.3,8,3,11],[21,-7.4,7,3,10],[22.2,-7.25,8,3,8],[15.4,-6.1,6,2,6]].entries())put(.15+i*.05,u,v,(x,y,z)=>bricks(k,x,y,z,q+i*2,{n,d,m}))
 put(.1,10.6,-1.65,(x,y,z)=>heap(k,x,y,z,.95,.64,'stucco','#b09c76',{n:24}));put(.2,21.6,-2.4,(x,y,z)=>heap(k,x,y,z,1,.62,'ground','#d6d0c0'));put(.3,2.5,-.4,(x,y,z)=>canes(k,x,y,z,q,{L:6,n:6,m:3}))
 for(const [i,[u,v]] of [[11.6,-2.75],[8.7,-1.9],[13,-2.8],[20.9,-6.4]].entries())put(.4+i*.03,u,v,(x,y,z)=>basket(k,x,y,z,.26,i%2?'#b7a37c':'#cfc8b6'))
 put(.42,20.3,-5,(x,y,z)=>k.frame(x,y,z,q,()=>k.use('timber','#84714f',()=>{for(const e of [0,1.9]){bar(k,[e-.3,-.25,0],[e,0,.78],.035);bar(k,[e+.3,-.25,0],[e,0,.78],.035);bar(k,[e-.3,.25,0],[e,0,.78],.035);bar(k,[e+.3,.25,0],[e,0,.78],.035)}log(k,-.5,-.09,.78,2.5,.09,.93,'')})))
 put(.5,13.2,-.8,(x,y,z)=>k.frame(x,y,z,q+90,()=>{k.use('timber','#7f6c4d',()=>{log(k,0,0,0,1.7,.04,.32,'');log(k,0,1.06,0,1.7,1.1,.32,'');log(k,0,.04,0,.04,1.06,.32,'');log(k,1.66,.04,0,1.7,1.06,.32,'')});k.use('stucco','#dcd7ca',()=>k.box(.04,.04,0,1.66,1.06,.2))}))
}
// ---- 1931-32: Central Block
const RAMP={s:[13.86,-27.3],d:unit([6.3,-13],[13.86,-27.3]),at(u,o){const {s,d}=RAMP;return [s[0]-d[0]*u+d[1]*o,s[1]-d[1]*u-d[0]*o]}} // u runs north from the garden corner, o out from the balconies
const RUN=11,LANE=[1.78,2.82],STOREY=[7.55,10.62,14.04,17.46]
function gangway(k,G){ // the way up for everything that was carried: three flights in two lanes outside the scaffold
 const at=(u,o,z)=>[...RAMP.at(u,o),z],R=k.rand,b=z=>.05+.85*sat((z-7)/11)
 for(let i=0;i<=6;i++){const u=i*RUN/5-.03-(i===6?.9:0);for(const [o,t] of [[2.3,18.6],[3.34,15.3]]){const [x,y]=RAMP.at(u,o),g=G(x,y);k.piece({birth:b(12)},()=>cane(k,HONEY,at(u,o,g-.2),at(u+.03,o,g+6.3),.048,{seg:2}));k.piece({birth:b(16)},()=>cane(k,HONEY,at(u+.09,o,g+5.1),at(u+.06,o,t+R()*.7),.044,{seg:2}))}}
 for(const o of [2.3,3.34]){const [x,y]=RAMP.at(-1.3,o),g=G(x,y);k.piece({birth:b(14)},()=>cane(k,HONEY,at(-1.3,o,g-.2),at(-1.3,o,g+6.4),.045));k.piece({birth:b(16)},()=>cane(k,HONEY,at(-1.22,o,g+5.3),at(-1.24,o,15.3),.042))}
 const tread=(u0,z0,u1,z1,q,t)=>k.use('timber',pick(k,FIR),()=>k.one(()=>{const p=at(u0,q,z0),e=at(u0,q+.2,z0),h=at(u1,q+.2,z1),g=at(u1,q,z1),lift=v=>[v[0],v[1],v[2]+t],c=floor(R()*12)*.125+.006,o=R()*9,l=o+u1-u0,uv=[[c,o],[c,l],[c+.113,l],[c+.113,o]],edge=[[c,o],[c,l],[c+.04,l],[c+.04,o]],tip=[[c,o],[c+.1,o],[c+.1,o+.03],[c,o+.03]];k.face([p,g,h,e].map(lift),{uv});k.face([e,h,g,p],{uv:[uv[3],uv[2],uv[1],uv[0]]});for(const [m,n,w] of [[p,g,edge],[h,e,edge],[e,p,tip],[g,h,tip]])k.face([m,n,lift(n),lift(m)],{uv:w})}))
 {const z=G(...RAMP.at(-1.25,LANE[0]));for(let c=0;c<4;c++)k.piece({birth:.07,style:'slide'},()=>tread(-1.25,z+.005,.05,STOREY[0]-.02,LANE[0]-.42+c*.215,.035+(c%2)*.004))} // apron from the ground to the first flight
 [[0,STOREY[0],STOREY[1],1],[1,STOREY[1],STOREY[2],-1],[0,STOREY[2],STOREY[3],1]].forEach(([lane,z0,z1,s],f)=>{
  const o=LANE[lane],Z=u=>s>0?mix(z0,z1,u/RUN):mix(z1,z0,u/RUN),a0=o-.44,a1=o+.44
  for(let i=0;i<=5;i++){const u=i*RUN/5;k.piece({birth:b(Z(u))+.02},()=>{cane(k,HONEY,at(u,lane?2.1:1.0,Z(u)-.13),at(u,lane?3.6:2.55,Z(u)-.13),.034);k.fine(()=>k.use('timber','#6d5d43',()=>{for(const q of lane?[2.3,3.34]:[2.3])k.frame(...RAMP.at(u,q),Z(u)-.13,atan2(-RAMP.d[1],-RAMP.d[0])*DEG+90,()=>knot(k,.048,.034,1))}))})}
  for(const q of [a0+.06,o,a1-.06])k.piece({birth:b((z0+z1)/2)+.03},()=>cane(k,HONEY,at(-.15,q,Z(-.15)-.06),at(RUN+.15,q,Z(RUN+.15)-.06),.04,{seg:2,bend:.002}))
  for(let i=0;i<3;i++)for(let c=0;c<4;c++){const u0=i*RUN/3-.06,u1=(i+1)*RUN/3+.06;k.piece({birth:b(Z((i+.5)*RUN/3))+.05,style:'slide'},()=>tread(u0,Z(u0)-.015,u1,Z(u1)-.015,a0+.02+c*.215,.035+(c%2)*.004))}
  k.piece({birth:b((z0+z1)/2)+.07},()=>k.fine(()=>k.use('timber','#8a7650',()=>{for(let u=.3;u<RUN;u+=.42)k.tube([at(u,a0,Z(u)+.035),at(u,a1,Z(u)+.035)],.016,3)})))
  for(const h of [.95])k.piece({birth:b((z0+z1)/2)+.08},()=>cane(k,HONEY,at(-.3,lane?3.34-.09:2.3-.09,Z(-.3)+h),at(RUN+.3,lane?3.25:2.21,Z(RUN+.3)+h),.03,{seg:2}))
 })
 const deck=(u0,u1,o0,o1,z)=>{for(let i=0;i<5;i++)k.piece({birth:b(z)+.06+i*.003,style:'slide'},()=>k.use('timber',pick(k,FIR),()=>{const w=(u1-u0)/5,u=u0+i*w,p=RAMP.at(u+w/2,o0);k.frame(p[0],p[1],z-.02+(i%2)*.004,atan2(-RAMP.d[0],RAMP.d[1])*DEG,()=>log(k,0,-w*.46,0,o1-o0,w*.46,.045,''))}));for(const o of [o0+.15,o1-.15])k.piece({birth:b(z)+.04},()=>cane(k,HONEY,at(u0-.15,o,z-.07),at(u1+.15,o,z-.07),.038));for(const u of [u0,u1])k.piece({birth:b(z)+.03},()=>cane(k,HONEY,at(u,1,z-.14),at(u,o1+.2,z-.14),.036))}
 deck(RUN+.06,RUN+1.35,1.25,3.3,STOREY[1]);deck(-1.4,-.06,1.25,3.3,STOREY[2]);deck(RUN+.06,RUN+1.35,1.25,2.35,STOREY[3])
}
const DERRICK=[20.6,-42.1]
function derrick(k,G){ // a guyed pole of two spliced firs with its crab winch
 const [x,y]=DERRICK,g=G(x,y);k.piece({birth:.02},()=>k.use('timber','#7d6a4b',()=>{log(k,x-1.1,y-.16,g-.05,x+1.1,y+.16,g+.24,'');log(k,x-.16,y-1.1,g+.02,x+.16,y+1.1,g+.3,'')}))
 k.piece({birth:.08},()=>k.use('timber','#8b7653',()=>pole(k,[x,y,g+.2],[x+.03,y,g+9.4],.17,{n:8,seg:2,bend:.001})));k.piece({birth:.16},()=>k.use('timber','#917c58',()=>pole(k,[x+.1,y+.02,g+7.6],[x+.02,y,g+16.4],.14,{n:8,seg:2,bend:.001})))
 k.piece({birth:.18},()=>k.use('rubber','#5d5140',()=>{for(const z of [7.9,8.5,9.1])k.cylinder(x+.05,y+.01,g+z,g+z+.16,.27,.27,10)}))
 k.piece({birth:.24},()=>k.use('iron','#3f4344',()=>{k.cylinder(x,y,g+16.2,g+16.5,.2,.2,8);k.tube([[x,y-.12,g+15.8],[x,y+.12,g+15.8]],.2,10)}))
 for(const [a,b,c] of [[34.6,-39.6,g],[14.4,-45.6,g+.2],[25.6,-46.5,g],[14.6,-38.6,g+.1]])k.piece({birth:.3},()=>{k.use('rubber','#6a5d49',()=>k.tube([[x,y,g+16.2],[mix(x,a,.5),mix(y,b,.5),mix(g+16.2,c,.5)-.25],[a,b,c]],.016,4));k.use('timber','#7c6a4e',()=>pole(k,[a-.12,b,c-.3],[a+.16,b,c+.5],.05,{n:5}))})
 k.piece({birth:.36},()=>k.frame(x+2.6,y-2.9,g,132,()=>{k.use('timber','#6f5d42',()=>{for(const s of [-.55,.47]){log(k,-.75,s,0,.75,s+.12,.16,'');bar(k,[-.6,s+.06,.16],[0,s+.06,1.02],.06);bar(k,[.6,s+.06,.16],[0,s+.06,1.02],.06)}for(const q of [-.7,.6])log(k,q,-.7,.02,q+.12,.7,.14,'')});k.use('rubber','#7a6b52',()=>k.tube([[0,-.4,.98],[0,.4,.98]],.17,12));k.use('iron','#3a3e40',()=>{k.tube([[0,-.95,.98],[0,.95,.98]],.028,6);for(const s of [-1,1]){k.tube([[0,s*.92,.98],[s*.2,s*.92,.62]],.024,5);k.tube([[s*.2,s*.92,.62],[s*.2,s*1.26,.62]],.02,5)}k.frame(0,.5,.98,0,()=>{for(let i=0;i<14;i++){const a=i/14*2*PI,e=(i+1)/14*2*PI;k.face([[0,-.03,0],[cos(a)*.36,-.03,sin(a)*.36],[cos(e)*.36,-.03,sin(e)*.36]]);k.face([[0,.03,0],[cos(e)*.36,.03,sin(e)*.36],[cos(a)*.36,.03,sin(a)*.36]]);k.face([[cos(a)*.36,-.03,sin(a)*.36],[cos(a)*.36,.03,sin(a)*.36],[cos(e)*.36,.03,sin(e)*.36],[cos(e)*.36,-.03,sin(e)*.36]])}})});k.use('rubber','#6a5d49',()=>k.tube([[.1,.1,1.13],[3.75,-.05,.5]],.014,4))}))
}
function centralYard(k,G){
 const put=(b,x,y,fn)=>k.piece({birth:b},()=>fn(x,y,G(x,y)))
 put(.05,16.9,-42.4,(x,y,z)=>heap(k,x,y,z,1.9,1.15,'stucco','#b09c76',{n:32,m:7}));put(.1,28.2,-37.4,(x,y,z)=>heap(k,x,y,z,1.7,1.05,'gravel','#a5a199',{n:26,m:6}));put(.14,31.4,-40.7,(x,y,z)=>heap(k,x,y,z,1.5,.9,'gravel','#979389',{n:24,m:6}))
 put(.2,17.6,-39.9,(x,y,z)=>{k.use('timber','#7c6b4e',()=>{for(let i=0;i<9;i++)log(k,x+i*.3,y-1,z,x+i*.3+.29,y+1,z+.06,'')});heap(k,x+1.2,y,z+.1,.85,.3,'concrete','#8b8880')})
 k.piece({birth:.16},()=>matShed(k,30.6,-37.2,G(32,-36),4,4.6,2.8,2.6));put(.24,31,-36.1,(x,y,z)=>sacks(k,x,y,z,3,{n:7,d:2,m:6}))
 k.piece({birth:.3},()=>canes(k,28.4,-31.8,G(28.6,-29),86,{L:7,n:12,m:5}));put(.34,31.2,-31.2,(x,y,z)=>pile(k,x,y,z,84,{L:4.8,w:.2,t:.05,n:6,m:9}));put(.38,34.2,-30.6,(x,y,z)=>pile(k,x,y,z,90,{L:4,w:.28,t:.1,n:4,m:5}));put(.4,37.2,-31.4,(x,y,z)=>rods(k,x,y,z,92,{L:9,n:4,m:2}));put(.3,32.2,-33.3,(x,y,z)=>bricks(k,x,y,z,4,{n:11,d:3,m:12}))
 for(const [i,[x,y]] of [[19.3,-38.7],[20.1,-38.5],[33.6,-39.4]].entries())put(.42+i*.02,x,y,(x,y,z)=>drum(k,x,y,z,i%2?'#6b4f3c':'#5a5d58'));for(const [i,[x,y]] of [[18.8,-42.8],[19.2,-41.7],[23,-40.2],[23.3,-39],[21.2,-39.6],[27,-39]].entries())put(.46+i*.02,x,y,(x,y,z)=>basket(k,x,y,z,.27,i<2?'#b9a47b':i<5?'#918d84':'#a5a199'))
}
// ---- 1957: the light single scaffold at the gable, pole for pole from the photograph of that spring
const GX=[17.79,18.75,19.91,21,22.15,23.25,24.28,24.56],GTOP=[31.4,30.5,32.1,32.3,31,31.7,29.6,32.8],GZ=[9.71,10.9,11.64,12.37,13.07,13.78,14.52,15.19,15.88,16.57,17.21,17.95,18.63,19.36,20.05,20.74,21.47,22.16,22.86,23.56,24.26,24.95,25.66,26.29,27.04,27.72,28.39,29.14,29.95],GY=-36.3
function gable(k,G){
 const R=k.rand,b=z=>.02+.86*sat((z-7)/26),P=(x,z,o=0)=>[x,GY-o,z],stick=(x0,z0,x1,z1,r,o=.12,s=2)=>k.piece({birth:b(max(z0,z1))+.05},()=>cane(k,AGED,P(x0,z0,o),P(x1,z1,o+.04),r,{seg:s}))
 GX.forEach((x,i)=>{let z=7.05,c=0;while(z<GTOP[i]-.4){const e=min(GTOP[i],z+5.6+R()*1.6);k.piece({birth:b(e-3)},()=>cane(k,AGED,P(x+(c%2)*.075,z,(R()-.5)*.03),P(x+(c%2)*.075+(R()-.5)*.06,e,(R()-.5)*.03),.036+(i>5?.008:0),{seg:2,bend:.004}));if(e>=GTOP[i])break;z=e-1.1-R()*.5;c++}})
 GZ.forEach((z,i)=>{const l=i>26?17.5+R()*.4:15.8+R()*1.5,e=i===28?22.4:i===27?24:24.65+R()*.45,m=19.6+R()*2.2;k.piece({birth:b(z)+.03},()=>cane(k,AGED,P(l,z+(R()-.5)*.05,.075),P(m+.6,z+(R()-.5)*.05,.08),.026,{seg:2,bend:.003}));k.piece({birth:b(z)+.035},()=>cane(k,AGED,P(m-.3,z+.055,.075),P(e,z+(R()-.5)*.08,.08),.026,{seg:2,bend:.003}));k.piece({birth:b(z)+.04,style:'show'},()=>k.fine(()=>k.use('timber','#5e523f',()=>{for(const x of GX)k.frame(x,GY,z,0,()=>knot(k,.036,.026,0,R()<.5?1:-1))})))})
 stick(16.46,10.18,24.07,10.29,.05);stick(17.55,23.85,22.2,18.3,.05,.16);stick(21.3,19.3,24.45,15.65,.058,.2);stick(18.09,19.96,21.9,24.2,.04,.2);stick(21.3,23.55,24.64,27.29,.038,.22);stick(18.2,24.1,22.6,29,.04,.24);stick(18.64,9.17,22.3,13.8,.056,.2);stick(21.5,12.8,24.58,16.65,.046,.24);stick(21.54,14.55,22.12,15.24,.04,.1,1);stick(16.24,31.21,23.43,31.36,.04,.12);stick(17.24,30.54,19.28,32.04,.036,.18,1)
 for(const [x,z0,z1] of [[24.02,7.1,14.2],[24.12,7.1,20.6],[24.42,7.1,12.8],[24.7,7.1,17.4],[24.66,15.8,23.9]])k.piece({birth:b(z0+2)},()=>cane(k,AGED,P(x,z0,.1+R()*.12),P(x+(R()-.5)*.1,z1,.1+R()*.1),.044,{seg:2}))
 for(let i=0;i<9;i++)k.piece({birth:b(6+i*3)+.06},()=>cane(k,AGED,P(GX[(i*3)%7]+.05,GZ[i*3]+.03,-.72),P(GX[(i*3)%7]+.05,GZ[i*3]+.03,.35),.024,{n:4}))
 k.piece({birth:.6},()=>k.use('timber','#8a7857',()=>{log(k,20.6,GY-.2,20.13,22,GY+.12,20.17,'')}));k.piece({birth:.5},()=>k.use('timber','#7c6b4d',()=>log(k,18.7,GY-.2,16.62,20.3,GY+.1,16.66,'')))
 // boards on trestles along the foot, with a rail, in front of the flower pots
 const y=-37.75;k.piece({birth:.03},()=>k.use('timber','#8e7d5f',()=>{for(const x of [15.4,18.4,21.4,24.4,26.9])for(const e of [y,y+.85])log(k,x-.05,e-.05,6.9,x+.05,e+.05,e===y?9.02:8.1,'');for(let i=0;i<4;i++)log(k,14.6+i*.05,y+i*.22,8.1,27.4-i*.09,y+.2+i*.22,8.145,'')}))
 k.piece({birth:.05},()=>k.use('timber','#9b8a69',()=>{log(k,14.4,y-.09,8.78,21.9,y-.05,8.98,'');log(k,22.1,y-.09,8.72,27.6,y-.05,8.86,'');log(k,14.4,y-.09,8.16,21.7,y-.05,8.42,'');log(k,21.5,y-.09,8.1,27.5,y-.05,8.3,'')}))
}
// ---- roofs and decks that carry a scaffold: height over a point, or far up where no pole may go at all
const NONE=-99,NEVER=999
const inPorch=(x,y)=>x>45.7&&x<54.2&&y<-39.5&&y>-44.3
// the low annex and the passage behind the South Wing
const lowRoofs=(x,y)=>y>-20.6&&y<-15.4&&x>25&&x<37.6?17.05:y>-14.4&&x<46.6?16.75:NONE
// the long ledges on the end wall of the North Wing and the flank of the stair tower beside its front
const ledges=(x,y)=>x<54.56&&y>-40.5||x>75.9&&x<77.5&&y>-31.45&&y<-22.75?NEVER:NONE
// ---- 1955-56 and 1967: the wings along the road
const WEST=[[24.2,-36.8],[24.2,-39.2],[46.35,-39.2],[46.35,-40.4],[54.45,-40.4],[54.45,-11.65],[47.35,-11.65],[47.35,-18.95],[28.5,-18.95],[24.1,-23.1]],NORTH=[[54.55,-39.7],[75.95,-39.7],[75.95,-18.8],[58.1,-18.8],[58.1,-11.7],[54.55,-11.7]]
function mixer(k,x,y,z,deg){k.frame(x,y,z,deg,()=>{k.use('iron','#4f5a50',()=>{k.box(-.9,-.5,.42,.9,-.4,.54,'');k.box(-.9,.4,.42,.9,.5,.54,'');k.box(-.9,-.4,.42,-.78,.4,.54,'');bar(k,[-.2,-.45,.5],[-.05,-.62,1.25],.05);bar(k,[-.2,.45,.5],[-.05,.62,1.25],.05);k.box(.35,-.36,.54,.95,.36,1.05,'')});k.use('paint','#6f7f52',()=>k.lathe([[.3,.62],[.6,.95],[.6,1.35],[.36,1.72],[.33,1.72],[.3,1.3]],-.1,0,0,14));k.use('rubber','#2b2c2d',()=>{for(const [a,b] of [[-.7,-.62],[-.7,.62],[.7,-.62],[.7,.62]])k.frame(a,b,.34,0,()=>k.tube([[0,-.07,0],[0,.07,0]],.33,12))})})}
function southYard(k,G,north){const put=(b,x,y,fn)=>k.piece({birth:b},()=>fn(x,y,G(x,y))),o=north?30:0
 put(.05,29+o,-44.6,(x,y,z)=>heap(k,x,y,z,1.7,1,'stucco','#b09c76',{n:28}));put(.1,33+o,-44.8,(x,y,z)=>heap(k,x,y,z,1.8,1.05,'gravel','#9d9a92'));put(.2,30.9+o,-43.1,(x,y,z)=>mixer(k,x,y,z,20));put(.26,36.2+o,-45.8,(x,y,z)=>sacks(k,x,y,z,2,{n:6,d:2,m:5}));put(.3,39.6+o*.95,-45.4,(x,y,z)=>pile(k,x,y,z,3,{L:4.6,n:6,m:8}))
 if(!north){put(.34,45.4,-45.6,(x,y,z)=>bricks(k,x,y,z,2,{n:14,d:3,m:12}));put(.36,48.3,-46.1,(x,y,z)=>canes(k,x,y,z,-3,{L:6.6,n:10,m:4,pal:AGED}));k.piece({birth:.16},()=>matShed(k,57.2,-41.6,G(59,-40),2,4.4,2.8,2.6));put(.4,58.4,-46,(x,y,z)=>rods(k,x,y,z,4,{L:9,n:5,m:2}))}else put(.36,57.4,-46.2,(x,y,z)=>rods(k,x,y,z,3,{L:8.6,n:5,m:2}))
 for(const [i,x] of [35.2,34.6,31.9,44.4].entries())put(.42+i*.02,x+o*.95,-43.4-(i%2)*.6,(x,y,z)=>i<3?drum(k,x,y,z,i%2?'#6b4f3c':'#5d6a63'):basket(k,x,y,z))}
// ---- nets and catch-fans of the later sites
// Sheets of fine netting laced to the outer poles: gathered at every seam, bellied between. The texture runs in seams across and metres of height.
function sheeting(kn,path,z0,z1,{bay=1.8,belly=.13,keep=()=>1,colour='#5f9a72',born,m=3,row=3.5}={}){const R=kn.rand;let c=0;for(let s=0;s<path.length-1;s++){const a=path[s],b=path[s+1],L=dist(a,b),n=max(1,round(L/bay)),d=unit(a,b),nx=d[1],ny=-d[0];for(let i=0;i<n;i++,c++)for(let j=0;j*row<z1-z0-.2;j++){const lo=z0+j*row,hi=min(z1,lo+row);if(!keep(c,j,lo,a[0]+(b[0]-a[0])*(i+.5)/n,a[1]+(b[1]-a[1])*(i+.5)/n))continue;const w=L/n,g=belly*(.6+R()*.8)*min(1,w/1.2),f=R()*6,O=(u,v)=>g*Math.pow(sin(PI*u)+1e-6,.7)*(.55+.45*sin(PI*v))+.022*sin(u*9+v*4+f),q=(u,v)=>{const o=O(u,v),e=.02,gu=(O(min(1,u+e),v)-O(max(0,u-e),v))/(w*2*e),gv=(O(u,min(1,v+e))-O(u,max(0,v-e)))/((hi-lo)*2*e),t=(i+u)/n,l=hypot(1,gu,gv);return [[mix(a[0],b[0],t)+nx*o,mix(a[1],b[1],t)+ny*o,mix(lo,hi,v)],[(nx-d[0]*gu)/l,(ny-d[1]*gu)/l,-gv/l],[(c+u)*1.8,mix(lo,hi,v)]]}
  kn.piece({birth:born(lo)},()=>kn.use('net',typeof colour==='string'?colour:pick(kn,colour),()=>{for(let x=0;x<m;x++)for(let y=0;y<3;y++){const p=[q(x/m,y/3),q((x+1)/m,y/3),q((x+1)/m,(y+1)/3),q(x/m,(y+1)/3)];kn.face(p.map(v=>v[0]),{normals:p.map(v=>v[1]),uv:p.map(v=>v[2])})}}))}}}
// Bamboo outriggers leaning outwards with poles laid across and sheeting on them, to stop whatever falls.
function fan(k,kn,path,z,{o0=1.5,out=2.9,rise=1.95,step=2.05,pal=HONEY,colour='#8a9a8c',b=.5,r=.036}={}){const R=k.rand,A=offset(path,o0),B=offset(path,o0+out);for(let s=0;s<path.length-1;s++){const L=dist(B[s],B[s+1]),n=max(1,round(L/step)),d=unit(B[s],B[s+1]);
  for(let i=0;i<=n;i++){if(i===n&&s<path.length-2)continue;const a=at2(A[s],A[s+1],i/n),e=at2(B[s],B[s+1],i/n),u=unit(a,e),x=.35+R()*.8;k.piece({birth:b+.05*(i/n)},()=>{cane(k,pal,[a[0]-u[0]*.55,a[1]-u[1]*.55,z-.35],[e[0]+u[0]*x,e[1]+u[1]*x,z+rise+x*.66],r*1.1,{n:5});cane(k,pal,[a[0],a[1],z+3],[mix(a[0],e[0],.72),mix(a[1],e[1],.72),z+rise*.72],r*.8,{n:4})})}
  for(let q=0;q<5;q++){const t=.12+q*.215,p=at2(A[s],B[s],t),e=at2(A[s+1],B[s+1],t);if(dist(p,e)<.4)continue;const h=z+rise*t+r*1.9,l=dist(p,e),m=max(1,ceil(l/6.4));for(let i=0;i<m;i++){const u0=i/m-.25/l,u1=(i+1)/m+.3/l;k.piece({birth:b+.06+.02*R()},()=>cane(k,pal,[...at2(p,e,u0),h+(i%2)*.05],[...at2(p,e,u1),h+(i%2)*.05],r*.9,{n:4}))}}
  const n2=max(1,round(L/1.8));for(let i=0;i<n2;i++)kn.piece({birth:b+.09},()=>kn.use('cloth',colour,()=>{const P=(u,t)=>{const p=at2(at2(A[s],A[s+1],u),at2(B[s],B[s+1],u),t);return [p[0],p[1],z+rise*t+r*3-.1*sin(PI*((u*n2)%1))*(1-abs(t-.5))]};for(let j=0;j<3;j++){const a=i/n2,e=(i+.999)/n2;kn.face([P(a,j/3),P(e,j/3),P(e,(j+1)/3),P(a,(j+1)/3)],{uv:[[i*1.8,z+.1],[i*1.8+1.8,z+.1],[i*1.8+1.8,z+.6],[i*1.8,z+.6]]})}}))}}
// ---- rack hoist: a slim lattice mast tied to the building and a cage on each side of it
function hoistMast(k,x,y,z0,z1,deg,{back=2.2,c='#b99a35',base=true}={}){const n=round((z1-z0)/3.02);k.frame(x,y,0,deg,()=>{if(base)k.piece({birth:.01},()=>k.use('concrete','#9b978d',()=>k.box(-2.6,-1.6,z0-.3,2.6,1.3,z0+.12,'')));
  for(let i=0;i<n;i++){const a=mix(z0+.12,z1,i/n),b=mix(z0+.12,z1,(i+1)/n);k.piece({birth:.02+.94*i/n},()=>{k.use('paint',c,()=>column(k,.32,a,b,{step:1.51,r:.045,steps:false}));k.use('steel','#6d7476',()=>k.box(.34,-.05,a,.4,.05,b,''));if(i%3===2){k.use('steel',GREY,()=>{for(const s of [-1,1])bar(k,[s*.3,.32,b-.4],[s*1.1,back,b-.4],.04);bar(k,[-1.1,back-.05,b-.4],[1.1,back-.05,b-.4],.045);bar(k,[-.3,.32,b-.4],[1.1,back,b-.4],.03)})}})}})}
function cage(k,c='#b08a2c'){k.piece({birth:.1},()=>{const L=3,w=1.45,h=2.35;k.use('steel','#7f8688',()=>{k.box(-w/2,-L/2,0,w/2,L/2,.12,'');k.box(-w/2,-L/2,h,w/2,L/2,h+.08,'')});k.use('paint',c,()=>{for(const x of [-w/2,w/2-.07])for(const y of [-L/2,-.035,L/2-.07])k.box(x,y,.12,x+.07,y+.07,h,'tb');for(const x of [-w/2,w/2-.03])k.box(x,-L/2+.07,.12,x+.03,L/2-.07,1.15,'')});k.fine(()=>k.use('steel','#9aa1a2',()=>{for(const x of [-w/2+.01,w/2-.02])for(let i=1;i<20;i++)k.box(x,-L/2+i*L/20-.008,1.15,x+.012,-L/2+i*L/20+.008,h,'tb');for(let i=1;i<9;i++)for(const y of [-L/2+.01,L/2-.02])k.box(-w/2+i*w/9-.008,y,.12,-w/2+i*w/9+.008,y+.012,h,'tb')}),.4);k.use('panel','#55606a',()=>k.box(-w/2-.62,-L/2+.2,.9,-w/2-.02,-L/2+1.1,2.3,''));railing(k,[[-w/2,-L/2,h+.08],[w/2,-L/2,h+.08],[w/2,L/2,h+.08],[-w/2,L/2,h+.08],[-w/2,-L/2,h+.08]],.95)})}
// ---- hanging platform for work on the glass, its long side to the wall (which lies at +y)
function cradle(k,L){k.piece({birth:.1},()=>{const w=.72;k.use('alu','#b4babb',()=>{k.box(-L/2,-w,0,L/2,0,.05,'');for(const y of [-w,-.05])for(const z of [.55,1.06])k.box(-L/2,y,z,L/2,y+.05,z+.05,'');for(const y of [-w,-.05])k.box(-L/2,y,.05,L/2,y+.02,.2,'');for(let i=0;i<=6;i++)for(const y of [-w,-.05])k.box(-L/2+i*L/6-.02,y,.05,-L/2+i*L/6+.02,y+.05,1.08,'tb')});k.fine(()=>k.use('alu','#aab1b2',()=>{const n=round(L/.16);for(let i=1;i<n;i++)k.box(-L/2+i*L/n-.009,-w+.012,.2,-L/2+i*L/n+.009,-w+.03,1.06,'tb')}));k.use('paint','#b98a35',()=>k.box(-L/2,-w-.008,.05,L/2,-w,.21,'k'));for(const s of [-1,1]){k.use('steel','#7a8284',()=>{for(const y of [-w,-.05])k.box(s*(L/2-.1)-.03,y,0,s*(L/2-.1)+.03,y+.05,2.05,'');k.box(s*(L/2-.1)-.03,-w,2,s*(L/2-.1)+.03,0,2.06,'')});k.use('paint','#98422f',()=>k.box(s*(L/2-.1)-.17,-w/2-.2,.75,s*(L/2-.1)+.17,-w/2+.16,1.45,''));k.use('rubber','#26292b',()=>k.tube([[s*(L/2-.5),.03,.3],[s*(L/2-.5)+.12,.03,.3]],.09,8))}k.use('plastic','#3f6f9a',()=>k.cylinder(-L*.2,-.36,.05,.38,.14,.16,8));k.use('cloth','#c9c3b2',()=>k.box(L*.12,-.55,.05,L*.3,-.2,.24,''))})}
// ---- saddle-jib crane of the late nineties, drawn about its slewing axis with the jib along +x
const JIB2=41
function hammerHead(k,c){
 k.piece({birth:.02},()=>{turntable(k,c);k.use('paint',c,()=>column(k,.72,.6,3.1,{step:1.25,r:.075,steps:false}))});k.piece({birth:.14},()=>{cab(k,.3,-2.35,.5,'#dcd9cf');k.use('steel','#868c8d',()=>k.box(-.9,-2.5,.36,2.2,-.75,.48,''))})
 k.piece({birth:.24},()=>k.use('paint',c,()=>{const n=5,C=t=>{const w=mix(.72,.16,t),x=mix(0,-.5,t),z=mix(3.1,9.7,t);return [[x-w,-w,z],[x+w,-w,z],[x+w,w,z],[x-w,w,z]]};for(let i=0;i<n;i++){const A=C(i/n),B=C((i+1)/n);for(let q=0;q<4;q++){bar(k,A[q],B[q],.065);bar(k,A[q],A[(q+1)%4],.034);bar(k,i%2?A[q]:A[(q+1)%4],i%2?B[(q+1)%4]:B[q],.03)}}}))
 for(let i=0;i<4;i++)k.piece({birth:.4+i*.05},()=>k.use('paint',c,()=>k.frame(0,0,SADDLE,0,()=>beam(k,.75+i*(JIB2-.75)/4,.75+(i+1)*(JIB2-.75)/4,i<3?7:6,t=>[.6,0,i===3?mix(1.15,.7,t):1.15],{r:.055,tri:true}))))
 k.piece({birth:.34},()=>{k.use('paint',c,()=>k.frame(0,0,SADDLE,0,()=>{beam(k,-13,-.75,8,()=>[.62,0,.42],{r:.055})}));k.use('steel','#868c8d',()=>k.box(-12.8,-.55,SADDLE+.42,-.9,.55,SADDLE+.45,''));railing(k,[-12.8,-9.8,-6.8,-3.8,-1].map(x=>[x,-.6,SADDLE+.45]));railing(k,[-12.8,-9.8,-6.8,-3.8,-1].map(x=>[x,.6,SADDLE+.45]))})
 for(let i=0;i<4;i++)k.piece({birth:.62+i*.03},()=>k.use('concrete',i%2?'#97948b':'#a39f95',()=>k.box(-12.7+i*.5,-.98,SADDLE-2.1,-12.26+i*.5,.98,SADDLE+.4,'')));k.piece({birth:.6},()=>{k.use('iron','#4e5658',()=>{k.box(-9.8,-.5,SADDLE+.5,-8.4,.5,SADDLE+1.3,'');k.tube([[-7.6,-.5,SADDLE+.95],[-7.6,.5,SADDLE+.95]],.36,12)})})
 k.piece({birth:.78},()=>k.use('steel','#666d6f',()=>{for(const [x,z] of [[14.5,SADDLE+1.15],[29.5,SADDLE+1.15]])bar(k,[-.5,0,9.65],[x,0,z],.03);for(const s of [-.5,.5])bar(k,[-.5,s*.2,9.65],[-12.2,s,SADDLE+.45],.03)}))
 k.piece({birth:.86},()=>{beacon(k,-.5,0,9.7);beacon(k,JIB2-.4,0,SADDLE+.75);beacon(k,-12.9,0,SADDLE+.45);k.use('steel','#7f8587',()=>k.tube([[JIB2-.2,-.4,SADDLE+.1],[JIB2-.2,.4,SADDLE+.1]],.2,10))})
}
function trolley(k){k.piece({birth:.1},()=>{k.use('iron','#525b5e',()=>{for(const s of [-1,1])k.box(-.8,s*.66-.05,-.22,.8,s*.66+.05,.02,'');k.box(-.7,-.66,-.22,-.55,.66,-.1,'');k.box(.55,-.66,-.22,.7,.66,-.1,'')});k.use('steel','#7f8587',()=>{for(const x of [-.35,.35])k.tube([[x,-.14,-.2],[x,.14,-.2]],.17,10);for(const x of [-.6,.6])for(const s of [-1,1])k.tube([[x,s*.6,.06],[x,s*.7,.06]],.09,8)})})}
// ---- frames that hold a climbing crane in the floors: four beams across the opening, a collar and wedges
function collar(k,w,L){k.use('steel','#8a4a35',()=>{for(const s of [-1,1]){k.box(-L,s*(w+.34)-.13,-.17,L,s*(w+.34)+.13,.3,'');k.box(s*(w+.34)-.13,-w-.21,.02,s*(w+.34)+.13,w+.21,.36,'')}});k.use('iron','#c0a53a',()=>{for(const s of [-1,1])for(const e of [-w,w]){k.box(s*(w+.075),e-.12,.08,s*(w+.21),e+.12,.34,'');k.box(e-.12,s*(w+.075),.08,e+.12,s*(w+.21),.34,'')}})}
// ---- how high things stand
const FLOOR=n=>73.4+3.51*n,storeys=p=>p<5.835?-.85:min(20,p<5.938?(p-5.835)/.0103:10+(p-5.938)/.0307),newest=p=>FLOOR(storeys(p)) // the highest steel, as floorOn in tower3.js
// how far the glass has come: the new storeys from the summer of 2007, the old ones below in two campaigns of their own
const along=(l,p)=>{if(p<=l[0][0])return l[0][1];for(let i=1;i<l.length;i++)if(p<l[i][0])return mix(l[i-1][1],l[i][1],(p-l[i-1][0])/(l[i][0]-l[i-1][0]));return l[l.length-1][1]}
const glassAt=p=>along([[6.26,72.6],[6.4414,95],[6.68,95],[6.7475,120],[6.904,146]],p),glassLow=p=>along([[6.46,16],[6.6753,36.5],[6.755,36.5],[6.9103,72.6]],p)
const SEC=34.64/12,RISE=7.02 // mast section; one climb is two floors
// slewing ring of a crane that climbs with the frame: c0 its first height, lag shifts its climbs against the other crane's.
// It moves up only when the collar two floors higher lies on its steel, so that the mast is held at every moment.
const ringAt=(p,c0=94.9,lag=0,most=8)=>{const m=max(0,((p<5.938?storeys(p):10+(p-5.938)/.0307)+lag)/2-1),k=floor(m);return c0+RISE*min(most,k+smoother(.6,.97,m-k))}
const TALL=[[3.16,-8.2],[3.44,3.68],[-26,5.3],[-54.5,-19.43],[-45.51,-29.73],[-43,-27.6],[-37.09,-34.23],[-16.6,-16.4],[-3.945,-16.4],[-2.9,-7.9]]
const FACE=[3,4,5,6,7,8,9,0,1].map(i=>TALL[i]) // the sides seen from the road
const P1=[toXY(-2.72,8.87),toXY(-2.66,0),[-16.6,-16.4],[-3.95,-16.4],[-2.9,-7.9],[3.16,-8.2],[3.39,1.4]],P2=[[-40.68,3.69],[-25.58,16.81],[-44.28,38.32],[-59.38,25.2]]
const CRANE2=[-28,24.6],HOIST1=[13.2,-3.98],HOIST3=[-38.48,-3.28]

export function build(ctx){
 const {engine,Kit,site,S,detail,person}=ctx,ground=p=>(x,y)=>ctx.level?.(x,y,p)??site.ground(x,y,p),timed=[],moving=[],list=[],anchorsLive={}
 let tris=0
 const make=(name,seed,fn,{bamboo=false,style='drop',parent}={})=>{const k=new Kit({name,seed,detail,style,plain:!bamboo});fn(k);const b=k.build(engine,{probe:false,cast:!/rope/.test(name),parent});if(bamboo){const m=engine.material({name:'bamboo',assembled:true,uniforms:b.uniforms,surface:SKIN});b.group.traverse(o=>{if(o.material?.name==='solid')o.material=m.main})}tris+=b.tris;list.push([name,b.tris]);return b}
 const net=(k,name,open=.5)=>{if(!k.solid.n)return{set(){},uniforms:{uNet:{value:{}}}};const g=k.solid.geometry(),u={uBuild:{value:new T.Vector4(1,.16,0,0)},uCentre:{value:new T.Vector4()},uNet:{value:new T.Vector4(-99,999,open,0)}},m=engine.material({name:'safety net',assembled:true,uniforms:u,side:T.DoubleSide,surface:NETSKIN,cut:NETCUT}),o=new T.Mesh(g,m.main),G=new T.Group();G.name=name;g.boundingSphere.radius+=4;engine.add(o,m,{parent:G});engine.scene.add(G);const n=g.index.count/3;tris+=n;list.push([name,n]);return {group:G,uniforms:u,tris:n,set(v,{spread=.1}={}){u.uBuild.value.set(v,spread,0,0);G.visible=v>0}}}
 // One window: rises from i0 to i1, stands, comes down from o0 to o1.
 const when=(b,i0,i1,o0,o1,o)=>{timed.push([b,i0,i1,o0,o1,o]);return b},man=(kind,x,y,z,o)=>person?.(kind,x,y,z,o)

 // ---- 1928
 when(make('stores for the wards',301,k=>wardYard(k,ground(1.15)),{bamboo:true}),1.035,1.085,1.225,1.27,{spread:.12,lift:2})
 {const g=ground(1.15),W=(u,v)=>{const [x,y]=WARDS(u,v);return [x,y,g(x,y)]};for(const [i,l] of [[[-3,-.6],[0,-1.3],[4,-1.4],[7.6,-2.1],[10,-3.2],[12.6,-3.6]],[[22.9,-6.5],[20.4,-6],[16,-5.5],[13.2,-5.1],[12.9,-4.2]]].entries())man('coolie',0,0,undefined,{path:l.map(([u,v])=>W(u,v).slice(0,2)),act:'pole',from:1.045,to:1.255,speed:.85,seed:.13+i*.27,start:i*5})
  for(const [u,v,act,f] of [[12.6,-3.05,'squatwork',47],[19.2,-7.7,'carry',300],[21.1,-4.25,'hammer',227],[21.7,-6.45,'squat',227]]){const q=W(u,v);man('worker1930',...q,{act,face:f,from:1.05,to:1.25})}}

 // ---- 1931-32
 {const g=ground(1.6),IN=1.424,UP=1.662,DOWN=1.896,END=1.968,span=[.05,2.6]
  const o={closed:true,z0:7.1,top:31.5,foot:g,lift:1.71}
  const CREW=[[14,.16,5,'reach',90],[14,.3,7,'hammer',90],[14,.46,3,'hang',90],[14,.55,9,'reach',90],[14,.68,7,'carry',0],[14,.8,5,'tie',90],[14,.88,11,'reach',90],[14,.22,11,'point',60],[14,.62,13,'tie',90],[15,.25,7,'reach',90],[15,.6,9,'hammer',90],[15,.8,3,'reach',90],[15,.4,13,'tie',90],[0,.2,5,'reach',90],[0,.5,9,'hammer',90],[0,.75,3,'tie',90],[0,.42,13,'tie',90],[0,.85,7,'carry',180],[11,.3,7,'reach',90],[11,.7,11,'hammer',90],[13,.5,9,'reach',90],[1,.2,9,'reach',90],[1,.5,5,'hammer',90],[1,.75,11,'tie',90]]
  when(make('scaffold, Central Block',311,k=>scaffold(k,OUTLINE,{...o,sides:[0,1,2,11,12,13,14,15],rows:[.36,1.12],bay:1.02,seg:2,knots:2,over:.75,deck:j=>j%2?.86:.1,feet:CREW,things:1,climb:[[15,1.2,1],[15,2.6,3],[15,1.2,5],[15,2.6,7],[15,1.2,9],[15,2.6,11],[14,14.6,3,-1],[14,13.2,5,-1],[14,5.2,1],[14,6.6,3],[14,5.2,5],[14,6.6,7],[14,5.2,9],[14,6.6,11],[0,8.6,1],[0,7.2,3],[0,8.6,5],[0,7.2,7],[0,8.6,9],[0,7.2,11],[1,6,1],[1,7.4,3],[1,6,5],[1,7.4,7],[1,6,9],[11,4,1],[11,5.4,3],[11,4,5],[11,5.4,7],[11,4,9]]}),{bamboo:true}),IN,UP,DOWN,END,{spread:span[0],lift:span[1]})
  when(make('scaffold, Central Block rear',312,k=>scaffold(k,OUTLINE,{...o,sides:[3,4,5,6,7,8,9,10],rows:[.42,1.12],bay:1.75,n:4,knots:0,putlog:2,brace:6,lift:1.71}),{bamboo:true}),IN+.004,UP,DOWN,END,{spread:.05,lift:2.6})
  when(make('gangway',313,k=>gangway(k,g),{bamboo:true}),1.45,1.575,1.9,1.952,{spread:.08,lift:2})
  when(make('yard of 1931',314,k=>centralYard(k,g),{bamboo:true}),1.412,1.445,1.93,1.966,{spread:.2,lift:2})
  when(make('derrick',315,k=>derrick(k,g)),1.418,1.44,1.915,1.945,{spread:.2,lift:3})
  // mats against sun and splashes, hoisted where the plasterers are and let down again
  when(make('mats',316,k=>{const p=offset(OUTLINE,1.12+.039*2+.028+.07,true),R=k.rand;for(const [s,u,z,w,h] of [[14,.6,17.3,2.9,3.2],[14,3.7,20.8,3.1,3.1],[14,6.7,17.4,3,3.3],[14,6.9,24.2,2.9,3.2],[14,10,20.7,3,3.2],[14,12.9,24.3,3.1,3.2],[14,12.8,13.9,2.8,3.2],[15,.4,20.8,2.8,3.2],[15,3.4,24.2,3,3.1],[15,5.9,17.3,2.8,3.3],[0,.7,13.9,3,3.2],[0,3.9,20.8,3,3.2],[0,7.2,17.4,3.1,3.2],[0,7,24.2,3,3.1],[0,1,27.5,2.9,3],[11,1.2,17.3,3,3.2],[11,5.6,20.8,3,3.2],[11,7.8,13.9,2.8,3.2],[13,.2,20.8,2.7,3.2],[1,4,20.7,3,3.2],[1,9.4,13.9,3,3.2],[1,14,20.8,3.1,3.2]]){const a=p[s],b=p[(s+1)%p.length],d=unit(a,b);k.piece({birth:.05+.85*R(),style:'grow'},()=>matting(k,a[0]+d[0]*u,a[1]+d[1]*u,z+.12,atan2(d[1],d[0])*DEG,w,h,['#94866a','#857859','#a39474','#7a6e53','#8f8163']))}},{bamboo:true}),1.71,1.79,1.856,1.9,{spread:.45,lift:1})
  // the boom swings between the heap and the wall with a tub of mortar
  const [x,y]=DERRICK,z=g(x,y)+.35,arm=make('derrick boom',317,k=>{const L=10.4,a=[.25,0,.5],b=[8.3,0,7.1];k.piece({birth:.1},()=>{k.use('timber','#92805d',()=>pole(k,a,b,.11,{n:7,seg:2,bend:.001}));k.use('rubber','#6a5d49',()=>{for(const s of [-.05,.05])bar(k,[.12,s,15.6],[b[0],s,b[2]+.1],.012);bar(k,[.1,0,15.4],[b[0]-.1,0,b[2]-.1],.012)});k.use('iron','#3f4344',()=>k.tube([[b[0],-.09,b[2]-.08],[b[0],.09,b[2]-.08]],.15,9))})}),line=make('derrick rope',318,k=>k.piece({birth:.1},()=>k.use('rubber','#6a5d49',()=>{for(const s of [-.05,.05])bar(k,[0,s,0],[0,s,-1],.012)})),{parent:arm.group}),tub=make('mortar tub',319,k=>k.piece({birth:.1},()=>{k.use('timber','#84704f',()=>k.lathe([[.3,-.95],[.4,-.35],[.37,-.35],[.33,-.6]],0,0,0,12));k.use('concrete','#a29f96',()=>k.lathe([[.34,-.5],[0,-.42]],0,0,0,10));k.use('iron','#3f4344',()=>{k.tube([[-.4,0,-.4],[-.2,0,-.08],[0,0,0],[.2,0,-.08],[.4,0,-.4]],.018,4);k.lathe([[.375,-.72],[.385,-.66]],0,0,0,12)})}),{parent:arm.group})
  arm.group.position.copy(S(x,y,z));line.group.position.set(8.3,7,0);moving.push((p,t)=>{const v=p>1.436&&p<1.918?1:0;arm.set(v);if(!v)return;const u=(t/46)%1,h=smoother(.08,.42,u)-smoother(.62,.94,u);arm.group.rotation.y=(118-58*(smoother(.3,.5,u)-smoother(.58,.78,u)))/DEG;const l=mix(6.6,.6,h);line.group.scale.y=l;tub.group.position.set(8.3,7-l,0)})
  // people: on every working level from the time it is boarded until it is struck
  const at=(s,t,out)=>{const l=offset(OUTLINE,out,true),a=l[s],b=l[(s+1)%l.length];return [mix(a[0],b[0],t),mix(a[1],b[1],t),atan2(b[1]-a[1],b[0]-a[0])*DEG]},boards=j=>7.1+1.71*(j+1)+.15,born=z=>IN+(UP-IN)*sat((z-7.1)/24.4)+.012,gone=z=>DOWN+(END-DOWN)*sat((31.2-z)/24)-.006
  for(const [s,t,j,act,turn] of CREW){const [x,y,a]=at(s,t,.72),z=boards(j);man('worker1930',x,y,z,{act,face:a+turn,from:born(z),to:gone(z)})}
  // the gang tying the topmost poles while the frame goes up
  for(const [s,t,j] of [[14,.35,2],[15,.5,3],[0,.3,4],[14,.7,5],[0,.6,6],[15,.3,8],[14,.4,9],[0,.5,10],[14,.6,12],[15,.7,12]]){const [x,y,a]=at(s,t,.72),z=7.1+1.71*(j+1)+.09,f=IN+(UP-IN)*sat((z-7.1)/24.4)+.006;man('worker1930',x,y,z,{act:'tie',face:a-90,from:f,to:f+.022})}
  const way=l=>l.map(([u,o,z])=>[...RAMP.at(u,o),z]),foot=ground(1.6)(...RAMP.at(-1.25,LANE[0]))+.04,up=way([[-3.4,LANE[0]-.1],[-1.3,LANE[0]-.12,foot],[0,LANE[0]-.12,STOREY[0]+.03],[RUN,LANE[0]-.12,STOREY[1]+.03],[RUN+.7,LANE[0],STOREY[1]+.03],[RUN+.7,LANE[1],STOREY[1]+.03],[RUN,LANE[1]+.1,STOREY[1]+.03],[0,LANE[1]+.1,STOREY[2]+.03],[-.7,LANE[1],STOREY[2]+.03]]),down=way([[-.8,LANE[1],STOREY[2]+.03],[0,LANE[1]-.2,STOREY[2]+.03],[RUN,LANE[1]-.2,STOREY[1]+.03],[RUN+.9,LANE[1]-.2,STOREY[1]+.03],[RUN+.9,LANE[0]+.2,STOREY[1]+.03],[RUN,LANE[0]+.22,STOREY[1]+.03],[0,LANE[0]+.22,STOREY[0]+.03],[-1.3,LANE[0]+.22,foot],[-3.4,LANE[0]+.4]]),top=way([[-.6,LANE[0],STOREY[2]+.03],[0,LANE[0],STOREY[2]+.03],[RUN,LANE[0],STOREY[3]+.03],[RUN+.8,LANE[0],STOREY[3]+.03]])
  for(let i=0;i<4;i++)man('coolie',0,0,undefined,{path:up,act:'pole',from:1.56,to:1.905,speed:.62,seed:.11+i*.21,start:i*11.5,sharp:1});for(let i=0;i<3;i++)man('coolie',0,0,undefined,{path:down,act:'pole',from:1.56,to:1.905,speed:.74,seed:.2+i*.23,start:4+i*13,sharp:1});for(let i=0;i<2;i++)man('coolie',0,0,undefined,{path:top,act:'pole',from:1.6,to:1.9,speed:.6,seed:.33+i*.31,start:i*10,sharp:1})
  for(const [x,y,act,f,kind] of [[22.7,-46.2,'squatwork',132,'worker1930'],[24.5,-44.65,'squatwork',132,'worker1930'],[23.4,-41,'point',160,'worker1930'],[17.9,-41,'sweep',80,'worker1930'],[19.6,-40.4,'sweep',200,'coolie'],[23.6,-38.4,'carry',10,'coolie'],[30,-39.6,'squat',240,'coolie'],[28.9,-39.2,'squat',330,'worker1930'],[25.3,-36.9,'sack',180,'coolie'],[16.2,-39.4,'carry',300,'coolie'],[34,-41.6,'akimbo',150,'worker1930']])man(kind,x,y,undefined,{act,face:f,from:1.44,to:1.945})
 }

 // ---- 1955-57
 {const g=ground(2.8),o={z0:7.1,top:35.2,foot:g,lift:1.7,pal:AGED,strip:'#5e523f'}
  const MEN=[[1,.12,3,'reach'],[1,.3,7,'hammer'],[1,.52,5,'reach'],[1,.7,9,'tie'],[1,.85,13,'reach'],[1,.4,11,'hang'],[3,.4,7,'reach'],[3,.7,13,'tie'],[3,.3,3,'hammer'],[4,.2,9,'reach'],[4,.5,5,'hammer'],[1,.62,15,'tie']]
  // the lower lifts before the stair tower are struck when the porch is cast; the rest then stands on it
  when(make('scaffold at the porch',325,k=>scaffold(k,WEST,{...o,top:12.3,sides:[3],rows:[.4,1.16],bay:1.18,knots:1,putlog:2,ahead:1.5,above:(x,y)=>inPorch(x,y)?NONE:NEVER}),{bamboo:true}),2.703,2.748,2.797,2.809,{spread:.12,lift:2})
  when(make('scaffold, South Wing',321,k=>scaffold(k,WEST,{...o,above:(x,y)=>inPorch(x,y)?12.7:NONE,sides:[0,1,2,3,4],rows:[.4,1.16],bay:1.18,knots:1,putlog:2,over:.8,deck:j=>j%2?.75:.06,feet:MEN,things:1,climb:[[1,3,1],[1,4.4,3],[1,3,5],[1,4.4,7],[1,3,9],[1,4.4,11],[1,3,13],[1,17,1],[1,18.4,3],[1,17,5],[1,18.4,7],[1,17,9],[1,18.4,11],[3,4.4,3],[3,3,5],[3,4.4,7],[3,3,9],[3,4.4,11],[4,9,1],[4,10.4,3],[4,9,5],[4,10.4,7],[4,9,9],[4,10.4,11]]}),{bamboo:true}),2.703,2.908,2.934,2.984,{spread:.05,lift:2.6})
  when(make('scaffold, South Wing rear',322,k=>scaffold(k,WEST,{...o,above:(x,y)=>x<25&&y<-20?40:lowRoofs(x,y),sides:[5,6,7,8],rows:[.45,1.16],bay:1.9,n:4,knots:0,putlog:2,brace:6}),{bamboo:true}),2.707,2.91,2.934,2.984,{spread:.05,lift:2.6})
  when(make('yard of 1955',323,k=>southYard(k,g,false),{bamboo:true}),2.69,2.71,2.955,2.982,{spread:.2,lift:2})
  const l=offset(WEST,.78),P=(s,t)=>[mix(l[s][0],l[s+1][0],t),mix(l[s][1],l[s+1][1],t),atan2(l[s+1][1]-l[s][1],l[s+1][0]-l[s][0])*DEG]
  for(const [s,t,j,act] of MEN){const [x,y,a]=P(s,t),z=7.1+1.7*(j+1)+.15;man('worker1950',x,y,z,{act,face:a+90,from:2.703+.205*sat((z-7.1)/28)+.014,to:2.934+.05*sat((35-z)/28)-.005})}
  for(const [x,y,act,f,kind] of [[31.9,-44,'carry',200,'worker1950'],[29.9,-43.6,'sweep',300,'coolie'],[35.4,-44.2,'sack',90,'coolie'],[38.9,-44.3,'carry',0,'worker1950'],[50.5,-43.4,'clipboard',250,'worker1950'],[51.6,-43.9,'akimbo',170,'worker1950']])man(kind,x,y,undefined,{act,face:f,from:2.71,to:2.965})
  when(make('scaffold, gable of 1957',324,k=>gable(k,g),{bamboo:true}),3.004,3.0122,3.03,3.046,{spread:.08,lift:2})
  for(const [x,y,z,act,f,seed] of [[21.25,-36.32,20.19,'reach',90,.41],[19.5,-36.3,16.68,'hang',110,.18],[23.75,-35.55,30.33,'stand',150,.66]])man('worker1950',x,y,z,{act,face:f,from:3.0124,to:3.0315,seed})
 }
 {const g=ground(3.1),o={z0:7.1,top:36.4,foot:g,lift:1.7,pal:AGED,strip:'#4a4335'}
  const TEAM=[[0,.15,5,'reach'],[0,.35,9,'hammer'],[0,.55,3,'tie'],[0,.7,11,'reach'],[0,.88,7,'reach'],[0,.45,13,'tie']]
  when(make('scaffold, North Wing',331,k=>{scaffold(k,[[77.44,-31.5],[77.44,-22.7]],{...o,rows:[.27],bay:1.25,n:4,knots:1,over:.5});scaffold(k,NORTH,{...o,above:ledges,sides:[0,1],rows:[.4,1.16],bay:1.25,n:4,knots:1,putlog:2,over:.8,deck:j=>j%2?.7:0,feet:TEAM,climb:[[0,3,1],[0,4.4,3],[0,3,5],[0,4.4,7],[0,3,9],[0,4.4,11],[1,3,1],[1,4.4,3],[1,3,5],[1,4.4,7],[1,3,9]]});scaffold(k,NORTH,{...o,above:ledges,sides:[2,3,4],rows:[.45,1.16],bay:2,n:4,knots:0,putlog:2,brace:6})},{bamboo:true}),3.082,3.137,3.156,3.178,{spread:.06,lift:2.6})
  when(make('yard of 1967',332,k=>southYard(k,g,true),{bamboo:true}),3.078,3.085,3.166,3.178,{spread:.2,lift:2})
  const l=offset(NORTH,.78);for(const [,t,j,act] of TEAM){const z=7.1+1.7*(j+1)+.15;man('worker1950',mix(l[0][0],l[1][0],t),l[0][1],z,{act,face:90,from:3.082+.055*sat((z-7.1)/29)+.005,to:3.156+.022*sat((36-z)/29)-.002})}}

 // ---- 1988-91: what the tower's own crane, climbing form and scaffold leave to add
 const rope=(name,seed,parts,parent,colour='#4a5052')=>make(name,seed,k=>k.piece({birth:.1},()=>k.use('steel',colour,()=>{for(const [a,b,r=.014] of parts)k.tube([a,b],r,4)})),{parent})
 {const g=ground(3.75),kn=new Kit({name:'nets',seed:341,detail,style:'show'}),out=offset(eased(P1,2.2),1.72),b=z=>.02+.9*sat((z-15.7)/58)
  const skip=new Set();sheeting(kn,out,15.75,73.5,{born:b,colour:['#7f9a88','#8ba595','#769180'],keep:(c,j,z,x,y)=>{const h=Math.abs(sin(c*12.9898+j*78.233)*43758.5453)%1,q=Math.abs(sin((c>>2)*3.7+j*1.3))%1;return z>footing(x,y)-.4&&h>.12&&q>.3},belly:.16})
  when(make('catch-fans, Phase One',342,k=>{const p=eased(P1,2.2),q=eased([...P1.slice(0,5),[.4,-8.06]],2.2);for(const [i,z] of [19.2,33.4,48.8,63].entries())fan(k,kn,z<40?q:p,z,{b:b(z)+.03,o0:1.5,out:2.7,colour:['#6f8f7e','#768f88','#7f8f7c','#6f8f7e'][i]})},{bamboo:true}),3.765,3.905,3.914,3.968,{spread:.06,lift:2.5})
  when(net(kn,'nets, Phase One',.5),3.768,3.908,3.912,3.966,{spread:.03})
  const [hx,hy]=toXY(...HOIST1),z0=g(hx,hy),top=75
  when(make('hoist mast, Phase One',343,k=>hoistMast(k,hx,hy,z0,top,41,{back:3.68})),3.675,3.895,3.93,3.962,{spread:.04,lift:5})
  const cars=[-1.22,1.22].map((s,i)=>{const c=make('hoist cage '+i,344+i,k=>k.frame(s,0,0,i?180:0,()=>cage(k)));c.group.position.copy(S(hx,hy,z0));c.group.rotation.y=41/DEG;return c})
  moving.push((p,t)=>{const v=p>3.69&&p<3.936?1:0,reach=z0+(top-z0)*sat((p-3.675)/.22)-4;for(let i=0;i<2;i++){cars[i].set(v);if(!v)continue;const u=(t/(38+i*9)+i*.43)%1,h=smoother(.06,.44,u)-smoother(.56,.94,u);cars[i].group.position.y=z0+.15+max(0,(reach-z0)*(i?.94:.7+.24*sin(floor(t/38)*2.4)))*h}})
  when(make('site of 1989',346,k=>{const put=(b,x,y,fn)=>k.piece({birth:b},()=>fn(x,y,g(x,y)));
   k.piece({birth:.05},()=>cabin(k,1.6,-37.6,7.1,-3,{colour:'#5d7f95'}));k.piece({birth:.1},()=>cabin(k,1.6,-37.6,9.75,-3,{colour:'#6b8a74',door:0}));k.piece({birth:.08},()=>cabin(k,2.6,-34.6,7.1,-3,{colour:'#a7a79b'}))
   k.piece({birth:.14},()=>k.use('steel','#7f8587',()=>{for(let i=0;i<11;i++)k.box(.6-.01,-37.2+i*.235-.12,7.1+i*.245,1.4,-37.2+i*.235+.12,7.14+i*.245,'');bar(k,[.62,-37.3,7.1],[.62,-34.6,9.8],.04);bar(k,[1.38,-37.3,7.1],[1.38,-34.6,9.8],.04)}))
   put(.2,-8.4,-33.6,(x,y,z)=>rods(k,x,y,z,32,{L:11,n:6,m:2}));put(.24,-6.4,-36.6,(x,y,z)=>rods(k,x,y,z,18,{L:10,n:4,m:2}));put(.28,-1.4,-29.4,(x,y,z)=>pile(k,x,y,z,20,{L:2.44,w:1.22,t:.018,n:1,m:26,pal:['#8a6f4a','#96794f','#7d6544']}));put(.3,2.6,-28.6,(x,y,z)=>pile(k,x,y,z,14,{L:4,w:.1,t:.1,n:12,m:6}));put(.33,-4.6,-30.9,(x,y,z)=>pile(k,x,y,z,41,{L:2.44,w:1.22,t:.018,n:1,m:20,pal:['#8a6f4a','#96794f','#7d6544']}))
   put(.36,-11.6,-34.4,(x,y,z)=>k.frame(x,y,z+4.45,0,()=>skipLoad(k)));put(.4,6.8,-30.4,(x,y,z)=>canes(k,x,y,z,70,{L:6.5,n:14,m:5,pal:PALE}));for(const [i,[x,y]] of [[8.6,-35.2],[9.3,-35],[8.9,-34.5]].entries())put(.42+i*.02,x,y,(x,y,z)=>drum(k,x,y,z,['#3f6d8c','#8c4a34','#3f6d8c'][i]))
   put(.45,-1.8,-33.4,(x,y,z)=>{k.use('panel','#c7a53a',()=>k.box(x,y,z+.25,x+2.1,y+.95,z+1.35,''));k.use('iron','#2f3436',()=>{k.box(x+.1,y-.02,z+.45,x+.9,y+.01,z+1.1,'k');k.box(x-.05,y+.05,z,x+2.15,y+.15,z+.25,'');k.box(x-.05,y+.8,z,x+2.15,y+.9,z+.25,'');k.cylinder(x+1.7,y+.5,z+1.35,z+1.75,.05,.05,6)})})},{bamboo:true}),3.652,3.668,3.845,3.87,{spread:.2,lift:3})
  for(const [x,y,act,f] of [[-9,-35.2,'point',40],[-7.6,-32,'carry',30],[-3.6,-32.2,'carry',200],[.6,-31.2,'hammer',150],[-12.9,-33.6,'signal',60],[-2.4,-35.8,'clipboard',300],[-1.5,-36.4,'talk',120],[5.4,-32.4,'carry',90]])man('worker2000',x,y,undefined,{act,face:f,from:3.67,to:3.845})
 }

 // ---- 1998-2000: Phase Two on the slope behind
 {const g=ground(4.85),[mx,my]=CRANE2,z0=site.ground(mx,my,4.85),H1=48,H2=66.5,kn=new Kit({name:'nets',seed:351,detail,style:'show'}),b=z=>.02+.9*sat((z-13)/40.5),low=Math.min(...P2.map(q=>g(...q)))
  // The decks round the block are cast first and carry it all. Over the glass passage and the canopy of the front and over the stair house
  // in the yard the poles start higher up. Measured along and out from each side.
  const by=(s,x,y)=>{const a=P2[s],b=P2[(s+1)%4],d=unit(a,b);return [(x-a[0])*d[0]+(y-a[1])*d[1],(x-a[0])*d[1]-(y-a[1])*d[0]]}
  // At the uphill end the poles keep clear of the bay that stands out there; along the road they rest on the porch and on the roof over the machines.
  const Q2=[P2[0],P2[1],[-44.77,38.89],[-59.87,25.77]]
  const roofs=(x,y)=>{let [t,o]=by(0,x,y);if(o>0&&o<6.2&&t>8.7&&t<11.7)return 34.72;if(o>0&&o<5.8&&t>12.9&&t<18.6)return 26.9;[t,o]=by(3,x,y);if(o>0&&o<2.2&&t<17.2)return t<8.8?28.42:o<1.2?25.9:26.46;[t,o]=by(2,x,y);if(o>0&&o<1.74&&t>0)return 19.84;[t,o]=by(1,x,y);return o>.45&&t>16&&t<28.8?24.84:g(x,y)-.06}
  const SQUAD=[[0,.3,9,'reach'],[0,.7,17,'tie'],[1,.25,13,'reach'],[1,.6,17,'hammer'],[2,.5,13,'reach'],[3,.3,9,'tie'],[3,.7,17,'reach']]
  when(make('scaffold, Phase Two',352,k=>{scaffold(k,Q2,{closed:true,z0:low,top:53,foot:g,above:roofs,lift:1.78,rows:[.74,1.5],bay:1.6,n:4,knots:0,putlog:2,brace:7,pal:PALE,over:.6,boards:'cane',deck:j=>j%4===1?.8:0,ahead:4,feet:SQUAD});for(const [z,l] of [[27,[Q2[1],Q2[2],Q2[3],Q2[0]]],[36.2,[...Q2,Q2[0]]],[45.2,[Q2[0],Q2[1]]]])fan(k,kn,l,z,{b:b(z)+.04,o0:1.6,out:2.4,colour:'#6d8f9a',pal:PALE})},{bamboo:true}),4.738,4.942,4.962,4.996,{spread:.05,lift:2.5})
  {const p=[...offset(Q2,1.72,true)];p.push(p[0]);sheeting(kn,p,14,53.2,{born:b,colour:['#7c9f8d','#87a797','#769a93'],belly:.17,keep:(c,j,z,x,y)=>{if(z<roofs(x,y)-.4||z<28&&hypot(x+30.6,y-10.1)<1.6)return false;const s=c%62,h=Math.abs(sin(c*4.1+j*9.7)*917.3)%1;return h>.09&&Math.abs(sin((s>>2)*2.1+j*.9))>.17}});when(net(kn,'nets, Phase Two',.48),4.748,4.947,4.96,4.994,{spread:.03})}
  const mast=make('crane mast, Phase Two',353,k=>{k.piece({birth:0},()=>k.use('concrete','#9b978d',()=>k.box(mx-2.6,my-2.6,z0-1.2,mx+2.6,my+2.6,z0+.35,'')));const n=round((H2-.35-z0)/3),b0=z0+.35,h=(H2-.35-b0)/n;for(let i=0;i<n;i++)k.piece({birth:.02+.95*i/n},()=>k.use('paint',YEL,()=>k.frame(mx,my,0,41.2,()=>column(k,.78,b0+i*h,b0+(i+1)*h,{step:1.5,r:.075}))))})
  // the ties wait for the slabs they bear on
  when(make('crane ties',361,k=>{for(const [b,z] of [[.02,27.96],[.9,42.71]])k.piece({birth:b},()=>k.use('steel','#a04a32',()=>{k.frame(mx,my,z,41.2,()=>{for(const s of [-1,1]){k.box(-1.05,s*.92-.07,-.12,1.05,s*.92+.07,.12,'');k.box(s*.92-.07,-.92,-.12,s*.92+.07,.92,.12,'')}});for(const [a,e] of [[[mx-1.1,my+.5],[-31.7,23.9]],[[mx-.3,my-1.1],[-28.3,20.05]],[[mx-1,my-.6],[-30.2,22.2]]])bar(k,[...a,z],[...e,z],.08)}))},{style:'slide'}),4.826,4.893,4.965,4.971,{spread:.1,lift:1.5})
  const head=make('crane, Phase Two',354,k=>hammerHead(k,YEL)),cart=make('trolley',355,trolley,{parent:head.group}),fall=rope('hoist rope',356,[[[-.35,-.1,0],[-.35,-.1,-1]],[[-.35,.1,0],[-.35,.1,-1]],[[.35,-.1,0],[.35,-.1,-1]],[[.35,.1,0],[.35,.1,-1]]],cart.group),hook=make('hook',357,k=>hookBlock(k,'#c9a63a',.9),{parent:cart.group}),load=make('skip on the hook',358,skipLoad,{parent:hook.group}),load2=make('beam on the hook',359,k=>{k.piece({birth:.1},()=>{k.use('timber','#8a6f4a',()=>{for(let i=0;i<7;i++)log(k,-1.9,-.6,-4.2+i*.1,1.9,.6,-4.13+i*.1,'')});k.use('steel','#54595b',()=>{for(const x of [-1.3,1.3])for(const s of [-.6,.6])bar(k,[0,0,-1.3],[x,s,-3.5],.012)})})},{parent:hook.group})
  head.group.position.copy(S(mx,my,H1));const pick=[59.5/DEG+Math.PI*0,14.6],aims=[[226,17],[181,24.5],[152,19],[205,27],[168,31]].map(([a,r])=>[a/DEG,r]),gp=g(mx+cos(pick[0])*pick[1],my+sin(pick[0])*pick[1])
  anchorsLive.hook2=[mx,my,H1]
  moving.push((p,t)=>{const v=p<4.717||p>4.968?0:min(1,(p-4.717)/.012)*(1-sat((p-4.956)/.012)),H=mix(H1,H2,smoother(4.832,4.868,p)),m=min(sat((p-4.704)/.012),1-sat((p-4.968)/.012));mast.set(m>0?max(.001,m*(H-z0)/(H2-z0)):0,{spread:.03,lift:5});head.set(v,{spread:.12,lift:6});if(!v)return;const run=v>=1?1:0;cart.set(run);fall.set(run);hook.set(run)
   const T0=128,c=floor(t/T0),u=t/T0-c,[a1,r1]=aims[((c%5)+5)%5],s=smoother(.34,.6,u)-smoother(.76,.97,u),top=H-4,low=gp+5,up=smoother(.08,.4,u)-smoother(.82,.985,u),deck=min(top-8,max(24,15.2+36.7*sat((p-4.73)/.2))),set=smoother(.6,.68,u)-smoother(.74,.8,u),r=mix(pick[1],r1,s),a=mix(pick[0],a1,s),z=mix(low,top-4,up)-set*max(0,top-4-deck-5.4)
   head.group.position.y=H;head.group.rotation.y=a;cart.group.position.set(r,SADDLE-.08,0);const l=max(.5,H+SADDLE-.3-z);fall.group.position.y=-.2;fall.group.scale.y=l;hook.group.position.y=-.2-l;hook.group.rotation.y=-a+.7+.12*sin(t*.31);const on=run&&u<.735;load.set(on&&c%2?1:0);load2.set(on&&!(c%2)?1:0);const q=anchorsLive.hook2;q[0]=mx+cos(a)*r;q[1]=my+sin(a)*r;q[2]=z-.9*1.45})
  when(make('site of 1998',360,k=>{const put=(b,x,y,fn)=>k.piece({birth:b},()=>fn(x,y,g(x,y)-.08));put(.1,-17.6,24.6,(x,y,z)=>cabin(k,x,y,z+.1,12,{colour:'#6f8f9f'}));put(.2,-20.6,33.8,(x,y,z)=>rods(k,x,y,z+.1,50,{L:9,n:5,m:2}));put(.26,-24.8,30.6,(x,y,z)=>pile(k,x,y,z+.1,48,{L:4,w:.1,t:.1,n:12,m:6}));put(.3,-23.4,20.6,(x,y,z)=>canes(k,x,y,z+.1,12,{L:6.4,n:12,m:4,pal:PALE}));put(.34,-19,29.4,(x,y,z)=>pile(k,x,y,z+.1,30,{L:2.44,w:1.22,t:.018,n:1,m:22,pal:['#8a6f4a','#96794f']}))},{bamboo:true}),4.757,4.772,4.966,4.99,{spread:.2,lift:3}) // the yard is there before anything is stored on it
  const l=offset(Q2,.9,true),P=(s,t)=>[mix(l[s][0],l[(s+1)%4][0],t),mix(l[s][1],l[(s+1)%4][1],t),atan2(l[(s+1)%4][1]-l[s][1],l[(s+1)%4][0]-l[s][0])*DEG];for(const [s,t,j,act] of SQUAD){const [x,y,a]=P(s,t),z=low+1.78*(j+1)+.17;man('worker2000',x,y,z,{act,face:a+90,from:4.738+.2*sat((z-13)/40)+.01,to:4.962+.034*sat((53-z)/40)-.004})}
  for(const [x,y,act,f] of [[-21.6,31,'signal',200],[-22.6,33.4,'carry',30],[-19.4,27.6,'clipboard',160],[-23.8,29,'carry',90]])man('worker2000',x,y,undefined,{act,face:f,from:4.77,to:4.965})
 }

 // ---- 2006-07: Phase Three. Two flat-topped cranes climb inside the steel; dark green nets, a red hoist, fans and hanging platforms follow
 const welds=[]
 {const g=ground(5.6)
  const crane=(tag,seed,{uv,colour,white,jib,back,sections,ring,pick,aims,T0,late,rise,fall:down,key,off,foot})=>{
   const [x,y]=toXY(...uv),root=new T.Group(),lift=new T.Group();root.name='climbing crane '+tag;root.position.copy(S(x,y,0));root.rotation.y=41/DEG;engine.scene.add(root);root.add(lift)
   const mast=make('mast '+tag,seed,k=>{for(let i=0;i<sections;i++)k.piece({birth:.03+.9*(sections-1-i)/sections},()=>k.use('paint',colour,()=>column(k,.92,-SEC*(i+1),-SEC*i-(i?0:.35),{step:SEC/2,r:.085})));
    // while it rests, the foot of the taller mast lies with two beams across the opening of a deck
    if(foot)k.piece({birth:.02},()=>k.use('steel','#8a4a35',()=>{const z=-SEC*sections;for(const s of [-.92,.92]){k.box(-1.95,s-.12,z-.37,1.95,s+.12,z-.02,'');k.box(s-.1,-.8,z-.33,s+.1,.8,z-.06,'')}}))},{parent:lift})
   const head=make('crane '+tag,seed+2,k=>flatTop(k,colour,{jib,back,white}),{parent:lift}),cart=make('trolley '+tag,seed+3,trolley,{parent:head.group}),fall=rope('hoist ropes '+tag,seed+5,[-.35,.35].flatMap(q=>[-.1,.1].map(e=>[[q,e,0],[q,e,-1],.016])),cart.group),hook=make('hook '+tag,seed+6,k=>hookBlock(k,'#c4a236',1.05),{parent:cart.group}),steel=make('beam '+tag,seed+7,beamLoad,{parent:hook.group}),pane=make('panel '+tag,seed+8,glassLoad,{parent:hook.group})
   // what carries it: a grillage and jacking cage on the old roof, then a collar on every second floor
   const seat=make('seat '+tag,seed+9,k=>k.frame(x,y,0,41,()=>{k.piece({birth:.05},()=>k.use('steel','#8a4a35',()=>{for(const s of [-1.05,1.05]){k.box(-3.6,s-.2,70.2,3.6,s+.2,70.75,'');k.box(s-.2,-3.2,70.36,s+.2,3.2,70.88,'')}}));k.piece({birth:.4},()=>k.use('paint','#4d6f86',()=>{for(const a of [-1.32,1.32])for(const e of [-1.32,1.32])k.box(a-.09,e-.09,70.75,a+.09,e+.09,75.1,'');for(const z of [71.4,73.2,75])for(const s of [-1.32,1.32]){k.box(-1.4,s-.07,z,1.4,s+.07,z+.16,'');k.box(s-.07,-1.4,z,s+.07,1.4,z+.16,'')}for(const s of [-1.32,1.32]){bar(k,[-1.3,s,71.5],[1.3,s,73.2],.05);bar(k,[s,-1.3,73.3],[s,1.3,75],.05)}}))}),{style:'drop'})
   const belts=make('collars '+tag,seed+10,k=>k.frame(x,y,0,41,()=>{for(let n=0;n<=18;n+=2)k.piece({birth:.02+.93*n/18},()=>k.frame(0,0,FLOOR(n),0,()=>collar(k,.92,3.4)))}),{style:'pop'})
   const P=[atan2(pick[1]-y,pick[0]-x),hypot(pick[0]-x,pick[1]-y)],turn=v=>{while(v>PI)v-=2*PI;while(v<-PI)v+=2*PI;return v},A=aims.map(q=>{const e=toXY(...q);return [P[0]+turn(atan2(e[1]-y,e[0]-x)-P[0]),max(5.5,hypot(e[0]-x,e[1]-y))]}),gz=g(...pick),live=anchorsLive[key]=[x,y,ring(5.7)],live2=anchorsLive[key+'Jib']=[x,y,ring(5.7)]
   moving.push((p,t)=>{const v=p<=rise[0]||p>=down[1]?0:min(sat((p-rise[0])/(rise[1]-rise[0])),1-sat((p-down[0])/(down[1]-down[0]))),on=v>0;root.visible=on;seat.set(p<=rise[0]?0:sat((p-rise[0])/.008)*(1-sat((p-off)/.012)),{spread:.3,lift:3});belts.set(p<5.84||p>=down[1]?0:sat((newest(p)-FLOOR(0)-.6)/64)*(p>down[0]?sat((v-.06)/.36):1),{spread:.05,lift:1});if(!on)return
    // it is built up mast first, then the jib in lengths, and leaves in the opposite order
    const R=ring(p);lift.position.y=R;mast.set(max(.001,sat(v/.42)),{spread:.12,lift:7});head.set(sat((v-.36)/.6),{spread:.12,lift:7});const run=v>.985?1:0;cart.set(run);fall.set(run);hook.set(run)
    const u=(t+late)/T0,c=floor(u),f=u-c,[a1,r1]=A[((c%A.length)+A.length)%A.length],s=run?smoother(.34,.6,f)-smoother(.78,.97,f):.5,r=mix(P[1],r1,s),a=mix(P[0],a1,s)
    head.group.rotation.y=a-41/DEG;cart.group.position.set(r,SADDLE-.08,0)
    const N=newest(p)+(p>6.24?4:0),low=gz+5.4,high=min(N+11,R-1.5),z=mix(low,high,smoother(.08,.42,f)-smoother(.83,.985,f))-(high-N-5.1)*(smoother(.6,.69,f)-smoother(.75,.81,f)),l=max(.6,R+SADDLE-.3-z)
    fall.group.position.y=-.2;fall.group.scale.y=l;hook.group.position.y=-.2-l;hook.group.rotation.y=-a+.35*sin(c*2.3)+.1*sin(t*.27+c);const full=run&&p>5.775&&f>.02&&f<.735;steel.set(full&&p<6.262?1:0);pane.set(full&&p>=6.262?1:0)
    live[0]=x+cos(a)*r;live[1]=y+sin(a)*r;live[2]=z-1.6;live2[0]=live[0];live2[1]=live[1];live2[2]=R+SADDLE})}
  // The yellow one stood on the old roof first and left before the frame was complete, the red one stayed until October 2007. Their circles of work are kept apart.
  crane('A',401,{uv:[12.3,11.7],colour:'#c29a30',jib:45,back:13,sections:8,ring:p=>ringAt(p),pick:[-24.5,-43.6],aims:[[3,6],[20,4],[13,3.4],[-2,10],[17,6.4]],T0:150,late:31,rise:[5.6,5.64],fall:[6.17,6.21],key:'hookA',off:5.88})
  crane('B',421,{uv:[35.7,11.9],colour:'#a03a2e',white:true,jib:60,back:15,sections:13,ring:p=>ringAt(p,107.8,-1,8.3),pick:[-11,-37.6],aims:[[44,6],[28,5],[35,2.6],[47,7],[24.6,6]],T0:172,late:96,rise:[5.7,5.77],fall:[6.69,6.74],key:'hookB',off:5.888,foot:1})
  // two light derricks and a small swinging crane on the new roof lift the last panels, where the photograph of 28 October 2007 has them
  for(const [i,[u,v,L,lean,q]] of [[10,4.6,20.5,.17,14],[32.8,-1.6,26,.1,-22]].entries()){const [x,y]=toXY(u,v);when(make('roof derrick '+(i+1),431+i,k=>k.frame(x,y,143.72,41+q,()=>derrickJib(k,L,lean,'#a9a08a'))),6.742+i*.004,6.752+i*.004,6.888,6.902,{spread:.3,lift:5})}
  when(make('roof crane',433,k=>k.frame(-5.6,-10.2,143.72,62,()=>{const c='#b0843a';k.piece({birth:.05},()=>k.use('concrete','#97938a',()=>k.box(-.95,-.95,0,.95,.95,.7,'')));k.piece({birth:.2},()=>k.use('paint','#cbc4b2',()=>column(k,.36,.7,10.4,{step:1,r:.06,steps:false})))
   k.piece({birth:.5},()=>{k.use('paint',c,()=>{k.box(-.6,-.5,10.4,.6,.5,10.62,'');for(const y of [-.4,.4]){bar(k,[.45,y,10.6],[-.15,y*.3,14.6],.05);bar(k,[-.55,y,10.6],[-.15,y*.3,14.6],.05)}});k.use('panel','#d5d1c4',()=>k.box(-.5,-.95,10.7,.5,-.12,12.3,''));k.use('iron','#4e5658',()=>k.box(-1.7,-.45,10.45,-.6,.45,11.3,''))})
   k.piece({birth:.7},()=>k.use('paint',c,()=>{for(let i=0;i<6;i++){const p=t=>[.5+5*t,0,10.7+3.3*t],a=p(i/6),b=p((i+1)/6),w=.24*(1-i/9);for(const y of [-w,w]){bar(k,[a[0],y,a[2]],[b[0],y,b[2]],.04);bar(k,[a[0],y,a[2]],[b[0],0,b[2]+.34],.018)}bar(k,[a[0],0,a[2]+.34],[b[0],0,b[2]+.34],.034)}}))
   k.piece({birth:.86},()=>k.use('steel','#5a6163',()=>{bar(k,[-.15,0,14.5],[5.4,0,14.2],.016);bar(k,[5.45,0,13.9],[5.45,0,3.4],.012);k.box(5.33,-.1,2.9,5.57,.1,3.4,'')}))})),6.72,6.735,6.88,6.896,{spread:.3,lift:4})

  // ---- the old roof edge: a netted platform from the end of 2005, then a hoarding round the first new storey
  const edge=eased(P1.slice(0,6).concat([[3.2,-6.6]]),2.2),GREEN=['#385a56','#3d605c','#345450'],flare=(kn,o0,z0,o1,z1,born)=>{const A=offset(edge,o0),B=offset(edge,o1);let c=0;for(let i=0;i<edge.length-1;i++){const L=dist(B[i],B[i+1]),n=max(1,round(L/1.8));for(let j=0;j<n;j++,c++)kn.piece({birth:born(i/edge.length)},()=>kn.use('net',pick(kn,GREEN),()=>{const P=(u,v)=>{const t=(j+u)/n,w=.12*sin(PI*u)*sin(PI*v),p=at2(at2(A[i],A[i+1],t),at2(B[i],B[i+1],t),v);return [p[0],p[1],mix(z0,z1,v)-w]};for(let x=0;x<2;x++)for(let y=0;y<2;y++){const q=[[x/2,y/2],[x/2+.5,y/2],[x/2+.5,y/2+.5],[x/2,y/2+.5]];kn.face(q.map(e=>P(...e)),{uv:q.map(([u,v])=>[(c+u)*1.8,mix(z0,z1,v)])})}}))}}
  {const kn=new Kit({name:'nets',seed:471,detail,style:'show'});flare(kn,.55,67.45,2.75,69.35,t=>.1+.7*t);const rim=offset(edge,2.75);sheeting(kn,rim,69.35,70.75,{born:()=>.5,colour:GREEN,row:1.4,belly:.05,m:2})
   when(make('platform at the old roof',472,k=>{const A=offset(edge,-.1),B=offset(edge,2.7);let c=0;for(let i=0;i<edge.length-1;i++){const L=dist(B[i],B[i+1]),n=max(1,round(L/2.4));for(let j=0;j<n;j++,c++){const a=at2(A[i],A[i+1],j/n),b=at2(B[i],B[i+1],j/n),e=at2(A[i],A[i+1],(j+1)/n),f=at2(B[i],B[i+1],(j+1)/n),t=.02+.7*(i+j/n)/edge.length
     k.piece({birth:t},()=>k.use('steel','#7a8083',()=>{bar(k,[...a,69.3],[...b,69.3],.05);bar(k,[...a,67.2],[...b,69.26],.045);bar(k,[...b,69.3],[...b,70.85],.028)}));k.piece({birth:t+.05},()=>k.use('timber',pick(k,FIR),()=>{for(let q=0;q<3;q++){const w=[.16+q*.29,.42+q*.29],G=(s,m)=>at2(s?e:a,s?f:b,m);k.face([[...G(0,w[1]),69.4],[...G(1,w[1]),69.4],[...G(1,w[0]),69.4],[...G(0,w[0]),69.4]]);k.face([[...G(0,w[0]),69.35],[...G(1,w[0]),69.35],[...G(1,w[1]),69.35],[...G(0,w[1]),69.35]]);k.face([[...G(0,w[1]),69.35],[...G(1,w[1]),69.35],[...G(1,w[1]),69.4],[...G(0,w[1]),69.4]])}}));k.piece({birth:t+.08},()=>cane(k,PALE,[...b,70.35],[...f,70.35],.03,{n:4}))}}}),5.6,5.635,6.345,6.37,{spread:.1,lift:1.5})
   when(net(kn,'nets, platform',.12),5.606,5.64,6.34,6.362,{spread:.06})}
  {const kn=new Kit({name:'nets',seed:473,detail,style:'show'}),rim=offset(edge,2.2);sheeting(kn,rim,67.8,73.1,{born:z=>.05+.5*(z-67)/9,colour:GREEN,row:2.65,belly:.1});sheeting(kn,rim,73.1,75.4,{born:()=>.8,colour:GREEN,row:2.3,belly:.1,keep:c=>Math.abs(sin(c*12.9)*437.5)%1>.22})
   when(net(kn,'nets, first storey',.1),5.768,5.79,6.33,6.36,{spread:.08});when(make('hoarding posts',474,k=>{for(let i=0;i<rim.length-1;i++){const L=dist(rim[i],rim[i+1]),n=max(1,round(L/1.8));for(let j=0;j<n;j++){const p=at2(rim[i],rim[i+1],j/n);k.piece({birth:.1+.7*(i+j/n)/rim.length},()=>cane(k,PALE,[p[0],p[1],69.4],[p[0],p[1],75.3+k.rand()*.8],.036,{n:4}))}}},{bamboo:true}),5.765,5.785,6.335,6.365,{spread:.1,lift:2})}

  // ---- nets. The old walls are wrapped in June and July 2006, the bay by the drive first; the new storeys follow the frame three floors behind the
  // steel, on single bamboo standards. In spring 2007 the six lowest new storeys are opened for the first glass; the rest is struck in May and June.
  const mid=[-17.6,-17.27],WRAP=[[[mid,[-16.6,-16.4],[-3.95,-16.4],[-2.9,-7.9],[3.16,-8.2],[3.39,1.4]],5.766,5.783],[[...P1.slice(0,2),mid],5.784,5.8]]
  for(const [i,[l,a,b]] of WRAP.entries()){const kn=new Kit({name:'nets',seed:451+i,detail,style:'show'});sheeting(kn,offset(eased(l,2.2),1.62),16.4,70.4,{born:z=>.02+.92*(z-16)/55,colour:GREEN,row:3.6,bay:2.4,belly:.12,m:2,keep:(c,j,z,x,y)=>z>footing(x,y)-2.6});when(net(kn,'nets, old walls '+(i+1),.1),a,b,6.31,6.4,{spread:.04})}
  const skin2=eased(FACE,1.6),reach=p=>FLOOR(storeys(p)-3)+(p>6.2?10.6*sat((p-6.2)/.045):0)
  {const kn=new Kit({name:'nets',seed:453,detail,style:'show'}),h=z=>.02+.93*sat((z-73.4)/72.6);sheeting(kn,offset(skin2,1.2),73.4,146,{born:h,colour:GREEN,row:3.51,bay:2.5,belly:.12,m:2})
   const poles=make('scaffold, new storeys',454,k=>scaffold(k,skin2,{rows:[1.08],bay:2.5,lift:3.51,z0:70.6,top:147.4,n:4,knots:0,brace:0,over:.5,len:7.2,pal:PALE,r:.042,born:z=>.02+.93*sat((z-74)/74)}),{bamboo:true}),cloth=net(kn,'nets, new storeys',.1)
   moving.push(p=>{const on=p>5.86&&p<6.42,go=1-sat((p-6.3)/.12),r=reach(p);cloth.set(on?min(1,sat((r-73.4)/72.6))*go:0,{spread:.02});cloth.uniforms.uNet.value.x=p<6.165?-99:mix(73.2,94.6,sat((p-6.165)/.07));poles.set(on?sat((min(147.4,r+6.5)-74)/73.4)*(1-sat((p-6.315)/.11)):0,{spread:.03,lift:3})})}
  // the standards rest on steel brackets bolted to the old wall head
  when(make('scaffold brackets',456,k=>{const A=offset(skin2,-.7),B=offset(skin2,1.28);for(let i=0;i<skin2.length-1;i++){const n=max(1,round(dist(B[i],B[i+1])/2.5));for(let j=0;j<n;j++){const a=at2(A[i],A[i+1],(j+.5)/n),b=at2(B[i],B[i+1],(j+.5)/n);k.piece({birth:.02+.9*(i+j/n)/skin2.length},()=>k.use('steel','#7a8083',()=>{bar(k,[...a,70.44],[...b,70.44],.05);bar(k,[...a,69.25],[...b,70.4],.042)}))}}}),5.846,5.86,6.424,6.436,{spread:.1,lift:1.5})
  // toward the hill only the topmost floors have nets along their edges, until the dark walls close them
  {const kn=new Kit({name:'nets',seed:455,detail,style:'show'});sheeting(kn,offset(eased(TALL.slice(0,5),1.6),.04),FLOOR(0),FLOOR(20),{born:z=>.02+.93*(z-73.4)/70.2,row:3.51,belly:.12,m:2,colour:['#3f6759','#3a6053','#466f60'],keep:(c,j)=>{const h=Math.abs(sin((c>>2)*5.3+(j>>1)*3.1)*713.7)%1;return h<.5&&Math.abs(sin(c*7.7+j*2.3)*91.7)%1>.07}})
   const veil=net(kn,'edge nets',.45);moving.push(p=>{const n=storeys(p);veil.set(p<5.86||p>6.36?0:sat((n-3.4)/21.5+.23*sat((p-6.258)/.03)),{spread:.02});veil.uniforms.uNet.value.x=p<6.25?FLOOR(n-6.5):mix(FLOOR(13.5),FLOOR(20),sat((p-6.25)/.1))})}
  for(const [i,z,l,o0,a,b] of [[0,56,eased(P1,2.2),1.62,5.802,6.36],[1,94.4,skin2,1.1,5.962,6.645],[2,110,skin2,1.1,6.05,6.335],[3,126,skin2,1.1,6.19,6.315]]){const kf=new Kit({name:'nets',seed:461+i,detail,style:'show'}),f=make('catch-fan '+(i+1),464+i,k=>fan(k,kf,l,z,{b:.05,o0,out:2.5,rise:1.7,pal:PALE,colour:'#4c5f4a'}),{bamboo:true});when(f,a,a+.012,b,b+.018,{spread:.5,lift:2.5});when(net(kf,'fan nets '+(i+1),.25),a+.005,a+.015,b-.004,b+.01,{spread:.3})}
  // a yellow board on the main face; its lettering cannot be read in any picture, so it stays blank
  when(make('board on the frame',457,k=>k.frame(FRONT[0],FRONT[1],0,41,()=>{const u0=8.3,z0=127.9,y=-1.5;for(let i=0;i<4;i++)for(let j=0;j<2;j++)k.piece({birth:.3+.05*(i+j*4)},()=>k.use('paint',['#c4a03a','#bf9a34','#c9a642'][(i+j*2)%3],()=>k.box(u0+i*2.1+.008,y,z0+j*2.55+.008,u0+i*2.1+2.092,y+.03,z0+j*2.55+2.542,'')));for(let i=0;i<=4;i++)k.piece({birth:.05+.03*i},()=>k.use('steel','#7a8083',()=>{const u=min(u0+8.36,max(u0+.04,u0+i*2.1));k.box(u-.035,y+.03,z0-.2,u+.035,y+.1,z0+5.2,'');for(const z of [FLOOR(16),FLOOR(17)])k.box(u-.03,y+.1,z-.4,u+.03,.5,z-.33,'')}))})),6.19,6.21,6.752,6.797,{spread:.5,lift:-3})
  // low hoarding on the new roof behind the left half of the front, seen in October 2007
  {const kn=new Kit({name:'nets',seed:458,detail,style:'show'}),l=[toXY(.2,.7),toXY(22.6,.7)];sheeting(kn,l,145.8,148.6,{born:()=>.3,colour:['#456d60','#4d7768'],row:2.8,belly:.08});when(net(kn,'net on the new roof',.12),6.3,6.32,6.872,6.89,{spread:.3});when(make('posts on the new roof',459,k=>{for(let i=0;i<=10;i++){const p=at2(l[0],l[1],i/10);k.piece({birth:.1+.05*i},()=>k.use('steel','#8b9092',()=>{bar(k,[p[0],p[1],143.7],[p[0],p[1],148.7],.03);const q=at2(toXY(.2,2.6),toXY(22.6,2.6),i/10);bar(k,[q[0],q[1],143.75],[p[0],p[1],147],.025)}))}}),6.295,6.31,6.878,6.892,{spread:.3,lift:2})}

  // ---- Hoist on the hill side, at the edge of the bay that stays open for goods. It stands on the roof of the deeper foot, close enough for the
  // cage to open straight onto the slabs. Place, landings, standpipe and the orange-yellow baskets are read from the photograph of 3 September 2007.
  const [hx,hy]=HOIST3,z0=30.47,top=147.4,HD=-139.05,RUST='#8c3a2c',wallAt=(d,o)=>[-26-.7553*d-.6554*o,5.3-.6554*d+.7553*o]
  const track=make('hoist mast, Phase Three',441,k=>hoistMast(k,hx,hy,z0,top,HD,{back:1.82,c:RUST,base:false})),car=make('hoist cage P3',442,k=>k.frame(-1.22,0,0,0,()=>cage(k,'#b5321f')));car.group.position.copy(S(hx,hy,z0));car.group.rotation.y=HD/DEG
  when(make('hoist grillage',444,k=>k.frame(hx,hy,0,HD,()=>k.piece({birth:.2},()=>k.use('steel','#8a4a35',()=>{for(const s of [-.42,.42])k.box(s-.1,-.32,30.4,s+.1,1.5,30.66,'');for(const y of [-.24,.36])k.box(-1.7,y-.09,30.66,1,y+.09,30.82,'')})))),5.612,5.62,6.686,6.692,{lift:1.5})
  moving.push((p,t)=>{const H=p<5.86?72.4:min(top,max(72.4,newest(p)-4+(p>6.2?8*sat((p-6.2)/.05):0))),h=p<=5.62||p>=6.685?0:p<5.86?(72.4-z0)*sat((p-5.62)/.05):(H-z0)*(1-sat((p-6.655)/.03));track.set(h/(top-z0),{spread:.02,lift:5});const on=p>5.68&&p<6.654?1:0;car.set(on);if(!on)return
   const u=(t/52+.37)%1,q=smoother(.05,.45,u)-smoother(.55,.95,u);car.group.position.y=32.6+max(0,H-6-32.6)*(.66+.3*sin(floor(t/52)*1.9))*q})
  const basket=(k,d,w,load)=>k.frame(...wallAt(d,0),0,HD,()=>{const o=-1.95;k.use('steel','#7a8083',()=>{for(const q of [.25,w-.25])k.box(q-.06,o,-.02,q+.06,1.5,.12,'')});k.use('timber','#a08a64',()=>k.box(0,o,.12,w,.35,.17,''))
   k.use('paint','#e0921c',()=>{for(const [a,b,c,e] of [[0,o-.03,w,o],[0,o,.03,.2],[w-.03,o,w,.2]])k.box(a,b,.17,c,e,.98,'');for(const h of [1.16,1.42]){bar(k,[0,o,h],[w,o,h],.03);for(const q of [0,w])bar(k,[q,o,h],[q,.2,h],.03)}for(let i=0;i<=4;i++)k.box(w*i/4-.03,o-.05,.05,w*i/4+.03,o-.01,1.46,'');for(const q of [.02,w-.02]){k.box(q-.04,.1,.1,q+.04,.18,2.5,'');}k.box(0,.1,2.42,w,.18,2.5,'')})
   k.use('steel','#5a6163',()=>{for(const q of [.25,w-.25])bar(k,[q,o+.1,1.3],[q,.4,3.1],.018)})
   if(load)k.use('timber','#b59a68',()=>{for(let i=0;i<4;i++)k.box(-.4+i*.07,o+.25,.2+i*.16,w+.35-i*.09,-.15,.32+i*.16,'')})})
  const landings=(name,seed,l,i0,i1,o0,o1)=>when(make(name,seed,k=>{for(const [n,d,w,load] of l)k.piece({birth:.03+.9*n/19},()=>k.frame(0,0,73.45+n*3.51,0,()=>basket(k,d,w,load)))}),i0,i1,o0,o1,{spread:.04,lift:2})
  landings('loading platforms',443,LANDINGS[0],5.905,6.262,6.622,6.652)
  landings('loading platforms, moved on',445,LANDINGS[1],5.905,6.262,6.36,6.5)
  // white standpipe of the works beside it, with a coupling at every length
  {const [px,py]=wallAt(21.9,.06);when(make('standpipe',446,k=>{for(let i=0;i<27;i++){const a=66+i*2.97;k.piece({birth:.02+.95*i/27},()=>{k.use('plastic','#d9d5c8',()=>{k.cylinder(px,py,a,a+2.97,.075,.075,8,{caps:false});k.cylinder(px,py,a+2.8,a+3.04,.115,.115,8,{caps:true})})})}},{style:'drop'}),5.905,6.272,6.625,6.66,{spread:.03,lift:3})}

  // ---- hanging platforms with two men each. The upper ones hang from the new roof and work on the new storeys, the lower ones from the open plant floor
  const SPOTS=[...[4.2,11,17.8,24.4].map((s,i)=>({x:mix(-37.09,-16.6,s/27.16),y:mix(-34.23,-16.4,s/27.16),deg:41.03,L:5.6,ph:[.1,.5,.3,.62][i]})),{x:-10.3,y:-16.4,deg:0,L:6,ph:.4},{x:-49.9,y:-24.7,deg:-48.9,L:6.4,ph:.2}]
  const davits=(name,seed,z,h)=>make(name,seed,k=>{SPOTS.forEach((s,i)=>k.piece({birth:.1+i*.1},()=>k.frame(s.x,s.y,z,s.deg,()=>{for(const e of [-1,1]){const u=e*(s.L/2-.1);k.use('paint','#c2952c',()=>{k.box(u-.06,-.98,h,u+.06,3.2,h+.18,'');k.box(u-.05,.6,.05,u+.05,.7,h,'');k.box(u-.05,2.7,.05,u+.05,2.8,h,'');k.box(u-.35,.54,0,u+.35,.76,.06,'');bar(k,[u,.65,.1],[u,2.75,h],.03)});k.use('concrete','#97938a',()=>k.box(u-.3,2.55,.06,u+.3,3.15,.6,''))}})))})
  for(const [tier,{base,h,from,to,at,z0,z1}] of [{base:143.85,h:2.24,from:6.262,to:6.905,at:glassAt,z0:72.6,z1:143.85-5.4},{base:70.25,h:1.1,from:6.43,to:6.912,at:glassLow,z0:16,z1:70.25-4.4}].entries()){
   when(davits(tier?'davits, plant floor':'davits, roof',477+tier,base,h),from-.01,from,to,to+.012,{spread:.2,lift:2})
   const LEVEL=(s,p)=>{const q=(at(p)-z0)/7.02+s.ph,m=floor(q);return z0+7.02*(m-s.ph+smoother(.72,1,q-m))-1.1}
   SPOTS.forEach((s,i)=>{const b=make('hanging platform '+(tier*6+i+1),481+i+tier*6,k=>cradle(k,s.L)),line=make('platform ropes '+(tier*6+i+1),493+i+tier*6,k=>k.piece({birth:.1},()=>k.use('steel','#5a6163',()=>{for(const e of [-1,1])for(const q of [-.3,-.42])bar(k,[e*(s.L/2-.1),q,0],[e*(s.L/2-.1),q,1],.011)})),{parent:b.group}),a=s.deg/DEG,o=[s.x+sin(a)*.5,s.y-cos(a)*.5],put=z=>min(z1,max(z0+.3,z));b.group.rotation.y=a;line.group.position.y=2.05
    moving.push(p=>{const on=p>from&&p<to?1:0;b.set(on);if(!on)return;line.set(1);const z=put(LEVEL(s,p));b.group.position.copy(S(o[0],o[1],z));line.group.scale.y=max(.1,base+h-z-2.05)})
    // the men are aboard while it rests at a level
    if(i<5)for(let m=0;m<11;m++){const lo=z0+7.02*(m-s.ph),z=lo-1.05,f=max(from,glassOn(max(z0,lo))),e=min(to,glassOn(lo+5));if(z<z0+.4||z>z1||lo+5>(tier?72.5:145)||e-f<.004)continue;for(const [j,q] of [-1.3,1.1].entries())if((m+j+i)%3)man('worker2000',o[0]+cos(a)*q+sin(a)*.33,o[1]+sin(a)*q-cos(a)*.33,z,{act:['reach','hammer','signal'][(m+j)%3],face:s.deg+90,from:f+.0005,to:e-.0005})}})}
  // welding: the places where a beam has just met a column
  const JOINTS=[[.4,1.4],[8.4,1.1],[16.2,1.1],[24,1.1],[32,1.1],[40.3,1.1],[50.1,1.8],[45.7,7.1],[-4.9,11.5],[-4.9,19.9],[16.2,9.9],[24,9.9]];for(let n=0;n<=20;n++)for(let i=0;i<4;i++){const [u,v]=JOINTS[(n*5+i*3)%JOINTS.length],[x,y]=toXY(u,v),w=n<10?.0103:.0307;welds.push({at:[x,y-.2,FLOOR(n)-.42],from:floorOn(n)+w*(.24+i*.13),to:floorOn(n)+w*(.85+i*.16)})}
  for(let n=1;n<=17;n+=2)for(const [i,[u,v,f]] of [[13,3.6,-60],[35,2.8,-90],[21,6,200]].entries())if((n+i)%2||i<2){const [x,y]=toXY(u,v),a=floorOn(n+2),w=n<8?.0103:.0307;man('worker2000',x,y,FLOOR(n)+.02,{act:i<2?'signal':'point',face:41+f,from:a+w*2.6,to:a+max(.04,w*4.2)})}
  for(const [u,v,act,f] of [[9,4.6,'signal',-90],[30.4,8.8,'point',-60],[38.8,6.2,'talk',150],[4.4,9.4,'carry',30]]){const [x,y]=toXY(u,v);man('worker2000',x,y,70.22,{act,face:41+f,from:5.79,to:5.846})}
 }

 const point=(x,y,p)=>[x,y,ground(p)(x,y)]
 return {name:'works',tris,builds:list,lights:[],
  anchors:{...anchorsLive,welds,ringAt,glassAt,newest,derrick:[DERRICK[0],DERRICK[1],ground(1.6)(...DERRICK)+16],gangway:[...RAMP.at(5,2.3),12],yard1931:point(20,-41,1.6),gable1957:[21,GY,20],hoist1:[...toXY(...HOIST1),40],hoist3:[...HOIST3,90],crane2:[...CRANE2,66.5]},
  update({p,time=0}){for(let i=0;i<timed.length;i++){const w=timed[i],v=p<=w[1]||p>=w[4]?0:min(1,(p-w[1])/(w[2]-w[1]))*(p>w[3]?1-(p-w[3])/(w[4]-w[3]):1);w[0].set(v,w[5])}for(let i=0;i<moving.length;i++)moving[i](p,time)}}
}
