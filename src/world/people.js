// People of every period. Bodies, clothes, hats and tools are small patches kept in one texture; a skeleton in the
// vertex shader walks, sits, sweeps, hammers and talks with them as a pure function of time, so a street of 1922 and
// a race night of 2022 are the same few draw calls. Feet are solved from the ground up and never slide.
import {T,PI,U,sin,cos,abs,min,max,exp,pow,sqrt,floor,atan2,hypot,sat,mix,smooth,rng} from '../engine/util.js'
import {tone} from '../engine/kit.js'
import {WALKS,LANES,CYCLE,WIDENED,signal,offset} from './lanes.js'
import {garden,ground as lot,inside,lotAt,stageAt,GATE,OLDFRONT,STAIR22,WALK22,WELL32} from '../campus/site.js'
const {sign,round}=Math,TAU=PI*2,RAD=PI/180
const pw=(v,k)=>sign(v)*pow(abs(v),k)

// ---------------------------------------------------------------- shapes
// Patch sizes: columns round a part by rings along it. A figure is a list of patches.
const GRID={A:[20,18],B:[16,14],C:[10,12],D:[8,6],E:[6,3]},KEYS=Object.keys(GRID),TRIS=KEYS.map(k=>GRID[k][0]*GRID[k][1]*2)
// What carries a patch (the numbers are used in the shader).
const ON={trunk:0,neck:1,head:2,legL:3,legR:4,footL:5,footR:6,armL:7,armR:8,handL:9,handR:10,hangL:11,hangR:12,shaft:13,pole:14,basket:15,root:16,wheel:17,chest:18,both:19,skirt:20,crowd:21}
// What a patch is painted as.
const AS={face:0,hair:1,trunk:2,arm:3,leg:4,skirt:5,hand:6,shoe:7,hat:8,prop:9,collar:10,mask:11,glasses:12,crowd:13,veil:14}
class Shapes{
 constructor(){this.v=[];this.n=0;this.at={}}
 // fn(u 0-1, k) gives [x,y,z,mask,occlusion,extra]; rows lists the values of k at which each grid cuts the shape.
 add(name,on,as,rows,fn,{warp=u=>u,weight=0,side=0,open=false}={}){
  const base=this.at[name]={}
  for(const g in rows){
   const [nu,nv]=GRID[g],V=rows[g],c=nu+1,m=c*(nv+1),P=[],N=[];if(V.length!==nv+1)throw Error(name+' '+g+' needs '+(nv+1)+' rings, has '+V.length)
   let cx=0,cy=0,cz=0;const f=side<0?(u,k)=>{const p=fn(u,k);p[1]=-p[1];return p}:fn
   for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const p=f(warp(i/nu),V[j]);P.push(p);cx+=p[0]/m;cy+=p[1]/m;cz+=p[2]/m}
   let out=0;const lo=V[0],hi=V[nv]
   for(let j=0;j<=nv;j++){
    const gap=max(1e-3,min(j?V[j]-V[j-1]:1e9,j<nv?V[j+1]-V[j]:1e9))*.4,k0=max(lo,V[j]-gap),k1=min(hi,V[j]+gap),rx=[0,0,0]
    for(let i=0;i<=nu;i++)for(let q=0;q<3;q++)rx[q]+=P[j*c+i][q]/c
    for(let i=0;i<=nu;i++){
     const u=warp(i/nu),d=.35*min(abs(warp(min(1,(i+1)/nu))-warp((min(nu-1,i))/nu)),abs(warp(max(1,i)/nu)-warp((max(1,i)-1)/nu))),wrap=x=>open?sat(x):x-floor(x)
     let kk0=k0,kk1=k1;const a=f(wrap(u+d),V[j]),b=f(wrap(u-d),V[j]),e=f(open?u:wrap(u),kk1),h=f(open?u:wrap(u),kk0)
     let tx=a[0]-b[0],ty=a[1]-b[1],tz=a[2]-b[2];const sx=e[0]-h[0],sy=e[1]-h[1],sz=e[2]-h[2]
     if(tx*tx+ty*ty+tz*tz<1e-10){const q=j<nv?V[j+1]:V[j-1],a2=f(wrap(u+d),q),b2=f(wrap(u-d),q);tx=a2[0]-b2[0];ty=a2[1]-b2[1];tz=a2[2]-b2[2]}
     let x=ty*sz-tz*sy,y=tz*sx-tx*sz,z=tx*sy-ty*sx;const l=hypot(x,y,z)||1;x/=l;y/=l;z/=l;N.push([x,y,z]);const p=P[j*c+i]
     out+=open?x*(p[0]-cx)+y*(p[1]-cy)+z*(p[2]-cz):x*(p[0]-rx[0])+y*(p[1]-rx[1])+z*(p[2]-rx[2])
    }
   }
   base[g]=this.n
   for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
    const q=j*c+(out<0?nu-i:i),p=P[q],n=N[q],s=out<0?-1:1,u=(out<0?nu-i:i)/nu
    this.v.push(p[0],p[1],p[2],on+as*32,n[0]*s,n[1]*s,n[2]*s,typeof weight==='function'?weight(p):p[5]??weight,V[j],warp(u),p[4]??1,p[3]??1)
   }
   this.n+=m
  }
  return this
 }
 pair(name,on,as,rows,fn,o={}){this.add(name+'L',ON[on+'L']??ON[on],as,rows,fn,{...o,side:1});return this.add(name+'R',ON[on+'R']??ON[on],as,rows,fn,{...o,side:-1})}
 texture(){const w=1024,h=Math.ceil(this.n*3/w),d=new Float32Array(w*h*4);d.set(this.v);const t=new T.DataTexture(d,w,h,T.RGBAFormat,T.FloatType);t.needsUpdate=true;this.v=null;return t}
}
// Smooth curve through rows of numbers; the first column is the key.
const table=R=>{const n=R.length,w=R[0].length;return z=>{
 if(z<=R[0][0])return R[0].slice(1);if(z>=R[n-1][0])return R[n-1].slice(1)
 let i=1;while(z>R[i][0])i++;const a=R[i-1],b=R[i],o=R[i-2]||a,e=R[i+1]||b,h=b[0]-a[0],t=(z-a[0])/h,t2=t*t,t3=t2*t,r=[]
 for(let q=1;q<w;q++){const m0=i>1?(b[q]-o[q])/(b[0]-o[0])*h:b[q]-a[q],m1=i<n-1?(e[q]-a[q])/(e[0]-a[0])*h:b[q]-a[q];r.push((2*t3-3*t2+1)*a[q]+(t3-2*t2+t)*m0+(3*t2-2*t3)*b[q]+(t3-t2)*m1)}
 return r}}
// A tube through rings [z, front radius, side radius, centre x, back radius, drop at the front, mask, squareness, occlusion]
const ring=(z,rf,ry=rf,cx=0,rb=rf,drop=0,mask=1,n=2,ao=1)=>[z,rf,ry,cx,rb,drop,mask,n,ao]
const tube=(R,from=PI)=>(u,k)=>{
 const i=min(R.length-2,max(0,floor(k))),t=k-i,a=R[i],b=R[i+1],g=q=>a[q]+(b[q]-a[q])*t,th=TAU*u+from,c=cos(th),s=sin(th),e=2/g(7),r=c>0?g(1):g(4)
 return [g(3)+r*pw(c,e),g(2)*pw(s,e),g(0)-g(5)*(c>0?c*c:0),g(6),g(8)]
}
const along=(fn,axis)=>(u,k)=>{const p=fn(u,k),[x,y,z]=p;if(axis==='x'){p[0]=z;p[2]=-x}else{p[1]=z;p[2]=-y}return p}
const moved=(fn,x,y,z,s=1)=>(u,k)=>{const p=fn(u,k);p[0]=p[0]*s+x;p[1]=p[1]*s+y;p[2]=p[2]*s+z;return p}
const seq=n=>Array.from({length:n+1},(_,i)=>i)
// ---- body measures for a height of 1.70 m: height, front, half width, centre, back
const MAN=table([[.76,.05,.10,-.01,.06],[.80,.085,.145,-.008,.094],[.85,.102,.166,-.008,.112],[.90,.104,.170,-.006,.116],[.96,.100,.163,-.003,.105],[1.03,.098,.153,0,.094],[1.10,.102,.155,.002,.090],[1.17,.108,.163,.002,.095],[1.24,.112,.172,0,.104],[1.30,.106,.178,-.003,.110],[1.345,.095,.178,-.006,.108],[1.378,.080,.166,-.009,.101],[1.402,.069,.136,-.011,.091],[1.422,.060,.100,-.012,.080],[1.445,.054,.068,-.012,.066],[1.48,.050,.056,-.010,.058]])
const WOMAN=table([[.76,.05,.10,-.01,.06],[.80,.085,.148,-.012,.098],[.85,.098,.170,-.012,.118],[.90,.098,.172,-.010,.120],[.96,.094,.160,-.006,.107],[1.02,.088,.140,-.002,.092],[1.08,.086,.129,0,.082],[1.14,.094,.134,.002,.084],[1.195,.112,.143,.003,.090],[1.235,.119,.149,.002,.094],[1.28,.108,.152,0,.098],[1.325,.085,.155,-.004,.098],[1.365,.069,.146,-.008,.091],[1.389,.059,.120,-.010,.082],[1.411,.051,.084,-.011,.070],[1.437,.046,.057,-.011,.057],[1.47,.043,.048,-.010,.050]])
// Body plus cloth: ease is the slack, drape how far the cloth falls straight from chest to hip instead of following the waist.
const body=(B,z,ease,drape=0,mask=1,ao=1,n=2.35)=>{
 const b=B(z);let [rf,ry,cx,rb]=b;if(drape&&z<1.24){const c=B(1.24),h=B(.88),t=sat((1.24-z)/.36),l=i=>mix(c[i],h[i],t);rf=mix(rf,max(rf,l(0)),drape);ry=mix(ry,max(ry,l(1)),drape);rb=mix(rb,max(rb,l(3)),drape)}
 const neck=1-smooth(1.36,1.43,z);return ring(z,rf+ease*neck,ry+ease*neck*.8,cx,rb+ease*neck,z>1.42?.018:0,mask,n,ao)
}
// Upper part tucked into trousers or a skirt: trousers from the crotch to the waistband, then the shirt.
const tucked=(B,ease=.012,drape=.35,top=1.447)=>[ring(.775,.004,.01,-.01,.004,0,0),body(B,.795,.004,0,0),body(B,.835,.008,0,0),body(B,.885,.009,0,0),body(B,.955,.008,0,0),body(B,1.03,.007,0,0),body(B,1.034,.001,0,1,.75),body(B,1.075,ease,drape),body(B,1.15,ease,drape),body(B,1.235,ease),body(B,1.30,ease*.9),body(B,1.35,ease*.8),body(B,1.39,ease*.6),body(B,1.42,.004),body(B,top,-.006,0,1,.7)]
// Upper part worn loose over the trousers, with an open hem at height z.
const loose=(B,z,ease=.018,drape=.8,flare=.01,n=2.35,top=1.447)=>{const h=max(.86,z),low=z<.80,a=body(B,h,ease,drape,1,1,n),r=(q,e,m=1,ao=1)=>ring(q,a[1]+e,a[2]+e+.008,a[3],a[4]+e,0,m,n,ao)
 return [low?ring(z+.09,.004,.01,0,.004,0,0,2,.2):ring(.775,.004,.01,-.01,.004,0,0),low?r(z+.085,-.05,0,.25):body(B,.80,.004,0,0),low?r(z+.05,-.02,0,.3):body(B,z-.004,.004,0,0,.7),r(z+.012,-.006,0,.4),r(z,flare),r(z+.07,flare*.6),
  body(B,mix(z+.07,1.17,.36),ease,drape,1,1,n),body(B,mix(z+.07,1.17,.7),ease,drape,1,1,n),body(B,1.17,ease,drape,1,1,n),body(B,1.24,ease,0,1,1,n),body(B,1.30,ease*.9,0,1,1,n),body(B,1.35,ease*.8,0,1,1,n+.1),body(B,1.39,ease*.6),body(B,1.42,.004),body(B,top,-.006,0,1,.7)]}
// Upper part of a dress, gown or long coat; the skirt patch takes over at the waist.
const bodice=(B,ease=.01,drape=.2,n=2.3,top=1.447)=>[.93,.965,1,1.035,1.07,1.11,1.15,1.195,1.24,1.285,1.33,1.365,1.395,1.42].map((z,i)=>body(B,z,i<2?-.004:ease*(z>1.3?.8:1),drape,1,1,n)).concat([body(B,top,-.006,0,1,.7)])
const TR={B:seq(14),C:[0,2,3,4,5,6,8,9,10,11,12,13,14],D:[1,4,6,8.5,10.6,12.3,14]},TW={B:seq(14),C:[0,1,3,4,5,6,7,8,9,10,11,12.5,14],D:[0,3,5.5,8,10.4,12.3,14]}
// ---- limbs, measured down from the shoulder or hip
const cap=(r,q=r,h=1)=>[ring(r*.90*h,.0005),ring(r*.66*h,r*.70,q*.70),ring(.004,r,q)]
const sleeve=(a,b,c,d,w,wide=0)=>[...cap(a,a*.94,.56),ring(-.06,a*.98),ring(-.14,b),ring(-.215,b*.97),ring(-.27,c),ring(-.31,c*.97),ring(-.375,d),ring(-.445,mix(d,w,.55)),ring(-.505,w*(wide?1.04:.96)),ring(-.532,w*1.04),ring(-.517,wide?w*.8:.021,wide?w*.8:.017,0,wide?w*.8:.021,0,1,2,.25)]
const short=(a,b,z,out=1)=>[...cap(a,a*.94,.56),ring(-.05,a),ring(z+.055,b),ring(z,b*out),ring(z+.012,.0425,.0425,0,.0425,0,0,2,.5),ring(min(z-.03,-.27),.041,.040,0,.041,0,0),ring(min(z-.05,-.315),.0405,.0395,0,.0405,0,0),ring(-.365,.0405,.0385,0,.0405,0,0),ring(-.44,.0335,.031,0,.0335,0,0),ring(-.51,.0275,.0235,0,.0275,0,0),ring(-.545,.026,.021,0,.026,0,0)]
// An arm without a sleeve: shoulder muscle, upper arm, elbow, forearm, wrist.
const naked=[...cap(.053,.050,.60),ring(-.05,.0515,.049,0,.052),ring(-.10,.0475,.0465,.001,.048),ring(-.16,.0435,.0425,.002,.0435),ring(-.215,.0410,.0405,.001,.0405),ring(-.27,.0400,.0385,0,.0405),ring(-.31,.0405,.0390,.001,.0400),ring(-.365,.0405,.0385,.002,.0390),ring(-.44,.0335,.031,.001,.0335),ring(-.51,.0275,.0235),ring(-.545,.026,.021)].map(r=>{r[6]=0;return r})
const AR={C:seq(12),D:[1,3,5,6.5,8.5,11,12],E:[1.4,5,7.5,11]}
const farArm=R=>{const f=tube(R);return (u,k)=>{const p=f(u,k);if(k>=11){p[2]=-.665;p[0]*=.6;p[1]*=.6;p[3]=0}return p}}
const trouser=(a,b,c,d,h=-.80)=>[...cap(a*.95,a*.90).map((q,i)=>{q[4]+=[0,.012,.020][i];return q}),ring(-.10,a*.96,a*.86,-.002,a+.004),ring(-.20,mix(a,b,.45),mix(a,b,.45)*.94),ring(-.30,mix(a,b,.8),mix(a,b,.8)*.95),ring(-.385,b,b*.95),ring(-.455,b*.98,b*.94),ring(mix(-.455,h,.3),mix(b,c,.6),mix(b,c,.6)*.95,-.004),ring(mix(-.455,h,.62),c,c*.95,-.004),ring(h+.05,mix(c,d,.7),mix(c,d,.7)*.95),ring(h,d,d*.95),ring(h+.012,min(d*.8,.042),min(d*.75,.038),0,min(d*.8,.042),0,1,2,.25)]
// Trousers that end above the ankle, with the shin below them.
const cropped=(a,b,c,z)=>{const S=table([[-.80,.031,.030,0,.036],[-.74,.032,.032,-.002,.037],[-.63,.040,.044,-.006,.053],[-.54,.046,.050,-.008,.062],[-.455,.050,.049,-.004,.056]]),shin=(q,m=0,ao=1)=>{const v=S(q);return ring(q,v[0],v[1],v[2],v[3],0,m,2,ao)}
 return [...cap(a*.95,a*.90),ring(-.10,a*.96,a*.86),ring(-.25,mix(a,b,.6),mix(a,b,.6)*.94),ring(-.385,b,b*.95),ring(-.47,mix(b,c,.4),mix(b,c,.4)*.95),ring(mix(-.47,z,.55),mix(b,c,.8),mix(b,c,.8)*.95),ring(z,c,c*.95),shin(z+.012,1,.3),shin(mix(z,-.80,.3),0,.75),shin(mix(z,-.80,.65)),shin(-.805)]}
const shorts=(a,b,z)=>[...cap(a*.95,a*.9),ring(-.10,a,a*.92),ring(z+.09,mix(a,b,.6),mix(a,b,.6)*.95),ring(z,b,b*.96),ring(z+.015,.066,.063,0,.066,0,0,2,.45),ring(min(z-.02,-.40),.056,.053,.002,.054,0,0),ring(-.455,.050,.049,-.004,.056,0,0),ring(-.54,.046,.050,-.008,.062,0,0),ring(-.63,.040,.044,-.006,.052,0,0),ring(-.74,.032,.032,-.002,.036,0,0),ring(-.80,.032,.030,0,.036,0,0)]
const bare=[...cap(.082,.078),ring(-.10,.083,.078),ring(-.20,.075,.070),ring(-.30,.064,.061),ring(-.385,.056,.053,.002),ring(-.455,.050,.049,-.004,.056),ring(-.53,.046,.050,-.008,.062),ring(-.62,.041,.045,-.006,.054),ring(-.70,.034,.036,-.004,.042),ring(-.765,.031,.030,0,.035),ring(-.81,.032,.030,0,.037)].map(r=>{r[6]=0;return r})
const LR={C:seq(12),D:[1,3,5,6.6,8.6,11,12],E:[1,5.4,11,12]}
const farLeg=R=>{const f=tube(R);return (u,k)=>{const p=f(u,k);if(k>=12){p[0]=.115+p[0]*.4;p[1]*=.8;p[2]=-.868+(p[0]-.115)*-.3;p[3]=-1}else if(k>=11&&p[2]>-.7)p[2]=-.82;return p}}
// Hand: palm, then fingers curling inward. Local z runs down the forearm, thumb forward, palm toward the body.
const hand=(curl,k0=.075)=>{const w=table([[0,.027,.019],[.03,.031,.0185],[.075,.041,.0155],[.11,.0385,.0115],[.145,.033,.0095],[.17,.024,.008],[.184,.003,.002]]),L=[[0,0,0]],n=40
 for(let i=1;i<=n;i++){const s=i/n*.184,a=curl*sat((s-k0)/(.184-k0)),p=L[i-1];L.push([p[0]-sin(a)*.184/n,p[1]-cos(a)*.184/n,a])}
 return (u,s)=>{const [hx,hy]=w(s),i=min(n-1,floor(s/.184*n)),t=s/.184*n-i,a=L[i],b=L[i+1],th=TAU*u,c=cos(th),q=sin(th),g=mix(a[2],b[2],t),y=pw(q,.8)*hy;return [pw(c,.85)*hx,mix(a[0],b[0],t)+y*cos(g),mix(a[1],b[1],t)-y*sin(g),1,1]}}
const shoe=(T,w=1,sole=0)=>{const f=table(T);return (u,x)=>{const [hw,t]=f(x),th=TAU*u+PI/8,c=cos(th),s=sin(th);return [x,hw*w*pw(s,.75),c>0?mix(-.058,t,pow(c,.85)):mix(-.058,-.079,pow(-c,.45)),1,1]}}
const SH=[-.062,-.042,0,.05,.105,.158,.192]
const LEATHER=[[-.064,.004,-.05],[-.05,.026,-.012],[0,.034,.02],[.05,.037,-.008],[.105,.0465,-.036],[.155,.042,-.050],[.194,.004,-.062]],PUMP=[[-.064,.004,-.05],[-.05,.024,-.022],[0,.029,-.012],[.05,.032,-.030],[.105,.041,-.045],[.155,.034,-.056],[.194,.003,-.066]]
const SNEAK=[[-.07,.004,-.05],[-.055,.031,-.004],[0,.039,.026],[.05,.043,0],[.105,.051,-.028],[.158,.048,-.040],[.202,.005,-.058]],BOOT=[[-.066,.004,-.04],[-.052,.034,.03],[0,.044,.05],[.05,.044,.01],[.105,.052,-.024],[.158,.048,-.038],[.200,.005,-.056]]
// ---- head. Height counts from the underside of the chin; the crown is at .232.
const CHIN=1.468,HEAD=table([[-.07,.046,.058,-.068,2],[-.03,.047,.054,-.064,2],[-.012,.055,.052,-.065,2],[0,.072,.050,-.066,1.8],[.016,.083,.051,-.067,1.78],[.032,.081,.0535,-.069,1.88],[.048,.085,.0575,-.073,2.05],[.063,.0825,.0615,-.079,2.2],[.085,.080,.0665,-.088,2.4],[.105,.080,.069,-.095,2.4],[.120,.0795,.0705,-.0985,2.4],[.137,.0885,.072,-.1005,2.35],[.16,.0885,.074,-.0995,2.3],[.182,.0765,.0735,-.093,2.2],[.203,.0535,.065,-.0745,2.1],[.219,.0325,.0475,-.054,2],[.228,.012,.028,-.036,2],[.232,-.012,.0005,-.0125,2]])
const G=(x,s)=>exp(-x*x/(s*s)*.5),NOSE=table([[.060,0,.013],[.066,.0095,.0125],[.073,.0185,.0122],[.081,.0185,.0110],[.090,.0145,.0095],[.102,.0095,.0085],[.113,.0050,.0080],[.124,.0015,.0080],[.135,0,.008]])
const face=(th,z,relief=1)=>{
 const [xf,w,xb,n]=HEAD(z),c=cos(th),s=sin(th),cx=mix(0,-.012,smooth(.17,.232,z));let x=c>0?cx+(xf-cx)*pow(c,2/n):cx-(cx-xb)*pow(-c,.95),y=w*pw(s,c>0?2/n:.98)
 if(relief&&c>.2&&z>-.01&&z<.17){const a=abs(y),fr=smooth(.25,.6,c)*relief,[h,sg]=NOSE(z)
  x+=fr*(h*G(y,sg)-.0085*G(a-.031,.0145)*G(z-.1185,.010)+.0022*G(z-.137,.007)*G(a-.022,.02)+.0035*G(a-.044,.016)*G(z-.095,.014)+.0052*G(y,.015)*(G(z-.0515,.0042)+.9*G(z-.0405,.0046))-.0022*G(y,.02)*G(z-.030,.005)+.0034*G(y,.016)*G(z-.013,.010)-.0012*G(a-.030,.010)*G(z-.052,.02))}
 return [x,y,z]
}
const skull=(th,z)=>{const q=max(-.3,(z-.115)/.1172),h=sqrt(max(0,1-q*q));return [cos(th)*h,sin(th)*h,q]}
const headAt=(th,z,out)=>{const p=face(th,z,0),n=skull(th,z);return [p[0]+n[0]*out,p[1]+n[1]*out,CHIN+p[2]+n[2]*out]}
// A shirt collar: a band round the neck folded over, with two points in front. low opens it at the throat.
const collar=(B,k,dy,ease,{gap=4,at=24,point=.054,low=0,fall=.040,out=.024}={})=>(u,v)=>{
 const th=TAU*u+PI,c=cos(th),s=sin(th),a=atan2(abs(s),c)/RAD,zf=mix(1.442,1.476,smooth(0,120,a))+dy-low*(1-smooth(0,75,a)),t=sat((v-2)/4),rx=(c>0?.058+low*.45:.064)*k,ry=.061*k
 const L=a<at?mix(.002,point,sat((a-gap)/(at-gap))):mix(point,fall,smooth(at,75,a)),z=v<1?zf-.030*(1-v):v<2?mix(zf-.002,zf+.0015,v-1):zf+.0015-L*t,o=v<2?.0035*min(v,1)*(v<1?0:1)+.0035*sat(v-1):.0035+.004*min(1,t*4)+out*t*smooth(10,90,a)
 let x=-.011+c*(rx+o),y=s*(ry+o)
 if(v>2&&c>0){const g=body(B,z,ease),q=abs(y)/g[2];if(q<1)x=max(x,g[3]+g[1]*pow(1-pow(q,g[7]),1/g[7])+.004)}
 return [x,y,z,1,v<1?.4:v>5?.8:1]}
// Columns crowd together at the face, where the features are.
const FACE=k=>u=>u+k*sin(TAU*u)/TAU
// Hair is a second skin over the skull that dives below it outside the hairline.
// line(|angle| in degrees) = lower edge above the chin; thick(angle, height) in metres.
const hair=(line,thick,low=-.02,wave=0)=>(u,k)=>{
 const th=TAU*u+PI,z=mix(low,.232,k),a=th>PI?abs(th-TAU):abs(th),d=a/RAD,l=line(d),on=smooth(l-.007,l+.010,z),t=on*thick(d,z)-(1-on)*.010
 const p=headAt(th,max(z,.045),0),q=headAt(th,z,t),b=z<.045&&d>75?mix(0,1,smooth(75,110,d)):0
 const w=wave?1+wave*(sin(d*.16+z*50)+sin(z*118+d*.05))*on:1
 return [mix(q[0],p[0]-on*thick(d,z),b)*1,mix(q[1],p[1]+sin(th)*on*thick(d,z),b)*w,q[2],on,1]
}
const HK=[0,.05,.11,.17,.24,.31,.39,.47,.55,.63,.71,.79,.87,.94,1],HR={B:HK,D:[0,.18,.38,.56,.74,.89,1]}
const knots=(...a)=>{const t=table(a);return d=>t(min(180,d))[0]}
// ---- hats sit on the head frame; heights are whole-body heights
const brim=(z,r0,rx,ry,dip)=>[ring(z-.004,r0,r0*.84,-.006,r0,0,.0,2.05,.55),ring(z-dip-.003,rx,ry,-.004,rx,dip*.5),ring(z-dip+.002,rx,ry,-.004,rx,dip*.5),ring(z+.004,r0+.004,r0*.85+.003,-.006,r0+.004)]
const HATS={
 fedora:[...brim(1.652,.099,.150,.138,.008),ring(1.664,.101,.0855,-.006,.101,0,.4),ring(1.682,.100,.085,-.006,.101,0,.4),ring(1.700,.097,.083,-.007,.099),ring(1.738,.086,.074,-.008,.094),ring(1.757,.066,.050,-.008,.082),ring(1.752,.040,.022,-.008,.055),ring(1.744,.002,.002,-.008,.002)],
 boater:[...brim(1.664,.097,.150,.140,0),ring(1.668,.0985,.0835,-.006,.0985,0,.4),ring(1.700,.0985,.0835,-.006,.0985,0,.4),ring(1.728,.0985,.0835,-.006,.0985),ring(1.739,.0975,.0825,-.006,.0975),ring(1.742,.088,.074,-.006,.088),ring(1.742,.045,.04,-.006,.045),ring(1.742,.002,.002,-.006,.002)],
 pith:[...brim(1.655,.100,.158,.134,.034),ring(1.664,.106,.092,-.006,.107,0,.4),ring(1.684,.106,.091,-.006,.107,0,.4),ring(1.712,.099,.085,-.006,.101),ring(1.744,.075,.064,-.006,.077),ring(1.765,.036,.031,-.006,.037),ring(1.772,.012,.011,-.006,.012),ring(1.781,.002,.002,-.006,.002)],
 bamboo:[ring(1.690,.098,.082,-.006,.098,0,0,2,.4),ring(1.632,.196,.19,-.006,.196,0,0,2,.6),ring(1.630,.207,.203,-.006,.207),ring(1.638,.205,.201,-.006,.205),ring(1.664,.160,.157,-.006,.160),ring(1.692,.118,.115,-.006,.118),ring(1.722,.078,.076,-.006,.078),ring(1.752,.045,.044,-.006,.045),ring(1.777,.020,.02,-.006,.02),ring(1.786,.008,.008,-.006,.008),ring(1.789,.002,.002,-.006,.002)],
 straw:[...brim(1.655,.099,.185,.176,.022),ring(1.666,.101,.086,-.006,.101,0,.4),ring(1.682,.100,.085,-.006,.101,0,.4),ring(1.708,.095,.081,-.006,.097),ring(1.735,.078,.067,-.006,.080),ring(1.747,.050,.043,-.006,.052),ring(1.750,.02,.02,-.006,.02),ring(1.751,.002,.002,-.006,.002)],
 cap:[ring(1.640,.094,.080,-.006,.098,0,0,2,.5),ring(1.636,.150,.060,.004,.099,.012,1,2.2),ring(1.641,.150,.062,.004,.100,.010,1,2.2),ring(1.650,.099,.0835,-.006,.102),ring(1.672,.100,.0835,-.006,.102),ring(1.694,.095,.080,-.007,.099),ring(1.712,.082,.069,-.008,.087),ring(1.726,.060,.05,-.009,.064),ring(1.733,.034,.029,-.010,.036),ring(1.736,.012,.011,-.010,.012),ring(1.737,.002,.002,-.010,.002)],
 flat:[ring(1.652,.094,.080,-.006,.098,0,0,2,.5),ring(1.648,.128,.072,.004,.100,.012,1,2.2),ring(1.654,.130,.074,.004,.101,.010,1,2.2),ring(1.660,.101,.086,-.006,.104),ring(1.674,.116,.104,-.004,.116),ring(1.694,.114,.106,-.008,.120),ring(1.712,.092,.088,-.012,.104),ring(1.722,.06,.058,-.014,.072),ring(1.727,.032,.03,-.014,.036),ring(1.728,.012,.011,-.014,.012),ring(1.728,.002,.002,-.014,.002)],
 helmet:[ring(1.652,.100,.086,-.006,.104,0,0,2,.4),ring(1.646,.142,.098,-.002,.118,.004,1,2.1),ring(1.651,.142,.099,-.002,.118,.002,1,2.1),ring(1.662,.112,.098,-.006,.115),ring(1.690,.110,.096,-.006,.113),ring(1.716,.100,.087,-.006,.103),ring(1.738,.082,.071,-.006,.084),ring(1.753,.058,.050,-.006,.06),ring(1.762,.032,.028,-.006,.033),ring(1.765,.012,.011,-.006,.012),ring(1.766,.002,.002,-.006,.002)],
 cloche:[ring(1.625,.094,.080,-.006,.098,0,0,2,.5),ring(1.594,.118,.098,-.004,.108,-.006),ring(1.599,.119,.099,-.004,.109,-.006),ring(1.616,.103,.0875,-.006,.107,-.004),ring(1.640,.103,.0875,-.006,.108,0,.4),ring(1.662,.102,.087,-.006,.107,0,.4),ring(1.690,.097,.083,-.007,.102),ring(1.715,.082,.07,-.009,.087),ring(1.732,.056,.048,-.010,.06),ring(1.740,.024,.022,-.010,.026),ring(1.742,.002,.002,-.010,.002)],
 bob:[ring(1.640,.094,.080,-.006,.098,0,0,2,.5),ring(1.622,.1085,.094,-.005,.111,-.012),ring(1.626,.112,.096,-.005,.114,-.012),ring(1.646,.106,.090,-.006,.109),ring(1.670,.103,.088,-.006,.106),ring(1.692,.096,.082,-.007,.099),ring(1.712,.082,.070,-.008,.086),ring(1.727,.058,.05,-.009,.062),ring(1.735,.032,.028,-.010,.034),ring(1.738,.012,.011,-.010,.012),ring(1.739,.002,.002,-.010,.002)]}
