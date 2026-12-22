import { Trace } from './Trace.tsx'
import { useEffect, useLayoutEffect, useRef, useState, Suspense, lazy } from 'react'
import { ArrowLeft, ArrowRight, ChevronDown, Clock3, Expand, History, Maximize2, Minimize2, PanelRightClose, X } from 'lucide-react'
import { time,mmdd } from '../../shared/format.ts'
import { current } from './types.ts'
import type { ToolCall, View } from './types.ts'
import { useDesk } from './desk.ts'
import { Mark } from './Identity.tsx'
import { labels } from './catalog.ts'
import {Preview} from './Preview.tsx'
import { Prose } from '../Type.tsx'
const getTools=()=>import('./Tools.tsx')
const Tools=lazy(getTools)
export function prepareTool(call:ToolCall){
 void getTools().catch(()=>{})
 if(call.type==='产业园区')void import('./Park.tsx').catch(()=>{})
 if(call.type==='流空间')void import('./GeoMap.tsx').catch(()=>{})
 if(call.type==='共享排产')void import('./TrialPress.tsx').catch(()=>{})
}
function Loading(){return <div className="mz-splash"><Mark/><span>正在载入工作区</span></div>}
function anchor(id:string,target:DOMRect){
 const rect=document.getElementById('call-'+id)?.getBoundingClientRect()
 const rightLimit=target.left-32
 if(!rect||rect.bottom<40||rect.top>innerHeight-80)return {left:rightLimit-88,top:Math.max(62,Math.min(innerHeight-130,rect?.top??innerHeight/2)),width:95,height:46}
 return rect
}

/** Interpolate against both *current* rectangles as the sidebar and text column
 * reflow. Reversing an opening or switching to a new card cancels its old flight. */
