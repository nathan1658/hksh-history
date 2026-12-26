// What the site might look like after 2022, up to 2100: an idea drawn for this page, not a plan of the hospital (src/future.js has the texts and the
// grounds for it). It is published as a file of its own and fetched only when somebody asks for those years, so it may import nothing: all that
// it draws with is handed to it, and what it changes in the parts that stand already it changes only while p lies beyond 8.
//
// The rules it keeps: the Central Block of 1932, the street wall, the temple and the outline of the tower stay; new floors stand on ground the
// hospital has already built on, at least 27 m behind the line of the lot along Wong Nai Chung Road above the second storey, and end below 80.9 m here (89 mPD).
const PI=Math.PI,{sin,cos,min,max,abs,hypot,round,ceil,atan2,sqrt}=Math
const AT=k=>8+.18*k,DUR=[.035,.165] // the stops, as in src/future.js, and the share of the way to each in which it is built
const WHITE='#ebe8de',SHELL='#d9d6cb',GREEN='#b7cbbd',WOOD='#a87a4c',STEEL='#dfe2df',DARK='#3d4644',PAVE='#cbc3b2',SOIL='#5b4b39',CELL='#1d3048'
const work=k=>[AT(k-1)+DUR[0],AT(k-1)+DUR[1]],ZN=[7.14,12.4,17.7,21.6,25.5,29.4,33.3,37.2,41.1,45,48.9,52.8],ZS=[42.4,46.3,50.2,54.1,58,61.9,65.8,69.7,73.6,77.5]

