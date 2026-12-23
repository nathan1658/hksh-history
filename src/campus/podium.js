// The foot of the Li Shu Pui Block: drop-off, entrance halls, forecourt walls, terrace and glass link (1991, renewed 2008),
// and Phase Two on the slope behind (1998-2000).
//
// Almost everything here is written in the tower's own frame: u runs along the main face from the corner column, v runs
// into the building, z is the site level. Levels and joints were read from street-level photographs of 2009-2026 with
// solved cameras; the state of 1991-2007 comes from the 1993 aerial photograph.
import {T,PI,sin,cos,min,max,hypot,mix,sat,rng} from '../engine/util.js'
import {fxMaterial} from '../engine/fx.js'
import {tone} from '../engine/kit.js'
import {coated} from './tower3.js'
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
const LANE=curve([[-8.8,-33.9],[-7.4,-27.5],[-5.1,-21.8],[-2,-18.6],[1.3,-17.6],[4.7,-18.2],[7.1,-20.6],[8.4,-24.4],[8.5,-28.3],[7,-31.4]],4) // its centre line, site metres
const PORCH=[[-1.17,-8.46],[5.2,-9.4],[7.6,-14.2],[10.3,-19.8],[10.32,-25.38]] // walls that close the covered lane, site metres
// Outer kerb of the lane as far as the terrace covers it; it swings out round the first column.
const KERB=site2f([1.5,1.55,1.9,2.5,2.95,...Array(15).fill(3.15)].map((d,i)=>shift(LANE,-d)[i+6]))
const POSTS=[[-9.26,-22.9],[-2.47,-23.5],[3.2,-22.1],[-12.9,-20.1]] // slim columns of the terrace; the first two were read from the 1993 photograph
const WING=[[5.7,-21.95],[8.3,-21.9],[11.7,-27.8],[11.5,-32.5],[13.2,-34.8],[15.4,-34.86],[15.4,-25.6],[8.33,-11.45],[4.95,-9.25]] // site metres
const HALL=[[9.05,-.3],...FRONT,[34.6,1.2],[34.6,9.4],[9.05,9.4]]
const CAVE=[8.95,-2.5,30,11.6] // car park under the hall: u and v from, to
// Foot of the tower where it meets the hillside, just inside the line of its upper walls.
const REAR=[[46.9,-8.1],[52.08,-2.5],[52.24,-1.1],[51.6,.15],[48.95,2.75],[49.76,3.95],[49.7,5.25],[49.05,6.1],[34.2,21.05],[33.1,21.4],[14.4,21.43],[13.3,21.25],[12.6,20.9],[12.15,19.9],[12,18.95],[8.45,18.95]]
const COL={A:[0,18.2],B:[0,9.1],C:[0,0],D:[8.95,0]}
const Z={road:3.9,pave:7.14,deck:7.16,hall:7.2,ceil:12.3,left:12.72,right:15.97,box:12.45,terrace:13.95,link:17.45}
// Pairs of the page's time axis: first works, the 1991 finish, its removal, and the renewal that opened with the new tower.
const WHEN={frame:[3.66,3.9],tile:[3.8,3.98],white:[3.78,3.965],strip:[6.42,6.6],metal:[6.5,6.93],glass:[6.6,6.965],hall:[6.68,6.99],signs:[6.93,6.99],lane:[3.27,3.31],frame2:[4.72,4.94],skin2:[4.79,5]}

