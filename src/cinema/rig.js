// Temporary works, lattice hoist, material stacks and animated assembly at the leading edge.
// These are interpretative construction props. All dimensions are in metres in HKSH site space.
import {T,V,ss,Batch,cos,sin,PI} from '../geo.js'
export function lifting(scene,jib,deck,crane){
 const rig=new Batch(),beam=new Batch(),team=[],stack=new Batch()
 for(let s of [-1,1]){
  rig.box(0,s*.75,0,2.38,.19,.59,0xce8d42)
  for(let k=0;k<2;k++)rig.beam([s*.52,0,-.31],[s*1.02,s*.55,-.24],.046,0x3b4040)
  beam.box(0,0,-3.61+s*.31,7.21,.34,.076,0x8f6d57)
  beam.beam([s*2.73,0,-3.31],[0,0,0],.019,0x373833)
  for(let i=0;i<3;i++)beam.box(s*(2.63+i*.083),0,-3.61,.046,.29,.55,0x6b5550)
 }
 beam.box(0,0,-3.61,7.21,.064,.61,0xa27f68)
 beam.box(0,0,-.23,.61,.35,.51,0xe3a93c)
 for(let f of [-1,0,1])beam.box(f*.208,0,-.22,.078,.363,.467,0x3c3b38)
 const line=new Batch()
 for(let s of [-1,1])line.beam([s*.217,0,0],[s*.217,0,-1],.028,0x24292d)
 const trolley=rig.put(jib),ropes=line.put(trolley),payload=beam.put(trolley)
 for(let j=0;j<9;j++){
  stack.box(-8,2.16+j*.37,.44,11,.35,.62,0x855f49)
  stack.box(-8,2.16+j*.37,.77,11,.383,.045,0xa97e5e)
  stack.box(9.4,j*.36,.22,7,.34,.24,0xb7afa0)
 }
 for(let i=0;i<47;i++)stack.box(-14+i*.27,-3.2,.136,.109,4,.135,0xb5a896)
 for(let s of [-1,1]){
  for(let i=0;i<9;i++){
   stack.box(6.3+i*1.27,s*7.71,.24,1.23,1.11,.41,0xa08051)
   stack.box(6.3+i*1.27,s*7.71,.43,1.27,.1,.042,0xc99748)
  }
 }
 stack.put(deck)
 for(let i=0;i<13;i++){
  const workers=new Batch()
  const x=15.1*sin(3.07*i+.41)+2.1*cos(.46*i),y=7.8*sin(i*1.22)
  const suit=i%3?0xc56b22:0xeeee79
  workers.ball(x,y,1.575,.125,.117,.144,0x9c6e4e)
  workers.ball(x,y,1.706,.158,.137,.096,i%2?0xe3c141:0xf3f3e5)
  workers.cyl(x,y,1.633,.172,.039,i%2?0xeac92e:0xfafafa)
  workers.cyl(x,y,1.162,.181,.596,suit)
  workers.cyl(x,y,1.009,.185,.049,0xebe5b2)
  for(let s of [-1,1]){
   workers.beam([x+s*.144,y,1.348],[x+s*.242,y-.15,.81],.067,0x36526b)
   workers.beam([x+s*.099,y,.88],[x+s*.124,y+.11*s,.053],.085,0x303c48)
  }
  team.push(workers.put(deck))
 }
 const extra=new Batch()
 for(let j=0;j<4;j++){
  extra.beam([-17,0,3],[0,0,12.9-j*.27],.051,0x484b47)
  extra.beam([31+j*2,0,3],[0,0,12.9-j*.27],.041,0x525656)
 }
 for(let i=-17;i<=42;i++){
  extra.box(i,-1,3.53,.044,.044,.95,0xe4b662)
  extra.box(i,1,3.53,.044,.044,.95,0xe4b662)
 }
 for(let j of [-1,1])extra.box(12,j,4.01,60.4,.037,.063,0xe9b455)
 extra.put(jib)
 return (p,t)=>{
  for(let i=0;i<team.length;i++){
   team[i].position.x=1.9*sin(i*1.07+t*.73)
   team[i].position.z=.743*cos(i+t*.6)
   team[i].position.y=-.063*Math.abs(sin(t*1.2+i))
  }
  const lift=.5-.5*cos(t*.504)
  const drop=4.46+lift*6.5
  trolley.position.x=24+8.4*cos(t*.347)
  trolley.position.y=.71
  ropes.scale.y=drop
  payload.position.y=-drop
  payload.rotation.y=-.268+.24*sin(t*.65)
  payload.rotation.x=.052*cos(t*1.05)
  const set=ss(5.245,5.328,p)*(1-ss(6.13,6.26,p))
  payload.visible=ropes.visible=trolley.visible=set>.4
 }
}
