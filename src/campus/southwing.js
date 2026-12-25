// Li Shu Fan Block (李樹芬院): the South Wing of 1956, sick rooms behind deep sun balconies with a stair tower and a planted
// porte-cochère, and the North Wing of 1967 that carries the same line on to the temple. Around 1980 the balconies were closed in.
// One plan serves every date: it was solved from the photographs of 1956 and 1957 and the street panoramas of 2009 and 2026.
import {breathe} from '../engine/util.js'
import {SOUTH} from './site.js'
import {staging} from './central.js'
import {MAT} from '../engine/surface.js'
import * as Fit from './fittings.js'
import * as Roof from './rooftop.js'
import * as Furn from './furnish.js'
const {min,max,hypot,sin,cos,floor,round,PI}=Math
const sat=v=>v<0?0:v>1?1:v,mix=(a,b,t)=>a+(b-a)*t
// ---- plan, site metres
const X0=24.7,XT=46.5,XN=54.3,XE=75.8                                   // left end, stair tower, North Wing, right end
const EDGE=-39.1,FIN=-38.78,PARA=-38.25,BACK=-38.1,COL=-36.35,WALL=-35.7 // ledge, dividing fins, balcony fronts (both faces), columns, rooms
const TF=-40.3,TP=-39.95,NF=-39.55,NG=-38.72                            // tower piers and the panels between them; North Wing bands and the glass behind them
const FX=[X0,28.65,32.25,35.85,39.45,43.05],CX=[[X0,25.25],[32.25,32.8],[39.45,40]]
const FT=[46.5,49.03,51.57,54.1],NX=[54.34,57.4,61.05,64.72,68.4,72.1,XE] // tower piers, each .2 wide, and North Wing bay lines
const TX=.27,TW=1.78                                                    // a tower window: distance from the pier on its left, and width
const CUT=61.1                                                          // right of this line the North Wing was later cut down
const ROOMS=[25.8,29.2,33.3,36.5,40.6,43.85]                            // each room's row of four lights, 2.56 m wide
// How far the two leaves of each room's door stand open in the summer of 1956, storey by storey: most are folded back against the wall.
const AJAR={2:[[0,160],[0,0],[0,172],[172,150],[0,174],[168,0]],3:[[0,0],[165,0],[170,171],[0,150],[0,0],[95,0]],4:[[0,172],[0,0],[0,172],[165,0],[172,173],[0,0]],5:[[0,0],[0,0],[0,174],[0,148],[170,0],[0,0]],6:[[0,0],[160,0],[172,172],[0,150],[0,170],[172,0]]}
const LOW=[26.15,29.75,33.6,37,40.8,44.25].flatMap((x,i)=>[{x,z:11.95,w:1.3,h:1.9},...i===2?[]:[{x,z:8.5,w:1.3,h:1.95}]]) // windows of the two base storeys
const BW=-19.3,RE=43.7                                                  // straight back wall of the rooms, and where it ends at the recess beside the stair tower
const DEPTH=[[X0,-23.4],[28.7,BW],[RE,BW],[RE,-21.2],[47.4,-21.2],[47.4,-11.8],[XN,-11.8]] // back of the wing, with a splayed corner at the garden end
const LEFT=[[X0+.03,WALL+.04],[XT,WALL+.04],[XT,-21.24],[RE-.04,-21.24],[RE-.04,BW-.04],[28.72,BW-.04],[X0+.03,-23.42]]
const TOWER=[[XT+.03,-39.74],[XN-.03,-39.74],[XN-.03,-11.84],[47.44,-11.84],[47.44,-21.24],[XT+.03,-21.24]]
const RCOL=x=>x<27?-23.9:x<29?-19.75:x<44?-19.6:-21.5                    // rear row of columns
const BACKWIN=[[1.27,1.73],[4.8,1.75],[8.38,1.78],[12.71,1.55]]         // windows of the back wall: distance from its end at the recess, and width
const RW=[.65,4.1,7.8,11.45].map(x=>({x,z:35.32,w:2.2,h:2.08}))                 // back windows of its roof storey, from the right end
const XS=57.9                                                           // North Wing: left of this line the plan runs on back to the line of the stair tower
const RT=[47.2,54.85,-14.77,-11.65,43.35]                               // stair tower at the back since 1967: x0,x1,y0,y1, top
// ---- levels: undersides of the ledges. 2-6 carry balconies, 7 the roof terrace, 8 is the roof. The floor slab hangs half-way up
// the balcony front: its underside lies CE and its top FL above the underside of the ledge.
const TH=.16,FL=.56,CE=.42,HP=.11,L=[7.1,...SOUTH.floors.slice(1,8).map(z=>z+.08),34.95],EAVE=34.18
const HEAD=[13.96,17.32,20.71,24.14,27.55,30.97,34.5],TT=36.5           // window heads and top of the stair tower
const NTOP=35.85,ROOF2=38.2                                             // North Wing parapet, top of the storey added later
// ---- colours
const PLASTER='#e5e3dd',WHITE='#ebeae5',SOFFIT='#e7e7e4',SHADE='#8e897e',CON='#a49e92',TILE='#a9876f',LATER='#ebebe8',GREEN='#c1dbd0',DARK='#33383a',BRONZE='#242424',PAINT='#dddbd3'

// The years in which the scaffolds came and the walls were painted: bright in the photographs of 1956, 1967, 2008 and 2009, tired in the one of 1993.
const COATS=[1956,1967,1980,1997,2007,2018]
// Daylight fades towards the back of a balcony, but the renderer lights a wall there like one outside. What stands under such
// a ceiling is therefore painted darker, corner by corner: f(x,y,z) in the present frame is the light that is left.
function shaded(k,f,fn){
 const from=k.all.map(b=>b.n),[ux,uy,vx,vy,ox,oy,oz]=k.m;fn();k.all.forEach((b,i)=>{for(let v=from[i];v<b.n;v++){
  const c=v*4;if(b!==k.glassB&&(b.tint[c+3]===MAT.glow||b.tint[c+3]===MAT.lamp))continue
  const X=b.pos[v*3]-ox,Y=-b.pos[v*3+2]-oy,q=Math.sqrt(f(X*ux+Y*uy,X*vx+Y*vy,b.pos[v*3+1]-oz));for(let j=0;j<3;j++)b.tint[c+j]*=q}})
}
// Light left behind the balcony front of storey g. In the photograph of 1956 these shallow white rooms are almost as bright as the wall outside.
const inside=g=>(x,y,z)=>{if(y<BACK-.01)return 1;const d=sat((y-BACK)/(WALL-BACK)),fl=L[g]+FL,top=g<7?L[g+1]+CE:34.7;return z<fl-.02?mix(1,.84,d):mix(mix(1,.74,d*d*d),mix(.88,.56,d),sat((z-fl)/(top-fl)))}

// ---- small parts
// Section of [y,z] points, counter-clockwise seen from the right, drawn along x.
const bar=(k,sec,x0,x1,{ends='lr',skip=[]}={})=>k.one(()=>{
 const n=sec.length;sec.forEach((a,i)=>{const b=sec[(i+1)%n];if(!skip.includes(i))k.face([[x0,...a],[x0,...b],[x1,...b],[x1,...a]])})
 if(ends.includes('r'))k.face(sec.map(p=>[x1,...p]));if(ends.includes('l'))k.face(sec.map(p=>[x0,...p]).reverse())})
// Raking slab in an x-z plane from a to b (a left of b), lo..hi measured from the line, y0 in front of y1.
const rake=(k,[xa,za],[xb,zb],lo,hi,y0,y1)=>k.one(()=>{const q=(x,y,z)=>[x,y,z]
 k.face([q(xa,y0,za+lo),q(xb,y0,zb+lo),q(xb,y0,zb+hi),q(xa,y0,za+hi)]);k.face([q(xb,y1,zb+lo),q(xa,y1,za+lo),q(xa,y1,za+hi),q(xb,y1,zb+hi)])
 k.face([q(xa,y0,za+hi),q(xb,y0,zb+hi),q(xb,y1,zb+hi),q(xa,y1,za+hi)]);k.face([q(xa,y1,za+lo),q(xb,y1,zb+lo),q(xb,y0,zb+lo),q(xa,y0,za+lo)])
 k.face([q(xa,y1,za+lo),q(xa,y0,za+lo),q(xa,y0,za+hi),q(xa,y1,za+hi)]);k.face([q(xb,y0,zb+lo),q(xb,y1,zb+lo),q(xb,y1,zb+hi),q(xb,y0,zb+hi)])})
// Upright member with softened arrises on the side toward the street, and a coping with both top edges rounded off.
const pier=(k,x0,y0,x1,y1,z0,z1,{c=.018,back=false,top=false,bottom=false}={})=>k.prism(back?[[x0+c,y0],[x1-c,y0],[x1,y0+c],[x1,y1-c],[x1-c,y1],[x0+c,y1],[x0,y1-c],[x0,y0+c]]:[[x0+c,y0],[x1-c,y0],[x1,y0+c],[x1,y1],[x0,y1],[x0,y0+c]],z0,z1,{top,bottom})
const cope=(k,y0,y1,z0,z1,x0,x1,o)=>bar(k,[[y0,z0],[y1,z0],[y1,z1-.02],[y1-.02,z1],[y0+.02,z1],[y0,z1-.02]],x0,x1,o)
const flat=(k,x0,y0,x1,y1,z)=>k.one(()=>k.face([[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]]))
// A soffit, seen from below.
const under=(k,x0,y0,x1,y1,z)=>k.one(()=>k.face([[x0,y1,z],[x1,y1,z],[x1,y0,z],[x0,y0,z]]))
// Inner side of a wall drawn with k.wall, d behind its face, in rough render: strips beside the openings, a piece below and above each.
// One looks down on it while the storey has no floor above it yet.
const lining=(k,x0,z0,x1,z1,O=[],d=.15)=>k.use('stucco','#aaa499',()=>k.one(()=>{const q=(a,c,e,f)=>{if(c-a>.01&&f-e>.01)k.face([[c,d,e],[a,d,e],[a,d,f],[c,d,f]])};let m=x0;for(const o of [...O].sort((a,b)=>a.x-b.x)){q(m,o.x,z0,z1);m=o.x+o.w;q(o.x,m,z0,o.z);q(o.x,m,o.z+o.h,z1)}q(m,x1,z0,z1)}))
// Upright and level members of a window; the glass covers their backs.
const upr=(k,x0,z0,x1,z1,y,d)=>k.box(x0,y,z0,x1,y+d,z1,'ktb'),lev=(k,x0,z0,x1,z1,y,d)=>k.box(x0,y,z0,x1,y+d,z1,'klr')
const surround=(k,x,z,w,h,y,d,t)=>{upr(k,x,z,x+t,z+h,y,d);upr(k,x+w-t,z,x+w,z+h,y,d);lev(k,x+t,z,x+w-t,z+t,y,d);lev(k,x+t,z+h-t,x+w-t,z+h,y,d)}
// Steel window of the fifties: thin bars, a transom light over each leaf. rim: each light is a sash that lies on the frame, with the shadow of its edge round it.
function steel(k,x,z,w,h,y,{cols=4,transom=.68,colour=PAINT,v0=z,seed,type='ward',tint='#8b9592',t=.045,rows=1,rim=false}={}){
 k.one(()=>{
  k.glass(x,z,x+w,z+h,{y:y+.03,type,tint,seed,...k.behind(x,w,v0,type)})
  k.use('paint',colour,()=>{surround(k,x,z,w,h,y,.05,t);k.fine(()=>{
   for(let i=1;i<cols;i++){const m=i%2?.027:.015,a=x+w*i/cols;upr(k,a-m,z+t,a+m,z+h-t,y+.004,.05)}
   if(transom)lev(k,x+t,z+h*transom-.026,x+w-t,z+h*transom+.026,y+.002,.05)
   for(let j=1;j<rows;j++){const q=z+(transom?h*transom:h)*j/rows;lev(k,x+t,q-.012,x+w-t,q+.012,y+.008,.05)}
   if(rim)for(let i=0;i<cols;i++){const a=i?x+w*i/cols+.012:x+t-.012,c=i<cols-1?x+w*(i+1)/cols-.012:x+w-t+.012,r=.026,q=y-.013;for(const [p,s] of transom?[[z+t-.012,z+h*transom-.014],[z+h*transom+.014,z+h-t+.012]]:[[z+t-.012,z+h-t+.012]]){upr(k,a,p,a+r,s,q,.02);upr(k,c-r,p,c,s,q,.02);lev(k,a+r,p,c-r,p+r,q,.02);lev(k,a+r,s-r,c-r,s,q,.02)}}},rim?.5:0)})})
}
// A casement leaf standing open: hinge at x,y; deg 0 is shut with the leaf running to the right. Seen edge-on, clean glass
// disappears, so only the frame is drawn.
const leaf=(k,x,y,z,w,h,deg,colour=PAINT)=>k.frame(x,y,0,deg,()=>k.use('paint',colour,()=>k.one(()=>{
 k.box(0,-.015,z,.04,.015,z+h);k.box(w-.04,-.015,z,w,.015,z+h);k.box(.04,-.015,z,w-.04,.015,z+.04,'lr');k.box(.04,-.015,z+h-.04,w-.04,.015,z+h,'lr');k.box(.04,-.01,z+h*.5-.012,w-.04,.01,z+h*.5+.012,'lr')
 k.fine(()=>k.use('iron','#6b675e',()=>{for(const v of [z+.12,z+h-.2])k.box(-.014,-.021,v,.02,.021,v+.08,'');k.box(w-.034,-.034,z+h*.42,w-.012,.034,z+h*.42+.024,'')}),.5)})))
// Light pushed out at the foot, or hung at the foot and tipped out at the head.
const pushed=(k,x,z,w,h,y,out,foot=true,colour=PAINT)=>k.one(()=>{const l=Math.sqrt(max(.01,h*h-out*out)),zb=foot?z+h-l:z,p=(u,t)=>[x+w*u,y-out*(foot?1-t:t),zb+l*t]
 k.pane([p(.04,.05),p(.96,.05),p(.96,.95),p(.04,.95)],{tint:'#c9d4d1'});k.pane([p(.96,.05),p(.04,.05),p(.04,.95),p(.96,.95)],{tint:'#c9d4d1'})
 k.use('paint',colour,()=>{for(const [a,b] of [[p(0,0),p(1,0)],[p(1,0),p(1,1)],[p(1,1),p(0,1)],[p(0,1),p(0,0)],...w>.7?[[p(.5,0),p(.5,1)]]:[]])k.tube([a,b],.02,4)})
 k.use('iron',DARK,()=>{if(foot)k.tube([p(.5,0),[x+w*.5,y+.02,z+.02]],.007,3);else for(const u of [0,1])k.tube([p(u,1),[x+w*u,y+.03,z+h-.02]],.006,3)})})
// Later aluminium window in dark bronze: posts at the given shares of the width, a slim light along the top of some panes.
function bronze(k,x,z,w,h,y,{posts=[],top=[],v0=z-1.6,seed,cool=0,sill=true}={}){
 k.one(()=>{k.glass(x,z,x+w,z+h,{y:y+.045,type:'smoked',tint:'#6c6e70',seed,...k.behind(x,w,v0,'smoked')})
  k.use('panel',BRONZE,()=>{surround(k,x,z,w,h,y,.07,.05);const e=[0,...posts,1];k.fine(()=>{for(const s of posts)upr(k,x+w*s-.027,z+.05,x+w*s+.027,z+h-.05,y+.008,.06);for(const i of top)if(i<e.length-1)lev(k,x+w*e[i]+.03,z+h*.74-.02,x+w*e[i+1]-.03,z+h*.74+.02,y+.012,.05)})})
  if(sill)k.use('paintwall',LATER,()=>k.fine(()=>lev(k,x-.06,z-.05,x+w+.06,z+.012,y-.16,.16)))
  if(cool)k.frame(0,y+.02,0,0,()=>Fit.acWindow(k,x+w-.41,z+.05,{w:.62,h:.42,out:.44,inset:0,board:[.03,.04,.02,.03],rusty:cool>1}))})
}
// The same window under a flat arch of the given rise: the head of its frame follows the opening, posts and glass run up behind the wall.
function arched(k,x,z,w,h,rise,y,{posts=[],top=[],v0,seed}={}){
 const r=(w*w/4+rise*rise)/(2*rise),A=Math.asin(w/2/r),n=6,p=(i,d)=>{const a=-A+2*A*i/n;return [x+w/2+(r-d)*sin(a),z+h-r+(r-d)*cos(a)]},e=[0,...posts,1]
 k.one(()=>{k.glass(x,z,x+w,z+h,{y:y+.045,type:'smoked',tint:'#6c6e70',seed,...k.behind(x,w,v0,'smoked')})
  k.use('panel',BRONZE,()=>{for(const a of [x,x+w-.05])upr(k,a,z,a+.05,z+h-rise,y,.07);lev(k,x+.05,z,x+w-.05,z+.05,y,.07)
   for(let i=0;i<n;i++){const [a,b,c,d]=[p(i,0),p(i+1,0),p(i+1,.05),p(i,.05)],q=([u,v],o)=>[u,y+o,v];k.face([q(d,0),q(c,0),q(b,0),q(a,0)]);k.face([q(d,.07),q(c,.07),q(c,0),q(d,0)])}
   k.fine(()=>{for(const s of posts)upr(k,x+w*s-.024,z+.05,x+w*s+.024,z+h-.03,y+.008,.06);for(const i of top)lev(k,x+w*e[i]+.03,z+h*.72-.018,x+w*e[i+1]-.03,z+h*.72+.018,y+.012,.05)})})
  k.use('paintwall',LATER,()=>k.fine(()=>lev(k,x-.06,z-.05,x+w+.06,z+.012,y-.14,.14)))})
}
// Cloth hanging in n folds between two uprights.
const folds=(k,x0,x1,z0,z1,y,n=8,d=.03,both=false)=>k.one(()=>{for(let i=0;i<n;i++){const a=x0+(x1-x0)*i/n,b=x0+(x1-x0)*(i+1)/n,p=y+(i%2?0:d),q=y+(i%2?d:0);k.face([[a,p,z0],[b,q,z0],[b,q,z1],[a,p,z1]]);if(both)k.face([[b,q+.004,z0],[a,p+.004,z0],[a,p+.004,z1],[b,q+.004,z1]])}})
// Leaf of a room's door standing open, hinged at x,y; deg is the way it points. A panel below, two panes above that let the white wall behind shine through.
const swung=(k,x,y,z,w,h,deg)=>k.frame(x,y,z,deg,()=>k.use('paint',PAINT,()=>k.one(()=>{
 k.box(0,-.02,0,.08,.02,h,'');k.box(w-.08,-.02,0,w,.02,h,'');for(const [a,b] of [[0,.16],[.6,.7],[h-.1,h]])k.box(.08,-.02,a,w-.08,.02,b,'lr');k.box(.08,-.008,.16,w-.08,.008,.6,'lrtb')
 k.use('plastic','#bdc0b6',()=>k.box(.08,-.004,.7,w-.08,.004,h-.1,'lrtb'));k.fine(()=>{k.box(.08,-.015,1.42,w-.08,.015,1.45,'lr');k.use('chrome','#a9a79e',()=>{for(const s of [-.06,.02])k.box(w-.06,s,1.02,w-.035,s+.04,1.05,'')});k.use('iron','#6b675e',()=>{for(const v of [.2,h-.3])k.box(-.018,-.026,v,.018,.026,v+.1,'')})})})))
function downpipe(k,x,y,z0,z1,{r=.055,colour='#c9c4b8',step=3.4,back=1,n=8}={}){k.use('iron',colour,()=>k.one(()=>{k.cylinder(x,y,z0,z1,r,r,n,{caps:false});k.fine(()=>{for(let z=z0+.5;z<z1-.2;z+=step){k.cylinder(x,y,z,z+.1,r+.02,r+.02,n);k.box(x-.02,y,z+.03,x+.02,y+back*(r+.09),z+.07,'')}})}))}
const hopper=(k,x,y,z,w=.42,h=.3,colour='#b7b2a6')=>k.use('iron',colour,()=>k.one(()=>{const a=w/2,t=z+h-.05;bar(k,[[y-.12,z],[y+.1,z],[y+.13,z+h*.45],[y+.13,t],[y-.2,t],[y-.2,z+h*.45]],x-a,x+a);k.box(x-a-.025,y-.23,t,x+a+.025,y+.135,z+h,'')}))
// Cast rainwater head right under a balcony: a pale funnel with ribs round its rim, which gathers two pipes.
const funnel=(k,x,y,z)=>k.one(()=>{k.use('iron','#aaa598',()=>k.lathe([[.0001,0],[.165,0],[.175,.06],[.215,.16]],x,y,z,9));k.use('iron','#86827a',()=>k.lathe([[.215,.16],[.243,.185],[.218,.225],[.25,.255],[.228,.295],[.256,.33],[.256,.385]],x,y,z,9))})
// Ward screen of three white panels: cloth in the left and the middle one, which is taller and carries a small pediment, boards in the right one.
const screen=(k,x,y,z,turn=1)=>k.piece({},()=>k.use('paint',WHITE,()=>{
 const wing=(a,w,h,cloth)=>{const c=a+w,t=.038;for(const u of [a,c-.085])k.box(u,0,.1,u+.085,t,h);for(const [p,q] of [[.1,.25],[h*.56,h*.56+.06],[h-.1,h]])k.box(a+.085,0,p,c-.085,t,q,'lr')
  if(cloth)k.use('cloth','#dcd9cf',()=>{for(const [p,q] of [[.25,h*.56],[h*.56+.06,h-.1]])folds(k,a+.085,c-.085,p,q,.008,7,.018,true)});else{k.box(a+.085,.012,.25,c-.085,.026,h-.1,'lrtb');k.fine(()=>{for(let i=1;i<4;i++)k.box(a+.085+(w-.17)*i/4-.006,.004,.25,a+.085+(w-.17)*i/4+.006,.012,h-.1,'ktb')})}
  for(const u of [a+.02,c-.06]){k.box(u,-.2,.045,u+.04,.24,.1,'');k.fine(()=>k.use('rubber','#3b3935',()=>{for(const v of [-.18,.18])k.box(u,v,0,u+.04,v+.045,.045,'bt')}))}}
 k.frame(x-.47,y,z,7*turn,()=>wing(-.99,.98,1.67,true));k.frame(x,y,z,0,()=>{wing(-.46,.92,1.82,true);const P=[[-.5,1.8],[.5,1.8],[.5,1.86],[.25,1.93],[0,1.955],[-.25,1.93],[-.5,1.86]];k.face(P.map(([u,v])=>[u,-.012,v]));k.face(P.map(([u,v])=>[u,.05,v]).reverse());for(let i=1;i<7;i++){const [a,b]=P[i],[c,d]=P[(i+1)%7];k.face([[a,.05,b],[c,.05,d],[c,-.012,d],[a,-.012,b]])}k.face([[-.5,.05,1.8],[.5,.05,1.8],[.5,-.012,1.8],[-.5,-.012,1.8]])})
 k.frame(x+.47,y,z,-10*turn,()=>wing(.01,.98,1.64,false))}))
// Small round table with what a patient wants at hand: flask, glass, book.
const table=(k,x,y,z,n)=>k.piece({},()=>{k.use('paint','#d8d3c6',()=>{k.lathe([[.0001,.63],[.29,.63],[.305,.645],[.29,.66],[.0001,.66]],x,y,z,12);for(let i=0;i<3;i++){const a=n+i*2*PI/3;k.tube([[x+.25*cos(a),y+.25*sin(a),z],[x+.1*cos(a),y+.1*sin(a),z+.63]],.014,4)}})
 k.fine(()=>{k.use('plastic',n%2?'#7d8f86':'#a3483a',()=>k.lathe([[.045,0],[.045,.2],[.03,.23]],x-.1,y+.05,z+.66,7));k.use('chrome','#b5b2a8',()=>k.lathe([[.032,.23],[.032,.275],[.0001,.28]],x-.1,y+.05,z+.66,7));k.use('skin','#b9c4bf',()=>k.lathe([[.03,0],[.034,.1]],x+.08,y-.06,z+.66,6));k.frame(x+.08,y+.12,z+.66,20*n,()=>k.use('cloth','#6d4a3c',()=>k.box(-.07,-.1,0,.07,.1,.025)))})})
// Towel over a rail that runs from left to right at y,z: soft folds that deepen toward an uneven hem.
const towel=(k,x,y,z,w,front,back,colour)=>k.use('cloth',colour,()=>k.piece({},()=>k.fine(()=>{const n=4,S=[[-.03,-front],[-.035,-front*.5],[-.027,-.02],[0,.022],[.027,-.02],[.032,-back]],d=Array.from({length:n+1},()=>.026*k.rand())
 const q=(i,j)=>{const [a,b]=S[i],s=min(1,max(0,-b)/.3);return [x+w*(j/n+(.5-j/n)*.12*s),y+a-(i<3?1:-1)*d[j]*s,z+b-(i%5?0:d[n-j]*1.3)]}
 for(let i=0;i<5;i++)for(let j=0;j<n;j++){const o=v=>[v[0],v[1]+(i<2?.005:i>3?-.005:0),v[2]-(i===2||i===3?.005:0)],[A,B,C,D]=[q(i,j),q(i,j+1),q(i+1,j+1),q(i+1,j)];k.face([A,B,C,D]);k.face([o(B),o(A),o(D),o(C)])}})))
