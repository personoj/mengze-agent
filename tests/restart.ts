/** Verify one entire browser journey survives shutdown, without ever writing to the demo database. */
import {spawn} from 'node:child_process'
import {resolve,join} from 'node:path'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import type {Boot} from '../shared/types.ts'
import {assess} from '../shared/analysis.ts'
import {chromium} from 'playwright'
const root=resolve(process.argv[2]||'tmp/package-tests/a1/梦泽','应用资源')
const port=Number(process.env.MENGZE_PORT||12426)
assert(port>12425&&port<12500)
const url='http://127.0.0.1:'+port
const cloud=process.argv[3]==='cloud'
const env={...process.env,MENGZE_TEST:'1',MENGZE_PORT:String(port),MENGZE_OFFLINE:cloud?'0':'1'}
const up=async()=>await fetch(url+'/api/health',{signal:AbortSignal.timeout(360)}).then(r=>r.ok).catch(()=>false)
async function start(){
  assert(!await up(),'验收端口已占用')
  const child=spawn(join(root,'node.exe'),['--disable-warning=ExperimentalWarning','server/index.ts','--desktop'],{env,windowsHide:true,cwd:root,stdio:['pipe','ignore','inherit']})
  const exit=once(child,'exit')
  async function stop(){
    child.stdin.end('close\n')
    const [exitCode]=await exit
    assert.equal(exitCode,0)
    assert(!await up())
  }
  for(let i=0;i<60;i++){
    if(await up())return stop
    if(child.exitCode!=null)break
    await delay(160)
  }
  if(child.exitCode==null)child.stdin.end('close\n')
  throw Error('试用版没有正常启动')
}
const read=async(id='')=>await(await fetch(url+'/api/state?book='+id)).json() as Boot
const verify=async(id:string)=>{
  const {book}=await read(id)
  assert.equal(book.owner,'许青禾')
  assert.equal(book.handoffs?.length,1)
  const slip=book.handoffs![0]
  assert.equal(slip.from,'林知衡')
  assert.equal(slip.to,'许青禾')
  assert.equal(slip.items.length,3)
  assert.equal(book.actions.find(t=>t.id===slip.action)?.status,'done')
  assert.equal(book.actions.at(-1)?.owner,slip.to)
  assert.equal(book.interviews.length,2)
  assert.equal(book.inquiries[0].versions.at(-1)?.load,50)
  const analysis=assess(book,'pack')
  assert.equal(analysis.purchase?.n,60)
  assert.equal(analysis.result?.outcome?.days,6)
  assert.equal(book.actions[0].status,'withdrawn')
  assert.equal(analysis.purchase?.orders?.sum,150)
  assert.equal(analysis.purchase?.orders?.stage,'stayed')
  assert.equal(analysis.purchase?.orders?.cross?.group,'entry')
  assert.equal(analysis.purchase?.orders?.cross?.proof?.id,book.actions.at(-1)?.id)
  assert.equal(analysis.impact?.baseline,18)
  const clips=book.interviews.flatMap(i=>i.lines.filter(l=>l.kind==='live'&&l.clip))
  if(cloud)assert.ok(clips.length>=3)
  else assert.equal(clips.length,0)
  const digest=createHash('sha256')
  digest.update(JSON.stringify(book))
  let bytes=0
  for(const clip of clips){
    const wave=await fetch(url+'/api/clip?book='+id+'&clip='+clip.clip)
    assert.equal(wave.status,200)
    const body=Buffer.from(await wave.arrayBuffer())
    assert.equal(body.toString('ascii',0,4),'RIFF')
    assert(body.length>4800)
    bytes+=body.length
    digest.update(body)
    const limited=await fetch(url+'/api/clip?book='+id+'&clip='+clip.clip,{headers:{Range:'bytes=4096-4599'}})
    assert.equal(limited.status,206)
    assert(Buffer.from(await limited.arrayBuffer()).equals(body.subarray(4096,4600)))
  }
  console.log('rev',book.rev,'events',book.diary.length,'model clips',clips.length,'WAV bytes',bytes)
  return digest.digest('hex')
}
async function readReceipt(id:string){
  const browser=await chromium.launch({channel:process.env.MZ_BROWSER||undefined,args:process.env.MZ_SOFTWARE==='1'?['--disable-webgl']:[]})
  try{
    const p=await browser.newPage({viewport:{width:1366,height:768},locale:'zh-CN'})
    p.setDefaultTimeout(8200)
    await p.addInitScript(book=>localStorage.setItem('mz-current',book),id)
    await p.goto(url+'/#journal')
    await p.getByRole('button',{name:'打开交接袋'}).first().click()
    await p.locator('.packet-title').filter({hasText:'交接存根'}).waitFor()
    await p.locator('.envelope.unbound').waitFor()
    await p.waitForTimeout(2010)
    await p.locator('.packet-card').first().click()
    await p.locator('.packet-links .replay.playing').waitFor()
    await p.getByRole('button',{name:'看后续结果'}).click()
    await p.locator('.task-detail').waitFor()
    console.log('重启后可沿交接存根重听，并打开后续结果')
  }finally{await browser.close()}
}
let stop=await start()
try{
  const test=spawn(process.execPath,['tests/journey.ts','按期交付',cloud?'cloud':'local','complete','relay'],{env,windowsHide:true,stdio:'inherit'})
  const [code]=await once(test,'exit')
  assert.equal(code,0)
  const target=(await read()).books.at(-1)!
  assert.equal(target.owner,'许青禾')
  assert.equal(target.calls,2)
  assert.match(target.latest,/准入/)
  assert(target.name.startsWith('隔离验收'))
  const first=await verify(target.id)
  await stop()
  console.log('first process closed')
  stop=await start()
  const second=await verify(target.id)
  assert.equal(first,second)
  await readReceipt(target.id)
  console.log('record and audio bit-for-bit after restart ·',first.slice(0,12))
}finally{await stop()}
