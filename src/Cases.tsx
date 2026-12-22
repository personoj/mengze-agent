import {hearing} from '../shared/hearing.ts'
import {HearingDesk} from './work/Hearing.tsx'
import {Conversation} from './commission/Conversation.tsx'
import {IncomingWork,NextInvestigation,useBrief} from './work/Brief.tsx'
import {FlowTicket,GateCondition,TaskOrigin} from './strategy/Briefing.tsx'
import {AgentName} from './strategy/Literature.tsx'
import {onFile} from '../shared/flows.ts'
import {directionSheet} from '../shared/mandate.ts'
import { AnswerObjects } from './strategy/AnswerObjects.tsx'
import { StudyCase } from './strategy/StudyCase.tsx'
import { CouncilCase } from './strategy/Council.tsx'
import { council } from '../shared/council.ts'
import {VisitCard, Index as VisitIndex, LeadIntro} from './outreach/Desk.tsx'
import {materialSound} from './sounds.tsx'
import {Claims} from './model/Claims.tsx'
import { Utilities } from './model/Utilities.tsx'
import { LinePreview } from './model/LinePreview.tsx'
import { Type, Vignette } from './Type.tsx'
import {Prose} from './Type.tsx'
import { useState } from 'react'
import { ArrowRight, Check, ChevronDown, CircleHelp, Factory, FileSearch2, FileText, Gauge, GitCompareArrows, History, PencilLine, Plus, RefreshCcw, Search, SlidersHorizontal, Waypoints, Zap } from 'lucide-react'
import { answerTag, candidateLines, intents, isScenario, scenarioWords } from '../shared/agent.ts'
import { assess, diagnose } from '../shared/analysis.ts'
import type { Assessment, Gap } from '../shared/analysis.ts'
import type { Inquiry, Plan, Turn, Version, Verdict } from '../shared/types.ts'
import { displayValue, label, mmdd, num, pct, relative, time, unique } from '../shared/format.ts'
import { useDesk } from './store.tsx'
import { AskBar, Back, Badge, Button, CallButton, Empty, Field, IconButton, Mark, OrgLink, PageTitle, Sheet, Sources } from './ui.tsx'
import { LoadMeter } from './Change.tsx'
import { taskDraft } from './plans.ts'
import './cases.css'
export const shortVerdict: Record<Verdict,string>={meet:'建议推进',hold:'暂缓引进',blocked:'承接有缺口',check:'待补证',prepare:'有条件约谈'}
export function Status({value}:{value:Verdict}){return <Badge tone={value==='meet'?'':value==='blocked'||value==='hold'?'red':'gold'}>{shortVerdict[value]}</Badge>}
function digest(a:Assessment){
  if(a.verdict==='check')return a.line
  if(a.verdict==='blocked')return a.support+'，先核实能否按期补齐。'
  if(a.verdict==='hold')return '距约谈门槛还差 '+num(a.deficit,3)+' '+a.s.unit+'，'+a.next+'。'
  if(a.pending.length)return '先核对'+a.pending[0].org.name+'的可转单量，外协总量只作上限。'
  if(a.verdict==='meet')return '已有 '+num(a.verifiedVolume,3)+' '+a.s.unit+' 可转订单通过核实，'+a.support+'。'
  return a.next+'。'
}
export function Cases(){
  const {b,route,show,go}=useDesk()
  const [sid,setSid]=useState('')
  const [filter,setFilter]=useState('')
  const q=b.inquiries.find(x=>x.id===route.id)
  if(q){
    const resume=!route.part&&b.assignments?.some(t=>t.inquiry===q.id)
    const session=resume||route.part==='base'&&['assignment','direction','minute','commission','conversation'].includes(route.focus??'')
    const work=session||route.focus==='workspace'?hearing(b,q,session):undefined
    if(work&&route.focus==='workspace')return <HearingDesk h={work}/>
    if(work)return <Conversation key={b.id+q.id+(work.task?.last.id??'')} h={work}/>
    return <Detail q={q}/>
  }
  const cases=b.inquiries.filter(q=>(!sid||sid===q.sid)&&(!filter||q.question.includes(filter)||q.turns.some(t=>t.q.includes(filter)))).sort((x,y)=>(y.turns.at(-1)?.at??y.versions.at(-1)!.at).localeCompare(x.turns.at(-1)?.at??x.versions.at(-1)!.at))
  return <div className="page wrap cases-page enter">
    <PageTitle title="招商决策"><Button icon={<Plus size={17}/>} onClick={()=>show({type:'ask',sid:sid||undefined})}>发起研判</Button></PageTitle>
    <AskBar sid={sid||undefined} placeholder={b.demo?'下一家该找谁谈？园区能接住多大产能？':'输入招商目标、企业或产业方向…'}/>
    <div className="case-filters row spread">
      <div className="sector-tabs scrollable">{[{id:'',name:'全部'},...b.sectors].map(s=><button key={s.id} className={s.id===sid?'active':''} onClick={()=>setSid(s.id)}><Type>{s.name}</Type></button>)}</div>
      <div className="quick-filter"><Search size={16}/><input placeholder="检索研判" aria-label="检索研判" value={filter} onChange={e=>setFilter(e.target.value)}/></div>
    </div>
    <div className="case-list">
      {cases.map(q=>{
        const a=assess(b,q.sid,q.plan),v=q.versions.at(-1)!,t=q.turns.at(-1)
        const group=q.plan.intent==='compare'?council(b,q.plan.compare):undefined
        const study=q.plan.intent==='study'
        const different=!group&&!study&&q.versions.length>1
        const stale=t&&answerTag(b,t.plan??q.plan)!==t.basedOn
        return <button className="case-row paper" key={q.id} onClick={()=>go('cases',q.id)}>
          <Vignette s={group?.rows[0].a.s??a.s} className="case-illustration"/>
          <div className="flex1">
            <div className="row case-eyebrow"><span><Type>{study?b.area:q.plan.intent==='compare'?'跨产业':a.s.name}</Type></span>
              {study?<Badge tone={t?.plan?.countyTrial?'blue':''}>{t?.plan?.countyTrial?'县域试算':'县域初判'}</Badge>:isScenario(q.plan)?<Badge tone="blue">情景测算</Badge>:q.plan.intent==='compare'?<Badge>产业排序</Badge>:<Status value={v.verdict}/>}
              {different&&<span><Type>已更新 {q.versions.length-1} 次</Type></span>}{q.disposition&&<span><Type>{q.disposition.version===v.id?q.disposition.kind:'待复议'}</Type></span>}</div>
            <h3><Type>{q.question}</Type></h3>
            <p><Type>{group?(group.moveNote||group.rows[0].a.s.name+'先办。'+group.rows[0].text):t&&!stale?t.answer.split('\n')[0]:study?'本县初判 · '+a.study.kind+'。'+a.study.short+'。':digest(a)}</Type></p>
            <div className="muted"><Type>{mmdd(t&&t.at>v.at?t.at:v.at)}　·　{t?intents[q.plan.intent]+'　·　'+q.turns.length+' 轮会商':a.lead?.name??intents[q.plan.intent]}</Type></div>
          </div>
          <div className="case-side">
            {!study&&q.plan.intent!=='compare'&&a.load!=null&&<LoadMeter load={a.load} rate={a.rate}/>}
          </div>

        </button>
      })}
      {!cases.length&&<div className="paper"><Empty title={filter?'没有匹配的研判':'从一个具体问题开始'}><Button kind="border" onClick={()=>show({type:'ask',sid:sid||undefined})}>发起研判</Button></Empty></div>}
    </div>
  </div>
}
function ToolTrail({turn:t}:{turn:Turn}){
  return <details className="tool-trail">
    <summary><FileSearch2 size={15}/> 已查 {t.refs.length} 条依据 <span>·</span> {t.tools.length} 次工具调用 <ChevronDown size={15}/></summary>
    <div className="tool-steps">{t.tools.map((tool,i)=><div key={i}><b>{tool.name}</b><p>{tool.text}</p><Sources ids={tool.refs}/></div>)}</div>
  </details>
}
function TurnCard({turn:t,q,compact=false,visit,dial}:{turn:Turn,q:Inquiry,compact?:boolean,visit?:(id:string)=>void,dial?:{index:number,select:(n:number)=>void}}){
  const {b,show}=useDesk()
  const p=t.plan??q.plan
  const stale=t.basedOn!==answerTag(b,p)
  const live=assess(b,p.sid,p)
  const host=p.intent==='host'||(live.blocked.length>0&&p.intent==='fit')||[p.needPower,p.needSpace,p.plusPower,p.supplyPower,p.plusSpace,p.supplySpace].some(x=>x!=null)
  return <div className={'turn-card '+(compact?'compact':'')+(stale?' stale':'')}>
    {compact&&<div className="turn-question">{t.q}</div>}
    {p.intent!=='study'&&!stale&&!compact&&!isScenario(p)&&!host&&<AnswerObjects a={live} p={p} q={q} t={t}/>}
    {p.intent==='target'&&!stale&&visit&&!compact&&<LeadIntro a={live} visit={visit}/>}
    {host&&p.intent!=='target'&&!stale&&!compact&&!p.compare&&<Utilities a={live} q={q} p={p}/>}
    {p.intent!=='study'&&isScenario(p)&&!host&&!stale&&!compact&&live.load!=null&&live.verdict!=='check'&&<div className="turn-sim-stock">
      <LinePreview a={live} dial={dial} previous={isScenario(q.plan)?undefined:q.versions.at(-1)}/>
    </div>}
    <div className="row turn-by"><Mark size={22}/><Type>{t.model==='local'?'本地研判':t.model==='deepseek-v4-pro'?'DeepSeek Pro':'DeepSeek Flash'}</Type><span>·</span><Type>{mmdd(t.at)} {time(t.at)}</Type>{isScenario(p)&&<Badge tone="blue">{p.supplement?'按全部计入作答':'情景测算'}</Badge>}</div>
    {stale&&<div className="stale-note"><span>相关档案已有更新。以下是当时的意见。</span><button onClick={()=>show({type:'ask',initial:t.q,inquiry:q.id,auto:true})}>按新证据再问 <RefreshCcw size={13}/></button></div>}
    {(!compact&&!stale&&!p.compare&&p.intent!=='study')?<Claims a={live} p={p} t={t}/>:<div className="turn-text">{t.answer.split(/\n+/).filter(Boolean).map((x,i)=><p key={i}><Prose>{x}</Prose></p>)}</div>}
    <ToolTrail turn={t}/>
  </div>
}
export function ResourceTable({a}:{a:Assessment}){
  const {show}=useDesk()
  return <div className="resource-list">
    {a.resources.map(r=><button key={r.m} onClick={()=>r.available.refs.length?show({type:'evidence',id:r.available.refs[0]}):show({type:'write',org:a.park?.id,sid:a.s.id,metric:r.m})}>
      <span className="resource-icon">{r.m==='power'?<Zap size={18}/>:<Factory size={18}/>}</span>
      <div className="flex1"><b>{r.m==='power'?'电力':'厂房'}</b><span>可用 {num(r.available.n)}　/　需 {num(r.need)} {r.m==='power'?'kVA':'㎡'}</span></div>
      <span className={r.rest!=null&&r.rest<0?'redtext':'teal'}>{r.rest==null?'待核':(r.rest<0?'缺 ':'余 ')+num(Math.abs(r.rest))+' '+(r.m==='power'?'kVA':'㎡')}</span>

    </button>)}
  </div>
}
function Calculator({a,q}:{a:Assessment,q:Inquiry}){
  const {b,show}=useDesk()
  const [cap,setCap]=useState(a.cap?.toString()||'')
  const [gate,setGate]=useState(a.rate?.toString()||'')
  const local=a.rows.find(x=>x.estimated)??a.rows[0]
  const [org,setOrg]=useState(local?.org.id||'')
  const [amount,setAmount]=useState(local?.amount.toString()??'')
  const [need,setNeed]=useState(a.resources[0].need?.toString()||'')
  const well=+cap>0&&+gate>0&&+gate<=100&&+amount>=0&&+need>=0
  const another=org==='#new'
  const plan={...q.plan,org:another?q.plan.org:org,supplement:another?+amount:q.plan.supplement,open:another?q.plan.open:org&&amount!==''?+amount:undefined,gate:+gate,capacity:+cap,needPower:need!==''?+need:undefined}
  const calc=well?assess(b,a.s.id,plan):a
  const company=a.rows.find(r=>r.org.id===org)
  const ask=()=>show({type:'ask',initial:`假设${a.s.line}年产 ${cap} ${a.s.unit}，门槛 ${gate}%，${another?'另有一家买家能转 '+amount+' '+a.s.unit+'，':company?company.org.name+'能转'+amount+a.s.unit+'，':''}${need&&+need!==a.resources[0].need?'项目需电'+need+'kVA，':''}是否值得推进？`,inquiry:q.id,auto:true})
  return <div className="calculator">
    <p>调一个数，看结论在哪个条件下改变。试算只用于本次比较。</p>
    <div className="grid-2">
      <Field name={'年产能（'+a.s.unit+'）'}><input type="number" min={1} value={cap} onChange={e=>setCap(e.target.value)}/></Field>
      <Field name="约谈门槛（%）"><input type="number" min={1} max={100} value={gate} onChange={e=>setGate(e.target.value)}/></Field>
      {a.rows.length>0&&<><Field name="假定转单企业"><select value={org} onChange={e=>{setOrg(e.target.value);setAmount(String(e.target.value==='#new'?a.supplement||Math.max(0,a.deficit??0):a.rows.find(x=>x.org.id===e.target.value)?.amount??0))}}>{a.rows.map(r=><option value={r.org.id} key={r.org.id}>{r.org.name}</option>)}<option value="#new">另有新买家</option></select></Field>
      <Field name={(another?'新增意向（':'年可转单量（')+a.s.unit+'）'}><input type="number" min={0} value={amount} onChange={e=>setAmount(e.target.value)}/></Field></>}
      <Field name="用电需求（kVA）"><input type="number" min={0} value={need} onChange={e=>setNeed(e.target.value)}/></Field>
    </div>
    {well?<div className="calc-result"><LinePreview a={calc}/><b>{calc.title}</b><p>{calc.line}</p>
      <Button size="sm" kind="border" onClick={ask}>让梦泽分析这个假设</Button>
    </div>:<p className="redtext">请检查数量。产能应大于零，门槛在 0 至 100% 之间。</p>}
  </div>
}
export function EvidenceBoard({a,q}:{a:Assessment,q:Inquiry}){
  const {show}=useDesk()
  const [tryIt,setTry]=useState(false)
  const s=a.s,previous=q.versions.at(-2)
  return <div className="vstack">
    <section className="paper basis">
      <div className="row spread"><h3>订单够不够</h3><Button size="sm" kind={tryIt?'light':'border'} icon={<SlidersHorizontal size={15}/>} onClick={()=>setTry(!tryIt)}>{tryIt?'收起试算':'换个数试算'}</Button></div>
      {tryIt?<Calculator a={a} q={q}/>:<>
        <LoadMeter rate={a.rate} load={a.load} prior={previous?.load}/>
        <p className="formula">可计入 {num(a.volume,3)} {s.unit} ÷ 年产 {num(a.cap)} {s.unit} {a.load==null?'':'= '+pct(a.load,a.rate)}</p>
        {a.rows.map(r=><button key={r.org.id} className="amount-row" onClick={()=>show({type:'evidence',id:r.open.refs[0]??r.gross.refs[0]??r.refs[0]})}>
          <span>{r.org.name}</span><Badge tone={r.estimated?'gold':r.missing?'red':r.isVerified?'':'blue'}>{r.basis}</Badge><b className="push">{num(r.amount)} {s.unit}</b>
        </button>)}
        {a.supplement>0&&<div className="amount-row"><span>新买家</span><Badge tone="gold">假设 · 待核</Badge><b className="push">{num(a.supplement,3)} {s.unit}</b></div>}
        {!a.rows.length&&<p className="muted">还需录入本地企业数量。</p>}
        <div className="basis-explain">
          <p>项目方门槛为 {pct(a.rate)}{a.threshold!=null?'，对应 '+num(a.threshold)+' '+s.unit:''}。{s.mode==='upper'?'没有明确转单量时，暂按外协扣除锁定量的上限计入。':'只计入已有明确转单量的订单。'}其中 {num(a.verifiedVolume)} {s.unit}有核实记录。</p>
          <Sources ids={unique([...a.capacity.refs,...a.gate.refs])}/>
        </div>
      </>}
    </section>
    <section className="paper basis">
      <h3>园区能否接住</h3>
      <p>{a.support}。其他准入、环保、用地和成本条件需专项核实。</p>
      <ResourceTable a={a}/>
      <Sources ids={a.resources.flatMap(r=>r.refs)} max={2}/>
    </section>
  </div>
}
export function GapPrompt({g,q,compact=false}:{g:Gap,q?:Inquiry,compact?:boolean}){
  const {show,b,go}=useDesk()
  const a=assess(b,g.org.sid,q?.plan)
  const existing=b.actions.find(x=>x.org===g.org.id&&x.note===g.question&&x.status==='open')
  return <div className={'gap-prompt '+(compact?'compact':'')}>
    {compact?<div className="row gap-top"><CircleHelp size={17}/><span>{g.type}</span><button className="push" onClick={()=>go('files',g.org.id)}>{g.org.name}</button></div>:<button className="gap-party" onClick={()=>go('files',g.org.id)}><AgentName office="info" detail={g.org.name+' · '+(g.org.person.split(' · ')[0]||g.type)} size={43}/></button>}
    <h3><Type>{g.question}</Type></h3>
    {!compact&&g.metric==='open'&&a.pending.some(r=>r.estimated&&r.org.id===g.org.id)?<GateCondition a={a}/>:<p><Type>{g.why}。</Type></p>}
    <div className="row wrapline"><CallButton org={g.org.id} topic={g.question} task={existing?.id} inquiry={q?.id} kind={compact?'border':'solid'}>回访{compact?'':g.org.name}</CallButton>
      <Button kind="link" size="sm" onClick={()=>show(existing?{type:'task',id:existing.id}:{type:'newTask',fields:taskDraft(b,a,'verify',q,g)})}>{existing?'查看核查':'交办核查'}</Button>
    </div>
  </div>
}
function Timeline({q}:{q:Inquiry}){
  const {b,show}=useDesk()
  return <section className="paper basis"><h3>判断怎样走到今天</h3>
    <div className="trace-list case-trace">
      {q.versions.toReversed().map((v,i)=><div className="trace-item" key={v.id}>
        <span>第 {q.versions.length-i} 版　·　{mmdd(v.at)} {time(v.at)}{i===0?'　·　当前':''}</span>
        <b>{v.title}</b><p>{v.line}</p><p className="reason">{v.reason}</p>
        <Sources ids={v.refs} max={3}/>
        {i>0&&<button onClick={()=>show({type:'change',inquiry:q.id,prev:v.id})}>与当前版本比较</button>}
      </div>)}
    </div>
    <Button kind="light" size="sm" icon={<History size={15}/>} onClick={()=>show({type:'history',inquiry:q.id})}>查看经办记录</Button>
  </section>
}
function Hypothesis({q,turn,index=2}:{q:Inquiry,turn:Turn,index?:number}){
  const {b,show,go}=useDesk()
  const p=turn.plan??q.plan
  const actual=assess(b,q.sid)
  const initial=assess(b,p.sid,p)
  const preview=!!p.supplement&&index!==2
  const sim=preview?assess(b,p.sid,{...p,supplement:initial.supplement*index/2}):initial
  const pair=(label:string,x:string,y:string)=>x!==y?<div className="scenario-pair" key={label}><span><Type>{label}</Type></span><b><Type>{x}</Type></b><ArrowRight size={14}/><strong><Type>{y}</Type></strong></div>:null
  const power=(v:Assessment)=>{const r=v.resources[0].rest;return r==null?'待核':(r<0?'缺 ':'余 ')+num(Math.abs(r))}
  const area=(v:Assessment)=>{const r=v.resources[1].rest;return r==null?'待核':(r<0?'缺 ':'余 ')+num(Math.abs(r))}
  const probe=()=>{
    const draft=taskDraft(b,actual,'verify',q)
    draft.title='核实'+actual.s.name+'的假设条件'
    draft.org=p.open!=null?p.org:p.plusPower!=null||p.plusSpace!=null||p.supplyPower!=null||p.supplySpace!=null?actual.park?.id:actual.lead?.id
    draft.note='请核实以下条件是否成立。'+scenarioWords(p,sim)+'。拿到书面依据后再更新正式口径。'
    if(initial.supplement){
      draft.org=undefined
      draft.title='核实'+actual.s.name+'新增的 '+num(initial.supplement,3)+' '+sim.s.unit+'意向订单'
      draft.note='按“'+scenarioWords(p,sim)+'”试算。先请线索提供人确认买家和联系人，再取未来一年的可转清单，扣除指定供方和与现有订单重复的部分。取得凭证后单独建档。核实前按原安排办理。'
    }
    draft.refs=actual.relevant
    show({type:'newTask',fields:draft})
  }
  return <div className="paper step-card hypothesis">
    <div className="row"><GitCompareArrows size={18}/><Type>档案与假设对照</Type></div>
    <h3><Type>{preview?(index?'只算一半，另计 '+num(sim.supplement,3)+' '+sim.s.unit:'不计这笔新增意向'):scenarioWords(p,sim)}</Type></h3>
    <div className="scenario-stats">
      {pair('计入量',num(actual.volume)+' '+sim.s.unit,num(sim.volume)+' '+sim.s.unit)}
      {pair('订单覆盖',pct(actual.load,actual.rate),pct(sim.load,sim.rate))}
      {pair('电力 kVA',power(actual),power(sim))}
      {pair('厂房 ㎡',area(actual),area(sim))}
      {pair('约谈门槛',pct(actual.rate),pct(sim.rate))}
      {pair('判断',shortVerdict[actual.verdict],shortVerdict[sim.verdict])}
      {preview&&sim.volume===actual.volume&&<div className="scenario-pair"><span><Type>本次试算</Type></span><b><Type>{num(sim.volume,3)} {sim.s.unit}</Type></b><ArrowRight size={14}/><strong><Type>{pct(sim.load,sim.rate)}</Type></strong></div>}
    </div>
    <p><Type>{preview?'按这一档，'+(sim.verdict==='hold'?'还差 '+num(sim.deficit,3)+' '+sim.s.unit+' 才够约谈。':sim.title+'。')+'待核的完整意向仍是 '+num(initial.supplement,3)+' '+sim.s.unit+'。':sim.releaseTerms+'档案仍按原条件计算。确认后再改变正式安排。'}</Type></p>
    <Button onClick={probe} kind="border">交办核实</Button>
    {!isScenario(q.plan)?<Button kind="link" onClick={()=>go('cases',q.id,'base')}>回到正式研判</Button>:<Button kind="link" onClick={()=>{
      const original=b.inquiries.find(x=>x.sid===q.sid&&!isScenario(x.plan))
      if(original)go('cases',original.id,'base')
      else go('insight',q.sid)
    }}>看原始条件</Button>}
  </div>
}
function Detail({q}:{q:Inquiry}){
  const {b,route,show,go}=useDesk()
  const a=assess(b,q.sid,q.plan)
  const work=useBrief(q,a)
  const current=q.versions.at(-1)!
  const previous=q.versions.at(-2)
  const turn=route.part==='base'&&['assignment','direction','record'].includes(route.focus??'')?undefined:route.part==='base'?q.turns.findLast(t=>!isScenario(t.plan??q.plan)):q.turns.find(x=>x.id===route.part)??q.turns.at(-1)
  const scenario=turn&&isScenario(turn.plan??q.plan)
  const stale=turn&&turn.basedOn!==answerTag(b,turn.plan??q.plan)
  const action=b.actions.findLast(t=>t.inquiry===q.id&&t.status==='open')
  const g=a.gaps[0]
  const isActiveGap=g&&g.weight>=70
  const mandate=directionSheet(b,q)
  const hand=onFile(b,q.sid,q)
  const anchor=!isScenario(q.plan)&&q.plan.intent!=='compare'&&q.plan.intent!=='study'
  const d=diagnose(a)
  const target=route.focus?.startsWith('contact-')?route.focus.slice(8):''
  const [page,setPage]=useState(target?'对接线索':'摘要')
  const [selected,pick]=useState(target)
  const engage=anchor&&!scenario&&page==='摘要'&&(!turn||route.focus==='direction'||route.focus==='assignment')
  const assigned=!!work.current&&anchor&&!scenario&&!turn
  const guided=engage&&work.stage!=='base'&&!!(assigned||work.memo||route.focus==='direction')
  const tour=page==='对接线索'
  const p=turn?.plan&&!stale?turn.plan:q.plan
  const context=p!==q.plan?assess(b,p.sid,p):a
  const [stepAt,setStepAt]=useState({id:'',index:2})
  const dial=turn&&p.supplement&&page==='摘要'&&!stale?{index:stepAt.id===turn.id?stepAt.index:2,select:(index:number)=>setStepAt({id:turn.id,index})}:undefined
  const list=candidateLines(context)
  const index=Math.max(0,list.findIndex(st=>st.o.id===selected))
  function choose(n:number){
    if(!list[n])return
    materialSound.cue('sheet',n%6)
    pick(list[n].o.id)
    if(window.innerWidth<881&&document.querySelector('.visit-strip')!.getBoundingClientRect().top<0)requestAnimationFrame(()=>document.querySelector('.visit-strip')?.scrollIntoView({behavior:'smooth',block:'start'}))
  }
  function openContact(id:string){setPage('对接线索');pick(id)}
  const visits={list,selected:index,choose}
  const [tryIt,setTry]=useState(false)
  const ask=(text:string)=>show({type:'ask',initial:text,auto:true,inquiry:q.id})
  const currentChoice=q.disposition?.version===current.id
  const asked=turn&&!stale&&page==='摘要'
  const alreadyAnswered=(sentence:string)=>!!(asked&&sentence&&turn.answer.replace(/\s/g,'').includes(sentence.replace(/\s/g,'')))
  if(q.plan.intent==='study'&&turn)return <StudyCase q={q} key={turn.id+turn.basedOn} turn={turn} answer={<TurnCard q={q} turn={turn}/>}/>
  if(q.plan.intent==='compare')return <CouncilCase q={q} turn={turn} answer={turn?<TurnCard q={q} turn={turn}/>:null}/>
  return <div className={'wrap page enter detail-page '+(guided?'mission ':'')+(assigned?'work-routed':'')}>
    <div className="case-back row spread"><Back label={hearing(b,q)&&mandate?'当前委托':assigned?'本期任务':'全部研判'} action={()=>hearing(b,q)&&mandate?go('cases',q.id,'base','commission'):assigned?go('insight'):go('cases')}/><div className="case-meta row wrapline"><span><Type>{a.s.name}</Type></span><i/><Type>{mmdd(current.at)} 更新</Type><i/><Type>第 {q.versions.length} 版</Type>
        {q.disposition&&<Badge tone={currentChoice?'':'gold'}>{currentChoice?q.disposition.kind:'判断有变，待复议'}</Badge>}
      </div>
      <div className="row case-tools">
      <Button kind="link" size="sm" icon={<FileText size={16}/>} onClick={()=>show({type:'brief',inquiry:q.id})}>会商单</Button>
      {scenario?<Badge tone="blue">独立试算</Badge>:<Button kind="border" size="sm" onClick={()=>show({type:'decision',inquiry:q.id})}>{currentChoice?'调整意见':'采纳或调整'}</Button>}
    </div></div>
    <div className="detail-intro case-title-line">
      <h1><Type>{(asked?turn.q:assigned?work.question:q.question).replace(/(\d)\s+(kVA|㎡|吨|件|天|套)/ig,'$1\u00a0$2')}</Type></h1>
      {anchor&&!scenario&&<TaskOrigin q={q}/>}
    </div>
    <div className="case-layout">
      <div className="case-content vstack">
        <div className="case-tabs scrollable">
          {['摘要','证据与测算','对接线索','历次追问','版本记录'].map(name=><button className={page===name?'active':''} key={name} onClick={()=>setPage(name)}><Type>{name}{name==='历次追问'&&q.turns.length?' '+q.turns.length:''}</Type></button>)}
        </div>
        {page==='摘要'&&<>
          {turn&&!stale&&<section className="paper case-answer"><TurnCard q={q} turn={turn} visit={openContact} dial={dial}/></section>}
          {scenario&&!stale?null:guided?<IncomingWork q={q} a={a} w={work} proof={()=>setPage('证据与测算')} exchange={()=>openContact(work.partner?.id??'')}/>:<section className="paper summary-box">
            <div className="summary-heading row spread">{engage?<AgentName office="decision" detail={(a.lead?.name||a.s.name)+' · '+a.s.line} size={44}/>:<span><Type>{scenario&&!isScenario(q.plan)?'原档案判断 · '+a.s.line:turn?'关联项目 · '+a.s.line:'建议'}</Type></span>}<Status value={a.verdict}/></div>
            {!alreadyAnswered(a.title)&&<h2><Type>{a.title}</Type></h2>}
            {isScenario(q.plan)&&<p className="scenario-note">假设　{scenarioWords(q.plan,a)}</p>}
            {!alreadyAnswered(a.line)&&<p><Type>{a.line}</Type></p>}
            {(!turn||stale)&&(a.blocked.length>0||q.plan.intent==='host')&&<div className="summary-utilities"><Utilities a={a} q={q} p={q.plan}/></div>}
            {a.load!=null&&<LinePreview a={a} previous={previous} onTry={()=>setTry(!tryIt)}/>}
            {tryIt&&<Calculator a={a} q={q}/>}
            {a.pending.length>0&&a.verdict!=='check'&&<p className="uncertain">含 {a.pending.map(x=>x.org.name).join('、')} 的外协上限，尚未核清能转多少。</p>}
            <div className="row spread wrapline summary-foot"><button onClick={()=>setPage('证据与测算')}><Gauge size={16}/>查看测算与依据 </button>
            {previous&&<button onClick={()=>show({type:'change',inquiry:q.id})}><GitCompareArrows size={16}/>与上版比较</button>}</div>
          </section>}
          {turn&&stale&&<section className="paper case-answer"><TurnCard q={q} turn={turn} visit={openContact} dial={dial}/></section>}
          {(!scenario||stale)&&!guided&&<section className="paper basis">
            <div className="row spread"><h3>园区承接</h3><span className="muted">{a.park?.name}</span></div>
            <ResourceTable a={a}/><button className="inline-link" onClick={()=>setPage('对接线索')}>看项目方与本地协作对象 </button>
          </section>}
        </>}
        {page==='证据与测算'&&<EvidenceBoard a={a} q={q}/>}
        {tour&&<VisitCard key={list[index]?.o.id} {...visits} a={context} q={q} p={p}/>}
        {page==='历次追问'&&(q.turns.length?q.turns.toReversed().map(t=><div key={t.id} className="paper case-answer"><TurnCard q={q} turn={t} compact/></div>):<div className="paper"><Empty title="这项研判还没有追问"><Button kind="border" onClick={()=>ask('哪里最值得先核实？')}>问问还有什么缺口</Button></Empty></div>)}
        {page==='版本记录'&&<Timeline q={q}/>}
        <div className="case-composer"><AskBar inquiry={q.id} placeholder={guided&&work.p?'告诉梦泽新的条件，或问“为什么至少要 '+num(work.p.required,3)+' '+work.p.unit+'？”':undefined}/></div>
      </div>
      <aside className={'case-next vstack'+(engage?' case-research':'')}>
        {engage&&!a.impact&&!a.pilot&&<FlowTicket q={q}/>}
        {tour?<VisitIndex {...visits}/>:scenario?<Hypothesis q={q} turn={turn} index={dial?.index}/>:guided?<NextInvestigation a={a} q={q} w={work}/>:isActiveGap?<GapPrompt g={g} q={q}/>:<div className="paper step-card">
          <div className="row"><Waypoints size={17}/>建议下一步</div>
          <h3><Type>{a.impact?d.action:a.verdict==='blocked'?(a.blocked.some(r=>r.m==='power')?'先核增容，再谈分期':'先核可用厂房，再谈分期'):d.preferred==='pilot'&&a.verdict==='hold'?d.action:a.next}</Type></h3>
          <p><Type>{a.impact?d.sub:a.verdict==='blocked'?a.support+'。请'+(a.park?.name||'园区')+(a.park?.person?.split(' · ')[0]||'运营方')+'核实可兑现的时间，再和项目方对齐首期需求。':a.verdict==='hold'?d.sub:'按项目条件复核采购承诺和实际投产节奏。'}</Type></p>
          {a.impact?<Button onClick={()=>go('insight',q.sid,q.id)}>看试单和采购</Button>:a.verdict==='hold'&&a.bottleneck?<Button onClick={()=>go('insight',q.sid,q.id)}>看 {a.slow.length} 家企业的共同难题</Button>:
            action?<Button kind="light" onClick={()=>show({type:'task',id:action.id})}>跟进行动</Button>:<Button onClick={()=>show({type:'decision',inquiry:q.id})}>安排跟进</Button>}
        </div>}
        <div className="paper side-options">
          <h3><Type>接着问</Type></h3>
          {[hand&&!scenario?'为什么选这座城市？流空间给了哪些依据？':!scenario&&a.verdict==='hold'&&a.deficit&&a.deficit>0?'若另有一家能转 '+num(a.deficit,3)+' '+a.s.unit+' 呢？':'这个结论最怕哪条信息有误？','去哪里找，先和谁谈？',mandate?'本期目标和规划依据是什么？':'能否先让本地企业补上能力？'].map(text=><button key={text} onClick={()=>ask(text)}><Type>{text}</Type></button>)}
        </div>
        {q.disposition&&<section className="paper disposition"><b>{q.disposition.kind} · {mmdd(q.disposition.at)}</b><p>{q.disposition.reason}</p>{!currentChoice&&<Badge tone="gold">当时的版本已更新</Badge>}</section>}
        <div className="row side-links wrapline"><button onClick={()=>show({type:'write',org:g?.org.id??a.lead?.id,sid:q.sid,metric:isActiveGap?g.metric:undefined})}><PencilLine size={15}/>补证或纠正</button><button onClick={()=>show({type:'history',inquiry:q.id})}><History size={15}/>经办记录</button></div>
      </aside>
    </div>
  </div>
}

