// The foot of the Li Shu Pui Block: drop-off, entrance halls, forecourt walls, terrace and glass link (1991, renewed 2008),
// and Phase Two on the slope behind (1998-2000).
//
// Almost everything here is written in the tower's own frame: u runs along the main face from the corner column, v runs
// into the building, z is the site level. Levels and joints were read from street-level photographs of 2009-2026 with
// solved cameras; the state of 1991-2007 comes from the 1993 aerial photograph and two views from the street of 1 July 2006 and
// 13 August 2008. Phase Two and the foot of the tower toward it were measured in today's aerial views, two at a time.
import {T,PI,sin,cos,min,max,hypot,mix,sat,rng} from '../engine/util.js'
import {fxMaterial} from '../engine/fx.js'
import {tone} from '../engine/kit.js'
import {coated} from './tower3.js'
import * as WALL from './fittings.js'
import * as ROOF from './rooftop.js'
import * as DOOR from './furnish.js'
const OX=-37.69,OY=-30.31,DEG=41,CA=cos(DEG*PI/180),SA=sin(DEG*PI/180)
const toF=(x,y)=>{const a=x-OX,b=y-OY;return [a*CA+b*SA,b*CA-a*SA]}
const toS=(u,v)=>[OX+u*CA-v*SA,OY+u*SA+v*CA]
const inF=(k,fn)=>k.frame(OX,OY,0,DEG,fn)
const arc=(cx,cy,r,a0,a1,n)=>Array.from({length:n+1},(_,i)=>{const a=(a0+(a1-a0)*i/n)*PI/180;return [cx+r*cos(a),cy+r*sin(a)]})
const site2f=l=>l.map(p=>toF(...p))
// Smooth line through measured points.
const curve=(p,n)=>{const o=[],N=p.length-1;for(let i=0;i<N;i++){const a=p[max(0,i-1)],b=p[i],c=p[i+1],d=p[min(N,i+2)];for(let j=0;j<n;j++){const t=j/n,q=k=>.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(3*b[k]-a[k]-3*c[k]+d[k])*t*t*t);o.push([q(0),q(1)])}}o.push(p[N]);return o}
// Path moved sideways: positive to the right of its direction, which is outwards on a counter-clockwise footprint.
const shift=(path,d)=>path.map((p,i)=>{const a=path[max(0,i-1)],b=path[min(path.length-1,i+1)],q=[p[0]-a[0],p[1]-a[1]],r=[b[0]-p[0],b[1]-p[1]],n=v=>{const l=hypot(...v);return l<1e-6?null:[v[1]/l,-v[0]/l]},m=n(q)||n(r),o=n(r)||m;let x=m[0]+o[0],y=m[1]+o[1];const l=hypot(x,y)||1;x/=l;y/=l;const k=d/max(.35,x*m[0]+y*m[1]);return [p[0]+x*k,p[1]+y*k]})
// A path that can be walked by distance: returns the point and the heading in degrees.
const trail=path=>{const s=[0];for(let i=1;i<path.length;i++)s.push(s[i-1]+hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]));const L=s[s.length-1]
 return {L,at(d){let i=1;while(i<path.length-1&&s[i]<d)i++;const a=path[i-1],b=path[i],t=(d-s[i-1])/(s[i]-s[i-1]||1);return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,Math.atan2(b[1]-a[1],b[0]-a[0])*180/PI]}}}
const area=r=>{let a=0;for(let i=0;i<r.length;i++){const p=r[i],q=r[(i+1)%r.length];a+=p[0]*q[1]-q[0]*p[1]}return a/2}
// Part of a footprint that falls into one grid cell, so floors and soffits can be laid as separate panels.
function clip(ring,x0,y0,x1,y1){
 let r=ring;for(const [ax,s,v] of [[0,1,x0],[0,-1,x1],[1,1,y0],[1,-1,y1]]){const o=[],n=r.length;for(let i=0;i<n;i++){const a=r[i],b=r[(i+1)%n],p=(a[ax]-v)*s,q=(b[ax]-v)*s;if(p>=0)o.push(a);if((p>0&&q<0)||(p<0&&q>0)){const t=p/(p-q);o.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}}r=o;if(r.length<3)return []}
 return r.filter((p,i)=>{const q=r[(i+1)%r.length];return hypot(p[0]-q[0],p[1]-q[1])>1e-4})
}

// ---- outlines in the tower frame, all counter-clockwise so that outside is on the right
// The left volume over the drop-off, the right volume over the corner column, and the rounded gallery box in front.
const LEFT=[[8.4,19.23],...arc(-2.6,16.28,2.95,90,180,10),...arc(-2.6,8.3,2.95,180,270,10),[7.95,5.36]]
const RIGHT=[[-2.16,5.36],...arc(.65,-.55,2.8,180,270,10),[7.95,-3.35]]
const BOX={x:7.95,y:-5.62,r:2.2,c:[10.15,-3.42],end:24.3,top:18.2}
const DRUM93={x:9.5,y:-5.62,r:2.1,c:[11.6,-3.52],end:24.6}
// Terrace over the main doors and the glazed link behind it (survey 69291), given in site metres.
const TERRACE=site2f(curve([[-15.68,-18.62],[-14.4,-19.6],[-12.6,-21.7],[-10.6,-23.4],[-7.9,-24.7],[-4.6,-25.35],[-1.4,-25.4],[.9,-24.6],[3.4,-23.2],[5.55,-22.02]],4))
const LINK=site2f([[-15.6,-18.7],[-15.35,-19.8],[-12.3,-19.95],[-9.5,-20.1],[-6.4,-20.25],[-2.9,-20.5],[-1.5,-20.25],[-.4,-19.35],[.6,-17.7],[2.1,-14.8],[3.6,-11.9],[4.6,-9.75]])
// The surveyed turning circle passes under this terrace, between its front columns, so the glass front stands back behind it:
// a return beside the arcade, a short length, the door front square to the tower, and a last length up to the desk wall.
const FRONT=[[24.9,-.3],toF(-15.4,-17.9),[28.4,-9],[36.2,-9],[41.9,-7.47]]
// As built in 1991 the canopy swung further back on its way to the Central Block, and one long curve of clear glass closed the hall
// behind it: both traced from photographs of 2006 and August 2008, good to a metre or two. The renewal of 2008 gave them today's lines.
const TERR91=site2f([...curve([[-15.68,-18.62],[-14.4,-19.6],[-12.6,-21.7],[-10.6,-23.4],[-7.9,-24.7],[-4.9,-25.1],[-2.2,-24.35],[.3,-23.05],[4.8,-20.75],[6.7,-19.75],[8.32,-19.3]],4)])
const GLASS91=site2f([[-18.7,-14.2],...curve([[-14.4,-12.75],[-10,-11.2],[-4,-9.1],[1.2,-7.8],[4.9,-9.2],[7.5,-13.8],[10.15,-19.7]],5)]),DOORS91=[4.6,14.6] // and where along it the two doors stand
const HALL91=[[9.05,-.3],...GLASS91,...site2f([[12.2,-20.2],[8.7,-12.2],[3.3,-6.4],[2.9,-1.2],[-17.5,-1.2]]),[34.6,9.4],[9.05,9.4]],THICK91=[[1.2,-9.4],[-10.85,-15.11]],SLIM91=[[-9.26,-22.9],[-2.47,-23.5],[7,-16.4]]
const LANE=curve([[-8.8,-33.9],[-7.4,-27.5],[-5.1,-21.8],[-2,-18.6],[1.3,-17.6],[4.7,-18.2],[7.1,-20.6],[8.4,-24.4],[8.5,-28.3],[7,-31.4]],4) // its centre line, site metres
const PORCH=[[-1.17,-8.46],[5.2,-9.4],[7.6,-14.2],[10.3,-19.8],[10.32,-25.38]] // walls that close the covered lane, site metres
// Outer kerb of the lane as far as the terrace covers it; it swings out round the first column.
const KERB=site2f([1.5,1.55,1.9,2.5,2.95,...Array(15).fill(3.15)].map((d,i)=>shift(LANE,-d)[i+6]))
const POSTS=[[-9.26,-22.9],[-2.47,-23.5],[3.2,-22.1],[-12.9,-20.1]] // slim columns of the terrace today; the first two were read from the 1993 photograph, the others came with the renewal
const WING=[[5.7,-21.95],[8.3,-21.9],[11.7,-27.8],[11.5,-32.5],[13.2,-34.8],[15.4,-34.86],[15.4,-25.6],[8.33,-11.45],[4.95,-9.25]] // site metres
const HALL=[[9.05,-.3],...FRONT,[34.6,1.2],[34.6,9.4],[9.05,9.4]]
const CAVE=[8.95,-2.5,30,11.6] // car park under the hall: u and v from, to
// Foot of the tower where it meets the hillside, just inside the line of its upper walls.
const REAR=[[46.9,-8.1],[52.08,-2.5],[52.24,-1.1],[51.6,.15],[48.95,2.75],[49.76,3.95],[49.7,5.25],[49.05,6.1],[34.2,21.05],[33.1,21.4],[14.4,21.43],[13.3,21.25],[12.6,20.9],[12.15,19.9],[12,18.95],[8.45,18.95]]
const COL={A:[0,18.2],B:[0,9.1],C:[0,0],D:[8.95,0]}
const Z={road:3.9,pave:7.14,deck:7.16,hall:7.2,ceil:12.3,left:12.72,right:15.97,box:12.45,terrace:13.95,link:17.45}
// Pairs of the page's time axis: first works, the 1991 finish, its removal, and the renewal that opened with the new tower.
const WHEN={frame:[3.66,3.9],tile:[3.8,3.98],white:[3.78,3.965],strip:[6.42,6.6],metal:[6.5,6.93],glass:[6.6,6.965],hall:[7.03,7.075],signs:[6.93,6.99],canopy:[7.025,7.045],late:[7.03,7.08],lane:[3.27,3.31],frame2:[4.72,4.94],skin2:[4.79,5]}

// ---- finishes
const TILE='#dcdddc',GREY='#a3a6a8',SOFFIT='#999a99',DARK='#202325',TRIM='#a3a6a8',STEEL='#d6dade'
// Runs fn and stretches the texture on everything it drew.
const uv=(k,su,sv,fn)=>{const B=[k.solid,k.fineB],a=B.map(b=>b.n);fn(k);B.forEach((b,i)=>{for(let j=a[i];j<b.n;j++){b.uv[j*2]*=su;b.uv[j*2+1]*=sv}})}
// White wall tiles are 100 by 50 mm in straight rows; the tile texture has a 50 mm module.
const tiled=(k,fn,c=TILE)=>k.use('walltile',c,()=>uv(k,.5,1,fn))
// Everything drawn in fn takes its turn between a and b, ordered by key (0-1).
const stage=(k,a,b,fn,key)=>{const o=k.auto;k.auto=(x,y,z)=>mix(a,b,sat(key?key(x,y,z):(x+48)/64));fn(k);k.auto=o}
// Free-standing tiled wall along a path with a soldier course on top, as the forecourt walls have.
function tileWall(k,path,z0,z1,{t=.22,back=z0,ends=true,colour=TILE}={}){
 const H=z1-z0,s=.014;k.one(()=>k.use('walltile',colour,()=>{
  uv(k,.5,1,()=>{k.sweep([[0,0],[0,H-.1]],path,z0,{ends:false});k.sweep([[-s,H],[s-t,H]],path,z0,{ends:false});k.sweep([[s-t,H],[-t,H-s],[-t,back-z0]],path,z0,{ends:false})})
  uv(k,1,.5,()=>k.sweep([[0,H-.1],[0,H-s],[-s,H]],path,z0,{ends:false}))
  if(ends)for(const e of [0,1]){const n=path.length-1,p=path[e?n:0],q=path[e?n-1:1],l=hypot(q[0]-p[0],q[1]-p[1]),x=(e?-1:1)*(q[1]-p[1])/l,y=(e?1:-1)*(q[0]-p[0])/l,a=[p[0]-x*t,p[1]-y*t],[g,h]=e?[p,a]:[a,p];uv(k,.5,1,()=>k.face([[...g,z0],[...h,z0],[...h,z1],[...g,z1]]))}}))
}
// Upright plate cut to an outline of [x,z] points (counter-clockwise from the front) between depths y0 and y1.
function plate(k,ring,y0,y1){k.one(()=>{
 const q=ring.map(p=>new T.Vector2(p[0],p[1]));for(const t of T.ShapeUtils.triangulateShape(q,[])){let [a,b,c]=t.map(i=>ring[i]);if((b[0]-a[0])*(c[1]-a[1])<(b[1]-a[1])*(c[0]-a[0]))[b,c]=[c,b];k.face([a,b,c].map(p=>[p[0],y0,p[1]]));k.face([a,c,b].map(p=>[p[0],y1,p[1]]))}
 ring.forEach((a,i)=>{const b=ring[(i+1)%ring.length];k.face([[a[0],y0,a[1]],[a[0],y1,a[1]],[b[0],y1,b[1]],[b[0],y0,b[1]]])})})}
// Floor, ceiling or soffit laid as panels with open joints. up: which side is seen.
function panels(k,ring,z,du,dv,{gap=.01,up=false,u0=0,v0=0,tones,back='#54585a'}={}){
 if(!up)k.use('flat',back,()=>k.prism(ring,z+.04,z+.05,{sides:false,top:false,bottom:true}))
 const X=ring.map(p=>p[0]),Y=ring.map(p=>p[1]),i0=Math.floor((min(...X)-u0)/du),i1=Math.ceil((max(...X)-u0)/du),j0=Math.floor((min(...Y)-v0)/dv),j1=Math.ceil((max(...Y)-v0)/dv),g=gap/2
 for(let i=i0;i<i1;i++)for(let j=j0;j<j1;j++){const x=u0+i*du,y=v0+j*dv,r=clip(ring,x+g,y+g,x+du-g,y+dv-g);if(r.length<3||area(r)<.02)continue
  if(tones)k.mat(null,tones[Math.abs(i*7+j*13+i*j)%tones.length]);k.prism(r,z-.02,z+(up?0:.02),{sides:false,top:up,bottom:!up})}
}
// Flat metal panels with open joints in front of a dark backing; local wall frame of length L.
function cladding(k,L,z0,z1,xs,zs,{g=.012,t=.035,tones=[GREY],mat='panel',hole}={}){
 const X=[0,...xs.filter(x=>x>.05&&x<L-.05),L],H=[z0,...zs.filter(z=>z>z0+.05&&z<z1-.05),z1]
 for(let j=0;j<H.length-1;j++)for(let i=0;i<X.length-1;i++){const a=X[i],b=X[i+1],c=H[j],d=H[j+1],back=(y=t)=>k.use('flat',DARK,()=>k.face([[a,y,c],[b,y,c],[b,y,d],[a,y,d]])) // the dark of the joints comes with each sheet, or the wall would stand black for months
  if(hole?.((a+b)/2,(c+d)/2)){back(t+.012);continue}
  const tone=tones[Math.floor(k.rand()*tones.length)];k.piece({},()=>{back();k.use(mat,tone,()=>k.box(a+g/2,0,c+g/2,b-g/2,t,d-g/2,'kb'))})}
}
// Round column cased in rolled metal: rings with open joints, two upright seams each, a shadow gap top and bottom.
function casing(k,[u,v],z0,z1,joints,r=.865,seam=237){
 const H=[z0+.07,...joints.filter(z=>z>z0+.2&&z<z1-.2),z1-.06],n=max(8,Math.round(16*k.detail)),d=.4
 for(let i=0;i<H.length-1;i++)k.piece({},()=>{k.use('flat','#17191a',()=>k.cylinder(u,v,i?H[i]:z0,i<H.length-2?H[i+1]:z1,r-.028,r-.028,24,{caps:false}));k.use('satin',STEEL,()=>{for(const a of [seam,seam+180])k.cylinder(u,v,H[i]+.007,H[i+1]-.007,r,r,n,{caps:false,arc:[a+d,a+180-d]})})})
}
// Recessed downlight in a ceiling at z: metal ring, dark throat and a lens that shines after dark.
function spot(k,art,u,v,z,{r=.09,lens=.05,power=0,radius=8,colour=[1,.86,.66],tint='#fff0d2',by,late}={}){
 k.fine(()=>k.piece({},()=>{k.use('alu','#b9bbbb',()=>k.lathe([[r*.7,-.018],[r,-.018],[r+.004,0]],u,v,z,10));const q=(k,s,e,h,c,g)=>k.face([[u-s,v+s,h],[u+s,v+s,h],[u+s,v-s,h],[u-s,v-s,h]],{batch:k.signB,uv:[[e.u0,e.v1],[e.u1,e.v1],[e.u1,e.v0],[e.u0,e.v0]],tint:c,mat:g});q(k,r*.74,art,z-.01,'#1b1d1f',0);if(by)inF(by,()=>by.piece({birth:late?.97:.55},()=>q(by,lens,art,z-.022,tint,255)));else q(k,lens,art,z-.022,tint,255)}))
 if(power)k.lamp(u,v,z-.2,{colour,power,radius})
}
// ---- clear glass
// The kit's façade panes paint a room behind every window. Where a real room is modelled the glass has to be seen through,
// so these panes are drawn after the scene: reflections of the surroundings, a little green in the body, nothing else.
class Clear{
 constructor(){this.p=[];this.n=[];this.c=[];this.s=[];this.i=[]}
 // Upright pane in the kit's present frame from (x0,z0) to (x1,z1) at depth y.
 pane(k,x0,z0,x1,z1,y=0,o){return this.quad(k,[[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]],o)}
 quad(k,pts,{tint='#b9cfc6',body=.1,mirror=.055}={}){
  const w=pts.map(p=>{const q=k.at(...p);return [q[0],q[2],-q[1]]}),a=w[0],e=w[1].map((v,i)=>v-a[i]),f=w[3].map((v,i)=>v-a[i]);let n=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]];const l=hypot(...n)||1,b=this.p.length/3,c=tone(tint).map(v=>(v/255)**2),s=k.rand()
  for(const q of w){this.p.push(...q);this.n.push(n[0]/l,n[1]/l,n[2]/l);this.c.push(...c,body);this.s.push(s,mirror)}this.i.push(b,b+1,b+2,b,b+2,b+3);return this
 }
 // Curved glass, as round lifts and revolving doors have.
 drum(k,x,y,z0,z1,r,a0,a1,n,o){for(let i=0;i<n;i++){const a=(a0+(a1-a0)*i/n)*PI/180,b=(a0+(a1-a0)*(i+1)/n)*PI/180;this.quad(k,[[x+r*cos(a),y+r*sin(a),z0],[x+r*cos(b),y+r*sin(b),z0],[x+r*cos(b),y+r*sin(b),z1],[x+r*cos(a),y+r*sin(a),z1]],o)}}
 build(engine){
  const g=new T.BufferGeometry(),at=(n,a,s)=>g.setAttribute(n,new T.BufferAttribute(new Float32Array(a),s));at('position',this.p,3);at('aN',this.n,3);at('aC',this.c,4);at('aS',this.s,2);g.setIndex(this.i);g.computeBoundingSphere()
  const u={uShow:{value:1}},m=fxMaterial(engine,{name:'clear-glass',uniforms:u,vertexShader:'in vec3 aN;in vec4 aC;in vec2 aS;out vec3 vP,vN;out vec4 vC;out vec2 vS;out float vD;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=aN;vC=aC;vS=aS;vec4 v=viewMatrix*w;vD=-v.z;gl_Position=projectionMatrix*v;}',
   fragmentShader:`in vec3 vP,vN;in vec4 vC;in vec2 vS;in float vD;uniform float uShow;void main(){float a=ahead(vD,.02)*step(fract(vS.x*7.31),uShow);if(a<=0.)discard;
 vec3 V=normalize(cameraPosition-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;vec2 h=hash22(vec2(vS.x*91.,7.))-.5;N=normalize(N+vec3(h.x,h.y*.6,-h.x)*.012+(vnoise(vP.xz*.9+vP.y*.7+vS.x*40.)-.5)*.006);
 float f=vS.y+(1.-vS.y)*pow(1.-sat(dot(N,V)),5.),b=vC.a*(1.+.6*(1.-sat(dot(N,V))));vec3 c=envSpec(vP,reflect(-V,N),.03)*f+vC.rgb*irradiance(N)*b*.22;oColor=vec4(c*a*hazeLeft(vP),min(.96,f+b)*a);}`})
  const mesh=new T.Mesh(g,m);mesh.name='clear glass';mesh.renderOrder=-1;engine.fx.add(mesh);return {mesh,tris:this.i.length/3,set(v){u.uShow.value=v;mesh.visible=v>0}}
 }
}

// ==== 1. Concrete frame of the base, 1988-91: car park floor, walls, columns, deck, gallery, terrace and link roof.
const LEFTSLAB=[...shift(LEFT,-.28).slice(1,-1),[8.9,5.64],[8.9,18.95]]
const GALLERY=[...arc(11.6,-3.42,1.93,180,270,8),[24.05,-5.35],[25.25,-5.05],...shift(FRONT.slice(1),-.32),[34.75,1.2],[34.75,18.9],[8.95,18.9],[8.95,5.7],[9.67,5.7]]
const DECKS=[[9.03,-5.75],[24.35,-5.75],[25.2,-6.1],[38.7,-21.5],[46.3,-14.1],[41.3,-6.2],[35,1.4],[35,18.9],[9.03,18.9]]
// Everything under the terrace between its edge, the wing and the glass front.
const COVER=[...shift(TERRACE,-.29),...site2f([[8.2,-21.75],...PORCH.slice().reverse()]),...FRONT.slice(1).reverse()]
// The cornice of the old Central Block hangs half a metre below that soffit and stands out over the lane, two metres at its corner. A downstand boxes it in: this is its
// edge, from the wall beside the doors round the old corner and along the wall of the lane.
const CASED=site2f([[4.92,-9.27],[3.75,-11.14],[6.2,-12.66],[7.1,-14.45],[9.74,-19.93],[9.74,-21],[10.36,-21]]),CASING=[...CASED,...site2f([[10.36,-19.78],[7.66,-14.17],[5.26,-9.37]])]
const FOOTWAY=[...FRONT.slice(1).reverse(),[24.3,-5.2],...shift(TERRACE,.1).slice(0,17),...KERB,...site2f(PORCH.slice(0,4)).reverse()]
// Paved way for cars under the terrace, flush with the deck in front.
const DROP=[...shift(TERRACE,.14).slice(15),...site2f([[8.2,-21.68],[10.32,-25.45],PORCH[3]]),...KERB.slice(0,-1).reverse()]
const TERRSLAB=[...shift(TERR91,-.16),...site2f([[8.3,-21.7],[10.3,-25.2],[10.4,-19.8],[7.7,-14.1],[5.3,-9.5]]),[43.75,-9],[40.96,-6.25],[36.1,-10.6],[34.2,-11.1],[32.8,-10.45],[25.05,-3.66],[24.35,-3.66]]
const BASE=[...shift(TERRACE,.1),...site2f([[8.3,-21.7],[11.7,-27.8],[11.5,-32.5],[13.2,-34.8],[15.4,-34.8],[15.4,-25.6],[8.33,-11.45]]),...REAR.slice(0,-1),[8.9,18.9],[8.9,-7.9],[24.3,-7.9]] // all of the ground floor
const LINKROOF=[...shift(LINK,-.12),[45.6,-10.6],[44.9,-9.35],[43.75,-9],[40.96,-6.25],[36.1,-10.6],[34.2,-11.1],[32.8,-10.45],[25.05,-3.66],[24.35,-3.66]]
function structure(k){
 inF(k,()=>{
  const [a,b,c,d]=CAVE;k.mat('concrete','#8f8a7f')
  stage(k,0,.14,()=>{k.prism([[a-.294,b-.294],[c+.294,b-.294],[c+.294,d+.294],[a-.294,d+.294]],3.3,Z.road,{top:'asphalt'});k.use('asphalt','#4b4a47',()=>k.face([[a-.18,1.05,3.927],[14.5,1.05,Z.road+.004],[14.5,8.2,Z.road+.004],[a-.18,8.2,3.927]]))},()=>0)
  stage(k,.06,.24,()=>{ // walls that hold back the ground
   k.box(a-.05,b-.3,3.4,c+.3,b,6.62);k.box(c,b,3.4,c+.3,d,6.62);k.box(a-.05,d,3.4,c+.3,d+.3,6.62);k.box(a-.3,b-.3,3.4,a-.05,1.05,6.62);k.box(a-.3,8.26,3.4,a-.05,18.9,12.5)})
  // The big columns belong to the tower's frame and are built with it.
  stage(k,.2,.36,()=>{k.prism(DECKS,6.62,7.04,{top:true,bottom:true});for(const v of [0,4.55,9.1])k.box(a,v-.25,6.2,c,v+.25,6.62,'t')},()=>.4)
  stage(k,.46,.62,()=>{k.prism(LEFTSLAB,12.79,13.05,{bottom:true});k.prism(GALLERY,12.52,12.95,{bottom:true})
   k.box(8.95,9.47,7,34.7,9.67,12.52,'bt')},(x,y,z)=>sat((x+45)/60))
  // Terrace slab with its two front columns, then the link's posts and roof.
  stage(k,.44,.58,()=>{for(const p of SLIM91)k.cylinder(...toF(...p),7.1,13.12,.34,.34,14,{caps:false})})
  stage(k,.56,.72,()=>k.prism(TERRSLAB,13.12,13.46,{bottom:true}),()=>.5)
  const t=trail(shift(LINK,-.5));stage(k,.7,.82,()=>{for(let i=1;i<8;i++){const p=t.at(t.L*i/8.4);k.cylinder(p[0],p[1],13.4,17.4,.13,.13,10,{caps:false})}})
  stage(k,.78,.92,()=>k.prism(LINKROOF,17.36,17.62,{bottom:true}),()=>.6)
  rear(k)
 })
 // The low wing against the curved end of the Central Block.
 stage(k,.4,.66,()=>{k.prism(ROOMS,10.1,10.36,{bottom:true});k.prism([[8.42,-21.75],...shift2(WING,-.12).slice(2),[5.55,-20.2],[8.42,-19.1]],13.9,14.16,{bottom:true});for(const p of [[10.6,-25.7],[11.5,-28],[11.9,-32.6],[14.6,-34],[10.6,-19.6],[14.8,-27.2],[8,-14]])k.box(p[0]-.2,p[1]-.2,7.05,p[0]+.2,p[1]+.2,14)},(x,y,z)=>(z-7)/8)
}
const shift2=(r,d)=>{const n=r.length;return shift([r[n-1],...r,r[0]],d).slice(1,-1)}
const ROOMS=[[10.45,-25.35],[11.6,-27.9],[11.4,-32.5],[13.1,-34.7],[15.3,-34.7],[15.3,-25.6],[12.6,-20.2],[10.45,-19.95]] // ground floor of the wing, kept clear of the lane
// The back of the base, seen only from the hillside and from above: a plain painted wall with plant louvres and services.
function rear(k){
 const n=REAR.length,wallAt=(i,j,fn)=>k.side(...REAR[i],...REAR[j],0,fn)
 k.mat('paintwall','#b7b3a8')
 // Every wall comes first, its louvres and pipes right after it.
 for(let i=0;i<n-1;i++){const long=i===7||i===9,m=toS((REAR[i][0]+REAR[i+1][0])/2,(REAR[i][1]+REAR[i+1][1])/2),b=.88*sat((m[0]+48)/64)
  stage(k,.3,.86,()=>wallAt(i,i+1,L=>{
   const holes=[];if(long){const c=Math.floor(L/4.6);for(let q=0;q<c;q++){const x=(L-c*4.6)/2+q*4.6+.8;holes.push({x,z:12.9,w:3,h:1.7,depth:.22});if(q%2||i===9)holes.push({x,z:q%2?9.2:8.7,w:q%2?3:1.7,h:q%2?1.9:2.5,depth:.22})}}
   k.piece({},()=>{k.wall(0,5,L,16.02,holes,{depth:.22});if(!i)k.face([[0,.23,5],[0,0,5],[0,0,16.02],[0,.23,16.02]]);k.use('concrete','#8f8a7f',()=>k.face([[L,.23,5],[0,.23,5],[0,.23,16.02],[L,.23,16.02]]))});k.use('flat',DARK,()=>{for(const h of holes)k.face([[h.x,.215,h.z],[h.x+h.w,.215,h.z],[h.x+h.w,.215,h.z+h.h],[h.x,.215,h.z+h.h]])})
   k.fine(()=>{for(const z of [7.75,10.5,13.25])k.use('flat','#7c786f',()=>k.box(0,-.012,z-.012,L,0,z+.012,'kb'))})
   for(const h of holes){if(h.w<2)k.use('paint','#59696a',()=>{k.box(h.x,.12,h.z,h.x+h.w,.17,h.z+h.h,'kb');k.fine(()=>{k.box(h.x+h.w/2-.012,.105,h.z,h.x+h.w/2+.012,.12,h.z+h.h,'kb');k.louvre(h.x+.2,h.z+.3,.5,.5,{y:.09,deep:.03,stile:.03});k.louvre(h.x+1,h.z+.3,.5,.5,{y:.09,deep:.03,stile:.03})});k.box(h.x-.15,-.7,h.z+h.h+.12,h.x+h.w+.15,.02,h.z+h.h+.22,'')})
    else k.use('alu','#8a8f90',()=>k.louvre(h.x,h.z,h.w,h.h,{y:.07,deep:.12,pitch:.13,stile:.07}))}
   if(long)k.fine(()=>{ // downpipes, a cable tray and condensers on brackets
    // each pipe hangs from a hopper under the outlet of the roof; the second on the long wall keeps clear of the door that later opens on the yard
    k.use('plastic','#8d8a80',()=>{for(const x of [.35,L*(i===7?.72:.52)]){k.tube([[x,-.11,6],[x,-.11,15.68]],.055,7);WALL.hopper(k,x,15.64,{r:.055,y:-.11,colour:'#8d8a80',mat:'plastic'});k.tube([[x,.1,15.95],[x,-.16,15.93]],.04,6);for(let z=7;z<15.6;z+=2.2)k.box(x-.08,-.12,z,x+.08,0,z+.05,'k')}})
    k.use('steel','#8e9290',()=>{k.box(.6,-.34,12.35,L-.4,-.08,12.41,'k');for(let x=.8;x<L-.5;x+=1.8)k.box(x,-.34,12.27,x+.04,0,12.35,'k')})
    k.use('rubber','#2d2f30',()=>{for(let i=0;i<4;i++)k.tube([[.6,-.3+i*.055,12.44],[L*.5,-.3+i*.055,12.44+.01*(i%2)],[L-.4,-.3+i*.055,12.44]],.02,5)})})
   if(i===7)for(const x of [6.2,7.5,12.3])condenser(k,x,11,.05)
  }),(x,y,z)=>b+(hypot(x-m[0],y-m[1])<.6&&Math.abs(z-10.5)<.8?0:.12))}
}
// The foot of the tower toward the hill, as it was closed again in 2007: grey panels over the old cream wall, a flat roof with a white
// coping on two levels. Outline, window bands and louvres were read off aerial views of 2014-17; site metres.
const FOOT2=[[-2.4,4],[-2.3,6.42],[-26.18,8.24],[-42.47,-5.87],[-41.2,-7.9]],STEP2=5.1 // where the lower roof begins, from the third corner on
// The straight pieces of a line and the bends between them, radius r.
function bends(P,r,n=6){
 const o=[];let a=P[0];for(let i=1;i<P.length-1;i++){const [p,q,s]=[P[i-1],P[i],P[i+1]],l=hypot(q[0]-p[0],q[1]-p[1]),m=hypot(s[0]-q[0],s[1]-q[1]),u=[(q[0]-p[0])/l,(q[1]-p[1])/l],v=[(s[0]-q[0])/m,(s[1]-q[1])/m],th=Math.atan2(u[0]*v[1]-u[1]*v[0],u[0]*v[0]+u[1]*v[1]),t=r*Math.tan(Math.abs(th)/2),b=[q[0]-u[0]*t,q[1]-u[1]*t],g=Math.sign(th),c=[b[0]-u[1]*r*g,b[1]+u[0]*r*g]
  o.push([a,b]);o.push(Array.from({length:n+1},(_,j)=>{const w=th*j/n,x=b[0]-c[0],y=b[1]-c[1];return [c[0]+x*cos(w)-y*sin(w),c[1]+x*sin(w)+y*cos(w)]}));a=[q[0]+v[0]*t,q[1]+v[1]*t]}
 o.push([a,P[P.length-1]]);return o
}
function foot(k,g){
 const [E0,B1,LONG,B2,SIDE,B3,E1]=bends(FOOT2,2),grey=['#a9b0b5','#a6adb2','#acb3b7','#a9afb6'],o={tones:grey,g:.012,t:.05},t0=hypot(LONG[0][0]-FOOT2[1][0],LONG[0][1]-FOOT2[1][1]),t1=hypot(SIDE[0][0]-FOOT2[2][0],SIDE[0][1]-FOOT2[2][1])
 const line=(P,fn)=>k.side(...P[0],...P[P.length-1],0,fn),ROWS=[[31.35,32.8],[28,29.5],[24.8,26.15]],LOW2=[[28.2,29.7],[24.6,26],[21.3,22.7]],ZS=[24.8,26.15,28,29.5,31.35,32.8],hem=22.65,hi=34.45,lo=31.6
 // a bend in three upright panels, with the joints of the flat walls
 const bend=(P,Z)=>{for(let j=0;j<Z.length-1;j++)for(let i=0;i<3;i++)k.piece({},()=>{const q=P.slice(i*2,i*2+3);k.use('flat',DARK,()=>k.sweep([[-.05,Z[j]],[-.05,Z[j+1]]],q,0,{ends:false}));k.use('panel',grey[(i+j)%4],()=>k.sweep([[0,Z[j]+.006],[0,Z[j+1]-.006]],[q[0].map((v,c)=>mix(v,q[1][c],.02)),q[1],q[2].map((v,c)=>mix(v,q[1][c],.02))],0,{ends:false}))})}
 const band=(kit,x,w,n,z0,z1)=>{const a=w/n;for(let i=0;i<n;i++)kit.piece({},()=>{const p=x+i*a;kit.glass(p+.03,z0+.03,p+a-.03,z1-.03,{y:.045,type:'tower',tint:['#5b978d','#54907f','#629c90'][i%3],u0:p,v0:z0-.6});kit.use('panel','#8b9293',()=>{for(const [c,d,e,f] of [[p+.012,z0+.012,p+a-.012,z0+.05],[p+.012,z1-.05,p+a-.012,z1-.012],[p+.012,z0+.05,p+.05,z1-.05],[p+a-.05,z0+.05,p+a-.012,z1-.05]])kit.box(c,.01,d,e,.06,f,'k');if(i%2)kit.fine(()=>{const q=mix(z0,z1,.42);kit.box(p+.05,.002,q-.022,p+a-.05,.06,q+.022,'k');kit.box(p+.05,.006,z0+.05,p+.085,.06,q,'kt');kit.box(p+a-.085,.006,z0+.05,p+a-.05,.06,q,'kt')})})})}
 stage(k,0,.4,()=>{
  // Cream wall of the lower storeys over the court behind, its two long louvred strips, the fire main and what closes the old doors.
  const W0=3.0-t0,W1=11.85-t0,cream='#d3cdbe',strip=[[21.45,22.5],[18.25,19.6]]
  line(LONG,L=>{
   for(const [p,q] of [[0,L*.3],[L*.3,L*.6],[L*.6,L]])k.piece({},()=>k.use('paintwall',cream,()=>k.wall(p,13.6,q,hem,strip.map(([a,b])=>({x:W0,z:a,w:W1-W0,h:b-a,depth:.24})).flatMap(h=>{const x=max(h.x,p),e=min(h.x+h.w,q);return e-x>.05?[{...h,x,w:e-x}]:[]}),{y:.07,depth:.24})))
   for(const [a,b] of strip)for(let i=0;i<6;i++){const w=(W1-W0)/6,x=W0+i*w;k.piece({},()=>{k.use('flat','#1b1d1e',()=>k.face([[x,.3,a],[x+w,.3,a],[x+w,.3,b],[x,.3,b]]));k.use('alu','#5f6463',()=>k.louvre(x+.02,a+.02,w-.04,b-a-.04,{y:.17,deep:.09,pitch:.13,stile:.05}))})}
   k.piece({},()=>k.use('paintwall','#dcd7ca',()=>k.box(W0-.1,-.06,18.08,W1+.1,.08,18.23,'k')))
   // the main leaves the wall at the right end of the louvres; its branch comes down to a valve with a capped hose outlet and a hand wheel
   k.piece({},()=>k.use('iron','#75403c',()=>{const x=2.1-t0,z=15.4;k.tube([[0,-.1,17.72],[W1-.1,-.1,17.72],[W1-.1,.12,17.72]],.08,8);k.tube([[x,-.1,17.72],[x,-.1,z]],.045,6);k.cylinder(x,-.1,z-.2,z+.03,.07,.07,8);k.tube([[x,-.1,z-.12],[x,-.27,z-.16]],.042,6);k.fine(()=>{k.box(x-.05,-.3,z-.21,x+.05,-.26,z-.11,'k');k.tube(Array.from({length:10},(_,i)=>[x+.085*cos(i*PI/5),-.21,z+.085*sin(i*PI/5)]),.009,4,true);k.box(x-.012,-.215,z-.012,x+.012,-.1,z+.012,'k');k.box(x-.08,-.214,z-.008,x+.08,-.204,z+.008,'');for(let x=0;x<W1;x+=1.9)k.box(x,-.12,17.6,x+.05,.07,17.66,'')})}))
   for(const s of [2,2.65,3.2,5.4,6.2,6.7,8,9.8,10.6,11.2,13.2,13.8])k.piece({},()=>k.use('panel','#eceae2',()=>k.box(s-t0-.2,.045,20.3,s-t0+.2,.08,20.72,'k')))
   k.piece({},()=>{const x=3.95-t0;k.use('alu','#a0a19c',()=>k.louvre(x,14.9,2,2,{y:0,deep:.08,pitch:.16,stile:.06}))});for(const s of [6.65,9.45])k.piece({},()=>k.use('paintwall','#dcd8cb',()=>k.box(s-t0,.03,14.7,s-t0+1.95,.08,16.8,'k')))
   k.piece({},()=>{k.use('paintwall','#dad5c8',()=>{k.box(11.95-t0,-.08,17.25,14.4-t0,.08,hem-.3,'k');k.box(11.9-t0,-.5,17.1,14.7-t0,.08,17.26,'')});k.use('paint','#4d5553',()=>k.box(13.1-t0,.02,14.22,14.5-t0,.08,16.75,'kb'));k.use('steel','#a9aba8',()=>k.box(13.79-t0,.01,14.22,13.81-t0,.02,16.75,'kb'))})
   // grey panels with three bands of five windows
   const X=Array.from({length:15},(_,i)=>3.2-t0+1.58*i).filter(x=>x<L-.6);k.box(0,.03,hem-.02,L,.08,hem+.01,'k');cladding(k,L,hem,hi,X,ZS,{...o,hole:(x,z)=>x>3.2-t0&&x<11.1-t0&&ROWS.some(([a,b])=>z>a&&z<b)})
  })
  line(E0,L=>{k.piece({},()=>k.use('paintwall',cream,()=>k.wall(0,13.6,L,hem,[],{y:.07,reveal:false})));cladding(k,L,hem,hi,[],[26.15,29.5,32.8],o)})
  k.piece({},()=>k.use('iron','#75403c',()=>k.tube([[...shift(B1,-.12)[1],18.6],...shift(B1,.1).slice(1).map((p,i)=>[...p,[18.58,18.38,18.12,17.9,17.77,17.72][i]])],.08,8))) // the main comes round the corner
  k.piece({},()=>k.use('paintwall',cream,()=>k.sweep([[-.07,13.6],[-.07,hem]],B1,0,{ends:false})));bend(B1,[hem,26.15,29.5,32.8,hi]);bend(B2,[20.25,hem,26.15,29.5,32.8,hi])
  // toward Phase Two the panels run down to the drive
  line(SIDE,L=>{
   const s=15.6-t1,X=Array.from({length:14},(_,i)=>s+1.6*(i-10)).filter(x=>x>.6&&x<L-.5),e=STEP2-t1;k.piece({},()=>k.use('granite','#5d5b57',()=>k.box(0,-.02,19.9,L,.05,20.3,'kb')))
   cladding(k,L,20.3,lo,[...X.filter(x=>Math.abs(x-e)>.4),e].sort((a,b)=>a-b),[21.3,22.7,24.6,26,28.2,29.7],{...o,hole:(x,z)=>x>s&&x<s+3.2&&LOW2.some(([a,b])=>z>a&&z<b)});cladding(k,e,lo,hi,[e/2],[32.8],o)
  });bend(B3,[20.3,22.7,26,29.7,lo]);line(E1,L=>cladding(k,L,20.3,lo,[],[22.7,26,29.7],o))
 },(x,y,z)=>(z-14)/21)
 // Roofs and copings, plant on the upper one.
 const n=[.655,-.756],on=(s,d)=>[FOOT2[2][0]-.756*s+n[0]*d,FOOT2[2][1]-.655*s+n[1]*d],P1=on(STEP2,0),cope=(P,z)=>{for(let i=0;i<P.length-1;){const j=min(P.length-1,i+(hypot(P[i+1][0]-P[i][0],P[i+1][1]-P[i][1])<1?6:1));const q=P.slice(i,j+1);k.piece({},()=>k.use('panel','#e6e7e4',()=>k.sweep([[-.02,0],[.035,0],[.035,.75],[-.27,.75],[-.27,-.02]],q,z)));i=j}}
 const upper=[E0[0],...B1,...B2,P1],lower=[P1,...B3,E1[1]],inner=[on(STEP2,2.4),[-26.67,4.7],[-25.1,5.2]]
 stage(k,.36,.5,()=>{
  k.piece({},()=>k.use('concrete','#8e8a82',()=>k.prism([...shift(upper,-.2),...inner],hi-.05,hi+.02,{sides:false})));k.piece({},()=>k.use('concrete','#96928a',()=>k.prism([...shift(lower,-.2),on(21.3,2.45),on(STEP2,2.45)],lo-.05,lo+.02,{sides:false})));cope(upper,hi);cope(lower,lo)
  k.side(...P1,...on(STEP2,2.4),0,L=>{cladding(k,L,lo,hi,[L/2],[],o);k.piece({},()=>k.use('panel','#e6e7e4',()=>k.box(0,-.035,hi,L,.27,hi+.75,'b')))})
  k.piece({},()=>k.use('cloth','#bfb192',()=>k.prism([[-7.8,5.9],[-7.8,4.75],[-20.3,5.4],[-20.3,6.95]].reverse(),hi+.03,hi+.05,{sides:false}))) // sand-coloured felt
  k.side(-3.7,5.35,-9,5.6,0,()=>{for(const x of [.2,2.05])k.frame(0,0,0,0,()=>{condenser(k,x,hi+.45,0);k.piece({},()=>k.use('steel','#8d9292',()=>{for(const q of [.06,.7])k.box(x+q,-.42,hi+.02,x+q+.05,-.05,hi+.45,'')}))})
   k.piece({},()=>{k.use('panel','#e4e4df',()=>k.box(0,-.3,hi+1.3,1.7,.45,hi+2.4,''));k.use('steel','#8d9292',()=>{for(const q of [-.04,1.68])for(const y of [-.28,.36])k.box(q,y,hi+.02,q+.05,y+.05,hi+1.36,'')});k.fine(()=>k.use('panel','#6f7476',()=>k.louvre(.15,hi+1.42,1.4,.86,{y:-.31,deep:.03,pitch:.09})))})})
  // duct in a silver casing at the foot of the tower's wall, two lagged pipes on its back that go on round the corner
  const lid=x=>hi+(x>-21.5?.55+(-19.5-x)*.525:2.2+min(1,-21.6-x)*.22)
  k.piece({},()=>k.use('panel','#adb3b6',()=>plate(k,[[-26.4,hi+.16],[-19.5,hi+.16],[-19.5,hi+.55],[-21.5,hi+1.6],[-21.6,hi+2.2],[-22.6,hi+2.42],[-26.4,hi+2.42]],5.15,6.85)))
  k.piece({},()=>k.use('steel','#8d9292',()=>{for(let x=-26.2;x<-19.5;x+=1.32)k.box(x,5.5,hi+.02,x+.08,6.8,hi+.16,'')}));k.fine(()=>k.use('panel','#c3c8ca',()=>{for(let x=-26.1;x<-19.7;x+=.86)k.box(x,6.85,hi+.16,x+.035,6.875,lid(x),'')}))
  k.piece({},()=>k.use('panel','#d6d9d8',()=>k.tube(bow([[-22.1,6.3,hi+2.1],[-22.3,6.3,hi+2.72],[-25,6.3,hi+2.74],[-26.8,5.5,hi+2.9],[-29.05,3.25,hi+3.3],[-30.7,1.8,hi+3.9],[-30.8,.8,hi+4]]),.27,12)));k.piece({},()=>k.use('panel','#c9cdcd',()=>k.tube(bow([[-23.3,5.7,hi+2.1],[-23.4,5.7,hi+3.05],[-25.8,5.6,hi+3.2],[-29,3.1,hi+3.9],[-30.6,1.7,hi+4.4],[-30.7,.7,hi+4.5]]),.2,10)))
 },()=>.5)
 k=g;stage(g,.08,.34,()=>{line(LONG,()=>{for(const [a,b] of ROWS)band(g,3.2-t0,7.9,5,a,b)});line(SIDE,()=>{for(const [a,b] of LOW2)band(g,15.6-t1,3.2,2,a,b)})},(x,y,z)=>(z-20)/14)
}
// Corners of a pipe run turned into bends.
const bow=P=>[P[0],...P.slice(1).flatMap((q,i)=>{const p=P[i],m=t=>p.map((v,j)=>v+(q[j]-v)*t);return i===0?[m(.75)]:i===P.length-2?[m(.25)]:[m(.25),m(.75)]}),P[P.length-1]]
// Outdoor unit of an air conditioner on wall brackets: casing, fan ring and grille.
function condenser(k,x,z,gap=.05){k.piece({},()=>{
 k.use('panel','#d3d1c8',()=>k.box(x,-.42-gap,z,x+.86,-gap,z+.66,''));k.use('flat','#26292a',()=>k.face(Array.from({length:12},(_,i)=>{const a=i/12*2*PI;return [x+.36+.25*cos(a),-.428-gap,z+.34+.25*sin(a)]})))
 k.fine(()=>{k.use('steel','#9a9d9c',()=>{for(const r of [.09,.17,.25])k.tube(Array.from({length:12},(_,i)=>{const a=i/12*2*PI;return [x+.36+r*cos(a),-.44-gap,z+.34+r*sin(a)]}),.006,4,true)});k.use('rust','#7e6f60',()=>{for(const q of [.1,.72])k.box(x+q,-.46-gap,z-.06,x+q+.04,0,z,'k')})})})}

