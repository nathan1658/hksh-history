import survey from '../blocks.json'
import {T,mesh,Batch,ss,PI,cos,sin} from '../geo.js'
// Temporary, fitted floor closures keep the sliced blocks solid when seen from above.
// Hoist, guardrail and work platforms are visual approximations.
export function buildingSite(scene,collected){
 const independent=[]
 for(let [key,id,until] of [['PhaseOne',301504,3.90],['PhaseTwo',301506,5]]){
  const second=id===301506,loop=survey.blocks[id][4]
  const [x,y]=second?[-42.42,21.1]:[-24.68,-10.4]
  const subject=collected.find(o=>o.name===key)
  const deck=new T.Group(),bar=new Batch()
  const pts=loop.map(([u,v])=>new T.Vector2(x+(u-x)*.916,y+(v-y)*.918))
  const slab=new T.ShapeGeometry(new T.Shape(pts))
  slab.rotateX(-PI/2)
  mesh(slab,new T.MeshLambertMaterial({color:0xc8bba9,side:T.DoubleSide}),deck)
  for(let j=0;j<pts.length;j++){
   let {x:a,y:b}=pts[j],{x:c,y:d}=pts[(j+1)%pts.length]
   let dist=Math.hypot(c-a,d-b),n=Math.ceil(dist/2)
   for(let k=0;k<n;k++)bar.box(a+k*(c-a)/n,b+k*(d-b)/n,.492,.058,.058,1.03,0x735143)
   for(let h of [.15,.97])bar.line(a,b,c,d,h,.094,.11,0xc1874e)
   bar.line(a,b,c,d,-.142,.26,.34,0xb09d85)
  }
  for(let i=0;i<16;i++){
   bar.box(x-5+i*.24,y-2,.245,.21,4.9,.49,0x9f7257,.024)
   bar.box(x+3+i*.16,y+2,.19,.08,5,.39,0x666a65)
   const X=x+6*cos(i*2.4),Y=y+4.8*sin(i*2.4)
   bar.cyl(X,Y,.96,.137,.94,i%2?0x646355:0x516879)
   bar.cyl(X,Y,1.54,.121,.228,0xecb33a)
  }
  bar.put(deck)
  scene.add(deck)
  const b=new Batch(),mast=new Batch(),jib=new Batch()
  for(let k=0;k<25;k++){
   const z=-k*3
   for(let j of [-1,1]){
    mast.box(j*.787,-.787,z-1.5,.134,.134,3.01,0xd39639)
    mast.box(j*.787,.787,z-1.5,.134,.134,3.01,0xd39639)
    mast.beam([-.787,j*.787,z-3],[.787,j*.787,z],.068,0xcf8726)
    mast.beam([j*.787,-.787,z-3],[j*.787,.787,z],.068,0xcf8726)
    mast.box(j*.787,0,z,.066,1.57,.09,0xcc932e)
    mast.box(0,j*.787,z,1.57,.077,.09,0xcc932e)
   }
  }
  for(let j of [-1,1]){
   jib.box(8,j*.823,.26,37,.096,.159,0xf3ab44)
   jib.box(8,j*.823,1.55,37,.11,.127,0xf1b453)
   for(let i=-10;i<26;i++)jib.beam([i,j*.823,i%2?.26:1.55],[i+1,j*.823,i%2?1.55:.26],.047,0xda9524)
   jib.beam([0,0,7.5],[j*.93,0,1],.105,0xbc8034)
   jib.beam([0,0,7.5],[j>0?22:-9,0,1.52],.036,0x474143)
  }
  jib.box(-8.9,0,-.64,3.2,1.5,1.73,0x797368)
  jib.box(1.12,1.21,.4,1.74,1.34,2.21,0xf6c36b)
  jib.box(1.14,1.21,.64,1.75,1.37,1.22,0x343e47)
  b.box(0,0,-6.12,.65,.51,.61,0xb56623)
  b.box(0,0,-2.94,.049,.051,6.05,0x282c32)
  const base=mast.put(scene),arm=jib.put(base),hook=b.put(arm)
  independent.push((p,t)=>{
   const a=subject.t[0],z=subject.end.constant
   const work=p>a&&p<until
   base.visible=work;deck.visible=work&&p<until-.007
   if(!work)return
   deck.position.y=z+.036
   const m=ss(a,a+.078,p)*(1.-ss(until-.076,until,p))
   const overall=second?.723:.913
   base.scale.setScalar(overall*m+.001)
   base.position.set(second?-34.5:-21.9,(z+12.5)*m,second?-26.7:10.1)
   arm.rotation.y=(second?3.488:1.36)+.83*sin(t*.28)
   hook.position.x=14+7.7*sin(t*.519)
   hook.scale.y=.603+.87*Math.abs(cos(t*.45))
  })
 }
 return (p,t)=>independent.forEach(fn=>fn(p,t))
}
// Distant flats light up progressively after dusk. Use the actual UV grid of each facade.
export function districtLights(scene,light){
 const done=new Set()
 scene.traverse(o=>{
  const m=o.material
  if(!o.isMesh||!m?.map||done.has(m)||m.map.image?.width!==1254)return
  done.add(m)
  const on=m.onBeforeCompile,key=m.customProgramCacheKey()
  m.needsUpdate=true
  m.customProgramCacheKey=()=>key+'-apartments'
  m.onBeforeCompile=s=>{
   on(s)
   s.uniforms.cityDusk=light.dark
   s.fragmentShader='uniform float cityDusk;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 unit=vMapUv*vec2(8.,7.);
    vec2 windowPoint=abs(fract(unit)-vec2(.5));
    vec2 id=floor(unit);
    float room=fract(51.7*fract(dot(id,vec2(.153,.719))));
    float night=1.-smoothstep(.28,.38,max(windowPoint.x,windowPoint.y));
    float lit=step(.62,room)*smoothstep(.37*room,.46+room*.32,cityDusk);
    outgoingLight+= mix(vec3(.226,.264,.345),vec3(.294,.166,.07),room)*lit*night*(.49+.42*room);
    #include <opaque_fragment>
   `)
  }
 })
}
