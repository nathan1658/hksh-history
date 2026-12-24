// One lighting model for every surface: sun with contact-hardening shadows, a live environment probe for
// sky and bounce light, a coarse sky-visibility volume for street canyons, and a baked map of street lamps.
import {COMMON,SKYMAP} from './glsl.js'
import {CLOUD_SHADOW} from './clouds.js'
import {SHADOW} from './shadows.js'
export const LIGHT=COMMON+SKYMAP+CLOUD_SHADOW+SHADOW+`
uniform float uBias; // how much finer than its own pixels the picture is meant to become, in steps of two
// The width of one pixel for lines and patterns drawn by a formula
float pxOf(float x){return fwidth(x)*exp2(uBias);}vec2 pxOf(vec2 x){return fwidth(x)*exp2(uBias);}vec3 pxOf(vec3 x){return fwidth(x)*exp2(uBias);}
uniform vec3 uSunDir,uSunCol;uniform sampler2D tIrr,tBlue,tLamp;uniform samplerCube tEnv;uniform highp sampler3D tVis;
uniform vec4 uVisA,uLampA,uScene,uEnvA; // volume origin xz,size,height | lamp origin xz,size,strength | wetness,night,time,frame | probe position, max mip
vec3 irradiance(vec3 n){return textureLod(tIrr,octEnc(n)*(22./24.)+1./24.,0.).rgb;}
vec4 skyVis(vec3 P,vec3 N){
 vec3 q=P+N*4.6;vec3 u=vec3((q.xz-uVisA.xy)/uVisA.z,q.y/uVisA.w);vec2 e=abs(u.xy-.5);float k=1.-smoothstep(.40,.49,max(e.x,e.y));
 if(k<=0.||u.z>1.)return vec4(0,0,0,1);
 vec4 v=textureLod(tVis,vec3(u.xy,max(u.z,.02)),0.);v.rgb/=max(v.a,.03);vec2 b=v.gb*2.-1.;
 return vec4(b.x*k,0.,b.y*k,mix(1.,v.r,k));
}
vec3 envSpec(vec3 P,vec3 R,float rough){
 if(uEnvA.w<0.)return irradiance(R);
 // Correct the probe for parallax against a sphere the size of the valley floor.
 vec3 o=P-uEnvA.xyz;float b=dot(o,R),c=dot(o,o)-520.*520.;vec3 d=c<0.?normalize(o+R*(-b+sqrt(b*b-c))):R;
 return textureLod(tEnv,mix(R,d,.85),sqrt(rough)*uEnvA.w).rgb;
}
vec3 envBRDF(vec3 F0,float r,float nv){vec4 q=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y;vec2 k=vec2(-1.04,1.04)*a+q.zw;return F0*k.x+k.y;}
float ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(PI*d*d);}
float smithV(float nv,float nl,float a){float k=a*.5;return .25/((nv*(1.-k)+k)*(nl*(1.-k)+k));}
struct Mat{vec3 alb;float rough;float metal;float ao;float f0;float trans;float sun;};
// Street lamps come from a map seen from above. Its left half holds their light and mean height (in 32 m), its right half the mean square of the height.
// Above them the light falls away; below, overlapping lanterns even it out, and a post right under one is not burnt out.
// A roof over a lit verandah looks away from its lamps. How many of all the lamps here may hang higher than it follows from mean and spread (never too few).
vec3 lamps(vec3 P,vec3 N){vec2 u=(P.xz+N.xz*1.2-uLampA.xy)/uLampA.z;if(uLampA.w<=0.||any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.))))return vec3(0.);
 u.x=clamp(u.x,.002,.998)*.5;vec4 t=textureLod(tLamp,u,0.);float l=lum(t.rgb),up=max(0.,N.y);if(l<1e-5)return vec3(0.);
 float m=t.a/l,over=max(0.,P.y/32.-m),v=max(textureLod(tLamp,u+vec2(.5,0.),0.).r/l-m*m,1.5e-4),higher=sat(v/(v+over*over)*1.1-.1);
 return t.rgb*uLampA.w*exp(-over*7.1)*mix(1.,higher,up)*(.42+.58*up)/(1.+l*uLampA.w*mix(.7,.28,up));}
vec3 shade(vec3 P,vec3 N,vec3 Ng,vec3 V,Mat m,out float amb,out float rw){
 float nv=clamp(dot(N,V),.02,1.);vec3 F0=mix(vec3(m.f0),m.alb,m.metal),dif=m.alb*(1.-m.metal);vec3 L=uSunDir;float nl=dot(N,L),ngl=dot(Ng,L);
 float rnd=fract(texelFetch(tBlue,ivec2(gl_FragCoord.xy)&127,0).r+uScene.w*.61803399);
 float sh=0.;if(m.sun>0.&&((nl>0.&&ngl>-.05)||m.trans>0.))sh=m.sun*sunShadow(P,Ng*(ngl<0.?-1.:1.),L,rnd)*cloudShade(P,L);
 vec3 E=uSunCol*sh,c=vec3(0.);float a=max(m.rough*m.rough,.0018);
 if(nl>0.&&sh>0.){vec3 H=normalize(L+V);float nh=sat(dot(N,H)),lh=sat(dot(L,H));vec3 F=F0+(1.-F0)*pow(1.-lh,5.);
  c+=(dif/PI*(1.-F)+F*min(ggx(nh,a)*smithV(nv,nl,a),420.))*E*nl;}
 if(m.trans>0.)c+=dif/PI*E*m.trans*(sat(-nl)*.85+.22+pow(sat(dot(-V,L)),5.)*1.25);
 vec4 sv=skyVis(P,Ng);vec3 bent=normalize(N+vec3(sv.x,.0,sv.z)*.8*(1.-sv.w));
 vec3 sky=irradiance(bent);sky=mix(vec3(lum(sky)),sky,.72);vec3 bounce=(uSunCol*max(uSunDir.y,.0)*.055+irradiance(vec3(0,1,0))*.16)*vec3(1.,.93,.84);
 vec3 ad=dif*(sky*sv.w+bounce*(1.-sv.w))*m.ao+dif*lamps(P,N)/PI*m.ao;
 vec3 R=reflect(-V,N);float so=sat(pow(nv+m.ao*sv.w,exp2(-16.*m.rough-1.))-1.+m.ao*sv.w);so=mix(so,1.,.25*(1.-m.rough));
 vec3 eb=envBRDF(F0,m.rough,nv)*so;rw=lum(eb);vec3 as=envSpec(P,R,m.rough)*eb;
 vec3 t=c+ad+as;amb=lum(ad+as)/max(lum(t),1e-5);return t;
}
`
export const GBUF=`
layout(location=0) out highp vec4 oColor;layout(location=1) out highp vec4 oGbuf;layout(location=2) out highp vec4 oMove;
// Colour alpha keeps the mirror weight, so screen-space reflections can replace the probe where they hit.
void emitPixel(vec3 c,vec3 N,float rough,float amb,float rw){oColor=vec4(clamp(c,vec3(0.),vec3(6e4)),rw);oGbuf=vec4(octEnc(N),rough,amb);oMove=vec4(0.);}
`
