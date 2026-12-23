// Happy Valley Racecourse from 1922 to 2022: the track in its three shapes, the matsheds, the stands of 1931, 1955-61
// and 1995, the wall along Wong Nai Chung Road, floodlights, pitches and a field of twelve horses.
//
// Everything on the ground is one sheet per era with its surfaces side by side (never on top of each other), so nothing
// flickers from far away. Markings, mown stripes and wear are drawn by the shader from distances in metres.
import {T,U,rng,bitmap,sat,mix,smooth,min,max,abs,hypot,floor,sin,cos,PI} from '../engine/util.js'
import {tone,Kit} from '../engine/kit.js'
import {MAT} from '../engine/surface.js'
import {Puffs} from '../engine/fx.js'
import {GL} from '../engine/facade.js'
import {span} from '../campus/site.js'

// ---- when (phases of the page axis): 1.39 = 1931, 2.87 = 1955, 3.014 = 1957, 3.07 = 1961, 3.154 = 1967, 3.248 = October 1973,
// 3.357 = 1981, 4.143 = 1994, 4.414 = November 1995, 7.36 = 2013
const FIFTIES=2.96,SEVENTIES=3.22,LIT=3.248,DIG=[4.13,4.2],TURF=[4.33,4.41],REBUILT=4.414,PLASTIC=7.36,TALLER=7.4
const WIDE=30.4,SAND=13,FLOOR=-2.6

// ---- outlines (site metres, counter-clockwise). The inner rail of the first course follows the 1947 aerial photograph and
// the 1957 street map; the bend of the late fifties was measured in the photograph of 1958; today's comes from the survey.
const OLD=[[411,-129.6],[108.6,-112.1],[88,-111.9],[68,-113.4],[48,-116.8],[29,-122.6],[12,-131.2],[-2,-142.5],[-12,-156],[-17,-171],[-17,-187],[-12.5,-203],[-4,-219],[8,-234],[23,-248],[41,-260.5],[62,-271.5],[85,-281.5],[243,-347],[330,-383],[352,-389.5],[374,-390],[395,-384],[415,-372],[436,-353],[462,-322],[490,-284],[513,-250],[522,-232],[524,-214],[519,-198],[508,-183],[493,-168.5],[475,-156],[455,-145.5],[434,-134.5]]
const SAND58=[[411,-129.6],[108.6,-112.1],[70,-111.3],[45,-111.5],[25,-112],[7,-115],[-8,-121.5],[-20,-131],[-27.5,-142.5],[-31,-154],[-29.5,-163],[-22.5,-170],[-13,-177.8],[-4,-185.6],[7,-192.8],[17.5,-198.4],[37.6,-209.6],[62,-221.5],[110,-242],[243,-297],[330,-336],[362,-349],[385,-353],[407,-350.5],[428,-341],[448,-325],[470,-302],[495,-268],[515,-240],[522,-226],[523,-212],[518.6,-198],[508,-183],[493,-168.5],[475,-156],[455,-145.5],[434,-134.5]]
// Front and back lines of the stands on the home straight, left to right as seen from the track, and the stand on the bend.
const FRONT=[[209,-68.9],[329.4,-57.4],[384.5,-64],[435.5,-85.6],[487.4,-112.6],[541.9,-140.8]],BACK=[[205.4,-52.6],[340,-35.6],[391,-44],[442,-65.5],[497,-96.5],[558,-129.5]]
const BEND=[[545.5,-153],[557,-164.8],[571,-182.2],[584,-206.5],[591,-224],[595.5,-243]],BENDBACK=[[571.5,-138],[593,-156],[596,-174],[602,-200],[609.5,-223],[613.3,-243.5]]
const HOME=[[190.6,-72.4],[138.2,-71.4],[90,-72.9],[41.6,-74.5],[21.3,-78.7],[7.7,-84.1]]
const ROADSIDE=[[2.1,-86],[-4.5,-89.2],[-14.6,-96.3],[-23.3,-103.5],[-31.2,-115.1],[-36.7,-123.9],[-41.3,-133.2],[-45.1,-142],[-48.1,-150],[-49.8,-158.2],[-50.7,-165.6],[-50.3,-175.7],[-48.3,-190.3],[-46.7,-198.3],[-43.7,-208.3],[-38.8,-219.9],[-32.9,-231.4],[-25.2,-241.4]]
const EASTSIDE=[[-10.7,-257.8],[-.4,-271.5],[18.5,-293],[64.4,-314.7],[429.9,-467.4]]
const GARDENSIDE=[[7.4,-89.9],[13.6,-90.2],[12.4,-108.8],[3,-119],[-7.8,-133.4],[-19,-154.8],[-25.2,-176.4],[-26.3,-202.6],[-26,-217],[-18.8,-240.6]]
const LIMIT_OLD=[[578,-190],[560,-160],[541.9,-138],[487.4,-109],[435.5,-81],[384.5,-60],[329.4,-54],[209,-62],[196,-72],...HOME,...ROADSIDE,...EASTSIDE,[455,-448],[500,-392],[540,-330],[570,-270],[585,-215]]
const LIMIT_NEW=[[595.5,-243],[591,-224],[584,-206.5],[571,-182.2],[557,-164.8],[545.5,-153],[541.9,-140.8],[487.4,-112.6],[435.5,-85.6],[384.5,-64],[329.4,-57.4],[209,-68.9],[197,-72.4],...HOME,...GARDENSIDE,...EASTSIDE,[456.7,-473.2],[471.8,-442.2],[614.8,-319.6],[632,-284.3],[632.4,-274],[626,-268.6],[611,-268.5],[602,-256]]

// ---- floodlight masts. The tall one at (10.7,-85.8) was triangulated from five Street View pictures of 2026; in 2008 and 2012 the green
// patrol tower still stood there and slim 20 m masts lined the track every 31 m, exactly as in the photograph of 1993.
// The crowns between the pitches were read from the photographs of 2008 and 2012: x, y, height.
const TALL=[[10.7,-85.8,95],[203,-73.4,80],[600,-251,-10],[606,-300,-25],[572,-360,-45],[520,-411,-55],[462,-449,-75],[388,-453.6,-105],[316,-424,-113],[240,-392.4,-113],[164,-360.6,-113],[88,-328.6,-113],[24,-298.8,-128],[-17.5,-254,-150],[-30.5,-207,-172],[-28.6,-163,163]]
const CROWNS=[[269.4,-260.8,15.8],[227.4,-237,17.6],[217.7,-254.7,15.1],[215.4,-260.5,15.3],[206.6,-270,13.4],[160,-249,15],[52.2,-185,15.3],[92,-127.6,17.7],[129.3,-134,18.3],[220.4,-213,13.2],[176,-137.6,17.2],[262,-150.5,16],[361,-232,15],[364,-160.5,15],[404,-236,17],[332,-300,15],[238.5,-345,15],[297,-366,15],[369,-292,16],[437.5,-219,16],[479,-268,16],[408,-333,16],[358,-385,14]]
const CLUB=[[410,-356,25],[449,-407,25],[543,-321,25],[497,-270,25],[555,-251,20],[508,-289,20],[446,-214,20],[487,-176,20]]

