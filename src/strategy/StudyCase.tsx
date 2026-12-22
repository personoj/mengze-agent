import type {ReactNode} from 'react'
import {useId,useMemo,useState} from 'react'
import { ChevronDown, GitBranch, History, RotateCcw, Search } from 'lucide-react'
import type {Inquiry,StudyInputs,Turn} from '../../shared/types.ts'
import type {Stage} from '../../shared/field.ts'
import {investigation} from '../../shared/field.ts'
import {adjustedCounty,countyResearch,inputWords} from '../../shared/study-question.ts'
import {assess} from '../../shared/analysis.ts'
import {answerTag} from '../../shared/agent.ts'
import {mmdd,num,time} from '../../shared/format.ts'
import {classify} from '../../shared/study.ts'
import {useDesk} from '../store.tsx'
import {Button,AskBar,Badge,Back,Sources} from '../ui.tsx'
import {Type,Prose} from '../Type.tsx'
import {Caliper} from '../model/Caliper.tsx'
import {Valley} from '../model/Valley.tsx'
import {materialSound} from '../sounds.tsx'
import './study-case.css'

/** A saved answer always refers to its saved inputs. The brass slider is
 * ephemeral. A new turn can explicitly ask about that trial, never save it. */
export function StudyCase({turn,q,answer}:{turn:Turn,q:Inquiry,answer:ReactNode}){
  const {b,go,show}=useDesk()
  const p=turn.plan??q.plan
  const a=useMemo(()=>assess(b,p.sid),[b,p.sid])
  const original=a.study.data
  const read=useMemo(()=>adjustedCounty(original,p),[original,p])
  const sample=read.data
  const directional=read.factor==='flow'&&!!(p.countyTrial?.firms||p.countyTrial?.flow)
  const stale=answerTag(b,p)!==turn.basedOn
  const [draft,setValue]=useState<StudyInputs>()
  const [inspect,setStage]=useState<Stage>()
  const data=draft??sample
  const active=draft?classify(data):read
  const adjusted=data.flowMean!==sample.flowMean||data.gdpEnd!==sample.gdpEnd
  const hypothetical=adjusted||!!p.countyTrial
  const cue=investigation(a,active,!hypothetical)
  const stage=inspect??cue.focus
  const now=cue.checks[stage]
  const other=q.turns.filter(t=>t.id!==turn.id).toReversed()
  function trial(value:StudyInputs){
    const type=classify(value).kind
    if(type!==active.kind)setStage(undefined)
    setValue(value)
  }
  function switchTo(s:Stage){materialSound.cue('choose');setStage(s)}
  const inspectForm=()=>show({type:'plan',sid:a.s.id,method:true})
  const actual=()=>show({type:'plan',sid:a.s.id,stage:!hypothetical?stage:undefined})
  const test=p.countyTrial?inputWords(p):''
  const toPlan=()=>{
    const step=inputWords({countyTrial:{...p.countyTrial,...(active.factor==='flow'?{flowMean:data.flowMean}:{gdpEnd:data.gdpEnd})}})
    const condition=step.replace('期末 GDP ','期末 GDP 变成 ').replace('人口净流均值 ','人口净流均值改成 ').replace('期末规上企业 ','期末规上企业数改成 ')
    const question='如果'+condition+'，县域初判和核查方向会变吗？'
    show({type:'ask',initial:question,inquiry:q.id,auto:true})
  }
  const justAsk=(prompt:string)=>show({type:'ask',initial:prompt,inquiry:q.id,auto:true})
  const title=hypothetical?'按试算先查什么':'回到'+a.s.name+'，先查什么？'
  return <div className="wrap page enter study-brief">
    <div className="row spread study-way">
      <Back label="全部研判" action={()=>go('cases')}/>
      <span><Type>{b.area} · 县域初判</Type></span>
      {b.demo&&<Badge tone="gold">虚构样本</Badge>}
      <Button className="method-link" kind="border" size="sm" icon={<GitBranch size={15}/>} onClick={inspectForm}>看分型依据</Button>
    </div>
    <h1><Type>{turn.q}</Type></h1>
    <div className="study-pair">
      <div className="study-main">
        <section className="paper study-calc">
          <div className="study-yearline">
            <div><b><Type>{data.firstYear} — {data.lastYear}</Type></b><span><Type>{test?'提问假设':'县域统计'}</Type></span></div>
            <span><Type>{active.kind==='待定'?active.short:active.factor==='flow'?'人口净流取 '+data.flowStart+'—'+data.flowEnd+' 年均值':'单位企业产出 = GDP ÷ 规上企业数'}</Type></span>
          </div>
          {directional?<DirectionTest result={read} choose={justAsk}/>:<Caliper base={sample} data={data} change={trial} assumed={!!p.countyTrial}/>}
          <div className="study-bind">
            <span><Type>{test?'提问采用'+test:original.source||'暂无统计出处'}</Type></span>
            {test?<button onClick={()=>justAsk('回到档案原值，本县按什么依据判定？')}><RotateCcw size={14}/><Type>按档案重算</Type></button>:
              <button onClick={inspectForm}><Type>式（7-3）</Type></button>}
          </div>
        </section>
        {adjusted?<section className="paper study-reply trial" aria-live="polite">
          <div className="row spread trial-top"><h3><Type>试算 · {active.short}</Type></h3><Button kind="light" onClick={toPlan}>按这个数追问</Button></div>
          <p><Prose>在这个条件下，{active.focus}。{active.notes.alternative} 本县档案仍为{a.study.kind}。</Prose></p>
          <div className="row"><Button kind="link" onClick={()=>{setValue(undefined);setStage(undefined)}}>回到原答复</Button></div>
        </section>:<section className="paper study-reply">{answer}</section>}
        {!!other.length&&<details className="paper study-history">
          <summary><History size={15}/> <Type>本次会商的其他提问 · {other.length}</Type> <ChevronDown size={14}/></summary>
          {other.map(t=><button key={t.id} onClick={()=>go('cases',q.id,t.id)}>
            <b><Type>{mmdd(t.at)}　{time(t.at)}</Type></b><span><Type>{t.q}</Type></span>
          </button>)}
        </details>}
        <div className="case-composer"><AskBar inquiry={q.id} placeholder={data.firmStart?'再问一句，如果期末规上企业数为 '+num(data.firmStart)+' 家呢？':'还需要补哪些县域数据？'}/></div>
      </div>
      <aside className="study-guide">
        <section className="study-local paper">
          <div className="study-guidehead">
            <div className="row"><Search size={16}/><Type>{hypothetical?'试算中的调查方向':'企业与园区证据'}</Type></div>
            <h2><Type>{title}</Type></h2>
          </div>
          <Valley area={b.area} kind={active.kind} stage={stage} choose={switchTo}/>
          <div className="study-check" key={stage+active.kind+String(hypothetical)}>
            {now.evidence&&<b><Type>{now.evidence}</Type></b>}
            <p><Type>{now.question}</Type></p>
            <p className="muted"><Type>{now.rival}</Type></p>
            {!hypothetical&&!!now.refs.length&&<Sources ids={now.refs} max={2}/>}
          </div>
          <div className="study-open">
            <Button onClick={actual}>{hypothetical?'回查本县记录':'看核查对象和依据'}</Button>
            <Button kind="link" onClick={()=>go('insight',a.s.id)}>查看产业观察</Button>
          </div>
        </section>
        <div className="study-origin">
          <p><Type>{countyResearch}。</Type></p>
          <p><Type>分型只用县域统计。{a.rate!=null?'约谈条件来自'+(a.lead?.name??'项目方')+'，':''}{a.target!=null?num(a.target)+' 天是企业提出的'+a.s.process+'目标。':'企业回访和行动结果用来验证下一步。'}</Type></p>
          {stale&&<p>本页刻度根据最新档案重算。原答复保留供回查。</p>}
        </div>
      </aside>
    </div>
  </div>
}