// ---- finishes
const TILE='#dedacf',GREY='#a3a6a8',SOFFIT='#b1b3b5',DARK='#202325',TRIM='#c6c9ca',STEEL='#c3c7c9'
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
 for(let j=0;j<H.length-1;j++)for(let i=0;i<X.length-1;i++){const a=X[i],b=X[i+1],c=H[j],d=H[j+1],back=()=>k.use('flat',DARK,()=>k.face([[a,t,c],[b,t,c],[b,t,d],[a,t,d]])) // the dark of the joints comes with each sheet, or the wall would stand black for months
  if(hole?.((a+b)/2,(c+d)/2)){back();continue}
  const tone=tones[Math.floor(k.rand()*tones.length)];k.piece({},()=>{back();k.use(mat,tone,()=>k.box(a+g/2,0,c+g/2,b-g/2,t,d-g/2,'kb'))})}
}
// Round column cased in rolled metal: rings with open joints, two upright seams each, a shadow gap top and bottom.
function casing(k,[u,v],z0,z1,joints,r=.865,seam=237){
 const H=[z0+.07,...joints.filter(z=>z>z0+.2&&z<z1-.2),z1-.06],n=max(8,Math.round(16*k.detail)),d=.4
 for(let i=0;i<H.length-1;i++)k.piece({},()=>{k.use('flat','#17191a',()=>k.cylinder(u,v,i?H[i]:z0,i<H.length-2?H[i+1]:z1,r-.028,r-.028,24,{caps:false}));k.use('brushed',STEEL,()=>{for(const a of [seam,seam+180])k.cylinder(u,v,H[i]+.007,H[i+1]-.007,r,r,n,{caps:false,arc:[a+d,a+180-d]})})})
}
// Recessed downlight in a ceiling at z: metal ring, dark throat and a lens that shines after dark.
function spot(k,art,u,v,z,{r=.09,lens=.05,power=0,radius=8,colour=[1,.86,.66],tint='#fff0d2',by}={}){
 k.fine(()=>k.piece({},()=>{k.use('alu','#b9bbbb',()=>k.lathe([[r*.7,-.018],[r,-.018],[r+.004,0]],u,v,z,10));const q=(k,s,e,h,c,g)=>k.face([[u-s,v+s,h],[u+s,v+s,h],[u+s,v-s,h],[u-s,v-s,h]],{batch:k.signB,uv:[[e.u0,e.v1],[e.u1,e.v1],[e.u1,e.v0],[e.u0,e.v0]],tint:c,mat:g});q(k,r*.74,art,z-.01,'#1b1d1f',0);if(by)inF(by,()=>by.piece({birth:.75},()=>q(by,lens,art,z-.022,tint,255)));else q(k,lens,art,z-.022,tint,255)}))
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
const FOOTWAY=[...FRONT.slice(1).reverse(),[24.3,-5.2],...shift(TERRACE,.1).slice(0,17),...KERB,...site2f(PORCH.slice(0,4)).reverse()]
// Paved way for cars under the terrace, flush with the deck in front.
const DROP=[...shift(TERRACE,.14).slice(15),...site2f([[8.2,-21.68],[10.32,-25.45],PORCH[3]]),...KERB.slice(0,-1).reverse()]
const TERRSLAB=[...shift(TERRACE,-.16),...site2f([[8.2,-21.75],[10.3,-25.2],[10.4,-19.8],[7.7,-14.1],[5.3,-9.5]]),[43.75,-9],[40.96,-6.25],[36.1,-10.6],[34.2,-11.1],[32.8,-10.45],[25.05,-3.66],[24.35,-3.66]]
const BASE=[...shift(TERRACE,.1),...site2f([[8.3,-21.7],[11.7,-27.8],[11.5,-32.5],[13.2,-34.8],[15.4,-34.8],[15.4,-25.6],[8.33,-11.45]]),...REAR.slice(0,-1),[8.9,18.9],[8.9,-7.9],[24.3,-7.9]] // all of the ground floor
const LINKROOF=[...shift(LINK,-.12),[45.6,-10.6],[44.9,-9.35],[43.75,-9],[40.96,-6.25],[36.1,-10.6],[34.2,-11.1],[32.8,-10.45],[25.05,-3.66],[24.35,-3.66]]
function structure(k){
 inF(k,()=>{
  const [a,b,c,d]=CAVE;k.mat('concrete','#8f8a7f')
  stage(k,0,.14,()=>{k.prism([[a-.3,b-.3],[c+.3,b-.3],[c+.3,d+.3],[a-.3,d+.3]],3.3,Z.road,{top:'asphalt'});k.use('asphalt','#4b4a47',()=>k.face([[a-.18,1.05,3.927],[14.5,1.05,Z.road+.004],[14.5,8.2,Z.road+.004],[a-.18,8.2,3.927]]))},()=>0)
  stage(k,.06,.24,()=>{ // walls that hold back the ground
   k.box(a-.05,b-.3,3.4,c+.3,b,6.62,'bt');k.box(c,b,3.4,c+.3,d,6.62,'bt');k.box(a-.05,d,3.4,c+.3,d+.3,6.62,'bt');k.box(a-.3,b-.3,3.4,a-.05,1.05,6.62,'bt');k.box(a-.3,8.26,3.4,a-.05,18.9,12.5,'bt')})
  // The big columns belong to the tower's frame and are built with it.
  stage(k,.2,.36,()=>{k.prism(DECKS,6.62,7.04,{top:true,bottom:true});for(const v of [0,4.55,9.1])k.box(a,v-.25,6.2,c,v+.25,6.62,'t')},()=>.4)
  stage(k,.46,.62,()=>{k.prism(LEFTSLAB,12.79,13.05,{bottom:true});k.prism(GALLERY,12.52,12.95,{bottom:true})
   k.box(8.95,9.47,7,34.7,9.67,12.52,'bt');k.side(...FRONT[4],34.6,1.2,7,L=>k.box(0,-.28,0,L,-.07,5.5,'bt'));k.side(...site2f([[5.25,-9.2]])[0],...site2f([[-1.2,-8.25]])[0],7,L=>k.box(0,-.2,0,L,0,5.95,'bt'))},(x,y,z)=>sat((x+45)/60))
  // Terrace slab with its two front columns, then the link's posts and roof.
  stage(k,.44,.58,()=>{for(const p of POSTS)k.cylinder(...toF(...p),7.1,13.12,.34,.34,14,{caps:false})})
  stage(k,.56,.72,()=>k.prism(TERRSLAB,13.12,13.46,{bottom:true}),()=>.5)
  const t=trail(shift(LINK,-.5));stage(k,.7,.82,()=>{for(let i=1;i<8;i++){const p=t.at(t.L*i/8.4);k.cylinder(p[0],p[1],13.4,17.4,.13,.13,10,{caps:false})}})
  stage(k,.78,.92,()=>k.prism(LINKROOF,17.36,17.62,{bottom:true}),()=>.6)
  rear(k)
 })
 // The low wing against the curved end of the Central Block.
 stage(k,.4,.66,()=>{k.prism(ROOMS,10.1,10.36,{bottom:true});k.prism(shift2(WING,-.12),13.9,14.16,{bottom:true});for(const p of [[10.6,-25.7],[11.5,-28],[11.9,-32.6],[14.6,-34],[10.6,-19.6],[14.8,-27.2],[8,-14]])k.box(p[0]-.2,p[1]-.2,7.05,p[0]+.2,p[1]+.2,14)},(x,y,z)=>(z-7)/8)
}
const shift2=(r,d)=>{const n=r.length;return shift([r[n-1],...r,r[0]],d).slice(1,-1)}
const ROOMS=[[10.45,-25.35],[11.6,-27.9],[11.4,-32.5],[13.1,-34.7],[15.3,-34.7],[15.3,-25.6],[8.4,-11.6],[5.35,-9.5],[7.75,-14.25],[10.45,-19.85]] // ground floor of the wing, kept clear of the lane
// The back of the base, seen only from the hillside and from above: a plain painted wall with plant louvres and services.
function rear(k){
 const n=REAR.length,wallAt=(i,j,fn)=>k.side(...REAR[i],...REAR[j],0,fn)
 stage(k,.3,.86,()=>{
  k.mat('paintwall','#b7b3a8')
  for(let i=0;i<n-1;i++){const long=i===7||i===9;wallAt(i,i+1,L=>{
   const holes=[];if(long){const c=Math.floor(L/4.6);for(let q=0;q<c;q++){const x=(L-c*4.6)/2+q*4.6+.8;holes.push({x,z:12.9,w:3,h:1.7,depth:.22});if(q%2||i===9)holes.push({x,z:q%2?9.2:8.7,w:q%2?3:1.7,h:q%2?1.9:2.5,depth:.22})}}
   k.piece({},()=>k.wall(0,5,L,16.02,holes,{depth:.22}));k.use('flat',DARK,()=>{for(const h of holes)k.face([[h.x,.215,h.z],[h.x+h.w,.215,h.z],[h.x+h.w,.215,h.z+h.h],[h.x,.215,h.z+h.h]])})
   k.fine(()=>{for(const z of [7.75,10.5,13.25])k.use('flat','#7c786f',()=>k.box(0,-.012,z-.012,L,0,z+.012,'kb'))})
   for(const h of holes){if(h.w<2)k.use('paint','#59696a',()=>{k.box(h.x,.12,h.z,h.x+h.w,.17,h.z+h.h,'kb');k.fine(()=>{k.box(h.x+h.w/2-.012,.105,h.z,h.x+h.w/2+.012,.12,h.z+h.h,'kb');k.louvre(h.x+.2,h.z+.3,.5,.5,{y:.09,deep:.03,stile:.03});k.louvre(h.x+1,h.z+.3,.5,.5,{y:.09,deep:.03,stile:.03})});k.box(h.x-.15,-.7,h.z+h.h+.12,h.x+h.w+.15,.02,h.z+h.h+.22,'')})
    else k.use('alu','#8a8f90',()=>k.louvre(h.x,h.z,h.w,h.h,{y:.07,deep:.12,pitch:.13,stile:.07}))}
   if(long)k.fine(()=>{ // downpipes, a cable tray and condensers on brackets
    k.use('plastic','#8d8a80',()=>{for(const x of [.35,L*.52]){k.tube([[x,-.11,6],[x,-.11,16]],.055,7);for(let z=7;z<16;z+=2.2)k.box(x-.08,-.12,z,x+.08,0,z+.05,'k')}})
    k.use('steel','#8e9290',()=>{k.box(.6,-.34,12.35,L-.4,-.08,12.41,'k');for(let x=.8;x<L-.5;x+=1.8)k.box(x,-.34,12.27,x+.04,0,12.35,'k')})
    k.use('rubber','#2d2f30',()=>{for(let i=0;i<4;i++)k.tube([[.6,-.3+i*.055,12.44],[L*.5,-.3+i*.055,12.44+.01*(i%2)],[L-.4,-.3+i*.055,12.44]],.02,5)})})
   if(i===7)for(const x of [6.2,7.5,12.3])condenser(k,x,11,.05)
  })}
 })
}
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
 const r=k.rand,n=Math.round((z1-z0)/.37),h=(z1-z0)/n,T=['#a29d93','#99948a','#a9a49a','#918c82','#9f998c'];k.one(()=>{k.use('concrete','#6f6a62',()=>k.box(0,-.012,z0,L,.2,z1,'kb'));
  for(let j=0;j<n;j++)for(let x=-r()*.4;x<L;){const w=.42+r()*.34,a=max(0,x),b=min(L,x+w);if(b-a>.05)k.use('granite',T[Math.floor(r()*5)],()=>k.box(a+.006,-.032-r()*.012,z0+j*h+.006,b-.006,-.012,z0+(j+1)*h-.006,'kb'));x+=w}})
}
// The planters, the trough wall and the paving at the drive corner.
function corner(k){
 inF(k,()=>{
  stage(k,0,.3,()=>{ // lowest tier with its sloping ledge, then the granite foot along the street
   tileWall(k,[...NOSE1,lotLine(7.42)],3.2,4.78,{t:.2,back:4.4});tiled(k,()=>k.sweep([[-.19,0],[-.44,.085]],[lotLine(-.1),lotLine(7.42)],4.772,{ends:false}))
   k.side(...lotLine(7.42),...lotLine(15.69),0,L=>blocks(k,L,2.9,4.74))
  })
  stage(k,.2,.5,()=>{tileWall(k,[...NOSE2,lotLine(8.9,.4)],4.3,5.37,{t:.2,back:4.9});tileWall(k,[lotLine(7.42),lotLine(15.69)],4.74,6.42,{t:.24,back:5.6})})
  stage(k,.34,.62,()=>{tileWall(k,[...NOSE3,lotLine(8.72,.4)],3.4,6.95,{t:.22,back:6.4});tileWall(k,[lotLine(8.72,1.16),lotLine(15.69,1.16)],5.6,7.3,{t:.2,back:7})
   k.side(...lotLine(8.72,.4),...lotLine(8.72,1.36),0,L=>tiled(k,()=>k.box(0,-.2,5.4,L,0,6.95)))})
  k.fine(()=>k.use('flat','#b9b5a9',()=>{const [a,b]=lotLine(7.42);k.box(a-.01,b-.012,4.8,a+.01,b+.012,6.42,'b')})) // movement joint
  // Soil, then paving on the upper level.
  stage(k,.55,.7,()=>k.use('ground','#4b3d2e',()=>{k.prism([...shift(NOSE1,-.15),lotLine(7.2,.3),[8.6,.9]],4.2,4.6);k.prism([...shift(NOSE2,-.15),lotLine(8.8,.5),[7,.9]],4.5,5.2);k.prism([...shift(NOSE3,-.18),lotLine(8.6,.55),lotLine(8.6,1.35),[2,-1]],6,6.72)
   k.prism([lotLine(7.5,.2),lotLine(15.66,.2),lotLine(15.66,1),lotLine(7.5,1)],5.5,6.28)}))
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
   k.side(8.95,.9,4.75,.9,0,L=>{tiled(k,()=>k.wall(0,3.9,L,7.3,[],{reveal:false}));tiled(k,()=>k.box(0,-.012,7.3,L,.2,7.34,''));k.use('steel','#a7abab',()=>k.rail(.7,L,7.34,{y:.1,h:.86,pitch:.13,t:.04}))})
   // footway along the side stair, up to the first column
   k.use('paver','#96938c',()=>k.prism(SIDEWALK,3.7,4.15));k.use('granite','#a29b8c',()=>k.sweep([[.01,-.3],[.01,.012],[-.15,.012],[-.15,-.02]],SIDEWALK.slice(0,9),4.15))
  })
  porch(k);stair(k)
 })
}
// The covered lane: tiled walls at the back and beside the wing, benches, bollards along the kerb.
function porch(k){
 const Q=site2f(PORCH);stage(k,.3,.72,()=>{
  for(let i=0;i<Q.length-1;i++)k.side(...Q[i],...Q[i+1],0,L=>{
   const o=i===0?[{x:1,z:7.212,w:1.9,h:2.45,depth:.12},{x:4.3,z:7.212,w:1.05,h:2.3,depth:.12}]:i===2?[{x:.9,z:7.212,w:1.05,h:2.3,depth:.12},{x:3.1,z:7.6,w:2.2,h:2,depth:.14}]:i===1?[{x:1.6,z:7.6,w:2.2,h:2,depth:.14}]:[]
   k.use('stonepanel','#b3a994',()=>k.wall(0,7.1,L,9.95,o,{depth:.14,y:-.03}));tiled(k,()=>k.wall(0,9.95,L,13.1,[],{reveal:false}));k.use('granite','#8d8677',()=>{k.box(0,-.05,9.93,L,.02,9.99,'');k.box(0,-.045,7.1,L,0,7.32,'k')})
   for(const h of o){if(h.w>2)k.use('alu','#8a8f90',()=>k.louvre(h.x,h.z,h.w,h.h,{y:0,deep:.09,pitch:.12}));else{const n=h.w>1.5?2:1,w=h.w/n;for(let q=0;q<n;q++){k.use('paint','#66756f',()=>k.box(h.x+q*w+.012,.05,h.z,h.x+q*w+w-.012,.09,h.z+h.h-.015,'kb'));k.use('steel','#c0c2c0',()=>{const x=h.x+(n>1?(q?w+.12:w-.16):w-.18);k.box(x,.0,h.z+.95,x+.04,.05,h.z+1.25,'k')});k.use('steel','#a7aaa8',()=>k.box(h.x+q*w+.05,.042,h.z+.06,h.x+q*w+w-.05,.05,h.z+.3,'k'))}}}
  })
 },(x,y,z)=>(z-7)/7)
 stage(k,.84,.96,()=>{
  const t=trail(KERB);for(let i=0;i<9;i++){const p=t.at(1.2+i*1.75);k.frame(p[0],p[1],0,p[2],()=>k.piece({},()=>{k.use('steel','#c3c6c5',()=>{k.cylinder(0,-.5,Z.hall,Z.hall+.86,.055,.055,14);k.lathe([[.085,0],[.085,.02],[.055,.03]],0,-.5,Z.hall,14)});k.use('paint','#23282a',()=>k.cylinder(0,-.5,Z.hall+.68,Z.hall+.74,.062,.062,14))}))}
  k.side(...Q[0],...Q[1],0,()=>k.piece({},()=>{const x=3.05,w=1.1;k.use('steel','#a7aaa8',()=>{for(const q of [x+.08,x+w-.12])k.box(q,-.5,Z.hall,q+.04,-.12,Z.hall+.42,'')});k.use('timber','#8b6b4a',()=>{for(let i=0;i<4;i++)k.box(x,-.52+i*.105,Z.hall+.42,x+w,-.43+i*.105,Z.hall+.46,'')})}))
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
   for(let i=0;i<20;i++)k.box(-5.36+i*.1455,F+.16,3,-2.45,R-.16,4.15+(i+1)*.1675,'fkb');for(let i=0;i<6;i++)k.box(-1.38+i*.247,F+.16,7,.1,R-.16,7.5+(i+1)*.147,'fkb');for(let i=0;i<5;i++)k.box(3.92+i*.21,F+.16,8,5.2,R-.16,8.38+(i+1)*.16,'fkb')})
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
function white93(k){
 const band=(path,z0,z1,{t=.3,lip=.34}={})=>k.one(()=>{tiled(k,()=>k.sweep([[0,0],[0,z1-z0]],path,z0));k.use('paintwall','#cfcbbf',()=>k.sweep([[-t,lip],[-t,0],[0,0]],path,z0,{ends:false}))})
 inF(k,()=>{
  // Painted soffits first, then the bands that close their edges.
  stage(k,0,.3,()=>k.use('paintwall','#c8c4b8',()=>{
   panels(k,[...shift(LEFT,-.28).slice(0,-1),[8.42,5.62],[8.42,18.95]],12.72,2.74,3.27,{u0:-5.27,v0:5.8,gap:.012})
   panels(k,[...shift(RIGHT93,-.28),[9.45,5.3],[-1.88,5.3]],15.77,2.7,2.5,{u0:.2,v0:.25,gap:.012})
   panels(k,[...shift(DRUMLINE,-.28).slice(0,-1),[24.32,-.3],[9.78,-.3]],12.38,2.4,2.6,{u0:9.6,v0:-5.5,gap:.012})
   panels(k,COVER,12.36,2.4,2.4,{gap:.012,back:'#87837a'})}))
  stage(k,.12,.62,()=>{
   band(BAND93,12.6,13.8);band(BAND93,15.28,16.06)
   // The flank inside the deep recess is bronze-brown metal in the photograph of 1993.
   k.side(-1.3,5.36,9.5,5.36,0,L=>{cladding(k,L,12.6,16.06,Array.from({length:8},(_,i)=>1.2*(i+1)),[13.8,15.05],{tones:['#6d594e','#69554b','#715d52'],g:.02});k.use('paintwall','#5d4c43',()=>k.box(0,.0,12.56,L,.3,12.6,''))});k.side(-2.6,5.36,-1.3,5.36,0,L=>tiled(k,()=>k.wall(0,13.8,L,15.28,[],{reveal:false})))
   band(RIGHT93,15.72,16.06,{lip:.2})
   // Ribbon window of the left volume.
   const t=trail(LEFT.slice(0,-1)),n=Math.round(t.L/1.5);for(let i=0;i<n;i++){const a=t.at(t.L*i/n),b=t.at(t.L*(i+1)/n);k.side(a[0],a[1],b[0],b[1],0,L=>{k.glass(0,13.8,L,15.28,{y:.14,type:'ward',tint:'#b9c9c6'});k.use('alu','#9b9e9c',()=>{k.box(-.03,.05,13.8,.03,.16,15.28,'kt');k.fine(()=>{k.box(0,.07,13.8,L,.15,13.86,'k');k.box(0,.07,15.22,L,.15,15.28,'kt')})})})}
  })
  stage(k,.25,.7,()=>{ // the drum with its planter
   band(DRUMLINE,12.3,16.95,{t:.3,lip:.2});k.use('paintwall','#d6d2c6',()=>k.sweep([[0,0],[.05,.02],[.05,.1],[-.32,.1],[-.32,-.55]],DRUMLINE,16.95,{ends:false}))
   k.use('ground','#4b3d2e',()=>k.prism([...shift(DRUMLINE,-.3).slice(1),[9.8,-3.4]],16.2,16.5));tiled(k,()=>k.box(DRUM93.end-.3,-3.42,12.4,DRUM93.end,-.3,13.1,''))
  })
  // The ribbon window of the link runs on over the end of the drum.
  k.piece({birth:.7},()=>{k.glass(23.45,14.45,24.63,15.98,{y:-5.665,type:'clear',tint:'#8fa5a4'});k.use('alu','#4a4f4f',()=>{k.box(23.4,-5.69,14.4,24.64,-5.6,14.45,'k');k.box(23.4,-5.69,14.45,23.45,-5.6,15.98,'kbt')})})
  k.piece({birth:.86},()=>k.sign(SIGN.crest,15.38,13.46,2.54,2.92,{y:-5.66,depth:.05,edge:'#b7a679'}))
  // Two white canopies towards the Central Block; the upper one roofs the link.
  stage(k,.3,.74,()=>{band(TERRACE,12.28,14.15,{t:.3,lip:.5});k.use('paintwall','#d6d2c6',()=>k.sweep([[0,0],[.04,.02],[.04,.08],[-.34,.08],[-.34,-.65]],TERRACE,14.15,{ends:false}));k.use('ground','#4b3d2e',()=>k.sweep([[-.34,-.3],[-1.1,-.3]],TERRACE,14.15,{ends:false}))
   band(LINK,15.95,17.93,{t:.3,lip:.3});k.use('paintwall','#d6d2c6',()=>k.sweep([[0,0],[.04,.02],[.04,.08],[-.34,.08],[-.34,-.4]],LINK,17.93,{ends:false}))
   k.use('paintwall','#c8c4b8',()=>k.prism([...shift(LINK,-.28),[45.4,-10.8],[41,-6.5],[34,-11.3],[25.3,-4]],16,16.04,{top:false,bottom:true,sides:false}))
   const g=trail(shift(LINK,-.36));k.use('paver','#8d877b',()=>k.prism([...shift(TERRACE,-.3),...shift(LINK,-1.75).reverse()],13.46,13.5,{sides:false}))
   for(let i=0;i<13;i++){const a=g.at(g.L*i/13),b=g.at(g.L*(i+1)/13);k.side(a[0],a[1],b[0],b[1],0,L=>{k.glass(0,13.5,L,16.02,{y:.05,type:'clear',tint:'#8fa5a4'});k.use('alu','#4a4f4f',()=>k.box(-.025,.01,13.5,.025,.1,16.02,'kt'))})}})
  // Walls below: tile beside the drive, pale green glazing to the entrance halls, plastered columns.
  stage(k,.2,.7,()=>{
   k.side(8.45,18.9,8.45,8.2,0,L=>{tiled(k,()=>k.wall(0,3.6,L,12.72,[{x:.35,z:9.18,w:1,h:2.12,depth:.12},{x:4.9,z:3.95,w:1.9,h:2.3,depth:.12}],{depth:.12}));k.use('paint','#5d6c6a',()=>{k.box(.35,.1,9.18,1.35,.14,11.3,'kb');k.box(4.9,.1,3.9,6.8,.14,6.25,'kb')});k.use('steel','#a9aba8',()=>{k.box(1.2,.03,10.2,1.24,.1,10.35,'k');k.box(5.83,.086,3.9,5.87,.1,6.25,'kb')})})
   k.side(8.45,8.2,9.3,8.2,0,L=>tiled(k,()=>k.wall(0,6.62,L,12.72,[],{reveal:false})))
   k.side(9.3,8.2,9.3,-.3,0,L=>{const w=[];for(let i=0;i<4;i++)w.push({x:.45+i*2.05,z:8.2,w:1.7,h:2.6,depth:.14});tiled(k,()=>k.wall(0,6.62,L,12.72,w,{depth:.14}));for(const h of w)k.window(h.x,h.z,h.w,h.h,{y:.08,cols:2,rows:1,transom:.3,mat:'alu',colour:'#8b9091',type:'lobby',tint:'#bcd2cb',sill:0})})
  })
  const g={trans:[9.6],type:'lobby',tint:'#c1ddd4'}
  stage(k,.4,.86,()=>{for(const [a,b,n] of [[9.62,17.12,5],[18.68,24.9,4]])k.frame(a,-.3,0,0,()=>shopfront(k,b-a,Z.hall,12.4,n,g));for(let i=0;i<4;i++)k.side(...FRONT[i],...FRONT[i+1],0,L=>shopfront(k,L,Z.hall,12.38,Math.round(L/1.4),g))})
  // The last column stands behind the glass, where it is still cased today: the front beside the terrace is dark in 1993.
  for(const [c,a,b] of [[COL.A,3.6,12.7],[COL.B,3.6,12.7],[COL.C,3.6,15.75],[COL.D,3.6,15.75],[[17.9,0],7.12,12.4],[[26.85,0],7.12,12.4]])k.piece({birth:.5},()=>k.use('paintwall','#d5d1c5',()=>k.cylinder(...c,a,b,.775,.775,22,{caps:false})))
  for(const p of POSTS)k.piece({birth:.45},()=>k.use('paintwall','#dcd8cc',()=>k.cylinder(...toF(...p),7.12,12.38,.41,.41,18,{caps:false})))
 })
}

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
   panels(k,[...shift(BOXLINE,-.21).slice(0,-1),[24.09,-.34],[8.99,-.34],[8.99,5.36]],Z.box,1.28,1.41,{u0:9.29,v0:-5.41,gap:0,back}),
   panels(k,COVER,13.02,1.45,1.45,{tones:['#cbc8be'],gap:0,back:'#8a877d'})),(x,y)=>sat((x+48)/60))
  stage(k,.2,.6,()=>{edge(k,LEFT,12.65);edge(k,BOXLINE,12.4,.67);edge(k,RIGHT,15.9,0)})
  // Downlights on the measured grid.
  stage(k,.45,.7,()=>{
   for(let i=0;i<5;i++)for(let j=0;j<4;j++){const u=-3.9+2.74*i,v=7.43+3.27*j;if((i===0||i===4)&&j===3&&i)continue;spot(k,dot,u,v,Z.left,{by,power:(i+j)%2?0:.13,radius:9})}
   for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(i||j<2||1)spot(k,dot,1.53+2.7*i,4-2.48*j,Z.right,{by,power:i===1?.12:0,radius:9})
   for(let i=0;i<6;i++)for(let j=0;j<2;j++)spot(k,dot,10.57+2.56*i-(j?1.42:0),-1.86-2.75*j,Z.box,{by,r:j?.09:.2,lens:j?.05:.13,power:(i+j)%2?.12:0,radius:8})
   spot(k,dot,9.06,3.6,Z.box,{by});for(let i=0;i<6;i++)spot(k,dot,9.3+2.54*i,-1.86,Z.box,{by})
   const t=trail(shift(TERRACE,-1.5));for(let i=0;i<9;i++){const p=t.at(1.2+i*(t.L-2.4)/8);spot(k,dot,p[0],p[1],13.02,{by,power:i%2?.14:0,radius:8,tint:'#ffe2b0'})}
   const d=trail(shift(FRONT.slice(1),1.6));for(let i=0;i<8;i++){const p=d.at(1.2+i*2.2);spot(k,dot,p[0],p[1],13.02,{by,power:i%2?0:.14,radius:8,tint:'#ffe2b0'})}
   const l=trail(site2f(LANE.slice(9,28)));for(let i=0;i<9;i++){const p=l.at(1+i*2.35);if(inRing(COVER,p[0],p[1]))spot(k,dot,p[0],p[1],13.02,{by,r:.12,lens:.07,power:i%2?.14:0,radius:9,tint:'#ffe2b0'})}
  })
  // Gallery box: rounded corner, open joints, planted top.
  stage(k,.3,.72,()=>{
   k.side(7.95,5.36,7.95,-3.35,0,L=>cladding(k,L,13.07,15.94,[.86,2.49,3.94,5.45,6.96],[14.72],{tones:GREYS}))
   k.use('flat',DARK,()=>{k.cylinder(...BOX.c,13.07,BOX.top,BOX.r-.035,BOX.r-.035,14,{caps:false,arc:[180,270]});k.box(7.99,-3.42,15.9,8.1,-3.3,BOX.top,'')})
   const H=[13.07,14.72,16.45,BOX.top];for(let j=0;j<3;j++)for(let i=0;i<4;i++)k.use('panel',GREYS[(i+j)%3],()=>k.cylinder(...BOX.c,H[j]+.006,H[j+1]-.006,BOX.r,BOX.r,6,{caps:false,arc:[180+i*22.5+.16,202.5+i*22.5-.16]}))
   k.side(10.15,-5.62,BOX.end,-5.62,0,L=>cladding(k,L,13.07,BOX.top,Array.from({length:9},(_,i)=>.95+1.45*i),[14.72,16.45],{tones:GREYS}))
   k.side(BOX.end,-5.62,BOX.end,-3.36,0,L=>cladding(k,L,13.07,BOX.top,[1.1],[14.72,16.45],{tones:GREYS}))
   k.use('panel',TRIM,()=>k.sweep([[-.02,0],[.035,0],[.035,.07],[-.32,.07],[-.32,-.4]],[[7.95,-3.36],...BOXLINE.slice(1,-1),[BOX.end,-3.4]],BOX.top));k.use('ground','#4b3d2e',()=>k.prism([...shift(BOXLINE.slice(1,-1),-.3),[24,-3.4],[8.3,-3.4]],17.7,17.95))
  },(x,y,z)=>(z-12)/7)
  k.piece({birth:.9},()=>k.side(10.15,-5.62,BOX.end,-5.62,0,()=>k.sign(SIGN.crestDark,6.07,14.6,2.87,3.03,{y:-.05,depth:.09,edge:'#1c1f22'})))
  // Column cases.
  const J=[4.85,6.69,8.53,10.36,12.18,14]
  stage(k,.25,.85,()=>{casing(k,COL.A,3.7,12.71,J);casing(k,COL.B,3.7,12.71,J);casing(k,COL.C,6.6,15.96,J);casing(k,COL.D,6.6,12.44,J);casing(k,[17.9,0],Z.deck,12.44,J);for(const p of POSTS)casing(k,toF(...p),Z.deck,13.01,J,.44)},(x,y,z)=>(z-4)/12)
  panelWall(k);fittings(k)
  // Terrace: ribbed white parapet with a line of light at its foot, stone paving, and the lip of the link's roof.
  stage(k,.35,.75,()=>{
   const rib=[[-.3,.1],[-.3,0],[.02,0],[.02,.16],[-.05,.16],[-.05,.2]];for(let i=0;i<5;i++){const z=.22+i*.29;rib.push([0,z],[0,z+.262],[-.022,z+.262])}rib.push([-.022,1.69],[.03,1.69],[.03,1.76],[-.26,1.76],[-.26,.5])
   k.use('panel','#d3d1c9',()=>k.sweep(rib,TERRACE,13.04));k.use('glow','#e8d6b2',()=>k.fine(()=>k.sweep([[-.036,.165],[-.036,.196]],TERRACE,13.04,{ends:false})))
   k.use('stonepanel','#b3ab9b',()=>k.prism([...shift(TERRACE,-.27),...shift(LINK,-.05).reverse()],13.46,13.56,{sides:false}))
   k.use('steel','#aeb1b0',()=>{const r=shift(TERRACE,-.13);k.tube(r.map(p=>[...p,15.02]),.025,7);const t=trail(r);for(let i=0;i<=16;i++){const p=t.at(t.L*i/16);k.cylinder(p[0],p[1],14.78,15.02,.014,.014,6,{caps:false})}})
   k.use('panel','#dcdad2',()=>k.sweep([[-.3,-.06],[.28,-.06],[.34,.02],[.34,.26],[.28,.33],[-.5,.33],[-.5,.16]],LINK,17.46))
   k.use('gravel','#8c8980',()=>k.prism(shift2(LINKROOF,-.4),17.62,17.66,{sides:false}))
  })
 })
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
  const cam=(x,z)=>{k.use('panel','#d7d6d0',()=>{k.box(x-.05,-.34,z,x+.05,-.06,z+.1,'');k.box(x-.02,-.08,z+.03,x+.02,0,z+.07,'k')});k.use('chrome','#30343a',()=>k.box(x-.035,-.347,z+.015,x+.035,-.34,z+.085,'k'))}
  k.side(8.4,18.9,8.4,8.2,0,()=>{cam(2.5,8.95);cam(9.6,8.4);})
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
  // Entrance hall fronts: clear glass between the columns, along the return and under the terrace.
  const g={clear,trans:[10.05],colour:'#8d9294',o:{tint:'#8fc0b4',body:.2,mirror:.07}},doors=(i,j)=>i>=1&&i<=4&&j===0
  stage(k,.3,.8,()=>{
   for(const [a,b,n] of [[9.84,17.02,5],[18.78,24.9,4]])k.frame(a,-.3,0,0,()=>shopfront(k,b-a,Z.hall,12.46,n,g));k.side(...FRONT[0],...FRONT[1],0,L=>shopfront(k,L,Z.hall,12.46,3,g))
   const h={...g,trans:[9.75,11.4],o:{tint:'#c9d8cf',body:.07,mirror:.06}};for(const [i,n] of [[1,4],[2,6],[3,4]])k.side(...FRONT[i],...FRONT[i+1],0,L=>{shopfront(k,L,Z.hall,13,n,i===2?{...h,open:doors}:h);if(i===2)entrance(k,clear,L/n)})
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
  phase2:s.text('李樹培院  第二期',{font:'serif',weight:900,size:90,colour:'#5b5e5f',padX:.05,padY:.04,gap:.08}),bays:[7,8,9,10].map(n=>s.text(''+n,g({size:90,colour:'#e6e2d4',padX:.05,padY:.05})))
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
   k.use('stonepanel','#cbc1ac',()=>uv(k,1,1,()=>k.prism(HALL,Z.deck-.14,Z.hall)));k.fine(()=>k.use('polished','#5f564a',()=>{k.sweep([[-.16,0],[-.52,0]],HALL.slice(0,6),Z.hall+.009,{ends:false});const [x,y]=[32.9,-6.5],z=Z.hall+.009;for(const [r0,r1] of [[1.7,1.82],[1,1.12]])for(let i=0;i<36;i++){const a=i/18*PI,b=(i+1)/18*PI;k.face([[x+r0*cos(a),y+r0*sin(a),z],[x+r1*cos(a),y+r1*sin(a),z],[x+r1*cos(b),y+r1*sin(b),z],[x+r0*cos(b),y+r0*sin(b),z]])}}))
  })
  // Ceiling: white panels with bands of light, and a bulkhead that stops them behind the glazing.
  const inner=[[9.12,-.1],[24.72,-.1],...shift(FRONT.slice(1),-.55),[34.5,1.2],[34.5,9.38],[9.12,9.38]],bright=(x,y)=>Math.round((x-9.6)/1.2)%4===2&&Math.round((y+.6)/1.2)%2===0
  stage(k,.12,.45,()=>{
   k.mat('panel','#dcd9cf');panels(k,inner,Z.ceil,1.2,1.2,{u0:9,v0:-1.2,gap:.012,tones:['#dcd9cf','#d8d5cb'],back:'#8b8a83'})
   k.use('panel','#d5d2c8',()=>{k.sweep([[0,0],[0,.9]],inner.slice(0,6),Z.ceil-.12,{ends:false});k.sweep([[-.35,0],[0,0]],inner.slice(0,6),Z.ceil-.12,{ends:false})})
   k.use('lamp','#ffe7c4',()=>{for(let u=LAMPS[0];u<44;u+=LAMPS[2])for(let v=LAMPS[1];v<9;v+=LAMPS[2]){if(!inRing(inner,u,v)||!inRing(inner,u+.5,v+.5)||!inRing(inner,u-.5,v-.5))continue;k.piece({},()=>k.lathe([[.0001,0],[.13,0]],u,v,Z.ceil-.012,12));if((Math.round(u/2.4)+Math.round(v/2.4))%3===0)k.lamp(u,v,Z.ceil-.4,{colour:[1,.83,.6],power:.12,radius:8})}})
   k.use('glow','#ffe3b8',()=>{k.box(9.3,8.95,12.2,34.4,9.1,12.28,'');k.side(...DESK.a,...DESK.b,0,L=>k.box(.2,-.5,12.2,L-.2,-.35,12.28,''))})
  })
  hallWalls(k);desk(k)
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
function wing(k){
 const W=shift2(WING,.02);stage(k,.3,.8,()=>{
  for(let i=0;i<5;i++)k.side(...W[i],...W[i+1],0,L=>{
   const strip=L>2.7,o=strip?[{x:.4,z:10.7,w:L-.8,h:.78,depth:.16}]:[],gate=i?i===1?4:0:L;if(i===2)o.push({x:1.2,z:7.1,w:2.2,h:2.5,depth:.2})
   if(gate){const low=[{x:gate+.9,z:7.1,w:1.2,h:2.3,depth:.12}];tiled(k,()=>{k.wall(0,10.35,L,14.2,o,{depth:.16});if(i)k.wall(gate,7,L,10.35,low,{depth:.12});k.box(0,.0,10.34,gate,.32,10.38,'b')});k.use('paintwall','#cfcbbf',()=>k.box(0,.3,10.35,gate,.32,13.1,'fkb'))}else tiled(k,()=>k.wall(0,7,L,14.2,o,{depth:.16}));if(strip){const n=Math.round((L-.8)/1.15);k.window(.4,10.7,L-.8,.78,{y:.07,cols:n,rows:1,mat:'alu',colour:'#8b9091',type:'ward',tint:'#a9bcba',sill:0});tiled(k,()=>k.box(.34,-.06,10.65,L-.34,.07,10.712,'k'))}
   if(i===1){k.use('paint','#5d6c6a',()=>k.box(4.9,.09,7.1,6.1,.13,9.4,'kb'));k.use('steel','#c0c2c0',()=>k.box(5.9,.04,8.1,5.95,.09,8.4,'k'))}
   if(i===2){k.use('alu','#8a8f90',()=>k.louvre(1.2,7.1,2.2,2.5,{y:.05,deep:.09,pitch:.11}));awning(k,.9,3.7,9.75)}
  })
  k.use('paintwall','#d6d2c6',()=>k.sweep([[-.02,0],[.05,.02],[.05,.1],[-.26,.1],[-.26,-.3]],W.slice(0,6),14.2));k.use('ground','#4b3d2e',()=>k.prism(shift2(WING,-.3),14.1,14.24))
 },(x,y,z)=>(z-7)/8)
 k.fine(()=>stage(k,.82,.9,()=>k.use('steel','#a5a8a8',()=>{const r=shift2(WING,-.1).slice(0,6);k.tube(r.map(p=>[...p,15.02]),.022,6);const t=trail(r);for(let i=0;i<=14;i++){const p=t.at(t.L*i/14);k.cylinder(p[0],p[1],14.3,15.02,.014,.014,6,{caps:false})}})))
}
// Fabric canopy on a bent tube frame.
function awning(k,x0,x1,z){k.piece({},()=>{const n=6,P=Array.from({length:n+1},(_,i)=>{const a=i/n*PI/2;return [-1.25*sin(a),z+.75*cos(a)]});for(const [c,o] of [['#54433a',0],['#3d302a',.012]])k.use('cloth',c,()=>{for(let i=0;i<n;i++){const [a,b]=[P[i],P[i+1]],f=[[x0,a[0]+o,a[1]-o],[x1,a[0]+o,a[1]-o],[x1,b[0]+o,b[1]-o],[x0,b[0]+o,b[1]-o]];k.face(o?f:f.reverse())}})
 k.use('steel','#8d8f8c',()=>{for(const x of [x0+.03,(x0+x1)/2,x1-.03]){k.tube(P.map(p=>[x,p[0]+.03,p[1]-.03]),.016,6);k.tube([[x,0,z],[x,-1.22,z]],.016,6)}k.tube([[x0,-1.22,z],[x1,-1.22,z]],.016,6)})})}

