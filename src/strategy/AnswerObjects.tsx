import {useId,useState} from 'react'
import {ArrowRight} from 'lucide-react'
import {milestones} from '../../shared/horizon.ts'
import {chronicle} from '../../shared/memory.ts'
import type {Assessment} from '../../shared/analysis.ts'
import type {Inquiry,Plan,Turn} from '../../shared/types.ts'
import {mmdd,num,recordKind} from '../../shared/format.ts'
import {useDesk} from '../store.tsx'
import {Type} from '../Type.tsx'
import {recording,FactReplay} from '../Replay.tsx'
import {priorNote} from '../memory/Brief.tsx'
import {Material,url} from '../memory/materials.tsx'
import {JournalBook} from '../memory/Papers.tsx'
import {Cassette} from '../memory/Cassette.tsx'
import {Thing} from '../memory/Things.tsx'
import {Diorama} from './Diorama.tsx'
import {gateQuery,tradeQuery,waitingQuery} from '../../shared/lookback.ts'
import {Previous,Gate,WaitTimes} from './Reason.tsx'
import './answer.css'

function PathObjects({a,q}:{a:Assessment,q:Inquiry}){
  const {go}=useDesk()
  const rows=milestones(a)
  if(rows.every(r=>r.days==null))return null
  return <div className="answer-paths">
    {rows.map(r=><button key={r.key} className={(r.preferred?'first ':'')+'by-'+r.key} onClick={()=>go('insight',a.s.id,q.id,'horizon-'+r.key)}
      aria-label={'推演'+r.name+'，'+(r.days!=null?num(r.days,3)+'天':'周期待核')}>
      <Diorama s={a.s} which={r.key} on={r.days!=null&&r.days<=30} count={a.slow.length}/>
      <div className="path-caption">
        <div><Type>{r.name}</Type></div>
        <strong><Type>{r.days==null?'待核':num(r.days,3)+' 天'}</Type></strong>
        <small><Type>{r.stage}</Type></small>
      </div>
    </button>)}
  </div>
}
function Receipts({a,q}:{a:Assessment,q:Inquiry}){
  const {b,show,go}=useDesk()
  const p=a.purchase,o=p?.orders
  const target=[a.result?.id??a.pilot?.id,p?.follow?.id,o?.last?.t.id]
  const story=chronicle(b,a.s.id).story.filter(x=>target.includes(x.action?.id)&&['pilot','invoice','consignment'].includes(x.kind))
  if(!story.length||p?.stale||o?.stale)return null
  return <div className={'answer-receipts n'+story.length}>
    {story.map((step,i)=><div key={step.id}>
      {i>0&&<ArrowRight className="proof-hop" size={17}/>}
      <button aria-label={'回查'+step.tab} onClick={()=>step.fact&&step.kind!=='pilot'?show({type:'evidence',id:step.fact.id}):show({type:'task',id:step.action!.id})}>
        <div className="evidence-stamp"><Thing s={a.s} chapter={step}/></div>
        <div><span><Type>{step.kind==='pilot'&&step.action?.outcome?'试单均值':step.tab}</Type></span>
        <b><Type>{step.kind==='invoice'&&p?.n!=null?num(p.n)+' '+a.s.unit:step.value}</Type></b></div>
      </button>
    </div>)}
    <button className="receipt-link" onClick={()=>go('insight',a.s.id,q.id)} aria-label="回看试单与采购">
      <Type>看复盘</Type>
    </button>
  </div>
}
function Original({a,p,t}:{a:Assessment,p:Plan,t:Turn}){
  const {show,b}=useDesk()
  const id='source'+useId().replace(/\W/g,'')
  const [head,set]=useState(0)
  const org=a.orgs.find(o=>o.id===p.org)??a.gaps[0]?.org
  if(!org)return null
  const gap=a.gaps.find(g=>g.org.id===org.id)
  const note=priorNote(a,org,gap?.question)
  const candidate=note?.f
  const row=a.rows.find(r=>r.org.id===org.id)
  const specific=row?.open.fact?.interview&&t.refs.includes(row.open.fact.id)&&/原话|上次|转单|企业说|回访|口述/.test(t.q)
  const source=specific?row.open.fact:candidate&&t.refs.includes(candidate.id)?candidate:a.facts.findLast(f=>f.org===org.id&&t.refs.includes(f.id))
  if(!source?.quote)return null
  const voice=recording(b,source)
  const read=()=>show({type:'evidence',id:source.id})
  return <div className="answer-source">
    <button className="answer-original" onClick={read} aria-label={'回查'+org.name+'原始依据'}>
      <svg viewBox="4 -2 157 133" fill="none" aria-hidden="true">
        <Material id={id}/>
        <ellipse cx="84" cy="104" rx="68" ry="17" fill={url(id+'shade')} opacity=".48"/>
        {voice?<Cassette id={id} playhead={head}/>:<JournalBook id={id} chapter={{value:source.date.slice(5).replace('-','.')}}/>}
      </svg>
      <div>
        <div className="original-caption"><Type>{org.name} · {recordKind(source)}　{mmdd(source.date)}</Type></div>
        <p><Type>“{source.quote.length>106?source.quote.slice(0,104)+'…':source.quote}”</Type></p>
      </div>
    </button>
    {voice&&<FactReplay f={source} onFrame={set} onRelease={()=>set(0)}/>}
  </div>
}
export function AnswerObjects({a,p,t,q}:{a:Assessment,p:Plan,t:Turn,q:Inquiry}){
  const pair=t.tools.find(row=>row.pair)?.pair
  if(gateQuery(t.q))return <Gate a={a}/>
  if(a.result&&tradeQuery(t.q)&&(!p.org||p.org===a.purchase?.org.id))return <Receipts a={a} q={q}/>
  if(pair)return <Previous pair={pair} a={a}/>
  if(a.slow.length&&waitingQuery(t.q))return <WaitTimes a={a}/>
  if(p.intent==='path'){
    const compare=/技改|共享服务|三条路|路径|再招|比较方案|继续招商|哪种方案/.test(t.q)
    if(!compare&&(a.result||a.pilot))return <Receipts a={a} q={q}/>
    return <PathObjects a={a} q={q}/>
  }
  if(p.intent==='subject'||p.intent==='verify')return <Original a={a} p={p} t={t}/>
  return null
}
