import {T,V,cos,sin,PI} from './geo.js'
import {shadowMat,flat} from './env.js'
// Articulated figures. Cross sections follow the head, torso and clothing, in local metres.
function lathe(d,N=14){
 let pos=[],indices=[]
 d.forEach((q,k)=>{
  for(let i=0;i<N;i++){
   let a=i*2*PI/N
   let [z,rx,ry,shift=0]=q
   let folds=1+(k>0&&k<d.length-1?.041*sin(5*a+z*6):0)
   pos.push(shift+rx*cos(a)*folds,z,-ry*sin(a)*folds)
   let l=k*N+i,h=k*N+(i+1)%N
   if(k)indices.push(l-N,h-N,l,l,h-N,h)
  }
 })
 let g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(indices);g.computeVertexNormals()
 return g
}
export function castMembers(scene){
 const mat=new T.MeshPhongMaterial({specular:0x08090a,shininess:22})
 const all=[],obj=new T.Object3D(),col=new T.Color(),yAxis=new T.Vector3(0,1,0)
 function tool(geometry,m,n){
  const p=new T.InstancedMesh(geometry,m,n)
  p.count=0;p.castShadow=m!==shadowMat;p.receiveShadow=m!==shadowMat;p.frustumCulled=false
  p.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(p);all.push(p)
  return c=>{obj.updateMatrix();p.setMatrixAt(p.count,obj.matrix);p.setColorAt(p.count++,col.set(c))}
 }
 const torso=tool(lathe([[.866,.035,.076],[.866,.126,.163],[.889,.132,.171],[.952,.119,.163],[.986,.124,.168],[1.036,.113,.149],[1.134,.125,.148],[1.236,.138,.176],[1.311,.126,.187],[1.368,.111,.199],[1.402,.089,.173],[1.432,.067,.076],[1.438,.02,.02]],20),mat,60)
 const pants=tool(lathe([[-.55,.48,.57],[-.472,.65,.68],[-.415,.63,.64],[-.39,.74,.68],[-.29,.71,.73],[-.12,.79,.83],[.133,.882,.94],[.32,.92,.91],[.482,1.,1.],[.535,.52,.5]]),mat,265)
 const sleeve=tool(lathe([[-.65,.43,.42],[-.518,.69,.67],[-.468,.83,.83],[-.382,.76,.75],[-.33,.91,.92],[.1,.89,.86],[.316,1.,1.],[.533,.89,.9],[.627,.49,.51],[.671,.01,.01]]),mat,265)
 const head=tool(lathe([[-.111,.03,.031,.053],[-.095,.056,.053,.036],[-.059,.077,.071,.014],[-.014,.094,.077,.005],[.044,.091,.077,0],[.086,.076,.061,-.013],[.11,.034,.036,-.01],[.116,.001,.001]],20),mat,60)
 const skirt=tool(lathe([[.261,.172,.233],[.314,.174,.235],[.608,.153,.187],[.886,.132,.17],[.95,.115,.15]]),mat,60)
 const small=tool(new T.SphereGeometry(1,11,7),mat,1800)
 const pack=tool(new T.BoxGeometry(1,1,1),mat,320)
 const shade=tool(flat,shadowMat,220)
 function limb(part,p,q,size,c){
  let u=V(...p),v=V(...q)
  obj.position.copy(u).lerp(v,.5);obj.scale.set(size,u.distanceTo(v),size)
  obj.quaternion.setFromUnitVectors(yAxis,v.sub(u).normalize())
  part(c)
 }
 function figure({i,p,t,x,y,z,a,st,man,hat,nurse,coat,trouser,sk,speed}){
  const stride=t*Math.abs(speed)*5.93+i*2,walk=sin(stride),up=z+.022*Math.abs(walk)
  const cs=cos(a),sn=sin(a)
  function pt(u,v,h){return [x+(u*cs-v*sn)*st,y+(u*sn+v*cs)*st,up+h*st]}
  function at(part,u,v,h,w,d,H,c,rot=0,tilt=0,bend=0){
   obj.position.copy(V(...pt(u,v,h)));obj.rotation.set(bend,a+rot,tilt,'YXZ')
   obj.scale.set(w*st,H*st,d*st);part(c)
  }
  function ell(...a){at(small,...a)}
  function box(...a){at(pack,...a)}
  const formal=p<3.6,early=p<2.8,dress=nurse&&formal||!man&&formal||early&&i%3===0
  const black=0x1b1715
  if(!formal&&nurse)coat=0xf2f3f0
  else if(!formal)coat=[0x824030,0x244465,0x406670,0x2c3240,0xd6cba5,0xf2e6d6,0x77716e,0x9baba7,0x404550][i%9]
  let width=man?1.0:.89
  at(torso,0,0,0,1,width,1,coat,walk*.049)
  at(head,.027,0,1.561,1,1,1,sk)
  ell(.003,0,1.457,.056,.061,.083,sk)
  ell(.009,0,1.428,.088,.087,.037,coat)
  ell(-.002,0,1.626,.104,.089,.067,black)
  ell(-.042,0,1.587,.062,.086,.082,black)
  ell(.123,0,1.545,.013,.016,.022,sk)
  ell(.113,0,1.515,.005,.021,.003,0x8e5540)
  if(!man){
   ell(-.067,0,1.539,.051,.095,.132,black)
   if(!nurse)ell(-.105,.012,1.428,.055,.045,.134,black)
  }
  if(nurse&&formal){box(-.015,0,1.685,.135,.194,.053,0xf4efe4);ell(.024,0,1.711,.062,.094,.027,0xf4efe4)}
  if(hat&&formal&&!nurse){ell(.006,0,1.656,.169,.156,.011,0xb49e74);ell(.006,0,1.697,.104,.097,.059,0xb59f77);ell(.006,0,1.675,.109,.099,.018,0x443a2a)}
  if(dress)at(skirt,0,0,0,1,1,1,coat)
  if(!formal&&i%3===1){
   ell(-.136,0,1.181,.112,.157,.229,0x263137)
   box(-.214,0,1.106,.075,.237,.19,0x323942)
   for(let j of [-1,1])ell(.082,.116*j,1.322,.021,.023,.129,0x2e2f31)
  }else if(i%2===1){
   box(.118,.067,1.269,.012,.07,.049,0xdfdcca)
   box(.127,.067,1.28,.01,.068,.009,0x486b74)
  }
  if(man&&formal&&!dress){
   box(.13,0,1.208,.017,.029,.331,0x203434)
   for(let j of [-1,1])ell(.089,j*.036,1.373,.036,.025,.061,0xffefd5)
  }
  if(i%4===3&&!formal){ell(.092,0,1.537,.052,.081,.048,0xb4d7df)}
  for(let j of [-1,1]){
   ell(.114,j*.033,1.563,.006,.012,.005,0x33241e)
   ell(.112,j*.033,1.575,.007,.016,.003,0x3a2d22)
   ell(-.004,j*.075,1.546,.015,.013,.026,sk)
   if(!man)ell(-.057,j*.064,1.498,.046,.03,.112,black)
   if(i%5===4){ell(.117,j*.036,1.566,.009,.032,.019,0x322d29);box(.064,j*.071,1.569,.103,.005,.006,0x3c3939)}
   let k=walk*j,swing=Math.max(0,j*-cos(stride))
   const knee=pt(.155*k+.038+swing*.078,j*.082,.484+swing*.051),foot=pt(.315*k,j*.083,.112+.127*swing)
   limb(pants,pt(0,j*.079,.912),knee,st*.089,trouser)
   limb(pants,knee,foot,st*(man?.079:.066),trouser)
   ell(.315*k+.044,j*.083,.059+.127*swing,.128,.053,.055,i%6===1?0xc2bcb2:0x1c1918)
   ell(.315*k+.044,j*.083,.023+.127*swing,.126,.053,.022,0x211f1e)
   let elbow=pt(-.049-k*.112,j*.218*width,1.107),hand=pt(.032-.183*k,j*.223*width,.875+.037*k*k)
   limb(sleeve,pt(0,j*.175*width,1.358),elbow,st*.07,coat)
   limb(sleeve,elbow,hand,st*(i%4===1&&!formal?.043:.055),i%4===1&&!formal?sk:coat)
   ell(.043-.183*k,j*.223*width,.829+.037*k*k,.035,.026,.078,sk)
   if(j<0&&i%6===3){box(.041-.183*k,j*.24,.659+.037*k*k,.316,.114,.232,0x675342);ell(.04-.183*k,j*.237,.771,.09,.02,.059,0x593c2a)}
   obj.position.copy(V(...pt(.315*k+.03,j*.083,.011)));obj.position.y=z+.022
   obj.rotation.set(-PI/2,a,0,'YXZ');obj.scale.set(.62,.29,1);shade(0xffffff)
  }
  obj.position.copy(V(x,y,z+.018));obj.rotation.set(-PI/2,a,0,'YXZ');obj.scale.set(1.44,.72,1);shade(0xffffff)
 }
 return {figure,start(){for(const p of all)p.count=0},update(){for(const p of all){p.instanceMatrix.needsUpdate=true;if(p.instanceColor)p.instanceColor.needsUpdate=true}}}
}
