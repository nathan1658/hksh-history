// Things on walls, from the cast iron of the 1920s to the cameras of today: pipes, gutters, cables, air conditioners, vents, lamps, sills and hoods, window bars,
// boxes and bells, ladders, laundry and blinds. Everything is drawn in the current local frame of the kit k.
//  x runs right, z up, the wall face is y=0 and the outside is negative y. What takes w as an argument has (x,z) at its lower left corner, as kit.window has;
//  for all others the comment says where (x,z) lies.
//  Every function also takes birth and style, its turn and way of arriving (left out: the kit decides), and y: how deep the wall face lies that it stands on (0),
//  unless its comment gives y another meaning. Each call takes one number from k.rand, whatever the level of detail, so neighbours never change.
//  Lamps return the place of their bulb as [x,y,z]: hand it to k.lamp(...) if the lamp is to shed light after dark.
import {PI,sin,cos,min,max,abs,hypot,rng} from '../engine/util.js'
const {round}=Math,TAU=PI*2,OUT=[0,-1,0],UP=[0,0,1],DOWN=[0,0,-1],VOID='#1c1d1c',low=k=>k.detail<.5
const own=k=>rng(1+Math.floor(k.rand()*4e9))
const put=(k,{birth,style,pivot,y=0},fn)=>{const f=()=>k.piece({birth,style,pivot},()=>k.use(null,null,fn));if(y)k.frame(0,y,0,0,f);else f()}
// The same colour a little lighter or darker.
const dye=(c,f)=>{const n=parseInt(c.slice(1),16);return '#'+[n>>16&255,n>>8&255,n&255].map(v=>round(max(0,min(255,v*f))).toString(16).padStart(2,'0')).join('')}
// ---- vectors and small shapes
const go=(p,d,t)=>[p[0]+d[0]*t,p[1]+d[1]*t,p[2]+d[2]*t],sub=(a,b)=>go(a,b,-1),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>hypot(a[0],a[1],a[2]),unit=a=>{const l=len(a)||1;return [a[0]/l,a[1]/l,a[2]/l]}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],aside=d=>abs(d[2])>.9?[1,0,0]:unit(cross(UP,d))
// Bar through points with mitred corners. r: one radius or one for each point; ends: 1 closes the first, 2 the last, 3 both; flat: sharp edges, for square bars.
function rod(k,P,r,n=6,ends=3,flat=false){
 const m=P.length,D=P.slice(1).map((p,i)=>unit(sub(p,P[i]))),o=n===4?.5:0,R=i=>r.length?r[i]:r;let u=abs(D[0][2])<.9?UP:[1,0,0]
 const Q=P.map((p,i)=>{const a=D[max(0,i-1)],b=D[min(m-2,i)],f=unit(go(a,b,1)),c=max(.45,dot(f,a)),e=unit(sub(b,a));u=unit(go(u,f,-dot(u,f)));const v=cross(f,u)
  return Array.from({length:n},(_,j)=>{const t=(j+o)/n*TAU,d=go([u[0]*cos(t),u[1]*cos(t),u[2]*cos(t)],v,sin(t));return [go(p,c<.999?go(d,e,dot(d,e)*(1/c-1)):d,R(i)),d]})})
 return k.one(()=>{let l=0;for(let i=0;i<m-1;i++){const L=len(sub(P[i+1],P[i])),s=R(i);for(let j=0;j<n;j++){const h=(j+1)%n,a=Q[i][j],b=Q[i][h],c=Q[i+1][h],d=Q[i+1][j];k.face([a[0],b[0],c[0],d[0]],{uv:[[j*s,l],[j*s+s,l],[j*s+s,l+L],[j*s,l+L]],normals:flat?undefined:[a[1],b[1],c[1],d[1]]})}l+=L}
  if(ends&1)k.face(Q[0].map(q=>q[0]).reverse());if(ends&2)k.face(Q[m-1].map(q=>q[0]))})
}
// The corners of a run turned into bends of radius R, s steps each.
const bends=(P,R,s=3)=>P.flatMap((p,i)=>{if(!i||i===P.length-1)return [p];const a=sub(P[i-1],p),b=sub(P[i+1],p),A=unit(a),B=unit(b),c=dot(A,B);if(c<-.99)return [p]
 const h=Math.acos(c)/2,t=min(R/Math.tan(h),len(a)*.48,len(b)*.48),w=sin(h);return Array.from({length:s+1},(_,j)=>{const q=j/s,e=(1-q)**2,f=2*w*q*(1-q),g=q*q,m=e+f+g;return [0,1,2].map(i=>((p[i]+A[i]*t)*e+p[i]*f+(p[i]+B[i]*t)*g)/m)})})
// Turned shape: prof is [radius,height] from c along d. Gentle corners of the profile are shaded round. sx and sz squash it across and up.
function spin(k,prof,c,d=OUT,n=10,sx=1,sz=1){
 const u=aside(d),v=cross(d,u),S=prof.length-1,seg=Array.from({length:S},(_,s)=>{const [a,b]=prof[s],[e,f]=prof[s+1],l=hypot(f-b,a-e)||1;return [(f-b)/l,(a-e)/l]})
 const nor=(s,q)=>{const a=seg[s],b=seg[q];if(!b||a[0]*b[0]+a[1]*b[1]<.74)return a;const l=hypot(a[0]+b[0],a[1]+b[1]);return [(a[0]+b[0])/l,(a[1]+b[1])/l]}
 const pt=([r,h],a)=>go(go(go(c,d,h),u,r*sx*cos(a)),v,r*sz*sin(a)),nn=([r,h],a)=>unit(go(go([d[0]*h,d[1]*h,d[2]*h],u,r*cos(a)/sx),v,r*sin(a)/sz))
 return k.one(()=>{for(let s=0;s<S;s++){const p=prof[s],q=prof[s+1],A=nor(s,s-1),B=nor(s,s+1);for(let i=0;i<n;i++){const a=i/n*TAU,b=(i+1)/n*TAU
  if(p[0]<1e-4)k.face([pt(p,a),pt(q,b),pt(q,a)],{normals:[nn(A,a),nn(B,b),nn(B,a)]});else if(q[0]<1e-4)k.face([pt(p,a),pt(p,b),pt(q,a)],{normals:[nn(A,a),nn(A,b),nn(B,a)]});else k.face([pt(p,a),pt(p,b),pt(q,b),pt(q,a)],{normals:[nn(A,a),nn(A,b),nn(B,b),nn(B,a)]})}}})
}
const disc=(k,c,d,r,n=8,sx=1,sz=1)=>{const u=aside(d),v=cross(d,u);return k.one(()=>k.face(Array.from({length:n},(_,i)=>go(go(c,u,r*sx*cos(i/n*TAU)),v,r*sz*sin(i/n*TAU)))))}
const mouth=(k,c,d,r,n=8)=>k.use('flat',VOID,()=>disc(k,go(c,d,.004),d,r,n)) // dark opening of a pipe
const ball=(r,n,a0=-90,a1=90)=>Array.from({length:n+1},(_,i)=>{const a=(a0+(a1-a0)*i/n)*PI/180;return [abs(cos(a))<1e-6?0:r*cos(a),r*sin(a)]})
// Four sloping sides between two level rectangles [x0,y0,x1,y1,z]; skip as in kit.box, a lid is made with cap.
const taper=(k,[a,b,c,d,e],[A,B,C,D,E],skip='',cap='')=>{const P=[[a,b,e],[c,b,e],[c,d,e],[a,d,e]],Q=[[A,B,E],[C,B,E],[C,D,E],[A,D,E]];k.one(()=>{[...'frkl'].forEach((s,i)=>{if(!skip.includes(s))k.face([P[i],P[(i+1)%4],Q[(i+1)%4],Q[i]])});if(cap.includes('t'))k.face(Q);if(cap.includes('b'))k.face([...P].reverse())})}
// Rim, inner sides and dark floor of an open-topped box.
const tray=(k,x0,y0,x1,y1,z,t,deep,floor=VOID,mat='flat')=>{const O=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],I=[[x0+t,y0+t],[x1-t,y0+t],[x1-t,y1-t],[x0+t,y1-t]],p=(q,h)=>[q[0],q[1],h];k.one(()=>{O.forEach((a,i)=>{const j=(i+1)%4;k.face([p(a,z),p(O[j],z),p(I[j],z),p(I[i],z)]);k.face([p(I[j],z-deep),p(I[i],z-deep),p(I[i],z),p(I[j],z)])});k.use(mat,floor,()=>k.face(I.map(q=>p(q,z-deep))))})}
// Plate cut to an outline [x,z] (counter-clockwise from the front, as seen from its first point) from y0 back to y1; back draws the rear too.
const plate=(k,R,y0,y1=0,back=false)=>k.one(()=>{k.face(R.map(([x,z])=>[x,y0,z]));if(back)k.face(R.map(([x,z])=>[x,y1,z]).reverse());R.forEach((a,i)=>{const b=R[(i+1)%R.length];k.face([[a[0],y1,a[1]],[b[0],y1,b[1]],[b[0],y0,b[1]],[a[0],y0,a[1]]])})})
// Thin sheet that stands out from the wall at x: outline [y,z], counter-clockwise as seen from the right.
const cheek=(k,x,P,t=.003)=>k.one(()=>{k.face(P.map(([y,z])=>[x+t,y,z]));k.face(P.map(([y,z])=>[x-t,y,z]).reverse());P.forEach((a,i)=>{const b=P[(i+1)%P.length];k.face([[x-t,...a],[x-t,...b],[x+t,...b],[x+t,...a]])})})
const chip=(x0,z0,x1,z1,c)=>[[x0+c,z0],[x1-c,z0],[x1,z0+c],[x1,z1-c],[x1-c,z1],[x0+c,z1],[x0,z1-c],[x0,z0+c]]
// Box on the wall whose front edges are taken off by c.
const block=(k,x0,z0,x1,z1,y0,c=.006,y1=0)=>{const A=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]],B=[[x0+c,z0+c],[x1-c,z0+c],[x1-c,z1-c],[x0+c,z1-c]],p=(q,y)=>[q[0],y,q[1]];k.one(()=>{k.face(B.map(q=>p(q,y0)));A.forEach((a,i)=>{const j=(i+1)%4;k.face([p(a,y1),p(A[j],y1),p(A[j],y0+c),p(a,y0+c)]);k.face([p(a,y0+c),p(A[j],y0+c),p(B[j],y0),p(B[i],y0)])})})}
// Constant section along x: prof [out,up] from bottom to top as in kit.sweep; both ends are closed with the outline `end`, fanned from its last point.
const bar=(k,prof,x0,x1,z,end=prof)=>k.one(()=>{const m=end.length-1,q=end.slice(0,m);k.sweep(prof,[[x0,0],[x1,0]],z,{ends:false});k.face([end[m],...q].map(([o,h])=>[x0,-o,z+h]));k.face([end[m],...q.reverse()].map(([o,h])=>[x1,-o,z+h]))})
// Flat bar along points [x,z] in the wall plane, t wide as seen from the front, from y0 back to y1. sides: its edges too; ends: 1 first, 2 last.
function ribbon(k,P,t,y0,y1=0,{closed=false,sides=true,ends=0}={}){
 const n=P.length,dir=(a,b)=>{const x=b[0]-a[0],z=b[1]-a[1],l=hypot(x,z)||1;return [x/l,z/l]},N=P.map((p,i)=>{const a=closed||i?dir(P[(i+n-1)%n],p):null,b=closed||i<n-1?dir(p,P[(i+1)%n]):null,u=a||b,v=b||a,x=u[0]+v[0],z=u[1]+v[1],l=hypot(x,z)||1,m=t/2/max(.4,(x*u[0]+z*u[1])/l);return [-z/l*m,x/l*m]})
 const p=(i,s,y)=>[P[i][0]+N[i][0]*s,y,P[i][1]+N[i][1]*s];return k.one(()=>{for(let i=0;i<(closed?n:n-1);i++){const j=(i+1)%n;k.face([p(i,-1,y0),p(j,-1,y0),p(j,1,y0),p(i,1,y0)]);if(sides){k.face([p(i,-1,y1),p(j,-1,y1),p(j,-1,y0),p(i,-1,y0)]);k.face([p(j,1,y1),p(i,1,y1),p(i,1,y0),p(j,1,y0)])}}
  if(ends&1)k.face([p(0,1,y1),p(0,-1,y1),p(0,-1,y0),p(0,1,y0)]);if(ends&2)k.face([p(n-1,-1,y1),p(n-1,1,y1),p(n-1,1,y0),p(n-1,-1,y0)])})
}
const arc=(x,z,r,a0,a1,n)=>Array.from({length:n+1},(_,i)=>{const a=(a0+(a1-a0)*i/n)*PI/180;return [x+r*cos(a),z+r*sin(a)]})
// Everything fn draws is turned by deg about the point c: axis 'x' tips it forwards and down, 'y' turns it in the wall plane. Use kit.frame outside, never inside.
function tip(k,c,deg,axis,fn){
 const a=deg*PI/180,C=cos(a),S=sin(a),t=axis==='x'?([x,y,z])=>[x,y*C-z*S,y*S+z*C]:([x,y,z])=>[x*C-z*S,y,x*S+z*C],had=Object.prototype.hasOwnProperty.call(k,'face'),was=k.face
 k.face=(p,o={})=>was.call(k,p.map(q=>go(t(sub(q,c)),c,1)),o.normals?{...o,normals:o.normals.map(t)}:o);try{fn(k)}finally{if(had)k.face=was;else delete k.face}
}
// Soft surface from f(u,v) -> [x,y,z], u and v 0-1, drawn from both sides.
function cloth(k,f,nu,nv){
 const e=.5/nu,h=.5/nv,g=(i,j)=>{const u=i/nu,v=j/nv;return [f(u,v),unit(cross(sub(f(u+e,v),f(u-e,v)),sub(f(u,min(1,v+h)),f(u,max(0,v-h)))))]},G=Array.from({length:nu+1},(_,i)=>Array.from({length:nv+1},(_,j)=>g(i,j)))
 k.one(()=>{for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const q=[G[i][j],G[i+1][j],G[i+1][j+1],G[i][j+1]];k.face(q.map(a=>a[0]),{normals:q.map(a=>a[1])});const r=[q[0],q[3],q[2],q[1]];k.face(r.map(a=>a[0]),{normals:r.map(a=>[-a[1][0],-a[1][1],-a[1][2]])})}}) // both sides are split along the same diagonal
}
// ---- parts that several fittings share
// Pressed ventilation slots in sheet metal: n dark gaps, each under a lip that throws the rain off.
const slots=(k,x,z,w,n,p,lip=.016)=>{for(let i=0;i<n;i++){const a=z+i*p;k.use('flat',VOID,()=>k.face([[x,-.007,a],[x+w,-.007,a],[x+w,-.007,a+p*.46],[x,-.007,a+p*.46]]));k.face([[x,-lip,a+p*.34],[x+w,-lip,a+p*.34],[x+w,-.001,a+p*.86],[x,-.001,a+p*.86]])}}
// Triangular steel bracket: arm of length l under z, upright of height h on the wall, stay between them.
const trestle=(k,x,z,l,h,s=.034)=>{const e=s/2;k.box(x-e,-l,z-s,x+e,0,z,'k');k.box(x-e,-.012,z-h,x+e,0,z-s,'kt');rod(k,[[x,-l*.84,z-s*.6],[x,-.008,z-h+.035]],s*.34,4,0)}
// Socket of a cast pipe with its rim, and the ears that hold it off the wall on two bobbins.
function socket(k,x,y,z,r,n,ears=true,square=false){
 const a=r+.015
 if(square){k.box(x-a,y-a,z,x+a,y+a,z+.09,'');k.fine(()=>k.box(x-a-.008,y-a-.008,z+.064,x+a+.008,y+a+.008,z+.084,''),.5)}
 else{k.lathe(low(k)?[[r-.002,-.014],[a+.003,0],[a+.003,.086],[r-.002,.1]]:[[r-.002,-.014],[a,0],[a,.05],[a+.01,.058],[a+.01,.08],[r-.002,.098]],x,y,z,n)}
 if(ears){const q=y+r*.35;k.box(x-r-.056,q,z+.012,x+r+.056,q+.012,z+.066,'');for(const s of [-1,1])k.box(x+s*(r+.036)-.01,q+.012,z+.027,x+s*(r+.036)+.01,0,z+.051,'fk')}
}
// Round guard of rings and spokes over a dark fan, on a face that looks to -y; R its radius, turn the position of the blades.
function guard(k,x,y,z,R,{turn=0,blades=3,rings=3,spokes=8,bulge=.022,wire,blade='#565b5a',rim=true}={}){
 const n=low(k)?10:18,C=[x,y,z],at=(r,a,o)=>[x+r*cos(a),y-o,z+r*sin(a)],dome=r=>.018+bulge*(1-(r/R)**2)
 if(rim)spin(k,[[R+.022,0],[R+.012,.021],[R-.002,.021]],C,OUT,n);k.use('flat','#202322',()=>disc(k,[x,y-.009,z],OUT,R,n))
 k.fine(()=>{k.use('plastic',blade,()=>{for(let i=0;i<blades;i++){const a=turn+i/blades*TAU;k.face([at(R*.2,a,.014),at(R*.62,a+.06,.014),at(R*.93,a+.3,.014),at(R*.95,a+.85,.014),at(R*.6,a+1.02,.014),at(R*.2,a+1.1,.014)])}});if(wire)k.mat(...wire);disc(k,[x,y-dome(0)-.004,z],OUT,R*.17,8)})
 k.fine(()=>{if(wire)k.mat(...wire);for(let i=1;i<=rings;i++){const r=R*i/(rings+.35),a=dome(r+.003),b=dome(r-.003);spin(k,[[r+.0032,a],[r-.0032,b]],C,OUT,n)}
  for(let i=0;i<spokes;i++){const a=(i+.5)/spokes*TAU,c=.0028,u=-sin(a)*c,w=cos(a)*c,p=(r,s)=>{const q=at(r,a,dome(r)+.002);return [q[0]+u*s,q[1],q[2]+w*s]};k.face([p(R*.1,-1),p(R*.6,-1),p(R*.6,1),p(R*.1,1)]);k.face([p(R*.6,-1),p(R*.99,-1),p(R*.99,1),p(R*.6,1)])}},.5)
}

