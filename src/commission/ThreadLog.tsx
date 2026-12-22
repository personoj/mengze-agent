import {memo,useEffect,useLayoutEffect,useRef,useState}from'react'
import type {ReactNode}from'react'
import {ArrowDown,BookOpen,Calculator,FileSearch2,FolderInput,AudioLines,Network,MapPin,FileCheck,Landmark,Square,ChevronDown,FileText,ChartNoAxesCombined}from'lucide-react'
import {Type,Prose}from'../Type.tsx'
import {Mark}from'../ui.tsx'
import {useDesk}from'../store.tsx'
import {Replay}from'../Replay.tsx'
import type{Sheet,ToolChip}from'./record.ts'
import './thread.css'

type Select=(s:Sheet,open?:boolean)=>void
const names={info:'产业信息助手',strategy:'产业发展研判',decision:'招商决策'}
const icons={file:FileSearch2,calc:Calculator,flow:Network,call:AudioLines,task:FileCheck,map:MapPin,plan:Landmark,source:BookOpen,write:FolderInput}
const chooseOffice=(s:Sheet)=>s.act??(['policy','pilot','done','park','returns','press','alternative'].includes(s.object)?'strategy':['call','note','ready','review','quote'].includes(s.object)?'info':'decision')
const underscore=/([0-9][0-9,.]*\s*(?:%|吨|件|天|小时|家|kVA|批|平方米)|“[^”]+”|「[^」]+」)/g
const Words=memo(function Words({text}:{text:string}){
 return <Prose>{text.split(underscore).map((s,i)=>i%2?<strong key={i}>{s}</strong>:s)}</Prose>
})
const ToolFace=memo(function ToolFace({card,selected,choose}:{card:Sheet,selected:boolean,choose:Select}){
 const {job}=card
 if(!job)return null
 const Icon=icons[job.kind]
 const working=job.state==='working',halt=job.state==='stopped'
 return <button className={'tool-run '+job.kind+(selected?' chosen-tool':'')+(working?' working':'')} onClick={()=>choose(card)}
    aria-label={job.name+'，'+job.detail} data-object={card.object} data-kind={job.kind} data-flow={card.resource} aria-pressed={selected}>
    <span className="icon-seat"><Icon size={19}/></span>
    <span className="result-line"><b><Type>{job.name}</Type></b><span><Type>{halt?'已中止，保留已返回的资料':job.detail}</Type></span></span>
    {working?<i className="real-fetch" aria-label="正在调用"/>:null}
 </button>
})
function LedgerTurn({s,current,selected,choose,writing,stop,tools,paused}:{s:Sheet,current:boolean,selected:boolean,choose:Select,writing:boolean,stop:()=>void,tools:boolean,paused:boolean}){
 const {b}=useDesk()
 const who=chooseOffice(s)
 const refs=s.lookup?.length||s.answer||s.proof?.length
 const initial=!!s.intro
 const marker=<div className="ze-sign"><Mark size={26}/><span className="ze-name">梦泽</span><span className="ze-work"><Type>{names[who]}</Type></span>
  {writing&&<button className="stop-return" onClick={stop} aria-label="停止当前研判"><Square fill="currentColor" size={10}/><Type>停止</Type></button>}</div>
 const raw=s.transcript
 const ended=s.object==='call'&&s.job?.state!=='working'
 const assistant=!!(initial||s.job||s.line||s.detail||s.stopped||writing)
 return <section className={'ledger-turn '+(selected?'inspected':'')+(current?' latest':'')} data-sheet={s.id}>
  {s.user&&<div className="from-user"><div className="user-words"><Type>{s.user}</Type></div></div>}
  {assistant&&<div className="from-zea">
   {marker}
   {initial&&<div className="ze-words lead-bubble"><p><Words text={s.intro!}/></p></div>}
   {s.job&&<ToolFace card={s} selected={selected} choose={choose}/>}
   {raw?.length?<div className="agent-transcript">
     {raw.map(l=><div key={l.id} className={'voice-copy '+(l.cut?'crossed':'')}>
       <b><Type>{l.speaker==='company'?(s.cite||'企业'):l.kind==='typed'||l.kind==='mic'?b.owner:'梦泽'}{l.cut?' · 已打断':''}</Type></b>
       <span><Type>{l.text}</Type></span>
       {ended&&l.clip&&<Replay line={l} compact/>}
     </div>)}
   </div>:null}
   {(!!s.line||!!s.detail||!!s.stopped)&&<div className={'ze-words result-words '+(!initial&&!s.job?'standalone':'')}>
     {s.line&&<p><Words text={s.line}/></p>}
     {s.detail&&<p><Words text={s.detail}/></p>}
     {s.stopped&&!s.line&&<p>先停在这里，已经查到的材料会保留。</p>}
     {!!refs&&<button className="tool-origin" onClick={()=>choose(s,true)}>
       <BookOpen size={16}/><Type>{tools?'收起依据':s.object==='map'?'联系与来源':s.object==='policy'?'规划与依据':s.object==='verdict'?'重算依据':'查阅依据'}</Type>
     </button>}
   </div>}
   {s.ask&&!current&&<div className="archived-request">
     <strong><Type>{s.ask}</Type></strong>
     {s.proposal&&<p><Type>{s.proposal}</Type></p>}
   </div>}
  </div>}
 </section>
}
const Message=memo(LedgerTurn,(a,b)=>a.s===b.s&&a.current===b.current&&a.selected===b.selected&&a.writing===b.writing&&a.tools===b.tools&&a.paused===b.paused)