const HA={B:[0,1,2,3,3.6,4,4.6,5,5.6,6,6.6,7,8,9,10],D:[0,1.5,3,5,7,8.4,10],E:[1.5,3.4,7,9.4]}
// Sheets drawn through three curves, front edge, ridge and back edge, mirrored about the middle.
const sheet=(front,ridge,back,crisp=0)=>{const F=table(front),R=table(ridge),B=table(back);return (u,v)=>{const s=u*2-1,a=abs(s),f=F(a),r=R(a),b=B(a),w0=(1-v)*(1-v),w1=2*v*(1-v),w2=v*v,t=v*2,p=[0,1,2].map(i=>mix(f[i]*w0+(2*r[i]-(f[i]+b[i])*.5)*w1+b[i]*w2,t<1?mix(f[i],r[i],t):mix(r[i],b[i],t-1),crisp));return [p[0]-.004,p[1]*sign(s||1),CHIN+p[2],1,1,v]}}
const third=[0,1/12,2/12,3/12,4/12,5/12,6/12,7/12,8/12,9/12,10/12,11/12,1],sixth=[0,1/6,2/6,3/6,4/6,5/6,1]
// ---- small things: rods, boxes, discs
const rod=(r,z0,z1,r1=r)=>tube([ring(z0,.0005),ring(z0,r),ring(z1,r1),ring(z1,.0005)])
const box=(hx,hy,z0,z1,cx=0,t=1)=>tube([ring(z0,.0005,.0005,cx),ring(z0,hx*.97,hy*.97,cx,hx*.97,0,1,16),ring(z0+.006,hx,hy,cx,hx,0,1,16),ring(z1-.006,hx*t,hy*t,cx,hx*t,0,1,16),ring(z1,hx*t*.97,hy*t*.97,cx,hx*t*.97,0,1,16),ring(z1,hx*t*.6,hy*t*.6,cx,hx*t*.6,0,1,16),ring(z1,.0005,.0005,cx)])
const ball=(rx,ry,rz)=>(u,k)=>{const a=k*PI,b=TAU*u;return [sin(a)*cos(b)*rx,sin(a)*sin(b)*ry,cos(a)*rz,1,1]}
const R3=[0,1,2,3],R6=seq(6)
// ---- every patch, cut at the grids it is needed in
function shapes(){
 const s=new Shapes(),head=(u,z)=>{const p=face(TAU*u+PI,z);p[2]+=CHIN;return p.concat(1,z<0?mix(.45,.8,sat((z+.05)/.05)):1)},on=p=>smooth(1.428,1.476,p[2])
 s.add('head',ON.neck,AS.face,{A:[-.055,-.030,-.010,.003,.015,.028,.040,.052,.063,.074,.087,.101,.115,.128,.146,.170,.198,.220,.232],C:[-.055,-.015,.006,.028,.046,.062,.077,.098,.119,.142,.178,.214,.232],D:[-.055,.002,.040,.085,.140,.205,.232]},head,{warp:FACE(.55),weight:on})
 s.pair('ear','head',AS.face,{D:R6},(u,k)=>{const a=k/6*PI,b=TAU*u,x=sin(a)*cos(b),z=cos(a),y=sin(a)*sin(b);return [-.006+x*.0165*(1+.25*z)+z*.004,.0725+y*.0055+max(0,-x)*.013,CHIN+.092+z*.031,1,.9]},{})
 // trunks
 const both=(n,R,rows)=>s.add(n,ON.trunk,AS.trunk,rows,tube(R),{weight:p=>smooth(.97,1.19,p[2])})
 for(const [q,B] of [['M',MAN],['W',WOMAN]]){
  both('shirt'+q,tucked(B),TR);both('tee'+q,loose(B,.845,.016,.75,.004),TR);both('tunic'+q,loose(B,.775,.024,.95,.012,2.5),TR);both('jacket'+q,loose(B,.80,.026,q==='M'?.6:.35,.012,2.6),TR)
  both('gown'+q,bodice(B,q==='M'?.026:.022,.95,2.45),TW);both('dress'+q,bodice(B,.009,q==='M'?.6:.12),TW)
 }
 both('suit',loose(MAN,.765,.027,.55,.010,2.7),TR);both('coat',bodice(MAN,.028,.7,2.6),TW);both('work',loose(MAN,.80,.022,.95,.016),TR)
 // sleeves: long narrow, shirt, suit, wide, short, flared short, rolled, none
 const arm=(n,R)=>{const f=tube(R),g=farArm(R);s.pair(n,'arm',AS.arm,{C:AR.C,D:AR.D},f);s.pair(n+'.',"arm",AS.arm,{E:AR.E},g)}
 arm('shirtA',sleeve(.058,.054,.050,.046,.036));arm('suitA',sleeve(.064,.061,.058,.053,.045));arm('gownA',sleeve(.063,.062,.062,.064,.067,1));arm('workA',sleeve(.061,.058,.056,.057,.059,1));arm('aoA',sleeve(.058,.060,.069,.082,.092,1));arm('slimA',sleeve(.054,.048,.043,.0415,.031))
 arm('teeA',short(.058,.060,-.175,1.04));arm('capA',short(.054,.056,-.10,1.06));arm('flareA',short(.058,.070,-.215,1.12));arm('rollA',short(.057,.054,-.335,1.05));arm('bareA',naked)
 // legs
 const leg=(n,R)=>{const f=tube(R),g=farLeg(R);s.pair(n,'leg',AS.leg,{C:LR.C,D:LR.D},f);s.pair(n+'.','leg',AS.leg,{E:LR.E},g)}
 leg('straightP',trouser(.094,.076,.069,.074));leg('slimP',trouser(.090,.061,.051,.044,-.785));leg('wideP',trouser(.100,.092,.096,.108));leg('flareP',trouser(.090,.066,.078,.118));leg('samP',cropped(.098,.095,.098,-.73));leg('cropP',cropped(.098,.092,.090,-.60))
 leg('shortP',shorts(.096,.088,-.37));leg('longShortP',shorts(.098,.092,-.445));leg('miniP',shorts(.092,.080,-.20));leg('bareP',bare)
 // skirts carry numbers instead of points: see skirt() in the shader
 // A skirt keeps numbers instead of points, because the legs decide where it is: angle, share of the length, hem | hem radii, slack over the leg, top | waist radii, gap
 const skirt=(n,top,hem,wx,wy,hx,hy,leg,gap=0)=>{
  s.add(n,ON.skirt,AS.skirt,{B:seq(14).map(i=>i/14),C:third,D:sixth},(u,a)=>{const t=TAU*u+PI,r=mix(wx,hx,a);return [cos(t)*r,sin(t)*mix(wy,hy,a),mix(top,hem,a),1,1]})
  for(const g of ['B','C','D'])for(let i=0,o=s.at[n][g]*12;i<(GRID[g][0]+1)*(GRID[g][1]+1);i++,o+=12){const a=s.v[o+8],u=s.v[o+9];s.v.splice(o,3,gap?mix(gap,TAU-gap,u):TAU*u+PI,a,hem);s.v.splice(o+4,8,hx,hy,leg,top,wx,wy,1,gap)}
 }
 skirt('nurse20S',1.075,.40,.106,.140,.20,.245,.075);skirt('nurse30S',1.075,.30,.104,.137,.185,.225,.075);skirt('nurse50S',1.075,.44,.100,.136,.185,.225,.072);skirt('nurse00S',1.075,.47,.100,.136,.150,.190,.070)
 skirt('gownS',1.075,.13,.142,.186,.150,.196,.092);skirt('qipaoLongS',1.07,.24,.098,.134,.100,.132,.064);skirt('qipaoS',1.07,.46,.098,.134,.104,.140,.064);skirt('longS',1.07,.17,.104,.140,.215,.255,.075);skirt('midS',1.07,.40,.102,.138,.170,.210,.070);skirt('flareS',1.07,.46,.100,.136,.230,.275,.070);skirt('kneeS',1.06,.52,.100,.137,.118,.158,.070);skirt('miniS',1.05,.64,.102,.140,.140,.180,.075)
 skirt('coatS',1.075,.52,.138,.182,.165,.215,.090,.13);skirt('theatreS',1.075,.40,.142,.186,.152,.204,.092);skirt('apronS',1.03,.40,.120,.150,.150,.18,.085)
 // hands, feet
 const H={D:[0,.045,.085,.115,.145,.17,.184],E:[0,.07,.13,.184]},T0=(u,k)=>{const p=tube([ring(-.035,.012,.010),ring(-.062,.0125,.0105),ring(-.092,.0105,.009),ring(-.114,.003,.003)])(u,k),z=p[2]+.035;return [p[0]+.026-z*.42,p[1]-.004+z*.10,p[2],1,1]}
 s.pair('hand','hand',AS.hand,H,hand(.85));s.pair('grip','hand',AS.hand,H,hand(3.7,.070));s.pair('flatHand','hand',AS.hand,H,hand(.15));s.pair('thumb','hand',AS.hand,{E:R3},T0)
 const F={D:SH,E:[-.055,.0,.09,.19]};s.pair('leather','foot',AS.shoe,F,shoe(LEATHER));s.pair('pump','foot',AS.shoe,F,shoe(PUMP,.92));s.pair('sneaker','foot',AS.shoe,F,shoe(SNEAK));s.pair('boot','foot',AS.shoe,F,shoe(BOOT));s.pair('foot','foot',AS.shoe,F,shoe(PUMP,1.06))
 // hair: hairline above the chin by angle from the face, thickness by angle and height
 const add=(n,fn)=>s.add(n,ON.head,AS.hair,HR,fn,{warp:FACE(.35)}),top=(a,b,c)=>(d,z)=>mix(mix(a,b,smooth(60,130,d)),c,smooth(.15,.21,z))
 add('short',hair(knots([0,.181],[28,.183],[50,.168],[66,.128],[76,.098],[88,.118],[108,.122],[128,.062],[180,.040]),(d,z)=>mix(.0035,mix(.020,.016,smooth(40,120,d)),smooth(.10,.195,z)),.02))
 add('crop',hair(knots([0,.186],[28,.188],[50,.172],[66,.135],[76,.112],[88,.124],[108,.125],[128,.070],[180,.050]),top(.004,.006,.007),.03))
 add('shag',hair(knots([0,.166],[28,.168],[48,.150],[62,.108],[76,.062],[95,.050],[128,.020],[180,.000]),top(.016,.022,.026),-.02,.03))
 add('thin',hair(knots([0,.206],[28,.210],[50,.190],[66,.140],[76,.108],[88,.122],[108,.124],[128,.066],[180,.046]),top(.005,.010,.004),.03))
 add('back',hair(knots([0,.180],[28,.176],[50,.158],[64,.128],[78,.112],[92,.112],[120,.062],[180,.050]),top(.007,.011,.012),.03))
 add('bobbed',hair(knots([0,.146],[30,.146],[46,.138],[56,.100],[64,.052],[80,.020],[180,.012]),top(.017,.022,.022),-.004))
 add('modernBob',hair(knots([0,.176],[14,.186],[34,.160],[52,.110],[66,.040],[80,-.012],[180,-.020]),top(.014,.021,.020),-.045))
 add('waved',hair(knots([0,.180],[28,.176],[48,.150],[62,.108],[74,.058],[90,.028],[180,.006]),top(.024,.030,.024),-.02,.05))
 add('long',hair(knots([0,.178],[12,.190],[32,.166],[52,.110],[68,.020],[84,-.10],[180,-.17]),top(.013,.022,.018),-.19))
 s.add('bun',ON.head,AS.hair,{D:R6},moved((u,k)=>ball(.034,.040,.034)(u,k/6),-.116,0,CHIN+.095)).add('highBun',ON.head,AS.hair,{D:R6},moved((u,k)=>ball(.032,.034,.030)(u,k/6),-.082,0,CHIN+.218))
 s.add('tail',ON.head,AS.hair,{D:R6},(u,k)=>{const t=k/6,b=TAU*u,r=.024*pow(sin(PI*(.08+t*.84)),.7);return [-.108-.045*sin(min(1,t*1.4)*2.2)+cos(b)*r*.8,sin(b)*r,CHIN+.150-t*.215,1,1]})
 s.add('plait',ON.chest,AS.hair,{D:R6},(u,k)=>{const t=k/6,b=TAU*u,r=.019*(1-.45*t)+.0005;return [-.098-.036*sin(t*2.2)+cos(b)*r,sin(b)*r*1.1,1.53-t*.50,1,1]})
 // hats, caps, veil, mask, spectacles
 for(const h in HATS)s.add(h,ON.head,AS.hat,HA,tube(HATS[h].map(r=>[...r])))
 s.add('veil',ON.head,AS.veil,{B:seq(14).map(i=>i/14),C:third,D:sixth},sheet([[0,.107,0,.158],[.2,.092,.054,.150],[.38,.046,.090,.110],[.56,.022,.099,.055],[.72,.026,.104,.0],[.86,.030,.114,-.05],[1,.026,.126,-.098]],[[0,-.010,0,.258],[.2,-.016,.080,.250],[.38,-.030,.142,.200],[.56,-.042,.200,.122],[.72,-.050,.244,.042],[.86,-.052,.256,-.024],[1,-.045,.186,-.112]],[[0,-.150,0,.02],[.2,-.150,.045,.01],[.38,-.146,.085,-.01],[.56,-.140,.125,-.035],[.72,-.130,.160,-.06],[.86,-.115,.175,-.085],[1,-.09,.160,-.112]],.35),{open:true})
 s.add('foldedCap',ON.head,AS.veil,{B:seq(14).map(i=>i/14),C:third,D:sixth},sheet([[0,.042,0,.243],[.3,.034,.040,.236],[.6,.012,.074,.208],[.85,-.010,.090,.166],[1,-.024,.093,.140]],[[0,-.052,0,.300],[.3,-.056,.050,.292],[.6,-.066,.092,.262],[.85,-.074,.112,.206],[1,-.078,.112,.160]],[[0,-.100,0,.190],[.3,-.102,.034,.186],[.6,-.100,.064,.172],[.85,-.092,.086,.148],[1,-.082,.100,.128]],.8),{open:true})
 s.add('scarfCap',ON.head,AS.veil,{B:seq(14).map(i=>i/14),C:third,D:sixth},sheet([[0,.088,0,.184],[.3,.070,.050,.178],[.6,.020,.087,.150],[1,-.02,.088,.090]],[[0,0,0,.275],[.3,-.006,.066,.262],[.6,-.02,.108,.200],[1,-.045,.104,.105]],[[0,-.118,0,.085],[.3,-.115,.040,.08],[.6,-.098,.074,.075],[1,-.070,.088,.07]]),{open:true})
 s.add('faceMask',ON.head,AS.mask,{D:R6,E:R3.map(i=>i*2)},(u,k)=>{const th=(u-.5)*2.5,z=mix(-.004,.101,k/6),q=1-sq(u*2-1),p=headAt(th,z,.0045+.0085*q*sin(PI*sat((z+.008)/.112))),n=NOSE(z);p[0]+=G(p[1],n[1]*1.3)*n[0]*.95;return p.concat(1,1)},{open:true})
 const temple=table([[0,-.012,-.0815],[.24,.060,-.0785],[.31,.090,-.068],[.40,.1045,-.040],[.5,.1075,0],[.60,.1045,.040],[.69,.090,.068],[.76,.060,.0785],[1,-.012,.0815]])
 s.add('glasses',ON.head,AS.glasses,{D:sixth},(u,k)=>{const p=temple(u);return [p[0]+(k-.5)*.004,p[1],CHIN+mix(.096,.139,k),1,1]},{open:true,warp:u=>[0,.22,.30,.40,.5,.60,.70,.78,1][round(u*8)]})
 // collars
 const col=(n,R)=>s.add(n,ON.chest,AS.collar,{D:R6},tube(R));for(const [q,B,k,y] of [['M',MAN,1,0],['W',WOMAN,.90,-.012]]){s.add('fold'+q,ON.chest,AS.collar,{D:R6},collar(B,k,y,.012));s.add('open'+q,ON.chest,AS.collar,{D:R6},collar(B,k,y,.012,{gap:3,at:30,point:.052,low:.034}))}
 s.add('underM',ON.chest,AS.collar,{D:R6},collar(MAN,1,.003,.010,{gap:4,at:20,point:.043,fall:.018,out:.007}))
 for(const [q,k,y] of [['M',1,0],['W',.88,-.012]])col('stand'+q,[ring(1.426+y,.064*k,.082*k,-.012,.076*k,.018),ring(1.440+y,.060*k,.068*k,-.012,.067*k,.016),ring(1.455+y,.0585*k,.063*k,-.011,.0625*k,.015),ring(1.470+y,.058*k,.0615*k,-.010,.061*k,.015),ring(1.476+y,.058*k,.0615*k,-.010,.061*k,.015),ring(1.476+y,.054*k,.058*k,-.010,.057*k,.015,1,2,.5),ring(1.462+y,.052*k,.056*k,-.010,.055*k,.015,1,2,.3)])
 // ---- props; the weight channel holds the material (see PROPS in the shader), or the wheel centre
 const pr=(n,at,rows,fn,mat,o={})=>s.add(n,at,AS.prop,rows,fn,{weight:mat,...o}),M={own:0,bamboo:1,wood:2,steel:3,black:4,white:5,paper:6,straw:7,glow:8,red:9,spark:10,wheel:11,tile:12,greens:13}
 pr('pole',ON.pole,{D:[0,.5,1,1.5,2,2.5,3]},along(rod(.019,-.86,.86,.019),'x'),M.bamboo)
 for(const [n,x] of [['basketF',.82],['basketB',-.82]]){pr(n,ON.basket,{D:R6},moved(tube([ring(-.93,.0005),ring(-.93,.15),ring(-.88,.175),ring(-.66,.205),ring(-.655,.198,.198,0,.198,0,1,2,.6),ring(-.72,.17,.17,0,.17,0,1,2,.45),ring(-.74,.0005)]),x,0,0),M.straw)
  for(const [i,y] of [[0,1],[1,-1]])pr(n+'r'+i,ON.basket,{E:R3},(u,k)=>{const t=k/3,a=TAU*u,r=.0045;return [x+cos(a)*r+.0*y,y*.17*(1-t)+sin(a)*r,mix(-.68,-.01,t),1,1]},M.straw)}
 pr('load',ON.basket,{D:R6},moved((u,k)=>ball(.16,.16,.13)(u,k/6),.82,0,-.68),M.own).add('loadB',ON.basket,AS.prop,{D:R6},moved((u,k)=>ball(.16,.16,.12)(u,k/6),-.82,0,-.69),{weight:M.own})
 pr('broom',ON.shaft,{E:R3},rod(.012,-.62,.30),M.bamboo);pr('bristle',ON.shaft,{D:R6},tube([ring(-.55,.0005),ring(-.56,.022,.026),ring(-.62,.028,.06),ring(-.74,.040,.13),ring(-.86,.048,.19),ring(-.865,.03,.12),ring(-.865,.0005)]),M.straw)
 pr('hammer',ON.handR,{E:R3},moved(along(rod(.013,-.06,.27),'x'),0,0,-.085),M.wood);pr('hammerHead',ON.handR,{D:R6},moved(box(.022,.022,-.06,.06),.26,0,-.085),M.steel)
 pr('cane',ON.hangR,{E:R3},rod(.0095,-.845,.02),M.wood);pr('stick',ON.hangR,{E:R3},rod(.014,-.9,.35),M.bamboo)
 pr('bag',ON.hangR,{D:R6},box(.055,.15,-.36,-.10,0,.86),M.own);pr('bagL',ON.hangL,{D:R6},box(.055,.15,-.36,-.10,0,.86),M.own);pr('case',ON.hangR,{D:R6},box(.05,.21,-.38,-.07),M.own);pr('sack',ON.hangL,{D:R6},tube([ring(-.40,.0005),ring(-.40,.06,.11),ring(-.36,.085,.145),ring(-.20,.075,.13),ring(-.08,.03,.06),ring(-.01,.012,.022),ring(-.01,.0005)]),M.own)
 pr('strapR',ON.hangR,{E:R3},(u,k)=>{const a=TAU*u,t=k/3*PI;return [cos(a)*.005,cos(t)*.075+sin(a)*.004,-.11+sin(t)*.10,1,1]},M.own);pr('strapL',ON.hangL,{E:R3},(u,k)=>{const a=TAU*u,t=k/3*PI;return [cos(a)*.005,cos(t)*.075+sin(a)*.004,-.11+sin(t)*.10,1,1]},M.own)
 pr('pack',ON.chest,{D:R6},tube([ring(.99,.03,.05,-.185),ring(1.00,.07,.13,-.185,.07,0,1,3),ring(1.06,.085,.145,-.190,.085,0,1,3.4),ring(1.26,.075,.14,-.185,.075,0,1,3.4),ring(1.38,.055,.115,-.170,.055,0,1,2.8),ring(1.42,.03,.07,-.160,.03,0,1,2.4),ring(1.425,.0005,.0005,-.16)]),M.own)
 pr('sideBag',ON.chest,{D:R6},moved(box(.055,.14,-.30,-.04,0,.9),-.02,-.235,1.10),M.own)
 s.pair('canopy','hang',AS.prop,{D:R6},tube([ring(.80,.0005),ring(.785,.12),ring(.745,.27),ring(.68,.40),ring(.60,.50),ring(.598,.498),ring(.655,.39,.39,0,.39,0,1,2,.5)]),{weight:M.own})
 s.pair('shaft','hang',AS.prop,{E:R3},rod(.006,-.10,.84),{weight:M.black})
 pr('newspaper',ON.both,{D:R6},(u,k)=>{const y=(u-.5)*2,z=(k/6-.5);return [.02+.05*abs(y)-.02*z*z,y*.27,z*.40,1,1]},M.paper,{open:true})
 pr('phoneL',ON.handL,{E:R3},moved(tube([ring(-.075,.0005),ring(-.075,.036,.0045,0,.036,0,1,8),ring(.075,.036,.0045,0,.036,0,1,8),ring(.075,.0005)]),.0,-.022,-.105),M.glow);pr('phoneR',ON.handR,{E:R3},moved(tube([ring(-.075,.0005),ring(-.075,.036,.0045,0,.036,0,1,8),ring(.075,.036,.0045,0,.036,0,1,8),ring(.075,.0005)]),.0,.022,-.105),M.glow)
 pr('tray',ON.both,{D:R6},box(.15,.21,-.012,.012),M.steel);pr('crate',ON.both,{D:R6},box(.17,.22,-.09,.15),M.own);pr('clipboard',ON.handL,{D:R6},moved(box(.105,.008,-.15,.15),.05,-.035,-.13),M.paper);pr('scopes',ON.both,{D:R6},box(.05,.06,-.022,.022),M.black)
 pr('can',ON.hangR,{D:R6},tube([ring(-.31,.0005),ring(-.31,.10),ring(-.20,.105),ring(-.06,.10),ring(-.055,.10),ring(-.055,.09),ring(-.07,.0005)]),M.own);pr('spout',ON.hangR,{E:R3},(u,k)=>{const t=k/3,a=TAU*u,r=mix(.013,.022,t);return [mix(.09,.34,t)+cos(a)*r*.5,sin(a)*r,mix(-.26,-.05,t)+cos(a)*r,1,1]},M.own)
 pr('torch',ON.handR,{E:R3},moved(along(rod(.012,-.10,.16),'x'),0,0,-.085),M.steel);pr('spark',ON.handR,{D:R6},moved((u,k)=>ball(.05,.05,.05)(u,k/6),.19,0,-.085),M.spark);pr('shield',ON.head,{D:R6},(u,k)=>{const th=(u-.5)*2.7,p=headAt(th,mix(.02,.20,k/6),.045);return p.concat(1,1)},M.black,{open:true})
 // wheelchair, trolley: they stand on the ground in front of whoever pushes them
 pr('seat',ON.root,{D:R6},box(.21,.215,.45,.50,.80),M.own);pr('seatBack',ON.root,{D:R6},moved(box(.022,.20,.0,.42),.575,0,.50),M.own)
 for(const y of [1,-1]){const q=y>0?'L':'R',tubeAt=(n,a,b,r=.011,m=M.steel)=>pr(n+q,ON.root,{E:R3},(u,k)=>{const t=sat(k-1),e=max(.0005,r*min(1,k,3-k)),c=TAU*u,dx=b[0]-a[0],dz=b[2]-a[2],l=hypot(dx,dz)||1;return [mix(a[0],b[0],t)+cos(c)*e*dz/l,y*mix(a[1],b[1],t)+sin(c)*e,mix(a[2],b[2],t)-cos(c)*e*dx/l,1,1]},m)
  pr('wheel'+q,ON.wheel,{D:R6},(u,k)=>{const a=TAU*u,r=k/6*.363;return [cos(a)*r,y*.255,sin(a)*r,1,1]},.62);pr('caster'+q,ON.root,{D:R6},moved(along((u,k)=>ball(.075,.075,.014)(u,k/6),'y'),1.06,y*.20,.075),M.black)
  tubeAt('handle',[.44,.215,.93],[.585,.215,.90]);tubeAt('post',[.575,.215,.92],[.575,.215,.40]);tubeAt('rest',[.60,.225,.68],[.93,.225,.68],.018,M.black);tubeAt('shin',[1.0,.18,.47],[1.17,.15,.14])}
 pr('plate',ON.root,{D:R6},moved(box(.09,.15,-.012,.012),1.20,0,.12),M.black);pr('deck',ON.root,{D:R6},box(.40,.28,.13,.17,.88),M.own);pr('bow',ON.root,{E:R3},(u,k)=>{const a=TAU*u,q=abs(k-1.5);return [.46+cos(a)*.014,.24*sign(k-1.5||1)*min(1,q*2)+sin(a)*.012*max(0,q-.5),mix(.96,.15,max(0,q-.5))+sin(a)*.014*(1.5-q),1,1]},M.steel)
 pr('box1',ON.root,{D:R6},box(.24,.24,.17,.50,.95),M.tile);pr('box2',ON.root,{D:R6},box(.17,.20,.50,.76,.88),M.tile)
 for(const [i,x] of [[0,.58],[1,1.18]])for(const y of [1,-1])pr('roll'+i+(y>0?'L':'R'),ON.root,{E:R3},moved(along(rod(.06,-.02,.02),'y'),x,y*.22,.06),M.black)
 for(const y of [1,-1]){const q=y>0?'L':'R';pr('tub'+q,ON.root,{D:R6},moved(tube([ring(0,.0005),ring(0,.15),ring(.05,.175),ring(.20,.205),ring(.205,.198,.198,0,.198,0,1,2,.6),ring(.15,.17,.17,0,.17,0,1,2,.45),ring(.13,.0005)]),.60,y*.25,0),M.straw);pr('heap'+q,ON.root,{D:R6},moved((u,k)=>ball(.165,.165,.10)(u,k/6),.60,y*.25,.155),y>0?M.greens:M.own)}
 pr('stool',ON.root,{D:R6},box(.20,.20,.0,.44,-.02),M.wood);pr('bench',ON.root,{D:R6},box(.21,.55,.38,.43,-.03),M.wood)
 // a white bentwood chair; a plate camera on its stand, with the photographer's head under the cloth
 const strut=(a,b,r)=>(u,k)=>{const t=sat(k-1),e=max(.0005,r*min(1,k,3-k)),c=TAU*u,dx=b[0]-a[0],dz=b[2]-a[2],l=hypot(dx,dz)||1;return [mix(a[0],b[0],t)+cos(c)*e*dz/l,mix(a[1],b[1],t)+sin(c)*e,mix(a[2],b[2],t)-cos(c)*e*dx/l,1,1]}
 pr('chairSeat',ON.root,{D:R6},box(.205,.205,.415,.45,-.01),M.white);pr('chairBack',ON.root,{D:R6},box(.012,.185,.60,.86,-.225),M.white);[[.165,.17],[.165,-.17],[-.215,.18],[-.215,-.18]].forEach(([x,y],i)=>pr('chairLeg'+i,ON.root,{E:R3},moved(rod(.016,0,i<2?.42:.80),x,y,0),M.white))
 pr('chairArch',ON.root,{D:R6},(u,k)=>{const a=TAU*u,t=k/6*PI,e=.158+sin(a)*.011;return [.165+cos(a)*.011,cos(t)*e,.23+sin(t)*(e+.02),1,1]},M.white)
 pr('camBody',ON.root,{D:R6},box(.06,.12,1.30,1.53,.60),M.wood);pr('camBellows',ON.root,{D:R6},box(.10,.085,1.325,1.50,.74),M.black);pr('camFront',ON.root,{D:R6},box(.02,.10,1.31,1.52,.85),M.wood);pr('camLens',ON.root,{E:R3},moved(along(rod(.036,0,.075),'x'),.86,0,1.415),M.steel)
 pr('camCloth',ON.root,{D:R6},tube([ring(1.02,.27,.26,.28,.27),ring(1.14,.26,.25,.31,.26),ring(1.34,.25,.215,.35,.25),ring(1.50,.225,.17,.39,.225),ring(1.59,.16,.12,.41,.16),ring(1.62,.07,.06,.42,.07),ring(1.625,.0005,.0005,.42)]),M.black)
 ;[[1.06,0],[.40,.36],[.40,-.36]].forEach(([x,y],i)=>pr('camLeg'+i,ON.root,{E:R3},strut([.66,y*.12,1.31],[x,y,0],.015),M.wood))
 // whole bodies for the far crowd
 const c=[ring(0,.10,.13,.02,.06),ring(.86,.115,.165),ring(1.14,.115,.18),ring(1.37,.10,.215,-.005),ring(1.468,.055,.062),ring(1.60,.095,.082),ring(1.705,.004,.004)]
 s.add('crowd',ON.crowd,AS.crowd,{D:R6,E:[0,3,5,6]},tube(c)).add('seated',ON.crowd,AS.crowd,{E:R3},tube([ring(.86,.22,.18,.10,.10),ring(1.36,.10,.21,-.005),ring(1.56,.088,.080),ring(1.70,.004,.004)]))
 return s
}
const sq=x=>x*x
// ---------------------------------------------------------------- skeleton
// Lengths are for a height of 1.70 m and are scaled at the very end. x is forward, y to the left, z up.
// Where the wrists go for each arm mode: forward, outward, up, turn of the hand | where the elbow points, and whether
// the target moves with the chest (0) or stays with the ground (1).
const ARMS={swing:0,hold:1,pole:2,push:3,umbrella:4,look:5,ear:6,bag:7,behind:8,clasp:9,akimbo:10,fold:11,read:12,signal:13,cheer:14,cane:15,lap:16,talk:17,sweep:18,hammer:19,tie:20,weld:21,rail:22,reach:23,water:24,point:25,scopes:26,lead:27,led:28,strap:29,write:30,help:31}
const AIM=[[0,0,0,0, 0,0,0,0],[.30,.145,1.08,.9, -.5,.6,-1,0],[.23,.11,1.43,.2, 0,.7,-1,0],[.455,.205,.955,1.35, -1,.5,-.5,1],[.215,.115,1.20,.1, -.5,.4,-1,0],[.285,.045,1.235,-.5, -.2,.6,-1,0],[.045,.098,1.50,-.3, .5,.8,-1,0],[.02,.235,.815,.1, -1,.1,0,1],
 [-.175,.015,.985,-1.4, -.3,1,.1,0],[.175,.030,.925,.7, -.5,1,-.1,0],[.005,.200,1.035,-.9, -.35,1,0,0],[.205,.030,1.165,.35, .1,.9,-1,0],[.34,.215,1.22,.2, -.2,.7,-1,0],[.26,.36,1.50,0, 0,.6,-1,0],[.12,.23,1.86,0, .1,1,-.5,0],[.15,.235,.865,.4, -1,.3,0,1],
 [.30,.095,0,1.2, -.6,.9,0,1],[.27,.17,1.17,0, -.4,.6,-1,0],[.36,.02,.92,.6, -.4,.8,-.6,0],[.42,.12,1.14,.2, -.3,.7,-1,0],[.36,.075,1.42,.5, 0,.8,-1,0],[.42,.065,1.12,.6, -.2,.9,-.8,0],[.34,.24,0,1.3, -.6,.8,-.4,1],[.20,.21,1.80,.6, .2,1,-.5,0],
 [.33,.17,.90,.1, -1,.4,0,0],[.55,.22,1.41,.9, -.2,.4,-1,0],[.165,.052,1.545,.4, .15,.9,-.9,0],[.05,.285,.80,.1, -1,.3,0,1],[.02,.24,1.33,.1, -.3,1,-.2,0],[.135,.095,1.235,.6, -.2,.9,-.9,0],[.31,.03,1.155,.9, -.2,.8,-1,0],[.24,.30,1.06,.9, -.4,.7,-1,0]]