export async function build(ctx){
 const {engine,Kit,site,stage,rng,breathe,detail=1}=ctx,R=rng(2100),all=[],plants=[],people=[],lights=[],blocks=[],inside=site.inside
 // One kit for everything that comes, and perhaps goes again, together.
 const made=(name,seed,k,fn,{style='grow',out=0,birth}={})=>{
  const kit=new Kit({name:'future '+name,seed,detail,style,birth});fn(kit);const b=kit.build(engine,{probe:true});b.set(0)
  const w=work(k),o=out?work(out):null;all.push([b,w,o]);for(const l of kit.lights)lights.push({...l,from:w[1],to:o?o[0]:9});return breathe()
 }
 const plant=(kind,x,y,z,k,o={})=>{const w=work(k),d=.02+.025*R();plants.push({kind,x,y,z,s:1,rot:R.range(0,360),far:1200,...o,from:w[1]-d,to:o.out?work(o.out)[0]+d:99})}
 const person=(kind,x,y,z,face,k,o={})=>people.push({kind,x,y,z,face,from:work(k)[1]+.002,to:o.out?work(o.out)[0]:9,...o})

 // ---- pieces the phases share
 // Outline with rounded corners, counter-clockwise; r may be given for each corner (front left, front right, back right, back left)
 const soft=(x0,y0,x1,y1,r=2,n=4)=>{const q=Array.isArray(r)?r:[r,r,r,r],o=[];for(const [i,cx,cy,sx,sy] of [[0,x0,y0,1,1],[1,x1,y0,-1,1],[2,x1,y1,-1,-1],[3,x0,y1,1,-1]]){const e=q[i];if(e<.05){o.push([cx,cy]);continue}for(let j=0;j<=n;j++){const a=PI*(1+i/2+j/n/2);o.push([cx+sx*e+e*cos(a),cy+sy*e+e*sin(a)])}}return o}
 const grown=(ring,d)=>{const n=ring.length;return ring.map((p,i)=>{const a=ring[(i+n-1)%n],b=ring[(i+1)%n],u=[p[1]-a[1],a[0]-p[0]],v=[b[1]-p[1],p[0]-b[0]],l=hypot(...u)||1,m=hypot(...v)||1,x=u[0]/l+v[0]/m,y=u[1]/l+v[1]/m,h=x*x+y*y||1,k=2*d/h;return [p[0]+x*k,p[1]+y*k]})}
 // One storey: a white band that hides the slab and holds planting, glass from the band to the ceiling, uprights of wood that stand closer where the sun comes in low.
 const storey=(k,ring,z,h,birth,{blind=[],fins=1,glass='ward',tint='#dbe7e3',band=.42}={})=>k.piece({birth},()=>{
  k.use('concrete','#cfccc1',()=>k.prism(ring,z-.36,z,{bottom:true}))
  k.stained(.35,()=>k.use('paintwall',WHITE,()=>k.sweep([[-.05,-.42],[.5,-.42],[.56,-.36],[.56,band],[.44,band],[.44,band-.16],[-.05,band-.16]],ring,z,{closed:true})),.1)
  ring.forEach((a,i)=>{const b=ring[(i+1)%ring.length];k.side(...a,...b,z,L=>{
   if(L<.05)return;const top=h-.42
   if(blind.some(f=>f((a[0]+b[0])/2,(a[1]+b[1])/2,atan2(b[1]-a[1],b[0]-a[0])))){k.use('paintwall',SHELL,()=>k.wall(0,0,L,h-.3,L>5?Array.from({length:Math.floor(L/5)},(_,j)=>({x:1.4+j*5,z:1.1,w:1.1,h:1.5})):[],{y:.05,depth:.2}));if(L>5)for(let j=0;j<Math.floor(L/5);j++)k.window(1.4+j*5,1.1,1.1,1.5,{y:.17,cols:1,rows:1,mat:'alu',colour:'#8b918e',type:'ward',sill:0});return}
   const n=max(1,round(L/4.2)),w=L/n
   for(let j=0;j<n;j++){const s=k.rand(),u=k.behind(j*w,w,0,glass),m=w>2?3:1;for(let q=0;q<m;q++)k.glass(j*w+w*q/m,band-.16,j*w+w*(q+1)/m,top,{y:.1,type:glass,tint,seed:s,...u})}
   k.use('alu','#a5aba7',()=>k.fine(()=>{for(let j=0;j<=n*3;j++){if(w<=2&&j%3)continue;k.box(j*w/3-.025,.05,band-.16,j*w/3+.025,.12,top,'kbt')}k.box(0,.05,top-.05,L,.13,top,'k')}))
   if(fins)k.use('varnish',WOOD,()=>{for(let j=0;j<=round(L/.7);j++){const x=j*L/round(L/.7),v=sin(x*1.7+z*.9+a[0])+.6*sin(x*.63-z*.4);if(w>2&&v*fins>.35)k.box(x-.03,-.4,band-.02,x+.03,-.24,top+.02,'b')}})
  })})
 })
 // Finished roof one can walk on: paving, a planted edge all round, beds
 const terrace=(k,ring,z,birth,{rail=true}={})=>k.piece({birth},()=>{
  k.use('concrete','#cfccc1',()=>k.prism(ring,z-.4,z-.02,{bottom:true}));k.use('paver',PAVE,()=>k.prism(grown(ring,-.1),z-.03,z+.02))
  k.use('paintwall',WHITE,()=>k.sweep([[-.05,-.42],[.56,-.42],[.6,-.36],[.6,.55],[.5,.55],[.5,.4],[-.5,.4],[-.5,.55],[-.62,.55],[-.62,0]],ring,z,{closed:true}));k.use('ground',SOIL,()=>k.sweep([[.5,.42],[-.5,.42]],ring,z,{closed:true}))
  if(rail)grown(ring,-.72).forEach((a,i,q)=>{const b=q[(i+1)%q.length];if(hypot(a[0]-b[0],a[1]-b[1])>.3)k.side(...a,...b,z,L=>k.use('alu','#b9beba',()=>k.rail(0,L,0,{h:1.1,kind:'glass',t:.04})))})
 })
 const along=(ring,step,fn,open)=>ring.forEach((a,i)=>{if(open&&i===ring.length-1)return;const b=ring[(i+1)%ring.length],L=hypot(b[0]-a[0],b[1]-a[1]),n=max(1,round(L/step));if(L<.2)return;for(let j=0;j<n;j++){const t=(j+.5)/n;fn(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,atan2(b[1]-a[1],b[0]-a[0])*180/PI,L)}})
 // Green that fills the planted edge and hangs over it here and there
 const fringe=(ring,z,k,open)=>along(ring,1.05,(x,y,a)=>{const q=R();if(q<.16)return;plant(q<.62?'hedge':q<.8?'fern':'shrub',x,y,z+.4,k,{s:q<.62?.7:.62,rot:a+(q<.62?0:R.range(0,360))});if(q>.55)plant('creeper',x+.64*cos((a-90)*PI/180),y+.64*sin((a-90)*PI/180),z-.5-.35*R(),k,{s:.42,rot:a})},open)
 const bed=(k,x0,y0,x1,y1,z,h=.5,birth)=>k.piece({birth},()=>{const r=soft(x0,y0,x1,y1,min(.7,(x1-x0)/3,(y1-y0)/3),3);k.use('limewash','#dcd8cc',()=>k.sweep([[0,0],[0,h],[-.16,h],[-.16,h-.12]],r,z,{closed:true}));k.use('ground',SOIL,()=>k.prism(grown(r,-.12),z,z+h-.1,{sides:false}))})
 const bench=(k,x,y,z,deg)=>k.frame(x,y,z,deg,()=>k.piece({},()=>k.use('varnish',WOOD,()=>{for(let i=0;i<4;i++)k.box(-1,-.24+i*.125,.42,1,-.14+i*.125,.46,'b');k.use('iron',DARK,()=>{for(const q of [-.75,.75])k.box(q-.03,-.2,0,q+.03,.2,.42,'b')})})))
 // Solar roof on slim posts, open below, in the frame it is called in
 const solar=(k,x0,y0,x1,y1,z,top,{pitch=.09,birth=()=>.3}={})=>{
  const nx=max(1,round((x1-x0)/5.4)),ny=max(1,round((y1-y0)/5.4)),zt=y=>top+(y-y0)*pitch,cx=max(1,round((x1-x0)/1.14)),cy=max(1,round((y1-y0)/2.1))
  k.piece({birth:birth(0)},()=>k.use('paintwall',STEEL,()=>{for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++){const x=x0+.3+(x1-x0-.6)*i/nx,y=y0+.4+(y1-y0-.8)*j/ny;k.cylinder(x,y,z,zt(y)-.2,.075,.075,8,{caps:false})}
   for(let j=0;j<=ny;j++){const y=y0+.4+(y1-y0-.8)*j/ny;k.box(x0,y-.07,zt(y)-.3,x1,y+.07,zt(y)-.08,'')}
   for(let i=0;i<=nx*2;i++){const x=x0+.3+(x1-x0-.6)*i/nx/2;k.face([[x-.04,y0,zt(y0)-.1],[x-.04,y1,zt(y1)-.1],[x+.04,y1,zt(y1)-.1],[x+.04,y0,zt(y0)-.1]])}}))
  for(let j=0;j<cy;j++)k.piece({birth:birth((j+1)/cy)},()=>{const a=y0+(y1-y0)*j/cy+.03,b=y0+(y1-y0)*(j+1)/cy-.03
   for(let i=0;i<cx;i++){if((i+j*7)%23===11)continue;const p=x0+(x1-x0)*i/cx+.02,q=x0+(x1-x0)*(i+1)/cx-.02,e=[[p,a,zt(a)],[q,a,zt(a)],[q,b,zt(b)],[p,b,zt(b)]]
    k.pane(e,{type:'spandrel',tint:CELL,seed:.4+.2*k.rand()});k.use('panel','#c5c9c6',()=>k.face(e.map(([x,y,z])=>[x,y,z-.04]).reverse()))
    k.fine(()=>k.use('alu','#a9b0b2',()=>{for(const [u,v,s,t] of [[p,a,q,a+.03],[p,b-.03,q,b],[p,a,p+.025,b],[q-.025,a,q,b]])k.face([[u,v,zt(v)+.006],[s,v,zt(v)+.006],[s,t,zt(t)+.006],[u,t,zt(t)+.006]])}))}})
 }
 // Machines under a screen of slats
 const plantroom=(k,x0,y0,x1,y1,z,h,birth)=>k.piece({birth},()=>{k.use('panel','#d3d6d0',()=>k.box(x0+.4,y0+.4,z,x1-.4,y1-.4,z+h-.5));k.use('paintwall',GREEN,()=>{for(const [a,b,c,d] of [[x0,y0,x1,y0],[x1,y0,x1,y1],[x1,y1,x0,y1],[x0,y1,x0,y0]])k.side(a,b,c,d,z,L=>{for(let q=.12;q<h;q+=.24)k.box(0,-.03,q,L,.03,q+.13,'k')})})})

 // ================================================================ 2035: the roofs that are there
 await made('south roof garden',1,1,k=>{const z=38.22
  k.piece({birth:.1},()=>k.use('paver',PAVE,()=>k.box(25.6,-36.5,z,53.6,-30.6,z+.05)));k.piece({birth:.2},()=>k.use('varnish','#b58f63',()=>{for(let i=0;i<40;i++)k.box(28+i*.42,-33.7,z+.05,28.38+i*.42,-31.1,z+.1,'b')}))
  ;[[26.2,-36.2,33,-34.4],[34.4,-36.2,41.4,-34.4],[42.8,-36.2,49,-34.4],[46.4,-33.4,53.2,-31.2]].forEach((b,i)=>bed(k,...b,z,.55,.3+.1*i));for(const x of [31,36,41])bench(k,x,-32.4,z+.1,0)
 })
 for(const [x0,y0,x1,y1] of [[26.2,-36.2,33,-34.4],[34.4,-36.2,41.4,-34.4],[42.8,-36.2,49,-34.4],[46.4,-33.4,53.2,-31.2]]){for(let x=x0+.5;x<x1;x+=.85)plant(R()<.6?'shrub':'grass',x,y0+.4+R()*(y1-y0-.8),38.68,1,{s:.75,v:R()<.5?1:undefined});plant('frangipani',(x0+x1)/2,(y0+y1)/2,38.6,1,{s:.62,v:1});plant('sapling',x0+1.3,(y0+y1)/2,38.6,1,{s:.95})}
 await made('south solar roof',2,1,k=>{solar(k,26.4,-29.6,46.2,-21.4,38.22,41.1,{birth:t=>.3+.6*t});plantroom(k,28,-27.6,37,-23.2,38.22,2,.2);plantroom(k,39,-27.6,44.6,-23.2,38.22,2,.25)},{style:'drop',out:4})
 await made('north roof garden',3,1,k=>{const z=24.03
  k.piece({birth:.1},()=>k.use('turf','#8fa06a',()=>k.box(61.2,-37,z,75.4,-19.8,z+.06)));k.piece({birth:.2},()=>k.use('paver',PAVE,()=>k.prism([[61.2,-29.8],[66,-29.8],[70,-33],[75.4,-33],[75.4,-31],[70.8,-31],[66.8,-27.8],[61.2,-27.8]],z,z+.1)))
  ;[[62,-36.4,68.4,-34],[62.2,-25.6,65.4,-21],[70.6,-28.4,75,-21]].forEach((b,i)=>bed(k,...b,z,.5,.4+.1*i));bench(k,67.6,-26.6,z+.08,40)
 },{out:3})
 for(const [x,y,s,q] of [[63.6,-35.2,.5,'bauhinia'],[66.6,-35.1,.8,'sapling'],[63.8,-23.2,.55,'frangipani'],[72.8,-26.4,.5,'bauhinia'],[72.6,-22.6,.9,'sapling']])plant(q,x,y,24.4,1,{s,out:3});for(let i=0;i<34;i++){const [x0,y0,x1,y1]=[[62,-36.4,68.4,-34],[62.2,-25.6,65.4,-21],[70.6,-28.4,75,-21]][i%3];plant(['shrub','fern','flowerbed'][i%5%3],R.range(x0+.4,x1-.4),R.range(y0+.4,y1-.4),24.42,1,{s:.6,out:3})}
 // The two roofs of the Central Block. Its walls are left as they are.
 const REAR=[3.2,2.4,57.3],rear=(u,v)=>{const a=REAR[2]*PI/180;return [REAR[0]+u*cos(a)-v*sin(a),REAR[1]+u*sin(a)+v*cos(a)]}
 await made('central solar roof',4,1,k=>k.frame(REAR[0],REAR[1],0,REAR[2],()=>solar(k,3.4,-12.6,20.4,-1.8,34.82,38.3,{birth:t=>.2+.7*t})),{style:'drop'})
 const front=[[9.7,-12.6],[12.6,-18.4],[15.9,-25],[16.4,-29.5],[16.4,-34.2]]
 await made('central roof garden',5,1,k=>front.forEach(([x,y],i)=>k.frame(x,y,0,i<3?-63.4:-90,()=>bed(k,0,.5,i>2?3.6:5.2,2.4,30.33,.5,.2+.12*i))),{})
 front.forEach(([x,y],i)=>{const a=(i<3?-63.4:-90)*PI/180;for(let j=0;j<6;j++){const u=.5+j*.8,v=.9+R()*1.1;if(i>2&&u>3.3)continue;plant(['shrub','fern','grass','shrub'][j%4],x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a),30.72,1,{s:.72})}plant('sapling',x+2*cos(a)-1.4*sin(a),y+2*sin(a)+1.4*cos(a),30.7,1,{s:.85})})
 const P2A=39.3*PI/180
 await made('phase two solar roof',6,1,k=>k.frame(-40.6,5,0,P2A*180/PI,()=>solar(k,1.2,4.4,17.6,25.4,52,57.4,{pitch:.04,birth:t=>.2+.7*t})),{style:'drop'})

 // ================================================================ 2050: the forecourt without parked cars, shade on the walls of phase two
 const BEDS=[[15.4,-46.1,22.6,-44.1],[24.4,-46.2,31.8,-44.2],[33.6,-46.3,41,-44.3],[56.4,-46.5,63.4,-44.5],[65.2,-46.6,72.6,-44.6]]
 await made('forecourt',7,2,k=>{const z=7.16
  k.piece({birth:.05},()=>k.use('paver',PAVE,()=>k.prism([[12.8,-46.5],[45.4,-46.85],[45.4,-39.9],[24.6,-39.9],[20,-38.4],[13.4,-38.4],[12.2,-41]],7.1,z+.03)));k.piece({birth:.12},()=>k.use('paver',PAVE,()=>k.prism([[54.9,-46.95],[77,-47.2],[77,-40],[54.9,-40]],7.1,z+.03)))
  k.use('granite','#8f8a80',()=>{for(let x=14;x<76;x+=4){if(x>43&&x<55)continue;k.piece({birth:.2},()=>k.box(x,-46.4,z+.03,x+.35,-40.1,z+.05,'b'))}})
  BEDS.forEach((b,i)=>bed(k,...b,z,.6,.3+.08*i));for(const [x,a] of [[18.9,0],[28,0],[37.4,0],[60,0],[69,0]])bench(k,x,-43.3,z+.03,a)
 })
 BEDS.forEach(([x0,y0,x1,y1],i)=>{const m=(x0+x1)/2;for(let x=x0+.5;x<x1-.2;x+=.62)plant(['shrub','fern','flowerbed','grass','shrub'][round(x*3)%5],x,R.range(y0+.4,y1-.4),7.64,2,{s:.62});for(const e of [-1.9,1.9]){plant(i%2?'bauhinia':'airy',m+e,-45.3,7.6,2,{s:i%2?.62:.45,out:5});plant(i%2?'bauhinia':'airy',m+e,-45.3,7.6,5,{s:i%2?1:.82})}})
 // A light roof of glued wood with solar glass, from the foot of the drive to the temple's end
 await made('covered walk',8,2,k=>{const run=(x0,x1)=>{const n=round((x1-x0)/3.4),z=7.18,yb=-39.75,yf=-42.15
  for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n;k.piece({birth:.1+.5*i/n},()=>k.use('varnish',WOOD,()=>{k.tube([[x,yf+.35,z],[x,yf+.35,z+2.2],[x,yf+.1,z+2.95],[x,yf-.75,z+3.45]],.085,6);k.tube([[x,yf+.2,z+2.6],[x,yf+.9,z+3.2],[x,yb,z+3.55]],.075,6);k.tube([[x,yf-.8,z+3.42],[x,yb,z+3.72]],.07,6)}))
   if(i<n)k.piece({birth:.35+.6*i/n},()=>{const w=(x1-x0)/n;for(let j=0;j<3;j++)for(let q=0;q<2;q++){const a=yf-.8+(yb-yf+.8)*q/2,b=yf-.8+(yb-yf+.8)*(q+1)/2,h=y=>z+3.54+.3*(y-yf+.8)/(yb-yf+.8);k.pane([[x+w*j/3+.02,a,h(a)],[x+w*(j+1)/3-.02,a,h(a)],[x+w*(j+1)/3-.02,b,h(b)],[x+w*j/3+.02,b,h(b)]],{type:(i+j+q)%3?'roof':'spandrel',tint:(i+j+q)%3?'#c9dcd8':CELL})}})
   if(i%3===1)k.lamp(x,yf+.35,z+2.7,{power:.24,radius:6,colour:[1,.82,.58]})}};run(15,45);run(55.6,76)},{})
 // Phase two keeps its rooms and gets ledges with plants before its windows on the sides the sun reaches
 const P2=site.RING.phase2,open2=[P2.slice(6),[...P2.slice(9),P2[0],P2[1]]].map(l=>l) // the side to the lane and the one that looks at the tower's back
 const LEDGES=[24.4,27.8,31.2,34.6,38,41.4,44.8,48.2],side2=[P2[7],P2[8],P2[9]],court2=[P2[0],P2[1],P2[2],P2[3]]
 await made('phase two ledges',9,2,k=>LEDGES.forEach((z,i)=>{for(const path of [side2,court2])k.piece({birth:.1+.8*i/8},()=>{k.use('paintwall',WHITE,()=>k.sweep([[-.05,-.12],[.95,-.12],[.98,.36],[.88,.36],[.88,.2],[-.05,.2]],path,z));k.use('ground',SOIL,()=>k.sweep([[.88,.22],[0,.22]],path,z))})}))
 LEDGES.forEach((z,i)=>{for(const path of [side2,court2])for(let j=0;j<path.length-1;j++){const a=path[j],b=path[j+1],L=hypot(b[0]-a[0],b[1]-a[1]),dg=atan2(b[1]-a[1],b[0]-a[0]),n=round(L/1.3);if(L<2)continue;for(let q=0;q<n;q++){if(R()<.22)continue;const t=(q+.5)/n,x=a[0]+(b[0]-a[0])*t+.5*sin(dg),y=a[1]+(b[1]-a[1])*t-.5*cos(dg),v=R();plant(v<.55?'shrub':'fern',x,y,z+.2,2,{s:.6});if(v>.45)plant('creeper',x+.5*sin(dg),y-.5*cos(dg),z-.5,2,{s:.45,rot:dg*180/PI})}}})
 // and the low roof behind the Central Block becomes a court with trees
 await made('court roof',10,2,k=>{const z=20.62;k.piece({birth:.1},()=>k.use('paver','#c9bfa9',()=>k.box(19.4,-7.9,z,39.4,-.7,z+.05)));[[20.4,-7.4,25.4,-5.2],[27.6,-3.2,33,-1.2],[34.4,-7.4,38.8,-4.6]].forEach((b,i)=>bed(k,...b,z,.55,.3+.15*i));bench(k,30,-5.6,z+.05,0);bench(k,23,-3.2,z+.05,20)})
 for(const [x,y,s,q] of [[21.8,-6.3,.42,'airy'],[24.2,-6.3,.5,'frangipani'],[30.2,-2.2,.5,'bauhinia'],[36.6,-6,.42,'airy']])plant(q,x,y,21.05,2,{s});for(let i=0;i<26;i++){const [x0,y0,x1,y1]=[[20.4,-7.4,25.4,-5.2],[27.6,-3.2,33,-1.2],[34.4,-7.4,38.8,-4.6]][i%3];plant(['shrub','fern','flowerbed'][i%4%3],R.range(x0+.3,x1-.3),R.range(y0+.3,y1-.3),21.06,2,{s:.6})}

 // ================================================================ 2065: the North Wing of 1967 gives way to terraces that climb the hill behind it
 const N0=soft(54.95,-39.75,76.4,-11.6,[.05,2.6,.05,.05]),N0in=soft(55.05,-37.6,76.2,-11.7,[.05,2.2,.05,.05]),N1=soft(55.05,-20.6,76.2,8,[.05,3,.05,.05]),N2=soft(58.9,-14.8,75.4,12,[1.6,3,.05,.05]),N3=soft(58.9,-9.4,72.6,13,[1.6,3,.05,.05]),back=(x,y,a)=>cos(a)<-.8||abs(x-55)<.2
 await made('hill wing podium',11,3,k=>{
  storey(k,N0in,ZN[0],5.26,.06,{blind:[back],fins:0,glass:'lobby',band:.2});k.piece({birth:.03},()=>k.use('paintwall',WHITE,()=>{for(let i=0;i<5;i++)k.cylinder(56.6+i*4.6,-38.7,ZN[0],ZN[1]-.36,.27,.27,16,{caps:false})}))
  storey(k,N0,ZN[1],5.3,.14,{blind:[back],fins:1});terrace(k,N0,ZN[2],.24)
  ;[[57,-37.8,63.4,-35],[66,-37.8,73.6,-35],[57,-32,60.6,-26.4],[70.4,-31.6,74.6,-25.6]].forEach((b,i)=>bed(k,...b,ZN[2],.6,.28+.02*i))
  k.piece({birth:.34},()=>{const w=soft(62.6,-32.4,68.8,-27,1.6,5);k.use('granite','#7c7a74',()=>k.sweep([[0,0],[.35,0],[.35,.34],[0,.34],[0,.1]],w,ZN[2],{closed:true}));k.use('polished','#26332f',()=>k.prism(w,ZN[2],ZN[2]+.22,{sides:false}))}) // a pond that holds the roof's rain
  bench(k,65.6,-33.6,ZN[2],0);bench(k,69.6,-28.6,ZN[2],90)
 })
 await made('hill wing',12,3,k=>{
  for(let i=2;i<5;i++)storey(k,N1,ZN[i],3.9,.3+.06*i,{blind:[back]});terrace(k,N1,ZN[5],.62);for(let i=5;i<8;i++)storey(k,N2,ZN[i],3.9,.36+.055*i,{blind:[back]});terrace(k,N2,ZN[8],.83)
  for(let i=8;i<11;i++)storey(k,N3,ZN[i],3.9,.42+.047*i,{blind:[back],fins:1.4});terrace(k,N3,ZN[11],.96,{rail:false})
 })
 await made('hill wing roof',13,3,k=>solar(k,60.4,-7.6,71.2,11.6,ZN[11],ZN[11]+2.7,{pitch:.05,birth:t=>.6+.36*t}),{style:'drop'})
 fringe([...N0.slice(0,-2),[76.4,-21.4]],ZN[2],3,true);fringe(N1,ZN[5],3);fringe(N2,ZN[8],3)
 for(let i=2;i<11;i++){const q=i<5?N1:i<8?N2:N3;along(q,1.5,(x,y,a)=>{if(abs(a)>60&&abs(a)<120&&x<60||abs(a)>150||R()<.45)return;plant('creeper',x+.62*cos((a-90)*PI/180),y+.62*sin((a-90)*PI/180),ZN[i]-.45,3,{s:.4,rot:a})})}
 for(const [x,y,z,s,q] of [[58.6,-36.4,2,.62,'bauhinia'],[62,-36.3,2,.5,'airy'],[68,-36.4,2,.55,'airy'],[72,-36.4,2,.7,'bauhinia'],[58.8,-30.6,2,.62,'frangipani'],[58.8,-27.6,2,.46,'airy'],[72.4,-30,2,.52,'airy'],[72.6,-27,2,.7,'frangipani'],[62,-17.8,5,.46,'airy'],[67,-17.8,5,.62,'bauhinia'],[72.4,-17.7,5,.6,'frangipani'],[57,-15.6,5,.42,'tree'],[57,-8,5,.4,'tree'],[62,-12.2,8,.55,'bauhinia'],[68,-12.2,8,.42,'airy'],[73.8,-6,8,.4,'tree'],[73.9,2,8,.42,'airy']])plant(q,x,y,ZN[z]+(z===2?.45:.05),3,{s})
 for(let i=0;i<70;i++){const [x0,y0,x1,y1]=[[57,-37.8,63.4,-35],[66,-37.8,73.6,-35],[57,-32,60.6,-26.4],[70.4,-31.6,74.6,-25.6]][i%4];plant(['shrub','fern','flowerbed','grass'][i%7%4],R.range(x0+.4,x1-.4),R.range(y0+.4,y1-.4),ZN[2]+.5,3,{s:.68})}

 // ================================================================ 2080: floors behind and above the front of 1956, carried over it as the third phase was over the first
 const S1=soft(26.2,-20.1,53.4,1.8,[3.4,3.4,1.2,1.2],5),S2=soft(29.4,-16.7,53.4,1.8,[3.4,3.4,1.2,1.2],5),hill=(x,y,a)=>cos(a)<-.8
 await made('upper house frame',14,4,k=>{
  k.use('stonepanel','#cfcabd',()=>{for(let z=7.2,i=0;z<42;z+=5.85,i++)k.piece({birth:.02+.05*i},()=>k.prism(soft(44,-10.8,52.6,1.4,.8,3),z,min(42.04,z+5.83),{top:false}))})
  for(let i=0;i<8;i++)k.piece({birth:.05+.04*i},()=>k.side(44,-10.8,52.6,-10.8,9+4*i,L=>k.glass(3.1,0,5.5,3.8,{y:-.04,type:'curtain',tint:'#bcd2d2'})))
  k.use('paintwall',WHITE,()=>{for(const x of [29.5,38.5])for(const [y0,y1,z0] of [[-9.6,-9.6,7.2],[1.9,.8,7.2]]){k.piece({birth:.12},()=>k.cylinder(x,y0,z0,42.05,.55,.55,18,{caps:false}))}
   for(const x of [30.5,38,45.5,51])for(const s of [-1,1])k.piece({birth:.3},()=>k.tube([[x,-18.9,38.2],[x+s*1.9,-18.9,42.1]],.2,8))}) // forked, like the steel of 2006
 })
 await made('upper house',15,4,k=>{
  k.piece({birth:.36},()=>{k.use('paintwall',WHITE,()=>k.prism(S1,41.98,42.05,{bottom:true,top:false}))})
  for(let i=0;i<5;i++)storey(k,S1,ZS[i],3.9,.38+.07*i,{blind:[hill],fins:1.2});terrace(k,S1,ZS[5],.74);for(let i=5;i<9;i++)storey(k,S2,ZS[i],3.9,.44+.06*i,{blind:[hill],fins:1.2});terrace(k,S2,ZS[9],.97)
  // the pale green strip of the old front goes on upwards
  k.use('mosaic',GREEN,()=>{for(let i=0;i<9;i++)k.piece({birth:.4+.06*i},()=>{const y=i<5?-20.72:-17.32;for(const x of [41.1,44.4])k.box(x,y-.02,ZS[i]-.42,x+.5,y+.55,ZS[i]+3.5,'')})})
 })
 await made('garden below the upper house',16,4,k=>{const z=38.22;k.piece({birth:.5},()=>k.use('paver',PAVE,()=>k.box(25.6,-30.6,z,53.6,-18.1,z+.05)));[[27,-29.6,33.4,-27.4],[35.4,-29.6,42.6,-27.4],[45,-29.6,52.4,-27.4]].forEach((b,i)=>bed(k,...b,z,.55,.6+.1*i))
  for(let i=0;i<4;i++)k.piece({birth:.7},()=>k.side(27+i*6.6,-18,33+i*6.6,-18,z,L=>k.glass(0,0,L,3.7,{y:0,type:'lobby',tint:'#dfe9e6'})));for(const x of [30,39,48])k.lamp(x,-19.5,41.8,{power:.4,radius:9,colour:[1,.8,.55]})})
 for(const [x0,y0,x1,y1] of [[27,-29.6,33.4,-27.4],[35.4,-29.6,42.6,-27.4],[45,-29.6,52.4,-27.4]]){for(let x=x0+.5;x<x1;x+=.8)plant(['shrub','fern','grass'][round(x*2)%3],x,R.range(y0+.4,y1-.4),38.7,4,{s:.72});plant('bauhinia',(x0+x1)/2,(y0+y1)/2,38.6,4,{s:.56})}
 fringe(S1,ZS[5],4);fringe(S2,ZS[9],4);for(const [x,y,s,q] of [[29.5,-18.5,.5,'frangipani'],[34,-18.6,.4,'airy'],[40,-18.5,.5,'bauhinia'],[46,-18.6,.38,'airy'],[51,-18.4,.5,'frangipani'],[27.9,-11.5,.42,'bauhinia'],[27.9,-6,.36,'tree']])plant(q,x,y,ZS[5]+.05,4,{s})
 for(let i=0;i<9;i++)along(i<5?S1:S2,1.6,(x,y,a)=>{if(abs(a)>150||R()<.5)return;plant('creeper',x+.62*cos((a-90)*PI/180),y+.62*sin((a-90)*PI/180),ZS[i]-.45,4,{s:.4,rot:a})})
 for(const [x,y,s,q] of [[33,-12.6,.45,'airy'],[39,-13,.5,'bauhinia'],[46,-12.6,.42,'airy'],[50,-9,.45,'tree'],[34,-6,.42,'tree']])plant(q,x,y,ZS[9]+.03,4,{s})

 // ================================================================ 2100: a second garden round the tower (the first belongs to 2050), a way across to it, and a wood again on the slope
 const BELTS=[[1,64.6,2],[2,104.99,5]],FACE=[[-52.6,-20.6],[-47.2,-27.8],[-45.4,-28.6],[-43,-27.6],[-38.9,-32.2],[-36.7,-33.1],[-35.1,-32.5],[-16.6,-16.4],[-6.2,-16.4],[-4.1,-15.3],[-3.6,-13.8],[-2.9,-7.9]]
 for(const [n,z,at] of BELTS)await made('tower garden '+n,17+n,at,k=>{
  k.piece({birth:.3},()=>{k.use('paintwall',WHITE,()=>k.sweep([[-.3,-.5],[1.5,-.5],[2.5,-.1],[2.54,.75],[2.42,.75],[2.42,.5],[1.35,.5],[1.35,0],[-.3,0]],FACE,z));k.use('ground',SOIL,()=>k.sweep([[2.42,.56],[1.35,.56]],FACE,z))})
  FACE.forEach((a,i)=>{const b=FACE[i+1];if(!b)return;const g=(p,q)=>{const l=hypot(q[0]-p[0],q[1]-p[1]),d=[(q[1]-p[1])/l,-(q[0]-p[0])/l];return [[p[0]+d[0]*1.2,p[1]+d[1]*1.2],[q[0]+d[0]*1.2,q[1]+d[1]*1.2]]},[u,v]=g(a,b);k.piece({birth:.6},()=>k.side(...u,...v,z,L=>k.use('alu','#b9beba',()=>k.rail(0,L,0,{h:1.15,kind:'glass',t:.04}))))})
 })
 for(const [,z,at] of BELTS)for(let i=0;i<FACE.length-1;i++){const a=FACE[i],b=FACE[i+1],L=hypot(b[0]-a[0],b[1]-a[1]),dg=atan2(b[1]-a[1],b[0]-a[0]),n=round(L/1.05);for(let j=0;j<n;j++){const t=(j+.5)/n,o=d=>[a[0]+(b[0]-a[0])*t+d*sin(dg),a[1]+(b[1]-a[1])*t-d*cos(dg)],q=R();plant(q<.5?'shrub':q<.75?'hedge':'fern',...o(1.9),z+.5,at,{s:.75,rot:q<.75&&q>=.5?dg*180/PI:R.range(0,360)});if(q>.3)plant('creeper',...o(2.6),z-.35,at,{s:.75,rot:dg*180/PI});if(q>.55)plant('creeper',...o(2.6),z-1.2,at,{s:.6,rot:dg*180/PI});if(j%3===1)plant(j%2?'airy':'frangipani',...o(1.9),z+.45,at,{s:j%2?.36:.6})}}
 await made('garden bridge',19,5,k=>{const x0=2.6,x1=29.6,y0=-5.8,y1=-1.2,z=65.8,n=12,rib=x=>Array.from({length:9},(_,j)=>{const a=PI*j/8;return [x,(y0+y1)/2-(y1-y0)/2*1.02*cos(a),z+.4+3.3*sin(a)]})
  k.piece({birth:.2},()=>{k.use('paintwall',WHITE,()=>{k.box(x0,y0,z-.7,x1,y1,z,'');k.box(x0,y0-.12,z-.7,x1,y0,z+.55,'k');k.box(x0,y1,z-.7,x1,y1+.12,z+.55,'f')});k.use('varnish','#b58f63',()=>k.box(x0,y0+1.2,z,x1,y1-1.2,z+.03,'b'))
   k.use('ground',SOIL,()=>{k.box(x0,y0,z,x1,y0+1.1,z+.42,'bk');k.box(x0,y1-1.1,z,x1,y1,z+.42,'bf')})})
  for(let i=0;i<=n;i++)k.piece({birth:.35+.5*i/n},()=>{const x=x0+(x1-x0)*i/n;k.use('varnish',WOOD,()=>k.tube(rib(x),.09,6))
   if(i<n){const A=rib(x),B=rib(x0+(x1-x0)*(i+1)/n);for(let j=1;j<7;j++)k.pane([A[j],B[j],B[j+1],A[j+1]],{type:'roof',tint:j===3||j===4?'#9fb6b8':'#d5e5e2'})}});k.lamp(16,-3.5,z+3,{power:.5,radius:12,colour:[1,.82,.58]})
 })
 for(let i=0;i<30;i++){const x=3.6+i*.86;plant(['fern','shrub','flowerbed','hedge'][i%4],x,i%2?-5.3:-1.7,66.2,5,{s:.6,rot:i%4===3?0:undefined});if(i%5===2)plant('creeper',x,-5.98,65.2,5,{s:.7,rot:0})}
 // The slope behind the tower: panels of thin grass and concrete channels become wood
 for(let i=0,n=0;i<900&&n<64;i++){const x=R.range(0,50),y=R.range(22,77);if(!inside(site.PANELS,x,y)&&!inside(site.CLEARED,x,y))continue;if(site.edge(site.PANELS,x,y)<1)continue;n++;plant(['tree','crown','airy','crown','tree','bamboo'][n%6],x,y,undefined,n%4===0?4:5,{s:R.range(.72,1.05)});plant('brush',x+1.8,y-1.2,undefined,n%2?4:5,{s:1})}
 // and so does the slope of sprayed concrete behind the temple (SPRAYED in world/terrain.js), from its foot and its path outwards
 const SPRAYED=[[84.4,-30.6],[93,-30.8],[99,-30.2],[104,-28.2],[108.7,-22],[109.5,-19.4],[109.4,-15.6],[106.8,-12.6],[102.2,-10.9],[99,-12],[88.4,-12.6],[87.2,-17],[84.9,-23.4]]
 for(let i=0,n=0;i<900&&n<150;i++){const x=R.range(84,110),y=R.range(-31,-10.8);if(!inside(SPRAYED,x,y))continue;n++;const tree=n%6===0;plant(tree?['tree','crown','airy'][n%3]:['brush','shrub','brush','fern','brush'][n%5],x,y,undefined,n%5===1?4:5,{s:tree?R.range(.36,.6):R.range(.8,1.15)})}
 for(const [x,y,s,q] of [[-1.5,-31.2,.62,'tree'],[4.2,-31.2,.55,'airy']])plant(q,x,y,7.25,5,{s})
 for(const [a,b] of [[25.4,53.6],[56,75]])for(let x=a;x<b;x+=1.7)plant('creeper',x,-39.6,a<50?37.6:17.1,5,{s:.7,rot:0}) // hanging from the garden on the old front

 // ---- people: visitors, patients and staff on the new terraces
 for(const [kind,x,y,z,a,k,out] of [['patient',31.2,-33.2,38.32,-90,1],['nurse2020',32,-33,38.32,200,1],['visitor2000',37,-33.4,38.32,-80,1],['doctor2000',44.6,-33.2,38.3,40,1],['visitor2000',66.4,-28.8,24.13,30,1,3],['patient',71,-32,24.13,200,1,3],
  ['visitor2000',19.8,-42.9,7.2,90,2],['visitor2000',26.4,-42.8,7.2,60,2],['patient',36,-42.9,7.2,-60,2],['nurse2020',36.9,-42.6,7.2,190,2],['visitor2000',43.4,-41,7.2,0,2],['visitor2000',58,-42.9,7.2,100,2],['visitor2000',67.4,-41.2,7.2,180,2],['patient',29,-5.2,20.68,-90,2],['nurse2020',29.9,-4.9,20.68,190,2],
  ['patient',64.4,-33.9,17.72,-100,3],['nurse2020',65.4,-34.4,17.72,190,3],['visitor2000',69,-34.2,17.72,-60,3],['visitor2000',61.4,-25.4,17.72,40,3],['visitor2000',64.4,-18.4,29.42,-90,3],['doctor2000',69.6,-18.4,29.42,-110,3],['patient',65.4,-12.6,41.12,-90,3],
  ['patient',37,-25.6,38.28,-90,4],['nurse2020',38,-25.2,38.28,200,4],['visitor2000',44,-25.4,38.28,-70,4],['visitor2000',31,-25.8,38.28,20,4],['visitor2000',37,-18.6,61.92,-90,4],['doctor2000',43,-18.4,61.92,-70,4],
  ['visitor2000',12,-3.5,65.84,0,5],['visitor2000',18,-3.4,65.84,180,5],['patient',23,-3.6,65.84,0,5],['visitor2000',-20,-20.3,64.62,-90,2],['visitor2000',-29.4,-28.4,64.62,-100,2]])person(kind,x,y,z,a,k,{out})
 const veg=stage.part('vegetation'),folk=stage.part('people');for(const q of plants)if(q.z===undefined)q.z=ctx.height(q.x,q.y)-.05
 await breathe();folk.extras?.(people,'the years after 2022');veg.grow?.(plants)

 // ---- what stands in 2022 and makes way: whole groups by name, and single plants, parked cars and people by place. Each keeps its state up to p=8.
 const groups=engine.post.built.map(([g,u])=>[g.name,g,u]),gone=[]
 for(const [k,...names] of [[1,'south wing roof plant','north wing roof steel'],[3,'north wing'],[4,'south wing plant block','south wing roof storey']])for(const n of names){const e=groups.find(g=>g[0]===n);if(!e)throw Error('No part named '+n);gone.push([e[1],e[2],work(k)])}
 // A thing goes just before what takes its place comes.
 const leave=(list,k,hit,z)=>{const t=work(k)[0]+.02;for(const q of list||[])if((q.to??9)>t&&(q.from??0)<=8&&hit(q.x,q.y??-q.z,z(q)))q.to=t}
 const box=(x0,y0,x1,y1,z0=-9,z1=1e3)=>(x,y,z)=>x>x0&&x<x1&&y>y0&&y<y1&&z>z0&&z<z1
 const green=(k,hit)=>{const t=work(k)[0]+.02;for(const q of veg.plants||[])if(q.to>t&&q.from<=8&&hit(q.x,-q.z,q.y))q.to=t}
 green(1,box(24,-37.6,60,-20,36));green(1,box(60,-38,77,-18,23));leave(stage.asked.standing,2,box(9,-47.6,78,-39,6.5,8),q=>q.z);green(2,box(12,-47.5,78,-39.9,6.9,9));green(3,box(53.5,-14,77.8,15.5,6));green(3,box(54.6,-39,77.8,-11,7.4));green(4,box(42.6,-12.4,54,3.4,6));leave(folk.debug?.still,1,box(24,-37.6,77,-20,23),q=>q.z);leave(folk.debug?.still,3,box(54.6,-39.6,77,-11,7),q=>q.z)

 // ---- heights for whoever walks or flies there
 const H=(k,ring,top,out)=>blocks.push([work(k)[0]+.03,ring,top,out?work(out)[0]:99]);H(3,N0,ZN[2]+.6);H(3,N1,ZN[5]+.6);H(3,N2,ZN[8]+.6);H(3,N3,ZN[11]+3.6);H(4,S1,ZS[5]+.6);H(4,S2,ZS[9]+.6);H(4,soft(44,-10.8,52.6,1.4,.8),42);H(1,[[26.4,-29.6],[46.2,-29.6],[46.2,-21.4],[26.4,-21.4]],41.9,4);H(1,[[3.4,-12.6],[20.4,-12.6],[20.4,-1.8],[3.4,-1.8]].map(q=>rear(...q)),39.4);H(1,[[1.2,4.4],[17.6,4.4],[17.6,25.4],[1.2,25.4]].map(([u,v])=>[-40.6+u*cos(P2A)-v*sin(P2A),5+u*sin(P2A)+v*cos(P2A)]),58.3);for(const b of BEDS)H(2,soft(...b,.3,1),8)
 const NORTH=[[54.5,-39.6],[77.4,-39.6],[77.4,-11.4],[54.5,-11.4]],northOut=work(3)[0]+.03
 site.setBeyond((x,y,p)=>{let z=-99;for(const [from,r,top,until] of blocks)if(p>from&&p<until&&top>z&&inside(r,x,y))z=top;if(p>work(5)[1]&&x>2.6&&x<29.6&&y>-6&&y<-1)z=max(z,69.6);if(z<0||p<northOut||!inside(NORTH,x,y)&&!inside(S1,x,y)){const w=p>8?site.mass(x,y,8):-99;z=max(z,w)}return z}) // where nothing has changed, 2022 stands
 const tris=all.reduce((n,[b])=>n+b.tris,0),span=(p,[a,b])=>min(1,max(0,(p-a)/(b-a)));let off=true
 return {name:'future',tris,lights,anchors:{},plants:plants.length,people:people.length,parts:all.map(([b,w])=>[b.name,b.tris,w]),
  // Close views of what each stop is about
  near:p=>[null,[38,-29,38,262,24,58,40],[38,-43,9,248,13,46,42],[65,-20,28,286,17,92,38],[39,-16,54,276,12,104,38],[8,-10,66,286,14,96,40]][round((p-8)/.18)],
  update(s){const p=s.p;if(p<=8){if(!off){off=true;for(const [b] of all)b.set(0)}return}
   off=false;const M={spread:.12,lift:4};for(const [b,w,o] of all)b.set(span(p,w)*(o?1-span(p,o):1),M)
   for(const [g,u,w] of gone){const k=1-span(p,[w[0],w[0]+.05]);if(k<1){u.uBuild.value.x*=k;g.visible&&=k>0}}}
 }
}
