// The old street front of the hospital, 1922 to about 1952: the wall that stood up to 6 m farther out in the road than today's, the
// street gate and the way up from it, the high edge of the garden terrace with its pierced parapets, the gatehouse of 1932, and the
// landslide of June 1925 that went over all of it. Lines and levels are shared with the ground of the estate through site.js.
// Read from: two postcards of the pleasure garden of about 1910 (pierced parapets, stair, lower garden), the view over the racecourse of
// 1932-33 (wall, gatehouse), the photograph of the old wall of 1957 (stones), and the newspapers of 17 and 18 June 1925 (the slide).
import {T,U,sat,mix,smooth,min,max,abs,sin,cos,PI,hypot,rng,breathe} from '../engine/util.js'
import {SLIDE,OLDFRONT,TERR22,GATE,STAIR22,WALK22,WELL32,lower22,hillside,ground,span} from './site.js'
import {downpipe,noticeBoard,postBox} from './fittings.js'
import {rock,even,stain,shade,unit,lengths,along,near,vn,steps,h2,chip,GRAN,IRON,masonry,backing,weep,ribbon,dressed,pier,bench,ironLeaf,gatePier,buttress,lampAt,caneChair,caneTable,pot,limb} from './estate.js'
const {round,floor,atan2}=Math,DEG=180/PI
const WHITE='#dcd7ca',PLASTER='#bcb3a1',GREY='#a59d8d',WOOD='#7d6c54',RAW='#a08a63'
// ---------------------------------------------------------------- lines and levels
const LINE=OLDFRONT.slice(0,9),lineY=x=>steps(LINE,x),R0=OLDFRONT[9],R1=OLDFRONT[10]
const COPING=[[-33,9.85],[-28,9.5],[-22,8.75],[-15,8.02],[-7,8.4],[21.5,8.4]],copeAt=x=>steps(COPING,x) // white coping of the street wall
const BAND=1.24,footOf=(x,y=lineY(x))=>hillside(x,y-.4) // height of its white parapet; where the wall meets the footway
// The line in which the slide broke the street wall: older stones below it, new ones above.
const BREAK=[[9.4,7.28],[10,7.1],[10.6,6.3],[11.2,5.95],[11.9,5.1],[12.7,4.75],[13.4,3.9],[14.4,3.75],[15.3,3.1],[16.2,3.35],[17.3,2.85],[18.2,3.2],[19.1,3.05],[19.8,3.8],[20.5,4.1],[21,4.9],[21.5,5.3]]
const HOLE=[9.4,21.5],broken=x=>x<HOLE[0]?99:steps(BREAK,x)
// Runs fn in the wall frame of every straight stretch of the street wall between two x; X turns local x into site x.
const onLine=(k,x0,x1,fn)=>{const xs=[x0,...LINE.map(p=>p[0]).filter(x=>x>x0+.05&&x<x1-.05),x1];for(let i=0;i<xs.length-1;i++){const a=xs[i],b=xs[i+1];k.side(a,lineY(a),b,lineY(b),0,L=>fn(L,x=>a+(b-a)*x/L,a,b,i))}}
// Frame of the stair: x runs down it from the street side of the landing, y 0 is the terrace wall and -WID the outer face.
const {top:TOP,along:AL,out:OUT,landing:LAND,width:WID,z:ZT,n:NS,rise:UP,run:GO}=STAIR22,SDEG=atan2(AL[1],AL[0])*DEG,LEN=LAND+NS*GO,ZF=ZT-NS*UP
const onStair=(k,fn)=>k.frame(TOP[0],TOP[1],0,SDEG,fn),stairAt=(x,y)=>[TOP[0]+AL[0]*x-OUT[0]*y,TOP[1]+AL[1]*x-OUT[1]*y]
const slope=x=>ZT-max(0,x-LAND)*UP/GO,treadZ=x=>x<LAND?ZT:ZT-UP*min(NS,floor((x-LAND)/GO)+1)
const court=(x,y)=>max(lower22(x,y),0)
// Edge of the terrace seen from the lower garden, left to right: street corner, landing, and on uphill.
// The faces stand a hand's breadth before the edge of the terrace ground (TERR22 in site.js).
const outward=(a,b,d)=>{const u=unit(a,b);return [a,b].map(p=>[p[0]+u[1]*d,p[1]-u[0]*d])},[QA,QB,,QC,QD,QE]=TERR22.slice(9,15)
const EDGE_A=outward(QA,QB,.09),EDGE_B=[outward(QC,QD,.06),outward(QD,QE,.06)],PIER2=stairAt(LAND+.12,.02)
const LA=hypot(QB[0]-QA[0],QB[1]-QA[1])
// Coping between street corner and landing, straight from pier to pier: level with the street wall first, then up with the lawn behind it.
const PA=[.34,5.1,9.9,14.7,19.4,LA],COPEA=[8.4,8.4,8.42,8.62,9.26,10.08],copeA=x=>steps(PA.map((p,i)=>[p,COPEA[i]]),x)

