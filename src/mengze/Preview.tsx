import { memo,useEffect,useState,useRef } from 'react'
import { assess } from '../../shared/analysis.ts'
import { num } from '../../shared/format.ts'
import { seriesFor } from './research.ts'
import type { Book,ToolCall } from './types.ts'
import { estimate } from './evidence.ts'
import type { Anchor } from '../atlas/engine.ts'
import { diagram } from '../atlas/plan.ts'
import { snapshot } from '../atlas/snapshot.ts'

const quiet=matchMedia('(prefers-reduced-motion: reduce)').matches
const prepared=new Map<string,Promise<{url:string,points:Anchor[]}>>()
const rendered=new Map<string,{url:string,points:Anchor[]}>()
function mapStudy(b:Book,call:ToolCall){
 const a=assess(b,call.frame.sid)
 const table=diagram(a)
 const k=b.id+':'+table.sid
 if(!prepared.has(k))prepared.set(k,snapshot(table,{width:462,height:270}).then(({image,points})=>{
   const preview={url:image.toDataURL('image/webp',.93),points}
   rendered.set(k,preview)
   return preview
 }))
 return prepared.get(k)!
}
function Estate({call,b}:{call:ToolCall,b:Book}){
 const [plan,load]=useState(()=>rendered.get(b.id+':'+call.frame.sid))
 const ref=useRef<HTMLDivElement>(null)
 const order=estimate(b,call.frame)
 useEffect(()=>{
   let live=true
   const cached=rendered.get(b.id+':'+call.frame.sid)
   if(cached){load(cached);return}
   const io=new IntersectionObserver(([entry])=>{
     if(!entry.isIntersecting)return
     io.disconnect()
     const read=()=>{if(live)void mapStudy(b,call).then(m=>{if(live)load(m)}).catch(()=>{})}
     if('requestIdleCallback' in window)requestIdleCallback(read)
     else read()
   })
   io.observe(ref.current!)
   return()=>{live=false;io.disconnect()}
 },[b,call])
 const hub=call.frame.intent==='项目评估'?order.a.lead?.id:order.a.provider?.id
 return <div ref={ref} className="mz-tiny-park">
   {plan?<><img alt="" src={plan.url}/><svg viewBox="0 0 100 58" width="100%">
     {order.rows.map((r,i)=>{
       const p=plan.points.find(j=>j.id===r.org.id)?.port
       const target=plan.points.find(j=>j.id===hub)?.port
       if(!p||!target)return null
       const d=`M${p[0]} ${p[1]*.58} Q50 ${Math.min(p[1],target[1])*.58-12} ${target[0]} ${target[1]*.58}`
       return <g key={i}>
        <path d={d} fill="none" stroke="#fffce8" strokeWidth="1.8"/>
        <path d={d} fill="none" stroke={i?'#17695b':'#936424'} strokeWidth=".8" strokeDasharray="2 1"/>
        <circle cx={p[0]} cy={p[1]*.58} r="1.6" fill="#114f43" stroke="#fff" strokeWidth=".85"/>
        {!quiet&&r.value!=null&&<circle r="1.8" fill="#eba13f" stroke="#fff0c0" strokeWidth=".6"><animateMotion path={d} dur={2.3+i*.42+'s'} repeatCount="indefinite"/></circle>}
       </g>
     })}
   </svg></>:<svg viewBox="0 0 120 60"><path d="M48 -8Q77 13 50 32T55 68" fill="none" stroke="#a9d7d5" strokeWidth="12"/>
   {[[20,12],[26,30],[22,48],[91,16],[87,43]].map(([x,y],i)=><g key={i} transform={'translate('+x+' '+y+')'}><path d="M-10 -3l9 -4 12 4v8l-9 4-12-4Z" fill="#eef4dd" stroke="#397969" strokeWidth=".6"/><path d="M-10 -3l9 -4 12 4-9 4Z" fill={i===3?'#cd863c':'#327669'}/><path d="M2 1v8l9-4v-8Z" fill="#8cb7aa"/></g>)}</svg>}
 </div>
}

