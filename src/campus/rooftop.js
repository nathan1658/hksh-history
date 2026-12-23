// Things on roofs, from the wash lines and riveted tanks of the 1920s to the heat pumps of today: tanks, pipes and ducts, machines, edges and coverings, aerials,
// and what people leave up there. Everything is drawn in the current local frame of the kit k.
//  (x,y,z) is the middle of the foot; the front looks towards -y and `deg` turns the thing counter-clockwise.
//  path is a list of plan points [x,y]; pipes and round ducts also take [x,y,up], up = how far the run lies above its usual height there. z is the level of the roof.
//  "Outside" is to the right of a path, as it is for a counter-clockwise ring.
//  birth and style go on to k.piece (left out: the kit decides). Each call takes one number from k.rand, whatever the level of detail, so neighbours never change.
import {PI,sin,cos,min,max,abs,hypot,atan2,rng} from '../engine/util.js'
const {round}=Math,TAU=PI*2,DEG=180/PI,DARK='#1f2322',UP=[0,0,1]
const own=k=>rng(1+Math.floor(k.rand()*4e9)),some=(k,n)=>k.detail<.5?max(5,round(n*.62)):n
const shade=(c,f)=>'#'+[1,3,5].map(i=>min(255,round(parseInt(c.slice(i,i+2),16)*f)).toString(16).padStart(2,'0')).join('')
const put=(k,{birth,style,pivot},fn)=>k.piece({birth,style,pivot},()=>k.use(null,null,fn))
const stand=(k,x,y,z,o,fn)=>put(k,o,()=>k.frame(x,y,z,o.deg||0,fn))
// ---- vectors and small shapes
const add=(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s],sub=(a,b)=>add(a,b,-1),unit=a=>{const l=hypot(...a)||1;return a.map(v=>v/l)},mid=(a,b,t=.5)=>a.map((v,i)=>v+(b[i]-v)*t)
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],aside=f=>unit(cross(abs(f[2])<.9?UP:[0,1,0],f))
// Straight bar from a to b. caps: 1 closes the end at a, 2 the end at b, 3 both; r1 makes it taper. Four sides give a square bar, r is then half its width.
function rod(k,a,b,r,n=6,caps=3,r1=r){
 const d=sub(b,a),L=hypot(...d)||1,f=unit(d),u=aside(f),v=cross(f,u),s=(r-r1)/L,q=n===4?Math.SQRT2:1,A=[],B=[],N=[]
 for(let i=0;i<=n;i++){const t=(i%n+(n===4?.5:0))/n*TAU,e=add(u.map(c=>c*cos(t)),v,sin(t));N.push(unit(add(e,f,s)));A.push(add(a,e,r*q));B.push(add(b,e,r1*q))}
 for(let i=0;i<n;i++){const j=i+1,U=[[i*r,0],[j*r,0],[j*r,L],[i*r,L]];if(r1<1e-4)k.face([A[i],A[j],b],{uv:U.slice(0,3),normals:[N[i],N[j],N[i]]});else k.face([A[i],A[j],B[j],B[i]],{uv:U,normals:n>4?[N[i],N[j],N[j],N[i]]:undefined})}
 if(caps&2&&r1>1e-4)k.face(B.slice(0,n));if(caps&1)k.face(A.slice(0,n).reverse())
}
// Points of a run with rounded corners: R radius of the bends, n steps in each.
const bend=(P,R,n=3)=>P.flatMap((p,i)=>{if(!i||i===P.length-1)return [p];const a=sub(P[i-1],p),b=sub(P[i+1],p),la=hypot(...a),lb=hypot(...b);if(la<1e-4||lb<1e-4||dot(a,b)<-.9995*la*lb)return [p];const t=min(R,la*(i<2?.92:.49),lb*(i>P.length-3?.92:.49)),A=add(p,a,t/la),B=add(p,b,t/lb);return Array.from({length:n+1},(_,j)=>mid(mid(A,p,j/n),mid(p,B,j/n),j/n))})
// Pipe with rounded corners; ends closed like those of a bar.
function pipe(k,P,r,{n=r<.04?6:7,R=r*2.4,caps=0,steps=r<.04?2:3}={}){
 const Q=bend(P,R,steps),m=Q.length-1;n=some(k,n);k.tube(Q,r,n);if(caps&1)plug(k,Q[0],sub(Q[0],Q[1]),r,n);if(caps&2)plug(k,Q[m],sub(Q[m],Q[m-1]),r,n)
}
const plug=(k,p,d,r,n)=>{const f=unit(d),u=aside(f),v=cross(f,u);k.face(Array.from({length:n},(_,i)=>add(add(p,u,r*cos(i/n*TAU)),v,r*sin(i/n*TAU))))}
const disc=(k,x,y,z,r,n,up=1)=>{const p=Array.from({length:n},(_,i)=>[x+r*cos(i/n*TAU),y+r*sin(i/n*TAU),z]);k.face(up>0?p:p.reverse())}
const hoop=(k,x,y,z,r0,r1,n,up=1)=>{for(let i=0;i<n;i++){const P=(r,j)=>[x+r*cos(j/n*TAU),y+r*sin(j/n*TAU),z],q=[P(r0,i),P(r1,i),P(r1,i+1),P(r0,i+1)];k.face(up>0?q:q.reverse())}}
const barrel=(k,x,y,z0,z1,r,n,r1=r)=>{for(let i=0;i<n;i++){const P=(j,z,q)=>[x+q*cos(j/n*TAU),y+q*sin(j/n*TAU),z];k.face([P(i+1,z0,r),P(i,z0,r),P(i,z1,r1),P(i+1,z1,r1)])}} // the inside of a tube
const tape=(k,a,b,w,z)=>{const l=hypot(b[0]-a[0],b[1]-a[1])||1,x=(b[1]-a[1])/l*w/2,y=(a[0]-b[0])/l*w/2;k.face([[a[0]+x,a[1]+y,z],[b[0]+x,b[1]+y,z],[b[0]-x,b[1]-y,z],[a[0]-x,a[1]-y,z]])} // flat strip seen from above
const hip=(k,x0,y0,x1,y1,z,rise)=>{const w=min(x1-x0,y1-y0)/2,X=x1-x0>=y1-y0,a=X?[x0+w,y0+w,z+rise]:[x0+w,y0+w,z+rise],b=X?[x1-w,y0+w,z+rise]:[x0+w,y1-w,z+rise],c=[[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]];if(X){k.face([c[0],c[1],b,a]);k.face([c[1],c[2],b]);k.face([c[2],c[3],a,b]);k.face([c[3],c[0],a])}else{k.face([c[0],c[1],a]);k.face([c[1],c[2],b,a]);k.face([c[2],c[3],b]);k.face([c[3],c[0],a,b])}} // top with a slight fall to all sides
const around=(k,x0,y0,x1,y1,fn)=>[[x0,y0,x1,y0],[x1,y0,x1,y1],[x1,y1,x0,y1],[x0,y1,x0,y0]].forEach((s,i)=>k.side(...s,0,L=>fn(L,i))) // the four sides of a box, each as a wall seen from outside
// Angle iron standing at x,y with its corner towards sx,sy.
const ell=(k,x,y,z0,z1,s,sx,sy,t=.009)=>{const p=[[0,0],[-s,0],[-s,-t],[-t,-t],[-t,-s],[0,-s]].map(([a,b])=>[x+sx*(s/2+a),y+sy*(s/2+b)]);k.prism(sx*sy>0?p:p.reverse(),z0,z1,{top:false})}
// Soft surface from f(u,v) -> [x,y,z], u and v 0-1, seen from both sides.
function cloth(k,f,nu,nv,both=true){
 const e=.004,g=(i,j)=>{const u=i/nu,v=j/nv,p=f(u,v),n=unit(cross(sub(f(u+e,v),f(u-e,v)),sub(f(u,v+e),f(u,v-e))));return [p,n]},G=Array.from({length:nu+1},(_,i)=>Array.from({length:nv+1},(_,j)=>g(i,j)))
 for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const q=[G[i][j],G[i+1][j],G[i+1][j+1],G[i][j+1]];k.face(q.map(a=>a[0]),{normals:q.map(a=>a[1])});if(both){[q[1],q[3]]=[q[3],q[1]];k.face(q.map(a=>a[0]),{normals:q.map(a=>a[1].map(c=>-c))})}}
}
// Plan path cut into lengths of about `step`; keep leaves that much free at the corners. Runs of cuts [x,y,ox,oy]: o is one step to the right, mitred at corners.
function cuts(path,step,{closed=false,keep=0}={}){
 const n=path.length,q=closed?n:n-1,dir=i=>{const a=path[i%n],b=path[(i+1)%n],l=hypot(b[0]-a[0],b[1]-a[1])||1e-6;return [(b[0]-a[0])/l,(b[1]-a[1])/l,l]}
 const at=i=>{const a=closed||i>0?dir((i+n-1)%n):null,b=closed||i<n-1?dir(i):null,u=a||b,v=b||a,x=u[1]+v[1],y=-u[0]-v[0],l=hypot(x,y)||1,m=1/max(.3,(x*u[1]-y*u[0])/l);return [path[i%n][0],path[i%n][1],x/l*m,y/l*m]}
 return Array.from({length:q},(_,i)=>{const [dx,dy,L]=dir(i),c0=closed||i?min(keep,L*.4):0,c1=closed||i<q-1?min(keep,L*.4):0,m=max(1,round((L-c0-c1)/step)),S=[at(i)],on=s=>S.push([path[i][0]+dx*s,path[i][1]+dy*s,dy,-dx])
  if(c0)on(c0);for(let j=1;j<m;j++)on(c0+(L-c0-c1)*j/m);if(c1)on(L-c1);S.push(at(i+1));S.dir=[dx,dy,L];return S})
}
// Where the runs need feet: at the first and the last joint and in between at most `most` apart; inset: also that far from both ends. -> [x,y,ox,oy,run,share of its length]
function feet(S,most=2.5,inset=0){
 const J=[],along=(s,c)=>((c[0]-s[0][0])*s.dir[0]+(c[1]-s[0][1])*s.dir[1]);let run=0;S.forEach((s,r)=>{const [dx,dy,L]=s.dir,on=d=>J.push([s[0][0]+dx*d,s[0][1]+dy*d,dy,-dx,r,d/L,run+d]);if(!r&&inset)on(min(inset,L*.3));for(let i=1;i<s.length-1;i++)on(along(s,s[i]));if(r===S.length-1&&inset)on(max(L-inset,L*.7));run+=L})
 if(!J.length){const s=S[0],[dx,dy,L]=s.dir;return [[s[0][0]+dx*L/2,s[0][1]+dy*L/2,dy,-dx,0,.5]]}
 let last=-9;return J.filter((j,i)=>{const end=!i||i===J.length-1;if(end&&i&&j[6]-last<.5||!end&&J[i+1][6]-last<=most)return false;last=j[6];return true})
}
const beside=(path,d,closed)=>{const R=cuts(path,1e9,{closed}),P=R.map(s=>s[0]);if(!closed)P.push(R[R.length-1].at(-1));return P.map((s,i)=>[s[0]+s[2]*d,s[1]+s[3]*d,path[i][2]||0])} // the same path, d to its right
const run3=(path,d,z)=>beside(path,d).map(p=>[p[0],p[1],p[2]+z])
const here=(k,s,z,fn)=>k.frame(s[0],s[1],z,atan2(s[2],-s[3])*DEG,fn) // local frame at a cut: x along the path, -y to its right
// Length of a moulding between two cuts; profile as in kit.sweep. ends: 1 closes the first, 2 the second.
function length(k,A,B,prof,z,ends=0,g=0){
 const dx=B[0]-A[0],dy=B[1]-A[1],L=hypot(dx,dy)||1,P=(s,p,e)=>[s[0]+s[2]*p[0]+dx/L*e,s[1]+s[3]*p[0]+dy/L*e,z+p[1]];let v=0
 for(let i=0;i<prof.length-1;i++){const a=prof[i],b=prof[i+1],H=hypot(b[0]-a[0],b[1]-a[1]);if(H<1e-5)continue;k.face([P(A,a,g),P(B,a,-g),P(B,b,-g),P(A,b,g)],{uv:[[0,v],[L,v],[L,v+H],[0,v+H]]});v+=H}
 if(ends&1)k.face(prof.map(p=>P(A,p,g)));if(ends&2)k.face(prof.map(p=>P(B,p,-g)).reverse())
}
// ---- fittings that many of the things below share
const wheel=(k,p,axis,r,colour)=>k.fine(()=>k.use('iron',colour,()=>{const f=unit(axis),u=aside(f),v=cross(f,u),at=q=>add(add(p,u,r*cos(q)),v,r*sin(q));k.tube(Array.from({length:7},(_,i)=>at(i/7*TAU)),.01+r*.03,3,true);for(const q of [.3,1.87])rod(k,at(q),at(q+PI),.008,3,0)}))
// Gate valve on a pipe of radius r that runs in direction dir through p, with its stem towards up. About 120 triangles.
function valve(k,p,dir,r,{up=UP,body='#565d5a',hand='#7c4841'}={}){
 const f=unit(dir),g=s=>add(p,f,s),e=r*1.7+.02,t=r*3+.05,m=r>.06?8:6;k.use('iron',body,()=>{for(const s of [-1,1])rod(k,g(s*e-.012),g(s*e+.012),r*1.6+.012,m);rod(k,g(-e),g(e),r*1.22+.004,m,0);rod(k,p,add(p,up,t),r*.6+.01,m-2,2);k.fine(()=>rod(k,add(p,up,t),add(p,up,t+.08),.011,3,0))});wheel(k,add(p,up,t+.06),up,max(.075,r*1.7),hand)
}
const collar=(k,p,dir,r,t=.03)=>{const f=unit(dir);rod(k,add(p,f,-t/2),add(p,f,t/2),r,some(k,8))}
const boot=(k,x,y,z,r,colour='#77797a')=>k.fine(()=>k.use('panel',colour,()=>k.lathe([[r*1.8+.025,.006],[r*1.16+.006,.05+r*.35],[r+.003,.06+r*.35]],x,y,z,some(k,8+round(r*20))))) // flashing where a pipe comes through the roof
const studs=(k,L)=>k.fine(()=>{const r=.0125,h=.009;for(const [x,y,z] of L){const c=[x,y-h,z],q=[[x-r,y,z-r],[x+r,y,z-r],[x+r,y,z+r],[x-r,y,z+r]],N=[[-.6,-.5,-.6],[.6,-.5,-.6],[.6,-.5,.6],[-.6,-.5,.6]];for(let i=0;i<4;i++)k.face([q[i],q[(i+1)%4],c],{normals:[N[i],N[(i+1)%4],[0,-1,0]]})}},.8) // rivet heads on a wall that looks to -y
// n louvre blades between x0,z0 and x1,z1 of a wall that looks to -y: a light nose with a lip and a dark back, so that they still read from afar. 6 triangles each, 4 on weak devices.
function slats(k,x0,z0,x1,z1,n,mat,colour,{y=0,deep=.06,lip=.014,dark=.42}={}){
 n=k.detail<.5?max(3,round(n*.6)):n;const p=(z1-z0)/n,h=p*.9-lip,m=.5,at=(j,q)=>[y+deep*q,z0+j*p+lip+h*q],strip=(j,q,s)=>{const [a,b]=at(j,q),[c,d]=at(j,s);k.face([[x0,a,b],[x1,a,b],[x1,c,d],[x0,c,d]])}
 k.use(mat,colour,()=>{for(let j=0;j<n;j++){strip(j,0,m);k.fine(()=>{const u=z0+j*p;k.face([[x0,y,u],[x1,y,u],[x1,y,u+lip],[x0,y,u+lip]])},.5)}});k.use(mat,shade(colour,dark),()=>{for(let j=0;j<n;j++)strip(j,m,1)})
}
// Fan in a ring, seen from above: lip, dark throat, blades, wire guard. z: deck it stands on, h: height of the ring, deep: how far down its floor lies, at most to the deck. About 230 triangles.
function fan(k,x,y,z,r,{h=.2,deep=.16,n=16,blades=5,guard=3,mat='panel',colour='#bfc0b8',blade='#6a7070',spin=0}={}){
 n=some(k,n);deep=min(deep,h-.006);const T=z+h,F=T-deep,t=max(.018,r*.045);k.use(mat,colour,()=>{rod(k,[x,y,z],[x,y,T],r+t,n,0);hoop(k,x,y,T,r,r+t,n)});k.use('flat',DARK,()=>{barrel(k,x,y,F,T,r,n);disc(k,x,y,F,r,n)})
 k.use('iron',blade,()=>{rod(k,[x,y,F],[x,y,F+deep*.62],r*.2,6,2);for(let i=0;i<blades;i++){const a=spin+i/blades*TAU,P=(q,s,e)=>[x+r*(q*cos(a)-s*sin(a)),y+r*(q*sin(a)+s*cos(a)),F+deep*e],q=[P(.15,-.1,.18),P(.94,-.24,.12),P(.94,.2,.5),P(.15,.1,.46)];k.face(q);if(k.detail>=.5)k.face([q[0],q[3],q[2],q[1]])}})
 if(guard)k.fine(()=>k.use('iron','#9aa09d',()=>{for(let i=1;i<=guard;i++)hoop(k,x,y,T+.012,r*i/(guard+.6)-.006,r*i/(guard+.6)+.006,n);for(const a of [.4,1.97])for(const s of [0,PI])tape(k,[x,y],[x+(r+t)*cos(a+s),y+(r+t)*sin(a+s)],.014,T+.004)}),.5)
}
// wall(x,z): where the wall is at that point when it is curved or does not reach down to the foot (undefined = no bracket there).
function climb(k,x,y,z0,z1,{w=.4,off=.17,hoops=false,over=0,mat='satin',colour='#8d9391',wall}={}){
 const q=y-off,H=z1-z0,n=max(2,round((H-.1)/.3)),top=z1+over;k.use(mat,colour,()=>{
  for(const s of [-1,1]){const a=x+s*w/2;k.box(a-.007,q-.027,z0,a+.007,q+.027,top);k.fine(()=>{const m=max(1,round((H-.5)/1.4));for(let i=0;i<=m;i++){const h=z0+.3+(H-.5)*i/m,e=wall?wall(a,h):y;if(e!==undefined)k.box(a-.005,q+.027,h-.02,a+.005,e,h+.02,'fk')}})}
  k.fine(()=>{for(let i=0;i<n;i++){const h=z0+.24+(H-.3)*i/(n-1);rod(k,[x-w/2,q,h],[x+w/2,q,h],.0115,4,0)}})
  if(hoops&&H>2.6){const Q=[[-w/2,0],[-w*.86,-.26],[-w*.66,-.6],[0,-.74],[w*.66,-.6],[w*.86,-.26],[w/2,0]].map(p=>[x+p[0],q+p[1]]),m=max(1,round((top-z0-2.3)/.9));for(let i=0;i<=m;i++){const h=z0+2.3+(top-.06-z0-2.3)*i/m;for(let j=0;j<6;j++){const a=Q[j],b=Q[j+1];for(const s of [0,1])k.face((s?[[...b,h-.02],[...a,h-.02],[...a,h+.02],[...b,h+.02]]:[[...a,h-.02],[...b,h-.02],[...b,h+.02],[...a,h+.02]]))}};k.fine(()=>{for(const j of [1,2,3,4,5])k.box(Q[j][0]-.012,Q[j][1]-.004,z0+2.28,Q[j][0]+.012,Q[j][1]+.004,top-.04,'tb')})}})
}
// Cat ladder with its back to a wall or tank face at y; off: distance from it, over: how far the strings stand above the top, hoops: safety cage from 2.3 m up. All periods.
// wall(x,z) gives the y of the wall at each bracket when it is not flat, or undefined where there is none.
// About 150 triangles for 3 m, 320 for 4 m with the cage.
export function ladder(k,x,y,z0,z1,{birth,style,pivot,...o}={}){own(k);return put(k,{birth,style,pivot},()=>climb(k,x,y,z0,z1,o))}
// ================================================================ tanks
// Water tank. kind: 'riveted' (1920s-50s) plates and angle iron on a braced stand; 'concrete' (1950s-70s) rendered box with lid, hatch and vent; 'grp' (1980s on)
// bolted panels a metre square; 'steel' (1980s on) upright stainless cylinder, w across. w,d,h: size of the tank; stand: height of what carries it; cat:false = no ladder.
// Defaults 2.4 x 1.5 x 1.4 on 1.3, 3 x 2.2 x 1.7 on .4, 3 x 2 x 2 on .45, 1.3 x 1.9 on .45. The ladder is on the front. Triangles: riveted 1800 (1100 without the rivet heads of strong devices), concrete 930, grp 1500, steel 1200.
export function waterTank(k,x,y,z,{kind='riveted',w,d,h,stand:lift,colour,cat=true,...o}={}){const r=own(k);stand(k,x,y,z,o,()=>({riveted,concrete:cast,grp:panels,steel:drum})[kind](k,r,{w,d,h,lift,colour,cat}));return k}
function riveted(k,r,{w=2.4,d=1.5,h=1.4,lift=1.3,colour,cat}){
 const W=w/2,D=d/2,t=lift+h,m=w>2.9?3:2,col=colour||r.pick(['#8c8f87','#80857f','#928d80']),iron='#5a5c58',a=r()*.3,gone=r()
 for(let i=0;i<m;i++)for(const s of [-1,1]){const u=-W+.05+(w-.1)*i/(m-1),v=s*(D-.05);k.use('concrete','#938e84',()=>k.box(u-.16,v-.16,0,u+.16,v+.16,.08));k.use('iron',iron,()=>{k.box(u-.1,v-.1,.08,u+.1,v+.1,.095);ell(k,u,v,.095,lift-.12,.075,u>0?1:-1,s)})}
 k.use('iron',iron,()=>{
  for(const s of [-1,1])k.box(-W-.02,s*(D-.035)-.035,lift-.12,W+.02,s*(D-.035)+.035,lift,'');const n=max(3,round(w/.6));for(let i=0;i<=n;i++)k.box(-W+.04+(w-.08)*i/n-.03,-D+.07,lift-.1,-W+.04+(w-.08)*i/n+.03,D-.07,lift,'tfk')
  for(const s of [-1,1]){for(let i=0;i<m-1;i++){const p=-W+.05+(w-.1)*i/(m-1),q=-W+.05+(w-.1)*(i+1)/(m-1),v=s*(D-.02);rod(k,[p,v,.16],[q,v,lift-.16],.013,4);rod(k,[p,v+s*.03,lift-.16],[q,v+s*.03,.16],.013,4)}const u=s*(W-.02);rod(k,[u,-D+.05,.16],[u,D-.05,lift-.16],.013,4);rod(k,[u+s*.03,D-.05,.16],[u+s*.03,-D+.05,lift-.16],.013,4)}
 })
 k.use('iron',col,()=>{
  k.box(-W,-D,lift,W,D,t-.02,'t');const R=[[-W,-D],[W,-D],[W,D],[-W,D]];k.sweep([[0,0],[.014,0],[.014,.07],[0,.07]],R,lift+.004,{closed:true});k.sweep([[0,-.07],[.014,-.07],[.014,-.012],[.065,-.012],[.065,0],[-.03,0]],R,t,{closed:true})
  around(k,-W,-D,W,D,L=>{const n=max(1,round(L/1.15)),q=[],P=.19;for(let i=0;i<=n;i++){const c=i===0?.028:i===n?L-.028:L*i/n,e=i%n?.045:.028;k.box(c-e,-.012,lift+.075,c+e,0,t-.072,'kbt');for(let j=0,m=round((h-.24)/P);j<=m;j++){const u=lift+.12+(h-.24)*j/m;q.push([c+(i%n?.024:0),-.012,u]);if(i%n)q.push([c-.024,-.012,u])}}
   for(let j=0,m=round((L-.1)/P);j<=m;j++){const u=.05+(L-.1)*j/m;q.push([u,-.014,lift+.04],[u,-.014,t-.042])}studs(k,q)})
  // loose sheets as a lid, with a flap over the ball valve
  const cut=[-W+.012,-.32*w,.3*w,W-.012];for(let i=0;i<3;i++){const e=i===1?.011:0;k.use('iron',shade(col,[.97,.88,1.03][i]),()=>k.box(cut[i]-(i===2?.05:0),-D+.012+e,t-.03,cut[i+1]+(i?0:.05),D-.012-e,t+.012+e))}for(const q of [-.32,.3])k.box(q*w-.025,-D+.03,t+.012,q*w+.025,D-.03,t+.04);if(w>1.6)k.fine(()=>k.use('stucco','#80695e',()=>{for(const [u,v,g] of [[-.41,.2,20],[-.04,-.3,70]])k.frame(u*w,v*d,t+.012,g+a*90,()=>k.box(-.11,-.052,0,.11,.052,.075))}));k.frame(W-.42,D-.36,t+.012,a*30-4,()=>{k.box(-.27,-.25,.0,.27,.25,.05);k.fine(()=>{rod(k,[-.2,.26,.045],[.2,.26,.045],.012,5);k.tube([[-.07,-.17,.05],[-.05,-.17,.1],[.05,-.17,.1],[.07,-.17,.05]],.007,3)})})
 })
 k.use('iron','#6d716c',()=>{const v=.12*D;pipe(k,[[-W,v,t-.17],[-W-.13,v,t-.17],[-W-.13,v,.3+a],[-W-.13,v-.18,.2+a]],.03,{caps:2});boot(k,W+.12,-.3*D,0,.024);pipe(k,[[W+.12,-.3*D,0],[W+.12,-.3*D,t+.13],[W-.18,-.3*D,t+.13],[W-.18,-.3*D,t]],.022,{n:6});k.fine(()=>{for(const q of [.35,.8])k.box(W-.0,-.3*D-.027,lift+h*q,W+.147,-.3*D+.027,lift+h*q+.025,'l')});boot(k,.2*w,.1,0,.03);pipe(k,[[.2*w,.1,0],[.2*w,.1,lift]],.03)})
 valve(k,[.2*w,.1,lift*.52],UP,.03,{up:[0,-1,0]});valve(k,[W+.12,-.3*D,.62],UP,.022,{up:[0,-1,0]});if(cat)climb(k,-W+.42+gone*.2,-D-.012,.0,t+.02,{off:.15,over:.02,mat:'iron',colour:'#6a6d68',wall:(u,v)=>v>lift?-D:undefined})
}
function cast(k,r,{w=3,d=2.2,h=1.7,lift=.4,colour,cat}){
 const W=w/2,D=d/2,t=lift+h,j=lift+h*.52,col=colour||r.pick(['#c3bcac','#bab4a6','#c8c2b4']),s=r()*.5,c=r()
 k.stained(.55,()=>k.use('stucco',col,()=>{
  const n=max(2,round(w/1.5)+1);for(let i=0;i<n;i++){const u=-W+.24+(w-.48)*i/(n-1);k.box(u-.13,-D+.12,0,u+.13,D-.12,lift,'bt')}
  k.box(-W+.014,-D+.014,j-.03,W-.014,D-.014,j+.04,'bt');k.box(-W,-D,lift,W,D,j-.008,'');k.box(-W,-D,j+.008,W,D,t,'t')
 }),.35)
 k.stained(.75,()=>k.use('concrete',col,()=>{const R=[[-W,-D],[W,-D],[W,D],[-W,D]];k.sweep([[0,.0],[.055,.0],[.055,-.012],[.08,-.012],[.08,.085]],R,t,{closed:true});hip(k,-W-.08,-D-.08,W+.08,D+.08,t+.085,.045)}))
 const hx=W-.55,hy=D-.55,T=t+.1;k.use('concrete','#aaa598',()=>k.box(hx-.36,hy-.36,T-.02,hx+.36,hy+.36,T+.1,'bt'));k.use('iron',r.pick(['#6d7b74','#7a7a73','#80766a']),()=>{k.box(hx-.39,hy-.39,T+.08,hx+.39,hy+.39,T+.125);k.fine(()=>{for(const q of [-.2,.2])k.box(hx+q-.03,hy+.36,T+.125,hx+q+.03,hy+.42,T+.145);k.tube([[hx-.08,hy-.26,T+.12],[hx-.07,hy-.26,T+.17],[hx+.07,hy-.26,T+.17],[hx+.08,hy-.26,T+.12]],.008,4)})})
 k.use('iron','#7f837f',()=>{const v=-D*.3;swan(k,-W+.5,D-.45,T-.03,.045,.42,c>.5?90:0);pipe(k,[[-W,v,t-.2],[-W-.14,v,t-.2],[-W-.14,v,.25],[-W-.2,v-.16,.14]],.032,{caps:2})
  pipe(k,[[W,v,lift+.16],[W+.4,v,lift+.16],[W+.4,v,0]],.038);boot(k,W+.4,v,0,.038);boot(k,W+.16,.3*D,0,.026);pipe(k,[[W+.16,.3*D,0],[W+.16,.3*D,t-.16],[W-.02,.3*D,t-.16]],.026,{n:6});k.fine(()=>{for(const q of [.3,.75])k.box(W,.3*D-.031,lift+h*q,W+.192,.3*D+.031,lift+h*q+.025,'l')})})
 valve(k,[W+.2,v0(D),lift+.16],[1,0,0],.038);valve(k,[W+.16,.3*D,.75+s*.3],UP,.026,{up:[1,0,0]});if(cat)climb(k,-W+.5+s*.6,-D,.0,t+.07,{off:.16,over:.0,mat:'iron',colour:'#7d807a',wall:(u,v)=>v>lift+.02?-D:undefined})
}
const v0=D=>-D*.3
function panels(k,r,{w=3,d=2,h=2,lift=.45,colour,cat}){
 const W=w/2,D=d/2,t=lift+h,nx=max(1,round(w)),ny=max(1,round(d)),nz=max(1,round(h)),col=colour||r.pick(['#cbc5b0','#c9c9bd','#b9c2be']),rib=c=>k.mat('plastic',c),q=r()*.4
 k.stained(.4,()=>k.use('concrete','#a09b90',()=>{for(let i=0;i<=nx;i++)k.box(-W+w*i/nx-.09,-D-.12,0,-W+w*i/nx+.09,D+.12,lift-.14)}));k.use('plastic','#8d8a7c',()=>k.face([[-W-.05,D+.05,lift-.004],[W+.05,D+.05,lift-.004],[W+.05,-D-.05,lift-.004],[-W-.05,-D-.05,lift-.004]]));k.use('satin','#8d9492',()=>k.sweep([[-.09,0],[.05,0],[.05,.02],[.0,.02],[.0,.12],[.05,.12],[.05,.14],[-.09,.14]],[[-W,-D],[W,-D],[W,D],[-W,D]],lift-.14,{closed:true}))
 k.use('plastic',col,()=>{
  around(k,-W,-D,W,D,(L,s)=>{const n=s%2?ny:nx,p=L/n,H=h/nz;for(let i=0;i<n;i++)for(let j=0;j<nz;j++)dent(k,i*p,lift+j*H,p,H)
   for(let i=1;i<n;i++)k.box(i*p-.014,-.05,lift,i*p+.014,0,t,'kbt')
   k.fine(()=>{const b=[];for(let j=0;j<nz;j++)for(let i=1;i<n;i++)for(const u of [.2,.5,.8])b.push([i*p-.03,-.0,lift+(j+u)*H],[i*p+.03,-.0,lift+(j+u)*H]);k.use('satin','#8b918f',()=>studs(k,b))},.8)})
  const R4=[[-W,-D],[W,-D],[W,D],[-W,D]];for(let j=0;j<=nz;j++)k.sweep([[0,-.014],[.056,-.014],[.056,.014],...j<nz?[[0,.014]]:[[-.03,.014],[-.03,0]]],R4,lift+h*j/nz,{closed:true});for(const [a,b] of R4)k.box(a-.034+(a>0?.034:-.034),b-.034+(b>0?.034:-.034),lift+.014,a+.034+(a>0?.034:-.034),b+.034+(b>0?.034:-.034),t-.014,'b')
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){const a=-W+w*i/nx,b=-W+w*(i+1)/nx,c=-D+d*j/ny,e=-D+d*(j+1)/ny,m=[(a+b)/2,(c+e)/2,t+.06],P=[[a,c,t+.004],[b,c,t+.004],[b,e,t+.004],[a,e,t+.004]];for(let s=0;s<4;s++)k.face([P[s],P[(s+1)%4],m])}
  k.fine(()=>{for(let i=1;i<nx;i++)k.box(-W+w*i/nx-.014,-D,t,-W+w*i/nx+.014,D,t+.056);for(let j=1;j<ny;j++)k.box(-W,-D+d*j/ny-.014,t,W,-D+d*j/ny+.014,t+.048)})
  const X=W-.5,Y=D-.5;rod(k,[X,Y,t],[X,Y,t+.13],.3,some(k,14),0);k.mat('plastic','#8f9a98');rod(k,[X,Y,t+.125],[X,Y,t+.17],.33,some(k,14),3,.3);k.fine(()=>k.box(X-.1,Y-.02,t+.17,X+.1,Y+.02,t+.2))
 })
 k.use('satin','#9ba19f',()=>{hat(k,-W+.5,-D+.5+q,t,.055,.29);const e=D*.35;pipe(k,[[-W,e,lift+.2],[-W-.42,e,lift+.2],[-W-.42,e,0]],.05,{n:8});pipe(k,[[-W-.17,-e,0],[-W-.17,-e,t-.24],[-W,-e,t-.24]],.035);collar(k,[-W-.05,e,lift+.2],[1,0,0],.095);collar(k,[-W-.05,-e,t-.24],[1,0,0],.07);k.fine(()=>{for(const s of [.3,.7])k.box(-W-.2,-e-.02,lift+h*s,-W,-e+.02,lift+h*s+.03,'r')});rod(k,[W+.1,-e,lift+.12],[W+.1,-e,t-.12],.014,5);for(const s of [lift+.15,t-.15])rod(k,[W-.02,-e,s],[W+.1,-e,s],.018,5)})
 valve(k,[-W-.24,D*.35,lift+.2],[1,0,0],.05,{body:'#4a6478'});valve(k,[-W-.17,-D*.35,.95+q],UP,.035,{up:[0,-1,0],body:'#4a6478'});if(cat)climb(k,-W+.38+q*.5,-D-.05,.0,t+.05,{off:.16,over:.55,mat:'satin',colour:'#a4aaa8',wall:(u,v)=>v>lift+.02?-D-.018:undefined})
}
// Pressed panel: flat rim and a cushion that stands out.
const dent=(k,x,z,w,h)=>{const e=.24,o=-.022,P=[[x,0,z],[x+w,0,z],[x+w,0,z+h],[x,0,z+h]],Q=[[x+w*e,o,z+h*e],[x+w-w*e,o,z+h*e],[x+w-w*e,o,z+h-h*e],[x+w*e,o,z+h-h*e]];for(let i=0;i<4;i++)k.face([P[i],P[(i+1)%4],Q[(i+1)%4],Q[i]]);k.face(Q)}
function drum(k,r,{w=1.3,h=1.9,lift=.45,colour,cat}){
 const R=w/2,t=lift+h,n=some(k,18),b=.014,B=u=>[[R,h*u-.03],[R+b,h*u],[R,h*u+.03]],a=20+r()*50,A=(q,s=R)=>[s*cos(q/DEG),s*sin(q/DEG)]
 k.use('concrete','#a19c91',()=>k.box(-R*.95,-R*.95,0,R*.95,R*.95,.1));k.use('satin','#8f9694',()=>{for(let i=0;i<4;i++){const [u,v]=A(45+90*i,R*.86);rod(k,[u,v,.1],[u,v,lift+.03],.028,6,0);k.box(u-.07,v-.07,.1,u+.07,v+.07,.112)}k.lathe([[R*.8,lift-.09],[R*.92,lift-.09],[R*.92,lift-.02],[R*.8,lift-.02]],0,0,0,n)})
 k.use('satin',colour||'#bfc4c2',()=>{k.lathe([[0,-.03],[R*.9,-.02],[R,.05],...B(.27),...B(.52),...B(.77),[R,h-.04],[R*.93,h+.03],[R*.5,h+.13],[0,h+.17]],0,0,lift,n);const [u,v]=A(a+180,R*.42);rod(k,[u,v,t+.06],[u,v,t+.2],.2,some(k,12),0);rod(k,[u,v,t+.195],[u,v,t+.225],.225,some(k,12),3,.21);k.fine(()=>k.tube([[u-.09,v,t+.22],[u-.08,v,t+.262],[u+.08,v,t+.262],[u+.09,v,t+.22]],.01,4));hat(k,...A(a,R*.45),t+.08,.035,.17)})
 k.use('satin','#a5abaa',()=>{const [u,v]=A(a+100),[p,q]=A(a+100,R+.17);pipe(k,[[u,v,t-.22],[p,q,t-.22],[p,q,0]],.025);const [e,f]=A(a+150),[g,i]=A(a+150,R+.22);pipe(k,[[e,f,lift+.16],[g,i,lift+.16],[g,i,0]],.034)});{const [g,i]=A(a+150,R+.22);valve(k,[g,i,lift*.55],UP,.034,{up:unit([g,i,0]),body:'#4a6478'})}
 if(cat)climb(k,0,-R-.02,.0,t+.02,{off:.14,over:.0,w:.36,colour:'#a5abaa',wall:(u,v)=>v>lift+.05&&v<t?-Math.sqrt(R*R-u*u)+.012:undefined})
}
// Pipes from a tank to the edge of the roof. path: plan points from the tank outward; up: height at which they leave the tank, z: roof. n pipes, the first of radius r.
// over: height of a parapet to climb at the end (0 = they go down through the roof), drop: how far they hang outside it. A valve near the tank, blocks every 1.3 m. All periods; about 600 triangles for 5 m, 250 of them in the two valves.
export function tankPipes(k,path,{z=0,up=.9,n=2,r=.034,lie=.12,over=0,drop=.6,gap=.14,colour='#8b908c',mat='iron',body,...o}={}){
 const q=own(k),tint=[0,1,2,3].map(()=>q()),S=cuts(path,1.3,{keep:.35}),last=S.at(-1),[dx,dy]=last.dir;put(k,o,()=>{
  for(let i=0;i<n;i++){const R=r*[1,.72,.85,.6][i%4],P=run3(path,(i-(n-1)/2)*gap,z+lie+R),a=P[0],b=P.at(-1),e=(d,h)=>[b[0]+dx*d,b[1]+dy*d,z+h],Q=[[a[0],a[1],z+up+i*.09],...P];if(over)Q.push(e(0,over+.07),e(.42,over+.07),e(.42,over-drop));else{Q.push(e(0,-.02));boot(k,b[0],b[1],z,R)}
   k.use(mat,i%2?'#9a9d97':colour,()=>{pipe(k,Q,R,{n:7,caps:3});k.fine(()=>{for(const s of S)if(s.dir[2]>1.5){const t=.25+.5*tint[i%4],p=[s[0][0]+(s.at(-1)[0]-s[0][0])*t,s[0][1]+(s.at(-1)[1]-s[0][1])*t],w=beside([p,[p[0]+s.dir[0],p[1]+s.dir[1]]],(i-(n-1)/2)*gap)[0];rod(k,[w[0]-s.dir[0]*.035,w[1]-s.dir[1]*.035,z+lie+R],[w[0]+s.dir[0]*.035,w[1]+s.dir[1]*.035,z+lie+R],R*1.35,6)}},.5)})
   if(up>.55)valve(k,[a[0],a[1],z+lie+R+(up-lie)*.45+i*.12],UP,R,{up:[S[0].dir[1],-S[0].dir[0],0],body})}
  k.use('concrete','#a19c90',()=>S.forEach(s=>s.slice(1,-1).forEach(c=>here(k,c,z,()=>k.box(-.07,-gap*n/2-.04,0,.07,gap*n/2+.04,lie)))))
 });return k
}
// ================================================================ pipes, ducts, trays
// Bank of n pipes side by side. h: height of what carries them; below .3 m concrete sleepers, above it steel goalposts, one every `step`. r: mean radius; colours: one for each pipe, repeated.
// lag: how many are lagged in sheet metal with bands; valves: how many have a gate valve; down: [start,end] turns that end down into the roof. 1950s on. About 1300 triangles for 4 pipes over 8 m, 1700 with a corner; 400 and 620 on weak devices.
export function pipeRack(k,path,{n=4,r=.055,z=0,h:H=.42,step=2.4,colours=['#9aa09d','#8a918e','#b3b0a5','#7d8883'],lag=1,valves=1,down=[false,false],colour='#7f8583',...o}={}){
 const q=own(k),P=[],gap=.07;let w=0;for(let i=0;i<n;i++){const l=i<lag,R=l?r*1.75:r*(.72+.55*q());P.push({R,l,at:w+R,c:l?'#b3b8b6':colours[i%colours.length],v:q(),t:q()});w+=2*R+gap}w-=gap;for(const p of P)p.at-=w/2
 put(k,o,()=>{
  const S=cuts(path,step,{keep:w/2+.3}),post=H>=.3,far=max(...P.map(p=>p.R))*3+.12,up=(j,t)=>(path[j][2]||0)*(1-t)+(path[j+1][2]||0)*t,G=S.flatMap((s,j)=>{ // supports stand clear of ends that turn down, and follow the height of the pipes
   const [dx,dy,L]=s.dir,on=d=>[s[0][0]+dx*d,s[0][1]+dy*d,dy,-dx,up(j,d/L)],o=s.slice(1,-1).map(c=>on((c[0]-s[0][0])*dx+(c[1]-s[0][1])*dy));if(!j)o.unshift(on(down[0]?min(far,L*.4):0));if(j===S.length-1)o.push(on(L-(down[1]?min(far,L*.4):0)));return o});for(const p of P){
   const Q=run3(path,p.at,z+H+p.R),a=Q[0],b=Q.at(-1),m=S.at(-1).dir,g=S[0].dir;if(down[0]){Q.unshift([a[0],a[1],z-.02]);boot(k,a[0],a[1],z,p.R)}if(down[1]){Q.push([b[0],b[1],z-.02]);boot(k,b[0],b[1],z,p.R)}
   k.use(p.l?'satin':'iron',p.c,()=>{pipe(k,Q,p.R,{n:p.R>.07?10:8,R:p.R*(p.l?2.2:3),caps:3});k.fine(()=>S.forEach((s,i)=>{const u=beside(path,p.at),A=u[i],B=u[i+1],L=hypot(B[0]-A[0],B[1]-A[1]),far=p.R*2.2+.05,e0=min(L*.4,i||down[0]?far:.15),e1=min(L*.4,i<S.length-1||down[1]?far:.15),M=max(0,L-e0-e1),pitch=p.l?.95:3.1,m=round(M/pitch),f=unit([s.dir[0],s.dir[1],((B[2]||0)-(A[2]||0))/L]);for(let j=0;j<=m;j++){if(!p.l&&(!j||j===m))continue;const c=mid([A[0],A[1],z+H+p.R+(A[2]||0)],[B[0],B[1],z+H+p.R+(B[2]||0)],(e0+M*(m?j/m:.5))/L);p.l?rod(k,add(c,f,-.02),add(c,f,.02),p.R+.008,some(k,10)):collar(k,c,f,p.R*1.45,.05)}}),.5)})}
  P.filter(p=>!p.l).slice(0,valves).forEach((p,i)=>{let s=0;S.forEach((q,j)=>{if(q.dir[2]>S[s].dir[2])s=j});const u=beside(path,p.at),c=mid([u[s][0],u[s][1],z+H+p.R+(u[s][2]||0)],[u[s+1][0],u[s+1][1],z+H+p.R+(u[s+1][2]||0)],.3+.4*((p.v+i*.37)%1));valve(k,c,[...S[s].dir.slice(0,2),0],p.R)})
  for(const c of G)here(k,c,z,()=>{const W=w/2+.07,h=H+c[4];if(post){k.use('satin',colour,()=>{for(const s of [-1,1]){k.box(-.03,s*W-.03,0,.03,s*W+.03,h-.08,'bt');k.fine(()=>k.box(-.08,s*W-.08,0,.08,s*W+.08,.012))}k.box(-.035,-W-.05,h-.08,.035,W+.05,h-.004,'')})}else k.use('concrete','#a19c90',()=>k.box(-.09,-W,0,.09,W,h-.004));k.fine(()=>k.use('iron','#6c726f',()=>{for(const p of P)rod(k,[-.012,-p.at,h+p.R],[.012,-p.at,h+p.R],p.R+.009,some(k,8))}),.8)})
 });return k
}
// Rectangular sheet-metal duct, w wide and h high, its underside `leg` above the roof: angle flanges every `pitch`, cross-broken panels between them, mitred corners, legs of angle iron.
// ends: [start,end] each 'open' (runs into something), 'cap', 'down' (turns down into the roof through a kerb) or 'mouth' (slanting intake with a grille). 1950s on;
// default is aged galvanised steel, mat 'brushed' = darker and shinier, 'panel' with a colour = painted, 'alu' = foil on lagging. About 470 triangles for 8 m with one corner.
export function duct(k,path,{w=.6,h=.45,z=0,leg=.35,pitch=1.2,ends=['down','cap'],mat='satin',colour='#c3c7c4',iron='#7e8482',...o}={}){
 const q=own(k),W=w/2,z0=z+leg,z1=z0+h,sag=()=>.004+.008*q(),G=[];for(let i=0;i<48;i++)G.push(sag()) // every panel is a little differently dented
 const S=cuts(path,pitch,{keep:W+.07}),at=(c,e,u)=>[c[0]+c[2]*e,c[1]+c[3]*e,u];put(k,o,()=>{let g=0
  const cross4=(P,n,s)=>{const m=[0,1,2].map(i=>(P[0][i]+P[2][i])/2+n[i]*s);for(let i=0;i<4;i++)k.face([P[i],P[(i+1)%4],m])}
  k.use(mat,colour,()=>{S.forEach((s,r)=>{const d=s.dir;for(let i=0;i<s.length-1;i++){const A=s[i],B=s[i+1],e=G[g++%48],t=[at(A,W,z1),at(B,W,z1),at(B,-W,z1),at(A,-W,z1)],R=[at(A,W,z0),at(B,W,z0),at(B,W,z1),at(A,W,z1)],L=[at(B,-W,z0),at(A,-W,z0),at(A,-W,z1),at(B,-W,z1)],flat=hypot(A[2],A[3])>1.01||hypot(B[2],B[3])>1.01
    if(flat||k.detail<.5){k.face(t);k.face(R);k.face(L)}else{cross4(t,UP,e);cross4(R,[d[1],-d[0],0],e);cross4(L,[-d[1],d[0],0],e)}k.face([at(A,-W,z0),at(B,-W,z0),at(B,W,z0),at(A,W,z0)])}})
   const end=(c,d,e)=>{if(e==='open')return;const f=(a,u)=>[c[0]+d[1]*a,c[1]-d[0]*a,u];if(e==='mouth'){const T=h*.75,M=(a,u,s)=>[c[0]+d[1]*a+d[0]*s,c[1]-d[0]*a+d[1]*s,u];k.face([M(W,z1,0),M(W,z1,T),M(-W,z1,T),M(-W,z1,0)]);k.face([M(W,z0,0),M(W,z1,T),M(W,z1,0)]);k.face([M(-W,z0,0),M(-W,z1,0),M(-W,z1,T)]);k.use('flat','#2a2e2d',()=>k.face([M(W,z0,0),M(-W,z0,0),M(-W,z1,T),M(W,z1,T)]));k.fine(()=>{for(const u of [.25,.5,.75])rod(k,M(W,z0+h*u,T*u+.005),M(-W,z0+h*u,T*u+.005),.008,4,0)});return}
     k.face([f(W,z0),f(-W,z0),f(-W,z1),f(W,z1)]);if(e==='down'){k.frame(c[0],c[1],z,atan2(-d[1],-d[0])*DEG,()=>{k.box(.0,-W,.1,h,W,leg,'bt');k.use('concrete','#a19c91',()=>k.box(-.09,-W-.09,0,h+.09,W+.09,.12))})}}
   const a=S[0],b=S.at(-1);end(a[0],[-a.dir[0],-a.dir[1]],ends[0]);end(b.at(-1),b.dir,ends[1])})
  // flanges: a pair of angles with the joint between them
  k.use(mat,shade(colour,.86),()=>S.forEach((s,r)=>s.forEach((c,i)=>{const first=!i,last=i===s.length-1;if(first&&(r||ends[0]==='mouth')||last&&(r<S.length-1||ends[1]==='mouth'))return;const d=s.dir,A=W+.032,B=W-.004,t=.02,f=first?.027:last?-.027:0
   const P=(e,u,v)=>[c[0]+d[1]*e+d[0]*(v+f),c[1]-d[0]*e+d[1]*(v+f),u],u1=z1+.032,u0=z0-.032,v1=z1-.004;for(const [p0,q0,p1,q1] of [[[A,u0],[A,u1],[B,z0],[B,v1]],[[A,u1],[-A,u1],[B,v1],[-B,v1]],[[-A,u1],[-A,u0],[-B,v1],[-B,z0]]]){k.face([P(p0[0],p0[1],-t),P(p0[0],p0[1],t),P(q0[0],q0[1],t),P(q0[0],q0[1],-t)]);k.face([P(p0[0],p0[1],t),P(p1[0],p1[1],t),P(q1[0],q1[1],t),P(q0[0],q0[1],t)]);k.face([P(q0[0],q0[1],-t),P(q1[0],q1[1],-t),P(p1[0],p1[1],-t),P(p0[0],p0[1],-t)])}})))
  if(leg>.06)k.use('satin',iron,()=>feet(S).forEach(c=>here(k,c,z,()=>{for(const e of [-1,1]){k.box(.03,e*(W+.03)-.02,0,.07,e*(W+.03)+.02,leg+min(.12,h*.3),'b');k.fine(()=>k.box(-.03,e*(W+.03)-.06,0,.13,e*(W+.03)+.06,.012))}k.box(.02,-W-.06,leg-.045,.08,W+.06,leg-.004,'')})))
 });return k
}
// Round spiral-wound duct of radius r, its underside `leg` above the roof: segmented bends, a joint band every `pitch`, half-round straps on legs. 1960s on. mat 'satin' = bare galvanised, 'panel' + colour = painted,
// 'alu' = lagged. down: [start,end] turns that end into the roof. About 750 triangles for 8 m, 950 with a corner.
export function roundDuct(k,path,{r=.2,z=0,leg=.3,pitch=1.5,mat='satin',colour='#b6bab8',iron='#7e8482',down=[true,false],...o}={}){
 own(k);const n=some(k,14),zc=z+leg+r,P=path.map(p=>[p[0],p[1],zc+(p[2]||0)]),S=cuts(path,pitch,{keep:r*2.1}),rise=j=>(path[j+1][2]||0)-(path[j][2]||0),hgt=(j,t)=>zc+(path[j][2]||0)+rise(j)*t,share=(s,c)=>((c[0]-s[0][0])*s.dir[0]+(c[1]-s[0][1])*s.dir[1])/s.dir[2];put(k,o,()=>{
  const a=P[0],b=P.at(-1);if(down[0])P.unshift([a[0],a[1],z+.05]);if(down[1])P.push([b[0],b[1],z+.05]);k.use(mat,colour,()=>{pipe(k,P,r,{n,R:r*1.9,steps:4,caps:3});const J=(p,d)=>{d=unit(d);rod(k,add(p,d,-.03),add(p,d,.03),r+.013,n,3)}
   S.forEach((s,j)=>{const d=[s.dir[0],s.dir[1],rise(j)/s.dir[2]];for(let i=0;i<s.length;i++){if(!i&&(j||down[0])||i===s.length-1&&(j<S.length-1||down[1]))continue;J([s[i][0],s[i][1],hgt(j,share(s,s[i]))],d)}});for(const [e,p] of [[down[0],a],[down[1],b]])if(e){J([p[0],p[1],z+.13],UP);k.use('concrete','#a19c91',()=>k.cylinder(p[0],p[1],z,z+.1,r+.12,r+.1,n))}})
  if(leg>.06)k.use('satin',iron,()=>feet(S,2.6).forEach(c=>{const t=hgt(c[4],c[5])-z;here(k,c,z,()=>{const x=.12;for(const e of [-1,1]){k.box(x-.02,e*(r+.03)-.02,0,x+.02,e*(r+.03)+.02,t+.02,'b');k.fine(()=>k.box(x-.07,e*(r+.03)-.06,0,x+.07,e*(r+.03)+.06,.012))}k.box(x-.03,-r-.06,t-r-.05,x+.03,r+.06,t-r-.004,'')})}))
 });return k
}
// Cable tray, w wide, on low brackets, with n cables lying in it; up: height of its bottom. 1960s on. About 360 triangles for 6 m, 420 with a corner.
export function cableTray(k,path,{w=.3,z=0,up=.2,n=5,step=1.6,mat='satin',colour='#a2a8a6',cables=['#2b2d2e','#383a3b','#4a4b49','#2b2d2e','#5b4a46'],...o}={}){
 const q=own(k),T=[0,1,2,3,4,5,6,7].map(()=>q()),W=w/2,S=cuts(path,step,{keep:.2});put(k,o,()=>{
  k.use(mat,colour,()=>S.forEach(s=>length(k,s[0],s.at(-1),[[W-.02,.055],[W-.02,.058],[W,.058],[W,0],[-W,0],[-W,.058],[-W+.02,.058],[-W+.02,.055],[-W+.004,.05],[-W+.004,.008],[W-.004,.008],[W-.004,.05],[W-.02,.055]].reverse(),z+up)))
  k.fine(()=>k.use(mat,colour,()=>{for(const [c,e] of [[S[0][0],-1],[S.at(-1).at(-1),1]])here(k,c,z+up,()=>{for(const [a,b,g,h] of [[-W,W,0,.008],[-W,-W+.004,.008,.058],[W-.004,W,.008,.058]]){const f=[[0,a,g],[0,b,g],[0,b,h],[0,a,h]];k.face(e>0?f:f.reverse())}})}));for(let i=0;i<min(n,8);i++){const r=.009+.009*T[i],P=[],e0=-W+.03+(w-.06)*(i+.5)/n;S.forEach((s,j)=>s.forEach((c,m)=>{if(j&&!m)return;const e=e0+(T[(i+m*3+j)%8]-.5)*.03;P.push([c[0]+c[2]*e,c[1]+c[3]*e,z+up+.01+r])}));k.fine(()=>k.use('rubber',cables[i%cables.length],()=>{const m=P.length-1;k.tube(P,r,4);plug(k,P[0],sub(P[0],P[1]),r,4);plug(k,P[m],sub(P[m],P[m-1]),r,4)}))}
  k.use('satin','#828886',()=>feet(S,1.7,.15).forEach(c=>here(k,c,z,()=>{for(const e of [-1,1])k.box(-.02,e*(W-.03)-.02,0,.02,e*(W-.03)+.02,up-.04,'bt');k.box(-.03,-W-.03,up-.04,.03,W+.03,up-.004,'')})))
 });return k
}
// ---- vents and flues
const swan=(k,x,y,z,r,h,deg=0,n=8)=>k.frame(x,y,z,deg,()=>{const R=r*2.3+.01,P=[[0,0,0],[0,0,h-R]];n=some(k,n);for(let i=1;i<=6;i++){const a=PI*i/6;P.push([0,-R+R*cos(a),h-R+R*sin(a)])}const e=h-R-r*1.2;P.push([0,-2*R,e]);k.tube(P,r,n);k.use('flat',DARK,()=>disc(k,0,-2*R,e-.004,r*.9,n,-1));rod(k,[0,-2*R,e],[0,-2*R,e+.03],r+.008,n)})
const hat=(k,x,y,z,r,h,n=8)=>{n=some(k,n);rod(k,[x,y,z],[x,y,z+h-r*.5],r,n,0);k.lathe([[r*.4,-.0],[r*1.9,0],[r*1.9,r*.25],[r*1.3,r*.75],[0,r]],x,y,z+h-r*.5,n)}
// Vent or cable pipe with its mouth turned down. r of the pipe, h to the top of the bend. All periods. About 200 triangles.
export function gooseneck(k,x,y,z,{r=.05,h=.6,mat='iron',colour='#8b918d',...o}={}){own(k);stand(k,x,y,z,o,()=>{boot(k,0,0,0,r);k.use(mat,colour,()=>swan(k,0,0,0,r,h))});return k}
// Vent cowl on a pipe of radius r, h high. kind: 'mushroom' (all periods), 'cone' (rain hat on three straps, 1920s-50s), 'h' (two short pipes on a cross pipe, on kitchen and drain vents, 1920s-60s),
// 'turbine' (spinning ventilator, 1960s on), 'hood' (square box with a wide lid, 1960s on; r half its width). Triangles: 300, 250, 460, 400, 70.
export function cowl(k,x,y,z,{kind='mushroom',r=kind==='h'?.085:.14,h=kind==='h'?.95:.55,mat,colour,...o}={}){
 const q=own(k),a=q()*TAU,n=some(k,12),paint=fn=>k.use(mat||'satin',colour||{mushroom:'#9fa5a2',cone:'#8a8d86',h:'#a39c8c',turbine:'#b2b7b6',hood:'#a6aca9'}[kind],fn);stand(k,x,y,z,o,()=>{if(kind!=='hood')boot(k,0,0,0,r)
  const straps=(R,z0,z1,s)=>{for(let i=0;i<3;i++){const t=a+i*TAU/3,c=cos(t),e=sin(t);rod(k,[R*c,R*e,z0],[s*c,s*e,z1],.011,4,1)}}
  if(kind==='mushroom')paint(()=>{const t=h-r*.95;rod(k,[0,0,0],[0,0,t],r,n,0);k.lathe([[r,t-.03],[r+.014,t-.03],[r+.014,t],[r-.01,t]],0,0,0,n);k.use('flat',DARK,()=>{disc(k,0,0,t-.004,r-.004,n);disc(k,0,0,t+r*.2,r*1.86,n,-1)});k.fine(()=>straps(r,t-.02,t+r*.24,r*1.3));k.lathe([[r*1.86,r*.2],[r*1.95,r*.12],[r*1.95,r*.32],[r*1.55,r*.62],[r*.8,r*.86],[0,r*.95]],0,0,t,n)})
  else if(kind==='cone')paint(()=>{const t=h-r*1.35;rod(k,[0,0,0],[0,0,t],r,n,0);k.lathe([[r,t-.05],[r+.012,t-.05],[r+.012,t],[r-.01,t]],0,0,0,n);k.use('flat',DARK,()=>{disc(k,0,0,t-.004,r-.004,n);disc(k,0,0,t+r*.52,r*1.66,n,-1)});straps(r+.012,t-.12,t+r*.6,r*1.5);k.lathe([[r*1.66,r*.52],[r*1.74,r*.48],[r*1.74,r*.54],[0,r*1.35]],0,0,t,n)})
  else if(kind==='h')paint(()=>{const L=r*4.2,m=some(k,10),t=h-r*2.4;rod(k,[0,0,0],[0,0,t],r,m,0);rod(k,[0,0,t*.55],[0,0,t*.55+.05],r+.014,m);rod(k,[-L/2,0,t],[L/2,0,t],r*.98,m,0);for(const s of [-1,1]){const u=s*L/2;rod(k,[u,0,t-r*2.2],[u,0,t+r*2.4],r,m,0);k.use('flat',DARK,()=>{disc(k,u,0,t+r*2.3,r*.985,m);disc(k,u,0,t-r*2.1,r*.985,m,-1)});for(const e of [-2.2,2.4])rod(k,[u,0,t+r*e-.02],[u,0,t+r*e+.02],r+.012,m,e<0?2:1);hoop(k,u,0,t+r*2.4+.02,r*.9,r+.012,m);hoop(k,u,0,t-r*2.2-.02,r*.9,r+.012,m,-1);k.use('flat',DARK,()=>{barrel(k,u,0,t+r*2.3,t+r*2.4+.02,r*.9,m);barrel(k,u,0,t-r*2.2-.02,t-r*2.1,r*.9,m)})}})
  else if(kind==='turbine')paint(()=>{const R=r*1.55,H=R*1.35,t=h-H,m=some(k,13);rod(k,[0,0,0],[0,0,t-.02],r,n,0);k.lathe([[r,t-.06],[R*.86,t-.02],[R*.86,t+.01],[r*.8,t+.01]],0,0,0,n);k.use('flat','#2b2f2f',()=>k.lathe([[R*.62,0],[R*.86,H*.3],[R*.86,H*.62],[R*.5,H*.93]],0,0,t,8))
   const F=[[.78,.0],[1,.28],[1.02,.6],[.55,.96]],P=(i,j,e)=>{const s=a+(i+e*.95+j*.16)/m*TAU,g=R*F[j][0]*(e?1:.9);return [g*cos(s),g*sin(s),t+H*F[j][1]]};for(const b of [0,1])k.use('satin',b?'#6f7473':colour||'#b2b7b6',()=>{for(let i=0;i<m;i++)for(let j=0;j<3;j++){const f=[P(i,j,0),P(i,j,1),P(i,j+1,1),P(i,j+1,0)];k.face(b?[f[0],f[3],f[2],f[1]]:f)}});k.lathe([[R*.56,H*.94],[R*.6,H*.97],[R*.42,H*1.05],[0,H*1.09]],0,0,t,n)})
  else paint(()=>{const e=r+.13,t=h-.16;k.use('concrete','#a19c91',()=>k.box(-r-.05,-r-.05,0,r+.05,r+.05,.14));k.box(-r,-r,.14,r,r,t,'bt');k.use('flat',DARK,()=>k.box(-r+.02,-r+.02,t-.0,r-.02,r-.02,t+.04,'bt'));const c=[[-e,-e],[e,-e],[e,e],[-e,e]];for(let i=0;i<4;i++){const A=c[i],B=c[(i+1)%4],g=.55;k.face([[...A,t-.05],[...B,t-.05],[...B,t+.03],[...A,t+.03]]);k.face([[...A,t+.03],[...B,t+.03],[B[0]*g,B[1]*g,h],[A[0]*g,A[1]*g,h]]);k.use('flat','#3a3f3e',()=>k.face([[...A,t-.05],[A[0]*r/e,A[1]*r/e,t-.02],[B[0]*r/e,B[1]*r/e,t-.02],[...B,t-.05]]))}k.face(c.map(p=>[p[0]*.55,p[1]*.55,h]));k.fine(()=>{for(const s of [-1,1])k.box(-.012+s*r*.9,-e*.55,h,.012+s*r*.9,e*.55,h+.02)},.5)})
 });return k
}
// Vent block over a shaft: solid foot, louvred sides between corner posts, concrete lid with a drip. 1930s-60s. brick: courses of bare brick instead of render. sides: which faces have louvres, 'fkrl' = all.
// About 220 triangles, 550 in brick, 770 with its upright joints on strong devices.
export function ventBlock(k,x,y,z,{w=1.3,d=.9,h=1.15,sill=.42,brick=false,sides='fkrl',mat='stucco',colour,slat='#7d8078',lid='#b1aa9c',...o}={}){
 const q=own(k),col=colour||(brick?q.pick(['#836f66','#7b675f','#88766c']):q.pick(['#d0c9b9','#cbc3b2','#d3cdc0'])),t=h-.1,pen=(q()-.5)*.02;stand(k,x,y,z,o,()=>{const W=w/2,D=d/2,P=.13,top=t-.09
  k.use('flat',DARK,()=>around(k,-W+.11,-D+.11,W-.11,D-.11,L=>k.face([[0,0,h*sill],[L,0,h*sill],[L,0,top],[0,0,top]])));k.stained(.6,()=>k.use(mat,brick?'#a89d8d':col,()=>{k.box(-W,-D,0,W,D,h*sill,'b');for(const a of [-1,1])for(const b of [-1,1])k.box(a>0?W-P:-W,b>0?D-P:-D,h*sill,a>0?W:-W+P,b>0?D:-D+P,top,'bt');k.box(-W,-D,top,W,D,t,'t')}),.4)
  if(brick)k.fine(()=>k.use(mat,col,()=>around(k,-W,-D,W,D,(L,g)=>{const shut=!sides.includes('frkl'[g]);for(let i=0;i*.075<t-.01;i++){const a=i*.075+.006,b=min(a+.063,t-.004),low=shut||b<h*sill+.03||a>top-.03;for(const [p,q] of low?[[-.006,L+.006]]:[[-.006,P],[L-P,L+.006]]){k.face([[p,-.006,a],[q,-.006,a],[q,-.006,b],[p,-.006,b]]);k.face([[p,-.006,b],[q,-.006,b],[q,0,b],[p,0,b]])}}})),.5)
  if(brick)k.fine(()=>k.use(mat,'#a89d8d',()=>around(k,-W,-D,W,D,(L,g)=>{const end=sides.includes('frkl'[g])?h*sill:t;for(let i=0;i*.075<end-.05;i++){const a=i*.075+.006;for(let u=i%2?.225:.1125;u<L-.05;u+=.225)k.face([[u-.005,-.0105,a],[u+.005,-.0105,a],[u+.005,-.0105,a+.063],[u-.005,-.0105,a+.063]])}})),.8)
  k.use('stucco',slat,()=>around(k,-W,-D,W,D,(L,i)=>{const s='frkl'[i],a=P,b=L-P;if(sides.includes(s))slats(k,a,h*sill,b,top,max(3,round((top-h*sill)/.105)),'stucco',slat,{y:.02,deep:.085,lip:.02});else k.use(mat,brick?'#a89d8d':col,()=>k.box(a,brick?0:.02,h*sill,b,.1,top,'lrbtk'))}))
  k.stained(.8,()=>k.use('concrete',lid,()=>{const R=[[-W,-D],[W,-D],[W,D],[-W,D]];k.sweep([[0,0],[0,.012],[.045,.012],[.045,0],[.07,0],[.07,.075]],R,t,{closed:true});hip(k,-W-.07,-D-.07,W+.07,D+.07,t+.075,.03+pen)}))});return k
}
// Steel flue: base plate, flanged lengths, open or hatted top, wire stays. h high, r radius; stays: how many (0 none), spread: how far away they are tied; cap: 'open' | 'cone'; colour '#2f3133' = black boiler flue of
// the 1930s-80s, '#bfc4c2' with mat 'satin' = insulated stainless flue of the 1990s on; rungs: climbing irons. About 530 triangles with three stays, 6 m.
export function flue(k,x,y,z,h,{r=.22,stays=3,spread,cap='open',mat='iron',colour='#34373a',rungs=false,band=2.4,...o}={}){
 const q=own(k),a=30+q()*40,n=some(k,16),s=spread||h*.42;stand(k,x,y,z,o,()=>{
  k.use('concrete','#9b968b',()=>k.box(-r-.22,-r-.22,0,r+.22,r+.22,.16));k.use(mat,colour,()=>{k.box(-r-.12,-r-.12,.16,r+.12,r+.12,.185);for(let i=0;i<4;i++){const t=i*PI/2;k.fine(()=>k.frame(0,0,.185,i*90+45,()=>{k.face([[r,-.008,0],[r+.11,-.008,0],[r,-.008,.2]]);k.face([[r+.11,.008,0],[r,.008,0],[r,.008,.2]]);k.face([[r+.11,-.008,0],[r+.11,.008,0],[r,.008,.2],[r,-.008,.2]])}))}
   rod(k,[0,0,.185],[0,0,h],r,n,0);const m=max(1,round((h-.6)/band));for(let i=1;i<=m;i++){const u=.185+(h-.35)*i/m;for(const e of [-.017,.017])rod(k,[0,0,u+e-.012],[0,0,u+e+.012],r+.045,n)}
   if(cap==='cone'){k.fine(()=>{for(let i=0;i<4;i++){const c=cos(i*PI/2),e=sin(i*PI/2);rod(k,[r*c,r*e,h-.1],[r*1.3*c,r*1.3*e,h+r*.75],.012,4,0)}});k.lathe([[r*1.5,r*.7],[r*1.56,r*.66],[r*1.56,r*.72],[0,r*1.5]],0,0,h,n);k.use('flat',DARK,()=>disc(k,0,0,h+r*.7,r*1.5,n,-1))}hoop(k,0,0,h,r-.012,r,n)})
  k.use('flat','#17191a',()=>{barrel(k,0,0,h-r*2.2,h,r-.012,n);disc(k,0,0,h-r*2.2,r-.012,n)})
  if(rungs)k.fine(()=>k.use(mat,colour,()=>{const g=min(.13,r*.7),e=.01-Math.sqrt(r*r-g*g);for(let u=1;u<h-.3;u+=.3)k.tube([[-g,e,u],[-g,-r-.11,u],[g,-r-.11,u],[g,e,u]],.009,3)}))
  if(stays){const e=h*.72;k.use(mat,colour,()=>rod(k,[0,0,e-.03],[0,0,e+.03],r+.025,n));for(let i=0;i<stays;i++){const t=(a+i*360/stays)/DEG,c=cos(t),d=sin(t),A=[c*(r+.01),d*(r+.01),e],B=[c*s,d*s,.085];k.use('concrete','#9b968b',()=>k.box(B[0]-.12,B[1]-.12,0,B[0]+.12,B[1]+.12,.09));k.fine(()=>k.use('iron','#4b4f50',()=>{rod(k,A,B,.007,3,0);const p=mid(A,B,.86),g=mid(A,B,.93);rod(k,p,g,.02,4)}))}}
 });return k
}
// ================================================================ machines
// Raised machine foot of concrete with worn arrises, for whatever stands on it. From the 1950s on. 18 triangles.
export function plinth(k,x,y,z,{w=1.5,d=1,h=.15,colour='#9f9a8f',mat='concrete',...o}={}){own(k);stand(k,x,y,z,o,()=>k.stained(.4,()=>k.use(mat,colour,()=>{k.sweep([[0,0],[0,h-.025],[-.025,h]],[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]],0,{closed:true});const a=w/2-.025,b=d/2-.025;k.face([[-a,-b,h],[a,-b,h],[a,b,h],[-a,b,h]])})));return k}
// Cooling tower, w across, h high. kind: 'timber' (1950s-60s) slatted box on a steel frame with a drum for the fan; 'round' (1970s on) ribbed plastic bottle on legs over a basin;
// 'square' (1990s on) cased box with louvres left and right, fan ring with guard, handrail and ladder. Pipes leave at the back. Triangles: 1170, 1900, 1460 (900, 1170, 1040 on weak devices).
export function coolingTower(k,x,y,z,{kind='round',w,h,d,colour,...o}={}){const r=own(k);stand(k,x,y,z,o,()=>({timber:slatted,round:bottle,square:cased})[kind](k,r,{w,h,d,colour}));return k}
function slatted(k,r,{w=2.6,h=3,d=2.2,colour}){
 const W=w/2,D=d/2,b=.55,t=h-.6,col=colour||r.pick(['#8b7a63','#7f7564','#7c8375']),iron='#5d615d',F=min(W,D)*.78
 k.use('concrete','#9b968b',()=>{for(const s of [-1,1])k.box(-W-.05,s*(D-.15)-.12,0,W+.05,s*(D-.15)+.12,.2)});k.use('iron',iron,()=>{for(const s of [-1,0,1])k.box(s*(W-.06)-.05,-D-.02,.2,s*(W-.06)+.05,D+.02,.32,'');k.box(-W-.04,-D-.04,.32,W+.04,D+.04,b,'');for(const s of [-1,1])for(const e of [-1,1])ell(k,s*(W-.026),e*(D-.026),b,t-.1,.08,s,e)
  k.box(-W-.02,-D-.02,t-.1,W+.02,D+.02,t,'t')})
 k.use('flat','#25282a',()=>{k.box(-W+.11,-D+.135,b,W-.11,D-.135,t-.05,'bt');k.box(-W+.05,-D+.05,b+.005,W-.05,D-.05,b+.01,'bflrk')})
 k.use('timber',col,()=>{for(const s of [-1,1])for(const e of [-1,1])k.box(s*(W-.08)-.05,e*(D-.08)-.05,b,s*(W-.08)+.05,e*(D-.08)+.05,t-.05,'bt');around(k,-W,-D,W,D,(L,i)=>{const long=!(i%2),H=t-.1-b;if(long){const n=k.detail<.5?6:max(5,round(H/.19)),p=H/n;for(let j=0;j<n;j++){const u=b+j*p,e=(r()-.5)*.02;const a=.045,c=L-.045,y=-.006,g=j*.23;k.face([[a,y,u+.01],[c,y,u+.01+e],[c,.13,u+p*.92+e],[a,.13,u+p*.92]],{uv:[[g,a],[g,c],[g+.2,c],[g+.2,a]]});k.fine(()=>{k.face([[a,y,u-.006],[c,y,u-.006+e],[c,y,u+.01+e],[a,y,u+.01]]);k.face([[a,.13,u+p*.92-.016],[c,.13,u+p*.92-.016+e],[c,y,u-.006+e],[a,y,u-.006]])})}k.box(L/2-.04,-.03,b,L/2+.04,.02,t-.1,'bt')}
   else{const n=max(5,round((L-.16)/.2)),p=(L-.16)/n;for(let j=0;j<n;j++){r();k.box(.08+j*p+.004,.012-(j%2)*.008,b,.08+(j+1)*p-.004,.1,t-.1,'bktlr'.replace(j%2?'lr':'','') )}k.use('iron',iron,()=>{for(const q of [.3,.7])k.box(.06,-.022,b+H*q-.03,L-.06,.012,b+H*q+.03,'k')})}})
  k.box(-W-.03,-D-.03,t,W+.03,D+.03,t+.06,'');k.fine(()=>{for(let i=1;i<9;i++)k.use('flat','#2c2b28',()=>tape(k,[-W-.02+(w+.04)*i/9,-D-.03],[-W-.02+(w+.04)*i/9,D+.03],.012,t+.069))})})
 fan(k,0,0,t+.06,F,{h:h-t-.06,deep:.3,n:20,blades:4,guard:2,mat:'satin',colour:'#8e9390',spin:r()*6});k.use('iron',iron,()=>{for(const s of [-1,1])k.box(-F-.05,s*.13-.03,h-.004,F+.05,s*.13+.03,h+.07,'');rod(k,[0,0,h+.07],[0,0,h+.41],.15,some(k,10),3);const e=D+.02
  pipe(k,[[-W*.5,D,b-.1],[-W*.5,e+.3,b-.1],[-W*.5,e+.3,0]],.075,{n:8});pipe(k,[[W*.45,e+.24,0],[W*.45,e+.24,t-.32],[W*.45,D-.05,t-.32]],.075,{n:8})});valve(k,[W*.45,D+.26,1.15],UP,.075,{up:[0,1,0]});climb(k,W-.5,-D-.02,0,t+.05,{mat:'iron',colour:iron,over:.0,wall:(u,v)=>v>.33?-D+.02:undefined})
}
function bottle(k,r,{w=2.4,h=2.7,colour}){
 const R=w/2,m0=some(k,16),s=h/2.7,a=r()*TAU,col=colour||r.pick(['#c9c3ac','#cfc9b6','#b9c0b4']),low=.34*h,G=r()*40,P=[[.95,low+.16*s],[1,low+.2*s],[1,low+.62*s],[.955,low+.88*s],[.84,low+1.18*s],[.7,h-.34*s],[.625,h-.2*s],[.6,h]]
 const wall=(u,v)=>{const j=P.findIndex(p=>p[1]>v);if(j<1)return;const [p,q]=[P[j-1],P[j]],g=R*(p[0]+(q[0]-p[0])*(v-p[1])/(q[1]-p[1]));return .025-Math.sqrt(g*g-u*u)}
 k.use('concrete','#9b968b',()=>{for(const e of [-1,1])k.box(-R*.9,e*R*.52-.13,0,R*.9,e*R*.52+.13,.14)});k.use('satin','#858b89',()=>{const n=k.detail<.5?6:8;for(let i=0;i<n;i++){const t=(i+.5)/n*TAU,c=cos(t),e=sin(t);if(abs(e)>.35)rod(k,[c*R*.66,e*R*.66*.9,.14],[c*R*.66,e*R*.66*.9,low*.62],.03,5,0);rod(k,[c*R*.93,e*R*.93,low*.93],[c*R*.98,e*R*.98,low+.2*s],.018,4,0)}})
 k.use('plastic',col,()=>{k.lathe([[0,low*.47],[R*.3,low*.5],[R*.8,low*.66],[R*.96,low*.86],[R*.99,low*.86],[R*.99,low*.93],[R*.86,low*.915]],0,0,0,m0)
  const m=some(k,24),slope=j=>{const a=P[max(0,j-1)],b=P[min(P.length-1,j+1)];return (a[0]-b[0])*R/(b[1]-a[1])},v=(i,j,e=0,g=0)=>{const t=(i+g)/m*TAU+a;return [(P[j][0]*R+e)*cos(t),(P[j][0]*R+e)*sin(t),P[j][1]]},nv=(i,j)=>{const t=i/m*TAU+a;return unit([cos(t),sin(t),j<2?0:slope(j)])}
  for(let j=0;j<P.length-1;j++)for(let i=0;i<m;i++)k.face([v(i,j),v(i+1,j),v(i+1,j+1),v(i,j+1)],{normals:[nv(i,j),nv(i+1,j),nv(i+1,j+1),nv(i,j+1)]})
  for(let i=0;i<m;i++)k.face([v(i,0),v(i,0,-.1*R),v(i+1,0,-.1*R),v(i+1,0)]);k.fine(()=>{const c=m/12,g=.028*m/(R*TAU);for(let i=0;i<12;i++)for(let j=1;j<P.length-1;j++)for(const e of [-1,1]){const f=[v(i*c,j,-.004,e*g),v(i*c,j,.036),v(i*c,j+1,.036),v(i*c,j+1,-.004,e*g)];k.face(e<0?f:f.reverse())}},.5)
  rod(k,[0,0,low+.61*s],[0,0,low+.66*s],R+.045,m,3);k.lathe([[R*.6,-.06],[R*.65,-.04],[R*.65,.012],[R*.57,.012]],0,0,h,m0+4)})
 k.use('flat','#23282a',()=>{rod(k,[0,0,low*.9],[0,0,low+.22*s],R*.93,m0,0);disc(k,0,0,low+.175*s,R*.94,m0,-1);barrel(k,0,0,h-.5*s,h+.012,R*.57,m0+4);disc(k,0,0,h-.5*s,R*.57,m0+4)})
 k.use('iron','#6c7271',()=>{for(let i=0;i<4;i++){const t=a+i*PI/2;rod(k,[cos(t)*R*.6,sin(t)*R*.6,h-.02],[0,0,h+.05*s],.022,4,0)}rod(k,[0,0,h-.06],[0,0,h+.2*s],.11*s+.04,some(k,10),2);rod(k,[0,0,h-.33*s],[0,0,h-.05],.035,6,0);rod(k,[0,0,h-.34*s],[0,0,h-.2*s],R*.1+.02,some(k,8));for(let i=0;i<4;i++){const t=G+i/4*TAU,p=(q,e,u)=>[R*(q*cos(t)-e*sin(t)),R*(q*sin(t)+e*cos(t)),h-.3*s+u];k.face([p(.08,-.07,0),p(.53,-.1,-.02),p(.53,.1,.1),p(.08,.07,.07)])}})
 k.use('iron','#7f8683',()=>{const e=R*.72;pipe(k,[[-.3*R,0,low*.6],[-.3*R,e,low*.34],[-.3*R,R+.35,low*.34],[-.3*R,R+.35,0]],.07,{steps:2});pipe(k,[[.35*R,R+.3,0],[.35*R,R+.3,low+.35*s],[.35*R,R*.8,low+.35*s]],.07);pipe(k,[[-.72*R,R*.45,low*.8],[-.72*R,R+.08,low*.8],[-.72*R,R+.08,.05]],.024,{caps:2})});valve(k,[-.3*R,R+.02,low*.34],[0,1,0],.07);climb(k,0,-R-.0,0,low+1.15*s,{off:.1,w:.34,mat:'satin',colour:'#9aa09d',wall})
}
function cased(k,r,{w=2.6,h=3,d,colour}){
 d=d||w;const W=w/2,D=d/2,t=h-.45,b=.28,col=colour||r.pick(['#c7c9c1','#cfcec4','#bcc3c0']),F=min(W,D)*.8,bas=b+.42
 k.use('concrete','#a09b90',()=>{for(const s of [-1,1])k.box(s*(W-.25)-.13,-D-.1,0,s*(W-.25)+.13,D+.1,.14)});k.use('satin','#868c8a',()=>{for(const s of [-1,1])for(const [u,v] of [[.14,.155],[b-.015,b]])k.box(s*(W-.25)-.07,-D,u,s*(W-.25)+.07,D,v,'');for(const s of [-1,1])k.box(s*(W-.25)-.006,-D,.155,s*(W-.25)+.006,D,b-.015,'bt')})
 k.use('panel',col,()=>{k.box(-W-.05,-D-.02,b,W+.05,D+.02,bas,'');k.box(-W,-D,t-.12,W,D,t,'');for(const s of [-1,1])for(const e of [-1,1])k.box(s>0?W-.12:-W,e>0?D-.1:-D,bas,s>0?W:-W+.12,e>0?D:-D+.1,t-.12,'bt')
  around(k,-W,-D,W,D,(L,i)=>{if(i%2){const n=max(6,round((t-bas)/.17));slats(k,.1,bas,L-.1,t-.12,n,'panel',col,{deep:.11,lip:.018});k.fine(()=>k.box(L/2-.03,-.012,bas,L/2+.03,.02,t-.12,'b'))}
   else{k.box(.1,.02,bas,L-.1,.06,t-.12,'bkt');const n=max(3,round(L/.42));k.fine(()=>{for(let j=1;j<n;j++)k.box(.1+(L-.2)*j/n-.02,-.012,bas,.1+(L-.2)*j/n+.02,.02,t-.12,'bk')});if(!i){const top=min(bas+.95,t-.2);k.box(L*.5,-.03,bas+.06,L*.5+.62,.02,top,'k');k.fine(()=>k.use('iron','#4f5554',()=>{k.box(L*.5+.52,-.06,bas+.46,L*.5+.56,-.03,bas+.58);for(const q of [.18,top-bas-.15])k.box(L*.5-.015,-.045,bas+q-.04,L*.5+.03,-.03,bas+q+.04)}))}}})})
 k.use('flat','#23282a',()=>k.box(-W+.115,-D+.08,bas-.05,W-.115,D-.08,t-.1,'btfk'));fan(k,0,0,t,F,{h:h-t,deep:.24,n:22,blades:6,guard:4,mat:'panel',colour:col,spin:r()*6})
 k.use('satin','#a3a9a7',()=>{const g=.06,c=[[-W+g,-D+g],[W-g,-D+g],[W-g,D-g],[-W+g,D-g]];k.fine(()=>{for(const u of [.55,1.05])k.tube(c.map(p=>[...p,t+u]),.019,5,true)});for(const p of [...c,[0,-D+g],[0,D-g],[-W+g,0],[W-g,0]])rod(k,[...p,t],[...p,t+1.05],.019,5,0)
  pipe(k,[[-W*.45,D,b+.2],[-W*.45,D+.38,b+.2],[-W*.45,D+.38,0]],.085,{n:8});pipe(k,[[W*.4,D+.32,0],[W*.4,D+.32,t-.3],[W*.4,D-.04,t-.3]],.085,{n:8});collar(k,[W*.4,D+.05,t-.3],[0,1,0],.14);collar(k,[-W*.45,D+.05,b+.2],[0,1,0],.14)})
 if(W>1.1)k.use('panel','#59686f',()=>k.box(-.48,-D-.17,bas+.75,-.12,-D+.03,bas+1.2,''));valve(k,[W*.4,D+.32,1.05],UP,.085,{up:[0,1,0],body:'#3f5b70'});climb(k,-W+.45,-D-.02,0,t,{over:1.05,mat:'satin',colour:'#a3a9a7',wall:(u,v)=>v<bas?-D-.02:v>t-.14?-D:-D+.024})
}
// Air-handling unit: base frame, insulated panels between aluminium posts, doors with handles and hinges, roof sheet, hooded intake at the left end, canvas collar and duct stub at the right (stub:false leaves it out).
// 1970s on; seams every ~1.1 m. About 690 triangles.
export function airUnit(k,x,y,z,{w=3.6,d=1.5,h=1.7,base=.18,stub=true,hood=true,colour,trim='#949a98',...o}={}){
 const r=own(k),col=colour||r.pick(['#c6c8c2','#bfc3bf','#cdcbc0']),W=w/2,D=d/2,n=max(2,round(w/1.15)),p=w/n,odd=r.int(0,1),hang=r();stand(k,x,y,z,o,()=>{const t=base+h
  k.use('concrete','#a09b90',()=>{for(let i=0;i<=n;i++)k.box(-W+.1+(w-.2)*i/n-.1,-D-.03,0,-W+.1+(w-.2)*i/n+.1,D+.03,.08)});k.use('satin','#7d8381',()=>k.box(-W+.01,-D+.01,.08,W-.01,D-.01,base,''))
  k.use('panel',col,()=>{k.box(-W+.012,-D+.012,base,W-.012,D-.012,t,'bt');around(k,-W,-D,W,D,(L,s)=>{if(s%2)return;for(let i=0;i<n;i++){const a=i*p+.05,b=(i+1)*p-.05,door=(i+odd+s)%2===0;if(door){k.box(a+.03,-.022,base+.09,b-.03,.012,t-.09,'k');k.fine(()=>k.use('iron','#3f4544',()=>{for(const q of [.3,.7]){k.box(b-.1,-.05,base+h*q-.012,b-.05,-.022,base+h*q+.012,'k');k.box(b-.1,-.062,base+h*q-.09,b-.08,-.05,base+h*q+.02,'');k.box(a+.012,-.04,base+h*q-.06,a+.045,-.022,base+h*q+.06,'k')}}))
     if(i===n-1-odd||w<2.6)k.fine(()=>k.use('flat','#3b4a50',()=>k.face([[a+p*.3,-.03,base+h*.62],[a+p*.5,-.03,base+h*.62],[a+p*.5,-.03,base+h*.78],[a+p*.3,-.03,base+h*.78]])))}else k.face([[a,.004,base+.05],[b,.004,base+.05],[b,.004,t-.05],[a,.004,t-.05]])}})})
  k.use('satin',trim,()=>{around(k,-W,-D,W,D,(L,s)=>{k.box(-.0,-.0,base,.05,.04,t,'kbtl');k.box(L-.05,0,base,L,.04,t,'kbtr');if(s%2===0)for(let i=1;i<n;i++)k.fine(()=>k.box(i*p-.03,-.004,base+.04,i*p+.03,.03,t-.04,'kbt'));k.box(.05,0,base,L-.05,.04,base+.045,'klrb');k.box(.05,0,t-.045,L-.05,.04,t,'klrt')})})
  k.use('panel',col,()=>{const e=.07,c=[[-W-e,-D-e],[W+e,-D-e],[W+e,D+e],[-W-e,D+e]];k.sweep([[-e-.02,-.0],[0,0],[0,.05]],c,t+.004,{closed:true});hip(k,-W-e,-D-e,W+e,D+e,t+.054,.035);k.fine(()=>{for(let i=1;i<n;i++)k.box(-W+i*p-.025,-D-e-.006,t+.03,-W+i*p+.025,D+e+.006,t+.097,'b')},.5)})
  if(hood)k.frame(-W,D*.86,0,-90,()=>{const L=d*.86,a=base+h*.32,b=t-.1,q=.34;k.use('panel',col,()=>{k.face([[0,-q,a+.12],[L,-q,a+.12],[L,.014,b],[0,.014,b]]);for(const s of [0,1]){const u=s*L,T=[[u,.014,a],[u,-q,a],[u,-q,a+.12],[u,.014,b]];k.face(s?T.slice().reverse():T)}k.box(0,-q-.01,a,L,-q,a+.12,'k')});k.use('flat',DARK,()=>k.face([[0,.01,a+.016],[L,.01,a+.016],[L,-q,a+.016],[0,-q,a+.016]]));k.fine(()=>k.use('satin',trim,()=>{for(let i=1;i<7;i++)k.box(L*i/7-.008,-q+.0,a,L*i/7+.008,-.0,a+.014,'fk')}),.5)})
  if(stub){const s=d*.3,a=base+h*.34,b=base+h*.86;k.use('cloth','#4b4d49',()=>k.box(W,-s+.012,a+.012,W+.16,s-.012,b-.012,'lr'));k.use('satin','#8e9492',()=>{for(const [u,v] of [[W+.0,W+.035],[W+.15,W+.19]])k.box(u,-s-.03,a-.03,v,s+.03,b+.03,'')});k.use('brushed','#a7acaa',()=>k.box(W+.19,-s,a,W+.62,s,b,'l'));k.use('satin','#7e8482',()=>{for(const e of [-1,1])k.box(W+.42,e*s*.8-.02,0,W+.46,e*s*.8+.02,a,'bt')})}
  k.use('panel','#8b908e',()=>{k.box(W-.62,-D-.13,base+h*.44,W-.36,-D-.022,base+h*.68,'');k.fine(()=>{k.use('iron','#7a4038',()=>k.box(W-.52,-D-.16,base+h*.54,W-.46,-D-.13,base+h*.59,''));k.use('rubber','#3a3c3c',()=>k.tube([[W-.49,-D-.07,base+h*.44],[W-.49,-D-.07,.05],[W-.49-hang*.5,-D-.4,.03]],.014,4));k.use('plastic','#c9c6bb',()=>pipe(k,[[-W+p*.5,-D-.0,base+.07],[-W+p*.5,-D-.12,base+.07],[-W+p*.5,-D-.12,.03],[-W+p*.5,-D-.32,.022]],.02,{n:5,steps:1,caps:2}))})})
 });return k
}
// Row of n upright heat-pump units on two rails: coil grilles behind and at the sides, a plain front with a seam, one fan on top of each, lagged pipes that gather in a tray in front. h: height of a unit. 2000s on.
// About 420 triangles for each unit (220 on weak devices) and 50 for the rest. w,d: size of a unit, gap: space between them.
export function condenserRow(k,x,y,z,n=3,{h=1.65,w=.93,d=.76,gap=.09,colour,rail=.16,...o}={}){
 const r=own(k),col=colour||r.pick(['#cbc8ba','#c9c9c0','#c4c3b8']),L=n*w+(n-1)*gap,S=Array.from({length:12},()=>r());stand(k,x,y,z,o,()=>{
  k.use('concrete','#a09b90',()=>{const m=max(2,round(L/1.6)+1);for(let i=0;i<m;i++)k.box(-L/2+.1+(L-.2)*i/(m-1)-.1,-d/2+.02,0,-L/2+.1+(L-.2)*i/(m-1)+.1,d/2-.02,.07)});k.use('satin','#8f9593',()=>{for(const s of [-1,1])k.box(-L/2-.08,s*(d/2-.14)-.04,.07,L/2+.08,s*(d/2-.14)+.04,rail,'')})
  for(let i=0;i<n;i++){const c=-L/2+w/2+i*(w+gap),W=w/2,D=d/2,b=rail+.1,t=rail+h;k.frame(c,0,0,(S[i%12]-.5)*.8,()=>{
   k.use('rubber','#2f3232',()=>k.box(-W+.06,-D+.08,rail,W-.06,D-.08,b,'bt'));k.use('flat','#30383a',()=>k.box(-W+.02,-D+.02,b,W-.02,D-.02,t-.2,'btf'));k.use('panel',col,()=>{k.box(-W,-D,b,W,D,b+.07,'');k.box(-W,-D,t-.24,W,D,t,'');for(const s of [-1,1])k.box(s>0?W-.05:-W,D-.05,b+.07,s>0?W:-W+.05,D,t-.24,'bt')
     k.box(-W,-D,b+.07,W,-D+.05,t-.24,'bt');k.fine(()=>{k.use('flat','#6f716b',()=>{for(const u of [.42])k.box(-W+.01,-D-.009,b+h*u,W-.01,-D,b+h*u+.012,'k')});k.box(-W+.0,-D-.012,t-.05,W,-D,t-.02,'k');k.use('flat','#54616a',()=>k.box(-W+.08,-D-.008,t-.17,-W+.26,-D,t-.12,'k'))})
     k.fine(()=>{const m=9,z0=b+.07,H=t-.24-z0;for(const [p,q,a,l] of [[W,-D+.05,90,d-.1],[W-.05,D,180,w-.1],[-W,D-.05,-90,d-.1]])k.frame(p,q,0,a,()=>{for(let j=1;j<m;j++)k.box(0,0,z0+H*j/m-.007,l,.012,z0+H*j/m+.007,'klrb')})},.5)})
   fan(k,0,0,t,min(W,D)*.86,{h:.055,deep:.13,n:14,blades:4,guard:2,colour:col,spin:S[(i+5)%12]*6})})}
  k.fine(()=>k.use('rubber','#3b3d3b',()=>{for(let i=0;i<n;i++){const c=-L/2+w/2+i*(w+gap)+w*.28;for(const s of [0,.07])k.tube([[c+s,-d/2+.0,rail+.3],[c+s,-d/2-.09,rail+.27],[c+s,-d/2-.1,.1+s*.4]],.022,5)}}));k.use('satin','#a3a9a7',()=>k.box(-L/2,-d/2-.2,.06,L/2+.35,-d/2-.02,.15,''))
 });return k
}
// Air-cooled chiller: two rows of fans on a deck, coils that lean inwards below it, compressors and a lagged barrel on an open frame, control cabinet at the right end, water pipes at the left. fans: per row. 1990s on. About 2500 triangles with eight fans, 2200 on middling and 1400 on weak devices.
export function chiller(k,x,y,z,{w=5.4,d=2.2,h=2.3,fans,colour,...o}={}){
 const r=own(k),col=colour||r.pick(['#cdcbc0','#c3c7c3','#d1cfc6']),n=fans||max(2,round(w/1.3)),W=w/2,D=d/2,b=.95,t=h-.14,E=W-.55,s0=r();stand(k,x,y,z,o,()=>{
  k.use('concrete','#a09b90',()=>{for(const s of [-1,1])k.box(-W-.1,s*(D-.25)-.16,0,W+.1,s*(D-.25)+.16,.12)});k.use('satin','#7f8583',()=>{for(const s of [-1,1])k.box(-W,s*(D-.25)-.06,.12,W,s*(D-.25)+.06,.3,'');for(let i=0;i<=n;i++){const u=-W+.05+(W+E-.1)*i/n;k.box(u-.04,-D+.31,.14,u+.04,D-.31,.28,'fk')}})
  k.use('panel',col,()=>{k.box(-W,-D,t,E,D,h,'');for(let i=0;i<=n;i++){const u=-W+(W+E)*i/n,a=max(-W,u-.03),c=min(E,u+.03);for(const s of [-1,1]){k.box(a,s*(D-.25)-.03,.3,c,s*(D-.25)+.03,b,'bt');const A=[[a,s*(D-.31),b],[c,s*(D-.31),b],[c,s*(D-.02),t],[a,s*(D-.02),t]];k.face(s<0?A:A.slice().reverse());const I=A.map(p=>[p[0],p[1]-s*.045,p[2]]);for(const f of [[I[0],A[0],A[3],I[3]],[A[1],I[1],I[2],A[2]]])k.face(s<0?f:f.reverse())}}
   for(const s of [-1,1])k.box(-W-.01,s*(D-.28)-.04,b-.1,E+.01,s*(D-.28)+.04,b,'');for(const u of [-W+.012,E-.012]){const q=[[u,-D+.32,b-.024],[u,D-.32,b-.024],[u,D-.05,t],[u,-D+.05,t]];k.face(u<0?q.reverse():q)}})
  k.use('flat','#343b3d',()=>{k.face([[-W+.012,D-.31,b-.02],[E-.012,D-.31,b-.02],[E-.012,-D+.31,b-.02],[-W+.012,-D+.31,b-.02]]);for(const s of [-1,1]){const u=s*(D-.343);k.face([[-W+.012,u-.025,b],[E-.012,u-.025,b],[E-.012,u+.025,b],[-W+.012,u+.025,b]]);const A=[[-W+.02,s*(D-.35),b],[E-.02,s*(D-.35),b],[E-.02,s*(D-.07),t],[-W+.02,s*(D-.07),t]];k.face(s<0?A:A.reverse())}});k.fine(()=>k.use('satin','#7b8280',()=>{const m=9;for(const s of [-1,1])for(let j=1;j<m;j++){const q=j/m,y=s*(D-.35+.28*q+.012),u=b+(t-b)*q,A=[[-W+.03,y,u-.006],[E-.03,y,u-.006],[E-.03,y+s*.004,u+.008],[-W+.03,y+s*.004,u+.008]];k.face(s<0?A:A.reverse())}}),.5)
  const f=min((W+E)/n,D)*.44;for(let i=0;i<n;i++)for(const s of [-1,1])fan(k,-W+(W+E)*(i+.5)/n,s*D*.49,h,f,{h:.11,deep:.2,n:k.detail<.8?12:16,blades:4,guard:1,colour:col,spin:(s0*7+i*1.7+s)%6})
  // under the coils: evaporator, two compressors, suction pipes
  k.use('rubber','#2e3130',()=>{rod(k,[-W+.25,.25,.62],[E-.3,.25,.62],.25,some(k,12));for(const u of [-W*.45,E*.4])pipe(k,[[u,.2,.7],[u,-.12,.82],[u,-.3,.66]],.05,{n:7})});k.use('iron','#5f6f79',()=>{for(const u of [-W*.45,E*.4]){rod(k,[u-.32,-.4,.56],[u+.42,-.4,.56],.2,some(k,10));rod(k,[u-.44,-.4,.56],[u-.32,-.4,.56],.235,some(k,10));k.box(u-.12,-.5,.69,u+.12,-.3,.86)}})
  k.use('panel',col,()=>{k.box(E+.05,-D+.12,.3,W,D-.12,h-.35,'');k.fine(()=>{k.frame(W,-D+.12,0,90,()=>{const L=d-.24;for(let i=0;i<2;i++){k.box(i*L/2+.03,-.018,.36,(i+1)*L/2-.03,.01,h-.42,'k');k.use('iron','#3f4544',()=>k.box(L/2+(i?.08:-.12),-.045,1.05,L/2+(i?.12:-.08),-.018,1.3,'k'))}k.use('flat','#2c4050',()=>k.box(L*.18,-.028,1.42,L*.18+.24,-.018,1.58,'k'))})})})
  k.use('satin','#a5abaa',()=>{for(const [y,u] of [[.05,.5],[.42,.74]]){pipe(k,[[-W+.3,y,u],[-W-.45,y,u],[-W-.45,y,.1],[-W-.45,y,0]],.075,{n:8});collar(k,[-W-.008,y,u],[1,0,0],.15,.04)}});valve(k,[-W-.2,.05,.5],[1,0,0],.075,{up:[0,-1,0],body:'#3f5b70'})
 });return k
}
// Stand-by generator in a louvred, sound-proofed box: skid with tank, doors in front and behind, intake louvres at the left end, a discharge hood at the right, silencer and flapped tail pipe on the roof. 1980s on. About 1350 triangles.
export function generatorSet(k,x,y,z,{w=4.2,d=1.6,h=2,colour,exhaust=true,...o}={}){
 const r=own(k),col=colour||r.pick(['#c9c6b6','#7f8d7c','#b9bfba']),W=w/2,D=d/2,b=.42,t=b+h-.42,n=max(2,round(w/1.35));r();stand(k,x,y,z,o,()=>{
  k.use('concrete','#9b968b',()=>k.box(-W-.2,-D-.2,0,W+.2,D+.2,.14));k.use('iron','#3f4442',()=>{for(const s of [-1,1])k.box(-W+.02,s*(D-.09)-.07,.14,W-.02,s*(D-.09)+.07,b-.04,'');k.box(-W*.7,-D+.18,.18,W*.7,D-.18,b-.02,'t')})
  k.use('panel',col,()=>{k.box(-W+.01,-D+.01,b-.04,W-.01,D-.01,t,'t');k.box(-W-.04,-D-.04,t,W+.04,D+.04,t+.03,'t');hip(k,-W-.04,-D-.04,W+.04,D+.04,t+.03,.04)
   around(k,-W,-D,W,D,(L,s)=>{if(s%2===0){const p=L/n;for(let i=0;i<n;i++){const a=i*p+.05,c=(i+1)*p-.05;k.box(a,-.018,b+.04,c,.012,t-.06,'k');k.use('flat','#33393a',()=>k.face([[a+.16,-.026,b+.34],[c-.16,-.026,b+.34],[c-.16,-.026,t-.4],[a+.16,-.026,t-.4]]));{const x0=a+.16,x1=c-.16,z0=b+.34,z1=t-.4;for(const q of [[x0-.03,z0-.03,x1+.03,z0],[x0-.03,z1,x1+.03,z1+.03],[x0-.03,z0,x0,z1],[x1,z0,x1+.03,z1]])k.box(q[0],-.064,q[1],q[2],-.018,q[3],'k');slats(k,x0,z0,x1,z1,max(4,round((z1-z0)/.095)),'panel',col,{y:-.062,deep:.034,lip:.016})}
      k.fine(()=>k.use('iron','#3c4140',()=>{const q=i%2?a+.05:c-.1;k.box(q,-.05,b+.5,q+.05,-.018,b+.72,'k');for(const u of [.2,min(1,t-b-.36)])k.box(i%2?c-.03:a-.01,-.034,b+u,i%2?c+.01:a+.03,-.018,b+u+.1,'k')}))}}
    else if(s===3){k.use('flat','#33393a',()=>k.face([[.18,-.008,b+.2],[L-.18,-.008,b+.2],[L-.18,-.008,t-.25],[.18,-.008,t-.25]]));{for(const q of [[.13,b+.15,L-.13,b+.2],[.13,t-.25,L-.13,t-.2],[.13,b+.2,.18,t-.25],[L-.18,b+.2,L-.13,t-.25]])k.box(q[0],-.075,q[1],q[2],.012,q[3],'k');slats(k,.18,b+.2,L-.18,t-.25,max(5,round((t-b-.45)/.12)),'panel',col,{y:-.072,deep:.062,lip:.02})}}
    else{const q=.5,a=b+.35,c=t-.12;k.face([[.12,-q,a],[L-.12,-q,a],[L-.12,-q,c-.1],[.12,-q,c-.1]]);k.face([[.12,-q,c-.1],[L-.12,-q,c-.1],[L-.12,.012,c],[.12,.012,c]]);for(const e of [0,1]){const u=e?L-.12:.12,T=[[u,.012,a],[u,-q,a],[u,-q,c-.1],[u,.012,c]];k.face(e?T.reverse():T)}k.use('flat',DARK,()=>k.face([[.12,.01,a+.004],[L-.12,.01,a+.004],[L-.12,-q,a+.004],[.12,-q,a+.004]]))}})
   k.fine(()=>{for(const e of [-1,1])for(const s of [-1,1])k.tube([[e*(W-.3)-.06,s*(D-.12),t+.03],[e*(W-.3)-.05,s*(D-.12),t+.12],[e*(W-.3)+.05,s*(D-.12),t+.12],[e*(W-.3)+.06,s*(D-.12),t+.03]],.012,4)})})
  if(exhaust)k.use('iron','#6b6a66',()=>{const u=t+.32,m=some(k,12),g=min(1,(W-.3)/1.2),X=v=>v*g;for(const e of [X(-.55),X(.45)])k.box(e-.03,-.24,t+.03,e+.03,.24,t+.14);rod(k,[X(-.85),0,u],[X(.75),0,u],.2,m);rod(k,[X(-.85)-.13,0,u],[X(-.85),0,u],.08,m,1,.2);pipe(k,[[X(-.85)-.1,0,u],[X(-1.2),0,u],[X(-1.2),0,t]],.07,{n:8});pipe(k,[[X(.74),0,u],[X(1.15),0,u],[X(1.15),0,t+1.05]],.07,{n:8,caps:2});k.use('flat',DARK,()=>disc(k,X(1.15),0,t+1.058,.06,8));k.frame(X(1.15),0,t+1.05,20,()=>{k.box(-.1,-.03,-.05,-.06,.03,.012);const A=[[-.1,-.08,.008],[.08,-.08,.07],[.08,.08,.07],[-.1,.08,.008]],B=A.map(p=>add(p,UP,.012));k.face(B);k.face([A[0],A[3],A[2],A[1]]);for(let i=0;i<4;i++){const j=(i+1)%4;k.face([A[i],A[j],B[j],B[i]])}})})
 });return k
}
// Centrifugal fan on a concrete foot with spring mounts: snail-shaped casing, motor, belts under a guard, square outlet up with a flange (out:'up') or to the left ('side'). r: radius of the casing. 1950s on; '#5f7466' was a usual green. About 490 triangles.
export function fanBox(k,x,y,z,{r:R=.55,t=.5,out='up',colour,guard='#918869',...o}={}){
 const q=own(k),col=colour||q.pick(['#65776b','#8d9491','#7c8790']),T=t/2,c=R+.42,n=some(k,18);q();stand(k,x,y,z,o,()=>{
  k.use('concrete','#9b968b',()=>k.box(-R-.35,-T-.55,0,R+.35,T+.62,.16));k.use('iron','#4d5250',()=>{for(const e of [-1,1])for(const v of [-T-.35,T+.4])rod(k,[e*R*.85,v,.16],[e*R*.85,v,.26],.05,7,0);for(const e of [-1,1])k.box(e*R*.85-.05,-T-.46,.26,e*R*.85+.05,T+.52,.34,'');k.box(-R*.85,-T-.3,.27,R*.85,-T-.2,.33,'');for(const e of [-1,1]){rod(k,[e*R*.8,-T-.25,.34],[0,-T-.25,c-.05],.03,4,0);for(const s of [-1,1])rod(k,[e*R*.8,s*(T-.05),.34],[e*R*.62,s*(T-.05),c-R*.6],.03,4,0)}k.box(-.11,-T-.33,c-.09,.11,-T-.17,c+.08,'');rod(k,[0,-T-.46,c],[0,-T,c],.035,8,1)})
  const turn=out==='up'?p=>p:([u,v])=>[-v,u],P=[],X=R*1.06,V=R*.86,H=R*1.35;for(let i=0;i<=n;i++){const a=(110-290*i/n)/DEG,g=i===n?X:R*(.76+.3*i/n);P.push([g*cos(a),g*sin(a),cos(a),sin(a)])}
  k.frame(0,0,c,0,()=>{const Q=P.map(p=>[...turn(p),...turn([p[2],p[3]])]),at=(p,v)=>[p[0],v,p[1]],nn=p=>[p[2],0,p[3]];k.use('panel',col,()=>{
    for(let i=0;i<=n;i++){const a=Q[i],b=Q[(i+1)%(n+1)];k.face([[0,-T,0],at(b,-T),at(a,-T)]);k.face([[0,T,0],at(a,T),at(b,T)]);if(i<n)k.face([at(b,-T),at(b,T),at(a,T),at(a,-T)],{normals:[nn(b),nn(b),nn(a),nn(a)]})}
    const box=(u0,v0,w0,u1,v1,w1,skip)=>{const a=turn([u0,w0]),b=turn([u1,w1]);k.box(min(a[0],b[0]),v0,min(a[1],b[1]),max(a[0],b[0]),v1,max(a[1],b[1]),skip)},top=out==='up'
    box(-X,-T+.014,0,V-X,T-.014,H,top?'b':'r');box(-X-.03,-T-.02,H-.022,V-X+.03,T+.02,H+.018,'');k.use('flat',DARK,()=>{const m=.03;top?k.face([[-X+m,-T+m,H+.024],[V-X-m,-T+m,H+.024],[V-X-m,T-m,H+.024],[-X+m,T-m,H+.024]]):k.face([[-H-.024,T-m,-X+m],[-H-.024,-T+m,-X+m],[-H-.024,-T+m,V-X-m],[-H-.024,T-m,V-X-m]])})
    k.fine(()=>{for(const g of [.35,.7])box(-X-.012,-T-.004,H*g-.012,V-X+.012,T+.004,H*g+.012,'')},.5)})
   k.use('satin','#8d9391',()=>{rod(k,[0,T,0],[0,T+.05,0],R*.5,some(k,14),2);k.use('flat','#24282a',()=>plug(k,[0,T+.054,0],[0,1,0],R*.44,some(k,14)));rod(k,[0,-T-.02,0],[0,-T,0],R*.36,10,1)})})
  // motor on its rails and the belt guard, a flat box with round ends
  const M=[R*.55,.34+.17];k.use('iron','#5d6b74',()=>{rod(k,[M[0],-T-.36,M[1]],[M[0],-T+.0,M[1]],.14,some(k,10));k.box(M[0]-.14,-T-.32,.34,M[0]+.14,-T-.06,.4,'');k.box(M[0]+.1,-T-.26,M[1]-.05,M[0]+.2,-T-.12,M[1]+.08,'')});k.use('panel',guard,()=>{const A=[0,c],B=M,d=[B[0]-A[0],B[1]-A[1]],a0=atan2(d[1],d[0]),pts=[];for(let i=0;i<=5;i++){const a=a0+PI/2+PI*i/5;pts.push([A[0]+.21*cos(a),A[1]+.21*sin(a)])}for(let i=0;i<=5;i++){const a=a0-PI/2+PI*i/5;pts.push([B[0]+.13*cos(a),B[1]+.13*sin(a)])}const v0=-T-.5,v1=-T-.4,m=pts.length;k.face(pts.map(p=>[p[0],v0,p[1]]));k.face(pts.map(p=>[p[0],v1,p[1]]).reverse());for(let i=0;i<m;i++){const p=pts[i],s=pts[(i+1)%m];k.face([[p[0],v0,p[1]],[p[0],v1,p[1]],[s[0],v1,s[1]],[s[0],v0,s[1]]])}})
 });return k
}
// Set of n pumps side by side on concrete feet: finned motor in front, coupling guard, casing, suction from the roof behind, each with a valve below the common pipe that runs to the right and down. gap: distance of their axes. 1950s on;
// green or blue machine paint. About 620 triangles for each pump and 180 for the common pipe.
export function pumpSet(k,x,y,z,n=2,{gap=1.05,r=.055,colour,pipe:tone='#8f9692',guard='#918869',...o}={}){
 const q=own(k),col=colour||q.pick(['#66786c','#5f7480','#77817c']),L=(n-1)*gap,hi=1.32,S=Array.from({length:8},()=>q());stand(k,x,y,z,o,()=>{for(let i=0;i<n;i++)k.frame(-L/2+i*gap,0,0,0,()=>{const c=.5,a=S[i%8]
  k.use('concrete','#9b968b',()=>k.box(-.32,-.78,0,.32,.42,.16));k.use('iron','#4d5250',()=>{k.box(-.2,-.72,.16,.2,.34,.23);k.fine(()=>{for(const s of [-1,1])k.box(s*.1-.03,-.52,.23,s*.1+.03,-.16,c-.03,'bt')})})
  k.use('panel',col,()=>{rod(k,[0,-.58,c],[0,-.12,c],.15,some(k,12),2);k.box(-.07,-.42,c+.13,.07,-.24,c+.23);k.fine(()=>{for(let j=0;j<8;j++){const t=j*PI/4+.2,u=cos(t),v=sin(t);if(abs(u)<.35&&v>0)continue;const p=[u*.17,0,v*.17],w=[-v*.006,0,u*.006],m=[u*.14,0,v*.14],A=(d,s,e)=>[d[0]+s*w[0],e,c+d[2]+s*w[2]];k.face([A(p,-1,-.56),A(p,1,-.56),A(p,1,-.14),A(p,-1,-.14)].reverse());for(const s of [-1,1]){const f=[A(m,s,-.56),A(p,s,-.56),A(p,s,-.14),A(m,s,-.14)];k.face(s>0?f:f.reverse())}}},.5)
   rod(k,[0,.06,c],[0,.19,c],.2,some(k,14));rod(k,[0,.02,c],[0,.06,c],.12,8,1);rod(k,[.08,.125,c+.1],[.08,.125,c+.34],r*1.25,8,0);rod(k,[0,.19,c],[0,.33,c],r*1.4,8,0);k.box(-.1,.08,.23,.1,.17,c-.15,'bt')})
  k.use('iron','#474d4b',()=>rod(k,[0,-.66,c],[0,-.58,c],.155,some(k,12),3));k.use('panel',guard,()=>rod(k,[0,-.12,c],[0,.02,c],.075,8,0))
  k.use('iron',tone,()=>{collar(k,[.08,.125,c+.35],UP,r*1.9,.035);collar(k,[0,.34,c],[0,1,0],r*2.1,.035);pipe(k,[[0,.34,c],[0,.72,c],[0,.72,0]],r*1.2,{n:7});rod(k,[.08,.125,c+.35],[.08,.125,hi],r,7,0);k.fine(()=>{rod(k,[.08,.125,.93],[.2,.08,.95],.008,4,0);rod(k,[.2,.08,.95],[.205,.05,.952],.045,8)})});boot(k,0,.72,0,r*1.2);valve(k,[.08,.125,1.08+a*.04],UP,r,{up:[0,-1,0],body:shade(col,.8)})})
  k.use('iron',tone,()=>{const a=-L/2-.14,b=L/2+.62;pipe(k,[[a,.125,hi],[b,.125,hi],[b,.125,0]],r*1.45,{n:8,caps:1});rod(k,[a-.012,.125,hi],[a+.012,.125,hi],r*2.2,8)});boot(k,L/2+.62,.125,0,r*1.45);k.use('satin','#7f8583',()=>{k.box(-L/2-.47,.1,0,-L/2-.42,.15,hi-r*1.5-.02,'bt');k.box(-L/2-.48,.09,hi-r*1.5-.05,-L/2+.08,.16,hi-r*1.5,'')})
 });return k
}
// ================================================================ edges and coverings
// Tubular rail on standards with base plates. path: plan points; closed: a ring. h: top rail, rails: number of rails, step: greatest distance of the standards, r: radius of the tube. toe: kick plate.
// balls: cast ball joints where rails cross the standards (1920s-50s), otherwise short clamps. About 45 triangles a metre, 80 with balls.
export function parapetRail(k,path,z=0,{h=1.05,rails=2,step=1.6,r=.021,closed=false,toe=false,balls=false,mat='satin',colour='#a0a6a4',...o}={}){
 own(k);const S=cuts(path,step,{closed}),Q=S.flatMap(s=>s.slice(0,-1));if(!closed)Q.push(S.at(-1).at(-1));put(k,o,()=>k.use(mat,colour,()=>{
  for(let j=0;j<rails;j++){const u=z+h*(rails-j)/rails-(j?0:r),P=path.map(p=>[p[0],p[1],u]);closed?k.tube(P,r,7,true):pipe(k,P,j?r*.85:r,{n:7,R:r*2.2,caps:3})}
  for(const c of Q){rod(k,[c[0],c[1],z],[c[0],c[1],z+h-r],r,7,2);k.fine(()=>{const d=atan2(c[2],-c[3])*DEG;k.frame(c[0],c[1],z,d,()=>{k.box(-.06,-.06,0,.06,.06,.012);k.cylinder(0,0,.012,.05,r*1.6,r*1.02,6,{caps:false})})});k.fine(()=>{for(let j=balls?0:1;j<rails;j++){const u=z+h*(rails-j)/rails-(j?0:r);balls?k.lathe([[r,-r*1.7],[r*2.1,-r*.7],[r*2.1,r*.7],[j?r*.6:0,r*2.1]],c[0],c[1],u,6):rod(k,[c[0],c[1],u-.035],[c[0],c[1],u+.035],r*1.45,6)}},.5)}
  if(toe)S.forEach(s=>length(k,s[0],s.at(-1),[[-.004,.02],[.004,.02],[.004,.14],[-.004,.14],[-.004,.02]],z))
 }));return k
}
// Lightning conductor: flat copper tape on saddles every `step`, short air rods every `rods` metres (0 = none), and a drop of `down` metres at the end of the path with a test clamp. All periods. z: top of the parapet it lies on. About 14 triangles a metre.
export function lightningTape(k,path,z=0,{step=1,rods=6,rod:H=.5,down=0,closed=false,colour='#7d5b40',...o}={}){
 const q=own(k),S=cuts(path,step,{closed}),a=q()*.5;put(k,o,()=>k.fine(()=>k.use('steel',colour,()=>{
  let run=rods*(.3+a),gone=0;S.forEach((s,j)=>{length(k,s[0],s.at(-1),[[.0125,.012],[.0125,.017],[-.0125,.017],[-.0125,.012]],z);k.fine(()=>s.forEach((c,i)=>{if(i||!j&&!closed)here(k,c,z,()=>k.box(-.016,-.024,0,.016,.024,.026,'b'))}),.5)
   if(rods)for(let i=1;i<s.length;i++){gone+=s.dir[2]/(s.length-1);if(gone<run)continue;gone=0;run=rods;const c=mid(s[i-1],s[i],.5);k.cylinder(c[0],c[1],z,z+.05,.03,.009,6,{caps:false});rod(k,[c[0],c[1],z+.02],[c[0],c[1],z+H],.008,5,0);rod(k,[c[0],c[1],z+H],[c[0],c[1],z+H+.05],.008,5,0,0)}})
  if(down){const s=S.at(-1),c=s.at(-1);here(k,[c[0],c[1],s.dir[1],-s.dir[0]],z,()=>{k.box(.012,-.0125,-down,.017,.0125,.017,'lb');for(let u=.4;u<down;u+=1.2)k.box(0,-.024,-u-.016,.026,.024,-u+.016,'l');k.box(.0,-.03,-down+.3,.03,.03,-down+.38,'l')})}
 })));return k
}
// Coping along a parapet. path: middle of the wall; off: shift to the outside (use half the wall's thickness when the path is its outer face); z: top of the wall; w wide, h thick at its edges.
// kind 'stone': cement or stone lengths of about `step` with open joints, a slight crown and a drip on both sides (1920s on); 'metal': folded capping with butt straps every 2.4 m (1990s on, mat 'panel' or 'alu').
// stain: how dirty its edges are. About 18 triangles for each stone (30 on strong devices), 3 a metre in metal and 12 for each free end.
export function coping(k,path,z=0,{w=.34,h=.075,step,kind='stone',off=0,closed=false,mat,colour,stain=.55,...o}={}){
 const q=own(k),metal=kind==='metal',P=off?beside(path,off,closed):path,S=cuts(P,step||(metal?2.4:.9),{closed}),a=w/2,J=[];for(let i=0;i<32;i++)J.push([(q()-.5)*.005,(q()-.5)*.006,q()]);let g=0;put(k,o,()=>{
  if(metal){k.use(mat||'panel',colour||'#b4b8b5',()=>S.forEach((s,i)=>{const F=(e,l)=>[[a-.016,-l],[a+e,-l],[a+e,.012+e],[-a-e,.02+e],[-a-e,-l],[-a+.016,-l]];length(k,s[0],s.at(-1),F(0,h),z);if(!closed)for(const [c,e] of [[i?0:s[0],-1],[i<S.length-1?0:s.at(-1),1]])if(c)here(k,c,z,()=>k.box(e*.004-.008,-a-.003,-h-.003,e*.004+.008,a+.003,.019,''));k.fine(()=>s.slice(1,-1).forEach(c=>here(k,c,z,()=>{const E=.007;k.face([[-.045,-a-E,-h],[.045,-a-E,-h],[.045,-a-E,.012+E],[-.045,-a-E,.012+E]]);k.face([[-.045,-a-E,.012+E],[.045,-a-E,.012+E],[.045,a+E,.02+E],[-.045,a+E,.02+E]]);k.face([[.045,a+E,-h],[-.045,a+E,-h],[-.045,a+E,.02+E],[.045,a+E,.02+E]])})),.5)}));return}
  k.stained(stain,()=>k.use(mat||'concrete',colour||'#bdb7a9',()=>S.forEach(s=>{for(let i=0;i<s.length-1;i++){const [e,u,t]=J[g++%32],R=a+e,L=-a+e,c=h+.014,rich=k.detail>=.8;length(k,s[i],s[i+1],rich?[[R-.075,.012],[R-.03,.012],[R-.03,0],[R,0],[R,h-.008],[R-.01,h],[e,c],[L+.01,h],[L,h-.008],[L,0],[L+.03,0],[L+.03,.012],[L+.075,.012]]:[[R-.075,0],[R,0],[R,h],[e,c],[L,h],[L,0],[L+.075,0]],z+u*.6,0,.004)
   for(const [A,B,d] of [[s[i],s[i+1],0],[s[i+1],s[i],1]]){const l=hypot(B[0]-A[0],B[1]-A[1]),x=(B[0]-A[0])/l*.004,y=(B[1]-A[1])/l*.004,f=[[R,0],[R,h],[e,c],[L,h],[L,0]].map(p=>[A[0]+A[2]*p[0]+x,A[1]+A[3]*p[0]+y,z+u*.6+p[1]]);k.face(d?f.reverse():f)}}})))
 });return k
}
// Foot of a parapet: sloping fillet, felt or render dressed up the wall to h, metal cover strip tucked into a chase in overlapping lengths. path: inner face of the parapet with the roof on its left (a counter-clockwise ring); left:false = roof on the right.
// All periods; mat and colour of the skirting ('rubber' = smooth bitumen, 'asphalt' = with chippings), strip: colour of the metal (null leaves it out). About 5 triangles a metre.
export function upstand(k,path,z=0,{h=.18,closed=false,left=true,mat='rubber',colour='#6b6a66',strip='#8f9593',step=1.9,...o}={}){
 const q=own(k),J=[];for(let i=0;i<24;i++)J.push((q()-.5)*.012);let g=0;const P=left?path:path.slice().reverse(),S=cuts(P,step,{closed});put(k,o,()=>{k.use(mat,colour,()=>S.forEach(s=>length(k,s[0],s.at(-1),[[0,h],[-.014,h-.004],[-.014,.075],[-.085,.012],[-.16,.004]],z)))
  if(strip)k.fine(()=>k.use('satin',strip,()=>S.forEach(s=>{for(let i=0;i<s.length-1;i++){const e=J[g++%24],a=i%2*.003;length(k,s[i],s[i+1],[[0,h+.055],[-.012-a,h+.05],[-.02-a,h-.02],[-.034-a,h-.05+e],[-.028-a,h-.052+e]],z,0,i%2?-.03:0)}})))});return k
}
// Roof gully: frame and grating level with the falls (kind 'grate', s across; 1930s on) or a domed cast-iron cage (kind 'dome', 1920s-60s), in a dished patch of damp roof (patch: its colour, null = none). About 90 triangles, 210 with the cage.
export function outlet(k,x,y,z,{kind='grate',s=.28,mat='iron',colour='#565b59',patch='#77746d',...o}={}){
 const q=own(k),a=(q()-.5)*4;stand(k,x,y,z,o,()=>k.frame(0,0,0,a,()=>{const H=s/2,E=H+.03,n=k.detail<.5?4:6;if(patch)k.fine(()=>k.use('concrete',patch,()=>{const c=s*1.25;k.face([[-c,-c,.009],[c,-c,.009],[c,c,.009],[-c,c,.009]])}));k.use('flat','#171919',()=>k.face([[-H,-H,.018],[H,-H,.018],[H,H,.018],[-H,H,.018]]))
  k.use(mat,colour,()=>{for(const [p,r,u,v] of [[-E,-E,E,-H],[-E,H,E,E],[-E,-H,-H,H],[H,-H,E,H]])k.box(p,r,0,u,v,.034);if(kind==='grate')k.fine(()=>{for(let i=0;i<n;i++){const u=-H+s*(i+.5)/n;k.box(u-.008,-H,.02,u+.008,H,.032,'bfk')}k.box(-H,-.008,.018,H,.008,.028,'blr')});else{const R=H*.95,w=[[1,.034],[.98,.09],[.74,.15],[.3,.185]];k.fine(()=>{for(let i=0;i<8;i++){const t=i/8*TAU,c=cos(t),e=sin(t);k.tube(w.map(([r,u])=>[c*R*r,e*R*r,u*s/.28]),.007,3)}});rod(k,[0,0,.175*s/.28],[0,0,.195*s/.28],R*.36,8,2)}})
 }));return k
}
// Shallow rainwater channel along a roof between two low kerbs, dark and damp inside; grate: iron gratings over it, outlets are separate. w: clear width. All periods. 18 triangles for each straight run and 12 for its two free ends, 80 a metre with gratings.
export function gutterChannel(k,path,{z=0,w=.2,h=.035,grate=false,closed=false,mat='concrete',colour='#a29d91',bed='#5c5a54',...o}={}){
 own(k);const S=cuts(path,1.5,{closed}),a=w/2;put(k,o,()=>{k.use(mat,bed,()=>S.forEach(s=>length(k,s[0],s.at(-1),[[a,.01],[-a,.01]],z)));k.use(mat,colour,()=>S.forEach((s,i)=>{for(const e of [-1,1]){const p=[[e*a,.006],[e*a,h-.006],[e*(a+.012),h],[e*(a+.06),h],[e*(a+.085),.0]];length(k,s[0],s.at(-1),e>0?p.reverse():p,z,closed?0:(i?0:1)+(i<S.length-1?0:2))}}))
  if(grate)k.fine(()=>k.use('iron','#5d6260',()=>S.forEach(s=>{const L=s.dir[2],n=round(L/(k.detail<.5?.16:.075));k.frame(s[0][0],s[0][1],z,atan2(s.dir[1],s.dir[0])*DEG,()=>{for(let i=0;i<n;i++){const u=L*(i+.5)/n;k.box(u-.012,-a,.016,u+.012,a,h-.007,'bfk')}for(const e of [-1,1])k.box(.01,e*a-.012,.016,L-.01,e*a+.012,h+.003,'b')})})))});return k
}
// Timber duckboards laid loose over a roof: slats across two bearers in panels of about 1.5 m, not quite in line. w wide. 1920s-70s; mat 'plastic' for the moulded ones of later years. About 80 triangles a metre.
export function duckboards(k,path,{z=0,w=.6,slat=.095,panel=1.5,mat='timber',colour,...o}={}){
 const q=own(k),col=colour||q.pick(['#8f8371','#998c78','#84796a']),S=cuts(path,panel),J=[];for(let i=0;i<24;i++)J.push([(q()-.5)*2.4,(q()-.5)*.03,q()]);let g=0;put(k,o,()=>S.forEach(s=>{for(let i=0;i<s.length-1;i++){const [t,e,m]=J[g++%24],A=s[i],B=s[i+1],L=hypot(B[0]-A[0],B[1]-A[1])-.03,n=max(3,round(L/(k.detail<.5?.2:.135))),c=mid(A,B,.5);k.frame(c[0],c[1],z,atan2(s.dir[1],s.dir[0])*DEG+t,()=>{
  k.use(mat,col,()=>{for(const v of [-1,1])k.box(-L/2,e+v*(w/2-.09)-.025,0,L/2,e+v*(w/2-.09)+.025,.034,'b');for(let j=0;j<n;j++){const u=-L/2+L*(j+.5)/n,b=(k.detail<.5?.07:slat/2),d=((j*7+i*3)%5-2)*.006;if(m>.86&&j===((m*97)|0)%n)continue;k.box(u-b,e-w/2+d,.035,u+b,e+w/2+d,.057)}})})}}));return k
}
// Parts of the line (axis 0: x = v, axis 1: y = v) that lie inside a ring.
const chords=(R,v,axis)=>{const x=[];R.forEach((p,i)=>{const q=R[(i+1)%R.length];if((p[axis]>v)!==(q[axis]>v))x.push(p[1-axis]+(q[1-axis]-p[1-axis])*(v-p[axis])/(q[axis]-p[axis]))});x.sort((a,b)=>a-b);const o=[];for(let i=0;i+1<x.length;i+=2)if(x[i+1]-x[i]>.08)o.push([x[i],x[i+1]]);return o}
const turned=(R,deg)=>{const c=cos(deg/DEG),s=sin(deg/DEG);return R.map(([x,y])=>[x*c+y*s,y*c-x*s])},inside=(R,x,y)=>{let c=false;R.forEach((a,i)=>{const b=R[(i+1)%R.length];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c});return c}
const span=R=>[min(...R.map(p=>p[0])),min(...R.map(p=>p[1])),max(...R.map(p=>p[0])),max(...R.map(p=>p[1]))]
// Bituminous felt on a flat roof as thin relief only: a lap with its bead of bitumen every w metres, end laps, a few newer patches. ring: outline of the roof, z its surface, deg: direction of the sheets. 1930s on; draw the roof itself in 'asphalt' or 'gravel'.
// colour: the sheets' edge, bead: the bitumen. About 8 triangles for each lap and 8 for each end lap: 170 for 120 square metres.
export function feltLaps(k,ring,z=0,{w=.95,deg=0,patches=4,colour='#6d6b66',bead='#2f2e2c',...o}={}){
 const q=own(k),R=turned(ring,deg),[x0,y0,x1,y1]=span(R),N=Array.from({length:patches},()=>[q(),q(),q(),q(),q()]),off=q()*w*.6;put(k,{...o,style:o.style||'show'},()=>k.frame(0,0,z,deg,()=>{let i=0
  for(let y=y0+.25+off;y<y1-.1;y+=w,i++)for(const [a,b] of chords(R,y,1)){const e=.006*((i*5)%3-1);k.use('asphalt',colour,()=>{k.face([[a,y,.001],[b,y,.001],[b,y+e,.013],[a,y,.013]]);k.face([[a,y,.013],[b,y+e,.013],[b,y+.13,-.003],[a,y+.13,-.003]])});k.fine(()=>k.use('flat',bead,()=>tape(k,[a,y-.012],[b,y-.012],.022,.009)),.5)
   const h=(i*.618)%1,c=a+(b-a)*(.12+.76*h),t=min(y+w-.03,y1-.02);if(inside(R,c,y+w*.5)&&inside(R,c,t))k.fine(()=>{k.use('asphalt',colour,()=>{k.face([[c,t,.001],[c,y+.02,.001],[c,y+.02,.012],[c,t,.012]]);k.face([[c,y+.02,.012],[c+.12,y+.02,-.003],[c+.12,t,-.003],[c,t,.012]])});k.use('flat',bead,()=>tape(k,[c-.01,y+.02],[c-.01,t],.02,.0095))},.5)}
  const laid=[];for(const [a,b,c,d,e] of N){const u=x0+.6+(x1-x0-1.2)*a,v=y0+.6+(y1-y0-1.2)*b,W=.25+.5*c,H=.2+.35*d;if(![[-W,-H],[W,-H],[W,H],[-W,H]].every(p=>inside(R,u+p[0],v+p[1]))||laid.some(q=>abs(q[0]-u)<q[2]+W+.15&&abs(q[1]-v)<q[3]+H+.15))continue;laid.push([u,v,W,H]);k.frame(u,v,0,(e-.5)*10,()=>{k.use('flat',bead,()=>k.face([[-W-.03,-H-.03,.018],[W+.03,-H-.03,.018],[W+.03,H+.03,.018],[-W-.03,H+.03,.018]]));k.use('asphalt',e>.5?'#7c7a74':'#5b5a57',()=>k.box(-W,-H,.004,W,H,.028))})}
 }));return k
}
// Square roof tiles (concrete, quarry or canton tiles) as thin joint lines, a wider movement joint every `bay` metres, and some tiles replaced in another shade. ring: outline of the roof, z its surface, size of a tile, deg: direction.
// 1930s on. lines: colour of the joints. 2 triangles for each line: about 120 for 120 square metres with tiles of 40 cm. The lines are left out on weak devices, the movement joints stay.
export function tileGrid(k,ring,z=0,{size=.4,deg=0,joint=.012,bay=4.5,lines='#6f6a60',seal='#3b3a37',mat='concrete',patches=10,tones=['#aca294','#8f8779','#8d7d73'],...o}={}){
 const q=own(k),R=turned(ring,deg),[x0,y0,x1,y1]=span(R),nx=Math.floor((x1-x0)/size),ny=Math.floor((y1-y0)/size),N=Array.from({length:patches},()=>[q(),q(),q(),q()]),every=max(2,round(bay/size));put(k,{...o,style:o.style||'show'},()=>k.frame(0,0,z,deg,()=>{
  const laid=[];k.use(mat,tones[0],()=>{for(const [a,b,c,d] of N){const i=Math.floor(a*nx),j=Math.floor(b*ny),m=1+(c>.6?1:0)+(c>.85?1:0),u=x0+i*size,v=y0+j*size,W=m*size,H=(d>.7?2:1)*size;if(laid.some(q=>u<q[2]-.01&&u+W>q[0]+.01&&v<q[3]-.01&&v+H>q[1]+.01))continue;laid.push([u,v,u+W,v+H]);if(![[0,0],[W,0],[W,H],[0,H]].every(p=>inside(R,u+p[0]+(p[0]?-.01:.01),v+p[1]+(p[1]?-.01:.01))))continue;k.use(mat,tones[Math.floor(d*997)%tones.length],()=>k.face([[u,v,.009],[u+W,v,.009],[u+W,v+H,.009],[u,v+H,.009]]))}})
  const draw=ax=>{const a0=ax?y0:x0,n=ax?ny:nx;for(let i=1;i<=n;i++){const v=a0+i*size,big=i%every===0;if(big?false:k.detail<.5)continue;for(const [a,b] of chords(R,v,ax))k.use('flat',big?seal:lines,()=>ax?tape(k,[a,v],[b,v],big?joint*2.2:joint,big?.021:.018):tape(k,[v,a],[v,b],big?joint*2.2:joint,big?.0215:.0185))}};k.fine(()=>{draw(0);draw(1)})
 }));return k
}
// Roof light on a kerb. kind: 'pitched' (1920s-60s) patent glazing on two slopes with ridge and bars, 'flat' (1960s on) framed panes laid to a fall, 'dome' (1970s on) moulded plastic. w along x, d deep, h: height of the kerb.
// wired: obscured wire glass, pale and dull (usual for 'pitched'), otherwise clear dark glass. Triangles: 250, 140, 150.
export function skylight(k,x,y,z,{kind='pitched',w=1.8,d=1.2,h=.28,pitch=.42,panes,wired=kind==='pitched',mat=kind==='pitched'?'paint':'satin',colour,kerb='#c4bdae',tint='#c3d0c9',...o}={}){
 const q=own(k),W=w/2,D=d/2,n=panes||max(2,round(w/.6)),col=colour||(kind==='pitched'?'#8f9a90':'#a3a9a7'),seed=q(),tone=Array.from({length:24},()=>.6+.13*q());stand(k,x,y,z,o,()=>{
  k.stained(.5,()=>k.use('stucco',kerb,()=>k.box(-W-.08,-D-.08,0,W+.08,D+.08,h-.02,'bt')),.4);k.use('panel','#8d9290',()=>k.sweep([[.08,-.06],[.095,-.06],[.095,.0],[-.03,.012]],[[-W,-D],[W,-D],[W,D],[-W,D]],h-.02,{closed:true}));k.fine(()=>k.use('rubber','#66645f',()=>k.sweep([[0,.12],[-.012,.12],[-.012,.05],[-.07,.006]].map(p=>[-p[0]+.085,p[1]]).reverse(),[[-W,-D],[W,-D],[W,D],[-W,D]],0,{closed:true})))
  if(kind==='pitched'){const t=h+pitch*D*1.5;for(const s of [-1,1]){const A=(u,v)=>[s*u,s*(-D+v*D),h+(t-h)*v];if(wired)for(let i=0;i<n;i++){const a=-W+w*i/n,b=-W+w*(i+1)/n;k.use('plastic',shade(tint,tone[(i+(s>0?9:0))%24]),()=>k.face([A(a,0),A(b,0),A(b,1),A(a,1)]))}else k.pane([A(-W,0),A(W,0),A(W,1),A(-W,1)],{tint,seed});k.use(mat==='paint'?'panel':mat,col,()=>{const N=unit([0,-s*(t-h),D]),e=(p,m)=>add(p,N,m);k.fine(()=>{for(let i=0;i<=n;i++){const u=-W+w*i/n;rod(k,e(A(u,.0),.012),e(A(u,1),.012),.014,4,0)}});rod(k,e(A(-W-.02,0),.01),e(A(W+.02,0),.01),.026,4,3)})}
    k.use(mat,col,()=>{for(const s of [-1,1]){const g=[[s*W,-D,h-.02],[s*W,D,h-.02],[s*W,D,h],[s*W,0,t],[s*W,-D,h]];k.face(s>0?g:g.reverse());k.fine(()=>{for(const e of [-.34,0,.34])k.box(s*W-.012,e*D*.9-.02,h+.02,s*W+.014,e*D*.9+.02,h+(t-h)*(.94-abs(e)))})}k.use(mat==='paint'?'panel':mat,col,()=>{k.box(-W-.05,-.05,t-.012,W+.05,.05,t+.022,'');k.fine(()=>{for(const e of [-W*.55,W*.55])k.box(e-.1,-.075,t+.02,e+.1,.075,t+.06,'')})})})}
  else if(kind==='flat'){const f=.09,A=(u,v,m=0)=>[u,v,h+.03+f*(v+D)/d+m];if(wired)for(let i=0;i<n;i++){const a=-W+w*i/n,b=-W+w*(i+1)/n;k.use('plastic',shade(tint,tone[i%24]),()=>k.face([A(a,-D),A(b,-D),A(b,D),A(a,D)]))}else k.pane([A(-W,-D),A(W,-D),A(W,D),A(-W,D)],{tint,seed});k.use(mat,col,()=>{for(let i=0;i<=n;i++){const u=-W+w*i/n;rod(k,A(u,-D-.02,.012),A(u,D+.02,.012),i%n?.02:.032,4,3)}for(const v of [-D,D])rod(k,A(-W-.02,v,.01),A(W+.02,v,.01),.026,4,3);for(const s of [-1,1]){const g=[[s*W,-D,h-.01],[s*W,D,h-.01],[s*W,D,h+.03+f],[s*W,-D,h+.03]];k.face(s>0?g:g.reverse())}k.face([[W,D,h-.01],[-W,D,h-.01],[-W,D,h+.03+f],[W,D,h+.03+f]]);k.face([[-W,-D,h-.01],[W,-D,h-.01],[W,-D,h+.03],[-W,-D,h+.03]])})}
  else{const m=k.detail<.5?4:6,f=(u,v)=>{const a=2*u-1,b=2*v-1;return [a*W*.96,b*D*.96,h+.03+.26*min(w,d)*sqrtp(1-a**4)*sqrtp(1-b**4)]};k.use(mat,col,()=>k.sweep([[-.05,0],[.04,0],[.04,.05],[-.05,.05],[-.05,0]],[[-W,-D],[W,-D],[W,D],[-W,D]],h-.004,{closed:true}));k.use('plastic',tint==='#c3d0c9'?'#c9cec8':tint,()=>cloth(k,f,m,m,false))}
 });return k
}
const sqrtp=v=>Math.sqrt(max(0,v))
// Roof hatch: kerb with a sheet-steel lid, hinges behind, handle and padlock in front; open: degrees the lid stands open. All periods. About 110 triangles.
export function hatch(k,x,y,z,{w=.95,d=.8,h=.32,open=0,colour,kerb='#beb7a8',...o}={}){
 const q=own(k),col=colour||q.pick(['#74807a','#83847d','#8c7c6d']),W=w/2,D=d/2;q();stand(k,x,y,z,o,()=>{k.stained(.5,()=>k.use('concrete',kerb,()=>{k.box(-W,-D,0,W,D,h,open?'bt':'b')}),.4);if(open)k.use('flat','#1b1d1d',()=>{k.box(-W+.09,-D+.09,h-.3,W-.09,D-.09,h-.296,'bfklr')});if(open)k.use('concrete',kerb,()=>{for(const [a,b,c,e] of [[-W,-D,W,-D+.09],[-W,D-.09,W,D],[-W,-D+.09,-W+.09,D-.09],[W-.09,-D+.09,W,D-.09]])k.face([[a,b,h],[c,b,h],[c,e,h],[a,e,h]]);around(k,-W+.09,-D+.09,W-.09,D-.09,L=>k.face([[L,0,h-.3],[0,0,h-.3],[0,0,h],[L,0,h]]))})
  const a=open/DEG,P=(u,v,e)=>{const g=D+.04-v;return [u,D+.04-g*cos(a)+e*sin(a),h+.006+g*sin(a)+e*cos(a)]},slab=(u0,v0,e0,u1,v1,e1)=>{const c=(i,j,m)=>P(i?u1:u0,j?v1:v0,m?e1:e0);k.face([c(0,0,1),c(1,0,1),c(1,1,1),c(0,1,1)]);k.face([c(0,1,0),c(1,1,0),c(1,0,0),c(0,0,0)]);k.face([c(0,0,0),c(1,0,0),c(1,0,1),c(0,0,1)]);k.face([c(1,1,0),c(0,1,0),c(0,1,1),c(1,1,1)]);k.face([c(0,1,0),c(0,0,0),c(0,0,1),c(0,1,1)]);k.face([c(1,0,0),c(1,1,0),c(1,1,1),c(1,0,1)])}
  k.use('iron',col,()=>{slab(-W-.05,-D-.05,-.05,W+.05,D+.04,.03);k.fine(()=>{slab(-W+.06,-D+.05,.03,W-.06,D-.06,.044);for(const e of [-.55,.55]){const u=e*W;k.tube([[u,D+.01,h+.016],[u,D+.075,h+.016],[u,D+.075,h-.08],[u,D-.005,h-.13]],.016,4)}const A=P(-.09,-D+.13,.044),B=P(.09,-D+.13,.044),C=P(.07,-D+.13,.1),E=P(-.07,-D+.13,.1);k.tube([A,E,C,B],.009,4)})});k.fine(()=>k.use('gold','#8c7b45',()=>{if(!open)k.box(-.025,-D-.08,h-.1,.025,-D-.05,h-.04,'')}))
  if(open)k.fine(()=>k.use('iron','#4f5554',()=>rod(k,[W-.12,-D+.2,h],P(W-.12,-D+.2+0,-.05),.01,4,0)))
 });return k
}
// ================================================================ signals, light, and what people leave there
// Aerials. kind 'wire30' (1920s-40s): wireless aerial of two wires on spreaders between two stayed poles, `span` apart along x, with a down-lead; 'yagi' (1960s-90s): television aerials on a stayed mast, n of them;
// 'dish' (1980s on): receiving dish, `size` across, on a pipe stand; 'rod' (1950s on): n whip aerials on one bracket; 'cell' (1995 on): three telephone panels with their boxes round a pole. h: height; aim: direction of yagi or dish,
// degrees from the front; stays:false leaves the wires out. Triangles: 490, 290, 360, 140, 480.
export function aerial(k,x,y,z,{kind='yagi',h,span:L=11,n,size=1.2,aim=0,colour,stays=true,...o}={}){const r=own(k);stand(k,x,y,z,o,()=>({wire30,yagi,dish,rod:whips,cell})[kind](k,r,{h,L,n,size,aim,colour,stays}));return k}
const stay=(k,A,B,r=.004)=>k.fine(()=>k.use('iron','#55595a',()=>{rod(k,A,B,r,3,0);rod(k,mid(A,B,.9),mid(A,B,.95),.013,4)})),foot=(k,x,y,s=.18)=>{k.use('concrete','#9a958a',()=>k.box(x-s,y-s,0,x+s,y+s,.1))}
function wire30(k,r,{h=4.6,L,colour,stays}){
 const S=[-1,1],lean=[r(),r()],sag=.02+.015*r(),P=S.map((s,i)=>[[s*L/2,0,0],[s*(L/2+.05+.12*lean[i]),(lean[i]-.5)*.1,h]]);P.forEach(([a,b],i)=>{const s=S[i];foot(k,a[0],a[1],.2);k.use('timber',colour||'#7a6a55',()=>rod(k,[a[0],a[1],.08],b,.055,7,2,.036));k.use('iron','#4d5150',()=>{for(const e of [-.08,.08])k.box(a[0]+e-.012,-.05,.1,a[0]+e+.012,.05,.5,'b');k.fine(()=>rod(k,add(b,[0,0,-.12]),add(b,[0,0,-.08]),.05,7))})
  if(stays)for(const e of [-1,1]){const g=[a[0]+s*1.25,e*1.15,.05];stay(k,add(b,[0,0,-.25]),g,.005);foot(k,g[0],g[1],.11)}})
 const T=P.map(([,b],i)=>add(b,[-S[i]*.55,0,-.16]));k.fine(()=>{k.use('timber','#6f604c',()=>{for(const t of T)rod(k,add(t,[0,-.45,0]),add(t,[0,.45,0]),.016,5)});k.use('iron','#4a4541',()=>{P.forEach(([,b],i)=>{for(const e of [-.42,.42])rod(k,add(b,[0,0,-.1]),add(T[i],[0,e,0]),.004,3,0)})
   for(const e of [-.42,.42]){const w=[];for(let i=0;i<=8;i++){const q=i/8,p=mid(T[0],T[1],q);w.push([p[0],e,p[2]-L*sag*4*q*(1-q)])}k.tube(w,.004,3)}const m=mid(T[0],T[1],.12);for(const e of [-.42,.42])rod(k,[m[0],e,m[2]-L*sag*.4],[m[0]-.1,0,m[2]-1.1],.004,3,0);k.tube([[m[0]-.1,0,m[2]-1.1],[m[0]-.3,-.1,1.4],[m[0]-.32,-.4,.05]],.005,3)})
  k.use('plastic','#c9c5b6',()=>T.forEach((t,i)=>{for(const e of [-.42,.42])for(const g of [.1,.22])k.lathe([[0,-.035],[.028,0],[0,.035]],t[0]+S[i]*-g,e,t[2]-.0,6)}))})
}
// One television aerial: boom from the mast towards f, reflector, folded dipole and directors, all across it. n rods, w: widest; flip: stands on edge.
function comb(k,p,f,l,n,w,flip){const u=aside([...f,0]),v=flip?UP:u,at=t=>add(p,[f[0],f[1],0],t);rod(k,at(-l*.28),at(l*.72),.011,4,3);k.fine(()=>{for(let i=0;i<n;i++){const t=l*(-.26+.96*i/(n-1)),s=w*(i?1-.34*i/n:1.08)/2;rod(k,add(at(t),v,-s),add(at(t),v,s),.0055,3,0)}const c=at(l*.0);for(const e of [-.03,.03])rod(k,add(add(c,v,-w*.47),UP,e+(flip?0:.02)),add(add(c,v,w*.47),UP,e+(flip?0:.02)),.006,3,0);k.use('plastic','#33383a',()=>k.box(c[0]-.045,c[1]-.045,c[2]-.05,c[0]+.045,c[1]+.045,c[2]+.03,''))})}
function yagi(k,r,{h=3.4,n=2,aim,colour,stays}){
 foot(k,0,0,.2);const a=[0,1,2,3].map(()=>r());k.use('satin',colour||'#a1a7a6',()=>{rod(k,[0,0,.1],[(a[0]-.5)*.12,(a[1]-.5)*.12,h],.021,6,2);k.fine(()=>k.box(-.09,-.09,.1,.09,.09,.112));for(let i=0;i<n;i++){const t=(aim-90+(i?(a[i%4]-.5)*70+i*25:0))/DEG,q=h-.12-i*.62;comb(k,[(a[0]-.5)*.12*q/h,(a[1]-.5)*.12*q/h,q],[cos(t),sin(t)],i%2?.75:1.35,i%2?7:9,i%2?.34:.62,i%3===2)}})
 k.fine(()=>k.use('rubber','#2d2f2f',()=>k.tube([[.03,-.03,h-.2],[.035,-.03,1.2],[.04,-.04,.14],[.4,-.3,.03]],.006,3)));if(stays)for(let i=0;i<3;i++){const t=(i*120+30+a[3]*40)/DEG,g=[cos(t)*1.25,sin(t)*1.25,.04];stay(k,[0,0,h*.72],g);foot(k,g[0],g[1],.1)}
}
function dish(k,r,{h,size:s=1.2,aim,colour}){
 const R=s/2,H=h||R+.5,el=(28+r()*14)/DEG,D=s*.17,col=colour||r.pick(['#c6c8c3','#bfc2be','#8d9291']),n=(k.detail<.5?10:16)+(s>1.5?6:0),m=k.detail<.5?2:3;k.use('satin','#7f8684',()=>{foot(k,0,0,.24);rod(k,[0,0,.1],[0,.06,H-.02],.045,8,2);k.box(-.13,-.13,.1,.13,.13,.115);for(const e of [-1,1])rod(k,[e*.42,.5,.016],[0,.05,H*.62],.016,5,0);rod(k,[-.46,.5,.016],[.46,.5,.016],.016,5)})
 k.frame(0,0,0,aim,()=>{const c=cos(el),e=sin(el),P=(x,y,z)=>[x,y*e-z*c,H+y*c+z*e];/* the dish looks along z', towards the front and up */
  const at=(q,t,b)=>P(R*q*cos(t),R*q*sin(t),D*q*q+(b?-.012:0)),N=(q,t,b)=>{const g=2*D*q/R,v=unit([-g*cos(t),-g*sin(t),1]),w=[v[0],-(v[2]*c-v[1]*e),v[1]*c+v[2]*e];return b?w.map(a=>-a):w}
  for(const b of [0,1])k.use('panel',b?'#a7aba8':col,()=>{for(let i=0;i<n;i++)for(let j=0;j<m;j++){const t0=i/n*TAU,t1=(i+1)/n*TAU,q0=j/m,q1=(j+1)/m,F=[[q0,t0],[q1,t0],[q1,t1],[q0,t1]].filter((_,g)=>j||g);const f=F.map(a=>at(...a,b)),M=F.map(a=>N(...a,b));k.face(b?f.reverse():f,{normals:b?M.reverse():M})}})
  k.use('panel','#b3b7b3',()=>{for(let i=0;i<n;i++){const t0=i/n*TAU,t1=(i+1)/n*TAU;k.face([at(1,t0,1),at(1,t1,1),at(1,t1,0),at(1,t0,0)])}});const L=P(0,0,s*.42);k.use('satin','#8b9190',()=>{for(const t of [.5,2.6,4.71])rod(k,at(.97,t),L,.009,4,0);rod(k,P(0,0,-.005),P(0,0,-.16),.09,8,2);rod(k,P(0,0,-.1),[0,.06,H-.12],.04,6,0)});k.use('plastic','#d0cec4',()=>rod(k,L,P(0,0,s*.42+.13),.045,8))})
}
function whips(k,r,{h=2.6,n=2,colour}){
 k.use('satin','#8f9593',()=>{k.box(-.14,-.1,0,.14,.1,.014);rod(k,[0,0,.014],[0,0,1],.026,7,2);if(n>1)rod(k,[-.22*(n-1),0,.92],[.22*(n-1),0,.92],.018,6)});for(let i=0;i<n;i++){const u=(i-(n-1)/2)*.44,l=h*(.72+.28*r()),t=(r()-.5)*.05;k.use('iron','#4f5554',()=>rod(k,[u,0,.88],[u,0,1.1],.024,7));k.use('plastic',colour||(i%2?'#c3c4bd':'#d0cfc6'),()=>rod(k,[u,0,1.1],[u+t,0,.9+l],.013,5,2,.007))}k.fine(()=>k.use('rubber','#2c2e2e',()=>k.tube([[.03,-.03,.9],[.04,-.05,.15],[.4,-.25,.02]],.009,4)))
}
function cell(k,r,{h=3.6,n=3,colour}){
 const a=r()*40,g=[r(),r(),r(),r()],col=colour||'#c8cac5';k.use('satin','#8f9593',()=>{foot(k,0,0,.3);k.box(-.2,-.2,.1,.2,.2,.12);rod(k,[0,0,.12],[0,0,h],.055,10,2);for(let i=0;i<4;i++){const c=cos((i*90+45)/DEG),s=sin((i*90+45)/DEG);k.fine(()=>rod(k,[c*.19,s*.19,.12],[c*.04,s*.04,.42],.012,4,0))}})
 for(let i=0;i<n;i++)k.frame(0,0,0,a+i*360/n,()=>{const H=1.5+.35*g[i%4],t=h-.12,b=t-H,T=.05+.06*g[(i+1)%4],Y=-.3;k.use('panel',col,()=>{const w=.15,A=(x,y,z)=>[x,Y+y-T*(z-b)/H,z],q=[[-w,.0],[-w+.03,-.1],[w-.03,-.1],[w,.0]];for(let j=0;j<3;j++)k.face([A(...q[j],b),A(...q[j+1],b),A(...q[j+1],t),A(...q[j],t)]);k.face([A(...q[3],b),A(...q[0],b),A(...q[0],t),A(...q[3],t)]);k.face(q.map(p=>A(...p,t)));k.face(q.map(p=>A(...p,b)).reverse())})
  k.use('satin','#8f9593',()=>{for(const u of [b+.2,t-.2]){const y=Y-T*(u-b)/H;k.box(-.03,y,u-.03,.03,-.04,u+.03,'fk')}});k.use('panel','#b5b9b6',()=>{const u=b-.62-.1*g[(i+2)%4];k.box(-.14,-.24,u,.14,-.07,u+.48,'');k.fine(()=>{for(let j=1;j<6;j++)k.box(-.14+.28*j/6-.006,-.262,u+.03,-.14+.28*j/6+.006,-.24,u+.45,'kb')},.8)});k.fine(()=>k.use('rubber','#25282a',()=>{for(const e of [-.05,.05])k.tube([[e,Y-.05,b+.04],[e,Y-.04,b-.07],[e*.7,-.155,b-.1],[e*.7,-.155,b-.18-.1*g[(i+2)%4]]],.012,4)}))})
 k.fine(()=>k.use('rubber','#25282a',()=>{for(let i=0;i<4;i++)k.tube([[.065*cos(i*.5),.065*sin(i*.5),h-1.9],[.065*cos(i*.5),.065*sin(i*.5),.3],[.4+i*.04,.3,.04]],.012,4)}))
}
// Red aircraft warning lamp on a short post, one (n:1) or a pair, with a wire cage and its box. 1960s on; led: the flat modern kind (2005 on). The lamps glow at all hours. About 220 triangles, 420 for a pair, 250 for a pair of the modern kind.
export function beacon(k,x,y,z,{h=.9,n=1,led=false,colour='#e23a24',...o}={}){
 own(k);stand(k,x,y,z,o,()=>{k.use('satin','#8f9593',()=>{k.box(-.09,-.09,0,.09,.09,.014);rod(k,[0,0,.014],[0,0,h],.024,7,2);if(n>1)rod(k,[-.24,0,h-.02],[.24,0,h-.02],.02,6)});k.use('panel','#7f8583',()=>k.box(-.07,-.11,h*.42,.07,-.024,h*.42+.2,''));for(let i=0;i<n;i++){const u=n>1?(i?.24:-.24):0,b=h;k.use('iron','#454b4a',()=>{rod(k,[u,0,b],[u,0,b+.07],led?.1:.062,8);if(led)rod(k,[u,0,b+.13],[u,0,b+.15],.1,8);else{k.lathe([[.03,0],[.066,0],[.07,.012],[0,.03]],u,0,b+.24,8);k.fine(()=>{for(let j=0;j<4;j++){const t=j*PI/2+.4,c=cos(t),s=sin(t);k.tube([[u+c*.07,s*.07,b+.05],[u+c*.085,s*.085,b+.15],[u+c*.066,s*.066,b+.245]],.004,3)}})}})
  k.use('glow',colour,()=>led?rod(k,[u,0,b+.07],[u,0,b+.13],.092,10,0):k.lathe([[.052,0],[.058,.05],[.055,.12],[.04,.17]],u,0,b+.07,8));k.fine(()=>k.use('rubber','#2c2e2e',()=>k.tube([[u*.4,0,b-.03],[u*.4,-.03,b-.07],[.02-i*.04,-.04,h*.42+.18],[.03-i*.06,-.05,.004]],.008,4)))}});return k
}
// Horn loudspeakers on a post, n of them turned apart. 1950s-80s. About 220 triangles each.
export function speaker(k,x,y,z,{h=2.2,n=2,r=.19,colour='#8d938d',post=true,...o}={}){
 const q=own(k),t0=q()*20;stand(k,x,y,z,o,()=>{if(post)k.use('iron','#6f7572',()=>{k.box(-.11,-.11,0,.11,.11,.015);rod(k,[0,0,.015],[0,0,h],.026,7,2)});for(let i=0;i<n;i++)k.frame(0,0,h-.14-i*.03,t0+i*(n>2?120:n>1?150:0),()=>{const m=some(k,10),P=[[.045,-.12],[.05,-.2],[.085,-.31],[r,-.46]],ring=(j,g=1)=>{const [e,v]=P[j];return Array.from({length:m+1},(_,a)=>[e*g*cos(a/m*TAU),v,e*g*sin(a/m*TAU)])};k.use('panel',colour,()=>{for(let j=0;j<3;j++){const A=ring(j),B=ring(j+1);for(let a=0;a<m;a++){k.face([A[a],A[a+1],B[a+1],B[a]])}}
   const A=ring(3,.95),B=ring(3,1.06);for(let a=0;a<m;a++){const f=[B[a],B[a+1],A[a+1],A[a]].map(([u,v,w],g)=>[u,v-(g<2?.012:0),w]);k.face(f);k.face(f.slice().reverse())}for(let j=1;j<4;j++){const A=ring(j,.95),B=ring(j-1,.95);k.use('panel',j>1?'#6d736e':'#2c302f',()=>{for(let a=0;a<m;a++)k.face([A[a],A[a+1],B[a+1],B[a]])})}
   rod(k,[0,-.21,0],[0,-.35,0],.045,8,2);rod(k,[0,-.12,0],[0,.02,0],.062,8)});k.use('iron','#6f7572',()=>k.box(-.02,-.09,-.07,.02,.03,.07,''))})});return k
}
// Flagpole h high: stepped steel or tapering timber pole in a steel foot, ball on top, halyard with cleat. flag: colour of a flag (null = bare pole), size its length, wind 0-1. All periods. About 210 triangles, 300 with a flag.
export function flagpole(k,x,y,z,h=7,{r=.05,flag=null,size=1.5,wind=.7,mat='paint',colour='#d3cfc3',...o}={}){
 const q=own(k),a=q()*6,b=q();stand(k,x,y,z,o,()=>{k.use('iron','#5a5f5d',()=>{k.box(-.2,-.2,0,.2,.2,.02);k.cylinder(0,0,.02,.42,r+.03,r+.018,10);k.fine(()=>{for(let i=0;i<4;i++)k.frame(0,0,0,i*90,()=>{k.face([[r,-.006,.02],[.18,-.006,.02],[r,-.006,.24]]);k.face([[.18,.006,.02],[r,.006,.02],[r,.006,.24]]);k.face([[.18,-.006,.02],[.18,.006,.02],[r,.006,.24],[r,-.006,.24]])})})})
  k.use(mat,colour,()=>{rod(k,[0,0,.05],[0,0,h*.5],r,9,0);rod(k,[0,0,h*.5-.02],[0,0,h*.5],r+.006,9,2);rod(k,[0,0,h*.5],[0,0,h],r*.82,8,2,r*.5)});k.use('gold','#9c8345',()=>k.lathe([[.02,0],[.075,.05],[.08,.09],[.05,.145],[0,.16]],0,0,h,8))
  k.fine(()=>{k.use('cloth','#8e897c',()=>{for(const e of [-.02,.02])k.tube([[e,-r-.012,1.15],[e*1.2,-r*.9-.03,h*.5],[e*.6,-r*.5-.012,h-.06]],.005,3)});k.use('iron','#5a5f5d',()=>k.box(-.07,-r-.035,1.12,.07,-r-.01,1.15,''))})
  if(flag)k.use('cloth',flag,()=>{const H=size*.62,t=h-.12;cloth(k,(u,v)=>[(.05+size*u*(.35+.62*wind)),-.03+sin(u*7+a+v*.8)*.09*u*(1.2-.4*wind)+.12*u*(b-.5),t-H*v-size*u*(1-wind)*.75-.05*u*u-sin(u*5+a)*.02*u],8,3)})});return k
}
// Washing on a line from a to b ([x,y,z], the feet of the two posts): T-shaped posts in blocks, two sagging lines, hospital sheets folded over them. h: height of the lines, sheets: how many; colours: of the linen. All periods. About 140 triangles for each sheet (40 on weak devices) and 180 for the rest.
export function washLine(k,a,b,{sheets=5,h=1.95,post='#7b7f7a',colours=['#d9d6cb','#d3d1c8','#dcd8cc','#c9d1cd'],arm=.7,...o}={}){
 const q=own(k),L=hypot(b[0]-a[0],b[1]-a[1]),N=Array.from({length:sheets},()=>Array.from({length:6},()=>q())),blow=(q()-.4)*.35;put(k,o,()=>k.side(a[0],a[1],b[0],b[1],a[2],()=>{const dip=x=>h-L*.018*4*(x/L)*(1-x/L)
  for(const x of [0,L]){k.use('concrete','#9b968b',()=>k.box(x-.17,-.17,0,x+.17,.17,.14));k.use('iron',post,()=>{rod(k,[x,0,.1],[x,0,h+.03],.024,7,2);rod(k,[x,-arm/2-.05,h+.01],[x,arm/2+.05,h+.01],.017,6);k.fine(()=>{for(const s of [-1,1])rod(k,[x,s*arm*.36,h],[x,0,h-.3],.01,4,0)})})}
  k.fine(()=>k.use('cloth','#8f8a7d',()=>{for(const s of [-1,1])k.tube([0,.25,.5,.75,1].map(t=>[L*t,s*arm/2,dip(L*t)]),.0045,3)}))
  let run=[.25,.45];N.forEach((g,i)=>{const s=i%2,w=1.15+.75*g[0],x0=run[s]+.05+.5*g[1];if(x0+w>L-.2)return;run[s]=x0+w;const D=(.85+.42*g[2])*(g[3]>.8?.6:1),y=(s?1:-1)*arm/2;k.use('cloth',colours[Math.floor(g[4]*colours.length)],()=>cloth(k,(u,v)=>{const p=max(0,v),x=x0+w*u+.012*sin(v*5+g[5]*9);return [x,y+blow*p*p*.8+(.012+.05*p)*sin(u*(11+6*g[3])+g[5]*6)+.012*sin(u*31),dip(x)+.008-D*v*(1-.03*sin(u*PI))]},k.detail<.5?5:9,k.detail<.5?2:3))
   k.fine(()=>{k.use('timber','#9a8462',()=>{for(const u of [.06,.5,.94])k.box(x0+w*u-.007,y-.02,dip(x0+w*u)-.03,x0+w*u+.007,y+.02,dip(x0+w*u)+.035)})},.8)})
 }));return k
}
// Row of n flower pots from a to b ([x,y,z]): clay or glazed, some with a saucer, small shrubs, trailing leaves and spikes. s: size (1 = 30 cm pot). All periods. About 190 triangles each (120 on weak devices).
export function potRow(k,a,b,n=5,{s=1,pots=['#867167','#8d786c','#77675d','#8d8878','#66726b'],greens=['#4d6136','#5b6f40','#3f5531','#66763f'],empty=.1,...o}={}){
 const q=own(k),N=Array.from({length:n},()=>Array.from({length:8},()=>q()));put(k,o,()=>N.forEach((g,i)=>{const t=n>1?i/(n-1):.5,p=mid(a,b,t),e=s*(.78+.5*g[0]),m=k.detail<.5?6:9,H=.27*e,R=.155*e,kind=g[1]<empty?0:g[1]<.5?1:g[1]<.75?2:3;k.frame(p[0]+(g[2]-.5)*.07,p[1]+(g[3]-.5)*.07,p[2],g[4]*360,()=>{
  k.use('stucco',pots[Math.floor(g[5]*pots.length)],()=>{if(g[6]>.6)rod(k,[0,0,0],[0,0,.03],R*.95,m,2);k.lathe([[R*.66,g[6]>.6?.02:0],[R*.95,H*.8],[R*1.08,H*.8],[R*1.08,H],[R*.9,H],[R*.88,H*.9]],0,0,0,m)});k.use('ground','#4a3f33',()=>disc(k,0,0,H*.9,R*.9,m))
  k.use('cloth',greens[Math.floor(g[7]*greens.length)],()=>{const leaf=(A,B,w,drop)=>{const d=sub(B,A),f=unit(d),u=aside(f),M=add(mid(A,B,.45),[0,0,drop]),P=[A,add(M,u,w),B,add(M,u,-w)];k.face([P[0],P[1],P[2],P[3]],{normals:[0,1,2,3].map(j=>unit([u[0]*(j===1?.5:j===3?-.5:0),u[1]*(j===1?.5:j===3?-.5:0),1]))});k.face([P[0],P[3],P[2],P[1]],{normals:[0,3,2,1].map(()=>unit([f[0]*.4,f[1]*.4,.8]))})}
   const c=k.detail<.5?9:kind===1?22:kind===2?13:12;if(kind)for(let j=0;j<c;j++){const y=j*2.4+g[2]*6,f=(j*.618+g[3])%1;if(kind===1){const v=H+.05*e+j/c*.3*e,w=(.1+.09*sin((j/c)*PI)+.03*f)*e;leaf([cos(y)*.012*e,sin(y)*.012*e,v-.03*e],[cos(y)*w*1.35,sin(y)*w*1.35,v+(.02+.09*j/c)*e],.036*e,.025*e)}else if(kind===2)leaf([0,0,H*.9],[cos(y)*(.1+.16*f)*e,sin(y)*(.1+.16*f)*e,H+(.3+.24*(1-f))*e],.022*e,.05*e);else{const w=R*(.9+.5*f);leaf([cos(y)*R*.4,sin(y)*R*.4,H],[cos(y)*w*1.5,sin(y)*w*1.5,H*(1-.75*f)+.03],.04*e,.09*e)}}
   if(kind===1)k.use('bark','#5a4a38',()=>rod(k,[0,0,H*.88],[0,0,H+.32*e],.011*e,4,2))})})}));return k
}
// What workmen leave: planks, two buckets, a coiled hose and a paint tin, in a patch of about 2 x 1.2 m. All periods. About 650 triangles.
export function toolHeap(k,x,y,z,{planks=4,...o}={}){
 const q=own(k),g=Array.from({length:24},()=>q());stand(k,x,y,z,o,()=>{
  k.use('timber','#8d7b60',()=>{for(let i=0;i<planks;i++){const L=1.6+.9*g[i],l=i%3===2?.052:i*.026-(i>2?.026:0);k.frame(.1*g[i+4],.28+.09*(i%3)+.05*g[i+8],0,90+(g[i+4]-.5)*(i>1?22:5),()=>k.use('timber',['#867a68','#918674','#7a7064'][i%3],()=>k.box(-.11,-L/2,.004+l+i*.004,.11,L/2,.029+l+i*.004,'')))}})
  const pail=(u,v,c,t)=>k.frame(u,v,0,t,()=>{const n=some(k,10);k.use('satin',c,()=>{k.lathe([[.105,0],[.15,.27],[.16,.275],[.15,.285],[.135,.265]],0,0,0,n);barrel(k,0,0,.03,.27,.1,n,.143);disc(k,0,0,.05,.106,n);k.fine(()=>k.tube([[-.152,0,.25],[-.15,-.06,.12],[-.11,-.155,.14],[0,-.185,.15],[.11,-.155,.14],[.15,-.06,.12],[.152,0,.25]],.005,3))})})
  pail(-.62,-.25,'#8d9593',g[12]*360);pail(-.3+.1*g[13],-.42,'#4f6672',g[14]*360);k.use('panel','#9a958a',()=>{rod(k,[.05,-.5,0],[.05,-.5,.2],.085,some(k,10),2);k.fine(()=>k.lathe([[.085,.2],[.09,.2],[.09,.212],[.075,.212],[.075,.2]],.05,-.5,0,some(k,10)))})
  k.use('rubber',g[15]>.5?'#4d6b52':'#6e3f36',()=>{const P=[],n=k.detail<.5?20:k.detail<.8?31:46;for(let i=0;i<=n;i++){const t=i/n*TAU*2.7,R=.25+.035*sin(t*1.65+g[16]*6)-.012*t*.5;P.push([.62+R*cos(t),-.28+R*sin(t)*.92,.016+.026*t/TAU])}P.push([.95,-.3,.05],[1.15,-.05,.016],[1.05,.2,.016]);k.tube(P,.0135,3)})
 });return k
}
// Building maintenance unit: machine body with counterweight on a wheeled trolley, box jib of `reach` metres towards the front, spreader with four ropes, cradle hanging `hang` metres below the roof (hang < 0: parked above it), rails of `rail` metres along x.
// 1990s on. up: height of the jib above the roof. cradle:false leaves the ropes and the cradle out. About 1390 triangles, 980 without the cradle.
export function gondola(k,x,y,z,{reach=4.2,up=2.3,hang=-.3,rail=7,cradle=true,colour,gauge=1.3,...o}={}){
 const q=own(k),col=colour||q.pick(['#c7c4b4','#b9bfbd','#b3a877']),G=gauge/2;q();stand(k,x,y,z,o,()=>{
  k.use('concrete','#a09b90',()=>{const n=max(2,round(rail/1.7)+1);for(let i=0;i<n;i++)for(const s of [-1,1]){const u=-rail/2+.15+(rail-.3)*i/(n-1);k.box(u-.13,s*G-.13,0,u+.13,s*G+.13,.12)}});k.use('iron','#686d6a',()=>{for(const s of [-1,1]){k.box(-rail/2,s*G-.05,.12,rail/2,s*G+.05,.135,'');k.box(-rail/2,s*G-.008,.135,rail/2,s*G+.008,.215,'bt');k.box(-rail/2,s*G-.028,.215,rail/2,s*G+.028,.25,'');for(const e of [-1,1])k.box(e*(rail/2-.05)-.05,s*G-.06,.25,e*(rail/2-.05)+.05,s*G+.06,.4,'')}})
  k.use('iron','#3b4140',()=>{for(const e of [-.72,.72])for(const s of [-1,1]){rod(k,[e,s*G-.05,.36],[e,s*G+.05,.36],.11,some(k,12));rod(k,[e,s*G+s*.05,.36],[e,s*G+s*.09,.36],.045,6)}});k.use('panel',col,()=>{for(const s of [-1,1])k.box(-.95,s*(G-.16)-.05,.34,.95,s*(G-.16)+.05,.5,'');k.box(-.82,-G+.1,.42,.82,G-.1,.52,'');rod(k,[0,0,.52],[0,0,.68],.42,some(k,16),2)
   k.box(-.52,-.55,.68,.52,1.05,.8,'');k.box(-.46,-.25,.8,.46,.98,up-.42,'');k.box(-.5,-.3,up-.42,.5,1.03,up-.36,'');k.fine(()=>{for(const [s,d] of [[-1,-90],[1,90]])k.frame(s*.46,s>0?-.25:.98,0,d,()=>{k.box(.12,-.016,.92,.62,.008,up-.55,'k');k.use('iron','#454b4a',()=>{k.box(.54,-.04,1.25,.57,-.016,1.4,'k');for(let i=0;i<5;i++)k.box(.75,-.014,1+i*.06,1.1,.004,1.025+i*.06,'k')})})})
   k.box(-.13,-reach,up-.17,.13,.9,up+.11,'');k.fine(()=>{for(let i=1;i<5;i++)k.box(-.142,-reach*i/5-.03,up-.182,.142,-reach*i/5+.03,up+.122,'')});k.box(-.2,-.5,up-.36,.2,.25,up-.17,'');k.box(-1.15,-reach-.06,up-.13,1.15,-reach+.06,up+.03,'');for(const s of [-1,1])k.box(s*1.1-.06,-reach-.4,up-.11,s*1.1+.06,-reach+.4,up+.01,'')})
  k.use('concrete','#8f8b81',()=>k.box(-.42,.62,up-.36,.42,1.25,up+.05,''));k.use('panel','#33393a',()=>{for(const s of [-1,1])for(const e of [-.34,.34])rod(k,[s*1.1-.03,-reach+e,up-.14],[s*1.1+.03,-reach+e,up-.14],.09,some(k,10))})
  if(cradle){const b=-hang,Y=-reach,L=1.3,W=.36,H=1.05;k.fine(()=>k.use('iron','#4c5253',()=>{for(const s of [-1,1])for(const e of [-.34,.34])rod(k,[s*1.1,Y+e,b+H+.12],[s*1.1,Y+e,up-.14],.005,3,0)}));k.use('satin','#b4bab8',()=>{k.box(-L-.006,Y-W-.006,b,L+.006,Y+W+.006,b+.05,'');for(const [e,g] of [[-W,.38],[W,.38]]){k.box(-L,Y+e-.006,b+.05,L,Y+e+.006,b+g,'b');for(const u of [H,H*.7]){rod(k,[-L,Y+e,b+u],[L,Y+e,b+u],.021,6,3)}}for(const s of [-1,1]){for(const u of [H,H*.7])rod(k,[s*L,Y-W,b+u],[s*L,Y+W,b+u],.021,6,0);k.box(s*L-.006,Y-W,b+.05,s*L+.006,Y+W,b+.38,'b')}
    for(let i=0;i<=4;i++)for(const e of [-W,W])rod(k,[-L+2*L*i/4,Y+e,b+.03],[-L+2*L*i/4,Y+e,b+H],.02,5,0)});k.use('panel','#5e6f7a',()=>{for(const s of [-1,1]){k.box(s*1.1-.15,Y-.24,b+.05,s*1.1+.15,Y+.24,b+.62);k.box(s*1.1-.04,Y-.36,b+H,s*1.1+.04,Y+.36,b+H+.13,'')}});k.use('rubber','#2f3334',()=>{for(const s of [-1,1])rod(k,[s*.8-.05,Y+W+.08,b+.12],[s*.8+.05,Y+W+.08,b+.12],.09,8)})}
 });return k
}
