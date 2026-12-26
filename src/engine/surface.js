// Materials. Every opaque surface goes through one lit fragment shader; a module supplies only the parts that
// differ (vertex motion, surface pattern, cut-out alpha). A matching depth twin is made for the shadow maps.
import {T,Pass,U,ask,picture} from './util.js'
import {LIGHT,GBUF} from './light.js'
export const LAYERS=['lime','render','mosaic','granite','stoneclad','concrete','asphalt','paver','turf','ground','rooftile','gravelroof','timber','bark','metal','weather']
// Photographs of rooms, sixteen on a sheet, for whoever looks in at a window (facade.js). They follow the surfaces in the same stack, so they need no texture unit of their own.
export const ROOMS=['rooms_home','rooms_old','rooms_ward','rooms_shop']
// Photographs of faces, worn cloth and hair for the people (people.js), on top of the same stack. They hold no colours but by how much a spot differs from what is round it; .4 is no difference.
export const FOLK=['faces_men','faces_women','cloth','hair']
// name: [texture, roughness, metal, normal strength, mottling, streaking, wet response, texture contrast, emissive]
export const MATS={
 limewash:['lime',1,0,1,.7,.68,.8,1,0],stucco:['render',1,0,1,.6,.64,.8,.9,0],paintwall:['render',.86,0,.6,.5,.7,.55,.75,0],
 mosaic:['mosaic',1,0,.8,.18,.35,.3,1.12,0],granite:['granite',1,0,1,.38,.5,.7,1,0],ashlar:['stoneclad',1,0,1,.4,.55,.7,1,0],
 stonepanel:['stoneclad',.7,0,.45,.12,.14,.45,.7,0],polished:['granite',.32,0,.08,.06,.04,.2,.8,0],
 concrete:['concrete',1,0,1,.4,.55,.9,1,0],asphalt:['asphalt',1,0,1,.4,0,1,1,0],paver:['paver',1,0,1,.35,0,.9,1,0],
 turf:['turf',1,0,1,.5,0,.4,1,0],ground:['ground',1,0,1,.5,0,1,1,0],rooftile:['rooftile',1,0,1,.4,.12,.7,1,0],
 gravel:['gravelroof',1,0,1,.4,0,.9,1,0],timber:['timber',1,0,1,.3,.15,.8,1,0],varnish:['timber',.62,0,.5,.15,.1,.4,.9,0],
 paint:['timber',.72,0,.35,.1,.12,.3,.28,0],bark:['bark',1,0,1,.3,0,.8,1,0],
 iron:['metal',.8,0,.35,.1,.12,.3,.3,0],steel:['metal',.62,.85,.5,.12,.08,.2,.7,0],brushed:['metal',.66,.55,.22,.05,.1,.15,.45,0],alu:['metal',.55,.8,.25,.05,.05,.1,.35,0],
 panel:['metal',.6,.0,.12,.05,.07,.15,.15,0],chrome:['metal',.22,1,.1,0,0,0,.2,0],gold:['metal',.42,1,.25,.05,0,.05,.4,0],
 rust:['metal',1.25,.1,1,.7,.3,.5,1,0],bamboo:['timber',.75,0,.3,.35,0,.4,.6,0],net:['render',1,0,.4,.3,0,.3,.5,0],
 cloth:['render',1.1,0,.3,.2,0,.3,.4,0],plastic:['metal',.7,0,.05,.05,0,.1,.1,0],rubber:['asphalt',1,0,.2,.1,0,.3,.3,0],
 flat:['',.7,0,0,.05,0,.2,0,0],skin:['',.55,0,0,0,0,0,0,0],glow:['',.6,0,0,0,0,0,0,1],sign:['',.5,0,0,0,0,0,0,.35],lamp:['',.5,0,0,0,0,0,0,2],
 walltile:['mosaic',1,0,.8,.14,.35,.3,.6,0], // white wall tiles, their dark grout is drawn by the shader
 satin:['metal',.6,.55,.12,.04,.06,.15,.3,0] // painted or anodised sheet: half matt, half mirror
}
export const MAT=Object.fromEntries(Object.keys(MATS).map((k,i)=>[k,i]))
const NM=Object.keys(MATS).length
export async function surfaces(renderer,{base='textures/',size=1024,aniso=8}={}){
 const n=LAYERS.length,sheets=[...ROOMS,...FOLK],all=n+sheets.length,mk=(srgb,n)=>{const rt=new T.WebGLArrayRenderTarget(size,size,n,{depthBuffer:false,generateMipmaps:false,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,colorSpace:srgb?T.SRGBColorSpace:T.NoColorSpace,anisotropy:aniso});return rt}
 const alb=mk(true,all),nrm=mk(false,n);let info={}
 try{info=await(await ask(base+'manifest.json')).json()}catch{}
 const metas=LAYERS.map(k=>info.surfaces?.[k]||info[k]||{size_m:2,mean_albedo:[.5,.5,.5]})
 const blit=new Pass('texture-layer',`uniform sampler2D t;uniform vec4 uFill;void main(){oColor=uFill.a>0.?uFill:vec4(texture(t,vUv).rgb,1.);}`,{t:U(null),uFill:U(new T.Vector4())})
 const put=async(rt,i,file,srgb,fill,last)=>{
  let tx=null
  try{tx=new T.Texture(await picture(await file));tx.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;tx.flipY=false;tx.generateMipmaps=true;tx.minFilter=T.LinearMipmapLinearFilter;tx.needsUpdate=true}catch{}
  blit.u.t.value=tx;blit.u.uFill.value.set(...(tx?[0,0,0,0]:fill));rt.texture.generateMipmaps=last;blit.render(renderer,rt,i);renderer.setRenderTarget(null);tx?.image.close?.();tx?.dispose()
 }
 // Everything is asked for at once and uploaded in order: the mip chain is built once, after the last layer.
 const get=url=>{const f=ask(url).then(r=>r.ok?r.blob():Promise.reject(Error('Cannot load '+url)));f.catch(()=>{});return f},files=LAYERS.map(k=>[get(base+k+'.webp'),get(base+k+'_n.webp')]),extra=sheets.map(k=>get(base+k+'.webp'))
 const painted=(async()=>{
 for(let i=0;i<n;i++)await put(alb,i,files[i][0],true,[...metas[i].mean_albedo,1],false)
 for(let i=n;i<all;i++)await put(alb,i,extra[i-n],true,i<n+ROOMS.length?[.3,.27,.22,1]:[.4,.4,.4,1],i===all-1)
 for(let i=0;i<n;i++)await put(nrm,i,files[i][1],false,[.5,.5,.8,1],i===n-1)
 blit.dispose()
 })();painted.catch(()=>{})
 return {alb,nrm,metas,painted,uniforms:surfaceUniforms(alb.texture,nrm.texture,metas)}
}
function surfaceUniforms(alb,nrm,metas){
 const a=[],b=[],l=[],flat=v=>U(new Float32Array(v.flatMap(q=>q.toArray())))
 for(const k in MATS){const [t,r,m,nn,mo,st,w,c,e]=MATS[k],i=LAYERS.indexOf(t),z=i<0?1:1/(metas[i].size_m?.[0]??metas[i].size_m??2);a.push(new T.Vector4(i,z,r,m));b.push(new T.Vector4(nn,mo,st,w));l.push(new T.Vector4(...(i<0?[1,1,1]:metas[i].mean_albedo),c+4*e))}
 return {tAlb:U(alb),tNrm:U(nrm),uMatA:flat(a),uMatB:flat(b),uMatC:flat(l)}
}
export const SURF=`
uniform sampler2DArray tAlb,tNrm;uniform vec4 uMatA[${NM}],uMatB[${NM}],uMatC[${NM}];
uniform highp sampler2D tHeight;uniform vec4 uHeightA; // ground height map: origin xz, size, valid
uniform vec4 uRain; // rain amount, puddles, ripple time, snow-free
float gSoil=0.,gAge=1.; // run-off below a ledge, as the kit marks it | how long this building has stood in the rain: 0 new, 1 old
struct Surf{vec3 alb;vec3 n;vec3 ng;float rough;float metal;float ao;float f0;float trans;vec3 emit;float sun;};
float groundY(vec2 xz){vec2 u=(xz-uHeightA.xy)/uHeightA.z;return textureLod(tHeight,u,0.).r;}
mat3 tangentFrame(vec3 N,vec3 p,vec2 uv){
 vec3 a=dFdx(p),b=dFdy(p);vec2 c=dFdx(uv),d=dFdy(uv);vec3 q=cross(b,N),r=cross(N,a);vec3 t=q*c.x+r*d.x,o=q*c.y+r*d.y;
 float k=inversesqrt(max(max(dot(t,t),dot(o,o)),1e-20));return mat3(t*k,o*k,N);
}
vec3 texA(int layer,vec2 uv){return texture(tAlb,vec3(uv,float(layer)),uBias).rgb;}
vec3 texN(int layer,vec2 uv){vec3 q=texture(tNrm,vec3(uv,float(layer)),uBias).rgb;return vec3(q.xy*2.-1.,q.z);}
vec3 bump(mat3 F,vec2 n,float k){n*=k;return normalize(F*vec3(n,sqrt(max(.05,1.-dot(n,n)))));}
// Wall and roof surfaces from the material table, with weather, dirt and damp.
const int GRANITE=${MAT.granite},ASHLAR=${MAT.ashlar},WALLTILE=${MAT.walltile},PAINTED=${MAT.paint},TIMBER=${MAT.timber},WEATHER=${LAYERS.indexOf('weather')};
// Share of the interval a..b of every period that a pixel of width w at x covers
float upTo(float x,float a,float b){return floor(x)*(b-a)+clamp(fract(x),a,b)-a;}
float part(float x,float w,float a,float b){return mix((upTo(x+w*.5,a,b)-upTo(x-w*.5,a,b))/w,b-a,smoothstep(.8,2.,w));}
void tableSurface(inout Surf s,int id,vec2 uv,vec3 P,vec3 tint){
 vec4 a=uMatA[id],b=uMatB[id],c=uMatC[id];float e=floor(c.w*.25+.001),con=c.w-floor(c.w*.25+.0001)*4.;
 vec2 g=uv; // how the material itself lies
 if(uv.x>8192.){ // The slats of a louvre, numbered in uv.y (slats() in kit.js). The one above throws a dark line on each. Slats finer than a pixel become the mean
  float k=floor(uv.x/16384.+.5),f=uv.y,px=max(pxOf(f)*1.4,1e-3),n=floor(f); // of lip, blade and shadow, so that a louvre far away is an even field and not a crowd of dots.
  vec2 d=k<1.5?vec2(.72,.52):k<2.5?vec2(.80,.30):vec2(.58,.30);tint*=mix(1.,d.y,part(f,px,d.x,1.));
  if(k>1.5&&k<2.5){float lip=part(f,px,0.,.26);s.ng=normalize(normalize(vec3(s.ng.x+1e-6,0.,s.ng.z))*(.74+.26*lip)+vec3(0.,.67*(1.-lip),0.));s.n=s.ng;}
  uv=vec2(dot(P.xz,normalize(vec2(-s.ng.z,s.ng.x)+1e-6)),P.y);g=id==PAINTED||id==TIMBER?vec2(.012+.125*n+.1*(f-n),uv.x+.37*n):uv;
 }
 int layer=int(a.x);vec3 col=tint;float rough=a.z;mat3 F=tangentFrame(s.ng,P,g);
 vec2 w;float up=s.ng.y,gy=uHeightA.w>0.?max(0.,P.y-groundY(P.xz)):8.;
 if(layer>=0){
  vec2 t=g*a.y;vec3 q=texA(layer,t)/max(c.rgb,vec3(.02));vec3 n=texN(layer,t);
  col*=mix(vec3(1.),q,con*mix(.55,1.,gAge));
  if(id==WALLTILE){vec2 u=uv*20.,w=pxOf(u)+1e-4,j=vec2(.095,.18),l=mix(clamp((j*.5-abs(fract(u+.5)-.5))/w+.5,0.,1.)*min(vec2(1.),j/w),j,smoothstep(vec2(.45),vec2(1.2),w));col*=1.22*(1.-.86*max(l.x,l.y));} // tiles of 100 x 50 mm with joints of nine millimetres, which turn into an even grey from afar
  // Weather is read from one picture of an old wall twelve metres wide, twice at different sizes so that it does not repeat:
  // clouds and touched-up patches, rain tracks, hairline cracks and mould, and the waves a float leaves in plaster.
  w=abs(up)>.7?P.xz:uv;vec3 A=texA(WEATHER,w*(1./12.)),B=texA(WEATHER,w*vec2(1./31.,1./37.)+.37),D=texN(WEATHER,w*(1./12.));
  float tone=(A.r-.5)*.9+(B.r-.5)*1.1,dirt;bool hewn=id==GRANITE||id==ASHLAR;
  if(hewn){ // hammered granite: grain of three centimetres and of one, and pits that keep the soot
   vec2 q=g*vec2(31.,29.);float px=max(pxOf(q.x),pxOf(q.y)),h=vnoise(q),i=vnoise(q*2.7+11.),a=1.-smoothstep(.35,1.1,px),e=1.-smoothstep(.35,1.1,px*2.7);
   col*=(1.+gAge*((h-.5)*.58*a+(i-.5)*.6*e+(vnoise(q*.23+5.)-.5)*.34))*(1.-gAge*a*.5*smoothstep(.62,.84,h*.55+i*.45));}
  col*=(1.+b.y*tone*.62)*(1.-min(.8,A.b*b.y*1.2*gAge));
  if(abs(up)<.5){
   float run=D.z*smoothstep(.50,.76,B.r)*.7+A.g*.8*smoothstep(.54,.32,B.r),q=.62*D.z+.5*A.g;
   dirt=b.z*(.34*run+1.25*smoothstep(1.02-gSoil,1.45-gSoil,q+.22)*step(.01,gSoil));
   col=mix(col,col*(hewn?vec3(.58,.57,.52):vec3(.60,.56,.48)),b.z*exp(-max(0.,gy+(A.r-.5)*1.3)*1.5)*.55*mix(.35,1.,gAge));
  }else dirt=up>.5?b.z*(.10+.75*smoothstep(.42,.60,A.r*.55+B.r*.45)):b.z*.22*A.g;
  col*=mix(vec3(1.),hewn?vec3(.36,.36,.335):vec3(.45,.43,.375),min(.82,dirt*gAge));n.xy=n.xy*b.x+D.xy*b.y*.5;
  rough=clamp(n.z*a.z+dirt*.12,.04,1.);s.n=bump(F,n.xy,1.);
 }else rough=clamp(a.z,.04,1.);
 s.ao*=mix(.72,1.,smoothstep(0.,.5,gy+step(.5,up)));
 float wet=uScene.x*b.w;if(wet>0.){float sh=smoothstep(-.35,.45,up);wet*=mix(.40,1.,sh);col*=mix(1.,.47,wet); // what lies flat soaks and turns dark, a painted wall sheds most of it
  rough=mix(rough,.24,wet*.85);
  if(up>.92){float pd=smoothstep(.52,.62,fbm2(P.xz*.33)+uRain.y*.22-(id==${MAT.turf}?.28:id==${MAT.ground}?.22:.13))*uRain.y*b.w; // puddles on two fifths of a hard floor, soil and grass drink most of it
   rough=mix(rough,.045,pd);s.n=normalize(mix(s.n,s.ng,pd*.95));col*=mix(1.,.72,pd);s.f0=mix(s.f0,.022,pd);}}
 s.alb=clamp(col,vec3(.008),vec3(.92));s.rough=rough;s.metal=a.w;
 if(e>0.)s.emit+=tint*e*uEmit;
}
`
// Pieces arrive one by one: grown from their base, lowered in, slid home or simply shown.
export const ASSEMBLE=`
#ifdef ASSEMBLED
in vec4 aPiece;uniform vec4 uBuild,uCentre; // progress, spread, lift, age | building centre xz, _, progress in the last picture
float ease(float t){return 1.-pow(1.-t,3.);}
float settle(float t){float u=1.-t;return 1.-u*u*u*cos(t*5.2);}
vec3 assemble(vec3 p,float now,out float t){
 float w=max(aPiece.w,0.),st=floor(w*.5),b=w-st*2.;t=(now*(1.+uBuild.y)-b)/max(uBuild.y,1e-4);
 if(now>=1.)t=1.;t=clamp(t,0.,1.);if(t>=1.)return p;if(t<=0.)return aPiece.xyz;
 vec3 q=p-aPiece.xyz;vec2 o=aPiece.xz-uCentre.xy;o/=max(length(o),.01);
 if(st<.5)return aPiece.xyz+vec3(q.x,q.y*ease(t),q.z);
 if(st<1.5){float s=smoothstep(0.,.18,t);return aPiece.xyz+q*s+vec3(0.,(1.-settle(t))*uBuild.z,0.);}
 if(st<2.5){float s=smoothstep(0.,.25,t);return aPiece.xyz+q*s+vec3(o.x,.22,o.y)*(1.-settle(t))*uBuild.z*.8;}
 if(st<3.5)return aPiece.xyz+q*settle(t);
 return p;
}
#endif
`
const HEAD='precision highp float;precision highp int;precision highp sampler3D;precision highp sampler2DArray;precision highp samplerCube;\n'
export function vertexShader({attributes='',vertex='',vmain=''},depth){return HEAD+`
#ifdef TINTED
in vec4 aTint;
#endif
${depth?'':'out vec3 vP,vN;out vec4 vTint;flat out int vM;out float vBorn;'}out vec2 vUv;uniform float uTime;
#ifdef MOVES
out vec3 vBy;vec3 movedBy=vec3(0.);uniform float uBy; // by how much this point has moved through the world since the last picture
#ifdef ASSEMBLED
uniform mat4 uFrom; // where the whole stood then
#endif
#endif
${ASSEMBLE}${attributes}
${vertex||'void displace(inout vec3 p,inout vec3 n){}'}
void main(){
 vec3 p=position,n=normal;vUv=uv;float born=1.;
 #ifdef ASSEMBLED
 p=assemble(p,uBuild.x,born);
 #ifdef MOVES
 if(uBy>0.){float was;vec3 old=assemble(position,uCentre.w,was);movedBy=was<=0.&&born>0.?vec3(1e6,0.,0.):(modelMatrix*vec4(p,1.)).xyz-(uFrom*vec4(old,1.)).xyz;} // a piece that was not there yet comes from nowhere
 #endif
 #endif
 displace(p,n);
 vec4 w=vec4(p,1.);
 #ifdef USE_INSTANCING
 w=instanceMatrix*w;n=mat3(instanceMatrix)*n;
 #endif
 w=modelMatrix*w;n=mat3(modelMatrix)*n;
 ${depth?'':`vP=w.xyz;vN=normalize(n);vBorn=born;
 #ifdef TINTED
 vTint=aTint;vM=int(aTint.a*255.+.5);
 #ifdef SOILED
 vTint.a=float(vM>>6)/3.;vM&=63; // the two upper bits: dirt washed down from a ledge
 #endif
 #else
 vTint=vec4(1.);vM=0;
 #endif`}
 ${vmain}
 #ifdef MOVES
 vBy=movedBy*uBy;
 #endif
 gl_Position=projectionMatrix*viewMatrix*w;
}`}
// trace: for shapes that know by themselves how they have moved since the last picture (oMove, see the memory in post.js)
export function fragmentShader({varyings='',surface,fmain='',trace=''}){return HEAD+`
in vec3 vP,vN;in vec4 vTint;flat in int vM;in vec2 vUv;in float vBorn;uniform float uTime;uniform vec3 uEmit;uniform vec4 uForge;
#ifdef MOVES
in vec3 vBy;uniform mat4 uPrevVP;uniform float uBy;
#endif
${LIGHT}${GBUF}${SURF}
#ifdef ASSEMBLED
uniform vec4 uBuild;
#endif
uniform vec4 uPt[4],uPc[4];
${varyings}
${surface||'void surface(inout Surf s){tableSurface(s,vM,vUv,vP,vTint.rgb*vTint.rgb);}'}
void main(){
 vec3 V=normalize(cameraPosition-vP),Ng=normalize(vN);
 #ifdef DOUBLE_SIDED
 if(!gl_FrontFacing)Ng=-Ng;
 #endif
 Surf s=Surf(vec3(.5),Ng,Ng,.8,0.,1.,.04,0.,vec3(0.),1.);
 #if defined(SOILED)&&defined(TINTED)
 gSoil=vTint.a;
 #endif
 #ifdef ASSEMBLED
 gAge=uBuild.w;
 #endif
 surface(s);
 vec3 N=normalize(s.n);float nv=dot(N,V);if(nv<.02)N=normalize(N+V*(.02-nv));
 vec3 dn=fwidth(N);float rough=sqrt(sat(s.rough*s.rough+min(.35*dot(dn,dn),.2)));
 float amb,rw;vec3 c=shade(vP,N,normalize(s.ng),V,Mat(s.alb,rough,s.metal,s.ao,s.f0,s.trans,s.sun),amb,rw);
 for(int i=0;i<4;i++)if(uPt[i].w>0.){vec3 l=uPt[i].xyz-vP;float d2=dot(l,l),r=uPt[i].w;if(d2<r*r){l/=sqrt(d2);c+=s.alb/PI*uPc[i].rgb*max(0.,dot(N,l)*.85+.15)/(d2+.4)*sq(1.-d2/(r*r));}}
 #ifdef ASSEMBLED
 if(uForge.a>0.&&vBorn<1.){float h=pow(1.-vBorn,1.6);c+=uForge.rgb*uForge.a*h*(.35+pow(1.-sat(dot(N,V)),2.)*2.2);}
 #endif
 ${fmain}
 emitPixel(c+s.emit,N,rough,amb,rw);
 #ifdef MOVES
 if(uBy>0.){vec4 a=uPrevVP*vec4(vP,1.),b=uPrevVP*vec4(vP-vBy,1.);oMove.xy=vBy.x>5e5?vec2(32.):clamp((a.xy/a.w-b.xy/max(b.w,.001))*.5,-2.,2.);} // 32: nothing seen before belongs to it
 #ifdef ASSEMBLED
 if(vBorn<.999)oMove.z=.25; // still on its way, out of the sun and into the shade
 #endif
 #endif
 #ifdef ALIVE
 oMove.z=1.;
 #endif
 ${trace}
}`}
const DEPTH_FRAG=(alpha='')=>HEAD+`in vec2 vUv;layout(location=0) out highp vec4 oColor;${alpha?alpha:'void cut(){}'}\nvoid main(){cut();oColor=vec4(1.);}`
export function makeMaterial(shared,o){
 const {name='surface',defines={},uniforms={},side=T.FrontSide,tinted=true,assembled=false,cut='',shadowSide,mover,alive,extra={}}=o
 const d={SHTAPS:8,SHSIZE:2048,...defines};if(tinted)d.TINTED='';if(assembled)d.ASSEMBLED='';if(side===T.DoubleSide)d.DOUBLE_SIDED='';if(mover||assembled)d.MOVES='';if(alive)d.ALIVE='';if(!o.surface||/tableSurface\(\w+,vM/.test(o.surface))d.SOILED='' // only the material table knows about dirt; other surfaces read the whole byte
 const u={...(assembled?{uBy:U(0),uFrom:U(new T.Matrix4())}:{}),...shared,...uniforms,...(mover?{uBy:mover.u}:{})}
 const main=new T.ShaderMaterial({name,glslVersion:T.GLSL3,vertexShader:vertexShader(o,false),fragmentShader:fragmentShader(o),uniforms:u,defines:d,side,toneMapped:false,blending:T.NoBlending,...extra})
 const dd={...defines};if(tinted)dd.TINTED='';if(assembled)dd.ASSEMBLED=''
 const depth=new T.ShaderMaterial({name:name+'-shadow',glslVersion:T.GLSL3,vertexShader:vertexShader(o,true),fragmentShader:DEPTH_FRAG(cut),uniforms:u,defines:dd,side:shadowSide??T.DoubleSide,toneMapped:false,blending:T.NoBlending})
 return {main,depth}
}