export const Preview=memo(function Preview({call,b}:{call:ToolCall,b:Book}){
 const c=call.frame
 if(call.type==='产业园区')return <Estate call={call} b={b}/>
 if(call.type==='订单测算'){
  const x=estimate(b,c),max=Math.max(x.a.cap??1,x.pool,1)
  const part=Math.min(x.remaining,x.firmRemaining)
  return <svg className="mz-mini-bar" viewBox="0 0 120 60">
    <rect x="4" y="23" width="110" height="14" rx="3" fill="#dce8e0"/>
    <rect x="4" y="23" width={110*part/max} height="14" rx="2" fill="#197d6b"/>
    <rect x={4+110*part/max} y="23" width={Math.max(0,110*(x.remaining-part)/max)} height="14" rx="2" fill="#e3ab5a"/>
    {x.assigned>0&&<path d={'M'+(4+110*x.remaining/max)+' 19h'+110*x.assigned/max} stroke="#719dba" strokeWidth="1.5" strokeDasharray="2 2"/>}
    <path d={'M'+(4+110*(x.a.threshold??0)/max)+' 16v27'} stroke="#935527" strokeWidth="2"/>
    {Array.from({length:11},(_,i)=><path d={'M'+(5+10.8*i)+' 41v3'} stroke="#abcabc" key={i}/>)}
   </svg>
 }
 if(call.type==='流空间'&&c.geo){
  const rows=seriesFor(c.geo)
  const selected=rows.find(r=>r.id===c.geo?.link)??rows[0]
  const points=rows.filter(r=>r.id!==selected?.id).slice(0,13)
  if(selected)points.push(selected)
  const nodes=points.map(row=>row.dir==='in'?row.start:row.end)
  const center=selected?.dir==='in'?selected?.end:selected?.start
  if(!center)return null
  const sx=Math.max(...nodes.map(n=>Math.abs(n[0]-center[0])),1),sy=Math.max(...nodes.map(n=>Math.abs(n[1]-center[1])),1)
  return <svg className="mz-tiny-map" viewBox="0 0 120 63">
    {[8,16,24,32,40,51].map(r=><ellipse key={r} cx="60" cy="32" rx={r*1.45} ry={r*.76} fill="none" stroke="#a7cfbd" strokeWidth=".38" opacity=".31"/>)}
    {nodes.map(([lon,lat],i)=>{const x=60+(lon-center[0])/sx*52,y=33-(lat-center[1])/sy*24
      const d=`M${x} ${y}Q${(x+60)/2} ${Math.min(y,32)-10} 60 32`
      return <g key={i}><path d={d} stroke={i===nodes.length-1?'#fdcb66':'#80dbcf'} strokeWidth="1.1" opacity=".86" fill="none"/><circle cx={x} cy={y} r="1.6" fill="#b7e6de"/>
       {!quiet&&<circle r="1.65" fill="#ffdb91"><animateMotion path={d} keyPoints={points[i].dir==='in'?'0;1':'1;0'} keyTimes="0;1" calcMode="linear" dur={2+.13*i+'s'} repeatCount="indefinite"/></circle>}</g>})}
    <circle cx="60" cy="32" r="5.3" fill="none" stroke="#c1e5da" strokeWidth=".6"/><circle cx="60" cy="32" r="2.6" fill="#fff8d9"/>
  </svg>
 }
 if(call.type==='承载条件'){
   const a=assess(b,c.sid,c.trial)
   return <svg viewBox="0 0 120 60">{a.resources.map((r,i)=>{
    const n=r.available.n??0,v=r.need??0,W=Math.max(1,n,v)
    return <g key={r.m} transform={`translate(3 ${10+i*24})`}>
      <rect x="0" y="5" width="110" height="10" rx="3" fill="#dce8df"/>
      <rect x="0" y="5" width={110*n/W} height="10" rx="3" fill={n<v?'#D09754':'#689B94'}/>
      <path d={`M${v/W*110} 2v17`} stroke="#36584d" strokeWidth="1.7"/>
    </g>
   })}</svg>
 }
 return <svg viewBox="0 0 120 60" className="mz-paper-mini">
   {[0,1,2].map(i=><g key={i} transform={`translate(${22+i*21} ${8+(i===1?0:4)}) rotate(${(i-1)*9} 16 20)`}>
    <rect width="32" height="40" rx="2.5" fill={i===0?'#c0d6c6':'#fffff7'} stroke="#b2c4af"/>
    <path d="M6 8h12M6 13h20M6 17h20M6 21h17M6 25h16M6 29h8" fill="none" stroke="#89aa9c" strokeWidth="1.1"/>
    <rect x="21" y="29" width="6" height="6" rx="1" fill="#d9a574"/>
   </g>)}
 </svg>
})