// ==== 2. White tiled forecourt walls: planters in three tiers around the corner column, the side stair and its drum.
// They date from 1991 and were kept in the renewal. s runs along the front wall from its left end, o is the distance behind it.
const lotLine=(s,o=0)=>toF(-45.5+.918*s+.397*o,-29.26-.397*s+.918*o)
const NOSE1=[...curve([[8.62,1.2],[4.4,1.75],[1.2,2.9],[-.9,4.2],[-1.95,6]],4),...arc(...toF(-45,-27.85),1.49,25.6,205.6,16)]
const NOSE2=[...curve([[5.5,1.6],[1.8,2.25],[-.5,3.1],[-1.72,4.4]],4),...arc(...toF(-43.7,-28.5),1.01,25.6,205.6,14)]
const NOSE3=[[8.62,1.02],...arc(-1.07,1.07,1.24,84,205.6,14)]
const PAVED=[...shift(NOSE3,-.95).slice(1),lotLine(8.7,1.42),lotLine(15.72,1.42),[4.6,-7.9],[8.2,-7.9],[8.2,.6]]
const SIDEWALK=[[-10.3,15.95],[-8.6,16.2],[-6.2,16.55],[-2.8,16.9],[-1.2,17.02],[-.2,17.12],[.55,17.4],[1.35,17.9],[2.1,18.41],[-5.46,18.41],[-5.46,21.3],[-6.4,22.55],[-10.3,22.55]]
const ARCADE=[[8.2,.87],[8.2,-7.9],[24.3,-7.9],[24.3,-.3],[9.05,-.3],[9.05,.87]]
// Squared granite as in the street front next to it: courses of about .37 m, dark mortar set back.
function blocks(k,L,z0,z1){
 const r=k.rand,n=Math.round((z1-z0)/.37),h=(z1-z0)/n,T=['#a7a198','#9e988f','#ada79c','#99938a','#a49e94'];k.one(()=>{k.use('concrete','#6f695f',()=>k.box(0,-.012,z0,L,.2,z1,'kb'));
  for(let j=0;j<n;j++)for(let x=-r()*.4;x<L;){const w=.42+r()*.34,a=max(0,x),b=min(L,x+w);if(b-a>.05)k.use('granite',T[Math.floor(r()*5)],()=>k.box(a+.006,-.032-r()*.012,z0+j*h+.006,b-.006,-.012,z0+(j+1)*h-.006,'kb'));x+=w}})
}
// The planters, the trough wall and the paving at the drive corner. The long planter leaves the lot line and ends in the plane of the
// name wall: fixed from the photograph of 2006 together with the panorama of today, good to a hand's breadth.
function corner(k){
 inF(k,()=>{
  stage(k,0,.3,()=>{ // lowest tier with its sloping ledge, then the granite foot along the street
   tileWall(k,[...NOSE1,lotLine(7.42)],3.2,4.78,{t:.2,back:4.4});tiled(k,()=>k.sweep([[-.19,0],[-.44,.085]],[lotLine(-.1),lotLine(7.42)],4.772,{ends:false}))
   k.side(...lotLine(7.42,.03),...lotLine(15.9,-.75),0,L=>blocks(k,L,2.9,4.66))
  })
  stage(k,.2,.5,()=>{tileWall(k,[...NOSE2,lotLine(8.9,.4)],4.3,5.37,{t:.2,back:4.9});tileWall(k,[lotLine(7.42),lotLine(15.92,-.78)],4.66,6.42,{t:.24,back:5.6})})
  stage(k,.34,.62,()=>{tileWall(k,[...NOSE3,lotLine(8.72,.4)],3.4,6.95,{t:.22,back:6.4});tileWall(k,[lotLine(8.72,1.16),lotLine(15.69,1.16)],5.6,7.3,{t:.2,back:7})
   k.side(...lotLine(8.72,.4),...lotLine(8.72,1.36),0,L=>tiled(k,()=>k.box(0,-.2,5.4,L,0,6.95)))})
  k.fine(()=>k.use('flat','#b9b5a9',()=>{const [a,b]=lotLine(7.42);k.box(a-.01,b-.012,4.8,a+.01,b+.012,6.42,'b')})) // movement joint
  // Soil, then paving on the upper level.
  stage(k,.55,.7,()=>k.use('ground','#4b3d2e',()=>{k.prism([...shift(NOSE1,-.15),lotLine(7.2,.3),[8.6,.9]],4.2,4.6);k.prism([...shift(NOSE2,-.15),lotLine(8.8,.5),[7,.9]],4.5,5.2);k.prism([...shift(NOSE3,-.18),lotLine(8.6,.55),lotLine(8.6,1.35),[2,-1]],6,6.72)
   k.prism([lotLine(7.5,.2),lotLine(15.88,-.56),lotLine(15.88,1.1),lotLine(7.5,1.1)],5.5,6.3)}))
  stage(k,.66,.84,()=>{k.use('concrete','#8f8a7f',()=>k.prism(PAVED,6.7,7.1,{bottom:true}));k.use('paver','#8f887b',()=>k.prism(PAVED,7.1,Z.pave));k.use('granite','#9a9284',()=>k.sweep([[-.02,0],[.02,0],[.02,.13],[-.13,.13],[-.13,0]],shift(NOSE3,-.95).slice(1),7.08))})
  inlets(k)
 })
}
function forecourt(k){
 inF(k,()=>{
  stage(k,.6,.86,()=>{ // the arcade beside the hall and the footway round the covered lane
   k.use('stonepanel','#aaa394',()=>{k.prism(ARCADE,6.96,Z.deck);k.prism(FOOTWAY,6.96,Z.hall)});k.use('paver','#8f8a80',()=>k.prism(DROP,6.9,Z.pave-.008))
   k.use('granite','#a29b8c',()=>k.sweep([[.012,-.2],[.012,.012],[-.16,.012],[-.16,-.02]],[...KERB].reverse(),Z.hall))
   k.use('granite','#9a9284',()=>k.sweep([[0,0],[.02,0],[.02,.252],[-.1,.252],[-.1,.23]],shift(TERRACE,.1).slice(0,17),6.96))
   // retaining wall between the car park mouth and the level above, with its railing
   k.side(8.95,.9,4.75,.9,0,L=>{tiled(k,()=>{k.wall(0,3.9,L,7.3,[],{reveal:false});k.face([[L,.2,6.6],[0,.2,6.6],[0,.2,7.3],[L,.2,7.3]])});tiled(k,()=>k.box(0,-.012,7.3,L,.2,7.34,''));k.use('steel','#a7abab',()=>k.rail(.7,L,7.34,{y:.1,h:.86,pitch:.13,t:.04}))})
   // footway along the side stair, up to the first column
   k.use('paver','#96938c',()=>k.prism(SIDEWALK,3.7,4.15));k.use('granite','#a29b8c',()=>k.sweep([[.01,-.3],[.01,.012],[-.15,.012],[-.15,-.02]],SIDEWALK.slice(0,9),4.15))
  })
  porch(k);stair(k)
 })
}
// The covered lane: a tiled wall beside the wing and bollards along the kerb; since 2008 closed walls at its back and a bench as well.
function porch(k,late){
 const Q=site2f(PORCH);stage(k,.3,.72,()=>{
  for(let i=late?0:3;i<(late?3:4);i++)k.side(...Q[i],...Q[i+1],0,L=>{
   const o=i===0?[{x:1,z:7.212,w:1.9,h:2.45,depth:.12},{x:4.3,z:7.212,w:1.05,h:2.3,depth:.12}]:i===2?[{x:.9,z:7.212,w:1.05,h:2.3,depth:.12},{x:3.1,z:7.6,w:2.2,h:2,depth:.14}]:i===1?[{x:1.6,z:7.6,w:2.2,h:2,depth:.14}]:[]
   k.use('stonepanel','#b3a994',()=>k.wall(0,7.1,L,9.95,o,{depth:.14,y:-.03}));tiled(k,()=>k.wall(0,9.95,L,13.1,[],{reveal:false}));k.use('granite','#8d8677',()=>{k.box(0,-.05,9.93,L,.02,9.99,'');k.box(0,-.045,7.1,L,0,7.32,'k')})
   for(const h of o){if(h.w>2)k.use('alu','#8a8f90',()=>k.louvre(h.x,h.z,h.w,h.h,{y:0,deep:.09,pitch:.12}));else{const n=h.w>1.5?2:1,w=h.w/n;for(let q=0;q<n;q++){k.use('paint','#66756f',()=>k.box(h.x+q*w+.012,.05,h.z,h.x+q*w+w-.012,.09,h.z+h.h-.015,'kb'));k.use('steel','#c0c2c0',()=>{const x=h.x+(n>1?(q?w+.12:w-.16):w-.18);k.box(x,.0,h.z+.95,x+.04,.05,h.z+1.25,'k')});k.use('steel','#a7aaa8',()=>k.box(h.x+q*w+.05,.042,h.z+.06,h.x+q*w+w-.05,.05,h.z+.3,'k'))}}}
  })
 },(x,y,z)=>(z-7)/7)
 stage(k,.84,.96,()=>{
  if(late)return bench();const t=trail(KERB);for(let i=0;i<9;i++){const p=t.at(1.2+i*1.75);k.frame(p[0],p[1],0,p[2],()=>k.piece({},()=>{k.use('steel','#c3c6c5',()=>{k.cylinder(0,-.5,Z.hall,Z.hall+.86,.055,.055,14);k.lathe([[.085,0],[.085,.02],[.055,.03]],0,-.5,Z.hall,14)});k.use('paint','#23282a',()=>k.cylinder(0,-.5,Z.hall+.68,Z.hall+.74,.062,.062,14))}))}
  function bench(){k.side(...Q[0],...Q[1],0,()=>k.piece({},()=>{const x=3.05,w=1.1;k.use('steel','#a7aaa8',()=>{for(const q of [x+.08,x+w-.12])k.box(q,-.5,Z.hall,q+.04,-.12,Z.hall+.42,'')});k.use('timber','#8b6b4a',()=>{for(let i=0;i<4;i++)k.box(x,-.52+i*.105,Z.hall+.42,x+w,-.43+i*.105,Z.hall+.46,'')})}))}
 })
}
// The side stair climbs from a gate beside Shan Kwong Road in three flights to a half-round landing with a door. It is nearly three
// metres wide: the far parapet stands at v 21.3, read from two street views.
function stair(k){
 const top=[[4.96,10.25],[3.92,9.45],[.1,9.45],[-1.38,8.6],[-2.42,8.56],[-4.08,7.2],[-5.45,7.2]],F=18.4,R=21.36
 stage(k,.3,.72,()=>{
  tiled(k,()=>{plate(k,[[-5.45,2.8],[-2.97,2.8],[-2.97,6],[-1.82,6.94],[-1,6.94],[.1,7.82],[5.1,7.85],...top],F,F+.16);plate(k,[[-5.45,2.8],[5.1,2.8],[4.96,9.98],[4.27,9.45],[.1,9.45],[-1.38,8.4],[-2.3,8.36],[-5.45,5.9]],R-.16,R)
   k.box(-3.13,F+.16,2.8,-2.97,R-.16,7,'fk')})
  // The recess below it: rendered walls, a floor one step above the footway.
  k.use('paintwall','#bfbdb7',()=>k.box(-2.97,19.35,2.8,5.33,19.5,7.8,'b'));k.use('paintwall','#a19b90',()=>k.side(5.33,19.35,5.33,17.606,0,L=>k.face([[0,0,3.4],[L,0,3.4],[L,0,7.86],[0,0,7.86]])));k.use('concrete','#8b877d',()=>k.prism([[-2.97,18.42],[5.08,18.42],[5.08,17.7],[5.33,17.7],[5.33,19.35],[-2.97,19.35]],3.5,4.28))
  k.use('paintwall','#b9b6ac',()=>k.box(-5.44,F-.012,7.2,-4.08,F+.172,7.225,''))
  k.use('concrete','#a9a498',()=>{plate(k,[[-3,5.95],[-1.82,6.9],[-1,6.9],[.1,7.76],[5.2,7.79],[5.2,8.38],[.1,8.38],[-1.38,7.5],[-3,7.5]],F+.16,R-.16)
   for(let i=0;i<20;i++)k.box(-5.36+i*.1455,F+.16,3,-2.45,R-.16,4.15+(i+1)*.1675,i<19?'fkbr':'fkb');for(let i=0;i<6;i++)k.box(-1.38+i*.247,F+.16,7,.1,R-.16,7.5+(i+1)*.147,i<5?'fkbr':'fkb');for(let i=0;i<5;i++)k.box(3.92+i*.21,F+.16,8,5.2,R-.16,8.38+(i+1)*.16,i<4?'fkbr':'fkb')})
  k.use('steel','#a5a8a8',()=>{for(const v of [F+.24,19.9,R-.24])k.tube([[-5.3,v,5.8],[-2.45,v,8.44],[-1.38,v,8.44],[.1,v,9.34],[3.92,v,9.34],[4.9,v,10]],.022,6)})
 },x=>sat((x+46)/12))
 // Steel gate across the foot of the stair, and the cable cabinet that stands in front of the wall beside it.
 k.side(-5.5,R-.02,-5.5,F+.02,0,L=>k.piece({birth:.8},()=>{k.use('paint','#4a4446',()=>{k.box(.02,-.03,3.6,L/2-.006,.03,6.5,'b');k.box(L/2+.006,-.03,3.6,L-.02,.03,6.5,'b')});k.fine(()=>k.use('paint','#3a3537',()=>{for(let i=0;i<9;i++)k.box(.1+i*(L-.2)/8-.012,-.045,4.2,.1+i*(L-.2)/8+.012,-.03,6.42,'kb');for(const z of [4.2,5.4,6.38])k.box(.04,-.055,z,L-.04,-.03,z+.05,'k')}));k.use('steel','#8d9294',()=>k.box(L/2-.12,-.09,5.2,L/2-.07,-.055,5.5,''))}))
 k.frame(-7.3,20.1,0,25.6,()=>k.piece({birth:.84},()=>{k.use('panel','#b4b0a5',()=>{k.box(.02,.02,3.5,1.63,2.18,6.08);k.box(-.05,-.05,6.08,1.7,2.25,6.2,'')});k.use('concrete','#9c968a',()=>k.box(-.04,-.04,3.4,1.69,2.24,4.3));k.fine(()=>{k.use('panel','#a5a196',()=>{for(const [a,b] of [[.08,1.08],[1.12,2.12]])k.box(-.0,a,4.36,.02,b,6.02,'r');k.box(.08,-.0,4.36,.81,.02,6.02,'k');k.box(.85,-.0,4.36,1.57,.02,6.02,'k')});k.use('steel','#7d807e',()=>{for(const y of [1.02,1.16])k.box(-.02,y,5.1,.0,y+.03,5.3,'r')})})}))
 stage(k,.4,.7,()=>{
  // The drum: tile in three bands with open joints, cut back below the landing, a steel hatch, and a plinth 1.9 m high against cars.
  const x=6.9,y=19,ring=(a,b,z0,z1)=>k.cylinder(x,y,z0,z1,2.1,2.1,Math.ceil((b-a)/12),{caps:false,arc:[a,b]}),P=(a,r)=>[x+r*cos(a*PI/180),y+r*sin(a*PI/180)],h=[265.6,282.8]
  k.use('concrete','#4b473f',()=>{k.prism([...arc(x,y,1.97,220,400,15),[5.36,20.3],[5.36,17.79]],3.3,7.9,{top:false});k.cylinder(x,y,7.87,9.17,1.97,1.97,26);k.prism(arc(x,y,2.09,0,346,26),7.85,7.88,{sides:false,top:false,bottom:true})})
  tiled(k,()=>{for(const [a,b] of [[221.6,h[0]],[h[1],332]]){ring(a,b,5.9,6.694);ring(a,b,6.706,7.7)}ring(221.6,332,7.7,7.85);ring(192,461,7.85,9.444)
   for(const [a,e] of [[h[0],0],[h[1],1]]){const o=P(a,2.1),i=P(a,1.98),[p,q]=e?[i,o]:[o,i];k.face([[...p,5.9],[...q,5.9],[...q,7.7],[...p,7.7]])}})
  // The landing opens over the whole width of the stair; the far parapet runs on to the drum, low enough not to show over the near one.
  tileWall(k,arc(x,y,2.1,192,420,22),9.456,10.3,{t:.18,back:9.15});tileWall(k,[...arc(x,y,2.1,420,461,5),[4.94,21.28]],9.456,9.98,{t:.18,back:9.15});tileWall(k,[[6.5,21.06],[4.94,21.28]],7.8,9.444,{t:.18});k.use('concrete','#a9a498',()=>k.prism([[5.2,18.6],[6.9,18.6],[6.9,20.97],[6.5,21],[5.2,21.18]],8.9,9.19,{bottom:true}));k.use('concrete','#a39e92',()=>k.prism(arc(x,y,1.96,0,346,26),9.18,9.205,{sides:false}));tileWall(k,[[5.09,18.39],[5.09,17.5],...arc(x,y,2.34,221.6,302.3,10),[8.15,15.98]],3.3,5.9,{t:.25})
  k.side(...P(h[0]+.4,2.035),...P(h[1]-.4,2.035),0,L=>{k.use('panel','#8d8072',()=>k.box(.045,0,5.94,L-.045,.03,7.66,'kb'));k.use('panel','#6f6558',()=>{k.box(0,-.012,5.9,.045,.03,7.7,'kb');k.box(L-.045,-.012,5.9,L,.03,7.7,'kb');k.box(.045,-.012,7.66,L-.045,.03,7.7,'k')});k.fine(()=>k.use('steel','#a7aaa8',()=>k.box(L-.13,-.03,6.7,L-.1,0,6.9,'k')))})
 },()=>.5)
 k.fine(()=>stage(k,.92,.97,()=>{const r=k.rand;const z=4.28;k.use('steel','#6f7270',()=>{for(let i=0;i<2;i++){const x=2.35+i*.85+r()*.08,y=18.78+r()*.06;for(const h of [.12,.62,1.12])k.box(x,y,z+h,x+.76,y+.46,z+h+.03,'');for(const [a,b] of [[0,0],[.74,0],[0,.44],[.74,.44]])k.box(x+a,y+b,z,x+a+.02,y+b+.02,z+1.72)}})
  k.use('plastic','#d8b21c',()=>{for(const q of [.42,.8,1.16])k.box(1.72,18.52,z+q,3.16,18.56,z+q+.05,'');for(const x of [1.72,2.42,3.12])k.box(x,18.52,z,x+.04,18.56,z+1.2)});k.use('panel','#c9d3dc',()=>k.box(1.95,18.49,z+.34,2.5,18.505,z+.9,''));k.use('timber','#8f7a5c',()=>{k.box(3.35,18.8,z+.67,4.05,19.2,z+.95,'');k.box(4.3,18.75,z,4.95,19.25,z+.5,'')})}))
}
// Between the lot and the flats next door: a rubble wall that holds up their yard, the rendered parapet of their stair, pipes.
function laneWall(k){inF(k,()=>k.side(-11.8,22.6,9.6,22.6,0,L=>{
 const X=u=>u+11.8,PINK='#cdb5a8',r=k.rand,E=X(12.49),STONE=['#928d86','#8a857e','#99948c','#837e77','#8e8982','#9d978e']
 stage(k,0,.6,()=>k.use('concrete','#5b5348',()=>{k.wall(0,2.8,X(-3.2),9.15,[],{reveal:false});k.wall(X(-3.2),2.8,L,12.1,[],{reveal:false});k.box(L-.05,.01,2.8,L,.9,12.1,'bk');k.box(E-.3,.45,2.8,E,4.75,12.1,'bf');k.box(X(8.4),4.5,2.8,E-.3,4.75,12.1,'br');k.box(0,0,2.8,.3,1.85,9.14,'bf');k.box(.3,1.6,2.8,X(-8.4),1.85,9.14,'bl')}),(x,y,z)=>(z-3)/10)
 // Weathered coursed stone, only where it shows past the hospital's own stair.
 for(const [u0,u1,z0,z1] of [[-11.8,-3.2,4.265,9.15],[-3.2,1,4.9,12.1],[1,9.6,8,12.1]]){const n=Math.round((z1-z0)/.31),h=(z1-z0)/n;for(let j=0;j<n;j++)k.piece({birth:.1+.5*(z0+j*h-4)/8.2},()=>{for(let x=X(u0);x<X(u1)-.02;){const e=min(X(u1),x+.24+r()*.3),c=X(u1)-e<.16?X(u1)+(u1>9?.02:0):e;k.use('granite',STONE[Math.floor(r()*6)],()=>k.box(x+.007,-.026-r()*.022,z0+j*h+.007,c-.007,.01,z0+(j+1)*h-.007,'kb'));x=c}})}
 stage(k,.5,.85,()=>k.use('paintwall',PINK,()=>{plate(k,[[X(-8.4),9.15],[X(-3.2),9.15],[X(-3.2),13.3],[X(-8.4),10.19]],-.12,.2);plate(k,[[X(-3.2),12.1],[L,12.1],[L,15.35],[X(-2.75),15.35],[X(-2.75),13.57],[X(-3.2),13.3]],0,.24);k.box(0,.02,9.13,X(-10.2),.17,9.56,'b');k.mat(null,'#dcc4b3');plate(k,[[X(-2.75),12.35],[X(-.9),12.35],[X(-.9),15.35],[X(-2.75),15.35]],-.3,-.002)}),()=>.5)
 // Behind it the low annexe of the house on the hill, which closes the back: an open stair climbs behind the sloping parapet to a landing and a door.
 stage(k,.6,.86,()=>{k.use('paintwall',PINK,()=>{k.box(E-.24,.45,12.1,E,4.75,15.35,'bf');k.box(X(8.4),4.51,12.1,E-.24,4.75,15.35,'br');k.mat(null,'#ab9284');k.box(X(12.03),.13,2.8,E,.45,15.35,'b');k.mat(null,'#b9afab');k.box(X(10.48),.16,2.8,X(12.03),.45,15.35,'br');k.mat(null,PINK);k.box(X(-1.1),.24,12.3,X(-.9),3.5,15.35,'bfr')})
  k.use('concrete','#8b877c',()=>{k.box(.3,.01,8.8,X(-8.4),1.6,9.13,'bflk');for(let i=0;i<23;i++){const x=X(-8.38)+i*.245,z=9.14+(i+1)*.147;k.box(x,.1,z-.32,x+.245,1.85,z,'bfkr')}
   k.prism([[X(-2.78),.1],[X(-1.05),.1],[X(-1.05),3.46],[X(-2.05),3.46],[X(-2.05),1.86],[X(-2.78),1.86]],12.2,12.6);k.use('concrete','#38342f',()=>{k.box(L-.02,.75,2.8,X(10.5),.9,15.35,'bk');k.box(L-.05,.24,12.1,L-.002,.75,15.35,'bkl')});k.prism([[X(-1),.1],[L-.05,.1],[L-.05,.8],[X(10.5),.8],[X(10.5),.3],[E-.1,.3],[E-.1,4.7],[X(2.05),4.7],[X(2.05),3.45],[X(-1),3.45]],14.8,15.1)});k.use('panel','#6f7a74',()=>k.box(X(-1.15),.65,12.61,X(-1.1),1.5,14.55,'br'))},(x,y,z)=>(z-9)/6)
 k.piece({birth:.88},()=>{for(const [u,z,w,h,y] of [[-4.52,9.68,.9,1.08,-.12],[-.45,13.45,1.9,.55,0],[1.95,13.45,.5,.55,0],[4.5,13.45,1.1,.55,0],[6.2,13.45,.6,.55,0]]){k.use('flat','#17181a',()=>k.face([[X(u),y-.012,z],[X(u)+w,y-.012,z],[X(u)+w,y-.012,z+h],[X(u),y-.012,z+h]]));k.use('paintwall','#a58c80',()=>{k.box(X(u)-.07,y-.06,z-.08,X(u)+w+.07,y,z,'k');k.box(X(u)-.07,y-.04,z+h,X(u)+w+.07,y,z+h+.06,'k')});k.use('iron','#5a5550',()=>{const n=Math.round(w/.16);for(let i=0;i<=n;i++)k.box(X(u)+w*i/n-.01,y-.03,z,X(u)+w*i/n+.01,y-.012,z+h,'kb')})}
  k.use('panel','#5d574d',()=>k.box(X(-3.2),-.13,11.98,L,-.05,12.1,'k'))})
 // The passage between annexe and tower is closed by a tall steel gate; it lies in deep shade.
 k.side(X(12.44),.32,X(13.36),-1.52,0,W=>k.piece({birth:.9},()=>{k.use('iron','#2b2a29',()=>{k.box(0,0,2.8,W,.05,14.6,'b');for(let i=0;i<=8;i++)k.box(i*(W-.05)/8,-.04,2.8,i*(W-.05)/8+.05,0,14.6,'kb')})}))
 // Condensers on brackets at the foot of the sloping parapet: one small, one single, two pairs.
 k.piece({birth:.95},()=>{for(const [u,w,z,h,n] of [[-10.3,.66,8.9,.46,1],[-9.34,.92,9.22,.68,1],[-7.85,1.02,9.05,.6,2],[-6.72,.96,9.08,.6,2]])for(let i=0;i<n;i++){const x=X(u),a=z+i*(h+.015),R=h*.4,m=x+w*.42,c=a+h*.52,ring=(q,y)=>Array.from({length:14},(_,j)=>[m+q*cos(j*PI/7),y,c+q*sin(j*PI/7)])
   k.use('panel',i%2?'#c9c4b6':'#d2cdc0',()=>k.box(x,-.5,a,x+w,-.16,a+h,''));k.use('flat','#8f8d84',()=>k.face(ring(R*1.12,-.512)));k.use('flat',n>1?'#77746a':'#2e3131',()=>k.face(ring(R,-.524)));k.use('panel','#a9a79c',()=>{k.box(m-R,-.536,c-.012,m+R,-.524,c+.012,'k');k.box(m-.012,-.537,c-R,m+.012,-.524,c+R,'k');k.box(m-.07,-.55,c-.07,m+.07,-.533,c+.07,'k')})
   if(!i)k.use('iron','#4d4b46',()=>{for(const q of [x+.12,x+w-.16])k.box(q,-.52,a-.05,q+.04,-.02,a-.004,'k')})}})
 k.piece({birth:.92},()=>{const T=(c,rad,...q)=>k.use('panel',c,()=>k.tube(q.map(([u,z,y=-.14])=>[X(u),y,z]),rad,8))
  T('#d3cdbe',.06,[-11.65,8.35],[-11.25,8.8],[-5.5,8.97],[-.34,9]);T('#8f989b',.075,[-6.4,8.68],[-.4,8.74]);T('#e0dacb',.05,[-.2,8.7],[-.2,11.05],[9.3,11.2]);T('#9c8f78',.022,[-6,10.2,-.08],[9.3,10.35,-.08]);T('#9c8f78',.022,[-3.1,10.05,-.08],[9.3,10.2,-.08]);T('#8d9698',.15,[-.7,8.2,-.3],[-.4,9.05,-.3],[2.6,9.1,-.3],[2.6,6.5,-.3]);T('#d3cdbe',.045,[-3.8,8.6],[-3.7,7.43],[-4.1,7.3],[-4.1,5.2]);T('#7d8683',.12,[-6.8,8.5,-.3],[-6.8,4,-.3]);T('#8a8f8b',.05,[-5.9,8.3],[-5.9,4]);T('#b5ae9f',.035,[.9,10.2],[.9,9.5],[1.5,9.4],[1.5,8.9]);T('#bdb8ac',.05,[9.88,4.3,.16],[9.88,15.3,.16]);T('#8a9298',.1,[10.17,4.3,.16],[10.17,15.3,.16]);T('#34312e',.035,[11.3,15.3,.12],[11.3,13.2,.12],[11.36,12.7,.12],[11.24,12.1,.12],[11.28,9.6,.12]);T('#5a5450',.014,[11.3,13.62,.14],[12.45,13.7,.11])})
}))}
// Inlets for the fire brigade behind flush tiled doors with a dark label plate each, and the stone plaque at the nose of the planter.
function inlets(k){
 k.side(...lotLine(-.6),...lotLine(7.42),0,()=>{const X=s=>s+.6
  const door=(s,w,label)=>k.piece({birth:.8+.02*s},()=>{const x=X(s),z=3.95,h=.62;k.use('iron','#3b3d3c',()=>{k.box(x,-.022,z,x+.012,.02,z+h,'kb');k.box(x+w-.012,-.022,z,x+w,.02,z+h,'kb');k.box(x,-.022,z+h-.012,x+w,.02,z+h,'k');k.box(x,-.022,z,x+w,.02,z+.012,'k')})
   tiled(k,()=>k.face([[x+.012,-.014,z+.012],[x+w-.012,-.014,z+.012],[x+w-.012,-.014,z+h-.012],[x+.012,-.014,z+h-.012]]));if(!label)return
   k.use('panel','#4a4c50',()=>{k.box(x+.02,-.026,z+.235,x+.33,-.014,z+.405,'k');k.box(x+.345,-.03,z+.265,x+.42,-.014,z+.37,'k')});k.use('panel','#5d5c5a',()=>k.box(x+.09,-.022,z+.03,x+.31,-.014,z+.23,'k'));k.use('flat','#26282a',()=>{for(let i=0;i<5;i++)k.box(x+.115+i*.038,-.032,z+.05,x+.133+i*.038,-.022,z+.21,'kb')});k.sign(label,x+.03,z+.25,.29,.14,{y:-.034})})
  k.fine(()=>{door(1.01,.44,SIGN.drench);for(let i=0;i<4;i++)door(1.95+i*.4475,.44,i%2?i>2?SIGN.sprink:SIGN.fsi:null);for(let i=0;i<4;i++)door(4.75+i*.45,.44,i%2?SIGN.fsi:SIGN.sprink)})
  k.piece({birth:.86},()=>{k.use('iron','#2f3030',()=>k.box(X(-.34),-.03,4.25,X(.07),.02,4.77,'k'));k.use('granite','#a69a80',()=>k.box(X(-.32),-.055,4.27,X(.05),-.02,4.75,'k'));k.sign(SIGN.plaque,X(-.31),4.29,.34,.44,{y:-.062})})
 })
}
let SIGN={} // lettering, drawn once per build