const v4=a=>'vec4('+a.map(v=>v.toFixed(3)).join(',')+')'
const MOVE=`
uniform highp sampler2D tShape,tFig;in vec2 aPart; // row in the figure table, first vertex of the shape
out vec4 vR,vS;flat out vec4 vA,vB,vC,vD,vE;       // rest position and mask | row, column, occlusion, bend | colours with slot, style, pattern, nearness | seed, age, face, fade
#define TAU 6.2831853
const vec4 AT[32]=vec4[32](${AIM.map(a=>v4(a.slice(0,4))).join(',')});
const vec4 AH[32]=vec4[32](${AIM.map(a=>v4(a.slice(4))).join(',')});
int mL,mR,mA;float gPh,gT,gStr,gSF,gSL,gH,gG,gLook,gLean,gNod,gSeed,gS,gGir,gSw,gHs,gStoop,uL,sft,bent,gFem;
vec3 PC,WP,HP;mat3 RP,RC,RH,RY;
struct Seg{vec3 A,B,C,s;float l;}; // joint, middle joint, end, hinge axis, length of the first bone
mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}
float h1(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float sq1(float x){return x*x;}
// Heads turn in quick moves with rests between them.
float glance(float t,float k){float i=floor(t),f=smoothstep(0.,.22,t-i);return mix(h1(i-1.+k*91.7),h1(i+k*91.7),f)*2.-1.;}
vec3 unp(float v){float r=floor(v/65536.),g=floor((v-r*65536.)/256.);return sq1(1./255.)*vec3(r,g,v-r*65536.-g*256.)*vec3(r,g,v-r*65536.-g*256.);}
vec4 sh(int i){return texelFetch(tShape,ivec2(i&1023,i>>10),0);}
vec4 fig(int i){return texelFetch(tFig,ivec2(i,int(aPart.x+.5)),0);}
void root(){
 uL=fract(gPh);float k=gG,st=1.-k,c=cos(TAU*uL),s=sin(TAU*(uL-.05)),g=gStr/1.22,yw,rl,tw,tl,pit=gLean+.035*k;
 float a=.3*gStr-.0385,hz=sqrt(max(.2,.6496-a*a))+.093,up=hz+(.886-hz)*.75*(.5-.5*cos(2.*TAU*(uL-.06)));
 sft=clamp(sin(gT*.37+gSeed*41.)+.7*sin(gT*.21+gSeed*17.),-1.,1.); // which leg carries the weight
 PC=vec3(-.35*gLean*st,.017*s*k*g+.034*sft*st,mix(.884-.004*sft*sft,up,k)+.04);
 yw=-.11*c*k*g;rl=.045*s*k*g+.055*sft*st;tw=.10*c*k*g+.05*sin(gT*.29+gSeed*9.)*st;tl=-.03*s*k*g-.045*sft*st;
 float look=gLook+(.10+.42*st)*glance(gT*.31+gSeed*5.,gSeed),nod=gNod+gStoop*.2+.05*glance(gT*.23+3.+gSeed*3.,gSeed+.3);
 if(mL==2){PC=vec3(0.,0.,gH+.125);yw=rl=0.;tl=.03*sft;}
 else if(mL==3){PC=vec3(-.20+.02*sft,0.,.35);yw=rl=tl=0.;}
 if(mR==18){float q=sin(gT*2.5);tw+=.16*q;nod+=.35;look=.2*q-.15;}
 if(mR==19){float q=fract(gT*.85);tw+=.10*sin(TAU*q);look*=.15;}
 if(mR==13){tw+=.12*sin(gT*2.6);}
 if(mR==14&&mA==14)PC.z+=.012*max(0.,sin(gT*7.+gSeed*9.));
 RY=rz(yw);RP=RY*rx(rl)*ry(mL==2?-.05:pit*.35);RC=rz(tw)*rx(tl)*ry(pit+gStoop*.32);
 WP=PC+RP*vec3(0.,0.,.13);HP=WP+RC*vec3(-.004+gStoop*.05,0.,.415);RH=rz(tw*.3+look)*rx(-.05*sft*st)*ry(nod+pit*.3);
}
// One leg through a step: u from heel strike to heel strike, L the stride. Gives the ankle over the ground point
// under the body, the pitch of the foot (+ toes up) and the bend of the toes. While the foot is down it stays put.
void gait(float u,float L,out vec2 p,out float q,out float toe){
 float g=min(1.15,L/1.22),x=.3*L-L*min(u,.62),e=-.98*g*pow(smoothstep(.30,.65,min(u,.62)),1.5),h=.34*g*(1.-smoothstep(0.,.10,u));
 if(u<.12){q=h;p=vec2(x-.055,0.)+.055*vec2(cos(q),sin(q))+.08*vec2(-sin(q),cos(q));toe=0.;return;}
 q=e;p=vec2(x+.115,0.)-.115*vec2(cos(q),sin(q))+.08*vec2(-sin(q),cos(q));toe=-q;if(u<=.62)return;
 float w=(u-.62)/.38,q1=.34*g,w2=w*w,w3=w2*w;vec2 b=vec2(.3*L-.055,0.)+.055*vec2(cos(q1),sin(q1))+.08*vec2(-sin(q1),cos(q1));
 p.x=(2.*w3-3.*w2+1.)*p.x+(w3-2.*w2+w)*.18*L+(3.*w2-2.*w3)*b.x-(w3-w2)*.30*L;p.y=mix(p.y,b.y,w)+.055*g*sin(PI1*w);q=mix(q,q1,smoothstep(0.,.62,w));toe*=1.-smoothstep(0.,.25,w);
}
Seg leg(float sd,out mat3 F,out float toe){
 float q,o=sd*(gG>.5?.08:.16),u=fract(uL+(sd>0.?0.:.5)),sp=mix(.092+.034*fract(gSeed*7.3),.066+.022*fract(gSeed*7.3),gFem),fx=sd*(fract(gSeed*3.7)-.5)*.12;vec2 w;gait(u,gStr,w,q,toe);
 vec3 H=PC+RP*vec3(-.006,sd*.088,-.04),hint=vec3(1.,0.,0.),A=vec3(fx,sd*sp,.08+gSF*fx+gSL*sd*sp);
 if(mL==2){A=vec3(.42+sd*(fract(gSeed*5.1)-.5)*.16,sd*(.085+.05*fract(gSeed*9.7)),.08);hint=vec3(1.,sd*.12,1.);}
 else if(mL==3){A=vec3(.06,sd*.16,.08);hint=vec3(1.,sd*.35,.6);o=sd*.35;}
 else if(mL==4&&sd<0.)A=vec3(.20,-.12,.08+gH);
 q*=gG;toe*=gG;A=mix(A,vec3(w.x,sd*.068,w.y+gSF*w.x+gSL*sd*.068),gG);if(abs(gSF)>.3)A.z+=gG*.12*sin(PI1*clamp((u-.62)/.38,0.,1.));F=rz(o)*ry(-q-(q>-.2&&abs(gSF)<.3?atan(gSF):0.));
 vec3 e=A-H;float d=length(e);e/=d;d=min(d,.8085);hint=rz(o*.7)*hint;vec3 k=normalize(hint-e*dot(hint,e));float a=(.0243+d*d)/(2.*d),h=sqrt(max(0.,.1764-a*a));
 Seg g;g.A=H;g.B=H+e*a+k*h;g.C=A;g.s=normalize(cross(k,e));g.l=.42;return g;
}
Seg arm(float sd,out mat3 H){
 int m=sd>0.?mA:mR;vec3 S=vec3(-.004,sd*.172*gSw,.300),T,k,e;float tw=0.,flex=0.;Seg g;
 if(m==0||m==7){ // hanging or swinging against the leg on the same side
  g.A=WP+RC*S;float w=-sd*cos(TAU*uL-.2)*gG,am=(m==7?.10:.44)*min(1.2,gStr/1.22),al=am*w+.05+.03*sin(gT*.5+gSeed*7.+sd),ga=(m==7?.10:.20+.03*sd)+am*.62*max(0.,w+.35*gG),be=(m==7?.13:.10)+.05*gGir-.02;
  vec3 d=normalize(vec3(sin(al),sd*sin(be),-cos(al)*cos(be))),f=normalize(vec3(1.,-sd*.30,0.));d=RY*d;f=normalize(f-d*dot(f,d));vec3 d2=d*cos(ga)+f*sin(ga);
  g.B=g.A+d*.285;g.C=g.B+d2*.245;g.s=normalize(cross(f,d));g.l=.285;tw=m==7?.35:.25;
 }else{
  vec4 t=AT[m],h=AH[m];T=t.xyz;k=h.xyz;tw=t.w;float a=gT+gSeed*50.;
  if(m==1)T.z+=.012*sin(TAU*uL*2.)*gG;
  if(m==2){T.y=.115;T.z=1.425;}
  if(m==5)T+=vec3(.004*sin(a*3.1),0.,.006*sin(a*2.3));
  if(m==13){float q=a*2.6;T=vec3(.30+.13*sin(q),.40-.16*cos(q),1.42+.10*sin(q));tw=.3;}
  if(m==14){float q=sin(a*6.+sd);T+=vec3(.05*q,0.,.05*q);}
  if(m==16){T.z=gH+.185;T.x+=.03*sd;}
  if(m==17){float q=sin(a*1.9+sd*1.3)*.6+sin(a*3.3)*.4,on=smoothstep(-.2,.5,sin(a*.47+sd));T=mix(vec3(.17,.10,1.06),T+vec3(.05*q,.05*sin(a*2.4),.07*q),on);tw=mix(.6,-.5,on);}
  if(m==18){float q=sin(gT*2.5);T=sd>0.?vec3(.23,.13,1.17):vec3(.40,-.02+.17*q,.90);tw=sd>0.?.9:.5;}
  if(m==19){float q=fract(gT*.85),r=q<.55?smoothstep(0.,.55,q):1.-smoothstep(.55,.70,q);T=mix(vec3(.47,.10,1.10),vec3(.12,.26,1.58),r);flex=-.7*r;}
  if(m==20)T+=vec3(.03*sin(a*2.7+sd),.05*sin(a*3.1+sd*2.),.05*sin(a*1.7+sd));
  if(m==21)T+=.004*vec3(sin(a*2.),sin(a*1.3),0.);
  if(m==22){T.z=gH;k.z-=.2;}
  if(m==24)T.z+=.02*sin(a);
  if(m==30)T+=.012*vec3(sin(a*7.),sin(a*5.),0.);
  if(h.w<.5){S.z+=.035*smoothstep(1.35,1.75,T.z);T=WP+RC*vec3(T.x,sd*T.y,T.z-1.06);k=RC*vec3(k.x,sd*k.y,k.z);}else{T.y*=sd;k.y*=sd;}
  g.A=WP+RC*S;e=T-g.A;float d=length(e);e/=d;d=clamp(d,.12,.527);k=normalize(k-e*dot(k,e));float a1=(.0212+d*d)/(2.*d),hh=sqrt(max(0.,.081225-a1*a1));
  g.B=g.A+e*a1+k*hh;g.C=g.A+e*d;g.s=normalize(cross(e,k));g.l=.285;
 }
 vec3 z=normalize(g.B-g.C);H=mat3(cross(g.s,z),g.s,z)*rz(-sd*tw)*rx(sd*flex);return g;
}
vec3 along(Seg g,vec3 q,inout vec3 n){ // place a point of a sleeve or trouser leg; the joint bends as a curve
 float w=smoothstep(.065,-.065,q.z+g.l);vec3 a=normalize(g.A-g.B),b=normalize(g.B-g.C),z=normalize(mix(a,b,w)),x=cross(g.s,z);bent=(1.-dot(a,b))*exp(-sq1((q.z+g.l)*9.));
 n=x*n.x+g.s*n.y+z*n.z;return g.B+x*q.x+g.s*q.y+z*(q.z+g.l);
}
// Skirts and gowns hang free from the waist, are pushed out by the legs, and lie along the thighs of someone sitting.
Seg l0,l1;
vec3 onLeg(Seg g,float q,out vec3 z){float w=smoothstep(.28,.56,q);z=normalize(mix(normalize(g.A-g.B),normalize(g.B-g.C),w));return q<.42?mix(g.A,g.B,q/.42):mix(g.B,g.C,(q-.42)/.39);}
vec3 skirt(float th,float s,vec4 a,vec4 b,vec4 c){
 float z=mix(b.w,a.z,s),q=.89-z,lo=clamp(q/(.89-a.z),0.,1.),sit=mL==2||mL==3?1.:0.;vec2 d=vec2(cos(th),sin(th)),hip=max(c.xy+vec2(-.002,.012),vec2(.112,.178)*vec2(gGir,1.)),r=mix(mix(c.xy*gGir,hip,smoothstep(b.w,.88,z)),max(b.xy,hip*.92),lo);if(d.x<0.)r.x*=1.10-.06*lo;
 float sw=.05*lo*lo*gG*min(1.3,gStr);r*=1.+.018*s*sin(th*5.+gSeed*30.+gT*.8);
 vec3 f=PC+(1.-sit)*vec3(-sw+.012*lo*sin(TAU*2.*uL)*gG,.02*lo*sin(TAU*uL-.6)*gG,0.)+(q<0.?RP:RY)*vec3(r.x*d.x-.004,r.y*d.y,z-.93);
 vec3 z0,z1,p0=onLeg(l0,max(q,0.),z0),p1=onLeg(l1,max(q,0.),z1),zz=normalize(z0+z1),yy=vec3(0.,1.,0.),xx=normalize(cross(yy,zz)),n=normalize(xx*d.x+yy*d.y),D=p0-p1;float t=smoothstep(-.55,.55,dot(D,n)/max(length(D),.10)),lr=(b.z+.024*(1.-smoothstep(.08,.42,q)))*gGir;
 vec3 l=mix(p1,p0,t)+n*lr;if(sit>.5)return mix(f,l+n*.006,smoothstep(-.07,.06,q));
 float push=dot(l-f,n);return f+n*(.018*log(1.+exp(push/.018)))*smoothstep(-.02,.10,q);
}
void displace(inout vec3 p,inout vec3 n){
 int vi=(int(aPart.y+.5)+int(position.x+.5))*3;vec4 a=sh(vi),b=sh(vi+1),c=sh(vi+2),f0=fig(0),f1=fig(1),f2=fig(2),f3=fig(3),f4=fig(4),f5=fig(5),f6=fig(6),f7=fig(7);
 int code=int(a.w+.5),on=code&31,slot=code>>5,modes=int(f1.x+.5);mL=modes&7;mR=(modes>>3)&31;mA=(modes>>8)&31;
 gPh=f1.y;gT=f1.z;gStr=f1.w;gSF=f2.x;gSL=f2.y;gH=f2.z;gG=f2.w;gLook=f3.x;gLean=f3.y;gNod=f3.z;gSeed=f3.w;gS=f4.x;gGir=f4.y;gSw=f4.z;gHs=f4.w;gStoop=f7.z;bent=0.;gFem=float((int(f7.y+.5)>>4)&1);
 vec3 q=a.xyz,m=b.xyz,o;float w=b.w,sd=(on&1)==1?1.:-1.;vR=vec4(q,c.w);vS=vec4(c.xyz,0.);root();
 if(on==0||on==1){
  float g=on==0?gGir:1.;q.x*=g;q.y*=mix(1.,g,.45)*mix(1.,gSw,on==0?smoothstep(1.2,1.33,q.z)*step(1.001,gSw):0.);if(on==0&&g>1.&&q.x>0.)q.x+=(g-1.)*.38*exp(-sq1((q.z-1.05)*8.5));
  if(on==1){bool fem=(int(f7.y+.5)&16)>0;float hz=q.z-1.468;if(fem)q.x-=.24*max(0.,q.x-.0795)*smoothstep(.054,.066,hz)*smoothstep(.13,.11,hz);q=vec3(q.xy*mix(1.,gHs,w),q.z);q.y*=1.+(fem?-.125:.0)*smoothstep(1.56,1.47,q.z)+.09*(fract(gSeed*23.7)-.5)*smoothstep(1.60,1.50,q.z)*smoothstep(1.44,1.48,q.z);}
  vec3 u,v;if(on==0){u=PC+RP*(q-vec3(0.,0.,.93));v=WP+RC*(q-vec3(0.,0.,1.06));o=mix(u,v,w);n=normalize(mix(RP*m,RC*m,w));}
  else{u=WP+RC*(q-vec3(0.,0.,1.06));v=HP+RH*((q-vec3(0.,0.,1.475))*vec3(1.,1.,gHs));o=mix(u,v,w);n=normalize(mix(RC*m,RH*m,w));}
 }
 else if(on==2){int hat=slot==1?(int(f7.y+.5)>>10)&7:0;if(hat>0){float z=hat==1?1.598:hat==2?1.624:hat==3?1.650:1.688,k=smoothstep(z-.008,z+.005,q.z);q.xy=vec2(-.008,0.)+(q.xy+vec2(.008,0.))*mix(1.,.82,k);} // hair lies flat under a hat
  o=HP+RH*((q-vec3(0.,0.,1.475))*gHs);n=RH*m;}
 else if(on<=6){mat3 F;float toe;Seg g=leg(sd,F,toe);if(on<=4){q.xy*=mix(1.,gGir,.8);n=m;o=along(g,q,n);}
  else{if(q.x>.115&&toe>0.){mat3 B=ry(-toe);q=vec3(.115,0.,-.072)+B*(q-vec3(.115,0.,-.072));m=B*m;}o=g.C+F*q;n=F*m;}}
 else if(on<=10){mat3 H;Seg g=arm(sd,H);if(on<=8){q.xy*=mix(1.,gGir,.7);n=m;o=along(g,q,n);o-=RC*vec3(0.,sd*.050*smoothstep(-.10,.035,q.z),0.);}else{o=g.C+H*q;n=H*m;}}
 else if(on<=13||on==19){
  mat3 HL,HR;Seg gr=arm(-1.,HR);vec3 PR=gr.C+HR*vec3(0.,0.,-.085);
  if(on==12||on==11){vec3 P=PR;if(on==11){Seg gl=arm(1.,HL);P=gl.C+HL*vec3(0.,0.,-.085);}float sway=.10*sin(TAU*2.*uL+1.)*gG;int md=on==11?mA:mR;mat3 M=md==4?rz(0.)*ry(.10+.02*sin(gT*1.7))*rx(.04*sin(gT*1.1)):md==15?ry(-.30*sin(TAU*uL)*gG-.06):ry(sway)*rx(sd*.05);o=P+M*q;n=M*m;}
  else{Seg gl=arm(1.,HL);vec3 PL=gl.C+HL*vec3(0.,0.,-.085);
   if(on==13){vec3 z=normalize(PL-PR),x=normalize(cross(vec3(0.,1.,0.),z)),y=cross(z,x);if(q.z<0.)q.z*=PR.z/max(.2,z.z)/.865;o=PR+x*q.x+y*q.y+z*q.z;n=x*m.x+y*m.y+z*m.z;}
   else{mat3 M=ry(mL==2?-.75:(mR==12?-.55:0.));o=(PL+PR)*.5+M*q+vec3(mR==12?.0:.02,0.,0.);n=M*m;}}
 }
 else if(on==14||on==15){
  vec3 P=WP+RC*vec3(.0,-.118*gSw,.405);float k=1.+.45*sin(2.*TAU*uL+.6)*gG;
  if(on==14){o=P+vec3(q.x,q.y,q.z-.060*q.x*q.x*k);n=normalize(m+vec3(.12*q.x*m.z*k,0.,0.));}
  else{float e=q.x>0.?.82:-.82;mat3 M=ry(.05*sin(2.*TAU*uL+e)*gG);o=P+vec3(e,0.,-.040*k)+M*(q-vec3(e,0.,0.));n=M*m;}
 }
 else if(on==16){o=q+vec3(0.,0.,gSF*q.x+gSL*q.y);n=m;}
 else if(on==17){float R=.335;mat3 M=ry(gPh*gStr/R);o=vec3(w,0.,R+.0)+M*q+vec3(0.,0.,gSF*w);n=M*m;}
 else if(on==18){float g=slot==10?1.:gGir;q.x*=g;o=WP+RC*(q-vec3(0.,0.,1.06));n=RC*m;}
 else if(on==20){mat3 F;float toe;l0=leg(1.,F,toe);l1=leg(-1.,F,toe);o=skirt(q.x,q.y,a,b,c);vec3 u=skirt(q.x+.10,q.y,a,b,c)-skirt(q.x-.10,q.y,a,b,c),v=skirt(q.x,min(1.,q.y+.03),a,b,c)-skirt(q.x,max(0.,q.y-.03),a,b,c);n=-normalize(cross(u,v));
  float z=mix(b.w,a.z,q.y);vec2 rr=mix(c.xy,b.xy,q.y);vR=vec4(cos(q.x)*rr.x,sin(q.x)*rr.y,z,1.);vS=vec4(q.y,q.x,mix(1.,.86,q.y),0.);}
 else{float l=clamp((.86-q.z)/.86,0.,1.),sd2=q.y>0.?1.:-1.;o=q;o.x+=sd2*.30*l*cos(TAU*uL)*gG+gLean*max(0.,q.z-.9);o.y+=.0;if(mL==2){o.z-=.86-gH-.09;if(q.z<.3)o=vec3(.40+q.x*.6,q.y,.02);}n=m;}
 vS.w=bent;if(on==7||on==8)vS.z*=mix(.62,1.,smoothstep(-.07,.03,a.y*sd-.10*smoothstep(-.10,-.45,a.z)*-1.));if(on==3||on==4)vS.z*=mix(.60,1.,smoothstep(-.10,.05,a.y*sd-.25*(a.z+.35)));
 vec3 F=vec3(cos(f0.w),0.,-sin(f0.w)),L=vec3(-sin(f0.w),0.,-cos(f0.w));p=f0.xyz+(F*o.x+L*o.y+vec3(0.,1.,0.)*o.z)*gS;
 #ifdef MOVES
 movedBy=fig(8).xyz;
 #endif
 n=normalize(F*n.x+L*n.y+vec3(0.,1.,0.)*n.z);
 // colours: c1 upper, c2 lower, c3 shoes, c4 accent, c5 hat or bag, skin, hair
 int st=int(f6.w+.5),face=int(f7.y+.5);vec3 c1=unp(f5.x),c2=unp(f5.y),c3=unp(f5.z),c4=unp(f5.w),sk=unp(f6.x),hr=unp(f6.y),c5=unp(f6.z);
 float up=float(st&31),pat=float((st>>5)&15),low=float((st>>9)&31);
 vA=vec4(c1,float(slot));vB=vec4(c2,up);vC=vec4(sk,pat);vD=vec4(c4,f3.w<0.?0.:floor(f7.w)*.5);vE=vec4(abs(gSeed),f7.x,float(face),fract(f7.w)*1.002);
 if(slot==0){vA.rgb=sk;vB=vec4(hr,up);vD.rgb=c4;}
 else if(slot==1)vA.rgb=hr;
 else if(slot==4){vA.rgb=c2;vB=vec4(c3,low);vD.rgb=c4;}
 else if(slot==5){bool own=((st>>14)&1)==1;if(own)vA.rgb=c2;vB=vec4(own?c1:c2,up);if(own)vC.w=low;}
 else if(slot==6)vA.rgb=sk;
 else if(slot==7){vA.rgb=c3;vB=vec4(c2,float((st>>15)&3));}
 else if(slot==8){vA.rgb=c5;vB.w=float((st>>17)&1);}
 else if(slot==14)vA.rgb=c5;
 else if(slot==9){vA.rgb=c5;vB.w=on==17?11.:w;}
 else if(slot==10){if(up==2.||up==7.)vA.rgb=vec3(.72,.70,.66);}
 else if(slot==13){int hem=(st>>18)&3;vB=vec4(hem>0&&((st>>14)&1)==0?c1:c2,float(hem));vD.rgb=hr;}
}
`.replaceAll('PI1','3.14159265')
// ---------------------------------------------------------------- paint: faces, seams, buttons and folds
const PAINT=`
in vec4 vR,vS;flat in vec4 vA,vB,vC,vD,vE;
float PX,HH; // metres per pixel, height of the relief drawn so far
uniform float uRaces; // floodlight on the course
// A race night at the rail: the masts ring the course and look inwards, the same light as on the crowd of the stands (racecourse.js),
// less the share that its wide lamps give everything.
vec3 masts(vec3 P,vec3 N){
 vec2 a=vec2(60.,195.),d=vec2(420.,97.),o=a+d*clamp(dot(P.xz-a,d)/dot(d,d),0.,1.)-P.xz;float r=length(o);vec3 l=normalize(vec3(o.x,r*.42+9.,o.y)),e=vec3(.60,.64,.66)*uRaces*mix(.16+.84*max(0.,dot(N,l)),1.,.35)*(1.-smoothstep(175.,340.,r))*mix(.34,1.,smoothstep(52.,96.,r));
 for(int i=0;i<4;i++)if(uPt[i].w>150.){l=uPt[i].xyz-P;float q=dot(l,l),w=uPt[i].w;if(q<w*w)e-=uPc[i].rgb*max(0.,dot(N,l)/sqrt(q)*.85+.15)/(q+.4)*sq(1.-q/(w*w));}
 return max(vec3(0.),e);}
float ln(float d,float w){return 1.-smoothstep(w,w+PX*1.3,abs(d));}
float dt(vec2 d,float r){return 1.-smoothstep(r,r+PX*1.3,length(d));}
float bx(vec2 d,vec2 h){vec2 q=abs(d)-h;return 1.-smoothstep(0.,PX*1.3,max(q.x,q.y));}
float seam(vec2 d,vec2 h){return bx(d,h)-bx(d,h-.0014-PX*.6);}
float up(float a,float x){return smoothstep(a-PX,a+PX,x);}
float fold(vec2 p){return abs(vnoise(p)*2.-1.);}
vec3 relief(vec3 N,float h){vec3 a=dFdx(vP),b=dFdy(vP),r=cross(b,N),t=cross(N,a);float k=dot(a,r);return normalize(abs(k)*N-sign(k)*(dFdx(h)*r+dFdy(h)*t));}
vec3 cloth(vec3 c,vec3 d,int k,vec2 q){ // q: metres round the body and up
 float far=smoothstep(.016,.004,PX);
 if(k==0)return c;
 if(k==1)return mix(c,d,mix(.16,ln(mod(q.x,.022)-.011,.0016),far));
 if(k==2)return mix(c,d,mix(.32,(step(.5,fract(q.x/.044))+step(.5,fract(q.y/.044)))*.34,far));
 if(k==3)return mix(c,d,mix(.12,dt(mod(q+vec2(mod(floor(q.y/.036),2.)*.018,0.),.036)-.018,.0055),far));
 if(k==4){for(int l=0;l<2;l++){vec2 g=(q+float(l)*vec2(.026,.031))/.052,o=vec2(hash22(floor(g)+float(l)*7.)-.5)*.5,f=(fract(g)-.5-o)*.052;float a=atan(f.y,f.x)+6.*hash11(floor(g).x*3.+floor(g).y*7.),r=l==0?.0135*(.74+.26*cos(a*5.)):.0085*(.55+.45*cos(a*2.));vec3 e=l==0?d:mix(d,vec3(.10,.14,.07),.7);c=mix(c,e,mix(.28,1.-smoothstep(r,r+.0015+PX,length(f)),far));if(l==0)c=mix(c,vec3(.55,.45,.20),(1.-smoothstep(.003,.0045+PX,length(f)))*far);}return c;}
 if(k==5)return mix(c,d,mix(.4,step(.55,fract(q.y/.052)),far));
 if(k==6)return c*(.86+.28*vnoise(q*230.));
 if(k==7){float b=bx(q-vec2(0.,1.225),vec2(.078,.062));return mix(c,d,b*smoothstep(.35,.5,vnoise(q*46.+vE.x*90.)));}
 return mix(c,d,step(q.y,1.13));
}
void face(inout Surf s){
 vec3 p=vR.xyz,c=vA.rgb,hair=vB.rgb;float z=p.z-1.468,y=p.y,a=abs(y),fr=smoothstep(.012,.04,p.x),nr=vD.w,age=vE.y,sd=vE.x;int f=int(vE.z+.5);bool fem=(f&16)>0;
 c*=1.+.10*(vnoise(p.yz*46.+sd*50.)-.5);
 float red=.55*fr*exp(-sq((a-.044)*34.)-sq((z-.080)*34.))+.35*fr*exp(-sq(y*62.)-sq((z-.077)*55.))+.45*smoothstep(.066,.074,a)*(1.-fr);c*=mix(vec3(1.),vec3(1.08,.80,.74),red);
 s.rough=.50-.08*fr*exp(-sq(y*30.)-sq((z-.155)*40.));s.f0=.028;s.trans=.06;
 if((f&8)>0)c=mix(c,c*vec3(.74,.77,.82),.42*fr*smoothstep(.074,.060,z)*smoothstep(-.012,.004,z)*(1.-.5*exp(-sq((z-.047)*150.)-sq(y*45.))));
 if(fr>.0&&z>-.01){
  // eyes: lids, white, iris; a blink every few seconds
  vec2 e=vec2(a-.0315,z-.1182);e.y-=e.x*.12;float ew=fem?1.10:1.,w=1.-sq(e.x/(.0154*sqrt(ew))),shut=step(.962,fract(uTime*.21+sd*13.)),hi=.0054*ew*w*(1.-.92*shut)*(1.-.22*age),lo=-.0039*ew*w*(1.-.6*shut),in1=up(e.y,hi)*up(lo,e.y)*step(0.,w)*fr;
  vec3 eye=vec3(.36,.33,.31)*(.45+.55*smoothstep(hi+.001,hi-.004,e.y));float gx=.0022*sin(floor(uTime*.7+sd*9.)*2.4+sd*20.);vec2 iq=vec2(e.x-sign(y)*gx,e.y-.0006);eye=mix(eye,vec3(.045,.024,.014),dt(iq,.0062));eye=mix(eye,vec3(.004),dt(iq,.0026));
  c*=1.-.34*exp(-sq(e.x*46.)-sq((e.y-.005)*64.));c=mix(c,eye,in1);s.rough=mix(s.rough,.10,in1*.9);s.trans*=1.-in1;
  c=mix(c,vec3(.014,.010,.009),(fem?.85:.62)*ln(e.y-hi,.00065)*step(-.08,w));c*=1.-.30*ln(e.y-hi-.0042,.0005)*step(0.,w)-.16*ln(e.y+.0062+.0035*w,.0008)*step(.1,w)*(1.+age);
  float bw=sq((a-.0305)/.0185),br=(1.-smoothstep(.55,1.,bw))*(1.-smoothstep(fem?.0014:.0021,fem?.0030:.0040,abs(z-.1392-.0042*(1.-bw)+.10*max(0.,a-.036))));c=mix(c,hair*.9+.004,br*(fem?.62:.78)*(.65+.35*vnoise(p.yz*900.)));
  // nose, mouth
  c*=1.-.24*exp(-sq((a-.0148)*150.)-sq((z-.0725)*85.))-.55*dt(vec2(a-.0068,z-.0655),.0022);
  float ml=.0462+.0009*cos(y*210.),mw=1.-sq(y/.0238),uh=.0062*mw*(1.-.28*exp(-sq(y*230.))),lh=.0076*mw,lip=up(z,ml+uh)*up(ml-lh,z)*step(0.,mw);
  c=mix(c,(f&4)>0?vec3(.36,.045,.045):c*vec3(.86,.50,.47),lip*(fem?.85:.62));s.rough=mix(s.rough,.36,lip);c*=1.-.62*ln(z-ml,.0006)*step(0.,mw)-.20*exp(-sq((z-.0335)*170.)-sq(y*70.));
  if((f&32)>0){float m=(1.-smoothstep(.55,1.,abs(y)/.027))*smoothstep(.0525,.0545,z)*smoothstep(.0645,.0615,z);c=mix(c,hair,m*.8);HH+=.0015*m;}
  // age: folds beside the nose, lines on the brow, softer eyes
  float old=smoothstep(.35,1.,age);HH-=old*(.0011*exp(-sq((a-.019-.30*(.072-z))*230.))*smoothstep(.036,.048,z)*smoothstep(.080,.070,z)+.0005*sin(z*950.)*smoothstep(.142,.150,z)*smoothstep(.176,.168,z)*exp(-sq(y*24.)));
  c*=1.-old*.12*exp(-sq((a-.021-.30*(.072-z))*200.))*smoothstep(.036,.048,z)*smoothstep(.080,.070,z);
 }
 // hair close to the scalp, so that no gap shows under the hair patch and distant heads have it at all
 float d=degrees(atan(y,p.x));d=abs(d);float hl=(f&64)>0?mix(mix(.172,.055,smoothstep(38.,66.,d)),.018,smoothstep(66.,100.,d)):mix(mix(.184,.112,smoothstep(38.,74.,d)),mix(.124,.056,smoothstep(104.,136.,d)),smoothstep(78.,90.,d))-.006;
 if((f&128)==0){float m=smoothstep(hl-.003,hl+.006,z+.004*(vnoise(vec2(d*1.1,z*300.))-.5));c=mix(c,hair,m*.96);s.rough=mix(s.rough,.45,m);s.trans*=1.-m;}
 if((f&1)>0){float m=up(z,.094-.45*max(0.,a-.030))*up(-.010,z)*smoothstep(-.012,.004,p.x);vec3 k=sd<.62?vec3(.42,.60,.72):sd<.86?vec3(.72):vec3(.03);c=mix(c,k,m);s.rough=mix(s.rough,.85,m);s.trans*=1.-m;}
 // a closed collar: the knot of the tie sits in its opening, linen beside it
 int up0=int(vB.w+.5);if((up0==2||up0==7)&&p.x>.0&&z<-.012){float kn=up(a,.0135+.10*(z+.052))*(1.-smoothstep(-.021,-.018,z));bool tied=!(up0==7&&fem);float in0=smoothstep(-.014,-.020,z);
  c=mix(c,vec3(.62,.60,.56)*(.55+.45*smoothstep(.0,.016,a-.012)),in0);if(tied){c=mix(c,vD.rgb*(.80+.25*vnoise(vec2(y*90.+z*130.,2.))),kn*in0);c*=1.-.35*in0*ln(a-(.0135+.10*(z+.052)),.0008);}s.rough=mix(s.rough,.88,in0);s.trans*=1.-in0;}
 if((f&2)>0&&nr<.9){vec2 g=vec2(a-.032,z-.1165);c=mix(c,vec3(.02),.8*fr*(bx(g,vec2(.023,.018))-bx(g,vec2(.0205,.0155))));}
 s.alb=c;
}
// Upper garments by style: 0 knit, 1 shirt, 2 suit, 3 frogs down the front, 4 closing at the side, 5 nurse with sash, 6 nurse with belt,
// 7 white coat, 8 safety vest, 9 zip, 10 pyjamas, 11 singlet, 12 scrubs, 13 dress, 14 khaki uniform, 15 open jacket over a shirt, 16 polo, 17 gown
void trunk(inout Surf s){
 vec3 p=vR.xyz,c=vA.rgb,lo=vB.rgb,sk=vC.rgb,d=vD.rgb;int st=int(vB.w+.5),pt=int(vC.w+.5);float m=vR.w,nr=vD.w,sd=vE.x,y=p.y,z=p.z,an=atan(p.y,p.x)*.155,f=smoothstep(.0,.03,p.x),w=step(.5,m);vec2 q=vec2(mix(an,y*1.25+.1*step(p.x,0.),smoothstep(1.24,1.33,z)),z);bool fem=(int(vE.z+.5)&16)>0;
 vec3 cc=cloth(c,d,pt,q);s.rough=.88;
 if(nr>.2){float fo=fold(vec2(q.x*17.+2.*sin(z*8.+sd*9.),z*8.+sd*30.)),soft=st==2||st==7||st==15||st==17?1.75:st==11||st==0?.7:1.,k=.35+.65*exp(-sq((z-1.06)*6.));HH+=(.0030*fo+.0016*vnoise(vec2(q.x*34.,z*26.)))*k*soft;s.ao*=1.-.26*min(1.,k*soft)*(1.-smoothstep(.0,.30,fo));}
 float but=0.;vec3 bc=mix(cc*1.25+.02,vec3(.30,.28,.25),.3);
 if(st==1||st==5||st==6||st==10||st==14||st==16){
  float lowr=st==16?1.27:.9;float pl=step(lowr,z);HH+=.0011*pl*f*up(-.013,y)*up(y,.015);cc*=1.-.18*f*pl*(ln(y-.0165,.0005)+ln(y+.0145,.0004));
  but=f*pl*dt(vec2(y,mod(z-1.075,st==16?.05:.088)-.044),.0052);
  if(st!=16&&st!=5){vec2 k=vec2(y-.082,z-1.232);cc*=1.-.26*f*seam(k,vec2(.050,.056));HH+=.0009*f*bx(k,vec2(.050,.056));if(st==14||st==10&&sd>.5||st==6){k.x=y+.082;cc*=1.-.26*f*seam(k,vec2(.050,.056));HH+=.0009*f*bx(k,vec2(.050,.056));}}
  cc*=1.-.12*ln(z-1.345-.02*abs(y),.0007);
  if(st==10){float e=f*ln(y-.017,.0022);cc=mix(cc,d,e);}
 }
 if(st==2||st==7||st==15){ // lapels, shirt and tie in the opening
  float z0=st==2?1.09:st==7?1.02:.80,v=(z-z0)/(1.445-z0),hw=.066*pow(max(v,0.),.85)+(st==15?.030:0.),op=f*step(0.,v)*up(abs(y),hw),lap=hw+.052*smoothstep(0.,.35,v)*smoothstep(1.02,.80,v),ed=f*step(0.,v);
  vec3 shirt=st==15?d:vec3(.72,.70,.66);float tie=st==15?0.:up(abs(y),.017+.012*smoothstep(1.42,1.10,z))*step(z,1.46);if(st==7&&fem)tie=0.;
  float le=abs(y)-lap;HH+=.0026*(1.-op)*ed*(1.-smoothstep(-.0035-PX,.0035+PX,le))+.0016*op*tie;cc*=1.-ed*(1.-op)*smoothstep(.97,.90,v)*(.42*exp(-max(le,0.)/.0065)*smoothstep(-.0008-PX,.0004,le)+.10*smoothstep(-.010,.0,le)*step(le,0.)); // the lapel lies on the coat and shades it
  float nt=ed*(1.-op)*ln(z-1.325-(abs(y)-hw)*.35,.0012+.3*PX)*step(abs(y),lap)*smoothstep(hw+.012,hw+.022,abs(y));cc*=1.-.40*nt;
  cc=mix(cc,mix(shirt*(1.-.25*smoothstep(hw-.022,hw,abs(y))),d*(.85+.3*vnoise(vec2(y*90.+z*130.,2.))),tie),op);
  if(v<0.)cc*=1.-.45*f*ln(y-.010,.0010);but=f*(st==2?dt(vec2(y-.002,z-1.065),.0085)+dt(vec2(y-.002,z-.965),.0085):st==7?dt(vec2(y-.004,mod(z-.90,.11)-.055),.0075)*step(z,1.0):0.);bc=st==7?vec3(.45,.43,.40):cc*.55;
  vec2 k=vec2(abs(y)-.112,z-(st==7?.955:.925));cc*=1.-.40*f*ln(k.y-.012,.0011)*step(abs(k.x),.066);HH+=.0014*f*bx(k,vec2(.066,.014));k=vec2(y-.100,z-1.245);cc*=1.-.35*f*ln(k.y,.0010)*step(abs(k.x),.046);
  if(st==7){k=vec2(y-.088,z-1.262);cc=mix(cc,sd<.5?vec3(.02,.03,.10):vec3(.25,.02,.02),f*(bx(k,vec2(.0022,.020))+bx(k-vec2(.010,-.003),vec2(.002,.018))));}
 }
 if(st==3){cc*=1.-.40*f*ln(y,.0010);HH+=.0009*f*step(0.,y);float kz=mod(z-.86,.105)-.0525;cc=mix(cc,d,f*max(bx(vec2(y,kz),vec2(.026,.0022)),dt(vec2(y,kz),.0062)));HH+=.0022*f*max(bx(vec2(y,kz),vec2(.026,.0022)),dt(vec2(y,kz),.0062));vec2 k=vec2(abs(y)-.095,z-.94);cc*=1.-.25*f*seam(k,vec2(.058,.062));}
 if(st==4){ // from the collar over the right breast to the armpit, then down the side
  float t=clamp((1.40-z)/.115,0.,1.),yl=-.150*pow(t,.62)*step(z,1.41),e=z>1.285?ln(y-yl,.0024)*f:ln(p.x-.012,.0024)*step(y,0.);cc=mix(cc,d,e*.92);HH+=.0014*e;
  vec2 k1=vec2(y+.012,z-1.398),k2=vec2(y+.092,z-1.345),k3=vec2(y+.150,z-1.285);but=f*max(dt(k1,.0060),max(dt(k2,.0060),dt(k3,.0060)));bc=d;but=max(but,step(y,0.)*dt(vec2(p.x-.012,mod(z,.12)-.06),.0055)*step(.95,z)*step(z,1.25));
 }
 if(st==5){float b=smoothstep(1.028,1.034,z)*smoothstep(1.108,1.102,z);HH+=.0024*b;cc*=1.-.22*(ln(z-1.030,.0010)+ln(z-1.106,.0010))-.10*ln(z-1.068,.0006);}
 if(st==6){float b=smoothstep(1.040,1.043,z)*smoothstep(1.080,1.077,z);HH+=.0022*b;cc*=1.-.25*(ln(z-1.0405,.0009)+ln(z-1.0795,.0009));float bk=f*seam(vec2(y,z-1.060),vec2(.020,.024));cc=mix(cc,vec3(.45),bk);
  vec2 k=vec2(y-.090,z-1.175);cc=mix(cc,vec3(.62,.66,.70),f*bx(k,vec2(.027,.017)));cc=mix(cc,vec3(.05,.10,.30),f*bx(k-vec2(0.,.010),vec2(.027,.004)));cc=mix(cc,vec3(.02,.05,.25),f*bx(vec2(y+.075,z-1.272),vec2(.0022,.022)));}
 if(st==8){vec3 t=mix(d,sk,0.);float v=(z-1.12)/.33,op=f*up(abs(y),.012+.075*max(0.,v));cc=mix(c,t,max(op,1.-smoothstep(-PX,PX,.070*length(vec2((abs(y)-.215)/.070,(z-1.36)/.14))-.070)));float b=ln(z-1.03,.024)+ln(z-1.155,.024)*step(z,1.2);b=max(b,ln(abs(y)-.098,.021)*step(1.03,z));b*=1.-op;cc=mix(cc,vec3(.60,.61,.60),b);s.f0=mix(s.f0,.10,b);s.rough=mix(s.rough,.45,b);HH+=.0010*b;but=0.;}
 if(st==9){cc*=1.-.5*f*ln(y,.0016);cc=mix(cc,vec3(.35),f*.7*ln(y,.0008));vec2 k=vec2(abs(y)-.10,z-1.0);cc*=1.-.35*f*ln(k.x*.8+k.y*.35,.0012)*step(abs(k.y),.07);HH+=.0016*fold(vec2(an*9.,z*24.));}
 if(st==11){ // round neck, deeper in front, and wide armholes
  float ay=abs(y),e=min(.070*length(vec2(ay/.070,max(0.,1.475-z)/mix(.112,.165,step(0.,p.x))))-.070,.098*length(vec2((ay-.205)/.098,(z-1.365)/.165))-.098),a=1.-smoothstep(-PX,PX,e);cc*=1.-.20*ln(e-.0045,.0007);HH+=.0016*(1.-a);cc=mix(cc,sk,a);s.rough=mix(s.rough,.55,a);}
 if(st==12||st==0||st==16||st==13||st==8){float deep=st==12?.115:st==13?.085:st==16?.05:.030,v=(1.452-z)/deep,op=f*step(z,1.46)*up(abs(y),(st==13?.074:.056)*(1.-pow(clamp(v,0.,1.),st==12?1.:2.)));vec3 in1=st==0&&sd<.0?d:sk;cc=mix(cc,in1,op);cc*=1.-.22*f*ln(abs(y)-(.062)*(1.-pow(clamp(v,0.,1.),2.)),.0012)*step(v,1.)*(st==13?0.:1.);if(st==12){vec2 k=vec2(y-.085,z-1.225);cc*=1.-.25*f*seam(k,vec2(.05,.055));}s.rough=mix(s.rough,.55,op);}
 if(st==17){float b=ln(z-1.055,.0065),k=f*max(ln(y-.05-.4*(1.055-z),.004),ln(y-.03+.2*(1.055-z),.004))*step(z,1.055)*step(.97,z);HH+=.0022*max(b,k);cc*=1.-.18*b-.12*k-.22*ln(z-1.418,.0012);}
 if(st==14){cc=mix(cc,vec3(.035,.022,.014),bx(vec2(0.,z-1.045),vec2(1.,.020)));cc=mix(cc,vec3(.30,.22,.08),f*bx(vec2(y,z-1.045),vec2(.022,.019)));}
 HH+=.0015*min(but,1.);cc=mix(cc,bc,min(but,1.)*.85);
 // straps of a rucksack or a shoulder bag
 int fl=int(vE.z+.5);if((fl&256)>0){float b=ln(abs(y)-.108,.020)*f*step(1.10,z);cc=mix(cc,vec3(.03),b);HH+=.004*b;}
 if((fl&512)>0){float b=ln((y+.17)*.72-(z-1.03)*.55,.013)*step(-.19,y)*step(1.02,z);cc=mix(cc,vec3(.035,.022,.016),b);HH+=.003*b;}
 // trousers above the leg patches, with belt
 vec3 tr=lo;if(nr>.2){tr*=1.-.30*f*ln(y,.0010)*step(z,1.02);HH+=(1.-w)*.0022*fold(vec2(y*22.+5.,z*17.));if(!fem){float b=bx(vec2(0.,z-1.012),vec2(1.,.016));tr=mix(tr,vec3(.020,.014,.011),b);tr=mix(tr,vec3(.40,.36,.26),f*bx(vec2(y,z-1.012),vec2(.018,.015))*step(.4,sd));}}
 s.alb=mix(tr,cc,w);
 s.ao*=1.-.38*smoothstep(.115,.165,abs(y))*smoothstep(1.36,1.28,z)*smoothstep(.86,1.02,z);s.ao*=mix(.62,1.,smoothstep(1.455,1.405,z+.02*f));
}
void surface(inout Surf s){
 float fade=vE.w;if(fade<1.&&ign(gl_FragCoord.xy+fract(uScene.w*.618)*61.)>fade)discard;
 int slot=int(vA.w+.5),kind=int(vB.w+.5);float nr=vD.w,sd=vE.x;PX=clamp(length(pxOf(vR.xyz))*.55,1.5e-4,.05);HH=0.;vec3 p=vR.xyz;s.ao=vS.z;s.rough=.87;s.alb=vA.rgb;
 if(slot==0)face(s);
 else if(slot==2)trunk(s);
 else if(slot==1){float n=vnoise(vec2(vS.y*170.+sd*40.,vS.x*5.)),n2=vnoise(vec2(vS.y*60.,vS.x*9.));if(vR.w<.46&&vR.w<.70*vnoise(vec2(vS.y*300.,vS.x*14.)))discard;s.alb=vA.rgb*(.60+.55*n+.25*n2);HH+=.0011*n+.0016*n2;s.rough=.40;s.f0=.046;s.ao*=mix(.75,1.,n2);}
 else if(slot==3){ // sleeves, or bare arm below them
  float m=step(.5,vR.w);vec3 sl=kind==8||kind==15&&false?vD.rgb:vA.rgb;int pt=int(vC.w+.5);if(pt!=7&&pt!=8)sl=cloth(sl,vD.rgb,pt,vec2(atan(p.y,p.x)*.055,p.z));
  if(kind==11)m=0.;
  if(nr>.2){float el=exp(-sq((p.z+.285)*8.)),fo=fold(vec2(atan(p.y,p.x)*1.1+sd*5.,p.z*(18.+20.*el))),k=(.45+.8*el*(.3+vS.w))*(kind==2||kind==7||kind==15||kind==17?1.7:1.);HH+=m*.0030*fo*k+.0010*m*vnoise(vec2(atan(p.y,p.x)*4.,p.z*40.));s.ao*=1.-.24*m*min(1.,k)*(1.-smoothstep(.0,.28,fo));}
  if(kind==17){sl=mix(sl,vec3(.60,.59,.55),step(p.z,-.485));HH+=.0008*step(p.z,-.485)*sin(atan(p.y,p.x)*40.);}
  if(kind==1||kind==6){sl*=1.-.22*ln(p.z+.478,.0007);HH+=.0010*m*step(p.z,-.478);}
  if(kind==2||kind==15&&p.z<-.4){sl=mix(sl,vec3(.70,.68,.64),step(p.z,-.527)*step(.5,vS.z));}
  if(kind==4||kind==3)sl=mix(sl,vD.rgb,step(p.z,-.515)*step(-.53,p.z)*.0);
  s.alb=mix(vC.rgb*mix(vec3(1.),vec3(1.05,.88,.84),exp(-sq((p.z+.285)*16.))*.5),sl,m);s.rough=mix(.52,.87,m);s.f0=mix(.028,.04,m);s.trans=.08*(1.-m);if(m<.5)HH+=.0006*vnoise(p.xz*70.);
 }
 else if(slot==4){ // 0 plain, 1 crease, 2 crease and turn-ups, 3 jeans, 4 socks to the ankle, 5 bare, 6 white stockings, 7 rolled, 8 side stripe, 9 striped, 10 fine stockings, 11 long socks
  float m=vR.w,an=atan(p.y,p.x);vec3 c=vA.rgb;bool cl=m>.5;
  if(cl){
   if(kind==3){c*=.82+.30*vnoise(p.xz*vec2(24.,9.))+.18*smoothstep(-.10,-.30,p.z)*smoothstep(-.42,-.25,p.z)*smoothstep(.0,.05,p.x);c*=.94+.12*vnoise(vec2(p.x+p.y,p.z)*700.);c=mix(c,vec3(.32,.20,.08),.45*ln(abs(p.y)-.055,.0007)*step(abs(p.x),.02));}
   if(kind==9)c=cloth(c,vD.rgb,1,vec2(an*.07,p.z));if(kind==8)c=mix(c,vec3(.65),ln(p.x,.009)*step(0.,abs(p.y)-.02));
   if(nr>.2){float kn=exp(-sq((p.z+.42)*7.)),hm=smoothstep(-.60,-.80,p.z);HH+=.0034*fold(vec2(an*.9+sd*7.,p.z*(9.+14.*hm+8.*kn)))*(.35+.6*hm+.7*kn*(.25+vS.w));if(kind==1||kind==2){float cr=exp(-sq(p.y*90.));HH+=.0020*cr;c*=1.+.05*cr;}if(kind==2){HH+=.0022*step(p.z,-.762);c*=1.-.25*ln(p.z+.762,.0010);}if(kind==7){HH+=.0030*step(p.z,-.55);}}
  }else if(m>-.5){c=vC.rgb;s.rough=.55;s.f0=.028;s.trans=.06;if(kind==6){c=vec3(.66,.64,.60);s.rough=.8;}if(kind==10)c*=vec3(.86,.80,.76);float so=kind==4?-.72:kind==11?-.47:-9.;if(p.z<so){c=sd<.6?vec3(.62,.60,.56):vec3(.03,.03,.04);s.rough=.9;HH+=.0006*sin(an*60.);}c*=1.-.10*exp(-sq((p.z+.43)*18.))*step(.0,p.x);}
  else{c=vB.rgb;s.rough=.5;}
  s.alb=c;
 }
 else if(slot==5){
  float a=vS.x,th=atan(p.y,p.x);int pt=int(vC.w+.5);vec3 c=cloth(vA.rgb,vD.rgb,pt==7||pt==8?0:pt,vec2(th*.17,p.z));
  if(nr>.2){HH+=.0062*a*fold(vec2(th*4.6+sd*11.+.6*sin(p.z*7.),p.z*1.5))+.0030*fold(vec2(th*3.,p.z*9.+sd*9.))*(1.-.5*a);c*=1.-.20*ln(a-.962,.004);}
  if(kind==4){float e=ln(p.x,.0022)*step(a,1.)*step(.62,a)*step(.06,abs(p.y));c=mix(c,vD.rgb,max(e,ln(a-.985,.008)));c*=1.-.5*ln(p.x-.004,.0014)*step(.62,a)*step(.06,abs(p.y));}
  if(kind==6||kind==5||kind==1){c*=1.-.20*ln(p.y-.0165,.0007)*step(0.,p.x)*step(kind==5?2.:0.,1.);if(kind==6){float b=dt(vec2(p.y,mod(p.z-1.075,.088)-.044),.0052)*step(0.,p.x);HH+=.0014*b;vec2 k=vec2(abs(p.y)-.105,p.z-.93);c*=1.-.25*seam(k,vec2(.06,.075))*step(0.,p.x);}}
  if(!gl_FrontFacing)s.ao*=.35;s.alb=c;s.rough=kind==4?.62:.88;
 }
 else if(slot==6){s.alb=vA.rgb*mix(vec3(1.),vec3(1.06,.84,.79),.35*smoothstep(-.06,-.12,p.z));s.rough=.52;s.f0=.028;s.trans=.10;if(nr>.6){float g=smoothstep(-.088,-.100,p.z)*step(abs(p.x),.03);float k=ln(abs(abs(p.x)-.0095)-.0095,.0010)*g;HH-=.0022*k;s.alb*=1.-.35*k;}}
 else if(slot==7){vec3 c=vA.rgb;bool pale=(kind&1)==1,op=(kind&2)==2;float so=step(p.z,-.0665+(p.x<-.01?.004:0.));s.rough=.42;s.f0=.045;
  if(op){float t=up(-.052+.012*smoothstep(.05,.10,p.x)+.02*smoothstep(-.02,-.05,p.x),p.z)*step(p.x,.098);c=mix(c,vC.rgb*vec3(.95,.88,.84),t);}
  else if(nr>.6){float l=step(.03,p.x)*step(p.x,.095)*step(abs(p.y),.014)*step(-.04,p.z);c*=1.-.5*l*step(.5,fract(p.x*75.));HH+=.0012*l*step(.5,fract(p.x*75.));c*=1.-.3*ln(p.x-.128,.0008);}
  if(pale)s.rough=.75;s.alb=mix(c,pale?vec3(.55,.53,.49):vec3(.012),so);}
 else if(slot==8){float m=vR.w;vec3 c=vA.rgb;if(kind==1){float r=length(p.xy+vec2(.006,0.)),k=sin(r*520.+p.z*420.);c*=.80+.16*k*smoothstep(.006,.002,PX)+.30*vnoise(vec2(atan(p.y,p.x)*26.,r*90.+p.z*90.));HH+=.0007*k;s.rough=.72;}else HH+=.0008*vnoise(p.xy*60.);
  if(m>.2&&m<.72)c=vD.rgb;if(m<.2)c*=.35;if(kind==0&&vD.w>.0&&lum(vA.rgb)>.4&&m>.72)s.rough=.35;s.alb=c;if(!gl_FrontFacing)s.ao*=.4;}
 else if(slot==9){vec3 c=vA.rgb;
  if(kind==1){float l=p.x+p.z;c=vec3(.42,.31,.14)*(.8+.4*vnoise(vec2(l*7.,sd*9.)))*(1.-.45*ln(mod(l,.27)-.13,.004));s.rough=.5;}
  else if(kind==2){c=vec3(.115,.055,.026);s.rough=.45;}
  else if(kind==3){c=vec3(.50,.51,.52);s.metal=.85;s.rough=.34;}
  else if(kind==4){c=vec3(.016);s.rough=.5;}
  else if(kind==5)c=vec3(.68,.66,.62);
  else if(kind==6){float t=step(.45,vnoise(vec2(p.y*620.,floor(p.z*150.)*7.)))*step(.35,fract(p.z*150.))*step(.012,abs(p.y))*step(.03,abs(p.z-.10));c=mix(vec3(.52,.49,.43),vec3(.06),t*.75*smoothstep(.004,.001,PX));c=mix(c,vec3(.10),.5*bx(vec2(abs(p.y)-.14,p.z-.06),vec2(.07,.045)));}
  else if(kind==7){float a=atan(p.y,p.x);c=vec3(.36,.25,.11)*(.62+.5*vnoise(vec2(a*30.,p.z*160.)))*(.75+.25*sin(a*44.)*sin(p.z*420.));HH+=.0016*sin(a*44.)*sin(p.z*420.);}
  else if(kind==8){c=vec3(.012);s.rough=.18;float t=step(.0245,abs(p.y))*bx(vec2(p.x,p.z+.105),vec2(.032,.069));s.emit+=vec3(.50,.62,.85)*t*(.05+.5*uScene.y)*uEmit;}
  else if(kind==10){float r=length(p-vec3(.19,0.,-.085)),k=pow(sat(1.-r/.05),1.4)*(.45+.55*step(.25,hash11(floor(uTime*24.)+sd*70.)));s.emit+=vec3(14.,18.,30.)*k;if(ign(gl_FragCoord.xy)>k)discard;}
  else if(kind==11){float r=length(p.xz)/.335,a=atan(p.z,p.x);float k=step(.90,r)+step(.80,r)*step(r,.845)+step(r,.10)+ln(sin(a*7.),.10)*step(r,.9);if(r>1.||k<.5)discard;c=r>.90?vec3(.018):vec3(.50);s.metal=r>.90?0.:.8;s.rough=r>.9?.8:.35;}
  else if(kind==13){float g=vnoise(p.xy*38.);c=mix(vec3(.05,.115,.03),vec3(.20,.29,.10),g*.7+.3*vnoise(p.yx*120.));HH+=.006*g;}
  else if(kind==12){c=vec3(.33,.22,.115)*(.92+.16*vnoise(p.yz*30.));c=mix(c,vec3(.42,.36,.25),ln(p.y,.028)*step(.0,abs(p.z)));}
  else{s.rough=.55;HH+=.0010*vnoise(p.yz*40.);}
  s.alb=c;if(!gl_FrontFacing)s.ao*=.5;
 }
 else if(slot==10){s.alb=vA.rgb*(1.-.0*nr);if(kind==4||kind==3)s.alb=mix(s.alb,vD.rgb,smoothstep(3.1,3.4,vS.x)*step(vS.x,5.2)*(kind==4?.9:0.));s.alb*=1.-.25*ln(vS.x-4.6,.10)*(kind==4||kind==3?0.:1.);HH+=.0004*vnoise(p.yz*90.);}
 else if(slot==11){vec3 c=sd<.62?vec3(.42,.60,.72):sd<.86?vec3(.72):vec3(.03);float z=p.z-1.468;HH+=.0016*abs(sin(z*150.))*step(.018,z)*step(z,.082);c=mix(c,c*.85,ln(z-.092,.0012));s.alb=c;s.rough=.9;s.trans=.1;}
 else if(slot==12){float z=p.z-1.468-.1175,a=abs(p.y);bool rnd=fract(sd*5.3)<.45;vec2 g=vec2(a-.0325,z);float o=rnd?length(g)-.0215:max(abs(g.x)-.0235,abs(g.y)-.0165)+.0,k=step(abs(o+.0011),.0013+PX*.4);k=max(k,step(a,.0125)*step(abs(z-.006-.05*(.0125-a)),.0012+PX*.4));k=max(k,step(.054,a)*step(abs(z-.0095),.0014+PX*.4));if(k<.5)discard;s.alb=fract(sd*3.1)<.55?vec3(.012):vec3(.45,.32,.12);s.metal=fract(sd*3.1)<.55?0.:.9;s.rough=.3;}
 else if(slot==13){float z=p.z;vec3 c=z<.07?vec3(.03):z<(vB.w>1.5?.46:.0)?vC.rgb:z<.98?vB.rgb:z<1.462?vA.rgb:vC.rgb;if(z>1.462&&(z>1.645||p.x<.012&&z>1.53))c=vD.rgb;if(z<.8)c*=mix(.55,1.,smoothstep(.0,.03,abs(p.y)));s.alb=c;s.ao*=mix(.7,1.,smoothstep(0.,.5,z));}
 else if(slot==14){vec3 c=vA.rgb;float v=vS.x,u=vS.y*2.-1.;if(kind==6){float a=ln(v-.385,.036);c=mix(c,vD.rgb,a);if(vD.r<.03){c=mix(c,vec3(.60,.42,.03),ln(v-.385,.012));}}HH+=.0016*fold(vec2(u*5.+sd*3.,v*2.5))*(kind==6?.3:1.);if(kind==5){HH+=.0014*ln(v-.10,.012);c*=1.-.12*ln(v-.10,.006);}s.alb=c;s.trans=.12;s.rough=.85;if(!gl_FrontFacing)s.ao*=.55;}
 s.n=relief(s.n,HH*smoothstep(.022,.004,PX));
 // rain darkens cloth and hair
 float wet=uScene.x*smoothstep(.2,.8,uRain.x)*.55;s.alb*=1.-.45*wet;s.rough=mix(s.rough,.35,wet*.6);
 if(uRaces>0.&&vP.x>200.&&vP.z>76.)s.emit+=s.alb/PI*masts(vP,s.n);
}
`
// ---------------------------------------------------------------- wardrobe
const hex=h=>{const c=tone(h);return c[0]*65536+c[1]*256+c[2]}
const SKIN=['#dcb8a0','#d4ac92','#cba289','#c29a80','#d8b199'],TAN=['#b8947a','#ab866c','#9b7860'],BLACK=['#16110f','#1b1512','#201916'],BROWN=['#33231a','#40301f','#2a1c15'],GREY=['#57534e','#716c66','#8a857f'],SILVER=['#b0aba3','#c2beb5']
const UP={knit:0,shirt:1,suit:2,frogs:3,side:4,nurse:5,belt:6,coat:7,vest:8,zip:9,pyjamas:10,singlet:11,scrubs:12,dress:13,khaki:14,open:15,polo:16,gown:17},LOW={plain:0,crease:1,cuffs:2,jeans:3,socks:4,bare:5,white:6,rolled:7,stripe:8,lined:9,fine:10,long:11}
const COVERS=new Set(['bobbed','modernBob','waved','long','shag'])
// Where the hair disappears under a hat: 1 deep bells, 2 soft hats and caps, 3 felt, straw and cork, 4 under the slope of a bamboo hat
const UNDER={cloche:1,bob:2,cap:2,flat:3,helmet:3,fedora:3,pith:3,straw:3,boater:3,bamboo:4}
// Turn a description into patch lists for four distances and the row of numbers the shader reads.
function outfit(shape,o){
 const L=[[],[],[]],put=(n,...g)=>{for(let i=0;i<3;i++)if(g[i]){const b=shape.at[n]?.[g[i]];if(b===undefined)throw Error('no patch '+n+' '+g[i]);L[i].push(KEYS.indexOf(g[i]),b)}},two=(n,...g)=>{put(n+'L',...g);put(n+'R',...g)}
 put('head','A','C','D');if(!COVERS.has(o.hair)&&!o.veil)two('ear','D');if(o.hair)put(o.hair,'B','D');if(o.knot)put(o.knot,'D',o.knot==='plait'?'D':0)
 put(o.top,'B','C','D');if(o.neck)put(o.neck,'D');two(o.arm,'C','D');two(o.arm+'.',0,0,'E')
 if(o.leg){two(o.leg,o.hid?'D':'C',o.hid?0:'D');if(!o.hid)two(o.leg+'.',0,0,'E')}
 if(o.skirt)put(o.skirt,'B','C','D');two(o.shoe,'D','E');if(o.hat)put(o.hat,'B','D','E');if(o.veil)put(o.veil,'B','C','D');if(o.mask)put('faceMask','D');if(o.specs)put('glasses','D');for(const x of o.extra||[])put(x,'D','D')
 const face=(o.mask?1:0)|(o.specs?2:0)|(o.lips?4:0)|(!o.f&&!o.kid&&o.age<.8?8:0)|(o.f?16:0)|(o.moustache?32:0)|(COVERS.has(o.hair)?64:0)|(!o.hair&&!o.veil?128:0)|(o.pack?256:0)|(o.strap?512:0)|(o.hat&&!o.veil?UNDER[o.hat]||0:0)<<10
 const st=(UP[o.up]??0)|(o.pat||0)<<5|(LOW[o.low]??0)<<9|(o.own?1:0)<<14|((o.pale?1:0)|(o.low2?2:0))<<15|(o.straw?1:0)<<17|(o.skirt?/^(gown|qipaoLong|long|theatre)/.test(o.skirt)?1:2:0)<<18,c=o.c
 return {L,tall:o.tall,tris:L.map(l=>{let n=0;for(let i=0;i<l.length;i+=2)n+=TRIS[l[i]];return n}),d:new Float32Array([o.tall,o.girth,o.f||o.kid?.87:1,o.head||1,hex(c[0]),hex(c[1]),hex(c[2]),hex(c[3]||c[0]),hex(o.skin),hex(o.hairC),hex(c[4]||'#2b2724'),st,o.age,face,o.stoop||0,0]),slow:o.stoop?.72:1,kid:!!o.kid}
}
// Somebody of an era: 0 1922-31, 1 1932-49, 2 1950-66, 3 1967-87, 4 1988-2003, 5 2004-22.
function body0(r,e,f,o={}){
 const old=r(),age=o.age??(old<.12?r.range(.8,1):old<.42?r.range(.45,.8):r.range(.1,.45)),tan=o.tan??r()<(e<3?.32:.13),m=(f?[1.53,1.54,1.55,1.565,1.58,1.595]:[1.63,1.64,1.655,1.675,1.695,1.71])[e]
 const grey=age>.82?(r()<.5?SILVER:GREY):age>.6&&r()<.5?GREY:e>=4&&r()<(f?.45:.12)&&age<.6?BROWN:BLACK
 let hair,knot;if(f){hair=age>.8?(r()<.5?'crop':e<3?'back':'waved'):e===0?(r()<.7?'back':'bobbed'):e===1?r.pick(['bobbed','waved','back']):e===2?r.pick(['waved','waved','bobbed','back']):e===3?r.pick(['waved','modernBob','long','bobbed']):r.pick(['long','modernBob','back','back','long','bobbed']);if(hair==='back')knot=e<3?'bun':r.pick(['tail','bun','highBun'])}
 else hair=age>.86&&r()<.3?null:age>.72?(r()<.6?'thin':'short'):e===3&&age<.55?r.pick(['shag','shag','short']):r()<.22?'crop':'short'
 return {f,age,tall:(m+r.range(-.055,.06))/1.70,girth:mix(.90,1.02,r())+(age>.45?r.range(0,e>2?.20:.12):0)+(f?.02:0),skin:r.pick(tan?TAN:SKIN),hairC:r.pick(grey),hair,knot,stoop:age>.86?r.range(.3,.9):0,specs:r()<(e<1?.08:e<3?.15:.34)+(age>.7?.1:0),moustache:!f&&e<2&&age>.45&&r()<.3,shoe:'leather',pale:0}
}
const G0=['#35383f','#3e4148','#3a3330','#474542','#2c3138'],BLUES=['#2c3a52','#364a66','#26303f','#41597a','#1f2836'],EARTH=['#6b5b47','#7d6c55','#5a4c3c','#8b7a60'],WHITES=['#dcd6c8','#e2ddd0','#d5cebd','#e4e0d6'],PASTEL=['#a9b8c4','#c9b6a2','#b3bfa6','#c7a9a7','#b9aec4','#cfc49c'],MOD=['#2b2d30','#d9d6cf','#56606c','#743c38','#3d5248','#8f9499','#c4b49a','#3c4860','#a8665e','#697360','#c4a45c','#6a5670','#e0ddd6','#46484c'],DENIM=['#434c5e','#556074','#30363f','#6c7889','#2b2d33']
const TONES=['#26272c','#8d8577','#6f6a60','#97907f','#857d6e','#a0977f','#2d2e33'];let suits=0
// outfits: r random, e era. c = upper, lower, shoes, accent, hat or bag
const DRESS={
 changshan:(r,e)=>{const w=r()<.35;return {top:'gownM',arm:'gownA',skirt:'gownS',leg:'straightP',hid:1,neck:'standM',up:'side',low:'plain',c:[w?r.pick(WHITES):r.pick(['#5d6672','#3d4654','#6f6a60','#2d3138','#4d5a55']),w?'#d5cebd':'#3a3a3c','#1c1a1a',w?'#a69f8f':'#22252b','#57504a'],pale:1,hat:r()<(e<2?.42:.1)?r.pick(['fedora','fedora','boater']):null,straw:0}},
 magua:(r)=>({top:'tunicM',arm:'gownA',skirt:'gownS',leg:'straightP',hid:1,neck:'standM',up:'frogs',own:1,low:'plain',c:['#1d1c20',r.pick(['#5a6470','#6b655c','#48525c']),'#1a1818','#322f33','#2b2724'],pale:1,hat:r()<.3?'fedora':null,age:r.range(.55,1)}),
 white:(r,e)=>({top:'suit',arm:'suitA',leg:'straightP',neck:'underM',up:'suit',low:'cuffs',c:[r.pick(WHITES),r()<.8?'#dcd6c8':'#37393d',r()<.5?'#3a2a20':'#cfc8ba',r.pick(['#23262e','#4a2024','#2d3b34','#1c1c20']),'#d8d0bd'],pat:0,hat:r()<.75?(e<2?r.pick(['pith','pith','boater','fedora']):'fedora'):null}),
 suit:(r,e)=>{const c=r.pick(['#3b3e45','#4a443f','#39424e','#5c554c','#474b52','#303238','#6a665e']);return {top:'suit',arm:'suitA',leg:e===3?'flareP':'straightP',neck:'underM',up:'suit',low:e<3?'cuffs':'crease',c:[c,c,'#211a17',r.pick(['#5a2327','#25324a','#3d3a2c','#6b6a66','#274033']),r.pick(['#4d463e','#37332f','#5d5548'])],pat:r()<.4?6:0,hat:e<3&&r()<.6?'fedora':null}},
 servant:(r)=>({top:'tunicM',arm:'workA',leg:'samP',neck:'standM',up:'frogs',low:'plain',c:[r.pick(WHITES),r.pick(['#24262b','#2b2d33','#1d1e22']),'#1b1919','#c8c1b1','#a58a5c'],pale:1}),
 samfuM:(r,e)=>({top:'tunicM',arm:r()<.4?'rollA':'workA',leg:r()<.45?'cropP':'samP',neck:'standM',up:'frogs',low:r()<.4?'rolled':'plain',c:[r.pick([...G0,...BLUES,...EARTH]),r.pick(G0),r()<.4?'#8f633f':'#1b1919','#4a4844','#b39a62'],hat:r()<.42?(r()<.6?'bamboo':'straw'):null,straw:1,pale:0,tan:1,skin:r.pick(TAN),low2:r()<.4?1:0}),
 samfuW:(r,e)=>({top:'tunicW',arm:e<2?'aoA':'shirtA',leg:'samP',neck:'standW',up:'side',low:'plain',c:[e<1?r.pick(['#2a2c33','#3a4a63','#a9b8c4','#d5cebd','#4a4540','#202227']):r.pick(['#a9b8c4','#c7a9a7','#31415a','#24262b','#b9aec4','#8fa0a0']),r.pick(['#1d1e22','#24262b','#2b2d33']),'#191717',r()<.6?'#15161a':'#7a6a6c'],pat:e>1&&r()<.55?r.pick([4,3,4]):0,pale:1}),
 aoqun:(r)=>({top:'tunicW',arm:'aoA',leg:'bareP',skirt:'longS',own:1,neck:'standW',up:'side',low:'white',c:[r.pick(['#a9b8c4','#d9d2c2','#c7b0a5','#5f7387']),r.pick(['#1d1e22','#23262d','#2c2a33']),'#1b1919','#2a2c33'],shoe:'pump'}),
 qipao:(r,e)=>({top:'dressW',arm:e<2&&r()<.6?'slimA':r()<.6?'capA':'teeA',leg:'bareP',skirt:e<2?'qipaoLongS':'qipaoS',neck:'standW',up:'side',low:'fine',c:[r.pick(['#5a7488','#8a4a52','#394a63','#b9a48c','#6d7f6a','#c9b9c4','#2b2d38','#a86a5a']),'#c8b4a0',r.pick(['#1b1919','#d8d0c0','#4a2a26']),r.pick(['#c9b9a0','#1b1c22','#d9cdb0']),'#3a2a26'],pat:r()<.6?r.pick([4,4,1,3]):0,shoe:'pump',low2:1,lips:r()<.6?1:0}),
 frock:(r,e)=>({top:'dressW',arm:e<1?'teeA':r.pick(['capA','teeA']),leg:'bareP',skirt:e<1?'longS':e===1?'midS':e===2?r.pick(['flareS','midS']):r.pick(['kneeS','miniS','flareS']),up:'dress',low:'fine',c:[r.pick([...PASTEL,'#dcd6c8','#7d8ea0','#a85a55','#4f6a62']),'#c8b4a0',r.pick(['#cfc8ba','#2a2322','#6a3f30']),r.pick(['#e2ddd0','#3a3f50','#8a4a52']),r.pick(['#8a7a62','#5a4a48','#b9a88a'])],pat:r()<.55?r.pick([3,4,2,1]):0,shoe:'pump',low2:1,lips:1,hat:e<1||e<2&&r()<.7?r.pick(['cloche','straw']):null,straw:0}),
 shirt:(r,e)=>{const w=r()<(e<3?.72:.42);return {top:r()<.75?'shirtM':'teeM',arm:r()<.45?'teeA':r()<.4?'rollA':'shirtA',leg:e<3?'wideP':e===3?'flareP':'straightP',neck:'openM',up:'shirt',low:e<3?'cuffs':'crease',c:[w?r.pick(WHITES):r.pick(PASTEL.concat('#8fa2b8','#6e7c8c')),r.pick(['#3b3d42','#5a5348','#7d735f','#2c2f36','#8b8574','#454b55']),r.pick(['#231b17','#2c211b','#4a3323']),r.pick(['#5a6a86','#8a5a4a','#3a4a5a'])],pat:!w&&e>1&&r()<.55?r.pick([1,2,2,1]):0}},
 singlet:(r,e)=>({top:'teeM',arm:'bareA',leg:r()<.5?'shortP':'cropP',up:'singlet',low:'rolled',c:[r.pick(['#d9d3c5','#cfc7b5']),r.pick(['#33363b','#4a4538','#2c3444','#5d5646']),'#7a5638','#d9d3c5','#b39a62'],tan:1,skin:r.pick(TAN),hat:r()<.4?'bamboo':null,straw:1,shoe:'foot',low2:1}),
 blouse:(r,e)=>({top:'shirtW',arm:r()<.6?'teeA':'shirtA',leg:'bareP',skirt:e===2?r.pick(['flareS','kneeS']):e===3?r.pick(['miniS','kneeS']):'kneeS',own:1,neck:'openW',up:'shirt',low:'fine',c:[r.pick([...WHITES,...PASTEL]),r.pick(['#33363b','#5a3a3e','#2f3d55','#6a6250','#7a2f2f','#4a5563']),r.pick(['#231d1c','#cfc8ba','#5a3528']),r.pick(['#8a4a52','#3a4a63'])],pat:r()<.3?r.pick([3,1]):0,shoe:'pump',low2:1,lips:1}),
 pupilB:(r,e)=>({top:'shirtM',arm:'teeA',leg:'shortP',neck:'openM',up:'shirt',low:'long',c:['#e2ddd0',r.pick(['#2f3d55','#4a4538','#33363b']),'#1b1717','#e2ddd0'],age:.05,kid:1}),
 pupilG:(r,e)=>({top:'dressW',arm:'capA',leg:'bareP',skirt:'kneeS',neck:'openW',up:'shirt',low:'socks',c:[r.pick(['#dfe3e6','#8fb0cc','#e2ddd0','#3f5f8a']),'#dfe3e6','#1b1717','#33506e'],age:.05,kid:1}),
 safari:(r)=>({top:'jacketM',arm:'teeA',leg:'flareP',neck:'openM',up:'khaki',low:'crease',c:[r.pick(['#8a8468','#6f7a86','#a3937a']),r.pick(['#5a5348','#3b3d42','#8b8574']),'#33241c','#4a4538']}),
 polo:(r,e)=>({top:'teeM',arm:'teeA',leg:e===3?'flareP':'straightP',neck:'openM',up:'polo',low:r()<.4?'jeans':'crease',c:[r.pick([...MOD,...PASTEL]),r.pick([...DENIM,'#8b8574','#3b3d42','#a3957c']),r.pick(['#231b17','#d5d0c6','#4a3323']),r.pick(MOD)],pat:r()<.35?5:0,pale:1}),
 tee:(r,e)=>({top:r()<.5?'teeM':'teeM',arm:'teeA',leg:e>4?r.pick(['slimP','straightP','longShortP']):r.pick(['straightP','longShortP']),up:'knit',low:'jeans',c:[r.pick(MOD),r.pick(DENIM.concat('#8b8574')),r.pick(['#c9c5bd','#2a2a2d','#7f8a94']),r.pick(MOD)],pat:r()<.4?7:r()<.2?5:0,shoe:'sneaker',pale:1}),
 teeW:(r,e)=>({top:'teeW',arm:r()<.7?'teeA':'slimA',leg:r.pick(['slimP','slimP','straightP','shortP']),up:'knit',low:'jeans',c:[r.pick([...MOD,...PASTEL,...WHITES]),r.pick([...DENIM,'#26282b','#b8ad98']),r.pick(['#d5d0c6','#2a2a2d','#a9897a']),r.pick(MOD)],pat:r()<.3?r.pick([5,7,1]):0,shoe:'sneaker',pale:1}),
 office:(r,e)=>({top:'shirtM',arm:r()<.6?'shirtA':'rollA',leg:e>4?'slimP':'straightP',neck:'foldM',up:'shirt',low:'crease',c:[r.pick(['#dfe0dd','#b9c9da','#e2ddd0','#c9d4df','#a9b8c4']),r.pick(['#26282d','#33363d','#4a4c52','#2c3444']),'#1d1817','#5a6a86'],pat:r()<.3?1:0}),
 jacket:(r,e)=>({top:'jacketM',arm:'suitA',leg:e>4?'slimP':'straightP',neck:'standM',up:'zip',low:'jeans',c:[r.pick(['#2a2f38','#4a4f45','#26282b','#6a5a48','#3a4a63','#6d7378']),r.pick(DENIM),r.pick(['#2a2a2d','#d5d0c6','#4a3323']),'#8f9499'],shoe:'sneaker',pale:1}),
 jacketW:(r,e)=>({top:'jacketW',arm:'shirtA',leg:'slimP',neck:e>4&&r()<.5?null:'openW',up:r()<.5?'open':'zip',low:'jeans',c:[r.pick(['#2a2f38','#8a7f72','#26282b','#b9a48c','#6a6f78','#7a4a4a']),r.pick(['#26282b',...DENIM]),r.pick(['#2a2322','#d5d0c6']),r.pick(['#dcd6c8','#8f9499','#c7a9a7'])],shoe:'sneaker',pale:1}),
 officeW:(r,e)=>{const arm=r()<.6?'shirtA':'teeA',bare=r()>=.5;return {top:'shirtW',arm,leg:bare?'bareP':'slimP',skirt:bare?'kneeS':null,own:1,neck:'openW',up:'shirt',low:'fine',c:[r.pick(['#dfe0dd','#c9b6a2','#b9c9da','#cfc0c4']),r.pick(['#26282d','#33363d','#5a4a48']),'#1d1817','#8a7a72'],shoe:'pump',low2:1,lips:1}},
 granny:(r,e)=>({top:'teeW',arm:'teeA',leg:'straightP',up:'shirt',neck:'openW',low:'plain',c:[r.pick(['#8a6a72','#6d7f8a','#a48a72','#7a6a86','#5f7a72']),r.pick(['#24262b','#3a3a40']),'#1b1919',r.pick(['#d9cdb0','#c7a9a7','#2b2d38'])],pat:r.pick([4,4,3]),age:r.range(.86,1),stoop:r.range(.3,1)}),
 // the three on the steps in the photograph of 1922
 lady:r=>({f:1,top:'dressW',arm:'slimA',leg:'bareP',skirt:'longS',neck:'openW',up:'dress',low:'fine',c:['#e4dfd3','#c8b4a0','#cfc8ba','#d6cfbf','#d2c39d'],shoe:'pump',low2:1,hat:'boater',straw:1,hair:'back',knot:'bun',age:r.range(.2,.5),specs:0,skin:r.pick(SKIN),hairC:'#16110f'}),
 gent:r=>({...DRESS.white(r,0),c:[r.pick(WHITES),'#dcd6c8','#cfc8ba',r.pick(['#23262e','#4a2024']),'#d8cfb8'],hat:r.pick(['fedora','boater','pith']),straw:0,age:r.range(.3,.6)}),
 boy:r=>({...DRESS.servant(r),kid:1,age:.05,c:['#dcd6c8','#d5cebd','#1b1919','#c8c1b1','#a58a5c'],hat:null}),
 man1950:r=>({f:0,top:'shirtM',arm:'rollA',leg:'wideP',neck:'openM',up:'shirt',low:'cuffs',c:[r.pick(WHITES),r.pick(['#c9c0ac','#8b8574','#d5cebd']),'#3a2a20','#5a6a86'],pat:0,hat:null,age:r.range(.25,.6)}),
 // guests of 18 May 1932 as the photograph shows them: summer suits, white gowns, light dresses under wide hats; the men are bareheaded
 guestW:r=>({...DRESS.white(r,1),f:0,hat:null,age:r.range(.35,.7)}),
 guestS:r=>{const c=TONES[suits++%TONES.length];return {...DRESS.suit(r,1),f:0,hat:null,c:[c,c===TONES[0]?'#d5cebd':c,'#211a17',r.pick(['#5a2327','#25324a','#3d3a2c','#6b6a66']),'#4d463e'],pat:0,age:r.range(.35,.75)}},
 guestG:r=>({...DRESS.changshan(r,1),f:0,hat:null,c:['#dcd6c8','#d5cebd','#1c1a1a','#a69f8f','#57504a'],age:r.range(.4,.8)}),
 guestQ:r=>({...DRESS.qipao(r,1),f:1,skirt:'qipaoLongS',hair:r.pick(['bobbed','back']),knot:null,c:[r.pick(['#d6cdbb','#c9b9c4','#cfc7b4']),'#c8b4a0','#d8d0c0','#b9a98c','#3a2a26'],pat:r.pick([0,4,4]),age:r.range(.2,.5)}),
 guestF:r=>({...DRESS.frock(r,1),f:1,skirt:'longS',arm:r.pick(['capA','teeA','slimA']),hat:r.pick(['straw','straw','cloche']),c:[r.pick(['#d8d0be','#cdc3ad','#c3b8a8','#b9aec4','#a9b8c4']),'#c8b4a0','#cfc8ba',r.pick(['#8a7a62','#3a3f50','#8a4a52']),r.pick(['#6a5a48','#cbb98f','#8a7a62'])],pat:r.pick([0,3,4,4]),age:r.range(.3,.7)}),
// hospital
 nurse1920:r=>({f:1,top:'dressW',arm:'flareA',leg:'bareP',skirt:'nurse20S',neck:'foldW',up:'nurse',low:r()<.6?'white':'bare',c:['#e6e1d5','#e6e1d5','#d8d2c6','#cfc8ba','#e8e4d9'],veil:'veil',hair:'back',knot:null,age:r.range(.1,.4),specs:r()<.35,shoe:'leather',hairC:'#16110f'}),
 nurse1930:r=>({f:1,top:'dressW',arm:'teeA',leg:'bareP',skirt:'nurse30S',neck:'foldW',up:'nurse',low:'white',c:['#e6e1d5','#e6e1d5','#dcd7cc','#cfc8ba','#e8e4d9'],veil:'scarfCap',hair:r.pick(['bobbed','back']),knot:null,age:r.range(.1,.45),specs:r()<.2,hairC:'#16110f'}),
 nurse1950:r=>({f:1,top:'dressW',arm:'teeA',leg:'bareP',skirt:'nurse50S',neck:'foldW',up:'belt',low:'white',c:['#e8e4da','#e8e4da','#dedad0','#e8e4da','#ebe8df'],veil:'foldedCap',hair:r.pick(['bobbed','back']),knot:null,age:r.range(.1,.5),specs:r()<.2,hairC:'#16110f'}),
 nurse2000:r=>({f:1,top:'dressW',arm:r()<.5?'teeA':'rollA',leg:'bareP',skirt:'nurse00S',neck:'foldW',up:'belt',low:'white',c:['#e6e5e0','#e6e5e0','#e0ded8',r()<.7?'#2f9a86':'#141414','#eceae4'],veil:'foldedCap',hair:r.pick(['back','back','bobbed','modernBob']),knot:null,age:r.range(.1,.7),specs:r()<.4,shoe:'leather'}),
 nurse2020:r=>{const f=r()<.85;return {f,top:f?'teeW':'teeM',arm:'teeA',leg:'straightP',up:'scrubs',low:'plain',c:[r.pick(['#e2e2de','#9fc0cc','#e2e2de','#5f8f96']),r.pick(['#e2e2de','#2e4152','#9fc0cc']),'#dcdad4','#2f9a86'],hair:f?'back':'short',knot:f?r.pick(['bun','tail']):null,age:r.range(.1,.6),specs:r()<.45,shoe:'sneaker',pale:1,mask:1}},
 doctor1920:r=>({...DRESS.white(r,0),f:0,hat:r()<.4?'pith':null,age:r.range(.35,.7),specs:r()<.6,moustache:r()<.35}),
 doctor1950:r=>({f:0,top:'coat',arm:'suitA',leg:'straightP',skirt:'coatS',neck:'underM',up:'coat',low:'cuffs',c:['#e4e1d8','#3a3c42','#211a17',r.pick(['#5a2327','#25324a','#274033'])],age:r.range(.35,.8),specs:r()<.6}),
 doctor2000:r=>{const f=r()<.35;return {f,top:'coat',arm:'suitA',leg:f?'slimP':'straightP',skirt:'coatS',neck:f?'foldW':'underM',up:'coat',low:'crease',c:['#e6e6e3',r.pick(['#2b2d33','#3a3d45','#4d4a45']),'#1d1817',r.pick(['#5a2327','#25405a','#3a4a63','#6a3a5a'])],age:r.range(.3,.8),specs:r()<.6}},
 surgeon1950:r=>({f:0,top:'coat',arm:'suitA',leg:'straightP',skirt:'theatreS',neck:'standM',up:'gown',low:'plain',c:[r.pick(['#a9bfae','#dcdcd4']),'#d9d7cf','#dedad0','#8fa596',r.pick(['#a9bfae','#dcdcd4'])],veil:'scarfCap',hair:'crop',mask:1,age:r.range(.35,.75),specs:r()<.5,pale:1}),
 surgeon2000:r=>{const f=r()<.3,c=r.pick(['#5f9296','#6f9db4','#5f8f7c']);return {f,top:f?'jacketW':'coat',arm:f?'shirtA':'suitA',leg:'straightP',skirt:'theatreS',neck:f?'standW':'standM',up:'gown',low:'plain',c:[c,c,'#dcdad4','#4f7c80',r.pick(['#6f9db4','#5f8f7c','#8fb4c4'])],veil:'scarfCap',hair:f?'back':'crop',knot:null,mask:1,age:r.range(.3,.7),specs:r()<.5,shoe:'sneaker',pale:1}},
 patient0:r=>{const f=r()<.5;return {f,top:f?'tunicW':'tunicM',arm:'workA',leg:'samP',up:'frogs',low:'plain',neck:f?'standW':'standM',c:['#d3cdbd','#cdc6b5','#1d1a19','#b7af9d'],pale:1,age:r.range(.2,1),hat:null}},
 patient1:r=>{const f=r()<.5;return {f,top:f?'jacketW':'jacketM',arm:'shirtA',leg:'straightP',up:'pyjamas',low:'lined',neck:f?'openW':'openM',c:['#c9d0d6','#c9d0d6','#5a4236','#7d92a8'],pat:1,age:r.range(.2,1),low2:1}},
 patient2:r=>{const f=r()<.5;return {f,top:f?'jacketW':'jacketM',arm:'shirtA',leg:'straightP',up:'pyjamas',low:'plain',neck:f?'openW':'openM',c:[r.pick(['#a9c4cf','#c9b9c6','#b5cbb9']),'#a9c4cf','#5a6a7a','#5f86a0'],pat:3,age:r.range(.25,1),low2:1}},
 amah:r=>({f:1,top:'tunicW',arm:'workA',leg:'samP',neck:'standW',up:'side',low:'plain',c:['#e0dbce','#1c1d21','#191717','#c4bdad'],pale:1,hair:'back',knot:r()<.55?'plait':'bun',age:r.range(.3,.7),hairC:'#16110f'}),
 worker1930:r=>r()<.45?{...DRESS.singlet(r,0),top:'work'}:{...DRESS.samfuM(r,0),leg:'cropP',hat:r()<.7?'bamboo':null,shoe:'foot',low2:1},
 worker1950:r=>r()<.55?DRESS.singlet(r,2):{...DRESS.shirt(r,2),leg:'cropP',low:'rolled',tan:1,skin:r.pick(TAN),hat:r()<.5?r.pick(['bamboo','straw']):null,straw:1,c:[r.pick(['#8b8574','#5d6672','#a59c86']),'#4a4538','#4a3323','#8b8574','#b39a62']},
 worker2000:r=>({f:0,top:'teeM',arm:r()<.6?'teeA':'shirtA',leg:'straightP',up:'vest',low:'jeans',c:[r()<.6?'#c65f1e':'#a9b83a',r.pick(DENIM),'#5a4230',r.pick(['#2f3a4a','#5a5f66','#8a8f94','#33363b']),r.pick(['#d6b53a','#d9d6cf','#2f5f9a','#c23a30','#d6b53a'])],hat:'helmet',hair:'crop',shoe:'boot',tan:1,skin:r.pick(TAN),age:r.range(.2,.7)}),
 coolie:r=>({...DRESS.samfuM(r,0),f:0,leg:'cropP',hat:'bamboo',shoe:'foot',low2:1,age:r.range(.2,.6),girth:r.range(.88,.96)}),
 gardener:r=>({...DRESS.samfuM(r,0),f:0,hat:'straw',leg:'cropP',low:'rolled',age:r.range(.4,.8),c:[r.pick(EARTH),'#33363b','#5a4230','#4a4844','#a98d55']}),
 porter:r=>({...DRESS.servant(r),f:0,age:r.range(.2,.6),hat:null}),
 police2:r=>({f:0,top:'shirtM',arm:'teeA',leg:'longShortP',neck:'openM',up:'khaki',low:'long',c:['#8d7d58','#8d7d58','#16110f','#8d7d58','#23262b'],hat:'cap',age:.3,hair:'crop'})
}
// Who is on the street in each era: outfit, share, woman
const STREET=[
 [['changshan',.13,0],['magua',.05,0],['white',.10,0],['suit',.05,0],['servant',.10,0],['samfuM',.24,0],['singlet',.04,0],['samfuW',.19,1],['aoqun',.05,1],['frock',.05,1]],
 [['changshan',.12,0],['white',.09,0],['suit',.09,0],['servant',.07,0],['samfuM',.16,0],['shirt',.12,0],['singlet',.04,0],['samfuW',.15,1],['qipao',.12,1],['frock',.04,1]],
 [['changshan',.03,0],['suit',.08,0],['white',.03,0],['samfuM',.05,0],['shirt',.32,0],['singlet',.05,0],['samfuW',.15,1],['qipao',.11,1],['frock',.08,1],['blouse',.10,1]],
 [['suit',.07,0],['shirt',.25,0],['safari',.05,0],['polo',.13,0],['tee',.05,0],['samfuW',.06,1],['frock',.12,1],['blouse',.15,1],['teeW',.08,1],['granny',.04,1]],
 [['suit',.07,0],['office',.12,0],['polo',.15,0],['tee',.10,0],['jacket',.08,0],['officeW',.12,1],['blouse',.08,1],['frock',.07,1],['teeW',.12,1],['jacketW',.05,1],['granny',.04,1]],
 [['suit',.05,0],['office',.11,0],['polo',.10,0],['tee',.17,0],['jacket',.07,0],['officeW',.12,1],['frock',.08,1],['teeW',.18,1],['jacketW',.07,1],['granny',.05,1]]]
