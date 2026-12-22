import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { seed } from '../server/seed.ts'
import { makeDraft } from '../shared/extract.ts'
import { replies } from '../shared/story.ts'
import { id } from '../shared/format.ts'
import type { Boot } from '../shared/types.ts'
import assert from 'node:assert/strict'
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT??'12425')
const w=Number(process.argv[2]??1440),h=Number(process.argv[3]??900)
const folder='tmp/studio-'+w
mkdirSync(folder,{recursive:true})
const browser=await chromium.launch()
const page=await browser.newPage({viewport:{width:w,height:h},deviceScaleFactor:1,locale:'zh-CN'})
try{
  const r=await page.request.post(base+'/api/new',{data:{name:'动效校验',demo:true,area:'云梦县',owner:'林知衡'}})
  const b=(await r.json() as Boot).book
  const data=([['open',600,0],['bound',1800,0],['lead',21,1],['goal',7,1]] as const).map(([m,n,i])=>makeDraft(b,'hechuan',m,{metric:m,value:n,quote:replies[i]},true))
  const call={org:'hechuan',inquiry:'pack-case',duration:25,lines:replies.slice(0,2).map((text,i)=>({id:id(),speaker:'company',kind:'recorded',clip:'say'+i,text,offset:i*10}))}
  const c=await page.request.post(base+'/api/change',{data:{book:b.id,rev:b.rev,command:{type:'record',items:data,call}}})
  assert.equal(c.status(),200)
  await page.addInitScript(k=>localStorage.setItem('mz-current',k),b.id)
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message.slice(0,150)))
  const start=Date.now()
  const snap=async(label:string,wait=180)=>{
    await page.waitForTimeout(wait)
    await page.screenshot({path:folder+'/'+label+'.png'})
    console.log(label,Date.now()-start,await page.locator('.studio-percent').innerText())
  }
  const click=async(name:string)=>page.getByRole('button',{name,exact:true}).first().click({timeout:4500})
  await page.goto(base+'/#cases/pack-case')
  await click('与上版比较')
  await page.waitForSelector('.studio')
  await page.evaluate(()=>document.fonts.ready)
  await snap('early',265)
  await snap('mid',940)
  await snap('settled',1500)
  console.log(await page.locator('.studio').evaluate(el=>[el.clientWidth,el.scrollWidth,el.clientHeight,el.scrollHeight]))
  await click('厂房与电力仍够用')
  await page.locator('.claim-check').waitFor()
  assert.equal(await page.getByRole('dialog').locator('.claim-basis button').count(),4)
  await page.keyboard.press('Escape')
  await click('回访前')
  await snap('before',860)
  await click('试算')
  await click('试试临界值 1,800 吨')
  await snap('what',480)
  assert.match(await page.locator('.studio-percent').innerText(),/70%/)
  assert.match(await page.locator('.legend-released').innerText(),/1,200/)
  assert.match(await page.getByRole('dialog').locator('.legend-held').innerText(),/600/)
  await click('核实放开条件')
  const note=page.getByRole('dialog').locator('textarea')
  assert.match(await note.inputValue(),/1,200.*1,800.*70%/)
  await click('取消')
  await page.getByRole('dialog').locator('.unlock-panel.conditional').waitFor()
  assert.match(await page.locator('.studio-percent').innerText(),/70%/)
  await click('回到已确认的记录')
  await page.waitForTimeout(500)
  assert.match(await page.locator('.studio-percent').innerText(),/50%/)
  await click('试算')
  await click('试试临界值 1,800 吨')
  await click('核实放开条件')
  await click('加入行动簿')
  await page.getByRole('dialog').locator('.task-detail').waitFor()
  const end=(await (await page.request.get(base+'/api/state?book='+b.id)).json() as Boot).book
  assert.equal(end.actions.at(-1)?.org,'hechuan')
  assert.equal(end.actions.at(-1)?.kind,'verify')
  assert.equal(end.actions[0].status,'withdrawn')
  assert.equal(end.inquiries[0].versions.at(-1)?.load,50)
  console.log('untouched 50%, new verification saved')
  assert.deepEqual(errors,[])
}finally{await browser.close()}