// ==== 3. The base as it was from 1991 to 2007: white tile, a rounded band with the crest, two planted canopies.
// Shop-front glazing in the present wall frame. clear: a Clear batch for panes you can see through, otherwise façade glass.
function shopfront(k,L,z0,z1,n,{trans=[],colour='#8b9091',bar=.055,deep=.11,mat='alu',type='lobby',tint='#c3dcd5',clear,open=()=>false,base=.09,o}={}){
 const R=[z0,...trans,z1],w=L/n
 k.use(mat,colour,()=>{
  k.box(0,0,z1-.08,L,deep,z1,'k');for(let i=0;i<=n;i++){const x=min(L-bar,max(0,i*w-bar/2));k.piece({},()=>k.box(x,-.015,z0,x+bar,deep,z1-.08,'t'))}
  k.fine(()=>{for(let i=0;i<n;i++){if(!open(i,0))k.box(i*w+bar/2,.01,z0,i*w+w-bar/2,deep-.02,z0+base,'k');for(const t of trans)k.box(i*w+bar/2,.005,t-.03,i*w+w-bar/2,deep-.02,t+.03,'k')}})})
 for(let j=0;j<R.length-1;j++)for(let i=0;i<n;i++){if(open(i,j))continue;const a=i*w+bar/2,b=i*w+w-bar/2,c=R[j]+(j?.03:base),d=R[j+1]-(j<R.length-2?.03:.08);if(clear)clear.pane(k,a,c,b,d,deep*.45,o);else k.glass(a,c,b,d,{y:deep*.45,type,tint})}
}
const BAND93=[...LEFT.slice(0,-1),[-1.3,5.36]],RIGHT93=[...RIGHT.slice(0,-1),[9.5,-3.35]]
const DRUMLINE=[[9.5,5.36],...arc(...DRUM93.c,DRUM93.r,180,270,14),[DRUM93.end,-5.62],[DRUM93.end,-3.4]]
// Hollow band of white tile with a plastered underside and inner side; top: closed above as well, where no coping lies on it.
function band(k,path,z0,z1,top){k.one(()=>{const t=.3,h=z1-z0;tiled(k,()=>k.sweep(top?[[0,0],[0,h],[-t,h]]:[[0,0],[0,h]],path,z0,{ends:false}));k.use('paintwall','#cfcbbf',()=>k.sweep([[-t,h],[-t,0],[0,0]],path,z0,{ends:false}))})}
function white93(k){
 inF(k,()=>{
  // Painted soffits first, then the bands that close their edges.
  stage(k,0,.3,()=>k.use('paintwall','#c8c4b8',()=>{
   panels(k,[...shift(LEFT,-.28).slice(0,-1),[8.42,5.62],[8.42,18.95]],12.72,2.74,3.27,{u0:-5.27,v0:5.8,gap:.012})
   panels(k,[...shift(RIGHT93,-.28),[9.45,5.3],[-1.88,5.3]],15.77,2.7,2.5,{u0:.2,v0:.25,gap:.012})
   panels(k,[...shift(DRUMLINE,-.28).slice(0,-1),[24.32,-.3],[9.78,-.3]],12.38,2.4,2.6,{u0:9.6,v0:-5.5,gap:.012})}))
  stage(k,.12,.62,()=>{
   band(k,BAND93,12.6,13.8,1);band(k,BAND93,15.28,16.06,1)
   // The flank inside the deep recess is bronze-brown metal in the photograph of 1993.
   k.side(-1.3,5.36,9.5,5.36,0,L=>{cladding(k,L,12.6,16.06,Array.from({length:8},(_,i)=>1.2*(i+1)),[13.8,15.05],{tones:['#6d594e','#69554b','#715d52'],g:.02});k.use('paintwall','#5d4c43',()=>k.box(0,.0,12.56,L,.3,12.6,''))});k.side(-2.6,5.36,-1.3,5.36,0,L=>tiled(k,()=>k.wall(0,13.8,L,15.28,[],{reveal:false})))
   band(k,RIGHT93,15.72,16.06);cuts(k,BAND93,12.61,13.79);cuts(k,BAND93,15.29,16.05)
   // Ribbon window of the left volume.
   const t=trail(LEFT.slice(0,-1)),n=Math.round(t.L/1.5);for(let i=0;i<n;i++){const a=t.at(t.L*i/n),b=t.at(t.L*(i+1)/n);k.side(a[0],a[1],b[0],b[1],0,L=>{k.glass(0,13.8,L,15.28,{y:.14,type:'ward',tint:'#b9c9c6'});k.use('alu','#9b9e9c',()=>{k.box(-.03,.05,13.8,.03,.16,15.28,'kt');k.fine(()=>{k.box(0,.07,13.8,L,.15,13.86,'k');k.box(0,.07,15.22,L,.15,15.28,'kt')})})})}
  })
  stage(k,.25,.7,()=>{ // the drum with its planter
   band(k,DRUMLINE,12.3,16.95);cuts(k,DRUMLINE,12.32,16.94,5.2,5.2);k.use('paintwall','#d6d2c6',()=>k.sweep([[0,0],[.05,.02],[.05,.1],[-.32,.1],[-.32,-.55]],DRUMLINE,16.95,{ends:false}))
   k.use('ground','#4b3d2e',()=>k.prism([...shift(DRUMLINE,-.3).slice(1),[9.8,-3.4]],16.2,16.5));tiled(k,()=>k.box(DRUM93.end-.3,-3.42,12.4,DRUM93.end,-.3,13.1,''))
  })
  // The ribbon window of the link runs on over the end of the drum.
  k.piece({birth:.7},()=>{k.glass(23.45,14.45,24.63,15.98,{y:-5.665,type:'clear',tint:'#8fa5a4'});k.use('alu','#4a4f4f',()=>{k.box(23.4,-5.69,14.4,24.64,-5.6,14.45,'k');k.box(23.4,-5.69,14.45,23.45,-5.6,15.98,'kbt')})})
  k.piece({birth:.86},()=>k.sign(SIGN.crest,15.38,13.46,2.54,2.92,{y:-5.66,depth:.05,edge:'#b7a679'}))
  // Roof of the link to the Central Block, planted like the terrace in front of it.
  stage(k,.3,.74,()=>{
   band(k,LINK,15.95,17.93);cuts(k,LINK,15.97,17.92);k.use('ground','#4b3d2e',()=>k.sweep([[-.34,-.16],[-1.25,-.16]],LINK,17.93,{ends:false}));k.use('concrete','#bdb8ab',()=>k.sweep([[-1.25,-.3],[-1.25,-.1],[-1.37,-.1],[-1.37,-.32]],LINK,17.93));k.fine(()=>along(k,LINK,[3.4,8.6,14,18.6],()=>WALL.spout(k,0,17.42,{out:.16,r:.03,colour:'#c9c7bd',mat:'plastic'})));k.use('paintwall','#d6d2c6',()=>k.sweep([[0,0],[.04,.02],[.04,.08],[-.34,.08],[-.34,-.4]],LINK,17.93,{ends:false}))
   k.use('paintwall','#c8c4b8',()=>k.prism([...shift(LINK,-.28),[45.4,-10.8],[41,-6.5],[34,-11.3],[25.3,-4]],16,16.04,{top:false,bottom:true,sides:false}))
   const g=trail(shift(LINK,-.36))
   for(let i=0;i<13;i++){const a=g.at(g.L*i/13),b=g.at(g.L*(i+1)/13);k.side(a[0],a[1],b[0],b[1],0,L=>{k.glass(0,13.5,L,16.02,{y:.05,type:'clear',tint:'#8fa5a4'});k.use('alu','#4a4f4f',()=>k.box(-.025,.01,13.5,.025,.1,16.02,'kt'))})}})
  // Walls below: tile beside the drive, pale green glazing to the entrance halls, plastered columns.
  stage(k,.2,.7,()=>{
   k.side(8.45,18.9,8.45,8.2,0,L=>{tiled(k,()=>k.wall(0,3.6,L,12.72,[{x:.35,z:9.18,w:1,h:2.12,depth:.12},{x:4.9,z:3.95,w:1.9,h:2.3,depth:.12}],{depth:.12}));k.use('paint','#5d6c6a',()=>{k.box(.35,.1,9.18,1.35,.14,11.3,'kb');k.box(4.9,.1,3.9,6.8,.14,6.25,'kb')});k.use('steel','#a9aba8',()=>{k.box(1.2,.03,10.2,1.24,.1,10.35,'k');k.box(5.83,.086,3.9,5.87,.1,6.25,'kb')})})
   k.side(8.45,8.2,9.3,8.2,0,L=>tiled(k,()=>k.wall(0,6.62,L,12.72,[],{reveal:false})))
   k.side(9.3,8.2,9.3,-.3,0,L=>{const w=[];for(let i=0;i<4;i++)w.push({x:.45+i*2.05,z:8.2,w:1.7,h:2.6,depth:.14});tiled(k,()=>k.wall(0,6.62,L,12.72,w,{depth:.14}));for(const h of w)k.window(h.x,h.z,h.w,h.h,{y:.08,cols:2,rows:1,transom:.3,mat:'alu',colour:'#8b9091',type:'lobby',tint:'#bcd2cb',sill:0})})
  })
  const g={trans:[9.6],type:'lobby',tint:'#c1ddd4'}
  stage(k,.4,.86,()=>{for(const [a,b,n] of [[9.62,17.12,5],[18.68,24.9,4]])k.frame(a,-.3,0,0,()=>shopfront(k,b-a,Z.hall,12.4,n,g))})
  for(const [c,a,b] of [[COL.A,3.6,12.7],[COL.B,3.6,12.7],[COL.C,3.6,15.75],[COL.D,3.6,15.75],[[17.9,0],7.12,12.4]])pillar(k,c,a,b,.775,.5)
 })
}
// Movement joints in a tiled band, one about every six metres, dark and a little proud of the grout. In the frame of a point on a path x runs along it and -y is outside.
const along=(k,path,ds,fn)=>{const t=trail(path);for(const d of ds){const p=t.at(d<0?t.L+d:d);k.frame(p[0],p[1],0,p[2],()=>fn(d))}}
const cuts=(k,path,z0,z1,step=6,from=2.6)=>{const L=trail(path).L,n=max(1,Math.round((L-from*2)/step));k.fine(()=>k.use('flat','#8d8b83',()=>along(k,path,Array.from({length:n+1},(_,i)=>from+(L-from*2)*i/n),()=>k.box(-.006,-.004,z0,.006,.012,z1,'kb'))),.5)}
// Square stones with open joints on a darker bed.
const flags=(k,R,z,s,tones,bed='#6b675f')=>{k.use('flat',bed,()=>k.prism(R,z-.05,z-.024,{sides:false}));panels(k,R,z,s,s,{up:true,gap:.014,tones})}
// Sprinkler heads, loudspeakers and an inspection flap in a soffit; [u,v] places.
function overhead(k,z,heads,speakers=[],flaps=[]){k.fine(()=>{
 k.use('satin','#b9bab4',()=>{for(const [u,v] of heads)k.piece({},()=>k.lathe([[.017,-.058],[.011,-.012],[.04,0]],u,v,z,6))});k.use('panel','#8a8b8a',()=>{for(const [u,v] of speakers)k.piece({},()=>k.lathe([[.0001,-.014],[.1,-.014],[.118,0]],u,v,z,10))})
 k.use('flat','#5d5e5e',()=>{for(const [u,v,s=.3] of flaps)k.piece({},()=>{for(const [a,b,c,e] of [[-s,-s,s,-s+.008],[-s,s-.008,s,s],[-s,-s,-s+.008,s],[s-.008,-s,s,s]])k.face([[u+a,v+e,z-.004],[u+c,v+e,z-.004],[u+c,v+b,z-.004],[u+a,v+b,z-.004]])})})},.5)}
// Column in white tile with a dark ring at its head.
const pillar=(k,c,a,b,r,birth)=>k.piece({birth},()=>{tiled(k,()=>k.cylinder(...c,a,b-.1,r,r,r>.6?24:18,{caps:false}));k.use('flat','#2a2d2e',()=>k.cylinder(...c,b-.1,b,r-.03,r-.03,18,{caps:false}))})
// The entrance under the terrace as it was from 1991 to the summer of 2008, still standing when the new tower was finished: a tiled
// canopy with a steel rail, a smooth dark soffit with small round lamps, and the hall behind one curve of frameless clear glass.
function canopy91(k,clear){inF(k,()=>{
 const cover=[...shift(TERR91,-.29),...site2f([[8.24,-21.75],[10.32,-25.38],[10.3,-19.8]]),...GLASS91.slice().reverse()],dark='#8b908f'
 stage(k,0,.3,()=>k.use('paintwall',dark,()=>panels(k,cover,12.36,2.4,2.4,{gap:0,back:'#8b908f'})))
 stage(k,.2,.6,()=>{
  band(k,TERR91,12.28,14.15);k.use('paintwall','#d6d2c6',()=>k.sweep([[0,0],[.04,.02],[.04,.08],[-.34,.08],[-.34,-.65]],TERR91,14.15,{ends:false}));k.use('ground','#4b3d2e',()=>k.sweep([[-.34,-.3],[-1.1,-.3]],TERR91,14.15,{ends:false}))
  flags(k,[...shift(TERR91,-.3),...shift(LINK,-.06).reverse()],13.52,.9,['#9a9386','#948d80','#a29b8d','#8d8679'],'#5f5a51');k.use('concrete','#bdb8ab',()=>k.sweep([[-1.1,-.34],[-1.1,-.2],[-1.22,-.2],[-1.22,-.64]],TERR91,14.15));cuts(k,TERR91,12.3,14.14)
  k.fine(()=>along(k,TERR91,[2.2,6.6,11,15.4,19.8,24.2],()=>WALL.spout(k,0,13.36,{out:.15,r:.03,colour:'#c9c7bd',mat:'plastic'})));for(const s of [7,17.5]){const p=trail(shift(TERR91,-1.75)).at(s);ROOF.outlet(k,p[0],p[1],13.522,{s:.22})}
  k.side(...toF(8.3,-19.3),...toF(8.3,-21.9),0,L=>tiled(k,()=>k.box(0,0,10.35,L,.14,14.3)))
  const r=trail(shift(TERR91,-.16)),n=Math.round(r.L/1.25),line=Array.from({length:n*2+1},(_,i)=>r.at(r.L*i/n/2));k.use('steel','#b4b7b5',()=>{for(let i=0;i<=n;i++){const p=line[i*2];k.piece({},()=>k.box(p[0]-.02,p[1]-.02,14.2,p[0]+.02,p[1]+.02,15.16,''))}for(let i=0;i<n;i+=3){const q=line.slice(i*2,min(line.length,i*2+7));k.piece({},()=>{for(let j=0;j<5;j++)k.tube(q.map(p=>[p[0],p[1],14.36+j*.2]),j===4?.026:.016,5)})}})
 })
 for(const p of SLIM91)pillar(k,toF(...p),7.12,12.36,.41,.3);for(const p of [...THICK91,toS(26.85,0)])pillar(k,toF(...p),7.12,12.36,.775,.34)
 // small round lamps with pale rims
 stage(k,.7,.85,()=>k.fine(()=>{for(let x=-17;x<10;x+=3.1)for(let y=-24;y<-8;y+=2.9){const q=toF(x+(Math.round((y+24)/2.9)%2?1.4:0),y),near=Math.min(...cover.map((a,i)=>{const b=cover[(i+1)%cover.length],l=(b[0]-a[0])**2+(b[1]-a[1])**2||1,t=sat(((q[0]-a[0])*(b[0]-a[0])+(q[1]-a[1])*(b[1]-a[1]))/l);return hypot(a[0]+(b[0]-a[0])*t-q[0],a[1]+(b[1]-a[1])*t-q[1])}));if(near<.7||!inRing(cover,...q))continue
  k.piece({},()=>{k.use('panel','#8e8f89',()=>k.lathe([[.085,-.03],[.14,-.026],[.15,0]],...q,12.342,12));k.use('lamp','#c9b48c',()=>k.lathe([[.0001,0],[.085,0]],...q,12.325,10))})}}))
 // Hall: stone floor, warm ceiling full of downlights, plain walls; one step of stone runs out to the footway.
 stage(k,.3,.6,()=>{
  flags(k,shift2(HALL91,-.02),Z.hall+.034,1.2,['#9a8e78','#93876f','#a0947e'],'#6a604e')
  k.use('stonepanel','#8f836e',()=>{k.prism(HALL91,7,Z.hall+.012);k.prism([...FRONT.slice(0,4),toF(-2.6,-10.2),...GLASS91.filter(p=>toS(...p)[0]<-2.6).reverse()],7,Z.hall)})
  k.use('concrete','#8f8a80',()=>k.prism(HALL91,12.36,12.37,{sides:false}));k.mat('panel','#6f6a60');panels(k,shift2(HALL91,-.12),12.3,2.4,2.4,{gap:.012,tones:['#6f6a60','#6b665c'],back:'#4b473f'});k.use('lamp','#ffcf7a',()=>{const R=shift2(HALL91,-.6);for(let u=10.2;u<50;u+=1.7)for(let v=-16.5;v<9;v+=2.3)if(inRing(R,u,v))k.piece({},()=>k.lathe([[.0001,0],[.11,0]],u,v,12.27,10))})
  const face=(a,b,o=1)=>k.side(...toF(...a),...toF(...b),0,L=>{k.piece({},()=>k.frame(0,-.035,0,0,()=>{k.use('paintwall','#5d594f',()=>k.wall(0,9.6,L,12.3,[],{reveal:false}));k.use('varnish','#46392c',()=>k.wall(0,7.2,L,9.6,[],{reveal:false}));k.use('polished','#5f564a',()=>k.box(0,-.03,7.2,L,.0,7.36,'k'))}))})
  const S=p=>toS(...p);face(S([9.05,9.4]),S([34.6,9.4]));face(S([34.6,9.4]),[-17.5,-1.2]);face([-17.5,-1.2],[2.9,-1.2]);face([2.9,-1.2],[3.3,-6.4]);face([3.3,-6.4],[8.7,-12.2]);face([8.7,-12.2],[12.2,-20.2]);face([12.2,-20.2],[10.2,-19.75]);face(S([9.05,-.3]),S([9.05,9.4]))
  tiled(k,()=>k.side(9.08,9.4,9.08,-.3,0,L=>k.wall(0,7.2,L,12.36,[],{reveal:false}))) // outer side of the wall above the car park
  k.side(...toF(-9.5,-3.4),...toF(-3.5,-3.4),0,L=>k.piece({},()=>{k.use('varnish','#6d4c33',()=>k.box(0,0,7.2,L,.7,8.25,''));k.use('polished','#d3c7b0',()=>k.box(-.06,-.1,8.25,L+.06,.76,8.31,''))}))
 })
 // The glass: panes of 1.4 m with bare joints, a dark slot over them, and two doors framed in red-brown stone.
 const t=trail(GLASS91),n=Math.round(t.L/1.38),w=t.L/n,at=i=>t.at(min(t.L-.001,i*w)),door=DOORS91.map(d=>Math.round(d/w)-1),pane={tint:'#86a39a',body:.13,mirror:.15}
 stage(k,.55,.9,()=>{for(let i=0;i<n;i++){const a=at(i),b=at(i+1),d=door.some(q=>i>=q&&i<q+3);k.side(a[0],a[1],b[0],b[1],0,L=>{k.piece({},()=>{k.use('flat','#202527',()=>k.box(0,-.03,12.2,L,.12,12.36,'k'));k.use('steel','#9db3ac',()=>{k.box(0,-.05,12.15,L,.05,12.2,'');if(!d)k.box(0,-.03,7.2,L,.03,7.25,'b')});k.use('rubber','#2b3032',()=>k.box(-.008,-.012,d?9.98:7.25,.008,.012,12.15,'tb'))});clear.pane(k,.012,d?9.99:7.25,L-.012,12.15,0,pane)})}
  for(const q of door){const a=at(q),b=at(q+3);k.side(a[0],a[1],b[0],b[1],0,L=>{k.piece({},()=>k.use('stonepanel','#a48479',()=>{for(const x of [0,L-.44])k.box(x,-.26,7.2,x+.44,.24,9.55,'b');k.box(0,-.26,9.55,L,.24,9.98,'')}))
   const m=(L-.88)/4;for(let i=0;i<4;i++)k.piece({},()=>{const x=.44+i*m,y=i%3?.02:-.05;k.use('alu','#5b4c44',()=>{k.box(x,y,7.21,x+.06,y+.05,9.55,'t');k.box(x+m-.06,y,7.21,x+m,y+.05,9.55,'t');k.box(x+.06,y,7.21,x+m-.06,y+.05,7.32,'');k.box(x+.06,y,9.44,x+m-.06,y+.05,9.55,'t')});clear.pane(k,x+.06,7.32,x+m-.06,9.44,y+.025,pane)})})}})
})}

