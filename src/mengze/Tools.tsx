import { ArchiveIntake } from './ArchiveIntake.tsx'
import { Gazette } from './Gazette.tsx'
import Capacity from './Capacity.tsx'
import { Priorities,Study } from './Strategy.tsx'
import { lazy,Suspense,useMemo,useState } from 'react'
import { ArrowRight, ArrowUpRight, BookOpen, BookOpenText, Boxes, Building2, CalendarDays, Check, ChevronDown, ChevronRight, CircleHelp, Copy, ExternalLink, Factory, FileCheck2, FileText, FolderOpen, Gauge, Layers, MapPin, Minus, Plus, RotateCcw, Scale, Search, SlidersHorizontal, UsersRound, Waves, Zap } from 'lucide-react'
import { assess } from '../../shared/analysis.ts'
import { displayValue,expired,fullDate,label,mmdd,num,today } from '../../shared/format.ts'
import { filesFor,focusGoal,goals } from '../../shared/planning.ts'
import { council } from '../../shared/council.ts'
import { countyResearch } from '../../shared/study-question.ts'
import { useDesk } from './desk.ts'
import { estimate } from './evidence.ts'
import type { Book,Frame,ToolCall } from './types.ts'
import type { Plan, Fact } from '../../shared/types.ts'
import { Text } from './Chat.tsx'
import { Portrait } from './Identity.tsx'
import { current } from './types.ts'
const Park=lazy(()=>import('./Park.tsx'))
const TrialPress=lazy(()=>import('./TrialPress.tsx'))
const GeoMap=lazy(()=>import('./GeoMap.tsx'))
export type Props={call:ToolCall,resource?:boolean}

function Source({f,b,reveal=false}:{f:Fact,b:Book,reveal?:boolean}){
 const org=b.orgs.find(o=>o.id===f.org)
 const s=b.sectors.find(r=>r.id===f.sid)!
 return <details open={reveal} className="mz-source">
  <summary><span className="mz-fold-icon"><FileText size={18}/></span><div><b>{org?.name} · {label(f.metric,s)}</b><small>{f.source} · {f.date}</small></div>
   <span className="mz-source-num">{displayValue(f,s).slice(0,20)}</span><ChevronDown size={15}/></summary>
  <div className="mz-quotation"><p>{f.quote}</p><small>{f.scope}　·　{f.origin}　·　{expired(f)?'超过有效期':f.trust==='verified'?'已核实':f.trust==='reported'?'口述或自报':'推断'}</small></div>
 </details>
}
export function Origin({call}:{call:ToolCall}){
 const [desk]=useDesk()
 const b=desk.state().boot.book
 const rows=b.facts.filter(v=>call.frame.refs?.includes(v.id))
 if(!rows.length)return null
 return <details className="mz-block mk-proof"><summary>原始依据 · {rows.length} 条</summary>{rows.map(f=><Source key={f.id} f={f} b={b}/>)}</details>
}