// Folding canvas chair.
const deckchair=(k,x,y,z,deg)=>k.frame(x,y,z,deg,()=>k.piece({},()=>{k.use('varnish','#8a6440',()=>{for(const s of [-.29,.29]){k.tube([[s,-.55,.03],[s,.5,.95]],.018,4);k.tube([[s*.93,.45,.03],[s*.93,-.42,.42]],.018,4);k.tube([[s,-.42,.5],[s,.28,.55]],.02,4)}for(const [a,b] of [[-.42,.42],[.5,.95],[.45,.05],[-.55,.04]])k.tube([[-.3,a,b],[.3,a,b]],.016,4)})
 k.use('cloth','#b9a98a',()=>{const p=[[-.42,.42],[-.2,.24],[.05,.3],[.3,.6],[.5,.94]];for(let i=0;i<4;i++){const [a,b]=p[i],[c,d]=p[i+1];k.face([[-.26,a,b],[.26,a,b],[.26,c,d],[-.26,c,d]]);k.face([[.26,a,b-.008],[-.26,a,b-.008],[-.26,c,d-.008],[.26,c,d-.008]])}})}))

// ================================================================ 1954-55: the concrete frame, storey by storey
// Section of the tapering brackets under the balconies, drawn from the top front corner; q holds it back under its plaster.
// The one in the end wall (n=0) heads the side openings with a very flat gable; above the base, where no fin stands, it runs level.
const bracket=(z,n,q=0)=>{const e=z<L[2]+.1?0:1;return n?[[BACK-q,z+CE],[BACK-q,z+q],[-37.05,z-.19+q],[WALL+q,z-.19+q],[WALL+q,z+CE]]:[[-38.12+q,z+CE],[-38.12+q,z-.135*e+q],[-37.51,z-.02*e+q],[COL,z-HP+q],[WALL+q,z-HP+q],[WALL+q,z+CE]]}
function frame({Kit,engine,detail}){
 const k=new Kit({name:'south wing frame',seed:41,detail,style:'grow',painted:[1954]}),B=i=>.03+.1*i,r=()=>k.rand()*.02
 k.mat('concrete',CON)
 const post=(x0,y0,x1,y1,z0,z1,b,bars=true)=>{k.piece({birth:b},()=>k.box(x0,y0,z0,x1,y1,z1,bars&&z0>7.2?'bt':'b'))
  // starter bars wait above the floor for the next lift
  if(bars)k.use('rust','#6b4a38',()=>k.fine(()=>k.piece({birth:b+.045},()=>{for(const x of [x0+.06,x1-.06])for(const y of [y0+.06,y1-.06])k.box(x-.011,y-.011,z1,x+.011,y+.011,z1+.95,'bt')}),.6))}
 k.piece({birth:0},()=>k.prism(LEFT,6.9,7.12));k.piece({birth:.012},()=>k.prism([[XT+.03,-36.6],[XN-.03,-36.6],...TOWER.slice(2)],6.9,7.12))
 const inner=[25,28.7,32.5,36.1,39.7,43,46.2].flatMap(x=>[-35.2,-30,...(x<27?[]:[-24.6]),RCOL(x)].map(y=>[x,y]))
 const stair=[[47,-35.3],[53.9,-35.3],[47,-30.4],[53.9,-30.4],[47.7,-18],[53.9,-18],[47.7,-12.2],[53.9,-12.2]]
 const LT=[7.12,11.2,...HEAD.map(h=>h+.06),36.05]
 for(let i=0;i<9;i++){
  const b=B(i),z0=i?L[i]+FL:7.12,e=L[i+1],z1=i<7?e+CE:e,t0=i?LT[i]+.15:7.12,t1=LT[i+1]
  // lift shaft and stair well climb a storey ahead of the floors
  if(i<8)k.piece({birth:max(.015,b-.07)},()=>{for(const [a,c,d,e] of [[48.2,-21.2,53.4,-21],[48.2,-14.8,53.4,-14.6],[48.2,-21,48.4,-14.8],[53.2,-21,53.4,-14.8],[50.7,-21,50.9,-14.8]])k.box(a,c,i?LT[i]:7,d,e,LT[i+1],'b')})
  if(i<8){
   if(i<7)for(const [a,c] of CX)post(a+.012,COL+.012,c-.012,-35.66,z0,z1,b+r(),i<6)
   for(const [x,y] of inner)post(x-.17,y-.17,x+.17,y+.17,z0,z1,b+r(),i<7)
   // beams along the column lines, then the slab: balconies are cantilevered 2.7 m beyond their columns on tapering brackets
   for(const x of [25,32.5,39.7,46.2])k.piece({birth:b+.03+r()},()=>k.box(x-.14,-35.3,z1-.42,x+.14,RCOL(x),z1,'t'))
   k.piece({birth:b+.035},()=>k.box(X0+.05,-35.4,z1-.2,XT-.05,-35.12,z1,'t'))
   if(i>0&&i<7){CX.forEach(([a,c],n)=>k.piece({birth:b+.038+r()},()=>bar(k,bracket(e,n,.012),n?a+.152:a+.012,n?c-.152:c-.012,{skip:n?[3,4]:[4,5]})))
    ;[[X0+.012,FX[2]],[FX[2],FX[4]],[FX[4],XT]].forEach(([a,c],n)=>k.piece({birth:b+.05+n*.008},()=>{k.box(a,EDGE+.012,e+.03,c,BACK-.012,e+TH,n?'l':'');k.box(a,PARA+.012,e+TH,c,BACK-.012,e+FL-.012,n?'lb':'b');k.box(a,BACK-.012,e+CE+.012,c,-35.6,e+FL-.012,n?'lkf':'kf')}))}
   k.piece({birth:b+.055},()=>k.prism(LEFT,z1+(i<7?.012:0),i<7?e+FL-.012:e+.3,{bottom:true}))
   if(i===7)k.piece({birth:b+.06},()=>{bar(k,[[-37.035,34.582],[-35.65,34.727],[-35.65,34.78],[-37.035,34.597]],24.485,XT);k.box(X0+.012,-36.138,34.712,XT,WALL,35.6,'')})
  }
  // stair tower: corner posts from the ground, piers between the windows from the porch roof up
  const p=(x0,x1)=>post(x0+.012,TF+.012,x1-.012,-39.76,i?LT[i]:7.12,t1,b+r(),false);p(FT[0],FT[0]+(i?.2:.46));p(FT[3]-(i?0:.26),XN);if(i){p(FT[1],FT[1]+.2);p(FT[2],FT[2]+.2)}
  for(const [x,y] of stair)post(x-.17,y-.17,x+.17,y+.17,t0,t1,b+r(),i<8)
  if(i<8)k.piece({birth:b+.05},()=>k.box(FT[0]+.2,-39.93,i?t1-.04:t1+.02,FT[3],-39.76,t1+.15,'lr'));k.piece({birth:b+.06},()=>k.prism(TOWER,t1,t1+.15,{bottom:true}))
 }
 return k.build(engine)
}
// One storey of formwork: props, bearers, joists and edge boards. It is carried up floor by floor as the frame grows. The row
// under the ledge of the balconies is a set of its own, as the ledge lies lower than the floor behind it.
function props({Kit,engine,detail},ledge){
 const k=new Kit({name:ledge?'south wing ledge formwork':'south wing formwork',seed:ledge?50:42,detail,style:'pop'}),W=21.4,H=ledge?3.24:3.26,Y=ledge?[-38.7]:[-37.6,-36.3,-34.8,-33.3,-31.8,-30.3],[y0,y1]=ledge?[-39.02,-38.12]:[-38.15,-30],e=ledge?-39.2:-38.36
 k.mat('timber','#94856c')
 Y.forEach((y,j)=>{for(let i=0;i<=14;i++){const x=.2+i*1.5;k.piece({birth:.02*i+.05*j},()=>{k.box(x-.045,y-.045,0,x+.045,y+.045,H-.24,'bt');if(i%4===1&&j<5)k.tube([[x,y+.06,.2],[x+1.5,y+.06,H-.5]],.03,4);k.fine(()=>k.box(x-.09,y-.06,0,x+.09,y+.06,.04))})}k.piece({birth:.3+.05*j},()=>k.box(0,y-.04,H-.24,W,y+.04,H-.1,''))})
 for(let i=0;i<=42;i++)k.piece({birth:.4+.01*i},()=>k.box(i*.51-.03,y0,H-.1,i*.51+.03,y1,H,''))
 k.use('timber','#7f7058',()=>{k.piece({birth:.9},()=>{k.box(-.05,e,H-(ledge?.06:.5),W,e+.08,H+.2,'');for(let x=.4;x<W;x+=1.2)k.fine(()=>k.box(x-.035,e-.06,H-.2,x+.035,e,H+.24,''))})})
 return k.build(engine,{probe:false})
}

