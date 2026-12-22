import { chromium } from 'playwright'
import { mkdirSync,readFileSync,writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import type { Boot } from '../shared/types.ts'
const port=process.env.MENGZE_PORT??12425
const base='http://127.0.0.1:'+port
const label=process.argv[2]??'voice-input'
const path=resolve('tmp',label+'.wav')
const start=Date.now()
mkdirSync('tmp',{recursive:true})
// Real Qwen-generated fictional question and silence, through Chromium's fake microphone only.
const wav=readFileSync('public/audio/ask2.wav')
const data=Buffer.concat([wav.subarray(0,44),Buffer.alloc(16000),wav.subarray(44),Buffer.alloc(48000*95)])
data.writeUInt32LE(data.length-8,4);data.writeUInt32LE(data.length-44,40)
writeFileSync(path,data)
const browser=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+path]})
try{
  const page=await browser.newPage({viewport:{width:1280,height:800},locale:'zh-CN'})
  const {book}=await (await page.request.post(base+'/api/new',{data:{area:'云梦县',demo:true,owner:'周宁',name:'麦克风回放试验'}})).json() as Boot
  await page.addInitScript(k=>localStorage.setItem('mz-current',k),book.id)
  const errors:string[]=[],events:string[]=[]
  let out=0,inp=0
  page.on('pageerror',e=>errors.push(e.message.slice(0,100)))
  page.on('websocket',ws=>{
    ws.on('framereceived',e=>{
      if(typeof e.payload!=='string'){out++;return}
      const event=JSON.parse(e.payload)
      events.push(event.type)
      if(!['delta','user_part'].includes(event.type))console.log(Date.now()-start,event.type,event.cut?'cut':'',out)
    })
    ws.on('framesent',e=>{if(typeof e.payload!=='string')inp++})
  })
  const click=async(s:string)=>page.getByRole('button',{name:s,exact:true}).click({timeout:8000})
  await page.goto(base)
  await click('回访禾川食品')
  await page.locator('.utterance.company').waitFor({timeout:14000})
  await page.waitForTimeout(400)
  await click('开麦')
  await page.waitForTimeout(11700)
  await page.screenshot({path:'tmp/'+label+'.png'})
  console.log('received/sent',out,inp,'partial ASR',events.filter(x=>x==='user_part').length)
  console.log('lines',await page.locator('.voice-text').allTextContents())
  console.log('service',await page.locator('.voice-provider').textContent())
  console.log('messages',await page.locator('.toast').allTextContents())
  assert.ok(inp>100)
  assert.ok(events.includes('listening'))
  assert.ok(events.includes('user_text'))
  assert.ok(events.filter(x=>x==='begin').length>=2)
  assert.ok(await page.locator('.utterance.company.cut').count()>=1)
  assert.deepEqual(errors,[])
  console.log('verified recognition and interruption')
}finally{await browser.close()}
