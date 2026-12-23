// Every plant around the hospital: hillside wood, street and garden trees, palms, hedges, pots, creepers and lawn.
// A plant is a list of leaf cards and a list of wood segments kept in two data textures. The graphics card builds them
// from chunks of an instanced mesh, so all kinds share a handful of draw calls. Cards are sorted so that the first few
// already cover the whole crown: with distance the shader drops the rest and lets the survivors grow, without a step.
// Plants are modelled in three.js axes (y up, metres, foot at the origin); site x,y,z become x,z,-y when they are planted.
import {T,Pass,U,bitmap,rng,sat,mix,smooth,max,min,abs,floor,sin,cos,sqrt,hypot,PI} from '../engine/util.js'
import {MAT} from '../engine/surface.js'
import {TRACK,KERB_COURSE} from './lanes.js'
import {LOT,OLDLOT,RING,PANELS,CLEARED,TURN as CHANGE,lotAt,inside as within} from '../campus/site.js'
import {ways as filmWays} from '../film/shots.js'
import {matted,SPRAYED,PLASTERED,MOSS,PLOTS,SCAR} from './terrain.js'
import blocks from '../blocks.json'

const GOLD=2.399963,TAU=PI*2
// Phase axis to calendar year, the same knots as the page's own.
const KNOTS=[[0,1922],[1,1927],[1.26,1928],[1.39,1931],[1.5,1931],[2,1932],[2.45,1950],[2.52,1952],[2.62,1953],[3,1956],[3.32,1979],[3.45,1986],[3.94,1991],[4,1993],[5,2000],[5.1,2003],[5.24,2005],[5.64,2006],[5.94,2007],[6.92,2007],[7,2008],[8,2022]]
export const yearAt=p=>{let i=0;while(i<KNOTS.length-2&&p>KNOTS[i+1][0])i++;const [a,x]=KNOTS[i],[b,y]=KNOTS[i+1];return mix(x,y,sat((p-a)/(b-a)))}

