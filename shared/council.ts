import type {Book,Observation} from './types.ts'
import {assess,priority,type Assessment} from './analysis.ts'
import {initiative} from './initiative.ts'
import {num,pct,unique} from './format.ts'

export const priorityRule='先处理未达标的试单。投产或工艺目标下，先查对应的承接或技术缺口。其余依次查共性难题、落地阻碍、证据缺口、达标跟踪和日常观察。同类看超期范围与时长，再参考县域初判。'
const groupNames=['日常观察','达标跟踪','缺少证据','落地受阻','共性难题','试点待查']
export function agenda(a:Assessment){
  const {s,blocked,slow,waitAvg,targetAvg,impact,purchase:p,pilot}=a
  const {d,score,rank,why,matching}=priority(a)
  const group=rank===3&&d.operational==='存量盘活'?'存量闲置':groupNames[rank]
  const next=initiative(a)
  const gap=a.gaps[0]
  const short=blocked[0]
  const units=short?.m==='power'?' kVA':' ㎡'
  const waiting=slow.length+' 家企业'+s.process+'超期'
  let action=d.action,measure=d.initial,text=d.sub,refs=d.refs
  if(pilot){
    action='跟进'+pilot.title
    measure=num(pilot.plannedSamples??pilot.participants?.length)+' 批待复盘'
    text=next.note
    refs=pilot.refs
  }else if(impact){
    const outcome=a.result!.outcome!
    const orders=p?.orders
    measure=orders&&orders.stage!=='empty'?orders.count+' 笔采购 · '+orders.amount:p?.n!=null?'首笔采购 '+num(p.n)+' '+s.unit:outcome.count+' 批试单 · 平均 '+num(outcome.days)+' 天'
    text=orders?.cross?orders.cross.source+'反馈“'+orders.cross.words.slice(0,68)+'”。'+orders.next:p?p.desc:impact.note
    refs=unique([...a.result!.refs,...(p?[p.expected.id,...(p.invoice?[p.invoice.id]:[]),...(orders?.refs??[])]:[])])
  }else if(a.bottleneck){
    measure=waiting
    text=s.process+'平均 '+num(waitAvg)+' 天，企业希望 '+num(targetAvg)+' 天。'+(next.kind==='pilot'?next.note:d.sub.split('。').slice(1).join('。'))
    refs=unique([...slow.flatMap(w=>w.refs),...a.slots.refs,...a.batchHours.refs])
  }else if(short){
    measure=(short.m==='power'?'电力':'厂房')+'还差 '+num(-short.rest!,3)+units
    action=short.m==='power'?'核实增容到位时间':'核实可交付厂房'
    text=(a.park?.name||'园区')+'可用 '+num(short.available.n,3)+units+'，'+(a.lead?.name||'项目')+'需要 '+num(short.need,3)+units+'。'+(short.m==='power'?'先核增容日期，再与项目方谈分期。':'先查交付日期和可连片使用的面积。')
    refs=short.refs
  }else if(d.operational==='存量盘活'||d.operational==='投产留存'){
    measure=d.operational==='存量盘活'?'厂房使用率 '+pct(d.occupancy.n):'项目投产率 '+pct(d.operating.n)
    text=d.operational==='存量盘活'?'产值下降且厂房使用率低于本地观察线。先查空置空间和存量企业订单。':'投产率低于本地观察线。先逐项确认项目进度，区分延期与退出。'
  }else if(rank===2&&gap){
    measure=gap.org.name+' · '+gap.type
    action='核实'+gap.org.name+'的项目条件'
    text=gap.why+'。'+gap.question
    refs=gap.refs
  }else if(next.probe){
    measure='仅 '+waiting
    action='再核对一家企业的'+s.process+'用时'
    text=slow[0].org.name+'反映'+s.process+'要 '+num(slow[0].current)+' 天。请'+next.probe.name+'补充实际和期望用时，判断是否普遍。'
    refs=slow.flatMap(w=>w.refs)
  }else if(a.verdict==='meet'&&a.lead){
    action=next.title
    measure='订单覆盖率 '+pct(a.load,a.rate)
    text=next.note
    refs=a.relevant
  }
  if(matching&&a.goal==='skills'&&a.slow.length){
    action='核实'+s.process+'能力，寻找工艺伙伴'
    measure=a.slow.length+' 家企业反映'+s.process+'延误'
    text=a.slow[0].org.name+'的'+s.process+'用时 '+num(a.slow[0].current)+' 天，期望 '+num(a.slow[0].target)+' 天。优先核对设备、标准和协作意向。'
    refs=unique([...refs,...a.slow.flatMap(w=>w.refs)])
  }
  return {a,sid:s.id,score,group,rank,why,action,measure,text,refs,next}
}
export type Agenda=ReturnType<typeof agenda>
type Frame=Map<string,Observation>
const ordering=(frame:Frame,ids:string[])=>[...ids].sort((x,y)=>(frame.get(y)?.score??0)-(frame.get(x)?.score??0))
const same=(list:string[],other:string[])=>list.length===other.length&&list.every((k,i)=>other[i]===k)

