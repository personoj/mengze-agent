import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
import type { Boot } from '../shared/types.ts'
import assert from 'node:assert/strict'
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT??'12425')
const browser=await chromium.launch()
mkdirSync('tmp/reverse',{recursive:true})
try{
  const page=await browser.newPage({viewport:{width:1366,height:818},locale:'zh-CN'})
  const errors:string[]=[]
  const trace=Date.now()
  page.on('websocket',ws=>{
    let size=0,chars=0
    ws.on('framereceived',e=>{
      if(typeof e.payload!=='string'){size+=e.payload.byteLength;return}
      const frame=JSON.parse(e.payload)
      if(frame.type==='delta'){chars+=frame.text?.length||0;return}
      console.log(Date.now()-trace,frame.type,size,chars)
      if(frame.type==='end'){size=0;chars=0}
    })
  })
  page.on('pageerror',e=>errors.push(e.message.slice(0,130)))
  const click=async(name:string)=>page.getByRole('button',{name}).first().click({timeout:5500})
  const shot=async(n:string)=>page.screenshot({path:'tmp/reverse/'+n+'.png'})
  const {book}=await (await page.request.post(base+'/api/new',{data:{area:'云梦县',demo:true,owner:'林知衡',name:'交换身份'}})).json() as Boot
  await page.addInitScript(k=>localStorage.setItem('mz-current',k),book.id)
  await page.goto(base)
  await click('回访禾川食品')
  await click('我来扮演企业')
  const done=async(index:number)=>{
    await page.locator('.officer').nth(index).waitFor({timeout:18000})
    await page.waitForFunction(()=>document.querySelector('.voice-phase')?.textContent==='请以企业身份作答',null,{timeout:28000}).catch(async e=>{
      await shot('blocked')
      console.log('blocked phase',await page.locator('.voice-phase').textContent(),(await page.locator('.voice-text').allTextContents()).map(s=>s.slice(0,130)),errors)
      throw e
    })
  }
  const respond=async(text:string)=>{
    const el=page.getByLabel('输入企业回答')
    await el.fill(text)
    await el.press('Enter')
  }
  await done(0)
  await respond('明年可以转回本地两千吨，客户指定的只有四百吨。')
  await done(1)
  await respond('打样现在十天，目标五天，先拿一个小单试试。')
  await done(2)
  await shot('talk')
  console.log(await page.locator('.voice-text').allTextContents())
  console.log(await page.locator('.found-notes').allTextContents())
  await click('结束并核对')
  await page.waitForTimeout(480)
  await shot('review')
  if(await page.getByRole('button',{name:'预看影响'}).count())await click('预看影响')
  console.log(await page.locator('.review-preview').innerText())
  await click('确认入库并重算')
  await page.locator('.studio-bridge.settled').waitFor({timeout:9100})
  await page.waitForTimeout(610)
  await shot('changed')
  assert.equal(await page.locator('.dry-stamp').count(),0)
  assert.match(await page.locator('.tearoff').innerText(),/保留安排/)
  assert.match(await page.locator('.studio-percent').innerText(),/73.3%/)
  const end=(await (await page.request.get(base+'/api/state?book='+book.id)).json() as Boot).book
  console.log('latest',end.inquiries[0].versions.at(-1)?.verdict,'volume',end.inquiries[0].versions.at(-1)?.volume)
  assert.equal(end.inquiries[0].versions.at(-1)?.volume,4400)
  assert.equal(end.actions[0].status,'open')
  assert.equal(end.interviews[0].lines.filter(l=>l.speaker==='company'&&l.clip).length,0)
  const clips=end.interviews[0].lines.filter(l=>l.speaker==='officer'&&l.clip)
  console.log('generated clips',clips.length)
  assert.ok(clips.length>=2)
  const clip=await page.request.get(base+'/api/clip?book='+book.id+'&clip='+clips[0].clip)
  assert.equal(clip.status(),200)
  assert.equal((await clip.body()).subarray(0,4).toString(),'RIFF')
  assert.deepEqual(errors,[])
}finally{await browser.close()}
