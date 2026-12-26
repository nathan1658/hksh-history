// Small helpers shared by the renderer: full-screen passes, render targets and maths.
import * as T from 'three'
export {T}
export const PI=Math.PI,{sin,cos,tan,abs,min,max,exp,pow,sqrt,floor,atan2,hypot}=Math
export const sat=x=>x<0?0:x>1?1:x
export const mix=(a,b,t)=>a+(b-a)*t
export const smooth=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)}
export const smoother=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*t*(t*(t*6-15)+10)}
export const damp=(a,b,rate,dt)=>mix(a,b,1-Math.exp(-rate*dt))
// Site space is x along the street, y uphill, z up. three.js space is (x, z, -y).
export const S=(x,y,z=0)=>new T.Vector3(x,z,-y)
// Deterministic random stream, so every visitor sees the same city.
export function rng(seed=1){
 let s=seed>>>0||1
 const f=()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
 f.range=(a,b)=>a+(b-a)*f()
 f.pick=a=>a[Math.floor(f()*a.length)]
 f.int=(a,b)=>Math.floor(f.range(a,b+1))
 return f
}
const tri=new T.BufferGeometry()
tri.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3))
tri.setAttribute('uv',new T.BufferAttribute(new Float32Array([0,0,2,0,0,2]),2))
const flatCam=new T.OrthographicCamera(-1,1,1,-1,0,1)
export const VERT=`out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`
export class Pass{
 static fresh=[] // passes nobody has compiled yet; the engine does it for all of them before the first picture
 constructor(name,fragmentShader,uniforms={},{defines={},outputs=1,blending=T.NoBlending}={}){
  let out=''
  if(outputs)for(let i=0;i<outputs;i++)out+=`layout(location=${i}) out highp vec4 o${i||'Color'};\n`
  this.material=new T.ShaderMaterial({name,glslVersion:T.GLSL3,vertexShader:VERT,
   fragmentShader:'precision highp float;precision highp int;precision highp sampler3D;precision highp sampler2DArray;in vec2 vUv;\n'+out+fragmentShader,
   uniforms,defines,depthTest:false,depthWrite:false,blending,toneMapped:false})
  this.mesh=new T.Mesh(tri,this.material);this.mesh.frustumCulled=false
  this.scene=new T.Scene();this.scene.add(this.mesh);this.scene.matrixWorldAutoUpdate=false;Pass.fresh.push(this)
 }
 get u(){return this.material.uniforms}
 define(k,v){if(this.material.defines[k]!==v){if(v===undefined)delete this.material.defines[k];else this.material.defines[k]=v;this.material.needsUpdate=true}}
 render(renderer,target=null,layer=0,mip=0){
  renderer.setRenderTarget(target,layer,mip);renderer.render(this.scene,flatCam)
 }
 dispose(){const i=Pass.fresh.indexOf(this);if(i>=0)Pass.fresh.splice(i,1);this.material.dispose()}
}
// Two habits of browsers on Apple's graphics made this page hold over 5 GB on an iPad, which closed it. Without them it holds 1.3 GB.
// Whatever is the same all over a triangle (flat) is taken from its last corner, but the card takes it from the first: the browser then writes new
// lists of corners for every such shape and keeps them. Here the first corner is asked for, and every list is sent with the last corner in front.
// And an empty texture for the engine to draw into is asked for level by level and copied together later: it is asked for whole instead.
export function frugal(gl){
 const x=gl.getExtension('WEBGL_provoking_vertex')
 if(x){x.provokingVertexWEBGL(x.FIRST_VERTEX_CONVENTION_WEBGL);const all=gl.bufferData,some=gl.bufferSubData,desk={}
  const turned=(d,from,n)=>{const k=d.BYTES_PER_ELEMENT;if(!(desk[k]?.length>=n))desk[k]=new d.constructor(n);const o=desk[k];for(let i=0;i<n;i+=3){o[i]=d[from+i+2];o[i+1]=d[from+i];o[i+2]=d[from+i+1]}return o}
  gl.bufferData=function(to,d,use){if(to===gl.ELEMENT_ARRAY_BUFFER&&d?.length)all.call(gl,to,turned(d,0,d.length),use,0,d.length);else all.apply(gl,arguments)}
  gl.bufferSubData=function(to,at,d,from=0,n=d.length-from){if(to===gl.ELEMENT_ARRAY_BUFFER)some.call(gl,to,at,turned(d,from,n),0,n);else some.apply(gl,arguments)}}
 // three.js sends whole lists of settings again with every material, hundreds for a picture and all but a few of them unchanged. For Safari each is a message to another process.
 const same=(at,d)=>{const h=at.held;if(h?.length!==d.length){at.held=Float32Array.from(d);return false}for(let i=0;i<d.length;i++)if(h[i]!==d[i]){h.set(d);return false}return true},four=gl.uniform4fv,matrix=gl.uniformMatrix4fv
 gl.uniform4fv=(at,d)=>{if(at&&!same(at,d))four.call(gl,at,d)};gl.uniformMatrix4fv=(at,turn,d)=>{if(at&&!same(at,d))matrix.call(gl,at,turn,d)}
 const whole=new WeakSet(),bound={[gl.TEXTURE_2D]:gl.TEXTURE_BINDING_2D,[gl.TEXTURE_CUBE_MAP]:gl.TEXTURE_BINDING_CUBE_MAP,[gl.TEXTURE_2D_ARRAY]:gl.TEXTURE_BINDING_2D_ARRAY,[gl.TEXTURE_3D]:gl.TEXTURE_BINDING_3D},two=gl.texImage2D,three=gl.texImage3D
 // A graphics card that has been taken away names no texture. The call then goes on as three.js made it, and the card answers for itself.
 const room=(t,level,w,h,d,make)=>{const tex=gl.getParameter(bound[t]);if(!tex)return false;if(whole.has(tex))return true;if(level)return false
  const f=gl.getTexParameter(t,gl.TEXTURE_MIN_FILTER),mips=f!==gl.LINEAR&&f!==gl.NEAREST;whole.add(tex);make(mips?1+Math.floor(Math.log2(max(w,h,d))):1);return true}
 gl.texImage2D=function(...a){const [q,l,f,w,h]=a,t=q>=gl.TEXTURE_CUBE_MAP_POSITIVE_X&&q<=gl.TEXTURE_CUBE_MAP_NEGATIVE_Z?gl.TEXTURE_CUBE_MAP:q;if(a.length<9||a[8]||!room(t,l,w,h,1,n=>gl.texStorage2D(t,n,f,w,h)))two.apply(gl,a)}
 gl.texImage3D=function(...a){const [t,l,f,w,h,d]=a;if(a[9]||!room(t,l,w,h,t===gl.TEXTURE_3D?d:1,n=>gl.texStorage3D(t,n,f,w,h,d)))three.apply(gl,a)}
}
export function target(w,h,o={}){
 const {type=T.HalfFloatType,format=T.RGBAFormat,filter=T.LinearFilter,min:mn,wrap=T.ClampToEdgeWrapping,mips=false,depth=null,count=1}=o
 const rt=new T.WebGLRenderTarget(max(1,w|0),max(1,h|0),{type,format,count,magFilter:filter,minFilter:mn??(mips?T.LinearMipmapLinearFilter:filter),wrapS:wrap,wrapT:wrap,generateMipmaps:mips,depthBuffer:!!depth,depthTexture:depth,stencilBuffer:false,colorSpace:T.NoColorSpace})
 return rt
}
export function depthTexture(w,h,type=T.UnsignedIntType){
 const d=new T.DepthTexture(w,h,type);d.minFilter=d.magFilter=T.NearestFilter;return d
}
export const U=v=>({value:v})
// Asks for a file, and twice more if the line is bad: one lost request must not cost the visitor the whole valley.
export async function ask(url,left=2){
 for(;;left--){
  try{const r=await fetch(url);if(r.ok||left<1||r.status===404)return r}catch(e){if(left<1)throw e}
  await new Promise(k=>setTimeout(k,700))
 }
}
export async function gunzip(url){
 const r=await ask(url);if(!r.ok)throw Error('Cannot load '+url)
 const bytes=new Uint8Array(await r.arrayBuffer())
 if(bytes[0]!==31||bytes[1]!==139)return bytes
 if(typeof DecompressionStream!=='undefined')
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
 return (await import('fflate')).gunzipSync(bytes)
}
export const picture=blob=>createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'})
export async function bitmap(url){
 const r=await ask(url);if(!r.ok)throw Error('Cannot load '+url)
 return picture(await r.blob())
}
// While the set is built the page has to go on answering. breathe() stands between the steps of the work: after 25 ms it lets waiting clicks in, and once
// somebody has touched the page it lets two pictures through as well: one that opens what was asked for, one that shows it. A message instead of a timer, because browsers hold timers back by 4 ms each.
let since=0,touched=false,gate
const turn=()=>new Promise(r=>{gate??=new MessageChannel();gate.port1.onmessage=r;gate.port2.postMessage(0)}),shown=()=>new Promise(r=>{requestAnimationFrame(()=>setTimeout(r));setTimeout(r,120)})
if(globalThis.document)for(const k of ['pointerdown','click','keydown','input'])addEventListener(k,()=>{touched=true},true)
export async function breathe(){
 if(performance.now()-since<25)return
 await turn();while(touched){touched=false;await shown();await shown()}
 since=performance.now()
}
