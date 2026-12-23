// The streets round the hospital: every surveyed building that is not its own, as it stands today and as its plot looked before.
// Footprints and roof levels are the Lands Department survey (src/blocks.json). Floors, windows and colours of the nearest houses were
// measured in street panoramas of 2009 and 2026 and in the photographs of 1924, 1931, about 1958, 1993 and 2008.
// Each building is a set with its own dates. All sets share a few meshes, and their index lists hold only what stands at the moment.
import blocks from '../blocks.json'
import {T,U,sat,mix,smooth,min,max,hypot,rng,PI} from '../engine/util.js'
import {MAT} from '../engine/surface.js'
import {ST,GL,facadeMaterial,glassMaterial} from '../engine/facade.js'
import {Kit,tone} from '../engine/kit.js'
import {inside,span,garden,OLD,RING,TERR22,WHEN} from '../campus/site.js'
const {floor,round,abs,sin,cos,atan2}=Math
const B=blocks.blocks,ring=id=>B[id][4],topOf=id=>B[id][2]-8.1
// ---- years on the page's time axis (the same knots as history.js)
const KNOT=[[0,1922],[1,1927],[1.26,1928],[1.39,1931],[1.5,1931],[2,1932],[2.45,1950],[2.52,1952],[2.62,1953],[3,1956],[3.32,1979],[3.45,1986],[3.94,1991],[4,1993],[5,2000],[5.1,2003],[5.24,2005],[5.64,2006],[5.94,2007],[6.92,2007],[7,2008],[8,2022]]
const at=y=>{if(y<1922)return -1;for(let i=1;i<KNOT.length;i++){const [a,u]=KNOT[i-1],[b,v]=KNOT[i];if(y<=v)return v>u?a+(b-a)*(y-u)/(v-u):a}return 8+(y-2022)/14}
// Years of work as a stretch of the axis; never so short that nobody sees it.
const during=([a,b])=>{const q=at(b),p=a<1922&&b<1922?-2:min(at(a),q-.035);return [p,q]}

// ---- shaders: one line of a small texture per building says how far it is up, how far it is down again, and which coat of paint it wears
const LIFE='in vec4 aPiece;in float aSet;uniform highp sampler2D tWork;\n'
const GROW=`void displace(inout vec3 p,inout vec3 n){
 vec4 w=texelFetch(tWork,ivec2(int(aSet+.5),0),0);float g=w.x<1.?w.x:1.-w.y;
 if(g<=0.){p=vec3(0.,-3000.,0.);return;}if(g>=1.)return;
 float k=floor(aPiece.w*.5),b=aPiece.w-k*2.,t=clamp((g*1.14-b)/.14,0.,1.);if(t>=1.)return;if(t<=0.){p=aPiece.xyz;return;}
 vec3 q=p-aPiece.xyz;float e=1.-pow(1.-t,3.);
 if(k<.5||w.y>0.)p=aPiece.xyz+vec3(q.x,q.y*e,q.z);else if(k<1.5)p=aPiece.xyz+q*smoothstep(0.,.2,t)+vec3(0.,(1.-e)*6.,0.);else p=aPiece.xyz+q*e;
}`
// Walls drawn by the façade shader rise storey by storey inside their nets and are taken down from the top. aPiece: foot, roof.
const RISE=`void displace(inout vec3 p,inout vec3 n){
 vec4 w=texelFetch(tWork,ivec2(int(aSet+.5),0),0);float g=w.x<1.?w.x:1.-w.y,y=p.y,r=mix(aPiece.x,aPiece.y,min(1.,g*1.04));vNet=-1.;
 if(g<=0.){p=vec3(0.,-3000.,0.);return;}if(g>=1.)return;
 p.y=y>aPiece.y-.02?y-aPiece.y+r:min(y,r);vUv.y+=p.y-y;vNet=r-p.y;
}`
const WALL=`in float vNet;
void surface(inout Surf s){
 if(s.ng.y<.5&&vUv.y<0.)tableSurface(s,${MAT.concrete},vUv,vP,vec3(.27,.25,.215));else facadeSurface(s);
 if(vNet>=0.&&abs(s.ng.y)<.5){float k=1.-smoothstep(9.,14.,vNet);vec2 q=vUv;float pole=max(step(abs(fract(q.x*.55)-.5),.045),step(abs(fract(q.y*.62)-.5),.05))*(1.-smoothstep(.12,.5,pxOf(q.x)));
  vec3 c=mix(mix(vec3(.40,.32,.20),vec3(.10,.22,.14),vA2.w)*(.75+.5*vnoise(q*.6)),vec3(.44,.34,.18),pole*.8);s.alb=mix(s.alb,c,k*.92);s.emit*=1.-k;s.rough=mix(s.rough,.9,k);s.f0=mix(s.f0,.03,k);s.metal*=1.-k;}
}
`
const SIGN=`uniform sampler2D tSign;void surface(inout Surf s){vec4 t=texture(tSign,vUv,uBias);if(t.a<.5)discard;t.rgb/=t.a;vec3 c=t.rgb*vTint.rgb*vTint.rgb;float g=float(vM)/255.;s.alb=clamp(c,vec3(.01),vec3(.9));s.rough=.46;s.f0=.045;s.emit=c*g*(.06+uScene.y)*2.6*uEmit;}`

// ---- distant walls: a footprint, a storey height and one of the façade styles
class Walls{
 constructor(){this.pos=[];this.nor=[];this.uv=[];this.tint=[];this.piece=[];this.a=[];this.b=[];this.idx=[];this.n=this.i=0}
 v(x,y,z,nx,ny,nz,u,w,t,id,A,D,foot,roof){this.pos.push(x,z,-y);this.nor.push(nx*127,nz*127,-ny*127,0);this.uv.push(u,w);this.tint.push(t[0],t[1],t[2],id);this.a.push(...A);this.b.push(...D);this.piece.push(foot,roof,0,0);this.n++}
 tri(...q){this.idx.push(...q);this.i+=q.length}
 // foot is where the wall leaves the hillside, base the level the storeys are counted from
 block(r,foot,base,top,fh,style,colour,{shop=0,open=.75,ac=1,seed=.5,roof='#8b877d',only}={}){
  const t=tone(colour),id=ST[style],n=r.length;let u=0;seed=Math.round(seed*65535)/65535
  for(let i=0;i<n;i++){const [ax,ay]=r[i],[bx,by]=r[(i+1)%n],L=hypot(bx-ax,by-ay);if(L<.05||only&&!only.includes(i))continue;const nx=(by-ay)/L,ny=-(bx-ax)/L,A=[L,top-base,fh,seed],D=[L>3?(shop.length?shop[i]||0:shop):0,open,0,ac],s=this.n
   this.v(ax,ay,foot,nx,ny,0,u,foot-base,t,id,A,D,foot,top);this.v(bx,by,foot,nx,ny,0,u+L,foot-base,t,id,A,D,foot,top);this.v(bx,by,top,nx,ny,0,u+L,top-base,t,id,A,D,foot,top);this.v(ax,ay,top,nx,ny,0,u,top-base,t,id,A,D,foot,top);this.tri(s,s+1,s+2,s,s+2,s+3);u=0}
  if(!roof)return;const c=tone(roof),s=this.n;for(const [x,y] of r)this.v(x,y,top-.3,0,0,1,x,y,c,id,[8,8,3,seed],[0,0,0,ac],foot,top-.3)
  for(const q of T.ShapeUtils.triangulateShape(r.map(p=>new T.Vector2(...p)),[])){const [a,b,d]=q,k=(r[b][0]-r[a][0])*(r[d][1]-r[a][1])-(r[b][1]-r[a][1])*(r[d][0]-r[a][0]);this.tri(s+a,s+(k>0?b:d),s+(k>0?d:b))}
 }
 geometry(){
  const g=new T.BufferGeometry(),put=(k,A,a,s,n)=>g.setAttribute(k,new T.BufferAttribute(new A(a),s,!!n))
  put('position',Float32Array,this.pos,3);put('normal',Int8Array,this.nor.map(round),4,1);put('uv',Float32Array,this.uv,2);put('aTint',Uint8Array,this.tint,4,1);put('aPiece',Float32Array,this.piece,4);put('aA',Float32Array,this.a,4);put('aA2',Float32Array,this.b,4)
  g.setIndex(new T.BufferAttribute(new Uint32Array(this.idx),1));g.computeBoundingSphere();return g
 }
}
// ---- one part of the neighbourhood: a kit for whatever is modelled, plain walls for the rest
class Quarter{
 constructor(town,name,seed){this.town=town;this.name=name;this.k=new Kit({name,seed,detail:town.detail,style:'grow'});this.w=new Walls();this.sets=[]}
 // up, down: stretches of the axis in which it is raised and removed. paint: two later coats, swap: their colours by the first one.
 add({up,down,z0=0,z1=20,swap,paint},fn){
  const {k,w,town}=this,L=[...k.all,w],a=L.map(b=>[b.n,b.i]),s=this.now={q:this,id:town.sets.length,up,down,paint,swap,live:false};town.sets.push(s);this.sets.push(s)
  k.auto=(x,y,z)=>sat((z-z0)/(z1-z0||1))*.84+.02;fn(k,w);s.parts=L.map((b,j)=>[a[j][0],b.n,a[j][1],b.i]);return s
 }
 // Light that falls out of a shop or a stairwell, burning while its house stands.
 lamp(k,x,y,z,colour,power=.5,radius=6){const s=this.now;this.town.lamps.push({at:k.at(x,y,z),colour,power,radius,from:s.up[1],to:s.down?s.down[0]:9})}
 finish(engine,work,group){
  const {k,w}=this,uniforms={tWork:work},L=[...k.all,w],paints=this.sets.some(s=>s.swap),name='neighbours '+this.name
  const solid=()=>this.solid||(this.solid=engine.material(paints?{name,uniforms,attributes:LIFE+'in vec4 aNew,aNext;out vec3 vCoat;',vertex:GROW,vmain:'{float z=texelFetch(tWork,ivec2(int(aSet+.5),0),0).z;vCoat=mix(mix(aTint.rgb,aNew.rgb,clamp(z,0.,1.)),aNext.rgb,clamp(z-1.,0.,1.));}',varyings:'in vec3 vCoat;',surface:'void surface(inout Surf s){tableSurface(s,vM,vUv,vP,vCoat*vCoat);}'}:{name,uniforms,attributes:LIFE,vertex:GROW}))
  const kinds=[[solid,{probe:true}],[solid,{cast:false}],[()=>glassMaterial(engine,{assembled:false,uniforms,attributes:'in float aSeed;out float vSeed;\n'+LIFE,vertex:GROW}),{cast:false,probe:true}],
   [()=>engine.material({name:'neighbour signs',uniforms:{tSign:U(engine.signs.tex),...uniforms},attributes:LIFE,vertex:GROW,surface:SIGN}),{cast:false}],
   [()=>{const m=facadeMaterial(engine,{name:name+' walls',roofMat:MAT.gravel,uniforms,attributes:'in vec4 aA,aA2;out vec4 vA,vA2;out float vNet;\n'+LIFE,vertex:RISE});m.main.fragmentShader=m.main.fragmentShader.replace('void surface(inout Surf s){','void facadeSurface(inout Surf s){').replace('+seed*19.),C.w)','+seed*19.),C.w*vA2.w)').replace('void main(){',WALL+'void main(){');return m},{probe:true}]]
  this.meshes=[];L.forEach((b,j)=>{
   if(!b.i)return;const g=b.geometry(),id=new Float32Array(b.n);for(const s of this.sets)id.fill(s.id,s.parts[j][0],s.parts[j][1]);g.setAttribute('aSet',new T.BufferAttribute(id,1))
   if(paints&&j<2){const t=g.attributes.aTint.array,c=[1,2].map(()=>t.slice());for(const s of this.sets)if(s.swap){const [a,e]=s.parts[j],M=s.swap.map(m=>new Map(Object.entries(m).map(([k,v])=>[tone(k).join(),tone(v)])));for(let v=a;v<e;v++){const key=t[v*4]+','+t[v*4+1]+','+t[v*4+2];let last=null;M.forEach((m,i)=>{const q=m.get(key)||last;if(q){c[i].set(q,v*4);last=q}});if(M.length<2&&last)c[1].set(last,v*4)}}g.setAttribute('aNew',new T.BufferAttribute(c[0],4,true));g.setAttribute('aNext',new T.BufferAttribute(c[1],4,true))}
   const all=g.index.array.slice();g.boundingSphere.radius+=6;const m=new T.Mesh(g);m.name=name;m.matrixAutoUpdate=false;engine.add(m,kinds[j][0](),{...kinds[j][1],parent:group});this.meshes.push({m,g,all,j});m.userData.all=all;m.userData.stands=v=>this.town.sets[id[v]].live // for whoever measures the scene
  });this.k.all=null
 }
 // Copy the index ranges of everything that stands into the front of the index list.
 pack(){
  this.dirty=false;let tris=0;for(const e of this.meshes){
   const {m,g,j}=e,own=m.geometry===g,o=g.index.array;let n=0;if(!own)e.all=null // cut into patches (engine/patches.js), which ask for themselves what stands
   for(const s of this.sets)if(s.live){const [,,a,b]=s.parts[j];if(b>a){if(own)o.set(e.all.subarray(a,b),n);n+=b-a}}
   if(own){g.setDrawRange(0,n);g.index.clearUpdateRanges?.();g.index.addUpdateRange?.(0,n);g.index.needsUpdate=true}m.visible=n>0;tris+=n/3}
  this.shown=tris
 }
}
// ---- small tools. Façade frames as in kit.js: x to the right, y into the building, z up. Everything here is drawn inside a kit piece.
const C=(name,hex)=>[MAT[name],tone(hex)],use=(k,c)=>{k.mt=c[0];k.tn=c[1]}
// One flat rectangle: corner x,y,z, first edge (ex,ey) level, second edge (fy,fz). Written straight into the batch, because there are many.
function quad(k,x,y,z,ex,ey,fy,fz,b=k.solid,seed=0,u0=0,v0=0){
 b.grow(4,6);const m=k.m,s=b.n,P=b.pos,Q=b.nor,V=b.uv,K=b.tint,I=b.idx,t=k.tn,a=ey*fz,c=-ex*fz,d=ex*fy,l=hypot(a,c,d)||1,nx=round((m[0]*a+m[2]*c)/l*127),ny=round(d/l*127),nz=round(-(m[1]*a+m[3]*c)/l*127)
 for(let i=0;i<4;i++){
  const e=i===1||i===2?1:0,f=i>1?1:0,X=x+ex*e,Y=y+ey*e+fy*f,Z=z+fz*f,j=s+i,p=j*3,q=j*4
  P[p]=m[4]+m[0]*X+m[2]*Y;P[p+1]=m[6]+Z;P[p+2]=-(m[5]+m[1]*X+m[3]*Y);Q[q]=nx;Q[q+1]=ny;Q[q+2]=nz;K[q]=t[0];K[q+1]=t[1];K[q+2]=t[2];K[q+3]=k.mt
  V[j*2]=(fz?ex?X:ey>0?Y:-Y:X)-u0;V[j*2+1]=(fz?Z:Y)-v0;if(b.seed)b.seed[j]=seed
 }
 let i=b.i;I[i++]=s;I[i++]=s+1;I[i++]=s+2;I[i++]=s;I[i++]=s+2;I[i++]=s+3;b.i=i;b.n=s+4
}
const F=(k,x0,z0,x1,z1,y=0,b)=>{if(x1-x0>.004&&z1-z0>.004)quad(k,x0,y,z0,x1-x0,0,0,z1-z0,b)}
function bx(k,x0,y0,z0,x1,y1,z1,skip='k',b){
 const w=x1-x0,d=y1-y0,h=z1-z0,s=c=>!skip.includes(c);if(s('f'))quad(k,x0,y0,z0,w,0,0,h,b);if(s('k'))quad(k,x1,y1,z0,-w,0,0,h,b);if(s('l'))quad(k,x0,y1,z0,0,-d,0,h,b);if(s('r'))quad(k,x1,y0,z0,0,d,0,h,b);if(s('t'))quad(k,x0,y0,z1,w,0,d,0,b);if(s('b'))quad(k,x0,y1,z0,w,0,-d,0,b)
}
const thin=(k,x0,y0,z0,x1,y1,z1,skip)=>bx(k,x0,y0,z0,x1,y1,z1,skip,k.fineB)
const edges=r=>r.map((a,i)=>{const b=r[(i+1)%r.length],L=hypot(b[0]-a[0],b[1]-a[1]);return {a,b,L,nx:(b[1]-a[1])/L,ny:-(b[0]-a[0])/L}})
// Footprint moved inwards by d, corners kept from running away.
const shrink=(r,d)=>{const n=r.length;return r.map((p,i)=>{const a=r[(i+n-1)%n],b=r[(i+1)%n],u=hypot(p[0]-a[0],p[1]-a[1])||1,v=hypot(b[0]-p[0],b[1]-p[1])||1,x=(p[1]-a[1])/u+(b[1]-p[1])/v,y=-(p[0]-a[0])/u-(b[0]-p[0])/v,l=hypot(x,y)||1,c=max(.45,(x*(p[1]-a[1])/u-y*(p[0]-a[0])/u)/l);return [p[0]-x/l*d/c,p[1]-y/l*d/c]})}
// Box round a footprint along its longest side: centre, direction in degrees, width and depth.
function axis(r){const e=edges(r).reduce((m,q)=>q.L>m.L?q:m),ux=(e.b[0]-e.a[0])/e.L,uy=(e.b[1]-e.a[1])/e.L;let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const [x,y] of r){const p=x*ux+y*uy,q=-x*uy+y*ux;a=min(a,p);b=max(b,p);c=min(c,q);d=max(d,q)}const p=(a+b)/2,q=(c+d)/2;return {x:p*ux-q*uy,y:p*uy+q*ux,ux,uy,deg:atan2(uy,ux)*180/PI,w:b-a,d:d-c}}
const rect=(ax,ay,bx,by,d)=>{const l=hypot(bx-ax,by-ay),x=-(by-ay)/l*d,y=(bx-ax)/l*d;return [[ax,ay],[bx,by],[bx+x,by+y],[ax+x,ay+y]]}