// ================================================================ rainwater, soil and other pipes
// Hopper head: tapered box with an upright band and a lip, open above. (x,z) middle of its underside, w half its width, h its height; y: middle of the pipe it feeds. 46 triangles.
export function hopper(k,x,z,{r=.05,y=-(r+.045),w=.075+r*1.5,h=.24,colour='#c3beb1',mat='iron',birth,style}={}){put(k,{birth,style},()=>{k.mat(mat,dye(colour,.97+.06*own(k)()));head(k,x,y,z,r,w,h)})}
function head(k,x,y,z,r,w=.075+r*1.5,h=.24){
 const a=r+.012,F=y-r-.07,t=z+h,m=z+h*.52;taper(k,[x-a,y-a,x+a,min(y+a,-.006),z],[x-w,F,x+w,-.006,m],'k','b');k.box(x-w,F,m,x+w,-.006,t-.04,'ktb')
 k.fine(()=>bar(k,[[-F-.002,-.012],[-F+.011,0],[-F-.002,.013]],x-w-.01,x+w+.01,m),.5);k.box(x-w-.016,F-.016,t-.04,x+w+.016,-.004,t,'kt');tray(k,x-w-.016,F-.016,x+w+.016,-.004,t,.022,.07)
}
// Rainwater pipe from z0 up to z1. Cast iron in lengths of `step` with rimmed sockets, ears and holdfasts (1920s-70s; square: the box section of the same years), or
// kind 'upvc', plain plastic with clips (1980s on). y: middle of the pipe (just off the wall). head: true hopper with lip, 'swan' a swan neck from an eaves gutter
// `reach` metres out, false nothing; hoppers: levels of more hopper heads on the way (below balcony spouts); shoe: the foot turns out, else it runs into the ground.
// 3.6 m of iron pipe 354 triangles (240 on weak devices), square 198, plastic 302; each further length 108.
export function downpipe(k,x,z0,z1,{r=.05,y,head:top=true,shoe=true,step=1.8,square=false,kind='iron',colour,mat,reach=.4,hoppers=[],birth,style}={}){
 const up=kind==='upvc',c=y??-(r+(up?.02:.045)),n=low(k)?6:8,q=own(k),[a,b]=[q(),q()],swan=top==='swan',box=top&&!swan,hi=box?z1-.24:z1
 put(k,{birth,style},()=>{
  k.mat(mat||(up?'plastic':'iron'),dye(colour||(up?'#cfcdc3':'#c3beb1'),.96+.07*a))
  const P=bends([...(swan?[[x,c-reach,z1],[x,c-reach,z1-.12],[x,c,z1-.2-reach*.7]]:[[x,c,hi]]),...(shoe?[[x,c,z0+.15+r],[x,c-.1-r,z0+r*.9]]:[[x,c,z0]])],.1+r*.4),m=P.length-1,at=z=>hoppers.some(h=>z>h-.16&&z<h+.3)
  rod(k,P,square?r*1.3:r,square?4:n,shoe?2:0,square);if(!box)k.use('flat',VOID,()=>disc(k,[x,swan?c-reach:c,z1-.006],UP,r,n));if(shoe)mouth(k,P[m],unit(sub(P[m],P[m-1])),r*.78)
  else k.use('concrete','#9b968b',()=>k.lathe([[r+.06,0],[r+.045,.035],[r-.002,.055]],x,c,z0,n))
  const l0=z0+(shoe?.2+r:.12),l1=swan?z1-.3-reach*.7:hi-.14
  if(up)for(let i=0,z=l0+.2+.4*b;z<l1;z+=step/2,i++){if(at(z))continue
   if(i%2)k.fine(()=>k.lathe([[r-.001,0],[r+.007,.004],[r+.007,.085],[r-.001,.09]],x,c,z+.1,n));else{k.lathe([[r-.001,0],[r+.007,.001],[r+.007,.029],[r-.001,.03]],x,c,z,n);k.box(x-r-.022,c+r*.3,z+.002,x+r+.022,0,z+.028,'k')}}
  else{socket(k,x,c,l0,r,n,true,square);for(let z=l0+step*(1-.3*b);z<l1;z+=step)if(!at(z))socket(k,x,c,z,r,n,true,square)}
  if(box)head(k,x,c,hi,r);for(const h of hoppers)head(k,x,c,h,r)})
}
// Pipe along points [x,z] on the wall (gap: middle of the pipe to the wall) or [x,y,z], with rounded bends, collars beside them and saddles every `clips` metres
// where it runs close to a wall. Water, gas and conduit pipes of all periods; ends: 1 closes the first, 2 the last, 3 both. 200 triangles for 3 m with one bend (112 on weak devices).
export function pipeRun(k,pts,{r=.025,colour='#a3a299',mat='iron',clips=1.4,gap=r+.03,collars=true,ends=3,birth,style}={}){
 const P=pts.map(p=>p.length<3?[p[0],-gap,p[1]]:p),n=low(k)||r<.014?5:r>.045?8:6,R=max(.045,r*2.3),q=own(k),t=q(),s=q()
 put(k,{birth,style},()=>{k.mat(mat,dye(colour,.95+.09*t));rod(k,bends(P,R,r>.045?4:3),r,n,ends)
  P.slice(1).forEach((b,i)=>{const a=P[i],d=unit(sub(b,a)),L=len(sub(b,a)),ring=h=>spin(k,[[r-.001,-.02],[r+.008,-.017],[r+.008,.017],[r-.001,.02]],go(a,d,h),d,n)
   if(collars)k.fine(()=>{const e=min(R*1.15,L*.45);if(i)ring(e);if(i<P.length-2)ring(L-e);for(let h=2.6+.6*s;h<L-.6;h+=3)ring(h)},.5)
   if(clips&&abs(d[1])<.2&&L>.3)for(let m=max(1,round(L/clips)),j=0;j<m;j++){const c=go(a,d,L*(j+.35+.3*s)/m);if(c[1]<-.35||c[1]>-r)continue;k.fine(()=>{spin(k,[[r+.004,-.013],[r+.004,.013]],c,d,n);rod(k,[[c[0],c[1]+r*.7,c[2]],[c[0],0,c[2]]],.007,4,0);k.box(c[0]-.02,-.006,c[2]-.02,c[0]+.02,0,c[2]+.02,'k')})}})})
}
// Soil stack: thick cast-iron pipe from z0 to z1 with a branch into the wall, a cleaning door and sockets at every level in `floors`, and a vent cowl on top
// ('cap', 'wire' or false). side: 1 branches to the right, -1 to the left, or a list with one number for each floor; y: middle of the pipe. 1080 triangles for 7.4 m
// with two floors (580 on weak devices), about 300 for each further floor.
export function soilStack(k,x,z0,z1,{floors=[],side=1,r=.056,y=-(r+.055),spread=.34,colour='#b9b4a8',mat='iron',cowl='cap',step=1.8,birth,style}={}){
 const n=low(k)?6:8,q=own(k),t=q()
 put(k,{birth,style},()=>{k.mat(mat,dye(colour,.95+.08*t));k.cylinder(x,y,z0,z1,r,r,n,{caps:false})
  floors.forEach((f,i)=>{const s=side.length?side[i%side.length]:side,e=x+s*spread,b=r*.84,P=bends([[e,.01,f],[e,y,f],[x,y,f-spread*.92]],.075,2);rod(k,P,b,n-1,0);const d=unit([-s,0,-.92]),c=go([e,y,f],d,spread*.52)
   k.fine(()=>{spin(k,[[b-.001,-.035],[b+.014,-.03],[b+.014,.03],[b-.001,.035]],c,d,n-1);spin(k,[[b+.03,0],[b+.022,.014],[b-.002,.016]],[e,0,f],OUT,n)},.5)
   socket(k,x,y,f+.03,r,n);plate(k,chip(x-.044,f-.56,x+.044,f-.4,.02),y-r-.02,y-r*.4);k.fine(()=>{k.box(x-.052,y-r-.034,f-.492,x+.052,y-r-.02,f-.468,'k');for(const g of [-.034,.034])disc(k,[x+g,y-r-.037,f-.48],OUT,.009,6)},.5)})
  for(let z=z0+.12;z<z1-.2;z+=step)if(!floors.some(f=>z>f-.7&&z<f+.5))socket(k,x,y,z,r,n)
  if(!cowl)k.use('flat',VOID,()=>disc(k,[x,y,z1-.006],UP,r,n));if(cowl==='wire'){socket(k,x,y,z1-.09,r,n,false);k.fine(()=>{for(let i=0;i<4;i++){const a=i*PI/4;k.tube([-1,-.8,-.35,.35,.8,1].map(u=>[x+cos(a)*r*1.12*u,y+sin(a)*r*1.12*u,z1+r*2*Math.sqrt(1-u*u)]),.0028,3)}k.lathe([[r*1.06,.03],[r*1.13,.034],[r*1.06,.038]],x,y,z1,n)},0)}
  else if(cowl){for(let i=0;i<3;i++){const a=i/3*TAU+.5;k.box(x+cos(a)*r*.86-.008,y+sin(a)*r*.86-.008,z1-.01,x+cos(a)*r*.86+.008,y+sin(a)*r*.86+.008,z1+.07,'tb')}k.use('flat',VOID,()=>disc(k,[x,y,z1-.004],UP,r,n));k.lathe([[0,.05],[r*1.75,.046],[r*1.8,.064],[r*.9,.108],[0,.124]],x,y,z1,n)}})
}
// Gutter with stop ends and straps along a plan path [[x,y],…]; outside is to the right of the path, z is its rim. kind 'half' round (1920s on), 'ogee' (moulded
// front, 1920s-50s) or 'box' (sheet metal, 1970s on); r half its width; brackets: metres between the straps. 100 triangles for 3 m (50 on weak devices).
export function gutter(k,path,z,{r=.062,colour='#8d8f88',mat='iron',kind='half',brackets=.9,ends=true,closed=false,birth,style}={}){
 const t=.007,f=r/.062,a=own(k)(),O=kind==='half'?arc(r+.012,0,r,180,360,7):kind==='box'?[[.01,.012],[.01,-.1*f],[.118*f,-.1*f],[.13*f,.0],[.142*f,.002],[.142*f,.012]]:[[.01,.01],[.01,-.092*f],[.062*f,-.092*f],[.082*f,-.082*f],[.093*f,-.062*f],[.1*f,-.036*f],[.118*f,-.022*f],[.134*f,-.014*f],[.136*f,.008]]
 const m=O.length-1,I=[...(kind==='half'?arc(r+.012,0,r-t,360,180,4):[[O[m][0]-.008,O[m][1]],...(kind==='box'?[[.108*f,-.09*f]]:[[.106*f,-.02*f],[.086*f,-.05*f],[.06*f,-.082*f]]),[.018,-.082*f],[.018,O[0][1]]]),O[0]],n=path.length
 const at=(i,j,e,[o,h])=>{const p=path[i],q=path[j],s=i<j?1:-1,dx=(q[0]-p[0])*s,dy=(q[1]-p[1])*s,l=hypot(dx,dy)||1;return [p[0]+dy/l*o+dx/l*e,p[1]-dx/l*o+dy/l*e,z+h]}
 put(k,{birth,style},()=>{k.mat(mat,dye(colour,.95+.08*a));k.sweep([...O,I[0]],path,z,{ends:false,closed});k.use('iron','#4a4740',()=>k.sweep(I,path,z,{ends:false,closed}))
  if(kind==='half')k.fine(()=>k.sweep([[2*r+.011,-.008],[2*r+.02,-.002],[2*r+.02,.006],[2*r+.011,.01]],path,z,{ends:false,closed}),.5)
  if(ends&&!closed)for(const [i,j,s] of [[0,1,1],[n-1,n-2,-1]]){const A=O.map(p=>at(i,j,0,p)),B=O.map(p=>at(i,j,.005*s,p)),turn=L=>[L[0],...L.slice(1).reverse()];k.face(s>0?turn(A):A);k.face(s>0?B:turn(B))}
  const G=O.map(([o,h])=>[r+.012+(o-r-.012)*(1+.006/r),h*(1+.006/r)-(h>0?0:.001)])
  if(brackets)k.fine(()=>{for(let i=0;i<(closed?n:n-1);i++){const p=path[i],q=path[(i+1)%n],L=hypot(q[0]-p[0],q[1]-p[1]),c=max(1,round(L/brackets)),u=[(q[0]-p[0])/L,(q[1]-p[1])/L];for(let j=0;j<c;j++){const s=L*(j+.5)/c;k.sweep(G,[[p[0]+u[0]*(s-.013),p[1]+u[1]*(s-.013)],[p[0]+u[0]*(s+.013),p[1]+u[1]*(s+.013)]],z,{ends:false})}}},.5)})
}
// Water spout through a parapet or balcony front, falling a little outwards. (x,z) middle of the pipe at the wall. kind 'pipe' or 'box' (open channel). 60 and 26 triangles.
export function spout(k,x,z,{r=.035,out=.22,kind='pipe',colour='#a9a699',mat='iron',...o}={}){
 const a=own(k)();put(k,o,()=>{k.mat(mat,dye(colour,.94+.1*a));if(kind==='box'){tip(k,[x,0,z],7,'x',()=>{k.box(x-r*1.3,-out,z-r,x+r*1.3,0,z+r,'kt');tray(k,x-r*1.3,-out,x+r*1.3,.0,z+r,.008,r*1.5,'#3d3a33')})}
  else{const P=[[x,0,z],[x,-out*.97,z-out*.12]],d=unit(sub(P[1],P[0]));rod(k,P,r,low(k)?6:8,2);mouth(k,P[1],d,r*.78);spin(k,[[r+.022,0],[r+.018,.01],[r-.001,.012]],[x,0,z],OUT,8)}})
}

