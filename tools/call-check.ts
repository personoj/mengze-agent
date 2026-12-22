import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
const port=Number(process.argv[2]||12425)
const browser=await chromium.launch()
const base='http://127.0.0.1:'+port
const dir='tmp/call-'+port
mkdirSync(dir,{recursive:true})
try{
  const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1.5,locale:'zh-CN',timezoneId:'Asia/Shanghai'})
  page.on('pageerror',e=>console.log('exception',e.name,e.message.slice(0,90)))
  page.on('response',r=>{if(!r.ok())console.log(r.status(),new URL(r.url()).pathname)})
  page.on('websocket',w=>{let n=0;w.on('framereceived',r=>{if(typeof r.payload!=='string'){n+=1;return}const e=JSON.parse(r.payload);if(e.type!=='delta')console.log('event',e.type,'audio n',n)});w.on('close',()=>console.log('voice closed',n))})
  const snap=async(name:string)=>{await page.screenshot({path:dir+'/'+name+'.png'})}
  const button=(s:string)=>page.getByRole('button',{name:s}).first()
  await page.goto(base)
  await button('回访禾川食品').click({timeout:5000})
  await page.waitForTimeout(6700)
  await snap('playing')
  await page.locator('.utterance.company').nth(1).waitFor({timeout:38000})
  await page.waitForFunction(()=>document.querySelector('.voice-phase')?.textContent==='等待追问',{timeout:18000})
  console.log('transcript',await page.locator('.transcript').innerText())
  console.log('notes',await page.locator('.found-notes').allTextContents())
  await snap('call')
  await button('结束并核对').click({timeout:3000})
  await page.waitForTimeout(450)
  await snap('review')
  console.log('review',await page.locator('.review-preview').innerText())
  if(process.argv[3]==='commit'){
    await button('确认入库并重算').click()
    await page.waitForTimeout(1600)
    await snap('decision')
  }
}finally{await browser.close()}