/** Recover the last change in order from saved observations. Preserve ties
 * in sector registration order. Never fill an earlier observation using today's data. */
export function council(b:Book,ids?:string[]){
  const sectors=b.sectors.filter(s=>!ids||ids.includes(s.id))
  const keys=sectors.map(s=>s.id)
  const rows=keys.map(s=>agenda(assess(b,s))).sort((a,b)=>b.score-a.score)
  const order=rows.map(k=>k.sid)
  const names=Object.fromEntries(sectors.map(s=>[s.id,s.name]))
  const batches:Observation[][]=[]
  for(const item of b.observations??[]){
    if(!keys.includes(item.sid))continue
    const last=batches.at(-1)
    if(!last||last[0].at!==item.at||last.some(x=>x.sid===item.sid))batches.push([item])
    else last.push(item)
  }
  let before:Frame|undefined
  let shift:Observation|undefined
  let latest:Frame=new Map()
  for(const group of batches){
    const old=latest
    latest=new Map(old)
    for(const x of group)latest.set(x.sid,x)
    if(old.size!==keys.length)continue
    const start=ordering(old,keys),end=ordering(latest,keys)
    if(!same(start,end)){
      before=old
      shift=group.find(x=>start.indexOf(x.sid)!==end.indexOf(x.sid))??group[0]
    }
  }
  if(!same(order,ordering(latest,keys))){before=undefined;shift=undefined}
  const was=before?ordering(before,keys):order
  const moved=!!before&&!same(was,order)
  const changedLeader=moved&&was[0]!==order[0]
  const cause=shift?.action?b.actions.find(t=>t.id===shift?.action):undefined
  // An action may have been completed later. Only cite an outcome which
  // was already on file the moment the order changed.
  const finished=cause?.outcome&&shift&&cause.outcome.at<=shift.at?cause.outcome:undefined
  const trial=cause?.kind==='pilot'&&finished?.days!=null?cause:undefined
  const actionPhase=trial?'试单复盘前':finished?'行动复盘前':'上次调整前'
  let moveNote=''
  if(shift&&before){
    const first=names[order[0]],subject=names[shift.sid]
    const lead=before.get(shift.sid)!
    if(shift.reason.startsWith('调整发展目标')){
      moveNote=shift.reason.split('。')[0]+'。'
    }else if(trial&&finished){
      const goal=trial.target
      const effective=lead.wait!=null&&goal!=null
      const pass=shift.score<2e6
      const change=effective?'从 '+num(lead.wait)+' 天变为 ':''
      moveNote=subject+' '+num(finished.count)+' 批试单'+(pass?'达标':'待复核')+'，平均用时'+change+num(finished.days)+' 天。'
    }else if(lead.firms.length!==shift.firms.length){
      moveNote=subject+'超期企业由 '+lead.firms.length+' 家变为 '+shift.firms.length+' 家。'+shift.proposal+'。'
    }else{
      moveNote=subject+'的记录有更新。'+shift.proposal+'。'
    }
    if(changedLeader)moveNote+=first+'排到首位。'
  }
  const summary=rows.map((x,i)=>(i+1)+'．'+x.a.s.name+' · '+x.action+'。'+x.text).join('\n')
  return {rows,order,latest,before,was,moved,changedLeader,moveNote,actionPhase,shift,trial,cause,summary}
}
export type Council=ReturnType<typeof council>