function Archive({call,resource}:Props){
 const [desk,s]=useDesk(),b=s.boot.book
 const frame=call.frame
 const [term,search]=useState('')
 const [filter,choose]=useState(frame.org??'')
 const [mode,page]=useState<'走访与台账'|'规划原文'|'企业名录'|'补充资料'>(frame.intent==='联系人'?'企业名录':frame.records.length&&!resource?'补充资料':'走访与台账')
 const firms=b.orgs.filter(o=>frame.countywide||o.sid===frame.sid)
 const sector=b.sectors.find(v=>v.id===frame.sid)!
 const matching=(text:string)=>!term||text.toLowerCase().includes(term.trim().toLowerCase())
 const files=b.facts.filter(f=>(frame.countywide?!expired(f):f.sid===frame.sid)&&(!filter||f.org===filter)&&matching((firms.find(o=>o.id===f.org)?.name??'')+f.source+f.quote+f.scope+label(f.metric,sector)+displayValue(f,sector))).sort((x,y)=>
   Number(frame.refs?.includes(y.id))-Number(frame.refs?.includes(x.id))||y.date.localeCompare(x.date))
 const records=frame.records.filter(r=>(!filter||r.org===filter)&&matching((firms.find(o=>o.id===r.org)?.name??'')+r.source+r.text+r.kind))
 const documents=filesFor(b)
 const companies=firms.filter(o=>(!filter||o.id===filter)&&matching(o.name+o.kind+o.about+o.person+o.place))
 const tabs=['走访与台账','企业名录',...(!s.catalog?['规划原文' as const]:[]),'补充资料'] as const
 const subjects=resource?firms:firms.filter(o=>files.some(f=>f.org===o.id)||frame.org===o.id)
 return <div className={'mz-archive'+(resource?' library':'')}>
  {resource&&mode!=='规划原文'&&mode!=='补充资料'&&<div className="mz-library-cover">
   <Portrait who="知微"/><div><h2>{sector.name}</h2>
    <p>{firms.length} 个主体　 {b.facts.filter(f=>f.sid===sector.id).length} 条记录　 {filesFor(b).length} 份公开资料</p></div>
    <button className="mz-primary" onClick={()=>desk.newChat('知微','帮我更新'+sector.name+'产业资料。',sector.id)}>交给知微更新</button>
  </div>}
  <nav className="mz-under-tabs">{tabs.map(k=><button key={k} className={mode===k?'picked':''} onClick={()=>page(k)}>{k}</button>)}</nav>
  {mode==='补充资料'&&<ArchiveIntake key={frame.sid} sid={frame.sid} name={sector.name}/>}
  {mode!=='规划原文'&&(mode!=='补充资料'||!!frame.records.length)&&<div className="mz-retrieval">
    <div className="mz-filter"><Search size={17}/><input placeholder="搜索名称、指标、联系人或原文" aria-label="搜索档案" value={term} onChange={e=>search(e.target.value)}/></div>
    <select value={filter} aria-label="选择主体" onChange={e=>choose(e.target.value)}><option value="">全部主体</option>{firms.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select>
  </div>}
  {mode==='走访与台账'&&<section className="mz-block">
    {files.map((f,i)=><Source key={f.id} f={f} b={b} reveal={!resource&&i===0&&!!frame.refs?.includes(f.id)}/>)}{!files.length&&<div className="mz-no">当前条件下没有记录。</div>}</section>}
  {mode==='企业名录'&&<div className="mz-company-grid">{companies.map(o=><section className="mz-block" key={o.id}>
   <h3>{o.name}<small>{o.kind}</small></h3><p>{o.about}</p><div><UsersRound size={16}/>{o.person||'联系人待核对'}</div><div><MapPin size={16}/>{o.place}</div>
   <button className="mz-link" onClick={()=>{choose(o.id);search('');page('走访与台账')}}>查阅台账</button>
  </section>)}{!companies.length&&<div className="mz-no">没有匹配的主体。</div>}</div>}
  {mode==='规划原文'&&<Gazette docs={documents}/>}
  {mode==='补充资料'&&frame.records.length>0&&<section className="mz-block"><h3>本次记录 <small>{records.length} 条</small></h3>
    {records.slice().reverse().map(r=><div className="mz-entry" key={r.id}>
     <b>{r.kind}　{r.value!=null?num(r.value)+' '+r.unit:''}</b><small>{r.source} · {today(r.timestamp)} · {r.approved?'已归档':'会话内'}</small><p>{r.text}</p><small>{r.scope}</small>
    </div>)}
    {!records.length&&<div className="mz-no">没有匹配的记录。</div>}</section>}
 </div>
}

function Planning({call,resource}:Props){
 const [,s]=useDesk()
 const docs=filesFor(s.boot.book),ids=resource?[]:call.frame.refs??[]
 const ordered=ids.length?ids.map(id=>docs.find(d=>d.id===id)).filter(d=>d!==undefined):docs
 return <div className="mz-tool-section"><Gazette docs={ordered} initial={!resource?call.frame.paper:undefined}/></div>
}
function Utilities({call}:Props){
 const [desk,s]=useDesk(),b=s.boot.book,a=assess(b,call.frame.sid,call.frame.trial)
 const [values,put]=useState<Record<string,number>>({})
 const lines=a.resources.map(r=>{
   const power=r.m==='power',unit=power?'kVA':'㎡',available=r.available.n,need=values[r.m]??r.need
   const gap=available==null||need==null?null:+(available-need).toFixed(3)
   const max=Math.max(1,available??0,need??0)
   return {r,unit,available,need,gap,max,name:power?'配电':'厂房',Icon:power?Zap:Factory}
 })
 const shortage=lines.filter(line=>line.gap!=null&&line.gap<0)
 const verdict=shortage.length?shortage.map(x=>x.name+'还差 '+num(-x.gap!)+' '+x.unit).join('，'):lines.every(x=>x.gap!=null)?'厂房和配电均可满足':'部分余量待核实'
 const edit=!!Object.keys(values).length
 const query=(a.lead?.name??a.s.name)+'，'+lines.filter(i=>i.need!=null).map(i=>i.name+'需求 '+num(i.need)+' '+i.unit).join('，')+'。请核对园区承载条件。'
 return <div className="mz-tool-section mk-utils">
   <header><span>{a.park?.name} · {a.lead?.name??a.s.name}{edit?' · 试算':''}</span>
   <h2 className={shortage.length?'mk-lack':''}>{verdict}</h2></header>
   {lines.map(({r,unit,available,need,gap,max,name,Icon})=>
     <section key={r.m} className={'mz-block mk-limit'+(gap!=null&&gap<0?' mk-low':'')}>
       <h3><Icon size={24}/>{name}<strong>{gap==null?'待核':(gap<0?'缺口 ':gap>0?'余量 ':'刚好满足')+(gap===0?'':num(Math.abs(gap))+' '+unit)}</strong></h3>
       <div className="mk-bars">
       <span>可用</span><div><i style={{width:(available??0)*100/max+'%'}}/></div><b>{available==null?'未核实':num(available)+' '+unit}</b>
       <span>需求</span><div><i style={{width:(need??0)*100/max+'%'}}/></div><b>{need==null?'未核实':num(need)+' '+unit}</b>
       </div>
       <label>试算需求<input type="range" aria-label={name+'需求'} min="0" max={Math.max(100,Math.ceil(Math.max(available??0,r.need??0)*1.6))} value={need??0} onChange={e=>put(v=>({...v,[r.m]:+e.target.value}))}/></label>
     </section>)}
   <div className="mk-bottom"><button className="mz-primary" onClick={()=>desk.bring(query,call.frame.sid)}>请衡策核查</button>{edit&&<button className="mz-secondary" onClick={()=>put({})}><RotateCcw size={16}/>还原</button>}</div>
   <Origin call={call}/>
 </div>
}
export default function Tools(props:Props){
 switch(props.call.type){
   case '共生研判':return <Study {...props}/>
   case '产业排序':return <Priorities {...props}/>
   case '共享排产':return <Suspense fallback={<div className="mz-no">正在查看可用机时…</div>}><TrialPress {...props}/></Suspense>
   case '地方档案':return <Archive {...props}/>
   case '订单测算':return <Capacity {...props}/>
   case '产业园区':return <Suspense fallback={<div className="mz-no">正在构建园区模型…</div>}><Park {...props}/></Suspense>
   case '流空间':return <Suspense fallback={<div className="mz-no">正在载入地形…</div>}><GeoMap {...props}/></Suspense>
   case '规划依据':return <Planning {...props}/>
   case '承载条件':return <Utilities {...props}/>
 }
}
