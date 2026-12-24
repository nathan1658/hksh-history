// Ask Codex (its built-in image tool) for the pictures described in a prompts file, a few at a time:
//   node tools/textures/photo/generate.mjs prompts.json outDir [name …]
// CODEX=/path/to/codex picks the program. An entry may be a text, or {prompt, refs: [files]} to work from pictures.
import fs from 'node:fs'
import path from 'node:path'
import {spawn} from 'node:child_process'
const [file,out,...only]=process.argv.slice(2),{common='',images}=JSON.parse(fs.readFileSync(file)),dir=path.dirname(path.resolve(file)),bin=process.env.CODEX||'codex'
const jobs=Object.entries(images).filter(([k])=>!only.length||only.includes(k));let failed=0
const one=([name,e])=>new Promise(done=>{
 const {prompt,refs=[]}=typeof e==='string'?{prompt:e}:e,box=path.resolve(out,'work',name),to=path.resolve(out,name+'.png');fs.mkdirSync(box,{recursive:true})
 const ask=`Use the built-in image_gen tool, with the newest image model you have, to make exactly ONE image. Then copy it unchanged to ./image.png in the current directory. Do nothing else.\n${refs.length?'The attached pictures are references, in this order, as explained below. Use them as image inputs.\n':''}\n${prompt}\n\n${common}`
 const p=spawn(bin,['exec','-s','workspace-write','--skip-git-repo-check','-c','model_reasoning_effort="low"',...refs.flatMap(r=>['-i',path.resolve(dir,r)]),'-'],{cwd:box}),log=fs.createWriteStream(path.join(box,'log.txt'))
 p.stdout.pipe(log,{end:false});p.stderr.pipe(log,{end:false});p.stdin.end(ask)
 p.on('close',()=>{const made=path.join(box,'image.png'),ok=fs.existsSync(made);if(ok)fs.copyFileSync(made,to);else failed++;console.log(ok?'made  ':'FAILED',name);done()})
})
await Promise.all(Array.from({length:Number(process.env.JOBS||5)},async()=>{while(jobs.length)await one(jobs.shift())}))
process.exit(failed?1:0)