const pickFrom=(r,l)=>{let a=0;for(const x of l)a+=x[1];let q=r()*a;for(const x of l){q-=x[1];if(q<=0)return x}return l[0]}
const INDOORS=/^(nurse|doctor|surgeon|patient|suit|guest|white|changshan|magua|qipao|office|lady|gent|frock)/ // paler for it
function civilian(r,e,name,f,more={}){const d=DRESS[name](r,e);f=d.f??f;const b=body0(r,e,!!f,{age:d.age,tan:d.tan??(INDOORS.test(name)?0:undefined)});const o={...b,...d,f:!!f,...more};for(const k of ['age','skin','hair','specs','hairC'])if(o[k]===undefined)o[k]=b[k]
 if(o.hat&&o.hair&&!COVERS.has(o.hair))o.hair=o.f?'back':'crop';if(o.hat==='cloche')o.hair='bobbed';if(o.hat&&o.f)o.knot=o.knot==='highBun'?null:o.knot
 if(o.kid){const g=r.range(.68,.84);Object.assign(o,{tall:g,head:mix(1.30,1.14,(g-.68)/.16),girth:r.range(.95,1.08),specs:0,hair:o.f?'bobbed':'crop',knot:null,moustache:0})}
 return o}
// ---------------------------------------------------------------- what people do
// legs: 1 on their feet (walking or standing), 2 sitting, 3 squatting, 4 one foot up. r and l are arm modes, hr and hl hand shapes.
const CHAIR=['seat','seatBack','wheelL','wheelR','casterL','casterR','handleL','handleR','postL','postR','restL','restR','shinL','shinR','plate'],CART=['deck','bow','box1','box2','roll0L','roll0R','roll1L','roll1R'],BENTWOOD=['chairSeat','chairBack','chairLeg0','chairLeg1','chairLeg2','chairLeg3','chairArch'],PLATES=['camBody','camBellows','camFront','camLens','camCloth','camLeg0','camLeg1','camLeg2']
const FARPROPS=new Set(['tubL','tubR','heapL','heapR','pole','basketF','basketB','load','loadB','canopyL','canopyR','seat','seatBack','wheelL','wheelR','deck','box1','box2','bag','case','sack','crate','newspaper','stool','bench','chairSeat','chairBack','camBody','camCloth'])
const ACTS={
 stand:{},bag:{r:'bag',hr:'grip',props:['bag','strapR']},case:{r:'bag',hr:'grip',props:['case']},sack:{l:'bag',hl:'grip',props:['sack']},bags:{r:'bag',l:'bag',hr:'grip',hl:'grip',props:['bag','strapR','sack']},
 clasp:{r:'clasp',l:'clasp'},behind:{r:'behind',l:'behind'},akimbo:{r:'akimbo',l:'akimbo',hr:'flatHand',hl:'flatHand'},hip:{r:'akimbo',hr:'flatHand'},fold:{r:'fold',l:'fold'},
 talk:{r:'talk',talk:1},talkboth:{r:'talk',l:'talk',talk:1},listen:{r:'clasp',l:'clasp',nod:.04},listenhip:{l:'akimbo'},phone:{l:'look',hl:'flatHand',nod:.42,props:['phoneL'],calm:1},call:{r:'ear',hr:'grip',props:['phoneR'],calm:1},
 umbrella:{r:'umbrella',hr:'grip',props:['canopyR','shaftR'],wide:1},umbrellabag:{r:'umbrella',l:'bag',hr:'grip',hl:'grip',props:['canopyR','shaftR','sack'],wide:1},parasol:{l:'umbrella',hl:'grip',props:['canopyL','shaftL'],wide:1},
 cane:{r:'cane',hr:'grip',props:['cane']},read:{r:'read',l:'read',hr:'grip',hl:'grip',nod:.30,props:['newspaper'],calm:1},pole:{r:'pole',hr:'grip',props:['pole','basketF','basketB','basketFr0','basketFr1','basketBr0','basketBr1','load','loadB'],wide:1,lean:.08},
 wheelchair:{r:'push',l:'push',hr:'grip',hl:'grip',props:CHAIR,lean:.10,wide:1,calm:1},trolley:{r:'push',l:'push',hr:'grip',hl:'grip',props:CART,lean:.12,wide:1,calm:1},tray:{r:'hold',l:'hold',hr:'flatHand',hl:'flatHand',props:['tray'],calm:1},crate:{r:'hold',l:'hold',hr:'flatHand',hl:'flatHand',props:['crate'],lean:-.05,calm:1},
 clipboard:{r:'write',l:'look',hr:'grip',hl:'flatHand',nod:.34,props:['clipboard'],calm:1},sweep:{r:'sweep',l:'sweep',hr:'grip',hl:'grip',lean:.24,props:['broom','bristle'],wide:1},
 hammer:{r:'hammer',l:'weld',hr:'grip',hl:'grip',nod:.18,lean:.08,props:['hammer','hammerHead'],calm:1},tie:{r:'tie',l:'tie',nod:.02,calm:1},reach:{r:'reach',l:'tie',hr:'grip',nod:-.12,calm:1},hang:{legs:4,r:'reach',l:'tie',hr:'grip',h:.32,calm:1},weld:{r:'weld',l:'weld',hr:'grip',hl:'grip',nod:.34,lean:.16,props:['torch','spark','shield'],calm:1},
 rail:{r:'rail',l:'rail',lean:.16,h:1.02},railone:{r:'rail',lean:.06,h:1.02},water:{r:'water',hr:'grip',nod:.35,lean:.12,props:['can','spout'],calm:1},point:{r:'point',hr:'flatHand',talk:1},signal:{r:'signal',hr:'flatHand'},cheer:{r:'cheer',l:'cheer',hr:'grip',hl:'grip'},cheerone:{r:'cheer',hr:'grip'},scopes:{r:'scopes',l:'scopes',hr:'grip',hl:'grip',props:['scopes'],calm:1},
 sit:{legs:2,r:'lap',l:'lap',h:.45,calm:1},sitread:{legs:2,r:'read',l:'read',hr:'grip',hl:'grip',h:.45,nod:.34,props:['newspaper'],calm:1},sittalk:{legs:2,r:'talk',l:'lap',h:.45,talk:1},sitphone:{legs:2,l:'look',r:'lap',hl:'flatHand',h:.45,nod:.45,props:['phoneL'],calm:1},ride:{legs:2,r:'lap',l:'lap',h:.50,lean:-.06,calm:1},
 sitchair:{legs:2,r:'lap',l:'lap',h:.45,props:BENTWOOD,calm:1},sitclasp:{legs:2,r:'clasp',l:'clasp',h:.45,props:BENTWOOD,calm:1},photograph:{r:'hold',l:'hold',lean:.34,nod:.05,props:PLATES,wide:1,calm:1},
 squat:{legs:3,r:'talk',l:'fold',lean:.42,nod:-.2},hawk:{legs:3,r:'talk',l:'fold',lean:.42,nod:-.2,props:['tubL','tubR','heapL','heapR'],wide:1},squatwork:{legs:3,r:'hammer',l:'weld',hr:'grip',hl:'grip',lean:.45,props:['hammer','hammerHead'],calm:1},lead:{l:'lead',hl:'grip'},leadbag:{l:'lead',hl:'grip',r:'bag',hr:'grip',props:['bag','strapR']},led:{r:'led',hr:'flatHand'},help:{r:'help',hr:'flatHand'},strap:{r:'strap',hr:'grip'},stick:{r:'cane',hr:'grip',props:['stick'],lean:.1},carry:{r:'hold',l:'hold',hr:'grip',hl:'grip',props:['crate'],lean:-.06,calm:1}
}
const NAMES=Object.keys(ACTS),ACT=Object.fromEntries(NAMES.map((k,i)=>[k,i]))
function acts(shape){return NAMES.map(name=>{
 const a=ACTS[name],L=[[],[],[]],put=(n,g0,g1,g2)=>[g0,g1,g2].forEach((g,i)=>{if(g){const b=shape.at[n]?.[g];if(b===undefined)throw Error('no patch '+n+' '+g);L[i].push(KEYS.indexOf(g),b)}})
 for(const s of ['L','R']){const h=a['h'+s.toLowerCase()]||'hand';put(h+s,'D','E',0);put('thumb'+s,'E',0,0)}
 for(const p of a.props||[]){const g=shape.at[p]?.D!==undefined?'D':'E';put(p,g,g,FARPROPS.has(p)?g:0)}
 return {name,L,tris:L.map(l=>{let n=0;for(let i=0;i<l.length;i+=2)n+=TRIS[l[i]];return n}),mode:(a.legs||1)+8*ARMS[a.r||'swing']+256*ARMS[a.l||'swing'],lean:a.lean||0,nod:a.nod||0,h:a.h||0,calm:a.calm?1:0,talk:a.talk?1:0,wide:a.wide?2.1:1.25,legs:a.legs||1}
})}
// ---------------------------------------------------------------- where they go
// A walking line cut into even steps, with ground levels, headings and gradients worked out once.
class Path{
 constructor(pts,height,{lift=0,step=.75,round=3,flat=false}={}){
  let p=pts.map(q=>[q[0],q[1]])
  for(let k=0;k<round;k++){const q=[p[0]];for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],l=hypot(b[0]-a[0],b[1]-a[1])||1,c=min(.25,(k?1:2.2)/l);q.push([mix(a[0],b[0],c),mix(a[1],b[1],c)],[mix(b[0],a[0],c),mix(b[1],a[1],c)])}q.push(p[p.length-1]);p=q}
  const L=[0];for(let i=1;i<p.length;i++)L.push(L[i-1]+hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]))
  const len=this.len=L[L.length-1],n=this.n=max(2,Math.ceil(len/step)),A=k=>this[k]=new Float32Array(n+1),x=A('x'),y=A('y'),z=A('z'),h=A('h'),s=A('s');this.step=len/n
  for(let i=0,j=1;i<=n;i++){const d=i*this.step;while(j<L.length-1&&L[j]<d)j++;const t=(d-L[j-1])/(L[j]-L[j-1]||1);x[i]=mix(p[j-1][0],p[j][0],t);y[i]=mix(p[j-1][1],p[j][1],t);z[i]=height(x[i],y[i])+(typeof lift==='function'?lift(x[i],y[i]):lift)}
  // A street has no steps higher than a stair: where the ground jumps, the line has touched a wall or a doorway and keeps its level
  if(flat){const jump=.75*this.step+.12;let m=0;for(let i=1,run=0,best=0;i<=n;i++){run=abs(z[i]-z[i-1])<jump?run+1:0;if(run>best){best=run;m=i}}const held=[];for(let i=m-1;i>=0;i--)if(abs(z[i]-z[i+1])>jump){z[i]=z[i+1];held[i]=1}for(let i=m+1;i<=n;i++)if(abs(z[i]-z[i-1])>jump){z[i]=z[i-1];held[i]=1}
   for(let i=1;i<n;i++)if(held[i]){let j=i;while(held[j])j++;if(j<=n)for(let q=i,a=z[i-1],b=z[j];q<j;q++)z[q]=mix(a,b,(q-i+1)/(j-i+1));i=j}} // under a deck the street goes on evenly
  let last=0;for(let i=0;i<=n;i++){const a=max(0,i-1),b=min(n,i+1);let q=atan2(y[b]-y[a],x[b]-x[a]);if(i)while(q-last>PI)q-=TAU;if(i)while(q-last<-PI)q+=TAU;h[i]=last=q;s[i]=(z[b]-z[a])/((b-a)*this.step||1)}
 }
 at(d,o){const f=min(this.n-1e-4,max(0,d/this.step)),i=f|0,t=f-i,j=i+1;o.x=mix(this.x[i],this.x[j],t);o.y=mix(this.y[i],this.y[j],t);o.z=mix(this.z[i],this.z[j],t);o.h=mix(this.h[i],this.h[j],t);o.s=mix(this.s[i],this.s[j],t);return o}
 // Headings evened out over m metres to either side: the direction in which people walk abreast, so that nobody has to run round a bend.
 even(m){const n=this.n,c=Math.round(m/this.step),g=this.g=new Float32Array(n+1);for(let i=0;i<=n;i++){let s=0,w=0;for(let j=max(0,i-c);j<=min(n,i+c);j++){const q=1-abs(j-i)/(c+1);s+=this.h[j]*q;w+=q}g[i]=s/w}return this}
 // Times and steps along the way at v metres a second. On stairs (steeper than .3) one foot goes on every tread.
 walk(v){const n=this.n,t=this.t=new Float32Array(n+1),c=this.c=new Float32Array(n+1),S=this.S=new Float32Array(n+1),st=stride(v,.95);for(let i=0;i<=n;i++){const k=smooth(.2,.36,abs(this.s[i]));S[i]=mix(st,abs(this.s[i])>.65?.49:.566,k);if(i){const m=(S[i]+S[i-1])/2,q=smooth(.2,.36,abs(this.s[i]+this.s[i-1])/2);t[i]=t[i-1]+this.step/mix(v,min(v,.44),q);c[i]=c[i-1]+this.step/m}}this.time=t[n];this.steps=c[n];return this}
 when(u,o){let a=0,b=this.n;while(b-a>1){const m=a+b>>1;if(this.t[m]<=u)a=m;else b=m}const f=sat((u-this.t[a])/(this.t[b]-this.t[a]||1));o.c=mix(this.c[a],this.c[b],f);o.st=mix(this.S[a],this.S[b],f);return (a+f)*this.step}
}
const stride=(v,s)=>s*min(1.40,max(.62,.545+.54*v/s)) // length of a double step
const hash=(a,b=0,c=0)=>{let h=Math.imul(a+1,374761393)^Math.imul(b+7,668265263)^Math.imul(c+13,1274126177);h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967296}
// ---- footways. Lanes are [metres to the right of the line, direction, speed]; one speed in a lane keeps people apart.
const SLID=[.655,.84] // while the mud of June 1925 lies on footways and road nobody gets through
function ROUTES(walk,line){
 const lane=n=>LANES.find(l=>l.name===n).pts,back=l=>[...l].reverse(),west=l=>l.filter(q=>q[0]<-141),east=l=>l.filter(q=>q[0]>258)
 // Hospital side, from far up Shan Kwong Road across the mouth of Village Road to the temple and on toward the stands; until 1952 round the
 // garden wall, where the footway is so narrow that two can just pass
 const uphill=[...offset(west(lane('from Shan Kwong Road')),-3.9),...line('Shan Kwong Road north side')],stands=offset(east(lane('from Shan Kwong Road')),-4.4)
 walk([...uphill,...line('hospital footway'),...stands],{lanes:[[.52,1,1.27],[-.12,-1,1.16]],gap:9,spread:.16,from:WIDENED})
 walk([...uphill,...line('hospital footway, before the widening'),...stands],{lanes:[[.36,1,1.22],[-.2,-1,1.13]],gap:9,spread:.06,pairs:.08,to:WIDENED,shut:SLID})
 // the other side of Shan Kwong Road, round the corner building and south along the shops; round the garden of two houses until 1946
 const down=back(offset(west(lane('to Shan Kwong Road')),-3.9)),south=[[-68,-172],[-67,-196],[-63,-216],[-57,-236],[-46,-252]],two={lanes:[[.45,1,1.22],[-.42,-1,1.13]],gap:7.5,spread:.18}
 walk([...down,...line('Shan Kwong Road south side').filter(q=>q[0]<-15),[-10.5,-57],[-7.2,-60.2],[-6.3,-64.8],[-7.6,-69.2],[-12,-72.4],...back(line('town side of the south road')).filter(q=>q[0]<-15),...south],{...two,from:2.36})
 walk([...down,...line('round the south corner, before 1946'),...south],{...two,to:2.36})
 // along the racecourse
 walk([[-40,-262],[-50,-236],[-54.5,-214],...line('racecourse footway'),...back(offset(east(lane('to Shan Kwong Road')),-4.8))],{lanes:[[-1.3,1,1.30],[-.62,-1,1.20],[.06,1,1.08]],gap:10,share:.8,spread:.13,fence:1,shut:SLID})
}
// ---- crossings beside the hospital. Everybody comes from far down a footway or out of a door and goes on to another one; on
// the way they keep to a line of their own, nearer the wall than the strollers. With the islands of today they wait for the
// green figure at each kerb. Before the junction was rebuilt people crossed where they liked, looking about them at the kerb first.
function CROSSINGS(trip,line){
 const back=l=>[...l].reverse(),part=(name,off,a,b)=>offset(line(name),off).filter(q=>q[0]>a&&q[0]<b)
 const east=part('racecourse footway',1.4,46,215),south=offset(line('racecourse footway').filter(q=>q[0]<-16),.22),kwong=part('Shan Kwong Road south side',1.05,-150,-22),side=part('hospital footway',-.62,3,29),round=part('hospital footway, before the widening',-.1,-4,25),town=part('Shan Kwong Road south side',.3,-150,-22),flats=part('town side of the south road',.95,-80,-22).filter(q=>q[1]<-79)
 const door=[[32.15,-47.3],[32.15,-49.3]],now={from:3.99,signals:1,door0:1},link=[[24,-75.6],[31,-73],[38,-71.3]]
 // each way on its own half of the striped crossings, keeping left
 trip([...door,[31.3,-50.15],[31.3,-56.4],[29.5,-57.1],[25,-57.6],[20.5,-57],[17,-56.5],[16,-63],[16,-64.4],[16.1,-65.9],[18.7,-76.4],...link,...east],[[31.3,-50.15],[17,-56.5],[16.1,-65.9]],{...now,n:3})
 trip([...back(east),...back(link),[16.2,-77.1],[13.9,-66.9],[13.7,-65.5],[14.2,-63.7],[15.1,-56.2],[19,-56.1],[25,-56.7],[29.4,-56.5],[29.4,-50.25],[31,-50.2],[32.15,-49.5],[32.15,-47.3]],[[16.2,-77.1],[14.2,-63.7],[29.4,-56.5]],{...now,door0:0,door1:1,n:3})
 trip([...kwong,[-10,-58.4],[-6.6,-62.4],[-5.6,-64.5],[1.8,-64.5],[8,-64.6],[14.5,-64.9],[16.1,-66],[18.7,-76.4],...link,...east],[[-5.6,-64.5],[16.1,-66]],{from:3.35,signals:1,n:2,slot:9})
 trip([...south,[-6,-88.2],[8,-80.6],[15.6,-77.2],[13.9,-66.9],[12.5,-65.9],[6,-66],[1.7,-66.1],[-5.6,-66.1],[-8.8,-70],[-12.5,-73.6],[-21,-77.6],...back(flats)],[[15.6,-77.2],[1.7,-66.1]],{from:3.35,signals:1,n:2,slot:9})
 // until 1980: from the hospital's own gate and door, from the town along Shan Kwong Road and up from the flats in the south. The gate of the first
 // thirty years stood five metres farther out than the door of 1956.
 const old={cycle:58,n:3},first=[[27.5,-53.9],[27.6,-54.95]],door56=[[33.1,-47.3],[33.1,-49]]
 for(const [d,kerb,near,ring,from,to,come] of [[first,[30.6,-55.55],[31.4,-56],[[-6.8,-57.2],[-2.6,-54.4],...round.filter(q=>q[0]>1)],-9,2.54,town],[door56,[33.4,-50.3],[34.6,-49.6],[[-9.4,-57.6],[-3,-54],[2.6,-48.2],...side],2.98,3.35,kwong]]){const o={...old,from,to,shut:SLID}
  trip([...d,kerb,[31,-62],[30.5,-69.5],[34.5,-71.6],...east],[kerb],{...o,door0:1});trip([...back(east),[46,-70.6],[43,-69],[37,-59],near,...back(d)],[[43,-69]],{...o,door1:1})
  trip([...come,[-13,-56.6],...ring,...back(d)],[ring[0]],{...o,door1:1,n:4})}
 // from the flats; until 1946 round the low wall of the two houses in the corner
 trip([...part('round the south corner, before 1946',-.3,-80,-22).filter(q=>q[1]<-79).reverse(),[-20.8,-77.7],[-13.8,-75.5],[-9.3,-73.9],[2,-81.5],[13,-78.2],[22,-75.4],...link,...east],[[-9.3,-73.9]],{...old,to:2.36,shut:SLID})
 trip([...flats,[-20,-77],[-13.4,-73.2],[-9.6,-71.6],[2,-81.5],[13,-78.2],[22,-75.4],...link,...east],[[-9.6,-71.6]],{...old,from:2.36,to:3.35})
}
// ---- standing about: a hawker, a sweeper, people waiting. No level is given, so they stand on the footway of the day.
const STREETLIFE=[
 {kind:'coolie',x:-29.6,y:-53.95,face:268,act:'hawk',from:-1,to:2.9,seed:.31},{kind:'street',x:-28.55,y:-54.15,face:176,act:'talk',from:-1,to:2.9,seed:.52},{kind:'street',x:-30.65,y:-54.05,face:4,act:'listen',from:-1,to:3.3,seed:.77},
 {kind:'street',x:69,y:-49.3,face:255,act:'listenhip',from:1.5,to:9,seed:.12},{kind:'street',x:70.2,y:-49.2,face:190,act:'talk',from:1.5,to:9,seed:.64},{kind:'street',x:20.4,y:-48.9,face:262,act:'phone',from:5.4,to:9,seed:.41},
 {kind:'street',x:-10.6,y:-58.6,face:20,act:'behind',from:2.4,to:9,seed:.23},{kind:'street',x:-19,y:-75.6,face:-40,act:'fold',from:3.4,to:9,seed:.86},{kind:'street',x:-51.2,y:-109.6,face:52,act:'talk',from:-1,to:9,seed:.71},{kind:'street',x:-50.5,y:-108.7,face:232,act:'listen',from:-1,to:9,seed:.18},
 {kind:'worker2000',x:36,y:-50.2,face:185,act:'sweep',from:4.2,to:9,seed:.35,night:-1},{kind:'street',x:104,y:-69.6,face:250,act:'fold',from:-1,to:9,seed:.93},{kind:'street',x:105.3,y:-69.4,face:235,act:'listenhip',from:-1,to:9,seed:.44},{kind:'police',x:27,y:-73.4,face:120,act:'behind',from:2.45,to:3.3,seed:.5},
 // the two men with their hands on their hips in the photograph of 1957
 {kind:'man1950',x:15.2,y:-50.3,face:215,act:'akimbo',from:2.99,to:3.3,seed:.2},{kind:'man1950',x:35.6,y:-50,face:268,act:'akimbo',from:2.99,to:3.3,seed:.7}]
