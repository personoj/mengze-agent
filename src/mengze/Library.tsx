import { useEffect,useRef,useState,useMemo,lazy,Suspense } from 'react'
import { X, MessagesSquare } from 'lucide-react'
import { collections,glyph,labels,independent,promptFor,tasks } from './catalog.ts'
import { useDesk } from './desk.ts'
import { current } from './types.ts'
import { runTool } from './research.ts'
import { dataFor } from './evidence.ts'
import type { Tool } from './types.ts'
const Sheet=lazy(()=>import('./Tools.tsx'))

/** Read-only exploration of all nine live tools. Does not append a conversation
 * or consume a model call until the user actually submits a task. */
export function Library({initial}:{initial:Tool}){
 const [desk,s]=useDesk(), b=s.boot.book
 const ref=useRef<HTMLDialogElement>(null)
 const t=s.view==='chat'?current(s):undefined
 const [type,select]=useState(initial)
 const [sid,pick]=useState(t?.memo.sid??s.focusSid??b.sectors[0].id)
 const q=promptFor(type,b,sid)
 const call=useMemo(()=>runTool(b,{sid,intent:tasks[type],records:dataFor(s.records,t?.id??'',sid),query:type==='流空间'?'孝感市人口流入':q,at:Date.now()},type),[b,type,sid,t?.id,s.records,q])
 useEffect(()=>{
  const el=ref.current!
  el.showModal()
  el.querySelector<HTMLElement>('[aria-current=true]')?.focus({preventScroll:true})
  return ()=>el.close()
 },[])
 const close=()=>desk.set({catalog:undefined})
 return <dialog aria-label="研判工具" ref={ref} className="mk-library" onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===ref.current)close()}}>
   <div className="mk-desk">
    <nav aria-label="选择研判工具">
      <h2>研判工具</h2>
      {collections.map(group=><section key={group.name}><h3>{group.name}</h3>
       {group.tools.map(k=>{const Icon=glyph[k]
         return <button key={k} aria-current={type===k} onClick={()=>select(k)}><Icon size={21} strokeWidth={1.8}/>{labels[k]}</button>})}
      </section>)}
    </nav>
    <div className="mk-board">
     <header>
      <b>{labels[type]}</b>
      {!independent(type)&&<select aria-label="选择产业" value={sid} onChange={e=>pick(e.target.value)}>{b.sectors.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select>}
      {type==='规划依据'||type==='流空间'||type==='共生研判'||type==='地方档案'&&!!t?<span style={{marginLeft:'auto'}}/>:
       <button className="mz-secondary" onClick={()=>desk.bring(q,sid)}><MessagesSquare size={18}/>{t?'接着问':'带入会商'}</button>}
      <button className="mz-ibtn" onClick={close} aria-label="关闭工具库"><X size={22}/></button>
     </header>
     <div key={call.id} className="mk-inside" tabIndex={0}><Suspense fallback={<div className="mz-no">读取资料中…</div>}><Sheet call={call} resource/></Suspense></div>
    </div>
   </div>
 </dialog>
}
