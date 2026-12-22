import {readFileSync,writeFileSync,existsSync,mkdirSync}from'node:fs'
import {resolve,join}from'node:path'
import {spawn}from'node:child_process'
import {once}from'node:events'
import {setTimeout as pause}from'node:timers/promises'
import {createHash}from'node:crypto'
import {chromium}from'playwright'
import assert from'node:assert/strict'
import {council}from'../shared/council.ts'
import {assess}from'../shared/analysis.ts'
import {onFile}from'../shared/flows.ts'
import type {Book,Boot}from'../shared/types.ts'

const label=process.argv[2],port=Number(process.argv[3]??12446)
assert.match(label,/^[a-z0-9-]+$/)
assert.ok(port>=12440&&port<=12498)
const dest=resolve('tmp/package-tests',label,'梦泽')
const app=join(dest,'应用资源')
const entry=join(dest,'梦泽.exe')
const base='http://127.0.0.1:'+port
const env={...process.env,MENGZE_PORT:String(port),MENGZE_TEST:'1',MENGZE_OFFLINE:'1'}
const read=async(id:string)=>((await(await fetch(base+'/api/state'+(id?'?book='+id:''))).json())as Boot).book
const probe=async()=>await fetch(base+'/api/health',{signal:AbortSignal.timeout(450)}).then(r=>r.ok).catch(()=>false)
const guard=async()=>{
 assert.equal(await probe(),false)
 const child=spawn(join(app,'node.exe'),['--disable-warning=ExperimentalWarning','server/index.ts','--desktop'],{cwd:app,windowsHide:true,env,stdio:['pipe','ignore','ignore']})
 const next=once(child,'exit')
 for(let i=0;i<70;i++){
  if(await probe())return async()=>{
   child.stdin.end('close\n')
   assert.equal((await next)[0],0)
   assert.equal(await probe(),false)
  }
  if(child.exitCode!=null)throw Error('portable server exited')
  await pause(120)
 }
 child.stdin.end('close\n');throw Error('portable startup timeout')
}
async function run(filename:string,args:string[]){
 const c=spawn(process.execPath,['--disable-warning=ExperimentalWarning',filename,...args],{env,windowsHide:true,stdio:['ignore','pipe','pipe']})
 let buffer=''
 const add=(chunk:Buffer)=>{buffer=(buffer+chunk.toString()).slice(-1250)}
 c.stdout.on('data',add);c.stderr.on('data',add)
 const [code]=await once(c,'exit')
 if(code!==0)throw Error(filename+' failed '+String(code)+' '+buffer.replace(/\bsk-[a-z0-9_.-]{10,}/ig,'[hidden]'))
 console.log('passed',filename,args.join(' '))
}
const sample=async(b:Book)=>{
 const a=assess(b,'pack'),q=b.inquiries.find(x=>x.id==='pack-case')!
 const roll=q.versions.map(v=>v.load)
 assert.deepEqual(roll,[80,50])
 assert.equal(q.disposition?.kind,'采纳')
 assert.equal(a.slow.length,3)
 assert.equal(a.result?.outcome?.days,6)
 assert.equal(a.impact?.quality,true)
 assert.ok(a.purchase&&a.purchase.n==null)
 assert.equal(b.interviews.length,1)
 assert.equal(council(b).order[0],'cold')
 const link=onFile(b,'pack',q)
 assert.ok(!link,'A named company needs no location search')
 assert.equal(b.interviews[0].lines.filter(l=>l.speaker==='company'&&!l.cut).length,2)
 const voice=await fetch(base+'/audio/say0.wav')
 assert.equal(voice.ok,true)
 const audio=createHash('sha256').update(Buffer.from(await voice.arrayBuffer())).digest('hex')
 return {roll,locationSearch:!!link,audio,counts:[b.interviews.length,b.assignments?.length,b.readings?.length,a.result?.outcome?.count],id:b.id,rev:b.rev,order:council(b).order,sha:createHash('sha256').update(JSON.stringify(b)).digest('hex')}
}
assert.ok(existsSync(entry))
const smoke=spawn(entry,['--smoke'],{cwd:dest,windowsHide:true,env,stdio:'ignore'})
const [code]=await once(smoke,'exit')
assert.equal(code,0)
console.log('launcher accepted the local self-test')
let before:Awaited<ReturnType<typeof sample>>|undefined
const verify=resolve('tmp/portable-'+label)
mkdirSync(verify,{recursive:true})
const stamp='test-'+label
let stop=await guard()
try{
 const first=await read('')
 assert.equal(first.interviews.length,0)
 await run('tests/commission.ts',[stamp,'1920','1080','call','chain','policy'])
 const verification=JSON.parse(readFileSync(resolve('tmp/commission',stamp,'checked.json'),'utf8'))
 before=await sample(await read(verification.book))
 console.log('persisted',before.counts,before.order)
}finally{await stop()}
stop=await guard()
try{
 assert.ok(before)
 const after=await sample(await read(before.id))
 assert.deepEqual(before,after)
 console.log('same database, recording and receipts after process restart')
 const browser=await chromium.launch()
 try{
   const page=await browser.newPage({viewport:{width:1920,height:1080},timezoneId:'Asia/Shanghai',locale:'zh-CN'})
   await page.addInitScript(id=>localStorage.setItem('mz-current',id),before.id)
   await page.goto(base+'/#insight/pack/pack-case')
   await page.locator('.reorder-board').waitFor()
   await page.waitForTimeout(2100)
   await page.screenshot({path:join(verify,'复盘重启.png')})
   await page.goto(base+'/#journal')
   await page.locator('.memory-strip').waitFor()
   await page.waitForTimeout(870)
   await page.screenshot({path:join(verify,'事项交接.png')})
 }finally{await browser.close()}
 await run('tests/agent-log.ts',[stamp+'-chat','1366','768','long'])
 await run('tests/live-order.ts',[stamp+'-delay','1366','768','delay','proof'])
 await run('tests/attachments.ts',[stamp+'-files'])
 await run('tests/direction-dialog.ts',[stamp+'-goals','1536','864','map'])
 await run('tests/commission.ts',[stamp+'-replace','1920','1080','interrupt','enough'])
 writeFileSync(join(verify,'record.json'),JSON.stringify({served:true,smoke:true,restart:true,scenarios:true,after},null,2))
}finally{await stop()}
