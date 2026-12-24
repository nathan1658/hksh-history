// Doors, windows and furniture of the hospital, 1922-2022: what stands in its openings, on its verandahs and in its open rooms.
//
// Doors and windows: (x,z) is the lower left corner of an opening w wide and h high in the wall face y=0. x runs right, z up, y into the building.
// Furniture: (x,y,z) is the middle of its foot on the floor; its front looks towards -y and deg turns it, counter-clockwise from above. A bed has its head at the back.
// open: degrees, for every leaf or as a list from left to right. Doors turn into the building, windows out of it; a negative angle turns them the other way.
// period: the year it was made in. simple: a lighter build for upper floors. birth, style: when and how it arrives, as in the kit.
// type, tint, seed, u0, v0 belong to the glass and mean the same as in kit.glass. Glass is opaque with a room drawn in it: an open leaf has none, and that room stands behind it.
// sill, sillOut, sillMat: thickness of a window sill (0 none), how far it stands out, and ['granite','#8d877b'] or so instead of the wall's own material.
// Every fitting is one piece and takes one number from the kit's random stream, whatever its options and the detail: its neighbours never change.
import {PI,sin,cos,min,max,abs,hypot,floor,rng} from '../engine/util.js'
import {WOOD,grain} from '../engine/kit.js'
const RAD=PI/180,{round}=Math
const WHITE='#d9d5c9',LINEN='#dfdacd',IRON='#33322f',BRASS='#8f7440',NICKEL='#9c9b95',TEAK='#5f4c3b',CANE='#a08b69'
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=hypot(...a);return l>1e-9?a.map(v=>v/l):[0,0,1]}
const mixed=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),even=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n),list=(v,n)=>Array.from({length:n},(_,i)=>Array.isArray(v)?v[i]||0:v||0)
const still=(u,d,v)=>[u,d,v]
// Joinery: every face of wood is a member of its own, however wide, and its grain runs along its longer side.
function grained(k,fn){
 if(Object.hasOwn(k,'face'))return fn()
 k.face=function(p,o={}){return Object.getPrototypeOf(this).face.call(this,p,o.uv||o.batch||!WOOD.has(this.mt)?o:{...o,uv:grain(p,this.m[4],this.m[5])})}
 try{fn()}finally{delete k.face}
}
let within=null // the stream of the fitting that is being drawn: what stands in it takes its number from there
const fit=(k,o,pivot,fn)=>{const old=within,r=rng(1+floor((old||k.rand)()*4294967295));within=r;try{return k.piece({birth:o.birth,style:o.style,pivot:k.cur&&o.birth===undefined?undefined:pivot},()=>grained(k,()=>fn(r)))}finally{within=old}}
const stand=(k,x,y,z,deg,sway,o,fn)=>fit(k,o,[x,y,z],r=>{const a=deg+(r()-.5)*sway;k.frame(x,y,z,a,()=>fn(r))})

// ---- where the points of a leaf land: u across, d from its outer face inwards, v up
// About an upright hinge at x: side 1 hinged on the left (u runs from 0 up), -1 on the right (u runs from 0 down). a>0 turns into the building.
const hang=(x,y,z,side,a,t)=>{const c=cos(a*RAD),s=sin(a*RAD)*side,q=a>0?t:0;return (u,d,v)=>[x+u*c-(d-q)*s,y+q+u*s+(d-q)*c,z+v]}
// About a level hinge: a>0 swings the far edge out when the light hangs (v<0) and in when it stands (v>0).
const tilt=(x,y,z,a)=>{const c=cos(a*RAD),s=sin(a*RAD);return (u,d,v)=>[x+u,y+d*c+v*s,z-d*s+v*c]}
// Along a line from a to b: u to its right, d along it, v up.
const along=(a,b,up=[0,0,1])=>{const f=unit(sub(b,a)),s=unit(cross(f,up)),w=cross(s,f);return (u,d,v)=>[0,1,2].map(q=>a[q]+s[q]*u+f[q]*d+w[q]*v)}

// ---- shapes the kit does not have; all of them are drawn inside a piece
function bx(k,P,a,b,c,d,e,f,skip=''){
 const h=q=>!skip.includes(q)
 if(h('f'))k.face([P(a,b,c),P(d,b,c),P(d,b,f),P(a,b,f)]);if(h('k'))k.face([P(d,e,c),P(a,e,c),P(a,e,f),P(d,e,f)])
 if(h('l'))k.face([P(a,e,c),P(a,b,c),P(a,b,f),P(a,e,f)]);if(h('r'))k.face([P(d,b,c),P(d,e,c),P(d,e,f),P(d,b,f)])
 if(h('t'))k.face([P(a,b,f),P(d,b,f),P(d,e,f),P(a,e,f)]);if(h('b'))k.face([P(a,e,c),P(d,e,c),P(d,b,c),P(a,b,c)])
}
// Sawn bar from a to b, w wide and h high.
const beam=(k,a,b,w,h,skip='',up)=>bx(k,along(a,b,up),-w/2,0,-h/2,w/2,hypot(...sub(b,a)),h/2,skip)
// Bar bent through points: round, or square with n=4. r may differ from point to point; ends: 1 closes the start, 2 the end.
function rod(k,pts,r,n=6,{ends=3,closed=false}={}){
 const m=pts.length,R=i=>Array.isArray(r)?r[i]:r,F=pts.map((_,i)=>unit(sub(pts[closed?(i+1)%m:min(m-1,i+1)],pts[closed?(i+m-1)%m:max(0,i-1)])));let u=abs(F[0][2])<.9?[0,0,1]:[1,0,0]
 const A=F.map(f=>{const q=u[0]*f[0]+u[1]*f[1]+u[2]*f[2];u=unit(u.map((v,i)=>v-f[i]*q));return [u,cross(f,u)]}),dir=(i,j)=>{const a=(j+(n===4?.5:0))/n*2*PI;return A[i][0].map((v,q)=>v*cos(a)+A[i][1][q]*sin(a))},at=(i,j)=>dir(i,j).map((v,q)=>pts[i][q]+v*R(i))
 const U=(q,i)=>.383+min(.108/n,R(i))*q;let l=0;for(let i=0;i<(closed?m:m-1);i++){const j=(i+1)%m,L=hypot(...sub(pts[j],pts[i]));for(let q=0;q<n;q++)k.face([at(i,q),at(i,q+1),at(j,q+1),at(j,q)],{uv:[[U(q,i),l],[U(q+1,i),l],[U(q+1,j),l+L],[U(q,j),l+L]],normals:n===4?undefined:[dir(i,q),dir(i,q+1),dir(j,q+1),dir(j,q)]});l+=L}
 if(!closed)for(const [on,i] of [[1,0],[2,m-1]])if(ends&on&&R(i)>.004){const c=Array.from({length:n},(_,q)=>at(i,q));k.face(i?c:c.reverse())}
}
// Turned shape about any axis: [radius, height] from the foot upwards, inside of a vessel last. Soft bends are shaded round.
function turned(k,o,ax,prof,n=8){
 const a=unit(ax),u=abs(a[2])>.9?unit(cross([0,1,0],a)):unit(cross([0,0,1],a)),w=cross(a,u),S=prof.slice(1).map(([r,h],i)=>{const [r0,h0]=prof[i],l=hypot(h-h0,r0-r)||1;return [(h-h0)/l,(r0-r)/l]}),soft=(i,j)=>{const p=S[i],q=S[j];if(!q||p[0]*q[0]+p[1]*q[1]<.45)return p;const l=hypot(p[0]+q[0],p[1]+q[1]);return [(p[0]+q[0])/l,(p[1]+q[1])/l]}
 const D=Array.from({length:n+1},(_,i)=>{const t=i/n*2*PI;return u.map((v,q)=>v*cos(t)+w[q]*sin(t))}),at=(i,[r,h])=>D[i].map((v,q)=>o[q]+v*r+a[q]*h),nm=(i,[p,q])=>D[i].map((v,c)=>v*p+a[c]*q)
 for(let j=0;j<S.length;j++){const p=prof[j],q=prof[j+1],s=soft(j,j-1),e=soft(j,j+1);if(hypot(p[0]-q[0],p[1]-q[1])<1e-5)continue
  for(let i=0;i<n;i++){const f=[at(i,p),at(i+1,p),at(i+1,q),at(i,q)],N=[nm(i,s),nm(i+1,s),nm(i+1,e),nm(i,e)],c=p[0]<1e-4?[0,2,3]:q[0]<1e-4?[0,1,2]:[0,1,2,3];k.face(c.map(g=>f[g]),{normals:c.map(g=>N[g])})}}
}
const UP=[0,0,1]
// Board cut to an outline [u,v] (counter-clockwise from the front) between the depths d0 and d1.
function plate(k,P,ring,d0,d1,{back=true,edge=true}={}){
 k.face(ring.map(([u,v])=>P(u,d0,v)));if(back){const q=ring.map(([u,v])=>P(u,d1,v));k.face([q[0],...q.slice(1).reverse()])}
 if(edge)ring.forEach((a,i)=>{const b=ring[(i+1)%ring.length];k.face([P(a[0],d0,a[1]),P(a[0],d1,a[1]),P(b[0],d1,b[1]),P(b[0],d0,b[1])])})
}
const rounded=(a,c,b,d,r)=>[[a+r,c],[b-r,c],[b-r*.29,c+r*.29],[b,c+r],[b,d-r],[b-r*.29,d-r*.29],[b-r,d],[a+r,d],[a+r*.29,d-r*.29],[a,d-r],[a,c+r],[a+r*.29,c+r*.29]]
// Cloth, shells and leaves: a smooth surface through rows of points, left to right and then upwards as seen from its outside.
// both: draws the inside too, that far behind. ring: the last point of a row is its first again. weave: wickerwork; its strands are the joints between wall tiles of 100 x 50 mm
// made this many times smaller, [across, up] or one number for both.
function skin(k,G,{both=0,ring=false,weave=0}={}){
 const [wa,wb]=Array.isArray(weave)?weave:[weave,weave],m=G.length,n=G[0].length,far=(a,b)=>hypot(...sub(a,b)),mj=m>>1,ni=n>>1,X=[0],Y=[0];if(wa){for(let i=1;i<n;i++)X.push(X[i-1]+far(G[mj][i],G[mj][i-1])*wa);for(let j=1;j<m;j++)Y.push(Y[j-1]+far(G[j][ni],G[j-1][ni])*wb)}
 const uv=q=>wa?q.map(([a,b])=>[X[b],Y[a]]):undefined,N=G.map((R,j)=>R.map((_,i)=>unit(cross(sub(R[ring&&i===n-1?1:min(n-1,i+1)],R[ring&&!i?n-2:max(0,i-1)]),sub(G[min(m-1,j+1)][i],G[max(0,j-1)][i])))))
 const lay=()=>{for(let j=0;j<m-1;j++)for(let i=0;i<n-1;i++){const q=[[j,i],[j,i+1],[j+1,i+1],[j+1,i]];k.face(q.map(([a,b])=>G[a][b]),{uv:uv(q),normals:q.map(([a,b])=>N[a][b])})
  if(both){const w=[q[0],q[3],q[2],q[1]];k.face(w.map(([a,b])=>G[a][b].map((v,c)=>v-N[a][b][c]*both)),{uv:uv(w),normals:w.map(([a,b])=>N[a][b].map(v=>-v))})}}}
 wa?k.use('walltile',undefined,lay):lay()
}
// Box with rounded edges for bedding, seats and cabinets; the shading does most of the rounding. foot: its lower edge is round too, base: it has a plain underside.
function soft(k,P,x0,y0,z0,x1,y1,z1,r=.02,{foot=false,top=true,base=foot}={}){
 r=min(r,(x1-x0)*.45,(y1-y0)*.45,(z1-z0)*(foot?.45:.9))
 const SN=[[0,-1,0],[0,-1,0],[1,0,0],[1,0,0],[0,1,0],[0,1,0],[-1,0,0],[-1,0,0]],lay=[...(foot?[[r,z0,-1]]:[]),[0,foot?z0+r:z0,0],[0,z1-r,0],[r,z1,1]],pt=([e,z])=>{const a=x0+e,b=x1-e,c=y0+e,d=y1-e,q=min(r,(b-a)*.4,(d-c)*.4);return [[a+q,c],[b-q,c],[b,c+q],[b,d-q],[b-q,d],[a+q,d],[a,d-q],[a,c+q]].map(([x,y])=>[x,y,z])}
 const L=lay.map(l=>{const p=pt(l);return p.map((q,i)=>{const n=l[2]?[0,0,l[2]]:SN[i],a=P(...q);return [a,unit(sub(P(q[0]+n[0]*.01,q[1]+n[1]*.01,q[2]+n[2]*.01),a))]})})
 for(let j=0;j<L.length-1;j++)for(let i=0;i<8;i++){const q=[L[j][i],L[j][(i+1)%8],L[j+1][(i+1)%8],L[j+1][i]];k.face(q.map(p=>p[0]),{normals:q.map(p=>p[1])})}
 if(top)k.face(L[L.length-1].map(p=>p[0]));if(base)k.face(L[0].map(p=>p[0]).reverse())
}

