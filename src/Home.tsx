import {pivot} from '../shared/dispatch.ts'
import {invoke,entrust} from './work/dispatch.ts'
import {NotebookPen,Pause,Play} from 'lucide-react'
import {goals,focusGoal} from '../shared/planning.ts'
import {proposal} from '../shared/mandate.ts'
import { Type, Prose, Vignette } from './Type.tsx'
import {receiptFor} from '../shared/relay.ts'
import {ContinueTransfer,TransferLink} from './memory/Relay.tsx'
import { useId } from 'react'
import { DeskDate,ParkModel } from './model/Tearoff.tsx'
import { Dial } from './model/Dial.tsx'
import { ProductMark } from './model/ProductMark.tsx'
import { JournalBook } from './memory/Papers.tsx'
import { Material } from './memory/materials.tsx'
import { HomeRiver } from './model/HomeRiver.tsx'
import { ClipboardCheck, Clock3, Compass, ScanSearch, SunMedium } from 'lucide-react'
import { assess, diagnose, priority } from '../shared/analysis.ts'
import { currentFacts, daysDiff, mmdd, num, pct, relative, today } from '../shared/format.ts'
import type { Action } from '../shared/types.ts'
import { useDesk } from './store.tsx'
import { AskBar, Badge, Button, CallButton, Empty, Mark } from './ui.tsx'
import { purchaseDraft, taskDraft } from './plans.ts'

