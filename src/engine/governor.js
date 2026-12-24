// Picks a quality tier for the machine and keeps the picture moving by changing how many pixels are computed. The finished picture always has all
// of its pixels (engine/post.js), so a laptop can afford the full set of models.
import {sat,max,min} from './util.js'
const PROBE=`#version 300 es
precision highp float;out vec4 o;uniform float k;void main(){vec4 v=vec4(gl_FragCoord.xy*.001,k,1.);for(int i=0;i<700;i++){v=fract(v*v.yzwx*1.3+v.wxyz*.7+.11);v+=v.zwxy*.5;}o=v;}`
// Time a fixed amount of shader work. Returns milliseconds for one million pixels, or null when WebGL 2 is missing.
export function measure(){
 const c=document.createElement('canvas');c.width=c.height=16;const g=c.getContext('webgl2',{powerPreference:'high-performance'});if(!g)return null
 const sh=(t,s)=>{const x=g.createShader(t);g.shaderSource(x,s);g.compileShader(x);return x},p=g.createProgram();g.attachShader(p,sh(g.VERTEX_SHADER,'#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}'));g.attachShader(p,sh(g.FRAGMENT_SHADER,PROBE));g.linkProgram(p);g.useProgram(p)
 const t=g.createTexture(),f=g.createFramebuffer(),px=new Uint8Array(4);g.bindTexture(g.TEXTURE_2D,t);g.bindFramebuffer(g.FRAMEBUFFER,f)
 const run=n=>{g.texImage2D(g.TEXTURE_2D,0,g.RGBA,n,n,0,g.RGBA,g.UNSIGNED_BYTE,null);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t,0);g.viewport(0,0,n,n);let best=1e9
  for(let i=0;i<4;i++){const a=performance.now();g.uniform1f(g.getUniformLocation(p,'k'),i*.13);g.drawArrays(g.TRIANGLES,0,3);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);if(i)best=min(best,performance.now()-a);if(best>60)break}return best*1048576/(n*n)}
 let ms=run(128);if(ms<900)ms=run(ms<120?1024:384);g.getExtension('WEBGL_lose_context')?.loseContext();return ms
}
export function pick(ms,{mobile=false,memory=8}={}){
 if(ms===null)return null;let t=ms<3.6?3:ms<18?2:ms<55?1:0;if(mobile)t=min(t,1);if(memory<4)t=min(t,1);return ['low','medium','high','ultra'][t]
}
// Follows the time between pictures. The scale changes in steps and seldom, because every change costs a hitch.
export class Governor{
 constructor({floor=.5,goal=1/48}={}){this.floor=floor;this.goal=goal;this.auto=true;this.start()}
 reset(){this.sum=0;this.n=0;this.good=0}
 start(scale=1){this.scale=scale;this.wait=8;this.from=this.given=null;this.reset()}
 begin(){this.t=performance.now()}
 end(dt,apply){
  if(!this.auto||dt<=0||dt>.24)return;this.sum+=dt;this.n++;if(this.n<36)return;const mean=this.sum/this.n;this.sum=this.n=0
  // Fewer pixels at the same pace: something else sets it, such as a screen or a battery saver that allows thirty pictures a second.
  // Then the pixels are given back, and that pace is the goal until it changes.
  const f=this.from?.goal===this.goal?this.from:null,g=this.given;if(g&&(g.goal!==this.goal||mean<g.mean*.7))this.given=null
  const goal=this.given?this.given.mean:this.goal
  if(mean>goal*1.12&&f&&mean>f.mean*.94&&this.scale<=max(this.floor*1.001,f.scale*.72)){this.given={goal:this.goal,mean};this.from=null;this.good=0;if(this.scale!==f.scale){this.scale=f.scale;apply(this.scale)}}
  else if(mean>goal*1.12&&this.scale>this.floor){if(!f||mean<=f.mean*.94)this.from={mean,scale:this.scale,goal:this.goal};this.scale=max(this.floor,this.scale*sat(Math.sqrt(this.goal/mean)*1.02));this.good=0;this.wait=min(96,this.wait*2);apply(this.scale)}
  // With time to spare the pixels come back, after every fall a little later, so that it does not go up and down
  else if(mean<this.goal*.85&&this.scale<1){if(++this.good>=this.wait){this.good=0;this.scale=min(1,this.scale*1.12);apply(this.scale)}}else this.good=0
 }
}
