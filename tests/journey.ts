import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import {assess} from '../shared/analysis.ts'
import type { Boot } from '../shared/types.ts'
const port=process.env.MENGZE_PORT||'12425'
const base='http://127.0.0.1:'+port
const outcome=process.argv[2]||'按期交付'
const cloud=process.argv[3]==='cloud'
const mobile=process.argv.includes('mobile')
const complete=process.argv.includes('complete')&&outcome==='按期交付'
const relay=complete&&process.argv.includes('relay')
const width=mobile?390:1440, height=mobile?844:900
const native=process.env.MZ_BROWSER??''
const software=process.env.MZ_SOFTWARE==='1'
const dir='tmp/journey-'+(cloud?'online':'local')+(mobile?'-mobile':'')+(native?'-'+native:'')+(software?'-cpu':'')
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:native||undefined,args:software?['--disable-webgl']:[]})
try {
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:2,locale:'zh-CN',timezoneId:'Asia/Shanghai'})
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message.slice(0,140)))
  page.on('response',r=>{if(!r.ok())errors.push(r.status()+' '+new URL(r.url()).pathname)})
  const request=page.request
  const state=await (await request.post(base+'/api/new',{data:{demo:true,area:'云梦县',name:'隔离验收 '+Date.now().toString().slice(-6),owner:'林知衡'}})).json() as Boot
  if(!cloud&&process.env.MENGZE_OFFLINE!=='1')await request.post(base+'/api/change',{data:{book:state.book.id,rev:state.book.rev,command:{type:'profile',owner:'林知衡',model:'local'}}})
  await page.addInitScript(book=>localStorage.setItem('mz-current',book),state.book.id)
  let chunks=0
  page.on('websocket',ws=>ws.on('framereceived',r=>{if(typeof r.payload!=='string')chunks++}))
  page.setDefaultTimeout(9000)
  const snap=async(label:string,full=false)=>{
    await page.evaluate(()=>document.fonts.ready)
    await page.waitForTimeout(480)
    await page.screenshot({path:dir+'/'+label+'.png',scale:'css',fullPage:full})
    const scroll=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
    assert.equal(scroll,0,'overflow at '+label)
    console.log(label,'ok')
  }
  const click=async(t:string)=>{const box=page.locator('[role=dialog]');await (await box.count()?box:page).getByRole('button',{name:t}).first().click()}
  await page.goto(base)
  await page.waitForSelector('.home')
  await snap('01-today')
  await click('回访禾川食品')
  await page.locator('.utterance.company').first().waitFor({timeout:18000})
  await page.locator('.utterance.company').nth(1).waitFor({timeout:27000})
  await page.waitForFunction(()=>document.querySelector('.voice-phase')?.textContent==='等待追问',null,{timeout:16000})
  await snap('02-call')
  assert.match(await page.locator('.found-notes').innerText(),/600/)
  if(cloud)assert.ok(chunks>4)
  console.log('audio chunks',chunks)
  await click('结束并核对')
  await snap('03-review')
  assert.match(await page.locator('.review-allocation').innerText(),/600/)
  await click('预看影响')
  assert.match(await page.locator('.review-preview').innerText(),/50%/)
  await click('确认入库并重算')
  await page.waitForSelector('.studio')
  await page.waitForSelector('.studio-bridge.settled',{timeout:13700})
  await page.waitForTimeout(740)
  await snap('04-decision')
  await click('查看 3 家企业')
  await snap('05-insight')
  assert.match(await page.locator('.nexus').innerText(),/18 天/)
  await click('发起共享打样试单')
  await page.waitForSelector('.device-area.ready',{timeout:15000})
  await page.waitForTimeout(780)
  if(software)assert.equal(await page.locator('.device-area.ready canvas').first().getAttribute('data-engine'),'software')
  await snap('06-draft')
  await click('确认发起试单')
  await page.waitForSelector('.press-room.filed')
  await page.waitForTimeout(2950)
  await click('查看演练回单')
  await click(outcome)
  await snap('07-report')
  await click('完成复盘并调整策略')
  await page.waitForSelector('.nexus')
  await page.waitForTimeout(2300)
  await snap('08-result')
  const result=await page.locator('.nexus h2').innerText()
  console.log(result)
  assert.match(result,outcome==='按期交付'?/6 天/:/11 天/)
  assert.match(await page.locator('.result-next').innerText(),outcome==='按期交付'?/首单核查/:/原因|排队|技改/)
  if(outcome==='按期交付'){
    await click('安排首单核查')
    await click('加入行动簿')
    await page.waitForSelector('.task-detail')
    await click('核对首笔采购')
    await click('调入演练采购单')
    await snap('09-check')
    await click('确认凭证并复盘')
    await page.waitForSelector('.po-paper',{state:'detached'})
    await page.reload()
    await page.waitForSelector('.result-next')
    await page.waitForTimeout(1250)
    await snap('10-order')
    assert.match(await page.locator('.result-next h3').innerText(),/60 吨/)
  }
  if(complete){
    await page.locator('.order-animation').waitFor()
    await click('跟踪复购与交付')
    await click('加入行动簿')
    await click('核对采购与签收')
    await page.waitForSelector('.order-review')
    await click('旺季如约')
    await snap('11-consignment')
    await click('确认记录并复盘')
    await page.locator('.order-review').waitFor({state:'detached'})
    await page.reload()
    await page.locator('.order-animation').waitFor()
    await snap('12-history')
    if(relay){
      await click('交给下一位经办人')
      await page.locator('.passage').waitFor()
      await click('当面交接')
      await page.locator('.recipient-row input').fill('许青禾')
      await click('确认交接并切换')
      await page.locator('.envelope.unbound').waitFor()
      await page.waitForTimeout(2100)
      await page.locator('.packet-card').first().click()
      await page.locator('.packet-links .replay.playing').waitFor()
      await snap('12b-relay')
    }
    const prior=chunks
    await click('回访泽丰米业')
    await page.locator('.utterance.company').first().waitFor({timeout:23000})
    await page.locator('.call-end:enabled').waitFor({timeout:24000})
    if(cloud)assert.ok(chunks>prior+1)
    await click('结束并核对')
    await page.locator('[data-field=bulk]').waitFor()
    await click('确认入库并重算')
    await page.locator('.peer-bench').waitFor()
    await click('安排准入核查')
    await click('加入行动簿')
    await snap('13-entry')
  }
  const current=await (await request.get(base+'/api/state?book='+state.book.id)).json() as Boot
  assert.equal(current.book.interviews.length,complete?2:1)
  if(complete){
    const a=assess(current.book,'pack')
    assert.equal(a.load,50)
    assert.equal(a.purchase?.orders?.sum,150)
    assert.equal(a.purchase?.orders?.cross?.peer.id,'rice')
    assert.equal(a.purchase?.orders?.cross?.group,'entry')
    assert.equal(a.purchase?.orders?.cross?.proof?.id,current.book.actions.at(-1)?.id)
    assert.equal(current.book.actions.at(-1)?.org,'rice')
    if(relay){
      const slip=current.book.handoffs?.[0]
      assert(slip)
      assert.equal(slip.from,'林知衡')
      assert.equal(slip.to,'许青禾')
      assert.equal(current.book.actions.find(t=>t.id===slip.action)?.status,'done')
      assert.equal(current.book.actions.at(-1)?.owner,'许青禾')
    }
    if(!cloud)assert.equal(chunks,0)
  }
  assert.equal(current.book.inquiries[0].versions.length,2)
  assert.equal(current.book.actions.filter(t=>t.kind==='pilot'&&t.status==='done').length,1)
  assert.equal(current.book.actions[0].status,'withdrawn')
  assert.deepEqual(errors,[])
  console.log('verified',current.book.rev,'revisions ·',current.book.diary.length,'events')
}finally{await browser.close()}
