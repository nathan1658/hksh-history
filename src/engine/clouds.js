// Volumetric cumulus over the valley, ray-marched against tileable noise volumes and lit by the same sky tables.
// One low-resolution dome feeds reflections and ambient light; a screen-space march feeds the picture.
import {T,Pass,target,U,min,max,hypot} from './util.js'
import {COMMON,ATMOS,SKYMAP,HG} from './glsl.js'
export const CLOUD_FIELD=`
uniform sampler2D tWeather;uniform vec4 uCloud,uCloudOff; // coverage, base km, thickness km, density | weather offset xy, shape drift, evolution
// Coverage is read from a blurred map so clouds thin out toward their edges; near 1 it closes into an overcast.
float cloudCover(vec2 km,float lod){float x=uCloud.x,w=textureLod(tWeather,km/38.+uCloudOff.xy,lod+2.6).r;w=mix(w,.8,smoothstep(.62,1.,x));return sat((w-(.60-x*.52))/.50);}
`
export const CLOUD_SHADOW=CLOUD_FIELD+`
uniform float uCloudShadow;uniform vec4 uCloudGap; // a break in the clouds that keeps the sun on one place: x, z, radius, strength
float cloudShade(vec3 P,vec3 L){
 vec2 q=P.xz*.001+L.xz/max(L.y,.10)*(uCloud.y+uCloud.z*.3);
 float gap=uCloudGap.w*(1.-smoothstep(.45,1.,length(P.xz-uCloudGap.xy)/uCloudGap.z))*(1.-smoothstep(.62,.9,uCloud.x));
 return 1.-uCloudShadow*(1.-gap)*smoothstep(.10,.62,cloudCover(q,1.));
}`
const MARCH=COMMON+ATMOS+SKYMAP+HG+CLOUD_FIELD+`
uniform sampler3D tShape,tDetail;uniform sampler2D tTrans,tSky;uniform vec3 uSun;uniform vec4 uCloudLit; // sun power, ambient gain, eye height km, frame
uniform vec2 uCirrus; // amount, tint
uniform vec3 uTint,uCity; // colour of the light source, glow of the city from below
// Flat base, domed top: the thicker the coverage, the higher a cloud is allowed to climb.
float profile(float h,float cover,float type){float top=mix(.16,1.,pow(cover,.75))*mix(.55,1.,type);return smoothstep(0.,.07,h)*(1.-smoothstep(top*.3,top,h));}
float density(vec3 p,float cover,float type,bool fine){
 float h=(length(p)-RG-uCloud.y)/uCloud.z;if(h<=0.||h>=1.)return 0.;
 vec3 q=vec3(p.x+h*.45,h*uCloud.z,p.z+h*.2);               // tops lean with the wind
 vec4 n=textureLod(tShape,q/3.3+vec3(uCloudOff.z,uCloudOff.w*.22,uCloudOff.z*.35),0.);float fb=n.g*.625+n.b*.25+n.a*.125;
 float b=sat(((n.r-(fb-1.))/(2.-fb)-.50)*2.25);            // Perlin-Worley dilated by low frequency Worley, spread over 0-1
 float e=profile(h,cover,type)*pow(cover,.6)*1.55,d=sat(b-1.+e);if(d<=0.)return 0.;
 if(fine){vec3 dt=textureLod(tDetail,q/.62+vec3(uCloudOff.z*3.6,-uCloudOff.w*2.,0.),0.).rgb;float f=dt.r*.6+dt.g*.27+dt.b*.13;
  float er=mix(1.-f,f,sat(h*3.5))*.62*(1.-sat(d*1.6));d=sat((d-er)/(1.-er));}
 return sat(d*1.7)*uCloud.w*mix(.5,1.35,h);
}
// The coverage map is flat: read straight up, it would give clouds upright walls. With height its place wanders, so sides lean in and out.
vec2 wander(vec3 p){float y=max(0.,p.y-RG-uCloud.y);return p.xz+min(y,1.)*.42*vec2(sin(y*3.1+p.z*2.3),cos(y*2.6+p.x*2.1));}
vec4 march(vec3 dir,float jitter,int steps,out float dist){
 dist=90.;vec3 o=vec3(0.,RG+uCloudLit.z,0.);if(dir.y<.006)return vec4(0,0,0,1);
 float r0=RG+uCloud.y,r1=r0+uCloud.z;float a=raySphere(o,dir,r0),b=raySphere(o,dir,r1);
 a=max(a,0.);if(a>70.)return vec4(0,0,0,1);b=min(b,a+min(26.,uCloud.z*7.));
 float dt=(b-a)/float(steps),t=a+dt*jitter;vec3 L=vec3(0.);float Tr=1.;float c=dot(dir,uSun);
 vec3 P0=o+dir*a;float rr=length(P0);vec3 sunC=texture(tTrans,transUv(rr+uCloud.z*.4,dot(P0/rr,uSun))).rgb*smoothstep(-.035,.0,uSun.y+.026)*uCloudLit.x*uTint;
 vec3 zen=textureLod(tSky,skyUv(vec3(0,1,0)),0.).rgb,hor=(textureLod(tSky,skyUv(normalize(vec3(uSun.x,.12,uSun.z))),0.).rgb+textureLod(tSky,skyUv(normalize(vec3(-uSun.x,.12,-uSun.z))),0.).rgb)*.5;
 float wsum=0.,wdist=0.;int empty=0;
 for(int i=0;i<steps;i++){
  if(Tr<.02||t>b)break;vec3 p=o+dir*t;float ty=textureLod(tWeather,p.xz/38.+uCloudOff.xy,3.).g,cov=cloudCover(wander(p),0.);float d=cov>.001?density(p,cov,ty,true):0.;
  if(d>.002){
   float od=0.,st=.05;vec3 lp=p;for(int k=0;k<5;k++){lp+=uSun*st;od+=density(lp,cloudCover(wander(lp),1.),ty,k<2)*st;st*=1.95;}
   float h=sat((length(p)-RG-uCloud.y)/uCloud.z);vec3 sun=vec3(0.);float A=1.,B=1.,G=1.;
   for(int k=0;k<4;k++){sun+=sunC*A*exp(-od*46.*B)*mix(hg(c,.78*G),hg(c,-.22*G),.32);A*=.80;B*=.26;G*=.45;}
   sun*=1.35*(1.-.55*exp(-d*30.-h*1.2)*(1.-sat(c)*.6));
   vec3 amb=mix(hor*.55,zen*.9+hor*.35,h)*uCloudLit.y*(.35+.65*h);
   float e=d*42.,sT=exp(-e*dt);vec3 s=(sun+amb*.62/PI*2.2+uCity*(1.-.72*h)*(.55+.45*exp(-d*3.)));L+=Tr*s*(1.-sT);wdist+=t*Tr*(1.-sT);wsum+=Tr*(1.-sT);Tr*=sT;
  }
  t+=dt;
 }
 if(wsum>0.)dist=wdist/wsum;
 vec3 sky=textureLod(tSky,skyUv(vec3(dir.x,max(dir.y,.02),dir.z)),0.).rgb;float ap=exp(-pow(dist/46.,1.35));
 float al=(1.-Tr)*ap;L=L*ap;                                // distant clouds sink into the air
 // High cirrus veil
 float tc=raySphere(o,dir,RG+8.2);vec2 cq=(o+dir*tc).xz/74.+uCloudOff.xy*.6;float ci=textureLod(tWeather,cq,0.).b*uCirrus.x*exp(-tc/90.);
 vec3 cs=texture(tTrans,transUv(RG+8.2,uSun.y)).rgb*uCloudLit.x*uTint*smoothstep(-.06,-.02,uSun.y);
 vec3 cl=cs*(hg(c,.7)*.55+.045)+zen*.35+uCity*.22;L+=(1.-al)*cl*ci;al=1.-(1.-al)*(1.-ci*.55);
 return vec4(L,1.-al);
}`
export class Clouds{
 constructor(renderer,atmo,noise,{dome=[512,160]}={}){
  this.r=renderer;this.atmo=atmo
  // The weather map holds 100 m texels; a one-off B-spline enlargement keeps their grid from showing in cloud edges.
  const fine=target(2048,2048,{type:T.UnsignedByteType,mips:true,wrap:T.RepeatWrapping}),up=new Pass('weather-smooth',`uniform sampler2D t;void main(){vec2 n=vec2(textureSize(t,0)),q=vUv*n-.5,f=fract(q);q-=f;vec2 a=f*f,b=a*f,w0=b/6.;w0=(1.-f)*(1.-f)*(1.-f)/6.;vec2 w1=(4.-6.*a+3.*b)/6.,w3=b/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,h0=w1/g0-.5,h1=w3/g1+1.5;
   oColor=(textureLod(t,(q+vec2(h0.x,h0.y)+.0)/n,0.)*g0.x+textureLod(t,(q+vec2(h1.x,h0.y))/n,0.)*g1.x)*g0.y+(textureLod(t,(q+vec2(h0.x,h1.y))/n,0.)*g0.x+textureLod(t,(q+vec2(h1.x,h1.y))/n,0.)*g1.x)*g1.y;}`,{t:U(noise.weather)})
  up.render(renderer,fine);renderer.setRenderTarget(null);up.dispose();noise={...noise,weather:fine.texture}
  this.field={tWeather:U(noise.weather),uCloud:U(new T.Vector4(.42,1.25,1.7,1)),uCloudOff:U(new T.Vector4()),uCloudGap:U(new T.Vector4(0,0,420,0))}
  this.shadow=U(.75)
  const base={...this.field,tShape:U(noise.shape),tDetail:U(noise.detail),tTrans:U(atmo.transRT.texture),tSky:U(atmo.skyRT.texture),uAir:atmo.air,
   uSun:U(new T.Vector3(0,1,0)),uCloudLit:U(new T.Vector4(20,1,.1,0)),uCirrus:U(new T.Vector2(.4,0)),uTint:U(new T.Vector3(1,1,1)),uCity:U(new T.Vector3())}
  this.base=base
  this.domeRT=target(...dome);this.domeRT.texture.wrapS=T.RepeatWrapping;this.strip=this.turn=0;this.went=new T.Vector4()
  this.dome=new Pass('cloud-dome',MARCH+`uniform vec3 uJog;void main(){vec2 q=vUv+uJog.xy;float az=q.x*2.*PI,l=q.y*q.y*PI*.5;vec3 d=vec3(cos(az)*cos(l),sin(l),sin(az)*cos(l));float k;oColor=march(d,.35+.3*fract(ign(gl_FragCoord.xy)+uJog.z),30,k);}`,{...base,uJog:U(new T.Vector3())},{blending:T.CustomBlending})
  const m=this.dome.material;m.blendSrc=m.blendSrcAlpha=T.ConstantAlphaFactor;m.blendDst=m.blendDstAlpha=T.OneMinusConstantAlphaFactor;m.blendAlpha=1
  this.view=new Pass('cloud-view',MARCH+`
   uniform mat4 uInvVP,uPrevVP;uniform vec3 uEye;uniform sampler2D tBlue,tHist,tDepth;uniform vec3 uBlend; // blend, valid, frame
   void main(){
    if(textureLod(tDepth,vUv,0.).r<1.&&textureLod(tDepth,vUv+vec2(1.5)/vec2(textureSize(tHist,0)),0.).r<1.&&textureLod(tDepth,vUv-vec2(1.5)/vec2(textureSize(tHist,0)),0.).r<1.){oColor=vec4(0,0,0,1);return;}
    vec4 q=uInvVP*vec4(vUv*2.-1.,1.,1.);vec3 d=normalize(q.xyz/q.w-uEye);
    float j=fract(texelFetch(tBlue,ivec2(gl_FragCoord.xy)&127,0).r+uBlend.z*.61803399);float dist;vec4 c=march(d,j,STEPS,dist);
    vec4 pv=uPrevVP*vec4(d*2e4,1.);vec2 h=pv.xy/pv.w*.5+.5;
    if(uBlend.y>.5&&pv.w>0.&&all(greaterThan(h,vec2(0.)))&&all(lessThan(h,vec2(1.)))){vec4 p=textureLod(tHist,h,0.);c=mix(p,c,uBlend.x);}
    oColor=c;
   }`,{...base,uInvVP:U(new T.Matrix4()),uPrevVP:U(new T.Matrix4()),uEye:U(new T.Vector3()),tBlue:U(noise.blue),tHist:U(null),tDepth:U(null),uBlend:U(new T.Vector3(.12,0,0))},{defines:{STEPS:44}})
  this.a=target(4,4);this.b=target(4,4);this.valid=0;this.domeKey=''
 }
 set(o,sun,height){
  const f=this.field;f.uCloud.value.set(o.cover,o.base??1.25,o.thick??1.7,o.density??1)
  f.uCloudOff.value.set(o.time*.00042,o.time*.00019,o.time*.0022,o.time*.0035)
  this.base.uSun.value.copy(sun);this.base.uTint.value.set(...(o.tintLight||[1,1,1]));this.base.uCity.value.set(.0215,.0158,.0118).multiplyScalar(o.city||0);this.base.uCloudLit.value.set(o.power,1,height,0);this.base.uCirrus.value.x=o.cirrus??.35
  this.shadow.value=o.shadow??.75;this.field.uCloudGap.value.w=o.gap??0
 }
 // The whole dome, or the next of n upright strips when it is large and time is short. Every sweep looks a little beside the last one and is
 // laid over it, so that the edges of clouds lose the steps of the dome; clouds that race replace the old picture at once.
 renderDome(n=1){
  const d=this.domeRT,w=Math.ceil(d.width/n),m=this.dome.material,o=this.field.uCloudOff.value;d.scissorTest=n>1
  if(n>1){if(!this.strip){const step=hypot(o.x-this.went.x,o.y-this.went.y)*9.5*d.width/6.2832,k=min(1,max(0,(step-.5)/2.5));m.blendAlpha=.28+.72*k;this.went.copy(o);this.turn++;m.uniforms.uJog.value.set((this.turn*.7549%1-.5)/d.width,(this.turn*.5698%1-.5)/d.height,this.turn*.618%1)}
   d.scissor.set(this.strip*w,0,w,d.height);this.strip=(this.strip+1)%n}else m.blendAlpha=1
  this.dome.render(this.r,d);d.scissorTest=false
 }
 resize(w,h,copy){if(this.a.width===w&&this.a.height===h)return;this.b.setSize(w,h);if(this.valid){copy.u.tC.value=this.a.texture;copy.render(this.r,this.b)}this.a.setSize(w,h);[this.a,this.b]=[this.b,this.a]}
 // vp without translation: clouds are far enough to ignore camera movement
 renderView(cam,invVP,prevRot,depth,frame,blend){
  const u=this.view.u;u.uInvVP.value.copy(invVP);u.uPrevVP.value.copy(prevRot);u.uEye.value.setFromMatrixPosition(cam.matrixWorld)
  u.tHist.value=this.a.texture;u.tDepth.value=depth;u.uBlend.value.set(blend,this.valid,frame%64)
  this.view.render(this.r,this.b);[this.a,this.b]=[this.b,this.a];this.valid=1
  return this.a.texture
 }
}
