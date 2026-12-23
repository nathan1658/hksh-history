// Transparent things, drawn after the light pass: dust, smoke, sparks, mist, rain and lines of light.
// The colour buffer has no depth of its own, so each material compares itself with the scene depth and fades where
// it meets something solid.
import {T,U,S,rng,PI} from './util.js'
import {LIGHT} from './light.js'
import {DEPTH} from './glsl.js'
import {tone} from './kit.js'
const HEAD='precision highp float;precision highp int;precision highp sampler3D;precision highp sampler2DArray;precision highp samplerCube;\n'
export const SOFT=DEPTH+`uniform highp sampler2D tDepth;uniform vec2 uClip;uniform vec4 uFog,uFog2;
float ahead(float d,float k){float z=texelFetch(tDepth,ivec2(gl_FragCoord.xy),0).r;return z>=1.?1.:sat((linDepth(z,uClip)-d)/k);}
float hazeLeft(vec3 p){vec3 v=p-cameraPosition;float t=length(v),k=uFog.y,a=exp(-clamp((cameraPosition.y-uFog.z)*k,-8.,40.)),z=v.y*k;return exp(-(uFog.x*a*t*(abs(z)<1e-3?1.-z*.5:(1.-exp(-clamp(z,-30.,60.)))/z)+uFog2.x*t));}
`
// A transparent material that already knows the light, the haze and the scene depth. veil: it drifts through the picture, so the smoothing from picture to picture must not hold on to it.
export function fxMaterial(engine,{name='fx',vertexShader,fragmentShader,uniforms={},defines={},add=false,veil=false,side=T.DoubleSide}){
 return new T.ShaderMaterial({name,glslVersion:T.GLSL3,vertexShader:HEAD+'uniform float uTime;\n'+vertexShader,
  fragmentShader:HEAD+'uniform float uTime;layout(location=0) out highp vec4 oColor;\n'+LIGHT+SOFT+fragmentShader,
  uniforms:{...engine.shared,...engine.fxU,...uniforms},defines:{SHTAPS:4,SHSIZE:engine.tier.shadow,...defines},side,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,
  blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:add?T.OneFactor:T.OneMinusSrcAlphaFactor,blendSrcAlpha:veil?T.OneFactor:T.ZeroFactor,blendDstAlpha:T.OneFactor})
}
const lin=c=>Array.isArray(c)?c:tone(c).map(v=>(v/255)**2)
const quad=(count,seed)=>{
 const g=new T.InstancedBufferGeometry(),r=rng(seed),a=new Float32Array(count*4);for(let i=0;i<count*4;i++)a[i]=r()
 for(let i=0;i<count;i++)a[i*4+2]=(i+.5)/count
 g.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);g.setAttribute('aSeed',new T.InstancedBufferAttribute(a,4));g.instanceCount=count;return g
}
// A cloud of puffs or sparks. Motion comes from a seed and the clock, so it can be scrubbed and never piles up.
// from/to are opposite corners of the source in site metres; velocity is site metres per second.
export class Puffs{
 constructor(engine,{name='puffs',count=120,from=[-1,-1,0],to=[1,1,1],velocity=[.3,0,.6],spread=.8,gravity=0,life=7,size=[.8,3.6],colour='#b7aa95',alpha=.3,hot=null,stretch=0,soft=1.2,swirl=.5,seed=3,parent=engine.fx}={}){
  const v=S(...velocity)
  this.u={uA:U(new T.Vector3()),uB:U(new T.Vector3()),uVel:U(v),uLife:U(new T.Vector4(life,spread,gravity,1)),uSize:U(new T.Vector4(size[0],size[1],stretch,soft)),uInk:U(new T.Vector4(...lin(colour),alpha)),uHot:U(new T.Vector3(...(hot||[0,0,0]))),uSwirl:U(swirl)}
  this.place(from,to)
  const m=fxMaterial(engine,{name,add:!!hot,veil:true,uniforms:this.u,defines:hot?{HOT:''}:{},vertexShader:`
in vec4 aSeed;out vec2 q;out vec3 vP;out vec4 vK;out float vD;uniform vec3 uA,uB,uVel;uniform vec4 uLife,uSize;uniform float uSwirl;
vec3 h3(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
void main(){
 float c=uTime/uLife.x+aSeed.w,k=floor(c),f=c-k,t=f*uLife.x;vec3 h=h3(vec2(k*17.3+aSeed.x*513.,aSeed.y*91.)),h2=h3(vec2(k*7.1+aSeed.y*311.,aSeed.x*57.))-.5;
 vec3 v=uVel+h2*uLife.y,p=mix(uA,uB,h)+v*t+vec3(0.,-.5*uLife.z*t*t,0.);p.xz+=uSwirl*vec2(sin(t*.7+aSeed.x*40.),cos(t*.6+aSeed.y*40.))*f;
 float on=step(aSeed.z,uLife.w),s=mix(uSize.x,uSize.y,pow(f,.6))*mix(.7,1.3,h.y);q=position.xy;vK=vec4(smoothstep(0.,.1,f)*(1.-smoothstep(.5,1.,f))*on,aSeed.x*57.,f,aSeed.y);
 vec4 w=viewMatrix*vec4(p,1.);
 if(uSize.z>0.){vec3 d=mat3(viewMatrix)*(v+vec3(0.,-uLife.z*t,0.));vec2 a=normalize(d.xy+1e-5);w.xy+=a*position.y*(s+length(d.xy)*uSize.z)+vec2(-a.y,a.x)*position.x*s;}
 else{float r=aSeed.w*6.28+(aSeed.x-.5)*t*.35;w.xy+=mat2(cos(r),sin(r),-sin(r),cos(r))*position.xy*s;}
 vP=(inverse(viewMatrix)*w).xyz;vD=-w.z;gl_Position=on>0.?projectionMatrix*w:vec4(2.,2.,2.,1.);
}`,fragmentShader:`in vec2 q;in vec3 vP;in vec4 vK;in float vD;uniform vec4 uInk,uSize;uniform vec3 uHot;
void main(){
 float r2=dot(q,q);if(r2>1.||vD<.25)discard;
 #ifdef HOT
 float a=pow(1.-r2,3.)*vK.x*ahead(vD,.2);oColor=vec4(uHot*mix(vec3(1.),vec3(1.,.42,.12),vK.z)*a*hazeLeft(vP),0.);
 #else
 float n=fbm2(q*1.35+vK.y+vec2(0.,uTime*.05)),a=smoothstep(1.,.12,r2)*smoothstep(.24,.78,n+.28*(1.-r2));a*=vK.x*uInk.a*ahead(vD,uSize.w)*smoothstep(.3,2.2,vD);if(a<.003)discard;
 vec3 N=normalize(vec3(q,sqrt(max(.05,1.-r2)))*mat3(viewMatrix)+vec3(0.,.25,0.)),V=normalize(cameraPosition-vP);float sh=sunShadow(vP,N,uSunDir,ign(gl_FragCoord.xy))*cloudShade(vP,uSunDir);
 float m=max(0.,dot(-V,uSunDir)),ph=.55*(.5+.5*dot(N,uSunDir))+.9*pow(m,6.);vec3 c=uInk.rgb/PI*(irradiance(N)*PI*.8+uSunCol*sh*ph+lamps(vP,vec3(0.,1.,0.)));oColor=vec4(c*a*hazeLeft(vP),a*.96);
 #endif
}`})
  this.mesh=new T.Mesh(quad(count,seed),m);this.mesh.name=name;this.mesh.frustumCulled=false;parent.add(this.mesh)
 }
 place(from,to){this.u.uA.value.copy(S(...from));this.u.uB.value.copy(S(...to));return this}
 set strength(v){this.u.uLife.value.w=v;this.mesh.visible=v>.001}
 get strength(){return this.u.uLife.value.w}
}
// Rain that travels with the camera, streaked by its own speed.
export class Rain{
 constructor(engine,{count=5200,box=30,parent=engine.fx}={}){
  this.u={uRainBox:U(new T.Vector4(box,box*.7,1,0)),uSlant:U(new T.Vector3(.14,-1,.08))}
  const m=fxMaterial(engine,{name:'rain',veil:true,uniforms:this.u,vertexShader:`in vec4 aSeed;out vec2 q;out float vA,vD;out vec3 vP;uniform vec4 uRainBox;uniform vec3 uSlant;
void main(){vec3 b=uRainBox.xyx,v=uSlant*(8.6+aSeed.w*2.6),c=cameraPosition;vec3 p=mod(aSeed.xwy*b*vec3(1.,3.7,1.)+vec3(0.,aSeed.y*b.y,0.)+v*uTime-c,b)+c-b*.5;
 vec4 a=viewMatrix*vec4(p,1.);vec3 d=mat3(viewMatrix)*v;vec2 e=normalize(d.xy+1e-5);float l=.17+.12*aSeed.x;a.xy+=e*position.y*l+vec2(-e.y,e.x)*position.x*(.0022+.0009*-a.z*.35);
 q=position.xy;vD=-a.z;vA=step(aSeed.z,uRainBox.z)*smoothstep(b.x*.5,b.x*.28,length(p.xz-c.xz));vP=p;gl_Position=projectionMatrix*a;}`,
  fragmentShader:`in vec2 q;in float vA,vD;in vec3 vP;void main(){float a=(1.-q.x*q.x)*(1.-q.y*q.y)*vA*.30*ahead(vD,.1);if(a<.004||vD<.4)discard;vec3 V=normalize(cameraPosition-vP);
 vec3 c=irradiance(vec3(0.,1.,0.))*1.1+irradiance(-V)*.5+uSunCol*(.02+.06*pow(max(0.,dot(-V,uSunDir)),4.))+lamps(vP,vec3(0.,1.,0.))*.55+vec3(uFog2.w)*.6;oColor=vec4(c*a,a*.55);}`})
  this.mesh=new T.Mesh(quad(count,11),m);this.mesh.name='rain';this.mesh.frustumCulled=false;this.mesh.visible=false;parent.add(this.mesh)
 }
 set strength(v){this.u.uRainBox.value.z=v;this.mesh.visible=v>.001}
}
// Edges of a model drawn as light: the memory of a building that is no longer there.
export class GlowLines{
 constructor(engine,geometry,{colour=[1,.62,.28],angle=28,parent=engine.fx}={}){
  const e=geometry.isEdges?geometry:new T.EdgesGeometry(geometry,angle),n=e.attributes.position.count,s=new Float32Array(n),r=rng(5);for(let i=0;i<n;i+=2)s[i]=s[i+1]=r()
  e.setAttribute('aSeed',new T.BufferAttribute(s,1));e.computeBoundingBox();const b=e.boundingBox
  this.u={uGlowA:U(new T.Vector4(b.min.y,b.max.y,0,0)),uGlowC:U(new T.Vector3(...colour)),uThrough:U(.18)}
  this.mesh=new T.LineSegments(e,fxMaterial(engine,{name:'glow-lines',add:true,uniforms:this.u,vertexShader:`in float aSeed;out vec3 vP;out float vS,vD;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vS=aSeed;vec4 v=viewMatrix*w;vD=-v.z;gl_Position=projectionMatrix*v;}`,
   fragmentShader:`in vec3 vP;in float vS,vD;uniform vec4 uGlowA;uniform vec3 uGlowC;uniform float uThrough;void main(){float h=(vP.y-uGlowA.x)/max(uGlowA.y-uGlowA.x,.1),f=uGlowA.z*1.35-h-vS*.3,a=smoothstep(0.,.08,f);if(a<=0.)discard;
   float edge=exp(-f*f*90.)*3.,tw=.82+.18*sin(uTime*1.7+vS*40.);a*=mix(uThrough,1.,ahead(vD*.997,.05))*uGlowA.w*tw;oColor=vec4(uGlowC*(1.+edge)*a*hazeLeft(vP),0.);}`}))
  this.mesh.name='glow-lines';this.mesh.frustumCulled=false;this.mesh.visible=false;parent.add(this.mesh)
 }
 // reveal 0-1 draws the lines from the ground up; power is their brightness in scene light.
 set(reveal,power){this.u.uGlowA.value.z=reveal;this.u.uGlowA.value.w=power;this.mesh.visible=reveal>0&&power>0}
}