// ---- joinery: frames, leaves and panes are bands between one rectangle and the next, mitred. A rectangle is [left, foot, right, head, depth].
const inset=(R,e,d=R[4],foot=e)=>[R[0]+e,R[1]+foot,R[2]-e,R[3]-e,d],deep=(R,d)=>[R[0],R[1],R[2],R[3],d],corners=(P,R)=>[P(R[0],R[4],R[1]),P(R[2],R[4],R[1]),P(R[2],R[4],R[3]),P(R[0],R[4],R[3])]
// sides: 1 foot, 2 right, 4 head, 8 left. back turns the faces round: for the inside of a leaf and for outer edges.
function band(k,P,A,B,back=false,sides=15){const a=corners(P,A),b=corners(P,B);for(let i=0;i<4;i++)if(sides>>i&1){const j=(i+1)%4,q=[a[i],a[j],b[j],b[i]];k.face(back?q.reverse():q)}}
const plane=(k,P,R,back=false)=>{const q=corners(P,R);k.face(back?q.reverse():q)}
// Frame set in an opening: face, a small bevel and the inner edge back to depth D. sides 14 leaves out the foot, for doors.
function lining(k,R,f,D,{bevel=.01,sides=15}={}){const y=R[4],ft=sides&1?1:0,a=inset(R,f-bevel,y,(f-bevel)*ft),b=inset(R,f,y+bevel,f*ft);band(k,still,R,a,false,sides);band(k,still,a,b,false,sides);band(k,still,b,deep(b,y+D),false,sides);return b}
// Glass in a leaf. Rooms behind it line up with the floors through u0 and v0.
const paneIn=(k,P,R,{type='old',tint='#dbe6e2',seed=0,u0=0,v0=0}={})=>k.frame(u0,0,v0,0,()=>k.pane(corners(P,R).map(p=>[p[0]-u0,p[1],p[2]-v0]),{type,tint,seed}))
// Glazing bars over R, whose depth is the plane of the glass: a narrow face with putty sloping away on both sides; whole bars in an open leaf.
function bars(k,P,R,cols,rows,b,face,see,t){
 const [a,c,d,e,g]=R,s=b*.32,h=b/2
 for(let i=1;i<cols;i++){const u=a+(d-a)*i/cols,y=face;k.face([P(u-s,y,c),P(u+s,y,c),P(u+s,y,e),P(u-s,y,e)]);const y1=see?t-face:g,w=see?s:h;k.face([P(u-w,y1,c),P(u-s,y,c),P(u-s,y,e),P(u-w,y1,e)]);k.face([P(u+s,y,c),P(u+w,y1,c),P(u+w,y1,e),P(u+s,y,e)]);if(see)k.face([P(u+s,y1,c),P(u-s,y1,c),P(u-s,y1,e),P(u+s,y1,e)])}
 for(let j=1;j<rows;j++){const v=c+(e-c)*j/rows,y=face+.002;k.face([P(a,y,v-s),P(d,y,v-s),P(d,y,v+s),P(a,y,v+s)]);const y1=see?t-y:g,w=see?s:h;k.face([P(a,y,v+s),P(d,y,v+s),P(d,y1,v+w),P(a,y1,v+w)]);k.face([P(a,y1,v-w),P(d,y1,v-w),P(d,y,v-s),P(a,y,v-s)]);if(see)k.face([P(d,y1,v-s),P(a,y1,v-s),P(a,y1,v+s),P(d,y1,v+s)])}
}
// Glazed leaf with a frame of its own. An open one (see) is drawn from both sides and left without glass: glass is opaque here, and what stands behind an open leaf has to show.
function light(k,P,R,{s=.05,foot=s,t=.04,g=t*.45,cols=1,rows=1,bar=.024,see=false,edge=see,simple=false,gasket}={}){
 const O=deep(R,0),I=inset(O,s,0,foot),G=inset(I,.012,g);band(k,P,O,I);if(!simple||see)gasket&&!see?k.use('rubber',gasket,()=>band(k,P,I,G)):band(k,P,I,see?deep(I,t):G)
 if(edge)band(k,P,O,deep(O,t),true);if(see)band(k,P,deep(O,t),deep(I,t),true)
 k.fine(()=>bars(k,P,see?deep(I,g):simple?deep(I,g):G,cols,rows,bar,.004,see,t))
}
// Louvre blades across a field: the upper face of every blade slopes outwards, its front edge catches the light.
function blades(k,P,R,t,pitch,see,edge=true){
 const [a,c,b,d]=R,n=max(1,round((d-c)/(k.detail<.5?pitch*1.8:pitch))),p=(d-c)/n,e=min(.009,p*.16),y0=.006,y1=t-.006
 for(let i=0;i<n;i++){const v=c+i*p+e;k.face([P(a,y0,v),P(b,y0,v),P(b,y1,v+p*.92-e),P(a,y1,v+p*.92-e)]);if(edge)k.face([P(a,y0,v-e),P(b,y0,v-e),P(b,y0,v),P(a,y0,v)])
  if(see){k.face([P(a,y1,v+p*.92-e*2),P(b,y1,v+p*.92-e*2),P(b,y0,v-e),P(a,y0,v-e)]);if(edge)k.face([P(b,y1,v+p*.92-e*2),P(a,y1,v+p*.92-e*2),P(a,y1,v+p*.92-e),P(b,y1,v+p*.92-e)])}}
}
// One field of a door between its stiles and rails. p raised panel, f flat board, g glass, l louvres, o left open.
function field(k,P,kind,R,{t,both,across=1,up=1,bar=.022,pitch=.062,glass,dark}){
 if(kind==='p'||kind==='f'){const e=kind==='p'?min(.036,(R[2]-R[0])*.18):0;for(const back of both?[false,true]:[false]){const y=v=>back?t-v:v;band(k,P,deep(R,y(0)),deep(R,y(.013)),back);if(e){const I=inset(R,e,y(.004));band(k,P,deep(R,y(.013)),I,back);plane(k,P,I,back)}else plane(k,P,deep(R,y(.013)),back)}}
 else if(kind==='g'){const G=inset(R,.012,t*.45);band(k,P,R,both?deep(R,t):G);k.fine(()=>bars(k,P,both?deep(R,t*.45):G,across,up,bar,.004,both,t));if(!both)paneIn(k,P,deep(R,t*.45),glass)}
 else if(kind==='l'){band(k,P,R,deep(R,t));if(!both)k.use('flat',dark||'#2e2a22',()=>plane(k,P,deep(R,t-.002)));blades(k,P,R,t,pitch,both)}
 else band(k,P,R,deep(R,t))
}
// Framed door leaf. rows from the bottom up: [share of the height, kind, fields across, panes across, panes up].
function leaf(k,P,R,rows,{t=.045,s=.1,foot=.2,top=.11,rail=.13,mid=.09,both=false,...o}={}){
 const [a,c,b,d]=R,n=rows.length,H=d-c-foot-top-rail*(n-1),sum=rows.reduce((q,w)=>q+w[0],0);let v=c+foot
 rows.forEach(([f,kind,m=1,across=1,up=1],i)=>{const h=H*f/sum,w=(b-a-2*s-mid*(m-1))/m,lo=i?v-rail/2:c,hi=i<n-1?v+h+rail/2:d
  for(let j=0;j<m;j++){const p=a+s+j*(w+mid),F=[p,v,p+w,v+h,0],C=[j?p-mid/2:a,lo,j<m-1?p+w+mid/2:b,hi,0];band(k,P,C,F);if(both)band(k,P,deep(C,t),deep(F,t),true);field(k,P,kind,F,{t,both,across,up,...o})}v+=h+rail})
 band(k,P,deep(R,0),deep(R,t),true,both?15:14)
}
// ---- ironmongery, on the outer face (out) or the inner one of a leaf t thick
function knob(k,P,u,v,t,out,colour=BRASS){const o=P(u,out?0:t,v),q=P(u,out?-1:t+1,v);k.use('satin',colour,()=>turned(k,o,sub(q,o),[[.023,0],[.009,.01],[.009,.028],[.026,.045],[.018,.06],[0,.064]],k.detail<.7?5:7))}
function lever(k,P,u,v,t,out,to,colour=NICKEL,mat='satin'){k.use(mat,colour,()=>{const f=out?-1:1,y=out?0:t;bx(k,P,u-.02,out?-.007:t,v-.09,u+.02,out?0:t+.007,v+.07,out?'k':'f');rod(k,[P(u,y,v),P(u,y+f*.05,v),P(u+to*.03,y+f*.056,v),P(u+to*.12,y+f*.05,v)],.0085,5)})}
const hinge=(k,P,u,v,out,t,h=.09,r=.009)=>rod(k,[P(u,out?-r*.4:t+r*.4,v),P(u,out?-r*.4:t+r*.4,v+h)],r,5)
// Long bolt on the free edge of a leaf, as on the casements of 1932: a black rod in three keeps, with a knob at its lower end.
function bolt(k,P,u,v0,v1,t,colour='#2b2a28'){k.use('iron',colour,()=>{bx(k,P,u-.005,t+.006,v0,u+.005,t+.017,v1,'f');for(const v of [v0+.03,(v0+v1)/2,v1-.04])bx(k,P,u-.014,t,v-.018,u+.014,t+.022,v+.018,'f');bx(k,P,u-.01,t+.017,v0+.05,u+.01,t+.034,v0+.07,'f')})}
// One room stands behind all panes of an opening. Its floor is at v0.
const glazing=(k,r,x,w,v0,{type,tint='#dbe6e2',seed,u0})=>{const s=r();return {type,tint,seed:seed??s,u0:u0??k.behind(x,w,v0,type).u0,v0}}
// What lies behind an open door: true a plain dark recess, 'room' a room drawn by the glass shader.
function beyond(k,x,z,w,h,y,back,g){
 if(back==='room')k.glass(x,z,x+w,z+h,{...g,y,tint:'#e6e6e0'})
 else if(back)k.use('flat','#37332b',()=>{const d=y+.7,R=[x-.02,z,x+w+.02,z+h+.02,y];band(k,still,R,deep(R,d),false,14);k.use('flat','#28251f',()=>plane(k,still,deep(R,d)));k.use('flat','#5b564b',()=>k.face([[x-.02,y,z+.002],[x+w+.02,y,z+.002],[x+w+.02,d,z+.002],[x-.02,d,z+.002]]))})
}
// Leaves of a door hung in the frame's inner rectangle I. draw(P, rect, i, both, side) makes one of them; shares gives unequal widths.
function hung(I,leaves,open,t,hinge,draw,gap=.004){
 const S=Array.isArray(leaves)?leaves:Array(leaves).fill(1),sum=S.reduce((a,b)=>a+b,0),A=list(open,S.length);let u=I[0]
 S.forEach((s,i)=>{const w=(I[2]-I[0])*s/sum,side=S.length===1?hinge:i%2?-1:1,W=w-gap,H=I[3]-I[1]-gap,P=hang(side>0?u+gap/2:u+w-gap/2,I[4],I[1],side,A[i],t);draw(P,side>0?[0,0,W,H,0]:[-W,0,0,H,0],i,abs(A[i])>1,side,W,H);u+=w})
}

// ================================================================ doors
const PANELS={1:[[1,'p',1]],2:[[.42,'p',1],[.58,'p',1]],3:[[.4,'p',2],[.6,'p',1]],4:[[.42,'p',2],[.58,'p',2]],5:[[.36,'p',2],[.2,'p',1],[.44,'p',2]],6:[[.37,'p',2],[.45,'p',2],[.18,'p',2]]}
// The common part of all framed doors: frame, threshold, light over the door, leaves with hinges, handles and bolts.
function door(k,r,x,z,w,h,rows,{y=.1,leaves=1,open=0,hinge:hg=1,fan=0,fanCols,fanOpen=0,colour,frameColour=colour,mat='paint',frame=.07,depth=.12,t=.045,threshold=true,sillColour='#8d877b',back=false,handle='knob',metal,see=false,type='old',tint,seed,u0,v0=z,...o}){
 const g=glazing(k,r,x,w,v0,{type,tint,seed,u0}),S=[x,z,x+w,z+h,y];let I
 k.use(mat,frameColour,()=>{I=lining(k,S,frame,depth,{sides:14});if(fan){const zt=I[3]-fan-.05,F=[I[0],zt+.05,I[2],I[3],I[4]];bx(k,still,I[0],y+.002,zt,I[2],y+depth,zt+.05,'klr');over(k,F,{cols:fanCols??max(2,round(w/.36)),open:fanOpen,glass:g});I=[I[0],I[1],I[2],zt,I[4]]}})
 if(threshold)k.use('granite',sillColour,()=>k.box(x+.002,y-.05,z,x+w-.002,y+depth+.03,z+.018,'blr'))
 const n=Array.isArray(leaves)?leaves.length:leaves,J=[I[0],I[1]+.02,I[2],I[3],I[4]]
 hung(J,leaves,open,t,hg,(P,R,i,both,side,W,H)=>{const free=side*(W-.05),B=both||see
  k.use(mat,colour,()=>{leaf(k,P,R,rows,{t,both:B,glass:g,...o});if(n>1&&!(i%2))bx(k,P,side*W-.018,-.01,.004,side*W+.022,0,H,B?'b':'kb')})
  k.fine(()=>{
   k.use('iron',metal||'#4a4740',()=>{for(const v of [.16,H*.5,H-.25])hinge(k,P,0,v,!(list(open,n)[i]>0),t)})
   if(handle==='knob'&&(n<2||i%2)){knob(k,P,free,1,t,true,metal);if(B)knob(k,P,free,1,t,false,metal)}
   if(handle==='lever'&&(n<2||i%2)){lever(k,P,free,1.02,t,true,-side,metal);if(B)lever(k,P,free,1.02,t,false,-side,metal)}
   if(handle==='pull')k.use('satin',metal||BRASS,()=>rod(k,[P(free,0,.92),P(free,-.045,.94),P(free,-.045,1.18),P(free,0,1.2)],.009,5))
   if(n>1&&i%2&&B)bolt(k,P,free,H-.75,H-.03,t,metal)
  },.5)})
 beyond(k,I[0],z,I[2]-I[0],I[3]-z,y+depth-.004,back,g)
}
// Light over a door or window in the rectangle F: frame, upright bars, glass; open tips it inwards about its foot.
function over(k,F,{cols=2,rows=1,open=0,glass,s=.035}={}){
 const P=tilt(F[0],F[4],F[1],open),R=[0,0,F[2]-F[0],F[3]-F[1],0];light(k,P,R,{s,cols,rows,see:open>1,bar:.022});if(open<=1)paneIn(k,P,deep(inset(R,s),.018),glass);else k.glass(F[0]-.12,F[1]-.03,F[2]+.12,F[3]+.05,{...glass,y:F[4]+max(.12,R[3]*sin(open*RAD)+.06)})
}
// Framed door with raised panels, 1920s-50s. panels 1-6 or rows of your own, glazed: small panes in the upper half, fan: height of a light above it (m),
// leaves 1 or 2, hinge 1 left, -1 right, handle 'knob' 'lever' 'pull', back: true dark recess, 'room' a room seen by the glass shader. About 250 triangles, 380 glazed and open, 520 for a pair.
export function panelDoor(k,x,z,w,h,{panels=4,glazed=false,rows,leaves=w>1.25?2:1,colour='#6d5b46',...o}={}){
 fit(k,o,[x+w/2,o.y??.1,z],r=>{const lw=w/leaves,two=lw>.68?2:1,q=(rows||PANELS[panels]||PANELS[4]).map(v=>[...v]);if(!rows){for(const v of q)v[2]=min(v[2],two);if(glazed)q[q.length-1]=[q[q.length-1][0]+.06,'g',1,two+1,3]}
  door(k,r,x,z,w,h,q,{leaves,colour,s:min(.1,lw*.15),...o})})
}
// Swinging half doors of the old wards, 1920s-50s, on spring hinges: h high, lift above the floor, louvred over a panel, with a curved head and brass push plates.
// The posts belong to the wall; open: both leaves swing the same way, as somebody has just walked through. About 520 triangles, both sides.
export function halfDoors(k,x,z,w,{h=1.25,lift=.38,y=.14,open=0,colour='#cbc3b0',t=.038,...o}={}){
 fit(k,o,[x+w/2,y,z],()=>{const I=[x+.012,z+lift,x+w-.012,z+lift+h,y],A=list(open,2)
  hung(I,2,A,t,1,(P,R,i,both,side,W,H)=>{const n=side>0?R[0]:R[2],e=side>0?R[2]:R[0],c=[0,.25,.5,.75].map(q=>[n+(e-n)*q,H+.1*(1-sin(q*PI/2))]),far=[e,H-.002] // hollow curve, highest at the hinge
   k.use('paint',colour,()=>{leaf(k,P,R,[[.42,'p'],[.58,'l']],{t,s:.07,foot:.09,top:.07,rail:.075,both:true,pitch:.055});plate(k,P,[[n,H-.002],...(side>0?[far,...[...c].reverse()]:[...c,far])],0,t)})
   k.fine(()=>{k.use('satin',BRASS,()=>{for(const q of [-.008,t])bx(k,P,side>0?W-.066:-W+.006,q,H*.5-.12,side>0?W-.006:-W+.066,q+.008,H*.5+.12,'');for(const v of [.1,H-.22])rod(k,[P(side*-.006,t/2,v),P(side*-.006,t/2,v+.12)],.014,6)})},.5)},.008)})
}
// Steel door of a plant room, store or fire escape, 1950s on: folded sheet in an angle frame, strong hinges, lever or hasp. louvre: true for the lower half, 'full', 'both';
// colours '#5d7466' lamp green, '#8a8f8d' grey. About 150 triangles, 450 for an open pair with louvres.
export function steelDoor(k,x,z,w,h,{y=.06,leaves=w>1.15?2:1,open=0,hinge:hg=1,louvre=false,colour='#5d7466',frameColour=colour,frame=.045,depth=.1,hasp=false,back=false,...o}={}){
 fit(k,o,[x+w/2,y,z],r=>{const g=glazing(k,r,x,w,z,{type:'ward'}),t=.04,n=leaves,rows=louvre==='full'?[[1,'l']]:louvre==='both'?[[.3,'l'],[.4,'f'],[.3,'l']]:louvre?[[.36,'l'],[.64,'f']]:[[.5,'f'],[.5,'f']];let I
  k.use('iron',frameColour,()=>{I=lining(k,[x,z,x+w,z+h,y],frame,depth,{sides:14,bevel:.006})})
  hung([I[0],z+.012,I[2],I[3],I[4]-.012],leaves,open,t,hg,(P,R,i,both,side,W,H)=>{k.use('iron',colour,()=>{leaf(k,P,R,rows,{t,both,s:.06,foot:.1,top:.08,rail:.07,pitch:.075,dark:'#23231f'});if(n>1&&!i)bx(k,P,W-.02,-.006,.01,W+.025,0,H,both?'b':'kb')
    k.fine(()=>{for(const v of [.18,H*.5,H-.3])hinge(k,P,0,v,!(list(open,n)[i]>0),t,.13,.014)})})
   k.fine(()=>{if(n<2||i%2)hasp?k.use('steel','#7b7a75',()=>{bx(k,P,min(side*(W-.02),side*(W-.17)),-.008,1.0,max(side*(W-.02),side*(W-.17)),0,1.045,'k');bx(k,P,side*(W-.05)-.022,-.034,.95,side*(W-.05)+.022,-.012,1.0,'');rod(k,[P(side*(W-.05)-.014,-.022,1),P(side*(W-.05)-.014,-.022,1.035),P(side*(W-.05)+.014,-.022,1.035),P(side*(W-.05)+.014,-.022,1)],.004,4,{ends:0})}):lever(k,P,side*(W-.055),1.02,t,true,-side,'#55564f','iron')},.5)})
  beyond(k,I[0],z,I[2]-I[0],I[3]-z,y+depth-.004,back,g)})
}

// ================================================================ windows
const SORT={timber:{mat:'paint',colour:'#d8d3c6',frame:.055,stile:.05,bar:.024,depth:.09,t:.04,proud:-.012},steel:{mat:'iron',colour:'#a9ada3',frame:.034,stile:.03,bar:.018,depth:.06,t:.028,proud:.006},
 alu:{mat:'satin',colour:'#b3b2ab',frame:.045,stile:.038,bar:.022,depth:.09,t:.028,proud:-.006,gasket:'#262725'}}
