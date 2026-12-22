import {useState,useId} from 'react'
import {ArrowRight,RotateCcw} from 'lucide-react'
import type {Assessment} from '../../shared/analysis.ts'
import type {SourceTool,Fact,Version} from '../../shared/types.ts'
import {mmdd,num,pct,recordKind} from '../../shared/format.ts'
import {explainAmount} from '../../shared/lookback.ts'
import {useDesk} from '../store.tsx'
import {Type} from '../Type.tsx'
import {recording,FactReplay} from '../Replay.tsx'
import {Material,url} from '../memory/materials.tsx'
import {JournalBook} from '../memory/Papers.tsx'
import {Cassette} from '../memory/Cassette.tsx'
import {ProductMark} from '../model/ProductMark.tsx'
import './reason.css'

type Pair=NonNullable<SourceTool['pair']>

function Slip({source,cap,label}:{source:Fact,cap:string,label?:string}){
  const {show,b}=useDesk()
  const ident='trace'+useId().replace(/\W/g,'')
  const [fill,place]=useState(0)
  const line=recording(b,source)
  const org=b.orgs.find(r=>r.id===source.org)
  const caption=label??(source.correction?'校订前的原话':recordKind(source))
  return <div className="rationale-slip">
    <button className="rationale-file" aria-label={'回查'+org?.name+caption} onClick={()=>show({type:'evidence',id:source.id})}>
      <svg viewBox="1 -6 160 136" fill="none" aria-hidden="true">
        <Material id={ident}/>
        <ellipse cx="83" cy="106" rx="63" ry="16" fill={url(ident+'shade')} opacity=".48"/>
        {line?<Cassette id={ident} playhead={fill}/>:<JournalBook id={ident} chapter={{value:source.date.slice(5).replace('-','.')}}/>}
      </svg>
      <span className="rationale-paper">
        <span className="rationale-org"><Type>{org?.name} · {caption}　{mmdd(source.date)}</Type></span>
        <span className="rationale-voice"><Type>“{source.quote.length>96?source.quote.slice(0,95)+'…':source.quote}”</Type></span>
        {source.correction&&<span className="rationale-correction"><Type>{cap}</Type></span>}
      </span>
    </button>
    {line&&<span className="rationale-player"><FactReplay f={source} onFrame={place} onRelease={()=>place(0)}/></span>}
  </div>
}
export function Previous({a,pair}:{a:Assessment,pair:Pair}){
  const {b,show}=useDesk()
  const {latest,baseline,action,cause,inquiry}=pair
  const from=b.inquiries.find(t=>t.id===inquiry)
  const f=b.facts.find(x=>x.id===cause)
  const meeting=b.actions.find(t=>t.id===action)
  const open=()=>show({type:'change',inquiry,prev:baseline.id})
  const amount=(v:Version)=>{
    const facts=v.refs.filter(id=>b.facts.some(t=>t.id===id&&['gross','open','bound','capacity','gate'].includes(t.metric)))
    show({type:'calculation',proof:{title:(v===baseline?'当时':'现在')+'的订单覆盖率',value:pct(v.load,v.gate),expression:explainAmount(v,a.s),
       note:v.title+'。'+v.line,refs:facts.length?facts:v.refs}})
  }
  if(!from)return null
  return <div className="rationale">
    {f&&<Slip source={f} cap={'核对后采用 '+f.value+(f.metric==='open'?' '+a.s.unit:'')}/>}
    <div className="rationale-versions">
      <div className="old-new">
        {[baseline,latest].map((v,i)=><div key={v.id}>
          {!!i&&<ArrowRight size={18}/>}
          <button aria-label={'查看'+(i?'现在':'当时')+'的覆盖率算式'} onClick={()=>amount(v)}>
            <span><Type>{i?'现在':'当时'}</Type></span>
            <b><Type>{pct(v.load,v.gate)}</Type></b>
          </button>
        </div>)}
      </div>
      {meeting&&<button className="meeting-flag" onClick={()=>show({type:'task',id:meeting.id})}><Type>约谈已{meeting.status==='withdrawn'?'撤回':'暂停'}</Type></button>}
      <button className="reason-open" onClick={open}><RotateCcw size={14}/><Type>再看改判</Type></button>
    </div>
  </div>
}
export function Gate({a}:{a:Assessment}){
  const f=a.gate.fact
  const {show}=useDesk()
  if(!f)return null
  return <div className="rationale">
    <Slip source={f} cap={pct(a.rate)} label="项目约谈条件"/>
    <div className="rationale-versions">
      <button className="reason-open" onClick={()=>show({type:'plan',sid:a.s.id,method:true})}><Type>看县域分型依据</Type></button>
    </div>
  </div>
}
export function WaitTimes({a}:{a:Assessment}){
  const {show}=useDesk()
  return <div className="rationale-waits">
    {a.slow.slice(0,6).map(r=><button key={r.org.id} onClick={()=>show({type:'evidence',id:a.get(r.org,'lead').fact!.id})} aria-label={'回查'+r.org.name+'的'+a.s.process+'记录'}>
      <ProductMark sector={a.s} index={a.local.findIndex(o=>o.id===r.org.id)} size={60}/>
      <span><Type>{r.org.name}</Type><b><Type>{num(r.current)} 天</Type></b></span>
    </button>)}
  </div>
}