// ---------------------------------------------------------------- stones
const OLDSTONE=['#918b80','#857f74','#9a9488','#7c766b','#a09a8e','#8b857a','#756f65'],NEWSTONE=['#aaa496','#9f998b','#b1ab9d','#9a9487','#a59f92']
// Roughly squared stones with blunt corners in wandering courses between two lines, foot(x) and top(x). Every stone is a piece of its
// own. The same seed gives the same stones: keep(x,z) picks those on one side of a broken line, and their joints fit those on the other.
function stones(k,L,foot,top,{seed=1,tones=OLDSTONE,h=[.28,.42],w=[.3,.7],born=()=>undefined,tone=()=>1,joint='#7a7366',core=true,coreTop=top,keep=()=>true,loose=()=>false,deep=.03}={}){
 const r=rng(seed),big=k.detail<.6?1.5:1;let lo=1e9,hi=-1e9;for(let i=0;i<=24;i++){lo=min(lo,foot(L*i/24));hi=max(hi,top(L*i/24))}if(hi-lo<.05)return
 if(core)backing(k,L,foot,coreTop,lo-.3,{joint,born,back:deep})
 k.use('granite',tones[0],()=>{let c=0;const bed=(z,n)=>x=>z+(vn(x*1.7+seed*3.1,n*5.3)-.5)*.17,j=q=>(r()-.5)*q
  for(let z=lo-r()*.2;z<hi-.04;c++){const H=r.range(...h)*big,J=bed(z,c),K=bed(z+H,c+1);let x=-r()*.5
   while(x<L){const l=r.range(...w)*big,a=max(0,x),e=L-(x+l)<.17?L:min(L,x+l);x=e>=L?L:x+l;if(e-a<.08)continue
    const g=.011,ga=a>0?g+r()*.014:.004,ge=e<L?g+r()*.014:.004,za=max(J(a)+g+j(.03),foot(a)+.008),zb=max(J(e)+g+j(.03),foot(e)+.008),ta=min(K(a)-g+j(.03),top(a)-.004),tb=min(K(e)-g+j(.03),top(e)-.004);if(max(ta-za,tb-zb)<.07||min(ta-za,tb-zb)<-.02)continue
    const q=[[a+ga,za],[e-ge,zb],[e-ge+(e<L?j(.05):0),max(tb,zb+.015)],[a+ga+(a>0?j(.05):0),max(ta,za+.015)]],P=[]
    q.forEach((p,i)=>{const u=q[(i+3)%4],v=q[(i+1)%4];if(r()<.3){P.push(p);return}const f=(w,m)=>{const d=hypot(w[0]-p[0],w[1]-p[1])||1,t=min(.3,m/d);return [mix(p[0],w[0],t),mix(p[1],w[1],t)]};P.push(f(u,r.range(.04,.11)),f(v,r.range(.04,.12)))})
    const cx=(a+e)/2,cz=(q[0][1]+q[2][1])/2,tint=shade(tones[floor(r()*tones.length)],(.86+r()*.3)*tone(cx,cz)),edge=shade(tint,.74),d=.018+r()*.034,b=.024+r()*.014,f=chip(r,e-a,H),uv=p=>f(max(0,p[0]-a),max(0,p[2]-J(a)))
    const o=P.map(([u,v])=>[u,.012,v]),n=P.map(([u,v])=>{const h=hypot(cx-u,cz-v)||1,m=min(.4,b*1.5/h);return [mix(u,cx,m)+j(.01),-d+j(.01),mix(v,cz,m)+j(.01)]})
    if(keep(cx,cz))k.piece({birth:born(cx,q[0][1]),style:'grow',pivot:[cx,0,cz]},()=>{
     // hammer-dressed: the face swells to a blunt point off its middle, and every facet takes the light a little differently
     if(big>1||H*(e-a)<.06)k.face(n,{uv:n.map(uv),tint});else{const m=[mix(a,e,.34+.32*h2(cx*3.1,cz*9.7)),-d-.01-.022*h2(cx*7.3,cz*5.1),mix(q[0][1],q[2][1],.36+.3*h2(cz*4.1,cx*6.3))];for(let i=0;i<n.length;i++){const F=[m,n[i],n[(i+1)%n.length]];k.face(F,{uv:F.map(uv),tint:shade(tint,.97+.06*h2(i+cx*5,cz*3))})}}
     for(let i=0;i<n.length;i++){const t=(i+1)%n.length,Q=[o[i],o[t],n[t],n[i]];k.face(Q,{uv:Q.map(uv),tint:edge})}
     if(loose(cx,cz)){const e=.13+.1*h2(cx*9,cz*7),b=P.map(([u,v],i)=>[mix(u,cx,.16),e+.05*h2(i,cx*5),mix(v,cz,.16)]);k.face(b.slice().reverse(),{tint:edge});for(let i=0;i<n.length;i++){const t=(i+1)%n.length;k.face([b[i],b[t],o[t],o[i]],{tint:shade(edge,.8+.5*h2(i,cz*3))})}}else if(k.plain)k.face(o.slice().reverse(),{tint:edge})})}
   z+=H}})
}
// ---------------------------------------------------------------- white cement work of the pleasure garden
const CAP=t=>[[-t-.03,0],[.03,0],[.032,.05],[.075,.065],[.08,.115],[.05,.15],[-t-.05,.15],[-t-.08,.115],[-t-.075,.065],[-t-.032,.05],[-t-.03,0]] // coping in two steps
const STRING=[[0,-.13],[.045,-.085],[.05,-.035],[.075,-.02],[.075,.035],[.03,.06],[0,.06]] // moulding along its foot
// Place where the lip of such a coping has broken away: the bare cement shows on its face and on the slope above.
function chipped(k,x,z,seed){const w=.05+.09*h2(seed,3.3),a=.25+.5*h2(seed,7.1),h=.05*(.55+.45*h2(seed,1.7)),e=.016*h2(seed,9.1);k.use('stucco','#8d8576',()=>{k.face([[x-w,-.088,z(x-w)+.112],[x-w*a,-.088,z(x)+.115-h],[x+w*.55,-.088,z(x)+.122-h*.9+e],[x+w,-.088,z(x+w)+.112]]);k.face([[x-w,-.088,z(x-w)+.112],[x+w,-.088,z(x+w)+.112],[x+w*.5,-.057,z(x)+.152],[x-w*.45,-.062,z(x)+.147]])})}
// Parapet with one row of small upright oval holes at half its height, as on the postcard of the terrace. Outer face at y 0, t thick;
// its foot runs from z0 to z1. Built in lengths of about `len`, each closed at its ends, so that it can be taken down or broken.
// hole(i,n) gives the half width, half height and lozenge flag of the opening in bay i of n, or nothing. With `niche` every hole sits at
// the back of a tall round-ended niche in the outer face: from the garden one saw a row of small holes, from below a row of slots.
const RING=[[.5,0],[.5,1],[.25,1],[0,1],[-.25,1],[-.5,1],[-.5,0],[-.5,-1],[-.25,-1],[0,-1],[.25,-1],[.5,-1]]
function ovals(k,L,z0,z1,{h=.98,t=.2,pitch=.3,mid=.53,len=1.5,string=true,plain=false,niche=0,birth,chips=.55,hole=()=>[.065,.105]}={}){
 const n=max(1,round(L/len)),big=k.detail<.6?2:1,Z=(x,z)=>z0+(z1-z0)*x/L+z,m=8,body=h-.15,all=max(n,round(L/(pitch*big))),deep=niche&&big<2;let at=0
 for(let s=0;s<n;s++){const X0=L*s/n,X1=L*(s+1)/n;k.piece({birth,style:'grow'},()=>{
  const c=max(1,round((X1-X0)/(pitch*big))),q=(X1-X0)/c,za=mid-(deep?niche+.03:.18),zb=mid+(deep?niche+.03:.18),F=(P,inner)=>{const v=P.map(([x,z])=>[x,inner?t:0,Z(x,z)]);k.face(inner?v.reverse():v)}
  for(const I of [0,1])if(plain)F([[X0,-.02],[X1,-.02],[X1,body],[X0,body]],I);else{F([[X0,-.02],[X1,-.02],[X1,za],[X0,za]],I);F([[X0,zb],[X1,zb],[X1,body],[X0,body]],I)}
  if(!plain)for(let i=0;i<c;i++,at++){const x=X0+q*(i+.5),H=hole(at,all);if(!H){for(const I of [0,1])F([[x-q/2,za],[x+q/2,za],[x+q/2,zb],[x-q/2,zb]],I);continue}
   if(deep){const N=12,w=j=>j/N*2*PI,sw=.092,sd=.075,O=j=>{const o=RING[j%N];return [x+o[0]*q,o[1]?(o[1]>0?zb:za):mid]},S=j=>[x+cos(w(j))*sw,mid+sin(w(j))*sw+Math.sign(round(sin(w(j))*1e6))*(niche-sw)],E=j=>[x+cos(w(j))*H[0],mid+sin(w(j))*H[1]],at3=([u,v],y)=>[u,y,Z(u,v)],nr=j=>[-cos(w(j)),0,-sin(w(j))]
    for(let j=0;j<N;j++){const i=j+1;k.face([O(j),O(i),S(i),S(j)].map(p=>at3(p,0)));k.face([S(j),S(i),E(i),E(j)].map(p=>at3(p,sd)));k.face([O(j),O(i),E(i),E(j)].map(p=>at3(p,t)).reverse())
     k.face([at3(S(j),0),at3(S(i),0),at3(S(i),sd),at3(S(j),sd)],{normals:[nr(j),nr(i),nr(i),nr(j)]});k.face([at3(E(j),sd),at3(E(i),sd),at3(E(i),t),at3(E(j),t)],{normals:[nr(j),nr(i),nr(i),nr(j)]})}continue}
   const [a,b,loz]=H,e=j=>{const w=j/m*2*PI,f=loz?1/(abs(cos(w))+abs(sin(w))):1;return [x+cos(w)*a*f*(big>1?1.5:1),mid+sin(w)*b*f]},o=j=>{const w=((j%m)+m)%m;return [x+[.5,.5,0,-.5,-.5,-.5,0,.5][w]*q,w===0||w===4?mid:w<4?zb:za]}
   for(let j=0;j<m;j++){const P=[o(j),o(j+1),e(j+1),e(j)];F(P,0);F(P,1);const u=e(j),v=e(j+1),nr=w=>[-cos(w/m*2*PI),0,-sin(w/m*2*PI)];k.face([[u[0],0,Z(...u)],[v[0],0,Z(...v)],[v[0],t,Z(...v)],[u[0],t,Z(...u)]],{normals:[nr(j),nr(j+1),nr(j+1),nr(j)]})}}
  for(const [x,s] of [[X0,1],[X1,-1]]){const P=[[x,t,Z(x,-.02)],[x,0,Z(x,-.02)],[x,0,Z(x,body)],[x,t,Z(x,body)]];k.face(s>0?P:P.reverse())}
  ribbon(k,[[X0,0,Z(X0,body)],[X1,0,Z(X1,body)]],CAP(t));if(big<2&&h2(X0*3.7+z0*1.3,L*2.1+s)<chips)chipped(k,mix(X0,X1,.12+.76*h2(L+s,z0*5.1)),x=>Z(x,body),s+z0*7);if(string)ribbon(k,[[X0,0,Z(X0,0)],[X1,0,Z(X1,0)]],STRING)
  if(k.plain){k.face([[X0,t,Z(X0,-.02)],[X1,t,Z(X1,-.02)],[X1,0,Z(X1,-.02)],[X0,0,Z(X0,-.02)]]);if(string)k.face([[X1,0,Z(X1,-.13)],[X0,0,Z(X0,-.13)],[X0,0,Z(X0,-.02)],[X1,0,Z(X1,-.02)]]);for(const [x,s] of [[X0,1],[X1,-1]]){const P=[[x,-.08,Z(x,body+.115)],[x,-.05,Z(x,body+.15)],[x,t+.05,Z(x,body+.15)],[x,t+.08,Z(x,body+.115)],[x,t+.03,Z(x,body)],[x,-.03,Z(x,body)]];k.face(s>0?P.reverse():P)}}})}
}
// Four-sided gas lantern standing on z: iron frame, frosted panes that glow at night, hipped roof with ventilator and finial.
function gasLantern(k,x,y,z,s=1,bar=0){
 const b=.12*s,a=.205*s,h=.46*s,C=[[-1,-1],[1,-1],[1,1],[-1,1]],at=(w,q,i)=>[x+C[i][0]*w,y+C[i][1]*w,z+q],t=.013*s
 k.use('iron','#23241f',()=>{k.lathe([[.05*s,-.03*s],[.07*s,.0],[.1*s,.012*s],[0,.02*s]],x,y,z,10);k.box(x-b-.022*s,y-b-.022*s,z+.012*s,x+b+.022*s,y+b+.022*s,z+.04*s,'')
  for(let i=0;i<4;i++){const j=(i+1)%4;k.tube([at(b,.03*s,i),at(a,h,i)],t,5);const m=q=>{const u=at(mix(b,a,q),mix(.03*s,h,q),i),v=at(mix(b,a,q),mix(.03*s,h,q),j);return [u,v]};for(const q of [.02,.72])k.tube(m(q),t*.62,4)}
  k.box(x-a-.03*s,y-a-.03*s,z+h-.012*s,x+a+.03*s,y+a+.03*s,z+h+.03*s,'');const R=[a+.055*s,h+.03*s],Q=[.075*s,h+.2*s];for(let i=0;i<4;i++){const j=(i+1)%4;k.face([at(...R,i),at(...R,j),at(...Q,j),at(...Q,i)]);k.face([at(...R,j),at(...R,i),at(a,h+.02*s,i),at(a,h+.02*s,j)])}
  k.lathe([[.078*s,0],[.078*s,.07*s],[.112*s,.085*s],[.1*s,.11*s],[.035*s,.15*s],[.018*s,.19*s],[.034*s,.225*s],[.012*s,.27*s],[0,.31*s]],x,y,z+h+.19*s,10)})
 k.fine(()=>k.use('iron','#23241f',()=>{for(let i=0;i<4;i++)k.lathe([[.012*s,0],[.02*s,.018*s],[.006*s,.045*s],[0,.07*s]],...at(a+.04*s,h+.03*s,i),6);for(let i=0;i<4;i++){const j=(i+1)%4,u=at(a+.012*s,h+.012*s,i),v=at(a+.012*s,h+.012*s,j),m=q=>[0,1,2].map(c=>mix(u[c],v[c],q));for(const q of [.3,.5,.7])k.tube([m(q-.05),m(q+.05)],.012*s,4)}
  if(bar){k.tube([[x-.3*s,y,z-bar],[x+.3*s,y,z-bar]],.012,6);for(const e of [-1,1])k.lathe([[0,-.022],[.022,0],[0,.022]],x+e*.3*s,y,z-bar,6)}}),.5)
 k.use('lamp','#cfc0a0',()=>{for(let i=0;i<4;i++){const j=(i+1)%4;k.face([at(b*.97,.03*s,i),at(b*.97,.03*s,j),at(a*.97,h,j),at(a*.97,h,i)])}})
}
const BOWL=[[.17,0],[.17,.05],[.09,.09],[.095,.14],[.2,.2],[.33,.29],[.385,.37],[.42,.4],[.42,.44],[.36,.44],[.33,.37],[0,.36]]
function bowl(k,x,y,z,s=1){
 const b=k.solid,n=b.n,[cx,cy,cz]=k.at(x,y,z),q=2*PI*h2(cx*3.1,cy*2.7);k.lathe((k.plain?[[0,0],...BOWL]:BOWL).map(([r,h])=>[r*s,h*s]),x,y,z,k.detail<.6?9:16);if(k.detail<.6)return
 for(let i=n;i<b.n;i++){const u=b.pos[i*3]-cx,v=-b.pos[i*3+2]-cy,h=b.pos[i*3+1]-cz,R=hypot(u,v);if(h<.36*s||R<.35*s)continue;const a=abs(((atan2(v,u)-q)%(2*PI)+3*PI)%(2*PI)-PI);if(a<.3){const f=.93+.12*a;b.pos[i*3]=cx+u*f;b.pos[i*3+2]=-(cy+v*f);b.pos[i*3+1]-=.03*s*(1-a/.3)}}
}
// Square pier of the parapets with a wide flat cap.
const post=(k,x,y,z,h,w)=>k.one(()=>{pier(k,x,y,z,h,w,{cap:.07,base:.2});const q=w/2+.035,u=z-.25;k.face([[x-q,y+q,u],[x+q,y+q,u],[x+q,y-q,u],[x-q,y-q,u]])})
// How far an outline of lost plaster or paint reaches in the direction a, as a share of its size: soft lobes, a fine ragged edge, never a point.
const lobes=(q,a,i)=>1+.46*(vn(q+1.4*cos(a),7+1.4*sin(a))-.5)+.2*(vn(2*q+3.6*cos(a),3+3.6*sin(a))-.5)+.09*(h2(i+17*q,1.7)-.5)
// Patch where paint has flaked off: an irregular outline round x,z in the colour of the wall.
function scar(k,x,z,rx,rz,r,y,c=PLASTER){const n=28,q=r()*9,P=Array.from({length:n},(_,i)=>{const a=i/n*2*PI,g=.92*lobes(q,a,i);return [x+cos(a)*rx*g,y,z+sin(a)*rz*g]}),m=shade(c,.86),e=shade(c,.97);k.use('stucco',c,()=>{for(let i=0;i<n;i++){k.face([[x,y,z],P[i],P[(i+1)%n]]);stain(k,[m,e,e])}})}
// Hair crack that wanders down a wall.
function crack(k,x,z,len,r,y=-.01){k.use('flat','#8b8272',()=>{let a=x,b=z;for(const n=round(len/.22),w=.006;b>z-len;){const c=a+(r()-.5)*.17,d=b-.22,t=w*(1-(z-b)/len*.7);k.face([[c-t,y,d],[c+t,y,d],[a+t,y,b],[a-t,y,b]]);a=c;b=d;if(n>40)break}})}
// Step of granite hollowed by feet. u runs along its length, v from the riser behind (v0) to the nosing (v1); map(u,v,z) places a point, wear(u) is the depth at the nosing.
function worn(k,map,u0,u1,v0,v1,z0,z1,r,wear,tones=GRAN){
 const t=shade(tones[floor(r()*tones.length)],.95+r()*.2),n=k.detail<.6?1:max(2,round((u1-u0)/.37)),f=chip(r,u1-u0,.45),U=i=>mix(u0,u1,i/n),e=.02
 const quad=(P,uv,out)=>{const Q=P.map(p=>map(...p)),a=[0,1,2].map(i=>Q[1][i]-Q[0][i]),b=[0,1,2].map(i=>Q[3][i]-Q[0][i]),o=map(...out.map((d,i)=>P[0][i]+d)),s=(a[1]*b[2]-a[2]*b[1])*(o[0]-Q[0][0])+(a[2]*b[0]-a[0]*b[2])*(o[1]-Q[0][1])+(a[0]*b[1]-a[1]*b[0])*(o[2]-Q[0][2]);k.face(s>0?Q:Q.reverse(),{uv:s>0?uv:uv.slice().reverse(),tint:t})}
 k.one(()=>k.use('granite',GRAN[0],()=>{const d=v1>v0?1:-1;for(let i=0;i<n;i++){const a=U(i),b=U(i+1),p=wear(a),q=wear(b),A=a-u0,B=b-u0
   quad([[a,v0,z1-p*.3],[b,v0,z1-q*.3],[b,v1-e*d,z1-q],[a,v1-e*d,z1-p]],[f(A,0),f(B,0),f(B,.3),f(A,.3)],[0,0,1]);quad([[a,v1-e*d,z1-p],[b,v1-e*d,z1-q],[b,v1,z1-q-e],[a,v1,z1-p-e]],[f(A,.3),f(B,.3),f(B,.33),f(A,.33)],[0,d,1]);quad([[a,v1,z1-p-e],[b,v1,z1-q-e],[b,v1,z0],[a,v1,z0]],[f(A,.33),f(B,.33),f(B,.45),f(A,.45)],[0,d,0])}
  for(const [u,o] of [[u0,-1],[u1,1]])quad([[u,v0,z0],[u,v1,z0],[u,v1,z1-wear(u)-e],[u,v0,z1-wear(u)*.3]],[f(0,0),f(.3,0),f(.3,.2),f(0,.2)],[o,0,0]);if(k.plain){quad([[u0,v0,z0],[u1,v0,z0],[u1,v0,z1],[u0,v0,z1]].map(([u,v,z])=>[u,v,z===z1?z1-wear(u)*.3:z]),[f(0,0),f(.3,0),f(.3,.2),f(0,.2)],[0,-d,0]);quad([[u0,v0,z0],[u1,v0,z0],[u1,v1,z0],[u0,v1,z0]],[f(0,0),f(.3,0),f(.3,.2),f(0,.2)],[0,0,-1])}}))
}
// ---------------------------------------------------------------- the street wall
// Damp below the coping and at the foot, streaks where water runs down, bleached patches.
const damp=(x,z)=>shade(GREY,(.6+.42*vn(x*.8,z*1.3)+.1*vn(x*2.9,z*.4))*(1-.22*sat(1-(z-6.1)/.8)))
const weather=(x,z)=>{const t=copeAt(x)-BAND-z,f=z-footOf(x),d=x+5.4;return (1-.26*sat(1-t/1.7)*(.4+.9*vn(x*1.3,z*.35)))*(1-.2*sat(1-f/.8))*(.84+.34*vn(x*.55+7,z*.8))*(1-.3*sat(vn(x*2.9+3,z*.12)*3-2))*(abs(d)<.2?.55:d<0&&d>-.6?1.4:1)}
// Clay weep pipes in two rows [x,z]; the stones below each of them stay wet and dark.
let WEEPS=[]
const weepRows=()=>{const xs=[LINE[0][0]+1,...LINE.map(p=>p[0]).filter(x=>x>LINE[0][0]+1.05&&x<HOLE[1]-.05),HOLE[1]];return xs.slice(1).flatMap((b,i)=>{const a=xs[i],L=hypot(b-a,lineY(b)-lineY(a)),o=[];for(let x=.9;x<L-.5;x+=2.35)for(const [q,dz] of [[0,1.1],[1.1,3.1]]){const s=a+(b-a)*(x+q)/L,z=footOf(s)+dz;if(x+q<L-.3&&z<min(copeAt(s)-2.2,broken(s)-.5))o.push([s,z])}return o})}
const seep=(x,z)=>{for(const [a,b] of WEEPS)if(abs(x-a)<.36&&z<b+.12&&z>b-1.9)return z>b-.7?.6:.75;return 1}
// White parapet between two x on the street wall: piers every few metres, oval holes between them.
function streetParapet(k,x0,x1,{plain=false,colour=WHITE,first=true,skipLast=false}={}){
 k.use('limewash',colour,()=>{let n=0;onLine(k,x0,x1,(L,X,a,b,i)=>{const m=max(1,round(L/3.9)),P=Array.from({length:m+1},(_,j)=>L*j/m),z=x=>copeAt(X(x))-1.1
  for(let j=0;j<m;j++){const s=P[j]+.17,e=P[j+1]-.17;k.frame(s,0,0,0,()=>ovals(k,e-s,z(s),z(e),{h:1.1,mid:.6,t:.22,plain,len:1.8}))}
  P.forEach((x,j)=>{if(!j&&(i||!first)||skipLast&&j===m&&abs(b-x1)<.01)return;k.piece({},()=>post(k,x,.11,z(x)-.14,1.42,.36));if(!plain&&n++%2===0)k.piece({},()=>pot(k,x,.11,z(x)+1.27,.9,n))})})})
}
// The stones of the whole street wall, of which only those are drawn that keep(x,z) picks.
const wallTop=x=>copeAt(x)-1.12
const laid=(k,keep,o={})=>onLine(k,LINE[0][0],HOLE[1],(L,X,a,b,i)=>{if(b>HOLE[0]||o.core)stones(k,L,x=>footOf(X(x))-.3,x=>wallTop(X(x)),{seed:11+i,h:[.3,.46],w:[.36,.9],core:false,coreTop:x=>min(wallTop(X(x)),broken(X(x))-.04),keep:(x,z)=>keep(X(x),z),tone:(x,z)=>weather(X(x),z)*seep(X(x),z),...o})})
function streetWall(k,signs){
 k.auto=(x,y,z)=>.04+.8*(1-sat((x+33)/54))+.14*sat(z/9) // it is taken down from the left, and from the top
 laid(k,(x,z)=>z<broken(x),{core:true})
 streetParapet(k,LINE[0][0]+.5,HOLE[0])
 // inner side: a rendered dado under a broad ledge
 onLine(k,LINE[0][0],HOLE[0],(L,X)=>k.use('stucco',GREY,()=>{const n=max(1,round(L/1.2));for(let i=0;i<n;i++){const a=L*i/n,b=L*(i+1)/n,z=x=>copeAt(X(x))-1.12,g=x=>ground(X(x),lineY(X(x))+1.1,0)-.35;k.piece({},()=>{k.face([[a,.2,z(a)],[b,.2,z(b)],[b,.66,z(b)],[a,.66,z(a)]]);for(let q=0;q<2;q++){const h=(x,q)=>mix(g(x),z(x)-.1,q/2),P=[[b,h(b,q)],[a,h(a,q)],[a,h(a,q+1)],[b,h(b,q+1)]];k.face(P.map(([x,z])=>[x,.62,z]));stain(k,P.map(([x,z])=>damp(X(x),z)))}k.face([[b,.66,z(b)-.1],[a,.66,z(a)-.1],[a,.66,z(a)],[b,.66,z(b)]]);k.face([[b,.62,z(b)-.1],[a,.62,z(a)-.1],[a,.66,z(a)-.1],[b,.66,z(b)-.1]]);if(abs(X(b)-HOLE[0])<.01)k.face([[b,.2,z(b)-.1],[b,.66,z(b)-.1],[b,.66,z(b)],[b,.2,z(b)]])})}}))
 // core of the part that outlives the slide, up to the broken line
 const core=(x,j)=>mix(footOf(x)-.3,min(broken(x),wallTop(x)),j/3);for(let i=0;i<BREAK.length-1;i++)for(let j=0;j<3;j++){const a=BREAK[i][0],b=BREAK[i+1][0];coreBlock(k,a,b,core(a,j),core(b,j),core(a,j+1),core(b,j+1),false);if(j===2&&k.detail>.6)for(const q of [.3,.8]){const x=mix(a,b,q),h=h2(x*3.1,q);k.piece({},()=>rock(k,x,lineY(x)+mix(.2,.45,h),broken(x)-.02,.17+.08*h,.13,.11,900+i,1))}}
 for(const [x,h] of [[-30.4,3.4],[-24.6,2.9],[-18.6,2.6],[-11.4,2.5],[-3.6,2.3],[4.2,2.6]]){const z=footOf(x);k.frame(x,lineY(x),0,atan2(lineY(x+.5)-lineY(x-.5),1)*DEG,()=>buttress(k,0,z,z+h,round(x*7+400),{w:1.05,d:.62}))}
 k.frame(LINE[0][0]+.05,LINE[0][1]+.1,0,-39,()=>gatePier(k,0,.2,footOf(LINE[0][0]),10.15,.84,71,{ball:false})) // where the wall on today's line begins
 const face=(x,fn)=>k.frame(x,lineY(x),0,atan2(lineY(x+.5)-lineY(x-.5),1)*DEG,()=>fn(footOf(x)))
 k.fine(()=>{for(const [x,z] of WEEPS)k.piece({},()=>face(x,()=>weep(k,0,z,-.03)))})
 // cement haunch along the foot, open at the drains; the lowest course is splashed with mud
 const DRAIN=[-20.9,-9.7,1.1]
 onLine(k,LINE[0][0]+.4,HOLE[1],(L,X)=>k.use('stucco','#827a6b',()=>{const n=max(1,round(L/1.7));for(let i=0;i<n;i++){const c=DRAIN.map(d=>L*(d-X(0))/(X(L)-X(0))).find(c=>c>L*i/n&&c<L*(i+1)/n),lay=(a,b)=>b>a+.05&&k.piece({},()=>ribbon(k,[a,b].map(x=>[x,0,footOf(X(x))]),[[.15,-.2],[.145,.05],[.09,.2+.05*h2(X(a),3)],[-.01,.26]]));if(c===undefined)lay(L*i/n+.003,L*(i+1)/n);else{lay(L*i/n+.003,c-.4);lay(c+.4,L*(i+1)/n)}}}))
 // drains of the garden: a dressed surround, a dark mouth behind three bars, a slab that throws the water clear of the wall
 for(const x of DRAIN)face(x,z=>{const r=rng(700+x*10|0);for(const [a,b,c,d] of [[-.5,-.27,-.15,.5],[.27,.5,-.15,.5],[-.56,.56,.5,.74]])k.piece({},()=>dressed(k,a,-.15,z+c,b,.05,z+d,r,{skip:'k'}));k.piece({},()=>{k.use('flat','#12110f',()=>k.face([[-.27,-.1,z-.1],[.27,-.1,z-.1],[.27,-.1,z+.5],[-.27,-.1,z+.5]]));k.use('iron','#4a453d',()=>{for(const q of [-.135,0,.135])k.box(q-.011,-.135,z,q+.011,-.113,z+.5,'bt')});dressed(k,-.3,-.42,z-.12,.3,-.1,z+.05,r,{skip:'k'})})})
 // enamelled plates with the name of the road
 {const e=signs.text('WONG NEI CHONG ROAD\n黃泥涌道',{font:'sans',weight:600,size:64,colour:'#1f2325',back:'#d8d4c6',border:.02,padX:.3,padY:.22,align:'center'}),w=1.12,h=w/e.aspect;for(const x of [-26.9,7.6])face(x,z=>k.piece({},()=>{k.use('panel','#3c3f3e',()=>k.box(-w/2-.015,-.115,z+2.6,w/2+.015,-.02,z+2.63+h,'k'));k.sign(e,-w/2,z+2.615,w,h,{y:-.123});k.use('iron','#3c3a35',()=>{for(const q of [-1,1])k.box(q*(w/2-.06)-.02,-.1,z+2.52,q*(w/2-.06)+.02,.03,z+2.6,'k')})}))}
 // where the limewash of the parapet has come off
 for(const [x,h,a,b] of [[-29.3,.4,.2,.13],[-24.7,.75,.13,.1],[-18.2,.24,.24,.1],[-12.6,.8,.16,.08],[-9.1,.3,.3,.14],[-3.1,.7,.12,.12],[2.2,.26,.26,.1],[6.3,.78,.18,.09]])k.piece({},()=>face(x,()=>scar(k,0,copeAt(x)-1.1+h,a,b,rng(40+x*7|0),-.009,'#a19889')))
 for(const x of [-26.2,-13.1,-5.4,3])onLine(k,x-.3,x+.3,()=>{const z0=footOf(x),z1=copeAt(x)-1.5;k.piece({},()=>k.use('iron','#4b463f',()=>{k.tube([[.3,.05,z1],[.3,-.09,z1],[.3,-.12,z1-.12],[.3,-.12,z0+.25],[.3,-.24,z0+.1]],.05,7);k.box(.17,-.24,z1+.02,.43,-.03,z1+.24);for(let z=z0+.7;z<z1;z+=1.5){k.cylinder(.3,-.12,z,z+.05,.066,.066,8);k.box(.22,-.12,z+.01,.38,.0,z+.04,'k')}}))})
}
// ---------------------------------------------------------------- the street gate of 1922
const GP=[GATE[0]-1.88,GATE[0]+1.88],LOW=3.42 // gate piers; top of the low wall under its coping
function streetGate(k,signs){
 const y0=GATE[1],zs=footOf(GATE[0],y0);k.auto=(x,y,z)=>.03+.8*sat((z-.5)/5.2)
 // low boundary wall on both sides and its return beside the slope, stone on both faces under a cement coping
 for(const [a,b,s] of [[[HOLE[1]-.02,y0],[GP[0]-.36,y0],1],[[GP[1]+.36,y0],R0,2],[R0,R1,3]]){const L=hypot(b[0]-a[0],b[1]-a[1]),X=x=>[mix(a[0],b[0],x/L),mix(a[1],b[1],x/L)],n=unit(a,b),low=x=>footOf(...X(x))-.3
  k.side(...a,...b,0,()=>stones(k,L,low,()=>LOW,{seed:60+s,h:[.28,.42],w:[.34,.8],tone:(x,z)=>(1-.22*sat(1-(LOW-z)/.7))*(1-.2*sat(1-(z-zs)/.6))*(.84+.34*vn(x*.8+s*5,z))}))
  k.side(b[0]-n[1]*.46,b[1]+n[0]*.46,a[0]-n[1]*.46,a[1]+n[0]*.46,0,()=>stones(k,L,x=>low(L-x)-.1,()=>LOW,{seed:70+s,h:[.34,.5],w:[.4,.95],tone:()=>.9}));if(s===3)k.side(...b,b[0]-n[1]*.46,b[1]+n[0]*.46,0,()=>stones(k,.46,()=>low(L),()=>LOW,{seed:83,h:[.28,.42],w:[.34,.5],tone:()=>.9}))
  k.use('stucco','#b3ab9b',()=>k.side(...a,...b,0,()=>{const m=max(1,round(L/1.9));for(let i=0;i<m;i++)k.piece({},()=>ribbon(k,[[L*i/m+.004,0,LOW],[L*(i+1)/m,0,LOW]],[[-.52,0],[.06,0],[.075,.05],[.05,.09],[-.02,.135],[-.44,.135],[-.51,.09],[-.535,.05],[-.52,0]]))}))}
 k.frame(GATE[0],y0,0,0,()=>{const P=[-1.88,1.88]
  P.forEach((x,i)=>{gatePier(k,x,.24,zs-.1,4.34,.76,300+i,{ball:false});k.piece({},()=>k.use('granite','#8f877a',()=>k.box(x-.46,-.22,zs-.3,x+.46,.7,zs+.32)));k.piece({birth:.84},()=>gasLantern(k,x,.24,4.37,1.28));lampAt(k,k.at(x,.24,4.72),.85,9,1)})
  // the piers have a core, so that no daylight falls through their joints; gas pipes climb behind them
  P.forEach((x,i)=>{k.piece({},()=>k.use('granite','#3f3a32',()=>k.box(x-.33,-.09,zs-.1,x+.33,.57,3.98)));k.fine(()=>k.piece({birth:.8},()=>k.use('iron','#3b3c38',()=>{const q=x-(i?-1:1)*.2;k.tube([[q,.655,1.1],[q,.655,3.86],[q,.6,3.93]],.013,6);for(const z of [1.55,2.5,3.45])k.box(q-.03,.625,z,q+.03,.672,z+.03,'');k.lathe([[.026,-.05],[.034,-.03],[.034,.03],[.026,.05]],q,.655,2.05,8);k.box(q-.045,.68,2.04,q+.045,.692,2.056,'')})),.5)})
  // bell pull under the plate, letter box and notice board on the low walls
  k.piece({birth:.93},()=>{k.use('gold','#8f7440',()=>{k.lathe([[.045,0],[.045,.008],[.02,.014]],1.88,-.16,2.45,10);k.box(1.84,-.165,2.36,1.92,-.148,2.54,'k');k.tube([[1.88,-.16,2.42],[1.88,-.2,2.41],[1.88,-.2,2.33]],.008,6);k.lathe([[0,-.03],[.02,-.015],[.02,.012],[0,.03]],1.88,-.2,2.31,8)})})
  k.piece({birth:.94},()=>k.frame(2.78,-.1,0,0,()=>{k.use('timber','#6a5a44',()=>k.box(-.19,0,zs+1.02,.19,.1,zs+1.52,'k'));postBox(k,0,zs+1.08,{w:.27,h:.36,colour:'#5a2f29'})}))
  k.piece({birth:.95},()=>k.frame(-4.2,-.1,0,0,()=>{k.use('timber','#6a5a44',()=>{for(const x of [-.5,.42])k.box(x,0,zs+1.05,x+.08,.1,zs+2.2,'k')});noticeBoard(k,-.62,zs+1.12,1.24,.96,{papers:7,roof:true})}))
  // steps up from the footway, the sill, and a strip of setts under the gate
  const r=rng(8);for(let i=0;i<4;i++)k.piece({},()=>dressed(k,-1.5+i*.75+.004,-.1,zs-.2,-.75+i*.75-.004,.34,1.262,r,{}));const up=1.262-lv(GATE[0],y0-1),nr=max(2,round(up/.16));for(let q=1;q<nr;q++){const z=1.262-q*up/nr,w=q>1?1.74:1.41,y=.22-.32*q;for(let i=0;i<3;i++)k.piece({},()=>worn(k,(u,v,z)=>[u,v,z],mix(-w,w,i/3)+.004,mix(-w,w,(i+1)/3)-.004,y+.02,y-.35,zs-.2,z-r()*.006,r,u=>.022*(1-smooth(.2,1.1,abs(u)))))}
  for(let j=0;j<5;j++)for(let i=0;i<9;i++){const x=-1.5+(i+(j&1)*.5)/3,w=min(1.5,x+1/3)-x;if(w>.06)k.piece({},()=>dressed(k,x+.006,.35+j*.17,zs-.1,x+w-.006,.35+j*.17+.16,1.25+r()*.012+j*.004,r,{skip:'bk'}))}
  // two iron leaves, folded back inwards
  for(const s of [-1,1])k.piece({birth:.88},()=>k.frame(s*1.485,.46,1.3,s<0?98:82,()=>{ironLeaf(k,1,1.44,2.42)
   // strap hinges on their pins, the lock with its ring, a drop bolt that falls into the sill
   k.use('iron','#30322e',()=>{for(const z of [.33,1.68]){for(const y of [-.036,.024])k.box(-.03,y,z,.46,y+.012,z+.055,'');k.cylinder(-.03,0,z-.05,z+.13,.024,.024,8);k.fine(()=>{for(const x of [.12,.27,.41])k.tube([[x,-.046,z+.027],[x,.046,z+.027]],.013,6)},.5)}
    k.box(1.27,-.05,1.0,1.4,.05,1.2,'');k.fine(()=>{for(const y of [-.062,.062])k.tube(Array.from({length:9},(_,i)=>[1.3+.045*sin(i*PI/4),y,1.05-.045*cos(i*PI/4)]),.007,5);k.tube([[1.415,-.04,.06],[1.415,-.04,.62],[1.415,-.075,.66]],.011,6);for(const z of [.18,.46])k.box(1.395,-.056,z,1.435,-.02,z+.03,'')},.5)})
   k.fine(()=>k.use('gold','#8f7440',()=>{for(const y of [-.054,.054])k.box(1.345,y-.003,1.1,1.375,y+.003,1.16,'')}),.5)}))
  // stone stubs with a hook hold the open leaves; an iron cup in the sill takes the bolts
  for(const s of [-1,1])k.piece({birth:.89},()=>{k.use('granite','#968e80',()=>k.box(s*1.86-.09,1.72,.9,s*1.86+.09,1.9,1.62));k.use('iron','#30322e',()=>k.tube([[s*1.86,1.81,1.6],[s*1.86,1.81,1.68],[s*1.74,1.83,1.7],[s*1.7,1.84,1.64]],.011,5))})
  k.fine(()=>k.piece({birth:.86},()=>k.use('iron','#2b2c29',()=>k.box(-.06,.08,1.255,.06,.2,1.272))),.5)
  k.use('iron',IRON,()=>{for(const s of [-1,1])k.piece({birth:.86},()=>{for(const z of [1.66,3.02])k.box(s*1.5-.05,.4,z,s*1.5+.05,.5,z+.06,'')})})
  // boards: gold characters on black lacquer, read from the top, and an enamelled plate
  const cn=signs.text('香江養和園',{font:'serif',weight:700,size:150,colour:'#d8b25a',vertical:true,gap:.12,padX:.12,padY:.08}),en=signs.text('YEUNG WO\nNURSING HOME',{font:'roman',size:90,weight:700,colour:'#20303a',back:'#d9d3c2',border:.02,padX:.16,padY:.3,align:'center'})
  k.piece({birth:.92},()=>{const h=2.05,w=h*cn.aspect,x=-1.88-w/2;k.use('varnish','#1c1815',()=>k.box(x-.045,-.205,1.8,x+w+.045,-.14,1.89+h,''));k.use('gold','#9c7a35',()=>{for(const z of [1.785,1.88+h])k.box(x-.055,-.215,z,x+w+.055,-.14,z+.03,'')});k.sign(cn,x,1.84,w,h,{y:-.212,depth:.014,edge:'#8b6a26'})})
  k.piece({birth:.92},()=>{const w=.62,h=w/en.aspect,x=1.88-w/2;k.use('paint','#2c3b42',()=>k.box(x-.02,-.17,2.78,x+w+.02,-.14,2.82+h,''));k.sign(en,x,2.8,w,h,{y:-.176})})})
}
// ---------------------------------------------------------------- the landslide of June 1925
// A wall that held building spoil at Stubbs Road gave way shortly before midnight. The debris came down the slope behind, past the
// right side of the house, over the terrace edge and the stair, through the street wall, across the road and out on the racecourse
// (line, width and depth: SLIDE in site.js).
const FLOW=SLIDE,FLOWP=FLOW.map(f=>[f[0],f[1]]),FLOWS=lengths(FLOWP),FLOWL=FLOWS.at(-1)
const flowAt=s=>{let i=1;while(i<FLOW.length-1&&s>FLOWS[i])i++;const f=sat((s-FLOWS[i-1])/(FLOWS[i]-FLOWS[i-1]));return [mix(FLOW[i-1][2],FLOW[i][2],f),mix(FLOW[i-1][3],FLOW[i][3],f)]}
// Ground under the mud: below the terrace edge and the street wall the debris lies at its angle of rest.
let lv=(x,y)=>ground(x,y,0)
const RINGS=[1,2,3.2,4.6,6.2].flatMap(d=>Array.from({length:8},(_,i)=>[cos(i*PI/4)*d,sin(i*PI/4)*d,d*.74]))
const under=(x,y)=>{const z=lv(x,y);let m=0;for(const [a,b] of [[0,0],[-.5,2.3],[-.2,1.1],[.2,-1.1],[.5,-2.3],[1.6,.4],[-1.6,-.4]])m+=lv(x+a,y+b);let q=max(z,m/7);if(y<-18&&y>-66)for(const [a,b,h] of RINGS)q=max(q,lv(x+a,y+b)-h);return q}
// Place across the flow (1 = its edge) and depth there; the debris that lies against the foot of a wall; surface of the whole
const across=(x,y)=>{const [d,s]=near(FLOWP,FLOWS,x,y),[w,h]=flowAt(s);return [abs(d)/(w*(1+.4*(vn(s*.35,d<0?8:3)-.5))),h]}
const mudAt=(x,y)=>{const [e,h]=across(x,y);return e>1.1?-.25:h*Math.sqrt(max(0,1-e*e*.83))*(.74+.52*vn(x*.9,y*.9))-.62*h*smooth(.72,1.1,e)-.2*smooth(.8,1.1,e)}
const heap=(x,y)=>(under(x,y)-lv(x,y))*(1-smooth(.7,1.08,across(x,y)[0]))
// Surface of the mud as it is drawn, between the places of the grid that slide25 lays; what the slide carries comes to rest on it.
let SHEET=null
const surf=(x,y)=>{const l=lv(x,y);if(!SHEET)return l+max(0,heap(x,y)+mudAt(x,y));const {n,m,z}=SHEET,[o,s]=beside(x,y),u=min(n-1.001,max(0,s/FLOWL*(n-1))),v=min(m-1.001,max(0,(o/flowAt(s)[0]/1.28+1)/2*(m-1))),i=floor(u),j=floor(v),f=u-i,g=v-j
 return max(l,mix(mix(z(i,j),z(i+1,j),f),mix(z(i,j+1),z(i+1,j+1),f),g))}
