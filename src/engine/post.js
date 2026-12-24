// Everything after the geometry: occlusion, reflections, haze with sun shafts, sky, temporal anti-aliasing,
// lens blur, shutter blur, bloom and a film finish. Buffers stay in linear scene light until the last pass.
import {T,Pass,target,depthTexture,U,max,min,floor} from './util.js'
import {COMMON,DEPTH,HG} from './glsl.js'
import {SKYBACK} from './probe.js'
import {CLOUD_SHADOW} from './clouds.js'
import {SHADOW} from './shadows.js'
import {LIGHT} from './light.js'
// Where in its pixel each picture looks. A long row, because a line thinner than a pixel is only even along its length once many places have been seen.
const HALTON=[...Array(128)].map((_,i)=>{const h=(n,b)=>{let f=1,r=0;while(n>0){f/=b;r+=f*(n%b);n=floor(n/b)}return r};return [h(i+1,2)-.5,h(i+1,3)-.5]})
const VIEW=`uniform sampler2D tDepth,tG;uniform mat4 uInvP,uV,uP;
vec3 viewPos(vec2 uv){float d=textureLod(tDepth,uv,0.).r;vec4 q=uInvP*vec4(vec3(uv,d)*2.-1.,1.);return q.xyz/q.w;}
`
const WORLD=`uniform mat4 uInvVP;uniform vec3 uEye;
vec3 worldPos(vec2 uv,float d){vec4 q=uInvVP*vec4(vec3(uv,d)*2.-1.,1.);return q.xyz/q.w;}
`
// Sky seen below the horizon is a hair crack between two surfaces, and at dusk it shines. Such a point takes on what lies beside it.
const BESIDE=`vec2 beside(vec2 uv){vec2 px=1./vec2(textureSize(tDepth,0));for(int i=0;i<12;i++){int k=i%4;vec2 q=uv+vec2(k==0?1:k==1?-1:0,k==2?1:k==3?-1:0)*float(1+i/4)*px;if(textureLod(tDepth,q,0.).r<1.)return q;}return uv;}
`
export const FOG=`
uniform vec4 uFog,uFog2;uniform vec3 uFogCol; // ground density, falloff, base height, forward g | air density, ambient gain, sun gain, flash
float fogAt(float y){return uFog.x*exp(-max(0.,y-uFog.z)*uFog.y);}
// Optical depth of the ground haze along a ray, integrated in closed form.
float fogDepth(vec3 o,vec3 d,float t){float k=uFog.y,a=exp(-clamp((o.y-uFog.z)*k,-8.,40.)),z=d.y*k*t;return uFog.x*a*t*(abs(z)<1e-3?1.-z*.5:(1.-exp(-clamp(z,-30.,60.)))/z)+uFog2.x*t;}
`
// The film curve is AgX by Troy Sobotka in Benjamin Wrensch's short form (MIT, https://iolite-engine.com/blog_posts/minimal_agx_implementation).
const LDR=`
float grey(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
// Contrast turns the curve about middle grey before it bends, so highlights still roll off instead of clipping.
vec3 agx(vec3 v,float k){
 const mat3 m=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
 v=clamp(((log2(max(m*v,vec3(1e-10)))+12.47393)/16.5-.606)*k+.606,0.,1.);vec3 a=v*v,b=a*a;return 15.5*b*a-40.14*b*v+31.96*b-6.868*a*v+.4298*a+.1191*v-.00232;
}
vec3 agxOut(vec3 v){const mat3 m=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);return pow(max(m*v,vec3(0.)),vec3(2.2));}
vec3 toSRGB(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(1e-6)),vec3(1./2.4))-.055,step(.0031308,c));}
`
const AT=new T.Vector3(),FW=new T.Vector3(),ROT=new T.Matrix4()
export class Post{
 constructor(r,{atmo,clouds,shadows,probe,blue,shared,tier}){
  Object.assign(this,{r,atmo,clouds,shadows,probe,blue,shared,tier});this.frame=0;this.still=0;this.valid=false;this.movers=[];this.built=[]
  this.invP=U(new T.Matrix4());this.P=U(new T.Matrix4());this.V=U(new T.Matrix4());this.invVP=U(new T.Matrix4());this.eye=U(new T.Vector3())
  this.prevVP=new T.Matrix4();this.prevRot=new T.Matrix4();this.curVP=new T.Matrix4();this.reproj=U(new T.Matrix4());this.jit=new T.Vector2()
  // Light, then direction and roughness, then how far things have moved on the screen by themselves since the last picture, and whether they are alive
  this.gRT=new T.WebGLRenderTarget(4,4,{count:3,type:T.HalfFloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthTexture:depthTexture(4,4,T.FloatType),colorSpace:T.NoColorSpace})
  this.gRT.textures[1].type=T.UnsignedByteType
  const tDepth=this.tDepth=U(this.gRT.depthTexture),tC=U(this.gRT.textures[0]),tG=U(this.gRT.textures[1]),tBlue=U(blue)
  const view={tDepth,tG,uInvP:this.invP,uV:this.V,uP:this.P},world={uInvVP:this.invVP,uEye:this.eye}
  this.aoA=target(4,4,{type:T.UnsignedByteType});this.aoB=target(4,4,{type:T.UnsignedByteType})
  this.ao=new Pass('ambient-occlusion',COMMON+VIEW+`uniform sampler2D tBlue;uniform vec4 uAO;uniform vec2 uPx; // radius m, power, px per m at 1 m, frame
   void main(){
    float d=textureLod(tDepth,vUv,0.).r;if(d>=1.){oColor=vec4(1.);return;}
    vec3 P=viewPos(vUv),N=normalize(mat3(uV)*octDec(textureLod(tG,vUv,0.).xy)),V=normalize(-P);P+=N*(-P.z)*.0012;
    float far=smoothstep(420.,900.,-P.z);float rm=uAO.x*(1.+min(-P.z*.018,3.));float rp=rm*uAO.z/(-P.z);if(rp<1.3||far>=1.){oColor=vec4(1.);return;}float cap=min(rp,64.);rm*=cap/rp;rp=cap;
    vec2 bn=fract(texelFetch(tBlue,ivec2(gl_FragCoord.xy)&127,0).rg+uAO.w*vec2(.61803399,.75487767));float vis=0.;
    for(int s=0;s<SLICES;s++){
     float a=(float(s)+bn.x)*PI/float(SLICES);vec2 o=vec2(cos(a),sin(a));vec3 D=vec3(o,0.),ort=D-dot(D,V)*V,ax=normalize(cross(ort,V)),pn=N-ax*dot(N,ax);
     float pl=length(pn),cn=clamp(dot(pn,V)/max(pl,1e-4),0.,1.),n=sign(dot(ort,pn))*acos(cn),l0=cos(n+PI*.5),l1=cos(n-PI*.5),h0=l0,h1=l1;
     for(int k=0;k<STEPS;k++){
      float t=pow((float(k)+bn.y)/float(STEPS),1.7);vec2 e=o*max(t*rp,1.+float(k))*uPx;
      vec3 a0=viewPos(vUv+e)-P,a1=viewPos(vUv-e)-P;float r0=length(a0),r1=length(a1);
      float w0=sat(1.25-r0/rm*1.25),w1=sat(1.25-r1/rm*1.25);
      h0=max(h0,mix(l0,dot(a0,V)/max(r0,1e-4),w0));h1=max(h1,mix(l1,dot(a1,V)/max(r1,1e-4),w1));
     }
     float b0=-acos(clamp(h1,-1.,1.)),b1=acos(clamp(h0,-1.,1.));
     vis+=pl*(cn+2.*b0*sin(n)-cos(2.*b0-n)+cn+2.*b1*sin(n)-cos(2.*b1-n))*.25;
    }
    vis=pow(sat(vis/float(SLICES)),uAO.y);oColor=vec4(mix(vis,1.,far),0.,0.,1.);
   }`,{...view,tBlue,uAO:U(new T.Vector4(2.2,1.25,1,0)),uPx:U(new T.Vector2())},{defines:{SLICES:tier.ao||2,STEPS:tier.aoSteps||5}})
  this.aoBlur=new Pass('ao-blur',COMMON+DEPTH+`uniform sampler2D tA,tDepth;uniform vec2 uPx,uClip;void main(){float c=linDepth(textureLod(tDepth,vUv,0.).r,uClip),s=0.,w=0.;
   for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){vec2 u=vUv+(vec2(x,y)+.5)*uPx;float d=linDepth(textureLod(tDepth,u,0.).r,uClip),k=exp(-abs(d-c)/(c*.012+.05));s+=textureLod(tA,u,0.).r*k;w+=k;}oColor=vec4(w>.001?s/w:textureLod(tA,vUv,0.).r);}`,{tA:U(this.aoA.texture),tDepth,uPx:U(new T.Vector2()),uClip:U(new T.Vector2())})
  this.volA=target(4,4);this.volB=target(4,4)
  this.vol=new Pass('haze',COMMON+HG+WORLD+CLOUD_SHADOW+SHADOW+FOG+`uniform sampler2D tDepth,tBlue,tIrr;uniform vec3 uSunDir,uSunCol;uniform vec4 uPt[4],uPc[4];uniform float uFr;
   ${BESIDE}vec3 irr(vec3 n){return textureLod(tIrr,octEnc(n)*(22./24.)+1./24.,0.).rgb;}
   void main(){
    float d=textureLod(tDepth,vUv,0.).r;vec3 P=worldPos(vUv,min(d,.9999999)),v=P-uEye;float T1=length(v);v/=T1;if(d>=1.&&v.y<-.05){d=textureLod(tDepth,beside(vUv),0.).r;if(d<1.){P=worldPos(vUv,d);T1=length(P-uEye);}}bool sky=d>=1.;if(sky)T1=6500.;T1=min(T1,9000.);
    float j=fract(texelFetch(tBlue,ivec2(gl_FragCoord.xy)&127,0).r+uFr*.61803399),c=dot(v,uSunDir);
    float ph=mix(hg(c,uFog.w),hg(c,-.18),.38)*4.*PI*.85+.42; // the constant is light that has bounced from drop to drop and comes from everywhere
    vec3 up=irr(vec3(0,1,0)),sd=irr(normalize(vec3(v.x,.35,v.z)));
    vec3 beam=uSunCol*uFog2.z/(4.*PI);{float l=lum(beam),low=1.-smoothstep(.02,.34,uSunDir.y);vec3 u=up/max(lum(up),1e-5);beam=mix(beam,l*mix(vec3(1.06,.98,.90),u,.35),.3+.42*low);} // light that has bounced from drop to drop loses its red
    vec3 amb=mix(up,sd,.6)*uFog2.y+uFog2.w;
    vec3 L=vec3(0.);float Tr=1.,prev=0.,near=min(T1,1100.);
    for(int i=0;i<VSTEPS;i++){
     float a=(float(i)+1.)/float(VSTEPS),t=near*a*a,dt=t-prev;vec3 p=uEye+v*(prev+dt*j);float s=fogAt(p.y)+(sky?0.:uFog2.x);prev=t;
     vec3 sun=beam*ph;sun*=sunShadow1(p)*cloudShade(p,uSunDir);
     float e=exp(-s*dt);L+=Tr*(sun+amb)*(1.-e);Tr*=e;
    }
    // The glow of lamps in the haze, summed along the whole ray at once: far off, the steps above are too long to meet every lamp.
    for(int k=0;k<4;k++)if(uPt[k].w>0.){vec3 l=uPt[k].xyz-uEye;float b=dot(l,v),h=max(dot(l,l)-b*b,0.),H=sqrt(h+2.),w=sat(1.-h/(uPt[k].w*uPt[k].w));
     if(w>0.)L+=uPc[k].rgb*uPc[k].a/(4.*PI)*(fogAt(uPt[k].y)+(sky?0.:uFog2.x))*w*w*(atan((T1-b)/H)+atan(b/H))/H*exp(-fogDepth(uEye,v,clamp(b,0.,T1)));}
    if(T1>near){vec3 o=uEye+v*near;float od=fogDepth(o,v,T1-near);if(sky)od-=uFog2.x*(T1-near);float e=exp(-max(od,0.));vec3 q=beam*ph*mix(1.,.55,uCloudShadow*uCloud.x)+amb;L+=Tr*q*(1.-e);Tr*=e;}
    oColor=vec4(L*uFogCol,Tr);
   }`,{...world,...shadows.uniforms,...clouds.field,uCloudShadow:clouds.shadow,tDepth,tBlue,tIrr:shared.tIrr,uSunDir:shared.uSunDir,uSunCol:shared.uSunCol,uPt:shared.uPt,uPc:shared.uPc,uFr:U(0),
   uFog:this.fog=U(new T.Vector4()),uFog2:this.fog2=U(new T.Vector4()),uFogCol:this.fogCol=U(new T.Vector3(1,1,1))},{defines:{VSTEPS:tier.vol||16,SHTAPS:4,SHSIZE:shadows.size}})
  this.volBlur=new Pass('haze-blur',COMMON+DEPTH+`uniform sampler2D tA,tDepth;uniform vec2 uPx,uClip;void main(){float c=linDepth(textureLod(tDepth,vUv,0.).r,uClip),w=0.;vec4 s=vec4(0.);
   for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 u=vUv+vec2(x,y)*uPx;float d=linDepth(textureLod(tDepth,u,0.).r,uClip),k=exp(-abs(d-c)/(c*.06+.4)-float(x*x+y*y)*.14);s+=textureLod(tA,u,0.)*k;w+=k;}oColor=s/w;}`,{tA:U(this.volA.texture),tDepth,uPx:U(new T.Vector2()),uClip:this.aoBlur.u.uClip})
  this.ssrRT=target(4,4)
  if(tier.ssr)this.ssr=new Pass('reflections',LIGHT+VIEW+WORLD+`uniform sampler2D tC,tHist;uniform mat4 uReproj;uniform float uFr;uniform vec2 uClip;
   void main(){oColor=vec4(0.);float d=textureLod(tDepth,vUv,0.).r;if(d>=1.)return;vec4 g=textureLod(tG,vUv,0.);float rw=textureLod(tC,vUv,0.).a;if(g.z>.42||rw<.012)return;
    vec3 P=viewPos(vUv),Nw=octDec(g.xy),N=normalize(mat3(uV)*Nw),V=normalize(P);vec2 bn=fract(texelFetch(tBlue,ivec2(gl_FragCoord.xy)&127,0).rg+uFr*vec2(.618034,.754878));
    float a=g.z*g.z;vec3 t,b;basis(N,t,b);float r=a*sqrt(bn.x/(1.-bn.x*.85))*.8,ph=bn.y*6.2831853;vec3 H=normalize(N+(t*cos(ph)+b*sin(ph))*r);vec3 R=reflect(V,H);if(dot(R,N)<.01)R=reflect(V,N);
    float L=min(260.,max(24.,-P.z*2.5));vec3 o=P+N*(-P.z)*.002;float t0=0.;bool hit=false;vec2 uv=vUv;float dt=0.;
    for(int i=0;i<30;i++){float f=(float(i)+bn.x)/30.;float tt=L*f*f+.02;vec3 q=o+R*tt;if(q.z>-.05)break;vec4 c=uP*vec4(q,1.);vec2 u=c.xy/c.w*.5+.5;if(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.))))break;
     float z=-viewPos(u).z;float gap=-q.z-z;if(gap>0.&&gap<max(.4,(tt-t0)*1.6)){float lo=t0,hi=tt;for(int k=0;k<5;k++){float m=(lo+hi)*.5;vec3 qq=o+R*m;vec4 cc=uP*vec4(qq,1.);vec2 uu=cc.xy/cc.w*.5+.5;if(-qq.z-(-viewPos(uu).z)>0.)hi=m;else lo=m;uv=uu;}hit=true;break;}t0=tt;}
    if(!hit||dot(normalize(mat3(uV)*octDec(textureLod(tG,uv,0.).xy)),R)>.12)return; // a ray that comes from behind would see the other side, which is not in the picture
    float hd=textureLod(tDepth,uv,0.).r;if(hd>=1.)return;vec4 q=uReproj*vec4(vec3(uv,hd)*2.-1.,1.);vec2 h=q.xy/q.w*.5+.5;if(any(lessThan(h,vec2(0.)))||any(greaterThan(h,vec2(1.))))return;
    vec2 e=smoothstep(vec2(0.),vec2(.09),uv)*(1.-smoothstep(vec2(.91),vec2(1.),uv));float k=e.x*e.y*(1.-smoothstep(.26,.42,g.z));
    vec3 W=worldPos(vUv,d),Rw=reflect(normalize(W-uEye),Nw);vec3 s=min(textureLod(tHist,h,0.).rgb,vec3(400.));oColor=vec4((s-envSpec(W,Rw,g.z))*k,k);
   }`,{...shared,...view,...world,tC,tHist:U(null),uReproj:this.reproj,uFr:U(0),uClip:this.aoBlur.u.uClip},{defines:{SHTAPS:4,SHSIZE:shadows.size}})
  this.hdr=target(4,4)
  this.comp=new Pass('composite',SKYBACK+WORLD+`uniform sampler2D tC,tG,tDepth,tAO,tVol,tSsr,tCloud;uniform vec4 uSunDisc,uMoon;uniform vec3 uMoonCol;uniform float uHasCloud,uFlash;uniform vec2 uCloudAt;
   // No number, or one too large for the picture: it would stay in what is remembered and spread through the glow.
   vec3 sound(vec3 c){return any(equal(floatBitsToUint(c)&0x7f800000u,uvec3(0x7f800000u)))?vec3(0.):clamp(c,vec3(0.),vec3(6e4));}
   ${BESIDE}vec3 moon(vec3 d){float c=dot(d,uMoon.xyz);float r=.0062;float a=acos(min(c,1.));if(a>r*1.02||uMoon.w<=0.)return uMoonCol*uMoon.w*exp(-a*26.)*.004;vec3 t,b;basis(uMoon.xyz,t,b);vec2 p=vec2(dot(d,t),dot(d,b))/r;float m=fbm2(p*2.3+4.);return uMoonCol*uMoon.w*mix(.55,1.1,smoothstep(.35,.62,m))*(1.-smoothstep(r*.94,r*1.02,a));}
   void main(){
    vec2 at=vUv;float d=textureLod(tDepth,at,0.).r;if(d>=1.){vec3 r=worldPos(vUv,1.)-uEye;if(r.y<-.05*length(r)){at=beside(vUv);d=textureLod(tDepth,at,0.).r;}}
    vec4 v=textureLod(tVol,at,0.);vec3 c;
    if(d<1.){vec4 q=textureLod(tC,at,0.);float amb=textureLod(tG,at,0.).a,ao=textureLod(tAO,at,0.).r;c=q.rgb;
     #ifdef HAS_SSR
     vec4 s=textureLod(tSsr,at,0.);c=max(c+s.rgb*q.a,c*(1.-s.a*.9*amb));
     #endif
     c*=mix(1.,ao,amb)*mix(1.,ao*.35+.65,1.-amb);
    }else{
     vec3 dir=normalize(worldPos(vUv,1.)-uEye);c=skyBase(dir);float n=uNightSky.y;
     c+=stars(dir)*uNightSky.x*smoothstep(.02,.25,dir.y)+moon(dir);
     float a=acos(min(dot(dir,uSunDisc.xyz),1.));float mu=sqrt(max(0.,1.-sq(a/.00475)));if(a<.00475)c+=uSunDisc.w*pow(vec3(max(mu,.02)),vec3(.42,.5,.62))*uSunTint;
     vec4 k=uHasCloud>.5?textureLod(tCloud,vUv+uCloudAt,0.):domeCloud(dir,true);c=c*k.a+k.rgb*(1.+uFlash*3.);
     if(dir.y<0.)c=mix(c,textureLod(tSky,skyUv(vec3(dir.x,.01,dir.z)),0.).rgb,smoothstep(0.,-.02,dir.y));
    }
    oColor=vec4(sound(c*v.a+v.rgb),0.); // the fourth value will be the share of rain, dust and smoke
   }`.replace('void main()','uniform vec3 uSunTint;\n   void main()'),{...world,tSky:U(atmo.skyRT.texture),tDome:U(clouds.domeRT.texture),uNightSky:probe.night,tC,tG,tDepth,tAO:U(this.aoB.texture),tVol:U(this.volB.texture),tSsr:U(this.ssrRT.texture),tCloud:U(null),uSunDisc:U(new T.Vector4(0,1,0,0)),uSunTint:U(new T.Vector3(1,1,1)),uMoon:U(new T.Vector4(0,1,0,0)),uMoonCol:U(new T.Vector3(1,1,1)),uHasCloud:U(0),uFlash:U(0),uCloudAt:U(new T.Vector2())},{defines:tier.ssr?{HAS_SSR:''}:{}})
  // The scene is drawn with fewer pixels than the screen has, each time a fraction of a pixel to the side, and all these pictures are put together
  // in one of full size. First the memory: what the last picture knew of every point, as its mean brightness, how much that wavers, how far
  // away it was, and how far it can be trusted; beside it, by how much the point has moved across the screen, its own speed together with its kind
  // (64: walks or drives, 128: moves and nobody knows how, 192: sky), and its mean brightness in the last few pictures only.
  const known=()=>{const t=target(4,4,{count:3});t.textures[2].format=T.RGFormat;return t};this.mA=known();this.mB=known()
  this.memo=new Pass('memory',COMMON+DEPTH+`uniform sampler2D tCur,tDepth,tMove,tOld,tWay,tSpan,tHist,tCloud,tDrift;uniform mat4 uReproj;uniform vec2 uClip;uniform float uPace;uniform vec4 uKeep; // this step of the clouds against the last one | exposure, valid, gain of trust in one picture, clouds: 1 how they move is known, 2 they race over the dome
   void main(){
    ivec2 p=ivec2(gl_FragCoord.xy),top=textureSize(tDepth,0)-1,at=p;float best=2.,deep=0.,m=0.,m2=0.,far[9],lit[9];int i=0;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 q=clamp(p+ivec2(x,y),ivec2(0),top);float d=texelFetch(tDepth,q,0).r;vec3 c=texelFetch(tCur,q,0).rgb*uKeep.x;float l=lum(c);if(d<best){best=d;at=q;}deep=max(deep,d);l/=1.+l;m+=l;m2+=l*l;far[i]=d;lit[i++]=dot(c,vec3(.25,.5,.25))/(1.+max(c.r,max(c.g,c.b)));}
    m/=9.;float wide=sqrt(max(m2/9.-m*m,0.)),z=linDepth(best,uClip),zf=linDepth(deep,uClip);vec2 span=vec2(9.,0.); // how dark and how bright the thing itself is
    for(i=0;i<9;i++)if(best>=1.||linDepth(far[i],uClip)<z*1.02+.04)span=vec2(min(span.x,lit[i]),max(span.y,lit[i]));else lit[i]=-1.;
    vec4 q=uReproj*vec4(vec3(vUv,best)*2.-1.,1.);vec4 way=texelFetch(tMove,at,0);vec2 own=way.xy;bool wild=own.x>30.,live=way.z>.5,young=way.z>.1&&!live; // was not there before, or nobody knows how it moves | walks or drives by itself | a part of a building on its way to its place
    vec2 by=vUv-(q.xy/(abs(q.w)<1e-6?1e-6:q.w)*.5+.5);float rest=best<1.?1.-smoothstep(.02,.2,length(by*vec2(top+1))):0.;by+=wild?vec2(0.):own;
    // Nothing but sky: clouds go their own way, and what is close to one goes with it
    if(best>=1.){if(uKeep.w>1.5)wild=true;else if(uKeep.w>.5){float thick=.03;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 q=clamp(p+ivec2(x,y),ivec2(0),top);float k=1.-texelFetch(tCloud,q,0).a;if(k>thick){thick=k;own=texelFetch(tDrift,q,0).ba;}}by+=own;}}
    by=clamp(by,-9.,9.);vec2 h=vUv-by;float go=min(best<1.&&wild?0.:length(own*vec2(top)),60.),kind=go+(best>=1.?192.:wild?128.:live?64.:0.);o1=vec4(by,kind,m);oColor=vec4(m,0.,z,0.);
    bool tight=best<1.&&(uKeep.w>1.5||go>.3||young);o2.xy=tight?span:OPEN(span);
    if(uKeep.y<.5||any(lessThan(h,vec2(0.)))||any(greaterThan(h,vec2(1.))))return;
    if(wild&&best<1.){oColor.a=-2.;return;}
    // Where something else stood before, what was remembered belongs to that; and the cloud that hid this sky has moved on. Somebody who
    // stood there is something else as well, however close to what is there now; and where people and cars have been, nothing of them may stay behind.
    float ze=q.w*z,lim=ze*(.02+abs(own.x)+abs(own.y))+(zf-z)*.7+.04,ws=0.,gone=0.,few=0.,all=0.,fall=0.;vec2 f=h*vec2(top+1)-.5;ivec2 j=ivec2(floor(f));f-=vec2(j);vec4 old=vec4(0.),any4=old;vec2 been=vec2(0.),both=vec2(9.,0.);
    for(int k=0;k<4;k++){ivec2 o=ivec2(k&1,k>>1),c=clamp(j+o,ivec2(0),top);vec4 v=texelFetch(tOld,c,0);v.a=max(v.a,0.);vec2 r=texelFetch(tSpan,c,0).xy;r=vec2(abs(r.x),r.y>1.5?r.y-2.:r.y);
     vec4 u=texelFetch(tWay,c,0);float was=mod(u.b,64.);bool lived=floor(u.b/64.)==1.;float w=(o.x==1?f.x:1.-f.x)*(o.y==1?f.y:1.-f.y)+1e-4;any4+=v*w;fall+=u.a*w;all+=w;both=vec2(min(both.x,r.x),max(both.y,r.y));
     if(abs(v.b-ze)<=lim&&(best<1.?lived==live||max(was,go)<.3:abs(was*uPace-go)<=.8+.35*go)){old+=v*w;few+=u.a*w;been+=r*w;ws+=w;}else if(lived&&was>.3&&v.b<(best<1.?ze+lim:ze-lim))gone+=w;}
    if(ws<=gone){if(gone>0.)oColor.a=-1.;return;}old/=ws;few/=ws;been/=ws;float share=min(1.,ws*2.);
    // With the camera at rest the outline of a thing belongs now to it and now to what is behind: one memory for both, or it would flicker
    if(!live&&gone==0.){old=mix(old,any4/all,rest);few=mix(few,fall/all,rest);share=mix(share,1.,rest);been=mix(been,both,rest);}
    // The light on a thing changes: a shadow passes, headlights sweep over the road. The mean of nine points notices that late. As soon as the
    // point itself and two more are darker or brighter than all the thing has been lately, nothing of it may stay. This is for a camera at rest
    // and for flat ground and walls: leaves, wires and bars change with every shift of the grid, and that is no news.
    bool flat9=rest>.98&&abs(far[3]+far[5]-2.*far[4])+abs(far[1]+far[7]-2.*far[4])<.003*(1.-far[4]);
    if(flat9&&lit[4]>=0.){float low=been.x*(1.-NEWS)-.003,high=been.y*(1.+NEWS)+.003;int n=0;bool dark=lit[4]<low;if(dark||lit[4]>high){for(i=0;i<9;i++)if(lit[i]>=0.&&(dark?lit[i]<low:lit[i]>high))n++;if(n>MANY){oColor.a=-2.;return;}}}
    span=vec2(min(span.x,mix(been.x,span.x,.18)),max(span.y,mix(been.y,span.y,.18)));o2.xy=tight?span:OPEN(span);
    // A brightness that leaves its usual range is news, such as a passing shadow. So is one that stays away from it: a thin line comes and goes, and
    // the mean of the last few pictures keeps close to that of many (not so in the sky, where clouds change all the time). News is no wavering, or the
    // shadow would be excused for a while after it has passed. With the camera at rest it is also held against what the picture itself still
    // shows there, until the two agree.
    float seen=0.;for(int k=0;k<4;k++){float l=lum(textureLod(tHist,h+(vec2(k&1,k>>1)-.5)*1.6/vec2(top+1),0.).rgb)*uKeep.x;seen+=.25*l/(1.+l);}
    float usual=sqrt(max(old.g,0.))+mix(.008+.03*old.r+.35*wide,.002+.045*old.r+.7*wide,rest),d=m-few,late=mix(few,m,.35),jump=wild?1.:max(smoothstep(2.,4.5,abs(m-old.r)/usual),best<1.?smoothstep(.9,1.25,max(abs(late-mix(old.r,m,.1)),rest*abs(late-seen))/usual):0.);
    // Light that keeps changing without being news, such as headlights that come nearer: what is older counts less, evenly over the whole place.
    float drift=flat9?smoothstep(DRIFT,abs(late-old.r)/(usual+2.*sqrt(max(old.g,0.)))):0.;
    o1.w=mix(few,m,mix(.35,1.,jump));oColor=vec4(mix(old.r,m,mix(.1,1.,jump)),mix(old.g,min(d*d,4.*usual*usual+1.-rest),.08)*(1.-.9*jump),z,min(young?.34:1.,old.a+uKeep.z)*(1.-jump)*(1.-LOSS*drift)*share); // trusted as far as it is the same thing
    if(best>=1.)oColor.g*=1.-smoothstep(.3,1.5,go); // the rim of a racing cloud wavers; that must not excuse a white trail
   }`,{tCur:U(this.hdr.texture),tDepth,tMove:U(this.gRT.textures[2]),tOld:U(null),tWay:U(null),tSpan:U(null),tHist:U(null),tCloud:U(null),tDrift:U(null),uReproj:this.reproj,uClip:this.aoBlur.u.uClip,uPace:U(1),uKeep:U(new T.Vector4())},{outputs:3,defines:{NEWS:'.2',MANY:'5',DRIFT:'.2,.6',LOSS:'.8','OPEN(s)':'vec2(-(s).x-1e-4,(s).y+2.)'}})
  // Then the picture of full size. Its fourth value counts how much each point has been given so far.
  const kept=()=>{const t=target(4,4,{count:2});t.textures[1].format=T.RGFormat;return t}
  this.hA=kept();this.hB=kept();this.steadyRT=target(4,4);this.steadyOld=target(4,4)
  // What was seen before is never drawn over again to follow the camera: that would soften it a little every time, and thin lines would lag behind.
  // It moves by whole points, and each point remembers by how much it now lies off the middle (tOff). Only the picture that is shown is set straight.
  const KEPT=`uniform sampler2D tHist,tOff;uniform vec4 uSize,uTaa; // sizes of the pictures and of the screen | exposure, valid, everything at rest
   vec3 tm(vec3 c){c*=uTaa.x;return c/(1.+max(c.r,max(c.g,c.b)));}vec3 un(vec3 c){c=max(c,vec3(0.));return min(c/max(1.-max(c.r,max(c.g,c.b)),1e-4)/uTaa.x,vec3(6e4));}
   vec3 smoothly(sampler2D t,vec2 uv){vec2 s=uSize.zw,px=1./s,p=uv*s,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2,o=w2/w12;
    vec2 a=(c-1.)*px,b=(c+o)*px,d=(c+2.)*px;vec3 A=tm(textureLod(t,vec2(b.x,a.y),0.).rgb),B=tm(textureLod(t,vec2(a.x,b.y),0.).rgb),C=tm(textureLod(t,b,0.).rgb),D=tm(textureLod(t,vec2(d.x,b.y),0.).rgb),E=tm(textureLod(t,vec2(b.x,d.y),0.).rgb);
    vec4 r=vec4(A,1.)*(w12.x*w0.y)+vec4(B,1.)*(w0.x*w12.y)+vec4(C,1.)*(w12.x*w12.y)+vec4(D,1.)*(w3.x*w12.y)+vec4(E,1.)*(w12.x*w3.y);
    return clamp(r.rgb/r.a,vec3(0.),max(vec3(.9),max(C,max(max(A,B),max(D,E)))));} // beside a small bright lamp the curve would rise past white, and a lamp a hundred times too bright would flash in the glow
  `
  this.taa=new Pass('temporal-aa',COMMON+KEPT+`uniform sampler2D tCur,tShown,tMemo,tBy,tSpan;uniform vec4 uTune;uniform vec3 uMost;uniform vec2 uJit; // most to count when moving, calm, at rest
   vec3 ycc(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}vec3 rgb(vec3 c){float t=c.x-c.z;return vec3(t+c.y,c.x+c.z,t-c.y);}
   void main(){
    ivec2 at=ivec2(gl_FragCoord.xy),top=ivec2(uSize.xy)-1,end=ivec2(uSize.zw)-1;ivec2 low=clamp(ivec2(floor(vUv*uSize.xy)),ivec2(0),top);vec4 way=texelFetch(tBy,low,0);vec2 by=way.xy,h=vUv-by,r=vec2(0.);
    float age=texelFetch(tMemo,low,0).a;bool fresh=uTaa.y<.5||age<0.||any(lessThan(h,vec2(0.)))||any(greaterThan(h,vec2(1.)));vec3 H=vec3(0.);float n=0.,go=length(by*uSize.zw);
    if(uTaa.z>.5||go<.004){if(!fresh){vec4 k=texelFetch(tHist,at,0);vec2 o=texelFetch(tOff,at,0).xy;bool off=dot(o,o)>1e-5;H=tm(off?texelFetch(tShown,at,0).rgb:k.rgb);n=off?min(k.a,10.):k.a;}} // come to rest: back to the middle, once
    else if(uTaa.y>.5){ // the point that comes nearest; what comes into the picture joins the rows that are there
     vec2 q=h*uSize.zw;ivec2 j=clamp(ivec2(floor(q)),ivec2(0),end);r=vec2(j)+.5+texelFetch(tOff,j,0).xy-q;
     if(fresh)r-=floor(r+.5);
     else{j=clamp(j-ivec2(floor(r+.5)),ivec2(0),end);r=vec2(j)+.5+texelFetch(tOff,j,0).xy-q;vec4 k=texelFetch(tHist,j,0);H=tm(k.rgb);n=k.a;
      if(max(abs(r.x),abs(r.y))>.65){r-=floor(r+.5);vec2 z=h+r/uSize.zw;fresh=any(lessThan(z,.5/uSize.zw))||any(greaterThan(z,1.-.5/uSize.zw));H=smoothly(tShown,z);if(way.b<192.)n=min(n,3.);}}} // none is near: a new one in the rows that are there, out of the picture shown last. It counts little, for that picture is softer than the points (clouds are soft themselves); beyond its outermost points everything is new
    vec2 g=(vUv+r/uSize.zw)*uSize.xy;ivec2 p=ivec2(floor(g));float fine=uSize.z*uSize.w/(uSize.x*uSize.y);
    vec3 m=vec3(0.),m2=m,A=m,B=m,C=m;float a=0.,b=0.,e0=0.,veil=0.,lo=9.,hi=0.;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 q=p+ivec2(x,y);vec4 k=texelFetch(tCur,clamp(q,ivec2(0),top),0);vec3 s=ycc(tm(k.rgb));veil=max(veil,k.a);lo=min(lo,s.x);hi=max(hi,s.x);vec2 e=vec2(q)+.5-uJit-g;float d=dot(e,e),u=exp(-2.29*d),v=exp(-2.29*d*fine);
     m+=s;m2+=s*s;A+=s*u;a+=u;B+=s*v;b+=v;u=exp(-.7*d);C+=s*u;e0+=u;}
    A/=a;C/=e0;m/=9.;m2/=9.;o1=vec4(r,0.,0.);
    if(age>-1.5&&(way.b>=128.||mod(way.b,64.)<.3))C=A; // a part that was put there just now, or that moves: better a little soft at first than a sprinkle of dots
    if(fresh){oColor=vec4(un(rgb(C)),b);return;}
    vec4 M=textureLod(tMemo,vUv,0.);float t=max(M.a,0.)*(1.-smoothstep(.01,.10,veil)),calm=smoothstep(.3,1.,t)*(1.-smoothstep(.02,.3,go));H=ycc(H);
    if(uTaa.z>.5)n=min(n,uMost.z);
    else{ // what was seen before counts as far as it fits to what is seen around the point now
     vec3 sg=sqrt(max(m2-m*m,vec3(0.)))*mix(uTune.x,mix(uTune.y,uTune.z,calm),t)+.0015+sqrt(max(M.g,0.))*smoothstep(.65,1.,t)*3.*(floor(way.b/64.)==1.?1.-smoothstep(.1,.6,mod(way.b,64.)):1.),v=H-m,k=abs(v/sg);v/=max(1.,max(k.x,max(k.y,k.z)));H=m+v;
     // what moves, or stands before racing clouds, can be neither darker nor brighter than all that is seen now and all that it has been lately
     vec2 been=texelFetch(tSpan,low,0).xy;if(been.x>=0.&&abs(v.x)>1e-4)H=m+v*clamp((clamp(H.x,min(lo,been.x)-.004,max(hi,been.y)+.004)-m.x)/v.x,0.,1.);
     n=min(n,mix(uMost.x,uMost.y,calm))*mix(uTune.w,1.,min(1.,t*3.));}
    float full=smoothstep(0.,4.,n),w=mix(a,b,full);vec3 c=mix(mix(C,A,smoothstep(.5,3.,n)),B/max(b,1e-4),full*step(1e-3,b));
    oColor=vec4(un(rgb((H*n+c*w)/(n+w))),n+w);
   }`,{tCur:U(this.hdr.texture),tHist:U(null),tOff:U(null),tShown:U(this.steadyRT.texture),tMemo:U(null),tBy:U(null),tSpan:U(null),uSize:U(new T.Vector4()),uTaa:U(new T.Vector4()),uTune:U(new T.Vector4(1,2.5,4,.12)),uMost:U(new T.Vector3(14,26,110)),uJit:U(new T.Vector2())},{outputs:2})
  // Where the rows of two movements meet, every neighbour lies elsewhere and is asked for its place; everywhere else all lie off by the same amount.
  this.steady=new Pass('set-straight',COMMON+KEPT+`uniform sampler2D tShown,tBy;float key(float x){x=abs(x);return x<1.?1.+x*x*(-2.5+1.5*x):x<2.?2.+x*(-4.+x*(2.5-.5*x)):0.;}
   void main(){
    ivec2 at=ivec2(gl_FragCoord.xy),end=ivec2(uSize.zw)-1;vec2 o=texelFetch(tOff,at,0).xy,px=1./uSize.zw,e=vec2(0.);
    for(int i=0;i<4;i++){vec2 d=i==0?vec2(1.5,.5):i==1?vec2(-.5,1.5):i==2?vec2(-1.5,-.5):vec2(.5,-1.5);e=max(e,abs(textureLod(tOff,vUv+d*px,0.).xy-o));}
    if(max(e.x,e.y)<.03){oColor=vec4(un(dot(o,o)<1e-5?tm(texelFetch(tHist,at,0).rgb):smoothly(tHist,vUv-o*px)),1.);return;}
    vec4 s=vec4(0.),g=s;vec2 a=vec2(0.),b=a;vec3 X=vec3(0.),Y=X,v=X,lo=vec3(9.),hi=X;
    for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ivec2 q=clamp(at+ivec2(x,y),ivec2(0),end);vec2 d=vec2(q-at)+texelFetch(tOff,q,0).xy;vec4 c=vec4(tm(texelFetch(tHist,q,0).rgb),1.);float k=key(d.x)*key(d.y),w=exp(-2.5*dot(d,d));
     s+=c*k;a+=d*k;g+=c*w;b+=d*w;X+=c.rgb*(w*d.x);Y+=c.rgb*(w*d.y);v+=w*vec3(d*d,d.x*d.y);lo=min(lo,c.rgb);hi=max(hi,c.rgb);}
    // They do not lie evenly round the middle: their mean is moved there along the slope of the picture
    g.rgb/=g.a;b/=g.a;v=v/g.a-vec3(b*b-.002,b.x*b.y);X=X/g.a-g.rgb*b.x;Y=Y/g.a-g.rgb*b.y;float D=v.x*v.y-v.z*v.z;vec3 U=(X*v.y-Y*v.z)/D,V=(Y*v.x-X*v.z)/D;
    // A picture that shrinks drops a row now and then and leaves a gap. There the picture shown last knows better than a mean across it,
    // but not at the rim of a cloud, where two movements meet
    g.rgb-=U*b.x+V*b.y;if(s.a<.8&&uTaa.y>.5){vec4 way=texelFetch(tBy,ivec2(vUv*uSize.xy),0);vec2 h=vUv-way.xy;if(way.b<192.&&all(greaterThan(h,.5*px))&&all(lessThan(h,1.-.5*px)))g.rgb=smoothly(tShown,h);}
    oColor=vec4(un(clamp(mix(g.rgb,(s.rgb-U*a.x-V*a.y)/max(s.a,.05),smoothstep(.4,.8,s.a)),lo,hi)),1.);
   }`,{tHist:U(null),tOff:U(null),tShown:U(null),tBy:U(null),uSize:this.taa.u.uSize,uTaa:this.taa.u.uTaa})
  this.dofRT=target(4,4);this.lensRT=target(4,4);this.mbRT=target(4,4)
  const DOF=COMMON+DEPTH+`uniform vec4 uDof;uniform vec2 uClip,uPx,uOff;uniform sampler2D tDepth; // uOff: how far the depth picture is shifted this time
   float coc(float d){return clamp(uDof.y*(d-uDof.x)/max(d,.01),-uDof.z,uDof.z);}`
  this.dof=new Pass('lens-gather',DOF+`uniform sampler2D tC;void main(){
   float cd=linDepth(textureLod(tDepth,vUv-uOff,0.).r,uClip),cs=abs(coc(cd));vec3 c=min(textureLod(tC,vUv,0.).rgb,vec3(900.));float tot=1.,r=.55,a=ign(gl_FragCoord.xy)*6.2831853,near=0.;
   for(int i=0;i<DTAPS;i++){a+=2.39996323;r+=DSCALE/r;if(r>uDof.z)break;vec2 u=vUv+vec2(cos(a),sin(a)*1.0)*uPx*r;float dz=textureLod(tDepth,u-uOff,0.).r,sd=dz>=1.?1e5:linDepth(dz,uClip),k=coc(sd),ss=abs(k);if(sd>cd)ss=min(ss,cs*2.);float m=smoothstep(r-.8,r+.8,ss);
    vec3 s=min(textureLod(tC,u,0.).rgb,vec3(900.));c+=mix(c/tot,s,m);tot+=1.;if(k<0.)near+=m;}
   oColor=vec4(c/tot,sat(max(cs-.4,near/tot*3.)));}`,{tC:U(null),tDepth,uClip:this.aoBlur.u.uClip,uPx:U(new T.Vector2()),uOff:U(new T.Vector2()),uDof:U(new T.Vector4(50,0,14,0))},{defines:{DTAPS:tier.dof||56,DSCALE:tier.dof>70?'.62':'1.0'}})
  this.dofMix=new Pass('lens-mix',DOF+`uniform sampler2D tC,tB;void main(){vec4 b=textureLod(tB,vUv,0.);vec3 c=textureLod(tC,vUv,0.).rgb;oColor=vec4(mix(c,b.rgb,b.a),1.);}`,{tC:U(null),tB:U(this.dofRT.texture),tDepth,uClip:this.aoBlur.u.uClip,uPx:U(new T.Vector2()),uOff:this.dof.u.uOff,uDof:this.dof.u.uDof})
  this.mb=new Pass('shutter',COMMON+`uniform sampler2D tC,tBy,tBlue;uniform vec4 uMb; // share of the way between two pictures, size, longest trail
   // A trail of two or three pixels does not read as movement, only as a soft picture: the shutter shows from there on.
   void main(){vec2 v=textureLod(tBy,vUv,0.).xy*uMb.x;float l=length(v*uMb.yz),to=min(l,uMb.w)*smoothstep(2.,7.,l);if(to<.75){oColor=vec4(textureLod(tC,vUv,0.).rgb,1.);return;}v*=to/l;
   float j=texelFetch(tBlue,ivec2(gl_FragCoord.xy)&127,0).g-.5;vec3 s=vec3(0.);float w=0.;for(int i=0;i<11;i++){float t=(float(i)+.5+j*.9)/11.-.5;vec2 u=vUv+v*t;float k=1.;s+=textureLod(tC,clamp(u,0.,1.),0.).rgb*k;w+=k;}oColor=vec4(s/w,1.);}`,{tC:U(null),tBy:U(null),tBlue,uMb:U(new T.Vector4())})
  this.bl=[...Array(7)].map(()=>target(4,4));this.bu=[...Array(6)].map(()=>target(4,4));this.stA=target(4,4);this.stB=target(4,4)
  this.down=new Pass('bloom-down',COMMON+`uniform sampler2D tC;uniform vec2 uPx;uniform float uFirst;vec3 s(vec2 o){return textureLod(tC,vUv+o*uPx,0.).rgb;}vec3 k(vec3 c){return uFirst>0.?c/(1.+lum(c)*uFirst):c;}
   void main(){vec3 a=s(vec2(-2,2)),b=s(vec2(0,2)),c=s(vec2(2,2)),d=s(vec2(-2,0)),e=s(vec2(0)),f=s(vec2(2,0)),g=s(vec2(-2,-2)),h=s(vec2(0,-2)),i=s(vec2(2,-2)),j=s(vec2(-1,1)),l=s(vec2(1,1)),m=s(vec2(-1,-1)),n=s(vec2(1,-1));
    if(uFirst>0.){vec3 q=k((j+l+m+n)*.25)*.5+k((a+b+d+e)*.25)*.125+k((b+c+e+f)*.25)*.125+k((d+e+g+h)*.25)*.125+k((e+f+h+i)*.25)*.125;oColor=vec4(max(q/max(1.-lum(q)*uFirst,.02),vec3(0.)),1.);}
    else oColor=vec4(e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+l+m+n)*.125,1.);}`,{tC:U(null),uPx:U(new T.Vector2()),uFirst:U(0)})
  this.up=new Pass('bloom-up',`uniform sampler2D tC,tL;uniform vec2 uPx;uniform float uK;vec3 s(vec2 o){return textureLod(tC,vUv+o*uPx,0.).rgb;}void main(){vec3 c=s(vec2(0))*4.+(s(vec2(1,0))+s(vec2(-1,0))+s(vec2(0,1))+s(vec2(0,-1)))*2.+s(vec2(1,1))+s(vec2(-1,1))+s(vec2(1,-1))+s(vec2(-1,-1));oColor=vec4(mix(textureLod(tL,vUv,0.).rgb,c/16.,uK),1.);}`,{tC:U(null),tL:U(null),uPx:U(new T.Vector2()),uK:U(.6)})
  this.streak=new Pass('anamorphic',COMMON+`uniform sampler2D tC;uniform vec3 uS;void main(){vec3 c=vec3(0.);float w=0.;for(int i=-6;i<=6;i++){float k=exp(-float(i*i)*.06);vec3 s=textureLod(tC,vUv+vec2(float(i)*uS.x,0.),0.).rgb;if(uS.y>0.)s=max(s-uS.y,vec3(0.));c+=s*k;w+=k;}oColor=vec4(c/w,1.);}`,{tC:U(null),uS:U(new T.Vector3())})
  this.flareRT=target(1,1,{type:T.HalfFloatType,filter:T.NearestFilter})
  this.flare=new Pass('flare-visibility',COMMON+`uniform sampler2D tDepth,tCloud,tDome;uniform vec4 uAt;uniform vec3 uDir;uniform float uHas;void main(){float v=0.;for(int i=0;i<16;i++){float a=float(i)*2.4,r=sqrt(float(i)/16.)*.011;vec2 u=uAt.xy+vec2(cos(a)*uAt.w,sin(a))*r;if(all(greaterThan(u,vec2(0.)))&&all(lessThan(u,vec2(1.)))){float o=step(1.,textureLod(tDepth,u,0.).r);if(uHas>.5)o*=textureLod(tCloud,u,0.).a;v+=o;}}oColor=vec4(v/16.*uAt.z);}`,{tDepth,tCloud:this.comp.u.tCloud,tDome:U(clouds.domeRT.texture),uAt:U(new T.Vector4()),uDir:U(new T.Vector3()),uHas:this.comp.u.uHasCloud})
  // The eye gets used to shade and to glare: a slow meter over what is built, the sky hardly counts. Only where the look asks for it.
  this.eyeA=target(1,1,{type:T.HalfFloatType,filter:T.NearestFilter});this.eyeB=target(1,1,{type:T.HalfFloatType,filter:T.NearestFilter})
  this.meter=new Pass('eye',COMMON+`uniform sampler2D tC,tDepth,tOld;uniform vec4 uEye; // exposure, wanted mean, speed, most stops
   void main(){float a=0.,w=0.;for(int j=0;j<8;j++)for(int i=0;i<12;i++){vec2 u=(vec2(i,j)+.5)/vec2(12.,8.);float k=mix(1.,.3,smoothstep(.15,.7,length((u-vec2(.5,.45))*vec2(1.3,1.))));if(textureLod(tDepth,u,0.).r>=1.)k*=.1;a+=k*log2(max(lum(textureLod(tC,u,0.).rgb)*uEye.x,1e-4));w+=k;}
    a/=w;float v=clamp((uEye.y-a)*.62,-.3,uEye.w),o=texelFetch(tOld,ivec2(0),0).r;oColor=vec4(uEye.z>=1.?v:mix(o,v,uEye.z),a,0.,1.);}`,{tC:U(null),tDepth,tOld:U(null),uEye:U(new T.Vector4())})
  this.ldr=target(4,4,{type:T.UnsignedByteType})
  this.finish=new Pass('film',COMMON+LDR+`uniform sampler2D tC,tBloom,tStreak,tHal,tFlare,tDepth;uniform vec4 uLook,uLook2,uFl;uniform vec3 uBal,uLift,uGamma,uGain,uSunC;uniform vec2 uAspect;uniform float uFade,uMono,uAdapt;uniform sampler2D tEye;
   // exposure, contrast, saturation, black fade | bloom, streak, halation, vignette | sun uv, flare, aspect
   vec3 ghosts(vec2 uv){float v=texelFetch(tFlare,ivec2(0),0).r*uFl.z;if(v<=0.)return vec3(0.);vec2 s=uFl.xy-.5,p=uv-.5;p.x*=uFl.w;s.x*=uFl.w;vec3 c=vec3(0.);
    float K[6]=float[6](-.35,-.62,.38,-1.05,1.45,-1.6),R[6]=float[6](.05,.028,.018,.11,.07,.21);vec3 Q[6]=vec3[6](vec3(.9,.55,.25),vec3(.3,.8,.55),vec3(.95,.5,.2),vec3(.35,.45,.95),vec3(.8,.35,.2),vec3(.25,.35,.6));
    for(int i=0;i<6;i++){float d=length(p-s*K[i]);float r=R[i];c+=Q[i]*(1.-smoothstep(r*.82,r,d))*(.35+.65*smoothstep(r*.3,r*.95,d))*.010;}
    float d=length(p-s);c+=vec3(1.,.82,.6)*exp(-d*7.5)*.075+vec3(1.,.9,.75)*exp(-d*2.4)*.022;float a=atan(p.y-s.y,p.x-s.x);c+=vec3(1.,.86,.68)*pow(sat(.5+.5*sin(a*9.+sin(a*5.)*2.)),6.)*exp(-d*9.)*.05;return c*v*uSunC;}
   void main(){
    vec2 q=vUv-.5;float r2=dot(q*vec2(uFl.w,1.),q*vec2(uFl.w,1.));vec3 c;
    #ifdef CHROMA
    vec2 ca=q*r2*.0005;c=vec3(textureLod(tC,vUv+ca,0.).r,textureLod(tC,vUv,0.).g,textureLod(tC,vUv-ca,0.).b);
    #else
    c=textureLod(tC,vUv,0.).rgb;
    #endif
    vec3 b=textureLod(tBloom,vUv,0.).rgb;c=mix(c,b,uLook2.x);c+=textureLod(tStreak,vUv,0.).rgb*vec3(.42,.66,1.)*uLook2.y;
    vec3 h=textureLod(tHal,vUv,0.).rgb;c+=max(h-c*.55,vec3(0.))*vec3(1.,.28,.07)*uLook2.z;c+=ghosts(vUv);
    c*=uLook.x*uBal;if(uAdapt>0.)c*=exp2(texelFetch(tEye,ivec2(0),0).r*uAdapt);c*=mix(1.,pow(max(0.,1.-r2*.42),2.),uLook2.w);
    float l=grey(c);c=max(mix(vec3(l),c,uLook.z),vec3(0.));
    vec3 v=clamp(agx(c,1.+(uLook.y-1.)*1.5),0.,1.);v=pow(v,uGamma)*uGain+uLift*(1.-v)*(1.-v);
    c=agxOut(clamp(v,0.,1.2));l=mix(grey(c),dot(c,vec3(.10,.53,.37)),uMono);c=mix(c,vec3(l)*vec3(1.07,1.,.87),uMono); // plates of that time saw little red: darker skin, paler sky
    c=c*(1.-uLook.w)+uLook.w*vec3(.035,.032,.03);c*=uFade;
    oColor=vec4(toSRGB(sat(c)),1.);
   }`,{tC:U(null),tBloom:U(null),tStreak:U(this.stB.texture),tHal:U(this.bu[2].texture),tFlare:U(this.flareRT.texture),tDepth,uLook:U(new T.Vector4(1,1,1,0)),uLook2:U(new T.Vector4()),uFl:U(new T.Vector4()),uBal:U(new T.Vector3(1,1,1)),uLift:U(new T.Vector3()),uGamma:U(new T.Vector3(1,1,1)),uGain:U(new T.Vector3(1,1,1)),uSunC:U(new T.Vector3()),uAspect:U(new T.Vector2()),uFade:U(1),uMono:U(0),uAdapt:U(0),tEye:U(null)},{defines:tier.chroma?{CHROMA:''}:{}})
  this.heldRT=target(4,4,{type:T.UnsignedByteType});this.held=false;this.part=U(new T.Vector2(1,1));this.copy=new Pass('copy',COMMON+`uniform sampler2D tC;void main(){oColor=textureLod(tC,vUv,0.);}`,{tC:U(null)});
  // The memory is taken to its new size with all it knows of each point, or everything would pass for news in the next picture
  this.copy2=new Pass('copy-memory',COMMON+`uniform sampler2D tC,tD,tE;uniform float uAll;void main(){oColor=textureLod(tC,vUv,0.);o1=vec4(0.);o2=vec4(0.,1.,0.,0.);if(uAll>.5){ivec2 p=ivec2(vUv*vec2(textureSize(tD,0)));o1=texelFetch(tD,p,0);o2=texelFetch(tE,p,0);}}`,{tC:U(null),tD:U(null),tE:U(null),uAll:U(0)},{outputs:3})
  this.out=new Pass('present',COMMON+`uniform sampler2D tC,tHeld,tBlue;uniform vec4 uOut; // sharpen, grain, frame, share of the held picture
   #define AT(x,y) texelFetch(t,clamp(p+ivec2(x,y),ivec2(0),top),0).rgb
   vec3 crisp(sampler2D t,ivec2 p){ivec2 top=textureSize(t,0)-1;vec3 a=AT(0,-1),b=AT(-1,0),c=AT(0,0),d=AT(1,0),e=AT(0,1);
    // As much as fits between the darkest and the brightest neighbour, so that edges gain bite but no bright seam (after RCAS, part of FidelityFX
    // Super Resolution 1 by AMD, MIT, https://github.com/GPUOpen-Effects/FidelityFX-FSR)
    vec3 mn=min(min(a,b),min(d,e)),mx=max(max(a,b),max(d,e)),lo=min(mn,c)/max(4.*mx,vec3(1e-4)),hi=(1.-max(mx,c))/min(4.*mn-4.,vec3(-1e-4)),q=max(-lo,hi);float k=max(-.1875,min(max(q.r,max(q.g,q.b)),0.))*uOut.x;
    return sat((c+(a+b+d+e)*k)/(1.+4.*k));}
   void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec3 c=crisp(tC,p);if(uOut.w>0.)c=mix(c,crisp(tHeld,p),uOut.w);
    vec2 gp=gl_FragCoord.xy+vec2(hash11(uOut.z)*813.,hash11(uOut.z+7.)*517.);float g=(hash12(gp)+hash12(gp*.5+31.)+hash12(gp+vec2(1.,0.))*.5-1.25);float l=lum(c);c+=g*uOut.y*(.25+sqrt(l)*(1.-l)*1.6);
    c+=(texelFetch(tBlue,p&127,0).rgb-.5)/255.;oColor=vec4(c,1.);}`,{tC:U(this.ldr.texture),tHeld:U(this.heldRT.texture),tBlue,uOut:U(new T.Vector4(.6,0,0,0))})
 }
 // w, h: the picture as it is computed; W, H: the picture as it is shown. What was drawn last goes along to a new size: the smoothing from
 // picture to picture, the mirrors and a dissolve run on. Whoever jumps to another place at the same time says so with engine.cut().
 resize(w,h,W=w,H=h){
  w=max(8,w|0);h=max(8,h|0);W=max(w,W|0);H=max(h,H|0);const inner=this.w!==w||this.h!==h,outer=this.W!==W||this.H!==H;if(!inner&&!outer)return
  const carry=(a,b,x,y,copy=this.copy)=>{this[b].setSize(x,y);copy.u.tC.value=this[a].texture;copy.render(this.r,this[b]);[this[a],this[b]]=[this[b],this[a]]},px=(p,x,y)=>p.u.uPx.value.set(1/x,1/y);this.still=0
  if(outer){
   this.W=W;this.H=H;if(this.valid||this.same){carry('hA','hB',W,H,this.copy2);carry('steadyRT','steadyOld',W,H)}if(this.held)carry('heldRT','ldr',W,H)
   for(const t of [this.hA,this.hB,this.steadyRT,this.steadyOld,this.lensRT,this.mbRT,this.ldr,this.heldRT])t.setSize(W,H);this.dofRT.setSize(Math.ceil(W/2),Math.ceil(H/2))
   this.bl.forEach((t,i)=>t.setSize(max(2,W>>(i+1)),max(2,H>>(i+1))));this.bu.forEach((t,i)=>t.setSize(max(2,W>>(i+1)),max(2,H>>(i+1))));for(const t of [this.stA,this.stB])t.setSize(max(4,W>>3),max(4,H>>3))
   px(this.dof,W,H);px(this.dofMix,W,H)
  }
  if(inner){
   this.w=w;this.h=h;if(this.valid||this.same){const q=this.copy2.u;q.tD.value=this.mA.textures[1];q.tE.value=this.mA.textures[2];q.uAll.value=1;carry('mA','mB',w,h,this.copy2);q.uAll.value=0;q.tD.value=q.tE.value=null}const hw=Math.ceil(w/2),hh=Math.ceil(h/2),vs=this.tier.volScale||2,vw=Math.ceil(w/vs),vh=Math.ceil(h/vs)
   for(const t of [this.gRT,this.hdr,this.mA,this.mB])t.setSize(w,h);for(const t of [this.aoA,this.aoB,this.ssrRT])t.setSize(hw,hh);for(const t of [this.volA,this.volB])t.setSize(vw,vh)
   px(this.ao,hw,hh);px(this.aoBlur,hw,hh);px(this.volBlur,vw,vh)
  }
  this.taa.u.uSize.value.set(this.w,this.h,this.W,this.H);this.part.value.set(this.w/this.W,this.h/this.H);this.r.setRenderTarget(null)
 }
 // Keep the picture just shown, to dissolve from it into the next one.
 hold(){[this.ldr,this.heldRT]=[this.heldRT,this.ldr];this.held=true}
 release(){this.held=false}
 // still>0 means the camera has not moved: accumulate towards a super-sampled frame.
 render(scene,fx,cam,s,dt,still,screen=null,fall=null){
  const r=this.r,{w,h,W,H}=this,f=this.frame++,t=this.tier
  cam.updateMatrixWorld();const VP=this.curVP.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  // A camera at rest keeps every point exactly where it was; rounding would let the picture creep.
  if(this.valid&&!VP.equals(this.prevVP))this.reproj.value.copy(VP).invert().premultiply(this.prevVP);else this.reproj.value.identity()
  this.still=still?this.still+1:0
  const [jx,jy]=HALTON[f%128],pj=cam.projectionMatrix,e8=pj.elements[8],e9=pj.elements[9]
  pj.elements[8]+=jx*2/w;pj.elements[9]+=jy*2/h;cam.projectionMatrixInverse.copy(pj).invert()
  this.P.value.copy(pj);this.invP.value.copy(cam.projectionMatrixInverse);this.V.value.copy(cam.matrixWorldInverse);this.invVP.value.multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse);this.eye.value.setFromMatrixPosition(cam.matrixWorld);cam.userData.lines=H
  this.aoBlur.u.uClip.value.set(cam.near,cam.far);this.shared.uPrevVP.value.copy(this.valid?this.prevVP:VP);for(const m of this.movers)m.u.value=m.at===f?1:0
  for(const [g,u] of this.built)u.uBy.value=this.valid&&g.visible&&(u.uCentre.value.w!==u.uBuild.value.x||!u.uFrom.value.equals(g.matrixWorld))?1:0
  const ac=r.autoClear;r.autoClear=false
  r.setRenderTarget(this.gRT);r.setClearColor(0,0);r.clear(true,true,false);r.render(scene,cam)
  for(const [g,u] of this.built){u.uCentre.value.w=u.uBuild.value.x;u.uFrom.value.copy(g.matrixWorld)}
  const half=.5*h/Math.tan(cam.fov*Math.PI/360)
  if(t.ao){this.ao.u.uAO.value.set(s.aoRadius??2.4,s.aoPower??1.3,half*.5,f%64);this.ao.render(r,this.aoA);this.aoBlur.render(r,this.aoB)}else{r.setRenderTarget(this.aoB);r.setClearColor(0xffffff,1);r.clear(true,false,false);r.setClearColor(0,0)}
  const g=s.fog;this.fog.value.set(g.density,g.falloff,g.falloff<0?Math.max(g.base,cam.position.y-60):g.base,g.g??.72); // mist that thickens upward is a cloud on the hill: it stays above the camera, or a view from high up would show nothing else
  this.fog2.value.set(g.air,g.ambient??.30,g.sun??1,s.flash*2.2);this.fogCol.value.set(...(g.tint||[1,1,1]))
  this.vol.u.uFr.value=f%64;this.vol.render(r,this.volA);this.volBlur.render(r,this.volB)
  // Mirrors show the picture before. After a cut there is none, and what they last held belongs to another place.
  if(this.ssr){if(this.valid||this.same){this.ssr.u.tHist.value=this.hA.texture;this.ssr.u.uFr.value=f%64;this.ssr.render(r,this.ssrRT)}else{r.setRenderTarget(this.ssrRT);r.clear(true,false,false)}}
  const c=this.comp.u
  const race=t.clouds?1:this.clouds.haste(dt)>.05?2:0;if(!t.clouds)this.clouds.was.copy(this.clouds.field.uCloudOff.value)
  if(t.clouds){c.tCloud.value=this.clouds.renderView(cam,VP,this.prevRotVP||VP,this.gRT.depthTexture,f,dt,this.still>1,w,h,t.cloudScale||2);c.uCloudAt.value.set(jx/w,jy/h);c.uHasCloud.value=1}else c.uHasCloud.value=0
  c.uSunDisc.value.set(s.sun.x,s.sun.y,s.sun.z,s.disc??1);c.uSunTint.value.copy(s.sunTint);c.uMoon.value.set(s.moon.x,s.moon.y,s.moon.z,s.moonPower??0);c.uFlash.value=s.flash
  this.comp.render(r,this.hdr)
  if(fx&&fx.children.length){r.setRenderTarget(this.hdr);r.render(fx,cam)}
  pj.elements[8]=e8;pj.elements[9]=e9;cam.projectionMatrixInverse.copy(pj).invert()
  const k=this.memo.u,u=this.taa.u;k.tOld.value=this.mA.textures[0];k.tWay.value=this.mA.textures[1];k.tSpan.value=this.mA.textures[2];k.tHist.value=this.hA.textures[0];k.uKeep.value.set(s.exposure,this.valid?1:0,.34,race);if(t.clouds){k.tCloud.value=c.tCloud.value;k.tDrift.value=this.clouds.moves;k.uPace.value=this.clouds.pace}this.memo.render(r,this.mB);[this.mA,this.mB]=[this.mB,this.mA]
  u.tHist.value=this.hA.textures[0];u.tOff.value=this.hA.textures[1];u.tShown.value=this.steadyRT.texture;u.tMemo.value=this.mA.textures[0];u.tSpan.value=this.mA.textures[2];u.tBy.value=this.mA.textures[1];u.uJit.value.set(-jx,-jy);u.uTaa.value.set(s.exposure,this.valid?1:0,this.still>1?1:0,0)
  this.taa.render(r,this.hB);[this.hA,this.hB]=[this.hB,this.hA]
  let cur=this.hA.textures[0]
  if(this.still<2){const q=this.steady.u;q.tHist.value=cur;q.tOff.value=this.hA.textures[1];q.tShown.value=this.steadyRT.texture;q.tBy.value=this.mA.textures[1];this.steady.render(r,this.steadyOld);[this.steadyRT,this.steadyOld]=[this.steadyOld,this.steadyRT];cur=this.steadyRT.texture}
  if(s.dof.amount>0){this.dof.u.uOff.value.set(jx/w,jy/h);const k=s.dof.amount*H*.5,m=min(t.dofMax||26,H*.024);this.dof.u.uDof.value.set(s.dof.focus,k,m,0);this.dof.u.tC.value=cur;this.dofMix.u.tC.value=cur;this.dof.render(r,this.dofRT);this.dofMix.render(r,this.lensRT);cur=this.lensRT.texture}
  // Rain is laid over the finished picture: in the memory every streak would leave a thread behind
  if(fall?.children.some(m=>m.visible)){if(cur!==this.lensRT.texture){this.copy.u.tC.value=cur;this.copy.render(r,this.lensRT);cur=this.lensRT.texture}r.setRenderTarget(this.lensRT);r.render(fall,cam)}
  if(s.shutter>0&&this.valid&&!this.still){this.mb.u.tC.value=cur;this.mb.u.tBy.value=this.mA.textures[1];this.mb.u.uMb.value.set(min(1,s.shutter/30/max(dt,1/240)),W,H,H*.016);this.mb.render(r,this.mbRT);cur=this.mbRT.texture}
  let src=cur,sw=W,sh=H;const n=min(7,max(3,floor(Math.log2(H))-2))
  for(let i=0;i<n;i++){this.down.u.tC.value=src;this.down.u.uPx.value.set(1/sw,1/sh);this.down.u.uFirst.value=i?0:s.exposure;this.down.render(r,this.bl[i]);src=this.bl[i].texture;sw=this.bl[i].width;sh=this.bl[i].height}
  for(let i=n-2;i>=0;i--){const q=i===n-2?this.bl[n-1]:this.bu[i+1];this.up.u.tC.value=q.texture;this.up.u.tL.value=this.bl[i].texture;this.up.u.uPx.value.set(1/q.width,1/q.height);this.up.u.uK.value=s.look.spread??.62;this.up.render(r,this.bu[i])}
  if(s.look.streak>0){const k=this.streak.u;k.tC.value=this.bl[2].texture;k.uS.value.set(2.2/this.stA.width,5/s.exposure,0);this.streak.render(r,this.stA);k.tC.value=this.stA.texture;k.uS.value.set(9/this.stA.width,0,0);this.streak.render(r,this.stB)}
  const v=this.finish.u,L=s.look
  if(L.adapt>0){const k=this.meter.u;k.tC.value=this.bl[min(3,n-1)].texture;k.tOld.value=this.eyeA.texture;k.uEye.value.set(s.exposure*(L.gain??1),L.key??-3.3,!this.seen||!this.valid?1:this.still?.3:1-Math.exp(-dt*1.7),L.most??1.35);this.meter.render(r,this.eyeB);[this.eyeA,this.eyeB]=[this.eyeB,this.eyeA];v.tEye.value=this.eyeA.texture;this.seen=true}else this.seen=false
  v.uAdapt.value=L.adapt||0
  const at=AT.copy(this.eye.value).addScaledVector(s.sun,1e4).applyMatrix4(VP),front=s.sun.dot(FW.set(0,0,-1).applyQuaternion(cam.quaternion))>0&&s.sun.y>-.02
  this.flare.u.uAt.value.set(at.x*.5+.5,at.y*.5+.5,front?1:0,h/w);this.flare.render(r,this.flareRT)
  v.tC.value=cur;v.tBloom.value=this.bu[0].texture;v.uLook.value.set(s.exposure*(L.gain??1),L.contrast??1.17,L.saturation??1.13,L.fade??.0);v.uLook2.value.set(L.bloom??.05,L.streak||0,L.halation??.10,L.vignette??.25)
  v.uFl.value.set(at.x*.5+.5,at.y*.5+.5,front?(L.flare??.6):0,w/h);v.uSunC.value.copy(s.sunTint).multiplyScalar(1/max(s.exposure,1e-4)*1.2*min(1,(s.disc??1)))
  const wb=L.temperature||0,ti=L.tint||0;const wh=L.wb||[1,1,1];v.uBal.value.set((1+wb*.16)*wh[0],(1-ti*.06)*wh[1],(1-wb*.2)*wh[2]);v.uLift.value.set(...(L.lift||[0,0,0]));v.uGamma.value.set(...(L.gamma||[1,1,1]));v.uGain.value.set(...(L.colour||[1,1,1]));v.uFade.value=s.fade??1;v.uMono.value=L.mono||0
  this.finish.render(r,this.ldr)
  const o=this.out.u;o.tC.value=this.ldr.texture;o.tHeld.value=this.heldRT.texture;o.uOut.value.set(min(1,(L.sharpen??.55)+.5*(1-w/W)),L.grain??.012,f%97,this.held?s.dissolve||0:0);this.out.render(r,screen)
  r.autoClear=ac;this.prevVP.copy(VP);(this.prevRotVP||(this.prevRotVP=new T.Matrix4())).multiplyMatrices(cam.projectionMatrix,ROT.copy(cam.matrixWorldInverse).setPosition(0,0,0));this.valid=true;this.same=false
 }
}