// ================================================================ 1955-56: plaster, balconies, windows, entrance. All of this is still there
function skin(ctx,ajar){
 const {Kit,engine,detail}=ctx,k=new Kit({name:'south wing',seed:43,detail,style:'grow',painted:COATS}),b=(i,q)=>min(.985,.01+.078*i+.36*q)
 galleries(k,b);base(k,b,ajar);tower(k,b,ajar);terrace(k,b);porch(k,b,ctx);rear(k,b)
 return k.build(engine)
}
function galleries(k,b){
 const parts=[[X0,FX[2]],[FX[2],FX[4]],[FX[4],XT]]
 for(let g=2;g<8;g++)shaded(k,inside(g),()=>{
  // a thin ledge runs below and in front of the balcony wall; seen from the street the ceiling steps up behind it
  const z=L[g],f=z+TH+.012,fl=z+FL,ce=z+CE,top=z+1.19,s=b(g-1,0)
  parts.forEach(([a,c],n)=>k.piece({birth:s+n*.012},()=>{
   k.use('paintwall',PLASTER,()=>{k.face([[a,EDGE,z],[c,EDGE,z],[c,EDGE,f-.02],[a,EDGE,f-.02]]);k.face([[a,EDGE,f-.02],[c,EDGE,f-.02],[c,EDGE+.02,f],[a,EDGE+.02,f]]);k.face([[a,EDGE+.02,f],[c,EDGE+.02,f],[c,PARA+.02,f],[a,PARA+.02,f]])
    k.face([[c,BACK,z],[a,BACK,z],[a,BACK,ce],[c,BACK,ce]]);if(!n)k.face([[a,-38.12,z],[a,EDGE,z],[a,EDGE,f-.02],[a,EDGE+.02,f],[a,-38.12,f]])})
   k.use('paintwall',SOFFIT,()=>{for(const [y0,y1,h] of [[EDGE,-39.03,z],[-39.005,BACK,z],[BACK,WALL,ce]])under(k,a,y0,c,y1,h)});k.use('stucco','#8b867a',()=>under(k,a,-39.03,c,-39.005,z+.014)) // with a drip groove near the edge
   k.use('mosaic',TILE,()=>k.face([[a,BACK,fl],[c,BACK,fl],[c,WALL,fl],[a,WALL,fl]]))
   // gutter along the parapet, dark skirtings
   k.fine(()=>{k.use('polished','#8f8574',()=>{k.face([[a,BACK+.05,fl+.004],[c,BACK+.05,fl+.004],[c,BACK+.24,fl+.004],[a,BACK+.24,fl+.004]]);k.box(a,WALL-.016,fl,c,WALL,fl+.13,'klrb')});k.use('polished','#6d6456',()=>k.face([[a,BACK+.1,fl+.008],[c,BACK+.1,fl+.008],[c,BACK+.19,fl+.008],[a,BACK+.19,fl+.008]]))})}))
  k.mat('paintwall',PLASTER)
  CX.forEach(([a,c],n)=>k.piece({birth:s+.02},()=>{k.use('paintwall',SOFFIT,()=>bar(k,bracket(z,n),n?a+.14:a,n?c-.14:c,{ends:n?'lr':'r',skip:n?[0,3,4]:[4,5]}));if(!n)k.face(bracket(z,0).map(q=>[a,...q]).reverse())}))
  if(g<7)CX.forEach(([a,c],n)=>k.piece({birth:s+.03+n*.01},()=>pier(k,a,COL,c,WALL,n?fl:ce,L[g+1]+(n?CE:-HP))))
  // dividing fins; on the roof terrace they end as stubs above the coping
  FX.forEach((x,n)=>k.piece({birth:s+.05+n*.008},()=>{const w=n?.13:.14;if(g<7)pier(k,x,FIN,x+w,-38.12,f,L[g+1]);else pier(k,x,FIN,x+w,-38.12,f,z+1.7,{back:true,top:true})}))
  for(let n=0;n<6;n++){const a=FX[n]+(n?.13:.14),c=n<5?FX[n+1]:XT
   k.piece({birth:s+.1+n*.01},()=>{k.box(a,PARA,f,c,BACK,top,'blrt');k.use('paintwall',WHITE,()=>cope(k,PARA-.05,BACK+.05,top,top+.1,a,c,{ends:''}))
    k.fine(()=>k.use('polished','#8f8574',()=>k.box(FX[n],BACK,fl,c,BACK+.014,fl+.13,'flrb'))) // dark skirting on its inner side
    k.fine(()=>{k.use('iron','#8f8b80',()=>k.tube([[c-.5,PARA+.02,f+.09],[c-.5,PARA-.15,f+.07]],.032,6));k.use('flat','#2b2926',()=>k.face([0,1,2,3,4,5].map(i=>[c-.5+.027*cos(i*PI/3),PARA-.14,f+.071+.027*sin(i*PI/3)])))})})}
  k.piece({birth:s+.1},()=>{const y=g<7?COL:WALL;k.box(X0,-38.12,ce,X0+.1,y,top,'bfkt');k.use('paintwall',WHITE,()=>k.side(X0,y,X0,-38.12,0,Q=>cope(k,-.02,.15,top,top+.1,0,Q+.07,{ends:'r'})))})
  if(g===7)return
  // room fronts: four lights under the ceiling, double doors under the middle pair
  const ceil=L[g+1]+CE,h0=L[g+1]-.47,o=ROOMS.flatMap(x=>[{x,z:h0,w:2.56,h:.65},{x:x+.62,z:fl+.01,w:1.32,h:h0-fl-.04}])
  for(let n=0;n<3;n++){const a=n?ROOMS[2*n]-.4:X0+.1,c=n<2?ROOMS[2*n+2]-.4:XT;k.piece({birth:s+.12+n*.015},()=>k.wall(a,fl,c,ceil,o.filter(q=>q.x>a&&q.x<c),{y:WALL,depth:.14}))}
  ROOMS.forEach((x,n)=>{
   k.piece({birth:b(g-1,.42)+n*.01,style:'show'},()=>{
    const type=(n*3+g*5)%7<5?'lobby':'ward';steel(k,x,h0,2.56,.65,WALL+.07,{cols:4,transom:0,v0:fl,type,tint:'#6d7774'});const q=x+.62,H=h0-fl-.04,w=.66,y=WALL+.06
    k.glass(q,fl+.01,q+1.32,fl+.01+H,{y:y+.03,type,tint:'#5a6460',v0:fl,u0:x-.7})
    k.use('paint',PAINT,()=>{for(const s of [0,1]){const a=q+s*w;if(g<7&&AJAR[g][n][s])continue;surround(k,a+.008,fl+.02,w-.016,H-.02,y,.05,.058);lev(k,a+.066,fl+.078,a+w-.066,fl+.62,y+.012,.035);k.fine(()=>{lev(k,a+.066,fl+1.3,a+w-.066,fl+1.325,y+.01,.03);k.box(a+(s?.03:w-.05),y-.05,fl+1.02,a+(s?.05:w-.03),y,fl+1.14,'k')})}})})
   if(n%2===0)k.piece({birth:b(g-1,.55)},()=>{k.use('iron','#8b877c',()=>k.cylinder(x+1.28,-36.25,ceil-.045,ceil+.02,.135,.135,12));k.use('glow','#efe6cf',()=>k.lathe([[.0001,0],[.06,.008],[.1,.04],[.115,.09]],x+1.28,-36.25,ceil-.12,12))})})
 })
 // pairs of rainwater pipes in the corner beside each column, with a hopper under every balcony
 for(const x of [31.76,38.98,45.94])for(const d of [0,.22])k.piece({birth:.6+.2*d,style:'drop'},()=>downpipe(k,x+d,-35.86,7.2,L[7]+.1))
 for(const x of [31.87,39.09,46.05])for(let g=2;g<8;g++)k.piece({birth:b(g-1,.5),style:'show'},()=>funnel(k,x,-35.975,L[g]+CE-.387))
}
function base(k,b,ajar){
 const O=[...LOW,{x:33.4,z:7.1,w:2.04,h:3.3,depth:.2}]
 k.mat('paintwall',PLASTER);const cuts=[X0,28.6,32.6,36.2,39.7,43.2,XT],top=L[2]+CE
 for(let i=0;i<6;i++)for(const [z0,z1,j] of [[6.9,11.1,0],[11.1,top,1]])k.piece({birth:b(j,.03)+i*.008},()=>k.wall(cuts[i],z0,cuts[i+1],z1,O.filter(o=>o.x>cuts[i]&&o.x<cuts[i+1]&&o.z>z0-.1&&o.z<z1),{y:WALL,depth:.17}))
 k.piece({birth:b(0,.05)},()=>CX.forEach(([a,c],n)=>pier(k,a,COL,c,WALL,6.9,L[2]+(n?CE:-HP))))
 for(const [i,o] of LOW.entries())k.piece({birth:b(o.z>11?1:0,.45),style:'show'},()=>{
  // upper row: two casements under a light that tips out at the head; lower row: casements over a pair pushed out at the foot
  const y=WALL+.13,up=o.z>11,q=up?.64:.31,s=o.h*q,out=.36+.1*k.rand();steel(k,o.x,o.z,o.w,o.h,y,{cols:2,transom:q,v0:o.z-1.1,rim:true});k.use('paintwall',WHITE,()=>bar(k,[[WALL-.13,o.z-.08],[WALL+.09,o.z-.08],[WALL+.09,o.z+.03],[WALL-.11,o.z+.004],[WALL-.13,o.z-.012]],o.x-.07,o.x+o.w+.07))
  if(up){if(o.x<44)ajar.push(n=>pushed(n,o.x+.05,o.z+s+.03,o.w-.1,o.h-s-.08,y-.01,out,false));if(o.x<33)ajar.push(n=>leaf(n,o.x+.03,y-.02,o.z+.05,.6,s-.08,-22))}
  else{k.use('paint',WHITE,()=>k.box(o.x+.02,y-.03,o.z+s-.04,o.x+o.w-.02,y+.02,o.z+s+.035,'k'));ajar.push(n=>{for(const d of [.05,o.w/2+.01])pushed(n,o.x+d,o.z+.05,o.w/2-.06,s-.1,y-.02,out*.8)})}
  // right-hand leaves folded back flat against the wall
  if(up&&o.x<44||!up&&o.x>36)ajar.push(n=>{const z=up?o.z+.05:o.z+s+.06,h=up?s-.08:o.h-s-.11;leaf(n,o.x+o.w+.01,WALL-.045,z,.6,h,-2);n.use('iron',DARK,()=>{for(const u of [.18,.82])n.box(o.x+o.w+.53,WALL-.075,z+h*u-.03,o.x+o.w+.58,WALL-.06,z+h*u+.03,'k')})})})
 // tall dark doors with four small square lights, a hooded lamp above
 k.piece({birth:b(0,.6),style:'show'},()=>{const x=33.4,y=WALL+.1;k.use('varnish','#4a3324',()=>{for(const s of [0,1]){const a=x+.05+s*.97;k.box(a,y,7.13,a+.96,y+.05,10.34,'kb');k.fine(()=>{for(const [u,z,w,h] of [[.1,7.25,.34,1.05],[.52,7.25,.34,1.05],[.1,8.42,.34,.7],[.52,8.42,.34,.7]])k.box(a+u,y-.012,z,a+u+w,y,z+h,'k')})}k.box(x,y-.03,7.1,x+.05,y+.05,10.4);k.box(x+1.99,y-.03,7.1,x+2.04,y+.05,10.4);k.box(x+.05,y-.03,10.34,x+1.99,y+.05,10.4,'lr')})
  for(const a of [x+.62,x+1.12])for(const z of [9.3,9.78])k.glass(a,z,a+.3,z+.32,{y:y-.004,type:'clear',v0:7});k.use('gold','#a98a4a',()=>{for(const a of [x+.95,x+1.07])k.box(a,y-.05,8.15,a+.025,y,8.42)})
  k.use('iron','#5a5d58',()=>{k.tube([[x+1.02,WALL,10.95],[x+1.02,WALL-.35,11.1],[x+1.02,WALL-.62,11.02],[x+1.02,WALL-.66,10.86]],.018,6);k.lathe([[.2,0],[.18,.05],[.06,.13],[.04,.2]],x+1.02,WALL-.66,10.68,12)});k.use('glow','#f0e6cc',()=>k.lathe([[.0001,-.07],[.06,-.05],[.075,.02]],x+1.02,WALL-.66,10.7,8));k.lamp(x+1.02,WALL-.7,10.6,{power:.3,radius:4.2})
  k.use('rubber','#4b4741',()=>k.box(x+.3,WALL-1.05,7.17,x+1.75,WALL-.25,7.226))
  // letter plate, keyhole, kicking plates, bell push, stone step
  k.fine(()=>{k.use('gold','#a98a4a',()=>{k.box(x+.34,y-.028,8.22,x+.68,y,8.31,'k');k.box(x+.31,y-.019,8.19,x+.71,y,8.34,'k');for(const a of [x+.15,x+1.12])k.box(a,y-.008,7.16,a+.76,y,7.3,'k');k.box(x-.33,WALL-.02,8.3,x-.21,WALL,8.48,'k')});k.use('plastic','#e4dfd0',()=>k.box(x-.29,WALL-.03,8.37,x-.25,WALL-.02,8.41,'k'))})
  k.use('granite','#9a9488',()=>k.box(x-.08,WALL-.2,7.12,x+2.12,WALL+.12,7.215,'bk'))})
 // paved strip along the foot of the wall; planting beds of split-faced bricks between the columns
 k.piece({birth:b(0,.02)},()=>k.use('concrete','#8d877c',()=>{for(const [a,c] of [[25,31.9],[31.915,38.9],[38.915,46.28]])k.box(a,-37.4,7.02,c,WALL,7.18,'bk')}))
 for(const [a,c,free] of [[25.25,32.25],[36,39.45,1],[40,46.28]])k.piece({birth:b(0,.75)},()=>{k.use('stucco','#d9d3c6',()=>k.box(a,COL+.02,7.15,c,COL+.22,7.71,free?'br':'blr'));k.use('ground','#5b4a38',()=>flat(k,a,COL+.22,c,WALL,7.64));if(free)k.use('stucco','#d9d3c6',()=>k.box(a,COL+.22,7.15,a+.2,WALL,7.71,'bk'))
  k.fine(()=>{const brick=(...v)=>k.use('granite',['#a99d89','#9d917e','#b4a995'][floor(k.rand()*3)],()=>k.box(...v))
   for(let j=0;j<5;j++){const z0=7.2+j*.101+.007,z1=z0+.087;for(let x=a-(j%2)*.12;x<c;x+=.24){const p=max(a,x)+.007,q=min(c,x+.24)-.007;if(q-p>.03)brick(p,COL-.004-.026*k.rand(),z0,q,COL+.02,z1,'k')}
    if(free)for(let y=COL+.02+(j%2)*.12;y<WALL-.05;y+=.24)brick(a-.004-.026*k.rand(),y,z0,a+.01,min(WALL,y+.226),z1,'r')}})})
}
const VENTS=a=>[0,1,2,3].map(i=>({x:a+.19+i*.51,z:35.82,w:.325,h:.555}))
function tower(k,b,ajar){
 const sl=HEAD.map(h=>h-2.02),low=11.2,W=[0,1,2].map(i=>[FT[i]+.2,FT[i+1]])
 k.mat('paintwall',PLASTER)
 // plain side walls. The left one looks into the balconies through one high window on each floor; behind them it stands a step above the roof of the rooms
 k.side(XT,WALL,XT,-39.72,0,Q=>{for(let j=0;j<8;j++){const z0=j?L[j+1]+CE:low,z1=j<7?L[j+2]+CE:TT-.12;if(j===6){k.piece({birth:b(7,.03)},()=>{const a=WALL-DEPTH[4][1];k.wall(0,z0,Q,TT-.12,[],{});lining(k,0,z0,Q,TT-.12);k.wall(a,35.26,0,TT-.12,[],{});lining(k,a,36.2,0,TT-.12)});break}
  const o=j&&j<6?[{x:.67,z:z1-1.12,w:1.76,h:.98}]:[];k.piece({birth:b(j+1,.03)},()=>{k.wall(0,z0,Q,z1,o,{depth:.14});lining(k,0,z0,Q,z1,o)});if(o[0])k.piece({birth:b(j+1,.45),style:'show'},()=>steel(k,.67,o[0].z,1.76,.98,.07,{cols:3,transom:0,v0:z0,type:'lobby',tint:'#6d7774'}))}})
 k.side(XN,-39.72,XN,-11.8,0,Q=>{for(let j=0;j<8;j++){const z0=j?HEAD[j-1]+.1:low-.02,z1=j<7?HEAD[j]+.1:TT-.12,o=j<7?[8.4,15.8,22.4].map(x=>({x,z:z1-1.75,w:1.2,h:1.45})):[];k.piece({birth:b(j+1,.03)},()=>{k.wall(0,z0,Q,z1,o,{depth:.12});if(j===7)lining(k,0,36.2,Q,z1)});for(const q of o)k.piece({birth:b(j+1,.45),style:'show'},()=>{steel(k,q.x,q.z,q.w,q.h,.06,{cols:2,v0:z0});k.use('paintwall',WHITE,()=>k.box(q.x-.06,-.09,q.z-.07,q.x+q.w+.06,.06,q.z+.012,'k'))})}
  k.piece({birth:b(0,.05)},()=>k.wall(3.07,6.9,Q,low-.02,[],{}))})
 // front: four piers carried from the porch roof to the top; panels and windows lie .35 m back between them, each window under a flat hood
 FT.forEach((x,n)=>{for(let j=0;j<8;j++)k.piece({birth:b(j+1,.06)+n*.006},()=>pier(k,x,TF,x+.2,-39.72,j?HEAD[j-1]:low,j<7?HEAD[j]:TT-.12))})
 k.piece({birth:b(0,.05)},()=>{for(const [a,c] of [[XT,XT+.46],[XN-.46,XN]])pier(k,a,TF,c,TF+.46,6.95,low,{back:true});k.box(XT,TF,low-.02,XN,TF+.5,low+.42,'')})
 W.forEach(([a,c],n)=>{
  for(let j=0;j<7;j++){const z=sl[j],h=HEAD[j]-z,z0=j?HEAD[j-1]+.13:low+.4,y=TP+.04,x=a+TX,q=TW/3
   k.piece({birth:b(j+1,.1)+n*.006},()=>{k.wall(a,z0,c,HEAD[j]+.03,[{x,z,w:TW,h:h+.015}],{y:TP-.02,depth:.12});k.use('paintwall',WHITE,()=>{bar(k,[[-40.14,z-.07],[-39.88,z-.07],[-39.88,z+.03],[-40.12,z+.004],[-40.14,z-.012]],a,c,{ends:'',skip:[1]});k.box(a,-40.2,HEAD[j],c,-39.72,HEAD[j]+.14,'klrb');k.use('paintwall',SHADE,()=>under(k,a,-40.2,c,-39.72,HEAD[j]))})})
   k.piece({birth:b(j+1,.48)+n*.01,style:'show'},()=>{steel(k,x,z,TW,h,y,{cols:3,transom:.64,v0:z-.9,rim:true});const r=k.rand()
    if(r<.4)ajar.push(o=>leaf(o,x+.03,y-.03,z+.05,q-.04,h*.64-.08,-88));if(r>.3)ajar.push(o=>leaf(o,x+TW-.03,y-.03,z+.05,q-.04,h*.64-.08,-66));if(r>.45)ajar.push(o=>pushed(o,x+q+.02,z+h*.64+.03,q-.04,h*.36-.07,y-.01,.24))})}
  // loft vents under the roof; lined on the inside, where the roof lies lower than the coping
  k.piece({birth:b(8,.15)},()=>{const o=VENTS(a),y=TP;k.wall(a,HEAD[6]+.13,c,TT-.12,o,{y,depth:.12});lining(k,a,36.2,c,TT-.12,[],-39.74);k.use('iron','#1f2223',()=>{for(const q of o){k.face([[q.x,y+.11,q.z],[q.x+q.w,y+.11,q.z],[q.x+q.w,y+.11,q.z+q.h],[q.x,y+.11,q.z+q.h]]);k.use('iron','#34383a',()=>k.fine(()=>{for(let i=1;i<6;i++)k.box(q.x,y+.045,q.z+i*.093-.008,q.x+q.w,y+.09,q.z+i*.093+.008,'klr')}))}})})})
 // coping: a slab along the street, narrower round the other sides. On the left it is deeper and turns with the wall at the recess
 k.piece({birth:b(8,.2)},()=>k.use('paintwall',WHITE,()=>{k.box(XT,TF,TT-.12,XN,-39.72,TT,'b');k.use('paintwall',SHADE,()=>under(k,XT,TF,XN,-39.72,TT-.12));k.sweep([[-.2,.24],[-.2,0],[.035,0],[.035,.24],[-.2,.24]],[DEPTH[5],DEPTH[4],[XT,DEPTH[4][1]],[XT,-39.72]],TT-.24);k.box(XN-.2,-39.72,TT-.12,XN,-11.8,TT,'f');k.box(DEPTH[5][0]+.2,-12,TT-.12,XN-.2,-11.8,TT,'blr')}))
 k.piece({birth:b(8,.1)},()=>{k.use('gravel','#8d877b',()=>k.prism(TOWER,36.2,36.23,{sides:false}));Roof.feltLaps(k,[[XT+.24,-39.66],[XN-.24,-39.66],[XN-.24,-36.6],[XT+.24,-36.6]],36.23,{w:1.05,colour:'#97917f',bead:'#5f5b50',patches:1});Roof.outlet(k,53.2,-39.2,36.235)})
 // lightning conductor down the right-hand edge
 k.piece({birth:.9,style:'drop'},()=>k.fine(()=>{const x=XN-.07,y=TF-.022;k.use('rust','#7d5b40',()=>{k.tube([[x,-39.6,TT+.5],[x,-39.6,TT+.03],[x,y,TT+.025],[x,y,TT-.02],[x,y,12]],.011,4);k.lathe([[.012,0],[.012,.5],[.0001,.62]],x,-39.6,TT+.45,5)});k.use('iron','#8b8981',()=>{for(let z=13;z<TT;z+=1.7)k.box(x-.03,y-.016,z,x+.03,TF,z+.03,'k')})}))
}
function terrace(k,b){
 // the storey set back behind the roof terrace, under a thin canopy; above it the roof edge with its own slender coping
 const f=L[7]+FL,top=35.62,G=[27.1,34.5,41.95],w=3.4,z=31.95,h=2.1
 k.mat('paintwall',PLASTER)
 ;[[X0,32.4],[32.4,39.8],[39.8,XT]].forEach(([a,c],n)=>k.piece({birth:b(7,.05)+n*.015},()=>k.wall(a,f,c,34.76,[{x:G[n],z,w,h}],{y:WALL,depth:.16})))
 G.forEach((x,n)=>k.piece({birth:b(7,.45)+n*.02,style:'show'},()=>{steel(k,x,z,w,h,WALL+.08,{cols:6,transom:.72,t:.06,v0:f,rows:2});k.use('paint',WHITE,()=>{for(let i=1;i<3;i++)upr(k,x+w*i/3-.04,z,x+w*i/3+.04,z+h,WALL+.05,.08)});k.use('paintwall',WHITE,()=>k.box(x-.07,WALL-.11,z-.08,x+w+.07,WALL+.08,z+.012,'k'))}))
 for(let i=0;i<7;i++)k.piece({birth:b(i,.02)},()=>k.side(X0,-23.4,X0,WALL,0,Q=>{const z=i?L[i]+TH:6.9;k.wall(0,z,Q,L[i+1]+TH);lining(k,0,z,Q,L[i+1]+TH)}))
 k.piece({birth:b(7,.08)},()=>k.side(X0,-23.4,X0,WALL,0,Q=>{const o=[[.45,.5],[4.1,1.7],[7.75,.55],[11.1,.6]];const H=o.map(([x,w])=>({x,z:32.1,w,h:1.7}));k.wall(0,L[7]+TH,Q,top,H,{depth:.15});lining(k,0,L[7]+TH,Q,top,H);k.face([[Q,.2,35.24],[0,.2,35.24],[0,.2,top+.01],[Q,.2,top+.01]]);for(const [x,w] of o){steel(k,x,32.1,w,1.7,.08,{cols:w>1?4:1,v0:f});k.use('paintwall',WHITE,()=>k.box(x-.06,-.1,32.02,x+w+.06,.08,32.112,'k'))}}))
 k.piece({birth:b(8,.3),style:'show'},()=>{for(const x of [28.6,35.8,43.2]){const z=34.645;k.use('iron','#8b877c',()=>k.cylinder(x,-36.4,z-.035,z+.02,.13,.13,12));k.use('glow','#efe6cf',()=>k.lathe([[.0001,0],[.06,.008],[.1,.04],[.115,.09]],x,-36.4,z-.12,12))}})
 // canopy: a thin slab falling a little toward the street, its edge capped with dark metal and carried past the end wall
 k.piece({birth:b(8,.03)},()=>{const S=[[-37.05,34.57],[WALL+.1,34.72],[WALL+.1,34.79],[-37.05,34.607]];k.use('paintwall',SOFFIT,()=>bar(k,S,24.47,XT,{ends:'',skip:[3]}));k.use('iron','#5c5850',()=>{k.box(24.458,-37.064,34.562,XT,-37.05,34.618,'rk');bar(k,[[-37.05,34.562],[WALL+.1,34.712],[WALL+.1,34.8],[-37.05,34.618]],24.458,24.47)})})
 k.piece({birth:b(8,.05)},()=>{k.box(X0,-36.15,34.71,XT,WALL,top,'brkt');k.use('paintwall',WHITE,()=>k.sweep([[-.45,.18],[-.45,0],[.25,0],[.25,.155],[.225,.18],[-.45,.18]],[[28.7,BW],[X0,-23.4],[X0,-36.15],[XT,-36.15]],top))})
 k.piece({birth:b(8,.08)},()=>k.use('gravel','#8d877b',()=>k.prism([[X0+.02,WALL+.02],...LEFT.slice(1)],35.27,35.3,{sides:false})))
 k.piece({birth:b(8,.16)},()=>{const o={w:1.05,colour:'#97917f',bead:'#5f5b50'};Roof.feltLaps(k,[[X0+.1,WALL+.1],[XT-.08,WALL+.1],[XT-.08,-21.4],[X0+3,-21.4],[X0+.1,-23.3]],35.3,{...o,patches:3});for(const x of [27.2,38.6])Roof.outlet(k,x,-34.9,35.305,{kind:'dome'});Roof.lightningTape(k,[[28.4,-19.5],[X0+.2,-23.5],[X0+.2,-36.35],[XT-.1,-36.35]],top+.168,{rods:7})})
 // hoppers take the water of the canopy at both ends
 k.piece({birth:b(8,.3),style:'show'},()=>{downpipe(k,24.6,-35.42,30.6,34.4,{back:0,r:.062,colour:'#dcd8cd'});hopper(k,24.58,-35.42,34.3,.22,.36,'#dcd8cd');downpipe(k,XT-.25,WALL-.14,f,34.3,{back:0});hopper(k,XT-.25,WALL-.15,34.24,.4,.42)})
}
function porch(k,b,{signs}){
 const cx=45.9,dx=54,fy=-44,S=b(1,.1)
 k.mat('paintwall',PLASTER)
 // entrance wall under the tower: three tall pairs of doors between white piers
 const D=[[47,1.35],[49.05,1.7],[51.55,1.95]],y=-36.65
 k.piece({birth:b(0,.1)},()=>{k.wall(XT-.25,6.9,XN,11.2,D.map(([x,w])=>({x,z:7.1,w,h:3.35})),{y,depth:.22});k.box(XT-.25,y,6.9,XT-.05,WALL,11.2,'bfkrt')})
 D.forEach(([x,w],n)=>k.piece({birth:b(0,.5)+n*.02,style:'show'},()=>{const h=3.35;k.glass(x,7.12,x+w,7.1+h,{y:y+.16,type:'lobby',tint:'#a9b0a8',v0:7.1,u0:x-1});k.use('varnish','#4a3324',()=>{surround(k,x,7.12,w,h-.02,y+.1,.08,.07);lev(k,x+.07,9.55,x+w-.07,9.63,y+.11,.07);for(const s of [0,1]){const a=x+.07+s*(w/2-.07),q=w/2-.075;surround(k,a+.005,7.13,q,2.41,y+.12,.05,.1);lev(k,a+.1,7.23,a+q-.1,7.85,y+.13,.035);k.fine(()=>{upr(k,a+q/2-.015,7.85,a+q/2+.015,9.45,y+.135,.03)})}});k.use('gold','#a98a4a',()=>{for(const a of [x+w/2-.1,x+w/2+.075])k.box(a,y+.05,8,a+.025,y+.12,8.45)})}))
 k.piece({birth:b(1,0)},()=>k.use('paintwall',SOFFIT,()=>k.one(()=>k.face([[XT,y,11.18],[XN,y,11.18],[XN,TF+.5,11.18],[XT,TF+.5,11.18]]))))
 k.piece({birth:.01},()=>k.use('granite','#8a857b',()=>k.prism([[XT-.2,TF-.2],[XN+.008,TF-.2],[XN+.008,y],[XT-.2,y]],7,7.152)))
 // two square columns with a chequered tile foot
 for(const x of [cx+.32,dx-1.05])k.piece({birth:b(0,.12)},()=>{pier(k,x,fy+.12,x+.45,fy+.57,6.95,11.2,{back:true,c:.022});for(let r=0;r<4;r++)for(let c=0;c<4;c++)for(const [u,v,q] of [[1,0,0],[0,1,1],[1,0,2],[0,1,3]]){const s=.115;k.frame(x+.225,fy+.345,0,q*90,()=>k.use('mosaic',(r+c)%2?'#3d4844':'#d8d2c2',()=>k.box(-.23+c*s,-.237,7.1+r*s,-.23+(c+1)*s,-.22,7.1+(r+1)*s,'klrb'+(r<3?'t':''))))}})
 // beams, slab and the two-stepped planting trough
 k.piece({birth:S},()=>{const e=.02;k.box(cx,fy,11.12,cx+.28,WALL+.02,11.5,'tk');k.box(cx+.28,fy,11.12,dx,fy+.28,11.5,'tl');k.box(dx-.28,fy+.28,11.12,dx,TF,11.5,'tfk');k.box(cx+.28,-42.3,11.22,dx-.28,-42.05,11.5,'tlr');k.box(cx+.28,TF-.02,11.12,dx-.28,TF-.3,11.5,'tlr')
  k.box(cx-.09,fy-.09,11.5,dx+.09,TF,11.79,'k');k.box(cx-.09,TF,11.5,XT,WALL,11.79,'fr');k.use('paintwall',WHITE,()=>k.sweep([[-e,0],[.1+e,0],[.1+e,.06],[.1,.082],[-.4,.09]],[[cx,TF],[cx,fy],[dx,fy],[dx,TF]],11.72))})
 k.piece({birth:S+.04},()=>{const r=(o,z0,z1,c)=>k.use('paintwall',c,()=>k.sweep([[0,z0],[0,z1]],[[cx+o,TF],[cx+o,fy+o],[dx-o,fy+o],[dx-o,TF]],0,{ends:false}));r(.12,11.79,12.27,PLASTER);r(.32,12.27,12.55,'#c9c2b3')
  k.use('paintwall',WHITE,()=>{k.box(cx+.105,fy+.105,12.2,dx-.105,TF,12.27,'kb');k.sweep([[-.24,0],[.14,0],[.14,.215],[.115,.24],[-.08,.24],[-.1,.22],[-.1,.02]],[[cx+.32,TF],[cx+.32,fy+.32],[dx-.32,fy+.32],[dx-.32,TF]],12.55)});k.use('ground','#53422f',()=>flat(k,cx+.4,fy+.4,dx-.4,TF,12.68))})
 // ceiling of the porch: cover strips over the joints of its boards, four opal bowls, a drip groove along the edge; lead spouts drain the trough
 k.piece({birth:S+.06},()=>{k.fine(()=>{k.use('limewash','#dcdad4',()=>{for(let x=47.35;x<53.6;x+=1.18)k.box(x-.03,fy+.28,11.482,x+.03,-42.3,11.5,'t');for(let x=47.35;x<53.6;x+=1.18)k.box(x-.03,-42.05,11.482,x+.03,TF-.3,11.5,'t')});k.use('stucco','#8b867a',()=>{under(k,cx-.05,fy-.05,dx+.05,fy-.025,11.495);under(k,cx-.05,fy-.025,cx-.025,TF,11.495);under(k,dx+.025,fy-.025,dx+.05,TF,11.495)})
   k.use('iron','#7d796d',()=>{for(const x of [48.3,51.6])k.tube([[x,fy+.36,12.4],[x,fy+.02,12.36]],.032,6);k.tube([[cx+.36,-41.6,12.4],[cx+.02,-41.6,12.36]],.032,6)})})
  for(const [x,y] of [[48,-43],[52,-43],[48,-41.2],[52,-41.2]]){k.use('iron','#8b877c',()=>k.cylinder(x,y,11.465,11.51,.15,.15,14));k.use('glow','#efe6cf',()=>k.lathe([[.0001,0],[.07,.008],[.115,.04],[.13,.085]],x,y,11.385,14))}})
 k.piece({birth:b(1,.62),style:'show'},()=>k.frame(0,y,0,0,()=>{Fit.plaque(k,53.6,8.55,.5,.34);Fit.postBox(k,53.62,7.95)}))
 // the name in raised letters: English toward the wall, four characters read from the street corner inward
 const en=signs.text('LI SHU-FAN BLOCK',{font:'roman',weight:700,size:80,gap:.05}),street=signs.text('LI SHU FAN BLOCK',{font:'roman',weight:700,size:80,gap:.05}),ink='#3a332b'
 k.piece({birth:b(1,.62),style:'show'},()=>{k.side(cx,WALL,cx,fy,0,()=>{k.sign(en,1.47,11.18,2.7,.27,{y:-.004,depth:.035,tint:ink,edge:'#5a5146'});[...'樓芬樹李'].forEach((c,i)=>k.sign(signs.text(c,{font:'serif',weight:900,size:110}),4.98+i*.83,11.11,.4,.4,{y:-.004,depth:.035,tint:ink,edge:'#5a5146'}))})
  k.frame(0,fy,0,0,()=>k.sign(street,48.1,11.17,3.2,.29,{y:-.004,depth:.035,tint:ink,edge:'#5a5146'}))})
 // hanging lantern
 k.piece({birth:b(1,.6),style:'show'},()=>{const x=50,yy=-42.17;k.use('iron','#3b3a35',()=>{k.tube([[x,yy,11.25],[x,yy,10.98]],.014,5);k.lathe([[.05,.62],[.2,.5],[.23,.44],[.05,.68],[.03,.74]],x,yy,10.3,10);k.lathe([[.0001,-.05],[.05,0],[.14,.03],[.14,.05]],x,yy,10.28,10);for(let i=0;i<5;i++){const a=i/5*2*PI;k.tube([[x+.13*cos(a),yy+.13*sin(a),10.32],[x+.2*cos(a),yy+.2*sin(a),10.76]],.008,3)}});k.use('glow','#f3e8cb',()=>k.lathe([[.1,.04],[.13,.1],[.18,.42],[.17,.46]],x,yy,10.3,10));k.lamp(x,yy,10.4,{power:.42,radius:6.5})})
}
// Back of the wing: a straight white wall with wide windows under thin hoods, a recess with one rounded balcony to every floor,
// and the plain back of the stair tower with a single column of windows on the half-landings.
const HALF=[8.75,12.1,15.4,18.74,22.05,25.46,28.67,32.01]
function rear(k,b){
 const D=DEPTH,top=35.5,lv=L.slice(0,8),tl=[7.1,11.2,...HEAD.map(h=>h+.06)],white=(...v)=>k.use('paintwall',WHITE,()=>k.box(...v))
 const light=(x,z,w,h,cols,i,n=0)=>k.piece({birth:b(min(8,i),.42)+n*.01,style:'show'},()=>{steel(k,x,z,w,h,.09,{cols,v0:L[min(7,i)],transom:h>1.3?.7:0});white(x-.06,-.09,z-.07,x+w+.06,.09,z+.012,'k')})
 const inner=(Q,a=0)=>k.use('paintwall',PLASTER,()=>k.face([[Q,.19,35.24],[a,.19,35.24],[a,.19,top+.02],[Q,.19,top+.02]])) // the low parapet as seen from the roof
 // the splayed corner, plain from the ground to the roof
 k.side(...D[1],...D[0],0,Q=>lv.forEach((z,i)=>k.piece({birth:b(i,.04)},()=>{k.use('paintwall',PLASTER,()=>k.wall(0,i?z:6.9,Q,lv[i+1]??top));lining(k,0,i?z:6.9,Q,lv[i+1]??top)})))
 k.side(...D[2],...D[1],0,Q=>{
  lv.forEach((z,i)=>{const o=BACKWIN.map(([x,w])=>({x,z:z+1.25,w,h:1.4})),z1=lv[i+1]??top,cut=[0,3.9,7.4,11,Q]
   for(let n=0;n<4;n++){if(i<2&&n>1)continue;const q=i<3&&n>1?[]:o.slice(n,n+1);k.piece({birth:b(i,.04)+n*.005},()=>{k.use('paintwall',PLASTER,()=>k.wall(cut[n],i?z:6.9,cut[n+1],z1,q,{depth:.15}));lining(k,cut[n],i?z:6.9,cut[n+1],z1,q)});for(const e of q)light(e.x,e.z,e.w,e.h,4,i,n)
    if(n<3&&q[0])k.piece({birth:b(i,.3)+n*.01},()=>{white(cut[n]+.22,-.36,z+2.98,cut[n+1]-.14,0,z+3.08,'k');k.use('paintwall',SHADE,()=>k.fine(()=>{for(const y of [-.33,-.3])k.box(cut[n]+.24,y,z+2.972,cut[n+1]-.16,y+.012,z+2.98,'t')},.5))})}
   for(const u of cut.slice(1,4))if(i>2||u<7.5)k.piece({birth:b(i,.32)},()=>white(u-.07,-.05,i?z:7.1,u+.07,0,z1,'kbt'))})
  k.piece({birth:b(8,.12)},()=>{white(0,-.4,34.12,Q,0,34.26,'k');white(-.02,-.06,top,Q,.2,top+.09,'');inner(Q)})
  for(const [x,r] of [[12.32,.06],[.2,.05]])k.piece({birth:.72,style:'drop'},()=>downpipe(k,x,-.12,x>1?17.2:7.2,35.2,{r,colour:'#b0a591'}))})
 k.side(...D[1],...D[0],0,Q=>k.piece({birth:b(8,.12)},()=>{white(0,-.06,top,Q,.2,top+.09,'');inner(Q)}))
 // recess: a door and a window behind each balcony, whose white front is drawn round at the free corner
 k.side(...D[3],...D[2],0,Q=>lv.forEach((z,i)=>k.piece({birth:b(i,.05)},()=>{k.use('paintwall',PLASTER,()=>k.wall(0,i?z:6.9,Q,lv[i+1]??top));lining(k,0,i?z:6.9,Q,lv[i+1]??top)})))
 k.side(...D[3],...D[2],0,Q=>k.piece({birth:b(8,.12)},()=>{white(-.2,-.06,top,Q+.06,.2,top+.09,'');inner(Q,-.19)}))
 k.side(...D[4],...D[3],0,Q=>{lv.forEach((z,i)=>{const f=z+FL,o=[{x:.5,z:f,w:.9,h:2.1},{x:1.9,z:f+.95,w:1.2,h:1.15}];if(!i)o[0].z=7.132;k.piece({birth:b(i,.05)},()=>{k.use('paintwall',PLASTER,()=>k.wall(0,i?z:6.9,Q,lv[i+1]??top,o,{depth:.14}));lining(k,0,i?z:6.9,Q,lv[i+1]??top,o)});light(o[1].x,o[1].z,1.2,1.15,2,i)
   k.piece({birth:b(i,.45),style:'show'},()=>k.use('paint','#8d8f86',()=>{k.box(.5,.08,o[0].z,1.4,.13,o[0].z+2.1,'k');k.fine(()=>{for(const [h,e] of [[.15,.8],[1.1,.85]])k.box(.62,.066,o[0].z+h,1.28,.08,o[0].z+h+e,'k')})}))
   if(!i)return;const R=.75,F=-2.15,arc=[0,.25,.5,.75,1].map(t=>[Q-.02-R+R*sin(t*PI/2),F+R-R*cos(t*PI/2)]),path=[[.03,F],...arc,[Q-.02,-.02]],ring=[...path,[.03,-.02]]
   k.piece({birth:b(i,.2)},()=>{k.use('concrete','#a49c8c',()=>k.prism(ring,f-.16,f-.01,{sides:false}));k.use('paintwall',PLASTER,()=>k.prism(ring,f-.16,f-.01,{top:false,bottom:true}));k.use('paintwall',i%3===1?'#e0dac9':'#e6dfce',()=>k.stained(.55+.1*(i%3),()=>k.sweep([[0,-.24],[.02,-.24],[.02,1],[-.09,1.02],[-.09,0]],path,f),.4))})})
  k.piece({birth:b(8,.12)},()=>{const a=D[4][0]-XT;white(0,-.06,top,Q,.2,top+.09,'');inner(Q+.19);k.use('paintwall',PLASTER,()=>k.wall(0,top,a,TT-.12));lining(k,0,36.2,a,TT-.12)})}) // over its first bay the stair tower stands higher
 // stair tower: windows on the half-landings
 for(const [p,q,u,w] of [[D[6],D[5],4.92,1.02],[D[5],D[4],2.1,.8]])k.side(...p,...q,0,Q=>tl.forEach((z,i)=>{const z0=i?z:6.9,z1=tl[i+1]??TT-.12,o=HALF.filter(h=>h>=z0&&h<z1-1.4).map(h=>({x:u,z:h,w,h:1.36}));k.piece({birth:b(min(8,i),.04)},()=>{k.use('paintwall',PLASTER,()=>k.wall(0,z0,Q,z1,o,{depth:.14}));lining(k,0,z0,Q,z1,o);if(p===D[5])k.use('stucco','#aaa499',()=>k.face([[Q,0,z0],[Q,.15,z0],[Q,.15,z1],[Q,0,z1]]))});for(const e of o)light(e.x,e.z,e.w,e.h,2,i)}))
 // three lower storeys in front of the back wall, their flat roof under the first row of wide windows
 k.piece({birth:b(2,.3)},()=>{k.use('gravel','#8d877b',()=>k.prism([[25.52,-22.6],[28.7,-19.32],[37.28,-19.32],[37.28,-15.72],[25.52,-15.72]],16.86,16.98,{bottom:true}))})
 for(const [p,q,n] of [[[37.3,BW],[37.3,-15.7],1],[[37.3,-15.7],[25.5,-15.7],4],[[25.5,-15.7],[25.5,-22.55],2]])k.side(...p,...q,0,Q=>{[7.1,10.28,13.64].forEach((z,i)=>{const o=Array.from({length:n},(_,m)=>({x:Q*(m+.5)/n-.6,z:z+1.2,w:1.2,h:1.3}));k.piece({birth:b(i,.1)},()=>{k.use('paintwall',PLASTER,()=>k.wall(0,i?z:6.9,Q,[10.28,13.64,17.25][i],o,{depth:.14}));lining(k,0,i?z:6.9,Q,[10.28,13.64,17.25][i],o)});o.forEach((e,m)=>light(e.x,e.z,e.w,e.h,2,i,m))})
  k.piece({birth:b(2,.34)},()=>{white(-.04,-.05,17.25,Q+.04,.2,17.34,'');k.use('paintwall',PLASTER,()=>k.frame(Q,.18,0,180,()=>k.wall(0,16.98,Q,17.25)))})})
 // covered passage on columns between this wing and the one uphill
 k.piece({birth:b(3,.1)},()=>{k.use('paintwall',PLASTER,()=>{for(let i=0;i<7;i++)for(const y of [-13.9,-12.3])k.box(26.1+i*3.3,y,6.9,26.36+i*3.3,y+.26,13.5,'bt')})})
 k.piece({birth:b(3,.16)},()=>{k.use('concrete','#a49c8c',()=>k.box(25.9,-14.1,13.5,46.1,-12,13.68,'fklrb'));k.use('paintwall',PLASTER,()=>{k.box(25.9,-14.1,13.5,46.1,-12,13.68,'t');for(const [y,e] of [[-14.1,-14],[-12.1,-12]])k.box(25.9,y,13.68,46.1,e,14.7,'b')})}) // rendered and painted from below, bare on top
 k.piece({birth:b(3,.24)},()=>{k.use('paintwall',PLASTER,()=>{for(let i=0;i<7;i++)for(const y of [-14.09,-12.13])k.box(26.12+i*3.3,y,14.7,26.34+i*3.3,y+.12,16.52,'bt')});k.use('concrete','#a9a294',()=>k.box(25.75,-14.3,16.52,46.25,-11.85,16.68,'fklrb'));k.use('paintwall',PLASTER,()=>{k.box(25.75,-14.3,16.52,46.25,-11.85,16.68,'t');k.box(43.72,BW,13.5,45.6,-14.1,13.66,'')})})
}