const HANDS={1:[1],2:[1,-1],3:[1,0,-1],4:[1,-1,1,-1],5:[1,-1,0,1,-1],6:[1,-1,1,-1,1,-1]}
// Sill in the kit's own material (or sillMat): its top falls outwards, its nose stands clear of the wall.
function ledge(k,x,z,w,y,t,out,mat,ear=.05){const fn=()=>{const a=x-ear,b=x+w+ear,q=[[y,z+.014],[-out,z-.006],[-out,z-t],[0,z-t-.008]];for(let i=0;i<3;i++)k.face([[a,...q[i+1]],[b,...q[i+1]],[b,...q[i]],[a,...q[i]]]);for(const [u,s] of [[a,0],[b,1]]){const e=[[u,0,z+.004],[u,-out,z-.006],[u,-out,z-t],[u,0,z-t-.008]];k.face(s?e:e.reverse())}};mat?k.use(...mat,fn):fn()}
// Some panes of an old window are not what they were: painted over, papered, or replaced with obscured glass.
function mended(k,P,R,cols,rows,r,odd){if(odd)for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){const q=r(),c=r(),[a,e,b,d,g]=R,w=(b-a)/cols,h=(d-e)/rows;if(q<odd)k.use(c<.4?'plastic':'flat',c<.4?'#7f8a86':c<.7?'#b7b09c':'#6f7a74',()=>plane(k,P,[a+w*i+.004,e+h*j+.004,a+w*(i+1)-.004,e+h*(j+1)-.004,g]))}}
// Stay between the sill and an open leaf: a flat bar with a peg.
const prop=(k,a,b,colour='#2b2a28')=>k.use('iron',colour,()=>{rod(k,[a,b],.007,4,{ends:0});bx(k,still,a[0]-.012,a[1]-.012,a[2]-.02,a[0]+.012,a[1]+.012,a[2]+.012)})
// Extract fan in a pane: square plate, ring, blades behind a guard. c is its middle.
function ventilator(k,x,y,z,q,colour='#b9b7ad'){
 k.use('panel',colour,()=>{band(k,still,[x-q,z-q,x+q,z+q,y-.012],[x-q*.8,z-q*.8,x+q*.8,z+q*.8,y-.012]);band(k,still,[x-q,z-q,x+q,z+q,y-.012],[x-q,z-q,x+q,z+q,y],true);turned(k,[x,y,z],[0,-1,0],[[q*.98,.012],[q*.94,.05],[q*.84,.05],[q*.84,0]],k.detail<.5?8:12)})
 k.use('flat','#1f1f1d',()=>plane(k,still,[x-q*.8,z-q*.8,x+q*.8,z+q*.8,y-.004]));k.fine(()=>{k.use('panel','#8d8c84',()=>{turned(k,[x,y-.012,z],[0,-1,0],[[q*.24,0],[q*.2,.02],[0,.024]],6);for(let i=0;i<5;i++){const a=(i*72+17)*RAD,P=(u,d,v)=>[x+cos(a)*u-sin(a)*v,y+d,z+sin(a)*u+cos(a)*v];k.face([P(q*.2,-.028,-q*.1),P(q*.78,-.03,-q*.2),P(q*.78,-.012,q*.2),P(q*.2,-.014,q*.12)])}})
  k.use('iron','#77766f',()=>{for(let i=0;i<4;i++){const a=i*45*RAD,c=cos(a)*q*.86,s=sin(a)*q*.86;rod(k,[[x-c,y-.05,z-s],[x+c,y-.05,z+s]],.004,4,{ends:0})}})},.5)
}
// Window air conditioner standing out of an opening [a,b] on z: grille, drip pipe, two brackets. 1955 on.
function chiller(k,a,b,z,y,colour='#bdb9ab',out=.34){
 const m=(a+b)/2,w=min(.62,b-a-.02),l=m-w/2,q=m+w/2,z1=z+.42;k.use('panel',colour,()=>{bx(k,still,l,y-out,z+.02,q,y+.02,z1,'fk');const F=[l,z+.02,q,z1,y-out],G=inset(F,.03);band(k,still,F,G);band(k,still,G,deep(G,y-out+.02));k.box(a,y-.004,z,b,y+.012,z+.47,'kb')
  k.fine(()=>{const n=9;for(let i=0;i<n;i++){const v=G[1]+(G[3]-G[1])*(i+.3)/n;k.face([[G[0],y-out+.004,v],[G[2],y-out+.004,v],[G[2],y-out+.018,v+.022],[G[0],y-out+.018,v+.022]])}for(const s of [0,1])for(let i=0;i<4;i++){const v=z+.12+i*.055,u=s?q+.008:l-.008;k.use('flat','#4d4c46',()=>k.face(s?[[u,y-out+.06,v],[u,y-.08,v],[u,y-.08,v+.02],[u,y-out+.06,v+.02]]:[[u,y-.08,v],[u,y-out+.06,v],[u,y-out+.06,v+.02],[u,y-.08,v+.02]]))}})})
 k.use('flat','#23241f',()=>plane(k,still,[l+.03,z+.05,q-.03,z1-.03,y-out+.019]));k.use('iron','#8a877d',()=>{for(const u of [l+.06,q-.06]){beam(k,[u,y-out+.02,z+.01],[u,y,z+.01],.03,.02);beam(k,[u,y-out+.05,z],[u,.0,z-.26],.025,.012)}k.fine(()=>rod(k,[[q-.12,y-out+.05,z+.02],[q-.12,y-out+.04,z-.05],[q-.12,-.02,z-.16]],.007,4),.5)})
}
// Casement window with real leaves, 1920s-60s. kind 'timber' (1932: white, black bolts and stays) or 'steel' (1950s: thin bars, the leaves lie on the frame) or 'alu'.
// leaves with cols x rows panes each; hands: hinge side of every leaf (1 left, -1 right, 0 fixed), post: a mullion between meeting leaves too; transom: share of the height where
// the upper lights begin, with topRows rows and top: their angles; sill: thickness of the sill, 0 none; odd: share of mended panes; fan, cooler: a fan or an air conditioner in the
// last leaf; simple: for upper floors. v0 is the floor of the room (default .9 under the sill). About 200 triangles closed, 460 with two leaves open, 90 simple.
export function casement(k,x,z,w,h,{y=.1,kind='timber',leaves=w>.75?2:1,cols=1,rows,open=0,hands,post=false,transom=0,topRows=1,topCols=cols,top=0,frame,stile,bar,depth,mat,colour,metal='#3a3934',type='old',tint,seed,u0,v0=z-.9,sill=.07,sillOut=.08,sillMat,stay=true,fan=false,cooler=false,odd=0,simple=false,...o}={}){
 fit(k,o,[x+w/2,y,z],r=>{
  const S=SORT[kind],D=depth??S.depth,f=frame??S.frame,st=stile??S.stile,b=bar??S.bar,t=S.t,A=list(open,leaves),B=list(top,leaves),H=(hands||HANDS[leaves]||list(0,leaves)).slice(),g=glazing(k,r,x,w,v0,{type,tint,seed,u0}),c=S.proud>0?-.007:simple?0:.0025,ajar=A.some(a=>abs(a)>2)||B.some(a=>abs(a)>2)
  if(sill)ledge(k,x,z,w,y,sill,sillOut,sillMat);if(cooler){A[leaves-1]=0;H[leaves-1]=0}
  k.use(mat||S.mat,colour||S.colour,()=>{
   const I=lining(k,[x,z,x+w,z+h,y],f,ajar?D:.05-S.proud),tb=f*.9,T=transom?z+h*transom:0,zt=T?T-tb/2:I[3],J=i=>post||H[i]!==1||H[i+1]!==-1,m=even(0,leaves-1,leaves-1).filter(i=>i<leaves-1&&J(i)).length,W=(I[2]-I[0]-m*tb)/leaves,yf=I[4]-.006
   if(ajar)k.glass(I[0]-.01,I[1]-.01,I[2]+.01,I[3]+.01,{...g,y:y+D-.004});if(T)bx(k,still,I[0],yf,zt,I[2],y+D,T+tb/2,'klr');let a=I[0];const rw=rows??max(1,round((zt-I[1])/.36))
   for(let i=0;i<leaves;i++){const e=a+W,side=H[i]||1,see=abs(A[i])>2;let lo=I[1]
    if(i<leaves-1&&J(i)){bx(k,still,e,yf,I[1],e+tb,y+D,zt,'kbt');if(T)bx(k,still,e,yf,T+tb/2,e+tb,y+D,I[3],'kbt')}
    if(cooler&&i===leaves-1){chiller(k,a,e,lo,y+.02);lo+=.47}
    const q=H[i]?st:st*.55,P=hang(side>0?a+c:e-c,H[i]?y-S.proud:y+.012,lo+c,side,-A[i],t),lw=W-2*c,lh=zt-lo-2*c,R=side>0?[0,0,lw,lh,0]:[-lw,0,0,lh,0],n=cooler&&i===leaves-1?max(1,rw-1):rw
    light(k,P,R,{s:q,foot:q*1.2,t,cols,rows:n,bar:b,see,edge:ajar||S.proud>0&&!simple,simple,gasket:S.gasket});if(!see){const G=deep(inset(R,q,0,q*1.2),t*.45);paneIn(k,P,deep(inset(R,q*(simple?.2:.7)),t*.45),g);mended(k,P,deep(G,t*.45-.003),cols,n,r,odd)}
    if(!simple){if(H[i]===1&&H[i+1]===-1&&!J(i))k.fine(()=>bx(k,P,lw-.014,-.009,0,lw+.014,0,lh,see?'':'k'));if(H[i])k.fine(()=>{k.use('iron',metal,()=>{for(const v of [lh*.12,lh*.86])hinge(k,P,side*-.004,v,A[i]>=0,t,.065,.008)})
      if(see){const s=side*(lw-q*.5);if(kind==='timber'){bolt(k,P,s,lh*.55,lh-.03,t,metal);bolt(k,P,s,.03,.2,t,metal)}else lever(k,P,side*(lw-q*.5),lh*.42,t,false,-side*.7,NICKEL)
       if(stay)prop(k,[side>0?a+.17:e-.17,y+.02,I[1]+.012],P(side*.24,t*.6,.02),metal)}},.5)}
    if(T){const z0=T+tb/2,L=I[3]-z0-2*c,on=abs(B[i])>2,Q=tilt(a+c,H[i]?y-S.proud:y+.012,I[3]-c,B[i]),R=[0,-L,lw,0,0];light(k,Q,R,{s:st*.8,t,cols:topCols,rows:topRows,bar:b,see:on,edge:ajar||S.proud>0&&!simple,simple,gasket:S.gasket});if(on){k.fine(()=>prop(k,[a+.03,y+.02,z0+.01],Q(.03,t*.5,-L+.02),metal),.5)}else{paneIn(k,Q,deep(inset(R,st*(simple?.2:.6)),t*.45),g);mended(k,Q,deep(inset(R,st*.8),t*.45-.003),topCols,topRows,r,odd)}}
    if(fan&&i===leaves-1){const u=T?T+tb/2:zt-lh/rw,v=T?I[3]:zt,q=min((v-u)/2,W/2)*.88;ventilator(k,(a+e)/2,y,(u+v)/2,q)}
    a=e+(i<leaves-1&&J(i)?tb:0)}
  })})
}
// Box-frame sash window, 1920s-30s: two sliding sashes of cols x rows panes that meet at a rail half way up; up, down: share by which the lower one is raised and the upper one lowered.
// About 160 triangles, 80 simple.
export function sash(k,x,z,w,h,{y=.1,cols=2,rows=2,up=0,down=0,colour='#d6d1c4',mat='paint',frame=.085,stile=.048,bar=.024,depth=.15,type='old',tint,seed,u0,v0=z-.9,sill=.08,sillOut=.08,sillMat,odd=0,simple=false,...o}={}){
 fit(k,o,[x+w/2,y,z],r=>{const g=glazing(k,r,x,w,v0,{type,tint,seed,u0});if(sill)ledge(k,x,z,w,y,sill,sillOut,sillMat)
  k.use(mat,colour,()=>{const I=lining(k,[x,z,x+w,z+h,y],frame,depth),m=(I[1]+I[3])/2,hs=I[3]-m+.02,t=.04,W=I[2]-I[0]-.004,dn=down*(hs-.06),ri=up*(hs-.06)
   const U=(u,d,v)=>[I[0]+.002+u,y+.028+d,m-.02-dn+v],L=(u,d,v)=>[I[0]+.002+u,y+.076+d,I[1]+ri+v],R=[0,0,W,hs,0]
   for(const [P,e,n] of [[U,.042,0],[L,.07,1]]){light(k,P,R,{s:stile,foot:e,t,cols,rows,bar,edge:!simple,simple});paneIn(k,P,deep(inset(R,stile*(simple?.2:.7)),t*.45),g);mended(k,P,deep(inset(R,stile),t*.45-.003),cols,rows,r,n?odd:odd*.5)}
   if(ri>.01||dn>.01)k.glass(I[0]-.01,I[1]-.01,I[2]+.01,I[3]+.01,{...g,y:y+depth-.004})
   if(!simple)k.fine(()=>{for(const s of [0,W-stile])bx(k,U,s,.001,-.055,s+stile,t-.001,0,'t');k.use('satin',BRASS,()=>{for(const s of [.25,.75])bx(k,L,W*s-.025,-.018,.025,W*s+.025,0,.045,'k');bx(k,L,W/2-.02,-.024,hs-.004,W/2+.02,.02,hs+.012,'b')})},.5)})})
}
// Long strip window between x0 and x1, 1960s on: mullions every pitch, fixed panes and a row of tilting lights above (at 'head') or below ('foot') the transom, a share open of which
// stands open at about angle degrees; fin: how far the mullions stand out. blank: share of panes backed with grey board. About 45 triangles for every bay.
export function ribbon(k,x0,x1,z,h,{pitch=1.2,y=.1,transom=.3,at='head',open=.2,angle=20,fin=.025,mat='satin',colour='#a9a8a1',frame=.045,depth=.09,blank=0,type='ward',tint='#cfdcd9',seed,u0=x0,v0=z-.9,sill=.06,sillOut=.05,sillMat,simple=false,...o}={}){
 fit(k,o,[(x0+x1)/2,y,z],r=>{const s0=r(),g={type,tint,seed:seed??s0,u0,v0},n=max(1,round((x1-x0)/pitch)),gasket='#262725';if(sill)ledge(k,x0,z,x1-x0,y,sill,sillOut,sillMat,0)
  k.use(mat,colour,()=>{const I=lining(k,[x0,z,x1,z+h,y],frame,depth,{bevel:.006}),p=(I[2]-I[0])/n,q=.022,s=transom?(I[3]-I[1])*transom:0,T=at==='head'?I[3]-s:I[1]+s
   for(let i=1;i<n;i++)bx(k,still,I[0]+i*p-q,y-fin,I[1],I[0]+i*p+q,y+.05,I[3],'kbt')
   for(let i=0;i<n;i++){const a=I[0]+i*p+(i?q:0),b=I[0]+(i+1)*p-(i<n-1?q:0),c=r(),d=r(),e=r();const fixed=(lo,hi)=>{const R=[0,0,b-a,hi-lo,0],P=(u,d,v)=>[a+u,y+.014+d,lo+v];light(k,P,R,{s:.016,t:.03,g:.014,simple,gasket});e<blank?k.use('panel','#8f9591',()=>plane(k,P,deep(inset(R,.012),.013))):paneIn(k,P,deep(inset(R,.01),.014),g)}
    if(!s){fixed(I[1],I[3]);continue}
    bx(k,still,a,y+.003,T-q,b,y+.05,T+q,'klr');const up=at==='head',lo=up?T+q:I[1],hi=up?I[3]:T-q,on=c<open,L=hi-lo-.006,P=tilt(a+.003,y+.008,hi-.003,on?angle*(.6+.8*d):0),R=[0,-L,b-a-.006,0,0]
    fixed(up?I[1]:T+q,up?T-q:I[3]);light(k,P,R,{s:.03,t:.028,g:.012,see:on,simple,gasket});if(on){k.glass(max(I[0]-.01,a-.09),max(I[1]-.01,lo-.09),min(I[2]+.01,b+.09),min(I[3]+.01,hi+.09),{...g,y:y+depth-.004});k.fine(()=>prop(k,[a+.02,y+.03,hi-L*.5],P(.02,.014,-L*.7),'#6d6f6b'),.5)}else paneIn(k,P,deep(inset(R,.022),.012),g)}})})
}
// Pair of louvred shutters hung on the wall face on both sides of a window, 1920s-50s; open: 0 shut to 175 flat against the wall. leaves 1 or 2. About 500 triangles, 350 with rough:true.
export function shutters(k,x,z,w,h,{open=[168,160],leaves=2,colour='#55705f',pitch=.07,y=-.012,rough=false,...o}={}){
 fit(k,o,[x+w/2,y,z],r=>{const t=.036,A=list(open,leaves),W=w/leaves;for(let i=0;i<leaves;i++){const side=i%2?-1:1,a=A[i]-(A[i]>20?r()*7:0),P=hang(side>0?x:x+w,y-t,z,side,-a,t),R=side>0?[0,0,W-.004,h,0]:[-W+.004,0,0,h,0]
   k.use('paint',colour,()=>leaf(k,P,R,h>1.5?[[.46,'l'],[.54,'l']]:[[1,'l']],{t,s:.055,foot:.075,top:.06,rail:.065,both:a>2,pitch:rough?pitch*1.7:pitch}))
   k.fine(()=>k.use('iron',IRON,()=>{for(const v of [h*.12,h*.84])bx(k,P,side>0?0:-.16,-.006,v,side>0?.16:0,0,v+.03,'k');if(a>120){const q=P(side*(W-.03),0,.0);if(q[1]>-.1)bx(k,still,q[0]-.01,q[1]-.02,z-.03,q[0]+.01,0,z-.014);else rod(k,[[q[0]-side*.05,0,z-.05],[q[0],q[1]-.004,z-.012],[q[0],q[1]-.004,z+.03]],.0045,4,{ends:2})}}),.5)}})
}