// The tram comes from the south, so that is where they look: at the shelter on the racecourse side until the sixties, and at the terminus.
const TRAMSTOP=[
 ...[[64.9,-71.2,'sit',.13,90],[66.2,-71.2,'sitread',.37,90],[67.1,-70.2,'stand',.58,185],[63.2,-70.3,'bag',.21,200],[62.6,-69.9,'talk',.69,320],[69.2,-70.4,'behind',.83,190]].map(([x,y,act,seed,face])=>({kind:'street',x,y,face,act,seat:/^sit/.test(act)?.475:undefined,from:-1,to:3.1,seed})),
 ...[[-48.6,-149.4,'stand',.19],[-48.1,-147.6,'bag',.42],[-49.0,-151.2,'phone',.66],[-47.1,-146.2,'read',.28],[-46.2,-142.4,'talk',.09],[-45.6,-141.3,'listen',.74],[-49.8,-153.6,'fold',.51]].map(([x,y,act,seed])=>({kind:'street',x,y,face:act==='talk'?70:act==='listen'?250:232+(seed*50-25),act:act==='phone'?undefined:act,from:2.45,to:9,seed})),
 // a man of the tramway company at the points, waving the cars on
 {kind:'police',x:-44.4,y:-137.2,face:238,act:'signal',from:-1,to:3.35,seed:.4}]