// ---- windows and what hangs round them
const ALU=C('panel','#a9adad'),DARK=C('paint','#34383b'),PALE=C('paint','#d6d4cb'),GREEN=C('paint','#4c5f56'),ACW=C('panel','#cfcdc4'),ACG=C('panel','#a8a499'),GRILL=C('plastic','#3f4344'),RUST=C('iron','#6d6257'),CONC=C('concrete','#9a948a'),PIPE=C('paint','#b9b6ab'),GRAVEL=C('gravel','#8b877d'),SHADE=C('stucco','#6b665d')
const CLEAR=tone('#dbe4e0'),TINTED=tone('#9cc4b4'),SMOKE=tone('#9fb0b4'),OLDGLASS=tone('#dbe6e2')
function pane(k,x0,z0,x1,z1,y,type,tint,lift){const a=k.mt,b=k.tn;k.mt=GL[type];k.tn=tint;quad(k,x0,y,z0,x1-x0,0,0,z1-z0,k.glassB,k.rand(),x0-.4,lift);k.mt=a;k.tn=b}
// Flat bars just before the glass: an outline, n lights and a transom at height tz.
function bars(k,x0,z0,x1,z1,y,n,f,tz){
 const b=k.fineB;F(k,x0,z0,x1,z0+f,y,b);F(k,x0,z1-f,x1,z1,y,b);F(k,x0,z0,x0+f,z1,y,b);F(k,x1-f,z0,x1,z1,y,b);if(k.detail<.4)return
 for(let i=1;i<n;i++){const x=x0+(x1-x0)*i/n;F(k,x-f*.45,z0,x+f*.45,z1,y,b)}if(tz)F(k,x0,tz-f*.45,x1,tz+f*.45,y,b)
}
// The same high up, where nobody comes close: panes before one sheet in the colour of the frame, for less than half the triangles.
function lights(k,x0,z0,x1,z1,y,n,f,tz,type,tint,lift){
 F(k,x0,z0,x1,z1,y);const m=k.mt,t=k.tn,s=k.rand(),w=(x1-x0-f)/n;k.mt=GL[type];k.tn=tint;for(const [a,b] of tz?[[z0+f,tz-f*.45],[tz+f*.45,z1-f]]:[[z0+f,z1-f]])for(let i=0;i<n;i++)quad(k,x0+f+i*w,y-.04,a,w-f,0,0,b-a,k.glassB,s,x0-.4,lift);k.mt=m;k.tn=t
}
// Window with its reveals. o: deep, n lights, lw light width, fc frame colour, fw frame width, glass, tint, tr height of a transom from the top.
// Flats have changed their windows one by one, so frames and lights differ from one to the next (own keeps the first set).
const FRAMES=[ALU,ALU,PALE,PALE,C('panel','#c4c8c8'),DARK,C('paint','#5b5148')]
function win(k,x0,z0,x1,z1,o,lift){
 const d=o.deep??.14,w=x1-x0,h=z1-z0,m=k.mt,t=k.tn,R=k.rand,vary=o.own===undefined&&o.glass===undefined,fc=vary&&R()<.7?FRAMES[floor(R()*FRAMES.length)]:o.fc||ALU;let n=o.n||max(1,round(w/(o.lw||.85))),tr=o.tr||0;if(vary){if(w>1.5&&R()<.4)n+=R()<.5?1:-1;if(h>1.2&&R()<.3)tr=.42}const lo=k.detail<.6;if(k.high||lo){n=min(n,2);tr=0}quad(k,x0,0,z0,0,d,0,h);quad(k,x1,d,z0,0,-d,0,h);quad(k,x0,d,z1,w,0,-d,0);quad(k,x0,0,z0,w,0,d,0)
 if(z0>(lo?7:19)){use(k,fc);if(n>2&&z0>27)tr=0;lights(k,x0,z0,x1,z1,d,n,o.fw||.055,tr?z1-tr:0,o.glass||'clear',o.tint||CLEAR,lift);k.mt=m;k.tn=t;return}
 pane(k,x0,z0,x1,z1,d,o.glass||'clear',o.tint||CLEAR,lift);use(k,fc);bars(k,x0,z0,x1,z1,d-.035,n,o.fw||.055,tr?z1-tr:0);k.mt=m;k.tn=t
}
// Air conditioner: a split unit on angle irons or a box through the wall.
function ac(k,x,z,split){
 const m=k.mt,t=k.tn;if(split){use(k,ACW);bx(k,x-.4,-.46,z,x+.4,-.12,z+.56,'k');use(k,GRILL);F(k,x-.35,z+.06,x+.14,z+.5,-.466,k.fineB);if(!k.high){use(k,RUST);F(k,x-.44,z-.06,x+.44,z,-.5,k.fineB);quad(k,x-.36,-.5,z-.05,0,.5,-.3,-.34,k.fineB)}}
 else{use(k,ACG);bx(k,x-.33,-.38,z,x+.33,0,z+.42,'k');use(k,GRILL);F(k,x-.29,z+.05,x+.12,z+.37,-.386,k.fineB)}k.mt=m;k.tn=t
}
const pipe=(k,x,z0,z1,c=PIPE,r=.05,y=-.03)=>{const m=k.mt,t=k.tn;use(k,c);bx(k,x-r,y-2*r,z0,x+r,y,z1,'ktb');k.mt=m;k.tn=t}
// What can fill a stretch a-b of a storey. S is the style of the house: see house().
const KIND={
 w(k,a,b,z,h,S,o){
  const s=z+(o.sill??S.sill??.85),t=z+(o.head??S.head??2.25),R=k.rand;use(k,S.sp||S.wall);F(k,a,z,b,s);use(k,S.over||S.wall);F(k,a,t,b,z+h);use(k,S.wall);win(k,a,s,b,t,{...S,...o},z)
  if(S.trim){use(k,S.trim);const c=S.tw||.09;const e=s>19?'klr':'k';bx(k,a-c,-.05,s-c,b+c,0,s,e);bx(k,a-c,-.05,t,b+c,0,t+c,e)}else if(S.ledge!==0&&!k.high){use(k,S.sillc||S.wall);bx(k,a-.05,-.07,s-.07,b+.05,0,s,s>19?'klr':'k')}
  const hood=S.hood||0;if(hood&&R()<(S.hoods??1)){use(k,S.hoodc||CONC);bx(k,a-.12,-hood,t+.03,b+.12,0,t+.1,s>30&&hood<.4?'klr':'k')}
  if(S.ac&&!o.noac){const q=b-a;if(R()<S.ac)ac(k,mix(a+.45,b-.45,R()<.5?0:1),s-.68,R()<(S.split??.6));if(q>2.6&&R()<S.ac*.5)ac(k,(a+b)/2,s-.68,R()<(S.split??.6))}
 },
 s(k,a,b,z,h,S,o){KIND.w(k,a,b,z,h,{...S,sp:0,over:0,trim:0,hood:0,ledge:0,ac:o.cool?0:(S.ac||0)*.35},{sill:1.25,head:2.15,n:1,...o});if(o.cool){use(k,S.bay||S.wall);bx(k,a-.35,-.55,z+2.3,b+.1,0,z+2.4,'k');if(k.rand()<.8)ac(k,(a+b)/2-.1,z+2.4,1)}},
 // canted bay on a sloping foot
 c(k,a,b,z,h,S,o){
  const s=z+.62,t=z+2.35,e=.55,i=.34,g=S.tint||CLEAR,ty=S.glass||'clear',f=k.fineB,p=[[a,0],[a+i,-e],[b-i,-e],[b,0]];use(k,S.wall);F(k,a,z,b,z+h);use(k,S.bay||S.wall)
  for(let j=0;j<3;j++){const [x,y]=p[j],[u,v]=p[j+1];quad(k,x,y,s-.2,u-x,v-y,0,.2);quad(k,x,y,t,u-x,v-y,0,.14)}k.face([[a+.1,0,s-.62],[b-.1,0,s-.62],[b-i,-e,s-.2],[a+i,-e,s-.2]]);k.face([[a+.1,0,s-.62],[a+i,-e,s-.2],[a,0,s-.2]]);k.face([[b-.1,0,s-.62],[b,0,s-.2],[b-i,-e,s-.2]]);k.face([[a,0,t+.14],[a+i,-e,t+.14],[b-i,-e,t+.14],[b,0,t+.14]])
  const m=k.mt,c=k.tn;k.mt=GL[ty];k.tn=g;const seed=k.rand();for(let j=0;j<3;j++){const [x,y]=p[j],[u,v]=p[j+1];quad(k,x,y,s,u-x,v-y,0,t-s,k.glassB,seed,a-.4,z)}k.mt=m;k.tn=c;use(k,S.fc||ALU);const W=(x,q)=>F(k,x-q,s,x+q,t,-e-.012,f);W(a+i,.045);W(b-i,.045);if(!k.high){W((a+b)/2,.03);F(k,a+i,s,b-i,s+.06,-e-.012,f);F(k,a+i,t-.06,b-i,t,-e-.012,f)}
 },
 // a box window standing out from the wall
 y(k,a,b,z,h,S,o){
  const s=z+(o.sill??.5),t=z+(o.head??2.3),e=o.out||.5;use(k,S.wall);F(k,a,z,b,z+h);use(k,o.bay||S.bay||S.wall);bx(k,a,-e,s-(o.apron||.16),b,0,s,'k');bx(k,a,-e,t,b,0,t+.14,'k');const g=o.tint||S.tint||CLEAR,m=k.mt,c=k.tn,hi=s>19;if(!hi)pane(k,a,s,b,t,-e+.02,S.glass||'clear',g,z)
  k.mt=GL[S.glass||'clear'];k.tn=g;quad(k,a,0,s,0,-e,0,t-s,k.glassB,k.rand(),-1,z);quad(k,b,-e,s,0,e,0,t-s,k.glassB,k.rand(),-1,z);k.mt=m;k.tn=c;use(k,o.own?FRAMES[floor(k.rand()*FRAMES.length)]:S.fc||ALU);if(hi)lights(k,a,s,b,t,-e+.04,o.n||2,.06,o.tr?t-o.tr:0,S.glass||'clear',g,z);else bars(k,a,s,b,t,-e,o.n||2,.06,o.tr?t-o.tr:0);if(o.apron){for(const x of [a,b-.07])bx(k,x,-e*.55,s,x+.07,-e*.55+.06,t,'tb');if(!hi)for(const x of [a,b])k.frame(x,0,0,x===a?-90:90,()=>F(k,x===a?0:-e,s,x===a?e:0,s+.06,-.012,k.fineB))}else if(S.ac&&k.rand()<S.ac){ac(k,(a+b)/2,s-.72,0)}
 },
 // balcony before the wall, r: the same cut into it
 p(k,a,b,z,h,S,o){const e=o.out||S.out||1.1;use(k,S.wall);F(k,a,z,b,z+.08);F(k,a,z+2.3,b,z+h);win(k,a,z+.08,b,z+2.3,{...S,...o,deep:.1},z);use(k,S.slab||S.wall);bx(k,a,-e,z-.12,b,0,z,'k');parapet(k,a,b,z,e,S,o);if(S.ac&&k.rand()<S.ac)ac(k,b-.55,z+2.32,0)},
 r(k,a,b,z,h,S,o){
  const d=o.d||1.25,w=b-a;use(k,S.inner||S.wall);quad(k,a,0,z,0,d,0,h);quad(k,b,d,z,0,-d,0,h);quad(k,a,d,z+h-.14,w,0,-d,0);use(k,SHADE);quad(k,a,0,z+.01,w,0,d,0);use(k,S.wall);F(k,a,z+h-.32,b,z+h);
  const M=k.m;k.m=[M[0],M[1],M[2],M[3],M[4]+M[2]*d,M[5]+M[3]*d,M[6]];use(k,S.inner||S.wall);F(k,a,z+2.25,b,z+h);win(k,a,z+.05,b,z+2.25,{...S,...o,deep:.06},z);k.m=M;parapet(k,a,b,z,0,S,o)
 },
 // coloured panel over the full height
 b(k,a,b,z,h,S,o){use(k,o.c||S.sp||S.wall);F(k,a,z,b,z+h)},
 // bathroom stack: a small window, pipes beside it
 v(k,a,b,z,h,S,o){KIND.s(k,(a+b)/2-.3,(a+b)/2+.3,z,h,S,o);use(k,S.wall);F(k,a,z,(a+b)/2-.3,z+h);F(k,(a+b)/2+.3,z,b,z+h);use(k,S.pipe||PIPE);bx(k,a+.08,-.13,z,a+.18,-.03,z+h,'ktb');bx(k,b-.2,-.15,z,b-.08,-.03,z+h,'ktb')}
}
function parapet(k,a,b,z,e,S,o){
 const kind=o.guard||S.guard||'solid';if(kind==='solid'){use(k,S.bal||S.wall);bx(k,a,-e,z,b,-e+.1,z+.95,'b');if(e>.2){bx(k,a,-e+.1,z,a+.1,0,z+.95,'bkf');bx(k,b-.1,-e+.1,z,b,0,z+.95,'bkf')}return}
 use(k,S.railc||RUST);thin(k,a,-e,z+.95,b,-e+.05,z+1,'');if(e>.2){thin(k,a,-e,z+.95,a+.05,0,z+1,'k');thin(k,b-.05,-e,z+.95,b,0,z+1,'k')}
 if(kind==='glass'){pane(k,a,z,b,z+.95,-e+.02,'clear',SMOKE,z);return}const n=max(2,round((b-a)/(k.detail<.6?.32:.16)));for(let i=0;i<=n;i++){const x=a+.02+(b-a-.04)*i/n;thin(k,x-.011,-e+.012,z,x+.011,-e+.034,z+.95,'ktb')}
}
// One storey of one side. cols: [from, to, kind, options] from left to right.
function storey(k,L,z,h,cols,S){
 let x=0;k.high=z>(k.detail<.6?14:33);for(const [a,b,t='w',o={}] of cols){use(k,S.wall);F(k,x,z,a,z+h);KIND[t](k,a,b,z,h,S,o);x=b}use(k,S.wall);F(k,x,z,L,z+h);k.high=false
 if(S.line){use(k,S.linec||S.wall);const q=S.line;if(q>0)bx(k,-q*.7,-q,z-.07,L+q*.7,0,z+.07,'klr');else{use(k,DARK);thin(k,0,-.006,z-.02,L,0,z+.035,'klrtb')}}
}
// A believable run of windows for a side nobody has photographed.
function guess(L,S,R){
 if(L<1.4)return [];if(L<2.7)return R()<.75?[[L/2-.32,L/2+.32,'s']]:[]
 const w=S.ww||1.9,n=max(1,floor((L-.4)/(w+(S.gap||1.1)))),d=L/n,o=[];for(let i=0;i<n;i++){const c=(i+.5)*d;if(n>1&&d>2.5&&R()<(S.small??.24))o.push([c-.95,c+.95,'v']);else o.push([c-w/2,c+w/2,S.kind&&R()<.8?S.kind:'w'])}return o
}
// ---- roofs: parapet, stair and lift houses, tanks, pipes
function roofline(k,r,z,h,S){
 use(k,S.cope||S.wall);k.piece({birth:.9},()=>k.sweep([[0,-.06],[S.lip||0,0],[S.lip||0,h],[-.16,h],[-.16,0]],r,z,{closed:true}));use(k,S.roof||GRAVEL);k.piece({birth:.88},()=>k.prism(r,z-.08,z+.03,{sides:false}))
}
function attic(k,r,z,S,o={}){
 const A=axis(r),R=k.rand,fit=(u,v,w,d)=>[[0,0],[w,0],[w,d],[0,d],[w/2,d/2]].every(([a,b])=>{const p=u+a,q=v+b;return inside(r,A.x+A.ux*p-A.uy*q,A.y+A.uy*p+A.ux*q)}),used=[]
 const place=(w,d)=>{for(let i=0;i<26;i++){const u=-A.w/2+.5+R()*(A.w-w-1),v=-A.d/2+.5+R()*(A.d-d-1);if(!fit(u,v,w,d)||used.some(q=>u<q[2]+.4&&u+w>q[0]-.4&&v<q[3]+.4&&v+d>q[1]-.4))continue;used.push([u,v,u+w,v+d]);return [u,v]}return null}
 k.frame(A.x,A.y,z,A.deg,()=>{
  const stair=place(o.w||3.4,o.d||3);if(stair){const [u,v]=stair,w=o.w||3.4,d=o.d||3,h=o.h||2.7;k.piece({birth:.93},()=>{use(k,S.wall);bx(k,u,v,0,u+w,v+d,h,'tb');use(k,S.cope||S.wall);bx(k,u-.2,v-.2,h,u+w+.2,v+d+.2,h+.16,'');use(k,DARK);F(k,u+w*.5,.05,u+w*.5+.8,2,v-.01,k.fineB)})
   if(o.lift!==0&&w>2.6)k.piece({birth:.95},()=>{use(k,S.wall);bx(k,u+.3,v+.3,h+.16,u+w*.7,v+d-.3,h+1.9,'b')})}
  for(let i=0;i<(o.tanks??1);i++){const w=1.6+R()*.9,d=1.4+R()*.5,q=place(w,d);if(q)k.piece({birth:.96},()=>{use(k,CONC);bx(k,q[0],q[1],.5,q[0]+w,q[1]+d,1.9+R()*.5,'');for(const [a,b] of [[0,0],[w-.2,0],[0,d-.2],[w-.2,d-.2]])bx(k,q[0]+a,q[1]+b,0,q[0]+a+.2,q[1]+b+.2,.5,'tb')})}
  if(k.detail>.5){const q=place(1,1);if(q)k.piece({birth:.98},()=>{use(k,RUST);const m=2.5+R()*2.5;thin(k,q[0]+.5,q[1]+.5,0,q[0]+.54,q[1]+.54,m,'b');for(let i=0;i<5;i++)thin(k,q[0]+.52-.5+i*.06,q[1]+.3+i*.1,m-.1-i*.04,q[0]+.52+.5-i*.06,q[1]+.315+i*.1,m-.085-i*.04,'')})
   k.piece({birth:.97},()=>{use(k,PIPE);const v=-A.d*.18;if(fit(-A.w*.3,v,A.w*.6,.1)){thin(k,-A.w*.3,v,.18,A.w*.3,v+.09,.27,'');}})}
 })
}
// ---- shops: boards with trades in both languages, no firm that ever existed
const TRADES=[['藥房','DISPENSARY','#1f6a49','#f3efe2'],['茶餐廳','CAFE','#a02a22','#f6d778'],['麵包西餅','BAKERY','#6d4526','#f4e8cf'],['地產','PROPERTY','#24507f','#f4f4f0'],['洗衣','LAUNDRY','#2e6d86','#f4f4f0'],['花店','FLORIST','#41683d','#f3efe4'],['髮型屋','HAIR SALON','#2e2d30','#e2d8c6'],['士多','STORE','#b03a2d','#fff1cf'],
 ['文具','STATIONERY','#30583c','#f3eedd'],['眼鏡','OPTICIAN','#28334d','#efefed'],['酒窖','WINES','#4a2230','#e6d7b6'],['牙醫','DENTAL CLINIC','#dfe2de','#22566a'],['獸醫','VETERINARY CLINIC','#e4e0d6','#3b6b4c'],['五金','HARDWARE','#8a5a22','#f5ecd6'],['水果','FRUIT','#3e7a3a','#fff2c9'],['餐廳','RESTAURANT','#3b2b26','#e7cf9a']]
const OLDTRADES=[['辦館','COMPRADORE','#2f5a43','#efe3bd'],['理髮','BARBER','#efe9d8','#8d2c25'],['米舖','RICE','#7c2a22','#f0d684'],['洋服','TAILOR','#27405c','#ece6d3'],['茶室','TEA ROOM','#6a3a20','#f1e1b4'],['藥材','HERBALIST','#1f2f2a','#dcb75f'],['洗染','DYEING & CLEANING','#efe9d8','#27506b'],['鞋店','SHOES','#54301f','#eadfc2']]
const BLADES=[['藥房','#c8302a','#ffffff'],['冰室','#2f7a5a','#fff5d8'],['酒樓','#b3271f','#ffdf73'],['當舖','#1f4d3a','#ffffff'],['麻雀','#24457a','#ffe27a'],['旅店','#7b2b56','#ffffff']]
const lettering=signs=>{
 const line=([zh,en,,fg])=>signs.text(zh+'  '+en,{font:'sans',weight:900,size:42,colour:fg,padX:.06,padY:.03})
 return {now:TRADES.map(line),old:OLDTRADES.map(([zh,,,fg])=>signs.text(zh,{font:'serif',weight:900,size:52,colour:fg,gap:.5,padX:.06,padY:.03})),blade:BLADES.map(([zh,,fg])=>signs.text(zh,{font:'sans',weight:900,size:56,colour:fg,vertical:true,gap:.16,padX:.12,padY:.12}))}
}
// Letters centred on a board that is already there.
function letters(k,e,x0,x1,z0,z1,y,glow=.5){const w=x1-x0,h=z1-z0,s=min(w*.92,h*.86*e.aspect);k.sign(e,(x0+x1-s)/2,(z0+z1-s/e.aspect)/2,s,s/e.aspect,{y,glow})}
function shutter(k,x0,x1,z0,z1,y){const n=k.detail<.6?6:11,s=(z1-z0)/n;for(let i=0;i<n;i++){const z=z0+i*s;quad(k,x0,y,z,x1-x0,0,-.035,s*.5);quad(k,x0,y-.035,z+s*.5,x1-x0,0,.035,s*.5)}}
function awning(k,x0,x1,z,c,d=1.4){
 const n=c[1]?max(3,round((x1-x0)/.55)):1,w=(x1-x0)/n;for(let i=0;i<n;i++){use(k,c[i%2]||c[0]);const x=x0+i*w;quad(k,x,-d,z-.5,w,0,d-.04,.5);quad(k,x,-.04,z,w,0,.04-d,-.5);F(k,x,z-.74,x+w,z-.5,-d);quad(k,x+w,-d+.01,z-.74,-w,0,0,.24)}
 use(k,RUST);for(const x of [x0+.05,x1-.07])thin(k,x,-d,z-.52,x+.03,-.02,z-.49,'k')
}
const CLOTH=[[C('cloth','#2f5f9a'),C('cloth','#e6e4dc')],[C('cloth','#2f6b46')],[C('cloth','#8c2f2a'),C('cloth','#e8dfc9')],[C('cloth','#3a74a8')],[C('cloth','#6b6f72')]]
// Row of shops along a side. level(u) gives the pavement, t the underside of the storey above.
// list: [kind, trade, awning] with kinds glass, shut, open, door, wall
function shops(q,k,L,level,foot,t,list,S,{old=false,pier=.42,head=2.85,lamp=true}={}){
 const n=list.length,w=(L-pier)/n,sg=q.town.signs[old?'old':'now'],T0=old?OLDTRADES:TRADES;use(k,S.low||S.wall);F(k,0,foot,pier,t)
 list.forEach(([kind,trade=0,shade=-1],i)=>{
  const a=pier+i*w,b=(i+1)*w,x1=b+pier,z=level((a+b)/2)+.1,h=min(z+head,t-.72),y=kind==='open'?2.2:.3;use(k,S.low||S.wall);F(k,b,foot,x1,t);F(k,a,foot,b,z);F(k,a,h,b,t)
  if(kind==='wall'){F(k,a,z,b,h);return}
  quad(k,a,0,z,0,y,0,h-z);quad(k,b,y,z,0,-y,0,h-z);quad(k,a,y,h,b-a,0,-y,0);use(k,CONC);quad(k,a,0,z,b-a,0,y,0)
  if(kind==='glass'){pane(k,a,z,b,h,y,'lobby',CLEAR,z);use(k,DARK);bars(k,a,z,b,h,y-.05,max(2,round((b-a)/1.15)),.07,h-.62);if(k.detail>.5){use(k,S.kick||DARK);F(k,a,z,a+(b-a)*.6,z+.45,y-.06)}}
  else if(kind==='shut'){use(k,i%2?C('panel','#8f9290'):C('panel','#7f8a88'));shutter(k,a,b,z,h,y)}
  else if(kind==='door'){use(k,DARK);F(k,a,z,b,h,y);use(k,C('steel','#a7a9a6'));for(let x=a+.1;x<b-.05;x+=.16)thin(k,x,y-.05,z,x+.025,y-.02,h,'ktb');thin(k,a,y-.06,z+1.05,b,y-.02,z+1.12,'k')}
  else{ // an old open shop: shelves at the back, goods along the front
   use(k,SHADE);F(k,a,z,b,h,y);const R=k.rand,c=['#8a6a3c','#6b4a2c','#a08a5a','#5d6b52','#94513a'];for(let j=0;j<3;j++){use(k,C('timber','#6b523a'));thin(k,a+.15,y-.5,z+.7+j*.6,b-.15,y-.02,z+.74+j*.6,'k')}
   for(let j=0;j<(k.detail<.6?4:9);j++){use(k,C('cloth',c[floor(R()*5)]));const x=a+.15+R()*(b-a-.9),s=.35+R()*.35,d=j%2?y-.55:.15+R()*.9,l=j%2?z+.74+floor(R()*2)*.6:z;bx(k,x,d,l,x+s,d+.4,l+.25+R()*.35,'kb')}}
  if(kind==='glass'||kind==='shut'||kind==='open'){const T1=T0[trade%T0.length];use(k,C('panel',T1[2]));bx(k,a-.1,-.16,h+.08,b+.1,0,t-.08,'k');letters(k,sg[trade%sg.length],a,b,h+.1,t-.1,-.18,old?.15:.55)}
  if(shade>=0)awning(k,a,b,h+.02,CLOTH[shade%CLOTH.length])
  if(lamp&&kind!=='shut'&&kind!=='door')q.lamp(k,(a+b)/2,-1.2,z+2.4,old?[1,.66,.34]:[1,.84,.62],old?.3:.38)
 })
}
// Sign on a bracket over the pavement, lettered on both sides.
function blade(q,k,x,z,h,i){const e=q.town.signs.blade[i%BLADES.length],w=h*e.aspect;k.piece({birth:.97},()=>{use(k,C('panel',BLADES[i%BLADES.length][1]));bx(k,x-.09,-.35-w,z,x+.09,-.35,z+h,'');use(k,RUST);thin(k,x-.03,-.4,z+h*.8,x+.03,0,z+h*.8+.05,'k');thin(k,x-.03,-.4,z+h*.2,x+.03,0,z+h*.2+.05,'k')
 k.frame(x+.1,-.35-w,z,90,()=>k.sign(e,.03,.03,w-.06,h-.06,{y:0,glow:.8}));k.frame(x-.1,-.35,z,-90,()=>k.sign(e,.03,.03,w-.06,h-.06,{y:0,glow:.8}))})}