// ================================================================ rails, screens, open leaves and awnings, until the balconies were closed in
// Stair and lift heads at the back of the roofs, seen in the view from the racecourse of 1958; they made way for the roof storey.
function heads({Kit,engine,detail}){
 const k=new Kit({name:'south wing roof heads',seed:51,detail,style:'grow',painted:COATS})
 // The lids are covered with lapped felt inside a white edge. Where the rain stands it is darker.
 const felt=(x0,y0,x1,y1,z,wet)=>{k.use('gravel','#8d877b',()=>k.box(x0,y0,z,x1,y1,z+.03,'b'));Roof.feltLaps(k,[[x0+.03,y0+.03],[x1-.03,y0+.03],[x1-.03,y1-.03],[x0+.03,y1-.03]],z+.03,{w:1.05,colour:'#97917f',bead:'#5f5b50',patches:1});
  for(const [u,v,a,b] of wet)k.use('gravel','#6f6a5f',()=>k.fine(()=>k.face(Array.from({length:11},(_,i)=>{const t=i/5.5*PI,q=.78+.2*sin(i*2.4+u)+.12*sin(i*4.1+v);return [u+a*q*cos(t),v+b*q*sin(t),z+.049]}))))}
 const room=(x0,y0,x1,y1,z0,z1,o,wet=[])=>{k.mat('paintwall',PLASTER);k.side(x0,y0,x1,y0,0,Q=>k.wall(0,z0,Q,z1,o,{depth:.12}));k.box(x0,y0,z0,x1,y1,z1,'fbt');k.use('paintwall',WHITE,()=>k.box(x0-.12,y0-.12,z1,x1+.12,y1+.12,z1+.13,''));felt(x0-.05,y0-.05,x1+.05,y1+.05,z1+.13,wet);for(const q of o)steel(k,x0+q.x,q.z,q.w,q.h,y0+.06,{cols:2,transom:0,v0:q.z-1.2})}
 // measured from the views of 1958 and 1960 together: long room over the stairs, a lower one toward the garden, a lean-to with vent slots before it
 const HOLE='#1b1c1c'
 // both rooms reach out over the recess at the back, where one sees their floors from below
 k.piece({birth:.1},()=>{room(46.7,-26.95,54.34,-17,36.1,38.72,[{x:1.2,z:37.3,w:.85,h:.8},{x:6,z:36.95,w:.7,h:1.2}],[[48.6,-24.9,1.5,.9],[52.3,-18.6,1.1,.8]]);under(k,46.7,-21.2,47.4,-17,36.1)})
 k.piece({birth:.16},()=>k.side(46.7,-17,46.7,-26.95,0,()=>{for(const x of [5.2,7.8]){k.use('flat',HOLE,()=>k.face([[x,-.008,37.75],[x+.55,-.008,37.75],[x+.55,-.008,38.15],[x,-.008,38.15]]));k.use('paintwall',WHITE,()=>k.box(x-.06,-.05,37.69,x+.61,0,37.75,'k'))}k.use('paintwall',WHITE,()=>k.box(3.95,-.1,36.95,9.9,0,37.03,'k'))}))
 k.piece({birth:.3},()=>{room(40,-26.6,46.68,-20,35.29,37.48,[],[[42.2,-21.5,1.6,.8]]);under(k,RE,-21.2,46.68,-20,35.29)})
 k.piece({birth:.4},()=>{k.mat('paintwall',PLASTER);const x0=40.1,x1=46.3,y0=-31.6,y1=-28.5,top=v=>37.02+(v-y0)*.085,rise=(L,a,b)=>k.face([[0,0,37],[L,0,37],[L,0,top(b)+.02],[0,0,top(a)+.02]]) // walls and posts reach into the raking roof
  k.side(x0,y0,x1,y0,0,L=>k.wall(0,35.29,L,37.04,[{x:1.5,z:35.33,w:.95,h:1.55},{x:3.6,z:35.33,w:.6,h:1.6}],{depth:.16}));k.side(x0,y1,x0,y0,0,L=>{k.wall(0,35.29,L,37,[.35,.85,1.35,1.85].map(x=>({x,z:36.35,w:.24,h:.45})),{depth:.16});rise(L,y1,y0)});k.side(x1,y1,x0,y1,0,L=>k.wall(0,35.29,L,top(y1)+.02))
  k.side(x1,y0,x1,-26.6,0,L=>{const a=y1-y0;k.wall(0,35.29,L,37);rise(L,y0,-26.6);k.face([[L,.16,35.29],[a,.16,35.29],[a,.16,top(y1)+.02],[L,.16,top(-26.6)+.02]])}) // runs on beside an open porch, where one sees its inner side
  k.use('flat',HOLE,()=>{k.face([[x0+1.4,y0+.155,35.31],[x0+4.3,y0+.155,35.31],[x0+4.3,y0+.155,36.95],[x0+1.4,y0+.155,36.95]]);k.face([[x0+.155,y1-.2,36.3],[x0+.155,y0+.2,36.3],[x0+.155,y0+.2,36.85],[x0+.155,y1-.2,36.85]])})
  {const q=(x,y,h)=>[x,y,top(y)+h],tray=(a,c,d,e,l,h)=>{k.face([q(a,c,h),q(d,c,h),q(d,e,h),q(a,e,h)]);for(const [x,y,u,v] of [[a,c,d,c],[d,c,d,e],[d,e,a,e],[a,e,a,c]])k.face([q(x,y,l),q(u,v,l),q(u,v,h),q(x,y,h)])},[a,c,d,e]=[x0-.3,y0-.35,x1+.25,-26.58]
   k.use('paintwall',WHITE,()=>{tray(a,c,d,e,0,.12);k.face([q(a,e,0),q(d,e,0),q(d,c,0),q(a,c,0)])})
   // felt laid across the fall in the same way, soiled along its lower edge
   k.use('gravel','#8d877b',()=>tray(a+.07,c+.07,d-.07,e+.05,.12,.15));k.fine(()=>{k.use('flat','#5f5b50',()=>{for(let y=c+.95;y<e-.3;y+=1.05)k.face([q(a+.1,y,.163),q(d-.1,y,.163),q(d-.1,y+.025,.163),q(a+.1,y+.025,.163)])})
    k.use('gravel','#6f6a5f',()=>{for(let i=0,x=a+.1;x<d-.7;i++){const w=.5+.45*k.rand(),h=.22+.5*k.rand();k.face([q(x,c+.09,.158),q(x+w,c+.09,.158),q(x+w*.9,c+h*.7,.158),q(x+w*.45,c+h,.158),q(x+w*.05,c+h*.6,.158)]);x+=w}})})}
  k.use('paint','#9aa09b',()=>{for(const y of [-27.7,-26.9])k.box(x0+.05,y,35.29,x0+.13,y+.08,top(y)+.02,'bt');for(const z of [35.8,36.4])k.box(x0+.06,-28.5,z,x0+.12,-26.6,z+.05,'')})})
 k.piece({birth:.44,style:'show'},()=>k.frame(40.1,-31.6,0,0,()=>{Furn.steelDoor(k,1.5,35.33,.95,1.55,{y:.06,colour:'#59635a'});k.use('paint',PAINT,()=>{for(const x of [3.6,4.15])upr(k,x,35.33,x+.05,36.93,.05,.08);lev(k,3.65,36.88,4.15,36.93,.05,.08)});swung(k,4.23,-.035,35.33,.58,1.58,-12);Fit.bulkhead(k,3.05,36.62)}))
 k.piece({birth:.5},()=>{k.box(43,-24.6,37.6,43.95,-23.7,39.4,'b');k.use('paintwall',WHITE,()=>k.box(42.9,-24.7,39.4,44.05,-23.6,39.52,''));k.use('gravel','#8d877b',()=>k.box(42.97,-24.63,39.52,43.98,-23.67,39.55,'b'))})
 k.piece({birth:.6},()=>room(27.5,-24.2,29.8,-22,35.29,36.7,[{x:.7,z:35.75,w:.8,h:.6}])) // small white room at the garden end
 k.piece({birth:.7,style:'drop'},()=>k.use('iron','#6d6f69',()=>{k.tube([[49.4,-19.2,38.4],[49.4,-19.2,41]],.03,6);for(const z of [40,40.4,40.8])k.tube([[48.7,-19.2,z],[50.1,-19.2,z]],.012,4)}))
 return k.build(engine)
}
function open(ctx,ajar){
 const {Kit,engine,detail}=ctx,k=new Kit({name:'south wing balconies',seed:44,detail,style:'pop',painted:COATS})
 const rail=(p0,p1,z,n,b,low=.42,back=0)=>{ // tube rails over the coping; at mid-bay a pair of bent stays hooks over the front and ends low on its face
  const d=[p1[0]-p0[0],p1[1]-p0[1]],l=hypot(...d),u=[d[0]/l,d[1]/l],o=[u[1],-u[0]],P=(s,out,h)=>[p0[0]+u[0]*s+o[0]*out,p0[1]+u[1]*s+o[1]*out,z+h],t=n*.17,m=back?l-back:l/2
  k.piece({birth:b},()=>k.use('paint',WHITE,()=>{for(let i=1;i<=n;i++)k.tube([P(0,0,i*.17),P(l,0,i*.17)],.019,6);for(const s of [min(.32,l*.2),l-min(.32,l*.2)])k.tube([P(s,0,0),P(s,0,t)],.016,5)
   for(const s of [m-.13,m+.13]){k.tube([P(s,-.01,t-.02),P(s,.02,t+.04),P(s,.07,t+.035),P(s,.12,t*.72),P(s,.17,t*.34),P(s,.2,.02),P(s,.185,-.12),P(s,.11,-.12-(low-.12)*.6),P(s,.07,.04-low)],.026,7)
    k.fine(()=>{const [x,y,h]=P(s,.068,-low),a=u[0]?.042:.018,c=u[0]?.018:.042;k.use('iron',low<.5?'#6b675e':'#b4afa2',()=>k.box(x-a,y-c,h,x+a,y+c,h+(low<.5?.22:.09),''))})}}))}
 for(let g=2;g<8;g++){const z=L[g]+1.29,n=g===7?3:2
  for(let i=0;i<6;i++)rail([FX[i]+.14,PARA+.05],[i<5?FX[i+1]:XT,PARA+.05],z,n,.03+.08*(g-2)+.012*i,g<7?.42:.68)
  rail([X0+.05,g<7?COL:WALL],[X0+.05,-38.12],z,n,.02+.08*(g-2),.86,.885)}
 // window leaves standing open for air
 ajar.forEach((draw,i)=>k.piece({birth:.1+.7*i/ajar.length,style:'show'},()=>draw(k)))
 // white ward screens in front of the doors
 for(let g=2;g<7;g++)shaded(k,inside(g),()=>{for(const x of g===2?[28.85,33.05,40.4]:[28.85,33.05])k.piece({birth:.5+.05*g},()=>screen(k,x+.12*sin(g*2.3+x),-37+.1*cos(g*1.7+x),L[g]+FL,(g+x|0)%2?1:-.6))})
 // the rooms behind: door leaves folded back, curtains blowing in the doorways, swinging half doors where both leaves stand open
 for(let g=2;g<7;g++)shaded(k,inside(g),()=>AJAR[g].forEach(([l,r],n)=>{const fl=L[g]+FL,q=ROOMS[n]+.62,H=L[g+1]-.47-fl-.05,y=WALL-.03
  k.piece({birth:.44+.06*g+.01*n,style:'show'},()=>{if(l)swung(k,q-.012,y,fl+.015,.655,H,-l);if(r)swung(k,q+1.332,y,fl+.015,.655,H,180+r)
   if(l&&r)k.frame(0,WALL,0,0,()=>Furn.halfDoors(k,q,fl,1.32,{y:.035,h:1.2,lift:.3,colour:'#dad7cc',open:g===4?[0,-18]:0}));else if(l||r)k.use('cloth','#d3cfc2',()=>{const a=r?q+.84:q+.06;folds(k,a,a+.42,fl+.05,fl+H-.05,WALL+.03,7,.035)})
   // lamp beside the door: opal bowl on an iron rose
   const x=ROOMS[n]+(n%2?.32:2.3),z=fl+2.02;if(n!==5){k.use('iron','#8b877c',()=>{k.lathe([[.075,0],[.075,.02]],x,WALL-.07,z+.07,10);k.box(x-.03,WALL-.1,z+.09,x+.03,WALL,z+.13,'k')});k.use('glow','#efe6cf',()=>k.lathe([[.0001,0],[.05,.008],[.085,.035],[.09,.07]],x,WALL-.07,z,10))}})}))
 // beds wheeled out into the air, long chairs, small tables, towels on the rails
 for(const [x,g,p,m,c] of [[43.7,4,1,true,'#8b9492'],[37.6,6,0,false,'#a4978a'],[35.75,3,0,true,'#93695d'],[45,2,1,true,'#7d897f']])shaded(k,inside(g),()=>k.piece({birth:.62+.03*g},()=>Furn.ironBed(k,x,-36.95,L[g]+FL+.002,{deg:90,patient:!!p,made:m,blanket:c,folded:false,chart:x>40,simple:true})))
 for(const [x,g,a] of [[35.2,2,8],[38.1,2,-14],[42.1,2,-12],[40.9,3,160],[37.4,3,12],[34.6,5,170],[43.4,5,-8],[27.4,6,15],[42,6,-168],[37.4,4,-10],[41.6,7,14],[30.6,7,-20],[38.4,7,10]])shaded(k,g<7?inside(g):()=>1,()=>k.piece({birth:.7},()=>deckchair(k,x,-37.2,L[g]+FL+.003,a)))
 for(const [x,y,g] of [[36.15,-37.3,2],[41.3,-36.7,2],[38.3,-37.35,3],[42.1,-37.5,3],[36.5,-37.6,4],[35.6,-37.5,5],[42.9,-37.5,6],[31.5,-37.4,7],[37.3,-37.2,7]])shaded(k,g<7?inside(g):()=>1,()=>k.piece({birth:.74},()=>table(k,x,y,L[g]+FL+.004,x*3)))
 for(const [i,g,u,w,c] of [[2,3,.4,.5,'#dcd9cf'],[4,4,2.3,.45,'#b9c4c4'],[3,5,2.4,.5,'#dcd9cf'],[2,6,2.35,.42,'#cfc6b0'],[4,2,.35,.5,'#dcd9cf']])k.piece({birth:.8},()=>towel(k,FX[i]+u,PARA+.05,L[g]+1.29+.36,w,.27+.03*i,.36,c))
 // a small iron fitting stands on every coping at the right-hand fin
 for(let g=2;g<7;g++)for(let i=0;i<6;i++){const x=(i<5?FX[i+1]:XT)-.1,z=L[g]+1.29;k.piece({birth:.05+.08*(g-2)+.012*i},()=>k.fine(()=>k.use('iron','#4f4c45',()=>{k.box(x-.045,PARA+.02,z,x+.045,PARA+.11,z+.02);k.box(x-.018,PARA+.045,z+.02,x+.018,PARA+.085,z+.27);k.box(x-.03,PARA+.03,z+.27,x+.03,PARA+.1,z+.31,'')})))}
 // and the balcony below the top one had been walled up, with one white window to each bay: the pattern the whole front took later
 {const g=5,z=L[g]+1.29,top=L[g+1]-.012,y=PARA-.005;for(let i=0;i<6;i++){const a=FX[i]+(i?.13:.14),c=i<5?FX[i+1]:XT,w=1.74,x=(a+c-w)/2,q=L[g]+1.7,h=top-.09-q;k.piece({birth:.956+i*.006},()=>{k.use('paintwall',PLASTER,()=>k.wall(a,z,c,top,[{x,z:q,w,h}],{y,depth:.12}));steel(k,x,q,w,h,y+.05,{cols:3,transom:.74,v0:L[g]});k.use('paintwall',WHITE,()=>k.box(x-.05,y-.07,q-.06,x+w+.05,y+.05,q+.012,'k'))})}
  k.piece({birth:.99,style:'show'},()=>k.side(X0+.04,COL,X0+.04,-38.12,0,Q=>{steel(k,0,z,Q,L[g+1]-.13-z,.035,{cols:3,transom:.7,v0:z-1.1});k.box(0,.02,L[g+1]-.13,Q,.07,L[g+1]+.02,'lrt')}))}
 return k.build(engine)
}

// By 1958 canvas ran the whole length of the roof terrace, hung from the wall and stretched to the balustrade; two years later it was gone.
function canvas({Kit,engine,detail}){
 const k=new Kit({name:'south wing canvas',seed:52,detail,style:'grow',painted:[1958]})
 for(let i=0;i<6;i++){const a=FX[i]+.2,c=(i<5?FX[i+1]:XT)-.06,n=9,S=[[WALL-.03,34.42],[-36.4,33.76],[-37.25,33.1],[-38.02,32.55]],hang=j=>32.2-.05*(j%2)
  k.piece({birth:.12*i,style:'grow'},()=>{k.use('cloth','#e9e5da',()=>{for(let q=0;q<3;q++)for(let j=0;j<n;j++){const x=a+(c-a)*j/n,w=a+(c-a)*(j+1)/n,d=u=>-.05*sin(u/n*PI)*(q<2?1:.4),e=u=>-.05*sin(u/n*PI)*(q?1:0),A=[x,S[q+1][0],S[q+1][1]+d(j)],B=[w,S[q+1][0],S[q+1][1]+d(j+1)],C=[w,S[q][0],S[q][1]+e(j+1)],D=[x,S[q][0],S[q][1]+e(j)],o=v=>[v[0],v[1]+.004,v[2]-.01];k.face([A,B,C,D]);k.face([o(B),o(A),o(D),o(C)])
     if(q===2){const f=[x,S[3][0]-.004,hang(j)],g=[w,S[3][0]-.004,hang(j+1)],h=v=>[v[0],v[1]+.01,v[2]];k.face([f,g,B,A]);k.face([h(g),h(f),h(A),h(B)])}}})
   k.use('iron','#8d8a80',()=>{for(const x of [a+.02,c-.02])k.tube(S.map(([y,z])=>[x,y,z-.03]),.013,4);k.tube([[a,S[3][0]+.01,S[3][1]-.01],[c,S[3][0]+.01,S[3][1]-.01]],.017,5);k.tube([[a+.02,S[3][0]+.02,S[3][1]],[a+.02,PARA+.05,L[7]+1.8]],.013,4)})})}
 return k.build(engine,{probe:false})
}

