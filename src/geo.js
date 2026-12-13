import * as T from 'three';
import geo from './map.json'
export {T,geo}
export const V=(x,y,z)=>new T.Vector3(x,z,-y), PI=Math.PI, {cos,sin}=Math,clip=x=>Math.min(1,Math.max(0,x)),lerp=(x,y,t)=>x+(y-x)*t,ss=(a,b,x)=>{let r=clip((x-a)/(b-a));return r*r*(3-2*r)}
export let seed=38299
export function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
export const r=(a,b)=>lerp(a,b,random()), pick=a=>a[Math.floor(random()*a.length)]
export function height(x,y){
 let u=Math.min(199.99,Math.max(0,x/7+100)),v=Math.min(199.99,Math.max(0,y/7+100)),i=u|0,j=v|0,h=geo.heights
 return lerp(lerp(h[j][i],h[j][i+1],u-i),lerp(h[j+1][i],h[j+1][i+1],u-i),v-j)
}
export function canvas(w,h=w){let el=document.createElement('canvas');el.width=w;el.height=h;return el.getContext('2d')}
export function tex(c,srgb=true){const m=new T.CanvasTexture(c.canvas);m.anisotropy=4;if(srgb)m.colorSpace=T.SRGBColorSpace;return m}
export function noiseMap(){
 let ctx=canvas(512),px=ctx.createImageData(512,512)
 for(let i=0;i<px.data.length;i+=4){
  const v=r(100,250);px.data.set([v,v,v,255],i)
 }
 ctx.putImageData(px,0,0)
 const t=tex(ctx,false);t.wrapS=t.wrapT=T.RepeatWrapping;return t
}
export const noise=noiseMap()
export function terrainShader(m,amt=.13,glass=false){
 m.onBeforeCompile=(s)=>{
  s.uniforms.speckle={value:noise}
  s.vertexShader='varying vec3 wp;\n'+s.vertexShader.replace('#include <project_vertex>',`
   vec4 temp=vec4(transformed,1.);
   #ifdef USE_INSTANCING
   temp=instanceMatrix*temp;
   #endif
   wp=(modelMatrix*temp).xyz;
   #include <project_vertex>`)
  s.fragmentShader='uniform sampler2D speckle; varying vec3 wp;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 gv=wp.xz+wp.y*vec2(.56,.82);
   float grain=texture2D(speckle,gv*.049).r-.686;
   float mottled=texture2D(speckle,gv*.0006).r-.686;
   float fine=texture2D(speckle,gv*.004).r-.686;
   diffuseColor.rgb*=1.+(grain*1.55+fine*.31+mottled*.29)*${amt.toFixed(3)};
  `).replace('#include <opaque_fragment>',glass?`
   vec3 viewRay=normalize(wp-cameraPosition);
   vec3 R=reflect(viewRay,inverseTransformDirection(normal,viewMatrix));
   vec2 vUv2=R.xz+vec2(R.y*.5,R.y);
   float cloud=texture2D(speckle,vUv2*.013).r+texture2D(speckle,vUv2*.036).r*.31;
   float sky=smoothstep(-.10,.4,R.y+.15*(cloud-.5));
   vec3 env=mix(vec3(.081,.136,.14),vec3(.57,.77,.86),sky);
   float fres=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
   outgoingLight=mix(outgoingLight*vec3(.82,1.04,1.12),env*(.52+.42*cloud),.08+.29*fres+.075*sky);
   #include <opaque_fragment>`:'#include <opaque_fragment>')
 }
 m.customProgramCacheKey=()=>`hk${amt}-${glass}`
 return m
}
export function mesh(geometry,material,parent,cast=true,receive=true){let o=new T.Mesh(geometry,material);o.castShadow=cast;o.receiveShadow=receive;parent?.add(o);return o}
const cube=new T.BoxGeometry(1,1,1),tubeGeo=new T.CylinderGeometry(1,1,1,8),sphereGeo=new T.SphereGeometry(1,12,8),up=new T.Vector3(0,1,0)
export const whiteMat=new T.MeshLambertMaterial()
const o=new T.Object3D(),col=new T.Color()
export class Batch{
 constructor(){this.map=new Map()}
 add(g,c,mat=whiteMat){
  if(!this.map.has(g))this.map.set(g,new Map())
  const kinds=this.map.get(g)
  if(!kinds.has(mat))kinds.set(mat,[])
  o.updateMatrix();kinds.get(mat).push([o.matrix.clone(),col.set(c).clone()])
 }
 box(x,y,z,w,d,h,c,a=0,mat){
  o.position.set(x,z,-y);o.rotation.set(0,a,0);o.scale.set(w,h,d);this.add(cube,c,mat)
 }
 ball(x,y,z,w,d,h,c,a=0,mat){o.position.set(x,z,-y);o.rotation.set(0,a,0);o.scale.set(w,h,d);this.add(sphereGeo,c,mat)}
 cyl(x,y,z,R,h,c,mat){o.position.set(x,z,-y);o.rotation.set(0,0,0);o.scale.set(R,h,R);this.add(tubeGeo,c,mat)}
 beam(a,b,r,c,mat){const u=V(...a),v=V(...b);o.position.copy(u).lerp(v,.5);o.scale.set(r,u.distanceTo(v),r);o.quaternion.setFromUnitVectors(up,v.sub(u).normalize());this.add(tubeGeo,c,mat)}
 line(x,y,X,Y,z,w,h,c,mat){this.box((x+X)/2,(y+Y)/2,z,Math.hypot(x-X,y-Y)+.05,w,h,c,Math.atan2(Y-y,X-x),mat)}
 at(g,c,mat,pos,rot,size){o.position.copy(pos);o.rotation.set(...rot);o.scale.set(...size);this.add(g,c,mat)}
 put(parent,cast=true,receive=true){
  let group=new T.Group()
  for(let [g,kinds] of this.map)for(let [m,parts] of kinds){
   const ins=new T.InstancedMesh(g,m,parts.length)
   parts.forEach(([transform,tint],i)=>{ins.setMatrixAt(i,transform);ins.setColorAt(i,tint)})
   ins.castShadow=cast;ins.receiveShadow=receive;group.add(ins)
  }
  parent?.add(group);return group
 }
}
export function titlePlane(parent,txt,w,h,x,y,z,bg,fg,a=0,font='serif',reverse=false){
 const ctx=canvas(Math.round(184*w/h),184);ctx.fillStyle=bg;ctx.fillRect(0,0,ctx.canvas.width,184)
 ctx.strokeStyle=fg;ctx.lineWidth=3;ctx.strokeRect(8,8,ctx.canvas.width-16,168);ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 119px '+font;ctx.fillStyle=fg
 ctx.fillText(reverse?[...txt].reverse().join(''):txt,ctx.canvas.width/2,98,ctx.canvas.width-48)
 const m=mesh(new T.PlaneGeometry(w,h),new T.MeshLambertMaterial({map:tex(ctx)}),parent,false)
 m.position.copy(V(x,y,z));m.rotation.y=a;return m
}
export function ribbon(parent,pts,width,z,c,mat=null,lift=false,offset=0){
 let p=[],ind=[],uv=[],l=0
 for(let i=0;i<pts.length;i++){
  let a=pts[Math.max(0,i-1)],b=pts[Math.min(i+1,pts.length-1)],d=Math.atan2(b[1]-a[1],b[0]-a[0])
  if(i)l+=Math.hypot(pts[i][0]-a[0],pts[i][1]-a[1])
  for(let j of [-1,1]){let x=pts[i][0]-sin(d)*(j*width*.5+offset),y=pts[i][1]+cos(d)*(j*width*.5+offset);p.push(x,z+(lift?height(x,y):0),-y);uv.push(l/5,(j+1)*width/10)}
  const k=i*2;if(i)ind.push(k-2,k,k-1,k-1,k,k+1)
 }
 const g=new T.BufferGeometry();g.setIndex(ind);g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals()
 return mesh(g,mat||new T.MeshLambertMaterial({color:c}),parent,false)
}
export function pathFinder(pts){
 let paths=[],l=0
 for(let k=1;k<pts.length;k++){let [x,y]=pts[k-1],[X,Y]=pts[k],d=Math.hypot(X-x,Y-y)
  if(d<.02)continue
  paths.push({x,y,X,Y,start:l,end:l+d,d,angle:Math.atan2(Y-y,X-x)});l+=d
 }
 function sample(t,dy=0){t=(((t%l)+l)%l);let s=paths.find(q=>q.end>=t)||paths[0],i=(t-s.start)/s.d;return [lerp(s.x,s.X,i)-sin(s.angle)*dy,lerp(s.y,s.Y,i)+cos(s.angle)*dy,s.angle]}
 sample.lengthM=l;return sample
}
