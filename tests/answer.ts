/** Alternate route. An actual user can take the company side of the call.
 * Confirm a usable annual quantity after a deliberately incompatible answer. */
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {director,rig,shoot,cut} from '../tools/camera.ts'
import type {Boot} from '../shared/types.ts'
import {assess} from '../shared/analysis.ts'

const tag=process.argv[2]||'counter'
assert(/^[a-z0-9-]+$/.test(tag))
const dir=resolve('tmp','film-'+tag)
mkdirSync(dir,{recursive:true})
const flag=(s:string)=>process.argv.includes(s)
const live=flag('live'),record=flag('record'),partial=flag('partial')
const width=flag('mobile')?390:flag('small')?1280:1440,height=flag('mobile')?844:flag('small')?720:900
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT??'12425')
assert(!record||live)
const browser=await chromium.launch()
const p=await browser.newPage({viewport:{width,height},locale:'zh-CN',timezoneId:'Asia/Shanghai',deviceScaleFactor:record?4/3:1})
const d=director(p),errors:string[]=[]
const click=async(name:string,exact=true,delay=205,ms=500)=>{
  if(record)await d.click(name,exact,delay,ms)
  else await (await d.key(name,exact)).click()
}
const snap=async(name:string,wait=790)=>{
  await p.waitForTimeout(record?wait:470)
  await p.screenshot({path:resolve(dir,name+'.png')})
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0)
}
const ready=async(n:number)=>{
  const item=p.locator('.utterance.officer .voice-text').nth(n)
  await item.waitFor({timeout:19500})
  await p.waitForFunction(()=>document.querySelector('.voice-phase')?.textContent==='请以企业身份作答',null,{timeout:27000})
  const question=await item.innerText()
  console.log(n,question)
  return question
}
const answer=async(pieces:string[])=>{
  const el=p.getByLabel('输入企业回答')
  if(record){
    if(!(await el.evaluate(i=>i===document.activeElement)))await d.press(el,130,410)
    for(const part of pieces){
      await p.keyboard.insertText(part)
      await d.hold(235)
    }
    await d.hold(480)
    await click('发送回答',true,110,350)
    await d.move(1215,645,380)
  }else{
    await el.fill(pieces.join(''))
    await el.press('Enter')
  }
}
let capture:Awaited<ReturnType<typeof shoot>>|undefined
try{
  p.setDefaultTimeout(8200)
  if(record)await rig(p)
  const state=await(await p.request.post(base+'/api/new',{data:{demo:true,owner:'林知衡',area:'云梦县',name:'换个回答 · 云梦县'}})).json() as Boot
  const book=state.book.id
  if(!live)await p.request.post(base+'/api/change',{data:{book,rev:state.book.rev,command:{type:'profile',model:'local',owner:'林知衡'}}})
  await p.addInitScript(data=>localStorage.setItem('mz-current',data),book)
  p.on('pageerror',e=>errors.push(e.message.slice(0,110)))
  let packets=0
  p.on('websocket',ws=>ws.on('framereceived',f=>{if(typeof f.payload!=='string')packets++}))
  await p.goto(base)
  await p.locator('.home').waitFor()
  await p.evaluate(()=>document.fonts.ready)
  if(record){
    await d.hold(1100)
    await d.move(368,183)
    capture=await shoot(p,dir,1920,1200)
    await capture.note('这次我来回答')
    await d.hold(820)
  }
  await click('回访禾川食品',true,130,405)
  await click('我来扮演企业',true,125,495)
  if(record)await d.move(1225,609,550)
  await ready(0)
  await snap('role',260)
  await capture?.note('先报一个月的量')
  await answer(['上个月','能转回本地','两百吨。'])
  await p.locator('.term-check').waitFor()
  assert.equal(await p.locator('.found-notes [data-metric=open]').count(),0)
  const annual=await ready(1)
  assert.match(annual,/未来|全年|一年|明年|年度/)
  await snap('month',1100)
  if(!partial){
    await capture?.note('补充全年数量')
    await answer(['明年','能转两千吨，','客户指定的','只有四百吨。'])
    await ready(2)
    await snap('year',610)
    await capture?.note('接着核对交样')
    await answer(['打样现在','十天，','希望五天。','可以先拿','一个小单试试。'])
    await ready(3)
    await snap('terms',980)
    assert.match(await p.locator('.found-notes').innerText(),/2,000/)
  }
  await capture?.note('只把年度口述计入研判')
  await click('结束并核对',false)
  await p.locator(partial?'.review-mismatch':'.period-reviewed').waitFor()
  await snap('review',1800)
  if(partial){
    assert.equal(await p.locator('[data-field=open]').count(),0)
    await click('校订表述')
    const correction=p.locator('[data-field=note] textarea')
    assert.equal(await correction.inputValue(),'上个月能转回本地两百吨。')
    await correction.fill('仅确认了上月可转 200 吨。全年待核。')
    await p.getByLabel('校订说明').fill('单月数量保留原话')
    await snap('amend')
    assert.match(await p.locator('.review-mismatch').innerText(),/未来一年/)
  }else{
    if(await p.getByRole('button',{name:'预看影响'}).count())await click('预看影响')
    assert.match(await p.locator('.review-preview').innerText(),/73.3%/)
    await snap('preview',1790)
  }
  await capture?.note('同一条线，不同决定')
  await click('确认入库并重算')
  if(!partial){
    if(record)await d.move(1310,663,540)
    await p.locator('.studio-bridge.settled').waitFor({timeout:11800})
    await snap('kept',1970)
    assert.match(await p.locator('.tearoff').innerText(),/保留安排/)
    assert.match(await p.locator('.studio-percent').innerText(),/73.3%/)
    if(record){
      await d.point(p.locator('.tearoff'),780,.874,.490)
      await d.hold(830)
      await d.move(1157,798,830)
      await d.hold(1170)
    }
  }else await p.locator('.sheet.review').waitFor({state:'detached'})
  const out=(await(await p.request.get(base+'/api/state?book='+book)).json() as Boot).book
  const a=assess(out,'pack')
  assert.equal(out.actions[0].status,'open')
  assert.equal(out.interviews.length,1)
  assert.equal(out.inquiries[0].versions.length,partial?1:2)
  assert.equal(a.volume,partial?4800:4400)
  const heard=out.facts.filter(f=>f.interview===out.interviews[0].id)
  assert(!heard.some(f=>f.value===200))
  if(partial){
    assert.equal(heard[0].correction?.prior,'上个月能转回本地两百吨。')
    assert.equal(heard[0].correction?.note,'单月数量保留原话')
  }
  assert(out.interviews[0].lines.some(l=>l.text.includes('上个月')))
  assert(!out.interviews[0].lines.some(l=>l.speaker==='company'&&l.clip))
  if(!partial){
    assert.equal(heard.find(f=>f.metric==='open')?.value,2000)
    assert.equal(heard.find(f=>f.metric==='bound')?.value,400)
    assert.equal(heard.find(f=>f.metric==='lead')?.value,10)
    assert.equal(heard.find(f=>f.metric==='goal')?.value,5)
  }
  const clips=out.interviews[0].lines.filter(l=>l.speaker==='officer'&&l.clip&&l.kind==='live')
  if(live)assert.equal(clips.length,partial?2:4)
  assert.deepEqual(errors,[])
  console.log('年度口径',a.volume,'预约',out.actions[0].status,'语音包',packets,'录音',clips.length)
  if(capture){
    writeFileSync(resolve(dir,'session.json'),JSON.stringify({book,rev:out.rev,packets,clips:clips.map(l=>l.id),volume:a.volume,meeting:out.actions[0].status}))
    await capture.close()
    capture=undefined
  }
}catch(e){
  await p.screenshot({path:resolve(dir,'failed.png')})
  throw e
}finally{
  if(capture)await capture.close()
  await browser.close()
}
if(record)cut(dir,resolve(dir,'实录.mp4'))