// ==== 4. The renewal of 2007-08: metal soffits with deep edges, panelled walls, cased columns, the grey gallery box.
const BOXLINE=[[7.95,5.36],[7.95,-3.42],...arc(...BOX.c,BOX.r,180,270,14).slice(1),[BOX.end,-5.62],[BOX.end,-3.36]]
const GREYS=['#b3b6b8','#b0b3b5','#b6b9ba'],WALLS=['#bbb9b3','#b8b6b0','#bebcb6']
// Edge of a suspended volume: fascia, shadow slot and a lip that hangs a little below the soffit.
function edge(k,path,z,h=.42){
 k.piece({},()=>{k.use('panel',TRIM,()=>{k.sweep([[-.24,.1],[-.24,0],[.02,0],[.02,.17],[-.08,.17]],path,z);if(h)k.sweep([[-.08,.26],[.1,.26],[.1,h],[-.03,h]],path,z)});if(h)k.use('flat','#141617',()=>k.sweep([[-.08,.17],[-.08,.26]],path,z,{ends:false}))})
}
function metal08(k,by){
 const dot=SIGN.dot // by: the lenses, a build of their own because they only show while they are lit
 inF(k,()=>{
  const back='#8d9294' // laid board by board, then filled: the photographs show no joint in any of these soffits
  // Soffits: the low one over the drop-off, the high one over the corner column, and the one under the gallery box. Grey metal, not white:
  // in three street photographs they are hardly lighter than the panelled walls in the same shade.
  stage(k,.05,.4,()=>k.mat('panel',SOFFIT)&&(
   panels(k,[...shift(LEFT,-.21).slice(0,-1),[7.95,5.57],[8.92,5.57],[8.92,8.17],[8.38,8.17],[8.38,19]],Z.left,1.37,1.635,{u0:-5.95,v0:8.23,gap:0,back}),
   panels(k,[...shift(RIGHT,-.21),[7.93,5.34],[-1.93,5.34]],Z.right,1.35,1.25,{u0:.18,v0:.9,gap:0,back}),
   panels(k,[...shift(BOXLINE,-.21).slice(0,-1),[24.09,-.34],[8.99,-.34],[8.99,5.36]],Z.box,1.28,1.41,{u0:9.29,v0:-5.41,gap:0,back})),(x,y)=>sat((x+48)/60))
  stage(k,.2,.6,()=>{edge(k,LEFT,12.65);edge(k,BOXLINE,12.4,.67);edge(k,RIGHT,15.9,0)})
  // Downlights on the measured grid.
  stage(k,.45,.7,()=>{
   for(let i=0;i<5;i++)for(let j=0;j<4;j++){const u=-3.9+2.74*i,v=7.43+3.27*j;if((i===0||i===4)&&j===3&&i)continue;spot(k,dot,u,v,Z.left,{by,power:(i+j)%2?0:.13,radius:9})}
   for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(i||j<2||1)spot(k,dot,1.53+2.7*i,4-2.48*j,Z.right,{by,power:i===1?.12:0,radius:9})
   for(let i=0;i<6;i++)for(let j=0;j<2;j++)spot(k,dot,10.57+2.56*i-(j?1.42:0),-1.86-2.75*j,Z.box,{by,r:j?.09:.2,lens:j?.05:.13,power:(i+j)%2?.12:0,radius:8})
   spot(k,dot,9.06,3.6,Z.box,{by});for(let i=0;i<6;i++)spot(k,dot,9.3+2.54*i,-1.86,Z.box,{by})
   overhead(k,Z.left,Array.from({length:12},(_,i)=>[-2.53+2.74*(i%4),9.06+3.27*Math.floor(i/4)]),[[-1.2,8.2],[4.3,11.4],[-1.2,14.7]],[[5.6,8.4],[-3.4,12.4,.24]]);overhead(k,Z.right,Array.from({length:6},(_,i)=>[2.88+2.7*(i%2),2.76-2.48*(i>>1)]),[[4.2,2.8]],[[6.4,-1.2]]);overhead(k,Z.box,Array.from({length:5},(_,i)=>[11.85+2.56*i,-3.2]),[[13.1,-1],[20.8,-1]],[[16.4,-4.4],[22.2,-1.2,.24]])
  })
  // Gallery box: rounded corner, open joints, planted top.
  stage(k,.3,.72,()=>{
   k.side(7.95,5.36,7.95,-3.35,0,L=>cladding(k,L,13.07,15.94,[.86,2.49,3.94,5.45,6.96],[14.72],{tones:GREYS}))
   k.use('flat',DARK,()=>{k.cylinder(...BOX.c,13.07,BOX.top,BOX.r-.035,BOX.r-.035,14,{caps:false,arc:[180,270]});k.box(7.99,-3.42,15.9,8.1,-3.3,BOX.top,'')})
   const H=[13.07,14.72,16.45,BOX.top];for(let j=0;j<3;j++)for(let i=0;i<4;i++)k.use('panel',GREYS[(i+j)%3],()=>k.cylinder(...BOX.c,H[j]+.006,H[j+1]-.006,BOX.r,BOX.r,6,{caps:false,arc:[180+i*22.5+.16,202.5+i*22.5-.16]}))
   k.side(10.15,-5.62,BOX.end,-5.62,0,L=>cladding(k,L,13.07,BOX.top,Array.from({length:9},(_,i)=>.95+1.45*i),[14.72,16.45],{tones:GREYS}))
   k.side(BOX.end,-5.62,BOX.end,-3.36,0,L=>cladding(k,L,13.07,BOX.top,[1.1],[14.72,16.45],{tones:GREYS}))
   k.use('panel',TRIM,()=>k.sweep([[-.06,0],[.035,0],[.035,.07],[-.32,.07],[-.32,-.4]],[[7.95,-3.36],...BOXLINE.slice(1,-1),[BOX.end,-3.4]],BOX.top));k.use('ground','#4b3d2e',()=>k.prism([...shift(BOXLINE.slice(1,-1),-.3),[24,-3.4],[8.3,-3.4]],17.7,17.95))
  },(x,y,z)=>(z-12)/7)
  k.piece({birth:.9},()=>k.side(10.15,-5.62,BOX.end,-5.62,0,()=>k.sign(SIGN.crestDark,6.07,14.6,2.87,3.03,{y:-.05,depth:.09,edge:'#1c1f22'})))
  // Column cases.
  const J=[4.85,6.69,8.53,10.36,12.18,14]
  stage(k,.25,.85,()=>{casing(k,COL.A,3.7,12.71,J);casing(k,COL.B,3.7,12.71,J);casing(k,COL.C,6.6,15.96,J);casing(k,COL.D,6.6,12.44,J);casing(k,[17.9,0],Z.deck,12.44,J)},(x,y,z)=>(z-4)/12)
  panelWall(k);fittings(k)
  // Lip of the link's roof.
  stage(k,.35,.75,()=>{
   k.use('panel','#dcdad2',()=>k.sweep([[-.3,-.06],[.28,-.06],[.34,.02],[.34,.26],[.28,.33],[-.5,.33],[-.5,.16]],LINK,17.46))
   linkTop(k)
  })
  // Copper tape round the top of the gallery box, and the hose that waters its hedge.
  k.piece({birth:.93},()=>{ROOF.lightningTape(k,shift(BOXLINE.slice(1,-1),-.14),BOX.top+.07,{step:1.2,rods:7,rod:.4});k.fine(()=>k.use('rubber','#26282a',()=>k.tube(shift(BOXLINE.slice(3,-1),-.62).map(([u,v],i)=>[u,v,17.98+.012*(i%2)]),.011,5)))})
 })
}
// Roof of the link as the aerial views of 2014-17 show it: pale square paving, and from the middle to the Central Block a kerbed bed along the parapet.
const LINKBED=LINK.slice(4)
function linkTop(k){
 const R=shift2(LINKROOF,-.4),B=LINKBED;flags(k,R,17.665,.75,['#aca79b','#a59f93','#b3aea2','#9f998d'])
 k.use('concrete','#b9b4a8',()=>k.sweep([[.06,0],[.06,.25],[-.06,.25],[-.06,0]],shift(B,-1.72),17.64));k.use('ground','#4b3d2e',()=>k.prism([...shift(B,-.5),...shift(B,-1.66).reverse()],17.62,17.85,{sides:false}))
 ROOF.lightningTape(k,shift(LINK,-.12),17.79,{step:1.2,rods:7,rod:.4});for(const s of [3,8.4,15.2]){const p=trail(shift(LINK,s>10?-2.1:-.85)).at(s>10?s-1:s);ROOF.outlet(k,p[0],p[1],17.667,{s:.22})}
 k.fine(()=>{k.use('rubber','#26282a',()=>k.tube(shift(B,-1.1).map(([u,v],i)=>[u,v,17.875+.014*(i%2)]),.011,5));k.use('panel','#d3d1c8',()=>along(k,shift(B,-1.72),[2.2],()=>k.box(-.16,.08,17.67,.16,.26,18.02,'b')))}) // drip hose and its valve box
}
// What followed in the autumn of 2008, once the old canopy had come down: the pale terrace with its ribbed edge and three more
// slim columns, closed walls along the lane, and the glass front with the revolving door in today's line.
function late08(k,by,clear){
 const dot=SIGN.dot,J=[4.85,6.69,8.53,10.36,12.18,14];inF(k,()=>porch(k,1));wing(k,1)
 inF(k,()=>{
  stage(k,0,.2,()=>k.use('concrete','#8f8a7f',()=>{
   k.prism([...shift(TERRACE,-.16).slice(18),toF(8.2,-21.75),...shift(TERR91,-.18).slice(18).reverse()],13.12,13.46,{bottom:true});k.prism([toF(5.75,-21.75),toF(8.42,-21.75),toF(8.42,-19.1),toF(5.55,-20.2)],13.9,14.16,{bottom:true})
   k.side(...FRONT[4],34.6,1.2,7,L=>k.box(0,-.28,0,L,-.07,5.5,'bt'));k.side(...toF(5.25,-9.2),...toF(-1.2,-8.25),7,L=>k.box(0,-.2,0,L,0,5.95,'bt'))}))
  stage(k,.12,.5,()=>k.mat('panel',SOFFIT)&&panels(k,COVER,13.02,1.45,1.45,{tones:['#cbc8be'],gap:0,back:'#8a877d'}),(x,y)=>sat((x+16)/28))
  stage(k,.34,.46,()=>{for(let i=0;i<CASED.length-1;i++)k.piece({},()=>k.use('panel','#cbc8be',()=>k.sweep([[0,0],[0,.56]],CASED.slice(i,i+2),12.46,{ends:false})))
   k.piece({},()=>{k.use('panel','#cbc8be',()=>k.prism(CASING,12.46,12.5,{sides:false,top:false,bottom:true}))});cuts(k,CASED.slice(1,6),12.47,13,1.45,.7)})
  stage(k,.5,.7,()=>{
   const t=trail(shift(TERRACE,-1.5));for(let i=0;i<9;i++){const p=t.at(1.2+i*(t.L-2.4)/8);spot(k,dot,p[0],p[1],13.02,{by,late:1,power:i%2?.14:0,radius:8,tint:'#ffe2b0'})}
   const d=trail(shift(FRONT.slice(1),1.6));for(let i=0;i<8;i++){const p=d.at(1.2+i*2.2);spot(k,dot,p[0],p[1],13.02,{by,late:1,power:i%2?0:.14,radius:8,tint:'#ffe2b0'})}
   const l=trail(site2f(LANE.slice(9,28)));for(let i=0;i<9;i++){const p=l.at(1+i*2.35);if(inRing(COVER,p[0],p[1])&&!inRing(CASING,p[0],p[1]))spot(k,dot,p[0],p[1],13.02,{by,late:1,r:.12,lens:.07,power:i%2?.14:0,radius:9,tint:'#ffe2b0'})}
  })
  stage(k,.72,.82,()=>{const t=trail(shift(TERRACE,-2.7)),H=[];for(let d=2;d<t.L-1;d+=2.7){const p=t.at(d);if(inRing(COVER,p[0],p[1])&&!inRing(CASING,p[0],p[1]))H.push(p)}const e=trail(shift(FRONT.slice(1),2.9)),S=[2,6.4,10.8].map(d=>e.at(d)).filter(p=>inRing(COVER,p[0],p[1]));overhead(k,13.02,H,S,[[27.6,-11.2],[37.4,-12.4,.24]])})
  stage(k,.15,.45,()=>{for(const p of POSTS)casing(k,toF(...p),Z.deck,13.01,J,.44)},(x,y,z)=>(z-4)/12)
  atDoor(k)
  // Terrace: ribbed white parapet with a line of light at its foot, stone paving, and the lip of the link's roof.
  stage(k,.3,.7,()=>{
   const rib=[[-.29,-.04],[-.29,0],[.02,0],[.02,.16],[-.05,.16],[-.05,.2]];for(let i=0;i<5;i++){const z=.22+i*.29;rib.push([0,z],[0,z+.262],[-.022,z+.262])}rib.push([-.022,1.69],[.03,1.69],[.03,1.76],[-.26,1.76],[-.26,.5])
   k.use('panel','#d3d1c9',()=>k.sweep(rib,TERRACE,13.04));k.use('glow','#e8d6b2',()=>k.fine(()=>k.sweep([[-.036,.165],[-.036,.196]],TERRACE,13.04,{ends:false})))
   flags(k,[...shift(TERRACE,-.27),...shift(LINK,-.05).reverse()],13.56,.9,['#b3ab9b','#aba393','#bab2a3','#a59d8d'])
   const b=[[5.12,-17.5],[4.2,-18.6],[3.05,-22.85]];k.use('concrete','#b9b4a8',()=>k.sweep([[.06,0],[.06,.34],[-.06,.34],[-.06,0]],site2f(b),13.54));k.use('ground','#4b3d2e',()=>k.prism(site2f([[3.08,-22.8],[5.4,-21.7],[5.2,-17.55],[4.24,-18.6]]),13.56,13.8,{sides:false}))
   for(const s of [6,14.5,24]){const p=trail(shift(TERRACE,-.62)).at(s);ROOF.outlet(k,p[0],p[1],13.562,{s:.22})}ROOF.lightningTape(k,shift(TERRACE,-.2),14.8,{step:1.2,rods:0})
   cuts(k,TERRACE.slice(1),13.25,14.72,4.4,2)
  })
  stage(k,.72,.8,()=>k.use('steel','#aeb1b0',()=>{const r=shift(TERRACE,-.13);k.tube(r.map(p=>[...p,15.02]),.025,7);const t=trail(r);for(let i=0;i<=16;i++){const p=t.at(t.L*i/16);k.cylinder(p[0],p[1],14.78,15.02,.014,.014,6,{caps:false})}}))
  const g={clear,trans:[10.05],colour:'#8d9294',o:{tint:'#8fc0b4',body:.2,mirror:.07}},doors=(i,j)=>i>=1&&i<=4&&j===0
  stage(k,.4,.85,()=>{
   k.side(...FRONT[0],...FRONT[1],0,L=>shopfront(k,L,Z.hall,12.46,3,g))
   const h={...g,trans:[9.75,11.4],o:{tint:'#c9d8cf',body:.07,mirror:.06}};for(const [i,n] of [[1,4],[2,6],[3,4]])k.side(...FRONT[i],...FRONT[i+1],0,L=>{shopfront(k,L,Z.hall,13,n,i===2?{...h,open:doors}:h);if(i===2)entrance(k,clear,L/n)})
  })
 })
}
// What stands under the terrace beside the doors: a rail for the taxi queue, a wheelchair for whoever is helped out of a car, a litter bin, hand disinfectant, a notice.
function atDoor(k){
 const z=Z.hall,q=trail(shift(KERB.slice(3,12),-.62));stage(k,.88,.95,()=>{
  const n=5,P=Array.from({length:n},(_,i)=>q.at(.5+i*1.25));k.use('steel','#c3c6c5',()=>{for(const [u,v] of P)k.piece({},()=>{k.cylinder(u,v,z+.012,z+.92,.024,.024,8);k.lathe([[.0001,.014],[.09,.012],[.1,0]].reverse(),u,v,z,10)});k.piece({},()=>k.tube(P.map(p=>[p[0],p[1],z+.93]),.024,8));k.fine(()=>k.piece({},()=>k.tube(P.map(p=>[p[0],p[1],z+.5]),.014,6)))})
  k.side(...FRONT[2],...FRONT[3],0,L=>{const w=L/6
   DOOR.wheelchair(k,w*.45,-.75,z,{deg:-12,period:2000});k.piece({},()=>{const x=w*5.55;k.use('steel','#b4b7b5',()=>{k.cylinder(x,-.42,z,z+.72,.17,.17,14,{caps:false});k.lathe([[.17,.72],[.17,.75],[.1,.77],[.1,.72]],x,-.42,z,14)});k.use('flat','#17191a',()=>k.lathe([[.0001,.735],[.1,.735]],x,-.42,z,10))})
   k.piece({},()=>{const x=w*.93;k.use('steel','#c3c6c5',()=>{k.lathe([[.0001,.02],[.13,.018],[.14,0]].reverse(),x,-.32,z,12);k.cylinder(x,-.32,z+.018,z+1.16,.016,.016,8)});k.use('panel','#e9ebe8',()=>k.box(x-.06,-.4,z+.86,x+.06,-.3,z+1.14,''));k.use('plastic','#3f7f9b',()=>k.box(x-.045,-.405,z+.9,x+.045,-.4,z+.99,'k'))})
   k.piece({},()=>{const x=w*5.1;k.use('steel','#a7aaa8',()=>{for(const s of [-.24,.24])k.box(x+s-.012,-.5,z,x+s+.012,-.476,z+1.25,'b');k.box(x-.3,-.7,z,x-.2,-.28,z+.02,'b');k.box(x+.2,-.7,z,x+.3,-.28,z+.02,'b')});k.use('panel','#f0eee6',()=>k.box(x-.26,-.515,z+.55,x+.26,-.5,z+1.28,''));k.use('panel','#3f5a56',()=>k.box(x-.24,-.522,z+1.12,x+.24,-.515,z+1.25,'k'));k.fine(()=>k.use('flat','#7b7f7e',()=>{for(let i=0;i<6;i++)k.box(x-.2,-.52,z+1.02-i*.07,x+.2-.06*(i%3),-.515,z+1.035-i*.07,'k')}))})})
 },()=>.5)
}
// Panelled wall behind the drop-off, with the crest on its projecting middle bay and the cash machines below.
function panelWall(k){
 const H=[6.7,8.56,10.42,12.3]
 stage(k,.3,.78,()=>{
  k.side(8.4,18.9,8.4,8.2,0,L=>{
   const door=(x,z)=>x>.35&&x<1.35&&z>9.18&&z<11.3
   k.use('granite','#5d5b57',()=>{k.box(0,-.012,3.6,2.85,.02,4.1,'kb');k.box(7.6,-.012,3.6,L,.02,4.1,'kb')})
   cladding(k,2.85,4.1,12.68,[.35,1.35],[6.7,8.56,9.18,11.3,12.3],{tones:WALLS,mat:'panel',hole:door})
   k.frame(7.6,0,0,0,()=>cladding(k,L-7.6,4.1,12.68,[1.04,2.07],H,{tones:WALLS,mat:'panel'}))
   k.use('panel',WALLS[0],()=>{k.box(.37,.0,9.2,1.33,.03,11.28,'kb');k.box(-.2,0,4.1,-.006,.12,12.68,'kb')});k.fine(()=>k.use('panel','#8f9294',()=>{k.box(1.18,-.045,10.1,1.22,0,10.4,'k');k.box(.35,-.02,9.18,.39,.01,11.3,'kb');k.box(1.31,-.02,9.18,1.35,.01,11.3,'kb');k.box(.35,-.02,11.26,1.35,.01,11.3,'k')}));k.sign(SIGN.stair,.62,10.55,.42,.16,{y:-.012})
  })
  k.side(8.4,8.2,8.95,8.2,0,L=>cladding(k,L,4.1,12.68,[],H,{tones:WALLS,mat:'panel'}))
  // The bay: flat front, quarter-round flanks.
  for(const [v,a] of [[15.6,90],[11.75,180]]){k.use('flat',DARK,()=>k.cylinder(8.4,v,3.6,12.68,.42,.42,8,{caps:false,arc:[a,a+90]}));const Q=[3.6,4.1,...H,12.68];for(let i=0;i<Q.length-1;i++)k.use(i?'panel':'granite',i?'#b9bbbb':'#5d5b57',()=>k.cylinder(8.4,v,Q[i]+.006,Q[i+1]-.006,.45,.45,8,{caps:false,arc:[a+.5,a+89.5]}))}
  k.side(7.95,15.6,7.95,11.75,0,L=>{
   const X=[1.5,3.5];k.use('granite','#5d5b57',()=>{k.box(0,-.012,3.6,1.5,.02,4.1,'kb');k.box(3.5,-.012,3.6,L,.02,4.1,'kb')})
   k.use('flat',DARK,()=>{k.face([[0,.035,6.78],[L,.035,6.78],[L,.035,12.68],[0,.035,12.68]]);k.face([[0,.035,4.1],[1.5,.035,4.1],[1.5,.035,6.78],[0,.035,6.78]]);k.face([[3.5,.035,4.1],[L,.035,4.1],[L,.035,6.78],[3.5,.035,6.78]])})
   const cell=(x0,x1,z0,z1,no='kb')=>k.use('panel',WALLS[Math.floor(k.rand()*3)],()=>k.box(x0+.006,0,z0+.006,x1-.006,.035,z1-.006,no));cell(0,1.5,4.1,6.78,'kbr');cell(3.5,L,4.1,6.78,'kbl');for(let i=0;i<3;i++){const Q=[6.78,...H.slice(1),12.68];for(let j=0;j<4;j++)cell(L*i/3,L*(i+1)/3,Q[j],Q[j+1])}
   atm(k,...X)
   k.piece({birth:.92},()=>k.sign(SIGN.crestDark,1.33,9,1.55,1.71,{y:-.03,depth:.07,edge:'#1c1f22'}))
  })
 },(x,y,z)=>(z-4)/9)
}
// Alcove with two cash machines under a lit header.
function atm(k,x0,x1){k.piece({birth:.86},()=>{
 const d=.66,z0=3.9,z1=6.78;k.use('panel','#6b6862',()=>{k.face([[x0,0,z0],[x0,d,z0],[x0,d,z1],[x0,0,z1]]);k.face([[x1,d,z0],[x1,0,z0],[x1,0,z1],[x1,d,z1]]);k.face([[x0,d,z0],[x1,d,z0],[x1,d,z1],[x0,d,z1]])});k.use('panel','#d9d6cc',()=>k.face([[x0,0,z1],[x0,d,z1],[x1,d,z1],[x1,0,z1]]))
 k.use('polished','#6b6660',()=>k.face([[x0,-.02,z0+.02],[x1,-.02,z0+.02],[x1,d,z0+.02],[x0,d,z0+.02]]));k.sign(SIGN.atm,x0+.3,6.36,x1-x0-.6,.26,{y:.1,glow:.25});k.use('lamp','#ffe9c8',()=>k.box(x0+.2,.3,z1-.03,x1-.2,.42,z1-.004,'t'));k.lamp((x0+x1)/2,.1,6.5,{power:.3,radius:4,colour:[1,.9,.75]})
 for(const x of [x0+.18,x0+1.08]){k.use('panel','#a6a8b0',()=>k.box(x,d-.28,z0+.02,x+.74,d,z0+2.05,'kb'));k.use('panel','#3d4a63',()=>k.box(x+.05,d-.3,z0+1.62,x+.69,d-.28,z0+1.98,'kb'));k.use('glow','#7fb5d8',()=>k.box(x+.17,d-.297,z0+1.2,x+.52,d-.28,z0+1.5,'kb'));k.use('steel','#8d9294',()=>{k.box(x+.12,d-.42,z0+1,x+.62,d-.28,z0+1.05,'k');k.box(x+.2,d-.3,z0+.72,x+.55,d-.28,z0+.78,'kb')})}
})}
// Reflectors on the columns beside the drive: a thin leaf with one arched edge, lit from below by a small projector. The corners of
// the first two were read from two street views; points are measured from the column's axis: near tip, far tip, low corner, projector.
const LEAVES=[[COL.A,[-.7,-1.54,9.59],[.06,-2.44,9.68],[-.62,-2.56,9.39],[-.33,-1.28,9.08]],[COL.B,[-.33,.89,9.67],[-.66,1.84,9.74],[-.76,1.2,9.45],[-.36,1.3,9.1]]]
LEAVES.push([COL.D,...LEAVES[0].slice(1).map(([x,y,z])=>[x*.5075+y*.8616,y*.5075-x*.8616,z])])
function leaf(k,[u,v],P,Q,N,S){k.frame(u,v,0,0,()=>k.piece({},()=>{
 const n=8,A=[],B=[],q=(a,b,t)=>a.map((c,i)=>c+(b[i]-c)*t),up=(Q[0]-P[0])*(N[1]-P[1])-(Q[1]-P[1])*(N[0]-P[0])>0,a=Math.atan2(S[1],S[0]),on=(r,z)=>[r*cos(a),r*sin(a),z],mid=q(q(P,Q,.5),N,.4)
 for(let i=0;i<=n;i++){const t=i/n,e=q(P,Q,t);e[2]+=.16*sin(PI*t**.75);A.push(e);B.push(t<.625?q(P,N,t/.625):q(N,Q,(t-.625)/.375))}
 k.use('panel','#e6e3da',()=>{for(let i=0;i<n;i++)for(const s of [0,1]){const f=[A[i],A[i+1],B[i+1],B[i]].map(p=>[p[0],p[1],p[2]+s*.012]);k.face((s>0)===up?f:f.reverse())}});k.use('panel','#f1efe8',()=>k.tube([...A,...B.slice(1,-1).reverse()].map(p=>[p[0],p[1],p[2]+.006]),.011,5,true))
 k.use('steel','#9a9d9c',()=>{k.tube([on(.86,9.36),[mid[0],mid[1],mid[2]-.02]],.016,6);k.tube([on(.86,S[2]-.06),[S[0],S[1],S[2]-.06]],.02,6)});k.use('panel','#cfcdc5',()=>k.lathe([[.03,-.12],[.075,-.1],[.095,.05],[.08,.05],[.06,-.02],[.0001,-.03]],...S,12));k.frame(0,0,0,a*180/PI,()=>k.use('panel','#8f8c86',()=>k.box(.84,.14,8.6,.97,.34,8.98,'')));k.lamp(S[0],S[1],S[2]+.2,{power:.16,radius:7,colour:[1,.94,.84]})
}))}
// Small things on the walls and columns: reflectors, cameras, the convex mirror.
function fittings(k){
 stage(k,.86,.97,()=>{
  for(const l of LEAVES)leaf(k,...l)
  k.side(8.4,18.9,8.4,8.2,0,()=>{WALL.cctv(k,2.5,9,{tilt:14,deg:24});WALL.cctv(k,9.6,8.45,{tilt:18,deg:-30});k.fine(()=>{WALL.conduit(k,[[2.5,9.12],[2.5,12.66]],{r:.011,colour:'#a9a7a0',clips:.9});WALL.conduit(k,[[9.6,8.57],[9.6,12.66]],{r:.011,colour:'#a9a7a0',clips:.9})})
   WALL.fireBell(k,10.3,6.35,{r:.085});WALL.callPoint(k,10.3,5.55)})
  k.frame(5.01,15.96,0,-63,()=>k.piece({},()=>{const z=6.38,R=[[0,-.1],[.15,-.084],[.28,-.047],[.385,0]],n=20,P=(q,t)=>[q[0]*cos(t),q[1],z+q[0]*sin(t)],M=(q,t)=>{const l=hypot(q[0]*.55,1);return [q[0]*.55*cos(t)/l,-1/l,q[0]*.55*sin(t)/l]} // convex mirror for the drivers
   k.use('chrome','#dfe4e6',()=>{for(let j=0;j<3;j++)for(let i=0;i<n;i++){const a=i/n*2*PI,b=(i+1)/n*2*PI,e=j?4:3;k.face([P(R[j],a),P(R[j+1],a),P(R[j+1],b),P(R[j],b)].slice(0,e),{normals:[M(R[j],a),M(R[j+1],a),M(R[j+1],b),M(R[j],b)].slice(0,e)})}})
   k.use('panel','#45484a',()=>{k.tube(Array.from({length:n},(_,i)=>P([.395,0],i/n*2*PI)),.018,6,true);for(let i=0;i<n;i++)k.face([P([0,.02],0),P([.395,.02],(i+1)/n*2*PI),P([.395,.02],i/n*2*PI)])});k.use('steel','#9a9d9c',()=>{k.cylinder(0,.09,3.85,z+.12,.038,.038,10);k.box(-.03,.02,z-.03,.03,.09,z+.03,'')})}))
 })
}

// ==== 5. Glass of the renewal, signs and the things that stand in the forecourt.
const SIDEMARKS=[.9,2.37,3.84,5.31,6.78,8.25,9.72,11,11.95,12.8,13.65,14.45,15.31,16.81,18.31,19.76,21.21,22.76,23.9,24.85,25.47,26.33,27.07,27.88]
function glass08(k,clear){
 inF(k,()=>{
  // Left volume: one storey of the curtain wall belongs to the base (z 13.07-16.1), with round mullions held off the glass.
  const t=trail(LEFT),M=[0,...SIDEMARKS,28.2];stage(k,.1,.5,()=>{
   for(let i=0;i<M.length-1;i++){const a=t.at(M[i]),b=t.at(M[i+1]);k.side(a[0],a[1],b[0],b[1],0,L=>{const lou=i===3||i===14;for(const [z0,z1,h] of [[13.07,14.68,0],[14.74,16.1,1]]){if(lou&&h)k.use('alu','#566063',()=>k.louvre(.02,z0,L-.04,z1-z0,{y:.01,deep:.05,pitch:.1,stile:.03}));else k.glass(0,z0,L,z1,{type:'tower',tint:['#6aa6b4','#5f9dab','#75aeba'][i%3],y:0,v0:12.7})}k.use('panel',TRIM,()=>k.box(0,-.045,14.68,L,.02,14.74,'kb'))})}
   for(const s of SIDEMARKS){const [u,v,h]=t.at(s);k.frame(u,v,0,h,()=>k.piece({},()=>{k.use('panel','#c3c6c7',()=>{k.cylinder(0,-.2,12.94,16.12,.058,.058,12,{caps:false});k.box(-.012,-.16,13.07,.012,0,16.1,'kbt')});k.use('flat','#111213',()=>k.lathe([[.0001,0],[.05,.004],[.058,.02],[.058,.05]],0,-.2,12.9,12))}))}
  })
  // Side of the deep slot between the two volumes: dark glass on a light transom.
  stage(k,.3,.5,()=>k.side(-2.6,5.36,7.95,5.36,0,L=>{const X=[0,1.85,4.75,7.65,L];for(let i=0;i<4;i++){k.glass(X[i]+.02,13.07,X[i+1]-.02,14.7,{type:'clear',tint:'#3f6167'});k.glass(X[i]+.02,14.8,X[i+1]-.02,15.95,{type:'clear',tint:'#3f6167'})}k.use('panel',TRIM,()=>k.box(0,-.05,14.7,L,.02,14.8,'kb'));k.use('alu','#4a5052',()=>{for(const x of X)k.box(x-.02,-.03,13.07,x+.02,.02,15.95,'kb')})}))
  greenWall(k,clear)
  // Entrance hall: clear glass between the columns of the arcade.
  const g={clear,trans:[10.05],colour:'#8d9294',o:{tint:'#8fc0b4',body:.2,mirror:.07}}
  stage(k,.3,.8,()=>{
   for(const [a,b,n] of [[9.84,17.02,5],[18.78,24.9,4]])k.frame(a,-.3,0,0,()=>shopfront(k,b-a,Z.hall,12.46,n,g))
  })
  liftBox(k,clear);linkGlass(k,clear);barrier(k)
 })
}
// Frosted green glass between the drop-off and the hall, above the way into the car park.
function greenWall(k,clear){k.side(8.95,8.2,8.95,.87,0,L=>{
 const n=6,w=L/n,R=[[7.34,9.86],[10,10.52],[10.58,12.44]];stage(k,.34,.6,()=>{
  for(let i=0;i<n;i++)for(const [a,b] of R){const warm=i===n-1&&a>9;k.piece({},()=>{k.use('sign',warm?'#aca670':i%2?'#a6b59b':'#abb9a1',()=>k.face([[i*w+.03,.03,a],[i*w+w-.03,.03,a],[i*w+w-.03,.03,b],[i*w+.03,.03,b]]));clear.pane(k,i*w+.03,a,i*w+w-.03,b,.012,{body:0,mirror:.045})})
   k.use('sign','#c3cdb8',()=>k.face([[i*w+w,.09,a],[i*w,.09,a],[i*w,.09,b],[i*w+w,.09,b]]))}
  k.use('alu','#a9adab',()=>{for(let i=0;i<=n;i++){const x=min(L-.06,max(0,i*w-.03));k.box(x,-.03,7.22,x+.06,.1,12.46,'b')}k.box(0,-.05,9.86,L,.1,10,'');k.box(0,-.03,10.52,L,.1,10.58,'');k.box(0,-.05,7.22,L,.12,7.34,'')})})
 // Edge of the deck below, with the long direction board.
 stage(k,.6,.7,()=>{k.use('panel','#b7b9b8',()=>{k.box(0,-.02,6.58,L,.1,7.22,'k');k.box(0,-.2,6.6,L,-.02,6.66,'k')});})
 k.lamp(3,-1.2,6.4,{power:.12,radius:7,colour:[.92,1,.86]})
})}
// Main doors under the terrace: a revolving door between two pairs of sliding leaves. w is one bay.
function entrance(k,clear,w){
 const h=9.72,z=Z.hall,mid=3*w,r=w-.06,pull=(x,y)=>k.use('steel','#c5c7c5',()=>k.tube([[x,y,z+.75],[x,y,z+1.65]],.016,7))
 k.piece({birth:.88},()=>{
  k.use('alu','#a5a9aa',()=>{k.box(w,-.06,h-.14,5*w,.2,h+.072,'');for(const i of [1,2,4,5])k.box(i*w-.045,-.06,z,i*w+.045,.2,h-.14,'tb')})
  // sliding pairs, one of them standing half open
  for(const [i,o] of [[1,.32],[4,.02]])for(const s of [0,1]){const q=(w-.09)/2,x=i*w+.045+(s?q+o*q:-o*q),a=max(x,i*w+.045),b=min(x+q,i*w+w-.045);k.use('alu','#b5b8b8',()=>{k.box(a,.05,z+.01,b,.09,z+.12,'');k.box(a,.05,h-.24,b,.09,h-.14,'');for(const e of [a,b-.04])k.box(e,.05,z+.12,e+.04,.09,h-.24,'')});clear.pane(k,a+.04,z+.12,b-.04,h-.24,.07);pull(s?a+.1:b-.1,.02);k.sign(SIGN.stripes,a+.04,z+1,b-a-.08,.1,{y:.062})}
  // revolving door: drum, canopy, four wings
  k.use('alu','#a5a9aa',()=>{k.cylinder(mid,.1,h-.2,h+.12,r,r,28,{});k.lathe([[.0001,0],[r-.02,0]],mid,.1,h-.2,28);k.cylinder(mid,.1,z,h-.2,.035,.035,8,{caps:false});for(const a of [30,150,210,330]){const c=mid+r*cos(a*PI/180),s=.1+r*sin(a*PI/180);k.cylinder(c,s,z,h-.2,.03,.03,8,{caps:false})}})
  for(const [a,b] of [[-30,30],[150,210]])clear.drum(k,mid,.1,z+.03,h-.2,r,a,b,6)
  for(let i=0;i<4;i++)k.frame(mid,.1,0,22+i*90,()=>{k.use('alu','#b5b8b8',()=>{k.box(.04,-.02,z+.02,r-.05,.02,z+.14,'');k.box(.04,-.02,h-.32,r-.05,.02,h-.21,'');k.box(r-.09,-.02,z+.14,r-.05,.02,h-.32,'')});clear.pane(k,.04,z+.14,r-.09,h-.32,0);pull(r-.22,-.05)})
  k.use('rubber','#33322f',()=>k.box(w,-1.6,z-.02,5*w,-.1,z+.012,''))
  k.use('steel','#aeb2b1',()=>{for(const q of [.5,.68])k.box(w+.1,-.055,h+q,5*w-.1,-.035,h+q+.018,'')});k.sign(SIGN.nameWide,w+.1,h+.42,4*w-.2,undefined,{y:-.06,depth:.035,edge:'#8b8e8b',glow:.55})
 })
 k.lamp(mid,-2.2,12.4,{power:.2,radius:9,colour:[1,.8,.54]})
}
// The free-standing glass lift beside the arcade.
function liftBox(k,clear){
 const a=9.5,b=11.9,c=-7.25,d=-5.02,z0=Z.deck,z1=12.1;k.piece({birth:.72},()=>{
  k.use('alu','#9da2a4',()=>{for(const [x,y] of [[a,c],[b,c],[a,d],[b,d]])k.box(x-.06,y-.06,z0,x+.06,y+.06,11.6,'tb');for(const z of [z0+.04,8.3,9.6,10.4])for(const s of [0,1]){k.box(a+.06,(s?d:c)-.035,z-.035,b-.06,(s?d:c)+.035,z+.035,'');k.box((s?b:a)-.035,c+.06,z-.035,(s?b:a)+.035,d-.06,z+.035,'')}})
  k.use('panel','#cfcfc9',()=>{k.box(a-.16,c-.16,11.56,b+.16,d+.16,z1,'');k.box(a-.1,c-.1,z1,b+.1,d+.1,z1+.05,'b')})
  for(const [p,q] of [[z0+.08,8.26],[8.34,9.56],[9.64,10.36],[10.44,11.56]]){k.frame(a+.06,c,0,0,()=>clear.pane(k,0,p,b-a-.12,q));k.side(a,d-.06,a,c+.06,0,L=>clear.pane(k,0,p,L,q));k.side(b,c+.06,b,d-.06,0,L=>clear.pane(k,0,p,L,q));if(p>9)k.side(b-.06,d,a+.06,d,0,L=>clear.pane(k,0,p,L,q))}
 })
 k.piece({birth:.8},()=>{ // the car, its rails and the landing door
  k.use('steel','#8d9294',()=>{for(const x of [a+.22,b-.22])k.box(x-.03,(c+d)/2-.04,z0,x+.03,(c+d)/2+.04,11.5,'tb');k.box(a+.35,c+.3,z0+.05,b-.35,d-.35,z0+.18,'');k.box(a+.35,c+.3,z0+2.4,b-.35,d-.35,z0+2.56,'');k.box(a+.35,d-.42,z0+.18,b-.35,d-.35,z0+2.4,'')});k.use('panel','#b8b09c',()=>k.box(a+.4,c+.34,z0+.18,b-.4,c+.36,z0+1.1,''))
  k.use('lamp','#fff0d6',()=>k.box(a+.7,c+.7,z0+2.36,b-.7,d-.8,z0+2.395,'t'));k.use('rubber','#1f2122',()=>{for(const x of [a+1.05,a+1.12,a+1.19])k.tube([[x,c+1.1,z0+2.56],[x,c+1.1,11.5]],.011,5)})
  k.side(b-.55,d,a+.55,d,0,L=>{k.use('steel','#b3b7b6',()=>{k.box(0,-.05,z0,L,.05,z0+.02,'');k.box(-.08,-.06,z0,0,.06,z0+2.3,'');k.box(L,-.06,z0,L+.08,.06,z0+2.3,'');k.box(-.08,-.06,z0+2.2,L+.08,.06,z0+2.36,'');k.box(0,-.02,z0+.02,L/2-.006,.02,z0+2.2,'');k.box(L/2+.006,-.02,z0+.02,L,.02,z0+2.2,'')})})
 });k.lamp((a+b)/2,(c+d)/2,9.6,{power:.2,radius:5,colour:[1,.93,.8]})
}
// The link behind the terrace: nine tall bays, then an open gallery with a balustrade at the Central Block.
function linkGlass(k,clear){
 const t=trail(LINK),L0=t.L,n=9,w=(L0*.76)/n;stage(k,.35,.7,()=>{
  for(let i=0;i<n;i++){const a=t.at(.15+i*w),b=t.at(.15+(i+1)*w);k.side(a[0],a[1],b[0],b[1],0,L=>{k.glass(.03,13.62,L-.03,16.05,{type:'tower',tint:i%2?'#70a8ad':'#659ea4',v0:13.5});k.glass(.03,16.12,L-.03,17.4,{type:'tower',tint:i%2?'#70a8ad':'#659ea4',v0:13.5});k.use('alu','#a9adae',()=>{k.box(-.035,-.09,13.56,.035,.04,17.42,'kb');k.box(0,-.03,16.05,L,.03,16.12,'k');k.box(0,-.03,13.54,L,.04,13.62,'k')})})}
  const s=.15+n*w,N=5;k.use('steel','#a7abab',()=>{for(let i=0;i<=N;i++){const p=t.at(s+(L0-s)*i/N);k.cylinder(p[0],p[1],13.5,14.6,.022,.022,8)}k.tube(Array.from({length:N+1},(_,i)=>[...t.at(s+(L0-s)*i/N).slice(0,2),14.62]),.028,8)})
  for(let i=0;i<N;i++){const a=t.at(s+(L0-s)*i/N),b=t.at(s+(L0-s)*(i+1)/N);k.side(a[0],a[1],b[0],b[1],0,L=>clear.pane(k,.04,13.6,L-.04,14.55))}
 })
 // Behind the open part: paving, a plain wall and a soffit, so the gap reads as a deep gallery.
 stage(k,.3,.5,()=>{k.use('paver','#8d877b',()=>k.prism([...shift(LINK,-.06).slice(6),[45.2,-10.9],[41,-6.5],[37.2,-11.2]],13.46,13.5,{sides:false}));k.side(36.3,-10.4,40.96,-6.3,0,L=>{k.use('panel','#8f928f',()=>k.wall(0,13.5,L,17.36,[{x:1.2,z:13.5,w:1.8,h:2.4,depth:.1}],{depth:.1}));k.window(1.2,13.5,1.8,2.4,{y:.03,cols:2,rows:1,mat:'alu',colour:'#9da2a4',type:'clear',sill:0})})})
}
// Lettering and lit displays at the drive corner: direction board over the car park mouth, parking displays, notice.
function cornerSigns(k){inF(k,()=>{
 k.side(8.95,8.2,8.95,.87,0,()=>k.piece({birth:.5},()=>{k.use('panel','#e4e3dc',()=>k.box(.05,-.12,6.67,7.05,-.02,7.2,'k'));k.sign(SIGN.board,.07,6.69,6.96,.49,{y:-.135,glow:.16})}))
 k.frame(-.78,-.335,7.67,207,()=>k.piece({birth:.9},()=>{const L=.88,H=1.16 // P / FULL / TAXI: a flag sign that stands out from the corner column; its corners were read from three street views
  k.use('panel','#25282b',()=>{k.box(.03,0,0,L,.36,H,'r');k.box(.06,.05,H,L-.03,.34,H+.09,'')});k.use('steel','#b4b8b8',()=>k.box(L-.01,-.012,-.01,L+.012,.37,H+.01,''));k.use('panel','#aaa498',()=>k.box(-.03,-.004,-.02,.026,.09,H+.02,''))
  k.use('flat','#060708',()=>k.face([[.04,-.012,.02],[L-.02,-.012,.02],[L-.02,-.012,H-.02],[.04,-.012,H-.02]]));k.use('steel','#53585a',()=>k.box(.04,-.022,.35,L-.02,-.014,.365,'k'))
  k.use('paint','#1d4fa8',()=>k.box(.07,-.024,.75,.43,-.014,1.1,'kb'));k.sign(SIGN.ledP,.12,.78,.26,.29,{y:-.034,glow:1});k.sign(SIGN.ledFullC,.47,.75,.36,.36,{y:-.024,glow:1});k.sign(SIGN.ledFull,.08,.4,.77,.29,{y:-.024,glow:1});k.sign(SIGN.ledTaxi,.12,.04,.74,.28,{y:-.024,glow:1})
  k.use('steel','#8b8f90',()=>{for(const z of [.25,.9])k.box(.0,.12,z,.06,.3,z+.06,'')});k.lamp(L/2,-.4,.5,{power:.14,radius:3.5,colour:[1,.35,.25]})}))
 k.side(8.4,18.9,8.4,8.2,0,()=>k.piece({birth:.88},()=>{k.use('panel','#1d1f21',()=>k.box(8.9,-.16,6.7,10,-.005,7.32,'k'));k.sign(SIGN.ledFull,8.95,6.78,.55,.46,{y:-.172,glow:1});k.sign(SIGN.ledFullC,9.52,6.76,.44,.5,{y:-.172,glow:1})}))
 const [p,q]=[lotLine(7.55,.4),lotLine(8.7,.4)];k.side(...p,...q,0,()=>k.piece({birth:.9},()=>{k.use('panel','#dedcd2',()=>k.box(.02,-.03,6.2,1.02,-.004,6.68,'k'));k.sign(SIGN.horn,.03,6.21,.98,.46,{y:-.042})}))
})}
// Two old boards of the hospital on the wall beside the stair gate.
function boards(k){inF(k,()=>k.side(-11.8,22.6,9.6,22.6,0,()=>{for(const [x,z,w,h,e] of [[.17,7.1,3.4,1.55,SIGN.board1],[.52,6.02,1.65,.95,SIGN.board2]])k.piece({birth:.9},()=>{k.use('panel','#c9c8c2',()=>k.box(x,-.34,z,x+w,-.28,z+h,''));k.sign(e,x+.03,z+.03,w-.06,h-.06,{y:-.352});k.use('steel','#6f7472',()=>{for(const q of [x+.25,x+w-.3])k.box(q,-.28,z-.1,q+.05,0,z+h+.05)})})}))}
function barrier(k){
 // Barrier of the car park, its arm raised, with a red lamp on the post.
 k.piece({birth:.86},()=>{k.use('panel','#d9a51e',()=>k.box(8.2,4.45,4.02,8.55,4.8,5.07,''));k.use('panel','#e6e4da',()=>k.tube([[8.36,4.4,4.94],[8.36,4.12,6.34]],.035,8));k.use('paint','#b5281e',()=>{for(let i=0;i<4;i++){const f=.12+i*.24,g=f+.11;k.tube([[8.36,4.4-.28*f,4.94+1.4*f],[8.36,4.4-.28*g,4.94+1.4*g]],.045,8)}});k.use('lamp','#ff3a22',()=>k.cylinder(8.37,4.62,5.07,5.18,.05,.05,10));k.use('concrete','#a39d90',()=>k.box(7.9,4.25,3.8,9.6,5,4.06))})
}
// ---- lettering
function signage(s){
 const g=(o)=>({font:'sans',weight:700,...o}),led=(t,c)=>s.text(t,g({size:120,colour:c,padX:.03,padY:.0,lead:1}))
 const crest=(key,A)=>s.draw('podium-crest-'+key,380,420,c=>{ // flat-topped shield: a cross between eight petals, a chief above, a ribbon with rolled ends below
  const P=(l,f,lw,col=A.line)=>{c.beginPath();for(const [m,...a] of l)c[m](...a);if(f){c.fillStyle=f;c.fill()}if(lw){c.strokeStyle=col;c.lineWidth=lw;c.lineJoin='round';c.stroke()}},X=190,Y=202
  const shield=[['moveTo',70,18],['lineTo',310,18],['lineTo',310,262],['quadraticCurveTo',300,300,X,326],['quadraticCurveTo',80,300,70,262],['closePath']];P(shield,A.field,0)
  for(let i=0;i<8;i++){const a=(22.5+i*45)*PI/180,q=1/max(Math.abs(cos(a))/118,Math.abs(sin(a))/106);P([['moveTo',X,Y],['lineTo',X+q*cos(a),Y+q*sin(a)]],null,8)}
  P([['moveTo',70,64],['quadraticCurveTo',X,124,310,64],['lineTo',310,18],['lineTo',70,18],['closePath']],A.field,8);c.fillStyle=A.line;for(const x of [146,234]){c.beginPath();c.ellipse(x,50,22,9,0,0,7);c.fill();c.fillRect(x-5,38,10,32)}
  const X4=[];for(let i=0;i<4;i++){const a=i*PI/2;for(const [u,v] of [[17,-17],[66,-31],[66,31]])X4.push([X4.length?'lineTo':'moveTo',X+u*cos(a)-v*sin(a),Y+(u*sin(a)+v*cos(a))*1.1])}P([...X4,['closePath']],A.cross,6,A.cross);P(shield,null,15)
  P([['moveTo',40,278],['quadraticCurveTo',X,350,340,278],['lineTo',334,346],['quadraticCurveTo',X,418,46,346],['closePath']],A.ribbon,12);for(const x of [32,348]){c.beginPath();c.ellipse(x,306,12,34,0,0,7);c.fillStyle=A.ribbon;c.fill();c.lineWidth=11;c.stroke()}
  c.fillStyle=A.line;for(let i=0;i<9;i++){const x=(i-4)*27;c.fillRect(X+x-9,342-x*x*.0011,17,11)}
 })
 const tag=(zh,en)=>s.text(zh+'\n'+en,g({size:34,colour:'#cfcdc4',back:'#33363a',padX:.25,padY:.12,lead:1.1}))
 return {
  dot:s.draw('podium-dot',32,32,(c,w)=>{c.fillStyle='#fff';c.beginPath();c.arc(w/2,w/2,w/2-1,0,7);c.fill()}),
  crest:crest('gold',{field:'#f1ecd9',cross:'#2b7a7a',line:'#8a6f3a',ribbon:'#e8d5a8'}),crestDark:crest('dark',{field:'#e4e2d8',cross:'#1f3b38',line:'#23272b',ribbon:'#b9b7ac'}),
  drench:tag('水簾入水掣','DRENCHER INLET'),sprink:tag('花灑入水掣','SPRINKLER INLET'),fsi:tag('消防入水掣','F.S. INLET'),
  plaque:s.draw('podium-plaque',200,260,(c,w,h)=>{c.fillStyle='#b0a387';c.fillRect(0,0,w,h);c.strokeStyle='#6e644f';c.lineWidth=4;c.beginPath();c.moveTo(40,60);c.lineTo(100,30);c.lineTo(160,60);c.moveTo(50,60);c.lineTo(50,120);c.lineTo(150,120);c.lineTo(150,60);c.moveTo(100,120);c.lineTo(100,170);c.moveTo(60,190);c.lineTo(140,190);c.moveTo(60,215);c.lineTo(140,215);c.stroke()}),
  stair:s.text('樓梯 STAIR',g({size:40,colour:'#ffffff',back:'#2c6b4a',padX:.3})),
  atm:s.text('自動櫃員機  ATM',g({size:64,colour:'#ffffff',back:'#a3231f',padX:1.6,padY:.12})),
  nameWide:s.text('養和醫院  Hong Kong Sanatorium & Hospital',{font:'serif',weight:700,size:72,colour:'#d9dcd9',padX:.05,padY:.04}),
  stripes:s.draw('podium-manifest',512,28,(c,w,h)=>{c.fillStyle='#e8efec';for(let i=0;i<22;i++)c.fillRect(4+i*23.2,4,13,h-8)}),
  board:s.draw('podium-board',1700,120,(c,w,h)=>{ // in on the left, out on the right
   c.fillStyle='#e9e8e1';c.fillRect(0,0,w,h);const disc=(x,f)=>{c.fillStyle=f;c.beginPath();c.arc(x,60,44,0,7);c.fill()},font=(z)=>{c.font=`700 ${z}px 'HKSH Sans','Noto Sans CJK HK','Noto Sans CJK TC','Noto Sans HK',sans-serif`};c.textBaseline='middle'
   disc(90,'#1c57b0');c.fillStyle='#fff';c.beginPath();c.moveTo(90,24);c.lineTo(118,56);c.lineTo(100,56);c.lineTo(100,94);c.lineTo(80,94);c.lineTo(80,56);c.lineTo(62,56);c.fill();c.fillStyle='#17191b';font(62);c.fillText('Entry  入口',160,62)
   disc(900,'#c4251d');c.fillStyle='#f3f1ea';c.beginPath();c.arc(900,60,31,0,7);c.fill();c.fillStyle='#17191b';font(62);c.fillText('No entry  不准駛進',970,62);disc(1625,'#c4251d');c.fillStyle='#fff';c.fillRect(1592,51,66,18)}),
  ledP:led('P','#ffffff'),ledFull:led('FULL','#ff2a17'),ledFullC:led('滿','#ff2a17'),ledTaxi:led('TAXI','#d6ff2a'),
  board1:s.draw('podium-board1',680,310,(c,w,h)=>{c.fillStyle='#cfcec8';c.fillRect(0,0,w,h);c.fillStyle='#4a4c4e';c.textAlign='center';c.textBaseline='middle';const f=(t,y,z,m)=>{c.font=`700 ${z}px 'HKSH Sans','Noto Sans CJK HK','Noto Sans CJK TC',sans-serif`;c.fillText(t,w/2,y,m)};f('養 和 醫 院',58,66);f('HONG KONG SANATORIUM & HOSPITAL',122,30,600);f('日夜門診   假日照常',196,58);f('24 HOURS OUTPATIENT DEPARTMENT',264,30,600);c.textAlign='left'}),
  board2:s.draw('podium-board2',330,190,(c,w,h)=>{c.fillStyle='#c6c8cb';c.fillRect(0,0,w,h);c.fillStyle='#4a4c4e';c.textAlign='center';c.textBaseline='middle';const f=(t,y,z,m)=>{c.font=`700 ${z}px 'HKSH Sans','Noto Sans CJK HK','Noto Sans CJK TC',sans-serif`;c.fillText(t,w/2,y,m)};f('李樹培院',52,50);f('LI SHU PUI BLOCK',104,26,290);f('入口  Entrance  →',152,30,300);c.textAlign='left'}),
  horn:s.draw('podium-horn',300,140,(c,w,h)=>{c.fillStyle='#ece9df';c.fillRect(0,0,w,h);c.fillStyle='#33302b';c.font="700 30px 'HKSH Sans','Noto Sans CJK HK','Noto Sans CJK TC',sans-serif";c.textBaseline='middle';c.fillText('醫院範圍',12,34);c.fillText('請勿響號',12,72);c.font="600 24px 'HKSH Sans','Noto Sans CJK HK',sans-serif";c.fillText('No honking',12,110)
   c.strokeStyle='#c4251d';c.lineWidth=11;c.beginPath();c.arc(226,70,52,0,7);c.stroke();c.fillStyle='#17191b';c.beginPath();c.moveTo(196,62);c.lineTo(222,62);c.lineTo(254,44);c.lineTo(254,96);c.lineTo(222,78);c.lineTo(196,78);c.fill();c.beginPath();c.moveTo(190,33);c.lineTo(263,107);c.stroke()}),
  reception:s.text('接待處  Reception',{font:'sans',weight:500,size:80,colour:'#e9e1cf',padX:.05,padY:.05}),lifts:s.text('升降機  Lifts',g({size:60,colour:'#ffffff',back:'#3f5a56',padX:.4,padY:.16})),
  guide:s.text('← 入院登記  Admission      急症門診  Outpatient →',g({size:56,colour:'#ffffff',back:'#3f5a56',padX:.4,padY:.16})),name:s.text('養和醫院',{font:'serif',weight:900,size:150,colour:'#d9c48e',padX:.05,padY:.04,gap:.12}),nameEn:s.text('HONG KONG SANATORIUM & HOSPITAL',{font:'roman',weight:600,size:70,colour:'#d9c48e',padX:.05,padY:.04}),
  num:[1,2,3,4].map(n=>s.text(''+n,g({size:60,colour:'#e8e4d8',back:'#2f3436',padX:.35,padY:.1}))),
  bays:[7,8,9,10].map(n=>s.text(''+n,g({size:90,colour:'#e6e2d4',padX:.05,padY:.05})))
 }
}

