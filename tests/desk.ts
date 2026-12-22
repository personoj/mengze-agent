import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { scene } from '../tools/scene.ts'
import { today,plus } from '../shared/format.ts'
const mobile=process.argv.includes('mobile')
const dir='tmp/desk'+(mobile?'-mobile':'')
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT??12425)
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch()
try{
 const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1366,height:768},locale:'zh-CN'})
 const b=await scene(p.request,'after',base)
 const error:string[]=[]
 p.on('pageerror',e=>error.push(e.message.slice(0,120)))
 p.setDefaultTimeout(7900)
 await p.addInitScript(id=>localStorage.setItem('mz-current',id),b.id)
 await p.goto(base+'/#tasks')
 const dialog=p.getByRole('dialog')
 const button=async(name:string)=>{
   const scope=await dialog.count()?dialog:p
   await scope.getByRole('button',{name}).first().click()
 }
 const shot=async(name:string)=>{
   await p.evaluate(()=>document.fonts.ready)
   await p.waitForTimeout(580)
   await p.screenshot({path:dir+'/'+name+'.png'})
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),mobile?390:1366)
 }
 const esc=async()=>{await p.keyboard.press('Escape');await p.waitForTimeout(470)}
 await p.waitForSelector('.agenda-note')
 assert.match(await p.locator('.agenda-note').innerText(),/已撤回/)
 if(!mobile){
   assert.equal(await p.locator('.week-days button').nth(1).locator('i').count(),0)
   await p.locator('.week-days button').nth(1).click()
   await button('安排在这一天')
   assert.equal(await dialog.locator('input[type=date]').inputValue(),plus(today(),1))
   await button('取消')
   await button('查看全部日期')
 }
 await button('已撤回')
 await p.locator('.agenda-row').click()
 await shot('withdrawal')
 assert.match(await dialog.locator('.agenda-evidence').innerText(),/50%/)
 await button('回看变化')
 await dialog.locator('.studio-bridge.settled').waitFor()
 await esc()
 assert.equal(await dialog.locator('.task-detail').count(),1)
 await esc()
 await p.getByRole('link',{name:'地方档案'}).click()
 await p.locator('.folder-card').first().waitFor()
 await shot('catalog')
 await p.getByLabel('搜索地方档案').fill('泽丰')
 assert.equal(await p.locator('.folder-card').count(),1)
 await p.locator('.file-tabs button').nth(1).click()
 assert.equal(await p.getByLabel('搜索地方档案').inputValue(),'泽丰')
 await p.locator('.file-tabs button').first().click()
 await button('泽丰米业')
 await shot('rice')
 await button('产业联系')
 await p.locator('.atlas-view.built').waitFor({timeout:14000})
 assert.match(await p.locator('.atlas-person').innerText(),/泽丰米业/)
 await shot('rice-neighbors')
 await button('档案目录')
 assert.equal(await p.getByLabel('搜索地方档案').inputValue(),'泽丰')
 await p.getByLabel('搜索地方档案').fill('禾川')
 await button('禾川食品')
 await p.locator('.identity-values button').first().click()
 await shot('fact')
 assert.match(await dialog.locator('.fact-head').innerText(),/600/)
 await esc()
 await p.getByRole('button',{name:'重听这句'}).first().click()
 await p.waitForSelector('.identity-voice .replay.playing')
 await shot('playing')
 assert.deepEqual(error,[])
 console.log('saved schedule date, filters, selected plant and source verified')
}finally{await browser.close()}
