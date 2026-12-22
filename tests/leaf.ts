import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import type {Boot} from '../shared/types.ts'
const mobile=process.argv.includes('mobile')
const root='tmp/leaf'+(mobile?'-phone':'')
mkdirSync(root,{recursive:true})
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT??12425)
const browser=await chromium.launch()
try{
  const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:880},locale:'zh-CN'})
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message.slice(0,150)))
  const {book}=await (await page.request.post(base+'/api/new',{data:{demo:true,area:'云梦县',name:'整理手记',owner:'罗青'}})).json() as Boot
  await page.addInitScript(k=>localStorage.setItem('mz-current',k),book.id)
  page.setDefaultTimeout(6500)
  await page.goto(base+'/#files/hechuan')
  const click=(name:string)=>page.getByRole('button',{name}).first().click()
  const snap=async(path:string)=>{await page.waitForTimeout(400); await page.screenshot({path:root+'/'+path+'.png'});assert.equal(await page.locator('[role=dialog]').last().evaluate(el=>el.scrollWidth<=el.clientWidth+2),true,path)}
  await click('整理资料')
  await click('填入演练笔记')
  if(await page.locator('.model-toggle').count())await click('DeepSeek 摘录')
  await snap('note')
  await click('提取记录')
  await page.locator('.candidate').first().waitFor()
  await snap('list')
  assert.equal(await page.locator('.candidate input:checked').count(),4)
  await page.locator('.leaf-ink').filter({hasText:'600'}).click()
  await snap('review')
  await page.locator('.candidate-body input[type=number]').first().fill('580')
  await click('收起')
  await snap('edit')
  assert.equal(await page.locator('.leaf-ink.adjusted').innerText(),'600 吨')
  await click('确认入库')
  await page.locator('.change-card,.studio').waitFor()
  const {book:next}=await (await page.request.get(base+'/api/state?book='+book.id)).json() as Boot
  const fact=next.facts.findLast(f=>f.metric==='open'&&f.org==='hechuan')!
  assert.equal(fact.value,580);assert.equal(fact.correction?.prior,600);assert.ok(fact.quote.includes('600 吨'))
  assert.equal(next.inquiries[0].versions.at(-1)!.volume,2980)
  await page.getByRole('button',{name:'关闭',exact:true}).last().click()
  await page.locator('.fact-row').filter({hasText:'年可转单量'}).first().click()
  await snap('saved')
  assert.deepEqual(errors,[])
  console.log('saved',fact.correction?.prior,'→',fact.value,next.inquiries[0].versions.at(-1)!.title)
}finally{await browser.close()}
