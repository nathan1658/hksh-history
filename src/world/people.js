// People of every period. Bodies, clothes, hats and tools are small patches kept in one texture; a skeleton in the
// vertex shader walks, sits, sweeps, hammers and talks with them as a pure function of time, so a street of 1922 and
// a race night of 2022 are the same few draw calls. Feet are solved from the ground up and never slide.
import {T,PI,U,sin,cos,abs,min,max,exp,pow,sqrt,floor,atan2,hypot,sat,mix,smooth,rng,breathe} from '../engine/util.js'
import {tone} from '../engine/kit.js'
import {LAYERS,ROOMS} from '../engine/surface.js'
import {WALKS,LANES,CYCLE,WIDENED,ROW,signal,offset} from './lanes.js'
import {garden,ground as lot,inside,lotAt,stageAt,LOT,GATE,OLDFRONT,STAIR22,WALK22,WELL32} from '../campus/site.js'
const {sign,round}=Math,TAU=PI*2,RAD=PI/180
const pw=(v,k)=>sign(v)*pow(abs(v),k)

// ---------------------------------------------------------------- shapes
// Patch sizes: columns round a part by rings along it. A figure is a list of patches.
const GRID={A:[20,18],B:[16,14],C:[10,12],D:[8,6],E:[6,3],F:[5,5],G:[4,3]},KEYS=Object.keys(GRID),TRIS=KEYS.map(k=>GRID[k][0]*GRID[k][1]*2)
// What carries a patch (the numbers are used in the shader).
const ON={trunk:0,neck:1,head:2,legL:3,legR:4,footL:5,footR:6,armL:7,armR:8,handL:9,handR:10,hangL:11,hangR:12,shaft:13,pole:14,basket:15,root:16,wheel:17,chest:18,both:19,skirt:20,crowd:21,lap:22}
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
     // Where cloth turns inward at a hem, a cuff or a brim, the outer side is lit by its own direction: mixed with the inner one it would darken all of the last ring.
     const uu=open?u:wrap(u),ao=(P[j*c+i][4]??1)-.02;let kk0=k0,kk1=k1;const in0=(f(uu,k0)[4]??1)<ao,in1=(f(uu,k1)[4]??1)<ao;if(in1&&!in0&&j)kk1=V[j];else if(in0&&!in1&&j<nv)kk0=V[j];const a=f(wrap(u+d),V[j]),b=f(wrap(u-d),V[j]),e=f(open?u:wrap(u),kk1),h=f(open?u:wrap(u),kk0)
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
 // more: rows of four numbers kept behind the shapes, from texel n*3 on
 texture(more){const w=1024,h=Math.ceil((this.n*3+more.length/4)/w),d=new Float32Array(w*h*4);d.set(this.v);d.set(more,this.n*12);const t=new T.DataTexture(d,w,h,T.RGBAFormat,T.FloatType);t.needsUpdate=true;this.v=null;return t}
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
const MAN=table([[.76,.02,.10,-.01,.06],[.80,.056,.140,-.008,.092],[.85,.098,.166,-.008,.112],[.90,.104,.170,-.006,.116],[.96,.100,.163,-.003,.105],[1.03,.098,.153,0,.094],[1.10,.102,.155,.002,.090],[1.17,.108,.163,.002,.095],[1.24,.112,.172,0,.104],[1.30,.106,.178,-.003,.110],[1.345,.095,.178,-.006,.108],[1.378,.080,.166,-.009,.101],[1.402,.069,.136,-.011,.091],[1.422,.060,.100,-.012,.080],[1.445,.054,.068,-.012,.066],[1.48,.050,.056,-.010,.058]])
// The same man in a jacket: padding takes the shoulders out and up to a corner.
const PADDED=table([[.76,.02,.10,-.01,.06],[.80,.056,.140,-.008,.092],[.85,.098,.166,-.008,.112],[.90,.104,.170,-.006,.116],[.96,.100,.163,-.003,.105],[1.03,.098,.153,0,.094],[1.10,.102,.155,.002,.090],[1.17,.108,.163,.002,.095],[1.24,.112,.172,0,.104],[1.30,.106,.180,-.003,.110],[1.345,.096,.185,-.006,.109],[1.378,.083,.181,-.009,.102],[1.396,.074,.164,-.010,.094],[1.413,.064,.127,-.011,.086],[1.430,.057,.091,-.012,.075],[1.447,.054,.066,-.012,.066],[1.48,.050,.056,-.010,.058]])
const WOMAN=table([[.76,.02,.10,-.01,.06],[.80,.054,.143,-.012,.096],[.85,.094,.170,-.012,.118],[.90,.098,.172,-.010,.120],[.96,.094,.160,-.006,.107],[1.02,.088,.140,-.002,.092],[1.08,.086,.129,0,.082],[1.14,.094,.134,.002,.084],[1.195,.112,.143,.003,.090],[1.235,.119,.149,.002,.094],[1.28,.108,.152,0,.098],[1.325,.085,.155,-.004,.098],[1.365,.069,.146,-.008,.091],[1.389,.059,.120,-.010,.082],[1.411,.051,.084,-.011,.070],[1.437,.046,.057,-.011,.057],[1.47,.043,.048,-.010,.050]])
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
const bodice=(B,ease=.01,drape=.2,n=2.3,top=1.447,tuck=[.040,.034,.022,.010])=>[.93,.965,1,1.035,1.07,1.11,1.15,1.195,1.24,1.285,1.33,1.365,1.395,1.42].map((z,i)=>{const r=body(B,z,ease*(z>1.3?.8:1),drape,1.25,1,n),d=tuck[i]||0;r[1]-=d;r[2]-=d;r[4]-=d;return r}).concat([body(B,top,-.006,0,1,.7)])
const TR={B:seq(14),C:[0,2,3,4,5,6,8,9,10,11,12,13,14],D:[1,4,6,8.5,10.6,12.3,14],E:[3,7.2,10.6,14]},TL={...TR,E:[5,7.6,10.6,14]},TW={B:seq(14),C:[0,1,3,4,5,6,7,8,9,10,11,12.5,14],D:[0,3,5.5,8,10.4,12.3,14],E:[0,5,10.4,14]}
// ---- limbs, measured down from the shoulder or hip
const cap=(r,q=r,h=1)=>[ring(r*.90*h,.0005),ring(r*.66*h,r*.70,q*.70),ring(.004,r,q)]
const sleeve=(a,b,c,d,w,wide=0)=>[...cap(a,a*.94,.56),ring(-.06,a*.98),ring(-.14,b),ring(-.215,b*.97),ring(-.27,c),ring(-.31,c*.97),ring(-.375,d),ring(-.445,mix(d,w,.55)),ring(-.505,w*(wide?1.04:.96)),ring(-.532,w*1.04),ring(-.517,wide?w*.8:.021,wide?w*.8:.017,0,wide?w*.8:.021,0,1,2,.25)]
const short=(a,b,z,out=1)=>[...cap(a,a*.94,.56),ring(-.05,a),ring(z+.055,b),ring(z,b*out),ring(z+.012,.0425,.0425,0,.0425,0,0,2,.5),ring(min(z-.03,-.27),.041,.040,0,.041,0,0),ring(min(z-.05,-.315),.0405,.0395,0,.0405,0,0),ring(-.365,.0405,.0385,0,.0405,0,0),ring(-.44,.0335,.031,0,.0335,0,0),ring(-.51,.0275,.0235,0,.0275,0,0),ring(-.545,.026,.021,0,.026,0,0)]
// An arm without a sleeve: shoulder muscle, upper arm, elbow, forearm, wrist.
const naked=[...cap(.053,.050,.60),ring(-.05,.0515,.049,0,.052),ring(-.10,.0475,.0465,.001,.048),ring(-.16,.0435,.0425,.002,.0435),ring(-.215,.0410,.0405,.001,.0405),ring(-.27,.0400,.0385,0,.0405),ring(-.31,.0405,.0390,.001,.0400),ring(-.365,.0405,.0385,.002,.0390),ring(-.44,.0335,.031,.001,.0335),ring(-.51,.0275,.0235),ring(-.545,.026,.021)].map(r=>{r[6]=0;return r})
const AR={C:seq(12),D:[0,2,4,6.5,8.5,11,12],F:[.6,4,6,7.4,9.6,11],G:[1.4,5.4,7.4,11]},SHORTA={F:[1.3,3.5,5,7,9.6,12]} // G ends in a hand
const farArm=R=>{const f=tube(R);return (u,k)=>{const p=f(u,k);if(k>=11){p[2]=-.665;p[0]*=.6;p[1]*=.6;p[3]=0}return p}}
const trouser=(a,b,c,d,h=-.80)=>[...cap(a*.95,a*.90).map((q,i)=>{q[4]+=[0,.012,.020][i];return q}),ring(-.10,a*.96,a*.86,-.002,a+.004),ring(-.20,mix(a,b,.45),mix(a,b,.45)*.94),ring(-.30,mix(a,b,.8),mix(a,b,.8)*.95),ring(-.385,b,b*.95),ring(-.455,b*.98,b*.94),ring(mix(-.455,h,.3),mix(b,c,.6),mix(b,c,.6)*.95,-.004),ring(mix(-.455,h,.62),c,c*.95,-.004),ring(h+.05,mix(c,d,.7),mix(c,d,.7)*.95),ring(h,d,d*.95),ring(h+.012,min(d*.8,.042),min(d*.75,.038),0,min(d*.8,.042),0,1,2,.25)]
// Trousers that end above the ankle, with the shin below them.
// The shin runs down into the foot: longer in front, where it goes over into the instep, so that no ring shows at the ankle.
const ANKLE=ring(-.835,.042,.0305,-.002,.036,.008,0)
const cropped=(a,b,c,z)=>{const S=table([[-.80,.031,.030,0,.036],[-.74,.032,.032,-.002,.037],[-.63,.040,.044,-.006,.053],[-.54,.046,.050,-.008,.062],[-.455,.050,.049,-.004,.056]]),shin=(q,m=0,ao=1)=>{const v=S(q);return ring(q,v[0],v[1],v[2],v[3],0,m,2,ao)}
 return [...cap(a*.95,a*.90),ring(-.10,a*.96,a*.86),ring(-.25,mix(a,b,.6),mix(a,b,.6)*.94),ring(-.385,b,b*.95),ring(-.47,mix(b,c,.4),mix(b,c,.4)*.95),ring(mix(-.47,z,.55),mix(b,c,.8),mix(b,c,.8)*.95),ring(z,c,c*.95),shin(z+.012,1,.3),shin(mix(z,-.80,.3),0,.75),shin(mix(z,-.80,.65)),ANKLE]}
const shorts=(a,b,z)=>[...cap(a*.95,a*.9),ring(-.10,a,a*.92),ring(z+.09,mix(a,b,.6),mix(a,b,.6)*.95),ring(z,b,b*.96),ring(z+.015,.066,.063,0,.066,0,0,2,.45),ring(min(z-.02,-.40),.056,.053,.002,.054,0,0),ring(-.455,.050,.049,-.004,.056,0,0),ring(-.54,.046,.050,-.008,.062,0,0),ring(-.63,.040,.044,-.006,.052,0,0),ring(-.74,.032,.032,-.002,.036,0,0),ANKLE]
const bare=[...cap(.082,.078),ring(-.10,.083,.078),ring(-.20,.075,.070),ring(-.30,.064,.061),ring(-.385,.056,.053,.002),ring(-.455,.050,.049,-.004,.056),ring(-.53,.046,.050,-.008,.062),ring(-.62,.041,.045,-.006,.054),ring(-.70,.034,.036,-.004,.042),ring(-.765,.031,.030,0,.035),ANKLE].map(r=>{r[6]=0;return r})
const LR={C:seq(12),D:[1,3,5,6.6,8.6,11,12],F:[1.2,4,6,7.6,9.4,11],G:[1,6.2,11,12]} // G ends in a foot
// Where the shin shows, the coarser forms keep the hem and reach the foot as well.
const CROPR={D:[1,3.5,6,8,9,11,12],F:[1.2,4,6.6,8,9,12]},SHORTR={D:[1,3,5,6,7.6,9.6,12],F:[1.2,3.5,5,7,9.4,12]},BARER={F:[1.2,4,6,7.6,9.4,12]}
const farLeg=R=>{const f=tube(R);return (u,k)=>{const p=f(u,k);if(k>=12){p[0]=.115+p[0]*.4;p[1]*=.8;p[2]=-.868+(p[0]-.115)*-.3;p[3]=-1}else if(k>=11&&p[2]>-.7)p[2]=-.82;return p}}
// Hand: palm, then fingers curling inward. Local z runs down the forearm, thumb forward, palm toward the body.
const hand=(curl,k0=.075)=>{const w=table([[0,.027,.019],[.03,.031,.0185],[.075,.041,.0155],[.11,.0385,.0115],[.145,.033,.0095],[.17,.024,.008],[.184,.003,.002]]),L=[[0,0,0]],n=40
 for(let i=1;i<=n;i++){const s=i/n*.184,a=curl*sat((s-k0)/(.184-k0)),p=L[i-1];L.push([p[0]-sin(a)*.184/n,p[1]-cos(a)*.184/n,a])}
 return (u,s)=>{const [hx,hy]=w(s),i=min(n-1,floor(s/.184*n)),t=s/.184*n-i,a=L[i],b=L[i+1],th=TAU*u,c=cos(th),q=sin(th),g=mix(a[2],b[2],t),y=pw(q,.8)*hy;return [pw(c,.85)*hx,mix(a[0],b[0],t)+y*cos(g),mix(a[1],b[1],t)-y*sin(g),1,1]}}
// Shoes: rows from heel to toe, most of them round the toe; both ends run together to a point, so that nobody looks into them.
const shoe=(T,w=1)=>{const f=table(T);return (u,x)=>{const [hw,t]=f(x),th=TAU*u+PI/8,c=cos(th),s=sin(th);return [x,hw*w*pw(s,.75),mix(-.067,c>0?mix(-.058,t,pow(c,.85)):mix(-.058,-.079,pow(-c,.45)),sat(hw/.014)),1,1]}}
const SH=[-.064,-.046,.008,.080,.148,.181,.1955]
const LEATHER=[[-.064,.004,-.05],[-.05,.026,-.012],[0,.034,.02],[.05,.037,-.008],[.105,.0465,-.036],[.155,.043,-.047],[.182,.030,-.054],[.196,.002,-.064]],PUMP=[[-.064,.004,-.05],[-.05,.024,-.018],[0,.028,.016],[.05,.032,-.026],[.105,.041,-.045],[.155,.035,-.053],[.182,.020,-.058],[.196,.002,-.066]],BAREFOOT=[[-.062,.004,-.05],[-.048,.026,-.014],[0,.030,.018],[.05,.034,-.021],[.105,.043,-.043],[.152,.043,-.053],[.182,.034,-.059],[.196,.003,-.067]]
const SNEAK=[[-.07,.004,-.05],[-.055,.031,-.004],[0,.039,.026],[.05,.043,0],[.105,.051,-.028],[.155,.049,-.037],[.184,.037,-.045],[.198,.003,-.062]],BOOT=[[-.066,.004,-.04],[-.052,.034,.03],[0,.044,.05],[.05,.044,.01],[.105,.052,-.024],[.155,.049,-.033],[.184,.037,-.041],[.198,.003,-.060]]
// ---- head. Height counts from the underside of the chin; the crown is at .232.
const CHIN=1.468,HEAD=table([[-.07,.024,.058,-.066,2],[-.046,.0385,.0555,-.0655,2],[-.028,.0472,.0535,-.0645,2],[-.012,.054,.051,-.065,1.9],[0,.071,.0485,-.066,1.52],[.016,.0835,.0505,-.067,1.50],[.032,.0815,.0550,-.069,1.66],[.048,.085,.0594,-.073,1.86],[.063,.0825,.0632,-.079,2.06],[.085,.080,.0665,-.088,2.3],[.105,.080,.069,-.095,2.4],[.120,.0795,.0705,-.0985,2.4],[.137,.0885,.072,-.1005,2.35],[.16,.0885,.074,-.0995,2.3],[.182,.0765,.0735,-.093,2.2],[.203,.0535,.065,-.0745,2.1],[.219,.0325,.0475,-.054,2],[.228,.012,.028,-.036,2],[.232,-.012,.0005,-.0125,2]])
const G=(x,s)=>exp(-x*x/(s*s)*.5),NOSE=table([[.060,0,.013],[.066,.0095,.0125],[.073,.0185,.0122],[.081,.0185,.0110],[.090,.0145,.0095],[.102,.0095,.0085],[.113,.0050,.0080],[.124,.0015,.0080],[.135,0,.008]])
const face=(th,z,relief=1)=>{
 const [xf,w,xb,n]=HEAD(z),c=cos(th),s=sin(th),cx=mix(0,-.012,smooth(.17,.232,z));let x=c>0?cx+(xf-cx)*pow(c,2/n):cx-(cx-xb)*pow(-c,.95),y=w*pw(s,c>0?2/n:.98)
 if(c>0)y*=1-.06*smooth(.060,.016,z)*smooth(-.022,.004,z)*c // from the angle of the jaw to the chin
 if(relief&&c>.2&&z>-.01&&z<.17){const a=abs(y),fr=smooth(.25,.6,c)*relief,[h,sg]=NOSE(z)
  x+=fr*(h*G(y,sg)-.0085*G(a-.031,.0145)*G(z-.1185,.010)+.0040*G(y,.0095)*G(z-.119,.011)+.0022*G(z-.137,.007)*G(a-.022,.02)+.0035*G(a-.044,.016)*G(z-.095,.014)+.0052*G(y,.015)*(G(z-.0515,.0042)+.9*G(z-.0405,.0046))-.0022*G(y,.02)*G(z-.030,.005)+.0034*G(y,.016)*G(z-.013,.010)-.0012*G(a-.030,.010)*G(z-.052,.02))}
 return [x,y,z]
}
const skull=(th,z)=>{const q=max(-.3,(z-.115)/.1172),h=sqrt(max(0,1-q*q));return [cos(th)*h,sin(th)*h,q]}
const headAt=(th,z,out)=>{const p=face(th,z,0),n=skull(th,z);return [p[0]+n[0]*out,p[1]+n[1]*out,CHIN+p[2]+n[2]*out]}
// A shirt collar: a band round the neck folded over, with two points in front. low opens it at the throat.
const COLLAR={gap:4,at:24,point:.054,low:0,fall:.040,out:.024},spread=A=>u=>{const t=abs(u-.5)*2*(A.length-1),i=min(A.length-2,floor(t+1e-6));return .5+sign(u-.5)*mix(A[i],A[i+1],t-i)/360}
// A point e metres off the neck at height z; fem: the slimmer neck of a woman
const offNeck=(c,s,z,e,fem)=>{const [xf,w,xb]=HEAD(min(-.010,z-CHIN)),x=c>0?max(xf,.046):-xb;return [c*(x+e),s*(w*(fem?.885:1)+e)]}
const collar=(B,dy,ease,o)=>{const {gap,at,point,low,fall,out}={...COLLAR,...o},fem=B===WOMAN;return (u,v)=>{
 const th=TAU*u+PI,c=cos(th),s=sin(th),a=atan2(abs(s),c)/RAD,zf=mix(1.445,1.479,smooth(0,120,a))+dy-low*(1-smooth(0,75,a))
 // the collar of the coat: it stands behind the shirt collar and runs down into the lapels
 if(v>6){const t=(v-6.5)/5.5,top=mix(1.386,zf-.011,smooth(20,96,a)),drop=mix(.030,.040,smooth(40,120,a)),q=t<.17?0:t<.5?1:2,z=q===0?top-.012*(1-t/.17):q===1?top+.0025*sin((t-.17)/.33*PI):top-drop*(t-.5)/.5,o=q===0?.0075:q===1?.0085+.007*(t-.17)/.33:.0155+.022*pow((t-.5)/.5,.8)*smooth(20,80,a)
  let x=-.012+c*((c>0?.056:.066)+o),y=s*(.0595+o);if(c>0){const g=body(B,z,ease+.004),e=abs(y)/g[2];if(e<1)x=max(x,g[3]+g[1]*pow(1-pow(e,g[7]),1/g[7])+(a<24?-.02:.002))}return [x,y,z,1,q===0?.80:q===2&&t>.9?.85:1]}
 const t=sat((v-2)/4),wide=low*.45*(1-smooth(0,75,a))
 const L=a<at?mix(.002,point,sat((a-gap)/(at-gap))):mix(point,fall,smooth(at,75,a)),z=v<1?zf-.030+.028*v:v<2?zf-.002+.0025*sin((v-1)*PI/2):zf+.0005-L*t,o=v<1?.0028:v<2?mix(.0028,.0050,v-1):.0050+.0026*min(1,t*5)+out*t*smooth(10,90,a)
 let [x,y]=offNeck(c,s,z,o+wide,fem)
 if(v>2&&c>0){const g=body(B,z,ease),q=abs(y)/g[2];if(q<1)x=max(x,g[3]+g[1]*pow(1-pow(q,g[7]),1/g[7])+.004)}
 return [x,y,z,1,v<1?.4:v>5?.8:1]}}
// Columns crowd together at the face, where the features are.
const FACE=k=>u=>u+k*sin(TAU*u)/TAU
// Hair is a second skin over the skull that dives below it outside the hairline.
// line(|angle| in degrees) = lower edge above the chin; thick(angle, height) in metres.
const hair=(line,thick,low=-.02,wave=0,comb=0,top=9)=>(u,k)=>{ // top: above it the head is bald
 const th=TAU*u+PI,z=mix(low,.232,k),a=th>PI?abs(th-TAU):abs(th),d=a/RAD,l=line(d),on=smooth(l-.007,l+.010,z)*(top<9?smooth(top+.010,top-.012,z):1),t=on*(thick(d,z)+comb*sin(th+PI)*sin(d*RAD)*smooth(.13,.19,z)*(1-smooth(.196,.226,z)))-(1-on)*.010
 const p=headAt(th,max(z,.045),0),q=headAt(th,z,t),b=z<.045&&d>75?mix(0,1,smooth(75,110,d)):0
 const w=wave?1+wave*(sin(d*.16+z*50)+sin(z*118+d*.05))*on:1
 return [mix(q[0],p[0]-on*thick(d,z),b)*1,mix(q[1],p[1]+sin(th)*on*thick(d,z),b)*w,q[2],on,1]
}
const HK=[0,.06,.13,.21,.30,.39,.48,.57,.66,.745,.82,.885,.94,.982,1],HR={B:HK,D:[0,.18,.38,.56,.76,.92,1],E:[0,.42,.80,1]}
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
const R3=[0,1,2,3],R6=seq(6),K6={D:R6,E:[0,1.6,4,6]} // six steps, and what is left of them far away
// ---- every patch, cut at the grids it is needed in
// Close to the camera the hand is a palm with four fingers of their own, index to little finger, bent as far as the simple hand bends.
const finger=(curl,k0,i)=>{const x0=[.0285,.0098,-.0090,-.0268][i],l=[.080,.089,.082,.064][i],n=30,a0=curl*sat((.084-k0)/(.184-k0)),c1=curl*(1+.05*i)+.05*(i===3),L=[];let y=0,z=0;
 for(let s=0;s<.084;s+=.002){const a=curl*sat((s-k0)/(.184-k0));y-=sin(a)*.002;z-=cos(a)*.002}for(let j=0;j<=n;j++){const a=a0+(c1-a0)*min(1,j/n*1.12);L.push([y,z,a]);y-=sin(a)*l/n;z-=cos(a)*l/n}
 return (u,k)=>{const t=k/3,f=min(n-.001,t*n),j=floor(f),A=L[j],B=L[j+1],q=f-j,a=mix(A[2],B[2],q),th=TAU*u,r=t>.92?mix(.0066,.0030,(t-.92)/.08):mix(.0092,.0068,t),s=sin(th)*r;return [x0*(1+(curl<.5?.10:-.06)*t)+cos(th)*r*.95,mix(A[0],B[0],q)+s*cos(a),mix(A[1],B[1],q)-s*sin(a),1,mix(.72,1,sat(t*3))]}}
