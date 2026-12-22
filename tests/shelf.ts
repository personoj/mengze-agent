import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import type {Boot} from '../shared/types.ts'

const portable=process.argv[2]?.includes('梦泽')?resolve(process.argv[2],'应用资源'):undefined
const port=portable?Number(process.env.MENGZE_PORT||12435):12425
if(portable)assert(port>12425&&port<12500)
const base='http://127.0.0.1:'+port
const temp=await fetch(base+'/api/health',{signal:AbortSignal.timeout(450)}).then(x=>x.ok).catch(()=>false)
if(portable)assert(!temp,'需要独立测试端口')
const service=portable?spawn(join(portable,'node.exe'),['--disable-warning=ExperimentalWarning','server/index.ts','--desktop'],
  {cwd:portable,env:{...process.env,MENGZE_PORT:String(port),MENGZE_TEST:'1',MENGZE_OFFLINE:'1'},stdio:['pipe','ignore','inherit'],windowsHide:true}):undefined
const mobile=process.argv.includes('mobile')
const browser=await chromium.launch()
const dir=resolve('tmp',mobile?'archive-touch':'archive-check')
mkdirSync(dir,{recursive:true})
try{
  if(service)for(let t=0;t<50;t++){
    if(await fetch(base+'/api/health',{signal:AbortSignal.timeout(320)}).then(x=>x.ok).catch(()=>false))break
    await delay(120)
  }
  const p=await browser.newPage({viewport:mobile?{width:360,height:740}:{width:1366,height:768},hasTouch:mobile,locale:'zh-CN',timezoneId:'Asia/Shanghai'})
  p.setDefaultTimeout(5800)
  const issues:string[]=[]
  p.on('pageerror',e=>issues.push(e.message.slice(0,126)))
  const scope=p.getByRole('dialog')
  const read=async()=>await(await p.request.get(base+'/api/state?book='+await p.evaluate(()=>localStorage.getItem('mz-current')??''))).json() as Boot
  const click=(name:string)=>scope.getByRole('button',{name,exact:true}).click()
  const fill=(label:string,value:string)=>scope.getByLabel(label,{exact:true}).fill(value)
  const open=async()=>{
    await p.locator('.switcher').click()
    await p.locator('.archive .shelf-stage').waitFor()
  }
  const snap=async(file:string)=>{
    await p.evaluate(()=>document.fonts.ready)
    await p.waitForTimeout(585)
    await p.screenshot({path:join(dir,file+'.png')})
    const dif=await p.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,...[...document.querySelectorAll<HTMLElement>('.sheet,.sheet-body')].map(el=>el.scrollWidth-el.clientWidth)])
    assert.equal(Math.max(...dif),0,file+' 页面横向溢出')
  }
  await p.goto(base)
  await open()
  const {book:old,books}=await read()
  console.log('进入时档案',books.length)
  if(portable)assert.equal(books.length,1)
  await snap('01-first')
  await click('新建地区')
  await fill('地区','云溪县')
  await fill('档案名称','云溪 · 纺织服装')
  await fill('当前经办人','沈芮')
  await snap('02-create')
  await click('下一步')
  await snap('03-choice')
  await click('自定义')
  await fill('产业名称','纺织服装')
  await snap('04-cloth')
  await click('返回')
  if(!mobile)await p.setViewportSize({width:390,height:844})
  await snap('05-newphone')
  await click('下一步')
  await snap('06-clothphone')
  assert.equal(await scope.getByLabel('产业名称',{exact:true}).inputValue(),'纺织服装')
  await fill('拟招产线或项目','智能裁剪线')
  await fill('统一产能单位','件')
  await fill('需要跟踪的环节','裁剪')
  await fill('本地技改路径','分段裁剪台')
  await fill('共享服务路径','联单裁剪')
  await click('创建并切换')
  await scope.waitFor({state:'hidden'})
  await open()
  await snap('07-changedphone')
  const {book:other}=await read()
  assert.notEqual(old.id,other.id)
  assert.equal(other.owner,'沈芮')
  assert.equal(other.facts.length,0)
  assert.equal(other.sectors[0].unit,'件')
  assert(!other.demo)
  if(!mobile)await p.setViewportSize({width:1440,height:900})
  await snap('08-local')
  await click('新开演练')
  await scope.waitFor({state:'hidden'})
  const {book:demo}=await read()
  assert(demo.demo&&demo.interviews.length===0&&demo.owner===other.owner)
  assert(![old.id,other.id].includes(demo.id))
  await open()
  await snap('09-recent')
  if(portable){
    for(let n=0;n<2;n++){
      await click('新开演练')
      await scope.waitFor({state:'hidden'})
      await open()
    }
  }
  await scope.getByRole('textbox',{name:'查找地区档案'}).fill('纺织服装')
  await snap('10-find')
  await scope.locator('.shelf-option').filter({hasText:other.name}).first().click()
  await scope.waitFor({state:'hidden'})
  await p.reload()
  await p.locator('.home').waitFor()
  assert.equal((await read()).book.id,other.id)
  await open()
  await p.setViewportSize({width:360,height:740})
  await snap('11-shelfphone')
  assert.deepEqual(issues,[])
  console.log('通过 · 新建、自定义、回退、另开演练、检索切换、刷新复原、窄屏')
}catch(e){
  await browser.contexts()[0]?.pages()[0]?.screenshot({path:join(dir,'failed.png')})
  throw e
}finally{
  await browser.close()
  if(service&&service.exitCode==null){const finish=once(service,'exit');service.stdin.end('close\n');await finish}
}
