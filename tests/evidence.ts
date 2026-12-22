import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import type { Book, Boot } from '../shared/types.ts'
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT??'12425')
const browser=await chromium.launch()
mkdirSync('tmp/evidence',{recursive:true})
try{
  const page=await browser.newPage({viewport:{width:1366,height:820},locale:'zh-CN'})
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message.slice(0,160)))
  const {book}=await (await page.request.post(base+'/api/new',{data:{demo:true,area:'云梦县',name:'核对证据',owner:'林知衡'}})).json() as Boot
  const current=async()=> (await (await page.request.get(base+'/api/state?book='+book.id)).json() as Boot).book
  await page.addInitScript(k=>localStorage.setItem('mz-current',k),book.id)
  page.setDefaultTimeout(7000)
  await page.goto(base+'/#files/hechuan')
  const click=(txt:string)=>page.getByRole('button',{name:txt}).first().click()
  const snap=async(n:string)=>{await page.waitForTimeout(450);await page.screenshot({path:'tmp/evidence/'+n+'.png'})}
  await click('整理资料')
  await click('填入演练笔记')
  await click('提取记录')
  await page.locator('.candidate').first().waitFor({timeout:24000})
  console.log('intake',await page.locator('.sheet-sub').innerText(),await page.locator('.candidate>label').allTextContents())
  await snap('intake')
  await click('确认入库')
  await page.locator('.change-card,.studio').waitFor()
  assert.equal((await current()).inquiries[0].versions.at(-1)?.load,50)
  await page.getByRole('button',{name:'关闭',exact:true}).last().click()
  await page.locator('.fact-row').filter({hasText:'年可转单量'}).first().click()
  await click('核实或更正')
  const amount=page.locator('.write-form input[type=number]').first()
  await amount.fill('500')
  await page.locator('.write-form textarea').first().fill('另一份采购表仅列 500 吨，按相同年度。')
  await page.getByText('保留不同说法',{exact:false}).first().click()
  await snap('conflict')
  await click('确认入库')
  await page.locator('.change-card,.studio').waitFor()
  const state=await current()
  const q=state.inquiries[0]
  console.log('after conflict',q.versions.at(-1)?.title)
  assert.equal(q.versions.at(-1)?.verdict,'check')
  await page.getByRole('button',{name:'关闭',exact:true}).last().click()
  await page.locator('.gap-prompt').first().waitFor()
  await snap('two')
  await page.locator('.fact-row').filter({hasText:'年可转单量'}).first().click()
  await click('核实或更正')
  await amount.fill('580')
  await page.locator('.write-form textarea').first().fill('采购对账后，按同类订单逐项核实，可转 580 吨。')
  await page.getByLabel('核实程度').selectOption('verified')
  await click('确认入库')
  await page.locator('.change-card,.studio').waitFor()
  const result=await current()
  const proof=result.facts.findLast(f=>f.metric==='open'&&f.org==='hechuan')!
  assert.equal(proof.replaces.length,2)
  assert.equal(result.inquiries[0].versions.at(-1)?.volume,2980)
  assert.deepEqual(result.inquiries.slice(1),book.inquiries.slice(1))
  await page.reload()
  await page.locator('.fact-row').filter({hasText:'580吨'}).first().click()
  await snap('proof')
  assert.deepEqual(errors,[])
  console.log('passed: 580 current, two prior sources, other industries unchanged')
}finally{await browser.close()}
