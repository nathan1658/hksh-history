// Live environment probe at the hospital plus a sky-visibility volume over the neighbourhood.
import {T,Pass,target,depthTexture,U,S} from './util.js'
import {COMMON,SKYMAP} from './glsl.js'
export const SKYBACK=COMMON+SKYMAP+`
uniform sampler2D tSky,tDome;uniform vec4 uNightSky; // stars, city glow, moon, time
vec3 stars(vec3 d){vec3 c=vec3(0.);for(int k=0;k<2;k++){vec3 q=d*(110.+70.*float(k));vec3 i=floor(q);vec3 h=hash32(i.xy+i.z*37.+float(k)*17.);if(h.x>.988){vec3 o=(i+.5+(hash32(i.zx+i.y*11.)-.5)*.5)/length(q);float s=1.-smoothstep(.0,.0026,length(d-normalize(o)));c+=s*pow(h.y,5.)*mix(vec3(1.,.8,.62),vec3(.7,.83,1.),h.z);}}return c;}
vec3 skyBase(vec3 d){
 vec3 c=textureLod(tSky,skyUv(d),0.).rgb;float n=uNightSky.y,h=exp(-max(d.y,0.)*5.);
 c+=n*(vec3(.0125,.0145,.021)+vec3(.075,.047,.026)*h*h)*smoothstep(-.3,.0,d.y);
 return c;
}
vec4 domeCloud(vec3 d){if(d.y<=.002)return vec4(0,0,0,1);vec2 u=vec2(fract(atan(d.z,d.x)/(2.*PI)+1.),asin(d.y)/(PI*.5));vec4 c=textureLod(tDome,u,0.);return mix(vec4(0,0,0,1),c,smoothstep(.002,.03,d.y));}
`
const FACES=[[1,0,0,0,1,0],[-1,0,0,0,1,0],[0,1,0,0,0,-1],[0,-1,0,0,0,1],[0,0,1,0,1,0],[0,0,-1,0,1,0]]
export class Probe{
 constructor(renderer,atmo,clouds,shadows,{size=512}={}){
  this.r=renderer;this.shadows=shadows;this.size=size
  this.cube=new T.WebGLCubeRenderTarget(size,{type:T.HalfFloatType,format:T.RGBAFormat,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,colorSpace:T.NoColorSpace})
  this.pos=S(-24,-14,46)
  this.cams=FACES.map(([x,y,z,a,b,c])=>{const k=new T.PerspectiveCamera(-90,1,2,15000);k.up.set(a,b,c);k.position.copy(this.pos);k.lookAt(this.pos.x+x,this.pos.y+y,this.pos.z+z);k.layers.set(1);k.updateMatrixWorld();return k})
  this.night=U(new T.Vector4())
  this.back=new Pass('probe-sky',SKYBACK+`uniform mat4 uInvVP;uniform vec3 uEye,uGround;void main(){vec4 q=uInvVP*vec4(vUv*2.-1.,1.,1.);vec3 d=normalize(q.xyz/q.w-uEye);vec3 c=skyBase(d);vec4 k=domeCloud(d);c=c*k.a+k.rgb;
   if(d.y<0.)c=mix(c,uGround,smoothstep(0.,-.06,d.y));oColor=vec4(c,0.);}`,{tSky:U(atmo.skyRT.texture),tDome:U(clouds.domeRT.texture),uNightSky:this.night,uInvVP:U(new T.Matrix4()),uEye:U(this.pos),uGround:U(new T.Vector3(.1,.1,.1))})
  this.irrRT=target(24,24)
  this.irr=new Pass('probe-irradiance',COMMON+`uniform samplerCube tEnv;uniform float uMip;void main(){vec3 n=octDec((vUv-1./24.)*(24./22.)),t,b;basis(n,t,b);vec3 s=vec3(0.);const int N=64;
   for(int i=0;i<N;i++){float u=(float(i)+.5)/float(N),p=float(i)*2.39996323,r=sqrt(u);vec3 d=normalize(t*r*cos(p)+b*r*sin(p)+n*sqrt(1.-u));s+=min(textureLod(tEnv,d,uMip).rgb,vec3(60.));}oColor=vec4(s/float(N),1.);}`,{tEnv:U(this.cube.texture),uMip:U(Math.max(0,Math.log2(size)-4))})
  this.face=0
  // Visibility volume
  this.N=72;this.D=24;this.half=330;this.H=190
  this.vol=new T.WebGL3DRenderTarget(this.N,this.N,this.D,{type:T.UnsignedByteType,format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false})
  this.topD=depthTexture(1024,1024)
  this.top=new T.WebGLRenderTarget(1024,1024,{depthTexture:this.topD,depthBuffer:true,format:T.RedFormat,type:T.UnsignedByteType,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  this.topCam=new T.OrthographicCamera(-this.half,this.half,this.half,-this.half,0,320);this.topCam.up.set(0,0,-1);this.topCam.position.set(0,300,0);this.topCam.lookAt(0,0,0);this.topCam.updateMatrixWorld()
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
 // Spread the work: a face per call while time runs, everything at once for a still.
 update(scene,all=false){
  if(all){for(let i=0;i<6;i++)this.renderFace(scene,i,i===5);this.irr.render(this.r,this.irrRT);return}
  this.renderFace(scene,this.face,this.face===5);this.face=(this.face+1)%6
  if(!this.face)this.irr.render(this.r,this.irrRT)
 }
 updateVis(count=this.D){
  const r=this.r
  if(this.slice===0||count===this.D){this.shadows.sync();r.setRenderTarget(this.top);r.clear(true,true,false);r.render(this.shadows.scene,this.topCam)}
  for(let i=0;i<count;i++){const k=this.slice;this.vis.u.uY.value=(k+.5)/this.D*this.H;this.vis.render(r,this.vol,k);this.slice=(k+1)%this.D}
 }
}
