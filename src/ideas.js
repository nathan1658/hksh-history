// What the page says about the years after 2022 when somebody asks for the grounds or a larger picture. Only the page needs it, not the file that draws.
import {cite,rows} from './ui.js'
import {MARK,ASSUMED,grounds} from './future.js'
const ideas={
 sources:c=>'<h2>構想依據與假設</h2><p>2022 年以後的畫面，是本頁按現有的三維模型推想出來的，用來想像這個院址可以怎樣慢慢改變。這只是其中一種可能，不代表將來真會這樣發展，也不是養和醫院或任何機構的規劃，未經院方認可。</p><p>院方另有第四期重建項目在籌劃。這裏的構想與它無關，也沒有參照它的設計，只借用了公開規劃文件中的高度上限和後退距離。</p><h3>'+c.year+' 年　'+c.title+'</h3><p>'+c.text+'</p><p>'+c.note+'</p><div class="sourceset">'+c.refs.map(n=>cite(grounds[n])).join('')+'</div><h3>假設</h3>'+rows(ASSUMED)+'<h3>參考資料</h3><div class="sourceset">'+grounds.filter((g,n)=>!c.refs.includes(n)).map(cite).join('')+'</div>',
 archive:c=>'<h2>'+c.year+' 年　'+c.title+'</h2><div class="plate whole"><img alt="'+c.year+' 年構想圖，非院方規劃" src="'+c.picture+'"></div><p>'+c.text+'</p><p class="fine">圖像由本頁的三維模型繪製，只供想像，並非院方規劃。依據和假設見「構想的依據與假設」。</p>'
}
export const idea=(kind,c)=>c.k&&ideas[kind]&&{key:MARK,html:ideas[kind](c)}