// Side of the flow a point lies on (left positive) with its place along the flow.
const beside=(x,y)=>{const [,s]=near(FLOWP,FLOWS,x,y),[a,b,dx,dy]=along(FLOWP,FLOWS,s);return [dx*(y-b)-dy*(x-a),s]}
// Clearing starts on the road and works its way up the slope: when (0…1) the place s metres down the flow is dug free.
const dig=s=>s>193?(s-193)/200:min(1,(193-s)/105)
const RUN=`in vec4 aC,aM;uniform vec4 uRun; // x: how far the front has come, y: share cleared away; aM.w: 0 for mud, else the turning of a stone, in tens the mud under it
`,RUNV=`void displace(inout vec3 p,inout vec3 n){
 float f=uRun.x-aC.w,dug=smoothstep(0.,.3,uRun.y*1.3-(aC.w>193.?(aC.w-193.)/200.:min(1.,(193.-aC.w)/105.)));
 if(aM.w<.5){ // mud: swells as the front passes, with a steep lobed snout
  float g=smoothstep(-.5,2.2,f),g2=smoothstep(-.5,2.2,f-.4),lip=1.+(1.15+.35*sin(aC.w*2.1+aM.y*5.)*sin(uRun.x*1.7))*smoothstep(8.,1.,f)*smoothstep(0.,5.,uRun.z-uRun.x);
  p.y=aC.y+(aC.x+aM.z*lip)*g*(1.-dug)-aC.z*max(1.-g,dug);
  n=normalize(n+vec3(aM.x,0.,aM.y)*(g-g2)*aM.z*lip*3.4);
 }else{ // stones and trunks: carried along, turning over, then left lying
  float t=clamp((f+.6)/7.,0.,1.),e=1.-t*(2.-t),a=e*mod(aM.w,10.);vec2 d=normalize(aM.xz+1e-5);vec3 k=vec3(-d.y,0.,d.x),q=p-aC.xyz;float c=cos(a),s=sin(a);
  q=q*c+cross(k,q)*s+k*dot(k,q)*(1.-c);n=n*c+cross(k,n)*s+k*dot(k,n)*(1.-c);
  p=aC.xyz+q*smoothstep(0.,.05,t)*(1.-smoothstep(.1,.8,dug))-aM.xyz*e+vec3(0.,.25*sin(t*9.)*e-(floor(aM.w*.1)*.05+.3)*dug,0.);
 }
}`
// Wet earth shines as one dull sheet and not grain by grain: its lumps are drawn close by and fade from five metres on, and no grain of it is a mirror.
const EARTH=`void surface(inout Surf s){
 tableSurface(s,vM,vUv,vP,vTint.rgb*vTint.rgb);
 s.n=normalize(mix(s.n,s.ng,.35+.55*smoothstep(4.,13.,distance(cameraPosition,vP))));s.rough=max(min(1.,s.rough+.18),.56);s.f0=min(s.f0,.028);
}`
// Boulder with the earth it rolled in: thick below, thinning out upwards.
function muddy(k,x,y,z,rx,ry,rz,...a){const b=k.solid,n=b.n;rock(k,x,y,z,rx,ry,rz,...a);for(let i=n;i<b.n;i++){const [u,h,w]=b.pos.subarray(i*3,i*3+3),e=smooth(.95,-.35,(h-z)/rz+1.1*(vn(u*3.1+w*1.7,h*2.6+w*2.3)-.5)),t=shade('#7d6040',.75+.4*vn(u*5.3,w*5.1+h*3));for(let q=0;q<3;q++)b.tint[i*4+q]=mix(b.tint[i*4+q],t[q],e*.92)}
 // corners that several faces share take their mean direction, except across the sharp edges of a split
 const at=new Map(),M=b.nor.slice(n*4,b.n*4);for(let i=n;i<b.n;i++){const q=[0,1,2].map(a=>round(b.pos[i*3+a]*500)).join();(at.get(q)||at.set(q,[]).get(q)).push(i-n)}
 for(const L of at.values())for(const i of L){const s=[0,0,0];for(const j of L)if(M[i*4]*M[j*4]+M[i*4+1]*M[j*4+1]+M[i*4+2]*M[j*4+2]>12400)for(let a=0;a<3;a++)s[a]+=M[j*4+a];const l=hypot(...s)||1;for(let a=0;a<3;a++)b.nor[(n+i)*4+a]=round(s[a]/l*127)}}
// Mud, boulders and broken trees are one mesh with its own motion; run(k) moves it.
async function slide25({engine,Kit,detail}){
 const k=new Kit({name:'landslide',seed:25,detail}),r=rng(25),Q=even(FLOWP,detail<.6?1.5:.8),n=Q.length,m=detail<.6?9:17,C=[],M=[]
 const tag=(c,v)=>{while(C.length<k.solid.n*4){C.push(...c);M.push(...v)}}
 const O=Array.from({length:m},(_,j)=>Q.map(([a,b],i)=>{const d=unit(Q[max(0,i-1)],Q[min(n-1,i+1)]),w=flowAt(i/(n-1)*FLOWL)[0]*(j/(m-1)*2-1)*1.28;return [a-d[1]*w,b+d[0]*w]}))
 // level of the ground, heap, depth of the mud, and how deep the sheet hides before it comes (deeper where the ground has a step)
 const Z=[];for(const R of O){await breathe();Z.push(R.map(([x,y])=>{const z=lv(x,y);let q=.3;for(let a=0;a<8;a++)q=max(q,.3+1.05*abs(z-lv(x+cos(a*PI/4),y+sin(a*PI/4))));return [z,heap(x,y),mudAt(x,y),q]}))}const P=(i,j)=>[...O[j][i],Z[j][i][0]+Z[j][i][1]+Z[j][i][2]],N=(i,j)=>{const a=P(max(0,i-1),j),b=P(min(n-1,i+1),j),c=P(i,max(0,j-1)),d=P(i,min(m-1,j+1)),u=[0,1,2].map(q=>b[q]-a[q]),v=[0,1,2].map(q=>d[q]-c[q]),o=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=hypot(...o)||1;return o.map(q=>q/l)}
 await breathe();SHEET={n,m,z:(i,j)=>P(i,j)[2]}
 const run=(a,b,n,m,at)=>{const R=Array.from({length:m},()=>new Float32Array(n));for(let q=0;q<m;q++){for(let p=1;p<n;p++)R[q][p]=R[q][p-1]+hypot(...at(p,q).map((v,e)=>v-at(p-1,q)[e]));const o=R[q][n>>1];for(let p=0;p<n;p++)R[q][p]-=o}return R},over=run(0,0,m,n,(j,i)=>P(i,j)),down=run(0,0,n,m,P) // lengths over the surface, across the flow and along it
 await breathe();const mud=(i,j)=>shade(vn(i*.5,j*.7)>.55?'#6a5138':'#775a3d',.6+.62*vn(i*1.1+4,j*1.3))
 k.use('ground','#755a3e',()=>{for(let i=0;i<n-1;i++)for(let j=0;j<m-1;j++){const V=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]];k.face(V.map(q=>P(...q)),{normals:V.map(q=>N(...q)),uv:V.map(([a,b])=>[over[a][b]*1.6,down[b][a]*1.5])});stain(k,V.map(q=>mud(...q)));for(const [a,b] of V){const s=a/(n-1)*FLOWL,d=unit(Q[max(0,a-1)],Q[min(n-1,a+1)]);const q=Z[b][a];C.push(q[1],q[0],q[3],s);M.push(d[0],-d[1],q[2],0)}}})
 // loose things: where they come to rest, how far they were carried and how often they turned over
 await breathe();const put=(s,o,far,fn)=>{const [x,y,dx,dy]=along(FLOWP,FLOWS,s),w=flowAt(s)[0]*o,a=x-dy*w,b=y+dx*w,z=surf(a,b),[p,q]=along(FLOWP,FLOWS,max(0,s-far)),t=s/FLOWL;fn(a,b,z);tag([a,z,-b,s],[a-p+dy*w*.5,z-lv(p,q)-heap(p,q)-.4,-(b-q)-dx*w*.5,1.5+r()*7*(1-t*.3)+10*round((z-lv(a,b))*20)])}
 for(let i=0;i<78;i++){const q=r()<.2?r.range(.42,.85):r.range(.12,.36),s=i<14?r.range(20,100):mix(100,FLOWL-3,Math.pow(r(),.8));put(s,(r()*2-1)*.9,r.range(4,9),(x,y,z)=>muddy(k,x,y,z+q*.1,q*r.range(.9,1.3),q,q*r.range(.65,.9),700+i,q>.4?(detail<.6?2:3):detail>.6?2:1))}
 for(const [s,o,len,deg,tilt] of [[62,.2,5.5,-60,.12],[118,-.45,4.6,-20,.1],[137,.35,6.2,-95,.1],[156,-.3,3.8,12,.16],[178,.3,5.2,-70,.12],[197,.25,4.6,-50,.07],[211,-.4,5.6,-105,.08],[225,-.2,3.4,-120,.1]])put(s,o,7,(x,y,z)=>k.frame(x,y,z+.12,deg,()=>{const p=t=>[t*len-len*.4,.12*sin(t*5+s),t*len*tilt]
  k.use('bark','#5a4632',()=>{limb(k,[0,1,2,3,4,5].map(j=>p(j/5)),[.17,.149,.127,.105,.083,.062],7,'#8a7354',true);for(let j=0;j<7;j++){const a=j/7*2*PI,b=p(0);limb(k,[[b[0]+.1,b[1],b[2]],[b[0]-.35,b[1]+cos(a)*.38,b[2]+sin(a)*.34],[b[0]-.62,b[1]+cos(a+.3)*.62,b[2]+sin(a+.3)*.5]],[.05,.04,.018],5,'#8a7354')}
   for(let j=0;j<7;j++){const t=.4+j*.09,b=p(t),a=j*2.1;limb(k,[b,[b[0]+.5,b[1]+cos(a)*.7,b[2]+abs(sin(a))*.55],[b[0]+.95,b[1]+cos(a)*1.25,b[2]+abs(sin(a))*.9]],[.042,.032,.014],5,'#8a7354')}});k.use('ground','#6b4a2c',()=>k.lathe([[.34,-.1],[.3,.16],[0,.24]],-len*.4,.12*sin(s),-.05,8))}))
 // what it tore out of the works at Stubbs Road and out of the garden: planks, matshed poles, sheets of corrugated iron, a door, and stones of the broken walls
 await breathe();const lie=(x,y,z,deg)=>{const c=cos(deg/DEG),q=sin(deg/DEG);return (u,v)=>surf(x+u*c-v*q,y+u*q+v*c)-z},flat=(h,a,b)=>{const [p,q,u,v]=[h(-a,-b),h(a,-b),h(a,b),h(-a,b)],m=(p+q+u+v)/4,i=(q+u-p-v)/4/a,j=(u+v-p-q)/4/b,up=max(0,h(0,0)-m);return (x,y)=>m+up*.7+i*x+j*y}
 if(detail>.45){for(let i=0;i<30;i++){const s=i<7?r.range(30,115):mix(118,FLOWL-5,r()),l=r.range(.9,3.4),o=(r()*2-1)*.86;put(s,o,r.range(4,8),(x,y,z)=>{const deg=r()*360,h=lie(x,y,z,deg),c=.06*(r()-.5),stuck=i%6===4,p=[-l*.4,0,stuck?h(-l*.4,0)-.22:h(-l*.4,0)+.035],q=[l*.6,c,stuck?p[2]+l*r.range(.3,.6):h(l*.6,c)+.045],m=[(p[0]+q[0])/2,.03,(p[2]+q[2])/2+.02];k.frame(x,y,z,deg,()=>{if(i%3)k.use('timber',shade('#8a7657',.62+r()*.5),()=>beam(k,p,q,r.range(.12,.26),.035));else k.use('bamboo',shade('#8d8163',.7+r()*.4),()=>limb(k,[p,m,q],[.045,.042,.038],6,undefined,true))})})}
  for(const [s,o] of [[128,.4],[182,.42],[204,.1],[214,.5]])put(s,o,6,(x,y,z)=>{const h=flat(lie(x,y,z,s*37),.45,.95);k.frame(x,y,z,s*37,()=>k.use('rust','#7a6455',()=>{const n=10,P=(i,v)=>{const u=mix(-.45,.45,i/n);return [u,v*.95,h(u,v*.95)+.05+(i&1?.034:0)+.05*v*v*max(0,i-5)*.5+.07*abs(v)]};for(let i=0;i<n;i++)for(const v of [-1,0]){const F=[P(i,v),P(i+1,v),P(i+1,v+1),P(i,v+1)];k.face(F);k.face(F.map(([a,b,c])=>[a,b,c-.008]).reverse())}}))})
  put(172,.35,7,(x,y,z)=>{const h=flat(lie(x,y,z,70),1.02,.42),H=(a,b)=>[a,b,h(a,b)+.05];k.frame(x,y,z,70,()=>{k.use('paint','#4f6456',()=>{for(const b of [-.42,.42])beam(k,H(-1.02,b),H(1.02,b),.11,.045);for(const a of [-.98,0,.98])beam(k,H(a,-.37),H(a,.37),.13,.045)});k.use('timber','#6d6350',()=>beam(k,H(-.95,0),H(.95,0),.74,.018))})})
  for(let i=0;i<9;i++){const s=mix(132,FLOWL-6,r()),o=(r()*2-1)*.8;for(let j=0;j<6;j++)put(s+(r()-.5)*2.6,o+(r()-.5)*.34,r.range(2,6),(x,y,z)=>{const q=r.range(.055,.15);rock(k,x,y,z+q*.25,q*r.range(1,1.5),q,q*r.range(.6,.9),1200+i*10+j,q>.1?1:0,.2)})}}
 const g=k.solid.geometry(),set=(q,A)=>g.setAttribute(q,new T.BufferAttribute(new Float32Array(A),4));set('aC',C);set('aM',M);g.computeBoundingSphere();g.boundingSphere.radius+=8
 const uRun=new T.Vector4(),mat=engine.material({name:'landslide',attributes:RUN,vertex:RUNV,surface:EARTH,uniforms:{uRun:U(uRun)}}),mesh=new T.Mesh(g,mat.main);mesh.name='landslide 1925';engine.add(mesh,mat,{cast:true,probe:false});mesh.visible=false
 return {tris:g.index.count/3,mesh,run(front,clear=0){mesh.visible=front>-1&&clear<1;uRun.set(front,clear,FLOWL+7,0)}}
}
// ---------------------------------------------------------------- what the slide destroyed
// Terrace edge with its stair, the furniture of the lower garden, the middle of the street wall and the stall in front of it are one
// mesh. It rests as it stood in 1922. aHit holds how far a piece is carried and where the flow meets it (-1: it stays, -2: put up after
// the slide, -3: only until the wall is mended), aGo its turning, the axis of that, its order in clearing, and how long it moves with
// the depth of the mud it comes to lie on (5 cm steps in tens).
const FALL=`in vec4 aPiece,aHit,aGo;uniform vec4 uRun,uOut;out float vMud; // front, share cleared, share taken down, repairs up | fence and scaffold away | how muddy
`,FALLV=`void displace(inout vec3 p,inout vec3 n){
 vec3 q=p-aPiece.xyz;vMud=0.;
 if(aHit.w<0.){
  float o=aGo.z,s=1.-smoothstep(0.,.3,(aHit.w<-2.5?uOut.x:uRun.z)*1.3-(aHit.w<-1.5?1.-o:o));if(aHit.w<-1.5)s*=smoothstep(0.,.3,uRun.w*1.3-o);
  p=aPiece.xyz+(s<=0.?vec3(0.):vec3(q.x,q.y*s,q.z));return;
 }
 float t=clamp((uRun.x-aHit.w)/mod(aGo.w,10.),0.,1.);if(t<=0.)return;
 float e=t*t*(3.-2.*t),a=aGo.x*(1.-(1.-t)*(1.-t)),c=cos(a),s=sin(a);vec3 k=vec3(cos(aGo.y),0.,sin(aGo.y));
 q=q*c+cross(k,q)*s+k*dot(k,q)*(1.-c);n=n*c+cross(k,n)*s+k*dot(k,n)*(1.-c);
 float dug=smoothstep(0.,.3,uRun.y*1.3-aGo.z);vMud=smoothstep(.2,.9,t)*mix(1.,.8,smoothstep(-.2,.55,q.y));
 p=aPiece.xyz+q*(1.-smoothstep(.15,.85,dug))+vec3(aHit.x*e,aHit.y*smoothstep(.06,.72,t)-(floor(aGo.w*.1)*.05+.3)*dug,aHit.z*e);
}`,SMEARED=`void surface(inout Surf s){ // whatever has been through the slide is smeared with its mud, thickest below
 float m=vMud<.01?0.:sat(vMud+(vnoise(vUv*4.7+9.)-.5)*.5+(vnoise(vUv*17.)-.5)*.25);
 tableSurface(s,vM,vUv,vP,mix(vTint.rgb*vTint.rgb,vec3(.13,.076,.037),m));
}`
// Measures of the piece b[v…e): its direction in plan, length, breadth and height.
function measure(b,v,e){let X=0,Y=0,xx=0,yy=0,xy=0;const P=b.pos,m=e-v;for(let i=v;i<e;i++){X+=P[i*3]/m;Y+=P[i*3+2]/m}for(let i=v;i<e;i++){const p=P[i*3]-X,q=P[i*3+2]-Y;xx+=p*p;yy+=q*q;xy+=p*q}
 const a=.5*atan2(2*xy,xx-yy),c=cos(a),s=sin(a),R=[[1e9,-1e9],[1e9,-1e9],[1e9,-1e9]];for(let i=v;i<e;i++)[P[i*3]*c+P[i*3+2]*s,P[i*3+2]*c-P[i*3]*s,P[i*3+1]].forEach((u,j)=>{R[j]=[min(R[j][0],u),max(R[j][1],u)]});return [a,...R.map(([p,q])=>q-p)]}
