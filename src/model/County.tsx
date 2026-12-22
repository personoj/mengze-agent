import { useState } from 'react'
import { Check, ChevronDown, Compass, GitBranch, PencilLine, RotateCcw, Search, SlidersHorizontal } from 'lucide-react'
import { classify, demoStudies, metricSign, missingStudy } from '../../shared/study.ts'
import type { Archetype } from '../../shared/study.ts'
import type { StudyInputs } from '../../shared/types.ts'
import { assess } from '../../shared/analysis.ts'
import type { Assessment } from '../../shared/analysis.ts'
import { mmdd, num, pct } from '../../shared/format.ts'
import { useDesk } from '../store.tsx'
import { Badge, Button, Field, Sheet } from '../ui.tsx'
import { Type } from '../Type.tsx'
import { taskDraft, purchaseDraft } from '../plans.ts'
import { investigation, stageLine } from '../../shared/field.ts'
import type { Stage } from '../../shared/field.ts'
import { Caliper } from './Caliper.tsx'
import { Ruler } from 'lucide-react'
import { Valley } from './Valley.tsx'
import './county.css'

type Detail=ReturnType<typeof classify>
const knownTypes:Archetype[]=['共生型','依附型','过流型','衰退型']
const origin:Record<Archetype,string>={'共生型':'单位产出增长','依附型':'单位产出未增','过流型':'人口净流为正','衰退型':'人口净流非正','待定':'关键数据缺失'}
function Signed({n}:{n:number|null}){
  return <span className={'signed '+(n==null?'missing':n>0?'positive':n<0?'negative':'zero')}><Type>{metricSign(n)}</Type></span>
}
function Funnel({d}:{d:Detail}){
  const current=d.kind,ix=knownTypes.indexOf(current)
  const paths=['M80 95C112 95 108 46 142 46','M80 95C112 95 108 144 142 144',
               'M229 46C248 46 247 22 277 22','M229 46C248 46 247 70 277 70',
               'M229 144C248 144 247 120 277 120','M229 144C248 144 247 168 277 168']
  const on=(i:number)=>i<2?(i===0?d.factor==='ability':d.factor==='flow'):ix===i-2
  return <div className="branch-tree">
    <svg viewBox="0 0 435 190" preserveAspectRatio="none" aria-hidden="true">
      {paths.map((p,i)=><g key={p}><path d={p} fill="none" stroke="#d5e0d8" strokeWidth="1.25"/>{on(i)&&<path key={current} className="branch-on" pathLength="1" d={p} fill="none" stroke="#23836c" strokeWidth="2.35" strokeLinecap="round"/>}</g>)}
    </svg>
    <div className="root-study node-box"><span><Type>规上企业数</Type></span><Signed n={d.growth}/><small><Type>年均对数变化</Type></small></div>
    <div className={'node-box fork-upper '+(d.factor==='ability'?'branch-active':'')}><small><Type>企业数增长</Type></small><span><Type>单位企业产出</Type></span>{d.factor==='ability'?<Signed n={d.capacity}/>:<em>本次不取</em>}</div>
    <div className={'node-box fork-bottom '+(d.factor==='flow'?'branch-active':'')}><small><Type>企业数未增</Type></small><span><Type>人口净流均值</Type></span>{d.factor==='flow'?<b>{d.data.flowMean==null?'缺数据':(d.data.flowMean>0?'+':'')+num(d.data.flowMean,3)}</b>:<em>本次不取</em>}</div>
    {knownTypes.map((k,i)=><div key={k} className={'leaf-study '+(k===current?'branch-active':'')} style={{top:[11.6,36.84,63.15,88.42][i]+'%'}}><span><Type>{origin[k]}</Type></span><b><Type>{k}</Type></b>{k===current&&<Check size={14}/>}</div>)}
  </div>
}
export function CountyBadge({a}:{a:Assessment}){
  const {show,b}=useDesk()
  return <button className="county-badge" onClick={()=>show({type:'plan',sid:a.s.id})} aria-label={'县域初判 '+a.study.kind+'，换地试算'}>
    <GitBranch size={16}/><span><Type>{b.area} · {a.study.kind}{a.study.kind==='待定'?'':'初判'}</Type></span><i/><Type>换地试算</Type>
  </button>
}
export function CountyPanel({sid,stageAt,method=false}:{sid:string,stageAt?:Stage,method?:boolean}){
  const {b,back,save,toast,busy,show}=useDesk()
  const a=assess(b,sid),orig=b.studies?.at(-1)
  const base:StudyInputs=orig??missingStudy
  const [sample,setSample]=useState(0),[data,change]=useState<StudyInputs>(base),[editing,setEditing]=useState(!orig)
  const [tree,setTree]=useState(method)
  const [ruler,measure]=useState<StudyInputs>()
  function switchDisplay(toTree:boolean){
    setTree(toTree)
    setEditing(false)
    measure(undefined)
  }
  const [selectedStage,setStage]=useState<Stage|undefined>(stageAt)
  const active=classify(ruler??data)
  const scenarios=[{area:b.area,data:base},...demoStudies.filter(x=>x.area!==b.area),{area:'缺数样本',data:{...missingStudy,firmStart:104,flowMean:20}}]
  const simulation=sample!==0
  const selected=scenarios[sample]
  const changed=JSON.stringify(data)!==JSON.stringify(selected.data)
  function select(i:number){measure(undefined);setSample(i);change(scenarios[i].data);setEditing(false);setStage(undefined)}
  const patch=(p:Partial<StudyInputs>)=>{setStage(undefined);change(v=>({...v,...p}))}
  const numeric=(key:Exclude<keyof StudyInputs,'source'>,name:string,year=false)=><Field name={name}>
    <input type="number" min={year?1900:key==='flowMean'?undefined:0} max={year?2200:undefined} placeholder="缺数据" value={data[key]??''}
      onChange={e=>patch({[key]:e.target.value===''?null:e.target.valueAsNumber})}/>
  </Field>
  const ready=data.firstYear&&data.lastYear&&data.flowStart&&data.flowEnd&&data.firstYear<data.lastYear&&data.flowStart<=data.flowEnd&&data.source.trim()
  const field=!simulation&&!changed&&!ruler
  const cue=investigation(a,active,field)
  const stage=ruler?cue.focus:selectedStage??cue.focus
  const lead=cue.checks[stage]
  const recent=b.inquiries.find(q=>q.sid===sid&&q.id===a.result?.inquiry)??b.inquiries.find(q=>q.sid===sid&&q.plan.intent!=='study')
  const draft=lead.purchase&&field?purchaseDraft(b,a,recent):undefined
  const title=draft?.title??'核实'+lead.subject
  const duplicate=lead.existing??a.actions.find(t=>(t.status==='paused'||t.status==='open')&&t.title===title)?.id
  const action=duplicate?'查看已有行动':lead.purchase&&(a.purchase?.stale)?'核对采购记录':'交办这项核查'
  const summary=active.kind==='待定'?'待补数据':active.kind+'初判'
  const marker=ruler?'按试算结果先查':field?(stage===cue.focus?cue.focus!==cue.macro?'现场优先查':'下一项核查':stageLine[stage]):stage===cue.macro?'换地后先查':stageLine[stage]
  const submit=async()=>{
    if(simulation||!ready)return
    if(await save({type:'study',study:data})){back();toast('已更新县域初判，各产业仍按各自证据研判')}
  }

  const ask=()=>{
    if(!field)return
    if(duplicate)return show({type:'task',id:duplicate})
    if(lead.purchase&&a.purchase?.stale)return show({type:'evidence',id:a.purchase.follow!.outcome!.purchaseFact!})
    const fields=taskDraft(b,a,'verify',recent)
    const who=lead.org?b.orgs.find(o=>o.id===lead.org)?.name:active.notes.actor
    show({type:'newTask',fields:draft??{...fields,org:lead.org??a.office?.id,refs:lead.refs,title,note:'请与'+who+'核对。'+lead.question+' '+lead.rival}})
  }
  function evidence(){
    if(lead.existing)return show({type:'task',id:lead.existing})
    if(stage==='积累'&&a.result)return show({type:'task',id:a.result.id})
    const explain=(value:string,expression:string,note:string,refs=lead.refs)=>show({type:'calculation',proof:{title:lead.subject,value,expression,note,refs}})
    if(stage==='积累'&&lead.subject==='交期对本地采购的影响'){
      const list=a.slow.map(w=>a.get(w.org,'lead').fact!.id)
      return explain(num(a.waitAvg)+' 天','（'+a.slow.map(w=>num(w.current)).join(' + ')+'）÷ '+a.slow.length+' = '+num(a.waitAvg)+' 天','只统计实际交期长于期望的企业。均值用于发现共性问题，试单要逐批验收。',list)
    }
    if(stage==='转化'&&a.blocked.length){
      const g=a.blocked[0],u=g.m==='power'?' kVA':' ㎡'
      return explain('还差 '+num(-g.rest!)+u,'项目所需 '+num(g.need)+' − 园区可用 '+num(g.available.n)+' = '+num(-g.rest!)+u,lead.rival,g.refs)
    }
    if(stage==='引力'&&lead.evidence.startsWith('订单覆盖率')&&a.cap){
      return explain(pct(a.load),num(a.volume)+' ÷ '+num(a.cap)+' × 100% = '+pct(a.load),'本地年可转单量占拟建年产能的比例。请分别核对项目方的约谈门槛和各买方承诺。',[...a.capacity.refs,...a.gate.refs,...a.rows.flatMap(r=>r.refs)])
    }
    if(lead.refs.length===1)return show({type:'evidence',id:lead.refs[0]})
    return explain(lead.evidence,lead.question,lead.rival)
  }
  const metric=(name:string,n:number|null,rate=true)=><>{name} <b className={'signed '+(n==null?'missing':n>0?'positive':n<0?'negative':'zero')}>{rate?metricSign(n):n==null?'缺数据':(n>0?'+':'')+num(n,3)}</b></>
  const controls=<Button kind="border" size="sm" icon={tree?<Compass size={15}/>:<GitBranch size={15}/>} onClick={()=>switchDisplay(!tree)}>{tree?'看县域图景':'看分型依据'}</Button>
  return <Sheet title="同一项招商，换个地方先问什么？" extra={controls} width="large" className="study-sheet"
    footer={<><span className="foot-note">{field?b.area+' · '+a.s.name+'　'+(lead.evidence?'结合本地记录':'县域调查方向'):'虚构情景只作试算，不改动当前档案'}</span>
      {ruler?<Button kind="border" onClick={()=>measure(undefined)} icon={<RotateCcw size={15}/>}>返回分型</Button>:!field?<Button kind="quiet" icon={<RotateCcw size={15}/>} onClick={()=>select(0)}>恢复本县</Button>:<Button kind="quiet" onClick={back}>返回观察</Button>}
      {ruler?<Button onClick={()=>{switchDisplay(false);select(0)}}>看本县图景</Button>:editing&&changed&&!simulation?<Button onClick={submit} disabled={!ready} loading={busy}>保存至{b.area}</Button>:
        field?<Button onClick={ask}>{action}</Button>:<Button kind="light" icon={<SlidersHorizontal size={16}/>} onClick={()=>setEditing(!editing)}>{editing?'收起参数':'修改试算数据'}</Button>}</>}>
    <div className="study-switch scrollable">{scenarios.map((x,i)=><button key={i} aria-pressed={sample===i} className={sample===i?'on':''} onClick={()=>select(i)}><Type>{x.area}{i===0?' · 当前':''}</Type></button>)}</div>
    <div className="research-title">
      <div><div className="result-origin"><h3><Type>{selected.area} · {summary}</Type></h3><Badge tone={simulation||b.demo||changed?'gold':'muted'}>{ruler?'临时试算':simulation?'虚构对照':changed?'试算中':b.demo?'虚构数据':'本地统计'}</Badge></div><p><Type>{active.short}。{active.focus}。</Type></p></div>
      {!tree&&<button className="pill-metric" onClick={()=>setTree(true)} title="查看分型过程">{metric('规上企业数',active.growth)}
        {active.factor!=='stock'&&<><i/>{active.factor==='ability'?metric('单位企业产出',active.capacity):metric('人口净流均值',data.flowMean,false)}</>}</button>}
    </div>
    {ruler?<Caliper base={data} data={ruler} change={measure} small/>:tree?<Funnel d={active}/>:<Valley area={selected.area} kind={active.kind} stage={stage} choose={setStage}/>}
    {tree&&!ruler&&<div className="study-statline">
      <span>{data.firstYear}–{data.lastYear} 年　规上企业 {num(data.firmStart)} → {num(data.firmEnd)} 家　{active.factor==='flow'?data.flowStart+'–'+data.flowEnd+' 年人口净流均值 '+num(data.flowMean,3):'GDP '+num(data.gdpStart)+' → '+num(data.gdpEnd)+' 亿元'}</span>
      <div className="row study-tools">
        {!editing&&active.kind!=='待定'&&<button className="rule-try" onClick={()=>measure(data)}><Ruler size={15}/><Type>试试分界</Type></button>}
        <button onClick={()=>setEditing(!editing)}><PencilLine size={14}/>{editing?'收起参数':'改数试算'}</button>
      </div>
    </div>}
    {!editing&&<div className={'research-action'+(ruler?' in-rule':'')} key={sample+active.kind+stage} aria-live="polite">
      <div className="row">
        <b><Search size={15}/>{marker}{marker===stageLine[stage]?'':' · '+stage}</b>
        {lead.evidence&&(lead.refs.length?<button className="field-evidence" onClick={evidence}><Type>{lead.evidence}</Type></button>:<span>{lead.evidence}</span>)}
      </div>
      <p><Type>{lead.question}</Type></p>
      <p><Type>{lead.rival}</Type></p>
    </div>}
    {!tree&&<div className="study-statline">
      <span>{active.factor==='flow'?data.firstYear+'–'+data.lastYear+' 年规上企业数 · '+data.flowStart+'–'+data.flowEnd+' 年人口净流':data.firstYear+'–'+data.lastYear+' 年均对数变化 · 单位企业产出 = GDP ÷ 规上企业数'}</span>
      <button onClick={()=>setEditing(!editing)}><PencilLine size={14}/>{editing?'收起参数':'改数试算'}</button>
    </div>}
    {editing&&<div className="study-editor">
      <div className="grid-2">
        {numeric('firstYear','起始年',true)}{numeric('lastYear','截止年',true)}
        {numeric('firmStart','期初规上企业数')}{numeric('firmEnd','期末规上企业数')}
        {numeric('gdpStart','期初地区生产总值（亿元）')}{numeric('gdpEnd','期末地区生产总值（亿元）')}
        {numeric('flowStart','人口净流起始年',true)}{numeric('flowEnd','人口净流截止年',true)}
        {numeric('flowMean','人口净流均值（保留正负）')}
        <Field name="数据出处"><input maxLength={150} value={data.source} onChange={e=>patch({source:e.target.value})}/></Field>
      </div>
    </div>}
    {editing&&<div className="research-action"><b>{marker}</b><p>{lead.question}</p><p><Type>{lead.rival}</Type></p></div>}
    <details className="study-ref"><summary>分型口径与研究出处 <ChevronDown size={14}/></summary>
      <p>规模看规上企业数。单位企业产出用地区生产总值除以规上企业数近似，年均对数变化为 ln（期末值 ÷ 期初值）÷ 年数。企业数未增加时，改看 {data.flowStart}–{data.flowEnd} 年人口净流均值。缺少当前分支必需的数据就先待定。</p>
      <p>分型只提示调查方向。园区、行业和单次试单的变化，单独用业务指标验证。</p>
      <p>方法依据　课题组《县域经济产业集群与产业园区共生模式研究报告》§7.1 式（7-3）、表 7-1A 与表 7-1B。调查方向参考表 7-6A 至 7-8。</p>
      <p>数据来源　{data.source||'尚未填写'}{!simulation&&orig?' · '+mmdd(orig.at)+' 由'+orig.actor+'记录':''}</p>
    </details>
  </Sheet>
}
