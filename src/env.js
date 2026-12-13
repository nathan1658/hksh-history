import {botanics,realTree,planting,skydome,finish} from './studio.js'
import {T,V,ss,lerp,r,random,PI,sin,cos,pick,canvas,tex,geo,mesh,noise,terrainShader,Batch,height,ribbon,pathFinder} from './geo.js'
export function lightScene(renderer,scene,small){
 // Keep the outer district and closer hillside under the same atmospheric perspective.
 T.ShaderChunk.fog_fragment=`
 #ifdef USE_FOG
  float normDistance=max(0.,(vFogDepth-fogNear)/(fogFar-fogNear));
  float attenuation=1.-exp(-1.18*pow(normDistance,1.38));
  gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,attenuation);
 #endif
 `
 scene.fog=new T.Fog(0xbbd0d0,70,370)
 scene.background=new T.Color(0xe0e1cd)
 const sky=skydome(scene)
 const sun=new T.DirectionalLight(0xffe3b5,4.12)
 const hemi=new T.HemisphereLight(0xe2edff,0xc2b098,1.61);scene.add(sun,sun.target,hemi)
 sun.castShadow=true;let sh=sun.shadow
 sh.mapSize.setScalar(small?2048:4096);sh.normalBias=.031;sh.bias=-.000045;sh.radius=2.6;sh.camera.near=.5;sh.camera.far=660
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 let layer=-1
 const dark={value:0}
 function set(p,cam,shot){
  sky.position.copy(cam.position)
  const t=ss(2.64,6,p)
  const d=Math.hypot(...cam.position.toArray())
  scene.fog.near=Math.max(55,d*.93);scene.fog.far=scene.fog.near+lerp(154,698,t)
  scene.fog.color.set(0xc6d8e9).lerp(new T.Color(0xd3d0bf),1-t)
  let z=ss(2.55,6.4,p)*42+9
  const span=73+ss(2.45,6,p)*65
  let day=1-ss(2.4,6,p)
  sun.color.setRGB(1,.926-day*.046,.827-day*.141)
  if(shot){
   const {dusk,hour,t}=shot
   dark.value=dusk
   const elevation=.159+.77*Math.max(0,sin(hour))
   const azimuth=(.54-shot.progress)*1.94-.128
   const warm=Math.pow(1.-Math.max(0,sin(hour)),1.26)
   const h=.57+.43*Math.max(0,sin(hour))
   const fluctuation=(1-.115*Math.pow(.5+.5*cos(t*1.61),3))
   sun.intensity=(5.15-.99*warm)*fluctuation*(1.-dusk)
   sun.color.setRGB(1.,.939-.295*warm,.835-.461*warm)
   hemi.intensity=(1.09+.49*h)*(1-.815*dusk)
   hemi.color.setRGB(.669-.39*dusk,.822-.36*dusk,1.)
   scene.fog.color.lerp(new T.Color(0xf7d0ab),warm*.438)
   scene.fog.color.lerp(new T.Color(0x294362),dusk)
   sky.rotation.y=t*.014
   sky.material.uniforms.lightPhase.value.set(warm,dusk)
   sun.target.position.copy(V(10,-15,z))
   sun.position.copy(sun.target.position).add(V(303*cos(elevation)*sin(azimuth),-303*cos(elevation)*cos(azimuth),303*sin(elevation)))
   const radius=span*.92
   Object.assign(sh.camera,{left:-radius,right:radius,top:radius,bottom:-radius});sh.camera.updateProjectionMatrix()
   layer=null
   return
  }
  if(layer===p)return
  layer=p
  sun.target.position.copy(V(14,-16,z))
  sun.position.copy(sun.target.position).add(V(-200,-145,182))
  Object.assign(sh.camera,{left:-span,right:span,top:span,bottom:-span});sh.camera.updateProjectionMatrix()
 }
 set.dark=dark
 return set
}
export function land(scene){
 const g=new T.PlaneGeometry(1400,1400,200,200);g.rotateX(-PI/2)
 let P=g.attributes.position,C=[],col=new T.Color()
 for(let i=0;i<P.count;i++){
  let x=P.getX(i),y=-P.getZ(i),z=height(x,y)
  P.setY(i,z-.03)
  let c=(x< -72&&y<60)?0x928d74:(y<-62?0x869c53:y>21||x>85?0x526942:0x929a60)
  col.set(c).multiplyScalar(r(.86,1.1));C.push(...col.toArray())
 }
 g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.computeVertexNormals()
 mesh(g,finish(terrainShader(new T.MeshLambertMaterial({vertexColors:true}),.29),'grounds'),scene,false)

}
const olive=[0x69833a,0x879a4c,0x819a42,0x557748,0x2e7146,0x356043,0x52753e,0x91a254,0x52753a]
function tree(b,x,y,z,h,w=h*.33,color=pick(olive)){
 realTree(b,x,y,z,h,w)
 const t=pick([0x694f3a,0x675142,0x504135])
 if(h>2.3&&h<3.6){
  b.cyl(x,y,z+h*.32,h*.017,h*.68,t)
  for(let j=0;j<5;j++){
   let a=r(0,PI*2),u=w*cos(a)*.65,v=w*sin(a)*.65
   b.beam([x,y,z+h*r(.22,.46)],[x+u,y+v,z+h*r(.61,.84)],h*.009,t)
  }
 }
 r(-.2,.2);r(0,6);r(.79,1.14);r(.88,1.17)
}
const tuft=canvas(128)
function aoTexture(){
 const g=tuft.createRadialGradient(64,64,2,64,64,64)
 g.addColorStop(0,'rgba(41,31,15,.86)');g.addColorStop(.45,'rgba(46,39,20,.45)');g.addColorStop(1,'rgba(42,32,21,0)')
 tuft.fillStyle=g;tuft.fillRect(0,0,128,128);return tex(tuft)
}
export const shadowMat=new T.MeshBasicMaterial({map:aoTexture(),transparent:true,depthWrite:false,opacity:.72}),flat=new T.PlaneGeometry(1,1)
export function contact(b,x,y,z,w,d,a=0){b.at(flat,0xffffff,shadowMat,V(x,y,z),[-PI/2,0,a],[w,d,1])}
function palm(b,x,y,z,h){
 const n=12
 for(let j=0;j<n;j++)b.beam([x+.6*(j/n)**2,y,z+h*j/n],[x+.6*((j+1)/n)**2,y,z+h*(j+1)/n],.135+j*.004,j%2?0x816245:0x9b7955)
 for(let j=0;j<20;j++){
  let a=j*2.4,bend=j*.18,l=r(2.6,4.6),c=pick([0x566930,0x7e8d3a,0x61762f,0x476333])
  let f=t=>[x+.6+cos(a)*l*t,y+sin(a)*l*t,z+h+3.3*t-(1.3+bend)*t*t]
  for(let k=1;k<=12;k++){
   let t=k/12,cur=f(t)
   b.beam(f(t-1/12),cur,.031,c)
   for(let q of [-1,1]){
    let dd=(sin(t*PI)*.8+.21)*q
    b.beam(cur,[cur[0]+sin(a)*dd+cos(a)*.36,cur[1]-cos(a)*dd+sin(a)*.36,cur[2]-Math.abs(dd)*r(.68,1.2)],.065,c)
   }
  }
 }
}
export function plants(scene,low){
 botanics();const flora=planting(scene)
 let near=new Batch(),woods=new Batch(),old=new Batch(),side=new Batch(),far=new Batch(),plane=new T.PlaneGeometry(1,1)

 for(let i=0;i< (low?1400:2460);i++){
  let x=r(-380,560),y=r(-160,510)
  if(y<32&&x<119||y<-22&&x<244||y<10&&x>244||x<-65&&y<60)continue
  const h=r(8,23),w=r(6,15),z=height(x,y)
  if(Math.hypot(x,y)<191)tree(woods,x,y,z,h,w)
  else {
   let color=pick(olive)
   realTree(far,x,y,z-1,h*1.43,w*1.46,true)
  }
 }
 for(let i=0;i<261;i++){
  let x=r(-66,185),y=r(35,131)
  if(x<-19&&y<52||x<97&&x>78&&y<15)continue
  tree(woods,x,y,height(x,y),r(6,19),r(3.9,8.41))
 }
 for(let [x,y,h]of [[-24,-13,15],[-20,1,14],[-13,17,19],[38,13,22],[68,5,17],[72,-22,16],[62,-13,16],[52,-6,9],[-16,-27,9],[-10,-17,7],[3,-17,5],[7,-23,4.5],[30,-19,4.2],[41,-20,6.3],[52,-20,7.7],[47,-33,11],[54,-32,8.3],[58,-38,12],[-5,-37,9]]){
  tree(old,x,y,3.12,h,h*r(.26,.39));contact(old,x,y,3.19,h*.88,h*.73)
 }
 for(let [x,y,h]of [[-14,-8,9],[36,-7,11.41],[44,-8,10],[5,-11,7.74],[-17,-13,8]])palm(old,x,y,3.11,h)
 for(let k=0;k<160;k++){
  let x=r(-80,89),y=r(19,49)
  if(x<0&&y<38)continue
  tree(woods,x,y,height(x,y)+1,r(5,17),r(3,7))
 }
 for(let j=0;j<34;j++){
  let x=r(2,70),y=r(-44,-41.5)
  if(x>10&&x<34)continue
  tree(old,x,y,3.05,r(1.1,2.41),r(.75,1.45))
 }
 for(let [x,y,h]of [[-18,20,16],[6,20,19],[33,22,18],[57,18,20],[69,14,19],[76,-5,11],[77,-11,11],[87,-25,15],[113,-40,16]]){
  tree(near,x,y,Math.abs(x)<79&&y<18?3.13:height(x,y),h)
 }
 for(let i=0;i<45;i++){
  let x=r(84,182),y=r(-31,44)
  tree(woods,x,y,height(x,y),r(8,20))
 }
 const railLine=pathFinder(geo.route)
 for(let d=4;d<railLine.lengthM-12;d+=r(11,22)){
  let [x,y]=railLine(d,-10.5)
  if(x>-14&&x<86)continue
  tree(near,x,y,.01,r(5.5,12),r(2.5,4.4))
 }
 for(let i=0;i<82;i++){
  let x=r(-224,-59),y=r(-105,60)
  tree(side,x,y,height(x,y),r(8,23))
 }
 // Layer planting and weathering at human scale
 const flowers=new Batch(), hedges=new Batch(),later=new Batch()
 function petal(x,y,z,s){
  flowers.ball(x,y,z,s*.83,s*.76,s*.97,pick([0x466128,0x527626,0x6b8527]))
  for(let k=0;k<5;k++){
   let a=2.4*k
   flowers.ball(x+s*.64*cos(a),y+s*.57*sin(a),z+s*.74,s*.36,s*.36,s*.33,pick([0xb44929,0xe89647,0xdfc965,0xdf7756,0xffdb94]))
  }
 }
 for(let j=0;j<117;j++){
  let a=j*2.4,l=r(2.34,3.94)
  petal(19+l*cos(a),-32.83+l*sin(a),3.69,r(.14,.33))
 }
 for(let j=0;j<128;j++){
  let x=r(9,44)
  if(x>=17&&x<=26)continue
  petal(x,pick([-21.84,-15.53])+r(-.32,.32),3.33,r(.14,.32))
 }
 for(let [X,Y,W,D]of [[13.5,-18.52,9.4,9.2],[35.9,-18.92,20.4,9.8],[19,-32.83,12.35,11.87],[22,-5,36,11.6],[-3.6,-3.84,25,8.2]]){
  contact(flowers,X,Y,3.096,W,D)
 }
 for(let j=0;j<90;j++){
  let x=r(-19,69)
  if((x<36&&x>8)||x<5&&x>-12)continue
  let y=-5.5+Math.min(0,x)*.3
  tree(hedges,x,y,3.1,r(1.17,2.7),r(.5,1.45))
 }
 for(let [u,v] of [[-11.25,-24],[-6,-13],[9.45,-13],[29,-13],[43,-11.2],[59,-11.3],[4,-35],[-16,-24],[-18,-8]]){
  for(let k=0;k<3;k++){
   let x=u+k*.48,y=v-.15*k
   let w=.74
   hedges.box(x,y,3.53,w,w,.88,0xa88764)
   tree(hedges,x,y,3.89,r(1.27,1.95),.55)
  }
 }
 for(let i=0;i<4;i++){
  let x=22+13*i
  later.box(x,-44.88,4.81,4.3,1.48,.78,0xbfbaa7)
  for(let j=0;j<5;j++)tree(later,x-1.78+j*.87,-44.87,5.15,r(1,1.85),.74)
 }
 for(let j=0;j<540;j++){
  let x=r(82,385),y=r(-38,237)
  if(x<107&&y<27||x>208&&y<-28)continue
  tree(woods,x,y,height(x,y),r(5,19),r(4,9.8))
 }
 const flowersGroup=flowers.put(scene),garden=hedges.put(scene),grown=later.put(scene)
 near.put(scene);woods.put(scene,false,true);far.put(scene,false,false)
 const early=old.put(scene),trees=side.put(scene)
 return p=>{
  flora(p);flowersGroup.visible=p<2.62;garden.visible=p<2.59;grown.visible=p>3.35
  flowersGroup.scale.y=Math.max(.001,1-ss(2.46,2.62,p))
  garden.scale.y=Math.max(.001,1-ss(2.4,2.59,p));grown.scale.y=Math.max(.001,ss(3.35,3.61,p))
  early.scale.y=Math.max(.001,1-ss(2.34,2.71,p));early.visible=p<2.71;trees.visible=p<3.8;trees.scale.y=Math.max(.001,1-ss(2,3.8,p))}
}
