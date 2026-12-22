import{chromium}from'playwright'
import{mkdirSync,writeFileSync}from'node:fs'
import assert from'node:assert/strict'
import{scene}from'../tools/scene.ts'
import{focusGoal}from'../shared/planning.ts'
import{council}from'../shared/council.ts'
import type{Boot}from'../shared/types.ts'
const [id='question',w='1920',h='1080',...args]=process.argv.slice(2)
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT||12425),dir='tmp/commission/'+id
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch()
const ctx=await browser.newContext({viewport:{width:Number(w),height:Number(h)},timezoneId:'Asia/Shanghai',locale:'zh-CN'})
const page=await ctx.newPage()
page.setDefaultTimeout(9000)
const errors:string[]=[],overflows:string[]=[]
page.on('pageerror',e=>errors.push(e.message.slice(0,155)))
const el=(s:string)=>page.locator(s).first()
const click=(s:string)=>page.getByRole('button',{name:s,exact:true}).first().click()
const say=async(t:string)=>{const x=el('.conversation-input textarea');await x.fill(t);await x.press('Enter')}
const start=async(t:string)=>{
 const field=el('.home-ask input')
 await field.fill(t);await field.press('Enter')
 await el('.commission-room').waitFor()
}
const snap=async(n:string,ms=970)=>{
 await page.waitForTimeout(ms)
 await page.screenshot({path:dir+'/'+n+'.png'})
 const flags=await page.evaluate(()=>{
   const rect=document.querySelector('.object-plane')!.getBoundingClientRect()
   return [...document.querySelectorAll<HTMLElement>('.goal-order,.goal-chart,.w-constraint,.goal-question,.w-policy,.w-assignment,.goal-chart p,.map-comparison,.w-document-heading')].filter(e=>{
     const r=e.getBoundingClientRect()
     return r.top<rect.top-2||r.bottom>rect.bottom+2||r.right>rect.right+2||e.scrollWidth>e.clientWidth+4
   }).map(e=>e.className)
 })
 if(flags.length)overflows.push(n+': '+flags.join(','))
 console.log(n,flags)
}
try{
 const b=await scene(page.request,'before',base,'目标与委托')
 const read=async()=>((await (await page.request.get(base+'/api/state?book='+b.id)).json()) as Boot).book
 await ctx.addInitScript(key=>localStorage.setItem('mz-current',key),b.id)
 await page.goto(base+'/#today')
 const initial=args.includes('map')?'如果要找外地伙伴，去哪找？':args.includes('direct')?'如果改成优先让项目投产呢？':'本期为什么优先抓包装配套？'
 await start(initial)
 if(args.includes('map')){
    await el('.ledger-turn.latest .flow:not(.working)').waitFor()
    await snap('01-map')
    await say('那技术流呢？')
    await el('.ledger-turn.latest .flow:not(.working)').waitFor()
    await snap('02-tech')
    await say('鄂州的技术流呢？')
    await snap('03-missing')
    assert.match(await el('.ledger-turn.latest').innerText(),/未收录/)
    assert.equal(await el('.workspace-map').getAttribute('data-stream'),'tech')
    await say('本期为什么优先抓包装配套？')
 }
 if(!args.includes('direct')){
    await el('.w-policy').waitFor()
    await snap('04-priority')
    await say('如果改成优先让项目投产呢？')
 }
 await el('.goal-order').waitFor()
 await snap('05-plan')
 assert.equal(focusGoal(await read()),'supply')
 assert.match(await el('.ledger-turn.latest').innerText(),/冷链/)
 await click('保持原目标')
 await snap('06-stay')
 assert.equal(focusGoal(await read()),'supply')
 await say('如果侧重补齐关键工艺呢？')
 await snap('07-technical')
 assert.equal(focusGoal(await read()),'supply')
 await say('先换成加快项目投产。')
 await snap('08-before')
 await say('好，就按这个来。')
 await page.getByRole('button',{name:'交办冷链物流任务',exact:true}).waitFor()
 await snap('09-open')
 const involved=await read()
 assert.equal(focusGoal(involved),'opening')
 assert.equal(council(involved).order[0],'cold')
 await click('交办冷链物流任务')
 await el('.w-assignment').waitFor()
 await snap('10-assigned')
 assert.equal((await read()).assignments?.at(-1)?.sid,'cold')
 const url=page.url(),turns=await page.locator('.ledger-turn').count()
 const second=await ctx.newPage()
 await second.goto(url)
 await second.locator('.commission-room').waitFor({timeout:9500})
 await second.waitForTimeout(500)
 assert.equal(await second.locator('.ledger-turn').count(),turns)
 assert.ok((await second.locator('.talk-scroll').innerText()).includes(initial))
 await second.close()
 await say('帮我更新本地包装企业的资料。')
 await el('.source-page').waitFor()
 await snap('11-archive')
 await say('如果只有六百吨呢？')
 await el('.order-world').waitFor()
 await snap('12-trial')
 assert.equal((await read()).inquiries.find(r=>r.id==='pack-case')?.versions.length,1)
 await page.goto(base+'/#today')
 await start('帮我更新本地包装企业的资料。')
 await el('.source-page').waitFor()
 await snap('13-return')
 const spoken=await el('.talk-scroll').innerText()
 assert.ok(spoken.includes(initial)&&spoken.includes('如果只有六百吨呢？'))
 assert.deepEqual(errors,[])
 const report={book:b.id,overflows,errors,turns,prior:initial,after:council(involved).order}
 writeFileSync(dir+'/check.json',JSON.stringify(report,null,2))
 console.log('done',report)
}catch(e){
 console.log(String(e).slice(0,350),errors,overflows)
 await page.screenshot({path:dir+'/error.png'})
 process.exitCode=1
}finally{await browser.close()}
