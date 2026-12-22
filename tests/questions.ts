import {chromium} from 'playwright'
import {strict as assert} from 'node:assert'
import {mkdir} from 'node:fs/promises'
import {scene} from '../tools/scene.ts'
import {starters,countyQuestion} from '../shared/questions.ts'
import {localPlan} from '../shared/agent.ts'
import type {Book,Boot} from '../shared/types.ts'

const base='http://127.0.0.1:'+(process.env.MENGZE_PORT??'12425')
const mobile=process.argv.includes('mobile'),cloud=process.argv.includes('cloud')
const view=mobile?{width:390,height:844}:{width:1366,height:768}
const folder='tmp/questions-'+(mobile?'phone':'desk')+(cloud?'-live':'')
const browser=await chromium.launch()
await mkdir(folder,{recursive:true})
const errors:string[]=[]
const page=await browser.newPage({viewport:view,deviceScaleFactor:1,locale:'zh-CN',hasTouch:mobile})
page.setDefaultTimeout(7000)
page.on('pageerror',e=>errors.push(e.message.slice(0,180)))
let seq=0
async function load(mode:string){
  const b=await scene(page.request,mode,base)
  if(!cloud)await page.request.post(base+'/api/change',{data:{book:b.id,rev:b.rev,command:{type:'profile',owner:b.owner,model:'local'}}})
  if(!page.url().startsWith(base)){await page.goto(base);await page.locator('.app').waitFor()}
  await page.evaluate(id=>localStorage.setItem('mz-current',id),b.id)
  await page.goto(base+'/?load='+(seq++)+'#today')
  await page.locator('.home-ask').waitFor()
  assert.equal(await page.evaluate(()=>localStorage.getItem('mz-current')),b.id)
  return b
}
const input=page.locator('.home-ask input'),tray=page.locator('.starter-tray')
const snap=async(name:string,n=500)=>{
  await page.waitForTimeout(n)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await page.screenshot({path:folder+'/'+name+'.png'})
}
async function send(b:Book,intent:string){
  const starter=starters(b).find(x=>x.intent===intent)
  const question=intent==='compare'?countyQuestion:starter!.question
  const match=localPlan(b,question)
  assert.equal(match.plan.intent,intent)
  assert.ok(!match.unmatched)
  const target=starter?tray.getByRole('button',{name:question,exact:true}):tray.locator('.ask-county')
  if(mobile)await target.tap()
  else await target.click()
  await page.waitForURL(/#cases\//,{timeout:cloud?51000:11000})
  await page.locator('.turn-text').first().waitFor()
  await snap(intent,1100)
  const fresh=await page.request.get(base+'/api/state?book='+b.id)
  const saved=((await fresh.json()) as Boot).book.inquiries.at(-1)!
  console.log(intent,saved.plan.intent,saved.sid,saved.turns.at(-1)?.model,saved.turns.at(-1)?.answer.slice(0,115))
  assert.equal(saved.plan.intent,intent)
  assert.equal(saved.turns.at(-1)?.q,question)
  if(starter)assert.equal(saved.sid,starter.s.id)
}
try{
  const b=await load('before')
  await page.keyboard.press('/')
  await tray.waitFor()
  await snap('open')
  const pick=starters(b)[1]
  await tray.locator('.starter-edit').nth(1).click()
  assert.equal(await input.inputValue(),pick.question)
  await input.fill('')
  await tray.waitFor()
  await page.keyboard.press('ArrowDown')
  assert.ok(await tray.locator('.ask-county').evaluate(node=>node===document.activeElement))
  await page.keyboard.press('ArrowDown')
  assert.ok(await tray.locator('.ask-study').evaluate(node=>node===document.activeElement))
  await page.keyboard.press('ArrowDown')
  assert.ok(await tray.locator('.starter-send').first().evaluate(node=>node===document.activeElement))
  await page.keyboard.press('Escape')
  await tray.waitFor({state:'hidden'})
  await input.click()
  await tray.waitFor()
  await page.locator('.hero h1').click()
  await tray.waitFor({state:'hidden'})
  await input.click()
  if(!process.argv.includes('short'))await send(b,'verify')
  const after=await load('after')
  await input.click()
  await send(after,'path')
  await page.getByRole('button',{name:/推演本地技改/}).click()
  await page.locator('.time-detail .model-upgrade').waitFor()
  await snap('from-path',850)
  const visible=await page.locator('.horizon').evaluate(el=>{const box=el.getBoundingClientRect();return box.y<innerHeight&&box.bottom>0})
  assert.ok(visible)
  for(const stage of ['before','after','trial']){
    const s=await load(stage)
    await input.click()
    await snap(stage)
    await send(s,'compare')
    if(cloud)break
  }
  assert.deepEqual(errors,[])
} catch(e){
  console.log(errors)
  await page.screenshot({path:folder+'/error.png'})
  throw e
} finally{await browser.close()}
