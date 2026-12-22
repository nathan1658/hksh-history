// Curves for camera moves, light and focus. Everything is a pure function of time, so the film can be scrubbed.
import {sat,mix,sin,cos,PI} from '../engine/util.js'
const arr=Array.isArray
// A smooth curve through [u, value] keys (numbers or lists of numbers). The speed follows the spacing of the keys;
// the ends run on in a straight line, because a shot starts and stops while the camera is already moving.
export function curve(keys){
 if(keys.length===1)return ()=>keys[0][1]
 const n=keys.length,U=keys.map(k=>k[0]),V=keys.map(k=>arr(k[1])?k[1]:[k[1]]),d=V[0].length,list=arr(keys[0][1]),M=V.map(()=>new Array(d).fill(0)),slope=(i,j)=>(V[i+1][j]-V[i][j])/(U[i+1]-U[i])
 for(let j=0;j<d;j++){
  for(let i=1;i<n-1;i++){const h0=U[i]-U[i-1],h1=U[i+1]-U[i];M[i][j]=(slope(i-1,j)*h1+slope(i,j)*h0)/(h0+h1)}
  if(n===2)M[0][j]=M[1][j]=slope(0,j);else{M[0][j]=1.5*slope(0,j)-.5*M[1][j];M[n-1][j]=1.5*slope(n-2,j)-.5*M[n-2][j]}
 }
 const out=new Array(d)
 return u=>{
  if(u<=U[0]){for(let j=0;j<d;j++)out[j]=V[0][j]+M[0][j]*(u-U[0])}
  else if(u>=U[n-1]){for(let j=0;j<d;j++)out[j]=V[n-1][j]+M[n-1][j]*(u-U[n-1])}
  else{let i=0;while(u>U[i+1])i++;const h=U[i+1]-U[i],t=(u-U[i])/h,a=t*t,b=a*t
   for(let j=0;j<d;j++)out[j]=(2*b-3*a+1)*V[i][j]+(b-2*a+t)*h*M[i][j]+(3*a-2*b)*V[i+1][j]+(b-a)*h*M[i+1][j]}
  return list?out:out[0]
 }
}
// The same keys without overshoot: straight runs with soft corners. For light, focus and progress.
export function steps(keys,soft=true){
 const n=keys.length
 return u=>{
  if(u<=keys[0][0])return keys[0][1];if(u>=keys[n-1][0])return keys[n-1][1]
  let i=0;while(u>keys[i+1][0])i++;let t=(u-keys[i][0])/(keys[i+1][0]-keys[i][0]);if(soft)t=t*t*(3-2*t)
  const a=keys[i][1],b=keys[i+1][1];return arr(a)?a.map((x,j)=>mix(x,b[j],t)):mix(a,b,t)
 }
}
// Weight at the start and end of a move: the share of the time spent getting up to speed and braking.
export const weight=(a=0,b=0)=>{
 const v=1/(1-(a+b)/2),r=x=>x*x*x-x*x*x*x/2
 return u=>{u=sat(u);return u<a?v*a*r(u/a):u>1-b?1-v*b*r((1-u)/b):v*(u-a/2)}
}
// Free flight: rows of [u, x,y,z, aim x,y,z, focal length in mm (full frame)]
export const fly=rows=>{const f=curve(rows.map(([u,...v])=>[u,v]));return u=>f(u)}
// Flight round a point: rows of [u, bearing in degrees, distance, z, aim x,y,z, mm].
// Bearing 0 looks from the temple side, 90 from the hill, 180 from Shan Kwong Road, 270 from the racecourse.
export const orbit=(cx,cy,rows)=>{
 const f=curve(rows.map(([u,...v])=>[u,v])),o=new Array(7)
 return u=>{const v=f(u),a=v[0]*PI/180;o[0]=cx+v[1]*cos(a);o[1]=cy+v[1]*sin(a);o[2]=v[2];o[3]=v[3];o[4]=v[4];o[5]=v[5];o[6]=v[6];return o}
}
// Slow, never repeating drift, about -1 to 1.
export const drift=(t,k)=>(sin(t*.71*k+k*3.1)+sin(t*1.13*k+k*7.7)*.6+sin(t*1.93*k+k*1.3)*.35)/1.95
