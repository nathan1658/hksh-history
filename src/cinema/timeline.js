// Times in seconds. Physical construction order between documentary anchors is illustrative.
// The third phase uses the published sequence of commencement, topping-out, enclosure and opening.
export const length=120
export const chapters=[
 {t:0,range:'1922',name:'愉園改作療養院',refs:[0,1],photo:1931,legend:'1931 年的養和園及前園',fact:'1922 年，院方把跑馬地愉園的兩幢樓房改成療養院，設有 28 張病床。',estimate:'外觀參照 1931 年院史照片。1922 年院舍的顏色、格局及花園配置未能逐項考證。'},
 {t:10,range:'1931–32',name:'中院落成',refs:[0,3],photo:1932,legend:'1932 年中院開幕合照',fact:'院方在 1932 年 5 月 18 日舉行中院開幕典禮。病房前後設有露台，面向花園。',estimate:'1931 年是舊院照片的年份。舊樓拆卸、搭棚和中院建造的先後安排按場地推演，未有逐日紀錄。'},
 {t:25,range:'1956',name:'李樹芬院南翼',refs:[0],photo:1956,legend:'1956 年李樹芬院南翼',fact:'沿馬場一側擴建的南翼在 1956 年落成。院方百周年年表記載南翼樓高八層。',estimate:'1956 年指落成年份。工程的開工日、分層進度及棚架形式未有確實資料。'},
 {t:39,range:'1991–93',name:'李樹培院第一期',refs:[4,0,17],photo:1993,legend:'李樹培院開幕時的外觀',fact:'按建築師的工程紀錄，第一期於 1991 年竣工。設計地基及上蓋時已預留加建荷載。院方於 1993 年 3 月 9 日舉行開幕典禮。',estimate:'不同資料對一期樓層數的記法有別。影片採用建築師的竣工年份，開幕日期依院方年表。前景保留中院和李樹芬院，過渡時的外牆改動為推演。'},
 {t:55,range:'2000',name:'山坡上的第二期',refs:[4,17],photo:1993,legend:'1993 年第一期，供辨認擴建前的主樓',fact:'建築師記錄第二期於 2000 年完成。新翼毗鄰第一期，平台包括地庫及半地庫，利用原有山坡高差。',estimate:'相機在馬場一側，主樓後方的第二期只露出一部分。地下工程、擋土措施與室內配置未在模型中還原。'},
 {t:67,range:'2003–07',name:'鋼架向上延伸',refs:[17,5,4],photo:1993,legend:'承托第三期的第一期大樓，1993 年',fact:'院方於 2003 年籌備第三期，2005 年 9 月動工。下層繼續服務病人，上方採用鋼結構。院方在 2007 年 4 月 26 日為新增的 20 層舉行平頂儀式。',estimate:'加建層數依院方平頂新聞稿。吊機位置、吊運路線、工人分布、日照及每層完成時間為示意。'},
 {t:91,range:'2007–08',name:'幕牆與啟用',refs:[17,5,4,0],photo:2008,legend:'2008 年第三期開幕後的院舍',fact:'院史記載鋼架及外牆於 2007 年底完成。淡藍色雙層玻璃幕牆連起新舊樓層，第三期於 2008 年投入服務。',estimate:'平頂、完成外牆、投入服務是不同節點。玻璃的安裝方向與每段進度為工程動畫推演。'},
 {t:105,range:'2014–22',name:'百年院舍',refs:[0,11,13,14],photo:1922,legend:'1922 年創院合照',fact:'養和醫院於 2022 年迎來百周年。從馬場望向山坡，藍色高座和白色的李樹芬院構成院舍正面。',estimate:'以 2022 年為導覽終點。院區位置和高度參照地政總署圖層。馬場機位、山坡、鄰樓年代和夜景按照片及地圖推演。'}
]
export const chapterAt=t=>Math.max(0,chapters.findLastIndex(c=>c.t<=t))
export const two=i=>String(i).padStart(2,'0')
export const clock=t=>two(Math.floor(t/60))+':'+two(Math.floor(t%60))
const sat=v=>Math.max(0,Math.min(1,v))
const mix=(a,b,v)=>a+(b-a)*v
export const smooth=x=>{let k=sat(x);return k*k*(3-2*k)}