// ---- plain geometry
const pairs=f=>{const a=[];for(let i=0;i<f.length;i+=2)a.push([f[i],f[i+1]]);return a}
const around=P=>P.reduce((s,p,i)=>{const q=P[(i+1)%P.length];return s+hypot(q[0]-p[0],q[1]-p[1])},0)
// Even points along a closed line
function spread(P,step){
 const L=around(P),n=Math.round(L/step),o=[],N=P.length;let i=0,a=0
 for(let k=0;k<n;k++){const t=k*L/n;for(;;){const p=P[i],q=P[(i+1)%N],l=hypot(q[0]-p[0],q[1]-p[1]);if(a+l>=t||i>=N-1){const f=l?(t-a)/l:0;o.push([p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f]);break}a+=l;i++}}
 return o
}
// A closed course line with eased bends. s runs counter-clockwise from the winning post, w outwards from the line.
class Loop{
 constructor(P,ease=10,step=3){
  let Q=spread(P,step);for(let k=0;k<ease;k++)Q=Q.map((p,i)=>{const a=Q[(i+Q.length-1)%Q.length],b=Q[(i+1)%Q.length];return [(a[0]+2*p[0]+b[0])/4,(a[1]+2*p[1]+b[1])/4]})
  Q=spread(Q,step);const n=this.n=Q.length;let m=0;Q.forEach((p,i)=>{if(hypot(p[0]-POST[0],p[1]-POST[1])<hypot(Q[m][0]-POST[0],Q[m][1]-POST[1]))m=i});Q=Q.map((_,i)=>Q[(i+m)%n])
  this.p=Q;this.L=around(Q);this.d=this.L/n;this.m=Q.map((_,i)=>{const a=Q[(i+n-1)%n],b=Q[(i+1)%n],x=b[0]-a[0],y=b[1]-a[1],l=hypot(x,y);return [y/l,-x/l]})
 }
 // Point at s, w: writes x, y and the heading of a horse running clockwise.
 at(s,w,o=[0,0,0]){const n=this.n,t=((s/this.d)%n+n)%n,i=floor(t)%n,j=(i+1)%n,f=t-floor(t),p=this.p[i],q=this.p[j],a=this.m[i],b=this.m[j];o[0]=p[0]+(q[0]-p[0])*f+(a[0]+(b[0]-a[0])*f)*w;o[1]=p[1]+(q[1]-p[1])*f+(a[1]+(b[1]-a[1])*f)*w;o[2]=Math.atan2(p[1]-q[1],p[0]-q[0]);return o}
 off(i,w){const n=this.n,k=((i%n)+n)%n,p=this.p[k],m=this.m[k];return [p[0]+m[0]*w,p[1]+m[1]*w]}
 // Distance outwards from the line to the edge of a polygon, starting beyond w0
 reach(poly,w0){return this.p.map((p,i)=>{const m=this.m[i];let r=1e9;for(let k=0;k<poly.length;k++){const a=poly[k],b=poly[(k+1)%poly.length],ex=b[0]-a[0],ey=b[1]-a[1],d=m[0]*ey-m[1]*ex;if(abs(d)<1e-9)continue;const t=((a[0]-p[0])*ey-(a[1]-p[1])*ex)/d,u=((a[0]-p[0])*m[1]-(a[1]-p[1])*m[0])/d;if(u>=0&&u<=1&&t>w0-1&&t<r)r=t}return max(w0+.4,r>1e8?w0+.4:r)})}
}
const POST=[392,-128.5]
// Points every so many metres along an open line: [x,y,heading in degrees]
function along(P,step,fn,start=0){let a=start;for(let i=0;i<P.length-1;i++){const [x,y]=P[i],dx=P[i+1][0]-x,dy=P[i+1][1]-y,L=hypot(dx,dy),g=Math.atan2(dy,dx)*180/PI;for(;a<=L;a+=step)fn(x+dx*a/L,y+dy*a/L,g,i);a-=L}}
// Cut a line into straight panels no longer than step
function panels(P,step,fn){for(let i=0;i<P.length-1;i++){const [x,y]=P[i],dx=P[i+1][0]-x,dy=P[i+1][1]-y,n=max(1,Math.round(hypot(dx,dy)/step));for(let k=0;k<n;k++)fn(x+dx*k/n,y+dy*k/n,x+dx*(k+1)/n,y+dy*(k+1)/n,i,k,n)}}
// Mitred offset of an open line, outwards = to its right
function shift(P,o){return P.map((p,i)=>{const a=i?P[i-1]:p,b=i<P.length-1?P[i+1]:p,n=(u,v)=>{const x=v[0]-u[0],y=v[1]-u[1],l=hypot(x,y)||1;return [y/l,-x/l]},u=i?n(a,p):n(p,b),v=i<P.length-1?n(p,b):u;let x=u[0]+v[0],y=u[1]+v[1];const l=hypot(x,y);x/=l;y/=l;const k=o/max(.3,x*u[0]+y*u[1]);return [p[0]+x*k,p[1]+y*k]})}
const lerp2=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)]
// ---- shaders shared by everything on the course
const COURSE=`
uniform vec4 uCo,uCo2;uniform vec3 uEye; // floodlight, ground dug up, phase, crowd | street lamps, wear, paths, era
`
const FLOOD=COURSE+`
// Light of the masts. They ring the course and look inwards, so what counts is how far a surface turns to the oval.
vec3 flood(vec3 P,vec3 N,float even){
 if(uCo.x<=0.)return vec3(0.);
 vec2 a=vec2(60.,195.),d=vec2(420.,97.),o=a+d*clamp(dot(P.xz-a,d)/dot(d,d),0.,1.)-P.xz;float r=length(o);
 vec3 l=normalize(vec3(o.x,r*.42+9.,o.y));
 return vec3(.80,.85,.88)*uCo.x*mix(.16+.84*max(0.,dot(N,l)),1.,even)*(1.-smoothstep(175.,340.,r))*mix(.34,1.,smoothstep(52.,96.,r))*exp(-max(0.,P.y-26.)*.05);
}
// What shines back from sleek or wet things: the heads of the masts as three broad lamps, two ahead over the course and one behind the rail.
vec3 gloss(vec3 P,vec3 N,float rough,vec3 f0){
 if(uCo.x<=0.)return vec3(0.);
 vec2 a=vec2(60.,195.),d=vec2(420.,97.),o=a+d*clamp(dot(P.xz-a,d)/dot(d,d),0.,1.)-P.xz;float r=length(o),k=max(rough*rough,.004),e=0.;o/=max(r,1.);vec3 V=normalize(cameraPosition-P);
 vec3 L[3]=vec3[3](normalize(vec3(o.x+o.y*.75,.62,o.y-o.x*.75)),normalize(vec3(o.x-o.y*1.1,.50,o.y+o.x*1.1)),normalize(vec3(-o.x+o.y*.25,1.05,-o.y-o.x*.25)));
 for(int i=0;i<3;i++){vec3 h=normalize(L[i]+V);float nh=max(0.,dot(N,h)),q=nh*nh*(k*k-1.)+1.;e+=(i==2?.26:.37)*max(0.,dot(N,L[i]))*min(24.,k*k/(3.1416*q*q));}
 return vec3(.80,.85,.88)*uCo.x*e*.25*(f0+(1.-f0)*.55*pow(1.-max(0.,dot(N,V)),5.)*(1.-rough))*(1.-smoothstep(175.,340.,r))*mix(.34,1.,smoothstep(52.,96.,r));
}
// Three wide lights over the infield carry the glare of the masts to the houses and trees round the course (see build). The surfaces of
// the course know their floodlight already, so they take that share off again. Nothing else in the world has a radius like that.
vec3 spill(vec3 P,vec3 N){vec3 e=vec3(0.);if(uCo.x>0.)for(int i=0;i<4;i++)if(uPt[i].w>150.){vec3 l=uPt[i].xyz-P;float d=dot(l,l),r=uPt[i].w;if(d<r*r)e+=uPc[i].rgb*max(0.,dot(N,l)/sqrt(d)*.85+.15)/(d+.4)*sq(1.-d/(r*r));}return e;}
// Broad colour of the grass: soil, shade and watering change over tens of metres.
vec3 turfTone(vec2 g){float a=fbm2(g*.021),b=fbm2(g*.13+5.);return mix(vec3(.90,1.,.92),vec3(1.08,1.02,.96),smoothstep(.32,.70,a))*(.86+.28*b);}
`
const GROUND=FLOOD+`
flat in vec4 vQ;in vec4 vR;uniform sampler2D tPath,tBlade;uniform vec4 uPathA;
const vec3 TURF=vec3(.0658,.118,.0314),SOIL=vec3(.151,.1131,.07);const mat2 R1=mat2(.80,.60,-.60,.80),R2=mat2(.28,.96,-.96,.28);
// Metres under one pixel along and across, share of the place that has grass, unevenness from a hand to a step wide, and soil with its stones and litter
float eMax,eMin,cover,lump;vec3 litter;
// Nothing is drawn finer than two pixels: details of this size are gone before they could flicker.
float seen(float size){return 1.-smoothstep(.22,.62,eMax/size);}
// Coverage of a painted line of half width h whose signed distance is d; thin lines fade instead of breaking up.
float line(float d,float h){float f=max(length(vec2(dFdx(d),dFdy(d)))*exp2(uBias),1e-4);return min(1.,2.*h/f)*sat((h-abs(d))/f+.5);}
float boxd(vec2 p,vec2 b){vec2 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,q.y),0.);}
float within(float d){return step(d,0.);}
void measure(vec2 g){
 vec2 x=dFdx(g),y=dFdy(g);float a=length(x),b=length(y),m=max(max(a,b),1e-5),e=exp2(uBias);eMax=m*e+1e-5;eMin=min(abs(x.x*y.y-x.y*y.x)/m,min(a,b))*e+1e-5;cover=1.;
 // Of these maps only what differs from its surroundings of half a metre is used, so their period never shows from above
 vec3 u=vec3(R2*g*.25,9.),v=vec3(R1*g*.083,15.);float n=log2(float(textureSize(tAlb,0).x));litter=texture(tAlb,u,uBias).rgb;
 lump=clamp((lum(litter)-lum(textureLod(tAlb,u,n-3.3).rgb))/.118*.42*seen(.16)+(texture(tAlb,v,uBias).r-textureLod(tAlb,v,n-4.6).r)/.508*1.5*seen(.4),-.5,.5);litter/=SOIL;
}
vec3 soil(vec2 g){return litter*mix(.75,1.2,fbm2(g*.09));}
// Mowing lays the grass over one way and then the other, which reads as light and dark bands that swap with the view.
float mown(float t,float w){float q=t/w,f=pxOf(q);return clamp((abs(fract(q*.5)-.5)*4.-1.)/max(f*2.,.14),-1.,1.)*(1.-smoothstep(.5,1.4,f));}
// Prints of hooves in a field p of metres along and across the way they went. c = spacing, k = share of places that have one.
// Gives the slope of the ground and how deep it lies.
vec3 prints(vec2 p,float c,float k){
 vec2 i=floor(p/c),r=hash22(i+c*71.3);if(hash12(i*1.37+c*19.)>k)return vec3(0.);
 float a=(r.y-.5)*1.1;vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*((fract(p/c)-.5-(r-.5)*.42)*c)/(.62+.62*hash12(i*2.3+c*7.));float b=atan(q.y,q.x),d=length(q/vec2(.070,.060))*(1.+.07*sin(b*3.+r.x*6.3)+.06*sin(b*5.+r.y*6.3));
 return vec3(q/max(length(q),1e-4)*(.5*smoothstep(.95,1.15,d)*(1.-smoothstep(1.2,1.7,d))-smoothstep(.35,.75,d)*(1.-smoothstep(.8,1.1,d))),(1.-smoothstep(.45,1.05,d))*(.62+.38*smoothstep(-.05,.05,q.x)));
}
// Turf from its broad tone down to the single tuft. Dry places turn to straw first; then the soil shows between tufts that hold on.
void grass(inout Surf s,vec2 g,vec3 tint,float dry){
 vec3 a=texA(8,g*.25)/TURF,f=texA(8,R1*g*1.09+.31)/TURF;float nv=abs(normalize(cameraPosition-vP).y);
 vec3 c=tint*turfTone(g)*mix(vec3(1.),a,.9)*mix(vec3(1.),f,.5)*(1.+lump*vec3(.62,.50,.44)*mix(.45,1.,sat(nv*2.2)));
 float v=fbm2(g*.62+3.),b=fbm2(g*.075+11.)+.34*(v-.5),share=dry*smoothstep(.44,.70,b),bare=mix(share,smoothstep(-.17,.17,share-.44-lump*.55),seen(.22)*step(.001,dry));
 c=mix(c,c*vec3(1.75,1.26,1.32),.62*sat(dry*2.4)*smoothstep(.43,.70,b-lump*.10));c*=mix(vec3(1.),vec3(.80,.95,.96),smoothstep(.43,.33,v+lump*.07)*(1.-sat(dry*2.4)*smoothstep(.40,.55,b))); // clover grows in pools, darker and bluer than the grass
 c=mix(c,vec3(.285,.225,.128)*soil(g),bare*(.72+.28*sat(share*1.6)));cover*=1.-bare;
 vec2 q=texN(8,g*.25).xy*.9+texN(8,R1*g*1.09+.31).xy*R1*.5+texN(9,R2*g*.25).xy*R2*.55;
 s.n=normalize(s.ng+vec3(q.x,0.,-q.y)*(1.-.35*bare));s.alb=c*mix(1.12,.92,nv);s.rough=mix(.9,.97,bare);s.f0=.028;s.trans=.1*(1.-bare);s.ao=1.+min(0.,lump)*.5;
}
void over(inout Surf s,Surf t,float k){s.alb=mix(s.alb,t.alb,k);s.n=normalize(mix(s.n,t.n,k));s.rough=mix(s.rough,t.rough,k);s.f0=mix(s.f0,t.f0,k);s.ao=mix(s.ao,t.ao,k);s.trans*=1.-k;}
// At a low angle turf is a row of blades behind rows of blades. The ray goes on below the tips through upright planes a hand apart, and what
// it meets first hides the rest. H = height of the grass, lean = how far mowing has laid it over.
void blades(inout Surf s,vec2 g,float H,float lean){
 vec3 V=normalize(vP-cameraPosition);vec2 d=vec2(V.x,-V.z);float down=max(-V.y,.015),on=cover*(1.-smoothstep(.008,.022,eMin))*(1.-smoothstep(.42,.70,down));if(on<.01)return;
 vec2 inv=.11/max(abs(d),vec2(1e-3)),q=fract(g/.11),n=mix(q,1.-q,step(vec2(0.),d))*inv;float A=0.,top=0.;vec3 c=vec3(0.);
 for(int i=0;i<FINS;i++){
  bool x=n.x<n.y;float t=x?n.x:n.y,h=1.-t*down/H;if(h<=0.||A>.96)break;if(x)n.x+=inv.x;else n.y+=inv.y;
  vec2 p=g+d*t;float row=x?floor(p.x/.11+.5):floor(p.y/.11+.5)+517.;vec2 r=fract(row*vec2(.7548777,.5698403)+.13);
  float u=(x?p.y:p.x)*1.7*(r.y>.5?1.:-1.)+r.x+lean*h,tall=.66+.34*r.y+.5*(vnoise(vec2(u*5.,row))-.5),v=h/tall;if(v>1.)continue;
  vec4 b=textureGrad(tBlade,vec2(u,mix(.985,.02,v)),vec2(eMin*1.7,0.),vec2(0.,eMin/(H*tall)));float a=smoothstep(.12,.55,b.a)*(1.-A);
  c+=a*b.rgb*mix(.42,1.45,h);top+=a*h;A+=a;
 }
 c=mix(vec3(1.),c/vec3(.0709,.1224,.0301)*1.22+(1.-A)*mix(.45,1.,smoothstep(.12,.55,down)),.68);
 s.alb*=mix(vec3(1.),c,on);s.ao*=mix(1.,.80+.35*top,on);s.n=normalize(mix(s.n,normalize(vec3(-V.x*.6,.8,-V.z*.6)),.4*on));
}
// ---- markings, in metres from the centre spot: x along the pitch, h = half length and half width to the lines
float soccer(vec2 p,vec2 h){
 float k=clamp(h.x/50.,.55,1.),w=.055,a=abs(p.x),b=abs(p.y),m=line(boxd(p,h),w),in1=within(boxd(p,h+w));
 m=max(m,in1*line(p.x,w));m=max(m,line(length(p)-9.15*k,w));m=max(m,sat((.16-length(p))/pxOf(p.x)+.5));
 vec2 q=vec2(h.x-a,p.y);m=max(m,in1*line(boxd(q,vec2(16.5,20.16)*k),w));m=max(m,in1*line(boxd(q,vec2(5.5,9.16)*k),w));
 float d=length(q-vec2(11.*k,0.));m=max(m,step(16.5*k,q.x)*line(d-9.15*k,w));m=max(m,sat((.14-d)/pxOf(p.x)+.5));
 return max(m,in1*line(length(vec2(h.x-a,h.y-b))-1.,w));
}
float rugby(vec2 p,vec2 h){
 float w=.055,a=abs(p.x),b=abs(p.y),in1=within(boxd(p,h+w)),t=h.x-6.,m=line(boxd(p,h),w);
 m=max(m,in1*max(line(p.x,w),max(line(a-t,w),line(a-t+22.*t/50.,w))));
 float dash=step(.5,fract(p.y/4.)),dx=step(.5,fract(p.x/6.));
 m=max(m,in1*dash*line(a-10.*t/50.,w));m=max(m,in1*dx*step(a,t)*max(line(b-h.y+5.,w),line(b-h.y+15.,w)));return m;
}
float hockey(vec2 p,vec2 h){
 float w=.0375,a=abs(p.x),in1=within(boxd(p,h+w)),k=h.x/45.7,m=line(boxd(p,h),w);
 m=max(m,in1*max(line(p.x,w),line(a-h.x+22.9*k,w)));vec2 q=vec2(h.x-a,max(0.,abs(p.y)-1.83));m=max(m,in1*line(length(q)-14.63*k,w));
 return max(m,in1*step(.5,fract(atan(q.y,q.x)*8.))*line(length(q)-19.63*k,w));
}
float tennis(vec2 p,vec2 h){ // courts side by side, 18 m apart
 float n=max(1.,floor(h.x/9.)),c=clamp(floor(p.x/18.+n*.5),0.,n-1.);vec2 q=vec2(p.y,p.x-(c-(n-1.)*.5)*18.);float w=.03,a=abs(q.x),b=abs(q.y),in1=within(boxd(q,vec2(11.89,5.49)));
 float m=line(boxd(q,vec2(11.89,5.49)),w);m=max(m,in1*line(b-4.115,w));m=max(m,within(boxd(q,vec2(6.4,4.115)))*max(line(a-6.4,w),line(q.y,w)));return max(m,step(a,6.4)*step(b,4.115)*line(a-6.4,w));
}
void verge(inout Surf s,Surf s0,vec2 g,vec3 tint,float edge,float reach);
void pitch(inout Surf s,vec2 g,vec3 tint){
 Surf s0=s; vec2 p=vUv,h=vQ.yz;int kind=int(vQ.w+.5);float px=max(pxOf(p.x),pxOf(p.y));
 bool plastic=vM==1&&uCo.z>=${PLASTIC}||(vM==2||vM==3)&&uCo.z>=${REBUILT}||vM==5;bool hard=vM==2&&!plastic;
 mat3 F=tangentFrame(s.ng,vP,vUv);float paint=.92,rub=1.;
 if(plastic){
  // Strips four metres wide, glued side by side and brushed to and fro; black crumbs of rubber gather where players run
  vec3 c=vM==3?vec3(.034,.098,.082):vec3(.046,.098,.048),t=texA(8,g*1.6)/TURF;float seam=line(fract(p.x/4.+.5)*4.-2.,.02),crumb=smoothstep(.40,.66,fbm2(g*.24+5.)+.35*lump);
  s.alb=c*mix(vec3(1.),t,.5)*(.92+.16*fbm2(g*.06))*(1.+.35*lump)*(1.+.05*mown(p.x,4.)*(1.+dot(normalize(vP-cameraPosition),F[0])*1.5))*(1.-.22*seam)*(1.-.24*crumb);
  vec2 q=texN(8,g*1.6).xy*.6;s.n=normalize(s.ng+vec3(q.x,0.,-q.y));s.rough=.82;s.f0=.035;s.trans=.05;cover=0.;rub=sat(1.+lump*.8);
 }else if(hard){
  float run=exp(-sq((h.x-abs(p.x)-5.)/6.)-sq(p.y/7.))+.8*exp(-sq(p.x/(h.x*.8))-sq(p.y/(h.y*.45))),damp=smoothstep(.52,.74,fbm2(g*.085+21.)+.10*lump);
  s.alb=vec3(.405,.318,.205)*mix(vec3(1.),soil(g),.45)*(1.+.42*lump)*(.80+.40*fbm2(g*.055+7.))*(1.+.10*sat(run)*(fbm2(g*.7)+.2))*(1.-.30*damp);s.n=normalize(s.ng+vec3(lump,0.,-lump)*.22);s.rough=mix(.95,.80,damp);s.f0=.03;cover=0.;
  vec2 q=vec2(dot(p,vec2(.94,.34)),dot(p,vec2(-.34,.94)));s.alb*=1.-.07*smoothstep(.55,.75,vnoise(vec2(q.x*.12,q.y*2.6)))*seen(.5);paint=.42*smoothstep(.30,.62,fbm2(g*.4+3.));rub=sat(.8+lump*1.8);
  verge(s,s0,g,vec3(.115,.15,.055),min(h.x-abs(p.x),h.y-abs(p.y))+1.8,1.1);
 }
 else{
  // Natural pitches wear first in front of the goals and along the middle.
  float wear=exp(-sq((h.x-abs(p.x)-5.)/7.)-sq(p.y/8.))*1.2+exp(-sq(p.x/(h.x*.75))-sq(p.y/(h.y*.34)))*.75,n=fbm2(g*.16+3.)+.35*(vnoise(g*1.3)-.5);
  // The grounds of the old days wear like the common round them; today's are watered and mown in bands.
  bool old=vM==4;grass(s,g,tint,old?(uCo2.w<.5?.42:.3):.35*uCo2.y);if(!old)s.alb*=1.+mown(p.x,5.5)*(.03+.12*dot(normalize(vP-cameraPosition),F[1]));
  float b=(uCo.z>=${REBUILT}&&uCo.z<${PLASTIC}?.88:uCo2.y)*smoothstep(.42,.78,wear*.62+n*.5);if(old)b*=.2+.5*smoothstep(.40,.62,fbm2(g*.23+11.)); // seen from above, worn in scraps and not in round stains
  b=mix(b,smoothstep(-.18,.18,b-.50-lump*.55),seen(.22)*.85);
  s.alb=mix(s.alb,vec3(.30,.232,.132)*soil(g)*(1.+.3*lump),b*(.70+.25*sat(wear)));s.rough=mix(s.rough,.96,b);s.trans*=1.-b;cover*=1.-b;paint=.80-.3*b;rub=sat(1.05+lump*1.6);
 }
 float m=kind==1||kind==5?soccer(p,h):kind==2?rugby(p,h):kind==3?hockey(p,h):kind==4?tennis(p,h):0.;
 // Two small pitches share the sheet of the large one, marked in yellow across it.
 if(kind==5){float side=p.x<0.?-1.:1.;s.alb=mix(s.alb,vec3(.62,.54,.10),soccer(vec2(p.y,p.x-side*h.x*.5),vec2(h.y-1.4,h.x*.5-2.6))*.75);}
 if(vM==4)paint*=.55*smoothstep(.35,.6,fbm2(g*.3));
 m*=paint*rub;s.alb=mix(s.alb,vec3(.74,.75,.72),m);s.trans*=1.-m;
}
// Up to the late fifties the course lay two to three metres lower than the road right up to its wall, with an open drain at the foot of it.
// The sheet slopes there, so the slope is cut away along the ray: down to the lower ground, into the drain, or against the wall.
// Half the width of the strip and the depth at the wall run on from corner to corner in the first two colours. vQ: negative where it is paved
// once the drain is covered, more than 50 where there is no drain, and when it was filled.
// Squared granite in courses. Every stone has its own tone; joints lie back; damp and moss climb from the foot.
vec3 masonry(vec2 q,float px,out float joint){
 float r=floor(q.y/.31),w=.52+.40*hash11(r*2.9+1.),x=(q.x+3.*hash11(r*1.7+3.))/w;vec2 e=vec2(min(fract(x),1.-fract(x))*w,min(fract(q.y/.31),1.-fract(q.y/.31))*.31);float h=hash12(vec2(floor(x),r));
 joint=(1.-smoothstep(.010,.012+px,min(e.x,e.y)))*min(1.,.024/px);return mix(vec3(1.),vec3(1.10,1.,.86),h)*(.80+.36*fract(h*7.7));
}
void nullah(inout Surf s,vec3 tint){
 float hw=vTint.r*16.,dp=vTint.g*6.,B=vQ.z>50.?0.:mix(2.,4.6,sat(dp));vec3 V=normalize(vP-cameraPosition);mat3 F=tangentFrame(s.ng,vP,vUv);vec2 o=normalize(F[1].xz),l=normalize(F[0].xz);
 float up=F[1].y/max(length(F[1].xz),.2),a=dot(V.xz,o),g=-V.y,y=vUv.y,k=dp/max(2.*hw,.1),D=k*(y+hw),n=g+a*(up-k),edge=hw-B;
 float tw=a>1e-4?(hw-y)/a:1e6,t=n>1e-4?D/n:1e6;int hit=0;
 if(tw<t){t=tw;hit=1;}
 else if(B>0.&&y+a*t>edge){float td=n>1e-4?(D+1.5)/n:1e6,ti=a<-1e-4?(edge-y)/a:1e6;t=min(td,min(tw,ti));hit=t==tw?1:t==ti?2:3;}
 vec3 P=vP+V*t;float w=y+a*t,u=vUv.x+dot(V.xz,l)*t,la=dot(uSunDir.xz,o),rim=vP.y+up*(hw-y),foot=rim-dp,low=foot-P.y;
 // in the shadow of the wall, or of the drain's own edge
 float sun=1.;if(la>0.)sun=step(rim+1.9,P.y+(hw-w)/la*uSunDir.y);else if(low>.02)sun=step(foot,P.y+(w-edge)/max(-la,.001)*uSunDir.y);
 float far=hw-w;cover=0.;
 if(hit==0){
  vec2 g2=vec2(P.x,-P.z);cover=1.;s.ng=normalize(s.ng+vec3(0.,4.,0.));grass(s,g2,tint*mix(B>0.?.62:.9,1.,smoothstep(B,B+5.,far)),.4);
  float tu=vnoise(g2*2.6)*.6+vnoise(g2*6.3+4.)*.4;s.alb*=mix(1.,.55+.9*tu,seen(.22));s.ao*=mix(B>0.?.6:.85,1.,sat(far/6.));blades(s,g2,.16,0.);
 }else{
  vec2 q=vec2(u,P.y);vec3 c;float px=eMin*1.6+.002,j=0.;s.ng=s.n=hit==3?vec3(0.,1.,0.):vec3(o.x,0.,o.y)*(hit==1?-1.:1.);
  if(hit<3){
   vec3 pale=hit==2?vec3(.20,.18,.145):uCo.z<1.36?vec3(.40,.35,.27):vec3(.60,.565,.48),m=masonry(q,px,j);float weep=abs(fract(u/2.6)-.5)*2.6,h=P.y-foot;
   c=mix(vec3(1.),texA(3,q*.42)/vec3(.2342,.2015,.1643),.45)*pale*m*(1.-.62*j)*(.84+.28*fbm2(q*vec2(.35,.9)));
   // weep holes leave dark tongues; the foot stands in the damp
   float wet=(exp(-sq(weep/.05))+.6*exp(-sq((weep+.05*sin(h*9.))/.13)))*step(h,.95)*step(.35,hash11(floor(u/2.6)+.5))+.8*(1.-smoothstep(-.2,1.1,h+.9*(fbm2(vec2(u*.8,h*.6))-.5)));
   c*=mix(vec3(1.),vec3(.40,.44,.34),sat(wet));s.n=normalize(s.n+vec3(l.x,0.,l.y)*(hash12(floor(q*vec2(1.7,3.2)))-.5)*.16);
  }else{float m=hw-B*.5,stream=1.-smoothstep(.7,1.1,abs(w-m+.3*sin(u*.13))+.25*(vnoise(vec2(u*1.3,w*2.))-.5));c=mix(texA(5,vec2(u,w)*.42)/vec3(.383,.375,.355)*vec3(.15,.145,.115)*(1.+lump),vec3(.03,.035,.025),stream*.8);s.n=stream>.5?normalize(s.n+vec3(vnoise(vec2(u,w)*3.+uTime)-.5,0.,vnoise(vec2(w,u)*3.-uTime)-.5)*.05):s.n;s.rough=mix(.92,.09,stream);s.f0=mix(.035,.02,stream);}
  s.alb=c;if(hit<3){s.rough=.93;s.f0=.035;}s.ao=(low>.02?mix(.8,.38,sat(low/1.5)):mix(1.,.8,sat((rim-P.y)/2.6)))*(1.-.4*j);
 }
 s.sun=sun;
}
// Sand as the harrow leaves it: marks of the tines along the track, one pass beside the other, and the hooves that came after.
void harrowed(inout Surf s,vec2 g,vec3 tint,float busy){
 mat3 F=tangentFrame(s.ng,vP,vUv);vec2 r=vUv,sl=vec2(0.);float w=r.y+.18*(vnoise(vec2(r.x*.11,1.))-.5);vec3 t=vec3(w*.31,r.x*.019,15.);
 float h=sqrt(texture(tAlb,t,uBias).g),dh=sqrt(texture(tAlb,t+vec3(.010,0.,0.),uBias).g)-h,see=seen(.13),deep=0.,press=.18+.75*smoothstep(.30,.72,vnoise(vec2(r.x*.13,w*.55)))*(.55+.45*vnoise(vec2(r.x*.9,w*1.7)+9.));vec3 grit=texA(0,R1*g*.71)/vec3(.5565,.5342,.487);
 vec3 c=tint*mix(vec3(1.),grit,.8)*(.86+.28*fbm2(g*.11))*(1.+.42*lump)*mix(1.,.90+.21*h,press)*(1.+.055*mown(w,2.2));
 float ridge=line(fract(w/2.2+.5)*2.2-1.1,.05);c*=1.+.12*ridge;
 if(see>0.){for(int i=0;i<3;i++){float n=float(i);vec3 q=prints(r+n*vec2(3.71,1.93),.41-.075*n,busy*(.75-.10*n)*smoothstep(.18,.62,vnoise(r*vec2(.33,.8)+n*7.)));sl+=q.xy;deep=max(deep,q.z);}sl*=see;deep*=see;}
 c*=mix(1.-.07*busy,1.-.30*deep,see);
 s.alb=c;s.n=normalize(s.ng+F[1]*(dh*-.7*press+sl.y*.85)+F[0]*sl.x*.85+vec3(lump,0.,-lump)*.18);s.ao=1.-.35*deep;s.rough=.95;s.f0=.03;cover=0.;
}
// Rails and their posts are far too thin for a shadow map. Their shadows are worked out along the ray to the sun: at which height does it
// pass over the line of the rail, and what stands there? vR: metres outwards from the two nearest rails, length of the loop, their sides.
float strut(float r,float k,float a,float b,float h0,float h1){float d=k-b,h=abs(d)<1e-3?-1.:(a-r)/d;return h>h0&&h<h1?h:-1.;}
float railShadow(vec2 dx,vec2 dy){
 vec4 q=vec4(dFdx(vR.xy),dFdy(vR.xy));vec2 u=vec2(dFdx(vUv.x),dFdy(vUv.x));if(min(abs(vR.x),abs(vR.y))>12.||uSunDir.y<.03)return 1.;
 vec2 S=vec2(uSunDir.x,-uSunDir.z)/max(uSunDir.y,.06);float det=dx.x*dy.y-dx.y*dy.x,lit=1.,e=exp2(uBias),near=.0093*length(vec3(S,1.));if(abs(det)<1e-9)return 1.;
 float want=uCo2.w<.5?(uCo.z<2.5?4.5:2.9):uCo2.w<1.5?2.9:uCo.z<4.26?3.:2.7,gap=vR.z/floor(vR.z/want+.5),ks=dot(vec2(u.x*dy.y-u.y*dx.y,u.y*dx.x-u.x*dy.x)/det,S);
 for(int j=0;j<2;j++){
  float r=j==0?vR.x:vR.y,side=(j==0?mod(vR.w,2.):floor(vR.w*.5))>.5?1.:-1.;if(abs(r)>12.||uCo2.w>1.5&&uCo.z>4.15&&uCo.z<4.365)continue;
  vec2 d=j==0?q.xz:q.yw;float k=dot(vec2(d.x*dy.y-d.y*dx.y,d.y*dx.x-d.x*dy.x)/det,S),top=uCo2.w<.5?1.12:uCo2.w<1.5?1.12:1.17,half0=(uCo2.w<.5?.09:.07)*abs(k)+(uCo2.w<.5?.02:.055),f=length(d)*e+near*top;
  lit*=1.-min(1.,2.*half0/f)*sat((half0-abs(r+k*top))/f+.5);
  // posts: upright, braced until the fifties, bent like a goose's neck today
  bool goose=uCo2.w>1.5&&uCo.z>4.26;float w=goose?.03:.05;
  for(int i=0;i<2;i++){float h=goose?(i==0?strut(r,k,side*.62,side*-.24,0.,.66):strut(r,k,side*1.09,side*-.96,.66,1.13)):i==0?strut(r,k,side*.07,0.,0.,1.1):uCo.z<2.5?strut(r,k,side*.70,side*-.63,0.,.95):-1.;if(h<0.)continue;
   float x=vUv.x+ks*h,c=abs(fract(x/gap+.5)-.5)*gap,m=abs(k)>.02?ks/k:0.,g0=length(u-m*d)*e+near*h;lit*=1.-min(1.,2.*w/g0)*sat((w-c)/g0+.5);}
 }
 return lit;
}
// Grass creeps into a strip of sand or tar from its edges and never keeps a straight line.
void verge(inout Surf s,Surf s0,vec2 g,vec3 tint,float edge,float reach){
 float e=edge-reach*(vnoise(g*2.3)*.7+vnoise(g*7.1+3.)*.5-.42)-lump*.10,k=1.-smoothstep(-.5,.5,e/max(.03,eMax));if(k<=0.)return;
 Surf t=s0;float c=cover;cover=1.;grass(t,g,tint,.25);float had=cover;over(s,t,k);cover=mix(c,had,k);
}
void surface(inout Surf s){
 int z=int(vQ.x+.5);vec2 g=vec2(vP.x,-vP.z);vec3 tint=vTint.rgb*vTint.rgb;Surf s0=s;bool green=true;float tall=0.,lean=0.;measure(g);if(uCo2.w>1.5&&z!=2&&z!=5&&z!=6)tint*=mix(vec3(1.22,1.09,1.),vec3(1.),smoothstep(4.15,4.4,uCo.z));float shade=railShadow(dFdx(g),dFdy(g)),rail=min(abs(vR.x),abs(vR.y));
 if(z==0){
  float w=vUv.y,rel=w-vQ.z,wob=w+.24*(vnoise(vec2(vUv.x*.12,floor(w/3.04)))-.5);vec2 r=vUv;mat3 F=tangentFrame(s.ng,vP,vUv);vec3 V=normalize(vP-cameraPosition);grass(s,g,tint,uCo2.w<1.5?.32:.04);
  // Mown to and fro along the track: no band has quite the tone of the last
  float m=mown(wob,3.04)*(uCo2.w<.5?.45:1.);lean=m*.10;s.alb*=1.+m*(.045+.14*dot(V,F[0]))+.07*(hash11(floor(wob/3.04)+3.)-.5);
  // The favoured line beside the rail is cut up by hooves and filled again with sandy soil.
  float run=.08+exp(-sq((rel-3.6)/2.9)),busy=run*uCo2.y,see=seen(.13);
  float scuff=smoothstep(.52,.80,vnoise(r*vec2(.28,1.3))*.6+vnoise(r*vec2(1.1,3.7)+5.)*.4+lump*.35)*busy;
  s.alb=mix(s.alb,mix(vec3(.135,.140,.055),vec3(.18,.142,.078)*soil(g),.5+lump),scuff*.7);cover*=1.-.6*scuff;
  vec3 a=vec3(0.),b=a;if(see>0.&&busy>.01){for(int i=0;i<2;i++){float n=float(i);vec3 q=prints(r+n*vec2(3.71,1.93),.37-.08*n,busy*.85*smoothstep(.2,.7,vnoise(r*vec2(.3,.9)+n*7.)));a=q.z>a.z?q:a;}b=prints(r*vec2(.62,.8)+9.7,.41,busy*.20);}
  vec3 earth=vec3(.20,.15,.085)*soil(g),fill=mix(vec3(.150,.158,.066),s.alb,.35);
  s.alb=mix(mix(s.alb,earth,busy*.10),mix(mix(s.alb,fill*(1.+lump),b.z*.7*smoothstep(-.35,.15,lump+.2)),earth*.62,a.z*.85),see);cover*=1.-max(a.z,b.z)*see;s.n=normalize(s.n+(F[0]*a.x+F[1]*a.y)*.9*see);s.ao*=1.-.4*a.z*see;
  // Under the rails no machine comes: the grass stands long there and dries at the tips
  float uncut=1.-smoothstep(.16,.40,rail+.20*(vnoise(r*vec2(1.9,3.))-.5));
  s.alb*=mix(vec3(1.),vec3(.92,.84,.80)*(1.+1.2*lump),uncut);tall=mix(uCo2.w<1.5?.07:.095,.26,uncut);cover=max(cover,uncut);
  float old=vQ.y>0.?1.-smoothstep(-.02,.02,uCo.z-vQ.y+.03*(fbm2(g*.05)-.5)):0.;if(old>0.){Surf t=s0;float c=cover;harrowed(t,g,vec3(.527,.440,.287),.6);cover=c*(1.-old);over(s,t,old);}
 }else if(z==1){grass(s,g,tint,vQ.y);float tu=vnoise(g*2.6)*.6+vnoise(g*6.3+4.)*.4;s.alb*=mix(1.,.45+1.1*tu,seen(.22)*sat(vQ.y*1.6));tall=.08+.24*vQ.y;}
 else if(z==2){
  tableSurface(s,vM,vUv,vP,tint);green=false;
  if(vQ.z>vQ.y){ // a service road between edges: two ruts, sand and soil drifted to the sides, grass coming in
   float e=min(vUv.y-vQ.y,vQ.z-vUv.y),mid=vUv.y-(vQ.y+vQ.z)*.5+.3*(vnoise(vec2(vUv.x*.07,2.))-.5),rut=exp(-sq((abs(mid)-.80)/.24)),dr=(1.-smoothstep(.10,.75,e+.8*(vnoise(g*1.7)-.5)-lump*.3))*.8;
   s.alb*=1.+.10*rut-.08*lump;s.alb=mix(s.alb,vec3(.30,.255,.17)*soil(g),dr*.85);s.rough=mix(s.rough,.95,dr);verge(s,s0,g,vec3(.12,.155,.06),e,.34);tall=.09;}
 }else if(z==3){
  grass(s,g,tint,vQ.y);tall=.055;
  if(uCo2.w<.5&&uCo2.z<=0.){ // short cuts across the common, trodden bare by a whole town
   vec2 q=g+14.*vec2(fbm2(g*.017)-.5,fbm2(g*.017+9.)-.5);float e=min(min(boxd(vec2(.84*(q.x-40.)-.54*(q.y+130.),.54*(q.x-40.)+.84*(q.y+130.)),vec2(260.,.0)),boxd(vec2(.45*(q.x-120.)-.89*(q.y+118.),.89*(q.x-120.)+.45*(q.y+118.)),vec2(210.,.0))),boxd(q-vec2(300.,-246.),vec2(230.,.0))),k=(1.-smoothstep(.15,.75,e-lump*.6+.5*(vnoise(g*.7)-.5)))*(.25+.5*smoothstep(.3,.6,fbm2(g*.05+2.)));
   s.alb=mix(s.alb,vec3(.33,.26,.16)*soil(g),k);cover*=1.-k;}
  if(uCo2.z>0.){
   vec2 e=pxOf(g);float px=max(max(e.x,e.y),.02);vec4 m=(texture(tPath,(g-uPathA.xy)*uPathA.zw,uBias)*255.-128.)/20.;
   float a=sat(m.r/px+.5),b=sat(m.g/px+.5),c=sat(m.b/px+.5);cover*=1.-max(max(a,b),c);
   if(c>0.){Surf t=s0;t.alb=vec3(.085,.066,.045)*soil(g)*(1.+lump);t.n=normalize(s0.ng+vec3(lump,0.,lump)*.5);t.rough=.96;over(s,t,c);}
   if(a>0.){Surf t=s0;tableSurface(t,${MAT.paver},g,vP,vec3(.33,.27,.225));t.alb=mix(t.alb,vec3(.42,.41,.38),sat((.16-m.r)/px+.5));t.alb*=1.-.35*line(m.r-.17,.012);over(s,t,a);}
   if(b>0.){Surf t=s0;t.alb=vec3(.27,.095,.062)*(1.+.5*lump)*(.9+.2*fbm2(g*.2));t.rough=.9;t.alb=mix(t.alb,vec3(.6),line(m.g-.12,.03)*.8);over(s,t,b);}
  }
 }else if(z==4){pitch(s,g,tint);tall=.045;}
 else if(z==5){tint=vQ.y<0.?vec3(.306,.279,.232):vec3(.133,.163,.0517);if(uCo.z<vQ.w){nullah(s,vec3(.115,.127,.05));green=false;}else if(vQ.y<0.){tableSurface(s,vM,vUv,vP,tint);green=false;}else{grass(s,g,tint,.4);tall=.12;}}
 else if(z==6){harrowed(s,g,tint,uCo2.w<.5?.62:uCo2.w<1.5?.55:.5);if(vQ.z>vQ.y){verge(s,s0,g,vec3(.115,.15,.055),min(vUv.y-vQ.y,vQ.z-vUv.y),.42);tall=.13;}}
 else if(z==7){
  // Parade ring: a rubber walk round a lawn.
  vec2 h=vQ.yz;float e=boxd(vUv,h-6.)-6.,f=max(pxOf(vUv.x),pxOf(vUv.y));grass(s,g,tint,0.);tall=.05;
  Surf t=s0;t.alb=vec3(.30,.13,.085)*(1.+.5*lump);t.rough=.9;over(s,t,sat((e+4.2)/f+.5));cover*=1.-sat((e+4.2)/f+.5);t.alb=vec3(.62,.61,.57);over(s,t,max(line(e+4.2,.08),line(e+.06,.08)));
 }
 float raw=uCo.y>0.&&z!=2&&z!=5?smoothstep(-.07,.07,uCo.y*1.35-.17-fbm2(g*.045+3.)-lump*.12):0.;
 if(raw>0.){ // subsoil in patches, sand where it has been spread already, wheel ruts here and there
  Surf t=s0;vec2 r=vec2(dot(g,vec2(.92,.39)),dot(g,vec2(-.39,.92)));float track=vnoise(vec2(r.x*.05,r.y*1.1)),ruts=smoothstep(.56,.66,track)*smoothstep(.46,.60,fbm2(g*.035+9.)),tread=.5+.5*sin(r.x*21.+3.*r.y);
  t.alb=mix(vec3(.215,.140,.086),vec3(.40,.325,.215),smoothstep(.40,.62,fbm2(g*.017+4.)+lump*.2))*soil(g)*(.66+.62*fbm2(g*.21))*(1.+.6*lump)*(1.-(.24+.22*tread*seen(.3))*ruts);
  t.n=normalize(s.ng+vec3(vnoise(g*.9)-.5+lump*.6,0.,vnoise(g*.9+7.)-.5-lump*.6)*.6);t.ao=1.+min(0.,lump)*.8;t.rough=.96;over(s,t,raw);cover*=1.-raw;}
 if(tall>0.)blades(s,g,tall,lean);
 if(z!=5)s.sun*=shade;
 if(green){float w=uScene.x;s.alb*=1.-.34*w;s.rough=mix(s.rough,z==6||raw>.5?.5:.72,w*.7);s.n=normalize(mix(s.n,s.ng,w*.35));float pd=smoothstep(.60,.70,fbm2(g*.3)+uRain.y*.16-.05)*uRain.y*(z==6||raw>.5?1.:.06);s.rough=mix(s.rough,.05,pd);s.n=normalize(mix(s.n,s.ng,pd*.9));}
 // The masts stand all round, so the share of their light is even; the relief still shows on the side away from the oval.
 vec2 o=vec2(270.,243.)-vP.xz;float relief=clamp(1.+.95*dot(s.n.xz-s.ng.xz,o/max(length(o),1.)),.45,1.7)*mix(1.,s.ao,.8);
 s.emit+=s.alb/PI*max(vec3(0.),flood(vP,vec3(0.,1.,0.),1.)*1.15*relief-lamps(vP,vec3(0.,1.,0.))-spill(vP,vec3(0.,1.,0.)));
}
`
const GROUND_IN={attributes:'in vec4 aQ,aR;flat out vec4 vQ;out vec4 vR;',vmain:'vQ=aQ;vR=aR;'}
// Kits and stamped parts: the material table plus floodlight. Lamp faces shine only while the masts are lit.
const GEAR=FLOOD+`
// Clipped leaves: every cell of a few centimetres is a leaf with its own tilt and tone; farther away only the clumps are left.
void leaves(inout Surf s,vec2 u){
 float px=pxOf(u.x)+pxOf(u.y),show=1.-smoothstep(.020,.060,px),best=9.,h=0.,a=fbm2(u*1.3+vP.xz*.2);
 if(show>0.){vec2 q=u/.052;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 c=floor(q)+vec2(i,j),r=hash22(c),d=q-c-r;float e=dot(d,d)*(.6+.8*r.y);if(e<best){best=e;h=fract(r.x*17.3+r.y*31.7);}}}else best=.2;
 vec3 n=vec3(hash11(h*91.3),hash11(h*47.1),hash11(h*13.7))-.5,m=vec3(vnoise(u*6.),vnoise(u*6.+5.),vnoise(u*6.+9.))-.5;
 s.alb*=mix(.72,1.26,smoothstep(.3,.7,a))*mix(vec3(1.),vec3(.62+.80*h,.66+.70*h,.70+.40*h)*(1.18-.8*best),show);s.n=normalize(s.n+m*.6+n*1.3*show);s.trans=.12;s.ao=mix(1.,1.-.75*sat(best),show)*mix(.75,1.,a);s.rough=.6;
}
// Sheds were covered with palm leaves sewn into mats: courses that lap like slates, no two of one tone, held down by split bamboo.
void matting(inout Surf s,vec2 u,vec3 tint){
 float px=pxOf(u.y)+.4*pxOf(u.x),rag=.16*(vnoise(vec2(u.x*5.3,floor(u.y/.58)*7.))-.5)+.08*(vnoise(vec2(u.x*27.,3.))-.5),row=u.y/.58+rag,j=floor(row),f=row-j,x=u.x/1.7+hash11(j*3.7+1.)*5.,i=floor(x),h=hash12(vec2(i,j)+.5),e=min(fract(x),1.-fract(x))*1.7;
 float near=1.-smoothstep(.010,.045,px),mid=1.-smoothstep(.10,.32,px),rib=vnoise(vec2(u.x*43.,u.y*1.7+j*5.))*.6+vnoise(vec2(u.x*17.+j*9.,u.y*.9))*.4;
 vec3 c=tint*mix(.76,1.20,h)*mix(vec3(1.04,1.,.92),vec3(.95,.98,1.04),hash12(vec2(j,i)+7.))*(.70+.60*fbm2(vec2(u.x*.9,u.y*.27)+tint.r*40.));c*=1.+.9*near*(rib-.5)+.22*mid*(vnoise(vec2(u.x*9.,u.y*.8+j*3.))-.5);
 float shade=smoothstep(.84,1.,f)*mid;c*=1.+mid*.16*(1.-smoothstep(0.,.10,f));s.ao*=1.-.5*shade;c*=1.-.34*shade-.22*(1.-smoothstep(.004,.02+px,e))*near;
 float b=(fract(u.y/1.74+.32)-.5)*1.74,w=.026,pole=min(1.,2.*w/max(px,1e-4))*sat((w-abs(b))/max(px,.003)+.5);c*=1.-.40*mid*sat((.075-abs(b+.06))/.05);c=mix(c,vec3(.36,.29,.16)*(.7+.5*vnoise(vec2(u.x*3.1,floor(u.y/1.74)))),pole*.9);
 s.alb=c;s.rough=.92;s.f0=.03;s.n=normalize(s.n+vec3((rib-.5)*.5*near,-.18*(f-.5)*mid+.7*sat(1.-abs(b)/w)*sign(-b)*near,0.));
}
void surface(inout Surf s){
 vec3 tint=vTint.rgb*vTint.rgb;
 if(vM==${MAT.lamp}){
  float f=max(0.,dot(normalize(cameraPosition-vP),s.ng));s.alb=vec3(.5,.52,.53);s.rough=.14;s.f0=.08;float warm=1.-smoothstep(.6,.76,tint.b),beam=1.;
  if(vUv.x>50.){ // the face of a floodlight, uv from its middle: rim, ribbed bowl behind glass, bulb
   vec2 q=vUv-100.;float r=length(q),px=pxOf(q.x)+pxOf(q.y),k=1.-smoothstep(.25,.9,px),rim=smoothstep(.86,.90,r),bulb=exp(-sq(r/.26)),ribs=.5+.5*sin(atan(q.y,q.x)*18.);
   s.alb=mix(s.alb,mix(vec3(.30,.31,.32)*(.55+.75*r)*(.86+.22*ribs)+bulb*.45,vec3(.10,.105,.11),rim),k);s.rough=mix(s.rough,.45,rim*k);beam=mix(1.,(1.-.93*rim)*(.55+.75*exp(-r*r*1.6)+1.3*bulb),k);}
  s.emit=tint*mix(uCo.x,uCo2.x,warm)*(.8+mix(24.,3.,warm)*f*f*f*f)*beam;return;}
 tableSurface(s,vM,vUv,vP,tint);
 if(vM==${MAT.turf})leaves(s,vUv);
 else if(vM==${MAT.bark})matting(s,vUv,tint);
 else if(vM==${MAT.paint}){ // paint comes off wood in flakes
  float px=pxOf(vUv.x)+pxOf(vUv.y),p=uCo.z,old=p<1.36?.45:p<2.2?.0:p<2.6?1.:p<3.1?.15:.55,n=vnoise(vUv*vec2(31.,8.)+floor(vP.xz*.3)*3.1)*.62+vnoise(vUv*vec2(120.,47.))*.38,k=smoothstep(-.012,.014,n-.815+.105*old)*(1.-smoothstep(.006,.020,px));
  s.alb=mix(s.alb,vec3(.20,.17,.13)*(.7+.6*vnoise(vUv*vec2(190.,14.))),k);s.rough=mix(s.rough,.85,k);s.ao*=1.-.25*k;}
 s.emit+=s.alb/PI*max(vec3(0.),flood(vP,s.n,0.)*.62-spill(vP,s.n));
}
`
// Stamped copies know when they exist, and far copies step aside where a detailed one stands.
const STAMP={attributes:'in vec2 aWin;'+COURSE,vertex:`void displace(inout vec3 p,inout vec3 n){
#ifdef USE_INSTANCING
 float k=smoothstep(-.001,.012,uCo.z-aWin.x)*(1.-smoothstep(-.012,.001,uCo.z-aWin.y));vec3 o=instanceMatrix[3].xyz;
 #ifdef STEP_ASIDE
 if(distance(o,uEye)<STEP_ASIDE)k=0.;
 #endif
 p=k>.01?vec3(p.x,p.y*k,p.z):vec3(0.);
#endif
}`}
// ---- blades of grass round the camera: a lattice that travels with it, each tuft keeping its own place in the world
const BLADE_V=COURSE+`
in vec4 aCell; // cell x, cell z, lattice step, reach
uniform sampler2D tField;uniform vec4 uFieldA;uniform vec4 uWind;out vec4 vG; // site point, height up the blade, kind
vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
void displace(inout vec3 p,inout vec3 n){
 float st=aCell.z;vec2 c=floor(uEye.xz/st)+aCell.xy,r=h2(c+st*13.7),r2=h2(c*1.31+7.7),w=(c+r)*st;float d=distance(w,uEye.xz);
 vec4 f=texture(tField,(vec2(w.x,-w.y)-uFieldA.xy)*uFieldA.zw);float H=uCo2.w<.5?f.g:uCo2.w<1.5?f.b:f.a;H=H<0.?(uCo.z<${PLASTIC}?-H:0.):H;
 // Fewer tufts with distance; a tuft shrinks into the ground before it goes.
 float in0=st<.3?1.:smoothstep(4.6,6.4,d),keep=(1.-smoothstep(aCell.w*.35,aCell.w,d))*in0;float k=smoothstep(r2.x*.8,r2.x*.8+.2,keep)*(1.-uCo.y);H*=k*(.7+.6*r2.y);
 vec2 e=normalize(uEye.xz-w+1e-4);float a=(r.y-.5)*1.9;e=mat2(cos(a),sin(a),-sin(a),cos(a))*e;vec2 t=vec2(e.y,-e.x),q=t*(.18+.13*st);
 if(H>.012)for(float i=-1.;i<2.;i+=2.){vec2 o=w+q*i;vec4 g=texture(tField,(vec2(o.x,-o.y)-uFieldA.xy)*uFieldA.zw);if(abs(uCo2.w<.5?g.g:uCo2.w<1.5?g.b:g.a)<.012)H=0.;}
 if(H<.012){p=vec3(w.x,-99.,w.y);vG=vec4(0.);return;}
 float up=p.y,sway=(sin(uTime*1.9+w.x*.55+w.y*.4)*.5+sin(uTime*3.7+w.x*1.9)*.2+.35)*uWind.z;
 vec2 b=w+t*p.x*(.42+.3*st)+e*(up*H*.35*(r.x-.5))+uWind.xy*sway*H*.55*up*up;
 p=vec3(b.x,f.r+.035+up*H,b.y);n=normalize(vec3(e.x*.45,1.,e.y*.45));vG=vec4(w.x,-w.y,up,r2.x);
}`
const BLADE_F=FLOOD+`
in vec4 vG;uniform sampler2D tBlade;
void surface(inout Surf s){
 vec4 t=texture(tBlade,vec2(vUv.x+floor(vG.w*8.)*.125,vUv.y),uBias);if(t.a<.42)discard;
 vec3 c=vTint.rgb;float w=fract(vG.w*7.3),far=smoothstep(3.5,11.,distance(vP,cameraPosition)),dry=uCo2.w<.5?.42:uCo2.w<1.5?.3:0.;
 if(w<2.*dry*smoothstep(.44,.70,fbm2(vG.xy*.075+11.)+.34*(fbm2(vG.xy*.62+3.)-.5)))discard; // the same bare patches as on the ground
 s.alb=mix(vec3(1.),t.rgb/vec3(.0709,.1224,.0301),.75)*vec3(.100,.146,.043)*turfTone(vG.xy)*mix(mix(.74,1.22,vG.z),1.12,far)*(w>.94?vec3(1.5,1.2,1.05):vec3(1.));s.ao=mix(mix(.82,1.,vG.z),1.,far);
 vec3 V=normalize(cameraPosition-vP);s.n=normalize(vec3(V.x*.35,1.,V.z*.35));s.ng=s.n;s.rough=.78;s.f0=.022;s.trans=.35;s.alb*=1.-.25*uScene.x;s.rough=mix(s.rough,.66,uScene.x);
 s.emit+=s.alb/PI*max(vec3(0.),flood(vP,vec3(0.,1.,0.),1.)*1.15-lamps(vP,vec3(0.,1.,0.))-spill(vP,vec3(0.,1.,0.)));
}
`
// ---- people in the stands: rows of figures cut out of long strips
const CROWD=FLOOD+`
float limb(vec2 p,vec2 a,vec2 b,float r){vec2 q=p-a,d=b-a;return length(q-d*sat(dot(q,d)/dot(d,d)))-r;}
void surface(inout Surf s){
 // Everybody sits facing the course: head, trunk, arms, knees, shins and shoes, each a flat shape with a rounded shade. In a full house some throw up their arms.
 float c=floor(vUv.x/.56),row=floor(vTint.r*255.+.5);vec2 r=hash22(vec2(c,row*3.1+1.)),q=vec2(vUv.x-(c+.5)*.56+(r.y-.5)*.12,vUv.y);if(r.x>uCo.w)discard;
 vec2 e=hash22(vec2(c*1.7,row+40.));vec3 h=hash32(vec2(c,row*7.)),k=hash32(vec2(row*5.+3.,c));float wild=uCo.w*step(.5,uCo.w),hop=abs(sin(uTime*(3.+4.*e.y)+c));q.y=(q.y+.02)/(.95+.09*e.x)-.03*hop*wild;
 vec2 a=vec2(abs(q.x),q.y),d=q-vec2((e.y-.5)*.05,1.15);bool early=uCo.z<3.,skirt=h.z<(early?.3:.16),hat=uCo.z<1.5?h.y>.4:h.y>.92,paper=k.z<.3,cheer=wild>0.&&k.x<.22;
 float wide=.92+.16*k.y,head=length(d*vec2(1.,.76))-.083,neck=max(a.x-.045,abs(q.y-1.02)-.05),trunk=max(a.x-wide*(mix(.150,.200,smoothstep(.52,.92,q.y))-.13*sq(sat((q.y-.90)/.13))),max(.44-q.y,q.y-1.03));
 vec2 el=cheer?vec2(.27,1.02):vec2(.235,.70),ha=cheer?vec2(.22+.05*sin(uTime*7.+c),1.27):paper?vec2(.075,.64):vec2(.10,.53);
 float arm=limb(a,vec2(.185*wide,.93),el,.050),fore=limb(a,el,ha,.040),hand=length(a-ha)-.038,leg=min(limb(a,vec2(.10,.52),vec2(.12,.45),.085),limb(a,vec2(.12,.44),vec2(.105+.03*k.y,.08),.056)),shoe=length((a-vec2(.115+.03*k.y,.035))*vec2(1.,1.5))-.055,dress=skirt?max(a.x-mix(.20,.16,sat(q.y*2.-.4)),abs(q.y-.40)-.17):1.,card=paper?max(a.x-.105,abs(q.y-.70)-.075):1.,brim=hat?max(abs(d.x)-.135,abs(d.y-.055)-.014):1.;
 float all=min(min(min(head,neck),min(trunk,arm)),min(min(fore,hand),min(min(leg,shoe),min(dress,min(card,brim)))));if(all>0.)discard;
 vec3 skin=mix(vec3(.44,.285,.20),vec3(.33,.20,.135),e.x),hair=k.y>.86?vec3(.24,.23,.22):vec3(.028,.022,.019),top=h.x<.34?mix(vec3(.045),vec3(.12,.13,.17),h.y):h.x<.66?mix(vec3(.50),vec3(.66,.64,.60),h.y):.10+.40*h*h,low=k.x<.45?vec3(.030,.034,.050):k.x<.7?vec3(.055,.075,.125):k.x<.85?vec3(.26,.22,.16):vec3(.13);if(early){top=mix(vec3(dot(top,vec3(.33))),top,.35);low=k.x<.5?low:vec3(.48,.45,.38);}
 vec3 col;float round0;
 if(card<0.){col=vec3(.62,.61,.57)*(.86+.14*step(.35,fract(q.y*46.)));round0=1.;}
 else if(hand<0.){col=skin;round0=.9;}else if(brim<0.){col=vec3(.55,.50,.40);round0=.8;}
 else if(head<0.){float cap=d.y-.018-.05*smoothstep(.03,.08,abs(d.x));col=cap>0.||h.z>.72&&abs(d.x)>.052?(hat?(uCo.z<1.5?vec3(.55,.50,.40):top):hair):skin*(1.-.45*exp(-sq((d.y+.004)/.010))*smoothstep(.006,.02,abs(d.x))*smoothstep(.06,.045,abs(d.x)));round0=sqrt(max(.1,1.-sq(d.x/.085)));}
 else if(min(arm,fore)<0.){bool bare=fore<arm&&h.y>.45;col=bare?skin:top*.92;round0=sqrt(max(.12,1.-sq(1.+min(arm,fore)/.045)));}
 else if(trunk<0.&&q.y>.55){col=top*(.90+.2*vnoise(q*vec2(17.,9.)+c));if(h.x>=.34&&h.x<.66&&!skirt)col*=1.-.35*exp(-sq(q.x/.006));round0=sqrt(max(.15,1.-sq(a.x/.22)));}
 else if(dress<0.){col=skirt&&k.x<.5?top:low*1.4;round0=.9-.3*vnoise(vec2(q.x*30.,c));}
 else if(leg<0.){col=skirt?skin*.9:low;round0=sqrt(max(.15,1.-sq(1.+leg/.06)))*mix(.75,1.,smoothstep(.36,.5,q.y));}
 else if(neck<0.){col=skin*.62;round0=1.;}else{col=k.y>.5?vec3(.02):vec3(.30,.28,.25);round0=.8;}
 s.alb=col*mix(.55,1.,round0);s.rough=.9;s.ao=mix(.45,1.,smoothstep(.0,.6,q.y));s.emit+=s.alb/PI*max(vec3(0.),flood(vP,s.n,.35)*.75-spill(vP,s.n));
}
`
// ---- the ground: one sheet of quads and triangles per era
const Z={turf:0,rough:1,paved:2,field:3,pitch:4,nullah:5,sand:6,ring:7}
const PLAIN=[124,150,95,0] // square root of a neutral grass tint; the shader multiplies by the texture
const GRASS=c=>[...tone(c),0],PAVE=(m,c)=>[...tone(c),MAT[m]]
const UP=[0,1,0]
class Sheet{
 constructor(level){this.level=level;this.r=[];this.none=[99,99,1,0];this.p=[];this.g=[];this.t=[];this.c=[];this.q=[];this.i=[];this.count=0;this.cache=new Map()}
 slope(x,y){const a=1.5,l=this.level;if(l(x,y)<FLOOR+.06)return UP;const X=(l(x-a,y)-l(x+a,y))/(2*a),Y=(l(x,y-a)-l(x,y+a))/(2*a),n=1/hypot(X,Y,1);return [X*n,n,-Y*n]}
 vertex(x,y,u,v,q,c,flat,nor,r=this.none){const n=nor||(flat?[0,1,0]:this.slope(x,y));this.p.push(x,flat||this.level(x,y),-y);this.g.push(...n);this.t.push(u,v);this.c.push(...c);this.q.push(...q);this.r.push(...r);return this.count++}
 // Corners counter-clockwise in plan, each [x,y,u,v]; flat gives one level for all of them.
 face(P,q,c,flat){const k=P.map(a=>this.vertex(a[0],a[1],a[2],a[3],q,c,flat,undefined,a[4]));for(let i=1;i<k.length-1;i++)this.i.push(k[0],k[i],k[i+1])}
 // Rows of quads side by side with a loop. cuts(i) lists offsets from the line; pick(x,y,row,i) says what lies there; rails(i) where rails run.
 strips(loop,cuts,pick,rails=()=>[]){
  const n=loop.n;let A=cuts(0);for(let i=0;i<n;i++){const j=(i+1)%n,B=cuts(j),s0=i*loop.d,s1=s0+loop.d
   for(let k=0;k<A.length-1;k++){if(A[k+1]-A[k]<.03&&B[k+1]-B[k]<.03)continue
    const a=loop.off(i,A[k]),b=loop.off(i,A[k+1]),c=loop.off(j,B[k+1]),d=loop.off(j,B[k]),x=(a[0]+c[0])/2,y=(a[1]+c[1])/2,w=pick(x,y,k,i);if(!w)continue
    if(w.world){this.face([a,b,c,d].map(p=>[...p,...p]),w.q,w.c);continue}
    // metres from the two rails that are nearest to this row, and whether they are outer ones
    const R=rails(i),Q=rails(j),mid=(A[k]+A[k+1])/2,o=R.map((_,e)=>e).sort((e,f)=>abs(R[e]-mid)-abs(R[f]-mid)),side=(R[o[0]]>1?1:0)+(R[o[1]]>1?2:0),near=(L,v)=>[o.length?v-L[o[0]]:99,o.length>1?v-L[o[1]]:99,loop.L,side]
    this.face([[...a,s0,A[k],near(R,A[k])],[...b,s0,A[k+1],near(R,A[k+1])],[...c,s1,B[k+1],near(Q,B[k+1])],[...d,s1,B[k],near(Q,B[k])]],w.q,w.c)}
   A=B}
 }
 // A flat area with holes, triangulated
 area(ring,holes,q,c,flat){
  const V=r=>r.map(p=>new T.Vector2(p[0],p[1])),all=[...ring,...holes.flat()],b=this.count;for(const [x,y] of all)this.vertex(x,y,x,y,q,c,flat)
  for(const [i,j,k] of T.ShapeUtils.triangulateShape(V(ring),holes.map(V))){const A=all[i],B=all[j],C=all[k];(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0])>0?this.i.push(b+i,b+j,b+k):this.i.push(b+i,b+k,b+j)}
 }
 geometry(){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(this.p),3));g.setAttribute('normal',new T.BufferAttribute(new Float32Array(this.g),3));g.setAttribute('uv',new T.BufferAttribute(new Float32Array(this.t),2));g.setAttribute('aR',new T.BufferAttribute(new Float32Array(this.r),4))
  g.setAttribute('aTint',new T.BufferAttribute(new Uint8Array(this.c),4,true));g.setAttribute('aQ',new T.BufferAttribute(new Float32Array(this.q),4));g.setIndex(this.count<65536?new T.BufferAttribute(new Uint16Array(this.i),1):new T.BufferAttribute(new Uint32Array(this.i),1));g.computeBoundingSphere();return g
 }
}
// Football pitches and tennis courts that were marked out on the grass before those of today: centre, half size, angle, kind
const OLD_PITCHES=[[112,-157,45,27,3.3,1],[210,-162,45,26,3.3,1],[302,-164,45,26,3.3,1],[176,-274,45,27,-22.5,1],[267,-312,45,27,-22.5,1],[92,-239,40,25,-22.5,1],[300,-229.5,45,26,-10,1],[410,-250,45,28,-48,1],[392,-156,18,11,3.3,4],[392,-181,18,11,3.3,4]]
const PITCHES58=[[112,-151,42,24,3.3,1],[210,-161,45,25,3.3,1],[302,-164,45,25,3.3,1],[156,-220,38,23,-22.3,1],[230,-251,42,24,-22.3,1],[322,-289,43,24,-22.3,1],[314,-224,40,24,-10,1],[413,-258,42,26,-48,1],[392,-156,18,11,3.3,4],[392,-181,18,11,3.3,4]]
const rect=([x,y,a,b,deg])=>{const c=cos(deg*PI/180),s=sin(deg*PI/180);return [[-a,-b],[a,-b],[a,b],[-a,b]].map(([u,v])=>[x+u*c-v*s,y+u*s+v*c,u,v])}
const within=(r,x,y)=>{let o=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if(a[1]>y!==b[1]>y&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])o=!o}return o}
const upto=(w,lim)=>w.map(v=>min(v,lim))
// The survey gives the marked lines; artificial grass runs on a little beyond them. Pitches 9 and 10 lie in one sheet with 11 beside it.
function pitchesToday(course){
 const o=[];course.pitches.forEach((f,i)=>{if(i===3||i===12)return
  const P=pairs(f),a=hypot(P[1][0]-P[0][0],P[1][1]-P[0][1]),b=hypot(P[2][0]-P[1][0],P[2][1]-P[1][1]),d=a>=b?[P[1][0]-P[0][0],P[1][1]-P[0][1]]:[P[2][0]-P[1][0],P[2][1]-P[1][1]],grass=i===4||i===11,run=i===2?0:i===13?-.8:grass?1.2:2.1,inset=i===2?1.6:i===13?2.6:0,h=[max(a,b)/2,min(a,b)/2]
  o.push({i,at:[(P[0][0]+P[2][0])/2,(P[0][1]+P[2][1])/2,h[0]+run,h[1]+run,Math.atan2(d[1],d[0])*180/PI],lines:[h[0]-inset,h[1]-inset],kind:[1,1,5,0,1,1,0,1,2,1,3,1,0,1,2][i],look:grass?0:i===13?2:i===10||i===2?3:i===8||i===9?5:1})})
 return o
}
function groundSheets(ctx,loops){
 const {city,height}=ctx,{old,sand58,now}=loops,course=city.course,level=(x,y)=>max(height(x,y),FLOOR-.02)+.055,flat=FLOOR+.055,out=[]
 const home=(x,y)=>y>-150&&y>-128-.52*max(0,x-430),front=x=>x>206&&x<548
 const rough=(d=.35,c='#5f6a3a')=>({q:[Z.rough,d,0,0],c:GRASS(c)}),pave=(m,c)=>({q:[Z.paved,0,0,0],c:PAVE(m,c),world:1}),T0=(rail,c='#5b6b3b')=>({q:[Z.turf,0,rail,0],c:GRASS(c)}),S0=(c,a=0,b=0)=>({q:[Z.sand,a,b,0],c:GRASS(c)})
 // The first course was narrower on the hospital's side: 24 m between its rails in the view of about 1933, 30 m from the stands on.
 const W22=out.wide22=old.p.map(([x,y])=>y>-150?mix(24.4,WIDE,smooth(90,235,x)):x<150?mix(24.4,WIDE,smooth(-172,-232,y)):WIDE)
 // Open drain along the wall and the forecourt of the stands (dark line at the foot of the wall in the same view): covered from the
 // north-west down to the hospital between 1956 and early 1967
 const drain=x=>x>205?3.004+.016*sat((480-x)/275):3.12+.034*sat((205-x)/205),lower=(x,y)=>x>-36&&x<470&&home(x,y)&&!(x>424&&x<436)
 const brink=old.reach([[578,-190],[560,-160],...shift(FRONT,6.3).reverse(),[197,-74.2],...LIMIT_OLD.slice(9)],20)
 // 1922 and the fifties share the outer half
 const before=(sheet,W,lim,fifties)=>{
  const wide=i=>W.length?W[i]:W,rim=i=>max(wide(i)+4.2,min(lim[i]-.08,brink[i]-.2)),at=i=>old.off(i,rim(i)),deep=i=>{const [x,y]=at(i);return lower(x,y)?max(0,level(x,y)+2.68)*smooth(-36,-14,x)*smooth(206,176,x):0},inner=i=>max(wide(i)+3.3,rim(i)-mix(5.2,13,sat(deep(i)/1.1)))
  const cuts=i=>{const w=wide(i),m=lim[i],e=rim(i);return [w,w+.7,w+3.2,inner(i),e,...[.25,.5,.75,1].map(f=>mix(e,max(e,m),f))]}
  // The strip before the wall: its shader works out the lower ground from slope, width and depth, so these must run on evenly from station
  // to station. Hence true cross slopes as normals, and small pieces where the sheet is twisted.
  const station=i=>{const a=old.off(i,inner(i)),b=at(i),za=level(...a),zb=level(...b),w=rim(i)-inner(i),up=(zb-za)/w,m=old.m[i];return {P:[...a,za,...b,zb,w/2,deep(i)],n:[-up*m[0],1,up*m[1]]}}
  const slope=(i,x,y)=>{
   const A=station(i),B=station((i+1)%old.n),twist=abs(A.P[5]-A.P[2]-B.P[5]+B.P[2])+abs(A.P[7]-B.P[7]),S=twist>.04?3:1,W=twist>.04?4:1,paved=front(x)&&fifties,id=[]
   for(let a=0;a<=S;a++){const f=a/S,p=A.P.map((v,n)=>mix(v,B.P[n],f)),N=A.n.map((v,n)=>mix(v,B.n[n],f)),l=hypot(...N),q=[Z.nullah,p[6]*(paved?-1:1),p[7]+(x<-12?100:0),drain(x)]
    for(let b=0;b<=W;b++){const g=b/W;id.push(sheet.vertex(mix(p[0],p[3],g),mix(p[1],p[4],g),(i+f)*old.d,p[6]*(2*g-1),q,[min(255,p[6]/16*255),min(255,p[7]/6*255),0,paved?MAT.concrete:0],mix(p[2],p[5],g)||1e-5,N.map(v=>v/l)))}}
   for(let a=0;a<S;a++)for(let b=0;b<W;b++){const k=a*(W+1)+b,j=k+W+1;sheet.i.push(id[k],id[k+1],id[j+1],id[k],id[j+1],id[j])}
  }
  sheet.strips(old,cuts,(x,y,k,i)=>{
   if(k===3&&lower(x,y)){slope(i,x,y);return}
   if(front(x)&&home(x,y)&&k>1)return fifties?pave('concrete','#8d877b'):k>4?pave('ground','#8c8068'):rough(.45,'#5f6b3a')
   if(home(x,y)&&k===7)return pave('ground','#857a62')
   return rough(k<1?.15:.5,k<1?'#66753f':'#5d673a')
  },i=>[wide(i)])}
 const field=(sheet,loop,w,holes,dry,c)=>{
  sheet.strips(loop,()=>[-9,-6,-3,0].map(v=>v+w),()=>({q:[Z.field,dry,0,0],c:GRASS(c)}),()=>[0])
  const ring=[];for(let i=0;i<loop.n;i++)ring.push(loop.off(i,w-8.5));sheet.area( // half a metre under the strip, so that no crack opens where the levels differ
  ring,holes.map(h=>h.map(p=>[p[0],p[1]])),[Z.field,dry,0,0],GRASS(c),flat)
 }
 const lay=(sheet,list)=>list.map(p=>{const r=rect(p.at);sheet.face(r,[Z.pitch,p.lines?p.lines[0]:p.at[2]-3.2,p.lines?p.lines[1]:p.at[3]-3,p.kind],[...tone(p.c||'#5e6d3b').slice(0,3),p.look],flat);return r})
 const limOld=old.reach(LIMIT_OLD,WIDE),limNow=now.reach(LIMIT_NEW,WIDE)
 { // ---- 1922 to 1955: turf outside, sand inside
  const s=new Sheet(level),holes=lay(s,OLD_PITCHES.map(a=>({at:a,kind:a[5],look:4,c:'#5f693b'})))
  s.strips(old,i=>[0,5,10,SAND,16,mix(16,W22[i],.35),mix(16,W22[i],.7),W22[i]],(x,y,k)=>k<3?S0('#a8977a',0,SAND):T0(SAND,'#646e3b'),i=>[0,SAND,W22[i]]);before(s,W22,limOld,false);field(s,old,0,holes,.42,'#5f693b');out.push(s)
 }
 { // ---- 1956 to 1973: the wide sand track of the photograph of 1958, later a sand lane with turf outside it
  const s=new Sheet(level),holes=lay(s,PITCHES58.map(a=>({at:a,kind:a[5],look:4,c:'#5f6b3b'}))),edge=sand58.reach(old.p.map((_,i)=>old.off(i,WIDE)),14.4),R=edge.map((v,i)=>min(v,mix(25.5,40,smooth(-145,-128,sand58.p[i][1]))))
  // Rough edge at the rail, sand, a grass margin at the outer rail, then the old turf where the two courses part
  const cuts=i=>{const r=R[i],m=max(14.2,r-4.6);return [-.8,.3,5,10,14,mix(14,m,.5),m,max(m,r),...[.34,.67,1].map(f=>mix(max(m,r),max(m,r,edge[i]),f))]}
  s.strips(sand58,cuts,(x,y,k)=>k<1?rough(.95,'#545f38'):k<4?S0('#c0b192',.3,14):k<6?{q:[Z.turf,3.13,16,0],c:GRASS('#5f6c3c')}:k<7?rough(.6,'#626b40'):T0(27,'#5f6c3c'),i=>[0,R[i]]);out.rail58=R;before(s,WIDE,limOld,true);field(s,sand58,-.8,holes,.3,'#5f6b3b');out.push(s)
 }
 { // ---- since 1973 the surveyed course, all turf since 1995 at the latest
  const s=new Sheet(level),holes=lay(s,pitchesToday(course)),inner=now.p,ring=pairs(course.other.find(o=>/parade/.test(o.name)).pts)
  s.strips(now,()=>[0,5,10,15,20,25,WIDE],()=>T0(0,'#52663a'),()=>[0,WIDE])
  const cuts=i=>{const m=limNow[i];return [WIDE,...upto([31.4,32.6,36.8],m),...[.34,.67,1].map(f=>mix(min(36.8,m),m,f))]}
  s.strips(now,cuts,(x,y,k)=>{
   if(front(x)&&home(x,y))return within(ring,x,y)?rough(.05,'#5a6a3a'):k?pave('paver','#8b7c6d'):rough(.1,'#5a693a')
   if(k===2)return {q:[Z.paved,32.6,36.8,0],c:PAVE('asphalt','#5c5b58')};return rough(k<2?.12:.3,'#566339')
  },()=>[0,WIDE])
  // Inside the rail: a grass edge, the riding track, the service road; the club's pitches and the big screen leave less room for them
  const tight=[...holes,[[288.4,-127.9],[224.2,-124.7],[232,-150],[285,-150]]],room=now.p.map((p,i)=>{let d=9.6;const m=now.m[i];for(const h of tight)for(let k=0;k<4;k++){const a=h[k],b=h[(k+1)%4],n=5;for(let t=0;t<n;t++){const q=lerp2(a,b,t/n),x=q[0]-p[0],y=q[1]-p[1];if(abs(x*m[1]-y*m[0])<14)d=min(d,-(x*m[0]+y*m[1])-.5)}}return max(1,d)}),inwards=[-1,-.955,-.52,-.49,-.05,0]
  s.strips(now,i=>inwards.map(v=>v*room[i]),(x,y,k,i)=>{const r=room[i];return k===1?{q:[Z.paved,r*-.955,r*-.52,0],c:PAVE('asphalt','#625f5b')}:k===3?S0('#8f8068',r*-.49,r*-.05):rough(.1,'#596738')},()=>[0,WIDE])
  const line=[];for(let i=0;i<now.n;i++)line.push(now.off(i,-room[i]));out.line=line;s.area(now.p.map((_,i)=>now.off(i,-room[i]+min(.5,room[i]*.02+.04))),holes.map(h=>h.map(p=>[p[0],p[1]])),[Z.field,.22,0,0],GRASS('#5a673a'),flat)
  // The garden between the fence and the road
  const a=spreadLine(GARDENSIDE.slice(1),44),b=spreadLine(ROADSIDE,44);for(let i=0;i<43;i++)for(let k=0;k<6;k++){const f=k/6,g=(k+1)/6,P=[lerp2(a[i],b[i],f),lerp2(a[i],b[i],g),lerp2(a[i+1],b[i+1],g),lerp2(a[i+1],b[i+1],f)];ccw(P);s.face(P.map(p=>[...p,...p]),[Z.field,.35,0,0],GRASS('#566339'))}
  out.push(s)
 }
 return {sheets:out,level,limOld,limNow,line:out.line,rail58:out.rail58,wide22:out.wide22}
}
const ccw=P=>{let a=0;P.forEach((p,i)=>{const q=P[(i+1)%P.length];a+=p[0]*q[1]-q[0]*p[1]});if(a<0)P.reverse();return P}
function spreadLine(P,n){const L=[0];for(let i=1;i<P.length;i++)L.push(L[i-1]+hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));const o=[];for(let k=0,i=1;k<n;k++){const t=L[L.length-1]*k/(n-1);while(i<P.length-1&&L[i]<t)i++;o.push(lerp2(P[i-1],P[i],sat((t-L[i-1])/(L[i]-L[i-1]||1))))}return o}