// ---------------------------------------------------------------------------------------------------------------------
// Leaf pictures. Four clusters come from the texture folder; conifers, bamboo, ferns, flowers, creeper and aerial roots
// are painted here at start-up. Everything lands in two array textures: colour + coverage, and tilt + thinness.
// name: layer, x, y, width, height inside the layer, height/width on the card, and the finer foliage used far away
const CELLS={
 broad:[0,0,0,1,1,1,'broadfar'],fine:[1,0,0,1,1,1,'finefar'],bauhinia:[2,0,0,1,1,1,'pinkfar'],hedge:[3,0,0,1,1,1,'finefar'],palm:[4,0,0,1,1,1],
 grass:[5,0,0,.75,.5,.5],blossom:[5,.75,0,.25,.25,1],roots:[5,0,.5,.5,.5,2],fan:[5,.5,.5,.5,.5,1],
 pine:[6,0,0,.5,.5,1],cypress:[6,.5,0,.5,.5,1],acacia:[6,0,.5,.5,.5,1,'acaciafar'],bamboo:[6,.5,.5,.5,.5,1],
 plumeria:[7,0,0,.5,.5,1],fern:[7,.5,0,.5,.5,1],ivy:[7,0,.5,.5,.5,1],
 red:[7,.5,.5,.25,.25,1],yellow:[7,.75,.5,.25,.25,1],white:[7,.5,.75,.25,.25,1],sprig:[7,.75,.75,.25,.25,1],
 broadfar:[8,0,0,.5,.5,1],finefar:[8,.5,0,.5,.5,1],pinkfar:[8,0,.5,.5,.5,1],acaciafar:[8,.5,.5,.5,.5,1],flame:[7,.5,0,.5,.5,1,'acaciafar']
}
const NAMES=Object.keys(CELLS),CELL=Object.fromEntries(NAMES.map((k,i)=>[k,i])),LAYERS=9
class Sheet{
 // Two canvases drawn together: A colour, B tilt (red right, green up) and coverage (blue).
 constructor(px,fill){this.px=px;const mk=c=>{const e=document.createElement('canvas');e.width=e.height=px;const g=e.getContext('2d');g.fillStyle=c;g.fillRect(0,0,px,px);g.lineCap='round';return g};this.A=mk(fill);this.B=mk('rgb(128,128,0)')}
 cell(x,y,s,seed,fn){const {A,B,px}=this;for(const g of [A,B]){g.save();g.beginPath();g.rect(x*px,y*px,s*px,s*px);g.clip();g.translate(x*px,y*px);g.scale(s*px,s*px)};fn(this,rng(seed));for(const g of [A,B])g.restore()}
 // A leaf from its stalk at x,y: a = direction (0 up, clockwise), l long, w wide, folded along the midrib.
 leaf(x,y,a,l,w,c,{wide=.5,fold=.3,lift=0,rib=.2}={}){
  const {A,B}=this,ca=cos(a),sa=sin(a),X=(u,v)=>x+ca*u+sa*v,Y=(u,v)=>y+sa*u-ca*v
  for(const s of [-1,1]){
   const nx=ca*s*fold+sa*lift,ny=-(sa*s*fold-ca*lift);A.fillStyle=rgb(c,1+s*.07);B.fillStyle=`rgb(${128+nx*127|0},${128+ny*127|0},255)`
   for(const g of [A,B]){g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(X(s*w,l*wide),Y(s*w,l*wide),X(0,l),Y(0,l));g.closePath();g.fill()}
  }
  if(rib){A.strokeStyle=rgb(c,1+rib);A.lineWidth=max(.0022,w*.07);A.beginPath();A.moveTo(x,y);A.lineTo(X(0,l*.9),Y(0,l*.9));A.stroke()}
 }
 line(pts,w,c,tilt=0){const {A,B}=this;A.strokeStyle=rgb(c,1);B.strokeStyle=`rgb(${128+tilt*127|0},128,255)`;for(const g of [A,B]){g.lineWidth=w;g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.stroke()}}
 dot(x,y,r,c){const {A,B}=this;A.fillStyle=rgb(c,1);B.fillStyle='rgb(128,128,255)';for(const g of [A,B]){g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}}
}
const rgb=(c,k)=>`rgb(${min(255,c[0]*k)|0},${min(255,c[1]*k)|0},${min(255,c[2]*k)|0})`
const tone=(r,list,v=.16)=>{const c=r.pick(list),k=r.range(1-v,1+v)*.88,l=c[0]*.3+c[1]*.59+c[2]*.11;return [mix(l,c[0],.8)*k,mix(l,c[1],.8)*k*r.range(.97,1.03),mix(l,c[2],.8)*k]} // a shade off the pure colour: paint is always too green
const PAINT={
 pine(q,r){
  const tuft=(x,y,a)=>{for(let i=0;i<44;i++){const b=a+r.range(-1.25,1.25),l=r.range(.12,.19),c=tone(r,[[70,88,50],[82,99,57],[60,78,47],[94,103,60]]),e=r.range(-.03,.03);q.line([[x,y],[x+sin(b)*l*.55+e*.4,y-cos(b)*l*.55],[x+sin(b)*l+e,y-cos(b)*l+l*.06]],.0042,c,sin(b)*.4)}}
  const tips=[[.5,.24,0]];for(let i=0;i<7;i++){const s=i&1?1:-1,y=.8-i*.075;tips.push([.5+s*r.range(.16,.3)*(1-i*.04),y-r.range(.1,.2),s*r.range(.5,1)])}
  for(const [x,y] of tips)q.line([[.5,min(.98,y+.28)],[mix(.5,x,.6),y+.1],[x,y]],.011,[96,78,60]);q.line([[.5,1],[.5,.24]],.016,[92,74,58])
  for(const [x,y,a] of tips){tuft(x,y,a);tuft(mix(.5,x,.72),y+.075,a*.7)}
 },
 cypress(q,r){
  const spray=(x,y,a,l,d)=>{
   const n=d?9:15,c=tone(r,[[58,78,46],[68,90,50],[50,70,46],[80,98,54]]),ex=x+sin(a)*l,ey=y-cos(a)*l;q.line([[x,y],[ex,ey]],d?.013:.011,c,sin(a)*.5)
   if(d<2)for(let i=1;i<n;i++){const t=i/n,s=i&1?1:-1;spray(mix(x,ex,t),mix(y,ey,t),a+s*r.range(.5,.8),l*(d?.42:.36)*(1.1-t*.8),d+1)}
  }
  for(let i=0;i<6;i++)spray(.5+r.range(-.04,.04),.95-i*.05,(i-2.5)*.42+r.range(-.1,.1),r.range(.62,.86)*(1-abs(i-2.5)*.1),0)
 },
 // Sickle-shaped leaves of the Taiwan acacia, the commonest tree planted on Hong Kong's cut slopes
 acacia(q,r){
  for(let i=0;i<17;i++){
   const a=i*GOLD+r.range(-.2,.2),l=r.range(.24,.43),p=[[.5+r.range(-.06,.06),.5+r.range(-.06,.06)]],b=a+r.range(-.5,.5);for(let k=1;k<=4;k++)p.push([p[0][0]+sin(mix(a,b,k/4))*l*k/4,p[0][1]-cos(mix(a,b,k/4))*l*k/4]);q.line(p,.006,[104,92,64])
   for(let k=0;k<15;k++){const t=.12+k/15*.88,u=min(3.99,t*4),j=u|0,x=mix(p[j][0],p[j+1][0],u-j),y=mix(p[j][1],p[j+1][1],u-j);q.leaf(x,y,mix(a,b,t)+(k&1?1:-1)*r.range(.35,.95),r.range(.075,.11),.021,tone(r,[[86,104,58],[98,114,62],[76,94,56],[116,126,72]]),{fold:.15,rib:0,lift:r.range(-.3,.3)})}
  }
 },
 bamboo(q,r){
  for(let i=0;i<30;i++){
   const x=.5+r.range(-.3,.3),y=.32+r.range(-.24,.24),a=PI+r.range(-1.3,1.3);q.line([[x,y],[x+sin(a)*.06,y-cos(a)*.06]],.004,[128,130,72])
   for(let k=0;k<6;k++)q.leaf(x+sin(a)*.05*k/5,y-cos(a)*.05*k/5,a+(k-2.5)*.27+r.range(-.12,.12),r.range(.13,.2),.03,tone(r,[[92,118,56],[106,130,62],[80,106,52],[138,142,80]]),{wide:.3,fold:.2,rib:.1,lift:r.range(-.3,.3)})
  }
 },
 plumeria(q,r){
  for(let i=0;i<17;i++){const a=i*GOLD+r.range(-.15,.15),k=i/17;q.leaf(.5+sin(a)*.03,.5-cos(a)*.03,a,mix(.47,.26,k)*r.range(.9,1.05),.19,tone(r,[[72,104,48],[84,116,54],[64,94,46],[106,126,62]]),{wide:.62,fold:.24,lift:r.range(-.25,.05),rib:.42})}
  for(let i=0;i<9;i++){const a=i*GOLD*1.7,d=.035+.09*sqrt(i/9),x=.5+sin(a)*d,y=.5-cos(a)*d;for(let k=0;k<5;k++)q.leaf(x,y,a+k*TAU/5,.055,.052,[238,232,214],{wide:.66,fold:.12,rib:0});q.dot(x,y,.014,[228,190,84])}
 },
 // Doubly feathered fronds round a centre: ferns below, flame trees above
 fern(q,r){
  for(let i=0;i<15;i++){
   const a=i*GOLD+r.range(-.12,.12),l=r.range(.36,.49),b=a+r.range(-.35,.35),c=tone(r,[[78,108,50],[90,120,56],[66,96,48]]),n=22;let x=.5,y=.5
   for(let k=1;k<=n;k++){
    const t=k/n,g=mix(a,b,t),X=x+sin(g)*l/n,Y=y-cos(g)*l/n;q.line([[x,y],[X,Y]],.005,[112,112,62]);x=X;y=Y
    if(k>2)for(const s of [-1,1])q.leaf(x,y,g+s*r.range(1.05,1.3),.105*sin(PI*min(1,.12+t*.86)),.02,c,{wide:.35,fold:.16,rib:0,lift:-.2})
   }
  }
 },
 // Climbing fig and Boston ivy: leaves hang like shingles, the upper ones over the lower
 ivy(q,r){
  const n=25,o=[r()*9,r()*9]
  for(let j=n;j>=0;j--)for(let i=0;i<=n;i++){
   const x=(i+(j&1)*.5+r.range(-.35,.35))/n,y=(j+r.range(-.3,.3))/n,d=hypot(x-.5,y-.5)*2,e=.86+.12*sin(Math.atan2(y-.5,x-.5)*5+o[0])+.07*sin(Math.atan2(y-.5,x-.5)*11+o[1]);if(d>e-r()*.12)continue
   q.leaf(x,y-.03,PI+r.range(-.75,.75),r.range(.066,.1),r.range(.07,.1),tone(r,[[66,92,44],[78,106,50],[56,82,42],[92,116,56],[104,108,58]],.2),{wide:.36,fold:.26,lift:r.range(-.5,-.05),rib:.24})
  }
 },
 flowers(c){return (q,r)=>{
  for(let i=0;i<44;i++){const x=.5+r.range(-.34,.34);q.leaf(x,.99,(x-.5)*1.5+r.range(-.5,.5),r.range(.24,.6),.085,tone(r,[[72,104,50],[86,116,56],[62,92,46]]),{wide:.55})}
  for(let i=0;i<20;i++){const x=.5+r.range(-.36,.36),y=.2+r()*.42+abs(x-.5)*.4,R=r.range(.045,.075),k=r.range(.86,1.08),n=9;for(let j=0;j<n;j++)q.leaf(x,y,j*TAU/n+i,R,R*.62,[c[0]*k,c[1]*k,c[2]*k],{fold:.2,rib:0});q.dot(x,y,R*.26,[196,150,58])}
 }},
 // Flowers of the Hong Kong orchid tree: five narrow petals, a paler throat
 blossom(q,r){
  for(let i=0;i<13;i++){const a=i*GOLD,d=.37*sqrt((i+.3)/13),x=.5+sin(a)*d,y=.5-cos(a)*d,R=r.range(.1,.135),k=r.range(.82,1.12),t=r()*TAU;for(let j=0;j<5;j++)q.leaf(x,y,t+j*TAU/5+r.range(-.12,.12),R,R*.52,[222*k,134*k,182*k],{wide:.62,fold:.22,lift:r.range(-.3,.1),rib:-.18});q.dot(x,y,R*.14,[240,196,214])}
 },
 sprig(q,r){
  for(let i=0;i<13;i++){const a=i*GOLD+r.range(-.2,.2),l=r.range(.22,.4),x=.5+r.range(-.08,.08),y=.5+r.range(-.08,.08);q.line([[x,y],[x+sin(a)*l,y-cos(a)*l]],.012,[96,88,58])
   for(let k=1;k<=8;k++){const t=k/8;q.leaf(x+sin(a)*l*t,y-cos(a)*l*t,a+(k&1?1:-1)*r.range(.5,1.1)*(k===8?0:1),r.range(.1,.14),.075,tone(r,[[68,96,46],[80,110,52],[58,86,44],[98,118,58]]),{wide:.6,lift:r.range(-.35,.2)})}}
 },
 fan(q,r){
  q.line([[.5,1],[.5,.55]],.02,[118,120,66])
  for(let i=0;i<46;i++){const a=mix(-2.5,2.5,i/45)+r.range(-.02,.02),l=.45*(1-.12*abs(a)/2.5)*r.range(.94,1.04),c=tone(r,[[80,104,52],[92,116,58],[72,96,50]],.1);q.leaf(.5,.55,a,l*.72,.062,c,{wide:.85,fold:.4,rib:.16})
   const x=.5+sin(a)*l*.6,y=.55-cos(a)*l*.6;for(const s of [-1,1])q.leaf(x,y,a+s*r.range(.03,.09),l*.42,.02,c,{wide:.2,fold:.2,rib:0,lift:-.4})}
 },
 roots(q,r){
  for(let i=0;i<54;i++){
   let x=r.range(.05,.95),y=-.02;const p=[[x,y]],l=r.range(.25,1)*(r()<.3?1:.8),n=9,v=r.range(-.006,.006);for(let k=0;k<n;k++){x+=v+r.range(-.007,.007);y+=l/n;p.push([x,y])}
   const c=tone(r,[[104,82,64],[90,72,58],[122,98,76],[78,64,54]],.12),w=r.range(.005,.017)*(r()<.12?1.8:1);q.line(p,w,c,r.range(-.5,.5));if(r()<.6)for(let k=0;k<5;k++)q.line([[x,y-.01],[x+r.range(-.03,.03),min(.995,y+r.range(.02,.07))]],.0035,c)
  }
 }
}
async function leafTextures(engine){
 const r=engine.r,Z=engine.tier.tex,dir=engine.base+'textures/',mk=(size,srgb)=>new T.WebGLArrayRenderTarget(size,size,LAYERS,{depthBuffer:false,generateMipmaps:false,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,wrapS:T.RepeatWrapping,wrapT:T.ClampToEdgeWrapping,colorSpace:srgb?T.SRGBColorSpace:T.NoColorSpace,anisotropy:4})
 const col=mk(Z,true),nrm=mk(Z>>1,false)
 const tex=(img,srgb)=>{const t=new T.Texture(img);t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.flipY=false;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=2;t.needsUpdate=true;return t}
 const load=async(n,srgb)=>tex(await bitmap(dir+n+'.webp'),srgb),files=Promise.all([load('leaves',true),load('leaves_n',false),load('palm',true),load('grassblades',true)])
 // The painted cells: conifers and slope trees on one sheet, garden plants on the next, roots and fan leaf on the last
 const px=min(1024,Z),a=new Sheet(px,'rgb(78,96,54)'),b=new Sheet(px,'rgb(74,100,50)'),c=new Sheet(px,'rgb(92,88,62)')
 a.cell(0,0,.5,11,PAINT.pine);a.cell(.5,0,.5,12,PAINT.cypress);a.cell(0,.5,.5,13,PAINT.acacia);a.cell(.5,.5,.5,14,PAINT.bamboo)
 b.cell(0,0,.5,21,PAINT.plumeria);b.cell(.5,0,.5,22,PAINT.fern);b.cell(0,.5,.5,23,PAINT.ivy);b.cell(.5,.5,.25,24,PAINT.flowers([182,44,40]));b.cell(.75,.5,.25,25,PAINT.flowers([222,176,58]));b.cell(.5,.75,.25,26,PAINT.flowers([226,214,206]));b.cell(.75,.75,.25,27,PAINT.sprig)
 c.cell(.75,0,.25,33,PAINT.blossom);c.cell(0,.5,.5,31,PAINT.roots);c.cell(.5,.5,.5,32,PAINT.fan)
 const sheets=[a,b,c].map(s=>[tex(s.A.canvas,true),tex(s.B.canvas,false)]),[lf,ln,palm,grass]=await files
 // uK: x = painted sheet (coverage in the tilt picture), y = writing the tilt texture, z = fixed thinness, w = no tilt picture
 // uH = brightness below which a leaf is left out: the clusters are closed in the middle, a real spray has gaps between its leaves
 const pass=new Pass('leaf-layer',`uniform sampler2D ta,tb;uniform vec4 uR,uK;uniform float uH;const vec3 LU=vec3(.2126,.7152,.0722);void main(){vec2 u=uR.xy+vUv*uR.zw;vec4 a=texture(ta,u),b=texture(tb,u);
  if(uH>0.){vec3 w=textureLod(ta,u,2.6).rgb;float l=mix(dot(w,LU),dot(a.rgb,LU),.3);a.a*=max(smoothstep(uH*.94,uH*1.05,l),step(a.g*1.15,a.r));}
  if(uK.y<.5)oColor=vec4(a.rgb,uK.x>.5?b.b:a.a);else oColor=uK.w>.5?vec4(.5,.5,uK.z,1.):vec4(b.rg,uK.x>.5?uK.z:b.b,1.);}`,{ta:U(null),tb:U(null),uR:U(new T.Vector4()),uK:U(new T.Vector4()),uH:U(0)})
 const auto=r.autoClear;r.autoClear=false
 const draw=(fn,last)=>{for(const [rt,n] of [[col,0],[nrm,1]]){const s=rt.width;fn(rt,s,n);if(last)rt.texture.generateMipmaps=false}}
 const put=(layer,ta,tb,src,dst,k)=>draw((rt,s,n)=>{pass.u.ta.value=ta;pass.u.tb.value=tb;pass.u.uR.value.set(...src);pass.u.uK.value.set(k[0],n,k[1],k[2]);rt.viewport.set(dst[0]*s,dst[1]*s,dst[2]*s,dst[3]*s);pass.render(r,rt,layer);rt.viewport.set(0,0,s,s)})
 const all=[0,0,1,1],GAP=[.066,.078,.108,.08];[[0,0],[.5,0],[0,.5],[.5,.5]].forEach((o,i)=>{pass.u.uH.value=GAP[i];put(i,lf,ln,[...o,.5,.5],all,[0,0,0])});pass.u.uH.value=0
 put(4,palm,ln,all,all,[0,.55,1]);put(5,...sheets[2],all,all,[1,.12,0]);put(5,grass,ln,all,[0,0,.75,.5],[0,.6,1]);put(6,...sheets[0],all,all,[1,.55,0]);put(7,...sheets[1],all,all,[1,.62,0])
 // Far foliage: the same clusters strewn small, so that a big card in the distance still has leaves of the right size
 const strew=(list)=>{
  const pos=[],uv=[],turn=[],gap=[],idx=[]
  list.forEach(([x,y,R],c)=>{const q=rng(71+c),n=9;for(let i=0;i<n;i++){const d=.37*sqrt((i+.35)/n),t=(n-i)*GOLD+c,cx=x+.25+sin(t)*d*.5,cy=y+.25+cos(t)*d*.5,h=.112*q.range(.8,1.2),g=q()*TAU,k=pos.length/3;for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){pos.push((cx+(u*cos(g)-v*sin(g))*h)*2-1,(cy+(u*sin(g)+v*cos(g))*h)*2-1,0);uv.push(R[0]+(u*.5+.5)*R[2],R[1]+(v*.5+.5)*R[3]);turn.push(cos(g),sin(g),mix(.6,1.16,i/(n-1))*q.range(.88,1.12));gap.push(R[4]*1.06)}idx.push(k,k+1,k+2,k,k+2,k+3)}})
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('aTurn',new T.Float32BufferAttribute(turn,3));g.setAttribute('aGap',new T.Float32BufferAttribute(gap,1));g.setIndex(idx);return g
 }
 const u={ta:U(null),tb:U(null),uK:U(new T.Vector4())},mat=new T.ShaderMaterial({glslVersion:T.GLSL3,uniforms:u,depthTest:false,depthWrite:false,side:T.DoubleSide,blending:T.NoBlending,toneMapped:false,vertexShader:'in vec3 aTurn;in float aGap;out vec2 vUv;out vec3 vT;out float vG;void main(){vUv=uv;vT=aTurn;vG=aGap;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:'precision highp float;in vec2 vUv;in vec3 vT;in float vG;uniform sampler2D ta,tb;uniform vec4 uK;layout(location=0) out vec4 oColor;void main(){vec4 a=texture(ta,vUv),b=texture(tb,vUv);float c=uK.x>.5?b.b:a.a;if(c<.45||dot(textureLod(ta,vUv,2.6).rgb,vec3(.2126,.7152,.0722))<vG&&a.r<a.g*1.15)discard;vec2 n=(b.rg*2.-1.)*vec2(1.,-1.);n=vec2(n.x*vT.x-n.y*vT.y,n.x*vT.y+n.y*vT.x);oColor=uK.y>.5?vec4(vec2(n.x,-n.y)*.5+.5,uK.x>.5?uK.z:b.b,1.):vec4(a.rgb*vT.z,1.);}'})
 const sc=new T.Scene(),cam=new T.Camera();sc.matrixWorldAutoUpdate=false
 const base=new Pass('leaf-ground','uniform vec4 uC;void main(){oColor=uC;}',{uC:U(new T.Vector4())})
 for(const [ta,tb,k,list] of [[lf,ln,0,[[0,0,[0,0,.5,.5,GAP[0]]],[.5,0,[.5,0,.5,.5,GAP[1]]],[0,.5,[0,.5,.5,.5,GAP[2]]]]],[...sheets[0],1,[[.5,.5,[0,.5,.5,.5,0]]]]]){
  const m=new T.Mesh(strew(list),mat);m.frustumCulled=false;sc.clear();sc.add(m);u.ta.value=ta;u.tb.value=tb
  draw((rt,s,n)=>{if(!k){base.u.uC.value.set(...(n?[.5,.5,.6,1]:[.064,.105,.034,0]));base.render(r,rt,8)}u.uK.value.set(k,n,.55,0);r.setRenderTarget(rt,8);r.render(sc,cam)});m.geometry.dispose()
 }
 // One last pass over a finished layer builds the mip chain of the whole array
 draw((rt,s,n)=>{rt.texture.generateMipmaps=true;pass.u.ta.value=palm;pass.u.tb.value=ln;pass.u.uR.value.set(...all);pass.u.uK.value.set(0,n,.55,1);pass.render(r,rt,4)},true)
 r.autoClear=auto;r.setRenderTarget(null);for(const t of [lf,ln,palm,grass,...sheets.flat()]){t.image.close?.();t.dispose()};pass.dispose();base.dispose();mat.dispose()
 return {tLeaf:U(col.texture),tLeafN:U(nrm.texture)}
}

// ---------------------------------------------------------------------------------------------------------------------
// Plant models
const STYLE={bark:0,fig:1,palm:2,shaft:3,culm:4,pot:5,glaze:6,soil:7,core:8,pale:9,pinebark:10,fibre:11}
const unit=(x,y,z)=>{const l=hypot(x,y,z)||1;return [x/l,y/l,z/l]}
const LOOSE=new Set(['broad','fine','bauhinia','hedge','acacia'].map(k=>CELL[k])),SPRAY=8 // clusters that are drawn leaf by leaf near the camera, in groups of this many
const SKY=(()=>{const d=new Float64Array(40);for(let i=0;i<10;i++){const y=1-(i+.5)/10*1.25,a=i*GOLD,c=sqrt(max(0,1-y*y));d.set([cos(a)*c,y,sin(a)*c,max(.25,.55+y*.6)],i*4)}return d})() // ten directions of the sky and their weights
class Model{
 constructor(seed,o={}){this.r=rng(seed);this.cards=[];this.fronds=[];this.wood=[];this.balls=[];this.tint=[1,1,1];this.flex=1;this.reach=0;this.air=.55;this.least=24;Object.assign(this,o)}
 // A leaf card: h = half its width, n = the way its face looks, c = the way the crown faces there, up = keeps standing
 card(cell,p,h,n,{roll=this.r()*TAU,bend=.22,up=0,c,ao=1}={}){this.cards.push({cell:CELL[cell],p,h,n:unit(...n),roll,bend,up,c:unit(...(c||n)),ao})}
 // A frond from its foot along d, drooping by a total angle, folded along its rib
 frond(cell,p,l,d,{droop=1.2,fold=.5,wide=.8,ao=1}={}){d=unit(...d);const k=d[1],c=unit(-d[0]*k,1-k*k+1e-3,-d[2]*k);this.fronds.push({cell:CELL[cell],p,h:l,n:d,roll:0,bend:droop,up:fold,c,ao,wide})}
 // Wood along points [x,y,z,radius]
 run(pts,style=0){
  const n=pts.length,t=pts.map((p,i)=>{const a=pts[max(0,i-1)],b=pts[min(n-1,i+1)];return unit(b[0]-a[0],b[1]-a[1],b[2]-a[2])}),m=unit(pts[n-1][0]-pts[0][0],pts[n-1][1]-pts[0][1],pts[n-1][2]-pts[0][2]).map(abs),ref=m[0]<=m[1]&&m[0]<=m[2]?0:m[2]<=m[1]?2:1
  let v=this.r()*1.2;for(let i=1;i<n;i++){const a=pts[i-1],b=pts[i],l=hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);this.wood.push({a,b,ta:t[i-1],tb:t[i],va:v,vb:v+=l,style,ref})}
 }
 // Light that reaches each card through the leaf masses around it
 shade(){
  const n=this.balls.length*4,B=new Float64Array(n);this.balls.forEach((b,i)=>B.set([b[0],b[1],b[2],b[3]*b[3]],i*4))
  for(const c of this.cards){
   const px=c.p[0],py=c.p[1],pz=c.p[2];let s=0,w=0
   for(let k=0;k<40;k+=4){const dx=SKY[k],dy=SKY[k+1],dz=SKY[k+2];let l=0
    for(let i=0;i<n;i+=4){const x=B[i]-px,y=B[i+1]-py,z=B[i+2]-pz,q=x*dx+y*dy+z*dz,e=B[i+3]-(x*x+y*y+z*z-q*q);if(e>0){const h=sqrt(e);if(q+h>0)l+=q>h?2*h:q+h}}
    s+=Math.exp(-l*this.air)*SKY[k+3];w+=SKY[k+3]}
   c.ao*=mix(.3,1,Math.pow(s/w,.8))
  }
 }
 finish(){
  if(this.balls.length)this.shade()
  // Order: every first part of the list covers the whole plant, lit cards first
  const L=this.cards;let R=.1,lo=1e9,hi=0;for(const c of [...L,...this.fronds.map(f=>({p:[f.p[0]+f.n[0]*f.h*.8,f.p[1],f.p[2]+f.n[2]*f.h*.8],h:f.h*.2}))]){R=max(R,hypot(c.p[0],c.p[2])+c.h);lo=min(lo,c.p[1]-c.h);hi=max(hi,c.p[1]+c.h)}
  for(const w of this.wood){hi=max(hi,w.b[1]);lo=min(lo,max(0,w.a[1]))}
  const n=L.length,lit=new Float32Array(n),X=new Float32Array(n*3),order=L.map((c,i)=>{lit[i]=c.cell===CELL.blossom?c.ao*.6:c.ao;return i}).sort((a,b)=>lit[b]-lit[a]),left=new Int32Array(n),seen=new Int32Array(8192),out=[];let m=n,pass=0
  for(let k=0;k<n;k++){const p=L[order[k]].p;left[k]=k;X[k*3]=p[0];X[k*3+1]=p[1];X[k*3+2]=p[2]}
  for(let g=R*1.2;m;g*=.74){pass++;const q=1/g;let w=0;for(let j=0;j<m;j++){const k=left[j],h=(Math.imul(Math.round(X[k*3]*q),73856093)^Math.imul(Math.round(X[k*3+1]*q),19349663)^Math.imul(Math.round(X[k*3+2]*q),83492791))&8191;if(g>.05&&seen[h]===pass)left[w++]=k;else{seen[h]=pass;out.push(L[order[k]])}}m=w}
  this.cards=out;this.wood.sort((a,b)=>max(b.a[3],b.b[3])-max(a.a[3],a.b[3]))
  // The loose clusters once more, sorted into groups of neighbours: only the groups near the camera are drawn leaf by leaf
  this.near=[];if(this.leaves){const go=l=>{
   if(l.length<=SPRAY){if(!l.length)return;const m=[0,1,2].map(k=>l.reduce((s,i)=>s+out[i].p[k],0)/l.length);this.near.push({l,m,r:max(...l.map(i=>hypot(out[i].p[0]-m[0],out[i].p[1]-m[1],out[i].p[2]-m[2])+out[i].h))});return}
   const e=[0,1,2].map(k=>{let a=1e9,b=-1e9;for(const i of l){a=min(a,out[i].p[k]);b=max(b,out[i].p[k])}return b-a}),k=e[0]>e[1]?e[0]>e[2]?0:2:e[1]>e[2]?1:2,h=Math.ceil(l.length/2/SPRAY)*SPRAY;l.sort((a,b)=>out[a].p[k]-out[b].p[k]);go(l.slice(0,h));go(l.slice(h))}
   go(out.map((c,i)=>i).filter(i=>!out[i].up&&LOOSE.has(out[i].cell)))}
  this.R=R;this.mid=(lo+hi)/2;this.top=hi;this.h=L.reduce((s,c)=>s+c.h,0)/max(1,L.length)||.5;this.reach||=this.h*30
  return this
 }
}
// Crown of a leafy tree: rounded leaf masses on a crown shape, joined to the stem by the shortest natural limbs.
function leafy(M,o){
 M.leaves=true;const r=M.r,{H,W,low,n,ball,cell,cell2,h,per,fork=.3,style=0,tip=.045,stems=1,lean=.04,flat=.8,up=.35,lob=.16,sag=.45,twigs=4,inner=.18}=o
 const cy=mix(low,H,.4),rx=W/2,top=H-cy,bot=cy-low,ph=r()*TAU,B=M.balls
 for(let i=0;i<n;i++){
  const e=1-(1+sag)*(i+.4)/n,a=i*GOLD+ph+r.range(-.25,.25),c=sqrt(max(0,1-e*e)),q=ball*r.range(.78,1.22),k=r.range(.84,1.06)*(1+lob*sin(a*2+ph)+lob*.6*sin(a*3-ph*2))
  B.push([cos(a)*c*max(.2,rx-q*.75)*k,cy+e*(e>0?max(.2,top-q*flat*.8):max(.2,bot-q*.3))*min(1.05,k),sin(a)*c*max(.2,rx-q*.75)*k,q])
 }
 // Wood: a tree of nodes; the load each one carries decides its thickness
 const N=[],add=(x,y,z,p)=>N.push({x,y,z,p,l:0,m:-1})-1,fy=fork*H
 for(let s=0;s<stems;s++){const a=ph+s*TAU/stems,o=stems>1?.16:0,sp=stems>1?.16*fy+.1:0,lx=r.range(-lean,lean)*H,lz=r.range(-lean,lean)*H;let p=-1;for(let k=0;k<=4;k++){const t=k/4;p=add(cos(a)*(o+sp*t)+lx*t*t+r.range(-.03,.03)*fy*t,mix(-.5,fy*r.range(.9,1.05),t),sin(a)*(o+sp*t)+lz*t*t+r.range(-.03,.03)*fy*t,p)}}
 const ends=[]
 for(const b of [...B].sort((a,b)=>hypot(a[0],a[1]-fy,a[2])-hypot(b[0],b[1]-fy,b[2]))){
  let best=0,bd=1e9;for(let j=0;j<N.length;j++){const q=N[j];if(q.y<fy*.72)continue;const x=b[0]-q.x,y=b[1]-q.y,z=b[2]-q.z,L=hypot(x,y,z)+.01,g=q.p<0?q:N[q.p],d=hypot(q.x-g.x,q.y-g.y,q.z-g.z)+.01,turn=(x*(q.x-g.x)+y*(q.y-g.y)+z*(q.z-g.z))/(L*d),c=L*(1.5-.32*turn-.18*y/L);if(c<bd){bd=c;best=j}}
  const q=N[best],g=q.p<0?{x:q.x,y:q.y-1,z:q.z}:N[q.p],d=unit(q.x-g.x,q.y-g.y,q.z-g.z),e=[b[0],b[1]-b[3]*.2,b[2]],L=hypot(e[0]-q.x,e[1]-q.y,e[2]-q.z),m=max(2,Math.round(L/1.05)),c=[q.x+d[0]*L*.36,q.y+d[1]*L*.36+L*.06,q.z+d[2]*L*.36];let p=best
  for(let k=1;k<=m;k++){const t=k/m,u=1-t,j=t<1?L*.035:0;p=add(q.x*u*u+2*u*t*c[0]+e[0]*t*t+r.range(-j,j),q.y*u*u+2*u*t*c[1]+e[1]*t*t+r.range(-j,j),q.z*u*u+2*u*t*c[2]+e[2]*t*t+r.range(-j,j),p)}
  N[p].l=tip*tip*(b[3]/ball)**2;ends.push([p,b])
 }
 for(let i=N.length-1;i>=0;i--){const q=N[i];if(!q.l)q.l=tip*tip*.5;if(q.p>=0){const g=N[q.p];g.l+=q.l;if(g.m<0||N[g.m].l<q.l)g.m=i}}
 const rad=q=>sqrt(q.l),dir=(a,b)=>unit(b.x-a.x,b.y-a.y,b.z-a.z),axis=i=>{const q=N[i],a=q.p<0?null:dir(N[q.p],q),b=q.m<0?null:dir(q,N[q.m]);return a&&b?unit(a[0]+b[0],a[1]+b[1],a[2]+b[2]):a||b}
 const len=[];N.forEach((q,i)=>{const g=q.p<0?null:N[q.p];len[i]=g?len[q.p]+hypot(q.x-g.x,q.y-g.y,q.z-g.z):r()*1.2;q.f=g&&g.m===i&&g.p>=-1?g.f??2:null;if(q.f==null){const d=q.m<0?g?dir(g,q):[0,1,0]:g?dir(g,N[q.m]):dir(q,N[q.m]),a=d.map(abs);q.f=g?a[0]<=a[1]&&a[0]<=a[2]?0:a[2]<=a[1]?2:1:0}})
 N.forEach((q,i)=>{if(q.p<0)return;const g=N[q.p],main=g.m===i,R=rad(q),A=main?rad(g):min(rad(g),R*1.18);M.wood.push({a:[g.x,g.y,g.z,A],b:[q.x,q.y,q.z,R],ta:main?axis(q.p):dir(g,q),tb:axis(i),va:len[q.p],vb:len[i],style,ref:q.f})})
 M.nodes=N;M.rad=rad
 for(const [p,b] of ends){
  const q=N[p],ox=b[0]/rx,oy=(b[1]-cy)/top,oz=b[2]/rx,m=Math.round(per*(b[3]/ball)**2)
  for(let i=0;i<twigs;i++){const d=unit(r.range(-1,1)+ox,r.range(-.5,1)+oy*.5,r.range(-1,1)+oz),l=b[3]*r.range(.6,.9);M.run([[q.x,q.y,q.z,tip*.55],[q.x+d[0]*l*.5,q.y+d[1]*l*.5+l*.05,q.z+d[2]*l*.5,tip*.36],[q.x+d[0]*l,q.y+d[1]*l*flat,q.z+d[2]*l,tip*.15]],style)}
  for(let i=0;i<m;i++){
   const e=1-2*(i+.5)/m,a=i*GOLD+p,c=sqrt(1-e*e),d=unit(cos(a)*c+ox*.55,e+up*.7+oy*.35,sin(a)*c+oz*.55),k=r()<inner?r.range(.3,.7):r.range(.74,1.03),w=k*b[3]
   M.card(cell2&&r()<.35?cell2:cell,[b[0]+d[0]*w,b[1]+d[1]*w*flat,b[2]+d[2]*w],h*r.range(.8,1.18),[d[0]*.6+r.range(-.62,.62),d[1]*.6+r.range(-.4,.62)+up,d[2]*.6+r.range(-.62,.62)],{c:[d[0]*.75+ox*.5,d[1]*.75+oy*.4+.28,d[2]*.75+oz*.5]})
  }
 }
}
const pot=(M,s,style)=>{const r=.17*s,h=.29*s;M.run([[0,-.02,0,r*.66],[0,h*.5,0,r*.86],[0,h*.88,0,r],[0,h,0,r*1.12],[0,h+.001,0,r*.94]],style);M.run([[0,h*.93,0,r*.96],[0,h*.931,0,.001]],STYLE.soil);return h}
const ROYAL=(M,H,n,L)=>{
 const r=M.r,lx=r.range(-.03,.03)*H,lz=r.range(-.03,.03)*H,at=t=>[lx*t*t,H*t,lz*t*t],T=[];for(let k=0;k<=9;k++){const t=k/9;T.push([...at(t).map((v,i)=>i===1&&!k?-.4:v),mix(.24,.17,t)*(1+.22*sin(PI*sat(t*1.25))**2)*(k?1:1.35)])}M.run(T,STYLE.palm)
 const [x,y,z]=at(1);M.run([[x,y,z,.17],[x*1.02,y+.35,z*1.02,.18],[x*1.03,y+.9,z*1.03,.11],[x*1.03,y+1.35,z*1.03,.05]],STYLE.shaft)
 // Fronds leave the crown shaft in a spiral: the young ones stand, the old ones hang
 for(let i=0;i<n;i++){const k=i/(n-1),a=i*GOLD+r.range(-.15,.15),e=mix(1.35,-.35,Math.pow(k,.8))+r.range(-.08,.08),d=[cos(a)*cos(e),sin(e),sin(a)*cos(e)],p=[x*1.03+d[0]*.1,y+mix(1.35,1,k),z*1.03+d[2]*.1],l=L*mix(.72,1,sin(PI*min(1,.25+k*.75)))*r.range(.92,1.06)
  M.frond('palm',p,l,d,{droop:mix(.75,1.45,k)*r.range(.85,1.15),fold:.55,wide:.72,ao:mix(1,.62,k)});M.frond('palm',p,l*.96,d,{droop:mix(.8,1.5,k),fold:-.35,wide:.66,ao:mix(.9,.5,k)})}
 M.top=y+2.4
}
const KINDS={
 banyan:[3,(M,v)=>{ // Chinese banyan: fluted stem, long level limbs, curtains of aerial roots
  M.tint=v===2?[1.24,1,.86]:[.84,.88,.86];M.air=v===2?.16:.4;M.flex=.35
  leafy(M,{H:[12,10.5,13][v],W:[17,15,15.4][v],low:[2.8,2.7,2.8][v],n:[62,52,80][v],ball:[1.7,1.6,1.12][v],per:v===2?27:66,cell:v===2?'fine':'broad',cell2:'fine',h:.35,fork:v===2?.13:.2,stems:v===2?4:1,style:v===2?0:STYLE.fig,tip:v===2?.044:.06,flat:v===2?.8:.62,sag:v===2?.42:.62,lean:.05,lob:v===2?.3:.16,twigs:v===2?5:3})
  const r=M.r,limbs=M.nodes.filter(q=>q.y>2.6&&hypot(q.x,q.z)>1.6&&M.rad(q)>.09&&M.rad(q)<.34)
  const inner=limbs.filter(q=>hypot(q.x,q.z)<3.1);for(let i=0;i<(v===2?1:3);i++){const q=r.pick(inner),R=r.range(.02,.042),a=Math.atan2(q.z,q.x)+PI+r.range(-.5,.5),b=r()*TAU,P=[[q.x,q.y,q.z,R*.75]];for(let k=1;k<=5;k++){const t=k/5,o=q.y*.05*t*(1.2-t*.5),w=.05*sin(t*9+i)*(1-t);P.push([q.x+cos(a)*o+cos(b)*w,mix(q.y,-.3,t),q.z+sin(a)*o+sin(b)*w,R*(1+t*t*.6)])}M.run(P,STYLE.fig)}
  for(let i=0;i<(v===2?8:40);i++){const q=r.pick(limbs),l=r.range(.3,.72)*q.y,R=r.range(.004,.011),o=r.range(-.35,.35),u=r.range(-.35,.35);M.run([[q.x+o,q.y,q.z+u,R],[q.x+o*1.1,q.y-l*.5,q.z+u,R*1.1],[q.x+o,q.y-l,q.z+u*1.1,R*.6]],STYLE.fig)}
  for(let i=0;i<(v===2?14:70);i++){const q=r.pick(limbs),w=r.range(.28,.62)*(hypot(q.x,q.z)<4?1.15:.9),a=r()*TAU;M.card('roots',[q.x+r.range(-.3,.3),q.y-w*1.9-M.rad(q)*.4,q.z+r.range(-.3,.3)],w,[cos(a),0,sin(a)],{roll:0,bend:0,up:1,c:[cos(a),.5,sin(a)],ao:.8})}
  for(let i=0;i<7;i++){const a=i*TAU/7+r.range(-.3,.3),l=r.range(1.1,2.1);M.run([[cos(a)*.4,.35,sin(a)*.4,.13],[cos(a)*l*.6,.1,sin(a)*l*.6,.1],[cos(a+.2)*l,-.1,sin(a+.2)*l,.05]],STYLE.fig)}
 }],
 tree:[4,(M,v)=>{ // camphor, longan and other round evergreen trees of the village and the slopes
  M.tint=[[.98,.96,.84],[.88,.94,.84],[1.02,1,.82],[.9,.92,.9]][v];M.flex=.8
  leafy(M,{H:[10,11.5,8.8,9.6][v],W:[9,7.6,9.8,8.4][v],low:[2.5,3,2.2,2.3][v],n:[22,21,22,20][v],ball:[1.42,1.35,1.42,1.36][v],per:54,cell:v===1?'broad':'fine',cell2:v===3?'broad':0,h:.38,fork:[.26,.3,.2,.24][v],tip:.05,lob:.2,stems:v===2?2:1})
 }],
 acacia:[3,(M,v)=>{M.tint=[[.98,1,.86],[.9,.95,.82],[1.08,1.05,.86]][v];M.flex=1.1;M.air=.4
  leafy(M,{H:[9,7.6,10][v],W:[7.4,7.4,6.6][v],low:[2.4,1.7,3][v],n:[16,16,17][v],ball:[1.3,1.25,1.2][v],per:46,cell:'acacia',h:.42,fork:[.2,.12,.26][v],stems:[2,3,1][v],tip:.044,flat:.66,lob:.24,sag:.35})}],
 flame:[1,M=>{M.tint=[.95,1,.85];M.air=.4;leafy(M,{H:6.6,W:10.5,low:2.6,n:24,ball:1.5,per:22,cell:'flame',h:.52,fork:.24,tip:.05,flat:.34,up:.8,sag:.1,lob:.15,style:STYLE.pale})}],
 pine:[3,(M,v)=>{ // red pine of the bare hills: open whorls, needles in pads at the ends
  const r=M.r,H=[8,6.6,9.4][v],lx=r.range(-.09,.09)*H,lz=r.range(-.09,.09)*H,at=t=>[lx*t*t+.12*sin(t*5+v)*t,H*t,lz*t*t],R=t=>mix(.16,.025,t);M.tint=[1,1,.95];M.flex=1.1;M.air=.5
  const T=[];for(let k=0;k<=8;k++)T.push([...at(k/8).map((q,i)=>i===1&&!k?-.4:q),R(k/8)]);M.run(T,STYLE.pinebark)
  for(let w=0;w<9;w++){const t=mix([.36,.28,.42][v],.97,w/8),m=w>7?3:4+(w&1),L=mix(2.5,.5,Math.pow(w/8,1.3))*(v===2?.8:1);for(let i=0;i<m;i++){
   if(r()<.12)continue;const a=i*TAU/m+w*1.3+r.range(-.35,.35),l=L*r.range(.7,1.15),[x,y,z]=at(t),c=cos(a),s=sin(a),y1=y+l*r.range(-.02,.2),e=[x+c*l,y1+l*.14,z+s*l];M.run([[x,y,z,R(t)*.42],[x+c*l*.55,y1,z+s*l*.55,R(t)*.28],[...e,.012]],STYLE.pinebark)
   const pads=max(3,Math.round(l*3.6));for(let k=0;k<pads;k++){const u=1-(k/pads)*.62,h=r.range(.34,.46),o=r.range(-.4,.4)*l*.45,p=[mix(x,e[0],u)-s*o,mix(y1,e[1],u)+r.range(.02,.22),mix(z,e[2],u)+c*o];M.card('pine',p,h,[-c*.5+r.range(-.4,.4),1,-s*.5+r.range(-.4,.4)],{roll:Math.atan2(c,s)*0+r()*TAU,bend:-.25,c:[c*.5,.9,s*.5]});M.balls.push([p[0],p[1],p[2],h*.8])}
  }}
 }],
 bauhinia:[2,(M,v)=>{ // Hong Kong orchid tree: low spreading crown, pink flowers at the ends of the sprays
  const r=M.r;M.tint=[1.12,1.02,.82];M.flex=.9;M.air=.35;leafy(M,{H:[6.5,5.4][v],W:[8.4,6.6][v],low:[3.1,2][v],n:[25,17][v],ball:1,per:32,cell:'bauhinia',h:.38,fork:[.36,.2][v],stems:[1,2][v],tip:.034,style:STYLE.pale,lob:.28,sag:.16,flat:.52})
  const L=M.cards.filter(c=>c.c[1]>0),n=[170,120][v];for(let i=0;i<n;i++){const c=r.pick(L),k=r.range(.1,.26),d=c.c;M.card('blossom',[c.p[0]+d[0]*k,c.p[1]+d[1]*k,c.p[2]+d[2]*k],r.range(.1,.17),[d[0]+r.range(-.5,.5),d[1]*.6+r.range(-.2,.5),d[2]+r.range(-.5,.5)],{c:d,bend:.12})}
 }], frangipani:[2,(M,v)=>{ // blunt grey forks with a rosette on every tip
  const r=M.r;M.tint=[1,1,.9];M.flex=.3;const tip=(p,d,R)=>{for(let i=0;i<3;i++)M.card('plumeria',[p[0]+d[0]*.06*i,p[1]+d[1]*.06*i,p[2]+d[2]*.06*i],.31-.03*i,[d[0]+r.range(-.3,.3)*(i?1:0),d[1]+.25,d[2]+r.range(-.3,.3)*(i?1:0)],{bend:[.32,.12,-.1][i],c:[d[0],d[1]+.5,d[2]]});M.balls.push([...p,.2])}
  const go=(p,d,l,R,g)=>{const e=[p[0]+d[0]*l,p[1]+d[1]*l,p[2]+d[2]*l],m=[mix(p[0],e[0],.5)-d[0]*l*.05,mix(p[1],e[1],.5)-l*.05,mix(p[2],e[2],.5)-d[2]*l*.05];M.run([[...p,R],[...m,R*.9],[...e,R*.82]],STYLE.pale);if(g>(v?3:4)||(g>2&&r()<.12))return tip(e,d,R)
   const n=g<1?3:r()<.3?3:2,a=r()*TAU;for(let i=0;i<n;i++){const b=a+i*TAU/n+r.range(-.3,.3),k=r.range(.62,.9);go(e,unit(d[0]+cos(b)*k,d[1]*.8+.24,d[2]+sin(b)*k),l*r.range(.72,.9),max(.022,R*.74),g+1)}}
  go([0,-.2,0],[.06,1,.03],1.15,.13,0);M.air=.9
 }],
 cypress:[2,(M,v)=>{ // clipped or natural narrow cone; a dark core keeps it from being seen through
  const r=M.r,H=[3.5,2.6][v],W=[1.15,1.2][v]/2;M.tint=[.82,.88,.88];M.flex=1.4;M.reach=9;const R=t=>W*Math.pow(1-t,.72)*min(1,.55+t*4)*(1-.12*t),P=[];for(let k=0;k<=7;k++){const t=k/7;P.push([0,.12+t*(H-.62),0,max(.008,R(t)*.6-.02*t)])}M.run(P,STYLE.core);M.run([[0,-.2,0,.06],[0,.3,0,.05]],0)
  const n=v?250:300;for(let i=0;i<n;i++){const t=1-sqrt(1-(i+.5)/n*.985),a=i*GOLD,q=R(t)*r.range(.78,1.04),c=cos(a),s=sin(a);M.card('cypress',[c*q,.1+t*(H-.24),s*q],mix(.23,.13,t)*r.range(.85,1.15),[c+r.range(-.35,.35),.12+r.range(-.2,.3),s+r.range(-.35,.35)],{roll:r.range(-.35,.35),bend:.16,up:1,c:[c,.32,s],ao:r.range(.72,1)*mix(.7,1,min(1,t*5))})}
 }],
 norfolk:[2,(M,v)=>{ // Norfolk Island pine: level whorls like the spokes of a wheel
  const r=M.r,H=[4.2,15][v],W=[1.45,4.2][v],lv=[13,24][v];M.tint=[.72,.82,.78];M.flex=.5;M.air=v?.3:.7;const T=[];for(let k=0;k<=7;k++)T.push([0,mix(-.3,H,k/7),0,mix(H*.016+.02,.01,k/7)]);M.run(T,0)
  for(let w=0;w<lv;w++){const t=(w+.4)/lv,y=mix(H*.09,H*.97,t),L=W*(v?Math.pow(1-t,.62)*min(1,.6+t*2):1-t*.93),m=5,h=[.24,.62][v]*mix(1,.62,t);for(let i=0;i<m;i++){const a=i*TAU/m+w*.63+r.range(-.08,.08),c=cos(a),s=sin(a),l=L*r.range(.9,1.06),dr=[.1,-.12][v]*l*(1-t);M.run([[0,y,0,.02*H/8+.008],[c*l*.6,y-dr*.3,s*l*.6,.014],[c*l,y-dr+l*.06,s*l,.006]],0)
   const k=max(1,Math.round(l/h/.62));for(let j=0;j<k;j++){const u=(j+.62)/k,b=Math.atan2(-c,s);for(const e of j&&v?[0,1]:[0])M.card('cypress',[c*l*u,y-dr*u*u+.03+e*.1,s*l*u],h*r.range(.85,1.1),[r.range(-.14,.14)+c*-.05,1,r.range(-.14,.14)],{roll:b+PI/2*0,bend:.3,c:[c*.6,.8,s*.6],ao:mix(.6,1,u)*mix(.75,1,t)})}}}
  M.balls=[];for(let w=0;w<6;w++){const t=(w+.3)/6;M.balls.push([0,mix(H*.1,H*.95,t),0,W*(1-t)*.62+.1])}
 }],
 palm:[2,(M,v)=>{M.tint=[.95,1,.9];M.flex=.55;ROYAL(M,[7.6,8.6][v],[15,17][v],[3,3.2][v])}],
 areca:[1,M=>{ // slender feather palm beside the old house
  M.tint=[1.02,1.04,.85];M.flex=.9;const r=M.r,T=[];for(let k=0;k<=8;k++)T.push([.1*sin(k*.4),mix(-.3,5.4,k/8),.08*k/8,mix(.085,.06,k/8)*(k?1:1.3)]);M.run(T,STYLE.palm);M.run([[.1*sin(3.2),5.4,.08,.066],[.1*sin(3.2),6,.08,.04]],STYLE.shaft)
  for(let i=0;i<11;i++){const k=i/10,a=i*GOLD,e=mix(1.3,-.2,k);M.frond('palm',[.1*sin(3.2),5.95-.2*k,.08],1.9*r.range(.9,1.1),[cos(a)*cos(e),sin(e),sin(a)*cos(e)],{droop:mix(.9,1.7,k),fold:.4,wide:.62,ao:mix(1,.65,k)})}
 }],
 fanpalm:[2,(M,v)=>{ // Chinese fan palm
  const r=M.r,H=[2.9,1.5][v];M.tint=[.95,1,.9];M.flex=.6;M.reach=17;const T=[];for(let k=0;k<=5;k++)T.push([.05*sin(k),mix(-.3,H,k/5),.04*k/5,mix(.17,.13,k/5)]);M.run(T,STYLE.fibre);M.balls.push([0,H+.3,0,.5])
  for(let i=0;i<26;i++){const k=i/25,a=i*GOLD+r.range(-.15,.15),e=mix(1.4,-.75,Math.pow(k,.85)),l=mix(.75,1.05,k)*r.range(.9,1.1),d=[cos(a)*cos(e),sin(e),sin(a)*cos(e)],p=[d[0]*l,H+.1+d[1]*l-.12*k,d[2]*l],h=r.range(.62,.76),f=unit(-d[0]*(.25+sin(e)*.8),.45+cos(e)*.75,-d[2]*(.25+sin(e)*.8));M.run([[0,H,0,.02],[p[0]*.5,H+.06+(p[1]-H)*.55,p[2]*.5,.013],[...p,.01]],STYLE.shaft)
   // The blade hangs on from the end of its stalk: keep its own up axis along the stalk
   const x=unit(f[2]*1,0,-f[0]*1),t=unit(d[0],d[1]-.35,d[2]),n=unit(f[0]-t[0]*(f[0]*t[0]+f[1]*t[1]+f[2]*t[2]),f[1]-t[1]*(f[0]*t[0]+f[1]*t[1]+f[2]*t[2]),f[2]-t[2]*(f[0]*t[0]+f[1]*t[1]+f[2]*t[2]));M.card('fan',[p[0]+t[0]*h*.12,p[1]+t[1]*h*.12,p[2]+t[2]*h*.12],h,n,{roll:rollFor(n,t),bend:.26,c:[d[0]*.7,d[1]*.4+.7,d[2]*.7],ao:mix(1,.6,k)})}
 }],
 bamboo:[2,(M,v)=>{
  const r=M.r,H=[9,6.5][v],n=[34,24][v];M.tint=[1.02,1.02,.86];M.flex=1.7;M.air=.35;M.least=84
  for(let i=0;i<n;i++){const a=i*GOLD,q=.62*sqrt((i+.5)/n)*(v?.8:1),h=H*r.range(.72,1.06),o=h*r.range(.1,.34)*(.5+q),c=cos(a),s=sin(a),P=[];for(let k=0;k<=6;k++){const t=k/6,f=t*t*t;P.push([c*(q+o*f),mix(-.2,h*(1-.1*f*(1+o*.3)),t),s*(q+o*f),mix(.036,.008,t)])}M.run(P,STYLE.culm)
   for(let k=0;k<15;k++){const t=mix(.36,1,Math.pow((k+r())/15,.8)),f=t*t*t,b=a+r.range(-1.9,1.9),d=r.range(.1,.62)*(1.25-t*.5),p=[c*(q+o*f)+cos(b)*d,h*t*(1-.1*f)+r.range(-.2,.15),s*(q+o*f)+sin(b)*d];M.card('bamboo',p,r.range(.38,.54),[cos(b)*.7,r.range(.1,.8),sin(b)*.7],{roll:r.range(-.4,.4),bend:.3,c:[cos(b)*.4+c*.5,.6,sin(b)*.4+s*.5]});if(k%5===0)M.balls.push([p[0],p[1],p[2],.5])}}
 }],
 shrub:[4,(M,v)=>{M.tint=[[.96,1,.86],[.86,.92,.86],[1.06,1.04,.84],[.98,.96,.9]][v];M.flex=2;M.air=1.3;M.least=10
  leafy(M,{H:[1.25,1,1.6,1.3][v],W:[1.45,1.3,1.5,1.7][v],low:.1,n:[9,8,10,10][v],ball:[.36,.34,.38,.4][v],per:12,cell:['hedge','broad','fine','bauhinia'][v],cell2:v===0?'fine':0,h:[.24,.26,.25,.28][v],fork:.12,stems:4,tip:.008,twigs:2,sag:.75,flat:.85,lob:.2})}],
 topiary:[3,(M,v)=>{ // sheared egg, ball and low cushion
  const [H,W]=[[1.55,1.3],[1.05,1.1],[.6,.95]][v],r=M.r,cy=H*.5,n=[250,190,150][v],e=2.5;M.tint=[.88,.94,.86];M.flex=.6;M.reach=9;M.least=30;const P=[];for(let k=0;k<=8;k++){const t=k/8,u=t*2-1;P.push([0,.04+t*(H-.12),0,max(.01,W/2*.84*Math.pow(max(0,1-abs(u)**e),1/e))])}M.run(P,STYLE.core)
  for(let i=0;i<n;i++){const u=1-1.86*(i+.5)/n,a=i*GOLD,q=Math.pow(max(0,1-abs(u)**e),1/e),c=cos(a),s=sin(a),k=r.range(.9,1.02);M.card('sprig',[c*q*W/2*k,cy+u*H/2*k,s*q*W/2*k],r.range(.135,.185),[c*q+r.range(-.4,.4),u+r.range(-.3,.45),s*q+r.range(-.4,.4)],{bend:.12,c:[c*q,u*.9+.12,s*q],ao:mix(.62,1,sat(u*.6+.7))*r.range(.8,1)})}
 }],
 hedge:[2,(M,v)=>{ // one metre of clipped hedge along x
  const r=M.r,D=.55,H=.9,area=2*H+D,n=170;M.tint=[.9,.95,.86];M.flex=.4;M.reach=9;M.least=22;for(const y of [.24,.6])M.run([[-.5,y,0,.23],[0,y,0,.24],[.5,y,0,.23]],STYLE.core)
  for(let i=0;i<n;i++){const x=(i+.5)/n-.5,s=((i*.754877)%1)*area,k=r.range(-.035,.025),side=s<2*H,z=side?(s<H?1:-1)*(D/2+k):s-2*H-D/2,y=side?s%H:H+k,e=side?smooth(H*.8,H,y):0;M.card('sprig',[x,max(.06,y-e*.02),z*(1-e*.1)],r.range(.14,.185),[r.range(-.4,.4),(side?e*.8:1)+r.range(-.2,.35),(side?Math.sign(z):0)+r.range(-.4,.4)],{bend:.12,c:[0,side?.18+e:1,side?Math.sign(z)*(1-e*.5):0],ao:(side?mix(.5,1,smooth(0,H,y)):1)*r.range(.8,1)})}
 }],
 screen:[2,(M,v)=>{ // 2.7 m of a tall trimmed hedge, man-high and more
  const r=M.r,D=1.4,H=2.6,W=2.7,area=2*H+D,n=380;M.tint=[[.88,.94,.86],[.96,.98,.84]][v];M.flex=.3;M.reach=10;M.least=40;for(const y of [.7,1.75])for(const z of [-.18,.18])M.run([[-W/2,y,z,.37],[0,y,z,.39],[W/2,y,z,.37]],STYLE.core)
  for(let i=0;i<n;i++){const x=((i+.5)/n-.5)*W,s=((i*.754877)%1)*area,k=r.range(-.07,.05),side=s<2*H,z=side?(s<H?1:-1)*(D/2+k):s-2*H-D/2,y=side?s%H:H+k,e=side?smooth(H*.85,H,y):0;M.card(i%3?'hedge':'sprig',[x,max(.1,y-e*.04),z*(1-e*.12)],r.range(.19,.26),[r.range(-.4,.4),(side?e*.8:1)+r.range(-.2,.35),(side?Math.sign(z):0)+r.range(-.4,.4)],{bend:.12,c:[0,side?.18+e:1,side?Math.sign(z)*(1-e*.5):0],ao:(side?mix(.45,1,smooth(0,H,y)):1)*r.range(.78,1)})}
 }],
 flowerbed:[4,(M,v)=>{ // 1.2 x .8 m of bedding plants
  const r=M.r,c=['red','yellow','white','sprig'][v];M.tint=[1,1,1];M.flex=3;M.reach=8;M.least=12
  for(let i=0;i<46;i++){const x=(((i*.754877)%1)-.5)*1.16,z=(((i*.569840)%1)-.5)*.78,h=r.range(.12,.17),a=r()*TAU;if(i%3===2)M.card('sprig',[x,h*.6,z],h*1.05,[r.range(-.6,.6),1,r.range(-.6,.6)],{bend:.2,c:[0,1,0],ao:.7});else M.card(r()<.86?c:'white',[x,h*.92,z],h,[cos(a),r.range(.35,.8),sin(a)],{roll:r.range(-.2,.2),bend:.1,up:1,c:[cos(a)*.25,1,sin(a)*.25],ao:r.range(.82,1)})}
 }],
 potted:[8,(M,v)=>{ // pots as they stood along the garden paths and on the forecourt wall
  const r=M.r,h=pot(M,[1,.9,1.1,1,.95,1.25,1,.9][v],v%3===1?STYLE.glaze:STYLE.pot);M.flex=3;M.reach=8;M.least=8;M.tint=[1,1,.95]
  if(v===0||v===5)for(let i=0;i<13;i++){const a=i*GOLD,e=mix(1.2,.1,i/12),d=[cos(a)*cos(e),sin(e),sin(a)*cos(e)];M.frond('palm',[0,h,0],r.range(.42,.62)*(v?1.3:1),d,{droop:r.range(.9,1.6),fold:.3,wide:.42,ao:mix(1,.7,i/12)})}
  else if(v===3)for(let i=0;i<40;i++){const t=(i+.5)/40,a=i*GOLD,q=.2*Math.pow(1-t,.7);M.card('cypress',[cos(a)*q,h+.04+t*.8,sin(a)*q],mix(.13,.09,t),[cos(a),.2,sin(a)],{roll:r.range(-.3,.3),up:1,c:[cos(a),.4,sin(a)],ao:r.range(.7,1)})}
  else if(v===6)for(let i=0;i<9;i++){const a=i*GOLD,e=mix(1.1,.2,i/8);M.card('fern',[cos(a)*.08,h+.16+.03*i%.1,sin(a)*.08],r.range(.24,.34),[cos(a)*cos(e)*.8,.7,sin(a)*cos(e)*.8],{bend:.5,c:[cos(a)*.5,.8,sin(a)*.5]})}
  else{const c=['','red','white','','yellow','','','sprig'][v],n=26;for(let i=0;i<n;i++){const u=1-1.5*(i+.5)/n,a=i*GOLD,q=sqrt(max(0,1-u*u)),k=.2*r.range(.75,1.05);M.card(i%3===2?'sprig':c,[cos(a)*q*k,h+.2+u*k*1.05,sin(a)*q*k],r.range(.1,.145),[cos(a)*q+r.range(-.3,.3),u*.7+.5,sin(a)*q+r.range(-.3,.3)],{roll:r.range(-.4,.4),bend:.15,c:[cos(a)*q,u+.35,sin(a)*q],ao:mix(.55,1,sat(u*.6+.6))})}M.run([[0,h-.02,0,.03],[0,h+.1,0,.13],[0,h+.27,0,.12],[0,h+.36,0,.01]],STYLE.core)}
 }],
 creeper:[3,(M,v)=>{ // 1.5 x 1.5 m on a wall, foot at the origin; at rot 0 the wall faces the street (-y)
  const r=M.r,n=26;M.tint=[[.92,.96,.86],[.84,.9,.86],[1.04,1,.84]][v];M.flex=0;M.reach=30;M.least=14;for(let i=0;i<n;i++){const a=i*GOLD,q=.72*sqrt((i+.5)/n)*(.7+.3*sin(a*3+v*2)),x=cos(a)*q,y=.78+sin(a)*q*1.05,h=r.range(.22,.46);M.card('ivy',[x,y,.03+((i*.37)%1)*.13],h,[r.range(-.2,.2),r.range(-.02,.3),1],{roll:r.range(-.25,.25),bend:.05,up:1,c:[r.range(-.25,.25),.35,1],ao:r.range(.72,1)})}
 }],
 grass:[3,(M,v)=>{ // a tuft, a tall clump and a low patch
  const r=M.r,[n,w,h]=[[9,.3,.26],[16,.55,.7],[14,.36,.16]][v];M.tint=[[.9,.95,.74],[.98,.97,.62],[.92,.95,.72]][v];M.flex=5;M.reach=[8,15,8][v];M.least=4;for(let i=0;i<n;i++){const a=i*GOLD,q=w*.8*sqrt(i/n);M.card('grass',[cos(a)*q,h*.46,sin(a)*q],h*r.range(.85,1.15),[cos(a*3.1),.12,sin(a*3.1)],{roll:0,bend:.06,up:1,c:[0,1,0]})}
 }],
 lawn:[2,M=>{ // one square metre of mown grass, blades about 5 cm
  const r=M.r;M.flex=5;M.reach=5;M.least=1;M.tint=[1.3,1.22,1.1];for(let i=0;i<32;i++)M.card('grass',[((i*.754877)%1)-.5,.016,((i*.569840)%1)-.5],r.range(.07,.105),[cos(i*GOLD),.1,sin(i*GOLD)],{roll:0,bend:0,up:1,c:[0,1,0]})
 }],
 planter:[4,(M,v)=>{ // low plants of window boxes and troughs, .45 m: a shrub made small would have leaves like moss
  const r=M.r,n=30;M.flex=3;M.reach=8;M.least=8;M.tint=[[1,1,.86],[.9,.95,.86],[1.06,1.02,.8],[1,1,.9]][v];for(let i=0;i<n;i++){const u=1-1.15*(i+.5)/n,a=i*GOLD,q=sqrt(max(0,1-u*u)),k=r.range(.7,1.08)*(1+.18*sin(a*2+v)),c=cos(a),s=sin(a);M.card(v===3&&i%4===1?'red':v===2&&i%3===0?'fern':['hedge','sprig','fine','sprig'][v],[c*q*.25*k,max(.05,.2+u*.22*k),s*q*.25*k],r.range(.1,.15),[c*q+r.range(-.45,.45),u+.4+r.range(-.3,.4),s*q+r.range(-.45,.45)],{c:[c*q,u+.5,s*q],ao:mix(.55,1,sat(u*.6+.6))})}
 }],
 fern:[2,(M,v)=>{const r=M.r;M.tint=[1.02,1,.82];M.flex=3;M.reach=11;M.least=6;for(let i=0;i<13;i++){const a=i*GOLD,e=mix(1.2,.15,i/12),q=.24*(i/12);M.card('fern',[cos(a)*q,.2+.34*sin(e)*(v?.8:1),sin(a)*q],r.range(.34,.5),[cos(a)*cos(e)*.75,.75,sin(a)*cos(e)*.75],{bend:.45,c:[cos(a)*.5,.8,sin(a)*.5],ao:mix(1,.6,i/12)})}}],
 brush:[4,(M,v)=>{ // undergrowth of the slopes: low domes of several leaves with ferns at the foot
  const r=M.r,W=[1.5,1.25,1.7,1.4][v],H=[1.25,.95,1.5,1.1][v];M.tint=[[.96,.98,.84],[1.02,1,.82],[.88,.94,.84],[1.08,1.02,.8]][v];M.flex=1.6;M.air=.9;M.least=9;const n=52;for(let i=0;i<6;i++){const a=i*GOLD,q=W*.5*sqrt(i/6);M.balls.push([cos(a)*q,H*.42*(1-q/W*.6),sin(a)*q,W*.36])}
  for(let i=0;i<n;i++){const u=1-1.08*(i+.5)/n,a=i*GOLD+v,q=sqrt(max(0,1-u*u)),k=r.range(.62,1.06)*(1+.2*sin(a*2+v)),c=cos(a),s=sin(a);M.card(['fine','acacia','broad','hedge'][v]==='acacia'&&i%4===0?'fern':i%5===4?'fern':['fine','acacia','broad','hedge'][v],[c*q*W*k,max(.12,u*H*k),s*q*W*k],r.range(.36,.52),[c*q+r.range(-.5,.5),u+.5+r.range(-.3,.4),s*q+r.range(-.5,.5)],{c:[c*q,u+.55,s*q]})}
 }],
 sapling:[2,(M,v)=>{M.flex=1.4;M.air=.8;M.least=8;M.tint=[1.05,1.05,.82];leafy(M,{H:[3.6,2.8][v],W:[1.9,1.6][v],low:[1.5,1.2][v],n:[7,6][v],ball:.46,per:9,cell:['fine','broad'][v],h:.3,fork:.42,tip:.014,twigs:2})}],
 // the old camphor at the drive in the photograph of 1931: a tall stem, the crown starting well above a man on the drive
 highcrown:[1,M=>{M.tint=[.94,.95,.86];M.flex=.8;leafy(M,{H:14,W:12.4,low:6,n:24,ball:1.5,per:56,cell:'fine',cell2:'broad',h:.42,fork:.45,tip:.05,lob:.24,stems:1})}]
}
// Roll that turns a card's upright axis onto t when its face looks along n (same frame as the shader's)
const rollFor=(n,t)=>{const u=abs(n[1])>.98?[1,0,0]:[0,1,0],x=unit(u[1]*n[2]-u[2]*n[1],u[2]*n[0]-u[0]*n[2],u[0]*n[1]-u[1]*n[0]),y=[n[1]*x[2]-n[2]*x[1],n[2]*x[0]-n[0]*x[2],n[0]*x[1]-n[1]*x[0]];return Math.atan2(-(x[0]*t[0]+x[1]*t[1]+x[2]*t[2]),y[0]*t[0]+y[1]*t[1]+y[2]*t[2])}