// Straight timber from p to q, w wide and h high.
function beam(k,p,q,w,h){const d=[0,1,2].map(i=>q[i]-p[i]),l=hypot(...d),m=hypot(d[0],d[1]),s=m>1e-4?[-d[1]/m,d[0]/m,0]:[1,0,0],u=[(d[1]*s[2]-d[2]*s[1])/l,(d[2]*s[0]-d[0]*s[2])/l,(d[0]*s[1]-d[1]*s[0])/l],C=[[-1,-1],[1,-1],[1,1],[-1,1]],at=o=>C.map(([a,b])=>[0,1,2].map(i=>o[i]+s[i]*a*w/2+u[i]*b*h/2)),A=at(p),B=at(q)
 k.one(()=>{for(let i=0;i<4;i++){const j=(i+1)%4,v=i&1?h:w;k.face([A[i],A[j],B[j],B[i]],{uv:[[0,0],[0,v],[l,v],[l,0]]})}k.face(A.slice().reverse());k.face(B)})}
// Colour of a wall, darkened by f and overgrown with a dull green-black bloom to the share g.
const soiled=(c,f,g)=>{const a=shade(c,f),b=shade('#6c6d55',f);return a.map((v,i)=>mix(v,b[i],sat(g)))}
// Broken faces round a lump of masonry, from its outline O on the outer side (against the clock) to the same outline I on the inner side.
// They bulge into the neighbours, which nobody sees while the wall stands; an edge that is flat(i) stays an even ledge.
const RUBBLE=['#7d7362','#6b604f','#8b8271','#5c5142','#756a57']
function ragged(k,O,I,seed,flat=()=>false,amp=.1){
 const n=O.length,r=rng(seed),c=[0,1,2].map(a=>O.reduce((s,p,i)=>s+p[a]+I[i][a],0)/2/n),tone=()=>shade(RUBBLE[floor(r()*RUBBLE.length)],.72+r()*.45),M=O.map((p,i)=>{const t=r.range(.32,.68),q=[0,1,2].map(a=>mix(p[a],I[i][a],t)),d=[0,1,2].map(a=>q[a]-mix(c[a],q[a],a<2?.35:0)),l=hypot(...d)||1,w=flat(i)||flat((i+n-1)%n)?0:(r()-.42)*2*amp;return q.map((v,a)=>v+d[a]/l*w)}),TO=O.map(tone),TM=O.map(tone),TI=O.map(tone)
 for(let i=0;i<n;i++){const j=(i+1)%n;if(flat(i)){k.use('stucco',GREY,()=>k.face([I[i],I[j],O[j],O[i]]));continue}k.use('gravel',RUBBLE[0],()=>{k.face([I[i],I[j],M[j],M[i]]);stain(k,[TI[i],TI[j],TM[j],TM[i]]);k.face([M[i],M[j],O[j],O[i]]);stain(k,[TM[i],TM[j],TO[j],TO[i]])})}
}
// Where the render has come off: a hole in the face of one block. E is the block's outline of twelve points, C a point in it, q the number of the patch. A pale lip of lime
// runs round it where the coat broke, then comes its section, three centimetres, and in the hole stand the small stones of the wall, dampest at the foot.
// Two or three hair cracks run out of it, as far as the block goes, because the slide may carry the block away.
function loss(k,E,C,q,{colour,col,swell,lean,own}){
 const n=36,R=.09+.3*h2(q,3.1)**1.4,low=.6+.45*h2(q,5.3),turn=(h2(q,8.7)-.5)*1.1,T=[],next=i=>(i+1)%n,put=(F,o)=>{k.face(F,o);T.push([F[0],F[1],F[2]]);if(F[3])T.push([F[0],F[2],F[3]])}
 const ray=Array.from({length:n},(_,i)=>{const a=E[floor(i/3)],b=E[floor(i/3+1)%12],x=mix(a[0],b[0],i%3/3)-C[0],z=mix(a[2],b[2],i%3/3)-C[2],l=hypot(x,z),t=atan2(z,x)-turn;return [x/l,z/l,l,R*lobes(q,t,i)/hypot(cos(t),sin(t)/low)]}),fit=min(1,...ray.map(([,,l,d])=>.84*l/d));for(const v of ray)v[3]*=fit
 const ring=(f,y)=>ray.map(([x,z,,d],i)=>{const e=f(d,i),X=C[0]+x*e,Z=C[2]+z*e;return [X,y(i)-swell(X,Z),Z]}),lip=i=>.008+.02*vn(i*.55,q),O=ring(d=>d,()=>0),P=ring((d,i)=>d-min(.3*d,lip(i)),()=>.006),B=ring((d,i)=>d-min(.33*d,lip(i)+.004),i=>.024+.01*vn(i*.8,q+4)),mid=[C[0],C[1]+.034,C[2]]
 k.use('stucco',colour,()=>{const N=F=>({normals:F.map(lean),uv:own(F)}),pale=q=>{const w=col(q),l=shade('#ddd5c4',.98);return w.map((v,i)=>mix(v,l[i],.5))}
  for(let e=0;e<12;e++){const a=E[e],b=E[(e+1)%12],o=j=>O[(3*e+j)%n];for(const F of [[a,o(1),o(0)],[a,b,o(2),o(1)],[b,o(3),o(2)]]){put(F,N(F));stain(k,F.map(col))}}
  for(let i=0;i<n;i++){const j=next(i),F=[O[i],O[j],P[j],P[i]],L=F.map((p,m)=>{const [x,z]=ray[m&1?j:m<2?i:m===2?j:i],l=lean(p),h=hypot(l[0]-.5*x,l[1],l[2]-.5*z);return [(l[0]-.5*x)/h,l[1]/h,(l[2]-.5*z)/h]});k.face(F,{normals:L});stain(k,F.map(pale));const s=col(P[i]).map(v=>v*.86);k.face([P[i],P[j],B[j],B[i]]);stain(k,[s,s,s,s])}})
 const wet=([,,z])=>1-.36*sat((C[2]-z)/R*.8+.25),stone=p=>soiled('#a19783',(.86+.24*vn(p[0]*5.1+q,p[2]*4.3))*wet(p),.12+.3*(1-wet(p))),uv=([x,,z])=>[2*x+.13*vn(x*4+q,z*4),2.1*z+.1*vn(x*3.4,z*4.4+q)]
 k.use('granite',colour,()=>{for(let i=0;i<n;i++){const F=[mid,B[i],B[next(i)]];k.face(F,{uv:F.map(uv)});stain(k,F.map(stone))}})
 const on=(x,z)=>{for(const [a,b,c] of T){const e=b[0]-a[0],f=b[2]-a[2],g=c[0]-a[0],h=c[2]-a[2],d=e*h-g*f,u=((x-a[0])*h-g*(z-a[2]))/d,v=(e*(z-a[2])-(x-a[0])*f)/d;if(u>-.02&&v>-.02&&u+v<1.02)return a[1]+(b[1]-a[1])*u+(c[1]-a[1])*v}}
 k.use('flat','#857b6a',()=>{for(let c=0,i0=floor(h2(q,2.2)*n);c<2+(h2(q,6.1)>.5);c++){const i=(i0+c*13+floor(5*h2(q+c,4.4)))%n,[dx,dz,l,d]=ray[i],m=round((.9*l-d)/.055);let a=atan2(dz,dx),p=O[i];for(let s=0;s<m;s++){a+=(h2(q+s*3.3,c)-.5)*1.1;const x=p[0]+cos(a)*.055,z=p[2]+sin(a)*.055,y=on(x,z);if(y===undefined)break;const e=[x,y,z],w=s=>.003*(1-.75*s/m),A=w(s),D=w(s+1),X=-sin(a),Z=cos(a),v=(t,h)=>[t[0]+X*h,t[1]-.006,t[2]+Z*h];k.face([v(p,-A),v(e,-D),v(e,D),v(p,A)]);p=e}}})
}
// Retaining wall of blocks with wandering edges: one rendered and stained face while it stands, here and there with a patch where the
// render has come off (x0: where it begins, if it carries on another one). Its back is bare rubble, which the earth hides. Where the slide goes over it the blocks break out as rough lumps.
function rampart(k,L,foot,top,{deep=.62,w=.86,h=.78,seed=1,colour=PLASTER,line=top,x0=0}={}){
 const r=rng(seed),n=max(1,round(L/w)),H=max(...Array.from({length:9},(_,i)=>top(L*i/8)-foot(L*i/8))),m=max(1,round(H/h)),big=k.detail<.6?1:3
 const J=Array.from({length:n+1},(_,i)=>Array.from({length:m+1},(_,j)=>{const x=L*i/n+(i&&i<n?(r()-.5)*.44:0);return [x,mix(foot(x)-.35,top(x),j/m)+(j&&j<m?(r()-.5)*.38:0)]}))
 const col=([a,,z])=>{const x=a+x0,t=line(a)-z,f=z-foot(a),v=vn(x*3.7+seed,z*.2),u=vn(x*1.3+seed*3,z*.12)*.6+vn(x*4.6+seed,z*.1)*.4,run=sat(u*4.2-2.1)*sat(1-t/(1.2+3.4*vn(x*2.1,seed)));return soiled(colour,(.86+.2*vn(x*.7+seed,z*.55)+.1*vn(x*2.6,z*2.2+seed))*(1-.2*sat(1-t/.9)*(.4+v))*(1-.22*sat(1-f/.7))*(1-.3*run),.55*run+.45*sat(1-f/1.4)*sat(.2+1.1*vn(x*1.9,f*1.6+seed)))}
 const own=F=>x0?F.map(p=>[p[0]+x0,p[2]]):undefined // its clouds and streaks run on as well
 const swell=(x,z)=>.052*(vn((x+x0)*1.6+seed,z*1.9)-.62)+.03*(vn((x+x0)*3.9,z*3.6+seed)-.5),lean=([x,,z])=>{const a=(swell(x+.05,z)-swell(x-.05,z))*10,b=(swell(x,z+.05)-swell(x,z-.05))*10,l=hypot(a,b,1);return [-a/l,-1/l,-b/l]}
 for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=J[i][j],b=J[i+1][j],c=J[i+1][j+1],d=J[i][j+1],V=([x,,z],y)=>[x,y,z],mx=(a[0]+c[0])/2,mz=(a[1]+c[1])/2
  // corner p,q of the block's grid; off the outline of the wall it wanders, and the neighbour finds it at the same place. The old render swells and sinks a little
  const at=(p,q)=>{const u=p/big,v=q/big,x=mix(mix(a[0],b[0],u),mix(d[0],c[0],u),v),z=mix(mix(a[1],b[1],u),mix(d[1],c[1],u),v),e=j*big+q>0&&j*big+q<m*big&&i*big+p>0&&i*big+p<n*big?.2:0;const X=x+e*(vn(x*3.3+seed,z*3.7)-.5),Z=z+e*(vn(x*3.1,z*3.4+seed*5)-.5);return [X,e?-swell(X,Z):0,Z]}
  const [wx,wy]=k.at(mx,0,mz),[off,s]=beside(wx,wy),lies=mz-surf(wx,wy),loose=s>140&&abs(off)<flowAt(s)[0]*1.35+.6&&lies>-1.35,goes=loose&&lies>-.6 // blocks beside a gap the slide tears, and those it takes
  const bare=big>1&&j<m-1&&mz>foot(mx)&&h2(i*7.1+seed+x0,j*3.3)<.09
  k.piece({style:'grow'},()=>{const Q=big>1?[[0,0],[1,0],[2,0],[3,0],[3,1],[3,2],[3,3],[2,3],[1,3],[0,3],[0,2],[0,1]]:[[0,0],[1,0],[1,1],[0,1]],O=(loose||big<2?Q:Q.filter((_,e)=>e%3===0)).map(q=>at(...q)),N=O.length
   k.use('stucco',colour,()=>{if(!bare)for(let p=0;p<big;p++)for(let q=0;q<big;q++){const F=[at(p,q),at(p+1,q),at(p+1,q+1),at(p,q+1)];k.face(F,big>1?{normals:F.map(lean),uv:own(F)}:{uv:own(F)});stain(k,F.map(col))}})
   if(bare){const o=e=>1.5+.7*(h2(i*3.3+seed,j*5.7+e)-.5);loss(k,Q.map(q=>at(...q)),at(o(0),o(9)),i*7.1+j*3.3+seed,{colour,col,swell,lean,own})}
   if(!goes)k.use('stucco',GREY,()=>k.face([V(at(big,0),deep),V(at(0,0),deep),V(at(0,big),deep),V(at(big,big),deep)]))
   const I=O.map((q,e)=>V(q,goes&&!(j===m-1&&e>5&&e<10)?deep*(.8+.4*vn(q[0]*2.7,q[2]*2.3+seed)):deep));if(loose)ragged(k,O,I,seed*999+i*37+j,e=>j===m-1&&(N>4?e>5&&e<9:e===2));else k.use('stucco',GREY,()=>{for(let e=0;e<N;e++){const f=(e+1)%N;k.face([I[e],I[f],V(O[f],.06),V(O[e],.06)])}})
   if(goes){const hub=[mx,deep+.03+.12*r(),mz],t=()=>shade(RUBBLE[floor(r()*RUBBLE.length)],.7+r()*.5);k.use('gravel',RUBBLE[0],()=>{for(let e=0;e<N;e++){k.face([hub,I[(e+1)%N],I[e]]);stain(k,[t(),t(),t()])}})}})}
}
// Narrow tea table of the pleasure garden, or the same as a seat: two planks on bent iron legs with splayed feet.
function teaTable(k,x,y,z,deg,h,L=1.85){k.piece({pivot:[x,y,z]},()=>k.frame(x,y,z,deg,()=>{const w=h>.6?.25:.15
 k.use('timber',WOOD,()=>{for(const s of [0,1])k.box(-L/2,s*w-w+.005,h-.042,L/2,s*w-.005,h,'');for(const s of [-1,1])k.box(s*(L/2-.3)-.035,-w+.02,h-.075,s*(L/2-.3)+.035,w-.02,h-.042,'t')})
 k.use('iron','#3a332b',()=>{for(const s of [-1,1])for(const e of [-1,1]){const a=s*(L/2-.3);k.tube([[a,e*w*.8,h-.07],[a,e*.05,h*.74],[a,-e*.025,h*.5],[a,e*.05,h*.24],[a,e*(w+.06),.03],[a,e*(w+.13),.012]],.015,5)}for(const s of [-1,1])k.tube([[s*(L/2-.3),0,h*.5],[s*.12,0,h-.05]],.009,4)})}))}
