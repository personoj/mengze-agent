import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import type { Boot } from '../shared/types.ts'
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT??'12425')
mkdirSync('tmp/consult',{recursive:true})
const browser=await chromium.launch()
try{
  const ctx=await browser.newContext({viewport:{width:1366,height:830},locale:'zh-CN'})
  const page=await ctx.newPage()
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message.slice(0,120)))
  const r=await page.request.post(base+'/api/new',{data:{demo:true,area:'云梦县',name:'验收 · 新任务',owner:'严明'}})
  const data=await r.json() as Boot
  await page.addInitScript(k=>localStorage.setItem('mz-current',k),data.book.id)
  await page.goto(base)
  page.setDefaultTimeout(6500)
  const check=async(index:string,text:string)=>{
    const area=page.locator('.ask-bar input')
    await area.fill(text)
    await area.press('Enter')
    await page.getByRole('dialog').waitFor({state:'hidden',timeout:36000})
    await page.locator('.turn-text').first().waitFor()
    const answer=await page.locator('.turn-text').first().innerText()
    console.log(index,await page.locator('.turn-by').first().innerText(),answer.slice(0,175))
    await page.waitForTimeout(900)
    await page.screenshot({path:'tmp/consult/'+index+'.png'})
    return answer
  }
  const t=await check('cold','园区能接住长澜冷链吗？')
  assert.match(t,/550/)
  await check('power','如果项目用电只需要700kVA，现在可以谈了吗？')
  await page.locator('.tool-trail summary').first().click()
  await page.locator('.tool-steps').waitFor()
  await page.getByRole('link',{name:'今日'}).click()
  await check('assumption','如果禾川食品只能转600吨，还应该再引一条包装线吗？')
  await page.getByRole('link',{name:'今日'}).click()
  const area=page.locator('.home-ask input')
  await area.fill('人形机器人产业适合在本地建厂吗？')
  await area.press('Enter')
  await page.locator('.problem').waitFor({timeout:32000})
  console.log('unmatched',await page.locator('.problem').innerText())
  const db=(await (await page.request.get(base+'/api/state?book='+data.book.id)).json() as Boot).book
  assert.equal(db.inquiries[0].versions[0].load,80)
  assert.equal(db.facts.length,data.book.facts.length)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
