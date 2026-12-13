import {T,V,PI,sin,cos,titlePlane,Batch,mesh} from './geo.js'
import {contact} from './env.js'
import {images} from './studio.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const cars=new Map()
let enamel
// Bodywork is lofted through successive pressed-metal sections. Front faces +X.
function vehicleBody(col,taxi,mid){
 const group=new T.Group()
 const trim=0x171a21,chrome=0xa1a7a9,glass=0x1d3543,roof=taxi||mid?0xd8d8d4:col
 const pieces=[]
 function add(g,c,k){
  if(g.index)g=g.toNonIndexed()
  g.deleteAttribute('uv')
  const color=new T.Color(c),vec=[]
  for(let i=0;i<g.attributes.position.count;i++)vec.push(color.r,color.g,color.b,k)
  g.setAttribute('color',new T.Float32BufferAttribute(vec,4))
  pieces.push(g)
 }
 function rings(bands,c,k){
  let p=[],I=[],n=bands[0].length
  for(let i=0;i<bands.length;i++){
   for(let j=0;j<n;j++){
    p.push(...V(...bands[i][j]).toArray())
    let a=i*n+j,b=i*n+((j+1)%n)
    if(i)I.push(a-n,b-n,a,a,b-n,b)
   }
  }
  let g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(I);g.computeVertexNormals()
  add(g,c,k)
 }
 function box(x,y,z,w,d,h,c,k=.32,a=0){
  add(new T.BoxGeometry(w,h,d).rotateZ(a).translate(x,z,-y),c,k)
 }
 function rod(a,b,w,c,k=.32){
  let l=V(...a),m=V(...b),center=l.clone().lerp(m,.5)
  let q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),m.clone().sub(l).normalize())
  add(new T.CylinderGeometry(w,w,l.distanceTo(m),7).applyQuaternion(q).translate(center.x,center.y,center.z),c,k)
 }
 function ell(x,y,z,w,d,h,c,k=.3){add(new T.SphereGeometry(1,18,9).scale(w,h,d).translate(x,z,-y),c,k)}
 function section(z,left,right,w,rx,ry,h=0){
  let out=[]
  for(let [dx,dy,A] of [[right-rx,w-ry,0],[left+rx,w-ry,1],[left+rx,-w+ry,2],[right-rx,-w+ry,3]])
   for(let j=0;j<=5;j++)out.push([dx+rx*cos((A+j/5)*PI/2),dy+ry*sin((A+j/5)*PI/2),z+(1-Math.abs(dy/w))*h])
  return out
 }
 function sweep(data,c,k){rings(data.map(([z,left,right,w,rx=.18,ry=.18,h])=>section(z,left,right,w,rx,ry,h)),c,k)}
 sweep([[.185,-2.12,2.082,.757],[.23,-2.24,2.19,.805],[.331,-2.27,2.23,.852],[.54,-2.295,2.26,.876],[.682,-2.301,2.25,.899],[.775,-2.3,2.23,.896],[.84,-2.29,2.195,.89],[.883,-2.234,2.072,.872],[.955,-2.181,1.46,.84],[.966,-2.064,1.36,.81],[.979,-1.64,1.12,.77],[.979,-1.1,.86,.1]],col,.46)
 sweep([[.928,-1.694,1.353,.83,.156,.135],[.992,-1.603,1.281,.82,.126,.122],[1.419,-1.063,.707,.706,.123,.133],[1.461,-.985,.621,.68,.18,.14]],glass,.94)
 sweep([[1.413,-1.097,.693,.718],[1.472,-1.039,.653,.695],[1.515,-.976,.595,.645],[1.545,-.854,.477,.465],[1.553,-.697,.364,.15]],roof,.55)
 ell(-.14,0,1.539,.68,.49,.018,roof)
 for(let j of [-1,1]){
  rod([.667,j*.62,1.44],[1.315,j*.754,.939],.037,roof)
  rod([-1.05,j*.63,1.44],[-1.655,j*.738,.944],.067,roof)
  rod([-.216,j*.71,1.46],[-.253,j*.838,.96],.05,trim)
  rod([-1.034,j*.708,1.44],[-1.28,j*.843,.964],.018,chrome)
  rod([.665,j*.71,1.435],[1.294,j*.829,.951],.023,trim)
  rod([-1.537,j*.823,.958],[1.184,j*.823,.941],.028,chrome)
  box(-.11,.89*j,.59,2.21,.028,.048,trim)
  box(-.11,.891*j,.61,2.17,.028,.011,chrome,.6)
  box(-.09,.853*j,.283,2.11,.052,.074,trim)
  for(let x of [-1.035,-.261,.945])box(x,.897*j,.705,.011,.012,.402,0x50151a)
  for(let x of [-.884,-.098]){box(x,j*.895,.836,.197,.041,.054,trim);box(x,j*.916,.847,.17,.016,.026,chrome,.75)}
  rod([.923,j*.826,1.],[.91,j*1.011,1.061],.036,trim)
  ell(.933,j*.999,1.078,.082,.137,.083,col)
  ell(.877,j*.994,1.079,.042,.116,.065,chrome,.8)
  for(let x of [-1.432,1.338]){
   // Dark return around the wheel, toroidal tyre and machined hub.
   ell(x,j*.871,.369,.399,.051,.403,trim,.05)
   function disc(rad,deep,y,c,k=.15){add(new T.CylinderGeometry(rad,rad,deep,30).rotateX(PI/2).translate(x,.343,-j*y),c,k)}
   disc(.316,.204,.812,trim)
   add(new T.TorusGeometry(.262,.077,10,38).translate(x,.344,-j*.867),0x121314,.04)
   disc(.21,.041,.921,0x646974,.48);disc(.178,.022,.944,trim);disc(.118,.014,.965,chrome,.57)
   for(let t=0;t<10;t++){
    let a=t*PI/5
    rod([x+.09*cos(a),j*.963,.343+.09*sin(a)],[x+.192*cos(a),j*.947,.343+.192*sin(a)],.018,chrome,.65)
   }
   disc(.055,.03,.978,0x383837)
   for(let k=0;k<14;k++){
    let a=k*PI/14,e=(k+1)*PI/14
    rod([x+.39*cos(a),j*.917,.35+.397*sin(a)],[x+.39*cos(e),j*.917,.35+.397*sin(e)],.022,col)
   }
  }
  let a=j>0?2.275:-2.312
  box(a,0,.444,.06,1.48,.118,trim)
  box(a+j*.036,0,.476,.027,1.41,.036,chrome,.78)
  box(a+j*.044,0,.611,.025,.509,.126,j>0?0xe2e1d3:0xf4b83d)
  for(let u of [-1,1]){
   const xx=j>0?2.231:-2.314
   box(xx,u*.58,.772,.073,.48,.194,trim)
   box(xx+j*.034,u*.55,.772,.035,.377,.157,j<0?0xa60f17:0xe6e3d8,.65)
   box(xx+j*.043,u*.758,.762,.033,.088,.144,0xe49232)
   for(let l=1;l<=8;l++)box(xx+j*.058,u*(.353+l*.039),.771,.006,.006,.141,j<0?0xdd4740:0xb6bcbd)
   if(j>0)box(xx+.02,u*.606,.343,.051,.264,.079,0xc7c1ad)
  }
 }
 for(let k=0;k<2;k++){
  let u=-.68+.64*k
  rod([1.272,u+.064,1.034],[1.178,u+.394,1.109],.013,trim)
  rod([1.181,u+.035,1.111],[1.179,u+.618,1.109],.015,trim)
 }
 box(2.268,0,.796,.039,.716,.185,trim)
 for(let i=0;i<4;i++)box(2.291,0,.724+i*.045,.019,.684,.009,0xc6c6c6,.72)
 box(-2.33,0,.823,.023,.671,.039,chrome)
 if(taxi){
  box(-.17,0,1.572,.282,.778,.035,trim)
  box(-.17,0,1.665,.275,.715,.156,0xf6f4e2)
 }
 if(!enamel){
  enamel=new T.MeshPhongMaterial({vertexColors:true,shininess:54,specular:0x676967,side:T.DoubleSide})
  enamel.onBeforeCompile=s=>{
   s.uniforms.skydome={value:images.sky};s.uniforms.cityTint={value:images.apartments}
   s.fragmentShader='uniform sampler2D skydome;uniform sampler2D cityTint;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 D=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
    float f=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
    vec2 u=vec2(.5+atan(D.z,D.x)*.159155-.1,.507+asin(clamp(D.y,0.,1.))*.31831);
    vec3 sky=texture2D(skydome,u).rgb;
    vec3 bounced=mix(vec3(.04,.041,.041),sky,smoothstep(.02,.29,D.y));
    vec2 cityUV=vec2(atan(D.z,D.x)*.51,D.y*.96);
    vec3 tower=texture2D(cityTint,cityUV).rgb*vec3(.59,.67,.79);
    float side=smoothstep(.07,.16,D.y)*(1.-smoothstep(.66,.76,D.y));
    bounced=mix(bounced,tower,side*.7);
    float glaze=diffuseColor.a;
    outgoingLight*=1.-.17*glaze;
    if(glaze>.9)outgoingLight=mix(outgoingLight,bounced,.32);
    outgoingLight=mix(outgoingLight,bounced,(.22+.56*f)*glaze*glaze);
    outgoingLight+=pow(max(dot(D,normalize(vec3(-.68,.62,.495))),0.),87.)*glaze;
    diffuseColor.a=1.;
    #include <opaque_fragment>`)
  }
 }
 const g=mergeGeometries(pieces)
 mesh(g,enamel,group)
 const b=new Batch();contact(b,0,0,.026,6.21,3.22);contact(b,0,0,.022,5.51,2.74)
 for(let j of [-1,1])for(let k of [-1,1])contact(b,j*1.395,k*.797,.02,.95,.54)
 b.put(group,false,false)
 if(taxi){
  for(let j of [-1,1]){
   titlePlane(group,'TAXI',.654,.141,-.17+j*.141,0,1.666,'#fcf3de','#a61a11',j*PI/2,'sans-serif')
   let sign=titlePlane(group,'的士　TAXI',.53,.168,.414,.91*j,.755,'#c92029','#fff9eb',j>0?PI:0,'sans-serif')
   sign.material.polygonOffset=true
  }
 }
 return group
}
export function saloon(color,taxi,mid){
 const key=color+'-'+taxi+'-'+mid
 if(!cars.has(key))cars.set(key,vehicleBody(color,taxi,mid))
 return cars.get(key).clone()
}
