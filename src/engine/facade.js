// Glass and façades. Windows are not painted on: each pane looks into a room traced analytically, sits in a
// recess with its own shadow, and reflects the probe through slightly uneven glass.
import {T,U} from './util.js'
import {MAT} from './surface.js'
// Glass types for modelled buildings: room width, floor height, room depth, - | reflectance, pane w, pane h, waviness | share of lit rooms, share of dressed windows, coolness,
// kind of dressing (0 homes, 1 hospital before the war: white half curtains and holland blinds, 2 hospital since: pleated curtains, slatted blinds; for roof glass: what is under it)
export const GLASS={
 clear:[[3.6,3.6,5,0],[.045,1.2,1.4,.5],[.45,.6,.25,0]],
 ward:[[4.2,4.0,5.5,0],[.05,1.1,1.6,.6],[.62,.86,.62,2]],
 curtain:[[3.9,4.05,7,0],[.24,1.3,4.05,1],[.58,.5,.72,2]],
 tower:[[4.4,4.0,7,0],[.22,1.47,2.0,1.1],[.66,.55,.62,2]],
 lobby:[[9,7,14,0],[.07,1.5,3.2,.5],[1,0,.5,0]],
 old:[[3.8,3.9,5,0],[.045,.42,.5,2.2],[.4,.7,.1,1]],
 spandrel:[[0,0,0,0],[.22,1.47,1.2,1],[0,0,0,0]],
 roof:[[0,0,0,0],[.09,1.6,2.2,.6],[.5,0,.5,1]],
 smoked:[[4.2,4.0,5.5,0],[.06,1.1,1.6,.8],[.5,.3,.62,2]] // wards again, behind darkened panes with few curtains
}
export const GL=Object.fromEntries(Object.keys(GLASS).map((k,i)=>[k,i]))
// City styles: bay, window width, sill, window height | recess, mullions, reflectance, curtains | lit share, coolness, stains, air conditioners | frame shade, slab line, corner pier, kind
// kind: 0 punched windows, 1 bay windows, 2 ribbon, 3 curtain wall, 4 verandah, 5 open deck, 6 blank
export const STYLES={
 tonglau:[[3.3,2.1,.85,1.55],[.30,4,.07,.6],[.55,.08,.8,.18],[.20,.5,.35,0]],
 verandah:[[3.6,3.0,1.0,2.0],[1.5,1,.05,.5],[.5,.05,.7,0],[.25,.8,.5,4]],
 composite:[[2.9,1.95,.90,1.42],[.16,3,.08,.65],[.62,.25,1,.75],[.55,.35,.3,0]],
 slab:[[3.1,2.2,.88,1.44],[.14,3,.08,.65],[.6,.3,.8,.6],[.6,.6,.25,0]],
 estate:[[2.7,1.65,.95,1.32],[.12,2,.08,.7],[.66,.35,.6,.8],[.7,.2,.3,0]],
 tower:[[3.0,2.1,.55,1.75],[.10,2,.11,.6],[.6,.28,.35,.45],[.62,.25,.45,1]],
 luxury:[[4.2,3.5,.25,2.5],[.12,3,.12,.55],[.55,.2,.15,0],[.35,.3,.4,1]],
 ribbon:[[3.0,2.95,1.05,1.75],[.18,2,.10,.4],[.5,.8,.35,.05],[.45,.7,.1,2]],
 curtain:[[1.5,1.44,.05,3.4],[.05,1,.24,.35],[.5,.75,.02,0],[.35,.6,.05,3]],
 villa:[[4.2,1.3,.8,1.9],[.28,4,.05,.55],[.5,.02,.5,0],[.78,.2,.6,0]],
 podium:[[6,5.2,1.1,2.2],[1.2,1,.04,0],[.85,.6,.5,0],[.3,.6,.4,5]],
 blank:[[4,0,0,0],[0,1,.04,0],[0,0,.8,0],[.5,.15,.2,6]]
}
export const ST=Object.fromEntries(Object.keys(STYLES).map((k,i)=>[k,i]))
const NG=Object.keys(GLASS).length,NS=Object.keys(STYLES).length,vec=a=>new T.Vector4(...a)
export const windowUniforms=()=>({uGl:U(Object.values(GLASS).flat().map(vec)),uSt:U(Object.values(STYLES).flat().map(vec)),uLit:U(0)})
export const WINDOW=`
uniform float uLit;uniform vec3 uGlow; // share of windows lit | interior light level
vec3 lampTint(float c,float h){return mix(vec3(1.,.60,.27),mix(vec3(1.,.80,.56),vec3(.86,.95,1.),h*.6+.2),c);}
// One room behind a window. f: position in the bay (m), d: ray into the room (z inwards), day: light falling on the window, px: metres per pixel.
vec3 interior(vec2 f,vec3 d,vec3 room,vec4 h,vec4 g,vec3 day,float px){
 d.z=max(d.z,.02);vec3 e=(step(0.,d)*room-vec3(f,0.))/(d+vec3(1e-5));float k=min(e.x,min(e.y,e.z));vec3 p=vec3(f,0.)+d*k;
 float on=step(h.x*.92+.04,uLit*g.x*1.5),sick=step(.5,g.w);vec3 lc=lampTint(g.z,h.y)*uGlow*mix(.55,1.25,h.z);
 vec3 wall=mix(mix(vec3(.74,.69,.60),vec3(.62,.67,.66),h.z),vec3(.80,.78,.74),g.z),c;float glow=0.;
 wall=mix(wall,mix(vec3(.45,.55,.47),vec3(.57,.56,.47),step(.5,h.y)),sick*step(p.y,1.35)); // oil paint up to the shoulder, as in every ward
 if(k==e.y){if(d.y>0.){c=vec3(.78);vec2 q=vec2(p.x/room.x*2.,p.z/1.9);glow=g.z>.4?step(abs(fract(q.x)-.5),.34)*step(abs(fract(q.y)-.5),.10):1.-smoothstep(.10,.16,length(p.xz-vec2(room.x*.5,room.z*.42)));}
  else c=mix(vec3(.36,.25,.16),vec3(.47,.46,.44),max(step(.5,h.w),sick));}
 else if(k==e.x)c=wall*.9;
 else{c=wall;vec2 q=p.xy;float dr=step(abs(q.x-room.x*(.25+.5*h.w)),.45)*step(q.y,2.05);c=mix(c,mix(vec3(.30,.20,.13),vec3(.60,.58,.50),sick),dr*.8);float pic=step(abs(q.x-room.x*(.8-.55*h.w)),.38)*step(abs(q.y-1.65),.27);c=mix(c,vec3(.24,.30,.32)*(.5+h.y),pic);}
 // furniture as a few upright boxes part-way into the room; round the beds of later wards a curtain hangs from the ceiling
 float z=room.z*(.16+.36*h.y),t=z/d.z;if(t<k){vec2 q=f+d.xy*t;float n=floor(q.x/.85+h.z*9.),r=hash12(vec2(n,h.x*91.)),v=hash12(vec2(n,h.y*71.));
  if(q.y>0.&&q.y<.35+.85*r&&r>.25){c=mix(vec3(.22,.15,.10),mix(vec3(.55,.54,.50),vec3(.76,.76,.72),sick),max(v,sick*.55));p=vec3(q,z);glow=0.;}
  else if(g.w>1.5&&r<.16&&q.y>.3&&q.y<room.y-1.1){c=mix(vec3(.60,.70,.64),vec3(.62,.66,.72),v)*(.86+.14*sin(q.x*40.)*(1.-smoothstep(.03,.08,px)));p=vec3(q,z);glow=0.;}}
 vec3 L=day*.33/(1.+p.z*p.z*.26)*(.55+.45*smoothstep(0.,1.4,p.y))+lc*on*(.42+.58*exp(-length(p-vec3(room.x*.5,room.y,room.z*.45))*.32));
 c=c/PI*L*3.+glow*on*lc*3.2;
 // What hangs just inside the glass: drapes, a roller blind, a slatted blind, a net, or the white half curtains of old wards
 if(h.w<g.y){
  vec2 q=f+d.xy/d.z*.12;float x=q.x/room.x,u=fract(h.w*41.3+h.x*7.7),hue=fract(h.w*97.+h.y*5.3),open=h.z*.95+.05,cover,fold=1.,pl=sin(q.x*46.+sin(q.x*9.+h.x*20.)*2.2)*(1.-smoothstep(.04,.10,px));
  vec3 cl=g.w<.5?mix(vec3(.74,.70,.62),mix(vec3(.55,.36,.27),vec3(.40,.50,.55),h.x),step(.72,hue)*.7):g.w<1.5?mix(vec3(.80,.78,.72),vec3(.72,.68,.57),hue):hue<.40?vec3(.72,.70,.64):hue<.62?vec3(.56,.62,.67):hue<.80?vec3(.62,.46,.40):vec3(.58,.68,.61);
  float kind=g.w<.5?(u<.60?0.:u<.84?1.:3.):g.w<1.5?(u<.42?4.:u<.70?1.:u<.90?0.:3.):(u<.52?0.:u<.74?2.:u<.88?1.:3.);
  if(kind<.5){cover=step(open*.88,fract(hue*7.)>.35?abs(x-.5)*2.:h.x>.5?x:1.-x);fold=.80+.20*pl;} // drawn to both sides or to one
  else if(kind<1.5){float b=room.y*mix(.28,.66,open);cover=step(b,q.y);fold=.95-.4*(1.-smoothstep(.012,.012+px,abs(q.y-b-.02)));if(g.w>.5&&g.w<1.5)cl=mix(cl,hue>.7?vec3(.33,.38,.28):vec3(.68,.62,.47),.8);}
  else if(kind<2.5){float sl=fract(q.y/.05),fine=1.-smoothstep(.011,.026,px);cover=step(room.y*mix(.2,.6,open*open),q.y)*mix(.76,step(.24,sl),fine);fold=mix(.86,.60+.46*sl,fine);cl=mix(cl,vec3(.76,.76,.72),.6);}
  else if(kind<3.5){cover=.52+.14*pl;fold=.92+.08*pl;cl=vec3(.78,.77,.73);}
  else{cover=step(q.y,1.6);fold=(.84+.16*pl)*(1.-.45*(1.-smoothstep(.014,.014+px,abs(q.y-1.58))));}
  c=mix(c,cl/PI*fold*(day*1.15+lc*on*2.6),cover);}
 return c;
}
struct Pane{vec3 T;vec3 B;vec3 d;};
Pane paneFrame(vec3 N,vec3 V){Pane p;p.T=normalize(cross(vec3(0.,1.,0.),N)+vec3(1e-6,0.,0.));p.B=cross(N,p.T);p.d=vec3(-dot(V,p.T),-dot(V,p.B),max(dot(V,N),.0));return p;}
vec3 unevenGlass(vec3 N,Pane p,vec2 uv,vec2 pane,float k){vec2 t=(hash22(pane+3.7)-.5)*.0052*k,q=uv*.75+hash22(pane)*40.;float e=.07;float a=vnoise(q),b=vnoise(q+vec2(e,0.)),c=vnoise(q+vec2(0.,e));t+=vec2(a-b,a-c)/e*.0030*k;return normalize(N+p.T*t.x+p.B*t.y);}
vec3 dayAt(vec3 N){return irradiance(N)*PI*.55+uSunCol*max(0.,dot(N,uSunDir))*.55;}
`
// Each table only where it is read: older phones have room for 224 values in a shader, and whatever is declared counts.
const GLASS_SURFACE=`uniform vec4 uGl[${NG*3}];`+WINDOW+`
void surface(inout Surf s){
 int id=vM*3;vec4 a=uGl[id],b=uGl[id+1],c=uGl[id+2];vec3 V=normalize(cameraPosition-vP),tint=vTint.rgb*vTint.rgb;Pane p=paneFrame(s.ng,V);
 vec2 pane=floor(vUv/b.yz);s.n=unevenGlass(s.ng,p,vUv,pane,b.w);s.rough=.035;s.f0=b.x;s.alb=vec3(.012);s.metal=0.;s.ao=1.;
 float F=b.x+(1.-b.x)*pow(1.-sat(dot(V,s.n)),5.);vec3 room;vec2 fw=pxOf(vUv);float px=max(fw.x,fw.y);
 if(a.x>0.){float sd=floor(vSeed*4096.+.5)/4096.;vec2 cell=floor(vUv/a.xy),f=(vUv/a.xy-cell)*a.xy;vec4 h=vec4(hash22(cell+floor(sd*97.)),hash22(cell*1.7+11.3+sd*31.));room=interior(f,p.d,a.xyz,h,c,dayAt(s.ng)*mix(tint,vec3(1.),.12),px);} // daylight passes the tinted pane twice, on its way in and out
 else room=c.w>0.?mix(vec3(.05),vec3(.16,.13,.09),.5)*dayAt(vec3(0.,1.,0.))*.25+uLit*uGlow*.35:tint*dayAt(s.ng)*.045;
 s.emit=room*mix(tint,vec3(1.),.25)*(1.-F)*.86;
 float dirt=smoothstep(.45,.9,fbm2(vUv*.35+7.))*.05;s.rough+=dirt*.6;s.alb+=dirt*.35;
}`
const FACADE_SURFACE=`uniform vec4 uSt[${NS*4}];`+WINDOW+`
in vec4 vA;in vec4 vA2; // edge length, height, floor height, seed (roofs: -, turn x 8, -, seed) | ground floor kind, shop light, -, -
float fSoot=1.,fCool=1.,fGoods=0.; // set beforehand by whoever draws the wall: soot of its years, share of air conditioners by then, goods in the shops
// How much of a line w wide shows at distance x from its middle when a pixel covers px: thin lines turn into a faint tone before they sparkle.
float seam(float x,float w,float px){return clamp((w*.5-abs(x))/px+.5,0.,1.)*min(1.,w/px);}
// A box that stands e metres out of the wall (b: left, foot, right, top). Where the line through f that leans by r per metre meets it:
// x how far out or -1, y which face: 0 front, 1 side, 2 top or underside.
vec2 onBox(vec2 f,vec2 r,vec4 b,float e){vec2 p=(f-b.xy)/r,q=(f-b.zw)/r,a=min(p,q),c=max(p,q);float n=max(max(a.x,a.y),0.),t=min(min(c.x,c.y),e);return t>n?vec2(t,t>=e?0.:c.x<c.y?1.:2.):vec2(-1.,0.);}
vec3 faceOf(float k,vec2 r,Pane p,vec3 n){return k<.5?n:k<1.5?(r.x>0.?-p.T:p.T):(r.y<0.?p.B:-p.B);}
// Bamboo at point q of a scaffold: poles, ledgers a step apart, and before the days of nets a long brace now and then
float bamboo(vec2 q,float px,float net,float some){
 float c=floor(q.x/1.9+.5),x=q.x+.035*sin(q.y*.7+c*5.)-c*1.9,y=q.y+.03*sin(q.x*.8);y-=floor(y/1.8+.5)*1.8;
 return max(max(seam(x,.085,px),seam(y,.07,px)),max(seam(abs(y)-.6,.05,px)*max(step(.4,some),1.-net),(1.-net)*seam((fract((q.x+q.y)/15.2)-.5)*10.7,.075,px)));
}
// A house going up behind its scaffold, which stands .8 m before the wall. In the old days one sees the raw wall between bamboo poles and a few mats,
// later (net 1) netting hangs over nearly everything, sheet by sheet, some of it loose at the foot. k: how much is still there; the poles go last.
void scaffold(inout Surf s,float k,vec3 cloth,float net){
 vec3 T=normalize(cross(vec3(0.,1.,0.),s.ng)),V=normalize(cameraPosition-vP),a=vec3(dot(V,T),V.y,max(dot(V,s.ng),.1)),l=vec3(dot(uSunDir,T),uSunDir.y,max(dot(uSunDir,s.ng),.1));
 vec2 fw=pxOf(vUv),o=vUv+vec2(mod(floor(vA.w*65535.+.5),97.)*.37,0.),q=o+clamp(a.xy/a.z,-2.5,2.5)*.8,c=vec2(3.8,1.8);float px=max(max(fw.x,fw.y),1e-4),row=floor(q.y/c.y);
 vec2 g=vec2(q.x/c.x+.5*mod(row,2.),q.y/c.y),i=floor(g),f=(g-i)*c,h=hash22(i+7.);k=step(.1+.8*hash12(i+31.),k)+.5*step(.02,k);
 float u=2.*f.x/c.x-1.,sag=.03+.3*h.y*h.y*(1.-u*u*(1.2-h.x)),side=.02+.09*h.x*h.x,pole=bamboo(q,px,net,h.y),lit=bamboo(o+clamp(l.xy/l.z,-2.5,2.5)*.8,px,net,h.y);
 float mat=step(h.x,mix(.36,.95,net))*smoothstep(sag-px*.5,sag+px*.5,f.y)*mix(1.,smoothstep(side-px*.5,side+px*.5,min(f.x,c.x-f.x)),.8)*step(1.,k);
 vec2 fold=vec2(vnoise(q*vec2(3.6,.55)+h.x*9.),vnoise(q*vec2(.9,2.6)+h.y*9.+31.))-.5;
 // the raw wall behind, with the shadow of the bamboo on it
 vec3 raw=mix(mix(vec3(.27,.225,.18),vec3(.17,.16,.14),net),s.alb,mix(.5,.35,net))*mix(.85,.6,net),col=cloth*(.76+.48*h.y)*(1.+fold.x*.26+fold.y*.2);
 col=mix(col,raw,net*(.26+.12*fold.x))*(1.-.35*bamboo(q-vec2(.07,-.07),px,net,h.y));
 float all=step(1.,k),on=max(mat,pole*step(.4,k));s.alb=mix(mix(s.alb,raw,all),mix(col,vec3(.46,.37,.20)*(.8+.4*fract(h.x*7.+q.y*.3)),pole),on);
 s.n=normalize(mix(s.n,s.ng+(T*fold.x+vec3(0.,fold.y*.7,0.))*(1.-pole)*mix(.3,.65,net),on));s.sun=mix(s.sun*(1.-.75*lit*step(.4,k)),1.,on);s.ao=mix(s.ao*mix(1.,mix(.85,.65,net),all),.95,on);
 on=max(on,all*.9);s.emit*=1.-on;s.rough=mix(s.rough,.9,on);s.f0=mix(s.f0,.03,on);s.metal*=1.-on;
}
// Flat roofs: bays of screed between joints, some felted, tiled or painted, all of them stained where water stands.
void roofSurface(inout Surf s,float px){
 float g=vA.y*.125,c=cos(g),e=sin(g),sd=floor(vA.w*65535.+.5)/65535.,h=fract(sd*91.7),k;vec2 q=vec2(c*vUv.x+e*vUv.y,c*vUv.y-e*vUv.x),b=vec2(3.4,2.9),i=floor(q/b),f=(q/b-i-.5)*b;k=hash12(i+floor(sd*977.));
 vec3 A=texA(WEATHER,vP.xz/12.),B=texA(WEATHER,vP.xz*vec2(1./31.,1./37.)+.37),t=texA(5,q*.42)/max(uMatC[${MAT.concrete}].rgb,vec3(.02)),n=texN(11,q*.28);
 vec3 col=h<.40?vec3(.27,.26,.235):h<.52?vec3(.17,.17,.165):h<.66?vec3(.33,.315,.28):h<.77?vec3(.25,.135,.095):h<.86?vec3(.145,.20,.165):h<.92?vec3(.19,.22,.245):vec3(.38,.38,.36);
 col*=(.88+.24*k)*mix(vec3(1.),t,.5);col=mix(col,vec3(.085,.085,.083),step(.91,hash12(i+floor(sd*531.)+7.))*.8);
 float line=max(seam(b.x*.5-abs(f.x),.035,px),seam(b.y*.5-abs(f.y),.035,px));col*=1.-.45*line;
 col*=1.+(A.r-.5)*.55+(B.r-.5)*.6;col*=mix(vec3(1.),vec3(.47,.46,.42),.12+.6*smoothstep(.44,.62,A.r*.5+B.r*.5));
 s.alb=clamp(col,vec3(.01),vec3(.8));s.n=normalize(s.ng+vec3(n.x,0.,n.y)*.3);s.rough=.92;s.f0=.03;
 float pd=smoothstep(.55,.66,fbm2(vP.xz*.21))*uScene.x;s.rough=mix(s.rough,.06,pd);s.alb*=mix(1.,.5,uScene.x);
}
void surface(inout Surf s){
 vec3 tint=vTint.rgb*vTint.rgb;int id=vM*4;vec4 A=uSt[id],B=uSt[id+1],C=uSt[id+2],D=uSt[id+3];
 vec2 fw=pxOf(vUv);float px=max(fw.x,fw.y);if(s.ng.y>.5||A.x<=0.||vA.x<=0.){roofSurface(s,px);return;}
 float L=vA.x,fh=vA.z,seed=floor(vA.w*65535.+.5)/65535.,n=max(1.,floor(L/A.x+.4)),bay=L/n,det=1.-smoothstep(.55,1.7,px),ribs=1.-smoothstep(.018,.045,px),kind=D.w,s0=floor(seed*997.);
 vec3 V=normalize(cameraPosition-vP);Pane p=paneFrame(s.ng,V);vec3 l=vec3(dot(uSunDir,p.T),dot(uSunDir,p.B),dot(uSunDir,s.ng));
 // s.ng stays with the real wall whatever is drawn on it: the shadow of the town is looked up from there
 // the lean of the line of sight into the wall and of the sunlight out of it; what stands out is seen no flatter than this, or it would leave its storey
 vec2 rr=p.d.xy/max(p.d.z,.03),r=clamp(rr,-1.7,1.7)+.0011,sl=-clamp(l.xy/max(l.z,.02),-1.3,1.3)+.0013;
 // weather and texture of the wall, read once and before anything branches
 bool tiles=hash11(seed*17.)>.45&&kind!=4.&&!(kind==0.&&fh>3.40006);int layer=tiles?2:1;
 vec3 wa=texA(WEATHER,vUv*(1./12.)+seed*7.),wb=texA(WEATHER,vUv*vec2(1./31.,1./37.)+seed*3.),wn=texN(WEATHER,vUv*(1./12.)+seed*7.);
 vec2 tu=vUv*(tiles?1.02:.42)+seed*13.;vec3 tx=texA(layer,tu)/max(tiles?uMatC[${MAT.mosaic}].rgb:uMatC[${MAT.stucco}].rgb,vec3(.02)),tn=texN(layer,tu);
 vec2 uv=vUv;float fl=floor(uv.y/fh);vec2 cell=vec2(floor(uv.x/bay),fl),f=vec2((uv.x/bay-cell.x)*bay,uv.y-fl*fh);
 float sun=l.z>0.?1.:0.,sky=1.,col=hash12(vec2(cell.x,seed*77.));bool bath=kind<1.5&&n>2.&&col<.16;
 // Towers of flats are folded: between the stacks of rooms run deep wells with the kitchens and all the pipes.
 if(kind<1.5&&vA.y>34.01&&n>3.){float m=3.+floor(fract(seed*71.3)*3.),a=.16,b=bay-.16;if(mod(cell.x+floor(m*.5),m)<1.&&f.x>a&&f.x<b){
  const float W=2.6;float x=rr.x>0.?b:a,t=(x-f.x)/(rr.x>0.?max(rr.x,1e-3):min(rr.x,-1e-3));bath=true;
  if(t<W){float y=uv.y+rr.y*t,i=floor(y/fh),fy=y-i*fh,o=x+l.x/max(l.z,.02)*t,win=step(.75,t)*step(t,1.6)*step(.95,fy)*step(fy,2.05)*det,pt=px/max(abs(rr.x),.06),k=hash12(vec2(cell.x*3.+step(0.,rr.x),i)+s0);
   float bar=max(max(1.-smoothstep(.04,.04+pt,min(t-.75,1.6-t)),1.-smoothstep(.04,.04+px,min(fy-.95,2.05-fy))),max(seam(t-1.17,.05,pt),seam(fy-1.72,.045,px)));s.n=rr.x>0.?-p.T:p.T;
   vec3 c=tint*(.86+.25*(wa.r-.5))*(1.-.25*seam(min(fy,fh-fy),.05,px))*(1.-.3*C.z*fSoot*smoothstep(.45,.8,wn.z)*step(fy,.95)*step(.7,t)*step(t,1.65));
   s.alb=mix(c,mix(vec3(.03),vec3(mix(.12,.6,step(.35,k))),bar),win);s.rough=mix(.85,.12,win);s.f0=mix(.03,.06,win);s.emit=win*(1.-bar)*step(k,uLit*C.x*.8)*lampTint(.6,k)*uGlow*.45;s.sun=l.z>0.&&o>a&&o<b?1.:0.;s.ao=mix(.9,.5,t/W);return;}
  float o;f.x+=rr.x*W;uv.y=max(uv.y+rr.y*W,0.);fl=floor(uv.y/fh);cell.y=fl;f.y=uv.y-fl*fh;o=f.x+l.x/max(l.z,.02)*W;sun*=step(a,o)*step(o,b);sky=.58;}}
 bool ground=fl<1.&&vA2.x>0.;vec4 h=vec4(hash22(cell+s0*3.1),hash22(cell*1.31+17.+s0*.77)),g=vec4(hash22(cell*1.7+s0*1.3+41.),hash22(cell*1.13+s0*2.1+77.));
 float w=min(A.y*bay/A.x,bay-.12),h0=min(A.z,fh-.6),h1=min(h0+A.w,fh-.18),x0=(bay-w)*.5,x1=x0+w,dep=B.x,fs=mix(D.x,g.x>.8?.12:.9,step(.70,g.y)),cool=C.w*fCool,panel=0.;
 if(kind<1.5&&n>2.){if(bath){x0=bay*.5-.36;x1=x0+.72;h0=fh*.42;h1=min(h0+.7,fh-.2);}else if(col>.95)x0=x1=-1.;}
 if(kind>5.5)x0=x1=-1.;
 // In the older blocks one flat has closed its balcony, the next has put in wider or lower windows.
 bool lived=kind<.5&&!bath&&!ground&&cool>.12&&x1>0.;if(lived&&C.z>.7){if(g.z<.16){x0=.24;x1=bay-.24;h0=.28;h1=min(fh-.34,2.62);panel=1.;}else if(g.z<.28){x0+=.2;x1-=.2;}else if(g.z<.38)h0+=.22;}
 if(ground){float k=vA2.x;x0=.18;x1=bay-.18;h0=k>1.5?.9:.12;h1=fh-1.05;dep=.45;}
 // the wall: paint or tiles, patched and touched up, with slab lines, joints and coloured panels
 float up=vA.y-uv.y;vec3 base=tint*(1.+((wa.r-.5)*.34+(wb.r-.5)*.36)*mix(.35,1.,min(fSoot,1.)));
 if(kind==0.&&hash11(seed*31.)>.55){float band=step(x0-.15,f.x)*step(f.x,x1+.15);base=mix(base,base*mix(vec3(.74,.84,.90),vec3(1.14,.92,.76),hash11(seed*57.)),band*.7);}
 base*=1.-.13*step(.93,hash12(floor(vec2(uv.x/bay*2.,uv.y/fh*2.)-.25)+s0*1.9)); // squares of new tiles or fresh paint where a wall was mended
 float edge=min(f.y,fh-f.y),slab=(1.-smoothstep(.10,.16+px,edge))*D.y;base*=1.+slab*(f.y<fh*.5?.05:-.30)*det;
 base*=1.-.30*max(seam(edge,.03,px),seam(min(f.x,bay-f.x),.02,px)*(tiles?1.:.35))*det;
 vec3 wall=base*mix(vec3(1.),tx,.75*det);float rough=clamp(tn.z,.25,1.);
 // dirt that the rain washes from the roof edge, from sills, hoods and machines, as on the modelled houses
 float inw=step(x0-.12,f.x)*step(f.x,x1+.12),soil=max(.85*(1.-up*.45),inw*step(f.y,h0)*.72*(1.-(h0-f.y)*.9)),run=wn.z*smoothstep(.46,.72,wb.r)*.8+wa.g*.8*smoothstep(.54,.32,wb.r),q0=.62*wn.z+.5*wa.g;
 float dirt=C.z*fSoot*(.42*run+.9*smoothstep(1.02-soil,1.45-soil,q0+.22)*step(.01,soil));wall*=(1.-min(.6,wa.b*.5*fSoot))*mix(vec3(1.),vec3(.47,.455,.42),min(.8,dirt));
 float gy=max(0.,vP.y-groundY(vP.xz));wall*=mix(vec3(.74,.70,.63),vec3(1.),min(1.,smoothstep(0.,2.2,gy)+1.-uHeightA.w));
 float cope=step(up,.16);wall=mix(wall*(1.-.45*step(up,.26)*(1.-cope)),wall*1.12,cope);
 vec3 nrm=normalize(s.ng+(p.T*tn.x+p.B*tn.y)*.35*det);s.alb=wall;s.n=nrm;s.rough=mix(.8,rough,.6);s.ao=sky;
 // What stands out of the wall: a hood over the window, an air conditioner, washing on poles; in towers the bay windows themselves
 bool bays=kind>.5&&kind<1.5&&!bath&&!ground&&x1>0.;vec2 fq=f;
 if(bays){float e=A.x>4.?.38:.52;vec4 b=vec4(x0-.08,h0-.15,x1+.08,h1+.15);vec2 k=onBox(f,r,b,e);
  if(k.x>0.){vec2 q=f-r*k.x;if(k.y>.5){s.n=faceOf(k.y,r,p,s.ng);s.sun=sun;s.ao=1.;s.alb=wall*(k.y>1.5?.92:1.);if(k.y<1.5&&q.y>h0&&q.y<h1){float bar=step(e-.07,k.x)+step(k.x,.05);s.alb=mix(vec3(.02),vec3(mix(.10,.72,fs)),min(bar,1.));s.rough=.12;s.f0=.09;}return;}fq=q;dep=.05;}
  else if(onBox(f,sl,b,e).x>0.)sun=0.;else s.ao*=.86;}
 bool hood=kind<.5&&!ground&&x1>0.&&hash11(seed*91.)>.35;float he=mix(.26,.46,hash11(seed*37.));vec4 hb=vec4(x0-.12,h1+.04,x1+.12,h1+.13);
 bool has=!ground&&x1>0.&&kind<2.&&h.x<cool,split=h.z>.4;float ax=bays?mix(x0+.45,x1-.45,step(.5,h.y)):mix(x0+.42,x1-.42,step(.5,h.y)),ay=bays?h1+.17:max(h0-(split?.70:.52),.02);vec4 ab=bath?vec4(x1+.08,h0-.2,x1+.74,h0+.34):vec4(ax-.38,ay,ax+.38,ay+(split?.54:.40));
 bool wash=lived&&!has&&panel<.5&&g.w<.13*step(.5,C.z);vec4 cb=vec4(x0-.05,h0-.95,x1+.05,h0-.02);
 float bs=1.-smoothstep(.30,.75,px);
 if(bs>0.){
  if(has){vec2 k=onBox(fq,r,ab,.44);if(k.x>0.){vec2 q=fq-r*k.x-ab.xy,c=q-vec2(.29,(ab.w-ab.y)*.5);float grid=split?1.-smoothstep(.19,.19+px,length(c)):step(q.x,.5)*step(.05,q.x)*step(.05,q.y)*step(q.y,.34)*mix(.5,step(.5,fract(q.y*16.)),1.-smoothstep(.012,.032,px));
    s.alb=mix(wall,mix(vec3(.50,.47,.40),vec3(.72,.71,.67),h.w)*(k.y<.5?mix(1.,.28,grid*.85):1.),bs);s.n=faceOf(k.y,r,p,s.ng);s.rough=.55;s.sun=sun;return;}
   if(onBox(fq,sl,ab,.44).x>0.)sun*=1.-bs;
   float dx=fq.x-ab.x-.5;if(fq.y<ab.y)s.alb*=1.-.45*C.z*fSoot*smoothstep(.10,.02,abs(dx+(wn.x)*.05))*exp((fq.y-ab.y)*.7);}
  if(hood){vec2 k=onBox(fq,r,hb,he);if(k.x>0.){s.alb=mix(wall,mix(tint*.95,vec3(.40,.385,.35),.5)*(1.-.5*C.z*fSoot*smoothstep(.45,.8,q0)),bs);s.n=faceOf(k.y,r,p,s.ng);s.rough=.9;s.sun=sun;return;}if(onBox(fq,sl,hb,he).x>0.)sun*=1.-bs;}
  if(wash){vec2 q=fq-r*.45;if(q.x>cb.x&&q.x<cb.z&&q.y<cb.w){float i=floor((q.x-cb.x)/.42),v=hash12(vec2(i,s0+cell.x*7.+cell.y*31.)),u=abs(fract((q.x-cb.x)/.42)-.5);if(u<.30+.16*v&&q.y>cb.w-.35-.55*v){s.alb=mix(vec3(.70,.69,.66),v>.8?vec3(.38,.07,.06):v>.62?vec3(.07,.12,.23):v>.45?vec3(.24,.33,.42):vec3(.55,.42,.40),step(.36,v))*(.85+.15*sin(q.x*60.)*ribs);s.rough=.9;s.sun=sun;return;}}
   vec2 z=fq-sl*.45;if(z.x>cb.x&&z.x<cb.z&&z.y<cb.w&&z.y>cb.w-.6)sun*=.45;}
  if(bath&&fq.x<x0||bath&&fq.x>x1){ // soil stacks beside the bathroom windows
   for(int i=0;i<2;i++){float c=i==0?x0-.24:x1+.26,d=.055+float(i)*.012;float on=seam(fq.x-r.x*.09-c,d*2.,px);s.alb=mix(s.alb*(1.-.35*seam(fq.x-sl.x*.10-c-.02,d*2.4,px)*sun),mix(tint,vec3(.45,.44,.41),.6)*(.72+.28*smoothstep(-d,d*.3,(fq.x-r.x*.09-c)*sign(l.x+.01))),on*bs);}}
 }
 vec3 day=dayAt(s.ng)*mix(1.,.5,step(sky,.9));
 if(fq.x>x0&&fq.x<x1&&fq.y>h0&&fq.y<h1){
  // the line of sight walks on to the back of the recess
  vec2 a=vec2(rr.x>0.?(x1-fq.x)/rr.x:(x0-fq.x)/min(rr.x,-1e-4),rr.y>0.?(h1-fq.y)/rr.y:(h0-fq.y)/min(rr.y,-1e-4));float m=min(a.x,a.y);
  if(m<dep&&det>.05){ // side, head or sill of the opening
   vec3 rn=a.x<a.y?p.T*(rr.x>0.?-1.:1.):p.B*(rr.y>0.?-1.:1.);s.n=normalize(rn+s.ng*.05);s.alb=wall*.92;s.rough=.85;vec2 o=fq+rr*m+l.xy/max(l.z,.02)*m;s.sun=l.z>0.&&o.x>x0&&o.x<x1&&o.y>h0&&o.y<h1?sun:0.;s.ao=sky*mix(1.,.62,m/max(dep,.01));return;}
  vec2 q=clamp(fq+rr*dep,vec2(x0,h0),vec2(x1,h1)),o=q+l.xy/max(l.z,.02)*dep;float inSun=l.z>0.&&o.x>x0&&o.x<x1&&o.y>h0&&o.y<h1?sun:0.;
  if(ground&&step(vA2.y,h.x)>.5){s.alb=mix(vec3(.34,.36,.38),vec3(.42,.30,.22),h.y)*(.8+.2*sin(q.y*62.8)*ribs);s.rough=.5;s.metal=.4;s.n=normalize(s.ng+p.B*cos(q.y*62.8)*.25*ribs);s.sun=inSun;return;} // roller shutter
  if(panel>.5&&q.y<h0+.62){vec3 c=h.y<.3?vec3(.38,.46,.41):h.y<.55?vec3(.56,.51,.40):h.y<.75?vec3(.30,.37,.42):vec3(.58,.57,.53);s.alb=c*(1.-.4*dirt)*(1.-.35*seam(q.y-h0-.62,.05,px));s.rough=.6;s.sun=inSun;return;}
  float mu=max(1.,B.y+(lived&&g.w>.6?1.:0.)),pw=(x1-x0)/mu,fx=abs(fract((q.x-x0)/pw+.5)-.5)*pw,fy=min(q.y-h0,h1-q.y),fr=mix(.028,.05,fs),tr=h0+(h1-h0)*.72;
  float bar=max(1.-smoothstep(fr,fr+px*1.2,min(fx,fy)),mu>2.5?1.-smoothstep(fr*.7,fr*.7+px*1.2,abs(q.y-tr)):0.),fine=smoothstep(fr*1.1,fr*2.6,px),part=clamp(2.*fr/pw+(mu>2.5?3.:2.)*fr/max(h1-h0,.3),0.,.6)*fine; // frames thinner than a pixel only lighten the pane
  vec3 fc=vec3(mix(.10,.72,fs));if(bar>.5&&fine<.5){s.alb=fc;s.rough=.45;s.n=s.ng;s.sun=inSun;s.ao=sky*.8;return;}
  // some panes carry dark or silvered film, some stand open
  float film=step(.86,hash12(cell*2.9+s0+floor((q.x-x0)/pw)))*step(kind,1.5)*(ground?0.:1.),f0=mix(B.z,.24,film),F=f0+(1.-f0)*pow(1.-sat(dot(V,s.ng)),5.);
  vec3 room=vec3(ground?4.6:max(2.6,bay),fh,ground?7.:4.6),c=interior(q,p.d,room,h,ground?vec4(9.,.1,.7,0.):vec4(C.x,B.w,C.y,0.),day,px);
  vec3 av=mix(vec3(.05),vec3(.17,.16,.145),h.z*h.z)*day*.6+step(h.x*.92+.04,uLit*C.x*1.5)*lampTint(C.y,h.y)*uGlow*.42;c=mix(av,c,det)*(1.-.35*film);
  if(kind>3.5&&kind<4.5)c*=.8;
  if(ground&&fGoods>0.){float e=1.-smoothstep(.06,.17,px);vec3 m=vec3(.34);if(e>0.){vec2 z=q+p.d.xy/max(p.d.z,.25)*1.9,i=floor(z/vec2(.31,.40));float k=hash12(i+floor(seed*811.)),low=step(z.y,2.15)*step(.18,k);m=mix(m,mix(.42,.10+.40*k,low)*mix(vec3(1.),mix(vec3(1.35,.62,.42),vec3(.62,.95,1.10),hash12(i+floor(seed*417.)+31.)),low*.6),e);}c*=mix(vec3(1.),m,fGoods);} // shelves and goods
  if(kind>4.5&&kind<5.5){s.alb=vec3(.16);s.rough=.9;s.emit=c*.4;s.sun=inSun*.4;return;}
  s.n=unevenGlass(s.ng,p,uv,floor(vec2(q.x/pw,1.))+cell*7.,1.4*det);s.alb=mix(vec3(.012),fc,part);s.f0=f0*(1.-part);s.rough=mix(mix(.12,.04,det),.5,part);s.emit=c*(1.-F)*.85*(1.-part);s.sun=inSun;return;
 }
 if(ground&&fq.y>h1+.10&&fq.y<fh-.14&&h.w>.22){ // boards over the shops, lettered in strokes that blur into a tone
  float v=fract(h.w*7.3);vec3 c=v>.82?vec3(.58,.56,.50):v>.64?vec3(.38,.07,.045):v>.46?vec3(.045,.12,.23):v>.28?vec3(.06,.20,.12):vec3(.40,.24,.055),ink=v>.82?vec3(.30,.05,.04):vec3(.74,.70,.58);vec2 z=(fq-vec2(.5,h1+.24))/vec2(.46,.46),i=floor(z);float on=step(0.,z.y)*step(z.y,1.)*step(.3,fq.x)*step(fq.x,bay-.5)*step(fract(z.x),.8),st=step(.46,hash12(floor(vec2(fract(z.x)*5.,z.y*5.))+i*13.+s0));
  s.alb=mix(c,ink,on*mix(.40,st,1.-smoothstep(.035,.085,px)));s.rough=.45;s.n=s.ng;s.sun=sun;s.emit=s.alb*uScene.y*.35*vA2.y;return;}
 s.sun=sun;
 if(kind>2.5&&kind<3.5){s.alb=mix(vec3(.16,.18,.19),tint*.5,.4);s.rough=.35;s.metal=.4;}
 float wet=uScene.x*.6;s.alb*=mix(1.,.72,wet);s.rough=mix(s.rough,.35,wet*.7);
}`
export function glassMaterial(engine,{assembled=true,uniforms={},...o}={}){return engine.material({name:'glass',assembled,attributes:'in float aSeed;out float vSeed;',vmain:'vSeed=aSeed;',varyings:'in float vSeed;',surface:GLASS_SURFACE,uniforms,...o})}
// over: GLSL of whoever wants to do more with a wall; it holds its own surface(), which sets the globals above and calls facadeSurface().
export function facadeMaterial(engine,{over='',uniforms={},...o}={}){return engine.material({name:'facade',attributes:'in vec4 aA,aA2;out vec4 vA,vA2;',vmain:'vA=aA;vA2=aA2;',varyings:'',surface:over?FACADE_SURFACE.replace('void surface(','void facadeSurface(')+over:FACADE_SURFACE,uniforms,...o})}