// ---- paths, running track and flower beds of the recreation ground as signed distances (metres, positive inside)
const FIELD={x0:-54,y0:-472,w:886,h:572,s:.7}
function pathTexture(city,loops,pitchRings){
 const {x0,y0,w,h,s}=FIELD,d=[0,1,2].map(()=>new Float32Array(w*h).fill(-6)),R=6
 const stroke=(ch,a,b,half)=>{
  const m=half+R,dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy||1,i0=max(0,floor((min(a[0],b[0])-m-x0)/s)),i1=min(w-1,Math.ceil((max(a[0],b[0])+m-x0)/s)),j0=max(0,floor((min(a[1],b[1])-m-y0)/s)),j1=min(h-1,Math.ceil((max(a[1],b[1])+m-y0)/s)),D=d[ch]
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x=x0+(i+.5)*s-a[0],y=y0+(j+.5)*s-a[1],t=sat((x*dx+y*dy)/L),e=half-hypot(x-dx*t,y-dy*t),k=j*w+i;if(e>D[k])D[k]=e}}
 const run=(ch,P,half,closed)=>{for(let i=closed?0:1;i<P.length;i++)stroke(ch,P[(i+P.length-1)%P.length],P[i],half)}
 const inner=loops.now.p,clear=(x,y)=>within(inner,x,y)&&!pitchRings.some(r=>within(r,x,y))
 // Paved walks: the mapped footpaths, and one round every pitch
 for(const r of city.roads){if(r.level||r.cls<3)continue;const P=pairs(r.pts);for(let i=1;i<P.length;i++)if(clear(...P[i-1])&&clear(...P[i]))stroke(0,P[i-1],P[i],max(.9,min(1.8,r.w/2)))}
 for(const r of pitchRings){const c=[(r[0][0]+r[2][0])/2,(r[0][1]+r[2][1])/2],q=r.map(p=>{const l=hypot(p[0]-c[0],p[1]-c[1]);return [c[0]+(p[0]-c[0])*(l+2.7)/l,c[1]+(p[1]-c[1])*(l+2.7)/l]});run(0,q,.95,true)}
 run(1,pairs(city.course.other.find(o=>/jogging/.test(o.name)).pts),1.9)
 // Crescent Garden: a walk down the middle, a play area with a soft floor, beds along the fence
 const a=spreadLine(GARDENSIDE.slice(1),40),b=spreadLine(ROADSIDE,40),mid=f=>a.map((p,i)=>lerp2(p,b[i],f));run(0,mid(.62).slice(2,38),1.35);run(0,[a[4],b[4]],1.2);run(0,[lerp2(a[20],b[20],.3),b[20]],1.5);run(1,mid(.36).slice(14,19),3.4);run(2,mid(.12).slice(1,39),.7)
 // Beds with shrubs where the walks leave corners between the pitches
 for(const [x,y,r] of BEDS)stroke(2,[x,y],[x+r*.8,y+r*.35],r)
 const px=new Uint8Array(w*h*4);for(let k=0;k<w*h;k++){for(let c=0;c<3;c++)px[k*4+c]=max(0,min(255,Math.round(d[c][k]*20+128)));px[k*4+3]=255}
 const t=new T.DataTexture(px,w,h,T.RGBAFormat,T.UnsignedByteType);t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true
 return {tex:t,d}
}
const BEDS=[[263,-228,3.4],[60,-212,3],[146,-206,3.6],[330,-238,3.6],[372,-250,3],[334,-300,3],[250,-318,2.6],[258,-342,3],[430,-318,3],[414,-360,3.4],[460,-268,2.6],[300,-148,2.6],[380,-168,2.6],[64,-136,3.2],[156,-128,2.6],[200,-150,0.1]]
// ---- how tall the grass stands, for the blades round the camera: level, then height in the three eras (negative: gone once the
// pitches are plastic)
function bladeField(sheets,paths){
 const {x0,y0}=FIELD,s=1,w=620,h=400,f=new Float32Array(w*h*4);for(let k=0;k<w*h;k++)f[k*4]=FLOOR+.055
 const tall=(q,c,e)=>q[0]===Z.turf?(q[1]?0:e===2?.115:.085):q[0]===Z.rough?.12+.2*q[1]:q[0]===Z.field?(e===2?.055:.075):q[0]===Z.pitch?(c===2||c===5&&e===2?0:c===1?-.045:c===3?-.045:.045):q[0]===Z.ring?.05:0
 sheets.forEach((S,e)=>{const P=S.p,I=S.i;for(let t=0;t<I.length;t+=3){
  const a=I[t],b=I[t+1],c=I[t+2],H=tall(S.q.slice(a*4,a*4+2),S.c[a*4+3],e),ax=P[a*3],ay=-P[a*3+2],bx=P[b*3],by=-P[b*3+2],cx=P[c*3],cy=-P[c*3+2],D=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);if(abs(D)<1e-6)continue
  const i0=max(0,floor((min(ax,bx,cx)-x0)/s-.5)),i1=min(w-1,Math.ceil((max(ax,bx,cx)-x0)/s)),j0=max(0,floor((min(ay,by,cy)-y0)/s-.5)),j1=min(h-1,Math.ceil((max(ay,by,cy)-y0)/s)),za=P[a*3+1],zb=P[b*3+1],zc=P[c*3+1]
  for(let j=j0;j<=j1;j++){const y=y0+(j+.5)*s;for(let i=i0;i<=i1;i++){const x=x0+(i+.5)*s,u=((x-ax)*(cy-ay)-(y-ay)*(cx-ax))/D,v=((bx-ax)*(y-ay)-(by-ay)*(x-ax))/D;if(u<-.02||v<-.02||u+v>1.02)continue;const k=(j*w+i)*4;f[k]=za+(zb-za)*u+(zc-za)*v
   let g=H;if(e===2&&S.q[a*4]===Z.field){const pi=min(FIELD.w-1,floor((x-x0)/FIELD.s)),pj=min(FIELD.h-1,floor((y-y0)/FIELD.s)),q=pj*FIELD.w+pi;if(max(paths.d[0][q],paths.d[1][q],paths.d[2][q])>-.3)g=0}f[k+1+e]=g}}
 }})
 const half=new Uint16Array(f.length);for(let k=0;k<f.length;k++)half[k]=T.DataUtils.toHalfFloat(f[k]);const t=new T.DataTexture(half,w,h,T.RGBAFormat,T.HalfFloatType);t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true
 return {tex:t,at:new T.Vector4(x0,y0,1/(w*s),1/(h*s)),level(x,y){const i=floor((x-x0)/s),j=floor((y-y0)/s);return i<0||j<0||i>=w||j>=h?null:f[(j*w+i)*4]}}
}
// ---- small things that are stamped many times
// Geometry drawn once with the kit; places = [x,y,z,degrees,scale z,scale xy,from,to]
function stamp(C,name,places,draw,{cast=true,aside=0,probe=false}={}){
 const k=new Kit({name,seed:7,detail:C.detail});draw(k);const g=k.solid.geometry();g.deleteAttribute('aPiece');const n=places.length,m=new T.InstancedMesh(g,undefined,n),win=new Float32Array(n*2),M=m.instanceMatrix.array
 places.forEach((p,i)=>{const a=(p[3]||0)*PI/180,h=p[4]??1,w=p[5]??1,c=cos(a)*w,s=sin(a)*w;M.set([c,0,-s,0,0,h,0,0,s,0,c,0,p[0],p[2],-p[1],1],i*16);win.set([p[6]??-9,p[7]??99],i*2)})
 g.setAttribute('aWin',new T.InstancedBufferAttribute(win,2));m.name=name;m.computeBoundingSphere();m.boundingSphere.radius+=4
 C.engine.add(m,aside?C.gear.aside:C.gear.stamp,{cast,probe});const lo=places.reduce((a,p)=>min(a,p[6]??-9),99),hi=places.reduce((a,p)=>max(a,p[7]??99),-9)
 C.stamps.push({m,lo,hi,tris:g.index.count/3*n,places});return m
}
// A round or flat bar along a line whose height changes: running rails.
function bar(k,P,profile,closed=true){
 const n=P.length,q=closed?n:n-1,m=profile.length,off=P.map((p,i)=>{const a=P[closed?(i+n-1)%n:max(0,i-1)],b=P[closed?(i+1)%n:min(n-1,i+1)],x=b[0]-a[0],y=b[1]-a[1],l=hypot(x,y);return [y/l,-x/l]}),nr=profile.map((p,i)=>{const a=profile[(i+m-1)%m],b=profile[(i+1)%m],x=b[1]-a[1],y=-(b[0]-a[0]),l=hypot(x,y)||1;return [x/l,y/l]})
 const w=profile.map((p,e)=>min(.112,hypot(p[0]-profile[(e+1)%m][0],p[1]-profile[(e+1)%m][1]))),g=profile.map((_,e)=>e%12*.125+.007) // each face on one board of the texture
 k.one(()=>{for(let i=0;i<q;i++){const j=(i+1)%n,L=hypot(P[j][0]-P[i][0],P[j][1]-P[i][1]),at=(t,e)=>[P[t][0]+off[t][0]*e[0],P[t][1]+off[t][1]*e[0],P[t][2]+e[1]],no=(t,e)=>[off[t][0]*e[0],off[t][1]*e[0],e[1]]
  for(let e=0;e<m;e++){const f=(e+1)%m;k.face([at(i,profile[e]),at(j,profile[e]),at(j,profile[f]),at(i,profile[f])],{uv:[[g[e],i*L],[g[e],i*L+L],[g[e]+w[e],i*L+L],[g[e]+w[e],i*L]],normals:[no(i,nr[e]),no(j,nr[e]),no(j,nr[f]),no(i,nr[f])]})}}})
}
const oval=(a,b,n,h=0)=>Array.from({length:n},(_,i)=>{const t=-PI/2+2*PI*i/n;return [a*cos(t),h+b*sin(t)]})
// ---- see-through fences: strips whose bars are cut out by the shader
const LACE_IN={attributes:'in vec4 aQ;flat out vec4 vQ;'+COURSE,vmain:'vQ=aQ;',vertex:'void displace(inout vec3 p,inout vec3 n){if(uCo.z<aQ.z-.001||uCo.z>=aQ.w)p=vec3(0.,-90.,0.);}'}
const LACE=FLOOD+`
flat in vec4 vQ; // pattern, height, from, to
float bars(float x,float pitch,float half0,float f){float d=abs(fract(x/pitch+.5)-.5)*pitch;return f>pitch*.5?min(1.,2.*half0/pitch):sat((half0-d)/f+.5);}
void surface(inout Surf s){
 vec2 u=vUv,f=pxOf(u)+1e-5;float h=vQ.y,c;int k=int(vQ.x+.5);
 float ends=max(sat((.035-abs(u.y-h+.035))/f.y+.5),sat((.03-abs(u.y-.14))/f.y+.5));
 if(k==0)c=max(ends,max(bars(u.x,.13,.011,f.x),bars(u.x,2.4,.035,f.x)));
 else if(k==1){float a=u.y*.62;c=max(ends,max(bars(u.x,2.2,.032,f.x),max(bars(u.x+a,.55,.018,f.x+f.y*.62),bars(u.x-a,.55,.018,f.x+f.y*.62))));}
 else if(k==2)c=max(max(bars(u.x,.12,.0032,f.x),bars(u.y,.12,.0032,f.y)),max(bars(u.x,6.,.05,f.x),sat((.03-abs(u.y-h+.03))/f.y+.5)));
 else if(k==3)c=max(ends,max(bars(u.x,2.5,.03,f.x),max(bars(u.x,.055,.0028,f.x),bars(u.y,.2,.004,f.y))));
 else{float a=u.x+u.y,b=u.x-u.y;c=max(max(bars(a,.075,.0022,f.x+f.y),bars(b,.075,.0022,f.x+f.y)),max(bars(u.x,3.,.03,f.x),sat((.025-abs(u.y-h+.025))/f.y+.5)));}
 if(c<fract(ign(gl_FragCoord.xy)+uScene.w*.61803399)*.98+.01)discard;
 tableSurface(s,vM,u,vP,vTint.rgb*vTint.rgb);s.ao=1.;s.trans=.1;s.emit+=s.alb/PI*flood(vP,s.n,.4)*.7;
}
`
// Lines of fence: [points, pattern, height, colour, material, from, to, closed]
function lace(C,list){
 const p=[],nn=[],uv=[],t=[],q=[],ix=[];let n=0
 for(const [P,kind,h,c,m,from,to,closed,kerb] of list){let u=0;const foot=q=>(kerb?max(C.level(...q),C.walk(...q)):C.level(...q))-.04;const N=P.length;for(let i=0;i<(closed?N:N-1);i++){const a=P[i],b=P[(i+1)%N],L=hypot(b[0]-a[0],b[1]-a[1]),cut=max(1,Math.round(L/8)),x=(b[1]-a[1])/L,y=-(b[0]-a[0])/L
  for(let e=0;e<cut;e++){const A=lerp2(a,b,e/cut),B=lerp2(a,b,(e+1)/cut),za=foot(A),zb=foot(B);p.push(A[0],za,-A[1],B[0],zb,-B[1],B[0],zb+h,-B[1],A[0],za+h,-A[1]);uv.push(u,0,u+L/cut,0,u+L/cut,h,u,h);u+=L/cut
   for(let k=0;k<4;k++){nn.push(x,0,-y);t.push(...tone(c),MAT[m]);q.push(kind,h,from,to)}ix.push(n,n+1,n+2,n,n+2,n+3);n+=4}}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(p),3));g.setAttribute('normal',new T.BufferAttribute(new Float32Array(nn),3));g.setAttribute('uv',new T.BufferAttribute(new Float32Array(uv),2));g.setAttribute('aTint',new T.BufferAttribute(new Uint8Array(t),4,true));g.setAttribute('aQ',new T.BufferAttribute(new Float32Array(q),4));g.setIndex(ix)
 const m=new T.Mesh(g,undefined);m.name='course fences';C.engine.add(m,C.engine.material({name:'course fence',side:T.DoubleSide,uniforms:C.U,varyings:'',surface:LACE,...LACE_IN}),{cast:false});C.extra+=ix.length/3;return m
}
// ---- running rails with their posts
const WHITE='#dedad0'
function rails(C){
 const {loops,level,kits}=C,wob=(i,q)=>.5*sin(i*1.93+q)+.32*sin(i*4.37+q*2.1)+.18*sin(i*9.7+q*.7) // posts sink and lean by a finger's breadth
 const line=(l,w,h,e=.012)=>l.p.map((_,i)=>{const o=w.length?w[i]:w,q=l.off(i,o+e*wob(i,o));return [q[0],q[1],level(q[0],q[1])+h+e*wob(i,o+4)]})
 const make=(name,fn,from,to,not)=>{const k=new Kit({name,detail:C.detail});fn(k);const b=C.raise(k,{assembled:false,probe:false,cast:false});kits.push({b,on:p=>p>=from&&p<to&&!not?.(p)})}
 const plank=[[-.02,-.09],[.02,-.09],[.02,.09],[-.02,.09]],pipe=oval(.062,.085,8)
 make('rails before 1956',k=>{k.mat('paint',WHITE);for(const w of [0,SAND,C.sheets.wide22])bar(k,line(loops.old,w,1.12),plank)},-9,FIFTIES)
 // In the late fifties the outer rail of the sand leaves the old one at the bends; the old one is drawn only where they part.
 const R58=C.sheets.rail58,s58=loops.sand58,out58=s=>{const t=s/s58.d,i=floor(t),n=s58.n;return mix(R58[i%n],R58[(i+1)%n],t-i)},ring58=s58.p.map((_,i)=>s58.off(i,R58[i])),apart=(x,y)=>{for(const q of ring58)if(hypot(q[0]-x,q[1]-y)<3.2)return false;return true}
 make('rails before 1973',k=>{k.mat('paint',WHITE);const r=oval(.055,.07,6);bar(k,line(s58,0,1.12),r);bar(k,ring58.map(q=>[...q,level(...q)+1.12]),r);let run=[];const L=line(loops.old,WIDE,1.12);[...L,null].forEach(q=>{if(q&&apart(q[0],q[1]))run.push(q);else{if(run.length>1)bar(k,run,r,false);run=[]}})},FIFTIES,SEVENTIES)
 make('rails of today',k=>{k.mat('plastic','#e4e2da');bar(k,line(loops.now,0,1.17,.006),pipe);bar(k,line(loops.now,WIDE,1.17,.006),pipe)},SEVENTIES,99,p=>p>4.15&&p<4.365)
 // Posts lean away from the horses on either rail: local +y points off the track
 const W22=C.sheets.wide22,out22=s=>{const l=loops.old,t=s/l.d,i=floor(t);return mix(W22[i%l.n],W22[(i+1)%l.n],t-i)}
 C.near=[]
 const posts=(l,w,gap,flip,from,to)=>{const n=Math.round(l.L/gap),o=[];for(let i=0;i<n;i++){const a=l.at(i*l.L/n,w.call?w(i*l.L/n):w),d=a[2]*180/PI+(flip?180:0);o.push([a[0],a[1],level(a[0],a[1])-.03,d,1,1,from,to])}return o}
 const wood=(k,brace)=>{k.mat('paint',WHITE);k.box(-.05,.02,0,.05,.12,1.2,'b');if(brace){k.face([[-.03,.12,.95],[.03,.12,.95],[.03,.72,.02],[-.03,.72,.02]].reverse());k.face([[-.03,.06,.92],[.03,.06,.92],[.03,.64,.02],[-.03,.64,.02]]);k.face([[.03,.06,.92],[.03,.12,.95],[.03,.72,.02],[.03,.64,.02]]);k.face([[-.03,.12,.95],[-.03,.06,.92],[-.03,.64,.02],[-.03,.72,.02]])}}
 // Beside the camera one sees how they are made. Kinds: 0 braced post with a plank, 1 post with a plank, 2 with a pole, 3 with a pipe
 const bolt=(k,x,y,z,r=.012)=>k.face(Array.from({length:6},(_,i)=>[x+r*cos(i*PI/3),y,z+r*sin(i*PI/3)]))
 const made=(k,kind)=>{const c=.012,ring=[[-.05+c,.02],[.05-c,.02],[.05,.02+c],[.05,.12-c],[.05-c,.12],[-.05+c,.12],[-.05,.12-c],[-.05,.02+c]]
  k.mat('paint',WHITE);k.stained(0,()=>k.prism(ring,-.05,.40,{top:false}),.9);k.prism(ring,.40,kind>1?1.1:1.2)
  if(!kind){k.stained(0,()=>{for(const [x,y0,y1] of [[.03,.36,.06],[-.03,.36,.06]])k.face(x>0?[[x,.64,-.02],[x,.72,-.02],[x,.42,.48],[x,.34,.48]]:[[x,.72,-.02],[x,.64,-.02],[x,.34,.48],[x,.42,.48]]);k.face([[-.03,.64,-.02],[.03,.64,-.02],[.03,.34,.48],[-.03,.34,.48]]);k.face([[.03,.72,-.02],[-.03,.72,-.02],[-.03,.42,.48],[.03,.42,.48]])},.8)
   for(const x of [.03,-.03])k.face(x>0?[[x,.34,.48],[x,.42,.48],[x,.12,.97],[x,.06,.97]]:[[x,.42,.48],[x,.34,.48],[x,.06,.97],[x,.12,.97]]);k.face([[-.03,.34,.48],[.03,.34,.48],[.03,.06,.97],[-.03,.06,.97]]);k.face([[.03,.42,.48],[-.03,.42,.48],[-.03,.12,.97],[.03,.12,.97]])}
  if(kind<2){k.mat('iron','#2b2822');k.face([[-.0035,-.0207,1.032],[.0035,-.0207,1.032],[.0035,-.0207,1.208],[-.0035,-.0207,1.208]]);k.mat('iron','#7d786c');for(const x of [-.036,.036])for(const z of [1.075,1.165])bolt(k,x,-.0235,z)}
  else{k.mat(kind===2?'paint':'plastic','#cfcbc0');bar(k,[[-.09,0,0],[.09,0,0]],kind===2?oval(.0605,.0755,8,1.12):oval(.068,.091,10,1.17),false)}
  k.mat('ground','#6b573b');k.lathe([[.17,-.02],[.115,.02],[.05,.032]],0,.07,0,8);if(!kind)k.lathe([[.12,-.02],[.075,.018],[.02,.026]],0,.67,0,7)}
 const close=(kind,name,from,to)=>{const far=C.stamps[C.stamps.length-1],m=stamp(C,name,far.places.slice(0,64),k=>made(k,kind),{cast:false});C.near.push({mesh:m,m:far.m.instanceMatrix.array,win:far.places,from,to})}
 stamp(C,'braced rail posts',[...posts(loops.old,0,4.5,1,-9,2.5),...posts(loops.old,SAND,4.5,0,-9,2.5),...posts(loops.old,out22,4.5,0,-9,2.5)],k=>wood(k,1),{aside:NEARPOST,cast:false});close(0,'braced posts near',-9,2.5)
 stamp(C,'rail posts before 1956',[...posts(loops.old,0,2.9,1,2.5,FIFTIES),...posts(loops.old,SAND,2.9,0,2.5,FIFTIES),...posts(loops.old,out22,2.9,0,2.5,FIFTIES)],k=>wood(k,0),{aside:NEARPOST,cast:false});close(1,'plank posts near',2.5,FIFTIES)
 stamp(C,'rail posts before 1973',[...posts(loops.old,WIDE,2.9,0,FIFTIES,SEVENTIES).filter(q=>apart(q[0],q[1])),...posts(s58,0,2.9,1,FIFTIES,SEVENTIES),...posts(s58,out58,2.9,0,FIFTIES,SEVENTIES)],k=>wood(k,0),{aside:NEARPOST,cast:false});close(2,'pole posts near',FIFTIES,SEVENTIES)
 stamp(C,'rail posts before 1995',[...posts(loops.now,0,3,1,SEVENTIES,4.15),...posts(loops.now,WIDE,3,0,SEVENTIES,4.15)],k=>wood(k,0),{aside:NEARPOST,cast:false});close(3,'pipe posts near',SEVENTIES,4.15)
 // Goosenecks came with the rebuilding of 1995 (the photograph of 1993 has straight posts): far ones are simple, the few beside the camera are round and have their sockets
 const goose=[...posts(loops.now,0,2.7,1,4.365,99),...posts(loops.now,WIDE,2.7,0,4.365,99)],path=[[0,.62,0],[0,.5,.55],[0,.3,.93],[0,.1,1.1],[0,0,1.13]]
 stamp(C,'goosenecks',goose,k=>{k.mat('plastic','#e4e2da');k.tube([path[0],path[1],path[3]],.036,3)},{aside:NEARPOST,cast:false})
 const near=stamp(C,'goosenecks near',goose.slice(0,64),k=>{k.mat('plastic','#e4e2da');k.tube([...path.slice(0,2),[0,.41,.76],[0,.21,1.03],[0,.07,1.085]],.03,10);k.mat('panel','#b9b7ae');k.cylinder(0,.62,-.02,.10,.047,.042,10);k.stained(0,()=>k.cylinder(0,.62,-.02,.035,.085,.085,10),.8);k.mat('plastic','#d3d0c6');k.box(-.05,-.045,1.06,.05,.07,1.10,'');bar(k,[[-.10,0,0],[.10,0,0]],oval(.0675,.0905,12,1.17),false);k.mat('iron','#57544d');for(const z of [1.12,1.22])k.face([[-.012,-.0695,z-.012],[.012,-.0695,z-.012],[.012,-.0695,z+.012],[-.012,-.0695,z+.012]])},{cast:false})
 {const far=C.stamps.find(s=>s.places===goose);C.near.push({mesh:near,m:far.m.instanceMatrix.array,win:goose,from:4.365,to:99})}
 for(const q of C.near){q.mesh.frustumCulled=false;const i=C.stamps.findIndex(s=>s.m===q.mesh);q.tris=C.stamps[i].tris/64;C.stamps.splice(i,1);q.mesh.geometry.attributes.aWin.array.fill(0).forEach((_,j,a)=>a[j]=j%2?99:-9)}
}
const NEARPOST=22,SPRINKLER=[25,-121.5]
// ---- floodlight masts
function masts(C){
 const {level,height}=C,lamp=(k,x,y,z,r,tilt,round)=>k.frame(x,y,z,r,()=>{ // looks along its -y, tilted down
  const w=round?.27:.3,d=.34,t=tilt*PI/180,c=cos(t),q=sin(t),P=(a,b,e)=>[a,b*c-e*q,e*c+b*q]
  const n=round||4,disc=Array.from({length:n},(_,i)=>{const g=(i+.5)/n*2*PI,q=round?1:1/max(abs(cos(g)),abs(sin(g)))*.97;return [100+q*cos(g),100+q*sin(g)]}),ring=(rr,y0)=>Array.from({length:n},(_,i)=>{const g=(i+.5)/n*2*PI;return P(rr*cos(g)*(round?1:1.414),y0,rr*sin(g)*(round?1:1.2))}),A=ring(w,0),B=ring(w*(round?.45:.8),d)
  k.mat('panel','#565b5e');for(let i=0;i<n;i++){const j=(i+1)%n;k.face([A[j],A[i],B[i],B[j]])}k.face(B.slice().reverse());k.mat('lamp','#ffffff');k.face(ring(w*.97,-.004),{uv:disc})
 })
 const pole=(k,r0,r1,h,n=8)=>k.lathe([[r0,0],[mix(r0,r1,.5),h*.5],[r1,h]],0,0,0,n)
 // The tall ones of the night course: one column, five decks of square lamps that look inwards, two working platforms.
 // Local -x looks at the course.
 stamp(C,'tall masts',TALL.map(([x,y,o])=>[x,y,level(x,y)-.1,o,1,1,TALLER,99]),k=>{
  k.mat('concrete','#8d887d');k.cylinder(0,0,0,.5,.95,.95,10);k.mat('panel','#8b9093');pole(k,.46,.2,38.6,10);k.cylinder(0,0,.5,.62,.62,.62,8)
  for(let d=0;d<5;d++){const z=33.2+d*1.18;k.mat('panel','#6d7276');k.box(-.42,-1.95,z-.06,-.3,1.95,z+.06,'');k.box(-.3,-.06,z-.05,.1,.06,z+.05,'');for(let i=0;i<5;i++)lamp(k,-.44,-1.6+i*.8,z-.3+.02*i,-90,24-d*2)}
  k.mat('panel','#767b7e');for(const z of [22.5,27.2,32]){k.box(-.8,-.8,z,.8,.8,z+.07,'');for(const s of [-.8,.76]){k.box(s,-.8,z+1,s+.04,.8,z+1.05,'');k.box(-.8,s,z+1,.8,s+.04,z+1.05,'')}}
  k.box(.32,-.2,2.5,.36,-.16,38,'tb');k.box(.32,.16,2.5,.36,.2,38,'tb')
 },{probe:true})
 // Pitch masts: a crown of lamps on a galvanised pole with a dark padded foot
 stamp(C,'pitch masts',CROWNS.map(([x,y,h])=>[x,y,FLOOR,x*7%90,h/15,1,REBUILT-.05,99]),k=>{
  k.mat('panel','#a3a7a8');pole(k,.17,.09,14.7,8);k.mat('rubber','#2f3a46');k.cylinder(0,0,0,2,.27,.27,8);k.mat('panel','#8d9294');for(let i=0;i<4;i++){const a=i*PI/4,c=cos(a),s=sin(a);k.face([[-.95*c,-.95*s,14.62],[.95*c,.95*s,14.62],[.95*c,.95*s,14.7],[-.95*c,-.95*s,14.7]]);k.face([[.95*c,.95*s,14.62],[-.95*c,-.95*s,14.62],[-.95*c,-.95*s,14.7],[.95*c,.95*s,14.7]])}
  for(let i=0;i<8;i++){const a=i/8*360;lamp(k,.98*cos((a-90)*PI/180),.98*sin((a-90)*PI/180),14.4,a,34,8)}
 })
 // The football club's own: two decks on both faces
 stamp(C,'club masts',CLUB.map(([x,y,h])=>[x,y,FLOOR,(Math.atan2(-(y+290),470-x)*180/PI+360)%360,h/22,1,REBUILT-.05,99]),k=>{
  k.mat('panel','#a3a7a8');pole(k,.3,.14,22,8);for(const z of [20.2,21.5]){k.box(.1,-1.5,z,.2,1.5,z+.1,'');for(let i=0;i<4;i++)lamp(k,.24,-1.2+i*.8,z-.2,90,28)}
 })
 // The floodlights of October 1973, kept through the rebuilding: slim poles 31 m apart outside the track, three rows of round lamps
 // at the top. Along the stands they stood on the infield side.
 const l=C.loops.now,n=Math.round((l.L+2*PI*WIDE)/31.4),first=[];let i0=0,near=1e9;for(let i=0;i<l.n;i++){const q=l.off(i,WIDE+3.4),d=hypot(q[0]-57.5,q[1]+79);if(d<near){near=d;i0=i}}
 for(let i=0;i<n;i++){const s=i0*l.d+i*l.L/n,a=l.at(s,WIDE+3.4),inner=a[0]>205&&a[0]<600&&a[1]>-250&&a[1]>-100-.55*max(0,a[0]-430),b=inner?l.at(s,-1.7):a;first.push([b[0],b[1],level(b[0],b[1])-.1,b[2]*180/PI+(inner?-90:90),1,1,LIT-.012,TALLER+.02])}
 stamp(C,'floodlights of 1973',first,k=>{
  k.mat('panel','#8a8578');pole(k,.19,.1,20,8);k.mat('panel','#6e6a60');for(let d=0;d<3;d++){const z=18+d*.86;k.box(-.2,-1.1,z,-.12,1.1,z+.08,'');for(let i=0;i<4;i++)lamp(k,-.26,-.96+i*.64,z-.05,-90,26,9)}k.box(-.5,-.5,17,.5,.5,17.05,'')
  // step ladder, working platform with its rail, struts of the cross arms, switch box on a plinth
  for(const y of [-.17,.17])k.box(.27,y-.018,1.9,.31,y+.018,17.9,'tb');for(let z=2.2;z<17.8;z+=.62)k.box(.28,-.17,z,.30,.17,z+.028,'lrb');for(const z of [5,9,13,16.6])k.box(.08,-.03,z,.29,.03,z+.05,'lb');for(const y of [-.5,.47]){k.box(-.5,y,17.95,.5,y+.03,18,'b');k.box(-.5,y,17.05,-.47,y+.03,18,'tb')}
  for(const s of [-1,1])k.one(()=>{const F=[[-.13,s*.08,17.35],[-.13,s*.08,17.45],[-.13,s*.98,19.74],[-.13,s*.98,19.64]];k.face(s>0?F:F.slice().reverse());k.face((s>0?F.slice().reverse():F).map(q=>[q[0]-.03,q[1],q[2]]))})
  k.mat('concrete','#9a958a');k.cylinder(0,0,0,.28,.42,.40,8);k.mat('panel','#6f756f');k.box(.18,-.26,.75,.42,.26,1.75);k.mat('iron','#2d2f2c');k.box(.42,-.02,1.1,.435,.02,1.3,'l');k.mat('panel','#77756c');k.box(.19,-.05,1.75,.25,.05,17,'tbl')
 })
 // Masts on the pitches of the seventies
 stamp(C,'pitch masts of the seventies',[[92,-140,14],[114,-150,13.5],[67,-186,14],[156,-118,14],[126,-140,19],[73,-158,19.8],[214,-150,15],[262,-222,15],[176,-226,15],[330,-240,15]].map(([x,y,h])=>[x,y,FLOOR,x*5%90,h/14,1,3.36,4.2]),k=>{k.mat('panel','#b3b1a8');pole(k,.16,.09,13.6,8);for(let i=0;i<8;i++){const a=i/8*360;lamp(k,.85*cos((a-90)*PI/180),.85*sin((a-90)*PI/180),13.5,a,36,8)}})
}
// ---- grandstands. Front lines run left to right as seen from the track, so "out" is always toward the horses.
const lens=P=>{const L=[0];for(let i=1;i<P.length;i++)L.push(L[i-1]+hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));return L}
function sub(P,s0,s1){const L=lens(P),at=s=>{let i=1;while(i<P.length-1&&L[i]<s)i++;return lerp2(P[i-1],P[i],(s-L[i-1])/(L[i]-L[i-1]))},o=[at(s0)];P.forEach((p,i)=>{if(L[i]>s0+.3&&L[i]<s1-.3)o.push(p)});o.push(at(s1));return o}
// Bays of about step metres along a line, each in its own wall frame: fn(x0,x1,n) with y pointing into the building
function bays(k,P,step,fn,gap=0){let n=0;for(let i=0;i<P.length-1;i++)k.side(...P[i],...P[i+1],0,L=>{const m=max(1,Math.round((L-gap)/step)),w=(L-gap)/m;for(let b=0;b<m;b++)fn(gap/2+b*w,gap/2+(b+1)*w,n++,b===m-1)})}
const rowsUp=(o,z,n,run,rise)=>{const p=[];for(let i=0;i<n;i++){p.push([o-i*run,z+i*rise],[o-i*run,z+(i+1)*rise])}return p}
const flip=P=>[...P].reverse()
const fbm1=x=>.5+.28*sin(x)+.16*sin(x*2.7+1.3)+.09*sin(x*6.1+.4) // a slow wave between 0 and 1
const vary=(k,c,a)=>{const f=1+(k.rand()-.5)*2*a;return tone(c).map(v=>min(255,v*f))} // no two clipped lengths have quite the same green

