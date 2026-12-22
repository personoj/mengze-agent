import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {strict as assert} from 'node:assert'
import {chromium} from 'playwright'
import {director,rig,shoot,cut} from '../tools/camera.ts'
import {scene} from '../tools/scene.ts'
import {assess} from '../shared/analysis.ts'
import type {Boot} from '../shared/types.ts'
import {receiptFor} from '../shared/relay.ts'

const base='http://127.0.0.1:'+(process.env.MENGZE_PORT??12425)
const flag=(key:string)=>process.argv.includes(key)
const tag=process.argv[2]||'post'
const width=flag('mobile')?390:flag('small')?1280:1440,height=flag('mobile')?844:flag('small')?720:900
const live=flag('live'),record=flag('record')
const dir='tmp/film-'+tag
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch()
const p=await browser.newPage({viewport:{width,height},hasTouch:flag('mobile'),locale:'zh-CN',deviceScaleFactor:record?4/3:1})
const d=director(p),errors:string[]=[]
const wait=async(t:number)=>p.waitForTimeout(record?t:Math.min(t,530))
const shot=async(n:string)=>{
  await p.screenshot({path:dir+'/'+n+'.png'})
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0)
}
const snap=async(n:string,ms=1340)=>{await wait(ms);await shot(n)}
const action=async(t:string,exact=true)=>{
  if(record)return d.click(t,exact)
  const btn=await d.key(t,exact)
  if(flag('mobile'))await btn.tap()
  else await btn.click()
}
let capture:Awaited<ReturnType<typeof shoot>>|undefined
try{
  p.setDefaultTimeout(6950)
  if(record)await rig(p)
  const origin=process.env.MZ_RESUME_REEL
  let book:Boot['book']
  if(origin){
    assert(/^[a-z0-9-]+$/.test(origin)&&live&&record&&base==='http://127.0.0.1:12425')
    const meta=JSON.parse(readFileSync(resolve('tmp','film-'+origin,'session.json'),'utf8'))
    book=((await(await p.request.get(base+'/api/state?book='+encodeURIComponent(meta.book))).json())as Boot).book
    assert.equal(book.id,meta.book)
    assert.equal(book.rev,meta.rev)
    assert(book.demo&&book.name==='云梦县 · 产业演练'&&book.interviews.length===1)
    assert.equal(assess(book,'pack').purchase?.orders?.sum,150)
    assert.equal(book.interviews[0].lines.filter(l=>l.kind==='live').length,4)
    console.log('继续主片的演练档案 ·',book.rev,'次变更')
  }else book=await scene(p.request,'repeat',base)
  if(!live)await p.request.post(base+'/api/change',{data:{book:book.id,rev:book.rev,command:{type:'profile',model:'local',owner:book.owner}}})
  let packets=0
  p.on('pageerror',e=>errors.push(e.message.slice(0,130)))
  p.on('websocket',socket=>socket.on('framereceived',r=>{if(typeof r.payload!=='string')packets++}))
  await p.addInitScript(id=>localStorage.setItem('mz-current',id),book.id)
  const read=async()=>((await(await p.request.get(base+'/api/state?book='+book.id)).json()) as Boot).book
  await p.goto(base+'/#insight/pack/pack-case')
  await p.locator('.order-animation').waitFor()
  await action('交给下一位经办人',false)
  await p.locator('.passage').waitFor()
  await p.evaluate(()=>document.fonts.ready)
  await d.hold(1080)
  if(record)capture=await shoot(p,dir,1920,1200)
  await capture?.note('接过上次核查')
  await snap('handoff',1690)
  await action('当面交接')
  if(!record){
    await p.locator('.recipient-row input').fill('林知衡')
    assert(await p.getByRole('button',{name:'请更换接手人'}).isDisabled())
    await p.locator('.recipient-row input').fill('许青禾')
    await p.locator('.recipient-row input').blur()
  }
  await snap('seal',2290)
  await action('确认交接并切换')
  await capture?.note('打开交接袋')
  await p.locator('.envelope.unbound').waitFor()
  await d.hold(record?2790:2020)
  await shot('bag')
  const next=await read(),receipt=receiptFor(next)!
  assert.equal(receipt.to,'许青禾')
  assert.equal(receipt.items.length,3)
  assert.equal(next.actions.length,book.actions.length+1)
  assert.deepEqual(book.actions,next.actions.slice(0,-1))
  const slip=async(n:number)=>{
    const el=p.locator('.packet-card').nth(n)
    if(record){
      await d.point(el,620,.52,.36)
      await d.hold(185)
      await p.mouse.down();await d.hold(75);await p.mouse.up()
    }else if(flag('mobile'))await el.tap()
    else await el.click()
    await p.locator('.packet-picked').waitFor()
    assert.equal(await el.getAttribute('aria-pressed'),'true')
  }
  await slip(0)
  await capture?.note('让下一位听到原话')
  await p.locator('.packet-links .replay.playing').waitFor()
  await snap('tape',2180)
  if(record)await p.locator('.packet-links .replay.playing').waitFor({state:'hidden',timeout:11000})
  await slip(1)
  await snap('sample',1630)
  await slip(2)
  await snap('truck',1920)
  if(flag('stop'))console.log('仅预览档案袋')
  else{
    if(!record){
      await action('回到今日')
      await p.reload()
      await p.locator('.home').waitFor()
      await snap('today')
      await action('打开交接袋')
      await p.locator('.envelope.unbound').waitFor()
      await d.hold(1930)
    }
    await action('回访泽丰米业')
    await capture?.note('接手后再问一家')
    await p.locator('.utterance.company').first().waitFor({timeout:24500})
    await snap('call',2350)
    await p.locator('.call-end:enabled').waitFor({timeout:21000})
    await snap('answer',1060)
    await action('结束并核对',false)
    await capture?.note('单独确认采购反馈')
    await p.locator('[data-field=bulk]').waitFor()
    await snap('review',2230)
    await action('确认入库并重算')
    await capture?.note('交期过关，准入材料待核')
    await p.locator('.peer-bench').waitFor()
    await snap('compare',4170)
    const follow=await read(),a=assess(follow,'pack')
    assert.equal(receiptFor(follow),undefined)
    assert.equal(a.load,50)
    assert.equal(a.purchase?.orders?.sum,150)
    assert.equal(a.purchase?.orders?.cross?.group,'entry')
    assert.equal(follow.actions.find(t=>t.id===receipt.action)?.status,'done')
    assert.deepEqual(receipt,follow.handoffs?.[0])
    assert.deepEqual(book.inquiries[0].versions,follow.inquiries[0].versions)
    assert.equal(follow.interviews.length,2)
    if(live)assert(packets>7)
    await action('安排准入核查')
    await capture?.note('登记新的行动')
    await snap('confirm',1900)
    await action('加入行动簿')
    await p.locator('.task-detail').waitFor()
    await snap('registered',2770)
    const last=await read()
    assert.equal(last.actions.at(-1)?.owner,'许青禾')
    assert.equal(last.actions.at(-1)?.org,'rice')
    assert.match(last.actions.at(-1)!.title,/准入/)
    assert.equal(last.diary.find(x=>x.title.startsWith('交接 · '))?.actor,'林知衡')
    if(capture){
      await capture.note('记录接手结果')
      writeFileSync(resolve(dir,'session.json'),JSON.stringify({origin,book:book.id,rev:last.rev,clips:last.interviews.flatMap(i=>i.lines.filter(l=>l.kind==='live').map(l=>l.id))}))
      await capture.close()
      capture=undefined
      await p.keyboard.press('Escape')
      await action('交给下一位经办人',false)
      await p.locator('.passage').waitFor()
      await d.hold(1130)
      const download=p.waitForEvent('download')
      await action('导出交接页')
      await (await download).saveAs(resolve(dir,'两次回访交接页.html'))
    }
    console.log('交接',last.owner,'rev',last.rev,'audio packets',packets,'→',last.actions.at(-1)?.title)
    if(!record){
      await p.keyboard.press('Escape')
      await p.goto(base+'/#journal')
      await action('打开交接袋')
      await p.locator('.packet-title').filter({hasText:'交接存根'}).waitFor()
      await d.hold(2010)
      await shot('origin')
      await action('看后续结果')
      await p.locator('.task-detail').waitFor()
    }
  }
  assert.deepEqual(errors,[])
}catch(e){
  console.log('errors',errors)
  await p.screenshot({path:dir+'/error.png'})
  throw e
}finally{
  if(capture)await capture.close()
  await browser.close()
}
if(record)cut(resolve(dir),resolve(dir,'实录.mp4'),0,Infinity,1920)
