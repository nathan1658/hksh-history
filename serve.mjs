import fs from 'node:fs'
import {createServer} from 'node:http'
import {fileURLToPath} from 'node:url'
import {resolve,sep,extname} from 'node:path'
const root=fileURLToPath(new URL('./docs/',import.meta.url))
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.woff2':'font/woff2','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.gz':'application/gzip','.json':'application/json; charset=utf-8','.webmanifest':'application/manifest+json','.webm':'audio/webm','.m4a':'audio/mp4','.bin':'application/octet-stream'}
export function server(){
 return createServer((req,res)=>{
  const fail=code=>{res.writeHead(code);res.end()}
  if(!['GET','HEAD'].includes(req.method))return fail(405)
  let pathname
  try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}catch{return fail(400)}
  if(!pathname.startsWith('/hksh-history/')){
   if(pathname==='/'||pathname==='/hksh-history'){res.writeHead(302,{Location:'/hksh-history/'});res.end();return}
   return fail(404)
  }
  const file=resolve(root,pathname.slice('/hksh-history/'.length)||'index.html')
  if(!file.startsWith(resolve(root)+sep)||file.includes('\0'))return fail(404)
  let stat
  try{stat=fs.statSync(file);if(!stat.isFile()||!fs.realpathSync(file).startsWith(root))return fail(404)}catch{return fail(404)}
  const size=stat.size,r=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
  const start=r?Number(r[1]):0,end=r?.[2]?Math.min(Number(r[2]),size-1):size-1
  if(start>end||start>=size)return fail(416)
  const headers={'Content-Type':types[extname(file)]||'application/octet-stream','Content-Length':end-start+1,'Accept-Ranges':'bytes'}
  if(r)headers['Content-Range']='bytes '+start+'-'+end+'/'+size
  res.writeHead(r?206:200,headers)
  if(req.method==='HEAD')res.end()
  else fs.createReadStream(file,{start,end}).on('error',()=>res.destroy()).pipe(res)
 })
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const app=server()
 app.listen(Number(process.env.PORT||4173),'127.0.0.1',()=>console.log('http://127.0.0.1:'+app.address().port+'/hksh-history/'))
}