function shapes(){
 const s=new Shapes(),head=(u,z)=>{const p=face(TAU*u+PI,z);p[2]+=CHIN;return p.concat(1,z<0?mix(.88,.80,sat((z+.05)/.05)):1)},on=p=>smooth(1.428,1.476,p[2])
 s.add('head',ON.neck,AS.face,{A:[-.055,-.030,-.010,.003,.015,.028,.040,.052,.063,.074,.087,.101,.115,.128,.146,.170,.198,.220,.232],C:[-.055,-.015,.006,.028,.046,.062,.077,.098,.119,.142,.178,.214,.232],D:[-.055,.002,.040,.085,.140,.205,.232],E:[-.05,.030,.140,.232]},head,{warp:FACE(.55),weight:on})
 s.pair('ear','head',AS.face,{D:R6},(u,k)=>{const a=k/6*PI,b=TAU*u,x=sin(a)*cos(b),z=cos(a),y=sin(a)*sin(b);return [-.006+x*.0165*(1+.25*z)+z*.004,.0728+y*.0050+max(0,-x)*.013,CHIN+.092+z*.031,1,.9]},{})
 // trunks
 const both=(n,R,rows)=>s.add(n,ON.trunk,AS.trunk,rows,tube(R),{weight:p=>smooth(.97,1.19,p[2])})
 for(const [q,B] of [['M',MAN],['W',WOMAN]]){
  both('shirt'+q,tucked(B),TR);both('tee'+q,loose(B,.845,.016,.75,.004),TL);both('tunic'+q,loose(B,.775,.024,.95,.012,2.5),TL);both('jacket'+q,loose(B,.80,.026,q==='M'?.6:.35,.012,2.6),TL)
  both('gown'+q,bodice(B,q==='M'?.026:.022,.95,2.45),TW);both('dress'+q,bodice(B,.009,q==='M'?.6:.12),TW)
 }
 both('blouseW',bodice(WOMAN,.015,.35,2.3,1.447,[.050,.047,.042,.034,.014]),TW);both('suit',loose(PADDED,.765,.027,.55,.010,2.7),TL);both('coat',bodice(PADDED,.028,.7,2.6),TW);both('work',loose(MAN,.80,.022,.95,.016),TL)
 // sleeves: long narrow, shirt, suit, wide, short, flared short, rolled, none
 const arm=(n,R,own)=>{const f=tube(R),g=farArm(R);s.pair(n,'arm',AS.arm,{C:AR.C,D:AR.D,F:AR.F,...own},f);s.pair(n+'.','arm',AS.arm,{G:AR.G},g)}
 arm('shirtA',sleeve(.058,.054,.050,.046,.036));arm('suitA',sleeve(.064,.061,.058,.053,.045));arm('linenA',sleeve(.0635,.0575,.0525,.0485,.0435));arm('gownA',sleeve(.063,.062,.062,.064,.067,1));arm('workA',sleeve(.061,.058,.056,.057,.059,1));arm('aoA',sleeve(.058,.060,.069,.082,.092,1));arm('slimA',sleeve(.054,.048,.043,.0415,.031))
 arm('teeA',short(.058,.060,-.175,1.04),SHORTA);arm('capA',short(.054,.056,-.10,1.06),SHORTA);arm('flareA',short(.058,.070,-.215,1.12),SHORTA);arm('rollA',short(.057,.054,-.335,1.05),SHORTA);arm('bareA',naked,{F:[1.3,4,6,7.4,9.6,12]})
 // legs
 const leg=(n,R,own)=>{const f=tube(R),g=farLeg(R);s.pair(n,'leg',AS.leg,{C:LR.C,D:LR.D,F:LR.F,...own},f);s.pair(n+'.','leg',AS.leg,{G:LR.G},g)}
 leg('straightP',trouser(.094,.076,.069,.074));leg('slimP',trouser(.090,.061,.051,.044,-.785));leg('wideP',trouser(.098,.085,.080,.086));leg('sockP',cropped(.093,.079,.070,-.750),{D:[1,3.5,6,8,9,11,12],F:[1.2,4,6.6,8,9,12]});leg('flareP',trouser(.090,.066,.078,.118));leg('samP',cropped(.098,.095,.098,-.73),CROPR);leg('cropP',cropped(.098,.092,.090,-.60),CROPR)
 leg('shortP',shorts(.096,.088,-.37),SHORTR);leg('longShortP',shorts(.098,.092,-.445),SHORTR);leg('miniP',shorts(.092,.080,-.20),SHORTR);leg('bareP',bare,BARER)
 // skirts carry numbers instead of points: see skirt() in the shader
 // A skirt keeps numbers instead of points, because the legs decide where it is: angle, share of the length, hem | hem radii, slack over the leg, top | waist radii, gap
 const skirt=(n,top,hem,wx,wy,hx,hy,leg,gap=0)=>{
  s.add(n,ON.skirt,AS.skirt,{A:seq(18).map(i=>i/18),B:seq(14).map(i=>i/14),D:sixth,E:[0,.36,.72,1]},(u,a)=>{const t=TAU*u+PI,r=mix(wx,hx,a);return [cos(t)*r,sin(t)*mix(wy,hy,a),mix(top,hem,a),1,1]})
  for(const g of ['A','B','D','E'])for(let i=0,o=s.at[n][g]*12;i<(GRID[g][0]+1)*(GRID[g][1]+1);i++,o+=12){const a=s.v[o+8],u=s.v[o+9];s.v.splice(o,3,gap?mix(gap,TAU-gap,u):TAU*u+PI,a,hem);s.v.splice(o+4,8,hx,hy,leg,top,wx,wy,1,gap)}
 }
 skirt('nurse20S',1.075,.42,.099,.140,.172,.215,.075);skirt('nurse30S',1.075,.34,.099,.139,.152,.194,.075);skirt('nurse50S',1.075,.45,.100,.136,.160,.202,.072);skirt('nurse00S',1.075,.48,.100,.136,.138,.180,.070)
 skirt('gownS',1.075,.13,.131,.187,.150,.196,.092);skirt('qipaoLongS',1.07,.24,.098,.134,.100,.132,.064);skirt('qipaoS',1.07,.46,.098,.134,.104,.140,.064);skirt('longS',1.07,.27,.098,.140,.172,.212,.075);skirt('midS',1.07,.41,.098,.139,.158,.198,.070);skirt('flareS',1.07,.47,.100,.136,.205,.250,.070);skirt('kneeS',1.06,.52,.100,.137,.118,.158,.070);skirt('miniS',1.05,.64,.102,.140,.140,.180,.075)
 skirt('coatS',1.075,.52,.132,.185,.165,.215,.090,.13);skirt('theatreS',1.075,.40,.129,.180,.152,.204,.092);skirt('apronS',1.03,.40,.120,.150,.150,.18,.085)
 // hands, feet
 const H={D:[0,.045,.085,.115,.145,.17,.184],E:[0,.07,.13,.184]},T0=(u,k)=>{const p=tube([ring(-.035,.012,.010),ring(-.062,.0125,.0105),ring(-.092,.0105,.009),ring(-.114,.003,.003)])(u,k),z=p[2]+.035;return [p[0]+.026-z*.42,p[1]-.004+z*.10,p[2],1,1]}
 s.pair('hand','hand',AS.hand,H,hand(.85));s.pair('grip','hand',AS.hand,H,hand(3.7,.070));s.pair('flatHand','hand',AS.hand,H,hand(.15));s.pair('thumb','hand',AS.hand,{E:R3,G:R3},T0)
 s.pair('palm','hand',AS.hand,{E:[0,.045,.078,.094]},hand(.0));for(const [n,c,k] of [['hand',.85,.075],['grip',3.7,.070],['flatHand',.15,.075]])for(let i=0;i<4;i++)s.pair(n+i,'hand',AS.hand,{G:[0,1.25,2.15,3]},finger(c,k,i))
 const F={D:SH,E:[-.064,.015,.152,.1955]};s.pair('leather','foot',AS.shoe,F,shoe(LEATHER));s.pair('pump','foot',AS.shoe,F,shoe(PUMP,.92));s.pair('sneaker','foot',AS.shoe,F,shoe(SNEAK));s.pair('boot','foot',AS.shoe,F,shoe(BOOT));s.pair('foot','foot',AS.shoe,F,shoe(BAREFOOT))
 // hair: hairline above the chin by angle from the face, thickness by angle and height
 const add=(n,fn)=>s.add(n,ON.head,AS.hair,HR,fn,{warp:FACE(.35)}),top=(a,b,c)=>(d,z)=>mix(mix(a,b,smooth(60,130,d)),c,smooth(.15,.21,z))
 add('short',hair(knots([0,.186],[16,.186],[30,.177],[42,.160],[54,.138],[66,.116],[76,.098],[88,.118],[108,.122],[128,.062],[180,.040]),(d,z)=>mix(.0035,mix(.020,.016,smooth(40,120,d)),smooth(.10,.195,z)),.02,.02,.0065))
 add('slick',hair(knots([0,.192],[16,.192],[30,.184],[42,.166],[53,.143],[64,.120],[76,.100],[88,.120],[108,.124],[128,.066],[180,.044]),(d,z)=>mix(.0022,.0125,smooth(.176,.214,z))+.0045*smooth(80,150,d)*smooth(.09,.17,z)*(1-smooth(.19,.225,z)),.02,0,.0045))
 add('crop',hair(knots([0,.190],[16,.190],[30,.182],[43,.166],[55,.146],[66,.128],[76,.112],[88,.124],[108,.125],[128,.070],[180,.050]),top(.004,.006,.007),.03))
 add('shag',hair(knots([0,.166],[28,.168],[48,.150],[62,.108],[76,.062],[95,.050],[128,.020],[180,.000]),top(.016,.022,.026),-.02,.03,.006))
 add('thin',hair(knots([0,.206],[28,.210],[50,.190],[66,.140],[76,.108],[88,.122],[108,.124],[128,.066],[180,.046]),top(.005,.010,.004),.03))
 add('fringe',hair(knots([0,.230],[44,.230],[58,.172],[70,.122],[80,.106],[92,.120],[108,.122],[128,.064],[180,.044]),(d,z)=>.0065,.03,.04,0,.186))
 add('back',hair(knots([0,.180],[28,.176],[50,.158],[64,.128],[78,.112],[92,.112],[120,.062],[180,.050]),top(.007,.011,.012),.03))
 add('bobbed',hair(knots([0,.146],[30,.146],[46,.138],[56,.100],[64,.052],[80,.020],[180,.012]),top(.017,.022,.022),-.004))
 add('modernBob',hair(knots([0,.176],[14,.186],[34,.160],[52,.110],[66,.040],[80,-.012],[180,-.020]),top(.014,.021,.020),-.045))
 add('waved',hair(knots([0,.180],[28,.176],[48,.150],[62,.108],[74,.058],[90,.028],[180,.006]),top(.024,.030,.024),-.02,.05))
 add('long',hair(knots([0,.178],[12,.190],[32,.166],[52,.110],[68,.020],[84,-.10],[180,-.17]),top(.013,.022,.018),-.19))
 s.add('bun',ON.head,AS.hair,K6,moved((u,k)=>ball(.034,.040,.034)(u,k/6),-.116,0,CHIN+.095)).add('highBun',ON.head,AS.hair,K6,moved((u,k)=>ball(.032,.034,.030)(u,k/6),-.082,0,CHIN+.218))
 s.add('tail',ON.head,AS.hair,K6,(u,k)=>{const t=k/6,b=TAU*u,r=.024*pow(sin(PI*(.08+t*.84)),.7);return [-.108-.045*sin(min(1,t*1.4)*2.2)+cos(b)*r*.8,sin(b)*r,CHIN+.150-t*.215,1,1]})
 s.add('plait',ON.chest,AS.hair,K6,(u,k)=>{const t=k/6,b=TAU*u,r=.019*(1-.45*t)+.0005;return [-.098-.036*sin(t*2.2)+cos(b)*r,sin(b)*r*1.1,1.53-t*.50,1,1]})
 // hats, caps, veil, mask, spectacles
 for(const h in HATS)s.add(h,ON.head,AS.hat,HA,tube(HATS[h].map(r=>[...r])))
 s.add('veil',ON.head,AS.veil,{B:seq(14).map(i=>i/14),C:third,D:sixth,E:[0,.34,.68,1]},sheet([[0,.107,0,.158],[.2,.092,.054,.150],[.38,.046,.090,.110],[.56,.022,.099,.055],[.72,.026,.104,.0],[.86,.030,.114,-.05],[1,.026,.126,-.098]],[[0,-.066,0,.266],[.2,-.064,.080,.256],[.38,-.058,.142,.204],[.56,-.052,.200,.124],[.72,-.050,.244,.042],[.86,-.052,.256,-.024],[1,-.045,.186,-.112]],[[0,-.158,0,.02],[.2,-.156,.048,.01],[.38,-.150,.088,-.01],[.56,-.140,.125,-.035],[.72,-.130,.160,-.06],[.86,-.115,.175,-.085],[1,-.09,.160,-.112]],.35),{open:true})
 s.add('foldedCap',ON.head,AS.veil,{B:seq(14).map(i=>i/14),C:third,D:sixth,E:[0,.34,.68,1]},sheet([[0,.042,0,.243],[.3,.034,.040,.236],[.6,.012,.074,.208],[.85,-.010,.090,.166],[1,-.024,.093,.140]],[[0,-.052,0,.300],[.3,-.056,.050,.292],[.6,-.066,.092,.262],[.85,-.074,.112,.206],[1,-.078,.112,.160]],[[0,-.100,0,.190],[.3,-.102,.034,.186],[.6,-.100,.064,.172],[.85,-.092,.086,.148],[1,-.082,.100,.128]],.8),{open:true})
 s.add('scarfCap',ON.head,AS.veil,{B:seq(14).map(i=>i/14),C:third,D:sixth,E:[0,.34,.68,1]},sheet([[0,.088,0,.184],[.3,.070,.050,.178],[.6,.020,.087,.150],[1,-.02,.088,.090]],[[0,-.052,0,.268],[.3,-.052,.068,.256],[.6,-.050,.106,.200],[1,-.052,.104,.112]],[[0,-.130,0,.070],[.3,-.125,.046,.068],[.6,-.106,.080,.068],[1,-.074,.092,.068]]),{open:true})
 s.add('faceMask',ON.head,AS.mask,{D:R6,E:R3.map(i=>i*2)},(u,k)=>{const th=(u-.5)*2.5,z=mix(-.004,.101,k/6),q=1-sq(u*2-1),p=headAt(th,z,.0045+.0085*q*sin(PI*sat((z+.008)/.112))),n=NOSE(z);p[0]+=G(p[1],n[1]*1.3)*n[0]*.95;return p.concat(1,1)},{open:true})
 const temple=table([[0,-.012,-.0790],[.24,.056,-.0765],[.31,.081,-.0665],[.40,.0912,-.040],[.5,.0932,0],[.60,.0912,.040],[.69,.081,.0665],[.76,.056,.0765],[1,-.012,.0790]])
 s.add('glasses',ON.head,AS.glasses,{D:sixth},(u,k)=>{const p=temple(u);return [p[0]+(k-.5)*.004,p[1],CHIN+mix(.096,.139,k),1,1]},{open:true,warp:u=>[0,.22,.30,.40,.5,.60,.70,.78,1][round(u*8)]})
 // collars
 // Seen from farther away a collar has eight sides. It stands off a little more there, or the sides would cut through the neck.
 const farOff=f=>(u,k)=>{const p=f(u,k);if(k<=6){p[0]=-.011+(p[0]+.011)*1.07;p[1]*=1.07}return p}
 const lay=(n,B,y,ease,o,coat)=>{const f=collar(B,y,ease,o),{gap,at}={...COLLAR,...o};s.add(n,ON.chest,AS.collar,{B:coat?[0,1,1.5,2,2.6,4,6,6.5,7.3,8.1,8.9,9.7,10.5,11.3,12]:[0,.5,1,1.5,2,2.3,2.7,3.1,3.5,3.9,4.3,4.7,5.2,5.6,6]},f,{warp:spread([0,gap,at,45,68,92,120,150,180])});s.add(n+'.',ON.chest,AS.collar,{D:R6},farOff(f),{warp:spread([0,at,72,124,180])})}
 s.add('bowTie',ON.chest,AS.collar,{D:[20,21,22,23,24,25,26]},(u,k)=>{const j=k-20,t=[-1,-1,-.24,0,.24,1,1],h=[0,.0150,.0062,.0088,.0062,.0150,0],d=[0,.0030,.0040,.0062,.0040,.0030,0],i=min(5,floor(j)),q=j-i,at=l=>mix(l[i],l[i+1],q),y=at(t)*.047,x=.0640-.011*sq(at(t));return [x+at(d)*sin(TAU*u),y,1.4300+at(h)*cos(TAU*u)-.002*abs(at(t)),1,1]})
 for(const [q,B,y] of [['M',MAN,0],['W',WOMAN,-.012]]){lay('fold'+q,B,y,.012,{});lay('open'+q,B,y,.012,{gap:3,at:30,point:.052,low:.034})}
 lay('underM',MAN,.003,.010,{gap:4,at:22,point:.045,fall:.018,out:.007},true)
 // the stiff collar of a gown stands up all round, its two edges meet under the chin
 for(const [q,y] of [['M',0],['W',-.008]]){const f=(u,k)=>{
  const th=TAU*u+PI,c=cos(th),n=sin(th),a=atan2(abs(n),c)/RAD,up=mix(1.450,1.479,smooth(0,115,a))+y,lo=mix(1.412,1.436,smooth(0,110,a))+y,z=k<4?mix(lo,up,sin(min(1,k/4)*PI/2)):up-.024*sq((k-4)/2),e=k<4?mix(.0135,.0044,pow(min(1,k/1.6),.6)):mix(.0044,.0016,min(1,k-4)),[X,Y]=offNeck(c,n,z,e+.004*(1-smooth(0,14,a))*(k<4?1:0),q==='W');return [X,Y,z,1,k>4?.45:1]};s.add('stand'+q,ON.chest,AS.collar,{B:[0,.5,1,1.6,2.3,3,3.5,3.8,4,4.2,4.5,4.8,5.2,5.6,6]},f);s.add('stand'+q+'.',ON.chest,AS.collar,{D:R6},farOff(f))}
 // ---- props; the weight channel holds the material (see PROPS in the shader), or the wheel centre
 const pr=(n,at,rows,fn,mat,o={})=>s.add(n,at,AS.prop,rows.D===R6?{E:K6.E,...rows}:rows,fn,{weight:mat,...o}),M={own:0,bamboo:1,wood:2,steel:3,black:4,white:5,paper:6,straw:7,glow:8,red:9,spark:10,wheel:11,tile:12,greens:13,heap:18}
 pr('pole',ON.pole,{D:[0,.5,1,1.5,2,2.5,3]},along(rod(.019,-.86,.86,.019),'x'),M.bamboo)
 for(const [n,x] of [['basketF',.82],['basketB',-.82]]){pr(n,ON.basket,{D:R6},moved(tube([ring(-.93,.0005),ring(-.93,.15),ring(-.88,.175),ring(-.66,.205),ring(-.655,.198,.198,0,.198,0,1,2,.6),ring(-.72,.17,.17,0,.17,0,1,2,.45),ring(-.74,.0005)]),x,0,0),M.straw)
  for(const [i,y] of [[0,1],[1,-1]])pr(n+'r'+i,ON.basket,{E:R3},(u,k)=>{const t=k/3,a=TAU*u,r=.0045;return [x+cos(a)*r+.0*y,y*.17*(1-t)+sin(a)*r,mix(-.68,-.01,t),1,1]},M.straw)}
 // eleven cabbages, radishes or oranges to a basket: a ring of seven at the rim, four on top of them
 const heap=m=>{const L=[];for(let i=0;i<7;i++){const a=i*TAU/7+m;L.push([.103*cos(a),.103*sin(a),.012*sin(i*2.7+m),.062+.007*sin(i*1.9+m)])}for(let i=0;i<4;i++){const a=i*TAU/4+m*2.3;L.push([.046*cos(a),.046*sin(a),.062+.012*sin(i*2.1+m),.060+.006*cos(i*2.9+m)])}
  return (u,k)=>{const a=TAU*u,b=k/6*PI*.60,d=[sin(b)*cos(a),sin(b)*sin(a),cos(b)];let r=.05,q=0;for(const [x,y,z,R] of L){const t=x*d[0]+y*d[1]+z*d[2],h=R*R-(x*x+y*y+z*z-t*t);if(h>0&&t+sqrt(h)>r){r=t+sqrt(h);q=sqrt(h)/R}}return [r*d[0],r*d[1],r*d[2],1,.45+.55*min(1,q*1.15)]}}
 const HEAP={B:[0,.5,1,1.5,2,2.45,2.9,3.3,3.7,4.1,4.5,4.9,5.3,5.65,6],D:R6}
 pr('load',ON.basket,HEAP,moved(heap(.4),.82,0,-.70),M.heap);pr('loadB',ON.basket,HEAP,moved(heap(1.5),-.82,0,-.71),M.heap)
 pr('broom',ON.shaft,{E:R3},rod(.012,-.62,.30),M.bamboo);pr('bristle',ON.shaft,{D:R6},tube([ring(-.55,.0005),ring(-.56,.022,.026),ring(-.62,.028,.06),ring(-.74,.040,.13),ring(-.86,.048,.19),ring(-.865,.03,.12),ring(-.865,.0005)]),M.straw)
 pr('hammer',ON.handR,{E:R3},moved(along(rod(.013,-.06,.27),'x'),0,0,-.085),M.wood);pr('hammerHead',ON.handR,{D:R6},moved(box(.022,.022,-.06,.06),.26,0,-.085),M.steel)
 pr('cane',ON.hangR,{E:R3},rod(.0095,-.845,.02),M.wood);pr('stick',ON.hangR,{E:R3},rod(.014,-.9,.35),M.bamboo)
 pr('bag',ON.hangR,{D:R6},box(.055,.15,-.36,-.10,0,.86),M.own);pr('bagL',ON.hangL,{D:R6},box(.055,.15,-.36,-.10,0,.86),M.own);pr('case',ON.hangR,{D:R6},box(.05,.21,-.38,-.07),M.own);pr('sack',ON.hangL,{D:R6},tube([ring(-.40,.0005),ring(-.40,.06,.11),ring(-.36,.085,.145),ring(-.20,.075,.13),ring(-.08,.03,.06),ring(-.01,.012,.022),ring(-.01,.0005)]),M.own)
 pr('strapR',ON.hangR,{E:R3},(u,k)=>{const a=TAU*u,t=k/3*PI;return [cos(a)*.005,cos(t)*.075+sin(a)*.004,-.11+sin(t)*.10,1,1]},M.own);pr('strapL',ON.hangL,{E:R3},(u,k)=>{const a=TAU*u,t=k/3*PI;return [cos(a)*.005,cos(t)*.075+sin(a)*.004,-.11+sin(t)*.10,1,1]},M.own)
 pr('pack',ON.chest,{D:R6},tube([ring(.99,.03,.05,-.185),ring(1.00,.07,.13,-.185,.07,0,1,3),ring(1.06,.085,.145,-.190,.085,0,1,3.4),ring(1.26,.075,.14,-.185,.075,0,1,3.4),ring(1.38,.055,.115,-.170,.055,0,1,2.8),ring(1.42,.03,.07,-.160,.03,0,1,2.4),ring(1.425,.0005,.0005,-.16)]),M.own)
 pr('sideBag',ON.chest,{D:R6},moved(box(.055,.14,-.30,-.04,0,.9),-.02,-.235,1.10),M.own)
 s.pair('canopy','hang',AS.prop,{D:R6,E:[0,1.8,3,4]},tube([ring(.80,.0005),ring(.785,.12),ring(.745,.27),ring(.68,.40),ring(.60,.50),ring(.598,.498),ring(.655,.39,.39,0,.39,0,1,2,.5)]),{weight:M.own})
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
 // what women, amahs, guests, bird lovers and patients have with them
 const M2={skin:14,cloth:15,bars:16,sack:17},disc=(rx,rz,z)=>(u,k)=>{const a=TAU*u,r=k/6;return [cos(a)*r*rx,.012*(1-r*r),z+sin(a)*r*rz,1,1]},flat=(fn,x,z,a)=>{const c=cos(a),s=sin(a);return (u,k)=>{const p=fn(u,k),X=p[0],Z=p[2];p[0]=x+X*c+Z*s;p[2]=z-X*s+Z*c;return p}}
 pr('cigarette',ON.handR,{E:R3},moved(along(rod(.0036,0,.075),'x'),.030,.004,-.150),M.white)
 pr('fan',ON.handR,{D:R6},disc(.125,.115,-.295),M.straw,{open:true}).add('fanGrip',ON.handR,AS.prop,{E:R3},rod(.008,-.215,-.045),{weight:M.wood})
 pr('baby',ON.chest,{D:R6},moved((u,k)=>ball(.095,.225,.090)(u,k/6),.205,-.01,1.175),M2.cloth);pr('babyHead',ON.chest,{D:R6},moved((u,k)=>ball(.060,.062,.066)(u,k/6),.195,.185,1.255),M2.skin)
 pr('backBaby',ON.chest,{D:R6},moved((u,k)=>ball(.115,.150,.190)(u,k/6),-.205,0,1.185),M2.cloth);pr('backHead',ON.chest,{D:R6},moved((u,k)=>ball(.068,.066,.074)(u,k/6),-.225,.035,1.425),M2.skin)
 pr('purse',ON.both,{D:R6},box(.032,.115,-.10,.055,.02,.92),M.own);pr('handbag',ON.hangL,{D:R6},box(.042,.115,-.29,-.125,0,.82),M.own);pr('chart',ON.chest,{D:R6},flat(box(.009,.108,-.15,.15),.185,1.185,-.14),M.paper)
 pr('market',ON.hangL,{D:R6},tube([ring(-.34,.0005),ring(-.34,.10,.14),ring(-.27,.125,.175),ring(-.185,.135,.195),ring(-.182,.128,.188,0,.128,0,1,2,.6),ring(-.215,.11,.165,0,.11,0,1,2,.5),ring(-.215,.0005)]),M.straw);pr('greens',ON.hangL,{D:R6},moved((u,k)=>ball(.10,.15,.055)(u,k/6),0,0,-.185),M.greens)
 pr('marketGrip',ON.hangL,{E:R3},(u,k)=>{const a=TAU*u,t=k/3*PI;return [cos(a)*.007,cos(t)*.165+sin(a)*.005,-.19+sin(t)*.185,1,1]},M.straw)
 pr('hemp',ON.chest,{D:R6},moved((u,k)=>{const q=ball(.275,.150,.112)(u,k/6);q[2]=(q[2]<0?.6:1)*q[2]-q[0]*q[0]*1.15;return q},-.03,-.224,1.562),M2.sack)
 pr('lapBook',ON.lap,{D:R6},box(.075,.055,-.012,.014),M.own);pr('lapBag',ON.lap,{D:R6},box(.055,.115,-.01,.105,0,.9),M.own);pr('sewing',ON.lap,{D:R6},moved((u,k)=>ball(.17,.20,.035)(u,k/6),.02,0,.005),M2.cloth)
 pr('lapHat',ON.lap,{B:[0,.6,1,1.5,2,2.6,3,3.3,3.6,4,4.3,4.7,5,5.5,6],D:R6},flat(tube([ring(0,.0005),ring(0,.150,.142),ring(.006,.150,.142),ring(.014,.098,.086),ring(.070,.094,.080),ring(.102,.070,.056),ring(.100,.0005)]),.03,.015,.35),M.own)
 pr('cage',ON.hangR,{D:R6},tube([ring(-.40,.118),ring(-.36,.122),ring(-.27,.122),ring(-.19,.112),ring(-.135,.082),ring(-.105,.040),ring(-.09,.004)]),M2.bars);pr('cageFloor',ON.hangR,{E:R3},rod(.124,-.425,-.395),M.wood);pr('cageHook',ON.hangR,{E:R3},rod(.004,-.10,.01),M.steel);pr('bird',ON.hangR,{E:R3},moved((u,k)=>ball(.035,.020,.022)(u,k/3),0,0,-.30),M.straw)
 pr('dripPole',ON.hangR,{E:R3},rod(.010,-.835,.98),M.steel);pr('dripFoot',ON.hangR,{D:R6},tube([ring(-.86,.0005),ring(-.86,.24),ring(-.845,.24),ring(-.83,.10),ring(-.815,.03),ring(-.80,.012),ring(-.80,.0005)]),M.black);pr('dripBag',ON.hangR,{D:R6},moved(box(.016,.050,.74,.93),.03,0,0),M.white)
 pr('bowl',ON.handL,{D:R6},moved(tube([ring(-.02,.0005),ring(-.02,.028),ring(.01,.052),ring(.042,.064),ring(.041,.060,.060,0,.060,0,1,2,.6),ring(.02,.045,.045,0,.045,0,1,2,.4),ring(.02,.0005)]),.02,-.045,-.10),M.white)
 pr('stoolTop',ON.root,{D:R6},box(.165,.150,.385,.42,-.02),M.wood);for(const [i,x,y] of [[0,.11,.11],[1,.11,-.11],[2,-.15,.11],[3,-.15,-.11]])pr('stoolLeg'+i,ON.root,{E:R3},moved(rod(.016,0,.39),x,y,0),M.wood)
 // a wicker armchair: the back rises out of the arms
 pr('wicker',ON.root,{B:seq(14),D:R6.map(k=>k*14/6),E:[0,5,10,14]},(u,k)=>{const a=TAU*u,b=.5-.5*cos(a+PI),top=mix(.34,mix(.62,.90,smooth(.55,1,b)),smooth(.10,.42,b)),t=k/14,r=mix(.245,.315,t);return [-.02-cos(a+PI)*-1*r*.98,sin(a)*r,t*top,1,mix(.7,1,t)]},M.straw,{});pr('wickerSeat',ON.root,{D:R6},box(.24,.24,.355,.405,.0),M2.cloth)
 // a pram with its hood up at the end where the handle is
 pr('pramBody',ON.root,{D:R6},moved(tube([ring(.46,.0005),ring(.46,.26,.12),ring(.53,.40,.175),ring(.67,.455,.205),ring(.78,.47,.215),ring(.775,.45,.20,0,.45,0,1,2,.6),ring(.70,.0005)]),.98,0,0),M.own);pr('pramHood',ON.root,{D:R6},moved((u,k)=>ball(.255,.225,.355)(u,k/6),.735,0,.765),M.black);pr('pramRug',ON.root,{D:R6},moved((u,k)=>ball(.26,.185,.075)(u,k/6),1.17,0,.765),M2.cloth)
 pr('pramBar',ON.root,{E:R3},(u,k)=>{const a=TAU*u,t=k/3*PI,q=sin(t);return [mix(.62,.455,pow(q,.4))+cos(a)*.009,cos(t)*.205+sin(a)*.004,mix(.74,.955,pow(q,.4))+sin(a)*.009,1,1]},M.steel)
 for(const [i,x] of [[0,.70],[1,1.26]])for(const y of [1,-1]){const n='pramWheel'+i+(y>0?'L':'R');pr(n,ON.wheel,{D:R6},(u,k)=>{const a=TAU*u,r=k/6*.255;return [cos(a)*r,y*.215,sin(a)*r,1,1]},23+x/2)}
 // whole bodies, for people who are only a few pixels tall
 s.add('crowd',ON.crowd,AS.crowd,{F:seq(5)},tube([ring(0,.085,.105,.02,.05),ring(.88,.110,.155),ring(1.36,.100,.205,-.005),ring(1.468,.055,.062),ring(1.60,.095,.082),ring(1.705,.004,.004)]))
 s.add('seated',ON.crowd,AS.crowd,{F:seq(5)},tube([ring(.80,.20,.16,.12,.08),ring(.92,.20,.18,.08,.12),ring(1.36,.10,.21,-.005),ring(1.468,.055,.062),ring(1.59,.092,.080),ring(1.70,.004,.004)]))
 return s
}
const sq=x=>x*x
// ---------------------------------------------------------------- skeleton
// Lengths are for a height of 1.70 m and are scaled at the very end. x is forward, y to the left, z up.
// Where the wrists go for each arm mode: forward, outward, up, turn of the hand | where the elbow points, and whether
// the target moves with the chest (0) or stays with the ground (1).
const ARMS={swing:0,hold:1,pole:2,push:3,umbrella:4,look:5,ear:6,bag:7,behind:8,clasp:9,akimbo:10,fold:11,read:12,signal:13,cheer:14,cane:15,lap:16,talk:17,sweep:18,hammer:19,tie:20,weld:21,rail:22,reach:23,water:24,point:25,scopes:26,lead:27,led:28,strap:29,write:30,help:31,
 pocket:32,chin:33,under:34,knee:35,elbows:36,smoke:37,fan:38,cradle:39,support:40,round:41,wave:42,brow:43,back:44,clutch:45,crook:46,load:47,sew:48,hathold:49,armrest:50,shake:51,bowl:52,chop:53,holdhat:54,lift:55}
const AIM=[[0,0,0,0, 0,0,0,0],[.30,.145,1.08,.9, -.5,.6,-1,0],[.23,.11,1.43,.2, 0,.7,-1,0],[.455,.205,.955,1.35, -1,.5,-.5,1],[.215,.115,1.20,.1, -.5,.4,-1,0],[.285,.045,1.235,-.5, -.2,.6,-1,0],[.045,.098,1.50,-.3, .5,.8,-1,0],[.02,.235,.815,.1, -1,.1,0,1],
 [-.175,.015,.985,-1.4, -.3,1,.1,0],[.175,.030,.925,.7, -.5,1,-.1,0],[.005,.200,1.035,-.9, -.35,1,0,0],[.205,.030,1.165,.35, .1,.9,-1,0],[.34,.215,1.22,.2, -.2,.7,-1,0],[.26,.36,1.50,0, 0,.6,-1,0],[.12,.23,1.86,0, .1,1,-.5,0],[.15,.235,.865,.4, -1,.3,0,1],
 [.235,.085,0,1.2, -.7,.9,0,1],[.27,.17,1.17,0, -.4,.6,-1,0],[.36,.02,.92,.6, -.4,.8,-.6,0],[.42,.12,1.14,.2, -.3,.7,-1,0],[.36,.075,1.42,.5, 0,.8,-1,0],[.42,.065,1.12,.6, -.2,.9,-.8,0],[.34,.24,0,1.3, -.6,.8,-.4,1],[.20,.21,1.80,.6, .2,1,-.5,0],
 [.33,.17,.90,.1, -1,.4,0,0],[.55,.22,1.41,.9, -.2,.4,-1,0],[.165,.052,1.545,.4, .15,.9,-.9,0],[.05,.285,.80,.1, -1,.3,0,1],[.02,.24,1.33,.1, -.3,1,-.2,0],[.135,.095,1.235,.6, -.2,.9,-.9,0],[.31,.03,1.155,.9, -.2,.8,-1,0],[.24,.30,1.06,.9, -.4,.7,-1,0],
 [.050,.190,.925,.0, -1,.75,.1,0],[.150,.030,1.405,-.2, .1,.45,-1,0],[.200,-.035,1.105,.5, -.1,1,-.5,0],[.40,.115,0,1.2, -.6,.7,.2,1],[.43,-.02,0,1.35, -.5,1,-.25,1],[.13,.035,1.47,.2, .1,.7,-1,0],[.27,.075,1.29,-.2, -.2,.9,-1,0],[.215,-.095,1.11,1.2, -.2,1,-.6,0],
 [.235,-.02,1.23,.8, -.1,.9,-1,0],[.06,.47,1.385,1.1, 0,.7,-1,0],[.19,.33,1.64,0, .1,1,-.7,0],[.150,.062,1.585,1.1, .2,1,-.35,0],[-.150,.070,1.03,-1.2, -.5,1,0,0],[.205,.055,1.075,.8, -.7,.7,-1,0],[.20,.16,1.165,.3, -.8,.35,-1,0],[.045,.205,1.60,.3, .3,1,-.5,0],
 [.25,.045,1.12,.8, -.3,.9,-1,0],[.035,.125,1.68,.8, .2,1,-.1,0],[.27,.255,0,1.3, -1,.5,0,1],[.40,-.05,1.10,.2, -.6,.3,-1,0],[.185,.045,1.335,.3, 0,.6,-1,0],[.155,.015,1.40,.4, .1,.9,-.8,0],[.24,.10,1.01,.9, -.7,.7,-1,0],[.17,.19,1.92,.1, .5,1,-.3,0]]
