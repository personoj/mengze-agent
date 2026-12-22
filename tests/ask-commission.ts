import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
import {scene} from '../tools/scene.ts'
import assert from 'node:assert/strict'
import type {Boot} from '../shared/types.ts'
const args=process.argv.slice(2)
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT??12425)
const dir='tmp/investment/'+(args[0]??'see')
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch()
const page=await browser.newPage({viewport:{width:1920,height:988},locale:'zh-CN',timezoneId:'Asia/Shanghai'})
const errors:string[]=[]
page.on('pageerror',e=>errors.push(e.message.slice(0,160)))
page.setDefaultTimeout(8500)
const button=(name:string)=>page.locator('[role=dialog] button,.app:not([inert]) button').and(page.getByRole('button',{name})).first()
const click=async(name:string)=>button(name).click()
const shot=async(n:string,ms=390)=>{
 await page.waitForTimeout(ms)
 await page.mouse.move(4,4)
 await page.screenshot({path:dir+'/'+n+'.png'})
}
try{
 const b=await scene(page.request,'before',base,'项目会商')
 if(args.includes('local'))await page.request.post(base+'/api/change',{data:{book:b.id,rev:b.rev,command:{type:'profile',owner:b.owner,model:'local'}}})
 const state=async()=>((await (await page.request.get(base+'/api/state?book='+b.id)).json()) as Boot).book
 await page.addInitScript(k=>localStorage.setItem('mz-current',k),b.id)
 await page.goto(base+'/#today')
 const seat=page.locator('.hearing-input input')
 const say=async(w:string)=>{await seat.fill(w);await seat.press('Enter')}
 await click('交给梦泽研判')
 await page.locator('.mission-book').waitFor()
 await click('流空间分析')
 await page.locator('.od-use').waitFor()
 await click('带回武汉线索')
 await page.locator('.mission-book').waitFor()
 await shot('filed',1210)
 for(const [i,q]of ['为什么选武汉？孝感市的流空间联系能说明云梦的订单吗？','本期目标和规划依据是什么？'].entries()){
   const at=Date.now()
   await say(q)
   await page.locator('.inline-probe').waitFor()
   await shot('check-'+i)
   await page.locator('.probe-body').waitFor({timeout:65000})
   await shot('answer-'+i,910)
   const fresh=await state()
   const answer=fresh.inquiries.find(t=>t.id==='pack-case')?.turns.at(-1)
   assert.ok(answer)
   console.log(i,answer.model,answer.routeModel,answer.tools.map(t=>t.name).join('、'),answer.answer.slice(0,230),Date.now()-at)
   assert.ok(answer.tools.some(t=>t.name===(i===0?'查流空间联系':'查规划与任务')))
   await click('回到待核问题')
 }
 await say('上个月只转回600吨，按这个数算吗？')
 await page.locator('.read-note .scope').waitFor()
 await shot('pass')
 assert.deepEqual(errors,[])
 console.log('success')
}catch(e){console.log(String(e).slice(0,275),errors);await shot('error');process.exitCode=1}finally{await browser.close()}
