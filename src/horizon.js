// Building outlines and height levels from the Lands Department, CSDI layer 35158.
// The shape and elevation of each silhouette are data-driven. Distant facades and staging are illustrative.
import city from './skyline.json'
import {T,ss,mesh} from './geo.js'
import {images} from './studio.js'
export function horizon(scene){
 const sets=Array.from({length:5},()=>({P:[],uv:[],C:[],I:[]}))
 const colors=[0xc0bac3,0xd0cac5,0xf3d4ba,0xb7c8c5,0xefebe0,0xdac7bd,0xe5e6d9,0xbdc9d3]
 for(const [id,z,h,n,loop] of city.polys){
  const rank=Math.min(4,Math.max(0,Math.floor(n/13)+(id%3)-1))
  const {P,uv,C,I}=sets[rank]
  let color=new T.Color(colors[id%8]).multiplyScalar(1.13)
  const pt=(x,y,H,u,v,base=1)=>{P.push(x,H,-y);uv.push(u,v);C.push(color.r*base,color.g*base,color.b*base)}
  for(let i=0;i<loop.length;i++){
   const [x,y]=loop[i],[X,Y]=loop[(i+1)%loop.length],k=P.length/3
   const w=Math.max(1,Math.round(Math.hypot(X-x,Y-y)/2.66))/8,top=n/7
   const d=Math.min(-5,z-1)
   const s=(id%8)/8
   pt(x,y,d,.001,.001,.58);pt(X,Y,d,.001,.001,.58)
   pt(X,Y,z,.001,.001,.79);pt(x,y,z,.001,.001,.79)
   pt(x,y,z,s,0);pt(X,Y,z,s+w,0)
   pt(X,Y,h,s+w,top);pt(x,y,h,s,top)
   for(let j of [k,k+4])I.push(j,j+1,j+2,j,j+2,j+3)
  }
  const j=P.length/3
  for(const [x,y] of loop)pt(x,y,h,.001,.001,.82)
  const cap=T.ShapeUtils.triangulateShape(loop.map(([x,y])=>new T.Vector2(x,y)),[])
  for(const tri of cap)I.push(...tri.map(a=>a+j))
 }
 const map=images.apartments.clone()
 map.repeat.set(1,1);map.needsUpdate=true
 const mat=new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide})
 const bands=sets.map(({P,uv,C,I})=>{
  const g=new T.BufferGeometry()
  for(const [attr,v,n] of [['position',P,3],['uv',uv,2],['color',C,3]])g.setAttribute(attr,new T.Float32BufferAttribute(v,n))
  g.setIndex(I);g.computeVertexNormals()
  return mesh(g,mat,scene,false,false)
 })
 return p=>bands.forEach((b,i)=>{
  const fade=ss(2.51+.69*i,3.94+.75*i,p)
  b.visible=fade>.004;b.scale.y=Math.max(.001,fade)
 })
}