// ================================================================ 1967: a storey on the roof, built with the North Wing: a bar along the street and a wing at the garden end about an open
// court. The stair tower was carried up at the back at the same time. Plan and heights: rear view of about 1967-70, street views and air views of today.
const AF=-36.42,AZ=[35.2,36.38,37.58,37.6],AO=[[24.95,31.35],[31.95,38.85],[39.4,42.6],[43.05,46.4],[46.95,53.35]] // its front wall; foot, sill, head and ceiling; openings to the street
const CB=-28.6,CX1=32,CW=[[33.4,35.45],[36.9,39.05],[40.1,42.26],[43.29,45.39]]                                       // back of the bar, inner side of the wing; later windows of the court
// How high the cased edge of each old slab stands since the balconies were closed: a low parapet over the base, above it a hand's breadth more than the slab.
const RIM=g=>g===2?.95:.3
const drip=[[0,-.02],[.05,.02],[.05,.1],[-.2,.12],[-.2,-.6]]
function attic({Kit,engine,detail}){
 const k=new Kit({name:'south wing roof storey',seed:53,detail,style:'grow',painted:COATS.slice(1)}),[z0,z1,zh,z2]=AZ,X=X0-.26,[x0,x1,y0,y1,zt]=RT
 const strip=(a,z,w,h,y,n,b)=>k.piece({birth:b,style:'show'},()=>{k.glass(a,z,a+w,z+h,{y:y+.04,type:'smoked',tint:'#6c6e70',v0:34.3,u0:a-1});k.use('panel',BRONZE,()=>{surround(k,a,z,w,h,y,.06,.045);k.fine(()=>{for(let j=1;j<n;j++)upr(k,a+w*j/n-.02,z+.04,a+w*j/n+.02,z+h-.04,y+.005,.05)})})})
 const wall=(p,q,o,b,z=z0,zz=z2)=>k.side(...p,...q,0,Q=>{k.piece({birth:b},()=>k.use('paintwall',LATER,()=>k.wall(0,z,Q,zz,o,{depth:.2})));o.forEach((e,i)=>strip(e.x,e.z,e.w,e.h,.14,round(e.w/1.05),b+.3+i*.01))})
 k.piece({birth:.02},()=>k.use('paintwall',LATER,()=>k.wall(X,z0,XN-.045,z2,AO.map(([a,c])=>({x:a,z:z1,w:c-a,h:zh-z1})),{y:AF,depth:.3})))
 AO.forEach(([a,c],i)=>{strip(a,z1,c-a,zh-z1,AF+.2,round((c-a)/1.05),.34+i*.02);k.frame(0,AF,0,0,()=>Fit.sill(k,a,z1,c-a,{out:.07,h:.06,over:.04,back:.19,colour:'#e2dfd6',mat:'paintwall',birth:.36+i*.02,style:'show'}))})
 wall([X,-24.2],[X,AF],[.15,4.1,8.05].map(x=>({x,z:35.9,w:3.8-(x>8?.1:0),h:zh-35.9})),.05);wall([27.4,-21],[X,-24.2],[],.08);wall([CX1,-21],[27.4,-21],[{x:.5,z:35.9,w:3.6,h:zh-35.9}],.1)
 wall([CX1,CB],[CX1,-21],[{x:.6,z:35.32,w:2.9,h:2.2},{x:3.9,z:35.32,w:2.9,h:2.2}],.12);wall([XN-.045,CB],[CX1,CB],[{x:1.2,z:36.4,w:2.4,h:1},{x:8.4,z:35.32,w:3.2,h:2.2},{x:12.2,z:35.32,w:3.2,h:2.2},{x:16,z:35.32,w:3.2,h:2.2}],.14);wall([XN-.045,AF],[XN-.045,CB],[],.13)
 // flat roof with a deep fascia
 k.piece({birth:.24},()=>{k.use('paintwall',LATER,()=>{k.stained(.75,()=>k.prism([[X0-.75,AF-.45],[XN+.02,AF-.45],[XN+.02,CB+.35],[CX1+.35,CB+.35],[CX1+.35,-20.3],[27.1,-20.3],[X0-.75,-23.9]],z2,ROOF2,{bottom:true}),.35)})})
 k.piece({birth:.28},()=>{k.use('gravel','#8a8479',()=>k.prism([[X0-.63,AF-.33],[XN-.05,AF-.33],[XN-.05,CB+.24],[CX1+.24,CB+.24],[CX1+.24,-20.42],[27.16,-20.42],[X0-.63,-23.95]],ROOF2,ROOF2+.03));const o={w:1.1,colour:'#928c80',bead:'#5b574f'};Roof.feltLaps(k,[[X0-.6,AF-.3],[XN-.08,AF-.3],[XN-.08,CB+.2],[X0-.6,CB+.2]],ROOF2+.03,{...o,patches:5});Roof.feltLaps(k,[[X0-.6,CB+.2],[CX1+.2,CB+.2],[CX1+.2,-20.5],[27.2,-20.5],[X0-.6,-23.9]],ROOF2+.03,{...o,patches:2});for(const x of [31.5,44.8])Roof.outlet(k,x,AF+.1,ROOF2+.034,{patch:'#716c62'})})
 // stair tower: the new part stands a little proud of the old one, with a stained ledge at the joint
 const at=(p,q,o,b,z,zz)=>k.side(...p,...q,0,Q=>{k.piece({birth:b},()=>k.use('paintwall',PLASTER,()=>k.wall(0,z,Q,zz,o,{depth:.14})));for(const e of o)k.piece({birth:b+.2,style:'show'},()=>{steel(k,e.x,e.z,e.w,e.h,.06,{cols:2,transom:e.h>1?.7:0,v0:z,rim:true});if(e.h<1.9)Fit.sill(k,e.x,e.z,e.w,{out:.08,h:.06,over:.06})})})
 for(const [z,zz,b] of [[34.36,38.2,.18],[38.2,zt,.34]]){const up=z>35
  at([x1,y1],[x0,y1],[up?{x:5.39,z:40.48,w:.96,h:.63}:{x:5.45,z:35.27,w:1.04,h:1.46}],b,z,zz);at([x0,y1],[x0,y0],[{x:1.15,z:up?39:35.4,w:.8,h:1.4}],b+.01,z,zz)
  at([x0,y0],[x1,y0],up?[{x:3.4,z:38.34,w:.95,h:2.05}]:[],b+.02,z,zz);if(up)at([x1,y0],[x1,y1],[],b+.03,EAVE+TH,zz)}
 k.side(x1,y1,x0,y1,0,Q=>{k.piece({birth:.18},()=>{k.use('paintwall',PLASTER,()=>{k.box(0,0,34.27,Q,.2,34.36,'');under(k,Q-.2,.2,Q,y1-y0,34.36)});k.use('paintwall','#dcd6c8',()=>k.stained(.9,()=>k.box(0,-.05,34.27,Q,0,34.36,'k'),.9))}) // seen from below
  k.piece({birth:.56},()=>k.use('paintwall',PLASTER,()=>{for(const [a,c,d,e] of [[4.81,41.25,6.91,41.43],[4.81,39.58,6.91,39.78],[4.81,39.78,5.02,41.25],[6.7,39.78,6.91,41.25]])k.box(a,-.48,c,d,0,e,'k')}))}) // deep hood round the top window
 k.piece({birth:.6},()=>{k.use('concrete','#9b9588',()=>k.prism([[x0+.1,y0+.1],[x1-.1,y0+.1],[x1-.1,y1-.1],[x0+.1,y1-.1]],zt-.8,zt-.7,{bottom:true}));k.use('paintwall',PLASTER,()=>k.sweep(drip.map(([o,h])=>[o,h<-.1?-.75:h]),[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],zt-.1,{closed:true}))})
 // low roof between the tower and the plant in front of it
 k.piece({birth:.4},()=>{k.use('paintwall',PLASTER,()=>k.box(47.5,-17.9,36.2,54.25,y0,38.1,'fb'));k.use('gravel','#8a8479',()=>k.box(47.56,-17.84,38.1,54.19,y0,38.13,'bk'));k.use('panel','#b9bab4',()=>k.box(49.2,-17.2,38.12,51,-15.6,39))})
 return k.build(engine)
}
// Machine room of the lifts, raised on legs under a thin overhanging slab: rear views of about 1967-70 and 1981. A closed plant block took its place.
function motor({Kit,engine,detail}){
 const k=new Kit({name:'south wing lift room',seed:54,detail,style:'grow',painted:[1967]}),[a,c,d,e]=[49,-24,55.7,-19.8],zf=40.2,zt=44.2
 k.use('concrete','#c9c4b8',()=>{for(const x of [a+.2,(a+d)/2,d-.9])for(const y of [c+.2,e-.2])k.piece({birth:.02+.01*(x-a)},()=>k.box(x-.17,y-.17,x>54.2?38.4:36.2,x+.17,y+.17,zf,'bt'))})
 k.piece({birth:.3},()=>k.use('concrete','#b8b2a5',()=>k.box(a-.1,c-.1,zf,d+.1,e+.1,zf+.22,'')))
 for(const [n,p,q,o] of [[0,[a,c],[d,c],[{x:.8,z:41.6,w:1.1,h:.8},{x:4.7,z:41.6,w:1.1,h:.8}]],[1,[d,c],[d,e],[]],[2,[d,e],[a,e],[{x:1,z:41.6,w:.9,h:.9},{x:4.9,z:zf+.24,w:.9,h:2}]],[3,[a,e],[a,c],[{x:2.2,z:41.6,w:1.1,h:.8}]]])k.side(...p,...q,0,Q=>k.piece({birth:.4+.05*n},()=>{k.use('paintwall',PLASTER,()=>k.wall(0,zf+.2,Q,zt,o,{depth:.12}));for(const w of o)steel(k,w.x,w.z,w.w,w.h,.05,{cols:2,transom:0,v0:zf})}))
 k.piece({birth:.7},()=>{k.use('paintwall',WHITE,()=>k.box(a-.6,c-.6,zt,d+.6,e+.6,zt+.2,''))})
 k.piece({birth:.8},()=>k.use('iron','#6d6f69',()=>{for(const o of [-.22,.22])k.tube([[51.8+o,e+.75,38.12],[51.8+o,e+.16,zf+.3]],.022,5);for(let i=1;i<8;i++){const t=i/8;k.tube([[51.58,mix(e+.75,e+.16,t),mix(38.12,zf+.3,t)],[52.02,mix(e+.75,e+.16,t),mix(38.12,zf+.3,t)]],.014,4)}for(const u of [-.2,.2])for(const v of [-.2,.2])k.tube([[50.2+u,-22.6+v,zt+.18],[50.2+u*.6,-22.6+v*.6,zt+6]],.022,4);for(let i=0;i<9;i++){const h=zt+.4+i*.62,t=.2-.08*(h-zt)/6,n=t-.01;k.tube([[50.2-t,-22.6-t,h],[50.2+t,-22.6-t,h],[50.2+t,-22.6+t,h],[50.2-t,-22.6+t,h]],.012,3,true);k.tube([[50.2-t,-22.6-t,h],[50.2+n,-22.6-n,h+.62]],.01,3);k.tube([[50.2+t,-22.6+t,h],[50.2-n,-22.6+n,h+.62]],.01,3)}}))
 return k.build(engine)
}
// Late 1980s: closed plant block beside the raised stair tower, in the view of 1993 and in every air view since, and a room over the strip behind the North Wing.
function plantblock({Kit,engine,detail}){
 const k=new Kit({name:'south wing plant block',seed:55,detail,style:'grow',painted:[1988,2007,2018]}),B=[46.75,-27.85,54.6,-17.95,42.1]
 const room=([a,c,d,e,t],z,b,o)=>{const P=[[a,c],[d,c],[d,e],[a,e]];P.forEach((p,n)=>k.side(...p,...P[(n+1)%4],0,Q=>k.piece({birth:b+.03*n},()=>{k.use('paintwall','#e2ded4',()=>k.wall(0,z,Q,t,o[n]||[],{depth:.12}));for(const w of o[n]||[])if(w.v)k.use('panel','#a9aaa4',()=>k.louvre(w.x,w.z,w.w,w.h,{y:.03,deep:.07,pitch:.11}));else{Furn.steelDoor(k,w.x,w.z,w.w,w.h,{y:.05,colour:'#878b86',louvre:w.h<1.9});k.use('concrete','#a39e93',()=>k.box(w.x-.1,-.5,w.z-.16,w.x+w.w+.1,0,w.z,'k'));if(w.h>1.9){k.use('concrete','#a39e93',()=>k.box(w.x-.1,-.8,w.z-.46,w.x+w.w+.1,-.5,w.z-.16,'k'));Fit.bulkhead(k,w.x+w.w/2,w.z+w.h+.34)}}})))
  k.piece({birth:b+.2},()=>{k.use('concrete','#9b9588',()=>k.prism([[a+.05,c+.05],[d-.05,c+.05],[d-.05,e-.05],[a+.05,e-.05]],t-.35,t-.2,{bottom:true}));k.use('paintwall',LATER,()=>k.sweep(drip,P,t-.1,{closed:true}))})}
 room(B,36.24,.02,{0:[{x:3.7,z:40.7,w:2.6,h:.85,v:1}],1:[{x:2,z:38.7,w:.95,h:2.05},{x:5.4,z:40.6,w:2.4,h:.85,v:1}],3:[{x:7.9,z:38.7,w:.95,h:2.05},{x:3.4,z:40.4,w:1.8,h:1,v:1}]});k.piece({birth:.05},()=>k.use('concrete','#9b9588',()=>under(k,46.75,-21.2,47.4,-17.95,36.24))) // floor over the recess
 room([54.36,-21.3,58.1,-11.55,40.3],35.9,.4,{0:[{x:1.4,z:38.55,w:.95,h:1.5}],2:[{x:1.2,z:37.6,w:1.3,h:1.3,v:1}]})
 k.piece({birth:.4},()=>k.use('paintwall',LATER,()=>k.box(XN+.05,-21.2,35.78,58.2,-11.5,35.92,'')))
 k.piece({birth:.8},()=>{k.use('paintwall',LATER,()=>{for(const y of [-20.8,-19.1])k.lathe([[.32,0],[.32,.5],[.46,.55],[.46,.75],[.1,.95],[.0001,.97]],53.15,y,B[4]-.2,14)});k.use('panel','#a9aba6',()=>k.box(51,-24.2,B[4]-.2,52.5,-22.6,B[4]+.12));k.use('iron','#6d6f69',()=>{for(const [x,y,h] of [[54.2,-27.3,3],[50.6,-14.2,4]])k.tube([[x,y,B[4]-.1],[x,y,B[4]+h]],.028,5)})})
 // roofs still grey in a view of 1988 and painted green in one of 2007: this coat comes with the round cooling towers
 k.piece({birth:.95,style:'show'},()=>k.use('paintwall','#639a86',()=>{k.box(46.95,-27.65,B[4]-.2,54.4,-18.15,B[4]-.17,'b');k.box(54.56,-21.1,40.1,57.9,-11.75,40.13,'b')}))
 return k.build(engine)
}

// ================================================================ about 1980: balconies closed in, tiled strip on the tower, another storey on the roof
function glazed({Kit,engine,detail}){
 const k=new Kit({name:'south wing closed in',seed:45,detail,style:'grow',painted:COATS.slice(2)}),b=(g,q)=>min(.97,.02+.085*(g-2)+.4*q),YG=PARA-.09
 // The edge of each old slab was cased in white, the lowest one raised to a low parapet; between them the fins stay free from slab to slab, as ribs before the new wall.
 for(let g=2;g<8;g++){const z=L[g],z0=z-.03,z1=z+RIM(g),sec=[[EDGE-.03,z0],[EDGE+.1,z0],[EDGE+.1,z1],[EDGE-.05,z1],[EDGE-.05,z1-.07],[EDGE-.03,z1-.07]]
  k.mat('paintwall',LATER)
  for(let n=0;n<3;n++)k.piece({birth:b(g,0)+n*.015},()=>k.stained(.62,()=>bar(k,sec,n?FX[2*n]:X0-.03,n<2?FX[2*n+2]:XT-.004,{ends:n?'':'l'}),.3))
  k.piece({birth:b(g,.05)},()=>{k.box(X0-.03,EDGE+.1,z0,X0+.09,FIN-.02,z1,'fk');k.use('concrete','#aba69b',()=>flat(k,X0,EDGE+.1,XT-.01,YG,z+TH+.045));k.frame(0,EDGE-.03,0,0,()=>Fit.joints(k,X0,z0+.02,XT,z1-.08,{xs:FX.slice(1).map(x=>x+.065),w:.011,colour:'#b5b2a8',mat:'paintwall'}))})
  const top=g<7?L[g+1]-.045:EAVE+.01,f=z+TH+.02
  for(let i=0;i<6;i++){const a=FX[i]+(i?.13:.14),c=i<5?FX[i+1]:XT,w=1.78,x=(a+c-w)/2,wz=z+1.68,h=top-.1-wz
   k.piece({birth:b(g,.3)+i*.015},()=>k.wall(a,f,c,g<7?top+.055:top,[{x,z:wz,w,h}],{y:YG,depth:.12,under:.45}))
   k.piece({birth:b(g,.6)+i*.015,style:'show'},()=>bronze(k,x,wz,w,h,YG+.06,{posts:[.63],top:k.rand()<.7?[1]:[],v0:z}))}
  // on the roof terrace the fins had ended as stubs; now they reach the eave like the others
  if(g===7)FX.forEach((x,i)=>k.piece({birth:b(g,.28)+i*.015},()=>pier(k,x,FIN,x+(i?.13:.14),-38.12,z+1.7,EAVE+.01)))
  // The end wall is one plane from the pipes to the corner. The side openings of the balconies keep their flat arch and have three lights between two posts; the wall of
  // the former terrace is plain (street views of 2009 to 2026).
  k.piece({birth:b(g,.5)},()=>{const t=g<7?L[g+1]-.03:EAVE+.01;k.box(X0-.03,FIN-.02,z+TH,X0+.15,-38.3,t,'lkbt');k.box(X0-.03,COL,z0,X0+.05,COL+.04,t,'lfrt');if(g===2)k.box(X0-.03,EDGE+.1,z0,X0+.1,COL+.04,z0+.1,'flkrt');if(g>6)k.box(X0-.03,COL+.04,z+1.28,X0+.05,WALL,t,'rfbt')
   k.side(X0-.03,COL+.04,X0-.03,FIN-.02,0,Q=>k.wall(0,z0,Q,t,g<7?[{x:.21,z:z+1.5,w:1.58,h:L[g+1]-z-1.73,arch:.13}]:[],{depth:.13,under:.5}))})
  if(g<7)k.piece({birth:b(g,.62),style:'show'},()=>k.side(X0-.03,COL+.04,X0-.03,FIN-.02,0,()=>arched(k,.21,z+1.5,1.58,L[g+1]-z-1.73,.13,.06,{posts:[.36,.67],top:g%2||g===6?[2]:[0,2],v0:z})))}
 // gravel over the earth of the trough on the porch, whose shrubs are gone
 k.piece({birth:.4,style:'show'},()=>{k.use('gravel','#8a8479',()=>k.box(46.3,-43.6,12.68,53.6,TF,12.715,'bk'));Roof.outlet(k,53.1,-40.7,12.72,{patch:'#716c62'})})
 for(const o of LOW)k.piece({birth:.1,style:'show'},()=>bronze(k,o.x,o.z+.03,o.w,o.h-.045,WALL+.03,{posts:[.5],v0:o.z-1.1,sill:false}))
 // the roof terrace is roofed over by a thick eave
 k.piece({birth:b(8,.05)},()=>{k.use('paintwall','#dcd8cd',()=>k.stained(.8,()=>k.box(X0-.25,-38.98,EAVE,XT-.004,-35.9,EAVE+.66,'kr'),.4));k.use('gravel','#7f796e',()=>k.box(X0-.2,-38.9,EAVE+.66,XT-.01,-36.35,EAVE+.69,'bkr'))})
 // on the roof the open court is built over, and the long band of glass at the garden end walled up but for one window
 k.side(46.6,-21,CX1,-21,0,Q=>{const o=CW.map(([a,c])=>({x:46.6-c,z:35.7,w:c-a,h:1.47}));k.piece({birth:.6},()=>k.use('paintwall',LATER,()=>k.wall(0,35.26,Q,AZ[3],o,{depth:.18})));o.forEach((e,n)=>k.piece({birth:.74+n*.01,style:'show'},()=>bronze(k,e.x,e.z,e.w,e.h,.08,{posts:[.5],v0:34.2})))})
 k.piece({birth:.62},()=>k.side(46.6,CB,46.6,-21,0,Q=>k.use('paintwall',LATER,()=>k.wall(0,35.26,Q,AZ[3]))))
 k.piece({birth:.68},()=>{k.use('paintwall',LATER,()=>k.box(CX1+.35,CB+.35,AZ[3],46.75,-20.3,ROOF2,'lf'));k.use('gravel','#8a8479',()=>k.box(CX1+.24,CB+.24,ROOF2,46.65,-20.4,ROOF2+.03,'bl'))})
 k.side(X0-.26,-24.2,X0-.26,AF,0,Q=>k.piece({birth:.72},()=>k.use('paintwall',LATER,()=>{for(const [a,c] of [[.12,3.95],[5.2,11.75]])k.box(a,-.02,35.84,c,.1,AZ[2]+.02,'k')})))
 // brown metal windows in the back wall
 k.side(RE,BW,28.7,BW,0,()=>{for(let g=3;g<8;g++)BACKWIN.forEach(([x,w],n)=>k.piece({birth:b(g,.5)+n*.012,style:'show'},()=>bronze(k,x,L[g]+1.27,w,1.37,.02,{posts:n<3?[.34,.67]:[.5],v0:L[g],sill:false,cool:(g*5+n*3)%11===4?1+g%2:0})))})
 // stair tower: pale green tiles over the panels and the old hoods, white sills, new dark windows a hand's breadth before the steel ones
 for(let n=0;n<3;n++){const a=FT[n]+.2,c=FT[n+1]
  for(let j=0;j<7;j++){const s=HEAD[j]-2.02,p=j?HEAD[j-1]-.014:11.62,e=HEAD[j]-.014
   k.piece({birth:.3+.07*j+n*.01},()=>{k.use('mosaic','#97aba1',()=>under(k,a,-40.215,c,-39.92,p));k.use('mosaic',GREEN,()=>{k.box(a,-40.215,p,c,-39.92,s-.075,'klrtb');k.box(a,-39.985,s+.024,a+TX+.01,-39.9,e,'lktb');k.box(a+TX+TW-.01,-39.985,s+.024,c,-39.9,e,'rktb')});k.use('paintwall',LATER,()=>k.box(a,-40.245,s-.075,c,-39.9,s+.024,'klr'))})
   k.piece({birth:.4+.07*j+n*.01,style:'show'},()=>bronze(k,a+TX+.01,s+.024,TW-.02,e-s-.024,-40.02,{posts:[k.rand()<.3?.36:.68],top:k.rand()<.7?[1]:[],v0:s-.9,sill:false}))}
  k.piece({birth:.86},()=>k.use('mosaic',GREEN,()=>{k.box(a,-40.215,HEAD[6]-.014,c,-39.92,HEAD[6]+.155,'klr');k.wall(a,HEAD[6]+.155,c,TT-.121,VENTS(a),{y:TP-.015,depth:.02})}))}
 // the bundle of pipes that climbs the flank of the stair tower in the recess at the back, and three units beside its windows
 k.side(...DEPTH[5],...DEPTH[4],0,()=>{k.piece({birth:.9,style:'slide'},()=>{Fit.soilStack(k,6.5,7.3,35.6,{floors:L.slice(1,8).map(h=>h+FL-.2),side:1,r:.07,colour:'#8d7f6b',step:3.36});for(const [x,r,c,t] of [[6.18,.05,'#a3998a',35.1],[5.94,.04,'#7c6a55',30.2],[5.72,.055,'#a59c8c',35.1]])downpipe(k,x,-.13,7.2,t,{r,colour:c})});for(const [g,x,w] of [[3,3.5,.74],[5,3.45,.66],[6,1.35,.74]])k.piece({birth:.92,style:'drop'},()=>Fit.acSplit(k,x,HALF[g]+.12,{w,h:.54,run:.8,pipes:g===5?'wall':'down',rusty:g===3}))})
 // services that gathered on the front: three thin pipes, a dark downpipe, a floodlight on a column (view of 2009)
 k.piece({birth:.9,style:'slide'},()=>{k.use('iron','#6f706a',()=>{k.fine(()=>{for(const d of [0,.12,.24]){const h=18.02+d;k.tube([[XT-.09,YG+.03,h],[XT-.09,TF-.05,h],[XN+.07,TF-.05,h],[XN+.07,NF+.35,h],[XE-.4-d,NF+.35,h],[XE-.4-d,NG+.02,h]],.022,5)}});k.fine(()=>{for(let i=0;i<4;i++){const x=mix(XT+.6,XN-.3,i/3);k.box(x-.015,TF-.07,17.98,x+.015,TF-.04,18.3,'k')}NX.slice(1,6).forEach((x,i)=>{k.box(x+.06,NF+.31,17.98,x+.09,NF+.43,18.3,'k');const m=(x+NX[i+2])/2;for(const h of [17.98,18.28])k.box(m-.012,NF+.31,h,m+.012,NG,h+.02,'k')})},.5)})})
 k.piece({birth:.9,style:'slide'},()=>{downpipe(k,X0-.15,-36.24,6.5,34.1,{r:.075,colour:'#4b4d49',back:0});downpipe(k,X0-.15,-35.98,6.5,34.1,{r:.05,colour:'#8d8b83',back:0})}) // in the corner beside the arched windows, down into the ground
 k.frame(0,WALL,0,0,()=>{for(const [a,c] of [[25.3,32.2],[32.85,39.4],[40.05,46.45]])k.piece({birth:.9,style:'slide'},()=>Fit.pipeRun(k,[[a,10.98],[c,10.98]],{r:.028,colour:'#b9b5aa',clips:1.7}));for(const [x,z,w] of [[25.68,9.5,.66],[33.08,9.75,.5],[36.4,9.45,.74],[42.78,9.45,.74],[43.72,9.45,.74]])k.piece({birth:.92,style:'drop'},()=>Fit.acSplit(k,x,z,{w,h:.54,run:.7,pipes:x<40?'up':'wall',rusty:x>43}))})
 k.piece({birth:.93,style:'slide'},()=>k.frame(0,COL,0,0,()=>Fit.floodlight(k,CX[1][0]+.16,12.86,{w:.3,tilt:30,colour:'#3a3d3c'})))
 return k.build(engine)
}