// ---------------------------------------------------------------------------------------------------------------------
// Shaders
const vec=(a,n=4)=>`vec${n}(${a.map(v=>(+v).toFixed(5)).join(',')})`
const TABLE=`const vec4 RECT[${NAMES.length}]=vec4[${NAMES.length}](${NAMES.map(k=>vec(CELLS[k].slice(1,5))).join(',')});
const ivec3 LAY[${NAMES.length}]=ivec3[${NAMES.length}](${NAMES.map(k=>{const f=CELLS[k][6]||k;return `ivec3(${CELLS[k][0]},${CELLS[f][0]},${CELL[f]})`}).join(',')});
const int LOOSE_A=${CELL.acacia},GRASS=${CELL.grass},BLOSSOM=${CELL.blossom};
const float ASP[${NAMES.length}]=float[${NAMES.length}](${NAMES.map(k=>CELLS[k][5].toFixed(2)).join(',')});`
// Shared by leaves and wood. Gusts travel along the wind; stems bend like rods held at the foot, limbs swing on their own.
const COMMON=`
uniform highp sampler2D tPlant;uniform vec4 uWind;uniform vec3 uEye;uniform float uReach,uNear; // uNear: distance within which leaves are drawn one by one
in vec4 aI0,aI1,aI2; // first item, first of the plant, number, least share | tint, seed | crown height, radius, reach (negative: single leaves near by), flex
float hash1(float x){return fract(sin(x*12.9898)*43758.5453);}
vec4 item(int i,int k){int a=i*4+k;return texelFetch(tPlant,ivec2(a&1023,a>>10),0);}
vec3 sway(vec3 root,vec3 q,float w,float ph){
 float k=uWind.z,t=uTime,s=aI1.w*6.2832,h=max(q.y,0.),x=dot(root.xz,uWind.xy);vec3 D=vec3(uWind.x,0.,uWind.y),C=vec3(-D.z,0.,D.x);
 float g=.62+.38*sin(t*.41-x*.045+s*.3)*sin(t*.27+x*.017+1.7),a=k*k*g,b=k*g,f=h*h*aI2.w;
 vec3 o=D*f*(a*.0052+b*.0012*sin(t*1.25+s-x*.05))+C*f*b*.0009*sin(t*.93+s*2.);
 o+=(D*sin(t*1.9+ph-x*.08)+vec3(0.,.8,0.)*sin(t*1.57+ph*1.7)+C*.6*sin(t*1.43+ph*2.3))*w*(b*.06+a*.13);
 o.y-=dot(o.xz,o.xz)*.5/max(h,1.);return o;
}
// The sky-visibility map is drawn from straight above and takes everything for solid ground; there plants count as low bushes,
// so that daylight still reaches the ground and the stems under a canopy.
void flatten(inout vec3 p,float sc){if(viewMatrix[1][2]>.99999&&projectionMatrix[0][0]<.0032)p.y=min(p.y*.35,2.2/max(sc,.01));}
// Share of a cluster that is drawn as single leaves instead of a picture
float loose(vec3 root,mat3 M,vec3 at){return 1.-smoothstep(uNear*.72,uNear,distance(uEye,root+M*at));}
float share(vec3 root,vec3 up,float sc,out float d){d=max(1.,distance(uEye,root+up*aI2.x)-aI2.y*sc);d/=max(abs(aI2.z)*sc,.01);return clamp(pow(uReach/d,1.35),aI0.w,1.);}
`
const LEAFV=TABLE+COMMON+`
uniform vec3 uSunDir;
out vec3 vCrown,vTone;out vec4 vLeaf,vUw;flat out ivec2 vCell;out vec2 vLoc;`
const LEAFD=`
void displace(inout vec3 p,inout vec3 n){
 float fi=aI0.x+uv.x,r=(fi-aI0.y+.5)/aI0.z;int id=int(fi+.5);p=vec3(0.);vCrown=vTone=vec3(0.);vLeaf=vUw=vec4(0.);vCell=ivec2(0);vLoc=vec2(0.);
 if(r>1.)return;
 mat3 M=mat3(instanceMatrix);float sc=length(M[0]),is=1./max(sc*sc,1e-6),d;vec3 root=instanceMatrix[3].xyz;
 float f=share(root,M[1],sc,d),vis=1.-smoothstep(f,f*1.16,r);if(vis<=0.)return;
 vec4 a=item(id,0),b=item(id,1),c=item(id,2),e=item(id,3);bool prox=position.z>0.;
 int ce=int(e.x+.5);bool stand=ce>=64;ce&=63;float h1=hash1(float(id)+aI1.w*91.),h2=hash1(float(id)*1.7+3.+aI1.w*37.),m=min(inversesqrt(f),3.4);
 #ifdef FROND
 float ln=a.w*vis,v=position.y,x=position.x,ba=e.y+.12*(h1-.5),th=ba*v;vec3 D=b.xyz,Up=c.xyz,Sd=cross(D,Up);
 vec2 arc=vec2(sin(th),1.-cos(th))/max(ba,.01);vec3 u=Up*cos(th)+D*sin(th),t=D*cos(th)-Up*sin(th);
 float wd=ln*.5*e.w,fo=e.z-.35*x*x;vec3 C=a.xyz+(D*arc.x-Up*arc.y)*ln;
 p=C+(Sd*x*cos(fo)+u*abs(x)*sin(fo))*wd;n=normalize(u-Sd*sign(x)*sin(fo)*.8);
 vUv=vec2(.5+.5*x,1.-v);vUw=vec4(vUv,0.,0.);vLoc=vec2(x,v*2.-1.);vCell=ivec2(LAY[ce].x);
 vec3 W=sway(root,M*a.xyz,0.,0.);float fl=sin(uTime*(1.7+h1)+h2*6.28);W+=(M[1]/sc*fl*.6+vec3(uWind.x,0.,uWind.y)*(.8+.5*sin(uTime*2.3+h2*9.)))*v*v*ln*sc*(uWind.z*.035+uWind.z*uWind.z*.16);
 vec3 cn=normalize(u*.8+Up*.3+vec3(0.,.3,0.));vLeaf=vec4(c.w*mix(.6,1.,v),h1,0.,.45);
 #else
 vec3 N=b.xyz,X=normalize(cross(abs(N.y)>.98?vec3(1.,0.,0.):vec3(0.,1.,0.),N)),Y=cross(N,X),T0=X;float cr=cos(b.w),sr=sin(b.w);X=X*cr+Y*sr;Y=Y*cr-T0*sr;
 if(ce==BLOSSOM)m=sqrt(m); // flowers stay small
 float ks=0.;if(aI2.z<0.&&!prox&&!stand&&(ce<4||ce==LOOSE_A)){ks=loose(root,M,a.xyz);if(ks>.998)return;}
 float half0=a.w*m*vis*(1.+position.z);vec3 C=a.xyz-c.xyz*a.w*(m-1.)*.62,q=M*C;
 // Seen from afar the cards turn toward the eye, and in the shadow maps toward the sun, so a few cards stay a full crown
 if(!stand){vec3 fo=normalize((prox?uSunDir:normalize(uEye-root-q))*M);float k=prox?.8:smoothstep(1.3,4.5,d)*.72;if(dot(N,fo)<0.){N=-N;X=-X;}N=normalize(mix(N,fo,k));X=normalize(X-N*dot(X,N));Y=cross(N,X);}
 vec2 g=position.xy;float bd=prox?0.:e.y*(1.-smoothstep(.72,1.05,d)),as=ASP[ce];
 float w=smoothstep(.08,.9,length(a.xz)/aI2.y),ph=dot(a.xyz,vec3(.83,.61,.74));vec3 W=sway(root,q,w*step(.001,aI2.w),ph);
 float fl=sin(uTime*(4.1+3.*h1)+h2*6.28)*(uWind.z*.05+uWind.z*uWind.z*.09)*min(1.,aI2.w*4.);
 if(ce==GRASS)as*=mix(1.,inversesqrt(m),.75); // thinner grass spreads, it does not grow taller
 vec3 L=(X*g.x+Y*g.y*as+N*((stand?g.y*.5+.5:g.y)*fl*(stand?2.2:1.)-dot(g,g)*bd))*half0;
 p=C+L;n=normalize(N+(X*g.x+Y*g.y)*bd*1.7);if(prox)p-=normalize(uSunDir*M)*(stand?.04:min(1.5,aI2.y*.25)); // moved along the light: the cast shadow stays, the outer leaves are not shaded by themselves
 vec4 R=RECT[ce],F=RECT[LAY[ce].z];vec2 k01=vec2(g.x*.5+.5,.5-g.y*.5);vUv=R.xy+k01*R.zw;vUw=vec4(F.xy+k01*F.zw,vUv);vLoc=g;vCell=LAY[ce].xy;
 vec3 cn=c.xyz+(X*g.x+Y*g.y)*(stand?.25:.62);vLeaf=vec4(mix(c.w,.72,.25*smoothstep(1.,5.,d)),h1,ks>0.?-ks:LAY[ce].y==LAY[ce].x?0.:smoothstep(.45,1.,d),stand?.85:mix(.5,.86,smoothstep(1.,4.,d)));
 #endif
 flatten(p,sc);p+=(W*M)*is;vCrown=normalize(M*cn);
 float hu=h1-.5;vTone=aI1.rgb*vec3(.80,.71,.80)*(1.+vec3(.34,.10,-.10)*hu*(.35+h2*.65))*(.86+.28*h2);
 vTone*=mix(vec3(1.),vec3(.70,.84,1.02),smoothstep(50.,260.,distance(uEye,root))); // crowns far off show more of their own shade
}`
// Single leaves: the frame of the cluster is the same as above, the arrangement comes with the mesh
const SPRAYV='in vec4 aL;in vec3 aB;out vec4 vL;'+LEAFV // across, along, 1 = twig, chance | foot of the leaf on its twig
const SPRAYD=`
void displace(inout vec3 p,inout vec3 n){
 float fi=uv.x;vec3 q0=p,n0=n;p=vec3(0.);vCrown=vTone=vec3(0.);vLeaf=vUw=vec4(0.);vCell=ivec2(0);vLoc=vec2(0.);vL=aL;if(fi>aI0.z-.5)return;
 int id=int(aI0.x+fi+.5);mat3 M=mat3(instanceMatrix);float sc=length(M[0]),is=1./max(sc*sc,1e-6);vec3 root=instanceMatrix[3].xyz;
 vec4 a=item(id,0),b=item(id,1),c=item(id,2),e=item(id,3);float k=loose(root,M,a.xyz);if(k<=0.)return;
 int ce=int(e.x+.5)&63;float h1=hash1(e.z+aI1.w*91.),h2=hash1(e.z*1.7+3.+aI1.w*37.);
 vec3 N=b.xyz,X=normalize(cross(abs(N.y)>.98?vec3(1.,0.,0.):vec3(0.,1.,0.),N)),Y=cross(N,X),T0=X;float cr=cos(b.w),sr=sin(b.w);X=X*cr+Y*sr;Y=Y*cr-T0*sr;
 vec3 g=mix(aB,q0,k);g+=n0*aL.y*.16*sin(uTime*(2.6+4.*aL.w)+aL.w*41.+h2*6.)*(uWind.z*.35+uWind.z*uWind.z*.8)*min(1.,aI2.w*4.);
 float w=smoothstep(.08,.9,length(a.xz)/aI2.y),ph=dot(a.xyz,vec3(.83,.61,.74));vec3 W=sway(root,M*a.xyz,w*step(.001,aI2.w),ph);
 p=a.xyz+(X*g.x+Y*g.y+N*g.z)*a.w+(W*M)*is;n=normalize(X*n0.x+Y*n0.y+N*n0.z);
 vCrown=normalize(M*(c.xyz+(X*q0.x+Y*q0.y)*.62));vLeaf=vec4(c.w,h1,k,.4);vCell=ivec2(ce);vLoc=q0.xy;
 float hu=h1-.5;vTone=aI1.rgb*vec3(.80,.71,.80)*(1.+vec3(.34,.10,-.10)*hu*(.35+h2*.65))*(.86+.28*h2);
}`
// Leaf masses shade one another more finely than the shadow maps can hold: a dapple that stays in place while the leaves move through it
const DAPPLE='float dapple(vec3 p){float a=vnoise(p.xz*2.9+p.y*vec2(1.7,-2.3)),b=vnoise(p.zy*6.1+p.x*vec2(2.1,3.3));return mix(.4,1.08,smoothstep(.27,.62,a*.55+b*.45));}'
const SPRAYS=DAPPLE+`
in vec4 vL;
void surface(inout Surf s){
 vec4 bn=fract(texelFetch(tBlue,ivec2(gl_FragCoord.xy)&127,0)+uScene.w*.61803399);vec3 V=normalize(cameraPosition-vP),C=normalize(vCrown),N=normalize(vN);bool under=dot(N,V)<0.;if(under)N=-N;
 float t=vL.y,x=abs(vL.x)*1.35,y=t,wet=uScene.x,sv=skyVis(vP,normalize(C+vec3(0.,.35,0.))).w*.75+.25;s.ng=normalize(C+vec3(0.,.35,0.));
 if(vL.z>.5){s.alb=vec3(.105,.080,.052)*(.7+.6*vL.w);s.rough=.85;s.n=normalize(N+C*.5);s.ao=vLeaf.x*.8;s.emit=s.alb*s.ao*sv*irradiance(s.n)*.5;return;}
 // Outline: pointed oval; bauhinia has two round lobes, the slope acacia a narrow sickle
 float w=pow(max(0.,sin(3.14159*pow(t,.84))),.78);int k=vCell.x;
 if(k==2){w=sqrt(max(0.,1.-sq(2.*t-1.)))*1.12;y=t-.17*(1.-smoothstep(0.,.42,x));w*=step(0.,.88-t+x*.35);}else if(k==LOOSE_A)w=.42*sin(3.14159*pow(t,.9));else if(k==1)w*=.72;
 float e=w-x,aa=max(pxOf(e),1e-4);if(e/aa+.5<bn.r)discard;
 float rib=1.-smoothstep(.02,.05+aa,x),v=t*8.-x*2.2,fw=pxOf(v),vein=(1.-smoothstep(.06,.14+fw,abs(fract(v)-.5)))*(1.-smoothstep(.2,.7,fw));
 vec3 base=k==2?vec3(.074,.112,.040):k==LOOSE_A?vec3(.080,.108,.040):vec3(.066,.106,.035);
 s.alb=base*vTone*(.72+.62*vL.w)*(1.+vec3(.55,.30,.05)*smoothstep(.93,1.,vL.w));s.alb*=1.+rib*.45-vein*.16;if(under)s.alb=mix(s.alb,vec3(dot(s.alb,vec3(.3,.6,.1)))*1.15,.4);
 s.n=normalize(N+C*.45);s.rough=mix(under?.82:.5,.72,rib);s.f0=under?.02:.034;s.trans=.62;s.ao=vLeaf.x*mix(.8,1.,smoothstep(0.,.5,dot(vLoc,vLoc)));
 s.rough=mix(s.rough,.26,wet*.6);s.alb*=1.-.22*wet;s.sun*=dapple(vP)*.86;
 s.emit=s.alb*s.ao*sv*(irradiance(normalize(s.n+vec3(0.,.4,0.)))*.8+irradiance(normalize(vec3(0.,.6,0.)-s.n))*.6);
}`
const LEAFF=`
const int LOOSE_A=${CELL.acacia};uniform sampler2DArray tLeaf,tLeafN;in vec3 vCrown,vTone;in vec4 vLeaf,vUw;flat in ivec2 vCell;in vec2 vLoc;`
const LEAFS=DAPPLE+`
void surface(inout Surf s){
 vec4 bn=fract(texelFetch(tBlue,ivec2(gl_FragCoord.xy)&127,0)+uScene.w*.61803399);vec3 V=normalize(cameraPosition-vP);
 bool far=vLeaf.z>bn.g;vec2 d1=dFdx(vUv),d2=dFdy(vUv),e1=dFdx(vUw.xy),e2=dFdy(vUw.xy),uv=far?vUw.xy:vUv;vec2 dx=far?e1:d1,dy=far?e2:d2;float L=float(far?vCell.y:vCell.x),z=float(textureSize(tLeaf,0).x);
 dx*=.85*exp2(uBias);dy*=.85*exp2(uBias);vec4 c=textureGrad(tLeaf,vec3(uv,L),dx,dy);float lod=max(0.,.5*log2(max(max(dot(dx,dx),dot(dy,dy))*z*z,1e-6)));
 // Coverage: crisp outlines up close; far away the true share of leaf in each pixel, dithered so that it settles over frames
 float al=(c.a-.47)*mix(5.,1.1,smoothstep(0.,2.4,lod))+.5;al*=smoothstep(.03,.2,abs(dot(s.ng,V)));
 // Every card loses other parts of its cluster, so that no two sprays share an outline
 if(vLeaf.w<.84){float k=vnoise(vLoc*2.3+vLeaf.y*vec2(57.,91.));al*=smoothstep(.24,.42,k);}
 al*=1.+min(0.,vLeaf.z);if(al<bn.r*.98+.01)discard;
 vec3 q=textureGrad(tLeafN,vec3(uv,L),dx,dy).rgb;mat3 F=tangentFrame(s.ng,vP,vUv);vec3 leaf=bump(F,(q.xy*2.-1.)*vec2(1.,-1.),1.15),C=normalize(vCrown);
 float sheen=1.-smoothstep(1.,4.,lod),in0=vLoc.x*vLoc.x+vLoc.y*vLoc.y;
 s.n=normalize(mix(leaf,C,vLeaf.w));s.ng=normalize(C+vec3(0.,.35,0.));
 float gr=vCell.x==5&&vLeaf.w>.8?mix(.38,1.,sat(vLoc.y*.5+.55)):mix(.74,1.,smoothstep(0.,.55,in0));
 float lu=dot(c.rgb,vec3(.2126,.7152,.0722));s.alb=clamp(c.rgb*vTone*mix(.62,1.22,smoothstep(.055,.125,lu)),vec3(.006),vec3(.8));s.ao=vLeaf.x*gr;
 s.trans=q.b*mix(.5,.85,sheen);s.rough=mix(.86,.62,sheen*(1.-.8*vLeaf.w));s.f0=.024*mix(1.,.45,vLeaf.w); // leaf tops that share one upright normal would shine like a sheet
 float wet=uScene.x;s.rough=mix(s.rough,.3,wet*.6);s.alb*=1.-.22*wet;if(vCell.x!=5||vLeaf.w<.8)s.sun*=dapple(vP)*.76; // leaves lie at every angle, so a crown takes less sun than a wall that faces the same way
 // Daylight scattered on from leaf to leaf, and skylight that comes through the blade from its other side
 float sv=skyVis(vP,s.ng).w*.75+.25;s.emit=s.alb*s.ao*sv*(irradiance(normalize(s.n+vec3(0.,.4,0.)))*.8+irradiance(normalize(vec3(0.,.6,0.)-s.n))*(.3+.6*q.b));
}`
const LEAFCUT='uniform sampler2DArray tLeaf;flat in ivec2 vCell;void cut(){if(texture(tLeaf,vec3(vUv,float(vCell.x))).a<.36)discard;}'
const WOODV=COMMON+'flat out ivec2 vSty;out vec4 vWood;'
const WOODD=`
void displace(inout vec3 p,inout vec3 n){
 float fi=aI0.x+uv.x,r=(fi-aI0.y+.5)/aI0.z;int id=int(fi+.5);p=vec3(0.);vSty=ivec2(0);vWood=vec4(0.);if(r>1.)return;
 mat3 M=mat3(instanceMatrix);float sc=length(M[0]),is=1./max(sc*sc,1e-6),d;vec3 root=instanceMatrix[3].xyz;float f=share(root,M[1],sc,d),vis=1.-smoothstep(f,f*1.16,r);if(vis<=0.)return;
 vec4 A=item(id,0),B=item(id,1),Ta=item(id,2),Tb=item(id,3);float z=position.z;int code=int(floor(Ta.w/64.)),st=code/4,rf=code-st*4;
 vec3 P=mix(A.xyz,B.xyz,z),t=normalize(mix(Ta.xyz,Tb.xyz,z)),ref=rf==0?vec3(1.,0.,0.):rf==1?vec3(0.,1.,0.):vec3(0.,0.,1.),u=normalize(cross(t,ref)),v=cross(t,u);
 float R=mix(A.w,B.w,z),th=uv.y*6.2831853,y=max(P.y,0.),k=0.,dk=0.;
 if(st<2||st==9||st==10){float s=aI1.w*20.,fl=.62*exp(-y/max(R*1.5,.04))*step(.05,R)*step(length(P.xz),R*2.5);k+=fl*(.75+.5*sin(th*4.+s));dk+=fl*2.*cos(th*4.+s);
  if(st==1){float w=smoothstep(.1,.32,R)*.17,q=y*.55;k+=w*(sin(th*5.+q)+.7*sin(th*8.-q*1.4+1.));dk+=w*(5.*cos(th*5.+q)+5.6*cos(th*8.-q*1.4+1.));}}
 vec3 o=u*position.x+v*position.y;p=P+o*R*(1.+k)*vis;n=normalize(o*length(B.xyz-A.xyz)+t*(A.w-B.w)-(v*position.x-u*position.y)*dk*.8*length(B.xyz-A.xyz));
 float w=smoothstep(.08,.9,length(P.xz)/aI2.y),ph=dot(P,vec3(.83,.61,.74));vec3 W=sway(root,M*P,w*step(.001,aI2.w),ph);flatten(p,sc);p+=(W*M)*is;
 float len=6.2831853*R*sc,rep=len>.9?floor(len/1.2+.5)*1.2:.6;vUv=vec2(uv.y*rep,mix(fract(Ta.w/64.)*64.,fract(Tb.w/64.)*64.,z)*sc);
 vSty=ivec2(st,int(aI1.w*255.));vWood=vec4(P,R*sc);
}`
const lin=h=>[1,3,5].map(i=>{const c=parseInt(h.slice(i,i+2),16)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4})
const BARK=['#6f6250','#746a5c','#a39c8d','#7f8f55','#8a9152','#9a6245','#4d5a4a','#3f3328','#3a4a28','#8d8576','#7d5b44','#6a5745']
const WOODF=`flat in ivec2 vSty;in vec4 vWood;const vec3 BARK[12]=vec3[12](${BARK.map(h=>vec(lin(h),3)).join(',')});`
const WOODS=`
void surface(inout Surf s){
 int st=vSty.x;vec3 t=BARK[st]*(.86+.28*fract(float(vSty.y)*.37));
 if(st==8){float k=fbm2(vWood.xz*9.+vWood.y*5.);s.alb=t*(.35+.8*k);s.ao=.55;s.rough=.9;return;}
 if(st==2||st==4||st==3){
  // Palm stem: leaf scars as rings; bamboo: pale line under each node
  float pitch=st==4?.34:.13,v=vUv.y/pitch+(st==2?.25*vnoise(vec2(vUv.x*6.,vUv.y*2.)):0.),g=abs(fract(v)-.5)*2.,aa=pxOf(v)*2.,ring=(1.-smoothstep(.0,.2+aa,1.-g))*(1.-smoothstep(.5,2.,aa));
  s.alb=st==2?t*(.8+.35*vnoise(vec2(vUv.x*14.,vUv.y*3.)))*(1.-.42*ring):t*(st==4?mix(1.,1.5,ring):.85+.3*vnoise(vec2(vUv.x*30.,vUv.y*1.5)));s.rough=st==2?.86:.46;s.ao*=mix(.6,1.,smoothstep(0.,.4,vWood.y));return;}
 if(st==5||st==6){tableSurface(s,st==5?${MAT.stucco}:${MAT.polished},vUv,vP,t*2.);s.alb=min(s.alb,vec3(.5));return;}
 if(st==7){tableSurface(s,${MAT.ground},vP.xz,vP,t*1.6);return;}
 tableSurface(s,${MAT.bark},vUv,vP,t);
 // Lichen on the weather side, moss in the damp at the foot
 float m=smoothstep(.52,.72,fbm2(vec2(vUv.x*2.1+float(vSty.y),vUv.y*.8)));s.alb=mix(s.alb,st==10?s.alb*1.25:vec3(.20,.20,.165),m*(st==9?.45:.32));
 s.alb=mix(s.alb,vec3(.05,.065,.028),.5*smoothstep(.55,.8,fbm2(vP.xz*2.+vP.y*1.3))*exp(-max(vWood.y,0.)*.6)*step(.04,vWood.w));
 s.ao*=mix(.62,1.,smoothstep(0.,.5,vWood.y))*AMB;
}`