// Rooms are lit by their own lamps, which the scene's light knows nothing about: this surface adds an even level, a pool
// under every ceiling lamp and the scallop it throws on a wall. Stone floors are polished here.
const LAMPS=[11.4,-18,2.4] // grid of ceiling lamps: first u, first v, spacing
const ROOM=`uniform float uRoom;
void surface(inout Surf s){
 tableSurface(s,vM,vUv,vP,vTint.rgb*vTint.rgb);
 vec2 x=vec2(vP.x-(${OX}),-vP.z-(${OY})),n=vec2(s.n.x,-s.n.z);const vec2 a=vec2(${CA.toFixed(5)},${SA.toFixed(5)}),b=vec2(-a.y,a.x);
 if(s.ng.y>.9&&vP.y<${(Z.hall+.02).toFixed(2)}){s.rough=mix(.09,.3,s.rough);s.n=normalize(mix(s.ng,s.n,.25));s.f0=.05;}
 vec2 g=vec2(dot(x,a),dot(x,b)),m=vec2(dot(n,a),dot(n,b)),o=vec2(${LAMPS[0].toFixed(2)},${LAMPS[1].toFixed(2)}),c=floor((g-o)/${LAMPS[2].toFixed(2)}+.5);vec2 d=sign((g-o)/${LAMPS[2].toFixed(2)}-c);float h=max(.12,${Z.ceil.toFixed(2)}-vP.y),e=0.;
 for(int i=0;i<4;i++){vec3 l=vec3(o+(c+d*vec2(float(i&1),float(i>>1)))*${LAMPS[2].toFixed(2)}-g,h);float q=inversesqrt(dot(l,l)),k=l.z*q;e+=k*k*k*max(0.,dot(l*q,vec3(m,s.n.y)))*q*q;}
 s.emit+=s.alb*(1.-.75*s.metal)*vec3(1.,.88,.71)*uRoom*(.55+.12*s.n.y+min(3.,e*9.));
}`
// ==== 6. Inside: the entrance halls behind the clear glass, and the car park under them.
// Faces of a room are the reverse of the footprint: run the ring backwards and the visible side looks inwards.
const DESK={a:[34.6,1.2],b:FRONT[4],x:5.6,y:-3.5}
function hall08(k){
 inF(k,()=>{
  stage(k,0,.3,()=>{
   k.use('stonepanel','#cbc1ac',()=>uv(k,1,1,()=>k.prism(HALL,Z.deck-.14,Z.hall-.034)))
  })
  stage(k,.1,.4,()=>{
   flags(k,shift2(HALL,-.03),Z.hall+.002,1.2,['#cbc1ac','#c4baa4','#d1c8b4'],'#8c8371');k.fine(()=>k.use('polished','#5f564a',()=>{k.sweep([[-.16,0],[-.52,0]],HALL.slice(0,6),Z.hall+.012,{ends:false});const [x,y]=[32.9,-6.5],z=Z.hall+.012;for(const [r0,r1] of [[1.7,1.82],[1,1.12]])for(let i=0;i<36;i++){const a=i/18*PI,b=(i+1)/18*PI;k.face([[x+r0*cos(a),y+r0*sin(a),z],[x+r1*cos(a),y+r1*sin(a),z],[x+r1*cos(b),y+r1*sin(b),z],[x+r0*cos(b),y+r0*sin(b),z]])}}))
  })
  // Ceiling: white panels with bands of light, and a bulkhead that stops them behind the glazing.
  const inner=[[9.12,-.1],[24.72,-.1],...shift(FRONT.slice(1),-.55),[34.5,1.2],[34.5,9.38],[9.12,9.38]]
  stage(k,.12,.45,()=>{
   k.mat('panel','#dcd9cf');panels(k,inner,Z.ceil,1.2,1.2,{u0:9,v0:-1.2,gap:.012,tones:['#dcd9cf','#d8d5cb'],back:'#8b8a83'})
   k.use('panel','#d5d2c8',()=>{k.sweep([[0,0],[0,.9]],inner.slice(0,6),Z.ceil-.12,{ends:false});k.sweep([[-.35,0],[0,0]],inner.slice(0,6),Z.ceil-.12,{ends:false})})
   k.use('lamp','#ffe7c4',()=>{for(let u=LAMPS[0];u<44;u+=LAMPS[2])for(let v=LAMPS[1];v<9;v+=LAMPS[2]){if(!inRing(inner,u,v)||!inRing(inner,u+.5,v+.5)||!inRing(inner,u-.5,v-.5))continue;k.piece({},()=>k.lathe([[.0001,0],[.13,0]],u,v,Z.ceil-.012,12));if((Math.round(u/2.4)+Math.round(v/2.4))%3===0)k.lamp(u,v,Z.ceil-.4,{colour:[1,.83,.6],power:.12,radius:8})}})
   k.use('glow','#ffe3b8',()=>{k.box(9.3,8.95,12.2,34.4,9.1,12.28,'');k.side(...DESK.a,...DESK.b,0,L=>k.box(.2,-.5,12.2,L-.2,-.35,12.28,''))})
  })
  hallWalls(k);desk(k);k.piece({birth:.9},()=>k.side(...DESK.a,...DESK.b,0,L=>{DOOR.wallClock(k,L/2+3.1,10.6);WALL.hoseReel(k,.35,Z.hall+.6);WALL.fireBell(k,.62,Z.hall+2.2);WALL.callPoint(k,1.35,Z.hall+1.25)}))
  for(const c of [[26.85,0],[30.23,-6.14]])casing(k,c,Z.hall,12.3,[8.53,10.36],.8);for(const u of [17.9,26.85])casing(k,[u,9.6],Z.hall,12.3,[8.53,10.36],.8)
  // Seating in groups on rugs, low tables, a leaflet stand, hanging direction boards.
  stage(k,.6,.95,()=>{
   for(const [u,v,a] of [[12.4,2.4,0],[15.7,2.6,0],[21.6,2.3,0],[27.2,-4.1,0],[31.2,5.2,90]])k.frame(u,v,Z.hall,a,()=>lounge(k))
   for(const [u,v,a,e] of [[23,3.6,0,SIGN.guide],[30.6,1.6,0,SIGN.guide]])k.frame(u,v,0,a,()=>k.piece({},()=>{k.use('panel','#3f5a56',()=>k.box(-1.9,-.05,9.9,1.9,.05,10.28,''));k.sign(e,-1.86,9.93,3.72,.32,{y:-.062,glow:.6});k.frame(0,0,0,180,()=>k.sign(e,-1.86,9.93,3.72,.32,{y:-.062,glow:.6}));k.use('steel','#8d9192',()=>{for(const x of [-1.5,1.5])k.cylinder(x,0,10.28,12.3,.012,.012,6,{caps:false})})}))
   k.frame(19.2,5.6,Z.hall,0,()=>k.piece({},()=>{k.use('varnish','#7b5a3b',()=>{k.box(-.5,-.2,0,.5,.2,.08,'');k.box(-.5,-.02,.08,.5,.02,1.5,'')});const r=k.rand;for(let j=0;j<3;j++)for(let i=0;i<4;i++)k.use('cloth',['#b9c7c1','#d6c39b','#8fa7b3','#c79c8a'][Math.floor(r()*4)],()=>k.box(-.44+i*.23,-.09+j*.0,.3+j*.38,-.26+i*.23,-.03,.58+j*.38,''))}))
  })
 })
}
const inRing=(r,x,y)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
// Two sofas facing each other over a low table, on a rug.
function lounge(k){
 k.piece({},()=>k.use('cloth','#7d8a83',()=>k.box(-1.5,-1.25,0,1.5,1.25,.015)))
 for(const s of [0,180])k.frame(0,0,0,s,()=>k.piece({},()=>{k.use('cloth',s?'#7a5a48':'#6a7770',()=>{k.box(-.95,.62,.14,.95,1.36,.42,'');k.box(-.95,1.16,.42,.95,1.38,.84,'b');k.box(-1.08,.62,.14,-.95,1.38,.62,'');k.box(.95,.62,.14,1.08,1.38,.62,'')});k.use('cloth',s?'#876655':'#76847c',()=>{for(const x of [-.93,.01])k.box(x,.6,.42,x+.92,1.15,.5,'b')});k.use('steel','#a7aaa8',()=>{for(const x of [-.98,.94])for(const y of [.7,1.28])k.box(x,y,0,x+.04,y+.04,.14,'tb')})}))
 k.piece({},()=>{k.use('polished','#4b4540',()=>k.box(-.55,-.3,.34,.55,.3,.38,''));k.use('steel','#a7aaa8',()=>{for(const x of [-.5,.46])for(const y of [-.25,.21])k.box(x,y,0,x+.04,y+.04,.34,'tb')});k.use('cloth','#d8d2c2',()=>k.box(-.3,-.12,.38,-.08,.14,.39))})
}
function hallWalls(k){
 const wood=['#9a744c','#94704a','#a07a51'],base=L=>k.use('polished','#5f564a',()=>k.box(0,-.03,Z.hall,L,.02,Z.hall+.16,'k'))
 stage(k,.3,.68,()=>{
  // Lift wall: veneer panels, four pairs of steel doors and one door to the stairs.
  k.side(9.05,9.4,34.6,9.4,0,L=>{
   const doors=[11.05,13.25,15.45,20.05],X=[],D=[...doors.map(x=>[x-.62,x+.62]),[22.4,23.4]];for(let x=.9;x<L;x+=1.2)X.push(x);const at=x=>D.some(d=>x>d[0]&&x<d[1]),cuts=[...X.filter(x=>!D.some(d=>x>d[0]-.18&&x<d[1]+.18)),...D.flat()].sort((a,b)=>a-b)
   base(L);cladding(k,L,Z.hall,12.3,cuts,[9.55,11],{tones:wood,mat:'varnish',g:.008,t:.02,hole:(x,z)=>z<9.55&&at(x)})
   doors.forEach((x,i)=>k.piece({},()=>{k.use('steel','#c3c6c4',()=>{k.box(x-.62,-.05,Z.hall,x-.52,.06,9.55,'kb');k.box(x+.52,-.05,Z.hall,x+.62,.06,9.55,'kb');k.box(x-.52,-.05,9.4,x+.52,.06,9.55,'k');k.box(x-.52,.0,Z.hall,x-.005,.03,9.4,'kb');k.box(x+.005,.0,Z.hall,x+.52,.03,9.4,'kb')});k.sign(SIGN.num[i],x-.14,9.66,.28,.24,{y:-.02,glow:.5});k.use('steel','#8d9192',()=>k.box(x+.74,-.02,8.2,x+.84,0,8.5,'kb'));k.use('glow','#ffb35c',()=>k.box(x+.775,-.026,8.33,x+.805,-.02,8.36,'kb'))}))
   k.piece({},()=>{k.use('varnish','#80603f',()=>k.box(22.44,-.005,Z.hall,23.36,.03,9.5,'kb'));k.sign(SIGN.stair,22.7,9.0,.42,.16,{y:-.02})});k.sign(SIGN.lifts,12.2,10.0,2.1,undefined,{y:-.03,glow:.6})
  })
  // Name wall behind the desk.
  k.side(...DESK.a,...DESK.b,0,L=>{base(L);cladding(k,L,Z.hall,12.3,Array.from({length:7},(_,i)=>L*(i+1)/8),[9.1,11],{tones:wood,mat:'varnish',g:.008,t:.02});k.sign(SIGN.name,L/2-1.75,10.35,3.5,undefined,{y:-.03,depth:.05,edge:'#8a784c',glow:.35});k.sign(SIGN.nameEn,L/2-2.1,9.95,4.2,undefined,{y:-.03,depth:.03,edge:'#8a784c',glow:.35});k.sign(SIGN.crest,L/2-.475,11.03,.95,1.05,{y:-.03,depth:.04,edge:'#8a784c'})})
  // Plain walls with a rail, doors and pictures.
  const plain=(a,b,doors,pics)=>k.side(...a,...b,0,L=>{base(L);k.use('paintwall','#dcd6c7',()=>k.wall(0,Z.hall+.1,L,12.3,doors.map(x=>({x,z:Z.hall,w:1.8,h:2.4,depth:.1})),{depth:.1}));for(const x of doors){k.use('varnish','#80603f',()=>{k.box(x,.06,Z.hall,x+.895,.1,Z.hall+2.4,'kb');k.box(x+.905,.06,Z.hall,x+1.8,.1,Z.hall+2.4,'kb')});k.use('steel','#c3c6c4',()=>{k.box(x+.76,.03,Z.hall+.95,x+.8,.06,Z.hall+1.25,'k');k.box(x+1,.03,Z.hall+.95,x+1.04,.06,Z.hall+1.25,'k')})}
   for(const [x,c] of pics)k.piece({},()=>{k.use('varnish','#4a3524',()=>k.box(x,-.05,8.5,x+1.5,-.005,9.6,'k'));k.use('cloth','#e4dfd0',()=>k.box(x+.05,-.062,8.55,x+1.45,-.05,9.55,'kb'));k.use('cloth',c,()=>k.box(x+.22,-.074,8.72,x+1.28,-.062,9.38,'kb'))})
   k.use('varnish','#80603f',()=>{let q=.1;for(const x of [...doors,L+.1]){if(x-.12-q>.4)k.box(q,-.07,8.02,x-.12,-.03,8.14,'');q=x+1.92}})})
  plain([34.6,9.4],[34.6,1.2],[3.1],[[.9,'#7f9aa0'],[5.8,'#a58a62']]);k.side(9.05,8.2,9.05,9.4,0,L=>k.use('paintwall','#dcd6c7',()=>k.box(0,-.04,Z.hall,L,.02,12.3,'kb')))
 },(x,y,z)=>sat((x+34)/50))
}
// Reception desk with a stone top, a lit recess, screens and chairs.
function desk(k){k.side(...DESK.a,...DESK.b,Z.hall,()=>k.piece({birth:.74},()=>{
 const {x,y}=DESK,a=x-2.9,b=x+2.9;k.use('varnish','#7d5a3a',()=>{k.box(a,y,.1,b,y+.1,1,'');k.box(a,y,.1,a+.1,y+1,1,'');k.box(b-.1,y,.1,b,y+1,1,'')});k.fine(()=>k.use('varnish','#694a2f',()=>{for(let i=1;i<10;i++)k.box(a+(b-a)*i/10-.006,y-.01,.12,a+(b-a)*i/10+.006,y,.98,'kb')}))
 k.use('polished','#3f3a35',()=>k.box(a+.06,y+.05,0,b-.06,y+.12,.1,''));k.use('polished','#d9d1c0',()=>{k.box(a-.08,y-.14,1.02,b+.08,y+.3,1.08,'');k.box(a-.08,y+.3,1.02,a+.3,y+1.06,1.08,'');k.box(b-.3,y+.3,1.02,b+.08,y+1.06,1.08,'');k.box(a+.1,y+.12,.72,b-.1,y+.86,.76,'')});k.use('glow','#ffdca6',()=>k.box(a+.05,y-.03,.99,b-.05,y+.02,1.018,'t'))
 k.sign(SIGN.reception,x-1.1,.42,2.2,undefined,{y:y-.012,glow:.5,tint:'#f0e3c2'})
 for(const q of [x-1.5,x+.1,x+1.6]){k.use('panel','#26292b',()=>{k.box(q-.27,y+.5,.88,q+.27,y+.53,1.22,'');k.box(q-.03,y+.53,.76,q+.03,y+.57,.95,'');k.box(q-.12,y+.45,.76,q+.12,y+.62,.775,'');k.box(q-.22,y+.66,.765,q+.22,y+.8,.785,'')});k.use('glow','#9ec4d6',()=>k.face([[q+.25,y+.542,.9],[q-.25,y+.542,.9],[q-.25,y+.542,1.2],[q+.25,y+.542,1.2]]));k.use('cloth','#3a4246',()=>{k.box(q-.24,y+1.15,.44,q+.24,y+1.62,.52,'');k.box(q-.22,y+1.6,.6,q+.22,y+1.66,1.05,'')});k.use('steel','#8d9192',()=>k.cylinder(q,y+1.38,.05,.44,.03,.03,8))}
 k.use('cloth','#efe9dc',()=>k.box(x-.8,y+.02,1.08,x-.55,y+.2,1.1));k.use('chrome','#d5d8d6',()=>k.lathe([[.06,0],[.075,.02],[.05,.06],[.012,.075]],x+.95,y+.06,1.08,12))
}))}
// Under the hall: bay lines, numbered columns, strip lights, pipes and sprinkler mains.
function carPark(k){
 const [a,b,c,d]=CAVE,z=Z.road;stage(k,.7,.95,()=>{
  k.use('paintwall','#cfccc1',()=>{k.side(c,d,c,b,0,L=>k.box(0,-.02,z,L,.0,6.62,'kb'));k.box(a,b,z,c,b+.02,6.62,'fb')});k.use('paintwall','#a53a2a',()=>k.side(c,d,c,b,0,L=>k.box(0,-.028,z,L,-.02,z+.9,'kb')))
  k.side(a,d,c,d,0,L=>{k.use('paintwall','#cfccc1',()=>k.box(0,-.02,z,L,0,6.62,'kb'));k.use('paintwall','#a53a2a',()=>k.box(0,-.028,z,L,-.02,z+.9,'kb'))})
  for(const [u,v] of [[17.9,0],[17.9,9.6],[26.85,0],[26.85,9.6]]){k.use('paintwall','#d6d3c8',()=>k.cylinder(u,v,z,6.62,.74,.74,20,{caps:false}));for(let i=0;i<4;i++)k.use('paint',i%2?'#1f2021':'#d9ae1f',()=>k.cylinder(u,v,z+.3+i*.22,z+.52+i*.22,.752,.752,20,{caps:false}))}
  k.use('lamp','#eef4ea',()=>{for(const v of [2.3,6.8])for(let u=a+1.2;u<c-1;u+=3)k.box(u,v-.04,6.4,u+1.3,v+.04,6.45,'')});for(const v of [2.3,6.8])for(const u of [11,17,23])k.lamp(u,v,6.2,{colour:[.92,1,.95],power:.1,radius:7})
  k.use('steel','#8d9294',()=>{for(const v of [2.3,6.8])for(let u=a+1.2;u<c-1;u+=3)k.box(u-.05,v-.07,6.45,u+1.35,v+.07,6.5,'')});k.use('paint','#a5281e',()=>{k.tube([[a+.4,.7,6.1],[c-.2,.7,6.1]],.06,8);for(let u=a+2;u<c-1;u+=3)k.tube([[u,.7,6.1],[u,3.4,6.1]],.025,6)})
  k.use('paint','#dfdcd0',()=>{for(let u=9.4;u<c;u+=2.5)if(![16.9,26.9].includes(Math.round(u*10)/10))k.box(u-.05,7,z,u+.05,d-.1,z+.012,'b')});k.use('concrete','#a39d90',()=>{for(const u of [9.4,11.9,14.4,19.4,21.9,24.4])k.box(u+.35,d-.75,z,u+2.1,d-.6,z+.12)})
  // height bar at the mouth, hung on chains below the direction board
  k.use('paint','#d9d6cc',()=>k.tube([[a-.2,1.3,6.44],[a-.2,8,6.44]],.05,8));k.use('paint','#b5281e',()=>{for(let i=0;i<9;i++)k.tube([[a-.2,1.5+i*.74,6.44],[a-.2,1.87+i*.74,6.44]],.064,8)});k.use('steel','#8d9294',()=>{for(const v of [1.6,7.7])k.cylinder(a-.2,v,6.44,6.62,.008,.008,5,{caps:false})})
  k.side(a,d,c,d,0,()=>SIGN.bays.forEach((e,i)=>k.sign(e,[1.45,3.95,6.45,11.45][i],5.2,.5,undefined,{y:-.04})))
 },()=>.5)
}
// The low wing in the corner of the Central Block: white tile, a strip window, service doors, a garden on its roof.
function wing(k,late){
 const W=shift2(WING,.02);stage(k,.3,.8,()=>{
  for(let i=late?0:1;i<(late?1:5);i++)k.side(...W[i],...W[i+1],0,L=>{
   const strip=L>2.7,o=strip?[{x:.4,z:10.7,w:L-.8,h:.78,depth:.16}]:[],gate=i?i===1?4:0:L;if(i===2)o.push({x:1.2,z:7.1,w:2.2,h:2.5,depth:.2})
   if(gate){const low=[{x:gate+.9,z:7.1,w:1.2,h:2.3,depth:.12}];tiled(k,()=>{k.wall(0,10.35,L,14.2,o,{depth:.16});if(i)k.wall(gate,7,L,10.35,low,{depth:.12});k.box(0,.0,10.34,gate,.32,10.38,'b')});k.use('paintwall','#cfcbbf',()=>k.box(0,.3,10.35,gate,.32,13.1,'fkb'))}else tiled(k,()=>k.wall(0,7,L,14.2,o,{depth:.16}));if(strip){const n=Math.round((L-.8)/1.15);k.window(.4,10.7,L-.8,.78,{y:.07,cols:n,rows:1,mat:'alu',colour:'#8b9091',type:'ward',tint:'#a9bcba',sill:0});tiled(k,()=>k.box(.34,-.06,10.65,L-.34,.07,10.712,'k'))}
   if(i===1){k.use('paint','#5d6c6a',()=>k.box(4.9,.09,7.1,6.1,.13,9.4,'kb'));k.use('steel','#c0c2c0',()=>k.box(5.9,.04,8.1,5.95,.09,8.4,'k'))}
   if(i===2){k.use('alu','#8a8f90',()=>k.louvre(1.2,7.1,2.2,2.5,{y:.05,deep:.09,pitch:.11}));awning(k,.9,3.7,9.75)}
   // joints that let the tiles move, the pipe that empties the roof, a lamp over the door, a camera on the corner toward the road
   const n=max(1,Math.round(L/2.6)),xs=every(0,L,n);k.fine(()=>{WALL.joints(k,0,10.4,L,14.18,{xs,zs:[12.2],w:.028,colour:'#bab9b4',mat:'flat',openings:o});if(i)WALL.joints(k,gate,7.2,L,10.3,{xs:xs.filter(x=>x>gate+.2),zs:[],w:.028,colour:'#bab9b4',mat:'flat',openings:[{x:gate+.9,z:7.1,w:1.2,h:2.3}]})})
   if(i===1){const a=WALL.bulkhead(k,5.5,9.78);k.lamp(a[0],a[1]-.15,a[2],{colour:[1,.86,.66],power:.2,radius:6})}
   if(i===2)for(const [a,b] of [[7.3,10.3],[10.3,13.9]])fall(k,L-.45,a,b,.045);if(i===4)WALL.cctv(k,.5,12.7,{kind:'box',deg:-25});if(i===1||i===3)WALL.spout(k,L-.5,14.02,{r:.03,out:.14,colour:'#c4c3bb'})
  })
  if(!late)k.side(...W[5],...W[6],0,L=>tiled(k,()=>k.wall(0,7,L,12.9,[],{reveal:false}))) // toward the pier of the Central Block, across a narrow passage
  k.use('paintwall','#d6d2c6',()=>k.sweep([[-.02,0],[.05,.02],[.05,.1],[-.26,.1],[-.26,-.3]],late?W.slice(0,2):W.slice(1,6),14.2));const I=shift2(WING,-.3);k.use('ground','#4b3d2e',()=>k.prism(late?[I[0],[8.42,-21.6],[8.42,-19.2],[5.75,-20.3]]:[[8.42,-21.6],...I.slice(2),[5.75,-20.3],[8.42,-19.2]],14.162,14.24))
  if(!late)k.side(4.97,-9.3,5.56,-20.25,0,L=>tiled(k,()=>k.box(0,0,13.4,L,.14,14.3)))
 },(x,y,z)=>(z-7)/8)
 // Since 2008 the roof is paved: stone slabs, a kerb that keeps a gutter free behind the parapet, a low cross wall (view straight down).
 if(late)stage(k,.62,.9,()=>{
  const I=shift2(WING,-.3),q=shift2(WING,-1.05);flags(k,[[8.42,-21.6],...I.slice(2),[5.75,-20.3],[8.42,-19.2]],14.29,.75,['#7e776d','#746e65','#878074','#6c675f'],'#4b4842')
  for(const P of [[[8.6,-20.6],q[2],q[3],q[4],[15.05,q[4][1]]],[[q[3][0]+.12,-32.3],[15.05,-32.3]]])k.piece({},()=>k.stained(.4,()=>k.use('paintwall','#c9c6bb',()=>k.sweep([[.07,0],[.07,.13],[-.07,.13],[-.07,0]],P,14.27))))
  for(const [x,y] of [[10.95,-27.2],[11.75,-31.9]])ROOF.outlet(k,x,y,14.29,{s:.2});ROOF.gooseneck(k,14.3,-29.4,14.29,{r:.05,h:.5});ROOF.cowl(k,12.9,-24.6,14.29,{kind:'mushroom',r:.13,h:.45})
 },()=>.5)
 k.fine(()=>stage(k,.82,.9,()=>k.use('steel','#a5a8a8',()=>{const q=shift2(WING,-.1),r=late?q.slice(0,2):q.slice(1,6),N=late?2:12;k.tube(r.map(p=>[...p,15.02]),.022,6);const t=trail(r);for(let i=0;i<=N;i++){const p=t.at(t.L*i/N);k.cylinder(p[0],p[1],14.3,15.02,.014,.014,6,{caps:false})}})))
}
// Fabric canopy on a bent tube frame.
function awning(k,x0,x1,z){k.piece({},()=>{const n=6,P=Array.from({length:n+1},(_,i)=>{const a=i/n*PI/2;return [-1.25*sin(a),z+.75*cos(a)]});for(const [c,o] of [['#54433a',0],['#3d302a',.012]])k.use('cloth',c,()=>{for(let i=0;i<n;i++){const [a,b]=[P[i],P[i+1]],f=[[x0,a[0]+o,a[1]-o],[x1,a[0]+o,a[1]-o],[x1,b[0]+o,b[1]-o],[x0,b[0]+o,b[1]-o]];k.face(o?f:f.reverse())}})
 k.use('steel','#8d8f8c',()=>{for(const x of [x0+.03,(x0+x1)/2,x1-.03]){k.tube(P.map(p=>[x,p[0]+.03,p[1]-.03]),.016,6);k.tube([[x,0,z],[x,-1.22,z]],.016,6)}k.tube([[x0,-1.22,z],[x1,-1.22,z]],.016,6)})})}

// ==== 7. Phase Two, 1998-2000: eight storeys of wards on a podium of five that stands in the slope. Read off aerial views of
// 2014-17 from five sides; where two of them show the same corner they agree within a hand's breadth. u runs from the road on
// the side of Fung Fai Terrace to the yard, v from the tower uphill.
const P2={a:20.05,b:40.05,c:27.62,d:56.12,s:26.1,r:.9} // from s to the road the roof lies a step lower
const BAY=[29.62,32.05,34.85,37.65,40.45,43.25,46.05,48.85,51.65,54.08] // window axes of both long fronts, the outer two narrow
const LINE=i=>25.02+2.955*i,FL=[21.4,...Array.from({length:8},(_,i)=>LINE(i)+.13),51.9] // joints of the wall and floors; the yard lies at the first
const OUT=.48,WHITE='#d9d7d2' // how far ledges and window frames stand out
const rounded=(a,b,c,d,r,n=6)=>[...arc(a+r,b+r,r,180,270,n),...arc(c-r,b+r,r,270,360,n),...arc(c-r,d-r,r,0,90,n),...arc(a+r,d-r,r,90,180,n)]
const p2ring=(e=0)=>rounded(P2.a-e,P2.c-e,P2.b+e,P2.d+e,P2.r+e)
// Its ground: the roof of the podium is a road with parking bays, a drive runs under the link and climbs to the yard behind.
const YARD2=[[38.5,17.45],[40.8,19.95],[42.3,20.8],[45.57,24.46],[48.77,25.1],[51.4,26.9],[55.6,29.1],[55.2,31.8],[48.35,34.6],[48.1,43.87],[40.05,43.87],[40.05,27.62],[38.5,27.62]]
const ROAD2=[[11.1,19.05],[12.1,19.05],[12.7,20.95],[14.4,21.5],[34,21.5],[38.5,17.45],[38.5,27.62],[20.05,27.62],[20.05,57.9],[11.1,57.9]]
const ramp=u=>u<31?mix(20.02,20.25,sat((u-20)/11)):u<38.5?mix(20.25,21.25,(u-31)/7.5):21.25+.25*sat((u-38.5)/1.6)
const lane2=(u,v)=>u<20.06?mix(20,20.6,sat((v-27.6)/30)):v<27.7&&u<40.1?ramp(u):21.5
const BAYS=[...Array(8)].map((_,i)=>[13.75,52-3.81*i]) // parking bays, set square to the street grid
// Concrete: the podium in its pit, then columns, core walls and slabs, one storey after the other.
function frame2(k){inF(k,()=>{
 k.mat('concrete','#97928a');const over=(x,y)=>sat((y+4)/42)
 stage(k,0,.15,()=>{
  const cut=[[11.15,19.1],[12.1,19.1],[12.7,21],[14.4,21.6],[34,21.6],[38.4,17.6],[40,19.3],[40,57.85],[11.15,57.85]];for(let i=0;i<5;i++)for(let j=0;j<8;j++){const r=clip(cut,11+i*6,17+j*5.2,17+i*6,22.2+j*5.2);if(r.length>2)for(let q=0;q<4;q++)k.piece({},()=>k.prism(r,3.8+q*4,q<3?7.8+q*4:19.84,{top:q===3}))}
  for(let j=0;j<3;j++){const r=clip(YARD2.map(([u,v])=>[mix(44.5,u,.985),mix(30,v,.985)]),40+j*5.6,17,45.6+j*5.6,44);if(r.length>2)for(let q=0;q<2;q++)k.piece({},()=>k.prism(r,13.4+q*4,q?21.2:17.4,{top:!!q}))}
 },(x,y,z)=>(z-3.8)/17)
 const U=[21.75,26.9,33.2,39.35],V=[28.5,33.45,39.05,44.65,50.25,55.25];for(let i=0;i<9;i++){const z0=i?FL[i]:19.9,q=.15+.78*i/9,top=u=>i<8?FL[i+1]:u<P2.s?50.92:51.9
  stage(k,q,q+.05,()=>{for(const u of U)for(const v of V){const s=.33,h=top(u);k.box(u-s,v-s,z0,u+s,v+s,h-.26);if(i<8)k.fine(()=>k.use('rust','#6e5344',()=>{for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]])k.box(u+x*(s-.08)-.016,v+y*(s-.08)-.016,h-.26,u+x*(s-.08)+.016,v+y*(s-.08)+.016,h+.8,'bt')}),.6)}
   for(const [a,b,c,d] of [[27.4,39.3,32.6,39.55],[27.4,44.1,32.6,44.35],[27.4,39.55,27.65,44.1],[32.35,39.55,32.6,44.1]])k.box(a,b,z0,c,d,top(30)-.26)},over)
  stage(k,q+.045,q+.095,()=>{const R=p2ring(-.19);for(const [v0,v1] of [[27,36.2],[36.2,46.2],[46.2,57]])for(const [u0,u1] of [[20,P2.s],[P2.s+(i>7?.05:0),41]]){const r=clip(R,u0,v0,u1,v1);k.prism(r,top(u1-.1)-.26,top(u1-.1),{bottom:true})}},over)}
 // Beams of the link and of the canopy over the drive.
 stage(k,.66,.8,()=>{for(const u of [29.15,31.35])k.box(u-.16,21.5,30.62,u+.16,27.75,31,'');k.box(29,21.5,30.9,31.5,27.7,31.02,'')},()=>.4)
 stage(k,.84,.96,()=>{for(const v of [22.3,25.2,27.3])k.box(33.4,v-.12,26.02,38.35,v+.12,26.3,'');k.box(33.3,22,26.26,38.4,27.6,26.34,'')},()=>.4)
})}
// ---- the walls. a white frame round every window, a ledge under every row and an air conditioner on every frame
const plain=(k,fn,c=WHITE)=>k.use('paintwall',c,fn)
const COOL=['#c9c5b9','#bdb9ae','#d4d1c6','#a9a69c'],FRAME='#eae9e5',SEAM='#c2bfb8' // joints broad and pale: thin dark ones break into dashes when the view moves
const every=(a,b,n)=>Array.from({length:n-1},(_,i)=>mix(a,b,(i+1)/n))
// Movement joints: one at every floor, upright ones in between. On the blank ends they are all there is to see.
const seams=(k,x0,x1,z0,z1,n,o)=>k.fine(()=>WALL.joints(k,x0,z0,x1,z1,{xs:every(x0,x1,n),zs:[z0+.13],w:.05,colour:SEAM,mat:'flat',...o}))
// One storey of a pipe that runs down the wall, with its socket and a clip: every floor brings its own length.
const fall=(k,x,z0,z1,r=.05,y=-(r+.045),c='#d2d0c8')=>k.piece({},()=>{k.use('plastic',c,()=>{k.cylinder(x,y,z0,z1,r,r,7,{caps:false});k.cylinder(x,y,z1-.2,z1-.06,r*1.25,r*1.25,7)});k.fine(()=>k.use('satin','#9a9e9c',()=>k.box(x-r*1.5,y-r*.6,z0+1.2,x+r*1.5,.01,z0+1.23,'k')),.5)})
function ledge(k,a,b,z){const n=max(1,Math.round((b-a)/5.6));for(let i=0;i<n;i++)k.piece({},()=>{const p=mix(a,b,i/n),q=mix(a,b,(i+1)/n),s=(i?'':'l')+(i<n-1?'':'r'),no='k'+'lr'.split('').filter(c=>!s.includes(c)).join('')
 k.stained(.62,()=>plain(k,()=>{k.box(p,-OUT,z+.05,q,.02,z+.66,no);k.fine(()=>k.box(p,-OUT+.05,z,q,-OUT+.09,z+.051,'kt'+no.slice(1)))},FRAME));if(i)k.fine(()=>k.use('flat',SEAM,()=>k.box(p-.015,-OUT-.006,z+.05,p+.015,-OUT+.2,z+.667,'klrb')))})}
