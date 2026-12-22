import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {scene} from '../tools/scene.ts'
import type {Boot} from '../shared/types.ts'
import {assess,diagnose,priority} from '../shared/analysis.ts'
import {cut,director,rig,shoot} from '../tools/camera.ts'
const mobile=process.argv.includes('mobile'),cloud=process.argv.includes('cloud'),movie=process.argv.includes('movie')
const label=process.argv[2]||'truck'
const style=process.argv[3]||'early'
const dir='tmp/film-'+label
const base='http://127.0.0.1:'+(process.env.MENGZE_PORT??'12425')
mkdirSync(dir,{recursive:true})
const width=mobile?390:1366,height=mobile?844:768
const browser=await chromium.launch()
try{
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:process.argv.includes('hi')?2:1,locale:'zh-CN',timezoneId:'Asia/Shanghai'})
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message.slice(0,160)))
 page.setDefaultTimeout(8500)
 if(movie)await rig(page)
 const {hold}=director(page),d=director(page)
 const b=await scene(page.request,'trial',base)
 if(process.argv.includes('local'))await page.request.post(base+'/api/change',{data:{book:b.id,rev:b.rev,command:{type:'profile',owner:b.owner,model:'local'}}})
 const state=async()=>(await(await page.request.get(base+'/api/state?book='+b.id)).json() as Boot).book
 await page.addInitScript(id=>localStorage.setItem('mz-current',id),b.id)
 const click=async(name:string,exact=true)=>{
   if(movie)return d.click(name,exact,175,345)
   const overlay=page.getByRole('dialog')
   const scope=await overlay.count()?overlay:page
   await scope.getByRole('button',{name,exact}).first().click()
 }
 const snap=async(n:string,t=770)=>{
   await hold(t)
   await page.screenshot({path:dir+'/'+n+'.png'})
   const dims=await page.evaluate(()=>{
     const el=document.querySelector('.order-central')
     return [document.documentElement.scrollWidth-innerWidth,el?el.scrollWidth-el.clientWidth:0,el?el.scrollHeight-el.clientHeight:0]
   })
   assert.equal(dims[0]+dims[1],0,n)
   console.log(label,n,dims[2])
 }
 const close=()=>page.keyboard.press('Escape')
 await page.goto(base+'/#insight/pack/pack-case')
 await click('安排首单核查')
 await click('加入行动簿')
 await click('核对首笔采购')
 await click('调入演练采购单')
 await click('确认凭证并复盘')
 await page.locator('.order-animation').waitFor()
 const start=await state()
 assert.equal(assess(start,'pack').purchase?.n,60)
 await click('跟踪复购与交付')
 await click('加入行动簿')
 await click('核对采购与签收')
 await page.locator('.order-review').waitFor()
 const rec=movie?await shoot(page,dir,width,height):null
 try{
  await snap('ready')
  await rec?.note('签收单')
  await click('旺季如约');await snap('a',1720)
  await rec?.note('拖动车头')
  const svg=page.locator('.order-stage .freight-scene svg[role=slider]')
  const r=(await svg.boundingBox())!
  const move=async(day:number,t:number)=>d.move(r.x+(226+559*day/20-29)*r.width/840,r.y+.63*r.height,t)
  await move(9,460)
  await page.mouse.down()
  await move(10,308)
  await snap('b',360)
  await move(16,764)
  await page.mouse.up()
  await snap('c',320)
  assert.match(await page.locator('.scene-caption h2').innerText(),/晚了 6 天/)
  assert.equal(await page.getByLabel('实际签收（天）').inputValue(),'16')
  assert.equal(assess(await state(),'pack').purchase?.orders?.count,1)
  if(style!=='late')await click(style==='zero'?'暂无新单':'旺季如约')
  if(style==='ordinary')await click('常规')
  if(style==='zero')await snap('none')
  if(style==='early')await snap('good',1850)
  await rec?.note('确认后复盘')
  await click('确认记录并复盘')
  await page.locator('.order-review').waitFor({state:'detached'})
  await snap('result',2440)
 }finally{await rec?.close()}
 if(rec)cut(dir,dir+'/实录.mp4',0,Infinity,width)
 await page.reload()
 await page.waitForSelector('.order-animation')
 const after=await state(),a=assess(after,'pack'),o=a.purchase!.orders!
 assert.equal(o.sum,style==='zero'?60:150)
 assert.equal(o.count,style==='zero'?1:2)
 assert.equal(o.stage,style==='early'?'stayed':style==='late'?'late':style==='zero'?'none':'ordinary')
 assert.equal(priority(a).rank,style==='late'||style==='zero'?5:1)
 assert.equal(a.rows.find(x=>x.org.id==='hechuan')?.amount,600)
 assert.equal(a.load,50)
 assert.equal(a.impact?.goal,7)
 assert.deepEqual(start.inquiries,after.inquiries)
 console.log('assessment',diagnose(a).action,'amount',o.amount,'late by',o.gap,'next',o.who.name)
 await click('2 份核查记录')
 assert.match(await page.locator('.order-books').innerText(),/MZ-062/)
 await snap('ledger')
 await close()
 await click('交给下一位经办人',false)
 await snap('memo')
 await click('按过程回看')
 await page.locator('.t-consignment').first().waitFor()
 await snap('chronicle')
 await click('关闭事项回看')
 await page.locator('.passage-sources summary').click()
 assert.match(await page.locator('.passage-body').innerText(),/MZ-062/)
 await page.locator('.passage-sources summary').click()
 assert.match(await page.locator('.passage-body').innerText(),style==='zero'?/60 吨/:/150 吨/)
 await close()
 await page.locator('.county-badge').click()
 await snap('county')
 await close()
 await page.getByRole('link',{name:'今日'}).first().click()
 await page.locator('.home').waitFor()
 await snap('today')
 assert.match(await page.locator('.home').innerText(),style==='zero'?/60 吨/:/150 吨/)
 if(cloud||process.argv.includes('local')){
  const field=page.locator('.home-ask input')
  await field.fill('禾川食品已经在本地下了 150 吨，为什么还不招这条软包装线？算清这两笔采购和原来可转单量的关系。')
  await field.press('Enter')
  await page.locator('.turn-text').first().waitFor({timeout:42000})
  await snap('answer')
  const text=await page.locator('.turn-text').first().innerText()
  console.log(await page.locator('.turn-by').first().innerText(),text.slice(0,510))
  assert.match(text,/50%/)
  assert.match(text,/150/)
  const proof=page.locator('.turn-text .cited-number').filter({hasText:/150/}).first()
  await proof.click()
  assert.match(await page.locator('.claim-calc').innerText(),/60.*90.*150/)
  await snap('receipts-proof')
  await close()
  await click('看试单和采购')
  await click('交给下一位经办人',false)
  await click('按过程回看')
  await page.locator('.t-consignment').first().waitFor()
  assert.equal(await page.locator('.moment.t-call').count(),1)
  assert.equal(await page.locator('.moment.t-plan').count(),1)
  await snap('from-followup')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
