import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const browser=await chromium.launch(process.env.MZ_BROWSER?{channel:process.env.MZ_BROWSER}:{})
try{
 const root=process.argv[2]
 const base='http://127.0.0.1:'+(process.env.MENGZE_PORT??(root?'12424':'12425'))
 const filename=resolve(root??'tmp',root?'打开之前.html':'test-link.html')
 if(!root)writeFileSync(filename,'<!doctype html><title>本机启动</title><meta name="referrer" content="no-referrer"><a class="launch" target="_blank" rel="noopener" href="'+base+'/">打开梦泽</a>')
 const page=await browser.newPage({viewport:{width:1366,height:768},locale:'zh-CN'})
 page.setDefaultTimeout(6500)
 await page.goto(pathToFileURL(filename).href)
 const [app]=await Promise.all([page.waitForEvent('popup'),page.locator('a.launch').click()])
 await app.waitForLoadState()
 console.log('从手册进入',app.url()===base+'/',await app.title())
 if(!await app.locator('.app').count())console.log((await app.locator('body').innerText()).slice(0,60))
 await app.locator('.home').waitFor({timeout:5600})
 await app.evaluate(()=>document.fonts.ready)
 await app.waitForTimeout(880)
 await app.screenshot({path:resolve('tmp','entry-'+(process.env.MZ_BROWSER??'chromium')+'.png')})
 assert.match(await app.locator('.hero h1').innerText(),/软包装线|约谈|先核这笔订单/)
 assert.equal(await app.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0)
 console.log('初始页面可用')
}finally{await browser.close()}
