import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {scene} from '../tools/scene.ts'
import type {Boot} from '../shared/types.ts'
import {outreach} from '../shared/outreach.ts'
import {assess} from '../shared/analysis.ts'
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT??'12425')
const mobile=process.argv.includes('mobile'),cloud=process.argv.includes('cloud')
const width=mobile?390:1366,height=mobile?844:768
const folder='tmp/visits'+(mobile?'-mobile':'')
mkdirSync(folder,{recursive:true})
const browser=await chromium.launch()
try{
  const errors:string[]=[]
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,locale:'zh-CN'})
  page.setDefaultTimeout(8700)
  page.on('pageerror',e=>errors.push(e.message.slice(0,160)))
  const click=(name:string,exact=true)=>page.getByRole('button',{name,exact}).first().click()
  const snap=async(name:string,n=580)=>{
    await page.waitForTimeout(n)
    const dims=await page.evaluate(()=>({
      y:Math.round(window.scrollY),w:document.documentElement.scrollWidth-innerWidth,
      footer:Math.round(document.querySelector('.visit-footer')?.getBoundingClientRect().bottom??0)
    }))
    console.log(name,dims)
    await page.screenshot({path:folder+'/'+name+'.png'})
    assert.equal(dims.w,0)
  }
  let id=''
  async function load(mode='after',sid='pack'){
    const b=await scene(page.request,mode,base)
    id=b.id
    if(!cloud)await page.request.post(base+'/api/change',{data:{book:id,rev:b.rev,command:{type:'profile',owner:b.owner,model:'local'}}})
    if(!page.url().startsWith(base))await page.goto(base)
    await page.evaluate(id=>localStorage.setItem('mz-current',id),b.id)
    console.log('list',outreach(assess(b,sid)).map(x=>x.o.id))
    await page.goto(base+'/?test='+id.slice(0,6)+'#cases/'+sid+'-case')
    await page.locator('.detail-page').waitFor()
    await page.evaluate(()=>document.fonts.ready)
    await page.waitForTimeout(600)
    await click('对接线索')
    return b
  }
  await load('before')
  await snap('buyer')
  assert.match(await page.locator('.opening p').innerText(),/2,400/)
  await click('查依据')
  await snap('proof',360)
  await page.keyboard.press('Escape')
  await click('下一位联系人')
  await snap('lead')
  await click('带回',false)
  assert.match(await page.locator('.after-visit').innerText(),/投产/)
  await click('上一位联系人')
  await click('交办核查')
  assert.match(await page.getByLabel('具体安排与验收方式').inputValue(),/2,400/)
  await click('取消')
  await load('after')
  await snap('provider')
  assert.match(await page.locator('.opening p').innerText(),/36.*小时/)
  assert.match(await page.locator('.visit-index').innerText(),/江城彩印[\s\S]*暂缓/)
  await click('楚东新材',false)
  await snap('partner',850)
  await click('江城彩印',false)
  await snap('project',780)
  assert.match(await page.locator('.visit-sheet').innerText(),/4,285/)
  await click('看试算')
  await page.locator('.claim-calc').waitFor()
  assert.match(await page.locator('.claim-calc').innerText(),/4,285.71/)
  await page.keyboard.press('Escape')
  await click('仅核对分期条件')
  assert.match(await page.getByLabel('具体安排与验收方式').inputValue(),/重新测算/)
  await click('加入行动簿')
  await page.locator('.task-detail').waitFor()
  const copy=(await(await page.request.get(base+'/api/state?book='+id)).json() as Boot).book
  assert.equal(copy.actions.at(-1)?.kind,'verify')
  assert.equal(copy.actions[0].status,'withdrawn')
  await load('before','cold')
  await snap('park')
  assert.match(await page.locator('.opening p').innerText(),/550/)
  await click('下一位联系人')
  await snap('cold')
  await load('before','tool')
  await snap('tool')
  await page.getByRole('link',{name:'今日'}).first().click()
  await page.locator('.home').waitFor()
  const input=page.locator('.home-ask input')
  await input.fill('五轴加工项目去哪里找？优先和谁谈什么？')
  await input.press('Enter')
  await page.locator('.turn-text').first().waitFor({timeout:41000})
  const result=await page.locator('.turn-text').first().innerText()
  console.log('contact',await page.locator('.turn-by').first().innerText(),result.slice(0,195))
  await snap('asked')
  assert.match(result,/云岑精工|杨总/)
  await page.locator('.outreach-lead').first().click()
  await snap('from-answer')
  assert.match(await page.locator('.visit-sheet').innerText(),/云岑精工/)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