// ================================================================ cables
const beside=(P,d)=>P.map((p,i)=>{const e=(a,b)=>{const x=b[0]-a[0],z=b[1]-a[1],l=hypot(x,z)||1;return [z/l,-x/l]},u=i?e(P[i-1],p):e(p,P[1]),v=i<P.length-1?e(p,P[i+1]):u,x=u[0]+v[0],z=u[1]+v[1],l=hypot(x,z)||1,m=d/max(.35,(x*u[0]+z*u[1])/l);return [p[0]+x/l*m,p[1]+z/l*m]}) // the run [x,z], d to its right
// n thin cables side by side along points [x,z] on the wall, with clips every `clips` metres and a junction box at the points numbered in `at` (-1 the last).
// box 'round' (iron, 1920s-60s), 'square' (plastic, 1970s on) or false. Lead-grey by default; 136 triangles for 3 m of one cable and its box.
export function conduit(k,pts,{n=1,r=.0075,colour='#8b8981',mat='plastic',gap=r*2.8,clips=.55,box='round',at=[-1],...o}={}){
 const q=own(k),t=q(),s=q()
 put(k,o,()=>{k.mat(mat,dye(colour,.93+.12*t));k.fine(()=>{for(let i=0;i<n;i++)rod(k,beside(pts,(i-(n-1)/2)*gap).map(p=>[p[0],-r-.002,p[1]]),r,4,3)
   const W=n*gap/2+.012;pts.slice(1).forEach((b,i)=>{const a=pts[i],dx=b[0]-a[0],dz=b[1]-a[1],L=hypot(dx,dz);if(min(abs(dx),abs(dz))>.02||!clips)return;for(let m=max(1,round(L/clips)),j=0;j<m;j++){const f=(j+.3+.4*s)/m,x=a[0]+dx*f,z=a[1]+dz*f;abs(dx)>abs(dz)?k.box(x-.007,-2*r-.006,z-W,x+.007,0,z+W,'k'):k.box(x-W,-2*r-.006,z-.007,x+W,0,z+.007,'k')}})})
  if(box)for(const i of at){const [x,z]=pts[i<0?pts.length+i:i];if(box==='square'){block(k,x-.05,z-.05,x+.05,z+.05,-.052,.006);k.fine(()=>k.use('flat','#4d4c47',()=>{for(const u of [-.036,.036])disc(k,[x+u,-.0555,z+u],OUT,.006,5)}),.8)}
   else{spin(k,[[.045,0],[.045,.03],[.037,.038],[0,.041]],[x,0,z],OUT,10);k.fine(()=>k.use('flat','#4d4c47',()=>{for(const u of [-.024,.024])disc(k,[x+u,-.0435,z],OUT,.0055,5)}),.8)}}})
}
// n cables hanging free from a to b ([x,y,z] each) with a dip of `sag` metres; every cable dips a little differently. About 60 triangles a cable.
export function wires(k,a,b,{n=1,sag=.25,r=.005,gap=.09,colour='#33332f',mat='rubber',steps=10,birth,style}={}){
 const d=sub(b,a),l=hypot(d[0],d[1])||1,u=[d[1]/l,-d[0]/l,0],q=own(k),S=Array.from({length:n},()=>[q(),q()])
 put(k,{birth,style},()=>{k.mat(mat,colour);const m=low(k)?6:steps;k.fine(()=>S.forEach(([e,f],i)=>{const o=(i-(n-1)/2)*gap,c=sag*(.88+.3*e);rod(k,Array.from({length:m+1},(_,j)=>{const t=j/m,p=go(go(a,d,t),u,o);p[2]-=4*c*t*(1-t)+(n>1?.012*f*sin(t*PI):0);return p}),r,3,0)}))})
}
// Iron bracket with n porcelain insulators for open wiring (1920s-50s). (x,z) middle of the wall plate; out: length of the arm. Returns the necks of the insulators,
// where `wires` can start. 226 triangles with two, 99 for each further one.
export function insulator(k,x,z,{n=2,out=.42,colour='#43443f',china='#d8d3c4',...o}={}){
 const at=Array.from({length:n},(_,i)=>[x,-out*(n>1?.42+.53*i/(n-1):.9),z+.02]),q=own(k),L=at.map(()=>q())
 put(k,o,()=>{k.mat('iron',colour);k.box(x-.026,-.012,z-.26,x+.026,0,z+.06,'k');k.box(x-.017,-out-.02,z-.017,x+.017,-.01,z+.017,'k');rod(k,[[x,-out*.72,z-.01],[x,-.012,z-.22]],.0085,4,0)
  for(const [i,p] of at.entries()){k.cylinder(p[0],p[1],p[2]-.06,p[2]+.02,.007,.007,4,{caps:false});k.use('polished',dye(china,.9+.12*L[i]),()=>k.lathe([[.006,.012],[.026,.008],[.036,.013],[.032,.052],[.019,.064],[.03,.082],[.024,.107],[0,.112]],...p,low(k)?6:7))}})
 return at.map(p=>[p[0]-.024,p[1]+(o.y||0),p[2]+.063])
}

