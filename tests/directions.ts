import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import type {Boot} from '../shared/types.ts'
import {scene} from '../tools/scene.ts'
import {assess} from '../shared/analysis.ts'

const url='http://127.0.0.1:'+(process.env.MENGZE_PORT??12425)
const cloud=process.argv.includes('cloud')
const browser=await chromium.launch()
const path='tmp/branches-'+(cloud?'live':'local')
mkdirSync(path,{recursive:true})
const p=await browser.newPage({viewport:{width:1366,height:768},locale:'zh-CN',timezoneId:'Asia/Shanghai'})
try{
 const before=await scene(p.request,'after',url)
 if(!cloud)await p.request.post(url+'/api/change',{data:{book:before.id,rev:before.rev,command:{type:'profile',owner:before.owner,model:'local'}}})
 const read=async()=>((await(await p.request.get(url+'/api/state?book='+before.id)).json()) as Boot).book
 await p.addInitScript(key=>localStorage.setItem('mz-current',key),before.id)
 const issues:string[]=[]
 p.on('pageerror',e=>issues.push(e.message.slice(0,90)))
 p.setDefaultTimeout(8400)
 await p.goto(url)
 const shot=async(name:string)=>{
   await p.evaluate(()=>document.fonts.ready)
   await p.waitForTimeout(680)
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0)
   await p.screenshot({path:path+'/'+name+'.png'})
 }
 const study=async(name:string)=>{
   await p.locator('.fork-right .right-now').filter({hasText:name}).waitFor({timeout:45000})
   await p.getByRole('dialog').waitFor({state:'hidden',timeout:45000})
   const q=(await read()).inquiries.at(-1)!
   assert.equal(q.plan.intent,'study')
   const turn=q.turns.at(-1)!
   console.log(name,turn.model,turn.answer.slice(0,180))
   assert.match(turn.answer,new RegExp(name))
 }
 const ask=async(text:string)=>{
   const el=p.locator('.ask-bar input').first()
   await el.fill(text)
   await el.press('Enter')
 }
 await ask('如果本县规上企业数没增长，人口净流为正，算什么类型，先查哪件事？')
 await study('过流型')
 await shot('flow')
 await p.locator('.fork-right button:enabled').click()
 await study('衰退型')
 await shot('negative')
 await p.setViewportSize({width:375,height:812})
 await shot('negative-mobile')
 await p.locator('.fork-right button:enabled').click()
 await study('过流型')
 await p.locator('.study-bind button').click()
 await p.locator('.caliper').waitFor({timeout:44000})
 await p.getByRole('dialog').waitFor({state:'hidden',timeout:45000})
 await shot('reset-mobile')
 assert.equal((await read()).inquiries.at(-1)?.turns.at(-1)?.plan?.countyTrial,undefined)
 await p.setViewportSize({width:1366,height:768})
 await p.getByRole('link',{name:'今日'}).click()
 await ask('上个月禾川能转200吨，按全年算这条线够吗？')
 await p.locator('.detail-page .case-answer .turn-card').waitFor({timeout:45000})
 await p.getByRole('dialog').waitFor({state:'hidden',timeout:45000})
 await shot('month')
 const first=await p.locator('.case-answer').first().innerText()
 console.log(first.slice(0,195))
 assert.match(first,/月度|月|折算/)
 await p.getByRole('link',{name:'今日'}).click()
 await ask('如果长澜冷链电力缺口降到100kVA，园区能接吗？')
 await p.locator('.detail-page .case-answer .turn-card').waitFor({timeout:45000})
 await p.getByRole('dialog').waitFor({state:'hidden',timeout:45000})
 await shot('gap')
 const second=await p.locator('.case-answer').first().innerText()
 console.log(second.slice(0,208))
 assert.match(second,/100/)
 await p.getByTitle('查看反推依据').click()
 await p.locator('.claim-calc').waitFor()
 assert.match(await p.locator('.claim-calc').innerText(),/1,400.*100.*1,300/)
 await shot('derivation')
 const final=await read()
 assert.equal(assess(final,'cold').resources[0].rest,-550)
 assert.equal(assess(final,'pack').load,50)
 assert.deepEqual(final.studies,before.studies)
 assert.deepEqual(final.actions,before.actions)
 assert.deepEqual(issues,[])
 console.log('口语分型，按原值还原，单月数量，电力缺口。原有记录不变')
}catch(e){
 await p.screenshot({path:path+'/problem.png'})
 throw e
}finally{await browser.close()}