// ---------------------------------------------------------------------------------------------------------------------
// Chunks: small meshes whose vertices only know their card or segment number
function cardChunk(n,grid,grow=0,step=1){
 const pos=[],uv=[],idx=[];for(let i=0;i<n;i++){const k=pos.length/3;for(let b=0;b<=grid;b++)for(let a=0;a<=grid;a++){pos.push(a/grid*2-1,b/grid*2-1,grow);uv.push(floor(i*step),0)}for(let b=0;b<grid;b++)for(let a=0;a<grid;a++){const q=k+b*(grid+1)+a;(a+b)&1?idx.push(q,q+1,q+grid+1,q+1,q+grid+2,q+grid+1):idx.push(q,q+1,q+grid+2,q,q+grid+2,q+grid+1)}}
 return geometry(pos,uv,idx)
}
function frondChunk(n,rows,grow=0){const pos=[],uv=[],idx=[];for(let i=0;i<n;i++){const k=pos.length/3;for(let b=0;b<=rows;b++)for(const x of [-1,0,1]){pos.push(x,b/rows,grow);uv.push(i,0)}for(let b=0;b<rows;b++)for(const a of [0,1]){const q=k+b*3+a;idx.push(q,q+1,q+4,q,q+4,q+3)}}return geometry(pos,uv,idx)}
function woodChunk(n,sides){const pos=[],uv=[],idx=[];for(let i=0;i<n;i++){const k=pos.length/3;for(const z of [0,1])for(let a=0;a<=sides;a++){pos.push(cos(a/sides*TAU),sin(a/sides*TAU),z);uv.push(i,a/sides)}for(let a=0;a<sides;a++)idx.push(k+a,k+a+1,k+sides+2+a,k+a,k+sides+2+a,k+sides+1+a)}return geometry(pos,uv,idx)}
// n clusters of four twigs with nine leaves each. A leaf is a kite folded along its midrib and bent down at the tip; the outline is cut by the shader.
function sprayChunk(n){
 const pos=[],nor=[],uv=[],L=[],B=[],idx=[],V=(p,d,i,l,b)=>{pos.push(...p);nor.push(...unit(...d));uv.push(i,0);L.push(...l);B.push(...b);return pos.length/3-1},at=(p,...m)=>[0,1,2].map(k=>p[k]+m.reduce((s,[d,l])=>s+d[k]*l,0)),X=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
 for(let i=0;i<n;i++){
  const r=rng(401+i*7),a0=r()*TAU,leaf=(p,d,up,l,w)=>{
   d=unit(...d);const s=unit(...X(d,up)),u=X(s,d),q=r(),m=at(p,[d,l*.45],[u,l*.05]),z=at(p,[d,l*.97],[u,-l*.13]),e=[at(m,[s,-w*.68],[u,w*.16]),at(m,[s,w*.68],[u,w*.16])]
   const k=[V(p,at(u,[d,-.15]),i,[0,0,0,q],p),V(e[0],at(u,[s,.42]),i,[-1,.45,0,q],p),V(m,u,i,[0,.45,0,q],p),V(e[1],at(u,[s,-.42]),i,[1,.45,0,q],p),V(z,at(u,[d,.35]),i,[0,1,0,q],p)];idx.push(k[0],k[2],k[1],k[2],k[4],k[1],k[0],k[3],k[2],k[3],k[4],k[2])}
  for(let t=0;t<4;t++){
   const a=a0+t*TAU/4+r.range(-.35,.35),z=r.range(-.12,.34),d=unit(cos(a),sin(a),z),len=r.range(.55,.72),b=r.range(-.5,.5),o=[r.range(-.12,.12),r.range(-.12,.12),r.range(-.1,.1)],on=f=>at(o,[d,len*f],[[-sin(a),cos(a),-.25],b*len*f*f*.5]),dir=f=>unit(...at(on(min(1,f+.02)),[on(f-.02),-1]))
   for(let j=0;j<9;j++){const f=j===8?1:.14+j*.105,s=j===8?0:j&1?1:-1,D=dir(f),side=unit(-D[1],D[0],r.range(-.25,.3)),up=unit(r.range(-.42,.42),r.range(-.42,.42),1);leaf(on(f),at(D,[side,s*r.range(.85,1.35)],[[0,0,1],r.range(-.3,.12)]),up,r.range(.27,.37)*(j===8?1.05:1),r.range(.13,.17))}
   const c=[-sin(a),cos(a),0],w=.011,k=[V(at(o,[c,-w]),[0,0,1],i,[0,0,1,.3],o),V(at(o,[c,w]),[0,0,1],i,[0,0,1,.5],o),V(at(on(.5),[c,-w*.8]),[0,0,1],i,[0,.5,1,.4],on(.5)),V(at(on(.5),[c,w*.8]),[0,0,1],i,[0,.5,1,.6],on(.5)),V(on(1),[0,0,1],i,[0,1,1,.5],on(1))];idx.push(k[0],k[1],k[3],k[0],k[3],k[2],k[2],k[3],k[4])
  }
 }
 const g=geometry(pos,uv,idx);g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('aL',new T.Float32BufferAttribute(L,4));g.setAttribute('aB',new T.Float32BufferAttribute(B,3));return g
}
const geometry=(pos,uv,idx)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);return g}
class Layer{
 constructor(engine,geo,proxy,mat,cap,size,opts={}){
  this.cap=cap;this.size=size;this.n=0;this.tris=geo.index.count/3;const m=this.mesh=new T.InstancedMesh(geo,undefined,cap);m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.count=0
  this.at=[0,1,2].map(i=>{const a=new T.InstancedBufferAttribute(new Float32Array(cap*4),4).setUsage(T.DynamicDrawUsage);geo.setAttribute('aI'+i,a);proxy?.setAttribute('aI'+i,a);return a})
  m.boundingSphere=new T.Sphere(new T.Vector3(),1e4);m.frustumCulled=false;m.name='plants';engine.add(m,mat,{proxy,...opts})
 }
 // Adds the items from..n of a list that starts at `first` and holds `of`; q = the plant, g = its size now
 put(q,g,first,of,n,least=q.m.least,from=0){
  const M=this.mesh.instanceMatrix.array,A=this.at[0].array,B=this.at[1].array,C=this.at[2].array,P=q.m;for(let i=from;i<n;i+=this.size){
   if(this.n>=this.cap)return;const k=this.n*16,j=this.n++*4,c=q.c*g,s=q.s*g
   M[k]=c;M[k+1]=q.gx*c-q.gz*s;M[k+2]=-s;M[k+3]=0;M[k+4]=q.lx*g;M[k+5]=g*q.up;M[k+6]=q.lz*g;M[k+7]=0;M[k+8]=s;M[k+9]=q.gx*s+q.gz*c;M[k+10]=c;M[k+11]=0;M[k+12]=q.x;M[k+13]=q.y;M[k+14]=q.z;M[k+15]=1
   A[j]=first+i;A[j+1]=first;A[j+2]=of;A[j+3]=min(1,least/of);B[j]=q.t[0];B[j+1]=q.t[1];B[j+2]=q.t[2];B[j+3]=q.seed;C[j]=P.mid;C[j+1]=P.R;C[j+2]=q.loose?-P.reach:P.reach;C[j+3]=P.flex
  }
 }
 flush(){const m=this.mesh;m.count=this.n;m.visible=this.n>0;const up=(a,w)=>{a.clearUpdateRanges();a.addUpdateRange(0,this.n*w);a.needsUpdate=true};if(this.n){up(m.instanceMatrix,16);for(const a of this.at)up(a,4)}}
}

