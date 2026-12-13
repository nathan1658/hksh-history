import {views,satellite} from './views.js'
import survey from './blocks.json'
import {geo,ss} from './geo.js'
import {chapters,references} from './history.js'
export const $=k=>document.querySelector(k),$$=k=>[...document.querySelectorAll(k)]
export const icons={
 cc:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 11h3m3 0h6M6 15h6m3 0h3"/>',
 movie:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m10 9 5 3-5 3zM6 4v16M18 4v16M2 9h4m12 0h4M2 15h4m12 0h4"/>',
 sound:'<path d="m3 9 4 0 5-4v14l-5-4H3zM15.7 8.6a5 5 0 0 1 0 6.8M18 5.8a8 8 0 0 1 0 12.4"/>',
 silence:'<path d="m3 9 4 0 5-4v14l-5-4H3zM16 9.5l5 5m0-5-5 5"/>',
 lens:'<path d="M3 8a2 2 0 0 1 2-2h2.5l1.7-2h5.6l1.7 2H19a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="12.8" r="4.3"/>',
 left:'<path d="m14.9 5-7 7 7 7"/>',right:'<path d="m9.1 5 7 7-7 7"/>',
 tram:'<rect x="5" y="5" width="14" height="14" rx="3"/><path d="M12 5V2M8 2h8M5 13h14M8 19l-2 3m10-3 2 3M5 8h14M12 8v5M8.5 16h.05m6.9 0h.05" />',
 compare:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M12 2.4v19.2M8.5 9.5 6 12l2.5 2.5m7-5L18 12l-2.5 2.5"/>',
 book:'<path d="M12 6c-3-2-6-2.5-10-1v14c4-1.4 7-1 10 1 3-2 6-2.4 10-1V5c-4-1.5-7-1-10 1Zm0 0v14"/>',
 help:'<circle cx="12" cy="12" r="9.5"/><path d="M9.4 9a2.75 2.75 0 1 1 4.2 2.4c-1.25.8-1.6 1.22-1.6 2.4m0 3.2v.1" stroke-width="2"/>',
 max:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
 min:'<path d="M9 3v6H3m12-6v6h6m0 6h-6v6M3 15h6v6"/>',
 cube:'<path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10"/>',
 person:'<circle cx="13.2" cy="4" r="1.8"/><path d="m6 13 1-4 5-1.6 3.2 4.4 3.8.8M12 8l-1.4 6 4.5 2.5 1.4 5m-6-7.5L9 18l-3.5 3"/>',
 top:'<path d="m12 3 10 5-10 5L2 8l10-5Zm-10 9 10 5 10-5M2 16l10 5 10-5"/>',
 mapPin:'<path d="M20.7 10c0 5.8-8.7 12.5-8.7 12.5S3.3 15.8 3.3 10a8.7 8.7 0 1 1 17.4 0Z"/><circle cx="12" cy="10" r="3.25" fill="#faf6e7"/>',
 tag:'<path d="M3 4h9l9 9-8 8-10-10Z"/><circle cx="7.8" cy="8.5" r="1.48"/>',
 plus:'<path d="M4 12h16M12 4v16"/>',minus:'<path d="M4 12h16"/>',reset:'<path d="M3 5v6h6M3.4 10a8.9 8.9 0 1 1 .9 6.5"/>',
 arrowUp:'<path d="M5 19 19 5M6 5h13v13"/>',expand:'<path d="M14 3h7v7M3 14v7h7m11-18-7 7M3 21l7-7"/>',
 prev:'<path d="M6 5v14M18.5 5.5 9 12l9.5 6.5Z" stroke-width="1.7"/>',
 next:'<path d="M18 5v14M5.5 5.5 15 12l-9.5 6.5Z" stroke-width="1.7"/>',
 play:'<path d="M6.9 4.8a.75.75 0 0 1 1.13-.64l12 7.18a.76.76 0 0 1 0 1.32l-12 7.18a.75.75 0 0 1-1.13-.64Z"/>',
 pause:'<path d="M6 5h3.4v14H6zm8.6 0H18v14h-3.4z"/>',
 close:'<path d="M5 5l14 14M19 5 5 19"/>',
 drag:'<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v4"/>',
 replay:'<path d="M3.5 4v6h6M3.5 10a8.7 8.7 0 1 1 .8 6" fill="none" stroke-width="2.1"/>'
}
export const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[k]+'</svg>'
export function init(){for(let tag of $$('[data-i]'))tag.innerHTML=icon(tag.dataset.i)}
const north=([x,y])=>[-.74968*x-.6618*y,-.6618*x+.74968*y].map(n=>n.toFixed(1)).join(',')
const path=pts=>'M'+pts.map(north).join(' ')
export function mapLayers(mini){
 const groups=[]
 const lines=(d,stroke,width,fill='none',extra='')=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'" stroke-linejoin="round" stroke-linecap="round" '+extra+'/>'
 groups.push('<rect x="-300" y="-350" width="680" height="700" fill="#e9e5d8"/>',lines('M-65 -350H380V-150L144 -119 95 -86 45 -76 -20 -87 -65 -120ZM-280 20 -103 -24 -62 67 -48 228H-330Z','none',0,'#c8d4b8'))
 groups.push(lines(geo.parks.map(p=>path(p)+'Z').join(''),'none',0,'#c4d3b1'))
 groups.push(lines(geo.houses.map(b=>path(b[6])+'Z').join(''),'#c6c3b3',.38,'#d4cfc1'))
 for(let [name,p,w]of geo.roads){if(w<4)continue;groups.push(lines(path(p),'#fffdf4',w+1.9))}
 groups.push(lines('M108 -53 L126 -57 137 -61 150 -74 167 -106','#bd944f',mini?2.6:1.68,'none','stroke-dasharray="3.7 3"'));groups.push(lines(path(geo.route),'#bd944f',mini?2.6:1.68,'none','stroke-dasharray="3.7 3"'))
 groups.push(lines(path(geo.site)+'Z','#4a7665',1,'#84a893','fill-opacity=".55"'))
 for(let id of [301506,301501,243532,336922,336916,301504])groups.push(lines(path(survey.blocks[id][4])+'Z','#f4f4e7',.8,[301501,243532].includes(id)?'#64917a':'#276855'))
 for(let [name,pts,w]of geo.roads)if(!name&&w<4&&Math.hypot(...pts[0])<54)groups.push(lines(path(pts),'#fbf7e2',1.32))

 if(!mini){
  const txt=(x,y,txt,a=0,col='#526859',s=8.1)=>'<text text-anchor="middle" transform="translate('+x+' '+y+') rotate('+a+')" font-size="'+s+'" font-weight="630" fill="'+col+'" style="paint-order:stroke;stroke:#f7f4e5;stroke-width:2.5;stroke-linejoin:round">'+txt+'</text>'
  groups.push(txt(30,-139,'跑馬地馬場',0,'#536f41',12),txt(-159,-100,'巴斯墳場',0,'#617659'),txt(-86,-56,'黃泥涌道',-39),txt(69,2,'山光道',46),txt(62,84,'山村道',83),txt(142,26,'奕蔭街',0),txt(-67,91,'跑馬地',0,'#697553',14),txt(131,-82,'跑馬地電車總站',0,'#957130',8.2))
  for(let [x,y,X,Y,label]of [[-24,-44,-74,-100,'李樹芬院'],[-14,-13,-111,27,'中院'],[21,10,-39,54,'李樹培院']]){
   groups.push(lines('M'+x+' '+y+' L'+X+' '+Y,'#0f4335',.98),'<circle cx="'+x+'" cy="'+y+'" r="2.6" fill="#f7db91" stroke="#124939"/>','<rect x="'+(X-28)+'" y="'+(Y-8.1)+'" rx="2.1" width="56" height="16.2" fill="#103c33"/><text x="'+X+'" y="'+(Y+2.8)+'" font-weight="600" text-anchor="middle" fill="#fcf8ed" font-size="8.4">'+label+'</text>')
  }
  groups.push('<g transform="translate(-160,-135)" fill="#204739"><text font-size="10" font-weight="bold" text-anchor="middle" y="-12">N</text><path d="M0 -8 5 8 0 4 -5 8Z"/></g><path d="M-163 120v5h50v-5" fill="none" stroke="#244235"/>'+txt(-138,117,'50 m',0,'#244235',7.8))
 }
 return groups.join('')
}
export function miniMap(){$('#mini').innerHTML=mapLayers(true)}
const rel=' target="_blank" rel="noopener noreferrer"'
const ext=(s,url)=>'<a href="'+url+'"'+rel+'>'+s+' <i>'+icon('arrowUp')+'</i></a>'
function source(n){
 const [title,desc,url]=references[n],unavailable=[3,5,17].includes(n)
 let inner='<strong>'+title+'</strong><span>'+desc+(unavailable?'　·　原網址已失效':'')+'</span>'
 return unavailable?'<div class="source">'+inner+'</div>':'<a class="source" href="'+url+'"'+rel+'>'+inner+'<i>'+icon('arrowUp')+'</i></a>'
}
export function openDialog(type,idx,photo,c=chapters[idx]){
 const popup=$('#popup')
 const key=$('.kicker'),content=$('#content')
 popup.className=type==='archive'?'largePhoto':type;let html=''
 if(type==='help'){
  key.textContent='操作指南'
  html='<h2>院舍導覽與簡報操作</h2><div class="commands">'+[
   ['工程延時','按 T 觀看由馬場望向養和的百年定鏡。再按 T 返回。空白鍵播放或暫停，1 至 8 跳章，左右鍵移動五秒，按逗號或句號逐格查看，按 C 開關工程字幕，按 M 開關配樂，按 I 查看史料。','T'],
   ['寫實重構','在九個年份與沿街位置看 AI 重構靜態圖。按 P 切回對應的可旋轉模型。','P'],
   ['放大重構圖','在寫實圖按 E，點選細節、用滾輪或雙指放大，拖動平移，左右鍵翻閱，Esc 返回。','E'],
   ['繪圖品質','精細模式增加像素和抗鋸齒取樣。簡報電腦較慢時，可切換流暢模式。','Q'],
   ['逐章講解','按左右方向鍵，或點選下方年份。','←　→'],
   ['播放或暫停','按播放鍵，或用空白鍵暫停年代推進。','空白鍵'],
   ['查看工程','慢慢拖動時間軸，停在施工階段。按右下角倍速可切換速度。','0.5× – 2×'],
   ['調整視角','拖動旋轉，滾動或雙指開合縮放。按住 Shift 拖動可平移。','＋　−'],
   ['重設視角','點選建築名稱可近看，按重設鍵返回。','R'],
   ['今昔對照','選取兩個年份，左右拉動分隔線比較同一地點。','C'],
   ['實景核對','按左右鍵切換七個街景位置。點選 Google 街景核對同一方向，按 Esc 返回院史。','V'],
   ['查看地圖','點選左下角地圖，對照現代街道與院舍。','M'],
   ['簡報模式','切換全螢幕。按 Esc 關閉彈窗或離開全螢幕。','F'],
   ['街景動態','暫停或繼續行人與車輛活動。','S']
  ].map(([name,desc,k])=>'<div><b>'+name+'</b><span>'+desc+'</span><kbd>'+k+'</kbd></div>').join('')+'</div><p class="fine">時間軸以里程碑分段。各段長度並不代表相同年數，工程過程為示意動畫。靜態預覽模式保留章節畫面、時間軸與圖文，啟用 WebGL 2 後可使用 3D 操作與今昔對照。</p>'
 }else if(type==='sources'){
  key.textContent='史料來源　/　'+c.year
  let other=references.map((_,i)=>i).filter(i=>i<13&&!c.refs.includes(i))
  html='<h2>'+c.title+'</h2><p>'+c.note+'</p><div class="sourceset">'+c.refs.map(source).join('')+'</div><h3>圖像與模型</h3><p>標有「AI 寫實重構」的是根據 3D 鏡位繪製的靜態想像圖。樹木、窗數、機電、交通、人物、招牌、街道及局部外牆可能與史實或模型不同。對照圖取自馬場定鏡重構影片。院方史料以外部連結提供。建築動畫、今昔對照與自由視角直接使用 Blender 幾何模型。部分植物及物料取自 <a href="https://polyhaven.com/license" target="_blank" rel="noopener">Poly Haven（CC0）</a>。</p><h3>重建方法與限制</h3><p>院址為跑馬地山村道 2 號。現代樓宇按香港特別行政區政府地政總署「建築物」圖層的輪廓及標高建模，道路及電車線參考 OpenStreetMap。用 Google 地圖、衛星圖及 2024 年 1 月街景核對折角、開窗、平台及入口。相機高度、街道坡度、各層分佈及反光是估算。早年院舍的外形、比例、色彩與花園，按院史照片推算。</p><p>年份標示已知的院史事件。拖動時的搭建次序、施工進度、街景、服飾及車流屬示意，並無逐年實測。未展示建築內部或地庫。</p><h3>沿街核對位置</h3><div class="sourceset">'+views.map((v,i)=>'<a class="source" href="'+v.url+'"'+rel+'><strong>0'+(i+1)+'　'+v.name+'</strong><span>Google 街景　'+v.lat+'° N　'+v.lon+'° E　方向 '+v.hd+'°</span><i>'+icon('arrowUp')+'</i></a>').join('')+'</div><h3>地圖及樓宇資料</h3><div class="sourceset">'+[13,14,15,16].map(source).join('')+'</div><p class="fine">2024 年 1 月街景只作現代外觀比對，沒有嵌入街景或衛星照片。地政總署記錄李樹培院底部及頂部標高為 11.2 及 151.7 米，兩者相差 140.5 米。天台裝飾、機電設備及樓層分界按照片推算。政府數據取自空間數據共享平台，知識產權屬香港特別行政區政府及相關機構。</p><details><summary>其他文獻與圖資</summary><div class="sourceset">'+other.map(source).join('')+'</div></details><p class="fine">此為獨立歷史重構，與養和醫療集團沒有從屬關係。院方照片版權屬養和及原權利人。地圖 © '+ext('OpenStreetMap 貢獻者','https://www.openstreetmap.org/copyright')+'，按 ODbL 使用。地形資料來自 Mapzen Terrain Tiles，全球 GMTED2010 及 SRTM 數據由美國地質調查局提供。</p><details><summary>軟件及字體授權</summary><pre id="license"></pre></details>'
 }else if(type==='map'){
  key.textContent='院舍位置　/　現代地圖'
  html='<h2>香港跑馬地山村道 2 號</h2><svg role="img" aria-label="跑馬地馬場以南的養和醫院及鄰近道路" class="bigmap" viewBox="-186 -167 375 308">'+mapLayers(false)+'</svg><div class="mapkey"><span>養和院舍</span><span>電車軌道</span><span>綠地</span></div><p class="fine">院址參考點　22.26931° N　114.18294° E<br>深綠色為現代院舍，米白色細線為院內行車路線。底圖 © OpenStreetMap 貢獻者。院舍輪廓取自香港特別行政區政府地政總署空間數據共享平台，相關知識產權歸政府及相關機構所有。</p><div class="maplinks">'+ext('Google 衛星圖',satellite)+ext('Google 地圖','https://www.google.com/maps/@22.26946,114.18282,19z')+ext('OpenStreetMap','https://www.openstreetmap.org/?mlat=22.26931&mlon=114.18294#map=18/22.26931/114.18294')+ext('© OpenStreetMap 貢獻者','https://www.openstreetmap.org/copyright')+'</div>'
 }else{
  key.textContent='馬場定鏡　/　'+c.frameYear+' 年重構'
  html='<h2>'+c.title+'</h2><div class="plate"><img alt="'+c.frameYear+' 年建築重構" src="'+photo+'"></div><p>'+c.note+'</p><h3>院方史料</h3><p>'+c.caption+'</p><div class="maplinks">'+ext('查看院方原圖','https://www.hksh.com/A100/timelines/images/'+c.archive+'a-tc.jpg')+ext('養和百周年年表','https://www.hksh.com/A100/zh-hant/a100.html')+'</div>'
 }
 content.innerHTML=html
 if($('#license'))$('#license').textContent=$('#licenses').textContent
 popup.setAttribute('aria-label',key.textContent);popup.showModal();popup.scrollTop=0;content.scrollTop=0
}