// Window air conditioner on the head of a frame: casing with slots in its sides, coil behind slats. Some have a tin roof; the water runs through a thin hose to the next pipe.
function cooler(k,c,q,hose){
 const s=.33,o=.5+k.rand()*.08,e=k.rand(),tint=COOL[Math.floor(e*4)],y=-o,F=(x0,z0,x1,z1,d=y,l=0)=>k.face([[x0,d,z0],[x1,d,z0],[x1,d+l,z1],[x0,d+l,z1]]),a=c-s,b=c+s
 k.piece({},()=>{k.stained(.4,()=>k.use('panel',tint,()=>{k.box(a,y,q,b,.02,q+.43,'kf');F(a,q,b,q+.06);F(a,q+.375,b,q+.43);F(a,q+.06,a+.035,q+.375);F(b-.035,q+.06,b,q+.375)}));k.use('flat','#25282a',()=>F(a+.004,q+.004,b-.004,q+.426,y+.045))
  k.fine(()=>{k.use('panel',tint,()=>{for(let i=0;i<6;i++)F(a+.035,q+.07+i*.051,b-.035,q+.098+i*.051,y+.012,.02)});k.use('flat','#3a3d3e',()=>{for(const [x,no] of [[a,'fkrtb'],[b,'fkltb']])for(let i=0;i<3;i++)k.box(x-.008,y+.09,q+.12+i*.08,x+.008,y+.3,q+.15+i*.08,no)})
   if(e*7%1<.22)k.use('panel','#b9bdba',()=>{k.face([[a-.05,y-.12,q+.45],[b+.05,y-.12,q+.45],[b+.05,.01,q+.53],[a-.05,.01,q+.53]]);k.face([[a-.05,.01,q+.518],[b+.05,.01,q+.518],[b+.05,y-.11,q+.438],[a-.05,y-.11,q+.438]]);k.face([[a-.05,y-.12,q+.42],[b+.05,y-.12,q+.42],[b+.05,y-.12,q+.45],[a-.05,y-.12,q+.45]])})
   if(hose!==undefined)k.use('plastic','#c4c2ba',()=>k.tube([[hose>c?b:a,-.1,q+.05],[mix(c,hose,.7),-.06,q-.02],[hose,-.06,q-.1]],.011,4))},.5)})
}
function ward2(k,x,z,w,ac=1,hose){
 const a=x-w/2,b=x+w/2,t=.2,h=1.7,g=z+.1,e=z+1.53,y=-OUT+.03,hash=Math.abs(sin(x*7.13+z*3.71)*4375.85)%1
 k.piece({},()=>k.stained(.4,()=>plain(k,()=>{k.box(a-t,y,z-.03,a,.02,z+h,'kb');k.box(b,y,z-.03,b+t,.02,z+h,'kb');k.box(a,y,e,b,0,z+h,'klr');k.box(a,y,z-.03,b,0,g,'klrb');k.fine(()=>k.box(a+.02,y+.05,e-.012,b-.02,y+.075,e+.001,'kt'),.5)},FRAME),.2))
 k.piece({},()=>{const wide=w>1.6,M=wide?[a+w*.26,b-w*.26]:[x],f=(p,q,r,s,d=0)=>k.box(p,.05-d,q,r,.13,s,'k'),room={seed:k.rand(),type:'ward',tint:'#8f948f',...k.behind(a,w,z-.95)},pane=(p,q,r,s)=>k.glass(p,q,r,s,{y:.1,...room}),l=[a+.05,...M.flatMap(m=>[m-.027,m+.027]),b-.05],ajar=hash<.13?wide?2:0:-1
  pane(a,g,b,e)
  k.use('alu','#47413c',()=>{f(a,g,a+.05,e);f(b-.05,g,b,e);f(a+.05,g,b-.05,g+.05);f(a+.05,e-.05,b-.05,e);for(const m of M)f(m-.027,g+.05,m+.027,e-.05);k.fine(()=>{for(let i=0;i<l.length;i+=2){f(l[i],g+.5,l[i+1],g+.54,-.02);if((i>>1)+Math.floor(x+z)&1){f(l[i],g+.05,l[i]+.035,e-.05,-.015);f(l[i+1]-.035,g+.05,l[i+1],e-.05,-.015)}}})})
  // One light in a few windows stands open, hung at its head.
  if(ajar>=0){const p=l[ajar]+.012,q=l[ajar+1]-.012,H=e-.06-(g+.54),r=(14+hash*70)*PI/180,at=(u,s,d=0)=>[u,.045-s*H*sin(r)-d*cos(r),e-.06-s*H*cos(r)+d*sin(r)],bar=(u0,u1,s0,s1)=>{k.face([at(u0,s1,.02),at(u1,s1,.02),at(u1,s0,.02),at(u0,s0,.02)])},s=.045/H
   k.use('alu','#4b453f',()=>{bar(p,p+.04,0,1);bar(q-.04,q,0,1);bar(p+.04,q-.04,0,s);bar(p+.04,q-.04,1-s,1);k.face([at(p,1,-.015),at(q,1,-.015),at(q,1,.02),at(p,1,.02)]);k.face([at(p,1,-.015),at(p,1,.02),at(p,0,.02),at(p,0,-.015)]);k.face([at(q,1,.02),at(q,1,-.015),at(q,0,-.015),at(q,0,.02)])});const A=at(p,1),B=at(q,0);k.glass(p+.02,A[2],q-.02,B[2],{y:A[1],slope:B[1]-A[1],...room})}})
 if(ac)cooler(k,x+(k.rand()-.5)*.26,z+h+.015,hose)
}
// Brown louvres of the plant floor, set back in plain openings.
function vent2(k,x,z,w,h){k.piece({},()=>{k.use('flat','#2a2422',()=>k.face([[x,.17,z],[x+w,.17,z],[x+w,.17,z+h],[x,.17,z+h]]));k.use('panel','#7a665b',()=>k.louvre(x,z,w,h,{y:.09,deep:.07,pitch:.1,stile:.05}));if(w>3)k.use('alu','#6e5b51',()=>{for(const q of [1/3,2/3])k.box(x+w*q-.03,.075,z,x+w*q+.03,.16,z+h,'k')})})}
function skin2(k){inF(k,()=>{
 const {a,b,c,d,r}=P2,over=(x,y)=>sat((y+4)/42),V0=c+r,V1=d-r,yard=v=>v-V0,road=v=>V1-v,TOP=52.75,LOW=51.2
 const YARD=fn=>k.side(b,V0,b,V1,0,fn),FFT=fn=>k.side(a,V1,a,V0,0,fn),HILL=fn=>k.side(b-r,d,a+r,d,0,fn),LINK2=fn=>k.side(a+r,c,b-r,c,0,fn)
 const corner=(i,z0,z1)=>{const [u,v,q]=[[a+r,c+r,180],[b-r,c+r,270],[b-r,d-r,0],[a+r,d-r,90]][i];k.piece({},()=>{plain(k,()=>{k.cylinder(u,v,z0,z1,r,r,7,{caps:false,arc:[q,q+90]});if(z1===TOP||z1===LOW)leeArc(u,v,q,z1)});k.fine(()=>k.use('flat',SEAM,()=>k.cylinder(u,v,z0+.105,z0+.155,r+.007,r+.007,7,{caps:false,arc:[q,q+90]})),.5)})}
 const width=i=>i%9?1.95:1.3,rise=(q,fn)=>stage(k,q,q+.13,fn,over)
 // Plastered inner side of the walls toward road and tower: from the hill one looks in while the storeys rise.
 const inner=(p,q,z0,z1)=>k.face([[q,.2,z0],[p,.2,z0],[p,.2,z1],[q,.2,z1]])
 // Roof side and top of a parapet: they show until the coping is laid.
 const lee=(p,q,z1)=>z1===TOP?k.box(p,0,51.85,q,.2,TOP,'fblr'):k.box(p,0,50.7,q,.18,LOW,'fblr'),leeArc=(u,v,q,z1)=>k.sweep([[0,z1],z1===TOP?[-.2,TOP]:[-.18,LOW],z1===TOP?[-.2,51.85]:[-.18,50.7]],arc(u,v,r,q,q+90,4),0,{ends:false})
 // Seven rows of ward windows, from the ground row up. The pipes between them take the water of the machines and of the roof.
 const DOWN=[1,4,7],near=v=>{let q=DOWN[0];for(const i of DOWN)if(Math.abs((BAY[i]+BAY[i+1])/2-v)<Math.abs((BAY[q]+BAY[q+1])/2-v))q=i;return (BAY[q]+BAY[q+1])/2}
 for(let i=0;i<7;i++){const z=LINE(i),y=z+1.05,Z=z+2.955;rise(.12+.58*i/7,()=>{
  for(const [S,at] of [[YARD,yard],[FFT,road]])S(L=>{const o=BAY.map((v,j)=>({x:at(v)-width(j)/2,z:y+.1,w:width(j),h:1.43,depth:.14}));for(const [p,q] of [[0,L/3],[L/3,L*2/3],[L*2/3,L]])k.piece({},()=>plain(k,()=>{k.wall(p,z,q,Z,o.filter(w=>w.x+w.w>p&&w.x<q),{depth:.14,runs:0});if(S===FFT)inner(p,q,z,Z)}));ledge(k,.25,L-.27,z+.39);BAY.forEach((v,j)=>ward2(k,at(v),y,width(j),(i*7+j*3+(S===FFT))%23!==5,Math.abs(near(v)-v)<1.5?at(near(v)):undefined));for(const q of DOWN)fall(k,at((BAY[q]+BAY[q+1])/2),z,Z,.05,-.1)})
  // Uphill end: blank, with a bay that stands out and holds three windows to a storey. Toward the tower no window is known.
  HILL(L=>{const X=u=>b-r-u,p=X(HB.u1),q=X(HB.u0);k.piece({},()=>plain(k,()=>{k.wall(0,z,p,Z);k.wall(q,z,L,Z)}));bayEnd(k,X,z,i===6?Z:0);seams(k,0,p,z,Z,2);seams(k,q,L,z,Z,2);fall(k,.55,z,Z,.06);fall(k,q+.32,z,Z);fall(k,L-.5,z,Z,.06)
   for(const [x,h] of [[p-.62,2.2],[p-1.02,2.2]])WALL.ventCap(k,x,z+h,{r:.075,kind:i%3?'cap':'hood',colour:'#c9c8c1'});k.fine(()=>k.use('steel','#a7aba8',()=>k.box(p-.2,-.012,z,p-.175,.0,Z,'ktb')))})
  LINK2(L=>{k.piece({},()=>plain(k,()=>{k.wall(0,z,L,Z);inner(0,L,z,Z)}));seams(k,0,L,z,Z,5);fall(k,1.1,z,Z,.06);fall(k,L-1.1,z,Z,.06)});for(let q=0;q<4;q++)corner(q,z,Z)})}
 // White vent pipes beside the lowest windows of the yard.
 rise(.2,()=>YARD(()=>k.fine(()=>k.use('plastic','#d9d8d2',()=>{for(const v of [30.86,36.27])k.tube([[yard(v),-.12,LINE(0)+1.05],[yard(v),-.12,LINE(0)+3.1],[yard(v),-.3,LINE(0)+3.18]],.055,7)}))))
 // Plant floor and parapets.
 rise(.72,()=>{const z=LINE(7),at2=(at,q)=>at((BAY[q]+BAY[q+1])/2)
  YARD(L=>{ledge(k,.25,L-.27,z+.39);seams(k,0,L,49.2,TOP,9,{openings:[{x:29.11-V0,z:49.52,w:4.04,h:1.8}]});for(const v of [33.4,41.9,50.3])WALL.spout(k,yard(v),51.72,{r:.04,out:.16,colour:'#b9b8b1'});for(const q of DOWN)fall(k,at2(yard,q),z,49.15,.05);const o=[{x:34.32-V0,w:1.57},...BAY.slice(3).map((v,j)=>({x:yard(v)-(j===6?.62:.98),w:j===6?1.24:1.96}))].map(q=>({...q,z:47.1,h:1.74,depth:.18}));o.push({x:29.11-V0,z:49.52,w:4.04,h:1.8,depth:.22});for(const [p,q] of [[0,L/2],[L/2,L]])k.piece({},()=>plain(k,()=>{k.wall(p,z,q,TOP,o.filter(w=>w.x+w.w>p&&w.x<q),{depth:.2,under:.55});lee(p,q,TOP)}));for(const q of o)vent2(k,q.x,q.z,q.w,q.h);drains(k,BAY,yard)})
  FFT(L=>{ledge(k,.25,L-.27,z+.39);seams(k,0,L,49.2,LOW,9);for(const q of DOWN)fall(k,at2(road,q),z,50.6,.05);const o=BAY.map((v,j)=>({x:road(v)-(j%9?.98:.62),z:47.1,w:j%9?1.96:1.24,h:1.74,depth:.18}));for(const [p,q] of [[0,L/2],[L/2,L]])k.piece({},()=>plain(k,()=>{k.wall(p,z,q,LOW,o.filter(w=>w.x+w.w>p&&w.x<q),{depth:.18,under:.55});lee(p,q,LOW)}));for(const q of o)vent2(k,q.x,q.z,q.w,q.h);drains(k,BAY,road)})
  HILL(L=>{const X=u=>b-r-u;k.piece({},()=>plain(k,()=>{k.wall(0,z,X(HB.u1),49.1);k.wall(0,49.1,X(P2.s+r),TOP,[],{under:.5});k.wall(X(P2.s+r),49.1,L,LOW,[],{under:.5});k.wall(X(HB.u0),z,L,49.1);lee(0,X(P2.s+r),TOP);lee(X(P2.s+r),L,LOW)}));bayHead(k,X,z)
   seams(k,0,X(HB.u1),z,49.1,2);seams(k,X(HB.u0),L,z,49.1,2);seams(k,0,X(P2.s+r),48.97,TOP,4);seams(k,X(P2.s+r),L,48.97,LOW,2);for(const [x,t] of [[.55,51.3],[X(HB.u0)+.32,50.2],[L-.5,50.4]]){fall(k,x,z,t,x>.5&&x<.6||x>L-1?.06:.05);WALL.hopper(k,x,t-.02,{r:.055,y:-.105,colour:'#cfcdc5',mat:'plastic'})}for(const x of [3.4,8.6])WALL.spout(k,x,51.72,{r:.04,out:.18,colour:'#b9b8b1'});WALL.floodlight(k,L-3.1,49.9,{w:.3})})
  LINK2(L=>k.piece({},()=>plain(k,()=>{k.wall(0,z,L,LOW);k.wall(P2.s-a,LOW,L,TOP,[],{under:.4});lee(0,P2.s-a,LOW);lee(P2.s-a,L,TOP)})));LINK2(L=>{seams(k,0,L,z,LOW,5);for(const x of [1.1,L-1.1])fall(k,x,z,50.7,.06)});for(const q of [0,3])corner(q,z,LOW);for(const q of [1,2])corner(q,z,TOP)
  k.side(P2.s,V1,P2.s,V0,0,L=>{for(let i=0;i<4;i++)k.piece({},()=>plain(k,()=>{k.wall(i*L/4,50.9,(i+1)*L/4,TOP);lee(i*L/4,(i+1)*L/4,TOP)}))});for(const [v,q] of [[V0,180],[V1,90]])k.piece({},()=>plain(k,()=>{k.cylinder(P2.s+r,v,LOW-.05,TOP,r,r,7,{caps:false,arc:[q,q+90]});leeArc(P2.s+r,v,q,TOP)}))})
 stage(k,.02,.14,()=>base2(k,{YARD,FFT,HILL,LINK2,corner,yard,road}),over);roof2(k);link2(k);yard2(k);road2(k)
})}
// Small drain boxes on the top ledge, one between every two openings.
function drains(k,B,at){k.fine(()=>k.use('paintwall','#c6c5c0',()=>{for(let i=0;i<9;i++){const x=at((B[i]+B[i+1])/2);k.piece({},()=>k.box(x-.17,-.32,46.75,x+.17,0,46.93,'kb'))}}))}
// The bay of the uphill end: two cheeks, and between them the same ledges and frames as on the long fronts.
const HB={o:.75,u0:26.25,u1:33.95,r0:26.65,r1:32.8,w:[[32.08,1.24],[29.8,2.2],[27.45,1.26]]}
function bayEnd(k,X,z,top){
 const y=z+1.05;k.piece({},()=>plain(k,()=>{for(const [p,q] of [[X(HB.u1),X(HB.r1)],[X(HB.r0),X(HB.u0)]])k.box(p,-HB.o,z,q,.02,top?top+.13:z+2.955,'kbt');k.wall(X(HB.r1),z,X(HB.r0),z+2.955,HB.w.map(([u,w])=>({x:X(u)-w/2,z:y+.1,w,h:1.43,depth:.14})))}))
 ledge(k,X(HB.r1),X(HB.r0),z+.39);for(const [u,w] of HB.w)ward2(k,X(u),y,w)
}
function bayHead(k,X,z){k.piece({},()=>plain(k,()=>{const p=X(HB.u1),q=X(HB.u0),o=-HB.o,t=48.45;k.box(p,o,z+.12,q,.02,t,'kt');k.face([[p,o,t],[q,o,t],[q,0,49.1],[p,0,49.1]]);k.face([[p,0,t],[p,o,t],[p,0,49.1]]);k.face([[q,o,t],[q,0,t],[q,0,49.1]])}))}
// Foot of the building: windows and service doors on the yard, dark stone under the wards on the road side.
function base2(k,{YARD,FFT,HILL,LINK2,corner,yard,road}){
 const z0=19.8,z1=LINE(0);for(let i=0;i<4;i++)corner(i,z0,z1)
 HILL(L=>{for(let i=0;i<3;i++)k.piece({},()=>plain(k,()=>k.wall(i*L/3,z0,(i+1)*L/3,z1)));const X=u=>P2.b-P2.r-u,p=X(HB.u1),q=X(HB.u0);k.piece({},()=>plain(k,()=>k.box(p,-HB.o,z0,q,.02,z1,'kb')))
  seams(k,0,p,z0,z1,2,{zs:[22.3]});seams(k,q,L,z0,z1,2,{zs:[22.3]});for(const [x,r] of [[.55,.06],[q+.32,.05],[L-.5,.06]])fall(k,x,z0,z1,r)})
 LINK2(L=>{const o=[{x:3.2,z:20.1,w:1.9,h:2.3,depth:.16},{x:13.6,z:20.4,w:1.1,h:2.2,depth:.16}];k.piece({},()=>plain(k,()=>k.wall(0,z0,L,z1,o)));seams(k,0,L,z0,z1,5,{zs:[22.9],openings:o});fall(k,1.1,z0,z1,.06);fall(k,L-1.1,z0,z1,.06)
  for(const q of o){DOOR.steelDoor(k,q.x,q.z,q.w,q.h,{y:.04,louvre:q.w>1.5,colour:'#7e8584'});WALL.hood(k,q.x,q.z+q.h+.1,q.w,{out:.5,colour:WHITE,mat:'paintwall'})}const a=WALL.bulkhead(k,5.6,22.35);k.lamp(a[0],a[1]-.15,a[2],{colour:[1,.86,.66],power:.22,radius:6})})
 YARD(L=>{
  const G=[[29.47,1.25],[32.05,1.25],[35.1,.86],[37.7,1.25],[40.4,1.25]].map(([v,w])=>({x:yard(v)-w/2,z:22.88,w,h:2.08,depth:.16})),D={x:yard(42.75)-.5,z:21.5,w:1,h:2.2,depth:.16};for(const [p,q] of [[0,L/2],[L/2,L]])k.piece({},()=>plain(k,()=>k.wall(p,z0,q,z1,[...G,D].filter(w=>w.x+w.w>p&&w.x<q),{depth:.16})))
  for(const g of G){k.piece({},()=>{const a=g.x,b=a+g.w,m=(a+b)/2,z=g.z,e=z+g.h,f=(p,q,r,s,o=.06)=>k.box(p,o,q,r,.15,s,'k');k.glass(a,z,b,e,{y:.12,type:'ward',tint:'#7d8380',seed:k.rand(),...k.behind(a,g.w,21.55)})
    k.use('alu','#47413c',()=>{f(a,z,a+.05,e);f(b-.05,z,b,e);f(a+.05,z,b-.05,z+.05);f(a+.05,e-.05,b-.05,e);f(a+.05,z+1.4,b-.05,z+1.45);k.fine(()=>{for(const [p,q] of g.w>1?[[a+.05,m-.02],[m-.02,b-.05]]:[[a+.05,b-.05]]){f(p,z+1.45,p+.035,e-.05,.075);f(q-.035,z+1.45,q,e-.05,.075);f(p,z+.05,p+.035,z+1.4,.075);f(q-.035,z+.05,q,z+1.4,.075)}})})})
   WALL.sill(k,g.x,g.z,g.w,{out:.07,h:.05,colour:'#e4e3de',mat:'paintwall',blocks:false})}
  DOOR.steelDoor(k,D.x,D.z,D.w,D.h,{y:.04,colour:'#7e8584',louvre:true});WALL.hood(k,D.x,D.z+D.h+.1,D.w,{out:.55,colour:WHITE,mat:'paintwall'});{const a=WALL.bulkhead(k,D.x+D.w+.35,23.75);k.lamp(a[0],a[1]-.15,a[2],{colour:[1,.86,.66],power:.25,radius:7})}
  for(const v of [30.75,33.6,36.35,39.05])twinFan(k,yard(v)-.5,23.72);WALL.acPipes(k,[[yard(39.5),25.16],[yard(30.3),25.16]],{kind:'trunk',w:.09,out:.045,colour:'#d5d3cb'});WALL.tap(k,yard(41.4),22.3,{z0:21.5});WALL.cctv(k,yard(44.6),24.7,{kind:'box',deg:30})
  // The drains of the front come down here; the first one steps aside for an outdoor unit.
  fall(k,yard(34.4),21.6,24.86,.05,-.1);k.piece({},()=>k.use('plastic','#d2d0c8',()=>k.tube([[yard(33.45),-.1,25.03],[yard(33.45),-.1,24.94],[yard(34.4),-.1,24.94],[yard(34.4),-.1,24.8]].map((p,i)=>i===1?[p[0]-.02,p[1],p[2]]:p),.05,7)));for(const v of [41.85,50.25])fall(k,yard(v),21.6,z1,.05,-.1);for(const v of [34.4,41.85,50.25])k.piece({},()=>k.use('plastic','#cbc9c1',()=>k.tube([[yard(v),-.1,21.66],[yard(v),-.12,21.58],[yard(v),-.26,21.53]],.055,7)))
  k.piece({},()=>k.use('concrete','#a19d93',()=>k.box(0,-.06,21.42,L*.56,.01,21.62,'k')))
 })
 // The road side is open below the first ledge: the stone stands back, white piers at the corners.
 FFT(L=>{
  const p=.34,q=L-.7,Y=1.2,A=road(45.1),B=road(41.4);k.piece({},()=>plain(k,()=>k.wall(0,z0,L,z1,[{x:p,z:z0,w:q-p,h:z1-z0-.02,depth:Y}])))
  k.frame(p,Y-.05,0,0,()=>{const w=x=>x-p,zs=[21.05,21.9,22.75,23.6,24.45],xs=(n0,n1)=>{const n=Math.round((n1-n0)/1.25);return Array.from({length:n-1},(_,i)=>(i+1)*(n1-n0)/n)},o={g:.008,t:.05,tones:['#50464a','#4a4144','#564b4e'],mat:'polished'};cladding(k,w(A),z0,z1-.02,xs(0,w(A)),zs,o);k.frame(w(B),0,0,0,()=>cladding(k,q-B,z0,z1-.02,xs(0,q-B),zs,o))})
  // Floor of the recess, level with the road, tubes under its ceiling, a hose cabinet on the stone.
  {const h=x=>lane2(20.05,road(x))+.015;for(let i=0;i<8;i++){const a=mix(p,q,i/8),b=mix(p,q,(i+1)/8);k.piece({},()=>k.use('stonepanel',i%2?'#8f8a83':'#96918a',()=>k.face([[a,-.03,h(a)],[b,-.03,h(b)],[b,Y,h(b)],[a,Y,h(a)]])))}}
  for(const v of [51.4,47.6,38.6,33.6,30.2])WALL.tubeLamp(k,road(v),.55,z1-.03,{l:1.2,kind:'sealed',bulb:'lamp'});for(const v of [49.5,36.2])k.lamp(road(v),.5,z1-.35,{colour:[.92,1,.94],power:.3,radius:7});k.frame(0,Y-.06,0,0,()=>{WALL.hoseReel(k,road(40.6),lane2(20.05,40.6)+.75,{kind:'cabinet'});WALL.callPoint(k,road(41.05),lane2(20.05,41)+1.35)})
  // Entrance: white wall with sliding doors, a canopy with rounded ends, a white half-round pier beside it.
  k.piece({},()=>plain(k,()=>{const x=(A+B)/2;k.wall(A,z0,B,z1-.02,[{x:x-1.25,z:20.35,w:2.5,h:2.35,depth:.2}],{y:Y-.22,depth:.2});k.box(A,Y-.22,z0,A+.001,Y,z1,'fkrtb');k.box(B-.001,Y-.22,z0,B,Y,z1,'fkltb')},'#e6e5e1'))
  k.piece({},()=>{const x=(A+B)/2-1.25,y=Y-.06,b=20.35,t=22.7,S=(p,q,r,s,d,e)=>k.box(x+p,y+d,q,x+r,y+e,s,'k');k.glass(x,b,x+2.5,t,{y:y+.03,type:'lobby',tint:'#cfe0da',seed:k.rand(),v0:20.3})
   // Two leaves slide behind each other under the box of their drive; the eye above them looks down on the mat.
   k.use('steel','#c3c6c4',()=>{S(0,b,.05,t,-.04,.06);S(2.45,b,2.5,t,-.04,.06);S(0,t-.17,2.5,t,-.1,.06);S(0,b-.012,2.5,b+.012,-.06,.06);for(const [p,q,e] of [[.05,.66,0],[1.84,2.45,0],[.63,1.247,-.045],[1.253,1.87,-.045]]){S(p,b+.012,p+.035,t-.17,e-.02,e+.02);S(q-.035,b+.012,q,t-.17,e-.02,e+.02);S(p+.035,b+.012,q-.035,b+.1,e-.02,e+.02);S(p+.035,t-.22,q-.035,t-.17,e-.02,e+.02)}
    k.fine(()=>{for(const e of [-.075,.075]){k.cylinder(x+1.25+e,y-.105,b+.75,b+1.55,.012,.012,6);for(const z of [.85,1.45])k.box(x+1.243+e,y-.105,b+z,x+1.257+e,y-.06,b+z+.014)}})})
   k.fine(()=>{k.use('flat','#1b1e20',()=>k.box(x+1.14,y-.135,t-.1,x+1.36,y-.1,t-.045));k.use('flat','#dfe9e6',()=>{for(const [z,h] of [[1.02,.05],[1.5,.03]])for(const [p,q,e] of [[.09,.62,.0],[1.88,2.41,.0],[.67,1.21,-.045],[1.29,1.83,-.045]])k.box(x+p,y+e-.006,b+z,x+q,y+e-.002,b+z+h,'klrtb')})})})
  k.piece({},()=>{const h=(x,y)=>lane2(20.05,road(x))+.03,x=(A+B)/2;k.use('rubber','#3a3d3c',()=>k.face([[x-1.05,-.85,h(x-1.05)],[x+1.05,-.85,h(x+1.05)],[x+1.05,.85,h(x+1.05)],[x-1.05,.85,h(x-1.05)]]));k.fine(()=>k.use('rubber','#5b5f5d',()=>{for(let i=0;i<9;i++){const y=-.75+i*.19;k.face([[x-1,y,h(x-1)+.008],[x+1,y,h(x+1)+.008],[x+1,y+.09,h(x+1)+.008],[x-1,y+.09,h(x-1)+.008]])}}))})
  k.piece({},()=>{plain(k,()=>k.cylinder(road(37.8),Y+.02,z0,24.72,.62,.62,14,{arc:[180,360]}),'#e6e5e1');k.fine(()=>{k.use('flat',SEAM,()=>{for(const z of [21.7,23.2])k.cylinder(road(37.8),Y+.02,z,z+.03,.626,.626,14,{caps:false,arc:[180,360]})});k.use('steel','#aeb2b0',()=>k.cylinder(road(37.8),Y+.02,20.35,20.95,.632,.632,14,{arc:[180,360]}))})})
  for(const x of [A-.15,A+1.15,B-1.15,B+.15])k.piece({},()=>{const h=lane2(20.05,road(x));k.use('steel','#b4b8b6',()=>{k.lathe([[.057,0],[.057,.84],[.045,.875],[.0001,.885]],x,-1.15,h-.02,9);k.cylinder(x,-1.15,h-.01,h+.02,.1,.1,9)});k.fine(()=>k.use('paint','#c9a23c',()=>k.cylinder(x,-1.15,h+.66,h+.76,.0585,.0585,9,{caps:false})))})
 })
 const u0=P2.a-1.55,P=[[P2.a+.02,47.2],...arc(u0+.9,46.3,.9,90,180,6),...arc(u0+.9,40.1,.9,180,270,6),[P2.a+.02,39.2]]
 k.piece({},()=>k.use('panel','#e2e3e1',()=>{k.sweep([[0,0],[0,1.26],[-.12,1.26],[-.12,.7]],P,25.18);k.prism(P,25.18,25.2,{top:false,bottom:true,sides:false})}))
 k.piece({},()=>k.use('flat','#5b5e5f',()=>k.prism(shift2(P,-.1),25.8,25.88)))
 k.fine(()=>k.piece({},()=>k.use('flat','#8f9293',()=>{for(let v=40.6;v<46;v+=1.16)k.box(u0-.006,v-.007,25.2,u0+.01,v+.007,26.42,'tb')})))
 for(const v of [41.2,43.2,45.2])k.piece({},()=>{k.use('lamp','#ffe7c4',()=>k.lathe([[.0001,0],[.1,0]],u0+.8,v,25.172,10));k.fine(()=>k.use('panel','#f0f0ee',()=>k.lathe([[.1,0],[.1,-.012],[.13,-.012],[.135,.004]],u0+.8,v,25.172,10)))})
 k.fine(()=>{k.piece({},()=>k.use('flat','#8f9293',()=>{for(let v=40.6;v<46;v+=1.16)k.box(u0+.02,v-.006,25.174,u0+1.5,v+.006,25.181,'tlrfk')}));for(const [u,v] of [[u0+.35,42.2],[u0+.35,44.2],[u0+1.2,42.2],[u0+1.2,44.2]])k.piece({},()=>k.use('satin','#c9ccca',()=>{k.lathe([[.0001,-.045],[.03,-.043],[.012,-.03],[.012,-.006],[.035,0]],u,v,25.18,7)}))});k.lamp(u0+.8,43.2,24.8,{colour:[1,.86,.66],power:.45,radius:7})
 sheetRoof(k)
}
// Outdoor unit with two fans on wall brackets: guards before the fans, slots in the sides, lagged pipes back into the wall.
const twinFan=(k,x,z)=>k.piece({},()=>{const n=k.detail<.5?8:12,y=-.46,tint=['#d6d5ce','#cbc9bf','#dcdbd5'][Math.floor(k.rand()*3)],at=(c,q,r,t)=>[c+r*cos(t),y-q,z+.47+r*sin(t)],ring=(c,q,r0,r1)=>{for(let i=0;i<n;i++){const a=i/n*2*PI,b=(i+1)/n*2*PI;k.face([at(c,q,r0,a),at(c,q,r0,b),at(c,q,r1,b),at(c,q,r1,a)].reverse())}}
 k.stained(.45,()=>k.use('panel',tint,()=>{k.box(x,y,z,x+1.05,-.06,z+.92,'');k.fine(()=>{k.box(x-.012,y-.014,z+.9,x+1.062,-.05,z+.936,'');k.box(x-.004,y-.008,z,x+1.054,y+.01,z+.06,'kb')})}))
 for(const c of [x+.28,x+.76]){k.use('flat','#1e2122',()=>k.face(Array.from({length:n},(_,i)=>at(c,.004,.205,i/n*2*PI))));k.use('panel',tint,()=>ring(c,.02,.2,.225));k.fine(()=>{k.use('flat','#54595a',()=>{for(let i=0;i<4;i++){const t=i*PI/2+c;k.face([at(c,.008,.04,t),at(c,.008,.19,t-.1),at(c,.008,.19,t+.62),at(c,.008,.05,t+.7)])}});k.use('flat','#b4b6b2',()=>{for(const r of [.07,.135])ring(c,.024,r,r+.012);k.box(c-.2,y-.024,z+.466,c+.2,y-.02,z+.474,'klrtb');k.box(c-.004,y-.024,z+.27,c+.004,y-.02,z+.67,'klrtb')})})}
 k.fine(()=>{k.use('flat','#3b3f40',()=>{for(const [e,no] of [[x,'fkrtb'],[x+1.05,'fkltb']])for(let i=0;i<5;i++)k.box(e-.008,y+.07,z+.2+i*.11,e+.008,-.12,z+.25+i*.11,no)});k.use('steel','#8f9290',()=>{for(const q of [.12,.85]){k.box(x+q,-.48,z-.05,x+q+.05,.01,z,'k');k.box(x+q,-.02,z-.36,x+q+.05,.01,z-.05,'k');k.tube([[x+q+.025,-.43,z-.04],[x+q+.025,-.01,z-.33]],.013,4)}});k.use('rubber','#c9c6bb',()=>{k.tube([[x+1.05,-.3,z+.2],[x+1.16,-.3,z+.2],[x+1.18,-.2,z+.3],[x+1.18,.01,z+.36]],.022,5);k.tube([[x+.5,-.2,z],[x+.5,-.12,z-.12],[x+.5,-.03,z-.7]],.009,4)})})})