// ---------------------------------------------------------------------------------------------------------------------
// Where plants may stand: one-metre maps of the distance to the nearest wall and to the nearest carriageway
class Clear{
 constructor(R){this.R=R;const n=this.n=R*2+1;this.wall=new Float32Array(n*n).fill(99);this.road=new Float32Array(n*n).fill(99)}
 fill(map,ring){const {R,n}=this,m=ring.length;let lo=1e9,hi=-1e9;for(const p of ring){lo=min(lo,p[1]);hi=max(hi,p[1])}
  for(let j=max(0,Math.ceil(lo+R));j<=min(n-1,floor(hi+R));j++){const y=j-R,c=[];for(let i=0;i<m;i++){const a=ring[i],b=ring[(i+1)%m];if((a[1]>y)!==(b[1]>y))c.push(a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]))}c.sort((a,b)=>a-b);for(let i=0;i+1<c.length;i+=2)for(let x=max(0,Math.ceil(c[i]+R));x<=min(n-1,floor(c[i+1]+R));x++)map[j*n+x]=0}
  for(let i=0;i<m;i++)this.line(map,ring[i],ring[(i+1)%m],.6)}
 line(map,a,b,w){const {R,n}=this,dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy||1;for(let j=max(0,Math.ceil(min(a[1],b[1])-w+R));j<=min(n-1,floor(max(a[1],b[1])+w+R));j++)for(let i=max(0,Math.ceil(min(a[0],b[0])-w+R));i<=min(n-1,floor(max(a[0],b[0])+w+R));i++){const x=i-R-a[0],y=j-R-a[1],t=sat((x*dx+y*dy)/L);if(hypot(x-dx*t,y-dy*t)<=w)map[j*n+i]=0}}
 grow(map){const n=this.n,q=1.414;for(let j=1;j<n;j++)for(let i=1;i<n-1;i++){const k=j*n+i;map[k]=min(map[k],map[k-1]+1,map[k-n]+1,map[k-n-1]+q,map[k-n+1]+q)}for(let j=n-2;j>=0;j--)for(let i=n-2;i>0;i--){const k=j*n+i;map[k]=min(map[k],map[k+1]+1,map[k+n]+1,map[k+n+1]+q,map[k+n-1]+q)}}
 at(map,x,y){const {R,n}=this,i=Math.round(x+R),j=Math.round(y+R);return i<0||j<0||i>=n||j>=n?99:map[j*n+i]}
}
const pairs=f=>{const o=[];for(let i=0;i<f.length;i+=2)o.push([f[i],f[i+1]]);return o}
function survey(city,extra=[]){
 const C=new Clear(300),near=(x,y,m=60)=>abs(x)<300+m&&abs(y)<300+m
 for(const id in blocks.blocks){const r=blocks.blocks[id][4];if(near(r[0][0],r[0][1]))C.fill(C.wall,r)}
 for(const k in RING)C.fill(C.wall,RING[k]);for(const b of city.buildings)if(near(b.x,b.y))C.fill(C.wall,pairs(b.ring))
 for(const s of city.course.stands)C.fill(C.wall,pairs(s));C.fill(C.wall,pairs(city.course.track[0]));for(const r of extra)C.fill(C.wall,r)
 for(const r of city.roads){if(r.level>0||r.cls>4)continue;const p=pairs(r.pts);for(let i=1;i<p.length;i++)if(near(p[i][0],p[i][1]))C.line(C.road,p[i-1],p[i],r.cls===4?r.w/2+.4:r.w/2+.6)}
 for(const [l,w] of [[TRACK,2.2],[KERB_COURSE,.6]])for(let i=1;i<l.length;i++)if(near(l[i][0],l[i][1]))C.line(C.road,l[i-1],l[i],w)
 {const west=l=>l.filter(p=>p[0]<100);C.fill(C.road,[...west(KERB_COURSE),...west(TRACK).reverse()])} // the measured carriageway between the tram track and the racecourse
 C.grow(C.wall);C.grow(C.road);return C
}

