import {strict as assert} from 'node:assert'
import {mkdirSync,readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {scene} from '../tools/scene.ts'
import {director,rig,shoot,cut} from '../tools/camera.ts'
import {council} from '../shared/council.ts'
import type {Boot} from '../shared/types.ts'
const flags=(x:string)=>process.argv.includes(x)
const mobile=flags('mobile'),cloud=flags('cloud'),record=flags('record'),short=flags('short')
const tag=process.argv[2]||'council',out='tmp/film-'+tag
const width=mobile?390:flags('large')?1440:1366,height=mobile?844:flags('large')?900:768
mkdirSync(out,{recursive:true})
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT??'12425')
const browser=await chromium.launch()
const page=await browser.newPage({viewport:{width,height},locale:'zh-CN',hasTouch:mobile})
const {hold,click,move}=director(page)
const errors:string[]=[]
page.on('pageerror',e=>errors.push(e.message.slice(0,130)))
page.setDefaultTimeout(8200)
const tap=(name:string)=>page.getByRole('button',{name,exact:true}).first().click()
const shot=async(name:string,delay=520)=>{
  await hold(delay)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  assert.equal(await page.locator('.council-note').count(),1,'只显示当前产业的一件工作')
  await page.screenshot({path:out+'/'+name+'.png'})
}
try{
  const b=await scene(page.request,short?'trial':'after',base)
  if(!cloud)await page.request.post(base+'/api/change',{data:{book:b.id,rev:b.rev,command:{type:'profile',owner:b.owner,model:'local'}}})
  const state=async()=>(await (await page.request.get(base+'/api/state?book='+b.id)).json() as Boot).book
  if(record)await rig(page)
  await page.addInitScript(k=>localStorage.setItem('mz-current',k),b.id)
  await page.goto(base)
  await page.locator('.home-ask input').click()
  await page.locator('.ask-county').click()
  await page.locator('.council-page').waitFor({timeout:cloud?43000:8500})
  const last=page.url(),first=await state()
  const t=first.inquiries.at(-1)!.turns.at(-1)!
  assert.equal(t.tools[0].name,'排任务顺序')
  console.log(t.model,t.answer.slice(0,190))
  if(!short){
    await shot('before',750)
    assert.equal(page.url(),last)
    await tap('安排共享打样试单')
    await tap('确认发起试单')
    await tap('查看演练回单')
    await tap('完成复盘并调整策略')
    await page.locator('.result-next').waitFor()
    await page.goto(last)
    await page.reload()
    await page.locator('.council-page').waitFor()
    await page.getByText('上次会商意见',{exact:true}).waitFor()
  }
  const c=council(await state())
  assert.deepEqual(c.order,['cold','pack','tool'])
  assert.ok(c.moved&&c.changedLeader&&c.trial)
  await page.evaluate(()=>document.fonts.ready)
  await shot('now',1400)
  const capture=record?await shoot(page,out,width,height):null
  try{
    if(record){
      await capture!.note('重放试单后的换序')
      await move(width*.53,height*.61)
      await click('重看变化')
      await hold(1700)
      await click('了解食品包装的安排')
    }else await tap('了解食品包装的安排')
    await shot('pack',720)
    assert.match(await page.locator('.council-focus').innerText(),/首笔采购/)
    assert.equal(await page.locator('.council-focus .capacity-dial').count(),0)
    if(!mobile){
      if(record)await click('了解精密加工的安排')
      else await tap('了解精密加工的安排')
      await shot('tool')
      assert.match(await page.locator('.council-focus').innerText(),/驰远汽配/)
    }
    if(record)await click('了解冷链物流的安排')
    else await tap('了解冷链物流的安排')
    await shot('electricity',690)
    if(record)await click('跟进核查')
    else await tap('跟进核查')
    await page.getByRole('dialog').waitFor()
    await shot('task')
    assert.match(await page.getByRole('dialog').innerText(),/用电缺口/)
    await page.keyboard.press('Escape')
    await page.getByRole('dialog').waitFor({state:'hidden'})
    await tap('看当时的回单')
    await shot('archive')
    assert.match(await page.getByRole('dialog').innerText(),/试单/)
    await page.keyboard.press('Escape')
    await hold(520)
  }finally{await capture?.close()}
  if(record)cut(out,out+'/实录.mp4',0,Infinity,width)
  const [download]=await Promise.all([page.waitForEvent('download'),tap('保存会商单')])
  const target=resolve(out,'离线会商单.html')
  await download.saveAs(target)
  const html=readFileSync(target,'utf8')
  assert.ok(!/<script|https?:|sk-[a-z0-9]{10}/i.test(html))
  const witness=await browser.newPage({viewport:{width:1040,height:960},locale:'zh-CN'})
  await witness.goto(pathToFileURL(target).href)
  assert.equal(await witness.locator('article').count(),3)
  await witness.screenshot({path:out+'/minutes.png'})
  assert.match(await witness.locator('article').first().innerText(),/增容/)
  assert.ok((await witness.locator('li').count())>4)
  assert.deepEqual(errors,[])
  console.log(c.moveNote,html.length,'exported')
}catch(e){console.log(errors);await page.screenshot({path:out+'/failed.png'});throw e}
finally{await browser.close()}