// ================================================================ air conditioners and ventilation
// Window air conditioner seen from outside: casing with side louvres and sloping top, coil behind fins, bracket and drip hose. (x,z) middle of its underside; out: how far
// it stands out. ribs: the coarse upright bars of the 1950s and 60s; hood: small sheet-metal roof; board: [left,right,below,above] margins of the filler board when it sits in
// a window light `inset` metres behind the wall face; rusty: near the end of its life; stand: steel brackets. 248 triangles (154 on weak devices), with a hood 288.
export function acWindow(k,x,z,{w=.66,h=.42,out=.42,colour='#c7c1b1',ribs=false,hood=false,board,inset=.1,rusty=false,stand=true,hose=true,...o}={}){
 const q=own(k),[a,b,c,d]=[q(),q(),q(),q()],X=x-w/2,Y=x+w/2,t=z+h-.02,B=board?inset+.03:0,F=-out,skin=rusty?dye('#b0a48b',.94+.1*a):dye(colour,.93+.1*a)
 put(k,o,()=>k.stained(rusty?.9:.5,()=>{
  k.mat('panel',skin);k.sweep([[out,h-.02],[-B,h]],[[X,0],[Y,0]],z,{ends:false});k.face([[X,B,z],[Y,B,z],[Y,F,z],[X,F,z]]);k.face([[X,B,z],[X,F,z],[X,F,t],[X,B,z+h]]);k.face([[Y,F,z],[Y,B,z],[Y,B,z+h],[Y,F,t]])
  const R={x:X+.03,z:z+.045,w:w-.06,h:h-.1};k.wall(X,z,Y,t,[R],{y:F,depth:.026,runs:0});k.use('flat','#2b2e2c',()=>k.face([[X+.03,F+.025,R.z],[Y-.03,F+.025,R.z],[Y-.03,F+.025,R.z+R.h],[X+.03,F+.025,R.z+R.h]]))
  const up=(u,e,y)=>k.face([[u-e,y,R.z],[u+e,y,R.z],[u+e,y,R.z+R.h],[u-e,y,R.z+R.h]])
  if(ribs){const m=round(R.w/.045);for(let i=1;i<m;i++)up(R.x+R.w*i/m,.009,F+.004)}
  else k.fine(()=>{k.use('alu','#7c817e',()=>{for(let m=round(R.w/.03),i=1;i<m;i++)up(R.x+R.w*i/m,.0035,F+.014)});for(const f of [.2,.4,.6,.8]){const e=R.z+R.h*f;k.face([[R.x,F+.004,e-.003],[R.x+R.w,F+.004,e-.003],[R.x+R.w,F+.004,e+.003],[R.x,F+.004,e+.003]])}},.5)
  k.fine(()=>{k.side(X,0,X,F,z,L=>slots(k,L-.2,.08,.155,6,.045));k.side(Y,F,Y,0,z,()=>slots(k,.045,.08,.155,6,.045))},.5)
  k.use(rusty?'rust':'panel',rusty?'#7b5840':skin,()=>k.box(X-.007,F-.007,z-.008,Y+.007,B?0:B,z+.022,'k'))
  if(stand)k.use(rusty?'rust':'iron',rusty?'#6d5040':'#6f706a',()=>{for(const s of [-1,1])trestle(k,x+s*w*.37,z-.008,out*.9,.27+.06*b)})
  if(hood)k.use('satin',rusty?'#8d8778':'#a2a49d',()=>{const e=.05,A=z+h+.17,E=z+h+.06,f=F-.1,x0=X-e,x1=Y+e;k.face([[x0,f,E],[x1,f,E],[x1,0,A],[x0,0,A]]);k.face([[x0,0,A-.006],[x1,0,A-.006],[x1,f,E-.006],[x0,f,E-.006]]);k.box(x0,f-.004,E-.035,x1,f+.004,E+.002,'');for(const s of [x0+.003,x1-.003])cheek(k,s,[[f*.55,E+(A-E)*.45-.012],[0,z+h-.05],[0,A-.004],[f*.55,E+(A-E)*.45-.004]])})
  if(board){const [l,r,u,v]=board;k.use('paint',dye('#cbc5b4',.95+.08*c),()=>k.wall(X-l,z-u,Y+r,z+h+v,[{x:X,z,w,h}],{y:inset,reveal:false,runs:0}))}
  if(hose)k.use('plastic','#b5b2a4',()=>k.fine(()=>{const u=x+(d-.5)*w*.5,l=.3+.8*c;rod(k,bends([[u,F*.45,z],[u,F*.45,z-.07],[u,-.014,z-.2],[u+.02,-.014,z-.2-l]],.05,2),.0075,4,2)}))},rusty?.7:.25))
}
// Pipes of a split air conditioner along points [x,z] on the wall. kind 'trunk': white plastic trunking with couplers (1990s on); 'bare': n lagged copper pipes and a cable,
// taped together (1980s on). 2 m with one corner: 46 and 180 triangles.
export function acPipes(k,pts,{kind='trunk',w=.075,out=.06,n=2,colour,...o}={}){const a=own(k)();put(k,o,()=>lagged(k,pts,kind,w,out,n,colour,a))}
function lagged(k,pts,kind,w,out,n,colour,a){
 const each=(step,fn)=>pts.slice(1).forEach((b,i)=>{const p=pts[i],dx=b[0]-p[0],dz=b[1]-p[1],L=hypot(dx,dz)||1,u=[dx/L,dz/L];for(let s=step*(.4+.3*a);s<L-.04;s+=step)fn([p[0]+u[0]*s,p[1]+u[1]*s],u)}),bit=(p,u,l)=>[[p[0]-u[0]*l,p[1]-u[1]*l],[p[0]+u[0]*l,p[1]+u[1]*l]]
 if(kind==='trunk'){k.mat('plastic',dye(colour||'#d2cfc4',.96+.06*a));ribbon(k,pts,w,-out,0,{ends:3});k.fine(()=>{each(1.7,(p,u)=>ribbon(k,bit(p,u,.03),w+.01,-out-.005,0,{ends:3}));pts.slice(1,-1).forEach((p,i)=>{for(const q of [pts[i],pts[i+2]]){const L=hypot(q[0]-p[0],q[1]-p[1])||1,u=[(q[0]-p[0])/L,(q[1]-p[1])/L];ribbon(k,bit([p[0]+u[0]*w*.8,p[1]+u[1]*w*.8],u,.012),w+.01,-out-.005,0,{ends:3})}})},.5)}
 else{const R=[.021,.016,.014];k.mat('rubber',colour||'#b9b6ab');for(let i=0;i<n;i++)rod(k,bends(beside(pts,(i-(n-1)/2)*.044).map(p=>[p[0],-.03,p[1]]),.08),R[i%3],low(k)?5:6);k.fine(()=>{k.use('rubber','#3a3b39',()=>rod(k,beside(pts,.01).map(p=>[p[0],-.056,p[1]]),.006,3));k.use('steel','#8f928f',()=>each(.9,(p,u)=>ribbon(k,bit(p,u,.01),n*.044+.03,-.055,0,{ends:3})))},.5)}
}
// Outdoor unit of a split air conditioner (1985 on): casing, `fans` round guards one above the other, coil on the left, valve cover on the right, feet, wall brackets, pipes.
// (x,z) middle of its underside; gap: from the wall to its back. stand:false leaves out the brackets; pipes 'up', 'down' (`run` metres of trunking), 'wall' or false; rusty.
// 596 triangles (338 on weak devices), with two fans 800; two fans want h 1.2-1.35 and w .95.
export function acSplit(k,x,z,{w=.8,h=.56,d=.28,fans=1,gap=.13,colour='#d2d0c6',stand=true,pipes='up',run=1.1,rusty=false,...o}={}){
 const q=own(k),[a,b,c]=[q(),q(),q()],X=x-w/2,Y=x+w/2,F=-gap-d,B=-gap,z0=z+.035,t=z0+h,skin=dye(rusty?'#bbb5a3':colour,.95+.07*a)
 put(k,o,()=>k.stained(rusty?.8:.35,()=>{
  k.mat('panel',skin);const e=.026,ring=g=>[[X-g,B+g],[X-g,F+e],[X+e*.3-g,F+e*.3-g],[X+e,F-g],[Y-e,F-g],[Y-e*.3+g,F+e*.3-g],[Y+g,F+e],[Y+g,B+g]];k.prism(ring(0),z0,t-.022,{top:false,bottom:true});k.prism(ring(.007),t-.022,t,{bottom:true})
  const R=min(h/fans*.43,w*.34),cx=X+.05+R;for(let i=0;i<fans;i++)guard(k,cx,F,z0+(h-.02)*(i+.5)/fans,R,{turn:TAU*b+i*2,wire:['plastic',dye(skin,.93)]})
  k.fine(()=>{const u=cx+R+.05;if(Y-u>.09){k.use('flat','#7d7d77',()=>k.box(u,F-.002,z0+.02,u+.004,F,t-.04,'klrtb'));k.use('flat','#75797a',()=>k.box(u+.03,F-.003,t-.1,min(Y-.03,u+.11),F,t-.08,'klrtb'))}
   k.side(X,B,X,F+e,z0,L=>{k.use('flat','#343836',()=>k.box(.03,-.008,.05,L-.02,0,h-.07,'k'));for(let i=0;i<9;i++)k.box(.03,-.014,.07+i*(h-.15)/9,L-.02,-.008,.078+i*(h-.15)/9,'klr')})},.5)
  k.box(Y,F+.06,z0+.04,Y+.028,B-.02,z0+.23,'l')
  for(const s of [-1,1])k.box(x+s*w*.31-.022,F-.014,z,x+s*w*.31+.022,B+.014,z0,'')
  if(stand)k.use(rusty?'rust':'satin',rusty?'#735442':'#8d908b',()=>{for(const s of [-1,1])trestle(k,x+s*w*.31,z,gap+d+.03,.3+.05*c,.04)})
  if(pipes){const T=Y+.095,A=z0+.1,P=(v,s)=>pipes==='wall'?[[Y+.02,v,A+s],[T+.015-s*.4,v,A+s],[T+.015-s*.4,.02,A+s+.02]]:[[Y+.02,v,A+s],[T+(s-.03)*.7,v,A+s],[T+(s-.03)*.7,-.03,A+s+(pipes==='up'?.05:-.05)],[T+(s-.03)*.7,-.03,pipes==='up'?A+.3:A-.2]];k.use('rubber','#b4b2a8',()=>{rod(k,bends(P(B-.05,.06),.05,2),.019,5,0);rod(k,bends(P(B-.1,0),.05,2),.0135,4,0)})
   if(pipes==='wall')spin(k,[[.062,0],[.057,.012],[.02,.018]],[T,0,A+.05],OUT,8);else lagged(k,pipes==='up'?[[T,A+.26],[T,A+.26+run]]:[[T,A-.12],[T,A-.12-run]],'trunk',.075,.062,2,null,a)}},rusty?.5:.15))
}
// Weather louvre: frame, sloping blades with a lip and undersides, dark void behind. Stands on the wall face; give y to set it into an opening. round: a disc of diameter w, h is
// then ignored. pitch: distance of the blades; deep: how far it stands out. 1 x .8 m: 88 triangles, a disc of .5 m 214.
export function louvrePanel(k,x,z,w,h,{pitch=.075,frame=.045,deep=.06,colour='#878a84',mat='panel',round:disk=false,back=VOID,...o}={}){
 const a=own(k)(),p0=low(k)?pitch*2:pitch
 put(k,o,()=>{k.mat(mat,dye(colour,.95+.08*a));const F=-deep+.007,b=-.017
  const blade=(l,r,L,R,s,p)=>{const v=s+p*.86;k.face([[l,F,s],[r,F,s],[R,b,v],[L,b,v]]);k.face([[l,F,s-.011],[r,F,s-.011],[r,F,s],[l,F,s]]);k.face([[L,b,v-.009],[R,b,v-.009],[r,F,s-.011],[l,F,s-.011]])}
  if(disk){const R=w/2,cx=x+R,cz=z+R,I=R-frame,n=low(k)?12:24;k.use('flat',back,()=>disc(k,[cx,-.01,cz],OUT,R*.98,n));spin(k,[[R,0],[R,deep],[I,deep],[I,.01]],[cx,0,cz],OUT,n)
   const m=max(2,round(2*I/p0)),p=2*I/m,f=e=>Math.sqrt(max(0,I*I-e*e))*1.012;for(let i=0;i<m;i++){const s=-I+i*p,u=f(min(abs(s),abs(s-.011))<I?s:s+.012),v=f(s+p*.86);blade(cx-u,cx+u,cx-v,cx+v,cz+s,p)}return}
  k.use('flat',back,()=>k.face([[x+.01,-.01,z+.01],[x+w-.01,-.01,z+.01],[x+w-.01,-.01,z+h-.01],[x+.01,-.01,z+h-.01]]));for(const [l,r] of [[x,x+frame],[x+w-frame,x+w]])k.box(l,-deep,z,r,0,z+h,'k');k.box(x+frame,-deep,z,x+w-frame,0,z+frame,'klr');k.box(x+frame,-deep,z+h-frame,x+w-frame,0,z+h,'klr')
  const H=h-2*frame,m=max(1,round(H/p0)),p=H/m,M=w>1.5?round(w/1.1):1,W=(w-2*frame)/M;for(let i=0;i<m;i++)blade(x+frame,x+w-frame,x+frame,x+w-frame,z+frame+i*p+.004,p);for(let i=1;i<M;i++)k.box(x+frame+W*i-.016,-deep+.003,z+frame,x+frame+W*i+.016,-.01,z+h-frame,'ktb')})
}
// Air brick or ventilation grating; (x,z) its middle. kind 'holes': clay brick with square holes (1920s-50s), 'slots': cement or iron with long slots (1920s-60s),
// 'grid': plastic or aluminium egg-crate (1980s on). 50-100 triangles.
export function airBrick(k,x,z,{w=.22,h=.15,kind='holes',colour,mat,...o}={}){
 const a=own(k)(),g=kind==='grid',s=kind==='slots',X=x-w/2,Z=z-h/2,e=g?.012:.018,nx=s?max(1,round(w/.24)):max(2,round((w-e)/(g?.026:.034))),nz=max(1,round((h-e)/(g?.026:s?.034:.044))),px=(w-e)/nx,pz=(h-e)/nz,tx=s?.022:g?.006:px*.42,tz=g?.006:pz*(s?.42:.4)
 put(k,o,()=>{k.use('flat',VOID,()=>k.face([[X+.004,-.008,Z+.004],[X+w-.004,-.008,Z+.004],[X+w-.004,-.008,Z+h-.004],[X+.004,-.008,Z+h-.004]]));k.mat(mat||(g?'plastic':s?'iron':'stucco'),dye(colour||(g?'#bebbb0':s?'#aaa698':'#a5765a'),.92+.14*a))
  const D=-.02,H=(c,t)=>k.box(X,D,c-t,X+w,0,c+t,'klr'),V=(c,t)=>k.box(c-t,D+.003,Z,c+t,0,Z+h,'ktb');H(Z+e/2,e/2);H(Z+h-e/2,e/2);k.box(X,D+.001,Z,X+e,0,Z+h,'k');k.box(X+w-e,D+.001,Z,X+w,0,Z+h,'k')
  k.fine(()=>{for(let i=1;i<nz;i++)H(Z+e/2+pz*i,tz/2);for(let i=1;i<nx;i++)V(X+e/2+px*i,tx/2)})})
}
// Round cap over a ventilation duct; (x,z) its middle. kind 'cap': domed steel cap standing off the wall (1980s on), 'hood': scoop open below (1990s on),
// 'mushroom': cast iron (1920s-50s). 130-180 triangles.
export function ventCap(k,x,z,{r=.06,kind='cap',colour,mat,...o}={}){
 const a=own(k)(),n=low(k)?8:12,C=[x,0,z];put(k,o,()=>{const iron=kind==='mushroom';k.mat(mat||(iron?'iron':'brushed'),dye(colour||(iron?'#8f8c81':'#a9aba7'),.94+.1*a));spin(k,[[r*1.35,0],[r*1.32,.007],[r*.98,.009]],C,OUT,n)
  if(kind==='hood'){const N=low(k)?6:10,P=arc(0,0,1,0,180,N),R=r*1.12,D=[-.012,-r*.75,-r*1.35,-r*1.6],S=[1,1,.86,.55],at=(i,j)=>[x+P[i][0]*R*S[j],D[j],z+P[i][1]*R*S[j]-(j>1?(j-1)*r*.1:0)-(P[i][1]<1e-6?r*.55:0)]
   for(let j=0;j<3;j++)for(let i=0;i<N;i++){const q=[at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1)],m=u=>unit([P[u][0],j===2?-1.6:j?-.5:0,P[u][1]]);k.face([q[3],q[2],q[1],q[0]].reverse(),{normals:[m(i),m(i+1),m(i+1),m(i)]})}
   k.face(Array.from({length:N+1},(_,i)=>at(i,3)));k.use('flat',VOID,()=>disc(k,[x,-.013,z-r*.05],OUT,r*.98,n));k.use('flat','#34373a',()=>{const l=[0,1,2,3].map(j=>at(N,j)),q=[0,1,2,3].map(j=>at(0,j));for(let j=0;j<3;j++)k.face([[l[j][0],l[j][1],l[j][2]+.012],[l[j+1][0],l[j+1][1],l[j+1][2]+.012],[q[j+1][0],q[j+1][1],q[j+1][2]+.012],[q[j][0],q[j][1],q[j][2]+.012]].reverse())})}
  else{k.use('flat',VOID,()=>spin(k,[[r*.94,.004],[r*.94,.045]],C,OUT,n));spin(k,iron?[[r*.94,.04],[r*1.5,.034],[r*1.58,.044],[r*1.3,.066],[r*.62,.084],[0,.09]]:[[r*.94,.042],[r*1.26,.036],[r*1.32,.044],[r*1.2,.066],[r*.7,.088],[0,.096]],C,OUT,n)}})
}
// Extract fan of radius r in a square frame; (x,z) its middle. cowl: sheet-metal hood over it (1950s on), else the blades and motor are seen in the round opening;
// shutter: flap louvres instead of a cowl (1970s on). Stands on the wall face or, with y, in a window light. 194 triangles,
// open 162, with a shutter 48.
export function extractFan(k,x,z,{r=.14,cowl=true,shutter=false,colour='#a3a59d',mat='panel',blade='#6d716f',...o}={}){
 const q=own(k),[a,b]=[q(),q()],e=r+.035,n=low(k)?8:16,at=(t,s)=>{const c=cos(t),d=sin(t),m=s/max(abs(c),abs(d));return [x+c*m,z+d*m]}
 put(k,o,()=>{k.mat(mat,dye(colour,.94+.1*a));k.box(x-e,-.045,z-e,x+e,0,z+e,'kf')
  if(shutter){k.use('flat',VOID,()=>k.face([[x-e,-.01,z-e],[x+e,-.01,z-e],[x+e,-.01,z+e],[x-e,-.01,z+e]]));const m=5,p=2*(e-.02)/m;for(const s of [-1,1])k.box(x+s*(e-.01)-.01,-.045,z-e,x+s*(e-.01)+.01,-.01,z+e,'k'+(s<0?'l':'r'));for(const s of [-1,1])k.box(x-e+.02,-.045,z+s*(e-.01)-.01,x+e-.02,-.01,z+s*(e-.01)+.01,'klr');for(let i=0;i<m;i++){const s=z-e+.02+i*p,f=-.047-.008*(i%2)*b;k.face([[x-e+.02,f,s-.004],[x+e-.02,f,s-.004],[x+e-.02,-.02,s+p*.8],[x-e+.02,-.02,s+p*.8]])}return}
  for(let i=0;i<n;i++){const t=i/n*TAU+PI/4,u=(i+1)/n*TAU+PI/4,A=[x+r*cos(t),z+r*sin(t)],B=[x+r*cos(u),z+r*sin(u)],C=at(t,e),D=at(u,e);k.face([[A[0],-.045,A[1]],[C[0],-.045,C[1]],[D[0],-.045,D[1]],[B[0],-.045,B[1]]]);k.face([[B[0],0,B[1]],[A[0],0,A[1]],[A[0],-.045,A[1]],[B[0],-.045,B[1]]])}
  k.use('flat',VOID,()=>disc(k,[x,-.009,z],OUT,r,n));k.use('panel',blade,()=>{for(let i=0;i<4;i++){const t=b*TAU+i*TAU/4,p=(s,u,y)=>[x+s*cos(t+u),y,z+s*sin(t+u)];k.face([p(r*.2,0,-.012),p(r*.92,.02,-.012),p(r*.95,.7,-.034),p(r*.55,.8,-.034),p(r*.2,.7,-.03)])}});k.use('iron','#54574f',()=>{spin(k,[[r*.3,.01],[r*.3,.05],[r*.22,.062],[0,.064]],[x,0,z],OUT,8);k.fine(()=>{for(const t of [.5,2.6,4.7])rod(k,[[x+r*.25*cos(t),-.05,z+r*.25*sin(t)],[x+r*1.05*cos(t),-.048,z+r*1.05*sin(t)]],.005,4,0)})})
  if(cowl){const u=e+.012,H=z+e+.02,L=z-e*.62,D=-(r*1.25+.05),P=[[0,H],[-.05,H],[D*.72,H-r*.38],[D,H-r*.95],[D,L]];for(let i=0;i<4;i++){const [f,g]=P[i],[h,j]=P[i+1];k.face([[x-u,h,j],[x+u,h,j],[x+u,f,g],[x-u,f,g]]);k.use('flat','#4b4d4a',()=>k.face([[x+u-.004,h+(i>1?.005:0),j-(i>2?0:.005)],[x-u+.004,h+(i>1?.005:0),j-(i>2?0:.005)],[x-u+.004,f+(i>2?.005:0),g-.005],[x+u-.004,f+(i>2?.005:0),g-.005]]))}
   const R=[[0,L],[D,L],[D,H-r*.95],[D*.72,H-r*.38],[-.05,H],[0,H]];k.face(R.map(([y,v])=>[x-u,y,v]));k.face(R.map(([y,v])=>[x+u,y,v]).reverse());k.use('flat','#4b4d4a',()=>{k.face(R.map(([y,v])=>[x-u+.005,y,v]).reverse());k.face(R.map(([y,v])=>[x+u-.005,y,v]))})}})
}

