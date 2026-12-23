// The finished ground level everybody stands on: city terrain, pulled to the measured road levels around the hospital,
// with a level bench cut for every street so that carriageways run flat across their width.
// Inside the hospital lot the terraces belong to src/campus/site.js and estate.js.
import {sample} from './data.js'
import {ROADS,LOT,inside,edge} from '../campus/site.js'
import {sat,smooth,mix,max,min,hypot} from '../engine/util.js'
// Streets with panorama-measured levels, as chains of [x,y,z] so the levels between two points are filled in evenly.
const CHAINS=[
 [[-59,-186,.5],[-51,-138,.3],[-39,-108,.2],[-12,-86,.4],[8,-74,.7],[24,-65,.6],[45,-55,.6],[65,-56,.33],[80,-56,.13],[96,-56,0],[112,-56,-.05],[130,-56,-.05],[147,-55,-.03]], // before the temple .1 m lower than measured: the paving lies that much above the ground
 [[-8,-49,2.3],[3,-52,1.8],[14,-53,1.4],[24,-53.5,1.1],[45,-55,.6]],
 [[24,-65,.6],[13,-60,1.1],[-2,-55,2],[-16,-49,2.6],[-33,-45.5,3.3],[-52,-44,4.1],[-72,-42,4.8],[-82,-41,5.1],[-102,-39,5.8],[-122,-35,6.7],[-137,-34,7.4],[-161,-25,8.6]],
 [[-137,-34,7.4],[-140,-12,8.3],[-146,-4,8.8]],[[-52,-44,4.1],[-48,-35,4]]
]
export const HALF=360,STEP=2
export function buildGround(city){
 const n=HALF*2/STEP+1,h=new Float32Array(n*n),near=(x,y)=>sample(city.near,x,y)
 // 1. Smooth correction field through the measured levels (kernels that fade to nothing at R metres, solved once)
 const pts=ROADS.map(p=>[...p]);for(const c of CHAINS)for(let i=1;i<c.length;i++){const a=c[i-1],b=c[i],m=Math.ceil(hypot(b[0]-a[0],b[1]-a[1])/14);for(let k=1;k<m;k++)pts.push([0,1,2].map(q=>mix(a[q],b[q],k/m)))}
 const R=78,W=d=>{const q=1-d/R;return q<=0?0:q*q*q*q*(4*d/R+1)},K=(a,b)=>W(hypot(a[0]-b[0],a[1]-b[1])),m=pts.length,A=pts.map((p,i)=>{const r=new Float64Array(m+1);for(let j=0;j<m;j++)r[j]=K(p,pts[j]);r[i]+=.004;r[m]=p[2]-near(p[0],p[1]);return r})
 for(let i=0;i<m;i++){let q=i;for(let j=i+1;j<m;j++)if(Math.abs(A[j][i])>Math.abs(A[q][i]))q=j;[A[i],A[q]]=[A[q],A[i]];for(let j=i+1;j<m;j++){const f=A[j][i]/A[i][i];if(f)for(let k=i;k<=m;k++)A[j][k]-=f*A[i][k]}}
 const w=new Float64Array(m);for(let i=m-1;i>=0;i--){let s=A[i][m];for(let j=i+1;j<m;j++)s-=A[i][j]*w[j];w[i]=s/A[i][i]}
 const base=(x,y)=>{let z=near(x,y);if(x>-260&&x<250&&y>-290&&y<110)for(let i=0;i<m;i++){const dx=x-pts[i][0],dy=y-pts[i][1],d=dx*dx+dy*dy;if(d<R*R)z+=w[i]*W(Math.sqrt(d))}return z}
 for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k++)h[k]=base(i*STEP-HALF,j*STEP-HALF)
 // 2. Street benches. Each street follows its own smoothed centre line and is level from side to side.
 const sum=new Float32Array(n*n),val=new Float32Array(n*n),full=new Float32Array(n*n),lines=[]
 for(const r of city.roads){
  if(r.level||r.cls>4)continue;const P=r.pts,c=P.length/2;let hit=false;for(let i=0;i<c;i++)if(Math.abs(P[i*2])<HALF&&Math.abs(P[i*2+1])<HALF){hit=true;break}if(!hit)continue
  let z=Float32Array.from({length:c},(_,i)=>base(P[i*2],P[i*2+1]));for(let t=0;t<2;t++)z=z.map((v,i)=>i&&i<c-1?(z[i-1]+2*v+z[i+1])/4:v)
  const path=r.cls===4,flat=path?r.w/2+.3:r.w/2+2.4,ease=path?1.6:5;lines.push({cls:r.cls,name:r.name,w:r.w,pts:P,z})
  for(let s=0;s<c-1;s++){
   const ax=P[s*2],ay=P[s*2+1],dx=P[s*2+2]-ax,dy=P[s*2+3]-ay,L=dx*dx+dy*dy||1,q=flat+ease,x0=max(0,Math.ceil((min(ax,ax+dx)-q+HALF)/STEP)),x1=min(n-1,Math.floor((max(ax,ax+dx)+q+HALF)/STEP)),y0=max(0,Math.ceil((min(ay,ay+dy)-q+HALF)/STEP)),y1=min(n-1,Math.floor((max(ay,ay+dy)+q+HALF)/STEP))
   for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){const x=i*STEP-HALF,y=j*STEP-HALF,t=sat(((x-ax)*dx+(y-ay)*dy)/L),d=hypot(x-ax-dx*t,y-ay-dy*t);if(d>q)continue;const k=1-smooth(flat,q,d),o=(path?.15:1)*k/(d+.7),g=j*n+i;sum[g]+=o;val[g]+=o*mix(z[s],z[s+1],t);if(k>full[g])full[g]=k}
  }
 }
 for(let k=0;k<n*n;k++)if(sum[k]){const x=k%n*STEP-HALF,y=(k/n|0)*STEP-HALF;h[k]=mix(h[k],val[k]/sum[k],full[k]*(inside(LOT,x,y)?1-smooth(0,3,edge(LOT,x,y)):1))}
 // 3. Meet the city grid at the rim
 for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k++){const x=i*STEP-HALF,y=j*STEP-HALF,e=smooth(HALF-24,HALF-2,max(Math.abs(x),Math.abs(y)));if(e)h[k]=mix(h[k],near(x,y),e)}
 const grid={nx:n,ny:n,x0:-HALF,y0:-HALF,step:STEP,h},E=HALF-STEP*1.01
 return {grid,lines,height:(x,y)=>Math.abs(x)<E&&Math.abs(y)<E?sample(grid,x,y):city.height(x,y)}
}