const MOVE=`
uniform highp sampler2D tShape,tFig;uniform vec3 uSunDir;in vec2 aPart; // row in the figure table, first vertex of the shape
out vec4 vR,vS;flat out vec4 vA,vB,vC,vD,vE;       // rest position and mask | row, column, occlusion, bend | colours with slot, style, pattern, nearness | seed, age, face, fade
#define TAU 6.2831853
int mL,mR,mA;bool gSit;float gHem,gFree,gRest,gPh,gT,gStr,gSF,gSL,gH,gG,gLook,gLean,gNod,gSeed,gS,gGir,gSw,gHs,gStoop,uL,sft,bent,gFem;
vec3 PC,WP,HP;mat3 RP,RC,RH,RY;
struct Seg{vec3 A,B,C,s;float l;}; // joint, middle joint, end, hinge axis, length of the first bone
mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}
float h1(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float sq1(float x){return x*x;}
// Heads turn in quick moves with rests between them.
float glance(float t,float k){float i=floor(t),f=smoothstep(0.,.22,t-i);return mix(h1(i-1.+k*91.7),h1(i+k*91.7),f)*2.-1.;}
float bell(float x,float w){return exp(-sq1(x/w));}
// Nobody has another's face: jaw, nose, brow, cheeks and chin of the one head are moved by some millimetres.
vec4 M0,M1; // -1 to 1: jaw, nose, ridge of the brow, cheeks | length below the nose, chin, corners of the mouth, lids
void features(float code){float k=abs(gSeed);M0=(fract(k*vec4(23.7,41.3,57.9,71.1))-.5)*1.7;M1=(fract(k*vec4(83.3,29.9,47.7,61.7))-.5)*1.7;
 if(code>.5){float c=code-1.;for(int i=0;i<8;i++){float d=mod(c,7.);c=floor((c-d)/7.+.5);if(i<4)M0[i]=(d-3.)/3.;else M1[i-4]=(d-3.)/3.;}}}
vec3 own(vec3 q){float z=q.z-1.468,a=abs(q.y),s=q.y<0.?-1.:1.,fr=smoothstep(0.,.045,q.x),k=1.-.3*gFem;
 return k*vec3(fr*(M0.y*.0060*bell(a,.014)*bell(z-.079,.018)+M0.z*(.0042*bell(z-.1365,.0105)*smoothstep(.062,.040,a)-.0030*bell(z-.1190,.0095)*bell(a-.031,.017))+M0.w*.0050*bell(a-.034,.021)*bell(z-.054,.023)+M1.y*.0065*bell(z-.013,.014)*bell(a,.030)+max(M0.w,0.)*.013*bell(z+.008,.016)*bell(a,.040)),
  q.y*(M0.x*.15*smoothstep(.084,.030,z)*smoothstep(-.045,-.004,z)+M0.w*.075*bell(z-.054,.026))+fr*s*M0.y*.0024*bell(a-.014,.007)*bell(z-.070,.009),
  -fr*M0.y*.0030*bell(a,.014)*bell(z-.070,.012)-M1.x*.0085*smoothstep(.070,.004,z)*smoothstep(-.050,-.004,z));}
vec3 unp(float v){float r=floor(v/65536.),g=floor((v-r*65536.)/256.);return sq1(1./255.)*vec3(r,g,v-r*65536.-g*256.)*vec3(r,g,v-r*65536.-g*256.);}
vec4 sh(int i){return texelFetch(tShape,ivec2(i&1023,i>>10),0);}
vec4 fig(int i){return texelFetch(tFig,ivec2(i,int(aPart.x+.5)),0);}
void root(){
 uL=fract(gPh);float k=gG,st=1.-k,c=cos(TAU*uL),s=sin(TAU*(uL-.05)),g=gStr/1.22,yw,rl,tw,tl,pit=gLean+.035*k;
 float a=.3*gStr-.0385,hz=sqrt(max(.2,.6496-a*a))+.093,up=hz+(.886-hz)*.75*(.5-.5*cos(2.*TAU*(uL-.06)));
 // Nobody stands like a post. One leg carries the weight (sft: +1 left, -1 right) and now and then the other takes over; the hip goes out over it and
 // drops on the free side, the shoulders lean back against it. gRest: how much somebody lets go, from the upright nurse to the man who lounges.
 float hd=fract(gSeed*19.37),sw=sin(gT*.27+gSeed*41.)+.6*sin(gT*.16+gSeed*17.);sft=sw/sqrt(sw*sw+.09);gRest=(.35+.65*fract(gSeed*5.71))*(gLean>.2?.4:1.);gFree=fract(gSeed*13.73);
 if(gFree<.18)sft*=.25; // both feet planted
 PC=vec3(-.35*gLean*st,.017*s*k*g+.050*sft*gRest*st,mix(.880-.012*gRest,up,k)+.04);
 yw=-.11*c*k*g+(.16*(hd-.5)-.10*sft*gRest)*st;rl=.045*s*k*g+.115*sft*gRest*st;tw=.10*c*k*g+(.05*sin(gT*.29+gSeed*9.)+.14*sft*gRest-.12*(hd-.5))*st;tl=-.03*s*k*g-.150*sft*gRest*st;
 float still=1.;if(gLook>5.){gLook-=10.;still=.05;} // whoever sits for a photograph looks where he was told to and keeps his head still
 float look=gLook+still*(.10+.42*st)*glance(gT*.31+gSeed*5.,gSeed),nod=gNod+gStoop*.2+.05*still*glance(gT*.23+3.+gSeed*3.,gSeed+.3)+.05*st*(fract(gSeed*31.)-.4);
 if(gSit){PC=vec3(0.,0.,gH+.125);yw=.12*(hd-.5);rl=0.;tl=.05*sft;tw=.18*(fract(gSeed*23.1)-.5);if(mL==6)rl=.05;}
 else if(mL==3){PC=vec3(-.20+.02*sft,0.,.35);yw=rl=0.;tl=.04*sft;tw=.2*(hd-.5);}
 if(mR==36)PC.x+=.13; // the hips stay over the feet when the forearms lie on the rail
 if(mL==5){PC=vec3(-.02,.02*sft,.885);yw=.2*(hd-.5);rl=.05;tl=-.05;} // leaning against something behind them
 else if(mL==10){PC=vec3(-.10,0.,.50);yw=rl=tl=0.;}
 if(mR==18){float q=sin(gT*2.5);tw+=.16*q;nod+=.35;look=.2*q-.15;}
 if(mR==19){float q=fract(gT*.85);tw+=.10*sin(TAU*q);look*=.15;}
 if(mR==13){tw+=.12*sin(gT*2.6);}
 if(mR==14&&mA==14)PC.z+=.012*max(0.,sin(gT*7.+gSeed*9.));
 RY=rz(yw);RP=RY*rx(rl)*ry(gSit?-.05:mL==5?-.10:pit*.35);RC=rz(tw)*rx(tl)*ry(pit+gStoop*.32);
 WP=PC+RP*vec3(0.,0.,.13);HP=WP+RC*vec3(-.004+gStoop*.05,0.,.415);RH=rz(tw*.3+look)*rx((.09*sft*gRest+.16*(fract(gSeed*47.3)-.5))*st)*ry(nod+pit*.3);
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
 float q,q0=0.,u=fract(uL+(sd>0.?0.:.5)),a1=fract(gSeed*7.3+sd*.21),a2=fract(gSeed*3.7+sd*.13),fr=smoothstep(.15,.75,-sft*sd)*gRest;vec2 w;gait(u,gStr,w,q,toe); // fr: the leg that rests
 // Where the feet are: the bearing one under the body, the other a little ahead and out, sometimes behind on its toes or across the first one
 bool back=gFree>.80;float ap=gHem==1.?.55:1.;float o=sd*mix(.12+.16*a1+fr*.30*a2,.08,step(.5,gG)),sp=mix(.080+.022*a1,.058+.016*a1,gFem)+(gFree<.18?mix(.055,.012,gFem):0.)+fr*(back?-.02:.018+.060*a2),fx=sd*(a2-.5)*.05+fr*(back?-.15:.035+.13*a1);
 vec3 H=PC+RP*vec3(-.006,sd*.088,-.04),hint=vec3(1.,sd*.10+sd*fr*.35,0.),A=vec3(fx,sd*sp,.08+gSF*fx+gSL*sd*sp);if(back){q0=-.62*fr;A.z+=.062*fr;}
 if(mL==2){A=vec3(.42+sd*(fract(gSeed*5.1)-.5)*.22-.03*a1,sd*(.075+.07*a2*(1.-.7*gFem))*ap,.08);hint=vec3(1.,sd*(.12+.25*a2*(1.-gFem))*ap,1.);}
 else if(mL==3){A=vec3(.06,sd*.16,.08);hint=vec3(1.,sd*.35,.6);o=sd*.35;}
 else if(mL==4&&sd<0.)A=vec3(.20,-.12,.08+gH);
 else if(mL==5){if(sd<0.){A=vec3(-.13,-.10,.36);q0=-1.05;hint=vec3(1.,-.25,.3);}else A=vec3(.17,.075,.08);}
 else if(mL==6){if(sd<0.){A=vec3(.46+.04*a1,mix(.245,.165,gFem),gH-.15+.05*a2);q0=-.30-.3*a1;hint=vec3(.5,-.12,1.);o=mix(.55,.30,gFem);}else{A=vec3(.37,.015,.08);hint=vec3(1.,-.10,1.);}} // knee over knee
 else if(mL==7){A=vec3(sd>0.?.43:.36,.05-sd*.045,.08);q0=sd>0.?-.12:-.45;A.z+=sd>0.?.0:.035;hint=vec3(1.,.10,1.);o=sd>0.?-.05:.30;} // ankles crossed
 else if(mL==8){A=vec3(.36+.05*a1,sd*(.17+.05*a2)*ap,.08);hint=vec3(1.,sd*.55*ap,1.);o=sd*.35;}
 else if(mL==9){A=vec3(.60+.08*a1,sd*(.09+.05*a2),.10);q0=.35;hint=vec3(.6,sd*.25,1.);}
 else if(mL==10){if(sd>0.)A=vec3(.24,.11,.08);else{A=vec3(-.47,-.10,.115);q0=-1.35;hint=vec3(1.,0.,-.6);}}
 q=mix(q0,q,gG);toe=mix(back?-q0:0.,toe,gG);A=mix(A,vec3(w.x,sd*.068,w.y+gSF*w.x+gSL*sd*.068),gG);if(abs(gSF)>.3)A.z+=gG*.12*sin(PI1*clamp((u-.62)/.38,0.,1.));F=rz(o)*ry(-q-(q>-.2&&abs(gSF)<.3?atan(gSF):0.));
 vec3 e=A-H;float d=length(e);e/=d;d=min(d,.8085);if(!gSit)hint=rz(o*.7)*hint;vec3 k=normalize(hint-e*dot(hint,e));float a=(.0243+d*d)/(2.*d),h=sqrt(max(0.,.1764-a*a));
 Seg g;g.A=H;g.B=H+e*a+k*h;g.C=A;g.s=normalize(cross(k,e));g.l=.42;return g;
}
Seg arm(float sd,out mat3 H){
 int m=sd>0.?mA:mR;vec3 S=vec3(-.004,sd*.172*gSw,.300),T,k,e;float tw=0.,flex=0.;Seg g;
 if(m==0||m==7){ // hanging or swinging against the leg on the same side
  g.A=WP+RC*S;float w=-sd*cos(TAU*uL-.2)*gG,am=(m==7?.10:.44)*min(1.2,gStr/1.22),st=1.-gG,al=am*w+.05+.03*sin(gT*.5+gSeed*7.+sd)+st*.16*(fract(gSeed*29.+sd*.31)-.45),ga=(m==7?.10:.20+.03*sd+st*.30*fract(gSeed*37.+sd*.27))+am*.62*max(0.,w+.35*gG),be=(m==7?.13:.10+st*.06*fract(gSeed*43.+sd*.4))+.05*gGir-.02;
  vec3 d=normalize(vec3(sin(al),sd*sin(be),-cos(al)*cos(be))),f=normalize(vec3(1.,-sd*.30,0.));d=RY*d;f=normalize(f-d*dot(f,d));vec3 d2=d*cos(ga)+f*sin(ga);
  g.B=g.A+d*.285;g.C=g.B+d2*.245;g.s=normalize(cross(f,d));g.l=.285;tw=m==7?.35:.25;
 }else{
  vec4 t=sh(AIM0+m*2),h=sh(AIM0+m*2+1);T=t.xyz;k=h.xyz;tw=t.w;float a=gT+gSeed*50.;
  if(m==1)T.z+=.012*sin(TAU*uL*2.)*gG;
  if(m==2){T.y=.115;T.z=1.425;}
  if(m==5)T+=vec3(.004*sin(a*3.1),0.,.006*sin(a*2.3));
  if(m==13){float q=a*2.6;T=vec3(.30+.13*sin(q),.40-.16*cos(q),1.42+.10*sin(q));tw=.3;}
  if(m==14){float q=sin(a*6.+sd);T+=vec3(.05*q,0.,.05*q);}
  if(m==16){T.z=gH+.195;T.x+=.03*sd;}
  if(m==9&&gSit){T=vec3(.225,.030,gH+.205);h=vec4(-.7,.9,0.,1.);k=h.xyz;}
  if(m==17){float q=sin(a*1.9+sd*1.3)*.6+sin(a*3.3)*.4,on=smoothstep(-.2,.5,sin(a*.47+sd));T=mix(vec3(.17,.10,1.06),T+vec3(.05*q,.05*sin(a*2.4),.07*q),on);tw=mix(.6,-.5,on);}
  if(m==18){float q=sin(gT*2.5);T=sd>0.?vec3(.23,.13,1.17):vec3(.40,-.02+.17*q,.90);tw=sd>0.?.9:.5;}
  if(m==19){float q=fract(gT*.85),r=q<.55?smoothstep(0.,.55,q):1.-smoothstep(.55,.70,q);T=mix(vec3(.47,.10,1.10),vec3(.12,.26,1.58),r);flex=-.7*r;}
  if(m==20)T+=vec3(.03*sin(a*2.7+sd),.05*sin(a*3.1+sd*2.),.05*sin(a*1.7+sd));
  if(m==21)T+=.004*vec3(sin(a*2.),sin(a*1.3),0.);
  if(m==22){T.z=gH;k.z-=.2;}
  if(m==24)T.z+=.02*sin(a);
  if(m==30)T+=.012*vec3(sin(a*7.),sin(a*5.),0.);
  if(m==33)T+=vec3(.012*sin(a*.9),0.,.008*sin(a*1.7));
  if(m==35||m==50)T.z=gH+(m==35?.175:.24);
  if(m==36){T.z=gH+.045;T.x+=.03*sd;T.y+=.03*sd;}
  if(m==37){float q=fract(a*.075),on=smoothstep(.0,.06,q)*smoothstep(.30,.24,q);T=mix(vec3(.25,.17,1.10),T+vec3(0.,0.,.004*sin(a*2.)),on);tw=mix(.5,.2,on);} // to the mouth, and down again for a while
  if(m==38){float q=sin(a*7.5);T.y+=.035*q;tw+=.5*q;}
  if(m==39||m==40)T.z+=.008*sin(a*1.6);
  if(m==42){float q=sin(a*5.5);T.y+=.09*q;flex=.35*q;}
  if(m==48)T+=.018*vec3(sin(a*3.1+sd),sin(a*2.3+sd*2.),sin(a*3.7));
  if(m==51)T.z+=.022*sin(a*7.)*smoothstep(-.3,.3,sin(a*.8));
  if(m==53){float q=smoothstep(-.4,.6,sin(a*2.6));T=mix(vec3(.20,.03,1.33),T,q);}
  if(m==54)T.z=gH+.24;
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
 float z=mix(b.w,a.z,s),q=.89-z,lo=clamp(q/(.89-a.z),0.,1.),sit=gSit||mL==3?1.:0.;vec2 d=vec2(cos(th),sin(th)),top=c.xy*vec2(gGir,mix(1.,gGir,.45)*mix(1.,gSw/(gFem>.5?.87:1.),.35)),hip=max(c.xy+vec2(-.002,.012),vec2(.112,.178)*vec2(gGir,1.)),r=mix(mix(top,hip,smoothstep(b.w,.88,z)),max(b.xy,hip*.92),lo);if(d.x<0.)r.x*=mix(1.,1.10,smoothstep(0.,.16,lo+(b.w-z)*.6))-.06*lo;else if(gGir>1.)r.x+=(gGir-1.)*.38*exp(-sq1((z-1.05)*8.5))*d.x;
 float sw=.05*lo*lo*gG*min(1.3,gStr);r*=1.+s*s*(.012+.75*max(0.,b.x-.118))*(sin(th*5.+gSeed*30.+gT*.35)+.7*sin(th*7.+gSeed*70.-gT*.27)+.5*sin(th*2.+gSeed*50.)); // cloth to spare at the hem lies in folds
 vec3 f=PC+(1.-sit)*vec3(-sw+.012*lo*sin(TAU*2.*uL)*gG,.02*lo*sin(TAU*uL-.6)*gG,0.);vec3 h=vec3(r.x*d.x-.004*(1.-smoothstep(.95,1.05,z)),r.y*d.y,z-.93);f+=mix(RP*h,RY*h,smoothstep(-.12,.16,q));f=mix(f,WP+RC*vec3(h.xy,z-1.06),smoothstep(.97,1.19,z)); // at the waist it moves with the upper part
 vec3 z0,z1,p0=onLeg(l0,max(q,0.),z0),p1=onLeg(l1,max(q,0.),z1),zz=normalize(z0+z1),yy=vec3(0.,1.,0.),xx=normalize(cross(yy,zz)),n=normalize(xx*d.x+yy*d.y),D=p0-p1;float t=smoothstep(-.55,.55,dot(D,n)/max(length(D),.10)),lr=(b.z+.024*(1.-smoothstep(.08,.42,q)))*gGir*(1.-.28*sit*smoothstep(.36,.80,q));
 // A skirt in motion lies over whichever leg is farther out on that side, or the thigh would come through the cloth.
 vec3 l=mix(p1,p0,t)+n*lr;if(sit>.5)return mix(f,l+n*.006,smoothstep(-.07,.06,q));
 float push=.5*(dot(p0+p1,n)+sqrt(sq1(dot(D,n))+.0006))+lr-dot(f,n);return f+n*(.018*log(1.+exp(push/.018)))*smoothstep(-.02,.10,q);
}
void displace(inout vec3 p,inout vec3 n){
 int vi=(int(aPart.y+.5)+int(position.x+.5))*3;vec4 a=sh(vi),b=sh(vi+1),c=sh(vi+2),f0,f1,f2,f3,f4=fig(4),f5=fig(5),f6=fig(6),f7=fig(7);
 int code=int(a.w+.5),on=code&31,slot=code>>5,pose=0;gS=f4.x;gGir=f4.y;gSw=f4.z;gHs=f4.w;gStoop=f7.z;gFem=float((int(f7.y+.5)>>4)&1);gHem=float((int(f6.w+.5)>>18)&3);
 #ifdef MOVES
 vec3 before=vec3(0.);if(f7.w>=1.)pose=1; // whoever is near takes the pose of the last picture first, so that every point knows where it comes from
 #endif
 for(;pose>=0;pose--){f0=fig(pose*9);f1=fig(pose*9+1);f2=fig(pose*9+2);f3=fig(pose*9+3);int modes=int(f1.x+.5);mL=modes&15;mR=(modes>>4)&63;mA=(modes>>10)&63;gSit=mL==2||mL>=6&&mL<=9;
 gPh=f1.y;gT=f1.z;gStr=f1.w;gSF=f2.x;gSL=f2.y;gH=f2.z;gG=f2.w;gLook=f3.x;gLean=f3.y;gNod=f3.z;gSeed=f3.w;bent=0.;
 vec3 q=a.xyz,m=b.xyz,o;float w=b.w,sd=(on&1)==1?1.:-1.;vR=vec4(q,c.w);vS=vec4(c.xyz,0.);root();
 if(on==0||on==1){
  float g=on==0?gGir:1.;q.x*=g;q.y*=mix(1.,g,.45)*mix(1.,gSw/(gFem>.5?.87:1.),on==0?smoothstep(1.12,1.30,q.z)*w:0.);if(on==0&&g>1.&&q.x>0.)q.x+=(g-1.)*.38*exp(-sq1((q.z-1.05)*8.5));
  if(on==1){bool fem=(int(f7.y+.5)&16)>0;float hz=q.z-1.468;if(fem)q.x-=.24*max(0.,q.x-.0795)*smoothstep(.054,.066,hz)*smoothstep(.13,.11,hz);features(fig(8).w);vec3 s0=own(q),e=vec3(.002,0.,0.);m=normalize(m-vec3(dot(own(q+e.xyy)-s0,m),dot(own(q+e.yxy)-s0,m),dot(own(q+e.yyx)-s0,m))/e.x);q+=s0;q=vec3(q.xy*mix(1.,gHs,w),q.z);q.y*=1.+(fem?-.125:.0)*smoothstep(1.56,1.47,q.z);}
  vec3 hv=1.+vec3(.07,.10,.09)*(fract(gSeed*vec3(7.31,13.17,19.73))-.5)*(on==1?smoothstep(1.450,1.490,q.z):1.),od=(on==0?RC:RH)*vec3(normalize(q.xy+vec2(.012,0.)),0.);vec2 sv=uSunDir.xz/max(.05,length(uSunDir.xz));bent=dot(vec2(cos(f0.w)*od.x-sin(f0.w)*od.y,-sin(f0.w)*od.x-cos(f0.w)*od.y),sv);vec3 u,v; // the neck keeps its girth, or it would cut through its collar
  if(on==0){u=PC+RP*(q-vec3(0.,0.,.93));v=WP+RC*(q-vec3(0.,0.,1.06));o=mix(u,v,w);n=normalize(mix(RP*m,RC*m,w));}
  else{u=WP+RC*(q-vec3(0.,0.,1.06));v=HP+RH*((q-vec3(0.,0.,1.475))*vec3(1.,1.,gHs)*hv);o=mix(u,v,w);n=normalize(mix(RC*m,RH*m,w));}
 }
 else if(on==2){int hat=slot==1?(int(f7.y+.5)>>10)&7:0;if(hat==5){float k=smoothstep(.055,-.005,q.x);q.xy=vec2(-.012,0.)+(q.xy+vec2(.012,0.))*mix(1.,.90,k);q.z=mix(q.z,1.583+(q.z-1.583)*.93,k);} // and flatter still under a veil
  else if(hat>0){float z=hat==1?1.598:hat==2?1.624:hat==3?1.650:1.688,k=smoothstep(z-.008,z+.005,q.z);q.xy=vec2(-.008,0.)+(q.xy+vec2(.008,0.))*mix(1.,.82,k);} // hair lies flat under a hat
  o=HP+RH*((q-vec3(0.,0.,1.475))*gHs*(1.+vec3(.07,.10,.09)*(fract(gSeed*vec3(7.31,13.17,19.73))-.5)));n=RH*m;}
 else if(on<=6){mat3 F;float toe;Seg g=leg(sd,F,toe);if(on<=4){int loose=(int(f6.w+.5)>>20)&3;q.xy*=mix(1.,gGir,.8);if(loose>0){float hem=loose==1?-.075:-.145;q.xy*=1.-.20*smoothstep(hem-.075,hem+.005,q.z);}n=m;o=along(g,q,n);}
  else{if(q.x>.115&&toe>0.){mat3 B=ry(-toe);q=vec3(.115,0.,-.072)+B*(q-vec3(.115,0.,-.072));m=B*m;}o=g.C+F*q;n=F*m;}}
 else if(on<=10){mat3 H;Seg g=arm(sd,H);if(on<=8){q.xy*=mix(1.,gGir,.7);n=m;o=along(g,q,n);int tl=int(f6.w+.5)&31;o-=RC*vec3(0.,sd*(tl==2||tl==7?.029:.050)*smoothstep(-.10,.035,q.z),0.);}else{o=g.C+H*q;n=H*m;}}
 else if(on<=13||on==19){
  mat3 HL,HR;Seg gr=arm(-1.,HR);vec3 PR=gr.C+HR*vec3(0.,0.,-.085);
  if(on==12||on==11){vec3 P=PR;if(on==11){Seg gl=arm(1.,HL);P=gl.C+HL*vec3(0.,0.,-.085);}float sway=.10*sin(TAU*2.*uL+1.)*gG;int md=on==11?mA:mR;mat3 M=md==4?rz(0.)*ry(.10+.02*sin(gT*1.7))*rx(.04*sin(gT*1.1)):md==15?ry(-.30*sin(TAU*uL)*gG-.06):ry(sway)*rx(sd*.05);o=P+M*q;n=M*m;}
  else{Seg gl=arm(1.,HL);vec3 PL=gl.C+HL*vec3(0.,0.,-.085);
   if(on==13){vec3 z=normalize(PL-PR),x=normalize(cross(vec3(0.,1.,0.),z)),y=cross(z,x);if(q.z<0.)q.z*=PR.z/max(.2,z.z)/.865;o=PR+x*q.x+y*q.y+z*q.z;n=x*m.x+y*m.y+z*m.z;}
   else{mat3 M=ry(gSit?-.75:(mR==12?-.55:0.));o=(PL+PR)*.5+M*q+vec3(mR==12?.0:.02,0.,0.);n=M*m;}}
 }
 else if(on==14||on==15){
  vec3 P=WP+RC*vec3(.0,-.118*gSw,.405);float k=1.+.45*sin(2.*TAU*uL+.6)*gG;
  if(on==14){o=P+vec3(q.x,q.y,q.z-.060*q.x*q.x*k);n=normalize(m+vec3(.12*q.x*m.z*k,0.,0.));}
  else{float e=q.x>0.?.82:-.82;mat3 M=ry(.05*sin(2.*TAU*uL+e)*gG);o=P+vec3(e,0.,-.040*k)+M*(q-vec3(e,0.,0.));n=M*m;}
 }
 else if(on==16){o=q+vec3(0.,0.,gSF*q.x+gSL*q.y);n=m;}
 else if(on==17){float R=.335;if(w>2.){R=floor(w)*.01;w=fract(w)*2.;vR.xyz*=.335/R;}mat3 M=ry(gPh*gStr/R);o=vec3(w,0.,R+.0)+M*q+vec3(0.,0.,gSF*w);n=M*m;}
 else if(on==22){o=vec3(.215,0.,gH+.165)+q;n=m;} // on the knees of somebody who sits
 else if(on==18){float g=slot==10?1.:gGir;q.x*=g;o=WP+RC*(q-vec3(0.,0.,1.06));n=RC*m;}
 else if(on==20){mat3 F;float toe;l0=leg(1.,F,toe);l1=leg(-1.,F,toe);o=skirt(q.x,q.y,a,b,c);vec3 u=skirt(q.x+.10,q.y,a,b,c)-skirt(q.x-.10,q.y,a,b,c),v=skirt(q.x,min(1.,q.y+.03),a,b,c)-skirt(q.x,max(0.,q.y-.03),a,b,c);n=-normalize(cross(u,v));
  float z=mix(b.w,a.z,q.y);vec2 rr=mix(c.xy,b.xy,q.y);vR=vec4(cos(q.x)*rr.x,sin(q.x)*rr.y,z,1.);vS=vec4(q.y,q.x,mix(1.,.90,q.y),b.x);}
 else{float l=clamp((.86-q.z)/.86,0.,1.),sd2=q.y>0.?1.:-1.;o=q;o.x+=sd2*.17*l*cos(TAU*uL)*gG+gLean*max(0.,q.z-.9);if(gSit)o.z-=.86-gH-.09;n=m;}
 if(on!=20)vS.w=on==5||on==6?sd:bent;if(on==7||on==8)vS.z*=mix(.62,1.,smoothstep(-.07,.03,a.y*sd-.10*smoothstep(-.10,-.45,a.z)*-1.));if(on==3||on==4)vS.z*=mix(.60,1.,smoothstep(-.10,.05,a.y*sd-.25*(a.z+.35)));
 vec3 F=vec3(cos(f0.w),0.,-sin(f0.w)),L=vec3(-sin(f0.w),0.,-cos(f0.w));p=f0.xyz+(F*o.x+L*o.y+vec3(0.,1.,0.)*o.z)*gS;n=normalize(F*n.x+L*n.y+vec3(0.,1.,0.)*n.z);
 #ifdef MOVES
 if(pose>0)before=p;
 #endif
 }
 #ifdef MOVES
 movedBy=f7.w>=1.?p-before:fig(8).xyz;
 #endif
 // colours: c1 upper, c2 lower, c3 shoes, c4 accent, c5 hat or bag, skin, hair
 int st=int(f6.w+.5),face=int(f7.y+.5);vec3 c1=unp(f5.x),c2=unp(f5.y),c3=unp(f5.z),c4=unp(f5.w),sk=unp(f6.x),hr=unp(f6.y),c5=unp(f6.z);
 { // two people may have the same cut of clothes, but not the same cloth: its shade is their own, in later years its colour as well
  int hu=(face>>13)&3;if(hu>0){bool one=distance(c1,c2)<.004;vec3 h=fract(abs(gSeed)*vec3(37.7,61.3,93.1)+.17),k=vec3(.57735);float a=(h.x-.5)*(hu==1?.45:6.2);c1=max(vec3(.004),c1*cos(a)+cross(k,c1)*sin(a)+k*dot(k,c1)*(1.-cos(a)));float m=max(c1.r,max(c1.g,c1.b));c1=max(mix(vec3(dot(c1,vec3(.2126,.7152,.0722))),c1,.84),vec3(.13*m));c1*=min(mix(.76,1.18,h.y),.80/m);if(!one&&hu==2&&((st>>14)&1)==1){a=(h.z-.5)*2.6;c2=max(vec3(.004),c2*cos(a)+cross(k,c2)*sin(a)+k*dot(k,c2)*(1.-cos(a)));}c2=one?c1:c2*mix(.74,1.24,fract(h.z*7.));}}
 float up=float(st&31),pat=float((st>>5)&15),low=float((st>>9)&31);
 if(slot>1&&slot<6){vec3 k=vec3(.2126,.7152,.0722);c1=mix(vec3(dot(c1,k)),c1,.80)*.94;c2=mix(vec3(dot(c2,k)),c2,.80)*.94;} // washed and worn many times
 vA=vec4(c1,float(slot));vB=vec4(c2,up);vC=vec4(sk,pat);vD=vec4(c4,f3.w<0.?0.:floor(f7.w)*.5);vE=vec4(abs(gSeed),f7.x,float(face),fract(f7.w)*1.002);
 if(slot==0){vA.rgb=sk;vB=vec4(hr,up);vD.rgb=c4;vC.xyz=vec3(M1.z,M1.w,M0.z);}
 else if(slot==1)vA.rgb=hr;
 else if(slot==4){vA.rgb=c2;vB=vec4(c3,low);vD.rgb=c4;}
 else if(slot==5){bool own=((st>>14)&1)==1;if(own)vA.rgb=c2;vB=vec4(own?c1:c2,up);if(own)vC.w=low;}
 else if(slot==6)vA.rgb=sk;
 else if(slot==7){vA.rgb=c3;vB=vec4(c2,float((st>>15)&3));}
 else if(slot==8){vA.rgb=c5;vB.w=float((st>>17)&1);}
 else if(slot==14)vA.rgb=c5;
 else if(slot==9){vA.rgb=c5;vB.w=on==17?11.:b.w;}
 else if(slot==10){if(up==2.||up==7.){vB.rgb=c1;vA.rgb=vec3(.72,.70,.66);}}
 else if(slot==13){int hem=(st>>18)&3;vB=vec4(hem>0&&((st>>14)&1)==0?c1:c2,float(hem));vD.rgb=hr;}
}
`.replaceAll('PI1','3.14159265')
// ---------------------------------------------------------------- paint: faces, seams, buttons and folds
const PAINT=`
in vec4 vR,vS;flat in vec4 vA,vB,vC,vD,vE;
float PX,HH,HL,DT; // metres per pixel, height of the fine relief drawn so far and of the broad folds, 1 where a button can be drawn and 0 where only its shade is left
vec2 RG; // direction from the middle of the body or limb: folds are read on a ring of it, so that they close behind without a seam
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
// Cloth: broad backs with sharp valleys between them, p counted in folds. The valleys are dark as well, or nothing of them would be left at a distance or in full sun.
float folds(vec2 p){return .70*fold(p)+.22*vnoise(p*1.9+17.)+.14*DT*fold(p*vec2(3.1,2.2)+31.);}
void drape(inout Surf s,inout vec3 c,float f,float amp){HL+=amp*f;float k=min(1.,amp*95.)*mix(.50,1.,smoothstep(.030,.010,PX)),v=1.-smoothstep(.0,.62,f);c*=1.+k*(.05-.21*v);s.ao*=1.-.13*k*v;s.sun*=1.-.13*k*v;} // sun leaves the valleys, the light of the sky still fills most of them
vec3 relief(vec3 N,float h){vec3 a=dFdx(vP),b=dFdy(vP),r=cross(b,N),t=cross(N,a);float k=dot(a,r);return normalize(abs(k)*N-sign(k)*(dFdx(h)*r+dFdy(h)*t));}
// Tile n of a sheet of photographs with so many tiles to the side, as what to multiply a colour with. q: place in the tile, upwards; px: width of a pixel as a share of the tile.
vec3 pic(int sheet,float n,float side,vec2 q,float px){
 float S=float(textureSize(tAlb,0).x)/side,l=clamp(log2(max(px*S*1.5,1e-3)),0.,5.),e=.6*exp2(l)/S;q=clamp(q,e,1.-e);
 return textureLod(tAlb,vec3((vec2(mod(n,side),floor(n/side))+vec2(q.x,1.-q.y))/side,float(${LAYERS.length+ROOMS.length}+sheet)),l).rgb*2.5;
}
// Folds of worn cloth: what is lighter in the photograph also stands higher, the folds only and not the grain of the weave
void worn(inout vec3 c,float n,vec2 q,float size,float k){if(fract(vE.x*23.7)>.5)q.x=1.-q.x;c*=mix(1.,pic(2,n,4.,q,PX/size).r,k);HL+=.0060*k*(pic(2,n,4.,q,max(PX/size,.024)).r-1.);}
vec3 cloth(vec3 c,vec3 d,int k,vec2 q){ // q: metres round the body and up
 float far=smoothstep(.016,.004,PX);
 if(k==0)return c;
 if(k==1)return mix(c,d,mix(.16,ln(mod(q.x,.022)-.011,.0016),far));
 if(k==2)return mix(c,d,mix(.32,(step(.5,fract(q.x/.044))+step(.5,fract(q.y/.044)))*.34,far));
 if(k==3)return mix(c,d,mix(.12,dt(mod(q+vec2(mod(floor(q.y/.036),2.)*.018,0.),.036)-.018,.0055),far));
 if(k==4){for(int l=0;l<2;l++){vec2 g=(q+float(l)*vec2(.026,.031))/.052,o=vec2(hash22(floor(g)+float(l)*7.)-.5)*.5,f=(fract(g)-.5-o)*.052;float a=atan(f.y,f.x)+6.*hash11(floor(g).x*3.+floor(g).y*7.),r=l==0?.0135*(.74+.26*cos(a*5.)):.0085*(.55+.45*cos(a*2.));vec3 e=l==0?d:mix(d,vec3(.10,.14,.07),.7);c=mix(c,e,mix(.28,1.-smoothstep(r,r+.0015+PX,length(f)),far));if(l==0)c=mix(c,vec3(.55,.45,.20),(1.-smoothstep(.003,.0045+PX,length(f)))*far);}return c;}
 if(k==5)return mix(c,d,mix(.4,step(.55,fract(q.y/.052)),far));
 if(k==6)return c*(.86+.28*vnoise(q*230.));
 if(k==7){ // printed on the chest: lines of lettering, a striped sun over hills, a badge, or a small mark on the heart side
  vec2 u=q-vec2(0.,1.235);float e=fract(vE.x*57.31),w=PX*.7+.0003,near=smoothstep(.0075,.0030,PX),m,mean;
  if(e<.34){float r=floor((u.y+.050)/.034),L=.082-.022*fract(e*31.+r*.37),y=u.y+.050-r*.034-.013,x=u.x/.0165,i=floor(x),f=(x-i-.5)*.0165,h=hash12(vec2(i,r)+floor(e*200.)),on=step(0.,r)*step(r,2.)*step(abs(u.x),L)*step(.12,h);
   float g=max(1.-smoothstep(.0016-w,.0016+w,abs(f+.0042)),(1.-smoothstep(.0016-w,.0016+w,abs(f-.0042)))*step(.45,fract(h*7.)));g=max(g,(1.-smoothstep(.0015-w,.0015+w,abs(y-.0095*(floor(h*3.)-1.))))*step(abs(f),.0058));g=max(g,(1.-smoothstep(.0015-w,.0015+w,abs(y-.0095)))*step(abs(f),.0058)*step(.5,fract(h*13.)));m=g*step(abs(y),.0112)*on;mean=.42*step(abs(y),.0112)*on;}
  else if(e<.62){float r=length(u-vec2(0.,.010)),sun=1.-smoothstep(.050-w,.050+w,r),cut=smoothstep(.0028-w,.0028+w,abs(mod(u.y+.002,.0125)-.00625)),hill=.030*abs(fract(u.x*13.+.3)-.5)+.012*abs(fract(u.x*31.)-.5)-.052;m=max(sun*mix(1.,cut,step(u.y,.012)),(1.-smoothstep(hill-w,hill+w,u.y))*step(-.064,u.y)*step(abs(u.x),.072));m*=smoothstep(hill+.0045-w,hill+.0045+w,u.y)+step(u.y,hill+.0005);mean=max(sun*.72,step(u.y,hill)*step(-.064,u.y)*step(abs(u.x),.072));}
  else if(e<.82){float r=length(u),a=atan(u.y,u.x);m=(1.-smoothstep(.0035-w,.0035+w,abs(r-.056)))+(1.-smoothstep(.0014-w,.0014+w,abs(r-.047)));float s=.020+.016*(.5+.5*cos(a*5.-1.57));m=max(m,1.-smoothstep(s-w,s+w,r));mean=.45*step(r,.060);}
  else{u-=vec2(.058,.030);float r=length(u);m=max(1.-smoothstep(.0100-w,.0100+w,r)-(1.-smoothstep(.0042-w,.0042+w,length(u-vec2(.003,.002)))),(1.-smoothstep(.0012-w,.0012+w,abs(u.y+.0165)))*step(abs(u.x),.014));mean=.55*step(r,.011);}
  return mix(c,d,sat(mix(mean,m,near)));}
 return mix(c,d,step(q.y,1.13));
}
// Shade under the jaw: how much of the sun reaches skin at height z above the chin. Face, neck and the throat in an open neckline read it from here, so that no seam shows between them.
float jaw(vec3 p,float z,float turned){float up1=max(0.,uSunDir.y)/max(.12,length(uSunDir.xz))/max(.30,turned),k=smoothstep(-.012,.030,p.x),e=mix(.030,.0015+11.*min(p.y*p.y,.0026),k),h=mix(.013,.036,k)*up1;return 1.-.94*smoothstep(e+.006,e-.006,z)*smoothstep(e-h-.016,e-h+.010,z)*step(uSunDir.y,.9);}
void face(inout Surf s){
 vec3 p=vR.xyz,c=vA.rgb,hair=vB.rgb;float z=p.z-1.468,y=p.y,a=abs(y),fr=smoothstep(.012,.04,p.x),nr=vD.w,age=vE.y,sd=vE.x;int f=int(vE.z+.5);bool fem=(f&16)>0;
 c*=1.+.10*(vnoise(p.yz*46.+sd*50.)-.5);
 float red=(fem?.45:.28)*fr*exp(-sq((a-.044)*34.)-sq((z-.080)*34.))+.25*fr*exp(-sq(y*62.)-sq((z-.077)*55.))+.16*smoothstep(.066,.074,a)*(1.-fr);c*=mix(vec3(1.),vec3(1.08,.80,.74),red);
 s.rough=.52-.06*fr*exp(-sq(y*30.)-sq((z-.155)*40.));s.f0=.028;s.trans=.06*(1.-.7*smoothstep(.070,.076,a));
 if((f&8)>0)c=mix(c,c*vec3(.74,.77,.82),.16*fr*smoothstep(.074,.060,z)*smoothstep(-.012,.004,z)*(1.-.5*exp(-sq((z-.047)*150.)-sq(y*45.))));
 { // the sun does not reach under the jaw, nor under the brim of a hat: how far down their shadows go depends on its height
  int ht=(f>>10)&7;float up1=max(0.,uSunDir.y)/max(.12,length(uSunDir.xz))/max(.30,vS.w);s.sun*=jaw(p,z,vS.w);
  if(ht>0&&ht<5){float zb=ht==1?.128:ht==2?.156:ht==3?.186:.166,h1=(ht<3?.026:ht==3?.066:.105)*up1;s.sun*=1.-.92*smoothstep(zb-h1-.007,zb-h1+.007,z);c*=1.-(ht<3?.14:.26)*fr*smoothstep(.060,.150,z);}
 }
 
 c*=1.-.20*mix(1.,.55,smoothstep(.0,.05,-z))*smoothstep(.010,-.010,z-11.*min(y*y,.0026)*smoothstep(-.012,.030,p.x)); // the throat lies in the shade of the jaw
 if(fr>.0&&z>-.01){
  // a photographed face: eyes, brows, nose and mouth with their shades lie where the relief of the head has them (tools/textures/photo/people.py); from afar brows and lids run together, so they are drawn lighter
  bool kid=age<.1;float row=kid?3.:fem?(age<.4?0.:age<.75?1.:2.):age<.35?0.:age<.62?1.:age<.82?2.:3.,one=floor(fract(sd*17.3)*(kid?2.:4.))+(kid&&!fem?2.:0.);
  c*=mix(vec3(1.),pow(pic(fem||kid?1:0,row*4.+one,4.,vec2(.5+y*(fract(sd*29.1)<.5?-1.:1.)/.16,z/.16),PX/.16),vec3(mix(1.,.72,smoothstep(.0020,.0055,PX)))),fr);
  // a blink every few seconds, wet eyes, painted lips
  vec2 e=vec2(a-.0312,z-.1182);float w=1.-sq(e.x/.0150),in1=up(e.y,.0056*w)*up(-.0044*w,e.y)*step(0.,w)*fr*DT,shut=step(.962,fract(uTime*.21+sd*13.));
  c=mix(c,vA.rgb*(.78-.55*ln(e.y+.0040*w,.0007)),in1*shut);s.rough=mix(s.rough,.14,in1*(1.-shut));s.trans*=1.-in1;
  float mw=1.-sq(y/.0235),lip=up(z,.0462+.0056*mw)*up(.0462-.0072*mw,z)*step(0.,mw)*DT;if((f&4)>0)c*=mix(vec3(1.),vec3(.80,.36,.36),lip*.75);s.rough=mix(s.rough,.42,lip);
  if((f&32)>0){float full=fract(sd*6.71),m=(1.-smoothstep(.60,1.,abs(y)/mix(.020,.033,full)))*smoothstep(.0520-.0045*full,.0550-.0040*full,z+.22*max(0.,a-.012))*smoothstep(.0650,.0610,z+.10*a);c=mix(c,hair*(.8+.5*vnoise(p.yz*vec2(1100.,300.))),m*.88);HH+=.0015*m;}
  // age: folds beside the nose, lines on the brow, softer eyes
  float old=smoothstep(.35,1.,age);HH-=old*(.0011*exp(-sq((a-.019-.30*(.072-z))*230.))*smoothstep(.036,.048,z)*smoothstep(.080,.070,z)+.0005*sin(z*950.)*smoothstep(.142,.150,z)*smoothstep(.176,.168,z)*exp(-sq(y*24.)));
  c*=1.-old*.12*exp(-sq((a-.021-.30*(.072-z))*200.))*smoothstep(.036,.048,z)*smoothstep(.080,.070,z);
 }
 if(a>.071&&DT>0.){float r=smoothstep(.071,.0745,a)*DT;vec2 e=vec2(p.x+.002-.10*(z-.092),z-.0905);float g=exp(-sq(e.x/.0072)-sq(e.y/.0125));float rim=exp(-sq((length(e/vec2(.0125,.0225))-.80)*7.)),fossa=exp(-sq((length((e-vec2(-.001,.004))/vec2(.0085,.0150))-.75)*5.));c*=1.-r*(.50*g+.26*fossa);HH+=r*(.0016*rim-.0050*g-.0012*fossa);s.ao*=1.-.45*r*g;c*=mix(vec3(1.),vec3(1.02,.82,.77),r);}
 // hair close to the scalp, so that no gap shows under the hair patch and distant heads have it at all
 float d=degrees(atan(y,p.x));d=abs(d);float hl=(f&64)>0?mix(mix(.172,.055,smoothstep(38.,66.,d)),.018,smoothstep(66.,100.,d)):mix(mix(.190,.112,smoothstep(14.,74.,d)),mix(.124,.056,smoothstep(104.,136.,d)),smoothstep(78.,90.,d))-.006;
 if((f&128)==0)c*=1.-.20*fr*smoothstep(hl-.030,hl-.002,z);
 if((f&128)==0){float m=smoothstep(hl-.006-PX*.4,hl+.007+PX*.4,z+.012*DT*(vnoise(vec2(d*1.6,z*60.))-.5));c=mix(c,hair*(1.+.5*smoothstep(.17,.22,z)),m*.96);s.rough=mix(s.rough,.45,m);s.trans*=1.-m;}
 if((f&1)>0){float m=up(z,.094-.45*max(0.,a-.030))*up(-.010,z)*smoothstep(-.012,.004,p.x);vec3 k=sd<.62?vec3(.42,.60,.72):sd<.86?vec3(.72):vec3(.03);c=mix(c,k,m);s.rough=mix(s.rough,.85,m);s.trans*=1.-m;}
 // a closed collar: the knot of the tie sits in its opening, linen beside it
 int up0=int(vB.w+.5);if((up0==2||up0==7)&&p.x>.0&&z<-.012){float kn=up(a,.0135+.10*(z+.052))*(1.-smoothstep(-.021,-.018,z));bool tied=!(up0==7&&fem);float in0=smoothstep(-.014,-.020,z);
  c=mix(c,vec3(.62,.60,.56)*(.55+.45*smoothstep(.0,.016,a-.012)),in0);if(tied){c=mix(c,vD.rgb*(.80+.25*vnoise(vec2(y*90.+z*130.,2.))),kn*in0);c*=1.-.35*in0*ln(a-(.0135+.10*(z+.052)),.0008);}s.rough=mix(s.rough,.88,in0);s.trans*=1.-in0;}
 if((f&2)>0&&nr<.9&&PX<.012){vec2 g=vec2(a-.0325,z-.1170);bool rnd=(f&32768)>0||fract(sd*5.3)<.45;float r=rnd?abs(length(g)-.0212):abs(max(abs(g.x)-.0225,abs(g.y)-.0165));c=mix(c,vec3(.02),.70*fr*(1.-smoothstep(.0008,.0008+PX*1.4,r)));c=mix(c,vec3(.02),.55*step(.054,a)*(1.-smoothstep(.0008,.0008+PX*1.4,abs(z-.1265))));}
 s.alb=c;
}
// Upper garments by style: 0 knit, 1 shirt, 2 suit, 3 frogs down the front, 4 closing at the side, 5 nurse with sash, 6 nurse with belt,
// 7 white coat, 8 safety vest, 9 zip, 10 pyjamas, 11 singlet, 12 scrubs, 13 dress, 14 khaki uniform, 15 open jacket over a shirt, 16 polo, 17 gown
void trunk(inout Surf s){
 vec3 p=vR.xyz,c=vA.rgb,lo=vB.rgb,sk=vC.rgb,d=vD.rgb;int st=int(vB.w+.5),pt=int(vC.w+.5);float m=vR.w,nr=vD.w,sd=vE.x,y=p.y,z=p.z,an=atan(p.y,p.x)*.155,f=smoothstep(.0,.03,p.x),w=step(.5,m);vec2 q=vec2(mix(an,p.x<0.?sign(y)*.487-y*1.25:y*1.25,smoothstep(1.24,1.33,z)),z);bool fem=(int(vE.z+.5)&16)>0;
 vec3 cc=cloth(c,d,pt,q);s.rough=.88;
 { // the cloth hangs in long folds from chest and shoulder blades, is drawn from the armpits toward the waist and gathers above a belt
  float soft=(st==2||st==7?.75:st==15||st==17||st==3||st==4?1.15:st==11||st==0||st==13?.8:1.)*(m>1.1?smoothstep(1.050,1.17,z):1.),be=exp(-sq((z-1.085)*(st==2||st==7||st==3?5.:8.)));
  drape(s,cc,folds(RG*2.+vec2(1.3*sin(z*6.+sd*9.)+sd*23.,z*3.4+sd*31.)),.0050*soft*(.40+.60*smoothstep(1.36,1.14,z)));
  float ay=abs(y),ar=exp(-sq((ay-.115)*13.)-sq((z-1.24)*7.));drape(s,cc,folds(vec2((z*.80-ay*(.60+.12*sign(y)))*(17.+3.*sign(y))+sd*13.+sign(y)*2.3,(ay*.8+z*.6)*3.+sign(y)*7.)),.0050*soft*ar);
  drape(s,cc,folds(vec2((z*.95+y*(.10+.35*sign(y)))*(17.-2.*sign(y))+sd*5.,(abs(y)-z*.35)*6.+sign(y)*9.)),.0045*soft*be*smoothstep(.002,.035+PX*2.,ay));HH+=.0011*vnoise(RG*5.3+vec2(0.,z*26.));cc*=.95+.12*vnoise(RG*1.1+vec2(sd*3.,z*6.));
  worn(cc,(st==2||st==7||st==15||st==9?2.:st==3||st==4||st==17?3.:st==0||st==11||st==12||st==13||st==16?0.:1.)+(p.x>0.?0.:4.),vec2(.5+y/.40,(z-.94)/.49),.40,st==8?.6:1.);}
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
  vec3 shirt=st==15?d:vec3(.72,.70,.66);float tie=st==15?0.:up(abs(y),.017+.012*smoothstep(1.42,1.10,z))*step(z,1.46);int fl=int(vE.z+.5);if(st==7&&fem||(fl&65536)>0)tie=0.;
  float le=abs(y)-lap;HH+=.0026*(1.-f*step(0.,v)*(1.-smoothstep(hw-.001-PX*3.,hw+.001+PX*3.,abs(y))))*ed*(1.-smoothstep(-.0035-PX*2.,.0035+PX*2.,le))+.0016*op*tie;cc*=1.-ed*(1.-op)*smoothstep(.97,.90,v)*(.42*exp(-max(le,0.)/.0065)*smoothstep(-.0008-PX,.0004,le)+.10*smoothstep(-.010,.0,le)*step(le,0.)); // the lapel lies on the coat and shades it
  float nt=ed*(1.-op)*ln(z-1.325-(abs(y)-hw)*.35,.0012+.3*PX)*step(abs(y),lap)*smoothstep(hw+.012,hw+.022,abs(y));cc*=1.-.40*nt;
  cc=mix(cc,mix(shirt*(1.-.25*smoothstep(hw-.022,hw,abs(y))),d*(.85+.3*vnoise(vec2(y*90.+z*130.,2.))),tie),op);
  if((fl&131072)>0)cc=mix(cc,vec3(.66,.64,.60),f*up(abs(y-.086),.0165)*up(abs(z-1.264-.22*(y-.086)),.0040+.004*sq(cos(y*150.))));if((fl&65536)>0)for(int i=0;i<2;i++)cc*=1.-.35*op*dt(vec2(y,z-1.36+.075*float(i)),.0048);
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
 if(st==12||st==0||st==16||st==13||st==8){float deep=st==12?.115:st==13?.085:st==16?.05:.030,v=(1.452-z)/deep,op=f*step(z,1.46)*smoothstep(1.,.96,v)*up(abs(y),(st==13?.074:.056)*(1.-pow(clamp(v,0.,1.),st==12?1.:2.)));vec3 in1=st==0&&sd<.0?d:sk;cc=mix(cc,in1,op);cc*=1.-.22*f*ln(abs(y)-(.062)*(1.-pow(clamp(v,0.,1.),2.)),.0012)*step(v,1.)*(st==13?0.:1.);if(st==12){vec2 k=vec2(y-.085,z-1.225);cc*=1.-.25*f*seam(k,vec2(.05,.055));}s.rough=mix(s.rough,.55,op);cc*=mix(1.,.89,op);s.sun*=mix(1.,jaw(p,z-1.468,vS.w),op);}
 if(st==17){float b=ln(z-1.055,.0065),k=f*max(ln(y-.05-.4*(1.055-z),.004),ln(y-.03+.2*(1.055-z),.004))*step(z,1.055)*step(.97,z);HH+=.0022*max(b,k);cc*=1.-.18*b-.12*k-.22*ln(z-1.418,.0012);}
 if(st==14){cc=mix(cc,vec3(.035,.022,.014),bx(vec2(0.,z-1.045),vec2(1.,.020)));cc=mix(cc,vec3(.30,.22,.08),f*bx(vec2(y,z-1.045),vec2(.022,.019)));}
 HH+=.0015*min(but,1.);cc=mix(cc,bc,min(but,1.)*.85);
 // straps of a rucksack or a shoulder bag
 int fl=int(vE.z+.5);if((fl&256)>0){float b=ln(abs(y)-.108,.020)*f*step(1.10,z);cc=mix(cc,vec3(.03),b);HH+=.004*b;}
 if((fl&512)>0){float b=ln((y+.17)*.72-(z-1.03)*.55,.013)*step(-.19,y)*step(1.02,z);cc=mix(cc,vec3(.035,.022,.016),b);HH+=.003*b;}
 // trousers above the leg patches, with belt
 vec3 tr=lo;{tr*=1.-.30*f*ln(y,.0010)*step(z,1.02);if(w<.5)drape(s,tr,folds(vec2((abs(y)*.8+z*.7)*16.+sd*7.,z*5.)),.0070*smoothstep(.80,.91,z));if(!fem){float b=bx(vec2(0.,z-1.012),vec2(1.,.016));tr=mix(tr,vec3(.020,.014,.011),b);tr=mix(tr,vec3(.40,.36,.26),f*bx(vec2(y,z-1.012),vec2(.018,.015))*step(.4,sd));}}
 s.alb=mix(tr,cc,w);
 s.ao*=1.-.40*smoothstep(.105,.165,abs(y))*smoothstep(1.36,1.27,z)*smoothstep(.84,1.00,z);s.ao*=mix(.58,1.,smoothstep(1.462,1.400,z+.02*f)); // in the shade of the arms, and of the chin
}
void surface(inout Surf s){
 float fade=vE.w;if(fade<1.&&fract(ign(gl_FragCoord.xy)+uScene.w*.61803399)>fade)discard;
 int slot=int(vA.w+.5),kind=int(vB.w+.5);float nr=vD.w,sd=vE.x;PX=clamp(length(pxOf(vR.xyz))*.55,1.5e-4,.05);HH=HL=0.;DT=smoothstep(.0090,.0030,PX);vec3 p=vR.xyz;RG=p.xy/max(length(p.xy),1e-4);s.ao=vS.z;s.rough=.87;s.alb=vA.rgb;
 if(slot==0)face(s);
 else if(slot==2)trunk(s);
 else if(slot==1){float n=mix(.5,vnoise(vec2(vS.y*170.+sd*40.,vS.x*5.)),DT),n2=vnoise(vec2(vS.y*mix(22.,64.,DT)+sd*9.+vS.x*3.,vS.x*4.));if(vR.w<.46&&vR.w<.70*vnoise(vec2(vS.y*300.,vS.x*14.)))discard;float e=smoothstep(.12,.62,dot(s.n,normalize(cameraPosition-vP)));float hp=pic(3,lum(vA.rgb)>.10?3.:(int(vE.z+.5)&16)==0?1.:sd<.35?2.:0.,2.,abs(fract(vec2(vS.y*2.4+sd*3.,vS.x*1.1+.05))*2.-1.),PX/.11).r;s.alb=vA.rgb*(.62+.40*n2)*mix(1.,hp,.85);n=mix(n,sat(hp*.5),.7);{int fl=int(vE.z+.5);if((fl&16)==0&&vE.x<.75){float z=p.z-1.468,pt=ln(p.y*sign(vE.x-.38)-.034-.03*(z-.18),.0006)*smoothstep(.172,.190,z)*step(p.x,.09)*step(-.055,p.x)*DT;s.alb=mix(s.alb,vec3(.16,.10,.075),pt*.22);HH-=.0006*pt;}}HH+=(.0024*n+.0030*n2)*e;if(e<.35&&hp<.80-1.6*e&&DT>.5)discard;s.rough=mix(.82,.66-.12*sat(hp-.6)+.10*n2,e);s.f0=.034;s.ao*=mix(.75,1.,n2)*mix(.35,1.,e);} // toward the outline single hairs stand up and swallow the light of the sky
 else if(slot==3){ // sleeves, or bare arm below them
  float m=step(.5,vR.w);vec3 sl=kind==8||kind==15&&false?vD.rgb:vA.rgb;int pt=int(vC.w+.5);if(pt!=7&&pt!=8)sl=cloth(sl,vD.rgb,pt,vec2(atan(p.y,p.x)*.055,p.z));
  if(kind==11)m=0.;
  if(m>.5){ // sleeves lie in slanting rings, close together in the bend of the elbow and above the cuff
   float an=atan(p.y,p.x),el=exp(-sq((p.z+.285)*8.5)),k=(kind==2||kind==7||kind==15||kind==17?.95:kind==0||kind==16||kind==11?.6:.85);
   drape(s,sl,folds(RG*.8+vec2(sd*5.+p.z*5.,p.z*(10.+7.*el))),k*(.0036+.0045*el*(.35+min(1.,vS.w))+.0040*smoothstep(-.40,-.50,p.z)));drape(s,sl,folds(RG*1.9+vec2(sd*3.,p.z*2.6)),.0045*k);HH+=.0010*vnoise(RG*4.+vec2(0.,p.z*40.));sl*=.95+.12*vnoise(RG+vec2(sd*9.,p.z*8.));
   worn(sl,kind==2||kind==7||kind==15||kind==17?9.:8.,vec2(fract(an/PI+.5),1.+p.z/.54),.13,.95);}
  if(kind==17){sl=mix(sl,vec3(.60,.59,.55),step(p.z,-.485));HH+=.0008*step(p.z,-.485)*sin(atan(p.y,p.x)*40.);}
  if(kind==1||kind==6){sl*=1.-.22*ln(p.z+.478,.0007);HH+=.0010*m*step(p.z,-.478);}
  if(kind==2||kind==15&&p.z<-.4){sl=mix(sl,vec3(.70,.68,.64),step(p.z,-.527)*step(.5,vS.z));}
  if(kind==4||kind==3)sl=mix(sl,vD.rgb,step(p.z,-.515)*step(-.53,p.z)*.0);
  s.alb=mix(vC.rgb*mix(vec3(1.),vec3(1.05,.88,.84),exp(-sq((p.z+.285)*16.))*.5),sl,m);s.rough=mix(.52,.87,m);s.f0=mix(.028,.04,m);s.trans=.08*(1.-m);if(m<.5)HH+=.0006*vnoise(p.xz*70.);
 }
 else if(slot==4){ // 0 plain, 1 crease, 2 crease and turn-ups, 3 jeans, 4 socks to the ankle, 5 bare, 6 white stockings, 7 rolled, 8 side stripe, 9 striped, 10 fine stockings, 11 long socks
  float m=vR.w,an=atan(p.y,p.x);vec3 c=vA.rgb;bool cl=m>.5;
  if(cl){
   if(kind==3){c*=.82+.30*vnoise(p.xz*vec2(24.,9.))+.18*smoothstep(-.10,-.30,p.z)*smoothstep(-.42,-.25,p.z)*smoothstep(.0,.05,p.x);c*=.94+.12*vnoise(vec2(p.x+p.y,p.z)*700.);c*=1.-.30*ln(p.x-.004,.0010)*step(.03,abs(p.y));c=mix(c,vec3(.32,.20,.08),.40*ln(p.x-.0105,.0006)*step(.03,abs(p.y)));}
   if(kind==9)c=cloth(c,vD.rgb,1,vec2(an*.07,p.z));if(kind==8)c=mix(c,vec3(.65),ln(p.x,.009)*step(0.,abs(p.y)-.02));
   {float kn=exp(-sq((p.z+.43)*7.)),hm=smoothstep(-.58,-.78,p.z),hp=smoothstep(-.26,-.06,p.z); // long folds down the leg, slanting ones from the crotch, rings behind the knee and where the hem rests on the shoe
    drape(s,c,folds(RG*.95+vec2(sd*7.+p.z*2.2,p.z*2.4)),.0034);drape(s,c,folds(RG*.8+vec2(sd*3.,p.z*(8.+(kind==3?7.:3.)*hm))),.0024+(kind==3?.0036:.0010)*hm+.0048*kn*(.2+min(1.,vS.w))+.0060*hp);c*=.95+.12*vnoise(RG*1.5+vec2(sd*11.,p.z*6.));c*=mix(1.,.72,hp);
    worn(c,kind==3?(p.x>0.?10.:11.):kind==1||kind==2||kind==8||kind==12?12.:13.,vec2(fract(an/PI+.5),1.+p.z/.82),.20,.95);
    if(kind==1||kind==2){float cr=exp(-sq(p.y*90.));HH+=.0020*cr;c*=1.+.05*cr;}if(kind==2){HH+=.0022*step(p.z,-.762);c*=1.-.25*ln(p.z+.762,.0010);}if(kind==7){HH+=.0030*step(p.z,-.55);}if(kind==12){HH+=.0022*step(p.z,-.712)+.0020*exp(-sq(p.y*90.));c*=1.-.25*ln(p.z+.712,.0010);}}
  }else if(m>-.5){c=vC.rgb;s.rough=.55;s.f0=.028;s.trans=.06;if(kind==6){c=vec3(.66,.64,.60);s.rough=.8;}if(kind==10)c*=vec3(.86,.80,.76);float so=kind==4?-.72:kind==11||kind==12?-.47:-9.;if(p.z<so){c=(kind==12?lum(vA.rgb)>.42:sd<.6)?vec3(.62,.60,.56):vec3(.03,.03,.04);s.rough=.9;HH+=.0006*sin(an*60.);}c*=1.-.14*exp(-sq((p.z+.43)*18.))*step(.0,p.x);c*=1.-.10*smoothstep(.02,-.04,p.x);c*=mix(1.,.66,smoothstep(-.47,-.30,p.z));}
  else{c=vB.rgb;s.rough=.5;}
  s.alb=c;
 }
 else if(slot==5){
  float a=vS.x,th=atan(p.y,p.x);int pt=int(vC.w+.5);vec3 c=cloth(vA.rgb,vD.rgb,pt==7||pt==8?0:pt,vec2(th*.17,p.z));
  { // wide skirts fall in pleats that open toward the hem, narrow ones are drawn across the hips and hang almost smooth
   float wide=sat((vS.w-.13)*14.),jo=smoothstep(0.,.13,a);drape(s,c,folds(RG*mix(2.3,3.1,wide)+vec2(sd*11.+.5*sin(p.z*6.+sd*20.),p.z*1.3)),(.0055+.0115*wide)*(.35+.65*a)*jo);drape(s,c,folds(RG*1.1+vec2(p.z*4.*clamp(p.y*14.,-1.,1.),p.z*7.+sd*9.)),.0062*(1.-.75*a)*(1.-.4*wide)*jo);
   c*=.95+.12*vnoise(RG*2.+vec2(sd*5.,p.z*5.));c*=1.-.20*ln(a-.962,.004)*DT;worn(c,wide>.5?14.:15.,vec2(fract(th/PI+.5),1.-a),.30,.95);}
  if(kind==4){float e=ln(p.x,.0022)*step(a,1.)*step(.62,a)*step(.06,abs(p.y));c=mix(c,vD.rgb,max(e,ln(a-.985,.008)));c*=1.-.5*ln(p.x-.004,.0014)*step(.62,a)*step(.06,abs(p.y));}
  if(kind==6||kind==5||kind==1){c*=1.-.20*ln(p.y-.0165,.0007)*step(0.,p.x)*step(kind==5?2.:0.,1.);if(kind==6){float b=dt(vec2(p.y,mod(p.z-1.075,.088)-.044),.0052)*step(0.,p.x);HH+=.0014*b;vec2 k=vec2(abs(p.y)-.105,p.z-.93);c*=1.-.25*seam(k,vec2(.06,.075))*step(0.,p.x);}}
  if(!gl_FrontFacing)s.ao*=.35;s.ao*=1.-.40*smoothstep(.105,.165,abs(p.y))*smoothstep(.84,1.00,p.z);s.alb=c;s.rough=kind==4?.62:.88;
 }
 else if(slot==6){s.alb=vA.rgb*mix(vec3(1.),vec3(1.06,.84,.79),.35*smoothstep(-.06,-.12,p.z));s.rough=.52;s.f0=.028;s.trans=.10;if(nr<.6){float g=smoothstep(-.088,-.100,p.z)*step(abs(p.x),.03)*DT;float k=ln(abs(abs(p.x)-.0095)-.0095,.0010)*g;s.alb*=1.-.42*k;}else{HH+=.0006*vnoise(p.xz*160.);s.alb*=1.+.10*(vnoise(p.xz*70.)-.5);}}
 else if(slot==7){vec3 c=vA.rgb;bool pale=(kind&1)==1,op=(kind&2)==2;float so=step(p.z,-.0665+(p.x<-.01?.004:0.));s.rough=.42;s.f0=.045;
  if(kind==3){ // bare feet, many of them in straw sandals or on wooden clogs
   float q=-p.y*vS.w,few=min(1.,.0045/PX),toe=smoothstep(.128,.142,p.x+q*.35)*step(-.069,p.z),gap=max(max(ln(q-.0165,.0010),ln(q-.0030,.0009)),max(ln(q+.0095,.0009),ln(q+.0205,.0008)))*toe*few;
   c*=mix(vec3(1.),vec3(.95,.82,.75),smoothstep(-.02,-.06,p.z))*mix(.62,1.,smoothstep(-.076,-.050,p.z))*(.92+.16*vnoise(p.xy*60.+sd*9.));c*=1.-.5*gap;HH-=.0016*gap;s.rough=.66;s.f0=.028;s.trans=.05;so=0.;
   if(sd<.42){vec2 a=vec2(.137,.0165),u=vec2(p.x,q)-a,b1=vec2(-.097,.0195),b2=vec2(-.097,-.0525);float v=min(length(u-b1*sat(dot(u,b1)/dot(b1,b1))),length(u-b2*sat(dot(u,b2)/dot(b2,b2)))),k=max(max(ln(v,.0030),ln(p.z+.044,.0030)*step(p.x,.040))*few,step(p.z,-.0605));
    c=mix(c,vec3(.30,.215,.105)*(.75+.5*vnoise(vec2(p.x*220.,p.z*300.))),k);HH+=.0020*k;s.trans*=1.-k;s.rough=mix(s.rough,.9,k);}
   else if(sd<.68){float k=smoothstep(.078-PX,.078+PX,p.x)*(1.-smoothstep(.126-PX,.126+PX,p.x))*step(-.060,p.z);c=mix(c,vec3(.030,.028,.028),k);HH+=.0020*k;c=mix(c,vec3(.27,.175,.090),step(p.z,-.0575));s.trans*=1.-k;}}
  else if(op){float t=up(-.052+.012*smoothstep(.05,.10,p.x)+.02*smoothstep(-.02,-.05,p.x),p.z)*step(p.x,.098);c=mix(c,vC.rgb*vec3(.95,.88,.84),t);}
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
  else if(kind==6){ // newsprint: five columns to the page, headings between them, a title over the right page, one picture on the left, the fold
   vec2 q=vec2(abs(p.y),p.z);float in1=step(.013,q.x)*step(q.x,.256)*step(abs(q.y),.187),cx=(q.x-.013)/.0486,row=floor(q.y/.047),h=hash12(vec2(floor(cx*.5)+7.*step(0.,p.y),row)+sd*31.),near=smoothstep(.0030,.0008,PX);
   float ink=step(.07,fract(cx))*step(fract(cx),.93)*mix(.30,step(.42,vnoise(vec2(p.y*640.,floor(q.y*240.)*7.)))*step(.34,fract(q.y*240.)),near);
   if(h<.30&&fract(q.y/.047)>.62)ink=step(.10,fract(cx*.5))*mix(.52,step(.38,vnoise(vec2(p.y*150.,row*9.+3.))),near);
   float t=bx(vec2(p.y-.135,q.y-.166),vec2(.118,.021)),im=bx(vec2(p.y+.150,q.y-.075),vec2(.071,.050));
   ink=mix(ink,bx(vec2(p.y-.135,q.y-.167),vec2(.080,.011))*mix(.6,step(.34,vnoise(vec2(p.y*95.,3.))),near),t);ink=mix(ink,.30+.55*vnoise(p.yz*38.+sd*9.),im);
   c=mix(vec3(.61,.575,.495),vec3(.075,.072,.068),ink*in1);c*=1.-.30*exp(-abs(p.y)*190.);s.trans=.20;s.rough=.85;HH+=.0006*vnoise(p.yz*24.);}
  else if(kind==7){float a=atan(p.y,p.x);c=vec3(.36,.25,.11)*(.62+.5*vnoise(vec2(a*30.,p.z*160.)))*(.75+.25*sin(a*44.)*sin(p.z*420.));HH+=.0016*sin(a*44.)*sin(p.z*420.);}
  else if(kind==8){c=vec3(.012);s.rough=.18;float t=step(.0245,abs(p.y))*bx(vec2(p.x,p.z+.105),vec2(.032,.069));s.emit+=vec3(.50,.62,.85)*t*(.05+.5*uScene.y)*uEmit;}
  else if(kind==10){float r=length(p-vec3(.19,0.,-.085)),k=pow(sat(1.-r/.05),1.4)*(.45+.55*step(.25,hash11(floor(uTime*24.)+sd*70.)));s.emit+=vec3(14.,18.,30.)*k;if(ign(gl_FragCoord.xy)>k)discard;}
  else if(kind==11||kind>20){float r=length(p.xz)/.335,a=atan(p.z,p.x);float k=step(.90,r)+step(.80,r)*step(r,.845)+step(r,.10)+ln(sin(a*7.),.10)*step(r,.9);if(r>1.||k<.5)discard;c=r>.90?vec3(.018):vec3(.50);s.metal=r>.90?0.:.8;s.rough=r>.9?.8:.35;}
  else if(kind==14){c=mix(vec3(.60,.39,.29),vec3(.012,.009,.008),smoothstep(2.6,2.3,vS.x-.5*step(0.,p.x)));s.f0=.028;s.trans=.1;} // a baby's head, hair on top
  else if(kind==15){float h=fract(sd*7.7);c=h<.25?vec3(.34,.055,.05):h<.45?vec3(.06,.10,.22):h<.7?vec3(.55,.50,.40):vec3(.42,.47,.52);c=cloth(c,h<.45?vec3(.55,.46,.30):vec3(.30,.33,.40),int(1.+fract(sd*3.3)*4.),vec2(atan(p.y,p.x)*.14,p.z));drape(s,c,folds(vec2(p.y*17.+sd*5.,(p.z+p.x)*13.)),.0075);s.rough=.9;}
  else if(kind==17){float h=fract(sd*7.7);c=mix(h<.7?vec3(.36,.27,.155):vec3(.11,.145,.22),vec3(.50,.44,.33),.25*fract(sd*13.1))*(.78+.40*vnoise(vec2(p.x*9.,p.y*14.)+sd*7.))*(.90+.20*vnoise(p.xy*260.));drape(s,c,folds(vec2(p.x*15.+sd*5.,(p.z+p.y)*11.)),.0085);s.rough=.95;}
  else if(kind==16){float a=atan(p.y,p.x);if(max(ln(sin(a*13.),.16+PX*8.),max(ln(p.z+.36,.004),ln(p.z+.22,.004)))<.4)discard;c=vec3(.26,.15,.07);s.rough=.6;}
  else if(kind==18){vec2 q=p.xy-vec2(p.x>0.?.82:-.82,0.);float h=fract(sd*13.7+(p.x>0.?0.:.41)),m=p.x>0.?.4:1.5,d1=9.,d2=9.,id=0.; // cabbages, white radishes, oranges or taro
   for(int i=0;i<11;i++){float fi=float(i),a=i<7?fi*.8976+m:fi*1.5708+m*2.3-1.5708*7.,e=distance(q,(i<7?.103:.046)*vec2(cos(a),sin(a)))+(i<7?.018:0.);if(e<d1){d2=d1;d1=e;id=fi;}else d2=min(d2,e);}
   float j=hash11(id*7.3+floor(h*50.));c=h<.34?mix(vec3(.17,.27,.075),vec3(.42,.47,.24),smoothstep(.05,.0,d1)*.6+.3*j):h<.58?mix(vec3(.60,.58,.50),vec3(.30,.40,.14),step(.72,j)):h<.80?vec3(.62,.25,.035)*(.8+.4*j):vec3(.24,.16,.10)*(.75+.5*j);
   c*=(.88+.24*vnoise(p.xy*90.+id*5.))*mix(.42,1.,smoothstep(.0,.016,d2-d1));HH+=.010*smoothstep(.0,.02,d2-d1);s.rough=h>.58&&h<.80?.5:.7;}
  else if(kind==13){float g=vnoise(p.xy*38.);c=mix(vec3(.05,.115,.03),vec3(.20,.29,.10),g*.7+.3*vnoise(p.yx*120.));HH+=.006*g;}
  else if(kind==12){c=vec3(.33,.22,.115)*(.92+.16*vnoise(p.yz*30.));c=mix(c,vec3(.42,.36,.25),ln(p.y,.028)*step(.0,abs(p.z)));}
  else{s.rough=.55;HH+=.0010*vnoise(p.yz*40.);}
  s.alb=c;if(!gl_FrontFacing)s.ao*=.5;
 }
 else if(slot==10){s.alb=vA.rgb;if(vS.x>19.){s.alb=vD.rgb*(.80+.30*vnoise(p.yz*vec2(260.,60.)))*(1.-.35*exp(-sq((abs(p.y)-.0095)/.0022)));s.ao*=.9;}else if((kind==2||kind==7)&&vS.x>6.01){if(vS.x<6.49)discard;s.alb=vB.rgb*(.94+.12*vnoise(p.yz*130.));s.alb*=1.-.22*exp(-max(0.,vS.x-6.5)*1.6);}else if(kind==4||kind==3)s.alb=mix(s.alb,vD.rgb,smoothstep(3.1,3.4,vS.x)*step(vS.x,5.2)*(kind==4?.9:0.));s.alb*=1.-.25*ln(vS.x-4.6,.10)*(kind==4||kind==3?0.:1.);HH+=.0004*vnoise(p.yz*90.);}
 else if(slot==11){vec3 c=sd<.62?vec3(.42,.60,.72):sd<.86?vec3(.72):vec3(.03);float z=p.z-1.468;HH+=.0016*abs(sin(z*150.))*step(.018,z)*step(z,.082);c=mix(c,c*.85,ln(z-.092,.0012));s.alb=c;s.rough=.9;s.trans=.1;}
 else if(slot==12){float z=p.z-1.468-.1175,a=abs(p.y);bool rnd=(int(vE.z+.5)&32768)>0||fract(sd*5.3)<.45;vec2 g=vec2(a-.0325,z);float o=rnd?length(g)-.0215:max(abs(g.x)-.0235,abs(g.y)-.0165)+.0,k=step(abs(o+.0011),.0009+PX*.38);k=max(k,step(a,.0125)*step(abs(z-.006-.05*(.0125-a)),.0009+PX*.38));k=max(k,step(.054,a)*step(abs(z-.0095),.0010+PX*.38));if(k<.5)discard;s.alb=fract(sd*3.1)<.55?vec3(.012):vec3(.45,.32,.12);s.metal=fract(sd*3.1)<.55?0.:.9;s.rough=.3;}
 else if(slot==13){float z=p.z;vec3 c=z<.07?vec3(.03):z<(vB.w>1.5?.46:.0)?vC.rgb:z<.98?vB.rgb:z<1.462?vA.rgb:vC.rgb;if(z>1.462&&(z>1.645||p.x<.012&&z>1.53))c=vD.rgb;if(z<.8)c*=mix(.55,1.,smoothstep(.0,.03,abs(p.y)));s.alb=c;s.ao*=mix(.7,1.,smoothstep(0.,.5,z));}
 else if(slot==14){vec3 c=vA.rgb;float v=vS.x,u=vS.y*2.-1.;if(kind==6){float a=ln(v-.385,.036);c=mix(c,vD.rgb,a);if(vD.r<.03){c=mix(c,vec3(.60,.42,.03),ln(v-.385,.012));}}drape(s,c,folds(vec2(u*(kind==6?1.6:3.4)+sd*3.,v*1.6)),kind==6?.0022:.0060);if(kind==5){HH+=.0014*ln(v-.10,.012);c*=1.-.12*ln(v-.10,.006);}s.alb=c;s.trans=.12;s.rough=.85;if(!gl_FrontFacing)s.ao*=.55;}
 s.n=relief(s.n,HH*smoothstep(.022,.004,PX)+HL*smoothstep(.034,.010,PX));s.alb*=mix(.74,1.,s.ao); // hollows are darker than the light of the sky alone would make them: from here nobody could tell an arm from the coat behind it
 // rain darkens cloth and hair
 float wet=uScene.x*smoothstep(.2,.8,uRain.x)*.55;s.alb*=1.-.45*wet;s.rough=mix(s.rough,.35,wet*.6);
 if(uRaces>0.&&vP.x>200.&&vP.z>76.)s.emit+=s.alb/PI*masts(vP,s.n);
}
`
// ---------------------------------------------------------------- wardrobe
const hex=h=>{const c=tone(h);return c[0]*65536+c[1]*256+c[2]}
const SKIN=['#dcb8a0','#d4ac92','#cba289','#c29a80','#d8b199'],TAN=['#b39480','#a58771','#957a66'],BLACK=['#16110f','#1b1512','#201916'],BROWN=['#33231a','#40301f','#2a1c15'],GREY=['#57534e','#716c66','#8a857f'],SILVER=['#b0aba3','#c2beb5']
const UP={knit:0,shirt:1,suit:2,frogs:3,side:4,nurse:5,belt:6,coat:7,vest:8,zip:9,pyjamas:10,singlet:11,scrubs:12,dress:13,khaki:14,open:15,polo:16,gown:17},LOW={plain:0,crease:1,cuffs:2,jeans:3,socks:4,bare:5,white:6,rolled:7,stripe:8,lined:9,fine:10,long:11,summer:12}
const COVERS=new Set(['bobbed','modernBob','waved','long','shag'])
// Where the hair disappears under a hat: 1 deep bells, 2 soft hats and caps, 3 felt, straw and cork, 4 under the slope of a bamboo hat
const UNDER={cloche:1,bob:2,cap:2,flat:3,helmet:3,fedora:3,pith:3,straw:3,boater:3,bamboo:4}
// Turn a description into patch lists for four distances (over 350, over 95, over 35 and over 12 pixels tall) and the row of numbers the shader reads.
function outfit(shape,o){
 const L=[[],[],[],[]],put=(n,...g)=>{for(let i=0;i<4;i++)if(g[i]){const b=shape.at[n]?.[g[i]];if(b===undefined)throw Error('no patch '+n+' '+g[i]);L[i].push(KEYS.indexOf(g[i]),b)}},two=(n,...g)=>{put(n+'L',...g);put(n+'R',...g)},cover=COVERS.has(o.hair)
 put('head','A','C','D','E');if(!cover&&!o.veil)two('ear','D');if(o.hair)put(o.hair,'B','D',o.hat&&!cover?0:'E',cover&&!o.hat?'E':0);if(o.knot)put(o.knot,'D',o.knot==='plait'?'D':'E','E',o.knot==='plait'?'E':0)
 put(o.top,'B','C','D','E');if(o.neck){put(o.neck,'B');put(o.neck+'.',0,'D')}two(o.arm,'C','D','F');two(o.arm+'.',0,0,0,'G')
 if(o.leg){two(o.leg,o.hid?'D':'C',o.hid?0:'D',o.hid?0:'F');if(!o.hid)two(o.leg+'.',0,0,0,'G')}
 if(o.skirt)put(o.skirt,'A','B','D','E');two(o.shoe,'D','E','E');if(o.hat)put(o.hat,'B','D','D','E');if(o.veil)put(o.veil,'B','C','D','E');if(o.mask)put('faceMask','D','E');if(o.specs)put('glasses','D');if(o.bow)put('bowTie','D','D');for(const x of o.extra||[])put(x,'D','D','E','E')
 const face=(o.mask?1:0)|(o.specs?2:0)|(o.lips?4:0)|(!o.f&&!o.kid&&o.age<.8?8:0)|(o.f?16:0)|(o.moustache?32:0)|(COVERS.has(o.hair)?64:0)|((!o.hair||o.hair==='fringe')&&!o.veil?128:0)|(o.pack?256:0)|(o.strap?512:0)|(o.veil?5:o.hat?UNDER[o.hat]||0:0)<<10|(o.hue||0)<<13|(o.specs==='round'?1<<15:0)|(o.bow?1<<16:0)|(o.square?1<<17:0)
 const st=(UP[o.up]??0)|(o.pat||0)<<5|(LOW[o.low]??0)<<9|(o.own?1:0)<<14|((o.pale||o.shoe==='foot'?1:0)|(o.low2?2:0))<<15|(o.straw?1:0)<<17|(o.skirt?/^(gown|qipaoLong|long|theatre)/.test(o.skirt)?1:2:0)<<18|(/^tee/.test(o.top)?1:/^(tunic|jacket)/.test(o.top)?2:0)<<20,c=o.c
 return {L,tall:o.tall,tris:L.map(l=>{let n=0;for(let i=0;i<l.length;i+=2)n+=TRIS[l[i]];return n}),d:new Float32Array([o.tall,o.girth,o.wide||(o.f||o.kid?.87:1),o.head||1,hex(c[0]),hex(c[1]),hex(o.shoe==='foot'?o.skin:c[2]),hex(c[3]||c[0]),hex(o.skin),hex(o.hairC),hex(c[4]||'#2b2724'),st,o.age,face,o.stoop||0,0]),slow:o.stoop?.72:1,kid:!!o.kid,f:!!o.f,like:o.like?[...o.like].reduce((a,d,i)=>a+d*7**i,1):0}
}
// Somebody of an era: 0 1922-31, 1 1932-49, 2 1950-66, 3 1967-87, 4 1988-2003, 5 2004-22.
function body0(r,e,f,o={}){
 const old=r(),age=o.age??(old<.12?r.range(.8,1):old<.42?r.range(.45,.8):r.range(.1,.45)),tan=o.tan??r()<(e<3?.32:.13),m=(f?[1.53,1.54,1.55,1.565,1.58,1.595]:[1.63,1.64,1.655,1.675,1.695,1.71])[e]
 const grey=age>.82?(r()<.5?SILVER:GREY):age>.6&&r()<.5?GREY:e>=4&&r()<(f?.45:.12)&&age<.6?BROWN:BLACK
 let hair,knot;if(f){hair=age>.8?(r()<.5?'crop':e<3?'back':'waved'):e===0?(r()<.7?'back':'bobbed'):e===1?r.pick(['bobbed','waved','back']):e===2?r.pick(['waved','waved','bobbed','back']):e===3?r.pick(['waved','modernBob','long','bobbed']):r.pick(['long','modernBob','back','back','long','bobbed']);if(hair==='back')knot=e<3?'bun':r.pick(['tail','bun','highBun'])}
 else hair=age>.86&&r()<.3?null:age>.72?(r()<.6?'thin':'short'):e===3&&age<.55?r.pick(['shag','shag','short']):e<3?(r()<.66?'slick':r()<.4?'crop':'short'):r()<.22?'crop':'short'
 return {f,age,tall:(m+(r()+r()-1)*(f?.085:.10)-(age>.86?.03:0))/1.70,girth:mix(.87,1.03,r())+(age>.4&&r()<.6?r.range(.04,e>2?.30:.24):0)+(f?.02:0)-(age>.86?.05:0),wide:(f?.87:1)*(r.range(.94,1.055)-(age>.86?.04:0)),skin:r.pick(tan?TAN:SKIN),hairC:r.pick(grey),hair,knot,stoop:age>.86?r.range(.3,.9):0,specs:r()<(e<1?.08:e<3?.15:.34)+(age>.7?.1:0),moustache:!f&&e<2&&age>.45&&r()<.3,shoe:'leather',pale:0}
}
const G0=['#35383f','#3e4148','#3a3330','#474542','#2c3138'],BLUES=['#2c3a52','#364a66','#26303f','#41597a','#1f2836'],EARTH=['#6b5b47','#7d6c55','#5a4c3c','#8b7a60'],WHITES=['#dcd6c8','#e2ddd0','#d5cebd','#e4e0d6'],PASTEL=['#a9b8c4','#c9b6a2','#b3bfa6','#c7a9a7','#b9aec4','#cfc49c'],MOD=['#2b2d30','#d9d6cf','#56606c','#743c38','#3d5248','#8f9499','#c4b49a','#3c4860','#a8665e','#697360','#c4a45c','#6a5670','#e0ddd6','#46484c'],DENIM=['#434c5e','#556074','#30363f','#6c7889','#2b2d33']
// The guests of 18 May 1932, after the photograph: who sat in front from left to right, who stood behind, and last the photographer.
// like: jaw, nose, ridge of the brow, cheeks, length below the nose, chin, corners of the mouth, lids, each from 0 to 6; 3 is the middle.
// A skirt of its own colour takes the number of low as its pattern: 'jeans' is 3, dots.
const LINEN='#dcd6c8',GUESTS=[
 {in:'frock',c:['#c9bfa9','#c8b4a0','#cfc8ba','#8f7f68','#8d7a5c'],pat:4,hat:'straw',straw:1,hair:'bobbed',knot:null,skin:'#c29b86',age:.5,tall:.96,like:'34333331'},
 {in:'frock',c:['#ded9cc','#2f3342','#cfc8ba','#dcd6c8','#cdc3ab'],own:1,low:'jeans',hat:'straw',straw:1,hair:'bobbed',knot:null,skin:'#bf9884',age:.35,tall:.965,like:'23323323'},
 {in:'suit',sit:1,c:['#1d1d21',LINEN,'#cfc8ba','#cfc9ba','#a59678'],hair:'fringe',skin:'#ad876d',age:.6,tall:.975,girth:1.02,specs:'round',moustache:1,bow:1,like:'43343322'},
 {in:'frock',c:['#dad4c5','#c8b4a0','#a9977f','#bfb7a6','#cabd9f'],hat:'straw',straw:1,hair:'bobbed',knot:null,skin:'#c7a08b',age:.12,tall:.97,like:'22243364'},
 {in:'suit',sit:1,c:['#ddd8ca',LINEN,'#2a1c15','#7c7a70','#ddd8ca'],hair:'fringe',hairC:'#8a857f',skin:'#c39a86',age:.72,tall:1.03,girth:.94,like:'25314321'},
 {in:'qipao',c:['#c9c2b2','#c8b4a0','#3a2a26','#b0a792','#3a2a26'],skin:'#c09d86',age:.28,tall:.92,girth:.9,like:'32243322'},
 {in:'suit',sit:1,c:['#8d8577',LINEN,'#d3cbba','#2b2f3a','#4d463e'],hairC:'#5a5048',skin:'#c29680',age:.5,tall:1.04,girth:1.10,square:1,like:'44343441'},
 {in:'qipao',c:['#dbd6ca','#c8b4a0','#cfc8ba','#c4bdad','#3a2a26'],pat:4,hair:'bobbed',knot:null,skin:'#bd9a83',age:.42,tall:.92,like:'33343312'},
 {in:'suit',sit:1,c:['#a0977f','#a0977f','#1b1512','#6e6655','#4d463e'],hair:'short',skin:'#ad8568',age:.35,tall:.98,girth:.96,specs:'round',like:'23423353'},
 {in:'frock',c:['#666b74','#c8b4a0','#1b1919','#cfc7b4','#2a2726'],pat:4,arm:'slimA',hat:'straw',hairC:'#8a857f',skin:'#c39d89',age:.86,tall:.94,girth:1.16,specs:'round',like:'44342311'},
 {in:'suit',sit:1,c:['#857d6e','#857d6e','#1b1512','#d9d4c6','#4d463e'],hairC:'#57534e',skin:'#bb8f7a',age:.62,tall:1.02,girth:1.24,bow:1,square:1,like:'54464521'},
 {in:'frock',c:['#cdc6b5','#c8b4a0','#2a2322','#8a6f63','#a8977a'],pat:4,arm:'capA',hat:'straw',straw:1,skin:'#c39d89',age:.62,tall:.95,girth:.9,like:'24314332'},
 {in:'suit',sit:1,c:['#ded9cc','#d9d3c4','#1b1512','#3a3f46','#e2ddd0'],hairC:'#2a211b',skin:'#c0937d',age:.5,tall:1.02,girth:1.15,like:'54553431'},
 {in:'frock',c:['#b3a794','#7d705e','#1b1919','#5a5046','#bfb296'],own:1,low:'plain',hat:'straw',straw:1,skin:'#c29b86',age:.6,tall:.96,girth:1.05,like:'33333211'},
 {in:'suit',sit:1,c:['#dfdacd',LINEN,'#d8d0c0','#7b756a','#4d463e'],hair:'short',hairC:'#4a3a2b',skin:'#c39a84',age:.22,tall:1.04,girth:.95,square:1,like:'34324462'},
 {in:'qipao',c:['#cfc8b8','#c8b4a0','#a08f7c','#57554f','#3a2a26'],pat:4,skin:'#b8947c',age:.3,tall:.92,specs:'round',like:'43343323'},
 {in:'gown',c:[LINEN,'#d5cebd','#1c1a1a','#a69f8f','#57504a'],hair:'crop',skin:'#ad866b',age:.35,tall:.975,like:'43233211'},
 // standing
 {in:'suit',c:['#a89e88','#a89e88','#2a1c15','#26241f','#4d463e'],hair:'fringe',hairC:'#3a332c',skin:'#bd937e',age:.6,tall:1.045,moustache:1,square:1,like:'25424312'},
 {in:'suit',c:['#a99d84','#a99d84','#2a1c15','#b0a68e','#4d463e'],skin:'#ae876c',age:.4,tall:1.0,girth:1.12,bow:1,square:1,like:'53453332'},
 {in:'suit',c:['#7d7667','#7d7667','#1b1512','#9a927f','#4d463e'],hair:'crop',hairC:'#3a3632',skin:'#a98067',age:.72,tall:.96,specs:'round',like:'63432412'},
 {in:'suit',c:['#ddd8cb',LINEN,'#cfc8ba','#8c8471','#4d463e'],hair:'crop',skin:'#a88168',age:.42,tall:.975,girth:.88,specs:'round',bow:1,like:'22313222'},
 {in:'suit',c:['#e0dbce',LINEN,'#cfc8ba','#c2bbab','#4d463e'],skin:'#b48e75',age:.18,tall:.99,girth:.88,specs:'round',like:'23333333'},
 {in:'gown',c:['#e0dbce','#d5cebd','#1c1a1a','#a69f8f','#57504a'],hair:'crop',hairC:'#8a857f',skin:'#9d765d',age:.86,tall:.99,girth:.87,like:'23403310'},
 {in:'gown',c:[LINEN,'#d5cebd','#1c1a1a','#a69f8f','#57504a'],hair:null,skin:'#a1785e',age:.62,tall:.95,girth:1.03,like:'43243331'},
 {in:'suit',c:['#2a2a2e','#2a2a2e','#1b1512','#6d675e','#4d463e'],hair:'thin',hairC:'#2a211b',skin:'#c0957f',age:.45,tall:1.03,girth:1.04,like:'44343343'},
 {in:'suit',c:['#b4aa92','#b4aa92','#2a1c15','#7f7867','#4d463e'],hair:'short',skin:'#a88067',age:.55,tall:.965,girth:.95,specs:'round',like:'33324312'},
 {in:'suit',c:['#cbc3af','#cbc3af','#2a1c15','#8f8774','#4d463e'],hair:'short',skin:'#ad866c',age:.35,tall:.975,specs:'round',like:'43443411'},
 {in:'suit',c:['#8b8270','#8b8270','#1b1512','#3a3630','#4d463e'],hair:'thin',skin:'#ae876d',age:.5,tall:1.0,girth:.88,specs:'round',like:'14304332'},
 {in:'suit',c:['#dedacd',LINEN,'#cfc8ba','#4b4943','#4d463e'],hairC:'#a39a8c',skin:'#bf9480',age:.66,tall:1.045,girth:.96,like:'35414422'},
 {in:'suit',c:['#e2ddd0',LINEN,'#2a1c15','#6a6459','#4d463e'],hair:'fringe',hairC:'#2f2822',skin:'#b98f79',age:.5,tall:.99,girth:1.03,like:'34343323'},
 {in:'suit',c:['#26272c','#26272c','#1b1512','#8d8778','#4d463e'],hair:'fringe',hairC:'#6a655e',skin:'#bf9683',age:.86,tall:1.0,girth:.96,moustache:1,like:'35513320'},
 {in:'suit',c:['#dad5c7',LINEN,'#cfc8ba','#7d776c','#4d463e'],hair:'short',hairC:'#9a948a',skin:'#bb8d77',age:.7,tall:1.0,girth:1.0,like:'45433421'},
 {in:'suit',c:['#6f6a60','#6f6a60','#211a17','#3d3a2c','#4d463e'],skin:'#b48e75',age:.4,tall:.98,like:'33333333'}];let guests=0
