// Glass and façades. Windows are not painted on: each pane looks into a room traced analytically, sits in a
// recess with its own shadow, and reflects the probe through slightly uneven glass.
import {T,U} from './util.js'
// Glass types for modelled buildings: room width, floor height, room depth, sill | reflectance, pane w, pane h, waviness | lit share, curtains, coolness, frame
export const GLASS={
 clear:[[3.6,3.6,5,0],[.045,1.2,1.4,.5],[.45,.55,.25,0]],
 ward:[[4.2,4.0,5.5,0],[.05,1.1,1.6,.6],[.62,.62,.62,0]],
 curtain:[[3.9,4.05,7,0],[.24,1.3,4.05,1],[.58,.42,.72,0]],
 tower:[[4.4,4.0,7,0],[.22,1.47,2.0,1.1],[.66,.45,.62,0]],
 lobby:[[9,7,14,0],[.07,1.5,3.2,.5],[1,0,.5,0]],
 old:[[3.8,3.9,5,0],[.045,.42,.5,2.2],[.4,.6,.1,0]],
 spandrel:[[0,0,0,0],[.22,1.47,1.2,1],[0,0,0,0]],
 roof:[[0,0,0,0],[.09,1.6,2.2,.6],[.5,0,.5,1]]
}
export const GL=Object.fromEntries(Object.keys(GLASS).map((k,i)=>[k,i]))
// City styles: bay, window width, sill, window height | recess, mullions, reflectance, curtains | lit share, coolness, stains, air conditioners | frame shade, slab line, corner pier, kind
// kind: 0 punched windows, 1 bay windows, 2 ribbon, 3 curtain wall, 4 verandah, 5 open deck, 6 blank
export const STYLES={
 tonglau:[[3.3,2.1,.85,1.55],[.30,4,.05,.6],[.55,.08,.8,.18],[.20,.5,.35,0]],
 verandah:[[3.6,3.0,1.0,2.0],[1.5,1,.05,.5],[.5,.05,.7,0],[.25,.8,.5,4]],
 composite:[[2.9,1.75,.95,1.35],[.16,3,.05,.65],[.62,.25,1,.75],[.55,.35,.3,0]],
 slab:[[3.1,2.0,.9,1.4],[.14,3,.06,.65],[.6,.3,.8,.6],[.6,.6,.25,0]],
 estate:[[2.7,1.5,1.0,1.25],[.12,2,.06,.7],[.66,.35,.6,.8],[.7,.2,.3,0]],
 tower:[[3.0,2.0,.55,1.75],[.10,2,.09,.6],[.6,.28,.35,.45],[.62,.25,.45,1]],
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
uniform vec4 uGl[${NG*3}],uSt[${NS*4}];uniform float uLit;uniform vec3 uGlow; // share of windows lit | interior light level
vec3 lampTint(float c,float h){return mix(vec3(1.,.60,.27),mix(vec3(1.,.80,.56),vec3(.86,.95,1.),h*.6+.2),c);}
// One room behind a window. f: position in the bay (m), d: ray into the room (z inwards), day: light falling on the window.
vec3 interior(vec2 f,vec3 d,vec3 room,vec4 h,vec4 g,vec3 day,float detail){
 d.z=max(d.z,.02);vec3 e=(step(0.,d)*room-vec3(f,0.))/(d+vec3(1e-5));float k=min(e.x,min(e.y,e.z));vec3 p=vec3(f,0.)+d*k;
 float on=step(h.x*.92+.04,uLit*g.x*1.5);vec3 lc=lampTint(g.z,h.y)*uGlow*mix(.55,1.25,h.z);
 vec3 wall=mix(mix(vec3(.74,.69,.60),vec3(.62,.67,.66),h.z),vec3(.80,.78,.74),g.z),c;float glow=0.;
 if(k==e.y){if(d.y>0.){c=vec3(.78);vec2 q=vec2(p.x/room.x*2.,p.z/1.9);glow=g.z>.4?step(abs(fract(q.x)-.5),.34)*step(abs(fract(q.y)-.5),.10):1.-smoothstep(.10,.16,length(p.xz-vec2(room.x*.5,room.z*.42)));}
  else c=mix(vec3(.36,.25,.16),vec3(.47,.46,.44),step(.5,h.w));}
 else if(k==e.x)c=wall*.9;
 else{c=wall;vec2 q=p.xy;float dr=step(abs(q.x-room.x*(.25+.5*h.w)),.45)*step(q.y,2.05);c=mix(c,vec3(.30,.20,.13),dr*.8);float pic=step(abs(q.x-room.x*(.8-.55*h.w)),.38)*step(abs(q.y-1.65),.27);c=mix(c,vec3(.24,.30,.32)*(.5+h.y),pic);}
 // furniture as a few upright boxes part-way into the room
 float z=room.z*(.22+.38*h.y),t=z/d.z;if(t<k){vec2 q=f+d.xy*t;float n=floor(q.x/.85+h.z*9.),r=hash12(vec2(n,h.x*91.));if(q.y>0.&&q.y<.35+.85*r&&r>.25){c=mix(vec3(.22,.15,.10),vec3(.55,.54,.50),hash12(vec2(n,h.y*71.)));p=vec3(q,z);glow=0.;}}
 vec3 L=day*.26/(1.+p.z*p.z*.30)*(.55+.45*smoothstep(0.,1.4,p.y))+lc*on*(.42+.58*exp(-length(p-vec3(room.x*.5,room.y,room.z*.45))*.32));
 c=c/PI*L*3.+glow*on*lc*3.2;
 // curtains or blinds just inside the glass
 float cu=step(h.w,g.y),open=h.z*.95+.05;float x=f.x/room.x+d.x/d.z*.14/room.x;
 if(cu>0.){float side=abs(x-.5)*2.,b=h.y>.62?step(1.-open*.85,f.y/room.y):step(open*.85,side);if(b>0.){float fold=h.y>.62?.86+.14*sin(f.y*42.*detail):.72+.28*sin(x*room.x*24.+sin(x*room.x*7.)*2.);
   vec3 cl=mix(vec3(.74,.70,.62),mix(vec3(.55,.36,.27),vec3(.40,.50,.55),h.x),step(.72,h.z)*.7);c=cl/PI*fold*(day*.55+lc*on*2.6);}}
 return c;
}
struct Pane{vec3 T;vec3 B;vec3 d;};
Pane paneFrame(vec3 N,vec3 V){Pane p;p.T=normalize(cross(vec3(0.,1.,0.),N)+vec3(1e-6,0.,0.));p.B=cross(N,p.T);p.d=vec3(-dot(V,p.T),-dot(V,p.B),max(dot(V,N),.0));return p;}
vec3 unevenGlass(vec3 N,Pane p,vec2 uv,vec2 pane,float k){vec2 t=(hash22(pane+3.7)-.5)*.0052*k,q=uv*.75+hash22(pane)*40.;float e=.07;float a=vnoise(q),b=vnoise(q+vec2(e,0.)),c=vnoise(q+vec2(0.,e));t+=vec2(a-b,a-c)/e*.0030*k;return normalize(N+p.T*t.x+p.B*t.y);}
vec3 dayAt(vec3 N){return irradiance(N)*PI*.55+uSunCol*max(0.,dot(N,uSunDir))*.55;}
`
const GLASS_SURFACE=WINDOW+`
void surface(inout Surf s){
 int id=vM*3;vec4 a=uGl[id],b=uGl[id+1],c=uGl[id+2];vec3 V=normalize(cameraPosition-vP),tint=vTint.rgb*vTint.rgb;Pane p=paneFrame(s.ng,V);
 vec2 pane=floor(vUv/b.yz);s.n=unevenGlass(s.ng,p,vUv,pane,b.w);s.rough=.035;s.f0=b.x;s.alb=vec3(.012);s.metal=0.;s.ao=1.;
 float F=b.x+(1.-b.x)*pow(1.-sat(dot(V,s.n)),5.);vec3 room;
 if(a.x>0.){float sd=floor(vSeed*4096.+.5)/4096.;vec2 cell=floor(vUv/a.xy),f=(vUv/a.xy-cell)*a.xy;vec4 h=vec4(hash22(cell+floor(sd*97.)),hash22(cell*1.7+11.3+sd*31.));room=interior(f,p.d,a.xyz,h,vec4(c.xyz,0.),dayAt(s.ng),1.);}
 else room=c.w>0.?mix(vec3(.05),vec3(.16,.13,.09),.5)*dayAt(vec3(0.,1.,0.))*.25+uLit*uGlow*.35:tint*dayAt(s.ng)*.045;
 s.emit=room*mix(tint,vec3(1.),.25)*(1.-F)*.86;
 float dirt=smoothstep(.45,.9,fbm2(vUv*.35+7.))*.05;s.rough+=dirt*.6;s.alb+=dirt*.35;
}`
const FACADE_SURFACE=WINDOW+`
in vec4 vA;in vec4 vA2; // edge length, height, floor height, seed | ground floor kind, shop light, bay offset, -
vec3 wallTone(int id,vec2 uv,vec3 tint){return tint;}
void surface(inout Surf s){
 vec3 tint=vTint.rgb*vTint.rgb;int id=vM*4;vec4 A=uSt[id],B=uSt[id+1],C=uSt[id+2],D=uSt[id+3];
 vec2 fw=fwidth(vUv);float px=max(fw.x,fw.y);
 if(s.ng.y>.5||A.x<=0.||vA.x<=0.){ // roofs
  vec2 q=vP.xz;vec3 t=texA(11,q*.28)/max(uMatC[${'${GR}'}].rgb,vec3(.02));vec3 n=texN(11,q*.28);s.alb=mix(vec3(.30,.29,.27),vec3(.42,.25,.18),step(.86,vA.w))*mix(vec3(1.),t,.7)*(.75+.5*fbm2(q*.11+vA.w*50.));s.n=normalize(s.ng+vec3(n.x,0.,n.y)*.5);s.rough=.92;
  float pd=smoothstep(.55,.66,fbm2(q*.21))*uScene.x;s.rough=mix(s.rough,.06,pd);s.alb*=mix(1.,.5,uScene.x);s.f0=.03;return;}
 float L=vA.x,fh=vA.z,seed=floor(vA.w*65535.+.5)/65535.,n=max(1.,floor(L/A.x+.4)),bay=L/n,det=1.-smoothstep(.55,1.7,px);
 vec3 V=normalize(cameraPosition-vP);Pane p=paneFrame(s.ng,V);vec3 l=vec3(dot(uSunDir,p.T),dot(uSunDir,p.B),dot(uSunDir,s.ng));
 vec2 uv=vUv;float fl=floor(uv.y/fh);vec2 cell=vec2(floor(uv.x/bay),fl),f=vec2((uv.x/bay-cell.x)*bay,uv.y-fl*fh);
 bool ground=fl<1.&&vA2.x>0.;float kind=D.w;
 float w=min(A.y*bay/A.x,bay-.12),h0=min(A.z,fh-.6),h1=min(h0+A.w,fh-.18),x0=(bay-w)*.5,x1=x0+w,dep=B.x,edge=step(L,bay*1.5);
 float hv=hash12(cell+seed*131.);
 // some bays are blank stair or bathroom bays
 float col=hash12(vec2(cell.x,seed*77.));if(kind<1.5&&n>2.){if(col<.16){x0=bay*.5-.36;x1=x0+.72;h0=fh*.42;h1=min(h0+.7,fh-.2);}else if(col>.93){x0=x1=-1.;}}
 if(kind>5.5){x0=x1=-1.;}
 if(ground){float k=vA2.x;x0=.18;x1=bay-.18;h0=k>1.5?.9:.12;h1=fh-1.05;dep=.45;}
 vec3 base=tint;float up=uv.y/max(vA.y,1.);
 // painted panels, slab lines and pale spandrels
 float slab=(1.-smoothstep(.10,.16+px,min(f.y,fh-f.y)))*D.y;base*=mix(1.,1.-.16*D.y,slab*det);
 if(kind==0.&&hash11(seed*31.)>.55){float band=step(x0-.15,f.x)*step(f.x,x1+.15);base=mix(base,base*mix(vec3(.78,.86,.90),vec3(1.12,.94,.80),hash11(seed*57.)),band*.65);}
 int layer=hash11(seed*17.)>.45?2:1;if(kind==4.||kind==0.&&fh>3.4)layer=1;
 vec2 tu=uv*(layer==2?1.02:.42)+seed*13.;vec3 tx=texA(layer,tu)/max(layer==2?uMatC[3].rgb:uMatC[1].rgb,vec3(.02)),tn=texN(layer,tu);
 vec3 wall=base*mix(vec3(1.),tx,.75*det);float rough=clamp(tn.z,.25,1.);
 // age: stains under sills and air conditioners, streaks from the roof line
 float st=vnoise(vec2(uv.x*1.9+seed*70.,uv.y*.07))*vnoise(vec2(uv.x*.55,uv.y*.04+seed*9.));wall*=1.-C.z*(.42*smoothstep(.20,.60,st)+.25*smoothstep(.85,1.,up)*vnoise(vec2(uv.x*3.,seed)));
 wall*=1.+.22*(fbm2(uv*.13+seed*31.)-.5);float gy=max(0.,vP.y-groundY(vP.xz));wall*=mix(vec3(.74,.70,.63),vec3(1.),smoothstep(0.,2.2,gy)*uHeightA.w+1.-uHeightA.w);
 vec3 nrm=normalize(s.ng+(p.T*tn.x+p.B*tn.y)*.35*det);
 bool in1=f.x>x0&&f.x<x1&&f.y>h0&&f.y<h1;
 vec3 day=dayAt(s.ng);float litSun=1.;
 if(kind<.5||kind>3.5){ // sun shade cast by a small ledge over each window
  float ov=.32*step(.35,hash11(seed*91.));float sy=l.z>0.02?l.y/l.z*ov:9.;if(ov>0.&&f.y>h1-sy&&f.y<h1+.06&&f.x>x0-.1&&f.x<x1+.1&&!ground)litSun=mix(1.,f.y>h1?1.:0.,det);
 }
 if(in1){
  // walk the ray to the back of the recess
  vec2 r=p.d.xy/max(p.d.z,.03);vec2 q=f+r*dep;vec4 h=vec4(hash22(cell+seed*301.),hash22(cell*1.31+17.+seed*77.));
  vec2 a=vec2(r.x>0.?(x1-f.x)/r.x:(x0-f.x)/min(r.x,-1e-4),r.y>0.?(h1-f.y)/r.y:(h0-f.y)/min(r.y,-1e-4));float m=min(a.x,a.y);
  if(m<dep&&det>.05){ // side, head or sill of the opening
   vec3 rn=a.x<a.y?p.T*(r.x>0.?-1.:1.):p.B*(r.y>0.?-1.:1.);s.ng=s.n=normalize(rn+s.ng*.05);s.alb=wall*.92;s.rough=.85;vec2 o=f+r*m+l.xy/max(l.z,.02)*m;s.sun=l.z>0.&&o.x>x0&&o.x<x1&&o.y>h0&&o.y<h1?1.:0.;s.ao=mix(1.,.62,m/max(dep,.01));return;}
  q=clamp(q,vec2(x0,h0),vec2(x1,h1));vec2 o=q+l.xy/max(l.z,.02)*dep;float inSun=l.z>0.&&o.x>x0&&o.x<x1&&o.y>h0&&o.y<h1?1.:0.;
  float mu=B.y,pw=(x1-x0)/mu,fx=abs(fract((q.x-x0)/pw+.5)-.5)*pw,fy=min(q.y-h0,h1-q.y),fr=mix(.028,.05,D.x);float tr=h0+(h1-h0)*.72;
  float bar=max(1.-smoothstep(fr,fr+px*1.2,min(fx,fy)),mu>2.5?1.-smoothstep(fr*.7,fr*.7+px*1.2,abs(q.y-tr)):0.);
  if(ground){ // shopfront: glazing, shutters, a lit sign band
   float shut=step(vA2.y,h.x);if(shut>.5){s.alb=mix(vec3(.34,.36,.38),vec3(.42,.30,.22),h.y)*(.8+.2*sin(q.y*62.8));s.rough=.5;s.metal=.4;s.n=normalize(s.ng+p.B*cos(q.y*62.8)*.25);s.sun=inSun;return;}
  }
  if(bar>.5){s.alb=vec3(mix(.10,.72,D.x));s.rough=.45;s.n=s.ng;s.sun=inSun;s.ao=.8;s.emit*=0.;return;}
  float F=B.z+(1.-B.z)*pow(1.-sat(dot(V,s.ng)),5.);vec3 room=vec3(ground?4.6:max(2.6,bay),fh,ground?7.:4.6);
  vec3 c=interior(vec2(q.x,q.y),p.d,room,h,ground?vec4(9.,.1,.7,0.):vec4(C.x,B.w,C.y,0.),day,det);
  vec3 av=mix(vec3(.05),vec3(.10,.095,.085),h.z)*day*.5+step(h.x*.92+.04,uLit*C.x*1.5)*lampTint(C.y,h.y)*uGlow*.42;c=mix(av,c,det);
  if(D.w>3.5&&D.w<4.5)c*=.8;
  if(D.w>4.5&&D.w<5.5){s.alb=vec3(.16);s.rough=.9;s.emit=c*.4;s.sun=inSun*.4;return;}
  s.n=unevenGlass(s.ng,p,uv,floor(vec2(q.x/pw,1.))+cell*7.,1.4*det);s.alb=vec3(.012);s.f0=B.z;s.rough=mix(.12,.04,det);s.emit=c*(1.-F)*.85;s.sun=inSun;return;
 }
 // air-conditioner boxes under some windows, with the drip line below
 if(C.w>0.&&!ground&&kind<2.){float has=step(hash12(cell*3.1+seed*19.),C.w)*step(x0,.001+x0*step(0.,x0));vec2 q=f-vec2(mix(x0+.42,x1-.42,step(.5,hv)),h0-.32);vec2 e=abs(q)-vec2(.34,.22);float ins=step(max(e.x,e.y),0.);
  if(has*ins>0.&&det>.1&&h0>.6){float g=step(abs(fract(q.y*14.)-.5),.32);s.alb=mix(vec3(.62,.60,.55),vec3(.80,.79,.75),hv)*mix(.55,1.,g);s.rough=.6;s.ao=.85;s.n=s.ng;return;}
  float dr=has*step(abs(q.x),.05)*step(q.y,0.)*exp(q.y*.9);wall*=1.-.4*dr*det;}
 // openings average out in the distance
 s.alb=wall*mix(vec3(1.),vec3(.97),slab);s.n=nrm;s.rough=mix(.8,rough,.6);s.sun=litSun;
 if(kind>2.5&&kind<3.5){s.alb=mix(vec3(.16,.18,.19),tint*.5,.4);s.rough=.35;s.metal=.4;}
 float wet=uScene.x*.6;s.alb*=mix(1.,.72,wet);s.rough=mix(s.rough,.35,wet*.7);
}`
export function glassMaterial(engine,{assembled=true,uniforms={},...o}={}){return engine.material({name:'glass',assembled,attributes:'in float aSeed;out float vSeed;',vmain:'vSeed=aSeed;',varyings:'in float vSeed;',surface:GLASS_SURFACE,uniforms,...o})}
export function facadeMaterial(engine,{roofMat,uniforms={},...o}={}){return engine.material({name:'facade',attributes:'in vec4 aA,aA2;out vec4 vA,vA2;',vmain:'vA=aA;vA2=aA2;',varyings:'',surface:FACADE_SURFACE.replace('${GR}',String(roofMat)),uniforms,...o})}
