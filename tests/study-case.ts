import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {scene} from '../tools/scene.ts'
import type {Boot} from '../shared/types.ts'
const url='http://127.0.0.1:'+(process.env.MENGZE_PORT??12425)
const online=process.argv.includes('live')
const w=+process.argv[2]||1366,h=+(process.argv[3]||768)
const dir='tmp/caliper/'+w+(online?'-live':'-local')
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch()
const p=await browser.newPage({viewport:{width:w,height:h},locale:'zh-CN'})
try{
  p.setDefaultTimeout(6800)
  const b=await scene(p.request,'after',url)
  if(!online)await p.request.post(url+'/api/change',{data:{book:b.id,rev:b.rev,command:{type:'profile',owner:b.owner,model:'local'}}})
  const read=async()=>((await(await p.request.get(url+'/api/state?book='+b.id)).json()) as Boot).book
  await p.addInitScript(id=>localStorage.setItem('mz-current',id),b.id)
  const errors:string[]=[]
  p.on('pageerror',e=>errors.push(e.message.slice(0,80)))
  await p.goto(url)
  const shot=async(name:string,full=false)=>{
     await p.evaluate(()=>document.fonts.ready)
     await p.waitForTimeout(670)
     assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
     await p.screenshot({path:dir+'/'+name+'.png',fullPage:full})
  }
  const press=async(label:string)=>p.getByRole('button',{name:label,exact:true}).first().click()
  const ask=async(text:string)=>{
    const bar=p.locator('.ask-bar input')
    await bar.fill(text)
    await bar.press('Enter')
  }
  const result=async(n:number,pattern:RegExp)=>{
    await p.locator('.study-brief').waitFor({timeout:36500})
    await p.getByRole('dialog').waitFor({state:'hidden',timeout:36500})
    await p.locator('.study-reply .turn-text').first().waitFor()
    const t=(await read()).inquiries.at(-1)!
    assert.equal(t.turns.length,n)
    assert.equal(t.plan.intent,'study')
    const reply=t.turns.at(-1)!
    console.log(n,reply.model,reply.answer.slice(0,255))
    assert.match(reply.answer,pattern)
    assert.equal(reply.tools[0].name,'算县域分型')
    if(online)assert.notEqual(reply.model,'local')
    await shot('ask-'+n)
  }
  const start=process.argv.includes('starter')
  if(start){
    await p.locator('.home-ask input').click()
    await shot('tray')
    await p.locator('.ask-study').click()
  }else await ask('为什么云梦县被判为依附型？是不是因为打样太慢？')
  await result(1,/依附型/)
  await p.locator('.caliper button[aria-label*="高于"]').click()
  await shot('slide')
  await press('按这个数追问')
  await result(2,/共生型/)
  assert.equal(await p.locator('.caliper [role=slider]').getAttribute('aria-valuenow'),'201')
  await p.locator('.study-bind button').click()
  await result(3,/依附型/)
  await ask('如果期末规上企业数为80家、人口净流均值为0，初判会变吗？')
  await result(4,/衰退型/)
  await shot('all',true)
  await p.locator('.study-history summary').click()
  await p.locator('.study-history button').last().click()
  await p.locator('.study-reply .turn-text').first().waitFor()
  assert.match(await p.locator('.study-brief h1').innerText(),start?/企业反馈/:/打样太慢/)
  await press('看分型依据')
  await p.locator('.branch-tree').waitFor()
  await shot('evidence')
  await p.keyboard.press('Escape')
  await p.locator('.study-local .section-choices button').nth(1).click()
  await press('看核查对象和依据')
  await p.locator('.study-sheet .valley').waitFor()
  assert.match(await p.locator('.study-sheet .section-choices button.on').innerText(),/转化/)
  await p.keyboard.press('Escape')
  const end=await read()
  assert.deepEqual(end.studies,b.studies)
  assert.deepEqual(end.facts,b.facts)
  assert.deepEqual(end.actions,b.actions)
  assert.deepEqual(errors,[])
  await ask('如果禾川食品能转1000吨，还应该引进软包装线吗？')
  await p.getByRole('dialog').waitFor({state:'hidden',timeout:36500})
  await p.locator('.hypothesis').waitFor({timeout:36500})
  await shot('industry')
  const pivot=(await read()).inquiries.at(-1)!
  assert.equal(pivot.plan.open,1000)
  assert.equal(pivot.plan.countyTrial,undefined)
  assert.notEqual(pivot.plan.intent,'study')
  console.log(w,'县域试算和事实分开，记录、行动、统计不变。回到企业研判可用。')
}catch(e){await p.screenshot({path:dir+'/error.png'});throw e}
finally{await browser.close()}
