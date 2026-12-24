// 《山村道二號》 No. 2 Village Road. The whole film as data: 280 seconds, 60 beats a minute, cuts on four-second bars.
// Site metres (x along the street toward the temple, y uphill, z up). Camera rows: [u, position, aim, focal length in mm].
// Every period is lit as one part of a day, so that a hundred years pass from first light to night.
// Hills stand east and west of the valley. On the longest day the sun reaches the hospital from 6.4 to 18.7 hours, in late September from 7 to 17.2.
import {mix,smooth,sin,PI,exp} from '../engine/util.js'
import {fly,orbit,steps,drift} from './path.js'
import {garden} from '../campus/site.js'
import {Kit} from '../engine/kit.js'
// Years that pass in a steady run, with a small push on every beat.
const run=(a,b,push=.55,beat=1)=>(u,t,d)=>mix(a,b,u)+(b-a)*push*beat/d*sin(2*PI*t/beat)/(2*PI)*smooth(0,.08,u)*(1-smooth(.92,1,u))
const at=(u,v,z)=>[...garden(u,v),z]
const flicker=(t,k=1)=>1-.12*k+.12*k*(sin(t*11.3)*.5+sin(t*17.9+1)*.3+sin(t*5.1+2)*.2)
// Lightning: a sharp stroke, a gap, then two weaker ones.
const stroke=x=>x<0?0:exp(-x*16)+.75*exp(-Math.abs(x-.16)*30)+.5*exp(-Math.abs(x-.34)*18)
const LAMP=[1,.55,.2]
// A stroke is a light of its own: it comes from one side, draws hard shadows and hides nothing. The haze takes only a little of it.
// Rows of [second, power, where it stands: along the house front, out from it, up, 1 for a distant one that glows and dies slowly].
// Never more than three flashes in one second.
const sheet=x=>x<0?0:smooth(0,.06,x)*exp(-x*3.4)*(1-.14*sin(x*31))
function bolt(stage,x,rows,gain=1){
 let k=0,d;for(const [t,p,...q] of rows){const v=(q[3]?sheet:stroke)(x-t)*p*gain;if(v>k){k=v;d=q}}
 stage.engine.state.key=k>.02?{dir:{x:.687*d[0]+.7266*d[1],y:d[2],z:.687*d[1]-.7266*d[0]},color:{r:1.35*k,g:1.62*k,b:2.1*k}}:null;return k
}
const dark=stage=>{stage.engine.state.key=null}
const STORM=[[1.2,.22,.6,.5,.6,1],[3,1.25,-.75,.55,.5],[4.25,.8,-.5,.55,.75,1],[5.2,.95,-.15,-.3,.95,1],[6.1,.8,-.6,.5,.6,1],[7,.8,-.1,-.25,.95,1],[7.9,1.35,-.3,.8,.5]]
// The mud: down the slope behind the houses, 17 m a second past them, and over the wall into the street
const SLIP=steps([[2.6,0],[3.2,.05],[6.8,.75],[7.6,.9],[8,.96]],false),slide=(stage,k)=>{for(const n of ['oldfront','terrain'])stage.part(n)?.slide?.(k)}
// Film stock of the first ten years: warm sun, cool shade, and no red glow round everything pale, which turns daylight brown.
const MORNING={halation:.03,contrast:1.36,saturation:1.03,lift:[-.008,.01,.05],gamma:[1.045,1,.94],colour:[1.03,1,.96],vignette:.3,ev:.72}
// Night over the valley: seen from the racecourse the moon stands on the left, a little behind the houses, and draws edges; the windows are the warm part, the streets are still wet.
const NIGHT={day:300,night:1,sky:.25,lamps:1.4,moon:3,moonAz:2.3,moonEl:.62,wet:.6,puddles:.35,temperature:-.05}
const FORENOON={...MORNING,temperature:-.16,colour:[1.012,1,.988]} // the sun stands higher over the Central Block, and white is white
const FAR={air:.00016,fogTint:[.78,.97,1.18]} // from the 1950s on the air over the city is no longer clear: the far hills fade into blue
const REOPEN=steps([[0,-.4],[3.2,0],[4.2,1],[5.2,.8],[8,.85]]) // the lens follows the light: a dark house, blue dawn, sun
export const FILM={
 length:280,bpm:60,title:'山村道二號',
 base:{grain:.02,vignette:.36,halation:.16,bloom:.065,contrast:1.2,saturation:1.14,balance:.85,ev:.42,flare:.8,streak:.05,shutter:.5},
 fade:steps([[0,0],[3.2,1],[63.6,1],[64.1,0],[64.9,0],[67.5,1],[275,1],[279,0],[280,0]]),
 shots:[
  {name:'mist',near:3,t:[0,20],p:0,grip:'drone',stop:11,speed:1,clouds:14,
   cam:fly([[0,760,-330,176, 30,-62,104, 27],[.35,452,-226,100, -26,-27,68, 28],[.7,226,-143,44, -29,-10,40, 29],[1,118,-97,19, -23,-18,23, 31]]),
   // The mist lies on the turf no higher than the trees; the first sun comes down the hillside and reaches the house with the title.
   look:{...MORNING,hour:5.8,day:172,cover:.3,cirrus:.45,cloudBase:1.6,haze:1.5,fog:.02,fall:.07,fogBase:-3,ambient:.8,shaft:1.3,forward:.78,contrast:1.16,saturation:.98,lit:.3,lamps:.5,night:.72,wind:.12},
   to:{hour:6.8,cirrus:.7,fog:.0055,fall:.085,ambient:.5,contrast:1.36,saturation:1.03,night:0,lamps:0,lit:.1},
   grade(L,u){const k=smooth(.3,.72,u);L.ev=mix(1.75,.78,k);L.temperature=mix(-.75,.1,smooth(.2,.6,u))}},
  // ---- 1922
  // From the street gate over the wall and the palms of the lower garden, up to the lanterns and the house behind its lawns.
  {name:'gate',near:.5,t:[20,28],p:u=>.05*smooth(.3,.92,u),grip:'crane',stop:5.6,cam:fly([[0,35.5,-61.5,2.5, 22,-44,5.2, 28],[.45,29.5,-53.5,7.6, 9,-29,10.2, 28],[1,19,-43.5,12.6, -15,-20,14.4, 33]]),
   look:{...MORNING,hour:7.4,day:172,cover:.3,cirrus:.6,haze:1.4,fog:.0026,fall:.07,shaft:1.35,forward:.7,ev:.82,temperature:.1,night:0,lit:.22,wind:.16,wet:.12},to:{hour:7.7,fog:.0016}},
  {name:'fountain',near:.55,t:[28,36],p:.05,grip:'dolly',stop:3.2,cam:fly([[0,...at(17.6,18.8,10.7), ...at(10.4,11.4,8.6), 28],[.45,...at(16.9,19.9,10.4), ...at(8.4,7.4,10.3), 28],[1,...at(15.4,21.4,10.2), ...at(7.9,3.4,11.9), 28]]),focus:steps([[0,8.6],[.4,9.5],[.8,16.5],[1,18]]),
   look:{...MORNING,hour:8.25,day:172,cover:.3,cirrus:.5,haze:1.3,fog:.0012,fall:.06,shaft:1.2,ev:.8,temperature:.1,night:0,wind:.16,wet:.08},to:{hour:8.4}}, // the sun has climbed over the wood and reaches the lawn
  {name:'verandah',near:.75,t:[36,44],p:.05,grip:'crane',stop:3.2,cam:fly([[0,...at(15.5,7.6,10.3), ...at(4.5,.4,11.6), 32],[.55,...at(13.4,9.6,13.4), ...at(5.4,.2,13.6), 32],[1,...at(11.4,13.6,18.6), ...at(7,-3,15.6), 32]]),
   look:{...MORNING,hour:7,day:172,cover:.32,cirrus:.5,haze:1.3,fog:.0008,fall:.05,ambient:.38,ev:.95,temperature:.1,night:0,wind:.2}},
  {name:'valley 1922',near:3,t:[44,52],p:.05,grip:'drone',stop:11,cam:fly([[0,-33,14,33, -10,-37,9, 26],[.5,-38,38,52, 70,-142,30, 24],[1,-44,60,74, 250,-384,62, 24]]),
   look:{...MORNING,hour:7.2,day:172,cover:.36,cirrus:.5,haze:1.2,fog:.0005,fall:.02,fogBase:-3,shaft:1.2,ev:.7,temperature:.05,night:0,wind:.25},to:{hour:7.5}},
  // ---- June 1925: the hillside comes down. October 1926: the patients come back.
  {name:'storm',near:.5,t:[52,60],p:.68,grip:'hand',unrest:1.6,stop:4,
   // The lamp in the upper arch; at the stroke the lens swings to the slope beyond the second house; the mud comes down past it, over the garden and
   // through the parapet of the terrace. The trees that stood in its way are gone before the lens gets there: nobody sees them fall.
   cam:(f=>(u,x)=>{const v=f(u),k=smooth(3.05,3.5,x)*(1-.4*smooth(7.4,8,x));for(let i=0;i<3;i++)v[3+i]+=drift(x*9,1.1+i*.6)*.34*k;v[2]+=drift(x*8,1.7)*.035*k;return v})(
    fly([[0,-1.4,-33.6,10.2, -16,-21,15.2, 31],[.36,-1.2,-33.2,10.2, -15.2,-20.6,14.9, 30],[.52,-1.2,-33.4,10.2, 3.2,-9,12.2, 24],[.72,-1.6,-33.8,10.2, 8,-15,11.2, 24],[.87,-2,-34.2,10.1, 12,-24,10.3, 24],[1,-2.4,-34.6,10, 15,-29,9.7, 24]])),
   look:{hour:5.2,day:166,cover:1,cloudBase:.55,cloudThick:2.4,cirrus:0,haze:2.4,fog:.0022,fall:.012,ambient:.4,shaft:.5,night:.8,moon:3,moonAz:5.2,moonEl:.9,lit:.1,lamps:0,emit:0,wet:1,rain:1,puddles:.9,wind:1.7,ev:-.85,saturation:1,temperature:-.62,contrast:1.34,lift:[0,.003,.014],halation:.1},
   grade(L,u,x){L.flash=.025+.02*smooth(3.4,4.2,x)+.03*(stroke(x-3)+stroke(x-7.9)); // a trace of it always, or the rain would not show
    L.ev+=.68*smooth(3.4,4.2,x)},
   fx(stage,u,x){slide(stage,SLIP(x));bolt(stage,x,STORM,2.6);lamp(stage,1.5,x)},leave(stage){slide(stage,1);dark(stage)}},
  {name:'last lamp',near:1,t:[60,64],p:.68,grip:'hand',unrest:1.1,stop:1.8,cam:fly([[0,...at(15.4,14.4,10.8), ...at(9.9,-1,16.7), 50],[1,...at(15,13.2,10.8), ...at(9.9,-1,16.8), 54]]),
   look:{hour:5.2,day:166,cover:1,cloudBase:.55,cloudThick:2.4,cirrus:0,haze:2.2,fog:.0024,fall:.012,ambient:.4,shaft:.4,night:.9,moon:3,moonAz:5.2,moonEl:.9,lit:0,lamps:0,emit:0,wet:1,rain:1,puddles:1,wind:1.7,ev:.1,saturation:.95,temperature:-.4,contrast:1.24,lift:[0,.003,.012]},
   grade(L,u,x){L.flash=.02+.03*sheet(x);L.ev=mix(.1,-1.3,smooth(3.3,3.5,x))},fx(stage,u,x){slide(stage,1);bolt(stage,x,[[0,.95,-.62,.62,.55,1]]); // the last stroke of the storm dies away over the lamp
    lamp(stage,x<3.3?1:x<3.42?.3:0,x)},leave:dark},
  // The same picture again, sixteen months later: the lamp comes on, and the camera draws back to the whole house.
  {name:'reopening',near:1,t:[64,72],p:.965,grip:'crane',stop:2.6,cam:fly([[0,...at(15,13.2,10.8), ...at(9.9,-1,16.8), 54],[.4,...at(15.2,16,11), ...at(9.7,-1,16), 46],[1,...at(14.4,25.5,11.8), ...at(8.7,0,13.9), 28]]),
   look:{...MORNING,hour:5.25,day:172,cover:.6,cirrus:.4,haze:1.5,fog:.0026,fall:.05,shaft:1.5,night:.9,lamps:0,lit:0,moonAz:5.2,moonEl:.9,wet:1,puddles:.75,wind:.2,temperature:-.4,contrast:1.24,lift:[-.002,.006,.022],bloom:.09,halation:.1},to:{hour:7.05,cover:.3,fog:.0014,night:0,lit:.1,lift:MORNING.lift,temperature:.1,contrast:1.36,bloom:.065,halation:.04},turn:u=>smooth(.16,.94,u),
   grade(L,u,x){L.ev=REOPEN(x);L.moon=2*(1-smooth(5.28,5.5,L.hour));L.emit=smooth(2.4,3.6,x)*(1-smooth(5,6.6,x))},fx(stage,u,x){lamp(stage,smooth(.9,1.6,x),x);const e=stage.engine,k=smooth(4.74,6.6,x),c=e.atmo.sunColor;if(x>2.9&&k<1)e.state.key={dir:e.state.sun,color:{r:c.r*k,g:c.g*k,b:c.b*k}}}}, // the others follow, and go out again as the day comes. The sun clears the ridge at 4.8 s: there it only begins
  // ---- 1931-32: the Central Block goes up behind bamboo
  {name:'central rises',near:3,t:[72,84],p:run(1.40,1.80),grip:'drone',stop:9,speed:6,clouds:70,cam:fly([[0,-34,-56,19, 4,-24,13, 26],[.5,-36,-52,24, 6,-23,17, 26],[1,-38,-47,30, 8,-22,20, 26]]),
   look:{...FORENOON,hour:7,day:150,cover:.42,cirrus:.4,haze:1.2,fog:.0004,fall:.03,wind:.3},to:{hour:11.2},turn:u=>u},
  {name:'scaffold',near:.6,t:[84,92],p:run(1.80,1.965),grip:'crane',stop:5,speed:3,clouds:50,cam:fly([[0,3.6,-19.2,11.2, 13,-34,12, 24],[1,2.6,-20.4,19.6, 13,-34,18, 24]]),
   look:{...FORENOON,hour:8.4,day:150,cover:.38,cirrus:.4,haze:1.2,fog:.0004,fall:.03,wind:.3},to:{hour:10.2},turn:u=>u},
  // The photograph of the opening day, taken from where the plate camera stood. At the click of its shutter it turns into the day itself, and we rise away over the photographer.
  {name:'opening 1932',near:.5,t:[92,100],p:2,grip:'crane',stop:6.5,cam:fly([[0,5.84,-22.07,8.82, 13.5,-18.24,9.45, 20],[.125,5.8,-22.09,8.83, 13.5,-18.24,9.45, 20],[.25,4.2,-22.9,9.85, 13.4,-18.3,9.2, 21.5],[.45,-2,-26.1,11.3, 12.6,-18.7,8.9, 23.5],[.7,-8.2,-36.5,15.6, 10.5,-19.6,12.4, 24],[1,-12,-54,21, 4.5,-20.4,19.5, 24]]),
   look:{...FORENOON,hour:9.6,day:138,cover:.36,cirrus:.5,haze:1.2,fog:.0004,fall:.03,wind:.25},
   // the plate: soft light under a veiled sun, gentle tones, bright whites that bleed a little; sun and colour return together
   grade(L,u,x){const k=smooth(1.05,2.9,x);L.mono=1-k;L.grain=mix(.045,.02,k);L.contrast=mix(1.5,FORENOON.contrast,k);L.vignette=mix(.55,FORENOON.vignette,k);L.haze=mix(9,1.2,k);L.bloom*=mix(2.2,1,k);L.sharpen*=k;L.ev+=1.2*(1-k);if(x>1)L.ev+=.35*exp(-(x-1)*5)+.24*smooth(1.6,2.8,x)*(1-smooth(4.6,6.6,x))}},
  // ---- 1941-45: darkness, and one window
  {name:'occupation',near:.9,t:[100,116],p:u=>mix(2.215,2.25,u),grip:'dolly',stop:4,cam:fly([[0,-3,-85,6.5, 8,-24,17.5, 30],[.5,-9,-57,13.5, 12.4,-22.2,18.2, 38],[1,.5,-31,18.2, 14.4,-21.6,18.3, 56]]),
   look:{hour:21.5,day:355,cover:.72,cloudBase:.9,cirrus:.2,haze:2.4,fog:.0034,fall:.02,ambient:.35,shaft:1,night:1,emit:0,lamps:0,lit:0,sky:.05,moon:3,moonAz:2.95,moonEl:.6,stars:.35,ev:.5,saturation:.95,temperature:-.4,contrast:1.14,vignette:.5,wind:.25},to:{ev:.08},
   traffic:0,fx(stage,u,x){vigil(stage,1,x)},leave:stage=>vigil(stage,0)},
  // ---- 1953-56: peace
  {name:'tram',near:.75,t:[116,124],p:2.655,grip:'dolly',stop:3.4,focus:steps([[0,27],[.3,17],[.55,6.6],[.7,6.6],[.84,24],[1,26]]),traffic:.6,tram:{time:116,offset:76},cam:fly([[0,26,-71.2,2.3, 1.02,-72.07,4.05, 30],[.1875,27.03,-70.9,2.34, 2.03,-70.9,4.09, 29.5],[.3125,27.72,-70.7,2.36, 3.46,-64.65,4.37, 28.6],[.4375,28.41,-70.5,2.39, 11.68,-51.92,5.02, 27.4],[.5625,29.09,-70.3,2.41, 24.32,-45.76,6.1, 26.2],[.6875,29.78,-70.1,2.44, 29.78,-45.1,7.3, 25.2],[1,31.5,-69.6,2.5, 33.68,-44.7,8.92, 24]]),
   look:{hour:8.1,day:150,cover:.34,cirrus:.5,haze:1.2,...FAR,veil:.08,fog:.0004,fall:.03,temperature:.056,saturation:1.18,wind:.3}},
  {name:'south wing rises',near:3,t:[124,136],p:run(2.68,2.975),grip:'drone',stop:9,speed:6,clouds:70,traffic:.7,cam:fly([[0,78,-70,30, 46,-28,8, 28],[.5,66,-92,22, 43,-30,17.5, 26],[1,52,-105,10, 40,-31,22, 25]]),
   look:{hour:6.27,day:150,cover:.42,cirrus:.4,haze:1.2,fog:.0004,fall:.03,temperature:.032,saturation:1.18,wind:.3},to:{hour:9.92},turn:u=>u-.035*(1-Math.exp(-20*u))}, // slowly at first: the shadow of the houses opposite leaves the empty terrace before the work begins
  {name:'balconies 1956',near:.9,t:[136,144],p:3,grip:'drone',stop:7,cam:fly([[0,22,-51,18.6, 38,-37.6,18.8, 30],[1,-3.4,-62.8,15.8, 34,-31,20.4, 26]]),
   look:{hour:8.6,day:290,cover:.35,cirrus:.5,haze:1.2,...FAR,veil:.09,fog:.0004,fall:.03,temperature:.048,saturation:1.16,wind:.3}},
  // ---- 1956-93: the city closes in, Phase One
  {name:'city grows',near:3,t:[144,152],p:run(3,3.62,.8,1),grip:'drone',stop:14,speed:8,clouds:150,traffic:.8,cam:fly([[0,46,-26,56, -10,-300,34, 24],[1,50,-46,88, 0,-300,40, 24]]),
   look:{hour:14.5,day:160,cover:.45,cirrus:.5,haze:1.35,fog:.0003,fall:.02,temperature:.024,wind:.4},to:{hour:18.8,temperature:.05},turn:u=>u},
  {name:'the old house goes',near:3,t:[152,160],p:run(3.49,3.70,.6),grip:'drone',stop:10,speed:6,clouds:70,cam:fly([[0,-5.5,-56.2,18, -14.5,-10,13, 24],[1,1.5,-62,27, -13,-8,11.5, 24]]),
   look:{hour:8.9,day:285,cover:.42,cirrus:.4,haze:1.2,...FAR,veil:.1,fog:.0005,fall:.03,saturation:1.08,ev:.56,wind:.4},to:{hour:10.6,ev:.42},turn:u=>u},
  {name:'phase one',near:2,t:[160,168],p:run(3.70,3.935,.7),grip:'drone',lean:0,dissolve:.8,soft:[0,.5],stop:11,speed:8,clouds:110,cam:fly([[0,8,-60,20, -14,-16,16, 26],[.5,43,-106,16.5, -14,-15,29, 27],[1,57,-166,6, -8,-18,36, 27]]),
   look:{hour:6.72,day:150,halation:.04,bloom:.045,cover:.38,cirrus:.5,haze:1.4,fog:.0004,fall:.02,temperature:.03,wind:.4},to:{hour:7.7},turn:u=>u,grade(L,u,x){L.ev+=.4*(1-smooth(.8,3.2,x))}}, // the site begins in the shade of its neighbours
  {name:'1993',near:2,t:[168,172],p:4,grip:'crane',soft:[.5,0],stop:7,cam:fly([[0,57,-166,6, -8,-18,36, 27],[1,51.6,-153,6.6, -6,-18,35.4, 27.6]]),
   look:{hour:7.5,day:150,halation:.04,bloom:.045,cover:.36,cirrus:.5,haze:1.4,...FAR,veil:.1,fog:.0006,fall:.03,temperature:.04,wind:.3}},
  // ---- 1998-2000: Phase Two on the slope behind
  {name:'phase two',near:3,t:[172,184],p:run(4.70,5,.5),grip:'drone',stop:11,speed:6,clouds:80,cam:orbit(-38,16,[[0,110,114,69, -38,10,48, 26],[1,99,116,82, -37,8,58, 26]]),
   look:{hour:8.9,day:300,halation:.04,bloom:.045,cover:.36,cirrus:.6,haze:1.3,...FAR,veil:.1,fog:.0004,fall:.02,temperature:.02,contrast:1.26,wind:.3},to:{hour:10.8,temperature:.05},turn:u=>u},
  // ---- 2005-08: twenty storeys of steel over a working hospital, then the glass
  {name:'first steel',near:3,t:[184,192],p:run(5.80,5.87,.6),grip:'drone',stop:3,speed:2,clouds:30,cam:orbit(-24,-10,[[0,40,64,86, -22,-12,77, 28],[1,32,58,70, -23,-11,82, 28]]),
   look:{hour:5.86,day:262,cover:.22,cirrus:.9,haze:1.9,fog:.0005,fall:.01,night:.8,sky:.12,lit:.5,moon:0,ev:.4,temperature:-.4,saturation:.86,wind:.4},to:{hour:6.24,night:.3,lit:.35,ev:.36,temperature:.02,saturation:1.06},turn:u=>1-(1-u)**1.7,
   grade(L,u){L.ev+=.62*smooth(.12,.5,u)}}, // the lens opens while the sky turns red, so that the steel is still to be seen
  {name:'the climb',near:3,t:[192,204],p:run(5.87,6.264,.8),grip:'drone',stop:11,speed:8,clouds:120,lean:.12,cam:orbit(-24,-12,[[0,100,86,74, -24,-13,84, 25],[.34,128,92,100, -24,-12,104, 25],[.68,162,98,132, -24,-11,126, 25],[1,196,104,158, -23,-12,142, 25]]),
   look:{hour:6.8,day:262,cover:.45,cirrus:.5,haze:1.6,fog:.0003,fall:.01,temperature:.04,wind:.5},to:{hour:17.4,temperature:.09,ev:.52},turn:u=>u},
  // The camera climbs with the glass: the first storeys above the old roof in summer, the upper ones in the last weeks of the year.
  {name:'glass',near:3,t:[204,212],p:steps([[0,6.255],[.38,6.43],[.5,6.68],[1,6.865]]),grip:'drone',stop:7,speed:6,clouds:90,cam:fly([[0,7,-36,56, -30,-28,66, 24],[.5,8,-38,94, -30,-28,107, 24],[1,10,-42,132, -30,-28,146, 24]]),
   look:{hour:7.5,day:172,cover:.4,cirrus:.6,haze:1.6,...FAR,veil:.1,fog:.0003,fall:.01,temperature:.048,wind:.4},to:{hour:8.4},turn:u=>u},
  {name:'last panels',near:3,t:[212,220],p:run(6.865,6.95,.6),grip:'drone',stop:14,speed:4,clouds:60,lean:.05,cam:orbit(-24,-12,[[0,316,234,46, -20,-15,91, 24],[.5,284,225,74, -20,-15,96, 26.5],[1,240,215,104, -22,-15,104, 28]]),
   look:{hour:17.9,day:172,cover:.32,cirrus:.9,haze:1.5,fog:.0004,fall:.012,temperature:.072,wind:.3},to:{hour:18.78,temperature:.104},turn:u=>u},
  {name:'2008',near:3,t:[220,224],p:7,grip:'drone',stop:16,cam:orbit(-24,-12,[[0,194.5,222,121, -2,-26,107, 24],[1,189,226,124, 0,-26,107, 24]]), // the sun slides out from behind the tower
   look:{hour:18.77,day:172,cloud:0,cirrus:1,haze:1.3,fog:.0003,fall:.01,shaft:1.3,fogTint:[1.12,.95,.78],temperature:.12,tint:.7,bloom:.1,contrast:1.32,saturation:1.24,ev:.46,wind:.3}},
  // ---- 2022: dusk, night
  // The street of the tram shot again, 69 years on: along the footway by the racecourse, then the look goes up the tower while its windows come on.
  {name:'blue hour',near:.5,t:[224,236],p:8,grip:'dolly',stop:2.4,traffic:.45,tram:{time:225.8,offset:70},cam:fly([[0,-2.2,-86.2,2.4, 5,-50,7, 26],[.42,3.4,-84,2.5, -1,-44,15, 25],[1,10,-81.2,2.7, -14,-23,84, 18]]),
   look:{hour:18,day:300,cover:.3,cirrus:.9,haze:1.6,fog:.0006,fall:.03,ev:.35,temperature:-.02,wet:.8,puddles:.5,wind:.2},to:{hour:18.32,ev:.45},
   grade(L,u){L.lit=mix(.04,.56,smooth(.05,.95,u))}},
  // Down on the turf: the field comes round the bend and past the lens, then the camera lifts off. The floodlights go out after the last race,
  // the windows grow dim, and the house of 1922 stands there again, drawn in light.
  {name:'race night',near:.8,t:[236,252],p:8,grip:'drone',lean:.15,stop:u=>mix(5,8,smooth(.2,.5,u)),race:u=>1-smooth(.42,.62,u),cam:fly([[0,66,-121,-.7, 18,-147,-1, 48],[.1,66,-121,-.7, 33,-131,-.8, 42],[.16,66,-121,-.7, 41,-118,-.3, 33],[.21,66,-121,-.7, 48,-104,.6, 28],[.27,66,-121,-.5, 38,-88,4, 27],[.36,67,-123,3.5, 14,-60,15, 27],[.52,70,-122,15, -14,-31,25, 30],[.74,60,-108,22, -20,-27,22, 36],[1,46,-92,22, -22,-26,17.5, 44]]),
   look:{...NIGHT,hour:18.26,cover:.25,cirrus:.7,haze:1.6,fog:.0006,fall:.02,lit:.56,glow:1.05,ev:-.5,stars:.6,wind:.2},to:{hour:18.36,lit:.46,glow:.5,sky:.14,lamps:1,ev:-.45},turn:u=>smooth(.42,.82,u),
   fx(stage,u,x,d){d.ghost?.set(smooth(8,13.5,x),smooth(8,12,x),smooth(12.4,13.6,x));if(x>8)watch(stage)}},
  // A nurse of today stands at the end of the terrace, just in front of the verandah of 1922: old lamp and night watch in one picture.
  {name:'the lamp',near:.85,t:[252,260],p:8,grip:'crane',stop:2.2,dissolve:1.2,cam:fly([[0,2,-54,15, -18,-23,15.4, 32],[.5,-3,-43.5,16, -17.4,-22.4,16.2, 38],[1,-6.5,-35,16.8, -17.2,-22.4,16.1, 44]]),
   look:{...NIGHT,hour:18.36,cover:.25,cirrus:.5,haze:1.7,fog:.0012,fall:.03,lit:.46,glow:.5,sky:.14,lamps:1,ev:-.45,stars:.6,wind:.15},fx(stage,u,x,d){d.ghost?.set(1,1.1,1);lamp(stage,1,x);watch(stage)}},
  {name:'epilogue',near:3,t:[260,280],p:8,grip:'drone',lean:.2,stop:9,dissolve:1.6,cam:orbit(-18.6,-19.8,[[0,297,28,18.4, -18.6,-19.8,17, 36],[.1,296.5,50,29, -19.5,-19.5,20.2, 32],[.2,296,84,43, -20,-19,28.8, 29],[.38,295,212,96, -19,-18,68, 26],[.5,293.9,345,148, -18,-17,114, 22.2],[.62,292.6,425,183, -17,-16.6,137, 20.6],[.78,291.5,490,209, -16,-16.5,149, 20],[1,290.5,530,226, -16,-16.5,154, 20]]),
   look:{...NIGHT,halation:.04,hour:18.12,cover:.03,cirrus:.2,haze:2,fog:.0006,fall:.016,lit:.46,glow:.5,sky:.14,lamps:1,ev:-.45,stars:2,wind:.15},to:{hour:18.24,glow:1.2,sky:.25,lamps:1.5,ev:-.4},turn:u=>smooth(.1,.5,u),grade(L,u){const k=smooth(.6,.84,u);L.lit*=1-k;L.lamps*=1-k;L.glow*=1-.7*k;L.sky*=1-.6*k;L.emit*=1-k;L.vignette=mix(L.vignette,.9,smooth(.7,.92,u))},fx(stage,u,x,d){d.ghost?.set(1,1.1*(1-smooth(.15,.55,u)),1+34*smooth(.12,.5,u)**2+30*smooth(.62,.9,u));lamp(stage,1+2*smooth(.2,.5,u),x);watch(stage)
    const q=stage.engine.state.points.at(-1);q.haze=1.4*(1-smooth(.05,.22,u));q.radius=16+10*smooth(.2,.5,u)}} // from afar the lamp itself has to shine: the haze is too coarse there. It is the last light to leave the picture
 ]
}
// The way of the camera in every shot, with the phases it passes. Plants keep an arm's length from it.
export const ways=(step=.5)=>FILM.shots.map(s=>{
 const d=s.t[1]-s.t[0],P=u=>typeof s.p==='function'?s.p(u,s.t[0]+u*d,d):s.p,pts=[];let a=null
 for(let i=0;i<=400;i++){const [x,y,z]=s.cam(i/400,d*i/400);if(!a||i===400||Math.hypot(x-a[0],y-a[1],z-a[2])>step)pts.push(a=[x,y,z])}
 return {name:s.name,p:[P(0),P(.5),P(1)],pts}
})
// The motif of the film: one lamp in one window.
function lamp(stage,k,x,where='mansion'){
 const a=stage.anchor(where,'lamp',where==='central'?[14.25,-21.55,19.35]:at(10.1,-1.45,17.1));if(k<=0){stage.part(where).flame?.(0);return}
 const q=k*flicker(x,where==='central'?.4:1);stage.part(where).flame?.(q);stage.engine.state.points.push({at:{x:a[0],y:a[2],z:-a[1]},radius:16,color:LAMP.map(c=>c*q*9),haze:1.4})
}
const NURSE=[{kind:'nurse2020',x:-12.9,y:-20.75,z:13.95,face:-80,act:'rail',rail:1.1,night:1,from:7.5,to:9,seed:.37}],watch=stage=>{const P=stage.part('people'),h=P.extras?.(NURSE,'night watch');if(h&&!h.seen){h.seen=1;P.refresh()}}
// The war years have a light of their own: a hurricane lamp in the glazed door of a ward, on the second verandah of the Central Block. The room
// behind that door is the only one with light in it. The point light stands inside, so that the walls of the other floors stay dark.
const WARD=[[9.8,-10.62],[17.65,-26.35]],BEHIND=[15.53,-20.88,18.45] // ward wall as in central.js; half a metre behind the door
function vigil(stage,k,x){
 let v=stage.extra.vigil;if(!v){if(!k)return
  const q=new Kit({name:'night duty',seed:1941,detail:1}),T=stage.engine.shared.uGlow.value.constructor;v=stage.extra.vigil={room:{value:new T()},flame:{value:new T()}}
  q.side(...WARD[0],...WARD[1],0,()=>{
   q.glass(10.71,17.81,12.77,19.66,{y:.138,type:'old',seed:.2425,u0:9.84,v0:17.11})
   q.use('iron','#4a463d',()=>{q.lathe([[0,0],[.07,0],[.08,.015],[.08,.05],[.05,.07],[.03,.075]],11.86,.02,18.5,14);q.lathe([[.035,.2],[.055,.205],[.03,.245],[.03,.265],[.045,.27],[0,.3]],11.86,.02,18.5,14)
    for(const s of [-1,1])q.tube([[11.86+s*.07,.02,18.54],[11.86+s*.085,.02,18.62],[11.86+s*.07,.02,18.7],[11.86+s*.04,.02,18.74]],.005,5)
    q.tube([[11.8,.02,18.72],[11.83,.03,18.88],[11.86,.06,18.95],[11.89,.03,18.88],[11.92,.02,18.72]],.003,4);q.box(11.857,.06,18.95,11.863,.066,19.22,'')})
   q.use('lamp','#ffb45e',()=>q.lathe([[.03,.075],[.05,.11],[.052,.15],[.036,.2]],11.86,.02,18.5,14))})
  const b=v.built=q.build(stage.engine,{probe:false});b.group.traverse(o=>{const u=o.material?.uniforms;if(u){u.uEmit=v.flame;if(u.uLit){u.uLit={value:2};u.uGlow=v.room}}})
 }
 v.built.set(k>0?1:0);if(k<=0)return
 const q=k*flicker(x,.4);v.room.value.set(q*.42,q*.31,q*.2);v.flame.value.setScalar(q);stage.engine.state.points.push({at:{x:BEHIND[0],y:BEHIND[2],z:-BEHIND[1]},radius:3.9,color:LAMP.map(c=>c*q*11),haze:1.1})
}
// ---- What is written on the picture. [from, to, year, 中文, English, place]
export const WORDS=[
 [12,18.8,'','山村道二號','No. 2 Village Road','title'],
 [21,27.4,'1922','九月，幾位華人西醫在馬場旁的愉園舊址，開辦一間只有廿八張病床的療養院。','In September, a group of Chinese doctors opened a nursing home of 28 beds in an old pleasure garden beside the racecourse.'],
 [37,43.2,'','病人留院時，仍可由自己的醫生照顧。','Here, patients could stay under the care of their own doctors.'],
 [53,59.6,'1925','六月，連日大雨。深夜，山上的擋土牆塌下，泥石湧進病房，直衝馬場。兩人喪生。','June. After days of rain a wall gave way on the hill above. Earth filled the wards and ran on to the racecourse. Two people died.'],
 [66,71.6,'1926','十月，病人重返。李樹芬醫生接掌醫院。','October. The patients came back, and Dr Li Shu-fan took charge.'],
 [73.5,80,'1931','經濟蕭條之中，花園旁搭起竹棚，中院漸漸成形。','In the middle of the Depression, bamboo went up beside the garden, and the Central Block grew behind it.'],
 [94.6,99.4,'1932','五月十八日，中院啟用。病床由廿八張增至九十四張。','18 May. The Central Block opened. Twenty-eight beds became ninety-four.'],
 [101.5,107.6,'1941','十二月，香港保衞戰。醫院擠滿了人，是平日容量的六倍。','December. In the battle for Hong Kong, the hospital was packed to six times its capacity.'],
 [109,115,'1943','李樹芬逃離香港。留下來的人變賣財物，讓醫院繼續開門。','Li Shu-fan escaped from Hong Kong. Those who stayed sold their belongings to keep the hospital open.'],
 [117.5,123,'1953','和平日子重來，電車繼續繞着馬場走。','Peace had returned, and the trams went on circling the racecourse.'],
 [126,132.6,'','中院旁新購的土地上，李樹芬院南翼一層一層升起。','On newly bought land beside the Central Block, the South Wing rose floor by floor.'],
 [137.5,143.2,'1956','南翼落成，樓高八層。','The South Wing opened, eight storeys high.'],
 [145,150.6,'','城市越長越高。','The city grew taller.'],
 [153,159,'約 1988','舊院舍退場，讓出山坡。','The old houses made way for something new.'],
 [161,167,'','十八層新樓的地基，已為日後加建預留承載力。','Its foundations were made to carry more than its own eighteen storeys.'],
 [168.4,171.8,'1993','李樹培院開幕。','The Li Shu Pui Block opened.'],
 [174,181,'2000','第二期沿着後山接上。','Phase Two joined it on the slope behind.'],
 [185.2,191.4,'2005–06','九月動工，醫院照常運作。翌年夏末，鋼架從舊天台升起。','Work began in September above a hospital that kept running. A year later, steel rose from the old roof.'],
 [193.5,199.8,'','二十層鋼架，加在舊樓頂上。','Twenty storeys of steel, set on the old roof.'],
 [200.4,204,'2007','四月廿六日，平頂儀式。','26 April. The topping-out ceremony.'],
 [205.4,211.8,'','鋼架到頂之後，淡藍色的玻璃把新舊樓層連成一體。','Then one skin of pale blue glass joined the old floors to the new.'],
 [220.3,223.8,'2008','','' ],
 [226.5,233.4,'2022','一百年後，同一個山坡。','A hundred years later, on the same hillside.'],
 [246,251.6,'','舊房子的燈，仍然亮着。','The lamp in the old house is still burning.'],
 [262.5,269.4,'','獻給每一位守夜的人','For everyone who has kept the night watch','centre'],
 [270.4,279,'','獨立歷史重構，並非養和醫院官方作品。\n建築位置與高度參考地政總署測量資料，已拆卸的部分按舊照片推算。','An independent reconstruction, not made by or for the hospital.\nPositions and heights follow government survey data; lost buildings are estimated from dated photographs.','credits']
]
// Chapters on the time bar.
export const PARTS=[[0,'序','Prologue'],[20,'1922','愉園裏的療養院'],[52,'1925','山泥傾瀉'],[72,'1932','中院'],[100,'1941','佔領時期'],[116,'1956','李樹芬院'],[144,'1993','李樹培院'],[184,'2005','向上加建'],[224,'2022','百年'],[260,'終','Epilogue']]
