import {finish,images} from './studio.js'
import {T,mesh,terrainShader,ss,clip,Batch,PI,cos,sin,tex,canvas} from './geo.js'
export function roadZ(x,y){
 const base=-.053*x+.079*(y+46)+.12
 const rise=ss(-51,-29,y)*ss(-27,-52,x)*.72
 return 4.306*clip((base+rise)/4.306)*ss(-78,-56,y)*ss(9,-9,x)*ss(-168,-116,x)
}
export function frontage(scene,car){
 const group=new T.Group(),b=new Batch(),details=new Batch()
 scene.add(group)
 let walk=terrainShader(new T.MeshLambertMaterial({color:0xffe1d1,map:images.brick_pavement_02,side:T.DoubleSide}),.28)
 walk.color.multiplyScalar(4.36)
 let asphalt=finish(terrainShader(new T.MeshLambertMaterial({color:0x696a69,side:T.DoubleSide}),.17),'street')
 let paint=new Map()
 function strip(path,w,h,mat,off=0){
  let P=[],uv=[],I=[],l=0,points=[]
  for(let j=1;j<path.length;j++){
   let [x,y]=path[j-1],[X,Y]=path[j],d=Math.hypot(X-x,Y-y),n=Math.ceil(d/1.1)
   for(let k=0;k<n;k++)points.push([x+(X-x)*k/n,y+(Y-y)*k/n])
  }
  points.push(path.at(-1))
  let cols=Math.max(1,Math.ceil(w/1.33))
  for(let j=0;j<points.length;j++){
   let [x,y]=points[j],a=points[Math.max(j-1,0)],v=points[Math.min(j+1,points.length-1)],ang=Math.atan2(v[1]-a[1],v[0]-a[0])
   if(j)l+=Math.hypot(x-a[0],y-a[1])
   for(let k=0;k<=cols;k++){
    let u=w*(k/cols-.5)+off,X=x-u*sin(ang),Y=y+u*cos(ang)
    let index=P.length/3
    P.push(X,h+roadZ(X,Y),-Y);uv.push(l/3.2,u/3.2)
    if(j&&k){let i=index,q=cols+1;I.push(i-q-1,i-1,i,i-q-1,i,i-q)}
   }
  }
  const geom=new T.BufferGeometry()
  geom.setIndex(I);geom.setAttribute('position',new T.Float32BufferAttribute(P,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.computeVertexNormals()
  if(typeof mat==='number'){
   if(!paint.has(mat))paint.set(mat,new T.MeshLambertMaterial({color:mat,side:T.DoubleSide}))
   mat=paint.get(mat)
  }
  mesh(geom,mat,group,false)
 }
 const gray=0xbab9b1,white=0xe8e6d9,yellow=0xe6b74a,steel=0x9ea3a6
 const sk=[[-151,-30.1],[-110,-40.8],[-90,-42.7],[-53,-47.2],[-44,-46.8],[-34,-45.4],[-29,-45.9],[-16,-49.5],[-7,-51.6],[0,-52],[20,-53.4],[45,-55.4],[68,-55.9],[110,-55.52]]
 const vr=[[-89,-3],[-71.6,-18.7],[-60,-27.7],[-55,-31],[-52,-34],[-52,-47.6]]
 const drive=[[-52,-35.25],[-51.55,-29.21],[-50.5,-24]]
 strip([[-150,-33],[-72,-39],[-48,-41],[-25,-45],[-6,-50],[7,-53]],20,.124,walk)
 strip([[-84,-6],[-69,-19],[-52,-31],[-45,-41]],16,.126,walk)
 strip(sk.slice(0,9),12.9,.143,walk);strip(sk.slice(8),3.67,.143,walk,5.22);strip(vr,11.7,.146,walk)
 strip([[-33,-44],[-42,-37.9],[-55,-33.6]],10.4,.146,walk)
 strip(sk.slice(0,9),7.17,.176,asphalt);strip(sk.slice(8),7.17,.136,asphalt)
 strip(vr,6.96,.182,asphalt);strip(drive,6.02,.2,asphalt)
 strip([[-54,-33],[-42.72,-39.6],[-32.5,-45.2]],6.32,.192,asphalt)
 // Short approach markings at the entrance and the crosshatched box.
 for(let s of [-1,1]){
  for(let i=-4;i<=4;i++){
   let w=3.49-Math.abs(i)*.68
   strip([[-54+i*.66-w,-34+s*(i*.66+w)],[-54+i*.66+w,-34+s*(i*.66-w)]],.107,.262,yellow)
  }
 }
 strip([[-51.74,-34.54],[-51.2,-29.42],[-50.37,-26]],.145,.267,white)
 for(let j=0;j<5;j++)strip([[-49.32,-29.68+j*.56],[-46.89,-29.06+j*.56]],.17,.284,white)
 const edge=[[-46,-37.02],[-40.41,-40.06],[-35,-42.13],[-29,-43.12],[-18,-46.12],[-5,-49.65],[21,-51],[37,-51.46],[58,-51.68],[62,-52.21],[78,-52.31],[97,-52.59]]
 strip(edge,2.99,.298,walk,1.41);strip(edge,.26,.325,gray);strip(edge,.25,.242,gray)
 strip([[-78,-18],[-61,-30.6],[-56,-33.55]],2.39,.302,walk,1.3)
 strip([[-82,-17],[-55.43,-33],[-54.67,-38.2]],.31,.334,gray)
 strip([[-33,-44.26],[-42,-38.9],[-51,-34]],4.35,.186,asphalt)
 strip([[-74,-42.55],[-59,-44.84],[-53,-44.6]],.132,.226,yellow)
 strip(edge.slice(0,6),.17,.226,yellow,-.42)
 strip([[5,-56],[33,-56.67],[42,-56.9]],.167,.226,white)
 for(let i=0;i<15;i++)strip([[24+5.97*i,-56.25],[26.88+5.97*i,-56.25]],.115,.229,white)
 for(let i=-4;i<=4;i++){
  let span=5-Math.abs(i)*.96
  for(let s of [-1,1])strip([[-51+i*1.11+span,-46+(i*1.11-span)*s],[-51+i*1.11-span,-46+(i*1.11+span)*s]],.119,.26,yellow)
 }
 for(let i=0;i<6;i++)strip([[-70+i*2.63,-45.8-(i*.28)],[-68.75+i*2.63,-45.91-(i*.28)]],.133,.225,white)
 strip([[18,-56.83],[23,-65.3]],8.53,.184,asphalt)
 // rails, paving joints and public crossing equipment
 for(let i=0;i<edge.length-1;i++){
  let [x,y]=edge[i],[X,Y]=edge[i+1]
  if(x>20&&x<58||x>58&&x<87)continue
  let l=Math.hypot(X-x,Y-y),n=Math.max(1,Math.round(l/2.05))
  for(let k=0;k<n;k++){
   let a=x+(X-x)*(k+.055)/n,c=y+(Y-y)*(k+.055)/n,u=x+(X-x)*(k+.945)/n,v=y+(Y-y)*(k+.945)/n
   let A=.324+roadZ(a,c),B=.324+roadZ(u,v)
   for(let z of [.45,.94])b.beam([a,c,A+z],[u,v,B+z],.032,steel)
   for(let [X1,Y1,h]of [[a,c,A],[u,v,B]])b.cyl(X1,Y1,h+.48,.036,.96,steel)
  }
 }
 for(let [x,y,a] of [[11.51,-50.86,0],[26.11,-50.74,-.44],[12,-60.43,2.6],[-42.1,-51.42,2.82],[-54.25,-41,1.04]]){
  const z=roadZ(x,y);b.cyl(x,y,z+2.85,.092,5.42,0x626566)
  b.box(x,y,z+3.42,.54,.45,1.54,0x282c2d,a)
  for(let j=0;j<3;j++){
   b.ball(x+.261*sin(a),y-.261*cos(a),z+3.89-j*.46,.159,.11,.169,j?(j===2?0x17382a:0x674432):0xd74436,a)
   b.box(x+.302*sin(a),y-.302*cos(a),z+4.10-j*.46,.46,.34,.06,0x393838,a)
  }
 }
 for(let x of [-44,-52,-26,-15,34,53,64,75]){
  const y=x<-30?-44:x<0?-51:-52.46
  b.cyl(x,y,.35+roadZ(x,y),.082,.42,0x858785)
 }
 for(let [x,y,a]of [[-48.3,-25.34,-1.72],[-40.3,-22.4,-.72],[-7,-33.23,.12],[1,-31.87,-.28],[39,-42,3.17],[53,-42,.11],[67,-42,3.14],[24,-40.91,3.1]]){
  let veh=car(2,x===-40.3||x===24||x===1?1:0);veh.position.set(x,4.56,-y);veh.rotation.y=a;group.add(veh)
 }
 // Racecourse perimeter wall, handrail and tree grates across the carriageway
 for(let i=63;i<175;i+=4){
  b.box(i,-70.72+(i-62)*.014,1.73,4.03,.31,3.37,0xe0ded6,.014)
  b.box(i,-70.72+(i-62)*.014,3.46,4.06,.41,.14,0xf1f2e8,.014)
  for(let j=0;j<3;j++)b.box(i,-70.72+(i-62)*.014,1.46+j*.69,4.06,.42,.091,gray,.014)
  b.cyl(i,-68.63+(i-62)*.014,.73,.055,1.34,0x788079)
  for(let j=0;j<2;j++)b.box(i,-68.63+(i-62)*.014,.53+j*.78,4.01,.08,.083,0x788079,.014)
 }
 // Box hedges at the approach
 for(let i=0;i<236;i++){
  let u=((i*83)%241)/241,x=-39.8+9.85*u,y=-34.08-3.99*u+cos(i)*.31
  b.ball(x,y,6.24+.14*cos(i*7),.34,.382,.391,[0x47733b,0x749b50,0x648743,0x426a36][i%4])
  if(i%2)b.ball(x,y-.16,6.59+.093*sin(i*7),.074,.081,.062,[0xf3d6d4,0xe4807d,0xe0c4b7,0xec7e9c][i%4])
 }
 b.put(group);return p=>{group.visible=p>3.25;group.scale.y=Math.max(.001,ss(3.25,3.5,p))}
}