// ================================================================ 1967: North Wing. high picks the upper storeys of the four right-hand bays, taken down after 2009
function north({Kit,engine,detail},high){
 const k=new Kit({name:high?'north wing upper storeys':'north wing',seed:high?47:46,detail,style:'grow',painted:COATS.slice(1)}),B=i=>.02+.06*i,b=(i,q)=>min(.92,.19+.068*i+.28*q),r=()=>k.rand()*.02
 const part=(x,z)=>(x>CUT-.02&&z>L[5]+.05)===high,back=x=>x<XS?-11.85:-19,N=[...L.slice(0,8),EAVE]
 // frame
 k.mat('concrete',CON)
 if(!high)k.piece({birth:0},()=>k.prism([[XN+.02,NG+.05],[XE-.05,NG+.05],[XE-.05,-19.05],[XS-.05,-19.05],[XS-.05,-11.9],[XN+.02,-11.9]],6.9,7.12))
 for(let i=0;i<8;i++){const z0=i?N[i]+TH:7.12,z1=N[i+1]
  for(const x of [54.6,57.47,61.12,64.79,68.47,72.17,75.55])for(const y of [NG+.36,-33.4,-28,-22.8,back(x)-.25])if(part(x,z0))k.piece({birth:B(i)+r()},()=>k.box(x-.17,y-.17,z0,x+.17,y+.17,z1,'bt'))
  for(const [a,c] of [[XN+.02,CUT-.03],[CUT-.03,XE-.05]]){if(!part(a+.1,z1))continue;const ring=a<60?[[a,NF+.02],[c,NF+.02],[c,-19.05],[XS-.05,-19.05],[XS-.05,-11.9],[a,-11.9]]:[[a,NF+.02],[c,NF+.02],[c,-19.05],[a,-19.05]]
   k.piece({birth:B(i)+.035},()=>{for(const x of [54.6,57.47,61.12,64.79,68.47,72.17,75.55])if(x>a&&x<c)k.box(x-.13,NG+.1,z1-.4,x+.13,back(x)-.1,z1,'t')});k.piece({birth:B(i)+.05},()=>k.prism(ring,z1,z1+TH,{bottom:true}))}}
 // cheek beside the porch, from the entrance wall to the street front
 if(!high)k.piece({birth:b(0,.08)},()=>k.use('paintwall',LATER,()=>k.stained(.25,()=>k.box(54.31,NG-.03,6.9,54.48,-36.6,11.22,''),.35)))
 // street front: cased slab edges, ribs and three-part windows
 for(let g=1;g<9;g++){const z=N[g],last=g===8,z1=last?NTOP:z+(g===2?.95:.36),sec=[[NF,z-.03],[NF+.13,z-.03],[NF+.13,z1],[NF-.02,z1],[NF-.02,z1-.07],[NF,z1-.07]]
  for(const [a,c] of [[XN+.02,CUT],[CUT,XE]])k.piece({birth:b(g,0)},()=>{
   k.mat('paintwall',LATER);if(part(a+.1,z))k.stained(.62,()=>bar(k,sec,a,c),.3) // over the fourth storey it stays as the rim of the lowered roof
   if(part(a+.1,z)&&!last)k.frame(0,NF,0,0,()=>Fit.joints(k,a,z-.01,c,z1-.08,{xs:NX.slice(1,6).filter(x=>x>a+.1&&x<c-.1).map(x=>x+.075),w:.011,colour:'#b5b2a8',mat:'paintwall'}))
   if(part(a+.1,z))k.use('paintwall',SOFFIT,()=>k.one(()=>k.face([[a,NG,z-.02],[c,NG,z-.02],[c,NF+.13,z-.02],[a,NF+.13,z-.02]])))})}
 for(let g=0;g<8;g++){const z=N[g],z0=g?z+TH+.01:6.9,top=N[g+1]-.02
  for(let i=0;i<6;i++){const a=NX[i],c=NX[i+1];if(!part(a+.1,z0+.4))continue
   const w=i?2.38:2.2,x=i?(a+.15+c-w)/2:a+.24,wz=z+1.68,h=top-.07-wz,door=!g&&(i===2||i===4)
   k.piece({birth:b(g,.12)+i*.012},()=>{k.mat('paintwall',LATER);k.wall(a,z0,c,top,[door?{x:a+.6,z:7.132,w:2.6,h:2.588}:{x,z:wz,w,h}],{y:NG,depth:.12,under:.45});if(i)k.box(a,NF+.42,z0,a+.15,NG,top,'kbt');if(i===5)k.box(c-.15,NF+.13,z0,c,NG,top,'kbtr')})
   k.piece({birth:b(g,.55)+i*.012,style:'show'},()=>door?k.use('paint','#6e7a78',()=>{for(const s of [0,1.3])k.louvre(a+.6+s,7.14,1.3,2.56,{y:NG+.05,deep:.05,pitch:.1})}):bronze(k,x,wz,w,h,NG+.06,{posts:i?[.24,.76]:[.3],top:[0,2],v0:z}))}}
 // right end wall: escape stair with solid white parapets, storey landings toward the street, half landings behind a pier
 k.side(XE,NF,XE,-19,0,Q=>{const [a,c,d,e,w]=[8.55,12.85,15.35,16.8,1.45]
  for(let g=0;g<9;g++){const z0=g?N[g]:6.9,z1=g<8?N[g+1]:NTOP;if(!part(XE,z0+.3))continue
   const z=N[g]+TH,o=g&&g<8?[{x:8.95,z:z+.012,w:.95,h:2.088},{x:18.3,z:z+1.1,w:1.1,h:1.2}]:[];k.piece({birth:b(g,.05)},()=>k.use('paintwall',LATER,()=>{k.wall(.13,z0,Q,z1,o,{depth:.15,runs:1,under:g>6?.6:0});if(g<8)k.box(d,-w-.1,z0,e,-w+.08,z1,g===4?'b':'bt');else k.box(.13,0,EAVE+TH,Q,.2,z1,'fb');k.stained(.95,()=>k.box(3.05,-.17,z0,3.62,0,z1,g===4||g===8?'kb':'kbt'),.4)}))
   if(!o[0])continue
   k.piece({birth:b(g,.55),style:'show'},()=>{Furn.steelDoor(k,8.95,z,.95,2.1,{y:.07,colour:'#6b5747'});Fit.tubeLamp(k,10.6,-.72,z+(N[g+1]-N[g])-.152,{l:.6});bronze(k,18.3,z+1.1,1.1,1.2,.06,{v0:N[g]})})
   k.piece({birth:b(g,.35)},()=>{const H=(z-(g>1?N[g-1]+TH:7.12))/2,m=z-H,s=(d-c)/9
    k.use('concrete','#cbc5b8',()=>{k.box(a,-w,z-.15,c,0,z,'k');k.box(d,-w+.08,m-.15,e-.05,0,m,'fk');rake(k,[c,z],[d,m],-.3,-.14,-w,-.74);rake(k,[c,m-H],[d,m],-.3,-.14,-.7,0)
     for(let i=0;i<9;i++){k.box(c+s*i,-w,z-H*(i+1)/10-.17,c+s*(i+1),-.74,z-H*(i+1)/10,'k');k.box(d-s*(i+1),-.7,m-H*(i+1)/10-.17,d-s*i,0,m-H*(i+1)/10,'k')}})
    k.use('paintwall',LATER,()=>k.stained(.85,()=>{k.box(a-.1,-w-.1,z-.16,c,-w,z+1.2,'');k.box(a-.1,-w,z-.16,a,0,z+1.2,'fk');k.box(e-.1,-w+.08,m-.16,e,0,m+1.2,'fk');rake(k,[c,z],[d,m],-.32,1.05,-w-.09,-w-.01);rake(k,[c,m-H],[d,m],-.25,1,-.74,-.7)},g>4?1:.85))
    k.use('iron','#5b5d57',()=>{k.tube([[a-.05,-w-.05,z+1.33],[c-.05,-w-.05,z+1.33],[d+.03,-w-.05,m+1.18]],.022,5);k.tube([[c+.05,-.72,m-H+1.13],[d+.03,-.72,m+1.13]],.022,5);k.fine(()=>{for(let i=0;i<4;i++){const u=mix(a+.1,c-.15,i/3);k.box(u-.011,-w-.061,z+1.19,u+.011,-w-.039,z+1.33,'bt')}for(const u of [.12,.5,.9])for(const [y,h,q,s] of [[-w-.061,z,m,1.05],[-.731,m-H,m,1]]){const x=mix(c,d,u),v=mix(h,q,u)+s;k.box(x-.011,y,v-.03,x+.011,y+.022,v+.15,'bt')}})})})}
  if(high)k.piece({birth:.86},()=>k.use('paintwall',LATER,()=>{k.stained(.8,()=>k.box(a-.1,-w-.12,33.95,e+.1,0,37.7,''));k.box(a-.2,-w-.22,37.7,e+.2,.02,37.82,'k')}))
  const lo=high?L[5]+.4:8,hi=high?35.5:L[5]+.4;for(const [x,r,y,c] of [[1.9,.045,-.09,'#55564f'],[4.95,.06,-.11,'#8b867a'],[5.42,.045,-.09,'#a09a8c'],[Q-.4,.16,-.2,'#55564f']])k.piece({birth:.8,style:'drop'},()=>downpipe(k,x,y,lo,hi,{r,colour:c}))
  // the soil stack with a branch on every floor, short wastes that cross to it, and two black ducts just round the corner at the back
  k.piece({birth:.81,style:'drop'},()=>{const F=N.slice(1,8).map(h=>h+.62).filter(h=>h>lo+.3&&h<hi-.3);Fit.soilStack(k,4.4,lo,hi,{floors:F,side:-1,r:.072,colour:'#6b6a62',cowl:high?'cap':false,step:3.36});for(const [i,h] of F.entries())if(i%2===(high?1:0))Fit.pipeRun(k,[[4.95,h+.5],[6.6,h+.56]],{r:.03,gap:.1,colour:'#8b867a',ends:2})})
  k.piece({birth:.82,style:'drop'},()=>k.use('iron','#2c2d2e',()=>{for(const y of [.22,.62])k.cylinder(Q+.24,y,lo,high?34.7:hi,.165,.165,14,{caps:high});k.fine(()=>{for(let h=lo+.6;h<(high?34.6:hi);h+=2.1)for(const y of [.22,.62])k.cylinder(Q+.24,y,h,h+.05,.195,.195,14)})}))
  // steel flue on brackets at the street corner; it went with the upper storeys, no street view after that shows it
  if(high)k.piece({birth:.86,style:'drop'},()=>{const x=.62,y=-.58;k.use('paint','#bdbbb3',()=>{k.cylinder(x,y,14.6,38.6,.44,.44,18,{caps:false});k.tube([[x,y,14.7],[x,y,13.95],[x+.1,y+.25,13.5],[x+.5,y+.5,13.3],[x+1,.2,13.3]],.44,14);for(let h=16.2;h<38;h+=2.4)k.lathe([[.44,-.035],[.468,-.035],[.468,.035],[.44,.035]],x,y,h,16)})
   k.use('iron','#4a4c49',()=>{for(let g=2;g<8;g++){const z=N[g]+1.6;k.box(x-.52,y-.54,z,x+.52,y-.47,z+.07,'');for(const q of [x-.52,x+.45])k.box(q,y-.47,z,q+.07,0,z+.07,'fk');k.tube([[x+.48,y-.5,z],[x+.48,0,z-.75]],.028,4);k.cylinder(x,y,z-.02,z+.1,.465,.465,18)}})})})
 // back: five wide bays between thin ribs, five lights under the stained edge of each slab; beside the stair tower a narrow strip runs on to its line
 const NB=[XE,72.1,68.4,64.72,61.05,XS]
 k.side(XE,-19,XS,-19,0,Q=>{for(let g=0;g<9;g++)for(let n=0;n<5;n++){const x0=XE-NB[n],x1=XE-NB[n+1],m=(NB[n]+NB[n+1])/2,z0=g?N[g]:6.9,z1=g<8?N[g+1]:NTOP;if(!part(m,z0+.3))continue
  const w=min(2.5,x1-x0-.7),o=[g<8?{x:(x0+x1-w)/2,z:N[g+1]-1.94,w,h:1.8}:{x:(x0+x1-w)/2,z:N[8]+.34,w,h:NTOP-.94-N[8]}],t=b(g,.06)+n*.006
  k.piece({birth:t},()=>k.use('paintwall',LATER,()=>{k.wall(x0,z0,x1,z1,o,{depth:.14,under:.5});k.box(x0-.09,-.16,z0,x0+.09,0,z1,n&&n<4?'kbt':'bt');if(n===4)k.box(x1-.09,-.16,z0,x1+.09,0,z1,'kbt');if(g===8){lining(k,x0,EAVE+TH,x1,z1,o,.18);k.box(x0-(n?0:.02),-.05,z1,x1,.2,z1+.05,'')}}))
  if(g<8)k.piece({birth:t+.04},()=>{k.use('paintwall',LATER,()=>k.stained(.7,()=>k.box(x0,-.28,N[g+1]-.06,x1,g===4?.004:0,N[g+1]+.28,g===4?'':'k'),.75))})
  k.piece({birth:b(g,.5)+n*.008,style:'show'},()=>g<8?bronze(k,o[0].x,o[0].z,w,1.8,.05,{posts:[.2,.4,.6,.8],top:[0,2,4],v0:N[g],sill:false,cool:k.rand()<.14?1+n%2:0}):k.use('paint','#4c4a45',()=>k.louvre(o[0].x,o[0].z,w,o[0].h,{y:.05,deep:.08,pitch:.14})))}}) // the plant screen on the roof is louvred to the back
 if(!high){k.side(XS,-19,XS,-11.85,0,Q=>{for(let g=0;g<9;g++)k.piece({birth:b(g,.06)},()=>k.use('paintwall',LATER,()=>{k.wall(0,g?N[g]:6.9,Q,g<8?N[g+1]:NTOP);if(g===8)k.box(0,0,EAVE+TH,Q,.18,NTOP,'fb')}))})
  k.side(XS,-11.85,XN,-11.85,0,Q=>{for(let g=0;g<9;g++){const o=g<8?[{x:1.35,z:N[g]+1.5,w:.8,h:1.15}]:[];k.piece({birth:b(g,.07)},()=>k.use('paintwall',LATER,()=>{k.wall(0,g?N[g]:6.9,Q,g<8?N[g+1]:NTOP,o,{depth:.12});if(g===8)k.box(0,0,EAVE+TH,Q,.18,NTOP,'fb')}));if(o[0])k.piece({birth:b(g,.5),style:'show'},()=>bronze(k,1.35,o[0].z,.8,1.15,.05,{posts:[.5],v0:N[g],sill:false}))}
   k.piece({birth:.8,style:'drop'},()=>downpipe(k,2.75,-.13,7.3,34,{r:.075,colour:'#3f403c'}))})}
 // roofs
 k.piece({birth:.8},()=>k.use('gravel','#8a8479',()=>{const z=EAVE+TH+.02;if(!high){flat(k,XN+.05,NF+.13,CUT-.05,-19.05,z);flat(k,XN+.05,-19.05,XS-.05,-11.95,z)}else flat(k,CUT-.05,NF+.13,XE-.1,-19.05,z)}))
 // the storey on the roof, set back; plant rooms above it
 const y=-36.1,z1=36,z2=37.6,win=[[55.4,.95],[59.35,.95],[62.4,2.3],[66,2.3],[69.7,2.3],[73.2,2.3]],xa=high?CUT:XN+.02,xb=high?XE-.45:CUT,W=win.filter(w=>(w[0]>CUT)===high)
 k.piece({birth:.84},()=>{k.mat('paintwall',LATER);k.wall(xa,34.3,xb,z2,W.map(([x,w])=>({x:x-w/2,z:z1,w,h:z2-z1-.02})),{y,depth:.14});if(high)k.box(xa,y,34.3,xb,-20,z2,'fklbt');k.side(xb,-20,xa,-20,0,Q=>k.wall(0,34.3,Q,z2,high?RW:[],{depth:.12}));k.stained(.75,()=>k.box(xa,y-.35,z2,xb+(high?.35:0),-19.7,ROOF2+.25,high?'l':''),.35);k.use('gravel','#8a8479',()=>k.box(xa,y-.25,ROOF2+.25,xb,-19.8,ROOF2+.28,'b'));const o={w:1.1,colour:'#928c80',bead:'#5b574f'};Roof.feltLaps(k,[[xa+.06,y-.2],[xb-.06,y-.2],[xb-.06,-19.9],[xa+.06,-19.9]],ROOF2+.28,{...o,patches:3});Roof.feltLaps(k,[[xa+.06,NF+.2],[xb-.06,NF+.2],[xb-.06,y-.06],[xa+.06,y-.06]],EAVE+TH+.02,{...o,patches:1});Roof.outlet(k,xa+2.6,NF+.55,EAVE+TH+.025,{patch:'#716c62'});if(high)Roof.outlet(k,xb-1.2,-28,ROOF2+.284,{patch:'#716c62'})})
 for(const [x,w] of W)k.piece({birth:.9,style:'show'},()=>bronze(k,x-w/2,z1,w,z2-z1-.02,y+.07,{posts:w>1?[.5]:[],v0:34.4}))
 if(high)k.side(xb,-20,xa,-20,0,()=>RW.forEach((o,i)=>k.piece({birth:.9+.004*i,style:'show'},()=>bronze(k,o.x,o.z,o.w,o.h,.05,{posts:[.25,.5,.75],top:i%2?[0,3]:[1],v0:34.4}))))
 if(high){
  // the black duct, fan and new stack of 2009, which replaced the stack at the corner
  k.piece({birth:1,style:'show'},()=>{const z=38.62,y=NF+.6;k.use('iron','#33353a',()=>{k.tube([[76.38,y,38.5],[76.38,y,z-.42],[76.26,y,z-.12],[75.95,y,z],[69.9,y+.1,z-.12]],.34,14);k.box(68.3,y-.5,z-.67,69.9,y+.75,z+.5,'');k.tube([[68.3,y+.15,z-.12],[60.6,-36.75,z+.2],[59.6,-36.6,z+.25],[59.25,-36.55,z+.45],[59.2,-36.5,z+1],[59.2,-36.5,43.8]],.31,14)
   for(const [x,q] of [[74.6,y],[72,y+.05],[66.4,-38.1],[63.6,-37.45],[61,-36.8]])k.fine(()=>{k.box(x-.05,q-.05,35.2,x+.05,q+.05,z-.2)})})})
 }
 return k.build(engine)
}

// The black stack stood on the roof behind and took in the flue of the street corner, which bent across to it; a lattice mast held it. Views of 1981, 1993 and 2008.
function chimney({Kit,engine,detail}){
 const k=new Kit({name:'north wing stack',seed:49,detail,style:'drop',painted:[1972,1981,1992]}),x=70.5,y=-30.5,z=ROOF2+.26,fx=76.42,fy=NF+.62,q=[71.7,-29.5]
 k.piece({birth:0},()=>k.use('paint','#2f3032',()=>{k.lathe([[.95,0],[.95,.12],[.62,.7],[.42,1.5],[.4,2.2]],x,y,z,20);k.cylinder(x,y,z+2.2,44.6,.4,.4,18,{caps:false});for(const h of [z+2.2,z+4.2])k.cylinder(x,y,h,h+.1,.47,.47,18)}))
 k.piece({birth:.12},()=>k.use('paint','#b9b6ac',()=>{for(let i=0;i<4;i++){const [a,b]=[[-.28,-.28],[.28,-.28],[.28,.28],[-.28,.28]][i];k.tube([[q[0]+a,q[1]+b,z],[q[0]+a,q[1]+b,z+13.4]],.03,4)}}))
 for(let i=0;i<12;i++)k.piece({birth:.14+.02*i},()=>k.use('paint',i%4<2?'#b5402f':'#e6e2d8',()=>{const h=z+i*1.1,p=[[-.28,-.28],[.28,-.28],[.28,.28],[-.28,.28]];p.forEach((a,n)=>{const b=p[(n+1)%4],A=(e,u)=>[q[0]+e[0],q[1]+e[1],h+u];k.tube([A(a,0),A(b,1.1)],.016,3);k.tube([A(a,1.1),A(b,1.1)],.018,3)})}))
 k.piece({birth:.45},()=>k.use('paint','#2f3032',()=>{k.cylinder(x,y,44.6,51,.4,.4,18,{caps:false});for(const h of [44.6,47.7,50.9])k.cylinder(x,y,h,h+.1,.47,.47,18);for(const h of [43,47.4])k.box(x,y-.04,h,q[0]-.2,q[1]+.1,h+.08,'')}))
 // the pale flue rises from the corner of the street front and slants across the roof, propped half-way
 k.piece({birth:.6,style:'drop'},()=>{const P=[[fx,fy,38.55],[fx,fy,39.5],[fx-.25,fy+.35,40.05],[fx-.9,fy+1.25,40.55],[x+1.2,y-1.7,43.5],[x+.5,y-.75,44.05],[x+.1,y-.15,44.3]];k.use('paint','#cdc9bd',()=>k.tube(P,.42,16));k.use('iron','#4a4c49',()=>{const m=[(fx-.9+x+1.2)/2,(fy+1.25+y-1.7)/2];for(const o of [-.6,.6])k.tube([[m[0]+o,m[1]+o*.7,z],[m[0]+o*.6,m[1]+o*.42,41.98]],.05,5);k.box(m[0]-.55,m[1]-.3,41.5,m[0]+.55,m[1]+.3,41.58,'')})})
 k.piece({birth:.9,style:'show'},()=>k.use('iron','#5d605c',()=>{for(const [u,v] of [[66,-26],[75,-26],[66,-35]])k.tube([[x,y,48.5],[u,v,z]],.012,3)}))
 return k.build(engine)
}
// Cooling plant that stood on the North Wing one after the other: two steel drums, a square cream tower, three ribbed round ones.
const tub=(k,x,y,z,R,H,{c='#cbbf9f',n=20,foot=1}={})=>{const s=R/2.45,h=H/4.7;k.use('iron','#33363a',()=>{k.cylinder(x,y,z+.15*h,z+foot*h,R*.8,R*.8,n,{caps:false});for(let i=0;i<8;i++){const a=i*PI/4+.2;k.tube([[x+R*.86*cos(a),y+R*.86*sin(a),z],[x+R*.86*cos(a),y+R*.86*sin(a),z+foot*h+.1]],.06,5)}})
 // ribbed shell: every other facet stands out, widest a third of the way up and drawn in to the fan ring
 k.use('plastic',c,()=>k.one(()=>{const P=[[.93,foot*h],[1,(foot+.25)*h],[1,2.15*h],[.9,2.75*h],[.72,3.4*h],[.6,3.85*h],[.58,H]],m=n*2,q=(i,j)=>{const a=i/m*2*PI,r=P[j][0]*R-(i%4<2?0:.05*s);return [x+r*cos(a),y+r*sin(a),z+P[j][1]]};for(let j=0;j<P.length-1;j++)for(let i=0;i<m;i++)k.face([q(i,j),q(i+1,j),q(i+1,j+1),q(i,j+1)])
  k.lathe([[.58*R,H-.02],[.61*R,H],[.61*R,H+.08],[.54*R,H+.08],[.53*R,H-.5]],x,y,z,m)
  // a raised rib on every joint of the shell
  k.fine(()=>{for(let i=0;i<n;i++){const a=(i*2+.5)/n*PI,c=cos(a),s=sin(a),w=.028,o=(j,e,t)=>{const r=P[j][0]*R+e;return [x+r*c-t*s,y+r*s+t*c,z+P[j][1]]};for(let j=0;j<P.length-1;j++){k.face([o(j,.035,-w),o(j,.035,w),o(j+1,.035,w),o(j+1,.035,-w)]);k.face([o(j,-.03,-w),o(j,.035,-w),o(j+1,.035,-w),o(j+1,-.03,-w)]);k.face([o(j,.035,w),o(j,-.03,w),o(j+1,-.03,w),o(j+1,.035,w)])}}},.5)}))
 k.use('iron','#24272a',()=>{k.cylinder(x,y,z+H-.45,z+H-.4,.53*R,.53*R,n);for(let i=0;i<6;i++){const a=i*PI/3;k.tube([[x,y,z+H-.2],[x+.5*R*cos(a),y+.5*R*sin(a),z+H-.24]],.07,4)}k.lathe([[.2,-.1],[.2,.06],[.12,.16],[0,.18]],x,y,z+H-.18,10)})
 k.use('plastic',c,()=>k.lathe([[.1*R,0],[.9*R,0],[.95*R,.05*h],[.95*R,.3*h],[.88*R,.33*h],[.82*R,.24*h]],x,y,z+.12*h,n))
 k.fine(()=>{k.use('iron','#8f948f',()=>{const t=z+H+.095,A=(r,a)=>[x+r*cos(a),y+r*sin(a),t];for(const u of [.2,.32,.44,.55])for(let i=0;i<n;i++){const a=i/n*2*PI,d=(i+1)/n*2*PI;k.face([A(u*R-.011,a),A(u*R+.011,a),A(u*R+.011,d),A(u*R-.011,d)])}for(let i=0;i<6;i++){const a=i*PI/3+.2,s=.013,o=v=>[x+v[0]*cos(a)-v[1]*sin(a),y+v[0]*sin(a)+v[1]*cos(a),t+.008];k.face([o([.05,-s]),o([.6*R,-s]),o([.6*R,s]),o([.05,s])])}})
  k.use('plastic',c,()=>{for(const u of [.45,.6,.75]){const P=[[.82*R,u*foot*h],[.94*R,(u-.09)*foot*h],[.95*R,(u-.07)*foot*h]];k.lathe(P,x,y,z+.12*h,n);k.lathe(P.reverse(),x,y,z+.12*h,n)}})},.5)}