// ================================================================ lamps: only the lamp itself, see the top for its light
// Opal ball on a cast bracket, as on both sides of the entrance in 1932; (x,z) middle of its wall plate, r radius of the ball. kind 'cast' (1920s-40s) or 'plain' (a straight
// arm and a thin cup, 1950s-70s). bulb, glow: material and colour of the ball. 540 triangles (320 on weak devices), plain 460.
export function globeLamp(k,x,z,{r=.133,out=.2,kind='cast',colour='#262725',bulb='lamp',glow='#fff0d6',...o}={}){
 const n=low(k)?10:18,m=low(k)?8:10,f=r/.133,D=-out,cast=kind==='cast',zc=z+(cast?.118+r*.83:.064+r*.9);own(k)
 put(k,o,()=>{k.mat('iron',colour)
  if(cast){plate(k,chip(x-.079*f,z-.135*f,x+.079*f,z+.105*f,.018),-.02);k.box(x-.046*f,-.018,z-.168*f,x+.046*f,0,z-.135*f,'kt');k.fine(()=>block(k,x-.056*f,z-.108*f,x+.056*f,z+.06*f,-.032,.012,-.018),.5)
   rod(k,bends([[x,-.02,z-.05*f],[x,D*.55,z-.075*f],[x,D,z-.01*f],[x,D,z+.05*f]],.07,2),[.026,.025,.024,.022,.02,.019,.018,.018],6,0);k.lathe([[.014,.018],[.03,.03],[.025,.045],[.066*f,.084],[.077*f,.102],[.076*f,.117],[.068*f,.121]],x,D,z,m)
   k.fine(()=>rod(k,[[x,-.02,z+.045*f],[x,D*.42,z+.03*f],[x,D*.72,z-.045*f]],.0095,5,0),.5)}
  else{spin(k,[[.052,0],[.05,.012],[.03,.024],[.0,.026]],[x,0,z],OUT,m);rod(k,bends([[x,-.02,z],[x,D,z],[x,D,z+.04]],.045,3),.011,6,0);k.lathe([[.012,.0],[.028,.012],[.05*f,.036],[.058*f,.058],[.05*f,.066]],x,D,z+.012,m)}
  k.mat(bulb,glow);spin(k,ball(r,low(k)?6:8,cast?-62:-70,90),[x,D,zc],UP,n)})
 return [x,D+(o.y||0),zc]
}
// Enamelled shade on a curved arm (1920s-60s), as over the side door of 1956; (x,z) middle of the wall plate, out: reach of the arm, r radius of the shade.
// 409 triangles (337 on weak devices).
export function swanLamp(k,x,z,{out=.42,r=.16,rise=.17,colour='#46564d',inside='#d5d1c4',iron='#5d605b',bulb='lamp',glow='#ffe2b4',...o}={}){
 const n=low(k)?9:13,t=z+rise*.32,a=own(k)()
 put(k,o,()=>{k.mat('iron',iron);spin(k,[[.045,0],[.043,.012],[.022,.022],[0,.026]],[x,0,z],OUT,8);rod(k,bends([[x,-.02,z],[x,-out*.3,z+rise*.35],[x,-out*.62,z+rise],[x,-out*1.0,z+rise*.98],[x,-out,t]],.13,2),.0105,5,0)
  k.mat('panel',dye(colour,.92+.14*a));k.lathe([[r,-.115],[r*1.02,-.106],[r*.66,-.052],[r*.3,-.022],[.03,-.012],[.027,.034],[.01,.04]],x,-out,t,n)
  k.mat('panel',inside);k.lathe([[.02,-.03],[r*.3,-.035],[r*.64,-.063],[r,-.115]],x,-out,t,n);k.mat(bulb,glow);k.lathe([[0,-.122],[.022,-.112],[.029,-.092],[.012,-.034]],x,-out,t,7)})
 return [x,-out+(o.y||0),t-.1]
}
// Oval cast bulkhead lamp with a wire guard (1930s on), round: circular (1950s on). (x,z) its middle, w wide, h high. 258 triangles (110 on weak
// devices).
export function bulkhead(k,x,z,{w=.2,h=.125,round:circle=false,guard:wire=true,colour='#6b6d67',bulb='glow',glow='#e6dfc9',...o}={}){
 const n=low(k)?10:14,R=w/2,s=circle?1:h/w,C=[x,0,z],a=own(k)()
 put(k,o,()=>{k.mat('iron',dye(colour,.92+.14*a));spin(k,[[R,0],[R,.028],[R*.94,.04],[R*.8,.042]],C,OUT,n,1,s);k.use(bulb,glow,()=>spin(k,[[R*.82,.04],[R*.78,.06],[R*.56,.082],[0,.092]],C,OUT,n,1,s))
  if(wire)k.fine(()=>{const y=u=>-.046-.056*Math.sqrt(max(0,1-u*u)),e=R*.86,v=e*s;for(const c of [-.42,0,.42]){const q=Math.sqrt(1-c*c);rod(k,[-1,-.5,.5,1].map(u=>[x+c*e,y(hypot(c,u*q)),z+u*v*q]),.0042,4,0)}rod(k,[-1,-.6,0,.6,1].map(u=>[x+u*e,y(u)-.004,z]),.0042,4,0)},.5)})
 return [x,-.07+(o.y||0),z]
}
// Fluorescent lamp under a soffit; (x,y,z) middle of its top, l long, along x when deg is 0. kind 'batten' (1950s on), 'twin' (two tubes), 'trough' (with a reflector, 1960s-90s)
// or 'sealed' (weatherproof cover, 1980s on); drop: length of the two hanging rods. 28-70 triangles.
export function tubeLamp(k,x,y,z,{l=1.2,deg=0,kind='batten',drop=0,colour='#cfcdc3',bulb='lamp',glow='#eef2ea',birth,style}={}){
 const a=l/2,twin=kind==='twin',e=own(k)();k.frame(x,y,z,deg,()=>put(k,{birth,style},()=>{k.mat('panel',dye(colour,.94+.1*e));const t=-drop;if(drop)for(const s of [-1,1])k.box(s*a*.7-.006,-.006,t,s*a*.7+.006,.006,0,'tb')
  if(kind==='sealed'){const P=[[-.052,-.03],[.052,-.03],[.052,0],[-.052,0]];bar(k,[...P,P[0]],-a,a,t,P);k.use(bulb,glow,()=>bar(k,[[-.05,-.03],[-.042,-.07],[-.018,-.088],[.018,-.088],[.042,-.07],[.05,-.03]],-a+.012,a-.012,t));return}
  const W=twin?.05:.027;k.box(-a,-W,t-.045,a,W,t,drop?'':'t');if(kind==='trough')for(const s of [-1,1]){const f=[[-a,s*W,t-.02],[a,s*W,t-.02],[a,s*.13,t-.085],[-a,s*.13,t-.085]];const u=s>0?f:[...f].reverse();k.face(u);k.face([...u].reverse().map(p=>[p[0],p[1],p[2]-.003]))}
  for(const s of [-1,1])k.box(s*(a-.012)-.012,-W*.95,t-.096,s*(a-.012)+.012,W*.95,t-.045,'t');k.mat(bulb,glow);for(const c of twin?[-.034,.034]:[0])rod(k,[[-a+.022,c,t-.078],[a-.022,c,t-.078]],.0155,low(k)?5:7,0)}))
 return [x,y,z-drop-.08]
}
// Floodlight on a wall arm; (x,z) middle of its wall plate. kind 'halogen': finned box with a glass (1980s-2000s), 'led': flat plate (2010 on). w its width, tilt: degrees it looks
// down, deg: degrees it is turned to the side. 174 and 196 triangles.
export function floodlight(k,x,z,{w=.28,kind='halogen',out=.2,tilt=38,deg=0,colour='#3f4342',bulb='glow',glow='#d9d5c6',...o}={}){
 const led=kind==='led',h=led?w*.74:w*.66,d=led?.045:.13,e=w/2,c=-out-d*.5,a=own(k)()
 put(k,o,()=>{k.mat('iron',dye(colour,.92+.14*a));k.box(x-.045,-.01,z-.06,x+.045,0,z+.06,'k');rod(k,[[x,-.008,z],[x,-out+.04,z]],.014,6,0)
  k.frame(x,c,z,deg,()=>{k.box(-e-.02,-.014,-.012,-e-.014,.014,.012,'');for(const s of [-1,1])k.box(s*(e+.016)-.004,-.016,-.02,s*(e+.016)+.004,d*.5+.075,.02,'');k.box(-e-.02,d*.5+.067,-.02,e+.02,d*.5+.075,.02,'')
   tip(k,[0,0,0],tilt,'x',()=>{const H=h/2,F=-d/2;if(led)k.box(-e,F,-H,e,-F,H,'f');else{const B=[[-e,-H],[e,-H],[e,H],[-e,H]],s=.62;B.forEach((p,i)=>{const q=B[(i+1)%4];k.face([[p[0]*.8,-F,p[1]*s],[q[0]*.8,-F,q[1]*s],[q[0],F+.03,q[1]],[p[0],F+.03,p[1]]]);k.face([[p[0],F+.03,p[1]],[q[0],F+.03,q[1]],[q[0],F,q[1]],[p[0],F,p[1]]])});k.face(B.map(p=>[p[0]*.8,-F,p[1]*s]).reverse())}
    k.wall(-e,-H,e,H,[{x:-e+.018,z:-H+.018,w:w-.036,h:h-.036}],{y:F,depth:.01,runs:0});k.use(bulb,glow,()=>k.face([[-e+.018,F+.009,-H+.018],[e-.018,F+.009,-H+.018],[e-.018,F+.009,H-.018],[-e+.018,F+.009,H-.018]]))
    k.fine(()=>{const m=led?9:6;for(let i=0;i<m;i++){const u=(i+.5)/m*2-1;k.box(u*e*.78-.003,-F-.004,-H*.62,u*e*.78+.003,-F+.02,H*.62,'f')}},.5)})})})
 return [x,c+(o.y||0),z]
}
// Security camera; (x,z) middle of its wall plate. kind 'box': camera under a sunshield on an arm (1985 on), 'dome': white dome on a wall arm (2000 on).
// tilt: degrees it looks down, deg: degrees it is turned to the side. 192 and 278 triangles.
export function cctv(k,x,z,{kind='box',tilt=16,deg=0,out=.22,colour='#c9c9c2',...o}={}){
 const n=low(k)?8:12,a=own(k)()
 put(k,o,()=>{k.mat('panel',dye(colour,.95+.08*a));if(kind==='dome'){block(k,x-.045,z-.02,x+.045,z+.11,-.02,.004);rod(k,bends([[x,-.018,z+.06],[x,-out,z+.06],[x,-out,z+.01]],.06,3),.02,low(k)?6:8,0);k.lathe([[.058,-.075],[.066,-.075],[.072,-.068],[.072,-.022],[.056,-.002],[.022,.012]],x,-out,z,n);k.use('polished','#26292b',()=>k.lathe([[0,-.13],[.03,-.125],[.052,-.105],[.06,-.075]],x,-out,z,n));return}
  spin(k,[[.045,0],[.042,.014],[.016,.02]],[x,0,z],OUT,n);rod(k,bends([[x,-.015,z],[x,-out,z],[x,-out,z+.05]],.05,2),.012,6,0)
  k.frame(x,-out,z+.05,deg,()=>{k.box(-.02,-.03,0,.02,.03,.02,'');tip(k,[0,0,.03],tilt,'x',()=>{block(k,-.034,.02,.034,.088,-.15,.004,.1);k.face([[.034,.1,.02],[-.034,.1,.02],[-.034,.1,.088],[.034,.1,.088]]);k.use('flat',VOID,()=>disc(k,[0,-.1535,.054],OUT,.023,8));k.use('polished','#3b4650',()=>disc(k,[0,-.157,.054],OUT,.013,8))
   for(const s of [-1,1])k.box(s*.042-.002,-.185,.05,s*.042+.002,.105,.1,'');k.box(-.044,-.185,.098,.044,.105,.102,'')});k.use('rubber','#2c2d2c',()=>k.fine(()=>k.tube([[0,.09,.06],[.004,.14,.03],[.004,out-.004,-.09]],.0042,4)))})})
}

// ================================================================ dressings of openings and plain walls
// Projecting sill below an opening whose lower edge is z and whose left edge is x: it falls outwards, has a drip groove and small end blocks. over: how far it reaches past the
// opening on each side; back: how far it runs into the opening. nose: rounded front (1930s). 40 triangles.
export function sill(k,x,z,w,{out=.09,h=.07,over=.07,back=.1,colour='#d3cdbe',mat='stucco',drip=true,nose=false,blocks=true,soil=.45,...o}={}){
 const s=.012+out*.12,a=own(k)(),e=h*.42;put(k,o,()=>{k.mat(mat,dye(colour,.97+.05*a));k.stained(soil,()=>{const g=drip&&out>.05?[[out-.034,-h],[out-.034,-h+.012],[out-.02,-h+.012],[out-.02,-h]]:[],f=nose?[[out-.018,-h],[out-.004,-h+.012],[out,-h*.5],[out-.006,-s-.006],[out-.02,-s]]:[[out,-h],[out,-s]]
  bar(k,[[0,-h],...(nose?[]:g),...f,[0,0]],x-over,x+w+over,z,[[0,-h],...f,[0,0]])
  if(back)k.face([[x,0,z],[x+w,0,z],[x+w,back,z+.012],[x,back,z+.012]])
  if(blocks&&over>.03)for(const q of [x-over-.004,x+w+.004])k.box(q,-out-.004,z-e,q+over,0,z+.012,'k')})})
}
// Hood over an opening whose left edge is x and whose head is z; out: how far it stands out, over: past the opening on each side. kind 'slab': plain concrete with a fall and
// a drip (1930s-60s), 'eyebrow': thin slab with round ends (1930s-50s; drop: length of the ends turned down, as on the side of the Central Block), 'brackets': moulded slab
// on two scrolled brackets (1910s-30s; it reaches at least .1 past the opening). 18, 108 (172 with drop) and 134 triangles.
export function hood(k,x,z,w,{out=.28,kind='slab',over=.1,h=.075,lift=.03,drop=0,colour='#d5cfc0',mat='stucco',soil=.5,...o}={}){
 if(kind==='brackets')over=max(over,.1);const a=own(k)(),X=x-over,Y=x+w+over,b=z+lift
 put(k,o,()=>{k.mat(mat,dye(colour,.97+.05*a));k.stained(soil,()=>{
  if(kind==='eyebrow'){const R=min(out*.92,.3),n=low(k)?3:5,p=a=>a.map(([u,v])=>[u,v]),L=[[X,0],...arc(X+R,-out+R,R,180,270,n),...arc(Y-R,-out+R,R,270,360,n),[Y,0]];k.prism(L,b,b+h,{bottom:true});k.fine(()=>{const T=[[X+.03,0],...arc(X+R,-out+R,R-.03,180,270,n),...arc(Y-R,-out+R,R-.03,270,360,n),[Y-.03,0]];k.prism(T,b+h,b+h+.014)},.5)
   if(drop){const t=.055,s=(cx,a,c)=>arc(cx,-out+R,R,a,c,n),i=(cx,a,c)=>arc(cx,-out+R,R-t,a,c,n);k.prism([[X,0],...s(X+R,180,240),...i(X+R,240,180),[X+t,0]],b-drop,b,{top:false,bottom:true});k.prism([...s(Y-R,300,360),[Y,0],[Y-t,0],...i(Y-R,360,300)],b-drop,b,{top:false,bottom:true})}}
  else if(kind==='brackets'){bar(k,[[0,0],[out*.6,0],[out*.6,.02],[out*.72,.034],[out*.86,.046],[out*.9,.066],[out*.96,.07],[out,.074],[out,.074+h*.6],[out*.985,.08+h*.6],[0,.1+h]],X,Y,b);const q=.072,g=over-.022
   for(const c of [x-g+q/2,x+w+g-q/2]){bar(k,[[0,-.3],[out*.13,-.285],[out*.2,-.24],[out*.2,-.19],[out*.27,-.13],[out*.42,-.085],[out*.52,-.055],[out*.55,0],[0,0]],c-q/2,c+q/2,b);k.fine(()=>{bar(k,[[out*.2,-.235],[out*.2+.012,-.222],[out*.2+.012,-.2],[out*.2,-.19]],c-q/2-.006,c+q/2+.006,b);k.box(c-q/2-.01,-out*.57,b-.02,c+q/2+.01,0,b,'kt')},.5)}}
  else bar(k,[[0,0],[out-.05,0],[out-.05,.014],[out-.032,.014],[out-.032,0],[out,0],[out,h-.012],[0,h+.02]],X,Y,b,[[0,0],[out,0],[out,h-.012],[0,h+.02]])})})
}
// Keystone of an arch or flat head; (x,z) middle of its foot, w its width at the top, h its height. panel: raised field on its face; cap: small moulding on top. 1900s-30s. 40 triangles.
export function keystone(k,x,z,{w=.24,h=.34,out=.06,panel=true,cap=true,colour='#d5cfc0',mat='stucco',...o}={}){
 const a=own(k)(),b=w*.34,t=w/2,f=(g,y0,y1)=>plate(k,[[x-b+g,z+g],[x+b-g,z+g],[x+t-g*1.2,z+h-g],[x-t+g*1.2,z+h-g]],y0,y1)
 put(k,o,()=>{k.mat(mat,dye(colour,.97+.05*a));f(0,-out);if(panel)k.fine(()=>f(w*.15,-out-.012,-out),.5);if(cap){k.box(x-t-.012,-out-.014,z+h,x+t+.012,0,z+h+.03,'k');k.box(x-t-.026,-out-.03,z+h+.03,x+t+.026,0,z+h+.055,'k')}})
}
// Thin dark lines on a wall from (x0,z0) to (x1,z1): pour, panel and expansion joints. xs: places of the upright lines, zs: of the level ones; w their width; openings as given to
// kit.wall, the lines stop at them. proud: how far they stand off the wall face. 2 triangles a piece.
export function joints(k,x0,z0,x1,z1,{xs=[],zs=[],w=.012,colour='#77736a',mat='concrete',openings=[],proud=.007,...o}={}){
 const cut=(a,b,on)=>{let L=[[a,b]];for(const [s,e] of on)L=L.flatMap(([p,q])=>e<=p||s>=q?[[p,q]]:[[p,s],[e,q]].filter(([u,v])=>v-u>.02));return L},e=w/2;own(k)
 put(k,o,()=>{k.mat(mat,colour);k.fine(()=>{const q=(a,b,c,d)=>k.face([[a,-proud,b],[c,-proud,b],[c,-proud,d],[a,-proud,d]])
  for(const x of xs)for(const [a,b] of cut(z0,z1,openings.filter(p=>x>p.x-e&&x<p.x+p.w+e).map(p=>[p.z,p.z+p.h])))q(x-e,a,x+e,b);for(const z of zs)for(const [a,b] of cut(x0,x1,openings.filter(p=>z>p.z-e&&z<p.z+p.h+e).map(p=>[p.x,p.x+p.w])))q(a,z-e,b,z+e)})})
}
// Window bars of iron over an opening w by h; gap: how far in front of the wall face they stand (negative: inside the reveal). kind 'bars': upright rods and flat rails
// (all periods), 'diamond': lattice (1920s-60s), 'scroll': wrought scrolls between uprights (1920s-30s), 'flower': the flat-bar window flowers of the 1950s-70s.
// .9 x 1.4 m: 190, 176, 458 and 544 triangles.
export function grille(k,x,z,w,h,{kind='bars',gap=.03,pitch,colour='#5c625c',mat='iron',...o}={}){
 const Y=-gap,a=own(k)(),X=x+w,Z=z+h,H=(x0,x1,c,t=.007,d=.012)=>k.box(x0,Y-d,c-t,x1,Y+d,c+t,'klr'),V=(c,z0,z1,t=.006,d=.012)=>k.box(c-t,Y-d,z0,c+t,Y+d,z1,'ktb')
 put(k,o,()=>{k.mat(mat,dye(colour,.94+.1*a));const lugs=()=>{if(gap>.015)for(const q of [x+.004,X-.004])for(const c of [z+h*.12,z+h*.88])k.box(q-.012,Y,c-.012,q+.012,0,c+.012,'fk')}
  if(kind==='bars'){const n=max(2,round(w/(pitch||.115)));for(const c of h>1.1?[z+.09,z+h/2,Z-.09]:[z+.08,Z-.08])k.box(x-(gap>.01?.03:0),Y-.005,c-.016,X+(gap>.01?.03:0),Y+.005,c+.016,'k');k.fine(()=>{for(let i=0;i<n;i++)rod(k,[[x+w*(i+.5)/n,Y,z+.015],[x+w*(i+.5)/n,Y,Z-.015]],.0075,low(k)?4:5,3)});if(gap>.015)for(const c of [z+.09,Z-.09])for(const q of [x-.022,X+.022])k.box(q-.014,Y,c-.012,q+.014,0,c+.012,'fk');return}
  H(x,X,z+.01,.01);H(x,X,Z-.01,.01);V(x+.01,z,Z,.01);V(X-.01,z,Z,.01);lugs()
  if(kind==='diamond'){const p=pitch||.17,m=1.55,n=max(1,round(w/p)),q=w/n,L=h/m;k.fine(()=>{for(const s of [1,-1])for(let i=-Math.ceil(L/q);i<n+Math.ceil(L/q);i++){const c=s>0?x+i*q+q/2:X-i*q-q/2,at=t=>[c+s*t*L,z+t*h],t0=max(0,s>0?(x-c)/L:(c-X)/L),t1=min(1,s>0?(X-c)/L:(c-x)/L);if(t1-t0<.03)continue;const A=at(t0),B=at(t1);ribbon(k,[A,B],.011,Y-.004*s-.004,Y-.004*s+.003)}})}
  else if(kind==='scroll'){const n=max(1,round(w/(pitch||.3))),q=w/n,b=min(.27,.42/h),S=low(k)?[[90,.4],[-30,.8],[-90,1],[-180,1]]:[[90,.36],[35,.5],[-30,.72],[-85,.96],[-135,1],[-180,1]];for(let i=1;i<n;i++)V(x+q*i,z,Z,.006,.008);H(x,X,z+h*b,.007);H(x,X,Z-h*b,.007)
   const curl=(c,g,z0,z1)=>{const R=min(q*.225,(z1-z0)*.27),at=(e,[t,f],m)=>[c+g*(R+.007+R*f*cos(t*PI/180)),e+m*R*f*sin(t*PI/180)];ribbon(k,[...S.map(p=>at(z0+R+.004,p,1)),...[...S].reverse().map(p=>at(z1-R-.004,p,-1))],.009,Y-.008,Y,{sides:false})} // a C with both ends rolled in, back to back with its twin
   k.fine(()=>{for(let i=0;i<n;i++){const c=x+q*(i+.5);for(const g of [-1,1]){curl(c,g,z+.02,z+h*b-.007);curl(c,g,Z-h*b+.007,Z-.02)}rod(k,[[c,Y,z+h*b],[c,Y,Z-h*b]],.0065,4,0);for(const u of [z+.02+(h*b-.027)/2,z+h/2,Z-.02-(h*b-.027)/2])k.box(c-.015,Y-.013,u-.014,c+.015,Y+.01,u+.014,'k')}})}
  else{const p=pitch||.3,nx=max(1,round(w/p)),nz=max(1,round(h/p)),cx=w/nx,cz=h/nz,s=low(k)?3:5,o={sides:false};for(let i=1;i<nx;i++)V(x+cx*i,z,Z,.005,.009);for(let i=1;i<nz;i++)H(x,X,z+cz*i,.005,.008)
   k.fine(()=>{for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const u=x+cx*(i+.5),v=z+cz*(j+.5),r=min(cx,cz)/2;if((i+j)%2){ribbon(k,arc(u,v,r*.6,0,360,s*2).slice(0,-1),.009,Y-.006,Y,{...o,closed:true});for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]])ribbon(k,[[u+a*r*.6,v+b*r*.6],[u+a*cx/2,v+b*cz/2]],.008,Y-.006,Y,o)}
     else for(const [a,b,t] of [[1,1,180],[-1,1,270],[-1,-1,0],[1,-1,90]])ribbon(k,arc(u+a*cx/2,v+b*cz/2,r*.98,t,t+90,min(s,4)),.009,Y-.006,Y,o)}})}})
}
// Fly screen: thin frame with a middle rail and a mesh of fine lines that reads as a grey veil from afar. Stands before an opening w by h; open: degrees its leaf stands open
// (hinge at the left; negative: at the right). pitch: spacing of the mesh. 1920s on. 156 triangles (38 on weak devices), open 284.
export function flyscreen(k,x,z,w,h,{pitch=.028,open=0,colour='#8e9187',mesh='#5b6059',mat='paint',...o}={}){
 const a=own(k)(),s=open<0?-1:1,f=.034;put(k,o,()=>k.frame(s>0?x-.01:x+w+.01,-.012,z-.01,s>0?-open:-open,()=>{const W=w+.02,H=h+.02,X=s>0?0:-W,Y=X+W;k.mat(mat,dye(colour,.95+.08*a));for(const [l,r] of [[X,X+f],[Y-f,Y]])k.box(l,-.012,0,r,.01,H,open?'':'k');for(const c of [0,H*.46,H-f])k.box(X+f,-.012,c,Y-f,.01,c+f,open?'lr':'klr')
  k.fine(()=>k.use('flat',mesh,()=>{const g=.0026,p=low(k)?pitch*2:pitch,q=(a,b,c,d)=>{k.face([[a,0,b],[c,0,b],[c,0,d],[a,0,d]]);if(open)k.face([[c,.001,b],[a,.001,b],[a,.001,d],[c,.001,d]])};for(let i=1,n=round((W-2*f)/p);i<n;i++){const u=X+f+(W-2*f)*i/n;q(u-g,f,u+g,H-f)}for(let i=1,n=round((H-2*f)/p);i<n;i++){const v=f+(H-2*f)*i/n;q(X+f,v-g,Y-f,v+g)}}),.5)}))
}

