import {build,transform} from 'esbuild'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {crestSvg} from './src/crest.js'
import {chapters} from './src/history.js'
import {MARK,stops} from './src/future.js'
const read=f=>fs.readFileSync(f,'utf8')
const OLDEST=['es2021','safari15.4'] // Safari still wants some properties under their old names
// Short pieces of shader code by others, in src/engine/glsl.js and src/engine/post.js; their licence has the wording of fflate's.
const SNIPPETS=[['Hash without Sine, https://www.shadertoy.com/view/4djSRW','Copyright (c) 2014 David Hoskins'],['Minimal AgX Implementation, https://iolite-engine.com/blog_posts/minimal_agx_implementation','Copyright (c) 2024 Missing Deadlines (Benjamin Wrensch)'],['Robust Contrast Adaptive Sharpening, part of FidelityFX Super Resolution 1, https://github.com/GPUOpen-Effects/FidelityFX-FSR','Copyright (c) 2021 Advanced Micro Devices, Inc. All rights reserved.']],MIT=read('node_modules/fflate/LICENSE').replace(/^[\s\S]*?(?=\n\s*Permission is hereby granted)/,'')
// Everything the page asks for at run time has to be in docs/ already; plugins lets a development build stand in for unfinished parts.
export async function publish({out='docs/',plugins=[],minify=true,check=true}={}){
 if(check)for(const f of ['data/city.bin.gz','fonts/song.woff2','fonts/sign-serif.woff2','fonts/sign-sans.woff2','fonts/sign-roman.woff2','textures/manifest.json','audio/score.webm','audio/score.m4a','icons/app-192.png','icons/app-512.png','icons/mask-512.png','icons/touch-180.png'])if(!fs.existsSync('docs/'+f)||!fs.statSync('docs/'+f).size)throw Error('Missing asset '+f)
 fs.mkdirSync(out+'fonts',{recursive:true})
 for(const font of ['newsreader','manrope'])fs.copyFileSync('node_modules/@fontsource-variable/'+font+'/files/'+font+'-latin-'+(font==='manrope'?'wght':'standard')+'-normal.woff2',out+'fonts/'+font+'.woff2')
 // Scripts and style carry a mark made from their contents in their names. The browser keeps every file for ten minutes, the page as well: a page always
 // asks for the files it was made with, never for others that merely have the same name.
 for(const f of fs.readdirSync(out))if(/^(site|set|later)\.[0-9a-f]{8}\.(js|css)$/.test(f))fs.rmSync(out+f)
 const marked=(name,text)=>{const f=name.replace('.','.'+createHash('sha256').update(text).digest('hex').slice(0,8)+'.');fs.writeFileSync(out+f,text);return f}
 // The page and, asked for by it, all that draws. The two share no state, only a few helpers and the texts, so each is whole by itself.
 const js={bundle:true,minify,target:OLDEST,write:false,legalComments:'inline',plugins,metafile:true}
 const made=await build({...js,entryPoints:['src/set.js'],format:'esm'}),set=marked('set.js',made.outputFiles[0].text)
 // The years after 2022, fetched only when somebody asks for them. That part gets its tools handed over; one import would bring in the engine again.
 const ideas=await build({...js,entryPoints:['src/campus/future.js'],format:'esm'}),later=marked('later.js',ideas.outputFiles[0].text)
 if(Object.keys(ideas.metafile.inputs).length>1)throw Error('src/campus/future.js may not import anything')
 const css=(await transform(['src/screen.css','src/film/film.css'].map(read).join('\n'),{loader:'css',minify,target:OLDEST})).code,style=marked('site.css',css)
 const page=await build({...js,entryPoints:['src/app.js'],define:{SET:JSON.stringify(set),LATER:JSON.stringify(later),STYLE:JSON.stringify(style)},external:['./'+set]})
 const names=t=>t.replaceAll('__SITE__',site).replaceAll('__STYLE__',style),site=marked('site.js',page.outputFiles[0].text)
 // Under their former names, for pages from before (src/bridge.js)
 fs.writeFileSync(out+'site.css',css);fs.writeFileSync(out+'site.js',(await transform(names(read('src/bridge.js')),{minify,target:OLDEST})).code)
 const licenses=['three','@fontsource-variable/newsreader','@fontsource-variable/manrope','@fontsource/noto-serif-tc','@fontsource/libre-baskerville','fflate'].map(p=>p+'\n'+read('node_modules/'+p+'/LICENSE')).concat(SNIPPETS.map(([name,by])=>name+'\nMIT License\n\n'+by+'\n'+MIT)).join('\n\n')
 // The story in pictures and words, for browsers without JavaScript
 const plain=chapters.map((c,i)=>'<h2>'+c.year+' 年　'+c.title+'</h2><img src="stills/'+i+'.jpg" width="1129" height="760" alt="'+c.year+' 年院舍模型靜態畫面"><p>'+c.text+'</p>\n').join('')+'<h2>'+MARK+'</h2><p>以下五個階段是本頁按 2022 年的模型推想出來的。這只是其中一種可能，不代表將來真會這樣發展，也不是養和醫院的規劃，未經院方認可。</p>'+stops.map(c=>'<h2>'+c.year+' 年　'+c.title+'（構想）</h2><img src="'+c.picture+'" width="1129" height="760" loading="lazy" alt="'+c.year+' 年構想圖，非院方規劃"><p>'+c.text+'</p>\n').join('')
 const html=names(read('src/template.html')).replace('__FILM__',()=>read('src/film/screen.html')).replace('__CHAPTERS__',()=>plain).replace('__LICENSES__',()=>licenses.replace(/<\/script/ig,'<\\/script'))
 if(/__[A-Z]+__/.test(html))throw Error('Missing template value')
 const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]),twice=ids.filter((id,i)=>ids.indexOf(id)!==i);if(twice.length)throw Error('Id used twice: '+twice)
 fs.writeFileSync(out+'index.html',html)
 fs.writeFileSync(out+'crest.svg',crestSvg())
 fs.copyFileSync('src/manifest.webmanifest',out+'manifest.webmanifest')
 return made
}
if(process.argv[1]===fileURLToPath(import.meta.url)){await publish();console.log('Published files built in docs/')}