function DirectionTest({result,choose}:{result:ReturnType<typeof adjustedCounty>,choose:(q:string)=>void}){
 const id='fork'+useId().replace(/\W/g,'')
 const branch=result.kind==='过流型'?0:result.kind==='衰退型'?1:-1
 const premise=result.short.split('，')[0]
 return <div className="flow-branch">
   <div className="fork-head">
     <b><Type>{premise.replace('规上企业数','企业数')}</Type></b>
     <div><Type>看人口净流均值</Type></div>
     <small><Type>按增减方向判别</Type></small>
   </div>
   <svg viewBox="0 0 170 164" preserveAspectRatio="none" aria-hidden="true">
     <defs>
       <linearGradient id={id+'rail'} x2="0" y2="1">
       {['#69422a','#d1a56d','#fff5c8','#bd8640','#98703b'].map((c,i)=><stop key={i} offset={i/4} stopColor={c}/>)}
       </linearGradient>
       <radialGradient id={id+'pin'} cx=".33" cy=".21" r=".9">
         {['#fffdd2','#ffe4a1','#b88343','#82592f','#edcb80'].map((c,i)=><stop key={i} offset={i/4} stopColor={c}/>)}
       </radialGradient>
     </defs>
     <g fill="none" strokeLinecap="round" strokeLinejoin="round">
       {[42,122].map((end,i)=>{
         const d='M7 82H53C104 82 90 '+end+' 143 '+end+'H164'
         return <g key={end}>
          <path d={d} stroke="#001f1b" strokeWidth="12" opacity=".72"/>
          <path d={d} stroke="#83aa94" strokeWidth="9" opacity=".58"/>
          <path d={d} stroke="#123f3c" strokeWidth="6"/>
          {i===branch&&<path pathLength="1" className="lit-rail" d={d} stroke="#f0ce86" strokeWidth="4"/>}
          <circle cx="154" cy={end} r="6.9" fill={i===branch?'url(#'+id+'pin)':'#387566'} stroke="#97ad95" strokeWidth=".8"/>
         </g>
       })}
     </g>
     <circle cx="53" cy="82" r="10.5" fill="#365a49" stroke="#e7c789" strokeWidth="1.4"/>
     <g transform={`rotate(${branch===0?-15:branch===1?15:0} 53 82)`}>
       <path d="M51 76L97 81Q101 82 97 83L51 88Z" fill={'url(#'+id+'rail)'} stroke="#82552f" strokeWidth=".68"/>
     </g>
     <circle cx="53" cy="82" r="7.6" fill={'url(#'+id+'pin)'}/>
   </svg>
   <div className="fork-right">
    {(['过流型','衰退型'] as const).map((v,i)=>{
       const word=i===0?'大于 0':'小于或等于 0'
       return <button key={v} disabled={i===branch} className={i===branch?'right-now':''}
           onClick={()=>choose('如果'+premise+'，人口净流均值'+(i?'非正':'为正')+'，该先查什么？')}>
        <span><Type>{word}</Type></span>
        <b><Type>{v}</Type></b>{i===branch?<span className="fork-mark"><Type>本次</Type></span>:null}
       </button>
    })}
   </div>
 </div>
}