// ---- a whole building from its footprint
// S: ring, foot, base (first full storey), fh storey height, n storeys, cols {side: columns}, shop {side: list}, style: façade style of the sides without columns,
// cover: height up to which a neighbour hides each side, from, to: years of building and of pulling down, and the colours used above
function house(q,S){
 const r=S.ring,E=edges(r),top=S.base+S.n*S.fh,h=q.town.height,foot=S.foot??min(...r.map(p=>h(...p)))-.6,up=S.up||during(S.from),down=S.down||S.to&&during(S.to)
 const s=q.add({up,down,z0:foot,z1:top+3,swap:S.swap,paint:S.paint&&S.paint.map(during)},(k,w)=>{
  const far=[];E.forEach((e,i)=>{
   if(!S.cols?.[i]&&S.style)far.push(i);else{const cols=S.cols?.[i]||guess(e.L,S,k.rand),hid=S.cover?S.cover[i]:-99;for(let j=0;j<S.n;j++){const z=S.base+j*S.fh;k.piece({},()=>k.side(...e.a,...e.b,0,L=>storey(k,L,z,S.fh,hid>z+S.fh*.5?[]:cols,S)))}}
   if(S.base-foot>.1)k.piece({},()=>k.side(...e.a,...e.b,0,L=>{const u=x=>h(e.a[0]+(e.b[0]-e.a[0])*x/L+e.nx,e.a[1]+(e.b[1]-e.a[1])*x/L+e.ny);if(S.shop?.[i])shops(q,k,L,u,foot,S.base,S.shop[i],S,S.shopo);else{use(k,S.low||S.wall);F(k,0,foot,L,S.base)}}))
  })
  if(far.length)w.block(r,S.base,S.base,top,S.fh,S.style,S.wall[1],{only:far,roof:0,seed:k.rand(),ac:S.ac??1});if(S.par!==0)roofline(k,r,top,S.par??1.1,S);if(S.attic!==0)attic(k,r,top,S,S.attic);S.more?.(k,E,top,foot,S)
 })
 if(S.works)works(q,{r,foot,base:S.base,fh:S.fh,n:S.n,I:up,S});return s
}
// Concrete frame, bamboo and nets; both are gone when the house is finished.
function works(q,{r,foot,base,fh,n,I,S}){
 const [a,b]=I,d=b-a,late=b>3.3,top=base+n*fh,E=edges(r),slab=shrink(r,.5),out=shrink(r,-.95)
 q.add({up:[a,a+d*.62],down:[b-d*.06,b+d*.06],z0:foot,z1:top},k=>{
  for(let j=0;j<=n;j++){const z=base+j*fh,lo=j?z-fh:foot;k.piece({},()=>{use(k,CONC);k.prism(slab,z-.18,z,{bottom:true})})
   k.piece({},()=>{use(k,CONC);E.forEach(e=>{const m=max(1,round(e.L/(n>15?8:5)));if(e.L<2)return;for(let i=0;i<m;i++){const t=(i+.5)/m,x=e.a[0]+(e.b[0]-e.a[0])*t-e.nx*.8,y=e.a[1]+(e.b[1]-e.a[1])*t-e.ny*.8;k.frame(x,y,0,0,()=>bx(k,-.22,-.22,lo,.22,.22,z-.18,'tb'))}})})}})
 q.add({up:[a+d*.04,a+d*.7],down:[b-d*.02,b+d*.14],z0:foot,z1:top},k=>{
  const O=edges(out),pole=C('bamboo','#a98f5b'),net=late?[C('net','#3e6b50'),C('net','#46755a')]:[C('net','#8b8474'),C('net','#7b7566')]
  const step=top-foot>60?3:top-foot>30?2:1;for(let j=-1;j<n;j+=j<0?1:step){const z=j<0?foot:base+j*fh,z1=j<0?base:min(top,z+step*fh);O.forEach((e,i)=>{if(e.L<.6)return;k.piece({},()=>k.side(...e.a,...e.b,0,L=>{
   use(k,pole);const m=max(1,round(L/(step>2?4.2:step>1?3.4:2.4)));for(let c=0;c<=m;c++)thin(k,L*c/m-.04,-.04,z-.1,L*c/m+.04,.04,z1+.35,'ktb');for(const s of step>1&&j>=0?[.15,.4,.65,.9]:[.3,.8])thin(k,-.4,-.11,z+(z1-z)*s,L+.4,-.03,z+(z1-z)*s+.07,'klr')
   for(let c=0;c<m;c++)if(k.rand()<(late?.85:.16)){use(k,net[c%2]);F(k,L*c/m+.05,z,L*(c+1)/m-.05,z1,.1);if(step<2)quad(k,L*(c+1)/m-.05,.11,z,-L/m+.1,0,0,z1-z)}}))})}})
}
// ---- 1. the island at the foot of Shan Kwong Road
const near=ids=>ids.map(id=>({id,r:ring(id),z:topOf(id)}))
// Height up to which each side of a footprint is hidden by a surveyed neighbour.
function covers(q,id){return edges(ring(id)).map(e=>{let m=1e9;for(const t of [.2,.5,.8]){const x=mix(e.a[0],e.b[0],t)+e.nx*.8,y=mix(e.a[1],e.b[1],t)+e.ny*.8;let c=-99;for(const b of q.town.all)if(b.id!==id&&b.z>c&&inside(b.r,x,y))c=b.z;m=min(m,c)}return m})}
// Row of equal windows: n of width w between a and b.
const row=(a,b,n,w,kind='w',o)=>Array.from({length:n},(_,i)=>{const c=a+(b-a)*(i+.5)/n;return [c-w/2,c+w/2,kind,o||{}]})
const pipes=(k,e,list,z0,z1,c)=>k.side(...e.a,...e.b,0,()=>{for(const x of list)k.piece({birth:.9},()=>pipe(k,x,z0,z1,c))})

