import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
import type { Boot } from '../shared/types.ts'
import { id } from '../shared/format.ts'
import { makeDraft } from '../shared/extract.ts'
import { replies } from '../shared/story.ts'
import assert from 'node:assert/strict'
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT??'12425')
const width=Number(process.argv[2]||1440),height=Number(process.argv[3]||900)
const software=process.argv.includes('software')
const dir='tmp/press-'+width+(software?'-plain':'')
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({args:software?['--disable-webgl']:[]})
try{
 const page=await browser.newPage({viewport:{width,height},locale:'zh-CN'})
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message.slice(0,100)))
 page.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.type(),m.text().slice(0,150))})
 const req=page.request
 const r=await req.post(base+'/api/new',{data:{name:'试单检验',demo:true,area:'云梦县',owner:'林知衡'}})
 const b=(await r.json() as Boot).book
 const data=([['open',600,0],['bound',1800,0],['lead',21,1],['goal',7,1]] as const).map(([m,n,i])=>makeDraft(b,'hechuan',m,{metric:m,value:n,quote:replies[i]},true))
 const call={org:'hechuan',inquiry:'pack-case',duration:25,lines:replies.slice(0,2).map((text,i)=>({id:id(),speaker:'company',kind:'recorded',clip:'say'+i,text,offset:i*10}))}
 const c=await req.post(base+'/api/change',{data:{book:b.id,rev:b.rev,command:{type:'record',items:data,call}}})
 assert.equal(c.status(),200)
 await page.addInitScript(k=>localStorage.setItem('mz-current',k),b.id)
 const snap=async(label:string,ms=420)=>{await page.waitForTimeout(ms);await page.screenshot({path:dir+'/'+label+'.png'})}
 const click=async(t:string)=>page.getByRole('button',{name:t}).first().click({timeout:9000})
 await page.goto(base+'/#insight/pack/pack-case')
 await page.locator('.nexus').waitFor()
 await page.evaluate(()=>{
    const stats:{times:number[],calls:number}={times:[],calls:0}
    ;(window as any).bench=stats
    const old=WebGL2RenderingContext.prototype.drawElements
    WebGL2RenderingContext.prototype.drawElements=function(...args:Parameters<typeof old>){
      stats.calls++;return old.apply(this,args)
    }
    const update=()=>{stats.times.push(performance.now());requestAnimationFrame(update)}
    update()
 })
 const t0=Date.now()
 await click('发起共享打样试单')
 const press=page.locator('.device-area.ready>canvas')
 await press.waitFor({timeout:12000})
 console.log('init ms',Date.now()-t0)
 assert.equal(await press.getAttribute('data-engine'),software?'software':'webgl')
 await snap('now')
 const t=page.locator('.print-ticket').nth(1)
 await t.click()
 await page.mouse.move(8,33)
 await snap('two')
 assert.match(await page.locator('.slot-time').innerText(),/24/)
 await t.click();await page.mouse.move(13,33)
 const loc=(await press.boundingBox())!
 await page.mouse.move(loc.x+loc.width*.32,loc.y+loc.height*.5)
 await page.mouse.down()
 await page.mouse.move(loc.x+loc.width*.59,loc.y+loc.height*.64,{steps:9})
 await page.mouse.up()
 await snap('rotated',790)
 await click('恢复视角')
 await page.waitForTimeout(690)
 await page.evaluate(()=>{(window as any).bench.times=[]})
 await click('试走一版')
 await snap('travel',970)
 await page.waitForTimeout(2300)
 const stats=await page.evaluate(()=>(window as any).bench)
 console.log('frames',stats.times.length,'FPS',Math.round(stats.times.length/3.4),'calls',stats.calls)
 await click('放大样机')
 await page.waitForSelector('.press-room.large-stage')
 await page.waitForTimeout(620)
 const bigger=(await press.boundingBox())!
 await page.mouse.move(bigger.x+bigger.width*.45,bigger.y+bigger.height*.48)
 await page.mouse.down()
 await page.mouse.move(bigger.x+bigger.width*.52,bigger.y+bigger.height*.44,{steps:7})
 await page.mouse.up()
 await snap('expanded',580)
 await click('恢复视角')
 await page.waitForTimeout(720)
 await click('试走一版')
 await snap('expanded-preview',850)
 await click('暂停走带')
 await click('收起样机')
 await page.waitForSelector('.press-room:not(.large-stage)')
 await click('确认发起试单')
 await snap('confirmed',3400)
 const now=(await (await req.get(base+'/api/state?book='+b.id)).json() as Boot).book
 assert.equal(now.actions.at(-1)?.participants?.length,3)
 assert.equal(now.actions.at(-1)?.plannedHours,36)
 assert.deepEqual(errors,[])
 console.log('verified orders, camera, preview, save')
}finally{await browser.close()}
