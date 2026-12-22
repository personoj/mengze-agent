import type { Action, Book, Diary, Fact, Inquiry, Interview } from '../shared/types.ts'
import type { Command } from '../shared/schema.ts'
import { summaryOf } from '../shared/orders.ts'
import {transferOffer,packTransfer,receiptText} from '../shared/relay.ts'
import { allLocal, makeLink, rationale, findOrg, availableArea, routeLine, series } from '../shared/flows.ts'
import { network } from '../shared/od-network.ts'
import {goals,focusGoal,filesFor,clips} from '../shared/planning.ts'
import {createAssignment,proposal} from '../shared/mandate.ts'
import {preferredCase} from '../shared/memory.ts'
import { county } from '../shared/study.ts'
import { interviewNotes } from '../shared/extract.ts'
import { assess, diagnose, priority, snapshot } from '../shared/analysis.ts'
import { currentFacts, displayValue, id, isText, label, now, today, unique } from '../shared/format.ts'

export class ClientError extends Error {
  status:number
  constructor(message:string,status=400){super(message);this.status=status}
}
export function requireValue<T>(value:T | undefined | null | false, message:string):asserts value is T {
  if(!value)throw new ClientError(message)
}
export function log(b:Book,event:Omit<Diary,'id'|'at'|'actor'|'refs'> & { actor?:string, refs?:string[] },at=now()){
  b.diary.push({id:id(),actor:b.owner,refs:[],at,...event})
}
export function refresh(b:Book, sids:string[], reason:string, at=now()){
  b.asOf=today(at)
  for(const q of b.inquiries){
    if(!sids.includes(q.sid)||q.plan.intent==='compare'||q.plan.intent==='study')continue
    const a=assess(b,q.sid,q.plan,b.asOf)
    const prev=q.versions.at(-1)
    if(prev?.signature===a.signature)continue
    const v=snapshot(a,reason,at)
    q.versions.push(v)
    const held = ['hold','blocked','check'].includes(v.verdict)
    const affected = b.actions.filter(t=>t.inquiry===q.id && t.status==='open' && t.kind==='meet' && held)
    for (const t of affected){
      t.status=q.disposition?.kind==='采纳'?'paused':'withdrawn'
      log(b,{sid:q.sid,actor:'梦泽',title:(t.status==='paused'?'暂停跟进 · ':'撤回建议 · ')+t.title,detail:v.line+' 仅更新本地安排。',refs:v.refs,action:t.id,inquiry:q.id},at)
    }
    log(b,{sid:q.sid,actor:'梦泽',title:prev&&prev.verdict!==v.verdict?'改判 · '+v.title:'重算 · '+v.title,detail:reason+'。'+v.line,refs:v.refs,inquiry:q.id},at)
  }
}
function checkFacts(b:Book,sid:string,refs:string[]) {
  const valid=new Set(b.facts.filter(f=>f.sid===sid).map(f=>f.id))
  requireValue(refs.every(ref=>valid.has(ref)),'所引证据与产业不符')
}
function applyDecision(b:Book,q:Inquiry,kind:'采纳'|'暂缓'|'另作判断',reason:string,at:string){
  const version=q.versions.at(-1)!
  q.disposition={kind,reason,version:version.id,at}
  log(b,{sid:q.sid,title:kind+' · '+version.title,detail:reason,inquiry:q.id,refs:version.refs},at)
  if(kind==='暂缓'||kind==='另作判断'){
    for(const t of b.actions.filter(t=>t.inquiry===q.id && t.kind==='meet'&&t.status==='open')){
      t.status='paused'
      log(b,{sid:q.sid,title:'暂停跟进 · '+t.title,detail:reason,inquiry:q.id,action:t.id,refs:t.refs},at)
    }
  }
}
export function execute(b:Book,c:Command,at=now()){
  const day=today(at)
  const getSector=(sid:string)=> {
    const s=b.sectors.find(i=>i.id===sid)
    requireValue(s,'没有这个产业')
    return s
  }
  const getInquiry=(qid:string)=>{
    const q=b.inquiries.find(q=>q.id===qid)
    requireValue(q,'未找到这项研判')
    return q
  }
  const getTask=(tid:string)=>{
    const t=b.actions.find(a=>a.id===tid)
    requireValue(t,'未找到这项行动')
    return t
  }
  switch(c.type){
    case 'target':{
      const last=focusGoal(b)
      if(last===c.goal)break
      b.targets??=[]
      b.targets.push({id:id(),at,actor:b.owner,goal:c.goal})
      const top=b.sectors.map(s=>assess(b,s.id)).sort((x,y)=>priority(y).score-priority(x).score)[0]
      const brief=proposal(b,top.s.id)
      log(b,{sid:top.s.id,title:'调整发展目标 · '+goals[c.goal].label,detail:'前次目标为“'+goals[last].label+'”。优先处理'+top.s.name+'，'+brief.title+'。'+brief.reason,refs:brief.refs},at)
      break
    }
    case 'paper':{
      const record=clips(c.body)[c.index]
      requireValue(record&&c.body.includes(record.quote)&&c.date<=day,'请检查原文与发布日期')
      b.papers??=[]
      const doc={...record,id:id(),title:c.title,short:c.title.slice(0,12),url:c.url,date:c.date,issuer:c.issuer,section:c.section,extent:c.extent,body:c.body,index:'本地录入',limit:'引文来自经办人提供的资料，适用范围由经办人核对。',by:b.owner,at}
      b.papers.push(doc)
      log(b,{sid:b.sectors[0].id,title:'收录规划摘句 · '+doc.short,detail:doc.issuer+'，'+doc.extent+'。“'+doc.quote+'” 尚待确认。'},at)
      break
    }
    case 'read':{
      const doc=filesFor(b).find(p=>p.id===c.doc)
      requireValue(doc,'未找到这份资料')
      b.readings??=[]
      b.readings.push({doc:doc.id,id:id(),at,actor:b.owner,used:c.used,note:c.note})
      log(b,{sid:b.sectors[0].id,title:(c.used?'核对引用 · ':'暂停引用 · ')+doc.short,detail:doc.title+'。适用范围为'+doc.extent+'。'+(c.note||doc.section)},at)
      break
    }
    case 'issue':{
      const s=getSector(c.sid),brief=proposal(b,s.id)
      let q=preferredCase(b,s.id)
      if(!q){
        const a=assess(b,s.id)
        q={id:id(),sid:s.id,createdAt:at,question:brief.title,plan:{sid:s.id,intent:'fit',tools:['查规划与任务','查本地记录','算订单覆盖率','核对园区余量','查证据缺口']},versions:[snapshot(a,'接收产业研判任务',at)],turns:[]}
        b.inquiries.push(q)
      }
      b.assignments??=[]
      const issue=createAssignment(b,s.id,q.id,id(),at)
      if(c.question?.trim())issue.questionFromUser=c.question.trim()
      b.assignments.push(issue)
      log(b,{sid:s.id,inquiry:q.id,title:'交给招商决策 · '+s.name,detail:(issue.questionFromUser?'委托“'+issue.questionFromUser+'”。':'')+goals[issue.goal].label+'。'+issue.title+'。'+issue.reason+issue.guard+issue.check,refs:issue.refs},at)
      break
    }
    case 'direction':{
      const q=getInquiry(c.inquiry)
      const sid=getSector(c.sid).id
      requireValue(q.sid===sid&&q.plan.intent!=='study'&&!q.plan.compare,'选择一项对应的项目研判')
      const i=Number(c.link.slice(1))
      const row=c.link[0]==='n'?network[i]&&makeLink(network[i],i):allLocal[i]
      requireValue(row&&row.id===c.link&&row.value>0&&availableArea(b,row.scope),'这条区域联系不适用于当前任务')
      const reason=rationale(b,sid,row),match=findOrg(b,sid,row)[0]?.id
      b.directions??=[]
      const prev=b.directions.findLast(x=>x.inquiry===q.id)
      if(prev?.link.id===row.id&&prev?.reason===reason)break
      const memo={id:id(),sid,inquiry:q.id,at,actor:b.owner,link:row,reason,match}
      b.directions.push(memo)
      log(b,{sid,inquiry:q.id,org:match,title:'纳入'+series[row.kind].title+'线索 · '+routeLine(row),detail:reason},at)
      break
    }
    case 'study':{
      const before=county(b)
      b.studies??=[]
      b.studies.push({...c.study,id:id(),at,actor:b.owner})
      const current=county(b)
      log(b,{sid:b.sectors[0].id,title:'县域初判 · '+before.kind+' → '+current.kind,detail:current.short+'。'+current.focus+'。'+c.study.source},at)
      break
    }
    case 'handover':{
      const from=b.owner
      getSector(c.sid)
      requireValue(c.to!==from,'接手人与当前经办人相同')
      if(c.inquiry)requireValue(getInquiry(c.inquiry).sid===c.sid,'请核对本次交接事项')
      const offer=transferOffer(b,c.sid,c.inquiry)
      requireValue(offer,'没有可交接的本机待办')
      requireValue(offer.existing?.id===c.existing&&offer.next.title===c.title,'待办已经变化，请重新核对交接内容')
      let task=offer.existing
      if(!task){
        requireValue(offer.draft,'待办已变化')
        execute(b,{...offer.draft,owner:c.to},at)
        task=b.actions.at(-1)!
      }else{
        requireValue(task.owner===from,'该待办由其他同事负责')
        task.owner=c.to
      }
      const record=packTransfer(from,c.to,c.note,task,at,offer.items,offer.q?.id)
      b.handoffs??=[]
      b.handoffs.push(record)
      const refs=unique([...task.refs,...record.items.flatMap(x=>x.refs)])
      log(b,{sid:c.sid,actor:from,title:'交接 · '+task.title,detail:receiptText(record),refs,action:task.id,inquiry:record.inquiry},at)
      b.owner=c.to
      break
    }
    case 'profile':{
      if(b.owner!==c.owner) log(b,{sid:b.sectors[0].id,title:'交接工作台',detail:b.owner+' → '+c.owner+'。保留原有任务分工与记录。'},at)
      b.owner=c.owner;b.model=c.model
      break
    }
    case 'industry':{
      requireValue(!b.sectors.some(s=>s.name===c.sector.name&&s.id!==c.sid),'已有同名产业')
      const sid=c.sid??id()
      if(c.sid){
        const s=getSector(c.sid)
        requireValue(s.unit===c.sector.unit||!b.facts.some(f=>f.sid===sid),'有历史记录时，不能直接更换计量单位')
        Object.assign(s,c.sector)
      }else{
        b.sectors.push({id:sid,...c.sector})
        b.orgs.push({id:id(),sid,name:b.area+'园区',kind:'园区',person:'',place:b.area,about:'园区承载与空间记录'})
      }
      log(b,{sid,title:(c.sid?'更新':'添加')+'产业 · '+c.sector.name,detail:'测算采用'+(c.sector.mode==='upper'?'外协上限法':'仅计明确转单量')+'。'},at)
      refresh(b,[sid],'调整产业与计算口径',at)
      break
    }
    case 'org':{
      const {sid,name}=c.org;getSector(sid)
      requireValue(!b.orgs.some(o=>o.id!==c.oid&&o.sid===sid&&o.name===name),'该产业已有同名主体')
      if(['园区','产业部门'].includes(c.org.kind))requireValue(!b.orgs.some(o=>o.id!==c.oid&&o.sid===sid&&o.kind===c.org.kind),'每个产业仅维护一个同口径园区和一个产业部门')
      const oid=c.oid??id()
      if(c.oid){
        const old=b.orgs.find(o=>o.id===c.oid)
        requireValue(old&&old.sid===sid&&old.kind===c.org.kind,'不能直接更换已有主体的产业和角色')
        Object.assign(old!,c.org)
      }else b.orgs.push({id:oid,...c.org})
      log(b,{sid,title:(c.oid?'更新':'新建')+'档案 · '+name,detail:c.org.about,org:oid},at)
      refresh(b,[sid],'更新主体资料',at)
      break
    }
    case 'record':{
      const org=b.orgs.find(o=>o.id===c.items[0].org)
      requireValue(org,'请先选定主体')
      const s=getSector(org.sid)
      let interview: Interview|undefined
      if(c.call){
        requireValue(b.demo&&c.call.org===org.id&&c.items.every(i=>i.org===org.id),'演练回访只能写入对应的演练档案')
        if(c.call.inquiry)requireValue(getInquiry(c.call.inquiry).sid===s.id,'回访和研判不匹配')
        requireValue(c.call.lines.some(l=>l.speaker==='company'&&!l.cut),'没有完整的企业答复')
        interview={id:id(),at,sid:org.sid,...c.call}
        b.interviews.push(interview)
      }
      const active=currentFacts(b.facts)
      const refs:string[]=[],summary:string[]=[]
      const initial=interview?interviewNotes(interview.lines,s):[]
      for(const item of c.items){
        const rowOrg=b.orgs.find(o=>o.id===item.org)
        requireValue(rowOrg&&rowOrg.sid===s.id,'请按产业分别入库')
        requireValue(item.date<=day,'记录日期不能晚于今天')
        const {resolution,...entry}=item
        if(entry.origin==='测算假设')entry.trust='inferred'
        const related=active.filter(f=>f.org===entry.org&&f.metric===entry.metric)
        const replaces=resolution==='replace'&&entry.trust!=='inferred'?related.map(f=>f.id):[]
        const f:Fact={...entry,id:id(),sid:s.id,createdAt:at,actor:b.owner,replaces,interview:interview?.id}
        if(f.correction){
          if(interview||f.correction.prior===f.value)delete f.correction
          else if(f.trust!=='inferred')f.trust='reported'
        }
        if(interview){
          // A correction never changes what the speaker actually said.
          const original=initial.find(n=>n.metric===f.metric)
          const prior=original?.value??(f.metric==='note'?f.quote:undefined)
          if(prior!==undefined&&prior!==f.value)f.correction={prior,note:interview.correctionNote}
          f.trust='reported'
          f.origin='语音回访'
        }
        b.facts.push(f);refs.push(f.id)
        const prev=replaces.length&&related.length&&!isText(f.metric)?displayValue(related[0],s)+' → ':''
        summary.push(label(f.metric,s)+' '+prev+displayValue(f,s)+(f.correction?'（经办人校订，初记 '+displayValue({...f,value:f.correction.prior},s)+'）':''))
      }
      const reason=c.reason||org.name+(interview?'回访':'更新')+' · '+summary.slice(0,2).join('，').slice(0,130)
      log(b,{sid:s.id,title:(interview?'确认回访 · ':'更新证据 · ')+org.name,detail:summary.join('，').slice(0,1200),org:org.id,refs,inquiry:interview?.inquiry},at)
      if(c.task){
        const t=getTask(c.task)
        requireValue(t.sid===s.id&&t.status==='open'&&t.kind==='verify','这项核查已结束或不适用')
        if(t.followTrial){
          requireValue(!interview&&c.items.length===1&&c.items[0].metric==='landed'&&c.items[0].org===t.org&&c.items[0].trust==='verified'&&c.items[0].origin==='项目记录','首单需核对采购凭证，单独记录实际本地采购量')
        }
        t.status='done';t.outcome={at,summary:reason,purchaseFact:t.followTrial?refs[0]:undefined}
        log(b,{sid:s.id,title:'完成 · '+t.title,detail:reason,action:t.id,refs,inquiry:t.inquiry},at)
      }
      refresh(b,[s.id],reason,at)
      break
    }
    case 'decide':applyDecision(b,getInquiry(c.inquiry),c.kind,c.reason,at);break
    case 'action':{
      const {type,adopt,...fields}=c
      getSector(c.sid)
      const q=c.inquiry?getInquiry(c.inquiry):undefined
      if(q)requireValue(q.sid===c.sid,'研判与行动的产业不一致')
      if(c.org)requireValue(b.orgs.some(o=>o.sid===c.sid&&o.id===c.org),'主体与产业不匹配')
      checkFacts(b,c.sid,c.refs)
      const existing=b.actions.filter(t=>t.sid===c.sid&&(t.status==='open'||t.status==='paused'))
      requireValue(!existing.some(t=>t.title===c.title),'已有同名行动，直接跟进即可')
      if(c.repeatOf){
        const prior=getTask(c.repeatOf)
        requireValue(c.kind==='monitor'&&prior.status==='done'&&prior.sid===c.sid&&prior.org===c.org&&!!prior.followTrial&&!!prior.outcome?.purchaseFact,'请选择已核首单对应的采购企业')
        requireValue(!existing.some(t=>t.repeatOf===c.repeatOf),'这家企业已有采购核查在进行')
      }
      if(c.recheckOf){
        const prior=getTask(c.recheckOf)
        requireValue(c.kind==='pilot'&&prior.kind==='pilot'&&prior.sid===c.sid&&prior.status==='done'&&
          prior.outcome?.deliveries?.some(d=>!d.passed&&c.participants?.includes(d.org)),'复验须对应上一轮退回的企业')
      }
      if(c.followTrial){
        const prior=getTask(c.followTrial)
        requireValue(prior.sid===c.sid&&prior.kind==='pilot'&&prior.status==='done'&&c.kind==='verify'&&!!c.org&&!!prior.participants?.includes(c.org),'请核实试单与参与企业')
        requireValue(!b.actions.some(a=>a.followTrial===c.followTrial&&a.org===c.org&&a.status!=='withdrawn'),'该企业已有首单跟踪记录')
      }
      if(c.kind==='pilot'){
        requireValue(!existing.some(t=>t.kind==='pilot'),'已有试单在进行')
        requireValue(c.target!=null,'请设置试单目标')
      }
      const t:Action={...fields,id:id(),createdAt:at,status:'open',version:q?.versions.at(-1)?.id}
      if(t.kind==='pilot'){
        const a=assess(b,t.sid,undefined,day)
        const d=diagnose(a)
        t.baseline=a.waitAvg??undefined
        t.plannedCost=d.cost.n
        t.plannedSamples=a.rules.samples
        if(t.participants){
          requireValue(t.participants.length>0&&unique(t.participants).length===t.participants.length&&t.participants.every(x=>a.local.some(o=>o.id===x)),'试单对象不属于当前产业')
          t.plannedHours=a.batchHours.n==null?undefined:a.batchHours.n*t.participants.length
          const selected=a.slow.filter(w=>t.participants?.includes(w.org.id))
          if(selected.length)t.baseline=+(selected.reduce((n,x)=>n+x.current,0)/selected.length).toFixed(2)
        }else t.plannedHours=a.trialHours??undefined
      }
      if(adopt&&q)applyDecision(b,q,'采纳',c.note,at)
      b.actions.push(t)
      log(b,{sid:t.sid,title:'发起 · '+t.title,detail:t.note,refs:t.refs,action:t.id,inquiry:t.inquiry,org:t.org},at)
      break
    }
    case 'editAction':{
      const t=getTask(c.action)
      requireValue(t.status==='open'||t.status==='paused','已结束的行动保留原记录')
      const old=t.owner+' · '+t.due+' · '+t.title
      t.title=c.title;t.owner=c.owner;t.note=c.note;t.due=c.due
      log(b,{sid:t.sid,title:'调整行动 · '+t.title,detail:old+' → '+t.owner+' · '+t.due+' · '+t.title,refs:t.refs,action:t.id,inquiry:t.inquiry},at)
      break
    }
    case 'finish':{
      const t=getTask(c.action)
      requireValue(t.status==='open','请先恢复这项行动')
      requireValue(!t.followTrial,'请通过首笔采购核对凭证后完成')
      let orderFact:string|undefined
      const receipt=c.result.transaction
      if(t.repeatOf||receipt){
        requireValue(t.repeatOf,'这笔采购需要关联首单核查')
        requireValue(receipt,'请先核对本次订单和签收记录')
        requireValue(t.kind==='monitor'&&!!t.org&&!c.result.deliveries,'请按对应的采购与签收记录核查')
        const primary=getTask(t.repeatOf)
        const owner=b.orgs.find(o=>o.id===t.org)
        const first=b.facts.find(f=>f.id===primary.outcome?.purchaseFact)
        requireValue(first,'请先核对原首单')
        requireValue(owner,'采购方不在当前档案中')
        requireValue(owner.id===primary.org,'请先核对原首单')
        const history=b.actions.filter(x=>x.repeatOf===primary.id&&!!x.outcome?.transaction).map(x=>x.outcome!.transaction!)
        requireValue(receipt.day<=day&&receipt.day>=first.date&&history.every(h=>h.day<=receipt.day),'核对日不能早于上一次记录或晚于今天')
        const normalize=(x:string)=>x.normalize('NFKC').toLowerCase().replace(/\s/g,'')
        requireValue([first,...history].every(h=>normalize(h.source)!==normalize(receipt.source)),'同一凭证不能重复累计，请核对本次单号')
        requireValue(receipt.quantity===0?receipt.received==null&&receipt.agreed==null:!!receipt.received&&!!receipt.agreed,'有采购时请填写本批约定交期和实际签收用时')
        const s=getSector(t.sid)
        const text=summaryOf(receipt,owner,s)
        const fact:Fact={id:id(),metric:'progress',org:owner.id,sid:s.id,value:text,date:receipt.day,trust:'verified',origin:'项目记录',
          days:0,source:receipt.source,quote:receipt.note,scope:receipt.quantity?'本次 '+String(receipt.quantity)+' '+s.unit+' 的签收用时 · 不含首单，不追加年可转量':'本次采购核查 · 当前无新增订单',
          replaces:[],actor:b.owner,createdAt:at}
        b.facts.push(fact)
        orderFact=fact.id
        t.refs=unique([...t.refs,fact.id])
        c.result.summary=text
      }
      if(c.result.deliveries){
        const entries=c.result.deliveries
        requireValue(t.kind==='pilot'&&!!entries.length&&entries.length===t.participants?.length&&new Set(entries.map(t=>t.org)).size===entries.length&&entries.every(d=>t.participants?.includes(d.org)),'回单企业与所发试单不一致')
        c.result.days=+(entries.reduce((s,v)=>s+v.days,0)/entries.length).toFixed(2)
        c.result.count=entries.length
        c.result.pass=entries.filter(r=>r.passed).length
      }
      if(t.kind==='pilot') requireValue(c.result.count!=null&&c.result.days!=null&&c.result.pass!=null,'试单要记录总批次、通过批次和实际周期')
      t.status='done';t.outcome={at,...c.result,orderFact}
      log(b,{sid:t.sid,title:'完成 · '+t.title,detail:c.result.summary,refs:t.refs,action:t.id,inquiry:t.inquiry},at)
      if(t.kind==='pilot'){
        const a=assess(b,t.sid,{},day), d=diagnose(a)
        log(b,{sid:t.sid,actor:'梦泽',title:'更新策略 · '+d.action,detail:d.sub,refs:unique([...t.refs,...a.slow.flatMap(w=>w.refs)]),action:t.id,inquiry:t.inquiry},at)
      }
      break
    }
    case 'pause':{
      const t=getTask(c.action)
      requireValue(c.resume?t.status==='paused':t.status==='open','当前状态不允许此操作')
      t.status=c.resume?'open':'paused'
      log(b,{sid:t.sid,title:(c.resume?'恢复 · ':'暂停 · ')+t.title,detail:c.reason,refs:t.refs,action:t.id,inquiry:t.inquiry},at)
      break
    }
  }
}
