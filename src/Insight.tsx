import { ArrowDown, Check, ChevronDown, FileSearch2, History, Plus, Waypoints } from 'lucide-react'
import {Reorder} from './work/Reorder.tsx'
import {AgentName} from './strategy/Literature.tsx'
import { ResultShelf, ResultNext } from './model/TrialResult.tsx'
import { CountyBadge, CountyPanel } from './model/County.tsx'
import { initiative } from '../shared/initiative.ts'
import { LocalLens,Queue } from './strategy/LocalLens.tsx'
import { Updates } from './strategy/Updates.tsx'
import { Horizon } from './strategy/Horizon.tsx'
import { FocusMeasure,type Pick } from './strategy/Window.tsx'
import { Meeting } from './atlas/Meeting.tsx'
import { Confluence } from './model/Confluence.tsx'
import { Type } from './Type.tsx'
import { preferredCase } from '../shared/memory.ts'
import { council } from '../shared/council.ts'
import { countyQuestion } from '../shared/questions.ts'
import { answerTag } from '../shared/agent.ts'
import { useState } from 'react'
import type { Assessment } from '../shared/analysis.ts'
import { assess, diagnose, priority } from '../shared/analysis.ts'
import { mmdd, num, pct, relative, today } from '../shared/format.ts'
import type { ActionKind, Id } from '../shared/types.ts'
import { useDesk } from './store.tsx'
import { Badge, Button, CallButton, Empty, Field, Mark, OrgLink, PageTitle, Sheet, Sources } from './ui.tsx'
import { taskDraft } from './plans.ts'
import './insight.css'

