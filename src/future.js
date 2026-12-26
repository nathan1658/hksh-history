// The years after 2022: five stops up to 2100, drawn for this page from the model of 2022. They are ideas and no plan of the hospital, and every
// picture of them says so with MARK. Here are the texts and the grounds; the shapes are in campus/future.js, a file fetched only when asked for.
import {references} from './history.js'
export const MARK='未來構想 · 非院方規劃'
export const STEP=.18 // from one stop to the next on the model's own axis, on which 2022 is 8 and everything has to stay below 9
const FROM=.19 // the share of the way after which work on the next stop begins to show (DUR in campus/future.js)
export const stops=[
 {year:2035,title:'先從天台開始',text:'假設最先改動的是四座樓宇的天台。南翼、北翼和中院種上花木，機房和後座上方架起太陽能板。樓宇的外牆和高度都不變。',fields:[['改動','天台花園、太陽能板'],['不變','所有院舍的外牆和高度']],topic:'天台花園（構想）',refs:[5,2],
  note:'天台的位置和高度取自 2022 年的模型。承重、防水和維修通道沒有計算。',pin:['天台花園（構想）',[37,-33,43]]},
 {year:2050,title:'前院留給行人和樹木',text:'假設前院不再停車，改成樹蔭下的步道，由斜路走到印度廟一端都有上蓋。第二期大樓的窗前加上花槽，大樓中層出現第一個空中花園。',fields:[['對照目標','香港在 2050 年前碳中和'],['新增','有蓋步道、窗前花槽、中層花園']],topic:'樹蔭前院（構想）',refs:[2,5],
  note:'碳中和是全港的目標，並沒有指明這個院址要怎樣做。模型沒有計算能源用量和減排量。',pin:['樹蔭前院（構想）',[28,-43,12]]},
 {year:2065,title:'依山而建的新翼',text:'北翼在 1967 年落成，到這時將近一百年。假設它在原址拆卸重建，新樓分三級向山坡後退，每一級都有花園，臨街的兩層與南翼相接。',fields:[['拆卸','1967 年的北翼'],['新樓天台','約 61 米（主水平基準以上）']],topic:'山邊新翼（構想）',refs:[0,5],
  note:'第三層起由臨街的地界後退至少 27 米。這個數字和 89 米的高度上限，取自城市規劃委員會文件所記 2010 年的方案。',pin:['山邊新翼（構想）',[65,-14,56],[12,.92]]},
 {year:2080,title:'跨過舊樓向上建',text:'做法取自第三期：2006 年，新樓層在原有大樓上方升起。這裏假設九層新病房跨過 1956 年的南翼，由獨立支柱承托。舊立面留在下面，中間隔着一層花園。',fields:[['加建','九層，由獨立支柱承托'],['新樓天台','約 86 米（主水平基準以上）']],topic:'上層新翼（構想）',refs:[6,0],
  note:'沒有資料顯示南翼像第一期那樣預留了加建的承載力，所以構想用獨立支柱，不把重量放在舊樓上。支柱、地基和施工方法都沒有計算。',pin:['上層新翼（構想）',[41,-10,80],[40,.92]]},
 {year:2100,title:'院舍與山坡連成一片',text:'假設一條空中花園由新翼接到大樓中層，大樓再添一圈花園，屋後和印度廟旁的護坡重新長滿樹木。1932 年的中院、南翼的立面、沿街石牆和大樓的輪廓仍在原處。',fields:[['保留','中院、南翼立面、沿街石牆'],['氣候參考','本世紀末平均升溫約 2.0 至 3.6℃']],topic:'空中花園（構想）',refs:[3,4,6],
  note:'升溫幅度是天文台對 2081 至 2100 年的推算，與 1995 至 2014 年的平均比較，兩個數字分別對應中等和很高的溫室氣體排放。樹蔭、花園和蓄水池回應更熱、雨更大的天氣，成效沒有計算。',pin:['空中花園（構想）',[16,-3.5,71]]}
].map((s,i)=>({...s,k:i+1,p:8+STEP*(i+1),era:'未來構想',picture:'stills/'+s.year+'.jpg'}))
const years=[2022,...stops.map(s=>s.year)]
const along=p=>{const u=(p-8)/STEP,i=Math.min(years.length-2,Math.floor(u+1e-9));return [i,u-i]}
export const yearLater=p=>{const [i,t]=along(p);return Math.floor(years[i]+(years[i+1]-years[i])*t+1e-6)}
// The stop whose text belongs to p; nothing as long as the campus is still that of 2022.
export const stopAt=p=>{const [i,t]=along(p);return stops[i-1+(t>FROM?1:0)]}
export const growing=p=>{const [,t]=along(p);return t>FROM&&t<.92}
export function pinLater(p){const s=stopAt(p),[name,at,rise]=s.pin,t=along(p)[1],z=rise&&growing(p)?rise[0]+(at[2]-rise[0])*(t-FROM)/(rise[1]-FROM):at[2];return {name,at:[at[0],at[1],z]}}
export const grounds=[
 ['城市規劃委員會','第 979 次會議紀錄（2011 年 4 月 8 日）第 10 段：2010 年，第四期重建位置的高度上限改為 89 米，停車平台一段限為兩層，確保大樓由黃泥涌道後退 27 米',references[25][2]],
 references[9],
 ['碳中和及可持續發展','政府致力在 2050 年前實現碳中和','https://cnsd.gov.hk/tc/climate-ready/'],
 ['香港天文台','年平均溫度推算：2081 至 2100 年較 1995 至 2014 年平均上升約 2.0℃（中等排放）和 3.6℃（很高排放）','https://www.hko.gov.hk/tc/climate_change/proj_hk_temp_mean.htm'],
 ['香港天文台','年最高日雨量推算：同期增加約 16.0%（中等排放）和 28.1%（很高排放）','https://www.hko.gov.hk/tc/climate_change/proj_hk_rainfall_rx1day.htm'],
 references[13],references[4]
]
export const ASSUMED=[
 ['年份','五個年份全屬假設。2050 年對照香港的碳中和目標，2100 年是天文台推算的終點，其餘三個年份只為分開各個階段而設。'],
 ['範圍','新建部分只用院方已經建有樓宇或平台的土地。印度廟、馬路和鄰近樓宇都不改動，街道、車輛和衣着停留在 2022 年的樣子。院外只假設屋後和印度廟旁的護坡重新長出樹木，沒有考慮業權和斜坡安全。'],
 ['高度','新樓最高約 86 米（主水平基準以上），低於 2010 年方案的 89 米。第三層起由臨街地界後退至少 27 米。現行限制可能不同，以最新的法定圖則為準。'],
 ['次序','先改天台，再改地面，然後拆建和加建，最後接上空中花園。拆建和加建的階段每次只動一座樓，其餘照常運作，做法參考第三期在運作中的主樓上加建。'],
 ['保留','1932 年的中院、1956 年南翼的立面、沿街石牆和李樹培院大樓的輪廓。'],
 ['沒有計算','結構、斜坡、交通、醫療需要、成本和審批。畫面不能用來判斷工程是否可行。']
]
