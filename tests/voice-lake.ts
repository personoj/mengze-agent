import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import type { Boot } from '../shared/types.ts'

const base='http://127.0.0.1:'+(process.env.MENGZE_PORT??12425)
const density=Number(process.argv[2]||1)
const local=process.argv[3]==='local'
const dir='tmp/lake-'+(local?'local':'live')+'-'+density
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch()
try {
 const page=await browser.newPage({viewport:{width:1366,height:768},deviceScaleFactor:density,locale:'zh-CN'})
 const {book}=await (await page.request.post(base+'/api/new',{data:{area:'云梦县',demo:true,owner:'林知衡',name:'语音同步检验'}})).json() as Boot
 if(local)await page.request.post(base+'/api/change',{data:{book:book.id,rev:book.rev,command:{type:'profile',owner:'林知衡',model:'local'}}})
 await page.addInitScript(k=>localStorage.setItem('mz-current',k),book.id)
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message.slice(0,120)))
 await page.goto(base)
 await page.getByRole('button',{name:'回访禾川食品'}).click()
 const started=Date.now()
 const dialog=page.locator('.call-box')
 let i=0
 const snap=async(name:string)=>{
   console.log('time',Date.now()-started,(await page.locator('.voice-text').allTextContents()).at(-1),await page.locator('.call-end').textContent())
   await dialog.screenshot({path:dir+'/'+String(++i)+name+'.png'})
 }
 await page.waitForTimeout(2100)
 await snap('opening')
 await page.locator('.utterance.company').first().waitFor({timeout:22000})
 await page.waitForTimeout(1200)
 await snap('answer')
 await page.waitForTimeout(1400)
 await snap('number')
 await page.locator('.found-notes').first().waitFor({timeout:14000})
 await snap('caught')
 await page.locator('.utterance.company').nth(1).waitFor({timeout:26000})
 await page.waitForTimeout(2150)
 await snap('follow')
 await page.locator('.call-end:enabled').waitFor({timeout:18000})
 await snap('exit')
 assert.equal(await page.locator('.company').count(),2)
 assert.match(await page.locator('.found-notes').innerText(),/600/)
 assert.deepEqual(errors,[])
 console.log('verified',dir)
}finally{await browser.close()}
