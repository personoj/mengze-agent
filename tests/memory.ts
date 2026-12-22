import {chromium} from 'playwright'
import type {Boot} from '../shared/types.ts'
import {scene} from '../tools/scene.ts'
import {monitorAudio,startCapture,getSamples} from '../tools/monitor-audio.ts'
import {chronicle,preferredCase} from '../shared/memory.ts'
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
const mobile=process.argv.includes('mobile')
const port=process.env.MENGZE_PORT??'12425',base='http://127.0.0.1:'+port
const dir='tmp/memory'+(mobile?'-phone':'')
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch()
const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},deviceScaleFactor:mobile?1:1.33,locale:'zh-CN'})
const bad:string[]=[]
p.on('pageerror',e=>bad.push(e.message.slice(0,130)))
p.setDefaultTimeout(7800)
try{
  const b=await scene(p.request,'trial',base)
  await monitorAudio(p)
  await p.addInitScript(k=>localStorage.setItem('mz-current',k),b.id)
  await p.goto(base)
  const dialog=p.getByRole('dialog')
  const click=async(name:string)=>{
    const root=await dialog.count()?dialog:p
    await root.getByRole('button',{name}).first().click()
  }
  const snap=async(label:string,ms=690)=>{
    await p.evaluate(()=>document.fonts.ready)
    await p.waitForTimeout(ms)
    await p.screenshot({path:dir+'/'+label+'.png'})
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
  }
  const escape=async()=>{await p.keyboard.press('Escape');await p.waitForTimeout(520)}
  await click('安排首单核查')
  await click('加入行动簿')
  await dialog.locator('.task-detail').waitFor()
  await click('核对首笔采购')
  await click(mobile?'仍未下单':'调入演练采购单')
  await click('确认凭证并复盘')
  await p.waitForSelector('.result-next')
  await click('交给下一位经办人')
  await snap('letter',1250)
  await click('按过程回看')
  await snap('thread')
  const tabs=dialog.getByRole('tab')
  assert.equal(await tabs.count(),7)
  const status=await(await p.request.get(base+'/api/state?book='+b.id)).json() as Boot
  const history=chronicle(status.book,'pack',preferredCase(status.book,'pack'))
  assert.deepEqual(history.story.map(c=>c.kind),['earlier','plan','call','change','pattern','pilot','invoice'])
  assert.equal(history.story[0].actor,'顾清')
  assert.equal(history.story[1].value,'80%')
  assert.equal(history.story[3].value,'50%')
  assert.equal(history.story[6].value,mobile?'0吨':'60吨')
  const current=()=>dialog.locator('.moment.selected').getAttribute('aria-label')
  const tab=async(index:number)=>{
    await tabs.nth(index).scrollIntoViewIfNeeded()
    await tabs.nth(index).click()
    await p.waitForTimeout(260)
  }
  await tab(0)
  await snap('old')
  assert.match(await dialog.locator('.selected-episode').innerText(),/顾清/)
  await p.keyboard.press('ArrowRight')
  assert.match(await current()??'',/80%/)
  await click('回查')
  await dialog.locator('.claim-check').waitFor()
  assert.match(await dialog.locator('.claim-calc').textContent()??'',/4,800.*6,000.*80%/)
  await escape()
  assert.match(await current()??'',/80%/)
  await startCapture(p)
  await tab(2)
  await dialog.locator('.tape-light.active').waitFor()
  await snap('tape',1040)
  assert.match(await dialog.locator('.selected-episode article').innerText(),/六百吨/)
  await dialog.locator('.tape-light.active').waitFor({state:'hidden',timeout:10500})
  const t=await getSamples(p,dir+'/sound.pcm')
  assert(readFileSync(dir+'/sound.pcm').some(x=>x>50))
  console.log('voice played',t)
  await tab(3)
  await click('重看这次变化')
  await dialog.locator('.studio-bridge.settled').waitFor()
  await escape()
  assert.match(await current()??'',/50%/)
  await click('后来发生了什么')
  assert.match(await current()??'',/18 天/)
  await click('回查')
  await dialog.locator('.claim-check').waitFor()
  assert.match(await dialog.locator('.claim-calc').innerText(),/18 天/)
  await escape()
  await tab(5)
  await snap('samples')
  assert.match(await dialog.locator('.selected-episode').innerText(),/3 批/)
  await tab(6)
  await click('看采购凭证')
  await dialog.locator('.evidence-body').waitFor()
  await escape()
  await click('关闭事项回看')
  await dialog.locator('.passage-window').waitFor()
  const dl=p.waitForEvent('download')
  await click('导出交接页')
  await (await dl).saveAs(dir+'/transfer.html')
  const html=readFileSync(dir+'/transfer.html','utf8')
  assert(!html.includes('memory-strip'))
  const final=(await (await p.request.get(base+'/api/state?book='+b.id)).json() as Boot).book
  assert.equal(final.rev,status.book.rev)
  assert.deepEqual(bad,[])
  console.log('read 7 chapters, returned to handoff, revision stable',final.rev)
}finally{await browser.close()}
