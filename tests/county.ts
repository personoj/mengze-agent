import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {scene} from '../tools/scene.ts'
import {assess} from '../shared/analysis.ts'
import {investigation} from '../shared/field.ts'
import type { Boot } from '../shared/types.ts'
const mobile=process.argv.includes('mobile'),cold=process.argv.includes('cold')
const port=process.env.MENGZE_PORT||'12425',base='http://127.0.0.1:'+port
const dir='tmp/valley/'+(mobile?'mobile':'desktop')+(cold?'-cold':'')
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch()
try{
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1366,height:768},deviceScaleFactor:mobile?1:2,locale:'zh-CN',timezoneId:'Asia/Shanghai'})
 page.setDefaultTimeout(6500)
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message.slice(0,190)))
 const b=await scene(page.request,'after',base)
 await page.addInitScript(k=>localStorage.setItem('mz-current',k),b.id)
 const shot=async(label:string)=>{
  await page.evaluate(()=>document.fonts.ready)
  await page.waitForTimeout(720)
  await page.screenshot({path:dir+'/'+label+'.png'})
  assert.equal(await page.evaluate(()=>innerWidth===document.documentElement.scrollWidth),true)
 }
 const active=page.getByRole('dialog')
 const click=(name:string)=>active.getByRole('button',{name}).first().click()
 const close=async()=>{await page.keyboard.press('Escape');await page.waitForTimeout(320)}
 const target=cold?'cold':'pack'
 await page.goto(base+'/#insight/'+target+'/'+target+'-case')
 await page.locator('.county-badge').click()
 const highlight=()=>active.locator('.section-choices .on').innerText()
 const question=()=>active.locator('.research-action').innerText()
 await shot('arrival')
 await active.locator('.valley-frame').screenshot({path:dir+'/section.png'})
 assert.match(await question(),cold?/550/:/600/)
 assert.match(await highlight(),cold?/转化/:/积累/)
 await active.locator('.field-evidence').click()
 await shot('proof')
 assert.match(await active.locator('.claim-calc').innerText(),cold?/1,400.*850.*550/:/21.*17.*16.*18/)
 await active.locator('.claim-basis button').first().click()
 await active.locator('.sheet').first().waitFor()
 await close()
 assert.match(await active.locator('.claim-calc').innerText(),cold?/550/:/18/)
 await close()
 await active.locator('.section-choices button').first().click()
 assert.match(await highlight(),/引力/)
 if(!cold){
   await active.locator('.field-evidence').click()
   assert.match(await active.locator('.claim-calc').innerText(),/50%/)
   await close()
   assert.match(await highlight(),/引力/)
 }
 const counts=[]
 for(const [index,type]of ['依附型','共生型','过流型','衰退型','待补数据'].entries()){
    const start=Date.now()
    await active.locator('.study-switch button').nth(index).click()
    counts.push(Date.now()-start)
    assert.ok((await active.locator('.research-title h3').innerText()).includes(type))
    if(index>0){
      assert.doesNotMatch(await question(),/江城|汇彩|禾川|长澜|600|1,800|城南/)
      assert.equal(await active.getByRole('button',{name:'交办这项核查'}).count(),0)
    }
    if(index===2){
      await shot('flow')
      await click('看分型依据')
      await shot('method')
      assert.equal(await active.locator('.leaf-study.branch-active b').innerText(),'过流型')
      await click('看县域图景')
    }
 }
 console.log('sample switch ms incl. input',counts)
 await click('恢复本县')
 await click('改数试算')
 const end=active.locator('.study-editor input').nth(5)
 await end.fill('220')
 await active.locator('.sheet-body').evaluate(s=>s.scrollTop=0)
 assert.match(await active.locator('.research-title h3').innerText(),/共生型/)
 await click('恢复本县')
 assert.match(await active.locator('.research-title h3').innerText(),/依附型/)
 await click('交办这项核查')
 const note=active.locator('textarea').first()
 assert.match(await note.inputValue(),cold?/550/:/600/)
 await shot('task')
 await click('加入行动簿')
 await active.locator('.task-detail').waitFor()
 const saved:Boot=await(await page.request.get(base+'/api/state?book='+b.id)).json()
 const a=assess(saved.book,target)
 assert.equal(a.study.kind,'依附型')
 const cue=investigation(a)
 const task=saved.book.actions.at(-1)!
 assert.equal(task.org,cue.checks[cue.focus].org)
 assert.deepEqual(task.refs,cue.checks[cue.focus].refs)
 assert.equal(saved.book.studies?.length,b.studies?.length)
 assert.deepEqual(errors,[])
 console.log('verified',task.title,task.refs.length,'evidence refs')
}finally{await browser.close()}
