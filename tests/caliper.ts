import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {scene} from '../tools/scene.ts'
import {mkdirSync} from 'node:fs'
import type {Boot} from '../shared/types.ts'
const width=Number(process.argv[2]||1366),height=Number(process.argv[3]||768)
const dir='tmp/caliper/'+width
mkdirSync(dir,{recursive:true})
const url='http://127.0.0.1:'+(process.env.MENGZE_PORT??12425)
const browser=await chromium.launch()
const page=await browser.newPage({viewport:{width,height},locale:'zh-CN',hasTouch:width<700})
try{
  page.setDefaultTimeout(4700)
  const initial=await scene(page.request,'after',url)
  await page.addInitScript(id=>localStorage.setItem('mz-current',id),initial.id)
  await page.goto(url+'/#insight/pack/pack-case')
  const text=async(t:string)=>page.getByRole('button',{name:t,exact:true}).first().click()
  const shot=async(name:string)=>{
    await page.waitForTimeout(435)
    const view=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth])
    assert.equal(view[0],view[1])
    await page.screenshot({path:dir+'/'+name+'.png'})
  }
  await page.locator('.county-badge').click()
  await text('看分型依据')
  await shot('before')
  await text('试试分界')
  const slide=page.locator('.caliper svg[role=slider]')
  await slide.scrollIntoViewIfNeeded()
  await shot('start')
  const rect=await slide.boundingBox()
  assert.ok(rect)
  const move=async(value:number,steps=1)=>page.mouse.move(rect.x+(55+598*(value-140)/120)*rect.width/708,rect.y+rect.height*.68,{steps})
  await move(180)
  await page.mouse.down()
  await move(200,25)
  assert.equal(await slide.getAttribute('aria-valuenow'),'200')
  await shot('tie')
  assert.match(await page.locator('.research-title').innerText(),/依附型/)
  await move(214,18)
  await page.mouse.up()
  assert.match(await page.locator('.research-title').innerText(),/共生型/)
  await shot('plus')
  await page.locator('.caliper-controls button[aria-label*="试算分界"]').click()
  await slide.press('ArrowRight')
  assert.equal(await slide.getAttribute('aria-valuenow'),'201')
  assert.match(await page.locator('.research-title').innerText(),/共生型/)
  await page.locator('.dial-home').click()
  assert.equal(await slide.getAttribute('aria-valuenow'),'180')
  await text('返回分型')
  await page.locator('.study-switch button').nth(2).click()
  await text('试试分界')
  assert.match(await page.locator('.research-title').innerText(),/过流型/)
  await page.locator('.caliper-controls button[aria-label*="试算分界"]').click()
  assert.match(await page.locator('.research-title').innerText(),/衰退型/)
  await shot('flow')
  await text('看本县图景')
  await text('返回观察')
  const state=(await(await page.request.get(url+'/api/state?book='+initial.id)).json() as Boot).book
  assert.deepEqual(initial,state)
  console.log(width,'拖过分界、键盘试算、切换人口净流分支，不改档案')
}catch(e){
  await page.screenshot({path:dir+'/error.png'})
  throw e
}finally{await browser.close()}
