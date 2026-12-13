import {images} from './studio.js'
import {T,ss,mesh,canvas,tex,PI,sin,cos,Batch,height,r,pick} from './geo.js'
import survey from './blocks.json'
function surface(type){
 if(type===0||type===1){
  const map=images.apartments
  map.repeat.set(1,8/7)
  const m=new T.MeshLambertMaterial({map,vertexColors:true})
  m.color.multiplyScalar(1.38)
  return m
 }
 const c=canvas(1024)
 c.fillStyle='#eae8e4';c.fillRect(0,0,1024,1024)
 for(let j=0;j<8;j++)for(let i=0;i<8;i++){
  c.save();c.translate(i*128,j*128)
  c.fillStyle='rgba(35,42,49,0.14)';c.fillRect(0,0,128,9);c.fillRect(0,0,4,128)
  let w=type===1?110:96
  let g=c.createLinearGradient(0,19,0,114)
  g.addColorStop(0,'#354652');g.addColorStop(1,pick(['#7c888b','#adac9f','#637479','#879597']))
  c.fillStyle='#867d73';c.fillRect(8,14,w,83)
  c.fillStyle=g;c.fillRect(12,19,w-8,74)
  if(r(0,1)<.64){c.fillStyle='rgba(210,200,178,.44)';c.fillRect(13,22,r(16,45),68)}
  c.fillStyle='#ced0c9'
  for(let j=1;j<4;j++)c.fillRect(10+j*(w-4)/4,16,2,81)
  c.fillRect(10,40,w-4,2)
  c.fillStyle='#a39f97';c.fillRect(4,98,120,6);c.fillStyle='#f7f7ed';c.fillRect(4,98,120,3)
  for(let u=0;u<40;u++){c.fillStyle='rgba(78,60,42,.025)';c.fillRect(r(3,124),101,r(1,9),r(1,27))}
  if(type!==2&&r(0,1)<.63){
   let x=r(16,65)
   c.fillStyle='#9c968f';c.fillRect(x-4,96,48,29)
   c.fillStyle='#e5e2d2';c.fillRect(x,92,44,29)
   c.fillStyle='#545d5a';c.fillRect(x+30,96,10,21)
   c.beginPath();c.arc(x+15,106,11,0,2*PI);c.fill()
   c.fillStyle='#b5b2ae';for(let k=0;k<6;k++)c.fillRect(x+4,98+k*3,23,1.1)
  }
  c.restore()
 }
 let t=tex(c);t.wrapS=t.wrapT=T.RepeatWrapping;return new T.MeshLambertMaterial({map:t,vertexColors:true})
}
function batchGeo(){
 const P=[],I=[],C=[],UV=[]
 return {quad(x,y,X,Y,z,h,u,v,c){
  let i=P.length/3
  P.push(x,z,-y,X,z,-Y,X,h,-Y,x,h,-y);I.push(i,i+1,i+2,i,i+2,i+3)
  for(let j=0;j<4;j++)C.push(c.r,c.g,c.b)
  UV.push(0,0,u,0,u,v,0,v)
 },put(group,m){
  if(!P.length)return
  let g=new T.BufferGeometry()
  for(let [key,data,size]of [['position',P,3],['uv',UV,2],['color',C,3]])g.setAttribute(key,new T.Float32BufferAttribute(data,size))
  g.setIndex(I);g.computeVertexNormals();mesh(g,m,group)
 }}
}
export function neighbours(scene){
 const mats=[0,1,2].map(surface), epochs=Array.from({length:6},()=>({walls:mats.map(batchGeo),b:new Batch(),group:new T.Group()}))
 const c=new T.Color(),old=new Batch()
 const hues=[0xf1e3da,0xd5c3b9,0xf5f2dd,0xc7c2b2,0xf4d3c7,0xc7d4d5,0xc5b4aa,0xf3f0e7]
 for(let [id,[name,lo,hi,floors,loop]]of Object.entries(survey.blocks)){
  if(name.includes('李樹')||name==='養和醫院'||name==='中院'||name==='印度廟'||!hi||hi-lo<1.4)continue
  let x=0,y=0
  for(let [u,v]of loop){x+=u/loop.length;y+=v/loop.length}
  const portrait=hi>300,round=name==='怡豐大廈',low=hi<40,shop=lo<14&&hi<23
  const age=portrait?5:round?1:low?0:hi>70?3:2
  const {walls,b,group}=epochs[age]
  let base=lo-8.1,top=hi-8.1,H=top-base,n=Math.max(1,Math.round(floors||H/3.15))
  let col=round?0xd6d6db:name==='永光苑'?0xd18b77:portrait?0x83aebf:pick(hues)
  const skin=round?1:portrait?2:0,fac=walls[skin],pts=loop.map(q=>new T.Vector2(...q))
  let cap=new T.BufferGeometry()
  cap.setAttribute('position',new T.Float32BufferAttribute(loop.flatMap(([u,v])=>[u,top,-v]),3))
  cap.setIndex(T.ShapeUtils.triangulateShape(pts,[]).flat());cap.computeVertexNormals()
  mesh(cap,new T.MeshLambertMaterial({color:0xb4b1a9,side:T.DoubleSide}),group)
  for(let i=0;i<loop.length;i++){
   let [u,v]=loop[i],[U,V]=loop[(i+1)%loop.length],l=Math.hypot(U-u,V-v),a=Math.atan2(V-v,U-u)
   if(l<.08)continue
   const box=(t,z,w,h,depth,o,C)=>b.box(u+t*cos(a)+o*sin(a),v+t*sin(a)-o*cos(a),z,w,depth,h,C,a)
   let W=Math.max(1,Math.round(l/(round?3.58:3.07))),F=H/n
   if((base<7||height(x,y)<base-1)&&!['永光苑','萬壽大廈','翠雅園','鵬麗閣','旭逸閣'].includes(name)&&lo<45||portrait&&lo<150){
    let below=base-Math.min(height(x,y)-4,-1)
    if(below>0)box(l/2,base-below/2,l+.05,below,.21,-.13,0xb6a794)
   }
   if(l<1.65||l<2.7&&H>26&&!round)
    box(l/2,base+H/2,l+.038,H,.12,-.051,col)
   else{
    fac.quad(u,v,U,V,base,top,W/8,n/8,c.set(col))
    if(l>5&&Math.hypot(x,y)<126){
     for(let j=0;j<W;j+=round?1:2)box(j*l/W,base+H/2,.26,H+.34,.38,.03,round?0xebe5e1:col)
     for(let k=0;k<n;k++){
      if(k%3===0||round)box(l/2,base+k*F+.11,l+.12,.19,.37,.07,round?0xededec:0xe4ded6)
      if(round||name==='永光苑'){
       box(l/2,base+k*F+.63,l,.82,.19,.15,round?0x938798:0xab6e61)
       for(let j=1;j<=W;j+=2){
        const t=(j-.32)*l/W
        box(t,base+k*F+.88,.93,.53,.64,.37,0xdfdad4)
        box(t,base+k*F+.88,.76,.35,.09,.72,0x666865)
       }
      }
     }
     if(round||shop||low&&base<5){
      box(l/2,base+3.28,l,.74,.82,.35,round?0x273338:0x674040)
      box(l/2,base+1.43,l,2.89,.37,.12,0x3f4b50)
      for(let j=0;j<W;j++)box(l*j/W,base+1.44,.17,2.92,.46,.19,0xc2bfaf)
     }
    }
   }
   box(l/2,top+.28,l+.03,.66,.26,0,0xd7d7d2)
  }
  if(Math.hypot(x,y)<170){
   b.box(x,y,top+1.24,4.78,4.37,2.4,col)
   b.box(x,y,top+2.49,5.1,4.72,.16,0xdedddc)
   b.cyl(x-2.2,y+2.29,top+1.04,1.09,2.09,0x85827f)
   if(base<7&&x<-53&&y>-91){
    let h=r(5.5,10)
    old.box(x,y,h*.5,9,7,h,0xe7ccb3)
    for(let k=0;k<5;k++)old.box(x,y,h+.31*k,10-k*1.38,8-k*.94,.38,0x975534)
    for(let j=-1;j<=1;j++)old.box(x+j*2.45,y-3.54,h*.72,1.43,.176,1.74,0x3e5147)
   }
  }
 }
 for(let {group,b,walls}of epochs){walls.forEach((w,i)=>w.put(group,mats[i]));b.put(group);scene.add(group)}
 const former=old.put(scene)
 return p=>{
  former.visible=p<3.5;former.scale.y=Math.max(.001,1-ss(2.54,3.51,p))
  for(let i=0;i<epochs.length;i++){
   let t=ss(2.29+.54*i,3.46+.54*i,p)
   epochs[i].group.visible=t>.001;epochs[i].group.scale.y=Math.max(.001,t)
  }
 }
}
