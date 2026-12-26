// The renderer the whole site shares: owns the frame, the light and the common shader uniforms.
import {T,Pass,target,U,S,sat,max,min,sin,cos,PI,gunzip,bitmap,smooth,frugal} from './util.js'
import {Atmosphere} from './atmosphere.js'
import {Clouds} from './clouds.js'
import {Shadows} from './shadows.js'
import {Probe} from './probe.js'
import {Post} from './post.js'
import {surfaces,makeMaterial} from './surface.js'
import {windowUniforms} from './facade.js'
import {Signs} from './signs.js'
import {Patches} from './patches.js'
// pixels: how many are computed for one picture; out: how many the finished picture has at most, usually all of the screen's
export const TIERS={
 ultra:{name:'ultra',signs:4096,shadow:2048,taps:8,ao:3,aoSteps:6,ssr:true,vol:26,volScale:2,clouds:true,cloudScale:2,dof:92,dofMax:34,tex:1024,probe:1024,pixels:3.7e6,out:8.3e6,far:1500,chroma:true,density:1},
 high:{name:'high',signs:4096,shadow:2048,taps:8,ao:2,aoSteps:5,ssr:true,vol:18,volScale:2,clouds:true,cloudScale:3,dof:56,dofMax:26,tex:1024,probe:768,pixels:2.1e6,out:6e6,far:1300,chroma:true,density:.85},
 medium:{name:'medium',signs:2048,shadow:1536,taps:6,ao:1,aoSteps:5,ssr:false,vol:12,volScale:3,clouds:true,cloudScale:4,dof:36,dofMax:18,tex:1024,probe:256,pixels:1.3e6,out:4e6,far:900,chroma:false,density:.6},
 low:{name:'low',signs:2048,shadow:1024,taps:4,ao:0,aoSteps:4,ssr:false,vol:8,volScale:4,clouds:false,cloudScale:4,dof:24,dofMax:12,tex:512,probe:128,pixels:.8e6,out:2.4e6,far:600,chroma:false,density:.35}
}
// Sun and moon for Hong Kong, as three.js directions. day is 1-365, hour is local time (UTC+8).
const LAT=22.2693*PI/180,LON=114.1829
const compass=(az,el)=>{const E=sin(az)*cos(el),N=cos(az)*cos(el);return S(-.74968*E+.6618*N,-.6618*E-.74968*N,sin(el)).normalize()}
export function solar(hour,day=172){
 const g=2*PI/365*(day-1+(hour-12)/24),dec=.006918-.399912*cos(g)+.070257*sin(g)-.006758*cos(2*g)+.000907*sin(2*g)-.002697*cos(3*g)+.00148*sin(3*g)
 const eq=229.18*(.000075+.001868*cos(g)-.032077*sin(g)-.014615*cos(2*g)-.040849*sin(2*g)),H=((hour*60+eq+4*(LON-120))/4-180)*PI/180
 const el=Math.asin(sin(LAT)*sin(dec)+cos(LAT)*cos(dec)*cos(H)),az=Math.atan2(-sin(H)*cos(dec),sin(dec)*cos(LAT)-cos(dec)*sin(LAT)*cos(H))
 return compass(az,el)
}
// Film exposure for a sun height: the eye adapts most of the way, so dusk still looks darker than noon.
export function metered(sun,sunLum,night=0){const y=max(0,sun.y),sky=sun.y>-.12?(.2+Math.pow(y,.75))*smooth(-.12,.02,sun.y)+.004:.004,E=sunLum/PI*.75+sky+night*.05;return min(5.5,.22*Math.pow(4/E,.72))}
export {compass}
export const defaults=()=>({
 time:0,sun:solar(9.2,300),power:20,haze:1.2,rayleigh:1,veil:0,moon:compass(2.2,.7),moonPower:0,key:null,flash:0,
 clouds:{cover:.42,base:1.3,thick:1.7,density:1,cirrus:.35,shadow:.7},
 fog:{density:.00012,falloff:.012,base:0,air:.000045,ambient:.3,sun:1,g:.72,tint:[1,1,1]},
 night:0,lamps:0,emit:1,lit:.12,glow:.55,wet:0,rain:0,puddles:0,wind:.35,forge:null,points:[],
 exposure:.2,exposureKey:0,gainEV:0,fade:1,dof:{focus:80,amount:0},shutter:0,look:{},aoRadius:2.4
})
// What updateMatrixWorld() of three.js does, except that whatever stands as it stood keeps its place: of more than a thousand things some sixty ever move.
function settle(o,force){
 if(o.matrixAutoUpdate){const {position:p,quaternion:q,scale:s,parent}=o,w=o.stood||=[]
  if(w[0]!==p.x||w[1]!==p.y||w[2]!==p.z||w[3]!==q.x||w[4]!==q.y||w[5]!==q.z||w[6]!==q.w||w[7]!==s.x||w[8]!==s.y||w[9]!==s.z||w[10]!==parent){w[0]=p.x;w[1]=p.y;w[2]=p.z;w[3]=q.x;w[4]=q.y;w[5]=q.z;w[6]=q.w;w[7]=s.x;w[8]=s.y;w[9]=s.z;w[10]=parent;o.updateMatrix()}}
 if(o.matrixWorldNeedsUpdate||force){if(o.matrixWorldAutoUpdate){if(o.parent)o.matrixWorld.multiplyMatrices(o.parent.matrixWorld,o.matrix);else o.matrixWorld.copy(o.matrix)}o.matrixWorldNeedsUpdate=false;force=true}
 const c=o.children;for(let i=0;i<c.length;i++)settle(c[i],force)
}
export class Engine{
 constructor(canvas,{tier='high',base='',preserve=false}={}){
  this.tier=typeof tier==='string'?{...TIERS[tier]}:tier;this.base=base
  const r=this.r=new T.WebGLRenderer({canvas,antialias:false,alpha:false,depth:false,stencil:false,powerPreference:'high-performance',preserveDrawingBuffer:preserve})
  r.outputColorSpace=T.LinearSRGBColorSpace;r.toneMapping=T.NoToneMapping;r.shadowMap.enabled=false;r.info.autoReset=false;r.setPixelRatio(1);r.sortObjects=true;r.debug.checkShaderErrors=false // warm() looks for them once all are made
  frugal(r.getContext())
  if(!r.extensions.has('EXT_color_buffer_float')&&!r.extensions.has('EXT_color_buffer_half_float'))throw Error('float buffers unavailable')
  r.extensions.has('OES_texture_float_linear')
  this.scene=new T.Scene();this.fx=new T.Scene();this.fall=new T.Scene();this.scene.matrixWorldAutoUpdate=false // everything solid, whose places frame() works out once for all passes | what is transparent | rain
  this.camera=new T.PerspectiveCamera(40,1.6,.5,16000);this.state=defaults();this.mats=[];this.hooks=[];this.doubles=[];this.dirty=2;this.stillFrames=0;this.going=0;this.scale=1
 }
 async load(progress=()=>{}){
  const r=this.r,b=this.base+'textures/',aniso=min(8,r.capabilities.getMaxAnisotropy())
  const vol=async(name,n)=>{const d=await gunzip(b+'noise/'+name);const t=new T.Data3DTexture(d,n,n,n);t.format=d.length>=n*n*n*4?T.RGBAFormat:T.RedFormat;t.type=T.UnsignedByteType;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.wrapS=t.wrapT=t.wrapR=T.RepeatWrapping;t.generateMipmaps=true;t.needsUpdate=true;t.unpackAlignment=1;return t}
  const img=async(name,o={})=>{const t=new T.Texture(await bitmap(b+'noise/'+name));t.flipY=false;t.colorSpace=T.NoColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;Object.assign(t,o);t.needsUpdate=true;return t}
  const [shape,detail,weather,blue]=await Promise.all([vol('cloud_shape_64.bin.gz',64),vol('cloud_detail_32.bin.gz',32),img('weather_512.webp',{minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true}),img('blue_128.png',{minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false}),Signs.fonts(this.base)]);this.signs=new Signs(this)
  progress(.2)
  this.atmo=new Atmosphere(r);this.clouds=new Clouds(r,this.atmo,{shape,detail,weather,blue},{dome:this.tier.clouds?[512,160]:[1024,288],near:this.tier.clouds});this.shadows=new Shadows(r,this.tier.shadow);this.shadows.far=this.tier.far;this.patches=new Patches(this);this.weak=this.tier.name==='low';if(this.weak)this.shadows.turns=[1,2,3,6]
  this.probe=new Probe(r,this.atmo,this.clouds,this.shadows,{size:this.tier.probe})
  const surf=await surfaces(r,{base:b,size:this.tier.tex,aniso});progress(.55);this.surf=surf;this.painted=surf.painted // nothing may be drawn before
  const grey=new T.DataTexture(new Float32Array([0]),1,1,T.RedFormat,T.FloatType);grey.needsUpdate=true;this.dummy=new T.WebGLCubeRenderTarget(1)
  this.lampRT=target(1024,512)
  this.shared={...surf.uniforms,...windowUniforms(),uGlow:U(new T.Vector3(1,1,1)),...this.shadows.uniforms,...this.clouds.field,...this.probe.uniforms,uCloudShadow:this.clouds.shadow,
   uSunDir:U(new T.Vector3(0,1,0)),uSunCol:U(new T.Vector3()),tBlue:U(blue),tLamp:U(this.lampRT.texture),uLampA:U(new T.Vector4(-300,-300,600,0)),uScene:U(new T.Vector4()),
   tHeight:U(grey),uHeightA:U(new T.Vector4(0,0,1,0)),uRain:U(new T.Vector4()),uEmit:U(new T.Vector3(1,1,1)),uForge:U(new T.Vector4()),uTime:U(0),uBias:U(0),uPix:U(.0009),uLow:U(.0015),uPrevVP:U(new T.Matrix4()),uWind:U(new T.Vector4(.8,.6,.3,0)),
   uPt:U([0,1,2,3].map(()=>new T.Vector4())),uPc:U([0,1,2,3].map(()=>new T.Vector4()))}
  this.post=new Post(r,{atmo:this.atmo,clouds:this.clouds,shadows:this.shadows,probe:this.probe,blue,shared:this.shared,tier:this.tier});this.blue=blue
  this.fxU={tDepth:this.post.tDepth,uClip:this.post.aoBlur.u.uClip,uFog:this.post.fog,uFog2:this.post.fog2,uPart:U(new T.Vector2(1,1))}
  return this
 }
 // A lit material with its shadow twin. See surface.js for the hooks a module can supply.
 material(o){const m=makeMaterial(this.shared,{...o,defines:{SHTAPS:this.tier.taps,SHSIZE:this.tier.shadow,...o.defines}});m.main.userData.moves=!!o.vertex;this.mats.push(m);return m}
 // Whoever moves things about notes by how much each has moved since the last picture, and with now() that this belongs to the next one.
 // The material takes it as mover and sets movedBy in its vertex code; alive marks what walks or drives and leaves its place to something else.
 // Whatever is put together piece by piece, hoisted or turned remembers how it stood in the last picture (assemble() in surface.js).
 track(group,uniforms){uniforms.uBy=U(0);uniforms.uFrom=U(new T.Matrix4());this.post.built.push([group,uniforms]);return uniforms}
 mover(){const post=this.post,m={at:-1,u:U(0),now(){m.at=post.frame},fresh:at=>at===post.frame-1};post.movers.push(m);return m}
 add(mesh,mat,{cast=true,proxy,probe=false,parent=this.scene}={}){
  if(mat){mesh.material=mat.main;if(cast)this.shadows.add(mesh,mat.depth,proxy||mesh.geometry)}
  parent.add(mesh);if(!probe)return mesh
  // Mirrors are small and mostly blurred: plants appear in them in the simpler shape that also throws their shadow
  if(proxy&&mesh.isInstancedMesh&&mat){const q=new T.InstancedMesh(proxy,mat.main,mesh.count);q.instanceMatrix=mesh.instanceMatrix;q.boundingSphere=mesh.boundingSphere;q.frustumCulled=mesh.frustumCulled;q.name=mesh.name+' in mirrors';q.matrixAutoUpdate=false;q.layers.set(1);q.userData.joined=[mesh];parent.add(q);this.doubles.push([mesh,q])}
  else mesh.layers.enable(1);return mesh
 }
 setHeight(tex,x,z,size){this.shared.tHeight.value=tex;this.shared.uHeightA.value.set(x,z,size,1)}
 // Street lighting as a top-down map of light on the ground: [x, z, r, g, b, radius, height of the lantern] in world space.
 setLamps(list,x=-300,z=-300,size=600){
  // One program and one list for good: at night this runs whenever the years move on
  const n=list.length;let L=this.lampSet;if(!L||L.max<n){
   L?.g.dispose();const max2=Math.max(512,n*2),g=new T.InstancedBufferGeometry(),at=new T.InstancedBufferAttribute(new Float32Array(max2*3),3),col=new T.InstancedBufferAttribute(new Float32Array(max2*4),4)
   g.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0,-1,-1,1,1,-1,1,1,1,1,-1,1,1]),3));g.setIndex([0,1,2,0,2,3,4,5,6,4,6,7]);for(const a of [at,col])a.setUsage(T.DynamicDrawUsage);g.setAttribute('aAt',at);g.setAttribute('aCol',col)
   const m=L?.m||new T.ShaderMaterial({glslVersion:T.GLSL3,vertexShader:'in vec3 aAt;in vec4 aCol;out vec4 q;out vec4 c;void main(){vec2 a=aAt.xy+position.xy*aAt.z;q=vec4(position,a.x);c=vec4(aCol.rgb,aCol.a/32.);gl_Position=vec4(a.x+position.z-1.,a.y*2.-1.,0.,1.);}',fragmentShader:'precision highp float;in vec4 q;in vec4 c;layout(location=0) out vec4 o;void main(){float d=dot(q.xy,q.xy);if(d>1.||q.w<0.||q.w>1.)discard;float h=.13;vec3 e=c.rgb*pow(h/(d+h),1.5)*(1.-d)*(1.-d);float l=dot(e,vec3(.2126,.7152,.0722))*c.a;o=q.z>.5?vec4(l*c.a,0.,0.,0.):vec4(e,l);}',blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,depthTest:false,depthWrite:false,side:T.DoubleSide})
   const q=new T.Mesh(g,m),scene=new T.Scene();q.frustumCulled=false;scene.add(q);L=this.lampSet={g,m,at,col,max:max2,scene,cam:L?.cam||new T.OrthographicCamera(0,1,0,1,-1,1)}}
  const a=L.at.array,c=L.col.array;list.forEach((l,i)=>{const j=i*3,k=i*4;a[j]=(l[0]-x)/size;a[j+1]=(l[1]-z)/size;a[j+2]=l[5]/size;c[k]=l[2];c[k+1]=l[3];c[k+2]=l[4];c[k+3]=l[6]??4});L.at.needsUpdate=L.col.needsUpdate=true;L.g.instanceCount=n
  const r=this.r,ac=r.autoClear;r.autoClear=false;r.setRenderTarget(this.lampRT);r.setClearColor(0,0);r.clear();if(n)r.render(L.scene,L.cam);r.autoClear=ac
  this.shared.uLampA.value.set(x,z,size,0)
 }
 resize(cssW,cssH,dpr=1){
  // The canvas has every pixel of the screen. The scene is computed with fewer, at least half as many each way, and engine/post.js makes the full picture of them.
  this.css=[cssW,cssH,dpr];const full=max(1,cssW*cssH*dpr*dpr),o=min(1,Math.sqrt(this.tier.out/full)),f=max(o*.5,min(o,Math.sqrt(this.tier.pixels/full))*this.scale)
  const c=this.r.domElement,W=max(1,Math.round(cssW*dpr*o)),H=max(1,Math.round(cssH*dpr*o));if(c.width!==W||c.height!==H)this.r.setSize(W,H,false) // or the picture just drawn would be wiped
  this.post.resize(Math.round(cssW*dpr*f),Math.round(cssH*dpr*f),W,H);this.camera.aspect=cssW/max(1,cssH);this.camera.updateProjectionMatrix();this.stillFrames=0
 }
 // A camera cut: nothing on the last frame may leak into the next. After a picture drawn only to prepare the light, same=true lets the mirrors use it.
 cut(same=false){this.fresh=true;this.post.valid=false;this.post.same=same;this.clouds.valid=0;this.stillFrames=0}
 // Geometry has changed: rebuild the sky-visibility volume and let accumulation restart. With now, the light has changed as well: it is made anew in
 // two rounds, and the first begins in darkness, or some of the day would go on shining in the night.
 invalidate(now=false){this.visLeft=this.probe.D;if(now){this.dirty=2;this.clouds.valid=0}this.stillFrames=0}
 light(){
  const s=this.state,h=this.shared,e=max(.02,this.camera.position.y*.001+.03),c=s.clouds
  const moved=this.atmo.update(s.sun,{haze:s.haze,rayleigh:s.rayleigh,veil:s.veil,power:s.power,height:e})
  this.shared.uTime.value=s.time
  const day=lumOf(this.atmo.sunColor);let dir=s.sun,col=this.atmo.sunColor
  const moonlit=day<.02&&s.moonPower>0;this.clouds.set({time:s.time,...c,power:moonlit?s.moonPower*.06:s.power,tintLight:moonlit?[.62,.76,1]:null,city:s.city??s.night,night:s.night},moonlit?s.moon:s.sun,e)
  if(s.key){dir=s.key.dir;col=s.key.color}else if(day<.02&&s.moonPower>0){dir=s.moon;col=(this.mc||(this.mc=new T.Color())).setRGB(.62,.76,1).multiplyScalar(s.moonPower*.12)}
  h.uSunDir.value.copy(dir).normalize();h.uSunCol.value.set(col.r,col.g,col.b);this.sunNow=dir
  h.uScene.value.set(s.wet,s.night,s.time,this.post.frame%64);h.uRain.value.set(s.rain,s.puddles,s.time,0);h.uLampA.value.w=s.lamps;h.uEmit.value.setScalar(s.emit);h.uLit.value=s.lit;h.uGlow.value.setScalar(s.glow)
  const met=metered(s.sun,day,s.night);this.dim=this.met?Math.pow(this.met/met,1.39):1;if(this.clouds.gather)this.clouds.gather.u.uDim.value=min(4,this.dim);this.met=met // the meter follows the light by its power of .72
  s.exposure=(s.exposureKey||met)*Math.pow(2,s.gainEV||0)
  // White balance: a camera set for the light of the day, but only part of the way, less with the sun on the horizon and not at all before it is up.
  const a=this.atmo.sunColor,g=this.wb||(this.wb=[1,1,1]),l=max(1e-4,day),b=(s.look.balance??0)*(.42+.58*smooth(-.02,.3,s.sun.y))*day/(day+.6),W=[a.r/l*.8+.13,a.g/l*.8+.2,a.b/l*.8+.31],y=lumOf({r:W[0],g:W[1],b:W[2]})
  for(let i=0;i<3;i++)g[i]=b>0?Math.pow(y/max(.05,W[i]),b):1;s.look.wb=g
  if(s.forge)h.uForge.value.set(...s.forge);else h.uForge.value.w=0;h.uWind.value.set(.8,.6,s.wind,0)
  this.probe.night.value.set(s.stars??0,s.city??s.night,s.night,s.time);h.uShK.value.x=s.key||day<.02?.02:.0093+.012*sat(c.cover-.45)
  for(let i=0;i<4;i++){const p=s.points[i];if(p){h.uPt.value[i].set(p.at.x,p.at.y,p.at.z,p.radius);h.uPc.value[i].set(p.color[0],p.color[1],p.color[2],p.haze??1)}else h.uPt.value[i].w=0}
  s.sunTint=(this.st||(this.st=new T.Vector3())).set(this.atmo.sunColor.r,this.atmo.sunColor.g,this.atmo.sunColor.b).multiplyScalar(1/max(1e-4,s.power));s.disc=min(3.2e4,s.power/6.8e-5*.12)
  return moved
 }
 // One picture. dt is film time in seconds; still asks for accumulation instead of motion.
 frame(dt=1/60,{still=false,screen=null}={}){
  this.going=still?0:this.going+1
  const cam=this.camera,s=this.state;this.r.info.reset();for(const f of this.hooks)f(s,cam,dt)
  const moved=this.light();settle(this.scene,false);cam.updateMatrixWorld()
  {const {uPix,uLow}=this.shared,v=cam.view?.enabled&&cam.view,H=this.post.H||1;uPix.value=2*Math.tan(cam.fov*Math.PI/360)/(H*(v?v.fullHeight/v.height:1));uLow.value=uPix.value*max(1,H/(this.post.h||1))} // size at one metre of a pixel, and of a point as it is drawn
  if(this.tier.clouds){if(moved||this.dirty||(this.post.frame&7)===0&&!still)this.clouds.renderDome()}else if(this.dirty||this.fresh){this.clouds.renderDome();this.fresh=false}else if(!still||this.stillFrames<48)this.clouds.renderDome(this.dim>1.08||this.dim<.93?1:8,moved) // while the sun crosses the horizon strips of different moments would show
  if(this.dirty||this.visLeft>0){const n=this.dirty?this.probe.D:3;this.probe.updateVis(n);this.visLeft=max(0,(this.visLeft||0)-n)}
  if(!still||this.dirty||this.stillFrames<4)this.shadows.update(cam,this.shared.uSunDir.value,{near:cam.near,far:min(this.tier.far,cam.far),all:still||this.dirty>0})
  const env=this.shared.tEnv,cube=env.value,mip=this.shared.uEnvA.value.w,bias=this.shared.uBias
  // The mirror stands still: with the light at rest and nothing being built only the traffic changes in it, and a third of the pace will do
  this.stir=moved||this.visLeft>0||this.dirty?this.weak?18:12:max(0,(this.stir??12)-1)
  if((!still||this.dirty||this.stillFrames<20)&&(still||this.dirty||this.post.frame%(this.stir?this.weak?2:1:3)===0)){for(const [m,q] of this.doubles){q.count=m.count;q.visible=m.visible}env.value=this.dummy.texture;this.shared.uEnvA.value.w=-1;bias.value=0;if(this.dirty>1)this.probe.dark();this.probe.update(this.scene,this.dirty>0);env.value=cube;this.shared.uEnvA.value.w=mip}
  bias.value=Math.log2(this.post.w/this.post.W)-.5 // patterns and pictures on surfaces are as fine as the finished picture can show them
  if(this.dirty)this.dirty--
  this.stillFrames=still?this.stillFrames+1:0
  this.post.render(this.scene,this.fx,cam,s,dt,still&&this.stillFrames>1,screen,this.fall)
 }
 // Compile every program and move all geometry to the graphics card before the first picture, so that nothing stutters later.
 async warm(progress=()=>{}){
  const r=this.r,sets=[[this.scene,this.post.gRT],[this.shadows.scene,this.shadows.rt],[this.fx,this.post.hdr],[this.fall,this.post.lensRT]],seen=this.sent||=new WeakSet(),tmp=new T.Scene(),jobs=[],rest=()=>new Promise(k=>setTimeout(k))
  // The lens, the shutter and the rain come late in the film: they are made ready here as well
  // Then the first shader that is not finished is asked after, and no other: every question holds Safari up until its other process answers
  for(const s of [...sets.map(([s])=>s),...Pass.fresh.splice(0).map(p=>p.scene)])r.compile(s,this.camera)
  for(const p of r.info.programs)while(!p.isReady())await new Promise(k=>setTimeout(k,4))
  progress(.4)
  for(const [s,to] of sets)s.traverse(o=>{if((o.isMesh||o.isPoints)&&o.layers.mask&&!seen.has(o.geometry)){seen.add(o.geometry);jobs.push([o,to])}})
  let done=0
  for(const [o,to] of jobs){
   // One triangle of each is enough to send all of it across.
   const g=o.geometry,range={...g.drawRange},m=o.isInstancedMesh?new T.InstancedMesh(g,o.material,1):o.isPoints?new T.Points(g,o.material):new T.Mesh(g,o.material)
   if(o.isInstancedMesh){m.instanceMatrix=o.instanceMatrix;m.instanceColor=o.instanceColor}
   m.frustumCulled=false;g.setDrawRange(0,3);tmp.add(m);r.setRenderTarget(to);r.render(tmp,this.camera);g.setDrawRange(range.start,range.count);tmp.clear()
   if(++done%24===0){progress(.4+.6*done/jobs.length);await rest()}
  }
  const gl=r.getContext();if(!gl.isContextLost())for(const p of r.info.programs)if(!seen.has(p)){seen.add(p);if(!gl.getProgramParameter(p.program,gl.LINK_STATUS))console.error('A shader failed: '+p.name+' '+[gl.getProgramInfoLog(p.program),...gl.getAttachedShaders(p.program).map(s=>gl.getShaderInfoLog(s))].join(' '))}
  r.setRenderTarget(null);progress(1)
 }
 // Read the last frame back at the size it was drawn, for tests and exported stills.
 pixels(type='png',quality=.9){return this.r.domElement.toDataURL('image/'+type,quality)}
 dispose(){this.r.dispose()}
}
const lumOf=c=>c.r*.2126+c.g*.7152+c.b*.0722
