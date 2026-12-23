// Sun shadows: four stable cascades in one depth atlas. Casters live in a parallel scene of depth-only twins,
// so trees and façades can cast through cheaper proxies than the ones on screen.
import {T,U,target,depthTexture,max,min,exp,mix} from './util.js'
export const SHADOW=`
uniform highp sampler2D tShadow;uniform mat4 uShM[4];uniform vec4 uShS[4];uniform vec4 uShK; // texel m, depth range m, uv scale, _ | softness, atlas texel, frame, taps
const vec2 VOGEL[8]=vec2[8](vec2(.25,0.),vec2(-.319,.292),vec2(.049,-.557),vec2(.402,.525),vec2(-.738,-.130),vec2(.700,-.445),vec2(-.235,.870),vec2(-.446,-.859));
float shRaw(vec2 uv){return textureLod(tShadow,uv,0.).r;}
int shCascade(vec3 P,out vec3 q){
 for(int i=0;i<4;i++){q=(uShM[i]*vec4(P,1.)).xyz;if(all(lessThan(abs(q.xy-.5),vec2(.478)))&&q.z<1.&&q.z>0.)return i;}
 return -1;
}
vec2 shTile(int i){return vec2(float(i&1),float(i>>1))*.5;}
float sunShadow(vec3 P,vec3 Ng,vec3 L,float rnd){
 vec3 q;float nl=dot(Ng,L);int c=shCascade(P,q);if(c<0)return 1.;
 vec4 s=uShS[c];q=(uShM[c]*vec4(P+Ng*s.x*(1.1+1.6*sqrt(max(0.,1.-nl*nl))),1.)).xyz;
 vec2 o=shTile(c),lo=o+uShK.y*2.,hi=o+.5-uShK.y*2.;float a=rnd*6.2831853;mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));
 float z=q.z-s.x*.6/s.y,k=.5/(s.x*float(SHSIZE));    // metres to atlas uv
 #if SHTAPS > 5
 // Contact hardening: penumbra width follows the distance to the blocker, as with the real sun disc.
 float bl=0.,n=0.;float sr=clamp(uShK.x*28.,s.x*1.5,3.2);
 for(int i=0;i<5;i++){float d=shRaw(clamp(q.xy*.5+o+R*VOGEL[i+2]*sr*k,lo,hi));if(d<z){bl+=d;n++;}}
 if(n<.5)return 1.;float w=clamp((z-bl/n)*s.y*uShK.x,s.x*1.35,3.2);
 #else
 float w=s.x*1.5;
 #endif
 float r=0.;for(int i=0;i<SHTAPS;i++)r+=step(z,shRaw(clamp(q.xy*.5+o+R*VOGEL[i]*w*k,lo,hi)));
 return r/float(SHTAPS);
}
float sunShadow1(vec3 P){vec3 q;int c=shCascade(P,q);if(c<0)return 1.;return step(q.z,shRaw(q.xy*.5+shTile(c)));}
`
const FW=new T.Vector3(),POS=new T.Vector3(),X=new T.Vector3(),Y=new T.Vector3(),Z=new T.Vector3(),C=new T.Vector3(),M=new T.Matrix4(),BIAS=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1)
export class Shadows{
 constructor(renderer,size=2048){
  this.r=renderer;this.scene=new T.Scene();this.scene.matrixWorldAutoUpdate=false;this.pairs=[]
  this.cams=[0,1,2,3].map(()=>{const c=new T.OrthographicCamera();c.matrixAutoUpdate=false;return c})
  this.uniforms={tShadow:U(null),uShM:U([0,1,2,3].map(()=>new T.Matrix4())),uShS:U([0,1,2,3].map(()=>new T.Vector4(1,1,1,0))),uShK:U(new T.Vector4(.0093,1/4096,0,0))}
  this.far=1200;this.count=0;this.turns=[1,2,2,4];this.last=[];this.setSize(size)
 }
 setSize(size){
  this.size=size;this.rt?.dispose();this.rt?.depthTexture?.dispose()
  const d=depthTexture(size*2,size*2)
  this.rt=new T.WebGLRenderTarget(size*2,size*2,{depthTexture:d,depthBuffer:true,minFilter:T.NearestFilter,magFilter:T.NearestFilter,format:T.RedFormat,type:T.UnsignedByteType})
  this.uniforms.tShadow.value=d;this.uniforms.uShK.value.y=1/(size*2);this.last=[]
 }
 add(mesh,depthMaterial,geometry=mesh.geometry){
  let twin
  if(mesh.isInstancedMesh){twin=new T.InstancedMesh(geometry,depthMaterial,mesh.count);twin.instanceMatrix=mesh.instanceMatrix;twin.boundingSphere=mesh.boundingSphere;twin.isPair=true}
  else twin=new T.Mesh(geometry,depthMaterial)
  twin.matrixAutoUpdate=false;twin.matrixWorldAutoUpdate=false;twin.matrixWorld=mesh.matrixWorld;twin.frustumCulled=mesh.frustumCulled
  this.scene.add(twin);this.pairs.push([mesh,twin]);return twin
 }
 sync(){
  for(const [m,t] of this.pairs){
   let v=m.userData.cast!==false,o=m;while(v&&o){v=o.visible||(o===m&&m.userData.proxyOnly);o=o.parent}
   t.visible=v;if(m.isInstancedMesh)t.count=m.count
  }
 }
 // Practical split scheme; each slice is wrapped in a sphere so it never changes size while the camera turns.
 // The nearest slice (some 35 m) is drawn for every picture, the others in turn: they hold most of the town and change little. A jump or a quick
 // turn redraws them at once.
 update(cam,sun,{near=1,far=this.far,lambda=.9,all=false}={}){
  this.sync();const now=this.count++
  const n=max(near,cam.near),splits=[n];for(let i=1;i<=4;i++){const u=i/4;splits.push(mix(n+(far-n)*u,n*Math.pow(far/n,u),lambda))}
  const th=Math.tan(cam.fov*Math.PI/360),tw=th*cam.aspect,k2=th*th+tw*tw
  Z.copy(sun).normalize();X.set(0,1,0);if(Math.abs(Z.y)>.99)X.set(1,0,0);X.cross(Z).normalize();Y.crossVectors(Z,X)
  const eye=cam.position,fw=FW.set(0,0,-1).applyQuaternion(cam.quaternion),u=this.uniforms,size=this.size
  const old=this.r.autoClear;this.r.autoClear=false;this.r.setRenderTarget(this.rt);this.rt.scissorTest=true
  for(let i=0;i<4;i++){
   const a=i?splits[i]*.92:0,b=splits[i+1]
   // smallest sphere around the frustum slice
   let d=(a+b)*.5*(1+k2),R;if(d>b){d=b;R=b*Math.sqrt(k2)}else R=Math.sqrt((b-d)**2+k2*b*b)
   if(this.turns[i]>1)R*=1.05;R=Math.ceil(R*2)/2;C.copy(eye).addScaledVector(fw,d)
   const l=this.last[i];if(l&&!all&&(now+i)%this.turns[i]&&l.R===R&&l.C.distanceTo(C)<R*.04&&l.Z.dot(Z)>.99994)continue
   if(l){l.R=R;l.C.copy(C);l.Z.copy(Z)}else this.last[i]={R,C:C.clone(),Z:Z.clone()}
   const tx=2*R/size,cx=Math.round(C.dot(X)/tx)*tx,cy=Math.round(C.dot(Y)/tx)*tx,cz=C.dot(Z),back=max(420,R),range=back+R+260
   const c=this.cams[i];c.userData.lines=size;c.left=-R;c.right=R;c.top=R;c.bottom=-R;c.near=0;c.far=range;c.updateProjectionMatrix()
   const pos=POS.set(0,0,0).addScaledVector(X,cx).addScaledVector(Y,cy).addScaledVector(Z,cz+back)
   M.makeBasis(X,Y,Z).setPosition(pos);c.matrixWorld.copy(M);c.matrixWorldInverse.copy(M).invert();c.matrixWorldAutoUpdate=false
   u.uShM.value[i].copy(BIAS).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);u.uShS.value[i].set(tx,range,1/(2*R),0)
   this.rt.viewport.set((i&1)*size,(i>>1)*size,size,size);this.rt.scissor.copy(this.rt.viewport)
   this.r.setRenderTarget(this.rt);this.r.clear(true,true,false);this.r.render(this.scene,c)
  }
  this.rt.scissorTest=false;this.r.autoClear=old
 }
}
