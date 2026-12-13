import {castMembers} from './figures.js'
import {saloon} from './arrival.js'
import {finish,images} from './studio.js'
import {frontage,roadZ} from './groundwork.js'
import {neighbours} from './neighbours.js'
import {T,V,ss,lerp,r,random,PI,sin,cos,pick,canvas,tex,geo,mesh,terrainShader,Batch,height,ribbon,pathFinder,titlePlane} from './geo.js'
import {contact} from './env.js'
export function streets(scene){
 const b=new Batch(),m=new Batch()
 const paving=finish(terrainShader(new T.MeshLambertMaterial({color:0xc2bfaf}),.22),'street')
 const ground=finish(terrainShader(new T.MeshLambertMaterial({color:0x998673}),.14),'street')
 let rts=geo.route,s=pathFinder(rts)
 for(let [name,p,w] of geo.roads){
  if(name==='黃泥涌道'&&p[0][0]>-50&&p[0][0]<151)continue
  if(w<4&&Math.hypot(...p[0])<75)continue
  for(let i=1;i<p.length;i++){
   let [x,y]=p[i-1],[X,Y]=p[i];if(Math.hypot(x,y)>270)continue
   const h=(height(x,y)+height(X,Y))/2
   if(h>3) continue
   b.line(x,y,X,Y,h-.02,w+2.31,.13,0xbaa88e)
   b.line(x,y,X,Y,h+.043,w,.077,0xfff7ec,ground)
  }
 }
 ribbon(scene,rts,20.9,.09,null,paving,false,.35)
 ribbon(scene,rts,15.5,.117,null,ground,false,.48)
 const rail=pathFinder(rts)
 for(let off of [-.535,.535]){
  ribbon(scene,rts,.22,.14,0x403e39,null,false,off)
  ribbon(scene,rts,.071,.163,0xcab992,null,false,off)
 }
 for(let o of [-7.4,8.32]){
  ribbon(scene,rts,.24,.157,0xe4dcc1,null,false,o)
  for(let i=0;i<rts.length-1;i++){
   let [x,y]=rts[i],[X,Y]=rts[i+1],d=Math.atan2(Y-y,X-x)
   b.line(x-sin(d)*o,y+cos(d)*o,X-sin(d)*o,Y+cos(d)*o,.16,.22,.14,0xcfc4ac)
  }
 }
 for(let k=0;k<2;k++){
  let t=k===0?-.69:.69
  for(let i=3;i<rail.lengthM-10;i+=7.62){
   let [x,y,d]=rail(i,3.97*t)
   m.box(x,y,.158,3.85,.123,.033,0xe5dbc5,d)
  }
 }
 for(let o of [-6.96,7.8])for(let i=0;i<rts.length-1;i++){
  let [x,y]=rts[i],[X,Y]=rts[i+1],d=Math.atan2(Y-y,X-x)
  m.line(x-sin(d)*o,y+cos(d)*o,X-sin(d)*o,Y+cos(d)*o,.143,.148,.03,0xe5bb57)
 }
 const wire=0x3f4338
 for(let d=3;d<rail.lengthM-25;d+=22){
  let [x,y,D]=rail(d,-8.06),[u,v]=rail(d,9.22)
  b.cyl(x,y,3.68,.095,7.35,wire);b.cyl(x,y,.612,.162,1.18,wire)
  b.cyl(u,v,3.6,.093,7.21,wire)
  b.beam([x,y,6.78],[u,v,6.78],.008,wire)
  b.beam([u,v,6.45],[u+sin(D)*2,v-cos(D)*2,6.76],.068,wire)
  b.ball(u+sin(D)*2,v-cos(D)*2,6.72,.41,.25,.139,0x605a4c,D)
  b.ball(u+sin(D)*2,v-cos(D)*2,6.61,.27,.215,.13,0xf5e9cb,D)
  for(let j=0;j<2;j++){
   let v1=rail(d+j*11),v2=rail(d+(j+1)*11)
   b.beam([v1[0],v1[1],6.76-j*.15],[v2[0],v2[1],6.61+j*.15],.010,0x494534)
  }
 }
 for(let offset of [-12.6,-18,-42,-51]){
  for(let t=1;t<rail.lengthM-3;t+=3.24){
   let [x,y,d]=rail(t,offset),[X,Y]=rail(t+3.24,offset)
   b.cyl(x,y,.65,.065,1.3,0xf3edd7)
   for(let z of [1.25,.63])b.line(x,y,X,Y,z,.12,.095,0xf1ecd8)
  }
 }
 ribbon(scene,rts,27,.05,null,terrainShader(new T.MeshLambertMaterial({color:0x809f43}),.4),false,-30.31)
 ribbon(scene,rts,8.1,.05,null,terrainShader(new T.MeshLambertMaterial({color:0xb0946e}),.39),false,-46.5)
 for(let off=-39;off< -15;off+=5.35)ribbon(scene,rts,2.76,.063,0x86a549,null,false,off)
 for(let x=0;x<8;x++){m.box(8.77+x*.55,-55.73-x*.29,.184,.271,7,.042,0xf8e1aa,-.45)}
 for(let i=0;i<13;i++){
  let [x,y,d]=rail(3+i*28,-53)
  m.cyl(x,y,12,.11,24,0xc7c4b7)
  m.box(x,y,24,5.4,.6,2.64,0x7e817d,d)
  for(let j=-2;j<3;j++)for(let k of [-1,1]) m.box(x+j*cos(d)-sin(d)*.41,y+j*sin(d)+cos(d)*.41,24+k*.66,.85,.22,.98,0xd8ded3,d)
 }
 b.put(scene);let mods=m.put(scene),boundary=frontage(scene,car)
 return p=>{boundary(p);ground.color.set(0xa18a70).lerp(new T.Color(0x57595d),ss(.88,3.4,p));mods.visible=p>2.85;mods.scale.y=Math.max(.001,ss(2.85,3.62,p))}
}
function facade(v){
 const c=canvas(512,1024)
 c.fillStyle=['#dfdacf','#f5e5d6','#d6cfc4'][v];c.fillRect(0,0,512,1024)
 for(let j=0;j<8;j++)for(let i=0;i<4;i++){
  let x=i*128,y=j*128
  c.fillStyle='#b2a79d';c.fillRect(x,y+123,128,5)
  c.fillStyle='#f9f0e6';c.fillRect(x,y+118,128,4)
  c.fillStyle='#a89783';c.fillRect(x+13,y+15,103,79)
  c.fillStyle=pick(['#54636a','#485862','#7b8c90','#817e73','#687679'])
  c.fillRect(x+18,y+21,92,66)
  c.fillStyle='rgba(23,25,29,.25)';c.fillRect(x+18,y+21,92,17)
  if(random()>.3){c.fillStyle='#c5bba9';c.fillRect(x+19,y+22,r(11,52),64)}
  c.fillStyle='#d9d4cc';c.fillRect(x+62,y+19,3,69);c.fillRect(x+17,y+36,93,3)
  c.fillStyle='#faf5e8';c.fillRect(x+13,y+91,104,4)
  if(random()>.42){
   c.fillStyle='#928673';c.fillRect(x+68,y+89,42,26)
   c.fillStyle='#d6d5c8';c.fillRect(x+72,y+88,41,23)
   c.fillStyle='#65665c';c.beginPath();c.arc(x+87,y+99,9,0,PI*2);c.fill()
  }
 }
 let map=tex(c);map.wrapS=map.wrapT=T.RepeatWrapping
 const mat=new T.MeshLambertMaterial({map})
 mat.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`
  #include <uv_vertex>
  vec3 span=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
  if(abs(normal.y)>.5) vMapUv=vec2(.001);
  else vMapUv=uv*vec2(max(1.,floor((abs(normal.z)>.5?span.x:span.z)/3.2+.5))*.25, max(1.,floor(span.y/3.12+.5))*.125);
 `)}
 return mat
}
export function town(scene){
 const fac=[0,1,2].map(facade),epochs=[[],[],[],[],[]],old=new Batch(),stable=new Batch()
 for(let [x,y,w,d,angle,n] of geo.houses){
  if(Math.hypot(x,y)<189||y>300||x>115&&x<226&&y<80||Math.hypot(x,y)>312||w<3||d<2.2)continue
  const age=Math.floor(r(0,4.99)),near=Math.hypot(x,y)<190
  let yy=height(x,y),base=n*3.14,H=yy+base,b=new Batch()
  const C=pick([0xefddc2,0xf6dbce,0xc1d3cb,0xf6ecd9,0xe0ddd3,0xcbb9ad,0xe0c1ac])
  const layer=pick(fac)
  let fn=(u,a,z,W,D,h,c,m)=>b.box(x+cos(angle)*u-sin(angle)*a,y+sin(angle)*u+cos(angle)*a,z,W,D,h,c,angle,m)
  fn(0,0,yy+base/2,w,d,base,C,layer)
  if(yy>0)fn(0,0,yy/2,w+.5,d+.35,yy,0x998f7a)
  fn(0,0,H+.21,w+.39,d+.42,.42,0xe9e3d8)
  fn(0,.3,H+1.69,w*.36,d*.59,3.3,C)
  fn(0,.3,H+3.28,w*.39,d*.62,.24,0xe9e4d8)
  if(near||random()<.4){
   for(let j of [-1,1]){
    fn(j*w*.45,0,yy+base/2,Math.min(w*.12,2.5),d+.81,base+.9,C)
    if(n>10)fn(j*w*.21,0,yy+base/2,.65,d+1.4,base+.41,C)
   }
   for(let i=2;i<=n;i+=n>15?4:3) fn(0,0,yy+i*3.14,w+.35,d+.66,.26,0xf3ece1)
   for(let i=0;i<3;i++)fn(r(-.4,.4)*w,r(-.3,.3)*d,H+1.3,1.8,1.85,2.62,0xacaaa1)
   if(n>15)fn(-w*.25,.41,H+4,.096,.094,8,0x8e8d84)
  }
  const b0=n<4&&x>77
  for(let [g,map] of b.map)for(let [mat,entries] of map)epochs[b0?0:age].push([g,mat,entries])
  if(near&&(random()<.45||b0)&&x<110){
   let h=3.4*(random()<.49?2:3),W=w*.83,D=d*.82
   old.box(x,y,yy+h/2,W,D,h,0xd9c393,angle,fac[1])
   old.box(x,y,yy+h,.93*w,.89*d,.54,0xa76546,angle)
   for(let t=1;t<5;t++)old.box(x,y,yy+h+t*.33,W-t*.69,D*(1-.161*t),.45,0xaa5b3e,angle)
  }
 }
 let layers=epochs.map(chunks=>{
  let b=new Batch()
  for(let [g,mat,entries]of chunks){if(!b.map.has(g))b.map.set(g,new Map());let k=b.map.get(g);if(!k.has(mat))k.set(mat,[]);k.get(mat).push(...entries)}
  return b.put(scene)
 })
 const pioneer=old.put(scene),nearby=neighbours(scene)
 return p=>{
  nearby(p)
  layers.forEach((o,i)=>{let n=ss(2.35+i*.54,3.66+i*.68,p);o.visible=n>.005;o.scale.y=Math.max(.001,n)})
  pioneer.scale.y=Math.max(.001,1-ss(2.46,3.65,p));pioneer.visible=p<3.65
 }
}
const tire=0x222225,ivory=0xefe2bf,bronze=0xaf8346,windowColor=0x384948
function wheel(b,x,y,z,rad,early){
 b.beam([x,y-.114,z],[x,y+.114,z],rad,tire)
 b.beam([x,y-.126,z],[x,y+.126,z],rad*.65,early?0x845b36:0xaaa392)
 b.beam([x,y-.138,z],[x,y+.138,z],rad*.29,early?bronze:0x4c4b48)
}
export function car(year,i){
 let b=new Batch(),early=year===0,mid=year===1,w=early?1.49:1.79
 let taxi=year===2&&i%3===0
 let color=early?pick([0x302c29,0x303434,0x482e21,0x342623]):mid?pick([0x688277,0x445b56,0x313c42,0xb8ac89]):taxi?0xcf2f28:pick([0x464b4c,0xc1bba6,0x34444b,0xe1e2d9,0x464948])
 if(!early)return saloon(color,taxi,mid)
 if(early)b.box(0,0,.5,3.95,w,.39,color)
 if(early){
  b.box(-.49,0,1.03,2.48,1.46,.79,color);b.box(1.25,0,.98,1.41,1.26,.81,color)
  b.box(-.49,0,1.56,2.36,1.38,.72,windowColor);b.box(-.49,0,1.98,2.64,1.53,.19,tire)
  b.box(1.97,0,1,.11,1.04,.76,bronze);b.box(2.031,0,.99,.05,.9,.64,tire)
  for(let k=-4;k<5;k++)b.box(2.061,k*.09,.99,.036,.021,.61,bronze)
  for(let j of [-1,1]){
   b.box(0,.79*j,.46,3.65,.24,.15,tire)
   for(let k of [-1.67,-.42,.67])b.box(k,.701*j,1.64,.092,.116,.62,color)
   b.ball(1.88,.634*j,1.2,.156,.156,.156,ivory)
   for(let k of [-1.32,1.36])b.ball(k,.782*j,.898,.66,.229,.125,tire)
  }
 }
 for(let x of [-1.39,1.36])for(let y of [-w/2,w/2])wheel(b,x,y,early?.466:.366,early?.45:.36,early)
 for(let j of [-1,1])b.box(j*(early?2.08:2.24),0,.5,.15,w+.09,.115,0xb6af99)
 contact(b,0,0,.029,6.64,3.05)
 const auto=b.put()
 return auto
}
export function tram(style){
 let b=new Batch(),color=[0x264839,0x144935,0x14634f][style],frame=style===0?0x6a452c:color
 b.box(0,0,.481,7.61,1.73,.71,tire)
 for(let k of [-2,2])for(let j of [-.77,.77])wheel(b,k,j,.34,.34,false)
 for(let i=0;i<2;i++){
  const z=.71+i*2.04
  b.box(0,0,z+.46,9.12,2.22,.95,i&&style===0?0x876340:color)
  if(!(i&&style===0))b.box(0,0,z+1.45,8.94,2.1,1.03,0x3e4d47)
  else for(let k=0;k<7;k++)b.box(-3.62+k*1.2,0,z+1.02,.164,1.68,.61,0x654732)
  for(let s of [-1,1]){
   for(let j=0;j<=12;j++)b.box(-4.51+j*.749,s*1.088,z+1.44,.084,.12,1.142,frame)
   for(let j=-1;j<=1;j++)b.box(s*4.53,j*.697,z+1.44,.128,.078,1.13,frame)
   b.box(0,s*1.116,z+.91,9.16,.061,.064,ivory)
   b.box(s*4.54,0,z+.91,.12,2.24,.064,ivory)
   b.box(0,s*1.135,z+.14,9.2,.062,.044,bronze)
  }
  b.box(0,0,z+2.01,9.33,2.36,.155,i===1?ivory:color)
 }
 b.box(0,0,4.9,7.6,1.64,.18,ivory)
 b.beam([1.2,0,5],[-3.84,0,6.63],.045,tire)
 b.beam([-3.84,-.295,6.63],[-3.84,.295,6.63],.079,bronze)
 for(let j of [-1,1]){
  b.box(4.58*j,0,.512,.22,2.23,.146,tire)
  b.ball(4.598*j,0,1.16,.154,.193,.193,ivory)
 }
 contact(b,0,0,.044,14,4.17)
 const t=b.put()
 for(let j of [-1,1])titlePlane(t,'跑 馬 地',1.96,.57,4.61*j,0,2.89,'#233734','#f9df9a',PI/2*j)
 titlePlane(t,'H A P P Y   V A L L E Y',5.67,.565,0,-1.151,3.21,'#23483b','#f2da9a')
 return t
}
function people(scene){
 let count=52
 let persons=[]
 const earlyClothes=[0x39444c,0x404044,0x625447,0xaaa381,0x555d62,0xb9916d,0xeee0c2],skin=[0xc99066,0xd19a7d,0xba835f]
 let route=pathFinder([[-24,-29.76],[-12,-28.49],[19,-28.56],[31,-29.76],[54,-31.51]])
 let routes=[
  [pathFinder([[18,-25],[20,-18],[22,-11]]),3.15],
  [pathFinder([[-4,-22],[-4,-6]]),3.16],
  [pathFinder([[0,-13],[28,-12],[45,-11]]),3.16],
  [route,3.16],
  [pathFinder([[-28,-32],[-14,-36],[0,-37],[12,-41],[68,-42]]),3.29],
  [pathFinder([[-23,-29],[-13,-29],[2,-30],[7,-26],[7,-20]]),3.28],
  [pathFinder(geo.route),.21],
  [pathFinder([[-44,-36.9],[-36,-40.87],[-29,-41.59],[-18,-44.53],[-5,-48.15],[21,-49.74],[43,-49.8]]),.31],
  [pathFinder([[-54.3,-25.7],[-53.9,-32.5],[-47.1,-35.23],[-35.8,-41.1]]),.25]
 ]
 for(let i=0;i<count;i++){
  let [fn,z]=routes[i<4?0:i<7?1:i<11?2:i<17?3:i<23?4:i<29?5:i<38?6:i<46?7:8]
  let man=i%3!==1,hat=i%3===0,nurse=i%8===1,dist=fn.lengthM*((i*.623+ .06)%1),speed=r(.79,1.31)*(i%2===0?1:-1)
  let coat=nurse?ivory:pick(earlyClothes),trouser=pick([0x4e4a41,0x383535,0x26363c]),sk=pick(skin)
  persons.push({fn,z,dist,speed,man,hat,nurse,coat,trouser,sk,st:r(.94,1.08)})
 }
 const cast=castMembers(scene)
 return (p,t)=>{
  cast.start()
  persons.forEach(({fn,z,dist,speed,man,hat,nurse,coat,trouser,sk,st},i)=>{
   if(i>=38&&p<3.55||i>=17&&i<29&&p>3.38)return
   if((i<17&&p>=2.5)||(i>=17&&i<29&&p<2.55)||(i>=4&&i<12&&p>=1.34)||(i>=17&&i<23&&p<3)||(i<4&&p>1.33&&p<2))return
   const l=fn.lengthM,tt=((t*speed+dist)%(l*2)+2*l)%(l*2),d=tt>l?2*l-tt:tt
   let [x,y,a]=fn(d,i>=29&&i<38?9.34+(i%2)*.54:(i%2-.5)*.69)
   if(i>=29&&i<38&&(x>155||x<32))return
   if(i>=38)z+=roadZ(x,y);if(i>=46&&y>-34) return
   if((tt>l)!=(speed<0))a+=PI
   if(i>=46&&(i%3===1||i===50))return
   if(i>=38)z-=.077
   cast.figure({i,p,t,x,y,z,a,st,man,hat,nurse,coat,trouser,sk,speed})
  })
  cast.update()
 }
}
export function pedestrians(scene){
 const main=pathFinder(geo.route),local=pathFinder([[-137,-33.55],[-110,-40.8],[-90,-42.7],[-52,-47],[-32.5,-45.2],[-7.9,-51.6],[8,-54.1],[23,-54],[51,-55.8],[147,-55.1],[194,-53.1]])
 let run=people(scene)
 let vehicles=[]
 for(let era=0;era<3;era++){
  let n=[6,9,16][era]
  for(let i=0;i<=n;i++){
   let tr=i===0,g=tr?tram(era):car(era,i),way=i%3===0&&!tr?local:main
   let d=tr?224:i===1?84:i===2?42:((i*89.9+11)%way.lengthM)
   let speed=tr?4.72:way===local?(i%2?1:-1)*r(3.2,6.3):i%2?r(6.3,8.1):-r(6.4,8.41)
   let shift=tr?0:way===local?(speed>0?1.42:-1.4):speed>0?4.55:-4.46
   vehicles.push({g,era,speed,d,way,shift,tr});scene.add(g)
  }
 }
 return (p,t)=>{
  run(p,t)
  for(let {g,era,speed,d,way,shift,tr}of vehicles){
   g.visible=era===(p<2.53?0:p<3.57?1:2)
   if(!g.visible)continue
   let dst=d+t*speed
   let [x,y,a]=way(dst,shift)
   if(Math.abs(x)>220) {g.visible=false;continue}
   let [x1,y1]=way(dst-2,shift),[x2,y2]=way(dst+2,shift)
   let dz=way===local?ss(3.25,3.5,p):0
   g.position.set(x,way===main?.169:.111+dz*(roadZ(x,y)+.083),-y)
   g.rotation.set(0,Math.atan2(y2-y1,x2-x1)+(speed<0?PI:0),dz*Math.atan2(roadZ(x2,y2)-roadZ(x1,y1),4)*(speed<0?-1:1),'YXZ')
  }
 }
}