// 1922: temporary stands of bamboo and palm matting, rebuilt for the February meeting on the ground behind the drain
function matsheds(C){
 const k=new Kit({name:'matsheds',seed:22,detail:C.detail,style:'grow',birth:(x,y,z)=>.3+sat((z+2.6)/17)*.65}),L=lens(FRONT),later=k.auto,mat='#a8976c',old='#8c7d5e',R=k.rand // the material called bark stands for matting here, see GEAR
 for(const [s0,s1,deep,h] of [[6,40,17,11.5],[43,79,19,13],[82,117,18,12.2],[124,152,16,11],[156,176,14,9.5],[181,214,18,12],[238,268,15,10]]){const P=sub(FRONT,s0,s1);k.side(...P[0],...P[P.length-1],FLOOR,W=>{
  const nx=max(3,Math.round(W/4.6)),px=i=>W*i/nx,e=h*.6,mid=deep*.5,under=y=>e+(h-e)*Math.pow(min(1,((y<mid?y:deep-y)+1.4)/(mid+1.4)),.82)-.04
  k.auto=()=>.02;k.mat('bamboo','#8f7d52');for(let i=0;i<=nx;i++)for(const y of [.2,deep*.35,deep*.68,deep-.3]){k.cylinder(px(i),y,0,under(y),.075,.06,5,{caps:false});if(i<nx&&y<1)k.fine(()=>k.tube([[px(i),y,.2],[px(i+1),y,3.2]],.035,4))}k.auto=later
  for(let i=0;i<=nx;i++)for(const [y,z,n,dy,dz] of [[.62,.72,9,.95,.42],[1.42,h*.4-.08,6,.95,.5]])k.piece({birth:.26},()=>k.tube([[px(i)+(i?-.08:.08),y,z],[px(i)+(i?-.08:.08),y+n*dy,z+n*dz]],.06,4))
  k.mat('timber','#86724f');for(let r=0;r<9;r++)k.box(.1,.6+r*.95,.8+r*.42,W-.1,1.6+r*.95,.92+r*.42,'');for(let r=0;r<5;r++)k.box(.1,1.4+r*.95,h*.40+r*.5,W-.1,2.4+r*.95,h*.40+.1+r*.5,'')
  k.mat('bark',mat);k.box(0,.1,.75,W,.16,1.75,'');k.box(0,.9,h*.4-.3,W,.96,h*.4+.75,'');k.box(0,deep-.35,0,W,deep-.28,h*.6,'');for(const x of [0,W-.06])k.box(x,1,0,x+.06,deep-.3,h*.38,'')
  // handrails of split bamboo over the fronts, steps up through the middle, a betting window and a board at the back
  k.mat('bamboo','#a8925c');k.fine(()=>{for(const [y,z] of [[.08,1.86],[.88,h*.4+.86]])k.tube([[0,y,z],[W,y+.02,z+.03]],.035,4)});k.mat('timber','#8f7a55');for(let r=0;r<9;r++)k.box(W/2-.7,.3+r*.95,.4+r*.42,W/2+.7,.62+r*.95,.80+r*.42,'bk');for(let x=1.6;x<W-2;x+=3.2){k.mat('timber','#5f5038');k.box(x,deep-.27,1.05,x+1.1,deep-.20,1.75,'f');k.mat('timber','#93805c');k.box(x-.1,deep-.27,.92,x+1.2,deep+.02,.98,'f')}
  // Roof of overlapping mats: each course lies on the one below
  const n=5;for(let j=0;j<n;j++)for(const side of [0,1]){const a=j/n,b=(j+1.12)/n,y=t=>side?deep+1.4-(mid+1.4)*t:-1.4+(mid+1.4)*t,z=t=>e+(h-e)*Math.pow(min(1,t),.82)+.05*j;k.mat('bark',R()<.5?mat:old);const run=(mid+1.4)/n*1.25,v0=j*run+side*31;for(let q=0;q<nx;q++){const x0=px(q)-(q?0:.9),x1=px(q+1)+(q===nx-1?.9:0),dz=R()*.08,F=[[x0,y(a),z(a)+dz],[x1,y(a),z(a)+dz],[x1,y(b),z(b)+dz+.1],[x0,y(b),z(b)+dz+.1]];k.one(()=>{const uv=[[x0,v0],[x1,v0],[x1,v0+run*1.12],[x0,v0+run*1.12]];k.face(side?flip(F):F,{uv:side?flip(uv):uv});k.face(side?F.map(p=>[p[0],p[1],p[2]-.05]):flip(F).map(p=>[p[0],p[1],p[2]-.05]),{uv:side?uv:flip(uv)})})}}
  // ridge pole and the poles that hold the mats at the eaves, lashed and left as long as they came
  k.mat('bamboo','#a08a56');k.tube([[-1.2,mid,h+.30],[W*.5,mid,h+.36],[W+1.1,mid,h+.28]],.07,5);for(const y of [-1.25,deep+1.25])k.tube([[-1.3,y,e+.02],[W+1.2,y,e+.06]],.05,4)
  k.mat('bark',old);for(const x of [-.6,W+.6])k.one(()=>k.face(x<0?[[x,deep,e],[x,0,e],[x,mid,h]]:[[x,0,e],[x,deep,e],[x,mid,h]]))
  k.mat('cloth','#8f3a30');for(let i=0;i<=nx;i+=2)k.one(()=>{k.cylinder(px(i),-.9,h*.6,h*.6+3,.03,.02,4,{caps:false});k.face([[px(i),-.9,h*.6+2.2],[px(i)+1.1,-.9,h*.6+2.2],[px(i)+1.1,-.9,h*.6+2.9],[px(i),-.9,h*.6+2.9]]);k.face([[px(i)+1.1,-.89,h*.6+2.2],[px(i),-.89,h*.6+2.2],[px(i),-.89,h*.6+2.9],[px(i)+1.1,-.89,h*.6+2.9]])})
  for(let r=0;r<9;r+=1)C.row(0,()=>k.at(.4,1.1+r*.95,.92+r*.42),()=>k.at(W-.4,1.1+r*.95,.92+r*.42));for(let r=0;r<5;r++)C.row(0,()=>k.at(.4,1.9+r*.95,h*.4+.1+r*.5),()=>k.at(W-.4,1.9+r*.95,h*.4+.1+r*.5))
 })}
 C.kits.push({b:C.raise(k,{probe:true}),set:p=>1-span(p,[1.316,1.36]),lift:4})
}

// 1919: a stand of masonry near the bend, three open storeys between piers with three small domed turrets on the front (postcard of the
// twenties). It served until the stands of 1931 were begun.
function stand19(C){
 const k=new Kit({name:'stand of 1919',seed:19,detail:C.detail,style:'grow',birth:(x,y,z)=>sat((z+2.6)/20)*.92}),wall='#cfc7b5',trim='#dcd5c5',S=lens(FRONT),P=sub(FRONT,S[3]+42,S[4]+18)
 k.mat('concrete','#a39c8e');k.sweep([[4.6,FLOOR],...rowsUp(4.6,FLOOR,5,.8,.34),[-.6,FLOOR+1.7]],P,0)
 const z0=FLOOR+1.7,H=4.1,D=11
 for(let t=0;t<3;t++){const z=z0+t*H;k.mat('stucco',wall);k.sweep([[-D,z-.35],[0,z-.35],[0,z],[-D,z]],P,0);k.mat('timber','#6b5b47');k.sweep([[-1.6,z],...rowsUp(-1.6,z,5,.9,.3),[-6.2,z+1.5]],P,0);k.mat('stucco','#8a806f');k.sweep([[-6.2,z+1.5],[-6.2,z+H-.35]],P,0,{ends:false})
  k.mat('stucco',trim);k.sweep([[.12,z-.42],[.22,z-.3],[.22,z-.12],[.02,z]],P,0,{ends:false});bays(k,P,3.7,(a,b)=>{k.mat('stucco',wall);k.box(a-.3,0,z,a+.3,.55,z+H-.35,'tb');k.box(a+.3,.05,z+H-.95,b-.3,.4,z+H-.35,'t');k.mat('stucco',trim);k.box(a-.36,-.07,z+H-1.05,a+.36,.6,z+H-.9,'');k.box(a+.3,.08,z+.86,b-.3,.36,z+1,'');k.fine(()=>{const n=9;for(let i=0;i<n;i++){const x=mix(a+.3,b-.3,(i+.5)/n);k.box(x-.06,.16,z,x+.06,.28,z+.86,'tb')}})})}
 const top=z0+3*H-.35;k.mat('stucco',wall);k.sweep([[-D,top],[.35,top],[.45,top+.3],[.1,top+.42],[.1,top+1.1],[-.2,top+1.1],[-.2,top+.4],[-D,top+.4]],P,0)
 const walls=fn=>{for(let t=0;t<3;t++)fn(t?z0+t*H-.35:FLOOR,t<2?z0+(t+1)*H-.35:top,t===2)}
 walls((a,b)=>k.sweep([[0,a],[0,b]],shift([...P].reverse(),D),0,{ends:false}));bays(k,shift([...P].reverse(),D),3.7,(a,b)=>{for(let t=0;t<3;t++)k.window(a+1.1,z0+t*H+.9,b-a-2.2,1.8,{y:-.02,deep:.05,cols:2,rows:3,colour:'#5f5647'})})
 for(const e of [0,1]){const q=shift(P,-D),A=e?P[P.length-1]:q[0],B=e?q[q.length-1]:P[0];k.mat('stucco',wall);k.side(...A,...B,0,L=>{walls((a,b,last)=>k.box(0,0,a,L,.35,last?top+.6:b,last?'b':'bt'));for(let t=0;t<3;t++)for(const x of [L*.3,L*.62])k.window(x,z0+t*H+.9,1.1,1.9,{y:-.02,deep:.05,cols:2,rows:3,colour:'#5f5647'})})}
 const Q=lens(P),long=Q[Q.length-1];for(const u of [.08,.5,.92]){const [x,y]=sub(P,long*u,long*u+.3)[0],oct=v=>Array.from({length:8},(_,i)=>[v*cos((i+.5)*PI/4),v*sin((i+.5)*PI/4)]);k.frame(x+.55,y+1.5,top,0,()=>{k.mat('stucco',wall);k.prism(oct(1.35),0,3.3,{top:false});k.mat('iron','#4a4a44');for(let i=0;i<8;i++)k.frame(0,0,0,i*45,()=>k.box(-.3,-1.29,1.7,.3,-1.22,2.9,'kb'));k.mat('stucco',trim);k.sweep([[0,0],[.22,.1],[.22,.3],[0,.36]],oct(1.35),3.1,{closed:true});k.mat('iron','#7b7f77');k.lathe([[1.4,0],[1.34,.5],[1.05,1.05],[.55,1.45],[.12,1.62],[.09,2.2],[0,2.3]],0,0,3.42,12);k.mat('paint',WHITE);k.cylinder(0,0,5.6,9.4,.045,.03,5)})}
 C.kits.push({b:C.raise(k,{probe:true}),set:p=>1-span(p,[1.29,1.322]),lift:4})
}
// 1931: permanent stands, white under red tiles. The long one next to the hospital has its own shape; it was measured in the view across the
// course of about 1933 (its left half) and in the coloured pictures of about 1957 and 1960 (roofs and road side): open steps, a deep lower gallery with a
// white front, an upper one under a roof that falls toward the road, towers at both ends, a clock tower behind. They went one after another:
// the clock tower and the end beside it for the stand of 1955, the hospital end in 1960, the others in 1967-69.
function stands31(C){
 const S=lens(FRONT),birth=(x,y,z)=>sat((z+2.6)/30)*.92,white='#ddd7c8',shade='#b9b2a2',RED='#9a5a44',FC=-1.55
 let k,crowd;const kit=(name,seed,b=birth)=>k=new Kit({name,seed,detail:C.detail,style:'grow',birth:b}),stands=(a,b,c)=>C.kits.push({b:C.raise(k,{probe:true}),set:p=>span(p,[1.326,1.392])*(1-span(p,[a,b])),lift:c||5})
 // The line of 1931 ran straight on where the later stands bend. at(s,b): s metres along it, b metres behind it
 const F0=FRONT[0],U=[.99547,.09509],at=(s,b)=>[F0[0]+U[0]*s-U[1]*b,F0[1]+U[1]*s+U[0]*b],run=(s0,s1,b)=>[at(s0,b),at(s1,b)]
 // A wall slab in the plane of an end: points [metres from its left end, z], seen from both sides
 const slab=(p,t=.3)=>k.one(()=>{k.face(p.map(([x,z])=>[x,0,z]));k.face(p.map(([x,z])=>[x,t,z]).reverse());p.forEach((a,i)=>{const b=p[(i+1)%p.length];k.face([[a[0],0,a[1]],[a[0],t,a[1]],[b[0],t,b[1]],[b[0],0,b[1]]])})})
 const BACK31=16.7,long=(s0,s1,ends)=>{const P=run(s0,s1,0),Q=flip(run(s0,s1,BACK31))
  k.mat('concrete','#b5ae9f');k.sweep([[-3,FC-.4],...rowsUp(-3,FC,13,.577,.37),[-12.4,FC+4.81]],P,0)
  k.mat('stucco','#6f675a');k.sweep([[-12.4,FC+4.81],[-12.4,8.5]],P,0,{ends:false});k.mat('stucco',white);bays(k,shift(P,-7.6),5,a=>{k.box(a-.2,0,FC+2.9,a+.2,.4,8.5,'tb');k.box(a-.2,4,FC+4.8,a+.2,4.3,8.5,'tb')})
  // lower gallery: white front, blinds above it that leave a slot open
  k.sweep([[-BACK31,8.45],[-7.1,8.45],[-7,8.6],[-7,10.35],[-7.18,10.35],[-7.18,8.9]],P,0);k.mat('timber','#6e5e4a');k.sweep([[-7.18,8.9],...rowsUp(-8.1,8.9,4,.95,.36),[-12.6,10.4]],P,0);k.mat('stucco','#857c6c');k.sweep([[-12.58,10.3],[-12.58,11.7]],P,0,{ends:false})
  k.mat('cloth','#d9d3c3');bays(k,shift(P,-7.06),5,(a,b)=>{k.box(a+.12,.03,10.35,b-.12,.07,11.02+k.rand()*.12,'tb')});k.mat('stucco',white);bays(k,shift(P,-7.02),5,a=>k.box(a-.13,0,10.3,a+.13,.3,11.6,'tb'))
  // upper gallery
  k.sweep([[-BACK31,11.55],[-6.95,11.55],[-6.8,11.75],[-6.8,12.95],[-6.98,12.95],[-6.98,12]],P,0);k.mat('timber','#6e5e4a');k.sweep([[-6.98,12],...rowsUp(-7.9,12,7,.8,.4),[-13.5,14.8]],P,0);k.mat('stucco','#857c6c');k.sweep([[-13.48,14.7],[-13.48,15.7]],P,0,{ends:false})
  k.mat('stucco',white);bays(k,shift(P,-7.2),5,a=>k.box(a-.13,0,12.9,a+.13,.26,16.9,'tb'));k.fine(()=>{k.mat('iron','#d8d3c6');bays(k,shift(P,-6.9),2.5,(a,b)=>{k.box(a,-.02,13.3,b,.02,13.35,'');k.box(a-.02,-.02,12.95,a+.02,.02,13.3,'tb')})})
  for(const [o,z,n,u,h] of [[-7.18,8.9,4,.95,.36],[-6.98,12,7,.8,.4]])for(let q=0;q<n;q++){const A=shift(P,o-1.2-q*u);C.row(crowd,()=>[...A[0],z+(q+1)*h],()=>[...A[1],z+(q+1)*h])}
  // roof: white edge toward the course, tiles falling to the road, posts for flags along the edge
  k.mat('stucco',white);k.sweep([[-BACK31,16],[-5.9,16.8],[-5.75,16.95],[-5.75,17.42],[-6.15,17.55],[-6.15,17.4]],P,0);k.mat('rooftile',RED);k.sweep([[-6.1,17.5],[-BACK31-.15,16.62]],P,0,{ends:false});k.mat('stucco',white);bays(k,shift(P,-6.05),3.1,a=>k.box(a-.13,0,17.3,a+.13,.26,18.25,'b'))
  // road side: clerestory, a lean-to roof, two galleries with solid fronts over an open ground floor
  k.mat('stucco','#c9c1b0');k.sweep([[0,FLOOR],[0,16.5]],Q,0,{ends:false});k.mat('iron','#35352f');bays(k,Q,2.6,(a,b)=>k.box(a+.3,-.03,15.5,b-.3,.02,16.1,'k'));k.mat('rooftile',RED);k.sweep([[2.5,13.3],[0,14.95]],Q,0,{ends:false});k.mat('stucco',white);k.sweep([[2.1,13.05],[2.47,13.05],[2.47,13.33]],Q,0)
  for(const z of [3.1,8.1])k.sweep([[0,z-.3],[2.1,z-.3],[2.1,z+1.02],[1.94,z+1.02],[1.94,z]],Q,0)
  bays(k,shift(Q,2.06),3.4,(a,b)=>{k.box(a-.3,0,FLOOR,a+.3,.5,2.8,'tb');for(const z of [4.1,9.1])k.box(a-.16,0,z,a+.16,.32,z<5?7.8:13.1,'tb')});k.mat('iron','#39382f');bays(k,Q,3.4,(a,b)=>{for(const z of [-1.4,3.1,8.1])k.box(a+.75,-.04,z,b-.75,.02,z+3,'kb')})
  k.mat('stucco',white);for(const e of ends){const A=e?at(s1,0):at(s0,BACK31+2.1),B=e?at(s1,BACK31+2.1):at(s0,0),x=o=>e?-o:o+BACK31+2.1,flipped=p=>e?p.slice().reverse():p,W=p=>slab(flipped(p.map(([o,z])=>[x(o),z])));k.side(...A,...B,0,()=>{W([[-BACK31,FLOOR],[-9.9,FLOOR],[-9.9,17.1],[-BACK31,16.6]]);W([[-9.9,FLOOR],[-3,FLOOR],[-3,FC+.2],[-9.9,FC+4.9]]);W([[-9.9,8.5],[-7,8.5],[-7,17.35],[-9.9,17.1]]);W([[-BACK31-2.1,FLOOR],[-BACK31,FLOOR],[-BACK31,14.9],[-BACK31-2.1,13.5]])})}}
 // Square tower at an end, three small windows below the cornice of each face
 const tower=(s0,s1,b0,b1,z1)=>k.side(...at(s0,b0),...at(s1,b0),0,W=>{const D=b1-b0,ring=[[0,0],[W,0],[W,D],[0,D]];k.mat('stucco',white);k.box(0,0,FLOOR,W,D,z1,'b');k.sweep([[0,0],[.3,.12],[.3,.45],[-.35,.6],[-.35,0]],ring,z1-.1,{closed:true});for(const [a,b,c,d,n,l] of [[0,0,W,0,3,W],[0,D,0,0,1,D],[W,0,W,D,1,D],[W,D,0,D,3,W]])k.side(a,b,c,d,0,()=>{for(const z of [z1-3,z1-7.2])for(let i=0;i<n;i++)k.window(l*(i+.5)/n-.55,z,1.1,1.25,{y:-.03,deep:.05,cols:2,rows:2,colour:'#5f5647'})})})
 const court=(s0,s1,a,b)=>{k.mat('concrete','#b9b2a4');const R=[at(s0,a),at(s1,b),at(s1,BACK31),at(s0,BACK31)];k.prism(R,FLOOR-.3,FC);k.mat('stucco',white);k.sweep([[.06,FLOOR-.3],[.06,FC+.12],[-.3,FC+.12],[-.3,FC]],[R[0],R[1]],0)}
 // The others: open lower steps, a hall behind columns, two or three raked tiers under a low tiled roof with a white edge
 const stand=(s0,s1,tiers,h,deep=13,awning)=>{const P=sub(FRONT,s0,s1)
  k.mat('concrete','#a49d8f');k.sweep([[5.6,FLOOR],...rowsUp(5.6,FLOOR,6,.8,.36),[.2,FLOOR+2.16]],P,0)
  k.mat('stucco',white);const z0=FLOOR+4.6,step=(h-z0-1.4)/tiers
  k.sweep([[-5.2,FLOOR],[-5.2,z0-.3]],P,0,{ends:false})
  for(let t=0;t<tiers;t++){const z=z0+t*step,o=.6-t*1.1,n=min(8,floor((step+1.2)/.44));k.sweep([[-9,z-.35],[o,z-.35],[o,z+.95],[o-.16,z+.95],[o-.16,z]],P,0)
   // Dark benches and a shaded back wall: from the course only the white fronts of the galleries stand out
   k.mat('timber','#6e5e4a');k.sweep([[o-.16,z],...rowsUp(o-1.1,z,n,.82,.38),[-9,z+n*.38],[-9,z-.3]],P,0);k.mat('stucco','#8f8675');k.sweep([[-8.98,z+n*.38],[-8.98,t<tiers-1?z+step-.35:h-.1]],P,0,{ends:false});k.mat('stucco',white)
   for(let r=0;r<n;r++)for(let i=0;i<P.length-1;i++){const A=shift(P,o-1.45-r*.82);C.row(crowd,()=>[...A[i],z+(r+1)*.38],()=>[...A[i+1],z+(r+1)*.38])}
   k.fine(()=>{k.mat('iron','#d8d3c6');bays(k,shift(P,o-.08),3,(a,b)=>{k.box(a,-.02,z+1.2,b,.02,z+1.24,'');k.box(a-.02,-.02,z+.95,a+.02,.02,z+1.2,'tb')});k.mat('stucco',white)})}
  k.sweep([[-deep,h-.1],[1.9,h-.1],[2.1,h+.28],[1.9,h+.42],[-deep,h+.5]],P,0);k.mat('rooftile',RED);k.sweep([[1.7,h+.44],[-deep*.52,h+1.95],[-deep-.35,h+.42]],P,0,{ends:false});k.mat('stucco',white);for(const e of [0,1]){const q=e?P.length-1:0,A=shift(P,1.6)[q],B=shift(P,-deep)[q];k.side(...(e?A:B),...(e?B:A),0,L=>{const m=e?L*.56:L*.44;k.one(()=>k.face([[0,.05,h+.4],[L,.05,h+.4],[m,.05,h+1.9]]))})}
  k.fine(()=>{k.mat('stucco',shade);bays(k,shift(P,2.12),1.6,(a,b)=>k.box(a+.4,-.03,h+.05,b-.2,.02,h+.24,'k'));k.mat('stucco',white)})
  bays(k,shift(P,.1),6,(a)=>{k.box(a-.16,0,FLOOR+2.1,a+.16,.32,h,'tb');k.box(a-.14,6.2,FLOOR,a+.14,6.5,h,'tb')})
  k.sweep([[deep-.05,FLOOR],[deep-.05,h]],flip(P),0,{ends:false});bays(k,flip(shift(P,-deep)),3,(a,b)=>{for(let z=z0+.9;z<h-2;z+=step)k.window(a+.7,z,b-a-1.4,1.7,{y:-.02,deep:.05,cols:3,rows:3,colour:'#6b5f4c'})})
  for(const [a,b] of [[P[0],0],[P[P.length-1],1]]){const q=shift(P,-deep),A=b?a:q[0],B=b?q[q.length-1]:a;k.side(...A,...B,0,L=>{k.wall(0,FLOOR,L,z0+2,[{x:L*.35,z:FLOOR,w:2,h:3.2,depth:.4}]);k.box(b?0:L-.5,0,FLOOR,b?.5:L,.4,h,'')})}
  if(awning){k.mat('cloth','#b8b3a0');const A=shift(P,2);k.sweep([[0,h+.1],[3.2,h-1.1],[3.2,h-1.05],[0,h+.16]],A,0,{ends:false})}
  k.mat('stucco',white)}

 // ---- hospital end: the long stand as far as the later one of 1955, its tower, a stair, the two-storey members' house with a round corner, a low house and a long roof behind
 kit('stand of 1931 beside the hospital',31);crowd='long';court(8,112.5,5.6,-2.7);long(42.7,112.5,[0]);tower(32.5,44.7,7,13,17.3)
 {const S0=45.1,n=26,z=i=>FC+i*(8.9-FC)/n,b=i=>2.2+i*.44;k.mat('concrete','#b0a999');k.side(...at(S0,0),...at(S0+2.7,0),0,W=>{for(let i=0;i<n;i++)k.box(.25,b(i),max(FC-.1,z(i)-.6),W-.25,b(i+1)+.02,z(i+1),i?'b':'')});k.mat('stucco',white);for(const s of [S0,S0+2.45])k.side(...at(s,0),...at(s+.25,0),0,W=>{const l=[[b(0)-.5,FC-.1],[b(n),FC-.1],[b(n),z(n)+1.05],[b(0)-.5,z(0)+1.05]];k.one(()=>{k.face(l.map(([y,h])=>[W,y,h]));k.face(l.map(([y,h])=>[0,y,h]).reverse());k.face([[0,l[3][0],l[3][1]],[W,l[3][0],l[3][1]],[W,l[2][0],l[2][1]],[0,l[2][0],l[2][1]]]);k.face([[0,l[0][0],l[0][1]],[W,l[0][0],l[0][1]],[W,l[3][0],l[3][1]],[0,l[3][0],l[3][1]]])})})}
 {const s0=14,s1=41,b0=6.3,b1=13.3,R=3.4,ring=[];for(let i=0;i<=6;i++){const a=PI*(1+i/12);ring.push(at(s0+R+cos(a)*R,b0+R+sin(a)*R))}ring.push(at(s1,b0),at(s1,b1),at(s0,b1));const z1=8.7,door='#5f5647';k.mat('stucco',white);k.prism(ring,FC-.2,z1-.8);for(const z of [2.95,z1-.55])k.sweep([[0,0],[.22,.08],[.22,.32],[0,.4]],ring,z,{closed:true});k.sweep([[0,z1-.8],[0,z1+.1],[-.25,z1+.1],[-.25,z1-.8]],ring,0,{closed:true})
  k.side(...at(s0,b0),...at(s1,b0),0,()=>{for(const x of [4.2,8.2,10.9,13.6,16.6,19.6,23])k.window(x-.6,4.3,1.2,2.4,{y:-.03,deep:.06,cols:2,rows:3,colour:door,sill:.1});for(let i=0;i<5;i++){const x=4.3+i*3.1;k.window(x,FC+.05,2.5,3.4,{y:-.03,deep:.06,cols:4,rows:3,colour:door,sill:0})}k.mat('stucco',white);k.box(20.4,-2.3,FC-.2,26.8,.1,2.1,'k');k.box(20.2,-2.5,2.1,27,.1,2.4,'k');k.mat('iron','#39382f');k.box(21.2,-2.34,FC,22.4,-2.28,1,'kb')})
  for(let i=1;i<6;i+=2)k.side(...ring[i-1],...ring[i+1>6?6:i+1],0,L=>{k.window(L/2-.5,4.3,1,2.4,{y:-.05,deep:.08,cols:2,rows:3,colour:door,sill:.1});if(i<4)k.window(L/2-.45,-.3,.9,1.9,{y:-.05,deep:.08,cols:2,rows:3,colour:door,sill:.1})})}
 k.side(...at(5,7),...at(14.2,7),0,W=>{const D=6.3,z1=2.7;k.mat('stucco',white);k.box(0,0,FLOOR-.3,W,D,z1,'b');k.sweep([[0,0],[.18,.06],[.18,.24],[-.2,.5],[-.2,0]],[[0,0],[W,0],[W,D],[0,D]],z1-.1,{closed:true});for(const x of [1.6,5.4])k.window(x,-.6,1.5,1.8,{y:-.03,deep:.05,cols:3,rows:2,colour:'#5f5647'});k.side(0,D,0,0,0,()=>{for(const x of [.7,4.4])k.window(x,-.6,1.2,1.7,{y:-.03,deep:.05,cols:2,rows:2,colour:'#5f5647'});k.mat('iron','#39382f');k.box(2.7,-.04,FC,3.7,.02,.9,'kb')})})
 k.side(...at(1,13.4),...at(42,13.4),0,W=>{const D=3.3;k.mat('stucco',white);k.box(0,0,FLOOR-.3,W,D,3.4,'bt');k.roof(0,0,W,D,3.4,1.25,{hip:false,over:.35,colour:RED});for(const o of [1,0])k.one(()=>k.face(o?[[0,D,3.4],[0,0,3.4],[0,D/2,4.65]]:[[W,0,3.4],[W,D,3.4],[W,D/2,4.65]]));k.side(W,D,0,D,0,()=>{for(let i=0;i<14;i++)k.window(1.4+i*2.85,1.3,1.1,.8,{y:-.03,deep:.05,cols:2,rows:1,colour:'#5f5647'})})})
 stands(3.03,3.044)
 // ---- one bay of it was left between the two new stands until the mid-sixties
 kit('last bay of 1931',36);crowd='bay';court(112.5,121,-2.7,-3.1);long(112.5,121,[1]);{k.mat('stucco',white);k.side(...at(120.9,BACK31+2.2),...at(112.6,BACK31+2.2),0,W=>{k.wall(0,FLOOR,W,14,[{x:W/2-1.5,z:-1.6,w:3,h:4.2,arch:true},{x:1.1,z:4.2,w:1.4,h:2.3},{x:W/2-.9,z:4.2,w:1.8,h:3,arch:true},{x:W-2.5,z:4.2,w:1.4,h:2.3},{x:1.1,z:8.6,w:1.4,h:2},{x:W-2.5,z:8.6,w:1.4,h:2}],{depth:.35});k.one(()=>k.face([[0,0,14],[W,0,14],[W/2,0,15.9]]));k.sweep([[0,0],[.25,.1],[.25,.35],[-.3,.45]],[[0,0],[W,0]],13.9)})}
 stands(3.122,3.134)
 // ---- the end beside the clock tower
 kit('clock tower of 1931',37);crowd='middle';court(121,152,-3.1,-4.1);long(121,137.6,[]);tower(137.6,149,7,13,17.3)
 // Low building between them with a verandah
 {const P=sub(FRONT,S[1]+34,S[2]-1),Q=shift(P,-3);k.mat('stucco',white);k.sweep([[0,FLOOR],[0,FLOOR+7.2],[.35,FLOOR+7.4],[.35,FLOOR+7.7],[-9,FLOOR+8]],Q,0);bays(k,shift(P,0),3.4,a=>k.cylinder(a,.2,FLOOR,FLOOR+3.6,.17,.14,8,{caps:false}));k.sweep([[-3,FLOOR+3.6],[.3,FLOOR+3.6],[.3,FLOOR+4],[-3,FLOOR+4.1]],P,0);bays(k,Q,3.4,(a,b)=>{k.window(a+.9,FLOOR+4.8,1.6,1.8,{y:-.03,deep:.06,colour:'#5f5647'});k.window(a+.9,FLOOR+.2,1.6,2.7,{y:-.03,deep:.06,colour:'#5f5647'})})}
 // Clock tower
 k.frame(...at(154,15.6),FLOOR,5.46,()=>{const h=3.1,Z=39.6;k.mat('stucco',white);for(let i=0;i<9;i++)k.piece({},()=>{const a=i*4.4,b=a+4.4;k.box(-h,-h,a,h,h,b,i<8?'bt':'b');if(b<35)for(const x of [-h-.06,h-.7])for(const y of [-h-.06,h-.7])k.box(x,y,a,x+.76,y+.76,b,'bt')});for(const z of [12,24.4,34.6,Z-.7])k.sweep([[0,0],[.3,.12],[.3,.45],[0,.6]],[[-h,-h],[h,-h],[h,h],[-h,h]],z,{closed:true})
  for(let f=0;f<4;f++)k.frame(0,0,0,f*90,()=>{k.mat('iron','#4a4840');for(const z of [14.4,18.6,35.7]){k.box(-1.25,-h-.02,z,-.35,-h+.05,z+2.5,'k');k.box(.35,-h-.02,z,1.25,-h+.05,z+2.5,'k')}k.mat('stucco',white);k.sign(C.art.clock,-1.5,28.2,3,3,{y:-h-.06,glow:.5})})
  k.lathe([[2.9,0],[2.8,.5],[2.35,1.2],[1.5,1.85],[.4,2.2],[.2,2.5],[.14,3.6],[0,3.8]],0,0,Z-.1,16)})
 stands(2.752,2.79,7)
 // ---- north-western stands
 kit('north-western stands of 1931',38);crowd='north';stand(S[2]+1.4,S[3]-5.2,3,14.2)
 // The four-storey tower at their end
 const e=sub(FRONT,S[3]-5,S[3]+9);k.side(...e[0],...e[e.length-1],FLOOR,W=>{k.mat('stucco',white);k.wall(0,0,W,16.2,Array.from({length:12},(_,i)=>({x:1.1+(i%3)*4.4,z:1.2+floor(i/3)*3.9,w:2.4,h:1.9,depth:.35})),{});for(let i=0;i<12;i++)k.glass(1.1+(i%3)*4.4,1.2+floor(i/3)*3.9,3.5+(i%3)*4.4,3.1+floor(i/3)*3.9,{y:.3,type:'old'});k.box(0,.36,0,W,14,16.2,'fb');k.sweep([[0,0],[.4,.1],[.4,.5],[-1,.6]],[[0,0],[W,0],[W,14],[0,14]],16.1,{closed:true});k.box(W*.32,3,16.6,W*.62,9,20.2,'b')
  k.cylinder(W*.5,-7.5,0,3.1,.22,.18,10,{caps:false});k.lathe([[.2,3],[3,3.5],[3.05,3.62],[0,4.1]],W*.5,-7.5,0,14)})
 stands(3.115,3.138)
 kit('last stand of 1931',39);crowd='last';stand(S[4]+2,S[5],2,10.6,12,true);stands(3.165,3.188)
}

