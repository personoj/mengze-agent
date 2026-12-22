import type { Book, ActionKind, Inquiry } from './types.ts'
import type { ActionDraft } from './schema.ts'
import { diagnose } from './analysis.ts'
import type { Assessment, Gap } from './analysis.ts'
import { num, plus, today, unique } from './format.ts'

// The map, the result sheet and the county view all return to this same action.
export function purchaseDraft(b:Book,a:Assessment,q?:Inquiry,extra=false):ActionDraft|undefined{
  const p=a.purchase,t=a.result
  if(!p||!t||p.stale||p.pending)return
  const {org,expected,amount}=p
  const base={type:'action' as const,sid:a.s.id,org:org.id,owner:b.owner,inquiry:q?.id}
  if(p.n==null)return {
    ...base,kind:'verify',followTrial:t.id,title:'核对'+org.name+'的首笔本地采购',
    note:'向'+org.name+(org.person?'的'+org.person.split(' · ')[0]:'')+'核对试单后的首笔采购。查验脱敏采购单、供货方和下单量。原记录中的 '+amount+' 是一年内可转回本地的意向量。若仍未下单，核对报价、资质和排产。',
    due:plus(today(),30),refs:unique([expected.id,...t.refs])}
  const orders=p.orders
  if(orders?.investigate&&!extra)return {...base,kind:'verify',org:orders.who.id,title:orders.task,note:orders.ask,
    refs:unique([p.invoice!.id,expected.id,...orders.refs,...t.refs]),due:plus(today(),3)}
  const zero=(orders?.sum??p.n)===0
  return {...base,kind:'monitor',repeatOf:p.follow!.id,title:(zero?'核实未转单原因 · ':'跟踪复购 · ')+org.name,
    note:zero?'对照外地报价、供应商准入文件、账期和实际下单时间，查明未采购的首要原因。':'核对下一笔本地订单与签收凭证，分别记录该笔大货约定和实际交付天数。打样用时单独保留。',
    due:plus(today(),zero?7:30),refs:unique([p.invoice!.id,expected.id,...(p.orders?.refs??[]),...t.refs])}
}
export function exceptionDraft(b:Book,a:Assessment,q?:Inquiry):ActionDraft|undefined{
  const check=a.impact?.check
  if(!check||!a.result)return
  const base={type:'action' as const,sid:a.s.id,owner:b.owner,inquiry:q?.id,org:check.shop.id,title:check.titleForTask,note:check.details,
    refs:unique([...a.result.refs,...a.slots.refs,...a.batchHours.refs])}
  if(check.retry)return {...base,kind:'pilot',target:a.impact!.goal,participants:[check.buyer.id],recheckOf:check.trial,due:plus(today(),Math.ceil(a.impact!.goal))}
  return {...base,kind:'verify',due:plus(today(),3)}
}
export function taskDraft(b:Book,a:Assessment,kind:ActionKind,q?:Inquiry,gap?:Gap):ActionDraft{
  const s=a.s, d=diagnose(a)
  const orgs=a.slow.map(w=>w.org.name).join('、')
  const base:ActionDraft={type:'action',sid:s.id,kind,owner:b.owner,inquiry:q?.id,title:'',note:'',due:plus(today(),3),refs:[]}
  if(kind==='verify'){
    const g=gap??a.gaps[0]
    return {...base,org:g?.org.id,title:g?'核实'+g.org.name+'的'+(g.metric==='open'?'可转单量':'最新情况'):'核对'+s.name+'的项目条件',note:g?.question??'请核对原始材料并标明统计口径。',refs:g?.refs??a.relevant,due:plus(today(),1)}
  }
  if(kind==='pilot'){
    if(a.impact?.check?.retry)return exceptionDraft(b,a,q)!
    const remaining=a.impact&&a.impact.quality&&a.impact.met&&a.impact.withinBudget&&!a.impact.enough&&a.result?.org===a.provider?.id?a.impact.samples-a.impact.accepted:0
    const target=remaining&&a.impact?a.impact.goal:a.target??7
    const additions=remaining&&a.s.name==='食品包装'&&a.slow.length>0?
      [...a.slow].sort((x,y)=>Number(a.result?.participants?.includes(x.org.id)??false)-Number(a.result?.participants?.includes(y.org.id)??false)).slice(0,remaining):undefined
    return {...base,org:a.provider?.id,target,participants:additions?.map(x=>x.org.id),title:(a.completedTrial?'扩大':a.impact?.met&&a.impact.quality?'追加':'')+s.service+'试单',note:`请${a.provider?.name??'本地服务方'}与${additions?.map(w=>w.org.name).join('、')||orgs||'需求企业'}确认 ${additions?.length??a.testBatches} 批小单，锁定机时和保密范围。以材料齐备为起点，记录每批${s.process}天数和验收结果，目标 ${num(target)} 天内交付。`,refs:unique([...a.slow.flatMap(w=>w.refs),...(d.paths.find(p=>p.key==='pilot')?.refs??[])]),due:plus(today(),14)}
  }
  if(kind==='meet')return {...base,org:a.lead?.id,title:'对接'+(a.lead?.name??s.line),note:`联系${a.lead?.person||'项目方'}，核实订单承诺、可分期投产安排和厂房要求。${a.line}`,refs:a.relevant}
  if(kind==='upgrade')return {...base,org:a.provider?.id,title:'评估'+s.solution,note:`请${a.provider?.name??'本地企业'}拆解排队、换线与检验用时，核对投入、产能和停机损失。`,refs:d.paths.find(p=>p.key==='upgrade')!.refs,due:plus(today(),7)}
  if(kind==='monitor')return {...base,title:d.action,note:d.sub+ (a.impact&&!a.impact.withinBudget?'请核实工时、耗材、返工与超支原因，谈妥报价后再决定是否扩大。':a.impact?'请追加试单样本并复核报价与稳定性。':'请走访相关企业，带回分环节记录。'),refs:unique([...d.refs,...a.slow.flatMap(w=>w.refs)]),due:plus(today(),7)}
  return base
}
