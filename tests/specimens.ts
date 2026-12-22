import {chromium} from 'playwright'
import {strict as assert} from 'node:assert'
import {mkdirSync} from 'node:fs'
import {scene} from '../tools/scene.ts'
import {shoot,cut,rig,director} from '../tools/camera.ts'
import type {Boot} from '../shared/types.ts'
const mobile=process.argv.includes('mobile'),flat=process.argv.includes('flat'),movie=process.argv.includes('movie')
const w=mobile?390:1366,h=mobile?844:768
const label=process.argv[2]||'specimen'
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT??12425)
const path='tmp/film-'+label
mkdirSync(path,{recursive:true})
const browser=await chromium.launch({args:flat?['--disable-webgl']:[]})
try{
 const page=await browser.newPage({viewport:{width:w,height:h},deviceScaleFactor:process.argv.includes('hi')?2:1,locale:'zh-CN'})
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message.slice(0,150)))
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,180))})
 page.setDefaultTimeout(7500)
 if(movie)await rig(page)
 const b=await scene(page.request,'after',base)
 await page.addInitScript(id=>localStorage.setItem('mz-current',id),b.id)
 const d=director(page)
 const {hold,move}=d
 const click=async(name:string,exact=true)=>movie?d.click(name,exact,185,340):page.getByRole('button',{name,exact}).first().click()
 const snap=async(name:string,t=700)=>{
   await hold(t)
   await page.screenshot({path:path+'/'+name+'.png'})
   const diag=await page.evaluate(()=>{
    const el=document.querySelector('.proof-interior')
    return el?[el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]:[0,0]
   })
   console.log(name,diag)
   assert.equal(diag[0],0)
 }
 await page.goto(base+'/#insight/pack/pack-case')
 await click('发起共享打样试单',false)
 await page.locator('.device-area.ready').waitFor({timeout:18000})
 await click('确认发起试单')
 await click('查看演练回单')
 const shot=movie?await shoot(page,path,w,h):null
 let closed=false
 try{
  await hold(380);await shot?.note('选择样袋')
  await click('查看泽丰米业样品')
  await page.locator('.pack-table.solid').waitFor({timeout:10000})
  assert.equal(await page.locator('.proof-draw').getAttribute('data-engine'),flat?'software':'webgl')
  await move(w*.78,h*.55)
  await snap('view',970)
  await shot?.note('翻到袋背')
  await click('翻到袋背');await snap('signature',1220)
  assert.match(await page.locator('.proof-goal').innerText(),/少等 12 天/)
  {
    const el=page.locator('.proof-draw')
    const r=(await el.boundingBox())!
    const x=r.x+r.width*.5,y=r.y+r.height*.52
    const length=Math.min(r.width,r.height*.88)
    await shot?.note('沿袋边查看')
    await move(x,y)
    await page.mouse.down();await move(x+length*.23,y-28,450)
    await snap('edge',420)
    await move(x+length*.39,y+14,590)
    await snap('angle',420)
    await page.mouse.up()
    await page.getByRole('button',{name:'翻到袋背'}).waitFor()
    await snap('over',800)
  }
  await click('下一份样品')
  await snap('pink')
  await shot?.note('退回一批')
  await click('未通过')
  await hold(920)
  const reason=page.getByLabel('退回原因')
  await reason.fill('袋口热封起皱，要求返工。')
  await snap('returned',600)
  const slip=await page.locator('.warehouse-id').textContent()
  await page.keyboard.press('Escape')
  await page.locator('.return-panel').waitFor()
  assert.match(await page.locator('.receipt-figures').innerText(),/2\s*\/\s*3/)
  assert.match(await page.locator('.receipt-actions p').innerText(),/退回/)
  await click('完成复盘并调整策略')
  await page.waitForSelector('.shelf')
  await snap('outcome',1750)
  const info=await page.locator('.nexus').innerText()
  assert.match(info,/6 天/)
  assert.match(info,/汀兰食品.*未通过/s)
  assert.match(info,/热封起皱/)
  assert.match(await page.locator('.result-next').innerText(),/复验汀兰食品/)
  assert.match(await page.locator('.result-next').innerText(),/安排封口复验/)
  const state=(await(await page.request.get(base+'/api/state?book='+b.id)).json() as Boot).book
  const pilot=state.actions.find(x=>x.kind==='pilot'&&x.status==='done')!
  const item=pilot.outcome!.deliveries!.find(x=>x.org==='lotus')
  assert.deepEqual(item,{org:'lotus',days:7,passed:false,note:'袋口热封起皱，要求返工。'})
  await shot?.close();closed=true
  await page.reload()
  await click('汀兰食品回单',false)
  await page.getByRole('button',{name:'翻回正面'}).waitFor()
  assert.equal(await page.locator('.warehouse-id').textContent(),slip)
  assert.equal(await page.locator('.return-reason').innerText(),'袋口热封起皱，要求返工。')
  assert.equal(await page.locator('.proof-toggle').count(),0)
  await snap('archived',1300)
  await click('返回复盘')
  await click('查看回单')
  await click('查看汀兰食品留存样袋')
  await page.getByRole('button',{name:'翻回正面'}).waitFor()
  assert.equal(await page.locator('.warehouse-id').textContent(),slip)
  await click('返回行动')
  await page.locator('.task-detail').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('.task-detail').waitFor({state:'hidden'})
  await click('安排封口复验')
  await page.locator('.device-area.ready').waitFor({timeout:16500})
  await snap('check-one',760)
  assert.equal(await page.locator('.print-ticket.chosen').count(),1)
  assert.match(await page.locator('.print-ticket.chosen').innerText(),/汀兰食品/)
  assert.equal(await page.locator('.slot-time strong').innerText(),'12')
  await click('确认发起试单')
  await click('查看演练回单')
  assert.equal(await page.locator('.return-ticket:not(.prior-sample)').count(),1)
  assert.match(await page.locator('.prior-sample').innerText(),/热封起皱/)
  assert.equal(await page.locator('#outlay').inputValue(),'0.7')
  await snap('one-ticket',780)
  await click('查看上轮退回样袋')
  assert.equal(await page.locator('.warehouse-id').textContent(),slip)
  await click('返回复验')
  await click('完成复盘并调整策略')
  await page.locator('.result-next').waitFor()
  await snap('recheck',840)
  const after=(await(await page.request.get(base+'/api/state?book='+b.id)).json() as Boot).book
  const rounds=after.actions.filter(x=>x.kind==='pilot'&&x.status==='done')
  assert.equal(rounds.length,2)
  assert.equal(rounds[0].outcome!.pass,2)
  assert.deepEqual(rounds[1].participants,['lotus'])
  assert.equal(rounds[1].outcome!.pass,1)
  assert.match(await page.locator('.result-next').innerText(),/再验证 2 批/)
  assert.equal(rounds[1].recheckOf,rounds[0].id)
  await click('回看上轮退回样品')
  assert.equal(await page.locator('.warehouse-id').textContent(),slip)
  await click('返回复盘')
  await click('追加试单')
  await page.locator('.device-area.ready').waitFor({timeout:18000})
  assert.equal(await page.locator('.print-ticket.chosen').count(),2)
  assert.equal(await page.locator('.slot-time strong').textContent(),'24')
  assert.deepEqual(errors,[])
  console.log('verified return reason, archived samples and a single 12h recheck')
 }finally{if(!closed)await shot?.close()}
 if(shot)cut(path,path+'/实录.mp4',0,Infinity,w)
}finally{await browser.close()}
