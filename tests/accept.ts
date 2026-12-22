/** Exercise the built, extracted portable package against a private database.
 * Run from the source tree. No connection is made to a running user session. */
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {resolve,join} from 'node:path'
import {mkdirSync,writeFileSync,existsSync} from 'node:fs'
import {setTimeout as pause} from 'node:timers/promises'
import assert from 'node:assert/strict'

assert(process.argv[2]&&process.argv[2].includes('梦泽'))
const root=resolve(process.argv[2],'应用资源')
assert(existsSync(join(root,'node.exe')))
const port=Number(process.env.MENGZE_PORT??12440)
assert(port>12425&&port<12500)
const base='http://127.0.0.1:'+port
const selected=process.argv.slice(3)
const routines=selected.length?selected:[
 'hinge','evidence','blank','caliper','caliper 390 844','questions','questions mobile','outreach','outreach mobile',
 'memory','passage','leaf','why 1366 768','council field-check','shift','utility phone','desk','freight truck-late late local',
 'directions','extra','extra phone calc','transfer cold mobile','transfer tool','relay sealed-check small','answer answer-check mobile partial',
]
const env={...process.env,MENGZE_TEST:'1',MENGZE_PORT:String(port),MENGZE_OFFLINE:process.env.MENGZE_OFFLINE??'1'}
const probe=async()=>fetch(base+'/api/health',{signal:AbortSignal.timeout(420)}).then(r=>r.ok).catch(()=>false)
assert(!await probe(),'测试端口被占用，请选择另一个测试端口')
const app=spawn(join(root,'node.exe'),['--disable-warning=ExperimentalWarning','server/index.ts','--desktop'],{cwd:root,windowsHide:true,env,stdio:['pipe','ignore','ignore']})
const directory=resolve('tmp','accept-'+port)
mkdirSync(directory,{recursive:true})
const status:Array<{test:string,passed:boolean,seconds:number}>=[]
try{
 for(let n=0;n<60;n++){if(await probe())break;await pause(160)}
 assert(await probe(),'程序没有在测试端口启动')
 for(const test of routines){
   const [item,...args]=test.split(' ')
   assert(/^[a-z0-9-]+$/.test(item)&&args.every(v=>/^[a-z0-9-]+$/.test(v)))
   assert(!['restart','shelf','accept','launch-link','exhibit'].includes(item))
   const script=resolve('tests',item+'.ts')
   assert(existsSync(script))
   const start=Date.now()
   const child=spawn(process.execPath,['--disable-warning=ExperimentalWarning',script,...args],{windowsHide:true,env,stdio:['ignore','pipe','pipe'],timeout:210000})
   let messages=''
   child.stderr.on('data',d=>{messages=(messages+d.toString()).slice(-2500)})
   child.stdout.on('data',()=>{})
   const [code]=await once(child,'exit')
   const seconds=Math.round((Date.now()-start)/100)/10
   const passed=code===0
   status.push({test,passed,seconds})
   console.log(passed?'✓':'×',test,seconds+'s')
   if(!passed){
     const warning=messages.replace(/\bsk-[a-zA-Z0-9_.-]{12,}/g,'[hidden]').slice(-1150)
     console.log(warning)
     writeFileSync(join(directory,item+'.txt'),warning)
   }
   writeFileSync(join(directory,'checks.json'),JSON.stringify(status,null,2))
 }
 const failures=status.filter(s=>!s.passed).map(s=>s.test)
 console.log('total',status.length,'failed',failures)
 if(failures.length)process.exitCode=1
}finally{
 if(app.exitCode==null){
   const finished=once(app,'exit')
   app.stdin.end('close\n')
   await finished
 }
}
