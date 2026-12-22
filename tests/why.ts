import {chromium} from 'playwright'
import {strict as assert} from 'node:assert'
import {scene} from '../tools/scene.ts'
import {mkdirSync} from 'node:fs'
import type {Boot} from '../shared/types.ts'
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT??12425)
const live=process.argv.includes('live'),local=!live
const width=Number(process.argv[2]||1366),height=Number(process.argv[3]||768)
const dir='tmp/whys/'+width+(live?'-live':'-local')
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch()
const page=await browser.newPage({viewport:{width,height},locale:'zh-CN'})
page.setDefaultTimeout(5100)
try{
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message.slice(0,130)))
  const initial=await scene(page.request,'after',base)
  if(local)await page.request.post(base+'/api/change',{data:{book:initial.id,rev:initial.rev,command:{type:'profile',owner:initial.owner,model:'local'}}})
  await page.addInitScript(id=>localStorage.setItem('mz-current',id),initial.id)
  const state=async()=>((await(await page.request.get(base+'/api/state?book='+initial.id)).json()) as Boot).book
  const click=async(label:string)=>page.getByRole('button',{name:label,exact:true}).first().click()
  const shot=async(label:string,delay=540)=>{
    await page.waitForTimeout(delay)
    await page.screenshot({path:dir+'/'+label+'.png'})
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0)
  }
  const exit=async()=>{
    await page.keyboard.press('Escape')
    await page.getByRole('dialog').waitFor({state:'hidden'})
  }
  await page.goto(base)
  const ask=async(q:string,key:string)=>{
    await page.getByRole('link',{name:'今日'}).first().click()
    const input=page.locator('.home-ask input')
    await input.fill(q)
    await input.press('Enter')
    await page.getByRole('dialog').waitFor({state:'hidden',timeout:38000})
    await page.locator('.turn-card .turn-text').first().waitFor()
    const b=await state()
    const host=b.inquiries.find(i=>i.turns.at(-1)?.q===q)!
    const last=host.turns.at(-1)!
    if(key==='past'||key==='threshold')assert.equal(host.id,'pack-case')
    assert.equal(last.q,q)
    console.log(key,last.model,last.plan?.intent,last.answer.slice(0,154))
    const m=last.plan!
    assert.ok(m.needPower==null&&m.open==null&&m.gate==null)
    await shot(key,820)
    return last
  }
  const first=await ask('原来那八成怎么算的？是哪句话让你改判的？','past')
  assert.match(first.answer,/80%|八成|4,?800/)
  assert.match(first.answer,/50%|五成|3,?000/)
  assert(first.tools.some(t=>t.pair?.inquiry==='pack-case'))
  await click('查看当时的覆盖率算式')
  assert.match(await page.locator('.claim-calc').innerText(),/4,800/)
  await shot('old')
  await exit()
  await click('查看现在的覆盖率算式')
  assert.match(await page.locator('.claim-calc').innerText(),/3,000/)
  await exit()
  await page.locator('.rationale .replay').click()
  await page.locator('.rationale .replay.playing').waitFor()
  await shot('playing',780)
  await click('停止回放')
  await click('再看改判')
  await page.locator('.studio-bridge.settled').waitFor({timeout:9600})
  await shot('again')
  await exit()
  const gate=await ask('70% 的约谈门槛是谁定的？是江城彩印提的，还是研究里的标准？','threshold')
  assert.match(gate.answer,/江城彩印|项目方/)
  await page.locator('.rationale-file').first().click()
  await page.getByRole('dialog').first().waitFor()
  await shot('source')
  assert.match(await page.getByRole('dialog').first().innerText(),/建议书/)
  await exit()
  await click('看县域分型依据')
  await page.locator('.branch-tree').waitFor()
  await exit()
  await ask('这三家企业都在抱怨什么？','wait')
  assert.equal(await page.locator('.rationale-waits button').count(),3)
  await click('回查泽丰米业的打样记录')
  await page.getByRole('dialog').first().waitFor()
  assert.match(await page.getByRole('dialog').first().innerText(),/泽丰米业/)
  await exit()
  const gap=await ask('长澜冷链缺的 550kVA 是怎么算的？','cold')
  assert.match(gap.answer,/550/)
  assert.match(gap.answer,/1,?400/)
  assert.match(gap.answer,/850/)
  const end=await state()
  assert.deepEqual(initial.actions,end.actions)
  assert.deepEqual(initial.interviews,end.interviews)
  assert.deepEqual(initial.facts,end.facts)
  assert.deepEqual(errors,[])
  console.log(width,'回查旧版、现版、录音、重播、项目门槛、共性、冷链缺口通过')
} catch(e){await page.screenshot({path:dir+'/error.png'});throw e}
finally{await browser.close()}
