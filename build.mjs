import {build} from 'esbuild'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
const read=f=>fs.readFileSync(f,'utf8')
// Everything the page asks for at run time has to be in docs/ already; plugins lets a development build stand in for unfinished parts.
export async function publish({out='docs/',plugins=[],minify=true,check=true}={}){
 if(check)for(const f of ['data/city.bin.gz','fonts/song.woff2','fonts/sign-serif.woff2','fonts/sign-sans.woff2','fonts/sign-roman.woff2','video/timelapse.mp4','textures/manifest.json','audio/score.webm','audio/score.m4a'])if(!fs.existsSync('docs/'+f)||!fs.statSync('docs/'+f).size)throw Error('Missing asset '+f)
 fs.mkdirSync(out+'fonts',{recursive:true})
 for(const font of ['newsreader','manrope'])fs.copyFileSync('node_modules/@fontsource-variable/'+font+'/files/'+font+'-latin-'+(font==='manrope'?'wght':'standard')+'-normal.woff2',out+'fonts/'+font+'.woff2')
 const made=await build({entryPoints:['src/app.js'],bundle:true,minify,target:'es2021',outfile:out+'site.js',legalComments:'inline',plugins,metafile:true})
 const licenses=['three','@fontsource-variable/newsreader','@fontsource-variable/manrope','@fontsource/noto-serif-tc','@fontsource/libre-baskerville'].map(p=>p+'\n'+read('node_modules/'+p+'/LICENSE')).join('\n\n')
 const html=read('src/template.html').replace('__FILM__',()=>read('src/film/screen.html')).replace('__THEATRE__',()=>read('src/cinema/screen.html')).replace('__LICENSES__',()=>licenses.replace(/<\/script/ig,'<\\/script'))
 if(/__[A-Z]+__/.test(html))throw Error('Missing template value')
 const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]),twice=ids.filter((id,i)=>ids.indexOf(id)!==i);if(twice.length)throw Error('Id used twice: '+twice)
 fs.writeFileSync(out+'site.css',read('src/screen.css')+'\n'+read('src/cinema/player.css')+'\n'+read('src/film/film.css'))
 fs.writeFileSync(out+'index.html',html)
 return made
}
if(process.argv[1]===fileURLToPath(import.meta.url)){await publish();console.log('Published files built in docs/')}