// ---- the first hospital's garden: u along the house front, v out toward the gate; levels above the house's own floor line where a third number is given
const at=(u,v,o)=>{const [x,y]=garden(u,v);return {x,y,...o,face:(o.toward?atan2(garden(...o.toward)[1]-y,garden(...o.toward)[0]-x)/RAD:o.face)}}
const line=(l,o)=>({...o,x:0,y:0,path:l.map(q=>{const [x,y]=o.site&&q[3]?q:garden(q[0],q[1]);return [x,y,q[2]===undefined?undefined:q[2]+8.9]})})
// Treads of the stairs behind the street gate, which hang on walls and are in no ground plan: the one outside the terrace wall, later the straight one behind the gatehouse.
const onStair=(d,o)=>{const S=STAIR22;return [S.top[0]+S.along[0]*d+S.out[0]*o,S.top[1]+S.along[1]*d+S.out[1]*o]},FOOT=STAIR22.landing+STAIR22.n*STAIR22.run,LANDING=onStair(STAIR22.landing/2,STAIR22.width/2)
const STAIRS=(x,y,p)=>{
 const s=stageAt(p);if(s>2)return null
 if(s){const q=WELL32;return x>q.x0-.2&&x<q.x1+.2&&y>q.y0-.2&&y<q.y1+.2?mix(q.z0,q.z1,sat((y-q.y0)/(q.y1-q.y0))):null}
 const S=STAIR22,a=x-S.top[0],b=y-S.top[1],d=a*S.along[0]+b*S.along[1],o=a*S.out[0]+b*S.out[1];return o>-.2&&o<S.width+.2&&d>-.2&&d<FOOT+.1?S.z-S.rise*S.n*sat((d-S.landing)/(S.n*S.run)):null}
