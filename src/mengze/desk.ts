import { createContext,useContext,useSyncExternalStore } from 'react'
import type { Dialogue } from '../../shared/types.ts'
import { agents } from '../../shared/meeting.ts'
import { assess } from '../../shared/analysis.ts'
import { interviewLedger } from '../../shared/extract.ts'
import { num } from '../../shared/format.ts'
import { respond } from './agent.ts'
import type {Host} from './agent.ts'
import { dataFor,estimate,pauseCall } from './evidence.ts'
import { runTool,isFlow } from './research.ts'
import { current,createThread,inProgress,key } from './types.ts'
import type { Agent, Boot, Choice, Document, Frame, Library, Seat, State, Submission, Thread, ToolCall, Turn, View } from './types.ts'
import { openLibrary,preference } from './local.ts'

const recallKey=preference('recall')
const system=(text:string):Turn=>({id:key(),from:'系统',text,time:Date.now()})
const credential=/(?:sk-[\w.-]{12,}|api\s*[-_]?key\s*[=:：]|AccessKeySecret|-----BEGIN .*PRIVATE KEY)/i
export class Desk {
  private data:State
  private save:(content:Library,error:()=>void)=>void
  private listeners=new Set<()=>void>()
  private jobs=new Map<string,AbortController>()
  private flash=0
  private saving=0
  private lastSave=0
  private revision=0
  constructor(boot:Boot,library:Awaited<ReturnType<typeof openLibrary>>){
    this.save=library.write
    let recall:Partial<State>={}
    try{recall=JSON.parse(sessionStorage.getItem(recallKey)||'{}')}catch{/* new session */}
    const thread=library.data.threads.find(t=>t.id===recall.thread)
    this.data={...library.data,boot,view:recall.view==='chat'&&thread?'chat':recall.view&&['archive','park','flow'].includes(recall.view)?recall.view:'home',
      thread:thread?.id,seat:thread?.seat??'联合会商',follow:'off',wide:false,
      collapse:localStorage.getItem(preference('rail'))==='true',
      local:localStorage.getItem(preference('offline'))==='true'}
    window.addEventListener('pagehide',()=>{if(this.saving)this.persist(true)})
  }
  state=()=>this.data
  sub=(fn:()=>void)=>{this.listeners.add(fn);return ()=>{this.listeners.delete(fn)}}
  private persist(immediate=false){
    if(this.saving&&immediate){clearTimeout(this.saving);this.saving=0}
    if(this.saving)return
    if(!immediate&&Date.now()-this.lastSave<300){
      this.saving=window.setTimeout(()=>{this.saving=0;this.persist(true)},300)
      return
    }
    const {threads,tasks,records}=this.data
    this.lastSave=Date.now()
    this.save({threads,tasks,records},()=>this.toast('浏览器存储空间不足，本次内容尚未保存'))
  }
  set=(change:Partial<State>)=>{
    this.data={...this.data,...change}
    if(change.view||change.seedText||change.call)this.data.catalog=undefined
    if(change.view&&change.view!=='park')this.data.approach=undefined
    if(change.threads||change.records||change.tasks)this.persist(!!change.records||!!change.tasks)
    if(change.view||'thread' in change)sessionStorage.setItem(recallKey,JSON.stringify({thread:this.data.thread,view:this.data.view}))
    if('collapse' in change)localStorage.setItem(preference('rail'),String(change.collapse))
    if('local' in change)localStorage.setItem(preference('offline'),String(change.local))
    this.listeners.forEach(l=>l())
  }
  toast=(notice:string)=>{
    clearTimeout(this.flash)
    this.set({notice})
    this.flash=window.setTimeout(()=>this.set({notice:undefined}),3900)
  }
  visit=(view:View,sid?:string)=>{
    const approach=this.data.view==='home'&&view==='park'&&!matchMedia('(prefers-reduced-motion:reduce)').matches?'arriving':undefined
    this.set({view,focusSid:sid,tool:undefined,wide:false,follow:'off',ask:undefined,approach})
  }
  newChat=(seat:Seat='联合会商',seedText?:string,sid?:string)=>{
    this.set({seat,thread:undefined,view:'chat',tool:undefined,wide:false,follow:'off',seedText,focusSid:sid,ask:undefined})
  }
  reopen=(id:string)=>{
    const t=this.data.threads.find(x=>x.id===id)
    if(!t)return
    this.set({view:'chat',thread:id,seat:t.seat,tool:undefined,wide:false,follow:'off',focusSid:t.memo.sid,seedText:undefined})
  }
  editThread=(id:string,change:(t:Thread)=>Thread)=>{
    this.set({threads:this.data.threads.map(t=>t.id===id?change(t):t)})
  }
  invite=(agent:Agent)=>{
    const t=current(this.data)
    if(!t){this.newChat('联合会商','@'+agent+' ');return}
    this.pause()
    this.editThread(t.id,r=>({...r,seat:'联合会商',members:Array.from(new Set([...r.members,agent])),
      turns:[...r.turns,system('已邀请'+agent+'加入会商，沿用本次对话和资料')]}))
    this.set({seat:'联合会商',seedText:'@'+agent+' '})
  }
  prepareEvidence=(sid:string,name:string,seedDocs:Document[])=>{
    const existing=this.data.view==='chat'&&!!current(this.data)
    const seedText=(existing&&this.data.seat!=='知微'?'@知微 ':'')+'请核对'+name+'的纪要，列出可以更新的记录。'
    if(existing){
      this.pause()
      this.set({seedDocs,seedText,focusSid:sid,wide:false})
    }else this.set({seat:'知微',thread:undefined,view:'chat',tool:undefined,wide:false,follow:'off',seedDocs,seedText,focusSid:sid,ask:undefined})
  }
  bring=(text:string,sid?:string)=>{
    this.pause()
    if(this.data.view==='chat'){
      this.set({catalog:undefined,seedText:text,focusSid:sid??this.data.focusSid,wide:false})
    }else this.newChat('联合会商',text,sid)
  }
  pause=()=>{if(this.data.follow==='live')this.set({follow:'paused'})}
  open=(tool:ToolCall)=>{
    this.pause()
    this.set({tool,wide:false})
  }
  follow=()=>{
    const t=current(this.data)
    if(this.data.follow==='live'){this.set({follow:'off'});return}
    const latest=t?.turns.findLast(m=>m.tools?.length)?.tools?.[0]
    this.set({follow:'live',tool:latest??this.data.tool})
  }
  close=()=>{
    this.pause()
    this.set({tool:undefined,wide:false})
  }
  stop=(session=this.data.thread)=>{
    if(!session)return
    const job=this.jobs.get(session)
    if(!job)return
    job.abort()
    this.jobs.delete(session)
    this.editThread(session,t=>({...t,turns:t.turns.map(m=>inProgress(m)?{...m,stage:'interrupted'}:m)}))
    this.persist(true)
  }
  resolveChoice=(rid:string,result:string)=>{
    const thread=this.data.thread
    if(!thread)return
    this.editThread(thread,t=>({...t,turns:t.turns.map(m=>m.id===rid&&m.decision?{...m,decision:{...m.decision,resolved:result}}:m)}))
  }
  decide=(rid:string,d:Choice,value:NonNullable<Submission['choice']>,extra?:string)=>{
    const t=current(this.data)
    if(!t||!t.turns.some(r=>r.id===rid&&r.decision&&!r.decision.resolved))return
    const sid=t.memo.sid??this.data.boot.book.sectors[0].id
    const b=this.data.boot.book
    const org=b.orgs.find(o=>o.id===d.org)
    if(value==='ignore'){
      this.resolveChoice(rid,d.kind==='save'?'仅本次使用，未归档':d.kind==='call'?'暂不联系，未拨出':'已暂缓')
      if(d.kind==='call')this.editThread(t.id,v=>({...v,memo:{...v.memo,noCall:true}}))
      return
    }
    if(value==='source'){
      this.set({seedText:'纪要原文：'})
      return
    }
    if(value==='assign'){
      const id=key()
      const due=extra?.match(/(?:本|下)?(?:周|星期)[一二三四五六日天]|明天|今天|\d+月\d+日/)?.[0]
      const owner=b.orgs.find(o=>o.sid===sid&&o.kind==='园区')?.name??'园区运营组'
      this.resolveChoice(rid,'本机已交办')
      this.set({tasks:[...this.data.tasks,{id,session:t.id,sid,subject:d.title.replace(/^交办园区|？$/g,''),created:Date.now(),owner,due}]})
      this.editThread(t.id,v=>({...v,memo:{...v.memo,assignment:id},turns:[...v.turns,
        {id:key(),from:'我',time:Date.now(),text:extra||'加入交办记录'},
        {id:key(),from:'观澜',time:Date.now(),text:'已在本机记录交办事项。'+owner+(due?' · '+due+'前':'')+'核对大货准入、买方分配和交付周期。收到回执后，直接贴在这里，我再复核。',mode:'rules',stage:'complete'}]}))
      return
    }
    if(value==='save'){
      this.resolveChoice(rid,'已入地方档案')
      this.set({records:this.data.records.map(r=>d.recordIds?.includes(r.id)?{...r,approved:true}:r)})
      this.toast('已保存出处和口径，其他会话可以引用')
      return
    }
    if(value==='call'&&org){
      if(this.data.call){this.toast('已有一场模拟回访正在进行');return}
      this.pause()
      this.resolveChoice(rid,'已授权模拟回访')
      const a=assess(b,sid)
      const question=a.gaps.find(g=>g.org.id===org.id&&g.metric==='open')?.question??'想核对最近三批的'+a.s.process+'时间和目标，各是多少天？'
      this.set({call:{org:org.id,thread:t.id,sid,question}})
    }
  }
  endCall=(lines:Dialogue[],duration:number)=>{
    const call=this.data.call
    if(!call)return
    this.set({call:undefined})
    const b=this.data.boot.book
    const who=b.orgs.find(o=>o.id===call.org)?.name
    const sector=b.sectors.find(v=>v.id===call.sid)!
    const ledger=interviewLedger(lines,sector)
    const annual=ledger.notes.find(v=>v.metric==='open')
    const session=this.data.threads.find(r=>r.id===call.thread)
    const words=lines.filter(l=>l.speaker==='company'&&!l.cut).map(l=>l.text).join('。')
    const turn:Turn={id:key(),from:'知微',time:Date.now(),text:words?'已保留'+who+'的模拟对话。演练内容单独存放，未写入地方档案。':'模拟回访已结束，没有完整答复。',mode:'simulation',phone:{org:call.org,lines,duration}}
    if(ledger.clarify)turn.text='企业说到的是'+ledger.clarify.phrase+'，不能折算成全年。已保留模拟回访记录，尚未更新档案。'
    const follow:Turn[]=[]
    if(session&&annual&&typeof annual.value==='number'&&!ledger.clarify){
      turn.text='模拟回访中，'+who+'报出的未来一年可转量是 '+num(annual.value)+' '+sector.unit+'。保留原话，不写入地方档案。'
      if(session.seat==='联合会商'&&session.memo.project){
        const frame:Frame={sid:call.sid,org:call.org,intent:'项目评估',query:'模拟回访试算',at:Date.now(),
          records:dataFor(this.data.records,call.thread,call.sid),trial:{transfers:{[call.org]:annual.value}}}
        const x=estimate(b,frame),tool=runTool(b,frame,'订单测算')
        tool.title='模拟回访 · 订单试算'
        follow.push({id:key(),from:'衡策',time:Date.now(),mode:'simulation',relation:'按回访口述试算',tools:[tool],text:'只代入本次演练的口述值，合计 '+num(x.remaining)+' '+sector.unit+'，'+x.residual+'。'+(x.clearance?'可先沟通订单条件。':'仍需补足条件。')+'正式判断沿用回访前的资料。'})
        if(this.data.follow==='live'&&this.data.thread===session.id)this.set({tool})
      }
    }
    this.editThread(call.thread,t=>({...t,turns:[...t.turns,turn,...follow]}))
  }
  async send(sub:Submission){
    if(this.data.catalog)this.set({catalog:undefined})
    const raw=sub.text.trim()||(sub.docs?.length?'帮我核对并整理这份资料':'')
    if(!raw)return
    if(credential.test(raw)){this.toast('文字疑似含有密钥，请移除后再发');return}
    if(this.data.call){this.toast('请先结束或接管当前模拟回访');return}
    const isHome=this.data.view!=='chat'
    let t=isHome?undefined:current(this.data)
    const seat=sub.seat??(isHome?'联合会商':this.data.seat)
    if(!t)t=createThread(seat,raw,sub.useSid??this.data.focusSid)
    else{
      const ongoing=this.jobs.has(t.id)
      if(ongoing){this.pause();this.stop(t.id);t=current(this.data)!}
      const awaiting=t.turns.findLast(m=>m.decision&&!m.decision.resolved)
      if(awaiting?.decision){
        const d=awaiting.decision
        if(d.kind==='call'&&/^(好|同意|可以|允许|批准|授权|现在|请|开始|那就|让知微|帮我|直接).{0,10}(回访|联系|打给|接通|拨打|打电话)|^同意$|^可以$|^开始模拟回访/.test(raw)&&!/不|别|先停|等一下|稍后|取消|暂缓|晚点|先挂/.test(raw)&&!pauseCall(raw)){this.decide(awaiting.id,d,'call');return}
        if(d.kind==='save'&&/^(好|是的|确认|存入|保留|记入|保存|归档|同意|更新档案|写入)/.test(raw)&&raw.length<21&&!/[0-9]/.test(raw)){this.decide(awaiting.id,d,'save');return}
        if(d.kind==='assign'&&/交给|交办|好的?|确认|下发|安排|同意|周.前/.test(raw)&&!/不要|先不|暂缓/.test(raw)){this.decide(awaiting.id,d,'assign',raw);return}
      }
    }
    const tid=t.id
    const message:Turn={id:key(),from:'我',text:raw,time:Date.now(),docs:sub.docs}
    const pin=agents.find(n=>raw.includes('@'+n)||raw.includes('＠'+n))
    const toMeeting=t.seat!=='联合会商'&&pin&&t.seat!==pin
    const turns=t.turns.map(r=>r.decision&&!r.decision.resolved?{...r,decision:{...r.decision,resolved:r.decision.kind==='call'?'未拨出':'已转入后续对话'}}:r)
    if(toMeeting)turns.push(system('已邀请'+pin+'加入会商'))
    t={...t,seat:toMeeting?'联合会商':t.seat,turns:[...turns,message],updated:Date.now(),members:toMeeting?[...t.members,pin]:t.members}
    this.set({threads:[t,...this.data.threads.filter(v=>v.id!==tid)],seat:t.seat,thread:tid,view:'chat',seedText:undefined,
      ...(isHome?{follow:'off',tool:undefined,wide:false}:
       this.data.follow==='paused'&&this.data.tool?.type==='流空间'&&!this.data.wide&&isFlow(raw)?{follow:'live'}:{})})
    const controller=new AbortController()
    this.jobs.set(tid,controller)
    const active=()=>this.jobs.get(tid)===controller&&!controller.signal.aborted
    const change=(fn:(v:Thread)=>Thread)=>{if(active())this.editThread(tid,fn)}
    const addPerson=(people:Agent[],p:Turn['from']|undefined)=>p&&p!=='我'&&p!=='系统'&&!people.includes(p)?[...people,p]:people
    const host:Host={
      state:this.state,
      thread:()=>this.data.threads.find(v=>v.id===tid)!,
      update:memo=>change(v=>({...v,memo:{...v.memo,...memo}})),
      records:next=>{
        if(!active())return
        const receipt=next.find(n=>['买方分配','交付回执'].includes(n.kind)||n.kind==='打样结果'&&n.batches&&n.days!=null&&n.passed)
        this.set({records:[...this.data.records,...next],...(receipt?{tasks:this.data.tasks.map(item=>item.session===tid&&item.sid===receipt.sid?{...item,receiptId:receipt.id}:item)}:{})})
      },
      add:turn=>change(v=>({...v,members:turn.stage==='picking'?v.members:addPerson(v.members,turn.from),turns:[...v.turns,turn]})),
      edit:(id,patch)=>change(v=>({...v,members:addPerson(v.members,patch.from),turns:v.turns.map(r=>r.id===id?{...r,...patch}:r)})),
      show:tool=>{if(active()&&this.data.thread===tid&&this.data.view==='chat'&&this.data.follow==='live')this.set({tool})}
    }
    try{
      await respond(host,{...sub,text:raw},controller.signal)
    }catch{
      if(!active())return
      change(v=>({...v,turns:v.turns.map(r=>inProgress(r)?{...r,stage:'failed',text:r.text||'这次没有完成核对。请重试，前面的材料仍保留。'}:r)}))
    }finally{
      if(active()){this.jobs.delete(tid);this.persist(true)}
    }
  }
  resource(view:View,sid:string,query='',org?:string){
    const frame:Frame={sid,org,intent:view==='flow'?'区域联系':'资料检索',query,records:dataFor(this.data.records,'',sid),at:Date.now()}
    return runTool(this.data.boot.book,frame,view==='flow'?'流空间':view==='park'?'产业园区':'地方档案')
  }
}
export const DeskContext=createContext<Desk>(null!)
export function useActions(){return useContext(DeskContext)}
export function useDesk(){
 const desk=useContext(DeskContext)
 return [desk,useSyncExternalStore(desk.sub,desk.state)] as const
}