export function Insight(){
  const {b,route,go,show}=useDesk()
  const all=b.sectors.map(s=>assess(b,s.id)).sort((a,b)=>priority(b).score-priority(a).score)
  const a=all.find(a=>a.s.id===route.id)??all[0]
  const d=diagnose(a)
  const s=a.s
  const q=preferredCase(b,s.id,a.pilot?.inquiry??a.result?.inquiry??route.part)
  const first=a.actions.filter(t=>t.kind==='custom'&&t.status==='done'&&t.outcome).at(-1)
  const observations=(b.observations??[]).filter(o=>o.sid===s.id).toReversed()
  const pilot=a.pilot
  const plan=initiative(a)
  const counterpoint=a.waits.find(w=>w.org.id===route.focus&&w.delta<=0)??a.waits.find(w=>w.delta<=0)
  const [selected,setPick]=useState<{sid:string,id:string}>()
  const [hover,peek]=useState<string>()
  const fresh=a.slow.map(w=>a.get(w.org,'lead').fact).filter(f=>f?.interview).sort((x,y)=>y!.createdAt.localeCompare(x!.createdAt))[0]
  const link:Pick={selected:selected?.sid===s.id?selected.id:fresh?.org??a.slow[0]?.org.id,hover,choose:id=>setPick({id,sid:s.id}),peek}
  const intent:ActionKind=a.impact&&!a.impact.met?'upgrade':plan.kind
  function launch(kind:ActionKind){
    if(kind==='pilot'&&pilot){show({type:'task',id:pilot.id,report:pilot.status==='open'});return}
    const current=kind==='meet'?plan.meet:kind==='verify'?plan.investigation:undefined
    if(current){show({type:'task',id:current.id});return}
    const fields=taskDraft(b,a,kind,q,kind==='verify'?plan.matching:undefined)
    if(kind==='pilot'&&q&&a.verdict==='hold'&&a.bottleneck&&a.readiness)fields.adopt=true
    const exist=b.actions.find(x=>x.sid===s.id&&x.title===fields.title&&x.status!=='done'&&x.status!=='withdrawn')
    if(exist){show({type:'task',id:exist.id});return}
    show({type:'newTask',fields})
  }
  const issue=a.bottleneck?`${a.slow.length} 家企业，卡在同一个环节`:d.initial
  const headline=pilot?pilot.title+'进行中':a.impact?a.impact.title:a.bottleneck?`${a.slow.length} 家企业都在等${s.process}`:d.initial
  const lead=a.impact?d.sub:a.bottleneck?`${s.process}平均需要 ${num(a.waitAvg)} 天，企业期望 ${num(a.targetAvg)} 天。`+(a.readiness?`本地还有闲置机时，值得先试一次。`:a.capacityShortfall?'共享机时暂时排不下全部试单。':'共享前，先核实本地能调配的机时。'):d.sub
  const headline2=plan.title
  const actionLabel=plan.button
  const linksButton=<Button className="insight-go" onClick={()=>launch(pilot?'pilot':intent)}>{actionLabel}</Button>
  return <div className={'page wrap enter insight-page '+(a.impact?'review-desk':'')}>
    <div className="observation-top">
    <PageTitle title={a.impact?'行动复盘':a.s.name+' · 产业观察'}>{!a.impact&&<Button kind="border" onClick={()=>go('insight')}>本期任务</Button>}<CountyBadge a={a}/>
      <Button kind="border" icon={<History size={16}/>} onClick={()=>show({type:'history',sid:s.id})}>历次行动</Button>
    </PageTitle>
    <div className="sector-tabs scrollable">
      {all.map(x=><button key={x.s.id} className={x.s.id===s.id?'active':''} onClick={()=>go('insight',x.s.id)}><Type>{x.s.name}</Type>{x.bottleneck&&<span/>}</button>)}
      <button className="add-sector" onClick={()=>show({type:'sector'})}><Plus size={16}/>添加产业</button>
    </div>
    </div>
    {a.impact&&a.result&&<Reorder a={a}/>}
    <div className="insight-grid">
      <section className="paper nexus">
        {a.impact&&a.result?<ResultShelf a={a}/>:a.bottleneck&&!pilot?<Meeting key={s.id} a={a} link={link}/>:<>
        <div className="kicker row"><span className="pulse"/>{a.impact?'试单反馈':a.bottleneck?'企业共性问题':'待验证的方向'}</div>
        <h2><Type>{headline}</Type></h2>
        <p><Type>{a.bottleneck||a.impact||pilot?lead:plan.intro}</Type></p>
        {a.slow.length>0?<Confluence a={a}/>: <div className="insight-missing"><FileSearch2 size={23}/><div><b>还缺企业一线反馈</b><p>记录实际{a.s.process}与期望周期，识别哪些企业被同一环节拖慢。</p></div><Button kind="border" size="sm" onClick={()=>show({type:'import',sid:s.id})}>补充走访</Button></div>}

        </>}
        {plan.probe&&<div className="signal-question">
          <div><b><Type>再核对一家，判断是否普遍</Type></b><p><Type>{plan.probe.name} · {plan.probe.person||s.name}</Type></p></div>
          {b.demo?<CallButton kind="border" className="sm" org={plan.probe.id} topic={plan.question} inquiry={q?.id}>回访{plan.probe.name}</CallButton>:<Button kind="border" size="sm" onClick={()=>show({type:'import',sid:s.id,org:plan.probe!.id})}>补录走访</Button>}
        </div>}
        {counterpoint&&!a.impact&&!pilot&&!plan.probe&&<button className="signal-question different" onClick={()=>show({type:'evidence',id:counterpoint.refs[0]})}>
          <div><b><Type>{counterpoint.org.name}的情况不同</Type></b><p><Type>{s.process}用了 {num(counterpoint.current)} 天，达到 {num(counterpoint.target)} 天目标，未计入超期企业。</Type></p></div>
        </button>}
        {a.impact&&<div className="outcome-cross">
          <details className="baseline"><summary><Type>回看企业需求</Type><ChevronDown size={14}/></summary><Confluence a={a}/></details>
        </div>}
      </section>
      {a.impact&&a.result&&!pilot?<ResultNext a={a} q={q} launch={launch}/>:<aside className="insight-right">
        <div key={s.id} className="path-cta has-figure">
          <AgentName office="strategy" detail={pilot?'正在跟进':a.impact?'复盘后的建议':'结合企业反馈，建议先做'}/>
          <h3><Type>{headline2}</Type></h3>
          <p><Type>{pilot?pilot.owner+' · '+mmdd(pilot.due)+' 前复盘。目标 '+num(pilot.target)+' 天内交付。':plan.note}</Type></p>
          <FocusMeasure a={a} link={link}/>
          {linksButton}
          <div className="path-links">
            <button onClick={()=>document.querySelector('.horizon')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth',block:'center'})}><Type>比较三条路</Type><ArrowDown size={14}/></button>
            {q&&<button className="path-ref" onClick={()=>go('cases',q.id)}><Type>回看招商研判</Type></button>}
          </div>
        </div>
        {a.impact&&a.result?<button className="paper lesson" onClick={()=>show({type:'task',id:a.result!.id})}>
          <div className="row"><Check size={16}/>上次试单</div><b>{a.result.outcome?.count} 批，平均 {a.result.outcome?.days} 天</b>
          <p>{a.result.outcome?.summary}</p>
        </button>:first&&<button className="paper lesson" onClick={()=>show({type:'task',id:first.id})}>
          <div className="row"><History size={16}/> 上一次尝试</div><b><Type>{first.title}</Type></b><p><Type>{first.outcome?.summary}</Type></p>
        </button>}
      </aside>}
    </div>
    <Horizon key={s.id} a={a} q={q} launch={launch}/>
    {observations.length>1&&<Updates key={s.id} a={a} rows={observations}/>}
    <LocalLens a={a}/>
    {all.length>1&&<Queue list={all}/>}
  </div>
}
export const Method=CountyPanel
