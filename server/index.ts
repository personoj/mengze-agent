import { createServer } from 'node:http'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ZodError } from 'zod'
import { advise, extract } from './deepseek.ts'
import { changeRequest, createSchema, askRequest, extractRequest } from '../shared/schema.ts'
import { makeWave } from './clips.ts'
import { Store } from './store.ts'
import { ClientError } from './commands.ts'
import { credential, voiceModel } from './credentials.ts'
import { voiceServer } from './voice.ts'
import type { Book } from '../shared/types.ts'

const root=fileURLToPath(new URL('../',import.meta.url))
const workbench=process.argv.includes('--workbench')
const port=Number(process.env.MENGZE_PORT||(workbench?12460:12424))
const development=process.argv.includes('--dev')
// An isolated development build cannot replace the shell of a separate local preview.
const webroot=resolve(root,workbench?'tmp/workbench-'+port:development?'tmp/development-'+port:'dist')
const hosts=['127.0.0.1:'+port,'localhost:'+port]
const desktop=process.argv.includes('--desktop')
const database=resolve(root,desktop?'../用户数据':'data')
const store=new Store(resolve(database,workbench?'workbench-'+port+'.sqlite':process.env.MENGZE_TEST==='1'?'test-'+port+'.sqlite':'mengze.sqlite'))
const voice=voiceServer(store)
const boot=(book:Book)=>({book,books:store.list(),status:{text:!!credential('deepseek'),voice:!!credential('dashscope'),voiceModel}})
function json(res:ServerResponse,data:unknown,status=200){
  res.writeHead(status,{'Content-Type':'application/json;charset=utf-8','Cache-Control':'no-store'})
  res.end(JSON.stringify(data))
}
function valid(req:IncomingMessage){
  const host=req.headers.host??''
  if(!hosts.includes(host))return false
  // The offline handbook is a file:// document. It can open the public shell
  // as a top-level page. The page will then load its own data same-origin.
  const front=req.url==='/'||req.url==='/index.html'
  if(front&&req.method==='GET'&&req.headers['sec-fetch-mode']==='navigate'&&req.headers['sec-fetch-dest']==='document')return true
  return (!req.headers.origin||req.headers.origin==='http://'+host)&&(!req.headers['sec-fetch-site']||['same-origin','none'].includes(String(req.headers['sec-fetch-site'])))
}
async function input(req:IncomingMessage){
  if(!req.headers['content-type']?.startsWith('application/json'))throw new ClientError('请求格式无效',415)
  let n=0
  const chunks:Buffer[]=[]
  for await(const chunk of req){n+=chunk.length;if(n>2e6)throw new ClientError('一次最多提交 2 MB 文本',413);chunks.push(chunk)}
  const text=Buffer.concat(chunks).toString()
  if(/sk-[a-z0-9_.-]{16,}/i.test(text))throw new ClientError('内容疑似包含访问凭据，请删去后再提交')
  try{return JSON.parse(text)}catch{throw new ClientError('无法解析提交内容')}
}
const mimes:Record<string,string>={'.json':'application/json; charset=utf-8','.txt':'text/plain; charset=utf-8','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.ico':'image/x-icon','.woff2':'font/woff2','.wav':'audio/wav','.webmanifest':'application/manifest+json'}
const server=createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Frame-Options','DENY')
  res.setHeader('Permissions-Policy','microphone=(self),camera=(),geolocation=()')
  res.setHeader('Content-Security-Policy',"default-src 'self'; font-src 'self' data:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self' ws://127.0.0.1:"+port+" ws://localhost:"+port+"; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
  try{
    if(!valid(req))throw new ClientError('仅限本机同源访问',403)
    const url=new URL(req.url??'/','http://'+req.headers.host)
    const path=url.pathname
    if(path==='/api/clip'&&req.method==='GET'){
      const pcm=store.clips.get(store.db,url.searchParams.get('book')||'',url.searchParams.get('clip')||'')
      if(!pcm)throw new ClientError('没有可回放的音频',404)
      const wav=makeWave(pcm)
      const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
      const start=range?Number(range[1]):0,end=range?.[2]?Math.min(wav.length-1,Number(range[2])):wav.length-1
      if(start>end)throw new ClientError('片段不存在',416)
      res.writeHead(range?206:200,{'Content-Type':'audio/wav','Cache-Control':'no-store','Accept-Ranges':'bytes','Content-Length':end-start+1,...(range?{'Content-Range':'bytes '+start+'-'+end+'/'+wav.length}:{})})
      return res.end(wav.subarray(start,end+1))
    }
    if(path==='/api/health')return json(res,{app:'mengze',ok:true})
    if(path==='/api/state'&&req.method==='GET')return json(res,boot(store.state(url.searchParams.get('book')??undefined)))
    if(req.method==='POST'){
      const body=await input(req)
      if(workbench&&path==='/api/meeting'){
        const {meeting}=await import('./meeting.ts')
        return await meeting(body,res)
      }
      if(path==='/api/ask'||path==='/api/extract'){
        const controller=new AbortController()
        res.on('close',()=>{if(!res.writableEnded)controller.abort()})
        if(path==='/api/extract'){
          const c=extractRequest.parse(body)
          return json(res,await extract(store.read(c.book,c.rev),c,controller.signal))
        }
        const request=askRequest.parse(body)
        const book=store.read(request.book,request.rev)
        const emit=(event:unknown)=>{if(!res.destroyed)res.write(JSON.stringify(event)+'\n')}
        res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8','Cache-Control':'no-store'})
        try{
          const outcome=await advise(book,request,emit,controller.signal)
          if(!res.destroyed&&!controller.signal.aborted)emit(outcome.unknown?{phase:'unknown',text:outcome.reason}:{phase:'done',...outcome,boot:boot(store.save(book))})
        }catch(e){emit({phase:'error',text:e instanceof ClientError?e.message:'研判未完成，请重试。'})}
        return res.end()
      }
      if(path==='/api/change'){
        const c=changeRequest.parse(body)
        return json(res,boot(store.change(c.book,c.rev,c.command)))
      }
      if(path==='/api/new')return json(res,boot(store.create(createSchema.parse(body))))
    }
    if(!['GET','HEAD'].includes(req.method??'')||path.startsWith('/api/'))throw new ClientError('地址不存在',404)
    const local=resolve(webroot,workbench&&(path==='/'||path==='/index.html')?'workbench.html':path==='/'?'index.html':'.'+decodeURIComponent(path))
    const ext=extname(local)
    if(!local.startsWith(webroot+sep)||!mimes[ext])throw new ClientError('地址不存在',404)
    const info=await stat(local).catch(()=>null)
    if(!info?.isFile())throw new ClientError('没有找到页面资源',404)
    res.writeHead(200,{'Content-Type':mimes[ext],'Cache-Control':path.startsWith('/assets/')?'public, max-age=31536000, immutable':'no-cache','Content-Length':info.size})
    res.end(req.method==='HEAD'?undefined:await readFile(local))
  }catch(e){
    if(res.headersSent){res.end();return}
    if(e instanceof ClientError)return json(res,{error:e.message},e.status)
    if(e instanceof ZodError)return json(res,{error:'请检查填写内容、数字范围和必填项',field:e.issues[0].path.join('.')},400)
    json(res,{error:'本地服务未完成操作，请稍后重试'},500)
  }
})
server.on('upgrade',(req,socket,head)=>{
  if(!valid(req)||!req.headers.origin||req.url!=='/api/voice'){socket.destroy();return}
  voice.handleUpgrade(req,socket,head,connection=>voice.emit('connection',connection,req))
})
server.on('error',()=>{console.error('本机端口不可用，请检查是否已经运行。');process.exitCode=1;if(desktop)process.stdin.pause()})
if(workbench){
  const {build}=await import('vite')
  await build({build:{outDir:webroot,watch:development?{}:undefined,emptyOutDir:false,
    rolldownOptions:{input:resolve(root,'workbench.html')}}})
}else if(development){
  const {build}=await import('vite')
  await build({build:{outDir:webroot,watch:{},emptyOutDir:false}})
}
server.listen(port,'127.0.0.1',()=>console.log('梦泽 · http://127.0.0.1:'+port))
let closing=false
function close(){
  if(closing)return
  closing=true
  for(const c of voice.clients)c.terminate()
  server.close(()=>{store.close();process.exit(0)})
  server.closeAllConnections()
}
process.on('SIGINT',close);process.on('SIGTERM',close)
if(desktop){
  process.stdin.setEncoding('utf8')
  process.stdin.on('data',s=>{if(String(s).trim()==='close')close()})
  process.stdin.on('end',close)
  process.stdin.on('error',close)
}