// ==== 7. Phase Two: twelve storeys on the site of Lung Tsim Terrace, 1998-2000. No photograph shows its walls clearly, so
// the elevation is a plain hospital block of its day: white tile, ribbon windows, an open floor level with the tower's 4/F.
const FLOORS=[15.2,18.02,20.85,23.67,26.5,29.675,32.85,36.025,39.2,42.375,45.55,48.725,51.9],PLAZA=4
const P2={a:21.2,b:27.6,c:39.5,d:54.4,r:.9},GU=[22.3,28,33.7,38.35],GV=[28.75,34.9,41,47.1,53.25]
const rounded=(a,b,c,d,r,n=6)=>[...arc(a+r,b+r,r,180,270,n),...arc(c-r,b+r,r,270,360,n),...arc(c-r,d-r,r,0,90,n),...arc(a+r,d-r,r,90,180,n)]
const p2ring=(e=0,r=P2.r)=>rounded(P2.a-e,P2.b-e,P2.c+e,P2.d+e,max(.1,r+e))
const STEPS=[[12.4,33.5,15.3,47.5,11.6],[15.3,30.2,20.75,51.8,15.1]] // terraces that step down to the lane on the west side
function frame2(k){inF(k,()=>{
 k.mat('concrete','#97928a');const high=z=>(z-5)/47
 stage(k,0,.12,()=>{k.prism(rounded(20.75,27.15,39.95,54.85,1),5.5,14.94,{top:true});for(const [a,b,c,d,z] of STEPS)k.prism([[a,b],[c,b],[c,d],[a,d]],4,z-.06,{top:true})},(x,y,z)=>.2+z/40)
 for(let i=0;i<12;i++){const z0=FLOORS[i],z1=FLOORS[i+1],q=.1+.84*i/12,s=i<PLAZA?.36:.32
  stage(k,q,q+.045,()=>{for(const u of GU)for(const v of GV){k.box(u-s,v-s,z0,u+s,v+s,z1-.27,'bt');k.fine(()=>k.use('rust','#6e5344',()=>{for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]])k.box(u+x*(s-.08)-.016,v+y*(s-.08)-.016,z1-.27,u+x*(s-.08)+.016,v+y*(s-.08)+.016,z1+.85,'bt')}),.6)}
   k.box(33.1,37.9,z0,38.55,38.15,z1-.27,'bt');k.box(33.1,43.9,z0,38.55,44.15,z1-.27,'bt');k.box(33.1,38.15,z0,33.35,43.9,z1-.27,'bt');k.box(38.3,38.15,z0,38.55,43.9,z1-.27,'bt')},(x,y)=>sat((y+4)/42))
  stage(k,q+.04,q+.085,()=>{const R=p2ring(-.14),m=(P2.b+P2.d)/2;for(const [v0,v1] of [[P2.b-1,m],[m,P2.d+1]])k.prism(clip(R,0,v0,60,v1),z1-.27,z1,{bottom:true})},(x,y)=>sat((y+4)/42))}
 stage(k,.72,.86,()=>{for(const u of [32.9,37.9])k.box(u-.25,21.75,25.75,u+.25,27.75,26.2,'');k.box(32.65,21.75,26.2,38.15,27.72,26.42,'')},()=>.5)
})}
// One storey of wall: tile above and below a ribbon of windows, slab line, sunshade. ribs: [from,to] along the wall.
function storey(k,L,z,h,ribs,i){
 const sill=z+.95,win=Math.min(1.42,h-1.35),o=ribs.map(([a,b])=>({x:a,z:sill,w:b-a,h:win,depth:.17}))
 k.piece({},()=>{tiled(k,()=>k.wall(0,z,L,z+h,o,{depth:.17}));k.use('walltile','#a3a7a5',()=>uv(k,.5,1,()=>k.box(0,-.05,z-.2,L,.01,z+.16,'k')))})
 for(const [a,b] of ribs)k.piece({},()=>{const n=Math.max(1,Math.round((b-a)/1.5)),w=(b-a)/n;k.glass(a,sill,b,sill+win,{y:.13,type:'ward',tint:'#a9c3bd',u0:a,v0:z})
  k.use('alu','#b7bab8',()=>{k.box(a,.07,sill,b,.17,sill+.06,'k');k.box(a,.07,sill+win-.06,b,.17,sill+win,'k');for(let j=0;j<=n;j++){const x=min(b-.06,max(a,a+j*w-.03));k.box(x,.06,sill+.06,x+.06,.17,sill+win-.06,'kbt')}
   k.fine(()=>{for(let j=0;j<n;j++){const x=a+j*w+.03,y=x+w-.06;if((j+i)%3===1){for(const [p,q,r,s] of [[x+.02,sill+.1,x+.07,sill+win-.1],[y-.07,sill+.1,y-.02,sill+win-.1],[x+.07,sill+.1,y-.07,sill+.15],[x+.07,sill+win-.15,y-.07,sill+win-.1]])k.box(p,.045,q,r,.12,s,'k')}else k.box(x,.08,sill+win*.68,y,.14,sill+win*.68+.035,'k')}},.5)
   k.box(a-.05,-.05,sill-.05,b+.05,.1,sill+.012,'k');k.box(a-.12,-.42,sill+win+.1,b+.12,0,sill+win+.155,'k');for(let x=a+.3;x<b;x+=2.9)k.box(x,-.36,sill+win+.155,x+.05,0,sill+win+.29,'k')})})
}
function skin2(k){
 const R={front:[P2.a+P2.r,P2.b,P2.c-P2.r,P2.b],right:[P2.c,P2.b+P2.r,P2.c,P2.d-P2.r],back:[P2.c-P2.r,P2.d,P2.a+P2.r,P2.d],left:[P2.a,P2.d-P2.r,P2.a,P2.b+P2.r]}
 const ribs={front:[[.8,7.6],[8.7,15.7]],right:[[.8,8.6],[16.2,24.2]],back:[[1.2,4.2],[6,9],[11,15.4]],left:[[.8,7.9],[9,16],[17.1,24.2]]}
 inF(k,()=>{
  for(let i=0;i<12;i++){if(i===PLAZA)continue;const z=FLOORS[i],h=FLOORS[i+1]-z,q=.06+.78*i/12
   stage(k,q,q+.13,()=>{
    for(const s in R)k.side(...R[s],0,L=>{const r=i<2&&s==='back'?[[1.2,4.2]]:ribs[s];if(s==='right')for(const [x0,x1,l] of [[0,9.4,r.slice(0,1)],[15.2,L,r.slice(1).map(q=>q.map(x=>x-15.2))]])k.frame(x0,0,0,0,()=>storey(k,x1-x0,z,h,l,i));else storey(k,L,z,h,r,i)})
    for(const [u,v,a] of [[P2.a+P2.r,P2.b+P2.r,180],[P2.c-P2.r,P2.b+P2.r,270],[P2.c-P2.r,P2.d-P2.r,0],[P2.a+P2.r,P2.d-P2.r,90]])k.piece({},()=>{tiled(k,()=>k.cylinder(u,v,z,z+h,P2.r,P2.r,7,{caps:false,arc:[a,a+90]}));k.use('walltile','#a3a7a5',()=>uv(k,.5,1,()=>k.cylinder(u,v,z-.2,z+.16,P2.r+.05,P2.r+.05,7,{arc:[a,a+90]})))})
   },(x,y)=>sat((y+4)/42))
  }
  stairBay(k);plaza(k);roof2(k);bridge(k);terraces(k)
 })
}
// Stair on the side towards the Central Block: a grey panelled bay with one tall slot window.
function stairBay(k){k.side(P2.c,P2.b+P2.r+9.4,P2.c,P2.b+P2.r+15.2,0,L=>{for(let i=0;i<12;i++){const z=FLOORS[i]-(i?0:.2),z1=FLOORS[i+1]+(i===11?1.1:0);stage(k,.1+.78*i/12,.2+.78*i/12,()=>{k.frame(0,-.1,0,0,()=>{cladding(k,2.3,z,z1,[1.15],[(z+z1)/2],{tones:['#a9acaa','#a5a8a7'],mat:'panel'});k.frame(3.5,0,0,0,()=>cladding(k,2.3,z,z1,[1.15],[(z+z1)/2],{tones:['#a9acaa','#a5a8a7'],mat:'panel'}))
  k.piece({},()=>{k.use('panel','#a5a8a7',()=>{k.box(-.012,.012,z,.02,.14,z1,'kb');k.box(L-.02,.012,z,L+.012,.14,z1,'kb');k.box(2.28,.04,z,2.306,.2,z1,'kb');k.box(3.494,.04,z,3.52,.2,z1,'kb')});k.glass(2.3,z,3.5,z1,{y:.16,type:'clear',tint:'#a9c3bd',v0:FLOORS[i]});k.use('alu','#b7bab8',()=>{k.box(2.3,.08,z-.03,3.5,.2,z+.05,'k');k.box(2.3,.08,(z+z1)/2,3.5,.2,(z+z1)/2+.05,'k');k.box(2.88,.09,z+.05,2.93,.2,z1,'k')})})})})}})}