// outfits: r random, e era. c = upper, lower, shoes, accent, hat or bag
const DRESS={
 changshan:(r,e)=>{const w=r()<.35;return {top:'gownM',arm:'gownA',skirt:'gownS',leg:'straightP',hid:1,neck:'standM',up:'side',low:'plain',c:[w?r.pick(WHITES):r.pick(['#5d6672','#3d4654','#6f6a60','#2d3138','#4d5a55']),w?'#d5cebd':'#3a3a3c','#1c1a1a',w?'#a69f8f':'#22252b','#57504a'],pale:1,hat:r()<(e<2?.42:.1)?r.pick(['fedora','fedora','boater']):null,straw:0}},
 magua:(r)=>({top:'tunicM',arm:'gownA',skirt:'gownS',leg:'straightP',hid:1,neck:'standM',up:'frogs',own:1,low:'plain',c:['#1d1c20',r.pick(['#5a6470','#6b655c','#48525c']),'#1a1818','#322f33','#2b2724'],pale:1,hat:r()<.3?'fedora':null,age:r.range(.55,1)}),
 white:(r,e)=>({top:'suit',arm:'suitA',leg:e<3?'wideP':'straightP',neck:'underM',up:'suit',low:'cuffs',c:[r.pick(WHITES),r()<.8?'#dcd6c8':'#37393d',r()<.5?'#3a2a20':'#cfc8ba',r.pick(['#23262e','#4a2024','#2d3b34','#1c1c20']),'#d8d0bd'],pat:0,hat:r()<.75?(e<2?r.pick(['pith','pith','boater','fedora']):'fedora'):null}),
 suit:(r,e)=>{const c=r.pick(['#3b3e45','#4a443f','#39424e','#5c554c','#474b52','#303238','#6a665e']);return {top:'suit',arm:'suitA',leg:e<3?'wideP':e===3?'flareP':'straightP',neck:'underM',up:'suit',low:e<3?'cuffs':'crease',c:[c,c,'#211a17',r.pick(['#5a2327','#25324a','#3d3a2c','#6b6a66','#274033']),r.pick(['#4d463e','#37332f','#5d5548'])],pat:r()<.4?6:0,hat:e<3&&r()<.6?'fedora':null}},
 servant:(r)=>({top:'tunicM',arm:'workA',leg:'samP',neck:'standM',up:'frogs',low:'plain',c:[r.pick(WHITES),r.pick(['#24262b','#2b2d33','#1d1e22']),'#1b1919','#c8c1b1','#a58a5c'],pale:1}),
 samfuM:(r,e)=>({top:'tunicM',arm:r()<.4?'rollA':'workA',leg:r()<.45?'cropP':'samP',neck:'standM',up:'frogs',low:r()<.4?'rolled':'plain',c:[r.pick([...G0,...BLUES,...EARTH]),r.pick(G0),r()<.4?'#8f633f':'#1b1919','#4a4844','#b39a62'],hat:r()<.42?(r()<.6?'bamboo':'straw'):null,straw:1,pale:0,tan:1,skin:r.pick(TAN),low2:r()<.4?1:0}),
 samfuW:(r,e)=>({top:'tunicW',arm:e<2?'aoA':'shirtA',leg:'samP',neck:'standW',up:'side',low:'plain',c:[e<1?r.pick(['#2a2c33','#3a4a63','#a9b8c4','#d5cebd','#4a4540','#202227']):r.pick(['#a9b8c4','#c7a9a7','#31415a','#24262b','#b9aec4','#8fa0a0']),r.pick(['#1d1e22','#24262b','#2b2d33']),'#191717',r()<.6?'#15161a':'#7a6a6c'],pat:e>1&&r()<.55?r.pick([4,3,4]):0,pale:1}),
 aoqun:(r)=>({top:'tunicW',arm:'aoA',leg:'bareP',skirt:'longS',own:1,neck:'standW',up:'side',low:'white',c:[r.pick(['#a9b8c4','#d9d2c2','#c7b0a5','#5f7387']),r.pick(['#1d1e22','#23262d','#2c2a33']),'#1b1919','#2a2c33'],shoe:'pump'}),
 qipao:(r,e)=>({top:'dressW',arm:e<2&&r()<.6?'slimA':r()<.6?'capA':'teeA',leg:'bareP',skirt:e<2?'qipaoLongS':'qipaoS',neck:'standW',up:'side',low:'fine',c:[r.pick(['#5a7488','#8a4a52','#394a63','#b9a48c','#6d7f6a','#c9b9c4','#2b2d38','#a86a5a']),'#c8b4a0',r.pick(['#1b1919','#d8d0c0','#4a2a26']),r.pick(['#c9b9a0','#1b1c22','#d9cdb0']),'#3a2a26'],pat:r()<.6?r.pick([4,4,1,3]):0,shoe:'pump',low2:1,lips:r()<.6?1:0}),
 frock:(r,e)=>({top:'dressW',arm:e<1?'teeA':r.pick(['capA','teeA']),leg:'bareP',skirt:e<1?'longS':e===1?'midS':e===2?r.pick(['flareS','midS']):r.pick(['kneeS','miniS','flareS']),up:'dress',low:'fine',c:[r.pick([...PASTEL,'#dcd6c8','#7d8ea0','#a85a55','#4f6a62']),'#c8b4a0',r.pick(['#cfc8ba','#2a2322','#6a3f30']),r.pick(['#e2ddd0','#3a3f50','#8a4a52']),r.pick(['#8a7a62','#5a4a48','#b9a88a'])],pat:r()<.55?r.pick([3,4,2,1]):0,shoe:'pump',low2:1,lips:1,hat:e<1||e<2&&r()<.7?r.pick(['cloche','straw']):null,straw:0}),
 shirt:(r,e)=>{const w=r()<(e<3?.72:.42);return {top:r()<.75?'shirtM':'teeM',arm:r()<.45?'teeA':r()<.4?'rollA':'shirtA',leg:e<3?'wideP':e===3?'flareP':'straightP',neck:'openM',up:'shirt',low:e<3?'cuffs':'crease',c:[w?r.pick(WHITES):r.pick(PASTEL.concat('#8fa2b8','#6e7c8c')),r.pick(['#3b3d42','#5a5348','#7d735f','#2c2f36','#8b8574','#454b55']),r.pick(['#231b17','#2c211b','#4a3323']),r.pick(['#5a6a86','#8a5a4a','#3a4a5a'])],pat:!w&&e>1&&r()<.55?r.pick([1,2,2,1]):0}},
 singlet:(r,e)=>({top:'teeM',arm:'bareA',leg:r()<.5?'shortP':'cropP',up:'singlet',low:'rolled',c:[r.pick(['#d9d3c5','#cfc7b5']),r.pick(['#33363b','#4a4538','#2c3444','#5d5646']),'#7a5638','#d9d3c5','#b39a62'],tan:1,skin:r.pick(TAN),hat:r()<.4?'bamboo':null,straw:1,shoe:'foot',low2:1}),
 blouse:(r,e)=>({top:'blouseW',arm:r()<.6?'teeA':'shirtA',leg:'bareP',skirt:e===2?r.pick(['flareS','kneeS']):e===3?r.pick(['miniS','kneeS']):'kneeS',own:1,neck:'openW',up:'shirt',low:'fine',c:[r.pick([...WHITES,...PASTEL]),r.pick(['#33363b','#5a3a3e','#2f3d55','#6a6250','#7a2f2f','#4a5563']),r.pick(['#231d1c','#cfc8ba','#5a3528']),r.pick(['#8a4a52','#3a4a63'])],pat:r()<.3?r.pick([3,1]):0,shoe:'pump',low2:1,lips:1}),
 pupilB:(r,e)=>({top:'shirtM',arm:'teeA',leg:'shortP',neck:'openM',up:'shirt',low:'long',c:['#e2ddd0',r.pick(['#2f3d55','#4a4538','#33363b']),'#1b1717','#e2ddd0'],age:.05,kid:1}),
 pupilG:(r,e)=>({top:'dressW',arm:'capA',leg:'bareP',skirt:'kneeS',neck:'openW',up:'shirt',low:'socks',c:[r.pick(['#dfe3e6','#8fb0cc','#e2ddd0','#3f5f8a']),'#dfe3e6','#1b1717','#33506e'],age:.05,kid:1}),
 safari:(r)=>({top:'jacketM',arm:'teeA',leg:'flareP',neck:'openM',up:'khaki',low:'crease',c:[r.pick(['#8a8468','#6f7a86','#a3937a']),r.pick(['#5a5348','#3b3d42','#8b8574']),'#33241c','#4a4538']}),
 polo:(r,e)=>({top:'teeM',arm:'teeA',leg:e===3?'flareP':'straightP',neck:'openM',shoe:'sneaker',up:'polo',low:r()<.4?'jeans':'crease',c:[r.pick([...MOD,...PASTEL]),r.pick([...DENIM,'#8b8574','#3b3d42','#a3957c']),r.pick(['#231b17','#d5d0c6','#4a3323']),r.pick(MOD)],pat:r()<.35?5:0,pale:1}),
 tee:(r,e)=>({top:r()<.5?'teeM':'teeM',arm:'teeA',leg:e>4?r.pick(['slimP','straightP','longShortP']):r.pick(['straightP','longShortP']),up:'knit',low:'jeans',c:[r.pick(MOD),r.pick(DENIM.concat('#8b8574')),r.pick(['#c9c5bd','#2a2a2d','#7f8a94']),r.pick(MOD)],pat:r()<.4?7:r()<.2?5:0,shoe:'sneaker',pale:1}),
 teeW:(r,e)=>({top:'teeW',arm:r()<.7?'teeA':'slimA',leg:r.pick(['slimP','slimP','straightP','shortP']),up:'knit',low:'jeans',c:[r.pick([...MOD,...PASTEL,...WHITES]),r.pick([...DENIM,'#26282b','#b8ad98']),r.pick(['#d5d0c6','#2a2a2d','#6f7f93']),r.pick(MOD)],pat:r()<.3?r.pick([5,7,1]):0,shoe:'sneaker',pale:1}),
 office:(r,e)=>({top:'shirtM',arm:r()<.6?'shirtA':'rollA',leg:e>4?'slimP':'straightP',neck:'foldM',up:'shirt',low:'crease',c:[r.pick(['#dfe0dd','#b9c9da','#e2ddd0','#c9d4df','#a9b8c4']),r.pick(['#26282d','#33363d','#4a4c52','#2c3444']),'#1d1817','#5a6a86'],pat:r()<.3?1:0}),
 jacket:(r,e)=>({top:'jacketM',arm:'suitA',leg:e>4?'slimP':'straightP',neck:'standM',up:'zip',low:'jeans',c:[r.pick(['#2a2f38','#4a4f45','#26282b','#6a5a48','#3a4a63','#6d7378']),r.pick(DENIM),r.pick(['#2a2a2d','#d5d0c6','#4a3323']),'#8f9499'],shoe:'sneaker',pale:1}),
 jacketW:(r,e)=>({top:'jacketW',arm:'shirtA',leg:'slimP',neck:e>4&&r()<.5?null:'openW',up:r()<.5?'open':'zip',low:'jeans',c:[r.pick(['#2a2f38','#8a7f72','#26282b','#b9a48c','#6a6f78','#7a4a4a']),r.pick(['#26282b',...DENIM]),r.pick(['#2a2322','#d5d0c6']),r.pick(['#dcd6c8','#8f9499','#c7a9a7'])],shoe:'sneaker',pale:1}),
 officeW:(r,e)=>{const arm=r()<.6?'shirtA':'teeA',bare=r()>=.5;return {top:bare?'blouseW':'shirtW',arm,leg:bare?'bareP':'slimP',skirt:bare?'kneeS':null,own:1,neck:'openW',up:'shirt',low:'fine',c:[r.pick(['#dfe0dd','#c9b6a2','#b9c9da','#cfc0c4']),r.pick(['#26282d','#33363d','#5a4a48']),'#1d1817','#8a7a72'],shoe:'pump',low2:1,lips:1}},
 granny:(r,e)=>({top:'teeW',arm:'teeA',leg:'straightP',up:'shirt',neck:'openW',low:'plain',c:[r.pick(['#8a6a72','#6d7f8a','#a48a72','#7a6a86','#5f7a72']),r.pick(['#24262b','#3a3a40']),'#1b1919',r.pick(['#d9cdb0','#c7a9a7','#2b2d38'])],pat:r.pick([4,4,3]),age:r.range(.86,1),stoop:r.range(.3,1)}),
 // the three on the steps in the photograph of 1922
 lady:r=>({f:1,top:'dressW',arm:'slimA',leg:'bareP',skirt:'longS',neck:'openW',up:'dress',low:'fine',c:['#e4dfd3','#c8b4a0','#cfc8ba','#d6cfbf','#d2c39d'],shoe:'pump',low2:1,hat:'boater',straw:1,hair:'back',knot:'bun',age:r.range(.2,.5),specs:0,skin:r.pick(SKIN),hairC:'#16110f'}),
 gent:r=>({...DRESS.white(r,0),c:[r.pick(WHITES),'#dcd6c8','#cfc8ba',r.pick(['#23262e','#4a2024']),'#d8cfb8'],hat:r.pick(['fedora','boater','pith']),straw:0,age:r.range(.3,.6)}),
 boy:r=>({...DRESS.servant(r),kid:1,age:.05,c:['#dcd6c8','#d5cebd','#1b1919','#c8c1b1','#a58a5c'],hat:null}),
 man1950:r=>({f:0,top:'shirtM',arm:'rollA',leg:'wideP',neck:'openM',up:'shirt',low:'cuffs',c:[r.pick(WHITES),r.pick(['#c9c0ac','#8b8574','#d5cebd']),'#3a2a20','#5a6a86'],pat:0,hat:null,age:r.range(.25,.6)}),
 // guests of 18 May 1932 as the photograph shows them: summer suits, white gowns, light dresses under wide hats; the men are bareheaded
 guest1932:r=>{const g=GUESTS[guests++%GUESTS.length],t={suit:{top:'suit',arm:'linenA',leg:g.sit?'sockP':'wideP',neck:'underM',up:'suit',low:g.sit?'summer':'cuffs',hair:'slick'},gown:{top:'gownM',arm:'gownA',skirt:'gownS',leg:'straightP',hid:1,neck:'standM',up:'side',low:'plain',pale:1},frock:{f:1,top:'dressW',arm:'teeA',leg:'bareP',skirt:'longS',up:'dress',low:'fine',shoe:'pump',low2:1,hair:'back',knot:'bun',lips:1},qipao:{f:1,top:'dressW',arm:'teeA',leg:'bareP',skirt:'qipaoLongS',neck:'standW',up:'side',low:'fine',shoe:'pump',low2:1,hair:'back',knot:'bun',lips:1}}[g.in];return {f:0,hat:null,specs:0,moustache:0,knot:null,pat:0,stoop:0,girth:1,wide:t.f?.87:1,hairC:'#16110f',...t,...g}},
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
 surgeon2000:r=>{const f=r()<.3,c=r.pick(['#5f9296','#6f9db4','#5f8f7c']);return {f,top:f?'gownW':'coat',arm:f?'shirtA':'suitA',leg:'straightP',skirt:'theatreS',neck:f?'standW':'standM',up:'gown',low:'plain',c:[c,c,'#dcdad4','#4f7c80',r.pick(['#6f9db4','#5f8f7c','#8fb4c4'])],veil:'scarfCap',hair:f?'back':'crop',knot:null,mask:1,age:r.range(.3,.7),specs:r()<.5,shoe:'sneaker',pale:1}},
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
function civilian(r,e,name,f,more={}){const d=DRESS[name](r,e);f=d.f??f;const b=body0(r,e,!!f,{age:d.age,tan:d.tan??(INDOORS.test(name)?0:undefined)});const o={...b,...d,f:!!f,...more};for(const k of ['age','skin','hair','specs','hairC'])if(o[k]===undefined)o[k]=b[k];if(more.kid)Object.assign(o,{hairC:BLACK[0],stoop:0},!o.hair||o.hair==='thin'?{hair:'short'}:0) // the body was drawn for a grown-up of any age
 if(o.hat&&o.hair&&!COVERS.has(o.hair))o.hair=o.f?'back':'crop';if(o.hat==='cloche')o.hair='bobbed';if(o.hat&&o.f)o.knot=o.knot==='highBun'?null:o.knot
 if(o.kid){const g=r.range(.60,.86);Object.assign(o,{tall:g,head:mix(1.40,1.12,(g-.60)/.26),girth:r.range(.96,1.10),wide:r.range(.80,.86),specs:0,hair:o.f?'bobbed':'crop',knot:null,moustache:0})}
 return o}
// ---------------------------------------------------------------- what people do
// legs: 1 on their feet (walking or standing), 2 sitting, 3 squatting, 4 one foot up. r and l are arm modes, hr and hl hand shapes.
const CHAIR=['seat','seatBack','wheelL','wheelR','casterL','casterR','handleL','handleR','postL','postR','restL','restR','shinL','shinR','plate'],CART=['deck','bow','box1','box2','roll0L','roll0R','roll1L','roll1R'],BENTWOOD=['chairSeat','chairBack','chairLeg0','chairLeg1','chairLeg2','chairLeg3','chairArch'],PLATES=['camBody','camBellows','camFront','camLens','camCloth','camLeg0','camLeg1','camLeg2'],STOOL=['stoolTop','stoolLeg0','stoolLeg1','stoolLeg2','stoolLeg3'],WICKER=['wicker','wickerSeat'],PRAM=['pramBody','pramHood','pramRug','pramBar','pramWheel0L','pramWheel0R','pramWheel1L','pramWheel1R'],DRIP=['dripPole','dripFoot','dripBag'],CAGE=['cage','cageFloor','cageHook','bird'],MARKET=['market','greens','marketGrip']
const FARPROPS=new Set(['tubL','tubR','heapL','heapR','pole','basketF','basketB','load','loadB','canopyL','canopyR','seat','seatBack','wheelL','wheelR','deck','box1','box2','bag','case','sack','crate','newspaper','stool','bench','chairSeat','chairBack','camBody','camCloth','baby','babyHead','backBaby','backHead','handbag','market','hemp','cage','dripPole','dripBag','stoolTop','wicker','pramBody','pramHood','pramWheel0L','pramWheel1L','pramWheel0R','pramWheel1R','fan','chart','lapHat','sewing'])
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
 squat:{legs:3,r:'talk',l:'fold',lean:.42,nod:-.2},hawk:{legs:3,r:'talk',l:'fold',lean:.42,nod:-.2,props:['tubL','tubR','heapL','heapR'],wide:1},squatwork:{legs:3,r:'hammer',l:'weld',hr:'grip',hl:'grip',lean:.45,props:['hammer','hammerHead'],calm:1},lead:{l:'lead',hl:'grip'},leadbag:{l:'lead',hl:'grip',r:'bag',hr:'grip',props:['bag','strapR']},led:{r:'led',hr:'flatHand'},help:{r:'help',hr:'flatHand'},strap:{r:'strap',hr:'grip'},stick:{r:'cane',hr:'grip',props:['stick'],lean:.1},carry:{r:'hold',l:'hold',hr:'grip',hl:'grip',props:['crate'],lean:-.06,calm:1},
 // hands that have nothing to do
 pocket:{r:'pocket',hr:'grip'},pockets:{r:'pocket',l:'pocket',hr:'grip',hl:'grip'},pocketcase:{r:'bag',l:'pocket',hr:'grip',hl:'grip',props:['case']},chin:{r:'chin',l:'under',hr:'grip',hl:'flatHand',nod:.08},under:{r:'under',l:'swing',hr:'flatHand'},back:{l:'back',hl:'flatHand',lean:.07},
 smoke:{r:'smoke',hr:'grip',props:['cigarette']},smokepocket:{r:'smoke',l:'pocket',hr:'grip',hl:'grip',props:['cigarette']},brow:{r:'brow',hr:'flatHand',nod:-.10},lookup:{l:'akimbo',hl:'flatHand',nod:-.34},hathold:{r:'hathold',hr:'flatHand',nod:-.06},wave:{r:'wave',hr:'flatHand',nod:-.05},round:{l:'round',hl:'flatHand'},shake:{r:'shake',hr:'flatHand',lean:.05,calm:1},
 talkhip:{r:'talk',l:'akimbo',hl:'flatHand',talk:1},talkpocket:{r:'talk',l:'pocket',hl:'grip',talk:1},talkcrook:{r:'talk',l:'crook',hl:'grip',props:['handbag','strapL'],talk:1},talkcase:{l:'talk',r:'bag',hr:'grip',props:['case'],talk:1},talkchart:{r:'talk',l:'under',hl:'flatHand',props:['chart'],talk:1},
 // things carried
 clutch:{r:'clutch',l:'clutch',hr:'grip',hl:'grip',props:['purse']},crook:{l:'crook',hl:'grip',props:['handbag','strapL']},market:{l:'crook',hl:'grip',props:MARKET},marketbag:{l:'crook',r:'bag',hr:'grip',hl:'grip',props:[...MARKET,'sack'].slice(0,3)},baby:{r:'cradle',l:'support',hr:'grip',hl:'flatHand',nod:.20,lean:-.05,props:['baby','babyHead'],calm:1},babyback:{r:'back',l:'back',hr:'grip',hl:'grip',lean:.15,props:['backBaby','backHead']},babybag:{l:'back',r:'bag',hl:'grip',hr:'grip',lean:.13,props:['backBaby','backHead','bag','strapR']},
 load:{r:'load',hr:'flatHand',lean:.10,nod:.10,props:['hemp'],calm:1},chart:{l:'under',r:'swing',hl:'flatHand',props:['chart']},fan:{r:'fan',hr:'grip',props:['fan','fanGrip']},cage:{r:'bag',l:'back',hr:'grip',hl:'grip',props:CAGE},drip:{r:'cane',hr:'grip',lean:.05,props:DRIP},pram:{r:'push',l:'push',hr:'grip',hl:'grip',props:PRAM,lean:.05,wide:1,calm:1},
 // leaning on a wall behind them, on a rail before them
 lean:{legs:5,r:'pocket',hr:'grip',lean:-.05},leanfold:{legs:5,r:'fold',l:'fold',lean:-.05},leansmoke:{legs:5,r:'smoke',l:'pocket',hr:'grip',hl:'grip',lean:-.05,props:['cigarette']},leanread:{legs:5,r:'read',l:'read',hr:'grip',hl:'grip',nod:.28,lean:-.04,props:['newspaper'],calm:1},
 elbows:{r:'elbows',l:'elbows',hr:'flatHand',lean:.50,nod:-.26,h:1.02},elbowtalk:{r:'elbows',l:'talk',hr:'flatHand',lean:.34,nod:-.14,h:1.02,talk:1},railchin:{r:'chin',l:'rail',hr:'grip',lean:.22,nod:.02,h:1.02},railhip:{r:'rail',l:'akimbo',hl:'flatHand',lean:.07,h:1.02},railsmoke:{r:'smoke',l:'rail',hr:'grip',lean:.14,h:1.02,props:['cigarette']},railpoint:{r:'point',l:'rail',hr:'flatHand',lean:.12,h:1.02,talk:1},
 // seats: a bench of the house, a bentwood chair, a stool, a wicker chair, a kerb
 siteasy:{legs:6,r:'knee',l:'lap',h:.45,lean:-.10,calm:1},sitankles:{legs:7,r:'clasp',l:'clasp',h:.45,calm:1},sitapart:{legs:8,r:'knee',l:'knee',h:.45,lean:.14,calm:1},sitlean:{legs:8,r:'under',l:'under',h:.45,lean:.36,nod:-.12,calm:1},sitchin:{legs:6,r:'chin',l:'under',hr:'grip',h:.45,lean:.18,calm:1},sitsmoke:{legs:6,r:'smoke',l:'lap',hr:'grip',h:.45,lean:-.08,props:['cigarette'],calm:1},
 sitcross:{legs:6,r:'lap',l:'knee',h:.45,props:BENTWOOD,calm:1},sitwait:{legs:7,r:'lap',l:'lap',h:.45,props:BENTWOOD,calm:1},sitsquare:{legs:8,r:'knee',l:'knee',h:.45,props:BENTWOOD,calm:1},sithat:{legs:8,r:'lap',l:'lap',h:.45,props:[...BENTWOOD,'lapHat'],calm:1},sitbook:{legs:7,r:'lap',l:'lap',h:.45,props:[...BENTWOOD,'lapBook'],calm:1},sitbag:{legs:2,r:'lap',l:'lap',h:.45,props:[...BENTWOOD,'lapBag'],calm:1},sitfan:{legs:7,r:'fan',l:'lap',hr:'grip',h:.45,props:[...BENTWOOD,'fan','fanGrip'],calm:1},sithands:{legs:6,r:'clasp',l:'clasp',h:.45,lean:-.03,props:BENTWOOD,calm:1},sithatknee:{legs:8,r:'clasp',l:'clasp',h:.45,props:[...BENTWOOD,'lapHat'],calm:1},sitfolded:{legs:2,r:'fold',l:'fold',h:.45,props:[...BENTWOOD,'lapHat'],calm:1},sitpaper:{legs:8,r:'lap',l:'lap',h:.45,props:[...BENTWOOD,'lapBook'],calm:1},
 sitarms:{legs:6,r:'fold',l:'fold',h:.45,lean:-.05,props:BENTWOOD,calm:1},
 stool:{legs:8,r:'knee',l:'lap',h:.42,lean:.20,props:STOOL,calm:1},stoolfan:{legs:8,r:'fan',l:'knee',hr:'grip',h:.42,lean:.10,props:[...STOOL,'fan','fanGrip']},stoolsmoke:{legs:8,r:'smoke',l:'knee',hr:'grip',h:.42,lean:.16,props:[...STOOL,'cigarette']},sew:{legs:7,r:'sew',l:'sew',hr:'grip',hl:'grip',h:.42,lean:.18,nod:.34,props:[...STOOL,'sewing'],calm:1},stooltalk:{legs:8,r:'talk',l:'knee',h:.42,lean:.12,props:STOOL,talk:1},
 wicker:{legs:6,r:'armrest',l:'armrest',h:.40,lean:-.20,nod:.06,props:WICKER,calm:1},wickerread:{legs:7,r:'read',l:'read',hr:'grip',hl:'grip',h:.40,lean:-.16,nod:.30,props:[...WICKER,'newspaper'],calm:1},wickertalk:{legs:2,r:'talk',l:'armrest',h:.40,lean:-.12,props:WICKER,talk:1},kerb:{legs:9,r:'knee',l:'lap',h:.16,lean:.25,calm:1},
 // close to the ground
 eat:{legs:3,l:'bowl',r:'chop',hl:'grip',hr:'grip',lean:.30,nod:.24,props:['bowl'],calm:1},squatsmoke:{legs:3,r:'smoke',l:'fold',hr:'grip',lean:.36,nod:-.16,props:['cigarette']},squatrest:{legs:3,r:'fold',l:'fold',lean:.40,nod:-.16},kneel:{legs:10,r:'hammer',l:'weld',hr:'grip',hl:'grip',lean:.30,nod:.20,props:['hammer','hammerHead'],calm:1},kneelfix:{legs:10,r:'weld',l:'knee',hr:'grip',h:.40,lean:.26,nod:.30,calm:1}
}
// The same request is carried out in many ways: whoever was asked only to stand, to listen or to lean does it as he, she, a child, one of the staff or a patient would.
const WAYS={
 stand:[['stand','pocket','pockets','behind','clasp','smoke','fold','stand','back','lookup'],['stand','clasp','clutch','crook','stand','under','fold','fan','crook'],['stand','behind','stand','clasp'],['stand','clasp','chart','behind','stand'],['stand','back','clasp','under','fan']],
 bag:[['bag','case','pocketcase','sack'],['crook','bag','market','clutch','crook'],['stand'],['chart'],['stand']],
 talk:[['talk','talkpocket','talkboth','talkhip','talkcase'],['talk','talkboth','talkhip','talkcrook'],['talk','point'],['talk','talkchart','talkboth','talk'],['talk','talk','talkboth']],
 listen:[['listen','fold','chin','behind','pockets','listenhip','smokepocket'],['listen','fold','clutch','crook','chin','listenhip','under'],['listen','behind'],['listen','chart','fold','clasp'],['listen','under','back']],
 clasp:[['clasp','pocket','behind','clasp','pockets'],['clasp','clutch','under','crook'],['clasp','stand'],['clasp','clasp','chart','stand'],['clasp','under']],
 behind:[['behind','pockets','fold','behind'],['clasp','fold','under'],['behind'],['behind','stand','chart'],['behind','back']],
 rail:[['rail','elbows','railsmoke','elbows','railhip'],['rail','elbows','railchin','railhip'],['rail'],['rail','railone','elbows'],['elbows','rail','railone','railchin']],
 railone:[['railone','railsmoke','railhip','railpoint'],['railone','railhip','railchin'],['railone'],['railone','railhip'],['railone','elbows']],
 sit:[['sit','siteasy','sitapart','sitlean','sitsmoke','sitchin'],['sit','sitankles','siteasy','sitankles'],['sit'],['sit','sitankles','siteasy'],['sit','sitankles','sitapart']]
}
WAYS.talkboth=WAYS.talk;WAYS.listenhip=WAYS.listen
// and by 1988 with a telephone or a shoulder bag where there was a cigarette, a fan or a basket
const LATER={fan:'under',smoke:'phone',smokepocket:'phone',clutch:'strap',crook:'strap',talkcrook:'talkhip',market:'sack',railsmoke:'railhip',sitsmoke:'sitphone',chart:'clipboard'}
const NAMES=Object.keys(ACTS),ACT=Object.fromEntries(NAMES.map((k,i)=>[k,i]))
// What people on the footway do until it rains; then they stand there under an umbrella, some with a bag in the other hand.
const DRY=new Set(['stand','clasp','behind','fold','under','back','pocket','pockets','talk','talkhip','talkboth','talkpocket','listen','listenhip','phone','call','smoke','lookup','signal']),DRYBAG=new Set(['bag','case','sack','strap','crook','clutch','talkcase','talkcrook','market'])
function acts(shape){return NAMES.map(name=>{
 const a=ACTS[name],L=[[],[],[],[]],put=(n,...g)=>g.forEach((g,i)=>{if(g){const b=shape.at[n]?.[g];if(b===undefined)throw Error('no patch '+n+' '+g);L[i].push(KEYS.indexOf(g),b)}})
 for(const s of ['L','R']){const h=a['h'+s.toLowerCase()]||'hand';put('palm'+s,'E');for(let i=0;i<4;i++)put(h+i+s,'G');put(h+s,0,'E','E',0);put('thumb'+s,'E','G')}
 for(const p of a.props||[]){const at=shape.at[p]||{},g=at.D!==undefined?'D':'E',f=at.E!==undefined?'E':g,far=FARPROPS.has(p);put(p,at.B!==undefined?'B':g,g,f,far?f:0)}
 return {name,L,tris:L.map(l=>{let n=0;for(let i=0;i<l.length;i+=2)n+=TRIS[l[i]];return n}),mode:(a.legs||1)+16*ARMS[a.r||'swing']+1024*ARMS[a.l||'swing'],lean:a.lean||0,nod:a.nod||0,h:a.h||0,calm:a.calm?1:0,talk:a.talk?1:0,wide:a.wide?2.1:1.25,legs:a.legs||1}
})}
const NOW=[];for(const k in LATER)NOW[ACT[k]]=ACT[LATER[k]]
const CHOICE=Object.fromEntries(Object.entries(WAYS).map(([k,l])=>[ACT[k],l.map(w=>w.map(n=>ACT[n]??(()=>{throw Error('no act '+n)})()))]))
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
const SLID=[.655,.84],HOARDED=[2.46,2.68,3.65,3.96] // while the mud of June 1925 lies on footways and road nobody gets through, nor along the wall while the hoardings of 1952 and 1988-91 stand on its footway
function ROUTES(walk,line){
 const lane=n=>LANES.find(l=>l.name===n).pts,back=l=>[...l].reverse(),west=l=>l.filter(q=>q[0]<-141),east=l=>l.filter(q=>q[0]>258)
 // Hospital side, from far up Shan Kwong Road across the mouth of Village Road to the temple and on toward the stands; until 1952 round the
 // garden wall, where the footway is so narrow that two can just pass
 const uphill=[...offset(west(lane('from Shan Kwong Road')),-3.9),...line('Shan Kwong Road north side')],stands=offset(east(lane('from Shan Kwong Road')),-4.4)
 // clear of the railings, which stand .42 m from the kerb: beside them there is no room for two abreast
 walk([...uphill,...line('hospital footway'),...stands],{lanes:[[x=>.52-.42*smooth(-36,-31,x)*smooth(6,0,x),1,1.27,0],[x=>-.12-.34*smooth(-36,-31,x)*smooth(6,0,x),-1,1.16]],gap:9,spread:.16,from:WIDENED,shut:HOARDED})
 walk([...uphill,...line('hospital footway, before the widening'),...stands],{lanes:[[.36,1,1.22],[-.2,-1,1.13]],gap:9,spread:.06,pairs:.08,yoke:0,to:WIDENED,shut:[...SLID,...HOARDED]})
 // the other side of Shan Kwong Road, round the corner building and south along the shops; round the old corner until 1980
 const down=back(offset(west(lane('to Shan Kwong Road')),-3.9)),south=[[-68,-172],[-67,-196],[-63,-216],[-57,-236],[-46,-252]],tight=(x,y)=>max(ROW(x,y),smooth(9,6,hypot(x+7,y+62))),two={lanes:[[(x,y)=>.45-.15*tight(x,y),1,1.22],[(x,y)=>-.42+.11*tight(x,y),-1,1.13]],gap:7.5,spread:.08,pairs:0} // one behind the other: along the row houses the footway is narrow
 walk([...down,...line('Shan Kwong Road south side').filter(q=>q[0]<-15),[-11.7,-56.75],[-10.05,-57.25],[-8.45,-58.35],[-7.2,-60.1],[-6.5,-62.3],[-6.35,-64],[-6.65,-65.6],[-8.1,-69],[-12,-72.4],...back(line('town side of the south road')).filter(q=>q[0]<-15),...south],{...two,from:3.35})
 walk([...down,...line('round the south corner, before 1980'),...south],{...two,to:3.35})
 // along the racecourse; next to the railing nobody walks in pairs here either
 walk([[-40,-262],[-50,-236],[-54.5,-214],...line('racecourse footway'),...back(offset(east(lane('to Shan Kwong Road')),-4.8))],{lanes:[[x=>-.8-.19*smooth(-30,-37,x),1,1.30,0],[x=>-.12-.40*smooth(-30,-37,x),-1,1.20],[x=>.56-.57*smooth(-30,-37,x),1,1.08]],gap:10,share:.8,spread:.13,fence:1,shut:SLID})
}
// ---- crossings beside the hospital. Everybody comes from far down a footway or out of a door and goes on to another one; on
// the way they keep to a line of their own, nearer the wall than the strollers. With the islands of today they wait for the
// green figure at each kerb. Before the junction was rebuilt people crossed where they liked, looking about them at the kerb first.
function CROSSINGS(trip,line){
 const back=l=>[...l].reverse(),part=(name,off,a,b)=>offset(line(name),off).filter(q=>q[0]>a&&q[0]<b)
 const east=part('racecourse footway',1.4,46,215),south=offset(line('racecourse footway').filter(q=>q[0]<-16),.22),kwong=part('Shan Kwong Road south side',.4,-150,-22),side=part('hospital footway',-.62,3,29),round=part('hospital footway, before the widening',-.1,-4,25),town=part('Shan Kwong Road south side',.3,-150,-22),flats=part('town side of the south road',-.45,-80,-22).filter(q=>q[1]<-79)
 const door=[[32.15,-47.3],[32.15,-49.3]],now={from:3.99,signals:1,door0:1},link=[[24,-75.6],[31,-73],[38,-71.3]]
 // each way on its own half of the striped crossings, keeping left
 trip([...door,[31.3,-50.15],[31.3,-56.4],[29.5,-57.1],[25,-57.6],[20.5,-57],[17,-56.5],[16,-63],[16,-64.4],[16.1,-65.9],[18.7,-76.4],...link,...east],[[31.3,-50.15],[17,-56.5],[16.1,-65.9]],{...now,n:3})
 trip([...back(east),...back(link),[16.2,-77.1],[13.9,-66.9],[13.7,-65.5],[14.2,-63.7],[15.1,-56.2],[19,-56.1],[25,-56.7],[29.4,-56.5],[29.4,-50.25],[31,-50.2],[32.15,-49.5],[32.15,-47.3]],[[16.2,-77.1],[14.2,-63.7],[29.4,-56.5]],{...now,door0:0,door1:1,n:3})
 trip([...kwong,[-14.5,-57],[-11.8,-56.8],[-9.9,-57.35],[-8.4,-58.4],[-7.2,-60],[-6.3,-62.1],[-5.6,-64.5],[1.8,-64.5],[8,-64.6],[14.5,-64.9],[16.1,-66],[18.7,-76.4],...link,...east],[[-5.6,-64.5],[16.1,-66]],{from:3.35,signals:1,n:2,slot:9})
 trip([...south,[-6,-88.2],[8,-81.1],[13.3,-79.2],[15.3,-78],[15.6,-77.2],[13.9,-66.9],[12.5,-65.9],[6,-66],[1.7,-66.1],[-5.6,-66.1],[-7.9,-69.6],[-10.1,-70.8],[-13,-71.9],[-20.3,-75.6],...back(flats)],[[15.6,-77.2],[1.7,-66.1]],{from:3.35,signals:1,n:2,slot:9})
 // until 1980: from the hospital's own gate and door, from the town along Shan Kwong Road and up from the flats in the south. The gate of the first
 // thirty years stood five metres farther out than the door of 1956.
 const old={cycle:58,n:3},first=[[27.5,-53.9],[27.6,-54.95]],door56=[[33.1,-47.3],[33.1,-49]]
 for(const [d,kerb,near,ring,from,to,come] of [[first,[30.6,-55.55],[31.4,-56],[[-6.8,-57.2],[-2.6,-54.4],...round.filter(q=>q[0]>1)],-9,2.54,town],[door56,[33.4,-50.3],[34.6,-49.6],[[-9.4,-57.6],[-3,-54],[2.6,-48.2],...side],2.98,3.35,kwong]]){const o={...old,from,to,shut:SLID}
  trip([...d,kerb,[31,-62],[30.5,-69.5],[34.5,-71.6],...east],[kerb],{...o,door0:1});trip([...back(east),[46,-70.6],[43,-69],[37,-59],near,...back(d)],[[43,-69]],{...o,door1:1})
  trip([...come,[-13,-56.6],...ring,...back(d)],[ring[0]],{...o,door1:1,n:4})}
 // from the flats; until 1946 round the low wall of the two houses in the corner
 trip([...part('round the south corner, before 1980',-.3,-80,-22).filter(q=>q[1]<-79).reverse(),[-20.8,-77.7],[-13.8,-75.5],[-9.3,-73.9],[2,-83],[13,-78.9],[22,-75.9],...link,...east],[[-9.3,-73.9]],{...old,to:2.36,shut:SLID})
 trip([...flats,[-20.3,-75.6],[-13.6,-72.8],[-9.6,-71.6],[2,-83],[13,-78.9],[22,-75.9],...link,...east],[[-9.6,-71.6]],{...old,from:2.36,to:3.35})
}
// ---- standing about: a hawker, a sweeper, people waiting. No level is given, so they stand on the footway of the day.
const STREETLIFE=[
 {kind:'coolie',x:-29.6,y:-53.95,face:268,act:'hawk',from:-1,to:2.9,seed:.31},{kind:'street',x:-28.55,y:-54.15,face:176,act:'talk',from:-1,to:2.9,seed:.52},{kind:'street',x:-30.65,y:-54.05,face:4,act:'listen',from:-1,to:3.3,seed:.77},
 {kind:'street',x:69,y:-49.3,face:255,act:'listenhip',from:1.5,to:9,seed:.12},{kind:'street',x:70.2,y:-49.2,face:190,act:'talk',from:1.5,to:9,seed:.64},{kind:'street',x:20.4,y:-48.9,face:262,act:'phone',from:5.4,to:9,seed:.41},
 {kind:'street',x:-10.6,y:-58.6,face:20,act:'behind',from:2.4,to:3.2,seed:.23},{kind:'street',x:-19,y:-75.6,face:-40,act:'fold',from:3.4,to:9,seed:.86},{kind:'street',x:-51.2,y:-109.6,face:52,act:'talk',from:-1,to:9,seed:.71},{kind:'street',x:-50.5,y:-108.7,face:232,act:'listen',from:-1,to:9,seed:.18},
 {kind:'worker2000',x:36,y:-50.2,face:185,act:'sweep',from:4.2,to:9,seed:.35,night:-1,dry:1},{kind:'street',x:104,y:-69.6,face:250,act:'fold',from:-1,to:9,seed:.93},{kind:'street',x:105.3,y:-69.4,face:235,act:'listenhip',from:-1,to:9,seed:.44},{kind:'police',x:27,y:-73.4,face:120,act:'behind',from:2.45,to:3.3,seed:.5},
 // before the door of 1956: an amah with a child on her back and one by the hand, talking; a pram; somebody reading; hawkers with customers bent over the baskets; a sweeper
 ...[['amah',52.3,-48.75,-15,'babyback',.36],['visitor1950',53.25,-48.6,200,'talkcrook',.62],['visitor1950',52.75,-49.35,95,'listen',.17],['kid',53.55,-49.25,170,'stand',.44],['amah',39.6,-49.15,8,'pram',.71],['visitor1950',40.35,-48.45,250,'crook',.29],['street',62.4,-49.3,235,'read',.83],
  ['coolie',74.4,-49.5,268,'hawk',.55],['amah',73.5,-50.05,48,'market',.12],['street',75.3,-50.1,130,'squatrest',.91],['street',74.7,-50.5,95,'chin',.27],['worker1950',18.2,-50.1,200,'sweep',.48],['street',26.4,-49.4,300,'smokepocket',.37],['street',27.1,-50.0,125,'talkpocket',.68],['street',26.2,-50.25,45,'listen',.05],
  ['kid',45.6,-49.6,190,'stand',.33],['kid',44.9,-49.9,20,'point',.79],['street',57.9,-49.9,185,'babybag',.23]].map(([kind,x,y,face,act,seed])=>({kind,x,y,face,act,seed,from:2.99,to:3.34,exact:1})),
 // earlier, along the garden wall and by the racecourse: chair coolies and hawkers at rest, women on the way from market
 ...[['coolie',47.3,-51.15,250,'squatrest',.42],['coolie',48.1,-51.0,285,'squatsmoke',.77],['street',49.2,-50.7,215,'smoke',.22],['amah',57.3,-50.2,170,'babyback',.58],['amah',58.2,-50.4,195,'market',.13],['kid',57.8,-51.0,80,'stand',.9],['coolie',73.6,-50.6,262,'eat',.31],['street',84.2,-50.9,200,'talk',.66],['street',85.1,-51.3,150,'listen',.45],['coolie',24.8,-71.6,95,'squatrest',.52],['street',25.9,-71.5,110,'smokepocket',.18]].map(([kind,x,y,face,act,seed])=>({kind,x,y,face,act,seed,from:-1,to:2.5,exact:1})),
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
const LAWN32=()=>{const o={from:1.98,to:2.09,night:-1,dry:1,page:1},late={...o,from:2.36,to:2.47},DRIVE=[[3.1,-23.9],[-3.3,-27.3],[-7.6,-29.0],[-8.2,-30.0],[-3.9,-28.2],[2.2,-24.9],[3.1,-23.9]],car=garden(4.4,9.6)
 return [
  {...o,kind:'gardener',act:'squatwork',x:-2.72,y:-38.1,face:112,seed:.33},{...o,kind:'gardener',act:'water',x:.2,y:-40.1,face:-58,seed:.71},{...o,kind:'gardener',act:'squatwork',x:4.4,y:-41.9,face:118,seed:.12},{...o,kind:'coolie',act:'sweep',x:-9.6,y:-34.4,face:-20,seed:.52},
  {...o,kind:'porter',act:'behind',x:car[0]+.2,y:car[1]-1.5,face:-150,seed:.44},
  {...o,kind:'amah',act:'pram',x:0,y:0,path:DRIVE,speed:.66,seed:.23,start:4,loop:1},{...o,kind:'kid',act:'stand',x:0,y:0,path:DRIVE,speed:.66,seed:.83,start:4.4,beside:.75,loop:1},
  {...o,kind:'visitor1920',act:'talk',x:0,y:0,path:DRIVE,speed:.72,seed:.36,start:24,beside:-.3,loop:1},{...o,kind:'guest1932',act:'parasol',x:0,y:0,path:DRIVE,speed:.72,seed:(3+33*225+.5)/7919,start:24,beside:.42,loop:1},
  {...o,kind:'nurse1930',act:'help',x:9.0,y:-33.2,face:98,seed:.41},{...o,kind:'patient',act:'cane',x:9.62,y:-33.1,face:98,seed:.66},
  // the working yard behind the fence: washing done in basins, blankets hung out, coal dust swept up
  {...o,kind:'amah',act:'squatwork',x:23.35,y:-1.72,face:96,seed:.47},{...o,kind:'amah',act:'reach',x:33.9,y:-24.35,face:84,seed:.15},{...o,kind:'coolie',act:'sweep',x:36.2,y:-4.6,face:35,seed:.77},{...late,kind:'amah',act:'reach',x:32.6,y:-26.9,face:80,seed:.61},
  {...late,kind:'gardener',act:'squatwork',x:4.4,y:-41.9,face:118,seed:.27},{...late,kind:'gardener',act:'water',x:-6.4,y:-39.2,face:62,seed:.58},{...late,kind:'nurse1950',act:'help',x:9.0,y:-33.2,face:98,seed:.24},{...late,kind:'patient',act:'cane',x:9.62,y:-33.1,face:98,seed:.38}]}
// The raising gang of April 2007, where the page comes to rest: on the girders of the eleventh storey, on the bundles of deck and the planks
// that lie there, and on the finished deck below. u along the front of the tower, v into it.
const GANG=()=>[[12.0,5.35,.24,'squatwork',70],[13.25,5.45,.24,'point',-60],[35.5,5.15,.24,'lookup',20],[36.8,5.1,.24,'signal',40],[28.4,11,.24,'clipboard',-90],[21.2,2.2,-.11,'back',-70],[17.2,1.1,-.17,'stand',0],[30.7,1.1,-.17,'signal',180],[26.4,9.9,-.17,'tie',0],[30.6,9.9,-.17,'reach',180],
 [6.1,17.5,-3.51,'clipboard',110],[5.0,18.2,-3.51,'point',-70],[27.2,4.6,-3.51,'load',10],[33.5,14.2,-3.51,'sweep',60]].map(([u,v,h,act,turn],i)=>({kind:'worker2000',act,x:-35.1+u*.75471-v*.65606,y:-32.5+u*.65606+v*.75471,z:108.5+h,face:41+turn,exact:1,from:5.984,to:6.016,seed:(.07+i*.618)%1,night:-1,page:1}))
// The forecourt since 1991 for the views of the page: who waits for a taxi, who is brought to one, who comes to visit. While the tower is
// being built, 2003 to 2008, its western half belongs to the lorries.
const FORECOURT=()=>{const always={from:3.97,to:9,night:-1,page:1,open:1},then={...always,to:5.1},now={...always,from:7.12},both=(...l)=>l.flatMap(q=>[{...q,...then},{...q,...now,seed:(q.seed+.31)%1}]),
  // whoever walks here in every year is somebody else each time, and at another place
  each=(q,...starts)=>[then,{...always,from:5.1,to:7.12},now].map((when,i)=>({...q,...when,seed:(q.seed+.37*i)%1,start:starts[i]})),
 RAMP=[[-8.9,-25.6],[-13,-24.7],[-19,-22.6],[-21.4,-22.0],[-22.1,-22.7],[-21.3,-23.4],[-18,-24.3],[-12.5,-26.3],[-9.3,-27.1],[-8.4,-26.5],[-8.9,-25.6]],
 EDGE=[[44.3,-39.1],[15,-38.9],[14.1,-39.35],[15,-39.8],[44.3,-40],[45.1,-39.55],[44.3,-39.1]],DOORS=[[36.6,-36.95],[44.6,-36.95],[45.1,-37.25],[44.6,-37.6],[36.6,-37.6],[36.1,-37.25],[36.6,-36.95]],EAST=[[61.6,-41.1],[71.5,-41.1],[72,-41.6],[71.5,-42.1],[61.6,-42.1],[61.1,-41.6],[61.6,-41.1]]
 return [
  ...both({kind:'street',act:'case',x:-4.75,y:-24.95,face:-70,seed:.127},{kind:'visitor2000',act:'talk',x:-5.5,y:-24.55,face:-20,seed:.57},{kind:'patient',act:'cane',x:1.75,y:-25.05,face:-120,seed:.31,dry:1},{kind:'visitor2000',act:'help',x:2.35,y:-24.95,face:-125,seed:.66,dry:1},
   {kind:'nurse2000',act:'wheelchair',x:0,y:0,path:RAMP,speed:.60,seed:.37,start:9,loop:1,dry:1},
   {kind:'visitor2000',act:'talkhip',x:-17.6,y:-27.35,face:150,seed:.22},{kind:'street',act:'listen',x:-18.45,y:-26.9,face:-28,seed:.483},{kind:'kid',act:'stand',x:-18.35,y:-27.8,face:35,seed:.45},
   {kind:'porter',act:'signal',x:-9.0,y:-28.5,face:-12,seed:.63}),
  ...each({kind:'nurse2000',act:'wheelchair',x:0,y:0,path:EDGE,speed:.64,seed:.19,loop:1,dry:1},21,47,72),...each({kind:'doctor2000',act:'chart',x:0,y:0,path:DOORS,speed:1.0,seed:.52,loop:1,dry:1},3,11,16),
  ...each({kind:'porter',act:'trolley',x:0,y:0,path:EAST,speed:.82,seed:.74,loop:1,dry:1},5,21,13),{...always,from:5.5,to:6.6,kind:'visitor2000',act:'phone',x:22.4,y:-41.5,face:75,seed:.83},{...always,from:5.5,to:6.6,kind:'visitor2000',act:'bag',x:23.2,y:-41.15,face:155,seed:.28},
  // on the terrace of 2008; before that a hedge stood along its rail
  {...always,from:7.9,kind:'visitor2000',act:'rail',x:-3.2,y:-24.8,z:13.56,face:-92,rail:1.24,exact:1,seed:.41,dry:1},{...always,from:7.9,kind:'nurse2000',act:'railone',x:-2.5,y:-24.78,z:13.56,face:-120,rail:1.24,exact:1,seed:.15,dry:1}]}
const seat=(x,y,deg,o)=>({x:x-.24*sin(deg*RAD),y:y+.24*cos(deg*RAD),face:deg-90,seat:.455,act:'sit',night:-1,dry:1,...o}),slide=(x,y,deg,d)=>[x+d*cos(deg*RAD),y+d*sin(deg*RAD),deg]
const GARDEN=()=>[
 // on the benches of estate.js: two under the garden wall before the entrance of 1932, two at the west court, one beside the second house until the yard was dug
 seat(...slide(2.75,-13.9,111,-.4),{kind:'patient',from:2.1,to:3.4,seed:.18}),seat(...slide(2.75,-13.9,111,.42),{kind:'visitor1920',act:'sittalk',from:2.1,to:3.4,seed:.46}),seat(...slide(7.1,-29.4,96,.1),{kind:'patient',act:'sitread',from:2.1,to:3.4,seed:.77}),
 seat(...slide(...garden(-11,-5.9),142.6,-.4),{kind:'visitor1920',act:'sitread',from:-1,to:3.4,seed:.35}),seat(...slide(...garden(-12.2,-10.1),130.6,-.35),{kind:'amah',from:-1,to:2.9,seed:.52}),seat(...slide(...garden(-12.2,-10.1),130.6,.3),{kind:'kid',from:-1,to:2.9,seed:.61}),
 seat(...slide(...garden(23.4,9.6),14.6,.35),{kind:'patient',from:-1,to:1.38,seed:.41}),
 // the forecourt of 1956: a nurse takes a patient out in a wheelchair
 {kind:'nurse1950',act:'wheelchair',x:0,y:0,path:[[45.6,-40.95],[45,-41.4],[31.4,-41.4],[30.7,-40.95],[31.4,-40.5],[45,-40.5],[45.6,-40.95]],from:2.99,to:3.6,speed:.62,seed:.29,start:12,loop:1,night:-1,dry:1},
 at(4.5,17.6,{kind:'gardener',act:'sweep',from:-1,to:1.05,seed:.21,face:20,night:-1,dry:1}),at(17.0,19.6,{kind:'gardener',act:'water',from:-1,to:1.38,seed:.62,face:130,night:-1,dry:1}),
 // a nurse takes a patient round the fountain and along the front of the house
 ...[[0,'nurse1920','help',.33,0],[.62,'patient','stand',.12,-.35]].map(([o,kind,act,seed,late])=>line(ROUND,{kind,act,from:-1,to:1.03,speed:.60,seed,film:'fountain',start:.6+late,beside:o-.3,loop:1,night:-1})),
 // the photograph of about 1920: a boy on the landing between the woman and the man, two servants on the west lawn
 at(9.1,.75,{kind:'boy1920',z:11.05,face:-42,act:'stand',from:-1,to:.02,seed:.4}),at(-4.5,-12.4,{kind:'porter',face:-60,act:'stand',from:-1,to:.6,seed:.3}),at(2.5,2.2,{kind:'porter',face:20,act:'sack',from:-1,to:.6,seed:.8}),
 at(20.6,21.6,{kind:'visitor1920',from:-1,to:.62,toward:[21.6,22.4],seed:.27,act:'talk'}),at(21.6,22.4,{kind:'visitor1920',from:-1,to:.62,toward:[20.6,21.6],seed:.58,act:'listen'}),
 // September 1922: visitors come in from the street, through the lower garden, up to the lanterns and round the fountain to the door. The number at the end says when they pass the gate, or the landing.
 ...[['lady1920','bag',1.02,.31,-3.7,GATE],['gent1920','stand',1.02,.62,-3.5,GATE],['boy1920','stand',1.02,.2,-6,GATE],['coolie','pole',.95,.4,1.2,GATE],['visitor1920','cane',.96,.47,2.4,LANDING],['visitor1920','parasol',.96,.71,2.9,LANDING]].map(([kind,act,speed,seed,cue,pass],i)=>line([...STREETIN,...offset(WAYIN,i%2*.55-.3),...(kind==='coolie'?[[8.6,4.1],[2,3.8],[-1.2,2.4],[-1.9,-1],[-1.9,-7]]:toSteps(i===5?-1:1,i%2?1.25:.9))],{kind,act,from:-1,to:.62,speed,seed,night:-1,film:'gate',pass,cue,site:1})),
 // The thirties on the new lawn and the white drive: gardeners at the long beds, the driver beside the car, an amah with a pram and a child, a couple on their way round, a nurse with somebody who is learning to walk again.
 // After the war gardeners and patients only. For the views of the page; the film has the guests to itself.
 ...LAWN32(),...FORECOURT(),...GANG(),
 // October 1926: the patients come back
 ...[[1,.9,'patient','cane',.60,.31,10.8],[1,1.45,'nurse1920','help',.60,.71,10.3],[-1,1.1,'visitor1920','case',.86,.47,6.3],[-1,1.2,'porter','sack',.86,.36,12.7]].map(([side,v,kind,act,speed,seed,cue])=>line([...offset(WAYIN,v>1.15?.3:-.25),...toSteps(side,v)],{kind,act,from:.93,to:1.03,speed,seed,film:'reopening',pass:garden(side>0?11.35:6.3,v),cue}))]
// ---- the opening of the Central Block, 18 May 1932: guests before the entrance. u along the ward wall from the door toward the street, v out from it
const FRONTDOOR=[13.59,-18.2],ALONG=[.4465,-.8948]
// The guests of 18 May 1932 sit and stand before the entrance as in the photograph: metres to the right of the door and which of his or her kind.
// Nurses look on from both sides; the photographer has his camera on the axis of the path.
const ROWS32=[[-4.13,-3.48,-2.92,-2.37,-1.87,-1.38,-.88,-.38,.12,.6,1.08,1.59,2.08,2.58,3.08,3.75,4.33],[-3.97,-3.22,-2.56,-2.09,-1.62,-1.15,-.58,-.05,.51,1.03,1.61,2.14,2.77,3.29,3.93]]
// How they sit and stand there: hats, books, purses and a fan on their knees, some with one leg over the other; behind them hands at the back, at the lapel, in front.
const SAT=['sitbook','sithands','sithat','sitbook','sitfolded','sitbag','sitcross','sitbook','sitwait','sitbag','sitpaper','sitbook','sithatknee','sitbook','sitcross','sitfan','sitwait'],STOOD=['behind','clasp','back','stand','behind','stand','back','under','fold','behind','stand','behind','back','stand','behind']
const OPENING=()=>{
 const at=(u,v)=>({x:FRONTDOOR[0]+ALONG[0]*u+ALONG[1]*v,y:FRONTDOOR[1]+ALONG[1]*u-ALONG[0]*v,from:1.975,to:2.09,night:-1,dry:1})
 // They look at the camera, some of them past it: 10 says that somebody holds this pose, the rest is how far the head is turned from the way he sits
 const n=GUESTS.length,guest=(i,k)=>(i+n*floor(k*7900/n)+.5)/7919,lens=at(0,9.9)
 return [...ROWS32.flatMap((row,j)=>row.map((u,k)=>{const q=at(u+(hash(k,j,9)-.5)*.07,(j?1.10:1.62)+(hash(k,j,8)-.5)*(j?.20:.10)),face=206.5-(j?0:u*2.6)+(hash(k,j,3)-.5)*(j?20:15),turn=(atan2(lens.y-q.y,lens.x-q.x)/RAD-face+540)%360-180,past=hash(k,j,5);return {...q,exact:1,kind:'guest1932',seed:guest(j*17+k,hash(k,j)),face,look:10+max(-26,min(26,turn+(past<.72?(past-.36)*14:(past-.86)*170)))*RAD,act:(j?STOOD:SAT)[k]}})),
  ...[[-6.0,1.35,-20,'clasp'],[-6.55,1.05,-34,'talk'],[-7.05,1.6,8,'listen'],[-8.3,2.2,-40,'fold'],[5.9,1.3,22,'clasp'],[6.5,.95,40,'under'],[7.15,1.5,2,'talk']].map(([u,v,turn,act],i)=>({...at(u,v),kind:'nurse1930',face:206.5-turn,act,seed:(i*.217+.08)%1})),
  {...lens,kind:'guest1932',seed:guest(32,.5),face:26.5,act:'photograph'},{...at(1.15,10.5),kind:'porter',seed:.4,face:32,act:'case'}]}
// The same day on the balconies above, where the camera rises: [run, metres along it, storey, who, turn, act]. Run 0 looks over the garden, run 1 toward Shan Kwong Road.
const RUNS=[[6.88,-12.4,.447,-.8945,-153.4],[14.3,-27.25,-.0174,-.9998,181]],STOREY=[13.34,16.76,20.18,23.6],PARAPET=1.105
// A last number moves somebody back from the rail.
const BALCONY=()=>[[0,1.5,0,'visitor1920',10,'elbows'],[0,2.15,0,'visitor1920',-34,'railhip'],[0,2.75,0,'visitor1920',-70,'talkpocket',.35],[0,4.9,0,'nurse1930',84,'tray',.45],[0,7.2,0,'visitor1920',22,'railpoint'],[0,7.85,0,'visitor1920',-10,'elbows'],[0,8.5,0,'visitor1920',-55,'clutch',.3],[0,11.1,0,'doctor1920',52,'talk',.2],[0,11.9,0,'visitor1920',-48,'behind',.25],[0,11.5,0,'visitor1920',6,'listen',.8],[0,14.6,0,'nurse1930',14,'rail'],[0,15.2,0,'nurse1930',-42,'talkhip'],[1,2.3,0,'visitor1920',0,'elbows'],[1,2.95,0,'visitor1920',-30,'railone'],[1,3.7,0,'visitor1920',-74,'fan',.35],
 [0,1.3,1,'nurse1930',-12,'railone'],[0,4.6,1,'visitor1920',-8,'elbows'],[0,5.25,1,'visitor1920',-32,'talkcrook'],[0,5.8,1,'visitor1920',-78,'listen',.45],[0,8.6,1,'nurse1930',94,'chart',.5],[0,12.2,1,'visitor1920',30,'railchin'],[0,12.85,1,'visitor1920',0,'elbows'],[0,15.1,1,'visitor1920',24,'railsmoke'],[1,2.7,1,'nurse1930',30,'clasp',.2],[1,4.0,1,'visitor1920',8,'rail'],[1,4.65,1,'visitor1920',-26,'railpoint'],[1,6.6,1,'visitor1920',-80,'wave'],
 [0,2.1,2,'visitor1920',12,'elbows'],[0,2.7,2,'visitor1920',-28,'railhip'],[0,6.4,2,'nurse1930',-88,'stand',.4],[0,11.2,2,'visitor1920',-10,'elbowtalk'],[0,11.85,2,'visitor1920',-40,'listenhip'],[1,2.6,2,'visitor1920',0,'railone'],[1,3.7,2,'visitor1920',-24,'elbows'],[1,5.6,2,'nurse1930',10,'clasp'],[0,4.4,3,'nurse1930',16,'elbows'],[0,5.0,3,'nurse1930',-24,'railchin'],[0,12,3,'visitor1920',0,'rail'],[1,4.4,3,'visitor1920',-12,'brow']].map(([k,d,j,kind,turn,act,back=0],i)=>{const [x,y,c,n,face]=RUNS[k],e=.56+back;return {kind,x:x+c*d-n*e,y:y+n*d+c*e,z:STOREY[j],face:face+turn,act,exact:1,rail:/^(rail|elbow)/.test(act)?PARAPET:undefined,from:1.975,to:2.09,night:kind==='nurse1930'?0:-1,seed:(i*.618+.31)%1}})
// The years of the occupation: two nurses on night duty under the verandah lamps, and a patient who cannot sleep.
const WATCH=()=>[[0,11.3,1,'nurse1930',8,'rail'],[0,11.9,2,'nurse1930',-20,'stand'],[0,5.2,2,'patient',0,'railone']].map(([k,d,j,kind,turn,act],i)=>{const [x,y,c,n,face]=RUNS[k];return {kind,x:x+c*d-n*.56,y:y+n*d+c*.56,z:STOREY[j],face:face+turn,act,rail:act.startsWith('rail')?PARAPET:undefined,from:2.2,to:2.4,seed:.23+i*.31}})
// Patients, nurses and visitors on the balconies of the South Wing before these were glazed in: [x, storey, who, turn, act]
const DECK=[14.21,17.57,20.95,24.38,27.79,31.21]
const SOUTHSIDE=()=>[[26.3,0,'patient',10,'elbows'],[26.95,0,'nurse1950',62,'talkchart'],[37.1,0,'nurse1950',-88,'tray'],[44.6,0,'visitor1950',24,'railsmoke'],[45.3,0,'visitor1950',-18,'elbows'],[30.6,1,'patient',-8,'elbows'],[31.25,1,'visitor1950',38,'railhip'],[31.8,1,'visitor1950',72,'baby'],[38.3,1,'nurse1950',86,'chart'],[44.4,1,'patient',8,'railchin'],[26.6,2,'patient',0,'railone'],[41.6,2,'patient',-6,'elbows'],[42.25,2,'nurse1950',40,'help'],[30.5,3,'visitor1950',-14,'elbows'],[31.15,3,'patient',26,'railone'],[41.9,3,'patient',10,'railchin'],[45.2,3,'nurse1950',20,'railone'],
 [26,4,'nurse1950',-70,'stand'],[34.5,4,'patient',-8,'elbows'],[35.15,4,'visitor1950',34,'railpoint'],[38.2,4,'visitor1950',0,'smoke'],[34.7,5,'patient',0,'rail'],[44.5,5,'visitor1950',-34,'listen'],[45.2,5,'patient',30,'railone']].map(([x,j,kind,turn,act],i)=>({kind,x,y:/^(rail|elbow)/.test(act)?-37.87:-37.68,z:DECK[j],face:turn-90,act,exact:1,rail:/^(rail|elbow)/.test(act)?1.07+(j>4?.17:0):undefined,from:2.985,to:3.19,seed:(i*.618+.17)%1}))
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
 guest1932:['guest1932',GUESTS.length]}
