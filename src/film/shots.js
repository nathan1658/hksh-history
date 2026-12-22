// 《山村道二號》 No. 2 Village Road. The whole film as data: 280 seconds, 60 beats a minute, cuts on four-second bars.
// Site metres (x along the street toward the temple, y uphill, z up). Camera rows: [u, position, aim, focal length in mm].
// Every period is lit as one part of a day, so that a hundred years pass from first light to night.
// Hills stand east and west of the valley. On the longest day the sun reaches the hospital from 6.4 to 18.7 hours, in late September from 7 to 17.2.
import {sat,mix,smooth,sin,PI,exp} from '../engine/util.js'
import {fly,orbit,steps} from './path.js'
import {garden} from '../campus/site.js'
// Years that pass in a steady run, with a small push on every beat.
const run=(a,b,push=.55,beat=1)=>(u,t,d)=>mix(a,b,u)+(b-a)*push*beat/d*sin(2*PI*t/beat)/(2*PI)*smooth(0,.08,u)*(1-smooth(.92,1,u))
const at=(u,v,z)=>[...garden(u,v),z]
const flicker=(t,k=1)=>1-.12*k+.12*k*(sin(t*11.3)*.5+sin(t*17.9+1)*.3+sin(t*5.1+2)*.2)
// Lightning: a sharp stroke, a gap, then two weaker ones.
const stroke=x=>x<0?0:exp(-x*16)+.75*exp(-Math.abs(x-.16)*30)+.5*exp(-Math.abs(x-.34)*18)
const LAMP=[1,.55,.2]
export const FILM={
 length:280,bpm:60,title:'山村道二號',
 base:{grain:.02,vignette:.36,halation:.16,bloom:.065,contrast:1.2,saturation:1.14,balance:.85,ev:.42,flare:.8,streak:.05,shutter:.5},
 fade:steps([[0,0],[3.2,1],[63.6,1],[64.1,0],[64.9,0],[67.5,1],[272,1],[278.4,0],[280,0]]),
 shots:[
  {name:'mist',t:[0,20],p:0,grip:'drone',stop:11,speed:1,clouds:14,
   cam:fly([[0,690,-262,168, 240,-330,16, 26],[.35,475,-214,118, 96,-196,12, 27],[.7,268,-150,60, 12,-62,13, 30],[1,122,-98,21, -4,-22,14, 34]]),
   look:{hour:5.78,day:172,cover:.26,cirrus:.25,cloudBase:1.6,haze:1.5,fog:.0062,fall:.034,fogBase:-3,ambient:.5,shaft:1.3,forward:.78,ev:.85,temperature:-1.5,saturation:1.1,lift:[.004,.007,.016],lit:.3,lamps:.5,night:.72,wind:.12},
   to:{hour:6.78,cirrus:.7,fog:.0026,night:0,lamps:0,lit:.1,ev:.2,temperature:.08},
   // The sun clears the eastern hills as the title appears; until then the valley lies in blue shade and the lens is open wide.
   grade(L,u){const k=smooth(.42,.72,u);L.ev=mix(1.55,.45,k);L.temperature=mix(-1.5,.06,smooth(.2,.66,u))}},
  // ---- 1922
  {name:'gate',t:[20,28],p:u=>.05*smooth(.3,.92,u),grip:'crane',stop:5.6,cam:fly([[0,36,-58,2.7, 5,-25,11, 30],[.5,27.8,-48.2,8.6, 1,-21,13, 31],[1,20.6,-41.2,12.4, -1.4,-19,14.6, 34]]),
   look:{hour:6.8,day:172,cover:.3,cirrus:.6,haze:1.6,fog:.0034,fall:.06,shaft:1.35,forward:.7,ev:.38,temperature:.08,night:0,lit:.22,wind:.16,wet:.12},to:{hour:6.9,fog:.0024}},
  {name:'fountain',t:[28,36],p:.05,grip:'dolly',stop:1.9,cam:fly([[0,...at(13.4,20.2,9.75), ...at(9.2,3,11.4), 40],[1,...at(6.6,20.4,9.9), ...at(8.4,2,11.7), 40]]),focus:steps([[0,4.4],[.42,4.6],[.72,18.5],[1,19]]),
   look:{hour:6.95,day:172,cover:.3,cirrus:.5,haze:1.5,fog:.002,fall:.06,shaft:1.2,temperature:.08,night:0,wind:.16,wet:.08},to:{hour:7.05}},
  {name:'verandah',t:[36,44],p:.05,grip:'crane',stop:3.2,cam:fly([[0,...at(15.5,7.6,10.3), ...at(4.5,.4,11.6), 32],[.55,...at(13.4,9.6,13.4), ...at(5.4,.2,13.6), 32],[1,...at(11.4,13.6,18.6), ...at(7,-3,15.6), 32]]),
   look:{hour:7.1,day:172,cover:.32,cirrus:.5,haze:1.4,fog:.0013,fall:.05,temperature:.072,night:0,wind:.2}},
  {name:'valley 1922',t:[44,52],p:.05,grip:'drone',stop:11,cam:fly([[0,-16,20,37, 6,-30,8, 26],[.5,-26,40,52, 34,-88,2, 26],[1,-40,64,72, 84,-190,0, 26]]),
   look:{hour:7.3,day:172,cover:.36,cirrus:.5,haze:1.5,fog:.0011,fall:.022,fogBase:-3,shaft:1.2,temperature:.052,night:0,wind:.25},to:{hour:7.6}},
  // ---- June 1925: the hillside comes down. October 1926: the patients come back.
  {name:'storm',t:[52,60],p:.68,grip:'hand',unrest:1.5,stop:4,cam:fly([[0,...at(17.5,21.5,10), ...at(8,-4,15.5), 28],[1,...at(14,17,10.1), ...at(7,-8,16), 30]]),
   look:{hour:5.35,day:166,cover:1,cloudBase:.55,cloudThick:2.4,cirrus:0,haze:3.2,fog:.0052,fall:.012,ambient:.4,shaft:.4,night:.8,moon:3,moonAz:5.2,moonEl:.9,lit:.1,lamps:0,emit:0,wet:1,rain:1,puddles:.9,wind:1.7,ev:.6,saturation:.86,temperature:-.12,contrast:1.12},
   grade(L,u,x){L.flash=stroke(x-3)*1.1+stroke(x-7.9)*1.2},
   fx(stage,u,x){stage.part('estate').slide?.(smooth(3.3,8.6,x));lamp(stage,1,x)},leave:stage=>stage.part('estate').slide?.(1)},
  {name:'last lamp',t:[60,64],p:.68,grip:'hand',unrest:1.1,stop:1.8,cam:fly([[0,...at(13.6,15.5,10.3), ...at(9.9,-1,16.7), 50],[1,...at(13.1,14.4,10.35), ...at(9.9,-1,16.8), 54]]),
   look:{hour:5.2,day:166,cover:1,cloudBase:.55,cloudThick:2.4,cirrus:0,haze:3.2,fog:.006,fall:.012,ambient:.4,shaft:.4,night:.9,moon:3,moonAz:5.2,moonEl:.9,lit:0,lamps:0,emit:0,wet:1,rain:1,puddles:1,wind:1.7,ev:.5,saturation:.86,temperature:-.12,contrast:1.12},
   grade(L,u,x){L.flash=stroke(x)*1.3},fx(stage,u,x){stage.part('estate').slide?.(1);lamp(stage,x<3.3?1:x<3.42?.3:0,x)}},
  // The same picture again, sixteen months later: the lamp comes on, and the camera draws back to the whole house.
  {name:'reopening',t:[64,72],p:.965,grip:'crane',stop:2.6,cam:fly([[0,...at(13.1,14.4,10.35), ...at(9.9,-1,16.8), 54],[.4,...at(13.6,16.4,10.5), ...at(9.7,-1,16), 46],[1,...at(13.8,25.5,11.6), ...at(8.7,0,13.9), 28]]),
   look:{hour:6.55,day:172,cover:.8,cirrus:.4,haze:1.6,fog:.0036,fall:.05,shaft:1.5,night:.4,wet:1,puddles:.75,wind:.2,ev:-.3,temperature:-.2},to:{hour:7.05,cover:.3,fog:.002,night:0,ev:.45,temperature:.06},turn:u=>smooth(.12,.95,u),
   grade(L,u,x){L.emit=smooth(2.4,3.6,x)*(1-smooth(5.5,7.5,x))},fx(stage,u,x){lamp(stage,smooth(.9,1.6,x),x)}}, // the others follow, and go out again as the day comes
  // ---- 1931-32: the Central Block goes up behind bamboo
  {name:'central rises',t:[72,84],p:run(1.40,1.80),grip:'drone',stop:9,speed:6,clouds:70,cam:orbit(14,-22,[[0,214,66,27, 12,-21,13, 32],[.5,236,60,30, 13,-21,17, 32],[1,262,56,36, 14,-20,20, 32]]),
   look:{hour:6.6,day:150,cover:.45,cirrus:.4,haze:1.3,fog:.0006,fall:.03,temperature:.04,wind:.3},to:{hour:11.2,temperature:0},turn:u=>u},
  {name:'scaffold',t:[84,92],p:run(1.80,1.965),grip:'dolly',stop:5,speed:3,clouds:50,cam:fly([[0,-1.5,-40.5,12.2, 14.5,-22.5,18, 24],[1,3.5,-38.5,16.5, 14.5,-22,22, 24]]),
   look:{hour:8.4,day:150,cover:.4,cirrus:.4,haze:1.3,fog:.0006,fall:.03,wind:.3},to:{hour:10.4},turn:u=>u},
  {name:'opening 1932',t:[92,100],p:2,grip:'crane',stop:6.5,cam:fly([[0,3.4,-27.4,10.3, 13.2,-18.6,9.7, 24],[.45,2.2,-31.4,14.4, 14,-20,14.4, 26],[1,-3.5,-45,27, 15,-18,19, 28]]),
   look:{hour:7.6,day:138,cover:.36,cirrus:.5,haze:1.3,fog:.0007,fall:.03,temperature:.048,wind:.25}},
  // ---- 1941-45: darkness, and one window
  {name:'occupation',t:[100,116],p:u=>mix(2.215,2.25,u),grip:'dolly',stop:4,cam:fly([[0,-26,-104,27, 10,-24,16, 34],[.5,-9,-66,22.6, 13.6,-21.8,18.4, 42],[1,4.4,-35.4,19.9, 14.2,-21.6,19.2, 58]]),
   look:{hour:21.5,day:355,cover:.72,cloudBase:.9,cirrus:.2,haze:2.4,fog:.0034,fall:.02,ambient:.35,shaft:1,night:1,lamps:0,lit:0,moon:.8,moonAz:3.6,moonEl:.62,stars:.35,ev:-.25,saturation:.62,temperature:-.14,contrast:1.14,vignette:.6,wind:.25},
   traffic:0,fx(stage,u,x){lamp(stage,mix(.55,1,u),x,'central')}},
  // ---- 1953-56: peace
  {name:'tram',t:[116,124],p:2.655,grip:'dolly',stop:3.4,traffic:.6,tram:{time:116,offset:67},cam:fly([[0,-2,-75.5,2.5, 14,-60,3.4, 28],[.5,24,-70.5,2.5, 36,-52,4.6, 28],[1,51,-67.5,2.7, 56,-40,9, 28]]),
   look:{hour:8.1,day:150,cover:.34,cirrus:.5,haze:1.2,fog:.0004,fall:.03,temperature:.056,saturation:1.18,wind:.3}},
  {name:'south wing rises',t:[124,136],p:run(2.68,2.975),grip:'drone',stop:9,speed:6,clouds:70,traffic:.7,cam:orbit(46,-27,[[0,300,60,9, 47,-31,9, 30],[.5,279,58,20, 47,-31,15, 30],[1,254,60,34, 46,-30,20, 30]]),
   look:{hour:7,day:150,cover:.42,cirrus:.4,haze:1.2,fog:.0004,fall:.03,temperature:.032,saturation:1.18,wind:.3},to:{hour:11},turn:u=>u},
  {name:'balconies 1956',t:[136,144],p:3,grip:'drone',stop:7,cam:fly([[0,66,-72,7, 38,-37,19, 28],[.5,44,-80,17, 37,-36,22, 28],[1,14,-86,29, 36,-34,21, 28]]),
   look:{hour:8.4,day:140,cover:.35,cirrus:.5,haze:1.2,fog:.0004,fall:.03,temperature:.048,saturation:1.16,wind:.3}},
  // ---- 1956-93: the city closes in, Phase One
  {name:'city grows',t:[144,152],p:run(3,3.62,.8,1),grip:'drone',stop:14,speed:8,clouds:150,traffic:.8,cam:fly([[0,-34,128,96, 60,-150,20, 25],[.5,24,6,80, 150,-300,10, 25],[1,96,-130,74, 330,-560,20, 25]]),
   look:{hour:6.6,day:160,cover:.45,cirrus:.5,haze:1.35,fog:.0003,fall:.02,temperature:.024,wind:.4},to:{hour:17.6,temperature:.056},turn:u=>u},
  {name:'the old house goes',t:[152,160],p:run(3.48,3.70,.6),grip:'drone',stop:10,speed:6,clouds:70,cam:orbit(-6,-20,[[0,226,74,42, -6,-18,12, 32],[1,264,66,33, -8,-18,13, 32]]),
   look:{hour:7,day:150,cover:.5,cirrus:.3,haze:1.5,fog:.0006,fall:.03,wind:.4},to:{hour:10.6},turn:u=>u},
  {name:'phase one',t:[160,168],p:run(3.70,3.935,.7),grip:'drone',stop:11,speed:8,clouds:110,cam:orbit(-18,-12,[[0,264,84,30, -16,-14,18, 28],[.5,292,92,56, -17,-14,38, 28],[1,322,98,88, -18,-13,52, 28]]),
   look:{hour:6.7,day:150,cover:.46,cirrus:.4,haze:1.4,fog:.0004,fall:.02,wind:.4},to:{hour:17.8,temperature:.048},turn:u=>u},
  {name:'1993',t:[168,172],p:4,grip:'crane',stop:7,cam:fly([[0,58,-168,5, 2,-20,30, 34],[1,52,-154,7, 0,-20,33, 34]]),
   look:{hour:7.5,day:150,cover:.36,cirrus:.5,haze:1.4,fog:.0006,fall:.03,temperature:.04,wind:.3}},
  // ---- 1998-2000: Phase Two on the slope behind
  {name:'phase two',t:[172,184],p:run(4.62,5,.5),grip:'drone',stop:11,speed:6,clouds:80,cam:orbit(-34,14,[[0,62,120,104, -28,4,34, 30],[.5,82,110,95, -29,4,38, 30],[1,100,102,88, -28,4,42, 30]]),
   look:{hour:11.6,day:290,cover:.36,cirrus:.6,haze:1.3,fog:.0004,fall:.02,temperature:.02,wind:.3},to:{hour:15.6,temperature:.05},turn:u=>u},
  // ---- 2005-08: twenty storeys of steel over a working hospital, then the glass
  {name:'first steel',t:[184,192],p:run(5.5,5.68,.6),grip:'drone',stop:3,speed:2,clouds:30,cam:orbit(-22,-12,[[0,306,62,92, -22,-13,74, 42],[1,284,52,85, -22,-12,77, 42]]),
   look:{hour:5.45,day:262,cover:.4,cirrus:.6,haze:1.7,fog:.0005,fall:.01,night:.8,lit:.5,moon:1,stars:.3,ev:.5,wind:.4},to:{hour:6.05,night:.35,lit:.35,ev:.42,temperature:.032},turn:u=>u},
  {name:'the climb',t:[192,204],p:run(5.68,6.25,.8),grip:'drone',stop:11,speed:8,clouds:120,cam:orbit(-24,-12,[[0,284,80,84, -23,-13,80, 26],[.34,336,82,112, -23,-12,98, 26],[.68,406,88,146, -23,-11,120, 26],[1,466,92,170, -22,-14,138, 26]]),
   look:{hour:6.3,day:262,cover:.45,cirrus:.5,haze:1.4,fog:.0003,fall:.01,temperature:.04,wind:.5},to:{hour:16.6,temperature:.04},turn:u=>u},
  {name:'glass',t:[204,212],p:run(6.25,6.6,.8),grip:'drone',stop:7,speed:6,clouds:90,cam:fly([[0,-9,-46,58, -27,-25,66, 26],[.5,-11,-44,98, -27,-25,106, 26],[1,-15,-46,138, -26,-24,140, 26]]),
   look:{hour:6.6,day:172,cover:.42,cirrus:.6,haze:1.3,fog:.0003,fall:.01,temperature:.048,wind:.4},to:{hour:8.6},turn:u=>u},
  {name:'last panels',t:[212,220],p:run(6.6,6.95,.6),grip:'drone',stop:14,speed:4,clouds:60,cam:orbit(-22,-14,[[0,322,214,42, -20,-15,72, 34],[.5,288,214,52, -20,-15,74, 34],[1,252,220,64, -20,-15,76, 34]]),
   look:{hour:17.7,day:172,cover:.4,cirrus:.9,haze:1.5,fog:.0004,fall:.012,temperature:.072,wind:.3},to:{hour:18.65,temperature:.104},turn:u=>u},
  {name:'2008',t:[220,224],p:7,grip:'drone',stop:16,cam:orbit(-10,-10,[[0,104,330,182, -6,-30,122, 24],[1,97,322,188, -6,-30,124, 24]]),
   look:{hour:18.12,day:172,cover:.42,cirrus:1,haze:1.4,fog:.0003,fall:.01,shaft:1.2,temperature:.06,wind:.3}},
  // ---- 2022: dusk, night
  // The street of the tram shot again, 69 years on: along the footway by the racecourse, then the look goes up the tower while its windows come on.
  {name:'blue hour',t:[224,236],p:8,grip:'dolly',stop:2.4,tram:{time:228,offset:70},cam:fly([[0,-7.5,-89.2,2, 5,-50,7, 26],[.42,.5,-85.2,2.15, -1,-44,15, 25],[1,11,-80.7,2.4, -13,-24,56, 22]]),
   look:{hour:17.95,day:300,cover:.42,cirrus:.9,haze:1.6,fog:.0006,fall:.03,ev:.35,temperature:-.02,wet:.6,puddles:.35,wind:.2},to:{hour:18.3,ev:.45},
   grade(L,u){L.lit=mix(.04,.56,smooth(.05,.95,u))}},
  // Down on the turf: the field comes round the bend and past the lens, then the camera lifts off and finds the hospital.
  {name:'race night',t:[236,252],p:8,grip:'drone',stop:u=>mix(5,8,smooth(.2,.5,u)),race:1,cam:fly([[0,66,-121,-.8, 20,-139,1, 30],[.16,66,-121,-.7, 30,-112,1.5, 28],[.3,65,-123,1.5, 10,-60,14, 27],[.5,62,-138,22, -8,-30,34, 28],[.75,40,-160,50, -14,-20,50, 30],[1,1,-177.6,74, -14,-18,56, 30]]),
   look:{hour:18.26,day:300,cover:.4,cirrus:.7,haze:1.6,fog:.0006,fall:.02,night:1,sky:.6,lit:.6,glow:1.05,ev:-.5,moon:2.2,moonAz:.1,moonEl:.6,stars:.4,wind:.2},to:{hour:18.36},
   fx(stage,u,x,d){d.ghost?.set(smooth(8,13.5,x),smooth(8,12,x),smooth(12.4,13.6,x))}},
  {name:'the lamp',t:[252,260],p:8,grip:'crane',stop:2.2,dissolve:1.2,cam:fly([[0,20,-52,16.2, 2,-22,15.4, 32],[1,11.5,-37,16.9, -.4,-17.8,16.7, 42]]),
   look:{hour:18.36,day:300,cover:.4,cirrus:.5,haze:1.7,fog:.0012,fall:.03,night:1,sky:.6,lit:.42,glow:1.05,ev:-.6,moon:2.2,moonAz:.1,moonEl:.6,stars:.5,wind:.15},fx(stage,u,x,d){d.ghost?.set(1,1.1,1);lamp(stage,1,x)}},
  {name:'epilogue',t:[260,280],p:8,grip:'drone',lean:.2,stop:9,dissolve:1.6,cam:fly([[0,16,-45,17, -1,-20,16, 32],[.4,46,-98,36, -6,-18,30, 29],[1,118,-250,138, -10,-8,62, 28]]),
   look:{hour:18.38,day:300,cover:.3,cirrus:.4,haze:1.6,fog:.0006,fall:.016,night:1,sky:.6,lit:.5,glow:1.05,ev:-.55,moon:2.2,moonAz:.1,moonEl:.6,stars:1,wind:.15},to:{hour:18.5},fx(stage,u,x,d){d.ghost?.set(1,1.1*(1-smooth(.15,.62,u)),1-.35*smooth(.6,.9,u));lamp(stage,1-smooth(.5,.85,u)*.6,x)}}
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
// ---- What is written on the picture. [from, to, year, 中文, English, place]
export const WORDS=[
 [12,18.8,'','山村道二號','No. 2 Village Road','title'],
 [21,27.4,'1922','九月，幾位華人西醫在馬場旁的愉園舊址，開辦一間只有廿八張病床的療養院。','In September, a group of Chinese doctors opened a nursing home of 28 beds in an old pleasure garden beside the racecourse.'],
 [37,43.2,'','病人留院時，仍可由自己的醫生照顧。','Here, patients could stay under the care of their own doctors.'],
 [53,59.4,'1925','六月，連日大雨。院後山泥傾瀉，泥土湧進病房。','June. After days of rain the hillside gave way, and earth filled the wards.'],
 [66,71.6,'1926','十月，病人重返。李樹芬醫生接掌醫院。','October. The patients came back, and Dr Li Shu-fan took charge.'],
 [73.5,80,'1931','經濟蕭條之中，中院動工。','In the middle of the Depression, building began on the Central Block.'],
 [93,99.2,'1932','五月十八日，中院啟用。病床由廿八張增至九十四張。','18 May. The Central Block opened. Twenty-eight beds became ninety-four.'],
 [101.5,107.6,'1941','十二月，香港保衞戰。醫院收容的人數，是平日的六倍。','December. In the battle for Hong Kong, the hospital held six times its usual number of patients.'],
 [109,115,'1943','李樹芬逃離香港。留下來的人變賣財物，讓醫院繼續開門。','Li Shu-fan escaped from Hong Kong. Those who stayed sold their belongings to keep the hospital open.'],
 [117.5,123,'1953','和平日子重來，電車繼續繞着馬場走。','Peace had returned, and the trams went on circling the racecourse.'],
 [126,132.6,'','中院旁新購的土地上，李樹芬院南翼一層一層升起。','On newly bought land beside the Central Block, the South Wing rose floor by floor.'],
 [137.5,143.2,'1956','南翼落成，樓高八層。','The South Wing opened, eight storeys high.'],
 [145,150.6,'','城市越長越高。','The city grew taller.'],
 [153,159,'1988','舊院舍退場，讓出山坡。','The old house made way for something new.'],
 [161,167,'','十八層新樓的地基，已預留日後加建的重量。','Its foundations were made to carry more than its own eighteen storeys.'],
 [168.4,171.8,'1993','李樹培院開幕。','The Li Shu Pui Block opened.'],
 [174,181,'2000','第二期沿着後山接上。','Phase Two joined it on the slope behind.'],
 [185.2,191.4,'2005','九月，工程在運作中的醫院上方展開。','September. Work began above a hospital that kept running.'],
 [193.5,200,'','二十層鋼架，加在舊樓頂上。','Twenty storeys of steel, set on the old roof.'],
 [204.4,210.4,'2007','四月廿六日，平頂。','26 April. The frame reached its full height.'],
 [213,218.8,'','淡藍色的玻璃，把新舊樓層連成一體。','One skin of pale blue glass joined the old floors to the new.'],
 [220.3,223.8,'2008','','' ],
 [226.5,233.4,'2022','一百年後，同一個山坡。','A hundred years later, on the same hillside.'],
 [246,251.6,'','舊房子的燈，仍然亮着。','The lamp in the old house is still burning.'],
 [262.5,269.4,'','獻給每一位守夜的人','For everyone who has kept the night watch','centre'],
 [270.4,279,'','獨立歷史重構，並非養和醫院官方作品。\n建築位置與高度參考地政總署測量資料，已拆卸的部分按舊照片推算。','An independent reconstruction, not made by or for the hospital.\nPositions and heights follow government survey data; lost buildings are estimated from dated photographs.','credits']
]
// Chapters on the time bar.
export const PARTS=[[0,'序','Prologue'],[20,'1922','愉園裏的療養院'],[52,'1925','山泥傾瀉'],[72,'1932','中院'],[100,'1941','佔領時期'],[116,'1956','李樹芬院'],[144,'1993','李樹培院'],[184,'2005','向上加建'],[224,'2022','百年'],[260,'終','Epilogue']]
