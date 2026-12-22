import { useState } from 'react'
import { ArrowRight, CircleCheck, CircleX, Clock, FileCheck2, History, ReceiptText } from 'lucide-react'
import type { Assessment } from '../../shared/analysis.ts'
import type { Action, Inquiry } from '../../shared/types.ts'
import { mmdd, num, pct } from '../../shared/format.ts'
import { exceptionDraft,purchaseDraft } from '../plans.ts'
import { Type } from '../Type.tsx'
import { Badge, Button, Field, Mark, Sheet } from '../ui.tsx'
import { useDesk } from '../store.tsx'
import { Fulfilment } from '../freight/Ledger.tsx'
import { Pouch } from '../press/pouch.tsx'
import { sampleRecords } from '../press/Receipt.tsx'
import { Replay } from '../Replay.tsx'
import './result.css'

function delta(a:Assessment){
  const t=a.impact!,out=a.result!.outcome!
  if(t.improvement===0)return a.s.process+'平均用时仍为 '+num(out.days,2)+' 天'
  const verb=t.improvement==null?'平均用时':t.improvement>0?'缩短到':t.improvement<0?'延长到':'仍为'
  return a.s.process+(t.improvement!=null?'平均用时':'')+(t.improvement==null?'':'从 '+num(t.baseline)+' 天')+verb+' '+num(out.days,2)+' 天'
}
export function ResultShelf({a}:{a:Assessment}){
  const {b,show}=useDesk()
  const review=a.impact!,t=a.result!,purchase=a.purchase,out=t.outcome!
  const [shelf,reviewSamples]=useState(false)
  if(purchase?.orders&&!shelf)return <Fulfilment a={a} view={()=>reviewSamples(true)}/>
  const org=b.orgs.find(o=>o.id===t.org)
  const rows=t.participants?.length&&out.deliveries?.length?sampleRecords(b,t,true):[]
  const original=t.recheckOf&&rows.length===1?b.actions.find(x=>x.id===t.recheckOf):undefined
  const earlier=original?sampleRecords(b,original,true):[]
  const priorIndex=earlier.findIndex(r=>r.org===rows[0]?.org)
  const prior=earlier[priorIndex]
  const inspect=()=>show({type:'task',id:t.id})
  const issue=rows.find(r=>!r.passed)??rows.find(r=>r.days>review.goal)
  const check=review.check
  const note=check?check.focus+(check.retry?'其余批次的验收记录保留。':review.late.length?review.late.length+' 批超过目标交期。':'先暂停扩围。'):!review.quality?(issue?.name??'本轮试单')+'有未通过的样品。'+(review.late.length?review.late.length+' 批未能在 '+num(review.goal)+' 天内交付。':'交期虽达标，仍要查清质量问题。'):
    !review.met?review.late.length?review.late.length+' 批超过 '+num(review.goal)+' 天，逐批复盘超时环节。':'平均交期仍超过 '+num(review.goal)+' 天，需核查排队环节。':
    !review.withinBudget?'交期和质量达标，实际支出超预算 '+num(out.cost!-t.plannedCost!,2)+' 万元。':
    !review.enough?'已连续通过 '+review.accepted+' 批，还需 '+(review.samples-review.accepted)+' 批才能判断是否扩大。':
    (rows.length||out.count)+' 批全部通过验收，'+(rows.length?'每一批都在 '+num(review.goal)+' 天内交样。':'平均周期达到 '+num(review.goal)+' 天目标。')
  return <>
    <div className="row spread result-eyebrow"><span className="kicker row"><i className="pulse"/>试单复盘{org&&<span>·　{org.name}</span>}</span>{purchase?.orders&&<button onClick={()=>reviewSamples(false)}>回到采购跟踪</button>}<button onClick={inspect}>查看回单</button></div>
    <h2 className="delivery-delta">{!prior&&review.improvement!=null&&review.improvement!==0?<><Type>{a.s.process}平均用时</Type><Type>{delta(a).slice((a.s.process+'平均用时').length)}</Type></>:<Type>{prior?rows[0].name+'复验'+(rows[0].passed?'通过':'未通过')+'，'+num(rows[0].days)+' 天交样':delta(a)}</Type>}</h2>
    <p><Type>{note}</Type></p>
    {rows.length?<div className={'shelf '+(rows.length===1?'one':'')+(rows.length>3?' many scrollable':'')}>
      {prior&&original&&<>
        <button onClick={()=>show({type:'task',id:original.id,sample:priorIndex})} style={{'--delay':'80ms'} as React.CSSProperties} className="shelf-unit late before-retake" aria-label="回看上轮退回样品">
          <span className="shelf-flag"><CircleX size={14}/>上轮退回</span>
          <Pouch job={{id:prior.org,name:prior.name,style:prior.style,title:prior.title,active:true}}/>
          <span className="shelf-slip"><span>{prior.name}</span><span><b>{num(prior.days)} 天</b></span></span>
        </button>

      </>}
      {rows.slice(0,30).map((r,i)=>{
        const ok=r.passed&&r.days<=review.goal
        const Icon=!r.passed?CircleX:ok?CircleCheck:Clock
        return <button key={r.org} onClick={()=>show({type:'task',id:t.id,sample:i})} style={{'--delay':(175+i*110)+'ms'} as React.CSSProperties} className={'shelf-unit '+(ok?'ok':'late')} aria-label={r.name+'回单，'+r.days+'天，'+(!r.passed?'未通过':ok?'通过':'超时')}>
          <span className="shelf-flag"><Icon size={14}/><Type>{!r.passed?'未通过':ok?'按期通过':'超时'}</Type></span>
          <Pouch job={{id:r.org,name:r.name,style:r.style,title:r.title,active:true}}/>
          <span className="shelf-slip"><span><Type>{prior?'本次复验':r.name}</Type></span><span>{!prior&&r.prior!=null&&<><s><Type>{num(r.prior)} 天</Type></s><ArrowRight size={13}/></>}<b><Type>{num(r.days)} 天</Type></b></span></span>
        </button>
      })}
    </div>:<div className="shelf-plain"><span>验收通过 <b>{out.pass} / {out.count} 批</b></span><span>目标 <b>{num(review.goal)} 天</b></span></div>}
    <div className="shelf-ledger">
      <div><span><Type>验收通过</Type></span><b><Type>{out.pass} / {out.count} 批</Type></b></div>
      <div><span><Type>连续达标</Type></span><b><Type>{review.accepted} 批</Type></b></div>
      <div><span><Type>支出 / 预算（万元）</Type></span><b className={review.withinBudget?'':'redtext'}><Type>{num(out.cost,2)} / {num(t.plannedCost,2)}</Type></b></div>
    </div>
  </>
}
export function ResultNext({a,q,launch}:{a:Assessment,q?:Inquiry,launch:(kind:'upgrade'|'pilot'|'monitor'|'verify')=>void}){
  const {b,show,go}=useDesk()
  const review=a.impact!,t=a.result!,purchase=a.purchase,out=t.outcome!
  const track=purchase?.follow
  const origin=purchase?.expected.interview?b.interviews.find(i=>i.id===purchase.expected.interview):undefined
  const replay=origin?.lines.find(l=>l.speaker==='company'&&!l.cut&&l.text.includes(purchase?.expected.quote??''))
  const issue=out.deliveries?.find(d=>!d.passed)??out.deliveries?.find(d=>d.days>review.goal)
  const offender=b.orgs.find(o=>o.id===issue?.org)
  const verified=purchase?.n!=null
  const zero=purchase?.n===0
  const pause=track?.status==='paused'
  const failed=!review.quality||!review.met
  const check=review.check
  const limit=review.withinBudget&&!a.readiness
  const orders=purchase?.orders
  const later=orders&&orders.stage!=='empty'
  const headline=later?orders.title:purchase?verified?(zero?'样品合格了，订单呢？':'首单留下了 '+num(purchase.n)+' '+a.s.unit):purchase.stale?'重新核对首笔采购':purchase.amount+'，能留下多少？':review.title
  const next=later?orders.next:purchase?purchase.stale?purchase.desc:verified?zero?'交期已经达标，暂缓扩围。逐项比对采购价格、供应商资质与账期，再找下一处卡点。':'只确认了首笔订单。下一轮要看这家企业还会不会买，旺季交期还能否稳定。':
    purchase.org.name+(purchase.expected.correction?'的年可转量校订为 ':'说过，未来一年有 ')+purchase.amount+(purchase.expected.correction?'，仍待核实。':' 可以转回本地。')+'样品过关了，还要等首张采购单。':
    check?check.next:!review.quality?(offender?.name??'本轮试单')+'有未通过的样品。先找出返工原因，分清工艺问题和排队问题，再决定要不要改设备。':
    !review.met?'查清插单、换线和送检各花了多久。先试固定排期，再核算技改能节约的工时。':
    !review.withinBudget?'按批核对换版、耗材与返工费用。把单批成本谈清楚，再决定是否扩大。':
    !review.enough?'再追踪同一服务方和交期目标下的连续样本。只有交期、质量、预算都达标才计入。':
    '补一轮旺季样本，核实设备排程、工艺和实际采购能否稳定。'
  const action=later?orders.stage==='stayed'&&!orders.cross&&!b.demo?'安排交叉核查':orders.label:orders?.pending?'继续核查采购':purchase?purchase.stale?'查看采购凭证':zero?'安排未转单核查':verified?'跟踪复购与交付':pause?'查看暂停原因':track?'核对首笔采购':'安排首单核查':check?(check.retry?'安排'+check.verb:check.verb):failed?'核查工艺与排队':!review.withinBudget?'复核试点支出':limit?'核查可用机时':review.enough?'扩大试单':'追加试单'
  const trigger=()=>{
    if(purchase){
      if(orders?.cross?.proof)return show({type:'task',id:orders.cross.proof.id})
      if(orders?.stage==='stayed'&&b.demo&&!orders.cross)return show({type:'call',org:orders.who.id,topic:orders.ask,inquiry:q?.id})
      if(orders?.stale)return show({type:'orders',sid:a.s.id,inquiry:q?.id})
      if(orders?.pending&&!orders.investigate)return show({type:'task',id:orders.pending.id,report:orders.pending.status==='open'})
      if(purchase.stale){go('files',purchase.org.id);return}
      if(!verified&&track)return show({type:'task',id:track.id,report:track.status==='open'})
      const fields=purchaseDraft(b,a,q)
      if(!fields)return
      const open=b.actions.find(t=>t.title===fields.title&&t.sid===a.s.id&&['open','paused'].includes(t.status))
      if(open)return show({type:'task',id:open.id})
      return show({type:'newTask',fields})
    }
    if(check&&!check.retry){
      const existing=a.actions.find(x=>x.title===check.titleForTask&&(x.status==='open'||x.status==='paused'))
      if(existing)return show({type:'task',id:existing.id})
      return show({type:'newTask',fields:exceptionDraft(b,a,q)!})
    }
    launch(check?.retry?'pilot':failed?'upgrade':!review.withinBudget?'monitor':limit?'verify':'pilot')
  }
  return <aside className="insight-right result-next">
    <div className="path-cta">
      <div className="row"><Mark size={23}/> <Type>{orders?.cross?'第二家反馈':purchase?'从样品到订单':'下一步'}</Type></div>
      <h3><Type>{headline}</Type></h3>
      <p><Type>{next}</Type></p>
      {purchase&&<div className="purchase-clue">
        {later?<button onClick={()=>show({type:'orders',sid:a.s.id,inquiry:q?.id})}><FileCheck2 size={16}/><Type>{purchase.org.name} · {orders.count} 笔已核采购 {orders.amount}</Type></button>:verified?<button onClick={()=>show({type:'evidence',id:purchase.invoice!.id})}><FileCheck2 size={16}/>查看核对凭证</button>:
        track?<button onClick={()=>show({type:'task',id:track.id})}><History size={15}/>{track.owner} · {mmdd(track.due)} {pause?'已暂停':'复核'}</button>:
        <><button onClick={()=>show({type:'evidence',id:purchase.expected.id})}>{purchase.org.name} · {mmdd(purchase.expected.date)} </button><Replay line={replay}/></>}
      </div>}
      <Button className="insight-go" onClick={trigger}>{action}</Button>
      {later&&<button className="path-ref" onClick={()=>show({type:'orders',sid:a.s.id,inquiry:q?.id})}>核对更多单据</button>}
      {purchase&&!verified&&track&&<button className="path-ref" onClick={()=>show({type:'task',id:track.id})}>查看核查安排</button>}
    </div>
    <button className="paper lesson handoff-link" onClick={()=>show({type:'handoff',inquiry:q?.id,sid:a.s.id})}>
      <div className="row"><ReceiptText size={17}/><Type>交给下一位经办人</Type></div>
      <b><Type>{q?.versions.at(-1)?.title??a.title}</Type></b>
      <p><Type>{a.load!=null?'订单覆盖率 '+pct(a.load)+'。':''}试单{review.met&&review.quality?'改善了交付，':'仍需复核，'}{a.verdict==='hold'?'新增产能的订单缺口还在。':'保留原研判的依据和后续安排。'}</Type></p>
    </button>
  </aside>
}
