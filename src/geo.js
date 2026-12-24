import {roads,houses,parks,route,site} from './map.json'
export const geo={roads,houses,parks,route,site}
export const clip=x=>Math.min(1,Math.max(0,x)),lerp=(x,y,t)=>x+(y-x)*t,ss=(a,b,x)=>{const r=clip((x-a)/(b-a));return r*r*(3-2*r)}
