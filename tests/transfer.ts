import {chromium} from 'playwright'
import {strict as assert} from 'node:assert'
import {mkdirSync} from 'node:fs'
import type {Boot} from '../shared/types.ts'
import {scene} from '../tools/scene.ts'
import {assess,diagnose} from '../shared/analysis.ts'
import {initiative} from '../shared/initiative.ts'

const base='http://127.0.0.1:'+(process.env.MENGZE_PORT??12425)
const live=process.argv.includes('cloud'),mobile=process.argv.includes('mobile')
const s=process.argv[2]==='cold'?'cold':'tool'
const tool=s==='tool'
const tag='tmp/probe-'+s+(live?'-live':'')+(mobile?'-mobile':'')
const browser=await chromium.launch()
mkdirSync(tag,{recursive:true})
const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1366,height:768},locale:'zh-CN'})
try{
 const b=await scene(page.request,'before',base)
 if(!live)await page.request.post(base+'/api/change',{data:{book:b.id,rev:b.rev,command:{type:'profile',owner:b.owner,model:'local'}}})
 const a=assess(b,s),planned=initiative(a)
 const key=planned.probe!.id,name=planned.probe!.name
 const problems:string[]=[]
 let packets=0
 page.on('websocket',ws=>ws.on('framereceived',data=>{if(typeof data.payload!=='string')packets++}))
 page.on('pageerror',err=>problems.push(err.message))
 await page.addInitScript(k=>localStorage.setItem('mz-current',k),b.id)
 await page.goto(base+'/#insight/'+s+'/'+s+'-case')
 page.setDefaultTimeout(8000)
 const open=(name:string)=>page.getByRole('button',{name,exact:true}).first().click()
 const escape=async()=>{await page.keyboard.press('Escape');await page.waitForTimeout(310)}
 const snap=async(label:string,ms=540)=>{await page.waitForTimeout(ms);await page.screenshot({path:tag+'/'+label+'.png'})}
 await page.locator('.signal-question').waitFor()
 await snap('start')
 await open(tool?'查看约谈的订单依据':'查看电力缺口依据')
 await page.locator('.claim-check').waitFor()
 assert.match(await page.locator('.claim-calc').innerText(),tool?/70%/:/550 kVA/)
 await escape()
 await open(tool?'查看约见安排':'跟进用电核查')
 await page.locator('.task-detail').waitFor()
 assert.match(await page.locator('.task-detail').innerText(),tool?/云岑精工/:/冷链项目的用电缺口/)
 await escape()
 await open('回访'+name)
 await page.locator('.utterance.company:not(.cut)').first().waitFor({timeout:36000})
 await page.locator('.call-end:enabled').waitFor({timeout:20000})
 console.log('voices',packets,await page.locator('.voice-text').allTextContents())
 await snap('answer')
 await page.locator('button.call-end').click()
 await page.locator('.second-reading').waitFor({timeout:5500})
 await snap('review')
 await open('确认入库并重算')
 await page.locator('.sheet.review').waitFor({state:'hidden'})
 await snap('outcome',2400)
 const {book:t}=await (await page.request.get(base+'/api/state?book='+b.id)).json() as Boot
 const n=assess(t,s)
 const facts=t.facts.filter(x=>x.org===key&&x.interview)
 assert.equal(n.slow.length,tool?2:1)
 assert.equal(n.waits.length,2)
 assert.deepEqual(t.inquiries,b.inquiries)
 assert.deepEqual(t.actions,b.actions)
 assert.equal(t.interviews.length,1)
 assert.equal(facts.filter(x=>x.metric==='goal'||x.metric==='lead').length,2)
 const line=t.interviews[0].lines.find(l=>l.speaker==='company'&&!l.cut)
 assert.ok(line?.clip)
 if(live)assert.ok(packets>5)
 if(tool){
   await page.getByRole('heading',{name:'2 家企业都在等首检'}).waitFor()
   await page.getByRole('button',{name:'发起联合首检试单'}).waitFor()
   assert.equal(await page.locator('.machine-window.occupied').count(),2)
   assert.equal(await page.locator('.machine-window.unknown').count(),1)
   await open('查看驰远汽配的首检反馈')
   assert.match(await page.locator('.testimony').innerText(),/驰远汽配/)
   await open('查看机时试算依据')
   assert.match(await page.locator('.claim-calc').innerText(),/34 小时.*6 小时/)
 }else{
   assert.equal(await page.locator('.meeting-scene').count(),0)
   await page.locator('.signal-question.different').click()
   await page.locator('.evidence-body').waitFor()
   assert.match(await page.locator('.evidence-body').innerText(),/湖田农产/)
 }
 await snap('evidence')
 console.log('pass',s,diagnose(n).action,'reported',facts.map(f=>[f.metric,f.value]),'unchanged',n.load)
 assert.deepEqual(problems,[])
} catch(e){
  await page.screenshot({path:tag+'/error.png'})
  throw e
}finally{await browser.close()}