// Piece of the street wall's core between two x, from za,zb up to ta,tb; its inner side is rendered.
function coreBlock(k,xa,xb,za,zb,ta,tb,front=true){
 const p=(x,o,z)=>[x,lineY(x)+o,z],A=.03,B=.62;k.piece({style:'grow'},()=>{k.use('stucco','#5b5345',()=>{if(front)k.face([p(xa,A,za),p(xb,A,zb),p(xb,A,tb),p(xa,A,ta)])});k.use('stucco',GREY,()=>{k.face([p(xb,B,zb),p(xa,B,za),p(xa,B,ta),p(xb,B,tb)]);stain(k,[damp(xb,zb),damp(xa,za),damp(xa,ta),damp(xb,tb)])})
  k.use('gravel','#6f6557',()=>{k.face([p(xa,A,ta),p(xb,A,tb),p(xb,B,tb),p(xa,B,ta)]);k.face([p(xa,B,za),p(xb,B,zb),p(xb,A,zb),p(xa,A,za)]);k.face([p(xa,B,za),p(xa,A,za),p(xa,A,ta),p(xa,B,ta)]);k.face([p(xb,A,zb),p(xb,B,zb),p(xb,B,tb),p(xb,A,tb)])})})
}
const CELL=[1.1,.82,2.2],cellOf=(x,z)=>{const j=floor((z-CELL[2])/CELL[1]);return [floor((x-HOLE[0])/CELL[0]+(j&1)*.5),j]} // lumps in which the street wall breaks
const single=(x,z)=>h2(round(x*20)*.37,round(z*20)*.53)<.3 // these stones come loose from their lump
function brokenWall(k){
 laid(k,(x,z)=>z>=broken(x),{loose:single})
 // joints between the lumps: knots on every line, jumping up and down, and one in the middle of every upright joint
 const cuts=j=>[HOLE[0],...Array.from({length:14},(_,i)=>HOLE[0]+(i-(j&1)*.5)*CELL[0]).filter(x=>x>HOLE[0]+.2&&x<HOLE[1]-.2),HOLE[1]],knots=j=>[...cuts(j-1),...cuts(j),...BREAK.map(p=>p[0])].sort((a,b)=>a-b).filter((x,i,A)=>!i||x-A[i-1]>.001)
 const bed=(x,j)=>max(broken(x),min(wallTop(x),CELL[2]+j*CELL[1]+(j?(vn(x*2.3+j*3.1,j*2.7)-.5)*.42:0))),p=(o,[x,z])=>[x,lineY(x)+o,z]
 for(let j=0;CELL[2]+j*CELL[1]<7.7;j++){const X=cuts(j),lo=knots(j),hi=knots(j+1),mid=x=>{const a=bed(x,j),b=bed(x,j+1);return b-a<.3?[]:[[x+(x>HOLE[0]&&x<HOLE[1]&&a>broken(x-.25)+.1?(vn(x*3+j*5.7,j*1.9)-.5)*.42:0),(a+b)/2]]}
  for(let i=0;i<X.length-1;i++){const a=X[i],b=X[i+1],on=x=>x>a-.001&&x<b+.001,U=lo.filter(on).map(x=>[x,bed(x,j)]),V=hi.filter(on).map(x=>[x,bed(x,j+1)]);if(max(...V.map(q=>q[1]-bed(q[0],j)))<.05)continue
   const Q=[...U,...mid(b),...V.reverse(),...mid(a).reverse()],n=Q.length,c=[0,1].map(q=>Q.reduce((s,v)=>s+v[q],0)/n);const bare=k.detail>.6&&c[1]<ground(c[0],lineY(c[0])+1.1,0)-.8&&h2(i*3.1+j,j*1.7+i)<.7?.4+.35*h2(j*2.3,i*1.9):0,w=q=>c.map((v,a)=>mix(v,q[a],bare*(.75+.5*h2(q[0]*7,q[1]*5))))
   // where the earth hides it the render of the inner side has come off in places
   k.piece({style:'grow',pivot:p(.3,c)},()=>{for(let i=0;i<n;i++){const u=Q[i],v=Q[(i+1)%n],a=bare?w(u):c,b=bare?w(v):c;if(bare)k.use('gravel',RUBBLE[2],()=>k.face([p(.612,c),p(.612,b),p(.612,a)]));k.use('stucco',GREY,()=>{k.face(bare?[p(.62,a),p(.62,b),p(.62,v),p(.62,u)]:[p(.62,c),p(.62,v),p(.62,u)]);stain(k,(bare?[a,b,v,u]:[c,v,u]).map(q=>damp(...q)))});k.use('granite',RUBBLE[1],()=>k.face([p(.03,c),p(.03,u),p(.03,v)]))}
    ragged(k,Q.map(q=>p(.03,q)),Q.map(q=>p(.62,q)),700+j*40+i,e=>abs(Q[e][1]-wallTop(Q[e][0]))<.004&&abs(Q[(e+1)%n][1]-wallTop(Q[(e+1)%n][0]))<.004,.1)})}}
}
// Hawkers' stall along the kerb before the garden wall, narrow enough to leave the footway free: bamboo, matting, a plank counter with tea things.
const STALL=17.75,KERBSIDE=1.36 // metres from the wall to its back
function stall(k,x0){
 const y0=lineY(x0)-KERBSIDE,z0=lv(x0,y0-.3),r=rng(14);k.frame(x0,y0,z0,atan2(lineY(x0+1)-lineY(x0-1),2)*DEG,()=>{const pole=(p,q,s=.03)=>k.piece({},()=>k.use('bamboo',shade('#93876a',.8+r()*.4),()=>{const m=[0,1,2].map(i=>(p[i]+q[i])/2+(r()-.5)*.05);k.tube([p,m,q],s,7)}))
  for(const x of [-1.55,0,1.5]){pole([x,-.92,-.3],[x+.05,-.94,2.15],.036);pole([x-.05,-.1,-.05],[x,-.08,2.46],.036);pole([x-.1,.07,2.45],[x-.06,-.99,2.08],.026)}pole([-1.75,-.94,2.1],[1.75,-.96,2.08]);pole([-1.75,-.08,2.4],[1.7,-.08,2.42]);pole([-1.7,-.98,2.09],[1.7,-1,2.07],.024);pole([-1.55,-.92,.95],[-1.55,-.1,1])
  // mats: woven, sagging between the poles
  for(const [a,b,t] of [[-1.72,.06,'#8c8062'],[-.02,1.74,'#7f7458']]){const M=4,N=4,P=(i,j)=>{const x=mix(a,b,i/M),q=j/N;return [x,mix(.1,-1.04,q),mix(2.53,2.12,q)-.05*sin(i/M*PI)*sin(q*PI)+.02*sin(x*7+q*5)]};k.piece({},()=>k.use('bamboo',t,()=>{for(let i=0;i<M;i++)for(let j=0;j<N;j++){const Q=[P(i,j+1),P(i+1,j+1),P(i+1,j),P(i,j)];k.face(Q);k.face(Q.map(([x,y,z])=>[x,y,z-.012]).reverse())}}))}
  k.piece({},()=>k.use('bamboo','#766b51',()=>{for(const s of [0,1]){const Q=[[-1.6,-.06,.85],[-1.6,-.9,.8],[-1.58,-.9,2.06],[-1.58,-.06,2.34]].map(([x,y,z])=>[x+s*.015,y,z]);k.face(s?Q.slice().reverse():Q)}}))
  // counter on trestles, bowls, teapot, jars and a clay stove with its kettle
  for(const x of [-1.15,.35])k.piece({},()=>k.use('timber',WOOD,()=>{for(const s of [-1,1])beam(k,[x,-.42+s*.2,s<0?-.15:0],[x,-.42+s*.09,.76],.05,.05);k.box(x-.03,-.68,.72,x+.03,-.16,.77,'')}));for(const [y,c] of [[-.55,'#85745a'],[-.3,'#79684f']])k.piece({},()=>k.use('timber',c,()=>k.box(-1.4,y-.12,.77,.6,y+.12,.8,'')))
  for(const [x,y] of [[-1.2,-.53],[-1,-.56],[-.82,-.51],[-1.12,-.34],[-.9,-.32],[-.2,-.54],[-.02,-.52]])k.piece({},()=>k.use('walltile','#d6d6ca',()=>k.lathe([[.025,0],[.028,.012],[.055,.05],[.06,.062],[.052,.06],[.02,.02],[0,.018]],x,y,.8,9)))
  k.piece({},()=>k.use('rooftile','#5a4033',()=>{k.lathe([[.06,0],[.1,.05],[.105,.1],[.07,.15],[.03,.165],[.018,.19],[0,.2]],-.52,-.38,.8,11);k.tube([[-.44,-.38,.88],[-.36,-.38,.91],[-.32,-.38,.97]],.014,5);k.tube([[-.6,-.38,.93],[-.67,-.38,.9],[-.65,-.38,.84]],.01,4)}))
  for(const [x,h,c] of [[.2,.24,'#43574b'],[.38,.19,'#6b4a36'],[.5,.22,'#43574b']])k.piece({},()=>k.use('rooftile',c,()=>k.lathe([[.05,0],[.08,h*.3],[.08,h*.65],[.045,h*.85],[.05,h],[0,h]],x,-.3,.8,10)))
  k.piece({},()=>{k.use('rooftile','#8b5b43',()=>k.lathe([[.17,0],[.2,.12],[.21,.4],[.17,.42],[.15,.36],[0,.35]],1.62,-.35,0,12));k.use('iron','#25231f',()=>{k.lathe([[.09,0],[.14,.05],[.13,.14],[.05,.18],[.02,.2],[0,.21]],1.62,-.35,.42,11);k.tube([[1.75,-.35,.5],[1.84,-.35,.55],[1.87,-.35,.6]],.014,5);k.tube([[1.52,-.35,.58],[1.54,-.35,.7],[1.7,-.35,.7],[1.72,-.35,.58]],.008,4)})})
  for(const [x,y,s] of [[-.6,-.32,.3],[2.12,-.27,.25],[2.7,-.3,.22]])k.piece({},()=>k.use('bamboo','#8a7b58',()=>k.lathe([[s*.62,0],[s*.82,s*.35],[s,s*.95],[s*.94,s*.95],[s*.74,s*.4],[0,s*.38]],x,y,0,13)))
  for(const [x,y] of [[-1.86,-.36],[3.3,-.3]])k.piece({},()=>k.use('timber','#6f5f48',()=>{k.box(x-.17,y-.12,.3,x+.17,y+.12,.335,'');for(const a of [-1,1])for(const b of [-1,1])beam(k,[x+a*.15,y+b*.1,0],[x+a*.12,y+b*.08,.3],.03,.03)}))
  // oranges and pomelos in the baskets, bananas and a paper lantern under the mat, a towel, price slips, buckets with their carrying pole
  const fruit=(x,y,z,q,c)=>k.use('plastic',c,()=>k.lathe([[0,-q],[q*.8,-q*.55],[q,.1*q],[q*.7,q*.7],[0,q*.95]],x,y,z+q,6)),many=(x,y,z,R,n,q,cs)=>k.piece({},()=>{for(let i=0;i<n;i++){const a=i*2.4,d=R*Math.sqrt(i/n);fruit(x+cos(a)*d,y+sin(a)*d,z+.05*(1-i/n)*(i<n/2?1.6:1),q*r.range(.9,1.1),cs[i%cs.length])}})
  k.fine(()=>{many(-.6,-.32,.2,.2,11,.045,['#c9792b','#d08a35','#bf6f28']);many(2.12,-.27,.17,.17,6,.062,['#b5a34a','#a99c45']);many(2.7,-.3,.15,.15,8,.043,['#c9792b','#c4812f'])},.5)
  k.fine(()=>{for(const [x,n] of [[.25,9],[.62,7]])k.piece({},()=>{k.use('timber','#5b5a35',()=>k.tube([[x,-.95,2.09],[x,-.95,1.74]],.007,4));k.use('plastic','#b9a040',()=>{for(let i=0;i<n;i++){const a=i*2.4,z=1.78-.035*floor(i/3),q=[cos(a),sin(a)];k.tube([[x,-.95,z],[x+q[0]*.05,-.95+q[1]*.05,z-.02],[x+q[0]*.075,-.95+q[1]*.075,z+.05],[x+q[0]*.07,-.95+q[1]*.07,z+.11]],.014,5)}})})
   k.piece({},()=>{k.use('cloth','#b9543c',()=>k.lathe([[.05,0],[.105,.05],[.125,.13],[.105,.21],[.05,.26]],1.2,-.99,1.68,10));k.use('timber','#3a2c22',()=>{for(const z of [1.665,1.935])k.cylinder(1.2,-.99,z,z+.02,.054,.054,10);k.tube([[1.2,-.99,1.94],[1.2,-.99,2.08]],.005,4)})})
   for(const [x,z,c] of [[-.32,1.96,'#c2b597'],[-.12,1.93,'#b96a55'],[.95,1.95,'#c2b597']])k.piece({},()=>k.use('cloth',c,()=>{for(const s of [0,1]){const Q=[[x,-1.01-s*.004,z-.32],[x+.09,-1.015-s*.004,z-.31],[x+.09,-1.01-s*.004,z+.13],[x,-1.005-s*.004,z+.14]];k.face(s?Q:Q.slice().reverse())}}))
   k.piece({},()=>k.use('cloth','#a7a598',()=>{for(const s of [0,1]){const Q=[[-1.52,-.7,.62],[-1.52,-.38,.6],[-1.55,-.38,1],[-1.55,-.7,.975]].map(([x,y,z])=>[x-s*.012,y,z]);k.face(s?Q.slice().reverse():Q)}}))},.5)
  for(const x of [-2.15,-1.92])k.piece({},()=>{const y=x<-2?-.42:-.05;k.use('timber','#7a6750',()=>k.lathe([[.12,0],[.15,.27],[.14,.27],[.115,.03],[0,.03]],x,y,0,11));k.use('iron','#4a463e',()=>{for(const z of [.06,.2])k.cylinder(x,y,z,z+.018,.137+z*.06,.139+z*.06,11,{caps:false});k.tube([[x-.14,y,.26],[x-.1,y,.44],[x+.1,y,.44],[x+.14,y,.26]],.006,4)});k.use('flat','#46524f',()=>k.lathe([[.138,.2],[0,.201]],x,y,0,11))})
  k.piece({},()=>k.use('bamboo','#a08f66',()=>k.tube([[-1.76,.02,.02],[-1.72,-.05,.9],[-1.66,-.06,1.75]],.022,6)))
  k.piece({},()=>k.use('cloth','#8e3b2d',()=>{for(const s of [0,1]){const Q=[[-.95,-1.03,1.52],[-.55,-1.03,1.5],[-.55,-1,2.08],[-.95,-1,2.08]].map(([x,y,z])=>[x,y+s*.006,z]);k.face(s?Q.slice().reverse():Q)}}))
 })
}
// Steps of split granite between two places of the way up, with rough stones at both sides.
function flight(k,A,B,wide,seed){const r=rng(seed),L=hypot(B[0]-A[0],B[1]-A[1]),n=max(2,round((B[2]-A[2])/.165)),g=L/n,u=(B[2]-A[2])/n
 k.frame(A[0],A[1],A[2],atan2(B[1]-A[1],B[0]-A[0])*DEG,()=>{for(let i=0;i<n;i++){const c=r.range(-.35,.35);for(const [a,b] of [[-wide,c],[c,wide]])k.piece({},()=>worn(k,(u,v,z)=>[v,u,z],a+.004,b-.004,(i+1)*g+.05,i*g-.02,i*u-.12,(i+1)*u+.01-r()*.008,r,u=>.03*(1-smooth(.1,.8,abs(u-.08*sin(i))))))}
  for(const s of [-1,1])for(let x=-.1;x<L+.1;){const l=r.range(.42,.7),z=x/L*(B[2]-A[2]);k.piece({},()=>dressed(k,x,s*(wide+.17)-.15,z-.4,x+l-.015,s*(wide+.17)+.15,z+.24+r()*.05,r,{}));x+=l}})}