// ================================================================ boxes, bells and boards
// Fire hose reel; (x,z) middle of its underside. kind 'cabinet': red steel box with a glazed door (1970s on), 'open': the reel itself on its bracket with valve and nozzle.
// w, h, d its size (.78 x .78 x .2). sign: lettering for the door from the atlas. 376 triangles (250 on weak devices), open 514.
export function hoseReel(k,x,z,{kind='cabinet',w=.78,h=.78,d=.2,colour='#98291f',sign,...o}={}){
 const q=own(k),a=q(),b=q(),n=low(k)?10:16,X=x-w/2,Y=x+w/2,cz=z+h*.52,R=min(w,h)*.33
 const reel=(y,r)=>{k.use('rubber','#2b2c2b',()=>spin(k,[[r*.9,0],[r*.94,.03],[r*.9,.06]],[x,y,cz],OUT,n));spin(k,[[r,.056],[r*1.02,.064],[r*.98,.073],[r*.8,.068]],[x,y,cz],OUT,n);k.use('rubber','#262725',()=>spin(k,[[r*.88,.044],[r*.66,.055],[r*.38,.044]],[x,y,cz],OUT,n));spin(k,[[r*.4,.05],[r*.38,.07],[.028,.074]],[x,y,cz],OUT,10);for(let i=0;i<6;i++){const t=i*PI/3+a*2;ribbon(k,[[x+r*.3*cos(t),cz+r*.3*sin(t)],[x+r*.86*cos(t),cz+r*.86*sin(t)]],.026,y-.0705,y-.06,{sides:false})}k.use('steel','#8e918d',()=>spin(k,[[.03,.07],[.028,.1],[0,.104]],[x,y,cz],OUT,8))}
 put(k,o,()=>{k.mat('panel',dye(colour,.94+.1*a))
  if(kind==='open'){k.box(x-.05,-.05,cz-.16,x+.05,0,cz+.16,'k');spin(k,[[R*.94,.05],[R,.06],[R,.066],[R*.6,.07]],[x,0,cz],OUT,n);reel(-.07,R);k.use('iron','#8b2b22',()=>{rod(k,bends([[x-R-.1,-.05,z-.3],[x-R-.1,-.05,cz],[x-.05,-.05,cz]],.06),.018,6,3)});k.use('gold','#97783f',()=>{rod(k,[[x-R-.1,-.05,cz-.16],[x-R-.1,-.05,cz-.06]],.03,6);rod(k,[[x+R*.8,-.12,cz-R*.6],[x+R*.84,-.13,cz-R*1.1]],[.016,.009],6)});return}
  k.box(X,-d,z,Y,0,z+h,'kf');const f=.055,D=-d;k.wall(X,z,Y,z+h,[{x:X+f,z:z+f,w:w-2*f,h:h*.8-f}],{y:D,depth:.075,runs:0});k.use('flat','#4a1712',()=>k.face([[X+f,D+.074,z+f],[Y-f,D+.074,z+f],[Y-f,D+.074,z+h*.8],[X+f,D+.074,z+h*.8]]));reel(D+.074,min(w/2-f,h*.4-f/2)*.92)
  k.fine(()=>{k.use('flat','#5d1a14',()=>{for(const [l,r,u,v] of [[X+.014,Y-.014,z+.012,z+.016],[X+.014,Y-.014,z+h-.016,z+h-.012],[X+.012,X+.016,z+.014,z+h-.014],[Y-.016,Y-.012,z+.014,z+h-.014]])k.box(l,D-.003,u,r,D,v,'klrtb')});k.use('chrome','#8a8d89',()=>k.box(Y-.04,D-.022,z+h*.42,Y-.02,D,z+h*.54,'k'));for(const c of [z+h*.18,z+h*.82])k.box(X-.006,D-.006,c-.03,X+.01,D+.02,c+.03,'k')},.5)
  if(sign)words(k,sign,x,z+h*.885,w*.7,h*.11,D-.006);else k.fine(()=>k.use('flat','#d8d3c4',()=>{k.box(x-w*.27,D-.003,z+h*.885,x+w*.27,D,z+h*.925,'klrtb');k.box(x-w*.2,D-.003,z+h*.845,x+w*.2,D,z+h*.868,'klrtb')}),.5)})
}
// Red electric fire bell on its box (1950s on); (x,z) its middle. 168 triangles.
export function fireBell(k,x,z,{r=.078,colour='#98291f',...o}={}){
 const a=own(k)(),n=low(k)?9:12;put(k,o,()=>{k.mat('panel',dye(colour,.95+.08*a));block(k,x-r*.62,z-r*.62,x+r*.62,z+r*.62,-.034,.005);k.use('flat','#401410',()=>spin(k,[[r*.96,-.038],[r*.5,-.03]],[x,0,z],[0,1,0],n));spin(k,[[r*.98,.036],[r,.042],[r*.96,.056],[r*.72,.072],[r*.34,.08],[0,.082]],[x,0,z],OUT,n);k.use('chrome','#8d908c',()=>spin(k,[[.011,.08],[.01,.09],[0,.091]],[x,0,z],OUT,6))})
}
// Break-glass call point (1970s on); (x,z) its middle, s its side. 28 triangles.
export function callPoint(k,x,z,{s=.09,colour='#a02c22',...o}={}){const e=s/2;own(k);put(k,o,()=>{k.mat('plastic',colour);block(k,x-e,z-e,x+e,z+e,-.05,.007);k.use('flat','#d3cfc2',()=>k.box(x-e*.62,-.053,z-e*.46,x+e*.62,-.05,z+e*.46,'klrtb'));k.fine(()=>k.use('flat','#2a2b2a',()=>{disc(k,[x,-.0565,z],OUT,e*.24,8);k.box(x-e*.62,-.053,z+e*.56,x+e*.62,-.05,z+e*.68,'klrtb')}),.5)})}
// Water tap on its pipe; (x,z) where the pipe meets the body, z0: where the pipe comes out of the ground (null: it comes straight out of the wall).
// 238 and 164 triangles.
export function tap(k,x,z,{z0=0,r=.0135,colour='#8f8e86',brass='#8d713e',...o}={}){
 const n=low(k)?5:6,c=-.045,a=own(k)();put(k,o,()=>{k.mat('iron',colour);if(z0===null)rod(k,[[x,0,z],[x,c-.01,z]],r,n,0);else{rod(k,bends([[x,c,z0],[x,c,z],[x,c-.03,z]],.03,2),r,n,0);k.fine(()=>{for(let m=max(1,round((z-z0)/.55)),j=0;j<m;j++){const h=z0+(z-z0)*(j+.6)/m;k.cylinder(x,c,h-.01,h+.01,r+.005,r+.005,n);k.box(x-.007,c+r,h-.007,x+.007,0,h+.007,'k');k.box(x-.022,-.006,h-.022,x+.022,0,h+.022,'k')}})}
  k.mat('gold',brass);spin(k,[[.02,0],[.02,.024],[.014,.031],[.0135,.062]],[x,c-.012,z],OUT,n+1);rod(k,bends([[x,c-.07,z],[x,c-.125,z-.002],[x,c-.13,z-.06]],.034,3),[.0135,.0135,.0135,.013,.0125,.012].slice(0,6),n,2);mouth(k,[x,c-.13,z-.06],DOWN,.009,6);k.cylinder(x,c-.06,z+.008,z+.042,.013,.0085,n);k.fine(()=>k.frame(x,c-.06,z,a*90-45,()=>{k.box(-.036,-.006,.042,.036,.006,.051,'');k.box(-.0065,-.03,.0425,.0065,.03,.0505,'')}))})
}
// Steel cabinet for meters; (x,z) middle of its underside. kind 'cabinet': louvred doors and a lock (1950s on), 'board': timber board with n round-glass meters and their wiring
// (1920s-60s). 182 triangles (56 on weak devices), a board with three meters 428.
export function meterBox(k,x,z,{kind='cabinet',w=kind==='board'?.95:.8,h=kind==='board'?.55:.95,d=.24,n=3,colour='#8d918b',...o}={}){
 const q=own(k),a=q(),X=x-w/2,Y=x+w/2,T=z+h
 put(k,o,()=>{if(kind==='board'){k.use('varnish',dye('#6b4d34',.93+.12*a),()=>block(k,X,z,Y,T,-.03,.006));const p=w/n;for(let i=0;i<n;i++){const c=X+p*(i+.5),g=z+h*.56;k.mat('iron','#33352f');plate(k,chip(c-.085,g-.1,c+.085,g+.1,.03),-.115,-.03);spin(k,[[.075,.115],[.072,.13],[.06,.132]],[c,0,g+.015],OUT,low(k)?8:14);k.use('flat','#c9c4b3',()=>disc(k,[c,-.118,g+.015],OUT,.061,low(k)?8:14));k.fine(()=>k.use('flat','#34332f',()=>k.box(c-.034,-.121,g+.012,c+.034,-.118,g+.03,'klrtb')),.5)
    k.box(c-.05,-.09,g-.145,c+.05,-.03,g-.1,'kt');k.box(c-.036,-.075,z+.05,c+.036,-.03,z+.13,'k');k.fine(()=>k.use('rubber','#393a36',()=>{for(const s of [-.02,.02])k.tube([[c+s,-.05,g-.14],[c+s,-.045,z+.12]],.0055,4)}))}k.use('iron','#6f6e66',()=>{for(const s of [-.3,.34])rod(k,[[x+w*s,-.02,T-.01],[x+w*s,-.02,T+.5]],.013,5)});return}
  k.mat('panel',dye(colour,.94+.1*a));k.stained(.5,()=>{k.box(X,-d,z,Y,0,T-.02,'k');bar(k,[[d+.02,-.004],[d+.02,.008],[0,.03]],X-.015,Y+.015,T-.02,[[0,-.004],[d+.02,-.004],[d+.02,.008],[0,.03]]);k.face([[X-.015,0,T-.024],[Y+.015,0,T-.024],[Y+.015,-d-.02,T-.024],[X-.015,-d-.02,T-.024]])});const D=-d,m=w>.55?2:1,p=(w-.04)/m
  for(let i=0;i<m;i++){const l=X+.02+p*i+.004,r=l+p-.008;block(k,l,z+.03,r,T-.045,D-.016,.004,D);k.fine(()=>k.frame(0,D-.016,0,0,()=>{slots(k,l+p*.2,T-.045-.17,p*.56,4,.03);slots(k,l+p*.2,z+.075,p*.56,3,.03)}),.5)}
  k.fine(()=>{k.use('iron','#4b4d49',()=>{k.box(x-.012+(m>1?-.028:w/2-.08),D-.04,z+h*.47,x+.012+(m>1?-.028:w/2-.08),D-.016,z+h*.58,'k')});for(const s of [X+.012,Y-.012])for(const c of [.2,.8])k.cylinder(s,D-.014,z+h*c-.03,z+h*c+.03,.008,.008,5)},.5)})
}
// Main switch; (x,z) middle of its underside. kind 'iron': cast case with a lever at the side (1920s-60s), 'steel': grey isolator with a turning handle (1980s on).
// up: length of the conduit that runs up from it. 130 triangles.
export function switchBox(k,x,z,{kind='iron',w=.2,h=.28,d=.12,up=.5,colour,...o}={}){
 const a=own(k)(),X=x-w/2,Y=x+w/2,iron=kind==='iron';put(k,o,()=>{k.mat(iron?'iron':'panel',dye(colour||(iron?'#454843':'#a3a6a1'),.94+.1*a));block(k,X,z,Y,z+h,-d,iron?.014:.005)
  if(iron){k.box(X-.012,-d*.62,z-.012,Y+.012,-d*.5,z+h+.012,'');rod(k,[[Y-.004,-d*.3,z+h*.5],[Y+.03,-d*.3,z+h*.5],[Y+.045,-d*.3,z+h*.78]],.0085,5);k.use('varnish','#4a2a1c',()=>rod(k,[[Y+.043,-d*.3,z+h*.75],[Y+.056,-d*.3,z+h*.98]],[.012,.015],6));k.fine(()=>k.use('panel','#9a8a5c',()=>k.box(x-w*.24,-d-.004,z+h*.62,x+w*.24,-d,z+h*.78,'k')),.5)}
  else{k.use('plastic','#c0a02c',()=>spin(k,[[.042,0],[.04,.008],[0,.009]],[x,-d,z+h*.6],OUT,low(k)?8:12));k.use('plastic','#8f2a20',()=>{spin(k,[[.024,.008],[.022,.02],[0,.021]],[x,-d,z+h*.6],OUT,8);k.box(x-.009,-d-.036,z+h*.6-.036,x+.009,-d-.018,z+h*.6+.036,'k')})}
  if(up)k.use('iron',iron?'#6e6d64':'#a5a69f',()=>{rod(k,[[x,-.03,z+h-.01],[x,-.03,z+h+up]],.0125,5,3);k.fine(()=>{k.cylinder(x,-.03,z+h,z+h+.022,.02,.02,6);k.box(x-.03,-.036,z+h+up*.6-.008,x+.03,0,z+h+up*.6+.008,'k')},.5)})})
}
// Notice board w by h with papers pinned to it. kind 'timber' (varnished frame, 1920s-60s) or 'alu' (1970s on); roof: small sloping cover for boards out of doors;
// papers: how many (from the size); sign: lettering for the head from the atlas. 1.2 x .9 m: 140 triangles
// (54 on weak devices).
export function noticeBoard(k,x,z,w,h,{kind='timber',papers=max(2,round(w*h*9)),roof=false,colour,cloth:felt,sign,...o}={}){
 const q=own(k),t=kind==='timber',f=t?.055:.035,a=q(),g=sign?.13:0,X=x+f,Z=z+f,W=w-2*f,H=h-2*f-g,m=max(1,Math.ceil(Math.sqrt(papers*W/max(.1,H)))),n=Math.ceil(papers/m),L=Array.from({length:papers},(_,i)=>[i,q(),q(),q(),q(),q()])
 put(k,o,()=>{k.mat(t?'varnish':'satin',dye(colour||(t?'#5d412b':'#a4a7a3'),.94+.1*a));const D=-.045;for(const [l,r] of [[x,x+f],[x+w-f,x+w]])k.box(l,D,z,r,0,z+h,'k');k.box(x+f,D,z,x+w-f,0,z+f,'klr');k.box(x+f,D,z+h-f-g,x+w-f,0,z+h,'klr');k.use('cloth',felt||(t?'#5a6650':'#6d7f86'),()=>k.face([[X,-.012,Z],[X+W,-.012,Z],[X+W,-.012,Z+H],[X,-.012,Z+H]]))
  if(roof){bar(k,[[0,0],[.16,0],[.16,.02],[0,.085]],x-.05,x+w+.05,z+h-.01)}if(sign)words(k,sign,x+w/2,z+h-f/2-g/2,w*.84,g*.8,D-.006)
  k.fine(()=>{for(const [i,b,c,d,e,s] of L){const cw=W/m,ch=H/n,pw=min(cw*.86,.21*(.85+.5*b)),ph=min(ch*.86,pw*(1.15+.35*c)),u=X+cw*(i%m+.5)+(cw-pw)*(d-.5)*.7,v=Z+ch*(Math.floor(i/m)+.5)+(ch-ph)*(e-.5)*.7,y=-.02-.002*(i%3);tip(k,[u,y,v+ph/2],(s-.5)*7,'y',()=>{k.use('flat',['#d9d3c2','#d2cab2','#cfd0c4','#d6c79f','#c9b6a6'][Math.floor(s*37)%5],()=>k.face([[u-pw/2,y,v-ph/2],[u+pw/2,y,v-ph/2],[u+pw/2,y,v+ph/2],[u-pw/2,y,v+ph/2]]))
    if(k.detail>.7)k.use('flat','#6d6a62',()=>{const r=3+Math.floor(b*3);for(let j=0;j<r;j++){const c0=v+ph*(.3-.62*j/r),l=pw*(j?.36:.24);k.face([[u-pw*.36,y-.002,c0-.004],[u-pw*.36+l*2,y-.002,c0-.004],[u-pw*.36+l*2,y-.002,c0+.004+(j?0:.008)],[u-pw*.36,y-.002,c0+.004+(j?0:.008)]])}})})}})})
}
// Letter box; (x,z) middle of its underside. kind 'house': steel or timber box with a sloping lid and a flap (1920s-70s), 'bank': cols by rows of small steel doors (1960s on).
// 46 triangles, a bank 24 a door.
export function postBox(k,x,z,{kind='house',w=.28,h=.36,d=.13,cols=3,rows=4,colour,...o}={}){
 const a=own(k)();put(k,o,()=>{if(kind==='bank'){const cw=.24,ch=.12,W=cols*cw+.03,H=rows*ch+.03,X=x-W/2;k.mat('satin',dye(colour||'#9fa3a0',.95+.08*a));k.box(X,-.17,z,X+W,0,z+H,'k');for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){const l=X+.015+cw*i+.005,b=z+.015+ch*j+.005;block(k,l,b,l+cw-.01,b+ch-.01,-.182,.003,-.17);k.use('flat',VOID,()=>k.box(l+.03,-.185,b+ch*.62,l+cw-.04,-.182,b+ch*.76,'klrtb'));k.fine(()=>k.use('flat','#4c4e4c',()=>disc(k,[l+cw*.82,-.1855,b+ch*.3],OUT,.008,6)),.5)}return}
  const X=x-w/2,Y=x+w/2,D=-d;k.mat('panel',dye(colour||'#5d6b5a',.94+.1*a));k.box(X,D,z,Y,0,z+h*.86,'kt');bar(k,[[d+.016,-.012],[d+.018,0],[0,h*.16]],X-.012,Y+.012,z+h*.86,[[0,-.012],[d+.016,-.012],[d+.018,0],[0,h*.16]]);k.face([[X-.012,0,z+h*.86-.012],[Y+.012,0,z+h*.86-.012],[Y+.012,D-.016,z+h*.86-.012],[X-.012,D-.016,z+h*.86-.012]])
  k.use('flat',VOID,()=>k.box(x-w*.32,D-.003,z+h*.66,x+w*.32,D,z+h*.74,'klrtb'));k.face([[x-w*.35,D-.02,z+h*.665],[x+w*.35,D-.02,z+h*.665],[x+w*.35,D-.004,z+h*.77],[x-w*.35,D-.004,z+h*.77]]);k.fine(()=>{block(k,X+.025,z+.03,Y-.025,z+h*.58,D-.008,.004,D);k.use('gold','#8a7040',()=>disc(k,[x,D-.011,z+h*.5],OUT,.011,8))},.5)})
}
// Cast holder for a flagpole, leaning out by deg from the wall; (x,z) middle of its plate. pole: length of the pole in it (0 none); flag: colour of a cloth that hangs from the pole.
// All periods. 104 triangles, with pole and flag 254.
export function flagHolder(k,x,z,{deg=42,pole=0,flag,colour='#3f413d',...o}={}){
 const q=own(k),a=q(),s=sin(deg*PI/180),c=cos(deg*PI/180),d=[0,-s,c],B=[x,-.03,z-.02];put(k,o,()=>{k.mat('iron',colour);plate(k,chip(x-.045,z-.1,x+.045,z+.08,.016),-.014);rod(k,[go(B,d,-.02),go(B,d,.17)],.026,8,3);k.fine(()=>{const e=go(B,d,.158);spin(k,[[.026,-.012],[.032,-.009],[.032,.009],[.026,.012]],e,d,8)},.5);if(!pole)mouth(k,go(B,d,.17),d,.019)
  if(pole){const E=go(B,d,.1+pole);k.use('varnish','#7d5f40',()=>rod(k,[go(B,d,.12),E],[.017,.012],6,0));k.use('gold','#a08544',()=>spin(k,ball(.026,4,-90,90),go(E,d,.018),d,8))
   if(flag){const w=pole*.62,A=go(E,d,-.05);k.use('cloth',flag,()=>cloth(k,(u,v)=>{const p=go(A,d,-u*w);return [p[0]+(.11*sin(u*8+a*6)+.03*sin(u*15+2))*v**.7*min(1,w),p[1]+.1*u*v*s,p[2]-v*w*(1.35-.35*u)]},8,3))}}})
}
// Lettering from the atlas in the middle of a field w by h, never stretched.
const words=(k,e,x,z,w,h,y)=>{const s=min(w,h*e.aspect);k.sign(e,x-s/2,z-s/e.aspect/2,s,undefined,{y})}
// Name plate w by h with a bevelled edge and four studs: dark bronze with bright raised letters (all periods); mat 'polished' gives stone, 'gold' with a dark ink polished brass,
// 'panel' enamel. sign: lettering from the atlas, else thin lines of the colour `ink` stand for it. 86 triangles.
export function plaque(k,x,z,w,h,{colour='#5a4733',mat='panel',lines=max(2,round(h/.07)),ink='#b39a68',sign,studs=true,...o}={}){
 const q=own(k),L=Array.from({length:12},()=>q());put(k,o,()=>{k.mat(mat,colour);block(k,x,z,x+w,z+h,-.02,min(.012,h*.08));if(sign)words(k,sign,x+w/2,z+h/2,w*.84,h*.76,-.026);else k.fine(()=>k.use('flat',ink,()=>{for(let i=0;i<lines;i++){const c=z+h*(.86-.72*(i+.5)/lines),e=(w*.38)*(i?.62+.38*L[i%12]:.8),t=h/lines*(i?.13:.2);k.face([[x+w/2-e,-.0235,c-t],[x+w/2+e,-.0235,c-t],[x+w/2+e,-.0235,c+t],[x+w/2-e,-.0235,c+t]])}}),.5)
  if(studs)k.fine(()=>{const e=min(.03,h*.12),r=min(.008,h*.05);for(const [u,v] of [[x+e,z+e],[x+w-e,z+e],[x+w-e,z+h-e],[x+e,z+h-e]])spin(k,[[r,.019],[r*.7,.026],[0,.028]],[u,0,v],OUT,5)},.8)})
}