// 1955-81: open tiers one above another. Each block is its own year; the drone sees columns and floors rise before the seats.
// First the one of 1955 in the place of the clock tower, then the one beside the hospital in 1960-61 (the gap between the two was closed later), in 1967-69 the rest.
const BLOCKS57=[[121,176.5,2.79,2.873],[0,112.5,3.045,3.072],[112.5,121,3.135,3.15],[176.5,232,3.14,3.175],[232,287,3.142,3.175],[287,351.7,3.19,3.21]]
// Road fronts after the New Year card of about 1957 and a colour view of 1963, left to right as seen from the road
function roadFront(k,i,Q,top,H){
 const white='#e2dccd'
 k.side(...Q[0],...Q[Q.length-1],0,L=>{const at=f=>f*L,line=[[0,0],[L,0]],put=(z0,z1,W,d=.32,x0=0,x1=L)=>{k.mat('stucco',white);k.wall(x0,z0,x1,z1,W,{depth:d})}
  // open ground floor behind square piers
  const ground=(z1,a,b,n,h)=>{const w=at(b-a)/n,W=Array.from({length:n},(_,j)=>({x:at(a)+w*(j+.12),z:FLOOR,w:w*.76,h}));put(FLOOR,z1,W,1.3);k.mat('iron','#47443c');for(const o of W)k.box(o.x,1.3,FLOOR,o.x+o.w,1.34,FLOOR+h,'btlrk')}
  if(i===0){ // 1955: five rows of small windows, three grilles below them, slits where the stairs run
   const G=[[.13,.32,7],[.35,.5,6],[.545,.775,8]],slits=[[.035,.095],[.83,.89]],base=top-5*H,step=(base-4.9)/3
   for(let r=0;r<5;r++){const z=top-(r+1)*H,W=[{x:at(.915),z:z+.5,w:.7,h:.5}];for(const [a,b,n] of G){const w=at(b-a)/n;for(let j=0;j<n;j++)W.push({x:at(a)+w*(j+.2),z:z+.35,w:w*.6,h:1.35})}for(const [a,b] of slits)W.push({x:at(a),z:z+.9,w:at(b-a),h:.5});put(z,z+H,W);for(const [a,b] of [...G,...slits,[.91,.935]])k.glass(at(a)-.1,z+.25,at(b)+.1,z+1.8,{y:.31,type:'old',v0:z})}
   for(let r=0;r<3;r++){const z=4.9+r*step,a0=r?z:z+.5,a1=r<2?z+step:z+step-.6,W=G.map(([a,b])=>({x:at(a),z:a0,w:at(b-a),h:a1-a0}));for(const [a,b] of slits)W.push({x:at(a),z:z+1.6,w:at(b-a),h:.5});put(z,z+step,W);for(const [a,b] of slits)k.glass(at(a)-.1,z+1.5,at(b)+.1,z+2.2,{y:.31,type:'old'})
    for(const [a,b] of G){k.glass(at(a),a0,at(b),a1,{y:.33,type:'old',v0:a0});k.mat('stucco','#b7b0a0');const n=Math.round(at(b-a)/.68);for(let j=1;j<n;j++){const x=at(a)+at(b-a)*j/n;k.box(x-.09,.06,a0,x+.09,.3,a1,'tbk')}for(const q of [.33,.67])k.box(at(a),.12,mix(a0,a1,q)-.07,at(b),.28,mix(a0,a1,q)+.07,'lrk')}}
   ground(4.9,.14,.92,8,5.6);k.mat('stucco',white);k.sweep([[0,4.3],[1.1,4.45],[1.1,4.75],[0,4.95]],line,0)
  }else{ // 1961: bays of grey louvres between white fins, a stair tower with small windows, a row of openings under the eaves, dark folded roof
   const z0=4.3,zt=top-3.5,h=(zt-z0)/6,bays9=Array.from({length:10},(_,j)=>at(.031+.538*j/9)),bays5=Array.from({length:6},(_,j)=>at(.705+.28*j/5))
   ground(z0,.03,.985,17,5.4)
   for(let r=0;r<6;r++){const z=z0+r*h;for(const X of [bays9,bays5]){const a=X[0],b=X[X.length-1];k.mat('panel',r===1?'#4b4c4b':'#85888a');k.box(a,.14,z,b,.2,z+h,'btlrk');if(r!==1)k.fine(()=>{k.mat('panel','#a3a6a7');for(let q=0;q<7;q++)k.box(a,.02,z+.3+q*.42,b,.13,z+.36+q*.42,'lrk')});k.mat('stucco',white);k.box(a,-.14,z-.13,b,.3,z+.13,'lrk');for(const x of X)k.box(x-.17,-.5,z,x+.17,.3,z+h,'btk')}
    const W=[];for(const [a,b,n] of [[.606,.64,3],[.652,.692,4]])for(let j=0;j<n;j++)W.push({x:at(a)+at(b-a)*j/n,z:z+1.1,w:at(b-a)/n-.35,h:1.15});put(z,z+h,W,.25,bays9[9],bays5[0]);k.glass(at(.6),z+1,at(.695),z+2.4,{y:.24,type:'old',v0:z})
    for(const [a,b] of [[0,bays9[0]],[bays5[5],L]])k.box(a,-.3,z,b,.3,z+h,'btk')}
   k.mat('stucco',white);k.box(0,-.32,zt,L,.3,top-1.95,'k');k.glass(0,top-1.95,L,top-.4,{y:.28,type:'old',v0:top-1.95});for(let x=0;x<=L;x+=at(.538)/27)k.box(x-.11,-.02,top-1.95,x+.11,.3,top-.4,'btk')
   k.sweep([[0,top-.5],[1.15,top-.3],[1.15,top+.2],[-.2,top+.56]],line,0)
   for(const X of [bays9,bays5])for(let j=0;j<X.length-1;j++){k.mat('panel','#53524d');k.one(()=>k.face([[X[j]+.2,-.9,top+.42],[X[j+1]-.2,-.9,top+.42],[X[j+1]-.2,17,top+1.02],[X[j]+.2,17,top+1.02]]));k.mat('stucco',white);k.box(X[j]-.2,-1.1,top+.2,X[j]+.2,17,top+1.25,'b')}
   k.mat('stucco',white);k.box(at(.52),2.4,top+.4,at(.78),11,top+4.2,'b');k.sweep([[0,0],[.45,.08],[.45,.34],[-.3,.42]],[[at(.52),2.4],[at(.78),2.4],[at(.78),11],[at(.52),11]],top+4.1,{closed:true});k.box(at(.62),4,top+4.4,at(.725),9.5,top+6.4,'b');for(let j=0;j<9;j++)k.window(at(.53)+j*at(.027),top+1.9,1.7,1.3,{y:2.37,deep:.05,cols:3,rows:2,colour:'#6b675d'})
  }
  k.mat('stucco',white);if(i===0){k.sweep([[0,top-.02],[0,top+.9],[.12,top+.9],[.12,top+1.05],[-.35,top+1.05],[-.35,top]],line,0);k.box(at(.03),1.5,top+.4,at(.13),7,top+4.4,'b')}
 })
}
function stands57(C){
 const birth=(x,y,z)=>sat((z+2.6)/31)*.9
 for(const [group,list] of [['stand of 1955',[0]],['stand of 1961',[1,2]],['stands of 1967 and 1969',[3,4,5]]]){
  const k=new Kit({name:group,seed:57,detail:C.detail,style:'grow'}),cream='#cfc6b2',conc='#a89f90',lo=min(...list.map(i=>BLOCKS57[i][2])),hi=max(...list.map(i=>BLOCKS57[i][3]))
  for(const i of list){const [s0,s1,a,b]=BLOCKS57[i],name='block'+i,P=sub(FRONT,s0+.15,s1-.15),B0=BACK,q=shift(P,-14.5),n=i?7:9,H=3.75,z0=FLOOR+4.3,share=(b-a)/(hi-lo),off=(a-lo)/(hi-lo);k.auto=(x,y,z)=>min(.95,off+share*birth(x,y,z)*.95)
   const top=z0+n*H
   k.mat('concrete',conc);k.sweep([[9.5,FLOOR],...rowsUp(9.5,FLOOR,10,.85,.36),[.6,FLOOR+3.6]],P,0)
   for(let r=0;r<10;r++){const A=shift(P,9.1-r*.85);for(let e=0;e<P.length-1;e++)C.row(name,()=>[...A[e],FLOOR+(r+1)*.36],()=>[...A[e+1],FLOOR+(r+1)*.36])}
   for(let t=0;t<n;t++){const z=z0+t*H,o=1.6-t*.35,m=5;k.mat('concrete',t%2?cream:conc)
    k.sweep([[-14.5,z-.32],[-1.5,z-.32],[o,z-.2],[o,z+.55],[o-.14,z+.55],[o-.14,z],...rowsUp(o-1,z,m,.8,.34),[-14.5,z+m*.34]],P,0)
    for(let r=0;r<m;r++){const A=shift(P,o-1.35-r*.8);for(let e=0;e<P.length-1;e++)C.row(name,()=>[...A[e],z+(r+1)*.34],()=>[...A[e+1],z+(r+1)*.34])}
    k.fine(()=>{k.mat('iron','#8f948f');bays(k,shift(P,o-.07),2.9,(x0,x1)=>{for(const h of [.82,1.08])k.box(x0,-.02,z+h,x1,.02,z+h+.04,'');k.box(x0-.02,-.02,z+.55,x0+.02,.02,z+1.08,'tb')})})
    k.mat('stucco','#8c8676');k.sweep([[-6.8,z+1.7],[-6.8,z+H-.32]],P,0,{ends:false})}
   k.mat('concrete',conc);const storeys=fn=>{for(let t=-1;t<n;t++)fn(t<0?FLOOR:z0+t*H,t<n-1?z0+(t+1)*H:top,t===n-1)}
   bays(k,shift(P,-1.7),7.2,x0=>storeys((a,b,last)=>{k.box(x0-.25,0,a,x0+.25,.6,last?top+.3:b,'tb');k.box(x0-.25,9.6,a,x0+.25,10.2,b,'tb')}))
   k.mat('concrete',cream);k.sweep([[-14.5,top],[-6,top+.1],[3.4,top+.75],[3.4,top+.95],[-6,top+.62],[-14.5,top+.5]],P,0)
   k.fine(()=>{k.mat('concrete',conc);bays(k,P,7.2,x0=>{k.one(()=>{k.face([[x0-.12,-3.2,top+.72],[x0-.12,6,top+.08],[x0-.12,6,top-.5],[x0-.12,-3.2,top+.56]].reverse());k.face([[x0+.12,-3.2,top+.72],[x0+.12,6,top+.08],[x0+.12,6,top-.5],[x0+.12,-3.2,top+.56]]);k.face([[x0-.12,-3.2,top+.56],[x0-.12,6,top-.5],[x0+.12,6,top-.5],[x0+.12,-3.2,top+.56]].reverse())})})})
   // Street side: bands of windows between floors, stair towers
   const Q=flip(q);if(i<2)roadFront(k,i,Q,top,H);else{for(let t=0;t<n;t++){const z=z0+t*H;k.mat('stucco',cream);k.sweep([[0,z-.34],[0,z+1.05]],Q,0,{ends:false});bays(k,Q,3.6,(x0,x1,c)=>{k.glass(x0+.08,z+1.05,x1-.08,z+H-.34,{y:.12,type:'old',v0:z});k.box(x0-.09,0,z+1.05,x0+.09,.2,z+H-.34,'tb')})}
   k.mat('stucco',cream);k.sweep([[0,FLOOR],[0,z0-.34]],Q,0,{ends:false});k.sweep([[0,top-.3],[0,top+.9],[-.2,top+.9],[-.2,top]],Q,0)}
   k.mat('stucco',i<2?'#e2dccd':cream)
   for(const [A,B] of [[Q[Q.length-1],P[0]],[P[P.length-1],Q[0]]])k.side(...A,...B,0,L=>{const end=A===P[P.length-1];storeys((a,b,last)=>k.box(end?6.5:0,-.05,a,end?L:L-6.5,.3,last?top+.5:b,last?'b':'bt'));if(i===0)for(let r=0;r<4;r++)k.window(end?L-7.6:5.9,top-3.2-r*H,1.7,1.8,{y:-.08,deep:.05,cols:3,rows:2,colour:'#5d564a'})})
   if(i>1)bays(k,Q,28,(x0,x1)=>{const m=(x0+x1)/2;for(let t=0;t<=n+1;t++){const a=t?z0-3.4+t*H:FLOOR,b=t>n?top+3.4:z0-3.4+(t+1)*H;k.piece({},()=>{k.box(m-3,-1.7,a,m+3,.2,b,t>n?'k':'kt');if(t<=n)k.glass(m-.8,z0-2.6+t*H,m+.8,z0-.8+t*H,{y:-1.74,type:'old'})})}})
   // Roof: tanks, vents, the judges' and commentators' cabins
   if(i!==1){k.mat('concrete','#8f887b');bays(k,shift(P,-10),22,(x0,x1,c)=>{const m=(x0+x1)/2;k.box(m-3,0,top+.5,m+2,3.4,top+2.6+(c%2),'b');k.mat('stucco',cream);if(c%2===0){k.box(m-8,-6,top+.6,m-3.5,-3,top+3.1,'b');k.glass(m-7.8,top+1.5,m-3.7,top+2.7,{y:-6.03,type:'clear'})}k.mat('concrete','#8f887b')})}
  }
  const seen=p=>list.reduce((m,i)=>max(m,span(p,[BLOCKS57[i][2],BLOCKS57[i][3]])),0)
  C.kits.push({b:C.raise(k,{probe:true}),set:p=>span(p,[lo,hi])*(1-span(p,[4.165,4.235])),lift:4,seen})
 }
 // 1978-81: operations building on the bend, a closed block with ribbon windows
 const k=new Kit({name:'operations building',seed:78,detail:C.detail,style:'grow',birth}),P=BEND,Q=flip(BENDBACK),n=8,H=3.7,z0=FLOOR+.3,top=z0+n*H
 for(let t=0;t<n;t++){const z=z0+t*H;k.mat('concrete','#a39b8c');k.prism([...shift(P,-.4),...flip(shift(BENDBACK,.4))],z-.3,z);for(const W of [P,Q]){k.mat('stucco','#c9c1b0');k.sweep([[.1,z-.3],[.1,z+1.2],[-.1,z+1.25]],W,0,{ends:false});bays(k,W,3.3,(a,b)=>{k.glass(a+.05,z+1.25,b-.05,z+H-.3,{y:.1,type:'curtain',tint:'#7f8c8a',v0:z});k.mat('alu','#6f7472');k.box(a-.06,-.02,z+1.25,a+.06,.12,z+H-.3,'tb');k.mat('stucco','#c9c1b0')})}}
 k.mat('stucco','#c9c1b0');for(const [A,B] of [[Q[Q.length-1],P[0]],[P[P.length-1],Q[0]]])k.side(...A,...B,FLOOR,L=>k.box(0,-.1,0,L,.25,top-FLOOR+1.1,''));k.prism([...shift(P,.1),...flip(shift(BENDBACK,-.1))],top-.3,top,{sides:false});k.sweep([[.12,top-.3],[.12,top+1.1],[-.15,top+1.1],[-.15,top]],[...P,...Q],0,{closed:true});k.mat('panel','#9b9c97');for(let i=0;i<4;i++)k.frame(...lerp2(P[1+i%4],Q[4-i%4],.5),top,i*17,()=>{k.box(-3,-2,0,3,2,2.6);k.cylinder(4.4,0,0,1.8,.7,.7,12)})
 C.kits.push({b:C.raise(k,{probe:true}),set:p=>span(p,[3.292,3.357])*(1-span(p,[4.165,4.24])),lift:4})
}
// 1995: the same frames extended toward the track and closed with glass. Curved ends, green-grey balcony bands, a long cantilever roof.
function stands95(C){
 const frame=new Kit({name:'stands of 1995, frame',seed:94,detail:C.detail,style:'grow',birth:(x,y,z)=>sat((z+2.6)/44)*.72+.2*sat((x-205)/400)}),skin=new Kit({name:'stands of 1995',seed:95,detail:C.detail,style:'pop',birth:(x,y,z)=>sat((z+2.6)/44)*.5+.42*sat((x-205)/400)})
 const band='#8fa097',white='#dcd8cd',cream='#cfc7b4',grey='#8d8f8c'
 const one=(P,B,base,levels,top,deep,ends)=>{
  const H=levels[1]-levels[0],k=frame,s=skin,fine=(fn,l=.5)=>s.fine(fn,l),Q=flip(B),glassLine=-5.8,inner=shift(P,glassLine),L=lens(P),len=L[L.length-1]
  // Frame: columns, floors, lift cores
  k.mat('concrete','#a59d90');for(const z of [base,...levels])k.prism([...inner,...Q],z-.42,z-.02,{bottom:true});for(const o of [glassLine-.5,-11.5])bays(k,shift(P,o),7.2,x0=>k.box(x0-.32,-.32,FLOOR,x0+.32,.32,top-1,'tb'))
  bays(k,shift(P,-10),50,(a,b)=>{const m=(a+b)/2;k.box(m-4,0,FLOOR,m+4,5.6,top+2.2,'b')})
  // Lower tier: open steps from the lawn to the first floor, with aisles
  k.mat('concrete','#b0a99b');const n=14,low=FLOOR+2.4,rise=(levels[1]-.4-low)/n,run=10.8/n;k.sweep([[5,FLOOR],[5,low],...rowsUp(5,low,n,run,rise),[glassLine,levels[1]-.4]],P,0)
  s.mat('stonepanel',cream);s.sweep([[5.06,FLOOR],[5.06,low+1],[4.9,low+1.02],[4.9,low]],P,0)
  const seats=(o,z,rows,ru,ri,colour)=>{for(let r=0;r<rows;r++){const y=o-r*ru-ru*.62,h=z+(r+1)*ri,A=shift(P,y);fine(()=>{s.mat('plastic',colour);bays(s,A,7.2,(a,b)=>{const u=a+.62,v=b-.62;s.face([[u,-.2,h+.38],[v,-.2,h+.38],[v,.22,h+.38],[u,.22,h+.38]]);s.face([[u,.2,h+.38],[v,.2,h+.38],[v,.24,h+.8],[u,.24,h+.8]])},.6)},.7);for(let i=0;i<P.length-1;i++)C.row(3,()=>[...A[i],h],()=>[...A[i+1],h])}}
  seats(5,low,n,run,rise,'#6f8387')
  // Balcony levels
  for(let t=2;t<levels.length;t++){const z=levels[t],last=t===levels.length-1;k.mat('concrete','#a59d90');k.sweep([[glassLine-1,z-.42],[-.1,z-.42],[-.1,z],...rowsUp(-1.25,z,3,.95,.38),[glassLine-1,z+1.14]],P,0)
   s.mat('panel',t%2?band:white);s.sweep([[-1.6,z-.62],[.1,z-.62],[.22,z-.5],[.22,z+.28],[.06,z+.34],[-.14,z+.34],[-.14,z-.02]],P,0);s.mat('panel',white);s.sweep([[glassLine,z-.44],[-1.6,z-.62]],P,0,{ends:false})
   fine(()=>{s.mat('alu','#a9adad');bays(s,shift(P,-.02),2.4,(a,b)=>{s.box(a-.02,-.02,z+.34,a+.02,.02,z+1.1,'tbk')});s.sweep([[.01,z+1.07],[.01,z+1.13],[-.05,z+1.13],[-.05,z+1.07]],P,0,{ends:false});bays(s,shift(P,-.02),4.8,(a,b)=>s.face([[a+.05,0,z+.38],[b-.05,0,z+.38],[b-.05,0,z+1.06],[a+.05,0,z+1.06]],{batch:s.glassB,mat:GL.clear,tint:'#c3d2d0',seed:.4}))})
   seats(-.3,z-.38+.38*.0,3,.95,.38,t%2?'#5f7a80':'#7d8a86')
   if(t<levels.length)bays(s,shift(P,glassLine),3.6,(a,b,c)=>{const z1=last?top-1.15:z+H-.44;s.glass(a+.05,z+1.14,b-.05,z1,{type:'clear',tint:'#b9cac8',v0:z,seed:((c*37+t*11)%97)/97});fine(()=>{s.mat('alu','#b9bbb7');s.box(a-.05,-.08,z+1.14,a+.05,.04,z1,'tbk')})});fine(()=>{s.mat('alu','#b9bbb7');s.sweep([[glassLine+.05,z+2.05],[glassLine+.05,z+2.11]],P,0,{ends:false})})}
  {const z=levels[1]-.4;bays(s,shift(P,glassLine),3.6,(a,b,c)=>{s.glass(a+.05,z+.05,b-.05,levels[2]-.44,{type:'clear',tint:'#b9cac8',v0:levels[1],seed:((c*53)%89)/89});fine(()=>{s.mat('alu','#b9bbb7');s.box(a-.05,-.08,z,a+.05,.04,levels[2]-.44,'tbk')})})}
  // Dividing fins between the blocks of balconies
  s.mat('paintwall',white);bays(s,shift(P,.05),14.4,(a,b,c,end)=>{for(let t=2;t<levels.length;t++){const z=levels[t];s.box(a-.12,.1,z-.45,a+.12,5.8,z+2.4,'kb')}})
  // Roof
  k.mat('steel','#9da1a1');bays(k,P,7.2,a=>k.one(()=>{for(const [x,f] of [[a-.14,0],[a+.14,1]]){const q=[[x,-4.9,top-.45],[x,5.8,top-1.1],[x,11,top-1.3],[x,11,top-.5],[x,-4.9,top-.3]];k.face(f?q:flip(q))}k.face([[a-.14,-4.9,top-.45],[a-.14,5.8,top-1.1],[a+.14,5.8,top-1.1],[a+.14,-4.9,top-.45]])}))
  s.mat('panel','#c9cbc7');s.sweep([[-17,top-.7],[-5.8,top-.62],[5,top-.3],[5.2,top-.22],[5.2,top+.1],[5,top+.2],[-6,top+.35],[-17,top+.1]],P,0)
  s.fine(()=>{s.mat('panel','#5d6265');bays(s,shift(P,4.4),7.2,(a,b)=>{for(const u of [.3,.7]){const x=mix(a,b,u);s.box(x-.35,-.2,top-.72,x+.35,.35,top-.34,'')}});s.mat('lamp','#fff6e6');bays(s,shift(P,4.4),7.2,(a,b)=>{for(const u of [.3,.7]){const x=mix(a,b,u);s.face([[x-.3,-.21,top-.68],[x+.3,-.21,top-.68],[x+.3,-.21,top-.4],[x-.3,-.21,top-.4]])}})})
  // Street side: offices with ribbon windows, piers, louvred plant floors
  const lv=[base,...levels];for(let t=0;t<lv.length;t++){const z=lv[t],z1=t<lv.length-1?lv[t+1]:top-.8,plant=t===lv.length-1;s.mat('paintwall',t%3===2?band:cream);s.sweep([[0,z-.44],[0,z+1.05],[-.18,z+1.08]],Q,0,{ends:false});bays(s,Q,3.6,(a,b,c)=>{if(plant||t===0&&c%3){s.mat('panel',grey);fine(()=>{for(let h=z+1.1;h<z1-.5;h+=.42)s.face([[a,.02,h],[b,.02,h],[b,.16,h+.36],[a,.16,h+.36]])});s.box(a,.17,z+1.05,b,.2,z1-.44,'kb')}else{s.glass(a+.04,z+1.06,b-.04,z1-.44,{y:.16,type:'curtain',tint:'#7d9393',v0:z,seed:((c*29+t*7)%83)/83});fine(()=>{s.mat('alu','#8e9291');s.box(a-.04,.02,z+1.06,a+.04,.18,z1-.44,'tb')})}})}
  s.mat('paintwall',white);bays(s,Q,14.4,a=>s.box(a-.4,-.35,FLOOR,a+.4,.2,top-.5,'k'));s.sweep([[0,top-1.3],[.3,top-1.2],[.3,top+.7],[.05,top+.75],[.05,top]],Q,0)
  bays(s,Q,48,(a,b)=>{const m=(a+b)/2;s.mat('paintwall',cream);s.box(m-3.6,-2.6,FLOOR,m+3.6,.2,top+1.6,'k');for(let t=0;t<lv.length;t++)s.glass(m-1.1,lv[t]+.8,m+1.1,lv[t]+3.2,{y:-2.64,type:'curtain',tint:'#7d9393'})})
  // Ends: a cream slab with the club's panel at the south-east, balconies turning the corner
  for(const [A,Bb,main] of [[Q[Q.length-1],P[0],ends[0]],[P[P.length-1],Q[0],ends[1]]])if(main)s.side(...A,...Bb,0,W=>{s.mat('paintwall','#d6cfbf');const f=main===1;s.box(f?0:5.8,-.5,FLOOR,f?W-5.6:W,.1,top+1.3,'');if(f){s.mat('panel','#e6e3da');s.box(W-10.6,-.62,8,W-6.4,-.5,top-3,'k');s.sign(C.art.poster,W-10.3,9,3.6,20,{y:-.64,glow:.35});s.sign(C.art.club,W-9.9,top-7.4,2.8,2.8,{y:-.64,glow:.6})}})
  // Plant on the roof
  s.mat('panel','#a7aaa6');bays(s,shift(P,-12.5),17,(a,b,c)=>{const m=(a+b)/2;if(c%3===1){s.cylinder(m,1.4,top+.2,top+2.3,1.15,1.15,14);s.cylinder(m+2.8,1.4,top+.2,top+2.3,1.15,1.15,14)}else{s.box(m-3,0,top+.1,m+2,2.6,top+1.9);fine(()=>{for(let i=0;i<3;i++)s.cylinder(m-2.2+i*1.6,1.3,top+1.9,top+2.2,.55,.55,10)})}})
 }
 const lv=(z,n,h)=>Array.from({length:n},(_,i)=>+(z+i*h).toFixed(2))
 one(FRONT,BACK,FLOOR+.4,lv(2.2,8,4.3),39.2,17,[1,0]);one(BEND,BENDBACK,FLOOR+.4,lv(2.6,8,4.45),40.7,15,[2,2])
 // The slot between the two stands is closed by a glazed stair hall
 skin.side(...FRONT[5],...BEND[0],0,L=>{skin.mat('paintwall',white);skin.box(0,5,FLOOR,L,16,34,'');for(let i=0;i<8;i++)skin.glass(.4,1+i*4.1,L-.4,4.4+i*4.1,{y:4.94,type:'curtain',tint:'#8ba09f'})})
 // Low entrance building at the Wong Nai Chung Road end
 skin.frame(200,-62.8,FLOOR+1.6,5.4,()=>{skin.mat('paintwall',cream);skin.box(-5.5,-4.5,0,5.5,6.5,6.7);skin.mat('panel',band);skin.box(-6.2,-5.2,5.7,6.2,7,6.1,'');for(let i=0;i<3;i++)skin.glass(-4.8+i*3.3,.5,-1.9+i*3.3,4.6,{y:-4.53,type:'lobby'})})
 C.kits.push({b:C.raise(frame,{probe:true}),set:p=>span(p,[4.18,4.32]),lift:3},{b:C.raise(skin,{probe:true}),set:p=>span(p,[4.25,4.41]),lift:2})
}

// ---- along Wong Nai Chung Road: what one sees from the tram and from the hospital's front door
function boundary(C){
 const {level,height}=C,ground=C.walk,line=[...HOME,...ROADSIDE],near=(x,y)=>x>-52&&x<150&&y>-190,runs=[[]]
 for(let i=0;i<C.loops.now.n;i+=2)if(C.sheets.limNow[i]>WIDE+7)runs[runs.length-1].push(C.loops.now.off(i,WIDE+4.9));else if(runs[runs.length-1].length)runs.push([])
 for(let i=runs.length-1;i>=0;i--)if(runs[i].length<2)runs.splice(i,1)
 // 1922: white paling on posts
 lace(C,[[[...line,...EASTSIDE],0,1.35,WHITE,'paint',-9,1.33,false,true],[EASTSIDE,4,2.4,'#6f7a70','iron',1.33,REBUILT],[ROADSIDE.slice(-9),0,2.2,'#cfcabc','iron',1.33,2.43,false,true],
  [EASTSIDE,3,2.5,'#3f5d49','iron',REBUILT,99],[GARDENSIDE,3,2.3,'#38543f','iron',REBUILT,99],[C.sheets.line.filter((_,i)=>i%2===0),0,1.15,'#b9bdba','steel',REBUILT,99,true],[[[163,-198.5],[181,-205],[225,-222.6],[227,-235],[270,-252.4],[274,-255],[331,-278.8],[341,-296]],1,1.7,'#cfd3d0','alu',REBUILT,99],
  [C.sheets.line.filter((_,i)=>i%2===0),0,1.7,'#1f2422','iron',SEVENTIES+.03,4.14,true],...C.nets.map(q=>[q,2,5.5,'#4d6b58','net',REBUILT,99]),...runs.map(q=>[q,0,1.2,'#e0dcd2','paint',SEVENTIES,4.2])])
 // Until then the paling stood on the stone edge of the road: long granite slabs on the rough wall that holds the road above the course
 {const k=new Kit({name:'edge of the road',seed:21,detail:C.detail,style:'grow',birth:()=>0})
  panels([...HOME,...ROADSIDE.slice(0,12)],2.45,(ax,ay,bx,by)=>{const z=min(ground(ax,ay),ground(bx,by));k.piece({},()=>k.side(ax,ay,bx,by,z,L=>{k.mat('granite',vary(k,'#bdb3a1',.05));k.box(-.01,-.1,-1.4,L+.01,.2,-.13,'blrt');k.mat('granite',vary(k,'#c6bfb0',.05));k.box(.006,-.12,-.13,L-.006,.23,.05,'')}))})
  C.kits.push({b:C.raise(k,{assembled:false,probe:false}),on:p=>p<1.39})}
 // From about 1930 to the late forties (view across the course of about 1933): a plain pale wall with a level coping, on the course side a bare bank
 // at its foot and a white hut behind it at the bend. No fence, no trees.
 {const k=new Kit({name:'wall of the thirties',seed:12,detail:C.detail,style:'grow',birth:x=>sat((x+50)/240)}),crest=(x,y)=>x>100?mix(1.9,.2,sat((x-100)/90)):mix(1.9,1.4,sat((-92-y)/30));let c=0
  panels([...HOME,...ROADSIDE.slice(0,12)],2.45,(ax,ay,bx,by)=>{const z=min(ground(ax,ay),ground(bx,by)),T=max(.95,crest((ax+bx)/2,(ay+by)/2)-z),post=c++%5===0;k.piece({},()=>k.side(ax,ay,bx,by,z,L=>{
   k.mat('stucco',vary(k,'#d6cfbe',.03));k.box(-.01,-.2,-1.4,L+.01,.24,T,'blr');if(post){k.box(-.22,-.26,-1.4,.22,.44,T,'b');k.mat('concrete','#ddd7c8');k.box(-.27,-.36,T-.02,.27,.5,T+.13,'')}
   k.mat('concrete','#ddd7c8');k.box(-.02,-.29,T,L+.02,.32,T+.1,'');k.mat('stucco','#a89f8e');k.box(0,.24,-1.4,L,.3,min(T-.5,.12+k.rand()*.1),'ktb')}))})
  // hut: white walls, a low roof of iron sheets
  k.piece({},()=>k.frame(-18.6,-106.4,level(-18.6,-106.4),39.6,()=>{k.mat('stucco','#dbd6c9');k.box(-2.4,-1.8,-.7,2.4,1.8,2.45,'bt');k.mat('panel','#a7a294');k.roof(-2.4,-1.8,2.4,1.8,2.45,1.05,{hip:false,over:.32,mat:'panel',colour:'#a7a294'});k.mat('stucco','#dbd6c9');for(const x of [-2.4,2.4])k.face(x<0?[[x,1.8,2.45],[x,-1.8,2.45],[x,0,3.5]]:[[x,-1.8,2.45],[x,1.8,2.45],[x,0,3.5]]);k.mat('iron','#36362f');k.box(.5,-1.86,0,1.5,-1.79,2.05,'kb');k.box(-1.6,-1.86,.95,-.5,-1.79,1.85,'k');k.box(2.39,-.6,.95,2.46,.5,1.85,'l')}))
  C.kits.push({b:C.raise(k,{probe:false}),set:p=>span(p,[1.33,1.39])*(1-span(p,[2.4,2.46])),lift:1})}
 // Then (seen in the photograph of 1958) opposite the hospital a pale boarded fence as high as a man can reach, its top level
 // from end to end; round the bend a low plastered wall with iron pickets on it.
 {const k=new Kit({name:'fence of the fifties',seed:3,detail:C.detail,style:'grow',birth:x=>1-sat((x+50)/240)}),crest=x=>x<70?2.45:mix(2.45,.3,sat((x-70)/120))
  panels(line,2.45,(ax,ay,bx,by,i)=>{const z=min(ground(ax,ay),ground(bx,by)),close=near(ax,ay),T=max(2.1,crest((ax+bx)/2)-z);k.piece({},()=>k.side(ax,ay,bx,by,z,L=>{
   if(ax>-21){
    k.mat('stucco','#c9c1b0');k.box(-.01,-.2,-1.5,L+.01,.22,-.06,'blr');k.mat('concrete','#b3aa98');k.box(0,-.1,-.06,L,.1,.34,'blr');k.mat('timber','#c3bfae');k.box(0,-.02,.34,L,.02,T-.06,'lrt');k.fine(()=>{const n=close?12:6;for(let q=1;q<n;q++)k.box(L*q/n-.022,-.034,.34,L*q/n+.022,-.02,T-.42,'kb')})
    k.box(0,-.05,T-.42,L,-.02,T-.32,'kblr');k.box(-.02,-.07,T-.06,L+.02,.07,T,'');k.mat('timber','#8d8472');k.box(-.06,.02,-.2,.06,.15,T-.06,'f');for(const h of [.62,T-.5])k.box(.06,.02,h,L-.06,.09,h+.1,'f');return
   }
   k.mat('stucco','#d8d2c3');k.box(-.01,-.2,-1.5,L+.01,.22,-.06,'blr');k.box(0,-.11,-.06,L,.11,.72,'blr');k.box(-.17,-.17,-.5,.17,.17,2.02,'b');k.box(-.2,-.2,2.02,.2,.2,2.12,'');k.box(.17,-.15,.72,L-.17,.15,.8,'lr')
   k.mat('iron','#d3cebf');k.box(.17,-.02,.92,L-.17,.02,.96,'lr');k.box(.17,-.02,1.78,L-.17,.02,1.82,'lr');k.fine(()=>{const n=close?14:7;for(let q=0;q<n;q++){const x=.17+(L-.34)*(q+.5)/n;k.box(x-.011,-.011,.8,x+.011,.011,1.95,'tb')}})}))})
  C.kits.push({b:C.raise(k,{probe:false}),set:p=>span(p,[2.402,2.462])*(1-span(p,[SEVENTIES-.03,SEVENTIES])),lift:1})}
 // Seventies: concrete panels with a picket rail on top; a clipped hedge stood behind it
 {const k=new Kit({name:'wall of the seventies',seed:4,detail:C.detail,style:'grow',birth:x=>sat((x+50)/240)})
  panels(line,3,(ax,ay,bx,by)=>{const z=min(ground(ax,ay),ground(bx,by)),close=near(ax,ay);k.piece({},()=>k.side(ax,ay,bx,by,z,L=>{k.mat('concrete','#c6c0b2');k.box(0,-.07,-.5,L,.07,1.62,'blr');k.box(-.11,-.12,-.5,.11,.12,1.74,'b');k.mat('iron','#d8d5cb');for(const h of [1.86,2.6])k.box(0,-.02,h,L,.02,h+.045,'lr');k.box(-.03,-.03,1.74,.03,.03,2.7,'b');k.fine(()=>{const n=close?17:6;for(let q=1;q<n;q++)k.box(L*q/n-.01,-.01,1.62,L*q/n+.01,.01,2.66,'tb')})}))})
  C.kits.push({b:C.raise(k,{probe:false}),set:p=>span(p,[SEVENTIES,SEVENTIES+.03])*(1-span(p,[4.36,4.4])),lift:1})}
 // Behind that wall an ivy hedge taller than a man, closed from end to end, with a clipped border at its foot (photograph of 1993)
 // Its leaves are planted; what is drawn here is the dark inside that no gap may show the road through
 {const k=new Kit({name:'ivy hedge',seed:9,detail:C.detail,style:'grow',birth:x=>sat((x+50)/240)}),R=rng(91)
  panels([...HOME,...ROADSIDE.slice(0,11)],2.8,(ax,ay,bx,by)=>{const z=min(ground(ax,ay),ground(bx,by)),mx=(ax+bx)/2,my=(ay+by)/2,l=hypot(bx-ax,by-ay),nx=-(by-ay)/l,ny=(bx-ax)/l,g=level(mx+nx*2.4,my+ny*2.4)-z,top=max(2.3,g+3.4)+.26*(fbm1(mx*.13+my*.17)-.5)+R()*.08,size=(top-g+.25)/2.6,turn=Math.atan2(by-ay,bx-ax)*180/PI
   k.piece({},()=>k.side(ax,ay,bx,by,z,L=>{k.mat('turf','#26381f');k.box(-.03,.62,g-.5,L+.03,1.52,top-.22,'b');k.mat('turf',vary(k,'#5f7338',.1));k.box(-.03,2.02,g-.4,L+.03,2.75,g+.40+k.rand()*.05,'b');k.box(.05,2.10,g+.40,L-.05,2.67,g+.47+k.rand()*.05,'b')}))
   C.plant('screen',mx+nx*1.08,my+ny*1.08,z+g-.12,{s:size,rot:turn+(R()<.5?180:0),from:SEVENTIES+.01,to:4.28,span:.04})})
  C.kits.push({b:C.raise(k,{probe:true}),set:p=>span(p,[SEVENTIES+.01,SEVENTIES+.05])*(1-span(p,[4.26,4.32])),lift:1})}
 // After the rebuilding a green hoarding, then the cream wall of today with its grooves
 {const k=new Kit({name:'green hoarding',seed:5,detail:C.detail,style:'grow',birth:x=>sat((x-20)/180)})
  panels(HOME,2.4,(ax,ay,bx,by)=>{const z=min(ground(ax,ay),ground(bx,by));k.piece({},()=>k.side(ax,ay,bx,by,z,L=>{k.mat('panel','#2f6350');k.box(0,-.03,.05,L,.03,2.6,'lr');k.mat('steel','#7e8583');k.box(-.04,.03,-.2,.04,.13,2.62,'b');k.box(0,.03,1.2,L,.08,1.27,'lrk');k.fine(()=>{for(let q=0;q<9;q++)k.box(L*(q+.5)/9-.02,-.05,.05,L*(q+.5)/9+.02,-.03,2.6,'kb')})}))})
  C.kits.push({b:C.raise(k,{probe:false}),set:p=>span(p,[4.38,4.41])*(1-span(p,[7.2,7.27])),lift:1})}
 {const k=new Kit({name:'cream wall',seed:6,detail:C.detail,style:'grow',birth:x=>1-sat((x-30)/170)}),W=HOME.slice(0,4);let top=0
  panels(W,2.42,(ax,ay,bx,by)=>{const z=min(ground(ax,ay),ground(bx,by));k.piece({},()=>k.side(ax,ay,bx,by,0,L=>{
   k.mat('concrete','#c9bfa6');const lines=[z-.5,.52,1.08,1.67,2.26,2.92];for(let q=0;q<5;q++)k.box(.006,-.2,lines[q]+(q?.035:0),L-.006,.2,lines[q+1]-(q<4?.035:0),q?'':'b');k.box(.006,-.165,z-.4,L-.006,.165,2.92,'tb')
   k.mat('paintwall','#dcd6c6');k.box(0,-.24,2.94,L,.24,3.02,'lr');k.mat('concrete','#cdc3aa');k.box(.006,-.15,3.08,L-.006,.15,4.16,'');k.mat('panel','#3c3f3d');k.box(.1,-.1,3.02,.22,.1,3.08,'');k.box(L-.22,-.1,3.02,L-.1,.1,3.08,'')}))})
  C.kits.push({b:C.raise(k,{probe:false}),set:p=>span(p,[7.24,7.33]),lift:1})}
 // Garden of today: grey piers with pyramid caps along the pavement, dark green steel between them
 {const k=new Kit({name:'garden wall',seed:8,detail:C.detail,style:'grow',birth:(x,y)=>sat(-(y+80)/170)});let c=0
  panels(ROADSIDE.slice(0,17),3.1,(ax,ay,bx,by)=>{const z=min(ground(ax,ay),ground(bx,by)),gate=c++%16===7;k.piece({},()=>k.side(ax,ay,bx,by,z,L=>{k.mat('stucco','#a29d92');k.box(-.23,-.23,-.4,.23,.23,2.1,'b');k.sweep([[.05,0],[.05,.1],[-.23,.32]],[[-.23,-.23],[.23,-.23],[.23,.23],[-.23,.23]],2.1,{closed:true});if(gate)return;k.mat('concrete','#938e83');k.box(.23,-.12,-.4,L-.23,.12,.34,'blr');k.mat('iron','#2c4636');for(const h of [.42,1.05,1.82])k.box(.23,-.02,h,L-.23,.02,h+.05,'lr');k.fine(()=>{const n=near(ax,ay)?20:9;for(let q=1;q<n;q++)k.box(.23+(L-.46)*q/n-.009,-.009,.4,.23+(L-.46)*q/n+.009,.009,1.98,'tb')})}))})
  // Playground: slide tower, swings, benches on the soft floor
  const a=spreadLine(GARDENSIDE.slice(1),40),b=spreadLine(ROADSIDE,40),[x,y]=lerp2(a[16],b[16],.36);k.frame(x,y,level(x,y),70,()=>{const post=(u,v,h)=>k.cylinder(u,v,0,h,.05,.05,6);k.mat('plastic','#b2402f');for(const u of [0,1.4])for(const v of [0,1.4])post(u,v,2.9);k.mat('plastic','#d0a32c');k.box(0,0,1.25,1.4,1.4,1.32,'');k.roof(0,0,1.4,1.4,2.8,.7,{hip:true,over:.2,mat:'plastic',colour:'#2f6a94',ridge:false});k.mat('plastic','#2f7a5f');k.face([[1.4,.4,1.3],[4,.4,.25],[4,1,.25],[1.4,1,1.3]]);k.face([[1.4,1,1.26],[4,1,.21],[4,.4,.21],[1.4,.4,1.26]]);k.mat('plastic','#c4672c');for(const v of [4,6.6])k.tube([[-.7,v,0],[0,v,2.2],[.7,v,0]],.04,6);k.tube([[0,4,2.2],[0,6.6,2.2]],.04,6);for(const v of [4.7,5.7]){k.box(-.2,v,.5,.2,v+.45,.54,'');k.fine(()=>{k.box(-.01,v,.54,.01,v+.02,2.2,'tb');k.box(-.01,v+.43,.54,.01,v+.45,2.2,'tb')})}})
  k.mat('timber','#7b5f43');for(const i of [6,10,24,28,33]){const [u,v]=lerp2(a[i],b[i],.72);k.frame(u,v,level(u,v),i*9,()=>{k.box(-.8,-.22,.4,.8,.22,.46,'');k.box(-.7,-.18,0,-.62,.18,.4,'tb');k.box(.62,-.18,0,.7,.18,.4,'tb')})}
  C.kits.push({b:C.raise(k,{probe:false}),set:p=>span(p,[4.36,4.42]),lift:1})}
}
// ---- lettering and artwork, drawn once into the shared atlas
function artwork(signs){
 const roman=['XII','I','II','III','IIII','V','VI','VII','VIII','IX','X','XI'],draw=(key,w,h,fn,k=.5)=>signs.draw(key,w*k,h*k,g=>{g.scale(k,k);fn(g,w,h)}) // small: the atlas is shared with the lettering of the hospital
 return {
  clock:draw('racecourse clock',220,220,(g,w)=>{const c=w/2;g.fillStyle='#2c2b28';g.beginPath();g.arc(c,c,c-1,0,7);g.fill();g.fillStyle='#e6e0d0';g.beginPath();g.arc(c,c,c-9,0,7);g.fill();g.fillStyle='#1f1e1c';g.font="700 24px 'HKSH Roman',serif";g.textAlign='center';g.textBaseline='middle';roman.forEach((t,i)=>{const a=i*PI/6;g.save();g.translate(c+78*sin(a),c-78*cos(a));g.rotate(a);g.fillText(t,0,0);g.restore()});g.lineCap='round';for(const [a,l,b] of [[-.95,46,8],[1.72,70,5]]){g.lineWidth=b;g.strokeStyle='#1f1e1c';g.beginPath();g.moveTo(c,c);g.lineTo(c+l*sin(a),c-l*cos(a));g.stroke()}}),
  poster:draw('race night poster',216,1200,(g,w,h)=>{const s=g.createLinearGradient(0,0,0,h);s.addColorStop(0,'#1d2c57');s.addColorStop(.55,'#23508a');s.addColorStop(1,'#1f5a3a');g.fillStyle=s;g.fillRect(0,0,w,h);g.fillStyle='rgba(255,244,214,.85)';for(const [x,y] of [[40,90],[104,70],[168,94]])for(let i=0;i<9;i++){g.beginPath();g.arc(x+(i%3-1)*12,y+floor(i/3)*12,4,0,7);g.fill()}
   for(let q=0;q<4;q++){g.save();g.translate(50+q*34,760+q*46);g.scale(.62,.62);horseShape(g,['#2a1a12','#4a2c1b','#1b1613','#6a4630'][q],['#c23b33','#e3c23c','#3c7fc0','#e9e6de'][q]);g.restore()}
   g.fillStyle='#f3ecdc';g.textAlign='center';g.font="700 74px 'HKSH Serif',serif";['跑','馬','地','夜','賽'].forEach((t,i)=>g.fillText(t,w/2,230+i*88));g.font="700 26px 'HKSH Sans',sans-serif";g.fillText('HAPPY VALLEY',w/2,h-110);g.fillText('RACE NIGHT',w/2,h-74)}),
  club:draw('horseshoe',200,200,(g,w)=>{g.strokeStyle='#22386b';g.lineWidth=22;g.beginPath();g.arc(100,92,58,2.35,.8);g.stroke();g.fillStyle='#e9c14d';for(let i=0;i<7;i++){const a=2.6+i*.67;g.beginPath();g.arc(100+58*cos(a),92+58*sin(a),4,0,7);g.fill()}g.fillStyle='#22386b';g.font="700 30px 'HKSH Sans',sans-serif";g.textAlign='center';g.fillText('賽馬會',100,184)}),
  screen:draw('race screen',1500,170,(g,w,h)=>{
   g.fillStyle='#0c1410';g.fillRect(0,0,w,h);const s=g.createLinearGradient(0,0,0,h);s.addColorStop(0,'#29405c');s.addColorStop(.34,'#5d7d86');s.addColorStop(.36,'#2e6b34');s.addColorStop(1,'#3f8a3e');g.fillStyle=s;g.fillRect(470,0,640,h);g.fillStyle='#e8e6dc';g.fillRect(470,84,640,4);for(let i=0;i<22;i++)g.fillRect(474+i*29,84,3,18)
   for(let q=0;q<7;q++){g.save();g.translate(560+q*72+(q%2)*18,112+(q%3)*15);g.scale(.42,.42);horseShape(g,['#2a1a12','#4a2c1b','#1b1613','#6a4630'][q%4],['#d23b33','#f0d03c','#3c7fd0','#f1eee6','#30a060','#c050a0','#f08030'][q]);g.restore()}
   g.font="700 23px 'HKSH Sans',sans-serif";g.textBaseline='middle';for(let r=0;r<6;r++){g.fillStyle=r%2?'#12241c':'#183026';g.fillRect(8,8+r*26,448,25);g.fillStyle='#f2c94c';g.fillText(String(r+1),20,21+r*26);g.fillStyle='#e9efe9';g.fillText(['快樂谷','春風得意','跑馬地之星','晨曦','金鞍','綠茵'][r],60,21+r*26);g.fillText((3.4+r*2.7).toFixed(1),330,21+r*26)}
   g.fillStyle='#f2c94c';g.font="700 58px 'HKSH Sans',sans-serif";g.fillText('20:15',1140,48);g.fillStyle='#e9efe9';g.font="700 34px 'HKSH Sans',sans-serif";g.fillText('第四場  1650米',1140,104);g.fillText('草地  HAPPY VALLEY',1140,144)}),
  post:draw('winning post',160,160,(g,w)=>{g.fillStyle='#e9e5da';g.beginPath();g.arc(80,80,79,0,7);g.fill();g.fillStyle='#a5281f';g.beginPath();g.arc(80,80,64,0,7);g.fill();g.fillStyle='#f0ece2';g.font="700 92px 'HKSH Roman',serif";g.textAlign='center';g.textBaseline='middle';g.fillText('W',80,86)}),
  board:draw('result board',360,200,(g,w,h)=>{g.fillStyle='#17191a';g.fillRect(0,0,w,h);g.fillStyle='#dcd8cc';g.font="700 40px 'HKSH Roman',serif";g.textBaseline='middle';['1st   7','2nd   3','3rd  11'].forEach((t,i)=>g.fillText(t,40,42+i*58));g.fillText('No. 4',220,42)}),
  furlong:[2,4,6,8,10,12].map(n=>draw('metre'+n,120,120,(g)=>{g.fillStyle='#e9e5da';g.beginPath();g.arc(60,60,59,0,7);g.fill();g.fillStyle=n%4?'#1f4f8a':'#a5281f';g.beginPath();g.arc(60,60,50,0,7);g.fill();g.fillStyle='#f0ece2';g.font="700 50px 'HKSH Sans',sans-serif";g.textAlign='center';g.textBaseline='middle';g.fillText(String(n*100),60,63)}))
 }
}
// A galloping horse and rider in profile, for posters and the screen: about 180 units long, feet at y = 60
function horseShape(g,coat,silk){
 g.fillStyle=coat;g.beginPath();g.moveTo(-70,-8);g.quadraticCurveTo(-40,-26,0,-20);g.quadraticCurveTo(30,-24,52,-40);g.lineTo(78,-62);g.lineTo(84,-72);g.lineTo(88,-60);g.lineTo(106,-42);g.lineTo(100,-34);g.lineTo(80,-42);g.quadraticCurveTo(62,-8,48,4);g.quadraticCurveTo(0,20,-46,10);g.quadraticCurveTo(-74,14,-70,-8);g.fill()
 g.strokeStyle=coat;g.lineCap='round';g.lineWidth=9;for(const L of [[[44,0],[72,14],[96,36]],[[36,2],[52,26],[40,48]],[[-54,2],[-76,22],[-102,42]],[[-46,6],[-52,30],[-80,54]]]){g.beginPath();g.moveTo(...L[0]);g.lineTo(...L[1]);g.lineTo(...L[2]);g.stroke()}
 g.lineWidth=6;g.beginPath();g.moveTo(-70,-8);g.quadraticCurveTo(-96,-16,-112,2);g.stroke();g.fillStyle=silk;g.beginPath();g.ellipse(6,-44,26,13,-.25,0,7);g.fill();g.beginPath();g.arc(36,-58,10,0,7);g.fill();g.fillStyle='#ece8de';g.beginPath();g.ellipse(-6,-26,12,9,.4,0,7);g.fill()
}

