// The field of a race: thoroughbreds at the gallop and their riders, good for a long lens three metres away.
// Bodies are skins drawn over lumps that melt into each other, so an arm grows out of a shoulder without a seam. The vertex shader runs the
// gallop, bends the legs joint by joint and lets silks, manes and tails stream; the fragment shader adds what is finer than a finger:
// folds and seams of the cloth, veins, hair, stitches, dirt. Patterns are painted in the cloth's own coordinates.
import {T,U,rng,sat,mix,smooth,min,max,abs,hypot,floor,sqrt,exp,sin,cos,PI} from '../engine/util.js'
import {tone} from '../engine/kit.js'
const {sign,round}=Math,TAU=PI*2
// ---- the gallop: four beats and a moment in the air. Legs are tubes round chains of joints that the vertex shader folds; the tables hold one
// stride in eight steps, starting where the hoof meets the ground (degrees; forward and folded are positive).
const GAIT={fore:[30,-8,-40,-44,-20,12,38,44],knee:[0,0,8,54,90,78,32,5],fetlock:[-8,-35,-5,38,34,18,6,0],hip:[40,2,-32,-40,-14,22,48,52],stifle:[8,14,4,30,58,64,54,30],hock:[12,26,4,40,78,86,70,38]}
const FORE=[.47,.32,.22],HIND=[.36,.44,.36,.2],FALL=[0,.15,.38,.53],STRIDE=6.8 // hind left, hind right, fore left, fore right: a field on a right-handed course leads with the right
const cyc=(a,f)=>{const x=(f-floor(f))*8,k=floor(x),t=x-k,p=a[(k+7)&7],q=a[k&7],r=a[(k+1)&7],s=a[(k+2)&7];return q+.5*t*(r-p+t*(2*p-5*q+4*r-s+t*(3*(q-r)+s-p)))}
function hoofDepth(i,f){ // how far the hoof hangs below the ground line when the body stands at rest height
 const D=PI/180,q=f-FALL[i];if(i<2){const a=cyc(GAIT.hip,q)*.62+14,b=a-34-cyc(GAIT.stifle,q),h=cyc(GAIT.hock,q),c=b+26+h,d=c+18-h*.5;return 1.22-HIND[0]*cos(a*D)-HIND[1]*cos(b*D)-HIND[2]*cos(c*D)-HIND[3]*cos(d*D)}
 const a=cyc(GAIT.fore,q),b=a-cyc(GAIT.knee,q),c=b-cyc(GAIT.fetlock,q);return 1.02-FORE[0]*cos(a*D)-FORE[1]*cos(b*D)-FORE[2]*cos(c*D)
}
// Body height through the stride: whichever hoof is lowest stands on the ground, smoothed, and after the fore legs all four are off the turf for a sixth of the stride
function bobTable(){let b=Array.from({length:16},(_,k)=>-min(...[0,1,2,3].map(i=>hoofDepth(i,k/16))));for(let n=0;n<3;n++)b=b.map((v,k)=>max(-.084,(b[(k+15)&15]+2*v+b[(k+1)&15])/4));return b.map((v,k)=>v+.032*exp(-(((k/16-.80)/.09)**2)))}

// ---- where a rider's joints are, in metres: x forwards, y up, z to the side. Knees over the withers, heels down in short irons, the back level
const HIP=[-.205,1.925,.080],KNEE=[.128,1.722,.200],ANKLE=[-.082,1.408,.280],SHOULDER=[.225,2.035,.148],ELBOW=[.318,1.806,.222],WRIST=[.528,1.772,.092]
const HEAD=[.450,2.151],LOOK=-.10 // middle of the rider's head, and how far he looks down
const POLL=[1.335,1.825],E1=[.776,-.631],E2=[.631,.776] // the head of the horse: from here down the face (h) and out from its forehead (v)

// ---- small vector sums
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=a=>{const l=hypot(...a)||1;return [a[0]/l,a[1]/l,a[2]/l]}
const steps=(a,b,k)=>Array.from({length:k+1},(_,i)=>a+(b-a)*i/k)
const curve=(K,s)=>{const i=max(0,min(K.length-2,floor(s))),t=s-i,a=K[max(0,i-1)],b=K[i],c=K[i+1],d=K[min(K.length-1,i+2)];return b.map((v,k)=>v+.5*t*(c[k]-a[k]+t*(2*a[k]-5*v+4*c[k]-d[k]+t*(3*(v-c[k])+d[k]-a[k]))))}
// ---- lumps: a line from a to b, [high, wide] thick at both ends; k = over how many metres it melts into its neighbours; a dent is taken away
const lump=(a,b,r0,r1=r0,k=.02,dent=false)=>{
 const d=add(b,a,-1),l=hypot(...d)||1e-6,x=l>1e-5?d.map(v=>v/l):[1,0,0],R=v=>Array.isArray(v)?v:[v,v],s=unit([-x[0]*x[2],-x[1]*x[2],1-x[2]*x[2]]),h=cross(s,x),p=R(r0),q=R(r1)
 return {a,x,s,h,l,h0:p[0],w0:p[1],h1:q[0]-p[0],w1:q[1]-p[1],k,dent}
}
const twin=(a,b,...r)=>[lump(a,b,...r),lump([a[0],a[1],-a[2]],[b[0],b[1],-b[2]],...r)]
const far=(L,x,y,z)=>{
 const A=L.a,X=L.x,S=L.s,H=L.h,u=x-A[0],v=y-A[1],w=z-A[2],q=u*X[0]+v*X[1]+w*X[2],t=q<0?0:q>L.l?1:q/L.l,h=L.h0+L.h1*t,b=L.w0+L.w1*t,m=h<b?h:b,c=(u*H[0]+v*H[1]+w*H[2])/h,d=(u*S[0]+v*S[1]+w*S[2])/b,e=(q-t*L.l)/m
 return (sqrt(c*c+d*d+e*e)-1)*m
}
const melt=(L,x,y,z)=>{let d=9;for(let i=0;i<L.length;i++){const l=L[i],e=far(l,x,y,z),k=l.k;if(l.dent){const q=k-abs(d+e);d=(d>-e?d:-e)+(q>0?q*q/k*.25:0)}else{const q=k-abs(d-e);d=(d<e?d:e)-(q>0?q*q/k*.25:0)}}return d}
const slope=(L,p,e=.004)=>{const a=melt(L,p[0]+e,p[1]-e,p[2]-e),b=melt(L,p[0]-e,p[1]-e,p[2]+e),c=melt(L,p[0]-e,p[1]+e,p[2]-e),d=melt(L,p[0]+e,p[1]+e,p[2]+e);return unit([a-b-c+d,-a-b+c+d,-a+b-c+d])}
// From outside towards the line until the surface is met; a ray that starts inside another lump stays there, unseen
const meet=(L,c,D,R)=>{let r=R;for(let i=0;i<16;i++){const d=melt(L,c[0]+D[0]*r,c[1]+D[1]*r,c[2]+D[2]*r);if(d<.0003)return [r,i>0];r-=d*.92;if(r<.003)return [.003,true]}return [r,true]}

// ---- the trunk of the horse is a row of rings along a line in its plane, with cubic curves through the measured ones:
// x, up, reach upwards and downwards, half the width, how much narrower the top is, how far it goes along with the neck.
const TRUNK=[[-.997,1.350,.003,.003,.003,0,0],[-.980,1.350,.070,.082,.085,0,0],[-.90,1.348,.166,.196,.170,.12,0],[-.79,1.328,.248,.256,.226,.19,0],[-.63,1.325,.306,.292,.252,.19,0],[-.46,1.335,.300,.232,.244,.16,0],[-.28,1.32,.272,.250,.254,.08,0],[-.08,1.29,.268,.280,.264,.06,0],[.12,1.275,.290,.322,.266,.08,0],[.29,1.285,.335,.335,.248,.16,0],[.43,1.31,.335,.325,.230,.22,0],[.56,1.345,.300,.290,.212,.22,0],[.70,1.405,.255,.262,.180,.20,.2],[.84,1.48,.205,.230,.140,.16,.5],[.98,1.565,.168,.195,.110,.12,.85],[1.12,1.65,.138,.165,.092,.10,1],[1.25,1.725,.112,.138,.080,.06,1],[1.355,1.775,.080,.110,.070,.02,1],[1.41,1.795,.004,.004,.004,0,1]].map(([x,...r])=>[x>.7?.7+(x-.7)*.935:x,...r])
// Muscle and bone under the skin: x, up, how long, how high, how far it stands out
const HILLS=[[.30,1.17,.15,.15,.024],[.50,1.20,.09,.12,.015],[.41,1.46,.06,.10,.009],[-.66,1.45,.20,.13,.022],[-.84,1.30,.10,.15,.018],[-.47,1.53,.055,.055,.024],[-.36,1.43,.10,.11,-.020],[-.40,1.25,.09,.11,-.026],[-.70,1.47,.13,.07,-.012],[-.90,1.47,.05,.06,-.010],[.13,1.26,.045,.22,-.012],[-.10,1.21,.20,.13,.010]]
// Long ones: from x, up to x, up, how wide, how far out
const BANDS=[[.40,1.50,.25,1.14,.032,.009],[.18,1.30,.40,1.08,.050,.012],[.63,1.33,1.16,1.66,.036,.012],[.66,1.245,1.13,1.565,.022,-.012],[.62,1.15,1.05,1.46,.036,.009],[-.88,1.44,-.76,1.04,.020,-.011],[-.72,1.50,-.62,1.12,.040,.008],[-.44,1.42,-.45,1.10,.045,.012],[-.34,1.07,-.50,1.24,.024,.010],[.50,1.52,1.06,1.73,.028,.006],[-.52,1.56,.12,1.53,.030,.007],[.05,1.06,.40,1.03,.05,.010]]
const ROWS=new Map(),ringAt=s=>{let o=ROWS.get(s);if(!o){const p=curve(TRUNK,max(0,s-.08)),q=curve(TRUNK,min(TRUNK.length-1,s+.08)),x=q[0]-p[0],z=q[1]-p[1];ROWS.set(s,o=[curve(TRUNK,s),x,z,hypot(x,z)||1])}return o}
// A point on the trunk: s = place in the row, a = angle from the spine round the left side, off = metres above the skin
function flank(s,a,off=0){
 const [r,x,z,l]=ringAt(s),c=cos(a),d=sin(a),u=c*(c>0?r[2]:r[3])+off*c,X=r[0]-z/l*u,Z=r[1]+x/l*u;let w=max(.001,r[4])*sign(d)*abs(d)**.88*(1-r[5]*c)
 for(const [hx,hz,rx,rz,h] of HILLS){const p=(X-hx)/rx,q=(Z-hz)/rz,e=p*p+q*q;if(e<7)w+=h*d*exp(-e)}
 for(const [ax,az,bx,bz,r0,h] of BANDS){const dx=bx-ax,dz=bz-az,t=sat(((X-ax)*dx+(Z-az)*dz)/(dx*dx+dz*dz)),p=(X-ax-dx*t)/r0,q=(Z-az-dz*t)/r0,e=p*p+q*q;if(e<7)w+=h*d*exp(-e)*(.35+.65*sin(PI*t))}
 return [X,Z,w+off*d]
}
const along0=x=>{let a=0,b=11;for(let i=0;i<24;i++){const m=(a+b)/2;curve(TRUNK,m)[0]<x?a=m:b=m}return (a+b)/2}

// ---- the head of the horse, grown from its bones in the plane of the head
const face3=(h,v,s)=>[POLL[0]+E1[0]*h+E2[0]*v,POLL[1]+E1[1]*h+E2[1]*v,s]
const SKULL=(()=>{const L=(a,b,...r)=>lump(face3(...a),face3(...b),...r),W=(a,b,...r)=>twin(face3(...a),face3(...b),...r);return [
 L([-.125,-.437,0],[-.02,-.13,0],[.170,.104],[.112,.070],.02),L([.0,-.038,0],[.15,-.045,0],[.058,.056],[.070,.080],.03),L([.14,-.036,0],[.52,-.034,0],[.057,.058],[.034,.033],.03),
 L([.18,-.080,0],[.48,-.064,0],[.074,.058],[.050,.038],.03),...W([.09,-.050,.058],[.19,-.060,.064],[.036,.030],[.030,.024],.02),
 ...W([.085,-.150,.030],[.185,-.132,.036],[.068,.030],[.080,.032],.022),...W([.22,-.158,.028],[.45,-.104,.018],[.038,.019],[.026,.018],.03),
 L([.50,-.050,0],[.578,-.054,0],[.046,.044],[.042,.043],.03),...W([.535,-.016,.033],[.584,-.030,.038],[.020,.015],[.026,.016],.014),L([.594,-.062,0],[.606,-.066,0],[.026,.034],[.022,.030],.02),L([.525,-.120,0],[.572,-.116,0],[.018,.026],[.020,.025],.014),
 ...W([.17,-.086,.075],[.31,-.080,.055],.009,.007,.016), // the sharp edge below the eye
 ...W([.122,-.040,.080],[.146,-.050,.079],[.024,.021],[.022,.020],.012), // the eye under its lids
 ...W([.075,-.022,.074],[.088,-.026,.074],.013,.013,.022,true),...W([.26,-.112,.064],[.40,-.092,.050],.010,.010,.03,true),...W([.578,-.016,.056],[.594,-.036,.052],[.011,.014],[.010,.014],.008,true),...W([.02,-.10,.082],[.06,-.19,.072],.012,.012,.03,true)]})()
const skullLine=h=>face3(h,mix(-.098,-.064,smooth(.12,.5,h)),0)
// A place on the head: h down the face, a = angle from the forehead round the side y
const onSkull=(h,a,y,off=0)=>{const c=skullLine(h),D=[E2[0]*cos(a),E2[1]*cos(a),y*sin(a)],[r]=meet(SKULL,c,D,.21),p=add(c,D,r),n=slope(SKULL,p);return [add(p,n,off),n]}

// ---- the rider: silks, breeches, boots
const between=(a,b,t,o=[0,0,0])=>a.map((v,i)=>mix(v,b[i],t)+o[i])
const SILK=[lump([-.118,1.962,0],[.02,2.008,0],[.086,.116],[.101,.138],.03),lump([.02,2.008,0],[.18,2.046,0],[.101,.138],[.104,.152],.03),lump([.17,2.056,0],[.268,2.082,0],[.084,.160],[.056,.128],.04),lump([.27,2.080,0],[.330,2.100,0],[.058,.066],[.053,.056],.03),
 ...twin(SHOULDER,between(SHOULDER,ELBOW,.5,[-.006,0,.008]),.064,.053,.045),...twin(between(SHOULDER,ELBOW,.5,[-.006,0,.008]),ELBOW,.053,.045,.03),...twin(ELBOW,between(ELBOW,WRIST,.45,[0,-.004,.004]),.046,.045,.02),...twin(between(ELBOW,WRIST,.45,[0,-.004,.004]),WRIST,.045,.029,.02)]
