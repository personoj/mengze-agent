import {goals,focusGoal,references,inOrder,type Goal} from './planning.ts'
import {assess,priority} from './analysis.ts'
import {agenda,council} from './council.ts'
import {num,pct,unique} from './format.ts'
import type {Book,Inquiry} from './types.ts'

export type Assignment={
 id:string,at:string,actor:string,goal:Goal,sid:string,inquiry:string,questionFromUser?:string,
 title:string,reason:string,guard:string,focus:string,question:string,check:string,
 docs:string[],refs:string[],order:string[],version?:string,study:string,target?:string,
}
export function untested(b:Book,sid:string){
 const a=assess(b,sid)
 const row=a.pending.find(r=>r.estimated&&!r.missing)
 const base=row?+(a.volume-row.amount).toFixed(6):a.volume
 const required=a.threshold!=null?+Math.max(0,a.threshold-base).toFixed(6):undefined
 return {a,row,base,required}
}
export function proposal(b:Book,sid:string){
 const {a,row,base,required}=untested(b,sid)
 const {goal,s,study}=a
 const agendaItem=agenda(a)
 const {d,matching}=priority(a)
 const docs=inOrder(references(b),goal).filter(p=>!['history','enterprise'].includes(p.topic))
 const stock=docs.find(p=>p.topic==='stock'||p.topic==='industrial')
 const service=docs.find(p=>p.topic==='shared')
 const external=docs.find(p=>p.topic==='corridor')
 const lead=a.lead?.name||s.line,problem=a.blocked[0]
 const delay=a.slow.length&&a.waitAvg!=null?a.slow.length+' 家企业等'+s.process+'，平均用时 '+num(a.waitAvg)+' 天。':''
 const movement=d.growth!=null&&d.shareBefore.n!=null&&d.share.n!=null?'产值'+(d.growth>0?'增长 '+pct(d.growth):d.growth<0?'下降 '+pct(-d.growth):'持平')+'，本地配套率从 '+pct(d.shareBefore.n)+' 变为 '+pct(d.share.n)+'。':''
 const lens=study.kind==='待定'?'县域统计待补。':study.kind+'初判，'+study.focus+'。'
 let title=agendaItem.action,reason=agendaItem.text,question=a.gaps[0]?.question??a.next,check=a.next
 let focus=study.focus,guard=stock?'先核现有厂房与配套，再评估新增空间需求。':'用地条件仍需核实，不能据此承诺选址。'
 if(a.pilot||a.impact){
   title=agendaItem.action
   reason=a.impact?a.impact.note:agendaItem.text
   check=a.impact?a.purchase?.orders?.next||a.purchase?.status||a.impact.title:'逐批核实交付、验收和成本'
   question=a.impact?'交样提速后，本地采购和按时交付有没有跟上？':'试单有没有让企业按时收到样品？'
   focus=a.impact?'跟踪采购与交付':'跟踪本地服务'
   guard='试单只验证这一轮的交付能力。大货采购与复购要另取凭证。'
 }else if(problem){
   const short=problem.m==='power'?'电力':'厂房',u=problem.m==='power'?' kVA':' ㎡'
   title='先补'+lead+'的'+short+'缺口'
   reason=(d.operating.n!=null?'投产率 '+pct(d.operating.n)+'。':'')+(a.park?.name||'园区')+'可用 '+num(problem.available.n)+u+'，项目需要 '+num(problem.need)+u+'，还差 '+num(-problem.rest!)+u+'。'
   question=(a.park?.name||'园区')+'什么时候能补足 '+num(-problem.rest!)+u+'？'
   check='取得可交付时间和书面凭据，再谈分期。'
   focus='核实要素兑现时间'
   if(stock)guard=stock.topic==='stock'?'先盘点现有配套，核实能否调剂，再谈扩容。':stock.lesson
 }else if(matching&&goal==='skills'){
   title='找一家能做'+s.service+'的伙伴'
   reason=agendaItem.text
   question=s.process+'慢，缺的是设备、技术，还是排期？'
   check='向'+(a.provider?.name||'服务机构')+'核对工艺、检具、可用机时和资质。'
   focus='查找技术协作伙伴'
   guard=external?'从都市圈联合研发联系入手，先查合作资质与服务能力。':'先核实本地服务供给，再查同类技术合作。'
 }else if(row){
   title='核清订单，再决定要不要引'+s.line
   reason=movement+delay
   if(!reason)reason=row.org.name+'提供了外协总量，尚未说清能转回多少。'
   question=row.org.name+'的 '+num(row.gross.n)+' '+s.unit+' 外协，未来一年有多少能转回本地？'
   check=required!=null&&required>0?'其余企业合计 '+num(base,3)+' '+s.unit+'。'+row.org.name+'至少要能转 '+num(required,3)+' '+s.unit+'，才够约谈。':'扣除客户指定量，确认实际可以转回的订单。'
   focus='核实可转订单'
   if(service)guard=a.slow.length?'同时核对'+row.org.name+'的'+s.process+'交期，看能否先用'+s.service+'解决。':'先比较'+s.service+'与引进新线。'+(stock?'新线先核现有厂房能否承接。':'用地适用范围待查。')
 }else if(a.bottleneck){
   title=a.verdict==='hold'&&a.readiness?'先试'+s.service+'，暂缓引进新线':agendaItem.action
   reason=delay+(a.target!=null?'目标 '+num(a.target)+' 天。':'')+(a.provider&&a.slots.n!=null?a.provider.name+'有 '+num(a.slots.n)+' 小时空档。':'')
   check=a.readiness?'核实参与意愿，试单后逐批核对是否按时交付。':agendaItem.text
   question='本地企业能不能先把'+s.process+'周期缩短？'
   focus='验证共同需求'
   if(service)guard='先做小批量验证，核验质量和成本后再扩大。'
 }else if(d.growth!=null&&d.diff!=null&&d.diff<0){
   reason=movement
 }
 if(!docs.length)guard='还缺适用的规划依据。先核对来源与适用范围。'
 const note=docs.find(p=>b.papers?.some(k=>k.id===p.id))
 if(service&&row&&a.slow.length&&goal==='supply'&&b.readings?.findLast(r=>r.doc===service.id)?.used){
   guard=(service.mark?'按“'+service.mark+'”的方向，':'')+'再问'+row.org.name+s.process+'要等几天，和另 '+a.slow.length+' 家对照。'
 }
 if(note)guard='另核“'+note.quote.slice(0,28)+(note.quote.length>28?'…':'')+'”对本项目的影响。'
 const refs=unique([...agendaItem.refs,...a.relevant,...d.refs,...a.slow.flatMap(w=>w.refs)])
 return {goal,sid,title,reason,question,check,guard,focus,docs:docs.map(p=>p.id),refs,study:lens,policy:docs,stock,service,external}
}
export function directionSheet(b:Book,q:Inquiry){
 const last=b.assignments?.findLast(x=>x.inquiry===q.id)
 if(!last)return
 const outdated=last.target!==b.targets?.at(-1)?.id
 const v=q.versions.at(-1)
 const role=last.goal===focusGoal(b)?'本期目标':'此前目标'
 return {last,outdated,evolved:last.version!==v?.id,role}
}
export function createAssignment(b:Book,sid:string,inquiry:string,id:string,at:string):Assignment{
 const p=proposal(b,sid)
 return {id,at,actor:b.owner,goal:p.goal,sid,inquiry,title:p.title,reason:p.reason,guard:p.guard,
   check:p.check,question:p.question,focus:p.focus,study:p.study,refs:p.refs,docs:p.docs,order:council(b).order,
   version:b.inquiries.find(q=>q.id===inquiry)?.versions.at(-1)?.id,target:b.targets?.at(-1)?.id}
}
export function assignmentLine(b:Book,sid:string){
 const p=proposal(b,sid)
 const sources=p.policy.slice(0,3).map(x=>'《'+x.short+'》'+x.index+'，'+x.quote).join('。')
 return '本期目标是'+goals[p.goal].label+'。'+p.study+p.title+'。'+p.reason+p.guard+'任务条件为“'+p.check+'”。'+(sources?'相关材料摘句。'+sources:'')
}