// ================================================================ ladders, laundry, flowers and blinds
// Cat ladder from z0 to z1; x its middle, w between the stringers, off: its distance from the wall. cage: safety hoops from 2.3 m up; over: the stringers rise a metre above z1
// and come down behind the parapet. 1950s on (without a cage earlier). 5 m with a cage 864 triangles, 2.5 m without 212.
export function catLadder(k,x,z0,z1,{w=.42,off=.2,cage=true,over=true,rise=.3,colour='#8b8e8a',mat='iron',...o}={}){
 const a=own(k)(),S=[x-w/2,x+w/2],top=over?z1+.95:z1
 put(k,o,()=>{k.mat(mat,dye(colour,.94+.1*a));for(const s of S){k.box(s-.006,-off-.028,z0,s+.006,-off+.028,z1,over?'':'');if(over)rod(k,bends([[s,-off,z1-.12],[s,-off,top],[s,.42,top],[s,.42,z1-.02]],.16,3),.018,low(k)?5:6,0);for(let m=max(1,Math.ceil((z1-z0)/2)),i=0;i<=m;i++){const c=min(max(z0+.3,z0+(z1-z0)*i/m),z1-.25);k.box(s-.005,-off+.01,c-.022,s+.005,0,c+.022,'fk');k.box(s-.035,-.01,c-.04,s+.035,0,c+.04,'k')}}
  for(let z=z0+rise*.8;z<z1+.02;z+=rise)rod(k,[[S[0],-off,z],[S[1],-off,z]],.0105,low(k)?4:5,0)
  if(cage&&z1-z0>3){const R=.35,cy=-off-.34,n=low(k)?6:8,P=[[S[0],-off],...Array.from({length:n+1},(_,i)=>{const t=PI+PI*i/n;return [x+R*cos(t),cy+(R+.02)*sin(t)]}),[S[1],-off]],lo=z0+2.3,m=max(1,round((top-.05-lo)/.85)),band=(p,q,c,e)=>{const d=unit([q[1]-p[1],p[0]-q[0],0]),t=.006;k.face([[p[0]+d[0]*t,p[1]+d[1]*t,c-e],[q[0]+d[0]*t,q[1]+d[1]*t,c-e],[q[0]+d[0]*t,q[1]+d[1]*t,c+e],[p[0]+d[0]*t,p[1]+d[1]*t,c+e]]);k.face([[q[0],q[1],c-e],[p[0],p[1],c-e],[p[0],p[1],c+e],[q[0],q[1],c+e]]);k.fine(()=>k.face([[p[0]+d[0]*t,p[1]+d[1]*t,c+e],[q[0]+d[0]*t,q[1]+d[1]*t,c+e],[q[0],q[1],c+e],[p[0],p[1],c+e]]),.8)}
   for(let i=0;i<=m;i++){const c=lo+(top-.05-lo)*i/m;for(let j=0;j<P.length-1;j++)band(P[j],P[j+1],c,.022)}for(const j of n===8?[1,3,5,7,9]:[1,2,4,6,7]){const p=P[j],t=unit([P[min(j+1,n+1)][0]-P[j-1||1][0],P[min(j+1,n+1)][1]-P[j-1||1][1],0]),d=[t[1],-t[0]],e=.018,A=[p[0]-t[0]*e-d[0]*.008,p[1]-t[1]*e-d[1]*.008],B=[p[0]+t[0]*e-d[0]*.008,p[1]+t[1]*e-d[1]*.008];k.face([[...A,lo],[...B,lo],[...B,top-.05],[...A,top-.05]]);k.face([[...B,lo],[...A,lo],[...A,top-.05],[...B,top-.05]].map(q=>[q[0]-d[0]*.005,q[1]-d[1]*.005,q[2]]))}}})
}
// A piece of washing that hangs from a line along local x at height z: 'towel', 'shirt', 'trousers' or 'sheet'. t: 0-1, its folds; rise: slope of the line.
// About 40 triangles.
function garment(k,x,z,kind,s,t,rise=0){
 const hang=(f,nu,nv)=>cloth(k,(u,v)=>{const p=f(u,v);return [p[0],p[1],p[2]+rise*(p[0]-x)]},nu,nv),w=(kind==='sheet'?.95:kind==='towel'?.5:kind==='shirt'?.44:.36)*s,l=(kind==='sheet'?1.05:kind==='towel'?.72:kind==='shirt'?.66:.86)*s,f=(u,v,a)=>a*v*sin(u*9+t*6.3)+.012*sin(u*21+t*9)*v
 if(kind==='trousers'){for(const g of [-1,1])hang((u,v)=>[x+g*w*.27*(1+v*.12)+(u-.5)*w*(.52-.1*v),f(u+g,v,.02)+.012*(1-abs(2*u-1)),z-v*l],2,2);return}
 hang((u,v)=>[x+(u-.5)*w*(1-(kind==='shirt'?.06*sin(v*PI):.05*v)),f(u,v,kind==='sheet'?.045:.026),z-v*l*(1+.02*sin(u*5+t*4))],kind==='sheet'?6:4,2)
 if(kind==='shirt')for(const g of [-1,1])hang((u,v)=>{const p=u*.22*s,q=v*.17*s*(1-.15*u);return [x+g*(w*.47+p*.62)-g*q*.25*(1-u),.008*g+.012*u,z-.01-p*.78-q]},1,1)
}
// Washing put out to dry; (x,z) the middle at the wall. kind 'rack': aluminium frame before the window with rods along the wall (1970s on), 'pole': bamboo poles stuck out from
// iron sockets (1920s-70s). w its width, out its reach, clothes: how many pieces; tones: their colours. 292 triangles with five pieces.
export function laundryRack(k,x,z,{kind='rack',w=1.5,out=.6,clothes=5,tones=['#cfcabd','#c2c8c6','#a9b5bd','#c7b79f','#8b96a1','#b7a6a0'],...o}={}){
 const q=own(k),pole=kind==='pole',a=q(),C=Array.from({length:clothes},()=>[q(),q(),q(),q()]),K=['towel','shirt','trousers','shirt','towel','sheet']
 put(k,o,()=>{if(pole){const n=max(1,round(w/.75)),L=out>1?out:1.9,s=.13;for(let i=0;i<n;i++){const X=x+(n>1?(i/(n-1)-.5)*w:0);k.use('iron','#5c564c',()=>{k.box(X-.03,-.012,z-.07,X+.03,0,z+.06,'k');rod(k,[[X,-.01,z],[X,-.11,z+.11*s]],.028,6,3)});k.use('bamboo','#9a8558',()=>rod(k,[[X,-.03,z+.03*s],[X,-L,z+L*s]],[.019,.015],6));const m=C.filter((_,j)=>j%n===i);k.frame(X,0,z,-90,()=>{let u=.2;for(const [b,c,d,e] of m){const g=K[Math.floor(b*5)],S=.85+.2*c,l=g==='shirt'?.62:.46;if(u+l*S>L-.1)break;k.use('cloth',tones[Math.floor(d*tones.length)],()=>garment(k,u+l*S/2,(u+l*S/2)*s-.004,g,S,e,s));u+=l*S+.06}})}return}
  const D=-out,X=x-w/2,Y=x+w/2,R=4;k.mat('alu',dye('#a5a8a5',.94+.1*a));for(const s of [X,Y]){k.box(s-.012,D,z-.012,s+.012,0,z+.012,'k');k.box(s-.012,-.02,z-.3,s+.012,0,z-.012,'kt');rod(k,[[s,D*.72,z-.01],[s,-.012,z-.28]],.0085,4,0)}for(let i=0;i<R;i++)rod(k,[[X,D*(i+.55)/R,z+.004],[Y,D*(i+.55)/R,z+.004]],.0085,low(k)?4:5,0)
  const at=Array(R).fill(X+.05);C.forEach(([b,c,d,e],i)=>{const g=K[Math.floor(b*6)],S=.82+.22*c,l=(g==='sheet'?.95:g==='shirt'?.66:g==='towel'?.52:.42)*S,r=[3,1,2,0][i%4],u=at[r]+l/2+.12*d;if(u+l/2>Y)return;at[r]=u+l/2+.04;k.frame(0,D*(r+.55)/R,0,0,()=>k.use('cloth',tones[Math.floor(d*tones.length)],()=>garment(k,u,z-.004,g,S,e)))})})
}
// Flower box w long below a window, on iron brackets; (x,z) its lower left corner. kind 'timber', 'clay' or 'concrete'; plants: 0 bare soil … 1 full; bloom: colours of the flowers
// (false: none). All periods. 1 m: 700 triangles (310 on weak devices).
export function flowerBox(k,x,z,w,{h=.17,d=.2,gap=.03,kind='timber',plants=.85,leaf='#55693f',bloom=['#b0463f','#c98a96','#c9a653'],colour,...o}={}){
 const q=own(k),X=x,Y=x+w,B=-gap,F=-gap-d,clay=kind!=='timber',a=q(),N=max(1,round(w*10*plants)),L=Array.from({length:N},()=>Array.from({length:9},()=>q()))
 put(k,o,()=>{k.mat(clay?'stucco':'paint',dye(colour||(kind==='clay'?'#a0694c':kind==='concrete'?'#aaa598':'#6d7a68'),.94+.1*a));const e=clay?.02:0;k.stained(.4,()=>taper(k,[X+e,F+e,Y-e,B-e*.5,z],[X,F,Y,B,z+h],'','b'));if(clay)k.box(X-.01,F-.01,z+h-.035,Y+.01,B+.006,z+h,'t');tray(k,X-(clay?.01:0),F-(clay?.01:0),Y+(clay?.01:0),B+(clay?.006:0),z+h,.016+(clay?.008:0),.025,'#4a4034','ground')
  k.use('iron','#494b47',()=>{for(const u of w>1.3?[.12,.5,.88]:[.18,.82]){const s=X+w*u;k.box(s-.012,F-.008,z-.008,s+.012,0,z,'k');k.box(s-.012,-.01,z-.14,s+.012,0,z-.008,'kt');rod(k,[[s,F*.8,z-.008],[s,-.008,z-.13]],.0065,4,0)}})
  if(plants)k.fine(()=>L.forEach(([b,c,e,g,p,t,u,v,f],i)=>{const front=i%2,S=[t,u,v,f,b,e,c],R=.07+.025*c,H=(front?.07:.1)+.055*e*plants,J=low(k)?0:7,cx=X+w*(i+.25+.5*b)/N,cy=F+d*(front?.27:.66),at=(r,l,h)=>[cos(r)*l,min(sin(r)*l,-cy-.004),h]
   k.frame(cx,cy,z+h-.03,0,()=>{k.mat('cloth',dye(leaf,.5+.2*g));k.lathe([[R*.5,.032],[R*.86,H*.6],[0,H*.95]],0,0,0,5)
    // every other leaf hangs over the rim, the rest stand up. over: where, between its bend and its tip, a leaf passes the edge of the box; there it stays above the rim
    for(let j=0;j<J;j++){const s=S[j],m=S[(j+2)%7],stands=j%2,r=(j+.6*s)*TAU/J+p*TAU,l=R*(stands?.75:1.1)+.04*m,o=(.02+.012*s)/l/.62,y=H*(stands?.8:.42),over=((.012+min(sin(r)<0?(F-cy)/sin(r):9,((cos(r)>0?Y:X)-cx)/cos(r)))/l-.62)/.38,P=[at(r,R*(stands?.15:.5),y),at(r-o,l*.62,y+.02),at(r,l,stands?y+.046-.03*m:max(y-.006-.035*m,over>0&&over<1?y+.02-(y-.016)/over:0)),at(r+o,l*.62,y+.029)];k.mat('paint',dye(leaf,.7+.2*g+.35*s));for(const q of [[0,1,3],[1,2,3]]){k.face(q.map(m=>P[m]));k.face(q.reverse().map(m=>P[m]))}}
    // flowers on stalks: five petals round a deeper eye, turned to the light
    if(bloom)for(let j=0;j<(f>.55&&J?2:f>.2?1:0);j++){const r=(u+j*.42)*TAU,q=.02+.009*S[j+3],n=unit([cos(r)*.55,sin(r)*.3-.75,.6]),D=at(r,R*.55,H+.02+.035*S[j+1]),O=go(D,n,-q*.3),ax=aside(n),az=cross(n,ax),P=Array.from({length:10},(_,m)=>{const l=q*(m%2?.66:1);return go(go(D,ax,l*cos(m*PI/5)),az,l*sin(m*PI/5))})
     k.use('flat',dye(bloom[Math.floor((b+j*.37)%1*bloom.length*.999)],.86+.2*g),()=>{for(let m=1;m<10;m+=2)k.face([O,P[m],P[(m+1)%10],P[(m+2)%10]]);k.face([9,7,5,3,1].map(m=>P[m]))});if(J){rod(k,[at(r,R*.3,H*.6),O],.0028,3,0);k.use('flat','#d9c98a',()=>disc(k,go(D,n,-q*.12),n,q*.24,4))}}})}))})
}
// Canvas blind over an opening; (x,z) its upper left corner at the wall. l: length of the canvas, drop: 0 rolled up … 1 right down, out: how far arms push its foot from the wall
// (0: it hangs straight down, as between verandah posts), stripe: colour of every other strip, valance: depth of the edge that hangs from its foot, scallops: cut in tongues
// (as striped blinds have it) or straight. 1910s-60s. 2 m: 164 triangles, striped 422.
export function canvasBlind(k,x,z,w,{drop=.8,l=1.5,out=.75,colour='#c5bda6',stripe,valance=.13,scallops=!!stripe,iron='#565852',...o}={}){
 const q=own(k),a=q(),b=q(),D=max(.06,l*drop),e=min(out*min(1,drop*1.25),D*.94),H=Math.sqrt(D*D-e*e),Y0=-.07,n=stripe?max(3,round(w/.17)|1):max(2,round(w/.45)),m=drop<.15?1:low(k)?2:4,at=(u,v)=>[x+w*u,Y0-e*v+.012*sin(u*7+a*6)*sin(v*PI),z-.045-H*v-(out?.075*D*sin(v*PI):0)+(out?0:.0)]
 put(k,o,()=>{k.mat('iron',iron);const R=.024+.028*(1-drop);k.use('cloth',dye(colour,.9),()=>rod(k,[[x+.01,Y0+.012,z-.035],[x+w-.01,Y0+.012,z-.035]],R,low(k)?6:8,3));for(const u of [x-.012,x+w+.002])k.box(u,Y0-.03,z-.075,u+.01,0,z+.01,'k')
  const f=at(0,1),g=at(1,1);rod(k,[[f[0]-.015,f[1],f[2]],[g[0]+.015,g[1],g[2]]],.013,6,3);if(e>.1)for(const s of [f,g])rod(k,[[s[0]+(s===f?-.008:.008),s[1],s[2]],[s[0]+(s===f?-.008:.008),-.012,s[2]-min(.32,H*.3)]],.0085,4,0);else if(!out)k.fine(()=>{for(const s of [x-.006,x+w+.006])rod(k,[[s,Y0-.002,z-.04],[s,Y0-.002,z-l-.02]],.004,4,0)})
  for(let i=0;i<n;i++){k.mat('cloth',stripe&&i%2?stripe:colour);const u0=i/n,u1=(i+1)/n;cloth(k,(u,v)=>at(u0+(u1-u0)*u,v),1,m);if(valance)for(let j=0,J=scallops&&!stripe?2:1;j<J;j++){const p=u=>[x+w*u,f[1]-.012,f[2]+.008],n0=u=>unit([.07*cos(u*w*7+a*6),-1,0]),A=p(u0+(u1-u0)*j/J),B=p(u0+(u1-u0)*(j+1)/J),V=valance*(1+.05*b),g=u=>.01*sin(u*w*7+a*6),S=scallops?[A,[A[0],A[1]-.004,A[2]-V*.72],[A[0]+(B[0]-A[0])*.25,A[1]-.006,A[2]-V*.94],[(A[0]+B[0])/2,A[1]-.006,A[2]-V],[A[0]+(B[0]-A[0])*.75,A[1]-.006,A[2]-V*.94],[B[0],B[1]-.004,B[2]-V*.72],B]:[A,[A[0],A[1]-.006+g(u0),A[2]-V],[B[0],B[1]-.006+g(u1),B[2]-V],B];k.face(S,scallops?{}:{normals:[OUT,n0(u0),n0(u1),OUT]});k.face(S.map(s=>[s[0],s[1]+.004,s[2]]).reverse())}}})
}
// Split-bamboo blind under a lintel; (x,z) its upper left corner, l: its full length, drop: 0 rolled up … 1 right down. It is rolled from below by cords, so the roll hangs at its
// foot. Set y to hang it between posts or in a reveal; back: draw the inside too. 1900s-60s. 2 m: 150-218 triangles (40-60 on weak devices).
export function bambooBlind(k,x,z,w,{drop=.35,l=2.1,colour='#8c7a55',back=true,cords=true,...o}={}){
 const q=own(k),a=q(),R=.022+.055*Math.sqrt(1-drop),D=max(R,l*drop),n=low(k)?max(1,round(D/.2)):max(1,round(D/.06)),T=Array.from({length:60},()=>q()),y=v=>-.03-.02*sin(v*3+a*3)*drop,s=(a-.5)*.012*w,N=low(k)?7:10
 put(k,o,()=>{k.mat('bamboo',colour);k.box(x-.02,-.05,z-.045,x+w+.02,-.02,z,'');const zt=z-.045,p=(u,v,o=0)=>[x+w*u,y(v)-o,zt-D*v+s*(u-.5)*2*v]
  for(let i=0;i<n;i++){const v=i?i/n-.007/D:0,g=(i+1)/n,t=T[i%60];k.mat('bamboo',dye(colour,.9+.16*t));const e=-D*g*6,f=-D*v*6;k.face([p(0,g,.003),p(1,g,.003),p(1,v),p(0,v)],{uv:[[e,0],[e,w*2],[f,w*2],[f,0]]})}if(back){k.mat('bamboo',dye(colour,.72));k.face([p(1,1,-.006),p(0,1,-.006),p(0,0,-.006),p(1,0,-.006)],{uv:[[-D*6,w*2],[-D*6,0],[0,0],[0,w*2]]})}
  k.mat('bamboo',dye(colour,.94));const c=go(p(0,1),[0,1,.1],-R),d=go(p(1,1),[0,1,.1],-R);rod(k,[[c[0]-.012,c[1],c[2]],[d[0]+.012,d[1],d[2]]],R,N,3);k.fine(()=>{k.mat('bamboo',dye(colour,.62));for(const [e,g] of [[c,-1],[d,1]])disc(k,[e[0]+g*.0155,e[1],e[2]],[g,0,0],R*.45,6)},.5)
  if(cords)k.fine(()=>{k.mat('cloth','#b8ad92');for(const u of w>1.8?[.14,.5,.86]:[.18,.82]){const X=x+w*u,b=go(c,sub(d,c),u),f=b[1]-R-.004;k.face([[X-.006,f,b[2]],[X+.006,f,b[2]],[X+.006,-.053,z-.01],[X-.006,-.053,z-.01]]);spin(k,[[R+.004,-.007],[R+.004,.007]],b,[1,0,0],N)}
   const e=p(.965,0),L=.35+.4*a+D*.5;rod(k,[[e[0],-.06,zt+.02],[e[0]+.01,-.06,zt-L]],.0035,3,0);k.use('varnish','#6b4d34',()=>k.lathe([[0,-.05],[.011,-.04],[.008,0]],e[0]+.01,-.06,zt-L,6))},.5)})
}
