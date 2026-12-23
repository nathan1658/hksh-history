// Physically based sky. Transmittance, multiple scattering and sky-view tables are rebuilt on the GPU
// whenever the sun moves, so a time-lapse can sweep a whole day without precomputed images.
import {T,Pass,target,U,PI,sin,cos,exp,max,sqrt} from './util.js'
import {COMMON,ATMOS,SKYMAP} from './glsl.js'
export class Atmosphere{
 constructor(renderer){
  this.r=renderer
  const air=this.air=U(new T.Vector4(1,1,.8,.3)),veil=this.veil=U(0)
  this.transRT=target(256,64);this.multiRT=target(32,32);this.skyRT=target(256,160)
  this.skyRT.texture.wrapS=T.RepeatWrapping
  this.trans=new Pass('sky-transmittance',COMMON+ATMOS+`
   void main(){
    float H=sqrt(RT*RT-RG*RG),rho=H*vUv.y,r=sqrt(rho*rho+RG*RG),a=RT-r,b=rho+H,d=a+vUv.x*(b-a);
    float mu=d==0.?1.:clamp((H*H-rho*rho-d*d)/(2.*r*d),-1.,1.);
    vec3 od=vec3(0.);const int N=40;float dt=d/float(N);
    for(int i=0;i<N;i++){float t=(float(i)+.5)*dt,h=sqrt(r*r+t*t+2.*r*mu*t)-RG;vec3 rs,fs,e;float ms;airMedium(h,rs,ms,fs,e);od+=e*dt;}
    oColor=vec4(exp(-od),1.);
   }`,{uAir:air,uVeil:veil})
  this.multi=new Pass('sky-multiscatter',COMMON+ATMOS+`
   uniform sampler2D tTrans;
   void main(){
    float mus=vUv.x*2.-1.,r=RG+clamp(vUv.y,.001,.999)*(RT-RG);vec3 s=vec3(sqrt(max(0.,1.-mus*mus)),mus,0.),o=vec3(0.,r,0.);
    vec3 L=vec3(0.),F=vec3(0.);
    for(int i=0;i<8;i++)for(int j=0;j<8;j++){
     float th=2.*PI*(float(i)+.5)/8.,ph=acos(1.-2.*(float(j)+.5)/8.);vec3 d=vec3(cos(th)*sin(ph),cos(ph),sin(th)*sin(ph));
     float tg=raySphere(o,d,RG),tt=raySphere(o,d,RT),t1=tg>0.?tg:tt;vec3 T=vec3(1.),l=vec3(0.),f=vec3(0.);const int N=20;float dt=t1/float(N);
     for(int k=0;k<N;k++){
      vec3 p=o+d*(float(k)+.3)*dt;float rr=length(p);vec3 rs,fs,e;float ms;airMedium(rr-RG,rs,ms,fs,e);
      vec3 sT=exp(-e*dt),sc=rs+ms+fs,q=(sc-sc*sT)/max(e,vec3(1e-7));f+=T*q;
      float m=dot(p/rr,s);vec3 sun=raySphere(p,s,RG)>0.?vec3(0.):texture(tTrans,transUv(rr,m)).rgb;
      vec3 q2=(sc*sun/(4.*PI)-sc*sun/(4.*PI)*sT)/max(e,vec3(1e-7));l+=T*q2;T*=sT;
     }
     if(tg>0.){vec3 p=normalize(o+d*tg);float m=max(0.,dot(p,s));l+=T*texture(tTrans,transUv(RG+.001,dot(p,s))).rgb*m*uAir.w/PI;}
     L+=l/64.;F+=f/64.;
    }
    oColor=vec4(L/(1.-F),1.);
   }`,{uAir:air,uVeil:veil,tTrans:U(this.transRT.texture)})
  this.sky=new Pass('sky-view',COMMON+ATMOS+`
   uniform sampler2D tTrans,tMulti;uniform vec3 uSun;uniform vec2 uH; // camera height km, sun power
   void main(){
    float az=vUv.x*2.*PI,v=vUv.y*2.-1.,l=sign(v)*v*v*PI*.5;vec3 d=vec3(cos(az)*cos(l),sin(l),sin(az)*cos(l));
    vec3 o=vec3(0.,RG+uH.x,0.);float tg=raySphere(o,d,RG),tt=raySphere(o,d,RT),t1=tg>0.?tg:tt;
    vec3 T=vec3(1.),L=vec3(0.);const int N=36;float c=dot(d,uSun),pr=phaseR(c),pm=phaseM(c,uAir.z),pf=phaseM(c,.58),prev=0.;
    for(int k=0;k<N;k++){
     float a=(float(k)+1.)/float(N);float t=t1*a*a,dt=t-prev;vec3 p=o+d*(prev+dt*.35);prev=t;float rr=length(p);
     vec3 rs,fs,e;float ms;airMedium(rr-RG,rs,ms,fs,e);float m=dot(p/rr,uSun);
     float sh=smoothstep(-.012,.004,m+sqrt(max(0.,1.-sq(RG/rr))));
     vec3 sun=texture(tTrans,transUv(rr,m)).rgb*sh,mul=texture(tMulti,vec2(m*.5+.5,(rr-RG)/(RT-RG))).rgb;
     vec3 S=rs*(sun*pr+mul)+ms*(sun*pm+mul)+fs*(sun*pf+mul),sT=exp(-e*dt);L+=T*(S-S*sT)/max(e,vec3(1e-7));T*=sT;
    }
    if(tg>0.){vec3 p=normalize(o+d*tg);float m=dot(p,uSun);L+=T*uAir.w/PI*(texture(tTrans,transUv(RG+.001,m)).rgb*max(0.,m)+texture(tMulti,vec2(m*.5+.5,.001)).rgb*PI);}
    oColor=vec4(L*uH.y,1.);
   }`,{uAir:air,uVeil:veil,tTrans:U(this.transRT.texture),tMulti:U(this.multiRT.texture),uSun:U(new T.Vector3(0,1,0)),uH:U(new T.Vector2(.1,1))})
  this.key='';this.airKey=''
  this.sunColor=new T.Color()
 }
 // Transmittance towards the sun at ground level, matching the shader, for the direct light.
 transmittance(mu,h=.08){
  const {x:mie,y:ray}=this.air.value,veil=this.veil.value/1.5/.95,RG=6360,RT=6460,r=RG+h,d=-r*mu+sqrt(max(0,r*r*(mu*mu-1)+RT*RT)),od=[0,0,0],N=64
  if(mu<-.02)return [0,0,0]
  for(let i=0;i<N;i++){
   const a=i/N,b=(i+1)/N,t0=d*a*a,t1=d*b*b,t=(t0+t1)/2,H=max(0,sqrt(r*r+t*t+2*r*mu*t)-RG),dt=t1-t0
   const dr=exp(-H/8)*ray,dm=exp(-H/1.2)*mie*4.44e-3,oz=max(0,1-Math.abs(H-25)/15),df=exp(-H/1.5)*veil
   od[0]+=(5.802e-3*dr+dm+.65e-3*oz+.8*df)*dt;od[1]+=(13.558e-3*dr+dm+1.881e-3*oz+df)*dt;od[2]+=(33.1e-3*dr+dm+.085e-3*oz+1.32*df)*dt
  }
  return od.map(v=>exp(-v))
 }
 update(sun,{haze=1,rayleigh=1,veil=0,power=20,height=.1}={}){
  const a=[haze,rayleigh,veil].map(v=>v.toFixed(3)).join(),k=[sun.x,sun.y,sun.z].map(v=>v.toFixed(4)).join()+a+power+height.toFixed(2)
  if(a!==this.airKey){
   this.airKey=a;this.air.value.x=haze;this.air.value.y=rayleigh;this.veil.value=veil
   this.trans.render(this.r,this.transRT);this.multi.render(this.r,this.multiRT)
  }
  if(k===this.key)return false
  this.key=k;this.sky.u.uSun.value.copy(sun);this.sky.u.uH.value.set(height,power);this.sky.render(this.r,this.skyRT)
  const tr=this.transmittance(sun.y,height),disc=Math.min(1,max(0,(sun.y+.012)/.024))
  this.sunColor.setRGB(tr[0]*power*disc,tr[1]*power*disc,tr[2]*power*disc)
  return true
 }
}
