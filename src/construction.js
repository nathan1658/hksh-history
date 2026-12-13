import {Batch,T,V,ss} from './geo.js'
// Hoarding, pole scaffolds, working decks and strips of screen mesh
// are diagrammatic. Frame height follows the cutting plane in metres.
export function workSites(scene){
 let stages=[]
 const specs=[
  [1.32,1.50,2.0,21,-3.42,40.38,19.1,20.1,5],
  [2.55,2.62,3,51.8,-23.73,54.5,28.7,28.4,8],
  [3.394,3.45,3.94,-24.73,-10.45,53,29.05,66.52,18],
  [4.19,4.28,5,-42.4,21.13,20.35,29.97,47.7,8]
 ]
 specs.forEach(([begin,start,end,cx,cy,w,d,h,n],k)=>{
  const frame=new T.Group(),move=new Batch(),perimeter=new Batch()
  frame.rotation.y=k===3?.724:k===2?.465:0;frame.position.copy(V(cx,cy,k>1?4.5:3.14));scene.add(frame)
  let floor=h/n,items=[],pole=k<2?0xb79762:0xa1a19b
  const screen=new T.MeshLambertMaterial({transparent:true,opacity:k<2?.27:.45,depthWrite:false,side:T.DoubleSide,color:k<2?0xbba57a:0x497562})
  for(let a=0;a<n;a++){
   let group=new Batch()
   for(let s of [-1,1]){
    for(let side of [0,1]){
     if(k===3&&side===0&&s===1)continue
     let span=side?d:w,total=Math.ceil(span/2.8)
     const coord=(x,z,off=0)=>side?[s*(w/2+off),x,z]:[x,s*(d/2+off),z]
     for(let j=0;j<=total;j++){
      let x=-span/2+span*j/total
      group.beam(coord(x,0),coord(x,floor+.16),.049,pole)
      if(j%2===0&&j+2<=total)group.beam(coord(x,.04),coord(x+span*2/total,floor),.046,pole)
      if(a===0){
       perimeter.box(...coord(x,1.13,.36),.124,.124,2.28,0x9a8059)
       if(j<total)perimeter.box(...coord(x+span*.5/total,1.06,.42),side?.062:span/total,side?span/total:.062,2.08,k<2?0x987756:0x56796e)
      }
     }
     for(let z of [.1,floor*.5,floor-.13])group.beam(coord(-span*.5,z),coord(span*.5,z),.052,pole)
     let L=side?.067:span,D=side?span:.067
     group.box(...coord(0,floor-1.16),L,D,2.02,0xffffff,0,screen)
     group.box(...coord(0,floor-.69),side?.96:span,side?span:.96,.147,0x91633c)
    }
   }
   let o=group.put(frame,false);o.position.y=floor*a;items.push(o)
  }
  const fence=perimeter.put(frame)
  move.box(0,0,0,w-2.6,d-2.6,.17,0xac9f8a)
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   move.box(i*(w/2-1.93),j*(d/2-1.85),.6,.22,.22,1.2,0xa1977e)
  }
  const top=move.put(frame)
  stages.push(p=>{
   frame.visible=p>begin&&p<end
   if(!frame.visible)return
   let v=ss(start,end-(k===2?.04:0),p)
   const up=ss(begin,start+.052,p),down=ss(end-(end-begin)*.145,end,p)
   fence.scale.y=Math.max(.001,up*(1-down))
   let front=Math.min(h,(v*h+floor*1.52)*up)*(1-down)
   top.position.y=v*h+.09;top.visible=k<2&&p>start+.01&&v<.987
   for(let i=0;i<items.length;i++){
    let a=(front-i*floor)/floor
    items[i].visible=a>.008;items[i].scale.y=Math.max(.001,Math.min(1,a))
   }
  })
 })
 return p=>stages.forEach(fn=>fn(p))
}
