// Live environment probe at the hospital plus a sky-visibility volume over the neighbourhood.
import {T,Pass,target,depthTexture,U,S} from './util.js'
import {COMMON,SKYMAP} from './glsl.js'
export const SKYBACK=COMMON+SKYMAP+`
uniform sampler2D tSky,tDome;uniform vec4 uNightSky; // stars, city glow, darkness, time
vec3 stars(vec3 d){vec3 c=vec3(0.);for(int k=0;k<2;k++){vec3 q=d*(110.+70.*float(k));vec3 i=floor(q);vec3 h=hash32(i.xy+i.z*37.+float(k)*17.);if(h.x>.988){vec3 o=(i+.5+(hash32(i.zx+i.y*11.)-.5)*.5)/length(q);float s=1.-smoothstep(.0,.0009,length(d-normalize(o)));c+=s*(pow(h.y,14.)*2.4+.04)*mix(vec3(1.,.8,.62),vec3(.7,.83,1.),h.z);}}return c;}
vec3 skyBase(vec3 d){
 vec3 c=textureLod(tSky,skyUv(d),0.).rgb;float h=exp(-max(d.y,0.)*5.);
 c+=(uNightSky.z*vec3(.0072,.0112,.0212)+uNightSky.y*(vec3(.0072,.0080,.0105)+vec3(.038,.0265,.0185)*h*h))*smoothstep(-.3,.0,d.y);
 return c;
}
// Smooth (B-spline) reading of the cloud dome, for tiers that show it directly.
vec4 domeRead(vec2 u,bool fine){if(!fine)return textureLod(tDome,u,0.);vec2 n=vec2(textureSize(tDome,0)),q=u*n-.5,f=fract(q);q-=f;vec2 a=f*f,b=a*f,w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*a+3.*b)/6.,w3=b/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,h0=w1/g0-.5,h1=w3/g1+1.5;
 return (textureLod(tDome,(q+vec2(h0.x,h0.y))/n,0.)*g0.x+textureLod(tDome,(q+vec2(h1.x,h0.y))/n,0.)*g1.x)*g0.y+(textureLod(tDome,(q+vec2(h0.x,h1.y))/n,0.)*g0.x+textureLod(tDome,(q+h1)/n,0.)*g1.x)*g1.y;}
vec4 domeCloud(vec3 d,bool fine){if(d.y<=.002)return vec4(0,0,0,1);vec2 u=vec2(fract(atan(d.z,d.x)/(2.*PI)+1.),sqrt(asin(d.y)/(PI*.5)));vec4 c=domeRead(u,fine);return mix(vec4(0,0,0,1),c,smoothstep(.002,.03,d.y));}
`
const FACES=[[1,0,0,0,1,0],[-1,0,0,0,1,0],[0,1,0,0,0,-1],[0,-1,0,0,0,1],[0,0,1,0,1,0],[0,0,-1,0,1,0]]
export class Probe{
 constructor(renderer,atmo,clouds,shadows,{size=512}={}){
  this.r=renderer;this.shadows=shadows;this.size=size
  this.cube=new T.WebGLCubeRenderTarget(size,{type:T.HalfFloatType,format:T.RGBAFormat,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,colorSpace:T.NoColorSpace})
  this.pos=S(-24,-14,46)
  this.cams=FACES.map(([x,y,z,a,b,c])=>{const k=new T.PerspectiveCamera(-90,1,2,15000);k.up.set(a,b,c);k.position.copy(this.pos);k.lookAt(this.pos.x+x,this.pos.y+y,this.pos.z+z);k.layers.set(1);k.userData.lines=size;k.userData.coarse=1.25;k.updateMatrixWorld();return k})
  this.night=U(new T.Vector4())
  this.back=new Pass('probe-sky',SKYBACK+`uniform mat4 uInvVP;uniform vec3 uEye,uGround;void main(){vec4 q=uInvVP*vec4(vUv*2.-1.,1.,1.);vec3 d=normalize(q.xyz/q.w-uEye);vec3 c=skyBase(d);vec4 k=domeCloud(d,false);c=c*k.a+k.rgb;
   if(d.y<0.)c=mix(c,uGround,smoothstep(0.,-.06,d.y));oColor=vec4(c,0.);}`,{tSky:U(atmo.skyRT.texture),tDome:U(clouds.domeRT.texture),uNightSky:this.night,uInvVP:U(new T.Matrix4()),uEye:U(this.pos),uGround:U(new T.Vector3(.1,.1,.1))})
  this.irrRT=target(24,24);this.irrA=target(24,24);this.irrB=target(24,24);this.k=1 // the light in use, and that of the last two rounds
  this.flow=new Pass('probe-flow','uniform sampler2D tA,tB;uniform float uK;void main(){ivec2 q=ivec2(gl_FragCoord.xy);oColor=mix(texelFetch(tA,q,0),texelFetch(tB,q,0),uK);}',{tA:U(null),tB:U(null),uK:U(1)})
  this.irr=new Pass('probe-irradiance',COMMON+`uniform samplerCube tEnv;uniform float uMip;void main(){vec3 n=octDec((vUv-1./24.)*(24./22.)),t,b;basis(n,t,b);vec3 s=vec3(0.);const int N=64;
   for(int i=0;i<N;i++){float u=(float(i)+.5)/float(N),p=float(i)*2.39996323,r=sqrt(u);vec3 d=normalize(t*r*cos(p)+b*r*sin(p)+n*sqrt(1.-u));s+=min(textureLod(tEnv,d,uMip).rgb,vec3(60.));}oColor=vec4(s/float(N),1.);}`,{tEnv:U(this.cube.texture),uMip:U(Math.max(0,Math.log2(size)-4))})
  this.face=0
  // Visibility volume
  this.N=72;this.D=24;this.half=330;this.H=190
  this.vol=new T.WebGL3DRenderTarget(this.N,this.N,this.D,{type:T.UnsignedByteType,format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false})
  this.topD=depthTexture(1024,1024)
  this.top=new T.WebGLRenderTarget(1024,1024,{depthTexture:this.topD,depthBuffer:true,format:T.RedFormat,type:T.UnsignedByteType,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  this.topCam=new T.OrthographicCamera(-this.half,this.half,this.half,-this.half,0,320);this.topCam.up.set(0,0,-1);this.topCam.position.set(0,300,0);this.topCam.lookAt(0,0,0);this.topCam.userData.lines=1024;this.topCam.updateMatrixWorld()
  this.vis=new Pass('sky-visibility',COMMON+`uniform highp sampler2D tTop;uniform vec4 uA;uniform float uY;
   float H(vec2 p){vec2 u=(p-uA.xy)/uA.z;if(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.))))return -5.;return 300.-textureLod(tTop,vec2(u.x,1.-u.y),0.).r*320.;}
   void main(){vec2 p=uA.xy+vUv*uA.z;float y=uY,h0=H(p),w=h0>y+2.5?.0:1.;float vis=0.;vec2 b=vec2(0.);const int D=14;
    for(int i=0;i<D;i++){float a=(float(i)+.5)/float(D)*6.2831853;vec2 d=vec2(cos(a),sin(a));float m=0.,s=3.2;for(int k=0;k<11;k++){float h=H(p+d*s);m=max(m,(h-y)/s);s*=1.46;}float v=1.-m/sqrt(1.+m*m);v*=v*.35+.65;vis+=v;b+=d*v;}
    vis/=float(D);b/=float(D);oColor=vec4(vis*w,(b*.9+.5)*w,w);}`,{tTop:U(this.topD),uA:U(new T.Vector4(-this.half,-this.half,this.half*2,0)),uY:U(0)})
  this.slice=0
  this.uniforms={tEnv:U(this.cube.texture),tIrr:U(this.irrRT.texture),tVis:U(this.vol.texture),uVisA:U(new T.Vector4(-this.half,-this.half,this.half*2,this.H)),uEnvA:U(new T.Vector4(this.pos.x,this.pos.y,this.pos.z,Math.log2(size)-2.5))}
 }
 renderFace(scene,i,last){
  const c=this.cams[i],r=this.r,ac=r.autoClear,t=this.cube.texture;r.autoClear=false
  t.generateMipmaps=false;this.back.u.uInvVP.value.multiplyMatrices(c.matrixWorld,c.projectionMatrixInverse)
  r.setRenderTarget(this.cube,i);r.clear(true,true,false);this.back.render(r,this.cube,i)
  t.generateMipmaps=last;if(scene)r.render(scene,c);else if(last){this.back.render(r,this.cube,i)}
  t.generateMipmaps=true;r.autoClear=ac
 }
 // Forget the light received so far.
 dark(){const r=this.r;r.setRenderTarget(this.irrRT);r.setClearColor(0,1);r.clear(true,false,false);r.setClearColor(0,0)}
 // Spread the work: a face per call while time runs, everything at once for a still. What a round has gathered comes in bit by bit during the
 // next one: at daybreak, or when the hours fly, the light on the walls would otherwise rise in steps.
 update(scene,all=false){
  if(all){for(let i=0;i<6;i++)this.renderFace(scene,i,i===5);this.irr.render(this.r,this.irrB);this.k=1}
  else{
   this.renderFace(scene,this.face,this.face===5);this.face=(this.face+1)%6
   if(!this.face){[this.irrA,this.irrB]=[this.irrB,this.irrA];this.irr.render(this.r,this.irrB);this.k=0}else if(this.k>=1)return
   this.k=Math.min(1,this.k+1/6)
  }
  const u=this.flow.u;u.tA.value=this.irrA.texture;u.tB.value=this.irrB.texture;u.uK.value=this.k;this.flow.render(this.r,this.irrRT)
 }
 updateVis(count=this.D){
  const r=this.r
  if(this.slice===0||count===this.D){this.shadows.sync();r.setRenderTarget(this.top);r.clear(true,true,false);r.render(this.shadows.scene,this.topCam)}
  for(let i=0;i<count;i++){const k=this.slice;this.vis.u.uY.value=(k+.5)/this.D*this.H;this.vis.render(r,this.vol,k);this.slice=(k+1)%this.D}
 }
}
