/** Count actual paints on the animated layer, including camera changes. */
import {chromium} from 'playwright'
import {scene} from '../tools/scene.ts'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT??12425)
const args=process.argv.slice(2)
const root='tmp/measure-flow/'+(args[0]||'draw')
mkdirSync(root,{recursive:true})
const browser=await chromium.launch(process.env.MZ_BROWSER?{channel:process.env.MZ_BROWSER}:{})
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},locale:'zh-CN'})
 const book=await scene(page.request,'before',base)
 await page.addInitScript(b=>{
   localStorage.setItem('mz-current',b)
   const c=CanvasRenderingContext2D.prototype.clearRect
   type Clock={__ticks:number[]}
   const g=window as unknown as Clock
   g.__ticks=[]
   CanvasRenderingContext2D.prototype.clearRect=function(x,y,w,h){
     if(this.canvas.getAttribute('role')==='img'&&this.canvas.parentElement?.classList.contains('od-stage'))g.__ticks.push(performance.now())
     return c.apply(this,[x,y,w,h])
   }
 },book.id)
 const hit=async(name:string)=>{await page.getByRole('button',{name,exact:true}).first().click();await page.mouse.move(1800,66)}
 const measure=async(name:string,ms:number,act?:()=>Promise<void>)=>{
   const n=await page.evaluate(()=>{const w=window as unknown as {__ticks:number[]};w.__ticks=[];return performance.now()})
   if(act)await act()
   await page.waitForTimeout(ms)
   const a=await page.evaluate(()=> (window as unknown as {__ticks:number[]}).__ticks)
   const dt=a.slice(1).map((t,i)=>t-a[i]).sort((x,y)=>x-y)
   console.log(name,'paints',a.length,'fps',Math.round(1000*(a.length-1)/(a.at(-1)!-a[0])),'slow 10%',Math.round(dt[Math.floor(dt.length*.9)]),'max',Math.round(dt.at(-1)??0))
 }
 const q=(s:string)=>page.locator(s).first()
 const snap=async(s:string)=>{await page.screenshot({path:root+'/'+s+'.png'})}
 await page.goto(base+'/#flow/pack/pack-case')
 await q('.od-pin.head').waitFor()
 await page.waitForTimeout(2650)
 await measure('idle',2400)
 await measure('focus',1160,()=>hit('聚焦选中联系'))
 await page.waitForTimeout(350)
 await snap('focus')
 await measure('close',1850)
 await measure('capital',1190,()=>hit('资本流'))
 await page.waitForTimeout(260)
 await measure('tech',1200,()=>hit('技术流'))
 await hit('城际联系');await page.waitForTimeout(2060)
 await measure('network',2300)
 await measure('person',1350,()=>hit('人口流'))
 await hit('暂停流动')
 await page.waitForTimeout(250)
 await measure('paused',650)
 await hit('继续流动')
 await q('.od-table-top button').click()
 await q('.od-search input').fill('孝感')
 await q('.od-rank-item').click()
 await page.mouse.move(1750,55)
 await page.waitForTimeout(1300)
 await snap('pair')
 assert.match(await q('.od-key').innerText(),/孝感/)
}finally{await browser.close()}
