import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {scene} from '../tools/scene.ts'
import {makeDraft} from '../shared/extract.ts'
import type {Boot} from '../shared/types.ts'
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT??12425)
const browser=await chromium.launch()
const root='tmp/date-action'
mkdirSync(root,{recursive:true})
try{
  for(const [quantity,accept,caption,w] of [[600,true,'已暂停',1280],[1800,false,'保留安排',1440],[1799.99,false,'已撤回',1536],[0,false,'已撤回',375]] as const){
    const page=await browser.newPage({viewport:{width:w,height:w<480?812:w>1366?900:720},locale:'zh-CN',reducedMotion:'reduce'})
    page.setDefaultTimeout(8500)
    const errors:string[]=[]
    page.on('pageerror',e=>errors.push(e.message))
    let b=await scene(page.request,'before',base)
    const change=async(command:unknown)=>{
      const r=await page.request.post(base+'/api/change',{data:{book:b.id,rev:b.rev,command}})
      assert.ok(r.ok())
      b=(await r.json() as Boot).book
    }
    if(accept)await change({type:'decide',inquiry:'pack-case',kind:'采纳',reason:'已核对出行时间，保留暂定安排。'})
    const quote='可转回本地 '+quantity+' 吨，其余 '+(2400-quantity)+' 吨为客户指定。'
    const items=([['open',quantity],['bound',2400-quantity],['goal',7],['lead',21]] as const).map(([metric,value])=>makeDraft(b,'hechuan',metric,{metric,value,quote:['goal','lead'].includes(metric)?'要等 21 天，希望 7 天出样。':quote}))
    await change({type:'record',items})
    assert.equal(b.actions[0].status,accept?'paused':quantity>=1800?'open':'withdrawn')
    await page.addInitScript(id=>localStorage.setItem('mz-current',id),b.id)
    await page.goto(base+'/#cases/pack-case')
    await page.getByRole('button',{name:'与上版比较'}).click()
    const ticket=page.locator('.tearoff')
    await ticket.waitFor()
    assert.match(await ticket.getAttribute('aria-label')||'',new RegExp(caption))
    assert.equal(await ticket.locator('.dry-stamp').count(),Number(quantity<1800))
    await page.evaluate(()=>document.fonts.ready)
    await page.waitForTimeout(460)
    const amount=await page.locator('.studio-percent strong').innerText()
    const box=await page.locator('.studio').evaluate(el=>[el.clientWidth,el.scrollWidth,el.clientHeight,el.scrollHeight])
    assert.ok(box[1]-box[0]<2)
    await page.screenshot({path:root+'/'+quantity+'.png'})
    if(quantity===1799.99){
      assert.equal(amount,'＜70%')
      assert.match(await page.locator('.studio-count').innerText(),/4,199\.99[\s\S]*0\.01/)
      assert.match(await page.locator('.trigger-line').innerText(),/1,799\.99[\s\S]*600\.01/)
      assert.match(await page.locator('.studio .legend-held').innerText(),/600\.01/)
    }
    console.log(quantity,caption,amount,box)
    await ticket.click()
    await page.locator('.task-detail').waitFor()
    await page.keyboard.press('Escape')
    await page.locator('.yard-slip').click()
    assert.equal(await page.getByRole('dialog').locator('.claim-basis button').count(),4)
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
