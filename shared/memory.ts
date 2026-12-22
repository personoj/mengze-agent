import {assess,diagnose} from './analysis.ts'
import {isScenario} from './agent.ts'
import type {Action,Book,Fact,Id,Inquiry,Interview,Version,Observation} from './types.ts'
import {displayValue,label,num,pct,unique} from './format.ts'

export type StopKind='earlier'|'plan'|'call'|'change'|'pattern'|'pilot'|'invoice'|'consignment'|'follow'|'entry'
export interface Chapter{
  id:Id
  kind:StopKind
  at:string
  tab:string
  value:string
  heading:string
  text:string
  actor:string
  refs:Id[]
  fact?:Fact
  interview?:Interview
  version?:Version
  previous?:Version
  action?:Action
  observation?:Observation
}
export function preferredCase(b:Book,sid?:string,inquiry?:string){
  const valid=b.inquiries.filter(q=>(!sid||q.sid===sid)&&!isScenario(q.plan)&&q.plan.intent!=='compare'&&q.plan.intent!=='study')
  return valid.find(q=>q.id===inquiry)??valid.find(q=>q.id===q.sid+'-case')??valid.at(-1)
}

/** Rebuild chronological landmarks from the saved evidence, never from a script.
 * Only use current measurements to decide the next action, not for past labels. */