// A plastic sheet drawn over something, w by d and h high.
const covered=(k,w,d,h,c)=>k.piece({},()=>k.use('plastic',c,()=>{const n=7,m=5,H=(x,y)=>.02+h*Math.pow(max(0,Math.min(1,2.6*Math.min(.5-Math.abs(x),.5-Math.abs(y)))),.6)*(1+.18*sin(x*9+y*4))+.03*sin(x*23+y*17),P=(i,j)=>{const x=i/n-.5,y=j/m-.5;return [x*w,y*d,H(x,y)]};for(let i=0;i<n;i++)for(let j=0;j<m;j++)k.face([P(i,j),P(i+1,j),P(i+1,j+1),P(i,j+1)])}))
// Steel cover in a road or yard, with its frame and lifting holes.
const cover=(k,u,v,h,w,d,deg=0)=>k.fine(()=>k.frame(u,v,0,deg,()=>k.piece({},()=>{k.use('iron','#6d706e',()=>{for(const q of [-1,1])k.box(q>0?.006:-w/2,-d/2,h+.004,q>0?w/2:-.006,d/2,h+.014)});k.use('steel','#8d908d',()=>k.sweep([[0,.0],[0,.018],[-.03,.018]],[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]],h,{closed:true}));k.use('flat','#1c1e1e',()=>{for(const x of [-w*.4,w*.4])for(const y of [-d*.38,d*.38])k.box(x-.025,y-.012,h+.013,x+.025,y+.012,h+.0155,'fklr')})})))
// Light-blue corrugated roof over a shelf of machines, left of the road entrance.
function sheetRoof(k){
 const a=P2.a,v0=47.5,v1=57,f=a-1.85;k.piece({},()=>plain(k,()=>k.box(f+.1,v0,25.02,a+.02,v1-.5,25.34,''),'#bdbbb4'))
 for(let v=v0+.35,i=0;v<v1-.4;v+=2.95,i++)k.piece({},()=>k.use('paint','#d9dcdb',()=>{k.box(f+.16,v-.05,25.34,f+.26,v+.05,27.62,'b');k.box(f+.16,v-.05,27.6,a-.5,v+.05,27.68,'');k.box(f+.14,v-.07,20.2,f+.28,v+.07,25.03,'b')}))
 for(let i=0;i<4;i++)k.piece({},()=>k.use('panel','#a9c9d8',()=>{const n=12,y0=v0+(v1-v0)*i/4,w=(v1-v0)/4/n;for(let j=0;j<n;j++){const y=y0+j*w,h=q=>q%2?.028:0,p=(u,y,q,z)=>[u,y,z+h(q)];k.face([p(f-.12,y,j,27.66),p(a-.02,y,j,28.3),p(a-.02,y+w,j+1,28.3),p(f-.12,y+w,j+1,27.66)]);k.face([p(f-.12,y,j,27.655),p(a-.02,y,j,28.295),p(a-.02,y+w,j+1,28.295),p(f-.12,y+w,j+1,27.655)].reverse())}}))
 for(const [u,z] of [[f+.2,27.69],[f+.95,27.94],[a-.3,28.16]])k.piece({},()=>k.use('paint','#d3d6d5',()=>k.box(u-.03,v0+.05,z-.02,u+.03,v1-.05,z+.04,'')));k.piece({},()=>k.use('panel','#b9c3c6',()=>{k.sweep([[-.05,.07],[-.045,-.02],[.045,-.02],[.055,.08],[.045,.08],[.036,-.01],[-.036,-.01],[-.04,.07],[-.05,.07]],[[f-.17,v1],[f-.17,v0]],27.6);k.cylinder(f-.17,v0+.25,25.34,27.6,.035,.035,7,{caps:false});k.cylinder(f-.17,v0+.25,20.5,25.34,.035,.035,7,{caps:false})}));k.fine(()=>k.piece({},()=>k.use('satin','#a3aaab',()=>k.box(a-.12,v0,28.25,a+.0,v1,28.33,'r'))))
 k.side(a-.62,v1-.9,a-.62,v0+.4,0,()=>{for(let i=0;i<4;i++)k.frame(.5+i*2.1,0,0,0,()=>twinFan(k,0,25.4))})
 k.side(f+.1,v1-.5,f+.1,v0,0,L=>k.piece({},()=>k.use('steel','#b7bab8',()=>k.rail(0,L,25.34,{y:.03,h:1,pitch:.14,t:.04}))))
}
// Roofs: screed laid in fields between low walls, blue tanks, a rust-red shelter over the pumps, two shafts; on the lower strip felt,
// three slatted skylights and the outdoor units of the wards. Places after the view straight down.
const TANK=[[36.55,53.75,-2],[36.85,49.7,-2],[33,48.75,0],[31.85,32.25,-9],[28.9,32.1,4]]
function roof2(k){
 const {a,b,c,d,s,r}=P2,z=51.9,l=50.95,g=z+.05,h=l+.05,TOP=52.75,LOW=51.2;stage(k,.84,.98,()=>{
  const main=rounded(s,c,b,d,r),low=[[s+r,d],...arc(a+r,d-r,r,90,180,6),...arc(a+r,c+r,r,180,270,6),[s+r,c]],inner=rounded(s+.22,c+.22,b-.22,d-.22,r-.22),inlow=[[s,d-.2],...arc(a+r,d-r,r-.2,90,180,6),...arc(a+r,c+r,r-.2,180,270,6),[s,c+.2]]
  const box=(u0,v0,u1,v1)=>[[u0,v0],[u1,v0],[u1,v1],[u0,v1]],flat=(p,q,w,z)=>{const m=hypot(q[0]-p[0],q[1]-p[1]),x=(q[1]-p[1])/m*w/2,y=-(q[0]-p[0])/m*w/2;k.face([[p[0]+x,p[1]+y,z],[q[0]+x,q[1]+y,z],[q[0]-x,q[1]-y,z],[p[0]-x,p[1]-y,z]])}
  // Parapets with a cement coping in lengths; a copper tape on saddles runs round the higher one.
  const cope=(ring,z1,t,back,o)=>k.piece({},()=>k.stained(.5,()=>plain(k,()=>k.sweep([[0,-.07],[.035,-.07],[.035,.012],[.02,.02],[-t-.015,.03],[-t-.03,.022],[-t-.03,-.06],[-t,-.06],[-t,back-z1]],ring,z1,o),'#e9e8e4')))
  cope(main,TOP,.22,z,{closed:true});cope(low,LOW,.2,l)
  for(const [path,z1,t] of [[[...main,main[0]],TOP,.22],[low,LOW,.2]]){const q=trail(path);k.fine(()=>{for(let m=.7;m<q.L;m+=1.5){const [x,y,e]=q.at(m);k.piece({},()=>k.use('flat','#8f8d86',()=>k.frame(x,y,z1,e,()=>k.box(-.006,-.038,-.066,.006,t+.034,.034,'blr'))))}},.5)}
  k.piece({},()=>k.fine(()=>k.use('steel','#8a6a4a',()=>k.sweep([[.014,.034],[.014,.041],[-.014,.041],[-.014,.034]],shift([...main,main[0]],-.11),TOP))))
  {const q=trail(shift([...main,main[0]],-.11));k.fine(()=>{for(let m=1;m<q.L;m+=1.5){const [x,y,e]=q.at(m);k.piece({},()=>k.use('steel','#8a8f8c',()=>k.frame(x,y,TOP,e,()=>k.box(-.018,-.028,.026,.018,.028,.05))))}for(let m=4;m<q.L;m+=8.4){const [x,y]=q.at(m);k.piece({},()=>k.use('steel','#9a7a58',()=>{k.cylinder(x,y,TOP+.03,TOP+.1,.03,.022,6);k.cylinder(x,y,TOP+.1,TOP+.62,.009,.004,5,{caps:false})}))}},.5)}
  // Felt dressed up the parapets under a metal strip, less high where the parapet is low.
  for(const [path,z1,o,e] of [[inner,g,{closed:true},0],[inlow,h,{},.14]])k.piece({},()=>{k.use('asphalt','#8b8a86',()=>k.sweep([[0,.24-e],[-.016,.235-e],[-.016,.08],[-.1,.006]],path,z1,o));k.fine(()=>k.use('satin','#a4a8a5',()=>k.sweep([[0,.285-e],[-.02,.28-e],[-.026,.225-e]],path,z1,o)),.5)})
  // Screed: every field has its own colour, laid in bays with a sealed joint between them.
  for(const [u0,v0,u1,v1,tone,n,m] of [[26.1,49.2,33,56.12,'#b7b0a2',3,3],[33,46.9,40.05,56.12,'#c4c4bf',3,3],[31.05,43.55,33,49.2,'#c0bfb9',1,2],[33,43.55,34,46.9,'#bab9b2',1,1],[26.1,43.55,31.05,49.2,'#aca596',2,2],[34,44.8,40.05,46.9,'#a0978b',2,1],[34,41.6,40.05,44.8,'#c9ccca',2,1],[26.1,40.25,29.2,43.55,'#aaa79f',1,1],[29.2,41.6,34,43.55,'#aeaba3',2,1],[29.2,35.75,40.05,41.6,'#b3a896',4,2],[26.1,33.85,29.2,40.25,'#a3a29d',1,2],[29.2,33.85,34.2,35.75,'#a6a7a4',2,1],[34.2,27.62,40.05,35.75,'#a99d8d',2,3],[26.1,27.62,34.2,33.85,'#b5aa9a',3,2]]){
   for(let i=0;i<n;i++)for(let j=0;j<m;j++){const q=clip(main,mix(u0,u1,i/n),mix(v0,v1,j/m),mix(u0,u1,(i+1)/n),mix(v0,v1,(j+1)/m)),e=k.rand()*.05-.025,c=tone.slice(1).match(/../g).map(t=>Math.round(parseInt(t,16)*(1+e)).toString(16).padStart(2,'0')).join('');if(q.length>2)k.piece({},()=>k.use('concrete','#'+c,()=>k.prism(q,z,g,{sides:false})))}
   k.fine(()=>k.use('flat','#4a4a47',()=>{for(let i=1;i<n;i++)k.piece({},()=>flat([mix(u0,u1,i/n),max(v0,c+.3)],[mix(u0,u1,i/n),min(v1,d-.3)],.022,g+.016));for(let j=1;j<m;j++)k.piece({},()=>flat([max(u0,s+.3),mix(v0,v1,j/m)],[min(u1,b-.3),mix(v0,v1,j/m)],.022,g+.016))}))}
  // Repairs: darker and lighter patches with a brushed edge.
  k.fine(()=>{const q=rng(281);for(const [u,v] of [[28,54],[31.8,50.8],[38.3,47.6],[35.2,38.1],[31.5,37.4],[38.2,39.6],[36.2,31.6],[38.3,29.6],[35.6,29.2],[28.2,29.3],[32.6,29.4],[30.2,45]]){const n=7,w=.45+q()*.7,e=.35+q()*.5,t=q()*3;k.piece({},()=>k.use('concrete',['#8d877b','#c6c2b8','#7b7770','#bdb29f'][Math.floor(q()*4)],()=>k.face(Array.from({length:n},(_,i)=>{const f=i/n*2*PI+t,m=.82+.3*Math.abs(sin(i*2.7+t*5));return [u+w*m*cos(f),v+e*m*sin(f),g+.008]}))))}})
  // A shallow channel in front of the parapets of yard and hill leads to the gullies.
  ROOF.gutterChannel(k,[[39.3,28.6],[39.3,41.3]],{z:g,w:.2});ROOF.gutterChannel(k,[[39.3,45.1],[39.3,55.3],[27.1,55.3]],{z:g,w:.2});for(const [u,v] of [[39.3,28.45],[39.3,45],[39.3,55.3],[27,55.3],[29.9,33.4]])ROOF.outlet(k,u,v,g,{s:.26})
  for(const [u,v] of [[20.75,55.3],[20.75,41.8],[20.75,36.5]])ROOF.outlet(k,u,v,h,{s:.26})
  // Low walls between the fields, capped; two of them close round shafts that bring light to the wards.
  const W=(p,q,z0=g,n=.6,t=.18)=>k.piece({},()=>k.side(...p,...q,0,L=>{k.stained(.45,()=>plain(k,()=>k.box(0,-t/2,z0-.04,L,t/2,z0+n,'bt')));plain(k,()=>k.box(-t/2-.02,-t/2-.025,z0+n,L+t/2+.02,t/2+.025,z0+n+.05,''),'#e3e2dd')}))
  for(const [p,q] of [[[26.3,48.5],[26.72,48.5]],[[26.72,48.5],[26.72,49.2]],[[26.72,49.2],[31.05,49.2]],[[31.05,49.2],[31.05,47.4]],[[31.05,47.4],[27.9,47.4]],[[27.9,47.4],[27.2,46.8]],[[27.2,46.8],[27.2,43.6]],[[30.6,43.55],[34,43.55]],[[34,44.8],[34,41.6]],[[34,44.8],[39.75,44.8]],[[30.6,41.6],[39.75,41.6]],[[26.3,40.25],[29.2,40.25]],[[29.2,41.3],[29.2,35.75]],[[29.2,35.75],[34.2,35.75]],[[34.2,36.3],[34.2,33.85]],[[26.3,33.85],[34.2,33.85]],[[33.9,33.7],[33.9,27.9]]])W(p,q)
  W([34.4,36.2],[39.75,36.2],g,.1,.14)
  for(const [u0,v0,u1,v1] of [[36.3,42.2,39.2,44.3],[26.6,34.6,28.7,39.6],[27.3,47.8,30.7,48.8]])k.piece({},()=>{k.use('flat','#17191b',()=>k.prism(box(u0,v0,u1,v1),g+.01,g+.02,{sides:false}));plain(k,()=>k.sweep([[0,0],[0,.24],[-.1,.24],[-.1,0]],box(u0,v0,u1,v1),g,{closed:true}),'#c9cac6');k.fine(()=>k.use('steel','#8b918f',()=>{for(let v=v0+.3;v<v1;v+=.3)k.box(u0,v-.014,g+.25,u1,v+.014,g+.28,'blr');for(let u=u0+.6;u<u1-.1;u+=.7)k.box(u-.02,v0,g+.232,u+.02,v1,g+.26,'fk')}))})
  // Water tanks of bolted panels under a lid in two halves.
  TANK.forEach(([u,v,e],i)=>{ROOF.waterTank(k,u,v,g,{kind:'grp',w:2.06,d:2.36,h:1.36,stand:.36,colour:'#79a9cd',cat:i%2===0,deg:e});k.frame(u,v,g+1.72,e,()=>k.piece({},()=>{k.use('panel','#6fa5cf',()=>{for(const q of [-1,1])k.box(q>0?.03:-1.1,-1.25,.07,q>0?1.1:-.03,1.25,.13,'');k.fine(()=>{for(const q of [-.8,-.55,-.3,.3,.55,.8])k.box(q-.02,-1.25,.13,q+.02,1.25,.148,'b')},.5)});k.use('panel','#c9d6de',()=>k.box(-.05,-1.26,.128,.05,1.26,.16,'b'));k.fine(()=>k.use('satin','#8f9593',()=>{for(const q of [-1,1])k.box(q*.42-.09,-1.275,.03,q*.42+.09,-1.25,.1,'k')}))}))})
  // Supply and overflow of the tanks, lagged black pipes from the machines to the shaft, white ones round their field.
  ROOF.pipeRack(k,[[26.6,52.72],[32.82,52.72],[32.82,55]],{n:2,r:.062,z:g,h:.24,step:2,colours:['#d9dad6','#cfd1cd'],lag:0,valves:1,down:[true,true]})
  const pipe=(p,r,c,m='panel',n=8)=>k.piece({},()=>k.use(m,c,()=>{const o=[];p.forEach((q,i)=>{if(!i||i===p.length-1)return o.push(q);for(const e of [p[i-1],p[i+1]]){const v=e.map((x,j)=>x-q[j]),w=hypot(...v),f=min(.5,r*2.2/w);o.push(q.map((x,j)=>x+v[j]*f))}});k.tube(o,r,n);k.fine(()=>{for(let i=1;i<p.length;i++){const A=p[i-1],B=p[i],w=hypot(...B.map((x,j)=>x-A[j])),m=Math.floor(w/1.1);for(let e=1;e<m;e++){const f=e/m,g=(e+.03/w*m)/m;k.tube([f,g].map(t=>A.map((x,j)=>mix(x,B[j],t))),r*1.07,n)}}},.6)}))
  pipe([[28.68,55.35,g+.02],[28.68,55.35,g+.58],[28.68,53.55,g+.58],[31.62,53.55,g+.58],[31.62,49.75,g+.58],[31.62,49.75,g+.1]],.13,'#3a3c3c','rubber');pipe([[30.4,49.05,g+.3],[30.4,50.3,g+.3],[29.2,50.3,g+.3],[29.2,53.3,g+.3]],.07,'#aeb3b0')
  for(const [u,v] of [[28.68,54.4],[30.1,53.55],[31.62,52.2],[31.62,50.8]])k.piece({},()=>k.use('steel','#8d9391',()=>{for(const q of [-.2,.2])k.box(u-(u===30.1?.02:-q)-.02,v-(u===30.1?-q:.02)-.02,g,u-(u===30.1?.02:-q)+.02,v-(u===30.1?-q:.02)+.02,g+.46,'b');k.box(u-(u===30.1?.03:.24),v-(u===30.1?.24:.03),g+.42,u+(u===30.1?.03:.24),v+(u===30.1?.24:.03),g+.46,'')}))
  ROOF.tankPipes(k,[[35.4,53.3],[34.5,53.3],[34.5,50.6],[35.6,50.6]],{z:g,up:.55,n:1,r:.05,lie:.16});ROOF.tankPipes(k,[[35.7,48.9],[34.6,48.9],[34.6,46],[33.6,46]],{z:g,up:.6,n:2,r:.036,lie:.14});ROOF.tankPipes(k,[[27.8,31.3],[27.1,31.3],[27.1,29],[31.2,29],[31.2,31]],{z:g,up:.5,n:2,r:.036,lie:.14})
  // Pump cases in the uphill corner.
  for(const [u,v,w,e,m] of [[27.15,54.9,1,.95,.62],[30.05,54.8,1.15,1,.8],[31.5,54.55,.85,.95,.7]]){ROOF.plinth(k,u,v,g,{w:w+.2,d:e+.2,h:.1});k.piece({},()=>{k.use('panel','#b9bdbb',()=>{k.box(u-w/2,v-e/2,g+.1,u+w/2,v+e/2,g+.1+m);k.box(u-w/2-.03,v-e/2-.03,g+.1+m,u+w/2+.03,v+e/2+.03,g+.13+m,'')});k.use('panel','#8f9593',()=>k.louvre(u-w/2+.1,g+.2,w-.2,m-.24,{y:v-e/2-.03,deep:.03,pitch:.07,stile:.03}))})}
  // The shelter: walls on three sides and a corrugated roof, one sheet of it replaced by clear plastic.
  const V0=41.8,V1=43.35,wave=(u0,u1,m,tint)=>k.piece({},()=>k.use(m,tint,()=>{const n=Math.round((u1-u0)/.105)*2,q=i=>[mix(u0,u1,i/n),i%2?.028:0];for(let i=0;i<n;i++){const [A,p]=q(i),[B,e]=q(i+1);k.face([[A,V0-.1,g+1.4+p],[B,V0-.1,g+1.4+e],[B,V1+.1,g+1.68+e],[A,V1+.1,g+1.68+p]]);k.face([[B,V0-.1,g+1.395+e],[A,V0-.1,g+1.395+p],[A,V1+.1,g+1.675+p],[B,V1+.1,g+1.675+e]])}}))
  wave(26.9,28.05,'rust','#8f452f');wave(28.02,28.9,'rust','#a0573c');wave(28.87,29.75,'plastic','#c9cabf');wave(29.72,30.6,'rust','#86402c')
  k.piece({},()=>k.stained(.6,()=>k.use('paintwall','#c9c1b4',()=>{k.box(27.05,V0,g,27.2,V1,g+1.42,'b');k.box(30.3,V0,g,30.45,V1,g+1.42,'b');k.box(27.2,V0,g,28.35,V0+.12,g+1.38,'b');k.box(29.3,V0,g,30.3,V0+.12,g+1.38,'b');k.box(27.2,V1-.12,g,30.3,V1,g+1.6,'b')})));k.piece({},()=>k.use('iron','#6f4a3a',()=>{for(const v of [V0+.06,V1-.06])k.box(26.95,v-.03,g+(v<V0+.1?1.34:1.6),30.55,v+.03,g+(v<V0+.1?1.4:1.66),'')}))
  DOOR.steelDoor(k,28.37,g,.92,1.32,{y:V0+.05,leaves:1,louvre:true,colour:'#8b5a45'});ROOF.fanBox(k,29.3,42.7,g,{r:.36,t:.34,out:'side'});k.frame(28.9,V0,g,0,()=>{const q=WALL.bulkhead(k,.9,1.05,{w:.2,h:.12});k.lamp(q[0],q[1]-.12,q[2],{colour:[1,.86,.66],power:.12,radius:4})})
  // White lid over the lift shaft, two vents, a flat roof light.
  k.piece({},()=>{k.use('panel','#e4e6e4',()=>{k.box(33.3,36.42,g+.2,36.85,39.3,g+.29,'');k.box(33.45,36.57,g,36.7,39.15,g+.2,'bt')});k.fine(()=>{k.use('flat','#9aa09e',()=>{for(const u of [34.48,35.66])k.box(u-.008,36.42,g+.288,u+.008,39.3,g+.294,'blrfk');k.box(33.3,37.86,g+.288,36.85,37.876,g+.294,'blrfk')});k.use('satin','#8d9391',()=>{for(const [u,v] of [[33.6,36.7],[36.55,36.7],[33.6,39],[36.55,39]])k.tube([[u-.05,v,g+.285],[u-.04,v,g+.34],[u+.04,v,g+.34],[u+.05,v,g+.285]],.009,4)})})})
  k.piece({},()=>{k.stained(.5,()=>plain(k,()=>{k.box(34.9,47.05,g,35.8,47.95,g+.75,'bt');k.sweep([[0,0],[.04,0],[.04,.06],[-.16,.06],[-.16,-.1]],box(34.9,47.05,35.8,47.95),g+.75,{closed:true})},'#dfddd6'));k.use('flat','#1c1f20',()=>k.prism(box(35,47.15,35.7,47.85),g+.7,g+.71,{sides:false}))});ROOF.cowl(k,37.35,47.4,g,{kind:'hood',r:.27,h:.62});ROOF.cowl(k,32.6,34.7,g,{kind:'mushroom',r:.12,h:.5});ROOF.gooseneck(k,38.6,37.2,g,{r:.05,h:.5});ROOF.gooseneck(k,38.6,37.55,g,{r:.05,h:.42})
  ROOF.skylight(k,35.7,34.35,g,{kind:'flat',w:.95,d:1.8,h:.24});ROOF.hatch(k,28.5,45.4,g,{w:.95,d:.85,h:.3});ROOF.aerial(k,39.6,37.6,TOP+.03,{kind:'rod',n:2});for(const [u,v,e] of [[36.4,45.85,4],[37.6,45.8,-3]])k.frame(u,v,g,e,()=>k.piece({},()=>k.use('timber','#8d7a60',()=>{for(let i=0;i<3;i++)k.box(-.55,-.44+i*.4,0,.55,-.36+i*.4,.1,'b');for(let i=0;i<6;i++)k.box(-.55+i*.196,-.45,.1,-.43+i*.196,.45,.12,'b')})))
  // A blue sheet over spare parts, tied down.
  k.frame(33.05,46.3,g,18,()=>covered(k,1.5,1.05,.5,'#5f93bd'));k.fine(()=>k.piece({},()=>k.use('plastic','#d8d5ca',()=>k.tube([[32.2,46.1,g+.02],[32.6,46.3,g+.4],[33.4,46.45,g+.55],[33.9,46.7,g+.02]],.008,4))))
  // The lower strip: felt, slatted skylights, slabs along the foot of the wall, a white pipe at the uphill end.
  {const ring=[...low.slice(1,-1),[s,c],[s,d]];for(let j=0;j<4;j++){const q=clip(ring,20,27+j*7.4,27,34.4+j*7.4);k.piece({},()=>k.use('asphalt',['#9a9693','#928e8c','#9f9b97','#95918e'][j],()=>k.prism(q,l,h,{sides:false})))}ROOF.feltLaps(k,box(a+.42,c+.42,s-.12,d-.42),h,{w:1,deg:90,patches:5,colour:'#8a8784'})}
  for(const e of [[...arc(s+r,d-r,r,180,90,6),[s,d]],[...arc(s+r,c+r,r,270,180,6),[s,c]]])k.piece({},()=>plain(k,()=>k.prism(e,l,51.21,{sides:false})))
  for(let i=0;i<10;i++)k.piece({},()=>k.use('concrete',['#c6c5bf','#bdbcb6','#cbcac4'][i%3],()=>k.box(s-.05,36.3+i*1.28,h,s,37.56+i*1.28,h+.68+.012*(i*7%3),'br')))
  pipe([[25.9,55.1,h+.92],[25.9,52.3,h+.92],[25.9,52.3,h+.05]],.08,'#dcddd9');for(const v of [54.6,53.2])k.fine(()=>k.piece({},()=>k.use('satin','#9a9f9d',()=>k.box(25.88,v-.02,h+.8,s,v+.02,h+.83,''))))
  for(const v of [52.35,45.7,38.95])k.piece({},()=>{const u0=22,u1=24.1,v0=v-1.86,v1=v+1.86,t=l+.6;k.stained(.4,()=>plain(k,()=>{k.box(u0,v0,h,u1,v0+.14,t,'b');k.box(u0,v1-.14,h,u1,v1,t,'b');k.box(u0,v0+.14,h,u0+.14,v1-.14,t,'b');k.box(u1-.14,v0+.14,h,u1,v1-.14,t,'b')}));k.fine(()=>k.use('asphalt','#85837f',()=>k.sweep([[.1,.005],[.012,.05],[.012,.17],[0,.18]],box(u0,v0,u1,v1),h,{closed:true})),.5);k.pane([[u0+.14,v0+.14,l+.3],[u1-.14,v0+.14,l+.3],[u1-.14,v1-.14,l+.3],[u0+.14,v1-.14,l+.3]],{type:'roof',tint:'#a9b7b2'})
   k.use('panel','#e4dfce',()=>{for(let i=0;i<8;i++){const u=mix(u0+.15,u1-.31,i/7);k.box(u,v0+.02,t-.02,u+.15,v1-.02,t+.045,'b')}for(let j=0;j<=3;j++){const y=mix(v0+.14,v1-.24,j/3);k.box(u0+.02,y,t-.11,u1-.02,y+.1,t+(j%3?.055:-.022),'b')}});k.fine(()=>k.use('satin','#8f9491',()=>{for(let i=0;i<8;i++)for(const y of [v0+.09,v1-.09])k.box(mix(u0+.15,u1-.31,i/7)+.055,y-.02,t+.045,mix(u0+.15,u1-.31,i/7)+.095,y+.02,t+.06,'b')}),.8)})
  // Six outdoor units with two fans each on a common frame, their lagged pipes and the cable tray.
  for(let i=0;i<6;i++)k.piece({},()=>{const v0=28.92+i*1.03,v1=v0+1;k.use('panel',i%4===2?'#cfd2ce':'#dadcd8',()=>{k.box(22.45,v0,h+.3,24.42,v1,h+.92,'b');k.box(22.42,v0-.01,h+.9,24.45,v1+.01,h+.95,'b')});k.fine(()=>k.use('flat','#4b5052',()=>{for(const [u,no] of [[22.45,'krtb'],[24.42,'kltb']])for(let e=0;e<5;e++)k.box(u-.004,v0+.08,h+.36+e*.1,u+.004,v1-.08,h+.42+e*.1,'f'+no)}),.5)
   for(const u of [22.95,23.92]){const v=(v0+v1)/2;k.use('panel','#c3c6c3',()=>k.lathe([[.43,0],[.45,.16],[.41,.16],[.41,.06]],u,v,h+.95,14));k.use('flat','#1d2021',()=>k.cylinder(u,v,h+.95,h+1.02,.41,.41,14));k.fine(()=>k.use('steel','#7f8483',()=>{k.lathe([[.1,.02],[.1,.1],[.0001,.12]],u,v,h+.98,8);for(let q=0;q<5;q++)k.frame(u,v,h+1.04,q*72+i*13+u*40,()=>k.face([[.08,-.05,0],[.38,-.1,.03],[.38,.07,0],[.08,.05,.03]]))
    for(const e of [.17,.3])k.sweep([[-.007,.158],[.007,.158]],arc(u,v,e,0,300,10),h+.95);for(const e of [20,80,140])k.frame(u,v,h+1.115,e,()=>k.box(-.42,-.008,0,.42,.008,.008,'blr'))}),.5)}})
  k.piece({},()=>k.use('steel','#8d9292',()=>{for(const u of [22.62,24.25])k.box(u-.05,28.85,h+.2,u+.05,35.1,h+.3,'');for(let i=0;i<5;i++)for(const u of [22.62,24.25])k.box(u-.05,29.05+i*1.45,h,u+.05,29.17+i*1.45,h+.2,'b')}));for(let i=0;i<5;i++)for(const u of [22.62,24.25])k.fine(()=>k.piece({},()=>k.use('concrete','#a19c91',()=>k.box(u-.17,28.95+i*1.45,h,u+.17,29.27+i*1.45,h+.06))))
  ROOF.pipeRack(k,[[24.85,28.9],[24.85,35.5],[s-.02,35.5]],{n:2,r:.055,z:h,h:.2,step:1.9,colours:['#c3c7c5','#b4b9b7'],lag:2,valves:1});ROOF.cableTray(k,[[25.4,29.2],[25.4,35.2]],{w:.24,z:h,up:.14,n:4});for(const [p,q] of [[[20.35,36],[s,36]],[[20.5,33.35],[22.1,33.35]],[[20.5,30.85],[22.1,30.85]]])W(p,q,h,p[1]>35?.5:.22,p[1]>35?.18:.12)
  // Ladder from the lower strip over the wall, a lamp above it, and a safety line on posts along the open edge.
  k.side(s,V1+13,s,V1-20,0,L=>{const x=q=>V1+13-q;ROOF.ladder(k,x(49.9),0,h,TOP,{over:.95});WALL.floodlight(k,x(48.9),52.3,{w:.26});WALL.switchBox(k,x(36.6),51.75,{kind:'steel',up:0});WALL.conduit(k,[[x(48.9),52.2],[x(48.9),51.95],[x(36.6),51.95]],{colour:'#b9bcb8',box:false})})
  {const y=[29,33.4,37.8,42.2,46.6,51,55];for(const v of y)k.piece({},()=>k.use('satin','#a3a8a6',()=>{k.box(20.62,v-.07,h,20.76,v+.07,h+.012);k.cylinder(20.69,v,h,h+.62,.02,.016,6)}));k.fine(()=>{for(let i=1;i<y.length;i++)k.piece({},()=>k.use('steel','#8b908e',()=>k.tube([[20.69,y[i-1],h+.58],[20.69,(y[i-1]+y[i])/2,h+.53],[20.69,y[i],h+.58]],.006,3)))},.5)}
 },(x,y,z)=>sat((z-50)/4))
}
// Closed glass passage from the foot block of the tower to the wards, and the flat canopy over the drive below it.
function link2(k){
 const a=28.9,b=31.6,v0=21.5,v1=P2.c+.02,face=(u,s,z0,z1,fn)=>k.side(...(s?[u,v0,u,v1]:[u,v1,u,v0]),0,fn)
 stage(k,.62,.78,()=>{
  k.piece({},()=>k.use('flat','#4d5153',()=>k.prism([[a+.1,v0],[b-.1,v0],[b-.1,v1],[a+.1,v1]],30.51,30.56,{bottom:true,sides:false,top:false})));k.piece({},()=>k.use('concrete','#8b8785',()=>k.box(a+.1,v0,34.1,b-.1,v1,34.26,'fk')))
  for(const [u,s] of [[a,0],[b,1]])face(u,s,0,0,L=>{const n=5;for(let i=0;i<n;i++){const p=i*L/n,q=(i+1)*L/n;for(const [z0,z1] of [[30.5,31.68],[33.72,34.72]])k.piece({},()=>k.use('panel','#d8dcdd',()=>k.box(p+.006,0,z0,q-.006,.1,z1,'')));k.piece({},()=>{k.glass(p,31.68,q,33.72,{y:.1,type:'curtain',tint:'#5d6663',u0:p,v0:31.05});k.use('alu','#3b3e40',()=>k.box(q-.03,.04,31.68,min(L,q+.03),.14,33.72,'kbt'))})}
   k.piece({},()=>k.use('alu','#3b3e40',()=>{k.box(0,.05,31.66,L,.16,31.74,'k');k.box(0,.05,33.66,L,.16,33.74,'k')}))})
  // Quarter-round reveals where the passage leaves the foot block.
  for(const [u,s] of [[a,-1],[b,1]])for(const [z0,z1,c,m] of [[30.5,31.68,'#d8dcdd','panel'],[31.68,33.72,'#33383a','alu'],[33.72,34.72,'#d8dcdd','panel']])k.piece({},()=>k.use(m,c,()=>{const n=4,q=.5,P=Array.from({length:n+1},(_,i)=>{const t=i/n*PI/2;return [u+s*q*(1-sin(t)),v0+q*(1-cos(t))]});for(let i=0;i<n;i++){const [e,f]=s>0?[P[i],P[i+1]]:[P[i+1],P[i]];k.face([[...e,z0],[...f,z0],[...f,z1],[...e,z1]])}}))
  k.lamp((a+b)/2,24.6,33.2,{power:.35,radius:6,colour:[1,.88,.7]})
 },()=>.5)
 stage(k,.8,.94,()=>{
  const u0=33.1,u1=38.5,w=v1,R=[[u1,22],[u1,w],[u0,w],...arc(u0+.8,22.75,.8,180,250,5),[34.4,21.98]],white='#e2e3e1',t=26.88
  k.piece({},()=>{k.use('panel',white,()=>k.prism(R,25.98,26.02,{bottom:true,sides:false,top:false}));k.use('concrete','#5d605f',()=>k.prism(R,26.3,26.42,{sides:false}))})
  k.side(u1,22,u1,w,0,L=>{for(let i=0;i<5;i++)k.piece({},()=>k.use('panel',white,()=>k.box(i*L/5+.006,0,25.97,(i+1)*L/5-.006,.14,t,'')))})
  k.piece({},()=>k.use('panel',white,()=>k.sweep([[0,0],[0,.86],[-.13,.86],[-.13,.4]],[[u0,w],...arc(u0+.8,22.75,.8,180,250,5),[34.4,21.98]],26)))
  // Six-sided glass skylight.
  const C=[36.2,25.2],h=(q,z)=>Array.from({length:6},(_,i)=>{const e=(i*60+90)*PI/180;return [C[0]+q*cos(e),C[1]+q*sin(e),z]}),O=h(1.42,26.95),I=h(1.24,26.95),F=h(1.42,26.4),top=[...C,27.62];k.piece({},()=>k.use('panel','#e9ebea',()=>{for(let i=0;i<6;i++){const j=(i+1)%6;k.face([F[i],F[j],O[j],O[i]]);k.face([O[i],O[j],I[j],I[i]])}}))
  for(let i=0;i<6;i++)k.piece({},()=>{const j=(i+1)%6;k.pane([I[i],I[j],top],{type:'roof',tint:'#8fb7b3'});k.use('panel','#e9ebea',()=>k.tube([I[i],top],.045,5))});k.piece({},()=>k.use('lamp','#e8efe9',()=>k.prism(h(1.15,0).map(p=>p.slice(0,2)),25.955,25.965,{bottom:true,sides:false,top:false})))
  for(const [u,v] of [[34.4,23.4],[34.4,26.6],[37.6,23],[37.6,27]])k.piece({},()=>k.use('lamp','#ffe7c4',()=>k.lathe([[.0001,0],[.09,0]],u,v,25.972,10)));k.lamp(36.2,25,25.6,{colour:[1,.88,.7],power:.5,radius:8})
  // Grey block with a planted top that closes the corner between canopy and tower.
  k.side(u1,17.45,u1,22,0,L=>{cladding(k,L,20.9,26.62,[L/3,L*2/3],[22.3,23.75,25.2],{tones:['#a7abae','#a2a6a9'],mat:'panel'});k.piece({},()=>k.use('panel',white,()=>k.box(-.02,-.03,26.6,L+.02,.3,26.86,'')))})
  k.side(u1,22,33.9,22,0,L=>cladding(k,L,20.2,26.62,[1.5,3],[22.3,23.75,25.2],{tones:['#a7abae','#a2a6a9'],mat:'panel'}));k.piece({},()=>k.use('ground','#5c5a42',()=>k.prism([[34,21.6],[38.4,17.6],[38.4,21.95],[34,21.95]],26.3,26.5,{sides:false})))
 },()=>.5)
}
// The yard behind: concrete, a white parapet on a retaining wall over the lower court, a stair house with a brown vaulted roof.
function yard2(k){
 stage(k,.2,.5,()=>{
  for(let i=0;i<5;i++)for(let j=0;j<8;j++){const q=clip(YARD2,38.5+i*3.5,17.4+j*3.4,42+i*3.5,20.8+j*3.4);if(q.length>2)k.piece({},()=>k.use('concrete',['#b9b2a4','#b3ac9f','#beb7a9'][(i*2+j)%3],()=>{const s=shift2(q,-.006);for(const t of T.ShapeUtils.triangulateShape(s.map(p=>new T.Vector2(...p)),[])){let v=t.map(n=>[...s[n],lane2(...s[n])]);const [A,B,C]=v;if((B[0]-A[0])*(C[1]-A[1])<(B[1]-A[1])*(C[0]-A[0]))v=[A,C,B];k.face(v)}}))}
  const wall=(P,z0,z1,t=.22,back=21.3)=>{for(let i=0;i<P.length-1;i++)k.piece({},()=>k.use('paintwall','#d3d0c7',()=>{k.sweep([[0,z0],[0,z1-.05],[.03,z1-.05],[.03,z1],[-t-.03,z1],[-t-.03,z1-.05],[-t,z1-.05],[-t,back]],[P[i],P[i+1]],0)}))}
  wall(YARD2.slice(1,7),13.3,22.65);wall(YARD2.slice(6,10),17,21.95)
  k.fine(()=>k.use('steel','#a9adac',()=>{const p=shift(YARD2.slice(4,7),-.11);k.tube(p.map(q=>[...q,23.05]),.024,6);for(const q of p)k.cylinder(q[0],q[1],22.6,23.05,.02,.02,6,{caps:false})}))
 },(x,y)=>sat((y-8)/28))
 // What the yard is used for: bins, gas bottles in a cage, building stores under sheets along the wall.
 stage(k,.9,.98,()=>{const z=21.5;ROOF.gutterChannel(k,[[40.62,43.3],[40.62,28]],{z,w:.16});for(const [u,v,e] of [[43.4,31.6,0],[44.6,38.4,0],[42.6,41.4,90]])cover(k,u,v,z,.95,.65,e);for(const [u,v] of [[40.62,31.2],[40.62,39.8]])ROOF.outlet(k,u,v,z,{s:.26})
  ;['#5d7466','#5d7466','#7d8286','#5d7466'].forEach((c,i)=>k.frame(44.3+i*.78,43.2,z,(i*37%9)-4,()=>k.piece({},()=>{k.use('plastic',c,()=>{const f=(w,d)=>[[-w,-d],[w,-d],[w,d],[-w,d]],A=f(.23,.27),B=f(.29,.36);for(let j=0;j<4;j++){const e=(j+1)%4;k.face([[...A[j],.07],[...A[e],.07],[...B[e],.93],[...B[j],.93]])}k.face([[-.31,-.39,.93],[.31,-.39,.93],[.31,.36,1.0],[-.31,.36,1.0]]);k.face([[-.31,-.39,.9],[.31,-.39,.9],[.31,-.39,.93],[-.31,-.39,.93]]);for(const x of [-.31,.31])k.face([[x,-.39,.9],[x,.36,.9],[x,.36,1],[x,-.39,.93]][x<0?'reverse':'slice']());k.tube([[-.22,.36,.94],[-.22,.45,.97],[.22,.45,.97],[.22,.36,.94]],.016,5)});k.use('rubber','#232526',()=>{for(const x of [-.27,.27])k.frame(x,.3,.1,90,()=>k.tube(Array.from({length:9},(_,i)=>[.075*cos(i*PI/4),0,.075*sin(i*PI/4)]),.025,4))})})))
  // The cage: bottles with green and grey shoulders behind bars.
  k.frame(47.4,37.6,z,-90,()=>{for(let i=0;i<5;i++)k.piece({},()=>{const x=-.72+i*.36,c=i===3?'#8a8e8d':'#3f6b52';k.use('paint',i%2?'#4a4d4d':c,()=>k.lathe([[.112,.02],[.112,1.18],[.1,1.27],[.05,1.34],[.03,1.36],[.03,1.44]],x,.08*(i%2),0,9));k.use('satin','#9a8550',()=>k.box(x-.02,.08*(i%2)-.05,1.43,x+.02,.08*(i%2)+.04,1.5))})
   k.piece({},()=>k.use('paint','#b9bcb9',()=>{for(const x of [-1,1])for(const y of [-.32,.34])k.box(x-.022,y-.022,0,x+.022,y+.022,1.86);for(const q of [.12,.95,1.8]){k.box(-1,-.335,q,1,-.305,q+.03);for(const x of [-1,1])k.box(x-.015,-.32,q,x+.015,.34,q+.03)}k.fine(()=>{for(let i=1;i<16;i++)k.box(-1+i/8-.006,-.326,.15,-1+i/8+.006,-.314,1.8,'tbk')})}));k.piece({},()=>k.use('panel','#aeb6b8',()=>{k.face([[-1.12,-.46,1.86],[1.12,-.46,1.86],[1.12,.44,2.0],[-1.12,.44,2.0]]);k.face([[-1.12,.44,1.99],[1.12,.44,1.99],[1.12,-.46,1.85],[-1.12,-.46,1.85]]);k.box(-1.12,-.47,1.83,1.12,-.455,1.88,'')}))})
  for(let i=0;i<7;i++)k.piece({},()=>k.use('timber',['#a08a68','#b39a74','#8f7c5f'][i%3],()=>k.frame(41.55+(i%4)*.16,30.9+(i*5%3)*.12,z+(i<4?0:.05),90+(i*7%5)-2,()=>k.box(-1.7,-.07,.0,1.7+(i%2)*.4,.07,.045,''))))
  k.frame(41.75,34.9,z,84,()=>covered(k,2.2,1.2,.62,'#7fa3bd'));k.frame(41.6,37.6,z,97,()=>covered(k,1.5,.95,.5,'#cfcfc8'));k.frame(41.45,33.1,z,30,()=>covered(k,.7,.5,.42,'#c07a4a'))
 },()=>.5)
 // Stair house, square to the street grid and not to the tower.
 k.frame(...toF(0,0),0,-DEG,()=>stage(k,.5,.7,()=>{
  const x0=-20.1,x1=-16.25,y0=7.75,y1=11.5,f=(a,b,c,d,o,fn)=>k.side(a,b,c,d,0,L=>{k.piece({},()=>k.use('paintwall','#dddad1',()=>k.wall(0,13.3,L,23.25,o,{depth:.14})));fn?.(L)})
  const w=[{x:1.1,z:18.6,w:1,h:1.3,depth:.14},{x:2.2,z:15.6,w:1,h:1.3,depth:.14}];f(x1,y1,x0,y1,[]);f(x1,y0,x1,y1,w,()=>k.piece({birth:.74},()=>{for(const q of w)k.window(q.x,q.z,q.w,q.h,{y:.08,deep:.05,cols:2,rows:1,mat:'alu',colour:'#6d7071',type:'clear',tint:'#8f9a98',sill:.05})}))
  f(x0,y1,x0,y0,[{x:.5,z:21.5,w:1,h:1.7,depth:.14}],()=>{DOOR.steelDoor(k,.5,21.5,1,1.7,{y:.04,colour:'#6f6a62'});WALL.bulkhead(k,1.9,23)})
  const n=7,Y=i=>mix(y1+.18,y0,i/n),H=i=>23.25+.95*sin(PI*(i+.6)/(n+.6));for(let i=0;i<n;i++)k.piece({},()=>k.use('panel',i%2?'#5b4c4b':'#574847',()=>{const E=x1+.15,W=x0-.15,g=Y(i),h=Y(i+1);k.face([[W,g,H(i)],[W,h,H(i+1)],[E,h,H(i+1)],[E,g,H(i)]]);k.face([[E,h,23.2],[E,g,23.2],[E,g,H(i)],[E,h,H(i+1)]]);k.face([[W,g,23.2],[W,h,23.2],[W,h,H(i+1)],[W,g,H(i)]])}))
  k.piece({},()=>k.use('panel','#4f4241',()=>{k.box(x0-.15,y1+.16,23.12,x1+.15,y1+.2,H(0),'');k.box(x0-.15,y0-.02,23.12,x1+.15,y0+.02,H(n)+.02,'')}));k.fine(()=>k.use('plastic','#6c4d45',()=>k.tube([[-18.2,y1+.07,23.1],[-18.2,y1+.07,14.3]],.05,7)))
 },(x,y,z)=>sat((z-13)/11)))
}
// The road on the podium: retaining wall and parapet toward the neighbours, marked bays, a lattice gate at the uphill end.
function road2(k){
 stage(k,.2,.6,()=>{
  for(let i=0;i<9;i++)for(let j=0;j<13;j++){const q=clip(ROAD2,11+i*3.1,19+j*3,14.1+i*3.1,22+j*3);if(q.length>2)k.piece({},()=>k.use(i>2&&j<3?'concrete':'asphalt',i>2&&j<3?'#9b978e':['#77787a','#737476','#7b7c7d'][(i+j*2)%3],()=>{for(const t of T.ShapeUtils.triangulateShape(q.map(p=>new T.Vector2(...p)),[])){let v=t.map(n=>[...q[n],lane2(...q[n])]);const [A,B,C]=v;if((B[0]-A[0])*(C[1]-A[1])<(B[1]-A[1])*(C[0]-A[0]))v=[A,C,B];k.face(v)}}))}
  // From outside it is five storeys of cement render with pilasters and a row of louvres to every level.
  const wall=(p,q,n)=>k.side(...p,...q,0,L=>{for(let i=0;i<n;i++){const x=i*L/n,w=L/n,u=mix(p[0],q[0],(i+.5)/n),v=mix(p[1],q[1],(i+.5)/n),z=lane2(u,v),o=[8.4,11.6,14.8,17.6].map(h=>({x:x+w*.3,z:h,w:w*.45,h:.9,depth:.16}));k.piece({},()=>{k.use('stucco','#aca696',()=>k.wall(x,3.6,x+w,z+.02,o,{depth:.16}));k.use('stucco','#a29c8d',()=>k.box(x-.18,-.14,3.6,x+.18,.02,z-.1,'kb'));for(const h of o){k.use('flat','#1d1f20',()=>k.face([[h.x,.15,h.z],[h.x+h.w,.15,h.z],[h.x+h.w,.15,h.z+h.h],[h.x,.15,h.z+h.h]]));k.use('alu','#8b8f8f',()=>k.louvre(h.x,h.z,h.w,h.h,{y:.04,deep:.08,pitch:.12,stile:.05}))}})
   k.piece({},()=>k.use('paintwall','#d6d4cc',()=>{k.box(x,0,z,x+w,.24,z+1.05,'b');k.box(x,-.05,z+1.05,x+w,.29,z+1.15,'')}))}})
  wall([11.05,57.9],[11.05,19.1],9);wall([20,57.95],[11.05,57.95],2)
 },(x,y)=>sat((y+8)/34))
 stage(k,.86,.98,()=>{
  const sx=(p,x,y)=>[p[0]+x*CA+y*SA,p[1]-x*SA+y*CA],bar=(p,q,w=.05)=>{const l=hypot(q[0]-p[0],q[1]-p[1]),n=[(q[1]-p[1])/l*w,-(q[0]-p[0])/l*w],z=q=>lane2(...q)+.012;k.piece({},()=>k.use('paint','#d9d8d2',()=>k.face([[p[0]+n[0],p[1]+n[1],z(p)],[q[0]+n[0],q[1]+n[1],z(q)],[q[0]-n[0],q[1]-n[1],z(q)],[p[0]-n[0],p[1]-n[1],z(p)]])))}
  BAYS.forEach((p,i)=>{const c=(x,y)=>{const q=sx(p,x,y);return [max(11.35,q[0]),q[1]]};bar(c(-1.25,2.5),c(1.25,2.5));bar(c(1.25,2.5),c(1.25,-2.5));if(i===BAYS.length-1||!i)bar(c(-1.25,-2.5),c(-1.25,2.5));k.piece({},()=>{const q=sx(p,0,-2.05);if(q[0]>11.5)k.frame(q[0],q[1],lane2(...q),-DEG,()=>k.piece({},()=>{k.use('concrete','#b5b1a6',()=>{k.box(-.8,-.075,0,.8,.075,.06,'bt');k.sweep([[0,.06],[-.03,.1],[-.075,.1]],[[-.8,-.075],[.8,-.075],[.8,.075],[-.8,.075]],0,{closed:true})});k.fine(()=>k.use('paint','#c9a23c',()=>{for(let j=0;j<4;j++){const x=-.68+j*.4;k.face([[x,-.079,.004],[x+.16,-.079,.004],[x+.16,-.079,.062],[x,-.079,.062]]);k.face([[x,-.079,.064],[x+.16,-.079,.064],[x+.16,-.045,.104],[x,-.045,.104]]);k.face([[x,-.045,.104],[x+.16,-.045,.104],[x+.16,.045,.104],[x,.045,.104]])}}))}))})})
  // Joints in the slab, covers, gullies in front of the parapet, a hump before the gate.
  for(const v of [31,38.5,46,53.5])k.fine(()=>k.piece({},()=>k.use('flat','#444646',()=>k.face([[11.1,v-.012,lane2(11,v)+.007],[20.05,v-.012,lane2(20,v)+.007],[20.05,v+.012,lane2(20,v)+.007],[11.1,v+.012,lane2(11,v)+.007]]))));for(const [u,v,e] of [[17.6,33.4,0],[17.9,48.6,0],[26.4,23.4,0]])cover(k,u,v,lane2(u,v)+.005,.9,.6,e);for(const v of [34.2,41.6,49.2])ROOF.outlet(k,11.5,v,lane2(11.5,v)-.012,{s:.36})
  k.piece({},()=>{for(let i=0;i<8;i++){const a=mix(11.7,19.7,i/8),b=mix(11.7,19.7,(i+1)/8),z=lane2(15,55.2);k.use('rubber',i%2?'#c8a43e':'#2e3130',()=>{k.face([[a,55.0,z],[b,55.0,z],[b,55.12,z+.045],[a,55.12,z+.045]]);k.face([[a,55.12,z+.045],[b,55.12,z+.045],[b,55.28,z+.045],[a,55.28,z+.045]]);k.face([[a,55.28,z+.045],[b,55.28,z+.045],[b,55.4,z],[a,55.4,z]])})}})
  // White lattice gate: one leaf shut across the road, the other swung back along the building.
  const leaf=(p,q)=>k.side(...p,...q,0,L=>{const z=lane2(...p)+.12,h=2.35;k.piece({},()=>k.use('paint','#e2e3e0',()=>{for(const x of [0,L/2-.03,L-.07])k.box(x,-.03,z,x+.07,.03,z+h,'');for(const e of [z,z+h-.07])k.box(.07,-.03,e,L-.07,.03,e+.07,'');for(const s of [0,1])for(const e of [0,1])k.tube([[L/2,0,z+h/2],[s?L-.05:.05,0,e?z+h-.05:z+.05]],.028,5);k.fine(()=>{for(let x=.2;x<L-.1;x+=.16)k.box(x,-.008,z+.07,x+.014,.008,z+h-.07,'tb')})}))});leaf([15.6,57.4],[11.6,57.4]);leaf([19.72,56.6],[19.72,53.2])
  for(const u of [11.42,15.75,19.8])k.piece({},()=>k.use('paint','#e2e3e0',()=>k.box(u-.09,57.32,lane2(u,57.4),u+.09,57.5,lane2(u,57.4)+2.7)))
  for(const v of [50,36])k.piece({},()=>{k.use('iron','#8f9492',()=>{k.cylinder(11.25,v,21,24.6,.05,.04,8);k.tube([[11.25,v,24.5],[11.6,v,24.75],[12.4,v,24.8]],.03,6)});k.use('lamp','#ffe7c4',()=>k.box(12.2,v-.12,24.72,12.7,v+.12,24.77,''));k.use('iron','#7d8280',()=>{k.box(12.1,v-.14,24.765,12.78,v+.14,24.83,'');const z=lane2(11.25,v);k.cylinder(11.25,v,z,z+.9,.075,.075,8);k.box(11.1,v-.15,z,11.4,v+.15,z+.03)});k.lamp(12.5,v,24.5,{colour:[1,.84,.6],power:.5,radius:10})})
 },()=>.5)
}