export function Decide({inquiry}:{inquiry:string}){
  const {b,busy,back,save,toast,show}=useDesk()
  const q=b.inquiries.find(q=>q.id===inquiry)!,a=assess(b,q.sid,q.plan),d=diagnose(a)
  const [choice,setChoice]=useState<'采纳'|'暂缓'|'另作判断'>('采纳')
  const [note,setNote]=useState('')
  const existing=b.actions.find(t=>t.inquiry===q.id&&t.status==='open')
  const [follow,setFollow]=useState(!existing)
  const gap=a.gaps[0]
  const type=gap&&gap.weight>70?'verify':a.verdict==='hold'&&d.preferred==='pilot'?'pilot':a.verdict==='meet'?'meet':a.verdict==='blocked'||a.verdict==='check'?'verify':'monitor'
  const fields=taskDraft(b,a,type,q)
  const canSubmit=note.trim().length>0||choice==='采纳'
  async function submit(){
    if(!canSubmit)return
    const reason=note.trim()||a.next
    if(choice==='采纳'&&follow){show({type:'newTask',fields:{...fields,note:note.trim()?reason+'。'+fields.note:fields.note,adopt:true}});return}
    const next=await save({type:'decide',inquiry:q.id,kind:choice,reason})
    if(!next)return
    toast('已保存意见与对应版本')
    if(existing&&choice==='采纳')show({type:'task',id:existing.id},true)
    else back()
  }
  return <Sheet title="会商意见" sub={q.question} footer={<><Button kind="quiet" onClick={back}>取消</Button><Button disabled={!canSubmit} loading={busy} onClick={submit}>{choice==='采纳'&&follow?'确认跟进安排':'保存意见'}<Check size={15}/></Button></>}>
    <div className="vstack">
      <div className="method-focus"><b>第 {q.versions.length} 版 · {a.title}</b><p><Type>{a.line}</Type></p></div>
      <div className="choice-tabs">{(['采纳','暂缓','另作判断'] as const).map(x=><button key={x} className={choice===x?'selected':''} onClick={()=>setChoice(x)}>{x}</button>)}</div>
      <Field name={choice==='采纳'?'补充理由（可选）':'留下判断和理由'}><textarea value={note} onChange={e=>setNote(e.target.value)} placeholder={choice==='采纳'?a.next:'哪些依据改变了你的看法？'} maxLength={650}/></Field>
      {choice==='采纳'&&(existing?<span className="muted">已有跟进安排　{existing.title} · {relative(existing.due)}</span>:<label className="row"><input type="checkbox" checked={follow} onChange={e=>setFollow(e.target.checked)}/>同时跟进　{fields.title}</label>)}
    </div>
  </Sheet>
}