export function ThreadLog({items,inspected,choose,activeJob,stop,reading,lock,children}:{items:Sheet[],inspected:string,choose:Select,activeJob:boolean,stop:()=>void,reading:boolean,lock:boolean,children?:ReactNode}){
 const scroller=useRef<HTMLDivElement>(null)
 const belt=useRef<HTMLDivElement>(null)
 const follow=useRef(true)
 const [tucked,showReturn]=useState(false)
 const callbacks=useRef({choose,stop})
 callbacks.current={choose,stop}
 const [actions]=useState(()=>({choose:(s:Sheet,open?:boolean)=>callbacks.current.choose(s,open),stop:()=>callbacks.current.stop()}))
 const end=()=>{
   if(!scroller.current)return
   follow.current=true
   showReturn(false)
   scroller.current.scrollTop=scroller.current.scrollHeight
 }
 useLayoutEffect(()=>{
   const node=scroller.current,content=belt.current
   if(!node||!content)return
   const watch=()=>{
     // Appending output must never take the reader away from an earlier line.
     // Only an actual return to the bottom resumes tail-following.
     const near=node.scrollHeight-node.clientHeight-node.scrollTop<=8
     follow.current=near
     showReturn(!near&&node.scrollHeight-node.clientHeight>26)
   }
   const leave=()=>{if(node.scrollHeight>node.clientHeight+8){follow.current=false;showReturn(true)}}
   const wheel=(e:WheelEvent)=>{if(e.deltaY<0)leave()}
   const key=(e:KeyboardEvent)=>{
     if(['PageUp','ArrowUp','Home'].includes(e.key))leave()
     else if(e.key==='End'){e.preventDefault();end()}
   }
   const resize=new ResizeObserver(()=>{
     if(follow.current)node.scrollTop=node.scrollHeight
     else if(node.scrollHeight-node.scrollTop-node.clientHeight<=5)watch()
   })
   resize.observe(content);resize.observe(node)
   node.addEventListener('wheel',wheel,{passive:true})
   node.addEventListener('scroll',watch,{passive:true})
   node.addEventListener('keydown',key)
   return()=>{resize.disconnect();node.removeEventListener('wheel',wheel);node.removeEventListener('scroll',watch);node.removeEventListener('keydown',key)}
 },[])
 useLayoutEffect(()=>{if(follow.current)end()},[items,children])
 return <div className="thread-wrap">
   <div ref={scroller} className="talk-scroll" tabIndex={0} aria-label="本次委托的完整对话">
     <div className="thread-content" ref={belt} role="log" aria-label="对话与调用记录" aria-live="polite" aria-relevant="additions">
      {items.map((s,i)=><Message key={s.id} s={s} current={i===items.length-1} selected={s.id===inspected} choose={actions.choose}
        writing={activeJob&&i===items.length-1} stop={actions.stop} tools={s.id===inspected&&reading} paused={lock}/>)}
      {children}
     </div>
   </div>
   {tucked&&<button className="live-tail" onClick={end} aria-label="回到最新消息"><ArrowDown size={18}/></button>}
 </div>
}