// 怡豐大廈, 1972: curved two-storey base under a canopy, ten storeys of flats above with panels between the windows (the photograph of about 1980
// shows them all). The panels were nearly black at first, light grey by 1993; the whole house was white until about 2015.
function cornerHouse(q){
 const r=ring('212830'),h=q.town.height,foot=min(...r.map(p=>h(...p)))-.6
 const U=[r[0],r[1],r[2],[-7.35,-65.5],[-7.1,-64.1],[-7.25,-61.9],[-8.35,-59.7],r[7],r[8],r[9],r[10],r[11],r[12],r[13],r[14]]
 const wall=C('paintwall','#cfccc2'),sp=C('paintwall','#5f5a64'),trim=C('paint','#dedbd1'),show=C('paintwall','#cdcabf'),pp=C('paint','#c0bdb2')
 const LAST={'#cfccc2':'#a0adc0','#5f5a64':'#847b91','#dedbd1':'#e4e6e8','#cdcabf':'#a3b0c2','#c0bdb2':'#97a4b7'},coat={swap:[{'#cdcabf':'#d8a552'},LAST],paint:[[2003.6,2005],[2014.4,2016.4]]},flats={swap:[{'#5f5a64':'#c4c1b6'},LAST],paint:[[1985,1987.4],[2014.4,2016.4]]}
 const S={wall,sp,over:sp,trim,tw:.12,pipe:pp,fc:DARK,ac:.62,split:.72,sill:.8,head:2.12,lw:1,ring:U,fh:2.8,foot:7.6,...flats,cope:wall}
 S.cols={0:[[.15,2.8],[3.35,6.85],[7.35,10.75],[11.2,12.38]],1:[[0,1.04]],2:[],3:[],4:[[.12,1.82]],5:[[.35,2.25]],6:[],7:[],8:[],9:Array.from({length:12},(_,i)=>[1.3+i*3.32,4.22+i*3.32]),10:[],11:[],12:[[.8,1.5,'s'],[3.6,4.3,'s']],13:[],14:[[1.2,1.9,'s'],[3.6,5.4],[7,7.7,'s'],[10.5,14],[14.6,15.3,'s'],[16.2,17,'s'],[18.1,18.8,'s'],[19.6,20.3,'s'],[23.3,23.9,'s']]}
 // the two top storeys draw back at the corner, behind a small terrace
 const A=[-10.5,-68.95],B1=[-11.48,-67.21],C1=[-9.1,-64.5],U2=[U[0],A,B1,C1,...U.slice(4)],cols2={...S.cols,0:S.cols[0].slice(0,3),1:[],2:[[.4,1.9],[2.5,3.5,'s']],3:[]}
 const more=(k,E,z1,foot,{base,cols})=>{for(const i of [0,1,4,5,9,14])k.side(...E[i].a,...E[i].b,0,L=>{const c=cols[i].filter(q=>q[2]!=='s');use(k,trim);for(const [a,b] of c)for(const x of [a-.12,b])if(x>-.05&&x<L-.02)k.piece({birth:.8},()=>bx(k,max(0,x),-.13,base,min(L,x+.12),0,z1,'kb'))});pipes(k,E[6],[.25,.8],base,z1,pp);pipes(k,E[7],[.4,1.2,1.7],base,z1,pp);pipes(k,E[3],[1.3],base,z1,pp);pipes(k,E[14],[2.8,6.3,8.6,14.3,15.8,17.4,19.1,21],base,z1,pp);pipes(k,E[9],[1,20.8],base,z1,pp);pipes(k,E[12],[2.4,2.9],base,z1,pp)}
 const late=[1970.4,1972.7]
 house(q,{...S,base:7.7,n:8,from:late,par:0,attic:0,more,works:1})
 house(q,{...S,ring:U2,cols:cols2,foot:30,base:30.1,n:2,from:[late[0]+.8,late[1]],par:0,attic:0,works:1,more:(k,E,z1,foot,o)=>{more(k,E,z1,foot,o);const t=[A,U[1],U[2],U[3],U[4]];use(k,GRAVEL);k.piece({},()=>k.prism([...t,C1,B1],29.9,30.12,{sides:false}));use(k,wall);k.piece({},()=>k.sweep([[0,29.9],[.12,30],[.12,30.45],[-.1,30.45],[-.1,30.1]],t,0));use(k,RUST);k.piece({},()=>{k.sweep([[.03,31.05],[.03,31.1],[-.02,31.1],[-.02,31.05]],t,0);for(const [x,y] of t)k.frame(x,y,0,0,()=>thin(k,-.02,-.02,30.4,.02,.02,31.08,'tb'))})}})
 // roof: parapet band, a glazed set-back storey with a garden, lift house
 q.add({up:during([late[1]-.7,late[1]+.2]),z0:35.6,z1:42,swap:flats.swap,paint:flats.paint.map(during)},k=>{
  const z=35.7,P=shrink(U2,1.5);use(k,sp);k.piece({},()=>k.prism(U2,z,37.15,{top:false}));use(k,DARK);k.piece({},()=>k.prism(shrink(U2,.35),37.1,37.5,{top:false}));use(k,wall);k.piece({},()=>k.sweep([[-.6,37.3],[.5,37.42],[.5,37.68],[-1.6,37.72]],U2,0,{closed:true}));use(k,GRAVEL);k.piece({},()=>k.prism(shrink(U2,.8),37.5,37.7,{sides:false}))
  edges(P).forEach(e=>k.piece({},()=>k.side(...e.a,...e.b,0,L=>{storey(k,L,37.7,2.7,L>3?row(.2,L-.2,max(1,round(L/3.2)),min(2.9,L-.5)):[],{...S,trim:0,sill:.5,head:2.3,ac:0,ledge:0})})));use(k,wall);k.piece({},()=>k.sweep([[-.4,40.3],[.45,40.4],[.45,40.62],[-2,40.7]],P,0,{closed:true}));use(k,GRAVEL);k.piece({},()=>k.prism(P,40.5,40.66,{sides:false}));attic(k,shrink(U2,4),40.66,S,{h:2.1,lift:0,tanks:2})})
 // base: ground floor, show rooms and the canopy that runs round the corner
 // openings of the show rooms (up) and of the shop below (low) on the nine sides round the corner
 const up=[[[.3,2.6],[2.95,5.3],[5.65,8],[8.4,12.3]],[[.05,1.05]],[[.02,2.1]],[],[[.15,1.86]],[[.05,2.5]],[],[[.5,2]],[]],low=[[[.35,3.3],[3.7,6.7],[7.4,12.3]],[[.05,1.05]],[[.02,2.1]],[[.02,.58]],[[.15,1.86]],[[.05,2.5]],[],[[.4,2.1]],[]],lit=[1,.82,.6]
 const E=edges(r),pav=(e,u,L)=>h(mix(e.a[0],e.b[0],u/L)+e.nx*1.2,mix(e.a[1],e.b[1],u/L)+e.ny*1.2),RS={...S,low:wall}
 q.add({up:during([1970.4,1971.9]),z0:0,z1:9,swap:coat.swap,paint:coat.paint.map(during)},k=>{
  E.forEach((e,i)=>k.piece({},()=>k.side(...e.a,...e.b,0,L=>{
   if(i<9){
    use(k,show);let x=0;for(const [a,c] of up[i]){const b=min(c,L-.02);F(k,x,4.9,a,7.72);F(k,a,4.9,b,5.2);F(k,a,7.5,b,7.72);win(k,a,5.2,b,7.5,{deep:.18,glass:'lobby',fc:DARK,lw:1.7,fw:.06},4.9);x=b}F(k,x,4.9,L,7.72)
    use(k,wall);F(k,0,3.75,L,4.9);let y=0;for(const [a,c] of low[i]){const b=min(c,L-.02),z=max(pav(e,a,L),pav(e,b,L))+.1,s=min(z+1.05,2.9);F(k,y,foot,a,3.75);F(k,a,foot,b,z);use(k,C('stonepanel','#7d7a74'));F(k,a,z,b,s,.05);use(k,wall);win(k,a,s,b,3.75,{deep:.12,glass:'lobby',fc:DARK,lw:1.5,fw:.07},z);y=b;if(b-a>1.4)q.lamp(k,(a+b)/2,-1.3,3.1,lit,.16,5)}F(k,y,foot,L,3.75);if(i===3)q.lamp(k,L/2,-1.2,6.6,lit,.12,5)
   }else if(i===9){
    use(k,show);F(k,0,4.9,16,7.72);use(k,wall);F(k,0,foot,.4,4.9);k.frame(.4,0,0,0,()=>shops(q,k,13.4,u=>pav(e,u+.4,L),foot,4.9,[['glass',9],['door'],['glass',3]],RS));F(k,13.8,foot,16,4.9);for(const [a,b] of [[1.2,4],[4.8,7.6],[8.4,11.2],[12,14.8]]){win(k,a,5.4,b,7.2,{deep:.12,fc:DARK},4.9)}
    k.frame(16,0,0,0,()=>shops(q,k,L-16,u=>pav(e,u+16,L),foot,7.72,[['glass',5,0],['shut',13],['glass',1,2],['door'],['shut',4],['glass',11]],RS,{head:3}))
   }else{use(k,wall);F(k,0,foot,L,7.72)}
  })))
  // the canopy lies close to the curved wall and runs out to a sharp point over the entrance
  k.piece({},()=>{const P=[[-20.2,-74.6],[-5.55,-66.85],[-6.75,-64.7],[-6.55,-63.36],[-6.66,-62.2],[-7.52,-60.07],[-8.92,-58.36],[-10.93,-57.29],[-12,-56.96],[-21.8,-55.85],[-21.8,-56.8],[-12.2,-57.8],[-9.6,-59.2],[-8.3,-60.7],[-7.6,-62.4],[-7.5,-64],[-8.6,-67],[-9.6,-68],[-20.1,-74.1]];use(k,trim);k.prism(P,7.42,7.74);use(k,wall);k.prism(P,7.42,7.5,{sides:false,top:false,bottom:true})})
 })
 // the shops at the corner before today's: a dark board until 2003, then red boards and an orange first floor, as in the views of 2009
 const say=(t,c)=>q.town.ctx.signs.text(t,{font:'sans',weight:900,size:42,colour:c,padX:.06,padY:.03}),board=(k,i,L,c,e,glow)=>{use(k,c);bx(k,-.06,-.14,3.74,L+.06,0,4.74,'klr');if(e&&L>1.6)letters(k,e,i?.05:L*.36,i?L-.05:L-.4,3.86,4.62,-.155,glow)}
 q.add({up:during([1971.7,1972.6]),down:during([2003.4,2004]),z0:3,z1:6},k=>{const e=say('大餐廳  RESTAURANT','#ecd9a4'),s=say('餐廳','#ecd9a4');E.slice(0,9).forEach((f,i)=>k.piece({birth:.4},()=>k.side(...f.a,...f.b,0,L=>board(k,i,L,C('panel','#3a2622'),i===0?e:i===5?s:0,.4))))})
 q.add({up:during([2004,2004.8]),down:during([2017.7,2018.6]),z0:3,z1:8},k=>{const e=say('童裝玩具  CHILDREN & TOYS','#ffffff'),s=say('童裝','#ffffff'),o=C('paintwall','#dea24f'),film=C('plastic','#e8ebe7')
  E.slice(0,9).forEach((f,i)=>k.piece({birth:.4},()=>k.side(...f.a,...f.b,0,L=>{board(k,i,L,C('panel','#bd2029'),i===0?e:i===5?s:0,.5);use(k,o);let x=0;for(const [a,c] of up[i]){const b=min(c,L-.02);F(k,x,4.74,a,7.6,-.025);F(k,a,4.74,b,5.2,-.025);F(k,a,7.46,b,7.6,-.025);use(k,film);F(k,a+.08,5.3,b-.08,6.95,.1);use(k,o);x=b}F(k,x,4.74,L,7.6,-.025)})))})
 // the board with cow spots of the café since about 2019
 q.add({up:during([2018.6,2019.4]),z0:0,z1:6},k=>{
  const s=q.town.ctx.signs,blob=(g,R,x,y,a,n)=>{g.beginPath();for(let j=0;j<=16;j++){const t=j/16*2*PI,q=a*(1+.34*sin(t*2+n)+.2*sin(t*3+n*2.3));g.lineTo(x+q*1.2*cos(t),y+q*sin(t))}g.fill()}
  const rim=s.draw('spots along',760,120,(g,w,h)=>{const R=rng(5);g.fillStyle='#121316';for(let i=0;i<9;i++)blob(g,R,(i+.2+R()*.6)/9*w,h*(.55+R()*.5),13+R()*20,i*1.7)}),wide=s.draw('spots on the pier',300,420,(g,w,h)=>{const R=rng(9);g.fillStyle='#121316';[[90,70,34],[60,170,24],[170,250,30],[70,390,38],[150,372,26],[230,398,22],[235,120,18]].forEach(([x,y,a],i)=>blob(g,R,x,y,a,i*2.1))})
  const neon=s.draw('neon',620,150,(g,w,h)=>{const R=rng(31);g.strokeStyle='#ffb35a';g.lineWidth=10;g.lineCap='round';for(let i=0;i<4;i++){g.beginPath();const x=(i+.1)*w/4,b=i%2?h*.7:h*.26;for(let j=0;j<=14;j++){const t=j/14;g.lineTo(x+t*w/5,b+sin(t*7+i*2)*h*.16*(i%2?-1:1)+sin(t*3)*h*.08)}g.stroke()}}),rings=s.draw('ring lamps',420,150,g=>{g.strokeStyle='#ffe9b8';g.lineWidth=5;for(const [x,y,a] of [[70,60,38],[190,100,40],[330,50,42]]){g.beginPath();g.ellipse(x,y,a,a*.3,-.06,0,7);g.stroke()}})
  const tags=['奶茶 MILK TEA','檸檬茶 LEMON TEA','咖啡 COFFEE','菠蘿包','蛋撻','多士 TOAST'].map(t=>s.text(t,{font:'sans',weight:700,size:26,colour:'#4a3322',back:'#f3e3bd',padX:.4,padY:.42}))
  const roundel=s.draw('cow face',150,150,g=>{g.fillStyle='#f1c878';g.beginPath();g.arc(75,75,72,0,7);g.fill();g.fillStyle='#22170f';blob(g,0,75,62,20,.4);blob(g,0,52,44,8,1);blob(g,0,98,44,8,2);g.fillRect(40,98,70,9);g.fillRect(50,113,50,6)})
  const white=C('paintwall','#e6e6e2'),step=C('paintwall','#c3cad4');let run=0
  E.slice(0,9).forEach((e,i)=>k.piece({birth:.3},()=>k.side(...e.a,...e.b,0,L=>{const f0=pav(e,L/2,L)-.25,o=low[i].map(([a,b])=>[a,min(b,L-.02)]);use(k,white);let x=0;for(const [a,b] of [...o,[L,L]]){F(k,x,f0,a,3.76,-.03);x=b}F(k,0,3.75,L,4.05,-.03);use(k,step);bx(k,0,-.07,4.05,L,0,4.32,'klr');bx(k,0,-.1,4.32,L,0,4.6,'klr');bx(k,0,-.13,4.6,L,0,4.84,'klr');use(k,C('lamp','#c98a3c'));thin(k,0,-.15,4.84,L,-.1,4.87,'k')
   use(k,C('timber','#c9b184'));for(const [a,b] of o){const z=max(pav(e,a,L),pav(e,b,L))+.1,s=min(z+1.05,2.9);F(k,a,z,b,s,.035);for(let j=1;j<(b-a)/.3;j++)F(k,a+j*.3-.02,z,a+j*.3+.02,s,.025,k.fineB)}for(const [a,b] of o)k.sign(rim,a,3.6,b-a,.42,{y:-.045});if(i===3)k.sign(wide,.68,f0+.2,L-.74,2.1,{y:-.045});if(i===3)k.sign(rim,.64,2.9,L-.7,.75,{y:-.045});if(i===6||i===8)k.sign(wide,.1,f0+.3,min(L-.2,1.7),2.3,{y:-.045});for(const [a,b] of o)if(b-a>.9){k.sign(neon,a+.05,2.55,b-a-.1,1.05,{y:.03,glow:1});if(b-a>1.4)k.sign(rings,a+.2,6.35,min(2.4,b-a-.3),undefined,{y:.09,glow:1})}
   for(let u=(1.7-run%1.7)%1.7,j=round((run+u)/1.7);u<L-.8;u+=1.7,j++){const s=tags[j%6],w=min(1,.3*s.aspect);k.sign(s,u,j%2?4.2:4.5,w,w/s.aspect,{y:j%2?-.16:-.17,glow:.9})};run+=L})))
  const e=E[5];k.piece({birth:.6},()=>k.side(...e.a,...e.b,0,()=>k.sign(roundel,.95,2.25,.75,.75,{y:.02,glow:.7})));const f=E[0];k.piece({birth:.6},()=>k.side(...f.a,...f.b,0,()=>{use(k,RUST);thin(k,6.98,-1.1,4.42,7.02,0,4.46,'k');for(const [x,y,t] of [[7.05,-1.05,90],[6.95,-.15,-90]])k.frame(x,y,3.45,t,()=>k.sign(roundel,0,0,.9,.9,{y:0,glow:.8}))}))
 })
}
// 永光苑, 1997: a podium of dark granite with arches, a pink tiled tower of bay windows on top.
function pinkTower(q){
 const r=ring('235670'),E=edges(r),h=q.town.height,foot=min(...r.map(p=>h(...p)))-.6,G=C('stonepanel','#66646a'),LT=C('stonepanel','#8f8a86'),K=C('polished','#26272b'),PINK=C('stonepanel','#b89a8f'),SALT=C('stonepanel','#d9d5cc'),I=during([1994.3,1995.4])
 const wallk=(k,...a)=>{k.wall(...a)}
 q.add({up:I,z0:0,z1:15},k=>{
  const side=(e,ground,mid,up,big)=>k.side(...e.a,...e.b,0,L=>{
   k.piece({},()=>{use(k,G);wallk(k,0,foot,L,4.95,ground.map(([a,b])=>({x:a,z:.35,w:b-a,h:3.75})),{depth:.4});for(const [a,b] of ground){pane(k,a,.35,b,4.1,.38,'lobby',CLEAR,.35);use(k,C('paint','#1f4a38'));bars(k,a,.35,b,4.1,.3,round((b-a)/1.1),.08,3.4);F(k,a,3.45,b,4.1,.28,k.fineB);q.lamp(k,(a+b)/2,-1.3,3,[1,.86,.66],.9)}})
   k.piece({},()=>{use(k,G);wallk(k,0,4.95,L,10.35,mid.map(([a,b,s])=>({x:a,z:6,w:b-a,h:s?2.95:3.5,arch:s?.72:0})),{depth:.4});for(const [a,b,s] of mid){pane(k,a,6,b,s?8.95:9.5,.38,'lobby',SMOKE,6);use(k,DARK);bars(k,a,6,b,s?8.3:8.5,.33,round((b-a)/1.05),.07)}})
   k.piece({},()=>{for(const [a,b,s] of mid){use(k,LT);k.box(a-.2,-.1,5.9,b+.2,.05,6.02,'k');if(s){use(k,K);const c=(a+b)/2;k.face([[c-.32,-.22,8.85],[c+.32,-.22,8.85],[c+.55,-.3,9.85],[c-.55,-.3,9.85]]);k.face([[c-.32,.02,8.85],[c-.32,-.22,8.85],[c-.55,-.3,9.85],[c-.55,.02,9.85]]);k.face([[c+.32,-.22,8.85],[c+.32,.02,8.85],[c+.55,.02,9.85],[c+.55,-.3,9.85]]);k.face([[c-.55,-.3,9.85],[c+.55,-.3,9.85],[c+.55,.02,9.85],[c-.55,.02,9.85]])}}
    const n=max(2,round(L/1.5));for(let i=0;i<n;i++){use(k,i%2?PINK:SALT);k.box(L*i/n,-.42,4.95,L*(i+1)/n,0,5.86,i===0?'kr':i===n-1?'kl':'klr')}use(k,LT);k.box(-.3,-.3,10.2,L+.3,.05,10.5,'k');for(const x of [.02,L-.42])k.box(x,-.06,foot,x+.4,.02,10.2,'k')})
   // screen wall of the roof garden, open arches
   k.piece({},()=>{use(k,G);const o=[...up.map(([a,b])=>({x:a,z:10.95,w:b-a,h:2.45,arch:.6})),...(big?[{x:big[0],z:10.5,w:big[1]-big[0],h:3.15,arch:(big[1]-big[0])/2}]:[])];wallk(k,0,10.5,L,14.15,o,{depth:.45});k.frame(L,.45,0,180,()=>wallk(k,0,10.5,L,14.15,o.map(q=>({...q,x:L-q.x-q.w})),{reveal:false}));use(k,K);for(const [a,b] of up)k.box(a-.1,-.14,10.78,b+.1,.5,10.95,'')
    if(big){use(k,LT);const [a,b]=big,c=(a+b)/2,s=(b-a)/2,z=13.65-s;for(let i=0;i<14;i++){const u=i/14*PI,v=(i+1)/14*PI,p=(t,q)=>[c-cos(t)*q,-.09,z+sin(t)*q];k.face([p(u,s),p(v,s),p(v,s+.32),p(u,s+.32)].reverse())}k.box(a-.32,-.09,9.55,a,.02,z,'k');k.box(b,-.09,9.55,b+.32,.02,z,'k');use(k,PINK);k.box(a,-.05,9.7,b,.1,10.95,'k');use(k,K);k.box(c-.6,-.2,9.5,c+.6,.05,10.9,'k')}})
  })
  side(E[1],[[1,4.2],[5.2,9.3],[10.4,13.4]],[[1,4.2,1],[5.2,9.3,0],[10.4,13.4,1]],[[1,4.2],[10.4,13.4]],[5.1,9.4])
  side(E[0],[[26.8,31.4]],[[6.9,11.6,1],[13.5,18.2,1],[20.2,24.9,1],[26.8,31.4,1]],[[7.4,9],[9.9,11.5],[14,15.6],[16.5,18.1],[20.7,22.3],[23.2,24.8],[27.3,28.9],[29.8,31.4]])
  use(k,G);for(let i=2;i<12;i++)k.piece({},()=>k.side(...E[i].a,...E[i].b,0,L=>{F(k,0,foot,L,14.15);quad(k,L,.4,10.3,-L,0,0,3.85)}));use(k,LT);k.piece({birth:.9},()=>k.sweep([[0,14.1],[.12,14.14],[.2,14.28],[.42,14.4],[.42,14.56],[-.5,14.6],[-.5,14.1]],r,0,{closed:true}))
  k.side(...E[1].a,...E[1].b,0,()=>k.piece({birth:.95},()=>{use(k,LT);k.face([[4,-.3,14.56],[10.5,-.3,14.56],[9.8,-.3,15.05],[7.3,-.3,15.35],[4.7,-.3,15.05]]);k.face([[4,.2,14.56],[4,-.3,14.56],[4.7,-.3,15.05],[4.7,.2,15.05]]);k.face([[4.7,-.3,15.05],[7.3,-.3,15.35],[7.3,.2,15.35],[4.7,.2,15.05]]);k.face([[7.3,-.3,15.35],[9.8,-.3,15.05],[9.8,.2,15.05],[7.3,.2,15.35]]);k.face([[10.5,-.3,14.56],[10.5,.2,14.56],[9.8,.2,15.05],[9.8,-.3,15.05]]);k.face([[10.5,.2,14.56],[4,.2,14.56],[4.7,.2,15.05],[7.3,.2,15.35],[9.8,.2,15.05]])
   use(k,C('panel','#173a2c'));for(const [a,b] of [[1,4.2],[10.4,13.4]])k.box(a,-.46,4.2,b,-.3,4.9,'k');letters(k,q.town.ctx.signs.text('超級市場  SUPERMARKET',{font:'sans',weight:900,size:42,colour:'#efe3c4',padX:.06,padY:.03}),1,4.2,4.22,4.88,-.48,.7);letters(k,q.town.signs.now[15],10.4,13.4,4.22,4.88,-.48,.7)}))
  use(k,C('paver','#8d8779'));k.piece({birth:.7},()=>k.prism(r,10.2,10.36,{sides:false}))
 })
 const T0=ring('254354'),tile=C('mosaic','#b09b93'),TE=edges(T0)
 const S={ring:T0,foot:10.2,base:11,fh:3,n:26,wall:tile,low:tile,bay:C('mosaic','#a18880'),fc:C('panel','#8f8f8a'),glass:'tower',tint:tone('#7fb09d'),own:1,ac:.2,split:.15,sill:.75,head:2.35,hood:.36,hoods:.7,hoodc:C('mosaic','#917a72'),small:.45,ww:1.6,gap:1,from:[1995.4,1997.6],works:1,par:0,attic:0,line:.05,linec:C('mosaic','#9a827a'),pipe:C('paint','#998079')}
  S.cols={0:[[.5,2.4,'y',{out:.22,sill:.75,n:2}],[3.5,4.15,'s'],[4.8,5.5,'s'],[6.7,8.5,'y',{out:.62,sill:.7,n:2}],[9.25,9.85,'s'],[10.35,11,'s',{cool:1}],[11.25,12.05,'w',{noac:1,n:1}]],1:[[.4,2.7,'c']],3:[[.4,2.75,'c'],[3.4,5.9,'c']],5:[[.4,2.6,'c']],6:[[.8,2.2],[2.9,3.6,'s']],8:[[.6,1.9],[2.6,3.4,'s']],10:[[.5,1.8],[2.5,3.1,'s'],[3.8,5.1]],12:[[.6,1.9],[2.4,3,'s']],13:[[.7,1.9]],16:[[.7,1.9],[2.3,2.8,'s']]}
 S.more=(k,E)=>{const z=89,ST={...S,ac:0,hood:0,line:0,sill:.6,head:2.9,tint:TINTED};E.forEach(e=>k.piece({birth:.9},()=>k.side(...e.a,...e.b,0,L=>storey(k,L,z,3.3,L>2.6?[[.6,L-.6]]:[],ST))));use(k,tile);k.piece({birth:.93},()=>k.sweep([[0,92.2],[.15,92.3],[.2,92.5],[.5,92.62],[.5,92.8],[.68,92.9],[.68,93.1],[-.6,93.15]],T0,0,{closed:true}));use(k,GRAVEL);k.piece({birth:.93},()=>k.prism(T0,92.9,93.1,{sides:false}))
  k.frame(-41.7,-77.6,0,61.9,()=>k.piece({birth:.96},()=>{use(k,C('mosaic','#c7a195'));bx(k,.4,.4,93.1,8.6,6.4,96.3,'b');k.sign(q.town.ctx.signs.text('永光苑',{font:'serif',weight:900,size:80,colour:'#8d2f2b',gap:.3}),2.2,94.1,4.4,undefined,{y:.38,glow:.5})}));for(const [i,l] of [[0,[2.7,3.1,6,6.35,8.8]],[3,[3.1]],[8,[2.2]],[10,[2.2,3.4]],[12,[2.1]]])pipes(k,E[i],l,11,89,S.pipe)}
 house(q,S)
}
// ---- 2. the row along Wong Nai Chung Road south of the corner
const diag=(k,x0,z0,x1,z1,t,y)=>{k.face([[x0,y,z0-t],[x1,y,z1-t],[x1,y,z1+t],[x0,y,z0+t]]);k.face([[x0,y,z0+t],[x1,y,z1+t],[x1,0,z1+t],[x0,0,z0+t]]);k.face([[x0,0,z0-t],[x1,0,z1-t],[x1,y,z1-t],[x0,y,z0-t]])}
const greens=(q,k,x0,x1,y,z,list,s,n,from)=>{for(let i=0;i<n;i++){const p=k.at(mix(x0,x1,(i+.2+k.rand()*.6)/n),y,z);q.town.ctx.plant?.(list[i%list.length],p[0],p[1],p[2],{s:s*(.75+k.rand()*.5),rot:k.rand()*360,from,to:9})}}
function southRow(q){
 // 1956: the narrow white house. Its blank flank, bare since the houses beside it went in 1979, was a stained flat wall with the marks of old rooms;
 // the bracing in relief was set against it in about 1981 (photographs of 1980 and 1993)
 {const c=C('stucco','#cfcabb'),rib=C('stucco','#c3bdae'),raw=C('stucco','#8f8078'),marks=[C('stucco','#9a696c'),C('stucco','#b5c4bd'),C('stucco','#a89a8c')]
  q.add({up:during([1980.6,1981.7]),z0:4,z1:21},k=>{const e=edges(ring('212829'))[0],top=4.4+5*3.1;k.side(...e.a,...e.b,0,L=>{const n=8,w=(L-.3)/n;use(k,rib)
   for(let j=0;j<=5;j++)k.piece({},()=>bx(k,0,-.1,4.4+j*3.1-.16,L,0,4.4+j*3.1+.16,'klr'));for(let i=0;i<=n;i++)for(let j=0;j<5;j++)k.piece({},()=>bx(k,i*w,-.1,4.4+j*3.1,i*w+.3,0,min(top,4.4+(j+1)*3.1),'ktb'));for(let j=0;j<5;j++)k.piece({},()=>{for(let i=0;i<n;i++){const z=4.4+j*3.1+.3,a=(i+j)&1;diag(k,i*w+.3,a?z+2.5:z,(i+1)*w,a?z:z+2.5,.15,-.09)}})})})
  house(q,{ring:ring('212829'),base:4.4,fh:3.1,n:5,from:[1954.2,1956.4],swap:[{'#8f8078':'#cfcabb','#9a696c':'#cbc6b7','#b5c4bd':'#d2cdbf','#a89a8c':'#cec9ba'}],paint:[[1980.8,1981.8]],wall:c,low:C('stucco','#b9b3a4'),sill:.55,head:2.4,fc:DARK,ac:.35,split:.5,ww:1.2,small:.6,par:.9,works:1,hood:.3,hoods:.8,shop:{1:[['glass',7]]},cols:{0:[],1:[[.4,1.9,'r',{guard:'bars',d:.7,n:2}],[3.6,5.6]],2:[[1,1.7,'s'],[3.4,4.6],[7.4,8.1,'s'],[10,11.2],[14,14.7,'s'],[17,18.2],[20.6,21.3,'s']]},attic:{h:2.3},
   more:(k,E,top,foot,S)=>{const e=E[0];k.side(...e.a,...e.b,0,L=>{const R=k.rand;for(let j=0;j<5;j++)k.piece({},()=>{const z=4.4+j*3.1;use(k,raw);F(k,0,z,L,z+3.1,-.012);if(j<1)return;for(let i=0;i<4;i++){const x=L*(i+.12+R()*.3)/4,w=1.4+R()*2.2,h=1+R()*1.9;use(k,marks[floor(R()*3)]);F(k,x,z+R()*.5,min(L-.1,x+w),z+min(3,.5+h),-.02,k.fineB)}});use(k,CONC);k.piece({birth:.9},()=>bx(k,-.02,-.05,top+.86,L+.02,.02,top+.98,'k'))})
    pipes(k,E[1],[2.5,3.1],4.4,top,PIPE);pipes(k,E[2],[2.3,6.4,12.6,16],4.4,top,PIPE)
    k.side(...E[1].a,...E[1].b,0,()=>k.piece({birth:.94},()=>{use(k,c);bx(k,.3,1.2,top,3.4,9,top+2.6,'b')}))}})}
 // 旭逸閣, 1982: a narrow tower on a deep podium with a planted roof
 {const w=C('paintwall','#d2d4d2'),sp=C('paintwall','#cdd0cf'),deck=C('paintwall','#cfd2d1'),swap=[{'#d2d4d2':'#a8b2be','#cdd0cf':'#b3bcc6','#cfd2d1':'#a3aebc'}],paint=[[2012.4,2014]],P=ring('231234'),T0=ring('254559')
  house(q,{ring:P,base:3.7,fh:1.35,n:1,from:[1979.8,1981.2],wall:w,swap,paint,cols:{0:[],1:[],2:[],3:[]},par:.75,attic:0,shop:{0:[['glass',5,3],['shut',2],['glass',10,3],['door']]},
   more:(k,E)=>k.side(...E[0].a,...E[0].b,0,L=>{k.piece({birth:.7},()=>{use(k,deck);bx(k,-.2,-1.5,3.62,L+.2,0,3.95,'k');bx(k,-.2,-1.5,3.95,L+.2,-1.36,4.7,'k');use(k,DARK);F(k,.6,4.15,L-.6,4.9,-.02,k.fineB)});greens(q,k,.5,L-.5,-.8,4.3,['shrub','creeper','grass'],.5,7,at(1983));greens(q,k,1.5,L-1.5,2.4,5.1,['shrub','fanpalm','shrub'],.7,6,at(1983))})})
  const f=[[.35,2.4],[2.65,3.4],[3.65,5.75],[6.95,9.05],[9.3,10.05],[10.3,12.35]]
  house(q,{ring:T0,foot:4.9,base:5,fh:3,n:23,from:[1980,1982.4],wall:w,sp,over:sp,swap,paint,sill:.95,head:2.35,fc:DARK,ac:.4,split:.4,cover:covers(q,'254559'),cols:{1:f,7:f},ww:1.7,small:.4,lip:.12,par:1.2,works:1,attic:{w:4.2,d:3.4,h:3.2},more:(k,E,top)=>{for(const i of [1,7])pipes(k,E[i],[6.1,6.6],5,top,PIPE);pipes(k,E[0],[4.5,9.8],5,top,PIPE);pipes(k,E[4],[3.2],5,top,PIPE)}})}
 // 永勝大廈: cream until the bright blue and orange coat seen in 2008, blue-grey today
 {const w=C('paintwall','#cdc6b5'),sp=C('paintwall','#c8c1b1'),t=C('paint','#bdb5a4'),h=C('paintwall','#cfc9ba')
  house(q,{ring:ring('212832'),base:5.25,fh:2.95,n:11,from:[1959.4,1962],wall:w,sp,over:sp,hoodc:t,sillc:t,swap:[{'#cdc6b5':'#d3d5d6','#c8c1b1':'#3a74b4','#bdb5a4':'#d27b46','#cfc9ba':'#dadbda'},{'#cdc6b5':'#a2adba','#c8c1b1':'#98a4b3','#bdb5a4':'#b4bcc5','#cfc9ba':'#a9b3bf'}],paint:[[2005.4,2006.6],[2014.6,2016]],
   sill:.9,head:2.35,hood:.42,fc:DARK,lw:1.1,ac:.42,split:.35,ww:1.8,small:.4,par:.9,works:1,cover:covers(q,'212832'),shop:{9:[['glass',1],['shut',13],['glass',10,2],['door']]},cols:{9:[[1,5.2],[7.1,11.5]]},attic:{w:4,d:4,h:2.6,tanks:2},
   more:(k,E,top)=>{pipes(k,E[9],[.4,6.1,12.2],5.25,top,PIPE);pipes(k,E[0],[3,9.2,15.8,22],5.25,top,PIPE);k.side(...E[9].a,...E[9].b,0,()=>k.piece({birth:.94},()=>{use(k,h);bx(k,1.2,1.6,top,10.4,7,top+2.7,'b');use(k,t);bx(k,.9,1.3,top+2.7,10.7,7.3,top+2.9,'')}));for(const [x,z,i] of [[.9,5.4,0],[11.9,6.3,3]])k.side(...E[9].a,...E[9].b,0,()=>blade(q,k,x,z,2.6,i))}})}
 // two slim slabs of the 1960s
 house(q,{ring:ring('212828'),base:3.75,fh:2.92,n:12,from:[1964.4,1966.2],wall:C('paintwall','#c9c5b8'),sillc:C('stucco','#8a6a55'),sill:.85,head:2.3,lw:1.15,fc:PALE,ac:.7,split:.35,style:'composite',par:1,works:1,cover:covers(q,'212828'),shop:{3:[['glass',12,1]]},cols:{0:[],2:[],3:[[.5,5.3]]},attic:{w:3,d:3},more:(k,E,top)=>{pipes(k,E[3],[5.6,6.1],3.75,top,PIPE);k.side(...E[3].a,...E[3].b,0,()=>blade(q,k,.3,5.2,2.8,1))}})
 house(q,{ring:ring('92327'),base:4.3,fh:2.85,n:13,from:[1966.2,1968.4],wall:C('paintwall','#cfccc3'),swap:[{'#cfccc3':'#7d8084'},{'#cfccc3':'#d3d3cf'}],paint:[[1999,2000.4],[2011,2012.6]],sill:.85,head:2.25,fc:PALE,ac:.6,split:.4,ww:1.6,small:.4,par:1.1,works:1,cover:covers(q,'92327'),shop:{1:[['glass',8],['glass',3,0],['shut',0],['door']]},
  cols:{1:[0,1,2,3].flatMap(i=>{const x=.55+i*3.05;return [[x,x+1.6,'w',{n:3}],[x+1.75,x+2.5,'w',{n:2,noac:1}]]})},attic:{w:3.6,d:3.4,tanks:2},more:(k,E,top)=>k.side(...E[1].a,...E[1].b,0,L=>{for(let i=0;i<5;i++)k.piece({birth:.88},()=>{use(k,C('paintwall','#cfccc3'));const x=min(L-.3,i*3.05+.05);bx(k,x,-.36,4.3,x+.3,0,top+.4,'kb')});blade(q,k,3.3,5.3,2.4,4)})})
 // farther along the row only the fronts matter
 const row2=(id,o)=>house(q,{ring:ring(id),sill:.85,head:2.3,fc:PALE,ac:.55,split:.4,style:'composite',par:1,works:1,attic:{w:3.4,d:3.4,tanks:2},...o})
 row2('95921',{base:4.1,fh:2.65,n:12,from:[1963.2,1965],wall:C('paintwall','#cdc6b7'),cols:{19:[[.5,3.1,'p',{out:.9}],[3.5,5.7],[6.9,9.1],[9.5,12.2,'p',{out:.9}]]},shop:{19:[['glass',6],['shut',13],['glass',2,2],['door']]},bal:C('paintwall','#b9b7a6')})
 row2('116809',{base:4.2,fh:2.9,n:10,from:[1960.4,1962.2],wall:C('paintwall','#c6c1b4'),cols:{14:[[.5,3]],15:[[.5,3.1],[3.6,5.9]]},shop:{15:[['glass',9],['glass',14]]}})
 row2('212826',{base:4.1,fh:2.95,n:9,from:[1959.2,1961],wall:C('paintwall','#c9c3b5'),cols:{5:[[.6,4.6]],4:row(.4,16.8,5,2.3)},shop:{4:[['glass',15],['shut',4],['glass',0],['door'],['glass',3]],5:[['glass',15]]}})
 house(q,{ring:ring('128854'),base:4,fh:3.5,n:2,from:[1988.4,1989.6],wall:C('stonepanel','#a59a8d'),sill:.5,head:2.9,glass:'tower',fc:DARK,lw:1.4,cols:{3:[[.8,6],[6.6,12]]},shop:{3:[['glass',1],['door'],['glass',7],['glass',6]]},style:'podium',ac:0,par:1,attic:0})
 house(q,{ring:ring('146871'),foot:11.2,base:11.5,fh:3,n:21,from:[1988.8,1991],wall:C('mosaic','#c3a99b'),style:'tower',cols:{},par:1.3,attic:{w:3,d:3,h:2.8},works:1})
}
// ---- 3. Shan Kwong Road
function hillRoad(q){
 // 翠雅園, 1976: a row of shops, then thirteen storeys of pale panels
 {const pale=C('paintwall','#cfd6db'),P=ring('231063'),T0=ring('254563')
  house(q,{ring:P,base:7.1,fh:3.3,n:1,from:[1973.6,1975],wall:C('paintwall','#d6d8d6'),low:C('paintwall','#c9ccca'),sill:.7,head:2.6,fc:DARK,ac:.3,par:.12,attic:0,style:'composite',cols:{3:row(.4,29.5,8,2.7),4:[[1,4.2]],2:row(.4,15,4,2.8)},
   shop:{3:[['glass',8],['glass',4],['shut',7],['glass',1,0],['door'],['glass',12],['shut',13],['glass',5,1],['glass',3]],2:[['glass',14],['glass',11,3],['shut',2],['glass',0]]},
   more:(k,E,top)=>{const rail=C('paint','#3b4146');for(const i of [3,4,2])k.side(...E[i].a,...E[i].b,0,L=>k.piece({birth:.93},()=>{use(k,C('paintwall','#c6cac9'));bx(k,-.1,-1.05,6.9,L+.1,0,7.12,'k');use(k,rail);const n=round(L/(k.detail<.6?.7:.35));for(let j=0;j<n;j++){const x=L*(j+.5)/n;thin(k,x-.05,.05,top+.1,x+.05,.11,top+.9,'ktb');thin(k,x-.13,.06,top+.42,x+.13,.1,top+.58,'k')}thin(k,0,.02,top+.9,L,.14,top+1,'k')}));k.side(...E[3].a,...E[3].b,0,L=>greens(q,k,1,L-1,1.3,top+.05,['shrub','potted','shrub','bamboo'],.7,9,at(1977)))}})
  house(q,{ring:T0,foot:10.4,base:10.7,fh:2.78,n:13,from:[1974.2,1976.4],wall:pale,line:-1,sill:.8,head:2.2,fc:DARK,ac:.6,split:.7,ww:1.6,small:.35,par:1,works:1,cols:{0:[[.8,4.7,'w',{n:5}],[5.6,7,'v'],[7.7,11.2,'w',{n:4}],[12.1,13.4,'v'],[14.2,18.6,'w',{n:5}]],1:[[.6,1.3,'s'],[2.7,4.5]],2:[[.8,2.3],[3.8,5.4]],10:[[.8,2.2],[3.2,4.7]]},attic:{w:4.6,d:3.4,h:3},more:(k,E,top)=>{pipes(k,E[1],[1.9],10.7,top,PIPE);pipes(k,E[2],[3],10.7,top,PIPE)}})}
 // 萬壽大廈: a rendered podium with fine grooves, a cross-shaped tower with red-brown balconies
 {const P=ring('234940'),T0=ring('255336'),m=C('paintwall','#c3aba0'),g=C('paintwall','#a88f85'),w=C('paintwall','#cfc8bf'),b=C('paintwall','#a06a58')
  house(q,{ring:P,base:8.6,fh:4.7,n:1,from:[1978.4,1980],wall:m,low:C('paintwall','#a5958b'),sill:.6,head:3.9,fc:DARK,lw:1.05,tint:SMOKE,ac:0,ledge:0,par:.9,attic:0,cover:covers(q,'234940'),shop:{2:[['door'],['shut',4],['wall'],['glass',11],['glass',10],['wall'],['glass',3],['door']],3:[['glass',9],['glass',1]]},cols:{2:[[1,5.6],[7,11.6],[13,17.6],[19,23.6],[24.8,27]],3:[[.8,4.6],[5.8,9.6]],0:[[1,3.4],[6,8.4],[11,13.4],[16,18.4]],1:[]},
   more:(k,E,top)=>{for(const i of [2,3])k.side(...E[i].a,...E[i].b,0,L=>{use(k,g);k.piece({birth:.9},()=>{for(let j=0;j<5;j++)thin(k,0,-.012,8.75+j*.13,L,0,8.8+j*.13,'klr');for(let j=0;j<4;j++)thin(k,0,-.012,12.7+j*.13,L,0,12.75+j*.13,'klr')});use(k,m);k.piece({birth:.8},()=>bx(k,-.1,-1.2,8.3,L+.1,0,8.62,'k'))});k.side(...E[2].a,...E[2].b,0,L=>greens(q,k,1,L-1,1,top+.1,['shrub','creeper'],.6,8,at(1982)))}})
  const p={out:1.15,guard:'solid'},side=[[.6,2],[2.9,3.6,'s'],[4.5,6]]
  house(q,{ring:T0,foot:13.1,base:13.4,fh:3.02,n:20,from:[1978.8,1981],wall:w,bal:b,slab:w,sill:.85,head:2.3,fc:ALU,ac:.5,split:.6,ww:1.6,small:.35,par:1.1,works:1,cols:{0:[[.4,3,'p',p],[3.7,5.6]],1:[[.8,2.4],[3.3,4,'s'],[4.9,6.7]],2:[[.4,5.3,'p',p]],3:side,4:[[.8,2.4],[3.2,3.9,'s'],[5.2,6.8],[8.6,9.8,'v'],[11.4,13],[14.2,14.9,'s'],[15.9,17.5]],5:side,6:[[.5,3.1,'p',p],[3.9,5.6]],7:[[.7,2.3],[3.2,3.9,'s'],[4.9,6.6]]},attic:{w:4.4,d:4.4,h:4},more:(k,E,top)=>{pipes(k,E[7],[2.7,4.3],13.4,top,PIPE);pipes(k,E[1],[2.9,4.4],13.4,top,PIPE);pipes(k,E[4],[4.4,7.8,10.6],13.4,top,PIPE)}})}
 // 鵬麗閣, 1993: a white tower on five floors of car park
 {const P=ring('236350'),T0=ring('255545'),w=C('mosaic','#d3d2cd'),p={out:.95,guard:'solid'}
  house(q,{ring:P,base:9.4,fh:3.2,n:3,from:[1990.4,1992],wall:C('mosaic','#cbc9c2'),low:C('stonepanel','#8e8a86'),sill:1.1,head:2.6,fc:DARK,ac:0,ledge:0,glass:'spandrel',tint:tone('#3a4046'),par:1.1,attic:0,style:'podium',cover:covers(q,'236350'),shop:{2:[['door'],['shut',4],['wall'],['door']]},cols:{2:[[.8,4],[4.9,8.4],[9.3,12.6]],3:[[.6,3.1]],4:row(.5,27.3,7,2.8),0:row(.5,16.5,4,2.9)},more:(k,E,top)=>k.side(...E[2].a,...E[2].b,0,L=>greens(q,k,.6,L-.6,1,top+.1,['shrub','fanpalm','shrub'],.8,6,at(1994)))})
  house(q,{ring:T0,foot:19.1,base:19.5,fh:3,n:24,from:[1990.8,1993],wall:w,bal:w,slab:w,sill:.9,head:2.25,fc:DARK,ac:.45,split:.25,ww:1.3,small:.5,ledge:0,par:1.2,works:1,cols:{0:[[.7,2,'s'],[3.1,4.6]],1:[[.4,4.5,'p',p]],2:[[.9,1.6,'s']],4:[[.7,1.9],[3.5,4.9]],5:[[.4,4.8,'p',p]],6:[[.8,2.2],[3.2,3.9,'s'],[5.2,7.4]],8:[[.6,1.9],[3.2,4.8]],10:[[.8,2.2],[3.4,4.1,'s'],[5.6,7.5]],11:[[.4,4.8,'p',p]],12:[[.6,1.9],[3.2,4.7]],14:[[.9,1.9,'s']],15:[[.4,4.6,'p',p]]},attic:{w:4.6,d:4.6,h:4.2},more:(k,E,top)=>{use(k,w);k.piece({birth:.92},()=>k.sweep([[0,top-.5],[.3,top-.35],[.3,top+.1],[0,top+.2]],T0,0,{closed:true}))}})}
 // rendered flats behind the hospital tower: two stacks of glazed bays with solid aprons on Shan Kwong Road, cream ones beside the drive
 {const t=C('paintwall','#b0988d'),red=C('paintwall','#825c50'),cream=C('paintwall','#cbc6ae'),bay={out:1.2,sill:1.1,head:2.9,apron:1.5,n:4,own:1},pale={out:.35,sill:1.05,head:2.7,apron:1.3,n:5,own:1,bay:cream}
  house(q,{ring:ring('301505'),base:9.05,fh:3.35,n:5,from:[1976.4,1978.2],wall:t,low:C('paintwall','#a18a7f'),bal:t,slab:t,bay:C('paintwall','#b9a093'),sill:.95,head:2.45,fc:DARK,ac:.45,split:.9,ww:1.5,small:.35,par:.9,works:1,
   cols:{1:[[.5,6.1,'y',bay],[6.1,7.5,'b',{c:red}],[7.5,14.38,'y',bay]],2:[[1.2,2.3,'w',{n:1,noac:1}],[3.2,6.65,'y',pale]],4:[[.5,1.7],[2.4,3.6]],6:[[.6,2.2],[3.4,5.6]],7:[[.7,2.5],[3.7,4.4,'s'],[5.6,8.1,'y',pale]],0:[[.8,2.6],[4,5.8]],8:[[.8,2.6],[3.8,5.6]],10:[[.8,3]]},attic:{w:5.4,d:3.4,h:2.6},
   more:(k,E,top)=>{pipes(k,E[1],[6.3],5.4,top,PIPE);pipes(k,E[2],[.45,.98,2.72,2.9],5.4,top,PIPE);pipes(k,E[6],[2.7],5.4,top,PIPE)
    k.side(...E[1].a,...E[1].b,0,()=>{for(let j=0;j<5;j++)k.piece({},()=>ac(k,6.95,9.35+j*3.35,1));k.piece({},()=>{pane(k,10.6,6.75,12.1,8.35,-.03,'clear',SMOKE,5.7);use(k,DARK);bars(k,10.6,6.75,12.1,8.35,-.06,2,.07);use(k,C('paintwall','#a5887c'));bx(k,9.9,-1.1,4.2,10.2,0,7.55,'k')})})
    // units on angle irons hang in rows under the bays, one lot to each flat
    k.side(...E[2].a,...E[2].b,0,()=>{for(const [x,z] of [[.5,18.5],[1.55,18.4],[2.35,18.3],[3.7,18.75],[5.1,18.7],[4,15.2],[3.7,12.9],[3.6,8.4],[4.6,8.35],[5.6,8.3],[3.7,7.2]])k.piece({},()=>ac(k,x,z,1));k.piece({},()=>{pane(k,1,6.4,2.7,7.9,-.03,'clear',SMOKE,5.7);use(k,DARK);bars(k,1,6.4,2.7,7.9,-.06,2,.07)})})}})}
 // four storeys on a lower deck, and the round-fronted sub-station beside Shan Kwong Road
 house(q,{ring:ring('235859'),base:7.8,fh:3.6,n:1,from:[1973.4,1974.6],wall:C('stucco','#b9b2a3'),low:C('ashlar','#8b8579'),sill:.7,head:2.6,fc:DARK,ac:0,style:'podium',cols:{0:[[1,4],[6,9],[11,14],[16,19]]},par:.9,attic:0})
 house(q,{ring:ring('255343'),foot:11.3,base:11.5,fh:3.15,n:4,from:[1973.8,1975.4],wall:C('mosaic','#cdc4b2'),bal:C('mosaic','#a98f7a'),sill:.85,head:2.25,ac:.6,ww:1.9,par:1,works:1,cols:{3:[[.5,4.2,'p',{out:1}],[5,7],[8,11.8,'p',{out:1}]],4:[[.8,2.8],[4.4,5.1,'s'],[7.4,10.4]],2:[[.8,3],[4.4,5.1,'s'],[7,9.4]]},attic:{w:3.4,d:3}})
 {const r=ring('322892'),w=C('stucco','#c6c1b3'),door=C('panel','#6f7a78');q.add({up:during([1970.4,1971.4]),z0:4,z1:8},k=>{edges(r).forEach((e,i)=>k.piece({},()=>k.side(...e.a,...e.b,0,L=>{use(k,w);F(k,0,3.9,L,7.35);if(i>1&&i!==8&&L>1.5){use(k,door);bx(k,.2,-.04,4.7,L-.2,0,7,'k');use(k,DARK);for(let j=0;j<6;j++)thin(k,.32,-.055,5+j*.13,L-.32,-.04,5.05+j*.13,'k');thin(k,L/2-.02,-.06,4.75,L/2+.02,-.04,6.95,'k')}if(i===8){use(k,door);bx(k,.5,-.04,4.9,2.5,0,7.05,'k')}})));use(k,w);k.piece({birth:.9},()=>k.sweep([[0,7.3],[.3,7.36],[.3,7.62],[-.2,7.66],[-.2,7.5]],r,0,{closed:true}));use(k,GRAVEL);k.piece({birth:.9},()=>k.prism(r,7.4,7.52,{sides:false}));k.frame(-70.6,-34,7.5,-20,()=>k.piece({birth:.95},()=>{use(k,CONC);bx(k,-1.2,-.8,0,1.2,.8,1.1,'b')}))})}
 // terraces of the slope: five-storey flats of the 1970s on the plots of the 1924 houses
 const flats=(id,base,from,wall,o={})=>{const w=C('paintwall',wall);house(q,{ring:ring(id),base,fh:3.2,n:5,from,wall:w,low:C('ashlar','#8f897d'),bal:o.bal||w,slab:w,sill:.85,head:2.3,fc:ALU,ac:.55,ww:2,small:.3,par:1,works:1,style:'composite',cols:{0:[[.4,4.4,'p',{out:1.2}],[5,6.1,'v'],[6.7,10.7,'p',{out:1.2}]],1:[[1,3.2],[4.6,5.3,'s'],[7,9.2],[11,11.7,'s'],[13.4,15.6],[17,18.8]]},attic:{w:4,d:3},...o})}
 flats('213067',12.6,[1978.4,1980.4],'#d2cec2');flats('213301',12,[1978.6,1980.6],'#d2cec2');flats('213299',12.2,[1973.4,1975.2],'#c9bfae',{bal:C('paintwall','#a8927b')})
 // 山村大廈, 1972: twenty-five storeys of piers and balconies behind a glazed-brick street wall
 {const r=ring('317725'),T0=ring('255546'),w=C('paintwall','#d5d4cf'),gn=C('paintwall','#6f8a80'),brick=C('mosaic','#857e73'),p={out:1.1,guard:'solid'}
  q.add({up:during([1969.6,1971]),z0:4,z1:9},k=>{const E=edges(r),h=q.town.height;E.forEach((e,i)=>k.piece({},()=>k.side(...e.a,...e.b,0,L=>{const lo=min(h(...e.a),h(...e.b))-.6;use(k,i===0||i===8||i===7||i===1?brick:CONC);if(i===0){F(k,0,lo,5,6.95);F(k,10.6,lo,L,6.95);use(k,CONC);F(k,5,6.4,10.6,6.95);quad(k,5,0,lo,0,6,0,6.4-lo);quad(k,10.6,6,lo,0,-6,0,6.4-lo);use(k,SHADE);F(k,5,lo,10.6,6.4,6);use(k,C('steel','#9a9c9a'));for(let x=5.2;x<10.5;x+=.3)thin(k,x,.1,lo,x+.04,.14,6.4,'ktb')}else F(k,0,lo,L,6.95)
    if(i===0||i===8||i===1||i===7){const n=max(1,round(L/2.9));for(let c=0;c<n;c++){ // the wall steps up with the road, a fence on top
      const a=L*c/n,b=L*(c+1)/n,g=x=>h(mix(e.a[0],e.b[0],x/L)+e.nx,mix(e.a[1],e.b[1],x/L)+e.ny),t=i===0||i===8?max(6.95,g(a)+1.2,g(b)+1.2):6.95;if(t>7){use(k,brick);bx(k,a,-.03,6.6,b,.2,t,'')}use(k,PALE);bx(k,a,-.08,t,b,.24,t+.16,'');use(k,DARK);const m=round((b-a)/(k.detail<.6?.5:.25));for(let j=0;j<=m;j++)thin(k,a+(b-a)*j/m-.015,.04,t+.16,a+(b-a)*j/m+.015,.07,t+1.1,'ktb');thin(k,a,.02,t+1.1,b,.1,t+1.16,'k')}}})));use(k,C('paver','#8d897f'));k.piece({birth:.8},()=>k.prism(r,6.7,6.92,{sides:false}))})
  house(q,{ring:T0,foot:6.7,base:7.6,fh:3.03,n:25,from:[1970,1972.4],wall:w,bal:w,slab:w,sill:.85,head:2.25,fc:ALU,ac:.6,split:.4,par:1.1,works:1,style:'tower',cols:{1:[[.6,2.2],[2.8,6.2,'p',p],[6.8,8.6],[9.4,10.4,'v'],[11.6,12.5,'v'],[13.3,15.1],[15.7,19.1,'p',p],[19.7,21.3]]},attic:{w:6,d:5,h:3.4,tanks:2},more:(k,E,top)=>{for(const [i,c] of [[0,gn]])k.side(...E[i].a,...E[i].b,0,L=>{use(k,c);for(const x of [0,L*.48,L-1.6])k.piece({birth:.9},()=>bx(k,x,-.12,7.6,x+1.6,0,top,'ktb'))});k.side(...E[1].a,...E[1].b,0,L=>{use(k,w);for(const x of [0,2.45,6.45,8.9,10.8,12.8,15.35,19.35,L-.3])k.piece({birth:.88},()=>bx(k,x,-.3,7.6,x+.28,0,top+.6,'kb'))})}})}
 // tan plaster at the lower corner of King Kwong Street: windows round the corner, ochre bays and rows of air conditioners up the side road
 {const t=C('paintwall','#bfae98'),o=C('paintwall','#b98f68'),turn={out:.4,own:1,sill:.8,head:2.2,apron:.45},bay={bay:o,out:.55,own:1,sill:.75,head:2.35,apron:.75,n:3}
  house(q,{ring:ring('92459'),base:7.4,fh:3.05,n:10,from:[1984.2,1986],wall:t,low:C('stonepanel','#a3957f'),bal:o,slab:o,sill:.8,head:2.3,fc:PALE,ac:.35,split:.8,ww:1.5,par:1.2,works:1,shop:{2:[['door'],['shut',3],['glass',11]]},attic:{w:4,d:3.4},
   cols:{1:[[.8,2.6,'y',bay],[3.6,4.3,'s'],[5.4,8.6,'p',{out:1}],[9.6,10.3,'s'],[11.6,13.8,'y',bay]],2:[[.8,2.8,'y',bay],[3.9,4.6,'s'],[5.4,8,'p',{out:1}],[8.3,10.6,'p',{out:1}],[11.1,12.35,'y',turn]],3:[[.05,1.5,'y',turn],[2.7,3.5,'w',{n:1,noac:1}],[4.5,7.1,'y',bay],[9.5,11,'y',{...bay,n:2}],[11.6,12.4,'s']]},
   more:(k,E)=>k.side(...E[3].a,...E[3].b,0,()=>{for(let i=1;i<10;i++)k.piece({},()=>{const z=7.4+i*3.05+.3;use(k,o);bx(k,7.4,-.55,z-.12,9.2,0,z,'k');ac(k,7.86,z+.02,1);ac(k,8.74,z+.02,1)})})})}
 house(q,{ring:ring('212837'),base:4.7,fh:3.2,n:8,from:[1965.2,1967],wall:C('paintwall','#c8c0af'),sill:.85,head:2.3,fc:PALE,ac:.6,ww:1.9,par:1,works:1,style:'composite',cover:covers(q,'212837'),shop:{6:[['glass',6],['shut',13],['glass',14],['door']],7:[['glass',2,1],['glass',4]]},cols:{6:[[.6,3.6,'p',{out:.9}],[4.4,6.2],[7.2,8.4,'v'],[9.4,11.4],[12.2,15.4,'p',{out:.9}]],7:[[.7,3.2],[4.4,5.6,'v'],[6.8,10]]},bal:C('paintwall','#a9b0a4'),attic:{w:3.6,d:3}})
}
// ---- 4. what stood on the same ground before
const LIME='#d9d3c3',SHUTTERS=[C('paint','#50685a'),C('paint','#5d6f66'),C('paint','#4b5d6b')],TILE=C('rooftile','#7f5445'),GREYTILE=C('rooftile','#6f6b64'),COURT=C('paver','#8d877b'),STEP=C('granite','#b3aea2')
// Terrace of party-wall houses with verandahs. a, b: ends of the front from left to right, d: depth, n: houses.
// arch: storeys whose openings are arched, roof: flat, tile (ridge along the street) or gable (one to each house)
function verandahs(q,{a,b,d=14,n=1,base,fl=3,fh=3.7,foot,from,to,up,down,wall=LIME,wood,bays=2,arch=[],roof='flat',deep=1.6,par=1.1,side='blank',rear='tonglau',shop=0,guard='solid',steps=0,ring,glazed,low,ped}){
 const r=ring||rect(...a,...b,d),h=q.town.height,top=base+fl*fh,lo=foot??min(...r.map(p=>h(...p)))-.6,W=C('limewash',wall),T1=C('limewash','#e2ddd0'),IN=C('limewash','#c9bfa8'),t=tone(wall),S={wall:W,cope:T1,lip:.14,roof:GRAVEL}
 return q.add({up:up||during(from),down:down||to&&during(to),z0:lo,z1:top+3},(k,w)=>{
  const far=r.map((_,i)=>i).filter(i=>i);w.block(r,base,base,top,fh,rear,t,{only:far.filter(i=>i===2||side===rear),roof:0,ac:0,seed:k.rand()});if(side!==rear)[1,3].forEach((i,j)=>w.block(r,base,base,top,fh,[].concat(side,side)[j],t,{only:[i],roof:0,ac:0,seed:.3}))
  const lowc=low?C('ashlar',low):W;if(base-lo>.05)k.piece({},()=>edges(r).forEach(e=>k.side(...e.a,...e.b,0,L=>{use(k,lowc);F(k,0,lo,L,base)})))
  k.side(...r[0],...r[1],0,L=>{
   const w0=L/n,P=.42;for(let j=0;j<fl;j++){const z=base+j*fh,z1=z+fh,A=arch.includes(j),shopf=shop&&!j;for(let i=0;i<n;i++)k.piece({},()=>{
     const x=i*w0,B=shopf?1:bays,m=(w0-P)/B,head=z1-(A?.42:.55),R=k.rand;use(k,W);F(k,x,z,x+P/2,z1);F(k,x+w0-P/2,z,x+w0,z1);F(k,x+P/2,head,x+w0-P/2,z1)
     quad(k,x+P/2,0,z,0,deep,0,fh);quad(k,x+w0-P/2,deep,z,0,-deep,0,fh);use(k,SHADE);quad(k,x+P/2,deep,z1-.12,w0-P,0,-deep,0);use(k,COURT);quad(k,x+P/2,0,z+.01,w0-P,0,deep,0)
     for(let c=0;c<B;c++){const o=x+P/2+c*m,l=c?o+.15:o,e=c<B-1?o+m-.15:o+m;use(k,W);if(c){bx(k,o-.15,0,z,o+.15,.3,head,'tb')}
      if(A){const s=(e-l)/2,rise=min(s,1.05),N=k.detail<.6?6:9,q=(s*s+rise*rise)/(2*rise),cz=head-q,am=Math.asin(min(1,s/q)),pt=u=>[l+s+q*sin(u),cz+q*cos(u)];for(let g=0;g<N;g++){const p=pt(mix(-am,am,g/N)),v=pt(mix(-am,am,(g+1)/N));k.face([[p[0],0,p[1]],[v[0],0,v[1]],[v[0],0,head],[p[0],0,head]]);k.face([[p[0],0,p[1]],[p[0],.3,p[1]],[v[0],.3,v[1]],[v[0],0,v[1]]])}}
      // the room wall behind: a glazed door between shutters, or a shop
      if(shopf){use(k,C('varnish','#5a4632'));F(k,o,z,o+m,z+.6,deep-.02);F(k,o,head,o+m,z1-.12,deep-.02);pane(k,o,z+.6,o+m,head,deep,'lobby',OLDGLASS,z);bars(k,o,z+.6,o+m,head,deep-.04,4,.07,head-.7);q.lamp(k,(l+e)/2,.3,z+2.6,[1,.66,.34],.35,5);continue}
      use(k,IN);const u=(l+e)/2,hw=min(.62,(e-l)*.28);F(k,o,z,u-hw,z1-.12,deep);F(k,u+hw,z,o+m,z1-.12,deep);F(k,u-hw,z+2.55,u+hw,z1-.12,deep);pane(k,u-hw,z+.05,u+hw,z+2.55,deep+.05,'old',OLDGLASS,z);use(k,wood||SHUTTERS[i%3]);bars(k,u-hw,z,u+hw,z+2.55,deep+.01,2,.08,z+1.9);if(R()<.75){F(k,u-hw*2-.02,z+.05,u-hw-.02,z+2.5,deep-.05);F(k,u+hw+.02,z+.05,u+hw*2+.02,z+2.5,deep-.05)}
      if(glazed?.includes(j)){pane(k,l,z+.9,e,head,.12,'old',OLDGLASS,z);use(k,wood||SHUTTERS[0]);bars(k,l,z+.9,e,head,.07,max(3,round((e-l)/.55)),.055,head-.75)}
      if((j||base-lo>1.4||steps)&&!(steps&&!j&&c===(B%2?(B-1)/2:0)))railing(k,l,e,z,T1,guard,W)}
     use(k,T1);bx(k,x,-.1,z1-.16,x+w0,0,z1+.06,'klr')})}
   use(k,W);for(let i=0;i<=n;i++)k.piece({birth:.84},()=>bx(k,max(0,i*w0-.2),-.07,lo,min(L,i*w0+.2),0,top,'ktb'));if(steps)for(let i=0;i<n;i++)k.piece({birth:.9},()=>{const c=i*w0+(bays%2?w0/2:P/2+(w0-P)/bays/2);use(k,STEP);const m=ceil3(base-h(...k.at(c,-1.5,0)));for(let s=0;s<m;s++)bx(k,c-.9,-.3*(m-s)-.02,lo,c+.9,-.3*(m-s-1)-.02,base-(m-s-1)*(base-h(...k.at(c,-1.5,0)))/m-.02,'kb')})
   if(ped)k.piece({birth:.97},()=>{use(k,T1);const c=L/2,z=top+par-.02;for(const [s,y] of [[1,-.14],[-1,.16]])k.face([[c-2.3*s,y,z],[c+2.3*s,y,z],[c,y,z+1.35]]);k.face([[c-2.3,.16,z],[c-2.3,-.14,z],[c,-.14,z+1.35],[c,.16,z+1.35]]);k.face([[c,.16,z+1.35],[c,-.14,z+1.35],[c+2.3,-.14,z],[c+2.3,.16,z]])})
   oldRoof(k,L,d,top,n,roof,S,par,r)})
 })
}
const ceil3=v=>max(1,Math.ceil(v/.17))
function railing(k,l,e,z,c,kind,W){
 if(kind==='solid'){use(k,W);bx(k,l,.02,z,e,.16,z+.82,'b');use(k,c);bx(k,l,-.03,z+.82,e,.2,z+.93,'');return}
 use(k,c);bx(k,l,.02,z+.86,e,.2,z+.96,'');bx(k,l,.02,z+.02,e,.2,z+.14,'b');if(kind==='iron')use(k,DARK);const p=kind==='iron'?.14:.2,n=max(2,round((e-l)/(k.detail<.6?p*2:p))),t=kind==='iron'?.012:.045;for(let i=0;i<n;i++){const x=l+(e-l)*(i+.5)/n;thin(k,x-t,.11-t,z+.14,x+t,.11+t,z+.86,'ktb')}
}
// Roofs of the older houses in the frame of their front.
function oldRoof(k,L,d,top,n,kind,S,par,r){
 const w=L/n;if(kind==='flat'){const m=k.m;k.m=[1,0,0,1,0,0,0];roofline(k,r,top,par,S);k.m=m;use(k,S.wall);for(let i=1;i<n;i++)k.piece({birth:.92},()=>bx(k,i*w-.16,.3,top,i*w+.16,d-.3,top+par*.8,'b'))
  for(let i=0;i<n;i++)k.piece({birth:.95},()=>{const x=(i+.55)*w,y=d*(.45+.2*k.rand());use(k,S.wall);bx(k,x-1.1,y,top,x+1.1,y+2.8,top+2.3,'b');use(k,S.cope);bx(k,x-1.25,y-.15,top+2.3,x+1.25,y+2.95,top+2.42,'');use(k,DARK);F(k,x-.4,top+.05,x+.4,top+1.95,y-.01,k.fineB);chimney(k,i*w+.5,d*.78,top,S)});return}
 if(kind==='tile')k.piece({birth:.9},()=>{saddle(k,-.12,L+.12,d,top,min(4.2,d*.27),.4,'#7f5445');use(k,S.wall);for(const x of [0,L])gable(k,x,d,top,min(4.2,d*.27))})
 else for(let i=0;i<n;i++)k.piece({birth:.9},()=>{k.frame(i*w,0,0,0,()=>{k.roof(.02,0,w-.02,d,top,w*.36,{hip:false,over:.22,colour:i&1?'#7b5143':'#84594a'});use(k,S.wall);for(const y of [0,d])k.face(y?[[w,d,top],[0,d,top],[w/2,d,top+w*.36]]:[[0,0,top],[w,0,top],[w/2,0,top+w*.36]])})})
 for(let i=0;i<=n;i+=1)k.piece({birth:.96},()=>chimney(k,min(L-.9,max(.2,i*w-.35)),d*(i&1?.3:.7),top+(kind==='tile'?1.6:.2),S))
}
// Tiled roof with its ridge along x, gables left to the walls below.
function saddle(k,x0,x1,d,z,rise,over,hex,ridge=true){
 const s=rise/(d/2),y=-over,l=z-over*s,m=d/2,q=hypot(m+over,rise+over*s);use(k,C('rooftile',hex));k.face([[x0,y,l],[x1,y,l],[x1,m,z+rise],[x0,m,z+rise]],{uv:[[x0,0],[x1,0],[x1,q],[x0,q]]});k.face([[x1,d+over,l],[x0,d+over,l],[x0,m,z+rise],[x1,m,z+rise]],{uv:[[-x1,0],[-x0,0],[-x0,q],[-x1,q]]})
 k.face([[x0,.02,z-.03],[x1,.02,z-.03],[x1,y,l-.03],[x0,y,l-.03]]);k.face([[x1,d-.02,z-.03],[x0,d-.02,z-.03],[x0,d+over,l-.03],[x1,d+over,l-.03]]);if(ridge)bx(k,x0,m-.13,z+rise-.08,x1,m+.13,z+rise+.12,'b')
}
const gable=(k,x,d,z,rise)=>k.face(x?[[x,0,z],[x,d,z],[x,d/2,z+rise]]:[[x,d,z],[x,0,z],[x,d/2,z+rise]])
const chimney=(k,x,y,z,S)=>{use(k,S.wall);bx(k,x,y,z,x+.7,y+1.1,z+2.1,'b');use(k,S.cope);bx(k,x-.07,y-.07,z+2.1,x+.77,y+1.17,z+2.25,'');use(k,TILE);for(const o of [.2,.65])bx(k,x+.22,y+o,z+2.25,x+.46,y+o+.24,z+2.6,'b')}
// Two-storey garden house under a hipped roof: verandah of piers in front, shuttered windows at the sides.
function villa(q,{x,y,deg,w=13,d=11,fl=2,fh=3.7,from,to,up,down,wall=LIME,tile='#84553f',base,arch,bay}){
 const h=q.town.height,g=[[0,0],[w,0],[w,d],[0,d]].map(([u,v])=>{const c=cos(deg*PI/180),s=sin(deg*PI/180);return [x+c*u-s*v,y+s*u+c*v]}),lo=min(...g.map(p=>h(...p)))-.5,z0=base??max(...g.map(p=>h(...p)))+.35,top=z0+fl*fh,W=C('limewash',wall),T1=C('limewash','#e4dfd2'),wd=SHUTTERS[floor(abs(x))%3],S={wall:W,sill:.85,head:2.6,deep:.2,glass:'old',tint:OLDGLASS,fc:wd,n:2,tr:.6,sillc:T1,cope:T1,ac:0}
 q.add({up:up||during(from),down:down||to&&during(to),z0:lo,z1:top+3},k=>k.frame(x,y,0,deg,()=>{
  const V=2.1,m=max(2,round(w/3.1)),p=w/m;k.piece({},()=>{use(k,C('ashlar','#8a857a'));bx(k,-.12,-.12,lo,w+.12,d+.12,z0,'b')});k.piece({},()=>{use(k,COURT);const c=ceil3(z0-h(...k.at(w/2,-1.4,0)));for(let i=0;i<c;i++)bx(k,w/2-1.3,-.12-.3*(c-i),lo,w/2+1.3,-.12-.3*(c-i-1),z0-(c-1-i)*.165-.02,'kb')})
  for(let j=0;j<fl;j++){const z=z0+j*fh,z1=z+fh
   k.piece({},()=>{use(k,W);for(let i=0;i<=m;i++){const c=min(w-.42,max(0,i*p-.21));bx(k,c,0,z,c+.42,.42,z1,'tb')}for(let i=0;i<m;i++){const l=i?i*p+.21:.42,e=i<m-1?(i+1)*p-.21:w-.42;if(arch&&j<fl-1||arch===2){const s=(e-l)/2,N=8;for(let g=0;g<N;g++){const A=g/N*PI,B=(g+1)/N*PI,P=[l+s-cos(A)*s,z1-.45-s*.75+sin(A)*s*.75],Q=[l+s-cos(B)*s,z1-.45-s*.75+sin(B)*s*.75];k.face([[P[0],.05,P[1]],[Q[0],.05,Q[1]],[Q[0],.05,z1],[P[0],.05,z1]]);k.face([[P[0],.05,P[1]],[P[0],.4,P[1]],[Q[0],.4,Q[1]],[Q[0],.05,Q[1]]])}}else F(k,l,z1-.5,e,z1,.05);if(j||i!==(m>>1))railing(k,l,e,z,T1,'turned',W);use(k,W)}
    for(const s of [0,1]){k.frame(s?w:0,s?0:V,0,s?90:-90,()=>{F(k,.42,z1-.5,V,z1);railing(k,.42,V-.1,z,T1,'turned',W);use(k,W)})}use(k,T1);bx(k,-.1,-.1,z1-.14,w+.1,V,z1+.05,'kb');use(k,SHADE);quad(k,.1,V,z1-.16,w-.2,0,.1-V,0);use(k,COURT);quad(k,.05,.05,z+.012,w-.1,0,V,0)})
   k.piece({},()=>{k.frame(0,V,0,0,()=>storey(k,w,z,fh,row(.3,w-.3,m,1.25,'w',{sill:.05}),{...S,ledge:0}));k.side(w,V,w,d,0,L=>storey(k,L,z,fh,row(.3,L-.3,2,1.1),S));k.side(w,d,0,d,0,L=>storey(k,L,z,fh,row(.3,L-.3,3,1.1),S));k.side(0,d,0,V,0,L=>storey(k,L,z,fh,row(.3,L-.3,2,1.1),S))
    use(k,wd);if(k.detail>.4)for(let i=0;i<m;i++){const c=.3+(w-.6)*(i+.5)/m;F(k,c-1.24,z+.1,c-.66,z+2.6,V-.05);F(k,c+.66,z+.1,c+1.24,z+2.6,V-.05)}})}
  k.piece({birth:.9},()=>k.roof(0,0,w,d,top,min(w,d)*.3,{over:.65,colour:tile}));for(const c of [.24,.76])k.piece({birth:.95},()=>chimney(k,w*c,d*.5,top+min(w,d)*.16,S))
 }));return {top,at:g}
}
// Low tiled village house, one door and a window or two.
function hut(k,x,y,z,deg,w,d,h,i){
 const W=[C('limewash','#b9b1a0'),C('limewash','#c9c2b2'),C('ashlar','#8f8a80'),C('limewash','#a59c8b')][i%4];k.frame(x,y,z,deg,()=>{
  k.piece({},()=>{use(k,W);bx(k,0,0,-1.2,w,d,h,'tb');for(const X of [0,w])gable(k,X,d,h,d*.23);use(k,DARK);F(k,w*.38,.05,w*.38+.95,2.05,-.012);if(w>3.4)F(k,w*.75,1.2,w*.75+.6,1.85,-.012);quad(k,w*.6,d+.012,1.1,-.7,0,0,.7)});k.piece({birth:.7},()=>saddle(k,-.2,w+.2,d,h,d*.23,.3,i%3?'#6d655a':'#75594b',k.detail>.5))})
}
// ---- 5. single older houses that photographs show
// Hillside platforms: the knee under Lung Tsim Terrace, which went with it, the upper one behind it and the lower one for the rows of Fung Fai Terrace.
const UPPER=[[-64.1,25.1],[-38.4,47.2],[-97,112.5],[-122.1,90.8]],KNEE=[[-43,1.3],[-17.3,23.6],[-38.4,47.2],[-64.1,25.1]],LOWER=[[-86.8,2.9],[-66,20.6],[-103,63.5],[-125,45]]
const LUNG={x:-43.3,y:11.6,deg:40.9,w:26.4,d:23,z:19.8,up:[.9,1.3]},LEVELS={knee:19.7,upper:20.9,lower:11.9}
function platform(q,r,z,{up,down,rail=[],top='paver',colour='#8f8a7e',wall='#958e80'}){
 const h=q.town.height,E=edges(r),W=C('ashlar',wall),T1=C('limewash','#d8d2c2'),lo=e=>{let m=1e9;for(let t=0;t<=1;t+=.1)m=min(m,h(mix(e.a[0],e.b[0],t)+e.nx,mix(e.a[1],e.b[1],t)+e.ny));return m}
 q.add({up,down,z0:min(...E.map(lo)),z1:z+1},k=>{
  E.forEach((e,i)=>{const n=max(1,round(e.L/9));for(let c=0;c<n;c++){const p=t=>[mix(e.a[0],e.b[0],t),mix(e.a[1],e.b[1],t)];k.piece({},()=>k.side(...p(c/n),...p((c+1)/n),0,L=>{const f=min(z-.2,min(h(...k.at(0,-.6,0)),h(...k.at(L,-.6,0)))-.8);use(k,W);F(k,0,f,L,z);if(z-f>3){use(k,W);bx(k,-.3,-.35,f,.3,0,z-.6,'kb')}use(k,T1);bx(k,0,-.12,z-.22,L,.3,z+.04,'klr');if(rail.includes(i))railing(k,.18,L-.18,z,T1,'turned',W);bx(k,L-.18,-.02,z,L+.18,.24,z+1.1,'b')}))}})
  k.mat(top,colour);k.piece({birth:.85},()=>k.prism(r,z-.4,z,{sides:false}))})
}
// Lung Tsim Terrace: three tall storeys of verandahs and shuttered rooms over the hospital, pulled down for its Phase 2 block.
function lungTsim(q){
 const {x,y,deg,w,d,z,up}=LUNG,down=WHEN.lungTsim.out,fh=4.1,W=C('limewash','#dcd7ca'),T1=C('limewash','#e6e2d6'),wd=C('paint','#5b6b60'),IN=C('limewash','#cfc6b1'),gone=during([1949,1952]),h=q.town.height,top=z+3*fh
 platform(q,KNEE,LEVELS.knee,{up:during([1922.8,1923.8]),down:[down[0]+.02,down[1]+.02],rail:[0,3],top:'ground',colour:'#7c7a5c'})
 const S={wall:W,inner:IN,sill:1.1,head:3.5,deep:.22,glass:'old',tint:OLDGLASS,fc:wd,fw:.07,tr:.75,sillc:T1,cope:T1,ac:0,bal:W,guard:'solid'},big={n:4,noac:1},v={d:1.9,n:4}
 const front=j=>[[.8,3.8,j?'r':'w',j?v:{sill:.9,...big}],[4.95,9.05,j?'r':'w',j?v:{sill:.9,...big}],[10.8,12.4,'w',{n:2}],[14.7,15.5,'s',{sill:1.5,head:3}],[17.6,19.2,'w',{n:2}],[21.3,21.9,'s',{sill:1.5,head:3}],[23.4,25.3,'w',{n:3}]],
  flank=j=>[[1,3,'s'],[4.2,5.8,'w',{n:2}],[7,8.6,'w',{n:2}],[10,10.8,'s'],[12,13.6,'w',{n:2}],[14.8,16.4,'w',{n:2}],[17.6,18.4,'s'],[19.6,22,j?'r':'w',j?v:big]]
 q.add({up,down,z0:z-1,z1:top+3},k=>k.frame(x,y,0,deg,()=>{
  const R=[[0,0],[w,0],[w,d],[0,d]];k.piece({},()=>{use(k,C('ashlar','#8a8479'));bx(k,-.15,-.15,z-3,w+.15,d+.15,z+.5,'b')})
  for(let j=0;j<3;j++){const f=z+j*fh;k.piece({},()=>{storey(k,w,f,fh,front(j),S)});k.piece({},()=>k.side(0,d,0,0,0,L=>storey(k,L,f,fh,flank(j),S)));k.piece({},()=>k.side(w,0,w,d,0,L=>storey(k,L,f,fh,row(.6,L-.6,6,1.3,'w',{n:2}),S)));k.piece({},()=>k.side(w,d,0,d,0,L=>storey(k,L,f,fh,row(.6,L-.6,7,1.1,'w',{n:2}),S)))}
  use(k,T1);for(let j=1;j<4;j++)k.piece({},()=>k.sweep(j<3?[[0,-.18],[.1,-.14],[.1,.08],[0,.12]]:[[0,-.5],[.12,-.45],[.12,-.15],[.42,-.05],[.42,.12],[0,.2]],R,z+j*fh,{closed:true}))
  use(k,W);k.piece({birth:.88},()=>k.sweep([[0,.1],[0,1.05],[.1,1.08],[.1,1.25],[-.3,1.25],[-.3,0]],R,top,{closed:true}));use(k,GRAVEL);k.piece({birth:.86},()=>k.prism(R,top-.1,top+.05,{sides:false}))
  k.frame(2.6,4.5,top,0,()=>k.piece({birth:.94},()=>{use(k,W);bx(k,0,0,0,11.6,8,2.1,'tb');use(k,DARK);for(const a of [1.6,5,8.4])F(k,a,.7,a+1.2,1.7,-.012);k.roof(0,0,11.6,8,2.1,1.9,{over:.5,mat:'stucco',colour:'#d5d0c3',ridge:false})}));for(const [a,b] of [[16,3],[21,14],[8,19]])k.piece({birth:.95},()=>chimney(k,a,b,top,S))
  for(const u of [14.2,16.1,20.8,25.7])k.piece({birth:.9},()=>pipe(k,u,z+.4,top-.5,C('iron','#8d877b'),.06));k.piece({birth:.7},()=>{use(k,CONC);bx(k,10.3,-1.05,z+3.55,25.3,0,z+3.68,'k');use(k,RUST);for(let u=10.6;u<25;u+=2.4)thin(k,u,-1,z+3.68,u+.03,0,z+3.72,'k')})
  k.piece({birth:.6},()=>{use(k,COURT);for(let i=0;i<4;i++)bx(k,12.7,-.35*(4-i),z-.3,14.3,-.35*(3-i),z-.02+(i+1)*.12,'kb')})}))
 // the middle verandah had glazed screens in 1931, the top one in the 1950s
 const screens=(j,o)=>q.add({...o,z0:z,z1:top},k=>k.frame(x,y,0,deg,()=>{const f=z+j*fh;for(const [a,b] of [[.8,3.8],[4.95,9.05]])k.piece({},()=>{pane(k,a,f+.93,b,f+3.78,.12,'old',OLDGLASS,f);use(k,j<2?C('paint','#4a4b45'):PALE);bars(k,a,f+.93,b,f+3.78,.07,j<2?6:4,.06,f+2.95);if(j<2){for(const t of [1.55,2.2])thin(k,a,.06,f+t,b,.08,f+t+.035,'klr')}})}))
 screens(1,{up:[up[1]-.02,up[1]+.03],down:gone});screens(2,{up:gone,down:[down[0],down[0]+.04]})
 q.town.ctx.plant&&[[2,5.2,'shrub',1],[5,6,'shrub',.9],[7.5,5,'frangipani',.8],[10,6.4,'shrub',1.1],[13,5.8,'shrub',.8],[16,6.6,'shrub',1],[19,5.5,'fanpalm',.9],[22,6.4,'shrub',1.1],[25,5.6,'shrub',.8],[-3,2,'shrub',1],[-3.4,8,'tree',.45]].forEach(([u,v,kind,s])=>{const a=deg*PI/180;q.town.ctx.plant(kind,x+u*cos(a)+v*sin(a),y+u*sin(a)-v*cos(a),LEVELS.knee,{s,rot:u*47,from:up[1],to:down[0]})})
}
// The wooded knoll behind the garden house. The photograph of about 1920 shows a terrace on its edge, left of the house and level with
// the first-floor rail in the picture: white balusters between square piers above a planted bank, dark trees behind. The line of sight puts the
// rail 14.5 to 15.5 m up on the boundary of the lot, where the ground is only 4 to 10 m high today: the spur went when the terrace houses
// were built on its place in 1923. In the house's frame: u along the front, w metres behind it.
function knoll(q){
 const h=q.town.height,Z=14.75,GONE=[1923,1923.6],lump=(u,w)=>.5*sin(u*.43+1.3)*sin(w*.37)+.25*sin(u*1.1+w*.7)
 const top=(u,w)=>(w<37.7?mix(8.55-1.1*sat((-10-u)/2.2)*max(0,32.6-w),Z-.12,sat((w-32.6)/5.1)):Z+4.9*smooth(42.6,60,w)-13*smooth(74,98,w)+(w>43?.6*lump(u,w):0))-.92*max(0,-17.2-u)-.4*max(0,u-4),z=(u,w)=>{const p=garden(u,-w);return max(top(u,w),h(...p)-.05)}
 q.add({up:[-2,-1],down:during(GONE),z0:4,z1:20},k=>{
  const D=1.55,TONE=['#4f4b33','#5a5638','#625941','#474a30'].map(tone),shade=(u,w)=>{const a=sat(.5+.9*lump(u*1.7,w*1.3)),b=sat(.5+.8*lump(w*.9+4,u*1.2)),t=[0,1,2].map(i=>mix(mix(TONE[0][i],TONE[2][i],a),mix(TONE[1][i],TONE[3][i],a),b));return w>37.8&&w<42.4&&u>-17?t.map((v,i)=>mix(v,[142,134,116][i],.75)):t}
  // from the back edge of the garden terrace, a few metres before the foot of the bank
  for(let i=0;i<34;i+=4)for(let j=0;j<48;j+=4)k.piece({birth:.9-.8*j/48},()=>{use(k,C('ground','#5a5638'));for(let a=i;a<min(34,i+4);a++)for(let b=j;b<min(48,j+4);b++){
   const Q=[[a,b+1],[a+1,b+1],[a+1,b],[a,b]].map(([m,n])=>[-36+m*D,25+n*D]);if(Q.every(([u,w])=>top(u,w)<h(...garden(u,-w))-.5)||Q.every(([u,w])=>inside(TERR22,...garden(u,-w))))continue
   const P=Q.map(([u,w])=>[...garden(u,-w),top(u,w)]),N=Q.map(([u,w])=>{const e=.4,x=(top(u-e,w)-top(u+e,w))/(2*e),y=(top(u,w+e)-top(u,w-e))/(2*e),A=OLD.deg*PI/180,X=x*cos(A)+y*sin(A),Y=x*sin(A)-y*cos(A),l=hypot(X,Y,1);return [X/l,Y/l,1/l]}),n=k.solid.n
   k.face([P[3],P[2],P[1],P[0]],{normals:[N[3],N[2],N[1],N[0]],uv:[P[3],P[2],P[1],P[0]].map(v=>[v[0],v[1]])});for(const [e,g] of [[0,3],[1,2],[2,1],[3,0]]){const t=shade(...Q[g]);for(let c=0;c<3;c++)k.solid.tint[(n+e)*4+c]=t[c]}}})
  const W=C('limewash','#ddd8cb'),rail=(L,n)=>{for(let i=0;i<=n;i++)k.piece({birth:.97},()=>{const x=L*i/n;use(k,W);bx(k,x-.22,-.06,Z-.5,x+.22,.38,Z+1.02,'b');bx(k,x-.28,-.12,Z+1.02,x+.28,.44,Z+1.13,'b')});for(let i=0;i<n;i++)k.piece({birth:.96},()=>{const a=L*i/n+.22,b=L*(i+1)/n-.22;use(k,W);bx(k,a,-.04,Z-.34,b,.34,Z+.06,'klr');railing(k,a,b,Z+.04,W,'turned',W)})}
  k.frame(...garden(-16.7,-37.9),0,OLD.deg,()=>rail(27.2,9));k.frame(...garden(-16.7,-42.5),0,OLD.deg-90,()=>rail(4.4,2))
 })
 // Plants of the bank, the wood on the knoll and the grove beside it down to Shan Kwong Road, which the view of 1924 still shows
 const plant=q.town.ctx.plant;if(!plant)return;const r=rng(1920),to=during(GONE)[0]+.02,P=(kind,u,w,s,o)=>{const [x,y]=garden(u,-w);plant(kind,x,y,z(u,w)-.05,{s,rot:r()*360,from:-2,to,...o})}
 for(let u=-20;u<8;u+=.95)for(const [w,s,e] of [[33.2,1,.4],[34.3,.95,.4],[35.4,.8,.35],[36.5,.66,.25],[37.35,.5,.1]])P(r()<.5?'shrub':r()<.45?'fern':'brush',u+r.range(-.45,.45),w+r.range(-e,e),s*r.range(.78,1.1))
 for(const [u,w,k,s] of [[-20.6,44.5,'tree',.95],[-16.4,46.8,'tree',1.06],[-12.2,45.4,'tree',.9],[-8,47.2,'banyan',.62],[-3.4,46,'tree',1],[1.8,47.4,'tree',.95],[6.6,48.5,'acacia',1],[-18.6,52,'tree',1.1],[-13.6,53.4,'acacia',1.15],[-8.6,54.5,'tree',1.12],[-3.2,53.5,'tree',1.05],[2.4,55.5,'pine',1.1],[-16,60,'tree',1],[-10,62,'pine',1.15],[-4,61,'tree',1],[3,63.5,'acacia',1],[-13,69,'tree',1],[-6,70,'tree',1.05],[1,71.5,'pine',1],[-22.4,38.4,'tree',.86],[-24.8,49,'tree',1.05],[-26.5,58,'acacia',1]])P(k,u,w,s,{v:floor(r()*4)})
 for(let i=0;i<26;i++)P(r()<.6?'shrub':'brush',r.range(-24,8),r.range(43.5,72),r.range(.6,1))
 for(let u=-54;u<-25;u+=5.6)for(let w=37;w<78;w+=5.8)if(r()<.86){const a=u+r.range(-1.5,1.5),b=w+r.range(-1.5,1.5),[x,y]=garden(a,-b);plant(r()<.72?'tree':r()<.5?'acacia':'bamboo',x,y,h(x,y)-.05,{s:r.range(.78,1.12),rot:r()*360,v:floor(r()*4),from:-2,to:at(1928.4)})}
}
// The corner of Shan Kwong Road until 1945-46: two white three-storey houses built as a mirrored pair, 5 m clear of the terrace (street views of 1923 and
// 1927, the view of 1924 from behind). Slender piers run through all storeys; on each floor a house has a wide opening between two narrow ones, and over
// the wide one a low gable with a little eight-sided turret behind it. The triangle toward the junction was a thicket behind a low white wall (view across the course, about 1933).
const LOWWALL=[[[-44.6,-90],[-42.7,-87.2],[-39.1,-84.9]],[[-37.8,-84.2],[-33.6,-82],[-26.5,-77.8],[-21.6,-76.5],[-14.2,-74.3],[-9.6,-72.7],[-6.7,-70.8],[-5,-68.5],[-4.6,-66],[-4.8,-63.3],[-6,-61.2],[-8.5,-59.4],[-11.7,-58],[-16.4,-56.9],[-21.2,-56.3],[-26.1,-56],[-36,-55],[-48.6,-53.7]]]
function whiteCorner(q){
 const h=q.town.height,a=[-43.7,-85.7],b=[-36.4,-72],d=16,ring=rect(...a,...b,d),E=edges(ring),base=1.75,fh=3.75,fl=3,top=base+fl*fh,lo=min(...ring.map(p=>h(...p)))-.6,GONE=during([1945.2,1946.2])
 const W=C('limewash','#e3ded2'),T1=C('limewash','#ece8dd'),IN=C('limewash','#cfc7b4'),LOW=C('limewash','#d2cbbc'),wood=C('paint','#586a5d'),ledge=C('iron','#7a7f78'),S={wall:W,cope:T1,lip:.14,roof:GRAVEL,trim:T1,tw:.1,fc:C('paint','#d2ccbd'),glass:'old',tint:OLDGLASS,ac:0,own:1,sill:.8,head:2.85,lw:.6}
 q.add({up:[-2,-1],down:GONE,z0:lo,z1:top+6},(k,w)=>{
  // the plinth storey all round, then the three plain sides: tall narrow windows between flat strips
  const win=(L,n,m)=>Array.from({length:n},(_,i)=>{const c=L*(i+.5)/n;return [c-m/2,c+m/2,'w',{n:2,tr:.62}]});E.forEach(e=>k.piece({},()=>k.side(...e.a,...e.b,0,L=>{use(k,LOW);F(k,0,lo,L,base);use(k,T1);bx(k,-.05,-.07,base-.14,L+.05,0,base+.05,'klr')})))
  const strip=(L,x,j)=>k.piece({},()=>{use(k,W);bx(k,x,-.09,base+j*fh,x+.42,0,base+(j+1)*fh,'ktb')})
  for(const [i,n,m] of [[2,4,1.05],[3,3,.9]])k.side(...E[i].a,...E[i].b,0,L=>{for(let j=0;j<fl;j++){k.piece({},()=>{storey(k,L,base+j*fh,fh,win(L,n,m),S);if(j){use(k,T1);bx(k,0,-.05,base+j*fh-.07,L,0,base+j*fh+.07,'klr')}});if(i<3)for(const x of [0,L/2-.21,L-.42])strip(L,x,j)}})
  // toward the junction: the open end of the verandahs, then three tall windows with a small ledge and iron bars before the upper ones
  k.side(...E[1].a,...E[1].b,0,L=>{const V=2.2,at=[6.9,10.7,14.45];for(let j=0;j<fl;j++){const z=base+j*fh;k.piece({},()=>{use(k,W);k.wall(0,z,V,z+fh,[{x:.55,z,w:.95,h:fh-.74,arch:.16}],{depth:.3});k.frame(V,0,0,0,()=>storey(k,L-V,z,fh,at.map(c=>[c-V-.5,c-V+.5,'w',{n:2,tr:.68}]),{...S,sill:.12,head:2.85}));if(j){use(k,T1);bx(k,0,-.05,z-.07,L,0,z+.07,'klr');railing(k,.55,1.5,z,T1,'iron',W)}
     use(k,wood);for(const c of at)for(const u of [c-1.04,c+.53])bx(k,u,-.05,z+.14,u+.51,0,z+2.83,'k')
     if(j)for(const c of at){use(k,T1);bx(k,c-.8,-.46,z-.02,c+.8,0,z+.1,'k');use(k,ledge);bx(k,c-.77,-.44,z+.9,c+.77,-.41,z+.94,'');for(const u of [c-.77,c+.74])bx(k,u,-.42,z+.9,u+.03,0,z+.94,'k');k.fine(()=>{for(let g=0;g<13;g++)thin(k,c-.76+g*.125,-.432,z+.1,c-.742+g*.125,-.414,z+.9,'ktb')})}});for(const x of [0,1.78,L-.42])strip(L,x,j)}})
  k.side(...ring[0],...ring[1],0,L=>{
   const H=L/2,deep=1.9,X=(i,u,v)=>i?[L-v,L-u]:[u,v],OPEN=[[.55,1.5],[2.2,5.55],[6.25,7.2]]
   for(let i=0;i<2;i++)for(let j=0;j<fl;j++)k.piece({},()=>{const z=base+j*fh,z1=z+fh,[p,o]=X(i,.3,H-.1),[l,e]=X(i,0,H)
    use(k,W);k.wall(l,z,e,z1,OPEN.map((q,g)=>{const [u,v]=X(i,...q);return {x:u,z,w:v-u,h:fh-(g===1?.62:.74),arch:g===1?.34:.16}}),{depth:.34})
    // the cheeks of the verandah; the one toward the junction is open in the middle
    quad(k,p,0,z,0,deep,0,fh);if(i){quad(k,o,deep,z,0,1.5-deep,0,fh);quad(k,o,.55,z,0,-.55,0,fh);quad(k,o,1.5,z1-.74,0,-.95,0,.74)}else quad(k,o,deep,z,0,-deep,0,fh)
    use(k,SHADE);quad(k,p,deep,z1-.12,o-p,0,-deep,0);use(k,COURT);quad(k,p,0,z+.01,o-p,0,deep,0)
    // room wall with glazed doors between shutters
    use(k,IN);let x=p;for(const c of [1.1,3.05,4.7,6.65].map(v=>i?L-v:v).sort((m,n)=>m-n)){F(k,x,z,c-.5,z1-.12,deep);F(k,c-.5,z+2.7,c+.5,z1-.12,deep);pane(k,c-.5,z+.05,c+.5,z+2.7,deep+.06,'old',OLDGLASS,z);use(k,wood);bars(k,c-.5,z,c+.5,z+2.7,deep+.02,2,.08,z+2);if(k.rand()<.7)for(const u of [c-1,c+.52])F(k,u,z+.05,u+.48,z+2.65,deep-.05);use(k,IN);x=c+.5}F(k,x,z,o,z1-.12,deep)
    for(const [n,q] of OPEN.entries())if(j||n<2){const [u,v]=X(i,...q);railing(k,u,v,z,T1,j?'iron':'solid',W)}
    use(k,T1);bx(k,l,-.06,z1-.13,e,0,z1+.07,'klr')})
   for(let i=0;i<2;i++)for(const [u,v] of [[0,.5],[1.56,2.14],[5.61,6.19],[7.25,H]])for(let j=0;j<fl;j++)k.piece({},()=>{const [m,n]=X(i,u,v);use(k,W);bx(k,m,-.12,j?base+j*fh:lo,n,.02,base+(j+1)*fh,'ktb');if(j===fl-1){use(k,T1);bx(k,m-.05,-.17,top-.42,n+.05,.02,top-.3,'k')}})
   // steps to the two doors in the middle
   for(let i=0;i<2;i++)k.piece({},()=>{const [u,v]=X(i,6.15,7.3),g=h(...k.at(u,-2,0)),m=ceil3(base-g);use(k,STEP);for(let t=0;t<m;t++)bx(k,u,-.3*(m-t)-.02,lo,v,-.3*(m-t-1)-.02,base-(m-t-1)*(base-g)/m-.02,'kb');use(k,W);bx(k,i?v:u-.2,-.3*m,lo,i?v+.2:u,-.05,base+.12,'kb')})
   oldRoof(k,L,d,top,2,'flat',S,1.05,ring)
   // turrets with a pointed cap, a low gable at their foot
   for(let i=0;i<2;i++){const c=i?L-3.875:3.875,oct=v=>Array.from({length:8},(_,g)=>[c+cos((g+.5)*PI/4)*v,.8+sin((g+.5)*PI/4)*v])
    k.piece({birth:.95},()=>{use(k,W);bx(k,c-2.2,-.1,top,c+2.2,.2,top+1.12,'b');k.face([[c-2.2,-.1,top+1.12],[c+2.2,-.1,top+1.12],[c,-.1,top+2.05]]);k.face([[c+2.2,.2,top+1.12],[c-2.2,.2,top+1.12],[c,.2,top+2.05]]);use(k,T1);for(const e of [-1,1]){const A=[c+e*2.34,top+1.08],B=[c,top+2.08],n=.16,Q=[A,B,[B[0],B[1]+n],[A[0],A[1]+n]];if(e>0)Q.reverse();const f=(y,l)=>l.map(([x,z])=>[x,y,z]);k.face(f(-.2,Q));k.face(f(.26,Q).reverse());for(const g of [0,1,2,3]){const m=Q[g],o=Q[(g+1)%4];k.face([[m[0],-.2,m[1]],[m[0],.26,m[1]],[o[0],.26,o[1]],[o[0],-.2,o[1]]])}}})
    k.piece({birth:.96},()=>{use(k,W);k.prism(oct(.66),top,top+2.75,{top:false});use(k,DARK);for(let g=0;g<8;g++)k.frame(c,.8,0,g*45,()=>F(k,-.15,top+1.75,.15,top+2.45,-.625));use(k,T1);k.prism(oct(.8),top+2.72,top+2.86,{bottom:true});use(k,ledge);k.lathe([[.84,0],[.7,.18],[.4,.62],[.16,1.25],[.06,1.7]],c,.8,top+2.86,8);k.lathe([[.035,1.6],[.03,3.4],[0,3.42]],c,.8,top+2.86,5)})}
  })
  // kitchens and a yard wall behind
  k.side(...E[2].a,...E[2].b,0,L=>{for(const x of [.5,L-5.1])k.piece({},()=>{use(k,LOW);bx(k,x,-2.7,lo-.6,x+4.6,0,3.7,'kbt');k.face([[x,-2.7,3.7],[x,0,3.7],[x,0,4.5]].reverse());k.face([[x+4.6,-2.7,3.7],[x+4.6,0,3.7],[x+4.6,0,4.5]]);use(k,TILE);quad(k,x-.2,-3,3.62,5,0,3,.9);quad(k,x+4.8,-3,3.58,-5,0,3,.9);use(k,DARK);F(k,x+.7,1.6,x+1.5,2.6,-2.71);F(k,x+3,.6,x+3.8,2.7,-2.71)});k.piece({},()=>{use(k,W);bx(k,5.1,-2.7,lo-.6,L-5.1,-2.48,2.7,'b')})})
 })
 q.add({up:[-2,-1],down:during([1945.4,1946.4]),z0:-1,z1:5},k=>{
  const pier=(x,y,s,t)=>{const g=h(x,y);k.piece({},()=>k.frame(x,y,0,30,()=>{use(k,W);bx(k,-s,-s,g-.5,s,s,g+t,'b');use(k,T1);bx(k,-s-.06,-s-.06,g+t,s+.06,s+.06,g+t+.1,'');k.face([[-s,-s,g+t+.1],[s,-s,g+t+.1],[0,0,g+t+.34]]);k.face([[s,-s,g+t+.1],[s,s,g+t+.1],[0,0,g+t+.34]]);k.face([[s,s,g+t+.1],[-s,s,g+t+.1],[0,0,g+t+.34]]);k.face([[-s,s,g+t+.1],[-s,-s,g+t+.1],[0,0,g+t+.34]])}))}
  for(const P of LOWWALL)for(let i=1;i<P.length;i++){const [x,y]=P[i-1],[u,v]=P[i],n=max(1,round(hypot(u-x,v-y)/3.6));for(let c=0;c<n;c++){const m=t=>[mix(x,u,t),mix(y,v,t)],p=m(c/n),o=m((c+1)/n),g=max(h(...p),h(...o));k.piece({},()=>k.side(...p,...o,0,L=>{use(k,W);bx(k,-.05,-.12,g-.9,L+.05,.12,g+.82,'b');use(k,T1);bx(k,-.05,-.17,g+.82,L+.05,.17,g+.92,'')}));if(!(P===LOWWALL[1]&&i===8&&!c))pier(...p,.19,1.1)}}
  pier(...LOWWALL[0][2],.24,1.5);pier(...LOWWALL[1][0],.24,1.5);pier(...LOWWALL[1][17],.19,1.1);pier(-4.7,-65.4,.32,2.3)})
 // the thicket, a few small trees over it, a palm in the yard
 const plant=q.town.ctx.plant;if(!plant)return;const r=rng(1933),to=GONE[0],P=[[-41.4,-84.4],[-33.2,-80],[-26,-75.8],[-14,-72.2],[-9.6,-70.6],[-7,-67.6],[-7,-64.4],[-10,-61.2],[-16,-59],[-27,-58],[-45,-57],[-49.6,-62.6],[-35,-70.2],[-34.6,-72.8]]
 for(let x=-50;x<-5;x+=2.15)for(let y=-86;y<-56;y+=2.15){const u=x+r.range(-.7,.7),v=y+r.range(-.7,.7);if(!inside(P,u,v)||r()<.14)continue;plant(r()<.72?'shrub':r()<.6?'brush':'fern',u,v,h(u,v)-.05,{s:r.range(1.05,1.6),rot:r()*360,v:floor(r()*4),from:-2,to})}
 for(const [x,y,s] of [[-30.5,-73.6,.52],[-22,-66.5,.6],[-37,-62.4,.58],[-15.4,-68.4,.42]])plant('tree',x,y,h(x,y)-.05,{s,rot:r()*360,v:floor(r()*4),from:-2,to});plant('palm',-60.5,-68.8,h(-60.5,-68.8)-.05,{s:1.3,rot:40,from:-2,to})
}
// White flats of the late 1940s on the corner: corner windows, a recessed balcony with small windows, a column of portholes.
function portholes(q){
 const r=[[-27.2,-77.9],[-4.1,-64.9],[-6.6,-60.7],[-13.2,-58],[-33.3,-67]],w=C('stucco','#d9d7cf'),t=C('stucco','#e4e2da'),S={ring:r,base:.95+.05,fh:3.15,n:4,from:[1946,1948.2],to:[1969.6,1970.4],wall:w,low:C('stucco','#b7b1a3'),sill:.85,head:2.45,fc:C('paint','#d9d8d0'),glass:'old',tint:OLDGLASS,lw:.75,sillc:t,ac:0,bal:w,par:.95,lip:.12,cope:t,attic:{w:3.4,d:3,h:2.4,tanks:1},works:1}
 const thinrail={d:1.5,guard:'bars',n:4};S.cols={0:[[.7,1.7,'w',{n:2}],[4.7,7.4,'w',{n:4}],[7.6,12,'r',thinrail],[12.2,15,'w',{n:4}],[17.6,19.2,'w',{n:2}],[20.4,21.2,'s'],[24.9,26.4,'w',{n:2}]],1:[[.1,1.6,'w',{n:2}],[2.8,4.2]],2:[[1,2.8],[4,5.6]],3:[[2,3.6],[6,7,'s'],[9,10.6],[13,14,'s'],[16,17.6],[19.4,21]],4:[[1.2,2.8],[5,6,'s'],[8.6,10.2]]}
 S.more=(k,E,top)=>k.side(...E[0].a,...E[0].b,0,()=>{for(const x of [20.2,21.5])k.piece({birth:.9},()=>pipe(k,x,1,top,C('iron','#a7a297'),.055))
  for(let j=1;j<4;j++)k.piece({},()=>{const c=[23.2,1+j*3.15+1.65],N=16,at=(i,a,y)=>[c[0]+cos(i/N*2*PI)*a,y,c[1]+sin(i/N*2*PI)*a];use(k,t);for(let i=0;i<N;i++){k.face([at(i,.5,-.09),at(i+1,.5,-.09),at(i+1,.66,-.09),at(i,.66,-.09)].reverse());k.face([at(i,.66,-.09),at(i+1,.66,-.09),at(i+1,.66,0),at(i,.66,0)].reverse());k.face([at(i,.5,-.02),at(i+1,.5,-.02),at(i+1,.5,-.09),at(i,.5,-.09)].reverse())}
   k.face(Array.from({length:N},(_,i)=>at(i,.51,-.012)),{batch:k.glassB,mat:GL.old,tint:OLDGLASS,seed:k.rand(),uv:Array.from({length:N},(_,i)=>[1.8+cos(i/N*2*PI)*.5,1.65+sin(i/N*2*PI)*.5])});use(k,S.fc);thin(k,c[0]-.02,-.04,c[1]-.5,c[0]+.02,-.014,c[1]+.5,'k');thin(k,c[0]-.5,-.04,c[1]-.02,c[0]+.5,-.014,c[1]+.02,'k')})
  use(k,w);for(let j=1;j<4;j++)k.piece({},()=>bx(k,7.4,-.55,1+j*3.15-.12,12.2,0,1+j*3.15+.02,'k'))})
 house(q,S)
 // white corner block with rounded balconies and shops, and the narrow link between the two
 const c=C('stucco','#d6d3ca'),r2=rect(-42,-86.2,-30.3,-79.7,12);house(q,{ring:r2,base:4.1,fh:3.15,n:5,from:[1948,1950],to:[1993.4,1994.3],wall:c,sill:.85,head:2.4,fc:C('paint','#cfcec6'),glass:'old',tint:OLDGLASS,ac:.25,split:.1,sillc:t,bal:c,par:.95,lip:.16,cope:t,shopo:{old:true},shop:{0:[['open',0],['shut',2],['open',5]],3:[['shut',3],['wall'],['door']]},works:1,
  cols:{0:[[1.1,2.2,'w',{n:2}],[3.3,4.4,'w',{n:2}],[5.6,6.7,'w',{n:2}],[7.2,11.1,'p',{out:1,n:5}],[11.8,12.5,'s']],3:[[1,2.2],[3.6,4.8],[6.6,7.4,'s'],[9,10.6]],1:[],2:[[1.4,2.8],[5,6,'s'],[8,9.4]]},attic:0,
  more:(k,E,top)=>{const P=shrink(r2,1.7);k.piece({birth:.92},()=>edges(P).forEach(e=>k.side(...e.a,...e.b,0,L=>storey(k,L,top,2.8,row(.4,L-.4,max(1,round(L/2.6)),1.6),{...S,wall:c,ac:0}))));use(k,t);k.piece({birth:.94},()=>k.sweep([[0,2.7],[.5,2.9],[.62,3.02],[.5,3.16],[0,3.3],[-.5,3.3]],P,top,{closed:true}));use(k,GRAVEL);k.piece({birth:.94},()=>k.prism(P,top+2.8,top+3.05,{sides:false}))}})
 house(q,{ring:rect(-30.3,-79.7,-27.4,-78.1,9),base:3.9,fh:3.15,n:3,from:[1948,1950],to:[1993.4,1994.3],wall:c,sill:.85,head:2.4,fc:C('paint','#cfcec6'),glass:'old',tint:OLDGLASS,ac:.2,guard:'bars',par:.9,attic:0,shopo:{old:true},shop:{0:[['open',1]]},cols:{0:[[.3,3,'p',{out:.9,guard:'bars'}]],1:[],3:[]}})
}
// ---- 6. every other plot. Today's house: survey number, years of building, façade style, colour, storeys, shops, what carries it.
// Years without a source are estimates from height, plan and style; the ones known from registers and listings are 92398, 254574 and 307678.
const TODAY=`
92457 1971 1973 composite cbbfae 14 1|212834 1957.4 1959 tonglau c9c2b0 7 1|212833 1958 1959.6 tonglau c3c6bb 7 1|213060 1961.4 1963 tonglau c8bfb0 6 1|231233 1984 1985 villa cfcabd 2 0|84417 1979.6 1981.4 composite cfc8bb 7 1
234906 1963 1964 podium b8b1a3 2 1|127570 1963 1964 podium b8b1a3 2 1|212835 1964 1966 composite c3bdae 8 1|213055 1959.6 1961 tonglau bcc0b4 6 1|258413 1979.4 1981 podium 8d8177 2 1|255341 1980 1982.4 tower c0b1a0 21 0
234097 1969 1970 podium b5ae9f 1 1|213058 1958.4 1960 tonglau c6bda9 7 1|236080 1961 1961.8 blank b2ab9c 1 0|213066 1961 1962.6 tonglau c9c3b6 7 1|92458 1965.4 1967 composite c0b9aa 9 1|317726 1987.6 1989.4 podium a39a8d 2 0|317727 1988.4 1991 tower cdc7bf 25 0
164088 1984 1985.6 podium a59a8b 2 0|255556 1984.6 1987 tower c8b6a3 22 0|213061 1959.4 1961 tonglau c5c1b2 7 1|213056 1967 1968.6 composite c4b8a5 7 1|212824 1958.8 1960.2 tonglau c7c0ae 7 1|92398 1973.2 1975.4 estate c9b9a3 16 1
213062 1973 1974.8 composite bfb8a8 9 1|229557 1959.4 1961 tonglau bfc2b6 7 1|163878 1960 1962 blank cfcabf 4 0|161068 1960 1962 blank cfcabf 4 0|164090 1981.4 1983 podium a99d8f 2 0|255744 1981.4 1983 podium a99d8f 2 0
235691 1976 1977 podium 9b9184 1 0|255741 1981.8 1984.4 tower cbbba8 23 0|255554 1976.6 1978 blank b6ad9e 1 0|213063 1974 1976 composite c6bcaa 10 1|255549 1976.4 1979 tower cfc9bb 24 0|145314 1985.4 1987.6 tower bfae9d 19 0
256369 1985 1986.4 podium 9c9084 4 1|164085 1972 1973 podium a89e8f 2 0|92400 1986.4 1988.8 tower cdbcab 26 1|212827 1961.4 1963 composite c4bdad 9 1|253289 1964 1966 composite c9c3b4 4 0|93645 1975 1977 luxury cbc0ae 6 0
255553 1974.4 1976.4 composite c9c0b0 12 0|253491 1983.6 1986 tower d3d2cc 18 0|258588 1981 1982.4 podium a99d8f 2 0|236348 1974 1975 podium 9d9385 1 0|161067 1983 1984.4 podium b9b4a8 1 0|307678 1963.4 1965 slab c9c4b7 11 0
255740 1969 1971 composite c7c0b0 9 0|73573 1987.4 1990 tower cbb9a8 24 0|161069 1972.4 1974.6 slab c4c1b6 13 0|109209 1972 1974 luxury c6b9a6 5 0|224985 1990 1991 podium b0a698 2 0|254574 1989.6 1992 tower cfc3b3 26 0
1194 1983.6 1986 luxury cdbfae 7 0|236363 1987 1989 luxury c6b7a5 4 0|253485 1987.6 1990 luxury cdc2b2 4 0|209046 1970 1971 blank c9c7bf 1 0|209055 1970 1971 blank c9c7bf 1 0
301529 1964.4 1966 composite cdc7b8 5 0|213298 1967.4 1969 composite c9bfac 5 0|213300 1969.6 1971.4 composite cfcabf 6 0|213302 1962.6 1964.4 composite cbc3b2 5 0|87768 1970 1971.8 composite c8c0b1 5 0|73574 1974.6 1976.4 composite ccc4b5 5 0|93572 1966 1967.6 composite c5beb0 5 0`.trim().split(/[|\n]/).map(l=>l.split(' '))
function plots(town,back,hill){
 const h=town.height,free=e=>[3,6.5].every(d=>[.25,.75].every(t=>{const x=mix(e.a[0],e.b[0],t)+e.nx*d,y=mix(e.a[1],e.b[1],t)+e.ny*d;return !town.all.some(b=>inside(b.r,x,y))})),R=rng(97)
 for(const [id,y0,y1,style,col,n,shop] of TODAY){
  const r=ring(id),z0=B[id][1]-8.1,top=topOf(id),gr=r.map(p=>h(...p)),lo=min(...gr),hi=max(...gr),up2=+y0,q=r[0][1]>-28&&r[0][0]>-125?hill:back,stacked=z0>hi+1.4,base=stacked?z0:max(hi+.2,min(z0,hi+2)),fh=(top-1-base)/n,c='#'+col,S={wall:C('paintwall',c),cope:C('paintwall',c),lip:.08}
  const up=during([up2,+y1]);q.add({up,z0:base,z1:top+3},(k,w)=>{w.block(r,lo-.6,base,top-1,fh,style,c,{shop:shop==='1'?1:0,ac:1,seed:k.rand(),open:.7});roofline(k,r,top-1,.95,S);attic(k,r,top-1,S,{w:n>12?4.2:3.2,d:n>12?3.8:2.8,h:n>12?3.6:2.4,tanks:n>5?2:1,lift:n>7?1:0})
   if(shop==='1')edges(r).forEach(e=>{if(e.L>5&&free(e))k.side(...e.a,...e.b,0,L=>boards(q,k,L,base+fh-1,R))})
   if((style==='tower'||style==='luxury')&&n>9)balconies(k,edges(r).filter(e=>e.L>4.4&&free(e)).slice(0,3),base,fh,+n,C('paintwall',c))})
  if(n>6&&!stacked||n>12)works(q,{r,foot:stacked?z0:lo-.4,base:base+fh,fh:fh*2,n:floor((n-1)/2),I:up,S})
  // before: three-storey rows of about 1930 on the streets laid out over the old village
  if(stacked||z0>10||+n<3&&shop!=='1'||id==='231233'||id==='92398'&&0)continue;const E=edges(r).filter(e=>e.L>5&&free(e)).sort((a,b)=>b.L-a.L)[0];if(!E)continue
  const from=1928.4+R()*2.4;row3(q,E,min(13.5,(r.length>4?.8:.98)*depthBehind(r,E)),{from:[from,from+1.3],to:[up2-1.3,up2-.4],R})
 }
}
// How far a plot reaches behind one of its fronts.
const depthBehind=(r,e)=>max(...r.map(p=>-((p[0]-e.a[0])*e.nx+(p[1]-e.a[1])*e.ny)))
// Shop boards above the awnings of a street the camera only sees from afar.
function boards(q,k,L,z,R){const n=max(1,round(L/3.4)),w=L/n;k.piece({birth:.9},()=>{for(let i=0;i<n;i++){if(R()<.16)continue;const t=TRADES[floor(R()*TRADES.length)],o=.12+R()*.25;use(k,C('panel',t[2]));bx(k,i*w+.12,-o,z,(i+1)*w-.12,0,z+.8,'k');letters(k,q.town.signs.now[TRADES.indexOf(t)],i*w+.2,(i+1)*w-.2,z+.05,z+.75,-o-.02,.6)}use(k,C('panel','#8b8f90'));bx(k,0,-1.3,z-.22,L,0,z-.12,'k')});if(k.rand()<.6)blade(q,k,L*(.2+.6*R()),z+1.3,2.4,floor(R()*6))}
function balconies(k,E,base,fh,n,c){for(const e of E)k.side(...e.a,...e.b,0,L=>{const w=min(3,L*.4),x=L*.5-w/2;for(let j=1;j<n;j+=1)k.piece({},()=>{const z=base+j*fh;use(k,c);bx(k,x,-1,z-.12,x+w,0,z,'k');bx(k,x,-1,z,x+w,-.9,z+1,'b');bx(k,x,-.9,z,x+.1,0,z+1,'bkf');bx(k,x+w-.1,-.9,z,x+w,0,z+1,'bkf')})})}
// Row of tenements drawn mostly by the façade shader, with party walls, stair hoods or tiled roofs modelled.
function row3(q,e,d,{from,to,fl=3,fh=3.75,R,base,wall,roof,front='verandah'}){
 const n=max(1,round(e.L/5)),h=q.town.height,r=rect(...e.a,...e.b,d),gr=r.map(p=>h(...p)),b=base??max(...gr)+.25,lo=min(...gr,b)-.5,top=b+fl*fh,c=wall||['#d3cbb6','#c9bb9c','#d6d0c0','#c7b8a2','#cfc6b4','#bfae8f'][floor(R()*6)],kind=roof||(R()<.45?'tile':'flat'),W=C('limewash',c),S={wall:W,cope:C('limewash','#ddd7c8'),lip:.12,roof:GRAVEL}
 return q.add({up:during(from),down:to&&during(to),z0:lo,z1:top+3},(k,w)=>{w.block(r,lo,b,top,fh,front,c,{only:[0],roof:0,ac:0,seed:R()*.8});w.block(r,lo,b,top,fh,'blank',c,{only:[1,3],roof:0,ac:0,seed:.2});w.block(r,lo,b,top,fh,'tonglau',c,{only:[2],roof:0,ac:0,seed:R()*.8})
  k.side(...e.a,...e.b,0,L=>{use(k,W);for(let i=0;i<=n;i++)k.piece({birth:.84},()=>bx(k,max(0,i*L/n-.18),-.14,b,min(L,i*L/n+.18),0,top+.3,'kb'));for(let j=1;j<=fl;j++)k.piece({},()=>{use(k,S.cope);bx(k,-.05,-.16,b+j*fh-.14,L+.05,0,b+j*fh+.08,'k')});oldRoof(k,L,d,top,n,kind,S,.95,r)})})
}
// ---- 7. earlier years, plot by plot
function before(town,south,hill,back){
 const h=town.height,R=rng(1922)
 // low tiled houses of Wong Nai Chung village behind the terrace; they went row by row in 1923-28. The fields to the west belong to the city model.
 {const V=[[-108,-60],[-130,-95],[-124,-131],[-106,-134],[-95,-104],[-85,-74],[-90,-60]],ux=.9685,uy=-.249,ways=[];for(const w of town.ctx.city.roads)if(!w.level&&w.cls<4)for(let i=2;i<w.pts.length;i+=2){const [a,b,c,d]=w.pts.slice(i-2,i+2);if(abs(a+105)<70&&abs(b+95)<70)ways.push([a,b,c-a,d-b,w.w/2+.5])}
  const free=(x,y)=>inside(V,x,y)&&!ways.some(([a,b,c,d,w])=>{const t=sat(((x-a)*c+(y-b)*d)/(c*c+d*d||1));return hypot(x-a-c*t,y-b-d*t)<w}),rows=[[],[],[],[]];let i=0
  for(let v=-52;v<52;v+=9.3)for(let u=-34;u<34;){const n=2+floor(R()*3),w=n*4.1,x=-107+ux*u-uy*v,y=-97+uy*u+ux*v;if([[0,0],[w/2,0],[w,0],[w,7.4],[w/2,7.4],[0,7.4]].every(([a,b])=>free(x+ux*a-uy*b,y+uy*a+ux*b))){rows[i%4].push([x,y,w,i++]);u+=w+1.2+R()*1.6}else u+=.6}
  rows.forEach((list,g)=>list.length&&back.add({up:[-2,-1],down:during([1923.4+g*1.1,1924+g*1.2]),z0:0,z1:14},k=>{for(const [x,y,w,j] of list)hut(k,x,y,h(x+ux*w/2,y+uy*w/2)+.1,-14.4,w,7.4,3+R()*.5,j)}))}
 // the terrace of about 1915 along the tram road: four storeys, arches on the top one, pulled down house by house
 const A15={d:14,fl:4,fh:3.75,base:2,arch:[3],bays:3,guard:'turned',steps:1,up:[-2,-1],wall:'#d9d4c6',par:1.4,deep:1.9,low:'#8f897d'},row15=[[[-52.3,-101.7],[-46.3,-90.5],2,[1978.4,1979.6]],[[-58.3,-112.9],[-52.3,-101.7],2,[1955.4,1957.4]],[[-62.9,-117.9],[-59.8,-112.2],1,[1963,1964]],[[-67.3,-130],[-61.3,-118.8],2,[1964.6,1965.8]],[[-73.3,-141.3],[-67.3,-130],2,[1961.8,1962.8]],[[-76.3,-147.1],[-73.3,-141.3],1,[1987,1988]],[[-79.3,-152.7],[-76.3,-147.1],1,[1959,1960]],[[-82,-158],[-79.3,-152.7],1,[1958,1959]]]
 row15.forEach(([a,b,n,to],i)=>verandahs(south,{...A15,a,b,n,to,ped:i===3,side:[i?'blank':'villa',row15[i+1]?'blank':'villa'],wall:['#d9d4c6','#d2ccba','#dcd8cc','#d5cdb8'][i%4],shop:0}))
 // corner of Shan Kwong Road: a pair of white houses until 1945-46, then white flats
 whiteCorner(south);portholes(south);for(let i=0;i<3;i++)R() // the rows below keep their colours
 // Shan Kwong Road: garden villas, three-storey houses of about 1930, then the white blocks of 1958
 const E=(id,i)=>edges(ring(id))[i],inset=(e,d,a=0,b=0)=>{const t=[e.a[0]-e.nx*d,e.a[1]-e.ny*d],u=[e.b[0]-e.nx*d,e.b[1]-e.ny*d],x=(u[0]-t[0])/e.L,y=(u[1]-t[1])/e.L;return {a:[t[0]+x*a,t[1]+y*a],b:[u[0]-x*b,u[1]-y*b],nx:e.nx,ny:e.ny,L:e.L-a-b}}
 {const e=inset(E('231063',3),1.5,1,1);verandahs(hill,{...e,n:4,d:12,fl:3,fh:3.8,base:4.6,arch:[2],bays:1,guard:'solid',from:[1928.6,1930.2],to:[1972,1973.2],roof:'flat',side:'villa',shop:1,wall:'#d4cab2',low:'#8b8578'})}
 // the white house at the corner of Village Road, behind the trees at the left edge of the garden view of 1931: cornice at 19.1, a storey set back above
 {const a=[-75.6,-38.4],b=[-69.4,-31],pt=(s,t)=>[a[0]+.642*s-.767*t,a[1]+.767*s+.642*t],o={from:[1924,1925.4],to:[1976.4,1977.6]};verandahs(hill,{...o,a,b,n:2,d:20,fl:3,fh:3.9,base:7.4,bays:1,guard:'solid',wall:'#dcd8cd',par:1.8,low:'#a39c8e',side:'tonglau',arch:[]})
  const r=[pt(1,2.4),pt(8.8,2.4),pt(8.8,16),pt(1,16)];hill.add({up:during([1925.3,1925.8]),down:during([1976.4,1976.7]),z0:18,z1:24},(k,w)=>{w.block(r,19,19.2,22.9,3.7,'villa','#dcd8cd',{ac:0,seed:.4,roof:0});roofline(k,r,22.9,.4,{wall:C('limewash','#dcd8cd'),lip:.3})})}
 {villa(hill,{x:-113.5,y:-25,deg:-40,w:12,d:10.5,fl:2,from:[1908,1910],to:[1954.6,1955.6],wall:'#d8cfb8'})
  const block=(r,n,from,to,base,c,fh=3.07)=>{const top=base+n*fh;hill.add({up:during(from),down:during(to),z0:base-3,z1:top+3},(k,w)=>{const S={wall:C('stucco',c),lip:.2};w.block(r,min(...r.map(p=>h(...p)))-.6,base,top,fh,'slab',c,{ac:.25,seed:.31});roofline(k,r,top,1,S);attic(k,r,top,S,{w:5,d:4,h:3,tanks:2});edges(r).forEach(e=>{if(e.L>8)k.side(...e.a,...e.b,0,L=>{for(let j=1;j<n;j++)for(const x of [L*.16,L*.62])k.piece({},()=>{const z=base+j*fh;use(k,S.wall);bx(k,x,-1.05,z-.12,x+3.4,0,z,'k');bx(k,x,-1.05,z,x+3.4,-.95,z+.95,'b')})})})});works(hill,{r,foot:base-2,base:base+fh,fh:fh*2,n:floor((n-1)/2),I:during(from),S:{}})}
  const B0=[[-112.6,-28.3],[-99.4,-29.9],[-88.4,-19.3],[-97.6,-10.4]],B1=[[-111,-26.6],[-89,-19],[-97.6,-10.4],[-104.5,-18.2]];block(B0,12,[1955,1957],[1989,1990.2],7.2,'#d9d8d2');block(B1,2,[1955.6,1957.2],[1988.8,1989.6],44.2,'#d9d8d2');block([[-130.6,-14.2],[-121,-22.8],[-110,-12],[-119.6,-3.4]],11,[1954.6,1956.6],[1968.6,1969.6],8.9,'#d6d4cc')}
 // two villas between the hospital and the road: trees in the views of about 1920 and 1924, hidden in all later ones, so their years are a guess
 villa(hill,{x:-63.4,y:-15.6,deg:41,w:12.5,d:11,fl:2,from:[1928.6,1929.8],to:[1974.8,1976],base:6.6,arch:1,wall:'#dad2bd'});villa(hill,{x:-71,y:-4.6,deg:41,w:15,d:11.5,fl:2,from:[1929,1930.2],to:[1971.8,1973],base:8.8,wall:'#d5cdb9',tile:'#7c5140'})
 {const e=inset(E('317725',1),1.5,.5,.5),f=inset(E('317725',4),2,2,2);for(const [g,b,to] of [[e,7.4,1954],[f,8.6,1968]])row3(hill,g,12.5,{from:[1929,1930.6],to:[to,to+1],R,base:b,wall:'#d2c8b2'})}
 {const e=inset(E('92459',2),1,.3,.3);row3(back,e,13,{from:[1929.6,1930.8],to:[1982.8,1983.8],R,base:6.2});const g=inset(E('212837',6),.6,.2,.2);verandahs(hill,{...g,n:3,d:11,fl:3,fh:3.8,base:4.6,bays:1,guard:'solid',from:[1929,1930.4],to:[1963.6,1964.8],shop:1,wall:'#cdbf9f',roof:'tile'})}
 // Fung Fai Terrace: the lower row of 1924 behind its balustrade, the upper row a few years later
 platform(hill,LOWER,LEVELS.lower,{up:during([1922.6,1923.5]),rail:[3,0],top:'paver'});platform(hill,UPPER,LEVELS.upper,{up:during([1922.8,1923.8]),rail:[],top:'concrete',colour:'#8d897e'})
 ;[['213067',[1977,1978]],['213301',[1977.4,1978.4]],['213299',[1972,1973]],['73574',[1973.2,1974.4]],['93572',[1964.6,1965.8]]].forEach(([id,to],i)=>{const r=ring(id),e=edges(r),f=id==='73574'?e[0]:id==='93572'?null:e[0],g=f||{a:[-127.5,57],b:[-120.4,48.7]},a=[g.a[0],g.a[1]],b=[g.b[0],g.b[1]]
  verandahs(hill,{a,b,n:2,d:id==='73574'?19:19.4,fl:3,fh:3.85,base:12.5+(i&1?.35:0),bays:1,arch:i?[]:[0],guard:'turned',from:[1922.9+i*.12,1923.9+i*.15],to,wall:i&1?'#e2dfd5':'#dedacd',side:'villa',rear:'villa',par:1.2,deep:1.8})})
 ;[['301528',1,1926,0],['301527',10,1926.4,0],['301529',1,1926.8,1963],['213298',2,1927.2,1966],['213300',3,1927.6,1968.2],['213302',6,1928,1961.2],['213303',11,1928.4,0],['73576',11,1928.8,0],['87768',3,1929.2,1968.8]].forEach(([id,i,y,to],j)=>{const e=E(id,i);verandahs(hill,{a:e.a,b:e.b,n:id==='213302'?2:1,d:to?22.5:21.4,fl:3,fh:3.76,base:21.1,foot:20.4,bays:2,glazed:j%3===1?[1,2]:j%3===2?[2]:[1],guard:'solid',from:[y,y+1.5],to:to&&[to,to+1],wall:j&1?'#d8d2c2':'#dcd7ca',side:j%8?'blank':'villa',par:1,deep:1.7})})
 lungTsim(hill);knoll(hill)
}
// People before the shops and doors: plot, side, place along it, who, how far turned from the street, from and until when.
const FOLK=[['231234',0,.3,'amah',60,-1,2.6],['231234',0,.7,'coolie',-20,-1,2.4],['212828',3,.5,'visitor1920',90,-1,1.9],['212826',5,.4,'visitor1950',-60,2.3,3.3],['231234',0,.5,'visitor1950',100,2.5,3.35],['212830',0,.35,'visitor1950',170,2.45,3.2],['212830',0,.44,'amah',-10,2.45,3.3],
 ['212830',0,.3,'visitor2000',185,4,9],['212830',0,.37,'visitor2000',5,4,9],['212830',6,.5,'visitor2000',95,5,9],['231234',0,.35,'visitor2000',180,4.2,9],['231234',0,.62,'worker2000',10,4.2,9],['235670',1,.7,'visitor2000',70,4.7,9],['212828',3,.4,'visitor2000',120,4,9]]
