import {useState,useRef,useMemo,useLayoutEffect,useEffect}from'react'
import {MapPin,Focus,ArrowRight,Clock4,FileText,ScanSearch,X,Volume2}from'lucide-react'
import {diagram}from'../atlas/plan.ts'
import {positions}from'../atlas/post.ts'
import {channels,Channels}from'../atlas/Channels.tsx'
import type {Viewport,Anchor}from'../atlas/engine.ts'
import type {Hearing}from'../../shared/hearing.ts'
import {preparePress}from'../press/prepare.ts'
import {num}from'../../shared/format.ts'
import {ProductMark}from'../model/ProductMark.tsx'
import {useDesk}from'../store.tsx'
import {Type}from'../Type.tsx'
import {materialSound}from'../sounds.tsx'
import {FactReplay}from'../Replay.tsx'

/** A real model of the current case. Only firms relevant to the question
 * receive labels. A focused firm's source stays tied to its projected lot. */
export function LocalNetwork({h,entity,passive=false,over,ready}:{
 h:Hearing,entity?:string,passive?:boolean,over?:string,ready?:(ready:boolean)=>void
}){
 const {b,show}=useDesk()
 const {p}=h,{a}=p
 const model=useMemo(()=>diagram(a),[b.id,b.rev,a.s.id])
 const [active,setActive]=useState<string|undefined>(entity)
 const [frame,setFrame]=useState<Anchor[]>([])
 const [hover,peek]=useState<string>()
 const [failed,fail]=useState(false)
 useEffect(()=>{if(frame.length||failed)ready?.(true)},[frame.length,failed,ready])
 const canvas=useRef<HTMLCanvasElement>(null)
 const view=useRef<Viewport|undefined>(undefined)
 const provider=a.provider
 const prior=useRef<string|undefined>(undefined)
 const ids=a.slow.map(w=>w.org.id)
 const visible=frame.filter(v=>v.id===provider?.id||ids.includes(v.id))
 const files=visible.filter(v=>v.x>4&&v.x<96&&v.tip<98&&v.foot>3)
 const selected=over??hover??active??provider?.id
 const routes=useMemo(()=>channels(a,'wait',model),[model])
 const tags=positions(files,selected,k=>k===provider?.id?9.9:8.3)
 const entry=a.slow.find(w=>w.org.id===selected)
 const targeted=selected===provider?.id
 const doc=targeted?a.slots.fact:b.facts.find(f=>f.metric==='lead'&&entry?.refs.includes(f.id))
 const proof=doc?()=>show({type:'evidence',id:doc.id}):undefined
 useEffect(()=>preparePress(a),[model])
 useEffect(()=>{
   const el=canvas.current
   if(!el)return
   let dead=false
   const lost=(e:Event)=>{e.preventDefault();if(!dead)fail(true)}
   const userDrag={x:0,y:0,active:false}
   const down=(e:PointerEvent)=>{
     if(!e.isPrimary||e.button!==0||!view.current)return
     userDrag.active=true;userDrag.x=e.clientX;userDrag.y=e.clientY
     el.setPointerCapture(e.pointerId)
   }
   const move=(e:PointerEvent)=>{
     if(!userDrag.active)return
     view.current?.nudge((userDrag.x-e.clientX)*.003,(userDrag.y-e.clientY)*.003)
     userDrag.x=e.clientX;userDrag.y=e.clientY
   }
   const up=()=>{if(userDrag.active)view.current?.nudge(0,0,true);userDrag.active=false}
   el.addEventListener('webglcontextlost',lost)
   el.addEventListener('pointerdown',down);el.addEventListener('pointermove',move)
   el.addEventListener('pointerup',up);el.addEventListener('lostpointercapture',up)
   void import('../atlas/engine.ts').then(async({buildTable})=>{
     await document.fonts.ready
     if(dead)return
     const table=buildTable(el,model,points=>{if(!dead)setFrame(points)},()=>{})
     if(dead){table.dispose();return}
     view.current=table
     if(entity){view.current.locate(entity);prior.current=entity}
   }).catch(()=>{if(!dead)fail(true)})
   return()=>{
    dead=true
    el.removeEventListener('webglcontextlost',lost)
    el.removeEventListener('pointerdown',down);el.removeEventListener('pointermove',move)
    el.removeEventListener('pointerup',up);el.removeEventListener('lostpointercapture',up)
    view.current?.dispose();view.current=undefined
   }
 },[model])
 useEffect(()=>{setActive(entity)},[entity])
 useEffect(()=>{
   if(!view.current||prior.current===active)return
   if(active)view.current.locate(active)
   else view.current.home()
   prior.current=active
 },[active,frame.length])
 const change=(k?:string)=>{materialSound.cue('choose');setActive(k);peek(undefined)}
 const caption=entry?entry.org.name+' 等 '+num(entry.current)+' 天，期望 '+num(entry.target)+' 天。':
      provider?.name+'可排 '+num(a.slots.n)+' 小时，首轮需 '+num(a.trialHours)+' 小时。'
 return <div className={'room-model '+(passive?'background':'')+' '+(frame.length?'built':'')}>
    <div className="atlas-frame field-model">
      <canvas ref={canvas} aria-label={b.area+' · '+a.s.process+'协作关系模型'}/>
      {(!frame.length||failed)&&<div className="courtyard-names">
        {a.slow.map((w,i)=><div key={w.org.id}><ProductMark sector={a.s} index={i} size={67}/><span>{w.org.name}</span><b>{num(w.current)} 天</b></div>)}
      </div>}
      {!failed&&!!frame.length&&!active&&<Channels routes={routes} anchors={visible} lens="wait" selected={selected} added={h.receipt?.org}/>}
      {!active&&!!visible.length&&<svg className="plate-bearings" viewBox={'0 0 '+(frame[0]?.w??960)+' '+(frame[0]?.h??550)} preserveAspectRatio="none" aria-hidden>
        {[...tags].map(([id,point])=><path key={id} d={point.stem} strokeLinecap="round" stroke={id===selected?'#073b30':'#12392d'} strokeWidth={id===selected?1.98:1.35}/>)}
      </svg>}
      {!active&&<div className="atlas-nodes">
        {files.map(anchor=>{
           const pin=tags.get(anchor.id)
           if(!pin)return null
           const w=a.slow.find(x=>x.org.id===anchor.id)
           const name=w?.org.name??provider?.name
           return <button key={anchor.id} className={'atlas-tag '+(anchor.id===selected?'selected':'')} onMouseEnter={()=>peek(anchor.id)} onMouseLeave={()=>peek(undefined)} style={{left:pin.left+'%',top:pin.top+'%'}} onClick={()=>change(anchor.id)}>
             <b><Type>{name}</Type></b><span><Type>{w?num(w.current)+' 天':num(a.slots.n)+' 小时'}</Type></span>
           </button>
        })}
      </div>}
      {active?<button className="atlas-region" onClick={()=>change()}><Focus size={17}/> 园区全景</button>:<div className="atlas-region"><MapPin size={15}/><Type>{b.area} · 协作示意</Type></div>}
    </div>
    <div className="window-data">
     <div className="facility-info" key={selected}>
       <button onClick={proof} disabled={!doc}><Type>{caption}</Type>{doc&&<FileText size={17}/>}</button>
       {doc?.interview&&<FactReplay f={doc}/>}
     </div>
     {active?<p className="machine-details"><Type>{doc?.quote||'暂未核实工艺与交付条件。'}</Type></p>:
       <div className="plant-queue">{a.slow.map((w,i)=>
        <button key={w.org.id} onMouseEnter={()=>peek(w.org.id)} onMouseLeave={()=>peek(undefined)} onClick={()=>change(w.org.id)}>
         <ProductMark sector={a.s} index={Math.max(0,a.local.findIndex(o=>w.org.id===o.id))} size={49}/>
         <div><b><Type>{w.org.name}</Type></b><span><Type>{num(w.current)} 天</Type></span></div>
        </button>)}
        <div className="day-aim"><span>共同期望</span><b><Type>{num(a.targetAvg)} 天</Type></b></div>
       </div>}
    </div>
 </div>
}