// What each kind does when nobody says so.
const HABIT={nurse:['clasp','stand','listen','talk'],doctor:['behind','stand','talk','clasp'],surgeon:['clasp','stand','fold'],patient:['stand','under','clasp'],visitor:['stand','talk','clasp','behind','bag'],amah:['clasp','stand','sack'],worker:['tie','reach','hammer','hang','stand','tie'],coolie:['pole'],gardener:['sweep','water','stand'],porter:['stand','case','clasp'],police:['akimbo','behind']}
const RIGGERS=['squatwork','signal','reach','weld','stand','squatwork'] // on the steel, high up
// When the shots of the film begin on the clock of the world, for people whose walk is timed to a shot. The director can pass s.cue, seconds into the shot, instead.
const CUE={gate:67,fountain:82,verandah:97,reopening:153,'opening 1932':278,tram:316,'balconies 1956':410,1993:622,'blue hour':943,'the lamp':985}
// In a shot whose light changes, the same people stay from the first picture to the last: [night people or day people, how busy].
const STEADY={mist:[0,.7],reopening:[0,.85],'first steel':[0,.7],'blue hour':[1,.9],'race night':[1,.9],'the lamp':[1,.85],epilogue:[1,.85]}
// Years at which the picture can come to rest: whoever is there at such a moment is there entirely.
const RESTS=[0,.05,.68,.965,1,2,2.215,2.25,2.655,3,4,5,5.5,6,7,8]
const FADE=.005 // how much of a year somebody takes to come or go when the years pass slowly; when they rush by, it takes most of a second
const KERB=.125 // footways stand this much above the carriageway
export async function build(ctx){
 const {engine,height,rng,asked={people:[]},opts={}}=ctx,detail=ctx.detail??1,shape=shapes(),tris=shape.n,move=acts(shape),cast=[],pool={},r=rng(1922)
 // ---- dress everybody
 const join=(name,o)=>{if(o.walk===ACT.load)o.hat=null;const t=outfit(shape,o);t.wear=[o.f?1:0,o.top,o.hat||'',...[...tone(o.c[0]),...tone(o.c[o.own||o.leg!=='bareP'?1:0])].map(sqrt)];t.walk=o.walk||ACT.stand;t.rain=ACT[r()<.25?'umbrellabag':'umbrella'];(pool[name]||(pool[name]=[])).push(cast.push(t)-1);return t}
 // What they carry and do on the way, by time and by who they are: [act, share]
 const labour=o=>/^(crop|sam|short)P/.test(o.leg)&&!o.f,choose=l=>{let a=0;for(let i=1;i<l.length;i+=2)a+=l[i];let q=r()*a;for(let i=0;i<l.length;i+=2)if((q-=l[i+1])<=0)return l[i];return l[0]}
 const habit=(e,o)=>{if(o.kid)return 'stand';if(o.stoop>.45&&r()<.6)return r()<.75?'cane':'back'
  if(o.f)return choose(e<3?['stand',.16,'crook',.16,'market',.16,'parasol',.13,'bag',.08,'sack',.07,'clutch',.08,'babyback',o.age<.7?.10:0,'baby',o.age<.5?.05:0,'marketbag',.05]:['stand',.18,'strap',.20,'crook',.12,'bag',.12,'sack',.11,'bags',.08,'phone',e>4?.17:0,'call',e>3?.04:0,'baby',o.age<.4?.03:0])
  return choose(e<3?(labour(o)?['stand',.34,'pole',.24,'load',.12,'sack',.10,'smoke',.06,'crate',.08,'behind',.06]:['stand',.30,'cane',o.top==='suit'||o.skirt?.13:0,'case',.13,'behind',.10,'pocket',.12,'smokepocket',.07,'back',.06,'cage',o.age>.5?.06:0,'pocketcase',.05]):['stand',.28,'pocket',.12,'pockets',.06,'case',.11,'pocketcase',.06,'sack',.12,'strap',.06,'phone',e>4?.16:0,'call',e>3?.05:0,'behind',o.age>.7?.2:0])}
 const extras4=(e,o)=>{if(e>3&&!o.kid&&o.top!=='suit'){if(r()<.22){o.pack=1;o.extra=['pack'];o.c[4]=r.pick(['#22252b','#3a4a63','#5a2a2a','#4a4f45'])}else if(r()<.24)o.strap=1}return o}
 const hue=(name,e,o)=>{o.hue=e>2&&/^(tee|polo)/.test(name)||e>1&&/^(frock|blouse)/.test(name)||e===1&&name==='qipao'?2:1;return o}
 for(let e=0;e<6;e++){const n=Math.round(44*mix(.6,1,detail));for(let i=0;i<n;i++){const [name,,f]=pickFrom(r,STREET[e]),o=hue(name,e,extras4(e,civilian(r,e,name,f)));o.walk=ACT[habit(e,o)];join('street'+e,o)
   if(e===5&&(o.top!=='x')){const q={...o,mask:1};join('masked',q)}if((e===4||e===5)&&i%2===0)join('sars',{...o,mask:r()<.75?1:0})}
  for(let i=0;i<8;i++){const g=i%2,o=civilian(r,e,e<2?(g?'samfuW':'servant'):e<4?(g?'pupilG':'pupilB'):(g?r.pick(['teeW','pupilG']):r.pick(['tee','pupilB'])),!!g,{kid:1,age:.05});hue(o.up==='knit'?'tee':'',e,o);join('kid'+e,o);if(e===5)join('kidmasked',{...o,mask:1})}
  for(let i=0;i<(e<2?14:8);i++){const [name,,f]=pickFrom(r,[['suit',.3,0],['white',e<2?.22:0,0],['changshan',e<2?.22:0,0],['magua',e<2?.06:0,0],[e<2?'qipao':'frock',.3,1],['shirt',e<2?.03:.2,0]]),o=hue(name,e,civilian(r,e,e<1&&name==='qipao'?'frock':name,f));o.walk=ACT[habit(e,o)];join('visitor'+e,o)}}
 for(const k in KINDS)for(let i=0;i<KINDS[k][1];i++){const e=/2020/.test(k)?5:/2000|patient2|police3/.test(k)?4:/1950|patient1|police/.test(k)?2:/1930/.test(k)?1:0,o=civilian(r,e,KINDS[k][0],false);join(k,o)}
 pool.police2=pool.police;await breathe();
 // Nobody walks beside a double: the walkers of a year come in an order in which everybody looks unlike the seven before and after him.
 const unlike=(a,b)=>{const u=a.wear,v=b.wear,d=i=>hypot(u[i]-v[i],u[i+1]-v[i+1],u[i+2]-v[i+2]);return (u[0]!==v[0]?.5:0)+(u[1]!==v[1]?.15:0)+(u[2]!==v[2]?.2:0)+1.6*d(3)+d(6)}
 const queue=l=>{ // places are exchanged as long as that sets people who look alike farther apart
  const n=l.length,q=l.map((c,i)=>i),alike=l.map(a=>l.map(b=>exp(-unlike(cast[a],cast[b])/.16))),near=i=>{let s=0;for(let k=1;k<8;k++)s+=(alike[q[i]][q[(i+k)%n]]+alike[q[i]][q[(i+n-k)%n]])/(k<2?.4:k);return s},swap=(i,j)=>{const a=q[i];q[i]=q[j];q[j]=a}
  for(let m=0;m<n*80;m++){const i=floor(hash(m,n,1)*n),j=floor(hash(m,n,2)*n),was=near(i)+near(j);swap(i,j);if(near(i)+near(j)>was)swap(i,j)}return q.map(i=>l[i])}
 const turns={};for(const k of ['street0','street1','street2','street3','street4','street5','sars']){const l=pool[k];await breathe();if(l)turns[k]=[queue(l),queue(l.filter(c=>cast[c].slow===1))]}
 turns.masked=turns.street5.map(l=>l.map(c=>pool.masked[pool.street5.indexOf(c)]))
 // ---- one table of figures and one list of patches per grid. On a race night 1,705 people can be in the picture at once.
 const ROWS=1760,WIDE=52,fig=new Float32Array(ROWS*WIDE),figT=new T.DataTexture(fig,WIDE/4,ROWS,T.RGBAFormat,T.FloatType);figT.needsUpdate=true
 // The shadow of somebody who dissolves goes with him
 const races=U(0),mover=engine.mover(),mat=engine.material({name:'people',mover,alive:true,tinted:false,side:T.DoubleSide,cut:'flat in vec4 vE;uniform vec4 uScene;void cut(){if(vE.w<1.&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uScene.w*.61803399)>vE.w)discard;}',uniforms:{tShape:U(shape.texture(AIM.flat())),tFig:U(figT),uRaces:races},vertex:MOVE.replaceAll('AIM0',''+shape.n*3),surface:PAINT}),lists={}
 const list=(key,g,size,cast=true)=>{const [nu,nv]=GRID[g],c=nu+1,geo=new T.InstancedBufferGeometry(),id=new Float32Array(c*(nv+1)*3),ix=[];for(let i=0;i<c*(nv+1);i++)id[i*3]=i;for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*c+i;ix.push(a,a+1,a+c+1,a,a+c+1,a+c)}
  geo.setAttribute('position',new T.BufferAttribute(id,3));geo.setIndex(ix);const a=new T.InstancedBufferAttribute(new Float32Array(size*2),2);a.setUsage(T.DynamicDrawUsage);geo.setAttribute('aPart',a);geo.instanceCount=0
  const m=new T.Mesh(geo);m.frustumCulled=false;m.visible=false;m.name='people '+key;m.userData.size=1.8;engine.add(m,mat,{cast,probe:false});return lists[key]={a:a.array,at:a,geo,m,n:0,max:size,tris:nu*nv*2}}
 await breathe();const L5=KEYS.map((g,i)=>list(g,g,[160,800,1536,6144,9216,4096,6144][i])),LE=list('dots','F',ROWS,false),CE=shape.at.crowd.F,SE=shape.at.seated.F
 // ---- candidates of this frame: x y z yaw phase gait stride slope side seed fade seat look time | cast, act, distance share, inside the picture
 const MAX=ROWS,spot=new Float32Array(MAX*32),V=new Float32Array(MAX*16),I=new Int32Array(MAX*3);let n=0,ex=0,ey=0,ez=0,lens=1,page=false,was=new Map(),is=new Map(),half=0 // where in spot everybody's pose in the last picture and in this one is kept
 const cam={f:new T.Frustum(),m:new T.Matrix4(),s:new T.Sphere()}
 const put=(t,a,x,y,z,yaw,ph,g,str,sl,side,seed,fade,h=0,look=0,time=0)=>{
  if(n>=MAX||fade<=.004)return false;const c=cast[t],dx=x-ex,dy=y-ey,dz=z+.9-ez,d=sqrt(dx*dx+dy*dy+dz*dz)+.05,k=1.7*c.tall/d*lens;if(k<.0024)return false
  cam.s.center.set(x,z+.9,-y);cam.s.radius=move[a].wide;const seen=cam.f.intersectsSphere(cam.s);if(!seen&&d>30)return false
  // A walk of the film keeps its own distance. On the page nobody comes nearer than two and a half metres to a camera at eye level: they dissolve before that,
  // within one step, or those who stand there would stay half transparent.
  const flat=hypot(dx,dy),close=dz>1.5||dz<-2.6?1:page?smooth(2.4,2.7,flat):seen?smooth(.45,1.05,flat):1;if(close<=.004)return false
  const o=n*16;V[o]=x;V[o+1]=y;V[o+2]=z;V[o+3]=yaw;V[o+4]=ph;V[o+5]=g;V[o+6]=str;V[o+7]=sl;V[o+8]=side;V[o+9]=seed;V[o+10]=fade*smooth(.0024,.0042,k)*close;V[o+11]=h;V[o+12]=look;V[o+13]=time;V[o+14]=seen?k:0;I[n*3]=t;I[n*3+1]=a;I[n*3+2]=0;n++;return true}
 // Where feet stand: the finished surfaces of the other parts when the stage passes them on, otherwise ground and kerb.
 const floorAt=(x,y,p,road)=>{const z=STAIRS(x,y,p)??ctx.level?.(x,y,p);return z??(inside(lotAt(p),x,y)?lot(x,y,p):height(x,y)+(road?0:KERB))}
 // ---- people who stay in one place (they may still sweep, sit or hammer)
 let stale=1,easy=true;const still=[],groups=new Map(),group=(name='people')=>{let g=groups.get(name);if(!g){const items=[];g={name,items,on:1,show(v=1){g.on=v===true?1:+v;stamp++;return g},hide(){return g.show(0)}};groups.set(name,g)}return g}
 const castOf=(kind,p,h)=>{ // a member of the cast for a kind, in the clothes of the year
  let k=kind;if(kind==='patient')k=p<2.42?'patient0':p<3.9?'patient1':'patient2';else if(/^visitor/.test(kind)){const e=kind==='visitor1920'?min(1,eraOf(p,h)):kind==='visitor1950'?min(3,max(2,eraOf(p,h))):max(4,eraOf(p,h));k=p>7.72+h*.1?'masked':'visitor'+e}
  else if(kind==='street')k=streetPool(p,h);else if(kind==='nurse2000'&&p>7.05+h*.3)k='nurse2020';else if(kind==='doctor1920'&&p>2.42)k='doctor1950';else if(kind==='kid')k=p>7.72+h*.1?'kidmasked':'kid'+eraOf(p,h)
  const l=pool[k]||pool['street'+eraOf(p,h)];return l[floor(h*7919)%l.length]}
 const streetPool=(p,h)=>p>7.72+h*.1?'masked':p>5.075&&p<5.16?'sars':'street'+eraOf(p,h)
 // who comes as number k in a line of walkers; brisk: nobody with a stoop
 const walker=(p,h,k,brisk=1)=>{const l=turns[streetPool(p,h)][brisk],n=l.length;return l[(k%n+n)%n]},hands=(T0,wet)=>wet?T0.rain:T0.walk===ACT.pole?ACT.sack:T0.walk
 const person=(q,name)=>{ // {kind,x,y,z or pos,face,act,from,to,s,seed,seat,rail,path,speed,start,shift,beside: metres to the left of the path}
  const g=group(q.group||name),i=still.length,[x,y,z]=q.pos||[q.x,q.y,q.z],base=q.kind.replace(/\d+$/,''),h=q.seed??hash(i,round(x*3),round(y*3)),acts0=base==='worker'&&z>60?RIGGERS:HABIT[base]||['stand']
  const e={kind:q.kind,x,y,z,yaw:(q.face??h*360)*RAD,free:q.face===undefined,act:q.act,def:acts0,from:q.from??-9,to:q.to??99,h,s:q.s??1,seat:q.seat??q.rail??-1,g,gait:q.gait||0,phase:q.phase||0,night:q.night,dry:q.dry,k:1,vary:easy&&!q.path&&!q.exact,job:/^(nurse|doctor|surgeon|police|worker)/.test(q.kind)?3:/^patient/.test(q.kind)?4:-1,zp:-99,zv:z,shift:q.shift||0,speed:q.speed||1.15,beside:q.beside||0,page:q.page,look:q.look||0}
  e.open=q.z===undefined&&!q.pos&&!q.path&&base!=='police'&&(q.open??!inside(lotAt((max(-.5,e.from)+min(9,e.to))/2),x,y)) // on a footway, under no roof of the hospital
  if(q.act!==undefined&&!(q.act in ACT)){console.warn('People do not know how to '+q.act+'; they know '+NAMES.join(' '));e.act=undefined}
  if(q.path){const mid=(max(-.5,q.from??0)+min(9,q.to??9))/2;let way=q.path,late=0
   // A closed walk begins in the middle of its longest side: where it closes nobody has to turn on the spot
   if(q.loop){const L=j=>hypot(way[j][0]-way[j-1][0],way[j][1]-way[j-1][1]);let k=1;for(let j=2;j<way.length;j++)if(L(j)>L(k))k=j;for(let j=1;j<k;j++)late+=L(j);late+=L(k)/2;const m=way[k].map((v,i)=>(v+way[k-1][i])/2);way=[m,...way.slice(k),...way.slice(1,k),m]}
   e.path=new Path(way,(px,py)=>{let b=1e9,zz;for(let j=1;j<q.path.length;j++){const a=q.path[j-1],c=q.path[j],dx=c[0]-a[0],dy=c[1]-a[1],t=sat(((px-a[0])*dx+(py-a[1])*dy)/(dx*dx+dy*dy||1)),d=hypot(px-a[0]-dx*t,py-a[1]-dy*t);if(d<b-1e-6){b=d;zz=a[2]===undefined&&c[2]===undefined?undefined:mix(a[2]??floorAt(a[0],a[1],mid),c[2]??floorAt(c[0],c[1],mid),t)}}return zz??floorAt(px,py,mid)},{step:.4,round:q.sharp?0:q.round??3});e.path.walk(e.speed);e.start=(q.start||0)-late/e.speed;if(q.pass){let b=1e9,k=0;const P=e.path;for(let i=0;i<=P.n;i++){const d=hypot(P.x[i]-q.pass[0],P.y[i]-q.pass[1]);if(d<b){b=d;k=i}}e.start=P.t[k]-(q.cue||0)}e.once=(q.once||q.loop)??false;e.film=q.film}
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
  const l=asked.people.filter(placed).flatMap(aside32).map(q=>person(near(q,ax,ay)?{...q,kind:'lady1920'}:near(q,bx,by)?{...q,kind:'gent1920'}:q,'asked'));pairUp(l);for(const q of l)if(q.z!==undefined){const m=(max(-.5,q.from)+min(9,q.to))/2;q.out=abs(q.z-floorAt(q.x,q.y,m))<.35
   // in the rain visitors open their umbrellas, patients and staff go in; the floor of today's halls lies above the paving of the forecourt
   if(q.out&&!(m>3.96&&q.z>7.15&&inside(LOT,q.x,q.y))){q.open=/^(visitor|street|lady|gent|amah|boy|kid)/.test(q.kind)&&(DRY.has(q.act)||DRYBAG.has(q.act));if(!q.open)q.dry=1}}}
 // ---- streets
 const w={x:0,y:0,z:0,h:0,s:0,c:0,st:1}
 const nearWalk=name=>WALKS.find(w=>w.name===name).pts,streams=[]
 let ways=0;const walk=(pts,o)=>{for(const [off,dir,v,two=o.pairs??.24] of o.lanes){const id=ways++,seed=id*17+3,make=(from,to)=>{const p=(max(0,from??0)+min(8,to??8))/2,path=new Path(off?offset(pts,off):pts,(x,y)=>floorAt(x,y,p),{flat:true}),gap=o.gap||8,m=max(1,floor(path.len/gap));return {id,path,dir,v,m,gap:path.len/m,seed,share:o.share??1,fence:o.fence,from:from??-9,to:to??99,shut:o.shut,spread:o.spread??.2,pairs:two,yoke:o.yoke??.085,g:group(o.group||'street')}}
  // Where the ground of the early years lay differently the same people walk on a line of their own
  const now=make(3.35,o.to),old=make(o.from,3.35);if((o.from??0)<3.35&&(o.to??8)>3.35&&old.path.z.some((z,i)=>abs(z-now.path.z[i])>.08))streams.push(old,now);else streams.push(make(o.from,o.to))}}
 await breathe();ROUTES(walk,nearWalk);await breathe();
 // Trips across the road. Stops are points on the way; a trip knows how far along they lie.
 const trips=[],trip=(pts,stops,o)=>{const path=new Path(pts,(x,y)=>floorAt(x,y,o.signals?6:(o.from??0)>2.6?3.2:1.5,!o.signals),{round:2,step:.4,flat:true}).even(4),near=q=>{let b=1e9,k=0;for(let i=0;i<=path.n;i++){const d=hypot(path.x[i]-q[0],path.y[i]-q[1]);if(d<b){b=d;k=i}}return k*path.step};const S=stops.map(near);trips.push({path,stops:S,b:S[S.length-1]+13,n:o.n||6,slot:o.slot||0,cycle:o.signals?CYCLE:o.cycle,signals:!!o.signals,from:o.from??-9,to:o.to??99,shut:o.shut,d0:o.door0?.5:4,d1:o.door1?.5:4,seed:trips.length*31+7,g:group('crossings')})}
 // When does the green figure come on after a moment, if there is less than about five seconds of it left?
 const GREEN=(()=>{let a=0;while(signal(2,a)!==2)a+=.25;let b=a;while(signal(2,b)===2)b+=.25;return [a,b]})(),green=t=>{const c=floor(t/CYCLE)*CYCLE,q=t-c;return q<GREEN[0]?c+GREEN[0]:q<GREEN[1]-3?t:c+CYCLE+GREEN[0]}
 CROSSINGS(trip,nearWalk);await breathe();
 for(const [l,name] of [[STREETLIFE,'street life'],[TRAMSTOP,'tram stop'],[GARDEN(),'garden']]){extras(l,name);group(name).out=1}extras([...OPENING(),...BALCONY()],'opening 1932');extras(WATCH(),'night duty');extras(SOUTHSIDE(),'balconies 1956')
 await breathe();const rail=railside(ctx,floorAt,rng(1846))
 // Whoever was asked for beside a car stands beside it, not in its side
 for(const q of still)if(!q.path)for(const c of ctx.asked?.standing||[]){if(q.from>=c.to||q.to<=c.from||abs((q.z??floorAt(q.x,q.y,max(q.from,.05)))-c.z)>1.2)continue;const n=sin(c.yaw),m=cos(c.yaw),dx=q.x-c.x,dy=q.y-c.y,u=dx*m+dy*n,v=dy*m-dx*n,L=c.L/2+.26,B=c.W/2+.26;if(abs(u)>=L||abs(v)>=B)continue
  if(B-abs(v)<=L-abs(u)){const g=(v<0?-B:B)-v;q.x-=n*g;q.y+=m*g}else{const g=(u<0?-L:L)-u;q.x+=m*g;q.y+=n*g}}
 // ---- whoever stands on a footway is walked round: for each walking line, where along it somebody stands (d) and how far to its left (c)
 const oldWall=x=>{let i=1;while(i<8&&x>OLDFRONT[i][0])i++;const [a,b]=OLDFRONT[i-1],[c,d]=OLDFRONT[i];return mix(b,d,(x-a)/(c-a))} // its buttresses stand in the narrow footway
 // What else stands on the footways: the buttresses of the old wall, the green box behind the railing (1: people keep to the kerb side of it), and all poles, lamps, signs, hydrants and bins, which streets.js hands over
 const THINGS=[...[-24.6,-18.6,-11.4,-3.6,4.2].map(x=>[x,oldWall(x)-.3,-9,WIDENED]),[92.3,-71.7,7.7,99,1]].map(([x,y,from,to,kind])=>({x,y,from,to,kind,g:{on:1}})).concat(asked.posts||[])
 const obstacles=()=>{
  stale=0;const grid=new Map(),cell=(x,y)=>(floor(x/2)+4096)*8192+floor(y/2)+4096,all=[...streams,...trips,...still.filter(q=>q.path&&!q.ahead).map(q=>q.S={path:q.path,from:q.from,to:q.to})]
  for(const S of all){S.dodge=[];const P=S.path;for(let i=0;i<=P.n;i++){const k=cell(P.x[i],P.y[i]);let l=grid.get(k);if(!l)grid.set(k,l=[]);l.push(S,i)}}
  for(const q of [...still,...THINGS]){if(q.path||q.ahead)continue;const best=new Map();for(let a=-2;a<=2;a+=2)for(let b=-2;b<=2;b+=2){const l=grid.get(cell(q.x+a,q.y+b));if(l)for(let j=0;j<l.length;j+=2){const S=l[j],P=S.path,i=l[j+1],e=hypot(P.x[i]-q.x,P.y[i]-q.y),o=best.get(S);if(!o||e<o[0])best.set(S,[e,i])}}
   for(const [S,[e,i]] of best){const P=S.path;if(e>1.5||S.from>q.to||S.to<q.from||q.z!==undefined&&abs(q.z-P.z[i])>.7)continue;const dx=q.x-P.x[i],dy=q.y-P.y[i],c=cos(P.h[i]),n=sin(P.h[i]);const w=q.w||0;S.dodge.push({d:i*P.step+dx*c+dy*n,a:dy*c-dx*n-w,b:dy*c-dx*n+w,from:q.from,to:q.to,q,road:q.road&&abs(q.road[1]*c-q.road[0]*n)>.6?q.road[1]*c-q.road[0]*n>0:null})}}
  // two who stand together, or somebody beside a pole, are passed together, not between them, in the years in which both are there
  for(const {dodge:D} of all)for(let i=0;i<D.length;i++)for(let j=i+1;j<D.length;j++){const u=D[i],v=D[j],from=max(u.from,v.from),to=min(u.to,v.to);if(abs(u.d-v.d)>1.7||u.a-v.b>1.15||v.a-u.b>1.15||to-from<.02||(abs(u.from-v.from)>.1||abs(u.to-v.to)>.1)&&(abs(u.d-v.d)>.8||max(u.b,v.b)-min(u.a,v.a)>.9))continue
   D.splice(j,1);for(const w of [u,v])for(const [a,b] of [[w.from,from],[to,w.to]])if(b-a>.1)D.push({...w,from:a,to:b})
   D[i]={d:(u.d+v.d)/2,a:min(u.a,v.a),b:max(u.b,v.b),from,to,q:u.q.kind?v.q:u.q,road:u.road??v.road};j=i}}
 // Sideways step at d for somebody who takes up the strip from lo to hi (metres to the left of the way they face), and its slope.
 // Along the fence of the racecourse, which is to the right of the line, everybody steps toward the kerb for people, and toward the fence for poles and bins, which stand at the kerb. Fourth powers: the furthest step wins,
 // and where another one takes over the way stays smooth.
 const step=[0,0],aside=(S,d,lo,hi,dir,p,mid=lo+hi)=>{let a=0,b=0,sa=0,sb=0;for(const q of S.dodge){const e=d-q.d;if(e>4.6||e<-4.6||p<q.from||p>q.to||!q.q.g.on)continue;const c=dir>0?q.a:-q.b,f=dir>0?q.b:-q.a,k=exp(-e*e/2.9);if(S.fence?!q.q.kind===dir>0:q.road===null?c+f>mid:q.road===dir>0?c-.56-hi>-.95:f+.56-lo>=.95){const o=(max(-.95,min(0,c-.56-hi))*k)**4;a+=o;sa-=e*o}else{const o=(min(.95,max(0,f+.56-lo))*k)**4;b+=o;sb-=e*o}}
  const A=a**.25,B=b**.25;step[0]=B-A;step[1]=((b&&B*sb/b)-(a&&A*sa/a))*dir*2/2.9;return step[0]}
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
   if(!q.g.on||q.page&&s.film||py<q.from-FADE||py>q.to+FADE)continue;const soft=max(FADE,min(slow,(q.to-q.from)*.35));let f=q.g.on*(q.out||q.g.out?curfew:1)*min(1,(py-q.from+FADE)/soft,(q.to+FADE-py)/soft)*q.k;if(q.night){const k=held?held[0]:sat((night-(q.look?.25:.4+.2*q.h))/.004);f*=q.night===1?k:1-k}if(q.dry)f*=1-smooth(.2,.45,rain) // who sits or works in the open goes in when it rains
   if(f<=.01||s.film&&q.g===guests&&hypot(q.x-ex,q.y-ey,(q.zv??ez)+1.2-ez)<3.7)continue // the film keeps its lens clear
   const c=castOf(q.kind,p,q.h),T0=cast[c];let a=ACT[rain>.3&&(q.z===undefined&&q.act==='stand'||q.open&&DRY.has(q.act))?'umbrella':rain>.3&&q.open&&DRYBAG.has(q.act)?'umbrellabag':q.act]??0;const W=q.vary&&CHOICE[a];if(W){const l=W[q.job>=0?q.job:T0.kid?2:T0.f?1:0];a=l[floor(q.h*991)%l.length];if(p>3.62)a=NOW[a]??a}const A=move[a]
   if(q.path){const P=q.path;let u=q.start+(q.film?s.film===q.film&&s.cue!==undefined?s.cue:t-(CUE[q.film]||0):t);const lap=floor(u/P.time);u-=lap*P.time;const d=P.when(u,w),e=q.once?1:min(1,d/.7,(P.len-d)/.7);P.at(d,w);const o=q.ahead||0,go=q.beside+aside(q.S||q.with.S,d,q.beside-(q.side?.3:0),q.beside+(q.side?.3:0),1,p),h=w.h+step[1],x=w.x-sin(w.h)*go,y=w.y+cos(w.h)*go;put(c,a,x+cos(h)*o,y+sin(h)*o,w.z+w.s*o,h,lap*P.steps+w.c,o?0:1,w.st/T0.tall,w.s,0,q.h,f*e,q.seat>=0?q.seat/T0.tall:A.h,0,t+q.h*90)}
   else{if(q.z===undefined&&q.zp!==p){q.zp=p;q.zv=floorAt(q.x,q.y,p,q.road)}
    else if(q.z!==undefined&&q.zp!==p){q.zp=p;const z=ctx.level?.(q.x,q.y,p);const up=z===undefined||z===null?9:z-q.z;q.zv=inside(lotAt(p),q.x,q.y)?abs(up)<.16?z:q.z:up<.9&&up>-.4?z:q.z} // in the street some were asked for on the bare ground, below the paving
    const o=q.ahead||0;put(c,a,q.x+cos(q.yaw)*o,q.y+sin(q.yaw)*o,q.zv,q.yaw,q.phase,q.gait,1.19,0,0,q.h,f,q.seat>=0?q.seat/T0.tall:A.h,q.look,t+q.h*90)}
  }
  const afoot=n // from here on in the list: everybody who walks along the streets
  const shut=S=>!S.g.on||p<S.from||p>=S.to||S.shut&&S.shut.some((a,i)=>i%2===0&&p>a&&p<S.shut[i+1])
  for(const S of streams){const i=S.id;if(shut(S))continue;const dens=busy*S.share*S.g.on
   for(let j=0;j<S.m;j++){
    // whoever carries baskets on a yoke has nobody beside him and two metres free before and behind
    const yoke=hash(j,i,S.seed+31)<S.yoke,h0=hash(j,i,S.seed),J=floor(j/3),near3=max(hash(J,i,S.seed+21),[0,1,2].some(k=>hash(J*3+k,i,S.seed+31)<S.yoke)?.75:0);let d=(J*3+1.5+(hash(J,i,S.seed+23)-.5)*1.05+(j%3-1)*(near3<.55?.15+.10*near3:.55+.35*near3)+(h0-.5)*(near3<.55?.05:.30))*S.gap+S.v*t;const lap=floor(d/S.path.len);d-=lap*S.path.len;const h=hash(j+lap*977,i,S.seed+5),f=h<dens?min(1,d/6,(S.path.len-d)/6):0;if(f<=0)continue
    d+=.28*sin(t*.23+h0*40);S.path.at(S.dir>0?d:S.path.len-d,w);const dx=w.x-ex,dy=w.y-ey;if(1.7*lens<.0024*sqrt(dx*dx+dy*dy))continue
    const h2=hash(j+lap*977,i,S.seed+9),h3=hash(j+lap*977,i,S.seed+11),who=fract((j+lap*S.m)*.618034+i*.381),yaw=w.h+(S.dir>0?0:PI),sl=w.s*S.dir,cy=cos(yaw),sy=sin(yaw),poles=yoke&&eraOf(p,who)<3,pair=h3<S.pairs&&!poles,num=2*(j+lap*S.m)+i*13,fe=f*settle(p,who),off=pair?-.27:(h2-.5)*2*S.spread
    const c=poles?pool.coolie[num%pool.coolie.length]:walker(p,who,num,S.v>1.12?1:0),T0=cast[c],kid=pair&&h3<S.pairs*.28,go=aside(S,S.dir>0?d:S.path.len-d,pair?off:off,pair?off+.56:off,S.dir,p),face=yaw+step[1],wet=rain>.2&&(kid||T0.walk===ACT.baby||h2*7%1<.86),a=poles?ACT.pole:kid&&!wet?ACT.lead:hands(T0,wet),st=stride(S.v,T0.tall),dist=S.v*t+j*3.7+.28*sin(t*.23+h0*40)
    put(c,a,w.x-sy*(off+go),w.y+cy*(off+go),w.z,face,dist/st,1,st/T0.tall,sl,0,h2,fe,0,0,t+h2*77)
    if(pair){const c2=kid?castOf('kid',p,who):walker(p,who,num+1,S.v>1.12?1:0),T2=cast[c2],s2=stride(S.v,T2.tall),o2=off+go+(kid?.50:.58);put(c2,kid&&!wet?ACT.led:wet?T2.rain:kid?ACT.stand:h3*41%1<.5?ACT.stand:hands(T2),w.x-sy*o2-cy*.06,w.y+cy*o2-sy*.06,w.z,face,(dist+h3*2)/s2,1,s2/T2.tall,sl,0,h3,fe,0,h3*9%1<.6?-.45*max(0,sin(t*.31+h3*50)):0,t+h3*55)}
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
    const wide=lat*mix(.32,1,smooth(S.stops[0]-8,S.stops[0]-1,d)*(1-smooth(S.b,S.b+9,d))),g0=S.path.g[floor(d/S.path.step)],g1=S.path.g[min(S.path.n,floor(d/S.path.step)+1)],a0=mix(g0,g1,d/S.path.step%1),ox=-sin(a0)*wide,oy=cos(a0)*wide,c=walker(p,who,q*S.n+k+i*13),T0=cast[c],st=stride(v,T0.tall),wet=rain>.2
    const go=aside(S,d,wide,wide,1,p,2*lat);put(c,hands(T0,wet),w.x+ox-sin(w.h)*go,w.y+oy+cos(w.h)*go,w.z,w.h+step[1]*g,d/st+k*.37,g,st/T0.tall,w.s,0,h2,f,0,0,t+h2*61)
   }}
  // Those who wait at the same kerb keep an arm's breadth between them
  for(let i=first;i<n;i++)for(let j=first;j<i;j++){const a=i*16,b=j*16,dx=V[a]-V[b],dy=V[a+1]-V[b+1],d=dx*dx+dy*dy;if(d>.21||d<1e-6)continue;const q=sqrt(d),k=max(0,1-V[a+5])*max(0,1-V[b+5])*(.46-q)/q/2;V[a]+=dx*k;V[a+1]+=dy*k;V[b]-=dx*k;V[b+1]-=dy*k}
  // Whoever walks along with or against somebody with a yoke makes room for the baskets; who crosses the way just goes on
  for(let i=afoot;i<n;i++){if(I[i*3+1]!==ACT.pole)continue;const a=i*16,c=cos(V[a+3]),q=sin(V[a+3]);for(let j=afoot;j<n;j++){if(j===i)continue;const b=j*16,dx=V[b]-V[a],dy=V[b+1]-V[a+1],u=abs(dx*c+dy*q),v=dy*c-dx*q;if(u>3.4||abs(v)>.8)continue;const e=v-(i<first&&j<first?-.3:.1),k=((e<0?-.8:.8)-v)*smooth(0,.25,abs(e))*smooth(.8,.95,abs(cos(V[b+3]-V[a+3])))*smooth(3.4,1.4,u)*(I[j*3+1]===ACT.pole?.5:1);V[b]-=q*k;V[b+1]+=c*k}}
  // race nights: the public enclosure along the rail before the stands
  const race=p>=3.25?smooth(.1,.5,night)*(s.race??1):0;races.value=p>=3.25?night*(s.race??1):0
  if(race>.02)for(let i=0;i<rail.length;i+=6){if(rail[i+5]>race)continue;const h=rail[i+4],a=ACT[RAILSIDE[floor(h*RAILSIDE.length)]];put(castOf('street',p,h),a,rail[i],rail[i+1],rail[i+2],rail[i+3],0,0,1.1,0,0,h,min(1,(race-rail[i+5])/.05),1.02,0,t+h*90)}
 }
 const N=[.27,.075,.027,.0092] // share of the picture's height at which the next simpler form takes over
 function level(k,q){return k<=0?2:k>N[0]*q?0:k>N[1]*q?1:k>N[2]*q?2:k>N[3]*q?3:4}
 function update(s){
  const c=s.camera||engine.camera;ex=c.position.x;ey=-c.position.z;ez=c.position.y;lens=.5/Math.tan(c.fov*PI/360)
  const k=s.p+'/'+(s.time||0)+'/'+ex.toFixed(3)+','+ey.toFixed(3)+','+ez.toFixed(3)+'/'+c.fov+c.quaternion.x.toFixed(5)+c.quaternion.y.toFixed(5)+'/'+s.night+(s.race||0)+(s.state?.rain||0)+(s.state?.wind||0)+'/'+(s.state?.sun?s.state.sun.x.toFixed(2)+s.state.sun.y.toFixed(3):'')+(s.film||'')+(s.cue??'')+'/'+(s.people??1)+'/'+stamp;if(k===key)return;key=k
  cam.m.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);cam.f.setFromProjectionMatrix(cam.m);n=0;page=!s.film;gather(s)
  // spend the triangle budget where people are large in the picture
  let near=0;for(let i=0;i<n;i++)if(V[i*16+14]>.36)near++
  const budget=(s.film?170000:mix(90000,150000,smooth(6,20,near)))*mix(.45,1,sat(detail))*(opts.budget??1);let q=1/sqrt(max(.35,detail)),sum=0
  for(let pass=0;pass<9;pass++){sum=0;for(let i=0;i<n;i++){const l=level(V[i*16+14],q);sum+=l>3?50:cast[I[i*3]].tris[l]+move[I[i*3+1]].tris[l]}if(sum<=budget)break;q*=1.17}
  for(const g of L5)g.n=0;LE.n=0;let row=0;scale=q;[was,is]=[is,was];is.clear();if(!mover.fresh(mover.at))was.clear();half=half?0:MAX*16;mover.now()
  for(let i=0;i<n&&row<ROWS;i++){
   const o=i*16,t=cast[I[i*3]],a=move[I[i*3+1]],l=level(V[o+14],q),f=row*WIDE
   fig[f]=V[o];fig[f+1]=V[o+2];fig[f+2]=-V[o+1];fig[f+3]=V[o+3];fig[f+4]=a.mode;fig[f+5]=V[o+4]%64;fig[f+6]=V[o+13]%997;fig[f+7]=V[o+6]
   fig[f+8]=V[o+7];fig[f+9]=V[o+8];fig[f+10]=V[o+11];fig[f+11]=V[o+5];fig[f+12]=V[o+12]*(a.calm&&V[o+12]<5?.3:1);fig[f+13]=a.lean;fig[f+14]=a.nod;fig[f+15]=V[o+9]
   // Where they were in the last picture, and in which pose, if they were there
   const who=I[i*3]+V[o+9],k=half+i*16;let b=was.get(who),dx=0,dy=0,dz=0;for(let j=0;j<16;j++)spot[k+j]=fig[f+j];if(b!==undefined){dx=spot[k]-spot[b];dy=spot[k+1]-spot[b+1];dz=spot[k+2]-spot[b+2];if(dx*dx+dy*dy+dz*dz>.6)b=undefined}
   if(b===undefined){b=k;dx=dy=dz=0}for(let j=0;j<16;j++)fig[f+36+j]=spot[b+j]
   fig[f+32]=dx;fig[f+33]=dy;fig[f+34]=dz;is.set(who,k)
   for(let j=0;j<16;j++)fig[f+16+j]=t.d[j];fig[f+35]=t.like;fig[f+31]=(l===0?2:l===1?1:0)+min(.998,V[o+10])
   if(l<4){for(let h=0;h<2;h++){const P=(h?a:t).L[l];for(let j=0;j<P.length;j+=2){const G=L5[P[j]];if(G.n<G.max){G.a[G.n*2]=row;G.a[G.n*2+1]=P[j+1];G.n++}}}}
   else if(LE.n<LE.max){LE.a[LE.n*2]=row;LE.a[LE.n*2+1]=a.legs===2||a.legs>5&&a.legs<10?SE:CE;LE.n++}
   row++
  }
  for(const G of all){const m=G.n>0;G.m.visible=m;G.geo.instanceCount=G.n;if(m){G.at.clearUpdateRanges();G.at.addUpdateRange(0,G.n*2);G.at.needsUpdate=true}}
  if(row)figT.needsUpdate=true;shown=row;api.tris=sum;api.count=row
 }
 const all=[...L5,LE];let stamp=0
 // For the film: extras([{kind,pos,face,act,from,to}],name) puts people in place; asking again for the same name only shows them again.
 const made=new Map(),cast2=(l,name='extras '+made.size)=>{let h=made.get(name);if(!h){made.set(name,h=extras(l,name));stamp++}h.show(1);return h}
 easy=false
 const api={name:'people',tris,count:0,lights:[],anchors:{},update,extras:cast2,group,acts:NAMES,groups,refresh(){stamp++},stats:()=>({people:shown,candidates:n,tris:api.tris,patches:all.map(g=>g.m.name.slice(7)+' '+g.n).join(', '),lod:+scale.toFixed(2),vertices:shape.n,cast:cast.length}),debug:{cast,pool,move,still,streams,trips,shape,fig}}
 return api
}