// The open floor: stone paving, cased columns, planters and benches, and a glazed lift lobby around the core.
function plaza(k){
 const z=FLOORS[PLAZA],t=FLOORS[PLAZA+1]-.32,q=.44;stage(k,q,q+.16,()=>{
  k.use('stonepanel','#b5ac9b',()=>k.prism(p2ring(-.12),z,z+.05));k.mat('panel','#d5d2c8');panels(k,p2ring(-.1),t,1.5,1.5,{u0:21,v0:27.4,tones:['#d5d2c8','#d1cec4']})
  for(const u of GU)for(const v of GV)if(u<33||v<37||v>45)k.piece({},()=>{k.use('stonepanel','#c6c1b4',()=>k.cylinder(u,v,z+.05,t,.47,.47,18,{caps:false}));k.use('alu','#8d9294',()=>k.cylinder(u,v,z+.05,z+.2,.485,.485,18,{caps:false}))})
  const E=[[[P2.a,P2.b+P2.r],[P2.a,P2.d-P2.r]].reverse(),[[P2.c-P2.r,P2.d],[P2.a+P2.r,P2.d]],[[P2.c,P2.b+P2.r],[P2.c,P2.b+P2.r+9.3]],[[P2.c,P2.b+P2.r+15.3],[P2.c,P2.d-P2.r]],[[P2.a+P2.r,P2.b],[32.4,P2.b]]]
  for(const e of E){tileWall(k,e,z-.2,z+.62,{t:.2,back:z});k.side(...e[0],...e[1],0,L=>k.use('steel','#a7abab',()=>{k.rail(0,L,z+.62,{y:.1,h:.52,pitch:.115,t:.045});for(let x=.05;x<L;x+=1.9)k.box(x-.02,.08,z+.62,x+.02,.12,z+1.1)}));k.side(...e[0],...e[1],0,L=>k.use('walltile','#a3a7a5',()=>uv(k,.5,1,()=>k.box(0,-.05,t,L,.25,t+.36,''))))}
  for(const [a,b,c,d] of [[22.2,30.6,23.2,36],[22.2,38.5,23.2,44],[22.2,46.4,23.2,52],[25.5,52.2,33,53.2]]){tileWall(k,[[a,b],[c,b],[c,d],[a,d],[a,b+.01]],z+.05,z+.6,{t:.12,ends:false});k.use('ground','#4b3d2e',()=>k.box(a+.1,b+.1,z+.3,c-.1,d-.1,z+.52))}
  for(const v of [33.2,41.2,49.2])k.piece({},()=>{k.use('timber','#8b6b4a',()=>{for(let i=0;i<5;i++)k.box(24.1+i*.1,v-1,z+.44,24.185+i*.1,v+1,z+.48,'')});k.use('iron','#4a4e4f',()=>{for(const y of [-.8,.72])k.box(24.12,v+y,z+.05,24.57,v+y+.08,z+.44)})})
  for(const [a,b] of [[[32.4,37.1],[39,37.1]],[[39,45],[32.4,45]],[[32.4,45],[32.4,37.1]]])k.side(...a,...b,0,L=>shopfront(k,L,z+.05,t,Math.round(L/1.4),{trans:[z+2.35],type:'lobby',tint:'#cfe0da'}))
  for(const u of [25.2,30.8,36])for(const v of [31.8,38,44,50.2])if(u<32||v<36||v>46){k.use('lamp','#ffe7c4',()=>k.piece({},()=>k.lathe([[.0001,0],[.11,0]],u,v,t-.012,10)));k.lamp(u,v,t-.4,{colour:[1,.85,.64],power:.5,radius:6})}
 },()=>.5)
}
function roof2(k){
 const z=FLOORS[12],r=rng(77);stage(k,.84,.98,()=>{
  tileWall(k,[...p2ring(),p2ring()[0]],z-.2,z+1.12,{t:.2,back:z,ends:false});k.use('gravel','#8f8b82',()=>k.prism(p2ring(-.2),z,z+.05))
  // Lift motor room, screened plant deck, cooling towers, water tanks, pipes and a ladder.
  k.use('paintwall','#c9c5ba',()=>{k.box(32.9,37.7,z+.05,38.8,44.4,z+1.9);k.box(32.75,37.55,z+1.9,38.95,44.55,z+2.02,'')})
  k.side(27,46.3,27,35.2,0,L=>{for(let i=0;i<7;i++)k.use('alu','#8f9493',()=>k.louvre(i*L/7+.03,z+.12,L/7-.06,1.75,{pitch:.14,deep:.08}))});k.side(27,35.2,32.6,35.2,0,L=>{for(let i=0;i<4;i++)k.use('alu','#8f9493',()=>k.louvre(i*L/4+.03,z+.12,L/4-.06,1.75,{pitch:.14,deep:.08}))});k.side(32.6,46.3,27,46.3,0,L=>{for(let i=0;i<4;i++)k.use('alu','#8f9493',()=>k.louvre(i*L/4+.03,z+.12,L/4-.06,1.75,{pitch:.14,deep:.08}))})
  for(const v of [37.4,40.6,43.8])k.piece({},()=>{k.use('panel','#b9beb9',()=>k.cylinder(29.8,v,z+.3,z+1.5,1.15,1.2,20));k.use('panel','#a5aaa6',()=>k.lathe([[.8,0],[.86,.32],[.82,.32]],29.8,v,z+1.5,18));k.use('flat','#1f2223',()=>k.cylinder(29.8,v,z+1.5,z+1.6,.8,.8,18));k.use('steel','#8d9292',()=>{for(let i=0;i<4;i++)k.frame(29.8,v,z+1.62,i*90+20,()=>k.face([[.06,-.09,0],[.76,-.12,.05],[.76,.12,0],[.06,.09,.05]]));for(const a of [45,135,225,315])k.box(29.8+1.05*cos(a*PI/180)-.05,v+1.05*sin(a*PI/180)-.05,z+.05,29.8+1.05*cos(a*PI/180)+.05,v+1.05*sin(a*PI/180)+.05,z+.3)})})
  k.use('steel','#9a9f9d',()=>{k.tube([[29.8,36,z+.35],[31.9,36,z+.35],[31.9,45.4,z+.35],[33.4,45.4,z+.35],[33.4,45.4,z+1.2]],.11,8);k.tube([[31.55,36.4,z+.3],[31.55,45,z+.3]],.08,8);for(let v=37;v<45;v+=2)k.box(31.3,v,z+.05,32.1,v+.08,z+.26)})
  for(const [u,v] of [[24.2,49.5],[24.2,51.9]])k.piece({},()=>{k.use('panel','#c9ccc6',()=>{k.box(u-1,v-1,z+.35,u+1,v+1,z+1.7);k.box(u-1.05,v-1.05,z+1.7,u+1.05,v+1.05,z+1.78,'')});k.fine(()=>k.use('panel','#b3b7b1',()=>{for(let i=1;i<4;i++){k.box(u-1.02,v-1+i*.5-.02,z+.35,u-1,v-1+i*.5+.02,z+1.7,'r');k.box(u-1+i*.5-.02,v-1.02,z+.35,u-1+i*.5+.02,v-1,z+1.7,'k')}}));k.use('concrete','#8f8a80',()=>{for(const s of [-.7,.7])k.box(u-1,v+s-.1,z+.05,u+1,v+s+.1,z+.35)})})
  for(let i=0;i<5;i++)condenser2(k,23.2+(i%2)*1.6,31+i*2.6,z+.05,r()*8-4)
  k.use('steel','#a5a9a8',()=>{k.tube([[33.05,37.3,z+.1],[33.05,37.3,z+2.6]],.02,5);k.tube([[33.45,37.3,z+.1],[33.45,37.3,z+2.6]],.02,5);for(let q=.3;q<2.4;q+=.3)k.tube([[33.05,37.3,z+q],[33.45,37.3,z+q]],.014,5);for(const [u,v,h] of [[38.3,44,3.6],[33.3,38.1,2.6]])k.cylinder(u,v,z+2,z+2+h,.03,.015,6)})
 },(x,y,z)=>sat((z-51)/3))
}
function condenser2(k,u,v,z,a){k.frame(u,v,z,a,()=>k.piece({},()=>{k.use('concrete','#8f8a80',()=>k.box(-.5,-.25,0,.5,.25,.1));k.use('panel','#d3d1c8',()=>k.box(-.45,-.2,.1,.45,.2,.86));k.use('flat','#26292a',()=>k.face(Array.from({length:12},(_,i)=>{const t=i/12*2*PI;return [-.1+.27*cos(t),-.209,.48+.27*sin(t)]})))}))}
// Covered bridge from the open floor to the tower's 4/F.
function bridge(k){
 const a=32.6,b=38.2,v0=21.62,v1=27.62,z=FLOORS[PLAZA];stage(k,.62,.78,()=>{
  k.use('stonepanel','#b5ac9b',()=>k.box(a+.1,v0,z-.08,b-.1,v1,z+.05,'fkb'));k.use('panel','#c9c7bf',()=>{for(const s of [0,1]){const u=s?b:a;k.box(u-.12,v0,z-.85,u+.12,v1,z+.12,'');k.box(u-.12,v0,z+2.72,u+.12,v1,z+2.98,'')}k.box(a-.35,v0,z+2.98,b+.35,v1,z+3.1,'');k.box(a+.12,v0,z+2.68,b-.12,v1,z+2.72,'')})
  for(const s of [0,1])k.side(...(s?[b,v0,b,v1]:[a,v1,a,v0]),0,L=>{k.use('alu','#a7abab',()=>{for(let i=0;i<=4;i++)k.box(max(0,i*L/4-.04),-.05,z+.12,min(L,i*L/4+.04),.06,z+2.72,'tb');k.box(0,-.02,z+1.1,L,.03,z+1.16,'')});k.glass(0,z+.12,L,z+1.1,{type:'clear',tint:'#b9cdc7'});k.glass(0,z+1.16,L,z+2.72,{type:'clear',tint:'#b9cdc7'})})
  for(const v of [23,26])k.use('lamp','#ffe7c4',()=>k.box(a+1,v-.06,z+2.64,b-1,v+.06,z+2.675,'t'));k.lamp((a+b)/2,24.6,z+2.3,{power:.5,radius:6,colour:[1,.86,.66]})
 },()=>.5)
 k.piece({birth:.9},()=>k.frame(P2.a+P2.r,P2.b,0,0,()=>k.sign(SIGN.phase2,2.2,29.86,4.4,undefined,{y:-.06,depth:.07,edge:'#6f7271'})))
}
// Retaining base and planted steps on the slope below the building.
function terraces(k){
 stage(k,.02,.3,()=>{
  const R=rounded(20.75,27.15,39.95,54.85,1),S=(a,b,c,d,o)=>k.side(a,b,c,d,0,L=>{k.use('granite','#8a877f',()=>k.wall(0,5.5,L,13.2,o.map(h=>({...h,depth:.2})),{y:-.06,depth:.26}));k.use('paintwall','#c9c5ba',()=>k.wall(0,13.2,L,14.98,[],{y:-.05,reveal:false}));k.use('paintwall','#d6d2c6',()=>k.box(0,-.16,14.82,L,.02,15.02,''));for(const h of o){k.use('flat',DARK,()=>k.face([[h.x,.19,h.z],[h.x+h.w,.19,h.z],[h.x+h.w,.19,h.z+h.h],[h.x,.19,h.z+h.h]]));k.use('alu','#8a8f90',()=>k.louvre(h.x,h.z,h.w,h.h,{y:.02,deep:.12,pitch:.13}))}})
  S(21.75,27.15,38.95,27.15,[{x:2,z:11,w:2.6,h:1.6},{x:6.4,z:11.4,w:2.6,h:1.4}]);S(20.75,53.85,20.75,51.9,[]);S(20.75,30.1,20.75,28.15,[]);S(39.95,28.15,39.95,53.85,[]);S(38.95,54.85,21.75,54.85,[])
  k.use('granite','#8a877f',()=>{for(const [u,v,a] of [[21.75,28.15,180],[38.95,28.15,270],[38.95,53.85,0],[21.75,53.85,90]])k.cylinder(u,v,5.5,14.98,1.06,1.06,8,{arc:[a,a+90]})})
  k.use('paver','#8f887b',()=>k.prism(shift2(R,-.02),14.94,15.0))
  for(const [i,[a,b,c,d,z]] of STEPS.entries()){
   const ring=[[a,d],[a,b],[c,b]];k.use('granite','#8a877f',()=>{k.side(a,d,a,b,0,L=>k.wall(0,4,L,z+.1,[],{y:-.06,reveal:false}));k.side(a,b,c,b,0,L=>k.wall(0,4,L,z+.1,[],{y:-.06,reveal:false}));k.side(c,d,a,d,0,L=>k.wall(0,4,L,z+.1,[],{y:-.06,reveal:false}))})
   const path=[[c,d],[a,d],[a,b],[c,b]].map(p=>[...p]);tileWall(k,shift(path,.06),z+.1,z+.62,{t:.24,back:z});k.use('paver','#8f887b',()=>k.box(a,b,z-.06,c,d,z,'b'));k.use('ground','#4b3d2e',()=>k.box(a+.19,b+.19,z,a+1.205,d-.19,z+.4));tileWall(k,[[a+1.32,b+.2],[a+1.32,d-.2]],z,z+.5,{t:.12})
   k.use('steel','#a5a8a8',()=>{const p=shift(path,-.05);k.tube(p.map(q=>[...q,z+1.12]),.025,6);const t=trail(p),n=Math.round(t.L/1.8);for(let j=0;j<=n;j++){const q=t.at(t.L*j/n);k.cylinder(q[0],q[1],z+.6,z+1.12,.018,.018,6,{caps:false})}})
  }
  // Steps between the two terraces, and doors from the upper one into the building.
  k.use('granite','#8a877f',()=>{for(let i=0;i<21;i++)k.box(13.4,47.5+i*.3,4.2,15.24,47.5+21*.3+.6,STEPS[0][4]+(i+1)*.167,'k')});k.use('steel','#a5a8a8',()=>{for(const u of [13.45,15.2])k.tube([[u,47.5,STEPS[0][4]+1],[u,53.8,STEPS[1][4]+1],[u,54.4,STEPS[1][4]+1]],.025,6);for(const u of [13.45,15.2])for(let i=0;i<=21;i+=3)k.cylinder(u,47.65+i*.3,STEPS[0][4]+(min(i,20)+1)*.167-.02,STEPS[0][4]+1.02+i*.1667,.016,.016,6,{caps:false})})
 },(x,y,z)=>sat((z-4)/12))
}