function drums({Kit,engine,detail}){
 const k=new Kit({name:'north wing drums',seed:56,detail,style:'drop',painted:[1972]}),z=ROOF2+.26
 for(const [x,y,R,b] of [[67,-23.6,2.3,.05],[62.6,-23,1.8,.3]])k.piece({birth:b},()=>{k.use('iron','#4d4a44',()=>{for(let i=0;i<6;i++){const a=i*PI/3;k.tube([[x+R*.85*cos(a),y+R*.85*sin(a),z],[x+R*.85*cos(a),y+R*.85*sin(a),z+.9]],.07,5)}for(const o of [-.5,.5])k.box(x-R,y+o*R-.08,z+.7,x+R,y+o*R+.08,z+.9,'')});k.use('brushed','#b9c0b8',()=>{k.lathe([[0,.9],[R,.9],[R,3.1],[R*.96,3.15],[R*.3,4],[0,4.02]],x,y,z,26)});k.use('iron','#7a7568',()=>k.fine(()=>{for(const h of [1.5,2.3])k.lathe([[R,h-.03],[R+.03,h],[R,h+.03]],x,y,z,26)}))})
 // rusty frame with dark slats over the three far bays, and a lean-to with a brown roof beside the tower
 k.piece({birth:.5,style:'grow'},()=>{k.use('rust','#6b4a38',()=>{for(let i=0;i<5;i++)for(const y of [-19.35,-22])k.box(65+i*2.6,y,EAVE+.4,65.12+i*2.6,y+.12,z+2,'b');for(const h of [z+.1,z+1.94])k.box(65,-19.36,h,75.52,-19.22,h+.1,'');for(let i=0;i<5;i++)k.box(65,-22,z+1.94,65.12,-19.3,z+2.04,'')});k.use('iron','#3d3a35',()=>{for(let i=0;i<10;i++)k.box(65.1,-19.34,z+.28+i*.165,75.4,-19.25,z+.36+i*.165,'')})})
 k.piece({birth:.6,style:'grow'},()=>{const a=XS-3,c=61,y0=-23.4,y1=-19.9;k.use('paintwall',PLASTER,()=>{k.box(a+.1,y0+.1,z,c-.1,y1-.1,z+.9,'fbt')});k.use('rooftile','#7a5640',()=>k.roof(a,y0,c,y1,z+.9,1.1,{hip:true,over:.35}))})
 return k.build(engine)
}
function cream({Kit,engine,detail}){
 const k=new Kit({name:'north wing cooling tower',seed:57,detail,style:'drop',painted:[1988]})
 k.piece({birth:.02},()=>{const z=ROOF2+.26,[a,c,d,e]=[67.2,-27.4,72.6,-23];k.use('plastic','#d8cda9',()=>{k.box(a,c,z+1.5,d,e,z+3,'t');k.one(()=>{const q=(i,j,h)=>[i?d-.7:a+.7,j?e-.7:c+.7,h],o=(i,j)=>[i?d:a,j?e:c,z+3],t=z+3.7;k.face([o(0,0),o(1,0),q(1,0,t),q(0,0,t)]);k.face([o(1,0),o(1,1),q(1,1,t),q(1,0,t)]);k.face([o(1,1),o(0,1),q(0,1,t),q(1,1,t)]);k.face([o(0,1),o(0,0),q(0,0,t),q(0,1,t)]);k.face([q(0,0,t),q(1,0,t),q(1,1,t),q(0,1,t)])})})
  k.use('iron','#4d504c',()=>{for(const x of [a,(a+d)/2-.06,d-.12])for(const y of [c,e-.12])k.box(x,y,z,x+.12,y+.12,z+1.5);k.box(a+.25,c+.25,z+.3,d-.25,e-.25,z+1.5,'t');k.fine(()=>{for(let i=0;i<6;i++)k.box(a+.12,c+.02,z+.35+i*.19,d-.12,c+.2,z+.39+i*.19,'k')})})})
 k.piece({birth:.5},()=>k.use('panel','#dcd9cf',()=>k.box(73.2,-29.4,ROOF2+.26,75,-27.6,ROOF2+1.96)))
 return k.build(engine)
}
function ribbed({Kit,engine,detail}){
 const k=new Kit({name:'north wing ribbed towers',seed:58,detail,style:'drop',painted:[1996]}),z=ROOF2+.26 // brown with age already in the photograph of November 2007
 ;[[68.6,-24.2,2.6,4.9],[62.9,-22.6,1.75,3.5],[62.9,-27,1.75,3.5]].forEach(([x,y,R,H],i)=>k.piece({birth:.02+.3*i},()=>tub(k,x,y,z,R,H)))
 // green paint on the roof of the North Wing, dull and dirty in the same photograph
 k.piece({birth:.01,style:'show'},()=>{const t=z+.05,o=[XN+.06,-36.28,XE-.52,-19.88];k.use('concrete','#5d8271',()=>k.box(o[0],o[1],z,o[2],o[3],t,'b'));Roof.feltLaps(k,[[o[0],o[1]],[o[2],o[1]],[o[2],o[3]],[o[0],o[3]]],t,{w:1.1,colour:'#527364',bead:'#34483f',patches:3})})
 return k.build(engine)
}
// The wing in the view of 1993: old pipes, a tank and aerials on the roof, which stayed until the new plant came (births below .5), and rust along the edges of the slabs
// where water drips off, which went when the front was done up in the later nineties.
function rusty({Kit,engine,detail}){
 const k=new Kit({name:'south wing rust',seed:60,detail,style:'show'}),z=ROOF2+.03,on=(b,fn,style)=>k.piece({birth:b,style},fn)
 // broken brown line along the lower edge of each ledge, where the drops hang: thin, dull and frayed at its ends
 const line=(x0,x1,y,h,b)=>on(b,()=>{for(let x=x0+.3*k.rand();x<x1-.2;){const w=.35+1.9*k.rand()**2,q=min(x1,x+w),c=['#9c8068','#84695a','#ab9379'][floor(k.rand()*3)],t=.006+.016*k.rand(),e=(q-x)*(.1+.3*k.rand()),s=(q-x)*(.1+.3*k.rand());k.use('rust',c,()=>k.fine(()=>{k.face([[x,y-.009,h-.006],[q,y-.009,h-.006],[q-s,y-.009,h+t],[x+e,y-.009,h+t]]);k.face([[x,y+.05,h-.006],[q,y+.05,h-.006],[q,y-.009,h-.006],[x,y-.009,h-.006]])}));x=q+.06+.5*k.rand()*k.rand()}})
 for(let g=2;g<9;g++)line(X0,XT-.02,g<8?EDGE-.03:-38.98,g<8?L[g]-.03:EAVE,.6+.03*g)
 for(let g=2;g<8;g++){line(XN+.05,CUT-.02,NF,L[g]-.03,.61+.03*g);line(CUT+.02,XE-.05,NF,L[g]-.03,.62+.03*g)}
 // flat roof: rusty pipes along the street edge, a rendered tank with its pipes, vents, aerials
 on(.05,()=>Roof.pipeRack(k,[[30.4,-31.2],[30.4,-36.35],[46.2,-36.35]],{n:2,r:.05,z,h:.12,step:2.2,colours:['#8f5f4c','#74503f'],lag:0,valves:1,down:[true,true]}),'drop')
 on(.15,()=>{Roof.waterTank(k,39.6,-24.6,z,{kind:'concrete',w:3.2,d:2.1,h:1.5,colour:'#cfc8b8'});Roof.tankPipes(k,[[37.7,-24.4],[36.2,-24.4],[36.2,-28.6]],{z,up:.8,n:2,r:.03,colour:'#7d6153'})},'drop')
 on(.3,()=>{for(const [x,y] of [[27.6,-33.5],[33.9,-27.2],[43.6,-30.1]])Roof.gooseneck(k,x,y,z,{r:.07,h:.7,colour:'#8f9088'});Roof.cowl(k,28.2,-26.4,z,{kind:'turbine',r:.17,h:.8});Roof.aerial(k,34.8,-32.2,z,{kind:'yagi',h:3.6,n:3,aim:20});Roof.toolHeap(k,42.6,-33.4,z,{deg:80})},'drop')
 // a hood of sheet iron over a window at the back of the roof storey, orange with rust in 2007, which has run down the wall on both sides
 k.side(XE-.45,-20,CUT,-20,0,()=>on(.4,()=>{const {x,z,w,h}=RW[1],t=z+h+.05;k.use('rust','#9a5a35',()=>{k.box(x-.18,-.5,t,x+w+.18,.02,t+.045,'');k.box(x-.18,-.5,t-.09,x+w+.18,-.475,t,'t')});for(const [u,q,l] of [[x-.2,.07,.9],[x-.11,.09,1.75],[x+w+.02,.1,1.3],[x+w+.13,.06,1.9],[x+w+.21,.05,.6]])k.use('rust',l>1.5?'#b67538':'#a8693c',()=>k.fine(()=>k.face([[u+.02,-.009,t-l],[u+q*.7,-.009,t-l],[u+q,-.009,t],[u,-.009,t]])))}))
 // a red cloth caught on a bracket of the big flue, dark stains of rust that run down below the brackets
 k.side(XE,NF,XE,-19,0,()=>{on(.9,()=>k.use('cloth','#b23a30',()=>{const h=L[4]+1.62,P=[[.08,-1.1,0],[.3,-1.12,.03],[.36,-1.08,-.35],[.24,-1.13,-.82],[.1,-1.07,-.6]];k.face(P.map(([x,y,u])=>[x,y,h+u]));k.face(P.map(([x,y,u])=>[x,y+.006,h+u]).reverse())}))
  // a run of rust or dirt: pale tongues of unequal length, on them a few narrow darker streaks
  // every strip in a plane of its own, so that none flickers where they lie over each other
  let nr=0;const P=['#d2c8bb','#c9beae','#d6cec3','#c3b6a5'],R=['#9c6b48','#b08b6a','#8a6248'],D=['#8f7f6e','#a39480','#7f6f60'],strip=(u,q,a,e,y,c)=>k.use('rust',c,()=>k.fine(()=>k.face([[u+q*.45,y,e],[u+q*.85,y,mix(e,a,.38)],[u+q,y,a],[u,y,a],[u+q*.12,y,mix(e,a,.55)]]))),
   run=(x,t,l,w,c,y=0)=>{const o=.0003*(nr++%5);for(let i=0;i<4;i++)strip(x+w*(.23*i-.04+.08*k.rand()),w*(.2+.16*k.rand()),t-.05*k.rand(),t-l*(.25+.75*k.rand()),y-.008-.0015*i-o,P[i]);for(let i=0;i<3;i++)strip(x+w*(.06+.3*i+.14*k.rand()),w*(.06+.1*k.rand()),t-.35*l*k.rand()**2,t-l*(.4+.6*k.rand()),y-.016-.0015*i-o,c[i])}
  for(let g=2;g<8;g++)on(.76+.02*g,()=>{const z=L[g]+TH,h=L[g]+1.55,H=(z-L[g-1]-TH)/2;if(g>2)for(const x of [.14,1.06])run(x,h,1.4+1.8*k.rand(),.2,R)
   for(const x of [1.68,4.06,4.7,5.48])run(x,L[g]+3.3-1.4*k.rand(),2+1.8*k.rand(),.26,k.rand()<.5?R:D)
   // the wall under the landings and behind the flights, and the outer faces of their parapets
   for(let i=0;i<5;i++){run(9.95+2.4*k.rand(),z-.16,.35+1.9*k.rand()**2,.14+.4*k.rand(),D);run(8.5+3.7*k.rand(),z+1.19,.2+.9*k.rand()**2,.1+.36*k.rand(),D,-1.55)}
   for(let i=0;i<5;i++){const u=.12+.4*i;run(12.85+u,z-.36-H*u/2.5,.35+1.6*(1-u/2.5)*(.6+.4*k.rand()),.4,i%3?D:R)}})
  // the longest reach over several storeys, beside the pipes and in the corners of the rib
  for(const [x,t,l,w] of [[1.52,33.9,9,.24],[2.06,30.2,11,.2],[2.8,34.1,7,.24],[3.64,33.4,12,.24],[4.6,34,10,.22],[5.62,31.6,9,.22],[6.5,34.1,4,.2]])on(.9,()=>run(x,t,l,w,x>3&&x<5?D:R))})
 k.side(XE-.45,-36.1,XE-.45,-20,0,()=>on(.93,()=>k.use('rust','#c27f48',()=>k.fine(()=>{for(const [x,w,l] of [[.05,.12,2.1],[.2,.16,2.6],[.38,.08,1.5],[.48,.06,.9]])k.face([[x+.02,-.009,37.57-l],[x+w-.03,-.009,37.57-l],[x+w,-.009,37.57],[x,-.009,37.57]])}))))
 k.frame(0,-36.45,0,0,()=>on(.93,()=>k.use('rust','#c98a56',()=>k.fine(()=>{for(let x=73.2;x<75.5;x+=.05+.08*k.rand()){const w=.03+.05*k.rand(),l=.08+.6*k.rand()**2;k.face([[x+w*.3,-.009,38.42-l],[x+w*.6,-.009,38.42-l],[x+w,-.009,38.42],[x,-.009,38.42]])}}))))
 return k.build(engine)
}
// ================================================================ after the North Wing was lowered: a tall steel frame against the bays left standing, a deck over the street front and a wide one behind it
function crown({Kit,engine,detail}){
 const k=new Kit({name:'north wing roof steel',seed:48,detail,style:'drop',painted:[2014]}),z=L[5]+TH+.02,FR=NF+.06
 k.piece({birth:0,style:'grow'},()=>k.use('gravel','#837d72',()=>flat(k,CUT+.02,NF+.13,XE-.02,-19.05,z)))
 // the end of the two bays left at full height is clad in grey sheets
 k.side(CUT,NF+.02,CUT,-19.05,0,Q=>k.use('panel','#969b9a',()=>{for(let j=0;j<4;j++)k.piece({birth:.05+.04*j,style:'slide'},()=>{const n=11,a=[z,z+4,z+8,NTOP][j],c=[z+4,z+8,NTOP,ROOF2+.255][j];for(let i=0;i<n;i++){const u=Q*i/n,s=max(u,j<3?.43:3.05),e=j<3?u+Q/n:min(u+Q/n,Q-.63);if(e>s+.2)k.box(s+.012,-.05,a+.012,e-.012,.02,c-.012,j>1?'b':i?'kb':'b')}})}))
 // rolled sections: two flanges and a web
 const post=(x,y,z0,z1,w=.1)=>k.one(()=>{k.box(x-w,y-w,z0,x+w,y-w+.016,z1,'bt');k.box(x-w,y+w-.016,z0,x+w,y+w,z1,'bt');k.box(x-.008,y-w+.016,z0,x+.008,y+w-.016,z1,'bfkt')}),
  beam=(x0,y0,x1,y1,t,h=.24,w=.07)=>k.one(()=>{const X=y1===y0;for(const [a,c] of [[t-h,t-h+.018],[t-.018,t]])X?k.box(x0,y0-w,a,x1,y0+w,c,''):k.box(x0-w,y0,a,x0+w,y1,c,'');X?k.box(x0,y0-.007,t-h,x1,y0+.007,t,'bt'):k.box(x0-.007,y0,t-h,x0+.007,y1,t,'bt')}),
  tie=(a,c,q=.035)=>k.tube([a,c],q,4),fence=(x0,y0,x1,y1,h,n)=>k.side(x0,y0,x1,y1,0,q=>{for(const u of [.55,1.1])k.tube([[0,0,h+u],[q,0,h+u]],.022,5);for(let i=0;i<=n;i++)k.box(q*i/n-.02,-.02,h,q*i/n+.02,.02,h+1.1,'b');k.box(0,-.012,h,q,.012,h+.12,'b')})
 k.mat('paint','#969b98')
 {const X=[61.75,64.25,66.8],Y=[-37.2,-31.6,-26,-20.5],Z=[z,28,32,36.05]
  X.forEach((x,i)=>Y.forEach((y,j)=>k.piece({birth:.2+.03*(i+j)},()=>{post(x,y,z,Z[3]-.24);k.box(x-.17,y-.17,z,x+.17,y+.17,z+.025)})))
  for(let n=1;n<4;n++)k.piece({birth:.3+.09*n},()=>{for(const y of Y)beam(X[0],y,X[2],y,Z[n]);for(const x of X)beam(x,Y[0],x,Y[3],Z[n]-.01)
   for(const i of [0,1])for(const [u,v] of [[Z[n-1],Z[n]-.2],[Z[n]-.2,Z[n-1]]]){tie([X[i],Y[0]-.04,u],[X[i+1],Y[0]-.04,v]);tie([X[i],Y[3]+.04,u],[X[i+1],Y[3]+.04,v])}for(const j of [0,2])for(const [u,v] of [[Z[n-1],Z[n]-.2],[Z[n]-.2,Z[n-1]]])tie([X[2]+.04,Y[j],u],[X[2]+.04,Y[j+1],v])})
  // gangway along the top, a white platform lower down toward the hill and a dark louvred box over the street end
  k.piece({birth:.66},()=>{k.box(X[0]-.1,Y[0]-.3,36.05,63.3,Y[3]+.3,36.1,'');fence(X[0]-.1,Y[0]-.27,63.27,Y[0]-.27,36.1,2);fence(63.27,Y[0]-.27,63.27,Y[3]+.27,36.1,12);fence(63.27,Y[3]+.27,X[0]-.1,Y[3]+.27,36.1,2)})
  k.piece({birth:.7},()=>{for(const y of [-26.9,-22.7,-18.6])beam(63.6,y,67.2,y,33.98,.22);for(const x of [63.9,66.9])post(x,-18.6,27.2,33.76,.08);k.use('paint','#dfe0dc',()=>k.box(63.75,-27.1,33.98,67.25,-18.4,34.08,''));fence(67.22,-27.1,67.22,-18.42,34.08,7);fence(67.22,-18.42,63.78,-18.42,34.08,3)})
  k.piece({birth:.74},()=>{k.use('panel','#3c4246',()=>k.box(63.7,-37.6,32.02,66.6,-28.1,35.2,''));k.use('iron','#23282b',()=>k.side(66.6,-37.6,66.6,-28.1,0,Q=>{for(let i=0;i<4;i++)k.louvre(.2+i*2.35,32.3,2.1,2.6,{y:-.03,deep:.06,pitch:.16})}))})}
 // two white pipes hooked over the third band run down the corner
 k.piece({birth:.9},()=>k.use('plastic','#dcdad2',()=>{for(const x of [75.42,75.66])k.tube([[x,NG+.02,L[3]+.43],[x,NF-.1,L[3]+.43],[x,NF-.13,L[3]+.34],[x,NF-.13,8.2]],.042,7)}))
 // wide deck behind it, over the whole depth of the lowered bays and a stride past their end wall, with two pink plant boxes
 {const a=67,c=77.95,y0=-33,y1=-18.4,t=27.2,PX=[67.3,71.1,75.2],PY=[-32.6,-28,-23.4,-19.5],in0=x=>x<XE-.2
  for(const x of PX)for(const y of PY)k.piece({birth:.42+.008*(y+33)},()=>{post(x,y,z,t-.6);k.box(x-.17,y-.17,z,x+.17,y+.17,z+.025)})
  k.piece({birth:.55},()=>{for(const y of PY)beam(a,y,c,y,t-.28,.32,.09);for(let x=a+.08;x<c;x+=1.35)beam(x,y0,x,y1,t-.05);for(const y of PY)tie([PX[2],y,z+1],[c-.3,y,t-.6],.05)})
  k.piece({birth:.62},()=>{k.use('concrete','#cbccc8',()=>k.box(a,y0,t-.05,c,y1,t+.02,''));k.fine(()=>k.use('rubber','#6d6e6a',()=>{for(const y of [-29.9,-26.2,-21.4])k.box(70.4,y-.011,t+.02,c-.08,y+.011,t+.027,'b');k.box(73.6,y0+.1,t+.02,73.618,y1-.1,t+.026,'b')}));for(const [x,y] of [[77.4,-32.4],[77.4,-19]])Roof.outlet(k,x,y,t+.02,{s:.22,patch:'#b9b5ab'});k.use('paint','#b9bdb9',()=>{for(const [p,q,u,v] of [[a,y0-.02,c,y0],[a,y1,c,y1+.02]])k.box(p,q,t-.32,u,v,t+.06,'');k.box(c,y0,t-.32,c+.02,y1,t+.06,'')});fence(a,y0+.05,c-.03,y0+.05,t+.02,9);fence(c-.03,y0+.05,c-.03,y1-.05,t+.02,12);fence(c-.03,y1-.05,a,y1-.05,t+.02,9)})
  for(const [p,q] of [[-32.65,-27.1],[-26.05,-21]])k.piece({birth:.8},()=>{k.use('concrete','#a9a498',()=>k.box(68.2,p+.1,t+.02,70,q-.1,t+.16,''));k.use('panel','#c23a63',()=>k.box(68.1,p,t+.16,70.1,q,t+1.7,''));k.use('iron','#5a2a3a',()=>{k.side(70.1,p,70.1,q,0,Q=>{for(let i=0;i<3;i++)k.louvre(.3+i*(Q-.5)/3,t+.5,(Q-.5)/3-.2,.9,{y:-.03,deep:.05,pitch:.1})});k.fine(()=>{for(const y of [p+(q-p)/3,p+(q-p)*2/3])k.box(68.1,y-.02,t+1.7,70.1,y+.02,t+1.72,'')})})})
  k.piece({birth:.86},()=>k.use('rubber','#2f3233',()=>{for(const o of [0,.09])k.tube([[70.3+o,-32.3,t+.07],[70.3+o,-20.5,t+.07],[70.1+o,-19.8,t+.07],[69.3,-19-o,t+.07],[66.94,-18.86-o,t+.09],[66.94,-18.76-o,t+.3],[66.94,-18.76-o,33.7]],.032,6);k.use('satin','#8f9492',()=>k.fine(()=>{for(let y=-31.6;y<-20.5;y+=1.6)k.box(70.24,y,t+.02,70.45,y+.05,t+.045,'b')}))}))}
 {const a=65.95,c=75.55,back=-35.25,t=27.2 // low deck: joists run toward the street and stick out past the front beam
  for(const x of [66.6,70.9,75.1])for(const y of [-38.3,-35.7])k.piece({birth:.4},()=>{post(x,y,z,t-.62);k.box(x-.17,y-.17,z,x+.17,y+.17,z+.025);tie([x,y,t-1.6],[x+(x>75?-.9:.9),y,t-.6])})
  k.piece({birth:.5},()=>{for(const y of [-38.3,-35.7])beam(a,y,c,y,t-.3,.32,.09);for(let x=a+.08;x<c;x+=.94)beam(x,FR,x,back,t-.05)});k.piece({birth:.6},()=>{k.box(a,FR,t-.05,c,back,t,'');k.use('concrete','#cbccc8',()=>k.box(a+.02,FR+.02,t-.01,c-.02,back-.02,t+.022,'b'));k.fine(()=>k.use('rubber','#6d6e6a',()=>{k.box(a+.05,-37.3,t+.022,c-.05,-37.278,t+.028,'b');for(const x of [69.2,72.4])k.box(x,FR+.05,t+.022,x+.018,back-.05,t+.027,'b')}));k.box(a,FR-.012,t-.3,c,FR,t+.02,'k');fence(a,FR+.03,c-.03,FR+.03,t,6);fence(c-.03,FR+.03,c-.03,back,t,3);fence(a,back,a,FR+.03,t,3)})
  k.piece({birth:.75},()=>{k.use('panel','#c9c8c0',()=>{for(const [x,w,h] of [[67.2,1.5,1.3],[69.4,1.1,1.5],[72.3,2,1.1]])k.box(x,-38.6,z+.12,x+w,-37.6,z+.12+h)});k.use('iron','#454947',()=>{for(const [y,h] of [[-37.2,.35],[-36.8,.35],[-36.4,.6]])k.tube([[61.6,y,z+h],[74.9,y,z+h]],.09,8);k.tube([[66.2,-38.9,z+.3],[74.9,-38.9,z+.3]],.06,6);for(const [x,w] of [[67.2,1.5],[69.4,1.1],[72.3,2]])k.box(x+.1,-38.5,z,x+w-.1,-37.7,z+.12,'t')})})}
 return k.build(engine)
}