export function chronicle(b:Book,sid:Id,q?:Inquiry){
  const a=assess(b,sid)
  const d=diagnose(a),s=a.s
  const story:Chapter[]=[]
  const add=(item:Chapter)=>story.push(item)
  const name=(id?:Id)=>b.orgs.find(o=>o.id===id)?.name
  const records=b.facts.filter(f=>f.sid===sid)
  const first=q?.versions[0],last=q?.versions.at(-1)
  // A later procurement check may start from a fresh question. Keep it with
  // its parent trial through the saved links, even when the question differs.
  const chain=new Set<Id>()
  const all=b.actions.filter(t=>t.sid===sid)
  for(const t of all)if(!q||!t.inquiry||t.inquiry===q.id)chain.add(t.id)
  let more=true
  while(more){
    more=false
    for(const t of all)for(const key of [t.followTrial,t.recheckOf,t.repeatOf]){
      if(!key||chain.has(t.id)===chain.has(key))continue
      chain.add(t.id);chain.add(key);more=true
    }
  }
  const actions=all.filter(t=>chain.has(t.id))
  const past=actions.filter(t=>t.outcome&&t.kind==='custom'&&(!first||t.outcome.at<first.at)).sort((a,b)=>a.outcome!.at.localeCompare(b.outcome!.at)).at(-1)
  if(past?.outcome){
    const out=past.outcome
    add({id:past.id,kind:'earlier',at:out.at,tab:'上次尝试',heading:past.title,text:out.summary,value:out.days!=null?num(out.days)+' 天':'已完成',actor:past.owner,refs:past.refs,action:past})
  }
  if(first){
    const metric=first.load!=null?pct(first.load):'第 1 版'
    const actor=b.diary.find(r=>r.at===first.at&&r.inquiry===q?.id)?.actor
    add({id:first.id,kind:'plan',at:first.at,tab:'初次研判',heading:first.title,text:first.line,value:metric,actor:actor??'梦泽',refs:first.refs,version:first})
  }
  const interviews=b.interviews.filter(call=>call.sid===sid&&(!call.inquiry||!q||call.inquiry===q.id||q.versions.some(v=>records.some(f=>f.interview===call.id&&v.refs.includes(f.id)))))
  const relatedCalls=new Set<string>()
  for(const interview of interviews){
    const rows=records.filter(f=>f.interview===interview.id)
    const key=rows.find(f=>f.metric==='open')??rows.find(f=>f.metric==='lead')??rows[0]
    if(!key)continue
    relatedCalls.add(interview.id)
    const org=name(interview.org)??'企业'
    const who=b.orgs.find(o=>o.id===key.org)?.person?.split(' · ')[0]
    const summary=rows.slice(0,4).map(f=>label(f.metric,s)+' '+displayValue(f,s)).join('，')
    const scalar=key.metric==='bulk'?'采购反馈':typeof key.value==='number'?displayValue(key,s):rows.length+' 条'
    add({id:interview.id,kind:'call',at:interview.at,tab:'企业回访',heading:org+' · '+(who||'业务负责人'),
      text:rows.some(f=>f.correction)?'按经办人校订记录为'+summary+'。原话与初记均保留，待核实。':summary+'。口述记录待凭证核实。',
      actor:key.actor,refs:rows.map(f=>f.id),value:scalar,interview,fact:key})
  }
  for(const [index,v]of (q?.versions??[]).entries()){
    if(!index)continue
    const prior=q!.versions[index-1]
    const transition=prior.verdict!==v.verdict
    const fresh=v.refs.filter(k=>!prior.refs.includes(k))
    const delta=records.filter(f=>fresh.includes(f.id))
    const cause=delta.find(f=>f.metric==='open')??delta.at(-1)
    const volume=v.load!=null&&prior.load!=null&&prior.load!==v.load
    const value=volume?pct(v.load):'第 '+(index+1)+' 版'
    const reason=volume?'覆盖率从 '+pct(prior.load)+' 变为 '+pct(v.load)+'。':''
    const meeting=b.diary.find(x=>x.at===v.at&&x.action&&x.inquiry===q?.id&&/撤回|暂停/.test(x.title))
    const text=reason+(volume?meeting?meeting.title.split(' · ').reverse().join('，')+'。':v.line:v.line)
    add({id:v.id,kind:'change',at:v.at,tab:transition?'建议调整':'重新测算',heading:v.title,
      text,actor:'梦泽',value,refs:unique([...fresh,...v.refs]),version:v,previous:prior,fact:cause})
  }
  const observed=(b.observations??[]).filter(o=>o.sid===sid&&o.wait!=null&&o.firms.length>=2&&!o.action)
  // A common bottleneck is logged once when the participating firms change.
  const observation=observed.findLast((o,i)=>i===0||observed[i-1].firms.join(',')!==o.firms.join(','))
  if(observation&&observation.firms.length>=a.rules.common){
    const refs=records.filter(f=>observation.refs.includes(f.id)&&['lead','goal','slots','batchHours'].includes(f.metric)).map(f=>f.id)
    const orgs=observation.firms.slice(0,4).map(id=>name(id)).join('、')+(observation.firms.length>4?'等':'')
    const stats=observation.message
    add({id:observation.id,kind:'pattern',tab:'共性问题',at:observation.at,actor:'梦泽',value:num(observation.wait)+' 天',heading:observation.issue,
      text:orgs+'。'+stats,observation,refs})
  }
  for(const t of actions){
    if(t.kind==='pilot'){
      const out=t.outcome
      const closed=!!out,paused=t.status==='paused'
      const tab=closed?'试单复盘':paused?'暂停试单':'发起试单'
      const noun=closed?num(out.days)+' 天':(t.participants?.length??t.plannedSamples??'—')+' 批'
      const at=out?.at??t.createdAt
      const pass=out&&out.count===out.pass&&!out.deliveries?.some(x=>x.days>(t.target??0))&&(out.days??Infinity)<=(t.target??0)
      const late=out?.deliveries?.filter(row=>row.days>(t.target??Infinity)).length??0
      const over=t.plannedCost!=null&&out?.cost!=null&&out.cost>t.plannedCost
      const summary=out?num(out.count)+' 批中 '+num(out.pass)+' 批通过验收'+(late?'，'+late+' 批逾期':'')+'。'+(t.baseline!=null?'此前调查均值 '+num(t.baseline)+' 天。':'')+(out.cost!=null?'本轮支出 '+num(out.cost,2)+' 万元。':''):t.note
      add({id:t.id,kind:'pilot',at,tab,value:noun,heading:t.title+(closed?(over?' · 支出超预算':pass?' · 逐批达标':' · 仍需改进'):''),text:summary,actor:t.owner,refs:t.refs,action:t})
    }else if(t.repeatOf&&t.outcome?.transaction){
      const receipt=t.outcome.transaction
      const f=records.find(f=>f.id===t.outcome?.orderFact)
      const advance=receipt.agreed!=null&&receipt.received!=null?receipt.agreed-receipt.received:null
      const badge=advance==null?'未下新单':advance<0?'超期 '+num(-advance)+' 天':advance===0?'如期签收':'提前 '+num(advance)+' 天'
      add({id:t.id,kind:'consignment',at:t.outcome.at,tab:receipt.peak?'旺季交付':'后续采购',value:receipt.quantity>0?num(receipt.quantity)+' '+s.unit:'无新单',heading:name(t.org!)+' · '+badge,
        text:t.outcome.summary,actor:t.owner,refs:t.refs,action:t,fact:f})
    }else if(t.followTrial){
      const f=records.find(f=>f.id===t.outcome?.purchaseFact)
      const value=f?displayValue(f,s):t.status==='paused'?'已暂停':'待核'
      const initial=records.find(x=>x.org===t.org&&t.refs.includes(x.id)&&x.metric==='open')
      const booked=typeof f?.value==='number'&&f.value>0
      const sentence=booked?'首笔本地采购 '+value+'。':'尚未转为本地采购。'
      if(t.status!=='withdrawn')add({id:t.id,kind:'invoice',at:t.outcome?.at??t.createdAt,tab:'首单核查',heading:f?(name(f.org)??'采购方')+(booked?'下了第一单':'还没下单'):t.title,
        value,actor:t.owner,action:t,fact:f,refs:unique([...(f?[f.id]:[]),...t.refs]),text:f?sentence+(initial?'年可转量 '+displayValue(initial,s)+' 单独记录。':'')+f.source+'。':t.note})
    }else if(t.id!==past?.id&&t.kind!=='meet'&&t.id!==a.purchase?.follow?.id&&t.status!=='withdrawn'&&t.outcome){
      if(interviews.some(iv=>iv.at===t.outcome!.at&&relatedCalls.has(iv.id)))continue
      add({id:t.id,kind:'follow',at:t.outcome.at,tab:t.kind==='verify'?'补证':'跟进结果',heading:t.title,value:'已记录',text:t.outcome.summary,actor:t.owner,action:t,refs:t.refs})
    }
  }
  if(story.length<2){
    const firstRecord=records.filter(f=>!first||first.refs.includes(f.id))
      .filter(f=>!f.interview&&!past?.refs.includes(f.id)&&!['output','operating','occupancy','shareBefore','outputBefore'].includes(f.metric))
      .sort((x,y)=>x.createdAt.localeCompare(y.createdAt))
    const fv=firstRecord.find(f=>f.metric==='gross')??firstRecord.find(f=>f.metric==='open')??firstRecord.find(f=>f.metric==='demand')??firstRecord[0]
    for(const f of [fv,firstRecord.findLast(f=>f.org!==fv?.org&&f.metric==='capacity')]){
      if(!f)continue
      add({id:f.id,at:f.createdAt,kind:'entry',tab:f.metric==='capacity'?'项目条件':'企业记录',value:typeof f.value==='number'?displayValue(f,s):'走访',heading:(name(f.org)??'')+' · '+label(f.metric,s),text:f.quote,actor:f.actor,refs:[f.id],fact:f})
    }
  }
  story.sort((x,y)=>x.at.localeCompare(y.at))
  const lastMeet=actions.findLast(t=>t.kind==='meet'&&t.inquiry===q?.id)
  const pending=actions.filter(t=>t.status==='open').sort((x,y)=>x.due.localeCompare(y.due))
  const heads=pending.find(t=>t.id===a.pilot?.id||t.id===a.purchase?.follow?.id||t.id===a.purchase?.orders?.pending?.id||t.title===a.purchase?.orders?.task)??pending[0]
  const next=a.purchase?.status??a.impact?.title??(a.bottleneck&&!a.pending.length?d.action:a.next)
  return {story,a,d,first,last,heads,next,lastMeet}
}
