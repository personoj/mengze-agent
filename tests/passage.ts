import { chromium } from 'playwright'
import type { Page } from 'playwright'
import { scene } from '../tools/scene.ts'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { mkdir, readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { assess, diagnose, priority } from '../shared/analysis.ts'
import type { Boot } from '../shared/types.ts'
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT||'12425')
const browser=await chromium.launch()
const dir='tmp/handoff'
await mkdir(dir,{recursive:true})
const errors:string[]=[]
const monitor=(page:Page)=>{
  page.on('pageerror',e=>errors.push(e.name+' '+e.message.slice(0,130)))
  page.on('response',r=>{if(!r.ok()&&r.status()!==304)errors.push(r.status()+' '+new URL(r.url()).pathname)})
  page.setDefaultTimeout(7000)
}
try{
  for(const state of ['paid','zero','miss','partial','cost']){
    const mobile=state==='zero'
    const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1366,height:768},locale:'zh-CN',timezoneId:'Asia/Shanghai'})
    monitor(page)
    const b=await scene(page.request,['paid','zero'].includes(state)?'trial':state,base)
    await page.addInitScript(k=>localStorage.setItem('mz-current',k),b.id)
    const click=async(name:string)=>{
      const overlay=page.getByRole('dialog')
      const focus=await overlay.count()?overlay:page
      await focus.getByRole('button',{name}).first().click()
    }
    const shot=async(label:string,wait=520)=>{
      await page.evaluate(()=>document.fonts.ready)
      await page.waitForTimeout(wait)
      await page.screenshot({path:dir+'/'+state+'-'+label+'.png'})
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth))
    }
    await page.goto(base+'/#insight/pack/pack-case')
    await page.waitForSelector('.result-next')
    if(!['paid','zero'].includes(state)){
      const text=await page.locator('.result-next .path-cta').innerText()
      if(state==='partial')assert.match(text,/追加/)
      if(state==='miss')assert.match(text,/排队/)
      if(state==='cost')assert.match(text,/支出/)
      await shot('review',1260)
      await click('交给下一位经办人')
      await shot('paper',1060)
      console.log(state,text.split('\n').at(-1))
      await page.close()
      continue
    }
    await click('安排首单核查')
    await click('加入行动簿')
    await page.waitForSelector('.task-detail')
    await click('核对首笔采购')
    await click(mobile?'仍未下单':'调入演练采购单')
    await shot('check')
    await click('确认凭证并复盘')
    await page.locator('.po-form').waitFor({state:'detached'})
    await page.reload()
    await page.locator('.result-next').waitFor()
    const now=await (await page.request.get(base+'/api/state?book='+b.id)).json() as Boot
    const a=assess(now.book,'pack')
    assert.equal(a.purchase?.n,mobile?0:60);assert.equal(a.load,50)
    assert.equal(a.impact?.accepted,3);assert.equal(a.study.kind,'依附型')
    assert.equal(priority(a).rank,mobile?5:1)
    assert.match(diagnose(a).action,mobile?/未转单/:/复购/)
    await shot('result',1300)
    await click('交给下一位经办人')
    await shot('paper',1200)
    const dl=page.waitForEvent('download')
    await click('导出交接页')
    const file=resolve(dir,state+'.html')
    await (await dl).saveAs(file)
    const raw=await readFile(file,'utf8')
    assert.ok(!raw.includes('sk-'+'test'))
    assert.ok(!raw.includes('/api/clip'))
    const separate=await browser.newContext({viewport:{width:1280,height:850},offline:true,locale:'zh-CN',acceptDownloads:false})
    const printed=await separate.newPage()
    monitor(printed)
    await printed.goto(pathToFileURL(file).toString())
    assert.equal(await printed.locator('img').count(),3)
    assert.ok(await printed.locator('img').evaluateAll(els=>els.every(e=>(e as HTMLImageElement).naturalWidth>100)))
    await printed.locator('summary').click()
    await printed.locator('audio').evaluate(async e=>{await (e as HTMLAudioElement).play()})
    await printed.waitForFunction(()=>+document.querySelector('audio')!.currentTime>.24)
    assert.equal(await printed.locator('button').count(),0)
    await printed.locator('audio').evaluate(e=>(e as HTMLAudioElement).pause())
    await printed.locator('summary').click()
    await printed.evaluate(()=>scrollTo(0,0))
    await printed.screenshot({path:dir+'/'+state+'-offline.png'})
    await printed.pdf({path:dir+'/'+state+'-print.pdf',format:'A4',printBackground:true})
    console.log(state,'print and audio ok',raw.length,'bytes',a.purchase?.n,diagnose(a).action)
    await separate.close()
    await page.close()
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