// ---- build
export function build(ctx){
 const {engine,height,detail=1,signs}=ctx,own=new Set(Object.values(RING)),RIDGE=['176830','175933','176825','176385','103409'],t0=Date.now()
 const town={ctx,height,detail,signs:lettering(signs),sets:[],lamps:[],all:near(Object.keys(B).filter(id=>!own.has(ring(id))&&!RIDGE.includes(id)))}
 const south=new Quarter(town,'south row',701),hill=new Quarter(town,'hill road',702),back=new Quarter(town,'back streets',703),Q=[south,hill,back]
 cornerHouse(south);pinkTower(south);southRow(south);hillRoad(hill);plots(town,back,hill);before(town,south,hill,back)
 for(const [id,i,t,kind,turn,from,to] of FOLK){const e=edges(ring(id))[i],x=mix(e.a[0],e.b[0],t)+e.nx*1.7,y=mix(e.a[1],e.b[1],t)+e.ny*1.7;ctx.person?.(kind,x,y,height(x,y)+.15,{face:atan2(e.ny,e.nx)*180/PI+turn,from,to})}
 const sets=town.sets,n=sets.length,data=new Float32Array(n*4),tex=new T.DataTexture(data,n,1,T.RGBAFormat,T.FloatType),work=U(tex),group=new T.Group();tex.needsUpdate=true;group.name='neighbours';engine.scene.add(group);for(const q of Q)q.finish(engine,work,group)
 let last=NaN
 function update({p}){
  if(p===last)return;last=p;for(const s of sets){const a=span(p,s.up),b=s.down?span(p,s.down):0,live=a>0&&b<1,o=s.id*4;data[o]=a;data[o+1]=b;data[o+2]=s.paint?span(p,s.paint[0])+(s.swap[1]?span(p,s.paint[1]):0):0;if(live!==s.live){s.live=live;s.q.dirty=true}}
  tex.needsUpdate=true;for(const q of Q)if(q.dirty)q.pack()
 }
 update({p:8});const at=(x,y,z)=>[x,y,z]
 return {name:'neighbours',tris:Q.reduce((n,q)=>n+q.meshes.reduce((m,a)=>m+a.all.length/3,0),0),lights:town.lamps,update,group,sets,shown:()=>Q.reduce((n,q)=>n+q.shown,0),ms:Date.now()-t0,
  // the platforms of the hillside terraces, where people and trees stand higher than the slope
  level(x,y,p){if(p<.36)return undefined;const w=WHEN.lungTsim.out;if(p<w[0]&&inside(KNEE,x,y))return LEVELS.knee;if(inside(UPPER,x,y))return LEVELS.upper;if(inside(LOWER,x,y))return LEVELS.lower;return undefined},
  anchors:{corner:at(-8,-69,6),cowBoard:at(-7.4,-65.6,4.2),canopy:at(-8,-60,8),pinkTower:at(-38,-73,50),portholes:at(-9,-68,10),lungTsim:at(-33,20,28),fungFai:at(-86,10,18),blueOrange:at(-55,-107,24),shanKwongRoad:at(-60,-46,5)}}
}