const VEST=[...SILK.slice(0,4),...twin([.200,2.046,.085],[.214,2.040,.128],[.066,.060],[.058,.050],.04)] // the same without its sleeves, which are sewn into it at the armhole
const THIGH=between(HIP,KNEE,.48,[-.010,.012,.022])
const BREECHES=[lump([-.112,1.962,0],[-.210,1.946,0],[.078,.110],[.083,.112],.03),...twin([-.243,1.926,.054],[-.196,1.908,.072],[.074,.068],[.074,.068],.035),...twin(HIP,THIGH,.075,.068,.05),...twin(THIGH,KNEE,.070,.051,.03),...twin(KNEE,[.098,1.668,.212],.051,.047,.02)]
const CALF=[.050,1.592,.236],BOOT=[...twin([.106,1.684,.210],CALF,.049,.052,.02),...twin(CALF,ANKLE,.052,.036,.03),...twin(ANKLE,[-.112,1.362,.284],.036,.033,.025),...twin([-.082,1.376,.285],[.026,1.345,.298],[.034,.034],[.021,.040],.03),...twin([.026,1.345,.298],[.094,1.350,.304],[.021,.040],[.015,.024],.02),...twin([-.122,1.338,.285],[-.108,1.334,.285],[.012,.027],[.012,.027],.006)]
const NECK=[lump([.27,2.080,0],[.430,2.128,0],[.054,.055],[.052,.052],.02)]
const BODY=[...SILK,...BREECHES,...BOOT,...NECK,lump([.45,2.15,0],[.48,2.17,0],[.10,.08],[.10,.08])],HORSE=[lump([-.62,1.33,0],[.0,1.29,0],[.27,.23],[.26,.25]),lump([.0,1.29,0],[.42,1.31,0],[.27,.25],[.31,.20]),lump([.45,1.35,0],[1.2,1.72,0],[.27,.16],[.11,.07]),lump([1.36,1.75,0],[1.72,1.47,0],[.12,.08],[.06,.05])]
const near2=(L,p,x,y,z)=>{let d=9;for(const l of L){const e=far(l,p[0]+x,p[1]+y,p[2]+z);if(e<d)d=e}return d}
// How much open sky a place sees: 1 all of it, 0 none
const open=(p,n,L)=>{let o=1;for(const [d,w] of [[.025,.16],[.06,.26],[.13,.30],[.26,.28]])o-=w*(1-sat(near2(L,p,n[0]*d,n[1]*d,n[2]*d)/d));return sat(o)}
// Slots of colour: 0 coat, 1 hair, 2 silks, 3 cap, 4 breeches, 5 strap, 6 skin, 7 saddle cloth, 8 hoof, 9 steel, 10 lens, 11 eye of the horse, 12 sleeves, 13 turf, 14 boot, 15 fleece, 16 rubber, 17 white web
// Parts that move: 0 trunk, 1 neck and head, 2 tail, 3-6 legs, 7 rider, 8 clods, 9 reins, 10 rider's arms, 11 his head, 12-13 ears, 14 noseband of fleece, 15 blinkers
function raceGeometry(q=1){
 const pos=[],nor=[],uv=[],bone=[],see=[],ix=[],R=rng(31);let n=0
 const fine=q>.7,M=k=>fine?k:max(6,round(k*(q>.3?.55:.46))),Z=k=>fine?k:max(2,round(k*(q>.3?.5:.4)))
 // A net of points, rows by columns. tag gives part, colour, place and freedom of each; N its normals, if the shape knows them better than the net.
 // A leg is shaped as if it hung straight down (Q) and folded later. twice = the same again on the other side.
 const net=(P,tag,{ring=false,Q=P,tex,out=0,lean,N:own,sky,twice=false}={})=>{
  const rows=P.length,C=P[0].length,g=(i,j)=>Q[max(0,min(rows-1,i))][ring?(j+C-1)%(C-1):max(0,min(C-1,j))],d=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],N=[],G=[];let sum=0
  for(let i=0;i<rows;i++){const m=[0,1,2].map(k=>Q[i].reduce((t,p)=>t+p[k],0)/C);for(let j=0;j<C;j++){const v=unit(cross(d(g(i+1,j),g(i-1,j)),d(g(i,j+1),g(i,j-1))));G.push(v);sum+=own?dot(v,own[i][j]):out?v[2]*out:dot(v,d(Q[i][j],m))}}
  const f=sum<0?-1:1;for(let i=0;i<rows;i++)for(let j=0;j<C;j++)N.push(own?own[i][j]:G[i*C+j].map(v=>v*f))
  for(const y of twice?[1,-1]:[1]){const base=n,w=f*y
   for(let i=0;i<rows;i++)for(let j=0;j<C;j++){let v=N[i*C+j];const p=P[i][j],leg=Q!==P,t=tag(i,j,y);if(lean){const k=lean(i),a=k*smooth(-.1,.7,v[2]*sign(k));v=unit([v[0]*(1-abs(a)),v[1]*(1-abs(a)),v[2]*(1-abs(a))+a])}
    pos.push(p[0],p[1],p[2]*y);nor.push(v[0],v[1]*(leg?-1:1),v[2]*y);uv.push(...(tex?tex(i,j,y):[j/(C-1),i/(rows-1)]));bone.push(...t);see.push(sky?sky[i][j]:t[4]??.95);bone.length=n*4+4;n++}
   for(let i=0;i<rows-1;i++)for(let j=0;j<C-1;j++){const a=base+i*C+j,b=a+C;w>0?ix.push(a,b,b+1,a,b+1,a+1):ix.push(a,b+1,b,a,a+1,b+1)}}
 }
 const turn=(m,fn)=>Array.from({length:m+1},(_,j)=>fn(j===m?0:j/m*TAU))
 // A skin over lumps: rings round the line K, each point of it [x,y,z,reach]; cap closes the end like a ball, cap0 the beginning. The angle starts at the upper side.
 const skin=(L,K,rows,m,tag,{fold,cap=[],cap0=[],twice=false,round0=BODY,tex}={})=>{
  const P=[],N=[],S=[],T0=[];let l=0,last=null
  const add1=(c,t,tilt)=>{const V=unit([-t[0]*t[2],-t[1]*t[2],1-t[2]*t[2]]),W=cross(V,t),p=[],w=[],o=[],ct=cos(tilt),st=sin(tilt)
   for(let j=0;j<=m;j++){if(j===m){p.push(p[0]);w.push(w[0]);o.push(o[0]);break}const g=j/m*TAU,a=cos(g)*ct,b=sin(g)*ct,D=[W[0]*a+V[0]*b+t[0]*st,W[1]*a+V[1]*b+t[1]*st,W[2]*a+V[2]*b+t[2]*st],[r,hit]=meet(L,c,D,c[3]);let v=add(c,D,r),e=hit?slope(L,v):D;if(fold)v=add(v,e,fold(v,g,P.length,l));p.push(v);w.push(e);o.push(hit?open(v,e,round0):.3)}
   P.push(p);N.push(w);S.push(o);T0.push(l+tilt*.05)}
  const at=s=>{const c=curve(K,s),a=curve(K,max(0,s-.06)),b=curve(K,min(K.length-1,s+.06));return [c,unit(add(b,a,-1).slice(0,3))]}
  {const [c,t]=at(rows[0]);for(const e of cap0)add1(c,t,-e)}
  for(const s of rows){const [c,t]=at(s);if(last)l+=hypot(c[0]-last[0],c[1]-last[1],c[2]-last[2]);last=c;add1(c,t,0)}
  {const [c,t]=at(rows[rows.length-1]);for(const e of cap)add1(c,t,e)}
  net(P,(i,j,y)=>tag(i/(P.length-1),j/m,y,P[i][j]),{ring:true,N,sky:S,twice,tex:tex||((i,j)=>[j/m,T0[i]])})
 }
 // ---- trunk and neck
 const row=[0,.25,.5,.75,1,1.25,1.5,...steps(2,16.6,Z(46)).filter(s=>s!==2)],stiff=s=>sat(curve(TRUNK,min(s,17))[6]),m0=M(30)
 net(row.map(s=>turn(m0,a=>flank(s,a))),(i,j)=>{const w=stiff(row[i]),c=cos(j/m0*TAU);return [w>.001?1:0,0,w,0,(1-.62*smooth(-.15,-.95,c))*(1-.45*smooth(.55,.98,c)*smooth(4.6,5.6,row[i])*smooth(10.6,9.6,row[i]))]},{ring:true})
 // ---- head
 {const m=M(30),hs=[...steps(-.075,.535,Z(26)).map(h=>[skullLine(h),0]),...(fine?[.3,.6,.9,1.2,1.45,1.57]:[.5,1.1,1.57]).map(t=>[face3(.535,-.066,0),t])],P=[],N=[]
  for(const [c,t] of hs){const p=[],w=[],ct=cos(t),st=sin(t);for(let j=0;j<=m;j++){if(j===m){p.push(p[0]);w.push(w[0]);break}const g=j/m*TAU,D=[E2[0]*cos(g)*ct+E1[0]*st,E2[1]*cos(g)*ct+E1[1]*st,sin(g)*ct],[r,hit]=meet(SKULL,c,D,.215),v=add(c,D,r);p.push(v);w.push(hit?slope(SKULL,v,.003):D)}P.push(p);N.push(w)}
  net(P,(i,j)=>[1,0,1,0,1-.5*smooth(.25,-.9,cos(j/m*TAU))],{ring:true,N})}
 const eye=[.136,-.047],[re]=meet(SKULL,face3(...eye,0),[0,0,1],.2),E0=face3(...eye,re-.0112)
 {const ball=(r,a,t)=>{const s=sin(t)*r;return [E0[0]+(E1[0]*cos(a)*1.12+E2[0]*sin(a))*s,E0[1]+(E1[1]*cos(a)*1.12+E2[1]*sin(a))*s,E0[2]+cos(t)*r]}
  net(steps(0,1.35,Z(5)).map(t=>turn(M(12),a=>ball(.0192,a,t))),()=>[1,11,1,0,1],{ring:true,out:1,twice:true})
  if(fine)for(const [a0,a1,t0] of [[-.25,3.35,.80],[3.35,6.0,1.02]])net([0,.35,1].map(e=>steps(a0,a1,10).map(a=>ball(.0192+(e===0?.0008:e<1?.0044:.001),a,mix(t0+.35*(1-abs(sin((a-a0)/(a1-a0)*PI))),1.75,e)))),()=>[1,0,1,0,.7],{out:1,twice:true})}
 // Ears: a leaf rolled into a cone, open to the front and the side
 {const b=face3(-.004,.006,.036),ax=unit([-.30,.93,.16]),w=[0,.75,1,.86,.55,.02],L=.150;net(w.map((r,i)=>steps(-2.35,2.35,fine?8:5).map(a=>{const t=i/5,c=add(b,ax,L*t),k=.0265*r;return [c[0]-k*cos(a)*.8+.012*t*t,c[1]+k*cos(a)*.18,c[2]+k*sin(a)*.95-.010*t*t]})),(i,j,y)=>[y>0?12:13,0,i/5,0,.9],{twice:true,out:1,tex:(i,j)=>[j/8,i/5]})}
 // ---- hair in narrow tufts of strands, each with its own way in the wind
 const tuft=(at,k,wide,part,place)=>{const P=[],N=[];for(let i=0;i<=k;i++){const t=i/k,[c,e,nn]=at(t),b=wide*(1-.35*t*t);P.push([-1,1].map(s=>add(c,e,s*b)));N.push([nn,nn])}const id=R()*40;net(P,i=>[part,1,place?.(i/k)??1,.05+.95*(i/k),.65+.35*(i/k)],{N,tex:(i,j)=>[id+j,i/k]})}
 for(let i=0,k=fine?118:34;i<k;i++){const s=mix(10.9,17.1,(i+R()*.9)/k),y=R()<.72?-1:1,p0=flank(s,.05*y*R()),L=(.10+.08*R())*(s>16.2?.8:1)*(s<11.6?.75:1),up=.16+.50*R(),z=y*(.10+.30*R()),d0=stiff(s)
  tuft(t=>{const c=[p0[0]-L*(.80*t+.12*t*t),p0[1]+L*(up*t-.62*t*t)-.006,p0[2]+L*z*t],e=unit([.62*(up-1.24*t),1,0]);return [c,[-e[0]*.3-.62,e[1]*.72,.10*y],unit([-.25,.55,.80*y])]},fine?4:2,(.021+.010*R())*(fine?1:1.35),1,()=>d0)}
 for(let i=0,k=fine?7:3;i<k;i++){const z=(i/(k-1)-.5)*.055,L=.10+.04*R();tuft(t=>[face3(.004+L*.55*t-.10*t*t,.030+L*(.45*t-.40*t*t),z*(1+.8*t)),[.004,.003,.013],unit([.3,.9,z*6])],3,1,1,()=>1)}
 net([[-.905,1.462,.024],[-1.0,1.474,.029],[-1.09,1.476,.024],[-1.17,1.455,.012]].map(([x,z,r])=>turn(M(10),a=>[x-r*.25*cos(a),z+r*cos(a),r*sin(a)])),i=>[2,1,i*.08,0,.7],{ring:true})
 {const way=[[-.93,1.468,.020],[-1.02,1.478,.034],[-1.16,1.468,.052],[-1.33,1.410,.072],[-1.52,1.315,.088],[-1.72,1.205,.098],[-1.92,1.100,.100],[-2.10,1.015,.094],[-2.26,.950,.080]]
  for(let i=0,k=fine?38:13;i<k;i++){const a=R()*TAU,r=sqrt(R()),l=.62+.38*R(),w=R()*6;tuft(t=>{const [x,z,b]=curve(way,t*l*8),c=curve(way,min(8,t*l*8+.1)),tx=unit([c[0]-x,c[1]-z,0]),g=a+.5*sin(t*3+w),o=b*r;return [[x-tx[1]*o*cos(g),z+tx[0]*o*cos(g)+.010*sin(t*9+w),o*sin(g)],[tx[1]*sin(g)*-1,tx[0]*sin(g),-cos(g)*.55],unit([0,.45+cos(g)*.6,sin(g)+.001])]},fine?8:4,(.015+.010*R())*(fine?1:1.9),2,t=>t*l)}}
 // ---- tack. Straps lie on the skin along a row of places; both sides at once
 const lay=(list,w,part,slot,{thick=.0035,k=fine?3:1,place=1}={})=>{ // list: [point, normal] on the left side
  const K=list.map(([p,m])=>[...p,...m]),S=steps(0,K.length-1,(K.length-1)*k).map(s=>curve(K,min(s,K.length-1.0001)));let l=0;const L=S.map((s,i)=>i?l+=hypot(s[0]-S[i-1][0],s[1]-S[i-1][1],s[2]-S[i-1][2]):0)
  const P=S.map((s,i)=>{const a=S[max(0,i-1)],b=S[min(S.length-1,i+1)],m=unit(s.slice(3)),x=unit(cross(unit([b[0]-a[0],b[1]-a[1],b[2]-a[2]]),m));return [[-1,-.002],[-.86,thick],[.86,thick],[1,-.002]].map(([e,o])=>[0,1,2].map(q=>s[q]+x[q]*w*e+m[q]*o))}),N=S.map(s=>{const m=unit(s.slice(3));return [m,m,m,m]})
  net(P,()=>[part,slot,place,0,.85],{N,twice:true,tex:(i,j)=>[[0,.07,.93,1][j],L[i]]})}
 const H=(h,a,off=.002)=>onSkull(h,a,1,off),HN=(l,...r)=>lay(l.map(([h,a,o])=>H(h,a,o)),...r)
 HN([[.355,0],[.352,.5],[.350,1.0],[.348,1.6],[.350,2.2],[.352,2.8],[.353,PI]],.0125,1,5) // noseband
 HN([[.028,0],[.030,.45],[.036,.9],[.040,1.25]],.010,1,5) // browband
 HN([[-.028,0],[-.020,.5],[.010,.95],[.050,1.35],[.12,1.62],[.22,1.72],[.33,1.74],[.42,1.74],[.462,1.76]],.0085,1,5) // cheek piece
 HN([[-.028,.6],[-.010,1.1],[.018,1.5],[.045,1.85],[.075,2.2]],.007,1,5) // throat lash
 const bit=H(.478,1.80,.006)[0];net(steps(0,TAU,M(16)).map(a=>[0,1,2,3,4].map(j=>{const g=j/4*TAU,r=.0290+.0033*cos(g);return [bit[0]+(E1[0]*cos(a)+E2[0]*sin(a))*r,bit[1]+(E1[1]*cos(a)+E2[1]*sin(a))*r,bit[2]+.004+.0033*sin(g)]})),()=>[1,9,1,0,.9],{twice:true,out:1})
 net([0,1,2].map(i=>[[-.0045,0],[0,.005],[.0045,0]].map(([e,o])=>add(add(bit,[E1[0]*.014*(i-2)*-1,E1[1]*.014*(i-2)*-1,-.012*(2-i)]),[E2[0]*e,E2[1]*e,o]))),()=>[1,9,1,0,.6],{out:1,twice:true})
 // some wear a noseband of fleece, some blinkers
 net(steps(.245,.350,fine?6:3).map((h,i,l)=>{const t=i/(l.length-1),o=.004+.026*sqrt(max(0,1-(2*t-1)**2));return turn(M(18),a=>onSkull(h,a,1,o)[0])}),()=>[14,15,1,0,.9],{ring:true,tex:(i,j)=>[j/18*.42,i*.02]})
 {const m=fine?7:4;net(steps(.0,.235,fine?8:4).map(h=>steps(.55,2.3,m).map(a=>{const [p,w]=onSkull(h,a,1,.0035);return p})),()=>[15,2,1,0,.8],{out:1,twice:true,tex:(i,j)=>[.03+j*.02,.05+i*.03]})
  net(steps(-1.35,1.35,fine?8:5).map(g=>[0,.5,1].map(t=>{const c=[eye[0]-.040*cos(g),eye[1]+.046*sin(g)];return face3(c[0]+.050*t*t,c[1]+.012*t*sin(g),re+.004+.042*sin(t*PI*.55)*cos(g*.75))})),(i,j)=>[15,16,1,0,.9-.2*j],{out:1,twice:true})}
 // ---- saddle, cloth, girth and breastplate
 const X0=along0(-.44),X1=along0(.17),hem=f=>1.47+.05*sin(f*7),cloth=(f,a,o=0)=>{const drop=sat((a-.75)/.7);return flank(mix(X0,X1,f),(a+.05*sin(f*7)*a*.7),(fine?.017:.026)+o+.010*smooth(.5,1.2,a)*smooth(.45,.1,f)+.009*drop*sin(f*15+a*2.2)*smooth(0,.12,f)*smooth(1,.88,f)+.005*sin(f*31+a*5)*drop*drop+.010*drop*drop*smooth(.35,0,f))}
 {const F=steps(0,1,Z(16)),A=steps(.04,1,Z(9));net(F.map(f=>A.map(a=>cloth(f,a*hem(f)))),(i,j)=>[0,7,0,.9*smooth(.55,1,A[j])*smooth(1,.25,F[i]),1-.55*smooth(.62,.0,A[j])],{out:1,twice:true,tex:(i,j,y)=>[y>0?F[i]:1-F[i],1-A[j]]})
  net(F.map(f=>[.005,-.012].map(o=>cloth(f,hem(f),o))),i=>[0,17,0,.9*smooth(1,.25,F[i]),.7],{out:1,twice:true});for(const f of [0,1])net(A.map(a=>[.005,-.012].map(o=>cloth(f,a*hem(f),o))),(i)=>[0,17,0,f?0:.9*smooth(.55,1,A[i]),.7],{out:1,twice:true})}
 net(steps(-.20,.12,Z(6)).map(x=>steps(.20,1.0,Z(6)).map(a=>flank(along0(x+(a-.6)*.12),a,(fine?.029:.048)+.006*sin((x+.2)*9)))),()=>[0,14,0,0,.45],{out:1,twice:true,tex:(i,j)=>[i/6,j*.05]}) // flap
 lay(steps(.95,PI,9).map(a=>{const s=along0(.075-.02*a),p=flank(s,a,.012+.014*smooth(1.6,1.0,a)),o=flank(s,a,.05);return [p,unit(add(o,p,-1))]}),.036,0,17,{place:0,k:1})
 {const on=(s,a,o=.004)=>{const p=flank(s,a,o),r=flank(s,a,o+.03);return [p,unit(add(r,p,-1))]};lay([on(7.9,1.02),on(8.6,1.18),on(9.3,1.42),on(10.1,1.72),on(10.9,2.05),on(11.5,2.4),on(11.76,2.75),on(11.82,3.0),on(11.82,PI)],.013,0,5,{place:0});lay([on(10.1,.30),on(10.35,.75),on(10.75,1.35),on(11.12,1.90),on(11.20,2.21)],.010,0,5,{place:0})}
 {const K=[[-.30,1.606,0,.16],[-.24,1.612,0,.16],[-.10,1.600,0,.17],[.03,1.604,0,.16],[.11,1.628,0,.12]],L=[lump([-.28,1.612,0],[-.10,1.590,0],[.024,.10],[.022,.118],.03),lump([-.10,1.590,0],[.10,1.622,0],[.022,.118],[.036,.062],.03),lump([.09,1.632,0],[.12,1.640,0],[.024,.030],[.016,.022],.02)];skin(L,K,steps(0,4,Z(12)),M(16),()=>[0,14,0,0],{cap:[.6,1.2,1.57],cap0:[1.57,1.0,.5]})}
 // ---- legs: rings along the chain of joints: place, half depth, half width, how far forward; tendon = the hollow before the cord behind the cannon bone
 const more=(T0,k)=>{const T1=T0.map(r=>[...r,0].slice(0,4)),o=[];for(let i=0;i<T1.length-1;i++)for(let e=0;e<k;e++)o.push(curve(T1,i+e/k));o.push(T1[T1.length-1]);return o}
 const hang=(part,y,T1,slot,m,pull)=>{const S=T1.map(([t,a,b,o=0])=>{const cord=pull?pull(t):0;return turn(m,g=>{const e=(cos(g)+.45)/.28,k=1-cord*exp(-e*e);return [o+a*cos(g)*k,t,b*sin(g)*k]})})
  net(S.map(r=>r.map(([x,,z])=>[x,0,y+z])),i=>[part,slot,T1[i][0],0,.9],{ring:true,lean:i=>sign(y)*.58*(1-smooth(.15,.85,T1[i][0])),Q:S.map(r=>r.map(([x,t,z])=>[x,-t*.37,z])),tex:(i,j)=>[((j/m)+.5)%1.0001,T1[i][0]*.37]})}
 const hind=[[-.42,.17,.055,-.02],[-.2,.236,.088,-.035],[.05,.262,.108,-.045],[.3,.256,.117,-.040],[.55,.222,.116,-.028],[.8,.176,.104,-.010],[1,.134,.088,.014],[1.2,.104,.072,.006],[1.42,.076,.055,-.002],[1.62,.058,.040,-.010],[1.78,.058,.036,-.018],[1.88,.064,.038,-.022],[1.96,.064,.041,-.020],[2.05,.055,.040,-.012],[2.15,.045,.034,-.006],[2.35,.036,.025],[2.65,.034,.024],[2.82,.038,.029],[2.94,.045,.035,-.003],[3.04,.046,.036,-.004],[3.16,.037,.030,.000],[3.34,.029,.026,.002],[3.50,.035,.033,.005],[3.58,.039,.036,.007]]
 const fore=[[-1.0,.075,.045],[-.8,.115,.086],[-.6,.142,.098],[-.4,.152,.094],[-.2,.142,.084],[0,.124,.074],[.2,.104,.073,.004],[.42,.082,.061,.002],[.65,.060,.046],[.80,.049,.037,.001],[.90,.053,.045,.005],[.98,.057,.050,.007],[1.06,.053,.047,.004],[1.14,.041,.035],[1.26,.034,.026],[1.5,.032,.022],[1.72,.033,.023],[1.84,.040,.030,-.002],[1.94,.046,.035,-.004],[2.03,.045,.035,-.004],[2.16,.035,.029,.000],[2.36,.029,.026,.003],[2.52,.035,.033,.006],[2.60,.038,.035,.008]]
 const foot=(part,y,t0,t1)=>{const t=f=>mix(t0,t1,f),m=M(14),S=[[t(0),.037,.035,.008],[t(.12),.043,.040,.009],[t(.55),.050,.046,.016],[t(1),.057,.051,.022]];hang(part,y,S,8,m);const z=S[3],flat=(l,slot)=>net(l.map(([f,e])=>turn(m,g=>[z[3]+z[1]*f*cos(g),0,y+z[2]*f*sin(g)])),i=>[part,slot(i),z[0]+l[i][1],0,.4],{ring:true,Q:l.map(([f],i)=>turn(m,g=>[z[3]+z[1]*f*cos(g),-9-i*.001,z[2]*f*sin(g)]))});flat([[1.01,0],[1.02,.035],[.76,.036],[.74,.004]],()=>9);flat([[.76,-.004],[.4,-.03],[0,-.03]],()=>8)} // the shoe is a rim of light metal
 {const m=M(14),k=fine?2:1,cord=(a,b)=>t=>.24*smooth(a,a+.14,t)*smooth(b,b-.10,t);for(const [p,y] of [[3,.155],[4,-.155]]){hang(p,y,more(hind,k),0,m,cord(2.12,2.92));foot(p,y,3.57,4)}for(const [p,y] of [[5,.14],[6,-.14]]){hang(p,y,more(fore,k),0,m,cord(1.14,1.86));foot(p,y,2.59,3)}}
 // ---- the rider: silks over a body protector, breeches, boots
 skin(VEST,[[-.146,1.955,0,.19],[-.09,1.975,0,.19],[-.02,1.997,0,.20],[.05,2.014,0,.20],[.12,2.031,0,.20],[.18,2.046,0,.20],[.245,2.072,0,.20],[.30,2.090,0,.15],[.336,2.102,0,.09]],steps(0,8,Z(26)),M(34),(t,a)=>[7,2,1,smooth(.08,.22,t)*smooth(.80,.45,t)*(.30+.70*smooth(-.1,.8,cos(a*TAU)))],{round0:[...BODY,...HORSE],
  fold:(p,g,i,l)=>{const up=cos(g);return -.016*smooth(.03,.0,l)+smooth(.0,.05,l)*(.020*smooth(.24,.07,l)*(.45+.55*up)+.0065*smooth(.40,.2,l)*sin(l*66+1.4*sin(g*2))*(.4+.6*up)+.0050*smooth(.36,.2,l)*sin(g*6+l*15))}}) // it hangs a little over the waistband
 skin(NECK,[[.285,2.084,0,.1],[.35,2.104,0,.1],[.44,2.130,0,.1]],steps(0,2,Z(8)),M(16),()=>[7,6,1,0],{})
 skin([lump([.29,2.086,0],[.345,2.103,0],[.060,.063],[.0555,.0575],.02)],[[.322,2.096,0,.1],[.346,2.104,0,.1]],steps(0,1,2),M(18),()=>[7,2,1,0],{fold:(p,g,i)=>i===2?-.007:.0005,cap:[1.2],tex:(i,j)=>[j/18,9]}) // collar
 skin(SILK,[[.196,2.046,.078,.10],[.216,2.038,.128,.105],[...SHOULDER,.105],[...between(SHOULDER,ELBOW,.5,[-.004,0,.008]),.095],[...ELBOW,.085],[...between(ELBOW,WRIST,.5,[0,-.004,.003]),.075],[...WRIST,.06]],steps(0,6,Z(30)),M(18),(t,a,y,p)=>[10,12,sat((p[0]-.24)/.30)*smooth(2.05,1.86,p[1]),.55*smooth(.2,.35,t)*smooth(.98,.75,t)],{twice:true,round0:[...BODY,...HORSE],
  fold:(p,g,i,l)=>-.014*smooth(.090,.045,l)+(.004+.0068*sin(l*58+2.3*g+sin(l*23+g)))*smooth(.09,.16,l)*smooth(.56,.46,l)+.0056*sin(l*112-g*2)*exp(-(((l-.335)/.055)**2))*(.5-.5*cos(g))-.004*smooth(.555,.58,l)})
 skin(BREECHES,[[-.098,1.968,0,.20],[-.15,1.958,0,.20],[-.20,1.945,0,.21],[-.25,1.930,0,.21],[-.275,1.922,0,.20]],steps(0,4,Z(10)),M(30),()=>[7,4,1,0],{cap:fine?[.25,.5,.75,1,1.25,1.57]:[.5,1.1,1.57],round0:[...BODY,...HORSE],
  fold:(p,g)=>-.012*exp(-((p[2]/.014)**2))*smooth(-.29,-.335,p[0])}) // the seat
 skin(BREECHES,[[-.235,1.925,.052,.125],[...HIP,.125],[...THIGH,.12],[...KNEE,.095],[.094,1.660,.212,.075]],steps(.15,4,Z(22)),M(20),(t)=>[7,4,mix(1,.35,t),0],{twice:true,round0:[...BODY,...HORSE],fold:(p,g,i,l)=>.0022*sin(l*88+g*2)*exp(-(((l-.41)/.05)**2))-.016*smooth(1.704,1.676,p[1]+.25*(p[0]-.1))})
 skin(BOOT,[[.114,1.700,.206,.075],[.086,1.654,.218,.08],[...CALF,.08],[-.018,1.500,.258,.07],[...ANKLE,.06],[-.100,1.376,.283,.05]],steps(0,5,Z(24)),M(16),t=>[7,14,mix(.35,0,sat(t*1.4)),0],{twice:true,round0:[...BODY,...HORSE],fold:(p,g,i,l)=>.0045*smooth(.085,.075,l)+.0025*exp(-(((l-.078)/.006)**2))+.0022*sin(l*150+g)*exp(-(((l-.335)/.035)**2))})
 skin(BOOT,[[-.098,1.356,.284,.05],[-.05,1.356,.289,.055],[.026,1.345,.298,.055],[.086,1.350,.303,.04]],steps(0,3,Z(10)),M(14),()=>[7,14,0,0],{twice:true,cap:[.5,1,1.57],cap0:[1.57,1,.5],round0:[...BODY,...HORSE],tex:(i,j)=>[j/14,.6+i*.01]})
 // the iron under the ball of the foot, and the leather it hangs on
 {const I=steps(0,1,M(18)).map(f=>{const a=f*TAU;return [.020+.012*cos(a),1.362+.060*cos(a)*(cos(a)<0?.62:1),.298+.054*sin(a)]});net(I.map((c,i)=>turn(6,g=>{const a=i/(I.length-1)*TAU;return [c[0]+.013*cos(g),c[1]+.0045*sin(g)*cos(a)-0,c[2]+.0045*sin(g)*sin(a)]})),()=>[7,9,0,0,.9],{ring:true,twice:true})
  net([[.02,1.622,.262],[.030,1.52,.288],[.032,1.424,.298]].map(([x,y,z])=>[-1,0,1].map(e=>[x+.0085*e,y,z+(e?0:.003)])),()=>[7,5,0,0,.7],{out:1,twice:true})}
 // ---- hands closed round the reins: palm, four fingers bent over them, the thumb on top
 {const X=unit([.076,-.026,-.016]),S0=unit([0,-.42,.90]),S=unit(add(S0,X,-dot(S0,X))),Nn=cross(S,X),B=Nn[1]<0?Nn.map(v=>-v):Nn,h=(x,s,b)=>[0,1,2].map(i=>WRIST[i]+X[i]*x+S[i]*s+B[i]*b),place=()=>[10,6,1,0],tube=(K,m,k)=>skin(K.slice(1).map((c,i)=>lump(K[i].slice(0,3),c.slice(0,3),K[i][3],c[3],.004)),K.map(c=>[...c.slice(0,3),c[3]*2]),steps(0,K.length-1,k),m,place,{twice:true,cap:fine?[.7,1.57]:[1.57],round0:[...BODY,lump(h(.03,0,-.01),h(.07,0,-.02),[.02,.035],[.02,.035])]})
  tube([[...h(-.02,0,0),.0255],[...h(.02,.002,.002),.0275],[...h(.052,.002,.004),.031],[...h(.080,.002,-.004),.026]],M(12),Z(6))
  if(fine)for(let i=0;i<4;i++){const s=(i-1.5)*.0185+.002,k=[.96,1,.97,.86][i];tube([[...h(.066,s,.010),.0098],[...h(.066+.026*k,s,.004),.0100],[...h(.066+.031*k,s,-.018),.0092],[...h(.066+.012*k,s,-.033),.0084],[...h(.052,s,-.030),.0078]],7,8)}
  else tube([[...h(.066,0,.008),.024],[...h(.094,0,-.006),.022],[...h(.080,0,-.028),.020]],7,3)
  tube([[...h(.018,-.028,-.004),.0125],[...h(.046,-.036,-.008),.0118],[...h(.070,-.030,-.018),.0108],[...h(.086,-.018,-.026),.0090]],7,Z(6))}
 // ---- his head. f forwards, u up, s to the side, from the middle between the ears
 const cb=cos(LOOK),sb=sin(LOOK),on=(f,u,s)=>[HEAD[0]+f*cb-u*sb,HEAD[1]+f*sb+u*cb,s],G=(x,m,w)=>exp(-(((x-m)/w)**2))
 // up, front, half width, back
 const SHAPE=[[-.118,.036,.012,.008],[-.110,.062,.024,.020],[-.099,.0805,.0335,.032],[-.086,.0825,.0430,.044],[-.076,.0795,.0490,.053],[-.066,.0835,.0535,.060],[-.058,.0835,.0565,.065],[-.049,.0865,.0590,.070],[-.040,.0855,.0612,.074],[-.028,.0835,.0640,.080],[-.014,.0815,.0675,.086],[.000,.0790,.0690,.090],[.012,.0765,.0692,.092],[.026,.0850,.0700,.094],[.042,.0880,.0710,.095],[.07,.088,.072,.096]],NOSE=[[-.047,0,.010],[-.0425,.009,.0125],[-.037,.0195,.0125],[-.030,.0240,.0105],[-.022,.0205,.0085],[-.010,.0150,.0075],[.004,.0100,.0075],[.014,.0060,.008],[.026,0,.010]]
 const pick=(T1,u)=>{let i=0;while(i<T1.length-2&&u>T1[i+1][0])i++;return curve(T1,min(T1.length-1.0001,i+sat((u-T1[i][0])/(T1[i+1][0]-T1[i][0]))))}
 const skinAt=(a,u,off=0)=>{const [,F,W,B]=pick(SHAPE,u),c=cos(a),d=sin(a),e=c>0?.84:1;let f=(c>0?F:B)*sign(c)*abs(c)**e,s=W*sign(d)*abs(d)**(c>0?.90:.95);const o=abs(s),front=c>0?1:0
  if(front){if(u>-.047&&u<.026){const [,h,w]=pick(NOSE,u);f+=h*G(s,0,w)+.0045*G(o,.0125,.0050)*G(u,-.0365,.0065)}
   f+=.0026*G(o,.0,.017)*G(u,-.0515,.0045)+.0030*G(o,0,.014)*G(u,-.0650,.0048)-.0030*G(o,0,.020)*G(u,-.0590,.0022)+.0045*G(o,0,.013)*G(u,-.096,.011)-.0085*G(o,.031,.014)*G(u,.008,.011)+.0030*G(o,.0,.03)*G(u,.029,.008)-.0030*G(o,.0245,.006)*G(u,-.055,.010)}
  const out=.0055*G(a>PI?TAU-a:abs(a),.92,.24)*G(u,-.011,.011)-.0040*G(a>PI?TAU-a:abs(a),1.02,.26)*G(u,-.046,.014)+.0035*G(a>PI?TAU-a:abs(a),1.45,.22)*G(u,-.066,.016)+off,L=hypot(c/F,d/W);return [f+out*c/F/L,u,s+out*d/W/L]}
 const onHead=(a,u,off)=>on(...skinAt(a,u,off))
 {const half=fine?[0,.055,.11,.17,.24,.32,.42,.54,.68,.84,1.02,1.22,1.46,1.75,2.1,2.55]:[0,.12,.26,.45,.75,1.15,1.7,2.4],A=[...half,PI,...half.slice(1).reverse().map(a=>TAU-a),TAU],Us=fine?[-.121,-.116,-.110,-.103,-.096,-.089,-.082,-.076,-.0705,-.066,-.062,-.059,-.056,-.052,-.048,-.044,-.040,-.036,-.032,-.027,-.021,-.014,-.006,.002,.010,.018,.027,.037,.05]:[-.120,-.108,-.092,-.078,-.066,-.058,-.049,-.042,-.036,-.029,-.020,-.006,.02,.05]
  net(Us.map((u,i)=>A.map(a=>{const p=skinAt(a,max(u,-.118));return i?on(...p):on(p[0]*.2,u,p[2]*.2)})),(i,j)=>[11,6,1,0,mix(.55,1,smooth(-.112,-.080,Us[i]))*mix(.72,1,smooth(.030,.0,Us[i]))],{ring:true,tex:(i,j)=>[A[j]/TAU,Us[i]]})
  // ear: rim, hollow, lobe
  if(fine)net([0,.35,.62,.84,1.0,1.12].map((r,i)=>turn(12,g=>{const u=-.008+.0305*r*sin(g)*(sin(g)<0?1.02:1)+.001,f=-.0135+(.0165-.003*sin(g)*(sin(g)<0?-1:0))*r*cos(g)-.004*sin(g)*r,p=skinAt(1.75,-.008);return on(f,u,abs(p[2])+[.0045,.0035,.0065,.0125,.0100,-.002][i]*(1-.25*cos(g)))})),(i)=>[11,6,1,0,[.35,.4,.65,1,.85,.6][i]],{ring:true,out:1,twice:true,tex:()=>[.27,-.008]})}
 // the skull cap: dome with its silk cover, a button on top, the soft peak
 const RIM=a=>{const c=cos(a);return c>0?mix(.012,.034,smooth(.1,.9,c)):mix(.012,-.030,smooth(.1,.9,-c))},dome=(a,t,off=0)=>{const u0=RIM(a),e=t*PI/2,c=cos(e),top=.148-u0,F=cos(a)>0?.124:.132,W=.101,r=c**.80;return on(-.006+(F+off)*cos(a)*r,u0+(top+off)*sin(e)**.92,(W+off)*sin(a)*r)}
 {const m=M(32),T1=fine?[-.06,0,.05,.14,.26,.39,.53,.67,.81,.93,1]:[0,.16,.36,.58,.8,1];net([-1,...T1].map((t,i)=>turn(m,a=>i===0?on(...(p=>[p[0]*.985,RIM(a)+.012,p[2]*.985])(skinAt(a,RIM(a)+.01,.002))):dome(a,max(0,t),t<0?-.004:.0016*sin(a*9+t*3)*smooth(.35,.05,t)))),i=>i===0?[11,16,1,0,.5]:[11,3,1,0,1],{ring:true,tex:(i,j)=>[j/m,i?T1[i-1]:-.2]})
  net([[1,0],[.8,.0055],[0,.0075]].map(([r,h])=>turn(M(10),a=>{const p=dome(0,1,0);return [p[0]+.0095*r*cos(a),p[1]+h-.001,.0095*r*sin(a)]})),()=>[11,3,1,0,1],{ring:true,out:0,tex:()=>[0,1]})
  const pk=steps(-1.10,1.10,M(14)),edge=[[0,.002],[.35,.003],[.75,.002],[1,0],[1,-.003],[.6,-.0025],[0,-.003]];net(pk.map(a=>edge.map(([r,h])=>{const b=dome(a,0,-.002),reach=.060*max(0,cos(a*1.36))**.55*r;return add([b[0]+reach*(.35+.65*cos(a))*cb,b[1]+reach*sb-.20*reach*reach/.06+h-.10*reach,b[2]+reach*sin(a)*.42],[0,0,0])})),(i,j)=>[11,3,1,0,j>3?.35:1],{out:0,N:pk.map(()=>edge.map((e,j)=>j<3?unit([.25,1,0]):j<5?unit([1,.1,0]):[0,-1,0])),tex:(i,j)=>[.02+.05*i/14,-.4]})}
 // straps of the cap meet below the ear and go under the chin
 const band=(list,w,slot,thick=.0016)=>lay(list.map(([a,u,o=0])=>{const p=onHead(a,u,.0015+o),r=onHead(a,u,.02+o);return [p,unit(add(r,p,-1))]}),w,11,slot,{thick})
 band([[1.24,.016,.003],[1.27,-.010],[1.30,-.036],[1.27,-.060],[1.16,-.080],[.98,-.098],[.72,-.110],[.35,-.116]],.0062,16);band([[2.02,.004,.004],[1.86,-.020],[1.62,-.042],[1.31,-.058]],.0055,16)
 {const c=onHead(1.265,-.062,.0035);net(turn(8,a=>a).map(a=>[-1,1].map(e=>[c[0]+.0085*cos(a)*(1+.18*e),c[1]+.0075*sin(a)*(1+.18*e),c[2]+.0016])),()=>[11,9,1,0,1],{out:1,twice:true})}
 // goggles: a curved lens in a rubber rim, a second pair waiting on the front of the cap
 const glass=(map,k)=>{const A=steps(-1.16,1.16,k),lo=a=>-.0165+.0125*exp(-((a/.15)**2))+.004*smooth(.8,1.16,abs(a)),hi=a=>.0335-.005*smooth(.7,1.16,abs(a)),L=(a,v,o=0)=>{const u=mix(lo(a),hi(a),v),b=smooth(1.18,.55,abs(a));return map((.0905+.0125*b+o)*cos(a)**.80*1-.0,u,(.0765+.004*b+o)*sign(a)*abs(sin(a))**.88)}
   net(steps(0,1,Z(5)).map(v=>A.map(a=>L(a,v))),()=>[11,10,1,0,1],{out:0,N:steps(0,1,Z(5)).map(v=>A.map(a=>unit([cos(a)*1.0,.55*(v-.5)*1.0+.05,sin(a)*.95]))),tex:(i,j)=>[j/k,i/Z(5)]})
   const loop=[...A.map(a=>[a,0]),...[.33,.67].map(v=>[1.16,v]),...[...A].reverse().map(a=>[a,1]),...[.67,.33].map(v=>[-1.16,v])];loop.push(loop[0]);net(loop.map(([a,v])=>{const c=L(a,v),back=L(a,v,-.017),up=v>.5?1:-1,e=v===0||v===1?up:0,z=v===0||v===1?0:sign(a);return [[0,.0028,.0022],[.0024,.0008,.0040],[0,-.0030,.0044],[-1,0,0]].map(([o,i,w])=>o===-1?back:[c[0]+o,c[1]+e*w,c[2]+z*w])}),(i,j)=>[11,16,1,0,j===3?.4:.9],{N:loop.map(([a,v])=>[0,1,2,3].map(j=>unit([cos(a)*(j<2?1:.2),(v>.5?1:v<.33?-1:0)*(j<2?.5:1),sin(a)*(j<2?1:.5)])))})}
 glass((f,u,s)=>on(f,u,s),fine?22:8);if(fine)glass((f,u,s)=>{const c=cos(.52),d=sin(.52),x=f-.085,y=u;return on(.085+.018+x*c-y*d-.012,.094+x*d+y*c,s*.98)},16)
 for(const k of [0,1])if(fine||!k){const l=steps(k?.86:1.13,PI,9).map((a,i)=>{const p=!k&&!i?onHead(a,.012,.009):dome(a,k?mix(.40,.17,i/9):mix(.015,.10,i/9),.0026);return [p,unit([p[0]-HEAD[0]+.006,(p[1]-HEAD[1]-.03)*.6,p[2]*1.2])]});lay(l,.0085,11,16,{thick:.0016})}
 // ---- reins from the bit to the hands, their end hanging in a loop, and the whip along the right arm
 {const a=[bit[0]-E1[0]*.029,bit[1]-E1[1]*.029,bit[2]+.004],b=[WRIST[0]+.092,WRIST[1]-.050,WRIST[2]-.020];net(steps(0,1,Z(12)).map(f=>[-1,0,1].map(e=>[mix(b[0],a[0],f),mix(b[1],a[1],f)-.030*sin(PI*f)+.0088*e,mix(b[2],a[2],f)+.050*sin(PI*min(1,f*1.12))*(1-f*.2)+(e?0:.0025)])),i=>[9,5,i/Z(12),0,.9],{out:1,twice:true,tex:(i,j)=>[j/2,i*.09]})
  net(steps(0,1,Z(10)).map(f=>[-1,1].map(e=>[b[0]-.02-.10*sin(PI*f),b[1]+.012-.085*sin(PI*f)+.0085*e,mix(b[2],-b[2],f)])),()=>[9,5,0,0,.6],{N:steps(0,1,Z(10)).map(()=>[[-.8,.5,0],[-.8,.5,0]]),tex:(i,j)=>[j,i*.02]})}
 {const a=[WRIST[0]+.110,WRIST[1]-.030,WRIST[2]-.004],b=[WRIST[0]-.47,WRIST[1]+.045,.335];net(steps(0,1,Z(10)).map(f=>{const r=f<.16?.0085:f>.84?.0075:.0045,c=[0,1,2].map(i=>mix(a[i],b[i],f)-(i===1?.03*sin(PI*f):0));return turn(6,g=>[c[0]+r*.4*cos(g),c[1]+r*cos(g)*(f>.8?1.5:1),c[2]+r*sin(g)*(f>.8?.5:1)])}),()=>[10,5,1,0,1],{ring:true,tex:(i,j)=>[.5,i*.05]})}
 // ---- turf thrown up behind
 for(let i=0,k=fine?46:14;i<k;i++){const r=.0045+.024*((i*.618)%1)**3,e=(i+.5)/k,h=q=>.6+.8*((i*3.7+q*2.31)%1),v=[[1,0,0],[0,0,1],[-1,0,0],[0,0,-1],[0,.38,0],[0,-.62,0]].map((p,q)=>p.map(c=>c*r*h(q)))
  for(const f of [[4,1,0],[4,2,1],[4,3,2],[4,0,3],[5,0,1],[5,1,2],[5,2,3],[5,3,0]])for(const k of f){pos.push(...v[k]);nor.push(0,1,0);uv.push(0,0);bone.push(8,13,e,i%2);see.push(1);ix.push(n++)}}
 const g=new T.BufferGeometry(),put=(k,a,s)=>g.setAttribute(k,new T.BufferAttribute(new Float32Array(a),s));put('position',pos,3);put('normal',nor,3);put('uv',uv,2);put('aBone',bone,4);put('aSee',see,1);g.setIndex(ix);return g
}
// ---- how it moves
const f1=v=>Number.isInteger(v)?v+'.':v.toFixed(3),v2=a=>`vec2(${f1(a[0])},${f1(a[1])})`,EAR=face3(-.004,.006,.036)
const MOVE_IN=`in vec4 aBone;in float aSee;in vec3 aCoat,aSilk,aTrim,aBy;in vec2 aGait; // part, colour, place along the leg or stiffness, freedom | open sky | colours | step | place in the stride, number
uniform float uBob[16];flat out vec4 vCoat;flat out vec3 vSilk,vTrim;flat out int vSlot;out vec4 vPart;out vec3 vRest;
`
const MOVE=`
float cyc(float a[8],float f){float x=fract(f)*8.,i=floor(x),t=x-i;int k=int(i);float p=a[(k+7)&7],q=a[k&7],r=a[(k+1)&7],s=a[(k+2)&7];return q+.5*t*(r-p+t*(2.*p-5.*q+4.*r-s+t*(3.*(q-r)+s-p)));}
${Object.entries(GAIT).map(([k,v])=>`const float ${k.toUpperCase()}[8]=float[8](${v.map(x=>x.toFixed(1)).join(',')});`).join('\n')}
vec2 dirOf(float a){return vec2(sin(a),-cos(a));}
vec2 spun(vec2 p,vec2 c,float a){float s=sin(a),k=cos(a);p-=c;return vec2(p.x*k-p.y*s,p.x*s+p.y*k)+c;}
void displace(inout vec3 p,inout vec3 n){
 const float D=.0174533;const vec2 O=vec2(0.);float f=aGait.x,id=aGait.y,x=fract(f)*16.,beat=6.2832*f,place=aBone.z,free=aBone.w;int k=int(x),part=int(aBone.x+.5);
 float bob=mix(uBob[k&15],uBob[(k+1)&15],fract(x))-.02,pitch=.075*sin(6.2832*(f-.20)),nod=.10*sin(6.2832*(f-.06))-.05+.17*(fract(id*.414)-.5),lean=.11*(fract(id*.618+.3)-.3);const vec2 SEAT=vec2(-.20,1.93); // no two carry their heads alike or sit equally low
 vec2 ride=vec2(.045*sin(6.2832*(f+.1)),-bob*.55-.02),push=vec2(.026*sin(6.2832*(f-.02)),.014*sin(6.2832*(f-.10))); // the rider goes half as much up and down as the horse; his hands go with its head
 vRest=p;vPart=vec4(aSee,place,aBone.x,free);vSlot=int(aBone.y+.5);vCoat=vec4(aCoat,id);vSilk=aSilk;vTrim=aTrim;
 if(part==14&&fract(id*.618)>.36||part==15&&fract(id*.4142+.2)>.30){p=vec3(0.,-90.,0.);return;}
 if(part>2&&part<7){
  int i=part-3;bool hind=i<2;float q=f-(i==0?${f1(FALL[0])}:i==1?${f1(FALL[1])}:i==2?${f1(FALL[2])}:${f1(FALL[3])});float A[4],L[4];vec2 j;
  if(hind){float h=cyc(HOCK,q);A[0]=cyc(HIP,q)*.62+14.;A[1]=A[0]-34.-cyc(STIFLE,q);A[2]=A[1]+26.+h;A[3]=A[2]+18.-h*.5;L=float[4](${HIND.map(f1).join(',')});j=vec2(-.62+.05*sin(A[0]*D),1.22);}
  else{A[0]=cyc(FORE,q);A[1]=A[0]-cyc(KNEE,q);A[2]=A[1]-cyc(FETLOCK,q);A[3]=A[2];L=float[4](${FORE.map(f1).join(',')},0.);j=vec2(.52+.13*sin(A[0]*D),1.02);}
  float m=hind?4.:3.,t=min(place,m-.0001);int g=max(0,int(floor(t)));float r=t-float(g);for(int e=0;e<g;e++)j+=dirOf(A[e]*D)*L[e];
  float a=r<0.?A[0]*mix(1.,.3,smoothstep(0.,-.35,r)):A[g];{float w=hind&&g<2?.45:.2;if(r>1.-w&&float(g)<m-1.&&!(hind&&g==1))a+=(A[g+1]-A[g])*.5*smoothstep(1.-w,1.,r);if(hind&&g==1&&r>.8)a+=(A[2]-A[1])*.5*smoothstep(.8,1.,r);if(r<w&&g>0)a+=(A[g-1]-A[g])*.5*smoothstep(w,0.,r);}
  vec2 c=j+dirOf((r<0.?A[0]*.3:A[g])*D)*L[g]*r;if(hind&&g<2){float w=.38,q=g==0?max(0.,(r-1.+w)/(2.*w)):max(0.,.5-r/(2.*w));c+=q*q*w*(dirOf(A[1]*D)*L[1]-dirOf(A[0]*D)*L[0]);}a*=D;vec2 u=vec2(cos(a),sin(a)),w=dirOf(a);vec3 o=vec3(c.x+u.x*p.x,c.y+u.y*p.x,p.z),N=vec3(u.x*n.x+w.x*n.y,u.y*n.x+w.y*n.y,n.z);p=o;n=N;
  // No foot sinks into the turf: a leg that carries gives way in its lower joints. The fore feet run close to the middle, so that the hind ones pass outside them.
  for(int e=g;e<int(m);e++)j+=dirOf(A[e]*D)*L[e];p.y+=max(0.,-.004-j.y-bob)*smoothstep(.7,m-.9,place);p.z+=(i==0||i==2?1.:-1.)*(hind?.016:-.062)*smoothstep(.5,m-.6,place);
  // The top of a leg moves with the body
  p.xy=mix(spun(p.xy,vec2(0.,1.2),pitch),p.xy,smoothstep(.0,1.4,place));
 }else if(part==8){
  // Clods fly from the hooves: thrown up and back, overtaken by the field, gone where they fall
  float e=place,g=fract(f+e*.37),t=g*.66,go=fract(sin((floor(f+e*.37)+e*7.)*12.9898+id*78.233)*43758.5453),v=1.2+3.4*go*go+.8*free;
  vec3 o=vec3((free>.5?.35:-.95)-t*(9.5+5.*go),.05+v*t-4.9*t*t,(fract(e*7.7)-.5)*.42+(go-.5)*2.2*t);float w=t*(14.+9.*go),s=sin(w),c=cos(w);p.xy=mat2(c,s,-s,c)*p.xy;p.xz=mat2(c,-s,s,c)*p.xz;p*=step(.0,o.y)*(.5+1.1*go)*smoothstep(.0,.05,g);n=vec3(0.,1.,0.);
  p+=o;return;
 }else{
  bool rider=part==7||part==10||part==11;
  if(part==12||part==13){ // ears: pricked, turned to the side or laid back
   float s=part==12?1.:-1.,a=mix(-.18,.85,sq2(fract(id*.37+(s>0.?.0:.13))))+.05*sin(beat+s*2.),w=s*mix(-.5,1.1,fract(id*.71+(s>0.?.0:.3)));vec3 b=vec3(${v2(EAR)},s*${f1(EAR[2])});vec3 o=p-b;
   o.xz=spun(o.xz,O,w);n.xz=spun(n.xz,O,w);o.xy=spun(o.xy,O,a);n.xy=spun(n.xy,O,a);p=b+o;place=1.;part=1;}
  if(part==14||part==15)part=1;
  if(part==1){if(vSlot==1){float w=free*free;p.y+=w*(.020*sin(beat-p.x*9.)+.010*sin(uTime*31.+p.x*61.));p.z+=w*.016*sin(uTime*23.+p.x*43.+id);}p.xy=spun(p.xy,vec2(.68,1.42),nod*place);n.xy=spun(n.xy,O,nod*place);}
  if(part==2){float w=place*place;p.y+=.12*w*sin(6.2832*(f-.35)-place*2.)+free*w*.020*sin(uTime*27.+p.x*9.+vUv.x*3.);p.z+=.09*w*sin(beat*.5+id)+free*w*.03*sin(uTime*19.+p.x*11.+vUv.x*5.);}
  if(part==0&&free>0.){float w=free*sin(uTime*37.+p.x*21.+id*2.);p.z+=sign(p.z)*.011*max(w,-.3*free);}
  if(part==9){ // reins: one end goes with the hands, the other with the head
   vec2 b=spun(p.xy,vec2(.68,1.42),nod),h=spun(p.xy,SEAT,lean)+ride+push;b=spun(b,vec2(0.,1.2),pitch);h=spun(h,vec2(0.,1.2),pitch*.4);p.xy=mix(h,b,place);p.z+=sign(p.z)*.034*sin(3.1416*place);p.y+=bob+.010*sin(beat*2.+p.x*5.)*sin(3.1416*place);return;}
  if(rider){
   if(part!=7||vSlot==2||vSlot==6){p.xy=spun(p.xy,SEAT,lean);n.xy=spun(n.xy,O,lean);}
   if(part==11){float a=(fract(id*.618)-.5)*.62,b=(fract(id*.755)-.5)*.16+.025*sin(beat);vec2 c=vec2(.415,2.110);p.xy=spun(p.xy,c,b);n.xy=spun(n.xy,O,b);vec2 e=vec2(p.x-c.x,p.z);e=spun(e,O,a);p.xz=vec2(e.x+c.x,e.y);n.xz=spun(n.xz,O,a);}
   p.xy+=vec2(ride.x*(part==7?place:1.),ride.y);if(part==10)p.xy+=push*place;
   if(free>0.)p+=n*free*(.0075*sin(uTime*41.+p.x*34.+p.z*27.+id)+.004*sin(uTime*67.-p.x*71.+p.y*39.));}
  float a=pitch*(rider?.4:1.);p.xy=spun(p.xy,vec2(0.,1.2),a);n.xy=spun(n.xy,O,a);
 }
 p.y+=bob;
}`.replace('void displace','float sq2(float x){return x*x;}\nvoid displace')
// ---- how it looks
const LOOKS=floorY=>`
flat in vec4 vCoat;flat in vec3 vSilk,vTrim;flat in int vSlot;in vec4 vPart;in vec3 vRest;uniform sampler2D tNo;
// A soft furrow from a to b that runs out at both ends
float cut(vec2 p,vec2 a,vec2 b,float w){vec2 q=p-a,d=b-a;float t=sat(dot(q,d)/dot(d,d));return exp(-sq(length(q-d*t)/w))*(.15+.85*sin(3.1416*t));}
float hump(float x,float m,float w){return exp(-sq((x-m)/w));}
// Round folds with a narrow valley between them
float folds(float x){float s=sin(x);return sqrt(s*s+.02);}
// Taut cloth is the other way round: sharp crests, wide hollows
float crease(float x){float s=sin(x);return 1.-sqrt(s*s+.03);}
float vein(vec2 q){return 1.-smoothstep(.0,.11,abs(vnoise(q)-.5));}
vec2 inHead(vec2 p){p-=${v2(POLL)};return vec2(dot(p,${v2(E1)}),dot(p,${v2(E2)}));} // down the face, out from the forehead
// What moves under the skin, seen from the side in metres: x forwards, y up. Shoulder and its blade, ribs, flank, thigh, neck and the veins.
float sinews(vec2 p){
 vec2 e=p+.05*vec2(vnoise(p*4.)-.5,vnoise(p*4.+7.)-.5);
 float h=-.012*cut(e,vec2(.19,1.52),vec2(.30,1.02),.040)-.007*cut(e,vec2(.42,1.58),vec2(.63,1.20),.036)-.009*cut(e,vec2(.16,1.10),vec2(.52,1.04),.030)-.005*cut(e,vec2(.33,1.42),vec2(.28,1.14),.020);
 h+=-.011*cut(e,vec2(.66,1.22),vec2(1.20,1.60),.044)-.006*cut(e,vec2(.52,1.56),vec2(1.10,1.72),.050)-.0036*cut(e,vec2(.70,1.42),vec2(1.12,1.66),.038)-.0022*cut(e,vec2(.60,1.50),vec2(.90,1.56),.030);
 h+=-.009*cut(e,vec2(-.90,1.52),vec2(-.80,.98),.036)-.006*cut(e,vec2(-.72,1.56),vec2(-.62,1.08),.042)-.007*cut(e,vec2(-.40,1.06),vec2(-.52,1.36),.032)-.005*cut(e,vec2(-.50,1.52),vec2(.14,1.50),.026);
 h+=.0030*sin((e.x+.30*(e.y-1.2))*62.)*smoothstep(-.42,-.28,e.x)*(1.-smoothstep(-.04,.12,e.x))*smoothstep(1.04,1.16,e.y)*(1.-smoothstep(1.28,1.44,e.y))+.0030*cut(e,vec2(.10,1.06),vec2(-.34,1.11),.008);
 vec2 q=vec2(dot(p,vec2(.80,.60)),dot(p,vec2(-.60,.80)))*vec2(5.5,13.)+1.1*vec2(vnoise(p*7.),vnoise(p*7.+9.));
 h+=.0007*vein(q)*smoothstep(.18,.40,p.x)*smoothstep(1.05,.75,p.x)*smoothstep(.40,.65,vnoise(p*3.1+4.))+.0007*vein(p.yx*vec2(8.,5.)+1.5*vnoise(p*6.)+20.)*smoothstep(-.45,-.6,p.x)*smoothstep(1.35,1.15,p.y);
 return h;
}
float nostril(vec2 h,float side){vec2 q=h-vec2(.576,-.031);q=vec2(dot(q,vec2(.62,-.78)),dot(q,vec2(.78,.62)));return length(vec2(q.x/.027,(q.y-7.*q.x*q.x)/.0145))+9.*step(side,.020);}
float skull(vec2 h,float side){
 float r=.0014*vein(vec2(h.x*9.,h.y*22.)+vnoise(h*14.))*smoothstep(.16,.24,h.x)*smoothstep(.50,.40,h.x)*smoothstep(-.02,-.06,h.y);
 r+=-.0045*hump(h.y,-.102+.10*(h.x-.5),.0035)*smoothstep(.470,.500,h.x)*smoothstep(.015,.03,side); // the mouth
 r+=.0014*folds(h.x*260.+h.y*90.)*smoothstep(.09,.0,length(h-vec2(.545,-.03)))*.5-.0006*folds(length((h-vec2(.100,-.040))*vec2(1.,.8))*230.)*smoothstep(.05,.02,length(h-vec2(.095,-.022)))+.0050*hump(nostril(h,side),1.28,.30);return r;
}
float weave(vec2 u,float n){vec2 q=u*n;return sin(q.x*6.2832)*sin(q.y*6.2832);}
// The relief of every surface in metres above its form; px = metres under one pixel, so that nothing is drawn finer than the picture
float relief(int k,vec3 r,vec2 u,float px){
 vec2 p=r.xy;float no=vCoat.w,side=abs(r.z),see=1.-smoothstep(.0025,.0070,px),h=0.;
 if(k==0){
  if(vPart.z>2.5&&vPart.z<6.5){float t=vPart.y,b=step(vPart.z,4.5),g=(u.x-.5)*6.2832,cannon=b>.5?smoothstep(2.10,2.25,t)*(1.-smoothstep(2.8,2.95,t)):smoothstep(1.12,1.28,t)*(1.-smoothstep(1.75,1.9,t)),up=1.-smoothstep(b>.5?1.5:.7,b>.5?1.9:1.,t);
   h=-.0026*exp(-sq((abs(g)-1.05)/.22))*cannon-.0055*up*(exp(-sq((abs(g)-1.25+.35*t)/.16))+.7*exp(-sq((abs(g)-2.1)/.18)))+.0010*(vnoise(vec2(u.x*22.,t*9.))-.5);
   h+=.0012*vein(vec2(u.x*7.+no,t*3.5)+.8*vnoise(vec2(u.x*9.,t*7.)))*up*smoothstep(.02,.4,t);
   float f=b>.5?3.38:2.34;h+=.0016*sin(t*150.)*hump(t,f-.12,.05);}
  else if(vPart.z>.5&&p.x>1.16){vec2 q=inHead(p);h=skull(q,side)+sinews(p)*smoothstep(1.24,1.16,p.x);}
  else h=2.2*sinews(p)*smoothstep(.02,.10,side)+.0006*(vnoise(p*vec2(15.,24.)+3.*vnoise(p*5.))-.5);
  h+=.00009*(vnoise(vec2(dot(p,vec2(.97,-.24))*110.,dot(p,vec2(.24,.97))*560.+side*430.))-.5)*(1.-smoothstep(.0006,.0018,px));
 }else if(k==2){
  // Thin nylon full of wind: creases fan out from the armpit, gather where it is tucked in, run in long soft waves down the ribs and shake over the back
  float n0=vnoise(p*8.+vec2(no*3.,r.z*9.)),n1=vnoise(vec2(p.x*5.+no,p.y*11.+r.z*6.)),n2=vnoise(p*19.+no);vec2 d=p-vec2(.232,1.960);float l=length(d),a=atan(d.y,d.x);
  h=.0070*crease(a*3.6+3.2*n0+no)*exp(-sq(l/.15))*smoothstep(.01,.05,l)+.0042*crease(u.x*40.+7.*n0)*exp(-u.y/.045);
  h+=.0095*crease((p.y-.30*p.x)*31.+3.6*n1+no*1.7+r.z*6.)*smoothstep(.22,.58,n0+.25*n2)*smoothstep(.02,.09,u.y)+.0042*crease((p.y+.45*p.x)*66.+5.*n0+u.x*9.)*smoothstep(.34,.66,n1);
  h+=vPart.w*(.0045*sin(p.x*52.+uTime*39.+6.*n0+r.z*22.)+.0022*sin(p.x*118.-r.z*60.+uTime*71.));h+=.0024*smoothstep(.066,.072,u.y)*smoothstep(.45,.9,abs(u.x-.5)*2.); // edge of the body protector
  h+=.00025*(vnoise(r.xz*vec2(420.,420.)+p.y*300.)-.5)*(1.-smoothstep(.0006,.0018,px));
 }else if(k==12){
  float y=u.y,g=u.x*6.2832,n0=vnoise(vec2(y*13.,u.x*4.)+no*5.+r.z*2.),n1=vnoise(vec2(y*6.,u.x*3.)+no+9.);
  h=.0062*crease(y*98.+1.7*sin(g+.6)+3.*n0)*hump(y,.336,.048)+.0055*crease(y*33.+g*1.4+3.4*n0+no)*smoothstep(.28,.60,n1)*smoothstep(.10,.16,y)*smoothstep(.57,.50,y)+.0055*crease(g*3.2+3.*n0)*hump(y,.105,.05);
  h+=.0030*crease(y*88.-g*2.+4.*n1)*smoothstep(.45,.7,n0)*smoothstep(.57,.52,y)+.0026*crease(g*8.)*smoothstep(.540,.565,y)+vPart.w*.0035*sin(y*75.+uTime*47.+g*2.+4.*n0);
 }else if(k==4){
  float n0=vnoise(p*9.+no),g=u.x*6.2832,y=u.y;
  h=.0040*folds((p.y+.9*p.x)*44.+5.*n0)*exp(-sq(length(p-vec2(-.13,1.885))/.055))+.0034*folds(y*105.+1.2*sin(g)+3.*n0)*exp(-sq(length(p-vec2(.075,1.675))/.050))+.0007*sin((p.y+.62*p.x)*34.+5.*n0)*smoothstep(.35,.7,vnoise(p*5.+3.));
  h+=.0011*(hump(u.x,.243,.0035)-hump(u.x,.250,.0025)+hump(u.x,.257,.0035))*(1.-smoothstep(.0015,.004,px)); // the seam down the outside
 }else if(k==3){float a=u.x*6.2832,n0=vnoise(vec2(u.x*22.,u.y*5.)+no);h=u.y<-.3?.00025*sin(length(r.xz)*1500.)*(1.-smoothstep(.0006,.0016,px)):-.0010*hump(abs(fract(u.x*8.+.5)-.5),.0,.035)*(1.-u.y)+.0011*folds(a*13.+9.*n0)*smoothstep(.34,.02,u.y)+.0010*(vnoise(vec2(u.x*9.,u.y*3.)+no*2.)-.5);}
 else if(k==5){h=.0012*hump(abs(u.x-.5),.0,.30)+.0007*sin(u.y*1500.)*step(.40,abs(u.x-.5))*step(abs(u.x-.5),.46)*(1.-smoothstep(.0006,.0018,px))+.0003*(vnoise(p*300.)-.5);}
 else if(k==14){float n0=vnoise(p*26.+no);h=.0020*folds(u.y*120.+2.*n0+u.x*4.)*hump(p.y,1.445,.035)*step(1.38,p.y)+.0008*(n0-.5)+.0002*(vnoise(p*420.)-.5)-.0012*hump(p.y,1.345,.0025);}
 else if(k==6){
  if(p.y>1.9&&p.x>.30){vec2 q=p-${v2(HEAD)};q=vec2(q.x*${f1(cos(LOOK))}+q.y*${f1(sin(LOOK))},q.y*${f1(cos(LOOK))}-q.x*${f1(sin(LOOK))});h=.00030*(vnoise(q*900.+side*700.)-.5)*(1.-smoothstep(.0004,.0011,px))-.0011*hump(side,.026+.35*max(0.,-.036-q.y),.0028)*smoothstep(-.030,-.040,q.y)*smoothstep(-.066,-.052,q.y)*step(.05,q.x)+.0008*(vnoise(q*vec2(60.,90.))-.5);}
  else h=.0007*folds(p.x*330.+p.y*120.)*step(1.68,p.y)*smoothstep(.55,.60,p.x)+.0006*(vnoise(r.xz*160.)-.5);}
 else if(k==7){h=.0052*folds(p.x*13.+p.y*8.+2.6*vnoise(p*7.+no))*smoothstep(.2,.7,vnoise(p*5.+no*3.))+.0030*folds(p.x*31.-p.y*17.+3.*vnoise(p*11.))*smoothstep(.45,.75,vnoise(p*4.+7.));
  float e=min(min(u.x,1.-u.x)*.60,u.y*.44);h+=.0016*smoothstep(.024,.020,e)-.0009*hump(e,.017,.0016)*(.5+.5*sin((p.x+p.y)*900.))+.00005*weave(p,300.)*(1.-smoothstep(.0003,.0009,px));}
 else if(k==15)h=.0055*vnoise(vec2(u.x*170.,u.y*170.))+.0025*vnoise(u*410.);
 else if(k==16)h=.0004*sin(u.y*2200.)*(1.-smoothstep(.0004,.0012,px));
 else if(k==17)h=.0005*weave(u,140.)*(1.-smoothstep(.001,.003,px))+.0020*folds(u.y*60.)*.4;
 else if(k==8)h=.0010*sin(vPart.y*190.)+.0006*(vnoise(vec2(u.x*40.,vPart.y*3.))-.5);
 return h;
}
float star(vec2 p,float r){float a=atan(p.x,p.y);a=mod(a+.62832,1.25664)-.62832;vec2 q=length(p)*vec2(cos(a),abs(sin(a)));return (r-q.x)*.309-q.y*.951;}
// The racing colours in metres of cloth: how far inside the second colour a place lies
float pattern(int st,vec2 w,float turn){
 if(st==0)return (.25-abs(fract(w.y/.112)-.5))*.112; // hoops
 if(st==1)return .030-abs(abs(w.x)-.62*(w.y-.02))*.85; // cross sashes
 if(st==2)return sin(turn*6.2832)*.1; // halves
 if(st==3){vec2 g=vec2(w.x/.105,w.y/.092);g.x+=.5*mod(floor(g.y),2.);return .030-length((fract(g)-.5)*vec2(.105,.092));} // spots
 if(st==4)return .024-abs(fract((w.y+.55*abs(w.x))/.150)-.5)*.150*.87; // chevrons
 if(st==5){vec2 g=abs(fract(vec2(w.x/.125,w.y/.120))-.5);return (.42-g.x-g.y)*.085;} // diamonds
 if(st==6){vec2 g=vec2(w.x/.135,w.y/.118);g.x+=.5*mod(floor(g.y),2.);return star((fract(g)-.5)*vec2(.135,.118),.047);} // stars
 if(st==7){vec2 g=fract(w/.125)-.5;return sign(g.x*g.y)*min(min(abs(g.x),.5-abs(g.x)),min(abs(g.y),.5-abs(g.y)))*.125;} // checks
 if(st==8)return (.25-abs(fract(w.x/.100+.25)-.5))*.100; // stripes
 return .030-abs(w.y-.30); // one band
}
float specks(vec2 p,float n,float share){vec2 m=p*n+.6*vec2(vnoise(p*n*1.3),vnoise(p*n*1.3+7.)),i=floor(m);float r=hash12(i+vCoat.w);r*=r;float d=length((fract(m)-.5-(hash22(i+3.)-.5)*.7)*vec2(1.,.6+.8*r));return (1.-smoothstep(.04+.17*r,.09+.21*r,d))*step(1.-share,hash12(i+9.));}
void surface(inout Surf s){
 int k=vSlot,no=int(vCoat.w+.5);float px=max(max(pxOf(vRest.x),pxOf(vRest.y)),length(fwidth(vP))*exp2(uBias)*.6),id=hash11(vCoat.w*3.7),up=vP.y-(${f1(floorY)});vec3 c=vCoat.rgb;s.rough=.55;s.f0=.036;s.ao=vPart.x;
 // bays have black points, chestnuts manes of their own colour, greys are dappled
 int kind=c.r<c.b*1.25?2:id>.62?1:0;bool limb=vPart.z>2.5&&vPart.z<6.5;float t=vPart.y,hindleg=step(vPart.z,4.5),side=abs(vRest.z),coat=0.,coatRough=.2,deepen=1.,wrap=0.;vec2 p=vRest.xy;
 if(k==0){
  float hair=vnoise(vec2(dot(p,vec2(.97,-.24))*80.,dot(p,vec2(.24,.97))*430.+side*330.)),fur=1.-smoothstep(.0009,.0028,px);s.rough=.56;s.f0=.038;
  if(limb){
   // its top sinks into the trunk and takes the light of the skin around it
   float round0=clamp((up-(hindleg>.5?1.33:1.32))/(hindleg>.5?.285:.33),hindleg>.5?-.20:-.38,.25),around=1.,join=0.,gone=mix(1.,hindleg>.5?1.-smoothstep(1.03,1.27,up):1.-smoothstep(1.00,1.20,up),smoothstep(.22,.60,abs(sin(vUv.x*6.2832))));if(gone<fract(ign(gl_FragCoord.xy)+uScene.w*.61803399)*.98+.01)discard;
   {vec2 e=normalize(s.n.xz+1e-5)*sqrt(1.-round0*round0);join=1.-(hindleg>.5?smoothstep(-.10,.62,t):smoothstep(-.35,.50,t));s.n=normalize(mix(s.n,vec3(e.x,round0,e.y),join*.92));around=mix(.80,1.,smoothstep(.95,1.2,up));}
   c*=mix(1.,kind==1?.86:.94,smoothstep(.2,.9,t))*mix(1.,kind==0?.40:kind==1?.70:.85,smoothstep(1.34,1.64,up));
   float low=smoothstep(hindleg>.5?1.45:.70,hindleg>.5?2.05:1.10,t+.10*(vnoise(vec2(vUv.x*8.,t*7.))-.5)),sock=step(.55,hash11(vCoat.w*7.1+vPart.z*3.3))*smoothstep(-.01,.03,t-((hindleg>.5?2.75:1.80)+.35*(id-.3)+.05*sin(vUv.x*25.)+.03*vnoise(vec2(vUv.x*60.,3.))));
   c=mix(c,kind==0?vec3(.017,.013,.011):c*.62,low*(kind==2?.5:.93));c=mix(c,vec3(.50,.47,.42)*(.8+.3*hair),sock);
   c=mix(c,vec3(.085,.060,.034),.75*smoothstep(hindleg>.5?2.2:1.2,hindleg>.5?3.4:2.3,t)*smoothstep(.45,.75,fbm2(vec2(vUv.x*7.,t*6.)+vCoat.w))); // turf and soil on the lower legs
   s.ao=mix(mix(.55,1.,smoothstep(.1,.7,up))*mix(.72,1.,smoothstep(.0,.13,side-.06)),around,join);c*=mix(1.,.90,join);
  }else{
   float deep=sinews(p);bool head=vPart.z>.5&&p.x>1.16&&vPart.z<13.5;vec2 h=inHead(p);
   c*=mix(1.,kind==0?.40:kind==1?.70:.85,smoothstep(1.34,1.64,p.y+.03*vnoise(p*9.))*(1.-smoothstep(.9,1.25,p.x)*.5))*(.84+.30*fbm2(p*5.+vCoat.w));if(kind!=2)c=mix(c,c*vec3(1.16,1.06,.95),smoothstep(1.25,1.02,p.y)*smoothstep(.75,.55,p.x)*.5); // darker along the back, paler under the belly
   if(kind==2){float d=smoothstep(.36,.70,vnoise(p*vec2(15.,17.)+2.*vnoise(p*7.)));c*=mix(.55,1.25,d*smoothstep(1.75,1.2,p.x));}
   else{float d=smoothstep(.35,.70,vnoise(p*vec2(19.,21.)+2.2*vnoise(p*8.)));c*=1.+.20*(d-.5)*smoothstep(.2,-.2,p.x)*smoothstep(1.10,1.25,p.y);}
   c*=1.+clamp(deep*52.,-.55,.16)*smoothstep(.04,.12,side)*(1.-smoothstep(.008,.024,px));
   if(head){
    // blaze, star or snip; dark muzzle, nostril, lips, the skin round the eye
    float b=id<.35?(1.-smoothstep(.013,.020,side+.010*vnoise(h.xx*30.)+.004*hair))*smoothstep(.10,.13,h.x)*(1.-smoothstep(.50,.56,h.x)):id<.62?1.-smoothstep(.020,.028,length(vec2(h.x-.13,side))+.010*vnoise(p*60.)):id<.7?1.-smoothstep(.010,.016,length(vec2(h.x-.53,side-.006))):0.;c=mix(c,vec3(.55,.52,.47)*(.85+.25*hair),b*step(-.02,h.y));
    float nose=smoothstep(.45,.585,h.x);c=mix(c,kind==2?vec3(.05,.045,.045):c*vec3(.24,.21,.21)+.008,nose*.9);s.rough=mix(s.rough,.40,nose);
    float hole=1.-smoothstep(.72,1.02,nostril(h,side));c=mix(c,vec3(.022,.006,.005),hole);s.ao*=1.-.8*hole;
    c*=1.-.55*hump(h.y,-.102+.10*(h.x-.5),.004)*smoothstep(.47,.50,h.x)*step(.015,side);c=mix(c,vec3(.40,.39,.36),.26*smoothstep(.45,.80,vnoise(h*vec2(190.,260.)+vCoat.w))*hump(h.y,-.104+.10*(h.x-.5),.007)*smoothstep(.46,.50,h.x)*step(.6,id)); // froth at the mouth
    float ring=length((h-${v2([.136,-.047])})*vec2(1.,1.25));c=mix(c,c*.22,(1.-smoothstep(.022,.036,ring))*step(.04,side));s.rough=mix(s.rough,.32,1.-smoothstep(.022,.034,ring));
    if(vPart.z>11.5){c=mix(c,c*.45,smoothstep(.6,1.,vUv.y));if(!gl_FrontFacing){c=mix(c*.55,vec3(.10,.085,.07),.45*vnoise(vUv*vec2(30.,6.)));s.ao*=.55;}}
   }
   // sweat darkens neck, shoulder and flank and makes them shine; it dries to lather where reins and girth rub
   float wet=smoothstep(.40,.70,fbm2(p*3.+vCoat.w*1.7))*max(smoothstep(.38,.62,p.x)*(1.-smoothstep(1.2,1.4,p.x)),1.-smoothstep(.08,.35,abs(p.x+.45)));c*=1.-.38*wet;s.rough=mix(s.rough,.46,wet);coat=.12*wet;coatRough=.34;
   float rub=max(exp(-sq((p.y-1.50-.36*(p.x-.85))/.035))*smoothstep(.62,.75,p.x)*smoothstep(1.2,1.05,p.x),hump(p.x,.115,.020)*smoothstep(1.25,1.1,p.y))*step(.05,side);
   {float foam=vnoise(vec2(dot(p,vec2(.83,.55))*30.,dot(p,vec2(-.55,.83))*85.)+vCoat.w*3.);c=mix(c,vec3(.34,.33,.30),rub*step(.55,fract(id*7.3))*(.15*smoothstep(.35,.85,foam)+.12*smoothstep(.62,.80,foam)*smoothstep(.45,.75,vnoise(p*310.))));}
   s.ao*=mix(.75,1.,smoothstep(1.0,1.25,p.y));
   {float k=vPart.z<.5?smoothstep(-.96,-.86,p.x)*(1.-smoothstep(-.50,-.36,p.x))*smoothstep(.10,.17,side)*(1.-smoothstep(1.24,1.40,p.y)):0.;s.n=normalize(vec3(s.n.x,mix(s.n.y,max(s.n.y,-.16),k),s.n.z));s.ao=mix(s.ao,.97,k);}
  }
  c*=1.+.16*(hair-.5)*fur;s.rough*=mix(1.,.94+.12*hair,fur);
 }else if(k==1){
  // Hair in strands of a few millimetres that thin out to nothing and never lie quite parallel
  float n=vPart.z>1.5?11.:9.,v=vUv.y;n/=exp2(ceil(max(0.,log2(max(pxOf(vUv.x)*n*1.5,1e-4))))); // from afar several strands are one, never finer than the picture
  float u=vUv.x*n+.9*sin(v*4.+floor(vUv.x)*7.)*v+.35*vnoise(vec2(vUv.x*n*.5,v*5.)),i=floor(u),r=hash12(vec2(i,floor(vUv.x)*3.+vCoat.w)),len=.55+.45*r,w=mix(.62,.17,smoothstep(.10,1.,v/len))*step(v,len),d=abs(fract(u)-.5+.25*(r-.5)),f=max(pxOf(u),1e-4),a=sat((w-d)/f+.5);if(a<fract(ign(gl_FragCoord.xy)+uScene.w*.61803399)*.96+.02)discard;
  c=kind==1?vCoat.rgb*vec3(1.05,.95,.8):kind==2?vec3(.17,.165,.16):vec3(.017,.014,.012);c*=.55+.9*r+.3*hash11(i*3.1);s.rough=.62;s.f0=.022;s.trans=.12;
 }else if(k==2||k==12){
  // Racing colours; sleeves have a pattern of their own
  float turn=vUv.x;vec2 w=vec2((turn-round(turn))*.84,vUv.y);int st=(no*7+2)%10,sl=(no*3+1)%6;float f=max(length(fwidth(w))*exp2(uBias),1e-4),e;c=vSilk;
  if(k==2)e=pattern(st,w,turn);else{w=vec2((turn-round(turn))*.32,vUv.y-.08);e=sl==0?1.:sl==1?-1.:sl==2?pattern(0,w,turn):sl==3?.030-abs(w.y-.20):sl==4?pattern(5,w*vec2(1.,1.)+vec2(.0,.03),turn):pattern(6,w,turn);}
  if(vPart.y>.99&&k==2&&vRest.x>.30)e=1.;c=mix(c,vTrim,sat(e/f+.5));
  float seam=k==2?hump(vRest.z,0.,.0016)*step(vUv.x-.5,0.)*0.+hump(abs(vUv.x-.5),.27,.0016):hump(vUv.x,.5,.004);c*=1.-.30*seam*(1.-smoothstep(.002,.005,px));
  s.rough=.60;s.f0=.034;s.trans=.26;coat=.035;coatRough=.40;c*=1.-.45*specks(p+vRest.z*.7,38.,.05)*smoothstep(.0,.25,p.x);wrap=.24;
 }else if(k==3){float turn=vUv.x;int cp=no%4;float e=cp==0?-1.:cp==1?sin(turn*6.2832*2.)*.03:cp==2?(.25-abs(fract(vUv.y*3.2+.1)-.5))*.05:star(vec2((fract(turn*6.)-.5)*.10,(vUv.y-.45)*.17),.030);c=mix(vTrim,vSilk,vUv.y<-.3?1.:sat(e/max(px,1e-4)+.5));c*=1.-.35*hump(abs(fract(turn*8.+.5)-.5),0.,.012)*step(-.1,vUv.y)*(1.-vUv.y);s.rough=.52;s.f0=.040;coat=.10;coatRough=.30;wrap=.10;}
 else if(k==4){
  c=vec3(.50,.49,.46);s.rough=.62;s.trans=.05;s.f0=.035;c*=1.-.20*hump(vUv.x,.250,.0030)*(1.-smoothstep(.0015,.004,px));wrap=.12;
  c=mix(c,vec3(.27,.215,.14),.50*smoothstep(.46,.80,fbm2(p*8.+vCoat.w))*smoothstep(1.95,1.68,p.y));float m=max(specks(vec2(p.x+vRest.z*.8,p.y),52.,.09),specks(vec2(p.x-vRest.z*.7,p.y),105.,.13));c=mix(c,vec3(.13,.095,.058),m*smoothstep(1.98,1.74,p.y)*.85);
  if(p.x<-.13&&p.y>1.9)c*=1.-.08*hump(p.y,1.98,.012);
 }
 else if(k==5){c=id>.5?vec3(.045,.024,.014):vec3(.018,.015,.014);s.rough=.56;s.f0=.040;coat=.05;coatRough=.35;float st=hump(abs(vUv.x-.5),.42,.022)*step(.42,fract(vUv.y*165.))*(1.-smoothstep(.0008,.0030,px));c=mix(c,vec3(.34,.30,.22),st*.75);c*=.75+.5*vnoise(vec2(vUv.x*6.,vUv.y*90.));if(vPart.z>8.5&&vPart.z<9.5){float grip=step(vPart.y,.55);c=mix(c,vec3(.018)*(1.+.7*step(.5,fract(vUv.y*110.))),grip);}}
 else if(k==14){float top=vPart.z<7.5&&vPart.y>.0?smoothstep(.0815,.0800,vUv.y):0.;c=vec3(.0125,.0115,.012);s.rough=.36;s.f0=.045;coat=.26;coatRough=.21;if(vUv.y<.55&&p.y>1.40){c=mix(c,no%4==0?c:vec3(.135,.062,.028)*(.8+.4*vnoise(p*60.)),top);s.rough=mix(s.rough,.34,top);c*=1.-.6*hump(vUv.y,.0808,.0016);}
  if(p.y<1.342&&p.x<.12&&p.x>-.14){c=vec3(.030,.026,.023);coat=0.;s.rough=.7;}float m=max(specks(vec2(p.x+vRest.z*.8,p.y),70.,.12),.62*smoothstep(.52,.82,fbm2(p*17.+vCoat.w))*smoothstep(1.58,1.36,p.y));c=mix(c,vec3(.115,.085,.052),m*.8);s.rough=mix(s.rough,.8,m*.8);coat*=1.-m;}
 else if(k==6){
  c=vec3(.42,.262,.180)*mix(.74,1.06,hash11(vCoat.w*5.3+1.))*(.90+.20*vnoise(p*60.));s.rough=.46;s.f0=.030;s.trans=.12;wrap=.22;coat=.18;coatRough=.30;
  if(vPart.z>10.5||p.x<.5&&p.y>1.95){ // the face
   vec2 q=p-${v2(HEAD)};q=vec2(q.x*${f1(cos(LOOK))}+q.y*${f1(sin(LOOK))},q.y*${f1(cos(LOOK))}-q.x*${f1(sin(LOOK))});float fr=smoothstep(.02,.05,q.x);
   c*=mix(vec3(1.),vec3(1.10,.86,.80),fr*(hump(q.y,-.018,.020)*smoothstep(.022,.045,side)*.7+hump(length(vec2(side,q.y+.030)),0.,.016)*.8)); // cheeks and nose are redder
   float mouth=smoothstep(.0265,.021,side)*smoothstep(.05,.07,q.x),y=q.y+.0585+.0014*hump(side,.0,.006)-.05*max(0.,side-.012);c=mix(c,c*vec3(.86,.62,.58),mouth*max(hump(y,.0046,.0034),hump(y,-.0056,.0040)*.95));c*=1.-.80*mouth*hump(y,.0,.0014);
   c*=1.-.55*hump(length(vec2(side-.0078,q.y+.0410)*vec2(1.,1.5)),0.,.0042)*step(.06,q.x); // nostrils
   c*=mix(vec3(1.),vec3(.80,.82,.86),smoothstep(-.044,-.060,q.y)*smoothstep(-.02,.03,q.x)*(1.-mouth)*step(.4,fract(id*3.3))*(.7+.5*vnoise(p*700.))); // the shadow of a beard
   float line=.012-.055*max(0.,-.004-q.y)*0.+.010*vnoise(vec2(q.y*70.,3.)),hair=smoothstep(line,line-.010,q.x)*smoothstep(-.050-.010*vnoise(q.xx*90.),-.034,q.y+.0*q.x)*step(-.2,q.y);float ear=step(.0715,side)*smoothstep(.036,.030,length(q-vec2(-.0135,-.008)));
   hair*=1.-ear;c=mix(c,vec3(.017,.014,.012)*(.55+.9*vnoise(q*vec2(320.,90.))),hair*.94);s.rough=mix(s.rough,.42,hair);c*=1.-.45*ear*(1.-smoothstep(.004,.013,length((q-vec2(-.0115,-.008))*vec2(1.,.62))));
   c=mix(c,vec3(.14,.10,.062),specks(q+vRest.z*.8,90.,.05)*.8);
  }else{bool glove=fract(id*5.7)>.45;c*=vec3(1.04,.90,.84);c*=1.-.35*hump(fract(p.x*36.),.5,.12)*step(.60,p.x);if(glove){c=fract(id*9.1)>.5?vec3(.025):vec3(.45,.44,.42);s.rough=.6;coat=0.;c*=.8+.4*vnoise(p*170.);}}
 }
 else if(k==7){
  vec2 q=vUv;c=vec3(.66,.655,.62);vec2 d=vec2(mod(vCoat.w-1.,4.),floor((vCoat.w-1.)*.25)),e=vec2(q.x+sign(vRest.z)*.265,1.-q.y);if(e.x>.02&&e.x<.98&&q.y>.02&&q.y<.98){float m=texture(tNo,(d+e)*vec2(.25,1./3.),uBias).r;c=mix(c,vec3(.016,.016,.020),m*(1.-.03*vnoise(p*90.)));}
  float rim=min(min(q.x,1.-q.x)*.60,q.y*.44);c=mix(c,vSilk*.9,sat((.0065-abs(rim-.034))/max(px,.0008)+.5)*.92);c*=1.-.18*hump(rim,.0215,.0014)*(1.-smoothstep(.001,.004,px));s.rough=.70;s.trans=.06;c*=1.-.30*smoothstep(.45,.75,fbm2(p*7.+vCoat.w*2.))*(1.-q.y);c=mix(c,vec3(.13,.10,.06),specks(p,26.,.10)*.8*(1.-.6*q.y));wrap=.08;
 }else if(k==8){c=mix(vec3(.055,.045,.038),vec3(.22,.18,.13),step(.55,hash11(vCoat.w*7.1+vPart.z*3.3))*.8)*(.8+.4*vnoise(vec2(vUv.x*3.,t*60.)));c=mix(c,vec3(.075,.062,.034),.7*smoothstep(.10,.0,up)*vnoise(vUv*vec2(9.,30.)));s.rough=.45;}
 else if(k==9){c=vec3(.60,.61,.62);s.metal=1.;s.rough=.24;}
 else if(k==10){
  // a clear lens: what is behind it, dimmer, and the masts in front of it. Some are smoked.
  float x=(vUv.x-.5)*2.,ax=abs(x),y=vUv.y;vec3 skin=vec3(.40,.25,.17)*mix(.74,1.06,hash11(vCoat.w*5.3+1.));vec2 e=vec2(ax-.36,(y-.47)*.62);float lid=length(e*vec2(1.,2.1));c=skin*(.62-.25*hump(ax,.33,.22));c=mix(c,vec3(.018,.014,.012),.85*hump(y-.10*ax,.80,.055)*smoothstep(.12,.20,ax)*smoothstep(.72,.55,ax));
  c=mix(c,vec3(.50,.47,.43),1.-smoothstep(.115,.135,lid));c=mix(c,vec3(.022,.012,.008),1.-smoothstep(.046,.056,length(e+vec2(.02*sign(x)*0.,.004))));c=mix(c,vec3(.03,.02,.016),hump(lid,.130,.016)*step(-.02,e.y));c*=.55*smoothstep(1.02,.86,ax);
  if(fract(id*3.7)>.62)c=fract(id*8.3)>.5?vec3(.030,.018,.010):vec3(.010,.016,.030);c=mix(c,vec3(.10,.075,.045),specks(vUv*vec2(.16,.05),85.,.10)*.8);s.rough=.10;s.f0=.05;coat=1.;coatRough=.045;}
 else if(k==11){vec2 h=inHead(p)-${v2([.136,-.047])};c=mix(vec3(.030,.014,.007),vec3(.004),1.-smoothstep(.0045,.0065,length(h*vec2(.62,1.2))));c=mix(c,vec3(.085,.055,.045),smoothstep(.0145,.0175,length(h))*step(h.x,.004));s.rough=.08;s.f0=.04;coat=1.;coatRough=.05;s.ao=.9;}
 else if(k==15){c=vec3(.60,.585,.54)*(.62+.6*vnoise(vUv*170.));s.rough=.95;s.f0=.02;wrap=.2;}
 else if(k==16){c=vec3(.013);s.rough=.42;s.f0=.04;if(vPart.z>10.5&&p.y>2.13&&p.x<.55&&fract(id*2.9)>.5&&vUv.x>.0&&vUv.x<1.)c=mix(c,vTrim*.8,step(.2,vUv.x)*step(vUv.x,.8)*step(.004,vUv.y)*step(abs(vUv.x-.5),.30));}
 else if(k==17){c=vec3(.60,.59,.55)*(.85+.2*vnoise(p*40.));s.rough=.72;c=mix(c,vec3(.20,.15,.09),.6*smoothstep(1.2,.95,p.y)*fbm2(p*9.));}
 else {vec3 q=normalize(cross(dFdx(vP),dFdy(vP)));s.n=q*sign(dot(q,cameraPosition-vP));c=mix(vec3(.050,.036,.021),vec3(.034,.052,.017),step(.55,fract(vPart.y*7.3+s.n.y*.3)))*(.5+vnoise(vP.xy*160.+vP.z*130.));s.rough=.95;s.f0=.02;}
 float fine=1.-smoothstep(.008,.028,px);if(fine>0.&&k!=13&&k!=10&&k!=11&&k!=9&&k!=1){
  // the slope of the relief, measured a step beside every pixel and not between pixels, so that it stays as sharp as the picture
  float z=max(.5,exp2(uBias));vec3 dx=dFdx(vP),dy=dFdy(vP),r1=cross(dy,s.ng),r2=cross(s.ng,dx);float det=dot(dx,r1),h=relief(k,vRest,vUv,px),hx=(relief(k,vRest+dFdx(vRest)*z,vUv+dFdx(vUv)*z,px)-h)/z,hy=(relief(k,vRest+dFdy(vRest)*z,vUv+dFdy(vUv)*z,px)-h)/z;
  vec3 g=(hx*r1+hy*r2)*sign(det)/max(abs(det),1e-9);g*=min(1.,1.15/max(length(g),1e-4));vec3 V=normalize(cameraPosition-vP);s.n=normalize(s.n-g*fine*smoothstep(.06,.30,abs(dot(s.ng,V))));
  if(k==2||k==12||k==7)deepen=k==7?mix(1.,smoothstep(.0,.0085,h),.46*fine):mix(1.,smoothstep(-.003,.007,h),.30*fine);
 }
 {vec3 V=normalize(cameraPosition-vP);float q=dot(s.n,V);if(k!=1&&k!=13)s.n=normalize(s.n+V*max(0.,.22-q));}
 // The masts light the field from three sides: two ahead over the course, one behind the rail. Their heads are small, so what shines has crisp edges.
 float lampRough=s.rough,lampF0=s.f0;s.alb=c;s.ao*=deepen;if(uCo.x>0.){if(k!=9&&k!=10&&k!=11){s.rough=1.;s.f0=.0055;}}else if(k!=9&&k!=10&&k!=11)s.f0*=.35;if(uCo.x>0.){
  vec2 a=vec2(60.,195.),d=vec2(420.,97.),o=a+d*clamp(dot(vP.xz-a,d)/dot(d,d),0.,1.)-vP.xz;float r=length(o);o/=max(r,1.);vec3 V=normalize(cameraPosition-vP),N=normalize(s.n);float nv=max(.04,dot(N,V)),ao=s.ao,a0=max(.0018,lampRough*lampRough),a1=max(.0018,coatRough*coatRough);
  vec3 C=vec3(.98,1.03,1.05)*uCo.x*(1.-smoothstep(175.,340.,r))*mix(.34,1.,smoothstep(52.,96.,r)),F0=mix(vec3(lampF0),c,s.metal),dif=vec3(.13+.07*N.y)*ao,shine=vec3(0.);
  vec3 L[3]=vec3[3](normalize(vec3(o.x+o.y*.75,.62,o.y-o.x*.75)),normalize(vec3(o.x-o.y*1.1,.50,o.y+o.x*1.1)),normalize(vec3(-o.x+o.y*.25,1.05,-o.y-o.x*.25)));
  for(int i=0;i<3;i++){float e=i==0?.74:i==1?.34:.36,nl=dot(N,L[i]),q=max(0.,nl),sh=smoothstep(.0,.55,ao+.25*nl);vec3 H=normalize(L[i]+V);float nh=sat(dot(N,H)),fr=pow(1.-sat(dot(L[i],H)),5.);
   dif+=e*sh*mix(vec3(q),vec3(max(0.,(nl+wrap)/(1.+wrap))),vec3(1.,.72,.55));dif+=s.trans*e*.35*max(0.,-nl);
   shine+=e*q*sh*(min(ggx(nh,a0)*smithV(nv,max(q,.04),a0),40.)*(F0+(1.-F0)*fr)+coat*min(ggx(nh,a1)*smithV(nv,max(q,.04),a1),90.)*(.04+.96*fr));}
  s.emit+=C*(c/PI*dif*(1.-s.metal)+shine);}
}`
// The numbers on the saddle cloths, four to a row
function numbers(){
 const c=document.createElement('canvas'),w=384,h=288;c.width=w*4;c.height=h*3;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,c.width,c.height);g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle'
 g.font="800 172px 'Helvetica Neue',Helvetica,Arial,sans-serif";for(let i=0;i<12;i++){const x=(i%4+.5)*w,y=(floor(i/4)+.5)*h,t=[...String(i+1)],wide=t.map(d=>d==='1'?80:g.measureText(d).width+6);let u=-wide.reduce((a,b)=>a+b)/2;g.save();g.translate(x,y);g.scale(i>8?.86:1.1,1.12)
  t.forEach((d,j)=>{const m=u+wide[j]/2;if(d==='1'){g.beginPath();[[-3,-62],[21,-62],[21,62],[-11,62],[-11,-28],[-34,-18],[-34,-43]].forEach(([a,b],e)=>e?g.lineTo(m+a,b):g.moveTo(m+a,b));g.fill()}else g.fillText(d,m,10);u+=wide[j]});g.restore()}
 const t=new T.CanvasTexture(c);t.flipY=false;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=8;return t
}
const COATS=['#5f3a24','#6f452a','#39241a','#7d4e2e','#251914','#6e6a66','#5e3b28','#432d20','#86552f','#2b1e18','#69432b','#8a867f'],SILKS=[['#b3261e','#e6e0d2'],['#1f3f8a','#e8c43a'],['#e2ddd0','#1f6b3c'],['#e0b52c','#1c1b1a'],['#1d6b45','#e6e0d2'],['#5b2a7a','#e8c43a'],['#d9631e','#1f3f8a'],['#e3a3b4','#6b1f3a'],['#1c1b1a','#c9302a'],['#3f9ac4','#e6e0d2'],['#8a1f2f','#d9c06a'],['#6fae3d','#1f3f8a']]
const NEAR=15,MOST=6 // whoever is so near that the height of the picture covers fewer metres than this is drawn in full, but only the six nearest
// The field: twelve runners, the near ones in full, the others in a third of the triangles. C holds engine, detail, loops, uniforms and levels of the course.
export function field(C,FLOODED,floorY,sand){
 const n=12,E=C.engine,linear=c=>tone(c).map(v=>(v/255)**2),coat=COATS.map(linear),silk=SILKS.map(s=>s.map(linear)),mover=E.mover(),PER=[['aCoat',3],['aSilk',3],['aTrim',3],['aGait',2],['aBy',3]]
 const mat=E.material({name:'horses',mover,alive:true,vmain:'\n#ifdef MOVES\nmovedBy=aBy;\n#endif\n',tinted:false,side:T.DoubleSide,uniforms:{...C.U,uBob:U(new Float32Array(bobTable())),tNo:U(numbers())},attributes:MOVE_IN,vertex:MOVE,surface:FLOODED+LOOKS(floorY)})
 const plain=raceGeometry(C.detail>.5?.4:.25),make=(g,name,shade)=>{const a={};for(const [k,s] of PER){const q=a[k]=new T.InstancedBufferAttribute(new Float32Array(n*s),s);q.setUsage(T.DynamicDrawUsage);g.setAttribute(k,q);shade?.setAttribute(k,q)}
  const m=new T.InstancedMesh(g,undefined,n);m.name=name;m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.visible=false;E.add(m,mat,{cast:true,...(shade?{proxy:shade}:{})});return {m,a,tris:g.index.count/3}}
 const copy=()=>{const g=new T.BufferGeometry();for(const k of ['position','normal','uv','aBone','aSee'])g.setAttribute(k,plain.getAttribute(k));g.setIndex(plain.index);return g}
 const sets=C.detail>.7?[make(raceGeometry(1),'race',copy()),make(plain,'race, far')]:[make(plain,'race')]
 // Each horse keeps its own lane and drifts through the field; the bunch is some thirty metres long
 const R=rng(12),form=Array.from({length:n},(_,i)=>({gap:i*2.35+R()*1.2,lane:1.5+[0,2.1,.4,3.5,1.2,2.8,4.6,.2,1.9,3.3,.8,5.4][i]*1.05,a:R()*6.28,b:R()*6.28,long:.965+.06*R(),high:.975+.05*R(),wide:.95+.10*R()})),q=[0,0,0],was=new Float32Array(n*3),by=new Float32Array(n*3),order=new Float64Array(n)
 // Whoever runs farther out gives way to all who are inside him: as much room as two riders' knees need side by side, less beside a neck, none behind a tail.
 const inside=form.map((f,i)=>i).sort((a,b)=>form[a].lane-form[b].lane),room=x=>.86-.36*smooth(1.0,1.7,x)-.50*smooth(2.7,3.8,x),gapOf=new Float64Array(n),laneOf=new Float64Array(n)
 const spread=k=>{for(let i=0;i<n;i++){const f=form[i];gapOf[i]=f.gap*(.80+.30*sin(k*5+1))+1.5*sin(k*9+f.a);laneOf[i]=max(1.3,f.lane+.45*sin(k*7+f.b))}
  for(let e=1;e<n;e++){const b=inside[e];let y=laneOf[b];for(let d=0;d<e;d++){const a=inside[d],w=room(abs(gapOf[a]-gapOf[b]));if(w>0){const o=laneOf[a]+w-y;y+=o>.12?o:o>-.12?(o+.12)*(o+.12)/.48:0}}laneOf[b]=y}}
 const api={tris:0,sets,
  // k = share of one circuit from the winning post round to it again, clockwise; cam = who is looking
  place(k,era,cam){
   api.tris=0;if(k===null||k===undefined){for(const s of sets)s.m.visible=false;for(const v of C.U.uRun.value)v.w=0;return}
   const l=era===2?C.loops.now:C.loops.old,w0=era===2?0:sand,D=k*l.L,at=cam?.matrixWorld.elements,view=cam?2*Math.tan(cam.fov*PI/360):1,first=mover.at!==E.post.frame,ok=mover.fresh(mover.at);for(const s of sets)s.m.count=0
   spread(k);const spot=i=>{l.at(gapOf[i]-D,w0+laneOf[i],q);return D-gapOf[i]},away=()=>at?hypot(q[0]-at[12],floorY+1.2-at[13],-q[1]-at[14])*view:0
   let reach=NEAR;if(sets.length>1){for(let i=0;i<n;i++){spot(i);order[i]=away()}order.sort();reach=min(NEAR,order[MOST])}
   for(let i=0;i<n;i++){
    const d=spot(i),c=cos(q[2]),s=sin(q[2]),X=q[0],Y=C.field.level(q[0],q[1])??floorY,Z=-q[1],o=i*3
    if(first){const x=X-was[o],y=Y-was[o+1],z=Z-was[o+2],on=ok&&x*x+y*y+z*z<9;by[o]=on?x:0;by[o+1]=on?y:0;by[o+2]=on?z:0}was[o]=X;was[o+1]=Y;was[o+2]=Z
    C.U.uRun.value[i].set(X,Z,q[2],1+(d/STRIDE+i*.37)%1);const S=sets[sets.length>1&&(!at||away()>=reach)?1:0],e=S.m.count++,M=S.m.instanceMatrix.array,j=e*16,A=S.a
    const {long:u,high:v0,wide:w}=form[i];M[j]=c*u;M[j+1]=0;M[j+2]=-s*u;M[j+3]=0;M[j+4]=0;M[j+5]=v0;M[j+6]=0;M[j+7]=0;M[j+8]=s*w;M[j+9]=0;M[j+10]=c*w;M[j+11]=0;M[j+12]=X;M[j+13]=Y;M[j+14]=Z;M[j+15]=1
    A.aCoat.array.set(coat[i],e*3);A.aSilk.array.set(silk[i][0],e*3);A.aTrim.array.set(silk[i][1],e*3);A.aGait.array[e*2]=d/STRIDE+i*.37;A.aGait.array[e*2+1]=i+1;for(let v=0;v<3;v++)A.aBy.array[e*3+v]=by[o+v]}
   for(const s of sets){s.m.visible=s.m.count>0;if(!s.m.count)continue;s.m.instanceMatrix.needsUpdate=true;for(const v in s.a)s.a[v].needsUpdate=true;api.tris+=s.m.count*s.tris}
   mover.now()
  },
  leader(k,era,o){const l=era===2?C.loops.now:C.loops.old;l.at(-k*l.L,(era===2?0:sand)+3.5,q);o[0]=q[0];o[1]=q[1];o[2]=C.field.level(q[0],q[1])??floorY;o[3]=q[2]*180/PI;return o}}
 return api
}
