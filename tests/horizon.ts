import {strict as assert} from 'node:assert'
import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
import {rig,director,shoot,cut} from '../tools/camera.ts'
import {scene} from '../tools/scene.ts'
import type {Boot} from '../shared/types.ts'
const flag=(v:string)=>process.argv.includes(v)
const tag=process.argv[2]||'future'
const dir='tmp/film-'+tag
const mobile=flag('mobile'),record=flag('record')
const width=mobile?390:1366,height=mobile?844:768
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch()
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT??'12425')
const page=await browser.newPage({viewport:{width,height},locale:'zh-CN',deviceScaleFactor:flag('hi')?3:1})
const {hold,click,point,move}=director(page)
try{
  const errors:string[]=[]
  const b=await scene(page.request,'after',base)
  if(record)await rig(page)
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(k=>localStorage.setItem('mz-current',k),b.id)
  page.setDefaultTimeout(7200)
  await page.goto(base+'/#insight/pack/pack-case')
  await page.locator('.meeting-scene').waitFor()
  await page.evaluate(()=>document.fonts.ready)
  await hold(1100)
  const snap=async(path:string)=>page.screenshot({path:dir+'/'+path+'.png',scale:'css'})
  const model=async(path:string)=>{
    await hold(340)
    const rect=await page.locator('.route-model').boundingBox()
    assert.ok(rect)
    await page.screenshot({clip:rect,path:dir+'/'+path+'.png'})
  }
  await page.getByRole('button',{name:'比较三条路'}).first().click()
  await hold(1020)
  await snap('board')
  await model('batch')
  const capture=record?await shoot(page,dir,width,height):null
  const field=page.getByLabel('时间推演天数')
  const reached=()=>page.locator('.project-path.reached').count()
  try{
    assert.equal(await reached(),1)
    await capture?.note('今天同时启动，先看三十天')
    await hold(400)
    await click('播放推演')
    await capture?.note('播放推演')
    if(flag('pause')){
      await hold(450)
      await page.getByRole('button',{name:'暂停推演'}).click()
      const frozen=await field.inputValue()
      await hold(900)
      assert.equal(await field.inputValue(),frozen)
      await page.getByRole('button',{name:'继续推演'}).click()
      await hold(180)
      assert.ok(+(await field.inputValue())>=+frozen)
    }
    await page.locator('.model-upgrade.at-date').waitFor()
    await page.waitForTimeout(438)
    await capture?.note('改造节点')
    assert.equal(await reached(),2)
    await model('upgrade')
    await page.locator('.model-meet:not(.at-date)').waitFor()
    await model('campus')
    await page.locator('.model-meet.at-date').waitFor()
    await capture?.note('试产节点')
    await hold(1680)
    assert.equal(await reached(),3)
    assert.equal(await field.inputValue(),'270')
    await snap('all')
    const bar=await field.boundingBox()
    assert.ok(bar)
    await move(bar.x+bar.width-11,bar.y+bar.height*.5,550)
    await page.mouse.down()
    await move(bar.x+10+(bar.width-20)*60/270,bar.y+bar.height*.5,1380)
    await page.mouse.up()
    await hold(430)
    assert.equal(await reached(),1)
    assert.ok(Math.abs(Number(await field.inputValue())-60)<=3)
    await capture?.note('反向拖动到两个月')
    await click('比较本地技改')
    await hold(930)
    await snap('month2')
    await click('看依据')
    await hold(820)
    assert.match(await page.locator('.claim-calc').innerText(),/90 天/)
    await page.keyboard.press('Escape')
    await hold(710)
    await click('比较增量招商')
    await hold(820)
    await capture?.note('订单缺口仍在，先核一期规模')
    await click('核对分期条件')
    await page.locator('.visit-desk').waitFor()
    assert.match(await page.locator('.visit-desk').innerText(),/江城彩印/)
    await hold(1300)
    await snap('visit')
    await click('仅核对分期条件')
    await page.getByRole('dialog').locator('textarea').waitFor()
    await hold(620)
    assert.match(await page.getByRole('dialog').locator('textarea').first().inputValue(),/4,285|一期年产能|分期/)
    await snap('check')
    const end=(await (await page.request.get(base+'/api/state?book='+b.id)).json() as Boot).book
    assert.deepEqual(b.actions,end.actions)
    assert.equal(end.rev,b.rev)
    assert.deepEqual(errors,[])
    console.log('pass: 7 / 90 / 270, 60 days, check only')
  }finally{await capture?.close()}
  if(record)cut(dir,dir+'/实录.mp4',0,Infinity,width)
}catch(e){
  await page.screenshot({path:dir+'/failed.png',scale:'css'})
  throw e
}finally{await browser.close()}
