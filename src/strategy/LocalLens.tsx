import { Factory, GitBranch, Plus, ScanSearch } from 'lucide-react'
import {priority,type Assessment} from '../../shared/analysis.ts'
import {priorityRule} from '../../shared/council.ts'
import {signals,type Reading} from '../../shared/signals.ts'
import {investigation,stageLine} from '../../shared/field.ts'
import {Type,artwork,Vignette} from '../Type.tsx'
import {Landscape} from '../model/Valley.tsx'
import {Button} from '../ui.tsx'
import {useDesk} from '../store.tsx'
import {Tokens} from './Tokens.tsx'
import './local.css'

function Measurement({a,m}:{a:Assessment,m:Reading}){
  const {show}=useDesk()
  const org=m.key==='occupancy'?a.park:a.office
  const target=m.refs.length?'查看'+m.title+'依据':'补充'+m.title
  return <button className={'measure-field'+(m.alert?' alert':'')} onClick={()=>
    show(m.refs.length?{type:'calculation',proof:{...m,reading:m}}:{type:'write',org:org?.id,sid:a.s.id,metric:m.key})} aria-label={target+'，'+m.value+'，'+m.line}>
    <div className="measure-title"><Type>{m.title}</Type>{!m.refs.length&&<Plus size={16}/>}</div>
    <strong><Type>{m.value}</Type></strong>
    <small><Type>{m.line}</Type></small>
    <Tokens then={m.then} now={m.now} rule={m.rule} alert={m.alert}/>
  </button>
}

export function LocalLens({a}:{a:Assessment}){
  const {b,show}=useDesk()
  const {header,readings,d}=signals(a)
  const cue=investigation(a),active=cue.checks[cue.focus],s=a.study
  const redirected=cue.macro!==cue.focus
  const open=()=>show({type:'plan',sid:a.s.id})
  const county=s.kind==='待定'?'待补县域数据':s.kind+'初判'
  return <section className="paper symbiosis">
    <div className="measure-head">
      <h2><Type>{header}</Type></h2>
      <div className="measure-head-info"><Type>{a.s.name} · 运营观察</Type></div>
      <Button className="push" kind="link" size="sm" onClick={()=>show({type:'sector',sid:a.s.id})}>业务口径 </Button>
    </div>
    <div className="measure-grid">{readings.map(m=><Measurement a={a} m={m} key={m.title}/>)}</div>
    <div className="measure-context">
      <button className="measure-area" onClick={open}>
        <div className="reading-scenery"><Landscape area={b.area} kind={s.kind}/></div>
        <div className="measure-map-tag"><GitBranch size={14}/><Type>{b.area} · {county}</Type></div>
        <strong>{s.short.split('，').map((part,n,all)=><span key={n}><Type>{part+(n+1<all.length?'，':'')}</Type></span>)}</strong>
        <p><Type>{s.focus}。</Type></p>
      </button>
      <button className="measure-counter" onClick={open}>
        <div><span className="measure-map-tag"><ScanSearch size={16}/><Type>{redirected||d.challenged?'优先核查 · ':'现场核查 · '}{cue.focus}</Type></span>
          <span className="measure-stage"><Type>{stageLine[cue.focus]}</Type></span>

        </div>
        <strong><Type>{active.question}</Type></strong>
        <p><Type>{active.rival}</Type></p>
      </button>
    </div>

  </section>
}

export function Queue({list}:{list:Assessment[]}){
  const {go,show}=useDesk()
  return <section className="priority-queue">
    <div className="section-title"><h2><Type>接下来关注什么</Type></h2><button onClick={()=>show({type:'ask',initial:'从各产业项目、试点反馈看，全县下一阶段优先抓哪些任务？',auto:true})}><Type>交给梦泽比较</Type></button></div>
    <div className="queue-list">{list.map((a,i)=>{
      const {d,why}=priority(a)
      return <button key={a.s.id} onClick={()=>go('insight',a.s.id)} className="paper queue-item">
        <div className="queue-copy">
          <div className="queue-name"><span><Type>{(i+1).toString().padStart(2,'0')}</Type></span><strong><Type>{a.s.name}</Type></strong></div>
          <b><Type>{d.action}</Type></b>
          <p><Type>{why}</Type></p>
        </div>
        {artwork(a.s)?<Vignette s={a.s}/>:<div className="queue-symbol"><Factory size={32}/></div>}
      </button>
    })}</div>

  </section>
}