// Up the front steps and in at the door. The two flights of the landing run along the house, fourteen treads each.
const STEPS=.07,flight=(side,v)=>side>0?[[17.2,v+1.2],[15.9,v+.1],[15.35,v,STEPS],[11.35,v,2.15+STEPS*.3],[10.75,v-.35,2.15],[10.55,-.2,2.17],[10.3,-1.3,2.27],[10.1,-2.5,2.29]]:[[.6,v+1.6],[1.8,v+.2],[2.3,v,STEPS],[6.3,v,2.15+STEPS*.3],[7.1,v-.3,2.15],[7.5,-.2,2.17],[8.4,-1.2,2.27],[10.0,-2.5,2.29]]
// Where they come from: along the hospital's footway from the temple, round the corner of the old garden wall, in at the gate, through the lower garden and up
// to the landing between the lanterns. Site metres; levels above the floor line of the house, like the others.
const STREETIN=[...[[88,-51.2],[80,-50],[64,-49.5],[47,-49.2],[43.9,-49.4],[41.2,-49.9],[38.9,-51.1],[37.3,-52.4],[35.7,-53.5],[33.2,-54.6],[30.2,-55.1]].map(([x,y])=>[x,y,undefined,1]),[GATE[0],GATE[1]-1,undefined,1],...WALK22.slice(0,-1).map(([x,y,z])=>[x,y,z-8.9,1]),...[[FOOT+2.2,2.9,0],[FOOT+.2,1.05,0],[STAIR22.landing,1.05,1],[STAIR22.landing*.45,1.05,1]].map(([d,o,k])=>[...onStair(d,o),STAIR22.z-STAIR22.rise*STAIR22.n*(1-k)-8.9,1])]
// The paved way from the landing to the house in 1922: a path to the ring of tiles round the fountain, along the ring, a second path to the yard before the
// front steps; from there to the right-hand flight or past the house front to the left one. In garden coordinates, paths and ring as in estate.js.
const WAYIN=[[22,25.4],[20.3,23.9],[18.9,22.3],[18.5,20.3],[17.4,18.3],[15.2,16.8],[13.5,15.9],[13.15,14.2],[12.3,12.4],[11.3,11.2],[11.25,9.6],[11.8,7.9],[12.4,6.2]],toSteps=(side,v)=>[...(side>0?[[13.9,4.4],[16.4,3.5]]:[[11.8,4.7],[8.6,4.1],[3.6,3.5]]),...flight(side,v)]
// Round the fountain on the tiles, up to the yard, along the front of the house and back.
const ROUND=[...[-68,-95,-125,-155,175,145,115,90,65,40,12,-15,-42].map(a=>[9.2+3.92*cos(a*RAD),14.9+3.92*sin(a*RAD)]),[11.5,10.6],[11.6,9.2],[12.1,7.6],[12.7,6],[13.1,4.2],[11.6,3.1],[7.6,2.95],[3.9,3.15],[3.7,3.75],[7.2,3.8],[10.6,4.3],[11.9,5.8],[11.3,7.7],[10.8,9.4],[10.67,11.27]]
const seat=(x,y,deg,o)=>({x:x-.24*sin(deg*RAD),y:y+.24*cos(deg*RAD),face:deg-90,seat:.455,act:'sit',night:-1,...o}),slide=(x,y,deg,d)=>[x+d*cos(deg*RAD),y+d*sin(deg*RAD),deg]
const GARDEN=()=>[
 // on the benches of estate.js: two under the garden wall before the entrance of 1932, two at the west court, one beside the second house until the yard was dug
 seat(...slide(2.75,-13.9,111,-.4),{kind:'patient',from:2.1,to:3.4,seed:.18}),seat(...slide(2.75,-13.9,111,.42),{kind:'visitor1920',act:'sittalk',from:2.1,to:3.4,seed:.46}),seat(...slide(7.1,-29.4,96,.1),{kind:'patient',act:'sitread',from:2.1,to:3.4,seed:.77}),
 seat(...slide(...garden(-7.4,-4.6),142.6,-.4),{kind:'visitor1920',act:'sitread',from:-1,to:3.4,seed:.35}),seat(...slide(...garden(-6.6,-10.4),130.6,-.35),{kind:'amah',from:-1,to:2.9,seed:.52}),seat(...slide(...garden(-6.6,-10.4),130.6,.3),{kind:'kid',from:-1,to:2.9,seed:.61}),
 seat(...slide(...garden(23.4,9.6),14.6,.35),{kind:'patient',from:-1,to:1.38,seed:.41}),
 // the forecourt of 1956: a nurse takes a patient out in a wheelchair
 {kind:'nurse1950',act:'wheelchair',x:0,y:0,path:[[45.6,-40.95],[45,-41.4],[31.4,-41.4],[30.7,-40.95],[31.4,-40.5],[45,-40.5],[45.6,-40.95]],from:2.99,to:3.6,speed:.62,seed:.29,start:12,loop:1,night:-1},
 at(4.5,17.6,{kind:'gardener',act:'sweep',from:-1,to:1.05,seed:.21,face:20,night:-1}),at(17.0,19.6,{kind:'gardener',act:'water',from:-1,to:1.38,seed:.62,face:130,night:-1}),
 // a nurse takes a patient round the fountain and along the front of the house
 ...[[0,'nurse1920','help',.33,0],[.62,'patient','stand',.12,-.35]].map(([o,kind,act,seed,late])=>line(ROUND,{kind,act,from:-1,to:1.03,speed:.60,seed,film:'fountain',start:.6+late,beside:o-.3,loop:1,night:-1})),
 // the photograph of about 1920: a boy on the landing between the woman and the man, two servants on the west lawn
 at(9.1,.75,{kind:'boy1920',z:11.05,face:-42,act:'stand',from:-1,to:.02,seed:.4}),at(-4.5,-12.4,{kind:'porter',face:-60,act:'stand',from:-1,to:.6,seed:.3}),at(2.5,2.2,{kind:'porter',face:20,act:'sack',from:-1,to:.6,seed:.8}),
 at(20.6,21.6,{kind:'visitor1920',from:-1,to:.62,toward:[21.6,22.4],seed:.27,act:'talk'}),at(21.6,22.4,{kind:'visitor1920',from:-1,to:.62,toward:[20.6,21.6],seed:.58,act:'listen'}),
 // September 1922: visitors come in from the street, through the lower garden, up to the lanterns and round the fountain to the door. The number at the end says when they pass the gate, or the landing.
 ...[['lady1920','bag',1.02,.31,-3.7,GATE],['gent1920','stand',1.02,.62,-3.5,GATE],['boy1920','stand',1.02,.2,-6,GATE],['coolie','pole',.95,.4,1.2,GATE],['visitor1920','cane',.96,.47,2.4,LANDING],['visitor1920','parasol',.96,.71,2.9,LANDING]].map(([kind,act,speed,seed,cue,pass],i)=>line([...STREETIN,...offset(WAYIN,i%2*.55-.3),...(kind==='coolie'?[[8.6,4.1],[2,3.8],[-1.2,2.4],[-1.9,-1],[-1.9,-7]]:toSteps(i===5?-1:1,i%2?1.25:.9))],{kind,act,from:-1,to:.62,speed,seed,night:-1,film:'gate',pass,cue,site:1})),
 // October 1926: the patients come back
 ...[[1,.9,'patient','cane',.60,.31,10.8],[1,1.45,'nurse1920','help',.60,.71,10.3],[-1,1.1,'visitor1920','case',.86,.47,6.3],[-1,1.2,'porter','sack',.86,.36,12.7]].map(([side,v,kind,act,speed,seed,cue])=>line([...offset(WAYIN,v>1.15?.3:-.25),...toSteps(side,v)],{kind,act,from:.93,to:1.03,speed,seed,film:'reopening',pass:garden(side>0?11.35:6.3,v),cue}))]
// ---- the opening of the Central Block, 18 May 1932: guests before the entrance. u along the ward wall from the door toward the street, v out from it
const FRONTDOOR=[13.59,-18.2],ALONG=[.4465,-.8948]
// The guests of 18 May 1932 sit and stand before the entrance as in the photograph: metres to the right of the door and which of his or her kind.
// Nurses look on from both sides; the photographer has his camera on the axis of the path.
const ROWS32=[[[-4.13,'F',0],[-3.48,'F',1],[-2.92,'S',0],[-2.37,'F',2],[-1.87,'W',0],[-1.38,'Q',0],[-.88,'S',1],[-.38,'Q',1],[.12,'S',2],[.6,'F',3],[1.08,'S',3],[1.59,'F',4],[2.08,'W',1],[2.58,'F',5],[3.08,'W',2],[3.75,'Q',2],[4.33,'G',0]],
 [[-3.97,'S',4],[-3.22,'S',5],[-2.56,'S',2],[-2.09,'W',3],[-1.62,'W',4],[-1.15,'G',1],[-.58,'G',2],[-.05,'S',6],[.51,'S',5],[1.03,'S',1],[1.61,'S',3],[2.14,'W',0],[2.77,'W',1],[3.29,'S',0],[3.93,'W',3]]]
const OPENING=()=>{
 const at=(u,v)=>({x:FRONTDOOR[0]+ALONG[0]*u+ALONG[1]*v,y:FRONTDOOR[1]+ALONG[1]*u-ALONG[0]*v,from:1.975,to:2.09})
 return [...ROWS32.flatMap((row,j)=>row.map(([u,c,i],k)=>{const n=KINDS['guest'+c+'1930'][1];return {...at(u,j?1.13:1.62),kind:'guest'+c+'1930',seed:(i+n*floor(hash(k,j)*7900/n)+.5)/7919,face:206.5-(j?0:u*2.6)+(hash(k,j,3)-.5)*9,act:j?['stand','clasp','stand','behind'][k%4]:c==='F'||c==='Q'||k%3===0?'sitclasp':'sitchair'}})),
  ...[[-6.2,1.35,-20,'clasp'],[-6.85,1.2,-26,'stand'],[-7.5,1.5,-28,'listen'],[6.1,1.3,22,'clasp'],[6.8,1.15,26,'clasp']].map(([u,v,turn,act],i)=>({...at(u,v),kind:'nurse1930',face:206.5-turn,act,seed:(i*.217+.08)%1})),
  {...at(0,9.9),kind:'guestS1930',seed:(2+7*400+.5)/7919,face:26.5,act:'photograph'},{...at(1.15,10.5),kind:'porter',seed:.4,face:32,act:'case'}]}
// The same day on the balconies above, where the camera rises: [run, metres along it, storey, who, turn, act]. Run 0 looks over the garden, run 1 toward Shan Kwong Road.
const RUNS=[[6.88,-12.4,.447,-.8945,-153.4],[14.3,-27.25,-.0174,-.9998,181]],STOREY=[13.34,16.76,20.18,23.6],PARAPET=1.105
const BALCONY=()=>[[0,1.8,0,'visitor1920',6,'rail'],[0,2.55,0,'visitor1920',-24,'talk'],[0,4.5,0,'nurse1930',0,'clasp'],[0,5.2,0,'nurse1930',16,'listen'],[0,7.9,0,'visitor1920',4,'stand'],[0,8.65,0,'doctor1920',-30,'talk'],[0,11,0,'visitor1920',0,'railone'],[0,11.7,0,'visitor1920',28,'listen'],[0,14.5,0,'nurse1930',0,'stand'],[1,2.4,0,'visitor1920',0,'rail'],[1,3.25,0,'visitor1920',-26,'talk'],
 [0,1.5,1,'nurse1930',0,'stand'],[0,4.8,1,'visitor1920',-8,'rail'],[0,5.5,1,'visitor1920',26,'talk'],[0,8.3,1,'nurse1930',0,'clasp'],[0,11.5,1,'visitor1920',0,'stand'],[0,14.4,1,'visitor1920',10,'railone'],[0,15.15,1,'nurse1930',-20,'talk'],[1,3.4,1,'nurse1930',0,'clasp'],[1,4.15,1,'visitor1920',8,'rail'],[1,6.5,1,'visitor1920',0,'stand'],
 [0,2.2,2,'visitor1920',0,'rail'],[0,5,2,'nurse1930',0,'stand'],[0,11.3,2,'visitor1920',-10,'railone'],[0,12,2,'visitor1920',24,'talk'],[1,3.2,2,'visitor1920',0,'stand'],[1,5.2,2,'nurse1930',0,'clasp'],[0,4.9,3,'nurse1930',0,'stand'],[0,12,3,'visitor1920',0,'rail'],[1,4.4,3,'visitor1920',0,'stand']].map(([k,d,j,kind,turn,act],i)=>{const [x,y,c,n,face]=RUNS[k];return {kind,x:x+c*d-n*.56,y:y+n*d+c*.56,z:STOREY[j],face:face+turn,act,rail:act.startsWith('rail')?PARAPET:undefined,from:1.975,to:2.09,seed:(i*.618+.31)%1}})
// The years of the occupation: two nurses on night duty under the verandah lamps, and a patient who cannot sleep.
const WATCH=()=>[[0,11.3,1,'nurse1930',8,'rail'],[0,11.9,2,'nurse1930',-20,'stand'],[0,5.2,2,'patient',0,'railone']].map(([k,d,j,kind,turn,act],i)=>{const [x,y,c,n,face]=RUNS[k];return {kind,x:x+c*d-n*.56,y:y+n*d+c*.56,z:STOREY[j],face:face+turn,act,rail:act.startsWith('rail')?PARAPET:undefined,from:2.2,to:2.4,seed:.23+i*.31}})
// Patients, nurses and visitors on the balconies of the South Wing before these were glazed in: [x, storey, who, turn, act]
const DECK=[14.21,17.57,20.95,24.38,27.79,31.21]
const SOUTHSIDE=()=>[[26.3,0,'patient',0,'railone'],[37.1,0,'nurse1950',12,'clasp'],[45.3,0,'visitor1950',0,'rail'],[30.7,1,'patient',-6,'rail'],[31.45,1,'visitor1950',-34,'talk'],[38.3,1,'nurse1950',0,'stand'],[44.4,1,'patient',8,'railone'],[26.6,2,'patient',0,'stand'],[41.7,2,'patient',0,'rail'],[42.45,2,'nurse1950',-38,'talk'],[30.5,3,'visitor1950',0,'rail'],[41.9,3,'patient',10,'railone'],[45.4,3,'nurse1950',0,'clasp'],
 [26,4,'nurse1950',0,'stand'],[34.5,4,'patient',-8,'rail'],[38.2,4,'visitor1950',0,'stand'],[34.7,5,'patient',0,'stand'],[44.5,5,'visitor1950',34,'listen'],[45.2,5,'patient',-30,'talk']].map(([x,j,kind,turn,act],i)=>({kind,x,y:act.startsWith('rail')?-37.87:-37.68,z:DECK[j],face:turn-90,act,rail:act.startsWith('rail')?1.07+(j>4?.17:0):undefined,from:2.985,to:3.19,seed:(i*.618+.17)%1}))
// ---- race nights: people behind the outer rail, on the forecourt of the stands [x, y, z, heading, seed, when they come]. The posts of the
// rail lean toward them, so nobody can lean on it; they stand thickest near the winning post.
const RAILSIDE=['scopes','stand','cheer','fold','cheerone','talk','scopes','point','listen','phone','behind','stand','bag'],OUTER=30.4,POST=[392,-98]
function railside(ctx,floorAt,r){
 const o=[],T1=ctx.city?.course?.track?.[1];if(!T1)return o;const P=[];for(let i=0;i<T1.length;i+=2)P.push([T1[i],T1[i+1]])
 let cx=0,cy=0;for(const p of P){cx+=p[0]/P.length;cy+=p[1]/P.length}
 for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;if(mx<205||mx>466||my<-150)continue;const l=hypot(b[0]-a[0],b[1]-a[1])||1;let nx=(b[1]-a[1])/l,ny=-(b[0]-a[0])/l;if(nx*(mx-cx)+ny*(my-cy)<0){nx=-nx;ny=-ny}const face=atan2(-ny,-nx)
  const near=exp(-sq((mx-POST[0])/85));for(let d=r()*.7;d<l;d+=.60+r()*.45)for(let row=0;row<5;row++){if(r()<[.16,.36,.56,.74,.86][row]-.22*near+.12*(1-near))continue;const e=OUTER+1.0+row*.86+r()*.26,x=a[0]+(b[0]-a[0])*d/l+nx*e,y=a[1]+(b[1]-a[1])*d/l+ny*e;o.push(x,y,floorAt(x,y,8),face+(r()-.5)*(row?1.1:.5),r(),row*.1+r()*.5)}}
 return o
}
// ---------------------------------------------------------------- the crowd
// Eras change person by person, so that nobody's clothes change in view of the camera at one and the same moment.
const TURN=[[1.60,.30],[2.42,.10],[3.14,.07],[3.62,.09],[5.20,.36]]
const fract=x=>x-floor(x)
const eraOf=(p,h)=>{let e=0;while(e<5&&p>TURN[e][0]+(h-.5)*TURN[e][1])e++;return e}
const settle=(p,h)=>{let k=1;for(const [a,w] of TURN)k=min(k,abs(p-a-(h-.5)*w)/.0015);return k}
const KINDS={lady1920:['lady',3],gent1920:['gent',3],boy1920:['boy',2],man1950:['man1950',3],nurse1920:['nurse1920',6],nurse1930:['nurse1930',5],nurse1950:['nurse1950',5],nurse2000:['nurse2000',7],nurse2020:['nurse2020',6],doctor1920:['doctor1920',5],doctor1950:['doctor1950',4],doctor2000:['doctor2000',6],surgeon1950:['surgeon1950',2],surgeon2000:['surgeon2000',3],patient0:['patient0',5],patient1:['patient1',5],patient2:['patient2',6],amah:['amah',5],worker1930:['worker1930',8],worker1950:['worker1950',8],worker2000:['worker2000',10],coolie:['coolie',6],gardener:['gardener',4],porter:['porter',4],police:['police2',2],
 guestW1930:['guestW',5],guestS1930:['guestS',7],guestG1930:['guestG',3],guestQ1930:['guestQ',3],guestF1930:['guestF',6]}
