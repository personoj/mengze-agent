import {chromium}from'playwright'
import {mkdirSync,writeFileSync}from'node:fs'
import assert from'node:assert/strict'
import {scene}from'../tools/scene.ts'
import type {Boot}from'../shared/types.ts'
const [label='branches',x='1920',y='1080',...options]=process.argv.slice(2)
const folder='tmp/commission/'+label
mkdirSync(folder,{recursive:true})
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT??12425)
const browser=await chromium.launch({channel:process.env.MZ_BROWSER})
const page=await browser.newPage({viewport:{width:+x,height:+y},timezoneId:'Asia/Shanghai',locale:'zh-CN'})
const q='明天还要去见江城彩印吗？'
const errors:string[]=[]
page.setDefaultTimeout(10500)
page.on('pageerror',e=>errors.push(e.message.slice(0,94)))
const chat=page.locator('.talk-scroll')
const composer=page.locator('.conversation-input textarea')
const say=async(s:string)=>{
 await composer.fill(s)
 await composer.press('Enter')
}
async function photo(name:string,ms=420){
 await page.waitForTimeout(ms)
 await page.screenshot({path:folder+'/'+name+'.png'})
}
const shape=()=>page.evaluate(()=>{
 const chat=document.querySelector<HTMLElement>('.talk-scroll')!
 const rect=(s:string)=>document.querySelector(s)?.getBoundingClientRect()
 const visible=document.querySelectorAll('.ledger-turn')
 return {scroll:chat.scrollTop,leftToEnd:chat.scrollHeight-chat.clientHeight-chat.scrollTop,width:getComputedStyle(chat).scrollbarWidth,
    css:getComputedStyle(chat,'::-webkit-scrollbar').display,excess:Math.max(0,document.documentElement.scrollWidth-innerWidth),
    right:rect('.object-plane')?.top,input:rect('.conversation-input')?.top,last:rect('.conversation-input')?.bottom,
    map:document.querySelector('.workspace-map')?.getAttribute('data-stream'),row:document.querySelector('.geo-measure[aria-pressed=true]')?.textContent,turns:visible.length,
    sources:[...document.querySelectorAll('.tool-run')].map(c=>[c.getAttribute('data-kind'),c.getAttribute('data-flow')])}
})
try{
 const b=await scene(page.request,'before',base,'对话留存')
 const current=async()=>((await(await page.request.get(base+'/api/state?book='+b.id)).json())as Boot).book
 await page.addInitScript(k=>localStorage.setItem('mz-current',k),b.id)
 await page.goto(base+'/#today')
 const home=page.locator('.home-ask input')
 await home.fill(q);await home.press('Enter')
 await page.locator('.order-world[data-lens=held]').waitFor({timeout:38000})
 await page.locator('.need-person .accept-call').waitFor()
 await photo('01-question',960)
 const start=await shape()
 assert.equal(start.width,'none');assert.equal(start.css,'none')
 assert.equal(start.excess,0)
 assert.ok(start.last!<=+y)
 await say('如果要找外地伙伴，去哪找？')
 await page.locator('.ledger-turn.latest .flow:not(.working)').waitFor()
 await photo('02-people',1350)
 const a=await shape()
 assert.equal(a.map,'people');assert.match(a.row??'',/人口流/)
 assert.ok(Math.abs(a.leftToEnd)<3)
 assert.equal(await page.locator('.need-person .accept-call').count(),0)
 await say('那技术流呢？')
 await page.locator('.ledger-turn.latest .flow:not(.working)').waitFor()
 await photo('03-technology',950)
 const m=await shape()
 assert.equal(m.map,'tech');assert.match(m.row??'',/技术流/)
 assert.equal(m.right,start.right)
 assert.equal(m.input,start.input)
 assert.ok(Math.abs(m.leftToEnd)<3)
 const report=(await chat.innerText())
 for(const phrase of [q,'档案检索与订单核算','如果要找外地伙伴，去哪找？','那技术流呢？','3,153.67','39.03','流空间分析'])assert.ok(report.includes(phrase),phrase)
 assert.equal(m.sources.filter(t=>t[0]==='flow').length,2)
 await chat.hover()
 await page.mouse.wheel(0,-385)
 await page.waitForTimeout(450)
 const above=await shape()
 assert.ok(above.scroll<m.scroll-200)
 await photo('04-previous',320)
 // In particular, new results and a change of map while reading must not
 // drag this viewport back to the last reply.
 await say('再看一下资本流。')
 await page.locator('.ledger-turn.latest .flow:not(.working)').waitFor()
 await photo('05-still-reading',1000)
 const after=await shape()
 assert.equal(after.map,'capital')
 assert.ok(Math.abs(after.scroll-above.scroll)<3,'history jumped by '+(after.scroll-above.scroll))
 assert.equal(after.input,above.input)
 assert.equal(after.right,above.right)
 await page.locator('.tool-run[data-flow=people]').click()
 await photo('06-restore',1750)
 const replay=await shape()
 assert.equal(replay.map,'people')
 assert.match(replay.row! ,/人口流/)
 assert.equal((await current()).directions?.at(-1)?.link.kind,'capital')
 await chat.focus();await chat.press('Home');await page.waitForTimeout(720)
 const first=await shape();assert.equal(first.scroll,0)
 await photo('07-top',220)
 await chat.press('End');await page.waitForTimeout(530)
 assert.ok(Math.abs((await shape()).leftToEnd)<3)
 await say('先别打，我有一份纪要。')
 await page.locator('.w-transcript').waitFor()
 await photo('08-note')
 const note=await shape()
 assert.ok(Math.abs(note.leftToEnd)<3)
 await say('上个月能转六百吨。')
 await photo('09-month')
 assert.match(await chat.innerText(),/单月/)
 if(options.includes('long')){
   for(let n=0;n<49;n++)await say('假设可转'+(800+n*10)+'吨呢？')
   await page.waitForTimeout(763)
   assert.ok((await shape()).turns>=55)
   const full=await chat.innerText()
   assert.ok(full.includes(q)&&full.includes('上个月能转六百吨')&&full.includes('假设可转1280吨呢？'))
   await page.reload()
   await chat.waitFor()
   await page.waitForTimeout(1130)
   assert.ok((await shape()).turns>=55)
   assert.ok((await chat.innerText()).includes('那技术流呢？'))
 }
 const res={start,a,m,above,after,replay,note,end:await shape(),errors}
 writeFileSync(folder+'/result.json',JSON.stringify(res,null,2))
 console.log('hidden scrollbar',start.width,'independent y',start.right,'scroll retained',above.scroll,after.scroll,'bottom',note.leftToEnd,'total',res.end.turns)
 assert.deepEqual(errors,[])
} catch(e){
 const trace=String(e).replace(/\s+/g,' ').slice(0,480)
 console.error(trace,errors)
 await photo('problem',180)
 console.log(JSON.stringify(await shape()).slice(0,320))
 process.exitCode=1
}finally{await browser.close()}
