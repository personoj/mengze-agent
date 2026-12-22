import {num,pct,mmdd}from'../../shared/format.ts'
import {runTools,localPlan}from'../../shared/agent.ts'
import {goals,focusGoal}from'../../shared/planning.ts'
import {allLocal,findOrg,city,away,aligned,reading,availableArea}from'../../shared/flows.ts'
import type {Book,Boot,SourceTool,Turn}from'../../shared/types.ts'
import type {Hearing}from'../../shared/hearing.ts'
import type {CallData}from'../store.tsx'

export type ObjectView='project'|'finding'|'threshold'|'quote'|'trial'|'note'|'ready'|'call'|'review'|'verdict'|'map'|'policy'|'pilot'|'done'|'pause'|'park'|'press'|'returns'|'hold'|'alternative'|'assigned'|'goal'|'other'|'record'
export type ToolChip={name:string,detail:string,kind:'file'|'calc'|'call'|'flow'|'task'|'map'|'source'|'plan'|'write',state?:'working'|'done'|'stopped'|'failed'}
export type Sheet={
 id:string,agenda?:import('./PrioritySwitch.tsx').GoalResult,user?:string,line:string,detail?:string,object:ObjectView,summary?:string,ref?:string,
 intro?:string,job?:ToolChip,ask?:string,proposal?:string,act?:'info'|'decision'|'strategy',relay?:boolean,stopped?:boolean,transcript?:import('../../shared/types.ts').Dialogue[],
 amount?:number,proof?:string[],lookup?:SourceTool[],answer?:string,model?:string,refTurn?:string,location?:string,
 cite?:string,resource?:import('../../shared/flows.ts').Family,quoted?:string,voice?:CallData,version?:string,old?:number,goal?:string
}
export function uniqueLine(body:Omit<Sheet,'id'>):Sheet{return {...body,id:crypto.randomUUID()}}
export type Event={phase:'plan'|'tool'|'write'|'done'|'fallback'|'error'|'unknown',text?:string,tool?:SourceTool,boot?:Boot,inquiry?:string,turn?:string}
export async function research(b:Book,h:Hearing,question:string,signal:AbortSignal,accept:(v:Event)=>void){
 const r=await fetch('/api/ask',{method:'POST',headers:{'Content-Type':'application/json'},signal,body:JSON.stringify({book:b.id,rev:b.rev,inquiry:h.p.q.id,basis:'base',sid:h.p.q.sid,question})})
 if(!r.ok||!r.body)throw Error('暂时没有读到资料')
 const pipe=r.body.pipeThrough(new TextDecoderStream()).getReader()
 let rest=''
 while(!signal.aborted){
  const data=await pipe.read()
  if(signal.aborted)return
  rest+=data.value??''
  const pieces=rest.split('\n')
  rest=pieces.pop()??''
  for(const part of pieces){
   if(!part.trim()||signal.aborted)continue
   const event=JSON.parse(part) as Event
   accept(event)
   if(['done','error','unknown'].includes(event.phase))return
  }
  if(data.done)throw Error('本次答复被中断')
 }
}