// Plant on the roofs of the wing as the air views of today show it: silver ducts, white pipes in frames, a slatted cream housing over the street,
// two ribbed cooling towers and roofs painted green. Between them lie the things that keep a roof going: felt laps, gullies, a walkway, earthing tape.
function services({Kit,engine,detail}){
 const k=new Kit({name:'south wing roof plant',seed:59,detail,style:'drop',painted:[2014]}),z=ROOF2+.055,zn=ROOF2+.28,GRN='#62b59c',WP='#dfe1dc',on=(b,fn,style)=>k.piece({birth:b,style},fn)
 // painted roofs and a green rim
 on(.02,()=>k.use('paintwall',GRN,()=>{k.box(46.94,-27.66,41.9,54.41,-18.14,41.955,'b');k.box(RT[0]+.2,RT[2]+.2,RT[4]-.7,RT[1]-.2,RT[3]-.2,RT[4]-.67,'b');k.box(54.55,-21.11,40.1,57.91,-11.74,40.155,'b')}),'show')
 on(.03,()=>k.use('paintwall','#b4d6c9',()=>k.sweep([[.012,-.16],[.012,.08],[-.14,.08],[-.14,.01]],[[27.1,-20.3],[X0-.75,-23.9],[X0-.75,AF-.45],[XN+.02,AF-.45]],ROOF2)),'show')
 // dark roofing felt in lapped sheets, stained by standing water, with gullies where the falls meet
 on(.04,()=>{k.use('concrete','#5a5855',()=>k.prism([[X0-.58,AF-.28],[XN-.1,AF-.28],[XN-.1,-27.95],[46.62,-27.95],[46.62,-20.47],[27.18,-20.47],[X0-.58,-23.98]],ROOF2-.02,z));k.use('concrete','#7b7875',()=>k.box(X0-.18,-38.88,EAVE+.66,XT-.02,AF-.02,EAVE+.715,'bkr'))
  const o={w:1.02,colour:'#625f5b',bead:'#2f2d2b'};Roof.feltLaps(k,[[X0-.5,AF-.2],[46.5,AF-.2],[46.5,-20.6],[27.25,-20.6],[X0-.5,-23.9]],z,{...o,patches:7});Roof.feltLaps(k,[[X0-.12,-38.82],[XT-.06,-38.82],[XT-.06,AF-.06],[X0-.12,AF-.06]],EAVE+.715,{...o,w:1.2,patches:3,colour:'#858280'});for(const x of [28.9,38.2])Roof.outlet(k,x,-36.75,EAVE+.72,{patch:'#5d5a56'});Roof.feltLaps(k,[[46.5,AF-.2],[XN-.16,AF-.2],[XN-.16,-28.05],[46.5,-28.05]],z,{...o,patches:2})
  for(const [x,y] of [[25.1,-35.9],[37.6,-36.2],[45.6,-26],[33.2,-21.2],[52.4,-36.2]])Roof.outlet(k,x,y,z+.005,{patch:'#4f4c48'})
  k.use('panel','#8f9593',()=>k.sweep([[.055,.02],[.03,.12],[.03,.18],[.0,.2]],[[46.75,-21],[46.75,-27.85],[XN,-27.85]],z)) // flashing at the foot of the plant block
 },'show')
 on(.06,()=>Roof.lightningTape(k,[[27.1,-20.36],[X0-.68,-23.92],[X0-.68,AF-.38],[XN-.1,AF-.38]],ROOF2+.08,{rods:7,down:0}))
 // two silver ducts on trestles and the white units they run into
 const D={z,mat:'panel',colour:'#b7bdbf',pitch:1.25}
 on(.12,()=>Roof.duct(k,[[26.6,-31.2],[26.6,-24.7],[29,-22.75],[30.1,-22.75]],{...D,w:1.24,h:1.05,leg:.55,ends:['mouth','open']}))
 on(.14,()=>Roof.duct(k,[[30,-22.75],[34.4,-22.75]],{...D,w:1.9,h:1.25,leg:.45,pitch:1.1,ends:['cap','cap']}))
 on(.16,()=>Roof.duct(k,[[28.2,-21.1],[35.5,-21.1],[37.35,-22.95],[37.35,-24.97]],{...D,w:.86,h:.86,leg:.75,ends:['down','open']}))
 on(.2,()=>Roof.duct(k,[[40.15,-25.5],[40.15,-23.4],[41.3,-22.4],[43.9,-22.4],[45.2,-21.3],[45.9,-21.3]],{...D,w:1,h:.9,leg:.5,ends:['cap','down']}))
 on(.22,()=>{Roof.duct(k,[[32.95,-30.4],[32.95,-26.2]],{...D,w:.8,h:.6,leg:.78,pitch:1.05,ends:['cap','down'],colour:'#c9cecf'});Roof.duct(k,[[41.65,-23.9],[41.65,-22.88]],{...D,w:.6,h:.5,leg:.66,ends:['open','open']})})
 on(.24,()=>Roof.airUnit(k,37.35,-26.25,z,{w:2.6,d:2.2,h:1.72,deg:90,stub:false,colour:'#dcddd7'}))
 on(.25,()=>Roof.airUnit(k,41.65,-24.8,z,{w:1.9,d:1.25,h:1.35,deg:90,stub:false,colour:'#d8dad5'}))
 on(.25,()=>{k.use('panel','#a9c6cf',()=>k.box(44.5,-25.1,z+.1,45.5,-23.5,z+1.25,''));k.use('iron','#454947',()=>{k.box(44.6,-25,z,45.4,-23.6,z+.1,'t');k.fine(()=>{k.box(44.44,-24.31,z+.14,44.5,-24.29,z+1.2,'r');for(const y of [-24.42,-24.22])k.box(44.45,y,z+.62,44.5,y+.03,z+.8,'r')})})})
 // white pipes in their frames, the lagged ones banded, with valves; the pale tray for the cables crosses under them
 on(.26,()=>Roof.pipeRack(k,[[28.45,-25.3],[28.45,-34.1],[39.9,-34.1]],{n:3,r:.062,z,h:.5,step:2.6,colours:[WP],valves:2,down:[true,true],colour:'#d6d8d3'}))
 on(.28,()=>Roof.pipeRack(k,[[29.5,-28.3],[39.7,-28.3]],{n:4,r:.06,z,h:.32,step:2.5,colours:[WP,'#cfd3d0',WP,'#b9c3c6'],valves:2,down:[true,true],colour:'#d6d8d3'}))
 on(.29,()=>Roof.pipeRack(k,[[31.4,-29.2],[31.4,-31.75],[35.7,-31.75]],{n:2,r:.05,z,h:.13,step:1.9,colours:[WP],lag:0,down:[true,true]}))
 on(.27,()=>Roof.cableTray(k,[[24.5,-32.5],[39.8,-32.5]],{z,w:.42,up:.2,n:3,mat:'panel',colour:'#bcd0d6',cables:['#8f989b','#4c5051','#a7afb1']}))
 on(.3,()=>{Roof.fanBox(k,36.1,-30,z,{r:.42,t:.42,out:'side',colour:'#86a9bf',guard:'#8c8f8a'});k.use('paint','#aab1af',()=>{k.lathe([[0,.32],[.3,.38],[.42,.56],[.42,1.35],[.3,1.53],[0,1.59]],30,-30.4,z,14);for(let i=0;i<3;i++){const a=i*2.1+.4;k.tube([[30+.34*cos(a),-30.4+.34*sin(a),z],[30+.34*cos(a),-30.4+.34*sin(a),z+.6]],.025,4)}});k.use('plastic','#4f87b5',()=>k.lathe([[.27,0],[.29,.03],[.29,.3],[.3,.32],[.29,.34],[.29,.84],[.27,.88],[.0001,.88]],29.2,-31,z,12))})
 // ducts and machines on the low flat roof behind the wing
 on(.31,()=>{const h=16.99;Roof.duct(k,[[26.7,-16.75],[36.2,-16.75],[36.2,-19.26]],{...D,z:h,w:.74,h:.58,leg:.32,ends:['down','open'],colour:'#a9afaf'});Roof.roundDuct(k,[[27.6,-18.6],[33.2,-18.6]],{z:h,r:.19,leg:.26,down:[true,true],mat:'panel',colour:'#a5abaa'});Roof.condenserRow(k,31,-17.5,h,2,{h:1.05,w:.86,d:.4})})
 // walkway of weathered duckboards from the door of the plant block to the housing
 on(.32,()=>Roof.duckboards(k,[[46.2,-26.45],[39.4,-26.45],[39.4,-31.4]],{z,w:.6,slat:.2,mat:'timber',colour:'#8d877b'}))
 for(let i=0;i<4;i++)k.piece({birth:.3+.01*i,style:'slide'},()=>k.use('paint','#e4e5e0',()=>{const y=-19.75-i*.24;k.tube([[43.3,y,35.42+i*.07],[29.4,y,35.42+i*.07]],.055,6);k.fine(()=>{for(let x=30;x<43.4;x+=2.6)k.box(x-.03,y-.04,35.29,x+.03,y+.04,35.4+i*.07,'b')})}))
 // yellow gas pipes and the white grid over the stair tower and the first bays of the North Wing: two fields wide, three deep
 on(.34,()=>k.use('paint','#e0b93a',()=>{for(let i=0;i<4;i++){const x=48.25+i*.27;k.tube([[x,-35.7,z-.01],[x,-35.7,z+.68],[x,-35.63,z+.75],[x,-32.47,z+.75],[x,-32.4,z+.68],[x,-32.4,z-.01]],.065,8);k.fine(()=>{for(const y of [-35.7,-32.4])k.cylinder(x,y,z+.3,z+.34,.1,.1,8)})}k.use('iron','#6d7371',()=>{for(const y of [-34.9,-33.2])k.box(48.12,y-.03,z+.63,49.19,y+.03,z+.69,'');for(const y of [-34.9,-33.2])for(const x of [48.12,49.13])k.box(x,y-.03,z,x+.06,y+.03,z+.63,'bt')})}))
 on(.4,()=>k.use('paint','#e8e8e3',()=>{const h=z+.62;k.stained(.6,()=>{for(const y of [-37,-35.15,-33.3,-31.4])k.box(52.9,y-.14,h,61.5,y+.14,h+.3,'');for(const x of [53.05,57.2,61.35])k.box(x-.14,-37.1,h+.004,x+.14,-31.3,h+.304,'')});for(const x of [53.05,57.2,60.95])for(const y of [-36.2,-33.3,-31.4])k.box(x-.1,y-.1,x>54.2?ROOF2+.25:z,x+.1,y+.1,h,'b')}))
 // cream housing with slats, seen over the parapet from the street; it stands on a white frame
 on(.46,()=>k.use('steel','#8f9492',()=>{for(const x of [40.4,43.4,46.4])for(const y of [-35,-31.3,-27.6]){k.box(x-.1,y-.1,z,x+.1,y+.1,38.6,'b');k.fine(()=>k.box(x-.2,y-.2,z,x+.2,y+.2,z+.02,'b'))}k.use('paint','#dfe1dc',()=>{for(const y of [-35.2,-31.4,-27.6])k.box(40.12,y,38.56,46.78,y+.2,38.8,'');for(const x of [40.12,43.3,46.58])k.box(x,-35.18,38.57,x+.2,-27.42,38.79,'')})}))
 on(.5,()=>{const [a,c,d,e,t0,t1]=[40.1,-35.3,46.8,-27.3,38.8,41];k.use('panel','#ded5b4',()=>{k.box(a,c,t0,d,e,t0+.12,'');k.box(a+.12,c+.12,t0+.12,d-.12,e-.12,t1-.1,'bt');k.box(a-.05,c-.05,t1-.12,d+.05,e+.05,t1,'');for(const [p,q] of [[[a,c],[d,c]],[[d,c],[d,e]],[[d,e],[a,e]],[[a,e],[a,c]]])k.side(...p,...q,0,Q=>{const n=round(Q/1.1);for(let i=0;i<=n;i++)k.box(max(0,Q*i/n-.05),-.01,t0+.12,min(Q,Q*i/n+.05),.1,t1-.12,'bt');k.use('panel','#c9bf9c',()=>k.fine(()=>{for(let j=0;j<14;j++)k.box(.02,.03,t0+.18+j*.133,Q-.02,.09,t0+.24+j*.133,'klr')}))})})
  // the lid is made of trays with upstanding seams both ways, a flue comes out at one corner
  k.use('panel','#cfc6a4',()=>k.fine(()=>{for(let i=1;i<6;i++)k.box(a+(d-a)*i/6-.02,c,t1,a+(d-a)*i/6+.02,e,t1+.02,'b');for(let i=1;i<7;i++){const y=c+(e-c)*i/7;for(let j=0;j<6;j++)k.box(a+(d-a)*j/6+.02,y-.015,t1,a+(d-a)*(j+1)/6-.02,y+.015,t1+.014,'blr')}}))
  k.use('satin','#8f9492',()=>k.lathe([[.4,0],[.36,.03],[.33,.05],[.33,.16],[.3,.16],[.3,.03]],46.1,-28.05,t1,14));k.use('flat','#1f2322',()=>k.cylinder(46.1,-28.05,t1+.03,t1+.04,.3,.3,14))
  k.side(d,e,a,e,0,()=>Roof.ladder(k,1.2,0,z,t1,{off:.16}))})
 // the two ribbed towers stand on the bays that kept their height, with their pipes and a rail along the edge
 for(const [y,b] of [[-28.8,.6],[-23.7,.72]])on(b,()=>{k.use('steel','#7d827f',()=>{for(const o of [-1.4,1.4])k.box(56.7,y+o-.09,ROOF2+.26,60.9,y+o+.09,ROOF2+.44,'')});tub(k,58.9,y,ROOF2+.44,2.42,4.0,{n:20});k.use('iron','#8fa0a3',()=>k.tube([[55.05,y+.6,zn+.47],[56.75,y+.6,zn+.47]],.09,8));k.frame(58.9,y,0,-90,()=>Roof.ladder(k,0,-2.3,zn+.2,zn+3.2,{off:.1}))})
 on(.76,()=>Roof.pipeRack(k,[[55.05,-31.6],[55.05,-21.36]],{n:2,r:.095,z:zn,h:.36,step:2.5,colours:['#8fa0a3','#a9b2b1'],lag:2,valves:0,down:[true,false]}))
 on(.8,()=>{Roof.parapetRail(k,[[60.96,-30.9],[60.96,-19.86],[58.3,-19.86]],zn,{h:1.05,step:1.9})})
 // on the plant block, the stair tower and the lower green roof
 on(.84,()=>{const t=41.95;Roof.hatch(k,48.2,-20,t);Roof.condenserRow(k,48.9,-25.4,t,2,{h:1.5});for(const [x,y] of [[50.6,-19.6],[53.4,-25.4]])Roof.cowl(k,x,y,t,{kind:'hood',r:.18,h:.7});Roof.lightningTape(k,[[46.85,-18.05],[46.85,-27.75],[54.5,-27.75],[54.5,-18.05]],42.12,{rods:5});Roof.cowl(k,56.2,-13.4,40.15,{kind:'hood',r:.2,h:.7});Roof.hatch(k,56.3,-17.4,40.15)})
 on(.88,()=>{const t=RT[4]-.672;Roof.hatch(k,48.6,-13.2,t);Roof.aerial(k,52.4,-13.1,t,{kind:'dish',size:1.1,aim:150})})
 // a rusty air conditioner in the side window of the sixth storey
 k.side(X0-.03,COL+.04,X0-.03,FIN-.02,0,()=>on(.91,()=>Fit.acWindow(k,.507,L[6]+2.33,{w:.46,h:.42,inset:.05,board:[.012,.012,.02,.27],rusty:true}),'show'))
 // sheet duct on the wall of the building next door: from a small window of the third storey aslant and straight down, in lengths joined by flanges, to a window near the ground (street views since 2019)
 k.frame(0,-35.62,0,0,()=>on(.93,()=>{
  k.use('paintwall','#efeee9',()=>{for(const P of [[[22.02,13.1],[22.8,12.92],[22.86,16.1],[22.84,19.25],[22.06,18.6]],[[21.32,10.62],[22.72,10.5],[22.88,12.8],[22.8,13.5],[21.46,13.75]]])k.face(P.map(([x,z])=>[x,-.022,z]))}) // the plaster was made good round it
  k.use('panel','#c6c9c7',()=>k.stained(.75,()=>{const H=.31,D=-.31,dir=(a,c)=>{const x=c[0]-a[0],z=c[1]-a[1],l=hypot(x,z);return [x/l,z/l]}
  const tube=(P,h,y)=>{const n=P.length-1,E=P.map((p,i)=>{const u=dir(P[max(0,i-1)],P[max(1,i)]),v=dir(P[min(n-1,i)],P[min(n,i+1)]),s=h/(1+u[0]*v[0]+u[1]*v[1]),a=(u[1]+v[1])*s,b=(u[0]+v[0])*s;return [[p[0]+a,p[1]-b],[p[0]-a,p[1]+b]]}),q=([x,z],y)=>[x,y,z]
   for(let i=0;i<n;i++){const [[l,r],[a,c]]=[E[i],E[i+1]];k.face([q(a,y),q(c,y),q(r,y),q(l,y)]);k.face([q(a,-.004),q(a,y),q(l,y),q(l,-.004)]);k.face([q(c,y),q(c,-.004),q(r,-.004),q(r,y)])}
   const [l,r]=E[0],[a,c]=E[n];k.face([q(l,y),q(r,y),q(r,-.004),q(l,-.004)]);k.face([q(a,-.004),q(c,-.004),q(c,y),q(a,y)])}
  const P=[[23.5,19.76],[22.5,18.14],[22.5,14.72],[21.96,12.5],[21.96,9.02]];tube(P,H,D)
  k.fine(()=>{k.mat('panel','#a4a7a4');const [a,c]=[dir(P[0],P[1]),dir(P[2],P[3])],at=(p,u,t)=>[p[0]+u[0]*t,p[1]+u[1]*t];for(const [p,u] of [[at(P[0],a,1.05),a],[[22.5,17.5],[0,-1]],[[22.5,16.31],[0,-1]],[[22.5,15.1],[0,-1]],[at(P[2],c,1.05),c],[[21.96,11.6],[0,-1]],[[21.96,10.4],[0,-1]]])tube([at(p,u,-.018),at(p,u,.018)],H+.022,D-.02)
   k.use('iron','#9a9c97',()=>{for(const [x,z] of [[22.5,16.9],[22.5,15.6],[21.96,11],[21.96,9.8]])k.box(x-H-.08,-.03,z-.02,x+H+.08,-.004,z+.02,'k')})})}))}))
 // on the street front: cables that zigzag along the band over the shops, small lamps under the ribs that light the wall
 k.frame(0,NF-.022,0,0,()=>on(.9,()=>{const h=L[2]+.2;for(const [o,s] of [[0,1],[.16,-1]])Fit.conduit(k,Array.from({length:13},(_,i)=>[XN+.3+i*1.72,h+.4+o+s*(i%2?.3:-.1)]),{n:1,r:.011,box:'square',at:[1,4,7,10],colour:o?'#6f706b':'#8b8981'});for(const x of [57.32,64.64,72.02])for(const g of [2,3])Fit.floodlight(k,x,L[g]+.07,{kind:'led',w:.2,out:.22,tilt:-24,colour:'#33373a'})},'slide'))
 // chipped paint along the lower edge of the ledges
 on(.94,()=>k.use('concrete','#7f796d',()=>k.fine(()=>{const chips=(x0,x1,y,h)=>{for(let x=x0+.8*k.rand();x<x1-.3;){const w=.1+.8*k.rand()**2,t=.014+.05*k.rand()**2;k.face([[x,y-.009,h],[min(x1,x+w),y-.009,h],[min(x1,x+w*.9),y-.009,h+t],[x+w*.2,y-.009,h+t*1.3]]);x+=w+.05+1.2*k.rand()*k.rand()}};for(let g=2;g<8;g++)chips(X0,XT-.02,EDGE-.03,L[g]-.03);for(let g=1;g<8;g++)chips(XN+.05,g<6?XE-.05:CUT-.02,NF,L[g]-.03)},.5)),'show')
 return k.build(engine)
}

// ================================================================
export async function build(ctx){
 const {site,plant,person,car}=ctx,W=site.WHEN,span=site.span,bones=frame(ctx),form=(await breathe(),props(ctx)),brow=(await breathe(),props(ctx,true)),ajar=[],shell=(await breathe(),skin(ctx,ajar)),fit=(await breathe(),open(ctx,ajar)),shut=(await breathe(),glazed(ctx)),low=(await breathe(),north(ctx,false)),upper=(await breathe(),north(ctx,true)),stack=(await breathe(),chimney(ctx)),steelwork=(await breathe(),crown(ctx)),
  huts=(await breathe(),heads(ctx)),awning=(await breathe(),canvas(ctx)),loft=(await breathe(),attic(ctx)),lifts=(await breathe(),motor(ctx)),block=(await breathe(),plantblock(ctx)),plant0=(await breathe(),drums(ctx)),plant1=(await breathe(),cream(ctx)),plant2=(await breathe(),ribbed(ctx)),plant3=(await breathe(),services(ctx)),age=(await breathe(),rusty(ctx)),
  poles=[staging(ctx,'south wing staging 1967',71,[[[X0-.3,-23.6],[X0-.3,-36.2]],[[XN-.1,-11.65],[47.3,-11.65]]],35,38.6),staging(ctx,'south wing staging 1967, terrace',72,[[[X0+.35,-36.42],[XT-.3,-36.42]]],31.5,38.4,{stand:true,near:.76}),staging(ctx,'south wing staging 1988',73,[[[46.7,-18],[46.7,-27.9],[54.6,-27.9]]],38.2,42.2,{stand:true}),staging(ctx,'north wing staging 2012',74,[[[CUT+.3,NF],[XE-.1,NF]],[[XE-.1,-19],[CUT+.3,-19]]],24.75,36.1)]
 const all=[bones,form,brow,shell,fit,shut,low,upper,stack,steelwork,huts,awning,loft,lifts,block,plant0,plant1,plant2,plant3,age,...poles],[s0,s1]=W.south.in,ss=s1-s0,at=(a,b)=>[s0+ss*a,s0+ss*b],[n0,n1]=W.north.in
 const T={bones:at(0,.72),shell:at(.3,1),fit:at(.66,1.02),late:[3.019,3.03],shut:W.southGlazed.in,off:[W.southGlazed.in[0],W.southGlazed.in[0]+.1],north:W.north.in,duct:[7.062,7.08],cut:[7.3,7.44],crown:[7.45,7.58],
  huts:[at(.8,1)[0],at(.8,1)[1],3.09,3.115],awning:[3.019,3.028,3.037,3.044],loft:[3.12,3.17],lifts:[3.135,3.17,3.42,3.47],block:[3.48,3.58],stack:[3.21,3.225,7.05,7.06],plant0:[3.2,3.24,3.56,3.6],plant1:[3.61,3.65,5.4,5.44],plant2:[5.45,5.52,7.26,7.3],plant3:[7.46,7.6],age:[3.52,3.6,4.44,4.54,7.27,7.36],
  poles:[[3.112,3.122,3.17,3.18],[3.112,3.12,3.17,3.18],[3.474,3.484,3.58,3.592],[7.284,7.3,7.315,7.446]]}
 const f=g=>L[g]+FL+.008,to=W.southGlazed.in[0]-.01,fro=s1
 // ---- people on the balconies, at the door and on the roof terrace
 for(const [kind,x,y,g,face] of [['nurse1950',33.1,-37.75,4,-90],['nurse1950',34.1,-37.7,4,-70],['patient',27.3,-37.6,3,-90],['nurse1950',37.9,-37.6,5,-100],['patient',41.1,-37.55,6,-90],['patient',41.4,-37.7,2,-80],['visitor1950',29.9,-37.75,7,-85],['patient',31.4,-37.7,7,-95],['nurse1950',36.9,-37.6,7,-90]])person(kind,x,y,f(g),{face,from:fro,to:g===5?T.late[0]:g===7?3.1:to}) // the staging of 1967 comes to the roof terrace at 3.112
 for(const [kind,x,y,face,a,b] of [['nurse1950',49.3,-38.4,-95,fro,3.6],['doctor1950',50.6,-39.1,200,fro,3.3],['visitor1950',48.4,-45.3,60,fro,3.6],['porter',52.6,-37.7,-90,fro,3.4],['worker1950',30,-41.2,40,s0,s1-.02],['worker1950',38.4,-41.2,160,s0,s1-.02],['worker1950',60,-42,120,n0,n1],['worker1950',69,-41.6,60,n0,n1]])person(kind,x,y,7.12,{face,from:a,to:b})
 for(const [x,y,g,j] of [[28,-37,3,1],[36,-36.9,4,2],[44,-37.1,5,3],[34,-36.5,6,4]])person('worker1950',x,y,f(g),{face:-90,from:s0+ss*(.1*g),to:s0+ss*(.1*g+.16)})
 for(const [x,z,face] of [[28.6,32.93,90],[35.2,36.37,70],[41.9,34.65,90],[44.1,36.37,110]])person('worker1950',x,-37.46,z,{face,from:3.125,to:3.166})
 for(const [x,z,face,to] of [[64.2,30.52,90,7.358],[69.5,32.28,60,7.35],[73.4,34.04,100,7.34]])person('worker2000',x,NF-.98,z,{face,from:7.302,to})
 car('sedan1950',53.2,-45.7,7.1,{face:180,from:fro,to:3.12})
 // ---- planting: broad shrubs in three staggered rows fill the trough over the porch, a mass that stands a metre above its edge (photograph of 1956), ferns at the foot of the wall, pots on the balconies
 for(const [y,h,n,x,d] of [[-43,.98,7,46.95,.98],[-42.2,1.2,6,47.45,.98],[-41.4,1.34,7,47,.97]])for(let i=0;i<n;i++){const a=i*2.7+y,q=(i*3+n+(y>-42))%5;plant('shrub',x+i*d+.1*sin(a),y+.1*cos(a),12.6,{v:[0,3,1,0,5][q],s:(h+.12*sin(a*1.7))/[1.2,1.3,1.05,1.2,1.35][q],rot:i*97+y*31,from:fro,to:3.32})}
 for(let i=0;i<5;i++)plant('fern',47.4+1.5*i,-43.55,12.72,{v:1,s:1.15,rot:i*201+134,from:fro,to:3.32})
 // later only weeds in the gravel, most of them along the edges where the wet stays
 for(let i=0;i<17;i++){const e=i%4,x=e===3?46.5:46.6+((i*.618)%1)*6.8,y=e===3?-43+((i*.37)%1)*2.4:e===2?-40.5:-43.42+.12*sin(i*2.2),f=i%6===2;plant(f?'fern':'grass',x,y,12.69,{v:f?1:i%3?0:2,s:f?.5+.02*i:1+.35*sin(i*2.7),rot:i*77,from:3.34+.01*i,to:9})}
 for(const [a,b] of [[25.7,32],[36.5,39.2],[40.4,46]])for(let x=a,i=0;x<b;x+=.62,i++){const palm=i%3===1;plant(palm?'fanpalm':'fern',x,-36.1+.05*sin(i*2.1),palm?7.4:7.6,{v:1,s:palm?.4:1.15+.2*sin(i*1.7),rot:i*83,from:fro,to:3.68})} // lush ferns and palms up to the sills, as in 1956
 for(const [x,g] of [[25.7,3],[31,4],[38.3,2],[45.6,3],[42.4,5],[26,7],[32.7,7],[39.9,7],[45.7,7]])plant('potted',x,-37.75,f(g),{s:.7,rot:x*40,from:fro,to:g===5?T.late[0]:g===7?3.1:to})
 // ---- lamps
 const lights=shell.lights.map(l=>({...l,from:fro,to:l.at[0]<40?3.7:9}))
 for(const [n,g] of [[0,2],[2,2],[4,3],[2,4],[0,5],[4,6]])lights.push({at:[ROOMS[n]+1.28,-36.4,L[g+1]-.05],colour:[1,.76,.48],power:.3,radius:4,from:fro,to})
 lights.push({at:[36,-36.4,33.6],colour:[1,.78,.5],power:.28,radius:4,from:fro,to})
 // the lamps are out by day and while the town is dark
 const bulbs={value:{x:0,y:0,z:0}};for(const b of [shell,fit,huts,block,low,upper,plant3])b.group.traverse(o=>{if(o.material?.uniforms)o.material.uniforms.uEmit=bulbs})
 return {name:'southwing',tris:all.reduce((n,b)=>n+b.tris,0),lights,
  anchors:{roof:[35.6,-37.1,36.3],portecochere:[50,-42.2,8.8],entrance:[50,-36.7,7.14],balcony:[34.2,-37.65,f(4)+1.55],balconyLook:[20,-140,10],roofTerrace:[35.5,-37.3,f(7)+1.5],stairTower:[50.4,TF,24],nameBoard:[45.9,-38.5,11.3],northWing:[65,NF,24]},
  update(s){
   bulbs.value.x=bulbs.value.y=bulbs.value.z=2.1*(s.state?.emit??1)*(s.state?.lamps??0)
   const p=s.p,q=span(p,T.bones),off=span(p,T.off),nq=span(p,T.north),B={spread:.1,lift:3}
   bones.set(q,{spread:.05,lift:2});shell.set(span(p,T.shell),{spread:.07,lift:3})
   fit.set(p<T.off[0]?.868*span(p,T.fit)+.132*span(p,T.late):1-off,B)
   shut.set(span(p,T.shut),{spread:.1,lift:4})
   low.set(nq,{spread:.06,lift:3});upper.set((min(nq,.94)+.06*span(p,T.duct))*(1-span(p,T.cut)),{spread:.06,lift:3});steelwork.set(span(p,T.crown),{spread:.1,lift:4})
   // what came and went on the roofs: [begun, up, taking down, gone]
   for(const [b,n] of [[huts,'huts'],[awning,'awning'],[loft,'loft'],[lifts,'lifts'],[stack,'stack'],[plant0,'plant0'],[plant1,'plant1'],[plant2,'plant2'],[plant3,'plant3']]){const t=T[n];b.set(span(p,t)*(t[2]?1-span(p,[t[2],t[3]]):1),{spread:.12,lift:4})}
   block.set(.84*span(p,T.block)+.16*span(p,T.plant2),{spread:.12,lift:4})
   age.set(span(p,T.age)-.5*span(p,T.age.slice(2))-.5*span(p,T.age.slice(4)),{spread:.12,lift:4})
   poles.forEach((b,i)=>{const t=T.poles[i];b.set(span(p,[t[0],t[1]])*(1-span(p,[t[2],t[3]])),{spread:.12,lift:2})})
   // formwork stands under the slab being cast, first in the South Wing, eleven years later in the North Wing
   const S=q>0&&q<.93,N=nq>0&&nq<.53,v=S?(q*1.05-.045)/.1:N?(nq*1.06-.056)/.062:-1,i=floor(v),u=v-i
   brow.set(0);if((S||N)&&i>=0&&i<8){
    const put=(k,h,z,top,dz)=>{k.group.position.set(S?X0+.1:XN+.1,z,dz);k.group.scale.y=(top-z)/h;k.set(sat(u*4)*sat((1-u)*6)*.999+.001,{spread:.3,lift:1})}
    if(N)put(form,3.26,i?L[i]+TH:7.12,L[i+1],1.4);else{put(form,3.26,i>1?L[i]+FL:7.12,i<7?L[i+1]+CE:L[8],0);if(i&&i<7)put(brow,3.24,i>1?L[i]+TH:7.12,L[i+1],0)}
   }else form.set(0)
  }}
}
