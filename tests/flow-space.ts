import {chromium} from 'playwright'
import {scene} from '../tools/scene.ts'
import type {Boot} from '../shared/types.ts'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
const arg=process.argv.slice(2)
const [width,height]=[Number(arg[1]||1366),Number(arg[2]||768)]
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT||12425)
const root='tmp/flow-check/'+(arg[0]||'a')
mkdirSync(root,{recursive:true})
const browser=await chromium.launch(process.env.MZ_BROWSER?{channel:process.env.MZ_BROWSER}:{})
try{
 const ctx=await browser.newContext({viewport:{width,height},locale:'zh-CN'})
 const page=await ctx.newPage()
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message.slice(0,100)))
 const b=await scene(page.request,'before',base)
 await page.addInitScript(key=>localStorage.setItem('mz-current',key),b.id)
 const q=(selector:string)=>page.locator(selector).first()
 const hit=async(name:string)=>{await (/^(孝感市|云梦县|城际联系)$/.test(name)?page.locator('.od-territory'):page).getByRole('button',{name,exact:true}).first().click({timeout:3600});await page.mouse.move(width*.988,height*.09)}
 const mark=async(name:string,ms=1340)=>{
   await page.waitForTimeout(ms)
   await page.screenshot({path:root+'/'+name+'.png'})
   const problems=await page.evaluate(()=>{
    const result:string[]=[]
    if(document.documentElement.scrollWidth>innerWidth+1||document.documentElement.scrollHeight>innerHeight+1)result.push('overflow')
    const box=document.querySelector('.od-rank')
    if(box&&box.clientHeight>0&&box.clientHeight<76)result.push('列表过短')
    const hidden=[...document.querySelectorAll<HTMLElement>('.od-side h2,.od-key,.od-title,.od-why,.od-pair,.od-bring,.od-rank-item,.od-front')].filter(e=>e.className&&e.scrollWidth>e.offsetWidth+2)
    if(hidden.length)result.push('over '+hidden.slice(0,3).map(e=>e.className).join(' '))
    return result
   })
   if(problems.length)console.log(name,problems)
 }
 const fps=async(name:string)=>{
   const measure=await page.evaluate(async()=>{
     const dt:number[]=[]
     let last=performance.now(),start=last
     await new Promise<void>(done=>{
       const tick=(t:number)=>{if(t>last)dt.push(t-last);last=t;if(t<start+2600)requestAnimationFrame(tick);else done()}
       requestAnimationFrame(tick)
     })
     dt.sort((a,b)=>a-b)
     return [Math.round(dt.length*1e3/(last-start)),Math.round(dt[Math.floor(dt.length*.9)]),Math.round(dt.at(-1)!)]
   })
   console.log(name,'fps / p90 / slowest',measure)
 }
 await page.goto(base+'/#flow/pack/pack-case')
 await q('.od-pin.head').waitFor({timeout:12000})
 await page.evaluate(()=>document.fonts.ready)
 await mark('in',1930)
 assert.match(await q('.od-key').innerText(),/3,153.67/)
 if(arg.includes('speed'))await fps('city')
 await hit('聚焦选中联系'); await mark('close')
 if(arg.includes('quick')){await hit('资本流');await mark('capital');await hit('云梦县');await mark('county');await hit('技术流');await mark('joint');await hit('城际联系');await mark('net',2520);returnResult()}
 else {
  await hit('流出'); await mark('out')
  assert.match(await q('.od-key').innerText(),/3,349.99/)
  await hit('流入')
  await hit('城市对照')
  await mark('compare')
  await q('.od-rank-item').click()
  await hit('收起')
  await hit('资本流'); await mark('capital')
  await page.locator('.od-rank-item').nth(1).click()
  await mark('chengdu')
  await hit('云梦县');await mark('county')
  assert.match(await q('.od-key').innerText(),/32,246/)
  await hit('技术流');await mark('joint')
  await hit('作起点');await mark('joint-out')
  await hit('云梦县级记录')
  await q('.flow-info').waitFor()
  await page.waitForTimeout(410)
  await page.screenshot({path:root+'/original.png'})
  await hit('关闭')
  await hit('城际联系');await mark('net',2300)
  assert.equal(await q('.od-rank').getAttribute('data-total'),'924')
  if(arg.includes('speed'))await fps('full')
  await hit('展开地图');await mark('expanded')
  await hit('还原分析栏')
  await hit('孝感市');await hit('人口流');await hit('流入')
  await mark('restore')
  await hit('带回武汉线索')
  await q('.mission-book .hearing-geo.pinned').waitFor({timeout:6000})
  assert.match(await q('.hearing-geo').innerText(),/武汉\s*·\s*江城彩印/)
  assert.match(await q('.hearing-geo').innerText(),/孝感市级参照/)
  await page.waitForTimeout(750)
  await page.screenshot({path:root+'/saved.png'})
  const state=(await (await page.request.get(base+'/api/state?book='+b.id)).json() as Boot).book
  assert.equal(state.directions?.at(-1)?.inquiry,'pack-case')
  assert.equal(state.directions?.at(-1)?.match,'jiang')
  assert.equal(state.facts.length,b.facts.length)
  assert.equal(state.inquiries.find(i=>i.id==='pack-case')!.versions.length,b.inquiries.find(i=>i.id==='pack-case')!.versions.length)
  returnResult()
 }
 function returnResult(){assert.deepEqual(errors,[]);console.log('ok',arg[0],width,height)}
}finally{await browser.close()}
