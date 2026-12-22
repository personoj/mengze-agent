import { useEffect,useRef,useState } from 'react'
import { ChevronDown, X, BookOpenText } from 'lucide-react'
import type { ToolCall,Turn } from './types.ts'
import { labels } from './catalog.ts'
import { time } from '../../shared/format.ts'
import { filesFor } from '../../shared/planning.ts'
import { useDesk } from './desk.ts'
import { series } from '../../shared/flows.ts'

/** A receipt for a single observed tool call. Only the data captured at execution is shown. */
export function Trace({call,turn}:{call:ToolCall,turn?:Turn}){
 const [desk,s]=useDesk()
 const [open,show]=useState(false)
 const root=useRef<HTMLDivElement>(null)
 const f=call.frame,b=s.boot.book,documents=filesFor(b),g=call.type==='流空间'&&f.geo
 const refs=(f.refs??[]).map(id=>{
   const paper=documents.find(d=>d.id===id)
   const fact=b.facts.find(v=>v.id===id)
   if(paper)return paper.index+' · '+paper.section
   if(fact)return fact.source+' · '+fact.date
   return ''
 }).filter(Boolean)
 const sources=[...new Set(refs)]
 const site=b.sectors.find(k=>k.id===f.sid)?.name
 const details=call.detail.split('\n').filter(Boolean)
 useEffect(()=>{
   const out=(e:PointerEvent)=>{if(!root.current?.contains(e.target as Node))show(false)}
   const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&open){e.preventDefault();e.stopPropagation();show(false)}}
   document.addEventListener('pointerdown',out)
   document.addEventListener('keydown',key,true)
   return()=>{document.removeEventListener('pointerdown',out);document.removeEventListener('keydown',key,true)}
 },[open])
 return <div className="mk-trace" ref={root}>
   <button className="mk-trace-toggle" aria-expanded={open} aria-label="查看调用记录" onClick={()=>{desk.pause();show(!open)}}>调用记录<ChevronDown size={16}/></button>
   {open&&<section className="mk-trace-sheet" aria-label="调用记录">
     <header><b>{turn?.from} · {labels[call.type]}</b><time>{time(new Date(f.at).toISOString())}</time><button className="mz-ibtn" aria-label="关闭调用记录" onClick={()=>show(false)}><X size={18}/></button></header>
     <dl>
       <dt>委托</dt><dd>{f.query||'查阅地方资料'}</dd>
       {turn?.handoff&&<><dt>接手</dt><dd>{turn.handoff.source}交办 · {turn.handoff.detail}</dd></>}
       <dt>范围</dt><dd>{g?series[g.kind].period+' · '+series[g.kind].basis+' · '+(g.scope==='xiaogan'?'孝感市级参照':g.scope==='yunmeng'?'云梦县级':'城际样本'):(f.countywide||['规划依据','共生研判','产业排序'].includes(call.type)?b.area:b.area+' · '+site)}{f.trial?' · 试算':''}</dd>
       <dt>结果</dt><dd><strong>{call.error||call.summary}</strong></dd>
     </dl>
     {sources.length>0&&<details><summary><BookOpenText size={17}/>核对来源 · {sources.length}</summary>{sources.map(v=><p key={v}>{v}</p>)}</details>}
     {details.length>0&&<details><summary>工具返回</summary>{details.map((v,i)=><p key={i}>{v}</p>)}</details>}
   </section>}
 </div>
}