// What each kind does when nobody says so.
const HABIT={nurse:['clasp','stand','listen','talk'],doctor:['behind','stand','talk','clasp'],surgeon:['clasp','stand','fold'],patient:['stand','railone','clasp'],visitor:['stand','talk','clasp','behind','bag'],amah:['clasp','stand','sack'],worker:['tie','reach','hammer','hang','stand','tie'],coolie:['pole'],gardener:['sweep','water','stand'],porter:['stand','case','clasp'],police:['akimbo','behind']}
const RIGGERS=['squatwork','signal','reach','weld','stand','squatwork'] // on the steel, high up
// When the shots of the film begin on the clock of the world, for people whose walk is timed to a shot. The director can pass s.cue, seconds into the shot, instead.
const CUE={gate:67,fountain:82,verandah:97,reopening:153,'opening 1932':278,tram:316,'balconies 1956':410,1993:622,'blue hour':943,'the lamp':985}
// In a shot whose light changes, the same people stay from the first picture to the last: [night people or day people, how busy].
const STEADY={mist:[0,.7],reopening:[0,.85],'first steel':[0,.7],'blue hour':[1,.9],'race night':[1,.9],'the lamp':[1,.85],epilogue:[1,.85]}
// Years at which the picture can come to rest: whoever is there at such a moment is there entirely.
const RESTS=[0,.05,.68,.965,1,2,2.215,2.25,2.655,3,4,5,5.5,6,7,8]
const FADE=.005 // how much of a year somebody takes to come or go when the years pass slowly; when they rush by, it takes most of a second
const KERB=.125 // footways stand this much above the carriageway
export function build(ctx){
 const {engine,height,rng,asked={people:[]},opts={}}=ctx,detail=ctx.detail??1,shape=shapes(),tris=shape.n,move=acts(shape),cast=[],pool={},r=rng(1922)
 // ---- dress everybody
 const join=(name,o)=>{const t=outfit(shape,o);t.walk=o.walk||ACT.stand;t.rain=ACT[r()<.25?'umbrellabag':'umbrella'];(pool[name]||(pool[name]=[])).push(cast.push(t)-1);return t}
 const habit=(e,o)=>{const q=r();if(o.kid)return q<.4&&e>2?'stand':'stand';if(o.stoop>.45&&r()<.6)return 'cane'
  if(o.f)return e<3?(q<.38?'bag':q<.52&&e<3?'parasol':q<.62?'sack':'stand'):q<(e>4?.16:0)?'phone':q<.42?'bag':q<.58?'sack':q<.70?'bags':q<.80?'strap':'stand'
  return e<2?(q<.10&&(o.top==='suit'||o.skirt)?'cane':q<.20?'case':q<.28?'behind':'stand'):q<(e>4?.18:0)?'phone':q<.26?'case':q<.36?'sack':q<.41&&e>3?'call':'stand'}
 const extras4=(e,o)=>{if(e>3&&!o.kid&&o.top!=='suit'){if(r()<.22){o.pack=1;o.extra=['pack'];o.c[4]=r.pick(['#22252b','#3a4a63','#5a2a2a','#4a4f45'])}else if(r()<.24)o.strap=1}return o}
 for(let e=0;e<6;e++){const n=Math.round(44*mix(.6,1,detail));for(let i=0;i<n;i++){const [name,,f]=pickFrom(r,STREET[e]),o=extras4(e,civilian(r,e,name,f));o.walk=ACT[habit(e,o)];join('street'+e,o)
   if(e===5&&(o.top!=='x')){const q={...o,mask:1};join('masked',q)}if((e===4||e===5)&&i%2===0)join('sars',{...o,mask:r()<.75?1:0})}
  for(let i=0;i<8;i++){const g=i%2,o=civilian(r,e,e<2?(g?'samfuW':'servant'):e<4?(g?'pupilG':'pupilB'):(g?r.pick(['teeW','pupilG']):r.pick(['tee','pupilB'])),!!g,{kid:1,age:.05});join('kid'+e,o);if(e===5)join('kidmasked',{...o,mask:1})}
  for(let i=0;i<(e<2?14:8);i++){const [name,,f]=pickFrom(r,[['suit',.3,0],['white',e<2?.22:0,0],['changshan',e<2?.22:0,0],['magua',e<2?.06:0,0],[e<2?'qipao':'frock',.3,1],['shirt',e<2?.03:.2,0]]),o=civilian(r,e,e<1&&name==='qipao'?'frock':name,f);o.walk=ACT[habit(e,o)];join('visitor'+e,o)}}
 for(const k in KINDS)for(let i=0;i<KINDS[k][1];i++){const e=/2020/.test(k)?5:/2000|patient2|police3/.test(k)?4:/1950|patient1|police/.test(k)?2:/1930/.test(k)?1:0,o=civilian(r,e,KINDS[k][0],false);join(k,o)}
 pool.police2=pool.police
 // ---- one table of figures and one list of patches per grid
 const ROWS=1024,WIDE=36,fig=new Float32Array(ROWS*WIDE),figT=new T.DataTexture(fig,WIDE/4,ROWS,T.RGBAFormat,T.FloatType);figT.needsUpdate=true
 const races=U(0),mover=engine.mover(),mat=engine.material({name:'people',mover,tinted:false,side:T.DoubleSide,uniforms:{tShape:U(shape.texture()),tFig:U(figT),uRaces:races},vertex:MOVE,surface:PAINT}),lists={}
 const list=(key,g,size,cast=true)=>{const [nu,nv]=GRID[g],c=nu+1,geo=new T.InstancedBufferGeometry(),id=new Float32Array(c*(nv+1)*3),ix=[];for(let i=0;i<c*(nv+1);i++)id[i*3]=i;for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*c+i;ix.push(a,a+1,a+c+1,a,a+c+1,a+c)}
  geo.setAttribute('position',new T.BufferAttribute(id,3));geo.setIndex(ix);const a=new T.InstancedBufferAttribute(new Float32Array(size*2),2);a.setUsage(T.DynamicDrawUsage);geo.setAttribute('aPart',a);geo.instanceCount=0
  const m=new T.Mesh(geo);m.frustumCulled=false;m.visible=false;m.name='people '+key;m.userData.size=1.8;engine.add(m,mat,{cast,probe:false});return lists[key]={a:a.array,at:a,geo,m,n:0,max:size,tris:nu*nv*2}}
 const L5=KEYS.map((g,i)=>list(g,g,[96,640,1536,6144,8192][i])),LD=list('far','D',700,false),LE=list('dots','E',1400,false),CD=shape.at.crowd.D,CE=shape.at.crowd.E,SE=shape.at.seated.E
 // ---- candidates of this frame: x y z yaw phase gait stride slope side seed fade seat look time | cast, act, distance share, inside the picture
 const MAX=1400,spot=new Float32Array(MAX*6),V=new Float32Array(MAX*16),I=new Int32Array(MAX*3);let n=0,ex=0,ey=0,ez=0,lens=1,page=false,was=new Map(),is=new Map(),half=0 // where in spot everybody's place in the last picture and in this one is kept
 const cam={f:new T.Frustum(),m:new T.Matrix4(),s:new T.Sphere()}
 const put=(t,a,x,y,z,yaw,ph,g,str,sl,side,seed,fade,h=0,look=0,time=0)=>{
  if(n>=MAX||fade<=.004)return false;const c=cast[t],dx=x-ex,dy=y-ey,dz=z+.9-ez,d=sqrt(dx*dx+dy*dy+dz*dz)+.05,k=1.7*c.tall/d*lens;if(k<.0024)return false
  cam.s.center.set(x,z+.9,-y);cam.s.radius=move[a].wide;const seen=cam.f.intersectsSphere(cam.s);if(!seen&&d>30)return false
  // A walk of the film keeps its own distance. On the page nobody comes nearer than five metres to a camera at eye level: they dissolve before that.
  const flat=hypot(dx,dy),close=page&&dz<1.5&&dz>-2.6?smooth(4.7,5.9,flat):seen?smooth(.45,1.05,flat):1;if(close<=.004)return false
  const o=n*16;V[o]=x;V[o+1]=y;V[o+2]=z;V[o+3]=yaw;V[o+4]=ph;V[o+5]=g;V[o+6]=str;V[o+7]=sl;V[o+8]=side;V[o+9]=seed;V[o+10]=fade*smooth(.0024,.0042,k)*close;V[o+11]=h;V[o+12]=look;V[o+13]=time;V[o+14]=seen?k:0;I[n*3]=t;I[n*3+1]=a;I[n*3+2]=0;n++;return true}
 // Where feet stand: the finished surfaces of the other parts when the stage passes them on, otherwise ground and kerb.
 const floorAt=(x,y,p,road)=>{const z=STAIRS(x,y,p)??ctx.level?.(x,y,p);return z??(inside(lotAt(p),x,y)?lot(x,y,p):height(x,y)+(road?0:KERB))}
 // ---- people who stay in one place (they may still sweep, sit or hammer)
 let stale=1;const still=[],groups=new Map(),group=(name='people')=>{let g=groups.get(name);if(!g){const items=[];g={name,items,on:1,show(v=1){g.on=v===true?1:+v;stamp++;return g},hide(){return g.show(0)}};groups.set(name,g)}return g}
 const castOf=(kind,p,h,skip=0)=>{ // a member of the cast for a kind, in the clothes of the year
  let k=kind;if(kind==='patient')k=p<2.42?'patient0':p<3.9?'patient1':'patient2';else if(/^visitor/.test(kind)){const e=kind==='visitor1920'?min(1,eraOf(p,h)):kind==='visitor1950'?min(3,max(2,eraOf(p,h))):max(4,eraOf(p,h));k=p>7.72+h*.1?'masked':'visitor'+e}
  else if(kind==='street')k=streetPool(p,h);else if(kind==='nurse2000'&&p>7.05+h*.3)k='nurse2020';else if(kind==='doctor1920'&&p>2.42)k='doctor1950';else if(kind==='kid')k=p>7.72+h*.1?'kidmasked':'kid'+eraOf(p,h)
  const l=pool[k]||pool['street'+eraOf(p,h)];return l[(floor(h*7919)+skip)%l.length]}
 const streetPool=(p,h)=>p>7.72+h*.1?'masked':p>5.075&&p<5.16?'sars':'street'+eraOf(p,h)
 const person=(q,name)=>{ // {kind,x,y,z or pos,face,act,from,to,s,seed,seat,rail,path,speed,start,shift,beside: metres to the left of the path}
  const g=group(q.group||name),i=still.length,[x,y,z]=q.pos||[q.x,q.y,q.z],base=q.kind.replace(/\d+$/,''),h=q.seed??hash(i,round(x*3),round(y*3)),acts0=base==='worker'&&z>60?RIGGERS:HABIT[base]||['stand']
  const e={kind:q.kind,x,y,z,yaw:(q.face??h*360)*RAD,free:q.face===undefined,act:q.act,def:acts0,from:q.from??-9,to:q.to??99,h,s:q.s??1,seat:q.seat??q.rail??-1,g,gait:q.gait||0,phase:q.phase||0,night:q.night,k:1,zp:-99,zv:z,shift:q.shift||0,speed:q.speed||1.15,beside:q.beside||0}
  if(q.act!==undefined&&!(q.act in ACT)){console.warn('People do not know how to '+q.act+'; they know '+NAMES.join(' '));e.act=undefined}
  if(q.path){const mid=(max(-.5,q.from??0)+min(9,q.to??9))/2;e.path=new Path(q.path,(px,py)=>{let b=1e9,zz;for(let j=1;j<q.path.length;j++){const a=q.path[j-1],c=q.path[j],dx=c[0]-a[0],dy=c[1]-a[1],t=sat(((px-a[0])*dx+(py-a[1])*dy)/(dx*dx+dy*dy||1)),d=hypot(px-a[0]-dx*t,py-a[1]-dy*t);if(d<b-1e-6){b=d;zz=a[2]===undefined&&c[2]===undefined?undefined:mix(a[2]??floorAt(a[0],a[1],mid),c[2]??floorAt(c[0],c[1],mid),t)}}return zz??floorAt(px,py,mid)},{step:.4,round:q.sharp?0:q.round??3});e.path.walk(e.speed);e.start=q.start||0;if(q.pass){let b=1e9,k=0;const P=e.path;for(let i=0;i<=P.n;i++){const d=hypot(P.x[i]-q.pass[0],P.y[i]-q.pass[1]);if(d<b){b=d;k=i}}e.start=P.t[k]-(q.cue||0)}e.once=(q.once||q.loop)??false;e.film=q.film}
  // Not everybody comes and goes at the same moment, only within a small part of their time, and at a stop nobody is missing or half there.
  const w=min(.03,(e.to-e.from)*.15),a=e.from+w*fract(h*7.3),b=e.to-w*fract(h*11.9),rest=(lo,hi)=>RESTS.some(k=>k>lo&&k<hi)
  if(!rest(e.from-1e-6,a+1e-6))e.from=a;if(!rest(b-1e-6,e.to+1e-6))e.to=b;if(rest(e.from-FADE,e.from-1e-6))e.from+=FADE;if(rest(e.to+1e-6,e.to+FADE))e.to-=FADE
  still.push(e);g.items.push(e);stale=1
  // whoever pushes a wheelchair has somebody in it
  if(q.act==='wheelchair'&&!q.empty){const o={...e,kind:q.passenger||'patient',act:'ride',seat:-1,ahead:.8,with:e,side:1,h:e.h*.61+.17,zp:-99};e.side=1;still.push(o);g.items.push(o)}
  return e}
 const placed=q=>{const [x,y]=q.pos||[q.x,q.y],ok=q.path||Number.isFinite(x)&&Number.isFinite(y);if(!ok)console.warn('No place given for',q.kind);return ok}
 const extras=(l,name='extras')=>{const g=group(name),a=l.filter(placed).map(q=>person(q,name));pairUp(a);return {people:a,show:v=>{g.show(v)},hide:()=>{g.hide()}}}
 // People asked for near each other are taken to be talking to each other.
 const pairUp=l=>{for(const a of l){let b=null,d=1.9;for(const c of l)if(c!==a&&c.kind[0]!=='w'&&a.from<c.to&&c.from<a.to){const q=hypot(a.x-c.x,a.y-c.y)+abs((a.z||0)-(c.z||0));if(q<d){d=q;b=c}}
   if(a.act===undefined){if(b&&a.kind[0]!=='w'&&a.kind!=='coolie'){a.act=a.h>b.h?(a.h>.6?'talk':'talkboth'):(a.h<.3?'listenhip':'listen');if(a.free)a.yaw=atan2(b.y-a.y,b.x-a.x)}else a.act=a.def[floor(a.h*997)%a.def.length]}}}
 {const [ax,ay]=garden(7.3,.95),[bx,by]=garden(10.7,1.05),near=(q,x,y)=>q.kind==='visitor1920'&&(q.to??9)<.05&&hypot(q.x-x,q.y-y)<.6
  // the woman with the boater and the man in white of the photograph of about 1920 stand where that photograph has them
  // on opening day nobody walks about between the photographer and the guests
  const aside32=q=>{const dx=q.x-FRONTDOOR[0],dy=q.y-FRONTDOOR[1],u=dx*ALONG[0]+dy*ALONG[1],v=dx*ALONG[1]-dy*ALONG[0];return q.path||abs(u)>7||v<-1||v>12||(q.z??0)>9||(q.from??-9)>=2.09||(q.to??9)<=1.975?[q]:[{...q,to:1.975},{...q,from:2.09}].filter(k=>(k.to??9)-(k.from??-9)>.02)}
  const l=asked.people.filter(placed).flatMap(aside32).map(q=>person(near(q,ax,ay)?{...q,kind:'lady1920'}:near(q,bx,by)?{...q,kind:'gent1920'}:q,'asked'));pairUp(l);for(const q of l)if(q.z!==undefined){const m=(max(-.5,q.from)+min(9,q.to))/2;q.out=abs(q.z-floorAt(q.x,q.y,m))<.35}}
 // ---- streets
 const w={x:0,y:0,z:0,h:0,s:0,c:0,st:1}
 const nearWalk=name=>WALKS.find(w=>w.name===name).pts,streams=[]
 let ways=0;const walk=(pts,o)=>{for(const [off,dir,v] of o.lanes){const id=ways++,seed=id*17+3,make=(from,to)=>{const p=(max(0,from??0)+min(8,to??8))/2,path=new Path(off?offset(pts,off):pts,(x,y)=>floorAt(x,y,p),{flat:true}),gap=o.gap||8,m=max(1,floor(path.len/gap));return {id,path,dir,v,m,gap:path.len/m,seed,share:o.share??1,fence:o.fence,from:from??-9,to:to??99,shut:o.shut,spread:o.spread??.2,pairs:o.pairs??.24,g:group(o.group||'street')}}
  // Where the ground of the early years lay differently the same people walk on a line of their own
  const now=make(3.35,o.to),old=make(o.from,3.35);if((o.from??0)<3.35&&(o.to??8)>3.35&&old.path.z.some((z,i)=>abs(z-now.path.z[i])>.08))streams.push(old,now);else streams.push(make(o.from,o.to))}}
 ROUTES(walk,nearWalk)
 // Trips across the road. Stops are points on the way; a trip knows how far along they lie.
 const trips=[],trip=(pts,stops,o)=>{const path=new Path(pts,(x,y)=>floorAt(x,y,o.signals?6:(o.from??0)>2.6?3.2:1.5,!o.signals),{round:2,step:.4,flat:true}).even(4),near=q=>{let b=1e9,k=0;for(let i=0;i<=path.n;i++){const d=hypot(path.x[i]-q[0],path.y[i]-q[1]);if(d<b){b=d;k=i}}return k*path.step};const S=stops.map(near);trips.push({path,stops:S,b:S[S.length-1]+13,n:o.n||6,slot:o.slot||0,cycle:o.signals?CYCLE:o.cycle,signals:!!o.signals,from:o.from??-9,to:o.to??99,shut:o.shut,d0:o.door0?.5:4,d1:o.door1?.5:4,seed:trips.length*31+7,g:group('crossings')})}
 // When does the green figure come on after a moment, if there is less than about five seconds of it left?
 const GREEN=(()=>{let a=0;while(signal(2,a)!==2)a+=.25;let b=a;while(signal(2,b)===2)b+=.25;return [a,b]})(),green=t=>{const c=floor(t/CYCLE)*CYCLE,q=t-c;return q<GREEN[0]?c+GREEN[0]:q<GREEN[1]-3?t:c+CYCLE+GREEN[0]}
 CROSSINGS(trip,nearWalk)
 for(const [l,name] of [[STREETLIFE,'street life'],[TRAMSTOP,'tram stop'],[GARDEN(),'garden']]){extras(l,name);group(name).out=1}extras([...OPENING(),...BALCONY()],'opening 1932');extras(WATCH(),'night duty');extras(SOUTHSIDE(),'balconies 1956')
 const rail=railside(ctx,floorAt,rng(1846))
 // Whoever was asked for beside a car stands beside it, not in its side
 for(const q of still)if(!q.path)for(const c of ctx.asked?.standing||[]){if(q.from>=c.to||q.to<=c.from||abs((q.z??floorAt(q.x,q.y,max(q.from,.05)))-c.z)>1.2)continue;const n=sin(c.yaw),m=cos(c.yaw),dx=q.x-c.x,dy=q.y-c.y,u=dx*m+dy*n,v=dy*m-dx*n,L=c.L/2+.26,B=c.W/2+.26;if(abs(u)>=L||abs(v)>=B)continue
  if(B-abs(v)<=L-abs(u)){const g=(v<0?-B:B)-v;q.x-=n*g;q.y+=m*g}else{const g=(u<0?-L:L)-u;q.x+=m*g;q.y+=n*g}}
 // ---- whoever stands on a footway is walked round: for each walking line, where along it somebody stands (d) and how far to its left (c)
 // Litter boxes and bins on the footways (streets.js puts them there), and the posts of the signals before the gate
 const oldWall=x=>{let i=1;while(i<8&&x>OLDFRONT[i][0])i++;const [a,b]=OLDFRONT[i-1],[c,d]=OLDFRONT[i];return mix(b,d,(x-a)/(c-a))} // its buttresses stand in the narrow footway
 const BINS=[...[-24.6,-18.6,-11.4,-3.6,4.2].map(x=>[x,oldWall(x)-.3,-9,WIDENED]),[28.7,-49.7,2.6,3.33],[47,-49.9,4.6,99],[81.6,-50.5,4.6,99],[-14,-56.6,4.6,99],[35.5,-69.4,4.6,99],[-50.6,-106,4.6,99],[26.3,-49.7,3.35,99],[33.1,-49.75,3.35,99],[60.4,-69.55,3.12,99]].map(([x,y,from,to])=>({x,y,from,to,g:{on:1}}))
 const obstacles=()=>{
  stale=0;const grid=new Map(),cell=(x,y)=>(floor(x/2)+4096)*8192+floor(y/2)+4096,all=[...streams,...trips,...still.filter(q=>q.path&&!q.ahead).map(q=>q.S={path:q.path,from:q.from,to:q.to})]
  for(const S of all){S.dodge=[];const P=S.path;for(let i=0;i<=P.n;i++){const k=cell(P.x[i],P.y[i]);let l=grid.get(k);if(!l)grid.set(k,l=[]);l.push(S,i)}}
  for(const q of [...still,...BINS]){if(q.path||q.ahead)continue;const best=new Map();for(let a=-2;a<=2;a+=2)for(let b=-2;b<=2;b+=2){const l=grid.get(cell(q.x+a,q.y+b));if(l)for(let j=0;j<l.length;j+=2){const S=l[j],P=S.path,i=l[j+1],e=hypot(P.x[i]-q.x,P.y[i]-q.y),o=best.get(S);if(!o||e<o[0])best.set(S,[e,i])}}
   for(const [S,[e,i]] of best){const P=S.path;if(e>1.5||S.from>q.to||S.to<q.from||q.z!==undefined&&abs(q.z-P.z[i])>.7)continue;const dx=q.x-P.x[i],dy=q.y-P.y[i],c=cos(P.h[i]),n=sin(P.h[i]);S.dodge.push({d:i*P.step+dx*c+dy*n,a:dy*c-dx*n,b:dy*c-dx*n,from:q.from,to:q.to,q})}}
  // two who stand together are passed together, not between them
  for(const S of all)for(let i=0;i<S.dodge.length;i++)for(let j=i+1;j<S.dodge.length;j++){const u=S.dodge[i],v=S.dodge[j];if(abs(u.d-v.d)>1.7||u.a-v.b>1.15||v.a-u.b>1.15||abs(u.from-v.from)>.1||abs(u.to-v.to)>.1)continue;u.d=(u.d+v.d)/2;u.a=min(u.a,v.a);u.b=max(u.b,v.b);S.dodge.splice(j,1);j=i}}
 // Sideways step at d for somebody who takes up the strip from lo to hi (metres to the left of the way they face), and its slope.
 // Along the fence of the racecourse, which is to the right of the line, everybody steps toward the kerb.
 const step=[0,0],aside=(S,d,lo,hi,dir,p)=>{let a=0,b=0,sa=0,sb=0;for(const q of S.dodge){const e=d-q.d;if(e>4.6||e<-4.6||p<q.from||p>q.to||!q.q.g.on)continue;const c=dir>0?q.a:-q.b,f=dir>0?q.b:-q.a,k=exp(-e*e/2.9);if(S.fence?dir<0:c+f>lo+hi){const o=max(-.95,min(0,c-.56-hi))*k;if(o<a){a=o;sa=-2*e/2.9*o*dir}}else{const o=min(.95,max(0,f+.56-lo))*k;if(o>b){b=o;sb=-2*e/2.9*o*dir}}}step[0]=a+b;step[1]=sa+sb;return step[0]}
 // ---- how busy: by year, by hour, by weather
 const BUSY=table([[-1,.38],[.7,.44],[2,.54],[2.2,.16],[2.35,.16],[2.45,.62],[3,.74],[3.3,.88],[4,.98],[5,1],[7,1],[7.72,.92],[7.86,.72],[8,.86],[9,.9]])
 let key='',shown=0,scale=1
 const guests=group('asked')
 let rush=0,cue=false,wasP=0,shot // how much of the time axis passes in a second, evened out over the beat of the film; a new shot has it from its second picture
 function hurry(s){
  const dt=s.real||0,r=s.rate||0;if(s.film!==shot){shot=s.film;rush=0;cue=!!shot}else if(!dt||!r){if(s.p!==wasP)rush=0;else rush*=exp(-dt)}else{rush=cue?r:mix(r,rush,exp(-dt));cue=false}
  wasP=s.p;return min(.05,.7*rush)
 }
 function gather(s){
  if(stale)obstacles()
  const p=s.p,t=s.time||0,night=s.night||0,rain=s.state?.rain||0,gale=smooth(.4,.9,rain)*smooth(.7,1.3,s.state?.wind||0),sun=s.state?.sun,east=sun?.66*sun.z-.75*sun.x:0,held=s.film&&STEADY[s.film],hour=held?held[1]:mix(sun?mix(1,mix(.42,1,smooth(.02,.22,sun.y)),smooth(-.05,.05,east)):1,mix(.66,.2,smooth(0,.4,east)),night),busy=BUSY(p)[0]*hour*(1-.45*sat(rain))*(1-gale)*(s.people??1)*(opts.density??1)*mix(.55,1,sat(detail))
  // Early mornings are quieter than evenings, and after midnight hardly anybody is about.
  const curfew=(p>2.19&&p<2.38?1-smooth(.47,.53,night):1)*(1-smooth(.47,.53,gale)) // nobody is out of doors in a typhoon, or at night during the occupation
  const py=s.film==='gate'?0:p,slow=hurry(s) // the first shot passes 1922 in one look: whoever is there stays
  for(const q of still){
   if(!q.g.on||py<q.from-FADE||py>q.to+FADE)continue;const soft=max(FADE,min(slow,(q.to-q.from)*.35));let f=q.g.on*(q.out||q.g.out?curfew:1)*min(1,(py-q.from+FADE)/soft,(q.to+FADE-py)/soft)*q.k;if(q.night){const k=held?held[0]:sat((night-.4-.2*q.h)/.004);f*=q.night===1?k:1-k}
   if(f<=.01||s.film&&q.g===guests&&hypot(q.x-ex,q.y-ey,(q.zv??ez)+1.2-ez)<3.7)continue // the film keeps its lens clear
   const c=castOf(q.kind,p,q.h),a=ACT[rain>.3&&q.act==='stand'&&q.z===undefined?'umbrella':q.act]??0,A=move[a],T0=cast[c]
   if(q.path){const P=q.path;let u=q.start+(q.film?s.film===q.film&&s.cue!==undefined?s.cue:t-(CUE[q.film]||0):t);const lap=floor(u/P.time);u-=lap*P.time;const d=P.when(u,w),e=q.once?1:min(1,d/.7,(P.len-d)/.7);P.at(d,w);const o=q.ahead||0,go=q.beside+aside(q.S||q.with.S,d,q.beside-(q.side?.3:0),q.beside+(q.side?.3:0),1,p),h=w.h+step[1],x=w.x-sin(w.h)*go,y=w.y+cos(w.h)*go;put(c,a,x+cos(h)*o,y+sin(h)*o,w.z+w.s*o,h,lap*P.steps+w.c,o?0:1,w.st/T0.tall,w.s,0,q.h,f*e,q.seat>=0?q.seat/T0.tall:A.h,0,t+q.h*90)}
   else{if(q.z===undefined&&q.zp!==p){q.zp=p;q.zv=floorAt(q.x,q.y,p,q.road)}
    else if(q.z!==undefined&&q.zp!==p){q.zp=p;const z=ctx.level?.(q.x,q.y,p);const up=z===undefined||z===null?9:z-q.z;q.zv=inside(lotAt(p),q.x,q.y)?abs(up)<.16?z:q.z:up<.9&&up>-.4?z:q.z} // in the street some were asked for on the bare ground, below the paving
    const o=q.ahead||0;put(c,a,q.x+cos(q.yaw)*o,q.y+sin(q.yaw)*o,q.zv,q.yaw,q.phase,q.gait,1.19,0,0,q.h,f,q.seat>=0?q.seat/T0.tall:A.h,0,t+q.h*90)}
  }
  const shut=S=>!S.g.on||p<S.from||p>=S.to||S.shut&&p>S.shut[0]&&p<S.shut[1]
  for(const S of streams){const i=S.id;if(shut(S))continue;const dens=busy*S.share*S.g.on
   for(let j=0;j<S.m;j++){
    const h0=hash(j,i,S.seed);let d=(j+.5+(h0-.5)*.62)*S.gap+S.v*t;const lap=floor(d/S.path.len);d-=lap*S.path.len;const h=hash(j+lap*977,i,S.seed+5),f=h<dens?min(1,d/6,(S.path.len-d)/6):0;if(f<=0)continue
    d+=.28*sin(t*.23+h0*40);S.path.at(S.dir>0?d:S.path.len-d,w);const dx=w.x-ex,dy=w.y-ey;if(1.7*lens<.0024*sqrt(dx*dx+dy*dy))continue
    const h2=hash(j+lap*977,i,S.seed+9),h3=hash(j+lap*977,i,S.seed+11),who=fract((j+lap*S.m)*.618034+i*.381),yaw=w.h+(S.dir>0?0:PI),sl=w.s*S.dir,cy=cos(yaw),sy=sin(yaw),pair=h3<S.pairs,fe=f*settle(p,who),off=pair?-.27:(h2-.5)*2*S.spread
    let c=castOf('street',p,who);for(let o=1;o<5&&cast[c].slow<1&&S.v>1.12;o++)c=castOf('street',p,who,o*5);const T0=cast[c],kid=pair&&h3<S.pairs*.28,go=aside(S,S.dir>0?d:S.path.len-d,pair?off:off,pair?off+.56:off,S.dir,p),face=yaw+step[1],wet=rain>.2&&h2*7%1<.86,a=kid&&!wet?ACT.lead:wet?T0.rain:T0.walk,st=stride(S.v,T0.tall),dist=S.v*t+j*3.7+.28*sin(t*.23+h0*40)
    put(c,a,w.x-sy*(off+go),w.y+cy*(off+go),w.z,face,dist/st,1,st/T0.tall,sl,0,h2,fe,0,0,t+h2*77)
    if(pair){const c2=castOf(kid?'kid':'street',p,who,kid?0:17),T2=cast[c2],s2=stride(S.v,T2.tall),o2=off+go+(kid?.50:.58);put(c2,kid&&!wet?ACT.led:wet?T2.rain:kid?ACT.stand:h3*41%1<.5?ACT.stand:T2.walk,w.x-sy*o2-cy*.06,w.y+cy*o2-sy*.06,w.z,face,(dist+h3*2)/s2,1,s2/T2.tall,sl,0,h3,fe,0,h3*9%1<.6?-.45*max(0,sin(t*.31+h3*50)):0,t+h3*55)}
   }}
  const first=n;
  for(let i=0;i<trips.length;i++){const S=trips[i];if(shut(S))continue;const C=S.cycle,c0=floor(t/C),L=S.path.len,late=Math.ceil((L/1.15+S.stops.length*(S.signals?C:4))/C)
   for(let q=c0;q>=c0-late;q--)for(let k=0;k<S.n;k++){
    const h=hash(k+q*131,i,S.seed);if(h>busy*1.05)continue;const h2=hash(k+q*131,i,S.seed+3),slot=S.slot+k+S.n*((q%3+3)%3),v=1.2+.055*(slot*3%4)+.02*(i&3),row=.8*(slot>>2)+.2*h2;let T=(q+h2)*C,a=0,d=-1,g=1,rest=0;if(t<T)continue
    // from kerb to kerb: walk up, brake in the last second, wait, set off again; a green figure with time left lets them walk on
    const walked=u=>rest?(u<.8?v*u*u/1.6:v*(u-.4)):v*u
    for(let m=0;m<=S.stops.length;m++){
     if(m===S.stops.length){d=a+walked(t-T);if(rest)g=smooth(0,.6,t-T);break}
     const stop=S.stops[m]-row-(m||!S.signals?0:.35),come=T+(stop-a)/v+(rest?.4:0)+.5,free=S.signals?green(come):come+1.2+h*2.6;if(S.signals&&free<=come)continue
     if(t<come){const left=come-t;d=a+walked(t-T);if(rest)g=smooth(0,.6,t-T);if(left<1){d=stop-v*left*left*.5;g=min(g,smooth(0,.7,left))}break}
     const leave=free+(S.signals?.4+.4*(slot>>2)+h2*.35:0);if(t<leave){d=stop;g=0;break}
     a=stop;T=leave;rest=1}
    if(d<0||d>=L)continue
    S.path.at(d,w);const who=fract((q*S.n+k)*.618034+i*.29+.5),f=min(1,d/S.d0,(L-d)/S.d1)*settle(p,who),lat=((slot&3)-1.5)*(S.signals?.40:.42)
    // side by side across the carriageway, spread along the kerb while they wait; nearly in single file on the footways
    const wide=lat*mix(.32,1,smooth(S.stops[0]-8,S.stops[0]-1,d)*(1-smooth(S.b,S.b+9,d))),g0=S.path.g[floor(d/S.path.step)],g1=S.path.g[min(S.path.n,floor(d/S.path.step)+1)],a0=mix(g0,g1,d/S.path.step%1),ox=-sin(a0)*wide,oy=cos(a0)*wide,c=castOf('street',p,who),T0=cast[c],st=stride(v,T0.tall),wet=rain>.2
    const go=aside(S,d,wide,wide,1,p);put(c,wet?T0.rain:T0.walk,w.x+ox-sin(w.h)*go,w.y+oy+cos(w.h)*go,w.z,w.h+step[1]*g,d/st+k*.37,g,st/T0.tall,w.s,0,h2,f,0,0,t+h2*61)
   }}
  // Those who wait at the same kerb keep an arm's breadth between them
  for(let i=first;i<n;i++)for(let j=first;j<i;j++){const a=i*16,b=j*16,dx=V[a]-V[b],dy=V[a+1]-V[b+1],d=dx*dx+dy*dy;if(d>.21||d<1e-6)continue;const q=sqrt(d),k=max(0,1-V[a+5])*max(0,1-V[b+5])*(.46-q)/q/2;V[a]+=dx*k;V[a+1]+=dy*k;V[b]-=dx*k;V[b+1]-=dy*k}
  // race nights: the public enclosure along the rail before the stands
  const race=p>=3.25?smooth(.1,.5,night)*(s.race??1):0;races.value=p>=3.25?night*(s.race??1):0
  if(race>.02)for(let i=0;i<rail.length;i+=6){if(rail[i+5]>race)continue;const h=rail[i+4],a=ACT[RAILSIDE[floor(h*RAILSIDE.length)]];put(castOf('street',p,h),a,rail[i],rail[i+1],rail[i+2],rail[i+3],0,0,1.1,0,0,h,min(1,(race-rail[i+5])/.05),1.02,0,t+h*90)}
 }
 const N=[.27,.082,.026,.0105]
 function level(k,q){return k<=0?2:k>N[0]*q?0:k>N[1]*q?1:k>N[2]*q?2:k>N[3]*q?3:4}
 function update(s){
  const c=s.camera||engine.camera;ex=c.position.x;ey=-c.position.z;ez=c.position.y;lens=.5/Math.tan(c.fov*PI/360)
  const k=s.p+'/'+(s.time||0)+'/'+ex.toFixed(3)+','+ey.toFixed(3)+','+ez.toFixed(3)+'/'+c.fov+c.quaternion.x.toFixed(5)+c.quaternion.y.toFixed(5)+'/'+s.night+(s.race||0)+(s.state?.rain||0)+(s.state?.wind||0)+'/'+(s.state?.sun?s.state.sun.x.toFixed(2)+s.state.sun.y.toFixed(3):'')+(s.film||'')+(s.cue??'')+'/'+(s.people??1)+'/'+stamp;if(k===key)return;key=k
  cam.m.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);cam.f.setFromProjectionMatrix(cam.m);n=0;page=!s.film;gather(s)
  // spend the triangle budget where people are large in the picture
  const budget=(s.film?170000:90000)*mix(.45,1,sat(detail))*(opts.budget??1);let q=1/sqrt(max(.35,detail)),sum=0
  for(let pass=0;pass<9;pass++){sum=0;for(let i=0;i<n;i++){const l=level(V[i*16+14],q);sum+=l>2?(l>3?36:96):cast[I[i*3]].tris[l]+move[I[i*3+1]].tris[l]}if(sum<=budget)break;q*=1.17}
  for(const g of L5)g.n=0;LD.n=LE.n=0;let row=0;scale=q;[was,is]=[is,was];is.clear();if(!mover.fresh(mover.at))was.clear();half=half?0:MAX*3;mover.now()
  for(let i=0;i<n&&row<ROWS;i++){
   const o=i*16,t=cast[I[i*3]],a=move[I[i*3+1]],l=level(V[o+14],q),f=row*WIDE
   fig[f]=V[o];fig[f+1]=V[o+2];fig[f+2]=-V[o+1];fig[f+3]=V[o+3];fig[f+4]=a.mode;fig[f+5]=V[o+4]%64;fig[f+6]=V[o+13]%997;fig[f+7]=V[o+6]
   fig[f+8]=V[o+7];fig[f+9]=V[o+8];fig[f+10]=V[o+11];fig[f+11]=V[o+5];fig[f+12]=V[o+12]*(a.calm?.3:1);fig[f+13]=a.lean;fig[f+14]=a.nod;fig[f+15]=V[o+9]
   // How far they have walked since the last picture, if they were there
   const who=I[i*3]+V[o+9],b=was.get(who),k=half+i*3;let dx=0,dy=0,dz=0;if(b!==undefined){dx=V[o]-spot[b];dy=V[o+1]-spot[b+1];dz=V[o+2]-spot[b+2];if(dx*dx+dy*dy+dz*dz>.6)dx=dy=dz=0}
   fig[f+32]=dx;fig[f+33]=dz;fig[f+34]=-dy;is.set(who,k);spot[k]=V[o];spot[k+1]=V[o+1];spot[k+2]=V[o+2]
   for(let j=0;j<16;j++)fig[f+16+j]=t.d[j];fig[f+31]=(l===0?2:l===1?1:0)+min(.998,V[o+10])
   if(l<3){for(let h=0;h<2;h++){const P=(h?a:t).L[l];for(let j=0;j<P.length;j+=2){const G=L5[P[j]];if(G.n<G.max){G.a[G.n*2]=row;G.a[G.n*2+1]=P[j+1];G.n++}}}}
   else{const G=l===3?LD:LE;if(G.n<G.max){G.a[G.n*2]=row;G.a[G.n*2+1]=l===3?CD:(a.legs===2?SE:CE);G.n++}}
   row++
  }
  for(const G of all){const m=G.n>0;G.m.visible=m;G.geo.instanceCount=G.n;if(m){G.at.clearUpdateRanges();G.at.addUpdateRange(0,G.n*2);G.at.needsUpdate=true}}
  if(row)figT.needsUpdate=true;shown=row;api.tris=sum;api.count=row
 }
 const all=[...L5,LD,LE];let stamp=0
 // For the film: extras([{kind,pos,face,act,from,to}],name) puts people in place; asking again for the same name only shows them again.
 const made=new Map(),cast2=(l,name='extras '+made.size)=>{let h=made.get(name);if(!h){made.set(name,h=extras(l,name));stamp++}h.show(1);return h}
 const api={name:'people',tris,count:0,lights:[],anchors:{},update,extras:cast2,group,acts:NAMES,groups,refresh(){stamp++},stats:()=>({people:shown,candidates:n,tris:api.tris,patches:all.map(g=>g.m.name.slice(7)+' '+g.n).join(', '),lod:+scale.toFixed(2),vertices:shape.n,cast:cast.length}),debug:{cast,pool,move,still,streams,trips,shape,fig}}
 return api
}