// ==== 8. Two small outbuildings from the survey.
// Plant house on the upper slope beside Phase Two.
function hut(k,site){
 const R=site.RING.hut,n=R.length;k.piece({birth:.7},()=>{k.use('concrete','#97928a',()=>k.prism(shift2(R,.06),16.5,21.25));k.use('paintwall','#d3cfc3',()=>k.prism(R,21.25,24.55));k.use('gravel','#8f8b82',()=>k.prism(shift2(R,-.16),24.5,24.6))})
 k.piece({birth:.78},()=>k.use('paintwall','#c2beb2',()=>k.sweep([[-.02,0],[.09,0],[.09,.3],[-.2,.3],[-.2,-.1]],[...R,R[0]],24.52,{ends:false})))
 for(let i=0;i<n;i++){const a=R[i],b=R[(i+1)%n];k.side(...a,...b,0,L=>{if(L<4)return;const m=Math.floor(L/3.6);for(let q=0;q<m;q++){const x=(L-m*3.6)/2+q*3.6+.7;k.piece({birth:.82+.02*q},()=>{if(q===1&&i%2===0){k.use('paint','#59696a',()=>k.box(x,-.035,21.3,x+1.8,.01,23.5,'kb'));k.fine(()=>k.use('steel','#a9aba8',()=>k.box(x+.88,-.05,21.3,x+.92,-.03,23.5,'kb')))}else k.use('alu','#8a8f90',()=>k.louvre(x,22.2,2.1,1.5,{y:-.07,deep:.07,pitch:.12}))})}})}
 const c=[0,1].map(q=>R.reduce((s,p)=>s+p[q],0)/n);k.frame(c[0],c[1],24.6,DEG,()=>{for(const x of [-1.6,1.2])k.piece({birth:.9},()=>{k.use('panel','#c5c9c4',()=>k.box(x-.8,-.8,.15,x+.8,.8,1.35));k.use('concrete','#8f8a80',()=>k.box(x-.7,-.7,0,x+.7,.7,.15))})})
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
 return u>-3.8&&u<9&&v>-8&&v<9?3.9:v>16&&v<22.6&&u>-9&&u<9?3.4:undefined
}
export function build(ctx){
 const {engine,Kit,site,signs,detail=1,plant=()=>{},person=()=>{},car=()=>{}}=ctx;SIGN=signage(signs)
 // A face drawn on its own is a piece too, otherwise it would stand there from the first moment of its stage.
 class Own extends Kit{face(...a){return this.cur?super.face(...a):this.one(()=>super.face(...a))}}
 const kit=(name,seed,style)=>new Own({name:'podium '+name,seed,detail,style}),clear=new Clear()
 const K={frame:kit('frame',21,'grow'),tile:kit('forecourt',22,'grow'),corner:kit('corner',29,'grow'),signs:kit('corner signs',30,'pop'),lane:kit('lane wall',31,'grow'),lens:kit('downlights',32,'pop'),white:kit('1991',23,'grow'),metal:kit('metal',24,'pop'),glass:kit('glass',25,'pop'),hall:kit('hall',26,'pop'),frame2:kit('phase two frame',27,'grow'),skin2:kit('phase two',28,'pop')}
 structure(K.frame);forecourt(K.tile);corner(K.corner);cornerSigns(K.signs);boards(K.signs);laneWall(K.lane);inF(K.tile,()=>carPark(K.tile));wing(K.tile);stairHouse(K.tile,site);white93(K.white);metal08(K.metal,K.lens);glass08(K.glass,clear);hall08(K.hall);frame2(K.frame2);skin2(K.skin2);hut(K.skin2,site)
 const B={};for(const n in K)B[n]=K[n].build(engine,{probe:!['hall','signs','lens'].includes(n)});const panes=clear.build(engine),room={value:.85}
 if(engine.material)coated(engine,B.glass) // the storey under the tower and the link have the tower's solar glass
 if(engine.material){const m=engine.material({name:'lit room',assembled:true,uniforms:{...B.hall.uniforms,uRoom:room},surface:ROOM});B.hall.group.traverse(o=>{if(o.material?.name==='solid')o.material=m.main})}
 greenery(plant);crowd(person,car)
 const lights=[],dated=(n,from,to)=>{for(const l of B[n].lights)lights.push({...l,from,to})};dated('tile',3.96,9);dated('metal',6.9,9);dated('glass',6.94,9);dated('hall',6.96,9);dated('skin2',4.97,9);dated('signs',6.96,9)
 for(const [u,v] of [[2,12],[2,2],[14,-3],[20,-3],[30,-11.5],[38,-12.5],[42,-15.5]])lights.push({at:[...toS(u,v),11.4],colour:[1,.84,.6],power:.2,radius:10,from:3.95,to:6.42}) // soffit lamps of the first entrance
 const at=(u,v,z)=>[...toS(u,v),z],{span}=site
 return {name:'podium',lights,tris:Object.values(B).reduce((n,b)=>n+b.tris,panes.tris),parts:Object.fromEntries(Object.entries(B).map(([n,b])=>[n,b.tris])),
  anchors:{entrance:at(32.3,-11.4,Z.hall),lobbyDesk:at(34.8,-4.7,Z.hall+1),dropOff:at(3.6,13.4,Z.road),plaza:at(27,33,FLOORS[PLAZA]+.05),crest:at(16.95,-5.7,15.8),stair:at(-2,17.6,Z.road)},
  // Floors of this part that differ from the ground of the site.
  level(x,y,p){if(p<3.9)return undefined;const [u,v]=toF(x,y);if(inRing(HALL,u,v)||inRing(FOOTWAY,u,v))return Z.hall;if(inRing(ARCADE,u,v))return Z.deck;if(inRing(PAVED,u,v)||inRing(DROP,u,v))return Z.pave;return inRing(SIDEWALK,u,v)?4.15:undefined},
  bed,
  update(s){const p=s.p,o=LIFT,w=min(span(p,WHEN.white),1-span(p,WHEN.strip)),g=span(p,WHEN.glass)
   B.frame.set(span(p,WHEN.frame),o);B.tile.set(span(p,WHEN.tile),o);B.corner.set(span(p,WHEN.tile),o);B.signs.set(span(p,WHEN.signs),o);B.lane.set(span(p,WHEN.lane),o);room.value=mix(.85,.05,s.night||0)
   B.white.set(w,o);B.metal.set(span(p,WHEN.metal),o);B.lens.set((s.night||0)>.04?span(p,WHEN.metal):0,o);B.glass.set(g,o);B.hall.set(span(p,WHEN.hall),o);B.frame2.set(span(p,WHEN.frame2),SLOW);B.skin2.set(span(p,WHEN.skin2),o);panes.set(sat((g-.8)*5))}}
}
const LIFT={spread:.14,lift:3},SLOW={spread:.07,lift:3}
// Plants asked of the vegetation part, on the soil levels built above.
function greenery(plant){
 const P=(kind,[u,v],z,s,from,to,rot=0)=>plant(kind,...toS(u,v),z,{s,rot,from,to}),S0=3.93
 // planters at the drive corner
 const n1=toF(-45.1,-28),n2=toF(-43.75,-28.6);for(const [a,r,s] of [[20,.75,1.15],[75,.8,1.3],[140,.7,1.05],[190,.6,1.2]])P('fanpalm',[n1[0]+r*cos(a*PI/180),n1[1]+r*sin(a*PI/180)],4.6,s*.36,S0,9,a*3)
 for(let i=0;i<6;i++)P('shrub',lotLine(1.6+i*.95,.95+.25*(i%2)),5.2,.85+.12*(i%3),S0,9,i*70);for(const [d,s] of [[.4,.9],[1,1.05]])P('shrub',[n2[0]+d,n2[1]+.3],5.2,s,S0,9,d*200)
 const h=trail(shift(NOSE3,-.5).slice(1));for(let d=.2;d<h.L;d+=.8)P('hedge',h.at(d),6.72,.75,S0,9,h.at(d)[2]+DEG);for(let i=0;i<4;i++)P('hedge',lotLine(5.9+i*.85,.92),6.72,.75,S0,9,-23)
 for(let i=0;i<9;i++)P('flowerbed',lotLine(8+i*.88,.36),6.45,.8,S0,9,-23)
 for(let i=0;i<12;i++){P('hedge',[10.4+i*1.15,-5.08],17.95,.7,6.95,9,DEG);P(i%3?'creeper':'shrub',[10.6+i*1.18,-5.2],16.5,.9,S0,6.42,DEG)}
 const l=trail(shift(LINK,-.75));for(let d=.5;d<l.L-1;d+=1.2)P('hedge',l.at(d),17.66,.62,6.95,9,l.at(d)[2]+DEG);for(let d=.6;d<l.L-1;d+=1.5)P(d%3<1.5?'creeper':'shrub',l.at(d),17.62,.8,S0,6.42,l.at(d)[2]+DEG)
 const t=trail(shift(TERRACE,-.75));for(let d=1;d<t.L-.6;d+=1.4)P('creeper',t.at(d),13.9,.85,S0,6.42,t.at(d)[2]+DEG)
 for(const [x,y,s] of [[10.4,-23.4,.5],[12.4,-27.2,.55],[12.9,-31.2,.45]])plant('tree',x,y,14.24,{s,rot:x*40,from:3.95,to:9});for(const [x,y] of [[9.3,-20.5],[13.9,-25.4],[14.2,-33.4]])plant('shrub',x,y,14.24,{s:.9,rot:y*31,from:3.95,to:9})
 P('tree',[-11.15,23.75],9.12,.44,3.32,9,40);for(const q of [[10.2,.6],[16.9,.7],[19.3,.6],[23.9,.4],[25.6,-1.2],[29.2,-8.3],[36,-8.2],[33.8,2],[10,8.7]])P('potted',q,Z.hall,1,6.97,9,q[0]*40);for(const q of [[23.6,-1.1],[10.4,-1.1],[27.7,-9.5],[37,-9.7],[42.6,-8.6],[45.2,-11]])P('potted',q,q[0]>25?Z.hall:Z.deck,1.1,3.96,9,30)
 const z=FLOORS[PLAZA]+.52;for(const [a,b] of [[30.6,36],[38.5,44],[46.4,52]])for(let v=a+.6;v<b;v+=1)P(Math.round(v)%4?'shrub':'topiary',[22.7,v],z,.7,4.98,9,v*50);for(let u=26;u<33;u+=1)P('shrub',[u,52.7],z,.7,4.98,9,u*50)
 for(const [a,b,,d,q] of STEPS)for(let v=b+.8;v<d-.4;v+=1.25)P(Math.round(v)%5?'shrub':'cypress',[a+.75,v],q+.4,.8,4.97,9,v*60)
}
// People and cars where the photographs and the use of the rooms put them.
function crowd(person,car){
 const N=(kind,u,v,z,a,from=6.97,to=9)=>person(kind,...toS(u,v),z,{face:a+DEG,from,to}),on=(x,y)=>{const {a,b}=DESK,l=hypot(b[0]-a[0],b[1]-a[1]),d=[(b[0]-a[0])/l,(b[1]-a[1])/l];return [a[0]+d[0]*x-d[1]*y,a[1]+d[1]*x+d[0]*y]}
 for(const x of [3.4,6.5])N('nurse2000',...on(x,-2),Z.hall,220);N('visitor2000',...on(5.2,-4.6),Z.hall,40);N('visitor2000',...on(4.4,-4.7),Z.hall,30);N('doctor2000',23.4,6.6,Z.hall,200);N('nurse2000',22.6,7.1,Z.hall,20);N('visitor2000',29.3,7.8,Z.hall,90);N('patient',13.8,3.4,Z.hall,250);N('visitor2000',12.4,4.4,Z.hall,270);N('porter',30.4,-10.3,Z.hall,150);N('visitor2000',28.6,-10.7,Z.hall,230);N('visitor2000',19.8,3.9,Z.hall,80)
 for(const [k,u,v,a] of [['visitor2000',34.6,-10.2,60],['patient',43.3,-9.3,-60],['visitor2000',20.6,-3.2,10],['nurse2000',14.4,-2.4,180]])N(k,u,v,u>25?Z.hall:Z.deck,a);for(const [k,u,v,a] of [['visitor2000',28.6,-10.7,40],['nurse2000',20.6,-3.2,10],['porter',34.4,-10.4,220]])N(k,u,v,u>25?Z.hall:Z.deck,a,3.97,6.42)
 for(const [k,u,v,a] of [['patient',25.6,33,180],['nurse2000',26.3,33.4,200],['visitor2000',28.2,48.6,90],['doctor2000',34.8,29.4,270],['patient',24.6,41.2,0]])N(k,u,v,FLOORS[PLAZA]+.05,a,4.99)
 for(const [k,u,v] of [['sedan1970',10.65,9.2],['taxi',15.5,9.2],['van',20.65,9.1]])car(k,...toS(u,v),Z.road,{face:-90+DEG,from:3.97,to:9})
}
