import {chromium} from 'playwright'
import {scene} from '../tools/scene.ts'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
const prefix=process.argv[2]||'01'
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT||'12425')
const dir='tmp/river-'+prefix
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch()
try{
 const dims=[[1440,900],[1920,1080],[1024,768],[810,968],[390,844],[360,740],[768,1024],[1280,720],[1600,900],[2560,1440]]
 for(const [i,[width,height]]of dims.entries()){
  const mobile=width<=760
  const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,hasTouch:mobile,locale:'zh-CN'})
  const errors:string[]=[]
  p.on('pageerror',e=>errors.push(e.message.slice(0,135)))
  p.setDefaultTimeout(6500)
  const b=await scene(p.request,'before',base)
  await p.addInitScript(k=>localStorage.setItem('mz-current',k),b.id)
  await p.goto(base)
  await p.waitForSelector('.river-pin')
  await p.evaluate(()=>document.fonts.ready)
  await p.waitForTimeout(600)
  const metrics=await p.evaluate(()=>{
    const box=(c:string)=>document.querySelector(c)!.getBoundingClientRect()
    const hero=box('.hero-inner')
    const pin=box('.river-pin')
    const title=box('.hero h1')
    const actions=box('.hero-actions')
    const intro=box('.hero p')
    const painted=document.querySelectorAll('[data-imprint]').length
    return [document.documentElement.scrollWidth,Math.round(pin.y),Math.round(pin.right),Math.round(pin.x-title.right),Math.round(title.height),Math.round(intro.height),Math.round(pin.top-actions.bottom),Math.round(hero.height),painted]
  })
  console.log(width,metrics.join(' / '),errors.join())
  const crop={x:0,y:0,width,height:Math.min(599,height)}
  await p.screenshot({path:dir+'/'+width+'.png',clip:crop})
  if(i===0||i===3||i===2){
   await p.locator('.river-pin').hover()
   await p.waitForTimeout(620)
   await p.screenshot({path:dir+'/'+width+'-open.png',clip:crop})
  }
  if(i===0||width===390){
    await p.locator('.river-pin').click()
    await p.locator('.atlas-view.built,.atlas-view.failed').first().waitFor({timeout:12000})
    assert.match(p.url(),/files\/pack\/atlas/)
  }
  assert.deepEqual(errors,[])
  assert.equal(metrics[0],width)
  assert.ok(metrics[2]<width)
  await p.close()
 }
}finally{await browser.close()}
