import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
import {scene} from '../tools/scene.ts'
import assert from 'node:assert/strict'
import type {Boot} from '../shared/types.ts'
const args=process.argv.slice(2)
const width=Number(args[1]??1366),height=Number(args[2]??768)
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT??12425)
const dir='tmp/seat/'+args[0]
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch()
const page=await browser.newPage({viewport:{width,height},locale:'zh-CN',timezoneId:'Asia/Shanghai'})
const errors:string[]=[]
let calls=0
page.on('pageerror',e=>errors.push(e.message.slice(0,150)))
page.on('websocket',()=>calls++)
page.setDefaultTimeout(5500)
const button=(name:string)=>page.locator('[role=dialog] button,.app:not([inert]) button').and(page.getByRole('button',{name})).first()
const click=async(name:string)=>button(name).click()
const shot=async(n:string,ms=420)=>{
  await page.waitForTimeout(ms)
  await page.mouse.move(9,12)
  await page.screenshot({path:dir+'/'+n+'.png'})
  const info=await page.evaluate(()=>{
    const end=Math.round((document.querySelector('.hearing-input')?.getBoundingClientRect().bottom??0)-innerHeight)
    const over=[...document.querySelectorAll('article,section,button,header,aside,.stock-status,.hearing-input,.math-role')].filter(x=>x.clientWidth>0&&x.scrollWidth-x.clientWidth>5).map(el=>el.className)
    return {end,over,left:document.documentElement.scrollWidth-innerWidth}
  })
  if(info.over.length||info.end>0)console.log(n,info.end,info.over.slice(0,4))
  assert.equal(info.left,0)
}
try{
 const b=await scene(page.request,'before',base,'临时插话')
 const state=async()=>((await (await page.request.get(base+'/api/state?book='+b.id)).json()) as Boot).book
 await page.addInitScript(k=>localStorage.setItem('mz-current',k),b.id)
 await page.goto(base+'/#today')
 const home=page.locator('.home-ask input'),seat=page.locator('.hearing-input input')
 const say=async(w:string)=>{await seat.fill(w);await seat.press('Enter')}
 const title='明天还要和江城彩印谈这条线吗？'
 await home.fill(title);await home.press('Enter')
 await page.locator('.mission-book').waitFor()
 await shot('01-instruct',1180)
 assert.equal(await page.locator('.commission-title h1').textContent(),title)
 const rev=(await state()).rev
 await say('为什么是 1,800 吨？')
 await page.locator('.sum-total').waitFor()
 await shot('02-basis',840)
 await page.keyboard.press('Escape')
 await click('暂缓约谈')
 await click('确认暂缓')
 await button('恢复约谈').waitFor()
 await shot('03-stopped')
 await click('恢复约谈')
 await page.locator('.pause-paper .btn.solid').click()
 await button('暂缓约谈').waitFor()
 await say('如果先按 600 吨试算呢？')
 await shot('04-change')
 assert.equal(await page.locator('.stock-status strong').textContent(),'50%')
 assert.equal((await state()).rev,rev+2)
 await say('改为两千吨呢')
 await shot('05-revise')
 assert.equal(await page.locator('.stock-status strong').textContent(),'73.3%')
 await say('先别打，我有新纪要')
 await shot('06-interrupt')
 await page.getByLabel('纪要原话').fill('周经理说，上个月能转给本地六百吨。')
 await shot('07-month')
 assert.ok(await page.locator('.memo-reading.scope').isVisible())
 assert.equal(await button('确认纪要并重算').count(),0)
 await say('再补一句，未来一年能转回本地两千吨，另外四百吨是客户指定。')
 await shot('08-year')
 await page.locator('.memo-reading.ready').waitFor()
 assert.equal((await state()).rev,rev+2)
 assert.equal(await button('回访禾川食品').count(),0)
 await click('确认纪要并重算')
 await page.locator('.next-report').waitFor()
 await shot('09-confirmed',2640)
 const after=await state()
 const item=after.inquiries.find(i=>i.id==='pack-case')!
 assert.equal(item.versions.length,2)
 assert.ok(Math.abs(item.versions[1].load!-73.33333333)<.001)
 assert.equal(item.versions[1].verdict,'prepare')
 assert.equal(after.actions.find(a=>a.inquiry===item.id&&a.kind==='meet')?.status,'open')
 assert.equal(after.interviews.length,0)
 assert.equal(calls,0)
 await page.reload()
 await page.locator('.next-report').waitFor()
 await shot('10-resumed',880)
 await click('准备会商单')
 await shot('11-brief')
 assert.deepEqual(errors,[])
 console.log('same commission',item.id,item.versions.map(v=>v.load),'calls',calls,'revision',after.rev)
}catch(e){
 console.log(String(e).slice(0,400),errors)
 await shot('failed')
 process.exitCode=1
}finally{await browser.close()}
