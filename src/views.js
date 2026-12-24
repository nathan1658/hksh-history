// Seven public roadside panoramas inspected on Google Maps, photographed in January 2024.
// Panorama images remain on Google. Eye elevations are estimates, not surveyed heights.
export const satellite='https://www.google.com/maps/@?api=1&map_action=map&center=22.26946,114.18282&zoom=18&basemap=satellite'
export const views=[
 ['馬場彎位','李樹培院的兩面玻璃在轉角內折，設備層有一排深色開口。右方是較低的白色院舍。',22.2698585,114.183358,211,39,'ikR0KxcJPJzs1MLyVN6nCA',2.9,89],
 ['山村道入口','高座在入口上方懸挑。銀色圓柱之間是車道，左邊有一條沿牆樓梯。',22.2691983,114.1835611,286,14,'LtcgErIYrTsylPXljm_2Qg',6.81,83],
 ['山光道路口','兩組轉角玻璃的底部一高一低。從柱下望進去，可以看見抬高的落客平台。',22.2692954,114.183602,240,16,'F1Uxf6b3cdLO-Hi1cZitfg',5.88,86],
 ['院名石牆','雙語院名牌立在花槽與白色飾面之間。沿斜路下望，可見石牆逐漸露出。',22.269423,114.183469,257,5,'9By_wJuaE2Lg8rVSTLZDZg',4.89,87],
 ['黃泥涌道','街道低於院內平台。留意石牆、上方通風百葉，以及接連中院的有蓋通道。',22.2698374,114.1831735,210,23,'Pn4Tj1MWNu0uwhYBEyooXw',2.95,86],
 ['李樹芬院','白色立面的窗列由淡綠色直帶分隔，右端向印度廟一側逐級降低。',22.2701079,114.1829156,218,19,'sE2AJozU_4Ss2zKwzIK5Gg',2.95,86],
 ['印度廟旁','從巴士站向東南望，印度廟較貼近行人路，高座從後方露出。廟身在 2022 年仍是粉紅色，其後才髹上街景所見的橙色。電車線沿馬場彎曲。',22.2703271,114.1825232,150,19,'Ne5fAqaTv99GrGPq1Qu1Ug',2.76,86]
].map(([name,note,lat,lon,hd,pitch,id,height,vfov])=>{
 const E=(lon-114.18294)*103069,N=(lat-22.26931)*110740
 // Where the rig stands: site x and y, no height (it takes the street's own), the bearing it looks back from, tilt, and a distance of nothing.
 const x=-.74968*E+.6618*N,y=-.6618*E-.74968*N,pose=[x,y,null,((131.4-hd)%360+360)%360,-pitch,0,vfov]
 return {name,note,lat,lon,hd,pitch,pose,E,N,id,url:'https://www.google.com/maps/@?api=1&map_action=pano&pano='+id+'&viewpoint='+lat+','+lon+'&heading='+hd+'&pitch='+pitch+'&fov=90'}
})
