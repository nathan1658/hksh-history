// Volumetric cumulus over the valley, ray-marched against tileable noise volumes and lit by the same sky tables.
// One low-resolution dome feeds reflections and ambient light. For the picture itself every frame marches one point in n x n, each time another
// one, and a memory of full size puts them together; it follows the camera, the wind and the rising billows, so it stays sharp in motion.
import {T,Pass,target,U,min,max,hypot,floor} from './util.js'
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
// What a second of the day adds to uCloudOff
const DRIFT=[.00042,.00019,.0022,.0035]
// In which order the points of a cell are marched: each as far as may be from the one before
const ORDER={1:[[0,0]],2:[[0,0],[1,1],[1,0],[0,1]],3:[[1,0],[2,2],[0,1],[0,2],[1,1],[2,0],[2,1],[0,0],[1,2]],
 4:[[0,0],[2,2],[2,0],[0,2],[1,1],[3,3],[3,1],[1,3],[1,0],[3,2],[3,0],[1,2],[0,1],[2,3],[2,1],[0,3]]}
const MARCH=COMMON+ATMOS+SKYMAP+HG+CLOUD_FIELD+`
uniform sampler3D tShape,tDetail;uniform sampler2D tTrans,tSky;uniform vec3 uSun;uniform vec4 uCloudLit; // sun power, ambient gain, eye height km, frame
uniform vec2 uCirrus; // amount, tint
uniform float uPixel; // width of a point of the picture, seen from one kilometre: kilometres
uniform vec3 uTint,uCity; // colour of the light source, glow of the city from below and of the night sky itself
// All that is seen of a cloud moves as one: with the wind over the map of the weather, and slowly upward. (Kilometres a unit of uCloudOff)
#define WIND 38.
#define RISE .726
vec2 over(vec3 p){return p.xz+uCloudOff.xy*WIND;}
// CLOSE is the march for the picture, the other one is for the dome: how steeply a cloud thickens behind its skin, how much light it swallows
// in a kilometre, how far the first of five looks toward the sun goes and how the others lengthen.
#ifdef CLOSE
#define FIRM 2.6
#define THICK 58.
#define NEAREST .018
#define FARTHER 2.45
#else
#define FIRM 1.7
#define THICK 42.
#define NEAREST .05
#define FARTHER 1.95
#endif
// Flat base, domed top: the thicker the coverage, the higher a cloud is allowed to climb.
float profile(float h,float cover,float type){float top=mix(.16,1.,pow(cover,.75))*mix(.55,1.,type);return smoothstep(0.,.07,h)*(1.-smoothstep(top*.3,top,h));}
float bulge,blur; // of the place looked at last: 0 in a crease between billows, 1 on the head of one | how coarse the finest noise is read: a detail smaller than a pixel would only be grain
float density(vec3 p,float cover,float type,int fine){
 float h=(length(p)-RG-uCloud.y)/uCloud.z;if(h<=0.||h>=1.)return 0.;
 vec2 g=over(p);vec3 q=vec3(g.x+h*.45,h*uCloud.z-uCloudOff.w*RISE,g.y+h*.2); // tops lean with the wind
 vec4 n=textureLod(tShape,q/3.3,0.);float fb=n.g*.625+n.b*.25+n.a*.125;
 float b=sat(((n.r-(fb-1.))/(2.-fb)-.50)*2.25);            // Perlin-Worley dilated by low frequency Worley, spread over 0-1
 float e=profile(h-.05*(1.-n.a),cover,type)*pow(cover,.6)*1.55,d=sat(b-1.+e);if(d<=0.)return 0.; // the base hangs down unevenly
 float full=1.;
 if(fine>0){vec3 dt=textureLod(tDetail,q/.62+vec3(uCloudOff.z*.5,0.,0.),max(0.,blur-2.18)).rgb;float f=dt.r*.6+dt.g*.27+dt.b*.13; // near 1 in the middle of a billow
  float low=smoothstep(.015,.075,h),er=mix(f,1.-f,low)*mix(.95,.66,smoothstep(.12,.42,cover))*(1.-sat(d*1.5));d=sat((d-er)/(1.-er));full=mix(.62,1.38,f);bulge=f; // wisps under the base, billows above it; what stands alone is torn, not round
  // the small heads of a cauliflower, ten to fifty metres: only the skin of a cloud shows them
  if(fine>1&&d>0.&&d<.6&&blur<4.){dt=textureLod(tDetail,q.zxy/.137,max(0.,blur)).rgb;f=dt.r*.46+dt.g*.32+dt.b*.22;er=mix(f,1.-f,low)*.46*(1.-d/.6);d=sat((d-er)/(1.-er));bulge=mix(bulge,f,.5);}}
 return sat(d*FIRM)*full*uCloud.w*mix(.5,1.35,h);
}
// The coverage map is flat: read straight up, it would give clouds upright walls. With height its place wanders, so sides lean in and out.
vec2 wander(vec3 p){float y=max(0.,p.y-RG-uCloud.y);vec2 g=over(p);return p.xz+min(y,1.)*.42*vec2(sin(y*3.1+g.y*2.3),cos(y*2.6+g.x*2.1));}
vec4 march(vec3 dir,float jitter,int steps,out float dist){
 dist=90.;vec3 o=vec3(0.,RG+uCloudLit.z,0.);if(dir.y<.006)return vec4(0,0,0,1);
 float r0=RG+uCloud.y,r1=r0+uCloud.z;float a=raySphere(o,dir,r0),b=raySphere(o,dir,r1);
 a=max(a,0.);if(a>70.)return vec4(0,0,0,1);b=min(b,a+min(26.,uCloud.z*7.));
 float dt=(b-a)/float(STRIDES),t=a+dt*jitter;vec3 L=vec3(0.);float Tr=1.;float c=dot(dir,uSun);
 vec3 P0=o+dir*a;float rr=length(P0);vec3 sunC=texture(tTrans,transUv(rr+uCloud.z*.4,dot(P0/rr,uSun))).rgb*smoothstep(-.035,.0,uSun.y+.026)*uCloudLit.x*uTint;
 vec3 zen=textureLod(tSky,skyUv(vec3(0,1,0)),0.).rgb,hor=(textureLod(tSky,skyUv(normalize(vec3(uSun.x,.12,uSun.z))),0.).rgb+textureLod(tSky,skyUv(normalize(vec3(-uSun.x,.12,-uSun.z))),0.).rgb)*.5;
 float wsum=0.,wdist=0.,seen=a;int near=0;
 for(int i=0;i<steps;i++){
  if(Tr<.02||t>b)break;blur=log2(t*uPixel/.0043);vec3 p=o+dir*t;float ty=textureLod(tWeather,p.xz/38.+uCloudOff.xy,3.).g,cov=cloudCover(wander(p),0.);
  #ifdef CLOSE
  // Two paces: long strides that only ask whether there is any cloud, and once there is, back a stride and on in short steps
  float go=.024*(1.+t*.13);
  if(near==0){if(cov>.001&&density(p,cov,ty,0)>0.){near=5;t=max(seen,t-dt)+go*jitter;}else t+=dt;continue;}
  float d=cov>.001?density(p,cov,ty,2):0.;near=d>.002?5:near-1;
  #else
  float go=dt,d=cov>.001?density(p,cov,ty,1):0.;
  #endif
  if(d>.002){
   float heads=mix(.62,1.26,smoothstep(.22,.74,bulge)),od=0.,st=NEAREST;vec3 lp=p;for(int k=0;k<5;k++){lp+=uSun*st;od+=density(lp,cloudCover(wander(lp),1.),ty,k<2?1:0)*st;st*=FARTHER;}
   float h=sat((length(p)-RG-uCloud.y)/uCloud.z);vec3 sun=vec3(0.);float A=1.,B=1.,G=1.;
   for(int k=0;k<4;k++){sun+=sunC*A*exp(-od*46.*B)*mix(hg(c,.78*G),hg(c,-.22*G),.32);A*=.80;B*=.26;G*=.45;}
   sun*=1.35*(1.-.55*exp(-d*30.-h*1.2)*(1.-sat(c)*.6));
   vec3 amb=mix(hor*.55,zen*.9+hor*.35,h)*uCloudLit.y*(.35+.65*h);
   float e=d*THICK,sT=exp(-e*go);vec3 s=(sun*heads+amb*heads*.62/PI*2.2+uCity*(1.-.72*h)*(.55+.45*exp(-d*3.)));L+=Tr*s*(1.-sT);wdist+=t*Tr*(1.-sT);wsum+=Tr*(1.-sT);Tr*=sT;
  }
  t+=go;seen=t;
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
 constructor(renderer,atmo,noise,{dome=[512,160],near=true}={}){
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
  this.dome=new Pass('cloud-dome',MARCH+`uniform vec3 uJog;void main(){vec2 q=vUv+uJog.xy;float az=q.x*2.*PI,l=q.y*q.y*PI*.5;vec3 d=vec3(cos(az)*cos(l),sin(l),sin(az)*cos(l));float k;oColor=march(d,.35+.3*fract(ign(gl_FragCoord.xy)+uJog.z),STRIDES,k);}`,{...base,uPixel:U(.0098),uJog:U(new T.Vector3())},{blending:T.CustomBlending,defines:{STRIDES:30}})
  const m=this.dome.material;m.blendSrc=m.blendSrcAlpha=T.ConstantAlphaFactor;m.blendDst=m.blendDstAlpha=T.OneMinusConstantAlphaFactor;m.blendAlpha=1
  this.valid=0;this.was=new T.Vector4();if(!near)return // a weak device looks at the dome
  const see=`uniform mat4 uInvVP;uniform vec3 uEye;uniform ivec3 uCell; // point of the cell that is marched now, width of a cell
   vec3 look(vec2 at,vec2 size){vec4 q=uInvVP*vec4(at/size*2.-1.,1.,1.);return normalize(q.xyz/q.w-uEye);}`,sight={uInvVP:U(new T.Matrix4()),uEye:U(new T.Vector3()),uCell:U(new T.Vector3())}
  this.view=new Pass('cloud-view',MARCH+see+`uniform sampler2D tBlue,tDepth;uniform float uTurn; // how often every point has been marched so far
   // a point of the sky, if only in a gap between leaves, to which this one is the nearest that is marched
   bool asked(ivec2 at,ivec2 end){for(int y=-(uCell.z>>1);y<=(uCell.z-1)>>1;y++)for(int x=-(uCell.z>>1);x<=(uCell.z-1)>>1;x++)if(texelFetch(tDepth,clamp(at+ivec2(x,y),ivec2(0),end),0).r>=1.)return true;return false;}
   void main(){
    ivec2 at=ivec2(gl_FragCoord.xy)*uCell.z+uCell.xy,size=textureSize(tDepth,0),end=size-1,s=ivec2(uCell.z,0);
    // behind houses there is nothing to do, except close to their edges
    if(max(max(texelFetch(tDepth,min(at,end),0).r,max(texelFetch(tDepth,clamp(at+s,ivec2(0),end),0).r,texelFetch(tDepth,clamp(at-s,ivec2(0),end),0).r)),max(texelFetch(tDepth,clamp(at+s.yx,ivec2(0),end),0).r,texelFetch(tDepth,clamp(at-s.yx,ivec2(0),end),0).r))<1.&&!asked(at,end)){oColor=vec4(0,0,0,1);o1=vec4(0.);return;}
    float dist;oColor=march(look(vec2(at)+.5,vec2(size)),fract(texelFetch(tBlue,at&127,0).r+uTurn*.61803399),STEPS,dist);o1=vec4(dist,1.,0.,0.);
   }`,{...base,...sight,uPixel:U(.001),tBlue:U(noise.blue),tDepth:U(null),uTurn:U(0)},{outputs:2,defines:{CLOSE:'',STRIDES:40,STEPS:76}})
  this.gather=new Pass('cloud-gather',COMMON+see+`uniform sampler2D tNew,tFar,tHist,tKnown;uniform mat4 uPrevVP;uniform float uDim;uniform vec4 uDrift,uKeep; // km moved since the last picture, haste | most samples to count (0: no memory yet), size of the picture, this step against the last one
   void main(){
    ivec2 px=ivec2(gl_FragCoord.xy),top=textureSize(tNew,0)-1;vec2 size=uKeep.yz,l=vec2(px-uCell.xy)/float(uCell.z),b=floor(l),f=l-b;
    // what the four points around it say: a soft picture to begin with
    vec4 soft=vec4(0.);float ws=0.,far=0.,fw=0.;
    for(int i=0;i<4;i++){ivec2 o=ivec2(i&1,i>>1),q=clamp(ivec2(b)+o,ivec2(0),top);vec2 k=texelFetch(tFar,q,0).rg;float w=((o.x==1?f.x:1.-f.x)*(o.y==1?f.y:1.-f.y)+1e-4)*k.g;vec4 s=texelFetch(tNew,q,0);soft+=s*w;ws+=w;w*=1.001-s.a;far+=k.r*w;fw+=w;} // how far away: asked of those who see a cloud
    if(ws<=0.){oColor=vec4(0,0,0,1);o1=vec4(0.);return;}
    soft/=ws;far/=max(fw,1e-9);
    // and the nearest of them, which counts the more the closer it is. While the sky races there is no time to wait for that, and the soft picture has to do: alone, for single points would show as blocks
    ivec2 c=clamp(ivec2(floor(l+.5)),ivec2(0),top);vec2 e=vec2(px-c*uCell.z-uCell.xy);float w=texelFetch(tFar,c,0).g*mix(exp(-dot(e,e)*2.),.7,uDrift.w*.6);vec4 now=mix(texelFetch(tNew,c,0),soft,min(1.,uDrift.w*1.7));
    // where this piece of cloud was a picture ago
    vec3 d=look(vec2(px)+.5,size)*far*1e3;vec4 was=uPrevVP*vec4(d+uDrift.xyz*1e3,1.),calm=uPrevVP*vec4(d,1.);vec2 h=was.xy/was.w*.5+.5,own=calm.xy/calm.w*.5+.5-h;float n=0.;vec4 H=soft;
    if(uKeep.x>0.&&was.w>0.&&all(greaterThan(h,vec2(0.)))&&all(lessThan(h,vec2(1.)))){
     // What was there then and went another way took its place along: this is another piece of the sky
     vec4 k=textureLod(tKnown,h,0.);bool gone=length((k.ba*uKeep.w-own)*size)>.8+.35*length(own*size);
     if(gone){}else if(k.g>.99){n=k.r;vec2 z=vec2(textureSize(tHist,0)),q=h*z-.5,g=fract(q);q=floor(q)+.5;
      // Catmull-Rom in five looks: a plain look would soften the picture a little with every step
      vec2 w0=g*(-.5+g*(1.-.5*g)),w1=1.+g*g*(-2.5+1.5*g),w2=g*(.5+g*(2.-1.5*g)),w3=g*g*(-.5+.5*g),w12=w1+w2,p0=(q-1.)/z,p3=(q+2.)/z,p12=(q+w2/w12)/z;
      vec4 S=textureLod(tHist,p12,0.);H=S*w12.x*w12.y+textureLod(tHist,vec2(p12.x,p0.y),0.)*w12.x*w0.y+textureLod(tHist,vec2(p0.x,p12.y),0.)*w0.x*w12.y+textureLod(tHist,vec2(p3.x,p12.y),0.)*w3.x*w12.y+textureLod(tHist,vec2(p12.x,p3.y),0.)*w12.x*w3.y;
      float all4=w12.x*w12.y+w12.x*w0.y+w0.x*w12.y+w3.x*w12.y+w12.x*w3.y;H/=all4;H=vec4(clamp(H.rgb,S.rgb*.5,S.rgb*2.+.001),sat(H.a));
     }else{ivec2 q=ivec2(h*vec2(textureSize(tHist,0)));k=texelFetch(tKnown,q,0);if(k.g>.99){H=texelFetch(tHist,q,0);n=k.r;}}
    }
    if(n<=0.){H=soft;n=.3;}else{n=min(n,uKeep.x);H.rgb*=uDim;} // when the light changes, the clouds that are remembered change with it
    oColor=mix(H,now,w/(n+w));o1=vec4(n+w,1.,own);
   }`,{...sight,tNew:U(null),tFar:U(null),tHist:U(null),tKnown:U(null),uPrevVP:U(new T.Matrix4()),uDim:U(1),uDrift:U(new T.Vector4()),uKeep:U(new T.Vector4())},{outputs:2})
  const pair=()=>target(4,4,{count:2}) // light and what comes through; samples, valid, and by how much this piece of cloud has moved across the screen by itself
  this.few=pair();this.a=pair();this.b=pair();this.few.texture.minFilter=this.few.texture.magFilter=T.NearestFilter
 }
 // The clouds as last drawn, and how they moved
 get moves(){return this.a.textures[1]}
 set(o,sun,height){
  const f=this.field;f.uCloud.value.set(o.cover,o.base??1.25,o.thick??1.7,o.density??1)
  f.uCloudOff.value.set(...DRIFT.map(k=>k*o.time))
  this.base.uSun.value.copy(sun);this.base.uTint.value.set(...(o.tintLight||[1,1,1]));const c=o.city||0,n=(o.night||0)*.6;this.base.uCity.value.set(.0215*c+.0072*n,.0158*c+.0112*n,.0118*c+.0212*n);this.base.uCloudLit.value.set(o.power,1,height,0);this.base.uCirrus.value.x=o.cirrus??.35
  this.shadow.value=o.shadow??.75;this.field.uCloudGap.value.w=o.gap??0
 }
 // The whole dome, or the next of n upright strips when it is large and time is short. Every sweep looks a little beside the last one and is
 // laid over it, so that the edges of clouds lose the steps of the dome; clouds that race, or stand in another light, replace the old picture at once.
 renderDome(n=1,relit=false){
  const d=this.domeRT,w=Math.ceil(d.width/n),m=this.dome.material,o=this.field.uCloudOff.value,ac=this.r.autoClear;d.scissorTest=n>1
  if(n>1){if(!this.strip){const step=hypot(o.x-this.went.x,o.y-this.went.y)*9.5*d.width/6.2832,k=min(1,max(0,(step-.5)/2.5));m.blendAlpha=.28+.72*k;this.went.copy(o);this.turn++;m.uniforms.uJog.value.set((this.turn*.7549%1-.5)/d.width,(this.turn*.5698%1-.5)/d.height,this.turn*.618%1)}
   if(relit)m.blendAlpha=1;d.scissor.set(this.strip*w,0,w,d.height);this.strip=(this.strip+1)%n}else m.blendAlpha=1
  if(n>1)this.r.autoClear=false // what is there is needed: it shines through the new picture
  this.dome.render(this.r,d);this.r.autoClear=ac;d.scissorTest=false
 }
 // From 0 to 1: how much faster than the day itself the sky runs, in time-lapse
 haste(dt){return min(1,max(0,(this.field.uCloudOff.value.x-this.was.x)/DRIFT[0]/max(dt,1e-3)/60-.3))}
 // vp: of the camera, without its jitter; prevRot: of the picture before, without its place, for clouds are too far away to notice a step.
 // The memory may have another size than the picture: it is looked up by its share of the width.
 renderView(cam,vp,prevRot,depth,frame,dt,still,w,h,cell){
  const u=this.view.u,g=this.gather.u,o=this.field.uCloudOff.value,k=this.was,order=ORDER[cell],[x,y]=order[frame%order.length];let moved=hypot(o.x-k.x,o.y-k.y)*38
  if(moved>4)this.valid=0 // another hour
  if(!this.valid){k.set(o.x-DRIFT[0],o.y-DRIFT[1],0,o.w-DRIFT[3]);moved=hypot(DRIFT[0],DRIFT[1])*38} // the first picture notes how far a second of wind would carry each cloud, so that the next one can tell near from far
  this.pace=this.step>0?moved/this.step:1;this.step=moved // pictures do not take the same time each
  const haste=this.haste(dt),lw=Math.ceil(w/cell),lh=Math.ceil(h/cell)
  if(this.few.width!==lw||this.few.height!==lh)this.few.setSize(lw,lh);if(this.b.width!==w||this.b.height!==h)this.b.setSize(w,h)
  u.uInvVP.value.copy(vp).invert();u.uEye.value.setFromMatrixPosition(cam.matrixWorld);u.uCell.value.set(x,y,cell);u.tDepth.value=depth;u.uTurn.value=floor(frame/order.length)%1024;u.uPixel.value=Math.tan(cam.fov*Math.PI/360)*2/h
  this.view.render(this.r,this.few)
  g.uPrevVP.value.copy(prevRot);g.uDrift.value.set((o.x-k.x)*38,(k.w-o.w)*.726,(o.y-k.y)*38,haste);k.copy(o)
  // Counted in samples: a cell takes n x n pictures, so this is about two thirds of a second, less while the sky races, and as long as it likes at rest
  g.uKeep.value.set(this.valid?still?60:max(2.2,min(8,1.1/(cell*cell*max(dt,1/240))))*(1-.7*haste):0,w,h,this.pace)
  g.tNew.value=this.few.textures[0];g.tFar.value=this.few.textures[1];g.tHist.value=this.a.textures[0];g.tKnown.value=this.a.textures[1]
  this.gather.render(this.r,this.b);[this.a,this.b]=[this.b,this.a];this.valid=1
  return this.a.textures[0]
 }
}