function unfold(box:HTMLDivElement,id:string,reverse:boolean,done:()=>void){
 let motion=0
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
 const start=performance.now()
 const pane=box.querySelector<HTMLElement>('.mz-panel-paper')!
 const inside=box.querySelector<HTMLElement>('.mz-panel-pages')!
 const lead=box.querySelector<HTMLElement>('.mz-panel-flight')!
 const burst=box.querySelector<HTMLElement>('.mz-flight-preview')!
 const title=box.querySelector<HTMLElement>('.mz-flight-title')!
 const visual=lead.dataset.visual==='true'
 const sourceCard=document.getElementById('call-'+id)
 const lane=sourceCard?.closest<HTMLElement>('.mz-scroll')
 const scrollAnchor=sourceCard?.getBoundingClientRect()
 const pin=!!lane&&lane.scrollHeight-lane.scrollTop-lane.clientHeight<52
 const visible=scrollAnchor&&lane&&scrollAnchor.top>lane.getBoundingClientRect().top-15&&scrollAnchor.bottom<lane.getBoundingClientRect().bottom+5
 const clip=(x:number)=>Math.max(0,Math.min(1,x))
 const lerp=(a:number,b:number,t:number)=>a+t*(b-a)
 function clear(){
   for(const element of [pane,inside,lead,burst,title])element.removeAttribute('style')
   box.classList.remove('in-flight')
 }
 box.classList.add('in-flight')
 function frame(ms:number){
   const f=reduce?1:clip((ms-start)/(reverse?495:665))
   const curve=f*f*(3-2*f)
   const t=reverse?1-curve:curve
   if(lane&&visible&&!pin&&sourceCard){
     const drift=sourceCard.getBoundingClientRect().top-scrollAnchor.top
     if(Math.abs(drift)>1)lane.scrollTop+=drift
   }
   const target=box.getBoundingClientRect()
   const source=anchor(id,target)
   const ox=lerp(source.left,target.left,t)
   const oy=lerp(source.top,target.top,t)
   const width=lerp(source.width,target.width,t)
   const height=lerp(source.height,target.height,t)
   const x=ox-target.left,y=oy-target.top
   const r=Math.round(lerp(15,20,t))
   const transfer=visual?clip((t-.4)/.49):clip((t-.18)/.66)
   pane.style.clipPath='inset(0 '+Math.max(0,target.width-width)+'px '+Math.max(0,target.height-height)+'px 0 round '+r+'px)'
   pane.style.transform='translate3d('+x+'px,'+y+'px,0)'
   pane.style.borderRadius=r+'px'
   pane.style.opacity=String(clip(t*9+.08))
   lead.style.transform='translate3d('+x+'px,'+y+'px,0)'
   lead.style.width=width+'px'
   lead.style.height=height+'px'
   lead.style.borderRadius=r+'px'
   lead.style.opacity=String((1-transfer)*clip(t*14+.42))
   const startW=Math.min(104,width*.22)
   const w=lerp(startW,width*.77,clip(t*1.45))
   const photoH=Math.min(w*.53,height-18)
   burst.style.cssText='width:'+w+'px;height:'+photoH+'px;right:'+lerp(44,(width-w)/2,clip(1.42*t))+'px;top:'+((height-photoH)/2)+'px'
   title.style.opacity=String(clip(1-t*(visual?3:1.4)))
   inside.style.opacity=String(transfer)
   inside.style.transform='translateX('+((1-transfer)*-28)+'px)'
   if(f<1)motion=requestAnimationFrame(frame)
   else{if(!reverse)clear();done()}
 }
 frame(start)
 return ()=>{cancelAnimationFrame(motion);clear()}
}
export function Panel(){
 const [desk,s]=useDesk()
 const el=useRef<HTMLDivElement>(null)
 const [held,hold]=useState<ToolCall>()
 const incoming=s.tool
 const call=incoming??held
 const items=current(s)?.turns.flatMap(v=>v.tools??[])??[]
 const index=items.findIndex(v=>v.id===call?.id)
 const latest=current(s)?.turns.findLast(r=>r.tools?.length)?.tools
 useLayoutEffect(()=>{
   if(!el.current)return
   if(incoming){
     const existing=held
     hold(incoming)
     if(existing&&existing.id!==incoming.id){
       const pages=el.current.querySelector<HTMLElement>('.mz-panel-body')
       pages?.animate([{opacity:.13,transform:'translateX(20px)'},{opacity:1,transform:'none'}],{duration:320,easing:'cubic-bezier(.16,.7,.25,1)'})
       return
     }
     return unfold(el.current,incoming.id,false,()=>{})
   }
   if(held)return unfold(el.current,held.id,true,()=>hold(undefined))
 },[incoming?.id])
 useEffect(()=>{
   const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&incoming&&!e.defaultPrevented&&!document.querySelector('.mz-notebook,.mz-menu,dialog[open]')){if(s.wide)desk.set({wide:false});else desk.close()}}
   document.addEventListener('keydown',key)
   return()=>document.removeEventListener('keydown',key)
 },[incoming,s.wide])
 if(!call)return null
 const visual=['流空间','订单测算','产业园区','承载条件'].includes(call.type)
 return <div className={'mz-panel'+(!incoming?' closing':'')} ref={el} onPointerDown={e=>{if(!(e.target as HTMLElement).closest('.mz-panel-head'))desk.pause()}} onWheel={desk.pause}>
   <div className="mz-panel-paper">
    <div className="mz-panel-pages">
     <header className="mz-panel-head">
       <div><b><Prose>{labels[call.type]}</Prose></b>
         {!latest?.some(v=>v.id===call.id)&&<span className="mk-old"><History size={16}/>历史</span>}
         <Trace key={call.id} call={call} turn={current(s)?.turns.find(v=>v.tools?.some(c=>c.id===call.id))}/>
       </div>
       {items.length>1&&<nav className="mz-panel-history">
         <button className="mz-ibtn" aria-label="前一次调用" disabled={index<=0} onClick={()=>desk.open(items[index-1])}><ArrowLeft size={16}/></button>
         <span>{index+1} / {items.length}</span>
         <button className="mz-ibtn" aria-label="后一次调用" disabled={index===items.length-1} onClick={()=>desk.open(items[index+1])}><ArrowRight size={16}/></button>
       </nav>}
       <button className="mz-ibtn" aria-label={s.wide?'恢复对话':'放大工具'} onClick={()=>desk.set({wide:!s.wide})}>{s.wide?<Minimize2 size={18}/>:<Maximize2 size={18}/>}</button>
       <button className="mz-ibtn" aria-label="收回工具" title="收回工具 · Esc" onClick={()=>desk.close()}><X size={21}/></button>
     </header>
     <div className="mz-panel-body" tabIndex={0} aria-label={call.title} key={call.id}><Suspense fallback={<Loading/>}><Tools call={call}/></Suspense></div>
    </div>
   </div>
   <div className="mz-panel-flight" data-visual={visual} aria-hidden="true">
     <div className="mz-flight-title"><strong>{labels[call.type]}</strong><small>{call.summary}</small></div>
     <div className="mz-flight-preview">{visual&&<Preview call={call} b={s.boot.book}/>}</div>
   </div>
 </div>
}

export function Resource({view}:{view:View}){
 const [desk,s]=useDesk()
 const b=s.boot.book
 const [sid,pick]=useState(s.focusSid??b.sectors[0].id)
 const type=view==='flow'?'流空间':view==='park'?'产业园区':'地方档案'
 const call=desk.resource(view,sid)
 return <div className="mz-resource">
   <header className="mz-res-head"><button className="mz-ibtn" onClick={()=>desk.visit('home')} aria-label="返回工作台"><ArrowLeft size={20}/></button><b>{type}</b>
    <span className="mz-res-area">{b.area}</span>
    {view!=='flow'&&<div className="mz-tabs">{b.sectors.map(v=><button key={v.id} className={v.id===sid?'picked':''} onClick={()=>pick(v.id)}>{v.name}</button>)}</div>}
    {view!=='flow'&&<button className="mz-start-thread" onClick={()=>desk.newChat('联合会商','结合'+b.sectors.find(k=>k.id===sid)?.name+'的'+type+'，',sid)}>带入会商</button>}
   </header>
   <div className="mz-res-body"><Suspense fallback={<Loading/>}><Tools key={view+sid} call={call} resource/></Suspense></div>
 </div>
}
