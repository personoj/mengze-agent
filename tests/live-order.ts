import {chromium} from 'playwright'
import{mkdirSync,writeFileSync}from'node:fs'
import assert from'node:assert/strict'
import{scene}from'../tools/scene.ts'
import type{Boot}from'../shared/types.ts'
import{assess}from'../shared/analysis.ts'
import{council}from'../shared/council.ts'
const [id='ticket1',x='1920',y='1080',...opts]=process.argv.slice(2)
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT||12425),root='tmp/commission/'+id
mkdirSync(root,{recursive:true})
const browser=await chromium.launch()
const page=await browser.newPage({viewport:{width:+x,height:+y},locale:'zh-CN',timezoneId:'Asia/Shanghai'})
const errors:string[]=[],overflows:string[]=[]
const el=(s:string)=>page.locator(s).first()
const button=(s:string)=>page.getByRole('button',{name:s,exact:true}).first()
const click=(s:string)=>button(s).click()
const say=async(text:string)=>{const input=el('.conversation-input textarea');await input.fill(text);await input.press('Enter')}
page.setDefaultTimeout(9400)
page.on('pageerror',e=>errors.push(e.message.slice(0,115)))
const snap=async(n:string,ms=420)=>{
 await page.waitForTimeout(ms)
 await page.screenshot({path:root+'/'+n+'.png',timeout:5000})
 const g=await page.evaluate(()=>{
   const box=document.querySelector('.object-plane')!
   if(!box)return ['missing']
   const edge=box.getBoundingClientRect()
   const bad=Array.from(box.querySelectorAll<HTMLElement>('.print-ticket,.slot-time,.print-side,.batch-receipts,.receipt-figures,.plant-queue,.w-receipts,.reorder-board,.reorder-destination,.work-receipt,.w-balance-proof,.sample-controls,.proof-nav,.w-assignment,.window-data,.return-ticket,.return-heading,.arrange-edit')).filter(t=>{
     const r=t.getBoundingClientRect()
     return t.clientWidth>0&&(r.bottom>edge.bottom+4||r.right>edge.right+2||r.left<edge.left-2||t.scrollWidth>t.clientWidth+5)
   }).map(t=>t.className)
   const check=Math.max(0,document.documentElement.scrollWidth-innerWidth)
   if(check)bad.push('outside '+check)
   const footer=document.querySelector('.conversation-input')!.getBoundingClientRect()
   if(footer.bottom>innerHeight+2)bad.push('input '+footer.bottom)
   const clip=document.querySelector('.return-center')
   if(clip&&clip.scrollHeight>clip.clientHeight+3)bad.push('scroll '+(clip.scrollHeight-clip.clientHeight))
   return bad
 })
 if(g.length)overflows.push(n+' '+g.join())
 console.log(n,g)
}
try{
 const b=await scene(page.request,'before',base,'共享试单工作区')
 const state=async()=>((await(await page.request.get(base+'/api/state?book='+b.id)).json())as Boot).book
 await page.addInitScript(id=>localStorage.setItem('mz-current',id),b.id)
 await page.goto(base+'/#today')
 const home=el('.home-ask input')
 await home.fill('帮我更新本地包装企业的资料。')
 await home.press('Enter')
 await el('.commission-room').waitFor()
 await say('先别打，我有纪要。')
 await say('明年能转600吨，另1800吨客户指定。现在打样要等21天，希望7天。')
 await click('确认入库并重算')
 await el('.w-revised').waitFor()
 await el('.w-balance-proof.settled').waitFor()
 await snap('01-stamp',1580)
 await el('.shared-work .atlas-tag').waitFor({timeout:16300})
 await snap('02-match',1270)
 assert.equal((await state()).actions.some(t=>t.kind==='pilot'),false)
 await button('继续核新线').hover()
 await snap('03-factory',620)
 await button('先试共享打样').hover()
 await snap('04-collaboration',1000)
 await click('先试共享打样')
 await el('.device-area.ready').waitFor({timeout:20000})
 await snap('05-printing',1470)
 await snap('06-samples',2090)
 if(opts.includes('edit')){
   await click('调整安排')
   await snap('07-adjusting')
   await click('收起安排')
   await say('先试两家，交期定在六天。')
   await snap('08-two',960)
   await say('改成三家，交期改回七天。')
   await snap('09-three',850)
 }
 assert.equal((await state()).actions.some(t=>t.kind==='pilot'),false)
 if(opts.includes('speak'))await say('确认采纳。')
 else await click('采纳并发起试单')
 await button('核对试单回单').waitFor()
 await snap('10-filed',1750)
 const adopted=await state()
 const action=adopted.actions.findLast(t=>t.kind==='pilot')
 assert.equal(action?.participants?.length,3);assert.equal(action?.target,7)
 await click('核对试单回单')
 await el('.return-ticket').waitFor()
 await snap('11-slips',855)
 await click('仍有延误')
 await snap('12-delay',550)
 if(!opts.includes('delay'))await click('按期交付')
 if(opts.includes('proof')){
   await click('查看禾川食品样品')
   await snap('12-bag',1360)
   await click('返回回单')
 }
 await click('确认回单并复盘')
 await el('.w-next-cycle').waitFor()
 await snap('13-changed',2520)
 const done=await state()
 const a=assess(done,'pack')
 const order=council(done).order
 assert.equal(order[0],opts.includes('delay')?'pack':'cold')
 assert.equal(a.result?.outcome?.days,opts.includes('delay')?11:6)
 assert.equal(done.inquiries.find(q=>q.id==='pack-case')?.disposition?.kind,'采纳')
 if(!opts.includes('delay')){
   await click('交办电力核查')
   await el('.w-assignment').waitFor()
   await snap('14-issued',900)
   assert.equal((await state()).assignments?.at(-1)?.sid,'cold')
 }
 await page.reload()
 await el('.commission-room').waitFor()
 await snap('15-restore',1050)
 assert.ok(await el(opts.includes('delay')?'.w-next-cycle':'.w-assignment').isVisible())
 const s=await state()
 const summary={errors,overflows,book:s.id,revision:s.rev,actions:s.actions.length,order,days:a.result?.outcome?.days,turns:await page.locator('.ledger-turn').count()}
 writeFileSync(root+'/check.json',JSON.stringify(summary,null,2))
 console.log('complete',summary)
 assert.deepEqual(errors,[])
}catch(e){
 console.log(String(e).slice(0,431),errors,overflows)
 await page.screenshot({path:root+'/problem.png'})
 process.exitCode=1
}finally{await browser.close()}
