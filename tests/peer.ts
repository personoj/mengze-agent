import {chromium} from 'playwright'
import {strict as assert} from 'node:assert'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'
import {scene} from '../tools/scene.ts'
import {assess,priority} from '../shared/analysis.ts'
import {director,rig,shoot,cut} from '../tools/camera.ts'
import type {Boot} from '../shared/types.ts'
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT||12425)
const has=(flag:string)=>process.argv.includes(flag)
const mobile=has('mobile'),live=has('live'),record=has('record'),viaCouncil=has('council')
const out='tmp/film-'+(process.argv[2]||'peer')
mkdirSync(out,{recursive:true})
const width=mobile?390:1440,height=mobile?844:900
const browser=await chromium.launch()
const page=await browser.newPage({viewport:{width,height},locale:'zh-CN',deviceScaleFactor:record?4/3:1})
page.setDefaultTimeout(8500)
const d=director(page)
const step=async(x:string,exact=true)=>{
  if(record)return d.click(x,exact)
  const overlay=page.getByRole('dialog')
  return (await overlay.count()?overlay:page).getByRole('button',{name:x,exact}).first().click()
}
const shot=async(s:string,wait=560)=>{
  await page.waitForTimeout(wait)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await page.screenshot({path:out+'/'+s+'.png'})
}
const errors:string[]=[]
let capture:Awaited<ReturnType<typeof shoot>>|undefined
try{
  if(record)await rig(page)
  const b=await scene(page.request,'repeat',base)
  const state=async()=>(await (await page.request.get(base+'/api/state?book='+b.id)).json() as Boot).book
  if(!live)await page.request.post(base+'/api/change',{data:{book:b.id,rev:b.rev,command:{type:'profile',owner:b.owner,model:'local'}}})
  await page.addInitScript(id=>localStorage.setItem('mz-current',id),b.id)
  let packets=0
  page.on('pageerror',e=>errors.push(e.message.slice(0,150)))
  page.on('websocket',ws=>ws.on('framereceived',e=>{if(typeof e.payload!=='string')packets++}))
  await page.goto(base+'/#insight/pack/pack-case')
  await page.locator('.order-animation').waitFor()
  await shot('start',1500)
  if(viaCouncil){
    await step('全县优先顺序有变')
    await page.locator('.council-focus').waitFor({timeout:40000})
    await step('了解食品包装的安排')
    await shot('selection')
  }
  if(record)capture=await shoot(page,out,Math.round(width*4/3),Math.round(height*4/3))
  await capture?.note('核对同批试单的第二家')
  if(record)await d.hold(1920)
  await step('回访泽丰米业')
  await page.locator('.utterance.company').first().waitFor({timeout:24000})
  await capture?.note('打样合格，后面转单了吗')
  await shot('call',2420)
  await page.locator('.call-end:enabled').waitFor({timeout:24800})
  await shot('answer')
  await step('结束并核对',false)
  await page.locator('[data-field=bulk]').waitFor()
  await shot('review',record?3050:750)
  await step('确认入库并重算')
  await capture?.note('新核查不改写此前的采购凭证')
  await shot('compare',record?4510:1680)
  const stored=await state(),a=assess(stored,'pack'),o=a.purchase?.orders
  console.log('packets',packets,'dialogue',stored.interviews.at(-1)?.lines.map(l=>[l.kind,l.text]))
  assert.equal(stored.interviews.length,2)
  assert.equal(a.load,50)
  assert.equal(o?.sum,150)
  assert.equal(a.get(o?.who,'lead').n,17)
  assert.equal(o?.cross?.group,'entry')
  assert.equal(o?.cross?.peer.id,'rice')
  assert.equal(o?.cross?.f.trust,'reported')
  assert.equal(priority(a).rank,2)
  assert.equal(a.impact?.baseline,18)
  assert.equal(a.result?.outcome?.days,6)
  assert.deepEqual(b.inquiries[0].versions,stored.inquiries[0].versions)
  if(live)assert.ok(packets>8)
  await step('安排准入核查')
  await shot('confirm',record?2180:540)
  await step('加入行动簿')
  await shot('registered',record?2590:700)
  const book=await state()
  assert.equal(book.actions.at(-1)?.org,'rice')
  assert.ok(book.actions.at(-1)?.refs.includes(o!.cross!.f.id))
  assert.equal(assess(book,'pack').purchase!.orders?.cross?.proof?.id,book.actions.at(-1)?.id)
  console.log('new',book.actions.at(-1)?.title,'verified total',o?.sum)
  if(!record){
    await page.reload()
    await page.locator('.peer-bench').waitFor()
    await step('看旺季交付')
    await page.locator('.order-animation').waitFor()
    await step('两家对照')
    await page.locator('.peer-bench').waitFor()
    await step('交给下一位经办人',false)
    await shot('handover')
    const [download]=await Promise.all([page.waitForEvent('download'),step('导出交接页')])
    const file=resolve(out,'两次回访交接页.html')
    await download.saveAs(file)
    const unplugged=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1180,height:910}})
    const independent=await unplugged.newPage()
    await independent.goto(pathToFileURL(file).href)
    assert.equal(await independent.locator('img').count(),3)
    await independent.locator('.passage-sources summary').click()
    const audios=independent.locator('audio')
    assert.equal(await audios.count(),2)
    for(let i=0;i<2;i++){
      const duration=await audios.nth(i).evaluate(async a=>{
        if(!(a instanceof HTMLAudioElement))throw Error('缺少原声音频')
        await a.play()
        const v=a.duration
        a.pause()
        return v
      })
      assert.ok(duration>1)
      console.log('offline clip',i,duration)
    }
    assert.match(await independent.locator('article').innerText(),/检测报告/)
    await independent.screenshot({path:out+'/detached.png'})
    await unplugged.close()
  }
  assert.deepEqual(errors,[])
}catch(e){
  console.log(errors)
  await page.screenshot({path:out+'/error.png'})
  throw e
}finally{
  if(capture)await capture.close()
  await browser.close()
}
if(record)cut(out,out+'/实录.mp4',0,Infinity,1920)
