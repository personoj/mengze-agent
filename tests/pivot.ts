import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {scene} from '../tools/scene.ts'
import {shoot,cut,rig,director} from '../tools/camera.ts'
const name=process.argv[2]||'turn'
const silent=process.argv.includes('mute'),edited=process.argv.includes('edit'),live=process.argv.includes('cloud'),mobile=process.argv.includes('mobile')
const port=process.env.MENGZE_PORT??'12425'
const base='http://127.0.0.1:'+port
const dir='tmp/film-'+name
mkdirSync(dir,{recursive:true})
const width=mobile?390:1366,height=mobile?844:768
const browser=await chromium.launch()
const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,locale:'zh-CN',timezoneId:'Asia/Shanghai'})
try{
 await rig(page)
 const b=await scene(page.request,'before',base)
 if(!live)await page.request.post(base+'/api/change',{data:{book:b.id,rev:b.rev,command:{type:'profile',owner:b.owner,model:'local'}}})
 await page.addInitScript(k=>localStorage.setItem('mz-current',k),b.id)
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message.slice(0,100)))
 page.setDefaultTimeout(10000)
 const {click,move,hold}=director(page)
 let packets=0
 page.on('websocket',ws=>ws.on('framereceived',r=>{if(typeof r.payload!=='string')packets++}))
 await page.goto(base)
 await click('回访禾川食品')
 if(silent)await click('静音')
 await page.locator('.utterance.company').nth(1).waitFor({timeout:44000}).catch(async ex=>{
    await page.screenshot({path:dir+'/stalled.png'})
    console.log('last call state',await page.locator('.voice-phase').allTextContents(),await page.locator('.voice-text').allTextContents(),packets,errors)
    throw ex
 })
 await page.waitForFunction(()=>document.querySelector('.voice-phase')?.textContent==='等待追问',null,{timeout:22000})
 if(live)assert(packets>4)
 await click('结束并核对',false)
 await page.waitForSelector('.review-allocation')
 if(process.argv.includes('match')){
   await page.waitForTimeout(480)
   await page.screenshot({path:dir+'/review.png'})
   const point=page.locator('.heard-word[data-word=bound]')
   await point.first().click()
   assert.equal(await page.evaluate(()=>document.activeElement?.id),await page.getByLabel('客户锁定量',{exact:true}).getAttribute('id'))
   await page.waitForTimeout(290)
   await page.screenshot({path:dir+'/matched.png'})
   await page.locator('.answer-group').first().getByRole('button',{name:'重听这句',exact:true}).click()
   await page.waitForTimeout(2380)
   await page.screenshot({path:dir+'/hearing.png'})
   await page.getByRole('button',{name:'停止回放',exact:true}).click()
   await page.locator('.review-note').first().click()
 }
 if(edited){
   await page.getByLabel('年可转单量',{exact:true}).fill('300')
   await page.getByLabel('客户锁定量',{exact:true}).fill('2100')
   await page.getByLabel('校订说明').fill('采购在演练清单中将可转单量下调至 300 吨。')
   await page.screenshot({path:dir+'/edited.png'})
 }
 await hold(460)
 const {note,close}=await shoot(page,dir,width,height)
 try{
  await note('核对企业原话')
  await hold(550)
  await click('确认入库并重算')
  await note('开始重算')
  await page.waitForSelector('.studio')
  const checks=page.evaluate(async()=>{
    const list:{t:number,n:string,action:string,gap:string,low:boolean,voice:boolean,h:number}[]=[]
    const start=performance.now()
    for(let i=0;i<510;i++){
      const active=document.querySelector('.studio')!
      const n=active.querySelector('.studio-percent strong')!.textContent!
      const action=active.querySelector('h2')!.textContent!
      const gap=active.querySelector('.studio-count>span')!.textContent!
      const voice=!!active.querySelector('.quote-focus')
      if(!list.length||list.at(-1)?.n!==n||list.at(-1)?.voice!==voice){
        list.push({t:Math.round(performance.now()-start),n,action,gap,low:active.classList.contains('low'),voice,h:active.clientHeight})
      }
      if(active.querySelector('.studio-bridge.settled'))break
      await new Promise(r=>requestAnimationFrame(r))
    }
    return list
  })
  await move(width*.88,height*.68)
  await page.locator('.tearoff.stopped .dry-stamp').waitFor()
  await note('撤回')
  await page.locator('.studio-bridge.settled').waitFor()
  await hold(980)
  await page.screenshot({path:dir+'/settle.png'})
  const results=await checks
  console.log('cloud audio frames',packets,'steps',results.map(x=>[x.t,x.n,x.low,x.voice,x.h]))
  for(const x of results){
    assert.equal(parseFloat(x.n)<70,x.low)
    assert.equal(x.action.includes('暂缓'),x.low)
    assert.equal(x.n==='70%',x.gap==='恰好达到项目方门槛')
  }
  assert.equal(results.some(x=>x.voice),!silent&&!edited)
  assert.equal(results.at(-1)!.n,edited?'45%':'50%')
  if(edited){
    await click('回访原文与出处')
    await page.locator('.revision-slab').waitFor()
    assert.match(await page.locator('.revision-slab').innerText(),/600吨.*300吨/)
    assert.match(await page.locator('.source-quote').innerText(),/六百/)
    await hold(670)
    await page.screenshot({path:dir+'/basis.png'})
  }
  assert.deepEqual(errors,[])
  await hold(1360)
 }finally{await close()}
 cut(dir,dir+'/实录.mp4',0,Infinity,width)
}finally{await browser.close()}
