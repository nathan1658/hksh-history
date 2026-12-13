import {build} from 'esbuild'
import fs from 'node:fs'
const read=f=>fs.readFileSync(f,'utf8')
const materials=Object.fromEntries(fs.readdirSync('docs/materials').filter(f=>f.endsWith('.webp')).sort().map(f=>[f.slice(0,-5),'materials/'+f]))
for(const f of ['model/campus.glb.gz','fonts/song.woff2','video/timelapse.mp4', ...Object.values(materials)]){
 if(!fs.statSync('docs/'+f).size)throw Error('Missing asset '+f)
}
for(const font of ['newsreader','manrope']){
 fs.copyFileSync('node_modules/@fontsource-variable/'+font+'/files/'+font+'-latin-'+(font==='manrope'?'wght':'standard')+'-normal.woff2','docs/fonts/'+font+'.woff2')
}
await build({entryPoints:['src/app.js'],bundle:true,minify:true,target:'es2021',outfile:'docs/site.js',legalComments:'inline',define:{__MATERIALS__:JSON.stringify(materials)}})
const licenses=['three','fflate','@fontsource-variable/newsreader','@fontsource-variable/manrope','@fontsource/noto-serif-tc'].map(p=>p+'\n'+read('node_modules/'+p+'/LICENSE')).join('\n\n')
const html=read('src/template.html').replace('__THEATRE__',()=>read('src/cinema/screen.html')).replace('__LICENSES__',()=>licenses.replace(/<\/script/ig,'<\\/script'))
if(/__[A-Z]+__/.test(html))throw Error('Missing template value')
fs.writeFileSync('docs/site.css',read('src/screen.css')+'\n'+read('src/cinema/player.css'))
fs.writeFileSync('docs/index.html',html)
console.log('Published files built in docs/')
