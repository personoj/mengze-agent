import {chromium}from'playwright'
import {mkdirSync,writeFileSync}from'node:fs'
import {scene}from'../tools/scene.ts'
import assert from'node:assert/strict'
import type{Boot}from'../shared/types.ts'
const argv=process.argv.slice(2),name=argv[0]||'review',width=Number(argv[1]||1920),height=Number(argv[2]||1080)
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT||12425)
const out='tmp/commission/'+name
mkdirSync(out,{recursive:true})
const browser=await chromium.launch()
const page=await browser.newPage({viewport:{width,height},locale:'zh-CN',timezoneId:'Asia/Shanghai'})
const errors:string[]=[]
page.on('pageerror',e=>{errors.push(e.message.slice(0,145));console.log('issue',e.message.slice(0,145))})
page.setDefaultTimeout(6900)
let calls=0
page.on('websocket',()=>calls++)
const begin=performance.now()
const at=()=>((performance.now()-begin)/1000).toFixed(1)
const shot=async(name:string,delay=380)=>{
 await page.waitForTimeout(delay)
 await page.screenshot({path:out+'/'+name+'.png',timeout:3500})
 const info=await page.evaluate(()=>{
   const rect=(s:string)=>document.querySelector(s)?.getBoundingClientRect()
   const lens=document.querySelector('.order-world')?.getAttribute('data-lens')??document.querySelector('.commission-room')?.getAttribute('data-presentation')
   const actual=document.querySelector('.w-balance strong,.w-result-top strong')?.textContent
   const end=Math.max(...['.w-eq','.w-appointment','.note-bottom','.w-extracts','.order-context','.w-peers'].map(x=>rect(x)?.bottom??0))-(rect('.object-plane')?.bottom??0)
   const overflow=Math.round((rect('.conversation-input')?.bottom??0)-innerHeight)
   return [lens,actual,Math.round(end),overflow,document.documentElement.scrollWidth-innerWidth]
 })
 console.log(at(),name,info.join(' '))
}
const click=(text:string)=>page.getByRole('button',{name:text,exact:true}).first().click()
const say=async(text:string)=>{
 const input=page.locator('.conversation-input textarea')
 await input.fill(text)
 await input.press('Enter')
}
try{
 const b=await scene(page.request,'before',base,'桌面会商')
 const state=async()=>((await(await page.request.get(base+'/api/state?book='+b.id)).json())as Boot).book
 await page.addInitScript(id=>localStorage.setItem('mz-current',id),b.id)
 await page.goto(base+'/#today')
 const home=page.locator('.home-ask input')
 await home.waitFor()
 await page.evaluate(()=>document.fonts.ready)
 await shot('00-home',620)
 const text=argv.includes('strategy')?'本期为什么优先抓包装配套？':argv.includes('source')?'帮我更新本地包装企业的资料。':'明天还要去见江城彩印吗？'
 await home.fill(text)
 await home.press('Enter')
 await page.locator('.commission-room').waitFor()
 await shot('01-enter',720)
 if(argv.includes('strategy'))await click('交给招商决策核订单')
 if(!argv.includes('source')){
  await page.locator('.order-world').waitFor({timeout:23800})
  if(argv.includes('interrupt')){
    await say('先别打，我这有份纪要')
  }else{
    for(const [i,t] of ['total','excerpt','exclude','reach','held'].entries()){
      await page.locator('[data-lens='+t+']').waitFor({timeout:7000})
      await shot('02-'+i,t==='total'?2070:t==='excerpt'?1150:t==='exclude'?1480:480)
    }
    await shot('03-question',850)
  }
 }else await shot('03-question')
 if(argv.includes('stop')){await click('暂不联系');await shot('04-skip',870)}
 else if(argv.includes('call')){
   if(argv.includes('policy')){
     await say('为什么本期先抓包装配套？')
     await page.locator('.w-policy').waitFor()
     await shot('03-policy',1000)
     await say('请回访禾川食品。')
   }else await click('让梦泽回访')
   await page.locator('.w-conversation-call .call-box').waitFor()
   await shot('04-voice',4260)
   await shot('05-talking',6600)
   await shot('06-more',9450)
   await page.locator('[data-presentation=review]').waitFor({timeout:39800})
   await shot('07-ready',830)
   await click('确认入库并重算')
   await page.locator('.w-revised').waitFor()
   await shot('08-changing',970)
   await page.locator('.w-balance-proof.settled').waitFor()
   await shot('09-new',1510)
   if(argv.includes('chain')){
     await page.locator('.shared-work .atlas-tag').first().waitFor({timeout:18000})
     await shot('10-shared',1670)
     await click('先试共享打样')
     await page.locator('.device-area.ready').waitFor({timeout:21500})
     await shot('11-press',1610)
     assert.equal((await state()).actions.some(x=>x.kind==='pilot'),false)
     await click('采纳并发起试单')
     await page.getByRole('button',{name:'核对试单回单',exact:true}).waitFor()
     await shot('12-pilot',900)
     await click('核对试单回单')
     await page.locator('.return-ticket').first().waitFor()
     await shot('13-slips',660)
     await click('查看禾川食品样品')
     await page.locator('.pack-table').waitFor()
     await click('翻到袋背')
     await shot('14-reverse',1540)
     await click('返回回单')
     await click('确认回单并复盘')
     await page.locator('.w-next-cycle').waitFor()
     await shot('15-next',1890)
     await click('交办电力核查')
     await page.locator('.w-assignment').waitFor()
     await shot('16-issue',1030)
     const b=await state()
     assert.equal(b.assignments?.at(-1)?.sid,'cold')
     assert.equal(b.interviews.length,1)
     assert.equal(b.actions.find(x=>x.kind==='meet'&&x.inquiry==='pack-case')?.status,'withdrawn')
     assert.equal(b.actions.findLast(x=>x.kind==='pilot')?.outcome?.days,6)
     const count=await page.locator('.ledger-turn').count()
     await page.reload()
     await page.locator('.w-assignment').waitFor()
     assert.equal(await page.locator('.ledger-turn').count(),count)
   }
 }else if(!argv.includes('initial')){
  if(argv.includes('map')){
    await say('如果要找外地伙伴，去哪找？')
    await page.locator('.workspace-map .od-pin.head').first().waitFor()
    await shot('04-map',2800)
    await say('更看重技术合作')
    await shot('04-tech',2800)
  }
  if(!argv.includes('interrupt'))await say('先别打，我这有份纪要')
  await shot('05-stop',710)
  await say('上个月能转给本地六百吨。')
  await shot('06-monthly')
  await say(argv.includes('enough')?'周经理补充说明，未来一年可以转两千吨，另外四百吨客户指定。':'周经理说，未来一年可转六百吨，另外一千八百吨客户指定。打样要等21天，希望7天拿到。')
  await shot('07-ready',770)
  await click('确认入库并重算')
  await page.locator('.w-revised').waitFor()
  await shot('08-changing',840)
  await shot('09-new',2470)
  if(!argv.includes('enough')){
    await say('还有谁也在等打样？')
    await shot('10-peers',800)
  }
 }
 const s=await state()
 const q=s.inquiries.find(q=>q.id==='pack-case')!
 console.log('board',q.versions.map(v=>v.load),q.turns.map(t=>t.model),calls,errors)
 writeFileSync(out+'/checked.json',JSON.stringify({book:s.id,models:q.turns.map(t=>t.model),rev:s.rev,calls,errors,coverage:q.versions.map(v=>v.load),answers:s.interviews.map(i=>i.lines.map(t=>t.kind))}))
 assert.deepEqual(errors,[])
}catch(err){
 console.log('failed',String(err).slice(0,450),errors)
 await page.screenshot({path:out+'/failed.png'})
 process.exitCode=1
}finally{await browser.close()}
