// Flying and walking, tried on a made-up street without a browser: flat ground, a house ten metres tall from y = 10 to 20, a kerb at x = 5.
import assert from 'node:assert/strict'
import {Rig} from '../src/rig.js'
const house=(x,y)=>y>10&&y<20&&Math.abs(x)<8,street={
 ground:{height:()=>0},roof:x=>x>5?.15:0,solid:(x,y)=>house(x,y)?10:x>5?.15:0,passable:(x,y)=>!house(x,y)}
const canvas={addEventListener(){},classList:{add(){},remove(){}}}
function start(kind,x,y,z=1.66){const r=new Rig(canvas,street,()=>{});r.now=[x,y,z,270,0,0,62];r.goal=r.now.slice();r.take(kind,{cut:true});r.now[3]=r.goal[3]=270;return r} // 270: looking toward +y
const hold=(r,s,...keys)=>{keys.forEach(k=>r.keys.add(k));for(let i=0;i<s*60;i++)r.steer(0,1/60);r.keys.clear();return r.now}
const rest=r=>hold(r,1.5) // let it glide to a stop
const near=(a,b,d,what)=>assert(Math.abs(a-b)<=d,what+': '+a.toFixed(2)+' instead of '+b)

let r=start('fly',0,0,20),n
hold(r,1,'Space');assert(r.now[2]>27,'space does not rise');near(r.now[1],0,.01,'space drifts')
n=rest(r)[2];hold(r,1,'ControlLeft');assert(r.now[2]<n-7,'ctrl does not sink');n=rest(r)[2];hold(r,1,'KeyC');assert(r.now[2]<n-7,'C does not sink')
hold(r,8,'ControlLeft');near(r.now[2],.6,.01,'flying through the ground')
r=start('fly',0,0,5);hold(r,3,'KeyW');assert(r.now[1]>8&&r.now[1]<=10,'flying into the house: '+r.now[1])
r=start('fly',0,0,15);hold(r,.9,'KeyW');rest(r);hold(r,6,'ControlLeft');assert(house(r.now[0],r.now[1]),'not above the house');near(r.now[2],10.6,.01,'not held by the roof')
r=start('fly',0,0,20);hold(r,1,'KeyD');const right=r.now[0];r=start('fly',0,0,20);hold(r,1,'KeyA');assert(right*r.now[0]<0,'A and D go the same way')
r=start('fly',0,0,20);hold(r,1,'KeyW');const slow=r.now[1];r=start('fly',0,0,20);hold(r,1,'KeyW','ShiftLeft');assert(r.now[1]>slow*2.5,'shift does not hurry')

r=start('walk',0,0);hold(r,2,'KeyW');assert(r.now[1]>3.5&&r.now[1]<4.7,'walking pace');near(r.now[2],1.66,.01,'eye level')
hold(r,20,'KeyW','ShiftLeft');assert(r.now[1]>9&&r.now[1]<=10,'walking into the house: '+r.now[1])
r=start('walk',0,0);hold(r,.25,'Space');assert(r.now[2]>1.9,'no jump');hold(r,1.2);near(r.now[2],1.66,.02,'no landing')
r=start('walk',4,0);r.now[3]=r.goal[3]=180;hold(r,2,'KeyW');assert(r.now[0]>5.5,'stopped by a kerb');near(r.now[2],1.81,.02,'not on the pavement')
console.log('Flying and walking: passed')
