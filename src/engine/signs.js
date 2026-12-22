// Lettering. Text is drawn once into a canvas atlas and every sign is a quad that samples it, so the hospital's name,
// a tram number and a shop board all cost the same two triangles. Raised letters are a few stacked copies.
import {T,U,max,min} from './util.js'
const {ceil}=Math
const STACK={serif:"'HKSH Serif','Noto Serif CJK HK','Noto Serif CJK TC','Noto Serif HK','Songti TC',serif",sans:"'HKSH Sans','Noto Sans CJK HK','Noto Sans CJK TC','Noto Sans HK','PingFang HK',sans-serif",
 roman:"'HKSH Roman','HKSH Serif','Noto Serif CJK HK',Georgia,serif",grotesk:"'HKSH Sans','Noto Sans CJK HK',Arial,sans-serif"}
const FILES={'HKSH Serif':'sign-serif.woff2','HKSH Sans':'sign-sans.woff2','HKSH Roman':'sign-roman.woff2'}
// Artwork is laid out for a 4096 atlas; smaller atlases keep the same layout at a lower resolution.
export class Signs{
 constructor(engine,{size=engine.tier.signs||2048}={}){
  this.engine=engine;this.size=size;this.k=size/4096;const c=this.canvas=document.createElement('canvas');c.width=c.height=size;this.g=c.getContext('2d',{willReadFrequently:false})
  this.rows=[];this.y=2;this.cache=new Map();this.used={serif:new Set(),sans:new Set(),roman:new Set(),grotesk:new Set()}
  const t=this.tex=new T.CanvasTexture(c);t.flipY=false;t.premultiplyAlpha=true;t.colorSpace=T.SRGBColorSpace;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=min(8,engine.r.capabilities.getMaxAnisotropy())
 }
 // Load the lettering fonts before anything is drawn. Missing files fall back to the reader's own fonts.
 static async fonts(base=''){
  await Promise.all(Object.entries(FILES).map(async([n,f])=>{try{const h=await fetch(base+'fonts/'+f);if(!h.ok)return;const F=new FontFace(n,await h.arrayBuffer());await F.load();document.fonts.add(F)}catch{}}))
 }
 room(w,h){
  w=ceil(w)+4;h=ceil(h)+4;if(w>this.size)return null
  let r=this.rows.find(r=>r.h>=h&&r.h<h*1.35&&r.x+w<=this.size)
  if(!r&&this.y+h>this.size)r=this.rows.find(r=>r.h>=h&&r.x+w<=this.size)
  if(!r){if(this.y+h>this.size)return null;r={x:0,y:this.y,h};this.rows.push(r);this.y+=h}
  const p={x:r.x+2,y:r.y+2};r.x+=w;return p
 }
 // Custom artwork: fn(g,w,h) draws in a w by h pixel box.
 draw(key,w,h,fn){
  if(this.cache.has(key))return this.cache.get(key);let k=this.k,at=this.room(w*k,h*k);while(!at&&k>.02){k*=.7;at=this.room(w*k,h*k)}
  if(!at){console.warn('Sign atlas is full');return {u0:0,v0:0,u1:0,v1:0,aspect:w/h}}if(k<this.k*.6)console.warn('Sign atlas is nearly full, drawn small:',key.slice(0,60))
  const {x,y}=at,g=this.g;g.save();g.translate(x,y);g.scale(k,k);g.beginPath();g.rect(0,0,w,h);g.clip();fn(g,w,h);g.restore();this.tex.needsUpdate=true
  const s=this.size,e={u0:x/s,v0:y/s,u1:(x+w*k)/s,v1:(y+h*k)/s,aspect:w/h};this.cache.set(key,e);return e
 }
 // One or more lines of text. back paints a board behind it; without it the letters are cut out.
 text(str,{font='serif',weight=700,size=88,colour='#ffffff',back=null,padX=.14,padY=.1,gap=0,lead=1.14,align='center',vertical=false,border=null,stretch=1}={}){
  const key=JSON.stringify([str,font,weight,size,colour,back,padX,padY,gap,lead,align,vertical,border,stretch]);if(this.cache.has(key))return this.cache.get(key)
  for(const c of str)this.used[font]?.add(c);const g=this.g,face=`${weight} ${size}px ${STACK[font]||font}`,L=str.split('\n'),px=padX*size,py=padY*size
  g.font=face;const wide=s=>{let w=0;for(const c of s)w+=g.measureText(c).width+gap*size;return (gap?w-gap*size:g.measureText(s).width)*stretch}
  const w=vertical?L.length*size*lead+px*2:max(...L.map(wide))+px*2,h=vertical?max(...L.map(s=>[...s].length))*size*(1.04+gap)+py*2:L.length*size*lead+py*2
  return this.draw(key,ceil(w),ceil(h),(g,W,H)=>{
   if(back){g.fillStyle=back;g.fillRect(0,0,W,H)}if(border){g.strokeStyle=border;g.lineWidth=size*.05;g.strokeRect(size*.07,size*.07,W-size*.14,H-size*.14)}
   g.font=face;g.fillStyle=colour;g.textBaseline='middle';g.textAlign='left'
   L.forEach((s,i)=>{
    if(vertical){g.textAlign='center';const x=W-px-(i+.5)*size*lead;[...s].forEach((c,j)=>g.fillText(c,x,py+(j+.53)*size*(1.04+gap)));return}
    const y=py+(i+.53)*size*lead,lw=wide(s);let x=align==='left'?px:align==='right'?W-px-lw:(W-lw)/2;g.save();g.translate(x,y);g.scale(stretch,1)
    if(!gap)g.fillText(s,0,0);else{let q=0;for(const c of s){g.fillText(c,q,0);q+=g.measureText(c).width+gap*size}}g.restore()})
  })
 }
 // The shared lit material. Tint multiplies the artwork; the tint's alpha is how strongly the sign glows after dark.
 material(o={}){
  return this.engine.material({name:'signs',uniforms:{tSign:U(this.tex),...o.uniforms},assembled:!!o.assembled,side:o.side,shadowSide:o.shadowSide,
   cut:'uniform sampler2D tSign;void cut(){if(texture(tSign,vUv).a<.5)discard;}',
   surface:`uniform sampler2D tSign;void surface(inout Surf s){vec4 t=texture(tSign,vUv);if(t.a<.5)discard;t.rgb/=t.a;vec3 c=t.rgb*vTint.rgb*vTint.rgb;float g=float(vM)/255.;s.alb=clamp(c,vec3(.01),vec3(.9));s.rough=.46;s.f0=.045;s.emit=c*g*(.06+uScene.y)*2.6*uEmit;}`})
 }
}