export async function build(ctx){
 const {engine,height,detail=1,asked={plants:[]}}=ctx,opts={}
 // What other parts know about the place: top(x,y,year) roofs of the town, turf(x,y,p) and level(x,y,p) of the lot, keepOut rings
 for(const k of ['top','turf','level','keepOut'])opts[k]=ctx.opts?.[k]||ctx[k]
 // ---- models
 const models=[],kind={};let seed=101
 for(const k in KINDS){kind[k]=[];for(let v=0;v<KINDS[k][0];v++){const M=new Model(seed+=37);M.name=k;KINDS[k][1](M,v);M.finish();kind[k].push(models.push(M)-1)}}
 const items=models.reduce((s,m)=>s+m.cards.length+m.fronds.length+m.wood.length+m.near.reduce((n,b)=>n+b.l.length,0),0),rows=Math.ceil(items*4/1024),data=new Float32Array(rows*4096);let at=0
 const store=(...v)=>{data.set(v,at*16);at++}
 for(const m of models){
  m.c0=at;for(const c of m.cards)store(...c.p,c.h,...c.n,c.roll,...c.c,c.ao,c.cell+(c.up?64:0),c.bend,0,0)
  m.f0=at;for(const c of m.fronds)store(...c.p,c.h,...c.n,0,...c.c,c.ao,c.cell,c.bend,c.up,c.wide)
  m.w0=at;for(const w of m.wood)store(w.a[0],w.a[1],w.a[2],w.a[3],w.b[0],w.b[1],w.b[2],w.b[3],...w.ta,w.va%32+(w.style*4+w.ref)*64,...w.tb,(w.va%32)+(w.vb-w.va))
  for(const b of m.near){b.at=at;b.n=b.l.length;for(const i of b.l){const c=m.cards[i];store(...c.p,c.h,...c.n,c.roll,...c.c,c.ao,c.cell,c.bend,m.c0+i,0)}}
  m.nc=m.cards.length;m.nf=m.fronds.length;m.nw=m.wood.length;m.stem=m.nw?max(m.wood[0].a[3],m.wood[0].b[3]):0;m.thick=min(m.nw,Math.ceil(m.wood.filter(w=>max(w.a[3],w.b[3])>max(.03,m.stem*.16)).length/8)*8) // stem and main limbs, drawn rounder than the twigs
 }
 const plantTex=new T.DataTexture(data,1024,rows,T.RGBAFormat,T.FloatType);plantTex.needsUpdate=true
 // ---- plants: natural growth, mapped trees, and what the other parts asked for
 const plants=[],R=rng(77)
 const add=(name,x,y,o={})=>{
  const set=kind[name]||kind.shrub,r=rng((x*131+y*977+plants.length*7)|0),m=models[set[o.v===undefined?r.int(0,set.length-1):o.v%set.length]],a=o.rot===undefined?r()*TAU:o.rot*PI/180,b=r.range(.9,1.12),h=r.range(-.05,.05)
  const lean=o.lean??(o.rot===undefined&&m.R>1.5?.05:0),z=o.z??height(x,y)-.05,size=o.s??1,q={m,x,y:z,z:-y,size,c:cos(a),s:sin(a),lx:r.range(-lean,lean),lz:r.range(-lean,lean),seed:r(),t:m.tint.map((v,i)=>v*b*(1+[h,0,-h][i])),y0:o.y0??-1e4,y1:o.y1??1e4,tau:o.tau||0,span:o.span||.04,from:o.from??-9,to:o.to??99,far:o.far??(m.R*size<1.2?150:m.R*size<2.2?340:6000),gx:o.gx||0,gz:o.gz||0,up:1,loose:false,name}
  plants.push(q);return q
 }
 wild({...ctx,opts},add,R,detail)
 // The photograph of about 1930 looks over the garden from here: trees that would stand before the lens had gone by then, all but the big
 // one at its left edge. They come back smaller once the garden is behind us.
 const EYE=[29.8,-28],BIG=[16.4,-34.6],woody=a=>!(a.from>1.2)&&a.to>1.2,at31=a=>hypot(a.x-BIG[0],a.y-BIG[1])
 const before31=a=>{const x=EYE[0]-a.x,y=abs(a.y-EYE[1]);return /^(tree|acacia|pine|bamboo|banyan|sapling)$/.test(a.kind)&&!(a.from>1)&&woody(a)&&x>-3&&x<27&&y<x*.75+5&&at31(a)>3}
 const frame31=a=>/^(tree|acacia)$/.test(a.kind)&&woody(a)&&at31(a)<=3 // that big one: its leaves fill the upper left of the picture, drive and pond show beneath them
 for(const a of asked.plants||[]){let k=a.kind,s=a.s??1
  if(k==='areca'&&a.from>1.4&&a.from<1.6&&opts.level){const [x,y,g,deep]=a.x>1.2?[2.2,-43.5,1.45,5.7]:[-4,-42,1,0];add(k,x,y,{z:opts.level(x,y,2.8)-deep,s:g,from:a.from,to:a.to});continue} // measured in the photographs of 1956 to 1958; the first is short in the stem and long in the frond
  if(frame31(a)){add('highcrown',a.x,a.y,{z:a.z,rot:a.rot,from:a.from,to:a.to});continue}if(before31(a)){add(k,a.x,a.y,{z:a.z,s,rot:a.rot,from:a.from,to:1.1,v:a.v});if(a.to>1.6)add(k,a.x,a.y,{z:a.z,s:s*.7,rot:a.rot,from:1.5,to:a.to,v:a.v});continue}if(k==='shrub'&&s<.5){k='planter';s*=2.8}else if(k==='hedge'&&s>1.7){k='screen';s/=2.7}
  const up=k==='hedge'&&a.from>1.1&&a.from<1.2&&a.z-(opts.level||ctx.site.ground)(a.x,a.y,1.3)>1.2?.3:0 // the leaves on the pergolas of 1931 have to stand clear of the green body that carries them
  add(kind[k]?k:'shrub',a.x,a.y,{z:(a.z??height(a.x,a.y))+up,s,rot:a.rot,from:a.from,to:a.to,v:a.v,span:a.span})}
 const blades=lawns(opts,height,detail),blade={m:null,x:0,y:0,z:0,c:1,s:0,lx:0,lz:0,gx:0,gz:0,up:1,t:[1,1,1],seed:0,loose:false}
 // ---- meshes
 const uniforms={...await leafTextures(engine),tPlant:U(plantTex),uEye:U(new T.Vector3()),uReach:U(1),uNear:U(0)},side=T.DoubleSide
 const leaf=o=>engine.material({name:'leaves',tinted:false,side,uniforms,attributes:LEAFV,vertex:LEAFD,varyings:LEAFF,surface:LEAFS,fmain:'amb*=.4;',cut:LEAFCUT,...o}),card=leaf({}),fr=leaf({name:'fronds',defines:{FROND:''}}),wood=engine.material({name:'wood',tinted:false,uniforms,defines:{AMB:'1.5'},attributes:WOODV,vertex:WOODD,varyings:WOODF,surface:WOODS,fmain:'amb*=.6;'})
 const near=new Layer(engine,cardChunk(32,2),cardChunk(14,1,.5,32/14),card,1800,32),far=new Layer(engine,cardChunk(32,1),cardChunk(13,1,.55,32/13),card,9000,32,{probe:true})
 const fronds=new Layer(engine,frondChunk(12,6),frondChunk(12,3,.001),fr,600,12),limb=new Layer(engine,woodChunk(8,11),woodChunk(8,5),wood,900,8),stick=new Layer(engine,woodChunk(8,5),woodChunk(8,3),wood,5000,8)
 const LOOSE_CAP=Math.round(100*detail),spray=detail<.5?null:new Layer(engine,sprayChunk(SPRAY),undefined,engine.material({name:'single leaves',tinted:false,side,uniforms,attributes:SPRAYV,vertex:SPRAYD,varyings:LEAFF,surface:SPRAYS,fmain:'amb*=.4;'}),LOOSE_CAP,SPRAY,{cast:false}),all=[near,far,fronds,limb,stick,...(spray?[spray]:[])]
 // ---- choosing what to draw
 const eye=new T.Vector3(1e9,0,0),dir=new T.Vector3(),last={p:-9,pace:0,x:1e9,y:0,z:0,d:new T.Vector3(),fov:0},stats={}
 const K=.55+.45*detail,BUDGET=detail<.6?270000*(.3+.7*detail):310000+1.1e6*(detail-.6)
 function pick(p,year,cam,reach,full){
  for(const l of all)l.n=0
  uniforms.uNear.value=0;if(spray)leaves(p,year,floor(LOOSE_CAP*max(.2,Math.pow(reach/full,1.5))))
  const cone=Math.atan(Math.tan(cam.fov*PI/360)*hypot(1,cam.aspect))+.2,slack=step(eye.y)+.2,ex=eye.x,ey=eye.y,ez=eye.z
  for(let i=0;i<plants.length;i++){
   const q=plants[i],m=q.m,dx=q.x-ex,dz=q.z-ez,flat=hypot(dx,dz);if(flat>q.far)continue
   let g=size(q,p,year);if(g<=.02)continue
   if(flat>q.far*.8)g*=1-smooth(q.far*.8,q.far,flat)
   const dy=q.y+m.mid*g-ey,D=hypot(flat,dy),Rg=max(m.R,m.top*.5)*g,d=max(1,D-m.R*g-slack)/max(.01,m.reach*g)
   if(D>(Rg>1.4?58:14)+Rg&&dx*dir.x+dy*dir.y+dz*dir.z<cos(min(3,cone+(Rg+3)/D))*D)continue // big plants near by stay: their shadows may reach the picture
   const f=min(1,Math.pow(reach/d,1.35)*1.17)
   if(m.nc)(d<1.05?near:far).put(q,g,m.c0,m.nc,min(m.nc,max(m.least*1.17,m.nc*f)))
   if(m.nf)fronds.put(q,g,m.f0,m.nf,min(m.nf,max(m.least*1.17,m.nf*f)))
   if(m.nw&&(m.stem*g>D*.0016||D<60)){const few=m.nw<=24,n=few?m.nw:min(m.nw,max(8,m.nw*f)),t=D<9+m.stem*g*45?min(m.thick,n):0,l=few?m.nw:7;if(t)limb.put(q,g,m.w0,m.nw,t,l);if(n>t)stick.put(q,g,m.w0,m.nw,n,l,t)} // a palm is one stem: were its thin end left out, the crown would hang in the air
  }
  if(blades&&ey<60)grass(p,reach,cone,ex,ey,ez)
  let t=0;for(const l of all)t+=l.n*l.tris;return t
 }
 // The lawns, square metre by square metre
 function grass(p,reach,cone,ex,ey,ez){
  const {A,tiles,far:F}=blades,set=kind.lawn.map(i=>models[i]),q=blade
  for(const t of tiles){
   if(hypot(t.x-ex,t.z-ez)>F+6)continue
   for(let i=t.a,k=t.a*11;i<t.b;i++,k+=11){
    const dx=A[k]-ex,dy=A[k+1]-ey,dz=A[k+2]-ez,flat=hypot(dx,dz);if(flat>F||p<A[k+6]||p>A[k+7])continue
    const D=hypot(flat,dy);if(D>3&&dx*dir.x+dy*dir.y+dz*dir.z<cos(min(3,cone+1.5/D))*D)continue
    const g=A[k+3],m=q.m=set[i&1],w=A[k+10],d=max(1,D-m.R*g-2.6)/(m.reach*g);q.x=A[k];q.y=A[k+1];q.z=A[k+2];q.gx=A[k+4];q.gz=A[k+5];q.c=A[k+8];q.s=A[k+9];q.seed=w
    for(let j=0;j<3;j++)q.t[j]=m.tint[j]*(.97+.06*w);q.up=max(.02,1-smooth(F*.8,F,flat))
    far.put(q,g*(A[k+6]>0?smooth(A[k+6],A[k+6]+.04,p):1)*(A[k+7]<9?1-smooth(A[k+7]-.04,A[k+7],p):1),m.c0,m.nc,min(m.nc,max(1,m.nc*min(1,Math.pow(reach/d,1.35)*1.17))))
   }
  }
 }
 // Groups of clusters close enough to be drawn leaf by leaf. If they are too many the circle is drawn closer.
 const list=[],close=[]
 function leaves(p,year,cap){
  let R0=7,n=0,c=0;const ex=eye.x,ey=eye.y,ez=eye.z
  for(let i=0;i<plants.length;i++){const q=plants[i],m=q.m;q.loose=false;if(!m.near.length)continue;const dx=ex-q.x,dy=ey-q.y,dz=ez-q.z,W=m.R*q.size+9.6;if(dx*dx+dz*dz<W*W&&dy<m.top*q.size+9.6)close[c++]=q}
  for(let turn=0;turn<4;turn++){
   n=0;const far=R0+2.6
   for(let i=0;i<c;i++){
    const q=close[i],g=size(q,p,year);if(g<=.02)continue;const dx=ex-q.x,dy=ey-q.y,dz=ez-q.z,c=q.c*g,s=q.s*g
    for(const b of q.m.near){const [x,y,z]=b.m,X=c*x+q.lx*g*y+s*z-dx,Y=g*y-dy,Z=-s*x+q.lz*g*y+c*z-dz,D=hypot(X,Y,Z);if(D-b.r*g>far||X*dir.x+Y*dir.y+Z*dir.z<-b.r*g-1.4)continue;const e=list[n]||(list[n]={});e.q=q;e.g=g;e.b=b;n++}
   }
   if(n<=cap)break;R0*=max(.55,Math.cbrt(cap/n)*.97);if(turn===3)n=cap
  }
  uniforms.uNear.value=R0;for(let i=0;i<n;i++){const {q,g,b}=list[i];q.loose=true;spray.put(q,g,b.at,b.n,b.n)}
 }
 // How far the camera may move before the choice is made again: more when it flies high
 const step=y=>2.4+.04*max(0,y-25)
 // When the years rush by, nothing shoots up or is gone from one picture to the next: coming takes at least rush years, going fall. Back in
 // time the same widths count from the other end, as for the houses in city.js.
 let rush=0,fall=.7,back=false,late=0
 const hurry=pace=>{rush=abs(pace)*.8;fall=max(.7,abs(pace)*.35);back=pace<0;late=back?fall-.7:0}
 const size=(q,p,year)=>{
  let g=q.size;const a=year-q.y0,r=q.tau?1.2:0,b=max(r,rush),e=back?b-r:0;if(a+e<0)return 0;if(q.tau)g*=mix(.14,1,1-Math.exp(-max(0,a)/q.tau));if(b)g*=sat((a+e)/b);if(year>q.y1-late)g*=1-sat((year-q.y1+late)/fall)
  if(q.from>0)g*=smooth(q.from,q.from+q.span,p);if(q.to<9)g*=1-smooth(q.to-.04,q.to,p);return g
 }
 // The ways of the film camera, as far as they run low enough to meet a tree
 const ways=filmWays().map(({p,pts})=>{const low=pts.filter(q=>q[2]<45).map(([x,y,z])=>[x,z,-y]),X=low.map(q=>q[0]),Z=low.map(q=>q[2]);return low.length&&{at:p.map(k=>[k,yearAt(k)]),pts:low,x0:min(...X)-.8,x1:max(...X)+.8,z0:min(...Z)-.8,z1:max(...Z)+.8}}).filter(Boolean)
 const touches=q=>{ // does a leaf of this plant come within .7 m of the film camera?
  const m=q.m,R=m.R*q.size;for(const w of ways){if(q.x<w.x0-R||q.x>w.x1+R||q.z<w.z0-R||q.z>w.z1+R)continue;const g=max(...w.at.map(([k,y])=>size(q,k,y)));if(g<.05)continue
   for(const c of w.pts){const x=c[0]-q.x,y=c[1]-q.y,z=c[2]-q.z;if(hypot(x,z)>m.R*g+.8||y>m.top*g+.8||y<-1)continue
    for(const l of [m.cards,m.fronds])for(const c of l)if(hypot(g*(q.c*c.p[0]+q.lx*c.p[1]+q.s*c.p[2])-x,g*c.p[1]-y,g*(-q.s*c.p[0]+q.lz*c.p[1]+q.c*c.p[2])-z)<.7+c.h*g*.6)return true}}
  return false}
 {let n=0;for(const q of plants)if(!touches(q))plants[n++]=q;plants.length=n}
 // The stretches of time in which something planted by the other parts comes up or goes: there the choice is made anew in every picture
 const busy=[];for(const q of plants){if(q.from>0)busy.push([q.from,q.from+q.span]);if(q.to<9)busy.push([q.to-.04,q.to])}busy.sort((a,b)=>a[0]-b[0]);{let n=0;for(const b of busy)if(n&&b[0]<=busy[n-1][1]+.004)busy[n-1][1]=max(busy[n-1][1],b[1]);else busy[n++]=b;busy.length=n}
 const astir=(p,q)=>busy.some(([a,b])=>max(p,q)>a&&min(p,q)<b)
 // Trunk positions the other parts may want: the big street trees
 const anchors={banyan:[-41,-132.5,height(-41,-132.5)],junctionTree:[50,-71.8,height(50,-71.8)]}
 const part={name:'vegetation',tris:0,anchors,plants,stats,kinds:Object.keys(KINDS),update(s){
  const c=s.camera||engine.camera,p=s.p,e=c.getWorldPosition(eye);c.getWorldDirection(dir);uniforms.uEye.value.copy(e)
  const turn=dir.dot(last.d),moved=hypot(e.x-last.x,e.y-last.y,e.z-last.z);if(moved<step(e.y)&&turn>.9925&&abs(p-last.p)<(astir(p,last.p)?.0004:.004)&&abs((s.pace||0)-last.pace)<.1&&abs(c.fov/last.fov-1)<.03)return
  const pace=s.pace||0;hurry(pace);Object.assign(last,{p,pace,x:e.x,y:e.y,z:e.z,fov:c.fov});last.d.copy(dir);const year=yearAt(p);const full=K*min(2.6,max(1,.42/Math.tan(c.fov*PI/360)));let k=full,t=pick(p,year,c,k,full);for(let i=0;i<4&&t>BUDGET;i++){k*=max(.45,Math.pow(BUDGET/t,1.25)*.97);t=pick(p,year,c,k,full)} // a long lens brings the trees nearer: they keep more of their leaves
  uniforms.uReach.value=k;for(const l of all)l.flush();part.tris=stats.tris=t;stats.chunks=all.map(l=>l.n)
 }}
 return part
}

