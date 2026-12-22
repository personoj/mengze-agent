import{chromium}from'playwright'
import{scene}from'../tools/scene.ts'
import type{Boot}from'../shared/types.ts'
import{mkdirSync,writeFileSync}from'node:fs'
import assert from'node:assert/strict'
const [name='takeover',mode='live',size='1920']=process.argv.slice(2)
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT||12425)
const root='tmp/commission/'+name
mkdirSync(root,{recursive:true})
const browser=await chromium.launch()
const page=await browser.newPage({viewport:{width:+size,height:+size===1920?1080:768},timezoneId:'Asia/Shanghai',locale:'zh-CN'})
const errors:string[]=[]
page.on('pageerror',e=>errors.push(e.message.slice(0,116)))
let packets=0
page.on('websocket',w=>w.on('framereceived',f=>{if(typeof f.payload!=='string')packets++}))
page.setDefaultTimeout(8900)
const begin=performance.now()
const el=(s:string)=>page.locator(s).first()
const button=(s:string)=>page.getByRole('button',{name:s,exact:true}).first()
const input=el('.conversation-input textarea')
const tell=async(s:string)=>{await input.fill(s);await input.press('Enter')}
const photo=async(s:string,ms=700)=>{
 await page.waitForTimeout(ms)
 await page.screenshot({path:root+'/'+s+'.png'})
 console.log(s,Math.round((performance.now()-begin)/100)/10)
}
try{
 const b=await scene(page.request,'before',base,'模拟专员接管')
 if(mode==='local')await page.request.post(base+'/api/change',{data:{book:b.id,rev:b.rev,command:{type:'profile',owner:b.owner,model:'local'}}})
 await page.addInitScript(id=>localStorage.setItem('mz-current',id),b.id)
 const state=async()=>((await(await page.request.get(base+'/api/state?book='+b.id)).json())as Boot).book
 await page.goto(base+'/#today')
 const home=el('.home-ask input')
 await home.fill('这条资料帮我核一下');await home.press('Enter')
 await button('让梦泽回访').waitFor()
 await button('让梦泽回访').click()
 await el('.call-box .utterance.company.active').waitFor({timeout:39000})
 await photo('1-speaking',710)
 if(mode==='instruction'){
   await tell('再问一下打样要几天。')
   await photo('2-delegate')
 }else{
   await button('我来接听').click()
   await button('交还梦泽').waitFor()
   await el('.officer-on .call-end:enabled').waitFor({timeout:29000})
   await photo('2-taken',2050)
   assert.equal(await page.locator('.officer-on .utterance.officer').count(),1)
   assert.match(await input.getAttribute('placeholder')||'',/你正在接听/)
   await tell('周经理，麻烦确认，六百吨是针对未来一年的吗？')
   await page.locator('.officer-on .utterance.company').nth(1).waitFor({timeout:32000})
   await el('.officer-on .call-end:enabled').waitFor({timeout:25000})
   await photo('3-personal',710)
   await button('交还梦泽').click()
   await photo('4-delegated',860)
 }
 await el('.object-plane[data-active=review]').waitFor({timeout:51000})
 await photo('5-review')
 assert.equal((await state()).interviews.length,0)
 await button('确认入库并重算').click()
 await el('.w-revised').waitFor()
 await photo('6-result',3400)
 const outcome=await state(),call=outcome.interviews.at(-1)!
 const q=outcome.inquiries.find(q=>q.id==='pack-case')!
 const d=call.lines.map(l=>[l.kind,l.speaker,l.cut??false,l.text.length])
 console.log('websocket packets',packets,'dialogue',d,'summary',q.versions.map(v=>v.load),'errors',errors)
 assert.ok(call.lines.some(l=>l.speaker==='company'&&!l.cut&&/六百|600/.test(l.text)))
 if(mode!=='instruction')assert.equal(call.lines.filter(l=>l.speaker==='officer'&&l.kind==='typed').length,1)
 assert.ok(call.lines.some(l=>l.speaker==='officer'&&!l.cut&&/打样|改进|交期|样袋/.test(l.text)))
 assert.equal(q.versions.at(-1)?.load,50)
 assert.deepEqual(errors,[])
 writeFileSync(root+'/verified.json',JSON.stringify({id:b.id,packets,d,model:outcome.model,roles:call.lines.map(l=>l.speaker),errors},null,2))
}catch(e){
 console.log(String(e).slice(0,360),errors)
 await photo('failed',120)
 process.exitCode=1
}finally{await browser.close()}
