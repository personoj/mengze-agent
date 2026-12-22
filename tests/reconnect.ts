import {chromium} from 'playwright'
import {strict as assert} from 'node:assert'
import {readFileSync,mkdirSync} from 'node:fs'
import {scene} from '../tools/scene.ts'
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT||'12425')
const stalled=process.argv.includes('stalled')
const early=process.argv.includes('early')
const mid=early||stalled||process.argv.includes('mid')
const cloud=process.argv.includes('cloud')
const label='retry-'+(stalled?'stalled'+(process.argv.includes('click')?'-click':''):early?'early':mid?'drop':cloud?'live':'lost')
mkdirSync('tmp/'+label,{recursive:true})
const browser=await chromium.launch()
try{
 const page=await browser.newPage({viewport:{width:1366,height:768},locale:'zh-CN'})
 const b=await scene(page.request,'before',base)
 await page.addInitScript(id=>localStorage.setItem('mz-current',id),b.id)
 let count=0
 const lost:number[]=[],errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message.slice(0,90)))
 await page.routeWebSocket('**/api/voice',ws=>{
   const n=++count
   if(!mid&&cloud&&n>2){ws.connectToServer();return}
   ws.onMessage(data=>{
      if(typeof data!=='string')return
      const r=JSON.parse(data)
      if(r.type==='start'){
        if(mid&&!r.guide){ws.send('{"type":"ready"}');return}
        lost.push(n)
        ws.send('{"type":"offline"}')
        return
      }
      if(mid&&r.type==='say'){
        ws.send('{"type":"begin"}')
        if(stalled)return
        ws.send(JSON.stringify({type:'delta',text:'能转九千吨，后半句没有说完'}))
        ws.send(readFileSync('public/audio/say0.wav').subarray(44,48044))
        setTimeout(()=>{lost.push(n);ws.send('{"type":"offline"}')},early?630:2040)
      }
   })
 })
 const click=async(name:string)=>page.getByRole('button',{name}).first().click({timeout:4500})
 await page.goto(base)
 await click('回访禾川食品')
 if(stalled){
   await page.locator('.switch-offline').waitFor({timeout:19000})
   await page.screenshot({path:'tmp/'+label+'/silent.png'})
   if(process.argv.includes('click'))await page.locator('.switch-offline').click()
 }
 await page.locator('.utterance.company:not(.cut)').nth(1).waitFor({timeout:45000})
 await page.locator('.call-end:enabled').waitFor({timeout:15000})
 const texts=await page.locator('.voice-text').allTextContents()
 const notes=await page.locator('.found-notes').textContent()
 console.log(label,{count,lost,lines:texts.length,notes})
 await page.screenshot({path:'tmp/'+label+'/talk.png'})
 const live=await page.locator('.voice-by span:last-child').allTextContents()
 console.log(live)
 assert.equal(await page.locator('.utterance.officer').count(),2)
 assert.equal(await page.locator('.utterance.company.cut').count(),mid&&!early&&!stalled?1:0)
 assert.match(notes!,/600.*1,800.*21.*7/)
 assert.doesNotMatch(notes!,/9,000/)
 if(cloud)assert.deepEqual(live,['实时生成','实时生成','实时生成','实时生成'])
 else assert.equal(live.filter(x=>x==='演练录音').length,4)
 assert.ok(count>=(mid?3:4))
 await click('结束并核对')
 assert.equal(await page.getByLabel('年可转单量',{exact:true}).inputValue(),'600')
 assert.equal(await page.getByLabel('客户锁定量',{exact:true}).inputValue(),'1800')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