export function TaskIcon({a}:{a:Action}){
  const {b}=useDesk()
  const id=useId().replace(/\W/g,'')+'action'
  const s=assess(b,a.sid)
  const [energy,site]=s.resources
  const art=(()=>{
    if(a.kind==='verify'&&/配电|用电|电力|增容/.test(a.title)&&energy.available.n!=null&&energy.need!=null){
      const supply=energy.available.n,draw=energy.need
      return <Dial draw={draw} supply={supply} max={Math.max(supply,draw)}/>
    }
    if(a.kind==='upgrade'||a.kind==='meet'&&/选址|厂房|看厂|场地/.test(a.title))return <ParkModel space={site.rest??undefined} power={energy.rest??undefined}/>
    if(a.kind==='pilot'&&a.participants?.length)return <span className="task-pack">{(a.participants||[]).slice(0,2).map((x,i)=><ProductMark sector={s.s} size={32} key={i} index={Math.max(0,s.local.findIndex(o=>o.id===x))}/>)}</span>
    if(a.kind==='meet'||a.kind==='monitor'||a.kind==='pilot')return <DeskDate date={a.due} ink={a.kind==='meet'?'jade':'blue'}/>
    return <svg viewBox="20 1 130 121" aria-hidden="true" className="task-book"><Material id={id}/><JournalBook id={id} chapter={{value:a.due.slice(5).replace('-',' / ')}}/></svg>
  })()
  return <span className={'action-item '+a.kind}>{art}</span>
}
export function TaskRow({a,detail=false}:{a:Action,detail?:boolean}){
  const {b,show}=useDesk()
  const sector=b.sectors.find(s=>s.id===a.sid)!
  const remain=daysDiff(a.due)
  const org=b.orgs.find(o=>o.id===a.org)
  const note=org?(org.name+(org.person?' · '+org.person.split(' · ')[0]:'')):a.owner
  return <button className={'task-row '+a.status} onClick={()=>show({type:'task',id:a.id})}>
    <TaskIcon a={a}/>
    <div className="flex1">
      <strong><Type>{a.title}</Type></strong>
      <span><Type>{sector.name}</Type><i/><Type>{detail?a.owner+' · '+(org?.name||'跨企业行动'):note}</Type></span>
    </div>
    <span className={'task-date '+(a.status==='open'&&remain<=0?'urgent':'')}>
      <Type>{a.status!=='open'?{done:'已完成',paused:'已暂停',withdrawn:'已撤回'}[a.status]:remain<0?'逾期 '+(-remain)+' 天':relative(a.due)}</Type>
    </span>

  </button>
}
export function SignalGraph({sid}:{sid:string}){
  const {b,go}=useDesk()
  const a=assess(b,sid)
  const d=diagnose(a)
  const outcome=a.result?.outcome
  if(a.impact&&outcome?.deliveries?.length){
    const report=a.impact
    return <div className="signal-review">
      {outcome.deliveries.slice(0,4).map(r=>{
        const score=!r.passed?'验收未过':r.days>report.goal?'逾期':'按期交付'
        return <div key={r.org} className={score==='按期交付'?'pass':'miss'}>
          <span>{b.orgs.find(o=>o.id===r.org)?.name}</span><b>{num(r.days)} 天</b><small>{score}</small>
        </div>
      })}
      <p>目标 {num(report.goal)} 天　·　实付 {num(outcome.cost)} 万元</p>
    </div>
  }
  if(!a.bottleneck&&a.blocked.length){
    const resource=a.blocked[0]
    const power=resource.m==='power',unit=power?'kVA':'㎡',v=resource.available.n!,need=resource.need!
    const points=Array.from({length:36},(_,i)=>i/36<v/need)
    return <div className="signal-constraint">
      <div><span>{a.park?.name||'园区'}可用 <b>{num(v)} {unit}</b></span><span>项目需 <b>{num(need)} {unit}</b></span></div>
      <div className="energy-strip" aria-hidden="true">{points.map((available,i)=><i key={i} className={available?'live':''} style={{animationDelay:i*.009+'s'}}/>)}</div>
      <p>{a.lead?.name||'项目方'} · {power?'核对可增容量与接电时间':'先核可交付的连片面积'}</p>
    </div>
  }
  const data=a.slow.slice(0,4)
  if(!data.length)return <div className="signal-empty"><p><Prose>{d.sub}</Prose></p></div>
  const max=Math.max(1,...data.map(w=>w.current))
  return <div className="signal-chart" aria-label={a.s.process+'周期对比'}>
    {data.map(w=><div key={w.org.id} className="signal-bar"><span><Type>{w.org.name}</Type></span><div><i style={{width:(w.current/max*100)+'%'}}/><em style={{left:w.target/max*100+'%'}}/></div><b><Type>{num(w.current)} 天</Type></b></div>)}
    <div className="signal-legend"><span><i/><Type>实际用时</Type></span><span><em/><Type>期望 {new Set(data.map(w=>w.target)).size===1?num(data[0].target)+' 天':'交期'}</Type></span></div>
  </div>
}
export function Home(){
  const desk=useDesk()
  const {b,show,go}=desk
  const todayStr=today()
  const week='星期'+'日一二三四五六'[new Date(todayStr).getUTCDay()]
  const pending=b.actions.filter(x=>x.status==='open').sort((a,b)=>a.due.localeCompare(b.due))
  const list=b.sectors.map(s=>assess(b,s.id)).sort((x,y)=>priority(y).score-priority(x).score)
  const incoming=receiptFor(b)
  const goal=focusGoal(b)
  const activeIssue=b.assignments?.findLast(t=>t.target===b.targets?.at(-1)?.id)
  const inProgress=list.find(x=>(x.pilot||x.purchase)&&(!activeIssue||activeIssue.sid===x.s.id))
  const a=(incoming?list.find(x=>x.s.id===incoming.sid):undefined)??(goal==='supply'?inProgress:undefined)??list[0]
  const brief=proposal(b,a.s.id)
  const q=(b.demo?b.inquiries.find(q=>q.id===a.s.id+'-case'):undefined)??b.inquiries.find(q=>q.sid===a.s.id&&q.plan.intent!=='study'&&q.plan.intent!=='compare')
  const turn=q?.versions.at(-1)
  const previous=q?.versions.at(-2)
  const unresolved=a.rows.find(r=>r.estimated)
  const d=diagnose(a)
  const crucial=pivot(b,q)
  const firstMeeting=a.actions.find(t=>t.kind==='meet'&&t.status==='open'&&t.inquiry===q?.id)
  const story=b.demo&&a.s.id==='pack'
  const sig=list[0]
  const signal=diagnose(sig)
  const constraint=sig.blocked[0]
  const signalTitle=constraint&&!sig.bottleneck&&!sig.impact?(constraint.m==='power'?'用电':'厂房')+'还差 '+num(-constraint.rest!)+(constraint.m==='power'?' kVA':' ㎡'):signal.headline
  const gaps=list.flatMap(a=>a.gaps)
  const blockers=a.gaps.find(g=>g.type==='冲突'||g.type==='口径不符')
  let title='', body:React.ReactNode=null,cta:React.ReactNode=null,aside:React.ReactNode=null,eyebrow='今日要事'
  let handling=false
  const detail=q?<Button kind="link" onClick={()=>go('cases',q.id)}>查看研判</Button>:null
  if(incoming){
    const task=b.actions.find(t=>t.id===incoming.action)!
    const cut=(s:string,n:number)=>s.length>n?s.slice(0,n-1)+'…':s
    eyebrow=cut(incoming.from,6)+' 交给'+cut(b.owner,6)
    title=cut(task.title,28)
    body=<>{cut(incoming.note||task.note,48)}<br/><b>{mmdd(task.due)}前</b> · {a.s.name} · 已加入行动簿</>
    cta=<ContinueTransfer slip={incoming}/>
    aside=<TransferLink slip={incoming}/>
  }else if(a.pilot){
    eyebrow='跟进试单';title=a.pilot.title
    body=<>目标是把{a.s.process}周期压到 <b>{num(a.pilot.target)} 天</b>。{mmdd(a.pilot.due)} 前，记下实际交期和验收情况。</>
    cta=<Button icon={<ClipboardCheck size={18}/>} onClick={()=>show({type:'task',id:a.pilot!.id})}>跟进试单</Button>
    aside=<Button kind="link" onClick={()=>go('insight',a.s.id)}>看行动依据</Button>
  }else if(blockers){
    title=blockers.org.name+'的两份说法，对不上'
    body=blockers.why+'。先核对来源，再决定能不能计入。'
    cta=<Button onClick={()=>go('files',blockers.org.id)}>核对记录</Button>
    aside=detail
  }else if(q&&priority(a).matching&&!a.impact){
    eyebrow=goals[goal].label
    title=goal==='opening'?q.question:brief.title
    body=brief.reason
    cta=<Button onClick={()=>go('insight')} icon={<Compass size={19}/>}>查看优先任务</Button>
    aside=detail
  }else if(crucial?.decisive&&q&&unresolved){
    const p=crucial
    handling=true
    const paused=p.active?.status==='paused'
    title=paused?'约谈已暂缓，订单还要核实':p.active&&daysDiff(p.active.due)>=0&&daysDiff(p.active.due)<=1?p.meeting+'要见'+p.lead+'，订单够吗？':'要不要谈新线，先核这笔订单'
    body=<>{p.buyer}去年有 <b>{num(p.gross,3)} {p.unit}</b> 外协，能转回本地多少还没问清。<br/>我可以对照另外 {p.rest.length} 家的订单，先算算这条线值不值得谈。</>
    cta=<Button loading={desk.busy} onClick={()=>entrust(desk,q)} icon={<Compass size={18}/>}>{activeIssue?.inquiry===q.id?'接着研判':'交给梦泽研判'}</Button>
    aside=p.active&&paused?<Button kind="link" className="hold-order" onClick={()=>invoke(desk,p,{kind:'resume'})} icon={<Play size={14}/>}>恢复约谈</Button>:null
  }else if(unresolved&&q){
    title=story?'这条软包装线，还要招吗？':q.question
    body=<>{firstMeeting&&a.lead&&<>{daysDiff(firstMeeting.due)<0?'原定':''}{relative(firstMeeting.due)}见{a.lead.name}。<span className="order-word">订单</span>覆盖率暂估 <b>{pct(a.load,a.rate)}</b>，约谈线 {pct(a.rate)}。<br/></>}{unresolved.org.name}报的 <b>{num(unresolved.gross.n)} {a.s.unit}</b> 外协，有多少能转回本地？</>
    const given=activeIssue?.inquiry===q.id
    cta=<Button onClick={()=>given?go('cases',q.id,'base','assignment'):go('insight')} icon={<Compass size={19}/>}>{given?'继续招商研判':'查看优先任务'}</Button>
    aside=<CallButton kind="link" inquiry={q.id} org={unresolved.org.id} topic={a.gaps.find(g=>g.org.id===unresolved.org.id)?.question}>回访{unresolved.org.name}</CallButton>
  }else if(a.purchase&&a.impact&&a.result){
    const purchase=a.purchase,org=purchase.org.name,follow=purchase.follow
    const fields=purchaseDraft(b,a,q)
    const old=fields?pending.find(t=>t.sid===a.s.id&&t.title===fields.title):undefined
    const trial=()=>go('insight',a.s.id,q?.id)
    const check=()=>{
      if(purchase.stale)return go('files',purchase.org.id)
      if(purchase.orders?.stale)return show({type:'orders',sid:a.s.id,inquiry:q?.id})
      if(purchase.orders?.cross?.proof)return show({type:'task',id:purchase.orders.cross.proof.id})
      if(purchase.orders?.pending)return show({type:'task',id:purchase.orders.pending.id,report:purchase.orders.pending.status==='open'})
      if(follow&&purchase.pending)return show({type:'task',id:follow.id,report:follow.status==='open'})
      if(old)return show({type:'task',id:old.id})
      if(fields)return show({type:'newTask',fields})
      trial()
    }
    const paid=purchase.n!=null&&purchase.n>0
    eyebrow=paid?'首单已核实':purchase.stale?'凭证待更新':'试单复盘'
    title=purchase.stale?'首单凭证有变化，先核对':paid?'首单 '+num(purchase.n)+' '+a.s.unit+'，能留住下一单吗？':purchase.n===0?'样品过关了，为什么没下单？':'样品过关了，订单留下了吗？'
    body=purchase.stale?purchase.desc:paid?<>{org}已在本地下单 <b>{num(purchase.n)} {a.s.unit}</b>，年可转量仍按 {purchase.amount}。<br/>下一步看复购和旺季交期。</>:purchase.n===0?<>{org}还没有下单。<br/>核实报价、供应商准入和采购周期，再决定是否扩大。</>:
      <>{a.result.outcome?.count} 批样品全部通过验收，平均只用了 <b>{num(a.result.outcome?.days)} 天</b>。<br/>{org}的 {purchase.amount} 还是意向，先查第一张采购单。</>
    const orders=purchase.orders
    const later=orders&&orders.stage!=='empty'
    if(later){
      eyebrow=orders.stage==='late'?'交付延误':'采购跟踪'
      title=orders.title
      body=<>{org}累计在本地采购 <b>{orders.amount}</b>。{orders.punctual}<br/>{orders.stage==='late'?'先找供方核对延误发生在哪一段。':orders.cross?orders.cross.status+'。':orders.stage==='stayed'?'请'+orders.who.name+'核对同期大货签收情况。':orders.next}</>
    }
    const action=purchase.stale?'核对采购记录':old?'跟进当前核查':purchase.pending?(follow?.status==='paused'?'查看暂停原因':'核对首笔采购'):paid?'跟踪复购与交付':purchase.n===0?'安排未转单核查':'安排首单核查'
    cta=b.demo&&orders?.stage==='stayed'&&!orders.cross&&!orders.pending&&orders.who.kind==='本地企业'&&old?.status!=='paused'?
      <CallButton org={orders.who.id} inquiry={a.result?.inquiry??q?.id} topic={orders.ask} task={old?.id}>回访{orders.who.name}</CallButton>:
      <Button onClick={check} icon={<ScanSearch size={17}/>}>{old?'跟进当前核查':later?orders.cross?orders.cross.label:orders.stage==='stayed'?'安排交叉核实':orders.label:action}</Button>
    aside=later?<Button kind="link" onClick={trial}>查看采购和签收</Button>:paid||purchase.n===0?<Button kind="link" onClick={()=>show({type:'handoff',sid:a.s.id,inquiry:q?.id})}>交给下一位经办人</Button>:<Button kind="link" onClick={trial}>查看试单结果</Button>
  }else if(a.impact){
    eyebrow='行动复盘';title=a.purchase?.status??a.impact.title;body=a.purchase?.desc??a.impact.note
    cta=<Button onClick={()=>go('insight',a.s.id)}>查看策略调整</Button>
    aside=a.purchase?.follow?.status==='open'?<Button kind="link" onClick={()=>show({type:'task',id:a.purchase!.follow!.id,report:true})}>核对首笔采购</Button>:<Button kind="link" onClick={()=>show({type:'task',id:a.result!.id})}>查看试单结果</Button>
  }else if(q&&turn&&a.verdict==='hold'&&previous){
    eyebrow='研判有变';title=a.bottleneck?'先解打样难，暂缓引新线'.replace('打样',a.s.process):a.title
    body=<>订单覆盖率{previous.load!==turn.load?'从 '+pct(previous.load)+' 变为':'为'} <b>{pct(turn.load,turn.gate)}</b>，低于 {pct(turn.gate)} 的约谈门槛。<br/>{a.bottleneck?d.headline+'，可以一起解决。':a.next+'。'}</>
    cta=<Button onClick={()=>go('insight',a.s.id)}>查看共性问题</Button>
    aside=<Button kind="link" onClick={()=>show({type:'change',inquiry:q.id})}>为什么改判</Button>
  }else if(q){
    title=q.question;body=a.title+'。'+a.line
    cta=<Button onClick={()=>go('cases',q.id)}>继续研判</Button>
  }else{
    title=b.area+'，今天先看什么？'
    body=b.facts.length?'已整理 '+currentFacts(b.facts).length+' 条地方记录，可以开始一项研判。':'把第一份走访记录留在这里，或直接说出想解决的问题。'
    cta=<Button onClick={()=>show({type:'import',sid:a.s.id})}>整理走访记录</Button>
    aside=<Button kind="link" onClick={()=>show({type:'ask'})}>发起研判</Button>
  }
  return <div className="home enter">
    <section className="hero">
      <HomeRiver a={a}/>
      <div className="wrap hero-inner">
        <div className="hero-date"><SunMedium size={18}/><span><Type>{mmdd(todayStr)}　{week}</Type></span><i/><button onClick={()=>go('insight')} className="goal-topic"><Type>{eyebrow==='今日要事'?'本期目标 · '+goals[goal].label:eyebrow}</Type></button></div>
        <h1 className={title.length>16?'long':''}><Type>{title}</Type></h1>
        <p><Prose>{body}</Prose></p>
        <div className={'hero-actions row '+(handling?'commission':'')}>{cta}{aside}</div>
      </div>
    </section>
    <div className="wrap home-body">
      <AskBar home current={q?.id} placeholder={handling&&crucial?'问梦泽，“'+(crucial.meeting||'这次')+'还要去见'+crucial.lead+'吗？”':b.demo?'问梦泽，园区能接住长澜冷链吗？':'说说今天想研判的事…'}
        offer={handling&&crucial?<button type="button" className="bring-note" onClick={()=>void entrust(desk,crucial.q,undefined,'')}><NotebookPen size={18}/><Type>我有新纪要</Type></button>:undefined}/>
      <div className="home-columns">
        <section>
          <div className="section-title"><h2><Type>待跟进</Type><span>{pending.length}</span></h2><button onClick={()=>go('tasks')}><Type>行动簿</Type></button></div>
          <div className="paper task-list">
            {pending.slice(0,3).map(t=><TaskRow key={t.id} a={t}/>)}
            {!pending.length&&<Empty title="暂无待跟进事项" ><Button kind="border" onClick={()=>show({type:'newTask',fields:taskDraft(b,a,'custom')})}>新建行动</Button></Empty>}
          </div>
        </section>
        <section>
          <div className="section-title"><h2><Type>产业观察</Type></h2><button onClick={()=>go('insight')}><Type>{handling?'查看优先任务':'本期任务'}</Type></button></div>
          <button className="paper signal" onClick={()=>handling?go('insight'):go('insight',sig.s.id)}>
            <div className="row signal-label"><span className="pulse"/><Type>{sig.s.name}</Type></div>
            <Vignette s={sig.s} className="signal-spot"/><h3><Type>{signalTitle}</Type></h3>
            <SignalGraph sid={sig.s.id}/>
          </button>
        </section>
      </div>
      <div className="home-foot">
        <button onClick={()=>go('files',undefined,'gaps')}><ScanSearch size={17}/> <Type>{gaps.length} 条信息待核对</Type></button>
        <button onClick={()=>go('journal')}><Clock3 size={16}/><Type>交接记录</Type></button>
      </div>
    </div>
  </div>
}