// Grass blades on the lot's lawns. opts.turf(x,y,p) says how rough the grass is, opts.level(x,y,p) how high it lies; both come from
// the ground of the lot, whose plan changes at the phases of site.js. One patch per square metre: place, size, tilt, phases, turn, chance.
function lawns({turf,level},height,detail){
 if(!turf||!level)return null
 const TURN=[[-9,-9],...CHANGE,[99,99]],AT=[.5,1.3,2,3,5],step=1/sqrt(.35+.65*detail),run=[],k=.45*step,r=rng(5)
 for(let y=-55;y<46;y+=step)for(let x=-67.5;x<79;x+=step){
  if(!within(LOT,x,y)&&!within(OLDLOT,x,y))continue;let open=null // the lot of today, and the strip that was garden until 1952
  for(let i=0;i<5;i++){
   const t=within(lotAt(AT[i]),x,y)?turf(x,y,AT[i]):0,z=t>.3?level(x,y,AT[i]):0;if(open&&t>.3&&abs(open.z-z)<.02&&open.t===t){open.to=TURN[i+1][0];continue}
   open=t>.3&&(t>.9||abs(z-height(x,y))>.03)?{t,z,i,from:i===2?1.95:TURN[i][1],to:TURN[i+1][0]}:null;if(open)run.push(Object.assign(open,{x,y,tile:floor((x+80)/8)*100+floor((y+60)/8)})) // rough grass on the natural slope is planted as tufts
  }
 }
 run.sort((a,b)=>a.tile-b.tile);const A=new Float32Array(run.length*11),tiles=[];let n=0,T=null
 for(const {x,y,z,t,i,from,to,tile} of run){
  const f=(a,b)=>level(x+a,y+b,AT[i]),gx=(f(k,0)-f(-k,0))/(2*k),gy=(f(0,k)-f(0,-k))/(2*k),a=r()*TAU;if(max(abs(gx),abs(gy))>.8)continue
  if(T?.tile!==tile)tiles.push(T={tile,a:n,b:n,x:floor((x+80)/8)*8-76,z:56-floor((y+60)/8)*8})
  A.set([x,z+.004,-y,step*(t<1?1.05:1),gx,-gy,from,to,cos(a),sin(a),r()],n++*11);T.b=n
 }
 return {A,tiles,n,far:34}
}