// ---- things on and beside the course
function furniture(C){
 const {level,loops,plant,person}=C,course=C.city.course,k=new Kit({name:'course of today',seed:15,detail:C.detail,style:'pop'}),R=k.rand,white='#e2dfd6'
 const today=(x,y,z=0)=>[x,y,level(x,y)+z]
 // The big screen: a slightly bent wall on the infield that faces the stands
 {const P=[[288,-128.4],[264,-133.2],[245,-134],[224.6,-125.2]],L=lens(P),W=L[3];P.slice(1).forEach((p,i)=>k.side(...P[i],...p,0,w=>{const e=C.art.screen,u0=mix(e.u0,e.u1,L[i]/W),u1=mix(e.u0,e.u1,L[i+1]/W);k.mat('panel','#2b2e30');k.box(0,.05,FLOOR,w,.9,6.6,'');k.box(-.1,-.12,6.3,w+.1,.05,6.75,'');k.box(-.1,-.12,-1.5,w+.1,.05,-1.05,'');k.sign({...e,u0,u1},.05,-1.05,w-.1,7.35,{y:.03,glow:1})
   const n=Math.max(2,Math.round(w/4.2));k.mat('panel','#4a5054');for(let j=0;j<=n;j++){const x=.3+j*(w-.6)/n;k.box(x-.11,.9,FLOOR,x+.11,1.16,6.7,'');k.tube([[x,1.1,4.6],[x,3.3,FLOOR]],.07,5);k.tube([[x,1.1,1.6],[x,2.15,.95]],.045,4)}
   for(const z of [-1.0,2.0,5.0]){k.mat('panel','#5a6165');k.box(0,.9,z-.16,w,1.12,z,'');if(z>0){k.mat('panel','#7b8285');k.box(0,1.16,z,w,1.95,z+.05,'');k.mat('iron','#5f676b');for(const q of [.55,1.05])k.box(0,1.91,z+q,w,1.95,z+q+.04,'');for(let j=0;j<=n*2;j++)k.box(.3+j*(w-.6)/n/2-.02,1.905,z+.05,.3+j*(w-.6)/n/2+.02,1.945,z+1.05,'tb')}}
   k.mat('panel','#33383b');k.fine(()=>{for(let j=0;j<n;j++){const x=.3+(j+.5)*(w-.6)/n;for(const z of [.35,3.35]){k.box(x-1.3,.9,z,x+1.3,.94,z+1.1,'f');for(let q=0;q<5;q++)k.box(x-1.2,.94,z+.1+q*.2,x+1.2,.965,z+.2+q*.2,'f')}}});k.mat('iron','#7c8487');for(const x of [1.1,1.5])k.box(x-.025,1.98,FLOOR,x+.025,2.03,6,'tb');k.fine(()=>{for(let z=FLOOR+.3;z<5.8;z+=.32)k.box(1.1,1.985,z,1.5,2.02,z+.03,'lr')})}))}
 // Winning post: a slim white column on either rail with a red and white disc, mirror and camera cabin opposite
 for(const [w,s] of [[-1.3,1],[WIDE+1.5,-1]]){const q=loops.now.at(0,w);k.frame(q[0],q[1],level(q[0],q[1]),q[2]*180/PI,()=>{k.mat('paint',white);k.cylinder(0,0,0,6.2,.09,.07,10);k.mat('paint','#a5281f');for(const z of [1.4,2.8,4.2])k.cylinder(0,0,z,z+.6,.095,.09,10,{caps:false});for(const a of [90,-90])k.frame(0,0,0,a,()=>k.sign(C.art.post,-.6,5.7,1.2,1.2,{y:-.06,glow:.3}));k.mat('panel','#30363a');k.box(-.5,-.03,5.6,.5,.03,7,'')})}
 // Distance discs every 200 m, counted back from the post
 C.art.furlong.forEach((e,i)=>{const d=(i+1)*200,q=loops.now.at(d,-1.4);k.frame(q[0],q[1],level(q[0],q[1]),q[2]*180/PI+180,()=>{k.mat('paint',white);k.cylinder(0,0,0,2.6,.05,.05,8);k.sign(e,-.45,2.2,.9,.9,{y:-.07});k.mat('paint',white);k.box(-.4,-.05,2.25,.4,.03,3.05,'')})})
 // Goals: movable frames with nets, rugby posts with blue pads, small hockey goals. Natural pitches had theirs carried off between matches.
 const big=[],five=[],small=[],posts=[]
 C.pitches.forEach(p=>{const [x,y,,,deg]=p.at,[a,b]=p.lines,c=cos(deg*PI/180),t=sin(deg*PI/180),at=(u,v)=>[x+u*c-v*t,y+u*t+v*c,FLOOR+.055],g=max(.62,min(1,a/50));if(!p.kind)return
  for(const e of [-1,1]){const d=deg-90*e;if(p.kind===3)small.push([...at(e*a,0),d,1,1,REBUILT-.02,99]);else if(p.kind===2)posts.push([...at(e*(a-6),0),d,1,1,REBUILT-.02,99]);else big.push([...at(e*a,0),d,g,g,p.look===1?PLASTIC:REBUILT-.02,99]);if(p.kind===1||p.kind===2)big.push([...at(e*a,0),d,.94,.92,SEVENTIES+.03,4.13])}
  if(p.kind===5)for(const e of [-1,1])for(const f of [-1,1])five.push([...at(e*a*.5,f*(b-1.4)),deg+(f>0?0:180),1,1,REBUILT-.02,99])
  k.fine(()=>{for(const e of [-1,1])for(const f of [-1,1]){const [u,v]=at(e*a,f*b);k.mat('paint','#d9b23a');k.cylinder(u,v,FLOOR,FLOOR+1.55,.018,.018,5,{caps:false})}})
 })
 const goal=(w,h,d)=>g=>{g.mat('plastic','#e6e3da');g.tube([[-w/2,0,0],[-w/2,0,h],[w/2,0,h],[w/2,0,0]],.055,6);g.mat('panel','#b9bbb8');for(const e of [-w/2,w/2])g.tube([[e,0,h],[e,d*.45,h-.05],[e,d,.05],[e,0,.05]],.022,4);g.tube([[-w/2,d,.05],[w/2,d,.05]],.022,4);g.mat('net','#c9ccc8');for(let i=1;i<9;i++){const q=-w/2+w*i/9;g.one(()=>{for(const [y0,z0,y1,z1] of [[0,h,d*.45,h-.05],[d*.45,h-.05,d,.05]])for(const f of [0,1]){const F=[[q-.008,y0,z0],[q+.008,y0,z0],[q+.008,y1,z1],[q-.008,y1,z1]];g.face(f?F.reverse():F)}})}for(let i=1;i<6;i++){const m=i/6,y=mix(d*.45,d,m),z=mix(h-.05,.05,m);g.box(-w/2,y-.007,z-.007,w/2,y+.007,z+.007,'lr')}}
 stamp(C,'goals',big,goal(7.32,2.44,1.9));stamp(C,'small goals',five,goal(5,2,1.3));if(small.length)stamp(C,'hockey goals',small,goal(3.66,2.14,1.2))
 stamp(C,'rugby posts',posts,g=>{g.mat('plastic','#e6e3da');for(const z of [-2.8,2.8])g.cylinder(z,0,0,10.5,.075,.05,8);g.tube([[-2.8,0,3],[2.8,0,3]],.055,6);g.mat('cloth','#27508c');for(const z of [-2.8,2.8])g.box(z-.2,-.2,0,z+.2,.2,2.1,'b')})
 // Pavilions over the stairs of the tunnels under the track, kiosks, starting gate, judges' tower
 const pavilion=(x,y,deg,l=9)=>k.frame(...today(x,y),deg,()=>{k.mat('concrete','#b9b2a4');k.box(-l/2,-2,0,l/2,-1.75,1.15,'b');k.box(-l/2,1.75,0,l/2,2,1.15,'b');k.box(-l/2,-2,0,-l/2+.25,2,2.7,'b');k.mat('panel','#5b6a66');k.box(-l/2-.4,-2.5,2.7,l/2+.6,2.5,2.88,'');k.mat('steel','#8f9694');for(const u of [-l/2+.4,0,l/2-.3])for(const v of [-1.87,1.87])k.cylinder(u,v,1.15,2.7,.05,.05,6,{caps:false});k.mat('concrete','#4c4943');k.box(-l/2+.25,-1.75,.02,l/2-1.6,1.75,.05,'b');k.mat('flat','#1a1b1a');k.box(-l/2+.26,-1.74,.05,-l/2+4.4,1.74,.07,'b')})
 const inside=(s,w)=>{const q=loops.now.at(s,-w);return [q[0],q[1],q[2]*180/PI]};pavilion(...inside(262,13));pavilion(...inside(96,13));pavilion(...inside(1376,13));pavilion(...inside(700,14))
 const kiosk=(x,y,deg,c='#3f7f7d')=>k.frame(...today(x,y),deg,()=>{k.mat('panel',c);k.stained(.35,()=>k.box(-2.1,-1.2,.12,2.1,1.2,2.6,'b'),.4);k.mat('concrete','#8f8b82');k.box(-2.2,-1.3,-.06,2.2,1.3,.12,'b');k.mat('panel','#d8d4c8');k.stained(.4,()=>k.box(-2.4,-1.6,2.6,2.4,1.5,2.78,''),0);k.mat('panel','#6d7375');k.box(-2.42,-1.72,2.62,2.42,-1.6,2.74,'k');k.mat('steel','#b9bdbd');k.box(-2.0,-1.52,.98,1.95,-1.2,1.03,'k');k.fine(()=>{k.mat('panel','#2c3134');k.box(-1.95,-1.29,2.02,1.9,-1.2,2.24,'k');k.mat('panel','#cfcdc4');k.box(-.55,1.2,1.7,.35,1.5,2.3,'f');k.mat('iron','#3b4144');k.box(-.45,1.5,1.78,.05,1.51,2.22,'f');k.mat('panel','#dcd8cc');k.box(1.0,1.2,.14,1.85,1.235,2.1,'f');k.mat('chrome','#c8c8c4');k.box(1.1,1.235,1.05,1.18,1.29,1.12,'f')});k.mat('paint','#d9d0b8');for(const u of [-1.9,.1])k.louvre(u,.2,1.75,2.2,{y:-1.26,deep:.05,pitch:.12});k.mat('panel','#e4e0d4');k.box(-2.1,-1.24,2.25,2.1,-1.2,2.55,'k')})
 kiosk(236,-81,5);kiosk(262,-78.6,5,'#7a3f3a');kiosk(316,-73.4,5);kiosk(361,-76,-8);kiosk(118,-127.4,3);kiosk(388,-370,-46);kiosk(64,-262,-24)
 {const q=loops.now.at(1180,WIDE-6);k.frame(q[0],q[1],level(q[0],q[1]),q[2]*180/PI,()=>{k.mat('panel','#2f6a54');for(let i=0;i<=14;i++)k.box(-1.6,-11+i*1.5-.05,.3,1.6,-11+i*1.5+.05,2.3,'');k.box(-1.7,-11.4,2.3,1.7,10.4,2.5,'');k.box(-.6,-11.4,2.5,.6,10.4,3.4,'');k.mat('rubber','#1d1d1c');for(const u of [-1.2,1.2])for(const v of [-11.6,10.4])k.frame(u,v,.45,0,()=>k.box(-.45,-.12,-.45,.45,.12,.45,''))})}
 // Globe lamps on black posts along the forecourt and the walks, benches, litter bins
 for(let x=222;x<540;x+=26){const s=sub(FRONT,(x-209)*1.055,(x-209)*1.055+.4)[0],q=[s[0]-(x>380?4:1),s[1]-10.4];k.frame(...today(...q),0,()=>{k.mat('iron','#23282a');k.cylinder(0,0,0,4.1,.07,.05,8);k.box(-.5,-.03,3.7,.5,.03,3.76,'');k.mat('lamp','#ffe3b8');for(const u of [-.5,.5])k.lathe([[0,-.2],[.17,-.1],[.19,.02],[.13,.14],[0,.19]],u,0,3.98,8)});C.lights.push({at:today(q[0],q[1],4),colour:[1,.82,.6],power:.25,radius:9,from:REBUILT,to:99})}
 k.mat('timber','#80664a');for(const [x,y,d] of [[98,-127,3],[140,-123.4,5],[176,-128.6,8],[226,-141.6,20],[318,-155.6,3],[372,-157.6,0],[437,-206,65],[398,-251,48],[352,-299,60],[36,-196,96],[34,-242,-60],[96,-276,-22],[150,-300,-24]])k.frame(x,y,FLOOR+.055,d,()=>{k.box(-.8,-.2,.42,.8,.2,.47,'');k.box(-.8,.18,.6,.8,.22,.85,'');k.fine(()=>{k.box(-.7,-.18,0,-.64,.2,.6,'tb');k.box(.64,-.18,0,.7,.2,.6,'tb')})})
 // Shelters for the players beside the pitches near the hospital, a drain every few steps inside the rail
 for(const [x,y,d] of [[88,-137.6,2],[101,-137.4,2],[128,-138.4,4],[152,-140.5,6]])k.frame(...today(x,y),d,()=>{k.mat('panel','#8b918f');for(const u of [-2.2,2.14])k.box(u,-.9,0,u+.06,.5,1.95,'b');k.mat('panel','#2f5f7a');k.box(-2.3,.46,0,2.3,.52,1.95,'b');k.sweep([[-1.15,1.98],[-.6,2.10],[.1,2.12],[.62,1.95],[.62,1.90],[.1,2.06],[-.6,2.04],[-1.15,1.92]],[[-2.35,0],[2.35,0]],0);k.mat('timber','#8a6f4e');k.box(-2.1,.02,.42,2.1,.40,.47,'')})
 {const n=Math.round(loops.now.L/28);for(let i=0;i<n;i++){const q=loops.now.at((i+.37)*28,-.95);k.frame(q[0],q[1],level(q[0],q[1]),q[2]*180/PI,()=>{k.mat('concrete','#a8a296');k.box(-.42,-.27,-.05,.42,.27,.02);k.mat('iron','#26241f');k.box(-.34,-.19,.02,.34,.19,.026)})}}
 C.kits.push({b:C.raise(k,{probe:true}),set:p=>span(p,[4.39,4.43]),lift:1})

 // ---- the course before the rebuilding
 const o=new Kit({name:'course of the old days',seed:16,detail:C.detail,style:'pop'})
 for(const [l,w] of [[loops.old,-1.2],[loops.old,WIDE+1.2]]){const q=l.at(0,w);o.frame(q[0],q[1],level(q[0],q[1]),q[2]*180/PI,()=>{o.mat('paint',WHITE);o.cylinder(0,0,0,5.4,.1,.075,10);for(const a of [90,-90])o.frame(0,0,0,a,()=>{o.sign(C.art.post,-.55,5,1.1,1.1,{y:-.05});o.mat('paint',WHITE);o.box(-.5,-.04,5.05,.5,.02,6.05,'')})})}
 o.frame(...today(404,-91.4),190,()=>{o.mat('timber','#2b2a27');o.box(-2,-.05,1.2,2,.05,3.5,'');o.sign(C.art.board,-1.9,1.3,3.8,2.1,{y:-.07});o.mat('paint',WHITE);for(const x of [-1.9,1.8])o.box(x,0,0,x+.12,.14,3.7,'b')})
 for(const p of [...OLD_PITCHES,...PITCHES58])if(p[5]===1&&p[0]<230)for(const e of [-1,1]){const c=cos(p[4]*PI/180),s=sin(p[4]*PI/180),a=p[2]-3.2;o.frame(p[0]+e*a*c,p[1]+e*a*s,FLOOR+.055,p[4]-90*e,()=>{o.mat('paint',WHITE);for(const z of [-3.3,3.22])o.box(z,-.05,0,z+.09,.05,2.3,'b');o.box(-3.3,-.05,2.3,3.31,.05,2.39,'')})}
 // Kiosk and shelter at the bend of the photograph of 1958
 o.frame(...today(-41.8,-140.1),62,()=>{o.mat('stucco','#dcd6c7');o.wall(0,0,7,3,[1.05,2,2.95,3.9,4.85].map(x=>({x,z:1.65,w:.42,h:.85})),{});o.box(0,.26,-.6,7,2.2,3,'fb');o.box(-.2,-.25,3,7.2,2.4,3.16,'')})
 C.kits.push({b:C.raise(o,{probe:false}),set:p=>1-span(p,[3.19,3.215]),lift:1})
 // Between 1973 and the rebuilding: green steel patrol tower, hut, distance posts (photograph of 1993)
 const m=new Kit({name:'course of the seventies',seed:17,detail:C.detail,style:'pop'})
 stamp(C,'patrol towers',[[12,-86,0,-60],[538,-402,0,150],[90,-331,0,20]].map(q=>[q[0],q[1],level(q[0],q[1])-.05,q[3],1,1,SEVENTIES+.02,TALLER]),m=>{
  const G='#24452f',strip=(a,b,w,y)=>{const d=hypot(b[0]-a[0],b[1]-a[1]),u=(b[1]-a[1])/d*w,v=-(b[0]-a[0])/d*w,F=[[a[0]-u,y,a[1]-v],[a[0]+u,y,a[1]+v],[b[0]+u,y,b[1]+v],[b[0]-u,y,b[1]-v]];m.face(F);m.face(F.map(p=>[p[0],p[1]+.03,p[2]]).reverse())}
  m.mat('concrete','#8f8a7e');for(const u of [-1.4,1.4])for(const v of [-1.4,1.4])m.stained(0,()=>m.box(u-.28,v-.28,-.4,u+.28,v+.28,.16),.6);m.mat('iron',G)
  for(const u of [-1,1])for(const v of [-1,1]){m.box(u*1.4-.07,v*1.4-.07,.16,u*1.4+.07,v*1.4+.07,8.2,'tb');m.box(u*1.4-.13,v*1.4-.13,.16,u*1.4+.13,v*1.4+.13,.19,'b')}
  for(let i=0;i<3;i++){const z=.35+i*2.62;for(const a of [0,90,180,270])m.frame(0,0,0,a,()=>{m.one(()=>{strip([-1.36,z],[1.36,z+2.5],.035,-1.45);strip([1.36,z],[-1.36,z+2.5],.035,-1.43)});m.box(-1.4,-1.46,z+2.5,1.4,-1.39,z+2.6,'');m.box(-.11,-1.475,z+1.14,.11,-1.42,z+1.36,'k')})}
  // cabin: ribbed sheet to the sill, windows all round, a flat hood over them
  m.box(-1.75,-1.75,8.2,1.75,1.75,8.34,'');m.mat('panel','#2c5239');for(const a of [0,90,180,270])m.frame(0,0,0,a,()=>{m.stained(.5,()=>{m.box(-1.6,-1.6,8.34,1.6,-1.54,9.25,'b');for(let i=0;i<9;i++)m.box(-1.5+i*.355,-1.625,8.36,-1.42+i*.355,-1.6,9.2,'kb');m.box(-1.6,-1.6,10.35,1.6,-1.54,10.75,'')},.3)
   m.mat('satin','#1c2524');m.box(-1.52,-1.565,9.25,1.52,-1.55,10.35,'ktblr');m.mat('paint','#d9d5c8');m.box(-1.62,-1.66,9.2,1.62,-1.54,9.27,'k');for(const x of [-1.6,-.80,-.02,.76,1.54])m.box(x,-1.61,9.27,x+.06,-1.56,10.35,'tbk');m.box(-1.6,-1.61,9.78,1.6,-1.57,9.82,'k');m.mat('panel','#2c5239')})
  m.mat('panel','#35523f');m.box(-2.05,-2.05,10.75,2.05,2.05,10.87,'');m.box(-1.98,-1.98,10.87,1.98,1.98,10.92,'b');m.mat('iron','#1f2a23');m.box(-2.09,-2.09,10.70,-2.03,2.09,10.80,'');m.box(-2.08,-2.0,.2,-2.02,-1.94,10.7,'tb')
  // ship's ladder inside the legs with its hatch, lamp, aerial, number
  m.mat('iron',G);m.box(.52,-.6,.1,.56,-.54,8.3,'tb');m.box(1.0,-.6,.1,1.04,-.54,8.3,'tb');for(let z=.4;z<8.2;z+=.31)m.box(.56,-.59,z,1.0,-.55,z+.03,'lrb');m.mat('panel','#565b5e');m.box(-.2,-2.3,10.45,.2,-2.05,10.72,'');m.mat('iron','#7f8580');m.box(1.3,1.3,10.9,1.33,1.33,13.4,'b');for(const z of [12.4,13])m.box(1.0,1.305,z,1.63,1.325,z+.02,'');m.mat('paint','#d9d5c8');m.box(-.55,-1.64,8.55,.55,-1.627,9.05,'k')})
 m.frame(...today(37,-150.6),43,()=>{m.mat('concrete','#9d978a');m.box(-.3,-.9,-.1,7.9,2.9,.10,'b');m.mat('panel','#234b36');m.stained(.5,()=>m.box(0,0,.10,7.6,2.6,2.5,'b'),.5);m.fine(()=>{for(let i=1;i<19;i++)m.box(i*.4-.025,-.02,.12,i*.4+.025,0,2.48,'kb')});m.mat('panel','#3a6450');m.box(-.35,-.75,2.5,7.95,2.95,2.60,'');m.box(-.35,-.78,2.42,7.95,-.72,2.62,'');m.mat('panel','#1c3227');m.box(.6,-.045,.12,1.5,-.02,2.1,'k');m.mat('satin','#1d2523');for(const x of [2.2,3.9,5.6])m.box(x,-.04,1.1,x+1.2,-.02,2.0,'k');m.mat('paint','#d9d5c8');for(const x of [2.2,3.9,5.6]){m.box(x-.05,-.055,1.05,x+1.25,-.02,1.1,'k');m.box(x+.57,-.05,1.1,x+.63,-.02,2.0,'ktb')}m.mat('timber','#6b563a');m.box(6.9,-.32,.10,7.5,-.04,.62,'b')})
 {const at=(x,y,d,fn)=>m.frame(x,y,FLOOR+.055,d,fn),pits=(k,step)=>{const n=Math.round(loops.now.L/step);for(let i=0;i<n;i++){const q=loops.now.at((i+.37)*step,-.95);k.frame(q[0],q[1],level(q[0],q[1]),q[2]*180/PI,()=>{k.mat('concrete','#a39d90');k.box(-.42,-.27,-.05,.42,.27,.02);k.mat('iron','#26241f');k.box(-.34,-.19,.02,.34,.19,.024);k.mat('iron','#5e5a50');k.fine(()=>{for(let j=0;j<6;j++)k.box(-.33+j*.115,-.19,.024,-.27+j*.115,.19,.036,'')})})}};pits(m,34)
  // water tank on blocks with its stand pipe, garden taps with a coil of hose, benches along the fence, a roller and the bucket trolley for the white lines
  at(48.6,-147.5,43,()=>{m.mat('concrete','#8f8a7f');for(const u of [-1.1,0,1.1])m.box(u-.2,-.6,0,u+.2,.6,.45,'b');m.stained(.75,()=>{m.mat('panel','#747a72');m.box(-1.4,-.7,.45,1.4,.7,1.75,'')
   m.fine(()=>{m.mat('iron','#6a5b48');for(const s of [-1,1]){for(const u of [-1.38,-.47,.47,1.38])m.box(u-.025,s<0?-.75:.70,.46,u+.025,s<0?-.70:.75,1.74,'tb');m.box(-1.4,s<0?-.74:.70,1.08,1.4,s<0?-.70:.74,1.12,'b');m.mat('panel','#7f857c');for(const u of [-.93,0,.93])for(const z of [.52,1.18])m.box(u-.30,s<0?-.725:.70,z+.05,u+.30,s<0?-.70:.725,z+.46,'b');m.mat('iron','#6a5b48')}})},.25);m.mat('iron','#5b5348');m.box(-1.45,-.75,1.75,1.45,.75,1.79,'');m.box(.7,-.3,1.79,1.25,.3,1.84,'b');m.mat('paint','#d9d5c8');m.box(-.93-.2,-.735,1.36,-.93+.2,-.727,1.50,'b')
   m.mat('iron','#4c5450');m.tube([[1.5,0,1.4],[1.72,0,1.4],[1.72,0,.7],[1.72,0,.1]],.035,6)})
  for(const [x,y] of [[60,-139.6],[92,-131.6],[128,-131.4],[164,-133],[33,-166],[27,-190]])at(x,y,x*3,()=>{m.mat('iron','#5c645f');m.box(-.03,-.03,0,.03,.03,.95,'b');m.box(-.02,-.16,.86,.02,0,.90,'');m.mat('rubber','#2f6a48');for(const r of [.22,.27])m.tube(Array.from({length:10},(_,i)=>[r*cos(i*.628),.09+r*.1,.5+r*sin(i*.628)]),.018,5,true)})
  m.frame(...SPRINKLER,level(...SPRINKLER),150,()=>{m.mat('iron','#59625c');for(const a of [90,210,330])m.tube([[.34*cos(a*PI/180),.34*sin(a*PI/180),0],[0,0,.56]],.012,4);m.cylinder(0,0,.40,.66,.028,.028,6);m.mat('gold','#8d7a44');m.tube([[-.05,0,.62],[.06,0,.68],[.24,0,.84]],.020,6);m.mat('rubber','#2f6a48');m.tube([[0,0,.42],[-.2,.05,.06],[-.7,.3,.03],[-1.6,.2,.03],[-2.8,.9,.03]],.022,5)})
  m.mat('timber','#6f5b41');for(const [x,y,d] of [[72,-136,16],[84,-134,8],[104,-133,2],[118,-133,0],[140,-134.4,-4],[176,-136.5,-6],[40,-154,52],[31,-172,68]])at(x,y,d,()=>{m.mat('concrete','#a39d90');for(const u of [-.75,.6])m.box(u,-.2,0,u+.14,.24,.42,'b');m.mat('timber','#6f5b41');m.fine(()=>{for(const v of [-.2,-.05,.1])m.box(-.95,v,.42,.95,v+.12,.465,'')})})
  at(55.5,-146,30,()=>{m.mat('iron','#7a5236');m.frame(0,0,.38,0,()=>m.one(()=>{for(let i=0;i<14;i++){const a=i/14*2*PI,e=(i+1)/14*2*PI,p=(g,z)=>[.38*cos(g),z,.38*sin(g)];m.face([p(a,-.6),p(e,-.6),p(e,.6),p(a,.6)].reverse());m.face([[0,-.6,0],p(a,-.6),p(e,-.6)]);m.face([[0,.6,0],p(e,.6),p(a,.6)])}}));m.mat('iron','#39382f');m.tube([[0,-.68,.38],[1.5,-.3,.95],[1.5,.3,.95],[0,.68,.38]],.025,5)})
  // clipped bushes along the fence, as in the photograph
  C.sheets.line.forEach((q,i,A)=>{const e=A[(i+1)%A.length],L=hypot(e[0]-q[0],e[1]-q[1])||1;if(q[1]>-205&&q[0]<168&&(i%9)<7)plant('topiary',q[0]-(e[1]-q[1])/L*1.15,q[1]+(e[0]-q[0])/L*1.15,FLOOR,{v:1,s:1.0+.25*fbm1(i*1.7),from:3.33,to:4.13})})}
 for(const w of [-1.3,WIDE+1.5]){const q=loops.now.at(0,w);m.frame(q[0],q[1],level(q[0],q[1]),q[2]*180/PI,()=>{m.mat('paint',WHITE);m.cylinder(0,0,0,5.8,.09,.07,10);for(const a of [90,-90])m.frame(0,0,0,a,()=>m.sign(C.art.post,-.6,5.3,1.2,1.2,{y:-.05}));m.box(-.55,-.03,5.35,.55,.03,6.45,'')})}
 C.kits.push({b:C.raise(m,{probe:false}),set:p=>span(p,[SEVENTIES,SEVENTIES+.03])*(1-span(p,[4.13,4.17])),lift:1})
 // Works of 1994-95: excavators and heaps on the track, a tower crane at the stands
 const w=new Kit({name:'rebuilding works',seed:18,detail:C.detail,style:'pop'})
 for(const [s,o1] of [[60,8],[150,21],[330,12],[1240,10],[1330,22]]){const q=loops.now.at(s,o1);w.frame(q[0],q[1],level(q[0],q[1]),q[2]*57.3+s,()=>digger(w))}
 for(let i=0;i<26;i++){const q=loops.now.at(R()*loops.now.L,4+R()*22),r=1.6+R()*2.6;w.mat('ground','#7d6648');w.lathe([[r,0],[r*.72,r*.3],[r*.3,r*.56],[0,r*.62]],q[0],q[1],level(q[0],q[1])-.1,9)}
 w.frame(300,-72,FLOOR,0,()=>{w.mat('iron','#c08a2c');mastOf(w,46);w.frame(0,0,46,24,()=>{w.box(-1,-1,0,1,1,2,'');for(const z of [2,3.4])w.box(-14,-.08,z,46,.08,z+.14,'');for(let i=0;i<30;i++)w.box(-14+i*2,-.05,2.1,-13.9+i*2,.05,3.4,'tb');w.mat('concrete','#8d887d');w.box(-14,-.8,.6,-10,.8,2,'');w.mat('iron','#2c2d2c');w.box(33.95,-.04,-26,34.05,.04,2,'tb')})})
 C.kits.push({b:C.raise(w,{probe:false}),set:p=>span(p,[4.14,4.17])*(1-span(p,[4.37,4.4])),lift:.6})
 // Tractor with a roller on the sand track, as in the photograph of 1958
 const t=new Kit({name:'tractor',seed:19,detail:C.detail,style:'show'}),q=[39.6,-119.4];t.frame(q[0],q[1],level(q[0],q[1]),180,()=>{const wheel=(x,y,r,b)=>t.frame(x,y,r,0,()=>{const n=14;t.mat('rubber','#23211e');t.one(()=>{for(let i=0;i<n;i++){const a=i/n*2*PI,e=(i+1)/n*2*PI,p=(g,z,h)=>[r*h*cos(g),z,r*h*sin(g)];t.face([p(a,-b,1),p(e,-b,1),p(e,b,1),p(a,b,1)].reverse());t.face([p(e,-b,1),p(a,-b,1),p(a,-b,.4),p(e,-b,.4)].reverse());t.face([p(a,b,1),p(e,b,1),p(e,b,.4),p(a,b,.4)].reverse())}});t.mat('paint','#8c3a2b');t.box(-r*.42,-b*.6,-r*.42,r*.42,b*.6,r*.42,'')})
  wheel(-.9,-.75,.68,.16);wheel(-.9,.75,.68,.16);wheel(1.1,-.6,.42,.1);wheel(1.1,.6,.42,.1);t.mat('paint','#7d3427');t.box(-.1,-.32,.7,1.5,.32,1.3,'');t.box(-1.3,-.4,.8,-.3,.4,1.05,'');t.mat('iron','#2a2a28');t.cylinder(.9,.2,1.3,1.95,.035,.035,6);t.box(-1,-.22,1.3,-.95,.22,1.7,'');t.box(-3.2,-.05,.5,-1.2,.05,.58,'');t.mat('steel','#6a665e');t.frame(-3.6,0,.55,0,()=>t.one(()=>{for(let i=0;i<18;i++){const a=i/18*2*PI,e=(i+1)/18*2*PI,p=(g,z)=>[.55*cos(g),z,.55*sin(g)];t.face([p(a,-1.1),p(e,-1.1),p(e,1.1),p(a,1.1)].reverse());t.face([[0,-1.1,0],p(a,-1.1),p(e,-1.1)]);t.face([[0,1.1,0],p(e,1.1),p(a,1.1)])}}))})
 C.kits.push({b:C.raise(t,{probe:false}),on:p=>p>2.98&&p<3.1})
}
function digger(k){k.mat('rubber','#26241f');for(const y of [-1.15,.65])k.box(-1.8,y,0,1.8,y+.5,.8,'');k.mat('paint','#b98a2a');k.box(-1.9,-1.2,.95,1.3,1.2,2,'');k.box(.1,-1.1,2,1.3,-.1,3,'');k.tube([[1,.3,1.9],[3.4,.3,4.4],[5.6,.3,2.6]],.2,6);k.tube([[5.6,.3,2.6],[5.1,.3,.7]],.15,6);k.mat('iron','#4a4640');k.box(4.6,-.2,.1,5.6,.8,.8,'')}
function mastOf(k,h){for(const [x,y] of [[-.9,-.9],[.82,-.9],[.82,.82],[-.9,.82]])k.box(x,y,0,x+.08,y+.08,h,'tb');for(let z=0;z<h-2;z+=2.3)for(let a=0;a<4;a++)k.frame(0,0,z,a*90,()=>k.one(()=>k.face([[-.86,-.88,0],[-.76,-.88,0],[.86,-.88,2.3],[.76,-.88,2.3]])))}