// ==== 8. Two small outbuildings from the survey.
// Plant house on the upper slope beside Phase Two.
function hut(k,site){
 const R=site.RING.hut,n=R.length;k.piece({birth:.7},()=>{k.use('concrete','#97928a',()=>k.prism(shift2(R,.06),16.5,21.25));k.use('paintwall','#d3cfc3',()=>k.prism(R,21.25,24.55));k.use('paintwall','#cfccc3',()=>k.prism(shift2(R,-.16),24.5,24.6))})
 k.piece({birth:.78},()=>k.use('paintwall','#c2beb2',()=>k.sweep([[-.02,0],[.09,0],[.09,.3],[-.2,.3],[-.2,-.1]],[...R,R[0]],24.52,{ends:false})))
 for(let i=0;i<n;i++){const a=R[i],b=R[(i+1)%n];k.side(...a,...b,0,L=>{if(L<4)return;const m=Math.floor(L/3.6);for(let q=0;q<m;q++){const x=(L-m*3.6)/2+q*3.6+.7;k.piece({birth:.82+.02*q},()=>{if(q===1&&i%2===0){k.use('paint','#59696a',()=>k.box(x,-.035,21.5,x+1.8,.01,23.7,'kb'));k.fine(()=>k.use('steel','#a9aba8',()=>k.box(x+.88,-.05,21.5,x+.92,-.03,23.7,'kb')))}else k.use('alu','#8a8f90',()=>k.louvre(x,22.2,2.1,1.5,{y:-.07,deep:.07,pitch:.12}))})}})}
 k.piece({birth:.9},()=>k.use('panel','#c5c9c4',()=>{const c=[0,1].map(q=>R.reduce((s,p)=>s+p[q],0)/n);k.cylinder(c[0]+1.6,c[1]+.8,24.6,24.95,.16,.16,8)}))
}
// Stair and lift house added at the back of the Central Block; it stays below the block's own roof line.
function stairHouse(k,site){
 const R=shift2(site.RING.stairhouse,.03),z0=6.6,z1=30.9,n=R.length;stage(k,.35,.8,()=>{for(let z=z0;z<z1-.1;z+=4.05)k.use('paintwall','#d4d0c5',()=>k.prism(R,z,min(z1,z+4.05),{top:z+4.1>z1}))
  k.use('paintwall','#c2beb2',()=>k.sweep([[-.02,0],[.08,0],[.08,.28],[-.2,.28],[-.2,-.1]],[...R,R[0]],z1,{ends:false}))
  for(let i=0;i<n;i++)k.side(...R[i],...R[(i+1)%n],0,L=>{if(L<3.4)return;k.fine(()=>k.use('flat','#8f8b80',()=>{for(let z=10.3;z<z1;z+=3.36)k.box(0,-.012,z-.012,L,.01,z+.012,'kb')}));for(let z=8.6;z<z1-2;z+=3.36)k.piece({},()=>{k.use('paintwall','#c2beb2',()=>{k.box(L/2-.72,-.09,z-.1,L/2+.72,.01,z,'k');k.box(L/2-.72,-.09,z+1.25,L/2+.72,.01,z+1.35,'k')});k.window(L/2-.62,z,1.24,1.25,{y:-.035,deep:.05,cols:2,rows:1,transom:.7,mat:'alu',colour:'#9b9e9c',type:'ward',tint:'#a9bcba',sill:0})})
   k.fine(()=>k.use('plastic','#8d8a80',()=>k.tube([[.4,-.1,z0],[.4,-.1,z1]],.055,7)))})},(x,y,z)=>(z-6)/26)
}

// ==== the part itself
// Highest the natural ground may stand here: clear of the car park, the planters and the floors over them. The margins allow
// for a ground mesh with two-metre cells.
export function bed(x,y,p){
 if(p<3.66)return undefined;const [u,v]=toF(x,y),[a,b,c,d]=CAVE;if(u>a-2.4&&u<c+2.4&&v>b-2.4&&v<d+2.4)return 3.2;if(inRing(SIDEWALK,u,v))return 3.8;if(inRing(BASE,u,v))return 6.4
 if(inRing(YARD2,u,v))return 21
 return u>-3.8&&u<9&&v>-8&&v<9?3.9:v>16&&v<22.6&&u>-9&&u<9?3.4:undefined
}
// The outlines of those hollows, so that the ground can be cut along them.
const box=(u0,v0,u1,v1)=>[[u0,v0],[u1,v0],[u1,v1],[u0,v1]]
export const HOLLOW=[box(CAVE[0]-2.4,CAVE[1]-2.4,CAVE[2]+2.4,CAVE[3]+2.4),SIDEWALK,BASE,YARD2,box(-3.8,-8,9,9),box(-9,16,9,22.6)].map(r=>r.map(q=>toS(...q)))
export function build(ctx){
 const {engine,Kit,site,signs,detail=1,plant=()=>{},person=()=>{},car=()=>{}}=ctx;SIGN=signage(signs)
 // The years behind a name: when that part was finished and when it was painted again.
 // A face drawn on its own is a piece too, otherwise it would stand there from the first moment of its stage.
 class Own extends Kit{face(...a){return this.cur?super.face(...a):this.one(()=>super.face(...a))}}
 const kit=(name,seed,style,...painted)=>new Own({name:'podium '+name,seed,detail,style,painted}),clear=new Clear(),clear91=new Clear(),clear08=new Clear()
 const K={frame:kit('frame',21,'grow',1990,2007),tile:kit('forecourt',22,'grow',1991,2007),corner:kit('corner',29,'grow',1991,2007,2016),signs:kit('corner signs',30,'pop',2007),lane:kit('lane wall',31,'grow',1969,1991,2007),lens:kit('downlights',32,'pop',2007),white:kit('1991',23,'grow',1991),old:kit('canopy of 1991',33,'grow',1991,2000),late:kit('entrance of 2008',34,'pop',2008),metal:kit('metal',24,'pop',2007),glass:kit('glass',25,'pop',2007),hall:kit('hall',26,'pop',2008),frame2:kit('phase two frame',27,'grow',1999),skin2:kit('phase two',28,'pop',2000,2012)}
 structure(K.frame);forecourt(K.tile);corner(K.corner);cornerSigns(K.signs);boards(K.signs);laneWall(K.lane);inF(K.tile,()=>carPark(K.tile));wing(K.tile);stairHouse(K.tile,site);white93(K.white);canopy91(K.old,clear91);metal08(K.metal,K.lens);late08(K.late,K.lens,clear08);foot(K.metal,K.glass);glass08(K.glass,clear);hall08(K.hall);frame2(K.frame2);skin2(K.skin2);hut(K.skin2,site)
 const B={};for(const n in K)B[n]=K[n].build(engine,{probe:!['hall','signs','lens'].includes(n)});const panes=clear.build(engine),panes91=clear91.build(engine),panes08=clear08.build(engine),room={value:.85}
 if(engine.material)coated(engine,B.glass) // the storey under the tower and the link have the tower's solar glass
 if(engine.material){const m=engine.material({name:'lit room',assembled:true,uniforms:{...B.hall.uniforms,uRoom:room},surface:ROOM});B.hall.group.traverse(o=>{if(o.material?.name==='solid')o.material=m.main})}
 greenery(plant);crowd(person,car)
 const lights=[],dated=(n,from,to)=>{for(const l of B[n].lights)lights.push({...l,from,to})};dated('tile',3.96,9);dated('metal',6.9,9);dated('glass',6.94,9);dated('late',7.07,9);dated('hall',7.06,9);dated('skin2',4.97,9);dated('signs',6.96,9)
 for(const [u,v,to] of [[2,12,6.42],[2,2,6.42],[14,-3,6.42],[20,-3,6.42],[30,-11.5,7.03],[38,-12.5,7.03],[42,-15.5,7.03]])lights.push({at:[...toS(u,v),11.4],colour:[1,.84,.6],power:.2,radius:10,from:3.95,to}) // soffit lamps of the first entrance
 for(const p of [[-14,-8],[-7,-6],[-1,-5],[8.3,-14.5],[-23,-12]])lights.push({at:[...p,11.2],colour:[1,.78,.46],power:.42,radius:11,from:3.95,to:7.03}) // and of its hall
 const at=(u,v,z)=>[...toS(u,v),z],{span}=site
 return {name:'podium',lights,tris:Object.values(B).reduce((n,b)=>n+b.tris,panes.tris+panes91.tris+panes08.tris),parts:Object.fromEntries(Object.entries(B).map(([n,b])=>[n,b.tris])),
  anchors:{entrance:at(32.3,-11.4,Z.hall),lobbyDesk:at(34.8,-4.7,Z.hall+1),dropOff:at(3.6,13.4,Z.road),roof:at(33,42,52.8),yard:at(44,32,21.5),crest:at(16.95,-5.7,15.8),stair:at(-2,17.6,Z.road)},
  // Floors of this part that differ from the ground of the site.
  level(x,y,p){if(p<3.9)return undefined;const [u,v]=toF(x,y);if(inRing(HALL,u,v)||inRing(FOOTWAY,u,v))return Z.hall;if(inRing(ARCADE,u,v))return Z.deck;if(inRing(PAVED,u,v)||inRing(DROP,u,v))return Z.pave;if(p>4.76&&u>10&&v>17&&(inRing(YARD2,u,v)||inRing(ROAD2,u,v)))return lane2(u,v);return inRing(SIDEWALK,u,v)?4.15:undefined},
  bed,
  update(s){const p=s.p,o=LIFT,w=min(span(p,WHEN.white),1-span(p,WHEN.strip)),e=min(span(p,WHEN.white),1-span(p,WHEN.canopy)),n=span(p,WHEN.late),g=span(p,WHEN.glass)
   B.frame.set(span(p,WHEN.frame),o);B.tile.set(span(p,WHEN.tile),o);B.corner.set(span(p,WHEN.tile),o);B.signs.set(span(p,WHEN.signs),o);B.lane.set(span(p,WHEN.lane),o);room.value=mix(.85,.05,s.night||0)
   B.white.set(w,o);B.metal.set(span(p,WHEN.metal),o);B.lens.set((s.night||0)>.04?span(p,LENS):0,o);B.old.set(e,o);B.late.set(n,o);B.glass.set(g,o);B.hall.set(span(p,WHEN.hall),o);B.frame2.set(span(p,WHEN.frame2),SLOW);B.skin2.set(span(p,WHEN.skin2),o);panes.set(sat((g-.8)*5));panes91.set(sat((e-.8)*5));panes08.set(sat((n-.8)*5))}}
}
const LENS=[6.5,7.08],LIFT={spread:.14,lift:3},SLOW={spread:.07,lift:3}
// Plants asked of the vegetation part, on the soil levels built above.
function greenery(plant){
 // what grows on the canopies and hangs from them is the green one sees from the racecourse, so it is drawn from there too
 const P=(kind,[u,v],z,s,from,to,rot=0)=>plant(kind,...toS(u,v),z,{s,rot,from,to,far:z>13.5||kind==='creeper'?900:undefined}),S0=3.93
 // planters at the drive corner
 const n1=toF(-45.1,-28),n2=toF(-43.75,-28.6);for(const [a,r,s] of [[20,.75,1.15],[75,.8,1.3],[140,.7,1.05],[190,.6,1.2]])P('fanpalm',[n1[0]+r*cos(a*PI/180),n1[1]+r*sin(a*PI/180)],4.6,s*.36,S0,9,a*3)
 for(let i=0;i<6;i++)P('shrub',lotLine(1.6+i*.95,.95+.25*(i%2)),5.2,.85+.12*(i%3),S0,9,i*70);for(const [d,s] of [[.4,.9],[1,1.05]])P('shrub',[n2[0]+d,n2[1]+.3],5.2,s,S0,9,d*200)
 const h=trail(shift(NOSE3,-.5).slice(1));for(let d=.2;d<h.L;d+=.8)P('hedge',h.at(d),6.72,.75,S0,9,h.at(d)[2]+DEG);for(let i=0;i<4;i++)P('hedge',lotLine(5.9+i*.85,.92),6.72,.75,S0,9,-23)
 for(let i=0;i<9;i++)P('flowerbed',lotLine(8+i*.88,.36),6.45,.8,S0,9,-23);for(let i=0;i<8;i++)P('hedge',lotLine(8.95+i*.86,.84),6.3,.92,S0,9,-23) // the hedge behind the flowers hides the wall of the car ramp
 for(let i=0;i<12;i++){P('hedge',[10.4+i*1.15,-5.08],17.95,.7,6.95,9,DEG);P('shrub',[10.6+i*1.18,-5.05+.2*(i%2)],16.5,[1,.8,1.15,.9][i%4],S0,6.42,i*61)}
 const l=trail(shift(LINK,-.75)),m=trail(shift(LINKBED,-.95));for(let d=.5,i=0;d<m.L-.5;d+=1.05,i++)P(i%4===2?'shrub':'hedge',m.at(d),17.85,[.6,.52,.8,.66][i%4],6.95,9,m.at(d)[2]+DEG);for(let d=.5,i=0;d<l.L-.6;d+=.95,i++)P('shrub',l.at(d),17.72,[.8,.62,.95,.7][i%4],S0,6.42,i*83)
 // evergreen climbers on the terrace: a thick hedge of them behind the rail, and strands that hang down over the tiles
 const t=trail(shift(TERR91,-.55)),w=trail(shift(TERR91,.02));for(let d=.5,i=0;d<t.L-.4;d+=.8,i++)P('shrub',t.at(d),14.0,[.95,.75,1.1,.85][i%4],S0,7,i*77)
 for(let d=.6,i=0;d<w.L-.2;d+=.33,i++){const n=.5+.5*Math.sin(d*1.9+.7)*Math.cos(d*.71+1.3),h=(d>4&&d<10?1.4:d>w.L-5?1.15:.62)*n*(i%3?.75:1.15);if(n<.3)continue;for(let z=0,j=0;z<h;z+=.27,j++)P('creeper',w.at(max(.1,d+.13*Math.sin(i*2.3+j*1.9))),13.86-z,.27-.02*j+.03*(i%3),S0,7,w.at(d)[2]+DEG)}
 // The same climbers hang from the planter above the crest and from the roof of the link, in the photograph of 1993 as thick as a hedge; they leave the crest free.
 for(const [line,top,seed] of [[DRUMLINE,17.0,2.1],[LINK,17.98,.4]]){const g=trail(shift(line,.02));for(let d=.35,i=0;d<g.L-.25;d+=.33,i++){
  const q=g.at(d),n=.55+.45*Math.sin(d*1.35+seed)*Math.cos(d*.62+seed*2),h=(line===DRUMLINE&&q[0]>14.9&&q[0]<18.4?.35:1.45)*n*(i%3?.75:1.15);if(n<.22)continue
  for(let z=0,j=0;z<h;z+=.27,j++)P('creeper',g.at(max(.1,d+.13*Math.sin(i*2.1+j*1.7))),top-z,.3-.02*j+.03*(i%3),S0,6.42,q[2]+DEG)}}
 for(const [x,y,s] of [[10.4,-23.4,.5],[12.4,-27.2,.55],[12.9,-31.2,.45]])plant('tree',x,y,14.24,{s,rot:x*40,from:3.95,to:7.04,far:900});for(const [x,y] of [[9.3,-20.5],[13.9,-25.4],[14.2,-33.4]])plant('shrub',x,y,14.24,{s:.9,rot:y*31,from:3.95,to:7.04,far:900})
 for(const [x,y,s] of [[4.45,-21.2,1],[4.75,-19.7,1.15],[4.7,-18.5,.8],[3.8,-22.1,.7]])P('shrub',toF(x,y),13.8,s,7.07,9,x*90);P('tree',[-11.15,23.75],9.12,.44,3.32,9,40);for(const q of [[10.2,.6],[16.9,.7],[19.3,.6],[23.9,.4],[25.6,-1.2],[29.2,-8.3],[36,-8.2],[33.8,2],[10,8.7]])P('potted',q,Z.hall,1,7.07,9,q[0]*40);for(const q of [[23.6,-1.1],[10.4,-1.1],[27.7,-9.5],[37,-9.7],[42.6,-8.6],[45.2,-11]])P('potted',q,q[0]>25?Z.hall:Z.deck,1.1,q[0]>25?7.07:3.96,9,30);for(const q of [[-12.6,-13.2],[-8,-11.6],[-2.3,-10],[6.3,-13],[9,-18]])P('potted',toF(...q),Z.hall,1.1,3.96,7.02,q[0]*30)
 for(const [u,v,q] of [[37.6,19.6,.6],[36.6,20.6,.5],[37.9,21.2,.55],[35.6,21.5,.45]])P('shrub',[u,v],26.5,q,4.98,9,u*70) // what has seeded itself on the block beside the canopy
 for(const v of [40.6,46])P('potted',[19.3,v],lane2(19,v),1,4.99,9,v*30)
}
// People and cars where the photographs and the use of the rooms put them.
function crowd(person,car){
 const N=(kind,u,v,z,a,from=7.07,to=9)=>person(kind,...toS(u,v),z,{face:a+DEG,from,to}),on=(x,y)=>{const {a,b}=DESK,l=hypot(b[0]-a[0],b[1]-a[1]),d=[(b[0]-a[0])/l,(b[1]-a[1])/l];return [a[0]+d[0]*x-d[1]*y,a[1]+d[1]*x+d[0]*y]}
 for(const x of [3.4,6.5])N('nurse2000',...on(x,-2),Z.hall,220);N('visitor2000',...on(5.2,-4.6),Z.hall,40);N('visitor2000',...on(4.4,-4.7),Z.hall,30);N('doctor2000',23.4,6.6,Z.hall,200);N('nurse2000',22.6,7.1,Z.hall,20);N('visitor2000',29.3,7.8,Z.hall,90);N('patient',13.8,3.4,Z.hall,250);N('visitor2000',12.4,4.4,Z.hall,270);N('porter',30.4,-10.3,Z.hall,150);N('visitor2000',28.6,-10.7,Z.hall,230);N('visitor2000',19.8,3.9,Z.hall,80)
 for(const [k,u,v,a] of [['visitor2000',34.6,-10.2,60],['patient',43.3,-10.4,-60],['visitor2000',20.6,-3.2,10],['nurse2000',14.4,-2.4,180]])N(k,u,v,u>25?Z.hall:Z.deck,a);for(const [k,u,v,a] of [['visitor2000',28.6,-10.7,40],['nurse2000',20.6,-3.2,10],['porter',34.4,-10.4,220]])N(k,u,v,u>25?Z.hall:Z.deck,a,3.97,u>25?7.02:6.42)
 for(const [k,u,v,a] of [['nurse2000',18.3,42.4,200],['visitor2000',18.2,44.4,160],['patient',17.6,44.7,150],['porter',42.6,30.2,120],['doctor2000',34.6,24.6,20]])N(k,u,v,lane2(u,v),a,4.99)
 // other cars at every stop of the timeline, and another bay left free
 for(const [from,to,...kinds] of [[4.99,5.5,'sedan90','mpv','sedan90',0,'sedan90','van','sedan90','mpv'],[5.55,6.6,'sedan90',0,'sedan90','taxi','mpv','sedan90','van','sedan90'],[6.65,7.5,'mpv','sedan90','van','sedan90','sedan10',0,'sedan90','mpv'],[7.55,9,'suv','mpv',0,'ev','sedan10','suv','van','ev']])BAYS.forEach(([u,v],i)=>{if(kinds[i])car(kinds[i],...toS(u,v),lane2(u,v),{face:i%3===1?-90:90,from,to})})
 for(const [from,to,...kinds] of [[3.97,4.6,'sedan90','taxi','van'],[4.65,5.5,'taxi',0,'mpv'],[5.55,6.6,'sedan90','taxi',0],[6.65,7.5,0,'mpv','taxi'],[7.55,9,'mpv','taxi','ev']])kinds.forEach((kind,i)=>{if(kind)car(kind,...toS([11.45,15.5,20.65][i],8.92),Z.road,{face:-90+DEG,from,to})})
}
