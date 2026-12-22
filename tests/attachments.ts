import {chromium}from'playwright'
import{scene}from'../tools/scene.ts'
import{mkdirSync,readFileSync}from'node:fs'
import assert from'node:assert/strict'
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT||12425)
const name=process.argv[2]??'files'
const dir='tmp/commission/'+name
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch()
const page=await browser.newPage({viewport:{width:1536,height:864},locale:'zh-CN',timezoneId:'Asia/Shanghai'})
page.setDefaultTimeout(6500)
const errors:string[]=[]
const calls:string[]=[]
page.on('pageerror',e=>errors.push(e.message.slice(0,114)))
page.on('websocket',()=>calls.push('ws'))
page.on('request',r=>{if(r.url().includes('/api/ask')||r.url().includes('/api/extract'))calls.push('external')})
const snap=async(n:string,ms=543)=>{await page.waitForTimeout(ms);await page.screenshot({path:dir+'/'+n+'.png'})}
try{
 const b=await scene(page.request,'before',base,'附件确认')
 await page.addInitScript(id=>localStorage.setItem('mz-current',id),b.id)
 await page.goto(base+'/#today')
 const input=page.locator('.home-ask input')
 await input.fill('帮我更新本地包装企业的资料。');await input.press('Enter')
 await page.locator('.commission-room').waitFor()
 const control=page.locator('.file-select')
 await control.setInputFiles('tmp/commission/fixtures/禾川月报.txt')
 await page.getByText(/不能乘十二/).first().waitFor()
 await snap('1-month')
 assert.equal(await page.getByRole('button',{name:'确认入库并重算'}).count(),0)
 const data=readFileSync('tmp/commission/fixtures/禾川食品补充纪要.docx').toString('base64')
 const files=await page.evaluateHandle(base64=>{
  const d=new DataTransfer()
  const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0))
  d.items.add(new File([bytes],'禾川食品补充纪要.docx',{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}))
  return d
 },data)
 const zone=page.locator('.commission-room')
 for(const event of ['dragenter','dragover','drop'])await zone.dispatchEvent(event,{dataTransfer:files})
 await page.locator('.w-transcript.reviewing').waitFor()
 await snap('2-year')
 await page.getByRole('button',{name:'确认入库并重算'}).click()
 await page.locator('.w-revised').waitFor()
 await snap('3-checked',3100)
 const state=(await(await page.request.get(base+'/api/state?book='+b.id)).json()).book
 const x=state.facts.findLast((f:{metric:string,org:string})=>f.org==='hechuan'&&f.metric==='open')
 assert.equal(x.value,2000)
 assert.equal(x.source,'禾川食品补充纪要.docx')
 assert.equal(x.trust,'reported')
 assert.ok(x.quote.includes('上个月'))
 assert.deepEqual(calls,[])
 assert.deepEqual(errors,[])
 console.log('TXT, DOCX by drop, preserved subject, source, 2000, no call or external prompt')
}catch(e){
 console.log(String(e).slice(0,325),calls,errors)
 await snap('unexpected')
 process.exitCode=1
}finally{await browser.close()}