// ---- planting and people
function life(C){
 const {plant,person,level,loops,city}=C,R=rng(77),trees=city.trees,free=(x,y,d)=>{for(let i=0;i<trees.length;i+=3)if(hypot(trees[i]-x,trees[i+1]-y)<d)return false;return true},put=(kind,x,y,o={})=>plant(kind,x,y,level(x,y)-.06,o)
 // Mapped trees farther than the vegetation part's own circle round the hospital
 for(let i=0;i<trees.length;i+=3){const x=trees[i],y=trees[i+1],h=trees[i+2];if(hypot(x-20,y-10)<285||y>-66+0||x<-60||x>640||y<-470)continue;put(h>11?'banyan':R()<.25?'acacia':'tree',x,y,{s:min(1.4,h/10.5),from:-9,to:99})}
 // Screen of trees round the outside of the course
 along(EASTSIDE,7.4,(x,y)=>{const a=x+R.range(-1,1)+1.6,b=y+R.range(-1,1)+2.4;if(free(a,b,5))put(R.pick(['tree','tree','acacia','banyan','palm']),a,b,{s:R.range(.62,1),from:R()<.5?-9:2.4,to:99})},4)
 along([[455,-472],[471.8,-442.2],[614.8,-319.6],[632,-284]],8,(x,y)=>{const a=x-4+R.range(-1,1),b=y+3;if(free(a,b,5))put(R.pick(['tree','acacia','tree','banyan']),a,b,{s:R.range(.6,.95),from:3.3,to:99})},3)
 // Today: shrubs and young trees between the wall and the service road, the garden's own planting
 along(HOME,6.5,(x,y,g)=>{const a=(g+90)*PI/180,u=x+2*cos(a),v=y+2*sin(a);put('shrub',u,v,{s:R.range(.7,1.1),from:4.42,to:99});if(R()<.5&&free(u,v,5)&&x>60)put(R.pick(['tree','bauhinia','palm']),u+2,v-.4,{s:R.range(.45,.7),from:4.42,to:99})},3)
 const a=spreadLine(GARDENSIDE.slice(1),40),b=spreadLine(ROADSIDE,40);for(let i=1;i<39;i++){const q=lerp2(a[i],b[i],.12),r=lerp2(a[i],b[i],.9);if(i%2)put(i%4===1?'hedge':'flowerbed',q[0],q[1],{s:i%4===1?1:1.1,rot:-70,from:4.42,to:99});if(i%5===2&&free(r[0],r[1],6))put(R.pick(['banyan','tree','palm']),r[0],r[1],{s:R.range(.5,.8),from:i%2?2.5:4.42,to:99})}
 for(const [x,y,r] of BEDS)if(r>1){for(let i=0;i<5;i++){const t=i*1.257+x,q=r*.62;put('shrub',x+q*cos(t),y+q*sin(t),{s:R.range(.5,.9),from:4.42,to:99})}if(free(x,y,5))put(R.pick(['tree','palm','bauhinia','acacia']),x,y,{s:R.range(.5,.8),from:4.42,to:99})}
 // Old clump on the infield that shows in every picture between 1947 and the fifties
 for(const [x,y,s] of [[108,-284,.9],[116,-279,.75],[124,-288,.95],[131,-282,.7],[112,-291,.7]])put('tree',x,y-(x-108)*.1+8,{s,from:-9,to:2.95})
 // Potted plants in front of the stands
 for(let i=0;i<14;i++){const q=sub(FRONT,12+i*24,12.4+i*24)[0];plant('potted',q[0],q[1]-6.2,level(q[0],q[1]-6.2),{s:1.1,from:4.42,to:99})}
 // People: grooms and ground staff at work, players, walkers. The crowd on the stands is drawn by the stands themselves.
 const some=(list,kind,from,to)=>{for(const [x,y,f] of list)person(kind,x,y,level(x,y)+.01,{face:f??R()*360,from,to})}
 some([[-31.4,-148.4,40],[-30.8,-144,250],[-41.5,-146,120],[-43,-143,300],[30.7,-84,180],[54,-88,20]],'worker1950',2.98,3.1);some([[60,-122],[64,-119],[150,-113],[42,-131]],'coolie',-9,1.3);some([[70,-104],[71.4,-105]],'worker1930',1.4,2.9)
 for(const [x,y,n] of [[113,-161,12],[92,-230,14],[184,-259,12],[231,-285,10],[283,-310,12],[420,-276,12]])for(let i=0;i<n;i++)person(R.pick(['worker2000','visitor2000','visitor2000']),x+R.range(-24,24),y+R.range(-18,18),FLOOR+.055,{face:R()*360,from:4.45,to:99})
 const jog=pairs(city.course.other.find(o=>/jogging/.test(o.name)).pts);jog.forEach((p,i)=>{if(i%5===0)person('visitor2000',p[0]+.6,p[1],FLOOR+.055,{face:R()*360,from:4.45,to:99})})
 for(let i=0;i<30;i++){const s=8+R()*300,q=sub(FRONT,s,s+.4)[0];person('visitor2000',q[0],q[1]-7-R()*5,level(q[0],q[1]-8)+.01,{face:R()*360,from:4.45,to:99});if(i<16)person(i%3?'visitor1920':'coolie',q[0],q[1]-3-R()*3,level(q[0],q[1]-4)+.01,{face:R()*360,from:-9,to:1.3})}
}
// ---- horses and riders. Legs are tubes round chains of joints that the vertex shader folds; tables hold one stride of a gallop
// in eight steps, starting where the hoof meets the ground (degrees; forward and folded are positive).
const GAIT={fore:[30,-8,-40,-44,-20,12,38,44],knee:[0,0,8,54,90,78,32,5],fetlock:[-8,-35,-5,38,34,18,6,0],hip:[40,2,-32,-40,-14,22,48,52],stifle:[8,14,4,30,58,62,40,14],hock:[12,26,4,40,78,80,46,14]}
const FORE=[.47,.32,.22],HIND=[.36,.44,.36,.2],FALL=[0,.15,.38,.53],STRIDE=6.8 // hind left, hind right, fore left, fore right
const cyc=(a,f)=>{const x=(f-floor(f))*8,k=floor(x),t=x-k,p=a[(k+7)&7],q=a[k&7],r=a[(k+1)&7],s=a[(k+2)&7];return q+.5*t*(r-p+t*(2*p-5*q+4*r-s+t*(3*(q-r)+s-p)))}
function hoofDepth(i,f){ // how far the hoof hangs below the ground line when the body stands at rest height
 const D=PI/180,q=f-FALL[i];if(i<2){const a=cyc(GAIT.hip,q)*.62+14,b=a-34-cyc(GAIT.stifle,q),h=cyc(GAIT.hock,q),c=b+26+h,d=c+18-h*.5;return 1.22-HIND[0]*cos(a*D)-HIND[1]*cos(b*D)-HIND[2]*cos(c*D)-HIND[3]*cos(d*D)}
 const a=cyc(GAIT.fore,q),b=a-cyc(GAIT.knee,q),c=b-cyc(GAIT.fetlock,q);return 1.02-FORE[0]*cos(a*D)-FORE[1]*cos(b*D)-FORE[2]*cos(c*D)
}
// Body height through the stride: whichever hoof is lowest stands on the ground, smoothed, with a little flight after the fore legs
function bobTable(){let b=Array.from({length:16},(_,k)=>-min(...[0,1,2,3].map(i=>hoofDepth(i,k/16))));for(let n=0;n<3;n++)b=b.map((v,k)=>(b[(k+15)&15]+2*v+b[(k+1)&15])/4);return b}
const HORSE_V=COURSE+`
in vec4 aBone;in vec3 aCoat,aSilk,aTrim,aBy;in vec2 aGait; // part, colour, place along the leg or stiffness, open sky (2-3: hair by its freedom, 4-5: cloth) | place in the stride, number
uniform float uBob[16];flat out vec3 vCoat,vSilk,vTrim;flat out float vNo;flat out int vSlot;out vec4 vPart;out vec3 vRest;
float cyc(float a[8],float f){float x=fract(f)*8.,i=floor(x),t=x-i;int k=int(i);float p=a[(k+7)&7],q=a[k&7],r=a[(k+1)&7],s=a[(k+2)&7];return q+.5*t*(r-p+t*(2.*p-5.*q+4.*r-s+t*(3.*(q-r)+s-p)));}
${Object.entries(GAIT).map(([k,v])=>`const float ${k.toUpperCase()}[8]=float[8](${v.map(x=>x.toFixed(1)).join(',')});`).join('\n')}
vec2 dirOf(float a){return vec2(sin(a),-cos(a));}
void displace(inout vec3 p,inout vec3 n){
 float f=aGait.x,x=fract(f)*16.;int k=int(x);float bob=mix(uBob[k&15],uBob[(k+1)&15],fract(x))-.02,pitch=.075*sin(6.2832*(f-.20));int part=int(aBone.x+.5);const float D=.0174533;vRest=p;
 if(part>2&&part<7){
  int i=part-3;bool hind=i<2;float q=f-(i==0?${FALL[0].toFixed(2)}:i==1?${FALL[1].toFixed(2)}:i==2?${FALL[2].toFixed(2)}:${FALL[3].toFixed(2)});float A[4],L[4];vec2 j;
  if(hind){float h=cyc(HOCK,q);A[0]=cyc(HIP,q)*.62+14.;A[1]=A[0]-34.-cyc(STIFLE,q);A[2]=A[1]+26.+h;A[3]=A[2]+18.-h*.5;L=float[4](${HIND.map(v=>v.toFixed(2)).join(',')});j=vec2(-.62+.05*sin(A[0]*D),1.22);}
  else{A[0]=cyc(FORE,q);A[1]=A[0]-cyc(KNEE,q);A[2]=A[1]-cyc(FETLOCK,q);A[3]=A[2];L=float[4](${FORE.map(v=>v.toFixed(2)).join(',')},0.);j=vec2(.52+.13*sin(A[0]*D),1.02);}
  float m=hind?4.:3.,t=min(aBone.z,m-.0001);int g=max(0,int(floor(t)));float r=t-float(g);for(int e=0;e<g;e++)j+=dirOf(A[e]*D)*L[e];
  float a=r<0.?A[0]*mix(1.,.3,smoothstep(0.,-.35,r)):A[g];if(r>.7&&float(g)<m-1.)a+=(A[g+1]-A[g])*.5*smoothstep(.7,1.,r);if(r<.3&&g>0)a+=(A[g-1]-A[g])*.5*smoothstep(.3,0.,r);
  vec2 c=j+dirOf((r<0.?A[0]*.3:A[g])*D)*L[g]*r;a*=D;vec2 u=vec2(cos(a),sin(a)),w=dirOf(a);vec3 o=vec3(c.x+u.x*p.x,c.y+u.y*p.x,p.z),N=vec3(u.x*n.x+w.x*n.y,u.y*n.x+w.y*n.y,n.z);p=o;n=N;
  // The top of a leg moves with the body
  float s=sin(pitch),z=cos(pitch);vec2 b=vec2(p.x*z-(p.y-1.2)*s,p.x*s+(p.y-1.2)*z+1.2);p.xy=mix(b,p.xy,smoothstep(.0,1.4,aBone.z));
 }else if(part==8){
  // Clods fly from the hind hooves: thrown up and back, overtaken by the field, gone where they fall
  float e=aBone.z,g=fract(f+e*.37),t=g*.62,go=fract(sin((floor(f+e*.37)+e*7.)*12.9898+aGait.y*78.233)*43758.5453),v=2.4+2.2*go;
  vec3 o=vec3(-.95-t*(9.5+4.*go),.06+v*t-4.9*t*t,(e-.5)*.5+(go-.5)*2.*t);float w=t*(14.+9.*go),s=sin(w),c=cos(w);p.xy=mat2(c,s,-s,c)*p.xy;p*=step(.0,o.y)*(.6+1.1*go);n=vec3(0.,1.,0.);
  p+=o;vPart=vec4(aBone.y,0.,aBone.x,1.);vSlot=int(aBone.y+.5);vCoat=aCoat;vSilk=aSilk;vTrim=aTrim;vNo=aGait.y;return;
 }else{
  float free=aBone.w>1.5?aBone.w-(aBone.w>3.5?4.:2.):0.,beat=6.2832*f;
  if(part==1){if(free>0.){p.x-=free*free*.02;p.y+=free*free*(.028*sin(beat-p.x*9.)+.012*sin(uTime*31.+p.x*23.));p.z+=free*.018*sin(uTime*23.+p.x*17.+aGait.y);}float a=(.10*sin(6.2832*(f-.06))-.05)*aBone.z,s=sin(a),c=cos(a);vec2 o=p.xy-vec2(.68,1.42);p.xy=vec2(o.x*c-o.y*s,o.x*s+o.y*c)+vec2(.68,1.42);n.xy=vec2(n.x*c-n.y*s,n.x*s+n.y*c);}
  if(part==2){float w=aBone.z*aBone.z;p.y+=.13*w*sin(6.2832*(f-.35)-aBone.z*2.);p.z+=.10*w*sin(6.2832*f*.5+aGait.y)+free*w*.03*sin(uTime*19.+p.x*11.+p.y*31.);}
  if(part==0&&free>0.){float w=free*sin(uTime*37.+p.x*21.+aGait.y*2.);p.z+=sign(p.z)*.012*max(w,-.3*free);}
  if(part==9){ // reins: one end goes with the hands, the other with the head
   float a=(.10*sin(6.2832*(f-.06))-.05),s=sin(a),c=cos(a);vec2 o=p.xy-vec2(.68,1.42),b=vec2(o.x*c-o.y*s,o.x*s+o.y*c)+vec2(.68,1.42),h=p.xy+vec2(.045*sin(6.2832*(f+.1)),-bob*.55-.02);
   s=sin(pitch);c=cos(pitch);b=vec2(b.x*c-(b.y-1.2)*s,b.x*s+(b.y-1.2)*c+1.2);s=sin(pitch*.4);c=cos(pitch*.4);h=vec2(h.x*c-(h.y-1.2)*s,h.x*s+(h.y-1.2)*c+1.2);
   p.xy=mix(h,b,aBone.z);p.y+=bob+.010*sin(beat*2.+p.x*5.)*sin(3.1416*aBone.z);vPart=vec4(aBone.y,aBone.z,aBone.x,1.);vSlot=int(aBone.y+.5);vCoat=aCoat;vSilk=aSilk;vTrim=aTrim;vNo=aGait.y;return;}
  if(part==7){p.y-=bob*.55+.02;p.x+=.045*sin(6.2832*(f+.1))*aBone.z;if(free>0.)p+=n*free*(.009*sin(uTime*41.+p.x*34.+p.z*27.+aGait.y)+.005*sin(uTime*67.-p.x*71.));}
  float s=sin(pitch)*(part==7?.4:1.),c=cos(pitch);p.xy=vec2(p.x*c-(p.y-1.2)*s,p.x*s+(p.y-1.2)*c+1.2);n.xy=vec2(n.x*c-n.y*s,n.x*s+n.y*c);
 }
 p.y+=bob;vPart=vec4(aBone.y,aBone.z,aBone.x,aBone.w);vSlot=int(aBone.y+.5);vCoat=aCoat;vSilk=aSilk;vTrim=aTrim;vNo=aGait.y;
}`
// Slots of colour: 0 coat, 1 hair, 2 silks, 3 cap, 4 white cloth, 5 leather, 6 skin, 7 saddle cloth, 8 hoof, 9 steel, 10 goggles, 11 eye, 12 sleeves, 13 turf
const HORSE_F=FLOOD+`
flat in vec3 vCoat,vSilk,vTrim;flat in float vNo;flat in int vSlot;in vec4 vPart;in vec3 vRest;uniform sampler2D tNo;
// A soft furrow from a to b that runs out at both ends
float cut(vec2 p,vec2 a,vec2 b,float w){vec2 q=p-a,d=b-a;float t=sat(dot(q,d)/dot(d,d));return exp(-sq(length(q-d*t)/w))*(.15+.85*sin(3.1416*t));}
// What moves under the skin, seen from the side in metres: x forwards, y up. Shoulder and its blade, ribs, flank, thigh, neck, jaw and the veins.
float sinews(vec2 p){
 vec2 e=p+.05*vec2(vnoise(p*4.)-.5,vnoise(p*4.+7.)-.5);
 float h=-.012*cut(e,vec2(.19,1.52),vec2(.30,1.02),.040)-.007*cut(e,vec2(.42,1.58),vec2(.63,1.20),.036)-.008*cut(e,vec2(.16,1.10),vec2(.52,1.04),.034)-.004*cut(e,vec2(.33,1.42),vec2(.28,1.14),.022);
 h+=-.011*cut(e,vec2(.66,1.22),vec2(1.27,1.62),.036)-.006*cut(e,vec2(.52,1.56),vec2(1.16,1.75),.034)-.004*cut(e,vec2(.70,1.42),vec2(1.18,1.69),.024);
 h+=-.012*cut(e,vec2(-.90,1.52),vec2(-.80,.98),.030)-.008*cut(e,vec2(-.72,1.56),vec2(-.62,1.08),.034)-.007*cut(e,vec2(-.40,1.06),vec2(-.52,1.36),.036)-.005*cut(e,vec2(-.50,1.52),vec2(.14,1.50),.030);
 h+=.0026*sin((e.x+.30*(e.y-1.2))*62.)*smoothstep(-.42,-.28,e.x)*(1.-smoothstep(-.04,.12,e.x))*smoothstep(1.04,1.16,e.y)*(1.-smoothstep(1.28,1.44,e.y));
 h+=.0024*cut(e,vec2(.10,1.06),vec2(-.34,1.11),.008)+.004*cut(p,vec2(1.505,1.69),vec2(1.65,1.565),.010)-.006*cut(p,vec2(1.40,1.60),vec2(1.53,1.575),.016)-.004*cut(p,vec2(1.38,1.76),vec2(1.40,1.62),.016);
 // veins branch over shoulder and face
 vec2 q=vec2(dot(p,vec2(.80,.60)),dot(p,vec2(-.60,.80)))*vec2(5.5,13.)+1.1*vec2(vnoise(p*7.),vnoise(p*7.+9.));return h+.0011*(1.-smoothstep(.0,.07,abs(vnoise(q)-.5)))*smoothstep(.18,.40,p.x)*smoothstep(.35,.6,vnoise(p*3.1+4.));
}
void surface(inout Surf s){
 int k=vSlot,no=int(vNo+.5);float px=max(pxOf(vRest.x),pxOf(vRest.y)),px2=length(fwidth(vP))*exp2(uBias),id=hash11(vNo*3.7),up=vP.y-(${FLOOR.toFixed(1)}),relief=0.,amount=1.;vec3 c=vCoat;s.rough=.58;s.f0=.036;s.ao=1.;float gl=1.;
 // bays have black points, chestnuts manes of their own colour, greys are dappled
 int kind=vCoat.r<vCoat.b*1.25?2:id>.62?1:0;bool limb=vPart.z>2.5&&vPart.z<6.5;float t=vPart.y,hindleg=step(vPart.z,4.5);
 if(k==0){
  gl=.72;vec2 p=vRest.xy;float join=0.,around=1.;
  if(limb){
   // its top sinks into the trunk and takes the light of the skin around it
   float round0=clamp((up-(hindleg>.5?1.33:1.32))/(hindleg>.5?.285:.33),-.92,.25),melt=mix(1.,hindleg>.5?smoothstep(1.40,1.13,up):smoothstep(1.50,1.18,up),smoothstep(.30,.66,abs(sin(vUv.x*6.2832))));if(melt<fract(ign(gl_FragCoord.xy)+uScene.w*.61803399)*.98+.01)discard;
   {vec2 e=normalize(s.n.xz+1e-5)*sqrt(1.-round0*round0);join=1.-(hindleg>.5?smoothstep(.10,.90,t):smoothstep(-.35,.50,t));s.n=normalize(mix(s.n,vec3(e.x,round0,e.y),join*.92));around=mix(.42,1.,1.-.62*smoothstep(.15,.95,-round0))*mix(.75,1.,smoothstep(1.0,1.25,up));}
   c*=mix(.95,1.,smoothstep(.2,.9,t));
   float low=smoothstep(hindleg>.5?1.55:.75,hindleg>.5?2.1:1.15,t),sock=step(.55,hash11(vNo*7.1+vPart.z*3.3))*(1.-smoothstep(.0,.05,(hindleg>.5?2.75:1.75)+.25*id-t+.05*sin(vUv.x*25.)));
   c=mix(c,kind==0?vec3(.017,.013,.011):c*.72,low*(kind==2?.5:.92));c=mix(c,vec3(.56,.53,.48),1.-sock>.5?0.:1.);
   // tendons behind the cannon bone, muscles of forearm and gaskin
   float g=(vUv.x-.5)*6.2832,cannon=hindleg>.5?smoothstep(2.05,2.2,t)*(1.-smoothstep(2.8,2.95,t)):smoothstep(1.1,1.25,t)*(1.-smoothstep(1.8,1.95,t)),fore=1.-smoothstep(hindleg>.5?1.5:.7,hindleg>.5?1.9:1.,t);
   relief=-.0045*exp(-sq((abs(g)-.95)/.24))*cannon-.0055*fore*(exp(-sq((abs(g)-1.25+.35*t)/.16))+.7*exp(-sq((abs(g)-2.1)/.18)));relief+=.0010*(vnoise(vec2(vUv.x*22.,t*9.))-.5);
  }else{
   float deep=sinews(p);relief=1.35*deep+.0011*(vnoise(p*vec2(15.,34.)+3.*vnoise(p*5.))-.5);amount=smoothstep(.02,.10,abs(vRest.z)); // nothing of this shows on back and belly
   vec2 h=vec2(dot(p-vec2(1.373,1.815),vec2(.776,-.631)),dot(p-vec2(1.373,1.815),vec2(.631,.776)));float side=abs(vRest.z);
   if(p.x>1.25){ // head: blaze or star, dark muzzle, nostril, lips
    float blaze=id<.35?(1.-smoothstep(.012,.022,side+.008*sin(h.x*40.)))*smoothstep(.10,.13,h.x)*(1.-smoothstep(.50,.56,h.x))*step(.0,h.y):id<.6?1.-smoothstep(.020,.030,length(vec2(h.x-.15,side))):0.;c=mix(c,vec3(.58,.55,.50),blaze*step(.03,h.y));
    c=mix(c,c*vec3(.30,.27,.27)+.010,smoothstep(.44,.60,h.x)*.85);float nose=length((h-vec2(.585,.018))/vec2(.021,.013));c=mix(c,vec3(.010,.007,.006),(1.-smoothstep(.75,1.1,nose))*step(.02,side));relief+=.004*exp(-sq((nose-1.35)/.3));
    relief-=.004*exp(-sq((h.y+.026)/.004))*smoothstep(.52,.57,h.x);c*=1.-.5*exp(-sq((h.y+.026)/.004))*smoothstep(.52,.57,h.x);}
   c=mix(c,vec3(.016,.012,.011),.85*smoothstep(.034,.008,side)*smoothstep(-.86,-.93,p.x)*smoothstep(1.50,1.45,p.y));
   if(kind==2){float a=vnoise(p*vec2(15.,17.)+2.*vnoise(p*7.)),d=smoothstep(.38,.72,a);c*=mix(.62,1.22,d*smoothstep(1.75,1.2,p.x));}
   else c*=mix(1.,kind==0?.46:.72,smoothstep(1.36,1.66,p.y))*(.86+.26*fbm2(p*5.+vNo));c*=1.+clamp(deep*30.,-.38,.10)*smoothstep(.04,.12,side)*(1.-smoothstep(.008,.024,px2)); // darker along the back
   // sweat darkens neck, shoulder and flank and dries white at the edge of the cloth
   float wet=smoothstep(.45,.75,fbm2(p*3.+vNo*1.7))*max(smoothstep(.55,.85,p.x)*(1.-smoothstep(1.2,1.4,p.x)),1.-smoothstep(.05,.3,abs(p.x+.42)));c*=1.-.35*wet;s.rough=mix(s.rough,.42,wet);
   s.ao=mix(.42,1.,sat(vPart.w))*mix(.75,1.,smoothstep(1.0,1.25,p.y));
  }
  // short hair lies along the body and catches the light in streaks
  {vec2 h=limb?vec2(vUv.y*9.,vUv.x*46.):vec2(dot(vRest.xy,vec2(.97,-.24)),dot(vRest.xy,vec2(.24,.97)))*vec2(11.,150.);h.x+=2.*vnoise(vRest.xy*6.);float a=vnoise(h),b=vnoise(h*vec2(2.7,2.9)),f=1.-smoothstep(.0020,.0060,px),g=1.-smoothstep(.0008,.0022,px);
  relief+=.00040*(a-.5)*f+.00020*(b-.5)*g;c*=1.+.11*(a-.5)*f+.13*(b-.5)*g;s.rough*=mix(1.,.86+.30*a,f);}
  if(limb)s.ao=mix(mix(.55,1.,smoothstep(.1,.7,up))*mix(.72,1.,smoothstep(.0,.13,abs(vRest.z)-.06)),around,join);
 }else if(k==1){
  // Hair in strands: some end early, none has a hard edge; the light runs along them
  float n=vPart.z>1.5?26.:9.,u=vUv.x*n+.35*sin(vUv.y*7.+vNo),q=vUv.y,edge=vnoise(vec2(u*3.,vNo*3.1+floor(vPart.z)))*.65+vnoise(vec2(u*9.,5.))*.35,ends=vPart.w>1.5?step(q,.50+.56*edge)*step(.10+.35*q*q,vnoise(vec2(u*5.,q*1.5+vNo))+.14):1.;if(ends<.5)discard;
  c=kind==1?vCoat*vec3(1.15,1.05,.9):kind==2?vec3(.16,.155,.15):vec3(.020,.016,.014);c*=.62+.8*vnoise(vec2(u*7.,q*2.));s.rough=.40;s.f0=.05;s.trans=.12;s.ao=mix(.6,1.,q);
 }else if(k==2||k==12){
  // Racing colours: hoops, sash, halves, spots, chevrons, diamonds; sleeves plain or ringed
  vec2 q=vUv;int st=no%6;float a=abs(q.x-.5)*2.,f=max(pxOf(q.y),1e-4),fx=pxOf(q.x*.9),e=0.;c=vSilk; // a: 1 along the spine, 0 under the chest
  if(k==12){c=st==1||st==4?vTrim:vSilk;if(st==0||st==3)e=sat((abs(fract(q.y*5.5)-.5)-.25)/(f*5.5)+.5);c=mix(c,st==1||st==4?vSilk:vTrim,e);}
  else if(st==0)e=sat((abs(fract(q.y*5.5)-.5)-.25)/(f*5.5)+.5);
  else if(st==1)e=sat((.10-abs(abs(q.x-.0-step(.5,q.x))*.9-(q.y-.30)*.8))/fx+.5);
  else if(st==2)e=step(.0,sin(q.x*6.2832));
  else if(st==3){vec2 g=vec2(q.x*7.,q.y*7.2);g.x+=.5*floor(mod(g.y,2.));e=sat((.30-length(fract(g)-.5))/(f*7.2)+.5);}
  else if(st==4)e=sat((.055-abs(q.y-.16-.35*(1.-a)))/f+.5);
  else{vec2 g=abs(fract(vec2(q.x*5.,q.y*4.5))-.5);e=sat((.36-g.x-g.y)/(f*4.5)+.5);}
  if(k==2)c=mix(c,vTrim,e);
  // thin cloth full of wind: long folds run back from the shoulders, creases gather where an arm bends, and the light follows the waves that shake back and sleeves
  vec2 w=vec2(q.x*(k==12?.36:1.02),q.y);float fr=max(0.,vPart.w-4.),g0=vnoise(vec2(w.x*(k==12?17.:12.)+1.8*vnoise(w*vec2(6.,9.)+vNo),w.y*4.-uTime*1.3+vNo)),g1=vnoise(vec2(w.x*21.+w.y*9.+2.*g0,w.y*(k==12?31.:15.)+uTime*2.6)),l0=1.-abs(2.*g0-1.),l1=1.-abs(2.*g1-1.);
  relief=(k==12?.0105:.0150)*l0*l0+(k==12?.0060:.0065)*l1*l1+fr*(.009*sin(uTime*41.+vRest.x*34.+vRest.z*27.+vNo)+.005*sin(uTime*67.-vRest.x*71.));
  c*=(.72+.33*l0)*(.86+.17*l1);s.rough=.74;s.f0=.030;gl=.55;s.trans=.14;s.ao=mix(.55,1.,smoothstep(.0,.35,a))*mix(.72,1.,smoothstep(.05,.55,l0));
 }else if(k==3){c=no%3==1?mix(vTrim,vSilk,step(.5,fract(atan(vRest.z,vRest.x-.465)*.955+.25))):no%3==2?vSilk:vTrim;relief=.0010*(vnoise(vRest.xz*70.)-.5);s.rough=.55;s.f0=.04;gl=.7;float seam=exp(-sq(vRest.z/.0022));c*=1.-.35*seam;}
 else if(k==4){
  c=vec3(.50,.49,.455);s.rough=.70;s.trans=.05;
  if(vPart.z>6.5){float y=vUv.y,q=vUv.x*6.2832,z=vnoise(vec2(vUv.x*5.,y*13.)),k0=exp(-sq((y-.05)/.10))+1.1*exp(-sq((y-.53)/.085)),w=sin(y*118.+2.4*cos(q+.6)+5.*z);
   relief=.0050*k0*w*smoothstep(.25,.6,vnoise(vec2(vUv.x*4.+3.,y*21.)))+.0040*(vnoise(vec2(vUv.x*7.,y*8.)+vNo)-.5)+.0012*(vnoise(vec2(vUv.x*26.,y*60.))-.5);s.ao=1.-.30*k0*sat(-w)-.18*smoothstep(.5,.2,z);
   c=mix(c,vec3(.27,.215,.14),.45*smoothstep(.42,.80,fbm2(vRest.xy*8.+vNo))*smoothstep(2.0,1.66,vRest.y));
   vec2 m=(vRest.xy+.02*vec2(vnoise(vRest.xy*31.),vnoise(vRest.xy*31.+7.)))*26.+vNo*7.,i=floor(m);float r=hash12(i);r*=r;float d=length((fract(m)-.5-(hash22(i+3.)-.5)*.7)*vec2(1.,.6+.8*r));c=mix(c,vec3(.15,.115,.070),(1.-smoothstep(.03+.16*r,.07+.20*r,d))*step(.90,hash12(i+9.))*smoothstep(1.95,1.72,vRest.y)*.6);}
  else{relief=.0006*sin(vUv.x*60.);c*=.80+.25*vnoise(vRest.xy*30.);}
 }
 else if(k==5){c=id>.5?vec3(.030,.018,.012):vec3(.016,.014,.013);s.rough=vPart.z>6.5&&vPart.z<7.5?.24:.38;s.f0=.05;float st=vPart.z>6.5&&vPart.z<7.5?0.:exp(-sq((abs(vUv.x-.5)-.40)/.035))*step(.45,fract(vUv.y*130.))*(1.-smoothstep(.001,.004,px));c=mix(c,vec3(.30,.26,.20),st*.6);relief=.0008*(vnoise(vRest.xy*140.)-.5)+(vPart.z>6.5&&vPart.z<7.5?.0035*sin(vUv.y*95.+3.*vnoise(vRest.xy*17.))*exp(-sq((vRest.y-1.36)/.035)):0.);}
 else if(k==6){c=vec3(.40,.255,.18)*(.9+.2*vnoise(vRest.xy*60.));c=mix(c,vec3(.30,.13,.10),exp(-dot((vRest.xy-vec2(.585,2.098))/vec2(.012,.006),(vRest.xy-vec2(.585,2.098))/vec2(.012,.006)))*.7);s.rough=.5;s.f0=.035;s.trans=.1;}
 else if(k==7){
  vec2 q=vUv;c=vec3(.72,.71,.67);vec2 d=vec2(mod(vNo-1.,4.),floor((vNo-1.)*.25));vec2 e=vec2(q.x+sign(vRest.z)*.265,1.-q.y);if(e.x>.02&&e.x<.98&&q.y>.02&&q.y<.98){float m=texture(tNo,(d+e)*vec2(.25,1./3.),uBias).r;c=mix(c,vec3(.018,.018,.022),m);}
  float rim=min(min(q.x,1.-q.x)*.60,q.y*.46);c=mix(c,vSilk*.9,sat((.010-abs(rim-.018))/max(px,.0015)+.5)*.9);relief=.0040*sin(vRest.x*31.+vRest.y*17.+3.*vnoise(vRest.xy*13.))+.0009*(vnoise(vRest.xy*vec2(240.,240.))-.5);s.rough=.78;s.ao=.95;c*=1.-.25*smoothstep(.5,.75,fbm2(vRest.xy*7.+vNo*2.))*(1.-q.y);
 }else if(k==8){c=mix(vec3(.055,.045,.038),vec3(.22,.18,.13),step(.55,hash11(vNo*7.1+vPart.z*3.3))*.8)*(.8+.4*vnoise(vec2(vUv.x*3.,t*60.)));c=mix(c,vec3(.10,.085,.045),.5*smoothstep(.12,.0,up));s.rough=.5;relief=.001*sin(t*190.);}
 else if(k==9){c=vec3(.55,.56,.57);s.metal=1.;s.rough=.28;}
 else if(k==10){c=mix(vec3(.012),vec3(.05,.025,.01),.5);s.rough=.07;s.f0=.06;gl=1.6;}
 else if(k==11){c=vec3(.012,.007,.004);s.rough=.06;s.f0=.05;gl=1.8;}
 else {vec3 q=normalize(cross(dFdx(vP),dFdy(vP)));s.n=q*sign(dot(q,cameraPosition-vP));c=mix(vec3(.075,.054,.030),vec3(.050,.082,.024),step(.42,fract(vPart.y*7.3)))*(.6+.8*vnoise(vP.xy*90.+vP.z*70.));s.rough=.95;s.f0=.02;gl=0.;}
 if(relief!=0.){
  // the slope of that relief from its change on the screen, let go where one pixel covers a fold
  vec3 dx=dFdx(vP),dy=dFdy(vP),r1=cross(dy,s.ng),r2=cross(s.ng,dx);float det=dot(dx,r1),hx=dFdx(relief),hy=dFdy(relief);vec3 g=(hx*r1+hy*r2)*sign(det)/max(abs(det),1e-9);g*=min(1.,.9/max(length(g),1e-4));s.n=normalize(s.n-g*amount*(1.-smoothstep(.006,.020,px2))*smoothstep(.10,.38,abs(dot(s.ng,normalize(cameraPosition-vP)))));
 }
 s.alb=c;s.emit+=s.alb/PI*flood(vP,s.n,.18)*mix(.45,1.,s.ao)*1.05*(1.-s.metal)+gloss(vP,s.n,s.rough,mix(vec3(s.f0),c,s.metal))*gl*s.ao;
}`
// ---- the shape of a horse. The trunk is a row of rings along a line in the plane of the horse, with cubic curves through the measured ones:
// x, up, reach upwards and downwards, half the width, how much narrower the top is, how far it goes along with the neck.
const TRUNK=[[-.992,1.400,.003,.003,.003,0,0],[-.972,1.400,.085,.092,.092,0,0],[-.90,1.372,.185,.192,.172,.12,0],[-.79,1.335,.265,.256,.226,.19,0],[-.63,1.325,.312,.292,.252,.19,0],[-.46,1.335,.300,.255,.250,.16,0],[-.28,1.32,.272,.278,.260,.08,0],[-.08,1.29,.268,.300,.268,.06,0],[.12,1.275,.290,.322,.266,.08,0],[.29,1.285,.335,.335,.248,.16,0],[.43,1.31,.335,.325,.230,.22,0],[.56,1.345,.300,.290,.212,.22,0],[.70,1.405,.255,.262,.180,.20,.2],[.84,1.48,.205,.230,.140,.16,.5],[.98,1.565,.168,.195,.110,.12,.85],[1.12,1.65,.138,.165,.092,.10,1],[1.25,1.725,.112,.138,.080,.06,1],[1.355,1.775,.095,.120,.077,.02,1],[1.445,1.785,.088,.128,.088,-.05,1],[1.53,1.735,.080,.140,.095,-.10,1],[1.615,1.665,.070,.120,.080,-.10,1],[1.70,1.595,.063,.086,.061,-.08,1],[1.785,1.525,.058,.070,.052,-.05,1],[1.862,1.461,.059,.066,.058,-.02,1],[1.915,1.417,.050,.054,.052,0,1],[1.940,1.396,.004,.005,.005,0,1]].map(([x,...r])=>[x>.7?.7+(x-.7)*.935:x,...r])
const HILLS=[[.30,1.17,.15,.15,.024],[.50,1.20,.09,.12,.015],[.41,1.46,.06,.10,.009],[-.66,1.45,.20,.13,.022],[-.84,1.30,.10,.15,.018],[-.47,1.53,.055,.055,.024],[-.36,1.43,.10,.11,-.020],[-.40,1.25,.09,.11,-.026],[-.70,1.47,.13,.07,-.012],[-.90,1.47,.05,.06,-.010],[.13,1.26,.045,.22,-.012],[-.10,1.21,.20,.13,.010],[.934,1.61,.16,.06,.009],[1.453,1.672,.066,.062,.013],[1.497,1.750,.032,.026,.009],[1.635,1.60,.065,.030,-.005]]
const curve=(K,s)=>{const i=max(0,min(K.length-2,floor(s))),t=s-i,a=K[max(0,i-1)],b=K[i],c=K[i+1],d=K[min(K.length-1,i+2)];return b.map((v,k)=>v+.5*t*(c[k]-a[k]+t*(2*a[k]-5*v+4*c[k]-d[k]+t*(3*(v-c[k])+d[k]-a[k]))))}
// A point on the trunk: s = place in the row, a = angle from the spine round the left side, off = metres above the skin
const ROWS=new Map(),ringAt=s=>{let o=ROWS.get(s);if(!o){const p=curve(TRUNK,max(0,s-.08)),q=curve(TRUNK,min(TRUNK.length-1,s+.08)),x=q[0]-p[0],z=q[1]-p[1];ROWS.set(s,o=[curve(TRUNK,s),x,z,hypot(x,z)||1])}return o}
function flank(s,a,off=0){
 const [r,x,z,l]=ringAt(s),c=cos(a),d=sin(a),u=c*(c>0?r[2]:r[3])+off*c,X=r[0]-z/l*u,Z=r[1]+x/l*u
 let w=max(.001,r[4])*Math.sign(d)*abs(d)**.88*(1-r[5]*c);for(const [hx,hz,rx,rz,h] of HILLS)w+=h*d*Math.exp(-(((X-hx)/rx)**2)-((Z-hz)/rz)**2);return [X,Z,w+off*d]
}
const along0=x=>{let a=0,b=11;for(let i=0;i<24;i++){const m=(a+b)/2;curve(TRUNK,m)[0]<x?a=m:b=m}return (a+b)/2}
function horseGeometry(){
 const pos=[],nor=[],uv=[],bone=[],ix=[];let n=0
 // A net of points, rows by columns, shaded smoothly from its own shape. tag gives part, colour, place and freedom of each; a leg is
 // shaped as if it hung straight down (Q) and folded later.
 const net=(P,tag,{ring=false,Q=P,tex,out=0,lean}={})=>{
  const R=P.length,C=P[0].length,g=(i,j)=>Q[max(0,min(R-1,i))][ring?(j+C-1)%(C-1):max(0,min(C-1,j))],d=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],x=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],N=[],base=n;let sum=0
  for(let i=0;i<R;i++){const m=[0,1,2].map(k=>Q[i].reduce((t,p)=>t+p[k],0)/C);for(let j=0;j<C;j++){let v=x(d(g(i+1,j),g(i-1,j)),d(g(i,j+1),g(i,j-1)));const l=hypot(...v)||1;v=v.map(e=>e/l);N.push(v);sum+=out?v[2]*out:dot(v,d(Q[i][j],m))}}
  const f=sum<0?-1:1;for(let i=0;i<R;i++)for(let j=0;j<C;j++){let v=N[i*C+j];const p=P[i][j],leg=Q!==P;if(lean){const k=lean(i),w=k*smooth(-.1,.7,v[2]*f*Math.sign(k));v=[v[0]*(1-abs(w)),v[1]*(1-abs(w)),v[2]*(1-abs(w))+w*f];const l=hypot(...v);v=v.map(e=>e/l)}pos.push(...p);nor.push(v[0]*f,v[1]*f*(leg?-1:1),v[2]*f);uv.push(...(tex?tex(i,j):[j/(C-1),i/(R-1)]));bone.push(...tag(i,j));n++}
  for(let i=0;i<R-1;i++)for(let j=0;j<C-1;j++){const a=base+i*C+j,b=a+C;f>0?ix.push(a,b,b+1,a,b+1,a+1):ix.push(a,b+1,b,a,a+1,b+1)}
 }
 const turn=(m,fn)=>Array.from({length:m+1},(_,j)=>fn(j===m?0:j/m*2*PI)),steps=(a,b,k)=>Array.from({length:k+1},(_,i)=>a+(b-a)*i/k)
 // ---- trunk, neck and head
 const last=TRUNK.length-1,row=[0,.25,.5,.75,1,1.25,1.5,...steps(2,17,30).filter(s=>s!==2),17.5,18,18.5,19,19.5,20,20.5,21,21.6,22.2,22.8,23.4,24,24.6,last],stiff=s=>max(0,min(1,curve(TRUNK,s)[6]))
 net(row.map(s=>turn(20,a=>flank(s,a))),(i,j)=>{const w=stiff(row[i]),c=cos(j/20*2*PI);return [w>.001?1:0,0,w,1-.62*smooth(-.15,-.95,c)]},{ring:true})
 const skull=(s,a,off)=>{const p=flank(s,a,off);return p}
 for(const y of [-1,1]){
  // ears: a leaf rolled into a cone, open to the front
  const e=[1.359,1.862,.045*y],E=[[0,.022],[.045,.027],[.09,.018],[.128,.003]];net(E.map(([h,r])=>turn(6,a=>[e[0]-h*.30+r*.55*cos(a),e[1]+h*.93,e[2]+y*h*.22+r*sin(a)])),()=>[1,0,1,.9],{ring:true})
  net(E.slice(0,3).map(([h,r])=>[-1,0,1].map(q=>[e[0]-h*.30+r*(.60-.28*abs(q)),e[1]+h*.93+.004,e[2]+y*h*.22+r*.55*q])),()=>[1,5,1,.4])
  // eyes: small glossy domes under the brow
  const c=flank(18.95,1.02*y,.001);net([[.0,.0065],[.6,.0045],[1,0]].map(([r,h])=>turn(7,a=>[c[0]+.019*r*cos(a)*.86+.011*r*sin(a),c[1]-.019*r*cos(a)*.5+.013*r*sin(a),c[2]+y*(h-.001)])),()=>[1,11,1,1],{ring:true,out:y})
 }
 // Straps lie on the skin along a row of places; both sides at once
 const strap=(L,w,off,slot,both=true)=>{for(const y of both?[-1,1]:[1]){const p=L.map(([s,a])=>flank(s,a*y,off)),o=L.map(([s,a])=>flank(s,a*y,off+.02).map((v,i)=>v-p[L.findIndex(q=>q[0]===s&&q[1]===a)][i]))
  net(p.map((c,i)=>{const a=p[max(0,i-1)],b=p[min(p.length-1,i+1)],t=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],m=o[i],x=[t[1]*m[2]-t[2]*m[1],t[2]*m[0]-t[0]*m[2],t[0]*m[1]-t[1]*m[0]],l=hypot(...x)||1;return [-1,1].map(e=>c.map((v,k)=>v+x[k]/l*w*e))}),i=>{const w0=stiff(L[i][0]);return [w0>.001?1:0,slot,w0,.9]},{out:y,tex:(i,j)=>[j,i*.04]})}}
 const arc=(s,a,b,k)=>steps(a,b,k).map(t=>[s,t])
 strap(arc(21.05,0,PI,6),.011,.004,5);strap(arc(18.55,0,1.45,4),.009,.004,5);strap([[17.75,0],[17.75,.7],[18.2,1.3],[19.2,1.75],[20.4,1.95],[21.6,2.05],[22.35,2.1]],.007,.005,5);strap(arc(17.7,.2,PI,6),.006,.004,5)
 // Mane: short, along the crest, blown back; forelock between the ears
 const crest=steps(12.1,17.6,13);for(const y of [-1,1]){const R0=crest.map(s=>flank(s,.10*y));net([0,.5,1].map(h=>R0.map((p,i)=>{const L=.115+.02*sin(i*2.3+y);return [p[0]-h*L*.72,p[1]+h*L*(.62-.55*h)-.006,p[2]+y*(.010+h*.045+.012*sin(i*1.7)*h)]})),(i,j)=>[1,1,stiff(crest[j]),2+i/2],{tex:(i,j)=>[j*.42+(y>0?3.3:0),i/2]})}
 net([[1.378,1.873],[1.411,1.862],[1.448,1.825]].map(([x,z],i)=>[-1,0,1].map(e=>[x+.012,z+.008,e*(.020+.008*i)])),i=>[1,1,1,2+i*.25],{tex:(i,j)=>[j*.35,i/2]})
 // Tail: the dock, then hair that streams behind in sheets which cross each other
 const T0=[[-.95,1.475,.020],[-1.06,1.488,.030],[-1.16,1.468,.026],[-1.26,1.425,.010]];net(T0.map(([x,z,r],i)=>turn(6,a=>[x-r*.25*cos(a),z+r*cos(a),r*sin(a)])),i=>[2,1,i*.10,.9],{ring:true})
 const stream=[[-.955,1.486,.036],[-1.04,1.492,.052],[-1.18,1.462,.070],[-1.36,1.385,.086],[-1.56,1.275,.092],[-1.76,1.155,.082],[-1.94,1.045,.060],[-2.08,.965,.030]];for(let q=0;q<5;q++){const f=q/5*PI,c=cos(f),d=sin(f);net(stream.map(([x,z,r],i)=>[-1,0,1].map(e=>[x-.5*r*c*e,z+r*c*e*.9+.012*sin(q*2.1+i),r*d*e*.95])),i=>[2,1,max(0,i-1)/6,2.12+i/7*.83],{tex:(i,j)=>[j/2+q*.37,i/7*.96]})}
 // ---- saddle, cloth and girth
 const X0=along0(-.44),X1=along0(.15);for(const y of [-1,1]){
  net(steps(0,1,8).map(f=>steps(.05,1.46,5).map(a=>{const p=flank(mix(X0,X1,f),(a+.05*sin(f*7)*a)*y,.014+.004*sin(f*13+a*4));return p})),(i,j)=>[0,7,0,j>2?4+.33*(j-2)*(1-i/12):.95],{out:y,tex:(i,j)=>[y>0?i/8:1-i/8,1-j/5]})
  net(steps(0,1,8).map(f=>[.014,.001].map(o=>flank(mix(X0,X1,f),(1.46+.05*sin(f*7)*1.46)*y,o))),()=>[0,4,0,.5],{out:y});for(const f of [0,1])net(steps(.05,1.46,5).map(a=>[.014,.001].map(o=>flank(mix(X0,X1,f),(a+.05*sin(f*7)*a)*y,o))),()=>[0,4,0,.6],{out:y})
  net(steps(-.19,.10,3).map(x=>steps(.34,1.02,3).map(a=>flank(along0(x+(a-.6)*.10),a*y,.026))),()=>[0,5,0,.9],{out:y,tex:(i,j)=>[i/3,j*.1]})
  net(steps(1.0,PI,7).map(a=>[-.035,.035].map(e=>flank(along0(.055+e),a*y,.012+.014*smooth(1.6,1.0,a)))),(i)=>[0,4,0,1-.5*smooth(2,7,i)],{out:y})}
 const loft=(S,m,part,slot,{y=0,tip=1,wave=0,free=0,fine=0}={})=>{ // rings of x, up, half height, half width, side
  if(fine){const K=S.map(s=>[s[0],s[1],s[2],s[3],s[4]||0,s[5]??tip,s[6]??.95]);S=steps(0,K.length-1,(K.length-1)*fine).map(s=>curve(K,min(s,K.length-1-1e-6)))}
  const L=[0];for(let i=1;i<S.length;i++)L.push(L[i-1]+hypot(S[i][0]-S[i-1][0],S[i][1]-S[i-1][1],(S[i][4]||0)-(S[i-1][4]||0)))
  net(S.map((s,i)=>{const a=S[max(0,i-1)],b=S[min(S.length-1,i+1)],x=b[0]-a[0],z=b[1]-a[1],l=hypot(x,z)||1;return turn(m,q=>{const c=cos(q),d=sin(q),r=1+wave*sin(i*2.7+3*q)*min(1,i,S.length-1-i);return [s[0]-z/l*s[2]*c*r,s[1]+x/l*s[2]*c*r,y+(s[4]||0)+s[3]*d*r]})}),(i,j)=>[part,slot,S[i][5]??tip,free?4+free*min(1,i,S.length-1-i):S[i][6]??.95],{ring:true,tex:(i,j)=>[j/m,L[i]]})
 }
 loft([[-.31,1.600,.006,.03],[-.27,1.612,.026,.105],[-.12,1.592,.024,.128],[.03,1.598,.032,.118],[.10,1.622,.042,.070],[.13,1.630,.008,.02]],8,0,5)
 // ---- legs: rings along the chain of joints: place, half depth, half width, how far forward
 const hang=(part,y,R,slot,m=10)=>net(R.map(([t,a,b,o=0])=>turn(m,g=>[o+a*cos(g),0,y+b*sin(g)])),(i)=>[part,slot,R[i][0],.9],{ring:true,lean:i=>Math.sign(y)*.85*(1-smooth(.15,.85,R[i][0])),Q:R.map(([t,a,b,o=0])=>turn(m,g=>[o+a*cos(g),-t*.37,b*sin(g)])),tex:(i,j)=>[((j/m)+.5)%1.0001,R[i][0]*.37]})
 const hind=[[-.42,.17,.055,-.02],[-.2,.236,.088,-.035],[.05,.262,.108,-.045],[.3,.256,.117,-.040],[.55,.222,.116,-.028],[.8,.174,.104,-.010],[1,.132,.089,.012],[1.2,.106,.074,.006],[1.45,.076,.058],[1.7,.054,.043,-.006],[1.88,.055,.040,-.014],[2,.060,.043,-.018],[2.14,.050,.039,-.010],[2.35,.037,.031],[2.7,.033,.028],[2.92,.040,.034],[3.1,.045,.037,-.002],[3.28,.038,.033],[3.5,.036,.033]],fore=[[-1.0,.075,.045],[-.8,.115,.086],[-.6,.142,.098],[-.4,.152,.094],[-.2,.140,.084],[0,.122,.074],[.25,.098,.071],[.5,.074,.056],[.75,.053,.043],[.92,.050,.043,.003],[1.02,.052,.046,.004],[1.14,.043,.038],[1.35,.034,.029],[1.7,.031,.027],[1.88,.038,.033],[2,.043,.036,-.003],[2.16,.037,.032],[2.42,.034,.031]]
 const foot=(part,y,t0,t1)=>{const t=f=>mix(t0,t1,f),R=[[t(0),.038,.036,.004],[t(.12),.045,.042,.006],[t(1),.064,.056,.020]];hang(part,y,R,8);const z=R[2];net([1,.72,0].map(f=>turn(10,g=>[z[3]+z[1]*f*cos(g),0,y+z[2]*f*sin(g)])),i=>[part,i?8:9,z[0]+(i?.0:.0),.5],{ring:true,Q:[1,.72,0].map((f,i)=>turn(10,g=>[z[3]+z[1]*f*cos(g),-9-i*.001,z[2]*f*sin(g)]))})}
 for(const [p,y] of [[3,.155],[4,-.155]]){hang(p,y,hind,0);foot(p,y,3.5,4)}for(const [p,y] of [[5,.14],[6,-.14]]){hang(p,y,fore,0);foot(p,y,2.42,3)}
 // ---- the rider crouches over the withers, seat clear of the saddle
 loft([[-.366,1.930,.001,.001],[-.345,1.935,.082,.110],[-.275,1.962,.118,.140],[-.19,1.985,.122,.143],[-.12,2.01,.112,.138]],14,7,4,{fine:2})
 loft([[-.165,1.985,.104,.136],[-.140,2.0,.128,.156],[-.06,2.032,.140,.166],[.03,2.06,.142,.176],[.12,2.085,.138,.184],[.195,2.103,.120,.182],[.255,2.115,.092,.150],[.30,2.123,.062,.084],[.325,2.128,.054,.060]],14,7,2,{wave:.028,free:1})
 loft([[.315,2.126,.057,.062],[.34,2.133,.055,.060],[.365,2.138,.050,.052],[.43,2.12,.044,.046]],10,7,4) // stock
 {// head: face with nose, lips and chin, goggles, skull cap with its peak and strap
  const E=(cx,cz,rx,rz,ry,a,h,k=0)=>{const c=cos(h),x=rx*c*cos(a),z=rz*sin(h);return [cx+x*cos(k)-z*sin(k),cz+x*sin(k)+z*cos(k),ry*c*sin(a)]},T1=-.10,G=(x,m,w)=>Math.exp(-(((x-m)/w)**2)),side=[-PI,-2.35,-1.65,-1.05,-.60,-.27,-.10,.10,.27,.60,1.05,1.65,2.35,PI]
  net([-1.45,-1.12,-.86,-.68,-.57,-.46,-.36,-.15,.10,.5].map(h=>side.map(a=>{const p=E(.480,2.140,.090,.105,.073,a,h);p[0]+=.027*G(a,0,.20)*(h>-.36?smooth(.14,-.36,h):1-smooth(-.36,-.48,h))+.005*G(a,0,.4)*(G(h,-.60,.05)+G(h,-.72,.05))+.014*G(a,0,.5)*G(h,-.98,.2)+.005*G(abs(a),.75,.3)*G(h,-.25,.2);p[2]*=1-.18*smooth(-.35,-1.15,h);return p})),()=>[7,6,1,.75],{ring:true})
  net(steps(-.10,1.5,5).map(h=>turn(14,a=>E(.462,2.192,.123,.113,.101,a,h,T1))),()=>[7,3,1,.95],{ring:true});net(steps(-.95,.95,6).map(a=>[E(.462,2.192,.123,.113,.101,a,-.08,T1),E(.462,2.180,.123+.050*cos(a*1.35),.113,.107,a,-.10,T1)]),()=>[7,3,1,.6])
  net(steps(-1.2,1.2,8).map(a=>[-.23,-.02,.17].map((h,i)=>E(.480,2.140,.101+(i===1?.006:0)-.006*G(a,0,.15),.110,.079,a,h))),()=>[7,10,1,.8],{tex:(i,j)=>[i/8,j/2]});net(steps(1.05,2*PI-1.05,9).map(a=>[-.02,.10].map(h=>E(.462,2.188,.126,.116,.104,a,h,T1))),()=>[7,5,1,.8])}
 for(const y of [-1,1]){
  loft([[.185,2.075,.046,.040,.150],[.215,2.045,.066,.060,.182],[.27,1.985,.066,.062,.205],[.325,1.925,.060,.057,.212],[.385,1.885,.054,.050,.180],[.46,1.848,.049,.045,.135],[.525,1.818,.041,.038,.096],[.555,1.806,.030,.028,.080]].map(s=>[...s.slice(0,4),s[4]*y]),9,7,12,{wave:.05,free:.8})
  loft([[.550,1.808,.026,.024,.082],[.585,1.797,.036,.028,.066],[.625,1.782,.034,.026,.056],[.650,1.772,.012,.012,.052]].map(s=>[...s.slice(0,4),s[4]*y]),7,7,6)
  loft([[-.27,1.935,.094,.078,.085],[-.17,1.872,.092,.077,.150],[-.03,1.792,.080,.069,.222],[.09,1.725,.066,.059,.262],[.15,1.690,.058,.055,.272],[.145,1.640,.052,.052,.276],[.120,1.605,.040,.040,.280],[.095,1.565,.030,.030,.283]].map(s=>[...s.slice(0,4),s[4]*y,.4]),12,7,4,{fine:2})
  loft([[.128,1.612,.044,.043,.279],[.134,1.622,.057,.056,.278],[.112,1.590,.0575,.0565,.281],[.110,1.587,.054,.053,.2815],[.085,1.553,.055,.054,.284],[.035,1.490,.048,.046,.288],[-.035,1.410,.038,.036,.291],[-.075,1.365,.036,.034,.293],[-.095,1.335,.034,.032,.294]].map(s=>[...s.slice(0,4),s[4]*y,.15]),8,7,5)
  loft([[-.135,1.345,.012,.016,.294],[-.120,1.342,.034,.031,.294],[-.055,1.335,.034,.032,.296],[.02,1.322,.024,.038,.299],[.075,1.315,.017,.030,.301],[.098,1.314,.005,.010,.302]].map(s=>[...s.slice(0,4),s[4]*y,0]),8,7,5)
  // stirrup iron with its leather, reins to the bit
  const I=[[-.0,1.418,0],[.0,1.385,.034],[.0,1.302,.046],[.0,1.290,0],[.0,1.302,-.046],[.0,1.385,-.034],[-.0,1.418,0]];net(I.map(([x,z,d])=>[-1,1].map(e=>[x+.010+.011*e,z,y*.299+d])),()=>[7,9,0,1],{out:y});net([[.02,1.615,.262],[.012,1.50,.290],[.006,1.42,.298]].map(([x,z,d])=>[-1,1].map(e=>[x+.009*e,z,d*y])),()=>[7,5,0,1],{out:y})
  net(steps(0,1,6).map(f=>[-1,1].map(e=>{const a=[1.764,1.432,.062*y],b=[.62,1.782,.060*y];return [mix(b[0],a[0],f),mix(b[1],a[1],f)-.045*sin(PI*f)+.0085*e,mix(b[2],a[2],f)+y*.055*sin(PI*min(1,f*1.15))]})),i=>[9,5,i/6,1],{out:y,tex:(i,j)=>[j,i*.05]})
 }
 net([0,1].map(f=>turn(4,a=>[mix(.66,.20,f)+.004*cos(a),mix(1.775,1.925,f)+.005*cos(a),mix(-.055,-.335,f)+.005*sin(a)])),()=>[7,5,1,1],{ring:true}) // whip
 for(let i=0;i<9;i++){const r=.007+.012*((i*.618)%1)**2,e=(i+.5)/9,h=q=>.65+.7*((i*3.7+q*2.31)%1),v=[[1,0,0],[0,0,1],[-1,0,0],[0,0,-1],[0,.8,0],[0,-.7,0]].map((p,q)=>p.map(c=>c*r*h(q)))
  for(const f of [[4,1,0],[4,2,1],[4,3,2],[4,0,3],[5,0,1],[5,1,2],[5,2,3],[5,3,0]])for(const k of f){pos.push(...v[k]);nor.push(0,1,0);uv.push(0,0);bone.push(8,13,e,1);ix.push(n++)}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(pos),3));g.setAttribute('normal',new T.BufferAttribute(new Float32Array(nor),3));g.setAttribute('uv',new T.BufferAttribute(new Float32Array(uv),2));g.setAttribute('aBone',new T.BufferAttribute(new Float32Array(bone),4));g.setIndex(ix);return g
}
// The numbers on the saddle cloths, four to a row
function numbers(){
 const c=document.createElement('canvas'),w=256,h=192;c.width=w*4;c.height=h*3;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,c.width,c.height);g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle'
 for(let i=0;i<12;i++){const x=(i%4+.5)*w,y=(floor(i/4)+.5)*h;g.font="800 112px 'Helvetica Neue',Helvetica,Arial,sans-serif";g.save();g.translate(x,y+8);g.scale(i>8?.74:1.1,1.12);g.fillText(i+1,0,0);g.restore()}
 const t=new T.CanvasTexture(c);t.flipY=false;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=8;return t
}
const COATS=['#5a2f1a','#6b3a1f','#3a2115','#7a4a28','#2a1c16','#6e6a66','#5b3320','#472818','#80502c','#35231b','#643a22','#8a867f'],SILKS=[['#b3261e','#e6e0d2'],['#1f3f8a','#e8c43a'],['#e2ddd0','#1f6b3c'],['#e0b52c','#1c1b1a'],['#1d6b45','#e6e0d2'],['#5b2a7a','#e8c43a'],['#d9631e','#1f3f8a'],['#e3a3b4','#6b1f3a'],['#1c1b1a','#c9302a'],['#3f9ac4','#e6e0d2'],['#8a1f2f','#d9c06a'],['#6fae3d','#1f3f8a']]
function field(C){
 const g=horseGeometry(),n=12,at=(k,s,f)=>{const a=new T.InstancedBufferAttribute(new Float32Array(n*s),s);for(let i=0;i<n;i++)a.array.set(f(i),i*s);g.setAttribute(k,a);return a},linear=c=>tone(c).map(v=>(v/255)**2)
 at('aCoat',3,i=>linear(COATS[i]));at('aSilk',3,i=>linear(SILKS[i][0]));at('aTrim',3,i=>linear(SILKS[i][1]));const gait=at('aGait',2,i=>[i*.37,i+1]),by=at('aBy',3,()=>[0,0,0]),mover=C.engine.mover();gait.setUsage(T.DynamicDrawUsage);by.setUsage(T.DynamicDrawUsage)
 const m=new T.InstancedMesh(g,undefined,n);m.name='race';m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.visible=false
 C.engine.add(m,C.engine.material({name:'horses',mover,vmain:'\n#ifdef MOVES\nmovedBy=aBy;\n#endif\n',tinted:false,side:T.DoubleSide,uniforms:{...C.U,uBob:U(new Float32Array(bobTable())),tNo:U(numbers())},attributes:HORSE_V.slice(0,HORSE_V.indexOf('float cyc(')),vertex:HORSE_V.slice(HORSE_V.indexOf('float cyc(')),varyings:'',surface:HORSE_F}),{cast:true})
 // Each horse keeps its own lane and drifts through the field; the bunch is some thirty metres long
 const R=rng(12),form=Array.from({length:n},(_,i)=>({gap:i*2.35+R()*1.2,lane:1.5+[0,2.1,.4,3.5,1.2,2.8,4.6,.2,1.9,3.3,.8,5.4][i]*1.05,a:R()*6.28,b:R()*6.28})),q=[0,0,0]
 return {mesh:m,tris:g.index.count/3*n,
  // k = share of one circuit from the winning post round to it again, clockwise
  place(k,era){
   if(k===null||k===undefined){m.visible=false;return}m.visible=true;const l=era===2?C.loops.now:C.loops.old,w0=era===2?0:SAND,M=m.instanceMatrix.array,D=k*l.L
   for(let i=0;i<n;i++){const f=form[i],gap=f.gap*(.7+.5*sin(k*5+1))+2.2*sin(k*9+f.a),lane=w0+max(1.3,f.lane+.7*sin(k*7+f.b)),d=D-gap;l.at(-d,lane,q);const a=q[2],c=cos(a),s=sin(a),e=C.field.level(q[0],q[1])??FLOOR,j=i*16,x=q[0]-M[j+12],y=e-M[j+13],z=-q[1]-M[j+14],ok=mover.fresh(mover.at)&&x*x+y*y+z*z<9;if(mover.at!==C.engine.post.frame)by.array.set(ok?[x,y,z]:[0,0,0],i*3)
    M[j]=c;M[j+1]=0;M[j+2]=-s;M[j+3]=0;M[j+4]=0;M[j+5]=1;M[j+6]=0;M[j+7]=0;M[j+8]=s;M[j+9]=0;M[j+10]=c;M[j+11]=0;M[j+12]=q[0];M[j+13]=e;M[j+14]=-q[1];M[j+15]=1;gait.array[i*2]=d/STRIDE+i*.37}
   m.instanceMatrix.needsUpdate=true;gait.needsUpdate=by.needsUpdate=true;mover.now()
  },
  leader(k,era,o){const l=era===2?C.loops.now:C.loops.old;l.at(-k*l.L,(era===2?0:SAND)+3.5,q);o[0]=q[0];o[1]=q[1];o[2]=C.field.level(q[0],q[1])??FLOOR;o[3]=q[2]*180/PI;return o}}
}
// ---- the crowd: one strip per row of seats
// When people sit in which stand; the numbers are the two older eras and today's stands
const FULL={0:[-99,1.29],long:[1.395,3.026],bay:[1.395,3.118],middle:[1.395,2.75],north:[1.395,3.112],last:[1.395,3.162],block0:[2.876,4.17],block1:[3.074,4.17],block2:[3.152,4.17],block3:[3.177,4.17],block4:[3.177,4.17],block5:[3.212,4.17],3:[4.4,99]}
function crowd(C){
 const by=new Map();for(const r of C.rowList){if(!by.has(r[0]))by.set(r[0],[]);by.get(r[0]).push(r)}const m=C.engine.material({name:'crowd',uniforms:C.U,attributes:'',surface:CROWD}),out=[]
 by.forEach((list,e)=>{const p=[],n=[],uv=[],t=[],ix=[];let c=0;list.forEach(([,a,b],i)=>{const L=hypot(b[0]-a[0],b[1]-a[1]),x=(b[1]-a[1])/L,y=-(b[0]-a[0])/L,u=(i*17.3)%50;p.push(a[0],a[2],-a[1],b[0],b[2],-b[1],b[0],b[2]+1.36,-b[1],a[0],a[2]+1.36,-a[1]);uv.push(u,0,u+L,0,u+L,1.36,u,1.36);for(let k=0;k<4;k++){n.push(x,0,-y);t.push(i%251,0,0,0)}ix.push(c,c+1,c+2,c,c+2,c+3);c+=4})
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(p),3));g.setAttribute('normal',new T.BufferAttribute(new Float32Array(n),3));g.setAttribute('uv',new T.BufferAttribute(new Float32Array(uv),2));g.setAttribute('aTint',new T.BufferAttribute(new Uint8Array(t),4,true));g.setIndex(ix);const q=new T.Mesh(g,undefined);q.name='crowd '+e;C.engine.add(q,m,{cast:false});const w=FULL[e]||[4.4,99];out.push({q,from:w[0],to:w[1]})})
 return out
}
// ---- blades round the camera
function blades(C,tex){
 const cells=[],R=rng(5),D=C.detail,add=(st,reach)=>{const n=Math.ceil(reach/st);for(let j=-n;j<=n;j++)for(let i=-n;i<=n;i++)if(hypot(i,j)*st<reach+st)cells.push([i,j,st,reach])};add(D>.7?.21:.27,7);add(D>.7?.46:.62,D>.7?15:12)
 for(let i=cells.length-1;i>0;i--){const j=floor(R()*(i+1));[cells[i],cells[j]]=[cells[j],cells[i]]}
 const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0]),3));g.setAttribute('normal',new T.BufferAttribute(new Float32Array([0,1,0,0,1,0,0,1,0,0,1,0]),3));g.setAttribute('uv',new T.BufferAttribute(new Float32Array([0,.985,.8,.985,.8,.02,0,.02]),2));g.setIndex([0,1,2,0,2,3])
 g.setAttribute('aCell',new T.InstancedBufferAttribute(new Float32Array(cells.flat()),4));g.instanceCount=cells.length
 const m=new T.Mesh(g,undefined);m.name='turf blades';m.frustumCulled=false;const cut=BLADE_V.indexOf('vec2 h2(');C.engine.add(m,C.engine.material({name:'turf blades',tinted:false,side:T.DoubleSide,uniforms:{...C.U,tField:U(C.field.tex),uFieldA:U(C.field.at),tBlade:U(tex),uWind:C.engine.shared.uWind},attributes:BLADE_V.slice(0,cut),vertex:BLADE_V.slice(cut),varyings:'in vec4 vG;',surface:BLADE_F.replace('in vec4 vG;','')}),{cast:false});return {mesh:m,tris:cells.length*2}
}
// How much of the floodlight is on. Races are run on Wednesday nights; the film can set s.race itself.
const isLit=(p,s)=>p>=LIT?(s.night||0)*(s.race??1):0

