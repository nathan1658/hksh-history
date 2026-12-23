// Everything after the geometry: occlusion, reflections, haze with sun shafts, sky, temporal anti-aliasing,
// lens blur, shutter blur, bloom and a film finish. Buffers stay in linear scene light until the last pass.
import {T,Pass,target,depthTexture,U,max,min,floor} from './util.js'
import {COMMON,DEPTH,HG} from './glsl.js'
import {SKYBACK} from './probe.js'
import {CLOUD_SHADOW} from './clouds.js'
import {SHADOW} from './shadows.js'
import {LIGHT} from './light.js'
const HALTON=[...Array(16)].map((_,i)=>{const h=(n,b)=>{let f=1,r=0;while(n>0){f/=b;r+=f*(n%b);n=floor(n/b)}return r};return [h(i+1,2)-.5,h(i+1,3)-.5]})
const VIEW=`uniform sampler2D tDepth,tG;uniform mat4 uInvP,uV,uP;
vec3 viewPos(vec2 uv){float d=textureLod(tDepth,uv,0.).r;vec4 q=uInvP*vec4(vec3(uv,d)*2.-1.,1.);return q.xyz/q.w;}
`
const WORLD=`uniform mat4 uInvVP;uniform vec3 uEye;
vec3 worldPos(vec2 uv,float d){vec4 q=uInvVP*vec4(vec3(uv,d)*2.-1.,1.);return q.xyz/q.w;}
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
  Object.assign(this,{r,atmo,clouds,shadows,probe,blue,shared,tier});this.frame=0;this.still=0;this.valid=false
  this.invP=U(new T.Matrix4());this.P=U(new T.Matrix4());this.V=U(new T.Matrix4());this.invVP=U(new T.Matrix4());this.eye=U(new T.Vector3())
  this.prevVP=new T.Matrix4();this.prevRot=new T.Matrix4();this.curVP=new T.Matrix4();this.reproj=U(new T.Matrix4());this.jit=new T.Vector2()
  this.gRT=new T.WebGLRenderTarget(4,4,{count:2,type:T.HalfFloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthTexture:depthTexture(4,4,T.FloatType),colorSpace:T.NoColorSpace})
  this.gRT.textures[1].type=T.UnsignedByteType
  const tDepth=this.tDepth=U(this.gRT.depthTexture),tC=U(this.gRT.textures[0]),tG=U(this.gRT.textures[1]),tBlue=U(blue)
  const view={tDepth,tG,uInvP:this.invP,uV:this.V,uP:this.P},world={uInvVP:this.invVP,uEye:this.eye},near={minFilter:T.NearestFilter}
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
   vec3 irr(vec3 n){return textureLod(tIrr,octEnc(n)*(22./24.)+1./24.,0.).rgb;}
   void main(){
    float d=textureLod(tDepth,vUv,0.).r;vec3 P=worldPos(vUv,min(d,.9999999)),v=P-uEye;float T1=length(v);v/=T1;bool sky=d>=1.;if(sky)T1=6500.;T1=min(T1,9000.);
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
    if(!hit)return;float hd=textureLod(tDepth,uv,0.).r;if(hd>=1.)return;vec4 q=uReproj*vec4(vec3(uv,hd)*2.-1.,1.);vec2 h=q.xy/q.w*.5+.5;if(any(lessThan(h,vec2(0.)))||any(greaterThan(h,vec2(1.))))return;
    vec2 e=smoothstep(vec2(0.),vec2(.09),uv)*(1.-smoothstep(vec2(.91),vec2(1.),uv));float k=e.x*e.y*(1.-smoothstep(.26,.42,g.z));
    vec3 W=worldPos(vUv,d),Rw=reflect(normalize(W-uEye),Nw);vec3 s=min(textureLod(tHist,h,0.).rgb,vec3(400.));oColor=vec4((s-envSpec(W,Rw,g.z))*k,k);
   }`,{...shared,...view,...world,tC,tHist:U(null),uReproj:this.reproj,uFr:U(0),uClip:this.aoBlur.u.uClip},{defines:{SHTAPS:4,SHSIZE:shadows.size}})
  this.hdr=target(4,4)
  this.comp=new Pass('composite',SKYBACK+WORLD+`uniform sampler2D tC,tG,tDepth,tAO,tVol,tSsr,tCloud;uniform vec4 uSunDisc,uMoon;uniform vec3 uMoonCol;uniform float uHasCloud,uFlash;
   vec3 moon(vec3 d){float c=dot(d,uMoon.xyz);float r=.0062;float a=acos(min(c,1.));if(a>r*1.02||uMoon.w<=0.)return uMoonCol*uMoon.w*exp(-a*26.)*.004;vec3 t,b;basis(uMoon.xyz,t,b);vec2 p=vec2(dot(d,t),dot(d,b))/r;float m=fbm2(p*2.3+4.);return uMoonCol*uMoon.w*mix(.55,1.1,smoothstep(.35,.62,m))*(1.-smoothstep(r*.94,r*1.02,a));}
   void main(){
    float d=textureLod(tDepth,vUv,0.).r;vec4 v=textureLod(tVol,vUv,0.);vec3 c;
    if(d<1.){vec4 q=textureLod(tC,vUv,0.);float amb=textureLod(tG,vUv,0.).a,ao=textureLod(tAO,vUv,0.).r;c=q.rgb;
     #ifdef HAS_SSR
     vec4 s=textureLod(tSsr,vUv,0.);c=max(c+s.rgb*q.a,c*(1.-s.a*.9*amb));
     #endif
     c*=mix(1.,ao,amb)*mix(1.,ao*.35+.65,1.-amb);
    }else{
     vec3 dir=normalize(worldPos(vUv,1.)-uEye);c=skyBase(dir);float n=uNightSky.y;
     c+=stars(dir)*uNightSky.x*smoothstep(.02,.25,dir.y)+moon(dir);
     float a=acos(min(dot(dir,uSunDisc.xyz),1.));float mu=sqrt(max(0.,1.-sq(a/.00475)));if(a<.00475)c+=textureLod(tSky,skyUv(dir),0.).rgb*0.+uSunDisc.w*vec3(1.)*pow(vec3(max(mu,.02)),vec3(.42,.5,.62))*uSunTint;
     vec4 k=uHasCloud>.5?textureLod(tCloud,vUv,0.):domeCloud(dir,true);c=c*k.a+k.rgb*(1.+uFlash*3.);
     if(dir.y<0.)c=mix(c,textureLod(tSky,skyUv(vec3(dir.x,.01,dir.z)),0.).rgb,smoothstep(0.,-.02,dir.y));
    }
    oColor=vec4(c*v.a+v.rgb,1.);
   }`.replace('void main()','uniform vec3 uSunTint;\n   void main()'),{...world,tSky:U(atmo.skyRT.texture),tDome:U(clouds.domeRT.texture),uNightSky:probe.night,tC,tG,tDepth,tAO:U(this.aoB.texture),tVol:U(this.volB.texture),tSsr:U(this.ssrRT.texture),tCloud:U(null),uSunDisc:U(new T.Vector4(0,1,0,0)),uSunTint:U(new T.Vector3(1,1,1)),uMoon:U(new T.Vector4(0,1,0,0)),uMoonCol:U(new T.Vector3(1,1,1)),uHasCloud:U(0),uFlash:U(0)},{defines:tier.ssr?{HAS_SSR:''}:{}})
  this.hA=target(4,4);this.hB=target(4,4)
  this.taa=new Pass('temporal-aa',COMMON+`uniform sampler2D tCur,tHist,tDepth;uniform mat4 uReproj;uniform vec4 uTaa;uniform vec2 uPx,uJit; // blend, valid, clip width, exposure
   vec3 ycc(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}vec3 rgb(vec3 c){float t=c.x-c.z;return vec3(t+c.y,c.x+c.z,t-c.y);}
   vec3 tm(vec3 c){c*=uTaa.w;return c/(1.+max(c.r,max(c.g,c.b)));}vec3 un(vec3 c){c=max(c,vec3(0.));return c/max(1.-max(c.r,max(c.g,c.b)),1e-4)/uTaa.w;}
   vec3 hist(vec2 uv){vec2 s=1./uPx,p=uv*s,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2,o=w2/w12;
    vec2 a=(c-1.)*uPx,b=(c+o)*uPx,d=(c+2.)*uPx;vec4 r=vec4(tm(textureLod(tHist,vec2(b.x,a.y),0.).rgb),1.)*(w12.x*w0.y)+vec4(tm(textureLod(tHist,vec2(a.x,b.y),0.).rgb),1.)*(w0.x*w12.y)+vec4(tm(textureLod(tHist,b,0.).rgb),1.)*(w12.x*w12.y)+vec4(tm(textureLod(tHist,vec2(d.x,b.y),0.).rgb),1.)*(w3.x*w12.y)+vec4(tm(textureLod(tHist,vec2(b.x,d.y),0.).rgb),1.)*(w12.x*w3.y);return max(r.rgb/r.a,vec3(0.));}
   void main(){
    vec3 m=vec3(0.),m2=vec3(0.),cc=vec3(0.),lo=vec3(1e3),hi=vec3(-1e3);float w=0.,best=2.;vec2 bo=vec2(0.);
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y);vec3 s=ycc(tm(textureLod(tCur,vUv+o*uPx,0.).rgb));m+=s;m2+=s*s;lo=min(lo,s);hi=max(hi,s);vec2 e=o-uJit;float k=exp(-2.29*dot(e,e));cc+=s*k;w+=k;float d=textureLod(tDepth,vUv+o*uPx,0.).r;if(d<best){best=d;bo=o*uPx;}}
    cc/=w;m/=9.;m2/=9.;vec4 q=uReproj*vec4(vec3(vUv,uTaa.z>9.?textureLod(tDepth,vUv,0.).r:best)*2.-1.,1.);vec2 h=q.xy/q.w*.5+.5;
    if(uTaa.y<.5||any(lessThan(h,vec2(0.)))||any(greaterThan(h,vec2(1.)))){oColor=vec4(un(rgb(cc)),1.);return;}
    vec3 H=ycc(hist(h));
    if(uTaa.z<9.){vec3 sg=sqrt(max(m2-m*m,vec3(0.)))*uTaa.z+.0015,c=clamp(m,lo,hi),e=max(sg,vec3(1e-4)),v=H-m;vec3 a=abs(v/e);float k=max(a.x,max(a.y,a.z));if(k>1.)H=m+v/k;}
    vec2 vel=(vUv-h)/uPx;float bl=uTaa.x;if(uTaa.z<9.)bl=mix(bl,max(bl,.14),sat(length(vel)*.05));
    oColor=vec4(un(rgb(mix(H,cc,bl))),1.);
   }`,{tCur:U(this.hdr.texture),tHist:U(null),tDepth,uReproj:this.reproj,uTaa:U(new T.Vector4()),uPx:U(new T.Vector2()),uJit:U(new T.Vector2())})
  this.dofRT=target(4,4);this.lensRT=target(4,4);this.mbRT=target(4,4)
  const DOF=COMMON+DEPTH+`uniform vec4 uDof;uniform vec2 uClip,uPx;uniform sampler2D tDepth;
   float coc(float d){return clamp(uDof.y*(d-uDof.x)/max(d,.01),-uDof.z,uDof.z);}float cocAt(vec2 u){float d=textureLod(tDepth,u,0.).r;return coc(d>=1.?1e5:linDepth(d,uClip));}`
  this.dof=new Pass('lens-gather',DOF+`uniform sampler2D tC;void main(){
   float cd=linDepth(textureLod(tDepth,vUv,0.).r,uClip),cs=abs(coc(cd));vec3 c=min(textureLod(tC,vUv,0.).rgb,vec3(900.));float tot=1.,r=.55,a=ign(gl_FragCoord.xy)*6.2831853,near=0.;
   for(int i=0;i<DTAPS;i++){a+=2.39996323;r+=DSCALE/r;if(r>uDof.z)break;vec2 u=vUv+vec2(cos(a),sin(a)*1.0)*uPx*r;float dz=textureLod(tDepth,u,0.).r,sd=dz>=1.?1e5:linDepth(dz,uClip),k=coc(sd),ss=abs(k);if(sd>cd)ss=min(ss,cs*2.);float m=smoothstep(r-.8,r+.8,ss);
    vec3 s=min(textureLod(tC,u,0.).rgb,vec3(900.));c+=mix(c/tot,s,m);tot+=1.;if(k<0.)near+=m;}
   oColor=vec4(c/tot,sat(max(cs-.4,near/tot*3.)));}`,{tC:U(null),tDepth,uClip:this.aoBlur.u.uClip,uPx:U(new T.Vector2()),uDof:U(new T.Vector4(50,0,14,0))},{defines:{DTAPS:tier.dof||56,DSCALE:tier.dof>70?'.62':'1.0'}})
  this.dofMix=new Pass('lens-mix',DOF+`uniform sampler2D tC,tB;void main(){vec4 b=textureLod(tB,vUv,0.);vec3 c=textureLod(tC,vUv,0.).rgb;oColor=vec4(mix(c,b.rgb,b.a),1.);}`,{tC:U(null),tB:U(this.dofRT.texture),tDepth,uClip:this.aoBlur.u.uClip,uPx:U(new T.Vector2()),uDof:this.dof.u.uDof})
  this.mb=new Pass('shutter',COMMON+`uniform sampler2D tC,tDepth,tBlue;uniform mat4 uReproj;uniform vec4 uMb;void main(){float d=textureLod(tDepth,vUv,0.).r;vec4 q=uReproj*vec4(vec3(vUv,d)*2.-1.,1.);vec2 v=(vUv-(q.xy/q.w*.5+.5))*uMb.x;float l=length(v*uMb.yz);if(l<.75){oColor=vec4(textureLod(tC,vUv,0.).rgb,1.);return;}v*=min(1.,uMb.w/l);
   float j=texelFetch(tBlue,ivec2(gl_FragCoord.xy)&127,0).g-.5;vec3 s=vec3(0.);float w=0.;for(int i=0;i<11;i++){float t=(float(i)+.5+j*.9)/11.-.5;vec2 u=vUv+v*t;float k=1.;s+=textureLod(tC,clamp(u,0.,1.),0.).rgb*k;w+=k;}oColor=vec4(s/w,1.);}`,{tC:U(null),tDepth,tBlue,uReproj:this.reproj,uMb:U(new T.Vector4())})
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
  this.meter=new Pass('eye',COMMON+`uniform sampler2D tC,tDepth,tOld;uniform vec4 uEye; // exposure, wanted mean, speed
   void main(){float a=0.,w=0.;for(int j=0;j<8;j++)for(int i=0;i<12;i++){vec2 u=(vec2(i,j)+.5)/vec2(12.,8.);float k=mix(1.,.3,smoothstep(.15,.7,length((u-vec2(.5,.45))*vec2(1.3,1.))));if(textureLod(tDepth,u,0.).r>=1.)k*=.1;a+=k*log2(max(lum(textureLod(tC,u,0.).rgb)*uEye.x,1e-4));w+=k;}
    a/=w;float v=clamp((uEye.y-a)*.62,-.9,1.35),o=texelFetch(tOld,ivec2(0),0).r;oColor=vec4(uEye.z>=1.?v:mix(o,v,uEye.z),a,0.,1.);}`,{tC:U(null),tDepth,tOld:U(null),uEye:U(new T.Vector4())})
  this.ldr=target(4,4,{type:T.UnsignedByteType})
  this.finish=new Pass('film',COMMON+LDR+`uniform sampler2D tC,tBloom,tStreak,tHal,tFlare,tDepth;uniform vec4 uLook,uLook2,uFl;uniform vec3 uBal,uLift,uGamma,uGain,uSunC;uniform vec2 uAspect;uniform float uFade,uMono,uAdapt;uniform sampler2D tEye;
   // exposure, contrast, saturation, black fade | bloom, streak, halation, vignette | sun uv, flare, aspect
   vec3 ghosts(vec2 uv){float v=texelFetch(tFlare,ivec2(0),0).r*uFl.z;if(v<=0.)return vec3(0.);vec2 s=uFl.xy-.5,p=uv-.5;p.x*=uFl.w;s.x*=uFl.w;vec3 c=vec3(0.);
    float K[6]=float[6](-.35,-.62,.38,-1.05,1.45,-1.6),R[6]=float[6](.05,.028,.018,.11,.07,.21);vec3 Q[6]=vec3[6](vec3(.9,.55,.25),vec3(.3,.8,.55),vec3(.95,.5,.2),vec3(.35,.45,.95),vec3(.8,.35,.2),vec3(.25,.35,.6));
    for(int i=0;i<6;i++){float d=length(p-s*K[i]);float r=R[i];c+=Q[i]*(1.-smoothstep(r*.82,r,d))*(.35+.65*smoothstep(r*.3,r*.95,d))*.010;}
    float d=length(p-s);c+=vec3(1.,.82,.6)*exp(-d*7.5)*.075+vec3(1.,.9,.75)*exp(-d*2.4)*.022;float a=atan(p.y-s.y,p.x-s.x);c+=vec3(1.,.86,.68)*pow(.5+.5*sin(a*9.+sin(a*5.)*2.),6.)*exp(-d*9.)*.05;return c*v*uSunC;}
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
  this.heldRT=target(4,4,{type:T.UnsignedByteType});this.held=false;this.copy=new Pass('copy',COMMON+`uniform sampler2D tC;void main(){oColor=textureLod(tC,vUv,0.);}`,{tC:U(null)})
  this.out=new Pass('present',COMMON+`uniform sampler2D tC,tHeld,tBlue;uniform vec2 uPx;uniform vec4 uOut; // sharpen, grain, frame, share of the held picture
   void main(){vec3 a=textureLod(tC,vUv+vec2(0,-uPx.y),0.).rgb,b=textureLod(tC,vUv+vec2(-uPx.x,0),0.).rgb,c=textureLod(tC,vUv,0.).rgb,d=textureLod(tC,vUv+vec2(uPx.x,0),0.).rgb,e=textureLod(tC,vUv+vec2(0,uPx.y),0.).rgb;
    float mn=min(a.g,min(b.g,min(c.g,min(d.g,e.g)))),mx=max(a.g,max(b.g,max(c.g,max(d.g,e.g))));float k=sqrt(sat(min(mn,1.-mx)/max(mx,1e-3)))*-mix(.0,.2,uOut.x);c=sat((c+(a+b+d+e)*k)/(1.+4.*k));if(uOut.w>0.)c=mix(c,textureLod(tHeld,vUv,0.).rgb,uOut.w);
    vec2 gp=gl_FragCoord.xy+vec2(hash11(uOut.z)*813.,hash11(uOut.z+7.)*517.);float g=(hash12(gp)+hash12(gp*.5+31.)+hash12(gp+vec2(1.,0.))*.5-1.25);float l=lum(c);c+=g*uOut.y*(.25+sqrt(l)*(1.-l)*1.6);
    c+=(texelFetch(tBlue,ivec2(gl_FragCoord.xy)&127,0).rgb-.5)/255.;oColor=vec4(c,1.);}`,{tC:U(this.ldr.texture),tHeld:U(this.heldRT.texture),tBlue,uPx:U(new T.Vector2()),uOut:U(new T.Vector4(.6,0,0,0))})
 }
 // What was drawn last goes along to the new size: the smoothing from picture to picture, the mirrors and a dissolve run on. Whoever
 // jumps to another place at the same time says so with engine.cut().
 resize(w,h){
  w=max(8,w|0);h=max(8,h|0);if(this.w===w&&this.h===h)return;this.w=w;this.h=h;this.still=0
  const carry=(a,b)=>{this[b].setSize(w,h);this.copy.u.tC.value=this[a].texture;this.copy.render(this.r,this[b]);[this[a],this[b]]=[this[b],this[a]]}
  if(this.valid||this.same)carry('hA','hB');if(this.held)carry('heldRT','ldr')
  const hw=Math.ceil(w/2),hh=Math.ceil(h/2),vs=this.tier.volScale||2,vw=Math.ceil(w/vs),vh=Math.ceil(h/vs)
  this.gRT.setSize(w,h);this.hdr.setSize(w,h)
  for(const t of [this.hA,this.hB,this.lensRT,this.mbRT,this.ldr,this.heldRT])t.setSize(w,h)
  for(const t of [this.aoA,this.aoB,this.ssrRT,this.dofRT])t.setSize(hw,hh)
  for(const t of [this.volA,this.volB])t.setSize(vw,vh)
  this.bl.forEach((t,i)=>t.setSize(max(2,w>>(i+1)),max(2,h>>(i+1))));this.bu.forEach((t,i)=>t.setSize(max(2,w>>(i+1)),max(2,h>>(i+1))))
  for(const t of [this.stA,this.stB])t.setSize(max(4,w>>3),max(4,h>>3))
  const cs=this.tier.cloudScale||2;if(this.tier.clouds)this.clouds.resize(Math.ceil(w/cs),Math.ceil(h/cs),this.copy);this.r.setRenderTarget(null)
  const px=(p,W,H)=>p.u.uPx.value.set(1/W,1/H);px(this.ao,hw,hh);px(this.aoBlur,hw,hh);px(this.volBlur,vw,vh);px(this.taa,w,h);px(this.dof,w,h);px(this.dofMix,w,h);px(this.out,w,h)
 }
 // Keep the picture just shown, to dissolve from it into the next one.
 hold(){[this.ldr,this.heldRT]=[this.heldRT,this.ldr];this.held=true}
 release(){this.held=false}
 // still>0 means the camera has not moved: accumulate towards a super-sampled frame.
 render(scene,fx,cam,s,dt,still,screen=null){
  const r=this.r,{w,h}=this,f=this.frame++,t=this.tier
  cam.updateMatrixWorld();const VP=this.curVP.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  this.reproj.value.copy(VP).invert();this.reproj.value.premultiply(this.valid?this.prevVP:VP)
  this.still=still?this.still+1:0
  const [jx,jy]=HALTON[f%16],pj=cam.projectionMatrix,e8=pj.elements[8],e9=pj.elements[9]
  pj.elements[8]+=jx*2/w;pj.elements[9]+=jy*2/h;cam.projectionMatrixInverse.copy(pj).invert()
  this.P.value.copy(pj);this.invP.value.copy(cam.projectionMatrixInverse);this.V.value.copy(cam.matrixWorldInverse);this.invVP.value.multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse);this.eye.value.setFromMatrixPosition(cam.matrixWorld);cam.userData.lines=h
  this.aoBlur.u.uClip.value.set(cam.near,cam.far)
  const ac=r.autoClear;r.autoClear=false
  r.setRenderTarget(this.gRT);r.setClearColor(0,0);r.clear(true,true,false);r.render(scene,cam)
  const half=.5*h/Math.tan(cam.fov*Math.PI/360)
  if(t.ao){this.ao.u.uAO.value.set(s.aoRadius??2.4,s.aoPower??1.3,half*.5,f%64);this.ao.render(r,this.aoA);this.aoBlur.render(r,this.aoB)}else{r.setRenderTarget(this.aoB);r.setClearColor(0xffffff,1);r.clear(true,false,false);r.setClearColor(0,0)}
  const g=s.fog;this.fog.value.set(g.density,g.falloff,g.base,g.g??.72);this.fog2.value.set(g.air,g.ambient??.30,g.sun??1,s.flash*2.2);this.fogCol.value.set(...(g.tint||[1,1,1]))
  this.vol.u.uFr.value=f%64;this.vol.render(r,this.volA);this.volBlur.render(r,this.volB)
  // Mirrors show the picture before. After a cut there is none, and what they last held belongs to another place.
  if(this.ssr){if(this.valid||this.same){this.ssr.u.tHist.value=this.hA.texture;this.ssr.u.uFr.value=f%64;this.ssr.render(r,this.ssrRT)}else{r.setRenderTarget(this.ssrRT);r.clear(true,false,false)}}
  const c=this.comp.u
  // Clouds are averaged over a tenth of a second. With few pictures a second that is fewer of them, or a fast cloud would drag its outline behind it.
  if(t.clouds){const rot=this.prevRotVP||(this.prevRotVP=new T.Matrix4());c.tCloud.value=this.clouds.renderView(cam,this.invVP.value,this.valid?rot:VP,this.gRT.depthTexture,f,this.still?1/min(this.still+1,40):min(.35,max(.16,1-Math.exp(-dt*10.5))));c.uHasCloud.value=1}else c.uHasCloud.value=0
  c.uSunDisc.value.set(s.sun.x,s.sun.y,s.sun.z,s.disc??1);c.uSunTint.value.copy(s.sunTint);c.uMoon.value.set(s.moon.x,s.moon.y,s.moon.z,s.moonPower??0);c.uFlash.value=s.flash
  this.comp.render(r,this.hdr)
  if(fx&&fx.children.length){r.setRenderTarget(this.hdr);r.render(fx,cam)}
  pj.elements[8]=e8;pj.elements[9]=e9;cam.projectionMatrixInverse.copy(pj).invert()
  const u=this.taa.u;u.tHist.value=this.hA.texture;u.uJit.value.set(-jx,-jy);u.uTaa.value.set(this.still?1/min(this.still+1,80):.085,this.valid?1:0,this.still>1?10:1.15,s.exposure)
  this.taa.render(r,this.hB);[this.hA,this.hB]=[this.hB,this.hA]
  let cur=this.hA.texture
  if(s.dof.amount>0){const k=s.dof.amount*h*.5,m=min(t.dofMax||26,h*.024);this.dof.u.uDof.value.set(s.dof.focus,k,m,0);this.dof.u.tC.value=cur;this.dofMix.u.tC.value=cur;this.dof.render(r,this.dofRT);this.dofMix.render(r,this.lensRT);cur=this.lensRT.texture}
  if(s.shutter>0&&this.valid&&!this.still){this.mb.u.tC.value=cur;this.mb.u.uMb.value.set(min(1.6,s.shutter/24/max(dt,1/240)),w,h,h*.035);this.mb.render(r,this.mbRT);cur=this.mbRT.texture}
  let src=cur,sw=w,sh=h;const n=min(7,max(3,floor(Math.log2(h))-2))
  for(let i=0;i<n;i++){this.down.u.tC.value=src;this.down.u.uPx.value.set(1/sw,1/sh);this.down.u.uFirst.value=i?0:s.exposure;this.down.render(r,this.bl[i]);src=this.bl[i].texture;sw=this.bl[i].width;sh=this.bl[i].height}
  for(let i=n-2;i>=0;i--){const q=i===n-2?this.bl[n-1]:this.bu[i+1];this.up.u.tC.value=q.texture;this.up.u.tL.value=this.bl[i].texture;this.up.u.uPx.value.set(1/q.width,1/q.height);this.up.u.uK.value=s.look.spread??.62;this.up.render(r,this.bu[i])}
  if(s.look.streak>0){const k=this.streak.u;k.tC.value=this.bl[2].texture;k.uS.value.set(2.2/this.stA.width,5/s.exposure,0);this.streak.render(r,this.stA);k.tC.value=this.stA.texture;k.uS.value.set(9/this.stA.width,0,0);this.streak.render(r,this.stB)}
  const v=this.finish.u,L=s.look
  if(L.adapt>0){const k=this.meter.u;k.tC.value=this.bl[min(3,n-1)].texture;k.tOld.value=this.eyeA.texture;k.uEye.value.set(s.exposure*(L.gain??1),L.key??-3.3,!this.seen||!this.valid?1:this.still?.3:1-Math.exp(-dt*1.7),0);this.meter.render(r,this.eyeB);[this.eyeA,this.eyeB]=[this.eyeB,this.eyeA];v.tEye.value=this.eyeA.texture;this.seen=true}else this.seen=false
  v.uAdapt.value=L.adapt||0
  const at=AT.copy(this.eye.value).addScaledVector(s.sun,1e4).applyMatrix4(VP),front=s.sun.dot(FW.set(0,0,-1).applyQuaternion(cam.quaternion))>0&&s.sun.y>-.02
  this.flare.u.uAt.value.set(at.x*.5+.5,at.y*.5+.5,front?1:0,h/w);this.flare.render(r,this.flareRT)
  v.tC.value=cur;v.tBloom.value=this.bu[0].texture;v.uLook.value.set(s.exposure*(L.gain??1),L.contrast??1.17,L.saturation??1.13,L.fade??.0);v.uLook2.value.set(L.bloom??.05,L.streak||0,L.halation??.10,L.vignette??.25)
  v.uFl.value.set(at.x*.5+.5,at.y*.5+.5,front?(L.flare??.6):0,w/h);v.uSunC.value.copy(s.sunTint).multiplyScalar(1/max(s.exposure,1e-4)*1.2*min(1,(s.disc??1)))
  const wb=L.temperature||0,ti=L.tint||0;const wh=L.wb||[1,1,1];v.uBal.value.set((1+wb*.16)*wh[0],(1-ti*.06)*wh[1],(1-wb*.2)*wh[2]);v.uLift.value.set(...(L.lift||[0,0,0]));v.uGamma.value.set(...(L.gamma||[1,1,1]));v.uGain.value.set(...(L.colour||[1,1,1]));v.uFade.value=s.fade??1;v.uMono.value=L.mono||0
  this.finish.render(r,this.ldr)
  const o=this.out.u;o.tC.value=this.ldr.texture;o.tHeld.value=this.heldRT.texture;o.uOut.value.set(L.sharpen??.55,L.grain??.012,f%97,this.held?s.dissolve||0:0);this.out.render(r,screen)
  r.autoClear=ac;this.prevVP.copy(VP);(this.prevRotVP||(this.prevRotVP=new T.Matrix4())).multiplyMatrices(cam.projectionMatrix,ROT.copy(cam.matrixWorldInverse).setPosition(0,0,0));this.valid=true;this.same=false
 }
}