// Hillside, street and mapped trees with the years in which they stood. The wood behind the hospital was thin pine and
// scrub in the 1920s with an old grove round the garden house; most was felled in the war and planted again after 1946.
function wild(ctx,sow,R,detail){
 const {city}=ctx,C=survey(city,ctx.opts?.keepOut),M=city.mask,wood=(x,y,k)=>{const i=floor((x-M.x0)/M.step),j=floor((y-M.y0)/M.step);return i<0||j<0||i>=M.w||j>=M.h?0:M.data[(j*M.w+i)*4+k]/255},lot=(x,y)=>within(LOT,x,y)||within(OLDLOT,x,y)
 const front=(x,y)=>x>-44&&x<52&&y>-70&&y<-30&&!lot(x,y) // street before the garden wall: nothing grows here by itself, and until 1952 the road ran closer to the wall of that time
 // Ground laid bare for building or by the landslide of June 1925 (same outlines as the land's own colours), and the houses of each
 // time when the town hands over opts.top(x,y,year): a plant keeps the longest stretch of years in which its place was free.
 // A last entry narrows an outline: of the spur behind the temple only the front was bare rock, its top is dark with young wood in 1957 and 1960.
 const BARE=[[1900,1926.6,[[-168,92],[-102,98],[-54,34],[-38,48],[-68,112],[-100,146],[-162,138]]],[1925.46,1933,SCAR],[1945,1965.6,PLOTS],[1945,1965.6,[[3,34],[6,42],[23,40],[29,46],[33,40],[29,21],[8,28]]],[1949,1966,[[-39,59],[-33,77],[-25,80],[-18,76],[-16,60],[-24,55]]],[2005.4,1e5,PANELS],[2005.4,1e5,CLEARED],
  [1946,1961,[[-94,98],[-58,104],[-66,152],[-82,152]]],[1946,1964,[[80,-43],[136,-43],[146,24],[106,56],[80,42]],0,(x,y)=>y<-10],[1946,1968,[[-206,106],[-150,104],[-150,140],[-158,180],[-175,202],[-210,186]]],[1953.8,1965,PLASTERED,1],
  [1995.3,1e5,[[80,-31.5],...SPRAYED.slice(1,4),[111,-22],[112,-15],[108,-11],[102,-8.6],[87,-10.5]]],[1995.3,1e5,[[100.6,-10.8],[104,-9.6],[101.8,-5.6],[100.5,-1.4],[99.6,2],[98.6,4.2],[95.2,3.6],[96.2,1],[96.9,-2],[97.6,-4.6],[99,-7.4]]],[-1e5,1e6,[[84,6],[97,3],[99,8],[98,18],[85,18]]]] // the sprayed slope behind the temple, open to the view from the course in 2008; the stairs up beside it; the clearing with graves above it
 const roof=ctx.opts?.top,YEARS=[1922.1,1924,1927,1929.8,1931.5,1938,1946,1950,1954,1958,1962,1967,1973,1980,1988,1996,2004,2012,2022]
 const add=(k,x,y,o)=>{
  let a=o.y0??-1e4,b=o.y1??1e4;for(const [u,v,ring,back,only] of BARE)if(a<v&&b>u&&within(ring,x,y)){
   if(back){if(a<u)add(k,x,y,{...o,y0:a,y1:u});if(b<=v)return;a=v+(x*7.3+y*3.1-floor(x*7.3+y*3.1))*7;continue} // the wood comes back
   if(a>=u||b>v&&a<1900){const q=R();if(!only||only(x,y))a=v+q*7}else if(!only||only(x,y))b=u}
  if(roof){
   const d=/^(grass|brush|fern|shrub)$/.test(k)?0:1.7,blocked=Y=>roof(x,y,Y)>-90||d&&(roof(x-d,y+d*.6,Y)>-90||roof(x+d,y-d*.6,Y)>-90);let best=0,from=0,to=0,u=null
   const L=YEARS.filter(Y=>Y>a&&Y<b);for(let i=0;i<=L.length;i++){if(i<L.length&&!blocked(L[i])){if(u===null)u=i;continue}if(u!==null){const w=L[i-1]-L[u]+1;if(w>best){best=w;from=u;to=i}u=null}}
   if(!best)return;if(from>0)a=L[from];if(to<L.length)b=L[to]-.4
  }
  if(b-a<1)return;sow(k,x,y,{...o,y0:a,y1:b})
 }
 const taken=[],free=(x,y,d)=>{for(const t of taken)if(hypot(t[0]-x,t[1]-y)<max(d,t[2]))return false;return true}
 // Trees fixed by photographs: kind, x, y, size, from year, to year, growth in years
 const one=(k,x,y,s,y0,y1,tau,o={})=>{add(k,x,y,{s,y0,y1,tau,...o});taken.push([x,y,o.gap??4.5])}
 one('banyan',50,-71.8,1.0,1960,1e4,15,{v:2,gap:9});one('banyan',38,-87,.98,1961,1e4,15,{v:1,gap:7})
 one('bauhinia',68.4,-72,1.06,1996,1e4,9,{v:0});one('sapling',71.8,-74.6,.9,2016,1e4,5,{v:0,gap:2});one('sapling',60,-74.4,1,2012,1e4,6,{v:1,gap:2})
 one('palm',139.5,-49.5,1.85,1965,1e4,14,{v:1,lean:.02});one('palm',131,-46.5,1.15,1978,1e4,14,{v:0,lean:.02});one('norfolk',153.4,-20.7,2.05,1938,1e4,30,{v:1,lean:0})
 one('banyan',-36.6,-131.4,1.36,1958,1e4,16,{v:0,gap:9,rot:110});one('banyan',-31.5,-126,1.05,1961,1e4,15,{v:1,gap:7})
 one('banyan',-12,-62,1.25,-1e4,1929,0,{v:2,gap:8})
 one('tree',-55,-82,1.08,1930,1968,0,{v:0}) // seen from the racecourse in 1958, over the corner of Shan Kwong Road
 one('tree',6,-48.7,.44,1953.4,1966,5,{v:2,gap:2}) // at the foot of the street wall in the photograph of 1957
 // Behind the temple the wood stands close up to the stairs beside the sprayed slope; weeds root in the drain along its path
 for(const [x,y,k,v] of [[113.6,-18.6,1,0],[112.4,-13.6,.8,2],[108.9,-8.6,.9,1],[104.8,-5.2,.85,3],[103.4,-.6,1,0],[117,-16.4,1.05,3],[84.6,-9.4,.62,2]])one('tree',x,y,k,1968,1e4,12,{v,gap:2.6})
 {const r=rng(44);for(let x=86;x<109;x+=.7+r()*1.5)sow(r()<.55?'fern':r()<.6?'grass':'shrub',x,-23.32+3.8*smooth(97,109,x)+r()*.16,{z:16.92,s:.3+r()*.4,y0:1998.5+r()*5})}
 // The plastered face behind the wards did not stay bare: by 1960 low bushes covered it as far as the middle of the South Wing, and they went on to
 // the right until the wood closed over it (photographs of 1958 and 1960)
 {const r=rng(58),when=x=>{let i=1;while(i<MOSS.length-1&&x>MOSS[i][1])i++;const a=MOSS[i-1],b=MOSS[i];return mix(a[0],b[0],sat((x-a[1])/(b[1]-a[1])))},face=[[43.4,4.5],...PLASTERED.slice(0,-1),[84,5]]
  for(let i=0;i<1150;i++){const x=42.8+r()*41,y=4.5+r()*17.4,q=r(),y0=max(when(x)-.4,1955.5)+r()*2.2,s=r();if(within(face,x,y))sow(q<.62?'brush':q<.88?'shrub':'fern',x,y,{s:.55+.6*s,y0,y1:1972+q*9,tau:2.4,far:420})}}
 // Beds, weeds and grass on the strip below the panels behind the tower, and tufts of dry grass on the panels themselves
 {const r=rng(81);for(let i=0;i<420;i++){const x=2.4+r()*31.4,y=14.8+r()*16.4,q=r(),s=r();if(y>30.9-.4*x-8*smooth(14,19,x)&&within(CLEARED,x,y))sow(q<.45?'grass':q<.8?'fern':'shrub',x,y,{s:q<.8?.5+.5*s:.3+.3*s,y0:2007.6+r()*3,tau:2,far:300})}
  for(let i=0;i<260;i++){const x=2+r()*36,y=24+r()*28;if(within(PANELS,x,y)&&y<52-.25*x)sow('grass',x,y,{s:.6+r()*.6,y0:2007+r()*4,tau:2,far:260})}}
 // Single trees of the survey, thinned where the same crown was mapped several times
 const t=[];for(let i=0;i<city.trees.length;i+=3){const x=city.trees[i],y=city.trees[i+1];if(hypot(x-20,y-10)<285)t.push([x,y,city.trees[i+2]])}
 for(const [x,y,h] of t.sort((a,b)=>b[2]-a[2])){
  if(lot(x,y)||C.at(C.wall,x,y)<1.6||C.at(C.road,x,y)<.5||!free(x,y,h>9?6.5:4.4))continue
  const u=R(),course=y<-60,from=front(x,y)?1953.4:-1e4,k=h>10&&course?'banyan':h<4.6&&u<.4?'bauhinia':h<3.4?'sapling':u<.12?'palm':u<.3?'acacia':'tree',H={banyan:12,tree:10,acacia:9,bauhinia:6.2,palm:10,sapling:3.5}[k],old=h>11&&u<.6
  one(k,x,y,sat(h/H/1.5)*1.5*R.range(.92,1.06),max(from,course?1959.5+R()*(old?6:28):old?1925+R()*15:1946+R()*34),1e4,old?22:14,{gap:h>9?5.5:3.6})
 }
 // Woods on a jittered grid. The first generation is what the photographs of about 1920, 1924 and 1931 show: a dense belt from the house
 // along the racecourse road, closed wood below Stubbs Road, rough grass with a few pines between. The second closed over the whole slope
 // by the late 1950s (photograph from the racecourse), and where houses and yards lie today it went when they came.
 const W50=[[-360,150],[-230,100],[-120,150],[-90,70],[-66,48],[-30,40],[-24,30],[-11,35.5],[2.5,31.5],[29,17.5],[79,17.5],[130,40],[260,90],[330,170],[250,300],[60,330],[-80,330],[-200,300],[-330,260]]
 const step=5.3/sqrt(.55+.45*detail),far=268,wave=(x,y)=>11*sin(x*.047)+7*sin(x*.13+1)+5*sin(x*.31+y*.08),grove=(x,y)=>smooth(38,52,x)*(1-smooth(250,300,x))*smooth(-47,-42,y)*(1-smooth(14,46,y+wave(x,y))),upper=(x,y)=>smooth(112,150,y-x*.1+wave(x,y))*(1-smooth(60,140,x+wave(y,x)))
 // The belt began on the hospital's own ground, right beside the old house. Left to the lot's own planting if that asks for trees there.
 const LEVEL=ctx.opts?.level||ctx.site?.ground,beside=(x,y)=>x>44&&x<77.5&&y>-45.4&&y<14,own=(ctx.asked?.plants||[]).filter(a=>/^(tree|banyan|acacia|pine)$/.test(a.kind)&&beside(a.x,a.y)&&!(a.from>.5)).length>5
 const belt=(x,y,u,v,w,q)=>{if(own||!LEVEL||!beside(x,y)||u>.9||!free(x,y,3.9))return;const south=y<-11;add(w<.64?'tree':w<.8?'acacia':w<.94?'pine':'bamboo',x,y,{z:LEVEL(x,y,.5)-.05,s:.85+.35*v,y1:south?1952.2+q*.4:x>54?1953.4+q*.4:1984+q*2})}
 // A house that came after the photograph within seven metres
 const built=(x,y)=>{let t=1e4;if(roof)for(const [a,b] of [[-7,0],[7,0],[0,-7],[0,7]])if(roof(x+a,y+b,1957)<-90)for(let i=8;i<YEARS.length&&YEARS[i]<t;i++)if(roof(x+a,y+b,YEARS[i])>-90)t=YEARS[i-1]+1;return t}
 // The spur behind the temple: empty on the map, full of trees in the photograph of 2008
 const terrace=(x,y)=>smooth(80,84,x)*(1-smooth(126,132,x))*smooth(-32,-27,y)*(1-smooth(20,30,y))
 let row=0;for(let gy=-250;gy<far+10;gy+=step*.866,row++)for(let gx=-far;gx<far+40;gx+=step){
  const x=gx+(row&1)*step/2+R.range(-.33,.33)*step,y=gy+R.range(-.33,.33)*step,u=R(),v=R(),w=R(),q=R(),d=hypot(x-20,y-10);if(d>far)continue;if(lot(x,y)){belt(x,y,u,v,w,q);continue}if(C.at(C.road,x,y)<1.4||front(x,y))continue
  const open=C.at(C.wall,x,y)>=2.8,F=open?wood(x,y,0):0,G=open?wood(x,y,1):0,edge=1-smooth(far-30,far,d)*.5,old=grove(x,y),top=upper(x,y),slope=within(W50,x+7*sin(y*.11),y+6*sin(x*.09)),garden=C.at(C.wall,x,y)>2.2?terrace(x,y):0,low=lot(x,y-3.4)||lot(x-3.4,y)?0:max(matted(x,y),garden);if(F<.12&&G<.2&&old<.3&&top<.3&&!slope&&low<.5)continue
  if(!free(x,y,3.9))continue
  // First generation: dense grove NW of the house, scattered pine and scrub trees elsewhere
  const hill=y>25||x<-45?.3:.16,first=max(old*.93,top*.8,hill*(F+G*.55),slope&&y>55?.13:0),stay=v<.24&&F>.4
  if(u<first){const k=old>.5?w<.62?'tree':w<.74?'acacia':w<.86?'pine':w<.92?'bamboo':'banyan':top>.5?w<.58?'tree':w<.8?'acacia':'pine':w<.6?'pine':w<.86?'tree':'acacia',s=(old>.5?R.range(.85,1.2):top>.5?R.range(.95,1.35):R.range(.5,.85))*(k==='banyan'?.72:1),on=stay&&k!=='pine';add(k,x,y,{s,y1:on?1e4:1942+q*3.4});if(on)continue}
  // The slope beside the temple had closed over by 1993, and a screen of trees stands before the flats on Tung Shan Terrace (photographs of 1993 and 2008)
  const screen=x>-30&&x<88&&y>156&&y<182&&F<.4,lasts=u*.98<max(F*.97+G*(y>4&&x>58?.85:.2),low*.92,screen?.85:0)*edge
  if(!lasts&&!(slope&&u<.94))continue
  const late=lasts&&F<.3&&v>.4,k=w<.52?'tree':w<.8?'acacia':w<.84?'bamboo':w<.865?'banyan':w<.92?'pine':'tree',tall=lasts&&F>.3&&y>40?1.12+.42*q+.12*smooth(80,200,y):.82+.36*q+.18*smooth(80,200,y)
  add(k,x,y,{s:tall*(k==='banyan'?.68:1)*(garden>.5?.80:low>.5?.96:screen?1.3:lasts&&F<.4&&!slope?.7:1+.34*smooth(112,146,y)*(x>-75&&x<135&&y<222)),y0:screen?1972+q*5:garden>.5&&x>84?1947+q*6:y<-60?1960+q*12:late&&!slope?1952+q*22:1943.6+q*4.4,y1:k==='pine'?1979+q*5:lasts?1e4:open?min(1968+q*14,built(x,y)):1960.5+q*1.5,tau:late&&!slope?12:garden>.5&&x>84?10:lasts&&y>40?13:6.5})
 }
 // Scrub on the open hillside of the old days, in clumps, until the woods took its place (photographs of 1924 and 1931)
 const s1=6.4/sqrt(.4+.6*detail);row=0;for(let gy=18;gy<235;gy+=s1*.866,row++)for(let gx=-190;gx<190;gx+=s1){
  const x=gx+(row&1)*s1/2+R.range(-.45,.45)*s1,y=gy+R.range(-.45,.45)*s1,u=R(),w=R(),q=R(),clump=.5+.5*sin(x*.071+2.1*sin(y*.043))*sin(y*.083+1.7*sin(x*.037));if(u>.16+.62*clump||lot(x,y)||C.at(C.road,x,y)<1.2||grove(x,y)>.5||upper(x,y)>.6)continue
  add(w<.75?'brush':'shrub',x,y,{s:(w<.75?1:1.25)*R.range(.75,1.2+.75*clump),y1:1944+q*11,far:460})
 }
 // Undergrowth between the trees, only drawn near the camera
 const s2=3.1/sqrt(.4+.6*detail);row=0;for(let gy=-120;gy<175;gy+=s2*.866,row++)for(let gx=-150;gx<215;gx+=s2){
  const x=gx+(row&1)*s2/2+R.range(-.36,.36)*s2,y=gy+R.range(-.36,.36)*s2,u=R(),v=R(),w=R(),F=wood(x,y,0),G=wood(x,y,1);if(lot(x,y)||front(x,y)||F+G<.35||u>.35+.65*(F+G)||C.at(C.wall,x,y)<1.5||C.at(C.road,x,y)<.8)continue
  if(y<-50){if(C.at(C.road,x,y)<4.8||hypot(x+18.5,y+100.5)<8)continue;if(v<.7)add('grass',x,y,{v:w<.5?0:2,s:R.range(.6,1.1),far:70});if(F>.5&&w>.7)add(w<.8?'fern':'shrub',x,y,{s:R.range(.7,1.1),y0:1966+v*10,tau:4,far:90});continue} // kept short beside the racecourse, and clear of the place where the photographer of 1957 stood
  // Rough grass and scrub first, a closed shrub layer once the wood had grown
  if(v<.62)add(w<.72?'grass':'brush',x,y,{v:w<.72?1:undefined,s:w<.72?R.range(.7,1.3):R.range(.5,.85),y1:F>.4?1948+v*20:1e4,far:85})
  if(F>.4||w>.45)add(w<.24?'fern':w<.36?'shrub':'brush',x,y,{s:w<.24?R.range(1,1.7):R.range(.75,1.35),y0:F>.4?1946+v*12:1944+v*8,tau:5,far:95})
 }
}