// A race every two and a half minutes on a race night: the field comes into sight on the far side, rounds the bend in front of the
// hospital, passes the post after a minute and eases off until it is out of sight again. Returns the share of a circuit, or null.
const PACE=16.6,EVENING=150,CUE=962 // the clock of the world when the race night of the film begins
function evening(time,L){
 const t=((time-CUE+37.6)%EVENING+EVENING)%EVENING,a=.73*L/PACE;if(t<a)return .27+t*PACE/L;const b=t-a,ease=min(b,16);const d=PACE*ease-.24*ease*ease+max(0,b-16)*(PACE-7.7);return d<.27*L?1+d/L:null
}

export async function build(ctx){
 const {engine,city,height,detail=1,plant,person}=ctx,loops={old:new Loop(OLD,14),sand58:new Loop(SAND58),now:new Loop(pairs(city.course.track[1]))}
 const UN={uCo:U(new T.Vector4(0,0,8,.1)),uCo2:U(new T.Vector4(0,.5,1,2)),uEye:U(new T.Vector3())}
 const sheets=groundSheets(ctx,loops),pitches=pitchesToday(city.course),rings=pitches.map(p=>rect(p.at)),paths=pathTexture(city,loops,rings)
 const C={engine,city,height,detail,plant,person,loops,U:UN,level:sheets.level,
  // the footway beside a wall: walls and fences stand as high as they look from the street
  walk:(x,y)=>{let z=-99;for(const [a,b] of [[0,0],[.5,.5],[-.5,.5],[.5,-.5],[-.5,-.5]])z=max(z,ctx.level?.(x+a,y+b,8)??-99);return z>-50?z:height(x,y)},sheets,pitches,kits:[],stamps:[],lights:[],rowList:[],extra:0,art:artwork(ctx.signs),field:bladeField(sheets.sheets,paths),
  row(era,a,b){C.rowList.push([era,a(),b()])}}
 // Tall nets behind the goals nearest to the track and the club's pitches
 C.nets=pitches.filter(p=>p.kind===1||p.kind===2).flatMap(p=>{const [x,y,a,b,deg]=p.at,c=cos(deg*PI/180),s=sin(deg*PI/180),at=(u,v)=>[x+u*c-v*s,y+u*s+v*c];return p.i===8||p.i===9||p.i===14?[-1,1].map(e=>[at(e*(a+.7),-b),at(e*(a+.7),b)]):[]})
 const gear=o=>engine.material({name:'course gear',uniforms:UN,surface:GEAR,...o});C.gear={stamp:gear(STAMP),aside:gear({...STAMP,defines:{STEP_ASIDE:NEARPOST.toFixed(1)}})}
 C.raise=(k,o)=>{const b=k.build(engine,o),m=gear({assembled:o.assembled!==false,uniforms:{...UN,...b.uniforms}});for(const q of b.group.children)if(q.material.name==='solid')q.material=m.main;return b}
 const tuft=new T.Texture(await bitmap(engine.base+'textures/grassblades.webp'));tuft.flipY=false;tuft.colorSpace=T.SRGBColorSpace;tuft.generateMipmaps=true;tuft.minFilter=T.LinearMipmapLinearFilter;tuft.wrapS=T.RepeatWrapping;tuft.anisotropy=4;tuft.needsUpdate=true
 // Ground: slightly nearer to the eye than the terrain below it, so the two never fight at a distance
 // Where the pavement keeps a step away from the wall along the road for a few metres, the wall goes on at the height it has on both sides
 {const foot=C.walk;C.walk=(x,y)=>{const z=foot(x,y);return x<95||x>182||y<-75||y>-70?z:max(z,min(max(foot(x-5,y),foot(x-9,y)),max(foot(x+5,y),foot(x+9,y))))}}
 const under=engine.material({name:'course ground',uniforms:{...UN,tPath:U(paths.tex),tBlade:U(tuft),uPathA:U(new T.Vector4(FIELD.x0,FIELD.y0,1/(FIELD.w*FIELD.s),1/(FIELD.h*FIELD.s)))},surface:GROUND.replace('flat in vec4 vQ;in vec4 vR;',''),varyings:'flat in vec4 vQ;in vec4 vR;',defines:{FINS:detail>.7?6:4},extra:{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-6},...GROUND_IN})
 const floor3=sheets.sheets.map((s,i)=>{const m=new T.Mesh(s.geometry(),undefined);m.name='course ground '+i;engine.add(m,under,{cast:false,probe:true});return m})
 rails(C);masts(C);matsheds(C);stand19(C);stands31(C);stands57(C);stands95(C);boundary(C);furniture(C);life(C)
 const people=crowd(C),race=field(C);let turf=null
 turf=blades(C,tuft)
 // The sprinkler of the photograph of 1993: a jet from a stand on the turf that breaks into drops, thins out and drifts away
 const spray=new Puffs(engine,{name:'sprinkler',count:1400,from:[SPRINKLER[0]-.04,SPRINKLER[1]-.04,C.level(...SPRINKLER)+.80],to:[SPRINKLER[0]+.04,SPRINKLER[1]+.04,C.level(...SPRINKLER)+.86],velocity:[-9,5.2,8],spread:2.3,gravity:9.8,life:1.7,size:[.009,.0135],colour:'#f6f9fb',alpha:.17,stretch:.030,soft:.3,swirl:0,seed:21});spray.strength=0
 // ---- light for the street map: wide, cool, moderate, because the course surfaces add their own share
 const L=C.lights;{const l=loops.now,n=26;for(let i=0;i<n;i++){const q=l.at(i*l.L/n,WIDE/2);L.push({at:[q[0],q[1],C.level(q[0],q[1])+17],colour:[.94,1,1.04],power:.034,radius:46,from:LIT,to:99,race:true})}for(const [x,y] of [[120,-170],[200,-200],[90,-230],[190,-255],[270,-200],[260,-290]])L.push({at:[x,y,FLOOR+17],colour:[.94,1,1.04],power:.014,radius:44,from:REBUILT,to:99,race:true})}
 // The glare that reaches the hospital, the houses and the trees round the course
 const glare=[[36,-216,62,430,1000],[170,-190,62,430,760],[24,-126,34,175,400]].map(([x,y,z,radius,k])=>({k,at:{x,y:z,z:-y},radius,color:[0,0,0],haze:0}))
 let forced=ctx.opts?.race??null,crowdTo=ctx.opts?.crowd??null,era=2
 const part={name:'racecourse',tris:0,lights:L,
  anchors:{winningPost:[...loops.now.off(0,-1.3),FLOOR],railAtHospital:[60,-109.6,FLOOR+1.6],homeStraight:[250,-104,FLOOR],finish:[360,-112,FLOOR],bend:[4,-180,FLOOR],stands:[330,-60,20],screen:[256,-134,3],infield:[250,-230,FLOOR],mast:[10.7,-85.8,36],crescentGarden:[-34,-160,C.level(-34,-160)],clockTower:[360.8,-38.7,31]},
  // On race nights the field runs by the clock of the world. The film can place it itself with race(k): 0-1 is one circuit from the
  // winning post, false hides it, null gives it back to the clock. crowd(d) fills the stands.
  race(k){forced=k;if(k!==null)race.place(k===false?null:k,era)},crowd(d){crowdTo=d},
  // Where the leaders are: [x,y,z,heading in degrees]
  leader(k,p=8,out=[0,0,0,0]){return race.leader(k,p<FIFTIES?0:p<SEVENTIES?1:2,out)},
  circuit:{old:loops.old.L,now:loops.now.L},pitches:pitches.map(p=>p.at),
  // The course lies a little above the terrain; the same level for people, cars and trees that stand on it
  level(x,y){const e=C.field.level(x,y);return e!==null&&within(LIMIT_NEW,x,y)?e:null},
  update(s){
   const p=s.p,cam=s.camera||engine.camera,e=UN.uEye.value.setFromMatrixPosition(cam.matrixWorld),lit=isLit(p,s),k=forced===null?(lit>.25?evening(s.film==='race night'&&s.cue>=0?CUE+s.cue:s.time||0,loops.now.L):null):forced===false?null:forced
   era=p<FIFTIES?0:p<SEVENTIES?1:2
   const dug=max(smooth(2.925,2.955,p)*(1-smooth(2.968,3.004,p)),smooth(SEVENTIES-.08,SEVENTIES-.006,p)*(1-smooth(SEVENTIES+.006,LIT+min(.062,abs(s.pace||0)*.0125),p))*.8,smooth(DIG[0],DIG[1],p)*(1-smooth(TURF[0],TURF[1],p)))
   const running=k!==null&&k!==undefined
   UN.uCo.value.set(lit,dug,p,crowdTo??(running?.86:.05+.81*smooth(0,.3,lit)));UN.uCo2.value.set(p>=LIT?s.night||0:0,era===0?.75:era===1?.6:p<REBUILT?.6:.42,p>=REBUILT-.03?1:0,era)
   floor3.forEach((m,i)=>{m.visible=i===era})
   const lamps=(s.state||engine.state).points;for(const q of glare){const i=lamps.indexOf(q),v=q.k*lit;q.color[0]=v*.94;q.color[1]=v;q.color[2]=v*1.05;if(lit>.004){if(i<0&&lamps.length<3)lamps.push(q)}else if(i>=0)lamps.splice(i,1)}
   let tris=floor3[era].geometry.index.count/3+C.extra
   for(const c of C.kits){const v=c.on?(c.on(p)?1:0):c.set(p);c.b.set(v,{spread:.14,lift:c.lift||1});if(v>0)tris+=c.b.tris}
   for(const q of C.stamps){q.m.visible=p>=q.lo-.002&&p<=q.hi+.012;if(q.m.visible)tris+=q.tris}
   for(const w of people)w.q.visible=p>=w.from&&p<w.to
   // Detailed posts beside the camera
   for(const w of C.near){let n=0;const M=w.m,O=w.mesh.instanceMatrix.array,cap=O.length/16;if(p>=w.from&&p<w.to&&e.y<26)for(let i=0,j=0;j<M.length&&n<cap;i++,j+=16){const dx=M[j+12]-e.x,dy=M[j+13]-e.y,dz=M[j+14]-e.z;if(dx*dx+dy*dy+dz*dz<NEARPOST*NEARPOST){for(let q=0;q<16;q++)O[n*16+q]=M[j+q];n++}}
    w.mesh.count=n;w.mesh.visible=n>0;if(n){w.mesh.instanceMatrix.needsUpdate=true;tris+=n*w.tris}}
   turf.mesh.visible=e.y<7.5&&e.x>-60&&e.x<620&&e.z>50&&e.z<480;if(turf.mesh.visible)tris+=turf.tris
   {const v=p>SEVENTIES+.06&&p<4.12&&(s.night||0)<.35&&!running?1:0;if(spray.strength!==v)spray.strength=v}
   race.place(running?k:null,era);if(running&&k!==null)tris+=race.tris
   part.tris=Math.round(tris)
  }}
 part.tris=C.kits.reduce((a,c)=>a+c.b.tris,0)
 return part
}
