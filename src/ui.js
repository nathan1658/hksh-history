import {views,satellite} from './views.js'
import survey from './blocks.json'
import {geo} from './geo.js'
import {chapters,references} from './history.js'
export const $=k=>document.querySelector(k),$$=k=>[...document.querySelectorAll(k)]
export const icons={
 dawn:'<path d="M3 18.5h18M6.5 18.5a5.5 5.5 0 0 1 11 0M12 9.5V5m0 0L9.6 7.2M12 5l2.4 2.2M4.6 12.4l1.6 1.2m13.2-1.2-1.6 1.2"/>',
 day:'<circle cx="12" cy="12" r="4.2"/><path d="M12 3v2.4m0 13.2V21M3 12h2.4m13.2 0H21M5.6 5.6l1.7 1.7m9.4 9.4 1.7 1.7m0-12.8-1.7 1.7m-9.4 9.4-1.7 1.7"/>',
 dusk:'<path d="M3 18.5h18M6.5 18.5a5.5 5.5 0 0 1 11 0M12 5v4.5m0 0L9.6 7.3M12 9.5l2.4-2.2M4.6 12.4l1.6 1.2m13.2-1.2-1.6 1.2"/>',
 night:'<path d="M19.6 14.6A8.2 8.2 0 0 1 9.4 4.4a8.2 8.2 0 1 0 10.2 10.2Z"/>',
 rain:'<path d="M7.2 14.5a4 4 0 0 1-.3-8 5.6 5.6 0 0 1 10.7 1.6 3.3 3.3 0 0 1-.4 6.4M8.8 17.2l-1 2.6m5-2.6-1 2.6m5-2.6-1 2.6"/>',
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
 fly:'<path d="M21.5 2.5 2.5 10.2l7.4 3.9 3.9 7.4zM21.5 2.5 9.9 14.1"/>',
 walk:'<path d="M8.2 3.2c2 0 3.1 2 2.9 4.6-.1 1.9-.8 3-.8 4.3H6c0-1.5-.9-2.7-.9-4.7 0-2.4 1.2-4.2 3.1-4.2Zm-2 11.7h4c.2 1.9-.5 3-1.9 3s-2.2-1.1-2.1-3Zm9.7-8.2c1.9 0 3.1 1.8 3.1 4.2 0 2-.9 3.2-.9 4.7h-4.3c0-1.3-.7-2.4-.8-4.3-.2-2.6.9-4.6 2.9-4.6Zm-2 11.7h4c.1 1.9-.7 3-2.1 3s-2.1-1.1-1.9-3Z"/>',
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
export const cite=([title,desc,url])=>'<a class="source" href="'+url+'"'+rel+'><strong>'+title+'</strong><span>'+desc+'</span><i>'+icon('arrowUp')+'</i></a>'
function source(n){
 const [title,desc,url]=references[n],unavailable=[3,5,17].includes(n)
 let inner='<strong>'+title+'</strong><span>'+desc+(unavailable?'　·　原網址已失效':'')+'</span>'
 return unavailable?'<div class="source">'+inner+'</div>':'<a class="source" href="'+url+'"'+rel+'>'+inner+'<i>'+icon('arrowUp')+'</i></a>'
}
const CC='<a href="https://creativecommons.org/licenses/by/4.0/"'+rel+'>CC BY 4.0</a>',CC3='<a href="https://creativecommons.org/licenses/by/3.0/"'+rel+'>CC BY 3.0</a>'
export const rows=l=>'<div class="commands basis">'+l.map(([a,b])=>'<div><b>'+a+'</b><span>'+b+'</span></div>').join('')+'</div>'
// How far the model can be trusted, step by step.
const TRUST=[
 ['按測量','現存院舍及院外約 1.2 公里內樓宇的輪廓、底部和頂部標高，取自地政總署「建築物」圖層。道路、電車軌和山形取自公開的地圖及地形資料。'],
 ['按照片','已拆卸或改建的院舍沒有圖則可用。模型由歷年照片反推鏡頭位置，再求出樓宇的位置、層高和開間。現存院舍的開窗、折角、平台和入口按 Google 街景量度，背面和天台按 Google 地球的立體影像量度。'],
 ['推算','用色、室內、舊院舍的背面和夜間亮燈的房間；1922 年由大閘到花園的路；1925 年泥石流的確實路線；1928 年病房的位置和外形；花園外牆後移、大宅改建和拆卸、南翼露台圍封的年份；施工期間每層的日期；鄰近樓宇的落成年份、早年的街道設施、樹林和海岸線；遠處約五千幢樓宇的高度。'],
 ['虛構','行人、招牌字號、廣告、車輛編號和路線，以及馬場賽事，只用來表達年代。天氣和燈光並非當日紀錄。'],
 ['構想','2022 年以後的五個階段，全屬本頁按現有模型的推想，並非院方規劃。依據和假設列在該段時間軸的說明裏。']
]
// Everybody whose data, pictures or recordings are in here, with the words they ask for.
const CREDITS=[
 ['樓宇測量','© 香港特別行政區政府及相關機構。改編自空間數據共享平台的地政總署「建築物」圖層。'],
 ['街道地圖','© <a href="https://www.openstreetmap.org/copyright"'+rel+'>OpenStreetMap 貢獻者</a>、<a href="https://overturemaps.org/"'+rel+'>Overture Maps Foundation</a>，按 <a href="https://opendatacommons.org/licenses/odbl/1-0/"'+rel+'>ODbL 1.0</a> 使用。由此整理的<a href="data/city.bin.gz" download>城市資料檔</a>以相同授權開放。'],
 ['樓宇輪廓','部分取自 Shi 等人的<a href="https://doi.org/10.5281/zenodo.8174931"'+rel+'>東亞樓宇輪廓數據</a>（'+CC+'），經簡化。'],
 ['地形','<a href="https://registry.opendata.aws/terrain-tiles/"'+rel+'>Terrain Tiles</a> by Mapzen。SRTM 及 GMTED2010 由美國地質調查局提供，ETOPO1 由美國國家海洋及大氣管理局提供。'],
 ['土地覆蓋','<span lang="en">© <a href="https://esa-worldcover.org/en"'+rel+'>ESA WorldCover</a> project 2021, contains modified Copernicus Sentinel data (2021) processed by the ESA WorldCover consortium</span>（'+CC+'）'],
 ['樹冠高度','<a href="https://arxiv.org/abs/2304.07213"'+rel+'>Canopy Height Map</a>，Meta（Data for Good），由 Taylor Geospatial Engine Labs 整理（'+CC+'），經改編。'],
 ['物料貼圖','牆身、地面、屋頂和樹皮的貼圖、窗內的房間，以及途人的面孔、衣紋和頭髮，以 OpenAI 圖像模型經 Codex 生成。污漬、葉片和雲由程式繪製。早期模型的物料取自 <a href="https://polyhaven.com/license"'+rel+'>Poly Haven</a>（CC0）。'],
 ['鋼琴','Salamander Grand Piano V3，Alexander Holm（'+CC3+'）'],
 ['獨奏樂器','管樂、銅管、豎琴和大提琴取自 tonejs-instruments，N. P. Brosowsky（'+CC3+'）'],
 ['樂團','MuseScore General，S. Christian Collins（MIT）。弦樂為 VSCO 2 Community Edition，Versilian Studios（CC0）。圓號組和定音鼓為 FluidR3 GM，Frank Wen（MIT）。各樂器樣本均經調音、濾波和混音。']
]
// own: title and contents from elsewhere (ideas.js)
export function openDialog(type,idx,photo,c=chapters[idx],own){
 const popup=$('#popup')
 const key=$('.kicker'),content=$('#content')
 popup.className=type==='archive'?'largePhoto':type;let html=''
 if(own){
  key.textContent=own.key;html=own.html
 }else if(type==='help'){
  key.textContent='操作指南'
  html='<h2>院舍導覽與簡報操作</h2><div class="commands">'+[
   ['紀錄片','觀看即時運算的紀錄片《山村道二號》，片長 4 分 40 秒。空白鍵播放或暫停，左右鍵跳章，加按 Shift 移動四秒，C 切換字幕，M 開關聲音，Esc 離開。暫停時可拖動環視四周。','T'],
   ['時間天氣','在清晨、日間、黃昏、入夜和雨天之間切換。日間太陽的位置按跑馬地的經緯度推算。','L'],
   ['逐章講解','按左右方向鍵，或點選下方年份。','←　→'],
   ['播放暫停','按播放鍵，或用空白鍵暫停年代推進。','空白鍵'],
   ['未來構想','從 2022 年的院舍接着推想，分五個階段直到 2100 年。全屬本頁的構想，並非院方規劃。再按一次返回院史。','U'],
   ['查看工程','慢慢拖動時間軸，停在施工階段，看樓宇逐層搭建。按右下角的倍數可切換速度。','0.5× – 2×'],
   ['調整視角','拖動旋轉，滾動或雙指開合縮放，按住 Shift 拖動可平移。在街景中，滾動會沿街前行。','＋　−'],
   ['自由飛行','W、A、S、D 移動，空白鍵上升，Ctrl 或 C 下降，按住 Shift 加速，滑鼠環視。Esc 釋放滑鼠，再按一次返回全景。','G'],
   ['第一身步行','走進當年的街道和庭園。W、A、S、D 步行，按住 Shift 奔跑，空白鍵跳躍，滑鼠環視。左右方向鍵仍可切換年代。','H'],
   ['重設視角','點選建築名稱可近看，按重設鍵返回。','R'],
   ['今昔對照','選取兩個年份，左右拉動分隔線比較同一地點。','C'],
   ['街景對照','站到七個 Google 街景的位置，朝同一方向觀看模型。左右鍵切換位置，Esc 返回院史。','V'],
   ['查看地圖','點選左下角地圖，對照現代街道與院舍。','M'],
   ['繪圖品質','開啟時會按裝置自動選擇品質。畫面不夠順暢時，可切換至流暢模式。','Q'],
   ['全螢幕','適合簡報。按 Esc 關閉彈窗或離開全螢幕。','F'],
   ['收起說明','只看畫面：說明和標題收起，三維畫面佔滿視窗，時間軸留在下方。手機會同時進入全螢幕。按「顯示說明」返回。','I'],
   ['街景動態','暫停或繼續行人、車輛、樹木和雲層的活動。<button id="stir" type="button"></button>','S'],
   ['想像圖冊','翻閱早期以 AI 繪製的想像圖。這些圖像與現時的模型無關。','P']
  ].map(([name,desc,k])=>'<div><b>'+name+'</b><span>'+desc+'</span><kbd>'+k+'</kbd></div>').join('')+'</div><p class="fine">時間軸以里程碑分段。各段長度並不代表相同年數，工程過程為示意動畫。裝置未能使用 WebGL 2 時，網頁會改為顯示各年份的靜態畫面，時間軸與圖文照常可用。</p><p class="fine">在手機瀏覽器的選單把網頁加到主畫面，便可像應用程式一樣開啟，不顯示網址列。開啟時仍要連接網絡。</p>'
 }else if(type==='sources'){
  key.textContent='史料來源　/　'+c.year
  let other=references.map((_,i)=>i).filter(i=>(i<13||i>16)&&!c.refs.includes(i))
  html='<h2>'+c.title+'</h2><p>'+c.note+'</p><div class="sourceset">'+c.refs.map(source).join('')+'</div><h3>測量與推算</h3><p>院址為跑馬地山村道 2 號。模型可以說明院舍如何一步步改變，不能用來量度實際的工期或尺寸。</p>'+rows(TRUST)+'<p class="fine">地政總署記錄李樹培院底部和頂部的標高為 11.2 及 151.7 米，相差 140.5 米。舊照片、街景和航拍影像只用作量度，沒有嵌入網頁，也沒有用作貼圖。模型沒有重建地庫，地下部分只在文字列明。</p><h3>圖像與聲音</h3><p>三維場景、今昔對照和紀錄片《山村道二號》都由同一個模型即時運算。模型的外形按史料和測量重建；牆身、地面等物料的貼圖、窗內的房間，以及途人的面孔和衣紋，是用 AI 生成的相片，並非實地拍攝，也不是真人，房間的陳設純屬想像。紀錄片的配樂為影片而作，環境聲由程式合成。</p><p>較早期的 AI 想像圖另行存放，其中的建築細節與史實及現時的模型都有出入。</p><div class="maplinks"><button id="openBook">翻閱 AI 想像圖冊</button></div><h3>街景對照位置</h3><p>七個位置都按 2024 年 1 月的 Google 街景核對。</p><div class="sourceset">'+views.map((v,i)=>'<a class="source" href="'+v.url+'"'+rel+'><strong>0'+(i+1)+'　'+v.name+'</strong><span>Google 街景　'+v.lat+'° N　'+v.lon+'° E　方向 '+v.hd+'°</span><i>'+icon('arrowUp')+'</i></a>').join('')+'</div><h3>地圖及樓宇資料</h3><div class="sourceset">'+[13,14,15,16].map(source).join('')+'</div><details><summary>其他文獻與圖資</summary><div class="sourceset">'+other.map(source).join('')+'</div></details><h3>資料來源及授權</h3>'+rows(CREDITS)+'<p class="fine">此為獨立歷史重構，與養和醫療集團沒有從屬關係。養和的院徽和名稱屬其擁有人所有，此處只用來辨識建築物。院方照片版權屬養和及原權利人。</p><details><summary>軟件及字體授權</summary><pre id="license"></pre></details>'
 }else if(type==='map'){
  key.textContent='院舍位置　/　現代地圖'
  html='<h2>香港跑馬地山村道 2 號</h2><svg role="img" aria-label="跑馬地馬場以南的養和醫院及鄰近道路" class="bigmap" viewBox="-186 -167 375 308">'+mapLayers(false)+'</svg><div class="mapkey"><span>養和院舍</span><span>電車軌道</span><span>綠地</span></div><p class="fine">院址參考點　22.26931° N　114.18294° E<br>深綠色為現代院舍，米白色細線為院內行車路線。底圖 © OpenStreetMap 貢獻者。院舍輪廓取自香港特別行政區政府地政總署空間數據共享平台，相關知識產權歸政府及相關機構所有。</p><div class="maplinks">'+ext('Google 衛星圖',satellite)+ext('Google 地圖','https://www.google.com/maps/@22.26946,114.18282,19z')+ext('OpenStreetMap','https://www.openstreetmap.org/?mlat=22.26931&mlon=114.18294#map=18/22.26931/114.18294')+ext('© OpenStreetMap 貢獻者','https://www.openstreetmap.org/copyright')+'</div>'
 }else{
  key.textContent='院舍重構　/　'+c.frameYear+' 年'
  html='<h2>'+c.title+'</h2><div class="plate"><img alt="'+c.frameYear+' 年建築重構" src="'+photo+'"></div><p>'+c.note+'</p><h3>院方史料</h3><p>'+c.caption+'</p><div class="maplinks">'+ext('查看院方原圖','https://www.hksh.com/A100/timelines/images/'+c.archive+'a-tc.jpg')+ext('養和醫院網頁','https://www.hksh.com/zh-hk/about-hksh/li-shu-fan-medical-foundation/hong-kong-sanatorium-hospital')+'</div>'
 }
 content.innerHTML=html
 if($('#license'))$('#license').textContent=$('#licenses').textContent
 popup.setAttribute('aria-label',key.textContent);popup.showModal();popup.scrollTop=0;content.scrollTop=0
}