export const localResearch=(b:Book,h:Hearing,text:string)=>{
 const {plan}=localPlan(b,text,h.p.q,h.p.a.s.id,h.p.q.plan)
 return runTools(b,plan,text)
}
export function evidencePack(b:Book,h:Hearing){
 const {p}=h
 return runTools(b,{...p.q.plan,sid:p.q.sid,tools:['查规划与任务','查本地记录','算订单覆盖率','核对园区余量','查证据缺口']},h.task?.last.questionFromUser??p.q.question)
}
export function missionTitle(b:Book,h:Hearing){
 const {p,task}=h
 return task?.last.questionFromUser||((p.meeting||'这次')+'还要去见'+p.lead+'吗？')
}
export function missionReason(b:Book,h:Hearing){
 const {p}=h
 const goal=focusGoal(b),v=goals[goal]
 return goal==='supply'?b.area+'想把订单留在本地。我先查现有买家能给这条线多少订单。':
    '按本期“'+v.label+'”的目标，我先核对'+p.lead+'的投产条件和本地订单。'
}
export function finding(b:Book,h:Hearing):Omit<Sheet,'id'>{
 const {p}=h
 const cap=num(p.gross,3)+' '+p.unit
 return {object:'finding',version:h.latest.id,line:p.buyer+'报的 '+cap+' 是外协总量，包含客户指定的订单。',
   detail:'明天值不值得谈，取决于其中至少 '+num(p.required,3)+' '+p.unit+' 能不能转回本地。',
   job:{name:'档案检索与订单核算',kind:'calc',state:'done',detail:p.a.rows.length+' 家企业 · '+(p.othersReady?'已核 ':'其他企业 ')+num(p.base,3)+' '+p.unit+' · 门槛 '+num(p.threshold,3)+' '+p.unit},
   summary:'核过 '+p.a.rows.length+' 家订单，'+p.buyer+'至少要转 '+num(p.required,3)+' '+p.unit,
   proof:[h.gate.id,...p.rest.flatMap(r=>r.refs),...p.a.gate.refs,...p.a.capacity.refs],ref:h.gate.id,amount:p.required,goal:goals[focusGoal(b)].label}
}
export function decision(h:Hearing):Omit<Sheet,'id'>{
 const {p,receipt,appointment}=h
 const {a}=p
 const quantity=num(p.row.amount,3)+' '+p.unit
 const scheduling=h.canRebook?'重新达到约谈线。原安排已经撤回，可以另约时间。':
    a.verdict==='hold'?(appointment?.status==='withdrawn'?'我已撤回与'+p.lead+'的新线约谈。':appointment?.status==='paused'?'原约谈继续暂停。':'建议先不约谈这条新线。'):'订单达到了约谈线。'+(appointment?.status==='paused'?'原约谈仍暂停，等你决定是否恢复。':appointment?'保留与'+p.lead+'的约谈。':'可以准备约谈。')
 const enough=a.verdict!=='hold'
 const why=enough?'见面时，先核对排产和订单凭证。':(a.resources.every(x=>x.rest!=null&&x.rest>=0)?'厂房、电力仍够用。':'')
 const rate=pct(a.load,p.rate)
 return {object:'verdict',version:h.latest.id,amount:p.row.amount,old:h.before,
   job:{name:'更新档案并重算',kind:'write',state:'done',detail:p.buyer+'可转 '+quantity+' · 覆盖率 '+rate},ref:receipt?.id,quoted:receipt?.quote,proof:[...p.row.refs,...a.resources.flatMap(r=>r.refs)],summary:quantity+' 可转，覆盖率 '+rate+'。'+scheduling,
   line:p.buyer+'可转 '+quantity+'。覆盖率从 '+pct(h.before*100/p.cap,p.rate)+' 变为 '+rate+'，'+(enough?'达到':'低于')+' '+pct(p.rate)+' 的门槛。',
   detail:scheduling+why}
}
export function requestedResource(text:string){
 if(/技术|专利|研发|联合申请|技术合作|产学研|高校|科研/.test(text))return 'tech' as const
 if(/资本|融资|投资|资金|出资/.test(text))return 'capital' as const
 if(/人员|人口|人流|迁徙|用工|人才/.test(text))return 'people' as const
}
export function geography(b:Book,h:Hearing,question='',prior?:string){
 if(!availableArea(b,'xiaogan'))return
 const existing=allLocal.find(l=>l.id===prior)
 const kind=requestedResource(question)??existing?.kind??'people'
 // Shortlist only organisations that are actually in this sector's files.
 // The city comparison never changes the demand or supply calculation.
 const links=allLocal.filter(x=>x.scope==='xiaogan'&&x.dir==='in')
 const firms=h.p.a.orgs.filter(o=>o.kind==='招商线索'&&o.place)
 const candidates=firms.map(o=>{
    const key=city(o.place)
    const options=links.filter(l=>city(away(l))===key)
    const population=options.find(t=>t.kind==='people')??options[0]
    return {target:o,name:key,trace:options.find(t=>t.kind===kind),population}
 }).sort((x,y)=>(x.trace?.rank??1e6)-(y.trace?.rank??1e6))
 const mentions=candidates.filter(x=>question.includes(x.name))
 const picked=mentions.length===1?mentions[0]:candidates[0]
 if(!picked?.population)return
 const secondary=candidates.find(r=>r.name!==picked.name)
 const peer=secondary?.population
 const target=picked.target
 const main=picked.population
 const record=picked.trace
 const from=picked.name
 const given=!!requestedResource(question)
 const comparison=secondary&&!given?'对照了'+from+'的'+target.name+'和'+secondary.name+'的'+secondary.target.name+'。':''
 const contact=target.person?.split(' · ')[0]||'项目负责人'
 const contrast=secondary?.trace
 const variable=kind==='tech'?'联合专利联系强度':kind==='capital'?'已披露投资额':'迁徙指数'
 const detail=record?from+'到孝感的'+variable+'是 '+num(record.value,2)+(kind==='capital'?' 万元':'')+'，在已收录的流入记录中排第 '+record.rank+'。':from+'到孝感的'+variable+'未收录。'
 const reason=record&&contrast&&kind==='people'&&record.value>contrast.value&&!mentions.length?'先找'+from+'。流入孝感的迁徙指数是 '+num(record.value,2)+'，'+secondary!.name+'是 '+num(contrast.value,2)+'。':detail
 const notFound=record&&secondary&&!secondary.trace&&given?secondary.name+'同口径数据未收录。':''
 return {main,peer,target,comparison,from,reason,contact,kind,record,notFound}
}
export function versionOf(h:Hearing,id?:string){return h.p.q.versions.find(v=>v.id===id)??h.latest}
