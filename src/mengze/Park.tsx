import { lazy,Suspense,useEffect, useMemo, useRef, useState } from 'react'
import { Prose } from '../Type.tsx'
import { positions } from '../atlas/post.ts'
import { Routes, containsSite } from './Routes.tsx'
import { Readable } from './Readable.tsx'
const Press=lazy(()=>import('./TrialPress.tsx'))
import { ArrowUpRight, Boxes, Compass, Focus, Home, Maximize2, Minus, Move3D, Plus, RotateCcw, RotateCw, ZoomIn, Pause, Play } from 'lucide-react'
import { diagram } from '../atlas/plan.ts'
import { buildTable } from '../atlas/engine.ts'
import type { Viewport,Anchor } from '../atlas/engine.ts'
import { num } from '../../shared/format.ts'
import { estimate } from './evidence.ts'
import { useDesk } from './desk.ts'
import type { Props } from './Tools.tsx'
import './park.css'

export default function Park({call,resource}:Props){
 const [desk,s]=useDesk()
 const b=s.boot.book,f=call.frame
 const order=useMemo(()=>estimate(b,f),[b,f]),a=order.a
 const table=useMemo(()=>diagram(a),[a.s.id,a.s.name])
 const canvas=useRef<HTMLCanvasElement>(null)
 const life=useRef<HTMLCanvasElement>(null)
 const [paused,freeze]=useState(false)
 const engine=useRef<Viewport>(undefined)
 const start=useRef<{x:number,y:number}>(undefined)
 const drag=useRef<{x:number,y:number}>(undefined)
 const [sites,set]=useState<Anchor[]>([])
 const [ready,loaded]=useState(false)
 const [error,fail]=useState(false)
 const [production,openPress]=useState(false)
 const [focus,track]=useState(false)
 const [mode,choose]=useState<'打样'|'订单'>(f.intent==='项目评估'||order.assigned?'订单':'打样')
 const [chosen,pick]=useState((!f.org||!table.lots.some(l=>l.id===f.org)||f.intent==='更新资料')?mode==='订单'?a.lead?.id:a.provider?.id:f.org)
 const [motion,moving]=useState(false)
 useEffect(()=>{
   if(resource&&(ready||error)&&s.approach==='arriving')desk.set({approach:'reveal'})
 },[resource,ready,error,s.approach,desk])
 const firm=a.orgs.find(o=>o.id===chosen)
 const source=order.rows.find(r=>r.org.id===chosen)
 const wait=a.waits.find(w=>w.org.id===chosen)

 useEffect(()=>{
   let live=true
   const timer=requestAnimationFrame(()=>{
     if(!canvas.current||!live)return
     try{
       engine.current=buildTable(canvas.current,table,v=>{if(live)set(v)},()=>loaded(true),undefined,life.current!)
     }catch{fail(true)}
   })
   return()=>{live=false;cancelAnimationFrame(timer);engine.current?.dispose()}
 },[table])
 useEffect(()=>{
   const el=canvas.current
   if(!el)return
   let wheelAt=0
   const wheel=(e:WheelEvent)=>{
     if(!e.ctrlKey&&!e.shiftKey)return
     e.preventDefault()
     const stamp=performance.now()
     if(stamp-wheelAt<135)return
     wheelAt=stamp;engine.current?.scale?.(e.deltaY<0?1.22:1/1.22)
   }
   el.addEventListener('wheel',wheel,{passive:false})
   return()=>el.removeEventListener('wheel',wheel)
 },[])

 function select(id:string){
   pick(id)
   if(focus)engine.current?.locate(id)
 }
 function reset(){track(false);engine.current?.home()}

 function markName(id:string){
   const item=order.rows.find(r=>r.org.id===id)
   const waiting=a.waits.find(r=>r.org.id===id)
   if(id===a.provider?.id)return mode==='打样'?num(a.slots.n)+' 小时':order.assigned?(f.trial?'试算 ':'已分配 ')+num(order.assigned)+a.s.unit:'待核分配'
   if(id===a.lead?.id)return '拟建 · '+num(order.remaining)+a.s.unit
   if(!item)return ''
   return mode==='订单'?(item.value==null?'待核':num(item.value)+a.s.unit):waiting?num(waiting.current)+' 天':'待核'
 }
 const nodes=sites.filter(p=>{
   const lot=table.lots.find(l=>l.id===p.id)
   if(!lot?.org||lot.kind==='park'||(focus&&chosen!==p.id)||mode==='打样'&&lot.kind==='proposal')return false
   if(!focus&&(p.x<0||p.x>100||p.y<0||p.y>100))return false
   return true
 })
 const plates=positions(nodes,chosen,id=>((a.orgs.find(o=>o.id===id)?.name.length??4)+markName(id).length*.7))
 const stems=Array.from(plates.values()).map(v=>v.stem)
 function spot(e:React.PointerEvent<HTMLCanvasElement>){
    if(!start.current||Math.hypot(start.current.x-e.clientX,start.current.y-e.clientY)>6)return
    const rect=e.currentTarget.getBoundingClientRect()
    const hit=nodes.find(p=>containsSite(p,(e.clientX-rect.left)/rect.width*100,(e.clientY-rect.top)/rect.height*100))
    if(hit)select(hit.id)
 }
 return <div className={'mz-park'+(resource?' full':'')+(production?' production':'')}>
   {production&&<div className="mz-on-press"><button className="mz-secondary" onClick={()=>{openPress(false);engine.current?.pause?.(paused)}}><Boxes size={16}/>返回园区</button>
     <Suspense fallback={<div className="mz-no">正在准备设备…</div>}><Press call={call} resource={resource}/></Suspense>
   </div>}
   <div className="mz-park-head">
      <div><small>{a.s.name}</small><h2>{mode==='订单'?'新线能拿到多少订单？':'谁在等'+a.s.process+'？'}</h2></div>
      <nav className="mz-tabs">{(['打样','订单'] as const).map(v=><button key={v} className={mode===v?'picked':''} onClick={()=>{choose(v);pick(v==='订单'?a.lead?.id:a.provider?.id);reset()}}>{v==='打样'?a.s.process+'协作':'订单流向'}</button>)}</nav>
   </div>
   <section className={'mz-model'+(motion?' dragging':'')}>
     <canvas ref={canvas} onPointerDown={e=>{start.current=drag.current={x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);moving(true)}}
       onPointerMove={e=>{if(!drag.current)return;engine.current?.nudge((drag.current.x-e.clientX)*.006,(e.clientY-drag.current.y)*.005);drag.current={x:e.clientX,y:e.clientY}}}
       onPointerUp={spot} onLostPointerCapture={()=>{drag.current=undefined;engine.current?.nudge(0,0,true);moving(false)}} aria-label="可拖动的产业园区三维模型"/>
     <canvas className="mz-moving-town" ref={life} aria-hidden="true"/>
     {!ready&&<div className="mz-model-status">{error?'本机暂时无法渲染园区模型':'正在构建园区…'}</div>}
     {ready&&!focus&&<Routes order={order} sites={sites} picked={chosen} samples={mode==='打样'} still={motion||paused} stems={stems}/>}
     {nodes.map(p=>{
        const tag=plates.get(p.id)
        const lot=table.lots.find(l=>l.id===p.id)
        if(!tag||!lot?.org)return null
        return <button key={p.id} className={'mz-factory'+(chosen===p.id?' active':'')} aria-pressed={chosen===p.id}
          onDoubleClick={()=>{engine.current?.locate(p.id);track(true)}}
          onClick={()=>select(p.id)} style={{left:tag.left+'%',top:(tag.left>52?Math.min(tag.top,100-80/(p.h??500)*100):Math.min(tag.top,100-63/(p.h??500)*100))+'%'}}>
          <Prose>{lot.org.name}</Prose><b><Prose>{markName(p.id)}</Prose></b>
        </button>
     })}
     <div className="mz-orbit-tools">
       <button title={paused?'恢复园区运行':'暂停园区运行'} aria-label={paused?'恢复园区运行':'暂停园区运行'} onClick={()=>{engine.current?.pause?.(!paused);freeze(!paused)}}>{paused?<Play size={16}/>:<Pause size={16}/>}</button>
       <button title="拉近" aria-label="拉近" onClick={()=>engine.current?.scale?.(1.28)}><Plus size={17}/></button>
       <button title="拉远" aria-label="拉远" onClick={()=>engine.current?.scale?.(1/1.28)}><Minus size={17}/></button>
       <button title="向左旋转" aria-label="向左旋转" onClick={()=>engine.current?.rotate(-.36)}><RotateCcw size={18}/></button>
       <button title="向右旋转" aria-label="向右旋转" onClick={()=>engine.current?.rotate(.36)}><RotateCw size={18}/></button>
       <button title="聚焦企业" aria-label="聚焦企业" onClick={()=>{if(chosen){engine.current?.locate(chosen);track(true)}}}><ZoomIn size={18}/></button>
       <button title="复位" aria-label="复位" onClick={reset}><Focus size={18}/></button>
     </div>
     <div className="mz-model-caption">示意布局</div>
   </section>
   <div className="mz-park-story">
     {mode==='订单'?<>
       <div><em className="pending-line"/>新线可争取 <b>{num(order.remaining)} {a.s.unit}</b></div>
       {order.assigned>0&&<div><em className="assigned-line"/>{f.trial?'假设分流':'已分配'} <b>{num(order.assigned)} {a.s.unit}</b></div>}
       <span>{order.residual}</span>
     </>:<>
       <div><em className="sample-line"/>{a.slow.length} 家超期 · 平均 <b>{num(a.waitAvg)} 天</b></div>
       {a.slow.length>0&&a.batchHours.n&&a.slots.n?<button className="mz-link" onClick={()=>{openPress(true);engine.current?.pause?.(true)}}>{a.s.service}试排</button>:null}
     </>}
   </div>
   <section className="mz-block mz-park-detail">
     <div>
       <h3>{firm?.name}<small>{firm?.kind} · {firm?.place}</small></h3>
       <p><Prose>{firm?.about}</Prose></p>
     </div>
     <div>
       <h3>{firm===a.provider?num(a.slots.n)+' 小时可排':firm===a.lead?order.judgement:mode==='打样'&&wait?num(wait.current)+' 天 → '+num(wait.target)+' 天':source?.value!=null?num(source.value)+' '+a.s.unit+'可转':'数量待核'}</h3>
       <p>{firm===a.provider?'每批预计占用 '+num(a.batchHours.n)+' 小时，仍要核实大货资质和买方分配。':firm===a.lead?order.residual+'。当前展示意向流向，未作为签约量。':mode==='打样'&&wait?'近三批平均用时和目标交期。':source?.value==null?'需核实下一年度扣除指定供方后的可转量。':source?.record?.scope||'已核对可转口径，尚需买方正式分配。'}</p>
     </div>
   </section>
 </div>
}
