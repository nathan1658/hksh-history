// The old street front of the hospital, 1922 to about 1952: the wall that stood up to 6 m farther out in the road than today's, the
// street gate and the way up from it, the high edge of the garden terrace with its pierced parapets, the gatehouse of 1932, and the
// landslide of June 1925 that went over all of it. Lines and levels are shared with the ground of the estate through site.js.
import {T,U,sat,mix,smooth,min,max,abs,sin,cos,PI,hypot,rng} from '../engine/util.js'
import {SLIDE} from './site.js'
import {level,rock,even,stain,shade,unit,lengths,along,near,vn,steps,GRAN} from './estate.js'
const {round,floor}=Math

// ---------------------------------------------------------------- the landslide of June 1925
// A wall that held building spoil at Stubbs Road gave way shortly before midnight. The debris came down the slope behind, past the
// right side of the house, through the street wall, across the road and out on the racecourse (line, width and depth: SLIDE in site.js).
const FLOW=SLIDE,FLOWP=FLOW.map(f=>[f[0],f[1]]),FLOWS=lengths(FLOWP),FLOWL=FLOWS.at(-1)
const flowAt=s=>{let i=1;while(i<FLOW.length-1&&s>FLOWS[i])i++;const f=sat((s-FLOWS[i-1])/(FLOWS[i]-FLOWS[i-1]));return [mix(FLOW[i-1][2],FLOW[i][2],f),mix(FLOW[i-1][3],FLOW[i][3],f)]}
// Ground under the mud: along the back wall it lies as a ramp over the step.
const under=(x,y)=>{const z=level(x,y,0);let m=0;for(const d of [-2.2,-1.1,0,1.1,2.2])m+=level(x-d*.2,y+d,0);return max(z,m/5)}
const mudAt=(x,y)=>{const [d,s]=near(FLOWP,FLOWS,x,y),[w0,h]=flowAt(s),w=w0*(1+.4*(vn(s*.35,d<0?8:3)-.5)),e=abs(d)/w;return e>1.1?-.25:h*Math.sqrt(max(0,1-e*e*.83))*(.74+.52*vn(x*.9,y*.9))-.62*h*smooth(.72,1.1,e)-.2*smooth(.8,1.1,e)}
const RUN=`in vec4 aC,aM;uniform vec4 uRun; // x: how far the front has come, y: share cleared away
`,RUNV=`void displace(inout vec3 p,inout vec3 n){
 float f=uRun.x-aC.w;
 if(aM.w<.5){ // mud: swells as the front passes, with a steep lobed snout
  float g=smoothstep(-.5,2.2,f),g2=smoothstep(-.5,2.2,f-.4),lip=1.+(1.15+.35*sin(aC.w*2.1+aM.y*5.)*sin(uRun.x*1.7))*smoothstep(8.,1.,f)*smoothstep(0.,5.,uRun.z-uRun.x);
  p.y=aC.y+aM.z*lip*g*(1.-uRun.y)-.3*(1.-g)-.3*uRun.y;
  n=normalize(n+vec3(aM.x,0.,aM.y)*(g-g2)*aM.z*lip*3.4);
 }else{ // stones and trunks: carried along, turning over, then left lying
  float t=clamp((f+.6)/7.,0.,1.),e=1.-t*(2.-t),a=e*aM.w;vec2 d=normalize(aM.xz+1e-5);vec3 k=vec3(-d.y,0.,d.x),q=p-aC.xyz;float c=cos(a),s=sin(a);
  q=q*c+cross(k,q)*s+k*dot(k,q)*(1.-c);n=n*c+cross(k,n)*s+k*dot(k,n)*(1.-c);
  float gone=smoothstep(0.,.35,uRun.y*1.35-fract(aC.w*7.3));
  p=aC.xyz+q*smoothstep(0.,.05,t)*(1.-gone)-aM.xyz*e+vec3(0.,.25*sin(t*9.)*e,0.);
 }
}`
// Mud, boulders, broken trees and stones of the garden wall are one mesh with its own motion; run(k) moves it.
function slide25({engine,Kit,detail}){
 const k=new Kit({name:'landslide',seed:25,detail}),r=rng(25),Q=even(FLOWP,detail<.6?1.5:.8),n=Q.length,m=detail<.6?9:17,C=[],M=[]
 const tag=(c,v)=>{while(C.length<k.solid.n*4){C.push(...c);M.push(...v)}}
 const O=Array.from({length:m},(_,j)=>Q.map(([a,b],i)=>{const d=unit(Q[max(0,i-1)],Q[min(n-1,i+1)]),w=flowAt(i/(n-1)*FLOWL)[0]*(j/(m-1)*2-1)*1.28;return [a-d[1]*w,b+d[0]*w]}))
 const Z=O.map(R=>R.map(([x,y])=>[under(x,y),mudAt(x,y)])),P=(i,j)=>[...O[j][i],Z[j][i][0]+Z[j][i][1]],N=(i,j)=>{const a=P(max(0,i-1),j),b=P(min(n-1,i+1),j),c=P(i,max(0,j-1)),d=P(i,min(m-1,j+1)),u=[0,1,2].map(q=>b[q]-a[q]),v=[0,1,2].map(q=>d[q]-c[q]),o=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=hypot(...o)||1;return o.map(q=>q/l)}
 const mud=(i,j)=>shade(vn(i*.5,j*.7)>.55?'#6e4e2d':'#7d5833',.6+.62*vn(i*1.1+4,j*1.3))
 k.use('ground','#7a5835',()=>{for(let i=0;i<n-1;i++)for(let j=0;j<m-1;j++){const V=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]];k.face(V.map(q=>P(...q)),{normals:V.map(q=>N(...q))});stain(k,V.map(q=>mud(...q)));for(const [a,b] of V){const s=a/(n-1)*FLOWL,d=unit(Q[max(0,a-1)],Q[min(n-1,a+1)]);C.push(0,Z[b][a][0],0,s);M.push(d[0],-d[1],Z[b][a][1],0)}}})
 // loose things: where they come to rest, how far they were carried and how often they turned over
 const put=(s,o,far,fn)=>{const [x,y,dx,dy]=along(FLOWP,FLOWS,s),w=flowAt(s)[0]*o,a=x-dy*w,b=y+dx*w,z=under(a,b)+max(0,mudAt(a,b)),[p,q]=along(FLOWP,FLOWS,max(0,s-far)),t=s/FLOWL;fn(a,b,z);tag([a,z,-b,s],[a-p+dy*w*.5,(z-under(p,q))*.9,-(b-q)-dx*w*.5,1.5+r()*7*(1-t*.3)])}
 for(let i=0;i<60;i++){const q=r()<.2?r.range(.42,.8):r.range(.12,.36);put(FLOWL*(.14+.84*Math.pow(r(),.75)),(r()*2-1)*.9,r.range(4,9),(x,y,z)=>rock(k,x,y,z+q*.1,q*r.range(.9,1.3),q,q*r.range(.65,.9),700+i,q>.4?(detail<.6?2:3):detail>.6?2:1,.3))}
 for(let i=0;i<40;i++)put(FLOWL*r.range(.45,.86),(r()*2-1)*.95,r.range(3,7),(x,y,z)=>k.frame(x,y,z+.03,r()*360,()=>{const l=r.range(.4,.95),h=r.range(.25,.42),t=r.range(-.4,.4);k.use(i%5?'granite':'stucco',i%5?GRAN[i%7]:'#aaa292',()=>{const q=[[-l/2,-h/2],[l/2,-h/2],[l/2,h/2],[-l/2,h/2]],a=h*.36,A=q.map(([u,v])=>[u,v,a+u*t+v*.2]),B=q.map(([u,v])=>[u,v,-a+u*t+v*.2]);k.face(A);for(let j=0;j<4;j++){const e=(j+1)%4;k.face([B[j],B[e],A[e],A[j]])}})}))
 for(const [f,o,len,deg,tilt] of [[.3,.2,5.5,-60,.12],[.46,-.45,4.6,-20,.1],[.58,.35,6.2,-95,.1],[.7,-.3,3.8,12,.16],[.8,.25,4.6,-50,.07],[.88,-.2,3.4,-120,.1],[.2,-.3,4.8,-80,.16]])put(f*FLOWL,o,7,(x,y,z)=>k.frame(x,y,z+.12,deg,()=>{const p=t=>[t*len-len*.4,.12*sin(t*5+f*9),t*len*tilt]
  k.use('bark','#5a4632',()=>{for(let j=0;j<5;j++)k.tube([p(j/5),p((j+1)/5)],.16-.022*j,7);for(let j=0;j<7;j++){const a=j/7*2*PI,b=p(0);k.tube([[b[0]+.1,b[1],b[2]],[b[0]-.35,b[1]+cos(a)*.38,b[2]+sin(a)*.34],[b[0]-.62,b[1]+cos(a+.3)*.62,b[2]+sin(a+.3)*.5]],.042,5)}
   for(let j=0;j<7;j++){const t=.4+j*.09,b=p(t),a=j*2.1;k.tube([b,[b[0]+.5,b[1]+cos(a)*.7,b[2]+abs(sin(a))*.55],[b[0]+.95,b[1]+cos(a)*1.25,b[2]+abs(sin(a))*.9]],.034,5)}});k.use('ground','#6b4a2c',()=>k.lathe([[.34,-.1],[.3,.16],[0,.24]],-len*.4,.12*sin(f*9),-.05,8))}))
 const g=k.solid.geometry(),set=(q,A)=>g.setAttribute(q,new T.BufferAttribute(new Float32Array(A),4));set('aC',C);set('aM',M);g.computeBoundingSphere();g.boundingSphere.radius+=8
 const uRun=new T.Vector4(),mat=engine.material({name:'landslide',attributes:RUN,vertex:RUNV,uniforms:{uRun:U(uRun)}}),mesh=new T.Mesh(g,mat.main);mesh.name='landslide 1925';engine.add(mesh,mat,{cast:true,probe:false});mesh.visible=false
 return {tris:g.index.count/3,mesh,run(k,clear=0){mesh.visible=k>0&&clear<1;uRun.set(-1+k*(FLOWL+8),clear,FLOWL+7,0)}}
}
// ---------------------------------------------------------------- assembly
export function build(ctx){
 const {engine,Kit,detail}=ctx,mud=slide25({engine,Kit,detail})
 // The landslide follows the phase; the film may take it over until the phase moves on.
 let last=NaN,held=null,shown=''
 const storm=(k,c)=>{const q=k.toFixed(4)+c.toFixed(4);if(q!==shown){shown=q;mud.run(k,c)}},slide=k=>{held=sat(k);storm(held,0)}
 const update=s=>{const p=s.p;if(p===last)return;last=p;held=null;storm(p<.92?smooth(.655,.675,p):0,smooth(.78,.92,p))}
 update({p:0})
 return {name:'oldfront',tris:round(mud.tris),lights:[],anchors:{},update,slide,builds:[]}
}