// Lens and position are the only camera definition in this film. Site x,y,z in metres.
// Looking from inside the racecourse toward the site. A rising front lens keeps verticals close to parallel.
export const lens=Object.freeze({x:46,y:-160,z:14.2,az:.29,up:.092,shift:.1317,focal:684,base:941})
const {x,y,z,az,up,focal,base}=lens,d=164,cd=d*Math.cos(up)
const fixed=Object.freeze([x-cd*Math.sin(az),y+cd*Math.cos(az),z+d*Math.sin(up),az,-up,d,360/Math.PI*Math.atan(base/(2*focal))])
// The dated anchors are documentary. Intermediate years only control the speed of a visual reconstruction.
const anchors=[
 [0,0,1922],[4,.35,1922.79],[6,.67,1926],[8,1,1927],[9.25,1.14,1928],[10,1.205,1931],[12.1,1.22,1931.1],[14,1.5,1931.27],
 [20.9,2,1932],[22.6,2.038,1932.7],[25,2.445,1950],[27,2.62,1953],[34.5,3,1956],[35.6,3.012,1956.7],
 [38.6,3.25,1974],[41,3.45,1986],[48.5,3.9,1990.75],[49,3.94,1991],[52,4,1993],[55,4.22,1995],
 [56,4.28,1996],[64,5,2000],[67,5.1,2003],[71,5.24,2005.67],[72.1,5.3,2005.8],[78,5.578,2006.27],
 [83.9,5.856,2007],[87,6,2007.32],[91,6.115,2007.53],[97.5,6.917,2007.96],[100,7,2008],
 [105,7.474,2014.65],[112,8,2022],[120,8,2022]
]
function sample(t){
 const i=Math.max(1,anchors.findIndex(k=>k[0]>=t))
 const [a,sp,sy]=anchors[i-1],[b,ep,ey]=anchors[i],u=sat((t-a)/(b-a))
 return [mix(sp,ep,u),mix(sy,ey,u)]
}
export function frameAt(seconds){
 const t=Math.max(0,Math.min(length,seconds)),[phase,year]=sample(t)
 const dusk=smooth((t-112.45)/5.55)
 const sun=.5-.5*Math.cos(t*.392+.95)
 return {t,phase,year,view:fixed,shift:lens.shift,spinTime:t*2.26,progress:sun,hour:.21+sun*2.7,dusk,shutter:.68}
}
export const captions=[
 [0,6,'1922','從愉園到養和園','在跑馬地愉園原址開院。'],
 [6,10,'1926–28','重組與擴建','1927 年開辦護士學校，翌年增建私人病房。'],
 [10,12.1,'1931','花園前的拱廊','院舍外觀參照這一年留下的照片。'],
 [12.1,20.9,'中院工程','病房面向花園','一列露台，讓病人能從房裏望見庭園。'],
 [20.9,22.6,'1932  /  05  /  18','中院開幕','全院增至 94 張病床。'],
 [22.6,25,'1932–49','中院的露台病房','中院病房前後都設有露台。'],
 [25,34.5,'戰後擴建','沿着馬場建新翼','花園一側逐層建起病房，南翼接通中院。'],
 [34.5,39,'1956','李樹芬院南翼','八層病房沿街展開，露台連成一排。'],
 [39,45,'第一期重建','在舊院旁建高樓','地基和上蓋都預留了日後向上加建的承載力。'],
 [45,49,'第一期重建','主樓逐層升高','工地一旁，中院和南翼仍然留在原址。'],
 [49,52,'1991','第一期主樓','第一期於 1991 年竣工，白色橫帶勾出每層樓面。'],
 [52,55,'1993  /  03  /  09','李樹培院開幕後','1993 年 3 月 9 日，院方為主樓舉行開幕典禮。'],
 [55,64,'第二期擴建','向後方的山坡延伸','新翼利用坡地高差，在平台設地庫和半地庫。'],
 [64,67,'2000','主樓與新翼相連','第二期於 2000 年竣工。'],
 [67,71,'2003','籌備向上加建','原有地基預留的承載力，這時派上用場。'],
 [71,78,'2005  /  09','第三期向上加建','2005 年 9 月動工，下層病房繼續運作。'],
 [78,82,'第三期工程','鋼樑接上立柱','採用鋼結構，減少現場泥水工序。'],
 [82,87,'第三期工程','在原樓頂加建二十層','新增樓面約 20,000 平方米。'],
 [87,91,'2007  /  04  /  26','李樹培院平頂','頂層完成，外牆和室內工程仍在進行。'],
 [91,97.5,'第三期工程','玻璃幕牆包覆新舊樓層','淡藍色雙層玻璃把兩期的外觀連在一起。'],
 [97.5,100,'2007 年底','鋼架和外牆完成','原來的白色主樓，已藏在藍色幕牆背後。'],
 [100,105,'2008','幕牆連起新舊樓層','第三期在 2008 年投入服務。'],
 [105,112,'2014–21','跑馬地的教研基地','2014 年，香港大學臨床醫學教研部在李樹培院成立。'],
 [112,120,'2022','養和醫院創院百周年','香港跑馬地　山村道二號']
]