// ================================================================ beds
const box=(k,...a)=>bx(k,still,...a),FOUR=[[-1,-1],[1,-1],[1,1],[-1,1]],BLANKETS=['#8b9492','#a4978a','#8b695f','#b0a68e','#7d897f'],SKIN='#b38d6f',HAIR='#26211d'
const steps=(T,x)=>{let i=1;while(i<T.length-1&&x>T[i][0])i++;const [a,p]=T[i-1],[b,q]=T[i],t=min(1,max(0,(x-a)/(b-a)));return p+(q-p)*t*t*(3-2*t)}
// Pillow lying on P's level: w wide, d deep, h high, pinched at the corners and dented in the middle.
function pillow(k,P,w,d,h,r,plain=false){
 const A=plain?[-1,-.75,0,.75,1]:[-1,-.86,-.45,0,.45,.86,1],B=plain?[-1,0,1]:[-1,-.8,0,.8,1],q=r()*6,G=B.map(v=>A.map(u=>{const b=((1-abs(u)**3)*(1-abs(v)**3))**.5;return P(w/2*u*(.93+.07*v*v),d/2*v*(.92+.08*u*u),h*.22+b*h*(.78+.07*sin(u*3+q))-.03*b*b*max(0,1-u*u*3-v*v))}))
 const n=A.length-1,m=B.length-1,E=[...A.map((u,i)=>[u,-1,G[0][i]]),...B.slice(1).map((v,j)=>[1,v,G[j+1][n]]),...A.slice(0,n).reverse().map((u,i)=>[u,1,G[m][n-1-i]]),...B.slice(0,m).reverse().map((v,j)=>[-1,v,G[m-1-j][0]])] // once round the edge
 skin(k,G);skin(k,[E.map(([u,v])=>P(w/2*u*.88,d/2*v*.82,0)),E.map(e=>e[2])],{ring:true})
}
// Bedclothes over a mattress of half width M whose top is at z: from y0 at the foot to y1, hanging down to about low. ph, q: the folds, the same for all cloths of a bed.
// lift(x,y) raises them over whoever lies there.
function cover(k,[ph,q],{M,y0,y1,z,low,lift,rows=8,tuck=true,plain=false}){
 const C=lift?[-.35,-.25,-.13,0,.13,.25,.35]:plain?[]:[-.14,.16],E=plain?[[M+.05,0],[M+.017,.93]]:[[M+.052,0],[M+.045,.5],[M+.017,.93]],G=[];rows=k.detail<.5?max(2,rows>>1):rows
 for(let j=tuck?-1:0;j<=rows;j++){const y=j<0?y0-.014:y0+(y1-y0)*j/rows,lw=low+.013*sin(y*6+ph)+.007*sin(y*15+q),f=j<0?z-.11:9
  const side=s=>E.map(([x,t])=>[s*(x+(1-t)*(.01*sin(y*13+ph*s)+.006*sin(y*22+q*s))),y,min(f,lw+(z+.002-lw)*t)]),top=x=>z+.013+.004*sin(y*11+x*7+ph)+.003*sin(y*19-x*5+q)+(lift?lift(x,y):0)
  G.push([...side(-1),...[-M+.04,...C,M-.04].map(x=>[x,y,min(f,top(x))]),...side(1).reverse()])}
 skin(k,G);const n=E.length,H=G.slice(tuck?1:0);skin(k,H.map(R=>R.slice(0,n).reverse().map(([x,y,z])=>[x+.005,y,z])));skin(k,H.map(R=>R.slice(-n).reverse().map(([x,y,z])=>[x-.005,y,z]))) // seen from inside too, under the foot of the bed
}
// How high they lie over somebody, x across the bed and y along it: feet, shins, thighs, hips and chest; knee: one leg is drawn up.
const BODY=[[-.92,.02],[-.82,.17],[-.7,.115],[-.45,.12],[-.2,.145],[.05,.17],[.2,.165],[.42,.19]],KNEE=[[-.82,.03],[-.6,.17],[-.42,.265],[-.24,.28],[-.08,.2],[.1,.09]]
const lying=knee=>(x,y)=>{const a=abs(x),t=min(1,max(0,(.08-y)*6)),chest=steps([[0,1],[.13,.95],[.25,.5],[.35,.1],[.42,0]],a),legs=steps([[0,.68],[.13,1],[.25,.36],[.35,.05],[.42,0]],a),h=steps(BODY,y)*(chest+(legs-chest)*t);return knee&&x>-.05?max(h,steps(KNEE,y)*steps([[0,.72],[.13,1],[.25,.66],[.35,.2],[.42,0]],a)):h}
// A head in P: u to its left, d from the face (-) to the back, v up from the chin. About 230 triangles.
function head(k,P,colour=SKIN,hair=HAIR){
 const n=k.detail<.7?6:9,ring=([v,w,f,b,o=0],m=n,a=0,e=2*PI)=>Array.from({length:m+1},(_,i)=>{const all=e-a>6,t=a+(e-a)*(all?(i%m)/m:i/m),c=cos(t),q=all||i%m?1:.84;return P(sin(t)*w*q,o-c*(c>0?f:b)*q,v)}) // the hair dives into the skin at its edges, the neck into the shoulders
 k.use('skin',colour,()=>{skin(k,[[-.15,.05,.035,.035,.095],[-.07,.052,.03,.058],[-.004,.05,.044,.062],[.014,.042,.082,.066],[.055,.061,.09,.08],[.11,.071,.089,.093],[.175,.07,.086,.097]].map(q=>ring(q)),{ring:true})
  k.fine(()=>{const t=P(0,-.112,.08),b=P(0,-.088,.12),l=P(-.015,-.087,.073),q=P(.015,-.087,.073);k.face([l,t,b]);k.face([t,q,b]);k.face([l,q,t])},.5)})
 k.fine(()=>k.use('flat','#6a4c3a',()=>{for(const s of [-1,1]){const i=s>0?[.017,-.0885]:[-.045,-.0725],o=s>0?[.045,-.0725]:[-.017,-.0885];k.face([P(...i,.112),P(...o,.112),P(...o,.117),P(...i,.117)])};k.face([P(-.017,-.0905,.045),P(.017,-.0905,.045),P(.017,-.0905,.049),P(-.017,-.0905,.049)])}),.5)
 k.use('cloth',hair,()=>{const T=[[.156,.066,.08,.09],[.166,.08,.099,.106],[.205,.067,.08,.09],[.236,.034,.04,.05]].map(q=>ring(q));skin(k,T,{ring:true});k.face(T[3].slice(0,n));skin(k,[[.03,.045,.04,.07],[.04,.062,.05,.086],[.1,.079,.05,.102],[.172,.08,.099,.106]].map(q=>ring(q,k.detail<.7?4:6,1.35,2*PI-1.35)))})
}
// Somebody asleep: head on the pillow at (y,z) with the crown towards +y, hands on the cover whose top is at zc.
function sleeper(k,r,y,z,zc,sleeve='#a3abaa'){
 const x=(r()-.5)*.05,t=(r()-.5)*1.1,c=cos(t),s=sin(t),q=.25,e=r();head(k,(u,d,v)=>{const a=u*c-d*s,b=u*s+d*c;return [x+a,y-.09+v*cos(q)+b*sin(q),z+.012+v*sin(q)-b*cos(q)]},SKIN,e<.3?'#7f7a72':HAIR)
 k.use('cloth',sleeve,()=>soft(k,still,-.21+x,y-.42,zc-.05,.21+x,y-.12,zc+.115,.06))
 for(const s of [-1,1]){const l=[s*.27,y-.45,zc+.055],h=[s*(.05+.05*r()),y-.55-.07*r(),zc+.15];k.use('cloth',sleeve,()=>rod(k,[[s*.19,y-.2,zc+.075],l,mixed(l,h,.72)],[.056,.048,.038],6,{ends:0}));k.use('skin',SKIN,()=>rod(k,[mixed(l,h,.7),h,[h[0]-s*.075,h[1]-.012,h[2]-.006]],[.026,.03,.017],5))}
}
// Cloth hanging in pleats between two points of its rail, a to b from left to right, down to z0. Three points for every pleat: with two the shading would cancel out.
const PLEAT=[1,-.25,-.75]
function drape(k,r,a,b,z0,{pleats=8,depth=.035,both=.004,rows=1}={}){
 const L=hypot(b[0]-a[0],b[1]-a[1]),n=max(2,round(L*pleats*(k.detail<.5?.6:1)))*3,u=[(b[0]-a[0])/L,(b[1]-a[1])/L],o=r()*6,q=r()*6,G=[]
 for(let j=0;j<=rows;j++){const t=j/rows;G.push(Array.from({length:n+1},(_,i)=>{const s=i/n,d=depth*(1.15-.6*t)*PLEAT[i%3]*(.8+.3*sin(floor(i/3)*2.3+o))+.02*(1-t)*sin(s*5+q);return [a[0]+u[0]*L*s+u[1]*d,a[1]+u[1]*L*s-u[0]*d,z0+(a[2]-z0)*t+(j?0:.007*sin(i*.9+q))]}))}
 skin(k,G,{both})
}
const castor=(k,x,y,r=.03)=>{k.use('rubber','#2b2b29',()=>turned(k,[x-r*.4,y,r],[1,0,0],[[0,0],[r*.96,0],[r*.96,r*.8],[0,r*.8]],r>.045&&k.detail>.7?8:6));k.use('iron','#8d8b84',()=>box(k,x-r*.6,y-r*.45,r*1.1,x+r*.6,y+r*.45,r*2.3,'b'))}
// Paper on a clip board, hung on the rail of a bed or on a wall; faces -y.
const papers=(k,x,y,z,w=.23,h=.31)=>{k.use('varnish','#6d573f',()=>box(k,x-w/2,y-.008,z,x+w/2,y,z+h));k.use('cloth','#dcd7c8',()=>k.face([[x-w*.43,y-.0145,z+h*.06],[x+w*.43,y-.0145,z+h*.06],[x+w*.43,y-.0145,z+h*.87],[x-w*.43,y-.0145,z+h*.87]]));k.fine(()=>{k.use('satin',NICKEL,()=>box(k,x-.035,y-.024,z+h*.84,x+.035,y-.008,z+h*.95,'k'));k.use('flat','#6b5148',()=>{let q=0;for(let i=0;i<5;i++){const a=x-w*.36+i*w*.144,v=.42+.17*sin(i*2.1+x*9),e=z+h*(q||.5),f=z+h*v;k.face([[a,y-.0185,e-.003],[a+w*.144,y-.0185,f-.003],[a+w*.144,y-.0185,f+.003],[a,y-.0185,e+.003]]);q=v}})},.5)}
// White iron ward bed of 1910-55, 1.98 x .92 m, head at the back: bowed tube ends with rods, angle-iron sides, wire springs, horsehair mattress, sheet turned down over the blanket,
// pillow. made: true; false slept in, the blanket thrown back; 'bare' the mattress rolled up on the springs. patient: somebody lies in it. folded: spare blanket at the foot.
// chart: temperature board on the foot rail. net: mosquito net of the 1920s tied up on its frame. curtain: cubicle curtain drawn back on a rail (1935 on). About 940 triangles, 370 simple, 1200 with a curtain, 1300 with a patient, 1600 with a net.
export function ironBed(k,x,y,z,{deg=0,made=true,patient=false,curtain=false,net=false,chart=true,folded=true,blanket,colour='#d3cfc3',simple=false,...o}={}){
 stand(k,x,y,z,deg,1.6,o,r=>{const c0=r(),c1=r(),c2=r(),knees=r(),F=[r()*9,r()*9],bl=blanket||BLANKETS[floor(c0*5)],M=.425,zs=.575,zm=.685,n=simple?4:k.detail<.5?5:6,bare=made==='bare',lift=patient?lying(knees<.45):undefined,plain=simple&&!patient,rows=simple?4:8
  k.use('iron',colour,()=>{for(const [yy,h] of [[-.97,.9],[.97,1.17]]){const w=.44,c=.13,f=simple?0:.05;rod(k,[[-w,yy,f],[-w,yy,h-c],[-w+c*.3,yy,h-c*.3],[-w+c,yy,h],[w-c,yy,h],[w-c*.3,yy,h-c*.3],[w,yy,h-c],[w,yy,f]],.0165,n,{ends:0});rod(k,[[-w,yy,.6],[w,yy,.6]],.011,5,{ends:0})
    k.fine(()=>{for(let i=1;i<(simple?4:6);i++)rod(k,[[-w+2*w*i/(simple?4:6),yy,.6],[-w+2*w*i/(simple?4:6),yy,h-.004]],.0068,4,{ends:0})})}
   for(const s of [-1,1])box(k,s*.44-.007,-.96,.545,s*.44+.007,.96,.59,'fk')})
  if(!simple)k.fine(()=>{for(const [a,b] of FOUR)k.use('iron','#8f8c83',()=>turned(k,[a*.44,b*.97,0],UP,[[.02,0],[.026,.01],[.026,.034],[.012,.055]],5))},.5)
  k.use('net','#57554e',()=>{k.face([[-.43,.95,zs-.01],[.43,.95,zs-.01],[.43,-.95,zs-.01],[-.43,-.95,zs-.01]]);k.face([[-.43,-.95,zs+.004],[.43,-.95,zs+.004],[.43,.95,zs+.004],[-.43,.95,zs+.004]])})
  if(bare){k.use('iron','#77756d',()=>k.fine(()=>{for(let i=0;i<9;i++)box(k,-.43,-.9+i*.17,zs+.004,.43,-.89+i*.17,zs+.012,'blr');for(let i=0;i<5;i++)box(k,-.36+i*.18,-.95,zs+.006,-.352+i*.18,.55,zs+.016,'bfk')},.5));k.use('cloth','#c0b8a4',()=>{const N=k.detail<.5?9:14,at=(i,x,e=0)=>{const a=(i*360/N-75)*RAD,q=.19-.0042*i*10/N-e;return [x,.68+cos(a)*q,.79+sin(a)*q]},G=Array.from({length:N+1},(_,i)=>[at(i,M),at(i,-M)]);skin(k,G);k.face([at(0,M),at(N,M),at(N,-M),at(0,-M)]);for(const s of [-1,1]){for(let i=0;i<N;i++){const q=[[s*M,.68,.79],at(i,s*M),at(i+1,s*M)];k.face(s>0?q:q.reverse())}
   k.use('flat','#8a8371',()=>k.fine(()=>{for(let i=0;i<N*1.5;i++){const p=[at(i,s*(M+.003),.05),at(i+1,s*(M+.003),.05),at(i+1,s*(M+.003),.056),at(i,s*(M+.003),.056)];k.face(s>0?p:p.reverse())}},.5))}})}
  else{k.use('cloth',LINEN,()=>soft(k,still,-M,-.93,zs,M,.93,zm,.03,{foot:!simple,base:false}))
   if(made){k.use('cloth',bl,()=>cover(k,F,{M,y0:-.935,y1:.34,z:zm,low:.45+c1*.05,lift,plain,rows}));k.use('cloth',LINEN,()=>cover(k,F,{M:M+.008,y0:.17+c2*.05,y1:.39,z:zm+.009,low:.5,lift,rows:2,tuck:false,plain}))}
   else k.use('cloth',bl,()=>{cover(k,F,{M,y0:-.935,y1:-.3,z:zm,low:.4,rows:4});const G=[];for(let j=0;j<=5;j++){const t=j/5,yy=-.42+t*.42;G.push(Array.from({length:9},(_,i)=>{const u=i/8*2-1;return [u*(.4+.05*sin(t*7+c1*9))-.05*t,yy+.07*sin(u*4+c2*9),zm+.004+.17*sin(t*PI)**.7*(1-u**4*.7)*(.72+.28*sin(u*7+t*4+c1*20))+.03*sin(u*13+c2*30)*sin(t*PI)]}))}skin(k,G);})
   k.use('cloth',LINEN,()=>{const a=(c1-.5)*.12,q=[(c2-.5)*.05,.7];pillow(k,(u,d,v)=>[q[0]+u*cos(a)-d*sin(a),q[1]+u*sin(a)+d*cos(a),zm+v],.64,.38,.15,r,simple)})
   if(patient)sleeper(k,r,.68,zm+.155,zm+.05)
   if(folded&&!patient&&made&&!simple)k.use('cloth',BLANKETS[floor(c2*5)],()=>{for(const i of [0,1])soft(k,still,-.3+c1*.05+i*.004,-.86,zm+.02+i*.034,.3+c1*.05-i*.006,-.56-i*.008,zm+.052+i*.034,.012)})}
  if(chart&&!simple)papers(k,.06,-.99,.58)
  if(net){const h=1.95;k.use('iron','#8b8377',()=>{for(const [a,b] of FOUR)rod(k,[[a*.45,b*.97,.6],[a*.45,b*.97,h]],.0085,4,{ends:2});for(const s of [-1,1]){rod(k,[[s*.45,-.97,h],[s*.45,.97,h]],.007,4,{ends:0});rod(k,[[-.45,s*.97,h],[.45,s*.97,h]],.007,4,{ends:0})}})
   // by day the net is up: a cloth over the rails with a gathered edge, its sides drawn together and tied to the four posts
   k.use('net','#d5d1c4',()=>{const lo=[],hi=[],m=k.detail<.5?2:1;[[-.46,-.98,.46,-.98],[.46,-.98,.46,.98],[.46,.98,-.46,.98],[-.46,.98,-.46,-.98]].forEach(([a,b,c,d],j)=>{const n=(j%2?20:10)/m,l=hypot(c-a,d-b),x=(d-b)/l,y=(a-c)/l;for(let i=0;i<n;i++){const t=i/n,q=i?i%2?.03:.002:0,e=i?0:.012,u=a+(c-a)*t,v=b+(d-b)*t;hi.push([u,v,h+.014]);lo.push([u+x*(q+.008)+Math.sign(u)*e,v+y*(q+.008)+Math.sign(v)*e,h-.24+.018*sin(i*1.7+j*2+c1*9)])}});lo.push(lo[0]);hi.push(hi[0]);skin(k,[lo,hi],{ring:true,both:.004})
    k.face([[-.46,-.98,h+.014],[.46,-.98,h+.014],[.46,.98,h+.014],[-.46,.98,h+.014]]);k.face([[-.46,.98,h-.012],[.46,.98,h-.012],[.46,-.98,h-.012],[-.46,-.98,h-.012]])
    for(const [a,b] of FOUR){const w=c2*9+a*2+b,G=[[.76,.062,0],[1.06,.03,-.004],[1.32,.044,.012],[h-.18,.05,.04]].map(([z,r,i])=>Array.from({length:9},(_,g)=>{const t=(g%8)/8*2*PI,q=r*(g%2?.62:1)*(1+.12*sin(g%8*2.3+w));return [a*(.452-i)+cos(t)*q,b*(.972-i)+sin(t)*q,z+(r>.06?.02*sin(g%8*1.9+w):0)]}));skin(k,G,{ring:true});for(let g=0;g<8;g++)k.face([[a*.452,b*.972,.79],G[0][g+1],G[0][g]])}
    })
   k.use('cloth','#b9b4a4',()=>{for(const [a,b] of FOUR)turned(k,[a*.456,b*.976,1.045],UP,[[.036,0],[.036,.024],[.02,.03]],6)})}
  if(curtain){const h=2.05;k.use('satin','#9a9890',()=>{rod(k,[[-.68,1.02,h],[-.68,-1,h],[-.62,-1.1,h],[.62,-1.1,h],[.68,-1,h],[.68,1.02,h]],.011,5);k.fine(()=>{for(const [a,b] of [[-.68,-.98],[.68,-.98],[-.68,.4],[.68,.4]])rod(k,[[a,b,h],[a,b,h+.75]],.006,4,{ends:0})})});k.use('cloth','#cfcbbd',()=>{drape(k,r,[-.68,1,h-.02],[-.68,.42,h-.02],.42,{pleats:13,depth:.05});drape(k,r,[.68,.55,h-.02],[.68,1,h-.02],.4,{pleats:13,depth:.05})})}
 })
}
// ---- small things for tops and trays
const tumbler=(k,x,y,z,s=1)=>k.use('skin','#a9b8b4',()=>k.fine(()=>turned(k,[x,y,z],UP,[[.026*s,0],[.031*s,.095*s],[.028*s,.095*s],[.025*s,.03*s],[0,.03*s]],6)))
const jug=(k,x,y,z,colour='#d8d5ca',s=1,turn=0)=>k.use('skin',colour,()=>{turned(k,[x,y,z],UP,[[.05,0],[.073,.05],[.069,.115],[.05,.165],[.058,.212],[.049,.205],[.042,.165],[0,.15]].map(([a,b])=>[a*s,b*s]),k.detail<.5?6:8);k.fine(()=>{const c=cos(turn),e=sin(turn),q=[[.05,.19],[.095,.18],[.105,.12],[.07,.06]];rod(k,q.map(([a,b])=>[x+c*a*s,y+e*a*s,z+b*s]),.008*s,4,{ends:0})},.5)})
const bottle=(k,x,y,z,h,q,colour,n=k.detail<.7?5:7,stop='#c8c2b2')=>{k.use('skin',colour,()=>turned(k,[x,y,z],UP,[[q,0],[q,h*.62],[q*.38,h*.76],[q*.36,h*.9]],n));k.use('flat',stop,()=>turned(k,[x,y,z],UP,[[q*.46,h*.88],[q*.46,h],[0,h]],5))}
const jar=(k,x,y,z,h,q,n=k.detail<.7?6:8,lid=NICKEL)=>{k.use('skin','#b9c2bb',()=>turned(k,[x,y,z],UP,[[q*.94,0],[q,h*.1],[q,h*.82]],n));k.use('satin',lid,()=>turned(k,[x,y,z],UP,[[q*1.06,h*.8],[q*1.06,h*.9],[q*.26,h*.98],[0,h*1.06]],n))}
const cup=(k,x,y,z,colour='#d6d2c7')=>k.use('skin',colour,()=>{turned(k,[x,y,z],UP,[[.03,0],[.074,.014],[.03,.009]],7);turned(k,[x,y,z+.008],UP,[[.02,0],[.037,.024],[.041,.052],[.036,.05],[0,.014]],7)})
const teapot=(k,x,y,z,turn=0,colour='#d6d2c7')=>k.use('skin',colour,()=>{const c=cos(turn),s=sin(turn),at=(a,b)=>[x+c*a,y+s*a,z+b];turned(k,[x,y,z],UP,[[.045,0],[.078,.045],[.07,.09],[.03,.118],[.011,.123],[.014,.135],[0,.142]],8);k.fine(()=>{rod(k,[at(.068,.045),at(.115,.075),at(.14,.115)],[.016,.012,.008],5);rod(k,[at(-.066,.095),at(-.115,.1),at(-.12,.055),at(-.074,.04)],.0065,4,{ends:0})})})
// Bedside locker. period before 1960: white painted, drawer over a door, raised edges round the top; to 1997: laminate with a towel rail; later: veneer on castors.
// jug: water jug and glass on it. About 340 triangles, 200 without.
export function locker(k,x,y,z,{deg=0,period=1932,jug:full=true,colour,...o}={}){
 stand(k,x,y,z,deg,3,o,r=>{const c0=r(),c1=r(),old=period<1960,late=period>1997,w=.22,d=.2,h=late?.74:.76,c=colour||(old?'#cfcabd':late?'#8a7863':'#b6b3a6'),f=old?.12:.08
  k.use(old?'paint':'panel',c,()=>{box(k,-w,-d,f,w,d,h-.02,'t');box(k,-w-.012,-d-.014,h-.02,w+.012,d+.006,h,'');box(k,-w+.012,-d-.01,h-.19,w-.012,-d,h-.035,'k');if(old){const R=[-w+.012,f+.02,w-.012,h-.205,-d-.01],I=inset(R,.055);band(k,still,R,I);band(k,still,I,deep(I,-d-.002));plane(k,still,deep(I,-d-.002));band(k,still,R,deep(R,-d),true)}else box(k,-w+.012,-d-.01,f+.02,w-.012,-d,h-.205,'k')
   if(old){box(k,-w-.012,d-.012,h,w+.012,d+.004,h+.07);for(const s of [-1,1])box(k,s*(w+.004)-.007,-d+.02,h,s*(w+.004)+.007,d-.012,h+.045)}})
  if(late||!old)for(const [a,b] of FOUR)castor(k,a*(w-.05),b*(d-.05),.028);else k.use('paint',c,()=>{for(const [a,b] of FOUR)box(k,a*(w-.02)-.02,b*(d-.02)-.02,0,a*(w-.02)+.02,b*(d-.02)+.02,f,'tb')})
  k.fine(()=>k.use(old?'satin':'satin',old?BRASS:NICKEL,()=>{if(old){turned(k,[0,-d-.01,h-.11],[0,-1,0],[[.008,0],[.016,.016],[0,.026]],6);turned(k,[w-.045,-d-.01,(f+h)/2-.08],[0,-1,0],[[.008,0],[.016,.016],[0,.026]],6)}else{box(k,-.06,-d-.024,h-.115,.06,-d-.01,h-.1,'k');box(k,w-.06,-d-.024,.34,w-.045,-d-.01,.46,'k')}}),.5)
  if(!old)k.use('satin','#b0afa9',()=>k.fine(()=>rod(k,[[w,-d+.05,h-.1],[w+.05,-d+.05,h-.1],[w+.05,d-.05,h-.1],[w,d-.05,h-.1]],.006,4,{ends:0}),.5))
  if(full){const u=-.08+c0*.05;late?bottle(k,u,.02,h,.21,.032,'#a9bcc0',undefined,'#6f8796'):jug(k,u,.03,h,old?'#d3cfc3':'#b9c4c0',.9,c1*1.6-1.3);tumbler(k,u+.13,-.04+c1*.04,h);k.use('cloth',c0<.5?'#7c5a4e':'#5c6b68',()=>box(k,.05,-.16,h,.17,-.07,h+.024))}
 })
}
// Folding ward screen: cloth gathered on rods in white frames. panels and their width w, height h, fold: angle between them and the line they stand on (0 flat),
// crest: the middle panel taller with a low gable, as on the balconies of 1956. About 190 triangles for every panel.
export function screen(k,x,y,z,{deg=0,panels=3,w=.62,h=1.62,fold=24,crest=false,colour='#d3cfc3',cloth='#c9c5b4',...o}={}){
 stand(k,x,y,z,deg,4,o,r=>{const f=fold*(.8+.4*r())*RAD,L=panels*w*cos(f),A=[];let u=-L/2,v=0;for(let i=0;i<=panels;i++){A.push([u,v+(panels%2&&i===panels?0:0)]);u+=w*cos(f);v+=(i%2?-1:1)*w*sin(f)}const m=A.reduce((q,p)=>q+p[1],0)/A.length
  for(let i=0;i<panels;i++){const a=[A[i][0],A[i][1]-m,0],b=[A[i+1][0],A[i+1][1]-m,0],P=along(a,b),H=h+(crest&&i===(panels>>1)?.17:0),o1=r()*7,g=.012;const Q=(d,e,t)=>P(-e,d,t) // d along the panel, e towards the viewer
   k.use('iron',colour,()=>{for(const d of [.014+g,w-.014-g])rod(k,[Q(d,0,.03),Q(d,0,H)],.0125,5,{ends:2});for(const t of [.2,H-.012])rod(k,[Q(g,0,t),Q(w-g,0,t)],.0115,5,{ends:0});if(crest&&i===(panels>>1)){const T=[[g,H],[w-g,H],[w*.8,H+.1],[w*.5,H+.15],[w*.2,H+.1]];plate(k,Q,T,-.007,.007)}
    k.fine(()=>{for(const d of [.026,w-.026])rod(k,[Q(d,.13,.014),Q(d,.09,.03),Q(d,-.09,.03),Q(d,-.13,.014)],.011,4)},.5)})
   k.use('cloth',cloth,()=>{const n=k.detail<.5?12:21,G=[.2,H-.012].map((t,j)=>Array.from({length:n+1},(_,q)=>Q(.028+(w-.056)*q/n,PLEAT[q%3]*(j?.009:.012)*(.8+.4*sin(floor(q/3)*2.7+o1)),t)));skin(k,G,{both:.003})})}
 })
}
// ---- seats and tables
// Cane armchair of a verandah, 1910s-50s: woven seat and round back in one shell with an openwork band and a rolled edge. cushion: true or a colour.
// long: the planter's long chair, teak with a cane sling and arms long enough to rest the legs on. About 620 triangles, 290 long.
export function caneChair(k,x,y,z,{deg=0,long=false,cushion=false,colour=CANE,...o}={}){
 stand(k,x,y,z,deg,8,o,r=>{const c0=r()
  if(long){const W=.33,S=[[-.62,.4],[-.3,.36],[.05,.3],[.2,.33],[.5,.66],[.82,1.02]];k.use('varnish',TEAK,()=>{for(const s of [-1,1]){const u=s*W;for(let i=0;i<5;i+=i===1?2:1){const j=i===1?3:i+1;beam(k,[u,...S[i]],[u,...S[j]],.032,.05,'fk')}beam(k,[u,-.58,0],[u,-.55,.42],.04,.045,'fk',[0,1,0]);beam(k,[u,.42,0],[u,.3,.44],.04,.045,'fk',[0,1,0]);const q=rounded(-.05,-1.02,.05,.42,.045);k.face(q.map(([a,b])=>[u+s*.035+a,b,.6]));k.face(q.map(([a,b])=>[u+s*.035+a,b,.578]).reverse());q.forEach((a,i)=>{const b=q[(i+1)%q.length];k.face([[u+s*.035+a[0],a[1],.578],[u+s*.035+b[0],b[1],.578],[u+s*.035+b[0],b[1],.6],[u+s*.035+a[0],a[1],.6]])});beam(k,[u,-.5,.4],[u+s*.03,-.5,.58],.032,.032,'fk',[0,1,0]);beam(k,[u,.38,.52],[u+s*.03,.36,.58],.03,.03,'fk',[0,1,0])}for(const i of [0,5])beam(k,[-W,...S[i]],[W,...S[i]],.045,.035,'fk');beam(k,[-W,-.57,.16],[W,-.57,.16],.02,.03,'fk')})
   k.use('bamboo',colour,()=>{const T=[[-.6,.405],[-.35,.352],[-.05,.3],[.15,.3],[.32,.44],[.55,.7],[.8,1.0]];skin(k,T.map(([a,b])=>[-W+.02,0,W-.02].map(u=>[u,a,b+.012-(u?0:.018)])),{both:.008,weave:7})});return}
  const n=k.detail<.5?8:12,ang=i=>(-118+236*i/n)*RAD,at=(q,e,t)=>[sin(e)*q,cos(e)*q*.94+.02,t],top=e=>.625+.26*(.5+.5*cos(e))**1.4,mid=e=>.4+(top(e)-.4)*.5
  k.use('bamboo',colour,()=>{const ring=(q,f)=>Array.from({length:n+1},(_,i)=>{const e=ang(n-i);return at(q,e,f(e))});skin(k,[ring(.272,()=>.372),ring(.29,e=>.38+(mid(e)-.38)*.55),ring(.31,mid)],{both:.013,weave:8})
   const R=ring(.342,top);rod(k,[[.232,-.262,0],[.242,-.262,.4],[.285,-.25,.55],[.31,-.205,.635],...R,[-.31,-.205,.635],[-.285,-.25,.55],[-.242,-.262,.4],[-.232,-.262,0]],[.0165,.0165,.0175,.0185,...R.map(()=>.0195),.0185,.0175,.0165,.0165],5,{ends:0})
   skin(k,[[-.245,-.27,.4],[-.262,.08,.404],[-.14,.262,.408]].map(([u,v,t])=>[u,0,-u].map(q=>[q,v,t+(q?0:-.014)])),{both:.008,weave:8});rod(k,[[.25,-.02,.395],[.243,-.262,.398],[-.243,-.262,.398],[-.25,-.02,.395]],.0165,5,{ends:0})
   for(const s of [-1,1])rod(k,[[s*.225,.215,0],[s*.2,.19,.39]],[.016,.018],5,{ends:0});
   k.fine(()=>{for(let i=0;i<n;i++)for(const s of [0,1]){const a=ang(i+s),b=ang(i+1-s);beam(k,at(.311,a,mid(a)),at(.341,b,top(b)-.012),.011,.006,'fklr',at(1,(a+b)/2,0))}});rod(k,ring(.312,mid),.009,4,{ends:0});for(const i of [0,n]){const e=ang(i);rod(k,[at(.275,e,.385),at(.311,e,mid(e)),at(.341,e,top(e))],.0095,4,{ends:0})}
   k.fine(()=>rod(k,[[-.235,-.262,.14],[.235,-.262,.14],[.217,.206,.14],[-.217,.206,.14]],.009,4,{closed:true}),.5)})
  if(cushion)k.use('cloth',cushion===true?['#a9a48f','#8a9a8c','#a88f7c'][floor(c0*3)]:cushion,()=>{soft(k,still,-.215,-.245,.4,.215,.17,.46,.027);const P=tilt(0,.228,.45,13);soft(k,P,-.165,-.035,0,.165,.025,.29,.028,{foot:true})})
 })
}
const BRACE=[[-.2,.3],[-.1,.355],[0,.37],[.1,.355],[.2,.3]]
// Chair. kind 'ward': white painted wood with a curved brace under the seat (the row before the entrance in 1932); 'bent': bentwood, 1910s-60s; 'tube': steel tube with
// padded seat, 1950s-80s; 'office': swivel chair, 1980s on. About 220 to 450 triangles.
export function chair(k,x,y,z,{deg=0,kind='ward',colour,seat,...o}={}){
 stand(k,x,y,z,deg,9,o,()=>{
  if(kind==='ward')k.use('paint',colour||'#d3cfc3',()=>{soft(k,still,-.215,-.215,.435,.215,.2,.462,.01,{base:true});for(const s of [-1,1]){beam(k,[s*.19,-.19,0],[s*.19,-.19,.436],.036,.036,'fk',[0,1,0]);beam(k,[s*.18,.215,0],[s*.18,.18,.45],.034,.034,'fk',[0,1,0]);beam(k,[s*.18,.18,.45],[s*.185,.25,.9],.034,.028,'f',[0,1,0]);for(let i=0;i<4;i++)beam(k,[BRACE[i][0]*.95,-.19,BRACE[i][1]],[BRACE[i+1][0]*.95,-.19,BRACE[i+1][1]],.016,.024,'fk');beam(k,[s*.19,-.18,.2],[s*.18,.2,.2],.016,.024,'fk')}
    beam(k,[-.185,.245,.855],[.185,.245,.855],.022,.075,'fk',[0,.15,1]);beam(k,[-.182,.2,.56],[.182,.2,.56],.018,.035,'fk',[0,.15,1]);k.fine(()=>{for(let i=0;i<4;i++)beam(k,[-.108+i*.072,.2,.575],[-.108+i*.072,.241,.825],.012,.028,'fk',[1,0,0])})})
  else if(kind==='bent')k.use('varnish',colour||'#4a3e33',()=>{turned(k,[0,-.01,.43],UP,[[0,0],[.185,0],[.2,.014],[.195,.03],[.17,.026],[0,.02]],k.detail<.5?8:12);const H=[[-.15,.21,0],[-.165,.18,.42],[-.178,.212,.6],[-.176,.234,.72],[-.157,.25,.81],[-.118,.262,.876],[-.062,.27,.914]],arch=(q,top)=>[...q,top,...[...q].reverse().map(([a,b,c])=>[-a,b,c])];rod(k,arch(H,[0,.273,.926]),.0145,5);k.fine(()=>rod(k,arch([[-.1,.175,.45],[-.108,.214,.64],[-.092,.236,.73],[-.052,.248,.785]],[0,.252,.803]),.0095,4,{ends:0}));for(const s of [-1,1])rod(k,[[s*.18,-.2,0],[s*.125,-.115,.434]],[.012,.017],5);rod(k,Array.from({length:10},(_,i)=>{const a=i*36*RAD;return [cos(a)*.16,sin(a)*.17+.01,.2]}),.0075,4,{closed:true})})
  else if(kind==='tube'){k.use('satin',colour||'#b0afa9',()=>{for(const s of [-1,1]){rod(k,[[s*.2,-.2,0],[s*.2,-.17,.43],[s*.2,.16,.44],[s*.2,.24,.84]],.011,5);rod(k,[[s*.2,.24,0],[s*.2,.1,.43]],.011,5)}rod(k,[[-.2,.13,.3],[.2,.13,.3]],.008,4,{ends:0})});k.use('skin',seat||'#56665f',()=>{soft(k,still,-.2,-.21,.44,.2,.2,.485,.018,{foot:true});const P=tilt(0,.194,.6,11);soft(k,P,-.19,-.012,0,.19,.02,.25,.015,{foot:true})})}
  else{k.use('plastic','#383a39',()=>{for(let i=0;i<5;i++){const a=(i*72+20)*RAD;beam(k,[0,0,.1],[cos(a)*.29,sin(a)*.29,.065],.045,.028);k.use('rubber','#262625',()=>turned(k,[cos(a)*.28-.012,sin(a)*.28,.026],[1,0,0],[[0,0],[.026,0],[.026,.024],[0,.024]],6))}turned(k,[0,0,.08],UP,[[.035,0],[.025,.1],[.025,.36]],6);beam(k,[0,.18,.43],[0,.27,.66],.05,.015,'')});k.use('cloth',seat||'#4c5a64',()=>{soft(k,still,-.23,-.23,.43,.23,.22,.5,.035,{foot:true});const P=tilt(0,.25,.6,7);soft(k,P,-.21,-.03,0,.21,.03,.42,.03,{foot:true})});k.use('plastic','#383a39',()=>k.fine(()=>{for(const s of [-1,1]){rod(k,[[s*.24,.05,.45],[s*.29,.05,.5],[s*.29,.05,.66]],.012,4);soft(k,still,s*.29-.025,-.1,.66,s*.29+.025,.13,.685,.01,{base:true})}}))}
 })
}
// Stool. kind 'round': white iron ward stool with a wooden seat, 'square': the Chinese square stool, 'step': two steps for climbing into bed. About 80 to 170 triangles.
export function stool(k,x,y,z,{deg=0,kind='round',h=kind==='step'?.38:.46,colour,...o}={}){
 stand(k,x,y,z,deg,kind==='round'?90:8,o,()=>{
  if(kind==='round'){k.use('varnish',colour||'#786854',()=>turned(k,[0,0,h-.032],UP,[[0,0],[.15,0],[.165,.01],[.165,.024],[.15,.032],[0,.03]],k.detail<.5?8:12));k.use('iron','#cfcabd',()=>{for(const [a,b] of FOUR)rod(k,[[a*.15,b*.15,0],[a*.085,b*.085,h-.03]],.011,5,{ends:0});rod(k,FOUR.map(([a,b])=>[a*.127,b*.127,.16]),.007,4,{closed:true})})}
  else if(kind==='square')k.use('varnish',colour||'#50433a',()=>{box(k,-.19,-.19,h-.03,.19,.19,h,'');box(k,-.165,-.165,h-.085,.165,.165,h-.03,'tb');for(const [a,b] of FOUR){beam(k,[a*.175,b*.175,0],[a*.15,b*.15,h-.03],.036,.036,'fk',[0,1,0])}for(const s of [-1,1]){box(k,-.15,s*.16-.012,.13,.15,s*.16+.012,.16,'lr');box(k,s*.16-.012,-.15,.13,s*.16+.012,.15,.16,'fk')}})
  else{k.use('paint',colour||'#cdc8ba',()=>{box(k,-.22,.0,h-.03,.22,.2,h,'');box(k,-.22,-.2,h*.5-.03,.22,.02,h*.5,'');for(const s of [-1,1]){box(k,s*.2-.015,.0,0,s*.2+.015,.19,h-.03,'tb');box(k,s*.2-.015,-.19,0,s*.2+.015,.0,h*.5-.03,'tbk')}});k.use('rubber','#474845',()=>{box(k,-.2,.012,h,.2,.188,h+.008);box(k,-.2,-.188,h*.5,.2,-.002,h*.5+.008)})}
 })
}
// Slatted bench w long, 1920s on; back:false for a plain one. colour of the wood; iron: legs of cast iron instead of wood. About 220 triangles, 120 plain.
export function bench(k,x,y,z,{deg=0,w=1.5,back=true,colour=TEAK,iron=false,...o}={}){
 stand(k,x,y,z,deg,3,o,()=>{const W=w/2,n=w>1.9?3:2;k.use('varnish',colour,()=>{for(let i=0;i<5;i++)box(k,-W,-.24+i*.094,.425-(i===0?.006:0)-.004*i,W,-.24+i*.094+.078,.45-(i===0?.006:0)-.004*i,'');if(back)for(let i=0;i<4;i++)beam(k,[-W,.262+i*.022,.53+i*.105],[W,.262+i*.022,.53+i*.105],.022,.08,'',[0,.21,1])})
  k.use(iron?'iron':'varnish',iron?'#3a413c':colour,()=>{for(let i=0;i<n;i++){const u=-W+.09+(w-.18)*i/(n-1);beam(k,[u,-.2,0],[u,-.19,.42],.045,.045,'fk',[0,1,0]);beam(k,[u,.25,0],[u,.19,.42],.045,.045,'fk',[0,1,0]);box(k,u-.02,-.23,.375,u+.02,.23,.42,'');if(back)beam(k,[u,.225,.4],[u,.345,.93],.042,.03,'f',[0,1,0]);if(back&&(!i||i===n-1)){box(k,u-.026,-.25,.62,u+.026,.29,.645,'');beam(k,[u,-.2,.43],[u,-.2,.62],.036,.036,'fk',[0,1,0])}}})
 })
}
// Low cane table with a shelf, 1910s-50s, r half across. tea: a pot and three cups. About 220 triangles, 590 with tea.
export function caneTable(k,x,y,z,{deg=0,r:R=.34,h=.6,tea=false,colour=CANE,...o}={}){
 stand(k,x,y,z,deg,40,o,r=>{const n=k.detail<.5?8:14;k.use('bamboo',colour,()=>{turned(k,[0,0,h-.03],UP,[[0,0],[R-.02,0],[R,.012],[R-.012,.03]],n);k.use('walltile',undefined,()=>k.face(Array.from({length:n},(_,i)=>{const a=i/n*2*PI;return [cos(a)*(R-.012),sin(a)*(R-.012),h]}),{uv:Array.from({length:n},(_,i)=>{const a=i/n*2*PI;return [cos(a)*R*6,sin(a)*R*6]})}));for(const [a,b] of FOUR)rod(k,[[a*R*.68,b*R*.68,0],[a*R*.5,b*R*.5,h*.5],[a*R*.62,b*R*.62,h-.025]],.0145,5,{ends:0});turned(k,[0,0,h*.36],UP,[[0,-.012],[R*.62,-.01],[R*.64,0],[R*.62,.01],[0,.01]],k.detail<.5?8:10)})
  if(tea)teaThings(k,r,h,R*.6)})
}
function teaThings(k,r,h,R){const t=r()*6;teapot(k,cos(t)*R*.25,sin(t)*R*.25,h,t+1,['#d6d2c7','#6c7f86','#7a5240'][floor(r()*3)]);k.fine(()=>{for(let i=0;i<3;i++){const a=t+1.4+i*1.75;cup(k,cos(a)*R*.95,sin(a)*R*.95,h)}},.5)}
// ---- washing, nursing and cleaning
// Enamelled wash stand, 1900s-50s: iron frame, basin with a blue rim, ewer on the shelf below, soap dish and towel. two: a pair of basins for the surgeon's hands. About 570 triangles, 810 with two.
export function washStand(k,x,y,z,{deg=0,two=false,towel=true,rim='#4f6478',...o}={}){
 stand(k,x,y,z,deg,4,o,r=>{const c0=r(),w=two?.44:.22,h=.74,B=two?[-.22,.22]:[0],n=k.detail<.5?8:12;k.use('iron','#cfcabd',()=>{for(const [a,b] of FOUR)rod(k,[[a*w,b*.2,0],[a*w,b*.2,h]],.011,5);rod(k,FOUR.map(([a,b])=>[a*w,b*.2,h-.01]),.009,4,{closed:true});box(k,-w,-.19,.2,w,.19,.212);for(const s of [-1,1])rod(k,[[s*w,.2,h],[s*w,.2,h+.24]],.009,4);rod(k,[[-w,.2,h+.24],[w,.2,h+.24]],.009,4,{ends:0})})
  for(const u of B){k.use('skin',WHITE,()=>turned(k,[u,0,h-.1],UP,[[0,0],[.07,0],[.14,.035],[.175,.105],[.195,.115],[.17,.108],[.13,.045],[.06,.022],[0,.02]],n));k.use('skin',rim,()=>turned(k,[u,0,h+.008],UP,[[.19,0],[.2,.007],[.186,.0045]],n))}
  jug(k,-w*.35+c0*.05,.02,.212,WHITE,1.35,c0*5);k.fine(()=>{k.use('skin','#c7c0a5',()=>soft(k,still,w-.1,.15,h+.0,w-.02,.2,h+.03,.01))},.5)
  if(towel)k.use('cloth',LINEN,()=>hangCloth(k,r,-w*.55,w*.35,.2,h+.249,.3,.24))
 })
}
// Cloth over a rail along x at depth y, its top at z: front hangs f down (towards -y), back b.
function hangCloth(k,r,x0,x1,y,z,f,b,q=.012){const o=r()*6,m=max(3,round((x1-x0)/.075)),tl=(r()-.5)*.03,G=[];for(const [d,v,w] of [[-q-.012,-f,1],[-q-.007,-f*.5,.7],[-q,-.012,.1],[0,.004,0],[q,-.012,.1],[q+.006,-b,1]])G.push(Array.from({length:m+1},(_,i)=>{const s=i/m;return [x0+(x1-x0)*s+tl*(v/f)*-1,y+d+(d<0?-1:1)*w*.011*(1+sin(i*2.2+o)),z+v+w*.008*sin(s*4+o)]}));skin(k,G,{both:.003})}
// Towels, sheets or cloths drying over a rail that runs from x to x+w at height z; y: depth of the rail, drop: how far they hang down, n: how many. The rail is not included.
// About 130 triangles for every cloth.
export function towels(k,x,z,w,{y=0,drop=.55,n=max(1,round(w/.62)),colours=[LINEN,'#d2cdbd','#a9b5b2','#c5b7a0'],thick=.02,...o}={}){
 fit(k,o,[x+w/2,y,z],r=>{let u=x+.03;const p=(w-.06)/n;for(let i=0;i<n;i++){const a=r(),b=r(),c=r(),d=r(),W=p*(.62+.3*a);k.use('cloth',colours[floor(b*b*colours.length)],()=>hangCloth(k,r,u+(p-W)*c,u+(p-W)*c+W,y,z+.004,drop*(.7+.5*d),drop*(.4+.5*a),thick));u+=p}})
}
// Dressing trolley. period before 1970: white iron with glass shelves, bottles, jars and a covered tray; later: stainless steel with drawers. About 930 triangles, 800 later.
export function trolley(k,x,y,z,{deg=0,period=1932,...o}={}){
 stand(k,x,y,z,deg,14,o,r=>{const c0=r(),c1=r(),c2=r(),old=period<1970,w=.36,d=.22,h=.84,m=old?'iron':'satin',c=old?'#cfcabd':'#b9bab4'
  k.use(m,c,()=>{for(const [a,b] of FOUR)rod(k,[[a*w,b*d,.07],[a*w,b*d,h]],.0115,5);rod(k,[[w,-d,h-.02],[w+.09,-d,h+.03],[w+.09,d,h+.03],[w,d,h-.02]],.01,5,{ends:0});for(const t of old?[.3,h-.05]:[.2,h-.05])for(const s of [-1,1]){rod(k,[[-w,s*d,t+.03],[w,s*d,t+.03]],.006,4,{ends:0});rod(k,[[s*w,-d,t+.03],[s*w,d,t+.03]],.006,4,{ends:0})}});for(const [a,b] of FOUR)castor(k,a*w,b*d,.035)
  k.use(old?'skin':'panel',old?'#9fb0aa':'#a3a5a1',()=>{for(const t of old?[.3,h-.05]:[.2,h-.05])box(k,-w+.012,-d+.012,t-.004,w-.012,d-.012,t+.006)})
  const T=h-.044,E=.306;if(!old)k.use('panel',['#a7b2b4','#b3a18f','#93a59a'][floor(c0*3)],()=>{box(k,-w+.02,-d+.015,.42,w-.02,d-.015,h-.052,'t');k.fine(()=>{for(let i=0;i<3;i++){box(k,-w+.03,-d+.004,.43+i*.118,w-.03,-d+.015,.538+i*.118,'k');k.use('satin',NICKEL,()=>box(k,-.09,-d-.01,.508+i*.118,.09,-d+.004,.518+i*.118,'k'))}})})
  bottle(k,-.27,.09,T,.2,.034,'#4c3524');bottle(k,-.19,.12,T,.17,.03,'#3f5547');bottle(k,-.12,.08+c0*.03,T,.2,.032,c1<.5?'#a9b6b0':'#4c3524');jar(k,.0,.1,T,.12,.045);jar(k,.1,.11,T,.1,.04)
  k.use('satin','#a4a5a0',()=>{box(k,-.1+c2*.04,-.16,T,.2+c2*.04,.0,T+.03,'t');turned(k,[-.24,-.08,T],UP,[[.04,0],[.075,.035],[.07,.035],[.036,.006],[0,.006]],8)});k.use('cloth',LINEN,()=>{soft(k,still,-.09+c2*.04,-.155,T+.02,.19+c2*.04,-.005,T+.045,.01);if(old)for(let i=0;i<3;i++)soft(k,still,-.2+i*.006,-.12,E+.001+i*.036,.1-i*.004,.12,E+.035+i*.036,.012)});if(old)k.use('skin',WHITE,()=>turned(k,[.23,0,E],UP,[[.05,0],[.085,.03],[.1,.075],[.094,.075],[.07,.02],[0,.012]],9))
 })
}
// Wheel about the x axis at c: tyre, rim, hub and wire spokes.
function wheel(k,c,R,{tyre='#2d2d2b',rim='#97968f',spokes=8,wide=.03}={}){const n=k.detail<.5?10:14,at=(q,i,u=0)=>{const a=i/n*2*PI;return [c[0]+u,c[1]+cos(a)*q,c[2]+sin(a)*q]};k.use('rubber',tyre,()=>turned(k,c,[1,0,0],[[R*.93,-wide/2],[R,-wide*.32],[R,wide*.32],[R*.93,wide/2]],n));k.use('satin',rim,()=>{for(const s of [-1,1])for(let i=0;i<n;i++){const q=[at(R*.93,i,s*wide/2),at(R*.93,i+1,s*wide/2),at(R*.86,i+1,s*wide*.3),at(R*.86,i,s*wide*.3)];k.face(s>0?q:q.reverse())}turned(k,c,[1,0,0],[[R*.86,wide*.3],[R*.86,-wide*.3]],n);turned(k,c,[1,0,0],[[0,-wide],[.03,-wide*.9],[.03,wide*.9],[0,wide]],6);k.fine(()=>{for(let i=0;i<spokes;i++){const a=i/spokes*PI,u=[cos(a)*R*.88,sin(a)*R*.88];beam(k,[c[0],c[1]-u[0],c[2]-u[1]],[c[0],c[1]+u[0],c[2]+u[1]],.004,.0055,'fk',[1,0,0])}})})}
// Wheelchair. period before 1945: wooden frame with cane seat and high back; to 1997: folding, chromed, green canvas; later: grey frame with dark nylon. folded blanket on the seat
// with rug:true. About 1050 triangles.
export function wheelchair(k,x,y,z,{deg=0,period=1955,rug=false,...o}={}){
 stand(k,x,y,z,deg,24,o,r=>{const c0=r(),age=period<1945?0:period<1998?1:2,W=.23,fr=['#5a4a3b','#b0afa9','#8d9294'][age],mt=['varnish','satin','satin'][age],cl=[CANE,'#59695b','#33393f'][age],hb=age?.92:1.18
  for(const s of [-1,1])wheel(k,[s*(W+.065),.1,.305],.305,{spokes:age?8:7,rim:age?'#aeada7':'#54473a',wide:age?.03:.034})
  k.use(mt,fr,()=>{for(const s of [-1,1]){const u=s*W,p=(q,e)=>age?rod(k,q,e,5):q.slice(1).forEach((b,i)=>beam(k,q[i],b,e*2.1,e*2.3,'',abs(b[2]-q[i][2])>abs(b[1]-q[i][1])?[0,1,0]:UP));p([[u,-.28,.16],[u,-.28,.66],[u,-.2,.7],[u,.2+.018/(hb-.52),.7]],.0115);p([[u,.2,.28],[u,.2,.52],[u,.3,hb],...(age?[[u,.4,hb-.01]]:[])],.0125);p([[u,-.28,.47],[u,.2,.47]],.0115);p([[u,-.28,.28],[u,.2,.3]],.0105);p([[u,-.28,.42],[u,-.36,.4],[u,-.46,.16]],.0105)}
   if(age)k.fine(()=>{for(const s of [-1,1])beam(k,[-s*W,-.02,.28],[s*W,-.02,.46],.02,.02,'')});else{beam(k,[-W,.3,hb],[W,.3,hb],.04,.05,'');beam(k,[-W,-.28,.46],[W,-.28,.46],.03,.04,'')}})
  k.use('panel',age?'#8d8f8b':'#5a4a3b',()=>{for(const s of [-1,1]){const P=tilt(s*.13,-.46,.15,-8);bx(k,P,-.09,-.09,-.008,.09,.07,.008,'')}});for(const s of [-1,1])k.use(age?'plastic':'varnish',age?'#33342f':'#5a4a3b',()=>soft(k,still,s*W-.028,-.2,.7,s*W+.028,.14,.728,.01,{base:true}));if(age)k.use('rubber','#2b2b29',()=>{for(const s of [-1,1])rod(k,[[s*W,.37,hb-.007],[s*W,.47,hb-.012]],.0155,5)})
  const cs=age?[[-W+.02,-.31],[W-.02,-.31]]:[[0,.42]];for(const [a,b] of cs){k.use('rubber','#2d2d2b',()=>turned(k,[a-.014,b,.085],[1,0,0],[[0,0],[.085,0],[.085,.028],[0,.028]],k.detail<.5?7:10));k.use(mt==='varnish'?'iron':mt,mt==='varnish'?'#3c3b37':fr,()=>{for(const s of [-1,1])box(k,a+s*.024-.004,b-.012,.08,a+s*.024+.004,b+.012,.2,'b');if(!age)rod(k,[[0,.42,.2],[0,.3,.3],[0,.2,.3]],.013,5)})}
  k.use(age?'cloth':'bamboo',cl,()=>{const w=age?0:7,S=[[-.29,.475],[-.05,.455],[.19,.475]];skin(k,S.map(([a,b])=>[-W,0,W].map(u=>[u,a,b+(u?0:-.018)])),{both:.008,weave:w});const n=[[.2,.5],[.245,.7],[.3,hb-.03]];skin(k,n.map(([a,b])=>[-W,0,W].map(u=>[u,a+(u?0:.022),b])),{both:.008,weave:w})})
  if(rug)k.use('cloth',BLANKETS[floor(c0*5)],()=>{soft(k,still,-.18,-.24,.47,.18,.12,.515,.018);soft(k,still,-.175,-.23,.515,.17,.11,.55,.018)})
 })
}
// Wicker laundry basket: w x d at the rim, h high; linen heaped in it, or a lid (lid:true). About 570 triangles, 450 with a lid.
export function basket(k,x,y,z,{deg=0,w=.62,d=.42,h=.46,linen=true,lid=false,colour='#8f7d5f',...o}={}){
 stand(k,x,y,z,deg,20,o,r=>{const n=k.detail<.5?10:16,e=r()*6,ring=(q,t)=>Array.from({length:n+1},(_,i)=>{const a=(i%n)/n*2*PI,c=cos(a),s=sin(a),f=(abs(c)**3.2+abs(s)**3.2)**(-1/3.2);return [c*f*w/2*q,s*f*d/2*q,t]});k.use('bamboo',colour,()=>{skin(k,[ring(.8,0),ring(.9,h*.45),ring(.98,h)],{ring:true,weave:5});if(!lid){skin(k,[ring(.95,h),ring(.87,h*.45)],{ring:true,weave:5})}rod(k,ring(.985,h).slice(0,n),.013,4,{closed:true});k.fine(()=>{rod(k,ring(.885,h*.38).slice(0,n),.009,3,{closed:true});for(const s of [-1,1])rod(k,[[s*w*.49,-.07,h],[s*w*.53,-.05,h+.05],[s*w*.53,.05,h+.05],[s*w*.49,.07,h]],.009,4,{ends:0})},.5)
   if(lid){skin(k,[ring(1.045,h-.004),ring(1.045,h+.03),ring(.97,h+.055),ring(.5,h+.08)],{ring:true,weave:5});k.use('walltile',undefined,()=>k.face(ring(.5,h+.08).slice(0,n),{uv:ring(.5,0).slice(0,n).map(q=>[q[0]*5,q[1]*5])}))}})
  if(linen&&!lid)k.use('cloth',LINEN,()=>{const f=(q,t,a)=>ring(q,t).map((p,i)=>[p[0]*(1+a*sin(i*1.9+e)),p[1]*(1+a*sin(i*2.3+e)),p[2]+.035*sin((i%n)*2.4+e)*(q<.1?0:q<.3?.35:q<.9?1:.2)]);const G=[f(.9,h*.8,0),f(.84,h+.02,.05),f(.55,h+.075,.1),f(.25,h+.1,.1),f(.04,h+.1,0)];for(const q of G)q[n]=q[0];skin(k,G,{ring:true});k.face(G[4].slice(0,n))
   const u=.05*sin(e*7),R=d*.4925;skin(k,[[-R-.022,-.13],[-R-.024,0],[-R-.004,.0245],[-R+.035,.033],[-R+.1,.085]].map(([b,t],j)=>[-1,-.5,0,.5,1].map((c,i)=>[u+c*(.1+.01*j),b+(j?0:.01*(i%2*2-1.3)),h+t+(j?0:.02*sin(i*2+e))])),{both:.004})}) // one piece hangs over the rim
 })
}
// Zinc bucket with a mop standing in it; the mop leans back (+y) against a wall about .35 behind; mop:false leaves it out. About 250 triangles.
export function bucketMop(k,x,y,z,{deg=0,mop=true,colour='#888c89',...o}={}){
 stand(k,x,y,z,deg,20,o,r=>{const c0=r(),n=k.detail<.5?8:12,l=(c0-.5)*.2;k.use('panel',colour,()=>{turned(k,[0,0,0],UP,[[.1,0],[.105,.02],[.145,.265],[.152,.27],[.152,.28],[.14,.275],[.12,.12],[0,.115]],n);k.fine(()=>rod(k,[[-.15,0,.25],[-.13,-.1,.21],[0,-.155,.19],[.13,-.1,.21],[.15,0,.25]],.0045,4,{ends:0}),.5)})
  if(mop){const a=[.02,-.03,.16],b=[.03+l,.34,1.36];k.use('varnish','#8a7a62',()=>rod(k,[a,b],.0125,6));k.use('cloth','#aca48f',()=>{const m=10,R=(q,t,f)=>Array.from({length:m+1},(_,i)=>{const e=(i%m)/m*2*PI,w=q*(1+f*((i%m)&1?1:-1));return [.022+l*.03+cos(e)*w,-.01+sin(e)*w,t+f*.06*sin((i%m)*2.1)]});skin(k,[R(.1,.17,.22),R(.075,.25,.12),R(.025,.33,0)],{ring:true})})}
 })
}
// Broom leaning back (+y) against a wall about .3 behind its head: the grass broom of a Chinese household, or a hard-wearing push broom after 1950 (period). About 60 triangles.
export function broom(k,x,y,z,{deg=0,period=1932,...o}={}){
 stand(k,x,y,z,deg,20,o,r=>{const l=(r()-.5)*.2,b=[l,.3,1.3];if(period<1950){k.use('bamboo','#94825f',()=>rod(k,[[0,0,.38],b],.0115,6));k.use('bamboo','#80704f',()=>{const R=(w,d,t)=>[[-w,-d,t],[-w*.4,-d*1.3,t],[w*.4,-d*1.3,t],[w,-d,t],[w,d,t],[0,d*1.3,t],[-w,d,t],[-w,-d,t]];skin(k,[R(.17,.035,0),R(.1,.035,.22),R(.025,.022,.44)],{ring:true,weave:[9,.3]})});k.use('cloth','#6d4338',()=>rod(k,[[0,.0,.36],[.003,.003,.41]],.034,6,{ends:0}))}
  else{k.use('varnish','#8a7760',()=>{rod(k,[[0,.02,.09],b],.0125,6);box(k,-.17,-.03,.07,.17,.03,.105,'')});k.use('cloth','#46423a',()=>{for(const s of [0,1])k.face(s?[[.17,.028,.07],[-.17,.028,.07],[-.185,.045,0],[.185,.045,0]].reverse():[[-.185,-.045,0],[.185,-.045,0],[.17,-.028,.07],[-.17,-.028,.07]]);for(const s of [-1,1]){const q=[[s*.17,-.028,.07],[s*.185,-.045,0],[s*.185,.045,0],[s*.17,.028,.07]];k.face(s>0?q:q.reverse())}})}
 })
}
// Spittoon, 1900s-50s: white enamel with a blue rim, or brass. About 250 triangles.
export function spittoon(k,x,y,z,{brass=false,...o}={}){stand(k,x,y,z,0,360,o,()=>{const n=k.detail<.5?8:12;k.use(brass?'satin':'skin',brass?'#8c7850':WHITE,()=>turned(k,[0,0,0],UP,[[.08,0],[.085,.015],[.125,.07],[.115,.13],[.062,.165],[.07,.185],[.135,.225],[.13,.23],[.055,.18],[0,.12]],n));if(!brass)k.use('skin','#4f6478',()=>turned(k,[0,0,.2205],UP,[[.1335,0],[.1405,.007],[.126,.0068]],n))})}
// Blade of a leaf from p towards the angle a (radians), l long and w wide, rising at e and bending over by b.
function blade(k,p,a,l,w,e,b,both=.0015){const m=k.detail<.5?3:5,c=cos(a),s=sin(a),G=[];let q=[0,0],t=e;for(let i=0;i<=m;i++){const f=i/m,h=w/2*[.22,.8,1,.88,.52,.03][round(f*5)];G.push([[p[0]+c*q[0]+s*h,p[1]+s*q[0]-c*h,p[2]+q[1]+h*.25],[p[0]+c*q[0]-s*h,p[1]+s*q[0]+c*h,p[2]+q[1]+h*.25]]);const d=l/m;q=[q[0]+cos(t)*d,q[1]+sin(t)*d];t-=b/m*(.5+f)}skin(k,G,{both})}
const GLAZE=['#465e50','#4b5b68','#655042','#8b887a','#75594a']
// Plant in a glazed pot, h high in all. kind 'aspidistra' broad dark leaves, 'palm' feathered fronds, 'fern' arching fronds, 'rubber' stiff leaves on stems.
// stand: height of a wooden plant stand under it, colour of the pot. About 680 triangles, 920 for a palm.
export function potPlant(k,x,y,z,{h=.75,kind='aspidistra',colour,stand:st=0,...o}={}){
 stand(k,x,y,z,0,360,o,r=>{const c0=r(),c1=r(),q=min(1.25,max(.5,h/.8)),n=k.detail<.5?8:12,z0=st,zr=z0+.235*q,l=h-.235*q
  if(st)k.use('varnish','#483b30',()=>{turned(k,[0,0,st-.03],UP,[[.15*q,0],[.17*q,.012],[.17*q,.03],[0,.03]],8);for(const [a,b] of FOUR)rod(k,[[a*.12*q,b*.12*q,0],[a*.085*q,b*.085*q,st*.55],[a*.105*q,b*.105*q,st-.03]],.012,4,{ends:0});box(k,-.09*q,-.09*q,st*.3,.09*q,.09*q,st*.3+.015,'')})
  k.use('skin',colour||GLAZE[floor(c0*5)],()=>turned(k,[0,0,z0],UP,[[.095,0],[.11,.012],[.158,.09],[.172,.165],[.15,.222],[.166,.234],[.166,.252],[.146,.252],[.138,.215]].map(([a,b])=>[a*q,b*q]),n));k.use('ground','#43382b',()=>k.face(Array.from({length:8},(_,i)=>{const a=i*PI/4;return [cos(a)*.142*q,sin(a)*.142*q,z0+.225*q]})))
  const greens=kind==='palm'?['#55683f','#4a5c39','#66764a']:kind==='fern'?['#5f7343','#6d7f4c','#516639']:['#3f5338','#4a5f3c','#37492f'],leafy=(i,fn)=>k.use('skin',greens[i%3],fn)
  if(kind==='palm'){for(let i=0;i<8;i++){const a=i*2.4+r()*.5,e=(80-i*6+r()*8)*RAD,L=l*(1.02-.03*i)*(.85+.25*r()),b=1+r()*.6,m=k.detail<.5?9:14,Q=[];let p=[cos(a)*.02,sin(a)*.02,zr],t=e;for(let j=0;j<=m;j++){Q.push([p,t]);p=[p[0]+cos(a)*cos(t)*L/m,p[1]+sin(a)*cos(t)*L/m,p[2]+sin(t)*L/m];t-=b/m*(.4+j/m)}leafy(i,()=>{{const S=Q.filter((_,j)=>!(j&1)||j===m);rod(k,S.map(v=>v[0]),S.map((_,j)=>.006*(1-j/S.length)+.0016),3,{ends:0})};for(let j=m>>2;j<=m;j++)for(const s of [-1,1]){const [v,u]=Q[j],q0=j/m,w=L*.34*(1-abs(q0-.55)*1.2)*(1+.14*sin(j*2.7+i)),g=a+s*(1.08-.75*q0),e=.017*(m<10?1.5:1),f=[cos(a)*cos(u)*e,sin(a)*cos(u)*e,sin(u)*e],P0=sub(v,f),P1=v.map((c,i)=>c+f[i]),P2=[v[0]+cos(g)*w,v[1]+sin(g)*w,v[2]-(.3+.16*sin(j*1.9+i*2))*w+.3*w*sin(u)],q=s<0?[P0,P2,P1]:[P1,P2,P0];k.face(q);k.face([...q].reverse())}})}}
  else if(kind==='rubber'){for(let i=0;i<3;i++){const a=i*2.1+c1*6,t=[cos(a)*.1*q,sin(a)*.1*q,zr+l*(.98-.2*i)];k.use('bark','#5a4a38',()=>rod(k,[[cos(a)*.03,sin(a)*.03,zr],mixed([0,0,zr],t,.5),t],[.009,.007,.004],4,{ends:0}));for(let j=0;j<7;j++){const u=.25+.75*j/6,p=mixed([cos(a)*.03,sin(a)*.03,zr],t,u);leafy(i+j,()=>blade(k,p,a+j*2.4+r(),l*.3*(1.1-.35*u),.09*q,.35+.8*u+.2*r(),.9))}}}
  else{const m=kind==='fern'?26:24;for(let i=0;i<m;i++){const f=i/m,a=i*2.4+r()*.6,g=r(),e=(kind==='fern'?80-f*60:86-f*36)*RAD,L=l*(kind==='fern'?1.25:1.15)*(.72+.36*g)*(1-f*.12),p=[cos(a)*.05*q*f,sin(a)*.05*q*f,zr];leafy(i,()=>blade(k,p,a,L,kind==='fern'?.05*q:.088*q,e,kind==='fern'?2.1+g*.6:.75+.75*g))}}
 })
}
// ================================================================ on the walls
// Clock on the wall with its middle at (x,z), d across, showing about time (hours). kind 'case': varnished drop-dial with a pendulum window, 1900s-40s; 'round': plain, 1930s on.
// About 130 triangles.
export function wallClock(k,x,z,{d=.34,time=10.2,kind='round',y=0,colour,...o}={}){
 fit(k,o,[x,y,z],()=>{const R=d/2,n=k.detail<.5?10:16,old=kind==='case',P=(u,v,e)=>[x+u,y-e,z+v];k.use(old?'varnish':'satin',colour||(old?'#4f4136':'#5d605e'),()=>{turned(k,[x,y,z],[0,-1,0],old?[[R*1.18,0],[R*1.2,.03],[R*1.08,.06],[R*.94,.05]]:[[R,0],[R,.035],[R*.93,.042],[R*.92,.03]],old?8:n);if(old){box(k,x-R*.62,y-.07,z-R*2.1,x+R*.62,y,z-R*.8,'kt');k.use('flat','#2b2822',()=>k.face([P(-R*.42,-R*1.9,.077),P(R*.42,-R*1.9,.077),P(R*.42,-R*1.25,.077),P(-R*.42,-R*1.25,.077)]));k.use('satin',BRASS,()=>turned(k,[x+R*.12,y-.08,z-R*1.6],[0,-1,0],[[R*.16,0],[0,.005]],8))}})
  k.use('skin','#ddd9cb',()=>k.face(Array.from({length:n},(_,i)=>{const a=i/n*2*PI;return P(cos(a)*R*.95,sin(a)*R*.95,old?.052:.031)})));const e=old?.0545:.0335,hand=(a,l,w,f)=>{const c=sin(a),s=cos(a);k.face([P(-s*w-c*l*.18,c*w-s*l*.18,f),P(s*w-c*l*.18,-c*w-s*l*.18,f),P(c*l+s*w*.5,s*l-c*w*.5,f),P(c*l-s*w*.5,s*l+c*w*.5,f)])}
  k.use('flat','#23221f',()=>k.fine(()=>{for(let i=0;i<12;i++){const a=i*30*RAD,c=sin(a),s=cos(a),w=i%3?.006:.011,p=(q,u)=>P(c*q+s*u,s*q-c*u,e);k.face([p(R*.72,-w*R*3),p(R*.72,w*R*3),p(R*.86,w*R*3),p(R*.86,-w*R*3)])}hand(time/12*2*PI,R*.5,R*.055,e+.003);hand(time*2*PI,R*.76,R*.038,e+.006)}))})
}
// Framed picture or notice, lower left corner at (x,z). kind 'photo', 'landscape', 'notice'. About 40 triangles.
export function picture(k,x,z,{w=.5,h=.38,y=0,kind='landscape',colour='#51453a',...o}={}){
 fit(k,o,[x+w/2,y,z],r=>{const c0=r(),c1=r(),R=[x,z,x+w,z+h,y-.022],f=min(.035,w*.08),I=inset(R,f),M=inset(I,kind==='notice'?0:min(.05,w*.1),y-.014);k.use('varnish',colour,()=>{band(k,still,R,I);band(k,still,I,deep(I,y-.014));band(k,still,R,deep(R,y),true)});if(kind!=='notice')k.use('cloth','#d2cdbd',()=>band(k,still,deep(I,y-.014),M))
  const [a,b,c,d]=M,t=b+(d-b)*(.32+.2*c0),q=(p,e,g,v)=>k.use('flat',v,()=>plane(k,still,[a,p,c,e,y-.014-g]));if(kind==='notice'){q(b,d,0,'#d6d1bf');k.fine(()=>k.use('flat','#5b564b',()=>{for(let i=0;i<6;i++){const v=d-(d-b)*(.14+i*.125);k.face([[a+(c-a)*.1,y-.0195,v],[a+(c-a)*(i?(.6+.3*((c1*7+i*.37)%1)):.9),y-.0195,v],[a+(c-a)*(i?(.6+.3*((c1*7+i*.37)%1)):.9),y-.0195,v+(i?.007:.018)],[a+(c-a)*.1,y-.0195,v+(i?.007:.018)]])}}),.5)}
  else if(kind==='photo'){q(b,d,0,'#6f665a');k.use('flat','#a99d89',()=>k.face([[a+(c-a)*.25,y-.0195,b],[a+(c-a)*.75,y-.0195,b],[a+(c-a)*.66,y-.0195,b+(d-b)*.62],[a+(c-a)*.5,y-.0195,b+(d-b)*.8],[a+(c-a)*.36,y-.0195,b+(d-b)*.62]]))}
  else{q(t,d,0,'#a3aaa6');q(b,t,0,'#6d745f');k.use('flat','#7d877f',()=>k.face([[c,y-.0195,t],[a+(c-a)*(.55+.2*c1),y-.0195,t+(d-t)*.5],[a+(c-a)*(.2+.2*c1),y-.0195,t+(d-t)*.22],[a,y-.0195,t]]))}})
}
// Ward board, lower left corner at (x,z): black board in a wooden frame with ruled columns, chalk notes and a ledge; from 1985 on (period) a white one. About 150 triangles.
export function blackboard(k,x,z,{w=1.3,h=.9,y=0,period=1932,...o}={}){
 fit(k,o,[x+w/2,y,z],r=>{const late=period>=1985,R=[x,z,x+w,z+h,y-.03],I=inset(R,.045);k.use(late?'satin':'varnish',late?'#b3b2ab':'#5c4e42',()=>{band(k,still,R,I);band(k,still,I,deep(I,y-.016));band(k,still,R,deep(R,y),true);box(k,x+.02,y-.085,z-.012,x+w-.02,y-.03,z+.006,'k')});k.use(late?'panel':'flat',late?'#d3d3cc':'#2c332f',()=>plane(k,still,deep(I,y-.016)))
  const W=I[2]-I[0],H=I[3]-I[1],L=[],Q=[];for(let i=0;i<7;i++)for(let j=0;j<4;j++)Q.push([r(),r()]);k.fine(()=>{k.use('flat',late?'#8b9294':'#8f938c',()=>{for(const c of [.2,.52,.78])k.face([[I[0]+W*c-.002,y-.0225,I[1]+.03],[I[0]+W*c+.002,y-.0225,I[1]+.03],[I[0]+W*c+.002,y-.0225,I[3]-.03],[I[0]+W*c-.002,y-.0225,I[3]-.03]]);k.face([[I[0]+.03,y-.0225,I[3]-H*.15],[I[2]-.03,y-.0225,I[3]-H*.15],[I[2]-.03,y-.0225,I[3]-H*.15+.004],[I[0]+.03,y-.0225,I[3]-H*.15+.004]])})
   Q.forEach(([a,b],n)=>{const i=floor(n/4),j=n%4;if(a<.18)return;const u=I[0]+W*[.03,.23,.55,.81][j],v=I[3]-H*(.1+i*.125),l=W*[.14,.24,.18,.15][j]*(.5+.5*b);k.use('flat',late?(j===3?'#8a4a42':'#3f5570'):j===3&&b<.4?'#b99a63':'#b7b9b0',()=>{for(const [p,q] of [[0,.42],[.5,1]])k.face([[u+l*p,y-.0225,v-.012+.008*a],[u+l*q,y-.0225,v-.008],[u+l*q,y-.0225,v+.004+.006*b],[u+l*p,y-.0225,v+.003]])})})},.5);k.use('cloth','#8a7f6b',()=>box(k,x+w*.7,y-.075,z+.006,x+w*.7+.13,y-.04,z+.045));L.length=0})
}
// ---- rooms on the ground floor
// Steel or wooden cabinet, w x d x h: 'file' with drawers, 'glass' white instrument cabinet of the wards with glazed doors and bottles, 'cupboard' plain doors. About 140, 830 and 110 triangles.
export function cabinet(k,x,y,z,{deg=0,kind='file',w=kind==='file'?.46:.8,d=kind==='file'?.6:.36,h=kind==='file'?1.32:1.7,colour,...o}={}){
 stand(k,x,y,z,deg,2,o,r=>{const c=colour||(kind==='glass'?'#cfcabd':kind==='file'?'#8a938c':'#8b765c'),W=w/2,D=d/2,mt=kind==='cupboard'?'varnish':'iron',e=r();if(kind!=='glass'){k.use(mt,c,()=>{box(k,-W,-D,.04,W,D,h,'');box(k,-W+.03,-D+.03,0,W-.03,D,.04,'tb');if(kind==='file'){const n=round(h/.33),p=(h-.07)/n;for(let i=0;i<n;i++){const v=.055+i*p;box(k,-W+.012,-D-.014,v,W-.012,-D,v+p-.012,'k');k.fine(()=>k.use('satin',NICKEL,()=>{box(k,-.06,-D-.032,v+p*.62,.06,-D-.014,v+p*.62+.014,'k');box(k,-.045,-D-.018,v+p*.74,.045,-D-.014,v+p*.86,'k')}))}}else for(const s of [-1,1]){const R=s<0?[-W+.012,.07,-.003,h-.03,-D-.016]:[.003,.07,W-.012,h-.03,-D-.016],I=inset(R,.06);band(k,still,R,I);band(k,still,I,deep(I,-D-.006));plane(k,still,deep(I,-D-.006));band(k,still,R,deep(R,-D),true);k.fine(()=>k.use('satin',BRASS,()=>turned(k,[s*.03,-D-.016,h*.52],[0,-1,0],[[.007,0],[.013,.014],[0,.022]],6)))}})
   return}
  const lo=.16;k.use('iron',c,()=>{for(const [a,b] of FOUR)box(k,a*(W-.02)-.018,b*(D-.02)-.018,0,a*(W-.02)+.018,b*(D-.02)+.018,lo,'tb');box(k,-W,-D,lo,W,D,lo+.03,'');box(k,-W,-D,h-.04,W,D,h,'');box(k,-W,D-.015,lo+.03,W,D,h-.04,'tb');for(const s of [-1,1]){box(k,s*W-(s>0?.02:0),-D,lo+.03,s*W+(s<0?.02:0),D,h-.04,'tb');const R=s<0?[-W+.02,lo+.03,-.002,h-.04,-D-.006]:[.002,lo+.03,W-.02,h-.04,-D-.006];const I=inset(R,.03);band(k,still,R,I);band(k,still,I,deep(I,-D+.012));band(k,still,R,deep(R,-D+.012),true)}for(let i=1;i<4;i++)box(k,-W+.02,-D+.02,lo+(h-lo)*i/4,W-.02,D-.015,lo+(h-lo)*i/4+.01,'k')});k.fine(()=>{for(let i=1;i<4;i++)for(let j=0;j<5;j++){const q=(e*9.7+i*3.1+j*1.7)%1,u=-W+.1+j*(w-.2)/4,t=lo+(h-lo)*i/4+.01;q<.5?bottle(k,u,.02,t,.13+q*.16,.03,['#4c3524','#a9b6b0','#3f5547'][j%3],5):q<.8?jar(k,u,.03,t,.12,.04,6):0}},.5);k.use('cloth',LINEN,()=>{for(const s of [-1,1])soft(k,still,s*W*.5-.13,-.1,lo+.03,s*W*.5+.13,.1,lo+.15+s*.03,.02)})
 })
}
// Curtain in pleats on a rod from x0 to x1 at height z, down to z0; open 0-1: share that is drawn aside, side 'both' 'left' 'right'. y: depth of the rod. About 110 triangles a metre when shut.
export function curtain(k,x0,x1,z,z0,{y=0,open=.6,side='both',colour='#c9c3b1',...o}={}){
 fit(k,o,[(x0+x1)/2,y,z],r=>{const w=x1-x0,c=max(.12,1-open);k.use('satin',BRASS,()=>rod(k,[[x0-.05,y,z],[x1+.05,y,z]],.009,5));k.use('cloth',colour,()=>{const q=side==='both'?w/2*c:w*c,p=min(16,8/c**.6);if(side!=='right')drape(k,r,[x0,y,z-.012],[x0+q,y,z-.012],z0,{pleats:p,depth:.03});if(side!=='left')drape(k,r,[x1-q,y,z-.012],[x1,y,z-.012],z0,{pleats:p,depth:.03})})})
}
// Bamboo blind of a verandah between x0 and x1, 1910s-60s: a roll under the beam at z1 that is let down to z0 (z0 near z1 leaves it rolled up). flare pushes its foot outwards. About 12 triangles
// for every .1 m.
export function bambooBlind(k,x0,x1,z1,z0=z1-.2,{y=.1,flare=0,colour='#827555',...o}={}){
 fit(k,o,[(x0+x1)/2,y,z1],r=>{const h=z1-z0,R=max(.035,.095-.028*h),e=r();k.use('bamboo',colour,()=>{turned(k,[x0,y,z0+R],[1,0,0],[[0,0],[R,0],[R,x1-x0],[0,x1-x0]],k.detail<.5?6:9);if(h>R*2+.05){const n=max(2,round((h-R)/(k.detail<.5?.2:.1))),at=t=>[y-flare*t*t-R*.4,z1-(h-R)*t],G=[];for(let i=n;i>=0;i--){const [a,b]=at(i/n);G.push([x0,x0+(x1-x0)*.33,x0+(x1-x0)*.67,x1].map((u,q)=>[u,a+.006*sin(i*1.3+q*2+e*6),b]))}skin(k,G,{both:.006,weave:[.5,4]})}});k.use('cloth','#6f6248',()=>k.fine(()=>{for(const q of [.14,.5,.86]){const u=x0+(x1-x0)*q;rod(k,[[u,y-R*1.02-flare,z0+R],[u,y-R-flare*.3,(z0+z1)/2],[u,y-.02,z1]],.006,4,{ends:0})}},.5))})
}
