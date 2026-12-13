import {T,V,canvas,tex,noise,terrainShader,r,PI,sin,cos,mesh,Batch,ss,height} from './geo.js'
export const images={}
export async function loadImages(){
 const src=__MATERIALS__
 await Promise.all(Object.entries(src).map(async ([k,s])=>{
  const img=new Image();img.src=s
  await img.decode()
  let t=new T.Texture(img)
  t.wrapS=t.wrapT=T.RepeatWrapping
  if(!k.endsWith('_n'))t.colorSpace=T.SRGBColorSpace
  t.anisotropy=k==='sky'?2:6
  t.needsUpdate=true
  images[k]=t
 }))

}
export function skydome(scene){
 return mesh(new T.SphereGeometry(1740,60,32),new T.ShaderMaterial({
  uniforms:{lightPhase:{value:new T.Vector2()},skydome:{value:images.sky}},
  depthWrite:false,side:T.BackSide,
  vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 dir;uniform sampler2D skydome;uniform vec2 lightPhase;
  void main(){
   vec3 d=normalize(dir);
   vec2 v=vec2(.5+atan(d.z,d.x)*.159155-.1,.507+asin(clamp(d.y,0.,1.))*.31831);
   vec3 c=textureLod(skydome,v,0.0).rgb;
   c=pow(c,vec3(.86,.84,.79))*vec3(1.16,1.28,1.39);
   gl_FragColor=vec4(mix(vec3(.9,.91,.9),c,smoothstep(-.07,.27,d.y)),1.);
   float horizon=1.-smoothstep(.04,.58,d.y);
   gl_FragColor.rgb*=mix(vec3(1.),vec3(1.1,.699,.405),lightPhase.x*horizon);
   gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.016,.043,.099)+horizon*vec3(.095,.072,.071),lightPhase.y);
   #include <colorspace_fragment>
  }`
 }),scene,false,false)
}
const uniform=(s,n,img)=>{s.uniforms[n]={value:images[img]};s.fragmentShader='uniform sampler2D '+n+';\n'+s.fragmentShader}
export function finish(m,kind){
 const surface=m.onBeforeCompile,tag=m.customProgramCacheKey()
 m.customProgramCacheKey=()=>tag+'-finish-'+kind
 m.onBeforeCompile=s=>{
  surface(s)
  const ground=kind==='grounds',roof=kind==='clay',lanes=kind==='street',mo=kind==='finish',steel=kind==='steel'
  let patch=`
   vec3 wc=inverseTransformDirection(normal,viewMatrix);
   vec2 faceuv=abs(wc.y)>.61?wp.xz:vec2(abs(wc.z)>abs(wc.x)?wp.x:wp.z,wp.y);
   float sunward=max(0.,dot(wc,normalize(vec3(-.68,.62,.495))));
   float apron=smoothstep(.004,.32,abs(wc.y));
   vec3 finishBase=diffuseColor.rgb;`
  let ends=''
  if(lanes||ground){
   uniform(s,'paver','concrete_pavement');uniform(s,'grass','grass_ground')
   uniform(s,'stone','stone_wall_03');uniform(s,'pathTex','asphalt_02')
   uniform(s,'soil','leaf_scattered_gravel');uniform(s,'nmTex',lanes?'asphalt_02_n':'grass_ground_n')
   patch+=`
   vec3 dirt=texture2D(soil,faceuv*.22).rgb;
   float olive=step(diffuseColor.r*1.09,diffuseColor.g)*step(diffuseColor.b*1.44,diffuseColor.g);
   vec3 blades=texture2D(grass,faceuv*.129).rgb*vec3(5.64,8.7,17.);
   float lng=texture2D(grass,faceuv*.026+vec2(.385,.19)).g;
   float shade=texture2D(speckle,faceuv*.00025).r;
   float seam=smoothstep(.07,.18,lng);
   float path=smoothstep(.04,.19,diffuseColor.r);
   vec3 aggregate=texture2D(pathTex,faceuv*.204).rgb*vec3(9.7,9.9,11.45);
   vec3 granite=texture2D(paver,faceuv*.38).rgb*vec3(4.65,5.61,7.3);
   vec3 support=texture2D(stone,faceuv*.191).rgb*vec3(2.8,3.4,5.9);
   vec3 pave=${lanes?'mix(aggregate,granite,path)':'mix(support,mix(granite,vec3(.57)+dirt*vec3(4.9,7.3,9.4),.84),apron)'};
   blades*=.52+seam*.24+.36*shade;
   blades=max(blades*.84+.13,vec3(.19));
   diffuseColor.rgb*=mix(pave,blades,olive);
   diffuseColor.rgb*=(.90+.16*mottled+.055*fine);
   diffuseColor.rgb*=mix(vec3(1.),vec3(1.13,.86,.94),olive);
   vec3 natural=texture2D(nmTex,faceuv*${lanes?'.203':'.129'}).rgb*2.-1.;
   normal=normalize(normal+mat3(viewMatrix)*vec3(natural.x,0.,natural.y)*${lanes?'.28':'.25'}*apron);
   `
   if(lanes)ends+=`
    float wet=pow(1.-abs(dot(normal,normalize(vViewPosition))),5.);
    outgoingLight+=wet*vec3(.105,.124,.155)*(.7+natural.x*.21+natural.y*.2)*apron;`
   if(ground)ends+=`
    if(olive>.5&&wp.y>3.48)outgoingLight*=.75+(dirt.g-.05)*1.85;`
  }else if(roof){
   uniform(s,'terracotta','clay_roof_tiles_02');uniform(s,'nmTex','clay_roof_tiles_02_n')
   patch+=`
   vec2 area=(abs(wc.x)>abs(wc.z)?wp.zx:wp.xz)*vec2(.325,.264);
   vec3 pigment=texture2D(terracotta,area).rgb;
   diffuseColor.rgb=mix(diffuseColor.rgb*.71,pigment*vec3(.79,.97,1.38),.56);
   diffuseColor.rgb*=.8+.47*mottled;
   vec3 natural=texture2D(nmTex,area).rgb*2.-1.;
   normal=normalize(normal+.35*mat3(viewMatrix)*vec3(natural.x,0.,natural.y));`
  }else if(steel){
   ends+=`
    vec3 kRef=reflect(normalize(wp-cameraPosition),wc);
    float stripes=.31+.64*smoothstep(-.37,.35,kRef.y)+.1*sin(kRef.x*25.5+2.);
    if(wp.y<18.1&&wp.y>4.1&&wp.x< -19.&&wp.z>10.&&wp.z<32.&&abs(wc.y)<.25){
     float glint=abs(sin(atan(kRef.x,kRef.z)*3.7));
     float bounces=pow(glint,9.);
     vec3 reflection=mix(vec3(.047,.052,.063),vec3(.61,.64,.67),.41*smoothstep(-.2,.44,kRef.y)+.34*glint+.25*bounces);
     reflection+=pow(max(0.,1.-abs(kRef.x-.71)),34.)*vec3(.25,.245,.23);
     reflection*=.96+.06*grain+.09*fine;
     outgoingLight=mix(outgoingLight,reflection,.53);
    }
    float sheen=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
    float spec=pow(max(0.,dot(kRef,normalize(vec3(-.68,.62,.495)))),78.);
    outgoingLight=outgoingLight*(.85+stripes*.17)+diffuseColor.rgb*(.09*stripes+.24*sheen)+vec3(1.9,1.8,1.6)*spec;`
  }else{
   uniform(s,'plaster','plastered_wall_03');uniform(s,'stone','stone_wall_03')
   uniform(s,'concrete','concrete_wall_004');uniform(s,'paver','concrete_pavement')
   patch+=`
   vec3 plasterSample=texture2D(plaster,faceuv*.28).rgb*vec3(4.05,4.89,5.94);
   float streak=texture2D(speckle,faceuv*vec2(.019,.00026)).r-.681;
   float weather=texture2D(speckle,faceuv*vec2(.002,.00024)).r-.689;
   vec3 grit=texture2D(stone,faceuv*.235).rgb*vec3(2.68,3.18,5.42);
   vec3 wall=texture2D(concrete,faceuv*.202).rgb*vec3(5.4,5.8,7.72);
   float high=smoothstep(.275,.59,diffuseColor.g);
   vec3 shade=vec3(1.);
   ${mo?`
   vec3 ceramic=texture2D(paver,faceuv*.325).rgb*vec3(4.66,5.6,7.1);
   float retainingWall=(1.-apron)*step(wp.y,4.97)*step(35.,wp.z)*(1.-high);
   float trim=(1.-apron)*step(wp.y,13.4)*high;
   vec2 unit=faceuv*vec2(4.5,8.);
   vec2 thick=fwidth(unit)*.65+.008;
   vec2 gaps=1.-smoothstep(vec2(.005),thick+.017,abs(fract(unit+.5)-.5));
   shade=mix(mix(plasterSample,wall,.53),ceramic,.56*apron);
   shade=mix(shade,grit,retainingWall*.88);
   shade*=1.-trim*max(gaps.x,gaps.y)*.43*(1.-smoothstep(.24,.66,max(thick.x,thick.y)));
   shade=mix(vec3(.96),shade,.39+retainingWall*.61);
   float canopy=(1.-step(-.94,wc.y))*step(wp.x,-15.)*step(12.,wp.y)*step(wp.y,18.);
   vec2 cells=mat2(.74,-.674,.674,.74)*wp.xz/vec2(1.49,1.84);
   vec2 g2=abs(fract(cells+.5)-.5);
   float gap=1.-smoothstep(.001,.008+fwidth(cells.x),min(g2.x,g2.y));
   shade*=mix(vec3(1.),vec3(1.12,1.047,.91)*(1.-.54*gap),canopy);
   shade*=1.+(.08*weather+.065*streak+.042*fine)-.08*(1.-apron);
   `:`
   float old=smoothstep(0.,1.71,max(0.,wp.y-2.74));
   float patches=clamp(.074-.63*weather-.49*mottled+.11*streak,0.,.58);
   shade=mix(plasterSample,grit,.29+patches);
   shade*=.83+.21*old+.125*streak+.092*fine+.116*weather;
   shade*=mix(vec3(1.),vec3(.875,.92,1.075),high);
   shade*=.94-patches*.45;
   // Verandas and window reveals are partially screened from the sky.
   float alcove=(1.-smoothstep(-.07,.13,wc.y))*smoothstep(.01,.33,wc.z);
   float px=step(8.8,wp.x)*step(wp.x,35.);
   float inside=px*(1.-smoothstep(3.28,5.57,wp.z))+(1.-px)*(1.-smoothstep(3.,4.66,wp.z));
   shade*=1.-.44*alcove*inside*step(1.,wp.z)*step(wp.y,14.5);
   `}
   diffuseColor.rgb*=clamp(shade,vec3(.22),vec3(1.55));`
  }
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+patch).replace('#include <opaque_fragment>',ends+'\n#include <opaque_fragment>')
 }
 return m
}
// Crossed depth-writing branch clusters from orthographic Cycles renders.
// Volumetric crown and trunk remain separate, and the cards never turn to face the lens.
let mats,seed=91
function rand(){seed=(seed*16807)%2147483647;return seed/2147483647}
export function botanics(){
 const list=['island_tree_02','tree_small_02','shrub_02','crown','crown']
 mats=list.map((key,i)=>{
  const m=new T.MeshLambertMaterial({map:images[key],side:T.DoubleSide,alphaTest:i===2?.18:.28,alphaToCoverage:true})
  m.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`
    vec3 leafDir=normalize(vec3(normal.x*.37,normal.y*.31,normal.z*.37)+mat3(viewMatrix)*vec3(.013,.86,.12));
    normal=leafDir;
   `).replace('#include <opaque_fragment>',`
    outgoingLight=mix(outgoingLight,diffuseColor.rgb,.23);
    #include <opaque_fragment>`)
  }
  return m
 })
}
const leafPlane=new T.PlaneGeometry()
export function realTree(b,x,y,z,h,w,far=false){
 const i=w/h<.37?1:0,a=rand()*PI
 const dh=h*(i?1.068:1.248)
 const dw=w*(i?2.98:2.25)
 const tone=new T.Color().setRGB(.7+rand()*.4,.82+rand()*.32,.68+rand()*.41).multiplyScalar(.68+rand()*.49)
 if(h<3.5)return shrub(b,x,y,z,h,w)
 for(let j=0;j<(far?2:3);j++){
  const u=a+PI*j/(far?2:3)
  b.at(leafPlane,tone,mats[i],V(x,y,z+h*.49),[(rand()-.5)*.27,u,0],[dw,dh,1])
 }
 const color=new T.Color().setRGB(.32+rand()*.34,.57+rand()*.29,.31+rand()*.36)
 for(let j=0;j<(far?3:6);j++){
  const k=a+2.4*j,z1=j===0?.746:.556+.19*rand()
  const width=(j===0?3.25:2.13)*w
  const u=j===0?0:cos(k)*w*.574,v=j===0?0:sin(k)*w*.58
  b.at(leafPlane,color,mats[3],V(x+u,y+v,z+h*z1),[(rand()-.5)*1.42,k,0],[width,j===0?h*.933:h*.61,1])
 }
 if(!far){
  // Off-axis crown, so that a steep top view retains volume as well.
  for(let j=0;j<2;j++){
   const k=a+PI*.74*j
   b.at(leafPlane,tone,mats[0],V(x+cos(k)*w*.19,y+sin(k)*w*.19,z+h*(.67+.062*j)),[-.49+1.18*j,k,0],[1.84*w,h*.72,1])
  }
 }
}
export function shrub(b,x,y,z,h,w){
 const a=rand()*PI,shade=new T.Color().setRGB(.61+rand()*.28,.81+rand()*.28,.56+rand()*.25)
 for(let j=0;j<4;j++){
  b.at(leafPlane,shade,mats[3],V(x,y,z+h*.53),[j*.49-.67,a+1.23*j,0],[w*2.61,h*1.39,1])
 }
 for(let j=0;j<3;j++)
  b.at(leafPlane,shade,mats[2],V(x+rand()*.2,y,z+h*.48),[.21*j-.28,a+1.04*j,0],[2.67*w,h*1.07,1])
}
export function planting(scene){
 const hedges=new Batch(),shrubs=new Batch(),wilds=new Batch()
 const line=(b,x,y,X,Y,z,w,h)=>{
  let N=Math.ceil(Math.hypot(x-X,y-Y)/.36)
  for(let k=0;k<=N;k++){
   let t=k/N
   shrub(b,x+(X-x)*t+(rand()-.5)*.26,y+(Y-y)*t+(rand()-.5)*.24,z,h*(.83+.32*rand()),w)
  }
 }
 for(const loop of [[[9,-23],[18,-23],[18,-14],[9,-14],[9,-21]],[[26,-23],[26,-14],[46,-13],[46,-24],[27,-23]],[[51,-13],[60,-13],[62,-22],[51,-25],[51,-15]],[[4,-39],[18,-41],[43,-41],[61,-40]],[[1,-7],[1,-19],[-1,-22]]])
  for(let j=1;j<loop.length;j++)line(hedges,...loop[j-1],...loop[j],3.31,.76,.93)
 for(let i=0;i<150;i++){
  let a=i*2.4,l=2.35+rand()*1.58
  shrub(hedges,19+cos(a)*l,-32.83+sin(a)*l,3.42,.40+rand()*.51,.36)
 }
 for(let i=0;i<158;i++){
  let x=-25+rand()*102,y=12+rand()*8
  realTree(hedges,x,y,2.97,3+rand()*6,1.33+rand()*3.6,true)
 }
 for(let [x,y,w,h]of [[-13,-33,4,8.2],[-18,-33,4.7,10],[6,-7,1.9,5],[56,-34,6.2,12],[61,-15,4,12.4],[4,-26,2.1,5.5],[73,-25,4.6,9.4],[53,-38,3.5,7.9],[0,-41,3,7.1]]){
  realTree(hedges,x,y,3.1,h,w)
 }
 line(shrubs,-43.39,-30.48,-40,-34.49,5.79,.96,1.44)
 line(shrubs,-40,-34.49,-29,-38.96,5.84,1.02,1.52)
 for(let j=0;j<13;j++)shrub(shrubs,-1.4+4.11*rand(),-28+rand()*2.4,5.21,1.2,.71)
 for(let i=0;i<4;i++)line(shrubs,20+13*i,-44.9,24+13*i,-44.9,5.19,.8,1.55)
 for(let i=0;i<830;i++){
  let x=rand()*358-102,y=23+rand()*146
  if(x<40&&y<43||x<0&&y<64)continue
  let z=height(x,y)
  realTree(wilds,x,y,z-1.7,7+rand()*14,5+rand()*7,true)
 }
 let old=hedges.put(scene),recent=shrubs.put(scene),all=wilds.put(scene,false,true)
 return p=>{
  old.visible=p<2.63;old.scale.y=Math.max(.001,1-ss(2.43,2.63,p))
  recent.visible=p>3.37;recent.scale.y=Math.max(.001,ss(3.37,3.61,p))
 }
}
