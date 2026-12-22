// The 1922 house drawn in lines of lamplight, standing where it really stood, for the end of the film.
import {T,U,S,rng,sin,cos,PI} from '../engine/util.js'
import {fxMaterial,Puffs} from '../engine/fx.js'
import {garden,OLD} from '../campus/site.js'
// House frame: x along the front, y into the house, z above the old garden. Sizes from the 1922 and 1931 photographs.
const W=OLD.w,D=OLD.d,BAYS=[1.75,4.63,7.38,10,12.76,15.67]
function lines(){
 const L=[],at=(x,y,z)=>{const [a,b]=garden(x,-y);return S(a,b,OLD.z+z)},r=rng(22)
 const seg=(a,b,k=1)=>L.push([at(...a),at(...b),k]),poly=(p,k,closed)=>{for(let i=0;i<p.length-(closed?0:1);i++)seg(p[i],p[(i+1)%p.length],k)}
 const ringAt=(z,o=0,k=1)=>poly([[-o,-o,z],[W+o,-o,z],[W+o,D+o,z],[-o,D+o,z]],k,true)
 for(const [z,o,k] of [[0,.1,.9],[2.29,.05,.8],[6.2,.12,.8],[6.54,0,.5],[10.1,.35,1],[10.35,.45,1],[11,.08,.8]])ringAt(z,o,k)
 for(const [x,y] of [[0,0],[W,0],[W,D],[0,D]])poly([[x,y,0],[x,y,11]],1)
 const arch=(P,w,z0,imp,crown,k)=>{const h=w/2,n=12;poly([P(-h,z0),P(-h,imp)],k);poly([P(h,z0),P(h,imp)],k);poly(Array.from({length:n+1},(_,i)=>{const a=PI-PI*i/n;return P(h*cos(a),imp+(crown-imp)*sin(a))}),k);const g=h+.2;poly(Array.from({length:n+1},(_,i)=>{const a=PI-PI*i/n;return P(g*cos(a),imp+(crown+.2-imp)*sin(a))}),k*.45)}
 BAYS.forEach((x,i)=>{
  const w=i===2||i===3?1.9:2.16,P=(u,z)=>[x+u,0,z],Q=(u,z)=>[x+u,2.6,z]
  arch(P,w,2.29,4.3,5,1);arch(P,w,6.54,8.4,9.14,1)
  for(const z of [2.29,6.54]){poly([Q(-.75,z),Q(-.75,z+2.7),Q(.75,z+2.7),Q(.75,z)],.35);seg(Q(0,z),Q(0,z+2.7),.25)}
  if(i<2||i>3)seg(P(-w/2,3.1),P(w/2,3.1),.7);seg(P(-w/2,7.2),P(w/2,7.2),.7)
  for(let b=-w/2+.2;b<w/2;b+=.3){seg(P(b,6.54),P(b,7.2),.22);if(i<2||i>3)seg(P(b,2.29),P(b,3.1),.22)}
  if(i<2||i>3){const a=9;poly(Array.from({length:a+1},(_,j)=>P(-w/2+w*j/a,1.35+.32*sin(PI*j/a))),.5);seg(P(-w/2,0),P(-w/2,1.35),.5);seg(P(w/2,0),P(w/2,1.35),.5)}
 })
 for(let i=0;i<=BAYS.length;i++){const x=i===0?.3:i===BAYS.length?W-.3:(BAYS[i-1]+BAYS[i])/2;seg([x,0,6.54],[x,0,10.1],.35);poly([[x-.22,0,11],[x-.1,0,11.3],[x-.2,0,11.5],[x,0,11.72],[x+.2,0,11.5],[x+.1,0,11.3],[x+.22,0,11]],.5)}
 for(const side of [0,W])for(const [z,h] of [[2.9,2],[7.2,1.9]])for(const y of [5,7.6,10.2,12.4])poly([[side,y-.5,z],[side,y+.5,z],[side,y+.5,z+h],[side,y-.5,z+h]],.5,true)
 for(const side of [0,W])for(const [z,i,c] of [[2.29,4.3,5],[6.54,8.4,9.14]])arch((u,q)=>[side,1.35+u,q],1.7,z,i,c,.8)
 // two hipped roofs side by side behind the parapet, and a chimney just inside either side wall
 for(const [u,v] of [[-.1,W/2],[W/2,W+.1]]){const m=(u+v)/2,h=(v-u)/2,z=10.35,e=D+.12,a=[m,1.4+h,z+2.12],b=[m,e-h,z+2.12],p=[[u,1.4,z],[v,1.4,z],[v,e,z],[u,e,z]];poly(p,.6,true);seg(a,b,.9);p.forEach((q,i)=>seg(q,i<2?a:b,.8))}
 for(const x of [.25,W-.95]){const p=z=>[[x,5.12,z],[x+.7,5.12,z],[x+.7,5.82,z],[x,5.82,z]],a=p(10.4),b=p(12.3);a.forEach((q,i)=>seg(q,b[i],.45));poly(b,.6,true)}
 // double stair up to the two middle bays
 poly([[6.2,0,2.29],[6.2,-2.3,2.29],[11.2,-2.3,2.29],[11.2,0,2.29]],.9);seg([6.2,-2.3,0],[6.2,-2.3,2.29],.7);seg([11.2,-2.3,0],[11.2,-2.3,2.29],.7)
 for(const [x0,d] of [[6.2,-1],[11.2,1]]){const n=13,p=[],q=[];for(let i=0;i<=n;i++){const x=x0+d*i*.3,z=2.29*(1-i/n);p.push([x,-2.3,z]);if(i<n)p.push([x+d*.3,-2.3,z]);q.push([x,-2.3,z+.95]);if(i%2===0)seg([x,-2.3,z],[x,-2.3,z+.95],.25);if(i>0)seg([x,-2.3,z],[x,-.9,z],.3)}poly(p,.55);poly(q,.75)}
 seg([6.2,-2.3,3.24],[11.2,-2.3,3.24],.7)
 return L
}
export class Ghost{
 constructor(stage,{colour=[1,.60,.26]}={}){
  const e=stage.engine,L=lines(),n=L.length,A=new Float32Array(n*3),B=new Float32Array(n*3),K=new Float32Array(n*2),r=rng(9);let lo=1e9,hi=-1e9
  L.forEach(([a,b,k],i)=>{if(a.y>b.y)[a,b]=[b,a];a.toArray(A,i*3);b.toArray(B,i*3);K[i*2]=r();K[i*2+1]=k;lo=Math.min(lo,a.y);hi=Math.max(hi,b.y)})
  const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);g.setAttribute('aA',new T.InstancedBufferAttribute(A,3));g.setAttribute('aB',new T.InstancedBufferAttribute(B,3));g.setAttribute('aK',new T.InstancedBufferAttribute(K,2));g.instanceCount=n
  this.u={uGhost:U(new T.Vector4(lo,hi,0,0)),uGold:U(new T.Vector3(...colour))}
  this.mesh=new T.Mesh(g,fxMaterial(e,{name:'house of light',add:true,uniforms:this.u,vertexShader:`in vec3 aA,aB;in vec2 aK;out vec3 vP;out vec2 q;out float vD,vS,vW;uniform highp sampler2D tDepth;
void main(){vec3 a=(viewMatrix*vec4(aA,1.)).xyz,b=(viewMatrix*vec4(aB,1.)).xyz;if(a.z>-.15&&b.z>-.15){gl_Position=vec4(2.,2.,2.,1.);return;}
 float u0=0.,u1=1.;if(a.z>-.15){u0=(a.z+.15)/(a.z-b.z);a=mix(a,b,u0);}else if(b.z>-.15){float k=(b.z+.15)/(b.z-a.z);b=mix(b,a,k);u1=1.-k;}
 float t=position.x*.5+.5;vec3 p=mix(a,b,t);vec2 d=normalize(b.xy/-b.z-a.xy/-a.z+1e-7);float px=-p.z*2./projectionMatrix[1][1]/float(textureSize(tDepth,0).y),w=max(.016,px*1.05);
 vec3 c=p;c.xy+=vec2(-d.y,d.x)*position.y*w*2.;q=vec2(mix(u0,u1,t),position.y);vW=.016/w;vS=aK.x;vD=-p.z;vP=mix(aA,aB,q.x);vW=mix(1.,vW,.45)*aK.y;gl_Position=projectionMatrix*vec4(c,1.);}`,
   fragmentShader:`in vec3 vP;in vec2 q;in float vD,vS,vW;uniform vec4 uGhost;uniform vec3 uGold;
void main(){float h=(vP.y-uGhost.x)/(uGhost.y-uGhost.x),f=uGhost.z*1.5-h*1.05-vS*.35,a=smoothstep(0.,.05,f);if(a<=0.)discard;
 float edge=exp(-f*f*160.)*4.,tw=.8+.2*sin(uTime*1.3+vS*50.)*sin(uTime*.7+vS*23.),c=exp(-q.y*q.y*9.)+.22*exp(-abs(q.y)*2.6);
 a*=mix(.16,1.,ahead(vD*.997,.06))*uGhost.w*tw*c*vW;oColor=vec4(uGold*(1.+edge)*a*.85*hazeLeft(vP),0.);}`}))
  this.mesh.name='house of light';this.mesh.frustumCulled=false;this.mesh.visible=false;e.fx.add(this.mesh)
  // The opal lamp in the fourth upper arch, on its chain. Its place is behind the glass of the entrance hall today, so it shines through the first three metres of anything.
  const [lx,ly]=garden(10.1,-1.45);this.v={uLamp:U(new T.Vector4().copy({...S(lx,ly,OLD.z+8.2),w:0}))}
  this.lamp=new T.Mesh(new T.PlaneGeometry(2,2),fxMaterial(e,{name:'lamp of light',add:true,uniforms:this.v,vertexShader:`uniform vec4 uLamp;out vec2 q;out vec3 vP;out float vD,vX;uniform highp sampler2D tDepth;
void main(){vec4 c=viewMatrix*vec4(uLamp.xyz,1.);q=position.xy*3.2;vD=-c.z;vX=vD*2./projectionMatrix[1][1]/float(textureSize(tDepth,0).y);vec3 u=mat3(viewMatrix)*vec3(0.,1.,0.);vec2 y=normalize(u.xy+vec2(0.,1e-5));c.xy+=vec2(y.y,-y.x)*q.x+y*q.y;vP=uLamp.xyz;gl_Position=vD<.3?vec4(2.,2.,2.,1.):projectionMatrix*c;}`,
   fragmentShader:`in vec2 q;in vec3 vP;in float vD,vX;uniform vec4 uLamp;
void main(){float r=length(q),d=length(vec2(q.x/.17,(q.y+.012)/.16)),e=max(.06,vX/.17),bowl=1.-smoothstep(1.-e,1.+e,d),chain=(1.-smoothstep(.006,.006+vX*1.1,abs(q.x)))*step(.14,q.y)*step(q.y,1.25)*min(1.,.012/vX);
 vec3 c=vec3(1.,.72,.42)*bowl*(2.2-1.1*d*d)+vec3(1.,.55,.24)*(chain*.16+.34*exp(-r*5.)+.075*exp(-r*1.5))*(1.-smoothstep(2.,3.2,r));
 float a=ahead(vD-3.4,.6)*uLamp.w;if(a<.002)discard;oColor=vec4(c*a*hazeLeft(vP),0.);}`}))
  this.lamp.name='lamp of light';this.lamp.frustumCulled=false;this.lamp.visible=false;e.fx.add(this.lamp)
  const [x,y]=garden(W/2,-D/2);this.dust=new Puffs(e,{name:'embers',count:260,from:[x-11,y-11,OLD.z],to:[x+11,y+11,OLD.z+9],velocity:[0,0,.45],spread:.35,life:7,size:[.022,.03],hot:[1.1,.6,.24],swirl:.9,seed:5});this.dust.strength=0
 }
 // reveal 0-1 draws the house from the ground up; power is its brightness, flame that of the lamp in the arch.
 set(reveal,power,flame=0){this.v.uLamp.value.w=flame;this.lamp.visible=flame>.002;this.u.uGhost.value.z=reveal;this.u.uGhost.value.w=power;this.mesh.visible=reveal>0&&power>.002;this.dust.strength=reveal*Math.min(1,power)*.9}
}
