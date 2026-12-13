import {buildingSite,districtLights} from './cinema/works.js'
import {lifting} from './cinema/rig.js'
import {horizon} from './horizon.js'
import {loadImages,finish} from './studio.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {gunzipSync} from 'fflate'
import {canvas,tex,T,V,ss,lerp,r,clip,cos,sin,PI,mesh,terrainShader,Batch,titlePlane} from './geo.js'
import {lightScene,land,plants} from './env.js'
import {streets,town,pedestrians} from './street.js'
import {workSites} from './construction.js'
import phases from './phases.json'
const max=8
export const vec=(seq,p)=>{
 let i=Math.min(max-1,Math.max(0,Math.floor(p))),t=ss(0,1,p-i)
 return seq[i].map((q,j)=>lerp(q,seq[i+1][j],t))
}
function buildCrane(scene){
 let crane=new T.Group(),b=new Batch(),base=new Batch(),yellow=0xda8b2f,rd=0xa94423
 for(let j of [-1,1])for(let k of [-1,1])base.box(j*1.18,k*1.18,98,.22,.22,196,yellow)
 for(let i=0;i<49;i++){
  let z=i*4
  for(let k of [-1,1]){
   base.beam([k*1.18,-1.18,z],[k*1.18,1.18,z+4],.088,yellow)
   base.beam([-1.18,k*1.18,z],[1.18,k*1.18,z+4],.085,yellow)
   base.box(0,k*1.18,z,2.52,.18,.19,yellow);base.box(k*1.18,0,z,.18,2.54,.19,yellow)
  }
 }
 base.put(crane).position.y=-196
 for(let j of [-1,1]){
  b.box(12,j,1,61,.18,.22,yellow);b.box(12,j,3.06,61,.18,.19,yellow)
  for(let k=-18;k<42;k+=2)b.beam([k,j,k%4?3:1],[k+2,j,k%4?1:3],.103,yellow)
  b.beam([0,j*.25,13],[j*2,j*.64,1],.17,yellow)
 }
 for(let x of [-17,19,39])b.beam([0,0,12.85],[x,0,3],.066,0x463a30)
 b.box(-15.1,0,.37,5.6,3,3,0xaba797);b.box(1.24,1.2,2.1,3.52,3.11,3.82,0xb69150);b.box(1.27,1.36,2.48,3.63,3.2,1.81,0x395865)
 
 const jib=b.put(crane)
 const deck=new Batch()
 for(let k of [-1,1]){
  deck.box(0,k*10.74,-.7,40.62,.19,1.65,0xb48c46);deck.box(0,k*10.74,.45,40.62,.12,.16,yellow)
  for(let j=-19;j<=20;j+=2)deck.box(j,k*10.74,.04,.11,.11,1.2,yellow)
 }
 deck.box(0,0,-.27,39.94,21.03,.34,0xa99989)
 let df=deck.put(scene)
 scene.add(crane)
 const liftKit=lifting(scene,jib,df,crane)
 return (p,t)=>{
  let lift=ss(5.24,5.32,p)*(1-ss(6.22,6.56,p))
  crane.visible=lift>.005;df.visible=p>5.3&&p<6.03
  if(!crane.visible)return
  liftKit(p,t)
  let h=69.65+73.96*ss(5.3,6,p)
  crane.position.copy(V(-30.7,9.5,(h+16.8)*lift));jib.rotation.y=-.74+sin(t*.196)*.63
  df.position.copy(V(-23.44,-8.97,h));df.rotation.y=.434;df.scale.x=1.045
 }
}
async function buildings(scene,bytes,mirror,light){
 
 const gltf=await new GLTFLoader().parseAsync(bytes.buffer,'')
 const objects=[]
 for(let root of gltf.scene.children){
  let name=root.userData.part||root.name,t=phases[name]
  if(!t)throw Error('missing phase '+name)
  let b=new T.Box3().setFromObject(root),end=new T.Plane(new T.Vector3(0,-1,0),999)
  root.traverse(child=>{
   if(!child.isMesh)return
   const glass=child.material.name.startsWith('Glass'),tile=child.material.name.startsWith('Clay')
   child.castShadow=true;child.receiveShadow=true
   let m=terrainShader(new T.MeshLambertMaterial({vertexColors:true,side:tile||glass?T.DoubleSide:T.FrontSide}),glass?.02:tile?.28:.16,glass)
   if(!glass)finish(m,tile?'clay':child.material.name.startsWith('Metal')?'steel':name==='Estate'||name==='Garden'||name==='Plaza'?'grounds':['Retreat','WestLodge','Pavilion','SouthWing','Central','Link','Temple'].includes(name)?'lime':'finish')
   m.clippingPlanes=[end];m.clipShadows=true
   if(glass&&['Curtain','LiftCore','PhaseOne','Canopy','Atrium'].includes(name)){
    const prepare=m.onBeforeCompile
    m.onBeforeCompile=shader=>{
     prepare(shader)
     shader.uniforms.mirroredCity={value:mirror.texture}
     shader.fragmentShader='uniform samplerCube mirroredCity;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 reflected=R;
      reflected.y+=clamp((wp.y-12.)*.0055,-.13,.86)*length(R.xz);
      float fk=fract((wp.y-3.1)/3.69768);
      float band=smoothstep(.30,.34,fk);
      float paneKey=fract(sin(dot(floor(vec2((wp.x-wp.z*.61)*.67,(wp.y-3.1)/3.69768)),vec2(1.232,8.34)))*2789.27);
      float ripple=.004*sin((wp.x+wp.z)*4.1)+.003*cos(wp.y*1.74);
      reflected+=vec3(ripple,.016*(paneKey-.56)+ripple,.007*cos(wp.z*2.7));
      float warp=texture2D(speckle,(wp.xz+wp.y*.18)*.00071).r-.65;
      reflected.xz+=vec2(warp,-warp)*.013;
      float lower=1.-smoothstep(16.,52.,wp.y);
      // Offsetting this local reflection probe damps the vertical stretching below the canopy.
      reflected.y-=smoothstep(.18,.9,reflected.y)*lower*.36;
      vec3 envCity=textureCube(mirroredCity,normalize(reflected)).rgb;
      float pane=smoothstep(.14,.35,diffuseColor.g);
      float windowLevel=smoothstep(.06,.26,reflected.y);
      vec3 baseTint=mix(vec3(.008,.048,.076),vec3(.018,.143,.235),windowLevel);
      float inner=step(.81,paneKey)*band;
      float opacityVary=(.82+.28*paneKey)*mix(.69,1.,band);
      vec3 lightLouver=vec3(.133,.153,.142)*inner*(.73+.27*cos(wp.y*32.));
      vec3 coated=envCity*vec3(.21,.675,.856);
      coated=mix(coated,coated*vec3(.47,.66,.83),windowLevel);
      vec3 trans=mix(baseTint,outgoingLight,.16)+lightLouver;
      float k=.55+.24*fres+.12*(1.-smoothstep(10.,103.,wp.y));
      outgoingLight=mix(outgoingLight,mix(trans,coated,k)*(.76+.77*diffuseColor.g)*opacityVary,.91+.085*pane);
      float canopy=(1.-smoothstep(11.1,14.35,wp.y))*step(-42.,wp.x);
      vec2 lobbyUv=vec2((wp.x-wp.z*.66)*.22,(wp.y-.38)*.32);
      float lamp=1.-smoothstep(.003,.022,abs(fract(lobbyUv.y+.07)-.45));
      float bay=smoothstep(.03,.61,fract(lobbyUv.x));
      outgoingLight=mix(outgoingLight,outgoingLight*vec3(.48,.44,.35)+vec3(.021,.035,.019)+vec3(1.,.65,.31)*lamp*bay,canopy*.71);
      #include <opaque_fragment>`)
    }
    m.customProgramCacheKey=()=>'blue-laminated'
   }
   if(glass&&['Retreat','WestLodge','Pavilion','Central','Link','SouthWing'].includes(name)){
    const prepare=m.onBeforeCompile
    m.onBeforeCompile=s=>{
     prepare(s)
     s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      float innerPane=texture2D(speckle,vec2(wp.x+wp.z,wp.y)*.0022).g;
      float blind=smoothstep(.816,.936,innerPane)*(.72+.28*cos((wp.x+wp.z)*53.));
      outgoingLight*=.48+innerPane*.14;
      outgoingLight+=vec3(.094,.095,.074)*blind+vec3(.027,.034,.045)*fres;
      #include <opaque_fragment>`)
    }
    m.customProgramCacheKey=()=>'sash-glass'
   }
   if(glass){
    const before=m.onBeforeCompile,id=m.customProgramCacheKey()
    m.customProgramCacheKey=()=>id+'-ward'
    m.onBeforeCompile=sh=>{
     before(sh)
     sh.uniforms.dusk=light.dark
     sh.fragmentShader='uniform float dusk;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
      float fy=(wp.y-3.1)/3.69768, fx=wp.x*.48+wp.z*.236;
      float room=fract(113.834*fract((floor(fx)*.1031+floor(fy)*.393)*fract(floor(fx)*.32+floor(fy)*.025)));
      float ward=smoothstep(.45,.54,fract(fy))*(1.-smoothstep(.88,.934,fract(fy)));
      float night=smoothstep(room*.55+.05,room*.55+.33,dusk);
      float warm=(1.-step(.48,room))*night;
      vec3 lampColor=mix(vec3(.82,.91,1.),vec3(1.,.733,.347),step(.18,room));
      outgoingLight=outgoingLight*(1.-dusk*.83)+lampColor*warm*ward*(.255+.27*room)*smoothstep(.1,.2,fract(fx))*(1.-smoothstep(.8,.87,fract(fx)));
      #include <opaque_fragment>`)
    }
   }
   child.material=m
  })
  objects.push({root,t,b,end,name})
 }
 scene.add(gltf.scene)
 const sign=titlePlane(scene,'香江養和園',6.45,.75,22,-5.883,13.823,'#513a24','#ffeaaa',0,'"Noto Serif TC",serif',true)
 const sign2=titlePlane(scene,'養和醫院',4.78,.89,21,-12.57,7.16,'#375349','#e7d9ab',0,'"Noto Serif TC",serif',true)
 const signs=new T.Group();scene.add(signs)
 function lettering(x,y,z,w,h,angle,cn,en,size){
   const ctx=canvas(1664,512)
   ctx.clearRect(0,0,1664,512)
   ctx.fillStyle='#222934';ctx.textAlign='center';ctx.textBaseline='middle'
   ctx.font='600 '+size+'px "Song",serif';ctx.fillText(cn,832,175,1520)
   ctx.font='bold 89px "Times New Roman",serif';ctx.fillText(en,832,348,1500)
   const plate=mesh(new T.PlaneGeometry(w,h),new T.MeshLambertMaterial({map:tex(ctx),transparent:true,depthWrite:false,alphaTest:.04}),signs,false,true)
   plate.position.copy(V(x,y,z));plate.rotation.y=angle
 }
 lettering(-28.92,-39.76,5.93,5.11,1.52,-.354,'養 和 醫 院','HONG KONG SANATORIUM & HOSPITAL',147)
 lettering(29.05,-49.03,3.91,3.25,.84,-.024,'養  和  醫  院','HONG KONG SANATORIUM & HOSPITAL',171)
 lettering(19.01,-48.8,3.94,5.32,1.08,-.024,'日 夜 門 診　假 日 照 常','24 HOURS OUTPATIENT SERVICE',158)
 const logo=new Batch()
 for(let [w,h]of [[.19,.68],[.68,.19]]) logo.box(29,-48.98,5.11,w,.11,h,0x1d5345)
 for(let k of [-1,1]){logo.box(29+k*.49,-49,5.13,.082,.11,.99,0x2c4142);logo.box(29,-49,5.13+k*.47,1.04,.11,.085,0x2c4142)}
 logo.put(signs)
 const arrivals=new T.Group()
 scene.add(arrivals)
 titlePlane(arrivals,'→   Entry　入口　　　　No entry   ⊘',7.16,.52,-40.5,-23.41,7.64,'#e0e0dc','#273d32',1.095,'sans-serif')
 titlePlane(arrivals,'P   TAXI',1.89,.75,-39.3,-32.65,7.18,'#10252b','#f6dc96',-.54,'sans-serif')
 const bb=new Batch()
 bb.cyl(-39.3,-32.65,5.81,.08,2.11,0x686e75)
 for(let i of [-1,1])bb.cyl(-40.5+i*1.66,-23.41+i*3.15,6.10,.088,3.2,0x9a9f9f)
 bb.put(arrivals)

 gltf.scene.visible=false
 const liftStage=buildingSite(scene,objects)
 return (p,t=0)=>{
  gltf.scene.visible=true
  for(let {root,t,b,end,name} of objects){
   let a=ss(t[0],t[1],p)*(t.length>2?1-ss(t[2],t[3],p):1)
   root.visible=a>.00002
   end.constant=lerp(b.min.y-.06,b.max.y+.06,a)
   if(name==='WhiteFront'&&p>=4){
    // the first phase envelope remains in place until covered by the curtain wall
    root.visible=p<6.245;end.constant=78
   }
  }
  liftStage(p,t)
  sign.visible=p<1.32;sign2.visible=p>1.68&&p<3.4;signs.visible=p>3.48;arrivals.visible=p>4.9
 }
}
const POS=[
 [[16,-11,7.2,.38,.232,68],[25,-12,8,.42,.38,103],[22,-13,12,-.37,.402,105],[35,-19,16,-.57,.37,145],[10,-15,30,.37,.33,191],[-22,5,29,-1.97,.94,221],[1,-12,81,.44,.22,330],[0,-17,70,.63,.118,292],[3,-17,70,.396,.13,283]],
 [[20,-6,9,-.26,.02,47],[24,-7,9,-.43,.053,52],[20,-9,13,-.43,.035,52],[38,-30,16,-.72,-.061,70],[13,-13,29,.17,-.11,143],[9,-13,32,.05,-.11,147],[1,-14,68,.19,-.19,262],[-6,-14,65,.52,-.233,251],[-6,-14,66,.41,-.235,250]],
 [[13,-14,2,0,1.1,173],[14,-15,3,0,1.1,173],[13,-14,6,0,1.1,178],[14,-18,8,0,1.1,186],[11,-16,15,0,1.03,228],[10,-14,17,0,1.03,235],[7,-12,36,0,.94,319],[7,-12,36,0,.94,319],[7,-12,36,0,.94,319]],
 [[21,-55,5.2,-.5,-.058,34],[23,-55,5.2,-.38,-.06,36],[27,-55,6,-.5,-.074,36],[34,-54,8,-.52,-.112,43],[22,-53,10,-.5,-.15,46],[20,-53,10,-.43,-.15,45],[22,-53,11,-.45,-.17,47],[23,-53,11,-.42,-.17,48],[20,-53,11,-.5,-.17,48]]
]
function compositor(renderer,scene,cam,small){
 const target=new T.WebGLRenderTarget(16,16,{depthBuffer:true,depthTexture:new T.DepthTexture(16,16,T.UnsignedIntType),samples:small?0:4,type:small?T.UnsignedByteType:T.HalfFloatType})
 const post=new T.Scene(),screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const uniforms={film:{value:new T.Vector4()},photo:{value:target.texture},zbuffer:{value:target.depthTexture},pixel:{value:new T.Vector2()},range:{value:new T.Vector2(cam.near,cam.far)},focal:{value:1},era:{value:0}}
 const shader=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms,
 vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`uniform sampler2D photo,zbuffer;uniform vec4 film;
 varying vec2 st;uniform vec2 pixel,range;uniform float focal,era;
 float depth(vec2 u){return range.x*range.y/(range.y-texture2D(zbuffer,u).r*(range.y-range.x));}
 float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005838))));}
 void main(){
  vec3 src=texture2D(photo,st).rgb;
  float d=depth(st);
  float noise=hash(gl_FragCoord.xy),stepAngle=6.283*noise;
  vec2 dr=vec2(cos(stepAngle),sin(stepAngle));
  float ao=0.;
  float radius=clamp(focal/(d+.01),4.,58.);
  if(d<480.) {
   for(int i=0;i<14;i++){
    vec2 off=dr*pixel*(1.3+radius*(float(i)*.069));
    float a=d-depth(st+off),b=d-depth(st-off);
    float u=clamp(a/(.11+d*.00048),-1.,1.)*smoothstep(-6.3,-.035,-abs(a));
    float v=clamp(b/(.11+d*.00048),-1.,1.)*smoothstep(-6.3,-.035,-abs(b));
    ao+=max(0.,u+v);
    dr=mat2(-.73736,-.67549,.67549,-.73736)*dr;
   }
  }
  src*=1.-min(.63,ao*.052)*smoothstep(-625.,-233.,-d);
  src=pow(max(src,vec3(.0001)),vec3(1.09));
  src*=vec3(1.04,1.025,1.025);
  vec3 top=max(src-vec3(.58),vec3(0.));
  src=min(vec3(.58),src)+top/(1.+2.12*top);
  float lum=dot(src,vec3(.2126,.7152,.0722));
  src=mix(vec3(lum),src,.936)+vec3(.001,.003,.006)*(1.-lum);
  src.r*=1.+era*.029;src.b*=1.-era*.012;
  src=mix(vec3(dot(src,vec3(.22,.67,.11))),src,1.-era*.105);
  
  if(film.x>.0){
   // Photochemical response, warm highlights and silver shadows. Keep the subject sharp.
   float sepia=film.z;
   float warm=(1.-film.w)*.055;
   float shadow=1.-smoothstep(.045,.57,lum);
   vec3 glow=vec3(0.);
   vec3 blur=vec3(0.);
   float dof=clamp( (abs(d-film.y)/max(1.,d)-.28)*2.4,0.,4.8);
   vec2 a=vec2(.843,.538);
   for(int k=0;k<10;k++){
    float q=float(k)*.093+.14;
    vec3 sampleA=texture2D(photo,st+a*pixel*q*vec2(19.,11.)).rgb;
    glow+=max(sampleA-vec3(.505),vec3(0.));
    blur+=texture2D(photo,st+a*pixel*q*dof*1.41).rgb;
    a=mat2(-.73736,-.67549,.67549,-.73736)*a;
   }
   src+=glow*.016;
   src=mix(src,blur*.086,smoothstep(.2,2.,dof)*.715);
   src*=vec3(1.055,.992,.911)*(1.-shadow)+vec3(.83,.977,1.116)*shadow;
   float grey=dot(src,vec3(.269,.635,.096));
   vec3 silver=grey*vec3(1.115,1.011,.837)+vec3(.008,.004,.001);
   src=mix(src,silver,sepia);
   src=max(vec3(.001),src*1.135-.012)+vec3(.002,.006,.008);
   src*=mix(vec3(1.),vec3(.52,.733,1.),film.w);
   src*=1.-.119*pow(length((st-.5)*vec2(1.5,1.24)),2.);
   float grain=hash(gl_FragCoord.xy+vec2(97.,19.)*floor(film.x*24.))-.5;
   src+=grain*(.0055+sepia*.015)*smoothstep(.02,.43,grey);
  }
  vec2 v=st-.5;src*=1.037-.429*dot(v,v);
  gl_FragColor=vec4(src,1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb+=(noise-.5)*.009;
 }`})
 mesh(new T.PlaneGeometry(2,2),shader,post,false,false)
 return {resize(w,h){target.setSize(w,h);uniforms.pixel.value.set(1/w,1/h);uniforms.focal.value=h*1.66},render(p,shot){
  if(shot)uniforms.film.value.set(shot.t+.01,shot.view[5],1.-ss(1.92,3.65,p),shot.dusk)
  else uniforms.film.value.set(0,0,0,0)
  uniforms.era.value=1-ss(2,6,p);renderer.setRenderTarget(target);renderer.render(scene,cam);renderer.setRenderTarget(null);renderer.render(post,screen)
 }}
}
export async function world(canvas,raw,change){
 let small=matchMedia('(max-width:760px)').matches
 let renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false})
 renderer.localClippingEnabled=true
 let scene=new T.Scene(),cam=new T.PerspectiveCamera(37,1,.75,1900)
 const [,response]=await Promise.all([loadImages(),fetch(raw)])
 if(!response.ok)throw Error('Cannot load model')
 const bytes=new Uint8Array(await response.arrayBuffer())
 let light=lightScene(renderer,scene,small)
 const mirror=new T.WebGLCubeRenderTarget(small?512:1024,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const capture=new T.CubeCamera(.25,1460,mirror)
 let anim=buildings(scene,bytes[0]===31&&bytes[1]===139?gunzipSync(bytes):bytes,mirror,light)
 land(scene)
 let roads=streets(scene),local=town(scene),distant=horizon(scene),city=p=>{local(p);distant(p)},trees=plants(scene,small),actors=pedestrians(scene),crane=buildCrane(scene),build=workSites(scene),update=await anim
 // Build the environment from the local scene only. No panorama image is embedded or fetched.
 districtLights(scene,light)
 capture.position.copy(V(-27,-22,14))
 light(8,capture);trees(8);roads(8);city(8);build(8);crane(8,0)
 scene.updateMatrixWorld(true)
 const shadow=renderer.shadowMap.enabled
 renderer.shadowMap.enabled=false
 capture.update(renderer,scene)
 renderer.shadowMap.enabled=shadow
 let post=compositor(renderer,scene,cam,small)
 let streetStart=null,streetTime=0; let f=0,h=0,mode=0,theta=0,phi=0,zoom=1,targetZoom=1,drag={},focus=null,ref=null,camFrom=null,transition=1,ox=0,oy=0,oz=0,lowResolution=false,ultra=true
 function resize(){
  let w=canvas.clientWidth,H=canvas.clientHeight;if(!w||!H)return
  f=w;h=H
  let ratio=Math.min(Math.max(devicePixelRatio,1.4),small?1.85:2.1,Math.sqrt((small?9.6e5:3.84e6)/(w*H)))*(lowResolution?.77:1)
  if(!ultra)ratio=Math.min(devicePixelRatio,1.08,Math.sqrt(1.32e6/(w*H)))*(lowResolution?.78:1)
  let W=Math.round(w*ratio),HH=Math.round(H*ratio)
  renderer.setSize(W,HH,false);cam.aspect=w/H;cam.updateProjectionMatrix();post.resize(W,HH)
 }
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 function move(k=0,point=null){
  const stillPose=point?.length>6||focus?.length>6
  if(stillPose&&!reduced.matches)canvas.animate([{opacity:.46},{opacity:1}],{duration:345,easing:'ease-out'})
  camFrom=ref&&!stillPose?ref.slice():null;if(k===3)streetStart=null;mode=k;focus=point
  targetZoom=zoom=1;theta=phi=ox=oy=oz=0;transition=reduced.matches||stillPose?1:0
  change()
 }
 function dolly(amount){targetZoom=Math.min(2.3,Math.max(.27,targetZoom*amount));change()}
 function dist(){let [a,b]=Object.values(drag);return b?Math.hypot(a.x-b.x,a.y-b.y):0}
 canvas.addEventListener('pointerdown',e=>{
  canvas.setPointerCapture(e.pointerId);drag[e.pointerId]={x:e.clientX,y:e.clientY};canvas.classList.add('dragging')
 })
 canvas.addEventListener('pointermove',e=>{
  let p=drag[e.pointerId];if(!p)return
  let old=dist(),dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY
  if(old)dolly(old/Math.max(2,dist()))
  else if((e.buttons&2)||e.shiftKey){
   let factor=ref[5]*.62/h
   ox-=dx*cos(ref[3])*factor;oy-=dx*sin(ref[3])*factor;oz+=dy*factor
   ox=Math.max(-85,Math.min(85,ox));oy=Math.max(-85,Math.min(85,oy));oz=Math.max(-9,Math.min(113,oz))
   change()
  }else{theta-=dx*.0064;phi+=dy*.005;phi=Math.max(-1.36,Math.min(1.36,phi));change()}
 })
 for(let ev of ['pointercancel','pointerup','lostpointercapture'])canvas.addEventListener(ev,e=>{delete drag[e.pointerId];if(!Object.keys(drag).length)canvas.classList.remove('dragging')})
 canvas.addEventListener('wheel',e=>{e.preventDefault();dolly(Math.exp(Math.max(-.33,Math.min(.33,e.deltaY*.0014))))},{passive:false})
 canvas.addEventListener('contextmenu',e=>e.preventDefault())
 new ResizeObserver(()=>{resize();change()}).observe(canvas);resize()
 function render(p,t,dt,locked=null,shot=null){

  let a=focus||vec(POS[mode],p)
  zoom=lerp(zoom,targetZoom,reduced.matches?1:1-Math.exp(-dt*15))
  if(Math.abs(zoom-targetZoom)<.0003)zoom=targetZoom
  transition=Math.min(1,transition+dt*1.06)
  let [x,y,z,az,el,d]=a
  // When a viewer leaves the screening to orbit a scene, keep the shot's
  // geometry, sun position and grade. Navigation clears the saved pose.
  if(a.length===8&&!locked){shot=a[7];p=shot.phase}
  if(a.length===7){
   const eye=V(x+d*cos(el)*sin(az),y-d*cos(el)*cos(az),z+d*sin(el))
   az+=theta;el=Math.min(1.5,Math.max(-1.5,el+phi))
   ref=[eye.x+ox-d*cos(el)*sin(az),-eye.z+oy+d*cos(el)*cos(az),eye.y+oz-d*sin(el),az,el,d,Math.max(24,Math.min(111,a[6]*zoom+(cam.aspect<1.2?8:0)))]
  }else{
   let k=cam.aspect<1.25?Math.min(1.6,1.25/cam.aspect):1
   d=d*zoom*k;az+=theta;el=Math.min(1.53,Math.max(-.249,el+phi,Math.asin(Math.max(-1,Math.min(1,(4-z-oz)/d)))))
   ref=[x+ox,y+oy,Math.max(2,z+oz),az,el,d,a.length===8?Math.min(84,a[6]):37]
  }
  if(camFrom&&transition<1){
   let u=ss(0,1,transition)
   ref=ref.map((q,j)=>lerp(camFrom[j],q,u))
  }
  if(locked)ref=locked.slice()
  ;[x,y,z,az,el,d]=ref
  if(cam.fov!==(ref[6]||37)){cam.fov=ref[6]||37;cam.updateProjectionMatrix()}
  if(a.length===8&&!locked&&a[7].shift&&f&&h){
   if(!cam.view?.enabled||cam.view.fullWidth!==f||cam.view.fullHeight!==h)cam.setViewOffset(f,h,0,-h*a[7].shift,f,h)
  }else if(cam.view?.enabled)cam.clearViewOffset()
  cam.position.copy(V(x+d*cos(el)*sin(az),y-d*cos(el)*cos(az),Math.max(2,z+d*sin(el))))
  cam.lookAt(V(x,y,z));cam.updateMatrixWorld()
  if(mode===3&&streetStart===null)streetStart=t
  streetTime=mode===3&&!locked?t-streetStart-3.6:t
  light(p,cam,shot);update(p,t);build(p);trees(p);city(p);roads(p);actors(p,streetTime);crane(p,t)
  post.render(p,shot)
  return {angle:az,need:transition<1||zoom!==targetZoom,cam}
 }
 function project(pt){let v=V(...pt).project(cam);return [(v.x+1)*f*.5,(1-v.y)*h*.5,v.z]}
 function paired(left,right,c1,c2,point,state,t){
   const old={ref,transition,camFrom,zoom}
   const scale=Math.min(2,Math.max(1.24,devicePixelRatio),Math.sqrt(3.5e6/(c1.clientWidth*c1.clientHeight)))
   let W=Math.round(c1.clientWidth*scale),H=Math.round(c1.clientHeight*scale)
   f=W;h=H;renderer.setSize(W,H,false);cam.aspect=W/H;cam.updateProjectionMatrix();post.resize(W,H)
   for(let [which,c]of [[left,c1],[right,c2]]){
    c.width=W;c.height=H
    render(which,0,0,point);c.getContext('2d',{alpha:false}).drawImage(canvas,0,0)
   }
   ref=old.ref;camFrom=old.camFrom;transition=old.transition;zoom=old.zoom;resize()
   render(state,t,0);change()
  }
 function raster(W,H){
  renderer.setSize(W,H,false);cam.aspect=W/H;cam.updateProjectionMatrix();post.resize(W,H)
 }
 return {render,resize,raster,quality:fine=>{ultra=fine;lowResolution=false;resize();change()},dolly,move,project,paired,mode:()=>mode,focused:()=>focus,reset:()=>move(mode),position:()=>ref,adjust:()=>{if(!lowResolution){lowResolution=true;resize()}},details:()=>renderer.info.render}
}