async function edge1922({engine,Kit,detail}){
 const k=new Kit({name:'terrace edge 1922',seed:31,detail,plain:true}),r=rng(31),zones=[],zone=(mode,fn)=>{const a=k.solid.n;fn();zones.push([a,k.solid.n,mode])},white=fn=>k.use('limewash',WHITE,fn),plinth=(L,g)=>k.use('stucco','#8f8674',()=>{const n=max(1,round(L/1.9));for(let i=0;i<n;i++){const a=L*i/n,b=L*(i+1)/n;k.piece({},()=>ribbon(k,[[a,0,g(a)],[b,0,g(b)]],[[0,-.35],[.15,-.35],[.15,.26],[.02,.36],[0,.36],[0,-.35]]))}})
 const beyond=(a,b,d)=>{const u=unit(a,b),L=hypot(b[0]-a[0],b[1]-a[1]);return x=>ground(mix(a[0],b[0],x/L)+u[1]*d,mix(a[1],b[1],x/L)-u[0]*d,0)} // ground d metres outside a wall
 const pots=(L,z,seed,o=.1,far=2.6)=>{const q=rng(seed);for(let x=.8;x<L-.5;x+=q.range(.45*far,far))if(q()<.75){const s=q.range(.62,.95),X=x;k.piece({},()=>pot(k,X,o,z(X)+.98,s,floor(q()*5)));POTS.push([...k.at(X,o,z(X)+.98+.24*s),s])}}
 zone('edge',()=>{
  // from the street corner to the landing: the parapet climbs with the lawn behind it
  k.side(...EDGE_A[0],...EDGE_A[1],0,L=>{const g=beyond(...EDGE_A,.85),g1=beyond(...EDGE_A,-.8),z=x=>max(copeA(x)-.98,g1(x)+.03),P=[...PA.slice(0,5),L];rampart(k,L+.45,g,z,{seed:3});plinth(L+.42,g) // its end is let into the landing
   for(let i=0;i<P.length-1;i++){const a=P[i]+.18,b=P[i+1]-(i===4?-.12:.18);white(()=>{k.frame(a,0,0,0,()=>ovals(k,b-a,z(a),z(b),{niche:.25}));if(i)k.piece({},()=>post(k,P[i],.1,z(P[i])-.08,1.22,.36))});if(i)k.use('stucco','#a0967f',()=>{for(let q=g(P[i])-.3;q<z(P[i])-.2;q+=1.3)k.piece({},()=>k.box(P[i]-.21,-.055,q,P[i]+.21,.02,min(z(P[i])-.1,q+1.3),''));k.piece({},()=>{const t=z(P[i])-.335;k.box(P[i]-.25,-.095,t-.17,P[i]+.25,.02,t-.11,'');k.box(P[i]-.28,-.125,t-.11,P[i]+.28,.02,t,'')});k.piece({},()=>{const q=min(g(P[i]-.3),g(P[i]+.3));k.box(P[i]-.27,-.2,q-.3,P[i]+.27,.02,g(P[i])+.46,'');k.box(P[i]-.24,-.13,g(P[i])+.46,P[i]+.24,.02,g(P[i])+.53,'')})})
    if(i===2||i===4)k.piece({},()=>white(()=>bowl(k,P[i],.1,z(P[i])+1.12,.8)))}
   k.frame(5.3,0,0,0,()=>pots(L-6,x=>z(x+5.3),5));})
  // corner to the street: a thick quoin with a bowl
  k.frame(21.3,-54.02,0,0,()=>{const zs=footOf(21.4)-.3,n=18,q=(8.42-zs)/n;for(let i=0;i<n;i++)k.piece({},()=>dressed(k,-.42-(i&1)*.13,-.36,zs+i*q+.004,.42,.44+(i&1?0:.13),zs+(i+1)*q-.004,r,{skip:''}));k.piece({},()=>white(()=>post(k,0,.02,8.4,.42,.66)));k.piece({},()=>white(()=>bowl(k,0,.02,8.82,1)))})
  // uphill from the landing it runs level, close set with flower pots; piers at the places measured on the postcard
  for(let i=0;i<2;i++){const [a,b]=EDGE_B[i];k.side(...a,...b,0,L=>{const g0=beyond(a,b,.85),g1=beyond(a,b,-.7),g=i?g0:x=>x<LEN-LAND?min(g0(x),court(...a)):g0(x),z=x=>max(ZT,g1(x))+.04,P=i?[0,L*.55,L]:[0,4.94,9.11,13.22,17.3,L],n=P.length-1;rampart(k,L,g,z,{seed:7+i});if(i)plinth(L,g)
   white(()=>{for(let j=0;j<n;j++){const s=P[j]+(i||j?.18:.24),e=P[j+1]-.18;k.frame(s,0,0,0,()=>ovals(k,e-s,z(s),z(e),{niche:.25}));k.piece({},()=>post(k,P[j+1],.1,z(P[j+1])-.08,1.22,.36));if(j===n-1||!i&&j===2)k.piece({},()=>bowl(k,P[j+1],.1,z(P[j+1])+1.12,.8))}})
   k.frame(.5,0,0,0,()=>pots(L-1,z,11+i,.1,1.7))})}
  // landing: slabs on a solid block, a parapet towards the street and one along the outer face
  onStair(k,()=>{for(let i=0;i<3;i++)for(let j=0;j<3;j++){const x=i*LAND/3-.04,y=-WID+j*.8;k.piece({},()=>dressed(k,x+.004,y+.004,ZT-.13,x+LAND/3-.004+(i>1?.07:0),min(.36,y+.8)-.004,ZT+.012-r()*.004,r,{tones:['#a39a89','#ada492','#99907f'],skip:''}))}
   k.frame(-.08,-WID,0,0,()=>{const g=x=>court(...stairAt(x-.08,-WID-.6));rampart(k,LAND+.1,g,()=>ZT-.12,{deep:WID-.05,seed:13});plinth(LEN+.1,g)
    k.frame(LAND+.1,0,0,0,()=>rampart(k,NS*GO,x=>g(x+LAND),x=>max(slope(x+LAND)-UP-.02,g(x+LAND)-.2),{deep:WID-.12,seed:13,x0:LAND+.1,line:x=>ZT-.12+9*smooth(0,1.8,x)}))})})
 })
 // the stair itself: nothing of it was left standing
 await breathe();zone('stair',()=>{
  onStair(k,()=>{ // steps of two stones each; their ends show in the outer face as a stepped row under the parapet
   for(let i=1;i<NS;i++){const z=ZT-i*UP,x=LAND+(i-1)*GO,c=-WID*r.range(.36,.64);for(const [a,b] of [[-WID+.05,c],[c,-.01]])k.piece({},()=>worn(k,(u,v,z)=>[v,u,z],a+.004,b-.004,x-.03,x+GO,z-UP-.05,z-r()*.006,r,u=>.026*(1-smooth(.15,.95,abs(u+WID/2)))));k.piece({},()=>k.use('granite','#b4ab9a',()=>k.box(x+.004,-WID-.03,z-UP-.19,x+GO-.004,-WID+.06,z-UP+.03,'k')))}
   const Q=[LAND,LAND+NS*GO/3,LAND+NS*GO*2/3,LEN+.05],base=x=>slope(x)-UP
   k.frame(0,-WID,0,0,()=>{white(()=>{k.frame(.2,0,0,0,()=>ovals(k,LAND-.38,ZT,ZT,{len:1,niche:.25}))
     for(let i=0;i<3;i++){const s=Q[i]+.17,e=Q[i+1]-.17;k.frame(s,0,0,0,()=>ovals(k,e-s,base(s),base(e),{h:.98+UP,mid:.62,len:1.2,hole:(q,n)=>{const v=n-1-q,w=min(q,v);return w===1?[.045,.075]:w===2?[.06,.1]:q===n>>1?[.11,.14,1]:null}}))}
     Q.forEach((x,i)=>{k.piece({},()=>post(k,x,.1,base(x)-(i>2?.5:.1),.98+UP+.24+(i>2?.4:0),.36));if(i)k.piece({},()=>bowl(k,x,.1,base(x)+.98+UP+.14,i>2?.92:.72))})
     k.piece({},()=>post(k,-.06,.1,ZT-.1,1.24,.4));k.piece({},()=>bowl(k,-.06,.1,ZT+1.14,.9))})})
   // piers of the opening in the terrace edge: a bowl on the street side, the lantern on the other
   white(()=>{k.piece({},()=>post(k,-.12,.04,ZT,1.14,.42));k.piece({},()=>bowl(k,-.12,.04,ZT+1.14,.84));k.piece({},()=>post(k,LAND+.14,.04,ZT,1.12,.5))
    const a=[-.12,-.2],b=[-.06,-WID+.3];k.side(...b,...a,0,L=>ovals(k,L,ZT,ZT,{len:1}))})
   // iron handrail on the wall side
   k.piece({},()=>k.use('iron',IRON,()=>{const z=x=>slope(x)+.86;k.tube([[LAND+.35,-.02,z(LAND+.35)-.06],[LAND+.35,-.09,z(LAND+.35)],[LEN-.3,-.09,z(LEN-.3)],[LEN-.3,-.02,z(LEN-.3)-.06]],.021,7)}));for(let x=LAND+1.2;x<LEN-.4;x+=1.7)k.piece({},()=>k.use('iron',IRON,()=>k.tube([[x,.02,slope(x)+.72],[x,-.08,slope(x)+.76],[x,-.09,slope(x)+.85]],.011,5)))
  })
  // four-sided gas lantern on a slim post stands on the uphill pier; its panes are drawn with the lamps
  onStair(k,()=>k.piece({},()=>k.use('iron',IRON,()=>k.lathe([[.1,0],[.1,.03],[.045,.07],[.03,.13],[.026,.5],[.045,.53],[.03,.57],[.026,.62]],LAND+.14,.04,ZT+1.12,9))))
 })
 zone('keep',()=>{flight(k,WALK22[1],WALK22[2],.98,81);flight(k,WALK22[3],WALK22[4],.98,82)})
 zone('free',()=>{const T3=(x,y,deg)=>{const c=cos((deg+90)/DEG),s=sin((deg+90)/DEG);teaTable(k,x,y,court(x,y),deg,.73);for(const q of [-.66,.66])teaTable(k,x+c*q,y+s*q,court(x,y),deg+(q>0?3:-2),.44)}
  for(const [x,y,d] of [[16.3,-25,58],[18,-27.5,54],[19.6,-29.6,52],[21.3,-31.9,50],[19.4,-23.9,56],[21.1,-26.4,52],[25.6,-29.4,40],[27.6,-25.6,62]])T3(x,y,d)
  for(const [x,y,d] of [[13.1,-30.4,60],[14.3,-27.3,SDEG],[15.3,-24.9,SDEG]])teaTable(k,x,y,court(x,y),d,.44,1.9)
  for(const [x,y] of [[18.3,-32.6],[24.4,-21.6],[29.6,-29.2]]){caneTable(k,x,y,court(x,y));for(let i=0;i<4;i++){const a=(i*90+x*40)/DEG;caneChair(k,x+cos(a)*.95,y+sin(a)*.95,court(x,y),a*DEG+90)}}
  for(const [x,y,d] of [[29.8,-33.2,205],[31.4,-24.2,260],[26.2,-19.8,330],[22.8,-35.8,160]])bench(k,x,y,court(x,y),d)
 })
 await breathe();zone('wall',()=>brokenWall(k));zone('fall',()=>streetParapet(k,HOLE[0],HOLE[1],{first:false,skipLast:true}));zone('stall',()=>stall(k,STALL))
 await breathe();repairs(k,zone);await breathe();
 // ---- how every piece moves; what stands on a parapet goes a little beyond its broken edge
 const b=k.solid,n=b.n,A=new Float32Array(n*4),H=new Float32Array(n*4),G=new Float32Array(n*4),lumps=new Map()
 const thrown=(x,y,z,mode,size=0)=>{const [d,s]=beside(x,y),w=flowAt(s)[0],R=mode==='stall'?[1.2,3.2]:mode==='free'?[4,11]:[2.2,7.5],far=r.range(...R),[qx,qy,dx,dy]=along(FLOWP,FLOWS,min(FLOWL,s+far)),o=max(-w,min(w,d*(.95+.3*r())+(r()-.5)*1.4)),a=qx-dy*o,c=qy+dx*o,deep=surf(a,c)-lv(a,c),e=lv(a,c)+deep+(mode==='stall'?(size?-.1:-.7):size?size*r.range(-.5,.04):r.range(-.25,.12)),tx=a-x,ty=c-y;return [[tx,e-z,-ty,s-3],[(mode==='free'?r.range(3,8):mode==='stall'?r.range(.8,1.7):r.range(1.1,3.6)),atan2(-tx,-ty)+(r()-.5)*.7,dig(min(FLOWL,s+far)),r.range(3.5,7)+10*round(deep*20)]]}
 for(const [v0,v1,mode] of zones)for(let v=v0;v<v1;){const [px,py,pz]=b.piece.subarray(v*4,v*4+3),x=px,y=-pz;let e=v,lo=1e9,hi=-1e9,x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;while(e<v1&&b.piece[e*4]===px&&b.piece[e*4+1]===py&&b.piece[e*4+2]===pz){const h=b.pos[e*3+1],u=b.pos[e*3],w=b.pos[e*3+2];lo=min(lo,h);hi=max(hi,h);x0=min(x0,u);x1=max(x1,u);y0=min(y0,w);y1=max(y1,w);e++}
  const firm=mode==='edge'||mode==='stair'||mode==='fall',[dir,long,wide,high]=firm?measure(b,v,e):[0,x1-x0,y1-y0,hi-lo],size=min(high,long,wide)
  let P=[px,lo,pz],h=[0,0,0,-1],g=[0,0,.05+.7*(1-sat((hi-3)/8))+.2*h2(x,y),1]
  if(mode==='mend'||mode==='screen'){h=[0,0,0,mode==='mend'?-2:-3];g=[0,0,.03+.85*sat((lo-1)/8.5)+.1*h2(x,y),1]}
  else if(mode==='wall'&&single(x,py)&&hi-lo<.62){P=[px,py,pz];[h,g]=thrown(x,y,py,mode,size)}
  else if(mode==='wall'){const [i,j]=cellOf(x,py+.05),key=i+','+j;let q=lumps.get(key);if(!q){const cx=HOLE[0]+(i+.5-(j&1)*.5)*CELL[0],cz=CELL[2]+(j+.5)*CELL[1],cy=lineY(cx)+.3;q=[[cx,cz,-cy],...thrown(cx,cy,cz,mode,.6)];lumps.set(key,q)}[P,h,g]=q}
  else if(mode!=='keep'){const zc=(lo+hi)/2,[d,s]=beside(x,y),w=flowAt(s)[0];if(mode==='fall'||mode==='stall'||mode==='stair'||s>150&&abs(d)<w*(zc>max(lv(x-.64,y-.28),lv(x-.64,y+.28))+.93?1.2:.86+.24*h2(x*3,y*3+zc))&&(mode==='free'||zc>surf(x,y)-.5)){P=[px,zc,pz];[h,g]=thrown(x,y,zc,mode,mode==='stall'?+(max(hi-lo,x1-x0,y1-y0)>.5):firm?size:0) // bowls, jars and fruit of the stall end under the mud
   // Slabs and lengths of parapet end on their broad side, posts along the ground, none more than 23 degrees off; anything long rolls about its length
   const half=PI/2+(g[0]>2.4?PI:0),off=.8*(h2(x*3.7,y*2.9+zc*5.1)-.5),roll=()=>{g[1]=dir+(cos(g[1]-dir)<0?PI:0)};if(!firm);else if(high<.5*wide)g[0]=PI*round(g[0]/PI)+off;else if(wide<.5*min(long,high)){g[0]=half+off;roll()}else if(high>1.35*long)g[0]=half+off;else if(long>1.6*max(wide,high))roll()}}
  for(;v<e;v++){A.set(P,v*4);H.set(h,v*4);G.set(g,v*4)}}
 await breathe();const geo=k.solid.geometry(),set=(q,a)=>geo.setAttribute(q,new T.BufferAttribute(a,4));set('aPiece',A);set('aHit',H);set('aGo',G);geo.computeBoundingSphere();geo.boundingSphere.radius+=8
 const uRun=new T.Vector4(-1,0,0,0),uOut=new T.Vector4(),mat=engine.material({name:'terrace edge',attributes:FALL,vertex:FALLV,varyings:'in float vMud;',surface:SMEARED,uniforms:{uRun:U(uRun),uOut:U(uOut)}}),mesh=new T.Mesh(geo,mat.main);mesh.name='terrace edge 1922';engine.add(mesh,mat,{cast:true,probe:true})
 return {tris:geo.index.count/3,mesh,run(front,clear,down,mend,away){mesh.visible=down<1;uRun.set(front,clear,down,mend);uOut.x=away}}
}
const POTS=[] // where plants stand on the parapets
// What was put up after the slide: a timber stair to the terrace, a fence along its broken edge, a mat screen and a bamboo scaffold where
// the street wall is laid again.
function repairs(k,zone){
 const r=rng(52),pole=(p,q,s=.04)=>k.piece({},()=>k.use('bamboo',shade('#958a6c',.75+r()*.4),()=>k.tube([p,q],s,6)))
 zone('mend',()=>{const o=stairAt(LAND/2,.1),z1=ZT+.02;k.frame(...o,0,atan2(OUT[1],OUT[0])*DEG,()=>{const end=7.1,f=court(o[0]+OUT[0]*end,o[1]+OUT[1]*end),n=round((z1-f)/.185),u=(z1-f)/n,g=(end-.2)/n,Z=x=>z1-(x-.2)/g*u
   for(const y of [-.72,.72])for(let i=0;i<3;i++){const a=.1+(end-.1)*i/3,b=.1+(end-.1)*(i+1)/3;k.piece({},()=>k.use('timber',RAW,()=>beam(k,[a,y,Z(a)-.17],[b,y,Z(b)-.17],.06,.26)));if(i)for(const s of [-.14,.14])pole([a+.03,y+s,lv(...stairOut(o,a,y))-.2],[a+.03,y+s*.4,Z(a)-.05],.045)}
   for(let i=0;i<n;i++){const x=.2+i*g;k.piece({},()=>k.use('timber',shade(RAW,.85+r()*.3),()=>k.box(x,-.8,z1-(i+1)*u-.04+u,x+g+.04,.8,z1-(i+1)*u+u,'')))}
   for(const y of [-.8,.8]){for(let x=.3;x<end;x+=1.6)pole([x,y,Z(x)-.25],[x,y,Z(x)+.98]);for(const h of [.5,.94])pole([.2,y,Z(.2)+h],[end-.1,y,Z(end-.1)+h],.03)}})
  // posts and two rails inside the broken edge of the terrace
  const E=[...even([[19.6,-51.2],[11.1,-31.9]],2),...even([PIER2,[13.4,-21.4]],2)].map(([x,y],i,A)=>[x-.75,y+.1,lv(x-.8,y+.1)]);E.forEach((p,i)=>{pole([p[0],p[1],p[2]-.25],[p[0]+.02,p[1],p[2]+1.12],.042);const q=E[i+1];if(q&&hypot(q[0]-p[0],q[1]-p[1])<2.8)for(const h of [.52,1.02])pole([p[0],p[1],p[2]+h],[q[0],q[1],q[2]+h],.028)})})
 zone('screen',()=>{const X=[];for(let x=8.6;x<=22.4;x+=1.72)X.push(x);const at=(x,o)=>[x,lineY(min(21.5,x))-o],B=x=>lv(...at(x,.8))
  X.forEach((x,i)=>{for(const o of [.32,1.02])pole([...at(x,o),B(x)-.1],[...at(x+.05,o),8.9+(i&1)*.4],.042);for(const z of [3.4,5.2,7]){pole([...at(x,1.12),z],[...at(x,.2),z+.02],.032);if(i<X.length-1){for(const o of [.32,1.02])pole([...at(x-.1,o+.05),z+.06],[...at(X[i+1]+.1,o+.05),z+.07],.034);if((i+z*5|0)%3)k.piece({},()=>k.use('timber',shade(RAW,.8+r()*.3),()=>{const [a,b]=[at(x,.52),at(X[i+1],.52)];beam(k,[...a,z+.12],[...b,z+.12],.42,.04)}))}}
   if(i<X.length-1){const [a,b]=[at(x,1.1),at(X[i+1],1.1)],z=B(x);k.piece({},()=>k.use('bamboo',shade('#857a60',.8+r()*.35),()=>k.side(...a,...b,0,L=>{k.face([[.02,0,z+.08],[L-.02,0,z+.06],[L-.02,-.02,z+2.05],[.02,.01,z+2.1]]);k.face([[L-.02,.012,z+.06],[.02,.012,z+.08],[.02,.022,z+2.1],[L-.02,-.008,z+2.05]])})))}})})
}
const stairOut=(o,x,y)=>[o[0]+OUT[0]*x-OUT[1]*y,o[1]+OUT[1]*x+OUT[0]*y]
// ---------------------------------------------------------------- what was built again, 1926 to 1933
// The broken middle of the street wall in fresh stone, with a plain parapet.
function mended(k){
 k.auto=(x,y,z)=>.04+.78*sat((z-2.4)/6.4)+.1*sat((x-9)/13)
 laid(k,(x,z)=>z>=broken(x),{tones:NEWSTONE,tone:(x,z)=>.9+.2*vn(x,z)})
 for(let i=0;i<BREAK.length-1;i++){const a=BREAK[i][0],b=BREAK[i+1][0];for(let j=0;j<3;j++){const z=(x,q)=>mix(broken(x),wallTop(x),q/3);coreBlock(k,a,b,z(a,j),z(b,j),z(a,j+1),z(b,j+1))}}
 streetParapet(k,HOLE[0],HOLE[1],{plain:true,colour:'#cfc9bb',first:false})
}
// With the right side of the garden filled up in 1927 the wall runs on at full height round the corner. A portal leads to the straight
// stair in its open well (WELL32 in site.js), whose white parapet is pierced like that of the old terrace.
const PORT=[WELL32.x0,WELL32.x1],PC=(PORT[0]+PORT[1])/2,CROWN=4.92,RISEN=.66,PR=((PORT[1]-PORT[0])**2/4+RISEN*RISEN)/(2*RISEN),arch=(x,o=0)=>CROWN-PR+Math.sqrt(max(0,(PR+o)**2-(x-PC)**2))
const FULL=8.4-1.12,GASLIGHT=[1,.76,.42],BULB=[1,.84,.6]
const tread32=y=>mix(WELL32.z0,WELL32.z1,sat((y-WELL32.y0)/(WELL32.y1-WELL32.y0)))
function fullWall(k,signs){
 const y0=R0[1],tones=['#999284','#8e8779','#a29b8d','#867f72'],W=WELL32,yc=W.cover;k.auto=(x,y,z)=>.03+.82*sat((z-.7)/8)+.08*sat((x-21)/11)
 const tone=(x,z)=>(.86+.3*vn(x*.7,z*.8))*(1-.16*sat(1-(z-1)/.8))
 for(const [a,b,f,s] of [[HOLE[1],PORT[0]-.36,()=>footOf(24,y0)-.3,1],[PORT[0]-.36,PORT[1]+.36,x=>arch(x,.4),2],[PORT[1]+.36,R0[0],()=>footOf(30,y0)-.3,3]])k.frame(a,y0,0,0,()=>stones(k,b-a,x=>f(a+x),()=>FULL,{seed:80+s,tones,h:[.34,.5],w:[.42,1],tone:(x,z)=>tone(a+x,z)}))
 k.side(...R0,...R1,0,L=>{stones(k,L,x=>footOf(R0[0]+.4,R0[1]+x)-.3,()=>FULL,{seed:85,tones,h:[.34,.5],w:[.42,1],tone:(x,z)=>tone(x+40,z)});k.use('limewash',WHITE,()=>{k.frame(.2,0,0,0,()=>ovals(k,L/2-.38,7.3,7.3,{h:1.1,mid:.6,t:.22,len:1.6}));k.frame(L/2+.18,0,0,0,()=>ovals(k,L/2-.36,7.3,7.3,{h:1.1,mid:.6,t:.22,len:1.6}));for(const x of [L/2,L])k.piece({},()=>post(k,x,.11,7.16,1.42,.36))})})
 streetParapet(k,HOLE[1],R0[0],{first:false})
 // the garden sees its rendered back and the top it carries the parapet on
 const rear=L=>{const n=max(1,round(L/1.7));for(let i=0;i<n;i++){const a=L*i/n,b=L*(i+1)/n;k.piece({},()=>k.use('stucco',GREY,()=>{for(const [z,q] of [[3.6,5.5],[5.5,FULL]])k.face([[b,.62,z],[a,.62,z],[a,.62,q],[b,.62,q]]);k.face([[a,0,FULL],[b,0,FULL],[b,.62,FULL],[a,.62,FULL]])}))}}
 for(const [a,b] of [[HOLE[1],PORT[0]-.3],[PORT[1]+.3,R0[0]]])k.frame(a,y0,0,0,()=>rear(b-a));k.side(...R0,...R1,0,rear)
 k.piece({},()=>k.use('stucco',GREY,()=>{const a=PORT[0]-.3,b=PORT[1]+.3,y=y0+.62;k.face([[a,y0,FULL],[b,y0,FULL],[b,y,FULL],[a,y,FULL]]);k.face([[b,y,7],[a,y,7],[a,y,FULL],[b,y,FULL]])})) // the same over the portal
 // dressed jambs and arch
 const r=rng(27);for(const s of [0,1])for(let z=footOf(PC,y0)-.3,i=0;z<arch(PORT[0])-.02;i++){const h=min(.42,arch(PORT[0])-z),w=i&1?.36:.56,x=s?PORT[1]:PORT[0]-w;k.piece({},()=>dressed(k,x,y0-.07,z+.004,x+w,y0+.56,z+h-.004,r,{skip:'k'}));z+=h}
 const A=Math.asin((PORT[1]-PORT[0])/2/PR),nv=11,zc=CROWN-PR;for(let i=0;i<nv;i++){const p=q=>-A+2*A*q/nv,c=(R,q,o)=>[PC+sin(p(q))*R,y0+o,zc+cos(p(q))*R],e=.012,q0=i+e,q1=i+1-e,R=PR+(i===5?.5:.42),t=shade(GRAN[i%7],1.06+r()*.14);k.piece({birth:.6+.02*abs(i-5)},()=>k.use('granite',GRAN[0],()=>{const F=-.075-(i===5?.03:0),U=[[0,0],[.3,0],[.3,.24],[0,.24]],f=chip(r,.3,.26),uv=U.map(p=>f(...p));k.face([c(PR,q0,F),c(PR,q1,F),c(R,q1,F),c(R,q0,F)],{tint:t,uv});k.face([c(PR,q1,F),c(PR,q0,F),c(PR,q0,.56),c(PR,q1,.56)],{tint:t,uv});k.face([c(R,q0,F),c(R,q1,F),c(R,q1,.1),c(R,q0,.1)],{tint:t,uv});k.face([c(PR,q0,.1),c(PR,q0,F),c(R,q0,F),c(R,q0,.1)],{tint:t,uv});k.face([c(PR,q1,F),c(PR,q1,.1),c(R,q1,.1),c(R,q1,F)],{tint:t,uv})}))}
 // side walls of the well, the vaulted passage over its lower end, and the parapet round it
 const sideWall=(a,b,f)=>k.side(...a,...b,0,L=>masonry(k,L,x=>f(x)-.5,()=>7.12,{seed:91+a[0],h:[.36,.48],w:[.5,1.1],rough:.02,tones:['#a39b8b','#989080','#aca494','#928a7a']}))
 sideWall([PORT[0],y0+.5],[PORT[0],W.y1],x=>tread32(y0+.5+x));sideWall([PORT[1],W.y1],[PORT[1],y0+.5],x=>tread32(W.y1-x))
 for(let i=0;i<4;i++){const a=y0+.5+(yc-y0-.5)*i/4,b=y0+.5+(yc-y0-.5)*(i+1)/4;k.piece({birth:.7+.03*i},()=>k.use('stucco','#b5ad9d',()=>k.box(PORT[0]-.3,a,5.04,PORT[1]+.3,b,7.1,i<3?'k':'')))}
 k.piece({birth:.84},()=>k.use('stucco','#a9a08f',()=>k.box(PORT[0]-.42,y0+.6,7.09,PORT[1]+.42,yc+.02,7.135,'b')))
 const rail=(a,b,n)=>k.side(...a,...b,0,L=>k.use('limewash',WHITE,()=>{for(let i=0;i<n;i++)k.frame(L*i/n+.18,0,0,0,()=>ovals(k,L/n-.36,7.12,7.12,{len:1.5}));for(let i=0;i<=n;i++){k.piece({},()=>post(k,L*i/n,.1,7.12,1.12,.36));if(i===0||i===n)k.piece({},()=>bowl(k,L*i/n,.1,8.24,.7))}}))
 rail([PORT[0]-.02,yc-.1],[PORT[0]-.02,W.y1+.3],2);rail([PORT[1]+.02,W.y1+.3],[PORT[1]+.02,yc-.1],2);k.use('limewash',WHITE,()=>k.side(PORT[1]-.2,yc,PORT[0]+.2,yc,0,L=>ovals(k,L,7.12,7.12,{len:1.6})))
 // granite steps and pipe handrails; a sill and one step more outside
 for(const [y,z,b] of [[y0-.1,W.z0,.3],[y0-.42,(W.z0+footOf(PC,y0))/2,.34]])for(let j=0;j<3;j++){const w=PORT[1]-PORT[0]-.02;k.piece({birth:.1},()=>dressed(k,PORT[0]+.01+w*j/3+.003,y,z-.4,PORT[0]+.01+w*(j+1)/3-.003,y+b,z-r()*.005,r,{}))}
 const g=(W.y1-W.y0)/W.n,u=(W.z1-W.z0)/W.n;for(let i=1;i<=W.n;i++){const y=W.y0+(i-1)*g,z=W.z0+i*u,q=[PORT[0]+.01,PORT[0]+3.6*r.range(.28,.4),PORT[0]+3.6*r.range(.6,.72),PORT[1]-.01];for(let j=0;j<3;j++)k.piece({birth:.12+.7*i/W.n},()=>j===1?worn(k,(a,b,c)=>[a,b,c],q[1]+.003,q[2]-.003,y+g+.03,y-.012,z-u-.08,z-r()*.005,r,a=>.014*(1-smooth(.1,.75,abs(a-PC)))):dressed(k,q[j]+.003,y-.012,z-u-.08,q[j+1]-.003,y+g+.03,z-r()*.005,r,{skip:'bk'}))}
 for(const s of [-1,1])k.piece({birth:.86},()=>k.use('iron',IRON,()=>{const x=s<0?PORT[0]+.09:PORT[1]-.09,Z=y=>tread32(y)+.95;k.tube([[x-s*-.07,W.y0+.9,Z(W.y0+.9)-.08],[x,W.y0+.9,Z(W.y0+.9)],[x,W.y1-.5,Z(W.y1-.5)],[x-s*-.07,W.y1-.5,Z(W.y1-.5)-.08]],.022,7);for(let y=W.y0+1.6;y<W.y1-.6;y+=1.9)k.tube([[x+s*.09,y,Z(y)-.12],[x,y,Z(y)-.1],[x,y,Z(y)]],.011,5)}))
 // iron leaves folded back against the sides of the passage, on strap hinges
 for(const s of [-1,1])k.piece({birth:.88},()=>k.frame(s<0?PORT[0]+.1:PORT[1]-.1,y0+.66,W.z0+.06,s<0?91.5:88.5,()=>{ironLeaf(k,1,1.7,2.75);k.fine(()=>k.use('iron','#30322e',()=>{for(const z of [.35,1.7])for(const y of [-.036,.024])k.box(-.03,y,z,.5,y+.012,z+.055,'');k.box(1.5,-.05,1.05,1.64,.05,1.25,'')}),.5)}))
 k.piece({birth:.93},()=>k.frame(PORT[1]+1.3,y0-.1,0,0,()=>{const z=footOf(PORT[1]+1,y0);k.use('timber','#6a5a44',()=>{for(const x of [-.5,.42])k.box(x,0,z+.95,x+.08,.12,z+1.9,'k')});noticeBoard(k,-.6,z+1.02,1.2,.82,{papers:6,roof:true})}))
 // lamp under the arch, boards beside it: the name changed from nursing home to hospital
 k.piece({birth:.9},()=>{k.use('iron',IRON,()=>{k.tube([[PC,y0+.3,CROWN+.02],[PC,y0+.3,CROWN-.36]],.012,5);k.lathe([[.05,0],[.05,.03],[.02,.05]],PC,y0+.3,CROWN-.05,8)});gasLantern(k,PC,y0+.3,CROWN-1.1,.95)});const at=[PC,y0+.3,CROWN-.8];k.lights.push({at,colour:GASLIGHT,power:.22,radius:7,from:1.06,to:1.4},{at,colour:BULB,power:.26,radius:7,from:1.4,to:2.57})
 const cn=signs.text('養和醫院',{font:'serif',weight:700,size:150,colour:'#d8b25a',vertical:true,gap:.12,padX:.12,padY:.08}),en=signs.text('YEUNG WO\nHOSPITAL',{font:'roman',size:90,weight:700,colour:'#20303a',back:'#d9d3c2',border:.02,padX:.16,padY:.3,align:'center'})
 k.piece({birth:.9},()=>{const h=1.8,w=h*cn.aspect,x=PORT[0]-1.15-w/2;k.use('varnish','#1c1815',()=>k.box(x-.045,y0-.13,2.35,x+w+.045,y0-.02,2.44+h,''));k.sign(cn,x,2.4,w,h,{y:y0-.137,depth:.014,edge:'#8b6a26'})})
 k.piece({birth:.9},()=>{const w=.8,h=w/en.aspect,x=PORT[1]+1.15-w/2;k.use('paint','#2c3b42',()=>k.box(x-.02,y0-.12,2.98,x+w+.02,y0-.02,3.02+h,''));k.sign(en,x,3,w,h,{y:y0-.126})})
}
// The white gatehouse of 1932-33, measured on the view over the racecourse: a plain front before the wall, its dark portal right of the
// middle, a raised block with the name over that, a lamp at the right-hand end.
function gatehouse(k,signs){
 const y0=R0[1],F=y0-.32,X0=22.4,X1=31.74,P0=25.98,P1=29.86,H=4.08,T=6.42,zs=footOf(27,y0)-.3,WH='#e9e5da',yb=y0+3.7;k.auto=(x,y,z)=>.03+.76*sat((z-.7)/7.6)+.08*sat((x-22)/10)
 const lifts=(a,b,n,fn)=>{for(let i=0;i<n;i++){const z0=mix(a,b,i/n),z1=mix(a,b,(i+1)/n);k.piece({style:'grow'},()=>fn(z0,z1))}}
 k.use('limewash',WH,()=>{lifts(zs,T,5,(a,b)=>k.box(X0,F,a,P0,y0,b,'kb'));lifts(zs,T,5,(a,b)=>k.box(P1,F,a,X1,y0,b,'kb'));lifts(zs,T,5,(a,b)=>k.box(R0[0]+.05,y0,a,X1,yb,b,'bl'));lifts(H,T,2,(a,b)=>k.box(P0,F,a,P1,y0,b,a>H+.1?'kb':'k'))
  // pilasters, sunk field, architrave of the portal
  for(const [a,b] of [[X0-.03,X0+.46],[P0-.62,P0-.16],[P1+.16,P1+.62],[X1-.46,X1+.03]])lifts(zs+1.2,T-.5,3,(p,q)=>k.box(a,F-.055,p,b,F,q,'kb'));for(const z of [T-.5,T-1.62])k.piece({},()=>{k.box(X0-.03,F-.055,z,P0-.16,F,z+(z>5.5?.5:.12),'k')})
  k.piece({},()=>{for(const [a,b,c,d] of [[P0-.16,P0,zs+.9,H+.16],[P1,P1+.16,zs+.9,H+.16]])k.box(a,F-.09,c,b,F,d,'k');k.box(P0,F-.09,H,P1,F,H+.16,'k')})
  // thin canopy with a drip, on two iron stays
  k.piece({},()=>{k.box(P0-.42,F-.62,H+.2,P1+.42,F,H+.31,'k');k.box(P0-.46,F-.66,H+.31,P1+.46,F,H+.36,'k')})
  // cornice, and the raised block with its own cap
  const run=[[X0-.02,F],[X1,F],[X1,yb]],CORN=[[-.02,-.16],[.05,-.12],[.07,-.05],[.15,-.02],[.16,.06],[.1,.1],[-.3,.1]];for(let i=0;i<2;i++)k.piece({},()=>ribbon(k,[[...run[i],T],[...run[i+1],T]],CORN))
  lifts(T+.1,7.86,2,(a,b)=>k.box(P0+.12,F+.04,a,P1-.12,F+.74,b,'b'));k.piece({},()=>{k.box(P0+.02,F-.06,7.86,P1-.02,F+.84,7.97,'');k.box(P0+.12,F+.02,7.97,P1-.12,F+.76,8.08,'b')});k.piece({},()=>{for(const [a,b,c,d] of [[P0+.12,P1-.12,T+.1,T+.24],[P0+.12,P1-.12,7.68,7.86],[P0+.12,P0+.34,T+.24,7.68],[P1-.34,P1-.12,T+.24,7.68]])k.box(a,F-.0,c,b,F+.04,d,'k')})})
 k.use('stucco','#9c9486',()=>{for(const [a,b] of [[X0-.05,P0-.16],[P1+.16,X1+.05]])k.piece({},()=>k.box(a,F-.1,zs,b,F,zs+1.2,'k'));k.piece({},()=>k.box(X1,F-.1,zs,X1+.05,yb,zs+1.2,'l'));k.piece({birth:.8},()=>k.box(X0+.02,F+.02,T+.08,P0,y0+.02,T+.13,'kb'))})
 for(const x of [P0-.2,P1+.2])k.piece({birth:.86},()=>k.use('iron','#2b2f2e',()=>{k.tube([[x,F-.55,H+.36],[x,F+.01,H+1.02]],.014,6);k.lathe([[.05,0],[.05,.02],[0,.025]],x,F-.55,H+.35,8)}))
 // name in raised letters, read from the right as was usual
 const cn=signs.text('院醫和養',{font:'serif',weight:700,size:150,colour:'#2b2c2a',gap:.34,padX:.05,padY:.05}),en=signs.text('YEUNG WO HOSPITAL',{font:'roman',weight:700,size:110,colour:'#33353a',gap:.1,padX:.04,padY:.06})
 k.piece({birth:.92},()=>{const h=.66,w=h*cn.aspect;k.sign(cn,(P0+P1)/2-w/2,5.32,w,h,{y:F-.012,depth:.03,edge:'#55544e'})});k.piece({birth:.92},()=>{const w=2.7,h=w/en.aspect;k.sign(en,(P0+P1)/2-w/2,4.86,w,h,{y:F-.012,depth:.018,edge:'#55544e'})})
 // round lamp on a bracket at the right-hand end, a ceiling lamp in the passage, iron leaves folded back
 k.piece({birth:.94},()=>{const x=X1-.24,z=5.42;k.use('iron','#2b2f2e',()=>{k.lathe([[.07,0],[.07,.02],[.03,.03]],x,F-.03,z-.2,9);k.tube([[x,F-.05,z-.26],[x,F-.2,z-.34],[x,F-.36,z-.3],[x,F-.36,z-.17]],.014,6);k.lathe([[.06,-.18],[.075,-.15],[.05,-.13]],x,F-.36,z,9)});k.use('lamp','#dedfd6',()=>k.lathe(Array.from({length:9},(_,i)=>{const a=-PI/2+.35+(PI-.35)*i/8;return [.15*cos(a),.15*sin(a)]}),x,F-.36,z,12))});k.lights.push({at:[X1-.24,F-.36,5.42],colour:BULB,power:.32,radius:8,from:1.96,to:2.57})
 k.piece({birth:.94},()=>k.use('lamp','#dedfd6',()=>k.lathe([[0,-.16],[.12,-.12],[.15,-.02],[.13,.02]],PC,y0+1.9,5.02,11)))
 // the threshold moves out with the front
 const r=rng(1932);for(const [y,z,b] of [[F-.03,WELL32.z0+.004,.3],[F-.35,(WELL32.z0+footOf(PC,y0))/2,.34]])for(let j=0;j<3;j++)k.piece({birth:.1},()=>dressed(k,mix(P0,P1,j/3)+.003,y,z-.4,mix(P0,P1,(j+1)/3)-.003,y+b,z-r()*.005,r,{}))
 // rain pipe at the left end, a letter box, the pipe of the electric wire up to the round lamp, two air bricks
 k.piece({birth:.9},()=>k.frame(0,F,0,0,()=>downpipe(k,X0+.72,zs+.32,T-.1,{r:.045,colour:'#d3cec0'})))
 k.piece({birth:.93},()=>k.frame(P0-1.12,F,0,0,()=>postBox(k,0,footOf(P0-1,y0)+1.1,{colour:'#38513f'})))
 k.fine(()=>{k.piece({birth:.94},()=>k.use('iron','#8d897c',()=>{k.tube([[X1-.24,F-.016,5.2],[X1-.24,F-.016,3.1],[X1-.24,F-.016,zs+1.2]],.011,5);k.box(X1-.31,F-.07,2.55,X1-.17,F,2.75,'k')}));k.use('flat','#47443d',()=>{for(const x of [X0+1.75,P0-.98])k.piece({birth:.9},()=>{for(let i=0;i<4;i++)k.face([[x-.11+i*.06,F-.009,5.36],[x-.11+i*.06+.035,F-.009,5.36],[x-.11+i*.06+.035,F-.009,5.5],[x-.11+i*.06,F-.009,5.5]])})})},.5)
}
// ---------------------------------------------------------------- 1952: the old wall goes
// Hoarding along the footway, bamboo in front of the wall, and heaps of earth and stone while the strip is dug out.
function clearance(k){
 const r=rng(1952),zAt=(x,o)=>footOf(x,lineY(min(21.5,x))-o);k.auto=(x,y,z)=>.05+.72*(1-sat((x+33)/65))+.16*sat((z-1)/9)
 const E=[];for(let x=-32.6;x<31.2;x+=2.05)E.push([x,lineY(min(21.5,x))-1.08]);E.push([32.3,R0[1]-1.08],[32.3,-53.2],[32.3,-51.1],[32.3,-49],[32.3,R1[1]+.1])
 for(let j=0;j<E.length-1;j++){const a=E[j],b=E[j+1];k.side(...a,...b,0,L=>{const z=footOf((a[0]+b[0])/2,(a[1]+b[1])/2)-.05;k.piece({},()=>k.use('timber','#8a7a62',()=>{for(const q of [.04,L/2])k.box(q-.04,.03,z,q+.04,.11,z+2.35,'b');for(const h of [.35,1.9])k.box(0,.03,z+h,L,.08,z+h+.09,'k')}));for(let i=0;i<8;i++){const t=r.range(-.03,.05);k.piece({},()=>k.use('timber',shade('#87785f',.75+r()*.5),()=>k.box(L*i/8+.004,-.0,z+.04,L*(i+1)/8-.004,.026,z+2.2+t,'b')))}
   k.piece({},()=>k.use('timber','#85755c',()=>beam(k,[L/2,.1,z+1.8],[L/2,.9,z],.06,.06)))})}
 const pole=(p,q,s=.04)=>k.piece({},()=>k.use('bamboo',shade('#958a6c',.75+r()*.4),()=>k.tube([p,q],s,5)))
 for(let x=-32;x<31.4;x+=2.5){const y=lineY(min(21.5,x))-.5,z=zAt(x,.5),t=copeAt(x)+.5;pole([x,y,z-.1],[x+.06,y,t]);for(const h of [2.2,4.1,6])if(z+h<t-.6){const X=min(31.4,x+2.6);pole([x-.1,y-.04,z+h],[X,lineY(min(21.5,X))-.54,zAt(X,.5)+h],.034);pole([x+.02,y-.1,z+h+.05],[x,y+.42,z+h+.05],.03)}}
}
// Bamboo in front of the portal, first while the wall is raised to its full height and again for the gatehouse. One row of poles stands
// clear of the canopy and is tied back to the wall over the boards; the lowest tie is high enough to walk under.
function portalBamboo(k){
 const r=rng(1927),y0=R0[1],pole=(p,q,s=.042)=>k.piece({},()=>k.use('bamboo',shade('#958a6c',.75+r()*.4),()=>k.tube([p,q],s,6)));k.auto=(x,y,z)=>.04+.78*sat((z-1)/8.6)
 const row=(P,back,H)=>{P.forEach(([x,y],i)=>{const z=footOf(x,y+.4),q=P[i+1];pole([x,y,z-.1],[x+.05,y,9.1+(i&1)*.35]);for(const h of H){pole([x-back[0]*.12,y-back[1]*.12,h],[x+back[0],y+back[1],h+.02],.032);if(q){const dx=q[0]-x,dy=q[1]-y,l=hypot(dx,dy),e=.12/l;pole([x-dx*e-back[0]*.05,y-dy*e-back[1]*.05,h+.07],[q[0]+dx*e-back[0]*.05,q[1]+dy*e-back[1]*.05,h+.08],.034)
   if(h>3)for(const o of [.3,.62])k.piece({},()=>k.use('timber',shade(RAW,.75+r()*.35),()=>beam(k,[x+back[0]*o,y+back[1]*o,h+.13],[q[0]+back[0]*o,q[1]+back[1]*o,h+.13],.27,.04)))}}
   if(q&&i%2===0)pole([x,y,H[0]],[q[0],q[1],H[1]+.1],.032)})}
 const X=[];for(let i=0;i<=6;i++)X.push([21.2+i*1.86,y0-1.24]);row(X,[0,.92],[2.9,4.75,6.6,8.25]);const Y=[];for(let i=0;i<=3;i++)Y.push([R0[0]+1.2,y0-.6+i*2.1]);row(Y,[-.92,0],[2.9,4.75,6.6,8.25])
}
// Earth and stones from the wall, heaped inside the hoarding; they come and go with the digging.
function spoil(k){
 const r=rng(53);k.auto=(x,y,z)=>.05+.8*(1-sat((x+33)/65));for(const [x,s] of [[-26,1.5],[-17.5,1.9],[-9,1.7],[0,2.1],[9,1.8],[18,2],[27,1.6]]){const y=lineY(min(21.5,x))+2.2,z=footOf(x);k.piece({style:'grow'},()=>k.use('ground','#7c6448',()=>{const n=13,R=[[1.5,-.1],[1.12,.32],[.62,.78],[.16,1.02]].map(([a,h],j)=>Array.from({length:n},(_,i)=>{const q=i/n*2*PI,f=1+.3*(vn(i*1.3+x,j*2.1)-.5);return [x+cos(q)*a*s*f*1.25,y+sin(q)*a*s*f*.72,z+h*s*(.9+.2*vn(i+x,j))]}));for(let j=0;j<3;j++)for(let i=0;i<n;i++){const e=(i+1)%n;k.face([R[j][i],R[j][e],R[j+1][e],R[j+1][i]])}k.face(R[3])}))
  for(let i=0;i<9;i++){const a=r()*6.3,d=s*r.range(1,1.9),q=r.range(.14,.34);k.piece({style:'grow'},()=>rock(k,x+cos(a)*d*1.2,y+sin(a)*d*.6,z+q*.3,q*1.3,q,q*.8,900+i+x*7|0,1))}}
}
// Runs fn turned by deg in the plane of the wall about the point x,z.
function tilt(k,x,z,deg,fn){const b=k.isFine?k.fineB:k.solid,n=b.n;fn();if(!deg)return;const o=k.at(x,0,z),u=k.at(x+1,0,z).map((v,i)=>v-o[i]),c=cos(deg/DEG),q=sin(deg/DEG);for(let i=n;i<b.n;i++){const X=b.pos[i*3]-o[0],Y=-b.pos[i*3+2]-o[1],Z=b.pos[i*3+1]-o[2],a=X*u[0]+Y*u[1],A=a*c-Z*q-a;b.pos[i*3]+=u[0]*A;b.pos[i*3+2]-=u[1]*A;b.pos[i*3+1]=o[2]+a*q+Z*c}}
// ---------------------------------------------------------------- small things that go with the slide at once
// The lantern on the pier at the head of the stair, and what is left of the advertisements painted on the wall about 1910.
function lanternAndTraces(k,signs){
 k.style='show';onStair(k,()=>{gasLantern(k,LAND+.14,.04,ZT+1.76,.86,.2);lampAt(k,k.at(LAND+.14,.04,ZT+1.98),.95,10,.658)})
 const r=rng(1910);k.side(...EDGE_A[0],...EDGE_A[1],0,L=>{for(const [t,x,z,w,h,c,q] of [['愉園',L-3.1,5.3,3.1,2.7,'#a08477','#b3a493'],['茶',L-6.5,4.85,2.4,2.7,'#93988a','#b0ad97']]){
  // what is left of the ground colour, mesh by mesh; along its broken edge the meshes are halved and cut where the paint ends
  const n=round(w/.13),m=round(h/.13),left=(i,j)=>.6-vn(i*.27+x,j*.27)*.75-vn(i*.62,j*.62+x)*.3
  const mesh=(i,j,d,again)=>{const Q=[[i,j],[i+d,j],[i+d,j+d],[i,j+d]],f=Q.map(p=>left(...p)),R=[];if(f.every(v=>v<=0))return;if(again&&f.some(v=>v<=0)){d/=2;for(const [a,b] of [[0,0],[d,0],[0,d],[d,d]])mesh(i+a,j+b,d,again-1);return}
   Q.forEach((p,c)=>{const o=(c+1)%4,t=f[c]/(f[c]-f[o]||1);if(f[c]>0)R.push(p);if(f[c]>0!==f[o]>0)R.push([mix(p[0],Q[o][0],t),mix(p[1],Q[o][1],t)])});k.face(R.map(([a,b])=>[x-w/2+w*a/n,-.01,z+h*b/m]));stain(k,R.map(([a,b])=>shade(q,.88+.18*vn(a*.4,b*.2+x))))}
  k.piece({},()=>k.use('stucco',q,()=>{for(let i=0;i<n;i++)for(let j=0;j<m;j++)mesh(i,j,1,1)}))
  const e=signs.text(t,{font:'serif',weight:700,size:150,colour:c,gap:.1,padX:.05,padY:.05}),H=t.length>1?1.05:1.25,W=H*e.aspect;k.piece({},()=>k.sign(e,x-W/2,z+(h-H)/2,W,H,{y:-.015,tint:'#c9c0b0'}))
  for(let i=0;i<9;i++)k.piece({},()=>scar(k,x+(r()-.5)*W*1.1,z+h/2+(r()-.5)*H*1.05,r.range(.08,.24),r.range(.05,.2),r,-.018))
  // battens that once framed the picture; one has slipped, one is gone
  for(const [a,b,c,d,t] of [[x-w/2-.07,z-.05,x-w/2-.005,z+h+.05,0],[x+w/2+.005,z+.3,x+w/2+.07,z+h+.05,0],[x-w/2-.07,z+h+.05,x+w/2+.07,z+h+.115,0],[x-w*.42,z-.13,x+w*.3,z-.07,-3.2]])k.piece({},()=>k.use('timber','#6d604d',()=>tilt(k,(a+c)/2,(b+d)/2,t,()=>k.box(a,-.045,b,c,-.005,d,'k'))))}
  k.fine(()=>{for(const [q,z,l] of [[2.2,7.1,2.6],[11.6,7,3.1],[17.2,8.1,2.2]])k.piece({},()=>crack(k,q,z,l,r));for(const [q,z,a,b] of [[3.4,3.2,.42,.16],[12.8,4.6,.5,.2]])k.piece({},()=>scar(k,q,z,a,b,r,-.012,'#aaa08d'))},.5)})
}
// ---------------------------------------------------------------- plants and people
function asks(ctx){
 const {plant,person}=ctx,r=rng(1922),hit=.657,fill=1.08,P=(kind,x,y,z,s,from,to,o={})=>plant?.(kind,x,y,z,{s,rot:floor(r()*360),from,to,...o}),low=(x,y)=>ground(x,y,0)
 const inFlow=(x,y)=>{const [d,s]=beside(x,y);return s>120&&abs(d)<flowAt(s)[0]*1.02},end=(x,y,b=fill)=>inFlow(x,y)?hit:b
 // royal palms, the big dark tree at the foot of the stair and the bushes, as on the postcard of the lower garden
 for(const [x,y,s] of [[20.9,-33.4,.98],[22.9,-30.6,1.06],[23.4,-26.2,1.02],[25,-22.4,.94],[27.6,-19.4,.9]])P('palm',x,y,low(x,y),s,-2,fill)
 P('banyan',19.6,-20.6,low(19.6,-20.6),.62,-2,fill);P('tree',30.4,-37.4,low(30.4,-37.4),.62,-2,fill);P('frangipani',31,-20.6,low(31,-20.6),.9,-2,fill)
 for(const [x,y,s,k] of [[17.4,-34.6,.95,'shrub'],[18.6,-35.6,.8,'shrub'],[24.6,-33.4,.9,'shrub'],[25.4,-32.2,.7,'fern'],[22,-35.4,1,'shrub'],[27.6,-34.6,.85,'shrub'],[29,-32.4,.75,'shrub'],[16.2,-33.4,.7,'fern'],[31.6,-30.6,.9,'shrub'],[32.2,-27.4,.8,'shrub'],[30.6,-22.8,.8,'fern'],[23,-18.8,.8,'shrub'],[26,-18.6,.7,'fern'],[21.4,-18.6,.9,'fern']])P(k,x,y,low(x,y),s,-2,end(x,y))
 // the slope between the street and the court
 for(const [x,y,k,s] of [[23.4,-51.4,'shrub',.95],[24.7,-49.6,'shrub',.8],[23,-47.6,'shrub',1.05],[24.6,-45.2,'fern',1],[23.2,-42.6,'shrub',.9],[22.4,-39.6,'shrub',1],[30.3,-51.6,'shrub',1],[29.6,-48.8,'fern',1],[30.2,-45.8,'shrub',1.05],[28.9,-43.2,'fern',.95],[29.8,-40.8,'shrub',.9],[28,-38.8,'shrub',.8],[22.2,-44.8,'fern',1.1],[23.8,-37.6,'fern',.9]])P(k,x,y,low(x,y),s,-2,end(x,y,1.03))
 P('tree',30.6,-49.2,low(30.6,-49.2),.5,-2,1.03);P('frangipani',22.9,-50,low(22.9,-50),.8,-2,end(22.9,-50,1.03))
 // bowls and pots on the parapets
 for(const [x,y,z,s] of POTS)P(r()<.5?'fern':'shrub',x,y,z-.03,s*r.range(.3,.42),-2,end(x,y,1.02),{v:floor(r()*3)})
 onStairBowls().forEach(([x,y,z,s],i)=>P(i%2?'grass':'fern',x,y,z,s,-2,end(x,y,1.02)))
 // ferns in the joints of the street wall, many of them at the weep pipes, creepers hanging over its coping
 for(let i=0;i<64;i++){let x=r.range(-32,21),z=mix(footOf(x)+.5,copeAt(x)-1.3,Math.pow(r(),.75));if(i%5<2)[x,z]=WEEPS[i*7%WEEPS.length].map((v,a)=>v+a*.05);const cut=z>broken(x);P('fern',x,lineY(x)-.06,z,r.range(.2,.46),-2,cut?hit:2.54+.05*sat((x+33)/54))}
 const wallAt=x=>atan2(lineY(x+.4)-lineY(x-.4),.8)*DEG;for(const [x,d,s,a] of [[-31,3,1.7,-2],[-28.4,2.6,1.4,-2],[-24.2,2.3,1.8,-2],[-20.4,2.1,1.5,-2],[-16.6,1.9,1.5,-2],[-12.2,1.7,1.2,-2],[-6.4,1.8,1.3,-2],[-1.5,1.5,1.1,-2],[5.4,2,1.5,-2],[7,1.7,1.3,-2],[11.4,1.9,1.5,-2],[13.6,2.2,1.6,-2],[17.2,1.9,1.5,-2],[19.6,2.2,1.4,-2],[10.6,1.7,1.4,1.12],[12.4,1.9,1.6,1.1],[14.6,2,1.8,1.05],[16.6,2.1,1.7,1.08],[18.4,2,1.8,1.1],[20.4,2,1.6,1.05],[22.6,1.8,1.7,1.4],[24.2,1.7,1.7,1.4]]){const cut=x>HOLE[0]&&x<HOLE[1]&&a<0;P('creeper',x,x>21.5?R0[1]-.05:lineY(x)-.05,copeAt(x)-d,s,a,cut?hit:2.54+.05*sat((x+33)/54),{rot:wallAt(min(21,x))})}
 // people: the doorkeeper, the hawker and two customers, a gardener, visitors in the lower garden
 const W=(kind,x,y,face,from,to,o={})=>person?.(kind,x,y,o.z??low(x,y),{face,from,to,...o})
 const street=(kind,x,y,face,from,to,act)=>W(kind,x,y,face,from,to,{z:lv(x,y),...(act?{act}:{})}),both=(kind,x,y,face)=>{W(kind,x,y,face,-1,.65);W(kind,x+.4,y-.3,face+30,.935,1.03)}
 street('porter',25.35,-54.95,-100,-1,.65);street('porter',25.35,-54.95,-100,.8,.99);for(const [k,dx,dy,f,act] of [['coolie',.98,-.3-KERBSIDE,-75,'squatsmoke'],['worker1930',-2.62,-.28-KERBSIDE,190,'listen'],['amah',-3.36,-.44-KERBSIDE,10,'talk']])street(k,STALL+dx,lineY(STALL+dx)+dy,f,-1,.65,act)
 W('visitor1920',18.9,-26.4,220,-1,.65);W('visitor1920',18.4,-25.6,40,-1,.65);both('gardener',26.2,-30.8,200);both('lady1920',22.6,-28.2,130);both('gent1920',23.3,-27.7,170);both('patient0',27.2,-24.4,210);both('nurse1920',26.6,-23.8,250)
 for(const [k,x,y,f,a,b,act] of [['coolie',8.2,-57.6,20,.795,.93,'sack'],['worker1930',12.4,-58.4,70,.795,.9,'akimbo'],['coolie',17.6,-57.2,160,.825,.93],['coolie',19.4,-58.2,130,.822,.9,'sack'],['worker1930',7.9,-55.4,40,.9,.96],['worker1930',23.2,-55.5,150,.9,.96,'fold'],['worker1930',23.4,-56,60,1.01,1.1,'akimbo'],['worker1930',32.9,-56.2,140,1.02,1.1],['worker1930',24.2,-56.1,70,1.52,1.93],['coolie',31.9,-56.4,150,1.55,1.9,'sack']])street(k,x,y,f,a,b,act)
}
const onStairBowls=()=>{const L=[],add=(x,y,z,s)=>L.push([...stairAt(x,y),z,s]);add(-.12,.04,ZT+1.5,.55);add(-.06,-WID+.1,ZT+1.5,.62);for(let i=1;i<4;i++){const x=i>2?LEN+.05:LAND+NS*GO*i/3;add(x,-WID+.1,slope(x)-UP+.98+UP+.44,i>2?.62:.42)}return [...L,[21.3,-54,8.42+.4+.4,.8]]}
// ---------------------------------------------------------------- assembly
const FRONT=[[0,-1],[.05,104],[.9,178],[1,FLOWL+8]] // how far the slide has come: fast down the slope above, then past the house at the pace of a landslide
export async function build(ctx){
 const {engine,Kit,detail,signs}=ctx;POTS.length=0;lv=(x,y)=>ctx.opts?.level?.(x,y,0)??ground(x,y,0)
 WEEPS=weepRows()
 const make=async(name,seed,fn,painted=null,o={})=>{await breathe();const k=new Kit({name,seed,detail,style:'grow',painted});fn(k);return k.build(engine,o)}
 const mud=await slide25({engine,Kit,detail}),edge=(await breathe(),await edge1922({engine,Kit,detail})),B={wall:await make('old street wall',11,k=>streetWall(k,signs),[1915,1921,1932,1938,1948]),gate:await make('street gate 1922',12,k=>streetGate(k,signs)),traces:await make('stair lantern 1922',13,k=>lanternAndTraces(k,signs)),mended:await make('mended street wall',14,mended,[1926,1932,1938,1948]),full:await make('street wall and stair well 1927',15,k=>fullWall(k,signs),[1927,1932,1938,1948]),house:await make('gatehouse 1932',16,k=>gatehouse(k,signs),[1932,1938,1948]),bamboo:await make('bamboo at the portal',19,portalBamboo),clearing:await make('hoarding 1952',17,clearance),spoil:await make('spoil 1952',18,spoil)}
 asks(ctx)
 // The landslide follows the phase; the film may take it over until the phase moves on.
 let last=NaN,held=null,shown='',P=0
 const bulbs={value:{x:0,y:0,z:0}};for(const b of Object.values(B))b.group.traverse(o=>{if(o.material?.uniforms)o.material.uniforms.uEmit=bulbs}) // by day the lanterns are out and their frosted glass is dull; the flame makes it yellow
 const storm=(k,c)=>{const q=k.toFixed(4)+c.toFixed(4)+P;if(q===shown)return;shown=q;const s=k<=0?-1:steps(FRONT,k);mud.run(c<1?s:-1,c);edge.run(s,c,span(P,[1.01,1.13]),span(P,[.84,.93]),span(P,[.952,.968]));B.traces.set(s>158?0:1)},slide=k=>{held=sat(k);storm(held,0)}
 const update=s=>{const p=s.p;const e=(s.state?.emit??1)*(s.state?.lamps??0);bulbs.value.x=3.36*e;bulbs.value.y=2.81*e;bulbs.value.z=2.27*e;if(p===last)return;last=P=p;held=null
  B.wall.set(p<2.5?1:1-span(p,[2.52,2.6]),{spread:.08});B.gate.set(1-span(p,[.985,1.02]),{spread:.12});B.mended.set(p<1.5?span(p,[.92,.957]):1-span(p,[2.565,2.6]),{spread:.12});B.full.set(p<1.5?span(p,[1.005,1.11]):1-span(p,[2.58,2.62]),{spread:.1});B.house.set(p<2.2?span(p,[1.5,1.95]):1-span(p,[2.575,2.61]),{spread:.12})
  B.bamboo.set(p<1.3?span(p,[1,1.02])*(1-span(p,[1.115,1.14])):span(p,[1.48,1.52])*(1-span(p,[1.955,1.985])),{spread:.1});B.clearing.set(p<2.57?span(p,[2.47,2.52]):1-span(p,[2.622,2.67]),{spread:.1});B.spoil.set(p<2.58?span(p,[2.53,2.58]):1-span(p,[2.6,2.65]),{spread:.2})
  storm(p<.655?0:smooth(.655,.675,p),smooth(.78,.92,p))}
 update({p:0})
 const kits=Object.values(B),lamp=onStairPoint(LAND+.14,.04,ZT+1.98)
 // Height of the landing and the treads while the stair stands
 const level=(x,y,p)=>{const a=(x-TOP[0])*AL[0]+(y-TOP[1])*AL[1],o=(x-TOP[0])*OUT[0]+(y-TOP[1])*OUT[1];return p<.66&&o>=0&&o<=WID&&a>=-.1&&a<=LEN?treadZ(a):undefined}
 return {name:'oldfront',tris:round(mud.tris+edge.tris+kits.reduce((n,b)=>n+b.tris,0)),lights:kits.flatMap(b=>b.lights),builds:kits,level,update,slide,
  anchors:{gate:[GATE[0],GATE[1],1.25],lantern:lamp,stairFoot:[...stairAt(LEN,-WID/2),ZF],landing:[...stairAt(LAND/2,-WID/2),ZT],portal32:[PC,R0[1]-.3,WELL32.z0]}}
}
const onStairPoint=(x,y,z)=>[...stairAt(x,y),z]
