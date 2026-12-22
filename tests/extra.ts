import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
import {scene} from '../tools/scene.ts'
import type {Boot} from '../shared/types.ts'
import {assess} from '../shared/analysis.ts'
import assert from 'node:assert/strict'

const base='http://127.0.0.1:'+(process.env.MENGZE_PORT||12425)
const phone=process.argv.includes('phone'),calc=process.argv.includes('calc')
const dir='tmp/extra-'+(phone?'phone':'large')+(calc?'-calc':'')
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch()
try{
 const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1366,height:768},locale:'zh-CN'})
 const b=await scene(page.request,'after',base)
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message.slice(0,100)))
 await page.addInitScript(k=>localStorage.setItem('mz-current',k),b.id)
 page.setDefaultTimeout(6700)
 const yes=async (name:string)=>page.getByRole('button',{name,exact:true}).first().click()
 const q=(s:string)=>page.locator(s).first()
 const shot=async(name:string,delay=750)=>{
   await page.waitForTimeout(delay)
   await page.screenshot({path:dir+'/'+name+'.png'})
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0)
 }
 await page.goto(base+(calc?'/#cases/pack-case':''))
 if(calc){
   await yes('换个数试算')
   await q('.calculator select').selectOption('#new')
   await q('.extra-preview').waitFor()
   await q('.extra-preview').scrollIntoViewIfNeeded()
   await shot('calc')
   assert.equal(await q('.extra-preview strong').textContent(),'70%')
   await yes('让梦泽分析这个假设')
 }else{
   await q('.home-ask input').fill('如果软包装再有一家新买家，明年能转 1,200 吨，可以约谈吗？')
   await q('.home-ask input').press('Enter')
 }
 await q('.hypothesis').waitFor({timeout:41000})
 await page.waitForSelector('.veil',{state:'hidden'})
 await q('.case-answer .extra-preview').waitFor()
 await shot('answer',970)
 console.log((await q('.turn-by').innerText()).split('\n')[0],(await q('.turn-text').innerText()).slice(0,225))
 const read=()=>q('.extra-preview strong').innerText()
 assert.equal(await read(),'70%')
 await yes('只算一半')
 await shot('half')
 assert.equal(await read(),'60%')
 assert.match(await q('.hypothesis').innerText(),/只算一半.*600/)
 assert.match(await q('.hypothesis').innerText(),/60%/)
 await yes('不计入')
 await shot('none')
 assert.equal(await read(),'50%')
 assert.match(await q('.hypothesis').innerText(),/不计这笔新增意向/)
 assert.match(await q('.hypothesis').innerText(),/50%/)
 await yes('全部计入')
 await page.waitForTimeout(700)
 assert.equal(await read(),'70%')
 await q('.extra-preview .legend-fixed').click()
 assert.match(await q('.extra-preview .preview-info').innerText(),/禾川食品\s*600/)
 await q('.extra-preview .legend-affected').click()
 await q('.claim-calc').waitFor()
 await shot('math')
 assert.match(await q('.claim-calc').innerText(),/3,000.*1,200.*4,200/)
 await yes('关闭')
 await yes('交办核实')
 await q('.sheet').waitFor()
 await shot('check')
 await yes('加入行动簿')
 await q('.task-detail').waitFor()
 await shot('task')
 const data=await (await page.request.get(base+'/api/state?book='+b.id)).json() as Boot
 const action=data.book.actions.at(-1)!
 console.log('核实',action.title,action.org||'无预设企业')
 assert.ok(!action.org)
 assert.equal(data.book.facts.length,b.facts.length)
 assert.equal(assess(data.book,'pack').load,50)
 assert.equal(data.book.inquiries.find(i=>i.id==='pack-case')!.versions.length,b.inquiries.find(i=>i.id==='pack-case')!.versions.length)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
