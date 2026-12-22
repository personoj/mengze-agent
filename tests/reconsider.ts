import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
import {scene} from '../tools/scene.ts'
import {makeDraft}from'../shared/extract.ts'
import assert from 'node:assert/strict'
import type {Boot} from '../shared/types.ts'

const args=process.argv.slice(2)
const width=Number(args[1]??1366),height=Number(args[2]??768)
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT??12425)
const dir='tmp/review/'+args[0]
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch()
const page=await browser.newPage({viewport:{width,height},locale:'zh-CN',timezoneId:'Asia/Shanghai'})
page.setDefaultTimeout(5800)
const errors:string[]=[]
let calls=0
page.on('pageerror',e=>errors.push(e.message.slice(0,120)))
page.on('websocket',()=>calls++)
const snap=async(name:string,delay=600)=>{
 await page.waitForTimeout(delay)
 await page.mouse.move(6,5)
 await page.screenshot({path:dir+'/'+name+'.png'})
 const bounds=await page.evaluate(()=>({over:document.documentElement.scrollWidth-innerWidth,
  controls:Math.round((document.querySelector('.hearing-input')?.getBoundingClientRect().bottom??0)-innerHeight)}))
 assert.equal(bounds.over,0)
 if(bounds.controls>0)console.log(name,bounds)
}
const button=(name:string)=>page.getByRole('button',{name,exact:true}).first()
const click=(name:string)=>button(name).click()
const say=async(text:string)=>{
 const box=page.locator('.hearing-input input')
 await box.fill(text)
 await box.press('Enter')
}
const read=async(id:string)=>((await (await page.request.get(base+'/api/state?book='+id)).json())as Boot).book
try{
 const b=await scene(page.request,'before',base,'更正后另约')
 await page.addInitScript(k=>localStorage.setItem('mz-current',k),b.id)
 await page.goto(base+'/#today')
 const home=page.locator('.home-ask input')
 await home.fill('先别打，我有新纪要。明年能转600吨，另有1800吨客户指定。')
 await home.press('Enter')
 await page.locator('.memo-reading.ready').waitFor()
 await snap('01-recognized')
 await click('确认纪要并重算')
 await page.locator('.next-report').waitFor()
 await snap('02-withdrawn',2620)
 const down=await read(b.id)
 const select=(t:typeof b)=>t.actions.filter(a=>a.kind==='meet'&&a.inquiry==='pack-case')
 assert.deepEqual(select(down).map(t=>t.status),['withdrawn'])
 await say('如果客户愿意放开一半指定订单呢？')
 await page.locator('.authorization-test').waitFor()
 await snap('released-half',1020)
 assert.equal(await page.locator('.stock-status strong').textContent(),'65%')
 assert.match(await page.locator('.authorization-test').innerText(),/900.*吨/)
 await click('算到约谈线')
 await snap('released-enough',625)
 assert.equal(await page.locator('.stock-status strong').textContent(),'70%')
 await click('拟一份核查单')
 await page.locator('[role=dialog] textarea').waitFor()
 assert.match(await page.locator('[role=dialog] textarea').inputValue(),/1,200 吨/)
 await snap('released-draft')
 await page.keyboard.press('Escape')
 await click('返回原研判')
 await say('先别打，我拿到新纪要')
 const minutes=page.getByLabel('纪要原话')
 await minutes.fill('明年可能能转400吨。')
 await page.locator('.memo-reading.ask').waitFor()
 await snap('03-reported')
 await click('先按 400 吨 试算')
 await page.locator('.mandate-math.assumed').waitFor()
 assert.equal((await read(b.id)).rev,down.rev)
 await click('返回原研判')
 await say('改口说明年能转2000吨。')
 await page.locator('.memo-reading.conflict').waitFor()
 await snap('04-mismatch')
 assert.match(await page.locator('.memo-reading').innerText(),/1,400/)
 await minutes.fill('明年能转600吨，不对，实际能转2000吨，其余400吨客户指定。')
 await page.locator('.memo-reading.ready').waitFor()
 await snap('05-preview')
 await click('确认纪要并重算')
 await button('另约时间').waitFor()
 await snap('06-reversed',2890)
 const up=await read(b.id)
 assert.deepEqual(select(up).map(a=>a.status),['withdrawn'])
 assert.equal(up.inquiries.find(t=>t.id==='pack-case')!.versions.length,3)
 await click('另约时间')
 await snap('07-rebooking')
 await click('采纳并新建行动')
 await page.locator('.task-info').waitFor()
 await page.keyboard.press('Escape')
 await snap('08-human',1000)
 assert.deepEqual(select(await read(b.id)).map(t=>t.status),['withdrawn','open'])
 const prior=await scene(page.request,'before',base,'核实凭证')
 const draft=makeDraft(prior,'hechuan','open',{metric:'open',value:2000,quote:'排产明细核对：明年可转两千吨。'})
 const saved=await page.request.post(base+'/api/change',{data:{book:prior.id,rev:prior.rev,command:{type:'record',items:[{...draft,source:'脱敏年度采购凭证',trust:'verified'}]}}})
 assert.ok(saved.ok())
 const data=(await saved.json() as Boot).book
 // Start a new page with no cached state, even when this tab already has this hash.
 const another=await browser.newPage({viewport:{width,height},locale:'zh-CN'})
 try{
   await another.addInitScript(id=>localStorage.setItem('mz-current',id),prior.id)
   await another.goto(base+'/#cases/pack-case/base/commission')
   await another.locator('.line-actions button').filter({hasText:'补充纪要'}).click({timeout:6500})
   await another.getByLabel('纪要原话').fill('明年只能转600吨。')
   await another.locator('.memo-reading.conflict').waitFor({timeout:4200})
   await another.waitForTimeout(800)
   await another.screenshot({path:dir+'/09-verified.png'})
   await another.getByRole('button',{name:'对照已核凭证'}).click()
   await another.getByText('脱敏年度采购凭证',{exact:false}).first().waitFor({timeout:3600})
   await another.waitForTimeout(600)
   await another.screenshot({path:dir+'/10-proof.png'})
   assert.equal((await read(prior.id)).rev,data.rev)
 }finally{await another.close()}
 assert.deepEqual(errors,[])
 assert.equal(calls,0)
 console.log('minute → withdrawn → uncertainty → conflict → corrected → new appointment, no calls. Verified history preserved.')
}catch(error){
 console.log(String(error).slice(0,400),errors)
 await page.screenshot({path:dir+'/problem.png'})
 process.exitCode=1
}finally{await browser.close()}
